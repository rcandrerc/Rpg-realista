extends Node3D
const Idioma = preload("res://idioma.gd") # inglês (idioma.gd)
const ZonaInicial = preload("res://zona_inicial.gd") # a cidade guarda menos terra na zona segura (raio_reserva)
# Base do clã (André 2026-11-22; servidor: shared/base.js). O servidor manda todas as bases já desenhadas (evento
# "bases"): as peças (modelos da vila em res://vilas3d/vilas.glb, que vilas_mundo.gd monta como as mini vilas), os
# sólidos (os prédios da cidade: os mesmos do servidor) e o ponto do Baú do Clã (o baú do clã de construcao.gd). A base
# antiga (salão, torre, paliçada e lotes) saiu em 2026-12-18: a base é a cidade do clã. Cada base é mais uma "vila" no vilas_mundo: só nasce
# perto do herói (leve no celular).

var m # main.gd
var bases: Array = [] # as bases do servidor (dicionários do evento)
var meu := "" # a chave da minha base ("" = não tenho)
var amigas: Array = [] # chaves das bases da minha facção (o servidor manda: só elas ganham marca no mapa)
var _sol: Array = [] # os sólidos das bases no terreno.gd (para tirar quando mudar)
var _nos: Array = [] # baús, estacas e nomes
const VE_NOME := 60.0

func _init(principal) -> void:
	m = principal

# Ronda 2026-12-08 (Poco do André, 24 h): montar todas as bases de novo custava ~2,9 s num quadro só. O servidor manda a
# lista inteira a cada entrada na sala (2 vezes numa entrada nova, 1 numa volta rápida: server/index.js enviarLotes) e
# quando qualquer base muda: 13 travadas de 2,9 a 8,0 s logo depois de entrar de novo (12 na volta do segundo plano, 1 no
# reinício do servidor) e 1 de 3,1 s numa base que mudou. Se veio igual ao que já está montado, não há nada a refazer
var _montou := false
var _onde_bases := "" # x, z e raio de cada base na última conta dos terrenos (construcao._refazer_solidos)
func do_servidor(ev: Dictionary) -> void:
	var lista: Array = ev.get("lista", []) if ev.get("lista") is Array else []
	if ev.get("delta", 0) and ev.get("so") is Array: # só as que mudaram (shared/base.js enviarBasesMudadas): junta com as que já estão aqui
		var novas := {}
		for B in lista:
			if B is Dictionary:
				novas[str(B.get("k", ""))] = B
		var velhas := {}
		for B in bases:
			velhas[str(B.k)] = B
		var junta: Array = []
		for k in ev.so:
			var B = novas.get(str(k), velhas.get(str(k)))
			if B != null:
				junta.append(B)
		lista = junta
	if _montou and _so_fogo_mudou(lista, str(ev.get("meu", "")), ev.get("amigas", [])):
		return
	var meu_novo := str(ev.get("meu", ""))
	var amigas_novas: Array = ev.get("amigas", []) if ev.get("amigas") is Array else []
	if _montou and meu_novo == meu and amigas_novas == amigas and lista == bases:
		return
	_montou = true
	# FPS parte 25 (2026-12-09): a base que veio igual à de antes guarda os sólidos e o pedido da vila de antes (a conta
	# do id da vila escrevia as peças de todas as bases a cada aviso)
	var antes := {}
	for B in bases:
		antes[str(B.k)] = B
	bases = lista
	meu = meu_novo
	if m.construcao == null or m.construcao.plano_cid.is_empty(): # com a planta marcada, a rua pintada fica até o Salvar
		chao_local.clear() # o servidor respondeu: o chão pintado pelo dedo já vem no cid.chao
	amigas = amigas_novas
	if m.construcao and m.construcao.ativo and m.construcao.aba in ["cidade", "ruas"]: # a barra da Cidade mostra o armazém e os prédios novos
		m.construcao.call_deferred("_montar_itens")
		m.construcao.call_deferred("_atualizar_mira")
	var iguais := {} # chave -> true: a base veio igual à de antes
	for B in bases:
		var k := str(B.k)
		if antes.has(k) and antes[k] == B:
			iguais[k] = true
	# medidores por etapa (André 2026-12-22: 1,6 s num aviso de bases no boss; aparecem no registro de lentidão)
	var tp := Time.get_ticks_usec()
	_olhar_perto(false) # quem está perto agora (na entrada: todas as de perto juntas, embaixo da capa)
	var chao := _chao_das_bases() # antes de tudo: as peças e as estacas ficam no chão novo
	if not chao.is_empty(): # o relevo de alguma cidade mudou: o chão pintado guardado em blocos (_malha_chao) sai de novo
		_chao_blocos.clear()
		_terra_prontas.clear() # e a terra arada das fazendas
	tp = _parte("b:chao", tp)
	_estradas_do_raio()
	tp = _parte("b:estradas", tp)
	var sol_mudou := _por_solidos(iguais)
	tp = _parte("b:solidos", tp)
	_por_vilas(iguais)
	tp = _parte("b:vilas", tp)
	_terra_agora = m.get("online") == null or not m.online.ligado or m.online._cobrindo # (no jogo, a terra arada sai em pedaços: _terra_fazenda)
	_por_enfeites(chao) # só as bases que mudaram e as que ficam onde a altura do chão mudou (as estacas e os nomes ficam no chão)
	_terra_agora = true
	tp = _parte("b:enfeites", tp)
	_por_forja()
	_por_chaos()
	tp = _parte("b:forja_chaos", tp)
	_tirar_arvores()
	tp = _parte("b:arvores", tp)
	m.tirar_enfeite_das_cidades()
	tp = _parte("b:enfeite_cid", tp)
	if m.get("totem") != null: # os Totens das cidades prontos viram destinos de teleporte (totem.gd); depois do chão das bases (a pedra fica no platô)
		m.totem.cidades_mudaram(bases, meu, amigas)
	tp = _parte("b:totem", tp)
	# a batida dos móveis dos lotes da base usa o chão da base (construcao.gd _chao: base_em); se os lotes chegaram antes
	# das bases, ela ficou no chão 0 e o herói passava por cima (André 2026-11-23: "os móveis ficaram não sólidos")
	# 2026-12-22: só quando o chão, os sólidos ou o lugar e o tamanho de alguma base mudaram (base_em); na virada da hora
	# (só as fazendas mudam) os terrenos ficam como estão
	var onde := ""
	for B in bases:
		var ci = B.get("cid")
		onde += "%s,%s,%s;" % [B.x, B.z, ci.get("raio", "") if ci is Dictionary else ""]
	# André 2026-12-25 (Poco: 45 a 70 ms em b:refazer_solidos a cada prédio mexido na cidade dele): se só as paredes
	# mudaram (o chão e o lugar e o tamanho das bases ficaram), só os terrenos com peça onde uma parede entrou ou saiu
	# refazem; a conta de todos fica para o chão ou a base que mudou
	if (not chao.is_empty() or onde != _onde_bases) and m.construcao != null and m.construcao.has_method("_refazer_solidos"):
		_onde_bases = onde
		m.construcao._refazer_solidos(true) # (true, FPS parte 28: o chão, os sólidos e as vilas das bases mudaram; todos os terrenos refazem)
	elif sol_mudou and m.construcao != null and m.construcao.has_method("solidos_base_mudaram"):
		m.construcao.solidos_base_mudaram(_sol_areas)
	_parte("b:refazer_solidos", tp)

static func _parte(nome: String, t0: int) -> int:
	var agora := Time.get_ticks_usec()
	if agora - t0 >= 1000 and Engine.has_meta("lentidao"):
		Engine.get_meta("lentidao").ev(nome, t0)
	return agora

# ---------- só monta a cidade perto (André 2026-12-22: "só ia carregar o que estivesse próximo de mim... cidades que não
# tivesse na minha vista nem afetaria meu jogo") ----------
# Antes o desenho de TODAS as cidades (baú, forja, mesa, nomes, estacas, placas, terra das fazendas e o chão pintado) era
# montado na entrada e refeito a cada aviso: na virada da hora as fazendas das 12 cidades mudam juntas e o celular
# remontava as 12 (1,4 s parado no boss, 22/12). Agora esse desenho só existe nas cidades a menos de PERTO m da câmera
# (o mesmo alcance das casas: vilas_mundo.gd PERTO/LONGE) ou do destino do teleporte já marcado (destino_previo.gd); a
# que chega perto monta uma por vez (PERTO_PASSO), a que fica a mais de LONGE sai. A cidade longe que muda só guarda os
# dados (bases). O chão nivelado, os sólidos, as árvores tiradas, a rota e os totens seguem valendo no mapa todo (são
# dados, como no servidor). Teste: ferramentas/testes/bases_perto.gd
const PERTO := 260.0
const LONGE := 330.0
const PERTO_PASSO := 0.5 # s entre uma olhada e outra (0,1 com a capa da entrada)
const DestinoPrevio = preload("res://destino_previo.gd")
var _perto := {} # chave da base -> true: o desenho dela existe (ou vai existir na próxima montagem)
var _perto_t := 0.0
var so_perto := true # false = todas, como antes (teste)

func _dist_base(B: Dictionary) -> float:
	if not so_perto or m.heroi == null:
		return 0.0
	var h: Vector3 = m.centro_visao()
	var d := Vector2(float(B.x) - h.x, float(B.z) - h.z).length()
	return minf(d, DestinoPrevio.dist(float(B.x), float(B.z)))

# refaz a lista das cidades perto; uma_nova: no máximo uma entra por vez (a mais perto), para não montar várias num
# quadro. Devolve true se mudou
func _olhar_perto(uma_nova: bool) -> bool:
	var novo := {}
	var entra := ""
	var entra_d := INF
	for B in bases:
		var k := str(B.k)
		var d := _dist_base(B)
		if _perto.has(k):
			if d <= LONGE:
				novo[k] = true
		elif d < PERTO:
			if not uma_nova:
				novo[k] = true
			elif d < entra_d:
				entra = k
				entra_d = d
	if entra != "":
		novo[entra] = true
	if novo == _perto:
		return false
	_perto = novo
	return true

# a câmera andou (ou o teleporte marcou o destino): monta a cidade que chegou perto e solta a que ficou longe
# FPS 2026-12-23 (Poco do André, apps 5583 e 5593: a cidade que chegava perto parava o quadro 470 a 490 ms, tudo em
# b:perto): o desenho (_por_enfeites) e o chão pintado com o mato de volta (_por_chaos) agora saem em quadros seguidos,
# cada um com a sua marca (b:enfeites, b:chao), a 260 m da câmera. Com a capa da entrada (ou no teste) seguem juntos
var _chao_falta := false
func _montar_perto(dt: float) -> void:
	if _chao_falta: # o chão da cidade que montou no quadro passado (em fatias de CHAO_FATIA_US por quadro)
		var tc := Time.get_ticks_usec()
		_chao_prazo = tc + CHAO_FATIA_US
		_chao_falta = not _por_chaos()
		_chao_prazo = 0
		_parte("b:chao", tc)
		_parte("b:perto", tc)
	_perto_t -= dt
	if _perto_t > 0.0 or not _montou:
		return
	var cobrindo: bool = m.get("online") != null and m.online._cobrindo
	_perto_t = 0.1 if cobrindo else PERTO_PASSO
	var t0 := Time.get_ticks_usec()
	if not _olhar_perto(true):
		return
	_terra_agora = cobrindo or dt >= PERTO_PASSO
	_por_enfeites({})
	_terra_agora = true
	_parte("b:enfeites", t0)
	if cobrindo or dt >= PERTO_PASSO: # embaixo da capa (ou passo grande do teste): tudo no mesmo quadro, como antes
		_por_chaos()
	else:
		_chao_falta = true
	_parte("b:perto", t0)

# ---------- o chão pintado da cidade (André 2026-12-18: "estradinha de terra... ou de pedrinha", só a textura) ----------
# O servidor manda cid.chao = [i, j, t, ...]: quadrados de D.cidade.chao.grade m em volta do centro da base, t 1 terra,
# 2 pedrinha. Cada base ganha uma malha por tipo, com o shader das calçadas das cidades (vilas_mundo.gd _mat_calcada):
# UV2.x = metros até a beirada do pintado (a terra some macia na grama; a pedrinha tem meio-fio de terra).
var _chaos := {} # chave da base -> {"a": assinatura, "no": Node3D}
# chave da base -> {"i,j": t} pintado agora pelo dedo (construcao.gd), antes do servidor responder; o pincel usa "pX,Z"
var chao_local := {}

# o chão pintado e o pincel (cid.pin = [x, z, t, ...] de metro em metro, t 1 terra / 2 pedrinha / 3 grama) de uma base
static func _listas_chao(B: Dictionary) -> Array:
	var Ci = B.get("cid")
	if not (Ci is Dictionary):
		return [[], []]
	return [Ci.get("chao", []) if Ci.get("chao") is Array else [], Ci.get("pin", []) if Ci.get("pin") is Array else []]

# André 2026-12-25 (Poco, app 6030: 441-446 ms num quadro em b:chao ao chegar perto da cidade dele, cheia de rua
# pintada): o chão da cidade que chega perto sai em fatias. Com _chao_prazo marcado (o tempo do quadro, em µs), os blocos
# que faltam (_bloco_chao) são feitos até o prazo e guardados; a malha só sai quando todos os blocos estão prontos, num
# quadro seguinte, igual à feita de uma vez (teste chao_cidade_blocos.gd). Sem prazo (aviso do servidor, pincel), de uma vez.
const CHAO_FATIA_US := 4000
var _chao_prazo := 0 # µs (Time.get_ticks_usec) até onde os blocos podem ser feitos neste quadro; 0 = sem limite
# devolve false se o chão de alguma cidade ficou por terminar (falta bloco: segue no quadro seguinte)
func _por_chaos() -> bool:
	var pronto := true
	var vivas := {}
	for B in bases:
		var k := str(B.k)
		if not _perto.has(k): # longe: sem desenho (sai pela conta de baixo)
			continue
		var ls := _listas_chao(B)
		if ls[0].is_empty() and ls[1].is_empty() and not chao_local.has(k):
			continue
		vivas[k] = true
		# a assinatura compara as listas como elas são (André 2026-12-25, Poco: 50 a 140 ms em b:forja_chaos a cada móvel,
		# prédio ou lote mexido na cidade dele, sem o chão mudar): antes virava texto (str) a lista inteira do chão pintado e
		# do pincel, dezenas de milhares de números a cada aviso (30 mil = 9 ms no PC); comparar as listas sai 50x mais barato
		var cl: Dictionary = chao_local.get(k, {})
		if _chaos.has(k) and _chaos[k].a is Array and _chaos[k].a == [B.x, B.z, ls[0], ls[1], cl]:
			continue
		var a := [B.x, B.z, (ls[0] as Array).duplicate(), (ls[1] as Array).duplicate(), cl.duplicate(true)]
		var no := _malha_chao(B, ls[0], ls[1], chao_local.get(k, {}))
		if no == null: # faltou bloco (passou do prazo): o de antes fica até o novo sair inteiro
			pronto = false
			continue
		if _chaos.has(k):
			_chaos[k].no.queue_free()
		_chaos[k] = {"a": a, "no": no}
	for k in _chaos.keys():
		if not vivas.has(k):
			_chaos[k].no.queue_free()
			_chaos.erase(k)
			_chao_blocos.erase(k)
			_tirar_sem_chao(k)
	for k in _chao_blocos.keys(): # a que saiu antes de o chão dela terminar
		if not vivas.has(k) and not _chaos.has(k):
			_chao_blocos.erase(k)
	return pronto

# André 2026-12-19 ("aonde tiver estrada, não cresce mato... a pracinha tá cheia de mato... mesmo de terra ou de
# tijolinho"): o chão pintado de terra e de pedrinha (quadrados de 2 m e o pincel, a praça inclusive) não tem mato; o
# pincel de grama devolve o mato. Casas de 1 m em coordenadas do mundo (sem_mato), por base; o mato da área que mudou
# é sorteado de novo (antes e depois).
var _sem_chao := {} # Vector2i (metro do mundo) -> true, todas as bases juntas
var _sem_chao_base := {} # chave da base -> {"c": {Vector2i: true}, "r": Rect2}
func _marcar_sem_chao(k: String, bx: float, bz: float, cel: Dictionary, pts: Dictionary, G: float, R: float) -> void:
	var novo := {}
	for c in cel:
		if int(cel[c]) == 1 or int(cel[c]) == 2:
			for xi in range(floori(bx + (c.x - 0.5) * G), ceili(bx + (c.x + 0.5) * G)):
				for zi in range(floori(bz + (c.y - 0.5) * G), ceili(bz + (c.y + 0.5) * G)):
					novo[Vector2i(xi, zi)] = true
	var n := ceili(R)
	for t in [1, 2, 3]: # a grama do pincel por último: devolve o mato onde passou
		for q in pts:
			if int(pts[q]) != t:
				continue
			var cx := bx + float(q.x)
			var cz := bz + float(q.y)
			for xi in range(floori(cx) - n, floori(cx) + n + 1):
				for zi in range(floori(cz) - n, floori(cz) + n + 1):
					if Vector2(xi + 0.5 - cx, zi + 0.5 - cz).length() <= R:
						if t == 3:
							novo.erase(Vector2i(xi, zi))
						else:
							novo[Vector2i(xi, zi)] = true
	var ret := Rect2()
	for c in novo:
		var r1 := Rect2(c.x, c.y, 1.0, 1.0)
		ret = r1 if not ret.has_area() else ret.merge(r1)
	var velho = _sem_chao_base.get(k)
	if velho != null and velho.c == novo:
		return
	_sem_chao_base[k] = {"c": novo, "r": ret}
	_juntar_sem_chao([velho.r if velho != null else Rect2(), ret])

func _tirar_sem_chao(k: String) -> void:
	var velho = _sem_chao_base.get(k)
	if velho == null:
		return
	_sem_chao_base.erase(k)
	_juntar_sem_chao([velho.r])

func _juntar_sem_chao(areas: Array) -> void:
	_sem_chao = {}
	for k in _sem_chao_base:
		_sem_chao.merge(_sem_chao_base[k].c)
	if m.get("mato") == null:
		return
	for r: Rect2 in areas:
		if r.has_area():
			m.mato.refazer_area(r.position.x, r.position.y, r.end.x, r.end.y)

# refaz só o chão de uma base (o dedo pintando: construcao.gd)
func refazer_chao(k: String) -> void:
	for B in bases:
		if str(B.k) == k:
			var ls := _listas_chao(B)
			if _chaos.has(k):
				_chaos[k].no.queue_free()
			_chaos[k] = {"a": "", "no": _malha_chao(B, ls[0], ls[1], chao_local.get(k, {}))}
			return

