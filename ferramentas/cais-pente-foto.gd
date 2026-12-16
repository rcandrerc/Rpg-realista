extends SceneTree
# Fotos do píer em pente (André 2026-12-16, shared/dados.js CAIS_PENTE): o Cais de Vael com um navio em cada uma das 5
# vagas (e uma sem, para ver o braço), de cima, do mar, da entrada (frades) e da praça.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/cais-pente-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	for c in root.find_children("*", "CanvasLayer", true, false):
		c.visible = false
	m.heroi.visible = false
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func ir(x: float, z: float) -> void:
	m.mov.por_em(Vector3(x, -999.0, z), false)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
func _initialize() -> void:
	root.size = Vector2i(1600, 900)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	var cais: Dictionary = {}
	for c in m.terreno.m.get("cais", []):
		if str(c.id) == "cais_porto_vael":
			cais = c
	var cx: float = cais.x
	var cz: float = cais.z
	var cr: float = cais.ry
	var fz := Vector3(sin(cr), 0, cos(cr)) # u: para o mar
	var fx := Vector3(cos(cr), 0, -sin(cr)) # v: para o lado (+v = guindaste)
	var base := Vector3(cx, 0, cz)
	ir(cx, cz)
	for i in 600:
		await process_frame
		if not m.vilas_mundo.malhas.is_empty():
			break
	await esperar(60)
	# as vagas (= shared/dados.js vagasDoPente): [u, v, giro da proa]
	var ab := 0.45 + 1.9
	var vc := 5.0 + 0.6 + 6.3
	var vagas := [[9.0 - (1.0 + ab), vc, PI / 2.0], [9.0 + (1.0 + ab), vc, PI / 2.0], [9.0 - (1.0 + ab), -vc, -PI / 2.0], [9.0 + (1.0 + ab), -vc, -PI / 2.0], [17.0 + ab, 2.0, PI / 2.0]]
	var sem := int(OS.get_environment("SEM_VAGA")) if OS.get_environment("SEM_VAGA") != "" else 4
	for i in vagas.size():
		if i + 1 == sem:
			continue
		var g: Array = vagas[i]
		var navio: Node3D = m.transporte.modelo_navio()
		root.add_child(navio)
		navio.position = base + fz * float(g[0]) + fx * float(g[1]) + Vector3(0, -0.3, 0)
		navio.rotation.y = cr + float(g[2])
	# [nome, ângulo da câmera, distância, inclinação, u, v]
	var vistas := [["1-de-cima", 0.35, 48.0, 1.25, 7.0, 0.0], ["2-do-mar", 0.15, 34.0, 0.42, 8.0, 0.0], ["3-de-lado", PI / 2.0 + 0.5, 30.0, 0.38, 6.0, 4.0],
		["4-entrada-frades", PI + 0.25, 9.0, 0.22, -8.0, 0.0], ["5-praca", PI - 0.6, 12.0, 0.3, 8.0, 0.0], ["6-braco", PI / 2.0 + 0.15, 11.0, 0.28, 9.0, 8.0]]
	for v in vistas:
		var ang: float = cr + float(v[1])
		var p := base + fz * float(v[4]) + fx * float(v[5])
		ir(p.x, p.z)
		m.cam.yaw = ang
		m.cam.pitch = float(v[3])
		m.cam.dist = float(v[2])
		await esperar(150)
		await foto("cais-pente-%s" % v[0])
	quit()
