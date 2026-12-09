extends Node3D
# Sem class_name (o boot só conhece as classes do APK): const Npc = preload("res://npc.gd")
const Est = preload("res://estado.gd")
# Morador da vila: corpo base Quaternius (só a cabeça e as mãos ficam) + roupa medieval + cabelo, tudo CC0.
# Anda entre pontos ou fica no posto fazendo a "lida" (martelar, magia...), vira para a Yukmei quando ela chega perto.

const PASTA := "res://modelos/npc/"
const LIB_ANIMS := "res://anims/npc.res"
# ossos cuja pele do corpo base continua (o resto fica por baixo da roupa e só atravessaria o pano)
const OSSOS_PELE := ["Head", "neck_01", "hand_l", "hand_r"]
static var _corpos := {} # corpo -> ArrayMesh cortada
static var _lib: AnimationLibrary

var nome := ""
var falas: Array = []
var lida := "" # animação do posto ("martelar", "magia", "guarda") ou "" para andar
var anim: AnimationPlayer
var pontos: Array = [] # Vector3 por onde passeia
var _alvo := Vector3.ZERO
var _espera := 0.0
var _fala_i := 0
var _ponto_i := -1
var sk: Skeleton3D
var olhar: LookAtModifier3D
const EIXO_OLHAR := SkeletonModifier3D.BONE_AXIS_PLUS_Z
static var alvo_olhar: Node3D # posto pelo jogo na cabeça da Yukmei

func no_posto(rot: float, l: String) -> void:
	_rot_posto = rot
	rotation.y = rot
	lida = l

# monta o corpo (cabeça do corpo base + roupa + cabelo) num esqueleto só; usado pelos moradores e pelos bandidos
static func corpo_humano(corpo: String, roupa: String, cabelos: Array, tinta_cabelo := Color(1, 1, 1), tinta_roupa := Color(1, 1, 1)) -> Node3D:
	var base: Node3D = (load(PASTA + corpo + ".gltf") as PackedScene).instantiate()
	var sk_: Skeleton3D = base.find_children("*", "Skeleton3D", true, false)[0]
	for mi in sk_.find_children("*", "MeshInstance3D", true, false):
		if String(mi.name).begins_with("Superhero") or String(mi.name).begins_with("SuperHero"):
			mi.mesh = _corpo_cortado(corpo, mi)
		elif String(mi.name) == "Eyebrows":
			mi.get_parent().remove_child(mi)
			mi.free()
	for extra in [roupa] + cabelos:
		var r: Node3D = (load(PASTA + extra + ".gltf") as PackedScene).instantiate()
		for mi in r.find_children("*", "MeshInstance3D", true, false):
			var skin = mi.skin
			mi.get_parent().remove_child(mi)
			mi.owner = null
			sk_.add_child(mi)
			mi.skeleton = NodePath("..")
			mi.skin = skin
			if extra == roupa and tinta_roupa != Color(1, 1, 1):
				for sf in mi.mesh.get_surface_count():
					var mt = mi.get_active_material(sf)
					if mt is BaseMaterial3D and not String(mt.resource_name).contains("Regular"):
						var c2: BaseMaterial3D = mt.duplicate()
						c2.albedo_color = tinta_roupa
						mi.set_surface_override_material(sf, c2)
			if String(extra).begins_with("Hair") or String(extra).begins_with("Eyebrows"):
				var m = mi.get_active_material(0)
				if m is BaseMaterial3D:
					var c: BaseMaterial3D = m.duplicate()
					c.albedo_color = tinta_cabelo
					mi.material_override = c
		r.free()
	for mi in sk_.find_children("*", "MeshInstance3D", true, false):
		# malhas de 13 a 27 mil triângulos: puxa para o LOD mais simples (quase não muda de perto)
		mi.lod_bias = 0.25
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if Est.graficos() >= 1 else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return base

