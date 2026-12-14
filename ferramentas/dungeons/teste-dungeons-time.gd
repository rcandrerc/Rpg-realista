extends SceneTree
# As 6 dungeons no APP DE VERDADE, com o time (André 2026-12-14: "testei todas, nenhuma deu certo"; chão com obstáculo
# invisível, atravessou a parede, recrutas embaixo da terra). Ligado no servidor-time.mjs (a posição lá dentro passa
# pela conta de verdade do servidor). Para cada dungeon: usa o passe, confere herói e recrutas no chão do salão 1,
# anda com o JOYSTICK (o movimento de verdade do app, andar.gd) pelo caminho principal até o chefe, sala por sala,
# conta onde o herói empaca e quando o servidor o puxa de volta, abre o baú e sai pelo botão Sair. Sai com 1 se falhou.
# Uso:
#   ROBO_TESTE=x DADOS=/tmp/dados PORT=2567 node ferramentas/dungeons/servidor-time.mjs &
#   RPG_SESSAO=<POST /conta/robo {teste:x}> RPG_SERVIDOR=http://localhost:2567 DG=montanha,rio xvfb-run -a godot \
#     --path godot-prototipo --rendering-driver opengl3 --render-thread safe -s ../ferramentas/dungeons/teste-dungeons-time.gd
var m
var T
var D: Dictionary
var falhas := 0
var resumo: Array = []

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		printerr("FALHOU ", msg)

func esperar(n: int) -> void:
	for i in n:
		await process_frame

func esperar_ate(f: Callable, seg: float) -> bool:
	var t0 := Time.get_ticks_msec()
	while Time.get_ticks_msec() - t0 < seg * 1000.0:
		if f.call():
			return true
		await process_frame
	return f.call()

func botao(acao: String) -> bool:
	for b in m.hud.botoes:
		if b.acao == acao:
			return not b.oculto
	return false

# chão do app no ponto (vazio = rocha)
func chao(x: float, z: float) -> Dictionary:
	return T.no_dungeon(x, z)

# recrutas e quem mais está na caixa da dungeon: no chão do app (nem embaixo da terra nem no ar)
func time_no_chao(onde: String) -> void:
	var r: Rect2 = D.caixa
	var n := 0
	var ruins: Array = []
	for id in m.online.outros:
		var o: Dictionary = m.online.outros[id]
		if not is_instance_valid(o.no) or not o.no.visible:
			continue
		var p: Vector3 = o.no.position
		if not r.has_point(Vector2(p.x, p.z)):
			continue
		n += 1
		var c := chao(p.x, p.z)
		if c.is_empty() or absf(p.y - float(c.y)) > 0.6:
			ruins.append("%s y %.1f chão %s" % [str(o.get("nome", id)), p.y, ("rocha" if c.is_empty() else "%.1f" % float(c.y))])
	ok(n >= 2, "%s %s: os 2 recrutas aparecem na dungeon (%d)" % [D.id, onde, n])
	ok(ruins.is_empty(), "%s %s: time no chão %s" % [D.id, onde, ruins])

# caminho do app pela grade (BFS nas células, degrau <= 0,6 m), de a até b
func rota(a: Vector3, b: Vector3) -> Array:
	var ps: float = D.passo
	var nx: int = D.nx
	var nz: int = D.nz
	var ci := func(x: float) -> int: return int(round((x - float(D.x0)) / ps))
	var cj := func(z: float) -> int: return int(round((z - float(D.z0)) / ps))
	var ia: int = ci.call(a.x) + cj.call(a.z) * nx
	var ib: int = ci.call(b.x) + cj.call(b.z) * nx
	var pai := {ia: -1}
	var fila := [ia]
	var h := 0
	while h < fila.size() and not pai.has(ib):
		var u: int = fila[h]
		h += 1
		var i := u % nx
		var k := u / nx
		var cu := chao(float(D.x0) + i * ps, float(D.z0) + k * ps)
		for dd in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
			var i2: int = i + dd.x
			var k2: int = k + dd.y
			if i2 < 0 or k2 < 0 or i2 >= nx or k2 >= nz:
				continue
			var v := i2 + k2 * nx
			if pai.has(v):
				continue
			var cv := chao(float(D.x0) + i2 * ps, float(D.z0) + k2 * ps)
			if cv.is_empty() or float(cv.teto) < 2.0:
				continue
			# longe da parede (1 m): o corpo do herói não raspa
			var folga := true
			for o in [Vector2(1, 0), Vector2(-1, 0), Vector2(0, 1), Vector2(0, -1)]:
				if chao(float(D.x0) + i2 * ps + o.x, float(D.z0) + k2 * ps + o.y).is_empty():
					folga = false
			if not folga and v != ib:
				continue
			if not cu.is_empty() and absf(float(cv.y) - float(cu.y)) > 0.6:
				continue
			pai[v] = u
			fila.append(v)
	if not pai.has(ib):
		return []
	var l: Array = []
	var u: int = ib
	while u != -1:
		l.push_front(Vector2(float(D.x0) + (u % nx) * ps, float(D.z0) + (u / nx) * ps))
		u = pai[u]
	return l

