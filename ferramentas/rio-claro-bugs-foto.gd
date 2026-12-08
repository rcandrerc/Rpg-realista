extends SceneTree
# Fotos dos defeitos da Vila do Rio Claro (André 2026-12-08: tapete de pedra voando na porta da Casa do Comércio, porta
# esquisita vista de dentro, loja da praça virada para a grama, carroças entrando na terra). Sem servidor.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/rio-claro-bugs-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	if OS.get_environment("FOTO_LIMPA") != "": # sem os botões e sem o herói: só a vila
		for c in root.find_children("*", "CanvasLayer", true, false):
			c.visible = false
		m.heroi.visible = false
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func ir(x: float, z: float, y := -999.0) -> void:
	m.mov.por_em(Vector3(x, y, z), y > -999.0)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
func vista(nome: String, x: float, z: float, yaw: float, pitch: float, dist: float, k := 60, y := -999.0) -> void:
	ir(x, z, y)
	m.cam.yaw = yaw
	m.cam.pitch = pitch
	m.cam.dist = dist
	await esperar(k)
	await foto(nome)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	ir(-226.0, 92.0)
	await esperar(240)
	# 1: a porta da Casa do Comércio de fora, de lado (a soleira de pedra)
	await vista("1-porta-fora-lado", -226.0, 95.0, PI + 0.9, 0.15, 7.0)
	await vista("2-porta-fora-frente", -226.0, 94.0, PI, 0.12, 6.0)
	# 3: a porta vista de dentro
	await vista("3-porta-dentro", -226.0, 102.5, 0.0, 0.15, 3.5, 60, 16.25)
	await vista("4-porta-dentro-lado", -225.0, 101.5, 0.5, 0.1, 3.0, 60, 16.25)
	# 5: a loja da praça (banca da Dália)
	await vista("5-loja-praca", -229.0, 82.0, -2.2, 0.3, 10.0)
	await vista("6-loja-praca-2", -222.0, 83.0, 2.2, 0.3, 9.0)
	# 7: carroças
	await vista("7-carrocas-patio", -177.0, 86.0, 1.4, 0.25, 9.0)
	await vista("8-carroca-praca", -238.0, 91.0, PI + 0.5, 0.25, 7.0)
	# 9: a vila de cima
	ir(-205.0, 85.0)
	m.menu_topo.camera_travada = true
	m.menu_topo.camera_tipo = "iso"
	await esperar(90)
	await foto("9-vila-do-alto")
	quit()
