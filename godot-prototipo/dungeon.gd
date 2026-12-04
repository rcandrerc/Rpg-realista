extends Node3D
# Dungeons de grade (André 2026-12-03, "Dungeons de Aethra"): o desenho do labirinto largo. A conta do chão e do teto é
# a mesma do servidor (shared/dungeon.js -> dados/dungeons.json -> terreno.gd no_dungeon); aqui só se desenha.
#
# Como desenha (marching squares nos centros das células de 0,5 m):
# - chão: a parte andável de cada quadrado, na altura de cada célula. Degrau de rocha, paredão de escalar e beira do
#   abismo saem sozinhos (quadrado com alturas muito diferentes vira face de pedra);
# - parede: a borda andável/rocha vira uma faixa do chão até o teto, torta (ruído) para parecer rocha;
# - teto: a mesma forma do chão, na altura do teto, virada para baixo.
# Desempenho (Poco, 30 fps): só monta quando o herói está perto da dungeon, em pedaços de PEDACO células, um pedaço
# por vez (até ~3 ms por quadro), só os pedaços perto do herói; longe, desmonta. Luz: tochas nos salões, só as mais
# perto acesas. O escuro de dentro é da caverna.gd (dentro_caverna devolve a dungeon como "além do selo").

const PEDACO := 24 # células por lado de cada pedaço (12 m)
var PERTO := 70.0 # m: pedaço mais perto que isso do herói é montado
var LONGE := 95.0 # m: mais longe que isso, sai
const LUZES_MAX := 6
const ROCHA := -32768

var m # main.gd
var T # terreno.gd
var D: Dictionary
var mat: ShaderMaterial
var _pedacos := {} # chave -> MeshInstance3D
var _fila: Array = [] # chaves esperando montar
var _ruido := FastNoiseLite.new()
var _luzes: Array = [] # {no, p}
var _extras: Array = [] # fogueiras (saem junto com as luzes)
var _t := 0.0
var ativa := false

func _init(main, terreno, d: Dictionary) -> void:
	m = main
	T = terreno
	D = d
	name = "Dungeon_" + str(d.id)
	_ruido.seed = 9127
	_ruido.frequency = 0.45
	_ruido.fractal_octaves = 2

func _ready() -> void:
	mat = ShaderMaterial.new()
	mat.shader = load("res://caverna.gdshader")
	mat.set_shader_parameter("pedra_tex", load("res://relevo/rocky_terrain_02.jpg"))
	mat.set_shader_parameter("chao_tex", load("res://relevo/brown_mud_leaves_01.jpg"))

func _process(dt: float) -> void:
	if m.heroi == null:
		return
	var hp: Vector3 = m.heroi.position
	_t -= dt
	if _t <= 0.0:
		_t = 0.3
		var cx: Rect2 = D.caixa
		var perto: bool = cx.grow(40.0).has_point(Vector2(hp.x, hp.z)) and hp.y < 30.0
		if perto != ativa:
			ativa = perto
			if not ativa:
				_desmontar()
			else:
				_criar_luzes()
		if ativa:
			_escolher(hp)
			for l in _luzes:
				l.no.visible = false
			var ord := _luzes.duplicate()
			ord.sort_custom(func(a, b): return a.p.distance_squared_to(hp) < b.p.distance_squared_to(hp))
			for k in mini(LUZES_MAX, ord.size()):
				ord[k].no.visible = ord[k].p.distance_to(hp) < 40.0
	if not _fila.is_empty():
		var t0 := Time.get_ticks_usec()
		while not _fila.is_empty() and Time.get_ticks_usec() - t0 < 3000:
			_montar(_fila.pop_front())

func _escolher(hp: Vector3) -> void:
	var ps: float = float(D.passo) * PEDACO
	var ni := int(ceil(float(D.nx) / PEDACO))
	var nj := int(ceil(float(D.nz) / PEDACO))
	for j in nj:
		for i in ni:
			var c := Vector2(float(D.x0) + (i + 0.5) * ps, float(D.z0) + (j + 0.5) * ps)
			var d := c.distance_to(Vector2(hp.x, hp.z))
			var k := Vector2i(i, j)
			if d < PERTO and not _pedacos.has(k) and not _fila.has(k):
				_fila.append(k)
			elif d > LONGE and _pedacos.has(k):
				if _pedacos[k] != null:
					_pedacos[k].queue_free()
				_pedacos.erase(k)
	_fila.sort_custom(func(a, b): return _dist_pedaco(a, hp) < _dist_pedaco(b, hp))

