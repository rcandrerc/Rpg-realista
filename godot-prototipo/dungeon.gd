extends Node3D
# Dungeons de grade (André 2026-12-03, "Dungeons de Aethra"): o desenho do labirinto largo. A conta do chão e do teto é
# a mesma do servidor (shared/dungeon.js -> dados/dungeons.json -> terreno.gd no_dungeon); aqui só se desenha.
#
# Como desenha (marching squares nos centros das células de 0,5 m):
# - chão: a parte andável de cada quadrado, na altura de cada célula. Degrau de rocha, paredão de escalar e beira do
#   abismo saem sozinhos (quadrado com alturas muito diferentes vira face de pedra);
# - parede: a borda andável/rocha vira uma faixa do chão até o teto, torta (ruído) para parecer rocha;
# - teto: a mesma forma do chão, na altura do teto, virada para baixo.
# Desempenho (Poco, 30 fps): só monta quando o herói está perto da dungeon (dentro dela ou perto do selo: FPS parte 39,
# _dentro_ou_no_selo), em pedaços de PEDACO células, um pedaço
# por vez (até ~3 ms por quadro), só os pedaços perto do herói; longe, desmonta. Luz: tochas nos salões, só as mais
# perto acesas. O escuro de dentro é da caverna.gd (dentro_caverna devolve a dungeon como "além do selo").
# Tochas nas paredes e lava (André 2026-12-07: "tá muito escuro... alguns trechos não consigo enxergar nada"): uma tocha
# a cada ~8 m nos corredores, alternando os lados, e em volta de cada salão; na Forja Afundada e no Santuário de Vesper,
# lava escorrendo na parede dos salões. A luz delas na rocha é EMBUTIDA nos vértices (cor da malha: G tocha, B lava,
# com a rocha no meio tapando), então não custa luz de verdade; só as LUZES_MAX mais perto acendem OmniLight (para o
# herói e os monstros). Cabos e chamas num MultiMesh cada (2 chamadas de desenho para todas as tochas).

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
const TOCHA_PASSO := 8.0 # m entre tochas no corredor
const TOCHA_ALT := 2.1 # m do chão até a chama
const LUZ_R := 10.0 # alcance da luz embutida da tocha (m)
const LAVA_R := 12.0
const BALDE := 8.0 # m: grade das fontes de luz (busca rápida)
const LAVA_DG := {"forja": 2, "vesper": 1} # fontes de lava por salão nessas dungeons
const RIOS_DG := ["forja"] # rios de lava correndo no chão dos salões (André 2026-12-14; só desenho)
# Coração de Cristal v3 (André 2026-12-08: "iluminada, a iluminação não tá suficiente em alguns lugares"): tochas mais
# perto (passo), mais tochas em volta dos salões (sala: m de parede por tocha, sala_max), cristais azuis acesos nas
# paredes (cristais por salão + um entre cada 2 tochas na galeria; a luz azul vai no lugar da lava, canal B, sem os fios
# de lava), uma formação grande de cristal na câmara do chefe e uma luz mínima na rocha toda (min): nenhum canto preto
const LUZ_DG := {"cristal": {"passo": 5.5, "sala": 8.0, "sala_max": 10, "cristais": 3, "min": 0.34}}
var _cfg: Dictionary = {}
var _passo := TOCHA_PASSO
var _cristal := false # fontes do tipo 1 são cristais (não lava)
var _tochas: Array = [] # {p (chama), w (pé da parede, Vector2), dentro (Vector3)}
var _lavas: Array = [] # {p (chão junto da parede), w, dentro}
var _baldes := {} # Vector2i -> [[tipo 0 tocha / 1 lava, índice]]
var _luz_cel := PackedFloat32Array() # luz embutida a cada 2x2 células (1 m; -1 = ainda não calculada)
var _lava_cel := PackedFloat32Array()

func _init(main, terreno, d: Dictionary) -> void:
	m = main
	T = terreno
	D = d
	name = "Dungeon_" + str(d.id)
	_ruido.seed = 9127
	_ruido.frequency = 0.45
	_ruido.fractal_octaves = 2
	_cfg = LUZ_DG.get(str(d.id), {})
	_passo = float(_cfg.get("passo", TOCHA_PASSO))
	_cristal = int(_cfg.get("cristais", 0)) > 0

