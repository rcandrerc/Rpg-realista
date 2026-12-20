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
		_trabalhar(o, dt)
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
	var achou_i := 0 # a ordem da casa na cidade: cada casa um morador de roupa diferente
	var n_casa := 0
	var md := CASA_PERTO
	var h: Vector3 = m.heroi.position
	var dentro_d: Dictionary = m.P.dados.get("cidade", {}).get("dentro", {}) if m.P != null else {}
	if _k != "" and not dentro_d.is_empty():
		var tav: Array = _tavernas()
		for p in _B.get("pecas", []):
			var base := str(p.m).trim_suffix("_velho")
			if base == "cid_governador" or not dentro_d.has(base) or dentro_d[base].has("oficio") or base == "cid_celeiro":
				continue # o lenhador, o pedreiro e o cuidador do celeiro têm o circuito deles (_escolher_oficinas)
			var e_taverna := false # a taverna tem o taverneiro, não morador
			for tv in tav:
				if absf(float(tv.x) - float(p.x)) < 0.05 and absf(float(tv.z) - float(p.z)) < 0.05:
					e_taverna = true
			if e_taverna:
				continue
			n_casa += 1
			var d := Vector2(float(p.x) - h.x, float(p.z) - h.z).length()
			if d < md:
				md = d
				achou = p
				achou_i = n_casa - 1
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
		# André 2026-12-20 ("pelo menos a aparência do personagem ser diferente"): pela ordem da casa na cidade, não pelo
		# sorteio do lugar (dava a mesma roupa em casas diferentes); seis roupas, a sétima casa volta à primeira
		var qual := achou_i % ROUPAS.size()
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
	for f in ["ferreiro", "loja", "cavalo"]:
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
# Perto do herói (até OFICINA_PERTO m, as OFICINA_MAX mais perto), cada lenhador, pedreira e celeiro pronto tem alguém
# trabalhando. O golpe de duas mãos é o mesmo do herói e dos outros jogadores (trabalho.gd passo_corpo); a ferramenta é a
# do jogo (Axe/Pickaxe Bronze). Só enfeite do app: some quando o herói se afasta.
# O trabalho é um circuito (André 2026-12-19): "a pedreira, o cara tá lá dentro quebrando o chão... colocar ele pra fora...
# umas pedras no chão, como se tivesse rústica, e ele batendo nessas pedras... batia um pouco de pedra, entrava lá dentro,
# como se arrumasse algumas coisas... um forno lá dentro"; "o lenhador... o machado está com a lâmina para cima... na frente
# da casa de lenhador tem um tronco... cortando lenha, entrava um pouco na casa, empilhava as madeiras e voltava"; "no
# celeiro... colocasse os animais... o cara trabalhando com esses bichos, levava comida para eles comerem".
const OFICIO := {"lenhador": ["pedra", "res://ferramentas3d/Axe_Bronze.gltf", 1.05], "pedreira": ["pedra", "res://ferramentas3d/Pickaxe_Bronze.gltf", 0.8], "celeiro": ["", "", 0.0], "fazenda": ["", "", 0.0]}
const OFICINA_PERTO := 28.0
const OFICINA_MAX := 3
const GOLPE_S := 1.5 # s de um golpe (sobe e desce)
const ROUPA_OFICIO := ["cabelo_m", {"veste": {"tunica": 0x5a6a3a, "faixa": 0x3a2a1e}, "tinta": {"cabelo": 0x4a3220, "roupa": 0x5a6a3a, "calca": 0x3a3026}}]
const OFICIO_VEL := 1.1 # m/s andando no circuito
const OVELHA := "res://animais3d/ovelha.glb" # Sheep do Lowpoly Animated Animals (Quaternius, CC0): ferramentas/animais/ovelha.gd
const BALDE := "res://animais3d/Bucket_Wooden_1.gltf" # o balde de madeira do Fantasy Props MegaKit (Quaternius, CC0)
# Os circuitos, no espaço do prédio (frente +z, como CIDADE.dentro): cada etapa anda pelos pontos de "ida" (o último é onde
# ele para) e faz o trabalho dela olhando para "olha": "bate" = golpes com a ferramenta (quantos em "golpes"), "parada" = fica
# s segundos (arrumando, empilhando, dando comida). "carga" = a Carga nas costas enquanto anda; "anim" = a pose parado.
# Lenhador: racha lenha no toco da frente da casa (o toco é do modelo), leva a lenha para dentro e empilha no canto do fundo.
# Pedreira: quebra pedra nas pedras do lado da frente (as pedras grandes do modelo e outras meio enterradas), leva para dentro
# e arruma no forno. Celeiro: enche o balde nos barris da porta e dá comida às ovelhas dos dois cercados, um de cada vez.
const CIRCUITO := {
	"lenhador": [
		{"ida": [[-1.0, 1.7], [-1.0, 3.05], [1.0, 3.05], [1.15, 3.6]], "olha": [0.4, 3.6], "faz": "bate", "golpes": 4},
		{"ida": [[1.0, 3.05], [-1.0, 3.05], [-1.0, 1.7], [-2.05, -0.75]], "olha": [-2.05, -1.9], "faz": "parada", "s": 3.0, "carga": "cid_madeira"},
	],
	"pedreira": [
		{"ida": [[-1.3, 0.8], [-1.3, 2.3], [-0.6, 3.55], [1.4, 3.6], [3.2, 3.1]], "olha": [3.25, 2.0], "faz": "bate", "golpes": 5},
		{"ida": [[1.4, 3.6], [-0.6, 3.55], [-1.3, 2.3], [-1.3, 0.8], [-2.35, -0.45]], "olha": [-2.35, -1.75], "faz": "parada", "s": 3.5, "carga": "cid_pedra"},
	],
	"celeiro": [
		{"ida": [[1.5, 2.25]], "olha": [2.5, 1.5], "faz": "parada", "s": 2.0, "anim": "parada_maleta"},
		{"ida": [[0.3, 1.0], [0.35, -1.6]], "olha": [2.0, -1.6], "faz": "parada", "s": 3.5, "anim": "parada_maleta", "cercado": 1},
		{"ida": [[-0.35, -1.6]], "olha": [-2.0, -1.6], "faz": "parada", "s": 3.5, "anim": "parada_maleta", "cercado": 0},
		{"ida": [[0.3, 1.0]], "olha": [0.3, 3.0], "faz": "parada", "s": 0.4},
	],
}
# o que fica no prédio enquanto ele trabalha (no espaço do prédio; y = em cima do chão, ou do piso de dentro com "dentro")
# pilha: a lenha empilhada lá dentro; pedras: as pedras meio enterradas em volta das grandes do modelo; forno: a fornalha do
# jogo (construcao.gd), acesa
const TORA := [0.4, 3.6, 0.5, 0.15, 0.2] # a tora em cima do toco do modelo [x, z, alto do toco, raio, altura]
const PILHA_LENHA := [[-2.3, -1.95, 0.0, 0.0], [-1.75, -1.95, 0.0, 0.1], [-2.05, -1.95, 0.5, -0.05]] # as Cargas de Madeira lá dentro [x, z, alto, giro]
const PEDRAS := [[3.85, 2.45, 0.22, 0.7], [2.7, 2.1, 0.18, 2.1], [3.75, 1.55, 0.15, 4.0], [2.95, 2.62, 0.09, 1.3], [2.5, 2.7, 0.07, 5.1]] # [x, z, escala, giro]
const FORNO := [-2.35, -1.75] # a fornalha (a boca para a frente, +z)
# os cercados do celeiro (as ovelhas): [x0, z0, x1, z1]; ovelhas: [cercado, x, z, giro]
const CERCADOS := [[-3.2, -3.15, -0.95, -0.25], [0.95, -3.15, 3.2, -0.25]]
const OVELHAS := [[0, -2.2, -2.3, 0.4], [0, -1.6, -1.0, 2.3], [0, -2.6, -0.9, 1.4], [1, 2.1, -2.2, -0.5], [1, 1.7, -1.0, -2.0]]
var _oficiais := {} # "x,z" da oficina -> {no, an, esq, f, du, dedos, molas, tipo, t, et, e, i, fase, resta, golpes, extras}

