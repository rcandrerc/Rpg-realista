extends SceneTree
# Foto dos despojos do boss em coluna (André 2026-11-30): janelinha na lateral com ícone + nome + quantidade.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/drops-boss-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func _initialize() -> void:
	var w := int(OS.get_environment("FOTO_W")) if OS.get_environment("FOTO_W") != "" else 1280
	var h := int(OS.get_environment("FOTO_H")) if OS.get_environment("FOTO_H") != "" else 576
	DisplayServer.window_set_size(Vector2i(w, h))
	root.size = Vector2i(w, h)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	load("res://idioma.gd")._aplicar("pt")
	await esperar(60)
	var itens := [
		{"nome": "Poção de Vida", "r": -1, "k": "pocao", "n": 3},
		{"nome": "Rara Espada de Ferro", "r": 1, "k": "espada", "n": 1},
		{"nome": "Catalisador Épico de Arma", "r": 3, "k": "runa_epica", "n": 1},
		{"nome": "Tomo de Meteoro VII", "r": -1, "k": "tomo", "n": 1},
		{"nome": "Catalisador Mítico de Armadura", "r": 4, "k": "selo_mitico", "n": 1},
	]
	m.mostrar_drop(m.heroi.position, 1840, itens, true)
	await esperar(40)
	await foto("1-drops-boss-coluna")
	print("chat: ", m.chat.todas.back() if m.chat.todas.size() > 0 else "vazio")
	# janelinha azul do fim do boss com o time grande (André 2026-12-01): linha comprida quebra, nunca sai da tela
	var nomes := "Brasaferro caiu para Yukmei, Luiza Brasa, Flora Brasa, Bento Fogo, Cecília Lume, Rufo Cinzas! Volta em umas 5 h"
	m.hud.festa.anuncio("BOSS DE MUNDO DERROTADO", nomes, "caiu")
	while not (m.hud.festa._ativo and m.hud.festa._t > 1.0):
		await process_frame
	await foto("2-boss-caiu-nomes-longos")
	while m.hud.festa._ativo:
		await process_frame
	m.hud.festa.anuncio("BOSS DE MUNDO DERROTADO", "Brasaferro caiu para Yukmei, Luiza Brasa e mais 4! Volta em umas 5 h", "caiu")
	while not (m.hud.festa._ativo and m.hud.festa._t > 1.0):
		await process_frame
	await foto("3-boss-caiu-resumo")
	quit()
