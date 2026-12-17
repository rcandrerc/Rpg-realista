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
	for t in ["ovo", "leite", "omelete", "mingau", "frutas", "concha", "estrela_mar", "perola"]: # itens da mochila do jogo (vão para res://icones)
		fila.append([t, "comida"])
	for t in ["bicho_ovelha", "bicho_vaca", "bicho_porco", "bicho_lhama", "bicho_galinha", "bicho_cavalo"]: # coleção da ilha (res://icones)
		fila.append([t, "bicho"])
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
			if id == "porteira":
				var fl := MeshInstance3D.new()
				fl.mesh = pecas.malha_folha_porteira()
				fl.position = Vector3(-0.87, 0, 0)
				n.add_child(fl)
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
		"comida":
			_comida(n, id)
		"bicho":
			var arq: String = {"bicho_ovelha": "res://modelos/animais/Sheep.fbx", "bicho_vaca": "res://modelos/animais/Cow.fbx",
				"bicho_porco": "res://modelos/animais/Pig.fbx", "bicho_lhama": "res://modelos/animais/Llama.fbx",
				"bicho_galinha": "res://modelos/monstros/blob_chicken.gltf", "bicho_cavalo": "res://modelos/montaria/Horse.fbx"}[id]
			var b: Node3D = (load(arq) as PackedScene).instantiate()
			b.rotation_degrees = Vector3(0, -40, 0)
			n.add_child(b)
	return n

func _cor(c: Color, rug := 0.6) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rug
	return m

func _peca(n: Node3D, malha: Mesh, mat: Material, pos := Vector3.ZERO, rot := Vector3.ZERO, esc := Vector3.ONE) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = malha
	mi.material_override = mat
	mi.position = pos
	mi.rotation_degrees = rot
	mi.scale = esc
	n.add_child(mi)
	return mi

func _cil(r1: float, r2: float, h: float) -> CylinderMesh:
	var c := CylinderMesh.new()
	c.top_radius = r1
	c.bottom_radius = r2
	c.height = h
	c.radial_segments = 28
	return c

func _esf(r: float, h: float) -> SphereMesh:
	var e := SphereMesh.new()
	e.radius = r
	e.height = h
	return e

