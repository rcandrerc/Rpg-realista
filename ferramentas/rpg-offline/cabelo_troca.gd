extends RefCounted
# Penteado na Yukmei (André 2026-12-06): os cabelos de moça do jogo (vivi, vita, victoria, shino, shibu, shibu_sombrio),
# só na pracinha. No jogo o cabelo dos outros vem "baked" no .glb e perdeu as molas; aqui ele vem direto do VRM de cada
# um (prep_cabelos.gd grava cabelos/<id>/) com os ossos e as molas originais, e entra no esqueleto da Yukmei:
# - encaixe: o rosto do doador vai para o rosto dela por uma escala só (largura e altura do rosto) e o VRM 0.x
#   gira meia volta (olhava para -Z; o VRM 1.0 dela olha para +Z). Forma do penteado intacta;
# - os ossos do cabelo entram no esqueleto dela, filhos da cabeça; a pele (skin) é refeita para os ossos dela;
# - o material é o do cabelo dela (MToon), só com a textura do doador, então a cor do menu tinge igual.
# Nada do jogo muda: os penteados do jogo continuam em godot-prototipo/penteado.gd.

const IDS := ["vivi", "vita", "victoria", "shino", "shibu", "shibu_sombrio"]
const NOMES := {"": "Dela", "yukmei": "Yukmei", "vivi": "Vivi", "vita": "Vita", "victoria": "Victoria", "shino": "Shino", "shibu": "Shibu", "shibu_sombrio": "Shibu sombrio"}
# mesma calma das molas dela (vrm_carregar.gd)
const VrmCarregar = preload("res://vrm_carregar.gd")
const FATOR_REALISTA := 0.8
const FOLGA := 0.006 # cabelo pelo menos 6 mm por fora do couro dela
const PERTO := 0.12
const CELULA := 0.03
static var _ajustados := {}

static func _t(a: Array) -> Transform3D:
	return Transform3D(Basis(Vector3(a[0], a[1], a[2]), Vector3(a[3], a[4], a[5]), Vector3(a[6], a[7], a[8])), Vector3(a[9], a[10], a[11]))

static func _rel(n: Node3D, ate: Node) -> Transform3D:
	var t := Transform3D.IDENTITY
	var p: Node = n
	while p != null and p != ate:
		if p is Node3D:
			t = (p as Node3D).transform * t
		p = p.get_parent()
	return t

# osso do VRoid -> osso do outro esqueleto (o VRoid usa J_Bip_..., a elfa mixamorig:...)
const VROID_MIXAMO := {"J_Bip_C_Hips": "Hips", "J_Bip_C_Spine": "Spine", "J_Bip_C_Chest": "Spine1", "J_Bip_C_UpperChest": "Spine2",
	"J_Bip_C_Neck": "Neck", "J_Bip_C_Head": "Head", "J_Bip_L_Shoulder": "LeftShoulder", "J_Bip_R_Shoulder": "RightShoulder",
	"J_Bip_L_UpperArm": "LeftArm", "J_Bip_R_UpperArm": "RightArm"}
static func osso(esq: Skeleton3D, nome: String) -> int:
	var i := esq.find_bone(nome)
	if i >= 0 or not VROID_MIXAMO.has(nome):
		return i
	var fim: String = VROID_MIXAMO[nome]
	for k in esq.get_bone_count():
		var n := esq.get_bone_name(k)
		if n == fim or n.ends_with(":" + fim) or n.ends_with("_" + fim):
			return k
	return -1

