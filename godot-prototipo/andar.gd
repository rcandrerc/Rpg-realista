extends RefCounted
# Como o herói anda, pula, colide e escala: a mesma conta da simulação do servidor (shared/simulacao.js:
# moverJogador, colidir, passoVertical, tentarEscalar, passoEscalada...). Assim o servidor aceita a posição
# que o celular manda (Simulacao.posicaoCliente) e o jogo solo se comporta igual ao online.

var T # terreno.gd
var m: Dictionary # mundo.json
var x := 0.0
var y := 0.0
var z := 0.0
var ry := 0.0
var vy := 0.0
var chao := true
var pulos := 0
var pulo_t := 9.0
var mortal := 0.0
var pouso := 0.0
var arrancada = null # {t, dx, dz}
var arrancada_no_ar := false
var bloqueado := false
var empurra := 0.0
var esc = null # escalando: {parado, clip, escada}
var anim := "" # animação de escalada pedida agora ("" = a do chão, escolhida pelo jogo)
var outros: Array = [] # posições de quem não deixa passar (inimigos, NPCs)
var _depois := ""
var clip_seq := 0 # muda a cada pedaço de escalada novo (para recomeçar a animação mesmo se for a mesma) # o que fazer quando o pedaço de escalada acaba
# inércia: velocidade de verdade no chão (m/s), que chega aos poucos na que o joystick pede
var vx := 0.0
var vz := 0.0
var fora_do_chao := 0.0 # segundos desde que saiu do chão sem pular (coyote time: ainda dá para pular)
var ry_mira = null # virar para o alvo do golpe aos poucos (em vez de estalar)
var giro := 0.0 # velocidade de giro do corpo (rad/s), para inclinar nas curvas
var manobra = null # andando pelo caminho do quadril de uma animação (freada, meia-volta): {nome, t, r, esc, ry0, px, pz}
var altura_quadril := 0.9 # metros (main.gd mede no herói): o caminho do quadril vem em alturas de quadril
var _correu := 0.0 # segundos correndo rápido (freada de verdade só depois de embalar)
var vel_max := 99.0 # sem fôlego (estamina zerada): só trota (trabalho.gd)
var nado_k := 1.0 # sem fôlego nadando: o nado fica mais lento (trabalho.gd, ESTAMINA.nadoCansado)
# 3 velocidades (André 2026-11-03): o joystick só anda (1) e trota (2); a corrida de 5,4 m/s, a que gasta estamina,
# só com o botão de disparada ligado (hud.gd "disparada", main.gd ligar_disparada). Sem fôlego ela desliga sozinha.
var disparada := false
var nevoa = null # nevoa.gd (progressão, André 2026-11-10): zona ainda fechada, o herói para na borda
var selo_aberto := false # Caverna da Montanha: o servidor deixou passar do selo (usou o passe; online.gd)
var montado := {} # montado no lobo: montaria.gd DADOS (andar, trote, correr m/s); vazio = a pé
var jogo = null # main.gd (main põe; o veículo precisa dos dados, do aviso e do combustível)
var veiculo := {} # carrinho, barquinho ou navio (transporte.gd): {k, v (m/s agora)}; vazio = a pé
var pousou := 0.0 # força do pouso que acabou de acontecer (0 a 1); o main.gd lê, faz a câmera afundar e zera
# Planador "Asas de Brasa" (PLANADOR em shared/dados.js, mundo.json "planador"; protótipo 2026-12-21): abre no ar depois do
# mortal, flutua descendo sem gastar estamina; corrente de vento leva para cima. O servidor confere (posicaoCliente, pl: 1)
var planando := false
# o planador fechou no ar (golpe, pulo, skill): cai do alto até o chão. Vai pl: 1 ao servidor até pousar, senão ele
# recusa a altura (ORCAMENTO.altura) e a correção punha o herói no chão (André 2026-12-23: "fui teleportado pro chão")
var caindo_do_planador := false
var com_pack := false # pack nas costas (trabalho.gd): não plana nem monta (André 2026-12-26)
var na_corrente = null # corrente de vento que leva agora (planador.gd mostra o vento mais forte)
var arfagem := 0.0 # -1 (joystick para trás: bico sobe) a 1 (para a frente: bico abaixa), suave; planador.gd inclina a asa
var _desce_plano := 0.0 # m/s que o planador desce agora (muda com o bico)

var mata := {} # árvores da mata (mundo.mata) numa grade de 6 m: só confere as de perto (como Simulacao.pertoNaMata)
var obst := {} # mundo.obstaculos na mesma grade de 6 m (cada um em toda casa que ele toca, com 1 m de folga)
var vazios := {} # veios esgotados ("v3": true): a pedra sumiu e não bloqueia até voltar (trabalho.gd _mostrar_veio)
var extras: Array = []: # sólidos que mudam com o jogo: peças construídas nos lotes (construcao.gd), [{x, z, r, alto?}]
	set(v):
		extras = v
		if not _so_lista:
			_obst_extras = _grade(extras)
var _obst_extras := {} # extras na grade de 6 m (como obst)
var _so_lista := false # trocar_extras: a lista nova entra sem refazer a grade inteira

func _init(terreno, mundo: Dictionary) -> void:
	T = terreno
	m = mundo
	for a in m.get("mata", []):
		var k := Vector2i(floori(float(a.x) / 6.0), floori(float(a.z) / 6.0))
		if not mata.has(k):
			mata[k] = []
		var ar := {"x": float(a.x), "z": float(a.z), "r": 0.32 * float(a.s)}
		if float(a.get("y", 0.0)) != 0.0:
			ar.base = float(a.y) # árvore do mundo grande: quem passa na caverna embaixo dela não bate
		mata[k].append(ar)
	# árvores de enfeite fixas (2026-12-24, mundo.enfeite: [x, z, escala, giro, modelo, y] x n): o herói bate igual
	var E: Array = m.get("enfeite", [])
	for j in range(0, E.size() - 5, 6):
		var k := Vector2i(floori(float(E[j]) / 6.0), floori(float(E[j + 1]) / 6.0))
		if not mata.has(k):
			mata[k] = []
		mata[k].append({"x": float(E[j]), "z": float(E[j + 1]), "r": 0.32 * float(E[j + 2]), "base": float(E[j + 5]), "e": true})
	# ruínas, rochedos, troncos caídos e pedras da mata (mundo.cenario.solidos), na mesma grade (Simulacao faz igual)
	for o in m.get("cenario", {}).get("solidos", []):
		var k := Vector2i(floori(float(o.x) / 6.0), floori(float(o.z) / 6.0))
		if not mata.has(k):
			mata[k] = []
		mata[k].append({"x": float(o.x), "z": float(o.z), "r": float(o.r), "alto": float(o.get("alto", 4.0))})
	obst = _grade(m.get("obstaculos", []))
	refazer_tampos()

# cada obstáculo em toda casa de 6 m que ele toca, com 1 m de folga (o empurrão do herói é a r + 0,35 m)
static func _grade(lista: Array) -> Dictionary:
	var g := {}
	for o in lista:
		var r: float = float(o.r) + 1.0
		for i in range(floori((float(o.x) - r) / 6.0), floori((float(o.x) + r) / 6.0) + 1):
			for j in range(floori((float(o.z) - r) / 6.0), floori((float(o.z) + r) / 6.0) + 1):
				var k := Vector2i(i, j)
				if not g.has(k):
					g[k] = []
				g[k].append(o)
	return g

# topo dos obstáculos baixos vira chão (terreno.gd por_tampos): mesa da Rosa, caixotes, tronco caído, pedra pequena e
# as peças construídas (extras: bancada, bigorna, fornalha, baú, cama, cerca). construcao.gd chama de novo quando muda
func refazer_tampos() -> void:
	var s: Dictionary = m.get("subida", {})
	_tampos_fixos = null # (FPS parte 28: a conta inteira; os do mundo são lidos de novo na próxima troca)
	T.por_tampos(m.get("obstaculos", []) + m.get("cenario", {}).get("solidos", []) + extras, float(s.get("tampoMin", 0.4)), float(s.get("tampoMax", 1.95)))

# FPS parte 28: construcao.gd troca a lista inteira (a mesma que o set receberia) e diz só as casas de 6 m onde entrou
# ou saiu círculo (casas) e os círculos que podem tocar nelas (perto, na ordem da lista). Só essas casas da grade
# (_obst_extras) e dos tampos são refeitas, com a mesma conta, na mesma ordem: o mesmo resultado do set + refazer_tampos
# (que passavam pelos ~7 mil círculos e pelos obstáculos do mundo a cada peça que um bot põe).
var _tampos_fixos = null # os tampos dos obstáculos e do cenário do mundo (não mudam), na grade de 6 m
var extras_ver := 0 # muda a cada troca das peças construídas (rota.gd _cache refaz)
func trocar_extras(l: Array, casas: Dictionary, perto: Array) -> void:
	extras_ver += 1
	_so_lista = true
	extras = l
	_so_lista = false
	var g := {}
	for o in perto:
		var r: float = float(o.r) + 1.0
		for i in range(floori((float(o.x) - r) / 6.0), floori((float(o.x) + r) / 6.0) + 1):
			for j in range(floori((float(o.z) - r) / 6.0), floori((float(o.z) + r) / 6.0) + 1):
				var k := Vector2i(i, j)
				if casas.has(k):
					if not g.has(k):
						g[k] = []
					g[k].append(o)
	for k in casas:
		if g.has(k):
			_obst_extras[k] = g[k]
		else:
			_obst_extras.erase(k)
	var s: Dictionary = m.get("subida", {})
	var mn := float(s.get("tampoMin", 0.4))
	var mx := float(s.get("tampoMax", 1.95))
	if _tampos_fixos == null:
		_tampos_fixos = T.tampos_de(m.get("obstaculos", []) + m.get("cenario", {}).get("solidos", []), mn, mx)
	var novos: Dictionary = T.tampos_de(perto, mn, mx, casas)
	for k in casas: # os do mundo primeiro, depois os das peças (a ordem do refazer_tampos)
		var lt: Array = _tampos_fixos.get(k, _NADA) + novos.get(k, _NADA)
		if lt.is_empty():
			T.tampos.erase(k)
		else:
			T.tampos[k] = lt

# árvores da mata nas 9 casas da grade em volta de (px, pz)
func perto_na_mata(px: float, pz: float) -> Array:
	var l: Array = []
	if mata.is_empty():
		return l
	var i := floori(px / 6.0)
	var j := floori(pz / 6.0)
	for a in range(i - 1, i + 2):
		for b in range(j - 1, j + 2):
			var c = mata.get(Vector2i(a, b))
			if c != null:
				l.append_array(c)
	return l

# obstáculos (casas, pedras, poço...) que podem estar a até r + 1 m de (px, pz): só os da casa da grade do ponto.
# Desempenho (2026-11-03): os monstros das clareiras conferiam os 110 obstáculos do mapa todo, um por um, a cada quadro
const _NADA := []
# André 2026-11-30 ("no deck quero que o carrinho não caia"): os cantos do carrinho [lx, lz] (shared/dados.js
# VEICULOS.carrinho.cantos); em cima do cais todos ficam no tablado ou em terra firme, senão ele trava na beirada
const CANTOS_CARRINHO := [Vector2(-0.8, 1.3), Vector2(0.8, 1.3), Vector2(-0.8, -2.6), Vector2(0.8, -2.6)]