func _escolher_oficinas() -> void:
	_escolher_lavouras()
	_escolher_estabulos()
	var quer := {}
	var tr = m.get("trabalho")
	if _k != "" and tr is Object and tr.has_method("passo_corpo") and tr.has_method("montar_duas_outro"):
		var h: Vector3 = m.heroi.position
		var Pd: Dictionary = m.P.dados.get("cidade", {}).get("predios", {})
		var l := []
		for p in _B.get("cid", {}).get("pr", []):
			if not (p is Array) or p.size() < 4 or not OFICIO.has(str(p[0])) or (p.size() > 4 and float(p[4]) > 0.0) or (p.size() > 5 and float(p[5]) <= 0.0):
				continue
			if str(p[0]) == "fazenda" and _fazenda_parada(p): # sem semente no Baú do Clã: ninguém trabalha nela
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

func _novo_oficial(p: Array, _w: float, _d: float) -> Dictionary:
	var tipo := str(p[0])
	var O: Array = OFICIO[tipo]
	var C: Array = CIRCUITO.get(tipo, [])
	if tipo == "fazenda":
		return _novo_fazendeiro(p)
	if C.is_empty():
		return {}
	var t := Transform3D(Basis(Vector3.UP, float(int(p[3]) & 3) * PI / 2.0), Vector3(float(p[1]), 0.0, float(p[2])))
	# o chão do prédio (a peça do desenho da cidade): o piso de dentro fica piso m acima dele
	var Pd: Dictionary = m.P.dados.get("cidade", {}).get("predios", {}).get(tipo, {}) if m.P != null else {}
	var Dd: Dictionary = m.P.dados.get("cidade", {}).get("dentro", {}).get(str(Pd.get("m", "")), {}) if m.P != null else {}
	var y0: float = _piso(t.origin) - 0.5
	for pc in _B.get("pecas", []):
		if pc is Dictionary and str(pc.get("m", "")).trim_suffix("_velho") == str(Pd.get("m", "")) and absf(float(pc.x) - t.origin.x) < 0.05 and absf(float(pc.z) - t.origin.z) < 0.05:
			y0 = float(pc.get("y", y0))
	var sonda: float = y0 + float(Dd.get("piso", 0.25))
	# as etapas no mundo (os pontos de ida já girados com o prédio)
	var et := []
	for E in C:
		var ida := []
		for q in E.ida:
			ida.append(t * Vector3(float(q[0]), 0.0, float(q[1])))
		var ol: Vector3 = t * Vector3(float(E.olha[0]), 0.0, float(E.olha[1]))
		et.append({"ida": ida, "olha": ol, "faz": str(E.faz), "golpes": int(E.get("golpes", 0)), "s": float(E.get("s", 0.0)), "carga": str(E.get("carga", "")), "anim": str(E.get("anim", "parada")), "cercado": int(E.get("cercado", -1))})
	var no: Node3D = m.modelo(str(ROUPA_OFICIO[0]))
	if no == null:
		return {}
	var info: Dictionary = ROUPA_OFICIO[1]
	Aparencia.aplicar(no, {"cabelo": info.tinta.cabelo, "roupa": info.tinta.roupa, "calca": info.tinta.calca, "altura": 0.98 + float(absi(int(p[1] * 7.0)) % 7) * 0.01})
	VisualNpc.vestir(no, "", info)
	if no.get_parent() == null:
		add_child(no)
	# começa trabalhando no lugar da primeira etapa (o último ponto da ida dela)
	var aqui: Vector3 = et[0].ida[-1]
	no.position = Vector3(aqui.x, _chao(aqui.x, aqui.z, sonda), aqui.z)
	no.rotation.y = atan2(et[0].olha.x - aqui.x, et[0].olha.z - aqui.z)
	var o := {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no), "tipo": str(O[0]), "oficio": tipo, "t": float(absi(int(p[2] * 13.0)) % 10) * 0.15,
		"molas": {}, "et": et, "e": 0, "i": 0, "fase": "faz", "resta": float(et[0].s), "golpes": 0, "sonda": sonda, "extras": [], "carga": "", "pt": t, "y0": y0}
	_anim(o, str(et[0].anim))
	_montar_lugar(o, tipo, t, y0, sonda)
	# a ferramenta nas duas mãos (o mesmo jeito dos outros jogadores coletando, online.gd _coleta_outro)
	if str(O[1]) != "" and o.esq is Skeleton3D:
		var f: Node3D = m.trabalho._ferramenta(str(O[1]), float(O[2]))
		var dm: Dictionary = m.trabalho.montar_duas_outro(o.esq)
		if not dm.is_empty():
			m.soltar_arma(f)
			no.add_child(f)
			f.visible = true
			o.f = f
			o.du = dm.du
			o.dedos = dm.dedos
			# o machado de rachar lenha (André 2026-12-19: "o machado tá com a lâmina para cima em vez de para baixo"): o
			# golpe de cima para baixo é o da picareta, que gira a ferramenta para a ponta ir na frente; o fio do machado
			# ficava para trás. Meia volta em torno do cabo põe o fio para baixo, na tora
			if tipo == "lenhador" and f.get_child_count() > 0:
				(f.get_child(0) as Node3D).rotate_object_local(Vector3.UP, PI)
		elif is_instance_valid(f):
			f.queue_free()
	# o balde de comida na mão direita (o cuidador do celeiro)
	if tipo == "celeiro" and o.esq is Skeleton3D:
		var osso: int = o.esq.find_bone("J_Bip_R_Hand")
		var cena = load(BALDE)
		if osso >= 0 and cena is PackedScene:
			var ba := BoneAttachment3D.new()
			ba.bone_idx = osso
			o.esq.add_child(ba)
			var b: Node3D = cena.instantiate()
			ba.add_child(b)
			b.scale = Vector3.ONE * 0.8
			b.position = Vector3(0.0, -0.3, 0.03) # a alça na mão, o balde pendurado
			if m.has_method("pintar"):
				m.pintar(b, false)
			o.balde = ba
	return o

