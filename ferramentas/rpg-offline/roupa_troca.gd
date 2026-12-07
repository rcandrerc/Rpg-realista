extends RefCounted
# Traje na Yukmei (André 2026-12-06, sem PC para o VRoid Studio): o "Elegant Dress" do Booth é só textura para o molde de
# roupa do VRoid. Os moldes vêm dos modelos VRoid CC0 (prep_roupas.gd grava roupas/<forma>/) e a textura escolhida vai
# por cima. Encaixe por osso: cada parte da roupa fica no mesmo lugar em relação ao osso dela que estava no doador
# (VRM 0.x gira meia volta). Ossos que a Yukmei não tem (manga, saia) entram nela com as molas do doador.

const VrmCarregar = preload("res://vrm_carregar.gd")
const FORMAS := ["casaco", "vestido", "curto"]
const NOMES_FORMA := {"": "Sem traje", "casaco": "Casaco longo", "vestido": "Vestido", "curto": "Vestido curto"}
const CORES := ["green", "red", "purple", "black"]
const NOMES_COR := {"green": "Verde", "red": "Vermelho", "purple": "Roxo", "black": "Preto"}

const FOLGA := 0.007 # roupa pelo menos 7 mm por fora da pele dela
const PERTO := 0.06 # só ajusta o que está a menos de 6 cm do corpo
const CELULA := 0.03
static var _ajustadas := {}

# O corpo dela é outro (busto, cintura): a roupa do doador entrava na pele e sumia no peito e na barriga. Cada ponto da
# roupa que ficou por dentro (ou colado) da pele dela é empurrado para fora pela normal da pele mais perto.
static func _por_fora(heroi: Node3D, esq: Skeleton3D, malha: ArrayMesh, T: Array, giro: Basis) -> ArrayMesh:
	var pos := PackedVector3Array()
	var nor := PackedVector3Array()
	for mi in heroi.find_children("*", "MeshInstance3D", true, false):
		if String(mi.name) != "Body" or mi.mesh == null:
			continue
		var rel := Transform3D.IDENTITY
		var p: Node = mi
		while p != null and p != esq and p != heroi:
			if p is Node3D:
				rel = (p as Node3D).transform * rel
			p = p.get_parent()
		for s in mi.mesh.get_surface_count():
			var a: Array = mi.mesh.surface_get_arrays(s)
			var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
			var n: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
			for i in v.size():
				pos.append(rel * v[i])
				nor.append((rel.basis * n[i]).normalized())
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
	return nova

static func _t(a: Array) -> Transform3D:
	return Transform3D(Basis(Vector3(a[0], a[1], a[2]), Vector3(a[3], a[4], a[5]), Vector3(a[6], a[7], a[8])), Vector3(a[9], a[10], a[11]))

static func aplicar(heroi: Node3D, forma: String, cor: String) -> void:
	_tirar(heroi, "traje")
	if forma == "":
		return
	var f := FileAccess.open("res://roupas/%s/dados.json" % forma, FileAccess.READ)
	if f == null:
		return
	_vestir(heroi, JSON.parse_string(f.get_as_text()), "res://roupas/%s/malha.res" % forma, "traje", _material(heroi, cor))

# Peças soltas (André 2026-12-06, "gerar roupas diferentes"): cada peça dos 11 VRoid CC0 (prep_pecas.gd) num encaixe
# do menu (cima, baixo, pés, acessório), com a textura dela; o que for transparente na textura some (recorte).
const ENCAIXES := ["cima", "baixo", "pes", "acessorio"]
const NOMES_ENCAIXE := {"cima": "Parte de cima", "baixo": "Parte de baixo", "pes": "Sapato", "acessorio": "Acessório"}
static var _lista: Array = []
static func pecas() -> Array:
	if _lista.is_empty():
		var f := FileAccess.open("res://roupas/pecas/lista.json", FileAccess.READ)
		if f:
			_lista = JSON.parse_string(f.get_as_text())
	return _lista

static func vestir_peca(heroi: Node3D, encaixe: String, id: String) -> void:
	_tirar(heroi, encaixe)
	if encaixe == "pes":
		sapato_dela(heroi, id == "")
	if id == "":
		return
	var f := FileAccess.open("res://roupas/pecas/%s/dados.json" % id, FileAccess.READ)
	if f == null:
		return
	var tex: Texture2D = load("res://roupas/pecas/%s/t.png" % id)
	_vestir(heroi, JSON.parse_string(f.get_as_text()), "res://roupas/pecas/%s/malha.res" % id, encaixe, _material_peca(heroi, tex))

