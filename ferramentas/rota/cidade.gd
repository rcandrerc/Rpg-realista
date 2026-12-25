extends SceneTree
# "Ir" dentro da cidade do clã (André 2026-12-25: "toda vez que eu tento usar o autopath dentro da minha cidade, trava
# tudo"; "não adianta decorar" o lugar dos prédios). Cidades montadas pelo servidor (dadosBase) entram no mundo pelo
# caminho de verdade do app (base_cla.gd: sólidos e a linha da base na rede) e o herói anda (andar.gd) de cada porta para
# outras, a pé e montado, de fora para dentro e de dentro para fora; um prédio aparece no meio do caminho com o herói
# andando; gente parada fecha a rua; o carrinho vai de porta a porta e entra e sai da cidade.
# Uso (na pasta godot-prototipo): node ../ferramentas/rota/cidades.mjs /tmp/cidades.json 6
#   CIDADES=/tmp/cidades.json godot --headless --path . -s ../ferramentas/rota/cidade.gd -- [lento=N finge celular N vezes mais lento]

class Principal extends Node:
	var mundo
	var terreno
	var mov
	var heroi
	var nevoa = null
	var hud
	var conversa = null
	var trabalho = null
	var construcao = null
	var rota = null
	var h = {"morto": 0.0}
	var acao = {}
	var montaria = null
	var base_cla = null
	var arvores_mata = {}
	var P = {"dados": {}, "prog": {}}

class Hud extends Node:
	var mover := Vector2.ZERO
	var ultimo := ""
	func aviso(t) -> void:
		ultimo = str(t)

class Transporte extends Node:
	func tem_combustivel() -> bool:
		return true
	func gastou(_d) -> void:
		pass
	func perto_de_navio(_a = null, _b = null, _c = null):
		return null

class Jogo extends Node:
	var P = {"dados": {"veiculos": {}}, "prog": {}} # números do carrinho: habilidades.json, abaixo
	var transporte
	var hud

var m
var R
var BC
var pior_ms := 0.0
var soma_ms := 0.0
var n_ms := 0
var pior_q := 0.0
var falhas := 0
var rastro := false
var carrinho := false # a viagem é de carrinho
var n := 0
var puladas := 0

func _livre_perto(p: Vector2, folga := 0.45) -> Vector2: # chão livre mais perto de p (de onde o herói sai)
	for r in range(0, 12):
		for g in range(0, 360, 20):
			var q := p + Vector2.from_angle(deg_to_rad(g)) * r * 0.5
			if R._livre_fixo(q, folga):
				return q
	return p

func ir(de: Vector2, alvo: Vector2, lobo: bool, no_meio := Callable()) -> String:
	m.mov.por_em(Vector3(de.x, m.terreno.altura(de.x, de.y), de.y))
	m.mov.montado = {"andar": 3.0, "trote": 6.0, "correr": 9.0} if lobo else {}
	m.montaria = m.heroi if lobo else null
	m.mov.veiculo = {"k": "carrinho", "v": 0.0} if carrinho else {}
	m.mov.vx = 0.0
	m.mov.vz = 0.0
	m.heroi.position = m.mov.posicao()
	var t0 := Time.get_ticks_usec()
	var r: PackedVector2Array = R.planejar(alvo)
	if R.comprimento(r) > 700.0:
		return "chegou não: %d m pela estrada, pulei" % R.comprimento(r)
	var ms := (Time.get_ticks_usec() - t0) / 1000.0
	pior_ms = maxf(pior_ms, ms)
	soma_ms += ms
	n_ms += 1
	R.ir(r, "", R.OLHA, false)
	var t := 0.0
	var dt := 1.0 / 30.0
	var andou := 0.0
	var volta_t := 0.0
	var ant := de
	while t < 400.0:
		var tq := Time.get_ticks_usec()
		R._process_parte(dt)
		var d: Vector3 = R.direcao_auto()
		var us := Time.get_ticks_usec() - tq
		if us > 8000 and OS.has_environment("LENTOS"):
			print("quadro de %.1f ms em t=%.1f pend=%d ver %d/%d espera=%s olha=%d" % [us / 1000.0, t, R._pend.size(), R._cid_ver, R.cid.ver, R._cid_espera, R.cid._olha])
		pior_q = maxf(pior_q, us / 1000.0)
		m.mov.passo(dt, d.x, d.z, false, true)
		m.heroi.position = m.mov.posicao()
		var p := Vector2(m.mov.x, m.mov.z)
		andou += p.distance_to(ant)
		ant = p
		if no_meio.is_valid() and t > 2.0:
			no_meio.call()
			no_meio = Callable()
		if rastro and fmod(t, 1.0) < dt:
			print("   t%.0f (%.1f, %.1f) i=%d/%d alvo da vez %s pend=%d cid %d/%d bloq=%d %s" % [t, p.x, p.y, R.i, R.caminho.size(), R.caminho[mini(R.i, R.caminho.size() - 1)] if R.ativo else "-", R._pend.size(), R._cid_ver, R.cid.ver if R.cid else 0, R._bloq.size(), m.hud.ultimo])
		var ali: bool = p.distance_to(alvo) < (4.5 if carrinho else 2.6) # o carrinho para na frente da porta
		if ali and R.ativo and carrinho: # tem que parar sozinho: no celular do Google ele rodou 2 min em volta do destino (25/12)
			volta_t += dt
			if volta_t > 20.0:
				return "DANDO VOLTAS no destino, em (%.1f, %.1f) a %.1f m" % [p.x, p.y, p.distance_to(alvo)]
		elif ali:
			return "chegou %.0f s, %.0f m (reto %.0f)" % [t, andou, de.distance_to(alvo)]
		if not R.ativo:
			if m.hud.ultimo == "Chegou" and m.terreno.altura(alvo.x, alvo.y) > m.terreno.chao_relevo(alvo.x, alvo.y) + 0.45 and p.distance_to(alvo) < 5.5:
				return "chegou do lado (%.1f m: o lugar é maciço)" % p.distance_to(alvo)
			return "PAROU (%s) em (%.1f, %.1f) a %.1f m, y+%.1f esc=%s" % [m.hud.ultimo, p.x, p.y, p.distance_to(alvo), m.mov.y - m.terreno.chao_relevo(p.x, p.y), m.mov.esc != null]
		t += dt
	return "DEMOROU em (%.1f, %.1f) a %.1f m esc=%s" % [ant.x, ant.y, ant.distance_to(alvo), m.mov.esc != null]