# o que o trabalho precisa no prédio (só enfeite do app, sem sólido): a lenha empilhada lá dentro (lenhador), as pedras
# meio enterradas e a fornalha acesa (pedreira), os cercados e as ovelhas (celeiro)
func _montar_lugar(o: Dictionary, tipo: String, t: Transform3D, y0: float, sonda: float) -> void:
	var raiz := Node3D.new()
	add_child(raiz)
	raiz.transform = t
	o.extras.append(raiz)
	o.lugar = raiz
	var no_chao := func(n: Node3D, x: float, z: float, dentro := false) -> void:
		var w: Vector3 = t * Vector3(x, 0.0, z)
		n.position = Vector3(x, _chao(w.x, w.z, sonda if dentro else y0 + 0.2) - t.origin.y, z)
	var C = m.get("construcao")
	if tipo == "lenhador":
		# a lenha empilhada lá dentro: as Cargas de Madeira do jogo (transporte.gd modelo_pack), uma em cima da outra
		if m.transporte != null and m.transporte.has_method("modelo_pack"):
			for i in PILHA_LENHA.size():
				var q: Node3D = m.transporte.modelo_pack("cid_madeira")
				raiz.add_child(q)
				no_chao.call(q, float(PILHA_LENHA[i][0]), float(PILHA_LENHA[i][1]), true)
				q.position.y += float(PILHA_LENHA[i][2])
				q.rotation.y = float(PILHA_LENHA[i][3])
		# a tora de pé em cima do toco, a que ele racha (André 2026-12-19: "tivesse tipo uma madeirinha lá pra ele bater"; o
		# machado que vinha cravado no toco saiu do modelo: ferramentas/vilas/toco_sem_machado.py): casca da tora caída do
		# cenário em volta e o corte claro em cima, como as pontas da lenha do telheiro
		var tora := Node3D.new()
		raiz.add_child(tora)
		no_chao.call(tora, TORA[0], TORA[1])
		tora.position.y += TORA[2]
		var casca := MeshInstance3D.new()
		var cil := CylinderMesh.new()
		cil.top_radius = TORA[3]
		cil.bottom_radius = TORA[3] * 1.06
		cil.height = TORA[4]
		cil.radial_segments = 12
		cil.rings = 1
		casca.mesh = cil
		var mc := StandardMaterial3D.new()
		mc.albedo_texture = load("res://cenario3d/tronco_caido_dead_tree_trunk_02_diff.jpg")
		mc.uv1_scale = Vector3(1.0, 0.3, 1.0)
		mc.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		mc.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		mc.roughness = 1.0
		casca.material_override = mc
		casca.position.y = TORA[4] / 2.0
		tora.add_child(casca)
		var corte := MeshInstance3D.new()
		var tampa := CylinderMesh.new()
		tampa.top_radius = TORA[3] * 0.96
		tampa.bottom_radius = TORA[3] * 0.96
		tampa.height = 0.01
		tampa.radial_segments = 12
		tampa.rings = 1
		corte.mesh = tampa
		var mt := StandardMaterial3D.new()
		mt.albedo_color = Color(0.86, 0.62, 0.36)
		mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		mt.roughness = 1.0
		corte.material_override = mt
		corte.position.y = TORA[4] + 0.002
		tora.add_child(corte)
		for mi in [casca, corte]:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	elif tipo == "pedreira":
		var cenas := [load("res://cenario3d/rocha1.glb"), load("res://cenario3d/rocha2.glb"), load("res://cenario3d/rocha3.glb")]
		for i in PEDRAS.size():
			var P: Array = PEDRAS[i]
			var cn = cenas[i % 3]
			if not (cn is PackedScene):
				continue
			var q: Node3D = cn.instantiate()
			raiz.add_child(q)
			q.scale = Vector3.ONE * float(P[2])
			q.rotation.y = float(P[3])
			no_chao.call(q, float(P[0]), float(P[1]))
			q.position.y -= float(P[2]) * 0.6 # meio enterrada: rústica, saindo do chão
			if m.has_method("pintar"):
				m.pintar(q, false)
		if C != null and C.get("_modelos") is Dictionary and C._modelos.has("fornalha"):
			var fo: Node3D = C._copia("fornalha")
			raiz.add_child(fo)
			no_chao.call(fo, FORNO[0], FORNO[1], true)
			var ch = fo.get_node_or_null("chama")
			if ch != null:
				ch.visible = true # trabalhando: acesa
	elif tipo == "celeiro":
		if C != null and C.get("_modelos") is Dictionary and C._modelos.has("cerca"):
			for R in CERCADOS:
				# a cerca do lado do corredor, a da frente e a do fundo (o lado de fora é a parede do celeiro)
				var corredor: float = float(R[2]) if float(R[0]) < 0.0 else float(R[0])
				var fora: float = float(R[0]) if float(R[0]) < 0.0 else float(R[2])
				_cerca(raiz, C, Vector2(corredor, float(R[1])), Vector2(corredor, float(R[3])), t, sonda)
				_cerca(raiz, C, Vector2(corredor, float(R[3])), Vector2(fora, float(R[3])), t, sonda)
				_cerca(raiz, C, Vector2(corredor, float(R[1])), Vector2(fora, float(R[1])), t, sonda)
		var ov = load(OVELHA)
		o.ovelhas = []
		if ov is PackedScene:
			for S in OVELHAS:
				var q: Node3D = ov.instantiate()
				raiz.add_child(q)
				no_chao.call(q, float(S[1]), float(S[2]), true)
				q.rotation.y = float(S[3])
				q.scale = Vector3.ONE * (0.9 + float(absi(int(S[1] * 37.0 + S[2] * 11.0)) % 5) * 0.04)
				if m.has_method("pintar"):
					m.pintar(q, false)
				var an: AnimationPlayer = q.find_child("AnimationPlayer", true, false)
				if an != null and an.has_animation("parada"):
					an.get_animation("parada").loop_mode = Animation.LOOP_LINEAR
					an.play("parada")
					an.seek(float(absi(int(S[2] * 53.0)) % 7) * 0.3, true)
					an.speed_scale = 0.8 + float(absi(int(S[1] * 19.0)) % 4) * 0.1
				o.ovelhas.append({"no": q, "cercado": int(S[0]), "ry": float(S[3]), "base": float(S[3]), "muda": 2.0 + float(o.ovelhas.size()) * 1.7})