func _ready() -> void:
	mat = ShaderMaterial.new()
	mat.shader = load("res://caverna.gdshader")
	# Coração de Cristal (André 2026-12-08: "a textura de pedra que a gente usou para fazer os externos"): a pedra de foto
	# das encostas (pedra A, tingir-pedra.py); as outras dungeons seguem com a pintada
	mat.set_shader_parameter("pedra_tex", load("res://relevo/rocky_terrain_02_foto.jpg" if _cristal else "res://relevo/rocky_terrain_02.jpg"))
	mat.set_shader_parameter("chao_tex", load("res://relevo/brown_mud_leaves_01.jpg"))
	mat.set_shader_parameter("luz_embutida", true)
	if _cristal:
		mat.set_shader_parameter("cor_lava", Color(0.35, 0.8, 1.0))
		mat.set_shader_parameter("forca_lava", 1.0)
		mat.set_shader_parameter("fios_lava", false)
		mat.set_shader_parameter("poca_escura", 0.4)
		mat.set_shader_parameter("forca_camada", 0.25)
		mat.set_shader_parameter("relevo", 1.8)
	mat.set_shader_parameter("luz_min", float(_cfg.get("min", 0.0)))

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:dungeon", us_parte)
		if us_parte >= 1000:
			L_parte.ev("dungeon", t0_parte)

func _process_parte(dt: float) -> void:
	if m.heroi == null:
		return
	var hp: Vector3 = m.heroi.position
	_t -= dt
	if _t <= 0.0:
		_t = 0.3
		var cx: Rect2 = D.caixa
		var perto: bool = cx.grow(40.0).has_point(Vector2(hp.x, hp.z)) and hp.y < 30.0 and _dentro_ou_no_selo(hp)
		if perto != ativa:
			ativa = perto
			if not ativa:
				_desmontar()
			else:
				if _luz_cel.is_empty():
					_achar_fontes() # só na 1ª chegada perto (~10 ms no PC), não na abertura do jogo
				_criar_luzes()
		if ativa:
			_escolher(hp)
			for l in _luzes:
				l.no.visible = false
			var ord := _luzes.filter(func(l): return l.p.distance_squared_to(hp) < 1600.0) # só as a menos de 40 m entram na conta
			ord.sort_custom(func(a, b): return a.p.distance_squared_to(hp) < b.p.distance_squared_to(hp))
			for k in mini(LUZES_MAX, ord.size()):
				ord[k].no.visible = ord[k].p.distance_to(hp) < 40.0
	if not _fila.is_empty():
		var t0 := Time.get_ticks_usec()
		while not _fila.is_empty() and Time.get_ticks_usec() - t0 < 3000:
			_montar(_fila.pop_front())

# FPS parte 39 (14/12): monta só com o herói DENTRO dela (mundo separado) ou perto do selo da gruta dela. Antes bastava
# passar por cima da caixa: o Porto de Vael e a Vila da Maré ficam em cima do Coração de Cristal, e quem andava lá em cima
# montava o labirinto debaixo da terra (60 a 88 mil triângulos desenhados atrás do chão, 0,5 ms por quadro no PC andando
# montado), o baú, as fogueiras e até 6 luzes acesas que clareavam o chão lá de cima através da terra. O teto das 6
# dungeons fica no mínimo ~6 m abaixo do chão do mundo de cima: nada disso aparecia. Perto do selo monta como antes:
# o líder usa o passe lá e o time aparece no salão 1 (a ~45 m do selo) com o labirinto em volta já pronto.
const SELO_PERTO := 70.0 # m do selo (com o labirinto já montado, desmonta só a SELO_PERTO + SELO_FOLGA)
const SELO_FOLGA := 20.0
var _selo_xz := Vector2(INF, INF)
var _selo_achado := false

func _achar_selo() -> void:
	_selo_achado = true
	var tid := str(D.get("tunel", ""))
	var A: Array = T.tunel if tid == "" else []
	for t in T.tuneis_mundo:
		if str(t.id) == tid:
			A = t.A
	if A.is_empty():
		return
	var a: Dictionary = A[clampi(int(float(D.get("porta", 0.0))), 0, A.size() - 1)] # (amostras de 1 m: caverna.gd _ponto_s)
	_selo_xz = Vector2(float(a.x), float(a.z))

func _dentro_ou_no_selo(hp: Vector3) -> bool:
	var md = m.mundo_dg
	if md != null and md.ativo and str(md.dg.get("id", "")) == str(D.id):
		return true
	if m.mov != null and (D.caixa as Rect2).has_point(Vector2(hp.x, hp.z)) and m.mov.na_dungeon(hp.x, hp.z, hp.y):
		return true
	if not _selo_achado:
		_achar_selo()
	return _selo_xz.distance_to(Vector2(hp.x, hp.z)) < SELO_PERTO + (SELO_FOLGA if ativa else 0.0)

