extends Node
# Cidade viva, parte 1 (André 2026-12-18: "eu tô perto lá do plantio, aparece um maluquinho trabalhando... madeireiro
# carregando madeira... não quero uma cidade de mentira... ver uma cidade fantasma, aí eu desisto do projeto").
# Moradores animados na rua da cidade mais perto do herói, qualquer cidade (a dele, a de outro jogador, a de um bot):
# - só com o herói a menos de PERTO m do centro (somem depois de SAI m) e fora de dungeon;
# - no máximo MAX corpos; quantos aparecem segue os moradores da cidade (um a cada POR_CORPO);
# - quem trabalha numa oficina pronta (Lenhador, Pedreira, Pescador) leva a Carga dela nas costas da porta da oficina
#   até a porta da Casa do Governador (o armazém) e volta de mãos vazias; o resto vai de uma casa até o poço, a praça,
#   a taverna ou a Casa do Governador, fica um pouco e volta.
# Só enfeite do app (o servidor não sabe deles; não falam nem bloqueiam ninguém). Os corpos são os dos NPCs das vilas
# (mesmo modelo e a mesma roupa de ofício: o app já aquece esses na entrada, então montar um custa pouco) e ficam
# guardados escondidos para a próxima cidade, nunca apagados e refeitos. Um corpo novo por vez (CRIA_S), para não
# dar tranco. Andam pela grade da cidade (_rota), desviando dos prédios.
const PERTO := 75.0
const SAI := 95.0
const MAX := 6
const POR_CORPO := 4 # moradores por corpo na rua
const CRIA_S := 0.6 # s entre um corpo novo e outro
const OLHA_S := 1.0 # s entre uma olhada nas cidades e outra
const VEL := 1.25 # m/s
const PASSO_ANDAR := 1.9 # m/s que a animação "andar" anda (online.gd PASSO_HUMANO)
const PORTA_GOV := 8.0 # m na frente (+z) do centro: o pé da escada da Casa do Governador
const GOV_LADO := 3.0 # m para o lado (+x) do Baú do Clã (que fica bem na frente da escada)
const PASSEIO := 0.55 # dos pontos de passeio até o centro, x o raio da cidade
const PASSEIO_N := 5
const OFICINA := {"lenhador": "cid_madeira", "pedreira": "cid_pedra", "pescador": "cid_comida"}
const LAZER := ["poco", "praca", "taverna", "capela"]
# as roupas dos NPCs das vilas (shared/dados.js m_lenha, m_peixe, m_horta, comerciante): mesmo corte, outras cores
const ROUPAS := [
	["cabelo_m", {"veste": {"tunica": 0x6b4a2e, "faixa": 0x3a2616}, "tinta": {"cabelo": 0x5a3a22, "roupa": 0x6b4a2e, "calca": 0x3a3028}}],
	["vivi", {"veste": {"tunica": 0x5f8f3a, "saia": 0x5f8f3a, "ate": "canela", "faixa": 0xe8742a}, "tinta": {"cabelo": 0x6a4a2a, "roupa": 0x6f9a44, "calca": 0x4a3c2c}}],
	["cabelo_m", {"veste": {"tunica": 0x3a5a7a, "faixa": 0xd9d2c6}, "tinta": {"cabelo": 0x2a2018, "roupa": 0x3a5a7a, "calca": 0x2f4a6a}}],
	["vivi", {"roupa": "peitoral0,botas0", "veste": {"tunica": 0xc47a3a, "corpete": 0xa9622c, "saia": 0x6b4a2e, "ate": "joelho", "avental": 0xe8dfc8}, "tinta": {"cabelo": 0x5a1e24, "roupa": 0xa0563c, "calca": 0x3c3a52}}],
	["cabelo_m", {"veste": {"tunica": 0x8a6a3a, "faixa": 0x4a3020}, "tinta": {"cabelo": 0x8a6a4a, "roupa": 0x8a6a3a, "calca": 0x3a3028}}],
	["vivi", {"veste": {"tunica": 0x7a4a6a, "saia": 0x5a3a4a, "ate": "canela", "faixa": 0xd9c9a0}, "tinta": {"cabelo": 0x2a1a12, "roupa": 0x7a4a6a, "calca": 0x3a2a30}}],
]

const Aparencia = preload("res://aparencia.gd")
const VisualNpc = preload("res://visual_npc.gd")
const Idioma = preload("res://idioma.gd")

var m # main.gd
var _k := "" # a cidade viva agora (chave da base), "" nenhuma
var _B: Dictionary = {}
var _gente: Array = [] # {no, an, esq, id, rota: Array[Vector3], i, espera, carga, volta, papel}
var _guardados: Array = [] # corpos escondidos para a próxima vez: [no, i da roupa]
var _olha := 0.0
var _cria := 0.0
var _papeis: Array = [] # o que cada corpo faz nesta cidade: [tipo ("oficina"/"lazer"), de, para, carga]

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	if m.get("hud") != null and m.hud.has_method("_botao"): # perto de um banco da praça ou de uma mesa da taverna: Sentar
		m.hud._botao("sentar", Vector2(685, 330), 30, "sentar", m.hud.COR_TROCA)
		m.hud.botoes[-1].oculto = true

func _process(dt: float) -> void:
	if m.heroi == null:
		return
	_olha -= dt
	if _olha <= 0.0:
		_olha = OLHA_S
		_escolher_cidade()
	_olha_casa -= dt
	if _olha_casa <= 0.0:
		_olha_casa = 0.3
		_morador_da_casa()
		_por_taverneiro()
		_por_oficios()
		_botao_sentar()
		_escolher_oficinas()
	for o in _oficiais.values():
		_golpe(o, dt)
	_andar_celeiro(dt)
	_andar_taverneiro(dt)
	if _k == "":
		return
	_cria -= dt
	if _gente.size() < _papeis.size() and _cria <= 0.0:
		_cria = CRIA_S
		_novo(_gente.size())
	for g in _gente:
		_passo(g, dt)

# a cidade mais perto do herói (centro a menos de PERTO m; a de agora segue até SAI m)
func _escolher_cidade() -> void:
	var h: Vector3 = m.heroi.position
	var dentro_dg: bool = m.mundo_dg != null and m.mundo_dg.ativo
	var melhor: Dictionary = {}
	var md := INF
	if not dentro_dg and m.base_cla != null:
		for B in m.base_cla.bases:
			if not (B is Dictionary) or not (B.get("cid") is Dictionary):
				continue
			var d := Vector2(float(B.x) - h.x, float(B.z) - h.z).length()
			var lim: float = SAI if str(B.get("k", "")) == _k else PERTO
			if d < lim and d < md:
				md = d
				melhor = B
	var k := str(melhor.get("k", "")) if not melhor.is_empty() else ""
	var papeis := _papeis_de(melhor) if k != "" else []
	_por_intendente(melhor if k != "" else {})
	# a grade de andar muda com os prédios e com as ruas pintadas (só quando mudam; o caminho guardado vai junto)
	var sig := hash([melhor.cid.get("pr", []), melhor.cid.get("chao", []), melhor.cid.get("pin", [])]) if k != "" else 0
	if k == _k and papeis == _papeis:
		_B = melhor
		if k != "" and sig != _sig:
			_sig = sig
			_fazer_grade(melhor)
		return
	_sig = sig
	# outra cidade (ou a mesma com outro povo/prédios): guarda quem sobrou e recomeça os papéis
	if k != _k:
		while not _gente.is_empty():
			_guardar(_gente.pop_back())
	_k = k
	_B = melhor
	_papeis = papeis
	_grade = null
	if k != "":
		_fazer_grade(melhor)
	while _gente.size() > _papeis.size():
		_guardar(_gente.pop_back())
	for i in _gente.size(): # quem já está na rua segue com o papel novo dele na próxima volta
		_gente[i].papel = i