# cabeça de um corpo sem malha de rosto: pontos da pele presos à cabeça (peso > 0,5) na pose de descanso
static func _cabeca_medida(heroi: Node3D, esq: Skeleton3D) -> Dictionary:
	var ic := osso(esq, "J_Bip_C_Head")
	var pts := PackedVector3Array()
	for mi in heroi.find_children("*", "MeshInstance3D", true, false):
		if mi.has_meta("penteado") or mi.has_meta("traje") or mi.mesh == null or mi.skin == null:
			continue
		var bind_osso := {}
		for b in mi.skin.get_bind_count():
			var n := String(mi.skin.get_bind_name(b))
			bind_osso[b] = esq.find_bone(n) if n != "" else mi.skin.get_bind_bone(b)
		var rel := _rel(mi, heroi)
		var re := _rel(esq, heroi).affine_inverse()
		for sfc in mi.mesh.get_surface_count():
			var a: Array = mi.mesh.surface_get_arrays(sfc)
			var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
			var bo: PackedInt32Array = a[Mesh.ARRAY_BONES]
			var w: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
			var por := w.size() / maxi(1, v.size())
			for i in v.size():
				var peso := 0.0
				for j in por:
					if bind_osso.get(bo[i * por + j], -1) == ic:
						peso += w[i * por + j]
				if peso > 0.5:
					pts.append(re * (rel * v[i]))
	var cx := esq.get_bone_global_rest(ic).origin
	var topo := -INF
	var zmin := INF
	var zmax := -INF
	for p in pts:
		topo = maxf(topo, p.y)
		zmin = minf(zmin, p.z)
		zmax = maxf(zmax, p.z)
	if pts.is_empty():
		return {"topo": cx + Vector3(0, 0.15, 0), "fundo": 0.18}
	return {"topo": Vector3(cx.x, topo, (zmin + zmax) * 0.5), "fundo": zmax - zmin}

# pele da cabeça e do pescoço dela (pose de descanso, espaço do esqueleto), com a normal
static func _pele_cabeca(heroi: Node3D, esq: Skeleton3D) -> Array:
	var ic := osso(esq, "J_Bip_C_Head")
	var ip := osso(esq, "J_Bip_C_Neck")
	var pos := PackedVector3Array()
	var nor := PackedVector3Array()
	var re := _rel(esq, heroi).affine_inverse()
	for mi in heroi.find_children("*", "MeshInstance3D", true, false):
		if mi.has_meta("penteado") or mi.has_meta("traje") or mi.mesh == null or mi.skin == null:
			continue
		var bind_osso := {}
		for b in mi.skin.get_bind_count():
			var n := String(mi.skin.get_bind_name(b))
			bind_osso[b] = esq.find_bone(n) if n != "" else mi.skin.get_bind_bone(b)
		var t := re * _rel(mi, heroi)
		for sfc in mi.mesh.get_surface_count():
			var a: Array = mi.mesh.surface_get_arrays(sfc)
			var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
			var nn: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
			var bo: PackedInt32Array = a[Mesh.ARRAY_BONES]
			var w: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
			var por := w.size() / maxi(1, v.size())
			for i in v.size():
				var peso := 0.0
				for j in por:
					var o: int = bind_osso.get(bo[i * por + j], -1)
					if o == ic or o == ip:
						peso += w[i * por + j]
				if peso > 0.3:
					pos.append(t * v[i])
					nor.append((t.basis * nn[i]).normalized())
	return [pos, nor]

