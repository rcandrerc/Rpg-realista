extends Node
# "Ir para" do mapa (pedido do André 2026-11-03): no mapa completo o jogador toca num lugar, aparece o botão "Ir para"
# e o herói vai sozinho até lá SEMPRE pela estrada, mesmo que exista caminho mais curto pelo meio do mato. Ele só sai
# da estrada no fim, do ponto da estrada mais perto do lugar marcado até o lugar. Só mexer no joystick cancela
# (André 2026-11-06): abrir mochila, mapa, chat ou qualquer menu não para; golpe, skill, conversa com NPC e modo
# construção só pausam e a viagem segue depois. Vale online e sem internet: o herói anda como se fosse o joystick, então
# o servidor recebe as posições de sempre (online.gd "pos") e confere igual.
#
# A rede de estradas são os caminhos de terra do mapa (mundo.caminhos = shared/dados.js CAMINHOS: ruas da vila, saída
# do leste, estrada principal da mata e as trilhas que entram nas clareiras), picados em pontos a cada 2 m e ligados
# nas junções. O caminho mais curto POR ELAS sai do AStar2D do Godot.

const PASSO := 2.0 # m entre os pontos da rede
const JUNTA := 3.2 # m: a ponta de um caminho liga no outro caminho se estiver até aqui dele
const OLHA := 2.4 # m: o herói mira no próximo ponto quando chega a esta distância do atual (faz a curva macia)
const CHEGOU := 0.7 # m do lugar marcado: chegou
const PERTO := 8.0 # m: lugar marcado tão perto que não vale ir até a estrada (vai direto)
const CONFERE := 1.5 # s: a cada tanto tempo precisa ter andado (casa, árvore ou gente no meio)

var m # main.gd
var astar := AStar2D.new()
var ativo := false
var caminho := PackedVector2Array() # rota de agora: pontos da estrada e, por último, o lugar marcado
var i := 0 # ponto da rota para onde o herói está indo
var _t := 0.0
var _p0 := Vector2.ZERO
var olha := OLHA # dentro de casa (ir até uma estação) mira mais perto, para não cortar o canto da porta

# Montado no "Ir para" (André 2026-11-09: "sempre que eu usar o autopath já entra na montaria; se for cruzar algum rio
# ele sai da montaria e nada; se for cruzar continente ele para, não deixa ir"). Só nas viagens do mapa (viagem = true);
# ir até uma estação dentro de casa segue a pé. Rio, lago e mar vêm da grade do mundo (terreno.gd agua_no_caminho,
# terra_id, mar_fundo), nada preso ao mapa de hoje.
const AGUA_FRENTE := 3.0 # m à frente na rota: água aqui já desce do lobo (entra na água a pé e nada)
const SECO_MONTA := 0.8 # s em terra seca, andando, para subir de novo no lobo (sem pisca-pisca na margem)
const AMOSTRA_MAR := 3.0 # m entre as amostras da rota na conferência do mar
var viagem := false # viagem do mapa: vai no lobo
var a_pe := false # o jogador desceu do lobo no botão durante a viagem: respeita e segue a pé
var _seco := 0.0
var _confere_agua := 0.0

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	_montar()

func _novo(p: Vector2) -> int:
	var id := astar.get_available_point_id()
	astar.add_point(id, p)
	return id

func _montar() -> void:
	var linhas: Array = m.mundo.get("caminhos", [])
	if linhas.is_empty() and m.mundo.has("estrada"): # mundo.json antigo: só a estrada principal
		linhas = [{"pontos": m.mundo.estrada}]
	if m.terreno != null: # FASE 3: as estradas do mundo grande (shared/mundo.js) também entram na rede
		linhas = linhas.duplicate()
		for e in m.terreno.mundo_g.get("estradas", []):
			linhas.append({"pontos": e.get("curva", [])})
	# ruas das vilas com terreno (Terras da Estrada e os bairros de Aurora, mundo.vilasTerreno): o "Ir para" entra na vila
	# pelas ruas dela, não pelo meio dos lotes (André 2026-11-12: "sempre pela cidade")
	var vts: Array = m.mundo.get("vilasTerreno", [])
	if not vts.is_empty():
		linhas = linhas.duplicate()
		for vt in vts:
			for e in vt.get("estradas", []):
				if e.get("bloqueio", false): # só tira lote (praça de peça, faixas da Casa do Comércio): não é rua
					continue
				linhas.append({"pontos": e.get("pontos", [])})
	# ruas de calçada das cidades do mundo grande (Rio Claro, Aurora; mundo.vilasMundo[].cidade.ruas, pontos [x, z, y]):
	# o "Ir" até a banca do Rio Claro vai pela rua do mercado, não pelo meio das bancas (André 2026-11-17)
	for vm in m.mundo.get("vilasMundo", []):
		var cid = vm.get("cidade")
		if cid == null:
			continue
		linhas = linhas.duplicate()
		var pr = cid.get("praca", vm)
		for rua in cid.get("ruas", []):
			linhas.append({"pontos": rua})
			if not rua.is_empty(): # da praça até o começo da rua (a estrada que chega na cidade termina na praça)
				linhas.append({"pontos": [[float(pr.x), float(pr.z)], rua[0]]})
	var por_linha: Array = []
	for L in linhas:
		var pts: Array = L.get("pontos", [])
		var P: Array = []
		for k in pts.size():
			var a := Vector2(float(pts[k][0]), float(pts[k][1]))
			if k > 0:
				var b := Vector2(float(pts[k - 1][0]), float(pts[k - 1][1]))
				var n: int = max(1, ceili(b.distance_to(a) / PASSO))
				for s in range(1, n):
					P.append(b.lerp(a, float(s) / n))
			P.append(a)
		# trecho dentro de lago fundo fica fora da rede: a linha se parte em pedaços na margem (2026-12-01: a Estrada do
		# Porto passava por dentro do Lago Grande e o carrinho parava na margem); o "Ir para" vai pela estrada de terra
		# que beira o lago. = shared/rota.js
		var ids: Array = []
		for q in P:
			if _lago_fundo(q) or _no_rio(q): # rio fora da ponte: idem
				_fechar(ids, por_linha)
				ids = []
			else:
				ids.append(_novo(q))
		_fechar(ids, por_linha)
	_ligar(por_linha)

# Junções da rede (2026-11-10, André: "o mapa inteiro tem que seguir essa regra"). Antes só a ponta de um caminho a até
# JUNTA m de outro ligava: a estrada sul (e_sul) e a leste (e_leste) do mundo grande começam a 10 e 13 m do fim das
# ruas da vila, então a rede ficava em pedaços e o "Ir para" das partes novas ia em linha reta pelo mato. Agora:
#  1. ponta de caminho liga no ponto mais perto de outro caminho até JUNTA m (como antes);
#  2. dois caminhos que se cruzam no meio ligam onde passam a até CRUZA m um do outro;
#  3. pedaços que ainda ficaram soltos na mesma terra se emendam pela ponta mais perto, até EMENDA m, sem passar no
#     mar (o menor vão primeiro). Nada preso ao mapa de hoje: vale para qualquer estrada nova que entrar no mundo.
# Tudo por uma grade de CELULA m (antes comparava cada ponta com todos os pontos: bem mais lento ao abrir o jogo).
const CRUZA := 1.6
const EMENDA := 30.0
const CELULA := 8.0
var _grade := {} # Vector2i -> [[id, linha], ...]

func _cel(p: Vector2) -> Vector2i:
	return Vector2i(floori(p.x / CELULA), floori(p.y / CELULA))

# ponto de outra linha (ou de outro pedaço, com pedaco) mais perto de p até raio m; -1 se nenhum
func _perto(p: Vector2, raio: float, linha: int, pedaco := {}, meu := -1) -> int:
	var c := _cel(p)
	var r := ceili(raio / CELULA)
	var melhor := -1
	var md := raio
	for gx in range(c.x - r, c.x + r + 1):
		for gz in range(c.y - r, c.y + r + 1):
			for e in _grade.get(Vector2i(gx, gz), []):
				if e[1] == linha or (meu >= 0 and _raiz(pedaco, e[0]) == meu):
					continue
				var d: float = p.distance_to(astar.get_point_position(e[0]))
				if d < md:
					md = d
					melhor = e[0]
	return melhor

func _raiz(pai: Dictionary, a: int) -> int:
	while pai.get(a, a) != a:
		pai[a] = pai.get(pai[a], pai[a])
		a = pai[a]
	return a

func _unir(pai: Dictionary, a: int, b: int) -> void:
	pai[_raiz(pai, a)] = _raiz(pai, b)

func _ligar(por_linha: Array) -> void:
	_grade.clear()
	for li in por_linha.size():
		for id in por_linha[li]:
			var c := _cel(astar.get_point_position(id))
			if not _grade.has(c):
				_grade[c] = []
			_grade[c].append([id, li])
	var pai := {}
	for li in por_linha.size():
		var ids: Array = por_linha[li]
		for id in ids:
			pai[id] = ids[0]
	# 1. pontas
	for li in por_linha.size():
		for ponta in [por_linha[li][0], por_linha[li][-1]]:
			var pp: Vector2 = astar.get_point_position(ponta)
			var ja := {}
			for e in _vizinhos(pp, JUNTA):
				if e[1] != li:
					ja[e[1]] = true
			for lj in ja: # como antes: liga no ponto mais perto de CADA outro caminho
				var melhor := _perto_na_linha(pp, JUNTA, lj)
				if melhor >= 0 and melhor != ponta:
					astar.connect_points(ponta, melhor)
					_unir(pai, ponta, melhor)
	# 2. cruzamentos no meio
	for li in por_linha.size():
		for id in por_linha[li]:
			var o := _perto(astar.get_point_position(id), CRUZA, li)
			if o >= 0 and not astar.are_points_connected(id, o):
				astar.connect_points(id, o)
				_unir(pai, id, o)
	# 3. emendas dos pedaços soltos (menor vão primeiro)
	var vaos: Array = []
	for li in por_linha.size():
		for ponta in [por_linha[li][0], por_linha[li][-1]]:
			var pp: Vector2 = astar.get_point_position(ponta)
			var o := _perto(pp, EMENDA, li, pai, _raiz(pai, ponta))
			if o >= 0:
				vaos.append([pp.distance_to(astar.get_point_position(o)), ponta, o])
	vaos.sort_custom(func(a, b): return a[0] < b[0])
	for v in vaos:
		if _raiz(pai, v[1]) == _raiz(pai, v[2]) or not _emenda_ok(astar.get_point_position(v[1]), astar.get_point_position(v[2])):
			continue
		astar.connect_points(v[1], v[2])
		_unir(pai, v[1], v[2])
	_grade.clear()
	_pts.clear()
	for id in astar.get_point_ids():
		var c := _cel_pts(astar.get_point_position(id))
		if not _pts.has(c):
			_pts[c] = PackedInt64Array()
		_pts[c].append(id)

