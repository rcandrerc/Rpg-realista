extends SceneTree
# Maquete do desenho do MEU carrinho e MEU mercante no mapa (minimapa.desenhar_veiculos), sem o mundo nem os modelos.
# (copiada de mercadores-pack-maquete.gd)
# Maquete do desenho dos mercadores de pack no mapa (minimapa.desenhar_mercadores), sem o mundo nem os modelos.
# Uso: xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 --render-thread safe -s ../ferramentas/mapa/mercadores-pack-maquete.gd
# (sem --render-thread safe o xvfb trava no fim; no celular não acontece)
var mm
var tela: Control
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	var stub_src := GDScript.new()
	stub_src.source_code = "extends RefCounted\nvar transporte = {'PK': {'abobora': {'nome': 'Pack de Doce de Abóbora'}}}\nvar P = {'prog': {'carrinho': {'chao': {'x': 420.0, 'z': 260.0}}, 'navio': {'chao': {'x': 880.0, 'z': 380.0}}, 'mochila': [{'k':'rabanete','n':4},{'k':'pedra','n':30},{'k':'lenha','n':12},{'k':'cristal','n':1}]}}\nvar terreno = null\nvar heroi = Node3D.new()\nvar mov = null\n"
	stub_src.reload()
	var stub = stub_src.new()
	mm = load("res://minimapa.gd").new(stub)
	mm.fonte = load("res://fontes/AlegreyaSans-Bold.ttf")
	mm.pack_de = {"k": "abobora", "ox": 0, "oz": 0}
	var R := {"lenha": {"lenha": 20}, "pedra": {"pedra": 18, "cristal": 1}, "horta": {"rabanete": 4, "cenoura": 4, "tomate": 3}, "metal": {"barra_ferro": 3, "barra_cobre": 3}, "peixe": {"lambari": 4, "tilapia": 2, "pedra": 3}, "couro": {"couro": 8, "carne": 2}, "ervas": {"rabanete": 8, "tecido": 4, "fragmento": 2}, "sal": {"pedra": 14, "tilapia": 2, "tecido": 2}}
	var L := [["Fagulha", 15397, 2300, false, "ervas", Vector2(1050, 110)], ["Ônix", 13872, 2100, false, "metal", Vector2(880, 90)], ["Velho Sálvio", 13349, 1900, false, "couro", Vector2(1000, 300)], ["Malaquias", 9724, 1400, false, "metal", Vector2(760, 230)], ["Bartolo", 9051, 0, true, "sal", Vector2(180, 470)], ["Dona Marta", 7843, 900, false, "peixe", Vector2(560, 400)], ["Mestre Pedrão", 6230, 700, false, "pedra", Vector2(420, 260)], ["Seu Joca", 4526, 400, false, "lenha", Vector2(300, 150)], ["Dona Sálvia", 3183, 300, false, "horta", Vector2(150, 300)], ["Seu Abel", 0, 0, false, "abobora", Vector2(640, 160)]]
	var cache := []
	for l in L:
		var rc := []
		var rr: Dictionary = R.get(l[4], {"abobora": 2, "rabanete": 6, "pao_milho": 2})
		for it in rr:
			rc.append([it, mm._tenho_item(it), rr[it]])
		cache.append({"id": l[0], "nome": l[0], "x": l[5].x, "z": l[5].y, "valor": l[1], "n": 0 if l[0] == "Seu Abel" else 1, "metros": l[2], "barco": l[3], "receita": rc})
	mm._merc_cache = []
	mm._merc_t = 1e12
	stub.heroi.position = Vector3(300, 0, 150)
	tela = Control.new()
	tela.size = Vector2(1280, 576)
	root.add_child(tela)
	tela.draw.connect(func():
		tela.draw_rect(Rect2(Vector2.ZERO, tela.size), Color(0.27, 0.36, 0.22))
		mm.desenhar_veiculos(tela, tela.size, func(x: float, z: float) -> Vector2: return Vector2(x, z)))
	tela.queue_redraw()
	for i in 10:
		await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png((OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp") + "/veiculos-meus-maquete.png")
	quit()
