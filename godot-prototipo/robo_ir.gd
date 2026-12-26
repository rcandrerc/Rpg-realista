extends Node
# "Ir" no celular de verdade (André 2026-12-25: "esse teste das pontes de AutoPath, você pode fazer com o Googlezinho
# aí?"). Modo "ir" do robo_celular.gd, só no celular de teste do Firebase Test Lab: o jogo de verdade, com o mundo
# desenhado, faz viagens com o "Ir" atravessando as pontes e dentro das cidades dos clãs que o servidor mandou, a pé,
# montado e de carrinho, e mede a conta da rota no processador do celular.
# Duas partes:
#  1. solto: o robô põe o herói perto de cada ponte e cidade e para de mandar a posição dele (o servidor recusaria o
#     pulo). Quem anda é o jogo (main.gd, andar.gd, rota.gd), sem névoa de nível; cavalo e carrinho são postos aqui.
#  2. de verdade: volta para onde o servidor o deixou e faz uma viagem a pé pelo mapa, com o servidor conferindo cada passo.
# As pontes e os prédios saem do mapa e do aviso de bases: nada fica escrito aqui.

const ASSENTA := 5.0 # s depois de cada pulo longe (o mundo de lá montando), fora da medida
const VIAGEM_MAX := 150.0 # s numa viagem curta
const POR_PONTE := 6 # duas de cada jeito
const POR_CIDADE := 6
const CIDADES_MAX := 6
const DE_VERDADE_S := 260.0 # s guardados no fim para a viagem com o servidor
const LONGE := 60.0 # m: pulo maior que isto espera o mundo montar
const DestinoPrevio = preload("res://destino_previo.gd")
const Mato = preload("res://mato.gd")

var m
var dur := 600.0
var t := 0.0
var fila: Array = [] # [{tipo, nome, modo, de, ate}]
var v := {} # a viagem de agora
var vt := 0.0
var espera := 0.0
var feitas: Array = []
var fim := false
var solto := false
var _volta := Vector3.ZERO # onde o servidor sabe que o herói está
var _hist # o que a conta deste robô já abriu (volta no fim)
var _molhado := 0.0
var _ponte := false
var _andou := 0.0
var _ant := Vector2.ZERO
var _plano_ms := 0.0
var _q_max := 0.0
var _q_soma := 0.0
var _q_n := 0
var planos := PackedFloat32Array()
var quadros := PackedFloat32Array() # ms da rota em cada quadro andando
var puladas := 0
var corrigidas := 0
var _corr := 0
# mexer num prédio com o herói dentro da cidade (a travada que o André viu no Poco, 25/12): o mesmo aviso "bases" que o
# servidor manda, com o prédio 1 m para o lado; mede a chamada e o pior quadro do segundo seguinte
const MEXE_VEZES := 10
const MEXE_S := 1.5
var mexidas: Array = [] # [ms da chamada, ms do pior quadro]
var _mexe_t := 0.0
var _mexe_us := 0

func _init(main, duracao: float) -> void:
	m = main
	dur = duracao
	name = "RoboIr"
	process_mode = Node.PROCESS_MODE_ALWAYS

# nome do trecho para a medida do robo_celular.gd ("" = montando o mundo depois do pulo: não mede)
func trecho() -> String:
	return "" if v.is_empty() or espera > 0.0 else "ir:" + str(v.tipo)

func passo(dt: float) -> void:
	if fim:
		return
	if t == 0.0:
		_soltar(true)
		_sem_servidor() # antes da lista: com o mapa todo aberto (25/12: as pontes da Aurora e do Véu ficavam de fora)
		_montar_fila()
	t += dt
	if solto:
		_sem_servidor()
	if espera > 0.0:
		espera -= dt
		if espera <= 0.0:
			if m.montando(): # ainda montando o mundo de lá
				espera = 0.5
			elif not v.is_empty():
				_partir()
		return
	if v.is_empty():
		_proxima()
		return
	_andando(dt)

# ---------- parte 1: longe do servidor ----------
func _soltar(sim: bool) -> void:
	var R = m.rota
	solto = sim
	if sim:
		_volta = m.mov.posicao()
		_hist = m.P.prog.get("hist")
		R.set_process(false) # quem chama é o _andando, para medir
	else:
		_modo("pe")
		m.P.prog.hist = _hist
		R.set_process(true)
		_por(_volta)
		m.online._pos_t = 0.0
		m.online._ent_t = 0.0

# nada de posição nem de direção para o servidor; aqui o mapa está todo aberto e a montaria e o combustível são de mentira
func _sem_servidor() -> void:
	var on = m.online
	on._pos_t = 1e9
	on._ent_t = 1e9
	on._montado_dif = 0.0
	m.P.prog.hist = {"p": 999}
	if m.transporte and v.get("modo", "") == "carrinho":
		m.transporte.comb_local = 1000.0

