extends SceneTree
# Tira a foto dos ícones das Terras Livres (ferramentas, blocos, materiais e peças) para mundo_livre/icones/*.png.
# Rodar com a tela (não headless): godot --path . -s res://mundo_livre/icones.gd

const Ferramentas = preload("res://mundo_livre/ferramentas3d.gd")
const Pecas = preload("res://mundo_livre/pecas.gd")
const DL = preload("res://mundo_livre/dados_livres.gd")
const LADO := 160

var vp: SubViewport
var cam: Camera3D
var palco: Node3D
var fila: Array = []
var pecas
var _espera := 0

func _initialize() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://mundo_livre/icones"))
	vp = SubViewport.new()
	vp.size = Vector2i(LADO, LADO)
	vp.transparent_bg = true
	vp.own_world_3d = true
	vp.msaa_3d = Viewport.MSAA_4X
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(vp)
	var env := Environment.new()
	env.background_mode = Environment.BG_CLEAR_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.75, 0.78, 0.85)
	env.ambient_light_energy = 0.6
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var we := WorldEnvironment.new()
	we.environment = env
	vp.add_child(we)
	var sol := DirectionalLight3D.new()
	sol.rotation_degrees = Vector3(-50, 35, 0)
	sol.light_energy = 1.1
	vp.add_child(sol)
	var luz2 := DirectionalLight3D.new()
	luz2.rotation_degrees = Vector3(-20, -140, 0)
	luz2.light_energy = 0.45
	vp.add_child(luz2)
	cam = Camera3D.new()
	cam.fov = 28.0
	vp.add_child(cam)
	cam.current = true
	pecas = Pecas.new()
	root.add_child(pecas)
	pecas.preparar()
	for t in ["pa", "picareta", "machado"]:
		fila.append([t, "ferramenta"])
	for t in ["terra", "areia", "bloco_pedra", "madeira", "palha"]:
		fila.append([t, "item"])
	for t in pecas.TIPOS:
		fila.append([t, "peca"])
	for t in DL.ESTACOES:
		fila.append([t, "estacao"])
	# -- fogueira muda: refaz só esses
	var so := OS.get_cmdline_user_args()
	if not so.is_empty():
		fila = fila.filter(func(f): return f[0] in so)