# um lado do cercado: cercas de madeira (a da construção do terreno) de a até b, no piso de dentro do prédio
func _cerca(raiz: Node3D, C, a: Vector2, b: Vector2, t: Transform3D, sonda: float) -> void:
	const COMPRIDA := 2.0 # o comprimento de uma cerca (Prop_WoodenFence_Single em 0,97: 2 m de poste a poste)
	var L := a.distance_to(b)
	var n := maxi(1, int(round(L / 1.6))) # esticada ou encolhida para caber, sem passar do canto
	var giro := atan2(b.x - a.x, b.y - a.y) - PI / 2.0
	for i in n:
		var c := a.lerp(b, (float(i) + 0.5) / float(n))
		var q: Node3D = C._copia("cerca")
		raiz.add_child(q)
		var w: Vector3 = t * Vector3(c.x, 0.0, c.y)
		q.position = Vector3(c.x, _chao(w.x, w.z, sonda) - t.origin.y, c.y)
		q.rotation.y = giro
		q.scale = Vector3(L / float(n) / COMPRIDA, 1.0, 1.0)

# um passo do circuito: anda até o lugar da etapa e faz o trabalho dela (golpes, ou fica um tempo), depois a próxima
func _trabalhar(o: Dictionary, dt: float) -> void:
	if not is_instance_valid(o.no):
		return
	var no: Node3D = o.no
	var E: Dictionary = o.et[int(o.e)]
	# o cuidador do celeiro cumprimenta quem entra, como o morador de antes (uma vez por visita)
	if str(o.oficio) == "celeiro":
		var l: Vector3 = (o.pt as Transform3D).affine_inverse() * m.heroi.position
		var dentro: bool = absf(l.x) < 3.3 and absf(l.z) < 4.8
		if dentro and not o.get("saudou", false):
			o.saudou = true
			_dizer(no, _oi())
		elif not dentro:
			o.saudou = false
	# a ferramenta só aparece batendo (andando e lá dentro ele não carrega)
	if o.get("f") != null and is_instance_valid(o.f):
		o.f.visible = str(o.fase) == "faz" and str(E.faz) == "bate"
	for qual in ["enxada", "regador"]: # o fazendeiro: a enxada arando, o regador regando
		if o.get(qual) != null and is_instance_valid(o[qual]):
			o[qual].visible = str(o.fase) == "faz" and str(E.faz) == {"enxada": "arar", "regador": "regar"}[qual]
	if str(o.fase) == "anda":
		_mao_livre(o, dt)
		var alvo: Vector3 = E.ida[int(o.i)]
		var d := Vector2(alvo.x - no.position.x, alvo.z - no.position.z)
		if d.length() < 0.08:
			o.i = int(o.i) + 1
			if int(o.i) >= E.ida.size(): # chegou: começa o trabalho desta etapa
				o.fase = "faz"
				o.resta = float(E.s)
				o.golpes = 0
				o.t = 0.0
				o.carga = ""
				_carga(o)
				_anim(o, str(E.anim))
			return
		var v := d.normalized() * minf(OFICIO_VEL * dt, d.length())
		var x: float = no.position.x + v.x
		var z: float = no.position.z + v.y
		no.position = Vector3(x, _chao(x, z, float(o.sonda)), z)
		no.rotation.y = lerp_angle(no.rotation.y, atan2(d.x, d.y), minf(1.0, dt * 8.0))
		_anim(o, "andar", OFICIO_VEL / PASSO_ANDAR)
		return
	# fazendo: vira para onde trabalha
	var ol: Vector3 = E.olha
	no.rotation.y = lerp_angle(no.rotation.y, atan2(ol.x - no.position.x, ol.z - no.position.z), minf(1.0, dt * 6.0))
	_ovelhas(o, dt, int(E.cercado))
	if str(E.faz) == "bate":
		if o.get("f") != null and is_instance_valid(o.f) and o.get("du") != null and is_instance_valid(o.du):
			var antes := float(o.t)
			_golpe(o, dt)
			if float(o.t) < antes: # deu a volta: um golpe a mais
				o.golpes = int(o.golpes) + 1
		else:
			o.golpes = int(o.golpes) + 1
		if int(o.golpes) < int(E.golpes):
			return
	else:
		o.resta = float(o.resta) - dt
		if str(E.faz) in FAZ_FAZENDA:
			_animar_fazenda(o, str(E.faz), 1.0 - clampf(float(o.resta) / maxf(0.01, float(E.s)), 0.0, 1.0), dt)
		if float(o.resta) > 0.0:
			return
	if str(o.oficio) == "fazenda":
		_fim_etapa_fazenda(o, E)
	# a próxima etapa
	o.e = (int(o.e) + 1) % o.et.size()
	o.i = 0
	o.fase = "anda"
	var N: Dictionary = o.et[int(o.e)]
	o.carga = str(N.carga)
	_carga(o)