func _modo(k: String) -> void:
	m.montar_lobo(k == "montado", false)
	m.mov.veiculo = {"k": "carrinho", "v": 0.0} if k == "carrinho" else {}
	m.mov.vx = 0.0
	m.mov.vz = 0.0

func _por(p: Vector3) -> void:
	m.mov.por_em(p)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)

func _montar_fila() -> void:
	var pontes := _viagens_pontes()
	var cidades := _viagens_cidades()
	var fazenda := _viagens_fazenda()
	# uma ponte, uma cidade, uma ponte...: se o tempo acabar, sobrou um pouco de cada
	while not pontes.is_empty() or not cidades.is_empty():
		if not pontes.is_empty():
			fila.append_array(pontes.pop_front())
		if not cidades.is_empty():
			fila.append_array(cidades.pop_front())
		fila.append_array(fazenda) # logo depois da primeira cidade
		fazenda = []
	print("CELULAR ir: %d viagens na lista" % fila.size())

# a pé de um lado ao outro da primeira fazenda pública e montado de volta em cruz: mede o chão dela (flores e terra arada)
func _viagens_fazenda() -> Array:
	var r: Array = []
	for f: Vector3 in Mato.fazendas(m.P.dados).slice(0, 1):
		var c := Vector2(f.x, f.y)
		for k in 2:
			var d := Vector2.from_angle(k * PI / 2.0) * f.z * 0.6
			r.append({"tipo": "fazenda", "nome": "fazenda pública", "modo": ["pe", "montado"][k], "de": c - d, "ate": _livre_perto(c + d, 1.3)})
	return r

# de um lado ao outro de cada ponte, a 20-60 m dela (as mesmas de ferramentas/rota/rio-ponte.gd)
func _viagens_pontes() -> Array:
	var R = m.rota
	var T = m.terreno
	var r: Array = []
	for b in T.mundo_g.pontes:
		var c := Vector2(float(b.x), float(b.z))
		var l: Array = []
		for g in range(0, 360, 15):
			for raio: float in [20.0, 40.0, 60.0]:
				var d := Vector2.from_angle(deg_to_rad(g)) * raio
				var de := c + d
				var ate := c - d
				if l.size() >= POR_PONTE or not R._cruza_rio(de, ate) or T.no_rio(de.x, de.y) or T.no_rio(ate.x, ate.y) or not R._livre_fixo(de, 1.3) or not R._livre_fixo(ate, 1.3):
					continue
				if T.terra_id(de.x, de.y) == T.terra_id(ate.x, ate.y):
					l.append({"tipo": "ponte", "nome": str(b.get("nome", "ponte")), "modo": ["pe", "montado", "carrinho"][l.size() % 3], "de": de, "ate": ate})
		r.append(l)
	return r

# de porta a porta nas cidades com mais prédios
func _viagens_cidades() -> Array:
	var bs: Array = m.base_cla.bases.filter(func(B): return B.get("cid") is Dictionary and B.cid.get("pr") is Array and B.cid.pr.size() >= 4)
	bs.sort_custom(func(a, b): return a.cid.pr.size() > b.cid.pr.size())
	var r: Array = []
	for n in mini(bs.size(), CIDADES_MAX):
		var portas := _portas(bs[n])
		var l: Array = []
		for k in POR_CIDADE:
			var a: Dictionary = portas[(k * 3) % portas.size()]
			var b: Dictionary = portas[(k * 3 + portas.size() / 2) % portas.size()]
			if a.p.distance_to(b.p) < 6.0:
				continue
			l.append({"tipo": "cidade", "nome": "cidade %d (%d prédios) %s > %s" % [n + 1, bs[n].cid.pr.size(), a.t, b.t], "modo": ["pe", "montado", "carrinho"][k % 3], "de": a.p, "ate": b.p})
		if n == 0:
			l.append({"tipo": "mexer", "nome": "", "modo": "pe", "k": str(bs[0].k), "de": portas[0].p, "ate": portas[0].p})
		r.append(l)
	return r

