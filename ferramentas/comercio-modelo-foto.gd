extends SceneTree
# Fotos só do modelo da Casa do Comércio da cidade (vilas3d/vilas.glb, nós cid_comercio_*), num chão de grama com sol,
# sem o jogo (André 2026-12-21). Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/comercio-modelo-foto.gd
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var cam: Camera3D
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
	print("foto ", nome)
func por(no_glb: Node, nome: String, pai: Node3D) -> void:
	var n := no_glb.find_child(nome, true, false)
	if n == null:
		print("sem ", nome); return
	var c := n.duplicate()
	pai.add_child(c)
	c.transform = Transform3D()
func vista(nome: String, de: Vector3, para: Vector3, fov := 60.0) -> void:
	cam.fov = fov
	cam.look_at_from_position(de, para)
	await esperar(20)
	await foto(nome)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	var mundo := Node3D.new()
	root.add_child(mundo)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("9cc4e8")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("cfe2ff")
	env.ambient_light_energy = 0.55
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.8
	var we := WorldEnvironment.new()
	we.environment = env
	mundo.add_child(we)
	var sol := DirectionalLight3D.new()
	sol.light_color = Color("fff1d6")
	sol.light_energy = 1.0
	sol.shadow_enabled = true
	sol.rotation = Vector3(deg_to_rad(-50), deg_to_rad(35), 0)
	mundo.add_child(sol)
	var chao := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(80, 80)
	var mg := StandardMaterial3D.new()
	mg.albedo_color = Color("6f8f3e")
	pm.material = mg
	chao.mesh = pm
	mundo.add_child(chao)
	var glb: Node = load("res://vilas3d/vilas.glb").instantiate()
	var dentro := OS.get_environment("FOTO_DENTRO") != ""
	var casa := Node3D.new()
	mundo.add_child(casa)
	por(glb, "cid_comercio_terreo" if dentro else "cid_comercio", casa)
	var obra := Node3D.new()
	obra.position = Vector3(30, 0, 0)
	mundo.add_child(obra)
	por(glb, "cid_comercio_obra", obra)
	cam = Camera3D.new()
	mundo.add_child(cam)
	cam.current = true
	await esperar(10)
	if dentro:
		await vista("dentro_balcao", Vector3(0, 2.2, 4.5), Vector3(0, 1.2, -4.5), 70)
		await vista("dentro_esquerda", Vector3(1.8, 2.0, 2.5), Vector3(-3.5, 1.0, -1.0), 70)
		await vista("dentro_direita", Vector3(-1.8, 2.0, 2.5), Vector3(3.5, 1.0, -1.0), 70)
		await vista("dentro_porta", Vector3(0, 2.0, -2.0), Vector3(-2.5, 1.2, 5.0), 70)
	else:
		await vista("fora_frente", Vector3(0, 6, 26), Vector3(0, 4, 0))
		await vista("fora_lado", Vector3(19, 9, 19), Vector3(0, 3.5, 0))
		await vista("fora_tras", Vector3(-14, 10, -20), Vector3(0, 3.5, 0))
		await vista("obra", Vector3(30, 9, 18), Vector3(30, 0.5, 0))
	quit()
