extends RefCounted
# Leitura dos prédios da cidade para o Autopath (André 2026-12-25: "toda vez que eu tento usar o autopath dentro da minha
# cidade, trava tudo"; "não adianta decorar... detecte e faça uma leitura melhor e mais eficiente"; "se não deixar mais lento").
# O desvio antigo (rota.gd _desvio) olha trecho por trecho em volta de uma linha reta: na cidade cheia ele se perdia. Aqui a
# cidade inteira vira uma grade de CEL m, lida dos sólidos que estão no chão AGORA (nada de planta guardada), e o caminho
# sai do AStarGrid2D do Godot (feito em C++). A leitura é em pedaços por quadro (passo), quando a cidade está perto do herói;
# prédio posto, tirado ou mudado de lugar só relê os quadrados dele. Só uma cidade fica na memória.
const CEL := 0.5 # m
const BORDA := 8.0 # m além do limite da cidade que a grade cobre
const FOLGA := 0.25 # m: a porta mais estreita tem 1,0 m; para as paredes o herói é um ponto (andar.gd _vai)
const FOLGA_CARRINHO := 0.95
const BEIRA := 0.65 # m a mais em volta da parede: dá para passar, mas o caminho prefere o meio da rua
const PESO_BEIRA := 4.0
const LADRILHO := 4 # quadrados: água, borda do mapa, névoa e ladeira são olhadas de 2 em 2 m
const FIO := 24 # quadrados no máximo que o fio puxado pula de uma vez

var m # main.gd
var id := "" # a cidade lida (chave, lugar, tamanho, chão, névoa, carrinho); "" = nenhuma
var centro := Vector2.ZERO
var raio := 0.0 # o limite da cidade
var ver := 0 # muda quando alguma coisa da leitura mudou
var pronta := false
var carrinho := false
var _grade: AStarGrid2D
var _lo := Vector2.ZERO
var _n := 0
var _dur := PackedInt32Array() # quantas coisas tapam o quadrado
var _bei := PackedInt32Array() # quantas têm a beira nele
var _itens := {} # o que está lido: descrição -> tapa o caminho? (o piso não tapa)
var _fila: Array = [] # [descrição, +1 ou -1]
var _ladr := 0 # próximo ladrilho do terreno
var _ver_sol := ""
var _degrau := 0.45

func _init(principal) -> void:
	m = principal

# escolhe a cidade B (dicionário de base_cla.bases) para ler; a mesma de antes: não faz nada
func escolher(B: Dictionary, com_carrinho: bool) -> void:
	var ch = B.get("chao")
	var novo := "%s|%s|%s|%s|%s|%s|%s" % [B.k, B.x, B.z, B.cid.raio, ch.get("y") if ch is Dictionary else "", m.nevoa.feitas() if m.nevoa else 0, com_carrinho]
	if novo == id:
		return
	id = novo
	centro = Vector2(float(B.x), float(B.z))
	raio = float(B.cid.raio)
	carrinho = com_carrinho
	_degrau = float(m.mundo.get("subida", {}).get("degrau", 0.45))
	_n = ceili(2.0 * (raio + BORDA) / CEL / LADRILHO) * LADRILHO
	_lo = ((centro - Vector2.ONE * _n * CEL / 2.0) / CEL).floor() * CEL
	_grade = AStarGrid2D.new()
	_grade.region = Rect2i(0, 0, _n, _n)
	_grade.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	_grade.default_compute_heuristic = AStarGrid2D.HEURISTIC_OCTILE
	_grade.default_estimate_heuristic = AStarGrid2D.HEURISTIC_OCTILE
	_grade.update()
	_dur = PackedInt32Array()
	_dur.resize(_n * _n)
	_bei = PackedInt32Array()
	_bei.resize(_n * _n)
	_itens = {}
	_fila = []
	_ladr = 0
	_ver_sol = ""
	_olha = -1
	pronta = false
	ver += 1

func soltar() -> void:
	id = ""
	pronta = false
	_grade = null
	_dur = PackedInt32Array()
	_bei = PackedInt32Array()
	_itens = {}
	_fila = []