# André 2026-12-19 ("a divisória tá ficando muito exata... gosto do jeito das ruas originais, que tem meio que um
# degradê"): cada tipo vira um campo de distância com sinal (positivo dentro, negativo fora) juntando os quadrados de 2 m
# e as manchas redondas do pincel; a malha cobre também a faixa de fora (ALEM m), e o shader (UV2.x = distância + ALEM)
# faz a terra sumir aos poucos na grama. Grade de meio metro: a curva do pincel fica redonda.
const CHAO_ALEM := 1.0 # metros de degradê para fora do pintado (UV2.x = distância + isto)
const CHAO_MALHA := 1.4 # até onde a malha vai para fora (o degradê é torto: o ruído do shader entra e sai ~0,4 m)
const CHAO_PASSO := 0.5
const CHAO_BLOCO := 8.0 # m: o chão pintado guardado em blocos (_malha_chao), um bloco por vez refeito
const CHAO_INFLUI := 6.0 # m: até onde um quadrado (2 vizinhos de 2 m + meio) ou uma mancha do pincel mexe na malha
var _chao_blocos := {} # chave da base -> {"t|i|j": {"s": assinatura, "v": pontos, "u": UV2}}
var _mats_chao := {}
func _mat_chao(t: int) -> ShaderMaterial:
	if _mats_chao.has(t):
		return _mats_chao[t]
	var mt: ShaderMaterial
	if t == 3:
		mt = ShaderMaterial.new()
		mt.shader = load("res://grama_chao.gdshader")
		mt.set_shader_parameter("grama_tex", load("res://modelos/forrest_ground_01.jpg"))
		mt.render_priority = -1 # a grama por cima da terra e da pedrinha
	else:
		mt = (m.vilas_mundo._mat_calcada(t == 1) as ShaderMaterial).duplicate()
		mt.render_priority = -2 # o chão antes de tudo que é transparente (o nome do personagem fica por cima)
		mt.set_shader_parameter("faixa_terra", CHAO_ALEM / 0.7) # a terra fica inteira na beirada do pintado
		mt.set_shader_parameter("meio_fio", CHAO_ALEM) # a pedrinha começa na beirada; a terra pisada some 1 m para fora
	_mats_chao[t] = mt
	return mt

func _malha_chao(B: Dictionary, lista: Array, pin: Array, local: Dictionary) -> Node3D:
	var Dd: Dictionary = m.P.dados
	var Cc: Dictionary = Dd.cidade.chao if Dd.get("cidade") is Dictionary and Dd.cidade.has("chao") else {}
	var G := float(Cc.get("grade", 2.0))
	var R := float(Cc.get("pincel", {}).get("r", 1.4))
	var cel := {} # Vector2i (quadrado de 2 m) -> t
	var pts := {} # Vector2i (metro) -> t
	var i := 0
	while i + 2 < lista.size():
		cel[Vector2i(int(lista[i]), int(lista[i + 1]))] = int(lista[i + 2])
		i += 3
	i = 0
	while i + 2 < pin.size():
		pts[Vector2i(int(pin[i]), int(pin[i + 1]))] = int(pin[i + 2])
		i += 3
	for key in local:
		var ks := str(key)
		var pinc := ks.begins_with("p")
		var p: PackedStringArray = ks.substr(1 if pinc else 0).split(",")
		var c := Vector2i(int(p[0]), int(p[1]))
		var t := int(local[key])
		if pinc:
			pts[c] = t
		elif t == 0:
			cel.erase(c)
			for q in pts.keys(): # o apagar leva o pincel do quadrado (como o servidor)
				if roundi(q.x / G) == c.x and roundi(q.y / G) == c.y:
					pts.erase(q)
		else:
			cel[c] = t
	var mis: Array = [] # as malhas de cada tipo (o nó só sai com todos os blocos prontos)
	var falta := false # algum bloco ficou para o quadro seguinte (_chao_prazo)
	var feitos := 0
	var bx := float(B.x)
	var bz := float(B.z)
	var predios: Array = [] # as caixas dos prédios (a Casa do Governador também), em metros a partir do centro da base
	var Bc = B.get("cid")
	if m.get("construcao") != null and Bc is Dictionary:
		var rets: Array = m.construcao._rets_sem_cidade(B)
		for o in Bc.get("pr", []):
			if m.P.dados.cidade.predios.has(str(o[0])):
				rets.append(m.construcao._ret_cidade(str(o[0]), float(o[1]), float(o[2]), int(o[3])))
		for rc: Rect2 in rets:
			predios.append(Rect2(rc.position - Vector2(bx, bz), rc.size).grow(-0.15))
	# FPS (Poco do André 24/12, app 5796/5803, pintando rua na cidade: cada pincelada parava o quadro 200-250 ms em
	# b:forja_chaos): o chão pintado sai em blocos de CHAO_BLOCO m. Cada bloco guarda os triângulos dele com a assinatura
	# do que pode mexer nele (o pintado deste tipo nos blocos vizinhos, os prédios por perto, o lugar e o platô da base);
	# a pincelada refaz só os blocos em volta dela, e os outros voltam do guardado. Mesmos pontos, mesma distância (UV2) e
	# mesmos triângulos de antes, agora sem índice (cada triângulo com os seus 3 pontos).
	var k := str(B.k)
	var guardado: Dictionary = _chao_blocos.get(k, {})
	var novo_g := {}
	var assin_base := "%s|%s|%s" % [bx, bz, str(B.get("chao"))]
	var nb := ceili(CHAO_INFLUI / CHAO_BLOCO) # blocos vizinhos que alcançam este
	for t in [1, 2, 3]:
		var minhas_c: Array = cel.keys().filter(func(c): return int(cel[c]) == t)
		var minhas_p: Array = pts.keys().filter(func(c): return int(pts[c]) == t)
		if minhas_c.is_empty() and minhas_p.is_empty():
			continue
		# distância com sinal até a borda do pintado deste tipo (x, z: metros a partir do centro da base)
		# (FPS 24/12: os quadrados vizinhos do outro lado da borda, por quadrado, e as manchas do pincel em volta, por
		# metro, saem uma vez só para todos os pontos que caem ali; a conta de cada ponto é a mesma de antes)
		var bordas := {} # Vector2i (quadrado) -> [dentro, quadrados vizinhos do outro lado]
		var manchas := {} # Vector2i (metro) -> manchas deste tipo na janela em volta
		var n_p := ceili(R + CHAO_MALHA)
		var campo := func(x: float, z: float) -> float:
			for rp: Rect2 in predios: # o chão de dentro do prédio não leva rua pintada (André 2026-12-24)
				if rp.has_point(Vector2(x, z)):
					return -9.0
			var sd := -9.0
			if not minhas_c.is_empty():
				var cc := Vector2i(roundi(x / G), roundi(z / G))
				var bd = bordas.get(cc)
				if bd == null:
					var dentro0: bool = int(cel.get(cc, 0)) == t
					var outros: Array = []
					for di in range(-2, 3):
						for dj in range(-2, 3):
							var c := Vector2i(cc.x + di, cc.y + dj)
							if (int(cel.get(c, 0)) == t) != dentro0:
								outros.append(c)
					bd = [dentro0, outros]
					bordas[cc] = bd
				var melhor := 3.0
				for c: Vector2i in bd[1]:
					var x0: float = (c.x - 0.5) * G
					var z0: float = (c.y - 0.5) * G
					var dx := maxf(maxf(x0 - x, 0.0), x - (x0 + G))
					var dz := maxf(maxf(z0 - z, 0.0), z - (z0 + G))
					melhor = minf(melhor, sqrt(dx * dx + dz * dz))
				sd = melhor if bd[0] else -melhor
			if not minhas_p.is_empty():
				var pp := Vector2i(roundi(x), roundi(z))
				var mc = manchas.get(pp)
				if mc == null:
					mc = []
					for di in range(-n_p, n_p + 1):
						for dj in range(-n_p, n_p + 1):
							var q := Vector2i(pp.x + di, pp.y + dj)
							if int(pts.get(q, 0)) == t:
								mc.append(q)
					manchas[pp] = mc
				var perto := 9.0
				for q: Vector2i in mc:
					perto = minf(perto, Vector2(q.x - x, q.y - z).length())
				sd = maxf(sd, R - perto)
			return sd
		# o pintado deste tipo por bloco (pelo centro de cada quadrado e de cada mancha do pincel)
		var por_bloco := {} # Vector2i (bloco) -> [quadrados, manchas]
		for c in minhas_c:
			var b := Vector2i(floori(c.x * G / CHAO_BLOCO), floori(c.y * G / CHAO_BLOCO))
			if not por_bloco.has(b):
				por_bloco[b] = [[], []]
			por_bloco[b][0].append(c)
		for q in minhas_p:
			var b := Vector2i(floori(q.x / CHAO_BLOCO), floori(q.y / CHAO_BLOCO))
			if not por_bloco.has(b):
				por_bloco[b] = [[], []]
			por_bloco[b][1].append(q)
		var blocos := {} # os blocos que algum pintado alcança
		for b in por_bloco:
			for di in range(-nb, nb + 1):
				for dj in range(-nb, nb + 1):
					blocos[Vector2i(b.x + di, b.y + dj)] = true
		var ordem: Array = blocos.keys()
		ordem.sort()
		var pedacos: Array = [] # os blocos deste tipo, em ordem
		var assins := PackedStringArray()
		var dy: float = 0.06 + 0.01 * t # um tipo um tiquinho acima do outro (sem piscar onde se cruzam)
		for b: Vector2i in ordem:
			var bx0: float = b.x * CHAO_BLOCO
			var bz0: float = b.y * CHAO_BLOCO
			# o pintado que alcança este bloco: o que fica a até CHAO_INFLUI m dele (a pincelada mexe só nos blocos em volta)
			var area := Rect2(bx0, bz0, CHAO_BLOCO, CHAO_BLOCO).grow(CHAO_INFLUI)
			var itens_c: Array = []
			var itens_p: Array = []
			for di in range(-nb, nb + 1):
				for dj in range(-nb, nb + 1):
					var bv := Vector2i(b.x + di, b.y + dj)
					if por_bloco.has(bv):
						for c in por_bloco[bv][0]:
							if area.has_point(Vector2(c.x * G, c.y * G)):
								itens_c.append(c)
						for q in por_bloco[bv][1]:
							if area.has_point(Vector2(q.x, q.y)):
								itens_p.append(q)
			if itens_c.is_empty() and itens_p.is_empty():
				continue
			var pr_perto := PackedStringArray()
			for rp: Rect2 in predios:
				if rp.intersects(area):
					pr_perto.append(str(rp))
			# (sem nenhum quadrado ou nenhuma mancha deste tipo na base, a distância de longe muda: entra também)
			var assin := "%s|%d|%s|%s|%s|%s|%s" % [assin_base, t, minhas_c.is_empty(), minhas_p.is_empty(), str(itens_c), str(itens_p), ";".join(pr_perto)]
			var gk := "%d|%d|%d" % [t, b.x, b.y]
			var g = guardado.get(gk)
			if g == null or g.s != assin:
				if falta or (_chao_prazo > 0 and feitos > 0 and Time.get_ticks_usec() >= _chao_prazo):
					falta = true
					continue
				g = _bloco_chao(b, itens_c, itens_p, G, R, bx, bz, dy, campo)
				g.s = assin
				feitos += 1
			novo_g[gk] = g
			pedacos.append(g)
			assins.append(gk)
			assins.append(assin)
		# o tipo que a pincelada não tocou (todos os blocos iguais) fica com a mesma malha de antes
		if falta:
			continue
		var mk := "m|%d" % t
		var tudo := "\n".join(assins)
		var mesh: ArrayMesh = null
		var mg = guardado.get(mk)
		if mg != null and mg.s == tudo:
			mesh = mg.mesh
		else:
			var vs := PackedVector3Array()
			var uv2 := PackedVector2Array()
			for g in pedacos:
				vs.append_array(g.v)
				uv2.append_array(g.u)
			if vs.is_empty():
				continue
			var ns := PackedVector3Array()
			ns.resize(vs.size())
			ns.fill(Vector3.UP)
			var uvs := PackedVector2Array()
			uvs.resize(vs.size())
			var arr := []
			arr.resize(Mesh.ARRAY_MAX)
			arr[Mesh.ARRAY_VERTEX] = vs
			arr[Mesh.ARRAY_NORMAL] = ns
			arr[Mesh.ARRAY_TEX_UV] = uvs
			arr[Mesh.ARRAY_TEX_UV2] = uv2
			mesh = ArrayMesh.new()
			mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		novo_g[mk] = {"s": tudo, "mesh": mesh}
		var mi := MeshInstance3D.new()
		mi.mesh = mesh
		mi.material_override = _mat_chao(t) if m.vilas_mundo or t == 3 else null
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.visibility_range_end = 260.0
		mis.append(mi)
	if falta: # os blocos feitos ficam guardados (com os de antes); a malha sai quando todos estiverem prontos
		guardado.merge(novo_g, true)
		_chao_blocos[k] = guardado
		for mi in mis:
			mi.free()
		return null
	_chao_blocos[k] = novo_g
	_marcar_sem_chao(str(B.k), float(B.x), float(B.z), cel, pts, G, R)
	var no := Node3D.new()
	no.name = "ChaoCidade_" + str(B.k)
	add_child(no)
	for mi in mis:
		no.add_child(mi)
	return no

# os triângulos de um bloco do chão pintado (_malha_chao): os quadradinhos de meio metro do bloco que o pintado de perto
# (itens_c quadrados, itens_p manchas do pincel) e a faixa de fora cobrem; a altura de cada ponto é a maior do relevo em
# volta (0,7 m), a distância com sinal vai no UV2
func _bloco_chao(b: Vector2i, itens_c: Array, itens_p: Array, G: float, R: float, bx: float, bz: float, dy: float, campo: Callable) -> Dictionary:
	var q0 := Vector2i(roundi(b.x * CHAO_BLOCO / CHAO_PASSO), roundi(b.y * CHAO_BLOCO / CHAO_PASSO))
	var qn := roundi(CHAO_BLOCO / CHAO_PASSO)
	var quads := {}
	var marca := func(x0: float, z0: float, x1: float, z1: float) -> void:
		for qi in range(maxi(floori(x0 / CHAO_PASSO), q0.x), mini(ceili(x1 / CHAO_PASSO), q0.x + qn)):
			for qj in range(maxi(floori(z0 / CHAO_PASSO), q0.y), mini(ceili(z1 / CHAO_PASSO), q0.y + qn)):
				quads[Vector2i(qi, qj)] = true
	for c in itens_c:
		marca.call((c.x - 0.5) * G - CHAO_MALHA, (c.y - 0.5) * G - CHAO_MALHA, (c.x + 0.5) * G + CHAO_MALHA, (c.y + 0.5) * G + CHAO_MALHA)
	for q in itens_p:
		marca.call(q.x - R - CHAO_MALHA, q.y - R - CHAO_MALHA, q.x + R + CHAO_MALHA, q.y + R + CHAO_MALHA)
	var ks: Array = quads.keys()
	ks.sort()
	var vs := PackedVector3Array()
	var uv2 := PackedVector2Array()
	var sdv := {} # Vector2i (canto) -> distância
	var pt := {} # Vector2i (canto) -> o ponto
	for q in ks:
		var cs := [q, q + Vector2i(1, 0), q + Vector2i(1, 1), q + Vector2i(0, 1)]
		var algum := false
		for c in cs:
			if not sdv.has(c):
				sdv[c] = campo.call(c.x * CHAO_PASSO, c.y * CHAO_PASSO)
			if float(sdv[c]) > -CHAO_MALHA:
				algum = true
		if not algum:
			continue
		for c in cs:
			if not pt.has(c):
				var x: float = bx + c.x * CHAO_PASSO
				var z: float = bz + c.y * CHAO_PASSO
				var h: float = m.terreno.chao_relevo(x, z)
				for d in [Vector2(0.7, 0), Vector2(-0.7, 0), Vector2(0, 0.7), Vector2(0, -0.7)]:
					h = maxf(h, m.terreno.chao_relevo(x + d.x, z + d.y))
				pt[c] = Vector3(x, h + dy, z)
		for j in [0, 1, 2, 0, 2, 3]:
			vs.append(pt[cs[j]])
			uv2.append(Vector2(float(sdv[cs[j]]) + CHAO_ALEM, 0.0))
	return {"v": vs, "u": uv2}

# as árvores da mata que ficam dentro de uma base saem (o servidor também tira: shared/base.js arvoresDaBase): some o
# desenho, a batida (andar.gd) e o "Cortar" (trabalho.gd). Base que muda de lugar ou some (reset) devolve as árvores do
# lugar velho, como o servidor (arvoresFora); antes ficavam sem desenho no app e com batida no servidor: tronco
# invisível segurando o herói (André 2026-12-07: "coisa invisível perto da minha ilha... cheio de pontos assim")
var _tiradas := {} # id -> {p: Vector2, mata: [batidas tiradas], o: coletável do trabalho.gd ou null}
func _tirar_arvores() -> void:
	var agora := {}
	for B in bases:
		for a in B.get("arvores", []):
			agora[str(a[0])] = Vector2(float(a[1]), float(a[2]))
	for id in _tiradas.keys():
		if not agora.has(id):
			_devolver_arvore(id, _tiradas[id])
			_tiradas.erase(id)
	for id in agora:
		if _tiradas.has(id):
			continue
		var p: Vector2 = agora[id]
		var info := {"p": p, "mata": [], "o": null}
		_tiradas[id] = info
		if m.arvores_mata.has(p):
			var c: Dictionary = m.arvores_mata[p]
			c.caida = true
			if m._sumindo.has(p):
				m._sumindo[p].no.queue_free()
				m._sumindo.erase(p)
			for parte in ["tronco", "copa", "longe"]:
				if c.has(parte):
					c[parte][0].set_instance_transform(c[parte][1], Transform3D(Basis().scaled(Vector3.ZERO), c.t.origin))
			if m.leve:
				m.leve.crescer(c, 0.0)
		if m.mov != null:
			var k := Vector2i(floori(p.x / 6.0), floori(p.y / 6.0))
			var l = m.mov.mata.get(k)
			if l != null:
				info.mata = l.filter(func(o): return is_equal_approx(float(o.x), p.x) and is_equal_approx(float(o.z), p.y))
				m.mov.mata[k] = l.filter(func(o): return not (is_equal_approx(float(o.x), p.x) and is_equal_approx(float(o.z), p.y)))
		var T = m.get("trabalho")
		if T != null and T.por_id.has(id):
			var o = T.por_id[id]
			info.o = o
			T.por_id.erase(id)
			T.coletaveis.erase(o)
			for di in range(-1, 2):
				for dj in range(-1, 2):
					var gk := Vector2i(floori(p.x / 6.0) + di, floori(p.y / 6.0) + dj)
					if T.grade.has(gk):
						T.grade[gk].erase(o)

