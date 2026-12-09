extends SceneTree
# Fotos do "Editar árvores" (André 2026-12-09: "me manda foto do menu antes de fazer qualquer coisa, como é que vai
# funcionar"), sem servidor: 1) Configurações > Ajustes com o botão; 2) o modo aberto com quadrados de pôr (prévia das
# árvores) e de tirar (as árvores somem); 3) arrastando o dedo (retângulo). Marcas de exemplo em volta do herói.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 --render-thread safe \
#   -s ../ferramentas/arvores-admin-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(n: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + n + ".png")
	print("foto ", n)
func _initialize() -> void:
	root.size = Vector2i(1600, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	if m.grafico:
		m.grafico.auto = false
		m.grafico.nivel = 2
	var x := float(OS.get_environment("FOTO_X")) if OS.get_environment("FOTO_X") != "" else 40.0
	var z := float(OS.get_environment("FOTO_Z")) if OS.get_environment("FOTO_Z") != "" else 20.0
	var yaw := float(OS.get_environment("FOTO_YAW")) if OS.get_environment("FOTO_YAW") != "" else 0.0
	for vez in 3:
		m.mov.por_em(Vector3(x, 0, z))
		m.heroi.position = m.mov.posicao()
		m.cam.yaw = yaw
		m.cam.colocar(m.heroi.position)
		await esperar(120)
	m.P.arv_admin = true
	preload("res://idioma.gd").trocar("pt")
	m.arvores_admin.teste = true
	# 1) Configurações > Ajustes
	m.menu_topo.abrir("config")
	await esperar(30)
	await foto("1-configuracoes-ajustes")
	m.menu_topo.fechar()
	await esperar(10)
	# 2) modo aberto: marcas de exemplo (pôr na frente do herói; tirar em cima das árvores mais perto)
	var A = m.arvores_admin
	var hp := Vector2(m.heroi.position.x, m.heroi.position.z)
	var fc: Vector3 = -m.camera.global_transform.basis.z
	var frente := Vector2(fc.x, fc.z).normalized() # para onde a câmera olha
	var lado := Vector2(-frente.y, frente.x)
	var Q := 4.0
	var marcas := {}
	var c0 := hp + frente * 14.0
	for di in range(-3, 3):
		for dk in range(-2, 2):
			var p := c0 + lado * di * Q + frente * dk * Q
			marcas[Vector2i(floori(p.x / Q), floori(p.y / Q))] = 3 if di < -1 else (2 if di < 1 else 1)
	var arv: Array = m.arvores_mata.keys().filter(func(pos): return pos.distance_to(hp) > 6.0 and pos.distance_to(hp) < 40.0 and (pos - hp).normalized().dot(frente) > 0.3 and not marcas.has(Vector2i(floori(pos.x / 4.0), floori(pos.y / 4.0))))
	arv.sort_custom(func(a, b): return a.distance_to(hp) < b.distance_to(hp))
	for pos in arv.slice(0, 6):
		marcas[Vector2i(floori(pos.x / Q), floori(pos.y / Q))] = 9
	A.ativo = true
	m.hud.modo_construcao = true
	A.painel.visible = true
	A.painel_acoes.visible = true
	A.marcas = marcas
	A._desfazer.append([])
	A._escolher(2)
	A._refazer()
	await esperar(30)
	var bx := MeshInstance3D.new()
	bx.mesh = BoxMesh.new()
	A.add_child(bx)
	bx.position = A._previa["tronco_0"].multimesh.get_instance_transform(0).origin + Vector3(0, 1, 0)
	var mi2 := MeshInstance3D.new()
	mi2.mesh = m._malhas_mata["tronco_0"]
	A.add_child(mi2)
	mi2.position = bx.position + Vector3(2, -1, 0)
	await esperar(5)
	await foto("2-modo-aberto")
	var cam2 := Camera3D.new()
	A.add_child(cam2)
	cam2.position = mi2.position + Vector3(0, 3, 9)
	cam2.look_at(mi2.position + Vector3(0, 2, 0))
	cam2.make_current()
	await esperar(5)
	await foto("dbg")
	var g0 = A._previa["tronco_0"]
	var mt0 = m._malhas_mata["tronco_0"].surface_get_material(0)
	print("mat ", mt0, " ", mt0.get_class(), " sc ", m._malhas_mata["tronco_0"].get_surface_count(), " shader ", mt0.get("shader"))
	if mt0 is BaseMaterial3D: print("transp ", mt0.transparency, " fade ", mt0.distance_fade_mode, " ", mt0.distance_fade_min_distance, " ", mt0.distance_fade_max_distance, " alb ", mt0.albedo_color, " vis ", mt0.get("visibility_range_end"))
	print("t0 ", g0.multimesh.get_instance_transform(0), " heroi ", m.heroi.position, " aabb ", g0.multimesh.get_aabb(), " vis ", g0.is_visible_in_tree(), " mesh aabb ", g0.multimesh.mesh.get_aabb())
	print("previa ", A._previa.keys(), " ", A._previa.values().map(func(g): return g.multimesh.instance_count), " malhas ", m._malhas_mata.keys(), " ocultas ", A._ocultas.size())
	quit()
	return
	# 3) arrastando um retângulo (Muita)
	A._escolher(3)
	var p0 := c0 + frente * 6.0 + lado * 8.0
	A._arr_a = Vector2i(floori(p0.x / Q), floori(p0.y / Q))
	A._arr_b = A._arr_a + Vector2i(4, 3)
	A.txt_dica.text = "20 quadrados · solte para marcar"
	A._desenhar_quadrados()
	await esperar(10)
	await foto("3-arrastando")
	# 4) do alto (zoom para longe): a área toda
	A._arr_a = null
	A._arr_b = null
	A._dica()
	A._desenhar_quadrados()
	m.cam.zoom(1.7)
	await esperar(40)
	await foto("4-de-longe")
	quit()
