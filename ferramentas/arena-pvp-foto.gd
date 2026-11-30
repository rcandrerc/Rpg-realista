extends SceneTree
# Fotos da Arena PvP 4x4 (André 2026-11-21, arena_pvp.gd; 3x maior e times livres Sol x Lua desde 2026-11-30): a arena
# vista do alto, de perto, com o placar, a janela do botão PvP e a janela do fim, com eventos de exemplo (sem servidor). Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/arena-pvp-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(15.5)
	var A := {"x": 800.0, "z": -420.0, "r": 60.0}
	var base := Vector3(755.0, 0, -420.0)
	m.mov.por_em(Vector3(base.x + 3.0, m.chao_em(base.x + 3.0, base.z), base.z), true)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
	m.cam.yaw = -PI / 2
	m.cam.pitch = 0.55
	m.cam.dist = 16.0
	var ar = m.arena_pvp
	ar.do_servidor({"fase": "inicio", "time": "sol", "arena": A, "conta": 5, "dur": 300,
		"bases": {"sol": {"x": 755.0, "z": -420.0}, "lua": {"x": 845.0, "z": -420.0}},
		"jogadores": [{"id": "eu", "nome": "Ruiva", "time": "sol"}, {"id": "k", "nome": "Kira", "time": "lua"}]})
	await esperar(240)
	await foto("arena-1-contagem")
	# do alto: a arena inteira (60 m de raio) com as ruínas
	for v in [[Vector3(800.0, 0, -420.0), 0.0, 1.25, 120.0, "arena-0-do-alto"], [Vector3(800.0, 0, -420.0), -PI / 2, 0.75, 70.0, "arena-0b-do-sol"],
			[Vector3(785.0, 0, -405.0), PI * 0.75, 0.4, 26.0, "arena-0c-praca-do-meio"], [Vector3(780.0, 0, -385.0), -PI * 0.25, 0.45, 30.0, "arena-0d-ala-norte"]]:
		var p: Vector3 = v[0]
		m.mov.por_em(Vector3(p.x, m.chao_em(p.x, p.z), p.z), true)
		m.heroi.position = m.mov.posicao()
		m.cam.colocar(m.heroi.position)
		m.cam.yaw = v[1]
		m.cam.pitch = v[2]
		m.cam.dist = v[3]
		await esperar(120)
		await foto(v[4])
	# câmera solta lá no alto (a do herói não passa de 12 m): a arena inteira
	var c3 := Camera3D.new()
	c3.far = 600.0
	root.add_child(c3)
	var y0: float = m.chao_em(800.0, -420.0)
	m.mov.por_em(Vector3(800.0, y0, -412.0), true) # o herói no meio: as peças em volta montam (cenario.gd monta perto do herói)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
	await esperar(120)
	for v in [[Vector3(795.5, y0 + 2.2, -404.5), "arena-0h-muro-grosso", Vector3(800.0, y0 + 1.6, -411.0)], [Vector3(813.0, y0 + 2.4, -410.0), "arena-0i-muro-janela", Vector3(807.5, y0 + 1.6, -416.5)],
			[Vector3(800.0, y0 + 80.0, -360.0), "arena-0e-inteira"], [Vector3(800.0, y0 + 30.0, -365.0), "arena-0g-do-norte"], [Vector3(700.0, y0 + 45.0, -420.0), "arena-0f-do-oeste"]]:
		c3.position = v[0]
		c3.look_at(v[2] if v.size() > 2 else Vector3(800.0, y0, -420.0))
		c3.current = true
		await esperar(90)
		await foto(v[1])
	c3.current = false
	c3.queue_free()
	m.mov.por_em(Vector3(base.x + 3.0, m.chao_em(base.x + 3.0, base.z), base.z), true)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
	m.cam.yaw = -PI / 2
	m.cam.pitch = 0.55
	m.cam.dist = 16.0
	await esperar(60)
	ar.do_servidor({"fase": "luta", "fimEm": 187})
	ar.do_servidor({"fase": "abate", "de": "eu", "alvo": "k", "deNome": "Ruiva", "alvoNome": "Kira", "placar": {"sol": 7, "lua": 5}, "volta": 5})
	await esperar(80)
	await foto("arena-2-luta")
	ar.info = {"pts": 135, "v": 4, "d": 2, "e": 1, "k": 31, "moeda": "Insígnias da Arena", "loja": [
		{"id": "pocao5", "nome": "5x Poção de vida", "txt": "Recupera 35% da vida.", "preco": 15},
		{"id": "mana5", "nome": "5x Poção de mana", "txt": "Recupera 40% da mana.", "preco": 15},
		{"id": "tit_lamina", "nome": "Título: Lâmina da Arena", "txt": "+3% dano", "preco": 150},
		{"id": "tit_muralha", "nome": "Título: Muralha da Arena", "txt": "+3% defesa", "preco": 150, "tem": true},
		{"id": "tit_lenda", "nome": "Título: Lenda da Arena", "txt": "+3% dano, +3% crítico", "preco": 600},
		{"id": "xp", "k": "pocao_xp", "nome": "Poção de XP", "txt": "XP em dobro por 1 h.", "preco": 300, "dia": 1, "hoje": 0},
		{"id": "vigor", "k": "pocao_vigor", "nome": "Poção de vigor", "txt": "Metade do vigor.", "preco": 120, "dia": 2, "hoje": 1},
		{"id": "moral", "k": "pocao_moral", "nome": "Poção de moral", "txt": "+30 de moral num recruta.", "preco": 100, "dia": 2, "hoje": 0},
		{"id": "runa", "k": "runa_rara", "nome": "Runa Rara", "txt": "10 Raros viram 1 Épico.", "preco": 100},
		{"id": "selo", "k": "selo_raro", "nome": "Selo Raro", "txt": "10 Raros viram 1 Épico.", "preco": 100},
		{"id": "tecido", "k": "tecido", "nome": "10x Tecido dos Imps", "txt": "", "preco": 30},
		{"id": "prot", "k": "protecao_reforco", "nome": "Pergaminho de proteção", "txt": "Se o reforço falhar, a peça não volta.", "preco": 150},
		{"id": "t1", "k": "tomo", "td": 1, "nome": "Tomo: Meteoro VII", "txt": "Tomo do dia.", "preco": 245, "dia": 1, "hoje": 0},
		{"id": "t2", "k": "tomo", "td": 1, "nome": "Tomo: Gelo IX", "txt": "Tomo do dia.", "preco": 315, "dia": 1, "hoje": 0}]}
	var fase_antes = ar.fase
	ar.fase = ""
	m.menu_topo.abrir("pvp")
	await esperar(20)
	await foto("arena-3-janela-pvp")
	m.menu_topo.fechar()
	ar.fase = fase_antes
	ar.do_servidor({"fase": "fim", "vencedor": "sol", "time": "sol", "resultado": "v", "placar": {"sol": 14, "lua": 11}, "ganhou": 50, "pts": 185, "moeda": "Insígnias da Arena",
		"stats": [{"id": "eu", "nome": "Ruiva", "time": "sol", "k": 7, "m": 3}, {"id": "c", "nome": "Kira", "time": "sol", "k": 4, "m": 4}, {"id": "d", "nome": "Dario", "time": "sol", "k": 3, "m": 5}, {"id": "g", "nome": "Gael", "time": "sol", "k": 2, "m": 3},
			{"id": "k", "nome": "Cecília", "time": "lua", "k": 6, "m": 4}, {"id": "r", "nome": "Rufo", "time": "lua", "k": 3, "m": 5}, {"id": "l", "nome": "Kael", "time": "lua", "k": 2, "m": 5}, {"id": "v", "nome": "Lia", "time": "lua", "k": 1, "m": 2}]})
	await esperar(20)
	await foto("arena-4-fim")
	quit()