# a tela de entrada (mundo_dungeon.gd) espera isto: o labirinto perto do herói já montado
# FPS parte 40 (14/12): e a lista de pedaços feita com o herói ali (_lista_aqui). A lista é refeita a cada 0,3 s
# (_escolher). Logo depois do passe o herói aparece no salão 1, longe do selo, mas a lista ainda é a do selo, com a fila
# vazia: se o quadro depois do selo demorava (o de esconder o mundo de cima), a tela clareava antes de a lista andar e o
# salão 1 ia aparecendo pedaço por pedaço (teste da dungeon no PC: tela clara em 0,8 s com 104 pedaços na fila)
func pronto() -> bool:
	return ativa and _fila.is_empty() and not _pedacos.is_empty() and _lista_aqui()

var _hp_lista := Vector3(INF, INF, INF) # onde o herói estava na última _escolher
func _lista_aqui() -> bool:
	var hp: Vector3 = m.heroi.position
	return Vector2(hp.x - _hp_lista.x, hp.z - _hp_lista.z).length() < PEDACO * float(D.passo) * 0.5

func _escolher(hp: Vector3) -> void:
	_hp_lista = hp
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

# o baú da sala do chefe (André 2026-12-09: "um baú lá no final da última sala, você clica e pega os drops"). Mesmo ponto
# do servidor (shared/corrida.js bauDaCorrida): meio raio para +z do centro da sala do chefe, virado para o centro
func bau_pos() -> Vector3:
	var n = D.nos[int(D.get("chefe", D.nos.size() - 1))]
	var h: Dictionary = T.no_dungeon(float(n.x), float(n.z) + float(n.r) * 0.55)
	if h.is_empty():
		h = T.no_dungeon(float(n.x), float(n.z))
		return Vector3(float(n.x), float(h.get("y", n.y)), float(n.z))
	return Vector3(float(n.x), float(h.y), float(n.z) + float(n.r) * 0.55)

func _bau() -> void:
	if not D.has("chefe"):
		return
	var cena = load("res://construcao3d/Chest_Wood.gltf")
	if cena == null:
		return
	var b: Node3D = cena.instantiate()
	b.position = bau_pos()
	b.rotation.y = PI # a frente para o centro da sala (-z)
	b.scale = Vector3.ONE * 1.8
	m.pintar(b, false) # o mesmo jeito do baú da casa
	add_child(b)
	_extras.append(b)

func _criar_luzes() -> void:
	# fogueira da corrida (shared/corrida.js): quem cai volta nela. A do cenário (fogueira.glb) com a chama que mexe
	_bau()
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
	_tochas_e_lava()
	# cachos de cristal aceso nas beiradas dos salões (como na caverna antiga): brilham sozinhos, sem luz a mais
	# (no Coração de Cristal os cristais são fontes de luz de verdade: _tochas_e_lava)
	if not _cristal:
		_cristais_salas()
	if str(D.id) in RIOS_DG:
		_rios_lava()
	_poco()
	# uma tocha (luz quente) no alto de cada salão
	for n in D.nos:
		if float(n.r) <= 0.0:
			continue # beco que saiu (tipo "fora"): é rocha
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