func _por(B: Dictionary) -> void:
	BC.bases = [B]
	BC._chao_das_bases()
	BC._por_solidos()
	# cidade de verdade (cidades-da-copia.mjs): as paredes e os móveis que o dono pôs (no jogo, construcao.gd)
	for o in B.get("piso", []):
		if o.has("cel"):
			o.rampa = m.terreno.rampas_telhado(o.cel, 2.0 * float(o.g), float(m.P.dados.casa.telhaSobe))
		o.da_base = true # sai com a cidade, no fim
		m.terreno.solidos.append(o)
	if B.has("piso"):
		m.terreno.solidos_mudaram()
	m.mov.extras = B.get("circ", [])
	m.mov.refazer_tampos()
	BC._rede_rota()

func _conta(res: String, nome: String) -> void:
	n += 1
	if res.begins_with("chegou não"):
		puladas += 1
		if OS.has_environment("TUDO"):
			print("PULOU ", nome, ": ", res)
	if not res.begins_with("chegou"):
		falhas += 1
		print("FALHOU ", nome, ": ", res)
	elif OS.has_environment("TUDO") and not res.begins_with("chegou não"):
		print("ok ", nome, ": ", res)

# lê a cidade toda de uma vez e mede; depois tira e põe um prédio e mede a releitura
func _medir(B: Dictionary) -> void:
	m.heroi.position = Vector3(float(B.x), 0, float(B.z))
	R.cid = null
	var t0 := Time.get_ticks_usec()
	R._cid_perto()
	var t1 := Time.get_ticks_usec()
	var pior := 0
	var tv := Time.get_ticks_usec()
	R.cid.passo(0)
	print("  comparar: %.1f ms, %d coisas" % [(Time.get_ticks_usec() - tv) / 1000.0, R.cid._fila.size()])
	tv = Time.get_ticks_usec()
	R.cid._terreno(3, 3)
	R.cid._terreno(20, 20)
	print("  2 ladrilhos: %d us; ladrilhos %d" % [Time.get_ticks_usec() - tv, R.cid._n * R.cid._n / 16])
	var quadros := 0
	while true:
		var a := Time.get_ticks_usec()
		var fim: bool = R.cid.passo(a + R.CID_QUADRO)
		pior = maxi(pior, Time.get_ticks_usec() - a)
		quadros += 1
		if fim:
			break
	var t2 := Time.get_ticks_usec()
	var s: Dictionary = m.terreno.solidos.pop_back()
	m.terreno.solidos_mudaram()
	m.terreno.solidos_em(0, 0) # a grade do terreno (o jogo já refaz)
	var t3 := Time.get_ticks_usec()
	print("  grade do terreno refeita: %.1f ms" % ((t3 - t2) / 1000.0))
	R.cid.passo(1 << 62)
	var t4 := Time.get_ticks_usec()
	m.terreno.solidos.append(s)
	m.terreno.solidos_mudaram()
	print("LEITURA %s: escolher %.1f ms, ler tudo %.1f ms em %d quadros (pior %.1f ms), reler 1 parede %.1f ms" % [B.k, (t1 - t0) / 1000.0, (t2 - t1) / 1000.0, quadros, pior / 1000.0, (t4 - t3) / 1000.0])

