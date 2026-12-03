extends SceneTree
# Fotos e vídeo da Fenda do Warrok (Dungeons de Aethra, André 2026-12-03) no jogo de verdade, ligado no servidor de teste
# (ferramentas/dungeons/servidor-foto.mjs): o selo, a rampa da boca, os salões com as ondas, a fogueira, o Gorrak, a
# janela do DPS e o baú. Uso:
#   PORT=2567 node ferramentas/dungeons/servidor-foto.mjs &
#   RPG_SERVIDOR=http://localhost:2567 FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 --render-thread safe \
#     -s ../ferramentas/dungeons/foto-jogo.gd
# FOTO_VIDEO=1 grava um quadro a cada 2 (pasta/video/q00001.jpg ...) para o ffmpeg juntar a 15 quadros por segundo (velocidade normal).
var m
var T
var D: Dictionary
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var video := OS.get_environment("FOTO_VIDEO") != ""
var nq := 0
func esperar(n: int) -> void:
	for i in n:
		await process_frame
		if video and i % 2 == 0:
			await quadro()
func quadro() -> void:
	limpar_tela()
	await RenderingServer.frame_post_draw
	nq += 1
	root.get_texture().get_image().save_jpg(saida + "/video/q%05d.jpg" % nq, 0.85)
func limpar_tela() -> void: # janela que abriu sozinha (ex.: "Funde o seu clã") não entra na foto
	if m.menu and m.menu.raiz.visible:
		m.menu.fechar()
func foto(nome: String) -> void:
	limpar_tela()
	await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_jpg(saida + "/" + nome + ".jpg", 0.92)
	print("foto ", nome)
func no_pos(i: int, dx := 0.0, dz := 0.0) -> Vector3:
	var n = D.nos[i]
	var x := float(n.x) + dx
	var z := float(n.z) + dz
	var h: Dictionary = T.no_dungeon(x, z)
	return Vector3(x, float(h.get("y", n.y)), z)
func por(p: Vector3, olhar := Vector3.INF) -> void:
	m.mov.por_em(p, true)
	m.heroi.position = m.mov.posicao()
	if olhar != Vector3.INF:
		m.mov.ry = atan2(olhar.x - p.x, olhar.z - p.z)
		m.cam.yaw = atan2(p.x - olhar.x, p.z - olhar.z) # a câmera atrás do herói, olhando para onde ele vai
	m.cam.colocar(m.heroi.position)
# anda de a até b no chão (o corpo anda de verdade: a câmera e a animação acompanham)
func andar(a: Vector3, b: Vector3, vel := 4.2) -> void:
	var d := a.distance_to(b)
	var n := int(d / (vel / 30.0))
	for k in n:
		var p := a.lerp(b, float(k + 1) / n)
		var y: float = m.chao_em(p.x, p.z)
		m.mov.por_em(Vector3(p.x, y, p.z), true)
		m.mov.ry = atan2(b.x - a.x, b.z - a.z)
		await esperar(1)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	DirAccess.make_dir_recursive_absolute(saida + "/video")
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(60)
	m.online.rede.sessao = OS.get_environment("RPG_SESSAO") # sessão da conta do robô (POST /conta/robo com ROBO_TESTE)
	m.online.rede.conta = {"nome": "Yukmei"}
	m.online.rede.entrar_na_sala()
	for i in 900:
		await esperar(1)
		if m.on() and m._a_criar.is_empty() and m.P.prog.get("nivel", 1) > 1:
			break
	print("online: ", m.on(), " nível ", m.P.prog.get("nivel", 0))
	m.online.esconder_login()
	load("res://idioma.gd")._aplicar("pt")
	T = m.terreno
	# FOTO_DG = id da dungeon (fase 2: velados, ...); sem ele, a Fenda do Warrok com o roteiro da fase 1
	var dg_id := OS.get_environment("FOTO_DG")
	D = T.dungeons[0]
	for g in T.dungeons:
		if str(g.id) == dg_id:
			D = g
	await esperar(60)
	if dg_id == "" or dg_id == "montanha":
		await roteiro_fenda()
	else:
		await roteiro_gruta()
	for i in 900:
		await esperar(1)
		if m.dungeon_fim._rank.size() > 0:
			break
	await esperar(12)
	await foto("11-dps-e-bau")
	# 5) o layout com o time cheio (4 no ranking): só a janela, com os números de exemplo
	m.dungeon_fim.ranking({"nome": str(D.nome), "tempo": 1143, "l": [
		{"id": m.online.meu_id, "nome": "Yukmei", "dano": 48210, "dps": 61},
		{"id": "x1", "nome": "Luiza", "dano": 39874, "dps": 50, "bot": 0},
		{"id": "x2", "nome": "Bruna (recruta)", "dano": 22410, "dps": 28, "bot": 1},
		{"id": "x3", "nome": "Tavin (recruta)", "dano": 17960, "dps": 23, "bot": 1}]})
	m.dungeon_fim.bau({"ouro": 702, "itens": [{"k": "reliquia_epica", "n": 1, "r": 2}, {"k": "calca", "n": 1, "r": 1},
		{"k": "pocao", "n": 2, "r": -1}, {"k": "tomo", "n": 1, "r": -1}, {"k": "selo_partido", "n": 2, "r": -1}]})
	await esperar(30)
	await foto("12-dps-time-de-4-exemplo")
	quit()