# os papéis desta cidade: um por corpo, oficinas prontas primeiro (cada oficina pronta pode ter um), o resto de lazer
func _papeis_de(B: Dictionary) -> Array:
	var ci: Dictionary = B.cid
	var mor := int(ci.get("mor", 0))
	var n := clampi(int(ceil(float(mor) / POR_CORPO)), 0, MAX)
	if n == 0 or B.get("cid", {}).get("gov") is Dictionary: # Casa do Governador em obra: ainda não tem armazém
		return []
	# o ponto da Casa do Governador: o pé da escada, do lado do Baú do Clã (André 2026-12-19: "os npcs estão todos presos
	# ali em frente ao baú": todos paravam no meio da escada, um em cima do baú)
	var gov := Vector3(float(B.x) + GOV_LADO, 0.0, float(B.z) + PORTA_GOV)
	# o Armazém (André 2026-12-19: "os NPC que estão carregando, em vez de ir pro baú, vão pra esse armazém"): a Carga vai até a porta dele
	var arm := gov
	for pa in ci.get("pr", []):
		if pa is Array and pa.size() >= 6 and str(pa[0]) == "armazem" and float(pa[4]) <= 0.0:
			arm = _porta(pa)
	var of := []
	var casas := []
	var lazer := []
	for p in ci.get("pr", []):
		if not (p is Array) or p.size() < 6 or float(p[4]) > 0.0 or int(p[5]) <= 0: # em obra ou ruína: ninguém lá
			continue
		var t := str(p[0])
		var porta := _porta(p)
		if OFICINA.has(t):
			of.append(["oficina", porta, arm, OFICINA[t]])
		elif t.begins_with("casa"):
			casas.append(porta)
		elif t in LAZER:
			lazer.append(porta)
	# cidade nova (só a Casa do Governador, ou pouco lazer): passeiam pela terra da cidade, nunca todos no mesmo lugar
	if lazer.size() < 2:
		var raio := float(ci.get("raio", 30)) * PASSEIO
		for a in PASSEIO_N:
			var an := (float(a) + 0.5) * TAU / float(PASSEIO_N) + float(absi(str(B.get("k", "")).hash()) % 100) * 0.01
			lazer.append(Vector3(float(B.x) + sin(an) * raio, 0.0, float(B.z) + cos(an) * raio))
		lazer.append(gov)
	var r := []
	for o in of:
		if r.size() < n:
			r.append(o)
	var i := 0
	while r.size() < n:
		var de: Vector3 = casas[i % casas.size()] if not casas.is_empty() else gov
		r.append(["lazer", de, lazer[i % lazer.size()], ""])
		i += 1
	return r

# a porta do prédio p ([t, x, z, r, obra, vida]): na frente (+z do modelo, girado r x 90°), um passo para fora
func _porta(p: Array) -> Vector3:
	var Pd: Dictionary = m.P.dados.get("cidade", {}).get("predios", {}).get(str(p[0]), {})
	var fundo := float(Pd.get("d", 4.0)) / 2.0 + 1.8
	var ry := float(int(p[3]) & 3) * PI / 2.0
	return Vector3(float(p[1]) + sin(ry) * fundo, 0.0, float(p[2]) + cos(ry) * fundo)

# a grade de andar da cidade (AStarGrid2D, do Godot: o caminho sai em C++, sem tranco): quadrados de GRADE m; os
# prédios prontos e em obra, a Casa do Governador e a forja (com FOLGA m em volta) são parede. Feita quando a cidade
# ou os prédios mudam
const GRADE := 1.0
const FOLGA := 0.3
var _grade: AStarGrid2D = null
var _g0 := Vector2.ZERO
var sem_caminho := 0 # para os testes: rotas que não acharam caminho
# as ruas pintadas (André 2026-12-19: "os NPCs andarem pelas ruas que eu pinto... recalcular no máximo de hora em hora,
# não quero que sobrecarregue"): fora da rua o passo custa FORA_RUA vezes mais, então o caminho prefere a rua quando ela
# existe; sem rua pintada, tudo igual a antes. O caminho de um ponto a outro fica guardado por ROTA_VALE ms (a grade
# nova, quando a cidade muda, limpa tudo)
const FORA_RUA := 3.0
const ROTA_VALE := 3600000
const ROTAS_MAX := 300
var _rotas: Dictionary = {}
var ruas := 0 # para os testes: células de rua na grade
var _sig := 0

func _fazer_grade(B: Dictionary) -> void:
	var ci: Dictionary = B.cid
	var raio := float(ci.get("raio", 30)) + 8.0
	var n := int(ceil(raio * 2.0 / GRADE))
	_g0 = Vector2(float(B.x) - raio, float(B.z) - raio)
	_grade = AStarGrid2D.new()
	_grade.region = Rect2i(0, 0, n, n)
	_grade.cell_size = Vector2(GRADE, GRADE)
	_grade.offset = _g0 + Vector2(GRADE, GRADE) * 0.5
	_grade.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	_grade.update()
	var G: Dictionary = m.P.dados.get("cidade", {}).get("governador", {})
	# a casa (14,5 x 13 m no centro; shared/vilas.js cid_governador lw/ld) até antes da escada da frente; o resto do
	# "centro" (G.centro, onde não se constrói) é quintal e varanda, onde dá para andar
	_parede(float(B.x) - 7.25, float(B.z) - 6.5, float(B.x) + 7.25, float(B.z) + 5.0)
	# o Baú do Clã e a Mesa do Clã, na frente da casa (ninguém passa por cima)
	var bau: Array = G.get("bau", [0, 8.2])
	_parede(float(B.x) + float(bau[0]) - 0.7, float(B.z) + float(bau[1]) - 0.45, float(B.x) + float(bau[0]) + 0.7, float(B.z) + float(bau[1]) + 0.45)
	var me: Array = G.get("mesa", [-5.2, 10.6])
	if not m.P.dados.get("cidade", {}).get("mesaNaTaverna", false): # a Mesa do Clã foi para a Taverna (André 2026-12-19)
		_parede(float(B.x) + float(me[0]) - 2.7, float(B.z) + float(me[1]) - 1.4, float(B.x) + float(me[0]) + 2.7, float(B.z) + float(me[1]) + 1.4)
	var f: Array = G.get("forja", [-11.8, -1])
	_parede(float(B.x) + float(f[0]) - 1.5, float(B.z) + float(f[1]) - 1.5, float(B.x) + float(f[0]) + 1.5, float(B.z) + float(f[1]) + 1.5)
	_rotas.clear()
	_pintar_ruas(B)
	var Pd: Dictionary = m.P.dados.get("cidade", {}).get("predios", {})
	for p in ci.get("pr", []):
		if not (p is Array) or p.size() < 4:
			continue
		var T: Dictionary = Pd.get(str(p[0]), {})
		var w := float(T.get("w", 4.0)) / 2.0
		var d := float(T.get("d", 4.0)) / 2.0
		if int(p[3]) & 1:
			var t := w
			w = d
			d = t
		_parede(float(p[1]) - w, float(p[2]) - d, float(p[1]) + w, float(p[2]) + d)