func _cantos_fora(T, x: float, z: float, ry: float) -> float: # quanto (m) os cantos passam da beirada por cima da água
	# píer em pente (André 2026-12-16: "não poder entrar de carrinho no píer... vai engarrafar tudo"): nenhum canto entra no
	# tablado (nem na raiz, onde ficam os frades); devolve quantos cantos estão no cais (= shared/transporte.js cantosForaDoCais)
	if not (T.m.get("pente", {}) as Dictionary).is_empty():
		var nc := 0
		for c in CANTOS_CARRINHO:
			if T.na_cais(x + c.x * cos(ry) + c.y * sin(ry), z - c.x * sin(ry) + c.y * cos(ry), 0.0):
				nc += 1
		return float(nc)
	var cais = T.cais_em(x, z)
	if cais == null:
		return 0.0
	var co := cos(ry)
	var si := sin(ry)
	var cs := sin(float(cais.ry))
	var cc := cos(float(cais.ry))
	var fora := 0.0
	for c in CANTOS_CARRINHO:
		var px: float = x + c.x * co + c.y * si
		var pz: float = z - c.x * si + c.y * co
		if T.na_cais(px, pz, 0.0):
			continue
		var L: Dictionary = T.no_lago(px, pz)
		if L.is_empty() or float(L.fundo) <= 0.3:
			continue
		var ox: float = px - float(cais.x)
		var oz: float = pz - float(cais.z)
		fora += maxf(0.0, absf(ox * cs + oz * cc) - float(cais.d) / 2.0) + maxf(0.0, absf(ox * cc - oz * cs) - float(cais.w) / 2.0) + 0.01
	return fora

# trava na beirada: só anda se nenhum canto sai do cais, ou se sai menos do que agora (girou na beirada e está voltando)
func _carrinho_no_deck(T, x0: float, z0: float, x: float, z: float, ry: float) -> bool:
	var n := _cantos_fora(T, x, z, ry)
	return n == 0.0 or n < _cantos_fora(T, x0, z0, ry)
	var co := cos(ry)
	var si := sin(ry)
	for c in CANTOS_CARRINHO:
		var px: float = x + c.x * co + c.y * si
		var pz: float = z - c.x * si + c.y * co
		if T.na_cais(px, pz, 0.0):
			continue
		var L: Dictionary = T.no_lago(px, pz)
		if not L.is_empty() and float(L.fundo) > 0.05:
			return false
	return true
func perto_obstaculos(px: float, pz: float) -> Array:
	return obst.get(Vector2i(floori(px / 6.0), floori(pz / 6.0)), _NADA)

func posicao() -> Vector3:
	return Vector3(x, y, z)

# usar_y: o lugar guardado diz a altura (em cima de um telhado ou no chão embaixo dele: Voltar para a vila, lugar ao sair)
func por_em(p: Vector3, usar_y := false) -> void:
	x = p.x
	_fora_nevoa = null # teleporte ou "corrigir": o lugar novo vale
	caindo_do_planador = false
	y = T.altura(p.x, p.z, p.y + 0.3) if usar_y else T.altura(p.x, p.z)
	mergulho = 0.0
	z = p.z
	vy = 0.0
	chao = true
	esc = null
	arrancada = null
	vx = 0.0
	vz = 0.0
	ry_mira = null
	manobra = null
	fechar_planador()

# velocidade no chão (m/s): a locomoção mistura parada, andar e corrida por ela
func velocidade() -> float:
	return Vector2(vx, vz).length()

# virar para o alvo em ~0,1 s (golpe, skill); quem precisa da direção já usa ry_mira
func mirar(r: float) -> void:
	ry_mira = r

func direcao() -> float:
	return ry_mira if ry_mira != null else ry

func ad(a: float, b: float) -> float:
	return atan2(sin(a - b), cos(a - b))

# ---------- andar e colidir ----------
var _pos_ok = null # último lugar dentro do mapa (Vector2)
var _fora_nevoa = null # último lugar fora da névoa (Vector2)
func colidir() -> void:
	# FPS (varredura 2026-11-10): só os da casa da grade onde o herói está (antes: todos os obstáculos do mapa e todas
	# as peças de todos os lotes, juntados numa lista nova em cada passo do movimento). Quem pode empurrar o herói
	# (a menos de r + 0,35 m) está sempre na casa dele, porque a grade guarda cada um com 1 m de folga.
	# dentro da dungeon (André 2026-12-14, "obstáculo invisível no chão"): lá embaixo é outro mundo; pedra, casa, árvore
	# e a beira do mapa lá de cima não seguram o herói (a parede é a grade: passo/rocha_da_dungeon). = shared/simulacao.js colidir
	var dg := na_dungeon(x, z, y)
	var ci := Vector2i(floori(x / 6.0), floori(z / 6.0))
	for k in (_NADA if dg else obst.get(ci, _NADA) + perto_na_mata(x, z) + _obst_extras.get(ci, _NADA)):
		if k.has("alto") and y > float(k.alto) - 0.05:
			continue # por cima (esteio da ferraria visto do telhado, em pé na bancada)
		if k.has("veio") and vazios.has(k.veio):
			continue # veio esgotado: a pedra sumiu, dá para passar (André 2026-11-06)
		if k.has("base") and y < float(k.base) - 2.5:
			continue # árvore em cima da montanha; o herói está na caverna embaixo
		var dx: float = x - k.x
		var dz: float = z - k.z
		var d := sqrt(dx * dx + dz * dz)
		var mm: float = k.r + 0.35
		if d < mm and d > 0:
			x = k.x + dx / d * mm
			z = k.z + dz / d * mm
	for o in outros:
		if abs(o.y - y) > 1.0:
			continue
		var dx: float = x - o.x
		var dz: float = z - o.z
		var d := sqrt(dx * dx + dz * dz)
		if d < 0.7 and d > 0:
			x = o.x + dx / d * 0.7
			z = o.z + dz / d * 0.7
	if dg:
		_pos_ok = Vector2(x, z)
		return
	# névoa (André 2026-11-11): nada empurra o herói para dentro da zona fechada; volta para o último lugar fora dela
	if nevoa:
		if nevoa.fechado(x, z):
			if _fora_nevoa != null:
				x = _fora_nevoa.x
				z = _fora_nevoa.y
		else:
			_fora_nevoa = Vector2(x, z)
	# FASE 3: de barco no mar não tem borda (o servidor confere: posicaoCliente aceita o barco na água)
	if str(veiculo.get("k", "")) in ["barquinho", "navio"] and not T.no_lago(x, z).is_empty():
		_pos_ok = Vector2(x, z)
		return
	if dentro_do_mapa(x, z, 2.2):
		_pos_ok = Vector2(x, z)
		return
	# terra do mundo grande sem a folga (André 2026-12-07, parede invisível na costa íngreme; = shared/simulacao.js colidir)
	if T != null and T.terra_mundo(x, z):
		_pos_ok = Vector2(x, z)
		return
	# a nado no mar (André 2026-11-18: "igualzinho nos lagos"); de carrinho não (o servidor confere: marNadavel)
	if veiculo.is_empty() and T.mar_nadavel(x, z):
		_pos_ok = Vector2(x, z)
		return
	# na beira do mar (e de todo o mundo grande) a borda segura o herói onde ele estava, sem puxar para longe
	if _pos_ok != null and Vector2(x, z).distance_to(_pos_ok) < 3.0:
		x = _pos_ok.x
		z = _pos_ok.y
		return
	var lim := limitar_ao_mapa(x, z, 2.2) # vila, passagem e clareira de fora (shared/mapa.js limitarAoMapa)
	x = lim.x
	z = lim.y

# mesma conta de shared/mapa.js: círculos (m.areas) ligados por corredores (cápsulas); sem areas, o círculo de raio m.raio
func _no_segmento(c: Dictionary, px: float, pz: float) -> Vector2:
	var a := Vector2(float(c.a[0]), float(c.a[1]))
	var b := Vector2(float(c.b[0]), float(c.b[1]))
	var v := b - a
	var t: float = clamp((Vector2(px, pz) - a).dot(v) / max(0.0001, v.length_squared()), 0.0, 1.0)
	return a + v * t

# raio da área na direção ang (shared/mapa.js raioNaDirecao): círculo r, ou elipse rx × rz com ondas (lobos)
static func raio_na_direcao(a: Dictionary, ang: float) -> float:
	if not a.has("rx"):
		return float(a.r)
	var c: float = cos(ang) / float(a.rx)
	var s: float = sin(ang) / float(a.rz)
	var r: float = 1.0 / sqrt(c * c + s * s)
	for l in a.get("lobos", []):
		r *= 1.0 + float(l[1]) * sin(float(l[0]) * ang + float(l[2]))
	return r

func _raio_ate(a: Dictionary, px: float, pz: float) -> float:
	return raio_na_direcao(a, atan2(pz - float(a.z), px - float(a.x)))

func _areas() -> Array:
	return m.areas if m.get("areas", []).size() > 0 else [{"x": 0.0, "z": 0.0, "r": float(m.raio)}]

# maior raio possível de cada área (com as ondas): ponto mais longe que isso nem precisa da conta do ângulo.
# Desempenho (2026-11-03): com a mata são 42 áreas, conferidas por cada monstro e pelo herói a cada quadro
var _tetos := PackedFloat32Array()
func _teto(a: Dictionary) -> float:
	var t: float = float(a.get("r", 0.0)) if not a.has("rx") else maxf(float(a.rx), float(a.rz))
	if a.has("rx"):
		for l in a.get("lobos", []):
			t *= 1.0 + absf(float(l[1]))
	return t

# volta de 12 pontos (shared/mapa.js VOLTA_FOLGA): a folga da borda vale para o mapa inteiro, não para cada área
const VOLTA_FOLGA := [Vector2(1, 0), Vector2(0.866025, 0.5), Vector2(0.5, 0.866025), Vector2(0, 1), Vector2(-0.5, 0.866025), Vector2(-0.866025, 0.5),
	Vector2(-1, 0), Vector2(-0.866025, -0.5), Vector2(-0.5, -0.866025), Vector2(0, -1), Vector2(0.5, -0.866025), Vector2(0.866025, -0.5)]

# 2026-11-05 (André: "onde der pra ir, tem que poder ir"): mesma conta de shared/mapa.js dentroDoMapa. O ponto vale se
# está fundo numa área (como antes) ou se ele e a volta dele a "margem" metros estão todos dentro do mapa: onde duas
# áreas se encostam por pouco não sobra mais parede invisível
func dentro_do_mapa(px: float, pz: float, margem := 0.0) -> bool:
	if T != null and T.na_cais(px, pz): # FASE 3: o cais de madeira dos portos
		return true
	if T != null and _terra_mundo(px, pz, margem): # FASE 3: a terra dos continentes (shared/dados.js andavelMundo)
		return true
	if _dentro_de_alguma(px, pz, margem):
		return true
	if margem <= 0.0 or not _dentro_de_alguma(px, pz, 0.0):
		return false
	for v in VOLTA_FOLGA:
		if not _dentro_de_alguma(px + v.x * margem, pz + v.y * margem, 0.0):
			return false
	return true

func _terra_mundo(px: float, pz: float, margem: float) -> bool:
	if not T.terra_mundo(px, pz):
		return false
	return margem <= 0.0 or (T.terra_mundo(px + margem, pz) and T.terra_mundo(px - margem, pz) and T.terra_mundo(px, pz + margem) and T.terra_mundo(px, pz - margem))

# Desempenho (2026-11-07, mapa todo circulável: 184 áreas): cada quadrado de BALDE m guarda só as áreas que encostam
# nele, então cada conta olha umas poucas áreas em vez de todas (o celular não sente as áreas novas)
const BALDE := 16.0
var _baldes := {}
func _montar_baldes(areas: Array) -> void:
	_tetos.resize(areas.size())
	_baldes.clear()
	for i in areas.size():
		_tetos[i] = _teto(areas[i])
		var a: Dictionary = areas[i]
		var t: float = _tetos[i] + 0.5
		for bi in range(int(floor((float(a.x) - t) / BALDE)), int(floor((float(a.x) + t) / BALDE)) + 1):
			for bj in range(int(floor((float(a.z) - t) / BALDE)), int(floor((float(a.z) + t) / BALDE)) + 1):
				var k := Vector2i(bi, bj)
				if not _baldes.has(k):
					_baldes[k] = []
				_baldes[k].append(i)