# a árvore volta para o lugar dela (desenho, batida e "Cortar"), como estava antes de a base chegar
func _devolver_arvore(id: String, info: Dictionary) -> void:
	var p: Vector2 = info.p
	var T = m.get("trabalho")
	var cortada: bool = T != null and T.queda != null and T.queda.caida(id) # cortada antes: o toco segue e ela volta no tempo dela
	if m.arvores_mata.has(p):
		var c: Dictionary = m.arvores_mata[p]
		# o chão mudou enquanto ela estava fora (a base nivelou o chão e depois saiu): ela volta na altura do chão de agora,
		# a mesma conta de _arrumar_arvores, que pula as que estão fora (2026-12-09: voltava na altura do platô da base,
		# boiando ou enterrada)
		if c.has("h0"):
			c.t.origin.y = float(c.y0) + m.terreno.altura_montanha(p.x, p.y) - float(c.h0)
		if not cortada:
			for parte in ["tronco", "copa", "longe"]:
				if c.has(parte):
					c[parte][0].set_instance_transform(c[parte][1], c.t)
			if m.leve:
				m.leve.crescer(c, 1.0)
			c.caida = false
	if m.mov != null and not info.mata.is_empty():
		var k := Vector2i(floori(p.x / 6.0), floori(p.y / 6.0))
		if not m.mov.mata.has(k):
			m.mov.mata[k] = []
		m.mov.mata[k].append_array(info.mata)
	if T != null and info.o != null and not T.por_id.has(id):
		T.registrar(info.o)

# a forja da minha base (Nv 4+) serve de bigorna, como a da ferraria (o servidor confere: shared/base.js forjaBasePerto)
func _por_forja() -> void:
	var C = m.get("construcao")
	if C == null:
		return
	C.publicas = C.publicas.filter(func(p): return not (str(p.id) in ["base_forja", "base_bau", "base_fornalha", "base_bancada"]))
	var B := minha()
	# o Baú do Clã da porta do salão também é estação: o botão do baú vai até ele (até 2026-11-22: "Não achei caminho")
	if not B.is_empty() and B.get("bau") is Dictionary:
		C.publicas.append({"id": "base_bau", "k": "bau_cla", "x": float(B.bau.x), "z": float(B.bau.z), "ry": 0.0, "r": 0,
			"nome": "Armazém" if B.bau.get("arm", false) else "Baú do Clã", "npc": "", "publica": true})
	if not B.is_empty() and B.get("forja") is Dictionary:
		C.publicas.append({"id": "base_forja", "k": "bigorna", "x": float(B.forja.x), "z": float(B.forja.z), "ry": 0.0, "r": 0,
			"nome": "Forja do clã", "npc": "", "publica": true})
		if B.forja.has("fx"): # a fornalha no fundo do galpão (cada um com a sua carga, como o forninho da ferraria)
			C.publicas.append({"id": "base_fornalha", "k": "fornalha", "x": float(B.forja.fx), "z": float(B.forja.fz), "ry": 0.0, "r": 0,
				"nome": "Fornalha do clã", "npc": "", "publica": true})
		if B.forja.has("bx"): # a bancada da forja (André 2026-12-01: fornalha, bigorna e bancada num objeto só)
			C.publicas.append({"id": "base_bancada", "k": "bancada", "x": float(B.forja.bx), "z": float(B.forja.bz), "ry": 0.0, "r": 0,
				"nome": "Bancada do clã", "npc": "", "publica": true})

# a base em (x, z): a área dela (o chão de lá é o relevo, como nas vilas do mundo grande)
# FPS parte 27 (09/12; teste com 31 bases e 79 terrenos: 30 µs por chamada, metade da conta do chão embaixo de cada peça
# construída, construcao._chao): o tamanho da base (D_base, que monta um dicionário novo) era pedido de novo para cada
# base da lista, e o lugar de cada uma lido do dicionário dela. Agora o tamanho sai uma vez por chamada e os lugares ficam
# numa lista de números, refeita quando chega outra lista de bases (do_servidor troca a lista inteira). Mesma resposta.
var _bases_ref = null # a lista de bases de _bases_xz
var _bases_xz := PackedFloat64Array() # x e z de cada base, na ordem da lista
func base_em(x: float, z: float) -> Dictionary:
	var n := bases.size()
	if not is_same(bases, _bases_ref) or _bases_xz.size() != n * 2:
		_bases_ref = bases
		_bases_xz.resize(n * 2)
		for i in n:
			_bases_xz[i * 2] = float(bases[i].x)
			_bases_xz[i * 2 + 1] = float(bases[i].z)
	if n == 0:
		return {}
	var r := float(D_base().pegada) + 2.0
	for i in n:
		# a terra da cidade inteira (shared/base.js refazerBases: AREAS_BASE com o raio da Era): o chão de verdade nela toda
		var ri := r
		var ci = bases[i].get("cid")
		if ci is Dictionary and ci.has("raio"):
			ri = maxf(r, float(ci.raio) + 2.0)
		if absf(_bases_xz[i * 2] - x) < ri and absf(_bases_xz[i * 2 + 1] - z) < ri:
			return bases[i]
	return {}

# a cidade cuja TERRA (o círculo da Era, shared/cidade.js raioCidade) tem o ponto, a de centro mais perto; {} = nenhuma.
# base_em acima olha um quadrado de pelo menos 46 m de meia largura (a pegada antiga da base): bom para o chão, mas largo
# demais para dizer "estou na minha cidade" ou "aqui some árvore de enfeite" (André 2026-12-24: mapa limpo em volta da
# cidade dele, e Plantar na cidade mandava para a fazenda quando a cidade vizinha caía no quadrado)
func cidade_em(x: float, z: float, folga := 0.0) -> Dictionary:
	var melhor := {}
	var md := INF
	var r0 := float(D_base().pegada) + 2.0 # base sem cidade (antiga): a pegada é do centro até a beira
	for B in bases:
		var ci = B.get("cid")
		var r := float(ci.raio) if ci is Dictionary and ci.has("raio") and float(ci.raio) > 0.0 else r0
		var d := Vector2(float(B.x) - x, float(B.z) - z).length()
		if d < r + folga and d < md:
			md = d
			melhor = B
	return melhor

func D_base() -> Dictionary:
	return m.mundo.get("claBase", {"pegada": 44, "bauPerto": 2.6})

# comércio entre cidades (André 2026-12-17, shared/cidade.js): a porta de cada Casa do Governador pronta vira um "NPC"
# na conversa (como os totens): perto dela, o Falar abre a janela da cidade (na minha, o painel da cidade)
var _npcs_cid := {} # chave da base -> o "NPC" da porta
func como_npcs() -> Array:
	var l: Array = []
	var vivos := {}
	for B in bases:
		var ci = B.get("cid")
		if not (ci is Dictionary) or ci.get("gov") is Dictionary or not (B.get("bau") is Dictionary):
			continue
		var k := str(B.k)
		vivos[k] = true
		if not _npcs_cid.has(k) or not is_instance_valid(_npcs_cid[k].no):
			var no := Node3D.new()
			no.name = "PortaCidade_" + k.validate_node_name()
			add_child(no)
			_npcs_cid[k] = {"id": "cid_" + k, "funcao": "cidade", "acoes": [], "falas": [], "no": no, "folga": 0.0}
		var n: Dictionary = _npcs_cid[k]
		n.k = k
		n.nome = "%s, %s" % [Idioma.frase("Casa do Governador"), str(B.get("n", ""))]
		n.no.position = Vector3(float(B.x), float(B.bau.get("y", 0.0)), float(B.z) + 6.2)
		var it = intendente_em(B) # na minha cidade quem atende é o Intendente, lá dentro (cidade viva parte 2)
		if k == meu and it is Vector3:
			n.nome = "%s, %s" % [Idioma.frase("Intendente"), str(B.get("n", ""))]
			n.no.position = it
		l.append(n)
		var ti := 0
		for tv in tavernas_em(B): # o taverneiro de cada taverna pronta (cidade viva parte 4)
			var kt := "%s#t%d" % [k, ti]
			ti += 1
			vivos[kt] = true
			if not _npcs_cid.has(kt) or not is_instance_valid(_npcs_cid[kt].no):
				var no2 := Node3D.new()
				no2.name = "Taverna_" + kt.validate_node_name()
				add_child(no2)
				_npcs_cid[kt] = {"id": "tav_" + kt, "funcao": "cidade", "taverna": true, "acoes": [], "falas": [], "no": no2, "folga": 0.0}
			var nt: Dictionary = _npcs_cid[kt]
			nt.k = k
			nt.nome = "%s, %s" % [Idioma.frase("Taverneiro"), str(B.get("n", ""))]
			nt.no.position = tv.p
			l.append(nt)
		var oi := 0
		for of in oficios_em(B): # o ferreiro da Ferraria e o vendedor da Vendinha (André 2026-12-19): os NPCs de sempre, na cidade
			var ko := "%s#o%d" % [k, oi]
			oi += 1
			vivos[ko] = true
			var R: Array = ROUPA_OFICIO.get(str(of.funcao), ROUPA_OFICIO.loja)
			if not _npcs_cid.has(ko) or not is_instance_valid(_npcs_cid[ko].no) or str(_npcs_cid[ko].funcao) != str(of.funcao):
				if _npcs_cid.has(ko) and is_instance_valid(_npcs_cid[ko].no):
					_npcs_cid[ko].no.queue_free()
				var no3 := Node3D.new()
				no3.name = "Oficio_" + ko.validate_node_name()
				add_child(no3)
				_npcs_cid[ko] = {"id": "ofi_%s:%s" % [ko, str(of.funcao)], "funcao": str(of.funcao), "cid": true, "falas": [OFICIO_FALA.get(str(of.funcao), "")], "no": no3, "folga": 1.3 if str(of.funcao) == "mural" else 0.0,
					"acoes": OFICIO_ACOES.get(str(of.funcao), ["comprar", "vender"]),
					"modelo": str(R[0]), "aparencia": {"cabelo": R[1].tinta.cabelo, "roupa": R[1].tinta.roupa, "calca": R[1].tinta.calca, "altura": 1.0}, "info": R[1]}
			var no_: Dictionary = _npcs_cid[ko]
			no_.k = k
			no_.nome = "%s, %s" % [Idioma.frase(OFICIO_NOME.get(str(of.funcao), "Vendedor")), str(B.get("n", ""))]
			no_.no.position = of.p
			no_.no.rotation.y = float(of.ry)
			l.append(no_)
	for k in _npcs_cid.keys():
		if not vivos.has(k):
			if is_instance_valid(_npcs_cid[k].no):
				_npcs_cid[k].no.queue_free()
			_npcs_cid.erase(k)
	return l

# onde fica o Intendente (atrás da mesa, na Casa do Governador pronta; shared/dados.js CIDADE.governador.dentro); null = sem casa de entrar
func intendente_em(B: Dictionary):
	var G: Dictionary = m.P.dados.get("cidade", {}).get("governador", {})
	if not (G.get("dentro") is Dictionary) or not (B.get("cid") is Dictionary) or B.cid.get("gov") is Dictionary:
		return null
	for p in B.get("pecas", []):
		if str(p.m) == "cid_governador":
			var q: Array = G.dentro.get("intendente", [3.4, -2.6])
			return Vector3(float(p.x) + float(q[0]), float(p.y) + 0.3, float(p.z) + float(q[1]))
	return null

# as tavernas prontas da cidade B (cidade viva parte 4; shared/dados.js CIDADE.predios.taverna.dentro): [{p: onde fica o
# taverneiro, ry: o giro da casa (ele olha a porta)}]
func tavernas_em(B: Dictionary) -> Array:
	var l := []
	var ci = B.get("cid")
	var T: Dictionary = m.P.dados.get("cidade", {}).get("predios", {}).get("taverna", {})
	if not (ci is Dictionary) or not (T.get("dentro") is Dictionary):
		return l
	var piso := float(m.P.dados.get("cidade", {}).get("dentro", {}).get(str(T.get("m", "")), {}).get("piso", 0.2))
	var q: Array = T.dentro.get("taverneiro", [0, -2.9])
	for pr in ci.get("pr", []):
		if not (pr is Array) or pr.size() < 4 or str(pr[0]) != "taverna" or (pr.size() > 4 and int(pr[4]) > 0):
			continue
		for c in B.get("pecas", []):
			if str(c.m) == str(T.m) and absf(float(c.x) - float(pr[1])) < 0.05 and absf(float(c.z) - float(pr[2])) < 0.05:
				var t := Transform3D(Basis(Vector3.UP, float(c.ry)), Vector3(float(c.x), float(c.y), float(c.z)))
				l.append({"p": t * Vector3(float(q[0]), piso, float(q[1])), "ry": float(c.ry), "x": float(c.x), "z": float(c.z), "t": t})
				break
	return l

# a Ferraria e a Vendinha prontas da cidade B (shared/dados.js CIDADE.predios[].funcao/npc, André 2026-12-19): [{p: onde fica o
# NPC, ry: o giro do prédio (ele olha a frente), funcao: "ferreiro" ou "loja", t: Transform3D do prédio}]. Quem confere se o
# prédio está pronto é o servidor (shared/cidade.js oficioCidadePerto)
const ROUPA_OFICIO := {
	"ferreiro": ["cabelo_m", {"oficio": true, "veste": {"tunica": 0x3a3a40, "faixa": 0x6a4a2a}, "tinta": {"cabelo": 0x1e1a16, "roupa": 0x4a3a2c, "calca": 0x2a2622}}],
	"loja": ["vivi", {"veste": {"tunica": 0x4f7a3a, "faixa": 0xe8d8a8}, "tinta": {"cabelo": 0x7a3a1e, "roupa": 0x4f7a3a, "calca": 0x3a2e22}}],
	"cavalo": ["cabelo_m", {"veste": {"tunica": 0x6a4a2e, "faixa": 0x2e2418}, "tinta": {"cabelo": 0x5a3a22, "roupa": 0x6a4a2e, "calca": 0x3a3026}}], # o tratador do Estábulo
	# a gente da Casa do Comércio (André 2026-12-21: a casa do Rio Claro em ponto menor, em cada cidade de clã)
	"leilao": ["cabelo_m", {"veste": {"tunica": 0x2f5a3a, "faixa": 0xd4a84a}, "tinta": {"cabelo": 0x1e1a18, "roupa": 0x2f5a3a, "calca": 0x2a2620}}],
	"resetar": ["cabelo_m", {"roupa": "peitoral3,calca3,botas3,capa3", "arma": "espada", "tinta": {"cabelo": 0x2a2622, "roupa": 0x3c4a5e, "calca": 0x2b2a30}}],
	"alquimia": ["vivi", {"veste": {"tunica": 0x3e2a5c, "saia": 0x3e2a5c, "ate": "canela", "faixa": 0xc9a23a, "avental": 0x4a3626}, "tinta": {"cabelo": 0x6a3a8a, "roupa": 0x3e2a5c, "calca": 0x2e2a30}}],
	"guilda": ["shino", {"roupa": "peitoral1,calca1,botas1,capa1", "arma": "espada", "tinta": {"cabelo": 0x7a3a1e, "roupa": 0x5a4028, "calca": 0x2e2a26}}], # a mestra da Guilda (André 2026-12-23)
}
const OFICIO_FALA := {"ferreiro": "Conserto o que estiver gasto e compro o que você não quer mais.", "loja": "Dá uma olhada no que eu tenho. E se quiser vender algo, eu compro.", "cavalo": "Cavalo bom, bem tratado e ferrado. Quer levar um?",
	"leilao": "Bem-vindo à Casa do Comércio. Quer vender ou comprar? O leilão vale para o mundo todo.", "resetar": "Quer refazer os seus pontos de atributo? Eu devolvo tudo e você distribui de novo.",
	"alquimia": "Traga catalisadores fracos e ouro, que eu faço um mais forte.", "mural": "Contratos da Guilda dos Aventureiros.", "guilda": "Contrato novo todo dia. Escolha o seu."}
const OFICIO_NOME := {"ferreiro": "Ferreiro", "cavalo": "Tratador", "loja": "Vendedor", "leilao": "Leiloeiro", "resetar": "Instrutor", "alquimia": "Alquimista", "mural": "Mural de contratos", "guilda": "Mestra da Guilda"}
# o que cada um oferece (conversa.gd ACOES); o mural abre direto a aba Guilda (conversa.gd)
const OFICIO_ACOES := {"ferreiro": ["vender", "consertar"], "cavalo": [], "loja": ["comprar", "vender"], "leilao": ["leilao"], "resetar": ["resetar"], "alquimia": ["alquimia"], "mural": [], "guilda": ["guilda"]}
func roupa_oficio(f: String) -> Array:
	return ROUPA_OFICIO.get(f, ROUPA_OFICIO.loja)
func oficios_em(B: Dictionary) -> Array:
	var l := []
	var ci = B.get("cid")
	if not (ci is Dictionary):
		return l
	var P: Dictionary = m.P.dados.get("cidade", {}).get("predios", {})
	for pr in ci.get("pr", []):
		if not (pr is Array) or pr.size() < 4 or (pr.size() > 4 and int(pr[4]) > 0):
			continue
		var T: Dictionary = P.get(str(pr[0]), {})
		# um NPC (funcao/npc: a Ferraria, a Vendinha, o Estábulo) ou vários (npcs: a Casa do Comércio, André 2026-12-21)
		var lista: Array = T.get("npcs", []) if T.get("npcs") is Array else ([[str(T.funcao), T.npc[0], T.npc[1], 0.0]] if str(T.get("funcao", "")) != "" and T.get("npc") is Array else [])
		if lista.is_empty():
			continue
		for c in B.get("pecas", []):
			if str(c.m) == str(T.m) and absf(float(c.x) - float(pr[1])) < 0.05 and absf(float(c.z) - float(pr[2])) < 0.05:
				var t := Transform3D(Basis(Vector3.UP, float(c.ry)), Vector3(float(c.x), float(c.y), float(c.z)))
				for q in lista:
					l.append({"p": t * Vector3(float(q[1]), 0.05, float(q[2])), "ry": float(c.ry) + float(q[3]), "funcao": str(q[0]), "t": t})
				break
	return l

# perto (até d m, no chão) do NPC de ofício funcao de alguma cidade? (main.gd perto_da_loja / perto_de_quem_conserta)
func oficio_perto(funcao: String, h: Vector3, d: float) -> bool:
	for B in bases:
		if not (B.get("cid") is Dictionary) or absf(float(B.x) - h.x) > 80.0 or absf(float(B.z) - h.z) > 80.0:
			continue
		for of in oficios_em(B):
			if of.funcao == funcao and Vector2(of.p.x - h.x, of.p.z - h.z).length() < d:
				return true
	return false