# prédio de 8 x 8 m no chão, como um da cidade
func _predio(c: Vector2) -> void:
	var y := float(m.terreno.chao_relevo(c.x, c.y))
	m.terreno.solidos.append({"casa": true, "x": c.x, "z": c.y, "R": 4.3, "cos": 1.0, "sen": 0.0, "hw": 3.0, "hd": 3.0, "y1": y + 4.0, "sobe": 0.0, "base": y - 0.5, "do_teste": true})
	m.terreno.solidos_mudaram()

func _sem_predio() -> void:
	m.terreno.solidos.assign(m.terreno.solidos.filter(func(s): return not s.has("do_teste")))
	m.terreno.solidos_mudaram()

# o ponto da rota uns `d` m à frente do herói
func _a_frente(d: float) -> Vector2:
	var p := Vector2(m.mov.x, m.mov.z)
	for k in range(R.i, R.caminho.size()):
		if R.caminho[k].distance_to(p) > d:
			return R.caminho[k]
	return p

# o carrinho parou, mas a leitura diz que ele não cabe até lá: não tem como
func _sem_vao(res: String, alvo: Vector2) -> String:
	if res.begins_with("chegou"):
		return res
	return res if R.cid.caminho(Vector2(m.mov.x, m.mov.z), alvo).chega else "chegou não: o carrinho não cabe até lá"