# Rio só pela ponte (André 2026-12-03: "não importa onde o jogador ou o bot estiver, no AutoPath ele nunca atravessa o rio
# pela água; mesmo longe, dá a volta, vai até a ponte e atravessa"). A rede de estradas só cruza rio nas pontes; o que
# atravessava era o trecho fora dela: do herói até o ponto da estrada mais perto (que podia ser do outro lado do rio) e
# daí até o lugar marcado. Agora esses pontos são os mais perto que se alcançam em linha reta sem entrar no rio. O mar e
# a outra terra continuam como antes. = shared/rota.js (noRio, cruzaRio, maisPerto com seco)
const CEL_PTS := 16.0
var _pts := {} # Vector2i -> PackedInt64Array dos pontos da rede (busca do ponto seco)
var _secos := {} # Vector2i (quadrado de 2 m) -> ponto seco (a rede não muda; a névoa muda: some quando ela abre)
var _secos_ver := -1

func _cel_pts(p: Vector2) -> Vector2i:
	return Vector2i(floori(p.x / CEL_PTS), floori(p.y / CEL_PTS))

func _no_rio(p: Vector2) -> bool:
	return m.terreno != null and m.terreno.has_method("no_rio") and m.terreno.no_rio(p.x, p.y)

# a linha reta de a até b atravessa o rio pela água (entra e sai do outro lado)? Sair do rio ou entrar nele para chegar não conta
func _cruza_rio(a: Vector2, b: Vector2) -> bool:
	if m.terreno == null or str(m.terreno.mundo_g.get("rio", "")) == "":
		return false
	var n: int = max(1, ceili(a.distance_to(b) / 2.0))
	var seco := not _no_rio(a)
	var molhou := false
	for s in range(1, n + 1):
		if _no_rio(a.lerp(b, float(s) / n)):
			if seco:
				molhou = true
		else:
			if molhou:
				return true
			seco = true
	return false

# ponto (ligado) da rede mais perto de p que se alcança sem atravessar rio; sem nenhum, o mais perto (como antes)
func _mais_perto_seco(p: Vector2) -> int:
	var qualquer := astar.get_closest_point(p)
	if qualquer < 0 or not _cruza_rio(p, astar.get_point_position(qualquer)):
		return qualquer
	var ver: int = m.nevoa.feitas() if m.nevoa and m.nevoa.has_method("feitas") else 0
	if ver != _secos_ver or _secos.size() > 20000:
		_secos = {}
		_secos_ver = ver
	var chave := Vector2i(roundi(p.x / 2.0), roundi(p.y / 2.0))
	if _secos.has(chave):
		return _secos[chave]
	var achou := -1
	var conta := 0.0
	var antes := -1.0
	var raio := 16.0
	# FPS (toque no mapa lento, 2026-12-03): no máximo 60 ms aqui; passou, fica com o mais perto (como quando a conta
	# acaba) e não guarda (na próxima tenta de novo)
	var ate := Time.get_ticks_usec() + int(60000 / lento)
	var cortou := false
	while raio <= 2048.0 and achou < 0 and conta < 150000.0 and not cortou:
		var c := _cel_pts(p)
		var r := ceili(raio / CEL_PTS)
		var lista: Array = []
		for gx in range(c.x - r, c.x + r + 1):
			for gz in range(c.y - r, c.y + r + 1):
				for id in _pts.get(Vector2i(gx, gz), PackedInt64Array()):
					var d: float = p.distance_to(astar.get_point_position(id))
					if d < raio and d >= antes and not astar.is_point_disabled(id):
						lista.append([d, id])
		lista.sort_custom(func(x, y): return x[0] < y[0])
		for e in lista:
			if not _cruza_rio(p, astar.get_point_position(e[1])):
				achou = e[1]
				break
			conta += e[0] / 2.0
			if conta >= 150000.0:
				break
			if Time.get_ticks_usec() > ate:
				cortou = true
				break
		antes = raio
		raio *= 2.0
	var res := achou if achou >= 0 else qualquer
	if not cortou:
		_secos[chave] = res
	return res

func _vizinhos(p: Vector2, raio: float) -> Array:
	var c := _cel(p)
	var r := ceili(raio / CELULA)
	var out: Array = []
	for gx in range(c.x - r, c.x + r + 1):
		for gz in range(c.y - r, c.y + r + 1):
			for e in _grade.get(Vector2i(gx, gz), []):
				if p.distance_to(astar.get_point_position(e[0])) < raio:
					out.append(e)
	return out

func _perto_na_linha(p: Vector2, raio: float, linha: int) -> int:
	var melhor := -1
	var md := raio
	for e in _vizinhos(p, raio):
		if e[1] != linha:
			continue
		var d: float = p.distance_to(astar.get_point_position(e[0]))
		if d < md:
			md = d
			melhor = e[0]
	return melhor

# emenda só na mesma terra e sem passar pelo mar
func _fechar(ids: Array, por_linha: Array) -> void:
	for k in range(1, ids.size()):
		astar.connect_points(ids[k - 1], ids[k])
	if not ids.is_empty():
		por_linha.append(ids)

# água de lago (não o mar) funda demais para o carrinho (fundo > 0,3 m, como shared/transporte.js lugarDoVeiculo)
func _lago_fundo(p: Vector2) -> bool:
	var T = m.terreno
	if T == null:
		return false
	var L: Dictionary = T.no_lago(p.x, p.y)
	return not L.is_empty() and not L.lago.get("mar", false) and float(L.fundo) > 0.3

func _emenda_ok(a: Vector2, b: Vector2) -> bool:
	var n0: int = max(1, ceili(a.distance_to(b) / 2.0))
	for s in range(n0 + 1): # nem por dentro de lago
		if _lago_fundo(a.lerp(b, float(s) / n0)):
			return false
	var T = m.terreno
	if T == null or T.mundo_g.is_empty():
		return true
	if T.terra_id(a.x, a.y) != T.terra_id(b.x, b.y):
		return false
	if _cruza_rio(a, b): # emenda nunca pela água do rio
		return false
	var n: int = max(1, ceili(a.distance_to(b) / 2.0))
	for s in range(n + 1):
		var q: Vector2 = a.lerp(b, float(s) / n)
		if T.mar_fundo(q.x, q.y):
			return false
	return true

func _heroi() -> Vector2:
	return Vector2(m.heroi.position.x, m.heroi.position.z)

# o lugar marcado vai para dentro da parte andável do mapa (tocar fora da mata cai na beirada)
func ajustar(alvo: Vector2) -> Vector2:
	if m.mov and m.mov.has_method("limitar_ao_mapa"):
		var lim: Vector2 = m.mov.limitar_ao_mapa(alvo.x, alvo.y, 0.6)
		# André 2026-12-04: em Aurora o "Ir" dizia "outro continente". As áreas andáveis de limitar_ao_mapa são só as de
		# Vael (z até ~200): um toque em Aurora fora do chão andável era puxado para Vael. Agora cai na terra andável
		# mais perto DA MESMA TERRA (grade do mundo); só sem achar uma perto volta ao jeito antigo.
		var T = m.terreno
		if T != null and not T.mundo_g.is_empty() and lim != alvo:
			var t0: int = T.terra_id(alvo.x, alvo.y)
			if t0 > 0 and T.terra_id(lim.x, lim.y) != t0:
				var q := _terra_andavel_perto(alvo, t0)
				if q.x < INF:
					return q
		return lim
	return alvo

# ponto andável (terra_mundo, com folga de 0,6 m) da terra `t` mais perto de `p`, até 160 m; Vector2(INF, INF) = não achou
func _terra_andavel_perto(p: Vector2, t: int) -> Vector2:
	var T = m.terreno
	var passo: float = float(T.mundo_g.passo)
	var melhor := Vector2(INF, INF)
	var md := INF
	var n := int(ceil(160.0 / passo))
	for di in range(-n, n + 1):
		for dj in range(-n, n + 1):
			var q := Vector2(roundf(p.x / passo) * passo + di * passo, roundf(p.y / passo) * passo + dj * passo)
			var d := p.distance_to(q)
			if d >= md or d > 160.0:
				continue
			if T.terra_id(q.x, q.y) == t and T.terra_mundo(q.x, q.y) and T.terra_mundo(q.x + 0.6, q.y) and T.terra_mundo(q.x - 0.6, q.y) \
					and T.terra_mundo(q.x, q.y + 0.6) and T.terra_mundo(q.x, q.y - 0.6):
				md = d
				melhor = q
	return melhor

# A névoa (André 2026-11-11, "Ir para" da missão ativa): a rota não passa por estrada que está numa região ainda fechada
# (nevoa.gd). Os pontos da rede dentro da névoa ficam desligados no AStar; refaz só quando uma missão abre região.
# Travada do primeiro "Ir" (lentidão de 2026-11-16: 450 a 570 ms no Poco X7 em cada abertura do jogo, 370 ms no PC):
# perguntar nevoa.fechado() para os 10 mil pontos da rede, zona por zona. Agora a conta de que ponto fica em que zona
# (só a geometria, que não muda) sai numa linha paralela logo depois de abrir; no "Ir" só liga e desliga os pontos
# das zonas fechadas. O resultado é o mesmo de antes: ponto dentro de zona fechada fica desligado.
var _nevoa_p := -1
var _zonas_pts := {} # id da zona -> PackedInt64Array dos pontos da rede dentro dela
var _zonas_tarefa := -1
var _desligados := PackedInt64Array()

