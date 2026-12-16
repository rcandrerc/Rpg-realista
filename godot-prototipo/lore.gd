extends RefCounted
# Roupa de Lore (André 2026-12-16): traje só de visual, por cima da armadura. A armadura continua valendo (números,
# bônus, o que o servidor guarda); com o Lore à mostra nenhuma peça dela aparece (nem capacete e capa), e a roupa
# inteira de um modelo VRoid livre aparece no lugar (lore/<id>/, feito por ferramentas/aparencia/lore-prep.gd). As
# armas continuam como estão. A caixinha "Mostrar Lore" (prog.semLore) esconde o traje sem tirar a escolha.
# Método do Crônicas de Yukmei (roupa_troca.gd do irmão do André): cada parte da roupa fica no mesmo lugar em relação ao
# osso dela que estava no doador; ossos que o herói não tem (manga, saia, barra do casaco) entram no esqueleto com as
# molas do doador; o que ficou por dentro da pele é empurrado para fora.
# Quem chama: Armadura.vestir (no fim). O id vem do meta "lore" do corpo (Aparencia.aplicar).

const FOLGA := 0.014 # roupa pelo menos 14 mm por fora da pele (com 7 mm o top da Ruiva furava o peito do vestido curto)
const PERTO := 0.06 # só ajusta o que está a menos de 6 cm do corpo
const CELULA := 0.03
const NOME := "Lore"
const RIGIDEZ_X := 1.0
const FREIO_MAX := 0.9

static var _dados := {} # id -> dados.json
static var _ajustadas := {} # "id|modelo|giro" -> ArrayMesh empurrada para fora da pele daquele corpo
static var _materiais := {} # "id|peça" -> material

# "molde": roupa pintada por nós (ferramentas/aparencia/lore-cetim.py) com a malha, os ossos e as molas de outra
static func dados(id: String) -> Dictionary:
	if not _dados.has(id):
		var f := FileAccess.open("res://lore/%s/dados.json" % id, FileAccess.READ)
		var d: Dictionary = JSON.parse_string(f.get_as_text()) if f else {}
		if d.has("molde"):
			var base: Dictionary = dados(str(d.molde)).duplicate()
			base.pecas = d.pecas
			base.malha = str(d.molde)
			if d.has("cor_padrao"):
				base.cor_padrao = d.cor_padrao
			d = base
		_dados[id] = d
	return _dados[id]

static func existe(id: String) -> bool:
	return id != "" and not dados(id).is_empty()

# o id que o corpo veste agora ("" = nenhum ou escondido)
static func do_corpo(raiz: Node3D) -> String:
	return str(raiz.get_meta("lore", "")) if raiz.has_meta("lore") else ""

# lugares da armadura que somem com o Lore à mostra (Armadura.vestir): toda a armadura; as armas ficam
const ESCONDE := ["cabeca", "corpo", "pernas", "pes", "capa"] # André 2026-12-16: com o Lore à mostra, capacete e capa também somem

