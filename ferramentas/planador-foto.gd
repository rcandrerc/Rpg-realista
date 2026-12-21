extends SceneTree
# Fotos do planador Asas de Brasa (André 2026-12-21: deitada EM CIMA da asa, como no ArcheAge): a heroína planando perto
# da corrente de vento da Clareira, de vários lados. Câmera própria (a do jogo fica atrás).
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --render-thread safe --rendering-driver opengl3 \
#   --rendering-method gl_compatibility -s ../ferramentas/planador-foto.gd   (vídeo: FOTO_VIDEO=1 e --fixed-fps 30)
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var cam: Camera3D
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String, lado: Vector3) -> void:
	var h: Vector3 = m.heroi.global_position + Vector3(0, 0.9, 0)
	var b := Basis(Vector3.UP, m.mov.ry)
	cam.global_position = h + b * lado
	cam.look_at(h, Vector3.UP)
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(17.0)
	print("ANIM parede_balanca ", m.heroi_anim.has_animation("parede_balanca"), " mx ", m.heroi_anim.has_animation(String(m.mundo.parado.balanca)))
	m.montar_lobo(false, false) # o jogo sem servidor começa montado: desce do cavalo
	await esperar(30)
	var c: Dictionary = m.mundo.planador.correntes[0]
	var p := Vector3(float(c.x) - 6.0, 0.0, float(c.z))
	p.y = m.terreno.altura(p.x, p.z, 99.0) + 14.0
	m.mov.por_em(p)
	m.mov.y = p.y
	m.mov.ry = -PI * 0.5
	m.mov.chao = false
	m.mov.pulos = 2
	print("ABRIU ", m.mov.abrir_planador())
	cam = Camera3D.new()
	cam.fov = 50.0
	m.add_child(cam)
	cam.current = true
	await esperar(20)
	var asa: Transform3D = m.planador_fx._asa.global_transform.affine_inverse()
	print("MAOS na asa: direita ", asa * m.ponto_mao(), " esquerda ", asa * m.ponto_mao_esq())
	print("ANIM AGORA ", m.heroi_anim.current_animation, " planando ", m.mov.planando)
	await foto("1-lado", Vector3(3.6, 0.6, 0.6))
	await foto("2-tres-quartos-de-tras", Vector3(2.4, 2.6, -3.6))
	await foto("3-de-cima-atras", Vector3(0.0, 4.5, -4.0))
	await foto("4-de-frente", Vector3(1.2, 0.8, 3.8))
	await foto("5-de-baixo", Vector3(1.5, -2.2, 1.5))
	m.hud.mover = Vector2(0.8, 0.2)
	await esperar(25)
	await foto("6-curva", Vector3(0.0, 1.5, -4.5))
	m.hud.mover = Vector2.ZERO
	if OS.get_environment("FOTO_VIDEO") != "":
		await video(p)
	quit()

# vídeo curto (rode com --fixed-fps 30): cai, abre a asa, plana reto, vira para um lado e para o outro, joystick para a
# frente (bico abaixa, mergulha) e para trás (bico sobe, devagar). O joystick é dado em relação ao planador.
func video(p: Vector3) -> void:
	m.mov.fechar_planador()
	m.mov.por_em(p + Vector3(0, 22.0, 0))
	m.mov.y = p.y + 22.0
	m.mov.ry = -PI * 0.5
	m.mov.chao = false
	m.mov.pulos = 2
	var olho := Vector3.ZERO
	var partes := [[0, 60, "", 0.0, 0.0], [60, 125, "joystick para a DIREITA", -PI * 0.5, 1.0], [125, 140, "solto", 0.0, 0.0],
		[140, 205, "joystick para a ESQUERDA", PI * 0.5, 1.0], [205, 220, "solto", 0.0, 0.0],
		[220, 290, "joystick para a FRENTE: bico abaixa, mais rápido", 0.0, 1.0], [290, 305, "solto", 0.0, 0.0],
		[305, 380, "joystick para TRÁS: bico sobe, devagar, cai devagar", PI, 1.0], [380, 400, "solto", 0.0, 0.0]]
	for i in 345:
		if i == 12:
			m.mov.abrir_planador()
		m.hud.mover = Vector2.ZERO
		for q in partes:
			if i >= int(q[0]) and i < int(q[1]):
				if float(q[4]) > 0.0:
					var a: float = m.mov.ry + float(q[3])
					var w := Vector3(sin(a), 0, cos(a)).rotated(Vector3.UP, -float(m.cam.yaw))
					m.hud.mover = Vector2(w.x, w.z) * float(q[4])
		await process_frame
		if i % 30 == 0:
			print("V %d vel %.1f desce %.1f arf %.2f giro %.2f rola %.2f bico %.2f y %.1f" % [i, Vector2(m.mov.vx, m.mov.vz).length(), -m.mov.vy, m.mov.arfagem, m.mov.giro, m.planador_fx._rola, m.planador_fx._bico, m.mov.y])
		var h: Vector3 = m.heroi.global_position + Vector3(0, 0.9, 0)
		var quer: Vector3 = h + Basis(Vector3.UP, m.mov.ry) * (Vector3(1.6, 1.3, -3.8) if i < 212 else Vector3(4.2, 0.4, 0.3)) # frente/trás: de lado, para ver o bico
		olho = quer if i == 0 else olho.lerp(quer, 0.12)
		cam.global_position = olho
		cam.look_at(h, Vector3.UP)
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_jpg(saida + "/v_%03d.jpg" % i, 0.9)