func _zonas_comecar() -> void:
	var nv = m.nevoa
	if _zonas_tarefa != -1 or nv == null or nv.H.is_empty():
		return
	var zonas: Array = []
	for Z in nv.H.get("zonas", []):
		var pol: PackedVector2Array = nv._pol(Z)
		if pol.size() >= 3:
			zonas.append({"id": str(Z.id), "pol": pol, "caixa": nv._caixas[str(Z.id)]})
	var ids := astar.get_point_ids()
	var pos := PackedVector2Array()
	pos.resize(ids.size())
	for k in ids.size():
		pos[k] = astar.get_point_position(ids[k])
	_zonas_tarefa = WorkerThreadPool.add_task(_zonas_calc.bind(zonas, ids, pos), false, "rota: pontos por zona")

# linha paralela: só os dados copiados (nada da cena)
func _zonas_calc(zonas: Array, ids: PackedInt64Array, pos: PackedVector2Array) -> void:
	var r := {}
	for z in zonas:
		var cx: Rect2 = z.caixa
		var pol: PackedVector2Array = z.pol
		var dentro := PackedInt64Array()
		for k in pos.size():
			if cx.has_point(pos[k]) and Geometry2D.is_point_in_polygon(pos[k], pol):
				dentro.append(ids[k])
		r[z.id] = dentro
	_zonas_pts = r

func _desligar_nevoa() -> void:
	var nv = m.nevoa
	if nv == null:
		return
	var p: int = nv.feitas()
	if p == _nevoa_p:
		return
	_nevoa_p = p
	_zonas_comecar()
	if _zonas_tarefa >= 0:
		WorkerThreadPool.wait_for_task_completion(_zonas_tarefa) # só espera se o "Ir" vier logo ao abrir
		_zonas_tarefa = -2 # pronta (não começa de novo)
	for id in _desligados:
		astar.set_point_disabled(id, false)
	_desligados = PackedInt64Array()
	for Z in nv.H.get("zonas", []): # as mesmas zonas fechadas de nevoa.fechada_em
		if Z.get("selo", false) or nv.liberado(str(Z.id)):
			continue
		for id in _zonas_pts.get(str(Z.id), PackedInt64Array()):
			if not astar.is_point_disabled(id):
				astar.set_point_disabled(id, true)
				_desligados.append(id)

# Estradas das bases dos clãs (André 2026-11-23: "fica se batendo na cerca; queria que redirecionasse pra saída certinho;
# pra entrar também ela vai pela entrada"): base_cla.gd manda, para cada base, a linha que sai da frente do Baú do Clã,
# passa pelo portão da paliçada e segue a estrada da base até a estrada do mundo. Ela entra na rede como as outras (a
# ponta de fora liga no ponto da rede mais perto), então o "Ir" de dentro sai pelo portão e o de fora entra por ele.
var _bases := {} # chave da base -> PackedInt64Array dos pontos dela na rede
func por_bases(linhas: Dictionary) -> void:
	for k in _bases:
		for id in _bases[k]:
			if astar.has_point(id):
				astar.remove_point(id)
	_bases.clear()
	for k in linhas:
		var pts: Array = linhas[k]
		if pts.size() < 2:
			continue
		var fim: Vector2 = pts[pts.size() - 1]
		var liga := astar.get_closest_point(fim) if astar.get_point_count() > 0 else -1
		var ids := PackedInt64Array()
		for q in pts.size():
			var a: Vector2 = pts[q]
			if q > 0:
				var b: Vector2 = pts[q - 1]
				var n: int = maxi(1, ceili(b.distance_to(a) / PASSO))
				for s in range(1, n):
					ids.append(_novo(b.lerp(a, float(s) / n)))
			ids.append(_novo(a))
		for q in range(1, ids.size()):
			astar.connect_points(ids[q - 1], ids[q])
		if liga >= 0 and astar.get_point_position(liga).distance_to(fim) < 12.0:
			astar.connect_points(ids[ids.size() - 1], liga)
		_bases[k] = ids

# rota pela estrada até o lugar (o último ponto é o lugar)
# quanto a rota levou vai para o registro das travadas (lentidao.gd ev "rota:planejar"; toque no mapa, 2026-12-03)
func planejar(alvo: Vector2) -> PackedVector2Array:
	var t0 := Time.get_ticks_usec()
	var r := _planejar(alvo)
	if Engine.has_meta("lentidao"):
		Engine.get_meta("lentidao").ev("rota:planejar", t0)
	return r

# perto (até PERTO_RETO m) e sem rio no meio: vai reto, desviando das casas, sem ir até a estrada. O Plantar da semente
# na Clareira (André 2026-12-24, app 5754: "tá me mandando pra casa do caralho"): a fazenda fica a ~40 m, mas a rota
# pela rede de estradas saía da vila pela estrada e dava a volta longe
const PERTO_RETO := 120.0
func planejar_perto(alvo: Vector2) -> PackedVector2Array:
	var a := ajustar(alvo)
	var h := _heroi()
	if h.distance_to(a) <= PERTO_RETO and not _cruza_rio(h, a):
		_desligar_nevoa()
		return _contornar(PackedVector2Array([a]))
	return planejar(alvo)

func _planejar(alvo: Vector2) -> PackedVector2Array:
	alvo = ajustar(alvo)
	_desligar_nevoa()
	var h := _heroi()
	var r := PackedVector2Array()
	var minha_cid := _cidade_de(h)
	var cid_alvo := _cidade_de(alvo)
	# dentro da mesma cidade (ou logo ali fora dela): direto, a leitura dos prédios dá o caminho
	if (not minha_cid.is_empty() or not cid_alvo.is_empty()) and _na_volta(minha_cid if cid_alvo.is_empty() else cid_alvo, h, alvo):
		r.append(alvo)
		return _contornar(r)
	if (h.distance_to(alvo) < PERTO and not _cruza_rio(h, alvo)) or astar.get_point_count() == 0: # perto com rio no meio: pela ponte
		r.append(alvo)
		return _contornar(r)
	var ts := Time.get_ticks_usec()
	var a := _boca_da_cidade(minha_cid) # quem está na cidade sai (e quem vai, entra) pela estradinha dela
	var b := _boca_da_cidade(cid_alvo)
	if a < 0:
		a = _mais_perto_seco(h)
	if b < 0:
		b = _mais_perto_seco(alvo)
	if Engine.has_meta("lentidao"):
		Engine.get_meta("lentidao").ev("rota:seco", ts)
	r = astar.get_point_path(a, b)
	if r.is_empty() and a >= 0: # sem estrada até lá (a névoa fechada corta a rede): vai pela estrada até onde dá, nunca reto
		r = astar.get_point_path(a, _alcancavel_mais_perto(a, alvo))
	# já está na estrada um pouco à frente do ponto mais perto: não volta para trás
	if r.size() >= 2 and h.distance_to(r[1]) < r[0].distance_to(r[1]) and not _cruza_rio(h, r[1]):
		r.remove_at(0)
	# o lugar fica entre os dois últimos pontos: sai da estrada antes, sem ir até o fim e voltar
	if r.size() >= 2 and alvo.distance_to(r[r.size() - 2]) < r[r.size() - 1].distance_to(r[r.size() - 2]) and not _cruza_rio(r[r.size() - 2], alvo):
		r.remove_at(r.size() - 1)
	r.append(alvo)
	var tc := Time.get_ticks_usec()
	r = _contornar(r)
	if Engine.has_meta("lentidao"):
		Engine.get_meta("lentidao").ev("rota:contornar", tc)
	return r

# Todo autopath vai pelos caminhos (André 2026-11-12: "qualquer coisa que seja no autopath eu tenho que ir pelos
# caminhos, por mais que seja mais longo; a única forma de cortar caminho é no controle manual"). Antes, quando o AStar
# não achava rota (a névoa de uma região fechada separava a rede em pedaços), a rota virava uma linha reta até o lugar,
# pelo meio do mato. Agora: o ponto da rede ligado ao do herói (andando só pelas estradas abertas) mais perto do lugar.
func _alcancavel_mais_perto(a: int, alvo: Vector2) -> int:
	var visto := {a: true}
	var fila: Array = [a]
	var melhor := a
	var md: float = astar.get_point_position(a).distance_to(alvo)
	var k := 0
	while k < fila.size():
		var u: int = fila[k]
		k += 1
		for v in astar.get_point_connections(u):
			if visto.has(v) or astar.is_point_disabled(v):
				continue
			visto[v] = true
			fila.append(v)
			var d: float = astar.get_point_position(v).distance_to(alvo)
			if d < md:
				md = d
				melhor = v
	return melhor

# Contorno (André 2026-11-17: "o caminho pro Pedrão no AutoPath de carrinho tá horrível, de lobo também; eles ficam se
# batendo nas casinhas e não conseguem ir de jeito nenhum. Quero que qualquer NPC a gente consiga chegar de AutoPath").
# O trecho fora da estrada (do herói até a estrada e da estrada até o lugar) era uma linha reta: com o NPC a 30 m da rua
# (Pedrão, Malaquias, as bancas do Rio Claro) ela passava por cima de casa, pedra e árvore, e o herói ficava empurrando a
# parede. A rede também passa pelo meio do poço da praça (as ruas das casas acabam no centro dela). Agora cada trecho
# da rota que bate em algo vira um desvio: uma grade pequena (DESVIO_CEL m) em volta do trecho, sem as casas, pedras
# altas, árvores, obstáculos, borda do mapa e névoa fechada, e o caminho mais curto por ela (AStarGrid2D), com folga
# para o lobo e o carrinho (DESVIO_FOLGA m; se não passa, tenta com a folga de quem anda a pé). Nada preso ao mapa de
# hoje: vale para qualquer NPC, lugar e estrada nova.
const DESVIO_FOLGA := 0.95 # m do centro do herói até a borda do que bate (o carrinho tem ~0,9 m de meia largura)
const DESVIO_FOLGA_PE := 0.45 # m: a pé (e na estrada, que já é limpa: só o poço e afins pegam)
const DESVIO_CEL := 0.9 # m: lado de cada quadrado da grade do desvio
const DESVIO_MARGEM := 7.0 # m em volta do trecho que a grade cobre
const DESVIO_MAX := 4000 # quadrados no máximo (trecho longo: a grade fica mais grossa)
const PERTO_DESVIO := 3.0 # m: o desvio que não chega no lugar exato ainda vale se parar até aqui dele
const OLHA_DESVIO := 1.1 # m: no desvio o herói mira mais perto (não corta o canto da casa)
var _justo := PackedByteArray() # 1 = ponto da rota que é do desvio (direcao_auto mira mais perto)
var _planejada := PackedVector2Array() # a última rota de planejar (outra rota no ir: sem a mira curta)
var _alvo_livre := Vector2.INF
var _degrau := 0.45
var _carrinho := false # dirigindo o carrinho: até a água rasa é parede
var _desvio_ate := 0 # usec: prazo do desvio (hoje o prazo vai em _desvio_rodar; fica para quem lia)
var _h_ult := NAN # _livre: chão no ponto quando tem sólido perto (NAN = só o relevo) # o lugar marcado (o NPC é obstáculo, mas o fim do trecho sempre vale)