func _comida(n: Node3D, id: String) -> void:
	var FM = load("res://mundo_livre/fundo_mar.gd")
	match id:
		"concha":
			var c: Node3D = FM.modelo("concha")
			c.scale = Vector3.ONE * 5.6
			c.rotation_degrees = Vector3(-65, 180, 0)
			n.add_child(c)
		"estrela_mar":
			var e: Node3D = FM.modelo("estrela")
			e.scale = Vector3.ONE * 5.2
			e.rotation_degrees = Vector3(-75, 18, 0)
			n.add_child(e)
		"perola": # três pérolas numa concha aberta
			var o: Node3D = FM.modelo("ostra", false)
			o.scale = Vector3.ONE * 3.6
			o.rotation_degrees = Vector3(-25, 0, 0)
			n.add_child(o)
			var pm := StandardMaterial3D.new()
			pm.albedo_color = Color(0.97, 0.96, 1.0)
			pm.roughness = 0.12
			pm.metallic = 0.15
			for k in 3:
				var pe := MeshInstance3D.new()
				pe.mesh = _esf(0.14, 0.28)
				pe.material_override = pm
				pe.position = Vector3(-0.17 + k * 0.17, 0.16, 0.05 + 0.04 * (k % 2))
				n.add_child(pe)
		"ovo": # três ovos num ninho de palha
			_peca(n, _cil(0.62, 0.45, 0.22), _mat("thatch_roof_angled", Color(1.15, 1.0, 0.7), 1.5), Vector3(0, -0.12, 0))
			var casca := _cor(Color(0.97, 0.9, 0.78), 0.45)
			_peca(n, _esf(0.2, 0.52), casca, Vector3(-0.2, 0.16, 0.05), Vector3(0, 0, 12))
			_peca(n, _esf(0.2, 0.52), casca, Vector3(0.2, 0.16, -0.05), Vector3(0, 0, -14))
			_peca(n, _esf(0.2, 0.52), _cor(Color(0.92, 0.78, 0.6), 0.45), Vector3(0.0, 0.18, 0.22), Vector3(18, 0, 0))
		"leite": # balde de madeira cheio de leite
			_peca(n, _cil(0.42, 0.34, 0.7), _mat("medieval_wood", Color(0.8, 0.6, 0.42), 0.8))
			var ferro := _cor(Color(0.35, 0.35, 0.38), 0.4)
			ferro.metallic = 0.7
			_peca(n, _cil(0.425, 0.405, 0.06), ferro, Vector3(0, 0.22, 0))
			_peca(n, _cil(0.37, 0.355, 0.06), ferro, Vector3(0, -0.24, 0))
			_peca(n, _cil(0.385, 0.385, 0.02), _cor(Color(0.98, 0.97, 0.93), 0.3), Vector3(0, 0.36, 0))
			var alca := TorusMesh.new()
			alca.inner_radius = 0.4
			alca.outer_radius = 0.44
			_peca(n, alca, ferro, Vector3(0, 0.36, 0), Vector3(90, 0, 0), Vector3(1, 1, 0.9))
		"omelete": # prato com omelete dobrada e ervas
			_peca(n, _cil(0.62, 0.5, 0.08), _cor(Color(0.95, 0.94, 0.9), 0.35), Vector3(0, -0.04, 0))
			_peca(n, _esf(0.42, 0.3), _cor(Color(1.0, 0.8, 0.28), 0.55), Vector3(0, 0.04, 0), Vector3.ZERO, Vector3(1.1, 1, 0.66))
			var verde := _cor(Color(0.3, 0.65, 0.25))
			for k in 7:
				var a := k * 2.4
				_peca(n, _esf(0.045, 0.06), verde, Vector3(cos(a) * 0.25 * fmod(k * 0.37 + 0.3, 1.0), 0.18, sin(a) * 0.15 * fmod(k * 0.53 + 0.3, 1.0)))
		"frutas": # punhado de frutinhas vermelhas e roxas com duas folhas
			var cores_f := [Color(0.85, 0.12, 0.2), Color(0.55, 0.15, 0.45), Color(0.9, 0.2, 0.25)]
			for k in 9:
				var a2 := k * 2.4
				var rr := 0.08 + 0.2 * fmod(k * 0.37, 1.0)
				_peca(n, _esf(0.13, 0.26), _cor(cores_f[k % 3], 0.3), Vector3(cos(a2) * rr, 0.13 * float(k % 3 == 0), sin(a2) * rr))
			var folha := _cor(Color(0.3, 0.6, 0.2))
			_peca(n, _esf(0.2, 0.06), folha, Vector3(0.22, 0.2, -0.1), Vector3(0, 0, 30), Vector3(1.6, 1, 0.8))
			_peca(n, _esf(0.2, 0.06), folha, Vector3(-0.2, 0.18, -0.15), Vector3(0, 40, -25), Vector3(1.6, 1, 0.8))
		"mingau": # tigela de madeira com mingau e mel
			_peca(n, _cil(0.5, 0.3, 0.36), _mat("medieval_wood", Color(0.75, 0.52, 0.35), 0.6))
			_peca(n, _cil(0.45, 0.45, 0.04), _cor(Color(0.96, 0.92, 0.8), 0.5), Vector3(0, 0.16, 0))
			for k in 5:
				_peca(n, _esf(0.035, 0.03), _cor(Color(0.55, 0.32, 0.15)), Vector3(cos(k * 1.3) * 0.2, 0.185, sin(k * 1.3) * 0.18))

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
			img.save_png(("res://icones/%s.png" if atual[1] in ["comida", "bicho"] else "res://mundo_livre/icones/%s.png") % atual[0])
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