func _pintar_ruas(B: Dictionary) -> void:
	ruas = 0
	var ci: Dictionary = B.cid
	var ch: Array = ci.get("chao", [])
	var pin: Array = ci.get("pin", [])
	if ch.is_empty() and pin.is_empty():
		return
	var G: Dictionary = m.P.dados.get("cidade", {}).get("chao", {})
	var g := float(G.get("grade", 2.0))
	var P: Dictionary = G.get("pincel", {})
	var gp := float(P.get("grade", 1.0))
	var rp := float(P.get("r", 1.4))
	var grama := (P.get("tipos", []) as Array).find("grama") # grama pintada não é rua
	_grade.fill_weight_scale_region(_grade.region, FORA_RUA)
	var rua := func(x0: float, z0: float, x1: float, z1: float, cx: float, cz: float, r: float) -> void:
		var a := _cel(Vector2(x0, z0))
		var b := _cel(Vector2(x1, z1))
		for i in range(a.x, b.x + 1):
			for j in range(a.y, b.y + 1):
				var c := Vector2i(i, j)
				if not _grade.is_in_boundsv(c):
					continue
				if r > 0.0 and (_g0 + (Vector2(c) + Vector2(0.5, 0.5)) * GRADE).distance_to(Vector2(cx, cz)) > r:
					continue
				if _grade.get_point_weight_scale(c) > 1.0:
					_grade.set_point_weight_scale(c, 1.0)
					ruas += 1
	for k in range(0, ch.size() - 2, 3):
		if int(ch[k + 2]) <= 0:
			continue
		var x := float(B.x) + float(ch[k]) * g
		var z := float(B.z) + float(ch[k + 1]) * g
		rua.call(x - g / 2.0 + 0.01, z - g / 2.0 + 0.01, x + g / 2.0 - 0.01, z + g / 2.0 - 0.01, x, z, 0.0)
	for k in range(0, pin.size() - 2, 3):
		if int(pin[k + 2]) <= 0 or int(pin[k + 2]) == grama:
			continue
		var x := float(B.x) + float(pin[k]) * gp
		var z := float(B.z) + float(pin[k + 1]) * gp
		rua.call(x - rp, z - rp, x + rp, z + rp, x, z, rp)

func _parede(x0: float, z0: float, x1: float, z1: float) -> void:
	var a := _cel(Vector2(x0 - FOLGA, z0 - FOLGA))
	var b := _cel(Vector2(x1 + FOLGA, z1 + FOLGA))
	for i in range(a.x, b.x + 1):
		for j in range(a.y, b.y + 1):
			if _grade.is_in_boundsv(Vector2i(i, j)):
				_grade.set_point_solid(Vector2i(i, j), true)

func _cel(p: Vector2) -> Vector2i:
	return Vector2i(int(floor((p.x - _g0.x) / GRADE)), int(floor((p.y - _g0.y) / GRADE)))

# a célula livre mais perto (a porta fica a 1 m da parede: com a folga, pode cair numa célula de parede)
func _livre(c: Vector2i) -> Vector2i:
	if not _grade.is_in_boundsv(c) or not _grade.is_point_solid(c):
		return c
	for r in range(1, 7):
		for i in range(-r, r + 1):
			for j in range(-r, r + 1):
				var q := c + Vector2i(i, j)
				if _grade.is_in_boundsv(q) and not _grade.is_point_solid(q):
					return q
	return c

func _fora_da_parede(p: Vector3) -> Vector3:
	var c := _cel(Vector2(p.x, p.z))
	if not _grade.is_in_boundsv(c) or not _grade.is_point_solid(c):
		return p
	var q: Vector2 = _g0 + (Vector2(_livre(c)) + Vector2(0.5, 0.5)) * GRADE
	return Vector3(q.x, 0.0, q.y)

# caminho de a até b pela grade, desviando dos prédios; sem caminho, reto
func _rota(a: Vector3, b: Vector3) -> Array:
	if _grade != null: # porta colada em outro prédio (a folga cobre ela): começa e termina na célula livre mais perto
		a = _fora_da_parede(a)
		b = _fora_da_parede(b)
	var r: Array = [a]
	if _grade != null:
		var ca := _livre(_cel(Vector2(a.x, a.z)))
		var cb := _livre(_cel(Vector2(b.x, b.z)))
		if _grade.is_in_boundsv(ca) and _grade.is_in_boundsv(cb):
			var pts: PackedVector2Array = _caminho(ca, cb)
			# só os cantos (onde o rumo muda): menos pontos, o mesmo caminho
			for i in pts.size():
				if i > 0 and i < pts.size() - 1 and (pts[i] - pts[i - 1]).normalized().is_equal_approx((pts[i + 1] - pts[i]).normalized()):
					continue
				r.append(Vector3(pts[i].x, 0.0, pts[i].y))
			# sem caminho até o fim (porta fechada por outros prédios: a grade devolve até o ponto mais perto): para ali,
			# nunca atravessa parede
			if pts.is_empty() or pts[pts.size() - 1].distance_to(Vector2(b.x, b.z)) > GRADE * 2.5:
				sem_caminho += 1
				return r
	r.append(b)
	return r

# o caminho guardado (no máximo de hora em hora de novo, pedido do André); a grade nova limpa tudo
func _caminho(ca: Vector2i, cb: Vector2i) -> PackedVector2Array:
	var k := Vector4i(ca.x, ca.y, cb.x, cb.y)
	var agora := Time.get_ticks_msec()
	var o = _rotas.get(k)
	if o != null and agora - int(o[0]) < ROTA_VALE:
		return o[1]
	var pts: PackedVector2Array = _grade.get_point_path(ca, cb, true)
	if _rotas.size() >= ROTAS_MAX:
		_rotas.clear()
	_rotas[k] = [agora, pts]
	return pts

func _novo(i: int) -> void:
	var qual := i % ROUPAS.size()
	var no := _corpo(qual)
	var g := {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no), "id": "viva_%d" % i,
		"papel": i, "i": 0, "espera": randf_range(0.0, 3.0), "volta": false, "rota": []}
	_comecar_volta(g)
	# nasce já no meio do caminho (ninguém sai do nada na frente do herói: o caminho começa numa porta)
	var de: Vector3 = g.rota[0]
	no.position = Vector3(de.x, _chao(de.x, de.z, _piso(de)), de.z) # o chão nivelado da cidade (nunca o telhado)
	_gente.append(g)

# um corpo com a roupa qual: um dos guardados (escondidos) ou um novo
func _corpo(qual: int) -> Node3D:
	var no: Node3D = null
	for j in _guardados.size():
		if int(_guardados[j][1]) == qual and is_instance_valid(_guardados[j][0]):
			no = _guardados[j][0]
			_guardados.remove_at(j)
			break
	if no == null:
		var R: Array = ROUPAS[qual]
		no = m.modelo(str(R[0]))
		var info: Dictionary = R[1]
		var t: Dictionary = info.tinta
		Aparencia.aplicar(no, {"cabelo": t.cabelo, "roupa": t.roupa, "calca": t.calca, "altura": 1.0})
		VisualNpc.vestir(no, "", info)
		no.set_meta("roupa_viva", qual)
	no.visible = true
	no.process_mode = Node.PROCESS_MODE_INHERIT
	return no