# Encaixe do cabelo na cabeça dela (a forma é outra: o cabelo entrava na testa e, sem isso, sobrava folga dos lados):
# 1) por direção a partir do centro da cabeça (gomos), mede a folga entre a parte de dentro do cabelo e a pele dela e
#    puxa o cabelo daquele gomo para dentro até a folga ficar em FOLGA (gomos vizinhos suavizados; o que pende abaixo
#    do queixo ou longe da cabeça não mexe);
# 2) todo ponto que ainda ficou dentro (ou colado) da pele sai pela normal da pele mais perto.
# M[b] leva o ponto da malha do cabelo para o esqueleto dela pelo osso b (o que a pele refeita faz na pose de descanso).
const GOMOS_GIRO := 24
const GOMOS_ALTO := 12
static func _por_fora(heroi: Node3D, esq: Skeleton3D, malha: ArrayMesh, M: Array, cab: Dictionary) -> ArrayMesh:
	var pele := _pele_cabeca(heroi, esq)
	var pos: PackedVector3Array = pele[0]
	var nor: PackedVector3Array = pele[1]
	var grade := {}
	for i in pos.size():
		var k := Vector3i((pos[i] / CELULA).floor())
		if not grade.has(k):
			grade[k] = PackedInt32Array()
		grade[k].append(i)
	var alcance := int(ceil(PERTO / CELULA))
	var mais_perto := func(q: Vector3) -> int:
		var c := Vector3i((q / CELULA).floor())
		var melhor := -1
		var dm := PERTO * PERTO
		for dx in range(-alcance, alcance + 1):
			for dy in range(-alcance, alcance + 1):
				for dz in range(-alcance, alcance + 1):
					var l = grade.get(c + Vector3i(dx, dy, dz))
					if l == null:
						continue
					for bi in l:
						var dd := pos[bi].distance_squared_to(q)
						if dd < dm:
							dm = dd
							melhor = bi
		return melhor
	var topo: Vector3 = cab.topo
	var centro := topo - Vector3(0, cab.fundo * 0.5, 0)
	var queixo: float = topo.y - cab.fundo * 1.05
	var gomo := func(q: Vector3) -> Vector2i:
		var r := q - centro
		var giro := int(floor((atan2(r.x, r.z) + PI) / TAU * GOMOS_GIRO)) % GOMOS_GIRO
		var alto := clampi(int(floor((asin(clampf(r.normalized().y, -1, 1)) + PI / 2) / PI * GOMOS_ALTO)), 0, GOMOS_ALTO - 1)
		return Vector2i(giro, alto)
	# pontos no esqueleto dela, distância à pele
	var sup := []
	var folga_gomo := {}
	for sfc in malha.get_surface_count():
		var a := malha.surface_get_arrays(sfc)
		var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var ossos: PackedInt32Array = a[Mesh.ARRAY_BONES]
		var pesos: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
		var por := pesos.size() / maxi(1, v.size())
		var qs := PackedVector3Array()
		var fs := PackedFloat32Array()
		var fortes := PackedInt32Array()
		for i in v.size():
			var q := Vector3.ZERO
			var forte := 0
			var wf := -1.0
			for j in por:
				var w := pesos[i * por + j]
				if w > 0.0:
					var b := ossos[i * por + j]
					q += (M[b] * v[i]) * w
					if w > wf:
						wf = w
						forte = b
			var mp: int = mais_perto.call(q)
			var f := INF if mp < 0 else (q - pos[mp]).dot(nor[mp])
			qs.append(q)
			fs.append(f)
			fortes.append(forte)
			if q.y > queixo and f < INF:
				var g: Vector2i = gomo.call(q)
				folga_gomo[g] = minf(folga_gomo.get(g, INF), f)
		sup.append([a, qs, fs, fortes])
	# quanto puxar em cada gomo: a menor folga dele e dos vizinhos (suaviza e não enfia nenhum gomo)
	var puxa := {}
	for g in folga_gomo:
		var menor := INF
		for dg in [-1, 0, 1]:
			for da in [-1, 0, 1]:
				var vz := Vector2i((g.x + dg + GOMOS_GIRO) % GOMOS_GIRO, g.y + da)
				if folga_gomo.has(vz):
					menor = minf(menor, folga_gomo[vz])
		puxa[g] = clampf(menor - FOLGA, 0.0, 0.04)
	# puxada suave entre os gomos (bilinear), para não fazer degrau nas mechas
	var puxa_em := func(q: Vector3) -> float:
		var r := q - centro
		var u := (atan2(r.x, r.z) + PI) / TAU * GOMOS_GIRO - 0.5
		var t := (asin(clampf(r.normalized().y, -1, 1)) + PI / 2) / PI * GOMOS_ALTO - 0.5
		var u0 := int(floor(u))
		var t0 := int(floor(t))
		var fu := u - u0
		var ft := t - t0
		var soma := 0.0
		var pesos := 0.0
		for du in [0, 1]:
			for dt in [0, 1]:
				var g := Vector2i(posmod(u0 + du, GOMOS_GIRO), t0 + dt)
				if not puxa.has(g):
					continue
				var w: float = (fu if du == 1 else 1.0 - fu) * (ft if dt == 1 else 1.0 - ft)
				soma += puxa[g] * w
				pesos += w
		return soma / pesos if pesos > 0.0 else 0.0
	var nova := ArrayMesh.new()
	for item in sup:
		var a: Array = item[0]
		var qs: PackedVector3Array = item[1]
		var fs: PackedFloat32Array = item[2]
		var fortes: PackedInt32Array = item[3]
		var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		for i in v.size():
			var q := qs[i]
			var desloca := Vector3.ZERO
			var p: float = puxa_em.call(q)
			if p > 0.0:
				# inteiro na cabeça, some devagar abaixo do queixo (8 cm); camadas de fora acompanham as de dentro
				var w := clampf((q.y - (queixo - 0.08)) / 0.08, 0.0, 1.0)
				desloca = -(q - centro).normalized() * p * w
			q += desloca
			var mp: int = mais_perto.call(q)
			if mp >= 0:
				var fora := (q - pos[mp]).dot(nor[mp])
				if fora < FOLGA:
					desloca += nor[mp] * (FOLGA - fora)
			if desloca != Vector3.ZERO:
				v[i] += (M[fortes[i]] as Transform3D).basis.inverse() * desloca
		a[Mesh.ARRAY_VERTEX] = v
		nova.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	return nova