# a janela da cidade: [fala, [[texto, ícone, Callable, aceso]]]
func opcoes_cidade(n: Dictionary) -> Array:
	var B: Dictionary = {}
	for b in bases:
		if str(b.k) == str(n.get("k", "")):
			B = b
	if B.is_empty() or not (B.get("cid") is Dictionary):
		return ["...", []]
	if str(n.get("funcao", "")) == "cavalo": # o tratador do Estábulo (André 2026-12-19, shared/cidade.js comprarCavalo): vende o cavalo
		var E: Dictionary = m.P.dados.get("cidade", {}).get("estabulo", {})
		var preco := int(E.get("preco", 1000))
		if int(m.P.prog.get("cavalo", 0)) == 1:
			return ["Seu cavalo está bem? Cuide bem dele.", []]
		if str(B.get("raca", "chama")) != str(m.P.prog.get("raca", "chama")):
			return ["Só vendo cavalo para quem é da raça desta cidade.", []]
		return [OFICIO_FALA.cavalo, [[Idioma.t("Comprar cavalo · %d ouro") % preco, "lobo", func(): m.rede("pack", {"acao": "cidadeCavalo"}); m.sons.tocar("moedas", -6.0), int(m.P.prog.get("ouro", 0)) >= preco]]]
	if n.get("taverna", false): # o taverneiro (sem simulação de cidade, André 2026-12-20): só cumprimenta; a Mesa do Clã fica na taverna
		return ["Bem-vindo! Sente-se, a casa é sua." if str(B.k) == meu else "Bem-vindo, viajante!", []]
	if str(B.k) == meu: # a minha cidade: o Intendente abre o painel da cidade
		return ["Bem-vindo, chefe. A cidade está em ordem.", [["Painel da cidade", "topo_vila", func(): m.menu._cla_sub = "cidade"; m.menu.abrir.call_deferred("cla"), true]]]
	return ["Bem-vindo à nossa cidade, viajante.", []]

func minha() -> Dictionary:
	for B in bases:
		if str(B.k) == meu:
			return B
	return {}

# o herói está perto do Baú do Clã do salão da minha base
func bau_perto() -> bool:
	var B := minha()
	if B.is_empty() or m.heroi == null or not (B.get("bau") is Dictionary):
		return false
	var hp: Vector3 = m.heroi.position
	return Vector2(float(B.bau.x) - hp.x, float(B.bau.z) - hp.z).length() <= float(D_base().get("bauPerto", 2.6)) + 0.3

# a Mesa do Clã da minha base: a da frente do salão (bases) ou a peça mesa_cla do meu lote; {} = sem mesa no mundo
func minha_mesa() -> Dictionary:
	var B := minha()
	if B.is_empty():
		return {}
	if B.get("mesa") is Dictionary:
		var M: Dictionary = B.mesa
		return {"x": float(M.x), "z": float(M.z), "ry": float(M.get("ry", 0.0)), "y": float(M.y) if M.has("tav") else _chao(float(M.x), float(M.z)), "bar": int(M.get("bar", 0))}
	return {}

func dist_bau() -> float:
	var B := minha()
	if B.is_empty() or m.heroi == null or not (B.get("bau") is Dictionary):
		return INF
	return Vector2(float(B.bau.x) - m.heroi.position.x, float(B.bau.z) - m.heroi.position.z).length()

# Ronda 2026-12-08: os sólidos das bases saem do terreno.gd de uma vez só, pela marca "da_base". Antes era um erase por
# sólido, e cada erase varria a lista inteira comparando dicionário (~1.100 sólidos x ~100 das bases: 30 ms no PC a cada
# base que mudava). A ordem do resto fica a mesma e os das bases entram no fim, como antes
var _sol_por := {} # chave da base -> os sólidos dela no terreno.gd (os mesmos enquanto a base vem igual)
var _sol_cru := {} # chave da base -> o B.sol que fez a lista de _sol_por
var _sol_feito := false
static func _chave_sol(s: Dictionary) -> String:
	return "%s|%s|%s|%s|%s|%s|%s|%s|%s|%s" % [s.x, s.z, s.cos, s.sen, s.hw, s.hd, s.sobe, s.y1, s.base, s.R]

var _sol_areas: Array = [] # Rect2: onde as paredes das bases mudaram na última conta (_por_solidos)
func _por_solidos(iguais := {}) -> bool:
	var T = m.terreno
	if T == null:
		return false
	var por := {}
	var cru := {}
	var trecho := {} # chave -> [paredes iguais no começo da lista, iguais no fim]
	var novo: Array = []
	for B in bases:
		var k := str(B.k)
		var l = _sol_por.get(k) if iguais.has(k) else null
		var cb: Array = B.get("sol", [])
		cru[k] = cb
		if l == null:
			l = []
			# um prédio mexido muda poucas paredes da cidade (Galaxy A15, 2026-12-25: 38 a 52 ms por aviso, quase tudo
			# aqui): as do começo e as do fim da lista que vieram iguais continuam os MESMOS dicionários, e o terreno só
			# mexe nas do meio
			var lv: Array = _sol_por.get(k, [])
			var ca: Array = _sol_cru.get(k, [])
			var ini := 0
			var fim := 0
			if lv.size() == ca.size():
				var ate := mini(ca.size(), cb.size())
				while ini < ate and ca[ini] == cb[ini]:
					ini += 1
				while fim < ate - ini and ca[ca.size() - 1 - fim] == cb[cb.size() - 1 - fim]:
					fim += 1
			trecho[k] = [ini, fim]
			for i in cb.size():
				if i < ini:
					l.append(lv[i])
					continue
				if i >= cb.size() - fim:
					l.append(lv[lv.size() - cb.size() + i])
					continue
				var s: Dictionary = cb[i]
				l.append({"casa": true, "x": float(s.x), "z": float(s.z), "cos": float(s.cos), "sen": float(s.sen), "hw": float(s.hw), "hd": float(s.hd),
					"sobe": float(s.get("sobe", 0.0)), "y1": float(s.y1), "base": float(s.get("base", 0.0)), "R": float(s.R), "da_base": true})
		por[k] = l
		novo.append_array(l)
	# as áreas das paredes que entraram ou saíram (cada uma no círculo R dela, mais 1 m): só os terrenos com peça ali têm o
	# topo dos móveis mexido (construcao.solidos_base_mudaram)
	_sol_areas = []
	var vistos := {}
	for k in por:
		if not trecho.has(k): # a base veio igual
			continue
		var a: Array = _sol_por.get(k, [])
		var b: Array = por[k]
		a = a.slice(trecho[k][0], a.size() - trecho[k][1])
		b = b.slice(trecho[k][0], b.size() - trecho[k][1])
		var em_a := {} # (o Godot acha o dicionário como chave pela identidade, não pelo conteúdo: a chave é o texto dos números)
		for s in a:
			em_a[_chave_sol(s)] = true
		var em_b := {}
		for s in b:
			em_b[_chave_sol(s)] = true
		for s in a + b:
			var ks := _chave_sol(s)
			if (em_a.has(ks) and em_b.has(ks)) or vistos.has(ks):
				continue
			vistos[ks] = true
			var R: float = float(s.R) + 1.0
			_sol_areas.append(Rect2(float(s.x) - R, float(s.z) - R, 2.0 * R, 2.0 * R))
	for k in _sol_por: # a base que saiu: todas as paredes dela
		if not por.has(k):
			for s in _sol_por[k]:
				var R: float = float(s.R) + 1.0
				_sol_areas.append(Rect2(float(s.x) - R, float(s.z) - R, 2.0 * R, 2.0 * R))
	_sol_por = por
	_sol_cru = cru
	# 2026-12-22: veio igual (a fazenda de uma cidade mudou, nenhuma parede): a lista e a grade do terreno ficam como estão
	if novo == _sol and _sol_feito:
		return false
	_sol_feito = true
	var tinha := not _sol.is_empty()
	_sol = novo
	T.trocar_da_base(tinha, _sol) # (só as casas da grade de 4 m que as paredes tocam, terreno.gd)
	return true

# cada base vira uma vila no vilas_mundo.gd (casas = prédios; o resto = enfeites). O id leva o lugar: a base que muda de
# lugar (André 2026-11-22: "mudei a base e ela n foi") é outra vila, e a velha sai
var _vila_por := {} # chave da base -> o pedido dela ao vilas_mundo (o mesmo enquanto a base vem igual)
func _por_vilas(iguais := {}) -> void:
	var V = m.get("vilas_mundo")
	if V == null:
		return
	var lista: Array = []
	var por := {}
	for B in bases:
		var k := str(B.k)
		if iguais.has(k) and _vila_por.has(k):
			por[k] = _vila_por[k]
			lista.append(_vila_por[k])
			continue
		var casas: Array = []
		var enfeites: Array = []
		for p in B.get("pecas", []):
			if str(p.m) in ["pedra_6x6", "sobrado_6x6", "aurora_pousada", "aurora_paco", "aurora_torre", "forja", "aurora_portao"]:
				casas.append(p)
			elif str(p.m) in ["mesa_cla", "mesas_bar"]: # a Mesa do Clã / as mesinhas de bar da Taverna: desenhadas com o modelo delas (_enfeites_da_base, B.mesa)
				continue
			else:
				enfeites.append(p)
		# o hash das peças no id: vão, muro ou torre mudou, a base é montada de novo
		por[k] = {"id": "base_%s_%d_%d_%d_%d" % [str(B.k), int(B.nv), int(B.x), int(B.z), str(B.get("pecas", [])).hash() & 0xffffff], "x": float(B.x), "z": float(B.z), "casas": casas, "enfeites": enfeites, "pedra": true}
		lista.append(por[k])
	_vila_por = por
	V.por_bases(lista)

# onde o mato (grama) não nasce: o chão do telheiro da forja, com folga (André 2026-12-01: "a grama passando por cima do
# chão de madeira"). Vale também depois de mover (_por_enfeites refaz a lista e o mato nas duas áreas, a de antes e a nova)
var _sem_mato: Array = []
func sem_mato(x: float, z: float) -> bool:
	if not _sem_chao.is_empty() and _sem_chao.has(Vector2i(floori(x), floori(z))): # a rua e a praça pintadas da cidade
		return true
	for r: Rect2 in _sem_mato:
		if r.has_point(Vector2(x, z)):
			return true
	return false

# o Baú do Clã na porta do salão, as estacas nos cantos dos lotes e os nomes (clã em cima do salão, dono em cada lote)
# Ronda 2026-12-08: só a base que mudou é montada de novo. Antes, qualquer mudança (nível, recruta entrando num lote, a
# taxa) apagava e montava o desenho de TODAS as bases: no PC 225-229 ms por mudança (agora 31-50 ms); no Poco, 3,1 s
# numa base que mudou. A base que veio igual à que está montada fica como está (o salão até guarda a porta aberta); a que
# mudou ou saiu sai, a nova entra, e o mato e os móveis do salão só se refazem nas áreas delas. Com o chão novo, também
# as que ficam onde a altura do chão mudou (chao.rets, de _chao_das_bases), porque as estacas e os nomes ficam no chão
# (até a parte 25 de FPS, 2026-12-09, eram todas: ~370 ms no PC com 19 bases)
var _montadas := {} # chave da base -> {"B": a base como veio do servidor, "raiz": Node3D, "sem_mato": Array}
func _por_enfeites(chao := {}) -> void:
	var C = m.get("construcao")
	var rets: Array = chao.get("rets", [])
	var velhas := _montadas
	var ficam := {}
	for B in bases:
		var k := str(B.k)
		if not _perto.has(k): # longe: o desenho sai (e não é montado)
			continue
		var e = velhas.get(k)
		if e != null and not ficam.has(k) and is_instance_valid(e.raiz) and (rets.is_empty() or not _toca(rets, _pegada(B))):
			if e.B == B:
				ficam[k] = e
			elif _so_o_fogo(e.B, B): # só o fogo da forja mudou: acende sem montar a base de novo
				_acender_forja(e.raiz, B)
				e.B = B
				ficam[k] = e
	var antes_sm: Array = []
	for k in velhas: # as bases que mudaram ou saíram: o desenho velho sai antes de o novo entrar
		if ficam.has(k):
			continue
		var e: Dictionary = velhas[k]
		if is_instance_valid(e.raiz):
			# o nó velho fica até o fim do quadro (queue_free); com outro nome, o novo fica com "Base_<chave>" (com o nome
			# repetido o Godot chamaria o novo de "@Node3D@N")
			e.raiz.name = "Saindo_%d" % e.raiz.get_instance_id()
			e.raiz.queue_free()
		antes_sm.append_array(e.sem_mato)
	var novas := {}
	var feitas: Array = []
	for B in bases:
		var k := str(B.k)
		if novas.has(k) or not _perto.has(k):
			continue
		if ficam.has(k):
			novas[k] = ficam[k]
			continue
		var f := _enfeites_da_base(B, C)
		novas[k] = f
		feitas.append(f)
	_montadas = novas
	_nos.clear()
	_sem_mato = []
	for k in _montadas:
		var e: Dictionary = _montadas[k]
		_nos.append(e.raiz)
		_sem_mato.append_array(e.sem_mato)
	if m.mato != null: # o mato nasce de novo onde a forja saiu ou chegou
		var areas: Array = antes_sm.duplicate()
		for f: Dictionary in feitas:
			areas.append_array(f.sem_mato)
		# a fazenda e a forja que ficaram no mesmo lugar não refazem o mato delas (2026-12-25: 25 ms de sorteio no PC a cada
		# prédio mexido); se o relevo mudou, todas refazem
		var sm_novo: Array = []
		for f: Dictionary in feitas:
			sm_novo.append_array(f.sem_mato)
		for r: Rect2 in areas:
			if chao.is_empty() and antes_sm.has(r) and sm_novo.has(r):
				continue
			m.mato.refazer_area(r.position.x, r.position.y, r.end.x, r.end.y)

# o desenho de uma base: baú, forja, mesa, o nome do clã e os lotes (estacas e nome do dono)
func _enfeites_da_base(B: Dictionary, C) -> Dictionary:
	var sem: Array = []
	var raiz := Node3D.new()
	raiz.name = "Base_" + str(B.k)
	add_child(raiz)
	if C != null and B.get("bau") is Dictionary and C._modelos.has("bau_cla") and not B.bau.get("arm", false): # no Armazém: sem baú, só o lugar de abrir
		var bau: Node3D = C._copia("bau_cla") # _copia: o modelo guardado é escondido (até 2026-11-22 o baú não aparecia)
		bau.position = Vector3(float(B.bau.x), float(B.bau.y), float(B.bau.z))
		raiz.add_child(bau)
	# a bigorna embaixo do telheiro da forja (Nv 4+): a forja do clã serve de bigorna (André 2026-11-22: "mostra q tenho
	# fornalha mas n aparece")
	if C != null and B.get("forja") is Dictionary and C._modelos.has("bigorna"):
		var bg: Node3D = C._copia("bigorna")
		bg.position = Vector3(float(B.forja.x), _chao(float(B.forja.x), float(B.forja.z)), float(B.forja.z))
		bg.rotation.y = float(B.forja.get("ry", 0.0)) # a forja gira com o telheiro
		raiz.add_child(bg)
		# a fornalha no fundo do galpão (André 2026-11-23: "o fogão sumiu de novo"); a bigorna fica na frente, do lado de fora
		if B.forja.has("fx") and C._modelos.has("fornalha"):
			var fo: Node3D = C._copia("fornalha")
			var piso := _chao(float(B.forja.fx), float(B.forja.fz))
			for p in B.get("pecas", []):
				if str(p.m) == "forja":
					piso = float(p.y) + 0.03 # o piso de pedra do galpão (shared/base.js montarBase)
			fo.position = Vector3(float(B.forja.fx), piso, float(B.forja.fz)) # a boca da fornalha olha para a frente (+z)
			fo.rotation.y = float(B.forja.get("ry", 0.0))
			raiz.add_child(fo)
			# o fogo só acende trabalhando (André 2026-12-19, como a fornalha do terreno): forja.fogo = até quando (ms do servidor)
			var ch = fo.get_node_or_null("chama")
			if ch != null:
				ch.set_meta("fim", float(B.forja.get("fogo", 0.0)))
				ch.visible = float(B.forja.get("fogo", 0.0)) > Time.get_unix_time_from_system() * 1000.0
				_fogos_forja.append(ch)
	if C != null and B.get("forja") is Dictionary and B.forja.has("bx") and C._modelos.has("bancada"):
		var bc: Node3D = C._copia("bancada")
		bc.position = Vector3(float(B.forja.bx), _chao(float(B.forja.bx), float(B.forja.bz)), float(B.forja.bz))
		bc.rotation.y = float(B.forja.get("ry", 0.0))
		raiz.add_child(bc)
	# a Mesa do Clã na frente do salão (André 2026-11-25, shared/base.js montarBase); recolhida, ela é peça do lote 1
	# (construcao.gd desenha) e aqui não vem. A comida e o jantar ficam com o jantar.gd
	# as mesinhas de bar da Taverna (André 2026-12-21, B.mesa.bar): no lugar da mesa de palácio, os mesmos 8 lugares
	var mod_mesa := "mesas_bar" if B.get("mesa") is Dictionary and int(B.mesa.get("bar", 0)) == 1 else "mesa_cla"
	if C != null and B.get("mesa") is Dictionary and C._modelos.has(mod_mesa) and not B.mesa.has("peca"):
		var me: Node3D = C._copia(mod_mesa)
		# na Taverna (André 2026-12-19: "as reuniões do clã vão ser na taverna"): no assoalho dela (B.mesa.y, shared/base.js mesaBase)
		var ym: float = float(B.mesa.y) if B.mesa.has("tav") else _chao(float(B.mesa.x), float(B.mesa.z))
		me.position = Vector3(float(B.mesa.x), ym, float(B.mesa.z))
		me.rotation.y = float(B.mesa.get("ry", 0.0))
		raiz.add_child(me)
		if mod_mesa == "mesas_bar" and m.get("jantar") != null: # os banquinhos altos do balcão: o jantar.gd põe quem senta mais alto
			var tb := Transform3D(Basis(Vector3.UP, me.rotation.y), me.position)
			for kx in C.BALCAO_X:
				var q: Vector3 = tb * Vector3(float(kx), 0.0, C.BALCAO_Z)
				var ja := false
				for o: Vector3 in m.jantar.balcao:
					if o.distance_to(q) < 0.05:
						ja = true
				if not ja:
					m.jantar.balcao.append(q)
	for q in B.get("pecas", []): # o chão da forja: sem grama em cima nem colada
		if str(q.m) == "forja":
			sem.append(Rect2(float(q.x) - 4.0, float(q.z) - 4.0, 8.0, 8.0))
		elif C != null and str(q.m) == "cid_fazenda": # a terra arada dos canteiros da Fazenda (André 2026-12-19)
			_terra_fazenda(raiz, C, q, sem)
	var cor := Color("8fd0ff") if str(B.get("raca", "")) == "geada" else Color("ff9a3c")
	var hz := float(B.z) - float(B.get("centro", 14)) / 2.0 + 4.0
	raiz.add_child(_nome("Clã %s · Nv %d" % [str(B.n), int(B.nv)], Vector3(float(B.x), _chao(float(B.x), hz) + 9.5, hz), cor, 64))
	for l in B.get("lotes", []):
		var x0 := float(l[1])
		var z0 := float(l[2])
		var x1 := float(l[3])
		var z1 := float(l[4])
		for q in [Vector2(x0, z0), Vector2(x1, z0), Vector2(x0, z1), Vector2(x1, z1)]:
			raiz.add_child(_estaca(Vector3(q.x, _chao(q.x, q.y), q.y)))
		var dono := str(l[5]) if l.size() > 5 else ""
		var cx := (x0 + x1) / 2.0
		var cz := (z0 + z1) / 2.0
		raiz.add_child(_nome("Lote %d · %s" % [int(l[0]), dono] if dono != "" else "Lote %d · livre" % int(l[0]), Vector3(cx, _chao(cx, cz) + 2.2, cz), Color("f3e3c2"), 40))
	if B.get("cid") is Dictionary and B.cid.get("gov") is Dictionary:
		raiz.add_child(_placa_obra(B))
	if B.get("cid") is Dictionary: # toda obra da cidade (André 2026-12-18): a mesma placa, com o material e a hora de ficar pronta
		for o in B.cid.get("pr", []):
			if float(o[4]) > 0.0 and m.P.dados.cidade.predios.has(str(o[0])):
				raiz.add_child(_placa_predio(o))
	return {"B": B, "raiz": raiz, "sem_mato": sem}