func _dentro_de_alguma(px: float, pz: float, margem: float) -> bool:
	var areas := _areas()
	if _tetos.size() != areas.size():
		_montar_baldes(areas)
	var idx: Array = _baldes.get(Vector2i(int(floor(px / BALDE)), int(floor(pz / BALDE))), []) if margem >= 0.0 else range(areas.size())
	for i in idx:
		var a: Dictionary = areas[i]
		var d := Vector2(px - float(a.x), pz - float(a.z)).length()
		if d > _tetos[i] - margem + 0.001:
			continue
		if d <= _raio_ate(a, px, pz) - margem:
			return true
	for c in m.get("corredores", []):
		if Vector2(px, pz).distance_to(_no_segmento(c, px, pz)) <= float(c.larg) / 2.0 - margem:
			return true
	return false

func limitar_ao_mapa(px: float, pz: float, margem := 0.0) -> Vector2:
	if dentro_do_mapa(px, pz, margem):
		return Vector2(px, pz)
	var melhor := Vector2(px, pz)
	var md := INF
	var centros: Array = []
	for a in _areas():
		centros.append([Vector2(float(a.x), float(a.z)), _raio_ate(a, px, pz) - margem])
	for c in m.get("corredores", []):
		centros.append([_no_segmento(c, px, pz), float(c.larg) / 2.0 - margem])
	for k in centros:
		var cc: Vector2 = k[0]
		var d := Vector2(px, pz) - cc
		var q: Vector2 = cc + (d.normalized() * max(0.0, k[1]) if d.length() > 0.0 else Vector2.ZERO)
		var dd := Vector2(px, pz).distance_to(q)
		if dd < md:
			md = dd
			melhor = q
	return melhor

const SELO_FOLGA := 0.35 # m antes da linha do selo onde o herói sem passe para
var no_relevo := false # bateu numa encosta íngreme da montanha (não é pedra: não escala)
func _vai(nx: float, nz: float) -> bool:
	var h: float = _chao(nx, nz, y)
	# Caverna da Montanha: do selo para dentro só quem usou o passe (o servidor confere: Simulacao.posicaoCliente)
	# Sem passe o herói para um palmo antes do selo (SELO_FOLGA): assim o servidor nunca vê a posição do outro lado e
	# não manda "corrigir" (que antes jogava o herói em cima da montanha; André 2026-11-06: "só fique parado")
	if not selo_aberto and not T.tunel.is_empty() and T.alem_do_selo(nx, nz, y, SELO_FOLGA) and not T.alem_do_selo(x, z, y, SELO_FOLGA):
		no_relevo = true
		return false
	# névoa encantada (zona que a missão principal ainda não abriu): para na borda, sem "corrigir" do servidor
	if nevoa and nevoa.fechado(nx, nz) and not nevoa.fechado(x, z) and T.dentro_caverna(x, z, y + 0.3).is_empty(): # na caverna a névoa de cima não vale (o servidor também)
		nevoa.bateu(nx, nz) # "Conclua a missão X para desbloquear" (André 2026-11-11)
		no_relevo = true # névoa não é parede de escalar (André 2026-11-11: o herói subia nela "andando esquisito" e entrava)
		return false
	if h > y + m.subida.degrau:
		# parede da caverna (rocha da montanha por cima do túnel): não é pedra, não escala
		if (not T.tunel.is_empty() or not T.tuneis_mundo.is_empty()) and h <= T.chao_relevo(nx, nz) + 0.01 and not T.dentro_caverna(x, z, y + 0.3).is_empty():
			no_relevo = true
		return false
	# encosta da montanha (shared/relevo.js INGREME): subida forte demais não dá para subir andando
	if h > y + 0.02 and not T.monte.is_empty():
		var hr: float = T.chao_relevo_em(nx, nz, y)
		var passo_xz := Vector2(nx - x, nz - z).length()
		if h <= hr + 0.01 and passo_xz > 0.0001 and (hr - T.chao_relevo_em(x, z, y)) > float(m.get("ingreme", 1.0)) * passo_xz:
			no_relevo = true
			return false
	x = nx
	z = nz
	if chao and vy <= 0:
		if h >= y - 0.4:
			y = h # sobe e desce a pedra andando
		else:
			chao = false # caiu da beirada
	return true

# lagos (2026-11-05): a água segura o passo. Pelo joelho anda quase normal; funda (no peito, boiando) bem mais devagar
func na_agua() -> float:
	var a: float = T.agua_no_corpo(x, z, y)
	if a <= 0.2:
		return 1.0
	return lerpf(float(T.agua.raso), float(T.agua.lento), clampf((a - 0.2) / 0.8, 0.0, 1.0))

# mergulho (André 2026-11-06): no lago fundo os botões Afundar e Subir levam o herói para baixo da linha em que boia,
# até o leito (no máximo MERGULHO_MAX, igual a shared/relevo.js: o servidor confere). 0 = na superfície
var mergulho := 0.0
var mergulho_dir := 0.0 # 1 afunda, -1 sobe, 0 fica (main.gd: botão seguro)
const MERGULHO_MAX := 2.0
const MERGULHO_VEL := 1.1 # m/s descendo ou subindo

# chão de quem está em (px, py, pz), descontando o mergulho (no lago fundo o "chão" é a linha em que ele boia)
func _chao(px: float, pz: float, py: float) -> float:
	var h: float = T.altura(px, pz, py)
	if mergulho > 0.0 and T.agua_no_corpo(px, pz, py) > 0.0:
		h = maxf(h - mergulho, T.relevo(px, pz))
	return h

# nadando (André 2026-11-06): os pés saíram do fundo e o herói boia com a água no peito
func nadando() -> bool:
	return montado.is_empty() and esc == null and chao and T.agua_no_corpo(x, z, y) >= float(T.agua.peito) - 0.12

# submerso (mergulho abaixo da linha em que boia): mesmo limite do servidor (posicaoCliente: AGUA.peito + 0,3)
func submerso() -> bool:
	return mergulho > 0.3

func mover(dx: float, dz: float) -> void:
	var x0 := x
	var y0 := y
	var z0 := z
	var chao0 := chao
	if not _vai(x + dx, z + dz):
		bloqueado = true
		if not _vai(x + dx, z):
			_vai(x, z + dz)
	colidir()
	# o empurrão de um obstáculo (tina, bigorna, esteio, NPC) não pode jogar o herói para dentro de uma parede:
	# senão o chão "sobe" até o alto dela e ele aparece no telhado (ferraria: tina rente ao muro do fundo)
	if _chao(x, z, y) > y + m.subida.degrau:
		x = x0
		y = y0
		z = z0
		chao = chao0
		bloqueado = true

# ---------- pulo, queda e dash ----------
func pular(pode_mortal := true) -> String:
	if esc != null:
		if esc.clip == null:
			soltar()
		return ""
	if arrancada != null or mergulho > 0.05: # submerso: quem sobe é o botão Subir
		return ""
	if planando: # pulo de novo fecha o planador
		fechar_planador()
		return "fecha_planador"
	if chao or (pulos == 0 and fora_do_chao < COYOTE and vy <= 0.0): # saiu da beirada agora há pouco: ainda vale
		vy = m.movimento.pulo
		chao = false
		pulos = 1
		pulo_t = 0.0
		pouso = 0.0
		return "pulo"
	if pulos < 2 and pode_mortal:
		vy = max(vy, m.movimento.pulo * 0.9)
		pulos = 2
		mortal = 1.1
		return "mortal"
	if pulos >= 2 and abrir_planador(): # depois do pulo duplo, o pulo abre o planador
		return "planador"
	return ""

# por que não pode montar nem planar aqui ("" = pode). A mesma regra do servidor (shared/transporte.js motivoSemMontaria,
# André 2026-12-26): na dungeon e com pack nas costas não
func motivo_sem_montaria() -> String:
	if na_dungeon(x, z, y):
		return "Na dungeon não dá pra usar montaria, planador nem veículo"
	if com_pack:
		return "Com pack nas costas não dá pra montar nem planar. Use o carrinho!"
	return ""

func pode_planar() -> bool:
	return bool(m.get("planador", {}).get("liberado", false)) and not chao and esc == null and arrancada == null \
		and montado.is_empty() and veiculo.is_empty() and mergulho <= 0.0 and not nadando() and motivo_sem_montaria() == ""

func abrir_planador() -> bool:
	if planando or not pode_planar():
		return false
	planando = true
	mortal = 0.0
	# segue na direção do corpo, com a velocidade que vinha (nunca parado no ar)
	var s: float = maxf(Vector2(vx, vz).length(), float(m.planador.freio))
	vx = sin(ry) * s
	vz = cos(ry) * s
	return true

func fechar_planador() -> void:
	if planando and not chao:
		caindo_do_planador = true
	planando = false
	arfagem = 0.0
	_desce_plano = 0.0
	_lado_plano = 0.0
	na_corrente = null

# corrente de vento que pega (px, pz) (shared/dados.js correnteEm), ou null
func corrente_em(px: float, pz: float):
	for c in m.get("planador", {}).get("correntes", []):
		if Vector2(px - float(c.x), pz - float(c.z)).length() <= float(c.r):
			return c
	return null

# alto da corrente: metros acima do chão do centro (igual ao servidor: relevo + alto)
func alto_da_corrente(c: Dictionary) -> float:
	return T.relevo(float(c.x), float(c.z)) + float(c.alto)

# planando (André 21/12: física mais real): o joystick conta pela TELA, como um manche. De lado inclina e vira devagar
# para aquele lado; para a frente o bico abaixa, desce mais e ganha velocidade; para trás só levanta o bico, perde
# velocidade e cai mais devagar (André 21/12: "qd por pra traz só joga o bico pra cima", nunca dá a volta). Tudo muda
# devagar (André: "os controles no ar estão muito responsivos"). Sem o jogo (testes), vale a direção do joystick
# em relação ao planador.
var _lado_plano := 0.0 # o lado do joystick, suave
func _passo_planador(dt: float, mx: float, mz: float, mag: float) -> void:
	var P: Dictionary = m.planador
	var lado := 0.0
	var frente := 0.0
	var tela: Vector2 = jogo.hud.mover if jogo != null and jogo.get("hud") != null else Vector2.INF
	if tela != Vector2.INF:
		if tela.length() > 0.15:
			lado = clampf(tela.x, -1.0, 1.0) # direita +
			frente = clampf(-tela.y, -1.0, 1.0) # para cima na tela = frente
	elif mag > 0.15:
		var d := ad(atan2(mx, mz), ry)
		lado = -sin(d) * minf(mag, 1.0)
		frente = cos(d) * minf(mag, 1.0)
	if absf(frente) < 0.25: # de lado puro não mexe no bico
		frente = 0.0
	if absf(lado) < 0.25: # para a frente ou para trás puro não vira
		lado = 0.0
	_lado_plano = move_toward(_lado_plano, lado, dt * float(P.get("manche", 1.2)))
	ry -= float(P.get("curva", P.giro)) * _lado_plano * dt # ry menor = vira para a direita
	arfagem = move_toward(arfagem, frente, dt * float(P.get("manche", 1.2)))
	var mg: Dictionary = P.get("mergulho", {"vel": P.vel, "desce": P.desce})
	var le: Dictionary = P.get("lento", {"vel": P.freio, "desce": P.desce})
	var quer := float(P.vel)
	_desce_plano = float(P.desce)
	if arfagem > 0.0:
		quer = lerpf(quer, float(mg.vel), arfagem)
		_desce_plano = lerpf(_desce_plano, float(mg.desce), arfagem)
	else:
		quer = lerpf(quer, float(le.vel), -arfagem)
		_desce_plano = lerpf(_desce_plano, float(le.desce), -arfagem)
	var freia := float(P.get("acelera", 6.0))
	if na_corrente != null and y < alto_da_corrente(na_corrente) - 0.5: # o vento segura enquanto sobe
		quer = float(P.corrente.vel)
		freia = float(P.corrente.freia)
	var s: float = move_toward(Vector2(vx, vz).length(), quer, freia * dt)
	vx = sin(ry) * s
	vz = cos(ry) * s
	var x0 := x
	var z0 := z
	mover(vx * dt, vz * dt)
	if bloqueado: # bateu na parede: perde a velocidade contra ela
		vx = (x - x0) / dt
		vz = (z - z0) / dt