# andando: as mãos soltam o cabo (a animação de andar volta inteira)
func _mao_livre(o: Dictionary, dt: float) -> void:
	if o.get("du") != null and is_instance_valid(o.du):
		o.du.peso = move_toward(float(o.du.peso), 0.0, dt * 6.0)
		for d in o.get("dedos", []):
			if is_instance_valid(d):
				d.peso = o.du.peso

# as ovelhas pastando: viram devagar de vez em quando; as do cercado em que ele dá comida viram para ele
func _ovelhas(o: Dictionary, dt: float, cercado: int) -> void:
	for S in o.get("ovelhas", []):
		if not is_instance_valid(S.no):
			continue
		var q: Node3D = S.no
		S.muda = float(S.muda) - dt
		if int(S.cercado) == cercado:
			var w: Vector3 = q.global_position
			var h: Vector3 = o.no.global_position
			var lg: Vector3 = q.get_parent().global_transform.affine_inverse() * h
			S.ry = atan2(lg.x - q.position.x, lg.z - q.position.z)
		elif float(S.muda) <= 0.0:
			S.muda = 4.0 + randf() * 5.0
			S.ry = float(S.base) + randf_range(-0.7, 0.7)
		q.rotation.y = lerp_angle(q.rotation.y, float(S.ry), minf(1.0, dt * 1.2))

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
	for x in o.get("extras", []):
		if is_instance_valid(x):
			x.queue_free()
	if is_instance_valid(o.no):
		o.no.queue_free()

# ---------- a Fazenda (André 2026-12-19, plano aprovado; shared/dados.js CIDADE.fazenda) ----------
# Os 6 canteiros com o cultivo da fazenda (o que o servidor manda em cid.fz) em fases diferentes, e o fazendeiro num circuito:
# vai ao canteiro maduro e colhe (agachado), leva a colheita nas costas para a casinha e volta com a semente, ara com a enxada,
# planta (agachado) e rega com o regador; a cada canteiro feito os outros crescem um pouco. As mesmas plantas, a mesma enxada,
# o mesmo regador e os mesmos movimentos da horta do herói (construcao.gd _desenhar_planta, fazenda_plano.gd). A terra arada
# é do desenho da cidade (base_cla.gd _terra_fazenda). Sem semente no Baú do Clã a fazenda para: as plantas ficam como estão.
const LAVOURA_PERTO := 60.0 # m: as plantas da fazenda (como as da horta, construcao.gd PLANTA_LONGE)
const FAZ_FAZENDA := ["arar", "plantar", "regar", "colher"]
const FAZ_S := {"arar": 1.6, "plantar": 1.2, "regar": 1.4, "colher": 1.2} # s de cada tarefa (fazenda_plano.gd DUR)
const FASES_INICIO := [4, 3, 2, 1, 0, 0] # as fases dos 6 canteiros ao chegar (0 semente ... 4 madura; -1 = colhido)
const PORTA_FAZENDA := [[-5.15, 1.1], [-5.15, -0.5]] # onde o fazendeiro fica na porta da casinha e para onde olha
const CORREDOR_FAZENDA := 3.0 # x do corredor do meio, entre as duas colunas de canteiros
const TRAVESSA_FAZENDA := 1.5 # z da travessa que leva do corredor à casinha
var _lavouras := {} # "x,z" da fazenda -> {raiz, t, cul, fases, nos}

# a fazenda p (o prédio como vem em cid.pr) está parada sem semente? (shared/cidade.js cidadeDesenho fz: [i, cultivo, parada, n])
func _info_fazenda(p: Array) -> Array:
	var prs: Array = _B.get("cid", {}).get("pr", [])
	for f in _B.get("cid", {}).get("fz", []):
		if f is Array and f.size() >= 3 and int(f[0]) < prs.size() and prs[int(f[0])] == p:
			return f
	return []

func _fazenda_parada(p: Array) -> bool:
	var f := _info_fazenda(p)
	return not f.is_empty() and int(f[2]) == 1

func _dados_fazenda() -> Dictionary:
	return m.P.dados.get("cidade", {}).get("fazenda", {}) if m.P != null else {}

