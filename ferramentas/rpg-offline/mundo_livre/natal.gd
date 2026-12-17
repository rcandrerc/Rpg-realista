extends Node3D
# Natal na ilha (2026-12-17): de 1º de dezembro a 6 de janeiro aparece uma árvore de Natal enfeitada perto da entrada,
# com um presente grande embaixo, e todo dia cinco presentes espalhados pela ilha. Abrir dá ouro, poção, gema e, de vez
# em quando, coisa rara. A árvore é um pinheiro da Quaternius (CC0, modelos/natureza) com bolas, luzinhas piscando e
# estrela, tudo feito aqui. Fora da época nada aparece.

const E = preload("res://estado.gd")
const D = preload("res://dados.gd")
const POR_DIA := 5

var jogo
var mapa
var c # construcao.gd
var arvore_pos := Vector3.INF
var presentes: Array = [] # {i, pos, no, grande}
var abertos := {} # "dia" -> ["0", "3", "g"...]
var dia := ""
static var _mat_luz: ShaderMaterial

func _init(j, cons) -> void:
	jogo = j
	mapa = j.mapa
	c = cons

static func epoca() -> bool:
	var d := Time.get_date_dict_from_system()
	return (int(d.month) == 12) or (int(d.month) == 1 and int(d.day) <= 6)

static func hoje() -> String:
	var d := Time.get_date_dict_from_system()
	return "%04d-%02d-%02d" % [int(d.year), int(d.month), int(d.day)]

func carregar(salvo) -> void:
	if salvo is Dictionary:
		abertos = salvo.duplicate(true)

func salvar() -> Dictionary:
	# só guarda o dia de hoje (os dias velhos não voltam)
	return {dia: abertos.get(dia, [])} if dia != "" else {}

func montar() -> void:
	if not epoca():
		return
	dia = hoje()
	var e: Vector3 = mapa.pontos.entrada
	arvore_pos = _lugar_perto(e, 5.0, 24.0, 2.4, 9001)
	if arvore_pos != Vector3.INF:
		_arvore(arvore_pos)
		presentes.append({"i": "g", "pos": arvore_pos + Vector3(1.3, 0, 0.6), "grande": true})
	_espalhar()
	for p in presentes:
		var no := _presente(bool(p.grande), p.i)
		add_child(no)
		no.position = p.pos
		no.rotation.y = fmod(float(hash(str(p.i) + dia)) * 0.001, TAU)
		p.no = no
		no.visible = not (abertos.get(dia, []) as Array).has(str(p.i))
	if dia != "" and not abertos.has(dia):
		abertos = {dia: []}

# lugar plano, em terra firme, sem nada construído ou árvore em volta
func _livre(p: Vector3, raio: float) -> bool:
	var ch: float = mapa.chao(p)
	if ch < mapa.nivel_agua + 0.6:
		return false
	for o in [Vector3(raio, 0, 0), Vector3(-raio, 0, 0), Vector3(0, 0, raio), Vector3(0, 0, -raio)]:
		if absf(mapa.chao(p + o) - ch) > 0.45:
			return false
	var w := get_world_3d()
	if w == null:
		return true
	var sf := SphereShape3D.new()
	sf.radius = raio
	var q := PhysicsShapeQueryParameters3D.new()
	q.shape = sf
	q.collision_mask = 1
	q.transform = Transform3D(Basis(), Vector3(p.x, ch + raio + 0.5, p.z))
	return w.direct_space_state.intersect_shape(q, 1).is_empty()

func _lugar_perto(centro: Vector3, r0: float, r1: float, raio: float, semente: int) -> Vector3:
	var r := RandomNumberGenerator.new()
	r.seed = semente
	for k in 160:
		var a := r.randf() * TAU
		var d := lerpf(r0, r1, float(k) / 160.0)
		var p := centro + Vector3(cos(a), 0, sin(a)) * d
		if _livre(p, raio):
			return Vector3(p.x, mapa.chao(p), p.z)
	return Vector3.INF

