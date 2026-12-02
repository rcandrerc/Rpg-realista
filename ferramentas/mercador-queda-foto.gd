extends SceneTree
# Foto da janela do mercador de pack com a queda e o valor de agora (André 2026-12-02: "mostrar o percentual de queda que
# já teve e o valor atualizado que a gente vai receber se for entregar lá"). Sem servidor.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/mercador-queda-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	var n = null
	for o in m.npcs:
		if o.funcao == "pack" and str(o.id) == "m_lenha":
			n = o
	if n == null:
		for o in m.npcs:
			if o.funcao == "pack":
				n = o
				break
	var k := str(n.info.merch)
	var agora := Time.get_unix_time_from_system() * 1000.0
	var D := {}
	var i := 0
	for o in m.npcs: # mercado cheio em alguns: 10, 20 e 30 entregas há pouco
		if o.funcao == "pack" and o != n and i < 3:
			D[str(o.id) + ":" + k] = [10.0 + i * 10.0, agora]
			i += 1
	# um pack de outro mercador nas costas, entregue aqui várias vezes já
	var outro = null
	for o in m.npcs:
		if o.funcao == "pack" and o != n and str(o.info.merch) != k:
			outro = o
			break
	m.P.prog["pack"] = {"k": str(outro.info.merch), "ox": outro.no.position.x, "oz": outro.no.position.z}
	D[str(n.id) + ":" + str(outro.info.merch)] = [9.0, agora]
	m.P.prog["pkD"] = D
	m.mov.por_em(n.no.position + Vector3(2, 0, 2), false)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
	await esperar(200)
	m.conversa.abrir(n, false)
	await esperar(60)
	await foto("mercador-queda")
	quit()