func _escolher_lavouras() -> void:
	var quer := {}
	if _k != "" and m.get("construcao") != null and m.construcao.has_method("_desenhar_planta"):
		var h: Vector3 = m.heroi.position
		for p in _B.get("cid", {}).get("pr", []):
			if not (p is Array) or p.size() < 4 or str(p[0]) != "fazenda" or (p.size() > 4 and float(p[4]) > 0.0) or (p.size() > 5 and float(p[5]) <= 0.0):
				continue
			if Vector2(float(p[1]) - h.x, float(p[2]) - h.z).length() <= LAVOURA_PERTO:
				var f := _info_fazenda(p)
				quer["%d,%d" % [int(round(float(p[1]) * 10.0)), int(round(float(p[2]) * 10.0))]] = [p, str(f[1]) if f.size() > 1 else str(_dados_fazenda().get("padrao", "milho"))]
	for k in _lavouras.keys():
		if not quer.has(k):
			if is_instance_valid(_lavouras[k].raiz):
				_lavouras[k].raiz.queue_free()
			_lavouras.erase(k)
	for k in quer:
		var p: Array = quer[k][0]
		var cul: String = quer[k][1]
		if _lavouras.has(k):
			if str(_lavouras[k].cul) != cul: # mudou o cultivo: o que está na terra continua, o novo entra a cada canteiro plantado
				_lavouras[k].cul = cul
			continue
		var t := Transform3D(Basis(Vector3.UP, float(int(p[3]) & 3) * PI / 2.0), Vector3(float(p[1]), 0.0, float(p[2])))
		var raiz := Node3D.new()
		raiz.name = "Lavoura"
		add_child(raiz)
		var L := {"raiz": raiz, "t": t, "cul": cul, "fases": FASES_INICIO.duplicate(), "culs": [], "nos": []}
		for i in _dados_fazenda().get("canteiros", []).size():
			var no := Node3D.new()
			raiz.add_child(no)
			L.nos.append(no)
			L.culs.append(cul)
		_lavouras[k] = L
		for i in L.nos.size():
			_desenhar_canteiro_fazenda(L, i)

# as 6 plantas de um canteiro (3 x 2 m: uma por metro) na fase dele
func _desenhar_canteiro_fazenda(L: Dictionary, i: int) -> void:
	var no: Node3D = L.nos[i]
	for c in no.get_children():
		c.queue_free()
	var f := int(L.fases[i])
	var R: Array = _dados_fazenda().get("canteiros", [])[i]
	if f < 0 or not m.P.dados.get("plantas", {}).has(str(L.culs[i])):
		return
	var t: Transform3D = L.t
	var x := float(R[0]) + 0.5
	while x < float(R[2]):
		var z := float(R[1]) + 0.5
		while z < float(R[3]):
			var w: Vector3 = t * Vector3(x, 0.0, z)
			var pai := Node3D.new()
			no.add_child(pai)
			pai.position = Vector3(w.x, _chao(w.x, w.z), w.z)
			m.construcao._desenhar_planta(pai, str(L.culs[i]), f)
			if pai.get_child_count() > 0:
				m.construcao._aliviar_planta(pai.get_child(pai.get_child_count() - 1), str(L.culs[i]))
			z += 1.0
		x += 1.0

# o fazendeiro: o mesmo corpo dos outros trabalhadores, a enxada e o regador da horta do herói e as duas mãos no cabo
func _novo_fazendeiro(p: Array) -> Dictionary:
	var k := "%d,%d" % [int(round(float(p[1]) * 10.0)), int(round(float(p[2]) * 10.0))]
	if not _lavouras.has(k) or m.construcao == null or m.construcao.get("plano") == null:
		return {}
	var L: Dictionary = _lavouras[k]
	var t: Transform3D = L.t
	var y0: float = _piso(t.origin) - 0.5
	for pc in _B.get("pecas", []):
		if pc is Dictionary and str(pc.get("m", "")).trim_suffix("_velho") == "cid_fazenda" and absf(float(pc.x) - t.origin.x) < 0.05 and absf(float(pc.z) - t.origin.z) < 0.05:
			y0 = float(pc.get("y", y0))
	var no: Node3D = m.modelo(str(ROUPA_OFICIO[0]))
	if no == null:
		return {}
	var info: Dictionary = ROUPA_OFICIO[1]
	Aparencia.aplicar(no, {"cabelo": info.tinta.cabelo, "roupa": info.tinta.roupa, "calca": info.tinta.calca, "altura": 0.98 + float(absi(int(p[1] * 7.0)) % 7) * 0.01})
	VisualNpc.vestir(no, "", info)
	if no.get_parent() == null:
		add_child(no)
	var o := {"no": no, "an": no.find_child("AnimationPlayer", true, false), "esq": m.esqueleto(no), "tipo": "", "oficio": "fazenda", "t": 0.0, "molas": {},
		"e": 0, "i": 0, "fase": "anda", "resta": 0.0, "golpes": 0, "sonda": y0 + 0.2, "extras": [], "carga": "", "pt": t, "y0": y0, "lav": k, "alvo": 0, "golpe_f": -1}
	o.et = _etapas_fazenda(o)
	# começa na porta da casinha
	var aqui: Vector3 = t * Vector3(float(PORTA_FAZENDA[0][0]), 0.0, float(PORTA_FAZENDA[0][1]))
	no.position = Vector3(aqui.x, _chao(aqui.x, aqui.z, float(o.sonda)), aqui.z)
	_anim(o, "parada")
	if o.esq is Skeleton3D:
		var dm: Dictionary = m.trabalho.montar_duas_outro(o.esq)
		if not dm.is_empty():
			o.du = dm.du
			o.dedos = dm.dedos
			o.du.peso = 0.0
	for qual in ["enxada", "regador"]:
		var fe: Node3D = m.construcao.plano._ferramenta(qual).duplicate()
		add_child(fe)
		fe.visible = false
		o[qual] = fe
		o.extras.append(fe)
	return o

