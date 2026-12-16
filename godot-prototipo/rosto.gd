# Rosto (André 2026-12-06): o rosto de outro modelo VRoid na cabeça do herói, escolhido no criador (Aparência > Rosto).
# Primeiro uso: o rosto da Yukmei (VRoid Studio do André) no corpo da Ruiva, que ele acha mais equilibrado.
# As malhas do rosto do doador (pele, olhos, boca, sobrancelha, cílios, delineado) entram no lugar das do herói nos
# mesmos nós: as expressões (expressao.gd), olhosT/narizT/bocaT e as cores da aparência seguem funcionando, porque os
# blend shapes têm os mesmos nomes. O rosto vai da cabeça do doador para a do herói por uma escala só (altura da
# pele do rosto) e o centro da pele de um no centro da do outro: o cabelo e o pescoço do herói continuam encaixando.
# Quem chama: Aparencia.aplicar ("rosto"), antes do penteado (o penteado se ajusta ao rosto que estiver na cabeça).
extends RefCounted
const Malhas = preload("res://malhas.gd")

const QUEIXO := 0.22 # altura do queixo na pele do rosto (fração, de baixo)
const ENTRA := 0.12 # o pescoço do rosto encolhe 12% para dentro do pescoço do corpo
static var _cenas := {} # id do doador -> PackedScene
static var _feitos := {} # "doador|malha da pele do rosto do herói" -> {parte do rosto: [ArrayMesh, Skin]}
static var _PREFIXO := RegEx.create_from_string("^[NM]00_000_00_")
static var _vazia := ArrayMesh.new()

# rostos do VRoid Studio só com o rosto (godot-prototipo/rostos, ferramentas/aparencia/rosto-vroid.py) ou o rosto de
# um corpo inteiro do jogo (modelos, exportar.js: a Yukmei)
static func _arquivo(doador: String) -> String:
	var so_rosto := "res://rostos/%s.glb" % doador
	return so_rosto if ResourceLoader.exists(so_rosto) else "res://modelos/%s.glb" % doador

# id = modelo doador ("" ou null = o rosto do próprio corpo)
static func aplicar(no: Node3D, id) -> void:
	var esq := _esqueleto(no)
	if esq == null:
		return
	var doador := str(id) if id != null else ""
	if doador != "" and not ResourceLoader.exists(_arquivo(doador)):
		doador = ""
	if str(no.get_meta("rosto", "")) == doador:
		return
	var nos := _nos_rosto(no)
	# volta ao rosto próprio (guardado na primeira troca)
	for mi in nos:
		if mi.has_meta("rosto_proprio"):
			var orig: Array = mi.get_meta("rosto_proprio")
			mi.mesh = orig[0]
			mi.skin = orig[1]
	no.set_meta("rosto", doador)
	if doador == "":
		return
	var pele := _pele(nos)
	if pele == null:
		return
	var chave := "%s|%d" % [doador, pele.mesh.get_instance_id()]
	if not _feitos.has(chave):
		_feitos[chave] = _montar(doador, esq, pele)
	var feito: Dictionary = _feitos[chave]
	if feito.is_empty():
		return
	var usados := {}
	for mi: MeshInstance3D in nos:
		var nome := _parte(mi.mesh)
		if not mi.has_meta("rosto_proprio"):
			mi.set_meta("rosto_proprio", [mi.mesh, mi.skin])
		if feito.has(nome) and not usados.has(nome):
			usados[nome] = true
			mi.mesh = feito[nome][0]
			mi.skin = feito[nome][1]
		else:
			# pedaço do rosto do herói que o rosto novo não tem (o EyeExtra e a segunda pele do corpo masculino antigo):
			# some enquanto o rosto novo estiver (volta com o rosto próprio)
			mi.mesh = _vazia