# dá para passar com o centro do herói em p, com folga r até a borda do que bate. Chamada milhares de vezes por rota:
# só olha as casas das grades de perto (andar.gd obst e mata, terreno.gd solidos_em), sem criar lista nova
const _VOLTA5 := [Vector2.ZERO, Vector2(1, 0), Vector2(-1, 0), Vector2(0, 1), Vector2(0, -1)]
func _livre(p: Vector2, r: float) -> bool:
	return _livre_fixo(p, r) and not _movel_bate(p, r)

# carrinho parado no meio (André 2026-12-23: "se estiver em autopath e tem carrinho quebrado na estrada o jogador trava
# em vez de desviar"): os carrinhos do mundo (terreno.gd moveis, o meu que eu dirijo fica fora) são sólidos para o
# andar.gd, mas a rota não os via e seguia reto por dentro. Muda a cada quadro, então fica fora do _cache
func _movel_bate(p: Vector2, r: float) -> bool:
	var T = m.terreno
	if T.moveis.is_empty():
		return false
	for d in _VOLTA5:
		var x: float = p.x + d.x * r
		var z: float = p.y + d.y * r
		var h: float = T.movel_em(x, z)
		if h > -INF and h > T.chao_relevo(x, z) + _degrau:
			return true
	return false

func _livre_fixo(p: Vector2, r: float) -> bool:
	var mv = m.mov
	var T = m.terreno
	if not _dentro_do_mapa(p):
		return false
	if m.nevoa and m.nevoa.fechado(p.x, p.y):
		return false
	# água funda: o carrinho não entra (andar.gd passo_veiculo: lago com mais de 0,3 m para); a pé e de lobo dá a volta
	# pela margem quando tem (André 2026-11-17: "qualquer autopath que cruze o grande lago me joga pra nadar podendo dar a
	# volta e ir beirando o lago"). Se não tem volta por terra perto, a rota segue pela água como antes (nada a nado).
	var L: Dictionary = m.terreno.no_lago(p.x, p.y)
	if not L.is_empty() and float(L.fundo) > (0.25 if _carrinho else 0.5) and not m.terreno.na_ponte(p.x, p.y) and not m.terreno.na_cais(p.x, p.y):
		return false
	if m.terreno.no_rio(p.x, p.y): # rio: só pela ponte, também no trecho entre o herói e a estrada (25/12)
		return false
	# píer em pente (André 2026-12-16): o carrinho não entra no cais; a rota dele dá a volta por terra
	if _carrinho and m.terreno.na_cais(p.x, p.y, 0.9) and not (m.terreno.m.get("pente", {}) as Dictionary).is_empty():
		return false
	var perto_alvo := p.distance_squared_to(_alvo_livre) < 2.56
	for k in mv.perto_obstaculos(p.x, p.y):
		if perto_alvo and float(k.r) <= 0.31: # o próprio NPC (e quem está do lado dele)
			continue
		var rr: float = float(k.r) + r
		if Vector2(float(k.x), float(k.z)).distance_squared_to(p) < rr * rr:
			if k.has("veio") and mv.vazios.has(k.veio):
				continue
			return false
	if not mv.mata.is_empty():
		var ci := floori(p.x / 6.0)
		var cj := floori(p.y / 6.0)
		for a in range(ci - 1, ci + 2):
			for b in range(cj - 1, cj + 2):
				var c = mv.mata.get(Vector2i(a, b))
				if c == null:
					continue
				for k in c:
					var rr: float = float(k.r) + r
					if Vector2(float(k.x), float(k.z)).distance_squared_to(p) < rr * rr:
						return false
	# casa, parede e pedra alta: debaixo do herói o chão não pode ter degrau maior que um passo (a beira da parede, da
	# casa ou da pedra). O piso de dentro da Casa do Comércio é chão: plano, entra-se pela porta (o A* confere o degrau
	# entre um quadrado e o outro). A ponte também é chão, com o degrau do lado dela (25/12: só se entra pela cabeceira).
	_h_ult = NAN
	var tem := false
	for d in _VOLTA5:
		if not T.solidos_em(p.x + d.x * r, p.y + d.y * r).is_empty():
			tem = true
			break
	if not tem:
		return true
	var lo := INF
	var hi := -INF
	var h0 := 0.0
	for d in _VOLTA5:
		var h := _chao_em(p.x + d.x * r, p.y + d.y * r)
		if d == Vector2.ZERO:
			h0 = h
		lo = minf(lo, h)
		hi = maxf(hi, h)
	if hi - lo > _degrau:
		return false
	_h_ult = h0
	return true

# _livre guardado por ponto da grade (refaz quando a névoa abre, um veio esgota/volta ou um sólido muda: prédio, peça, base)
var _cache := {} # Vector3(x, z, folga) -> chão (NAN = só relevo) ou INF (não passa)
var _cache_ver := ""
func _livre_cache(p: Vector2, r: float) -> bool:
	# o chão de AGORA (André 2026-12-23: "a cidade pode aparecer em qualquer lugar... se muda de lugar a cidade, o bot não
	# reconhece"): prédio novo, cidade ou base mudada de lugar e peça construída também refazem a conta guardada
	var ver := "%d|%d|%s|%d|%d" % [m.nevoa.feitas() if m.nevoa else 0, m.mov.vazios.size(), _carrinho, m.terreno.solidos_ver, m.mov.extras_ver]
	if ver != _cache_ver or _cache.size() > 150000:
		_cache = {}
		_cache_ver = ver
	var k := Vector3(p.x, p.y, r)
	var v = _cache.get(k)
	if v != null:
		_h_ult = NAN if is_inf(v) else v
		return not is_inf(v) and not _movel_bate(p, r)
	var ok := _livre_fixo(p, r)
	_cache[k] = _h_ult if ok else INF
	return ok and not _movel_bate(p, r)

# borda do mapa numa grade de 1 m (andar.gd dentro_do_mapa com a folga de 2,2 m custa bastante e não muda)
var _dentro := {}
func _dentro_do_mapa(p: Vector2) -> bool:
	var k := Vector2i(floori(p.x), floori(p.y))
	var v = _dentro.get(k)
	if v == null:
		v = m.mov.dentro_do_mapa(k.x + 0.5, k.y + 0.5, 2.2)
		_dentro[k] = v
	return v

# chão em (x, z): o relevo ou o topo do sólido (casa, pedra, piso) mais alto ali
func _chao_em(x: float, z: float) -> float:
	var T = m.terreno
	var h: float = T.chao_relevo(x, z)
	for so in T.solidos_em(x, z):
		h = maxf(h, T.altura_na(so, x, z))
	return h

func _reto_livre(a: Vector2, b: Vector2, r: float) -> bool:
	var n: int = max(1, ceili(a.distance_to(b) / 0.4))
	var passo := a.distance_to(b) / n
	var h := _chao_rampa(a)
	for s in range(1, n + 1):
		var p := a.lerp(b, float(s) / n)
		if not _livre(p, r) or _rente_ao_rio(p):
			return false
		var h1 := _chao_rampa(p)
		if h1 - h > _rampa_max() / RAMPA_FOLGA * RAMPA_RETA * passo:
			return false
		h = h1
	return true

# barranco (25/12: saindo de perto da ponte o herói parava na beira do rio): o andar.gd não deixa subir encosta mais íngreme
# que "ingreme"; o desvio dá a volta por onde sobe. Descer pode. Em cima da ponte vale a tábua, não o leito
const RAMPA_FOLGA := 0.85
const RAMPA_RETA := 0.65 # em linha reta só ladeira mais mansa (o cavalo corta a curva e encosta no íngreme)
const RAMPA_CUSTO := 4.0 # quanto a ladeira forte pesa a mais no desvio: prefere a volta mansa ao ziguezague
func _rampa_max() -> float:
	return float(m.mundo.get("ingreme", 1.0)) * RAMPA_FOLGA

# a menos de RIO_RENTE m da água do rio: a linha reta não passa ali (o herói corta a curva e caía na água)
const RIO_RENTE := 2.0
func _rente_ao_rio(p: Vector2) -> bool:
	for d in [Vector2(RIO_RENTE, 0), Vector2(-RIO_RENTE, 0), Vector2(0, RIO_RENTE), Vector2(0, -RIO_RENTE)]:
		if _no_rio(p + d):
			return not m.terreno.na_ponte(p.x, p.y)
	return false

func _chao_rampa(p: Vector2) -> float:
	return _chao_em(p.x, p.y) if m.terreno.na_ponte(p.x, p.y) else m.terreno.chao_relevo(p.x, p.y)

# caminho de a até b pela grade do desvio, sem o a e com o b; vazio se não tem. A* com os quadrados conferidos só
# quando ele chega neles (no campo aberto ele quase não sai da linha reta: poucos quadrados para conferir)
const _VIZ8 := [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 1), Vector2i(1, -1), Vector2i(-1, 1), Vector2i(-1, -1)]
func _desvio(a: Vector2, b: Vector2, r: float, margem := DESVIO_MARGEM) -> PackedVector2Array:
	var st := _desvio_novo(a, b, r, margem)
	_desvio_rodar(st, 1 << 62)
	return st.res