static func vestir(raiz: Node3D, esq: Skeleton3D) -> void:
	var id := do_corpo(raiz)
	var velho := esq.get_node_or_null(NOME)
	if velho and str(velho.get_meta("lore", "")) == id:
		return
	_tirar(raiz, esq)
	if not existe(id):
		return
	var d := dados(id)
	_sapato_proprio(raiz, false)
	var giro := _giro(esq, d)
	var g_d := {}
	var pai_d := {}
	for o in d.ossos:
		g_d[o.nome] = _t(o.g)
		pai_d[o.nome] = o.pai
	var g_y := {} # pose de descanso no corpo do herói
	var ancora := {} # osso do doador -> osso que existe no herói (ele mesmo ou o antepassado mais perto)
	var no_esq := {} # osso do doador -> nome no esqueleto do herói
	for o in d.ossos:
		var nome: String = o.nome
		var i := esq.find_bone(nome)
		if i >= 0:
			g_y[nome] = esq.get_bone_global_rest(i)
			ancora[nome] = nome
			no_esq[nome] = nome
		else:
			ancora[nome] = ancora.get(pai_d[nome], "")
	var leva := func(nome: String) -> Transform3D: # ponto do doador -> ponto no herói (pelo osso âncora)
		var a: String = ancora.get(nome, "")
		var oy: Vector3 = g_y[a].origin if a != "" else Vector3.ZERO
		var od: Vector3 = g_d[a].origin if a != "" else Vector3.ZERO
		return Transform3D(giro, oy - giro * od)
	for o in d.ossos:
		var nome: String = o.nome
		if (g_y.has(nome) and ancora[nome] == nome) or ancora[nome] == "":
			continue
		var gd: Transform3D = g_d[nome]
		var gy := Transform3D(giro * gd.basis * giro.inverse(), leva.call(nome) * gd.origin)
		g_y[nome] = gy
		var novo := "lore_" + nome # o mesmo nome em todo traje: o esqueleto não cresce a cada troca
		no_esq[nome] = novo
		var i := esq.find_bone(novo)
		if i < 0:
			i = esq.add_bone(novo)
		esq.set_bone_parent(i, esq.find_bone(no_esq[pai_d[nome]]))
		var local: Transform3D = g_y[pai_d[nome]].affine_inverse() * gy
		esq.set_bone_rest(i, local)
		esq.set_bone_pose(i, local)
	var pele := Skin.new()
	var T := [] # por bind: ponto da malha do doador -> ponto no herói, na pose de descanso
	for b in d.binds:
		var nome: String = b.nome
		var x0: Transform3D = leva.call(nome) * g_d.get(nome, Transform3D.IDENTITY) * _t(b.p)
		T.append(x0)
		if not g_y.has(nome):
			nome = "J_Bip_C_Hips"
		pele.add_named_bind(no_esq.get(nome, nome), g_y[nome].affine_inverse() * x0)
	var modelo := str(raiz.scene_file_path) + "|" + str(_masc(esq))
	var arq := str(d.get("malha", id)) # as cores do mesmo molde dividem a malha ajustada
	var chave := "%s|%s|%s" % [arq, modelo, str(giro.x.x)]
	if not _ajustadas.has(chave):
		_ajustadas[chave] = _por_fora(raiz, esq, load("res://lore/%s/malha.res" % arq), T, giro)
	var mi := MeshInstance3D.new()
	mi.name = NOME
	mi.set_meta("lore", id)
	mi.mesh = _ajustadas[chave]
	mi.skin = pele
	esq.add_child(mi)
	mi.skeleton = mi.get_path_to(esq)
	_pintar(mi, d, _cor_de(raiz, d))
	_molas(esq, d, g_y, g_d, leva, no_esq, id)

# cor da Aparência (meta "lore_cor", CRIADOR.lore_cor) nas peças que tingem; sem escolha = "cor_padrao" do modelo
static func _cor_de(raiz: Node3D, d: Dictionary) -> Color:
	var lc := int(raiz.get_meta("lore_cor", -1))
	if lc < 0:
		lc = int(d.get("cor_padrao", -1))
	return Color.hex((lc << 8) | 0xff) if lc >= 0 else Color.WHITE

static func _pintar(mi: MeshInstance3D, d: Dictionary, cor: Color) -> void:
	var id := str(mi.get_meta("lore", ""))
	for s in mi.mesh.get_surface_count():
		mi.set_surface_override_material(s, _material(id, s, d.pecas[s] if s < d.pecas.size() else {}, cor))

# trocou só a cor (Aparencia.aplicar): pinta de novo o que o corpo já veste
static func tingir(raiz: Node3D) -> void:
	var mi := raiz.find_child(NOME, true, false) as MeshInstance3D
	if mi == null or not mi.has_meta("lore"):
		return
	var d := dados(str(mi.get_meta("lore")))
	if not d.is_empty():
		_pintar(mi, d, _cor_de(raiz, d))

static func _tirar(raiz: Node3D, esq: Skeleton3D) -> void:
	for n in esq.get_children():
		if n.has_meta("lore"):
			esq.remove_child(n)
			n.queue_free()
	_sapato_proprio(raiz, true)

# O doador olha para o outro lado (VRM 0.x) quando o braço esquerdo dele fica do outro lado do eixo x
static func _giro(esq: Skeleton3D, d: Dictionary) -> Basis:
	var i := esq.find_bone("J_Bip_L_UpperArm")
	var xd := 0.0
	for o in d.ossos:
		if o.nome == "J_Bip_L_UpperArm":
			xd = float(o.g[9])
	if i >= 0 and signf(esq.get_bone_global_rest(i).origin.x) != signf(xd):
		return Basis(Vector3.UP, PI)
	return Basis.IDENTITY

static func _masc(esq: Skeleton3D) -> bool:
	return esq.find_bone("J_Sec_L_Bust1") < 0