func _espalhar() -> void:
	var r := RandomNumberGenerator.new()
	r.seed = hash(dia) # mesmo dia, mesmos lugares
	var T = c.terreno
	var O: Vector3 = mapa.LIVRE_O
	var n := 0
	for k in 600:
		if n >= POR_DIA:
			break
		var p := Vector3(r.randf_range(10.0, T.LX - 10.0), 0, r.randf_range(10.0, T.LZ - 10.0)) + O
		if not _livre(p, 0.6):
			continue
		var longe := true
		for o in presentes:
			if (o.pos as Vector3).distance_to(p) < 25.0:
				longe = false
		if not longe:
			continue
		presentes.append({"i": str(n), "pos": Vector3(p.x, mapa.chao(p), p.z), "grande": false})
		n += 1

# virou o dia com o jogo aberto: os presentes de ontem somem e vêm os de hoje
func conferir_dia() -> void:
	if dia == "" or hoje() == dia or not epoca():
		return
	for p in presentes:
		if not p.grande and p.has("no"):
			(p.no as Node3D).queue_free()
	presentes = presentes.filter(func(p): return p.grande)
	dia = hoje()
	abertos = {dia: []}
	for p in presentes:
		(p.no as Node3D).visible = true
	var n0 := presentes.size()
	_espalhar()
	for k in range(n0, presentes.size()):
		var p: Dictionary = presentes[k]
		var no := _presente(false, p.i)
		add_child(no)
		no.position = p.pos
		p.no = no

func perto(h: Vector3):
	for p in presentes:
		if p.has("no") and (p.no as Node3D).visible and Vector2(p.pos.x - h.x, p.pos.z - h.z).length() < (2.2 if p.grande else 1.7) and absf(p.pos.y - h.y) < 2.0:
			return p
	return null

func faltam() -> int:
	var n := 0
	for p in presentes:
		if p.has("no") and (p.no as Node3D).visible:
			n += 1
	return n

func abrir(p: Dictionary) -> void:
	if not (p.no as Node3D).visible:
		return
	(p.no as Node3D).visible = false
	if not abertos.has(dia):
		abertos[dia] = []
	(abertos[dia] as Array).append(str(p.i))
	var nv := int(E.s.nivel)
	var ouro := int(60.0 * (1.0 + nv * 0.05) * (3.0 if p.grande else 1.0))
	var onde: Vector3 = p.pos + Vector3(0, 0.8, 0)
	E.s.ouro = int(E.s.ouro) + ouro
	jogo._numero(onde, "+%d ouro" % ouro, Color(1, 0.85, 0.35), 1.0)
	var r := randf()
	var extra := ""
	if p.grande:
		E.ganhar_xp(D.xp_monstro(nv) * 4.0)
		if r < 0.25:
			extra = "perola"
		elif r < 0.55:
			extra = "gema_ametista_1"
		else:
			extra = "pocao_vida"
	elif r < 0.04:
		extra = "peixe_dourado"
	elif r < 0.14:
		extra = "perola"
	elif r < 0.3:
		extra = "gema_ametista_1"
	elif r < 0.55:
		extra = "pocao_vida"
	elif r < 0.8:
		extra = "frutas"
	if extra != "" and E.dar_item(extra, 2 if extra in ["pocao_vida", "frutas"] else 1):
		jogo._numero(onde + Vector3(0, 0.5, 0), D.ITENS[extra].nome, (D.ITENS[extra].cor as Color).lightened(0.3), 1.1)
	jogo._particulas(onde, Color(1.0, 0.3, 0.3), 14, 3.0, 0.8, 0.1)
	jogo._particulas(onde, Color(1.0, 0.9, 0.4), 14, 3.0, 0.8, 0.08)
	jogo.som("moedas", 1.1)
	jogo.som("nivel", 1.5)
	E.s.contas["presentes_natal"] = int(E.s.contas.get("presentes_natal", 0)) + 1
	var falta := faltam()
	if extra == "peixe_dourado":
		jogo.hud.faixa("PRESENTE LENDÁRIO!", "Um Dourado Lendário dentro do presente", Color(1.0, 0.85, 0.3))
	else:
		jogo.hud.faixa("FELIZ NATAL!", ("Faltam %d presente%s hoje pela ilha" % [falta, "s" if falta > 1 else ""]) if falta > 0 else "Você abriu todos de hoje. Amanhã tem mais", Color(1.0, 0.45, 0.4))
	c._sujo = true

