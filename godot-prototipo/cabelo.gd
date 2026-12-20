extends RefCounted
# Cabelo com brilho e pontas coloridas (André 2026-12-15, "como no Crônicas de Yukmei"): o cabelo do VRoid ganha
# o anel de luz dos fios, a sombra colorida do desenho e uma segunda cor nas pontas (Aparência > Pontas do cabelo).
# Para saber onde é ponta, cada vértice do cabelo leva na cor do vértice (COLOR.r, a malha do VRoid não usa) o quanto
# ele desce do alto da cabeça, de 0 (cocuruto) a 1 (a ponta mais baixa). Nada de varying: o PowerVR (Moto G54) só
# aguenta um por shader (rpg-realista-powervr-varyings).
# O penteado de outro modelo (penteado.gd) já sai com essa cor; o cabelo do próprio corpo ganha uma cópia da malha
# com ela aqui (uma vez por malha: a cópia é dividida entre todos os corpos iguais).
# Quem chama: Aparencia.aplicar, depois do penteado.
const Malhas = preload("res://malhas.gd")
const Penteado = preload("res://penteado.gd")

static var _copias := {} # instance id da malha original -> malha com a cor das pontas

# o quanto cada vértice desce do alto da cabeça (P no espaço do esqueleto, mapa de Penteado._mapa). Medir pela
# distância ao couro cabeludo pintava o cocuruto dos cabelos curtos e volumosos (Shibu): a ponta é o que fica mais baixo
static func longe_do_couro(P: PackedVector3Array, mapa: Array) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	out.resize(P.size())
	var topo: float = (mapa[2] as AABB).end.y
	for i in P.size():
		out[i] = maxf(topo - P[i].y, 0.0)
	return out

# 0 no alto da cabeça, 1 na ponta mais baixa do cabelo
static func cores(longe: PackedFloat32Array, maximo: float) -> PackedColorArray:
	var c := PackedColorArray()
	c.resize(longe.size())
	var m := maxf(maximo, 0.04)
	for i in longe.size():
		c[i] = Color(clampf(longe[i] / m, 0.0, 1.0), 0.0, 0.0, 1.0)
	return c

# o cabelo do próprio corpo (malhas só de cabelo do VRoid) com a cor das pontas
static func preparar(no: Node3D) -> void:
	var esq := Penteado._esqueleto(no)
	var rosto := Penteado._rosto(no)
	if esq == null or rosto == null:
		return
	var proprios: Array = Penteado._cabelos_proprios(no)
	if proprios.is_empty():
		return
	var falta := []
	for mi: MeshInstance3D in proprios:
		if mi.mesh.has_meta("pontas"):
			continue
		var id: int = mi.mesh.get_instance_id()
		if _copias.has(id):
			mi.mesh = _copias[id]
		else:
			falta.append(mi)
	if falta.is_empty():
		return
	var vira := Penteado._vira(esq)
	var mapa := Penteado._mapa(rosto, esq, vira)
	var lista := []
	var maximo := 0.0
	for mi: MeshInstance3D in falta:
		for s in mi.mesh.get_surface_count():
			var L := longe_do_couro(Penteado._descanso(mi, esq, s, vira), mapa)
			for v in L:
				maximo = maxf(maximo, v)
			lista.append([mi, s, L])
	var novas := {}
	for item in lista:
		var mi: MeshInstance3D = item[0]
		if not novas.has(mi):
			var am := ArrayMesh.new()
			am.set_meta("pontas", true)
			novas[mi] = am
		var s: int = item[1]
		var a: Array = Malhas.arrays(mi.mesh, s).duplicate()
		a[Mesh.ARRAY_COLOR] = cores(item[2], maximo)
		var bs: Array = []
		var am2: ArrayMesh = novas[mi]
		am2.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, bs)
		var k := am2.get_surface_count() - 1
		am2.surface_set_name(k, mi.mesh.surface_get_name(s))
		am2.surface_set_material(k, mi.mesh.surface_get_material(s))
	for mi: MeshInstance3D in novas:
		_copias[mi.mesh.get_instance_id()] = novas[mi]
		mi.mesh = novas[mi]

