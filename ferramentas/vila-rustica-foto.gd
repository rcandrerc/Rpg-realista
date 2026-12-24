extends SceneTree
# Fotos da vila inicial (Clareira e Juncal) como o jogo desenha (vilas_mundo.gd com o mundo.json de verdade), com a luz,
# o céu e a pintura toon do jogo (main.gd), o chão na altura do terreno, sem servidor e sem NPC.
# André 2026-12-24 ("casas de palha... me mostra o projeto. Só foto primeiro").
# Uso: FOTO_SAIDA=/pasta [FOTO_PREFIXO=antes-] xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/vila-rustica-foto.gd
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var prefixo := OS.get_environment("FOTO_PREFIXO")
var cam: Camera3D

class Principal extends Node3D:
	var mundo: Dictionary
	var terreno
	var folhas: Array = []
	var lentidao = null
	var online = null
	var heroi = null
	var pintados := {}
	func pintar(raiz: Node, _personagem: bool, _ruivo := false) -> void:
		for mi in raiz.find_children("*", "MeshInstance3D", true, false):
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			for i in mi.mesh.get_surface_count():
				var m = mi.mesh.surface_get_material(i)
				if not (m is StandardMaterial3D):
					continue
				if not pintados.has(m):
					var n: StandardMaterial3D = m.duplicate()
					n.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
					n.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
					n.metallic = 0.0
					n.roughness = 1.0
					n.normal_enabled = false
					if n.albedo_texture:
						n.albedo_color = n.albedo_color.lerp(Color.WHITE, 0.3)
					if n.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
						n.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
						n.alpha_scissor_threshold = 0.5
						n.cull_mode = BaseMaterial3D.CULL_DISABLED
					pintados[m] = n
				mi.mesh.surface_set_material(i, pintados[m])

func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + prefixo + nome + ".png")
	print("FOTO ", prefixo + nome)
func olhar(alvo: Vector3, yaw: float, pitch: float, dist: float) -> void:
	cam.position = alvo + Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) * dist
	cam.look_at(alvo)
	await esperar(8)

# o chão: grade de 1 m na altura do terreno, com a textura de grama do jogo
func chao(m: Principal, c: Vector2, r: float) -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := int(r * 2)
	var p := func(i: int, j: int) -> Vector3:
		var x := c.x - r + i
		var z := c.y - r + j
		return Vector3(x, m.terreno.altura_mundo(x, z), z)
	for i in n:
		for j in n:
			var a: Vector3 = p.call(i, j)
			var b: Vector3 = p.call(i + 1, j)
			var cc: Vector3 = p.call(i + 1, j + 1)
			var d: Vector3 = p.call(i, j + 1)
			for v in [a, cc, b, a, d, cc]:
				st.set_uv(Vector2(v.x, v.z) / 6.0)
				st.add_vertex(v)
	st.generate_normals()
	var gm := StandardMaterial3D.new()
	gm.albedo_texture = ImageTexture.create_from_image(Image.load_from_file(ProjectSettings.globalize_path("res://../client/public/assets/cenario/pintado/forrest_ground_01.jpg")))
	gm.albedo_color = Color(0.78, 0.92, 0.62)
	gm.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	gm.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	gm.roughness = 1.0
	gm.cull_mode = BaseMaterial3D.CULL_DISABLED
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = gm
	root.add_child(mi)

func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	var env := Environment.new()
	var img := Image.load_from_file(ProjectSettings.globalize_path("res://../client/public/assets/ceu/kloofendal_48d_partly_cloudy_puresky_1k.hdr"))
	var ceu := PanoramaSkyMaterial.new()
	ceu.panorama = ImageTexture.create_from_image(img)
	var sky := Sky.new()
	sky.sky_material = ceu
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("cfe2ff")
	env.ambient_light_energy = 0.4
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.68
	env.fog_enabled = true
	env.fog_light_color = Color("a9c8e6")
	env.fog_density = 0.0015
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.22
	var we := WorldEnvironment.new()
	we.environment = env
	root.add_child(we)
	var sol := DirectionalLight3D.new()
	sol.light_color = Color("fff1d6")
	sol.light_energy = 0.9
	sol.shadow_enabled = true
	sol.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sol.directional_shadow_max_distance = 80.0
	sol.rotation = Vector3(deg_to_rad(-52), deg_to_rad(60), 0)
	root.add_child(sol)
	cam = Camera3D.new()
	cam.fov = 60
	cam.far = 600
	root.add_child(cam)
	_rodar.call_deferred()