# ---------------------------------------------------------------- modelos
func _mat(cor: Color, brilho := 0.0, metal := 0.0, rug := 0.5) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = cor
	m.metallic = metal
	m.roughness = rug
	if brilho > 0.0:
		m.emission_enabled = true
		m.emission = cor
		m.emission_energy_multiplier = brilho
	return m

func _caixa(pai: Node3D, tam: Vector3, pos: Vector3, mat: Material) -> void:
	var mi := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = tam
	mi.mesh = b
	mi.material_override = mat
	mi.position = pos
	pai.add_child(mi)

func _presente(grande: bool, i) -> Node3D:
	var n := Node3D.new()
	var cores := [Color(0.8, 0.1, 0.12), Color(0.12, 0.5, 0.2), Color(0.15, 0.3, 0.75), Color(0.9, 0.85, 0.8)]
	var fitas := [Color(1.0, 0.82, 0.3), Color(0.95, 0.95, 0.95), Color(0.85, 0.15, 0.15)]
	var k: int = absi(hash(str(i) + dia))
	var t := 0.85 if grande else 0.48
	var caixa := _mat(Color(0.78, 0.08, 0.1) if grande else cores[k % cores.size()], 0.0, 0.0, 0.6)
	var fita := _mat(Color(1.0, 0.82, 0.3) if grande else fitas[(k / 7) % fitas.size()], 0.5, 0.4, 0.3)
	_caixa(n, Vector3(t, t * 0.8, t), Vector3(0, t * 0.4, 0), caixa)
	_caixa(n, Vector3(t + 0.02, t * 0.8 + 0.02, t * 0.16), Vector3(0, t * 0.4, 0), fita)
	_caixa(n, Vector3(t * 0.16, t * 0.8 + 0.02, t + 0.02), Vector3(0, t * 0.4, 0), fita)
	for s in [-1.0, 1.0]: # laço
		var la := MeshInstance3D.new()
		var tm := TorusMesh.new()
		tm.inner_radius = t * 0.1
		tm.outer_radius = t * 0.2
		la.mesh = tm
		la.material_override = fita
		la.position = Vector3(s * t * 0.13, t * 0.86, 0)
		la.rotation = Vector3(0, 0, s * 1.0 + PI * 0.5)
		la.scale = Vector3(1, 1, 0.5)
		n.add_child(la)
	if not grande: # brilho para achar de longe
		var pt := GPUParticles3D.new()
		pt.amount = 6
		pt.lifetime = 1.6
		var pm := ParticleProcessMaterial.new()
		pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
		pm.emission_sphere_radius = 0.4
		pm.direction = Vector3.UP
		pm.initial_velocity_min = 0.3
		pm.initial_velocity_max = 0.6
		pm.gravity = Vector3.ZERO
		pm.color = Color(1.0, 0.9, 0.5)
		pt.process_material = pm
		var q := QuadMesh.new()
		q.size = Vector2.ONE * 0.08
		var qm := StandardMaterial3D.new()
		qm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		qm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		qm.vertex_color_use_as_albedo = true
		q.material = qm
		pt.draw_pass_1 = q
		pt.position.y = t * 0.6
		pt.visibility_range_end = 50.0
		n.add_child(pt)
	return n