# Balanço do cabelo (André 2026-12-15, "o cabelo dele balança"): sem ossos de mola (o penteado de outro modelo vem preso
# na cabeça), as pontas ficam para trás quando a cabeça acelera e voltam numa mola amortecida. Uma conta por corpo e
# um recado ao desenho por malha de cabelo por quadro, só nos corpos perto da câmera (o resto fica parado).
const PERTO := 16.0 # m da câmera (a câmera de cima fica a 13 m)
const MOLA := 40.0 # mola mais mole (era 60): a ponta vai e volta em vez de travar
const FREIO := 6.5
const EMPURRA := 0.05 # quanto a aceleração da cabeça empurra as pontas
const MAXIMO := 0.10 # m
# André 2026-12-16 ("cabelo 4, 5 e 8 super rígidos"): o penteado de outro modelo não tem mola; com o mesmo empurrão de
# 9 cm a ponta de um cabelo comprido (Victoria, Shino, Yukmei descem 40-60 cm) mal saía do lugar e ele andava inteiro
# junto com a cabeça. Agora o balanço cresce com o comprimento (COMP_BASE = curto, até COMP_MAX vezes) e, correndo,
# as pontas ficam para trás pelo vento (ARRASTO por m/s), além do tranco da aceleração.
const COMP_BASE := 0.16 # m
const COMP_MAX := 2.5
const ARRASTO := 0.012 # m de ponta para trás por m/s
# André 2026-12-16 de novo ("os cabelos continuam duros"): o cabelo inteiro andava como um bloco só (o mesmo deslocamento
# em todas as mechas) e virar o corpo não mexia nada. Agora: virar joga as pontas para o lado contrário (GIRO por rad/s),
# e cada mecha ondula com fase própria no desenho (aparencia.gd "agito"): pouco parada (AGITO_PARADO), mais correndo.
const GIRO := 0.035 # m de ponta para o lado por rad/s de giro do corpo
const AGITO_PARADO := 0.005 # m
const AGITO_CORRE := 0.006 # m a mais por m/s

static func balancar(no: Node3D) -> void:
	# rapaz: cabelo fixo, sem balanço (André 2026-12-16: a nuca abria e aparecia a careca)
	var esq: Skeleton3D = Penteado._esqueleto(no)
	if esq != null and esq.find_bone("J_Sec_L_Bust1") < 0:
		var velho := no.get_node_or_null("BalancoCabelo")
		if velho:
			velho.free()
		return
	if no.get_node_or_null("BalancoCabelo") == null:
		var b := Balanco.new()
		b.name = "BalancoCabelo"
		no.add_child(b)