func _dist_pedaco(k: Vector2i, hp: Vector3) -> float:
	var ps: float = float(D.passo) * PEDACO
	return Vector2(float(D.x0) + (k.x + 0.5) * ps, float(D.z0) + (k.y + 0.5) * ps).distance_to(Vector2(hp.x, hp.z))

func _desmontar() -> void:
	for k in _pedacos:
		if _pedacos[k] != null:
			_pedacos[k].queue_free()
	_pedacos.clear()
	_fila.clear()
	for l in _luzes:
		l.no.queue_free()
	_luzes.clear()
	for x in _extras:
		x.queue_free()
	_extras.clear()

func _criar_luzes() -> void:
	# fogueira da corrida (shared/corrida.js): quem cai volta nela. A do cenário (fogueira.glb) com a chama que mexe
	for f in D.get("fogueiras", []):
		var n = D.nos[int(f)]
		var h: Dictionary = T.no_dungeon(float(n.x) + 1.5, float(n.z))
		var p := Vector3(float(n.x) + 1.5, float(h.get("y", n.y)), float(n.z))
		var raiz := Node3D.new()
		raiz.position = p
		add_child(raiz)
		var cena = load("res://cenario3d/fogueira.glb")
		if cena:
			raiz.add_child(cena.instantiate())
		for k in 3:
			var mi := MeshInstance3D.new()
			var cn := CylinderMesh.new()
			cn.top_radius = 0.0
			cn.bottom_radius = 0.22 - k * 0.05
			cn.height = 0.75 - k * 0.15
			cn.radial_segments = 8
			cn.rings = 3
			mi.mesh = cn
			var mt := ShaderMaterial.new()
			mt.shader = load("res://chama_fogo.gdshader")
			mt.set_shader_parameter("cor_base", Color(1.0, 0.45, 0.08))
			mt.set_shader_parameter("cor_ponta", Color(1.0, 0.85, 0.35))
			mt.set_shader_parameter("altura", cn.height)
			mt.set_shader_parameter("fase", k * 1.9)
			mi.material_override = mt
			mi.position = Vector3((k - 1) * 0.12, 0.3 + cn.height * 0.5, (k % 2) * 0.1)
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			raiz.add_child(mi)
		var lf := OmniLight3D.new()
		lf.light_color = Color(1.0, 0.6, 0.28)
		lf.light_energy = 2.6
		lf.omni_range = 11.0
		lf.position = p + Vector3(0, 1.2, 0)
		lf.visible = false
		add_child(lf)
		_luzes.append({"no": lf, "p": lf.position})
		_extras.append(raiz)
	# cachos de cristal aceso nas beiradas dos salões (como na caverna antiga): brilham sozinhos, sem luz a mais
	_cristais_salas()
	_poco()
	# uma tocha (luz quente) no alto de cada salão
	for n in D.nos:
		var l := OmniLight3D.new()
		l.light_color = Color(1.0, 0.68, 0.38)
		l.light_energy = 3.0
		l.omni_range = clampf(float(n.r) * 2.0, 10.0, 22.0)
		l.shadow_enabled = false
		var p := Vector3(float(n.x), float(n.y) + 3.2, float(n.z))
		l.position = p
		l.visible = false
		add_child(l)
		_luzes.append({"no": l, "p": p})