# uma ida (da porta de partida até o destino) ou uma volta
func _comecar_volta(g: Dictionary) -> void:
	if int(g.papel) >= _papeis.size():
		return
	var P: Array = _papeis[int(g.papel)]
	var a: Vector3 = P[1]
	var b: Vector3 = P[2]
	# cada um para num lugar um pouco diferente na porta (ninguém em cima do outro)
	var j := Vector3(randf_range(-1.4, 1.4), 0.0, randf_range(-1.4, 1.4))
	# começa de onde ele está (parou antes da porta quando não havia caminho até ela: nunca atravessa parede)
	var ini: Vector3 = g.no.position if g.get("andou", false) else (b if g.volta else a)
	g.andou = true
	g.rota = _rota(ini, a) if g.volta else _rota(ini, b + j)
	g.i = 1
	g.carga = str(P[3]) if (str(P[0]) == "oficina" and not g.volta) else ""

func _guardar(g: Dictionary) -> void:
	var no: Node3D = g.no
	g.carga = ""
	_carga(g)
	if not is_instance_valid(no):
		return
	var ps := no.find_child("SentaMorador", true, false) # o morador sentado à mesa levanta antes de ir para a gaveta
	if ps != null:
		ps.get_parent().remove_child(ps)
		ps.queue_free()
	no.visible = false
	no.process_mode = Node.PROCESS_MODE_DISABLED
	_guardados.append([no, int(no.get_meta("roupa_viva", 0))])
	while _guardados.size() > MAX:
		var v = _guardados.pop_front()
		if is_instance_valid(v[0]):
			v[0].queue_free()

# a altura de onde procurar o chão: o chão nivelado da cidade (o Baú do Clã), nunca a de agora: a altura de agora
# subia degrau por degrau pela parede da Casa do Governador (ela "sobe" 11 m) e o morador ia parar no telhado
func _piso(p: Vector3) -> float:
	if _B.get("bau") is Dictionary:
		return float(_B.bau.get("y", 0.0)) + 0.5
	return (m.terreno.altura_mundo(p.x, p.z) if m.terreno else 0.0) + 0.5

# o chão embaixo (com a altura de agora: nunca o telhado de um prédio)
# a Carga nas costas: o caixote do pack (transporte.gd modelo_pack, o mesmo do herói) preso no corpo, atrás do peito
# (o corpo olha para +z). Um por corpo, trocado só quando muda
const COSTAS := Vector3(0.0, 0.92, -0.3)
func _carga(g: Dictionary) -> void:
	var no: Node3D = g.no
	if not is_instance_valid(no):
		return
	var k := str(g.get("carga", ""))
	var cx: Node3D = no.get_node_or_null("CargaViva")
	if cx != null and str(cx.get_meta("k", "")) != k:
		cx.queue_free()
		cx.name = "CargaVelha"
		cx = null
	if k == "" or cx != null or m.transporte == null or not m.transporte.PK.has(k):
		return
	cx = m.transporte.modelo_pack(k)
	cx.name = "CargaViva"
	cx.set_meta("k", k)
	cx.scale = Vector3.ONE * 0.9
	cx.position = COSTAS
	no.add_child(cx)

func _chao(x: float, z: float, y := INF) -> float:
	return m.terreno.altura(x, z, y + 0.6 if y != INF else INF) if m.terreno else 0.0

func _passo(g: Dictionary, dt: float) -> void:
	var no: Node3D = g.no
	if not is_instance_valid(no):
		return
	_carga(g)
	if float(g.espera) > 0.0: # parado na porta (deixando a carga, tirando água do poço, conversando na praça)
		g.espera = float(g.espera) - dt
		_anim(g, "parada")
		if float(g.espera) <= 0.0:
			g.volta = not bool(g.volta)
			_comecar_volta(g)
		return
	var rota: Array = g.rota
	if int(g.i) >= rota.size():
		g.espera = randf_range(3.0, 7.0)
		return
	var alvo: Vector3 = rota[int(g.i)]
	var d := Vector2(alvo.x - no.position.x, alvo.z - no.position.z)
	var l := d.length()
	var passo := VEL * dt
	if l <= passo:
		no.position = Vector3(alvo.x, _chao(alvo.x, alvo.z, _piso(alvo)), alvo.z)
		g.i = int(g.i) + 1
		return
	var u := d / l
	var nx := no.position.x + u.x * passo
	var nz := no.position.z + u.y * passo
	no.position = Vector3(nx, _chao(nx, nz, _piso(Vector3(nx, 0, nz))), nz)
	no.rotation.y = lerp_angle(no.rotation.y, atan2(u.x, u.y), minf(1.0, dt * 6.0))
	_anim(g, "andar", VEL / PASSO_ANDAR)

func _anim(g: Dictionary, nome: String, vel := 1.0) -> void:
	var an: AnimationPlayer = g.an
	if an == null or not is_instance_valid(an) or not an.has_animation(nome):
		return
	if an.current_animation != nome:
		an.play(nome, 0.25)
	an.speed_scale = vel

# o Intendente (cidade viva parte 2): em pé atrás da mesa da Casa do Governador pronta, olhando a porta. Na cidade do
# herói é com ele que se fala (base_cla.como_npcs põe o ponto de conversa no mesmo lugar); nas outras é só gente lá dentro
const ROUPA_INTENDENTE := ["cabelo_m", {"veste": {"tunica": 0x2a3e6a, "faixa": 0xc8a84a}, "tinta": {"cabelo": 0x3a2a1e, "roupa": 0x2a3e6a, "calca": 0x2a2630}}]
var intendente: Dictionary = {} # {no, an, esq}
func _por_intendente(B: Dictionary) -> void:
	var onde = m.base_cla.intendente_em(B) if not B.is_empty() and m.base_cla is Object and m.base_cla.has_method("intendente_em") else null
	if not (onde is Vector3):
		if not intendente.is_empty() and is_instance_valid(intendente.no):
			intendente.no.visible = false
			intendente.no.process_mode = Node.PROCESS_MODE_DISABLED
		return
	if intendente.is_empty() or not is_instance_valid(intendente.no):
		var no: Node3D = m.modelo(str(ROUPA_INTENDENTE[0]))
		var info: Dictionary = ROUPA_INTENDENTE[1]
		Aparencia.aplicar(no, {"cabelo": info.tinta.cabelo, "roupa": info.tinta.roupa, "calca": info.tinta.calca, "altura": 1.02})
		VisualNpc.vestir(no, "", info)
		intendente = {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no)}
	var o: Vector3 = onde
	intendente.no.position = Vector3(o.x, _chao(o.x, o.z, o.y), o.z)
	intendente.no.rotation.y = 0.0 # a casa não gira: a porta fica em +z
	if not intendente.no.visible:
		intendente.no.visible = true
	intendente.no.process_mode = Node.PROCESS_MODE_INHERIT
	_anim(intendente, "parada")