class Balanco extends Node:
	var _esq: Skeleton3D
	var _cab := -1
	var _pos := Vector3.ZERO
	var _vel := Vector3.ZERO
	var _off := Vector3.ZERO
	var _voff := Vector3.ZERO
	var _primeiro := true
	var _parado := true
	var _t := 0.0
	var _cab_pos := Vector3.ZERO
	var _giro_ant := 0.0
	var _omega := 0.0
	var _agito := 0.0
	var _malhas: Array = [] # malhas de cabelo do corpo (refeitas a cada meio segundo: o penteado pode trocar)
	var _busca := 0.0

	func _process(dt: float) -> void:
		var no := get_parent() as Node3D
		if no == null or dt <= 0.0:
			return
		if _esq == null or not is_instance_valid(_esq):
			_esq = Penteado._esqueleto(no)
			_cab = _esq.find_bone("J_Bip_C_Head") if _esq else -1
			if _cab < 0:
				return
		var cam := get_viewport().get_camera_3d()
		var p: Vector3 = (_esq.global_transform * _esq.get_bone_global_pose(_cab)).origin
		var longe := not no.is_visible_in_tree() or cam == null or cam.global_position.distance_to(p) > PERTO
		_molas_ligadas(no, not longe)
		if longe:
			if not _parado:
				_aplicar(no, Vector3.ZERO)
				_parado = true
			_primeiro = true
			return
		dt = minf(dt, 0.05)
		_cab_pos = p
		var v := (p - _pos) / dt
		if _primeiro:
			v = Vector3.ZERO
			_primeiro = false
			_giro_ant = atan2(no.global_transform.basis.z.x, no.global_transform.basis.z.z)
			_omega = 0.0
		var a := (v - _vel) / dt
		_pos = p
		_vel = v
		_t += dt
		# a ponta é puxada para o lado contrário da aceleração e volta na mola; um vento fraquinho parado
		var vento := Vector3(sin(_t * 1.3), 0.0, cos(_t * 0.9)) * 0.004
		var arrasto := Vector3(-v.x, 0.0, -v.z).limit_length(8.0) * ARRASTO # correndo, a ponta vai para trás
		var giro := atan2(no.global_transform.basis.z.x, no.global_transform.basis.z.z)
		_omega = lerpf(_omega, clampf(wrapf(giro - _giro_ant, -PI, PI) / dt, -8.0, 8.0), minf(1.0, dt * 10.0))
		_giro_ant = giro
		arrasto += no.global_transform.basis.x.normalized() * (_omega * GIRO) # virando, as pontas ficam para o lado de fora
		_agito = AGITO_PARADO + minf(Vector2(v.x, v.z).length(), 8.0) * AGITO_CORRE
		_voff += (-(_off - arrasto) * MOLA - _voff * FREIO - a.limit_length(40.0) * EMPURRA) * dt
		_off += _voff * dt
		_off.y = minf(_off.y, 0.02) # cabelo não sobe muito
		_off = _off.limit_length(MAXIMO)
		_aplicar(no, _off + vento)
		_parado = false

	# molas do penteado (penteado.gd _esqueleto_molas): só nos corpos perto da câmera, como o balanço
	var _molas: Array = []
	var _molas_busca := 0.0
	var _molas_on := true
	func _molas_ligadas(no: Node3D, sim: bool) -> void:
		_molas_busca -= get_process_delta_time()
		if _molas_busca <= 0.0:
			_molas_busca = 0.5
			_molas = no.find_children("MolasPenteado", "SpringBoneSimulator3D", true, false)
			_molas_on = not sim # força escrever de novo nas novas
		if sim == _molas_on:
			return
		_molas_on = sim
		for m in _molas:
			if is_instance_valid(m):
				m.active = sim

	func _aplicar(no: Node3D, o: Vector3) -> void:
		_busca -= get_process_delta_time()
		if _busca <= 0.0:
			_busca = 0.5
			_malhas.clear()
			for mi in no.find_children("*", "MeshInstance3D", true, false):
				if mi.mesh is ArrayMesh and mi.mesh.has_meta("pontas") and not mi.mesh.has_meta("juntas") and mi.visible: # com molas (penteado.gd), as molas mexem
					_malhas.append(mi)
		for mi: MeshInstance3D in _malhas:
			if is_instance_valid(mi):
				var k: float = clampf(float(mi.mesh.get_meta("pontas_comp", COMP_BASE)) / COMP_BASE, 1.0, COMP_MAX)
				mi.set_instance_shader_parameter("balanco", mi.global_transform.basis.inverse() * (o * k))
				mi.set_instance_shader_parameter("agito", 0.0 if o == Vector3.ZERO else _agito * k)
				var pv: Vector3 = mi.global_transform.affine_inverse() * _cab_pos
				mi.set_instance_shader_parameter("pivo", Vector4(pv.x, pv.y, pv.z, 0.0 if o == Vector3.ZERO else 1.0))