# sapato novo: esconde o sapato dela (o salto aparecia furando o sapato da peça)
static func sapato_dela(heroi: Node3D, ver: bool) -> void:
	for mi in heroi.find_children("*", "MeshInstance3D", true, false):
		if mi.has_meta("traje") or mi.has_meta("penteado") or mi.mesh == null:
			continue
		for s in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(s)
			if m and "Shoes" in m.resource_name:
				var esconde := StandardMaterial3D.new()
				esconde.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
				esconde.albedo_color = Color(0, 0, 0, 0)
				mi.set_surface_override_material(s, null if ver else esconde)

static func _tirar(heroi: Node3D, marca: String) -> void:
	var esq := VrmCarregar._esqueleto(heroi)
	for n in esq.get_children():
		if n.has_meta("traje") and String(n.get_meta("marca", "traje")) == marca:
			esq.remove_child(n)
			n.queue_free()

static func _vestir(heroi: Node3D, d: Dictionary, arq_malha: String, marca: String, mat: Material) -> void:
	var esq := VrmCarregar._esqueleto(heroi)
	var giro := Basis(Vector3.UP, PI) if d.get("vrm0", false) else Basis.IDENTITY
	var g_d := {}
	var pai_d := {}
	for o in d.ossos:
		g_d[o.nome] = _t(o.g)
		pai_d[o.nome] = o.pai
	# leva um ponto do doador para a Yukmei preso ao osso: mesma distância (girada) do osso dela
	var g_y := {}
	var ancora := {} # osso do doador -> osso que existe nela (ele mesmo ou o antepassado mais perto)
	var no_esq := {} # osso do doador -> nome no esqueleto dela (os que entram levam o nome da marca na frente:
	# duas peças com saia não brigam pelo mesmo osso)
	var meus: Dictionary = esq.get_meta("traje_ossos", {})
	for o in d.ossos:
		var nome: String = o.nome
		var i := esq.find_bone(nome)
		if i >= 0 and not meus.has(nome):
			g_y[nome] = esq.get_bone_global_rest(i)
			ancora[nome] = nome
			no_esq[nome] = nome
		else:
			ancora[nome] = ancora.get(pai_d[nome], "")
	var leva := func(nome: String) -> Transform3D:
		var a: String = ancora.get(nome, "")
		var oy: Vector3 = g_y[a].origin if a != "" else Vector3.ZERO
		var od: Vector3 = g_d[a].origin if a != "" else Vector3.ZERO
		return Transform3D(giro, oy - giro * od) # ponto do doador -> ponto dela (pelo osso âncora)
	# ossos que faltam nela (manga, saia): entram com a pose do doador levada pelo osso âncora
	for o in d.ossos:
		var nome: String = o.nome
		if g_y.has(nome) and ancora[nome] == nome:
			continue
		if ancora[nome] == "":
			continue
		var gd: Transform3D = g_d[nome]
		var gy := Transform3D(giro * gd.basis * giro.inverse(), leva.call(nome) * gd.origin)
		g_y[nome] = gy
		var novo_nome := "%s_%s" % [marca, nome]
		no_esq[nome] = novo_nome
		var i := esq.find_bone(novo_nome)
		if i < 0:
			i = esq.add_bone(novo_nome)
			meus[novo_nome] = true
		esq.set_bone_parent(i, esq.find_bone(no_esq[pai_d[nome]]))
		var local: Transform3D = g_y[pai_d[nome]].affine_inverse() * gy
		esq.set_bone_rest(i, local)
		esq.set_bone_pose(i, local)
	esq.set_meta("traje_ossos", meus)
	var pele := Skin.new()
	for b in d.binds:
		var nome: String = b.nome
		if not g_y.has(nome):
			nome = "J_Bip_C_Hips"
		var x: Transform3D = g_y[nome].affine_inverse() * leva.call(b.nome) * g_d.get(b.nome, Transform3D.IDENTITY) * _t(b.p)
		pele.add_named_bind(no_esq.get(nome, nome), x)
	var T := [] # por bind: ponto da malha do doador -> ponto nela, na pose de descanso
	for b in d.binds:
		T.append(leva.call(b.nome) * g_d.get(b.nome, Transform3D.IDENTITY) * _t(b.p))
	var chave := "%s|%d" % [arq_malha, heroi.get_instance_id()]
	if not _ajustadas.has(chave):
		_ajustadas[chave] = _por_fora(heroi, esq, load(arq_malha), T, giro)
	var mi := MeshInstance3D.new()
	mi.name = "Traje"
	mi.set_meta("traje", d.forma)
	mi.set_meta("marca", marca)
	mi.mesh = _ajustadas[chave]
	mi.skin = pele
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	esq.add_child(mi)
	mi.skeleton = mi.get_path_to(esq)
	for s in mi.mesh.get_surface_count():
		mi.set_surface_override_material(s, mat)
	_molas(esq, d, g_y, g_d, leva, marca, no_esq)