func _mexer(dt: float) -> void:
	var agora := Time.get_ticks_usec()
	if not mexidas.is_empty() and _mexe_us > 0: # o tempo de verdade do quadro (o dt é cortado nos quadros longos)
		mexidas[-1][1] = maxf(mexidas[-1][1], snappedf((agora - _mexe_us) / 1000.0, 0.1))
	_mexe_us = agora
	_mexe_t -= dt
	if _mexe_t > 0.0:
		return
	var bc = m.base_cla
	var B = null
	for b in bc.bases:
		if str(b.k) == v.k:
			B = b
	if mexidas.size() >= MEXE_VEZES or B == null:
		print("CELULAR ir mexer num prédio da cidade [chamada, pior quadro] ms: ", JSON.stringify(mexidas))
		v = {}
		return
	_mexe_t = MEXE_S
	var n: int = mexidas.size()
	B = B.duplicate(true)
	var pr: Array = B.cid.pr[1 + (n / 2) % (B.cid.pr.size() - 1)]
	var antes := Vector2(float(pr[1]), float(pr[2]))
	var dx := 1.0 if n % 2 == 0 else -1.0 # vai e volta
	pr[1] = antes.x + dx
	for lista in [B.pecas, B.sol]:
		for q in lista:
			if q is Dictionary and q.has("x") and Vector2(float(q.x), float(q.z)).distance_to(antes) < 4.0:
				q.x = float(q.x) + dx
	var ks: Array = bc.bases.map(func(b): return str(b.k))
	var ev := {"t": "bases", "meu": bc.meu, "amigas": bc.amigas, "delta": 1, "so": ks, "lista": [B]}
	var t0 := Time.get_ticks_usec()
	bc.do_servidor(ev)
	mexidas.append([snappedf((Time.get_ticks_usec() - t0) / 1000.0, 0.1), 0.0])

# 2 m à frente da porta de cada prédio (+z do modelo)
func _portas(B: Dictionary) -> Array:
	var C: Dictionary = m.P.dados.cidade
	var r: Array = []
	for pr in B.cid.pr:
		var D = C.dentro.get(str(C.predios.get(str(pr[0]), {}).get("m", "")), {})
		var fr := 5.0
		if D.get("caixa") is Array:
			fr = float(D.caixa[1]) + float(D.caixa[3]) + 2.0
		elif D.has("meio"):
			fr = float(D.meio[1]) + 2.0
		var ry := float(pr[3]) * PI / 2.0
		r.append({"t": str(pr[0]), "p": Vector2(float(pr[1]), float(pr[2])) + Vector2(sin(ry), cos(ry)) * fr})
	return r

func _livre_perto(p: Vector2, folga: float) -> Vector2:
	for r in 12:
		for g in range(0, 360, 20):
			var q := p + Vector2.from_angle(deg_to_rad(g)) * r * 0.5
			if m.rota._livre_fixo(q, folga):
				return q
	return p

func _proxima() -> void:
	if solto and (fila.is_empty() or t > dur - DE_VERDADE_S):
		_soltar(false)
		DestinoPrevio.limpar()
		v = _de_verdade()
		espera = ASSENTA * 2.0
		if v.is_empty():
			fim = true
		return
	if not solto:
		fim = true
		return
	v = fila.pop_front()
	var antes := Vector2(m.mov.x, m.mov.z)
	var de := _livre_perto(v.de, 1.3 if v.modo == "carrinho" else 0.45)
	_modo("pe")
	_por(Vector3(de.x, m.terreno.altura(de.x, de.y), de.y))
	_modo(v.modo)
	espera = ASSENTA if antes.distance_to(de) > LONGE else 0.5

# ---------- parte 2: com o servidor ----------
# da vila até o outro lado da ponte mais perto que o nível dele alcança, como quem toca em Ir no mapa
func _de_verdade() -> Dictionary:
	var h := Vector2(_volta.x, _volta.z)
	var pontes: Array = m.terreno.mundo_g.pontes.duplicate()
	pontes.sort_custom(func(a, b): return h.distance_to(Vector2(a.x, a.z)) < h.distance_to(Vector2(b.x, b.z)))
	for b in pontes:
		var c := Vector2(float(b.x), float(b.z))
		for raio: float in [30.0, 45.0, 60.0]:
			for g in range(0, 360, 15):
				var q := c + Vector2.from_angle(deg_to_rad(g)) * raio
				if m.rota._cruza_rio(h, q) and m.rota._cruza_rio(c + (c - q), q) and not m.terreno.no_rio(q.x, q.y) and m.rota._livre_fixo(q, 1.3) \
						and m.terreno.terra_id(q.x, q.y) == m.terreno.terra_id(h.x, h.y) and not (m.nevoa and m.nevoa.fechado(q.x, q.y)):
					return {"tipo": "com o servidor", "nome": "vila > " + str(b.get("nome", "ponte")), "modo": "pe", "de": h, "ate": q}
	print("CELULAR ir: nenhuma ponte aberta para o nível deste robô, sem a viagem com o servidor")
	return {}