# o morador da casa (cidade viva parte 3, André 2026-12-18: "o morador fala bom dia"): o herói chega a menos de CASA_PERTO m de
# uma casa pronta da cidade e um morador está lá dentro, em pé no fundo, olhando a porta; quando o herói entra, ele se vira
# e cumprimenta (balão de fala, como o chat Local), uma vez por visita. Um corpo só (o da casa mais perto), dos guardados
const CASA_PERTO := 9.0
const OI := {
	"dia": ["Bom dia! Entre, a casa é sua.", "Bom dia, chefe! Que bom te ver."],
	"tarde": ["Boa tarde! Entre, a casa é sua.", "Boa tarde, chefe! Que bom te ver."],
	"noite": ["Boa noite! Entre, a casa é sua.", "Boa noite, chefe! Que bom te ver."],
}
var morador: Dictionary = {} # {no, an, esq, qual}
var _casa_k := ""
var _casa: Dictionary = {} # {t: Transform3D da casa, w, d (meias medidas de dentro)}
var _saudou := false
var _olha_casa := 0.0
func _morador_da_casa() -> void:
	var achou: Dictionary = {}
	var md := CASA_PERTO
	var h: Vector3 = m.heroi.position
	var dentro_d: Dictionary = m.P.dados.get("cidade", {}).get("dentro", {}) if m.P != null else {}
	if _k != "" and not dentro_d.is_empty():
		var tav: Array = _tavernas()
		for p in _B.get("pecas", []):
			var base := str(p.m).trim_suffix("_velho")
			if base == "cid_governador" or not dentro_d.has(base) or dentro_d[base].has("oficio"):
				continue # o lenhador e o pedreiro já trabalham lá dentro (_escolher_oficinas)
			var e_taverna := false # a taverna tem o taverneiro, não morador
			for tv in tav:
				if absf(float(tv.x) - float(p.x)) < 0.05 and absf(float(tv.z) - float(p.z)) < 0.05:
					e_taverna = true
			if e_taverna:
				continue
			var d := Vector2(float(p.x) - h.x, float(p.z) - h.z).length()
			if d < md:
				md = d
				achou = p
	if achou.is_empty():
		_casa_k = ""
		if not morador.is_empty() and is_instance_valid(morador.no) and morador.no.visible:
			_guardar({"no": morador.no})
			morador = {}
		return
	var D: Dictionary = dentro_d[str(achou.m).trim_suffix("_velho")]
	var k := "%d,%d" % [int(round(float(achou.x) * 10.0)), int(round(float(achou.z) * 10.0))]
	var t := Transform3D(Basis(Vector3.UP, float(achou.ry)), Vector3(float(achou.x), float(achou.y), float(achou.z)))
	if k != _casa_k:
		_casa_k = k
		_saudou = false
		var me: Array = D.get("meio", [1.8, 1.8])
		var cx: Array = D.get("caixa", [0.0, 0.0]) # a casa fora do meio do modelo (as oficinas e o celeiro)
		_casa = {"t": t, "w": float(me[0]), "d": float(me[1]), "c": Vector3(float(cx[0]), 0.0, float(cx[1])), "y": float(achou.y) + float(D.get("piso", 0.2))}
		var qual := absi(k.hash()) % ROUPAS.size()
		if morador.is_empty() or not is_instance_valid(morador.no) or int(morador.qual) != qual:
			if not morador.is_empty() and is_instance_valid(morador.no):
				_guardar({"no": morador.no})
			var no := _corpo(qual)
			morador = {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no), "qual": qual}
		var np: Array = D.get("npc", [cx[0], -float(me[1]) * 0.45]) # no fundo, no meio (ou o lugar dele: atrás da mesa do pescador)
		var senta = D.get("senta") # a casa de morar (André 2026-12-19: "uma pessoa em pé me esperando"): sentado à mesa da sala
		if senta is Array:
			np = senta
		var q: Vector3 = t * Vector3(float(np[0]), 0.0, float(np[1]))
		morador.no.position = Vector3(q.x, _chao(q.x, q.z, float(_casa.y)), q.z)
		morador.no.rotation.y = float(achou.ry) + (float(senta[2]) if senta is Array else 0.0) # olhando a porta
		morador.carga = ""
		_carga(morador)
		_anim(morador, "parada")
		_casa.sentado = senta is Array
		if senta is Array:
			_sentar_morador(morador)
		elif morador.get("esq") is Skeleton3D and is_instance_valid(morador.esq):
			var ps = morador.esq.find_child("SentaMorador", false, false)
			if ps != null:
				morador.esq.remove_child(ps)
				ps.queue_free()
		if D.has("anda"): # o carregador do celeiro: vai e volta com a carga nas costas
			var an: Array = D.anda
			_casa.anda = [t * Vector3(float(an[0][0]), 0.0, float(an[0][1])), t * Vector3(float(an[1][0]), 0.0, float(an[1][1]))]
			_casa.i = 1
			_casa.para = 0.0
	# o herói entrou: o morador se vira para ele e cumprimenta (uma vez por visita)
	var l: Vector3 = t.affine_inverse() * h - _casa.c
	if not _saudou and absf(l.x) < float(_casa.w) and absf(l.z) < float(_casa.d) and l.y > -1.0 and l.y < 3.0:
		_saudou = true
		var no2: Node3D = morador.no
		if not _casa.get("sentado", false): # sentado à mesa ele só cumprimenta, sem levantar
			no2.rotation.y = atan2(h.x - no2.position.x, h.z - no2.position.z)
		_dizer(no2, _oi())
		if _casa.has("anda"):
			_casa.para = 2.5 # para um pouco para cumprimentar

# o morador na cadeira da sala (sentar.gd, a mesma pose do jantar do clã): o quadril no assento, os pés embaixo da mesa e
# as mãos no tampo
const Sentar = preload("res://sentar.gd")
const CADEIRA := 0.5 # altura do assento da cadeira (Chair_1 do Fantasy Props)
const TAMPO_CASA := 0.81 # o tampo da mesa da sala (Table_Large)
func _sentar_morador(g: Dictionary) -> void:
	var esq = g.get("esq")
	if not (esq is Skeleton3D) or not is_instance_valid(esq):
		return
	var pose = esq.find_child("SentaMorador", false, false)
	if pose == null:
		pose = Sentar.new()
		pose.name = "SentaMorador"
		esq.add_child(pose)
		var antes: int = esq.get_child_count() - 1 # antes das molas do cabelo e da saia (como o jantar.gd)
		for i in esq.get_child_count():
			if esq.get_child(i) is SpringBoneSimulator3D:
				antes = i
				break
		esq.move_child(pose, antes)
		pose.preparar(esq)
	var no: Node3D = g.no
	var ry: float = no.rotation.y
	var fr := Vector3(sin(ry), 0.0, cos(ry))
	var lat := Vector3(cos(ry), 0.0, -sin(ry))
	var b: Vector3 = no.position
	pose.frente_lobo = fr
	pose.lado_lobo = lat
	pose.cima_lobo = Vector3.UP
	pose.sela = b + Vector3(0, CADEIRA + 0.1, 0) - fr * 0.04
	pose.deita = 0.12
	pose.torce = 0.0
	for i in 2:
		var sx: float = 1.0 if i == 0 else -1.0
		pose.pe[i] = b + fr * 0.4 + lat * sx * 0.13 + Vector3(0, 0.07, 0)
		pose.pegada[i] = b + fr * 0.42 + lat * sx * 0.2 + Vector3(0, TAMPO_CASA + 0.05, 0)