# o desvio em partes (caminho automático travando em cerca e casa, André 2026-12-07): o prazo do #1218 cortava o desvio no
# meio e o trecho ficava reto, por cima da casa. Agora a conta guarda onde parou e continua no quadro seguinte
func _desvio_novo(a: Vector2, b: Vector2, r: float, margem := DESVIO_MARGEM) -> Dictionary:
	var cel := DESVIO_CEL
	var lo := Vector2(minf(a.x, b.x), minf(a.y, b.y)) - Vector2(margem, margem)
	var hi := Vector2(maxf(a.x, b.x), maxf(a.y, b.y)) + Vector2(margem, margem)
	while ((hi.x - lo.x) / cel) * ((hi.y - lo.y) / cel) > DESVIO_MAX:
		cel *= 1.25
	lo = (lo / cel).floor() * cel # grade presa no mundo: o mesmo quadrado tem a mesma conta em todo desvio (_cache)
	var nx: int = ceili((hi.x - lo.x) / cel) + 1
	var nz: int = ceili((hi.y - lo.y) / cel) + 1
	var ia := Vector2i(clampi(roundi((a.x - lo.x) / cel), 0, nx - 1), clampi(roundi((a.y - lo.y) / cel), 0, nz - 1))
	var ib := Vector2i(clampi(roundi((b.x - lo.x) / cel), 0, nx - 1), clampi(roundi((b.y - lo.y) / cel), 0, nz - 1))
	var h0 := Vector2(ia - ib).length()
	var heap_c: Array[Vector2i] = [ia]
	return {"a": a, "b": b, "r": r, "cel": cel, "lo": lo, "nx": nx, "nz": nz, "ia": ia, "ib": ib,
		"livre": {ia: true, ib: true}, # quadrado -> passa (conferido uma vez só)
		"exato": m.terreno.na_ponte(b.x, b.y), # do lado da ponte (ou embaixo dela) não é em cima: tem que chegar pela cabeceira
		"ramp": {}, # quadrado -> chão, para não subir barranco
		"alt": {}, # quadrado -> chão (só onde tem sólido perto; os outros são relevo)
		"g": {ia: 0.0}, "de": {}, "fechado": {}, "heap_f": PackedFloat32Array([h0]), "heap_c": heap_c, "abertos": 0,
		"melhor": ia, # quadrado mais perto do fim que deu para alcançar (NPC atrás do balcão: chega na frente dele)
		"melhor_h": h0, "feito": false, "res": PackedVector2Array()}

# roda o desvio até acabar (true, caminho em st.res: vazio se não tem) ou até o relógio passar de ate (false, continua depois)
func _desvio_rodar(st: Dictionary, ate: int) -> bool:
	if st.feito:
		return true
	var a: Vector2 = st.a
	var b: Vector2 = st.b
	var r: float = st.r
	var cel: float = st.cel
	var lo: Vector2 = st.lo
	var nx: int = st.nx
	var nz: int = st.nz
	var ia: Vector2i = st.ia
	var ib: Vector2i = st.ib
	var livre: Dictionary = st.livre
	var alt: Dictionary = st.alt
	var g: Dictionary = st.g
	var de: Dictionary = st.de
	var fechado: Dictionary = st.fechado
	var heap_f: PackedFloat32Array = st.heap_f
	var heap_c: Array[Vector2i] = st.heap_c
	var abertos: int = st.abertos
	var melhor: Vector2i = st.melhor
	var melhor_h: float = st.melhor_h
	var ramp: Dictionary = st.ramp
	var sobe := _rampa_max() * cel
	var hf := func(c: Vector2i) -> float: return Vector2(c - ib).length()
	while not heap_c.is_empty() and abertos < DESVIO_MAX:
		# FPS (toque no mapa lento, 2026-12-03): o prazo de _contornar (0,15 s pela rota toda) só era olhado entre um trecho e
		# outro; um desvio grande sozinho (4.000 quadrados, de novo com a volta maior) passava de 1 s no celular. Agora o
		# desvio também para no prazo e o trecho fica como ficava quando o prazo acabava (reto)
		if abertos & 31 == 0 and Time.get_ticks_usec() > ate: # guarda onde parou (PackedFloat32Array é cópia: volta no st)
			st.heap_f = heap_f
			st.abertos = abertos
			st.melhor = melhor
			st.melhor_h = melhor_h
			return false
		# tira o menor
		var u: Vector2i = heap_c[0]
		var n_ult := heap_c.size() - 1
		heap_f[0] = heap_f[n_ult]
		heap_c[0] = heap_c[n_ult]
		heap_f.resize(n_ult)
		heap_c.resize(n_ult)
		var k := 0
		while true:
			var l := 2 * k + 1
			var rr := l + 1
			var mn := k
			if l < n_ult and heap_f[l] < heap_f[mn]:
				mn = l
			if rr < n_ult and heap_f[rr] < heap_f[mn]:
				mn = rr
			if mn == k:
				break
			var tf := heap_f[k]
			heap_f[k] = heap_f[mn]
			heap_f[mn] = tf
			var tc: Vector2i = heap_c[k]
			heap_c[k] = heap_c[mn]
			heap_c[mn] = tc
			k = mn
		if fechado.has(u):
			continue
		fechado[u] = true
		abertos += 1
		if u == ib:
			break
		var hu_b: float = hf.call(u)
		if hu_b < melhor_h:
			melhor_h = hu_b
			melhor = u
			if melhor_h * cel <= 1.3 and not st.exato: # já está do lado (NPC dentro da banca): não precisa procurar mais
				break
		var gu: float = g[u]
		for dv in _VIZ8:
			var v: Vector2i = u + dv
			if v.x < 0 or v.y < 0 or v.x >= nx or v.y >= nz or fechado.has(v):
				continue
			if not livre.has(v):
				livre[v] = _livre_cache(lo + Vector2(v) * cel, r)
				if not is_nan(_h_ult):
					alt[v] = _h_ult
			if not livre[v]:
				continue
			if not ramp.has(u):
				ramp[u] = _chao_rampa(lo + Vector2(u) * cel)
			if not ramp.has(v):
				ramp[v] = _chao_rampa(lo + Vector2(v) * cel)
			var reta: float = 1.41421 if dv.x != 0 and dv.y != 0 else 1.0
			var lad: float = (ramp[v] - ramp[u]) / (sobe * reta) # 1 = o máximo que se sobe
			if lad > 1.0:
				continue
			# degrau entre os dois quadrados (subir no piso alto, no telhado ou na pedra não vale)
			if alt.has(u) or alt.has(v):
				var hu: float = alt[u] if alt.has(u) else ramp[u]
				var hv: float = alt[v] if alt.has(v) else ramp[v]
				if absf(hv - hu) > _degrau:
					continue
			if dv.x != 0 and dv.y != 0: # diagonal só sem quina no meio
				var c1 := Vector2i(u.x + dv.x, u.y)
				var c2 := Vector2i(u.x, u.y + dv.y)
				if not livre.has(c1):
					livre[c1] = _livre_cache(lo + Vector2(c1) * cel, r)
				if not livre.has(c2):
					livre[c2] = _livre_cache(lo + Vector2(c2) * cel, r)
				if not livre[c1] or not livre[c2]:
					continue
			var ng: float = gu + reta * (1.0 + RAMPA_CUSTO * maxf(0.0, lad - 0.5))
			if ng < float(g.get(v, INF)):
				g[v] = ng
				de[v] = u
				# põe no monte
				var pos := heap_c.size()
				heap_c.append(v)
				heap_f.append(ng + hf.call(v))
				while pos > 0:
					var pai := (pos - 1) >> 1
					if heap_f[pai] <= heap_f[pos]:
						break
					var tf2 := heap_f[pai]
					heap_f[pai] = heap_f[pos]
					heap_f[pos] = tf2
					var tc2: Vector2i = heap_c[pai]
					heap_c[pai] = heap_c[pos]
					heap_c[pos] = tc2
					pos = pai
	st.feito = true
	st.heap_f = PackedFloat32Array()
	st.heap_c = [] as Array[Vector2i]
	var fim := ib
	if not de.has(ib):
		# não chega no lugar exato: vai até o mais perto que dá, se for perto (o resto o herói tenta e para ali)
		if st.exato or melhor == ia or melhor_h * cel > PERTO_DESVIO:
			return true
		fim = melhor
	var ids: Array[Vector2i] = [fim]
	while ids[ids.size() - 1] != ia:
		ids.append(de[ids[ids.size() - 1]])
	ids.reverse()
	# puxa o fio: de cada ponto, vai reto até o mais longe que dá sem bater
	var pts: Array = [a]
	for k in range(1, ids.size() - 1):
		pts.append(lo + Vector2(ids[k]) * cel)
	if fim != ib:
		pts.append(lo + Vector2(fim) * cel)
	pts.append(b)
	var out := PackedVector2Array()
	var k0 := 0
	while k0 < pts.size() - 1:
		var k1: int = k0 + 1
		# puxar o fio custa (cada tentativa confere a linha toda): passou do prazo, segue pelos quadrados mesmo (FPS: no Poco
		# 462 ms num toque, 2026-12-08)
		while k1 + 1 < pts.size() and Time.get_ticks_usec() < ate and _reto_livre(pts[k0], pts[k1 + 1], r * 0.9):
			k1 += 1
		# pontos a cada ~1 m: com a mira curta o herói segue a linha (não corta o canto)
		var A: Vector2 = pts[k0]
		var B: Vector2 = pts[k1]
		var n: int = max(1, ceili(A.distance_to(B) / 1.0))
		for s in range(1, n + 1):
			out.append(A.lerp(B, float(s) / n))
		k0 = k1
	st.res = out
	return true