# ---------- a viagem ----------
func _partir() -> void:
	if v.tipo == "mexer":
		_mexe_t = 0.0
		_mexe_us = 0
		return
	vt = 0.0
	_molhado = 0.0
	_ponte = false
	_andou = 0.0
	_q_max = 0.0
	_q_soma = 0.0
	_q_n = 0
	_ant = Vector2(m.mov.x, m.mov.z)
	_corr = m.online.corr_seq
	var t0 := Time.get_ticks_usec()
	var r: PackedVector2Array = m.rota.planejar(v.ate)
	m.rota.ir(r, "", m.rota.OLHA, not solto)
	_plano_ms = (Time.get_ticks_usec() - t0) / 1000.0
	planos.append(_plano_ms)

func _andando(dt: float) -> void:
	vt += dt
	if v.tipo == "mexer":
		_mexer(dt)
		return
	if solto:
		var t0 := Time.get_ticks_usec()
		m.rota._process(dt)
		var ms := (Time.get_ticks_usec() - t0) / 1000.0
		_q_max = maxf(_q_max, ms)
		_q_soma += ms
		_q_n += 1
		if quadros.size() < 200000:
			quadros.append(ms)
	var p := Vector2(m.mov.x, m.mov.z)
	_andou += minf(p.distance_to(_ant), 5.0)
	_ant = p
	if m.terreno.na_ponte(p.x, p.y):
		_ponte = true
	elif m.terreno.no_rio(p.x, p.y):
		_molhado += dt
	if m.rota.ativo and vt < (VIAGEM_MAX if solto else DE_VERDADE_S - 20.0):
		return
	var falta := p.distance_to(v.ate)
	var erro := ""
	if falta > (4.5 if v.modo == "carrinho" else 3.0):
		erro = ("não chegou em %.0f s" % vt if m.rota.ativo else "parou") + " a %.1f m, em (%.1f, %.1f)" % [falta, p.x, p.y]
		if v.modo == "carrinho" and v.tipo == "cidade" and not m.rota.ativo and m.rota.cid != null and not m.rota.cid.caminho(p, v.ate).chega:
			puladas += 1
			erro = "pulada: o carrinho não cabe até lá"
	elif not v.tipo in ["cidade", "fazenda"] and not _ponte:
		erro = "chegou sem passar pela ponte"
	if erro == "" and m.rota.ativo:
		erro = "ficou dando voltas em cima do destino"
	if not v.tipo in ["cidade", "fazenda"] and _molhado > 0.2:
		erro += " %.1f s na água" % _molhado
	if not solto:
		corrigidas = m.online.corr_seq - _corr
	m.rota.parar()
	var ok := erro == "" or erro.begins_with("pulada")
	feitas.append({"tipo": v.tipo, "nome": v.nome, "modo": v.modo, "ok": ok, "erro": erro, "s": snappedf(vt, 0.1), "m": roundi(_andou), "reto": roundi(v.de.distance_to(v.ate)),
		"plano_ms": snappedf(_plano_ms, 0.1), "de": [roundi(v.de.x), roundi(v.de.y)], "ate": [roundi(v.ate.x), roundi(v.ate.y)]})
	print("CELULAR ir %s %s %s: %.0f s, %.0f m (reto %.0f), rota %.0f ms, por quadro %.2f ms (pior %.1f)%s" % ["ok" if ok else "FALHOU", v.nome, v.modo, vt, _andou,
		v.de.distance_to(v.ate), _plano_ms, _q_soma / maxf(_q_n, 1.0), _q_max, "" if erro == "" else " | " + erro])
	v = {}

static func _pct(a: PackedFloat32Array, q: float) -> float:
	if a.is_empty():
		return 0.0
	var b := a.duplicate()
	b.sort()
	return snappedf(b[mini(b.size() - 1, int(q * b.size()))], 0.01)

func resumo() -> Dictionary:
	var r := {"faltaram": fila.size(), "puladas": puladas, "correcoes_do_servidor": corrigidas, "plano_ms": {"p50": _pct(planos, 0.5), "pior": _pct(planos, 1.0)},
		"quadro_ms": {"p50": _pct(quadros, 0.5), "p95": _pct(quadros, 0.95), "p99": _pct(quadros, 0.99), "pior": _pct(quadros, 1.0)}, "mexer_ms": mexidas, "falhas": []}
	for f in feitas:
		var k := "%s, %s" % [f.tipo, f.modo]
		var g: Array = r.get(k, [0, 0]) # [chegaram, feitas]
		r[k] = [g[0] + (1 if f.ok else 0), g[1] + 1]
		if not f.ok and r.falhas.size() < 12:
			r.falhas.append("%s %s: %s" % [f.nome, f.modo, f.erro])
	return r
