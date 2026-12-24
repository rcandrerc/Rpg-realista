extends SceneTree
# Fotos da estrada de terra do mundo e da borda terra-grama (André 2026-12-24: terra "pintada" e transição bruta),
# antes/depois. Sem servidor. FOTO_SAIDA = pasta das fotos.
# Uso: xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/estrada-terra-foto.gd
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
	# estrada do sul (shared/mundo.js e_sul), perto do começo
	ir(9.1, 292.3)
	await esperar(300)
	await vista("1-estrada-ao-longo", 9.1, 292.3, 0.3, 0.3, 9.0)
	await vista("2-estrada-de-lado", 9.1, 292.3, PI / 2 + 0.3, 0.35, 8.0)
	await vista("3-borda-de-perto", 11.5, 292.0, PI / 2 + 0.3, 0.55, 4.5)
	await vista("4-de-cima", 9.1, 292.3, 0.3, 0.9, 12.0)
	quit()