# troca cada trecho da rota que bate em algo pelo desvio (o primeiro trecho sai do herói)
func _contornar(r: PackedVector2Array) -> PackedVector2Array:
	_justo = PackedByteArray()
	_pend_plan = []
	if r.is_empty() or m.heroi == null or m.mov == null or m.terreno == null:
		_justo.resize(r.size())
		return r
	_alvo_livre = r[r.size() - 1]
	_degrau = float(m.mundo.get("subida", {}).get("degrau", 0.45))
	_carrinho = str(m.mov.veiculo.get("k", "")) == "carrinho"
	var T = m.terreno
	_cid_plan = -1
	var h0 := _heroi()
	var ta: int = T.terra_id(h0.x, h0.y) if not T.mundo_g.is_empty() else 0
	var tb: int = T.terra_id(_alvo_livre.x, _alvo_livre.y) if not T.mundo_g.is_empty() else 0
	if ta > 0 and tb > 0 and ta != tb: # outro continente: o "Ir" nem sai (bloqueio)
		_justo.resize(r.size())
		return r
	var t0 := Time.get_ticks_usec()
	# 0,1 s para a rota toda (era 0,15; 2026-12-08: no Poco o toque passava de 0,4 s); o que não deu fica pendente e
	# termina andando (_pendentes_rodar)
	var ate := t0 + int(100000 / lento)
	var out := PackedVector2Array()
	var justo := PackedByteArray()
	var pend: Array = []
	var a := _heroi()
	# a cidade perto entra já com o caminho lido dos prédios de agora (rota_cidade.gd); a longe fica reta até o herói chegar
	var da_cid := PackedByteArray() # 1 = ponto da cidade, 2 = da cidade e rente a parede
	da_cid.resize(r.size())
	if _cid_perto() and cid.passo(t0 + int(CID_TOQUE / lento)):
		var tr := _trecho_da_cidade(a, r, 0)
		if not tr.is_empty():
			r = tr.pts
			da_cid = tr.marca
		_cid_plan = cid.ver
	var ultimo := r.size() - 1
	var pulou := false
	for k in r.size():
		var b: Vector2 = r[k]
		if da_cid[k] > 0:
			out.append(b)
			justo.append(da_cid[k] - 1)
			a = b
			pulou = false
			continue
		if not _cidade_de(b).is_empty() or (k == 0 and not _cidade_de(a).is_empty()): # a leitura da cidade resolve (_cidade_rodar)
			out.append(b)
			justo.append(0)
			a = b
			pulou = false
			continue
		# ponto da rede dentro de algo (as ruas das casas acabam no meio do poço da praça): pula, o desvio dá a volta
		if k < ultimo and Time.get_ticks_usec() < ate and not _livre(b, DESVIO_FOLGA_PE):
			pulou = true
			continue
		# fora da estrada (o primeiro e o último trecho, ou um pulo longo): folga do carrinho; na estrada, a de quem anda
		var fora: bool = pulou or k == 0 or k == ultimo or a.distance_to(b) > PASSO * 1.6
		pulou = false
		var feito := false
		# na estrada (pontos a 2 m) só o ponto conta (acima): a linha entre dois pontos da rua não precisa de conferência
		if fora:
			var pj := _perna_nova(a, b)
			if Time.get_ticks_usec() < ate and _perna_rodar(pj, ate):
				if not pj.res.is_empty():
					for q in pj.res:
						out.append(q)
						justo.append(1)
					feito = true
			else: # o prazo acabou: o trecho fica reto por enquanto e o desvio termina enquanto o herói anda
				pj.de = out.size()
				pj.k = out.size()
				pend.append(pj)
		if not feito:
			out.append(b)
			justo.append(0)
		a = b
	# vai e volta (a rota chega na ponta da rua de uma casa e volta): corta o bico se o atalho está livre
	var mexeu := true
	while mexeu and out.size() >= 3 and Time.get_ticks_usec() < ate + int(20000 / lento):
		mexeu = false
		var k := 1
		while k < out.size() - 1:
			var ida: Vector2 = out[k] - out[k - 1]
			var volta: Vector2 = out[k + 1] - out[k]
			if ida.dot(volta) < 0.0 and not _tem_pendente(pend, k) and _cidade_de(out[k]).is_empty() and _reto_livre(out[k - 1], out[k + 1], DESVIO_FOLGA_PE):
				out.remove_at(k)
				justo.remove_at(k)
				for pj in pend:
					if pj.k > k:
						pj.k -= 1
						pj.de -= 1
				mexeu = true
			else:
				k += 1
	_justo = justo
	_planejada = out
	_pend_plan = pend
	return out

# ---------- cidade do clã: a leitura dos prédios (rota_cidade.gd; André 2026-12-25) ----------
# O caminho dentro da cidade sai de uma grade com os prédios como estão AGORA, não da linha reta com desvios nem de uma
# planta guardada. A grade é lida em pedaços por quadro quando o herói chega a CID_PERTO m da cidade (uma só na memória;
# longe, nada é lido) e só relê o que mudar. Mudou um prédio em cima do caminho: o trecho sai de novo dali.
const RotaCidade = preload("res://rota_cidade.gd")
const CID_PERTO := 40.0 # m do limite da cidade: começa a ler
const CID_LONGE := 80.0 # m: larga a leitura
const CID_QUADRO := 1500 # usec por quadro lendo, sem ninguém esperando
const CID_ESPERA := 8000 # usec por quadro com o herói esperando a leitura
const CID_TOQUE := 30000 # usec no toque do "Ir" (quase sempre já está lida)
var cid = null # rota_cidade.gd
var _cid_t := 0.0
var _cid_ver := -1 # a leitura com que a rota de agora foi conferida (-1 = ainda não)
var _cid_plan := -1 # a da última rota de planejar
var _cid_espera := false # o herói está parado esperando a leitura
var _evita: Array = [] # do último caminho novo: _bloq e a gente parada perto
var _bloq: Array = [] # onde travou nesta viagem ([lugar, raio]): o caminho novo passa por outro lado

# a cidade (base_cla.bases) em que p está, com folga; {} = nenhuma
func _cidade_de(p: Vector2, folga := 4.0) -> Dictionary:
	var bc = m.get("base_cla")
	if bc == null:
		return {}
	for B in bc.bases:
		var c = B.get("cid")
		if c is Dictionary and c.has("raio"):
			var d := float(c.raio) + folga
			var dx: float = float(B.x) - p.x
			var dz: float = float(B.z) - p.y
			if dx * dx + dz * dz <= d * d:
				return B
	return {}

# os dois lugares ficam na cidade B ou até CID_VOLTA m do limite dela, sem rio no meio
const CID_VOLTA := 30.0
func _na_volta(B: Dictionary, a: Vector2, b: Vector2) -> bool:
	return str(_cidade_de(a, CID_VOLTA).get("k", "")) == str(B.k) and str(_cidade_de(b, CID_VOLTA).get("k", "")) == str(B.k) and not _cruza_rio(a, b)

# o ponto da rede onde a estradinha da cidade B começa (no limite dela); -1 = sem cidade ou sem estradinha ligada à rede
func _boca_da_cidade(B: Dictionary) -> int:
	var ids: PackedInt64Array = _bases.get(str(B.get("k", "")), PackedInt64Array())
	if ids.size() < 2 or not astar.has_point(ids[0]) or astar.get_point_connections(ids[ids.size() - 1]).size() < 2:
		return -1
	return ids[0]

# escolhe a cidade para ler: a mais perto do herói, até CID_PERTO m do limite dela
func _cid_perto() -> bool:
	if cid == null:
		cid = RotaCidade.new(m)
	var p := _heroi()
	var bc = m.get("base_cla")
	var melhor := {}
	var md := CID_PERTO
	for B in (bc.bases if bc != null else []):
		var c = B.get("cid")
		if c is Dictionary and c.has("raio"):
			var d := Vector2(float(B.x), float(B.z)).distance_to(p) - float(c.raio)
			if d < md:
				md = d
				melhor = B
	if melhor.is_empty():
		if cid.id != "" and cid.centro.distance_to(p) > cid.raio + CID_LONGE:
			cid.soltar()
		return false
	cid.escolher(melhor, str(m.mov.veiculo.get("k", "")) == "carrinho")
	return true

# onde a reta de a até b cruza o limite da leitura (de fora para dentro: entra = true)
func _na_borda(a: Vector2, b: Vector2, entra: bool) -> Vector2:
	var t := Geometry2D.segment_intersects_circle(a if entra else b, b if entra else a, cid.centro, cid.raio + 4.0)
	if t < 0.0:
		return a if entra else b
	return a.lerp(b, t) if entra else b.lerp(a, t)

# troca a parte da rota (a, depois r[de..]) que passa pela cidade lida pelo caminho da grade. {} = nada a trocar.
# {pts, marca (0 = de antes, 1 = da cidade, 2 = da cidade e rente a parede), p0, p1 (pontos de r que saíram), n (quantos entraram)}
func _trecho_da_cidade(a: Vector2, r: PackedVector2Array, de: int, extras: Array = []) -> Dictionary:
	var n := r.size() - de
	if n <= 0:
		return {}
	var L := PackedVector2Array([a])
	L.append_array(r.slice(de))
	var i0 := -1 # primeiro e último ponto de L dentro da leitura
	var i1 := -1
	for k in L.size():
		if cid.dentro(L[k]):
			if i0 < 0:
				i0 = k
			i1 = k
	var pa: Vector2
	var pb: Vector2
	if i0 < 0: # nenhum ponto dentro: uma perna comprida pode atravessar
		for k in range(1, L.size()):
			if L[k - 1].distance_to(L[k]) > PASSO * 1.6 and Geometry2D.get_closest_point_to_segment(cid.centro, L[k - 1], L[k]).distance_to(cid.centro) < cid.raio:
				i0 = k
				i1 = k - 1
				break
		if i0 < 0:
			return {}
	pa = L[i0] if i0 == 0 else _na_borda(L[i0 - 1], L[i0], true)
	pb = L[i1] if i1 == L.size() - 1 else _na_borda(L[i1], L[i1 + 1], false)
	if i0 > 0 and i1 < L.size() - 1: # só passa por ela (estrada do lado): sem nada na frente, fica como está
		var bate := false
		for k in range(i0, i1 + 2):
			if not cid.livre(pa if k == i0 else L[k - 1], pb if k == i1 + 1 else L[k]):
				bate = true
				break
		if not bate:
			return {}
	var c: Dictionary = cid.caminho(pa, pb, extras)
	if c.pts.is_empty() or (not c.chega and i1 < L.size() - 1): # sem saída para aquele lado: a rota de antes
		return {}
	var pts := r.slice(0, de)
	var marca := PackedByteArray()
	if i0 > 0:
		pts.append_array(L.slice(1, i0))
		pts.append(pa)
	marca.resize(pts.size())
	var p0 := de + maxi(i0 - 1, 0)
	pts.append_array(c.pts)
	for q in c.justo:
		marca.append(q + 1)
	pts.append_array(L.slice(i1 + 1))
	marca.resize(pts.size())
	return {"pts": pts, "marca": marca, "p0": p0, "p1": de + i1, "n": pts.size() - (L.size() - 1 - i1) - p0}

