extends SceneTree
# Fotos de qualquer lugar do mapa (revisão do mapa, 2026-12-08), sem servidor. VISTAS="nome,x,z,yaw,pitch,dist[,quadros];..."
# FOTO_SAIDA = pasta das fotos, HORA = hora do dia (10). Rodar: xvfb-run -a godot --render-thread safe --path godot-prototipo
# --rendering-driver opengl3 -s ../ferramentas/mapa-revisao-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA")
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func ir(x: float, z: float) -> void:
	m.mov.por_em(Vector3(x, -999.0, z), false)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(float(OS.get_environment("HORA")) if OS.get_environment("HORA") != "" else 10.0)
	var hud = m.get("hud")
	for v in OS.get_environment("VISTAS").split(";"):
		var p := v.split(",")
		if p.size() < 6:
			continue
		ir(float(p[1]), float(p[2]))
		m.cam.yaw = float(p[3])
		m.cam.pitch = float(p[4])
		m.cam.dist = float(p[5])
		await esperar(int(p[6]) if p.size() > 6 else 160)
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_jpg(saida + "/" + p[0] + ".jpg", 0.8)
	quit()
