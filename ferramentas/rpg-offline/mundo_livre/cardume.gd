extends Node3D
# Cardumes embaixo da água (André 2026-12-17, depois do nado e do fundo do mar): grupos de peixes nadando em roda
# no mar fundo, uns atrás dos outros, mudando de altura devagar. Chegando perto, o cardume se espalha e foge rápido
# e depois se junta de novo. Os peixes são os da Quaternius (Lowpoly Animated Fish, CC0, modelos/peixes), os mesmos
# que pulam na água. Longe da heroína os cardumes param e somem (o celular agradece).

var jogo
var cardumes: Array = [] # {centro, raio, alt, vel, ang, peixes: [{no, fase, dist, dy, ap}], susto}
const LONGE := 38.0
static var _cenas: Array = []

func _init(j) -> void:
	jogo = j

func montar(terreno, O: Vector3, agua: float) -> void:
	var r := RandomNumberGenerator.new()
	r.seed = 7091
	for k in 700:
		if cardumes.size() >= 7:
			break
		var x := r.randf_range(6.0, terreno.LX - 6.0)
		var z := r.randf_range(6.0, terreno.LZ - 6.0)
		var w := Vector3(x, 0, z) + O
		var ch: float = jogo.mapa.chao(w)
		var raio := r.randf_range(2.2, 4.0)
		var n := r.randi_range(6, 9)
		var qual := r.randi() % 2
		var sent := 1.0 if r.randf() < 0.5 else -1.0
		if ch > agua - 3.5:
			continue
		var longe := true
		for c0 in cardumes:
			if (c0.centro as Vector3).distance_to(w) < 18.0:
				longe = false
		if not longe:
			continue
		var c := {"centro": Vector3(w.x, 0, w.z), "raio": raio, "fundo": ch, "agua": agua, "vel": r.randf_range(0.35, 0.55) * sent,
			"ang": r.randf() * TAU, "alt": lerpf(ch + 1.0, agua - 1.2, 0.5), "peixes": [], "susto": 0.0, "ativo": false, "qual": qual, "n": n, "r": r.randi()}
		c.n0 = n
		c.pego_em = 0.0
		cardumes.append(c)

func _peixe(qual: int) -> Dictionary:
	if _cenas.is_empty():
		for nm in ["Fish1", "Fish2"]:
			_cenas.append(load("res://modelos/peixes/%s.fbx" % nm))
	var no := Node3D.new()
	add_child(no)
	var corpo: Node3D = (_cenas[qual] as PackedScene).instantiate()
	no.add_child(corpo)
	var caixa := AABB()
	var prim := true
	for mi in corpo.find_children("*", "MeshInstance3D", true, false):
		var m3 := mi as MeshInstance3D
		var tr := Transform3D.IDENTITY
		var nd: Node = m3
		while nd != corpo:
			tr = (nd as Node3D).transform * tr
			nd = nd.get_parent()
		var bb: AABB = tr * m3.get_aabb()
		caixa = bb if prim else caixa.merge(bb)
		prim = false
		m3.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var eixo := 0
	if caixa.size.z >= caixa.size.x and caixa.size.z >= caixa.size.y:
		eixo = 2
	elif caixa.size.y >= caixa.size.x:
		eixo = 1
	corpo.scale = Vector3.ONE * (randf_range(0.32, 0.48) / maxf(caixa.size[eixo], 0.0001))
	# nariz para -Z (como em jogo.gd _pular_peixe): look_at aponta para onde ele vai
	if eixo == 2:
		corpo.rotation.y = PI
	elif eixo == 0:
		corpo.rotation.y = PI * 0.5
	else:
		corpo.rotation.x = -PI * 0.5
	var ap: AnimationPlayer = null
	for a in corpo.find_children("*", "AnimationPlayer", true, false):
		ap = a
	if ap and ap.get_animation_list().size() > 0:
		var nome: String = ap.get_animation_list()[0]
		ap.get_animation(nome).loop_mode = Animation.LOOP_LINEAR
		ap.play(nome, -1, randf_range(1.6, 2.2))
	return {"no": no, "ap": ap}

# pegar peixe com a mão (André 2026-12-17): mergulhando perto do cardume, o botão do meio tenta agarrar o peixe
# mais perto. Nem sempre dá: peixe é liso e o cardume se assusta. Cada cardume perde o peixe pego e volta a ter
# todos 10 minutos depois do último pego.
const VOLTA := 600.0