# põe na rota de agora o caminho da cidade, do herói para a frente; false = nada mudou
func _cidade_na_rota(extras: Array = []) -> bool:
	var tr := _trecho_da_cidade(_heroi(), caminho, i, extras)
	if tr.is_empty():
		return false
	var tem := _justo.size() == caminho.size()
	var nj := PackedByteArray()
	nj.resize(tr.pts.size())
	var delta: int = tr.pts.size() - caminho.size()
	for k in nj.size():
		if k >= int(tr.p0) and k < int(tr.p0) + int(tr.n):
			nj[k] = maxi(0, tr.marca[k] - 1)
		elif tem:
			nj[k] = _justo[k if k < int(tr.p0) else k - delta]
	# os desvios ainda na conta: os de dentro do trecho trocado saem, os de depois andam junto
	var fica: Array = []
	for pj in _pend:
		if int(pj.k) < int(tr.p0):
			fica.append(pj)
		elif int(pj.de) > int(tr.p1):
			pj.de += delta
			pj.k += delta
			fica.append(pj)
	_pend = fica
	_justo = nj
	caminho = tr.pts
	return true

# o trecho que falta da rota ainda está livre na leitura de agora?
func _cidade_livre() -> bool:
	var a := _heroi()
	for k in range(i, caminho.size()):
		if cid.dentro(a) and cid.dentro(caminho[k]) and not cid.livre(a, caminho[k]) and k > i:
			return false
		a = caminho[k]
	return true

# a cada quadro: lê a cidade perto e deixa a rota em dia com ela; true = o herói espera a leitura
func _cidade_rodar(dt: float) -> bool:
	_cid_t -= dt
	if _cid_t <= 0.0:
		_cid_t = 0.25
		_cid_perto()
	if cid == null or cid.id == "":
		return false
	var espera: bool = ativo and cid.dentro(_heroi()) and (_cid_ver < 0 or not cid.pronta)
	if not cid.passo(Time.get_ticks_usec() + int((CID_ESPERA if espera else CID_QUADRO) / lento)):
		return espera
	if ativo and not caminho.is_empty() and cid.ver != _cid_ver:
		if _cid_ver < 0 or not _cidade_livre():
			_cidade_na_rota()
		_cid_ver = cid.ver
	return false

# travou dentro da cidade em algo que a leitura não tem (gente parada, carrinho): caminho novo sem passar por ali
func _cidade_travou(p: Vector2) -> bool:
	if cid == null or not cid.pronta or not cid.dentro(p) or _bloq.size() >= 6:
		return false
	var fim: Vector2 = caminho[caminho.size() - 1]
	if p.distance_to(fim) < 1.6:
		return false
	var d: Vector2 = caminho[mini(i, caminho.size() - 1)] - p
	_bloq.append([p + d.normalized() * 0.8, 0.5])
	_evita = _bloq + _parados(p, fim)
	return _cidade_na_rota(_evita)

# gente e carrinhos parados perto, como [lugar, raio]
func _parados(p: Vector2, fim: Vector2) -> Array:
	var l: Array = []
	for o in m.mov.outros:
		var q := Vector2(o.x, o.z)
		if q.distance_to(p) < 12.0 and q.distance_to(fim) > 1.0:
			l.append([q, 0.6])
	for mv in m.terreno.moveis:
		var q := Vector2(float(mv.x), float(mv.z))
		if q.distance_to(p) < 20.0:
			l.append([q, sqrt(float(mv.r2)) + 0.3])
	return l

func _tem_pendente(pend: Array, k: int) -> bool:
	for pj in pend:
		if pj.k == k:
			return true
	return false

# um trecho da rota com desvio: tenta a folga do carrinho, a de quem anda e a volta maior, nessa ordem (como antes)
var _pend_plan: Array = [] # trechos que a última rota de planejar deixou para depois
var _pend: Array = [] # os da rota de agora (caminho), em ordem; o herói espera no começo de um que ainda não acabou
var _retentou := 0 # travou: refaz o desvio dali (no máximo 2 vezes por ponto da rota)
var _retentou_i := -1
var _retentou_p := Vector2.INF # onde o herói estava na última volta: a rota que o desvio refaz muda o i, o lugar não
var lento := 1.0 # só nos testes: finge um celular N vezes mais lento (os prazos ficam N vezes menores)
const PEND_QUADRO := 4000 # usec por quadro para terminar os desvios pendentes (andando)
const PEND_ESPERA := 20000 # usec por quadro com o herói parado esperando o desvio
func _perna_nova(a: Vector2, b: Vector2) -> Dictionary:
	return {"a": a, "b": b, "t": 0, "sub": null, "feito": false, "res": PackedVector2Array(), "de": -1, "k": -1,
		"alvo": _alvo_livre, "degrau": _degrau, "carrinho": _carrinho}

func _perna_rodar(pj: Dictionary, ate: int) -> bool:
	if pj.feito:
		return true
	_alvo_livre = pj.alvo
	_degrau = pj.degrau
	_carrinho = pj.carrinho
	var tent := [[DESVIO_FOLGA, DESVIO_MARGEM], [DESVIO_FOLGA_PE, DESVIO_MARGEM], [DESVIO_FOLGA_PE, DESVIO_MARGEM * 2.5]]
	if _cruza_rio(pj.a, pj.b): # curva do rio no meio: procura mais longe antes de ir pela água
		tent.append([DESVIO_FOLGA_PE, DESVIO_MARGEM * 6.0])
	while int(pj.t) < tent.size():
		var folga: float = tent[pj.t][0]
		if pj.sub == null:
			if Time.get_ticks_usec() > ate:
				return false
			if pj.t < 2 and _reto_livre(pj.a, pj.b, folga): # dá reto: sem desvio
				break
			pj.sub = _desvio_novo(pj.a, pj.b, folga, tent[pj.t][1])
		if not _desvio_rodar(pj.sub, ate):
			return false
		if not pj.sub.res.is_empty():
			pj.res = pj.sub.res
			break
		pj.sub = null
		pj.t += 1
	pj.sub = null
	pj.feito = true
	return true

# termina os desvios pendentes da rota de agora, um pouco por quadro, e põe cada um no lugar do trecho reto
func _pendentes_rodar() -> void:
	while not _pend.is_empty():
		var pj: Dictionary = _pend[0]
		var esperando: bool = i >= int(pj.de)
		if not _perna_rodar(pj, Time.get_ticks_usec() + int((PEND_ESPERA if esperando else PEND_QUADRO) / lento)):
			return
		_pend.pop_front()
		var de: int = pj.de
		var k: int = pj.k
		if pj.res.is_empty() or k >= caminho.size() or de < 0 or de > k:
			continue
		var res: PackedVector2Array = pj.res
		res[res.size() - 1] = caminho[k] # a missão muda o fim (para 1,5 m antes do NPC)
		var novo := caminho.slice(0, de)
		novo.append_array(res)
		novo.append_array(caminho.slice(k + 1))
		var tem_justo := _justo.size() == caminho.size()
		if tem_justo:
			var nj := _justo.slice(0, de)
			var um := PackedByteArray()
			um.resize(res.size())
			um.fill(1)
			nj.append_array(um)
			nj.append_array(_justo.slice(k + 1))
			_justo = nj
		caminho = novo
		var delta: int = res.size() - (k - de + 1)
		for o in _pend:
			o.de += delta
			o.k += delta
		if i > de:
			i = de
		return # um por quadro

# metros da rota a partir do herói (para o botão mostrar)
func comprimento(r: PackedVector2Array, de := 0) -> float:
	if r.is_empty():
		return 0.0
	var t: float = _heroi().distance_to(r[min(de, r.size() - 1)])
	for k in range(de + 1, r.size()):
		t += r[k - 1].distance_to(r[k])
	return t

# por que essa rota não dá ("" = dá): atravessar o mar para outro continente ou para a ilha só de barco ou navio
func bloqueio(r: PackedVector2Array) -> String:
	var T = m.terreno
	if T == null or r.is_empty() or T.mundo_g.is_empty():
		return ""
	var h := _heroi()
	var de: int = T.terra_id(h.x, h.y)
	var ate: int = T.terra_id(r[r.size() - 1].x, r[r.size() - 1].y)
	if de > 0 and ate > 0 and de != ate:
		return "Fica em outro continente: só de barco ou navio"
	var a := h
	for p in r:
		var n: int = max(1, ceili(a.distance_to(p) / AMOSTRA_MAR))
		for s in range(1, n + 1):
			var q: Vector2 = a.lerp(p, float(s) / n)
			if T.mar_fundo(q.x, q.y):
				return "O caminho passa pelo mar: só de barco ou navio"
		a = p
	return ""

func ir(r: PackedVector2Array, aviso := "Indo pela estrada", olha_ := OLHA, viagem_ := false) -> void:
	if r.is_empty() or m.heroi == null:
		return
	if viagem_:
		var porque := bloqueio(r)
		if porque != "":
			parar()
			m.hud.aviso(porque)
			return
	viagem = viagem_
	a_pe = false
	_seco = SECO_MONTA # a viagem já começa no lobo (se der)
	_confere_agua = 0.0
	caminho = r
	if r.size() != _planejada.size() or (r.size() > 1 and r[0] != _planejada[0]): # outra rota (a missão só muda o fim)
		_justo = PackedByteArray()
		_pend = []
	else:
		_pend = _pend_plan.duplicate()
	_cid_ver = _cid_plan if _justo.size() == r.size() else -1
	_bloq = []
	_evita = []
	_retentou = 0
	_retentou_i = -1
	_retentou_p = Vector2.INF
	i = 0
	ativo = true
	_t = 0.0
	_p0 = _heroi()
	olha = olha_
	if m.conversa:
		m.conversa.indo = null
	if m.trabalho and m.trabalho.coletando != null:
		m.trabalho.parar(true)
	if aviso != "":
		m.hud.aviso(aviso)

func parar(aviso := "") -> void:
	if not ativo:
		return
	ativo = false
	viagem = false
	caminho = PackedVector2Array()
	_pend = []
	if aviso != "":
		m.hud.aviso(aviso)

func destino():
	return caminho[caminho.size() - 1] if ativo and caminho.size() > 0 else null

# conversando com um NPC ou no modo construção: o herói fica parado e a viagem continua quando fechar
func pausado() -> bool:
	return (m.conversa != null and m.conversa.npc != null) or (m.construcao != null and m.construcao.camera_livre())

# para onde o herói anda sozinho (main.direcao_joystick), ou zero
# o carrinho não vira no lugar: um ponto perto que já ficou de lado ou para trás está dentro da curva dele, e ele ficava dando
# voltas em torno do ponto para sempre (25/12). Esse ponto já valeu: segue para o próximo
const CURVA_CARRINHO := 2.6 # m
func _dentro_da_curva(p: Vector2, q: Vector2) -> bool:
	if str(m.mov.veiculo.get("k", "")) != "carrinho":
		return false
	var d := q - p
	return d.length() < CURVA_CARRINHO and d.normalized().dot(Vector2(sin(m.mov.ry), cos(m.mov.ry))) < 0.5

