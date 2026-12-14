extends SceneTree
# Dungeon = MUNDO SEPARADO (André 2026-12-09), no app de verdade ligado no servidor de teste (servidor-foto.mjs): o herói
# usa o passe da Coração de Cristal na frente do selo e vai direto para o salão 1 atrás da tela "Entrando na dungeon..."
# (o mundo de cima some: chão, relevo, vila, sol), anda pelos salões, sai pelo botão Sair da dungeon (tudo volta) e entra
# de novo pelo selo. Conta as chamadas de desenho antes e depois. Sai com 1 se algo falhou.
# Uso:
#   ROBO_TESTE=x DADOS=/tmp/dados PORT=2567 node ferramentas/dungeons/servidor-foto.mjs &
#   RPG_SESSAO=<sessão de POST /conta/robo {teste:x}> RPG_SERVIDOR=http://localhost:2567 xvfb-run -a godot --path godot-prototipo \
#     --rendering-driver opengl3 --render-thread safe -s ../ferramentas/dungeons/teste-mundo-dungeon.gd
var m
var T
var D: Dictionary
var falhas := 0
var saida := OS.get_environment("FOTO_SAIDA")

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		printerr("FALHOU ", msg)

func esperar(n: int) -> void:
	for i in n:
		await process_frame

func foto(nome: String) -> void:
	if saida == "":
		return
	if m.menu and m.menu.raiz.visible:
		m.menu.fechar()
	await esperar(3)
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_jpg(saida + "/" + nome + ".jpg", 0.9)

func desenhos() -> int:
	await esperar(10)
	await RenderingServer.frame_post_draw
	return RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)

func amostra(A: Array, sv: float) -> Vector3:
	var best = A[0]
	for a in A:
		if absf(float(a.s) - sv) < absf(float(best.s) - sv):
			best = a
	return Vector3(float(best.x), float(best.y), float(best.z))

func por(p: Vector3, olhar := Vector3.INF) -> void:
	m.mov.por_em(p, true)
	m.heroi.position = m.mov.posicao()
	if olhar != Vector3.INF:
		m.mov.ry = atan2(olhar.x - p.x, olhar.z - p.z)
		m.cam.yaw = atan2(p.x - olhar.x, p.z - olhar.z)
	m.cam.colocar(m.heroi.position)

func andar(a: Vector3, b: Vector3, vel := 4.2) -> void:
	var d := a.distance_to(b)
	var n := maxi(1, int(d / (vel / 30.0)))
	for k in n:
		var p := a.lerp(b, float(k + 1) / n)
		var y: float = m.chao_em(p.x, p.z)
		m.mov.por_em(Vector3(p.x, y, p.z), true)
		m.mov.ry = atan2(b.x - a.x, b.z - a.z)
		await esperar(1)

func no_pos(i: int) -> Vector3:
	var n = D.nos[i]
	var h: Dictionary = T.no_dungeon(float(n.x), float(n.z))
	return Vector3(float(n.x), float(h.get("y", n.y)), float(n.z))

func mundo_aparece() -> bool:
	return m.vila_no.visible and m.relevo.visible and m.sol.visible

func mundo_sumiu() -> bool:
	return m.mundo_dg.ativo and not m.vila_no.visible and not m.relevo.visible and not m.sol.visible

func esperar_ate(f: Callable, quadros: int) -> bool:
	for i in quadros:
		if f.call():
			return true
		await esperar(1)
	return f.call()

var viu_tela := false
var t_tela := 0

