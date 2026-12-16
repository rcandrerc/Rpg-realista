extends SceneTree
# Fotos do menu Aparência com as linhas novas Rosto / Íris / Nariz / Boca (André 2026-12-15: "Qd tive tem mostra a
# interface"). Moça e rapaz, cada um com uma escolha diferente. Saída em FOTO_SAIDA (padrão /tmp/menu-rosto).
# xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 --render-thread safe \
#   -s ../ferramentas/aparencia/menu-rosto-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp/menu-rosto"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
	print("foto ", nome)
func apertar(lista: Array, teste: Callable) -> void:
	for par in lista:
		if teste.call(par):
			par[0].emit_signal("pressed")
			return
func _initialize() -> void:
	DirAccess.make_dir_recursive_absolute(saida)
	DisplayServer.window_set_size(Vector2i(1280, 576))
	root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	await esperar(10)
	preload("res://idioma.gd").trocar("pt") # as fotos são para o André (português)
	m.abrir_aparencia()
	await esperar(60)
	var c = m.criador
	# [corpo, rosto (índice na lista, 0 = Original), íris, nariz, boca]
	for caso in [["ruiva", 0, null, null, null], ["ruiva", 3, 3, 5, 4], ["ruiva", 6, 7, 2, 6], ["cabelo_m", 0, null, null, null], ["cabelo_m", 4, 9, 4, 2]]:
		if c.corpo != caso[0]:
			c.corpos_ui[caso[0]].botao.emit_signal("pressed")
			await esperar(60)
		if caso[1] < c.rostos_ui.size():
			c.rostos_ui[caso[1]][0].emit_signal("pressed")
		for k in [["iris", 2], ["nariz", 3], ["boca", 4]]:
			var v = caso[k[1]]
			apertar(c.pecas_ui, func(par): return par[1] == k[0] and par[2] == v)
		await esperar(60)
		var alvo: Control = c.rostos_fl.get_parent().get_child(c.rostos_fl.get_index() - 1)
		c.rolagem.scroll_vertical = int(alvo.position.y) - 10
		await esperar(10)
		await foto("%s-rosto%d-%s-%s-%s-a" % caso)
		var fl_iris: Control = c.pecas_ui[0][0].get_parent()
		c.rolagem.scroll_vertical = int(fl_iris.position.y) - 30
		await esperar(10)
		await foto("%s-rosto%d-%s-%s-%s-b" % caso)
		if caso[0] == "cabelo_m" and caso[1] > 0 and c.penteados_ui.size() > 4:
			c.penteados_ui[4][0].emit_signal("pressed") # um cabelo novo do VRoid
			await esperar(90)
			var pt: Control = c.penteados_fl.get_parent().get_child(c.penteados_fl.get_index() - 1)
			c.rolagem.scroll_vertical = int(pt.position.y) - 10
			await esperar(10)
			await foto("%s-rosto%d-%s-%s-%s-c" % caso)
	quit()