# ponto mais baixo do cabelo na frente do meio do rosto dela (a franja), no esqueleto dela
static func _ponta_franja(d: Dictionary, malha: ArrayMesh, A: Transform3D, cab: Dictionary) -> float:
	var g_d := {}
	for nome in d.corpo:
		g_d[nome] = _t(d.corpo[nome])
	for o in d.ossos:
		g_d[o.nome] = _t(o.g)
	var M := []
	for b in d.binds:
		M.append(A * g_d.get(b.nome, g_d.get("J_Bip_C_Head", Transform3D.IDENTITY)) * _t(b.p))
	var c: Vector3 = cab.topo
	var frente: float = c.z + cab.fundo * 0.3
	var menor := INF
	for sfc in malha.get_surface_count():
		var a := malha.surface_get_arrays(sfc)
		var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var ossos: PackedInt32Array = a[Mesh.ARRAY_BONES]
		var pesos: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
		var por := pesos.size() / maxi(1, v.size())
		for i in v.size():
			var q := Vector3.ZERO
			for j in por:
				var w := pesos[i * por + j]
				if w > 0.0:
					q += (M[ossos[i * por + j]] * v[i]) * w
			if absf(q.x - c.x) < 0.035 and q.z > frente and q.y > c.y - cab.fundo * 0.8:
				menor = minf(menor, q.y)
	return menor

# cabelo num corpo sem MToon (a elfa): o sombreado do VRoid, com recorte
static func _material_base() -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://addons/Godot-MToon-Shader/mtoon_cutout_cull_off.gdshader")
	m.set_shader_parameter("_AlphaCutoutEnable", 1.0)
	m.set_shader_parameter("_Cutoff", 0.5)
	m.set_shader_parameter("_ShadeColor", Color(0.78, 0.74, 0.8))
	m.set_shader_parameter("_ShadeToony", 0.85)
	m.set_shader_parameter("_ShadeShift", 0.0)
	return m

static func _caixa_rosto(heroi: Node3D, esq: Skeleton3D) -> AABB:
	for mi in heroi.find_children("*", "MeshInstance3D", true, false):
		if String(mi.name).begins_with("Face") and mi.mesh:
			return (_rel(esq, heroi).affine_inverse() * _rel(mi, heroi)) * mi.mesh.get_aabb()
	return AABB()

# malhas do cabelo da própria Yukmei
static func proprio(heroi: Node3D) -> Array:
	var r := []
	for mi in heroi.find_children("*", "MeshInstance3D", true, false):
		if String(mi.name).begins_with("Hair") and not mi.has_meta("penteado"):
			r.append(mi)
	return r

# material do cabelo dela (o da malha Hair)
static func material_dela(heroi: Node3D) -> ShaderMaterial:
	for mi in proprio(heroi):
		for s in mi.mesh.get_surface_count():
			var m: Variant = mi.mesh.surface_get_material(s)
			if m is ShaderMaterial and "HAIR" in m.resource_name:
				return m
	return null