# o carregador do celeiro: anda devagar de um ponto ao outro com a Carga nas costas na ida e de mãos vazias na volta
const CARREGA_VEL := 1.1
func _andar_celeiro(dt: float) -> void:
	if _casa.is_empty() or not _casa.has("anda") or morador.is_empty() or not is_instance_valid(morador.no):
		return
	var no: Node3D = morador.no
	if float(_casa.para) > 0.0:
		_casa.para = float(_casa.para) - dt
		_anim(morador, "parada")
		return
	var alvo: Vector3 = _casa.anda[int(_casa.i)]
	var d := Vector2(alvo.x - no.position.x, alvo.z - no.position.z)
	if d.length() < 0.15:
		_casa.i = 1 - int(_casa.i)
		_casa.para = 1.2 # pega ou larga a carga
		morador.carga = "cid_comida" if int(_casa.i) == 1 else ""
		_carga(morador)
		return
	var v := d.normalized() * minf(CARREGA_VEL * dt, d.length())
	no.position = Vector3(no.position.x + v.x, _chao(no.position.x + v.x, no.position.z + v.y, float(_casa.y)), no.position.z + v.y)
	no.rotation.y = atan2(d.x, d.y)
	_anim(morador, "andar", CARREGA_VEL / PASSO_ANDAR)

func _oi() -> String:
	var hr: float = m.dia.hora_agora() if m.get("dia") != null and m.dia.has_method("hora_agora") else 10.0
	var l: Array = OI.dia if hr >= 5.0 and hr < 12.0 else (OI.tarde if hr >= 12.0 and hr < 18.0 else OI.noite)
	return str(l[randi() % l.size()])

# o balão de fala em cima da cabeça (baloes.gd, o mesmo do chat Local)
func _dizer(no: Node3D, texto: String) -> void:
	var o = m.get("online")
	if o == null or not ("baloes" in o):
		return
	if o.baloes == null:
		o.baloes = preload("res://baloes.gd").new(m)
		o.add_child(o.baloes)
	o.baloes.falar(no, Idioma.frase(texto))

# para os testes e as fotos: quantos estão na rua e onde
func na_rua() -> Array:
	var r := []
	for g in _gente:
		r.append({"pos": g.no.position, "carga": str(g.get("carga", "")), "papel": int(g.papel)})
	return r

# ---------- a taverna e os bancos (cidade viva parte 4, André 2026-12-18) ----------
# o taverneiro: um corpo na taverna pronta mais perto do herói (na cidade viva agora), em pé no fundo, olhando a porta;
# quem fala com ele é o ponto de conversa do base_cla.como_npcs (o mesmo lugar)
const ROUPA_TAVERNEIRO := ["cabelo_m", {"veste": {"tunica": 0x7a4a24, "faixa": 0xe8dcc0}, "tinta": {"cabelo": 0x2a1a10, "roupa": 0x7a4a24, "calca": 0x3a2a1e}}]
const TAVERNA_PERTO := 30.0
var taverneiro: Dictionary = {} # {no, an, esq}
func _por_taverneiro() -> void:
	var onde = null
	var ry := 0.0
	var achou: Dictionary = {}
	if _k != "":
		var md := TAVERNA_PERTO
		for tv in _tavernas():
			var d := Vector2(float(tv.p.x) - m.heroi.position.x, float(tv.p.z) - m.heroi.position.z).length()
			if d < md:
				md = d
				onde = tv.p
				ry = float(tv.ry)
				achou = tv
	if not (onde is Vector3):
		if not taverneiro.is_empty() and is_instance_valid(taverneiro.no) and taverneiro.no.visible:
			taverneiro.no.visible = false
			taverneiro.no.process_mode = Node.PROCESS_MODE_DISABLED
		return
	if taverneiro.is_empty() or not is_instance_valid(taverneiro.no):
		var no: Node3D = m.modelo(str(ROUPA_TAVERNEIRO[0]))
		var info: Dictionary = ROUPA_TAVERNEIRO[1]
		Aparencia.aplicar(no, {"cabelo": info.tinta.cabelo, "roupa": info.tinta.roupa, "calca": info.tinta.calca, "altura": 1.04})
		VisualNpc.vestir(no, "", info)
		taverneiro = {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no)}
	var o: Vector3 = onde
	var kt := "%d,%d" % [int(round(float(achou.get("x", o.x)) * 10.0)), int(round(float(achou.get("z", o.z)) * 10.0))]
	if str(taverneiro.get("kt", "")) != kt: # outra taverna: começa no meio do balcão, olhando a porta (+z da casa)
		taverneiro.kt = kt
		taverneiro.no.position = Vector3(o.x, _chao(o.x, o.z, o.y), o.z)
		taverneiro.no.rotation.y = ry
		# os pontos em que ele trabalha atrás do balcão (shared/vilas.js interiorTaverna anda: [x, z, giro] no espaço da casa)
		var pts := []
		var an = m.P.dados.get("cidade", {}).get("predios", {}).get("taverna", {}).get("dentro", {}).get("anda", [])
		if achou.get("t") is Transform3D and an is Array:
			for a in an:
				var q: Vector3 = (achou.t as Transform3D) * Vector3(float(a[0]), 0.0, float(a[1]))
				pts.append([Vector3(q.x, _chao(q.x, q.z, o.y), q.z), ry + float(a[2])])
		taverneiro.pts = pts
		taverneiro.i = 0
		taverneiro.para = 4.0
		_anim(taverneiro, "parada")
	if not taverneiro.no.visible:
		taverneiro.no.visible = true
	taverneiro.no.process_mode = Node.PROCESS_MODE_INHERIT

# o ferreiro da Ferraria e o vendedor da Vendinha (André 2026-12-19): um corpo de cada, no prédio pronto mais perto do herói,
# no lugar do NPC (base_cla.oficios_em; quem fala com ele é o ponto de conversa do base_cla.como_npcs, no mesmo lugar)
var oficios_vivos := {} # funcao -> {no, an, esq, kt}
func _por_oficios() -> void:
	var achou := {}
	if _k != "" and m.base_cla is Object and m.base_cla.has_method("oficios_em"):
		var md := {}
		for of in m.base_cla.oficios_em(_B):
			var d := Vector2(float(of.p.x) - m.heroi.position.x, float(of.p.z) - m.heroi.position.z).length()
			if d < TAVERNA_PERTO and d < float(md.get(of.funcao, INF)):
				md[of.funcao] = d
				achou[of.funcao] = of
	for f in ["ferreiro", "loja"]:
		var o: Dictionary = oficios_vivos.get(f, {})
		if not achou.has(f):
			if not o.is_empty() and is_instance_valid(o.no) and o.no.visible:
				o.no.visible = false
				o.no.process_mode = Node.PROCESS_MODE_DISABLED
			continue
		if o.is_empty() or not is_instance_valid(o.no):
			var R: Array = m.base_cla.roupa_oficio(f)
			var no: Node3D = m.modelo(str(R[0]))
			var info: Dictionary = R[1]
			Aparencia.aplicar(no, {"cabelo": info.tinta.cabelo, "roupa": info.tinta.roupa, "calca": info.tinta.calca, "altura": 1.0})
			VisualNpc.vestir(no, "", info)
			o = {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no)}
			oficios_vivos[f] = o
		var of: Dictionary = achou[f]
		var kt := "%d,%d" % [int(round(float(of.p.x) * 10.0)), int(round(float(of.p.z) * 10.0))]
		if str(o.get("kt", "")) != kt:
			o.kt = kt
			o.no.position = of.p # no chão do prédio (a Vendinha é um sólido fechado: o chão pelo terreno cairia no telhado)
			o.no.rotation.y = float(of.ry)
			_anim(o, "parada")
		if not o.no.visible:
			o.no.visible = true
		o.no.process_mode = Node.PROCESS_MODE_INHERIT

