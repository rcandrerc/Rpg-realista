extends SceneTree
# Fotos dos passes das dungeons na bancada (André 2026-12-14) e do colar na bigorna.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 \
#   --render-thread safe -s ../ferramentas/passes-bancada-foto.gd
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
	P.prog.mochila = [{"k": "fragmento", "n": 62}, {"k": "selo_partido", "n": 6}, {"k": "barra_aco", "n": 9}, {"k": "couro", "n": 14}, {"k": "tecido", "n": 9},
		{"k": "cristal", "n": 7}, {"k": "passe_velados", "n": 1}, {"k": "colar", "r": 1}, {"k": "selo_epico", "n": 1}, {"k": "barra_ferro", "n": 6}]
	for qual in ["bancada-grupos", "bancada-passes", "bigorna-colar"]:
		var est := "bigorna" if qual == "bigorna-colar" else "bancada"
		falso.construcao = _fake("extends Node\nvar D\nfunc estacao_perto(t): return '%s' in t\nfunc minha_fornalha_perto(): return ''\nfunc dados_criar(k): return D.get('construcoes', {}).get(k, D.get('ferramentas', {}).get(k, {}))\nfunc motivo_criar(k): return ''\nfunc estacao_da_receita(R): return '%s'\n" % [est, est])
		falso.construcao.D = P.dados
		falso.trabalho = _fake("extends Node\nfunc perto_oficina(p): return p == '%s'\n" % ("fer" if est == "bigorna" else "alf"))
		var M = load("res://menu.gd").new(falso)
		M.m = falso
		falso.menu = M
		var tela := _moldura(M)
		root.add_child(tela)
		M.est_criar = est
		M.grupos_abertos = {"passes": true} if qual == "bancada-passes" else ({"armaduras": true} if qual == "bigorna-colar" else {})
		M.busca_criar = "colar" if qual == "bigorna-colar" else ""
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
