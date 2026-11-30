extends SceneTree
# Fotos do mato de longe (André 2026-11-30: "dá pra ver o mapa logo a uns 10 metros sem grama, e enquanto eu tô
# caminhando a grama vai aparecendo"), sem servidor: o herói parado num campo aberto, câmera do jogo atrás dele, Alta.
# Mede também chamadas de desenho e triângulos (a mesma cena antes e depois).
# Uso: FOTO_SAIDA=/pasta FOTO_NOME=depois FOTO_X=40 FOTO_Z=20 FOTO_YAW=0 xvfb-run -a godot --path godot-prototipo \
#   --rendering-driver opengl3 -s ../ferramentas/mato-longe-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var nome := OS.get_environment("FOTO_NOME") if OS.get_environment("FOTO_NOME") != "" else "mato"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(n: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + n + ".png")
	var cham := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
	var tri := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)
	print("foto ", n, " chamadas ", cham, " triangulos ", tri)
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	if m.grafico:
		m.grafico.auto = false
		m.grafico.nivel = 2
	var x := float(OS.get_environment("FOTO_X")) if OS.get_environment("FOTO_X") != "" else 40.0
	var z := float(OS.get_environment("FOTO_Z")) if OS.get_environment("FOTO_Z") != "" else 20.0
	var yaw := float(OS.get_environment("FOTO_YAW")) if OS.get_environment("FOTO_YAW") != "" else 0.0
	for vez in 3: # o progresso guardado pode pôr o herói de volta onde estava: repete
		m.mov.por_em(Vector3(x, 0, z))
		m.heroi.position = m.mov.posicao()
		m.cam.yaw = yaw
		m.cam.colocar(m.heroi.position)
		await esperar(150) # o mato nasce aos poucos (1 ms por quadro)
	print("heroi em ", m.heroi.position)
	if OS.get_environment("FOTO_VIDEO") != "": # andando para a frente: quadros para um vídeo curto (o mato aparecendo)
		var frente := Vector3(sin(yaw), 0, cos(yaw)) * -1.0
		for q in 90:
			m.mov.por_em(Vector3(x, 0, z) + frente * 0.25 * q)
			m.heroi.position = m.mov.posicao()
			m.cam.colocar(m.heroi.position)
			await esperar(1)
			await foto("%s-v%03d" % [nome, q])
		quit()
		return
	await foto(nome)
	# perto da câmera, no chão: o "corte" onde o mato acaba aparece melhor mais baixo
	m.cam.zoom(0.6)
	await esperar(60)
	await foto(nome + "-perto")
	quit()