func _arvore(p: Vector3) -> void:
	var raiz := Node3D.new()
	add_child(raiz)
	raiz.position = p
	# pinheiro de Natal clássico: quatro andares de cone em cima de um tronco curto
	var alto := 4.6
	var tronco := MeshInstance3D.new()
	var ct := CylinderMesh.new()
	ct.top_radius = 0.2
	ct.bottom_radius = 0.26
	ct.height = 0.9
	tronco.mesh = ct
	tronco.material_override = c._mat_tex("res://mundo_livre/tex/medieval_wood.jpg", Color(0.5, 0.34, 0.22))
	tronco.position.y = 0.45
	raiz.add_child(tronco)
	var verde := StandardMaterial3D.new()
	verde.albedo_color = Color(0.13, 0.4, 0.2)
	verde.roughness = 0.85
	var neve := StandardMaterial3D.new()
	neve.albedo_color = Color(0.95, 0.97, 1.0)
	neve.roughness = 0.7
	var andares := [[1.55, 0.65, 1.5], [1.22, 1.45, 1.35], [0.92, 2.25, 1.2], [0.6, 3.0, 1.1]] # raio, base, altura
	for an in andares:
		var cone := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.0
		cm.bottom_radius = an[0]
		cm.height = an[2]
		cm.radial_segments = 9
		cm.rings = 1
		cone.mesh = cm
		cone.material_override = verde
		cone.position.y = float(an[1]) + float(an[2]) * 0.5
		raiz.add_child(cone)
		var bord := MeshInstance3D.new() # beirada com neve
		var cb := CylinderMesh.new()
		cb.top_radius = float(an[0]) * 0.86
		cb.bottom_radius = float(an[0]) * 1.02
		cb.height = 0.12
		cb.radial_segments = 9
		cb.rings = 1
		bord.mesh = cb
		bord.material_override = neve
		bord.position.y = float(an[1]) + 0.06
		raiz.add_child(bord)
	var raio_em := func(hh: float) -> float:
		var rmax := 0.0
		for an in andares:
			if hh >= float(an[1]) and hh <= float(an[1]) + float(an[2]):
				rmax = maxf(rmax, float(an[0]) * (1.0 - (hh - float(an[1])) / float(an[2])))
		return rmax
	# tronco firme: ela não atravessa
	var corpo := StaticBody3D.new()
	corpo.collision_layer = 1
	var fs := CollisionShape3D.new()
	var cil := CylinderShape3D.new()
	cil.radius = 0.55
	cil.height = 3.0
	fs.shape = cil
	fs.position.y = 1.5
	corpo.add_child(fs)
	raiz.add_child(corpo)
	# bolas coloridas no cone da copa
	var r := RandomNumberGenerator.new()
	r.seed = 2512
	var cores := [Color(0.85, 0.08, 0.1), Color(1.0, 0.78, 0.25), Color(0.2, 0.4, 0.95), Color(0.85, 0.85, 0.9)]
	var mats := cores.map(func(cr): return _mat(cr, 0.15, 0.6, 0.25))
	var esf := SphereMesh.new()
	esf.radius = 0.11
	esf.height = 0.22
	esf.radial_segments = 12
	esf.rings = 6
	for k in 30:
		var hh := r.randf_range(0.75, 3.7)
		var rr: float = raio_em.call(hh) * 0.98
		var a := r.randf() * TAU
		var mi := MeshInstance3D.new()
		mi.mesh = esf
		mi.material_override = mats[k % mats.size()]
		mi.position = Vector3(cos(a) * rr, hh, sin(a) * rr)
		raiz.add_child(mi)
	# luzinhas em espiral piscando (shader: cada uma com sua hora)
	if _mat_luz == null:
		_mat_luz = ShaderMaterial.new()
		var sh := Shader.new()
		sh.code = "shader_type spatial;\nrender_mode unshaded;\nvarying float f;\nvoid vertex() {\n\tf = INSTANCE_CUSTOM.x;\n}\nvoid fragment() {\n\tfloat on = step(0.0, sin(TIME * 2.2 + f * 6.28));\n\tALBEDO = COLOR.rgb * (0.35 + 1.4 * on);\n}\n"
		_mat_luz.shader = sh
	var luz_m := SphereMesh.new()
	luz_m.radius = 0.05
	luz_m.height = 0.1
	luz_m.radial_segments = 8
	luz_m.rings = 4
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.use_custom_data = true
	mm.mesh = luz_m
	mm.instance_count = 70
	var lc := [Color(1.0, 0.85, 0.4), Color(1.0, 0.3, 0.3), Color(0.4, 1.0, 0.5), Color(0.5, 0.7, 1.0)]
	for k in 70:
		var u := float(k) / 70.0
		var hh := lerpf(0.72, 3.9, u)
		var rr: float = raio_em.call(hh) * 1.0 + 0.02
		var a := u * TAU * 5.0
		mm.set_instance_transform(k, Transform3D(Basis(), Vector3(cos(a) * rr, hh, sin(a) * rr)))
		mm.set_instance_color(k, lc[k % lc.size()])
		mm.set_instance_custom_data(k, Color(float(k % 3) / 3.0, 0, 0, 0))
	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	mmi.material_override = _mat_luz
	raiz.add_child(mmi)
	# estrela no topo
	var estrela := Node3D.new()
	estrela.position = Vector3(0, 4.1 + 0.25, 0)
	raiz.add_child(estrela)
	var ouro := _mat(Color(1.0, 0.82, 0.3), 2.5, 0.6, 0.3)
	for k in 5:
		var raio := MeshInstance3D.new()
		var pr := PrismMesh.new()
		pr.size = Vector3(0.18, 0.34, 0.08)
		raio.mesh = pr
		raio.material_override = ouro
		var ang := k * TAU / 5.0
		raio.rotation = Vector3(0, 0, ang)
		raio.position = Vector3(-sin(ang), cos(ang), 0) * 0.17
		estrela.add_child(raio)
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.85, 0.5)
	luz.light_energy = 1.4
	luz.omni_range = 7.0
	luz.position = Vector3(0, alto * 0.6, 0)
	luz.shadow_enabled = false
	raiz.add_child(luz)
	raiz.set_meta("estrela", estrela)
	# copa, neve e bolas numa malha só por material (menos chamadas de desenho no celular)
	preload("res://mundo_livre/fundir.gd").fundir(raiz)
	preload("res://mundo_livre/fundir.gd").fundir(estrela)