func passe_entra(A: Array) -> void:
	var porta := float(D.porta)
	var sp := amostra(A, porta - 3.0)
	var sv := amostra(A, porta + 1.0)
	por(sp, sv)
	await esperar(30)
	viu_tela = false
	var t0 := Time.get_ticks_msec()
	m.rede("item", {"acao": "usar_passe"})
	for i in 600:
		await esperar(1)
		if m.mundo_dg._texto.visible:
			viu_tela = true
		if m.mundo_dg._fase == 0 and m.mundo_dg.ativo:
			break
	t_tela = Time.get_ticks_msec() - t0
	var hp: Vector3 = m.heroi.position
	var s1 := no_pos(1)
	ok(m.mov.na_dungeon(hp.x, hp.z, hp.y) and Vector2(hp.x - s1.x, hp.z - s1.z).length() < float(D.nos[1].r) + 3.0, "o selo levou o herói direto para o salão 1")
	ok(viu_tela, "a tela 'Entrando na dungeon...' apareceu (%d ms do passe até a tela clarear)" % t_tela)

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
	var t0 := Time.get_ticks_msec()
	for i in 3000:
		await esperar(1)
		if m.on() and m._a_criar.is_empty() and m.P.prog.get("nivel", 1) > 1:
			break
		if i % 300 == 0:
			print("esperando: on ", m.on(), " a_criar ", m._a_criar.size(), " nível ", m.P.prog.get("nivel", 0), " ", (Time.get_ticks_msec() - t0) / 1000, " s")
	ok(m.on(), "app ligado no servidor de teste")
	m.online.esconder_login()
	T = m.terreno
	for g in T.dungeons:
		if str(g.id) == "cristal":
			D = g
	var A: Array = []
	for t in T.tuneis_mundo:
		if str(t.id) == str(D.tunel):
			A = t.A
	await esperar(60)
	# 1) fora, na frente do selo: o mundo de cima na tela
	por(amostra(A, float(D.porta) - 3.0), amostra(A, float(D.porta) + 1.0))
	await esperar(60)
	ok(not m.mundo_dg.ativo and mundo_aparece(), "na frente do selo o mundo de cima está na tela")
	var d_cima := await desenhos()
	await foto("1-selo")
	# 2) usa o passe: outro mundo, já no salão 1
	await passe_entra(A)
	ok(mundo_sumiu(), "entrou: chão, relevo, vila e sol sumiram")
	var d_baixo := await desenhos()
	print("chamadas de desenho: no selo %d, no salão 1 %d" % [d_cima, d_baixo])
	await foto("2-salao1")
	# baú de verdade na sala do chefe (André 2026-12-09): o modelo está lá; depois da vitória (dg_bau_pronto) o botão Abrir
	# aparece só perto dele
	var dgn = null
	for n in m.get_children():
		if n.get_script() == preload("res://dungeon.gd") and str(n.D.id) == "cristal":
			dgn = n
	var bp: Vector3 = dgn.bau_pos()
	var tem_bau := false
	for x in dgn._extras:
		if is_instance_valid(x) and x.position.distance_to(bp) < 0.1:
			tem_bau = true
	print("baú: ", bp, " extras ", dgn._extras.size(), " ativa ", dgn.ativa, " na_dungeon ", m.mov.na_dungeon(bp.x, bp.z, bp.y + 0.3), " ", dgn._extras.map(func(x): return x.position if is_instance_valid(x) else null))
	ok(tem_bau and m.mov.na_dungeon(bp.x, bp.z, bp.y + 0.3), "o baú está no chão da sala do chefe")
	m.online.evento({"t": "dg_bau_pronto", "dg": "cristal", "x": bp.x, "y": bp.y, "z": bp.z})
	var botao_bau := func() -> bool:
		for b in m.hud.botoes:
			if b.acao == "bau_dg":
				return not b.oculto
		return false
	await esperar(20)
	ok(not botao_bau.call(), "longe do baú o botão Abrir não aparece")
	var volta: Vector3 = m.heroi.position
	por(bp + Vector3(3.0, 0, 0), bp)
	ok(await esperar_ate(botao_bau, 60), "perto do baú o botão Abrir aparece")
	await foto("2b-bau")
	m.online.evento({"t": "dg_bau", "ouro": 100, "itens": [{"k": "pocao", "n": 2, "r": -1}]})
	await esperar(20)
	ok(not botao_bau.call() and m.dungeon_fim._bau.size() == 1, "abriu: o botão some e a janelinha do baú mostra o drop")
	await esperar(60)
	ok(m.dungeon_fim._bau.size() == 1, "a janelinha do baú não fecha sozinha")
	m.dungeon_fim._toque(_toque_em())
	ok(m.dungeon_fim._bau.is_empty(), "um toque fecha a janelinha do baú")
	por(volta)
	await esperar(20)
	# anda pelos salões: continua no outro mundo; quem está lá em cima some
	await andar(m.heroi.position, no_pos(2))
	await andar(m.heroi.position, no_pos(3))
	ok(mundo_sumiu(), "andando pelos salões o mundo de cima segue escondido")
	var vis_fora := 0
	for e in m.inimigos:
		if is_instance_valid(e.no) and e.no.visible and m.mundo_dg.dungeon_em(e.no.position + Vector3(0, 0.3, 0)).is_empty():
			vis_fora += 1
	ok(vis_fora == 0, "nenhum monstro lá de cima na tela (%d)" % vis_fora)
	var outros_fora := 0
	for id in m.online.outros:
		var o: Dictionary = m.online.outros[id]
		if o.no.visible and m.mundo_dg.dungeon_em(o.no.position + Vector3(0, 0.3, 0)).is_empty():
			outros_fora += 1
	await esperar(20)
	outros_fora = 0
	for id in m.online.outros:
		var o: Dictionary = m.online.outros[id]
		if o.no.visible and m.mundo_dg.dungeon_em(o.no.position + Vector3(0, 0.3, 0)).is_empty():
			outros_fora += 1
	ok(outros_fora == 0, "nenhum jogador ou bot lá de cima na tela (%d)" % outros_fora)
	await foto("3-salao3")
	# 3) botão Sair da dungeon: em luta ele não aparece; acabou a luta (a onda cai sozinha no servidor de teste), aparece
	var botao := func() -> bool:
		for b in m.hud.botoes:
			if b.acao == "sair_dg":
				return not b.oculto
		return false
	var em_luta: bool = m.monstro_perto(m.SAIR_DG_LIVRE)
	ok(not em_luta or not botao.call(), "em luta o botão Sair não aparece")
	# 14/12: o botão só aparece depois do chefe (main.gd dg_venceu); no meio da corrida não aparece. O servidor ainda
	# aceita o pedido (robôs e testes usam), então a saída do meio da corrida vai direto pela rede
	ok(not botao.call(), "antes do chefe o botão Sair da dungeon não aparece")
	var antes: Vector3 = m.heroi.position
	m.rede("sair_dg")
	for i in 6:
		await esperar(30)
		print("depois do Sair: pos ", m.heroi.position, " (antes ", antes, ") ativo ", m.mundo_dg.ativo, " na_dungeon ", m.mov.na_dungeon(m.heroi.position.x, m.heroi.position.z, m.heroi.position.y), " selo ", m.mov.selo_aberto)
	ok(await esperar_ate(func(): return not m.mundo_dg.ativo and mundo_aparece() and not m.mov.na_dungeon(m.heroi.position.x, m.heroi.position.z, m.heroi.position.y), 300), "o botão tirou o herói e o mundo de cima voltou")
	ok(not m.mov.selo_aberto, "fora do selo (a entrada fechou)")
	await foto("4-saiu")
	# 4) entra de novo pelo selo (de graça, a corrida segue): direto para dentro outra vez
	await esperar(60)
	await passe_entra(A)
	ok(mundo_sumiu(), "entrou de novo: outro mundo")
	await foto("5-de-novo")
	print("FALHAS ", falhas)
	quit(1 if falhas > 0 else 0)
