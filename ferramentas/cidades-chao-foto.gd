extends SceneTree
# Fotos do chão e da entrada das cidades (Aurora e Rio Claro), antes/depois do calçamento de pedra com musgo e das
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
	await vista("aurora-1-portao", 198.0, 1012.0, PI, 0.18, 9.0)
	await vista("aurora-2-rua", 199.0, 1040.0, PI, 0.3, 9.0)
	await vista("aurora-3-praca", 200.0, 1072.0, PI, 0.45, 14.0)
	await vista("aurora-4-casas", 165.0, 1092.0, 0.0, 0.4, 13.0)
	await vista("aurora-5-porta", 175.0, 1088.0, 0.0, 0.35, 7.0)
	await vista("aurora-6-portao-perto", 198.0, 1018.0, PI - 0.4, 0.12, 6.0)
	ir(-234.0, 85.0)
	await esperar(300)
	await vista("rio-1-praca", -234.0, 72.0, PI, 0.45, 14.0)
	await vista("rio-2-rua", -200.0, 85.0, -PI / 2, 0.35, 12.0)
	quit()