# lê até o relógio passar de ate; true = a leitura está em dia com o chão de agora
func passo(ate: int) -> bool:
	if id == "":
		return false
	if _olha < 0:
		m.terreno.solidos_em(_lo.x, _lo.y) # a grade dos sólidos em dia
		var v := "%d|%d|%d" % [m.terreno.solidos_ver, m.mov.extras_ver, m.mov.vazios.size()]
		if v != _ver_sol:
			_ver_sol = v
			_agora = {}
			_olha = 0
	if _olha >= 0 and not _comparar(ate):
		return false
	while not _fila.is_empty():
		if Time.get_ticks_usec() > ate:
			pronta = false
			return false
		var f: Array = _fila.pop_back()
		_por(f[0], f[1])
	var nl := _n / LADRILHO
	while _ladr < nl * nl:
		if _ladr & 7 == 0 and Time.get_ticks_usec() > ate:
			pronta = false
			return false
		_terreno(_ladr % nl, _ladr / nl)
		_ladr += 1
	pronta = true
	return true

# compara os sólidos e obstáculos de agora com os lidos, uma faixa de 12 m por vez: só o que entrou ou saiu vai para a
# fila. Enquanto compara, a leitura de antes segue valendo (pronta)
const FAIXA := 12.0
var _olha := -1 # faixa da comparação em andamento; -1 = em dia
var _agora := {}
func _comparar(ate: int) -> bool:
	var T = m.terreno
	var lado := _n * CEL
	var G: float = T.SOL_G
	while (_olha - 1) * FAIXA < lado + 8.0: # 8 m a mais: o que tem o meio fora mas entra na grade
		if Time.get_ticks_usec() > ate:
			return false
		var x0 := _lo.x + (_olha - 1) * FAIXA
		_olha += 1
		for i in range(floori(x0 / G), floori((x0 + FAIXA) / G) + 1):
			for j in range(floori(_lo.y / G) - 2, floori((_lo.y + lado) / G) + 3):
				for s in T._sol_grade.get(Vector2i(i, j), []):
					# ele está em todas as casas da grade que toca: conta só na do meio dele
					if s.has("cel") or floori(float(s.x) / G) != i or floori(float(s.z) / G) != j:
						continue
					if s.get("casa", false):
						_agora[[float(s.x), float(s.z), float(s.cos), float(s.sen), float(s.hw), float(s.hd), float(s.y1)]] = true
					else:
						_agora[[float(s.x), float(s.z), float(s.get("R", 0.0)), float(s.get("y1", 9.0))]] = true
		# árvores, móveis e obstáculos redondos (grades de 6 m do andar.gd)
		for i in range(floori(x0 / 6.0), floori((x0 + FAIXA) / 6.0) + 1):
			for j in range(floori(_lo.y / 6.0), floori((_lo.y + lado) / 6.0) + 1):
				var c := Vector2i(i, j) # (repetido em duas casas é a mesma chave)
				for l in [m.mov.obst.get(c, _NADA), m.mov.mata.get(c, _NADA), m.mov._obst_extras.get(c, _NADA)]:
					for k in l:
						if not (k.has("veio") and m.mov.vazios.has(k.veio)):
							_agora[[float(k.x), float(k.z), float(k.r) + 0.35 - FOLGA]] = true
	_olha = -1
	var agora := _agora
	_agora = {}
	_fila = []
	for k in _itens:
		if not agora.has(k):
			_fila.append([k, -1])
	for k in agora:
		if not _itens.has(k):
			_fila.append([k, 1])
	if not _fila.is_empty():
		pronta = false
		ver += 1
	return true

const _NADA := []

func _por(d: Array, q: int) -> void:
	if q > 0:
		_itens[d] = _tapa(d)
	var tapa: bool = _itens[d]
	if q < 0:
		_itens.erase(d)
	if not tapa:
		return
	var folga := FOLGA_CARRINHO if carrinho else FOLGA
	var x: float = d[0]
	var z: float = d[1]
	if d.size() == 7: # caixa girada (parede, prédio, móvel de prédio)
		var co: float = d[2]
		var se: float = d[3]
		var hw: float = d[4]
		var hd: float = d[5]
		var bx := absf(co) * hw + absf(se) * hd + folga + BEIRA
		var bz := absf(se) * hw + absf(co) * hd + folga + BEIRA
		var i0 := maxi(0, ceili((x - bx - _lo.x) / CEL))
		var i1 := mini(_n - 1, floori((x + bx - _lo.x) / CEL))
		for j in range(maxi(0, ceili((z - bz - _lo.y) / CEL)), mini(_n - 1, floori((z + bz - _lo.y) / CEL)) + 1):
			var dz: float = _lo.y + j * CEL - z
			for i in range(i0, i1 + 1):
				var dx: float = _lo.x + i * CEL - x
				var u := maxf(absf(dx * co - dz * se) - hw, 0.0)
				var v := maxf(absf(dx * se + dz * co) - hd, 0.0)
				var dd := maxf(u, v)
				if dd <= folga:
					_soma(i, j, q)
				elif dd <= folga + BEIRA:
					_soma_beira(i, j, q)
		return
	_disco(Vector2(x, z), float(d[2]) + folga, q)

