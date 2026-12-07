extends SceneTree
# Fotos da aba Criar da bolsa longe e perto de uma estação (André 2026-12-07: "remove, simplifica": longe some a fileira
# de botões e a faixa com os ícones das estações; perto da bancada aparecem Bancada e Qualquer lugar e o Criar funciona).
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 \
#   --render-thread safe -s ../ferramentas/criar-estacoes-foto.gd
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var w := 1280
var h := 720

func _fake(src: String) -> Node:
	var sc := GDScript.new()
	sc.source_code = src
	sc.reload()
	var n := Node.new()
	n.set_script(sc)
	return n

func _initialize() -> void:
	DisplayServer.window_set_size(Vector2i(w, h))
	root.size = Vector2i(w, h)
	var falso := _fake("extends Node\nvar P\nvar menu\nvar sons\nvar hud = self\nvar npcs = []\nvar transporte\nvar construcao\nvar trabalho\nvar tempo := 0.0\nfunc on(): return true\nfunc aviso(t): print('aviso: ', t)\nfunc rede(t, msg = {}): print('rede: ', t, ' ', msg)\n")
	falso.P = load("res://progresso.gd").new()
	root.add_child(falso)
	var P = falso.P
	P.prog.mochila = [{"k": "lenha", "n": 37}, {"k": "pedra", "n": 12}, {"k": "barra_ferro", "n": 8}, {"k": "couro", "n": 9}, {"k": "tecido", "n": 9},
		{"k": "minerio_ferro", "n": 9}, {"k": "barra_cobre", "n": 2}, {"k": "carne", "n": 3}, {"k": "fibra", "n": 9}, {"k": "linha", "n": 9}]
	for qual in ["longe", "perto-bancada"]:
		var perto: bool = qual == "perto-bancada"
		falso.construcao = _fake("extends Node\nvar perto := %s\nvar D\nfunc estacao_perto(t): return perto and 'bancada' in t\nfunc minha_fornalha_perto(): return ''\nfunc dados_criar(k): return D.get('construcoes', {}).get(k, D.get('ferramentas', {}).get(k, {}))\nfunc motivo_criar(k): return ''\nfunc estacao_da_receita(R): return 'bancada'\n" % ("true" if perto else "false"))
		falso.construcao.D = P.dados
		falso.trabalho = _fake("extends Node\nvar perto := %s\nfunc perto_oficina(p): return perto and p == 'alf'\n" % ("true" if perto else "false"))
		var M = load("res://menu.gd").new(falso)
		M.m = falso
		falso.menu = M
		var tela := _moldura(M)
		root.add_child(tela)
		M.est_criar = "bancada" if perto else ""
		M.grupos_abertos = {"armaduras": true} if perto else {"ferramentas": true}
		M.montar_criar_quimera()
		for i in 12:
			await process_frame
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png(saida + "/%s.png" % qual)
		tela.queue_free()
		await process_frame
	quit()

func _moldura(M) -> Control:
	var tela := Control.new()
	tela.size = Vector2(w, h)
	var fundo := ColorRect.new()
	fundo.color = Color(0.09, 0.08, 0.07)
	fundo.size = Vector2(w, h)
	tela.add_child(fundo)
	var col := VBoxContainer.new()
	col.position = Vector2(30, 20)
	col.size = Vector2(w - 60, h - 40)
	col.add_theme_constant_override("separation", 8)
	tela.add_child(col)
	var abas := HBoxContainer.new()
	abas.add_theme_constant_override("separation", 6)
	for a in [["mochila", "Mochila"], ["criar", "Criar"], ["recipedia", "Recipedia"]]:
		var b = M.botao(a[1], func(): pass, 16, a[0] == "criar")
		b.custom_minimum_size = Vector2(104, 40)
		abas.add_child(b)
	col.add_child(abas)
	var rol := ScrollContainer.new()
	rol.size_flags_vertical = Control.SIZE_EXPAND_FILL
	rol.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	col.add_child(rol)
	var cont := VBoxContainer.new()
	cont.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cont.add_theme_constant_override("separation", 8)
	rol.add_child(cont)
	M.conteudo = cont
	M.rolagem = rol
	return tela
