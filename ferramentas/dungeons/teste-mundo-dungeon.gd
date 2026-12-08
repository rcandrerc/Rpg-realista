extends SceneTree
# Dungeon = outro mundo (André 2026-12-08), no app de verdade ligado no servidor de teste (servidor-foto.mjs): o herói
# usa o passe da Coração de Cristal, anda até a boca (o mundo de cima ainda na tela), pisa no poço (o mundo de cima some:
# chão, relevo, vila, sol), anda pelos salões, sai pelo botão Sair da dungeon (tudo volta), entra de novo, desce o poço e
# sobe pela corda (tudo volta). Conta as chamadas de desenho antes e depois. Sai com 1 se algo falhou.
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

func passe_e_boca(A: Array) -> void:
	var porta := float(D.porta)
	var sp := amostra(A, porta - 3.0)
	var sv := amostra(A, porta + 1.0)
	por(sp, sv)
	await esperar(30)
	m.rede("item", {"acao": "usar_passe"})
	await esperar_ate(func(): return m.mov.selo_aberto, 300)
	ok(m.mov.selo_aberto, "o selo abriu")
	await andar(sp, amostra(A, float(A[A.size() - 1].s)))
	await andar(m.heroi.position, no_pos(0))
	await esperar(30)

func descer() -> void:
	var dp := Vector3(float(D.poco.desce.x), float(D.poco.desce.y), float(D.poco.desce.z))
	await andar(m.heroi.position, dp, 3.0)
	await esperar_ate(func(): return m.heroi.position.distance_to(Vector3(float(D.poco.chega.x), float(D.poco.chega.y), float(D.poco.chega.z))) < 6.0, 300)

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
	# 1) fora: o mundo de cima na tela
	await passe_e_boca(A)
	ok(not m.mundo_dg.ativo and mundo_aparece(), "na boca do poço o mundo de cima continua (o túnel aparece)")
	var d_cima := await desenhos()
	await foto("1-boca")
	# 2) desce o poço: outro mundo
	await descer()
	ok(await esperar_ate(mundo_sumiu, 120), "desceu o poço: chão, relevo, vila e sol sumiram")
	var d_baixo := await desenhos()
	print("chamadas de desenho: na boca %d, no salão 1 %d" % [d_cima, d_baixo])
	await foto("2-salao1")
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
	ok(await esperar_ate(botao, 2400), "acabou a luta: o botão Sair da dungeon aparece")
	var antes: Vector3 = m.heroi.position
	m._tentar("sair_dg")
	for i in 6:
		await esperar(30)
		print("depois do Sair: pos ", m.heroi.position, " (antes ", antes, ") ativo ", m.mundo_dg.ativo, " na_dungeon ", m.mov.na_dungeon(m.heroi.position.x, m.heroi.position.z, m.heroi.position.y), " selo ", m.mov.selo_aberto)
	ok(await esperar_ate(func(): return not m.mundo_dg.ativo and mundo_aparece() and not m.mov.na_dungeon(m.heroi.position.x, m.heroi.position.z, m.heroi.position.y), 300), "o botão tirou o herói e o mundo de cima voltou")
	ok(not m.mov.selo_aberto, "fora do selo (a entrada fechou)")
	await foto("4-saiu")
	# 4) entra de novo (de graça, a corrida segue), desce e sobe pela corda
	await esperar(60)
	await passe_e_boca(A)
	await descer()
	ok(await esperar_ate(mundo_sumiu, 120), "entrou de novo: outro mundo")
	var corda := Vector3(float(D.poco.sobe.x), float(D.poco.sobe.y), float(D.poco.sobe.z))
	await andar(m.heroi.position, corda, 2.0)
	ok(await esperar_ate(func(): return not m.mundo_dg.ativo and mundo_aparece(), 300), "subiu pela corda: o mundo de cima voltou")
	await foto("5-corda")
	print("FALHAS ", falhas)
	quit(1 if falhas > 0 else 0)
