extends SceneTree
# Fotos do cadeado "Travar direção" (André 2026-12-08): andando, toca no cadeado, solta o joystick e o herói segue reto.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --render-thread safe --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/travar-direcao-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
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
	# estrada aberta (a mesma da foto de mirar veículo), sem monstros na cena
	var h := Vector3(210.0, 0, 140.0)
	m.mov.por_em(Vector3(h.x, m.chao_em(h.x, h.z), h.z), true)
	m.heroi.position = m.mov.posicao()
	m.mov.ry = PI
	m.cam.yaw = PI
	await esperar(60)
	for e in m.inimigos:
		if is_instance_valid(e.no):
			e.no.visible = false
	await foto("0-parado")
	print("parado, botao oculto=", m.hud.botao("travar").oculto)
	# segura o joystick para a frente (como o dedo do André)
	m.hud._toques[0] = "joy"
	m.hud._joy_centro = Vector2(220, 430)
	m.hud._joy_dedo = Vector2(220, 380)
	m.hud.mover = Vector2(0, -1)
	await esperar(40)
	await foto("1-andando-cadeado-aparece")
	print("andando, botao oculto=", m.hud.botao("travar").oculto)
	m.usar("travar")
	# solta o joystick
	m.hud._toques.erase(0)
	m.hud._trava_dedo = -1
	var p0: Vector3 = m.mov.posicao()
	await esperar(90)
	await foto("2-travado-sem-dedo")
	print("travado=", m.hud.trava, " andou=", m.mov.posicao().distance_to(p0))
	# gira a câmera: o caminho não entorta
	m.cam.yaw += 1.0
	var r0: float = m.mov.ry
	await esperar(60)
	print("girou camera: ry antes=", r0, " depois=", m.mov.ry)
	await foto("3-camera-girada-segue-reto")
	# toca no joystick: destrava na hora
	var ev := InputEventScreenTouch.new()
	ev.index = 1
	ev.pressed = true
	ev.position = Vector2(200, 420)
	m.hud._input(ev)
	print("tocou joystick, travado=", m.hud.trava, " mover=", m.hud.mover)
	ev = InputEventScreenTouch.new()
	ev.index = 1
	ev.pressed = false
	ev.position = Vector2(200, 420)
	m.hud._input(ev)
	await esperar(40)
	print("parou vel=", m.mov.velocidade())
	await foto("4-destravado")
	quit()