func direcao_auto() -> Vector3:
	if not ativo or caminho.is_empty() or pausado():
		return Vector3.ZERO
	if _cid_espera or not _pend.is_empty() and i >= int(_pend[0].de): # o desvio deste trecho ainda está na conta: espera (não vai reto)
		return Vector3.ZERO
	var p := _heroi()
	var ultimo := caminho.size() - 1
	var mira: float = minf(olha, OLHA_DESVIO) if i < _justo.size() and _justo[i] == 1 else olha
	var na_cid: bool = cid != null and cid.pronta and cid.dentro(p)
	while i < ultimo and (p.distance_to(caminho[i]) < mira or _dentro_da_curva(p, caminho[i])):
		# na quina de um muro o próximo ponto está perto, mas do outro lado: só passa para ele quando dá para ir reto
		if na_cid and p.distance_to(caminho[i]) > 0.25 and (cid.muro(p, caminho[i + 1]) or RotaCidade.por_dentro(p, caminho[i + 1], _evita)):
			break
		i += 1
		mira = minf(olha, OLHA_DESVIO) if i < _justo.size() and _justo[i] == 1 else olha
	var d: Vector2 = caminho[i] - p
	if d.length() < 0.05:
		return Vector3.ZERO
	# trota (o máximo do joystick; com a disparada ligada corre) e chega andando no lugar marcado
	var forca: float = 0.55 if i == ultimo and d.length() < 3.0 else 1.0
	return Vector3(d.x, 0.0, d.y).normalized() * forca

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:rota", us_parte)
		if us_parte >= 1000:
			L_parte.ev("rota", t0_parte)

func _process_parte(dt: float) -> void:
	if _zonas_tarefa == -1:
		_zonas_comecar()
	elif _zonas_tarefa >= 0 and WorkerThreadPool.is_task_completed(_zonas_tarefa):
		WorkerThreadPool.wait_for_task_completion(_zonas_tarefa)
		_zonas_tarefa = -2
	if m.heroi == null:
		return
	_cid_espera = _cidade_rodar(dt)
	if not ativo:
		return
	# só o joystick tira do "Ir para" (André 2026-11-06): mochila, mapa, chat, menus e janelas ficam abertos
	# com o herói indo. Morrer também para, e tocar num NPC longe troca o destino (o herói vai até ele).
	if m.hud.mover.length() > 0.15 or m.h.morto > 0.0 or (m.conversa and m.conversa.indo != null):
		parar()
		return
	if _cid_espera: # lendo a cidade: não conta como travado
		_t = 0.0
		_p0 = _heroi()
		return
	if not _pend.is_empty():
		_pendentes_rodar()
		if not _pend.is_empty() and i >= int(_pend[0].de): # parado esperando o desvio: não conta como travado
			_t = 0.0
			_p0 = _heroi()
			return
	if pausado() or not m.acao.is_empty(): # golpe, rolamento ou conversa: espera e depois continua
		_t = 0.0
		_p0 = _heroi()
		return
	if viagem:
		_montaria(dt)
	var p := _heroi()
	# o carrinho não vira no lugar: com o ponto final dentro da curva dele, ficava dando voltas ali (25/12, celular do Google)
	if i >= caminho.size() - 1 and (p.distance_to(caminho[caminho.size() - 1]) <= CHEGOU or _dentro_da_curva(p, caminho[caminho.size() - 1])):
		parar("Chegou")
		return
	_t += dt
	# carrinho logo à frente (parou na estrada depois da rota feita): desvia já, sem esperar o CONFERE travado
	_frente_t += dt
	if _frente_t >= FRENTE_S:
		_frente_t = 0.0
		if _movel_a_frente(p) and _retentar(p):
			_t = 0.0
			_p0 = p
			return
	if _t >= CONFERE:
		if p.distance_to(_p0) < 0.6: # parado no mesmo lugar: algo no meio
			if _retentar(p):
				_t = 0.0
				_p0 = p
				return
			parar("Cheguei o mais perto que deu" if i >= caminho.size() - 1 else "Tem algo no caminho")
			return
		_t = 0.0
		_p0 = p

const FRENTE_S := 0.25 # s entre as olhadas à frente
const FRENTE_M := 3.0 # m à frente na rota
var _frente_t := 0.0
func _movel_a_frente(p: Vector2) -> bool:
	if m.terreno == null or m.terreno.moveis.is_empty() or i >= caminho.size():
		return false
	_degrau = float(m.mundo.get("subida", {}).get("degrau", 0.45))
	var d: Vector2 = caminho[i] - p
	if d.length() < 0.1:
		return false
	var f: Vector2 = d.normalized()
	var s := 0.4
	while s <= FRENTE_M:
		if _movel_bate(p + f * s, DESVIO_FOLGA_PE * 0.9):
			return true
		s += 0.4
	return false

# travou (cerca, casa, quina que a rota não viu): antes de desistir, faz o desvio dali até o próximo ponto a 4 m ou mais
# (no máximo 2 vezes no mesmo ponto da rota). Se dali dá reto, o que bate a rota não enxerga: desiste como antes
func _retentar(p: Vector2) -> bool:
	# 2026-12-08 (Selene, Casa do Comércio de Aurora): cada volta enfiava o desvio na rota e o i mudava, zerando a conta;
	# o herói ficava parado para sempre a 1,9 m dela. Agora só zera se ele também saiu do lugar
	if _cidade_travou(p):
		return true
	if _retentou_i != i and p.distance_to(_retentou_p) > 1.0:
		_retentou = 0
	_retentou_i = i
	_retentou_p = p
	if _retentou >= 2 or caminho.is_empty():
		return false
	_retentou += 1
	var ultimo := caminho.size() - 1
	var j := mini(i, ultimo)
	_degrau = float(m.mundo.get("subida", {}).get("degrau", 0.45))
	# o ponto de chegada do desvio fica depois do carrinho parado (não dentro dele)
	while j < ultimo and (caminho[j].distance_to(p) < 4.0 or _movel_bate(caminho[j], DESVIO_FOLGA_PE)):
		j += 1
	if not _pend.is_empty(): # não passa por cima de um desvio que ainda está na conta
		j = mini(j, int(_pend[0].de) - 1)
	if j < i:
		return false
	_alvo_livre = caminho[ultimo]
	_degrau = float(m.mundo.get("subida", {}).get("degrau", 0.45))
	_carrinho = str(m.mov.veiculo.get("k", "")) == "carrinho"
	var pj := _perna_nova(p, caminho[j])
	pj.t = 1 if not _carrinho and m.montaria == null else 0 # a pé: já começa na folga de quem anda
	if _reto_livre(p, caminho[j], DESVIO_FOLGA_PE * 0.9):
		return false
	pj.de = i
	pj.k = j
	_pend.push_front(pj)
	return true

# água logo ali na rota: o herói, o ponto da frente e AGUA_FRENTE m adiante na direção dele
func _agua_a_frente() -> bool:
	var T = m.terreno
	if T == null or caminho.is_empty():
		return false
	var p := _heroi()
	if T.agua_no_caminho(p.x, p.y):
		return true
	var alvo: Vector2 = caminho[min(i, caminho.size() - 1)]
	var d := alvo - p
	if d.length() < 0.05:
		return false
	var q: Vector2 = p + d.normalized() * minf(AGUA_FRENTE, d.length())
	return T.agua_no_caminho(q.x, q.y) or (d.length() < AGUA_FRENTE and T.agua_no_caminho(alvo.x, alvo.y))

# dá para subir no lobo agora (as mesmas regras do botão e do servidor: Simulacao.montar e motivoCarga)
func _pode_montar() -> bool:
	if m.mov == null or m.mov.esc != null or not m.mov.chao or m.mov.arrancada != null or not m.mov.veiculo.is_empty():
		return false
	if not m.acao.is_empty() or m._nadando or m._saindo_agua > 0.0 or m.h.morto > 0.0 or m.mov.na_agua() < 1.0:
		return false
	if m.nevoa and not m.nevoa.liberado("lobo", true): # lobo ainda não liberado (nível): o "Ir para" vai a pé
		return false
	if m.has_method("tem_cavalo") and not m.tem_cavalo(): # sem cavalo (o Estábulo vende): o "Ir para" vai a pé
		return false
	if m.mov.motivo_sem_montaria() != "": # na dungeon não monta (André 2026-12-26)
		return false
	if m.P and m.P.prog.get("pack") is Dictionary: # pack nas costas não monta (Quimera)
		return false
	if m.trabalho and (m.trabalho.coletando != null or m.trabalho.em_combate()):
		return false
	return m.tempo >= m._guarda_ate # acabou de golpear: espera a guarda baixar

# Fim da viagem por um desvio apertado (2026-12-08, Casa do Comércio de Aurora: de lobo o herói ficava rodando na porta,
# sem chegar a 1,1 m do ponto do desvio, e a Selene nunca chegava): a até A_PE_FIM m (em linha reta) do lugar e com ponto
# de desvio pela frente, desce do lobo e termina a pé, como quem chega numa loja
const A_PE_FIM := 20.0
func _fim_apertado() -> bool:
	if caminho.is_empty() or _justo.size() != caminho.size() or _heroi().distance_to(caminho[caminho.size() - 1]) > A_PE_FIM:
		return false
	for j in range(i, caminho.size()):
		if _justo[j] == 1:
			return true
	return false

# a cada quadro da viagem: água à frente desce do lobo (ele entra a pé e nada); seco de novo, sobe
func _montaria(dt: float) -> void:
	_confere_agua -= dt
	if _confere_agua > 0.0:
		return
	_confere_agua = 0.15
	var agua := _agua_a_frente()
	if m.montaria != null:
		_seco = 0.0
		if agua:
			m.montar_lobo(false)
			m.hud.aviso("Água no caminho: atravessando a nado")
		elif _fim_apertado():
			m.montar_lobo(false) # o resto é a pé (a_pe: não sobe de novo até o fim)
			a_pe = true
		return
	if a_pe or agua or m._nadando:
		_seco = 0.0
		return
	if not _pode_montar():
		return
	_seco += 0.15
	if _seco >= SECO_MONTA:
		m.montar_lobo(true)
