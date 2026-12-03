extends SceneTree
# Fotos da dungeon de grade (dungeon.gd) sem o jogo inteiro: só a grade, as tochas e um boneco.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/dungeons/foto-grade.gd
const Terreno = preload("res://terreno.gd")
const Dungeon = preload("res://dungeon.gd")
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"

class Falso extends Node3D:
	var heroi: Node3D

func esperar(n: int) -> void:
	for i in n:
		await process_frame

var cam: Camera3D
func foto(nome: String) -> void:
	await esperar(6)
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
	print("foto ", nome)

func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	var mundo: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	var T = Terreno.new(mundo)
	var m := Falso.new()
	root.add_child(m)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.02, 0.02, 0.03)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("8a96b0")
	env.ambient_light_energy = 0.8
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.9
	env.fog_enabled = true
	env.fog_light_color = Color(0.05, 0.05, 0.07)
	env.fog_density = 0.02
	var we := WorldEnvironment.new()
	we.environment = env
	m.add_child(we)
	m.heroi = Node3D.new()
	m.add_child(m.heroi)
	var boneco := MeshInstance3D.new()
	var cap := CapsuleMesh.new()
	cap.radius = 0.3
	cap.height = 1.7
	boneco.mesh = cap
	boneco.position.y = 0.85
	m.heroi.add_child(boneco)
	var D: Dictionary = T.dungeons[0]
	var dg = Dungeon.new(m, T, D)
	m.add_child(dg)
	cam = Camera3D.new()
	cam.fov = 70.0
	m.add_child(cam)
	cam.make_current()
	var nos: Array = D.nos
	var alvo := OS.get_environment("FOTO_NOS")
	var lista := [0, 1, 2, 3, 4, 5, 6, 7, 8, 10] if alvo == "" else Array(alvo.split(",")).map(func(s): return int(s))
	for k in lista:
		var n = nos[k]
		var prox = nos[mini(k + 1, nos.size() - 1)] if k < 10 else nos[9]
		var p := Vector3(float(n.x), float(n.y), float(n.z))
		var q := Vector3(float(prox.x), float(prox.y), float(prox.z))
		var dir := Vector3(q.x - p.x, 0, q.z - p.z).normalized()
		var h = T.no_dungeon(p.x, p.z)
		var y: float = float(h.y) if h != null and not h.is_empty() else p.y
		m.heroi.position = Vector3(p.x, y, p.z) + dir * 2.0
		await esperar(60) # monta os pedaços (3 ms por quadro)
		cam.global_position = Vector3(p.x, y, p.z) - dir * 4.0 + Vector3(0, 2.2, 0)
		cam.look_at(Vector3(p.x, y + 1.2, p.z) + dir * 8.0, Vector3.UP)
		await foto("dg-no-%02d" % k)
	# vista de cima: o teto só aparece por baixo, então de cima se vê o chão do labirinto inteiro
	if OS.get_environment("FOTO_CIMA") != "":
		var cx: Rect2 = D.caixa
		var sol := DirectionalLight3D.new()
		sol.rotation = Vector3(deg_to_rad(-70), deg_to_rad(30), 0)
		m.add_child(sol)
		dg.PERTO = 1000.0
		dg.LONGE = 2000.0
		for k in nos.size():
			m.heroi.position = Vector3(float(nos[k].x), float(nos[k].y), float(nos[k].z))
			await esperar(25)
		cam.projection = Camera3D.PROJECTION_ORTHOGONAL
		cam.size = maxf(cx.size.x, cx.size.y) * 1.02
		cam.global_position = Vector3(cx.get_center().x, 40.0, cx.get_center().y)
		cam.look_at(Vector3(cx.get_center().x, -20, cx.get_center().y), Vector3.FORWARD)
		cam.far = 200.0
		root.size = Vector2i(1000, 1000)
		await esperar(10)
		await foto("dg-cima")
	quit()