# devolve true se saiu correndo pela parede em vez do dash
func dash(mx: float, mz: float) -> bool:
	if esc != null or arrancada != null or (not chao and arrancada_no_ar):
		return false
	fechar_planador()
	if Vector2(mx, mz).length() > 0.1:
		ry = atan2(mx, mz)
	manobra = null
	if chao and correr_na_parede():
		return true
	ry_mira = null
	arrancada = {"t": float(m.movimento.dashTempo), "dx": sin(ry), "dz": cos(ry)}
	mortal = 0.0
	pouso = 0.0
	if not chao:
		vy = max(0.0, vy)
		arrancada_no_ar = true
	return false

func passo_vertical(dt: float) -> void:
	var c: float = T.altura(x, z, y)
	# mergulho: desce ou sobe sem passar do leito; fora da água funda (pulou, saiu do lago) volta para a superfície
	if mergulho > 0.0 or (mergulho_dir > 0.0 and nadando()):
		var cabe: float = clampf(c - T.relevo(x, z), 0.0, MERGULHO_MAX) if T.agua_no_corpo(x, z, y) > 0.0 else 0.0
		var d: float = mergulho_dir if nadando() else -1.0
		mergulho = clampf(mergulho + d * MERGULHO_VEL * dt, 0.0, cabe)
		c = _chao(x, z, y)
		if chao and vy <= 0.0 and absf(y - c) < 0.5:
			y = c # o corpo acompanha o mergulho (sem cair com a gravidade)
	if arrancada != null:
		vy = 0.0
	elif planando and not chao: # flutua descendo; na corrente de vento sobe até o alto dela
		na_corrente = corrente_em(x, z)
		var quer: float = float(m.planador.corrente.sobe) if na_corrente != null and y < alto_da_corrente(na_corrente) else -(_desce_plano if _desce_plano > 0.0 else float(m.planador.desce))
		vy = move_toward(vy, quer, float(m.planador.aceleraV) * dt)
	elif not chao or vy > 0:
		vy -= m.movimento.gravidade * dt
	y += vy * dt
	if planando and na_corrente != null and y > alto_da_corrente(na_corrente): # o servidor não deixa passar do alto
		y = alto_da_corrente(na_corrente)
		vy = minf(vy, 0.0)
	var teto: float = T.teto(x, z, y - vy * dt) - m.alturaHeroi # debaixo do telhado a cabeça bate
	if y > teto and vy > 0:
		y = max(c, teto)
		vy = 0.0
	if y <= c + 0.001:
		if not chao and vy < -3:
			pouso = 0.64
		if not chao:
			pousou = clamp((-vy - 2.0) / 8.0, 0.0, 1.0) if vy < -2.0 else 0.0
		if not chao:
			pulos = 0
			mortal = 0.0
			arrancada_no_ar = false
			fechar_planador() # pousou: fecha sozinho
		caindo_do_planador = false
		y = c
		vy = 0.0
		chao = true
	else:
		chao = false
	fora_do_chao = 0.0 if chao else fora_do_chao + dt
	pulo_t += dt
	mortal = max(0.0, mortal - dt)
	pouso = max(0.0, pouso - dt)

# Um quadro no chão. mx/mz = direção no mundo com a força do joystick (0..1), livre = pode andar (sem golpe em andamento)
# velocidades do herói (iguais a HEROI em shared/dados.js) e a velocidade "natural" das animações:
# o quanto o pé de apoio anda para trás por segundo com a animação em 1x (medido em teste_passo.gd).
# A animação toca em velocidade / PASSO_*: o pé acompanha o chão e não parece que desliza.
const CORRIDA := 5.4
const TROTE := CORRIDA * 0.7 # = ESTAMINA.trote x HEROI.correr (shared/dados.js): o máximo do joystick, não gasta estamina
const ANDAR := 1.8
const PASSO_CORRIDA := 4.0
const PASSO_ANDAR := 1.15
# sensação do movimento (ajuste aqui testando no celular)
const ACELERA := 15.0 # m/s² saindo do parado: o primeiro empurrão é forte...
const ACELERA_FIM := 0.4 # ...e perto da velocidade máxima cai para 40%: chega macio (0 a 5,4 m/s em ~0,5 s)
const FREIA := 16.0 # m/s² soltando o joystick: a corrida para em ~0,35 s (o corpo freia e dá o tranco no main.gd)
const VIRA_FREIA := 24.0 # m/s² dando meia-volta: freia no sentido antigo antes de sair para o outro lado
const CURVA_ANDANDO := 14.0 # rad/s que a direção do movimento vira andando devagar (quase na hora)
const CURVA_CORRENDO := 4.5 # rad/s correndo: a velocidade faz arco, o corpo "escorrega" um pouco para fora
const CURVA_PERDA := 0.35 # fração da velocidade perdida numa curva fechada (90° ou mais)
const MEIA_VOLTA := 2.3 # rad (~130°): acima disso é meia-volta (freia e sai do outro lado), abaixo é curva
# animações com o caminho do quadril (Mixamo Run To Stop e Running Turn 180, mundo.json raiz)
const FREADA_MIN := 3.3 # m/s: soltar o joystick acima disso faz a freada com derrapada (o trote, 3,78 m/s, também derrapa)
const FREADA_ESC := 0.65 # a derrapada anda 65% do que a animação anda (para em ~0,5 s e ~1,5 m)
const FREADA_FIM := 1.05 # s da animação: depois disso ela só fica de braço esticado; o jogo volta para a parada
const MEIA_VOLTA_MIN := 3.3 # m/s: meia-volta acima disso gira com a animação (no trote também)
const FREADA_TROTE := 0.8 # no trote a derrapada anda 80% da da corrida (freia mais curto, mas não fica liso)
const CURVA_TROTE := 0.85 # no trote a curva já faz 85% do arco da corrida (derrapa um pouco menos)
const NO_AR := 0.35 # controle no ar (fração da aceleração)
const GIRO_MAX := 13.0 # rad/s que o corpo gira (~750°/s: meia volta em 0,24 s)
const GIRO_MIRA := 26.0 # rad/s virando para o alvo do golpe
const MIRA_SUAVE := 16.0 # 1/s: o giro para o alvo vai diminuindo perto dele (90% em ~0,15 s)
const COYOTE := 0.12 # s depois de sair da beirada em que o pulo ainda vale
const SUBPASSO := 1.0 / 60.0 # o movimento roda em passos de 1/60 s: pulo e corrida iguais a 30 ou 60 FPS

# velocidade que a força do joystick pede: devagar no começo, andar até a metade e trote no fim (sem degrau).
# Com a disparada ligada, o joystick a partir de 30% já pede a corrida inteira.
static func vel_joystick(forca: float, disparando := false) -> float:
	if forca < 0.15:
		return 0.0
	if disparando and forca >= 0.3:
		return CORRIDA
	if forca < 0.5:
		return ANDAR * lerp(0.55, 1.0, (forca - 0.15) / 0.35)
	return lerp(ANDAR, TROTE, smoothstep(0.5, 0.9, forca))

# montado: o lobo vai sempre no galope (MONTARIAS.correr), sem botão de correr nem passo lento
# (André 2026-11-07: "montei nele, ele já fica na maior"). andar/trote de montaria.gd DADOS ficam só para a animação.
func vel_montado(forca: float) -> float:
	if forca < 0.15:
		return 0.0
	return float(montado.correr)

# FPS (varredura 2026-11-10): a procura de parede para correr nela (parede_a_frente, 31 pontos de chão à frente) só
# no último passo do quadro: era a conta mais pesada do movimento e, a 30 FPS, rodava 2 vezes por quadro. Correndo a
# 9 m/s o herói anda 0,3 m entre uma procura e outra; a janela de pegar a parede (1,5 a 3,1 m) tem 1,6 m.
var _sonda_parede := true
func passo(dt: float, mx: float, mz: float, correr: bool, livre: bool, vel_k := 1.0) -> void:
	var n: int = max(1, ceili(dt / SUBPASSO - 0.001))
	for i in n:
		var x0 := x
		var y0 := y
		var z0 := z
		var na_dg := na_dungeon(x0, z0, y0)
		_sonda_parede = i == n - 1
		_passo(dt / n, mx, mz, correr, livre, vel_k)
		# dungeon (André 2026-12-08: "caí num buraco estranho e fui teleportado pra fora"): nada (escalada, empurrão,
		# arrancada) leva o herói para dentro da rocha dela. Lá o chão é o alto do morro e ele aparecia lá em cima
		if na_dg and rocha_da_dungeon(x, z):
			x = x0
			z = z0
			if y > y0 + 0.5:
				y = y0
			bloqueado = true
	_sonda_parede = true

# dentro de uma dungeon de grade (abaixo do teto dela)
func na_dungeon(px: float, pz: float, py: float) -> bool:
	if T.dungeons.is_empty():
		return false
	var d: Dictionary = T.no_dungeon(px, pz)
	return not d.is_empty() and py + 0.3 < float(d.topo) - 0.2

# rocha de uma dungeon: dentro da caixa dela, fora da grade aberta e fora dos túneis das grutas
func rocha_da_dungeon(px: float, pz: float) -> bool:
	if not T.no_dungeon(px, pz).is_empty() or not T.no_tunel(px, pz).is_empty():
		return false
	for D in T.dungeons:
		if (D.caixa as Rect2).has_point(Vector2(px, pz)):
			return true
	return false