# troca o penteado ("" = o dela). Devolve os materiais do penteado (para tingir).
static func aplicar(heroi: Node3D, id: String) -> Array:
	var esq := VrmCarregar._esqueleto(heroi)
	for n in esq.get_children():
		if n.has_meta("penteado"):
			n.queue_free()
			esq.remove_child(n)
	var meus := proprio(heroi)
	for mi in meus:
		mi.visible = id == ""
	if id == "":
		return [material_dela(heroi)]
	var f := FileAccess.open("res://cabelos/%s/dados.json" % id, FileAccess.READ)
	if f == null:
		push_error("sem cabelo " + id)
		return []
	var d: Dictionary = JSON.parse_string(f.get_as_text())
	# encaixe: rosto do doador -> rosto dela
	var r_d: Array = d.rosto
	var c_d := Vector3(r_d[0], r_d[1], r_d[2]) + Vector3(r_d[3], r_d[4], r_d[5]) * 0.5
	var giro := Basis(Vector3.UP, PI) if d.get("vrm0", false) else Basis.IDENTITY
	var cx := _caixa_rosto(heroi, esq)
	var s := 1.0
	var A: Transform3D
	var m: Basis
	if cx.size != Vector3.ZERO: # VRoid: rosto com rosto
		var c_y := cx.get_center()
		s = (cx.size.x / float(r_d[3]) + cx.size.y / float(r_d[4])) * 0.5
		m = giro.scaled(Vector3.ONE * s)
		A = Transform3D(m, c_y - m * c_d)
	else: # outro corpo (a elfa do Tripo, sem malha de rosto): alto da cabeça com alto da cabeça, pela profundidade
		var cab := _cabeca_medida(heroi, esq)
		# a cabeça dela é realista (nariz a nuca) e o rosto do VRoid é chato: pela profundidade o cabelo ficava 40%
		# maior e a franja tapava os olhos; 0,8 escolhido nas fotos (project-files/yukmei-pracinha/elfa-cabelos.png)
		s = cab.fundo / float(r_d[5]) * FATOR_REALISTA
		m = giro.scaled(Vector3.ONE * s)
		var topo_d := Vector3(c_d.x, float(r_d[1]) + float(r_d[4]), c_d.z)
		A = Transform3D(m, cab.topo - m * topo_d)
		# franja: o rosto dela é mais comprido que o do VRoid e a franja descia até os olhos (e, por dentro da testa,
		# sumia). Sobe o cabelo até a ponta da franja ficar na sobrancelha (no máximo 3 cm, para não abrir a nuca).
		var sobrancelha: float = cab.topo.y - cab.fundo * 0.45
		var ponta := _ponta_franja(d, load("res://cabelos/%s/malha.res" % id), A, cab)
		if ponta < sobrancelha:
			A.origin.y += minf(sobrancelha - ponta, 0.03)
	var m_inv := m.inverse()
	# ossos do cabelo no esqueleto dela
	var g_y := {} # nome -> pose de descanso nova (espaço do esqueleto)
	var g_d := {} # nome -> pose no doador
	var alvo := {} # nome no doador -> nome do osso nela
	for nome in d.corpo:
		g_d[nome] = _t(d.corpo[nome])
		var i := osso(esq, nome)
		if i >= 0:
			g_y[nome] = esq.get_bone_global_rest(i)
			alvo[nome] = esq.get_bone_name(i)
	for o in d.ossos:
		var gd := _t(o.g)
		g_d[o.nome] = gd
		var gy := Transform3D(m * gd.basis * m_inv, A * gd.origin)
		g_y[o.nome] = gy
		alvo[o.nome] = o.nome
		var i := esq.find_bone(o.nome)
		if i < 0:
			i = esq.add_bone(o.nome)
		var pai := esq.find_bone(alvo.get(o.pai, ""))
		esq.set_bone_parent(i, pai)
		var local: Transform3D = (g_y[o.pai] if g_y.has(o.pai) else Transform3D.IDENTITY).affine_inverse() * gy
		esq.set_bone_rest(i, local)
		esq.set_bone_pose(i, local)
	# pele refeita para os ossos dela
	var pele := Skin.new()
	var cabeca := "J_Bip_C_Head"
	for b in d.binds:
		var nome: String = b.nome
		var bp := _t(b.p)
		if g_y.has(nome) and g_d.has(nome):
			pele.add_named_bind(alvo[nome], g_y[nome].affine_inverse() * A * g_d[nome] * bp)
		else: # osso que o cabelo não usa (saia, manga): peso zero, aponta para a cabeça
			pele.add_named_bind(alvo[cabeca], g_y[cabeca].affine_inverse() * A * g_d.get(cabeca, Transform3D.IDENTITY) * bp)
	var malha: ArrayMesh = load("res://cabelos/%s/malha.res" % id)
	if cx.size == Vector3.ZERO: # a elfa: a cabeça dela tem outra forma e a franja entrava na testa
		var chave := "%s|%s" % [id, heroi.get_instance_id()]
		if not _ajustados.has(chave):
			var M := []
			for b in d.binds:
				M.append(A * g_d.get(b.nome, g_d.get(cabeca, Transform3D.IDENTITY)) * _t(b.p))
			_ajustados[chave] = _por_fora(heroi, esq, malha, M, _cabeca_medida(heroi, esq))
		malha = _ajustados[chave]
	var mi := MeshInstance3D.new()
	mi.name = "Penteado"
	mi.set_meta("penteado", id)
	mi.mesh = malha
	mi.skin = pele
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	esq.add_child(mi)
	mi.skeleton = mi.get_path_to(esq)
	var base := material_dela(heroi)
	if base == null:
		base = _material_base()
	var mats := {}
	for k in d.partes.size():
		var p: Dictionary = d.partes[k]
		var arq: String = p.textura
		if not mats.has(arq):
			var novo: ShaderMaterial = base.duplicate(true) if base else ShaderMaterial.new()
			if arq != "":
				var tex: Texture2D = load(arq)
				novo.set_shader_parameter("_MainTex", tex)
				novo.set_shader_parameter("_ShadeTexture", tex)
				if novo.next_pass is ShaderMaterial:
					novo.next_pass.set_shader_parameter("_MainTex", tex)
			novo.set_shader_parameter("_BumpMap", null)
			novo.set_meta("media", Color(p.media[0], p.media[1], p.media[2]))
			mats[arq] = novo
		mi.set_surface_override_material(k, mats[arq])
	_molas(esq, d, g_y, g_d, A, s, alvo)
	return mats.values()

