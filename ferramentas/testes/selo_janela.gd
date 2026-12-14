extends SceneTree
# Janela do selo da dungeon (André 2026-12-14): o toque no botão do selo abre a janela e ela NÃO pode fechar sozinha.
# 14/12 19h André: "quando eu chego lá para clicar o botão... o menu não aparece mais": no celular o mesmo dedo que
# apertou o botão chegava no fundo escuro da janela recém-aberta (clique de mouse emulado) e fechava na hora.
# Aqui: (1) o botão "selo" do main.gd abre a janela (menu.perguntar_selo) e ela usa o fundo seguro; (2) o fundo seguro
# não fecha com o toque que abriu (touch + mouse emulado, no mesmo instante); (3) fecha com um toque novo fora depois.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/selo_janela.gd   (CI: scripts-godot.yml)
const Menu = preload("res://menu.gd")
var falhas := 0
var fechou := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

var fundo: ColorRect
# o toque chega no fundo como no celular: o ScreenTouch e o clique de mouse emulado do mesmo dedo (no --headless o Godot não
# entrega toque à interface, então o evento vai direto no gui_input do fundo, que é onde o defeito estava)
func toque(p: Vector2, apertou: bool) -> void:
	var t := InputEventScreenTouch.new()
	t.index = 0
	t.position = p
	t.pressed = apertou
	if fundo:
		fundo.gui_input.emit(t)
	var mo := InputEventMouseButton.new() # o clique emulado do mesmo dedo
	mo.button_index = MOUSE_BUTTON_LEFT
	mo.position = p
	mo.global_position = p
	mo.pressed = apertou
	if fundo:
		fundo.gui_input.emit(mo)

func esperar(n: int) -> void:
	for i in n:
		await process_frame

func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	# (1) o caminho do botão até a janela, no código (sem o jogo inteiro)
	var main_gd := FileAccess.get_file_as_string("res://main.gd")
	var menu_gd := FileAccess.get_file_as_string("res://menu.gd")
	var i := main_gd.find("\"selo\":")
	ok(i >= 0 and main_gd.substr(i, 400).contains("menu.perguntar_selo(cs)"), "o botão do selo (main.gd) abre a janela menu.perguntar_selo")
	var f := menu_gd.find("func perguntar_selo(")
	var fim := menu_gd.find("\nfunc ", f + 10)
	var corpo := menu_gd.substr(f, fim - f)
	ok(f >= 0 and corpo.contains("fundo_que_fecha(fechar_selo)"), "a janela do selo usa o fundo que não fecha com o toque que abriu")
	ok(not corpo.contains("gui_input"), "a janela do selo não tem outro fundo que fecha ao tocar")
	# (2) e (3) o fundo de verdade, com toque de verdade
	var camada := CanvasLayer.new()
	root.add_child(camada)
	await esperar(2)
	var p := Vector2(100, 600) # fora da caixa da janela, no fundo escuro
	fundo = Menu.fundo_que_fecha(func(): fechou += 1)
	camada.add_child(fundo)
	toque(p, true) # o dedo que apertou o botão do selo ainda está na tela quando a janela nasce
	await esperar(2)
	toque(p, false)
	await esperar(3)
	toque(p, true) # um toque logo em seguida (o dedo tremeu) também não fecha
	await esperar(2)
	toque(p, false)
	await esperar(3)
	ok(fechou == 0, "o toque que abriu a janela não fecha ela (fechou %d vez)" % fechou)
	await create_timer(Menu.SELO_SEGURA / 1000.0 + 0.1).timeout
	toque(p, true)
	await esperar(2)
	toque(p, false)
	await esperar(3)
	ok(fechou == 1, "um toque novo fora da janela fecha ela (fechou %d vez)" % fechou)
	print("SELO_JANELA %s" % ("ok" if falhas == 0 else "FALHOU"))
	quit(1 if falhas > 0 else 0)