# a placa em cima da obra da Casa do Governador (André 2026-12-18, "padrão Age of Empires"): o ícone de cada material com
# entregue/pedido (lenha 25/60) e, com tudo entregue, a hora em que fica pronta. Ícone e texto lado a lado pelo offset em
# pixels (billboard: a placa olha sempre para a câmera)
func _placa_obra(B: Dictionary) -> Node3D:
	return _placa(B.cid.gov, "Casa do Governador", Vector3(float(B.x), _chao(float(B.x), float(B.z)) + 6.0, float(B.z)))

# a placa de uma obra da cidade sem material (o[5] = o que falta, em recursos da cidade; ícone do item que se entrega)
func _placa_predio(o: Array) -> Node3D:
	var T: Dictionary = m.P.dados.cidade.predios[str(o[0])]
	var itens: Dictionary = m.P.dados.cidade.get("itemDe", {})
	var pos := Vector3(float(o[1]), _chao(float(o[1]), float(o[2])) + 4.5, float(o[2]))
	var falta = o[5] if o.size() > 5 else null
	var fim := float(o[6]) if o.size() > 6 else 0.0
	var horas := float(o[7]) if o.size() > 7 else float(T.get("obraH", 1))
	var barra := _barra_placa(clampf(1.0 - float(o[4]) / maxf(1.0, horas), 0.0, 1.0), Color("7fd66b"), 34.0) # o tempo da obra: enche e fica verde (André 2026-12-18)
	if falta is Dictionary: # esperando material: ícone e entregue/pedido, e a barra do material
		var c := {}
		var mm := {}
		for r in T.custo:
			var it := str(itens.get(r, r))
			c[it] = int(T.custo[r])
			mm[it] = int(T.custo[r]) - int(falta.get(r, 0))
		var pl := _placa({"c": c, "m": mm, "fim": 0}, str(T.nome), pos) # embaixo da barra, o material que falta
		pl.add_child(barra)
		return pl
	# material todo entregue: a barra do tempo e a hora em que fica pronta (o[6] fim em ms, o[7] horas da obra)
	var pl2 := _placa({"c": {}, "fim": fim}, str(T.nome), pos)
	pl2.add_child(barra)
	return pl2

func _placa_texto(t: String, cor: Color) -> Label3D:
	var l := _nome(t, Vector3.ZERO, cor, 44)
	l.pixel_size = 0.02
	l.visibility_range_end = 160.0
	return l

# a barrinha da placa (0 a 1): uma imagem pequena feita aqui, que olha para a câmera como o texto
func _barra_placa(f: float, cor: Color, y: float) -> Sprite3D:
	var W := 120
	var H := 14
	var im := Image.create(W, H, false, Image.FORMAT_RGBA8)
	im.fill(Color(0.08, 0.06, 0.05, 0.85))
	var cheio := int(round((W - 4) * clampf(f, 0.0, 1.0)))
	if cheio > 0:
		im.fill_rect(Rect2i(2, 2, cheio, H - 4), cor)
	var sp := Sprite3D.new()
	sp.texture = ImageTexture.create_from_image(im)
	sp.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	sp.pixel_size = 0.02 * 1.6
	sp.offset = Vector2(0, y) / 1.6
	sp.visibility_range_end = 160.0
	return sp

func _placa(g: Dictionary, nome: String, pos: Vector3) -> Node3D:
	var raiz := Node3D.new()
	raiz.name = "PlacaObra"
	raiz.position = pos
	var ps := 0.02 # grande: lê de longe, como no Age of Empires
	var linha := 0
	var titulo := _nome(nome, Vector3.ZERO, Color("ffe7a8"), 52)
	titulo.offset = Vector2(0, 70)
	raiz.add_child(titulo)
	if float(g.get("fim", 0)) > 0.0:
		# contagem regressiva que anda sozinha (André 2026-12-18: "em quanto tempo fica pronto, com contagem regressiva")
		var l := _nome(pronta_em(float(g.fim)), Vector3.ZERO, Color("b8f0a8"), 48)
		l.set_meta("fim", float(g.fim))
		_contagens.append(l)
		raiz.add_child(l)
		return _placa_grande(raiz, ps)
	for r in g.get("c", {}):
		var y := -linha * 64.0
		var ic := Sprite3D.new()
		ic.texture = preload("res://menu.gd").icone_tex("it_" + str(r))
		ic.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		if ic.texture != null:
			ic.pixel_size = ps * 56.0 / float(maxi(1, ic.texture.get_height()))
			ic.offset = Vector2(-60, y) / (ic.pixel_size / ps)
		ic.no_depth_test = false
		ic.visibility_range_end = 160.0
		raiz.add_child(ic)
		var txt := _nome("%d/%d" % [int(g.get("m", {}).get(r, 0)), int(g.c[r])], Vector3.ZERO, Color.WHITE if int(g.get("m", {}).get(r, 0)) < int(g.c[r]) else Color("b8f0a8"), 52)
		txt.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
		txt.offset = Vector2(-20, y)
		raiz.add_child(txt)
		linha += 1
	return _placa_grande(raiz, ps)

# a terra arada dos 6 canteiros da Fazenda pronta (shared/dados.js CIDADE.fazenda): a mesma da horta (construcao.gd _malha_terra e
# _mat_terra: sulcos, cor e a borda que se desfaz no chão com ruído), seguindo o chão; um desenho só para a fazenda inteira. As
# plantas e o fazendeiro são da cidade viva (cidade_viva.gd). O mato não nasce em cima (sem)
# FPS 2026-12-24 (Poco do André, app 5754: a cidade que chegava perto parava o quadro 185 ms em b:enfeites): a terra
# arada são ~6.300 pontos, cada um com três ruídos e a altura do chão, contados no GDScript (~40 ms no PC). Ela só
# aparece a menos de 100 m (visibility_range_end) e a cidade monta a 260 m, então a conta agora corre em pedaços de
# TERRA_QUADRO_US por quadro (_passo_terras) e a malha entra quando fica pronta, igual à de antes. Embaixo da capa da
# entrada, no aviso das bases sem jogo rodando e no teste, sai inteira na hora (_terra_agora), como antes.
const TERRA_QUADRO_US := 3000
var _terras: Array = [] # contas da terra arada esperando a vez
# a terra pronta de cada fazenda, pelo lugar dela (2026-12-25): mexer em outro prédio da cidade refazia a terra de todas as
# fazendas (3 ms por quadro durante 1 s) e ela sumia nesse tempo. Vale até o relevo de alguma cidade mudar (do_servidor)
var _terra_prontas := {} # "x|z|ry" -> Mesh
const TERRA_PRONTAS_MAX := 32
var _terra_agora := true

func _terra_fazenda(raiz: Node3D, C, q: Dictionary, sem: Array) -> void:
	var F: Dictionary = m.P.dados.get("cidade", {}).get("fazenda", {})
	var t := Transform3D(Basis(Vector3.UP, float(q.get("ry", 0.0))), Vector3(float(q.x), 0.0, float(q.z)))
	const R := 0.25 # quanto a terra solta passa da borda do canteiro
	# André 2026-12-20 ("quero que realmente não tenha essa divisória, eu quero que seja um lote só"): um lote só de terra,
	# do tamanho dos 6 canteiros juntos (as plantas continuam nos lugares de CIDADE.fazenda.canteiros); o degradê só na borda
	var lote := [INF, INF, -INF, -INF]
	for c6 in F.get("canteiros", []):
		lote = [minf(lote[0], float(c6[0])), minf(lote[1], float(c6[1])), maxf(lote[2], float(c6[2])), maxf(lote[3], float(c6[3]))]
	if not (lote[0] < lote[2]):
		return
	var cr: Array = lote
	var x0 := float(cr[0]) - R
	var x1 := float(cr[2]) + R
	var z0 := float(cr[1]) - R
	var z1 := float(cr[3]) + R
	var c0: Vector3 = t * Vector3(x0, 0.0, z0)
	var c1: Vector3 = t * Vector3(x1, 0.0, z1)
	sem.append(Rect2(minf(c0.x, c1.x), minf(c0.z, c1.z), absf(c1.x - c0.x), absf(c1.z - c0.z)))
	var tf := {"raiz": raiz, "C": C, "t": t, "x0": x0, "x1": x1, "z0": z0, "z1": z1,
		"hx": (float(cr[2]) - float(cr[0])) / 2.0, "hz": (float(cr[3]) - float(cr[1])) / 2.0,
		"mx": (float(cr[0]) + float(cr[2])) / 2.0, "mz": (float(cr[1]) + float(cr[3])) / 2.0,
		"nx": int(round((x1 - x0) * 8.0)), "nz": int(round((z1 - z0) * 12.0)), "j": 0, "ji": 0,
		"P": PackedVector3Array(), "Co": PackedColorArray(), "U": PackedVector2Array(), "A": PackedFloat32Array(), "I": PackedInt32Array()}
	tf.lugar = "%s|%s|%s" % [q.x, q.z, q.get("ry", 0.0)]
	if _terra_prontas.has(tf.lugar):
		_terra_no(tf, _terra_prontas[tf.lugar])
	elif _terra_agora:
		_terra_passo(tf, -1)
	else:
		_terras.append(tf)

# a vez das contas da terra (um pedaço por quadro); a cidade que saiu antes de a terra ficar pronta larga a conta
func _passo_terras() -> void:
	if _terras.is_empty():
		return
	var t0 := Time.get_ticks_usec()
	while not _terras.is_empty() and Time.get_ticks_usec() - t0 < TERRA_QUADRO_US:
		var tf: Dictionary = _terras[0]
		if tf.has("tarefa") and not WorkerThreadPool.is_task_completed(tf.tarefa):
			break # as normais ainda na linha de fundo: volta no quadro seguinte
		if not is_instance_valid(tf.raiz) or (tf.raiz as Node).is_queued_for_deletion():
			if tf.has("tarefa"):
				WorkerThreadPool.wait_for_task_completion(tf.tarefa)
			_terras.pop_front()
			continue
		if _terra_passo(tf, t0 + TERRA_QUADRO_US):
			_terras.pop_front()
	_parte("b:terra", t0)

# conta a terra até o tempo "ate" (µs; -1 = até o fim); true = pronta (a malha já entrou na raiz)
func _terra_passo(tf: Dictionary, ate: int) -> bool:
	var C = tf.C
	var t: Transform3D = tf.t
	var x0: float = tf.x0
	var x1: float = tf.x1
	var z0: float = tf.z0
	var z1: float = tf.z1
	var hx: float = tf.hx
	var hz: float = tf.hz
	var mx: float = tf.mx
	var mz: float = tf.mz
	var nx: int = tf.nx
	var nz: int = tf.nz
	var P: PackedVector3Array = tf.P
	var Co: PackedColorArray = tf.Co
	var U: PackedVector2Array = tf.U
	var A: PackedFloat32Array = tf.A
	var I: PackedInt32Array = tf.I
	if tf.has("tarefa"): # as normais e a malha em listas ficaram prontas na linha de fundo
		WorkerThreadPool.wait_for_task_completion(tf.tarefa)
		tf.erase("tarefa")
		var am := ArrayMesh.new()
		if not (tf.saida as Array).is_empty():
			am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, tf.saida) # (o mesmo que SurfaceTool.commit faz)
		_terra_no(tf, am)
		return true
	var pronta := false
	while true:
		if tf.j <= nz: # uma linha de pontos
			var j: int = tf.j
			for i in nx + 1:
				var lx := x0 + (x1 - x0) * i / nx
				var lz := z0 + (z1 - z0) * j / nz
				var w: Vector3 = t * Vector3(lx, 0.0, lz)
				var qq := Vector2(maxf(0.0, absf(lx - mx) - (hx - 0.16)), maxf(0.0, absf(lz - mz) - (hz - 0.16))).length()
				if qq > 0.0:
					qq += (C._ruido(w.x * 2.3, w.z * 2.3) - 0.5) * 0.26 + (C._ruido(w.x * 7.1 + 9.0, w.z * 7.1 + 3.0) - 0.5) * 0.1
				var tt := clampf(qq / 0.3, 0.0, 1.0)
				var f := 1.0 - tt * tt * (3.0 - 2.0 * tt)
				var rg := -cos(lz * PI * 6.0) # sulcos ao comprido do canteiro
				var n2: float = C._ruido(w.x * 3.1 + 17.0, w.z * 3.1 + 5.0)
				P.append(Vector3(w.x, _chao(w.x, w.z) + 0.018 + (0.04 + rg * 0.034 + (n2 - 0.5) * 0.014) * f, w.z))
				var br := 0.93 + (n2 - 0.5) * 0.24 + rg * 0.13 + (1.0 - f) * 0.07
				var a := minf(1.0, f * 1.6)
				Co.append(Color(br, br * 0.985, br * 0.965, a))
				A.append(a)
				U.append(Vector2(w.x, w.z) * 0.5)
			tf.j = j + 1
		elif tf.ji < nz: # uma linha de triângulos
			var j: int = tf.ji
			for i in nx:
				var p0 := j * (nx + 1) + i
				var p1 := p0 + nx + 1
				if A[p0] + A[p0 + 1] + A[p1] + A[p1 + 1] < 0.01:
					continue
				I.append_array([p0, p0 + 1, p1, p0 + 1, p1 + 1, p1])
			tf.ji = j + 1
		else:
			pronta = true
			break
		if ate >= 0 and Time.get_ticks_usec() >= ate:
			break
	# (os Packed* são cópias por valor no GDScript: devolve ao dicionário o que cresceu)
	tf.P = P
	tf.Co = Co
	tf.U = U
	tf.A = A
	tf.I = I
	if not pronta:
		return false
	if I.is_empty():
		return true
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = P
	arr[Mesh.ARRAY_COLOR] = Co
	arr[Mesh.ARRAY_TEX_UV] = U
	arr[Mesh.ARRAY_INDEX] = I
	if ate >= 0:
		# as normais (SurfaceTool.generate_normals, ~10 ms no PC) numa linha de fundo; a malha entra no quadro em que ficar pronta
		tf.saida = []
		tf.tarefa = WorkerThreadPool.add_task(_terra_normais.bind(tf, arr))
		return false
	var st := SurfaceTool.new()
	st.create_from_arrays(arr)
	st.generate_normals()
	_terra_no(tf, st.commit())
	return true

static func _terra_normais(tf: Dictionary, arr: Array) -> void:
	var st := SurfaceTool.new()
	st.create_from_arrays(arr)
	st.generate_normals()
	tf.saida = st.commit_to_arrays()

func _terra_no(tf: Dictionary, malha: Mesh) -> void:
	var C = tf.C
	if tf.has("lugar"):
		if _terra_prontas.size() >= TERRA_PRONTAS_MAX:
			_terra_prontas.clear()
		_terra_prontas[tf.lugar] = malha
	var mi := MeshInstance3D.new()
	mi.name = "TerraFazenda"
	mi.mesh = malha
	mi.material_override = C._mat_terra(true) # sempre molhada: a terra preta da horta regada (André 2026-12-20: "deixa sempre ele molhadinho")
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.visibility_range_end = 100.0 # como a terra da horta (construcao.gd TERRA_LONGE)
	mi.visibility_range_end_margin = 8.0
	mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
	tf.raiz.add_child(mi)

func _chao(x: float, z: float) -> float:
	return maxf(0.0, m.terreno.relevo(x, z)) if m.terreno != null else 0.0

# onde o desenho da base lê o chão (_chao): o centro, os lotes (estacas e nomes), a forja, a mesa e as peças
func _pegada(B: Dictionary) -> Rect2:
	var hc := float(B.get("centro", 14)) / 2.0
	var r := Rect2(float(B.x) - hc, float(B.z) - hc, hc * 2.0, hc * 2.0)
	for l in B.get("lotes", []):
		r = r.expand(Vector2(float(l[1]), float(l[2]))).expand(Vector2(float(l[3]), float(l[4])))
	for q in B.get("pecas", []):
		r = r.expand(Vector2(float(q.x), float(q.z)))
		if str(q.m).begins_with("cid_fazenda"): # a terra arada dos canteiros vai até 7,5 m do meio da Fazenda
			r = r.merge(Rect2(float(q.x) - 7.5, float(q.z) - 7.5, 15.0, 15.0))
	for nome in ["bau", "forja", "mesa", "frente"]:
		var p = B.get(nome)
		if p is Dictionary:
			for par in [["x", "z"], ["fx", "fz"], ["bx", "bz"]]:
				if p.has(par[0]) and p.has(par[1]):
					r = r.expand(Vector2(float(p[par[0]]), float(p[par[1]])))
	return r.grow(1.0)

static func _toca(rets: Array, r: Rect2) -> bool:
	for q: Rect2 in rets:
		if q.intersects(r):
			return true
	return false

