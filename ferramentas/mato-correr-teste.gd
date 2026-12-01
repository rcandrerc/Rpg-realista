extends SceneTree
# Teste do mato correndo (André 2026-12-01: a camada de longe não nascia no celular correndo): o herói corre em linha
# reta a ~6 m/s (0,15 m por quadro, como 40 FPS) e mostra quantos quadrados de cada camada estão de pé e na fila.
# Uso: godot --headless --path godot-prototipo -s ../ferramentas/mato-correr-teste.gd
var m
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func _initialize() -> void:
	if OS.get_environment("FOTO_SAIDA") != "":
		root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.grafico:
		m.grafico.auto = false
		m.grafico.nivel = 2
	var p := Vector3(40, 0, 20)
	for vez in 3:
		m.mov.por_em(p)
		m.heroi.position = m.mov.posicao()
		await esperar(5)
	var mt = m.mato
	for q in 1200:
		p += Vector3(0.15, 0, 0.05)
		m.mov.por_em(p)
		m.heroi.position = m.mov.posicao()
		await esperar(1)
		if OS.get_environment("FOTO_SAIDA") != "" and q in [150, 600]: # foto correndo (precisa de tela: xvfb-run, opengl3)
			m.cam.colocar(m.heroi.position)
			await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_png(OS.get_environment("FOTO_SAIDA") + "/correndo-%d.png" % q)
		if q % 100 == 0:
			print("quadro %d  perto %d (fila %d)  longe %d (fila %d)  ms %.2f" % [q, mt._vivos[0].size(), mt._fila[0].size(), mt._vivos[1].size(), mt._fila[1].size(), mt.ms])
	quit()
