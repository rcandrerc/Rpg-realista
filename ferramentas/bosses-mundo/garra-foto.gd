extends SceneTree
# Fotos da Garra do Abismo (boss de mundo Nv 62 na Ilha do Meio, André 2026-11-30): o Imp Chefe gigante e roxo na
# arena, com a Ruiva do lado para ver o tamanho. Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo
# --rendering-driver opengl3 -s ../ferramentas/bosses-mundo/garra-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(15.5)
	m.P.prog["nivel"] = 62 # a Ilha do Meio abre no Nv 50 (névoa): herói no nível do boss
	var A := Vector3(360.0, 0, 656.0)
	var p := Vector3(A.x - 21.0, 0, A.z + 1.0) # fora da arena (r 14): lá dentro ele derruba o herói na hora
	m.mov.por_em(Vector3(p.x, m.chao_em(p.x, p.z), p.z), true)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
	await esperar(300)
	m.mov.por_em(Vector3(p.x, m.chao_em(p.x, p.z), p.z), true) # o jogo põe o herói no totem ao abrir: põe de novo
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
	await esperar(120)
	print("herói em ", m.heroi.position)
	var boss = null
	for e in m.inimigos:
		if str(e.get("boss", "")) == "garra_abismo" and e.get("no") != null:
			boss = e
	print("boss: ", boss != null)
	if boss != null:
		var b: Vector3 = boss.no.global_position
		print("boss em ", b, " escala ", boss.no.scale)
		m.heroi.look_at(Vector3(b.x, m.heroi.position.y, b.z), Vector3.UP, true)
	# câmera própria olhando o boss (a do herói segue a Ruiva, que fica fora da arena)
	var cam := Camera3D.new()
	root.add_child(cam)
	cam.fov = 55.0
	var b2: Vector3 = boss.no.global_position if boss != null else A
	var poses := [["garra-1-com-ruiva", Vector3(-15.0, 5.0, 4.0), 2.0], ["garra-2-perto", Vector3(-7.5, 2.2, 3.0), 2.4], ["garra-3-lado", Vector3(2.0, 3.5, -9.0), 2.2]]
	for P in poses:
		cam.global_position = b2 + P[1]
		cam.look_at(b2 + Vector3(0, P[2], 0) - Vector3(P[1].x, 0, P[1].z) * (0.35 if P[0] == "garra-1-com-ruiva" else 0.0), Vector3.UP)
		cam.make_current()
		await esperar(40)
		await foto(P[0])
	quit()