func _mat(tex: String, cor := Color.WHITE, esc := 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = load("res://mundo_livre/tex/%s.jpg" % tex)
	m.albedo_color = cor
	m.uv1_triplanar = true
	m.uv1_scale = Vector3.ONE * esc
	m.roughness = 0.9
	return m

func _bloco(n: Node3D, lado: Material, topo: Material) -> void:
	var b := BoxMesh.new()
	b.size = Vector3.ONE
	var mi := MeshInstance3D.new()
	mi.mesh = b
	mi.material_override = lado
	n.add_child(mi)
	if topo:
		var t := BoxMesh.new()
		t.size = Vector3(1.02, 0.16, 1.02)
		var mt := MeshInstance3D.new()
		mt.mesh = t
		mt.material_override = topo
		mt.position.y = 0.43
		n.add_child(mt)

func _montar(id: String, tipo: String) -> Node3D:
	var n := Node3D.new()
	match tipo:
		"ferramenta":
			var f: Node3D = Ferramentas.criar(id)
			f.rotation_degrees = Vector3(0, 0, -42)
			n.add_child(f)
		"estacao":
			var m: Node3D
			if String(DL.ESTACOES[id][1]) == "": # fogueira e canteiro: montados na construcao.gd
				var c = load("res://mundo_livre/construcao.gd").new()
				m = c._modelo_estacao(id)
				c.free()
				for pt in m.find_children("*", "CPUParticles3D", true, false):
					pt.free()
				if id == "fogueira": # chama parada no lugar das faíscas
					var ch := MeshInstance3D.new()
					var cm := CylinderMesh.new()
					cm.top_radius = 0.0
					cm.bottom_radius = 0.16
					cm.height = 0.5
					ch.mesh = cm
					var mc := StandardMaterial3D.new()
					mc.albedo_color = Color(1.0, 0.6, 0.15)
					mc.emission_enabled = true
					mc.emission = Color(1.0, 0.5, 0.1)
					mc.emission_energy_multiplier = 1.5
					ch.material_override = mc
					ch.position.y = 0.3
					m.add_child(ch)
				if id == "canteiro":
					for k in 6:
						var pl: Node3D = (load("res://modelos/natureza/Plant_1.gltf") as PackedScene).instantiate()
						pl.position = Vector3(-0.55 + (k % 3) * 0.55, 0.26, -0.27 + (k / 3) * 0.54)
						pl.scale = Vector3.ONE * 0.3
						m.add_child(pl)
			else:
				m = (load(String(DL.ESTACOES[id][1])) as PackedScene).instantiate()
			m.rotation.y = -0.5
			n.add_child(m)
		"peca":
			var mi := MeshInstance3D.new()
			mi.mesh = pecas.malha(id)
			n.add_child(mi)
			if id == "porta" or id == "janela":
				mi.rotation_degrees.y = 0
		"item":
			match id:
				"terra":
					_bloco(n, _mat("brown_mud_leaves_01"), _mat("forrest_ground_01"))
				"areia":
					_bloco(n, _mat("stony_dirt_path", Color(1.1, 1.0, 0.8)), null)
				"bloco_pedra":
					_bloco(n, _mat("stacked_stone_wall", Color(0.82, 0.82, 0.82), 2.0), null)
				"madeira":
					var casca := _mat("medieval_wood", Color(0.75, 0.55, 0.38), 0.6)
					var miolo := StandardMaterial3D.new()
					miolo.albedo_color = Color(0.86, 0.68, 0.45)
					miolo.roughness = 0.9
					for p in [Vector3(-0.21, 0, 0), Vector3(0.21, 0, 0), Vector3(0, 0.36, 0)]:
						var c := CylinderMesh.new()
						c.top_radius = 0.2
						c.bottom_radius = 0.2
						c.height = 1.0
						c.radial_segments = 16
						var mi2 := MeshInstance3D.new()
						mi2.mesh = c
						mi2.material_override = casca
						mi2.rotation_degrees = Vector3(90, 0, 0)
						mi2.position = p
						n.add_child(mi2)
						var tampa := CylinderMesh.new()
						tampa.top_radius = 0.17
						tampa.bottom_radius = 0.17
						tampa.height = 0.02
						var mi3 := MeshInstance3D.new()
						mi3.mesh = tampa
						mi3.material_override = miolo
						mi3.rotation_degrees = Vector3(90, 0, 0)
						mi3.position = p + Vector3(0, 0, 0.5)
						n.add_child(mi3)
				"palha":
					var c2 := CylinderMesh.new()
					c2.top_radius = 0.34
					c2.bottom_radius = 0.26
					c2.height = 1.1
					c2.radial_segments = 20
					var mp := MeshInstance3D.new()
					mp.mesh = c2
					mp.material_override = _mat("thatch_roof_angled", Color(1.2, 1.05, 0.7), 1.2)
					mp.rotation_degrees = Vector3(0, 0, 70)
					n.add_child(mp)
					var fita := CylinderMesh.new()
					fita.top_radius = 0.31
					fita.bottom_radius = 0.31
					fita.height = 0.1
					var mf := MeshInstance3D.new()
					mf.mesh = fita
					var mc := StandardMaterial3D.new()
					mc.albedo_color = Color(0.5, 0.3, 0.15)
					mf.material_override = mc
					mf.rotation_degrees = Vector3(0, 0, 70)
					n.add_child(mf)
	return n

func _caixa(n: Node3D) -> AABB:
	var a := AABB()
	var primeiro := true
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var c: AABB = (mi as MeshInstance3D).global_transform * (mi as MeshInstance3D).mesh.get_aabb()
		a = c if primeiro else a.merge(c)
		primeiro = false
	return a

func _process(_dt: float) -> bool:
	if _espera > 0:
		_espera -= 1
		if _espera == 0:
			var atual: Array = fila.pop_front()
			var img := vp.get_texture().get_image()
			img.save_png("res://mundo_livre/icones/%s.png" % atual[0])
			print("ícone ", atual[0])
			palco.queue_free()
			palco = null
		return false
	if fila.is_empty():
		return true
	var item: Array = fila[0]
	palco = _montar(item[0], item[1])
	vp.add_child(palco)
	var a := _caixa(palco)
	var c := a.get_center()
	var r := a.size.length() * 0.5
	var dir := Vector3(1.0, 0.75, 1.25).normalized()
	if item[1] == "ferramenta":
		r *= 0.75 # cabo comprido: chega mais perto para a cabeça aparecer
	if item[1] == "ferramenta":
		dir = Vector3(0, 0.15, 1).normalized()
	var dist := r / tan(deg_to_rad(cam.fov * 0.5)) * 1.02
	cam.position = c + dir * dist
	cam.look_at(c)
	_espera = 4
	return false