func _rodar() -> void:
	await process_frame
	var m := Principal.new()
	m.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	m.terreno = load("res://terreno.gd").new(m.mundo)
	root.add_child(m)
	var V = load("res://vilas_mundo.gd").new(m)
	m.add_child(V)
	V.set_process(false)
	V._pedido = true
	ResourceLoader.load_threaded_request(V.ARQUIVO)
	if ResourceLoader.exists(V.ARQUIVO_CIDADE):
		ResourceLoader.load_threaded_request(V.ARQUIVO_CIDADE)
	ResourceLoader.load_threaded_request(V.FOGUEIRA)
	var k := 0
	while not V._carregado() and k < 2000:
		k += 1
		await process_frame
	# a terra das trilhas: FOTO_TERRA = outra textura (a "real" das vilas), FOTO_CLAREIA = mais clara (1.0 = igual)
	if OS.get_environment("FOTO_TERRA") != "" or OS.get_environment("FOTO_CLAREIA") != "":
		var arq := OS.get_environment("FOTO_TERRA") if OS.get_environment("FOTO_TERRA") != "" else ProjectSettings.globalize_path("res://modelos/stony_dirt_path.jpg")
		var im := Image.load_from_file(arq)
		var cl := float(OS.get_environment("FOTO_CLAREIA")) if OS.get_environment("FOTO_CLAREIA") != "" else 1.0
		im.adjust_bcs(cl, 1.0, 1.0)
		im.generate_mipmaps()
		V._mat_calcada(true).set_shader_parameter("terra_tex", ImageTexture.create_from_image(im))
	Engine.set_meta("vilas_tudo_junto", true)
	for Vi in V.vilas:
		var id := str(Vi.id)
		if id != "clareira" and id != "juncal":
			continue
		V._montar(Vi)
		while V._obra:
			await process_frame
		var c := Vector3(float(Vi.x), 0, float(Vi.z))
		c.y = m.terreno.altura_mundo(c.x, c.z)
		chao(m, Vector2(c.x, c.z), 48.0)
		var yaw := _giro(id) # a câmera do lado da estrada (o Salão do lado contrário)
		await esperar(20)
		await olhar(c + Vector3(0, 1, 0), yaw + 0.35, 0.95, 52.0)
		await foto(id + "-1-cima")
		await olhar(c + Vector3(0, 2.5, 0), yaw + 0.15, 0.32, 30.0)
		await foto(id + "-2-chegada")
		await olhar(c + Vector3(0, 2.5, 0), yaw + PI - 0.5, 0.35, 28.0)
		await foto(id + "-3-de-tras")
		# a venda de perto (de frente para a varanda)
		var b: Dictionary = Vi.banca
		var bp := Vector3(float(b.x), m.terreno.altura_mundo(float(b.x), float(b.z)) + 1.6, float(b.z))
		await olhar(bp, float(b.ry) - 0.3, 0.2, 10.0)
		await foto(id + "-4-venda")
		await olhar(bp + Vector3(0, 0.6, 0), float(b.ry) + 0.35, 0.05, 5.5)
		await foto(id + "-4-toldo")
		# a praça com a árvore: a câmera do outro lado da praça, olhando a cerejeira
		for e in Vi.enfeites:
			if str(e.m) == "cerejeira":
				var t := Vector3(float(e.x), 0, float(e.z))
				t.y = m.terreno.altura_mundo(t.x, t.z) + 2.2
				await olhar(t, atan2(c.x - t.x, c.z - t.z), 0.16, 13.0)
				await foto(id + "-5-praca")
		# de perto: o varal e a lenha (o primeiro de cada)
		var vistos := {}
		for e in Vi.enfeites:
			if str(e.m) in ["varal", "lenha"] and not vistos.has(str(e.m)):
				vistos[str(e.m)] = true
				var q := Vector3(float(e.x), 0, float(e.z))
				q.y = m.terreno.altura_mundo(q.x, q.z) + (1.3 if str(e.m) == "varal" else 0.5)
				# a lenha fica encostada na parede: a câmera do lado de fora (do centro da casa mais perto para ela)
				var lado := float(e.ry) + 0.4
				if str(e.m) == "lenha":
					var perto := Vector2.INF
					for cs in Vi.casas:
						var cp := Vector2(float(cs.x), float(cs.z))
						if cp.distance_to(Vector2(q.x, q.z)) < perto.distance_to(Vector2(q.x, q.z)):
							perto = cp
					lado = atan2(q.x - perto.x, q.z - perto.y) + 0.5
				await olhar(q, lado, 0.3, 3.6)
				await foto(id + "-6-" + str(e.m))
		V.montadas[id].free()
		V.montadas.erase(id)
	quit()

# de onde a estrada chega (o giro do blocoVilaInicial em shared/dados.js: 0 = +z)
func _giro(id: String) -> float:
	return PI / 2 if id == "clareira" else PI