var _mat_cristal: StandardMaterial3D
func _cristais_salas() -> void:
	if _mat_cristal == null:
		_mat_cristal = StandardMaterial3D.new()
		_mat_cristal.albedo_color = Color(0.1, 0.45, 0.6)
		_mat_cristal.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		_mat_cristal.emission_enabled = true
		_mat_cristal.emission = Color("5ee6ff")
		_mat_cristal.emission_energy_multiplier = 1.5
		_mat_cristal.roughness = 0.25
	var rng := RandomNumberGenerator.new()
	rng.seed = 4711
	for n in D.nos:
		if str(n.get("tipo", "")) in ["boca", "rampa"] or float(n.r) < 5.0:
			continue
		var raiz := Node3D.new()
		add_child(raiz)
		_extras.append(raiz)
		for c in 3:
			# acha um ponto de chão perto da parede (anda para fora até a borda do salão)
			var an := rng.randf() * TAU
			var p := Vector3.INF
			var k := 0.9
			while k > 0.4:
				var x := float(n.x) + cos(an) * float(n.r) * k
				var z := float(n.z) + sin(an) * float(n.r) * k
				var h: Dictionary = T.no_dungeon(x, z)
				if not h.is_empty() and absf(float(h.get("y", 0.0)) - float(n.y)) < 3.0:
					p = Vector3(x, float(h.y), z)
					break
				k -= 0.1
			if p == Vector3.INF:
				continue
			var pontas := rng.randi_range(3, 5)
			for i in pontas:
				var cm := CylinderMesh.new()
				cm.top_radius = 0.0
				cm.height = rng.randf_range(1.0, 1.6) if i < 2 else rng.randf_range(0.35, 0.8)
				cm.bottom_radius = cm.height * rng.randf_range(0.16, 0.22)
				cm.radial_segments = 6
				cm.rings = 1
				var mi := MeshInstance3D.new()
				mi.mesh = cm
				mi.material_override = _mat_cristal
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				raiz.add_child(mi)
				var a2 := TAU * float(i) / float(pontas) + rng.randf() * 0.6
				var ab := 0.0 if i == 0 else rng.randf_range(0.35, 0.6)
				mi.position = p + Vector3(cos(a2), 0, sin(a2)) * (0.0 if i == 0 else 0.15) + Vector3(0, cm.height * 0.42, 0)
				mi.rotation = Vector3(0, -a2, 0)
				mi.rotate_object_local(Vector3.FORWARD, -ab)
			var lc := OmniLight3D.new()
			lc.light_color = Color("5ee6ff")
			lc.light_energy = 0.9
			lc.omni_range = 5.0
			lc.position = p + Vector3(0, 0.8, 0)
			lc.visible = false
			add_child(lc)
			_luzes.append({"no": lc, "p": lc.position})

# poço (D4, 2026-12-03): no fundo da boca um buraco escuro com cristais em volta (pisou, o servidor leva o time para
# baixo) e, no salão 1, a corda que sobe (pisou embaixo dela, volta para a boca)
func _poco() -> void:
	var P = D.get("poco")
	if P == null or not (P is Dictionary):
		return
	var raiz := Node3D.new()
	add_child(raiz)
	_extras.append(raiz)
	var d := Vector3(float(P.desce.x), float(P.desce.y), float(P.desce.z))
	var buraco := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = float(P.r)
	cm.bottom_radius = float(P.r) * 0.8
	cm.height = 0.06
	cm.radial_segments = 20
	buraco.mesh = cm
	var mp := StandardMaterial3D.new()
	mp.albedo_color = Color(0.01, 0.01, 0.02)
	mp.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	buraco.material_override = mp
	buraco.position = d + Vector3(0, 0.04, 0)
	raiz.add_child(buraco)
	if _mat_cristal != null:
		for i in 7:
			var a := TAU * float(i) / 7.0
			var c := CylinderMesh.new()
			c.top_radius = 0.0
			c.height = 0.5 + 0.35 * float(i % 3)
			c.bottom_radius = c.height * 0.2
			c.radial_segments = 6
			var mi := MeshInstance3D.new()
			mi.mesh = c
			mi.material_override = _mat_cristal
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.position = d + Vector3(cos(a), 0, sin(a)) * (float(P.r) + 0.25) + Vector3(0, c.height * 0.4, 0)
			raiz.add_child(mi)
	var l := OmniLight3D.new()
	l.light_color = Color("5ee6ff")
	l.light_energy = 1.4
	l.omni_range = 7.0
	l.position = d + Vector3(0, 1.2, 0)
	l.visible = false
	add_child(l)
	_luzes.append({"no": l, "p": l.position})
	# a corda do salão 1: do chão até o teto
	var su := Vector3(float(P.sobe.x), float(P.sobe.y), float(P.sobe.z))
	var h: Dictionary = T.no_dungeon(su.x, su.z)
	var alto: float = float(h.get("teto", 8.0)) if not h.is_empty() else 8.0
	var corda := MeshInstance3D.new()
	var cc := CylinderMesh.new()
	cc.top_radius = 0.06
	cc.bottom_radius = 0.06
	cc.height = alto
	cc.radial_segments = 6
	corda.mesh = cc
	var mc := StandardMaterial3D.new()
	mc.albedo_color = Color(0.55, 0.42, 0.25)
	corda.material_override = mc
	corda.position = su + Vector3(0, alto / 2.0, 0)
	raiz.add_child(corda)
	var l2 := OmniLight3D.new()
	l2.light_color = Color(1.0, 0.75, 0.4)
	l2.light_energy = 1.2
	l2.omni_range = 6.0
	l2.position = su + Vector3(0, 2.0, 0)
	l2.visible = false
	add_child(l2)
	_luzes.append({"no": l2, "p": l2.position})

