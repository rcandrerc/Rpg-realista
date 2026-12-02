extends SceneTree
# Fotos da zona segura da área inicial (André 2026-12-02): mapa 3D, mapa 2D e minimapa com a borda verde.
# Uso: FOTO_SAIDA=/pasta FOTO_SEM_LOD=1 xvfb-run -a godot --path godot-prototipo --rendering-driver vulkan -s ../ferramentas/zona-inicial/foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
	print("foto ", nome)
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	if OS.get_environment("FOTO_SEM_LOD") != "":
		load("res://lod_malha.gd")._tarefa = 1 << 40
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	# FOTO_SO_2D: sem o mapa 3D (no Linux sem placa de vídeo a maquete passa da memória); fotos do mapa 2D e do minimapa
	var so_2d := OS.get_environment("FOTO_SO_2D") != ""
	if so_2d:
		for i in 600:
			await process_frame
			if m.minimapa != null and m.minimapa.mapa3d != null:
				break
		if m.minimapa != null and m.minimapa.mapa3d != null:
			m.minimapa.mapa3d.queue_free()
			m.minimapa.mapa3d = null
			m.minimapa.modo_3d = false
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(10.0)
	load("res://idioma.gd").trocar("pt")
	m.P.prog["hist"] = {"p": 99, "ac": false, "n": 0}
	# o herói perto do Rio dos Juncos, ao lado do Juncal: o minimapa mostra a borda
	m.heroi.position = Vector3(585.0, m.heroi.position.y, 40.0)
	await esperar(60)
	await foto("3-minimapa-perto-do-rio")
	m.minimapa.abrir()
	if so_2d: # mapa 2D: a área inicial inteira, depois perto do Rio Claro
		var mm = m.minimapa
		for par in [[Vector2(130.0, -40.0), 0.3, "1-mapa-2d"], [Vector2(-250.0, 60.0), 1.6, "2-mapa-2d-perto-rio-claro"]]:
			mm.zoom = par[1]
			mm.zoom_alvo = par[1]
			mm.foco = par[0]
			mm.foco_alvo = par[0]
			await esperar(30)
			mm.marcas_mapa.queue_redraw()
			await esperar(5)
			await foto(par[2])
		quit()
		return
	var m3 = m.minimapa.mapa3d
	for i in 900:
		await esperar(1)
		if m3.pronto:
			break
	m3.nevoa_no_mapa = false
	m3.foco = Vector3(130.0, 0.0, -40.0)
	m3.dist_alvo = float(OS.get_environment("FOTO_DIST")) if OS.get_environment("FOTO_DIST") != "" else 1500.0
	await esperar(120)
	m3.marcas.queue_redraw()
	await esperar(5)
	await foto("1-mapa-3d")
	m3.dist_alvo = 700.0
	m3.foco = Vector3(-120.0, 0.0, 40.0)
	await esperar(90)
	m3.marcas.queue_redraw()
	await esperar(5)
	await foto("2-mapa-3d-perto-rio-claro")
	quit()