func _init() -> void:
	m = Principal.new()
	m.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	m.P.dados = JSON.parse_string(FileAccess.get_file_as_string("res://dados/habilidades.json"))
	m.terreno = load("res://terreno.gd").new(m.mundo)
	m.mov = load("res://andar.gd").new(m.terreno, m.mundo)
	m.heroi = Node3D.new()
	m.hud = Hud.new()
	var J := Jogo.new()
	J.transporte = Transporte.new()
	J.hud = m.hud
	m.mov.jogo = J
	J.P.dados.veiculos = m.P.dados.veiculos
	R = load("res://rota.gd").new(m)
	m.rota = R
	R._montar()
	R._zonas_tarefa = -2
	BC = load("res://base_cla.gd").new(m)
	m.base_cla = BC
	for a in OS.get_cmdline_user_args():
		if a.begins_with("lento="):
			R.lento = float(a.substr(6))
	var arq := OS.get_environment("CIDADES")
	var lista: Array = JSON.parse_string(FileAccess.get_file_as_string(arq))
	for B in lista:
		_por(B)
		var c := Vector2(float(B.x), float(B.z))
		# cada árvore dentro da cidade sai (base_cla _tirar_arvores / main tirar_enfeite_das_cidades)
		for k in m.mov.mata:
			m.mov.mata[k] = m.mov.mata[k].filter(func(o): return Vector2(float(o.x), float(o.z)).distance_to(c) > float(B.cid.raio) + 2.0)
		_medir(B)
		if OS.has_environment("DEDE"): # DEDE="x z x z lobo": uma viagem só, com rastro
			var q := OS.get_environment("DEDE").split_floats(" ")
			rastro = true
			print(ir(Vector2(q[0], q[1]), Vector2(q[2], q[3]), q[4] > 0.0))
			quit()
			return
		var predios: Array = []
		var D: Dictionary = m.P.dados.cidade.dentro
		for pr in B.cid.pr:
			var T: Dictionary = m.P.dados.cidade.predios.get(str(pr[0]), {})
			var ry := float(pr[3]) * PI / 2.0
			var fr := 5.0 # 2 m à frente da porta (+z do modelo)
			for so in B.pecas:
				if str(so.m) == str(T.get("m", "")) and Vector2(float(so.x), float(so.z)).distance_to(Vector2(float(pr[1]), float(pr[2]))) < 0.1:
					var pd = D.get(str(so.m), {})
					var cx = pd.get("caixa", null)
					if cx is Array:
						fr = float(cx[1]) + float(cx[3]) + 2.0
					elif pd.has("meio"):
						fr = float(pd.meio[1]) + 2.0
			predios.append([str(pr[0]), Vector2(float(pr[1]), float(pr[2])) + Vector2(sin(ry), cos(ry)) * fr, Vector2(float(pr[1]), float(pr[2]))])
		for a in predios.size():
			for salto in [5, 11]:
				var b: int = (a + salto) % predios.size()
				for dentro in [false, true]: # até a porta e até o meio do prédio (tocar no ícone dele)
					var de := _livre_perto(predios[a][1])
					var alvo: Vector2 = predios[b][2 if dentro else 1]
					_conta(ir(de, alvo, a % 2 == 1), "%s %s -> %s%s (%s para %s)" % [B.k, predios[a][0], predios[b][0], " (meio)" if dentro else "", de, alvo])
		var N := predios.size()
		# de fora para dentro, de dentro para fora e atravessando
		var fora: Array = []
		for g in range(0, 360, 60):
			var q: Vector2 = R.astar.get_point_position(R.astar.get_closest_point(c + Vector2.from_angle(deg_to_rad(g)) * (float(B.cid.raio) + 60.0)))
			var d := q.distance_to(c)
			if R._livre_fixo(q, 0.45) and d > float(B.cid.raio) + 10.0 and d < 250.0 and not fora.has(q):
				fora.append(q) # em cima de uma estrada por perto
		for k in fora.size():
			var pr: Array = predios[(k * 5 + 2) % N]
			_conta(ir(fora[k], pr[1], k % 2 == 1), "%s de fora %s -> %s %s" % [B.k, fora[k], pr[0], pr[1]])
			_conta(ir(_livre_perto(pr[1]), fora[k], k % 2 == 0), "%s %s %s -> fora %s" % [B.k, pr[0], pr[1], fora[k]])
		# um prédio aparece na frente, com o herói andando; depois some e a viagem de volta é livre
		for k in 6:
			var a: Array = predios[(k * 3) % N]
			var b: Array = predios[(k * 3 + 7) % N]
			var de := _livre_perto(a[1])
			var res := ir(de, b[1], k % 2 == 1, func():
				var q := _a_frente(9.0)
				if q.distance_to(b[1]) > 7.0 and q.distance_to(Vector2(m.mov.x, m.mov.z)) > 6.0:
					_predio(q))
			# o prédio pode ter fechado a única passagem: aí não tem como
			var tapado: bool = not res.begins_with("chegou") and not R.cid.caminho(Vector2(m.mov.x, m.mov.z), b[1]).chega
			_conta("chegou não: ficou sem passagem" if tapado else res, "%s prédio novo no meio, %s -> %s" % [B.k, a[0], b[0]])
			_sem_predio()
		# gente parada no caminho
		for k in 6:
			var a: Array = predios[(k * 4 + 1) % N]
			var b: Array = predios[(k * 4 + 10) % N]
			var res := ir(_livre_perto(a[1]), b[1], false, func():
				var q := _a_frente(4.0)
				var f: Vector2 = (q - Vector2(m.mov.x, m.mov.z)).normalized()
				var l: Array = []
				for u in [-0.6, 0.0, 0.6]:
					var w: Vector2 = q + Vector2(-f.y, f.x) * u
					l.append(Vector3(w.x, m.mov.y, w.y))
				m.mov.outros.assign(l))
			var preso: bool = not res.begins_with("chegou") and not R.cid.caminho(Vector2(m.mov.x, m.mov.z), b[1], R._parados(Vector2(m.mov.x, m.mov.z), b[1])).chega
			_conta("chegou não: a gente fechou a única passagem" if preso else res, "%s gente parada, %s -> %s" % [B.k, a[0], b[0]])
			m.mov.outros.clear()
		# de carrinho: de porta a porta, saindo e entrando
		carrinho = true
		for k in N * 2: # muitos pares: rodar em volta do destino só acontecia em 1 de cada 140 viagens
			var a: Array = predios[k % N]
			var b: Array = predios[(k + (8 if k < N else 15)) % N]
			var de := _livre_perto(a[1], 1.3)
			_conta(_sem_vao(ir(de, b[1], false), b[1]), "%s carrinho, %s -> %s (%s para %s)" % [B.k, a[0], b[0], de, b[1]])
		for k in fora.size():
			var pr: Array = predios[(k * 7 + 3) % N]
			_conta(_sem_vao(ir(fora[k], pr[1], false), pr[1]), "%s carrinho de fora %s -> %s %s" % [B.k, fora[k], pr[0], pr[1]])
			_conta(ir(_livre_perto(pr[1], 1.3), fora[k], false), "%s carrinho %s %s -> fora %s" % [B.k, pr[0], pr[1], fora[k]])
		carrinho = false
		m.terreno.solidos.assign(m.terreno.solidos.filter(func(s): return not s.has("da_base")))
	print("PULADAS (sem passagem ou longe pela estrada): %d" % puladas)
	print("VIAGENS %d FALHAS: %d | planejar média %.1f ms pior %.1f ms | pior quadro %.1f ms" % [n, falhas, soma_ms / n_ms, pior_ms, pior_q])
	quit(1 if falhas > 0 else 0)
