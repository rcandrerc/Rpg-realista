extends SceneTree
# Teste no PC: montaria.gd do jogo com o lobo vermelho e a Ruiva (vrm) montada. Mesmo roteiro do _run_lobo.gd.
const Montaria = preload("res://montaria_jogo.gd")
const Vrm = preload("res://vrm_carregar.gd")

class FakeMain extends Node3D:
	var terreno = null
	func modelo(id: String) -> Node3D:
		var n: Node3D = (load("res://lobo_jogo.glb") as PackedScene).instantiate()
		add_child(n)
		return n
	func contorno(_no, _m) -> void:
		pass
	func esqueleto(no: Node) -> Skeleton3D:
		var l := no.find_children("*", "Skeleton3D", true, false)
		return l[0] if l.size() > 0 else null

var m: FakeMain
var heroi: Node3D
var mont
var cam: Camera3D
var t := 0.0
var quadro := 0
var mistura := 0.0
var saida := ""
var id := "lobo"
var lento := 1.0
var angulo := 0.0

func _initialize() -> void:
	var a := OS.get_cmdline_user_args()
	id = a[0]
	saida = a[1]
	if a.size() > 2:
		lento = float(a[2])
	if a.size() > 3:
		angulo = float(a[3])
	Engine.time_scale = 1.0 / lento
	DirAccess.make_dir_recursive_absolute(saida)
	m = FakeMain.new()
	root.add_child(m)
	var env := WorldEnvironment.new()
	env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR
	env.environment.background_color = Color(0.62, 0.74, 0.86)
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color(0.7, 0.7, 0.75)
	env.environment.ambient_light_energy = 0.6
	m.add_child(env)
	var sol := DirectionalLight3D.new()
	sol.rotation_degrees = Vector3(-50, 30, 0)
	sol.shadow_enabled = true
	m.add_child(sol)
	var img := Image.create(64, 64, false, Image.FORMAT_RGB8)
	for y in 64:
		for x in 64:
			img.set_pixel(x, y, Color(0.55, 0.6, 0.45) if ((x / 32) + (y / 32)) % 2 == 0 else Color(0.42, 0.47, 0.34))
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = ImageTexture.create_from_image(img)
	mat.uv1_scale = Vector3(200, 200, 1)
	var chao := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(400, 400)
	chao.mesh = pm
	chao.material_override = mat
	chao.position.z = 150
	m.add_child(chao)
	heroi = Node3D.new()
	m.add_child(heroi)
	var vrm: Node3D = Vrm.carregar("res://ruiva_teste.vrm")
	heroi.add_child(vrm)
	var esq: Skeleton3D = m.esqueleto(vrm)
	# de frente para +Z (como o herói do jogo)
	var hips := esq.get_bone_global_rest(esq.find_bone("J_Bip_C_Hips")).origin
	var dedo := esq.get_bone_global_rest(esq.find_bone("J_Bip_L_ToeBase")).origin - esq.get_bone_global_rest(esq.find_bone("J_Bip_L_Foot")).origin
	if (esq.global_transform.basis * dedo).z < 0.0:
		vrm.rotation.y = PI
	print("vrm ok, hips ", hips)
	mont = Montaria.new(m, id, heroi, esq)
	cam = Camera3D.new()
	cam.fov = 40
	m.add_child(cam)

func _process(dt: float) -> bool:
	var alvo := 0.0
	if t > 1.0: alvo = 0.4
	if t > 4.0: alvo = 0.62
	if t > 7.0: alvo = 1.0
	mistura = move_toward(mistura, alvo, dt * 2.5)
	var vel: float = lerp(0.0, 3.0, mistura / 0.4) if mistura <= 0.4 else lerp(3.0, 9.0, (mistura - 0.4) / 0.6)
	heroi.position.z += vel * dt
	mont.passo(dt, vel)
	var foco := Vector3(0, 0.9, heroi.position.z + 0.2)
	cam.position = foco + Vector3(cos(angulo) * 5.4, 0.35, sin(angulo) * 5.4)
	cam.look_at(foco)
	t += dt
	if t > 0.05:
		root.get_viewport().get_texture().get_image().save_jpg("%s/%05d.jpg" % [saida, quadro], 0.9)
		quadro += 1
	return t > 11.0