func _passo(dt: float, mx: float, mz: float, correr: bool, livre: bool, vel_k := 1.0) -> void:
	if esc != null:
		passo_escalada(dt, mx, mz)
		vx = 0.0
		vz = 0.0
		return
	if not veiculo.is_empty(): # FASE 1: dirigindo (a mesma física do Quimera, números de shared/dados.js VEICULOS)
		passo_veiculo(dt, mx, mz)
		return
	anim = ""
	passo_vertical(dt)
	bloqueado = false
	no_relevo = false
	var mag: float = min(1.0, Vector2(mx, mz).length())
	var ry0 := ry
	if planando and (nadando() or not montado.is_empty() or not veiculo.is_empty() or motivo_sem_montaria() != ""):
		fechar_planador()
	if planando:
		_passo_planador(dt, mx, mz, mag)
	elif arrancada != null:
		var a: Dictionary = arrancada
		var u: float = 1.0 - a.t / m.movimento.dashTempo
		var v: float = m.movimento.dashVel * (1.6 * pow(1.0 - u, 0.7) + 0.15) # sai rápido e freia
		mover(a.dx * v * dt, a.dz * v * dt)
		a.t -= dt
		if a.t <= 0:
			arrancada = null
			# sai do dash correndo na mesma direção (sem parar seco)
			var sai: float = min(CORRIDA if disparada else TROTE, vel_max) if mag > 0.5 else 1.5
			if not montado.is_empty():
				sai = vel_montado(mag) if mag > 0.5 else 1.5
			vx = a.dx * sai
			vz = a.dz * sai
	else:
		# velocidade que o joystick pede
		var alvo := Vector2.ZERO
		if livre and mag > 0.15:
			alvo = Vector2(mx, mz).normalized() * min(vel_joystick(mag, disparada) * vel_k, vel_max) * na_agua()
			if nadando(): # braçada: mais devagar que andar no fundo, mesmo na disparada; submerso mais devagar ainda (André 2026-11-18)
				var vn: float = float(T.agua.get("nadoFundo", 1.15)) if submerso() else float(T.agua.get("nado", 1.4))
				alvo = alvo.limit_length(vn * nado_k * mag)
			if not montado.is_empty(): # montado: o lobo anda, trota e galopa (sem estamina)
				alvo = Vector2(mx, mz).normalized() * vel_montado(mag)
		var s0 := Vector2(vx, vz).length()
		_correu = _correu + dt if s0 > FREADA_MIN else 0.0
		if manobra == null and chao and livre and m.has("raiz") and montado.is_empty():
			if alvo.length() < 0.01 and s0 > FREADA_MIN and _correu > 0.35:
				iniciar_manobra("freada", s0)
			elif alvo.length() > 0.01 and s0 > MEIA_VOLTA_MIN and abs(Vector2(vx, vz).angle_to(alvo)) > MEIA_VOLTA:
				iniciar_manobra("meia_volta", s0)
		if manobra != null and _passo_manobra(dt, mag, livre):
			giro = lerp(giro, ad(ry, ry0) / max(dt, 0.0001), min(1.0, dt * 10.0))
			empurra = 0.0
			return
		var v := _inercia(Vector2(vx, vz), alvo, dt, livre)
		vx = v.x
		vz = v.y
		if v.length() > 0.001:
			var x0 := x
			var z0 := z
			mover(vx * dt, vz * dt)
			if bloqueado: # bateu: a velocidade fica só no que andou (não acumula contra a parede)
				vx = (x - x0) / dt
				vz = (z - z0) / dt
		# corpo vira para onde o joystick aponta, com giro limitado (sem estalar)
		if ry_mira != null:
			var d: float = ad(ry_mira, ry)
			# chega suave no fim (sem estalar nem tremer quando o alvo anda ou o herói anda de lado), rápido no começo
			ry += clamp(d * min(1.0, dt * MIRA_SUAVE), -GIRO_MIRA * dt, GIRO_MIRA * dt)
			if abs(d) < 0.02:
				ry_mira = null
		elif livre and mag > 0.15:
			var d2: float = ad(atan2(mx, mz), ry)
			ry += clamp(d2, -GIRO_MAX * dt, GIRO_MAX * dt)
	giro = lerp(giro, ad(ry, ry0) / max(dt, 0.0001), min(1.0, dt * 10.0))
	if livre and chao and arrancada == null and mag > 0.5 and montado.is_empty():
		tentar_escalar(mx, mz, correr, dt)
	else:
		empurra = 0.0

# Inércia no chão: a velocidade não pula para a que o joystick pede.
# - arrancada: empurrão forte no começo que vai suavizando até a velocidade de corrida;
# - curva: a direção do movimento gira com limite (correndo faz arco e perde um pouco de velocidade);
# - meia-volta: freia no sentido antigo antes de sair para o outro lado;
# - soltar: freia mantendo a direção (o corpo dá o tranco e volta, em main.gd corpo_vivo).
func _inercia(v: Vector2, alvo: Vector2, dt: float, livre: bool) -> Vector2:
	var ar: float = 1.0 if chao else NO_AR
	var s := v.length()
	if alvo.length() < 0.01: # golpe em andamento planta os pés mais rápido (~0,15 s)
		return v.move_toward(Vector2.ZERO, (FREIA if livre else FREIA * 2.4) * ar * dt)
	if s < 0.3: # saindo do parado: vai direto para onde o joystick aponta
		return v.move_toward(alvo, ACELERA * ar * dt)
	var d := v / s
	var da := alvo.normalized()
	var ang := d.angle_to(da)
	if abs(ang) > MEIA_VOLTA:
		return d * move_toward(s, 0.0, VIRA_FREIA * ar * dt)
	# quanto a curva "escorrega": já forte no trote (CURVA_TROTE) e inteira na corrida (a corrida fica igual a antes)
	var q: float = max(clamp(s / CORRIDA, 0.0, 1.0), clamp((s - ANDAR) / (TROTE - ANDAR), 0.0, 1.0) * CURVA_TROTE + clamp((s - TROTE) / (CORRIDA - TROTE), 0.0, 1.0) * (1.0 - CURVA_TROTE))
	var vira: float = lerp(CURVA_ANDANDO, CURVA_CORRENDO, q) * ar * dt
	d = d.rotated(clamp(ang, -vira, vira))
	var quer: float = alvo.length() * (1.0 - CURVA_PERDA * clamp(abs(ang) / (PI * 0.5), 0.0, 1.0) * q)
	if s < quer:
		s = move_toward(s, quer, ACELERA * lerp(1.0, ACELERA_FIM, q * q) * ar * dt)
	else:
		s = move_toward(s, quer, FREIA * 0.7 * ar * dt) # corrida para andar: desacelera sem tranco
	return d * s

# Freada e meia-volta com animação: o corpo anda (e vira) pelo caminho do quadril da animação, na velocidade em que
# o herói vinha. Assim o pé derrapa e o corpo freia junto com a animação, sem deslizar.
func iniciar_manobra(nome: String, vel: float) -> void:
	var r: Dictionary = m.raiz[nome]
	var esc: float = FREADA_ESC if nome == "freada" else 1.0
	if nome == "freada": # trote derrapa um pouco menos que a corrida; a corrida fica igual
		esc *= lerp(FREADA_TROTE, 1.0, clamp((vel - TROTE) / (CORRIDA - TROTE), 0.0, 1.0))
	var v_anim: float = max(float(r.z[3]) - float(r.z[0]), float(r.z[6]) - float(r.z[3])) * 10.0 * altura_quadril * esc # m/s no começo da animação
	ry = atan2(vx, vz)
	ry_mira = null
	manobra = {"nome": nome, "t": 0.0, "r": clamp(vel / max(v_anim, 0.5), 0.8, 2.5), "esc": esc, "ry0": ry, "px": 0.0, "pz": 0.0}

# ritmo da animação agora (a freada acelera a derrapada, mas o corpo se arruma no ritmo normal)
func ritmo_manobra() -> float:
	if manobra == null:
		return 1.0
	return manobra.r if manobra.nome != "freada" or manobra.t < 0.85 else 1.3

func _passo_manobra(dt: float, mag: float, livre: bool) -> bool:
	var mb: Dictionary = manobra
	if not livre or not chao or (mb.nome == "freada" and mag > 0.15):
		manobra = null # golpe, pulo ou joystick de novo: sai na hora, com a velocidade que tinha
		return false
	var r: Dictionary = m.raiz[mb.nome]
	mb.t += dt * ritmo_manobra()
	var u: float = min(mb.t, float(r.d)) * 30.0
	var i: int = clampi(int(u), 0, r.x.size() - 2)
	var a: float = u - i
	var px: float = lerp(float(r.x[i]), float(r.x[i + 1]), a) * altura_quadril * mb.esc
	var pz: float = lerp(float(r.z[i]), float(r.z[i + 1]), a) * altura_quadril * mb.esc
	var dx: float = px - mb.px
	var dz: float = pz - mb.pz
	mb.px = px
	mb.pz = pz
	var c := cos(float(mb.ry0))
	var sn := sin(float(mb.ry0))
	var x0 := x
	var z0 := z
	mover(dx * c + dz * sn, -dx * sn + dz * c)
	vx = (x - x0) / max(dt, 0.0001)
	vz = (z - z0) / max(dt, 0.0001)
	if mb.nome == "meia_volta":
		ry = float(mb.ry0) + lerp(float(r.giro[i]), float(r.giro[i + 1]), a)
	if mb.t >= (FREADA_FIM if mb.nome == "freada" else float(r.d)):
		manobra = null
	return true

# ---------- escalada ----------
func iniciar_clip(nome: String, vs := 1.0, hs := 1.0, ls := 1.0, depois := "") -> void:
	var e: Dictionary = m.escalada[nome]
	if esc == null:
		esc = {"parado": 0.0, "clip": null}
	manobra = null
	esc.clip = {"nome": nome, "t": 0.0, "dur": float(e.dur), "vs": vs, "hs": hs, "ls": ls, "x": x, "y": y, "z": z}
	_depois = depois
	clip_seq += 1
	anim = "esc_" + nome
	chao = false
	vy = 0.0
	arrancada = null
	empurra = 0.0

func ficar_em_pe() -> void:
	var h: float = T.altura(x, z, y)
	var cai := h < y - 0.3 # pousou fora (ponta de pedra): cai em vez de teleportar para baixo
	esc = null
	if not cai:
		y = h
	chao = not cai
	vy = 0.0
	pulos = 0
	anim = ""

func soltar() -> void:
	x -= sin(ry) * 0.35
	z -= cos(ry) * 0.35
	esc = null
	vy = 1.0
	chao = false
	pulos = 2
	anim = ""

func parede_a_frente(dir: float, ate: float):
	var fx := sin(dir)
	var fz := cos(dir)
	# FPS (08/12): correndo, esta sonda roda a cada quadro e pedia teto() e altura() em todos os pontos (~180 µs no PC).
	# Antes de tudo, a caixa da linha inteira (do herói até o último ponto, com 1 cm de folga): sem caverna, sem peça,
	# sem tampo nem carrinho alto e com o relevo abaixo do degrau (terreno.gd caixa_sem_parede), nenhum ponto tem teto
	# nem passa do degrau, e a conta de baixo terminaria em null
	var ex: float = x + fx * (ate + 0.0001)
	var ez: float = z + fz * (ate + 0.0001)
	if T.caixa_sem_parede(minf(x, ex) - 0.01, minf(z, ez) - 0.01, maxf(x, ex) + 0.01, maxf(z, ez) + 0.01, y, y + m.subida.degrau):
		return null
	if T.teto(x, z, y) < INF:
		return null
	var d := 0.1
	while d <= ate + 0.0001:
		if T.teto(x + fx * d, z + fz * d, y) < INF:
			return null # o caminho entra debaixo de um telhado (ferraria aberta): parede lá dentro não se escala correndo
		var h: float = T.altura(x + fx * d, z + fz * d, y)
		if h > y + m.subida.degrau:
			if h > y + m.subida.mini:
				var r = T.rocha_em(x + fx * d, z + fz * d, y)
				if r != null and r.get("casa", false):
					return null # parede de casa não se escala (André, 2026-11-05): só pedra
				return {"dist": d, "r": r}
			return null
		d += 0.1
	return null

# parede de casa logo à frente (da vila ou construída pelo jogador)? Casa não se escala: igual ao shared/simulacao.js casaAFrente
func casa_a_frente(dir: float) -> bool:
	for da in [0.0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]:
		var d := 0.2
		while d <= 1.6001:
			var r = T.rocha_em(x + sin(dir + da) * d, z + cos(dir + da) * d, y)
			if r != null and r.get("casa", false):
				return true
			d += 0.2
	return false

func beirada() -> float:
	if esc != null and esc.get("escada") != null:
		return esc.escada.alt
	var fx := sin(ry)
	var fz := cos(ry)
	var r = T.rocha_em(x + fx * 0.8, z + fz * 0.8, y)
	if r != null and r.casa:
		var d := 0.05
		while d <= 1.2001:
			var h: float = T.altura(x + fx * d, z + fz * d, y)
			if h > y + m.subida.degrau:
				var atras: float = T.frente(x + fx * d, z + fz * d, ry, 0.6, null, y).topo
				return atras if atras > h + 0.8 else h
			d += 0.05
	return T.frente(x, z, ry, 1.0, null, y).topo

