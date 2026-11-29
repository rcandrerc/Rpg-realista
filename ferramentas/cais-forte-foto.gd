extends SceneTree
# Fotos das propostas de cais robusto (André 2026-11-28: "caprichar mais nesse cais... mais robusto, madeira mais
# pesada, envelhecida" e "uns barquinhos parados na lateral"). CAIS_ESTILO=1|2|3 escolhe o desenho (mundo_terreno.gd
# _cais_forte). Põe a casa A atrás da Dona Marta, o mercante encostado e dois barquinhos amarrados no Cais de Vael.
# Uso: CAIS_ESTILO=1 FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/cais-forte-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var est := OS.get_environment("CAIS_ESTILO")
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
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	var marta: Dictionary = {}
	for n in m.mundo.npcs:
		if str(n.id) == "m_conserva":
			marta = n
	var cais: Dictionary = {}
	for c in m.terreno.m.get("cais", []):
		if str(c.id) == "cais_porto_vael":
			cais = c
	var mx: float = float(marta.x)
	var mz: float = float(marta.z)
	var ry: float = float(marta.ry)
	ir(mx + sin(ry) * 8.0, mz + cos(ry) * 8.0)
	for i in 600:
		await process_frame
		if not m.vilas_mundo.malhas.is_empty():
			break
	await esperar(60)
	# cais: eixo local z = comprimento (terra em -d/2), x = largura
	var cx: float = cais.x
	var cz: float = cais.z
	var cr: float = cais.ry
	var fz := Vector3(sin(cr), 0, cos(cr))
	var fx := Vector3(cos(cr), 0, -sin(cr))
	var agua: float = -0.05
	var base := Vector3(cx, 0, cz)
	var navio: Node3D = m.transporte.modelo_navio()
	root.add_child(navio)
	navio.position = base + fx * 4.6 + fz * 2.5 + Vector3(0, agua - 0.25, 0)
	navio.rotation.y = cr
	var cen := base + fz * 0.0
	# [nome, ângulo da câmera (0 = do mar olhando para a terra), distância, inclinação, ponto ao longo do cais, para o lado]
	var vistas := [["1-alto", -0.75, 19.0, 0.55, -2.0, -1.0], ["2-armazem", PI / 2.0 + 0.3, 6.5, 0.15, -11.0, -3.0], ["3-lado", -PI / 2.0, 13.0, 0.1, 1.0, -1.0], ["4-do-navio", PI / 2.0 - 0.4, 10.0, 0.35, -3.0, 0.0], ["5-cais", 0.25, 9.0, 0.2, -5.0, -0.5]]
	for v in vistas:
		var ang: float = cr + float(v[1])
		var p := cen + fz * float(v[4]) + fx * float(v[5])
		ir(p.x, p.z)
		m.cam.yaw = ang
		m.cam.pitch = float(v[3])
		m.cam.dist = float(v[2])
		await esperar(140)
		await foto("cais-%s" % v[0])
	quit()
