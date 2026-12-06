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
const NOMES := {"": "Dela", "vivi": "Vivi", "vita": "Vita", "victoria": "Victoria", "shino": "Shino", "shibu": "Shibu", "shibu_sombrio": "Shibu sombrio"}
# mesma calma das molas dela (vrm_carregar.gd)
const VrmCarregar = preload("res://vrm_carregar.gd")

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
	var cx := _caixa_rosto(heroi, esq)
	var c_y := cx.get_center()
	var s := (cx.size.x / float(r_d[3]) + cx.size.y / float(r_d[4])) * 0.5
	var giro := Basis(Vector3.UP, PI) if d.get("vrm0", false) else Basis.IDENTITY
	var m: Basis = giro.scaled(Vector3.ONE * s)
	var A := Transform3D(m, c_y - m * c_d)
	var m_inv := m.inverse()
	# ossos do cabelo no esqueleto dela
	var g_y := {} # nome -> pose de descanso nova (espaço do esqueleto)
	var g_d := {} # nome -> pose no doador
	for nome in d.corpo:
		g_d[nome] = _t(d.corpo[nome])
		var i := esq.find_bone(nome)
		if i >= 0:
			g_y[nome] = esq.get_bone_global_rest(i)
	for o in d.ossos:
		var gd := _t(o.g)
		g_d[o.nome] = gd
		var gy := Transform3D(m * gd.basis * m_inv, A * gd.origin)
		g_y[o.nome] = gy
		var i := esq.find_bone(o.nome)
		if i < 0:
			i = esq.add_bone(o.nome)
		var pai := esq.find_bone(o.pai)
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
			pele.add_named_bind(nome, g_y[nome].affine_inverse() * A * g_d[nome] * bp)
		else: # osso que o cabelo não usa (saia, manga): peso zero, aponta para a cabeça
			pele.add_named_bind(cabeca, g_y[cabeca].affine_inverse() * A * g_d.get(cabeca, Transform3D.IDENTITY) * bp)
	var malha: ArrayMesh = load("res://cabelos/%s/malha.res" % id)
	var mi := MeshInstance3D.new()
	mi.name = "Penteado"
	mi.set_meta("penteado", id)
	mi.mesh = malha
	mi.skin = pele
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	esq.add_child(mi)
	mi.skeleton = mi.get_path_to(esq)
	var base := material_dela(heroi)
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
	_molas(esq, d, g_y, g_d, A, s)
	return mats.values()

static func _molas(esq: Skeleton3D, d: Dictionary, g_y: Dictionary, g_d: Dictionary, A: Transform3D, s: float) -> void:
	var sim := SpringBoneSimulator3D.new()
	sim.name = "MolasPenteado"
	sim.set_meta("penteado", d.id)
	esq.add_child(sim)
	var nos_col := [] # por grupo: lista de esferas
	for cg in d.colisores:
		var l := []
		var osso := esq.find_bone(cg.osso)
		var nome: String = cg.osso
		if osso >= 0 and g_d.has(nome) and not ("Arm" in nome or "Hand" in nome):
			for e in cg.esferas:
				var p_d: Vector3 = g_d[nome] * Vector3(e.o[0], e.o[1], e.o[2])
				var sp := SpringBoneCollisionSphere3D.new()
				sp.bone = osso
				sp.radius = float(e.r) * s
				sp.position_offset = esq.get_bone_global_rest(osso).affine_inverse() * (A * p_d)
				sim.add_child(sp)
				l.append(sp)
		nos_col.append(l)
	var validas := []
	for c in d.cadeias:
		if c.ossos.size() >= 2:
			validas.append(c)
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