# as etapas da volta no canteiro o.alvo (no mundo): colher (se está maduro) e levar à casinha, voltar, arar, plantar e regar
func _etapas_fazenda(o: Dictionary) -> Array:
	var L: Dictionary = _lavouras.get(str(o.lav), {})
	var R: Array = _dados_fazenda().get("canteiros", [])[int(o.alvo)]
	var t: Transform3D = o.pt
	var zc := (float(R[1]) + float(R[3])) / 2.0
	var esq := float(R[2]) <= CORREDOR_FAZENDA # a coluna da esquerda do corredor
	var lugar := Vector2((float(R[2]) + 0.45) if esq else (float(R[0]) - 0.45), zc)
	var olha := Vector2(float(R[2]) - 0.6 if esq else float(R[0]) + 0.6, zc)
	var W := func(v: Vector2) -> Vector3: return t * Vector3(v.x, 0.0, v.y)
	var porta := Vector2(float(PORTA_FAZENDA[0][0]), float(PORTA_FAZENDA[0][1]))
	var ida := [W.call(Vector2(-1.0, TRAVESSA_FAZENDA)), W.call(Vector2(CORREDOR_FAZENDA, TRAVESSA_FAZENDA)), W.call(Vector2(CORREDOR_FAZENDA, zc)), W.call(lugar)]
	if o.has("de_z"): # vem do canteiro de antes: pelo corredor, sem pisar nas plantas
		ida = [W.call(Vector2(CORREDOR_FAZENDA, float(o.de_z))), W.call(Vector2(CORREDOR_FAZENDA, zc)), W.call(lugar)]
	var volta := [W.call(Vector2(CORREDOR_FAZENDA, zc)), W.call(Vector2(CORREDOR_FAZENDA, TRAVESSA_FAZENDA)), W.call(Vector2(-1.0, TRAVESSA_FAZENDA)), W.call(porta)]
	var ol: Vector3 = W.call(olha)
	var et := []
	var nova := {"ida": [], "olha": ol, "faz": "", "golpes": 0, "s": 0.0, "carga": "", "anim": "parada", "cercado": -1}
	var ida_porta := [W.call(Vector2(-1.0, TRAVESSA_FAZENDA)), W.call(Vector2(CORREDOR_FAZENDA, TRAVESSA_FAZENDA)), W.call(Vector2(CORREDOR_FAZENDA, zc)), W.call(lugar)]
	if not L.is_empty() and int(L.fases[int(o.alvo)]) >= 4:
		et.append(nova.merged({"ida": ida, "faz": "colher", "s": FAZ_S.colher}, true))
		et.append(nova.merged({"ida": volta, "olha": W.call(Vector2(float(PORTA_FAZENDA[1][0]), float(PORTA_FAZENDA[1][1]))), "faz": "parada", "s": 2.5, "carga": "cid_comida"}, true))
		ida = ida_porta # da casinha de volta ao canteiro
	et.append(nova.merged({"ida": ida, "faz": "arar", "s": FAZ_S.arar}, true))
	et.append(nova.merged({"ida": [W.call(lugar)], "faz": "plantar", "s": FAZ_S.plantar}, true))
	et.append(nova.merged({"ida": [W.call(lugar)], "faz": "regar", "s": FAZ_S.regar}, true))
	return et

# fim de uma etapa: colheu (o canteiro fica só a terra), plantou (sementes), regou (o canteiro seguinte; os outros crescem)
func _fim_etapa_fazenda(o: Dictionary, E: Dictionary) -> void:
	var L: Dictionary = _lavouras.get(str(o.lav), {})
	if L.is_empty():
		return
	var a := int(o.alvo)
	match str(E.faz):
		"colher":
			L.fases[a] = -1
			_desenhar_canteiro_fazenda(L, a)
		"plantar":
			L.fases[a] = 0
			L.culs[a] = str(L.cul)
			_desenhar_canteiro_fazenda(L, a)
		"regar":
			for i in L.fases.size():
				if i != a and int(L.fases[i]) < 4:
					L.fases[i] = int(L.fases[i]) + 1
					_desenhar_canteiro_fazenda(L, i)
			var Ra: Array = _dados_fazenda().get("canteiros", [])[a]
			o.de_z = (float(Ra[1]) + float(Ra[3])) / 2.0
			o.alvo = (a + 1) % L.fases.size()
			o.et = _etapas_fazenda(o)
			o.e = -1 # _trabalhar soma 1: a primeira etapa do canteiro novo
	if o.get("du") != null and is_instance_valid(o.du) and str(E.faz) in FAZ_FAZENDA:
		o.golpe_f = -1

