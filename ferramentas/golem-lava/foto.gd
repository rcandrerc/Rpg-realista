extends SceneTree
# Fotos do Golem de Magma (golem de lava, André 2026-12-05) no jogo de verdade, sem servidor: parado de frente, lado e
# costas ao lado da Ruiva, e os golpes, corrida, dano e morte. FOTO_MODELO=pumpkinhulk tira as do golem antigo.
# Uso: FOTO_SAIDA=/pasta FOTO_SEM_LOD=1 xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 --render-thread safe -s ../ferramentas/golem-lava/foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(n: int) -> void:
	for i in n:
		await process_frame
func foto(nome: String) -> void:
	await esperar(4)
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
	print("foto ", nome)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	if OS.get_environment("FOTO_SEM_LOD") != "":
		load("res://lod_malha.gd")._tarefa = 1 << 40
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	await esperar(30)
	for c in m.find_children("*", "CanvasLayer", true, false):
		c.visible = false
	m.set_process(false)
	m.set_physics_process(false)
	var base := Vector3(77.0, 0.0, -8.0)
	base.y = m.terreno.altura(base.x, base.z)
	m.heroi.global_position = base + Vector3(-1.8, 0, 0)
	m.heroi.rotation.y = PI * 0.5
	var mod: String = OS.get_environment("FOTO_MODELO") if OS.get_environment("FOTO_MODELO") != "" else m.MODELO_TIPO["golem"]
	var e = m.criar_inimigo(mod, base + Vector3(1.4, 0, 0), "Golem de Magma  Nv 28")
	e.no.global_position.y = m.terreno.altura(base.x + 1.4, base.z)
	m.empilhar_nomes()
	for x in m.inimigos:
		if x != e and x.no.global_position.distance_to(base) < 30.0:
			x.no.visible = false
	var no: Node3D = e.no
	var an: AnimationPlayer = e.anim
	var alvo := base + Vector3(0, 1.3, 0)
	var vistas := {"1-frente": [0.0, Vector3(0, 0, 1)], "2-lado": [-PI * 0.5, Vector3(0, 0, 1)], "3-costas": [PI, Vector3(0, 0, 1)]}
	for nome in vistas:
		no.rotation.y = vistas[nome][0]
		an.play("parada")
		m.camera.global_position = alvo + vistas[nome][1] * 6.0 + Vector3(0, 0.6, 0)
		m.camera.look_at(alvo)
		await foto(nome)
	no.rotation.y = -PI * 0.5
	m.camera.global_position = alvo + Vector3(1.0, 0.5, 5.5)
	m.camera.look_at(alvo)
	for k in [["4-golpe", "golpe1", 0.45], ["5-soco", "golpe2", 0.4], ["6-andando", "andar", 0.3], ["7-correndo", "corrida", 0.3], ["8-apanhando", "apanhar", 0.3], ["9-morte", "morrer", 0.95]]:
		an.play(k[1])
		an.seek(an.current_animation_length * k[2], true)
		an.pause()
		await foto(k[0])
	quit()