# rios de lava (André 2026-12-14: "umas lavas correndo dentro da dungeon", Forja Afundada): em cada salão uma faixa de
# lava cruza o chão fora do meio (a luta fica no meio), seguindo a altura do chão; acaba onde o chão acaba. Só desenho:
# não machuca (o servidor não sabe dela). Uma luz laranja fraca por rio entra na conta das luzes mais perto.
var _mat_rio: ShaderMaterial
func _rios_lava() -> void:
	if _mat_rio == null:
		_mat_rio = ShaderMaterial.new()
		_mat_rio.shader = load("res://lava_rio.gdshader")
		_mat_rio.render_priority = 1
	var rng := RandomNumberGenerator.new()
	rng.seed = 5309
	for n in D.nos:
		if str(n.get("tipo", "")) in ["boca", "rampa"] or float(n.r) < 7.0:
			continue
		var r := float(n.r)
		var c := Vector2(float(n.x), float(n.z))
		var an := rng.randf() * TAU
		var dir := Vector2(cos(an), sin(an))
		var lado := Vector2(-dir.y, dir.x) * r * rng.randf_range(0.38, 0.55) * (1.0 if rng.randf() < 0.5 else -1.0)
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var ant: Array = []
		var u := 0.0
		var meio := Vector3.INF
		var s := -r
		while s <= r:
			var curva := sin(s * 0.35 + an * 3.0) * 1.2
			var q := c + lado + dir * s + Vector2(-dir.y, dir.x) * curva
			var larg := 0.65 + 0.25 * sin(s * 0.8 + an)
			var pe := q + Vector2(-dir.y, dir.x) * larg
			var pd := q - Vector2(-dir.y, dir.x) * larg
			var he: Dictionary = T.no_dungeon(pe.x, pe.y)
			var hd: Dictionary = T.no_dungeon(pd.x, pd.y)
			var ok := not he.is_empty() and not hd.is_empty() and absf(float(he.get("y", 0.0)) - float(n.y)) < 2.5 and absf(float(hd.get("y", 0.0)) - float(n.y)) < 2.5
			if ok:
				var ve := Vector3(pe.x, float(he.y) + 0.08, pe.y)
				var vd := Vector3(pd.x, float(hd.y) + 0.08, pd.y)
				if not ant.is_empty():
					_faixa_rio(st, ant[0], ant[1], ve, vd, ant[2], u)
				elif meio == Vector3.INF:
					meio = (ve + vd) * 0.5
				ant = [ve, vd, u]
			else:
				ant = []
			s += 0.6
			u += 0.6
		var malha := st.commit()
		if malha.get_surface_count() == 0:
			continue
		var mi := MeshInstance3D.new()
		mi.mesh = malha
		mi.material_override = _mat_rio
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
		_extras.append(mi)
		var lz := OmniLight3D.new()
		lz.light_color = Color(1.0, 0.45, 0.12)
		lz.light_energy = 1.3
		lz.omni_range = 7.0
		lz.shadow_enabled = false
		lz.position = Vector3(c.x + lado.x, float(n.y) + 1.0, c.y + lado.y)
		lz.visible = false
		add_child(lz)
		_luzes.append({"no": lz, "p": lz.position})

func _faixa_rio(st: SurfaceTool, e0: Vector3, d0: Vector3, e1: Vector3, d1: Vector3, u0: float, u1: float) -> void:
	var uv := [Vector2(u0, 0), Vector2(u0, 1), Vector2(u1, 0), Vector2(u1, 1)]
	var v := [e0, d0, e1, d1]
	for k in [0, 2, 1, 1, 2, 3]:
		st.set_uv(uv[k])
		st.add_vertex(v[k])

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
	var lzp := []
	for p in poly:
		lzp.append(_luz_p(p))
	for t in range(1, poly.size() - 1):
		var ch := []
		var te := []
		for p in [poly[0], poly[t], poly[t + 1]]:
			var w := _pos(p[0].x, p[0].y)
			ch.append(Vector3(w.x, p[1], w.y))
			te.append(Vector3(w.x, p[2] + _ondula(w, 0.6), w.y))
		var l0: Vector2 = lzp[0]
		var l1: Vector2 = lzp[t]
		var l2: Vector2 = lzp[t + 1]
		_tri3(st, ch[0], ch[1], ch[2], Vector3.UP, Color(pedra, l0.x, l0.y), Color(pedra, l1.x, l1.y), Color(pedra, l2.x, l2.y))
		_tri3(st, te[0], te[1], te[2], Vector3.DOWN, Color(0, l0.x * 0.7, l0.y * 0.8), Color(0, l1.x * 0.7, l1.y * 0.8), Color(0, l2.x * 0.7, l2.y * 0.8))
		n += 2
	# parede: entre os 2 pontos de borda (casos com 4 bordas: pares na ordem)
	var b := 0
	while b + 1 < borda.size():
		n += _parede(st, borda[b], borda[b + 1], poly)
		b += 2
	return n

# o mesmo, com uma cor por vértice (a luz embutida)
func _tri3(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, quer: Vector3, ca: Color, cb: Color, cc: Color) -> void:
	st.set_color(ca)
	st.add_vertex(a)
	if (c - a).cross(b - a).dot(quer) < 0.0:
		st.set_color(cc)
		st.add_vertex(c)
		st.set_color(cb)
		st.add_vertex(b)
	else:
		st.set_color(cb)
		st.add_vertex(b)
		st.set_color(cc)
		st.add_vertex(c)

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
	var la := _luz_p(a)
	var lb := _luz_p(b)
	for r in linhas:
		var u0 := float(r) / linhas
		var u1 := float(r + 1) / linhas
		var pa0 := _pw(wa, nrm, a, u0)
		var pb0 := _pw(wb, nrm, b, u0)
		var pa1 := _pw(wa, nrm, a, u1)
		var pb1 := _pw(wb, nrm, b, u1)
		var dentro := Vector3(-nrm.x, 0, -nrm.y)
		# a luz da tocha é mais forte na altura dela e cai para o teto; a lava fica igual (escorre do teto ao chão)
		var fa0 := Color(0, la.x * _alt_luz(u0), la.y)
		var fb0 := Color(0, lb.x * _alt_luz(u0), lb.y)
		var fa1 := Color(0, la.x * _alt_luz(u1), la.y)
		var fb1 := Color(0, lb.x * _alt_luz(u1), lb.y)
		_tri3(st, pa0, pb0, pb1, dentro, fa0, fb0, fb1)
		_tri3(st, pa0, pb1, pa1, dentro, fa0, fb1, fa1)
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