var _mat_estaca: StandardMaterial3D
# FPS 2026-12-23 (Poco do André, app 5625, Vila da Clareira com várias cidades de clã juntas: b:enfeites 137 ms num quadro):
# cada estaca criava o seu cilindro, a sua caixa e o material do pano (120 estacas = 15 ms no PC, quase tudo o desenho da
# cidade). Agora as estacas dividem a mesma malha e o mesmo material: mesmo tamanho, cor e lugar (teste
# ferramentas/testes/bases_perto.gd)
static var _cil_estaca: CylinderMesh
static var _pano_estaca: BoxMesh
static var _mat_pano: StandardMaterial3D
func _estaca(p: Vector3) -> Node3D:
	if _mat_estaca == null:
		_mat_estaca = StandardMaterial3D.new()
		_mat_estaca.albedo_color = Color(0.45, 0.3, 0.18)
		_mat_estaca.roughness = 0.9
	if _cil_estaca == null:
		_cil_estaca = CylinderMesh.new()
		_cil_estaca.top_radius = 0.06
		_cil_estaca.bottom_radius = 0.08
		_cil_estaca.height = 1.1
		_pano_estaca = BoxMesh.new()
		_pano_estaca.size = Vector3(0.02, 0.22, 0.32)
		_mat_pano = StandardMaterial3D.new()
		_mat_pano.albedo_color = Color(0.62, 0.12, 0.1)
	var mi := MeshInstance3D.new()
	mi.mesh = _cil_estaca
	mi.material_override = _mat_estaca
	mi.position = p + Vector3(0, 0.5, 0)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.visibility_range_end = VE_NOME
	# o pano vermelho do clã no alto da estaca
	var pano := MeshInstance3D.new()
	pano.mesh = _pano_estaca
	pano.material_override = _mat_pano
	pano.position = Vector3(0, 0.4, 0.16)
	mi.add_child(pano)
	return mi

func _nome(txt: String, p: Vector3, cor: Color, tam: int) -> Label3D:
	var l := Label3D.new()
	l.text = Idioma.frase(txt)
	l.position = p
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.font_size = tam
	l.pixel_size = 0.006
	l.modulate = cor
	l.outline_size = 10
	l.outline_modulate = Color(0.05, 0.04, 0.03, 0.9)
	l.no_depth_test = false
	l.visibility_range_end = VE_NOME if tam < 60 else 160.0
	return l

func _placa_grande(raiz: Node3D, ps: float) -> Node3D:
	for l in raiz.get_children():
		if l is Label3D:
			l.pixel_size = ps
			l.visibility_range_end = 160.0
	return raiz

# ---------- escolher o lugar da base (André 2026-11-22: "a gente sai do menu e pode escolher exatamente onde a gente
# quer posicionar") ----------
# "Escolher o lugar da base" no painel do Clã fecha o menu e liga a prévia: o contorno da base no Nv 6 (o centro e os 6
# lotes, o tamanho máximo, que é o que as regras conferem) anda junto com o herói, verde onde pode e vermelho onde não
# pode (o servidor confere com as mesmas regras de fundar: shared/base.js verLugarBase). Embaixo, o motivo e os botões
# "Fundar aqui" e "Cancelar".
var posicionando := false
var _prev: MultiMeshInstance3D
var _prev_mat: StandardMaterial3D
var _ui: CanvasLayer
var _ui_txt: Label
var _ui_ok: Button
var _ver_t := 0.0
var _ver_pos := Vector2(INF, INF)
var _ver_ok := false
var _ver_resp := Vector2(INF, INF)

func comecar_escolha() -> void:
	posicionando = true
	_ver_pos = Vector2(INF, INF)
	_ver_resp = Vector2(INF, INF)
	_ver_ok = false
	if _prev == null:
		_prev = MultiMeshInstance3D.new()
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		var bx := BoxMesh.new()
		bx.size = Vector3(2.05, 0.12, 0.35)
		mm.mesh = bx
		_prev.multimesh = mm
		_prev_mat = StandardMaterial3D.new()
		_prev_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_prev_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_prev.material_override = _prev_mat
		_prev.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_prev)
	_prev.visible = true
	if _ui == null:
		_ui = CanvasLayer.new()
		_ui.layer = 20
		add_child(_ui)
		var cx := PanelContainer.new()
		cx.anchor_left = 0.5
		cx.anchor_right = 0.5
		cx.offset_left = -330
		cx.offset_right = 330
		cx.offset_top = 70
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(0.08, 0.06, 0.04, 0.85)
		sb.set_corner_radius_all(12)
		sb.set_content_margin_all(10)
		cx.add_theme_stylebox_override("panel", sb)
		_ui.add_child(cx)
		var v := VBoxContainer.new()
		v.add_theme_constant_override("separation", 8)
		cx.add_child(v)
		_ui_txt = Label.new()
		_ui_txt.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		_ui_txt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_ui_txt.add_theme_font_size_override("font_size", 18)
		v.add_child(_ui_txt)
		var h := HBoxContainer.new()
		h.alignment = BoxContainer.ALIGNMENT_CENTER
		h.add_theme_constant_override("separation", 14)
		v.add_child(h)
		_ui_ok = _botao("Fundar aqui", func(): m.rede("cla", {"acao": "base"}))
		h.add_child(_ui_ok)
		h.add_child(_botao("Cancelar", parar_escolha))
	_ui.visible = true
	_mostrar("Ande até onde quer a base. O círculo mostra o tamanho final da cidade.", Color(1, 0.95, 0.8), false)

func _botao(t: String, fn: Callable) -> Button:
	var b := Button.new()
	b.text = Idioma.frase(t)
	b.custom_minimum_size = Vector2(180, 54)
	b.add_theme_font_size_override("font_size", 20)
	b.pressed.connect(fn)
	return b

func parar_escolha() -> void:
	posicionando = false
	if _prev != null:
		_prev.visible = false
	if _ui != null:
		_ui.visible = false

func _mostrar(t: String, cor: Color, pode: bool) -> void:
	_ui_txt.text = Idioma.frase(t)
	_ui_txt.add_theme_color_override("font_color", cor)
	_ui_ok.disabled = not pode

# resposta do servidor (evento "baseVer")
func ver_resposta(ev: Dictionary) -> void:
	if not posicionando:
		return
	_ver_resp = Vector2(float(ev.get("x", 0)), float(ev.get("z", 0)))
	_ver_ok = bool(ev.get("ok", false))
	if _ver_ok:
		_mostrar("Pode fundar aqui!", Color(0.55, 1.0, 0.6), true)
	else:
		_mostrar(str(ev.get("motivo", "Aqui não pode")), Color(1.0, 0.55, 0.45), false)
	_cor_prev()

func _cor_prev() -> void:
	if _prev_mat == null:
		return
	var certo := _ver_resp.distance_to(_ver_pos) < 0.6
	_prev_mat.albedo_color = Color(0.25, 1.0, 0.4, 0.85) if certo and _ver_ok else (Color(1.0, 0.3, 0.25, 0.85) if certo else Color(1.0, 0.9, 0.5, 0.7))

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:base_cla", us_parte)
		if us_parte >= 1000:
			L_parte.ev("base_cla", t0_parte)

# "Pronta em 3h 12m" / "Pronta em 4m 05s" (fim em ms do relógio do servidor)
static func tempo_falta(fim: float) -> String:
	var s := maxi(0, int((fim - Time.get_unix_time_from_system() * 1000.0) / 1000.0))
	return "%dh %02dm" % [s / 3600, (s % 3600) / 60] if s >= 3600 else "%dm %02ds" % [s / 60, s % 60]

static func pronta_em(fim: float) -> String:
	return Idioma.t("Pronta em %s") % tempo_falta(fim)

# só o fogo da forja de alguma base mudou (pôr item na fornalha do clã): acende ou apaga e pronto, sem ler o chão, os
# sólidos e os móveis de todas as bases de novo (André 2026-12-19: "as fornalhas estão travando tudo... dá até desconect")
func _so_fogo_mudou(lista: Array, meu_novo: String, amigas_novas) -> bool:
	if meu_novo != meu or amigas_novas != amigas or lista.size() != bases.size():
		return false
	var mudou: Array = []
	for i in lista.size():
		var a = bases[i]
		var b = lista[i]
		if not (a is Dictionary and b is Dictionary) or str(a.get("k", "")) != str(b.get("k", "")):
			return false
		if a == b:
			continue
		if not _so_o_fogo(a, b):
			return false
		mudou.append(b)
	for b in mudou:
		var e = _montadas.get(str(b.k))
		if (e == null or not is_instance_valid(e.raiz)) and _perto.has(str(b.k)):
			return false
	for b in mudou:
		var e = _montadas.get(str(b.k))
		if e == null: # longe, sem desenho: só o dado muda
			continue
		_acender_forja(e.raiz, b)
		e.B = b
	bases = lista
	return true

# a base nova é a velha com outro fogo na forja (shared/simulacao.js fogoForjaBase) ou outro número no farm guardado dos
# prédios da cidade (cid.fm, shared/cidade.js: a virada da hora e o Colher)? Nada do desenho muda: o dado troca e pronto.
# André 2026-12-23: "coletar os itens da Farm pedreira e madeireira da vila tá dando uma lagg absurdo" (Poco: ev:bases
# 240-405 ms por colheita, b:enfeites 170-314 ms, a cidade inteira montada de novo por causa de um número)
static func _so_o_fogo(a: Dictionary, b: Dictionary) -> bool:
	return _sem_numeros(a) == _sem_numeros(b)

static func _sem_numeros(B: Dictionary) -> Dictionary:
	var r := B.duplicate()
	if B.get("forja") is Dictionary:
		r.forja = (B.forja as Dictionary).duplicate()
		r.forja.erase("fogo")
	if B.get("cid") is Dictionary:
		r.cid = (B.cid as Dictionary).duplicate()
		r.cid.erase("fm") # só o botão do farm (construcao.gd _farm_de) lê
	return r

func _acender_forja(raiz: Node, B: Dictionary) -> void:
	if not (B.get("forja") is Dictionary):
		return
	var fim := float(B.forja.get("fogo", 0.0))
	for f in _fogos_forja:
		if is_instance_valid(f) and raiz.is_ancestor_of(f):
			f.set_meta("fim", fim)
			f.visible = fim > Time.get_unix_time_from_system() * 1000.0

var _contagens: Array = [] # os textos de contagem das placas de obra
var _fogos_forja: Array = [] # o fogo da fornalha das forjas (apaga sozinho quando a carga acaba)
var _conta_t := 0.0
func _contar(dt: float) -> void:
	_conta_t -= dt
	if _conta_t > 0.0 or (_contagens.is_empty() and _fogos_forja.is_empty()):
		return
	_conta_t = 1.0
	var agora := Time.get_unix_time_from_system() * 1000.0
	var acesos: Array = []
	for f in _fogos_forja:
		if is_instance_valid(f):
			var v := float(f.get_meta("fim", 0.0)) > agora
			if f.visible != v:
				f.visible = v
			acesos.append(f)
	_fogos_forja = acesos
	var vivos: Array = []
	for l in _contagens:
		if is_instance_valid(l) and l.is_inside_tree():
			var t := pronta_em(float(l.get_meta("fim")))
			if l.text != t:
				l.text = t
			vivos.append(l)
	_contagens = vivos

func _process_parte(dt: float) -> void:
	_contar(dt)
	_montar_perto(dt)
	_passo_terras()
	if not posicionando:
		return
	if not meu.is_empty() or m.heroi == null:
		parar_escolha()
		return
	var p := Vector2(roundf(m.heroi.position.x), roundf(m.heroi.position.z))
	if p != _ver_pos:
		_ver_pos = p
		_desenhar_prev(p)
		_cor_prev()
		if _ui_ok:
			_ui_ok.disabled = true
	_ver_t -= dt
	if _ver_t <= 0.0 and _ver_resp.distance_to(_ver_pos) > 0.6:
		_ver_t = 0.5
		m.rede("cla", {"acao": "baseVer"})

# a terra que uma cidade em (x, z) guarda para crescer (a conta de shared/base.js raioReserva): na zona segura a da Aldeia,
# fora dela a da Capital
func raio_reserva(x: float, z: float) -> float:
	var c: Dictionary = m.mundo.get("claBase", {})
	return float(c.get("raioSegura", 38.0)) if ZonaInicial.dentro(x, z, 0.0) else float(c.get("raioMax", 45.0))

# o contorno: o círculo dessa terra (André 2026-12-24), em pedaços de 2 m que acompanham o chão
func _desenhar_prev(c: Vector2) -> void:
	var raio := raio_reserva(c.x, c.y)
	var ts: Array = []
	var n := int(ceilf(TAU * raio / 2.0))
	for i in n:
		var ang := TAU * i / n
		var q := c + Vector2(cos(ang), sin(ang)) * raio
		ts.append(Transform3D(Basis(Vector3.UP, -ang - PI * 0.5), Vector3(q.x, _chao(q.x, q.y) + 0.12, q.y)))
	var mm := _prev.multimesh
	mm.instance_count = ts.size()
	for i in ts.size():
		mm.set_instance_transform(i, ts[i])

# ---------- chão nivelado e estrada da base (André 2026-11-23; a mesma conta do servidor: shared/terrapleno.js) ----------
# O servidor manda o y do platô, até onde a rampa vai (wmax) e os pontos da estrada [x, z, y, ...]. Aqui a grade do
# mundo (terreno.gd mundo_g.h) muda igual à do servidor: o chão volta ao de antes onde a base saiu, e os pedaços do chão,
# as árvores da mata em volta são refeitos, e o resto que fica em cima do chão escuta o aviso terreno.chao_mudou. A estrada
# é uma faixa de terra batida em cima do chão.
const RIO_LEITO := 9 # shared/terrapleno.js
const RIO_BORDA := 2.0
const TP := {"meio": 33.0, "nucleo": 40.0, "nucleoViz": 30.0, "beira": 32.0, "rampa": 0.25, "wMin": 6.0, "wMax": 90.0, "larg": 5.6, "borda": 11.0} # larg 5,6: os 4 cantos da grade embaixo da estrada ficam no perfil (o chão desenhado não cobre a estrada)
var _chao_sig := "" # até a parte 25 do FPS: a lista inteira em texto, para pular quando nada mudou (agora: por base, em _chao_lista)
var _orig := {} # k da grade -> altura de antes
var _estradas := {} # chave da base -> MeshInstance3D da estrada dela
var _na_estrada := {} # Vector2i(x / 2, z / 2) -> true (o mato não nasce na estrada)
# a estradinha que a cidade abre até a estrada (André 2026-12-24: "tem umas árvores em cima dela"): os pontos dela fora
# da cidade, por casa de 8 m. A árvore de enfeite com o tronco a menos de ENFEITE_ESTRADINHA m do meio dela não aparece
# enquanto a estradinha existir (main.gd tirar_enfeite_das_cidades); a cidade muda de lugar, a árvore volta. Mesma folga das
# estradas do mundo: 4,5 m da beira (ferramentas/cenario/plantio-mapa.mjs ESTR_ENFEITE) + meia largura (TP.larg / 2)
const ENFEITE_ESTRADINHA := 7.3
var _estradinha := {} # Vector2i(x / 8, z / 8) -> PackedVector2Array
func na_estradinha(x: float, z: float) -> bool:
	var i := floori(x / 8.0)
	var j := floori(z / 8.0)
	for a in range(i - 1, i + 2):
		for b in range(j - 1, j + 2):
			var l = _estradinha.get(Vector2i(a, b))
			if l == null:
				continue
			for q: Vector2 in l:
				if absf(q.x - x) < ENFEITE_ESTRADINHA and absf(q.y - z) < ENFEITE_ESTRADINHA and q.distance_squared_to(Vector2(x, z)) < ENFEITE_ESTRADINHA * ENFEITE_ESTRADINHA:
					return true
	return false
# as casas de tam m por onde a estradinha passa (main.gd tirar_enfeite_das_cidades)
func pedacos_estradinha(tam: float) -> Dictionary:
	var r := {}
	for c in _estradinha:
		for q: Vector2 in _estradinha[c]:
			for i in range(floori((q.x - ENFEITE_ESTRADINHA) / tam), floori((q.x + ENFEITE_ESTRADINHA) / tam) + 1):
				for j in range(floori((q.y - ENFEITE_ESTRADINHA) / tam), floori((q.y + ENFEITE_ESTRADINHA) / tam) + 1):
					r[Vector2i(i, j)] = true
	return r
var _mat_estrada: ShaderMaterial
var _ruas := {} # chave da base -> pontos da estrada (Vector3: x, y, z)

# o "Ir" (rota.gd) entra e sai da base pelo portão: da frente do Baú do Clã, um pouco de lado (a fogueira fica no meio),
# até o portão e daí pela estrada da base
func _rede_rota() -> void:
	var R = m.get("rota")
	if R == null or not R.has_method("por_bases"):
		return
	var linhas := {}
	for B in bases:
		var pts: Array = _ruas.get(str(B.k), [])
		var fr = B.get("bau") if B.get("bau") is Dictionary else B.get("frente") # baú recolhido: a rota sai da porta do salão
		if pts.is_empty() or not (fr is Dictionary):
			continue
		var hc := float(B.get("centro", 14)) / 2.0
		var bx := float(B.x)
		var bz := float(B.z)
		var l: Array = [Vector2(float(fr.x) + 1.6, float(fr.z) + 1.3), Vector2(bx + 1.6, bz + hc - 1.0), Vector2(bx + 1.0, bz + hc + 1.5)]
		if _raio_de(str(B.k)) > 0.0: # na cidade a rede só chega até o limite: lá dentro o caminho sai dos prédios de agora (rota_cidade.gd)
			pts = _trecho_fora_da_cidade(str(B.k), pts)
			l = []
		for p in pts:
			l.append(Vector2(p.x, p.z))
		linhas[str(B.k)] = l
	R.por_bases(linhas)

static func _sv(t: float) -> float:
	var u := clampf(t, 0.0, 1.0)
	return u * u * (3.0 - 2.0 * u)

static func ruido_chao(x: float, z: float) -> float:
	return 0.6 * sin(x * 0.21 + z * 0.13) + 0.4 * sin(z * 0.29 - x * 0.17)

func _rio_em(g: Dictionary, k: int) -> bool:
	var rio: String = g.get("rio", "")
	return rio.length() > k and rio.unicode_at(k) > 48

func _estrada_em(g: Dictionary, k: int) -> bool:
	var e: String = g.get("estrada", "")
	return e.length() > k and e.unicode_at(k) > 48

# Estrada intocável (André 2026-12-24; a mesma conta de shared/terrapleno.js distEstrada/fatorEstrada): a distância de
# chanfro (3 = um passo da grade) até a estrada, o mar ou o rio mais perto, do mundo_grade.json (dEstrada); TETO = longe
const DIST_TETO := 120
static func _dist_estrada(g: Dictionary, k: int) -> int:
	var de: String = g.get("dEstrada", "")
	return de.unicode_at(k) - 48 if de.length() > k else DIST_TETO