# Agarrou de lado (andando quase paralelo à parede): procura a parede também para os lados e fica de frente para ela.
# Senão ficava torta e colada demais, a escalada entrava na casa e o servidor recusava a posição (igual ao shared/simulacao.js).
func ajustar_parede() -> void:
	var r = null
	for da in [0.0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.57, -1.57]:
		r = T.rocha_em(x + sin(ry + da) * 0.8, z + cos(ry + da) * 0.8, y)
		if r != null:
			break
	if r != null:
		ry = T.de_frente_para(r, x, z) if r.casa else atan2(r.x - x, r.z - z)
	var fx := sin(ry)
	var fz := cos(ry)
	var longe: float = float(m.subida.get("parede", 0.32)) if (r != null and r.casa) else 0.4 # pedra é torta: um pouco mais longe
	var d := -0.5
	while d <= 1.2001:
		if T.altura(x + fx * (d + longe), z + fz * (d + longe), y) > y + 0.9:
			x += fx * d
			z += fz * d
			return
		d += 0.05

func agarrar() -> void:
	if esc == null:
		esc = {"parado": 0.0, "clip": null}
	esc.clip = null
	esc.parado = 0.0
	chao = false
	vy = 0.0
	anim = "parede_agarrado"
	if esc.get("escada") == null:
		ajustar_parede()

func mini_subida(dir: float) -> void:
	var fx := sin(dir)
	var fz := cos(dir)
	var topo: float = T.frente(x, z, dir, 1.6, null, y).topo
	var d := 0.3
	while d < 1.6:
		if T.altura(x + fx * d, z + fz * d, y) >= topo - 0.2:
			break
		d += 0.1
	var pousa := d
	while pousa < d + 0.3 and T.altura(x + fx * (pousa + 0.05), z + fz * (pousa + 0.05), y) >= topo - 0.2:
		pousa += 0.05
	ry = dir
	iniciar_clip("miniSubida", (topo - y) / 1.38, min(1.7, pousa) / 1.15, 1.0, "ficar")

func subir_no_topo() -> void:
	var fx := sin(ry)
	var fz := cos(ry)
	var topo := beirada()
	var d := 0.3
	while d < 2.0:
		if T.altura(x + fx * d, z + fz * d, y) >= topo - 0.25:
			break
		d += 0.1
	var pousa := d
	while pousa < d + 0.35 and T.altura(x + fx * (pousa + 0.05), z + fz * (pousa + 0.05), y) >= topo - 0.25:
		pousa += 0.05
	iniciar_clip("topo", max(0.3, (topo - y) / 1.29), min(2.2, pousa) / 0.49, 1.0, "ficar")

func pegar_escada(e: Dictionary) -> void:
	ry = e.ry
	x = e.x
	z = e.z
	esc = {"parado": 0.0, "clip": null, "escada": e}
	iniciar_clip("pegarEscada" if m.escalada.has("pegarEscada") else "subirParede", 1.0, 0.0, 0.0, "agarrar")

func correr_na_parede() -> bool:
	var f = parede_a_frente(ry, 2.9)
	if f == null or f.dist < 0.5 or f.r == null:
		return false
	var lado := ad(atan2(f.r.x - x, f.r.z - z), ry)
	esc = {"parado": 0.0, "clip": null}
	if lado < -0.35:
		iniciar_clip("diagonal", 1.0, max(0.3, (f.dist - 0.3) / 1.44), 1.0, "agarrar")
	else:
		iniciar_clip("correrNaParede", 1.0, max(0.2, (f.dist - 0.4) / 2.69), 1.0, "agarrar")
	return true

func _nevoa_a_frente(dir: float) -> bool:
	if nevoa == null or nevoa.fechado(x, z):
		return false
	for d in [0.6, 1.6, 3.2]:
		if nevoa.fechado(x + sin(dir) * d, z + cos(dir) * d):
			return true
	return false

# há carrinho (ou outro móvel de T.moveis) bloqueando logo à frente? Só vale se o topo dele passa do degrau.
func _carrinho_a_frente(dir: float) -> bool:
	if T.moveis.is_empty():
		return false
	for d in [0.3, 0.6, 1.0]:
		var h: float = T.movel_em(x + sin(dir) * d, z + cos(dir) * d)
		if h > y + m.subida.degrau:
			return true
	return false

func tentar_escalar(mx: float, mz: float, correr: bool, dt: float) -> void:
	var dir := atan2(mx, mz)
	if _nevoa_a_frente(dir): # borda da névoa (e pedra logo depois dela): não escala nem corre na parede
		empurra = 0.0
		return
	# carrinho é sólido (André 2026-12-14: "não quero que fique escalando toda vez que encosta"): encostar nele só
	# bloqueia, nem agarra, nem mini subida, nem corre na parede. Em cima dele se chega pulando (topo = chão).
	if _carrinho_a_frente(dir):
		empurra = 0.0
		return
	for e in m.escadas:
		if Vector2(x - (e.x - sin(e.ry) * 0.2), z - (e.z - cos(e.ry) * 0.2)).length() < 0.55 and cos(ad(dir, e.ry)) > 0.6:
			pegar_escada(e)
			return
	# no mercante (André 2026-11-28: "os únicos locais escaláveis fossem as escadas... ficar escalando vela, leme sem
	# querer"): em cima ou do lado do navio nada se escala nem se corre na parede; só a escada de corda
	# (transporte.gd _escada_navio) sobe da água para o convés
	if jogo != null and jogo.transporte != null and jogo.transporte.perto_de_navio(x, z):
		empurra = 0.0
		return
	if correr and _sonda_parede:
		var f = parede_a_frente(dir, 3.1)
		if f != null and f.dist >= 1.5:
			ry = dir
			esc = {"parado": 0.0, "clip": null}
			iniciar_clip("corridaParede", 1.0, (f.dist - 0.4) / 2.79, 1.0, "agarrar")
			return
	if not bloqueado or no_relevo: # encosta da montanha não se escala (só pedra e casa)
		empurra = 0.0
		return
	empurra += dt
	if empurra < m.subida.empurrar:
		return
	if casa_a_frente(dir): # parede de casa: não agarra nem sobe (nem a mini escalada)
		empurra = 0.0
		return
	var topo: float = T.frente(x, z, dir, 1.6, null, y).topo
	if topo - y <= m.subida.mini:
		mini_subida(dir)
		return
	if T.teto(x, z, y) < INF:
		empurra = 0.0
		return
	ry = dir
	agarrar()

func _fim_clip() -> void:
	var o := _depois
	_depois = ""
	match o:
		"ficar":
			ficar_em_pe()
		"agarrar":
			agarrar()
		"descer":
			if y - T.altura(x - sin(ry) * 0.3, z - cos(ry) * 0.3, y) < 0.3:
				ficar_em_pe()
			else:
				agarrar()

func passo_escalada(dt: float, mx: float, mz: float) -> void:
	var s: Dictionary = esc
	var fx := sin(ry)
	var fz := cos(ry)
	var lx := cos(ry)
	var lz := -sin(ry)
	if s.clip != null:
		var c: Dictionary = s.clip
		c.t += dt
		var u: float = min(1.0, c.t / c.dur)
		var tr: Array = m.escalada[c.nome].traj
		var k: float = u * (tr.size() - 1)
		var i: int = min(tr.size() - 2, int(floor(k)))
		var a: float = k - i
		var p := []
		for n in 3:
			p.append(float(tr[i][n]) * (1 - a) + float(tr[i + 1][n]) * a)
		y = c.y + p[1] * c.vs
		if s.get("escada") != null and c.nome != "topo":
			var e: Dictionary = s.escada
			var t: float = clamp((y + 0.5) / e.alt, 0.0, 1.0)
			x = e.x + (e.topo.x - e.x) * t - fx * 0.35
			z = e.z + (e.topo.z - e.z) * t - fz * 0.35
		else:
			x = c.x + lx * p[0] * c.ls + fx * p[2] * c.hs
			z = c.z + lz * p[0] * c.ls + fz * p[2] * c.hs
		if u < 1.0:
			return
		s.clip = null
		_fim_clip()
		if esc != s or (esc != null and esc.clip != null):
			return
	# agarrado: para a frente sobe, para trás desce, para os lados anda pela parede
	var mag := Vector2(mx, mz).length()
	var fr := mx * fx + mz * fz
	var lado := mx * lx + mz * lz
	var falta := beirada() - y
	s.parado += dt
	if mag > 0.5 and fr > 0.5 * mag:
		s.parado = 0.0
		if falta <= m.subida.topo:
			subir_no_topo()
			return
		if s.get("escada") != null:
			iniciar_clip("subirEscada" if m.escalada.has("subirEscada") else "subirParede", 1.0, 0.0, 0.0, "agarrar")
			return
		iniciar_clip("subirParede", max(0.3, min(1.0, (falta - 1.29) / 1.06)), 1.0, 1.0, "agarrar")
		return
	if mag > 0.5 and fr < -0.5 * mag:
		s.parado = 0.0
		var c2: float = T.altura(x - fx * 0.3, z - fz * 0.3, y)
		var alt := y - c2
		if alt < 0.25:
			esc = null
			y = max(c2, y)
			chao = false
			anim = ""
			return
		iniciar_clip("descerParede", min(1.0, alt / 1.06), 1.0, 1.0, "descer")
		return
	if s.get("escada") == null and mag > 0.5 and abs(lado) > 0.5 * mag:
		s.parado = 0.0
		var sx: float = x + lx * sign(lado) * 0.5
		var sz: float = z + lz * sign(lado) * 0.5
		if T.altura(sx + fx * 0.8, sz + fz * 0.8, y) > y + 0.9:
			iniciar_clip("esquerda" if lado > 0 else "direita", 1.0, 1.0, 1.0, "agarrar")
			return
	if falta < m.subida.topo + 0.3:
		anim = "parede_beirada"
	elif s.parado > 4 and fmod(s.parado, 8.0) < 4:
		anim = "parede_balanca"
	else:
		anim = "parede_agarrado"