# mais alto que um passo? Piso e pedra rasa não tapam: pisa-se neles
func _tapa(d: Array) -> bool:
	if d.size() == 3:
		return true
	var T = m.terreno
	var x: float = d[0]
	var z: float = d[1]
	var chao: float = T.chao_relevo(x, z)
	if d.size() == 4:
		return float(d[3]) - chao > _degrau
	for s in [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1)]:
		var u: float = s.x * float(d[4])
		var v: float = s.y * float(d[5])
		chao = maxf(chao, T.chao_relevo(x + float(d[2]) * u + float(d[3]) * v, z - float(d[3]) * u + float(d[2]) * v))
	return float(d[6]) - chao > _degrau

func _disco(c: Vector2, r: float, q: int) -> void:
	var b := r + BEIRA
	for j in range(maxi(0, ceili((c.y - b - _lo.y) / CEL)), mini(_n - 1, floori((c.y + b - _lo.y) / CEL)) + 1):
		for i in range(maxi(0, ceili((c.x - b - _lo.x) / CEL)), mini(_n - 1, floori((c.x + b - _lo.x) / CEL)) + 1):
			var d := c.distance_to(_lo + Vector2(i, j) * CEL)
			if d <= r:
				_soma(i, j, q)
			elif d <= b:
				_soma_beira(i, j, q)

func _soma(i: int, j: int, q: int) -> void:
	var k := j * _n + i
	var a := _dur[k]
	_dur[k] = a + q
	if (a > 0) != (a + q > 0):
		_grade.set_point_solid(Vector2i(i, j), a + q > 0)

func _soma_beira(i: int, j: int, q: int) -> void:
	var k := j * _n + i
	var a := _bei[k]
	_bei[k] = a + q
	if (a > 0) != (a + q > 0):
		_grade.set_point_weight_scale(Vector2i(i, j), PESO_BEIRA if a + q > 0 else 1.0)

# água funda, borda do mapa, névoa fechada e ladeira que não se sobe (não mudam com os prédios)
func _terreno(a: int, b: int) -> void:
	var T = m.terreno
	var lado := LADRILHO * CEL
	var p := _lo + (Vector2(a, b) + Vector2(0.5, 0.5)) * lado
	var ruim: bool = not (T.terra_mundo(p.x, p.y) or m.mov.dentro_do_mapa(p.x, p.y, 2.2)) or (m.nevoa != null and m.nevoa.fechado(p.x, p.y))
	if not ruim and T.na_agua(p.x, p.y) and not T.na_ponte(p.x, p.y) and not T.na_cais(p.x, p.y):
		ruim = float(T.no_lago(p.x, p.y).fundo) > (0.25 if carrinho else 0.5)
	if not ruim:
		var g := Vector2(T.chao_relevo(p.x + 1.0, p.y) - T.chao_relevo(p.x - 1.0, p.y), T.chao_relevo(p.x, p.y + 1.0) - T.chao_relevo(p.x, p.y - 1.0)) / 2.0
		ruim = g.length() > float(m.mundo.get("ingreme", 1.0)) * 0.95
	if ruim:
		for j in LADRILHO:
			for i in LADRILHO:
				_soma(a * LADRILHO + i, b * LADRILHO + j, 1)

# ---------- caminho ----------
func dentro(p: Vector2, folga := 4.0) -> bool:
	return id != "" and p.distance_to(centro) <= raio + folga

func _c(p: Vector2) -> Vector2i:
	return Vector2i(((p - _lo) / CEL).round())

func _na_grade(c: Vector2i) -> bool:
	return c.x >= 0 and c.y >= 0 and c.x < _n and c.y < _n

func _solido(c: Vector2i) -> bool:
	return not _na_grade(c) or _grade.is_point_solid(c)

func _tem_beira(c: Vector2i) -> bool:
	return _na_grade(c) and _bei[c.y * _n + c.x] > 0

# a linha de a até b passa sem parede? beira = pode passar rente às paredes
func livre(a: Vector2, b: Vector2, beira := true) -> bool:
	var n := maxi(1, ceili(a.distance_to(b) / (CEL * 0.5)))
	for s in range(1, n + 1):
		var c := _c(a.lerp(b, float(s) / n))
		if _solido(c) or (not beira and _bei[c.y * _n + c.x] > 0):
			return false
	return true