# nós das malhas do rosto (cada uma com uma superfície e o contorno): os que têm os blend shapes do VRoid
static func _nos_rosto(no: Node) -> Array:
	var r := []
	for mi in no.find_children("*", "MeshInstance3D", true, false):
		var m: Mesh = mi.get_meta("rosto_proprio")[0] if mi.has_meta("rosto_proprio") else mi.mesh
		if m is ArrayMesh and m.get_surface_count() > 0 and m.get_blend_shape_count() > 0 and _PREFIXO.search(_nome(m)) != null:
			r.append(mi)
	return r

# parte do rosto sem o prefixo do VRoid: o corpo masculino antigo (cabelo_m) tem M00_000_00_..., os rostos novos do
# VRoid Studio 2 (feminino e masculino) N00_000_00_...
static func _parte(m: Mesh) -> String:
	return _PREFIXO.sub(_nome(m), "")

static func _nome(m: Mesh) -> String:
	return str(m.surface_get_name(0)).replace(" (Instance)", "") if m and m.get_surface_count() > 0 else ""

static func _pele(nos: Array) -> MeshInstance3D:
	for mi in nos:
		if "Face_00_SKIN" in _nome(mi.mesh):
			return mi
	return null

static func _esqueleto(no: Node) -> Skeleton3D:
	var l := no.find_children("*", "Skeleton3D", true, false)
	return l[0] if l.size() > 0 else null

# matriz de cada osso do skin (descanso), no espaço do esqueleto
static func _mats(mi: MeshInstance3D, esq: Skeleton3D) -> Array:
	var mats := []
	for j in mi.skin.get_bind_count():
		var n := mi.skin.get_bind_name(j)
		var b := esq.find_bone(n) if n != "" else mi.skin.get_bind_bone(j)
		mats.append(esq.get_bone_global_rest(b) * mi.skin.get_bind_pose(j) if b >= 0 else Transform3D.IDENTITY)
	return mats

static func _pos(V: PackedVector3Array, B: PackedInt32Array, W: PackedFloat32Array, mats: Array) -> PackedVector3Array:
	var out := PackedVector3Array()
	out.resize(V.size())
	var k := B.size() / maxi(V.size(), 1)
	for i in V.size():
		var p := Vector3.ZERO
		var s := 0.0
		for j in k:
			var w := W[i * k + j]
			if w > 0.0:
				p += (mats[B[i * k + j]] as Transform3D) * V[i] * w
				s += w
		out[i] = p / maxf(s, 1e-6) if s > 0.0 else V[i]
	return out

# a pele do rosto é uma máscara aberta atrás: a média dos vértices fica mais perto da frente que o meio da caixa
static func _olha_menos_z(P: PackedVector3Array) -> bool:
	var soma := 0.0
	for v in P:
		soma += v.z
	return soma / maxf(P.size(), 1) < _caixa(P).get_center().z

static func _meia_volta(P: PackedVector3Array) -> PackedVector3Array:
	var out := PackedVector3Array()
	out.resize(P.size())
	for i in P.size():
		out[i] = Vector3(-P[i].x, P[i].y, -P[i].z)
	return out

static func _caixa(P: PackedVector3Array) -> AABB:
	var c := AABB(P[0], Vector3.ZERO) if P.size() > 0 else AABB()
	for p in P:
		c = c.expand(p)
	return c

