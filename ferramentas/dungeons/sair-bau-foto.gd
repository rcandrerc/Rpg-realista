extends SceneTree
# Fotos da pergunta "Sair da dungeon?" e da janela nova do baú do chefe (André 2026-12-14), sem o jogo inteiro: menu.gd e
# dungeon_fim.gd com um main de mentira, por cima de uma foto de dentro da dungeon (FUNDO=caminho.jpg).
# Rodar (precisa de tela): xvfb-run godot --path godot-prototipo -s ../ferramentas/dungeons/sair-bau-foto.gd  (SAIDA=/tmp/foto)
const DungeonFim = preload("res://dungeon_fim.gd")

func esperar(n: int) -> void:
	for i in n:
		await process_frame

func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(OS.get_environment("SAIDA").path_join(nome + ".png"))
	print("foto ", nome)

func _initialize() -> void:
	root.size = Vector2i(1600, 720)
	var fundo := TextureRect.new()
	var img := Image.load_from_file(OS.get_environment("FUNDO"))
	fundo.texture = ImageTexture.create_from_image(img)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	fundo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	root.add_child(fundo)
	var hab: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://dados/habilidades.json"))
	var falso := GDScript.new()
	falso.source_code = "extends Node\nvar hud := {\"bloqueado\": false, \"retrato\": null}\nvar P := {}\nvar sons = self\nvar online = null\nfunc on() -> bool:\n\treturn true\nfunc rede(_t: String, _d = null) -> void:\n\tpass\nfunc tocar(_n, _v = 0.0, _t = 0.0, _p = null, _b = 1.0) -> void:\n\tpass\n"
	falso.reload()
	var mm: Node = falso.new()
	mm.P = {"dados": {"raridades": hab.raridades}}
	root.add_child(mm)
	var so_pergunta := GDScript.new()
	so_pergunta.source_code = "extends \"res://menu.gd\"\nfunc _ready() -> void:\n\tpass\n"
	so_pergunta.reload()
	var menu = so_pergunta.new(mm)
	root.add_child(menu)
	await esperar(3)
	menu.perguntar_sair_dg(true)
	await esperar(4)
	await foto("1-pergunta-sair")
	menu.fechar_sair_dg()
	var fim = DungeonFim.new(mm)
	root.add_child(fim)
	await esperar(2)
	fim.bau({"ouro": 742, "itens": [{"k": "peitoral", "n": 1, "r": 1}, {"k": "reliquia_epica", "n": 1, "r": 2}, {"k": "pocao", "n": 3, "r": -1}, {"k": "tomo", "n": 1, "r": -1}, {"k": "runa_mitica", "n": 1, "r": 4}]})
	for t in [0.55, 2.2]:
		while fim._bau_t < t:
			await process_frame
		await foto("2-bau-%.1fs" % t)
	fim.saida(17.0) # abriu o baú: a contagem de saída em cima
	fim._bau = []
	fim._ouro = 0
	await esperar(6)
	await foto("3-contagem-saida")
	fim.saida(0.0)
	fim.conta({"m": 18, "tot": 46, "min": 35, "fim": 0}) # contador de monstros: ainda falta para o chefe
	await esperar(4)
	await foto("4-contador-falta")
	fim.conta({"m": 37, "tot": 46, "min": 35, "fim": 0}) # já pode
	await esperar(4)
	await foto("5-contador-liberado")
	quit()