# o fator (0 na estrada, 1 longe) com que o chão novo da cidade vale numa casa a dc da estrada, mudando dif m
static func _fator_estrada(passo: float, dc: int, dif: float) -> float:
	if dc >= DIST_TETO:
		return 1.0
	var dm := float(dc) * passo / 3.0 - passo
	if dm <= 0.0:
		return 0.0
	var W := minf(float(DIST_TETO) * passo / 3.0 - passo, maxf(TP.wMin, absf(dif) / TP.rampa))
	return 1.0 if dm >= W else _sv(dm / W)

# o miolo da cidade (TP.nucleo) é sempre plano: as rampas cabem no vão entre ele e a estrada, a água ou o platô vizinho
# (shared/terrapleno.js fatorMiolo; André 2026-12-24). d: distância até lá; c: distância até o miolo; p: até o platô
static func _fator_miolo(d: float, c: float, p: float) -> float:
	if d <= 0.0:
		return 0.0
	return 1.0 if c <= 0.0 else maxf(d / (d + c), _sv(d / (TP.beira + 4.0 * p)))

# FPS parte 25 (2026-12-09, Poco do André): mudar a base de lugar refazia o chão de TODAS as bases (a conta da grade em
# volta de cada uma, os pedaços de chão de 128 m, as 19 estradas e o mato, as hortas e as árvores de um retângulo do
# tamanho do mapa) e depois os enfeites de todas: 4 a 5,4 s parado no Poco (5 vezes no dia 09/12), ~0,85 s no PC com 19
# bases. Agora só entram na conta as casas da grade que as bases que mudaram (nova, saiu, outro lugar, outro platô ou
# outra estrada) alcançam, com o chão de antes e o de agora: nelas a conta roda inteira, com TODAS as bases que chegam lá
# e na mesma ordem (dá o mesmo número de antes); fora delas nada muda. O mato, as árvores, as hortas e as plantas
# acompanham em volta dessas bases e estradas; os pedaços de chão e as outras estradas só onde a altura mudou de fato; e
# os enfeites, só das bases que mudaram ou que ficam onde a altura mudou (_por_enfeites).
# Devolve {} quando o chão não mudou; senão {"rets": [Rect2] em volta das casas da grade cuja altura mudou de fato}
var _chao_lista := {} # chave da base -> {k, x, z, y, wmax, e}: o chão de cada base que está na grade agora
func _chao_das_bases() -> Dictionary:
	var T = m.terreno
	if T == null or T.mundo_g.is_empty():
		return {}
	var novos := {}
	for B in bases:
		var c = B.get("chao")
		if c is Dictionary and c.get("y") != null:
			novos[str(B.k)] = {"k": str(B.k), "t": float(c.get("t", 0.0)), "x": float(B.x), "z": float(B.z), "y": float(c.y), "wmax": float(c.get("wmax", 0.0)), "m": float(c.get("m", TP.meio)), "e": c.get("estrada", [])}
	var sujas: Array = [] # o chão de antes e o de agora de cada base que mudou
	for k in _chao_lista:
		if not novos.has(k) or novos[k] != _chao_lista[k]:
			sujas.append(_chao_lista[k])
	for k in novos:
		if not _chao_lista.has(k) or _chao_lista[k] != novos[k]:
			sujas.append(novos[k])
	if sujas.is_empty():
		return {}
	_chao_lista = novos
	var g: Dictionary = T.mundo_g
	var h: PackedFloat32Array = g.h
	var passo: float = g.passo
	var ks: Array = novos.keys()
	# a ordem da conta: quem chegou primeiro (fundou ou mudou), depois a chave (como o servidor, shared/terrapleno.js ordemChao)
	ks.sort_custom(func(a, b): return novos[a].t < novos[b].t if novos[a].t != novos[b].t else a < b)
	# os pontos da estrada de cada base (os das bases que não mudaram ficam os mesmos)
	var refazer := {} # chave -> true: a estrada desenhada de novo (ou tirada)
	for b in sujas:
		refazer[str(b.k)] = true
	for k in _ruas.keys():
		if not novos.has(k):
			_ruas.erase(k)
	for k in ks:
		if refazer.has(k) or not _ruas.has(k):
			_ruas[k] = _pontos_estrada(novos[k].e)
	# as casas da grade que o chão de antes e o de agora dessas bases alcançam (a rampa de _aplainar e a faixa de
	# _cortar), com uma casa de folga; caixas: em volta delas, para pular as bases e as estradas que nem chegam perto
	var marca := PackedByteArray()
	marca.resize(int(g.nx) * int(g.nz))
	var dk := PackedInt32Array()
	var caixas: Array = []
	for b in sujas:
		# até TP.wMax em volta do platô, mesmo com a rampa curta: a cidade que chegou depois desce até este platô nessa faixa
		var R: float = float(b.m) + maxf(float(b.wmax), TP.wMax)
		var q := Rect2(float(b.x) - R, float(b.z) - R, 2.0 * R, 2.0 * R)
		_marcar(g, marca, dk, q)
		caixas.append(q.grow(3.0 * passo))
		var pts: Array = _pontos_estrada(b.e)
		if pts.size() >= 2:
			for s in range(1, pts.size()):
				var a: Vector3 = pts[s - 1]
				var c: Vector3 = pts[s]
				_marcar(g, marca, dk, Rect2(minf(a.x, c.x) - TP.borda, minf(a.z, c.z) - TP.borda, absf(a.x - c.x) + 2.0 * TP.borda, absf(a.z - c.z) + 2.0 * TP.borda))
			caixas.append(_caixa_estrada(pts, TP.borda + 3.0 * passo))
	# nas casas marcadas o chão de antes das bases volta (a conta lê o chão sem base) e a altura de agora fica guardada
	var velho := PackedFloat32Array()
	velho.resize(dk.size())
	for n in dk.size():
		var k: int = dk[n]
		velho[n] = h[k]
		if _orig.has(k):
			h[k] = _orig[k]
	# a conta de sempre, só nas casas marcadas: a rampa de todas as bases e depois as estradas, na ordem da chave
	var ed := {}
	var feitos: Array = [] # os platôs das bases de antes na conta: a casa dentro de um deles não muda (shared/terrapleno.js aplainar antes)
	for k in ks:
		var b: Dictionary = novos[k]
		var R: float = float(b.m) + float(b.wmax)
		if _toca(caixas, Rect2(float(b.x) - R, float(b.z) - R, 2.0 * R, 2.0 * R)):
			_aplainar(g, h, ed, float(b.x), float(b.z), float(b.y), float(b.wmax), marca, float(b.m), feitos)
		feitos.append(Vector4(float(b.x), float(b.z), float(b.m), float(b.y)))
	var centros: Array = ks.map(func(k): return Vector3(float(novos[k].x), float(novos[k].z), float(novos[k].m))) # z: o meio-lado do platô
	for k in ks:
		var pts: Array = _ruas[k]
		if pts.size() >= 2 and _toca(caixas, _caixa_estrada(pts, TP.borda)):
			_cortar(g, h, ed, pts, centros, marca)
	for n in dk.size(): # _orig: o chão sem base das casas que a conta mexeu (as que saíram já voltaram)
		var k: int = dk[n]
		if ed.has(k):
			_orig[k] = h[k]
		else:
			_orig.erase(k)
	# onde a altura ou a estrada podem ter mudado: em volta das bases e das estradas que mudaram (6 m de folga, como antes)
	var areas := _areas_do_chao(sujas)
	_guardar_arvores(areas) # as árvores da mata de lá guardam o chão sem base (h0) e a altura delas (y0)
	var cels := {} # k -> true: as casas cuja altura mudou de fato
	for n in dk.size():
		var k: int = dk[n]
		if ed.has(k):
			h[k] = ed[k]
		if h[k] != velho[n]:
			cels[k] = true
	g.h = h
	_arrumar_arvores(areas)
	var MT = m.get_node_or_null("MundoGrande")
	if MT != null and MT.has_method("refazer"):
		MT.refazer(cels)
	var rets := _rets_das_casas(g, cels)
	for k in _ruas: # a estrada que passa onde a altura mudou vai para o chão novo
		if not refazer.has(k) and _ruas[k].size() >= 2 and _toca(rets, _caixa_estrada(_ruas[k], 4.2)):
			refazer[k] = true
	_desenhar_estradas(refazer)
	_rede_rota()
	T.chao_mudou.emit(areas) # tudo que fica em cima do chão vai para a altura nova (terreno.gd chao_mudou)
	return {"rets": rets}

static func _pontos_estrada(e: Array) -> Array:
	var pts: Array = []
	for i in range(0, e.size() - 2, 3):
		pts.append(Vector3(float(e[i]), float(e[i + 2]), float(e[i + 1]))) # x, y, z
	return pts

static func _caixa_estrada(pts: Array, folga: float) -> Rect2:
	var r := Rect2(Vector2(pts[0].x, pts[0].z), Vector2.ZERO)
	for p: Vector3 in pts:
		r = r.expand(Vector2(p.x, p.z))
	return r.grow(folga)

# marca as casas da grade dentro de r, com uma casa de folga em volta (as novas vão para dk)
static func _marcar(g: Dictionary, marca: PackedByteArray, dk: PackedInt32Array, r: Rect2) -> void:
	var passo: float = g.passo
	var nx: int = g.nx
	var i0 := maxi(0, floori((r.position.x - float(g.x0)) / passo) - 1)
	var i1 := mini(nx - 1, ceili((r.end.x - float(g.x0)) / passo) + 1)
	var j0 := maxi(0, floori((r.position.y - float(g.z0)) / passo) - 1)
	var j1 := mini(int(g.nz) - 1, ceili((r.end.y - float(g.z0)) / passo) + 1)
	for j in range(j0, j1 + 1):
		for i in range(i0, i1 + 1):
			var k := j * nx + i
			if marca[k] == 0:
				marca[k] = 1
				dk.append(k)

# onde o chão de uma base pode mexer: a rampa e a pegada dela e a faixa da estrada, com 6 m de folga (como antes)
func _areas_do_chao(sujas: Array) -> Array:
	var areas: Array = []
	var pg := float(D_base().pegada) + 2.0
	for b in sujas:
		var H := maxf(float(b.get("m", TP.meio)) + float(b.wmax), pg)
		areas.append(Rect2(float(b.x) - H, float(b.z) - H, 2.0 * H, 2.0 * H).grow(6.0))
		var pts: Array = _pontos_estrada(b.e)
		for s in range(0, pts.size() - 1, 16):
			var r := Rect2(Vector2(pts[s].x, pts[s].z), Vector2.ZERO)
			for i in range(s + 1, mini(s + 17, pts.size())):
				r = r.expand(Vector2(pts[i].x, pts[i].z))
			areas.append(r.grow(TP.borda + 6.0))
	return areas

# retângulos em volta das casas da grade que mudaram de altura (um por pedaço de 128 m), com uma casa de folga: a altura
# de um ponto usa as 4 casas em volta dele (terreno.gd altura_mundo)
static func _rets_das_casas(g: Dictionary, cels: Dictionary) -> Array:
	var nx: int = g.nx
	var passo: float = g.passo
	var por := {}
	for k in cels:
		var i: int = int(k) % nx
		var j: int = int(k) / nx
		var pk := Vector2i(i / 32, j / 32)
		var r = por.get(pk)
		por[pk] = Rect2i(i, j, 0, 0) if r == null else (r as Rect2i).expand(Vector2i(i, j))
	var rets: Array = []
	for pk in por:
		var r: Rect2i = por[pk]
		rets.append(Rect2(float(g.x0) + r.position.x * passo, float(g.z0) + r.position.y * passo, r.size.x * passo, r.size.y * passo).grow(passo + 0.5))
	return rets

# a altura do chão sem as bases (a de terreno.gd altura_montanha com a grade de antes: _orig onde a base mexeu)
func _altura_orig(x: float, z: float) -> float:
	var T = m.terreno
	var g: Dictionary = T.mundo_g
	var hm := -7.0
	var fx: float = (x - float(g.x0)) / float(g.passo)
	var fz: float = (z - float(g.z0)) / float(g.passo)
	var nx: int = g.nx
	if not (fx < 0.0 or fz < 0.0 or fx >= nx - 1 or fz >= int(g.nz) - 1):
		var ix := int(fx)
		var iz := int(fz)
		var ax := fx - ix
		var az := fz - iz
		var k := iz * nx + ix
		var h: PackedFloat32Array = g.h
		var a: float = _orig.get(k, h[k])
		var b: float = _orig.get(k + 1, h[k + 1])
		var c: float = _orig.get(k + nx, h[k + nx])
		var d: float = _orig.get(k + nx + 1, h[k + nx + 1])
		hm = (a * (1.0 - ax) + b * ax) * (1.0 - az) + (c * (1.0 - ax) + d * ax) * az
	return maxf(0.0, hm) + T._so_montanha(x, z)

# meio: o meio-lado do platô (shared/terrapleno.js meioDoPlato: cobre a terra da cidade)
# antes: Vector4(x, z, meio, y) dos platôs das bases que vieram antes (André 2026-12-23: nenhuma cidade mexe no chão de
# outra; 2026-12-24: perto dele o chão desta vai até a altura dele)
# o barranco do rio (1 a 8 na grade; 9 é o leito), fora da ponte: shared/terrapleno.js barrancoDoRio
func _barranco_do_rio(g: Dictionary, k: int) -> bool:
	var rio: String = g.get("rio", "")
	return rio.length() > k and rio.unicode_at(k) > 48 and rio.unicode_at(k) < 48 + RIO_LEITO and not _estrada_em(g, k)

# até onde a estrada e a água pedem que a terra da cidade suba (cima) ou desça (baixo): shared/terrapleno.js apoios, a mesma conta
func _apoios(g: Dictionary, h: PackedFloat32Array, i0: int, i1: int, j0: int, j1: int) -> Array:
	var nx: int = g.nx
	var w := i1 - i0 + 1
	var n := maxi(0, w * (j1 - j0 + 1))
	var cima := PackedFloat64Array()
	cima.resize(n)
	cima.fill(-1e9)
	var baixo := PackedFloat64Array()
	baixo.resize(n)
	baixo.fill(1e9)
	var a: float = TP.rampa * float(g.passo)
	var b := a * 4.0 / 3.0
	for j in range(j0, j1 + 1):
		for i in range(i0, i1 + 1):
			var k := j * nx + i
			if _dist_estrada(g, k) != 0 or _barranco_do_rio(g, k):
				continue
			var q := (j - j0) * w + i - i0
			baixo[q] = h[k]
			cima[q] = h[k] + (RIO_BORDA if _rio_em(g, k) and not _estrada_em(g, k) else 0.0)
	for volta in 2: # ida (de cima para baixo) e volta
		var s := 1 if volta == 0 else -1
		for p in n:
			var q := p if volta == 0 else n - 1 - p
			var i := q % w
			var c: float = cima[q]
			var d: float = baixo[q]
			var antes := i > 0 if volta == 0 else i < w - 1
			var depois := i < w - 1 if volta == 0 else i > 0
			if antes:
				c = maxf(c, cima[q - s] - a)
				d = minf(d, baixo[q - s] + a)
			if p >= w:
				c = maxf(c, cima[q - s * w] - a)
				d = minf(d, baixo[q - s * w] + a)
				if antes:
					c = maxf(c, cima[q - s * w - s] - b)
					d = minf(d, baixo[q - s * w - s] + b)
				if depois:
					c = maxf(c, cima[q - s * w + s] - b)
					d = minf(d, baixo[q - s * w + s] + b)
			cima[q] = c
			baixo[q] = d
	return [cima, baixo]

func _aplainar(g: Dictionary, h: PackedFloat32Array, ed: Dictionary, x: float, z: float, y: float, wmax: float, marca := PackedByteArray(), meio: float = TP.meio, antes: Array = []) -> void:
	var todas := marca.is_empty()
	var R: float = meio + wmax
	var passo: float = g.passo
	var nx: int = g.nx
	var i0 := maxi(0, ceili((x - R - float(g.x0)) / passo))
	var i1 := mini(nx - 1, floori((x + R - float(g.x0)) / passo))
	var j0 := maxi(0, ceili((z - R - float(g.z0)) / passo))
	var j1 := mini(int(g.nz) - 1, floori((z + R - float(g.z0)) / passo))
	var apoio: Array = []
	for j in range(j0, j1 + 1):
		for i in range(i0, i1 + 1):
			var k := j * nx + i
			if not todas and marca[k] == 0:
				continue
			var o: float = h[k]
			if o < 0.1: # o mar não muda; a areia da beira sobe junto (shared/terrapleno.js AREIA)
				continue
			var px: float = float(g.x0) + i * passo
			var pz: float = float(g.z0) + j * passo
			var dc := _dist_estrada(g, k)
			var barranco := dc == 0 and _barranco_do_rio(g, k)
			if dc == 0 and not barranco:
				continue # a estrada (e o mar, o leito do rio) fica como está (André 2026-12-24)
			var noutro := false
			for a: Vector4 in antes:
				if absf(px - a.x) <= a.z and absf(pz - a.y) <= a.z:
					noutro = true
					break
			if noutro:
				continue # o platô de outra cidade fica como está
			var dx := absf(px - x)
			var dz := absf(pz - z)
			var d := Vector2(maxf(dx - meio, 0.0), maxf(dz - meio, 0.0)).length()
			var n := ruido_chao(px, pz)
			var cur: float = ed.get(k, o)
			var c := Vector2(px - x, pz - z).length() - minf(TP.nucleo, meio)
			var v: float
			if d <= 0.0:
				v = y # plano de verdade dentro (a grama furava a terra arada); a ondinha fica na rampa
			else:
				var diff := cur - y
				var W := minf(wmax, maxf(TP.wMin, minf(TP.wMax, absf(diff) / TP.rampa)))
				if d >= W:
					continue
				var s := _sv(d / W)
				v = y + n * 0.3 * s * (1.0 - s) * 4.0 + diff * s
			# perto do platô de uma cidade que veio antes: vai até a altura dele (shared/terrapleno.js aplainar)
			var dn := INF
			var yn := 0.0
			for a: Vector4 in antes:
				var e := Vector2(maxf(absf(px - a.x) - a.z, 0.0), maxf(absf(pz - a.y) - a.z, 0.0)).length()
				if e < dn:
					dn = e
					yn = a.w
			if dn < INF:
				var Wn := minf(TP.wMax, maxf(TP.wMin, absf(v - yn) / TP.rampa))
				if dn < Wn:
					v = yn + (v - yn) * maxf(_sv(dn / Wn), _fator_miolo(dn, c + TP.nucleo - TP.nucleoViz, d))
			var f := maxf(_fator_estrada(passo, dc, v - cur), _fator_miolo(float(dc) * passo / 3.0 - passo, c, d))
			if f >= 1.0 and not barranco:
				ed[k] = v
				continue
			if apoio.is_empty(): # só a cidade com estrada ou água perto faz a conta
				apoio = _apoios(g, h, i0, i1, j0, j1)
			var q := (j - j0) * (i1 - i0 + 1) + i - i0
			if barranco: # só desce, até a altura da cidade
				if cur > v:
					ed[k] = minf(cur, maxf(v, apoio[0][q]))
				continue
			var u := cur + (v - cur) * f # o chão de antes voltando; só vale o que a estrada ou a água pede
			ed[k] = minf(u, maxf(v, apoio[0][q])) if u > v else maxf(u, minf(v, apoio[1][q]))