var puxoes := 0
var empacou := 0
var pos_ant := Vector3.ZERO

# anda com o joystick até b pelo caminho da grade; conta empacadas (3 s sem sair do lugar) e puxões (o herói pula > 2 m)
func andar_ate(b: Vector3, nome: String) -> bool:
	var l := rota(m.heroi.position, b)
	if l.is_empty():
		ok(false, "%s: sem caminho na grade do app até %s" % [D.id, nome])
		return false
	var i := 0
	var t_parado := Time.get_ticks_msec()
	var p_parado: Vector3 = m.heroi.position
	pos_ant = m.heroi.position
	var t0 := Time.get_ticks_msec()
	while i < l.size():
		var hp: Vector3 = m.heroi.position
		if Vector2(hp.x - pos_ant.x, hp.z - pos_ant.z).length() > 2.0:
			puxoes += 1
			print("  puxão: ", pos_ant, " -> ", hp)
			# volta ao ponto do caminho mais perto
			var mi := i
			var md := INF
			for k in range(maxi(0, i - 60), mini(l.size(), i + 60)):
				var dk: float = (l[k] as Vector2).distance_to(Vector2(hp.x, hp.z))
				if dk < md:
					md = dk
					mi = k
			i = mi
		pos_ant = hp
		while i < l.size() - 1 and (l[i] as Vector2).distance_to(Vector2(hp.x, hp.z)) < 1.2:
			i += 1
		var alvo: Vector2 = l[i]
		var w := Vector2(alvo.x - hp.x, alvo.y - hp.z)
		if i == l.size() - 1 and w.length() < 0.8:
			break
		var mv := Vector3(w.x, 0, w.y).normalized().rotated(Vector3.UP, -float(m.cam.yaw))
		m.hud.mover = Vector2(mv.x, mv.z) * 0.9
		await process_frame
		if hp.distance_to(p_parado) > 0.6:
			p_parado = hp
			t_parado = Time.get_ticks_msec()
		elif Time.get_ticks_msec() - t_parado > 3000:
			empacou += 1
			var c := chao(hp.x, hp.z)
			print("  EMPACOU em ", hp, " chão app ", c.get("y", "rocha"), " indo para ", alvo, " mov ", m.mov.posicao(), " menu ", m.menu.raiz.visible, " fim ", m.dungeon_fim.visible, " vida ", m.P.vida if "vida" in m.P else "?", " na_dg ", m.mov.na_dungeon(hp.x, hp.z, hp.y))
			if empacou > 6:
				ok(false, "%s: preso em %s" % [D.id, hp])
				m.hud.mover = Vector2.ZERO
				return false
			m.mov.por_em(Vector3(alvo.x, float(chao(alvo.x, alvo.y).get("y", hp.y)), alvo.y), true) # destrava para seguir o teste
			t_parado = Time.get_ticks_msec()
			pos_ant = m.heroi.position
		if Time.get_ticks_msec() - t0 > 240000:
			ok(false, "%s: não chegou em %s em 4 min" % [D.id, nome])
			m.hud.mover = Vector2.ZERO
			return false
	m.hud.mover = Vector2.ZERO
	await esperar(5)
	return true

func caminho_principal() -> Array:
	var viz := {}
	for e in D.arestas:
		if e.get("ramo", false) or e.get("laco", false):
			continue
		var a := int(e.a)
		var b := int(e.b)
		if not viz.has(a): viz[a] = []
		if not viz.has(b): viz[b] = []
		viz[a].append(b)
		viz[b].append(a)
	var pai := {1: -1}
	var fila := [1]
	var h := 0
	while h < fila.size():
		var a: int = fila[h]
		h += 1
		for b in viz.get(a, []):
			if not pai.has(b):
				pai[b] = a
				fila.append(b)
	var cam: Array = []
	var k: int = int(D.chefe)
	while k != -1 and pai.has(k):
		cam.push_front(k)
		k = pai[k]
	return cam

func no_pos(i: int) -> Vector3:
	var n = D.nos[i]
	var c := chao(float(n.x), float(n.z))
	return Vector3(float(n.x), float(c.get("y", n.y)), float(n.z))

