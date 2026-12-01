extends SceneTree
const Idioma = preload("res://idioma.gd")
# Fotos da Arena 4x4 (André 2026-12-01): o seu time de nome azul e o outro vermelho, mesmo com Geada do seu lado; e a
# janela de abates que abre tocando no placar de cima, no meio da partida (arena_pvp.gd abrir_abates). Sem servidor.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/arena-abates-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
const KIRA := {"id": "kira", "ry": 3.14, "vida": 406, "vidaMax": 406, "morto": false, "anim": "Idle", "nome": "Kira", "nivel": 45, "roupa": "peitoral3,calca3,botas3,capa3",
	"visual": "ruiva", "aparencia": {"cabelo": 15328472, "olhos": 12593706, "roupa": 8038096, "calca": 2767450, "altura": 1.04, "olhosT": 1, "narizT": 1, "bocaT": 1, "penteado": "shibu_sombrio"},
	"modo": "Espada", "bot": 1, "raca": "geada", "pt": 5, "cn": "Lobos da Geada"}
const RUFO := {"id": "rufo", "ry": 3.14, "vida": 388, "vidaMax": 388, "morto": false, "anim": "Idle", "nome": "Rufo", "nivel": 42, "roupa": "peitoral2,calca2,botas2,capa2",
	"visual": "cabelo_m", "aparencia": {"cabelo": 11026460, "olhos": 14725168, "roupa": 2372700, "calca": 3947090, "altura": 1.0, "olhosT": 1, "narizT": 1, "bocaT": 1, "penteado": "fumiriya"},
	"modo": "Espada", "bot": 1, "raca": "geada", "pt": 2, "cn": "Lâminas Cinzentas"}
const DARIO := {"id": "dario", "ry": 3.14, "vida": 420, "vidaMax": 420, "morto": false, "anim": "Idle", "nome": "Dário", "nivel": 44, "roupa": "peitoral3,calca3,botas3,capa3",
	"visual": "cabelo_m", "aparencia": {"cabelo": 3355443, "olhos": 6710886, "roupa": 9055202, "calca": 3947090, "altura": 1.05, "olhosT": 1, "narizT": 1, "bocaT": 1, "penteado": "fumiriya"},
	"modo": "Espada", "bot": 1, "pt": 3, "cn": "Guarda da Chama"}
func por(j: Dictionary, p: Vector3, ry: float) -> void:
	var x := j.duplicate(true)
	x.x = p.x
	x.y = p.y
	x.z = p.z
	x.ry = ry
	m.online.outro(x)
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(15.5)
	m.online.meu_id = "eu"
	Idioma.trocar("pt")
	m.hud.nome = "Yukmei"
	var A := {"x": 800.0, "z": -420.0, "r": 60.0}
	var h := Vector3(790.0, 0, -420.0)
	m.mov.por_em(Vector3(h.x, m.chao_em(h.x, h.z), h.z), true)
	m.heroi.position = m.mov.posicao()
	var ar = m.arena_pvp
	ar.do_servidor({"fase": "inicio", "time": "sol", "arena": A, "conta": 0, "dur": 300,
		"bases": {"sol": {"x": 755.0, "z": -420.0}, "lua": {"x": 845.0, "z": -420.0}},
		"jogadores": [{"id": "eu", "nome": "Yukmei", "time": "sol"}, {"id": "kira", "nome": "Kira", "time": "sol"},
			{"id": "dario", "nome": "Dário", "time": "lua"}, {"id": "rufo", "nome": "Rufo", "time": "lua"}]})
	ar.do_servidor({"fase": "luta", "fimEm": 212})
	await esperar(200)
	# Kira (Geada) do meu lado: azul; Dário (Chama) e Rufo (Geada) do outro: vermelhos
	var p: Vector3 = m.heroi.position
	por(KIRA, Vector3(p.x + 1.6, m.chao_em(p.x + 1.6, p.z + 2.0), p.z + 2.0), 3.14)
	por(DARIO, Vector3(p.x + 4.5, m.chao_em(p.x + 4.5, p.z - 1.0), p.z - 1.0), 3.14)
	por(RUFO, Vector3(p.x + 5.0, m.chao_em(p.x + 5.0, p.z + 2.5), p.z + 2.5), 3.14)
	for k in 160:
		await process_frame
	m.cam.colocar(m.heroi.position)
	m.cam.yaw = -PI / 2 + 0.25
	m.cam.pitch = 0.15
	m.cam.dist = 7.0
	await esperar(20)
	await foto("arena-abates-1-nomes")
	for e in [["eu", "rufo"], ["kira", "dario"], ["dario", "eu"], ["eu", "dario"], ["rufo", "kira"], ["eu", "rufo"]]:
		ar.do_servidor({"fase": "abate", "de": e[0], "alvo": e[1], "deNome": ar.nomes[e[0]], "alvoNome": ar.nomes[e[1]], "volta": 0.01,
			"placar": {"sol": 4 if e == ["eu", "rufo"] else 2, "lua": 2}})
	ar.placar = {"sol": 4, "lua": 2}
	await esperar(30)
	ar.abrir_abates()
	await esperar(20)
	await foto("arena-abates-2-janela")
	quit()