# ---------- veículos (FASE 1, cópia do Quimera: BL do carrinho, Oy do barquinho e mgNvMv do navio) ----------
# O joystick aponta para onde ir: o veículo vira até lá no giro dele (mais devagar parado) e acelera. Curva fechada
# (mais de 1,6 rad) anda a 30%. Carrinho: sem combustível não anda, não entra na água e bate nas coisas como o herói.
# Barquinho e navio: só na água (encostou na margem, volta um pouco), na linha da água.
func passo_veiculo(dt: float, mx: float, mz: float) -> void:
	var V: Dictionary = jogo.P.dados.veiculos
	var k: String = veiculo.k
	var mag: float = min(1.0, Vector2(mx, mz).length())
	var v: float = float(veiculo.get("v", 0.0))
	var dif := 0.0
	var tr = jogo.transporte
	if k == "carrinho":
		var C: Dictionary = V.carrinho
		if mag > 0.12:
			dif = _volante(atan2(mx, mz))
			ry += clamp(dif, -float(C.giro) * dt, float(C.giro) * dt) * (0.55 + 0.45 * min(1.0, absf(v) / 2.0 + 0.3))
		var tem: bool = tr != null and tr.tem_combustivel()
		var cap = jogo.P.prog.get("carrinho", {})
		var npk: int = (cap.get("packs", []) as Array).size() if cap is Dictionary else 0
		var vel: float = float(C.vel) - float(C.perdePorPack) * max(0, npk - int(C.packsLivres))
		var quer: float = vel * mag * (float(C.curvaK) if absf(dif) > float(C.curvaFechada) else 1.0) if tem and mag > 0.12 else 0.0
		if not tem and mag > 0.12:
			_sem_comb_t -= dt
			if _sem_comb_t <= 0.0:
				_sem_comb_t = 3.0
				jogo.hud.aviso("Sem combustível! Toque no carrinho e abasteça.")
		v += (quer - v) * min(1.0, dt * (float(C.acelera) if quer > v else float(C.freia)))
		var d := v * dt
		if absf(d) > 0.0001:
			var nx := x + sin(ry) * d
			var nz := z + cos(ry) * d
			var L: Dictionary = T.no_lago(nx, nz)
			# André 2026-11-30: o carrinho sobe no cais de madeira (antes o tablado por cima do mar contava como água)
			var deck := _carrinho_no_deck(T, x, z, nx, nz, ry)
			var pente := not (T.m.get("pente", {}) as Dictionary).is_empty()
			if (not L.is_empty() and float(L.fundo) > 0.3 and (pente or not T.na_cais(nx, nz))) or not deck:
				v = 0.0
				_aviso_agua_t -= dt
				if _aviso_agua_t <= 0.0:
					_aviso_agua_t = 4.0
					jogo.hud.aviso("O carrinho não entra na água." if deck else ("Carrinho não entra no cais: deixe ele em terra e vá a pé." if pente else "Beirada do cais: o carrinho não passa daqui."))
			else:
				var x0 := x
				var z0 := z
				mover(sin(ry) * d, cos(ry) * d)
				var andou := Vector2(x - x0, z - z0).length()
				if bloqueado and andou < absf(d) * 0.3:
					v *= 0.2
				if tr:
					tr.gastou(andou)
		passo_vertical(dt)
	elif k == "navio" and veiculo.has("auto"): # botão Atracar (André 2026-12-07): o navio vai sozinho até o lugar do cais
		_atracar_auto(dt)
		return
	else:
		var B: Dictionary = V[k]
		var fundo_min: float = float(B.fundo) * 0.5
		var ry0 := ry
		if k == "navio": # mgNvMv: empuxo pelo cosseno do ângulo, acelera 0,9 m/s²
			var th := 0.0
			if mag > 0.12:
				dif = _volante(atan2(mx, mz))
				th = mag * max(0.25, cos(dif))
				ry += clamp(dif, -1.0, 1.0) * (0.2 + 0.27 * min(1.0, absf(v) / 2.0)) * dt
			v += clamp(th * float(B.vel) - v, -float(B.acelera) * dt, float(B.acelera) * dt)
		else: # Oy: remada. 2026-11-09 (André: "o barco tá muito rápido"): mais lento (dados.js), com peso: só ganha
			# velocidade com as pás na água (transporte.gd _remar manda "empurra") e desliza entre uma remada e outra
			if mag > 0.12:
				dif = _volante(atan2(mx, mz))
				ry += clamp(dif, -float(B.giro) * dt, float(B.giro) * dt) * (0.4 + 0.6 * min(1.0, absf(v) / 1.5 + 0.25))
			var rema: float = mag * (1.0 - min(0.55, absf(clamp(dif, -1.2, 1.2)) * 0.45)) if mag > 0.12 else 0.0
			veiculo.quer = rema
			var alvo_v: float = rema * float(B.vel)
			if alvo_v > v:
				var empurra: float = float(veiculo.get("empurra", 0.5))
				v += (alvo_v - v) * float(B.get("acelera", 0.8)) * (0.2 + 1.6 * empurra) * dt
			else: # a água freia devagar (desliza)
				v += (alvo_v - v) * float(B.get("deriva", 0.45)) * dt
		var d := v * dt
		var nx := x + sin(ry) * d
		var nz := z + cos(ry) * d
		var L: Dictionary = T.no_lago(nx, nz)
		if nevoa and nevoa.fechado(nx, nz) and not nevoa.fechado(x, z) and T.dentro_caverna(x, z, y + 0.3).is_empty(): # de barco também não entra na névoa (na caverna a de cima não vale)
			nevoa.bateu(nx, nz)
			L = {}
		var pode: bool = not L.is_empty() and float(L.fundo) >= fundo_min
		if k == "navio": # André 2026-11-21 ("tá entrando muito na terra"): confere a proa, a popa e os lados, não só o leme
			var antes := _navio_em_terra(x, z, ry0)
			if ry != ry0 and _navio_em_terra(x, z, ry) > antes: # a curva jogava a proa na margem: não vira
				ry = ry0
				nx = x + sin(ry) * d
				nz = z + cos(ry) * d
				L = T.no_lago(nx, nz)
				if nevoa and nevoa.fechado(nx, nz) and not nevoa.fechado(x, z) and T.dentro_caverna(x, z, y + 0.3).is_empty(): # na caverna a névoa de cima não vale (o servidor também)
					L = {}
			var depois := _navio_em_terra(nx, nz, ry)
			pode = not L.is_empty() and (depois == 0 or depois < antes)
		if pode:
			x = nx
			z = nz
		else:
			if absf(v) > 1.2:
				jogo.sons.tocar("arvore_estalo", -14.0)
			v = -v * 0.25
		y = float(T.agua.nivel)
		vy = 0.0
		chao = true
	if mag <= 0.12: # soltou o joystick: a próxima curva escolhe o lado de novo
		_lado_giro = 0.0
	veiculo.v = v
	vx = sin(ry) * v
	vz = cos(ry) * v
	giro = 0.0
	anim = ""
var _sem_comb_t := 0.0
var _aviso_agua_t := 0.0

# Atracar (André 2026-12-07: "o mercante fosse suave, não teleportasse... fosse suavemente encaixando no cais"): o servidor
# manda o leme no ponto de aproximação (pts[0], para fora do lugar) e no lugar (pts[1]), com o rumo do lugar
# (transporte.gd evento "atracar"). O navio acelera devagar, vira até o rumo do lugar na primeira perna, encosta de lado na
# segunda freando e, parado no lugar, larga o leme sozinho (transporte.gd atracou). O joystick não mexe enquanto isso.
# Velocidade do leme até vel (shared/dados.js ATRACA.vel, abaixo da que o servidor confere).
func _atracar_auto(dt: float) -> void:
	var a: Dictionary = veiculo.auto
	if not a.has("rota"): # na primeira vez: a manobra de navio (proa, curva aberta, ré na vaga); sem caminho livre, o deslize antigo
		a.rota = _plano_atracar(Vector2(x, z), ry, a.pts[0], a.pts[1], float(a.ry))
		a.s = 0.0
		a.k = 0
	if (a.rota as Array).is_empty():
		_atracar_deslize(dt)
		return
	_atracar_manobra(dt, a)

# Atracar natural (André 2026-12-16: "espero que fique natural", "não fique bagaceira"; cais em T: "atracar sem entrar de
# lado, e sim andando de frente"): o navio só anda para onde a proa aponta, virando no máximo pelo raio de giro _ATR_RAIO,
# como no leme. Chega em curva aberta (na diagonal) e termina com _ATR_RETA m de reta no rumo da vaga, parando de lado na
# ponta do dente. Cada pedaço com o casco conferido (terra, cais, outro navio: _navio_em_terra); nenhum caminho livre = o
# deslize de antes.
const _ATR_RAIO := 8.0
const _ATR_PASSO := 0.25
const _ATR_RETA := 7.0
const _ATR_RE := 1.3 # m/s de ré (o caminho de hoje não tem ré; o seguidor aceita)
func _plano_atracar(p0l: Vector2, ry0: float, A0l: Vector2, Bl: Vector2, ryB: float) -> Array:
	# a conta é no meio do navio (o leme fica na popa: planejando pelo leme, a proa varria 11 m à frente da curva)
	var lem: float = float(jogo.P.dados.veiculos.navio.get("leme", 0.0))
	var fB := Vector2(sin(ryB), cos(ryB))
	var p0: Vector2 = p0l - Vector2(sin(ry0), cos(ry0)) * lem
	var B: Vector2 = Bl - fB * lem
	var n0 := _casco_meio(p0, ry0)
	var melhor: Array = []
	for reta in [_ATR_RETA, 12.0, 4.0]: # a reta final mais longa fica mais bonita; sem espaço, mais curta
		melhor = _dubins(p0, ry0, B, ryB, n0, reta)
		if not melhor.is_empty():
			break
	if melhor.is_empty():
		return []
	for e in melhor: # de volta para o leme (o que o jogo move)
		e[0] = (e[0] as Vector2) + Vector2(sin(float(e[1])), cos(float(e[1]))) * lem
	_rota_medir(melhor, p0l)
	return melhor

# pontos do casco fora da água funda / no cais / em outro navio, com o navio dado pelo meio (pc) e o rumo r
func _casco_meio(pc: Vector2, r: float) -> int:
	var lem: float = float(jogo.P.dados.veiculos.navio.get("leme", 0.0))
	return _navio_em_terra(pc.x + sin(r) * lem, pc.y + cos(r) * lem, r)

# soma o caminho em cada ponto ([pos, ry, sentido, s]); devolve o comprimento
func _rota_medir(rota: Array, p0: Vector2) -> float:
	var s := 0.0
	var ant: Vector2 = p0 if p0 != Vector2.ZERO else (rota[0][0] as Vector2)
	for e in rota:
		s += (e[0] as Vector2).distance_to(ant)
		ant = e[0]
		if e.size() < 4:
			e.append(s)
		else:
			e[3] = s
	return s

# caminho de proa mais curto (curva, reta, curva; raio _ATR_RAIO) de (p0, ry0) até (p1, ry1), em pontos de _ATR_PASSO m,
# com o casco livre; [] se nenhum dos quatro passa. Termina com reta_fim m de reta no rumo final (entra alinhado).
func _dubins(p0: Vector2, ry0: float, p1: Vector2, ry1: float, n0: int, reta_fim := 5.0) -> Array:
	var R := _ATR_RAIO
	var f0 := Vector2(sin(ry0), cos(ry0))
	var f1 := Vector2(sin(ry1), cos(ry1))
	var q1: Vector2 = p1 - f1 * reta_fim
	var melhor: Array = []
	var melhor_s := INF
	for d1 in [1.0, -1.0]:
		for d2 in [1.0, -1.0]:
			var c1: Vector2 = p0 + Vector2(-f0.y, f0.x) * R * d1
			var c2: Vector2 = q1 + Vector2(-f1.y, f1.x) * R * d2
			var V: Vector2 = c2 - c1
			var D := V.length()
			var t: Vector2
			if d1 == d2:
				if D < 0.01:
					continue
				t = V / D
			else:
				if D < 2.0 * R:
					continue
				var be := atan2(V.y, V.x) + asin(2.0 * d1 * R / D)
				t = Vector2(cos(be), sin(be))
			var T1: Vector2 = c1 - Vector2(-t.y, t.x) * d1 * R
			var T2: Vector2 = c2 - Vector2(-t.y, t.x) * d2 * R
			if (T2 - T1).dot(t) < -0.01:
				continue
			var a1 := fposmod(d1 * ((T1 - c1).angle() - (p0 - c1).angle()), TAU)
			var a2 := fposmod(d2 * ((q1 - c2).angle() - (T2 - c2).angle()), TAU)
			if a1 > TAU - 0.002:
				a1 = 0.0
			if a2 > TAU - 0.002:
				a2 = 0.0
			var comp := R * (a1 + a2) + T1.distance_to(T2) + reta_fim
			if comp >= melhor_s:
				continue
			var pts: Array = []
			_arco(pts, c1, p0, a1, d1)
			_reta(pts, T1, T2)
			_arco(pts, c2, T2, a2, d2)
			_reta(pts, q1, p1)
			var ok := true
			var i := 0
			for e in pts:
				i += 1
				if i % 4 != 0:
					continue
				if _casco_meio(e[0], float(e[1])) > (n0 if float(e[3]) < 6.0 else 0):
					ok = false
					break
			if ok:
				melhor_s = comp
				melhor = pts
	return melhor