# a parede de verdade (sem a folga) entre dois pontos: para não começar do outro lado de um muro fino
func muro(a: Vector2, b: Vector2) -> bool:
	var T = m.terreno
	var h: float = T.altura(a.x, a.y, m.mov.y)
	var n := maxi(1, ceili(a.distance_to(b) / 0.1))
	for s in range(1, n + 1):
		var p := a.lerp(b, float(s) / n)
		if T.altura(p.x, p.y, h) > h + _degrau:
			return true
	return false

# o quadrado livre mais perto de p (até r m); (-1, -1) = nenhum
func _perto(p: Vector2, r: float, sem_muro: bool, extras: Array = []) -> Vector2i:
	var c := _c(p)
	if not _solido(c):
		return c
	var melhor := Vector2i(-1, -1)
	var md := INF
	var q := ceili(r / CEL)
	for a in range(1, q + 1):
		if float(a) * CEL > md: # o anel já está mais longe que o achado
			break
		for i in range(-a, a + 1):
			for j in ([-a, a] if absi(i) < a else range(-a, a + 1)):
				var v := c + Vector2i(i, j)
				if _solido(v):
					continue
				var w := _lo + Vector2(v) * CEL
				var d := p.distance_to(w)
				if d < md and d <= r and not (sem_muro and (por_dentro(p, w, extras) or muro(p, w))):
					md = d
					melhor = v
	return melhor

# ir de a até b passa por dentro de um dos extras (chega mais perto do meio dele do que a já está)?
static func por_dentro(a: Vector2, b: Vector2, extras: Array) -> bool:
	for e in extras:
		var d: float = (e[0] as Vector2).distance_to(Geometry2D.get_closest_point_to_segment(e[0], a, b))
		if d < float(e[1]) and d < a.distance_to(e[0]) - 0.05:
			return true
	return false

# caminho de a até b desviando de tudo o que está lido e de extras ([[Vector2, raio], ...]: gente parada, carrinho, o lugar
# onde travou). {pts, justo (1 = rente a parede: mirar perto), chega}; pts vazio = não tem. chega = foi até b (não só perto)
func caminho(a: Vector2, b: Vector2, extras: Array = []) -> Dictionary:
	var r := {"pts": PackedVector2Array(), "justo": PackedByteArray(), "chega": false}
	if not pronta:
		return r
	for e in extras:
		_disco(e[0], e[1], 1)
	var ca := _perto(a, 3.0, true, extras)
	if ca.x < 0:
		ca = _perto(a, 3.0, false)
	var cb := _perto(b, 8.0, false)
	if ca.x >= 0 and cb.x >= 0:
		var ids := _grade.get_id_path(ca, cb)
		if ids.is_empty(): # lugar fechado: até onde der, o mais perto dele
			ids = _grade.get_id_path(ca, cb, true)
		if not ids.is_empty():
			_fio(r, a, b, ids)
	for e in extras:
		_disco(e[0], e[1], -1)
	return r

func _fio(r: Dictionary, a: Vector2, b: Vector2, ids: Array[Vector2i]) -> void:
	var pts := PackedVector2Array([a])
	for c in ids:
		pts.append(_lo + Vector2(c) * CEL)
	var ult := ids[ids.size() - 1]
	if not _solido(_c(b)) and ult == _c(b):
		pts[pts.size() - 1] = b
	r.chega = pts[pts.size() - 1].distance_to(b) < 3.0
	var out := PackedVector2Array()
	var k0 := 0
	while k0 < pts.size() - 1:
		var k1 := k0 + 1
		# rente a uma parede (porta, beco) anda quadrado a quadrado ou em linha que não bate; fora dela nunca volta a encostar
		var beira := _tem_beira(_c(pts[k0]))
		while k1 + 1 < pts.size() and k1 - k0 < FIO and livre(pts[k0], pts[k1 + 1], beira and _tem_beira(_c(pts[k1 + 1]))):
			k1 += 1
		var n := maxi(1, ceili(pts[k0].distance_to(pts[k1])))
		for s in range(1, n + 1):
			out.append(pts[k0].lerp(pts[k1], float(s) / n))
		k0 = k1
	var jus := PackedByteArray()
	jus.resize(out.size())
	for k in out.size():
		if _tem_beira(_c(out[k])):
			for q in range(maxi(0, k - 2), mini(out.size(), k + 3)):
				jus[q] = 1
	r.pts = out
	r.justo = jus
