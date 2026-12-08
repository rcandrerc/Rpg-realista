extends SceneTree
# Fotos da Casa do Comércio de Aurora (André 2026-12-08): de fora, de vários lados (chão, alicerce, porta virada para a
# estrada, nada atravessando) e de dentro (os NPCs novos). Sem servidor.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/aurora-comercio-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
const PISO := 3.36 # o piso de tábua da Casa (chão da cidade 3,3 + 0,03)
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func ir(x: float, z: float, y := -999.0) -> void:
	m.mov.por_em(Vector3(x, y if y > -999.0 else 40.0, z), y > -999.0)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
# herói em (x, z) olhando para (dx, dz); câmera atrás dele
func vista(nome: String, x: float, z: float, dx: float, dz: float, pitch: float, dist: float, y := -999.0, k := 90) -> void:
	ir(x, z, y)
	m.cam.yaw = atan2(-dx, -dz)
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
	ir(212.0, 1013.0, PISO)
	await esperar(300)
	var parte := OS.get_environment("PARTE")
	if parte == "" or parte == "1":
		# de fora
		await vista("1-chegando-do-cais", 197.0, 990.0, 0.35, 1.0, 0.45, 20.0)
		await vista("2-porta-da-estrada", 199.5, 1013.0, 1.0, 0.0, 0.12, 7.0)
		await vista("3-lado-do-mar", 214.0, 994.0, 0.0, 1.0, 0.18, 9.0)
		await vista("4-fundos", 231.0, 1013.0, -1.0, 0.0, 0.18, 8.0)
		await vista("5-lado-da-cidade", 214.0, 1031.0, 0.0, -1.0, 0.2, 9.0)
		await vista("6-do-alto", 199.0, 1013.0, 1.0, 0.25, 0.75, 30.0)
	if parte == "" or parte == "2":
		# de dentro
		await vista("7-salao-aurelio", 212.5, 1013.0, 1.0, 0.0, 0.2, 4.2, PISO)
		await vista("8-caetano", 217.5, 1010.5, 2.5, -3.9, 0.22, 3.4, PISO)
		await vista("9-selene", 217.5, 1015.5, 2.5, 3.9, 0.22, 3.4, PISO)
		await vista("10-guilda-valquiria", 210.5, 1010.0, 2.1, -3.4, 0.22, 3.4, PISO)
	if parte == "" or parte == "2" or parte == "3":
		await vista("11-olhando-a-porta", 212.0, 1013.0, -1.0, 0.0, 0.15, 4.5, PISO)
	if parte == "" or parte == "3":
		ir(216.0, 1013.0, PISO)
		m.menu_topo.camera_travada = true
		m.menu_topo.camera_tipo = "iso"
		await esperar(120)
		await foto("12-do-alto-por-dentro")
		m.menu_topo.camera_travada = false
		# de noite: os lampiões da entrada
		if m.get("dia") != null:
			m.dia.ajustar(21.5)
		await vista("13-noite-entrada", 199.5, 1011.0, 1.0, 0.1, 0.15, 8.0, -999.0, 150)
	quit()