# ---- tochas e lava (André 2026-12-07: "tá muito escuro... colocar umas tochas na parede ou lava escorrendo") ----
# _achar_fontes: só a conta (onde fica cada tocha e cada fonte de lava), uma vez; serve para a luz embutida nos
# vértices (_luz_p) e para o desenho (_tochas_e_lava, quando o herói chega perto).
func _cel_de(w: Vector2) -> Vector2i:
	return Vector2i(roundi((w.x - float(D.x0)) / float(D.passo)), roundi((w.y - float(D.z0)) / float(D.passo)))

func _balde_de(w: Vector2) -> Vector2i:
	return Vector2i(floori(w.x / BALDE), floori(w.y / BALDE))

func _achar_fontes() -> void:
	_nxm = (int(D.nx) + 1) / 2
	_luz_cel.resize(_nxm * ((int(D.nz) + 1) / 2))
	_luz_cel.fill(-1.0)
	_lava_cel.resize(_luz_cel.size())
	_lava_cel.fill(0.0)
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(str(D.id)) + 7
	var nlava: int = int(LAVA_DG.get(str(D.id), int(_cfg.get("cristais", 0))))
	# salões: tochas em volta, na parede; nas dungeons de lava, as fontes entre elas
	for n in D.nos:
		var tp := str(n.get("tipo", ""))
		if tp == "rampa" or float(n.r) < 4.0:
			continue
		var c := Vector2(float(n.x), float(n.z))
		var q := clampi(int(TAU * float(n.r) / float(_cfg.get("sala", 10.0))), 3, int(_cfg.get("sala_max", 7)))
		var a0 := rng.randf() * TAU
		var alcance := float(n.r) * 1.8 + 4.0
		for k in q:
			var an := a0 + TAU * float(k) / float(q)
			_por_fonte(0, c, Vector2(cos(an), sin(an)), alcance)
		var nl := nlava
		if tp == "chefe" and nlava > 0:
			nl += 1
		if tp == "boca":
			nl = 0
		for k in nl:
			var an := a0 + TAU * (float(k) * float(q) / float(maxi(nl, 1)) + 0.5) / float(q)
			_por_fonte(1, c, Vector2(cos(an), sin(an)), alcance)
		# Coração de Cristal: um lustre de cristal pendurado no teto do meio de cada salão (o meio dos salões grandes
		# ficava só com a luz mínima, longe das tochas da parede)
		if _cristal and tp != "boca" and float(n.r) >= 10.0:
			_lustre(n, c)
		# o Coração: uma formação grande de cristal na parede do fundo da câmara do chefe (do lado oposto à entrada)
		if _cristal and tp == "chefe":
			var dir := Vector2(1, 0)
			for e in D.arestas:
				var o = D.nos[int(e.a)] if int(e.b) == int(n.i) else (D.nos[int(e.b)] if int(e.a) == int(n.i) else null)
				if o != null:
					dir = (c - Vector2(float(o.x), float(o.z))).normalized()
			var antes := _lavas.size()
			if _por_fonte(1, c, dir, alcance) and _lavas.size() > antes:
				_lavas[antes]["grande"] = true
	# corredores: uma a cada TOCHA_PASSO m, alternando os lados (o trecho que ficava preto)
	for e in D.arestas:
		var a = D.nos[int(e.a)]
		var b = D.nos[int(e.b)]
		var pa := Vector2(float(a.x), float(a.z))
		var pb := Vector2(float(b.x), float(b.z))
		var L := pa.distance_to(pb)
		if L < 1.0:
			continue
		var u := (pb - pa) / L
		var nrm := Vector2(-u.y, u.x)
		var s: float = float(a.r) * 0.8 + _passo * 0.5
		var lado := 1.0 if rng.randf() < 0.5 else -1.0
		while s < L - float(b.r) * 0.8:
			# não deu (degrau, rocha no meio): tenta o outro lado e um pouco para a frente
			if not _por_fonte(0, pa + u * s, nrm * lado, 12.0) and not _por_fonte(0, pa + u * s, -nrm * lado, 12.0):
				_por_fonte(0, pa + u * (s + 2.0), nrm * lado, 12.0)
			# Coração de Cristal: um cristal aceso do outro lado, entre esta tocha e a próxima (uma vez sim, uma não)
			if _cristal and int(s / _passo) % 2 == 0 and s + _passo * 0.5 < L - float(b.r) * 0.8:
				_por_fonte(1, pa + u * (s + _passo * 0.5), -nrm * lado, 12.0)
			s += _passo
			lado = -lado