# o taverneiro trabalha (André 2026-12-19: "a taverna tem um cara em pé"): vai e volta atrás do balcão entre o meio dele, a
# torneira dos barris e as prateleiras de garrafas, parando uns segundos em cada (virado para o que está mexendo). Com o
# herói perto do balcão ele volta para o meio, de frente para a porta, e espera: é ali que se fala com ele
const TAVERNEIRO_VEL := 0.9 # m/s
const TAVERNEIRO_ATENDE := 3.2 # m do meio do balcão em que o herói é atendido
func _andar_taverneiro(dt: float) -> void:
	if taverneiro.is_empty() or not is_instance_valid(taverneiro.no) or not taverneiro.no.visible:
		return
	var pts: Array = taverneiro.get("pts", [])
	if pts.size() < 2:
		return
	var no: Node3D = taverneiro.no
	var h: Vector3 = m.heroi.position
	var atende: bool = Vector2(h.x - (pts[0][0] as Vector3).x, h.z - (pts[0][0] as Vector3).z).length() < TAVERNEIRO_ATENDE
	if atende:
		taverneiro.i = 0
	var i: int = int(taverneiro.i)
	var P: Vector3 = pts[i][0]
	var v := Vector3(P.x - no.position.x, 0.0, P.z - no.position.z)
	var dist := v.length()
	if dist > 0.05:
		no.position += v / dist * minf(dist, TAVERNEIRO_VEL * dt)
		no.position.y = P.y
		no.rotation.y = lerp_angle(no.rotation.y, atan2(v.x, v.z), minf(1.0, dt * 8.0))
		_anim(taverneiro, "andar", TAVERNEIRO_VEL / PASSO_ANDAR)
		return
	no.rotation.y = lerp_angle(no.rotation.y, float(pts[i][1]), minf(1.0, dt * 6.0))
	_anim(taverneiro, "parada")
	if atende:
		return
	taverneiro.para = float(taverneiro.get("para", 0.0)) - dt
	if float(taverneiro.para) <= 0.0:
		taverneiro.i = (i + 1) % pts.size()
		taverneiro.para = randf_range(3.0, 6.0)

func _tavernas() -> Array:
	return m.base_cla.tavernas_em(_B) if m.base_cla is Object and m.base_cla.has_method("tavernas_em") else []

# os lugares de sentar da cidade viva agora (os mesmos do servidor, shared/cidade.js bancosCidade): os bancos e as mesas
# das tavernas (4 lugares cada, CIDADE.sentar.mesa)
func assentos() -> Array:
	var l := []
	if _k == "":
		return l
	var Sd: Dictionary = m.P.dados.get("cidade", {}).get("sentar", {})
	var tav: Array = _tavernas()
	for p in _B.get("pecas", []):
		if str(p.m) == "banco":
			l.append(Vector3(float(p.x), 0.0, float(p.z)))
		elif str(p.m) == "mesa":
			var na_taverna := false
			for tv in tav:
				if Vector2(float(tv.x) - float(p.x), float(tv.z) - float(p.z)).length() < 4.5:
					na_taverna = true
			if not na_taverna:
				continue
			var t := Transform3D(Basis(Vector3.UP, float(p.ry)), Vector3(float(p.x), 0.0, float(p.z)))
			for q in Sd.get("mesa", []):
				l.append(t * Vector3(float(q[0]), 0.0, float(q[1])))
		elif str(p.m) == "mesa_cla": # a Mesa do Clã na Taverna: os 8 lugares do jantar (jantar.gd LUGARES)
			var t2 := Transform3D(Basis(Vector3.UP, float(p.ry)), Vector3(float(p.x), 0.0, float(p.z)))
			for q: Vector2 in m.jantar.LUGARES:
				l.append(t2 * Vector3(q.x, 0.0, q.y))
	return l

func _botao_sentar() -> void:
	if m.get("hud") == null or not m.hud.has_method("mostrar_botao"):
		return
	var pode := false
	if _k != "" and m.h.morto <= 0.0 and m.on() and (m.jantar == null or not m.jantar.sentado_ok()):
		var perto := float(m.P.dados.get("cidade", {}).get("sentar", {}).get("perto", 1.6))
		var h: Vector3 = m.heroi.position
		for a in assentos():
			if Vector2(a.x - h.x, a.z - h.z).length() <= perto:
				pode = true
				break
	m.hud.mostrar_botao("sentar", pode)

# ---------- as oficinas trabalhando (cidade viva parte 5, André 2026-12-18: "NPC trabalhando") ----------
# Perto do herói (até OFICINA_PERTO m, as OFICINA_MAX mais perto), cada lenhador e pedreira pronto tem alguém trabalhando
# do lado do prédio: o lenhador racha lenha no monte de toras, o pedreiro quebra pedra. O golpe de duas mãos é o mesmo
# do herói e dos outros jogadores (trabalho.gd passo_corpo); a ferramenta e o monte são os do jogo (Axe/Pickaxe Bronze,
# cenario3d tronco_caido e rocha). Só enfeite do app: some quando o herói se afasta
const OFICIO := {"lenhador": ["pedra", "res://ferramentas3d/Axe_Bronze.gltf", 1.05, "tronco_caido"], "pedreira": ["pedra", "res://ferramentas3d/Pickaxe_Bronze.gltf", 0.8, "rocha1"]}
const OFICINA_PERTO := 28.0
const OFICINA_MAX := 3
const GOLPE_S := 1.5 # s de um golpe (sobe e desce)
const ROUPA_OFICIO := ["cabelo_m", {"veste": {"tunica": 0x5a6a3a, "faixa": 0x3a2a1e}, "tinta": {"cabelo": 0x4a3220, "roupa": 0x5a6a3a, "calca": 0x3a3026}}]
var _oficiais := {} # "x,z" da oficina -> {no, an, esq, f, du, dedos, molas, tipo, monte, t}

func _escolher_oficinas() -> void:
	var quer := {}
	var tr = m.get("trabalho")
	if _k != "" and tr is Object and tr.has_method("passo_corpo") and tr.has_method("montar_duas_outro"):
		var h: Vector3 = m.heroi.position
		var Pd: Dictionary = m.P.dados.get("cidade", {}).get("predios", {})
		var l := []
		for p in _B.get("cid", {}).get("pr", []):
			if not (p is Array) or p.size() < 4 or not OFICIO.has(str(p[0])) or (p.size() > 4 and int(p[4]) > 0) or (p.size() > 5 and float(p[5]) <= 0.0):
				continue
			var d := Vector2(float(p[1]) - h.x, float(p[2]) - h.z).length()
			if d <= OFICINA_PERTO:
				l.append([d, p])
		l.sort_custom(func(a, b): return a[0] < b[0])
		for i in mini(l.size(), OFICINA_MAX):
			var p: Array = l[i][1]
			var T: Dictionary = Pd.get(str(p[0]), {})
			quer["%d,%d" % [int(round(float(p[1]) * 10.0)), int(round(float(p[2]) * 10.0))]] = [p, float(T.get("w", 6.0)), float(T.get("d", 6.0))]
	for k in _oficiais.keys():
		if not quer.has(k):
			_tirar_oficial(_oficiais[k])
			_oficiais.erase(k)
	for k in quer:
		if not _oficiais.has(k):
			var o := _novo_oficial(quer[k][0], quer[k][1], quer[k][2])
			if not o.is_empty():
				_oficiais[k] = o