static func _molas(esq: Skeleton3D, d: Dictionary, g_y: Dictionary, g_d: Dictionary, A: Transform3D, s: float, alvo: Dictionary) -> void:
	var sim := SpringBoneSimulator3D.new()
	sim.name = "MolasPenteado"
	sim.set_meta("penteado", d.id)
	esq.add_child(sim)
	var nos_col := [] # por grupo: lista de esferas
	for cg in d.colisores:
		var l := []
		var nome: String = cg.osso
		var oi := osso(esq, nome)
		if oi >= 0 and g_d.has(nome) and not ("Arm" in nome or "Hand" in nome):
			for e in cg.esferas:
				var p_d: Vector3 = g_d[nome] * Vector3(e.o[0], e.o[1], e.o[2])
				var sp := SpringBoneCollisionSphere3D.new()
				sp.bone = oi
				sp.radius = float(e.r) * s
				sp.position_offset = esq.get_bone_global_rest(oi).affine_inverse() * (A * p_d)
				sim.add_child(sp)
				l.append(sp)
		nos_col.append(l)
	var validas := []
	for c in d.cadeias:
		var c2: Dictionary = c.duplicate()
		c2.ossos = c.ossos.filter(func(n): return g_y.has(n) and esq.find_bone(n) >= 0)
		if c2.ossos.size() >= 2:
			validas.append(c2)
	sim.setting_count = validas.size()
	for k in validas.size():
		var c: Dictionary = validas[k]
		var ossos: Array = c.ossos
		sim.set_root_bone(k, esq.find_bone(ossos[0]))
		sim.set_end_bone(k, esq.find_bone(ossos[ossos.size() - 1]))
		sim.set_extend_end_bone(k, false)
		sim.set_individual_config(k, false)
		sim.set_stiffness(k, float(c.rigidez) * VrmCarregar.RIGIDEZ_X)
		sim.set_drag(k, minf(VrmCarregar.FREIO_MAX, float(c.freio) * VrmCarregar.FREIO_X))
		sim.set_gravity(k, maxf(float(c.gravidade), VrmCarregar.GRAVIDADE_MIN))
		sim.set_gravity_direction(k, Vector3(c.dir[0], c.dir[1], c.dir[2]))
		sim.set_radius(k, float(c.raio) * s)
		var lista := []
		for gi in c.colisores:
			if int(gi) < nos_col.size():
				for sp in nos_col[int(gi)]:
					# esfera que já encosta numa junta na pose de descanso fica fora (senão joga o cabelo para o lado)
					var centro: Vector3 = esq.get_bone_global_rest(sp.bone) * sp.position_offset
					var dentro := false
					for nome in ossos:
						if g_y[nome].origin.distance_to(centro) < sp.radius + float(c.raio) * s + 0.02:
							dentro = true
					if not dentro and not lista.has(sp):
						lista.append(sp)
		sim.set_enable_all_child_collisions(k, false)
		sim.set_exclude_collision_count(k, 0)
		sim.set_collision_count(k, lista.size())
		for ci in lista.size():
			sim.set_collision_path(k, ci, sim.get_path_to(lista[ci]))
