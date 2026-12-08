extends SceneTree
# Fotos do cadeado "Travar direção" no joystick e da fileira de ações embaixo do herói (André 2026-12-08).
# Andando, o cadeado aparece em cima do joystick; arrastar o dedo até ele trava; soltar o dedo segue reto; tocar destrava.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/travar-direcao-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func toque(i: int, p: Vector2, apertou: bool) -> void:
	var ev := InputEventScreenTouch.new()
	ev.index = i
	ev.pressed = apertou
	ev.position = p
	m.hud._input(ev)
func arrasta(i: int, p: Vector2) -> void:
	var ev := InputEventScreenDrag.new()
	ev.index = i
	ev.position = p
	m.hud._input(ev)
func _initialize() -> void:
	DisplayServer.window_set_size(Vector2i(1280, 576))
	root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	var h := Vector3(210.0, 0, 140.0)
	m.mov.por_em(Vector3(h.x, m.chao_em(h.x, h.z), h.z), true)
	m.heroi.position = m.mov.posicao()
	m.mov.ry = PI
	m.cam.yaw = PI
	await esperar(60)
	for e in m.inimigos:
		if is_instance_valid(e.no):
			e.no.visible = false
	# dedo no joystick, andando para a frente: o cadeado aparece em cima
	var c := Vector2(220, 440)
	toque(0, c, true)
	for k in 6:
		arrasta(0, c + Vector2(0, -15 * (k + 1)))
		await esperar(2)
	await esperar(30)
	await foto("1-andando-cadeado-em-cima")
	# arrasta até o cadeado
	for k in 8:
		arrasta(0, c + Vector2(0, -90 - 9 * (k + 1)))
		await esperar(1)
	print("arrastou ate o cadeado: travado=", m.hud.trava)
	toque(0, c + Vector2(0, -162), false)
	var p0: Vector3 = m.mov.posicao()
	await esperar(90)
	print("soltou o dedo: travado=", m.hud.trava, " andou=", m.mov.posicao().distance_to(p0))
	await foto("2-travado-sem-dedo")
	toque(1, Vector2(200, 420), true)
	toque(1, Vector2(200, 420), false)
	print("tocou joystick: travado=", m.hud.trava)
	await esperar(30)
	# botões de ação de perto (como perto de NPC, veio e baú): fileira embaixo do herói
	var forca := Mostra.new()
	forca.hud = m.hud
	forca.process_priority = 1000 # depois do main.gd, que esconde o que não está perto de verdade
	root.add_child(forca)
	await esperar(10)
	await foto("3-acoes-embaixo-do-heroi")
	quit()

class Mostra extends Node:
	var hud
	func _process(_d: float) -> void:
		for a in ["falar", "coletar", "bau"]:
			hud.mostrar_botao(a, true)
		hud._arrumar_acoes()
		hud._combate.queue_redraw()