# lustre (Coração de Cristal): luz azul do alto do meio do salão até a parede, gravada em todos os baldes que ela alcança
func _lustre(n, c: Vector2) -> void:
	var cl := _cel_de(c)
	var v := _ch(cl.x, cl.y)
	if v == ROCHA:
		return
	var y := v / 100.0
	var topo := _te(cl.x, cl.y)
	var R := float(n.r) * 1.3 + 6.0
	var F := {"w": c, "dentro": Vector3.ZERO, "p": Vector3(c.x, minf(topo - 1.6, y + 6.0), c.y), "r": R, "teto": topo}
	_lavas.append(F)
	var b0 := _balde_de(c - Vector2(R, R))
	var b1 := _balde_de(c + Vector2(R, R))
	for bx in range(b0.x, b1.x + 1):
		for bz in range(b0.y, b1.y + 1):
			var bk := Vector2i(bx, bz)
			if not _baldes.has(bk):
				_baldes[bk] = []
			_baldes[bk].append([1, _lavas.size() - 1])

# anda de c na direção dir até a parede (rocha); degrau ou abismo no caminho = ali não é parede, desiste
func _por_fonte(tipo: int, c: Vector2, dir: Vector2, maxd: float) -> bool:
	var v := _ch(_cel_de(c).x, _cel_de(c).y)
	if v == ROCHA:
		return false
	var y0 := v / 100.0
	var ult := c
	var k := 0.0
	var achou := false
	while k < maxd:
		k += 0.25
		var q := c + dir * k
		var ce := _cel_de(q)
		var vv := _ch(ce.x, ce.y)
		if vv == ROCHA:
			achou = true
			break
		if absf(vv / 100.0 - y0) > 2.6: # degrau torto (até 2 m) passa; paredão de escalar e abismo não
			return false
		ult = q
	if not achou:
		return false
	var cl := _cel_de(ult)
	var y := _ch(cl.x, cl.y) / 100.0
	var teto := _te(cl.x, cl.y)
	if teto - y < 3.2:
		return false
	if _perto(ult, (4.0 if _cristal else 5.0) if tipo == 0 else 6.0, tipo):
		return true # já tem uma ali perto: conta como posta
	var dentro := Vector3(-dir.x, 0, -dir.y)
	# a parede estufa para dentro da rocha no meio (_pw): a tocha vai junto, senão fica solta na frente da pedra
	var u := TOCHA_ALT / (teto - y)
	var bar := sin(u * PI) * (0.6 + _ruido.get_noise_3d(ult.x * 1.3, (y + TOCHA_ALT) * 1.3, ult.y * 1.3) * 0.5)
	var borda := ult + dir * (0.25 + maxf(bar, 0.0) * 0.8)
	var F := {"w": ult, "dentro": dentro}
	if tipo == 0:
		F.base = Vector3(borda.x, y + TOCHA_ALT - 0.4, borda.y)
		F.p = F.base + dentro * 0.42 + Vector3(0, 0.62, 0)
		_tochas.append(F)
	else:
		F.p = Vector3(ult.x, y + 1.0, ult.y)
		_lavas.append(F)
	var bk := _balde_de(ult)
	if not _baldes.has(bk):
		_baldes[bk] = []
	_baldes[bk].append([tipo, (_tochas.size() if tipo == 0 else _lavas.size()) - 1])
	return true

func _perto(w: Vector2, r: float, tipo: int) -> bool:
	var bk := _balde_de(w)
	for dx in [-1, 0, 1]:
		for dz in [-1, 0, 1]:
			for f in _baldes.get(bk + Vector2i(dx, dz), []):
				if f[0] == tipo and (_tochas[f[1]] if tipo == 0 else _lavas[f[1]]).w.distance_to(w) < r:
					return true
	return false

# luz embutida de um ponto do contorno (_quadrado): x = tocha, y = lava. Ponto de borda (4 itens) usa a célula andável
var _nxm := 0
func _luz_p(p: Array) -> Vector2:
	var g: Vector2 = p[0]
	if p.size() >= 4:
		g -= (p[3] as Vector2) * 0.5
	return _luz_cel_ij(roundi(g.x), roundi(g.y))