static func _montar(doador: String, esq_a: Skeleton3D, pele_a: MeshInstance3D) -> Dictionary:
	if not _cenas.has(doador):
		_cenas[doador] = load(_arquivo(doador))
	var no_d: Node3D = (_cenas[doador] as PackedScene).instantiate()
	var esq_d := _esqueleto(no_d)
	var nos_d := _nos_rosto(no_d)
	var pele_d := _pele(nos_d)
	var saida := {}
	# rosto de moça só na moça e de rapaz só no rapaz (osso de busto = corpo feminino). Os rostos feitos no VRoid
	# Studio (pasta rostos/) ficam de fora: lá o rapaz também tem osso de busto, e a lista do criador já separa por corpo
	var so_rosto := _arquivo(doador).begins_with("res://rostos/")
	if esq_d == null or pele_d == null or (not so_rosto and (esq_d.find_bone("J_Sec_L_Bust1") >= 0) != (esq_a.find_bone("J_Sec_L_Bust1") >= 0)):
		no_d.free()
		return saida
	var la: Array = Malhas.arrays(pele_a.mesh, 0)
	var ld: Array = Malhas.arrays(pele_d.mesh, 0)
	var pa := _pos(la[Mesh.ARRAY_VERTEX], la[Mesh.ARRAY_BONES], la[Mesh.ARRAY_WEIGHTS], _mats(pele_a, esq_a))
	var pd := _pos(ld[Mesh.ARRAY_VERTEX], ld[Mesh.ARRAY_BONES], ld[Mesh.ARRAY_WEIGHTS], _mats(pele_d, esq_d))
	# o corpo masculino antigo olha para -Z e os rostos do VRoid Studio para +Z: aí o rosto doador dá meia-volta
	var virar := _olha_menos_z(pa) != _olha_menos_z(pd)
	if virar:
		pd = _meia_volta(pd)
	var ca := _caixa(pa)
	var cd := _caixa(pd)
	var esc := clampf(ca.size.y / maxf(cd.size.y, 0.01), 0.85, 1.15)
	# o centro na frente e dos lados; na altura, a base do rosto (a emenda com o pescoço) fica onde estava
	# a base do rosto é o pescoço; o pedaço de pescoço vai até um pouco abaixo da boca (dentes e lábios ficam como são)
	var y_queixo := ca.position.y + ca.size.y * QUEIXO
	for mb: MeshInstance3D in nos_d:
		if "FaceMouth" in _nome(mb.mesh):
			var lb: Array = Malhas.arrays(mb.mesh, 0)
			var cb := _caixa(_pos(lb[Mesh.ARRAY_VERTEX], lb[Mesh.ARRAY_BONES], lb[Mesh.ARRAY_WEIGHTS], _mats(mb, esq_d)))
			y_queixo = minf(y_queixo, cb.position.y * esc + (ca.position.y - cd.position.y * esc) - 0.025)
	var eixo := Vector2(ca.get_center().x, ca.get_center().z)
	var desl := Vector3(ca.get_center().x - cd.get_center().x * esc, ca.position.y - cd.position.y * esc, ca.get_center().z - cd.get_center().z * esc)
	for mi: MeshInstance3D in nos_d:
		var malha: ArrayMesh = mi.mesh
		var mats := _mats(mi, esq_d)
		var am := ArrayMesh.new()
		am.blend_shape_mode = malha.blend_shape_mode
		for b in malha.get_blend_shape_count():
			am.add_blend_shape(malha.get_blend_shape_name(b))
		for sfc in malha.get_surface_count():
			var a: Array = Malhas.arrays(malha, sfc)
			var B: PackedInt32Array = a[Mesh.ARRAY_BONES]
			var W: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
			var pele_sup := "Face_00_SKIN" in _nome(malha)
			var conv := func(V: PackedVector3Array) -> PackedVector3Array:
				var P := _pos(V, B, W, mats)
				if virar:
					P = _meia_volta(P)
				for i in P.size():
					P[i] = P[i] * esc + desl
					if pele_sup:
						# o pedaço de pescoço que vem com o rosto (abaixo do queixo) entra um pouco: o pescoço do corpo do
						# herói fica por cima (senão aparecia em tiras dos lados do pescoço)
						var k := 1.0 - smoothstep(y_queixo - 0.03, y_queixo, P[i].y)
						if k > 0.0:
							var d := Vector2(P[i].x - eixo.x, P[i].z - eixo.y) * (1.0 - ENTRA * k)
							P[i] = Vector3(eixo.x + d.x, P[i].y, eixo.y + d.y)
				return P
			var nrm := func(N: PackedVector3Array) -> PackedVector3Array:
				var k := B.size() / maxi(N.size(), 1)
				var out := PackedVector3Array()
				out.resize(N.size())
				for i in N.size():
					var j: int = B[i * k] if k > 0 else 0
					out[i] = ((mats[j] as Transform3D).basis * N[i]).normalized()
					if virar:
						out[i] = Vector3(-out[i].x, out[i].y, -out[i].z)
				return out
			a[Mesh.ARRAY_VERTEX] = conv.call(a[Mesh.ARRAY_VERTEX])
			if a[Mesh.ARRAY_NORMAL] != null:
				a[Mesh.ARRAY_NORMAL] = nrm.call(a[Mesh.ARRAY_NORMAL])
			a[Mesh.ARRAY_TANGENT] = null
			var formas := []
			for f in malha.surface_get_blend_shape_arrays(sfc):
				var fa: Array = f.duplicate()
				fa[Mesh.ARRAY_VERTEX] = conv.call(fa[Mesh.ARRAY_VERTEX])
				if fa[Mesh.ARRAY_NORMAL] != null:
					fa[Mesh.ARRAY_NORMAL] = nrm.call(fa[Mesh.ARRAY_NORMAL])
				fa[Mesh.ARRAY_TANGENT] = null
				formas.append(fa)
			var flags: int = malha.surface_get_format(sfc) & Mesh.ARRAY_FLAG_USE_8_BONE_WEIGHTS
			am.add_surface_from_arrays(malha.surface_get_primitive_type(sfc), a, formas, {}, flags)
			am.surface_set_name(sfc, malha.surface_get_name(sfc))
			am.surface_set_material(sfc, _material(malha.surface_get_material(sfc), malha.surface_get_name(sfc)))
		# os vértices já estão no espaço do esqueleto do herói: cada osso com o descanso dele
		var skin := Skin.new()
		for j in mi.skin.get_bind_count():
			var n: String = mi.skin.get_bind_name(j)
			if n == "":
				n = esq_d.get_bone_name(mi.skin.get_bind_bone(j))
			var b := esq_a.find_bone(n)
			if b < 0:
				# osso que o herói não tem (os de roupa do VRoid, J_Sec_*Tops*): o rosto não pesa nele; vai na cabeça
				n = "J_Bip_C_Head"
				b = esq_a.find_bone(n)
			skin.add_named_bind(n, esq_a.get_bone_global_rest(b).affine_inverse() if b >= 0 else Transform3D.IDENTITY)
		saida[_parte(malha)] = [am, skin]
	no_d.free()
	return saida