func uma(id: String) -> void:
	for g in T.dungeons:
		if str(g.id) == id:
			D = g
	print("==== ", id, " (", D.nome, ") salas ", D.nos.size())
	puxoes = 0
	empacou = 0
	var f0 := falhas
	var t0 := Time.get_ticks_msec()
	m.rede("item", {"acao": "usar_passe", "dg": id})
	var entrou := await esperar_ate(func(): return m.mundo_dg.ativo and m.mundo_dg._fase == 0 and m.mov.na_dungeon(m.heroi.position.x, m.heroi.position.z, m.heroi.position.y), 30.0)
	ok(entrou, "%s: o passe levou o herói para dentro (%d ms)" % [id, Time.get_ticks_msec() - t0])
	if not entrou:
		resumo.append("%s: NÃO ENTROU" % id)
		return
	var hp: Vector3 = m.heroi.position
	var c := chao(hp.x, hp.z)
	ok(not c.is_empty() and absf(hp.y - float(c.y)) < 0.4, "%s: herói no chão do salão 1 (y %.2f, chão %s)" % [id, hp.y, c.get("y", "rocha")])
	await esperar_ate(func(): return false, 3.0)
	time_no_chao("salão 1")
	var cam := caminho_principal()
	ok(cam.size() > 3, "%s: caminho principal com %d salas" % [id, cam.size()])
	for k in cam:
		if k == 1:
			continue
		await andar_ate(no_pos(k), "sala %d" % k)
		# onda: espera os monstros caírem (o servidor de teste derruba sozinho)
		await esperar_ate(func(): return not m.monstro_perto(14.0), 40.0)
	await esperar_ate(func(): return false, 2.0)
	time_no_chao("sala do chefe")
	# baú: chefe caiu, vai até ele e abre
	var dgn = null
	for n in m.get_children():
		if n.get_script() == preload("res://dungeon.gd") and str(n.D.id) == id:
			dgn = n
	var bp: Vector3 = dgn.bau_pos() if dgn else no_pos(int(D.chefe))
	await esperar_ate(func(): return not m.monstro_perto(20.0), 60.0)
	await andar_ate(bp + (m.heroi.position - bp).normalized() * 2.0, "baú")
	var abre := await esperar_ate(func(): return botao("bau_dg"), 40.0)
	ok(abre, "%s: perto do baú o botão Abrir aparece" % id)
	if abre:
		m._tentar("bau_dg")
		ok(await esperar_ate(func(): return not m.dungeon_fim._bau.is_empty(), 15.0), "%s: abriu o baú (drop na tela)" % id)
	ok(puxoes == 0, "%s: o servidor não puxou o herói de volta (%d)" % [id, puxoes])
	ok(empacou == 0, "%s: o herói não empacou em parede invisível (%d)" % [id, empacou])
	# fecha as janelas e sai pelo botão
	for k in 3:
		if not m.dungeon_fim._bau.is_empty() or m.dungeon_fim.visible:
			m.dungeon_fim._toque(_toque_em())
		await esperar(10)
	var sai := await esperar_ate(func(): return botao("sair_dg"), 30.0)
	if sai:
		m._tentar("sair_dg") # abre a pergunta (André 2026-12-14)
		await esperar(5)
		m.menu.sair_dg_confirmar()
	ok(sai and await esperar_ate(func(): return not m.mundo_dg.ativo and not m.mov.na_dungeon(m.heroi.position.x, m.heroi.position.z, m.heroi.position.y), 20.0), "%s: saiu pelo botão Sair e o mundo de cima voltou" % id)
	resumo.append("%s: %s (puxões %d, empacadas %d, %d s)" % [id, "OK" if falhas == f0 else "FALHOU", puxoes, empacou, (Time.get_ticks_msec() - t0) / 1000])
	await esperar(60)

func _toque_em() -> InputEventMouseButton:
	var e := InputEventMouseButton.new()
	e.pressed = true
	e.button_index = MOUSE_BUTTON_LEFT
	return e

func _initialize() -> void:
	root.size = Vector2i(640, 360)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(60)
	m.online.rede.sessao = OS.get_environment("RPG_SESSAO")
	m.online.rede.conta = {"nome": "Robo"}
	m.online.rede.entrar_na_sala()
	for i in 3000:
		await esperar(1)
		if m.on() and m._a_criar.is_empty() and m.P.prog.get("nivel", 1) > 1:
			break
		if i % 300 == 0:
			print("esperando: on ", m.on(), " a_criar ", m._a_criar.size(), " nível ", m.P.prog.get("nivel", 0))
	ok(m.on(), "app ligado no servidor de teste")
	m.online.esconder_login()
	T = m.terreno
	await esperar(60)
	var ids := OS.get_environment("DG")
	if ids == "":
		ids = "montanha,velados,rio,cristal,forja,vesper"
	for id in ids.split(","):
		await uma(id)
	print("==== RESUMO")
	for r in resumo:
		print(r)
	print("FALHAS ", falhas)
	quit(1 if falhas > 0 else 0)
