extends SceneTree
# Fotos do cais em T com dentes (André 2026-12-16, shared/dados.js CAIS_PENTE): o Cais de Vael com navios de lado na ponta
# de 4 dos 5 dentes (o 4º fica livre), de cima, do mar, na ponta de um dente, da entrada (frades), ao longo da barra e os
# barquinhos entre os dentes.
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
	# as vagas (= shared/dados.js vagasDoPente): dente em v, proa s (+1: rumo +v); meio do navio em u = ponta + folga + meia boca
	var ponta := 9.0 + 5.0 + 7.0
	var ab := 0.45 + 1.9
	var sem := int(OS.get_environment("SEM_VAGA")) if OS.get_environment("SEM_VAGA") != "" else 4
	var dentes: Array = m.terreno.m.pente.dentes
	var proas := [1.0, -1.0, 1.0, 1.0, -1.0]
	for i in dentes.size():
		if i + 1 == sem:
			continue
		var s: float = proas[i]
		var navio: Node3D = m.transporte.modelo_navio()
		root.add_child(navio)
		navio.position = base + fz * (ponta + ab) + fx * (float(dentes[i]) + 2.0 * s) + Vector3(0, -0.3, 0)
		navio.rotation.y = cr + s * PI / 2.0
	var c3 := Camera3D.new()
	c3.fov = 60.0
	c3.far = 900.0
	root.add_child(c3)
	c3.current = true
	var P := func(u: float, v: float, h: float) -> Vector3: return base + fz * u + fx * v + Vector3(0, h, 0)
	# [nome, câmera (u, v, altura), olha (u, v, altura), onde o herói fica (para carregar o chão)]
	var vistas := [["1-de-cima", [-26.0, 0.0, 88.0], [14.0, 0.0, 0.0]], ["2-do-mar", [62.0, -18.0, 13.0], [14.0, 0.0, 0.0]],
		["3-ponta-dente-navio", [31.0, -13.0, 6.5], [21.0, -26.0, 1.0]], ["4-entrada-frades", [-17.0, 3.0, 2.6], [-4.0, 0.0, 1.0]],
		["5-ao-longo-da-barra", [11.5, -53.0, 2.3], [11.5, 0.0, 1.2]], ["6-barquinhos-entre-dentes", [36.0, -39.0, 9.0], [16.0, -39.0, 0.0]],
		["7-dente-livre", [33.0, 18.0, 7.0], [20.0, 26.0, 0.8]]]
	for v in vistas:
		var cv: Array = v[1]
		var ov: Array = v[2]
		var pc: Vector3 = P.call(cv[0], cv[1], cv[2])
		var po: Vector3 = P.call(ov[0], ov[1], ov[2])
		ir(po.x, po.z)
		await esperar(150)
		c3.global_position = Vector3(pc.x, pc.y + base.y, pc.z)
		c3.look_at(Vector3(po.x, po.y, po.z))
		await esperar(5)
		await foto("cais-t-%s" % v[0])
	quit()