# ---- leitura da grade ----
func _ch(i: int, j: int) -> int:
	if i < 0 or j < 0 or i >= int(D.nx) or j >= int(D.nz):
		return ROCHA
	return (D.chao as PackedInt32Array)[j * int(D.nx) + i]
func _te(i: int, j: int) -> float:
	return (D.teto as PackedInt32Array)[j * int(D.nx) + i] / 100.0
func _pos(i: float, j: float) -> Vector2:
	return Vector2(float(D.x0) + i * float(D.passo), float(D.z0) + j * float(D.passo))

func _montar(k: Vector2i) -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var tris := 0
	var i0 := k.x * PEDACO
	var j0 := k.y * PEDACO
	for j in range(j0, mini(j0 + PEDACO, int(D.nz) - 1)):
		for i in range(i0, mini(i0 + PEDACO, int(D.nx) - 1)):
			tris += _quadrado(st, i, j)
	var mi := MeshInstance3D.new()
	if tris > 0:
		st.index()
		st.generate_normals()
		mi.mesh = st.commit()
		mi.material_override = mat
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	_pedacos[k] = mi

# um quadrado de 4 centros de célula: chão, teto e parede (marching squares)
# cantos: 0 (i,j) 1 (i+1,j) 2 (i+1,j+1) 3 (i,j+1)
func _quadrado(st: SurfaceTool, i: int, j: int) -> int:
	var ci := [i, i + 1, i + 1, i]
	var cj := [j, j, j + 1, j + 1]
	var h := []
	var tp := []
	var anda := []
	var caso := 0
	for c in 4:
		var v := _ch(ci[c], cj[c])
		anda.append(v != ROCHA)
		h.append(v / 100.0 if v != ROCHA else 0.0)
		tp.append(_te(ci[c], cj[c]) if v != ROCHA else 0.0)
		if v != ROCHA:
			caso |= 1 << c
	if caso == 0:
		return 0
	# pontos do contorno: cantos andáveis e o meio das arestas que cruzam a borda
	var poly: Array = [] # [Vector2 (i,j), chão, teto]
	var borda: Array = [] # pontos do meio (para a parede)
	for c in 4:
		var c2 := (c + 1) % 4
		if anda[c]:
			poly.append([Vector2(ci[c], cj[c]), h[c], tp[c]])
		if anda[c] != anda[c2]:
			var a: int = c if anda[c] else c2
			var r: int = c2 if anda[c] else c
			# 4º item: para onde é a rocha (o mesmo nos 2 quadrados que dividem a aresta: a parede fica emendada)
			var p := [Vector2((ci[c] + ci[c2]) * 0.5, (cj[c] + cj[c2]) * 0.5), h[a], tp[a], Vector2(ci[r] - ci[a], cj[r] - cj[a])]
			poly.append(p)
			borda.append(p)
	var n := 0
	# chão (leque) e teto (leque ao contrário)
	var alto := -1e9
	var baixo := 1e9
	for p in poly:
		alto = maxf(alto, p[1])
		baixo = minf(baixo, p[1])
	var pedra := 1.0 if alto - baixo < 0.6 else 0.0 # face muito inclinada = paredão de pedra
	for t in range(1, poly.size() - 1):
		var ch := []
		var te := []
		for p in [poly[0], poly[t], poly[t + 1]]:
			var w := _pos(p[0].x, p[0].y)
			ch.append(Vector3(w.x, p[1], w.y))
			te.append(Vector3(w.x, p[2] + _ondula(w, 0.6), w.y))
		_tri(st, ch[0], ch[1], ch[2], Vector3.UP, Color(pedra, 0, 0))
		_tri(st, te[0], te[1], te[2], Vector3.DOWN, Color(0, 0, 0))
		n += 2
	# parede: entre os 2 pontos de borda (casos com 4 bordas: pares na ordem)
	var b := 0
	while b + 1 < borda.size():
		n += _parede(st, borda[b], borda[b + 1], poly)
		b += 2
	return n