func peixe_perto(hp: Vector3, alcance := 2.3):
	var melhor = null
	var md := alcance
	for c in cardumes:
		if not c.ativo:
			continue
		for p in c.peixes:
			var d: float = (p.no as Node3D).position.distance_to(hp + Vector3(0, 0.9, 0))
			if d < md:
				md = d
				melhor = {"c": c, "p": p}
	return melhor

func tirar(alvo: Dictionary) -> Vector3:
	var c: Dictionary = alvo.c
	var p: Dictionary = alvo.p
	var pos: Vector3 = (p.no as Node3D).position
	(p.no as Node3D).queue_free()
	c.peixes.erase(p)
	c.n = maxi(0, int(c.n) - 1)
	c.pego_em = Time.get_unix_time_from_system()
	c.susto = 1.0
	return pos

func assustar(alvo: Dictionary) -> void:
	(alvo.c as Dictionary).susto = 1.0

func _ligar(c: Dictionary, sim: bool) -> void:
	if sim == c.ativo:
		return
	c.ativo = sim
	if sim and int(c.n) < int(c.n0) and Time.get_unix_time_from_system() - float(c.pego_em) > VOLTA:
		c.n = c.n0
	if sim:
		var r := RandomNumberGenerator.new()
		r.seed = int(c.r)
		for i in int(c.n):
			var p := _peixe(int(c.qual))
			p.fase = float(i) / float(c.n) * TAU * 0.35 + r.randf_range(-0.06, 0.06) # em fila, meia volta de roda
			p.dist = r.randf_range(-0.6, 0.6)
			p.dy = r.randf_range(-0.5, 0.5)
			p.ant = Vector3.ZERO
			c.peixes.append(p)
	else:
		for p in c.peixes:
			(p.no as Node3D).queue_free()
		c.peixes.clear()

func _process(dt: float) -> void:
	var h = jogo.heroi
	if h == null:
		return
	var hp: Vector3 = h.position
	var t: float = Time.get_ticks_msec() / 1000.0
	for c in cardumes:
		_ligar(c, Vector2(c.centro.x - hp.x, c.centro.z - hp.z).length() < LONGE)
		if not c.ativo:
			continue
		# susto: a heroína chega perto do cardume (embaixo da água ou nadando em cima): ele acelera e espalha
		var meio: Vector3 = Vector3(c.centro.x, c.alt, c.centro.z) + Vector3(cos(c.ang), 0, sin(c.ang)) * float(c.raio)
		if hp.distance_to(meio) < 3.2:
			c.susto = 1.0
		c.susto = maxf(0.0, float(c.susto) - dt * 0.45)
		var vel: float = float(c.vel) * (1.0 + 2.6 * float(c.susto))
		c.ang = float(c.ang) + vel * dt
		# a altura do cardume passeia devagar entre o fundo e a superfície
		var alvo_y: float = lerpf(float(c.fundo) + 1.0, float(c.agua) - 1.1, 0.5 + 0.4 * sin(t * 0.07 + float(c.raio)))
		c.alt = lerpf(float(c.alt), alvo_y, dt * 0.3)
		for p in c.peixes:
			var a: float = float(c.ang) - float(p.fase) * signf(float(c.vel))
			var rr: float = float(c.raio) + float(p.dist) * (1.0 + 2.5 * float(c.susto))
			var pos := Vector3(c.centro.x + cos(a) * rr, float(c.alt) + float(p.dy) * (1.0 + float(c.susto)) + 0.15 * sin(t * 1.3 + float(p.fase) * 7.0), c.centro.z + sin(a) * rr)
			pos.y = clampf(pos.y, float(c.fundo) + 0.4, float(c.agua) - 0.35)
			var no: Node3D = p.no
			var ant: Vector3 = p.ant
			if ant != Vector3.ZERO and pos.distance_to(ant) > 0.001:
				no.position = pos
				no.look_at(pos + (pos - ant), Vector3.UP)
			else:
				no.position = pos
			p.ant = pos
			if p.ap:
				(p.ap as AnimationPlayer).speed_scale = 1.0 + 1.5 * float(c.susto)