# os movimentos da horta do herói (fazenda_plano.gd _animar) no fazendeiro: f de 0 a 1 na tarefa
const ENX_PRONTO := {"ang": 40.0, "pe": Vector3(0.0, 1.0, 0.26), "ag": 0.05, "av": 0.0, "tor": 5.0, "cur": 0.25}
const ENX_ALTO := {"ang": 110.0, "pe": Vector3(0.0, 1.45, 0.22), "ag": 0.03, "av": -0.04, "tor": 8.0, "cur": -0.2}
const ENX_CHAO := {"ang": -48.0, "pe": Vector3(0.0, 0.95, 0.3), "ag": 0.16, "av": 0.06, "tor": -4.0, "cur": 1.0}
func _animar_fazenda(o: Dictionary, acao: String, f: float, dt: float) -> void:
	var du = o.get("du")
	if du == null or not is_instance_valid(du) or not du.pronto():
		return
	var h: Node3D = o.no
	var frente := Vector3(sin(h.rotation.y), 0, cos(h.rotation.y))
	var cima := Vector3.UP
	var dir: Vector3 = frente.cross(cima)
	var base: Vector3 = h.global_position
	du.peso = move_toward(float(du.peso), 1.0, dt * 6.0)
	for d in o.get("dedos", []):
		if is_instance_valid(d):
			d.peso = du.peso if acao in ["arar", "regar"] else 0.0
	var meio: Vector3 = base + frente * 0.75
	var fx = m.get("fx")
	if acao == "arar":
		var n := mini(int(f * 2.0), 1)
		var g := fmod(f * 2.0, 1.0) if f < 1.0 else 1.0
		var A: Dictionary = ENX_PRONTO
		var B: Dictionary = ENX_ALTO
		var k := 0.0
		if g < 0.45:
			k = smoothstep(0.0, 1.0, g / 0.45)
		elif g < 0.6:
			A = ENX_ALTO
			B = ENX_CHAO
			k = pow((g - 0.45) / 0.15, 2.0)
		elif g < 0.75:
			A = ENX_CHAO
			B = ENX_CHAO
		else:
			A = ENX_CHAO
			B = ENX_PRONTO
			k = smoothstep(0.0, 1.0, (g - 0.75) / 0.25)
		if g >= 0.6 and int(o.golpe_f) != n:
			o.golpe_f = n
			if fx != null:
				fx.surto(meio.x, meio.y + 0.1, meio.z, 8, "8a6a4a", "c9a27a", 2.0, 0.07)
		var ang: float = deg_to_rad(lerpf(A.ang, B.ang, k))
		var pe: Vector3 = (A.pe as Vector3).lerp(B.pe, k)
		var cabo: Vector3 = (frente * cos(ang) + cima * sin(ang)).normalized()
		var P0: Vector3 = base + dir * pe.x + cima * pe.y + frente * pe.z
		var z: Vector3 = dir.cross(cabo).normalized()
		if o.get("enxada") != null and is_instance_valid(o.enxada):
			o.enxada.global_transform = Transform3D(Basis(cabo.cross(z).normalized(), cabo, z), P0 - cabo * 0.12)
		du.mao_e = P0 + cabo * 0.02
		du.mao_d = P0 + cabo * 0.32
		du.cabo = cabo
		du.curva = lerpf(A.cur, B.cur, k)
		du.agacha = lerpf(A.ag, B.ag, k)
		du.avanco = lerpf(A.av, B.av, k)
		du.torcao = deg_to_rad(lerpf(A.tor, B.tor, k))
		return
	if acao == "regar":
		var inc := smoothstep(0.0, 0.25, f) * (1.0 - smoothstep(0.85, 1.0, f))
		var mao: Vector3 = base + cima * (0.95 - 0.1 * inc) + frente * 0.42
		du.mao_d = mao + dir * 0.09
		du.mao_e = mao - dir * 0.09
		du.cabo = (frente + cima * 0.3).normalized()
		du.curva = 0.35 + 0.25 * inc
		du.agacha = 0.06
		du.avanco = 0.03
		du.torcao = 0.0
		if o.get("regador") != null and is_instance_valid(o.regador):
			var inclina := Basis(dir.normalized(), -0.75 * inc) # bico para baixo
			o.regador.global_transform = Transform3D(inclina * Basis.looking_at(-frente, cima), mao + cima * -0.12)
		if inc > 0.6 and fx != null and int(f * 10.0) != int(o.golpe_f):
			o.golpe_f = int(f * 10.0)
			fx.surto(meio.x, meio.y + 0.45, meio.z, 4, "bfe6ff", "5aa8ff", 1.2, 0.05)
		return
	# plantar e colher: agachado, as mãos na terra, uma mão de cada vez
	var desce := smoothstep(0.0, 0.25, f) * (1.0 - smoothstep(0.85, 1.0, f))
	var bate := sin(f * TAU * 2.0)
	var chao: Vector3 = base + frente * 0.5 + cima * 0.32
	du.mao_d = chao + dir * 0.13 + cima * (0.06 * maxf(0.0, bate))
	du.mao_e = chao - dir * 0.13 + cima * (0.06 * maxf(0.0, -bate))
	du.cabo = frente
	du.curva = 1.3 * desce
	du.agacha = 0.36 * desce
	du.avanco = -0.04 * desce
	du.torcao = 0.0
	if f >= 0.5 and int(o.golpe_f) != 1:
		o.golpe_f = 1
		if fx != null:
			if acao == "plantar":
				fx.surto(meio.x, meio.y + 0.1, meio.z, 8, "8a6a4a", "c9a27a", 1.6, 0.06)
			else:
				fx.surto(meio.x, meio.y + 0.3, meio.z, 10, "8fd46a", "5fae4a", 2.0, 0.07)

# ---------- o Estábulo (André 2026-12-19; shared/dados.js CIDADE.estabulo): os cavalos parados nas baias ----------
const CAVALO_BAIA := "res://montarias3d/cavalo.glb" # o mesmo cavalo da montaria (montaria.gd DADOS.cavalo)
var _estabulos := {} # "x,z" -> [Node3D dos cavalos]
func _escolher_estabulos() -> void:
	var quer := {}
	if _k != "":
		var h: Vector3 = m.heroi.position
		for p in _B.get("cid", {}).get("pr", []):
			if not (p is Array) or p.size() < 4 or str(p[0]) != "estabulo" or (p.size() > 4 and float(p[4]) > 0.0) or (p.size() > 5 and float(p[5]) <= 0.0):
				continue
			if Vector2(float(p[1]) - h.x, float(p[2]) - h.z).length() <= LAVOURA_PERTO:
				quer["%d,%d" % [int(round(float(p[1]) * 10.0)), int(round(float(p[2]) * 10.0))]] = p
	for k in _estabulos.keys():
		if not quer.has(k):
			for c in _estabulos[k]:
				if is_instance_valid(c):
					c.queue_free()
			_estabulos.erase(k)
	var cena = null
	for k in quer:
		if _estabulos.has(k):
			continue
		if cena == null:
			cena = load(CAVALO_BAIA)
		if not (cena is PackedScene):
			return
		var p: Array = quer[k]
		var t := Transform3D(Basis(Vector3.UP, float(int(p[3]) & 3) * PI / 2.0), Vector3(float(p[1]), 0.0, float(p[2])))
		var y0: float = _piso(t.origin) - 0.5
		for pc in _B.get("pecas", []):
			if pc is Dictionary and str(pc.get("m", "")).trim_suffix("_velho") == "cid_estabulo" and absf(float(pc.x) - t.origin.x) < 0.05 and absf(float(pc.z) - t.origin.z) < 0.05:
				y0 = float(pc.get("y", y0))
		var l := []
		var baias: Array = m.P.dados.get("cidade", {}).get("estabulo", {}).get("baias", [])
		for i in baias.size():
			var c: Node3D = cena.instantiate()
			add_child(c)
			c.transform = t * Transform3D(Basis(Vector3.UP, 0.12 * float(i - 1)), Vector3(float(baias[i][0]), 0.0, float(baias[i][1])))
			c.position.y = y0 + 0.1
			if m.has_method("pintar"):
				m.pintar(c, false)
			var an: AnimationPlayer = c.find_child("AnimationPlayer", true, false)
			if an != null and an.has_animation("parada"):
				an.get_animation("parada").loop_mode = Animation.LOOP_LINEAR
				an.play("parada")
				an.seek(float(i) * 0.7, true)
				an.speed_scale = 0.85 + float(i) * 0.08
			l.append(c)
		_estabulos[k] = l
