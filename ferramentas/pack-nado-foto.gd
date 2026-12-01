extends SceneTree
const Idioma = preload("res://idioma.gd")
# Fotos do pack nas costas nadando (André 2026-12-01: "o pack tá sumindo... nadando com o pack tem que ser mais lento
# ainda"): na praia com o pack, depois nadando no mar com ele em cima das costas. Imprime a velocidade do nado com e sem
# pack. Sem servidor. Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/pack-nado-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func andar(seg: float, frente: Vector3) -> void:
	var t := 0.0
	while t < seg:
		var cy: float = m.cam.yaw if "yaw" in m.cam else 0.0
		var r := frente.rotated(Vector3.UP, -cy)
		m.hud.mover = Vector2(r.x, r.z)
		await process_frame
		t += 1.0 / 30.0
func medir(seg: float) -> float: # velocidade do nado (média do andar.gd, o relógio da foto não é o do jogo)
	var soma := 0.0
	var n := 0
	var t := 0.0
	while t < seg:
		m.trabalho.sta = 999.0 # fôlego cheio: sem fôlego o nado cai para x0,55 (nadoCansado) e a conta mistura
		m.trabalho.sem_folego = false
		await andar(0.1, Vector3(0, 0, 1))
		if m.mov.nadando():
			soma += float(m.mov.velocidade())
			n += 1
		t += 0.1
	return soma / max(n, 1)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	Idioma.trocar("pt")
	if m.get("dia") != null:
		m.dia.ajustar(10.5)
	m.mov.nevoa = null
	m.mov.x = -196.0
	m.mov.z = 390.0
	m.mov.y = m.mov.T.altura(-196.0, 390.0, 50.0)
	m.mov.ry = 0.0
	m.P.prog["pack"] = {"k": "lenha", "ox": 0, "oz": 0}
	await esperar(40)
	await foto("1-praia-com-pack")
	# entra no mar
	var n := 0
	while not m.mov.nadando() and n < 600:
		await andar(0.1, Vector3(0, 0, 1))
		n += 1
	await andar(3.0, Vector3(0, 0, 1))
	var v_pack := await medir(4.0)
	await foto("2-nadando-com-pack")
	if "yaw" in m.cam:
		m.cam.yaw += 1.3
	await andar(1.5, Vector3(0, 0, 1))
	await foto("3-nadando-com-pack-de-lado")
	m.P.prog.erase("pack")
	await andar(1.0, Vector3(0, 0, 1))
	var v_sem := await medir(4.0)
	print("NADO com pack: %.2f m/s | sem pack: %.2f m/s | razao %.2f" % [v_pack, v_sem, v_pack / max(v_sem, 0.01)])
	quit()