func _luz_cel_ij(i: int, j: int) -> Vector2:
	if i < 0 or j < 0 or i >= int(D.nx) or j >= int(D.nz) or _luz_cel.is_empty():
		return Vector2.ZERO
	# a luz muda devagar: a conta vale para o quadrado de 1 m (2x2 células), 4x menos conta ao montar
	var idx := (j >> 1) * _nxm + (i >> 1)
	if _luz_cel[idx] >= 0.0:
		return Vector2(_luz_cel[idx], _lava_cel[idx])
	var lt := 0.0
	var lv := 0.0
	var v := _ch(i, j)
	if v != ROCHA:
		var w := _pos(i, j)
		var pe := Vector3(w.x, v / 100.0 + 1.0, w.y)
		var bk := _balde_de(w)
		for dx in [-1, 0, 1]:
			for dz in [-1, 0, 1]:
				for f in _baldes.get(bk + Vector2i(dx, dz), []):
					var F: Dictionary = _tochas[f[1]] if f[0] == 0 else _lavas[f[1]]
					var R: float = LUZ_R if f[0] == 0 else float(F.get("r", LAVA_R))
					var d := pe.distance_to(F.p)
					if d >= R or not _ve(w, F.w):
						continue
					if f[0] == 0:
						var k := 1.0 - d / R
						var perto := maxf(0.0, 1.0 - d / 3.0) # o clarão em volta da chama, na parede
						lt += k * k + perto * perto * 0.6
					else:
						lv = maxf(lv, 1.0 - d / R)
	_luz_cel[idx] = minf(lt, 1.0)
	_lava_cel[idx] = lv
	return Vector2(_luz_cel[idx], lv)

# rocha no meio do caminho (na grade, a cada 0,75 m) tapa a luz: não vaza de um corredor para o do lado
func _ve(a: Vector2, b: Vector2) -> bool:
	var d := a.distance_to(b)
	var n := int(d / 0.75)
	for k in range(1, n):
		var t := float(k) / float(n)
		if t * d < 0.7 or (1.0 - t) * d < 0.7:
			continue
		var q := a.lerp(b, t)
		var ce := _cel_de(q)
		if _ch(ce.x, ce.y) == ROCHA:
			return false
	return true

# a luz da tocha na parede: cheia na altura da chama, menos lá em cima
func _alt_luz(u: float) -> float:
	return lerpf(1.0, 0.45, clampf((u - 0.35) / 0.65, 0.0, 1.0))

var _mat_cabo: StandardMaterial3D
var _mat_fogo: ShaderMaterial
func _tochas_e_lava() -> void:
	if not _tochas.is_empty():
		if _mat_cabo == null:
			_mat_cabo = StandardMaterial3D.new()
			_mat_cabo.albedo_color = Color(0.3, 0.2, 0.13)
			_mat_cabo.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
			_mat_cabo.roughness = 0.9
			_mat_cabo.emission_enabled = true # a ponta do cabo é iluminada pela própria chama
			_mat_cabo.emission = Color(0.35, 0.16, 0.05)
			_mat_fogo = ShaderMaterial.new()
			_mat_fogo.shader = load("res://tocha_dungeon.gdshader")
		var cab := CylinderMesh.new()
		cab.top_radius = 0.08
		cab.bottom_radius = 0.04
		cab.height = 0.8
		cab.radial_segments = 6
		cab.rings = 1
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = cab
		mm.instance_count = _tochas.size()
		var q := QuadMesh.new()
		q.size = Vector2(0.55, 0.85)
		var mf := MultiMesh.new()
		mf.transform_format = MultiMesh.TRANSFORM_3D
		mf.mesh = q
		mf.instance_count = _tochas.size()
		for k in _tochas.size():
			var F: Dictionary = _tochas[k]
			var dn: Vector3 = F.dentro
			var ey := (Vector3.UP + dn * 0.55).normalized()
			var ex := ey.cross(dn).normalized()
			var ez := ex.cross(ey)
			mm.set_instance_transform(k, Transform3D(Basis(ex, ey, ez), F.base + dn * 0.2 + Vector3(0, 0.2, 0)))
			mf.set_instance_transform(k, Transform3D(Basis(), F.p))
			var l := OmniLight3D.new()
			l.light_color = Color(1.0, 0.6, 0.28)
			l.light_energy = 1.8
			l.omni_range = 9.0
			l.shadow_enabled = false
			l.position = F.p + dn * 1.0
			l.visible = false
			add_child(l)
			_luzes.append({"no": l, "p": l.position})
		for par in [[mm, _mat_cabo], [mf, _mat_fogo]]:
			var mi := MultiMeshInstance3D.new()
			mi.multimesh = par[0]
			mi.material_override = par[1]
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(mi)
			_extras.append(mi)
	if _cristal:
		_cristais_acesos()
	# lava: o desenho é da própria rocha (caverna.gdshader); aqui só a luz de verdade, para o herói ficar laranja perto
	# (no Coração de Cristal, a luz azul do cristal)
	for F in _lavas:
		var l := OmniLight3D.new()
		l.light_color = Color(0.4, 0.82, 1.0) if _cristal else Color(1.0, 0.38, 0.1)
		l.light_energy = (2.2 if F.get("grande", false) or F.has("teto") else 1.3) if _cristal else 1.6
		l.omni_range = (float(F.r) if F.has("teto") else 16.0 if F.get("grande", false) else 9.0) if _cristal else 10.0
		l.shadow_enabled = false
		l.position = F.p + F.dentro * 1.5 + Vector3(0, 1.0, 0)
		l.visible = false
		add_child(l)
		_luzes.append({"no": l, "p": l.position})

