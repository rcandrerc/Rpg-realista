extends SceneTree
# Fotos dos caminhos de terra em volta da Clareira (André 2026-12-24: "curvas super retas... parece que passou um trator
# e pintou a grama de preto com uma régua"). Sem servidor. FOTO_SAIDA = pasta das fotos.
# Uso: xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/caminhos-clareira-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func ir(x: float, z: float) -> void:
	m.mov.por_em(Vector3(x, -999.0, z), false)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
func vista(nome: String, x: float, z: float, yaw: float, pitch: float, dist: float, k := 150) -> void:
	ir(x, z)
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
	ir(-16.0, 60.0)
	await esperar(300)
	await vista("1-estrada-central", -16.0, 60.0, 0.0, 0.35, 11.0)
	await vista("2-estrada-central-de-cima", -16.0, 90.0, 0.0, 1.0, 26.0)
	await vista("3-estrada-da-mata", 90.0, 60.0, 0.0, 0.9, 26.0)
	await vista("4-estrada-da-mata-baixo", 125.0, 95.0, -2.4, 0.3, 10.0)
	await vista("5-sul-da-mata", 130.0, 150.0, 0.0, 0.9, 26.0)
	quit()