# Ano Novo: no dia 31 de dezembro e no 1º de janeiro, de noite no jogo, fogos de artifício estouram sobre o mar
static var forcar_ano_novo := false # só para teste
static func ano_novo() -> bool:
	if forcar_ano_novo:
		return true
	var d := Time.get_date_dict_from_system()
	return (int(d.month) == 12 and int(d.day) == 31) or (int(d.month) == 1 and int(d.day) == 1)

var _fogos_t := 0.0
var _foguetes: Array = [] # {no, vel, ate, cor}

func _fogos(dt: float) -> void:
	if jogo.heroi == null or not ano_novo() or not jogo.e_noite():
		return
	_fogos_t -= dt
	if _fogos_t > 0.0:
		return
	_fogos_t = randf_range(1.2, 3.2)
	# sobe do mar, na frente de onde a câmera olha, uns 30 a 45 m longe
	var cam: Camera3D = get_viewport().get_camera_3d()
	if cam == null:
		return
	var frente := -cam.global_basis.z
	frente.y = 0.0
	frente = frente.normalized() if frente.length() > 0.01 else Vector3.FORWARD
	var lado := frente.cross(Vector3.UP)
	var base: Vector3 = jogo.heroi.position + frente * randf_range(30.0, 45.0) + lado * randf_range(-18.0, 18.0)
	base.y = mapa.nivel_agua
	var cor: Color = [Color(1.0, 0.3, 0.3), Color(1.0, 0.85, 0.3), Color(0.4, 0.8, 1.0), Color(0.5, 1.0, 0.5), Color(1.0, 0.45, 0.9), Color(1, 1, 1)].pick_random()
	var no := MeshInstance3D.new()
	var esf := SphereMesh.new()
	esf.radius = 0.15
	esf.height = 0.3
	no.mesh = esf
	no.material_override = jogo._mat_brilho(cor.lightened(0.4))
	add_child(no)
	no.position = base
	_foguetes.append({"no": no, "vel": randf_range(16.0, 21.0), "ate": randf_range(18.0, 28.0) + mapa.nivel_agua, "cor": cor, "rastro": 0.0})

func _foguetes_passo(dt: float) -> void:
	for f in _foguetes.duplicate():
		var no: Node3D = f.no
		no.position.y += float(f.vel) * dt
		f.rastro = float(f.rastro) - dt
		if float(f.rastro) <= 0.0:
			f.rastro = 0.05
			jogo._particulas(no.position, Color(1.0, 0.8, 0.5), 2, 0.4, 0.5, 0.3, -2.0, 30.0)
		if no.position.y >= float(f.ate):
			var c0: Color = f.cor
			jogo._particulas(no.position, c0, 70, 11.0, 1.8, 0.9, -2.5, 180.0)
			jogo._particulas(no.position, c0.lightened(0.5), 30, 6.0, 1.3, 0.6, -2.0, 180.0)
			if no.position.distance_to(jogo.heroi.position) < 60.0:
				jogo.som("explosao", randf_range(0.7, 1.1))
			no.queue_free()
			_foguetes.erase(f)

func _process(dt: float) -> void:
	for n in get_children():
		if n.has_meta("estrela"):
			(n.get_meta("estrela") as Node3D).rotation.y += dt * 0.8
	_fogos(dt)
	_foguetes_passo(dt)