func montar(corpo: String, roupa: String, cabelos: Array, tinta_cabelo := Color(1, 1, 1), tinta_roupa := Color(1, 1, 1)) -> Node3D:
	var base := corpo_humano(corpo, roupa, cabelos, tinta_cabelo, tinta_roupa)
	add_child(base)
	sk = base.find_children("*", "Skeleton3D", true, false)[0]
	for mi in sk.find_children("*", "MeshInstance3D", true, false):
		# morador parado não precisa de sombra no Leve/Médio (economiza no celular)
		if Est.graficos() < 2:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.visibility_range_end = [22.0, 28.0, 45.0][Est.graficos()]
		mi.visibility_range_end_margin = 2.0
	# cabeça acompanha a Yukmei quando ela passa perto
	if sk.find_bone("Head") >= 0:
		olhar = LookAtModifier3D.new()
		olhar.bone_name = "Head"
		olhar.forward_axis = EIXO_OLHAR
		olhar.use_angle_limitation = true
		olhar.symmetry_limitation = true
		olhar.primary_limit_angle = deg_to_rad(140.0)
		olhar.secondary_limit_angle = deg_to_rad(70.0)
		olhar.duration = 0.35
		olhar.influence = 0.0
		sk.add_child(olhar)
	anim = base.find_children("*", "AnimationPlayer", true, false)[0] if base.find_children("*", "AnimationPlayer", true, false).size() > 0 else null
	if anim == null:
		anim = AnimationPlayer.new()
		base.add_child(anim)
	if _lib == null and ResourceLoader.exists(LIB_ANIMS):
		_lib = load(LIB_ANIMS)
	if _lib:
		anim.root_node = anim.get_path_to(base)
		if anim.has_animation_library("npc"):
			anim.remove_animation_library("npc")
		anim.add_animation_library("npc", _lib)
	tocar("idle")
	return self