# o mesmo acabamento que main.pintar dá ao rosto dos personagens (toon, sem brilho próprio, contorno de desenho)
static var _materiais := {}
const BRILHO_OLHO := "res://modelos/ruiva_3.png"
static func _material(m: Material, sup: String) -> Material:
	if not (m is StandardMaterial3D) or m.has_meta("pintado"):
		return m
	if not _materiais.has(m):
		var n: StandardMaterial3D = m.duplicate()
		var nome := m.resource_name + " " + sup
		n.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		n.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		n.metallic = 0.0
		n.roughness = 1.0
		n.normal_enabled = false
		n.emission_enabled = false
		if "(Outline)" in nome:
			n.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			n.cull_mode = BaseMaterial3D.CULL_FRONT
			n.grow = true
			n.grow_amount = 0.006
			n.albedo_color = Color(0.12, 0.08, 0.08)
			n.albedo_texture = null
		else:
			if "SKIN" in nome:
				n.albedo_color = Color(1.0, 0.9, 0.84)
				load("res://main.gd").pele_viva(n, true)
			if "EyeHighlight" in nome and ResourceLoader.exists(BRILHO_OLHO):
				# André 2026-12-16: os olhos do VRoid Studio têm só pontinhos de brilho ("parecem desenhados"); todos usam o
				# brilho grande da Ruiva (o mesmo desenho do VRoid, mesma posição na textura), que dá a vida do olho 1
				n.albedo_texture = load(BRILHO_OLHO)
			n.rim_enabled = true
			n.rim = 0.25
			n.rim_tint = 0.6
		n.set_meta("pintado", true)
		_materiais[m] = n
	return _materiais[m]
