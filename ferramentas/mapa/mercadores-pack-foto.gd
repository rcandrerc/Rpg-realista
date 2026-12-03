extends SceneTree
# Foto dos mercadores de pack no mapa (André 2026-12-03): herói com um pack do Seu Abel nas costas, o mapa abre com
# cada mercador, o valor e a distância; tocar num deles já começa o "Ir para". Jogo de verdade, sem servidor.
# Uso: FOTO_SAIDA=/pasta xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 --render-thread safe -s ../ferramentas/mapa/mercadores-pack-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(nome: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + nome + ".png")
func tocar(p: Vector2) -> void:
	for solta in [false, true]:
		var ev := InputEventScreenTouch.new()
		ev.index = 0
		ev.position = p
		ev.pressed = not solta
		Input.parse_input_event(ev)
		await esperar(2)
func _initialize() -> void:
	root.size = Vector2i(1280, 576)
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	load("res://idioma.gd").trocar("pt")
	var abel = null
	for o in m.npcs:
		if o.funcao == "pack" and str(o.nome).begins_with("Seu Abel"):
			abel = o
	if abel == null:
		for o in m.npcs:
			if o.funcao == "pack":
				abel = o
				break
	var k := str(abel.info.get("merch", ""))
	m.heroi.position = abel.no.position + Vector3(3, 0, 0)
	m.P.prog["pack"] = {"k": k, "ox": abel.no.position.x, "oz": abel.no.position.z}
	await esperar(30)
	m.minimapa.abrir()
	var m3 = m.minimapa.mapa3d
	for i in 600:
		await esperar(1)
		if m3.pronto:
			break
	m3.lista_aberta = false
	var lista: Array = m.minimapa.mercadores_pack()
	print("mercadores: ", lista.size())
	for d in lista:
		print("  ", d.nome, " ", d.valor, " ouro ", int(d.metros), " m barco=", d.barco, " n=", d.n)
	var r := Rect2(Vector2(m.heroi.position.x, m.heroi.position.z), Vector2.ZERO)
	for d in lista:
		r = r.expand(Vector2(float(d.x), float(d.z)))
	m3.ver_area(r)
	await esperar(120)
	m3.marcas.queue_redraw()
	await esperar(5)
	await foto("1-mapa-mercadores")
	# toca no primeiro que dá para ir
	for d in lista:
		if d.barco or int(d.n) == 0:
			continue
		var q: Vector2 = m3._em(float(d.x), float(d.z), 8.0)
		if q.x < 0 or q.y < 0 or q.x > m3.size.x or q.y > m3.size.y:
			continue
		print("tocando em ", d.nome, " ", q)
		await tocar(m3.get_global_rect().position + q)
		break
	await esperar(10)
	print("mapa aberto: ", m.minimapa.aberto, " rota ativa: ", m.rota.ativo, " pontos: ", m.rota.caminho.size())
	await esperar(60)
	await foto("2-indo")
	quit()
