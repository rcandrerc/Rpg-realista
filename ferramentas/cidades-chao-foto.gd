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
	await vista("aurora-4-oeste", 175.0, 1088.0, -PI / 2, 0.3, 12.0)
	await vista("aurora-5-oeste-longe", 128.0, 1094.0, -PI / 2 + 0.3, 0.35, 14.0)
	await vista("aurora-6-leste", 268.0, 1098.0, PI / 2, 0.3, 13.0)
	await vista("aurora-7-sul", 200.0, 1115.0, PI, 0.3, 12.0)
	await vista("aurora-8-oeste-alto", 140.0, 1097.0, -PI / 2 - 0.2, 0.55, 16.0)
	await vista("aurora-9-leste-alto", 280.0, 1101.0, PI / 2 + 0.2, 0.55, 16.0)
	# 2026-11-30 (meio-fio e beirada macia): de perto, na beira da rua, e Rio Claro
	await vista("aurora-10-beira-perto", 172.0, 1091.0, -PI / 2 + 0.6, 0.35, 6.0)
	await vista("aurora-11-boca-da-praca", 200.0, 1097.0, PI, 0.5, 10.0)
	ir(-234.0, 85.0)
	await esperar(200)
	await vista("rio-1-praca", -230.0, 95.0, PI, 0.4, 14.0)
	await vista("rio-2-rua", -190.0, 88.0, -PI / 2, 0.3, 9.0)
	quit()