func roteiro_fenda() -> void:
	# 1) o selo, por fora
	var am: Array = m.mundo.caverna.amostras
	var porta := float(m.mundo.caverna.porta)
	var sp = am[int(porta) - 2]
	var sv = am[int(porta) + 3]
	por(Vector3(float(sp.x), float(sp.y), float(sp.z)), Vector3(float(sv.x), float(sv.y), float(sv.z)))
	await esperar(120)
	await foto("01-selo")
	m.rede("item", {"acao": "usar_passe"})
	await esperar(60)
	print("selo aberto: ", m.mov.selo_aberto)
	# 2) a rampa da boca em zigue-zague e o salão 1 (onda 1)
	var fim = am[am.size() - 1]
	await andar(Vector3(float(sv.x), float(sv.y), float(sv.z)), Vector3(float(fim.x), float(fim.y), float(fim.z)))
	await andar(m.heroi.position, no_pos(0))
	await foto("02-boca")
	for par in [[0, 21], [21, 22], [22, 1]]:
		await andar(no_pos(par[0]), no_pos(par[1]))
	await foto("03-rampa-chega-salao1")
	await esperar(90)
	await foto("04-onda1")
	await esperar(200)
	# 3) salão 2 (onda 2), paredão do 3 para o 4, fogueira no 4
	await andar(no_pos(1), no_pos(2))
	await esperar(40)
	await foto("05-onda2")
	await esperar(200)
	await andar(no_pos(2), no_pos(3))
	await foto("06-salao3-paredao")
	por(no_pos(4, 2.0), no_pos(5))
	await esperar(60)
	await foto("07-fogueira")
	await esperar(200)
	# 4) abismo com pedras (7 -> 8) e o chefe
	por(no_pos(6), no_pos(7))
	await esperar(220)
	por(no_pos(7), no_pos(8))
	await esperar(40)
	await foto("08-abismo")
	await esperar(200)
	por(no_pos(8), no_pos(9))
	await esperar(200)
	por(no_pos(9), no_pos(10))
	await esperar(200)
	await andar(no_pos(9), no_pos(10, 0.0, 6.0))
	await esperar(50)
	await foto("09-gorrak")
	await esperar(120)
	await foto("10-gorrak-perto")

# o túnel da gruta (terreno.gd tuneis_mundo) e a amostra no s pedido
func amostra(A: Array, sv: float) -> Vector3:
	var best = A[0]
	for a in A:
		if absf(float(a.s) - sv) < absf(float(best.s) - sv):
			best = a
	return Vector3(float(best.x), float(best.y), float(best.z))

# fase 2: qualquer gruta. O selo no fim do túnel, a rampa da boca e o caminho principal salão a salão até o chefe
func roteiro_gruta() -> void:
	var A: Array = []
	for t in T.tuneis_mundo:
		if str(t.id) == str(D.tunel):
			A = t.A
	var porta := float(D.porta)
	var sp := amostra(A, porta - 3.0)
	var sv := amostra(A, porta + 1.0)
	por(amostra(A, porta - 14.0), sp)
	await esperar(90)
	await foto("01-gruta")
	var sl := amostra(A, porta - 6.0)
	por(sl, sv)
	await esperar(90)
	await foto("02-selo")
	por(sp, sv)
	await esperar(20)
	m.rede("item", {"acao": "usar_passe"})
	await esperar(60)
	print("selo aberto: ", m.mov.selo_aberto)
	await andar(sp, amostra(A, float(A[A.size() - 1].s)))
	await andar(m.heroi.position, no_pos(0))
	await foto("03-boca")
	# D4: a boca desce por um poço (shared/corrida.js): pisa no buraco e espera o servidor levar para o salão 1
	var poco = D.get("poco", null)
	if poco != null:
		var dp := Vector3(float(poco.desce.x), float(poco.desce.y), float(poco.desce.z))
		await andar(m.heroi.position, dp, 3.0)
		await esperar(90)
		await foto("03-poco-chegou")
	# caminho principal (sem becos nem laços), da boca ao chefe
	var viz := {}
	var chefe := 0
	for n in D.nos:
		if str(n.get("tipo", "")) == "chefe":
			chefe = int(n.i)
	for e in D.arestas:
		viz[int(e.a)] = viz.get(int(e.a), []) + [int(e.b)]
	var cam := [0]
	if poco != null:
		cam = [1]
	while cam[cam.size() - 1] != chefe and cam.size() < 60:
		var prox: Array = viz.get(cam[cam.size() - 1], [])
		var ok := false
		for b in prox:
			var ramo := false
			for e in D.arestas:
				if int(e.a) == cam[cam.size() - 1] and int(e.b) == b and (str(D.nos[b].get("tipo", "")) == "beco"):
					ramo = true
			if not ramo and not cam.has(b):
				cam.append(b)
				ok = true
				break
		if not ok:
			break
	print("caminho: ", cam)
	# velocidade normal (André 2026-12-03: "o vídeo é super acelerado"): anda o caminho todo, de salão em salão, pelos
	# obstáculos (escalada, buraco, pulo entre pedras), e para nos salões com onda para mostrar a luta
	var obs := {}
	for e in D.arestas:
		obs["%d-%d" % [int(e.a), int(e.b)]] = str(e.get("obs", ""))
	var k := 4
	for idx in range(1, cam.size()):
		var a: int = cam[idx - 1]
		var b: int = cam[idx]
		var o: String = obs.get("%d-%d" % [a, b], "")
		await andar(m.heroi.position, no_pos(b), 4.2)
		if o in ["esc", "bur", "pul", "deg"] and k < 30:
			await foto("%02d-obstaculo-%s-%d" % [k, o, b])
			k += 1
		if b == chefe:
			await esperar(60)
			await foto("%02d-chefe" % k)
			k += 1
			await esperar(150)
			await foto("%02d-chefe-perto" % k)
			k += 1
			break
		if str(D.nos[b].get("tipo", "")) == "sala":
			await esperar(30)
			if k < 30:
				await foto("%02d-salao-%d" % [k, b])
				k += 1
			await esperar(150)