func _arco(pts: Array, c: Vector2, de: Vector2, ang: float, d: float) -> void:
	var R := _ATR_RAIO
	var n := int(ceil(ang * R / _ATR_PASSO))
	var a0 := (de - c).angle()
	var s0: float = float(pts[-1][3]) if not pts.is_empty() else 0.0
	for i in range(1, n + 1):
		var a := a0 + d * ang * float(i) / float(n)
		var q: Vector2 = c + Vector2(cos(a), sin(a)) * R
		var dir := Vector2(-sin(a), cos(a)) * d
		pts.append([q, atan2(dir.x, dir.y), 1, s0 + ang * R * float(i) / float(n)])

func _reta(pts: Array, de: Vector2, ate: Vector2) -> void:
	var L := de.distance_to(ate)
	if L < 0.001:
		return
	var dir := (ate - de) / L
	var r := atan2(dir.x, dir.y)
	var n := int(ceil(L / _ATR_PASSO))
	var s0: float = float(pts[-1][3]) if not pts.is_empty() else 0.0
	for i in range(1, n + 1):
		pts.append([de.lerp(ate, float(i) / float(n)), r, 1, s0 + L * float(i) / float(n)])

# segue o caminho: acelera 0,8 m/s², freia até parar onde troca de proa para ré e no fim; de ré e encostando, devagar
func _atracar_manobra(dt: float, a: Dictionary) -> void:
	var rota: Array = a.rota
	a.t = float(a.get("t", 0.0)) + dt
	var k: int = int(a.k)
	var s: float = float(a.s)
	var total: float = float(rota[-1][3])
	var sentido: int = int(rota[k][2])
	var para := total # onde precisa estar parado: a próxima troca de sentido ou o fim
	for j in range(k, rota.size()):
		if int(rota[j][2]) != sentido:
			para = float(rota[j - 1][3]) if j > 0 else s
			break
	var vmax: float = float(a.get("vel", 2.6)) if sentido == 1 else _ATR_RE
	var quer: float = minf(vmax, maxf(0.3, sqrt(2.0 * 0.6 * maxf(0.0, para - s))))
	var v: float = absf(float(a.get("v", 0.0)))
	v += clampf(quer - v, -1.2 * dt, 0.8 * dt)
	s = minf(para, s + v * dt)
	if para - s < 0.005:
		s = para
		v = 0.0
	while k < rota.size() - 1 and float(rota[k][3]) <= s: # parado na troca: passa para o primeiro ponto de ré
		k += 1
	a.k = k
	a.s = s
	a.v = v
	var e: Array = rota[k]
	var p: Vector2 = e[0]
	var r: float = float(e[1])
	if k > 0 and float(e[3]) > s:
		var e0: Array = rota[k - 1]
		var w: float = clampf((s - float(e0[3])) / maxf(0.0001, float(e[3]) - float(e0[3])), 0.0, 1.0)
		p = (e0[0] as Vector2).lerp(p, w)
		r = lerp_angle(float(e0[1]), r, w)
	vx = (p.x - x) / maxf(dt, 0.001)
	vz = (p.y - z) / maxf(dt, 0.001)
	x = p.x
	z = p.y
	ry = r
	y = float(T.agua.nivel)
	vy = 0.0
	chao = true
	veiculo.v = v * (-1.0 if sentido == -1 else 1.0)
	giro = 0.0
	anim = ""
	if s >= total - 0.005 or float(a.t) > 90.0:
		var fim: Vector2 = a.pts[1]
		x = fim.x
		z = fim.y
		ry = float(a.ry)
		vx = 0.0
		vz = 0.0
		veiculo.v = 0.0
		veiculo.erase("auto")
		if jogo.transporte:
			jogo.transporte.atracou()

# o deslize de antes (sem caminho de navio livre até a vaga)
func _atracar_deslize(dt: float) -> void:
	var a: Dictionary = veiculo.auto
	var pts: Array = a.pts
	var i: int = int(a.i)
	a.t = float(a.get("t", 0.0)) + dt
	var p := Vector2(x, z)
	var alvo: Vector2 = pts[i]
	var d := p.distance_to(alvo)
	var resto: float = d + ((pts[1] as Vector2).distance_to(pts[0]) if i == 0 else 0.0)
	var vel: float = float(a.get("vel", 2.6))
	# acelera 0,8 m/s² e freia chegando (no fim da segunda perna encosta quase parado)
	var quer: float = minf(vel, maxf(0.35, sqrt(2.0 * 0.6 * resto)))
	var v: float = float(a.get("v", 0.0))
	v += clampf(quer - v, -1.2 * dt, 0.8 * dt)
	a.v = v
	var passo := minf(d, v * dt)
	if d > 0.0005:
		p += (alvo - p) / d * passo
	# o giro: termina o rumo do lugar até o fim da primeira perna (na segunda só acerta o resto)
	var falta: float = angle_difference(ry, float(a.ry))
	var tempo_giro: float = (d / maxf(v, 0.3)) if i == 0 else 0.6
	var giro_max: float = clampf(absf(falta) / maxf(tempo_giro, 0.4), 0.08, 0.6)
	ry += clampf(falta, -giro_max * dt, giro_max * dt)
	var ry0 := ry
	vx = (p.x - x) / maxf(dt, 0.001)
	vz = (p.y - z) / maxf(dt, 0.001)
	x = p.x
	z = p.y
	y = float(T.agua.nivel)
	vy = 0.0
	chao = true
	veiculo.v = v
	giro = 0.0
	anim = ""
	if d <= 0.02:
		if i == 0:
			a.i = 1
		elif absf(angle_difference(ry0, float(a.ry))) < 0.01 or float(a.t) > 30.0:
			x = alvo.x
			z = alvo.y
			ry = float(a.ry)
			vx = 0.0
			vz = 0.0
			veiculo.v = 0.0
			veiculo.erase("auto")
			if jogo.transporte:
				jogo.transporte.atracou()

# quantos pontos do casco do navio estão fora da água funda (0 = todo na água). (x, z) é o leme, V.navio.leme m atrás
# do meio; a proa fica ~11 m à frente dele e antes só o leme era conferido, então a proa entrava na terra
const _NAV_PONTOS := [[0.0, 6.0, 0.35], [0.0, 3.5, 0.35], [1.4, 0.0, 0.3], [-1.4, 0.0, 0.3], [1.2, -3.5, 0.3], [-1.2, -3.5, 0.3], [0.0, -6.0, 0.3]]
func _navio_em_terra(px: float, pz: float, r: float) -> int:
	var leme: float = float(jogo.P.dados.veiculos.navio.get("leme", 0.0))
	var fx := sin(r)
	var fz := cos(r)
	var cx := px - fx * leme
	var cz := pz - fz * leme
	var n := 0
	for p in _NAV_PONTOS:
		var qx: float = cx + fx * float(p[1]) + fz * float(p[0])
		var qz: float = cz + fz * float(p[1]) - fx * float(p[0])
		var L: Dictionary = T.no_lago(qx, qz)
		if L.is_empty() or float(L.fundo) < float(p[2]):
			n += 1
	# o cais de madeira também é parede (André 2026-11-28: o mercante passava por dentro do cais): o casco inteiro, de
	# 1,5 em 1,5 m, com os lados
	for p in _NAV_CASCO:
		var qx: float = cx + fx * float(p[1]) + fz * float(p[0])
		var qz: float = cz + fz * float(p[1]) - fx * float(p[0])
		if T.na_cais(qx, qz):
			n += 1
	return n + _navio_em_navio(cx, cz, r)

# navio bate em navio (André 2026-12-16: "os navios deveriam se colidir"): pontos do meu casco dentro do casco de outro
# navio (e os dele dentro do meu). = shared/transporte.js cascoEmNavios (o modo leve usa a mesma conta no servidor)
const _NAV_BOCA := [[-6.3, 0.95], [-5.0, 1.22], [-4.0, 1.4], [-2.0, 1.58], [0.0, 1.62], [2.0, 1.54], [4.0, 1.2], [5.0, 0.9], [5.8, 0.5]]
static func _boca_navio(lz: float) -> float:
	if lz < -6.3 or lz > 5.8:
		return -1.0
	for i in range(1, _NAV_BOCA.size()):
		if lz <= float(_NAV_BOCA[i][0]):
			var a: Array = _NAV_BOCA[i - 1]
			var b: Array = _NAV_BOCA[i]
			return lerpf(float(a[1]), float(b[1]), (lz - float(a[0])) / (float(b[0]) - float(a[0])))
	return -1.0
static func _dentro_navio(ox: float, oz: float, ory: float, x: float, z: float) -> bool:
	var dx := x - ox
	var dz := z - oz
	if dx * dx + dz * dz > 49.0:
		return false
	var s := sin(ory)
	var c := cos(ory)
	var w := _boca_navio(dx * s + dz * c)
	return w >= 0.0 and absf(dx * c - dz * s) <= w + 0.15
func _navio_em_navio(cx: float, cz: float, r: float) -> int:
	if jogo == null or jogo.transporte == null:
		return 0
	var n := 0
	var fx := sin(r)
	var fz := cos(r)
	for k in jogo.transporte.veic:
		var o: Dictionary = jogo.transporte.veic[k]
		if str(o.get("tipo", "")) != "n" or o.get("eu", false) or not o.has("x"):
			continue
		var ox: float = o.x
		var oz: float = o.z
		if absf(ox - cx) > 14.0 or absf(oz - cz) > 14.0:
			continue
		var ory: float = o.ry
		var sx := sin(ory)
		var sz := cos(ory)
		for p in _NAV_CASCO:
			if _dentro_navio(ox, oz, ory, cx + fx * float(p[1]) + fz * float(p[0]), cz + fz * float(p[1]) - fx * float(p[0])):
				n += 1
			if _dentro_navio(cx, cz, r, ox + sx * float(p[1]) + sz * float(p[0]), oz + sz * float(p[1]) - sx * float(p[0])):
				n += 1
	return n
const _NAV_CASCO := [[0.0, 6.3], [0.0, 4.8], [0.0, 3.3], [0.0, 1.8], [0.0, 0.3], [0.0, -1.2], [0.0, -2.7], [0.0, -4.2], [0.0, -5.7],
	[0.9, 5.0], [-0.9, 5.0], [1.4, 3.0], [-1.4, 3.0], [1.6, 1.0], [-1.6, 1.0], [1.6, -1.0], [-1.6, -1.0], [1.5, -3.0], [-1.5, -3.0], [1.2, -5.0], [-1.2, -5.0], [0.9, -6.2], [-0.9, -6.2]]

# Volante dos veículos (André 2026-11-15: "dando 360 com barco/carrinho o controle buga, muda a direção"). O joystick
# aponta para onde ir e o veículo vira pelo lado mais curto. Na volta inteira o alvo passa por trás do veículo
# (perto de 180°): ali o lado mais curto trocava de um quadro para o outro e o barco virava para o outro lado.
# Agora, já virando para um lado, ele continua para esse lado enquanto o alvo estiver lá atrás (mais de VOLANTE_TRAS
# do outro lado); só troca quando o joystick aponta claramente para o outro lado, na frente.
const VOLANTE_TRAS := 2.5 # rad (~143°)
var _lado_giro := 0.0 # +1 / -1: lado para onde o veículo está virando; 0 = livre (joystick solto ou alinhado)
func _volante(alvo: float) -> float:
	var r := volante(ad(alvo, ry), _lado_giro)
	if absf(r) > 0.05:
		_lado_giro = signf(r)
	return r

# dif = ângulo do alvo menos o rumo (-PI..PI); lado = para onde já vinha virando. Devolve quanto falta virar,
# podendo passar de PI (continua a volta pelo mesmo lado).
static func volante(dif: float, lado: float) -> float:
	if lado != 0.0 and signf(dif) != lado and absf(dif) > VOLANTE_TRAS:
		return dif + lado * TAU
	return dif
