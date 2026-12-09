extends SceneTree
# Vídeo de teste da corrida (só no PC): godot --path <teste-tripo> -s _run_lobo.gd -- <tipo> <modo> <saida_dir>
# tipo: jogo (lobo.glb do Age of Embers em res://lobo_jogo.glb) ou lava (lobo_lava.gd). modo: modo do lobo_lava.
# Roteiro: parado 1 s, andar 3 m/s 3 s, trote ~6 m/s 3 s, galope 9 m/s 4 s. Câmera de lado, chão quadriculado de 1 m.

const FPS := 30
var tipo := "lava"
var modo := 0
var saida := "/tmp/q"
var lobo: Node3D
var anim: AnimationPlayer
var cam: Camera3D
var t := 0.0
var quadro_t := 0.0
var quadro := 0
var mistura := 0.0
var lento := 1.0
var atual := ""

func _initialize() -> void:
	var a := OS.get_cmdline_user_args()
	tipo = a[0]
	modo = int(a[1])
	saida = a[2]
	if a.size() > 3:
		lento = float(a[3])
	DirAccess.make_dir_recursive_absolute(saida)
	Engine.time_scale = 1.0 / lento
	var w := Node3D.new()
	root.add_child(w)
	var env := WorldEnvironment.new()
	env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR
	env.environment.background_color = Color(0.62, 0.74, 0.86)
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color(0.7, 0.7, 0.75)
	env.environment.ambient_light_energy = 0.6
	w.add_child(env)
	var sol := DirectionalLight3D.new()
	sol.rotation_degrees = Vector3(-50, 30, 0)
	sol.shadow_enabled = true
	w.add_child(sol)
	# chão quadriculado (1 m) para ver se a pata desliza
	var img := Image.create(64, 64, false, Image.FORMAT_RGB8)
	for y in 64:
		for x in 64:
			var c := ((x / 32) + (y / 32)) % 2 == 0
			img.set_pixel(x, y, Color(0.55, 0.6, 0.45) if c else Color(0.42, 0.47, 0.34))
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = ImageTexture.create_from_image(img)
	mat.uv1_scale = Vector3(200, 200, 1) # plano 400 m: 1 quadrado = 1 m (2 por textura)
	mat.uv1_scale = Vector3(200, 200, 1)
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	var chao := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(400, 400)
	chao.mesh = pm
	chao.material_override = mat
	chao.position.z = 150
	w.add_child(chao)
	if tipo == "jogo":
		var cena: Node3D = (load(OS.get_environment("MODELO") if OS.get_environment("MODELO") != "" else "res://lobo_jogo.glb") as PackedScene).instantiate()
		lobo = Node3D.new()
		lobo.add_child(cena)
		var aabb := AABB()
		var primeiro := true
		for m in cena.find_children("*", "MeshInstance3D", true, false):
			var b: AABB = m.global_transform * m.get_aabb() if false else _caixa(cena, m)
			aabb = b if primeiro else aabb.merge(b)
			primeiro = false
		var k := 1.35 / aabb.size.y
		cena.scale = Vector3.ONE * k
		cena.position.y = -aabb.position.y * k
		anim = cena.find_child("AnimationPlayer", true, false)
		print("anims do jogo: ", anim.get_animation_list())
		for n in anim.get_animation_list():
			anim.get_animation(n).loop_mode = Animation.LOOP_LINEAR
		w.add_child(lobo)
	else:
		lobo = load("res://lobo_lava.gd").new()
		w.add_child(lobo)
	cam = Camera3D.new()
	cam.fov = 40
	w.add_child(cam)

func _caixa(raiz: Node3D, m: MeshInstance3D) -> AABB:
	var tr := Transform3D()
	var n: Node = m
	while n != raiz and n != null:
		if n is Node3D:
			tr = (n as Node3D).transform * tr
		n = n.get_parent()
	return tr * m.get_aabb()

var _modo_posto := false
func _process(_d: float) -> bool:
	var dt := _d
	if tipo == "lava" and not _modo_posto and lobo.get("sk") != null:
		_modo_posto = true
		if lobo.has_method("trocar_modo"):
			for i in modo:
				lobo.trocar_modo()
		elif lobo.get("estilo") != null:
			lobo.estilo.estilo = modo
	# roteiro da mistura (0,4 = andar 3 m/s; 0,6 ≈ 5 m/s; 1 = 9 m/s)
	var alvo := 0.0
	if OS.get_environment("ROSTO") != "": t = 0.0
	if t > 1.0: alvo = 0.4
	if t > 4.0: alvo = 0.62
	if t > 7.0: alvo = 1.0
	mistura = move_toward(mistura, alvo, dt * 2.5)
	var vel := 0.0
	if tipo == "jogo":
		vel = lerp(0.0, 3.0, mistura / 0.4) if mistura <= 0.4 else lerp(3.0, 9.0, (mistura - 0.4) / 0.6)
		var a := "parada"
		if vel > 4.4: a = "corrida"
		elif vel > 0.35: a = "andar"
		if a != atual and anim.has_animation(a):
			anim.play(a, 0.25)
			atual = a
		var refs := {"parada": 1.0, "andar": 3.0, "corrida": 8.0}
		if OS.get_environment("REFS") != "":
			var rr := OS.get_environment("REFS").split(",")
			refs = {"parada": 1.0, "andar": float(rr[0]), "corrida": float(rr[1])}
		var ref: float = refs[a]
		anim.speed_scale = (clampf(vel / ref, 0.6, 1.25) if a != "parada" else 1.0)
	else:
		vel = lobo.mover(mistura)
	lobo.position.z += vel * dt
	if OS.get_environment("ROSTO") != "":
		var ang := float(OS.get_environment("ROSTO"))
		var foco := Vector3(0, 1.05, lobo.position.z + 0.75)
		cam.position = foco + Vector3(sin(ang), 0.05, cos(ang)) * 1.3
		cam.look_at(foco)
	else:
		cam.position = Vector3(5.2, 1.1, lobo.position.z + 0.3)
		cam.look_at(Vector3(0, 0.6, lobo.position.z + 0.3))
	t += dt
	quadro_t += dt
	if quadro_t > 0.05:
		var img := root.get_viewport().get_texture().get_image()
		img.save_jpg("%s/%05d.jpg" % [saida, quadro], 0.9)
		quadro += 1
	return quadro_t > (2.0 if OS.get_environment("ROSTO") != "" else 11.0)  or false and t > (11.0 if lento <= 1.0 else 11.0)
