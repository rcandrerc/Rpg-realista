extends SceneTree
# Botão Sair da dungeon (André 2026-12-14: "fica muito exposto... a gente pode esbarrar sem querer e não tem nenhum botão
# de confirmação"; "somente após matar o boss"). Confere:
# (1) o botão só aparece depois do chefe (main.gd dg_venceu, ligado pelos eventos dg_ranking/dg_bau_pronto em online.gd
#     e desligado quando o selo abre/fecha);
# (2) tocar no botão só abre a pergunta (menu.perguntar_sair_dg); o pedido ao servidor sai só do "Sair da dungeon" dela;
# (3) a pergunta de verdade: o toque que abriu não fecha, "Ficar" fecha sem sair, "Sair da dungeon" manda sair_dg uma vez.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/sair_dungeon.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func esperar(n: int) -> void:
	for i in n:
		await process_frame

func corpo_de(fonte: String, de: String, ate := "\n\t\t\"") -> String:
	var i := fonte.find(de)
	if i < 0:
		return ""
	var f := fonte.find(ate, i + de.length())
	return fonte.substr(i, (f if f > 0 else fonte.length()) - i)

func achar_botao(no: Node, texto: String) -> Button:
	if no is Button and (no as Button).get_meta("pt", "") == texto:
		return no
	for f in no.get_children():
		var b := achar_botao(f, texto)
		if b:
			return b
	return null

func achar_fundo(no: Node) -> ColorRect:
	for f in no.get_children():
		if f is ColorRect and f.get_signal_connection_list("gui_input").size() > 0:
			return f
	return null

func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	var main_gd := FileAccess.get_file_as_string("res://main.gd")
	var online_gd := FileAccess.get_file_as_string("res://online.gd")
	# (1) só depois do chefe
	var mostra := corpo_de(main_gd, "var pode_sair_dg: bool", "hud.mostrar_botao(\"sair_dg\"")
	ok(mostra.contains("dg_venceu and"), "o botão Sair da dungeon depende de o chefe ter caído (dg_venceu)")
	ok(corpo_de(online_gd, "\"dg_ranking\":").contains("m.dg_venceu = true"), "a vitória (dg_ranking) liga o botão")
	ok(corpo_de(online_gd, "\"dg_bau_pronto\":").contains("m.dg_venceu = true"), "o baú pronto (dg_bau_pronto) liga o botão")
	ok(corpo_de(online_gd, "\"caverna\":").contains("m.dg_venceu = false"), "entrar/sair pelo selo desliga o botão")
	# contagem depois de abrir o baú (André 2026-12-14): o evento do servidor mostra quanto falta; o selo fechando apaga
	ok(corpo_de(online_gd, "\"dg_sair\":").contains("dungeon_fim.saida("), "abrir o baú (dg_sair) mostra a contagem de saída")
	ok(corpo_de(online_gd, "\"caverna\":").contains("dungeon_fim.saida(0.0)"), "saindo pelo selo a contagem some")
	# (2) o botão só pergunta
	var acao := corpo_de(main_gd, "\"sair_dg\": #")
	ok(acao.contains("menu.perguntar_sair_dg(") and not acao.contains("rede("), "o toque no botão abre a pergunta e não sai direto")
	# (3) a pergunta de verdade (menu.gd sem o resto do menu, com um main de mentira)
	var falso := GDScript.new()
	falso.source_code = "extends Node\nvar hud := {\"bloqueado\": false}\nvar pedidos := []\nfunc on() -> bool:\n\treturn true\nfunc rede(t: String, _d = null) -> void:\n\tpedidos.append(t)\n"
	falso.reload()
	var mm: Node = falso.new()
	root.add_child(mm)
	var so_pergunta := GDScript.new()
	so_pergunta.source_code = "extends \"res://menu.gd\"\nfunc _ready() -> void:\n\tpass\n"
	so_pergunta.reload()
	var menu = so_pergunta.new(mm)
	root.add_child(menu)
	await esperar(2)
	menu.perguntar_sair_dg(true)
	await esperar(2)
	ok(menu._sair_j != null and mm.hud.bloqueado, "a pergunta abriu e segura o toque do jogo")
	var fundo := achar_fundo(menu._sair_j)
	ok(fundo != null, "a pergunta usa o fundo seguro (menu.fundo_que_fecha)")
	if fundo: # o dedo que tocou no botão chega no fundo logo em seguida (como no celular): não pode fechar nem sair
		for apertou in [true, false]:
			var t := InputEventScreenTouch.new()
			t.position = Vector2(60, 660)
			t.pressed = apertou
			fundo.gui_input.emit(t)
			await esperar(2)
	await esperar(2)
	ok(menu._sair_j != null and mm.pedidos.is_empty(), "o toque que abriu a pergunta não fecha nem sai")
	var ficar := achar_botao(menu._sair_j, "Ficar") if menu._sair_j else null
	ok(ficar != null, "tem o botão Ficar")
	if ficar:
		ficar.pressed.emit()
	await esperar(2)
	ok(menu._sair_j == null and mm.pedidos.is_empty() and not mm.hud.bloqueado, "Ficar fecha a pergunta sem sair")
	menu.perguntar_sair_dg(false)
	await esperar(2)
	var sair := achar_botao(menu._sair_j, "Sair da dungeon") if menu._sair_j else null
	ok(sair != null, "tem o botão Sair da dungeon")
	if sair:
		sair.pressed.emit()
	await esperar(2)
	ok(mm.pedidos == ["sair_dg"], "Sair da dungeon manda o pedido ao servidor uma vez (%s)" % [mm.pedidos])
	ok(menu._sair_j == null, "e a pergunta fecha")
	print("SAIR_DUNGEON %s" % ("ok" if falhas == 0 else "FALHOU"))
	quit(1 if falhas > 0 else 0)