func _cortar(g: Dictionary, h: PackedFloat32Array, ed: Dictionary, pts: Array, centros: Array, marca := PackedByteArray()) -> void:
	if pts.size() < 2:
		return
	var todas := marca.is_empty()
	var passo: float = g.passo
	var nx: int = g.nx
	var nz: int = g.nz
	# o segmento mais perto de cada ponto da grade (só olha a caixinha de cada segmento: leve no celular)
	var melhor := {} # k -> [dist, y]
	for s in range(1, pts.size()):
		var a: Vector3 = pts[s - 1]
		var b: Vector3 = pts[s]
		var vx := b.x - a.x
		var vz := b.z - a.z
		var L := vx * vx + vz * vz
		var i0 := maxi(0, ceili((minf(a.x, b.x) - TP.borda - float(g.x0)) / passo))
		var i1 := mini(nx - 1, floori((maxf(a.x, b.x) + TP.borda - float(g.x0)) / passo))
		var j0 := maxi(0, ceili((minf(a.z, b.z) - TP.borda - float(g.z0)) / passo))
		var j1 := mini(nz - 1, floori((maxf(a.z, b.z) + TP.borda - float(g.z0)) / passo))
		for j in range(j0, j1 + 1):
			for i in range(i0, i1 + 1):
				if not todas and marca[j * nx + i] == 0:
					continue
				var px: float = float(g.x0) + i * passo
				var pz: float = float(g.z0) + j * passo
				var t := clampf(((px - a.x) * vx + (pz - a.z) * vz) / L, 0.0, 1.0) if L > 0.0 else 0.0
				var dd := Vector2(px - a.x - t * vx, pz - a.z - t * vz).length()
				var k := j * nx + i
				if dd < TP.borda and (not melhor.has(k) or dd < float(melhor[k][0])):
					melhor[k] = [dd, a.y + (b.y - a.y) * t]
	for k in melhor:
		var o: float = h[k]
		if o < 0.1 or _rio_em(g, k) or _estrada_em(g, k):
			continue # a estrada do mundo fica como está (a da base chega na altura dela; shared/terrapleno.js cortarEstrada)
		var px: float = float(g.x0) + (int(k) % nx) * passo
		var pz: float = float(g.z0) + (int(k) / nx) * passo
		var dentro := false
		for c in centros:
			if absf(px - c.x) <= c.z and absf(pz - c.y) <= c.z:
				dentro = true
				break
		if dentro:
			continue
		var best: float = melhor[k][0]
		var by: float = melhor[k][1]
		var w := 1.0 if best <= TP.larg else 1.0 - _sv((best - TP.larg) / (TP.borda - TP.larg))
		var cur: float = ed.get(k, o)
		ed[k] = cur + (by - 0.05 - cur) * w

# árvores da mata na área: a altura delas acompanha o chão (sobe ou desce o mesmo tanto)
func _guardar_arvores(areas: Array) -> void:
	var tudo := _juntas(areas)
	for p in m.arvores_mata:
		if not tudo.has_point(p) or not _dentro(areas, p):
			continue
		var c: Dictionary = m.arvores_mata[p]
		if not c.has("h0"):
			c.h0 = _altura_orig(p.x, p.y)
			c.y0 = c.t.origin.y

static func _juntas(areas: Array) -> Rect2:
	var r := Rect2()
	for i in areas.size():
		r = areas[i] if i == 0 else r.merge(areas[i])
	return r

static func _dentro(areas: Array, p: Vector2) -> bool:
	for r: Rect2 in areas:
		if r.has_point(p):
			return true
	return false

func _arrumar_arvores(areas: Array) -> void:
	var tudo := _juntas(areas)
	for p in m.arvores_mata:
		if not tudo.has_point(p) or not _dentro(areas, p):
			continue
		var c: Dictionary = m.arvores_mata[p]
		if not c.has("h0") or c.get("caida", false):
			continue
		var y: float = float(c.y0) + m.terreno.altura_montanha(p.x, p.y) - float(c.h0)
		if is_equal_approx(y, c.t.origin.y):
			continue
		c.t.origin.y = y
		for parte in ["tronco", "copa", "longe"]:
			if c.has(parte):
				var mm: MultiMesh = c[parte][0]
				var tr: Transform3D = mm.get_instance_transform(c[parte][1])
				tr.origin.y = y
				mm.set_instance_transform(c[parte][1], tr)

# a altura do chão como o mundo_terreno.gd desenha (dois triângulos por quadrado de 4 m, com a diagonal dele): a estrada
# fica sempre em cima do desenho (André 2026-11-23: "não tem estrada": a bilinear ficava embaixo dos triângulos)
static func _altura_tri(g: Dictionary, x: float, z: float) -> float:
	if g.is_empty():
		return 0.0
	var passo: float = g.passo
	var nx: int = g.nx
	var fx: float = (x - float(g.x0)) / passo
	var fz: float = (z - float(g.z0)) / passo
	if fx < 0.0 or fz < 0.0 or fx >= nx - 1 or fz >= int(g.nz) - 1:
		return 0.0
	var i := int(fx)
	var j := int(fz)
	var u := fx - i
	var v := fz - j
	var h: PackedFloat32Array = g.h
	var ya: float = h[j * nx + i]
	var yb: float = h[j * nx + i + 1]
	var yc: float = h[(j + 1) * nx + i]
	var yd: float = h[(j + 1) * nx + i + 1]
	if absf(ya - yd) < absf(yb - yc): # diagonal a-d
		return ya + (yb - ya) * u + (yd - yb) * v if u >= v else ya + (yd - yc) * u + (yc - ya) * v
	# diagonal b-c
	return ya + (yb - ya) * u + (yc - ya) * v if u + v <= 1.0 else yd + (yc - yd) * (1.0 - u) + (yb - yd) * (1.0 - v)

# a estrada é do mato? (pontos a cada 2 m; a borda fica rala, não reta)
func na_estrada(x: float, z: float, sorte := 0.5) -> bool:
	if _na_estrada.is_empty():
		return false
	return _na_estrada.has(Vector2i(floori(x / 2.0), floori(z / 2.0))) and sorte < 0.92

# André 2026-12-19 ("ou a gente remove essa rua... e deixa só as minhas"): dentro da cidade quem faz a rua é o dono (aba
# Ruas); a estrada de quando o clã nasceu só aparece do limite da cidade para fora. O chão dela (terrapleno) fica igual ao
# do servidor: só o desenho e o mato mudam.
var _raio_estrada := {} # chave -> raio da cidade com que a estrada foi desenhada
func _raio_de(k: String) -> float:
	for B in bases:
		if str(B.k) == k:
			var ci = B.get("cid")
			if ci is Dictionary and ci.has("raio"):
				return float(ci.raio)
			return 0.0
	return 0.0

func _trecho_fora_da_cidade(k: String, pts: Array) -> Array:
	var R := _raio_de(k)
	if R <= 0.0 or pts.size() < 2:
		return pts
	var c := Vector2.ZERO
	for B in bases:
		if str(B.k) == k:
			c = Vector2(float(B.x), float(B.z))
			break
	var fora: Array = []
	for i in pts.size():
		var p: Vector3 = pts[i]
		var d := Vector2(p.x, p.z).distance_to(c)
		if d < R:
			continue
		if fora.is_empty() and i > 0: # começa bem no limite da cidade
			var a: Vector3 = pts[i - 1]
			var da := Vector2(a.x, a.z).distance_to(c)
			if d > da:
				fora.append(a.lerp(p, clampf((R - da) / (d - da), 0.0, 1.0)))
		fora.append(p)
	return fora

# a cidade cresceu de Era (o raio mudou): a estrada recua até o limite novo
func _estradas_do_raio() -> void:
	var refazer := {}
	for k in _ruas:
		if absf(float(_raio_estrada.get(k, -1.0)) - _raio_de(k)) > 0.01:
			refazer[k] = true
	if not refazer.is_empty():
		_desenhar_estradas(refazer)

# a chegada da estradinha na estrada do mundo (André 2026-12-24: "a conexão dela com a estrada real, que é uma bosta"): ela
# parava num corte reto em cima do eixo da estrada, e numa trilha (mais fina que ela) sobrava dos dois lados. Agora ela
# some em cima da estrada e abre em curva, afinando até a largura dela, para os lados por onde ela segue
const BOCA := {"perto": 6.0, "antes": 7.0, "braco": 9.0, "volta": -0.35, "afina": 7.0}
var _bocas := {} # chave da base -> [{pts, larg}]
# a estrada do mundo embaixo do fim da estradinha: {curva, i, meia} (vazio: não tem)
func _estrada_no_fim(p: Vector3) -> Dictionary:
	var r := {}
	var melhor: float = BOCA.perto * BOCA.perto
	for e in m.terreno.mundo_g.get("estradas", []):
		var c: Array = e.curva
		for i in c.size():
			var d := Vector2(float(c[i][0]) - p.x, float(c[i][1]) - p.z).length_squared()
			if d < melhor:
				melhor = d
				r = {"curva": c, "i": i, "larg": maxf(float(e.get("larg", 4.0)), 3.4) / 4.0} # a faixa inteira aparece com ~4 m; a trilha é pintada com 3,4 (mascara_mundo.mjs)
	return r
# a estradinha vai até o meio da estrada (a ponta dela para na casa da grade, a até 2 m dele)
func _ate_o_eixo(pts: Array) -> Array:
	var E := _estrada_no_fim(pts[-1])
	if E.is_empty():
		return pts
	var q := Vector3(float(E.curva[E.i][0]), 0.0, float(E.curva[E.i][1]))
	var ult: Vector3 = pts[-1]
	var ant: Vector3 = pts[-2]
	if Vector2(q.x - ult.x, q.z - ult.z).dot(Vector2(ult.x - ant.x, ult.z - ant.z)) <= 0.3: # já passou dele
		return pts
	return pts + [q]
func _bocas_da_estradinha(pts: Array) -> Array:
	var E := _estrada_no_fim(pts[-1])
	if E.is_empty():
		return []
	var s := pts.size() - 1 # de onde a curva sai: BOCA.antes m antes do fim
	var ant := 0.0
	while s > 0 and ant < BOCA.antes:
		ant += Vector2(pts[s].x - pts[s - 1].x, pts[s].z - pts[s - 1].z).length()
		s -= 1
	if ant < 4.0:
		return []
	var c: Array = E.curva
	var q := Vector2(float(c[E.i][0]), float(c[E.i][1]))
	var ini := Vector2(pts[s].x, pts[s].z)
	var vem := (q - ini).normalized()
	var r: Array = []
	for lado in [-1, 1]:
		var i: int = E.i
		var anda := 0.0
		while i + lado >= 0 and i + lado < c.size() and anda < BOCA.braco:
			anda += Vector2(float(c[i + lado][0]) - float(c[i][0]), float(c[i + lado][1]) - float(c[i][1])).length()
			i += lado
		var f := Vector2(float(c[i][0]), float(c[i][1]))
		if anda < 4.0 or vem.dot((f - q).normalized()) < BOCA.volta: # a estrada acaba ali, ou voltaria para trás
			continue
		var l: Array = []
		var n := ceili((ant + anda) / 1.5)
		for k in n + 1:
			var t := float(k) / n
			var v := ini.lerp(q, t).lerp(q.lerp(f, t), t)
			l.append(Vector3(v.x, 0.0, v.y))
		r.append({"pts": l, "larg": E.larg})
	return r

# uma faixa de terra pelos pontos, deitada no chão. UV.y é a distância até a ponta mais perto: o estrada_base.gdshader
# some com ela nos primeiros 4 m, então ela some nas duas pontas (rapido: 2 = some na metade disso no fim). A largura vai
# de l0 a l1 nos últimos BOCA.afina m
func _faixa_estrada(T, pts: Array, l0: float, l1: float, rapido: float, vs: PackedVector3Array, ns: PackedVector3Array, uvs: PackedVector2Array, idx: PackedInt32Array) -> void:
	const COL := [-2.7, -1.35, 0.0, 1.35, 2.7]
	var prim := vs.size()
	var ds := PackedFloat32Array([0.0])
	for i in range(1, pts.size()):
		ds.append(ds[i - 1] + Vector2(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z).length())
	var tot := ds[-1]
	for i in pts.size():
		var a: Vector3 = pts[maxi(0, i - 1)]
		var b: Vector3 = pts[mini(pts.size() - 1, i + 1)]
		var dir := Vector2(b.x - a.x, b.z - a.z)
		dir = dir.normalized() if dir.length() > 0.001 else Vector2(0, 1)
		var lado := Vector2(-dir.y, dir.x)
		var esc := lerpf(l1, l0, smoothstep(0.0, BOCA.afina, tot - ds[i]))
		for c in COL.size():
			var pi3: Vector3 = pts[i]
			var q: Vector2 = Vector2(pi3.x, pi3.z) + lado * float(COL[c]) * esc
			var y: float = maxf(T.altura_montanha(q.x, q.y), _altura_tri(T.mundo_g, q.x, q.y))
			vs.append(Vector3(q.x, y + 0.08, q.y))
			var gx: float = T.altura_montanha(q.x + 1.0, q.y) - T.altura_montanha(q.x - 1.0, q.y)
			var gz: float = T.altura_montanha(q.x, q.y + 1.0) - T.altura_montanha(q.x, q.y - 1.0)
			ns.append(Vector3(-gx, 2.0, -gz).normalized())
			uvs.append(Vector2(float(c) / (COL.size() - 1), minf(ds[i], (tot - ds[i]) * rapido)))
	var w: int = COL.size()
	for i in pts.size() - 1:
		for c in w - 1:
			var q: int = prim + i * w + c
			idx.append_array([q, q + w, q + 1, q + 1, q + w, q + w + 1])

func _fazer_mat_estrada() -> void:
	if _mat_estrada == null:
		_mat_estrada = ShaderMaterial.new()
		_mat_estrada.shader = load("res://estrada_base.gdshader")
		_mat_estrada.set_shader_parameter("terra_tex", load("res://modelos/stony_dirt_path.jpg"))
		# André 2026-12-19: a estrada desenhava por cima do nome do personagem (era transparente com prioridade 1);
		# agora vai antes de tudo que é transparente
		_mat_estrada.render_priority = -3

# o que uma cidade desenha com material próprio, para a placa montar atrás da capa (aquecer.gd cidade_ver): um pedaço da
# estrada e da terra arada, com os mesmos dados de ponto de _desenhar_estradas e _terra_no, o baú, a forja, as mesas e o
# nome do clã
func pecas_aquecer() -> Array:
	var l: Array = []
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = PackedVector3Array([Vector3(-1, 0, -1), Vector3(1, 0, -1), Vector3(1, 0, 1)])
	arr[Mesh.ARRAY_NORMAL] = PackedVector3Array([Vector3.UP, Vector3.UP, Vector3.UP])
	arr[Mesh.ARRAY_TEX_UV] = PackedVector2Array([Vector2(0, 0), Vector2(1, 0), Vector2(1, 1)])
	arr[Mesh.ARRAY_INDEX] = PackedInt32Array([0, 1, 2])
	_fazer_mat_estrada()
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var mi := MeshInstance3D.new()
	mi.mesh = am
	mi.material_override = _mat_estrada
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	l.append(mi)
	var C = m.construcao
	if C != null:
		arr[Mesh.ARRAY_NORMAL] = null
		arr[Mesh.ARRAY_COLOR] = PackedColorArray([Color.WHITE, Color.WHITE, Color.WHITE])
		var tf := {"C": C, "raiz": Node3D.new()}
		_terra_normais(tf, arr)
		var at := ArrayMesh.new()
		at.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, tf.saida)
		_terra_no(tf, at)
		l.append(tf.raiz)
		for mod in ["bau_cla", "bigorna", "fornalha", "bancada", "mesa_cla", "mesas_bar"]:
			if C._modelos.has(mod):
				l.append(C._copia(mod))
	l.append(_nome("Clã", Vector3(0, 1.0, 0), Color.WHITE, 64))
	return l

# refazer: chave -> true (a estrada que mudou, que saiu ou que passa onde a altura do chão mudou); as outras ficam
func _desenhar_estradas(refazer: Dictionary) -> void:
	for k in _estradas.keys():
		if refazer.has(k) or not _ruas.has(k):
			var n = _estradas[k]
			if is_instance_valid(n):
				n.queue_free()
			_estradas.erase(k)
	for k in refazer:
		_bocas.erase(k)
	_fazer_mat_estrada()
	var T = m.terreno
	for kr in refazer:
		var pts: Array = _trecho_fora_da_cidade(kr, _ruas.get(kr, []))
		_raio_estrada[kr] = _raio_de(kr)
		if pts.size() < 2:
			continue
		var vs := PackedVector3Array()
		var ns := PackedVector3Array()
		var uvs := PackedVector2Array()
		var idx := PackedInt32Array()
		_faixa_estrada(T, _ate_o_eixo(pts), 1.0, 1.0, 3.0, vs, ns, uvs, idx)
		_bocas[kr] = _bocas_da_estradinha(pts)
		for bc in _bocas[kr]:
			_faixa_estrada(T, bc.pts, 1.0, float(bc.larg), 1.0, vs, ns, uvs, idx)
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = vs
		arr[Mesh.ARRAY_NORMAL] = ns
		arr[Mesh.ARRAY_TEX_UV] = uvs
		arr[Mesh.ARRAY_INDEX] = idx
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		var mi := MeshInstance3D.new()
		mi.name = "EstradaBase"
		mi.mesh = mesh
		mi.material_override = _mat_estrada
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.visibility_range_end = 500.0
		add_child(mi)
		_estradas[kr] = mi
	# o mato não nasce na estrada (os pontos de todas, com a casa de 2 m em volta)
	_na_estrada.clear()
	_estradinha.clear()
	for k in _ruas:
		var pts: Array = _trecho_fora_da_cidade(k, _ruas[k])
		if pts.size() < 2:
			continue
		for bc in _bocas.get(k, []):
			pts.append_array(bc.pts)
		for p: Vector3 in pts: # as árvores de enfeite em cima dela (na_estradinha)
			var c := Vector2i(floori(p.x / 8.0), floori(p.z / 8.0))
			if not _estradinha.has(c):
				_estradinha[c] = PackedVector2Array()
			_estradinha[c].append(Vector2(p.x, p.z))
		for p: Vector3 in pts:
			for r in range(-1, 2):
				for s in range(-1, 2):
					_na_estrada[Vector2i(floori(p.x / 2.0) + r, floori(p.z / 2.0) + s)] = true