# os cristais do Coração (fontes do tipo 1 quando _cristal): um cacho de 4-6 pontas encostado na parede em cada fonte,
# todos num MultiMesh só (1 chamada de desenho); a formação do chefe é 2,6x maior
func _cristais_acesos() -> void:
	if _lavas.is_empty():
		return
	if _mat_cristal == null:
		_mat_cristal = StandardMaterial3D.new()
		_mat_cristal.albedo_color = Color(0.1, 0.45, 0.6)
		_mat_cristal.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		_mat_cristal.emission_enabled = true
		_mat_cristal.emission = Color("5ee6ff")
		_mat_cristal.emission_energy_multiplier = 1.5
		_mat_cristal.roughness = 0.25
	var cm := CylinderMesh.new()
	cm.top_radius = 0.0
	cm.bottom_radius = 0.2
	cm.height = 1.0
	cm.radial_segments = 6
	cm.rings = 1
	var rng := RandomNumberGenerator.new()
	rng.seed = 4711
	var lista: Array = []
	for F in _lavas:
		if F.has("teto"): # lustre: pontas penduradas do teto, viradas para baixo
			var tp: float = float(F.teto)
			var nl := rng.randi_range(6, 9)
			for i in nl:
				var alto := rng.randf_range(1.2, 2.6) if i < 3 else rng.randf_range(0.6, 1.3)
				var a2 := TAU * float(i) / float(nl) + rng.randf() * 0.5
				var lado := Vector3(cos(a2), 0, sin(a2)) * (0.0 if i == 0 else rng.randf_range(0.3, 0.9))
				var eixo := (Vector3.DOWN * 2.0 + lado).normalized()
				var ex := eixo.cross(Vector3.FORWARD).normalized()
				var ez := ex.cross(eixo)
				var g := alto * 0.9
				lista.append(Transform3D(Basis(ex * g, eixo * alto, ez * g), Vector3(F.w.x, tp + 0.3, F.w.y) + lado + eixo * alto * 0.45))
			continue
		var esc := 2.6 if F.get("grande", false) else 1.0
		var dn: Vector3 = F.dentro
		var w: Vector2 = F.w
		var h: Dictionary = T.no_dungeon(w.x, w.y)
		var y: float = float(h.get("y", F.p.y - 1.0))
		var pe := Vector3(w.x, y, w.y) - dn * 0.15 # bem no pé da parede
		var pontas := rng.randi_range(4, 6)
		for i in pontas:
			var alto := (rng.randf_range(1.5, 2.3) if i < 2 else rng.randf_range(0.6, 1.2)) * esc
			var a2 := TAU * float(i) / float(pontas) + rng.randf() * 0.6
			var lado := Vector3(cos(a2), 0, sin(a2)) * (0.0 if i == 0 else 0.22 * esc)
			# inclina para fora da parede (para o salão) e um pouco para o lado
			var eixo := (Vector3.UP * 1.6 + dn * rng.randf_range(0.3, 0.9) + lado.normalized() * 0.35).normalized()
			var ex := eixo.cross(Vector3.FORWARD if absf(eixo.z) < 0.9 else Vector3.RIGHT).normalized()
			var ez := ex.cross(eixo)
			var grossura := alto * rng.randf_range(0.8, 1.1)
			var bs := Basis(ex * grossura, eixo * alto, ez * grossura)
			lista.append(Transform3D(bs, pe + lado + eixo * alto * 0.45))
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = cm
	mm.instance_count = lista.size()
	for k in lista.size():
		mm.set_instance_transform(k, lista[k])
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = mm
	mi.material_override = _mat_cristal
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	_extras.append(mi)