static func _t(a: Array) -> Transform3D:
	return Transform3D(Basis(Vector3(a[0], a[1], a[2]), Vector3(a[3], a[4], a[5]), Vector3(a[6], a[7], a[8])), Vector3(a[9], a[10], a[11]))

# o sapato do próprio corpo some (o salto furava o sapato do traje); a gravata do uniforme também
static func _sapato_proprio(raiz: Node3D, ver: bool) -> void:
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		if mi.has_meta("lore") or mi.mesh == null or not (mi.get_parent() is Skeleton3D):
			continue
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			var n: String = m.resource_name if m else ""
			if "_Shoes_" in n or "_Accessory_" in n:
				if ver:
					if mi.has_meta("lore_escondeu"):
						mi.visible = true
						mi.remove_meta("lore_escondeu")
				elif mi.visible:
					mi.visible = false
					mi.set_meta("lore_escondeu", true)

# Cada ponto da roupa que ficou por dentro (ou colado) da pele do herói é empurrado para fora pela normal da pele mais
# perto: o corpo do doador é outro (busto, cintura, ombro).
static func _por_fora(raiz: Node3D, esq: Skeleton3D, malha: ArrayMesh, T: Array, giro: Basis) -> ArrayMesh:
	var pos := PackedVector3Array()
	var nor := PackedVector3Array()
	# a pele e tudo que veste o corpo por baixo (blusa, tronco com o biquíni pintado, short da Roupa_base): o top da
	# Ruiva furava o peito do vestido curto
	for mi in esq.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null or mi.has_meta("lore") or not mi.visible or not (mi.mesh is ArrayMesh) or str(mi.get_parent().name).begins_with("Armadura") \
				or str(mi.name).begins_with("Armadura"):
			continue
		var rel := Transform3D.IDENTITY
		var p: Node = mi
		while p != null and p != esq:
			if p is Node3D:
				rel = (p as Node3D).transform * rel
			p = p.get_parent()
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			var n: String = (m.resource_name if m else "") + "|" + str(mi.mesh.surface_get_name(s))
			if "HAIR" in n or "FACE" in n or "EYE" in n or "Face" in n or "Hair" in n or "Shoes" in n:
				continue
			var a: Array = mi.mesh.surface_get_arrays(s)
			var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
			var nn: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
			if nn.size() != v.size():
				continue
			for i in v.size():
				pos.append(rel * v[i])
				nor.append((rel.basis * nn[i]).normalized())
	var grade := {}
	for i in pos.size():
		var k := Vector3i((pos[i] / CELULA).floor())
		if not grade.has(k):
			grade[k] = PackedInt32Array()
		grade[k].append(i)
	var nova := ArrayMesh.new()
	var volta := giro.inverse()
	for s in malha.get_surface_count():
		var a := malha.surface_get_arrays(s)
		var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var ossos: PackedInt32Array = a[Mesh.ARRAY_BONES]
		var pesos: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
		var por := pesos.size() / maxi(1, v.size())
		for i in v.size():
			var q := Vector3.ZERO
			for j in por:
				var w := pesos[i * por + j]
				if w > 0.0:
					q += (T[ossos[i * por + j]] * v[i]) * w
			var c := Vector3i((q / CELULA).floor())
			var melhor := -1
			var dm := PERTO * PERTO
			for dx in [-1, 0, 1]:
				for dy in [-1, 0, 1]:
					for dz in [-1, 0, 1]:
						var l = grade.get(c + Vector3i(dx, dy, dz))
						if l == null:
							continue
						for bi in l:
							var dd := pos[bi].distance_squared_to(q)
							if dd < dm:
								dm = dd
								melhor = bi
			if melhor < 0:
				continue
			var fora := (q - pos[melhor]).dot(nor[melhor])
			if fora < FOLGA:
				v[i] += volta * (nor[melhor] * (FOLGA - fora))
		a[Mesh.ARRAY_VERTEX] = v
		nova.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
		nova.surface_set_name(s, malha.surface_get_name(s))
	return nova