# triângulo virado para o lado "quer" (no Godot a face da frente tem (c-a)x(b-a) apontando para quem olha)
func _tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, quer: Vector3, cor: Color) -> void:
	if (c - a).cross(b - a).dot(quer) < 0.0:
		var t := b
		b = c
		c = t
	for p in [a, b, c]:
		st.set_color(cor)
		st.add_vertex(p)

func _ondula(w: Vector2, a: float) -> float:
	return _ruido.get_noise_2d(w.x * 1.7, w.y * 1.7) * a

# faixa de rocha do chão ao teto entre a e b; empurrada para fora da parte andável com ruído (parece rocha, não muro)
func _parede(st: SurfaceTool, a: Array, b: Array, poly: Array) -> int:
	var wa := _pos(a[0].x, a[0].y)
	var wb := _pos(b[0].x, b[0].y)
	# para onde é "fora" (a rocha): longe do centro dos pontos andáveis
	var cen := Vector2.ZERO
	var nc := 0
	for p in poly:
		if not borda_tem(p, a, b):
			cen += _pos(p[0].x, p[0].y)
			nc += 1
	if nc > 0:
		cen /= nc
	var dir := (wb - wa)
	var nrm := Vector2(-dir.y, dir.x).normalized()
	if nrm.dot((wa + wb) * 0.5 - cen) < 0:
		nrm = -nrm
		var t = wa
		wa = wb
		wb = t
		var tt = a
		a = b
		b = tt
	var linhas := 5
	var n := 0
	for r in linhas:
		var u0 := float(r) / linhas
		var u1 := float(r + 1) / linhas
		var pa0 := _pw(wa, nrm, a, u0)
		var pb0 := _pw(wb, nrm, b, u0)
		var pa1 := _pw(wa, nrm, a, u1)
		var pb1 := _pw(wb, nrm, b, u1)
		var dentro := Vector3(-nrm.x, 0, -nrm.y)
		_tri(st, pa0, pb0, pb1, dentro, Color(0, 0, 0))
		_tri(st, pa0, pb1, pa1, dentro, Color(0, 0, 0))
		n += 2
	return n

func borda_tem(p: Array, a: Array, b: Array) -> bool:
	return p == a or p == b

# ponto da parede a uma fração u da altura (chão -> teto): barriga para fora no meio, ruído na rocha
# a base e o topo ficam na beira do chão e do teto (sem fresta); o meio estufa para dentro da rocha
func _pw(w: Vector2, _nrm: Vector2, p: Array, u: float) -> Vector3:
	var y: float = lerpf(float(p[1]), float(p[2]) + _ondula(w, 0.6), u)
	var bar := sin(u * PI) * (0.6 + _ruido.get_noise_3d(w.x * 1.3, y * 1.3, w.y * 1.3) * 0.5)
	var q := w + (p[3] as Vector2) * bar
	return Vector3(q.x, y, q.y)
