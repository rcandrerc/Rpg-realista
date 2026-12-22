extends SceneTree
# Fotos do Pescador com os viveiros de peixe no lugar da canoa (André 2026-12-20): o nó do predios_cidade.glb com a mesma
# luz, céu, névoa e pintura de desenho (toon) do jogo (main.gd montar_ambiente e pintar), num chão de grama, sem servidor.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/pescador-viveiros-foto.gd
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var cam: Camera3D
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
	print("FOTO ", nome)
func olhar(alvo: Vector3, yaw: float, pitch: float, dist: float) -> void:
	cam.position = alvo + Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) * dist
	cam.look_at(alvo)
	await esperar(8)
# a pintura de desenho dos cenários (main.gd pintar, sem personagem)
func pintar(raiz: Node) -> void:
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		for i in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(i)
			if not (m is StandardMaterial3D):
				continue
			var n: StandardMaterial3D = m.duplicate()
			n.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
			n.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
			n.metallic = 0.0
			n.roughness = 1.0
			n.normal_enabled = false
			if n.albedo_texture:
				n.albedo_color = n.albedo_color.lerp(Color.WHITE, 0.3)
			mi.mesh.surface_set_material(i, n)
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
	env.fog_density = 0.0075
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.22
	var we := WorldEnvironment.new()
	we.environment = env
	root.add_child(we)
	var sol := DirectionalLight3D.new()
	sol.light_color = Color("fff1d6")
	sol.light_energy = 0.9
	sol.shadow_enabled = true
	sol.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sol.directional_shadow_max_distance = 20.0
	sol.rotation = Vector3(deg_to_rad(-52), deg_to_rad(60), 0)
	root.add_child(sol)
	var gm := StandardMaterial3D.new()
	gm.albedo_texture = ImageTexture.create_from_image(Image.load_from_file(ProjectSettings.globalize_path("res://../client/public/assets/cenario/pintado/forrest_ground_01.jpg")))
	gm.uv1_scale = Vector3(60, 60, 1)
	gm.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	gm.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	gm.roughness = 1.0
	var p := PlaneMesh.new()
	p.size = Vector2(120, 120)
	var chao := MeshInstance3D.new()
	chao.mesh = p
	chao.material_override = gm
	root.add_child(chao)
	var cena: Node3D = (load("res://vilas3d/predios_cidade.glb") as PackedScene).instantiate()
	pintar(cena)
	for n in cena.get_children():
		n.visible = str(n.name) in ["pescador", "pescador_obra"]
		if str(n.name) == "pescador_obra":
			n.position = Vector3(20, 0, 0)
	root.add_child(cena)
	cam = Camera3D.new()
	cam.fov = 60
	root.add_child(cam)
	await esperar(30)
	await olhar(Vector3(1.5, 1.2, -0.3), 0.75, 0.32, 15.0)
	await foto("1-pescador-frente-lado")
	await olhar(Vector3(4.0, 0.2, -0.5), 1.3, 0.8, 9.0)
	await foto("2-viveiros-de-cima")
	await olhar(Vector3(0.3, 1.0, -0.5), 2.4, 0.35, 12.0)
	await foto("3-pescador-de-tras")
	await olhar(Vector3(21.5, 1.0, -0.3), 0.75, 0.35, 15.0)
	await foto("4-pescador-em-obra")
	quit()