func _novo_oficial(p: Array, w: float, d: float) -> Dictionary:
	var O: Array = OFICIO[str(p[0])]
	var t := Transform3D(Basis(Vector3.UP, float(int(p[3]) & 3) * PI / 2.0), Vector3(float(p[1]), 0.0, float(p[2])))
	# num lado livre do prédio (a cidade é cheia: o primeiro lugar em que nem ele nem o monte caem em outro prédio, pela
	# grade de andar), virado para o monte; racha lenha de cima para baixo, como quem quebra pedra
	var aqui := Vector3.INF
	var ali := Vector3.INF
	# a oficina de entrar (shared/dados.js CIDADE.dentro oficio): ele trabalha lá dentro, no lugar dele
	var Dd: Dictionary = m.P.dados.get("cidade", {}).get("dentro", {}).get(str(m.P.dados.get("cidade", {}).get("predios", {}).get(str(p[0]), {}).get("m", "")), {}) if m.P != null else {}
	if Dd.has("oficio"):
		var of: Array = Dd.oficio
		aqui = t * Vector3(float(of[0]), 0.0, float(of[1]))
		ali = t * Vector3(float(of[2]), 0.0, float(of[3]))
	for c in ([] if aqui != Vector3.INF else [[w / 2.0 + 1.1, 0.9, 0.0, -1.15], [-w / 2.0 - 1.1, 0.9, 0.0, -1.15], [w / 2.0 - 0.6, d / 2.0 + 1.5, 1.05, 0.0], [-w / 2.0 + 0.6, d / 2.0 + 1.5, -1.05, 0.0], [0.6, -d / 2.0 - 1.4, 1.05, 0.0]]):
		var a: Vector3 = t * Vector3(float(c[0]), 0.0, float(c[1]))
		var b: Vector3 = t * Vector3(float(c[0]) + float(c[2]), 0.0, float(c[1]) + float(c[3]))
		if _livre_em(a) and _livre_em(b) and _plano([a, b]):
			aqui = a
			ali = b
			break
	if aqui == Vector3.INF:
		return {}
	var no: Node3D = m.modelo(str(ROUPA_OFICIO[0]))
	if no == null:
		return {}
	var info: Dictionary = ROUPA_OFICIO[1]
	Aparencia.aplicar(no, {"cabelo": info.tinta.cabelo, "roupa": info.tinta.roupa, "calca": info.tinta.calca, "altura": 0.98 + float(absi(int(p[1] * 7.0)) % 7) * 0.01})
	VisualNpc.vestir(no, "", info)
	if no.get_parent() == null:
		add_child(no)
	no.position = Vector3(aqui.x, _chao(aqui.x, aqui.z), aqui.z)
	no.rotation.y = atan2(ali.x - aqui.x, ali.z - aqui.z)
	var o := {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no), "tipo": str(O[0]), "t": float(absi(int(p[2] * 13.0)) % 10) * 0.15, "molas": {}}
	_anim(o, "parada")
	# o monte (toras ou pedras) onde ele bate
	var cena = load("res://cenario3d/%s.glb" % str(O[3]))
	if cena is PackedScene:
		var monte := Node3D.new()
		add_child(monte)
		monte.position = Vector3(ali.x, _chao(ali.x, ali.z), ali.z)
		monte.rotation.y = no.rotation.y
		for i in (3 if str(O[3]) == "tronco_caido" else 2):
			var q: Node3D = cena.instantiate()
			monte.add_child(q)
			if m.has_method("pintar"):
				m.pintar(q, false)
			if str(O[3]) == "tronco_caido": # toras de lenha cruzadas, como o monte de galhos do chão
				q.scale = Vector3.ONE * 0.2
				q.rotation.y = i * 1.1
				q.position = Vector3(0, 0.03 + 0.08 * i, 0)
			else: # uma pedra grande meio enterrada e uma lasca do lado
				q.scale = Vector3.ONE * (0.22 if i == 0 else 0.09)
				q.rotation.y = i * 2.3
				q.position = Vector3(0.0 if i == 0 else 0.45, -0.05, 0.0 if i == 0 else 0.25)
		o.monte = monte
	# a ferramenta nas duas mãos (o mesmo jeito dos outros jogadores coletando, online.gd _coleta_outro)
	if o.esq is Skeleton3D:
		var f: Node3D = m.trabalho._ferramenta(str(O[1]), float(O[2]))
		var dm: Dictionary = m.trabalho.montar_duas_outro(o.esq)
		if not dm.is_empty():
			m.soltar_arma(f)
			no.add_child(f)
			f.visible = true
			o.f = f
			o.du = dm.du
			o.dedos = dm.dedos
		elif is_instance_valid(f):
			f.queue_free()
	return o

# o ponto não cai em prédio nenhum (a grade de andar da cidade; sem grade, livre)
func _livre_em(p: Vector3) -> bool:
	if _grade == null:
		return true
	var c := _cel(Vector2(p.x, p.z))
	return _grade.is_in_boundsv(c) and not _grade.is_point_solid(c)

# o chão em volta dos pontos é plano (nada em cima: a Mesa do Clã, o Baú, uma cerca ou peça do dono subiriam o chão)
func _plano(l: Array) -> bool:
	var lo := INF
	var hi := -INF
	for p in l:
		for q in [Vector2.ZERO, Vector2(0.45, 0), Vector2(-0.45, 0), Vector2(0, 0.45), Vector2(0, -0.45)]:
			var y := _chao(p.x + q.x, p.z + q.y)
			lo = minf(lo, y)
			hi = maxf(hi, y)
	return hi - lo < 0.3

func _golpe(o: Dictionary, dt: float) -> void:
	if not is_instance_valid(o.no) or o.get("du") == null or not is_instance_valid(o.du) or o.get("f") == null or not is_instance_valid(o.f):
		return
	o.t = fmod(float(o.t) + dt, GOLPE_S + 0.5)
	var f: float = clampf(float(o.t) / GOLPE_S, 0.0, 1.0) if float(o.t) < GOLPE_S else 0.0 # um golpe e um respiro
	m.trabalho.passo_corpo(str(o.tipo), f, o.no, o.f, o.du, o.molas, o.dedos, dt)

func _tirar_oficial(o: Dictionary) -> void:
	if o.get("du") != null and is_instance_valid(o.du):
		o.du.peso = 0.0
		o.du.queue_free()
	for d in o.get("dedos", []):
		if is_instance_valid(d):
			d.queue_free()
	if o.get("f") != null and is_instance_valid(o.f):
		o.f.queue_free()
	if o.get("monte") != null and is_instance_valid(o.monte):
		o.monte.queue_free()
	if is_instance_valid(o.no):
		o.no.queue_free()