# o acabamento dos personagens (toon, contorno escuro), com a textura da peça; buraco na textura (renda) vira recorte
# "tingir": a textura é cinza e a cor da Aparência multiplica; "detalhe" + "mascara": camada que não tinge por cima
# (renda, mangas pretas, faixas douradas; ferramentas/aparencia/lore-cetim.py)
static func _material(id: String, s: int, p: Dictionary, cor := Color.WHITE) -> Material:
	var tinge: bool = p.get("tingir", false)
	var chave := "%s|%d|%s" % [id, s, cor.to_html() if tinge else ""]
	if not _materiais.has(chave):
		var n := StandardMaterial3D.new()
		var tx := str(p.get("textura", "t0.png"))
		n.albedo_texture = load("res://lore/" + tx if "/" in tx else "res://lore/%s/%s" % [id, tx])
		var c: Array = p.get("cor", [1, 1, 1])
		n.albedo_color = Color(float(c[0]), float(c[1]), float(c[2])) * (cor if tinge else Color.WHITE)
		if p.has("detalhe") and p.has("mascara"):
			n.detail_enabled = true
			n.detail_blend_mode = BaseMaterial3D.BLEND_MODE_MIX
			n.detail_albedo = load("res://lore/%s/%s" % [id, p.detalhe])
			n.detail_mask = load("res://lore/%s/%s" % [id, p.mascara])
		n.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		n.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		n.roughness = 1.0
		n.cull_mode = BaseMaterial3D.CULL_DISABLED # por dentro da manga e da saia
		n.rim_enabled = true
		n.rim = 0.25
		n.rim_tint = 0.6
		if p.get("recorte", false):
			n.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
			n.alpha_scissor_threshold = 0.5
		var o := StandardMaterial3D.new() # contorno escuro de desenho, como o resto do personagem
		o.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		o.cull_mode = BaseMaterial3D.CULL_FRONT
		o.grow = true
		o.grow_amount = 0.004
		o.albedo_color = Color(0.12, 0.08, 0.08)
		n.next_pass = o
		_materiais[chave] = n
	return _materiais[chave]

static func _molas(esq: Skeleton3D, d: Dictionary, g_y: Dictionary, g_d: Dictionary, leva: Callable, no_esq: Dictionary, id: String) -> void:
	if d.cadeias.is_empty():
		return
	var sim := SpringBoneSimulator3D.new()
	sim.name = "MolasLore"
	sim.set_meta("lore", id)
	esq.add_child(sim)
	var grupos := []
	for cg in d.colisores:
		var l := []
		var nome: String = cg.osso
		var osso := esq.find_bone(nome)
		if osso >= 0 and g_d.has(nome) and g_y.has(nome):
			for e in cg.esferas:
				var p: Vector3 = leva.call(nome) * (g_d[nome] * Vector3(e.o[0], e.o[1], e.o[2]))
				var sp := SpringBoneCollisionSphere3D.new()
				sp.bone = osso
				sp.radius = float(e.r)
				sp.position_offset = esq.get_bone_global_rest(osso).affine_inverse() * p
				sim.add_child(sp)
				l.append(sp)
		grupos.append(l)
	var validas := []
	for c in d.cadeias:
		var ok: bool = c.ossos.size() >= 2
		for n in c.ossos:
			if esq.find_bone(no_esq.get(n, n)) < 0:
				ok = false
		if ok:
			validas.append(c)
	sim.setting_count = validas.size()
	for k in validas.size():
		var c: Dictionary = validas[k]
		var o0: String = c.ossos[0]
		var o1: String = c.ossos[c.ossos.size() - 1]
		sim.set_root_bone(k, esq.find_bone(no_esq.get(o0, o0)))
		sim.set_end_bone(k, esq.find_bone(no_esq.get(o1, o1)))
		sim.set_extend_end_bone(k, false)
		sim.set_individual_config(k, false)
		sim.set_stiffness(k, float(c.rigidez) * RIGIDEZ_X)
		sim.set_drag(k, minf(FREIO_MAX, float(c.freio)))
		sim.set_gravity(k, maxf(float(c.gravidade), 0.5))
		sim.set_gravity_direction(k, Vector3(c.dir[0], c.dir[1], c.dir[2]))
		sim.set_radius(k, float(c.raio))
		var lista := []
		for gi in c.colisores:
			if int(gi) < grupos.size():
				for sp in grupos[int(gi)]:
					var centro: Vector3 = esq.get_bone_global_rest(sp.bone) * sp.position_offset
					var dentro := false
					for n in c.ossos:
						if esq.get_bone_global_rest(esq.find_bone(no_esq.get(n, n))).origin.distance_to(centro) < sp.radius + float(c.raio) + 0.02:
							dentro = true
					if not dentro and not lista.has(sp):
						lista.append(sp)
		sim.set_enable_all_child_collisions(k, false)
		sim.set_exclude_collision_count(k, 0)
		sim.set_collision_count(k, lista.size())
		for ci in lista.size():
			sim.set_collision_path(k, ci, sim.get_path_to(lista[ci]))