# peça solta: a textura dela, com recorte (o que o André apagar na textura some)
static func _material_peca(heroi: Node3D, tex: Texture2D) -> Material:
	var novo: ShaderMaterial = _material(heroi, "green")
	novo.shader = load("res://addons/Godot-MToon-Shader/mtoon_cutout_cull_off.gdshader")
	novo.render_priority = 0
	novo.set_shader_parameter("alfa_min", 0.0)
	novo.set_shader_parameter("_AlphaCutoutEnable", 1.0)
	novo.set_shader_parameter("_Cutoff", 0.5)
	novo.set_shader_parameter("_MainTex", tex)
	novo.set_shader_parameter("_ShadeTexture", tex)
	if novo.next_pass is ShaderMaterial:
		novo.next_pass.set_shader_parameter("_MainTex", tex)
	return novo

# material de roupa dela (MToon, com contorno) com a textura do traje
static func _material(heroi: Node3D, cor: String) -> Material:
	var base: ShaderMaterial = null
	for m2 in heroi.find_children("*", "MeshInstance3D", true, false):
		if m2.has_meta("traje") or m2.has_meta("penteado") or m2.mesh == null:
			continue
		for s in m2.mesh.get_surface_count():
			var m = m2.mesh.surface_get_material(s)
			if m is ShaderMaterial and "CLOTH" in m.resource_name and base == null:
				base = m
	var tex: Texture2D = load("res://roupas/textura_%s.png" % cor)
	var novo: ShaderMaterial = base.duplicate(true)
	# o Elegant Dress tem manga e renda meio transparentes: com recorte (cutout) elas sumiam
	novo.shader = load("res://addons/Godot-MToon-Shader/mtoon_trans_zwrite_cull_off.gdshader")
	novo.render_priority = 1
	# André 2026-12-06 ("atrás é todo aberto, a calcinha aparece"): a malha é fechada; o buraco era a parte
	# transparente da textura (feita para o casaco do VRoid). Vira véu escuro: aparece um pouco por baixo, sem buraco.
	novo.set_shader_parameter("alfa_min", 1.0)
	novo.set_shader_parameter("alfa_cor", _cor_pano(tex))
	novo.set_shader_parameter("_MainTex", tex)
	novo.set_shader_parameter("_ShadeTexture", tex)
	novo.set_shader_parameter("_BumpMap", null)
	novo.set_shader_parameter("_Color", Color.WHITE)
	novo.set_shader_parameter("tinta_on", 0.0)
	if novo.next_pass is ShaderMaterial:
		novo.next_pass.set_shader_parameter("_MainTex", tex)
	return novo

# cor média do pano (só o que é opaco na textura), um pouco mais escura: enche o que era transparente
static var _cores_pano := {}
static func _cor_pano(tex: Texture2D) -> Color:
	if _cores_pano.has(tex):
		return _cores_pano[tex]
	var img: Image = tex.get_image().duplicate()
	if img.is_compressed():
		img.decompress()
	img.convert(Image.FORMAT_RGBA8)
	img.resize(64, 64, Image.INTERPOLATE_BILINEAR)
	var soma := Vector3.ZERO
	var n := 0
	for y in 64:
		for x in 64:
			var c: Color = img.get_pixel(x, y)
			if c.a > 0.9:
				soma += Vector3(c.r, c.g, c.b)
				n += 1
	var r := Color(0.1, 0.1, 0.1)
	if n > 0:
		soma = soma / n * 0.7
		r = Color(soma.x, soma.y, soma.z).srgb_to_linear()
	_cores_pano[tex] = r
	return r

static func _molas(esq: Skeleton3D, d: Dictionary, g_y: Dictionary, g_d: Dictionary, leva: Callable, marca: String, no_esq: Dictionary) -> void:
	var sim := SpringBoneSimulator3D.new()
	sim.name = "MolasTraje"
	sim.set_meta("traje", d.forma)
	sim.set_meta("marca", marca)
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
		sim.set_root_bone(k, esq.find_bone(no_esq.get(c.ossos[0], c.ossos[0])))
		sim.set_end_bone(k, esq.find_bone(no_esq.get(c.ossos[c.ossos.size() - 1], c.ossos[c.ossos.size() - 1])))
		sim.set_extend_end_bone(k, false)
		sim.set_individual_config(k, false)
		sim.set_stiffness(k, float(c.rigidez) * VrmCarregar.RIGIDEZ_X)
		sim.set_drag(k, minf(VrmCarregar.FREIO_MAX, float(c.freio) * VrmCarregar.FREIO_X))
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
