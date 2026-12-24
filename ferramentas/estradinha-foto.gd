extends SceneTree
# Fotos da estradinha das cidades: a chegada dela na estrada do mundo e as árvores de enfeite em cima dela (André
# 2026-12-24). Sem servidor. FOTO_SAIDA = pasta; FOTO_BASES = json com a lista do aviso 'bases' (shared/base.js dadosBase).
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func ir(x: float, z: float) -> void:
	m.mov.por_em(Vector3(x, -999.0, z), false)
	m.heroi.position = m.mov.posicao()
	m.cam.colocar(m.heroi.position)
func vista(nome: String, x: float, z: float, yaw: float, pitch: float, dist: float) -> void:
	ir(x, z)
	m.cam.yaw = yaw
	m.cam.pitch = pitch
	m.cam.dist = dist
	await esperar(90)
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_jpg(saida + "/" + nome + ".jpg", 0.9)
	print("foto ", nome)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(60)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	var lista: Array = JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("FOTO_BASES")))
	m.base_cla.do_servidor({"lista": lista, "meu": "", "amigas": []})
	for i in lista.size():
		var e: Array = m.base_cla._ruas[str(lista[i].k)]
		var fim: Vector3 = e[-1]
		var antes: Vector3 = e[-5]
		var yaw := atan2(antes.x - fim.x, antes.z - fim.z) # a câmera olha da estrada para a cidade e o contrário
		ir(fim.x, fim.z)
		await esperar(120)
		await vista("%d-boca-a" % i, fim.x, fim.z, yaw, 0.6, 14.0)
		await vista("%d-boca-b" % i, fim.x, fim.z, yaw + PI, 0.6, 14.0)
		var meio: Vector3 = e[e.size() * 2 / 3]
		await vista("%d-meio" % i, meio.x, meio.z, yaw, 0.35, 12.0)
	quit()
