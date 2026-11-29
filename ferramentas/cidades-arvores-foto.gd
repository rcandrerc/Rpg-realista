extends SceneTree
# Fotos do chão e da entrada das cidades (Aurora e Rio Claro): árvores novas em volta (André 2026-11-29).
# trilhas de terra (André 2026-11-28). Sem servidor. FOTO_SAIDA = pasta das fotos.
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
func vista(nome: String, x: float, z: float, yaw: float, pitch: float, dist: float, k := 200) -> void:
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
	ir(200.0, 1060.0)
	await esperar(300)
	await vista("aurora-1-estrada-do-mar", 200.0, 985.0, PI, 0.22, 11.0)
	await vista("aurora-2-borda-oeste", 150.0, 1086.0, PI / 2, 0.3, 14.0)
	await vista("aurora-3-do-alto", 200.0, 1070.0, PI, 0.95, 70.0)
	ir(-234.0, 85.0)
	await esperar(300)
	await vista("rio-1-estrada-oeste", -262.0, 62.0, PI / 2, 0.25, 12.0)
	await vista("rio-2-rua-do-mercado", -170.0, 85.0, -PI / 2, 0.3, 13.0)
	await vista("rio-3-do-alto", -234.0, 85.0, PI, 0.95, 80.0)
	quit()