# corpo base sem a pele que fica por baixo da roupa (cortado uma vez por tipo de corpo)
static func _corpo_cortado(corpo: String, mi: MeshInstance3D) -> Mesh:
	if _corpos.has(corpo):
		return _corpos[corpo]
	var sk_: Skeleton3D = mi.get_parent() as Skeleton3D
	var manter := {}
	for nome_o in OSSOS_PELE:
		var i := sk_.find_bone(nome_o)
		if i >= 0:
			manter[i] = true
	# dedos também
	for i in sk_.get_bone_count():
		var n := sk_.get_bone_name(i)
		if n.begins_with("index") or n.begins_with("middle") or n.begins_with("ring") or n.begins_with("pinky") or n.begins_with("thumb"):
			manter[i] = true
	var skin: Skin = mi.skin
	var src: Mesh = mi.mesh
	var nova := ArrayMesh.new()
	for s in src.get_surface_count():
		var arr: Array = src.surface_get_arrays(s)
		var bones: PackedInt32Array = arr[Mesh.ARRAY_BONES]
		var pesos: PackedFloat32Array = arr[Mesh.ARRAY_WEIGHTS]
		var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
		var nv_: int = (arr[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
		var por_v: int = bones.size() / maxi(1, nv_)
		var fica := PackedByteArray()
		fica.resize(arr[Mesh.ARRAY_VERTEX].size())
		for v in fica.size():
			var melhor := -1
			var pm := -1.0
			for k in por_v:
				if pesos[v * por_v + k] > pm:
					pm = pesos[v * por_v + k]
					melhor = bones[v * por_v + k]
			# o índice do osso no mesh é o índice do bind da skin
			var osso: int = skin.get_bind_bone(melhor) if skin and melhor < skin.get_bind_count() and skin.get_bind_bone(melhor) >= 0 else melhor
			if skin and melhor < skin.get_bind_count() and skin.get_bind_bone(melhor) < 0:
				osso = sk_.find_bone(skin.get_bind_name(melhor))
			fica[v] = 1 if manter.has(osso) else 0
		var novo_idx := PackedInt32Array()
		for t in range(0, idx.size(), 3):
			if fica[idx[t]] or fica[idx[t + 1]] or fica[idx[t + 2]]:
				novo_idx.append(idx[t])
				novo_idx.append(idx[t + 1])
				novo_idx.append(idx[t + 2])
		arr[Mesh.ARRAY_INDEX] = novo_idx
		for c in [Mesh.ARRAY_CUSTOM0, Mesh.ARRAY_CUSTOM1, Mesh.ARRAY_CUSTOM2, Mesh.ARRAY_CUSTOM3]:
			arr[c] = null
		nova.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS if por_v == 8 else 0)
		nova.surface_set_material(s, src.surface_get_material(s))
	_corpos[corpo] = nova
	return nova

func tocar(k: String, mistura := 0.3) -> void:
	if anim and anim.has_animation("npc/" + k):
		if anim.current_animation != "npc/" + k:
			anim.play("npc/" + k, mistura)

var _balao: Label3D
var _balao_ate := 0.0
var _fala_prox := 0.0
var _rotulo: Label3D
func falar(agora: float) -> void:
	if falas.is_empty() or agora < _fala_prox:
		return
	var t: String = falas[_fala_i % falas.size()]
	_fala_i += 1
	_fala_prox = agora + 18.0
	if _balao == null:
		_balao = Label3D.new()
		_balao.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		_balao.font_size = 44
		_balao.pixel_size = 0.0055
		_balao.outline_size = 18
		_balao.width = 620.0
		_balao.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		_balao.modulate = Color(1, 0.96, 0.85)
		_balao.outline_modulate = Color(0.08, 0.05, 0.03, 0.95)
		_balao.no_depth_test = true
		_balao.position = Vector3(0, 2.6, 0)
		add_child(_balao)
	_balao.text = t
	_balao.visible = true
	_balao_ate = agora + 6.0

func por_nome(n: String) -> void:
	nome = n
	_rotulo = Label3D.new()
	_rotulo.text = n
	_rotulo.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_rotulo.font_size = 36
	_rotulo.pixel_size = 0.005
	_rotulo.outline_size = 10
	_rotulo.modulate = Color(0.75, 0.9, 1.0)
	_rotulo.outline_modulate = Color(0.05, 0.05, 0.1, 0.9)
	_rotulo.position = Vector3(0, 1.98, 0)
	_rotulo.visibility_range_end = 16.0
	add_child(_rotulo)

# chamado pelo jogo a cada quadro (a vila é pequena: poucos moradores)
var _rot_posto := 0.0
func tick(dt: float, agora: float, heroi_pos: Vector3, chao: Callable) -> void:
	if _balao and _balao.visible and agora > _balao_ate:
		_balao.visible = false
	var d := Vector2(heroi_pos.x - position.x, heroi_pos.z - position.z)
	var longe := d.length() > 40.0
	if anim:
		anim.active = not longe
	if longe:
		return
	if olhar:
		if olhar.target_node.is_empty() and alvo_olhar and is_instance_valid(alvo_olhar) and alvo_olhar.is_inside_tree():
			olhar.target_node = olhar.get_path_to(alvo_olhar)
		var frente := Vector2(sin(rotation.y), cos(rotation.y))
		var quer := 1.0 if (d.length() < 9.0 and frente.dot(d.normalized()) > -0.2) else 0.0
		olhar.influence = move_toward(olhar.influence, quer * 0.85, dt * 1.5)
	if d.length() < 4.0:
		falar(agora)
	if d.length() < 3.0:
		# vira para ela e para
		var alvo_y := atan2(d.x, d.y)
		rotation.y = lerp_angle(rotation.y, alvo_y, min(1.0, dt * 5.0))
		tocar("idle" if lida == "" else ("idle" if lida != "guarda" else "guarda"))
		return
	if lida != "":
		rotation.y = lerp_angle(rotation.y, _rot_posto, min(1.0, dt * 3.0))
		tocar(lida)
		return
	if pontos.is_empty():
		tocar("idle")
		return
	if _espera > 0.0:
		_espera -= dt
		tocar("idle")
		return
	if _alvo == Vector3.ZERO:
		_ponto_i = (_ponto_i + 1) % pontos.size()
		_alvo = pontos[_ponto_i]
	var dir := Vector3(_alvo.x - position.x, 0, _alvo.z - position.z)
	if dir.length() < 0.4:
		_alvo = Vector3.ZERO
		_espera = randf_range(3.0, 9.0)
		return
	position += dir.normalized() * 1.25 * dt
	position.y = chao.call(position)
	rotation.y = lerp_angle(rotation.y, atan2(dir.x, dir.z), min(1.0, dt * 6.0))
	tocar("walk")
