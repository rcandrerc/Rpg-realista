extends SceneTree
# Fotos do castelo do clã (André 2026-12-01): a ponta da empena embaixo do telhado (frente e fundo) e o telhado que fica
# quando o herói entra; e o que o modo Desmontar mira dentro do castelo com um palete lá dentro.
# Dados: node ferramentas/castelo-telhado-dados.mjs /tmp/castelo.json
# Uso: CASTELO_JSON=/tmp/castelo.json FOTO_SAIDA=/pasta FOTO_NOME=depois xvfb-run -a godot --path godot-prototipo --rendering-driver opengl3 -s ../ferramentas/castelo-telhado-foto.gd
var m
var saida := OS.get_environment("FOTO_SAIDA") if OS.get_environment("FOTO_SAIDA") != "" else "/tmp"
var nome := OS.get_environment("FOTO_NOME") if OS.get_environment("FOTO_NOME") != "" else "castelo"
func esperar(k: int) -> void:
	for i in k:
		await process_frame
func foto(n: String) -> void:
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(saida + "/" + n + ".png")
	print("FOTO ", n)
func _initialize() -> void:
	root.size = Vector2i(1280, 720)
	var D: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("CASTELO_JSON")))
	m = load("res://main.tscn").instantiate()
	root.add_child(m)
	await esperar(90)
	if m.online and m.online.has_method("esconder_login"):
		m.online.esconder_login()
	if m.get("dia") != null:
		m.dia.ajustar(11.0)
	m.online.meu_id = "A"
	m.online.ligado = true
	var S: Dictionary = D.salao
	var sx := float(S.x)
	var sz := float(S.z)
	m.mov.por_em(Vector3(sx, 0, sz + 16.0))
	m.heroi.position = m.mov.posicao()
	m.construcao.do_servidor_lotes(D.lotes)
	await esperar(20)
	m.base_cla.do_servidor(D.bases)
	await esperar(200)
	var y: float = m.base_cla._chao(sx, sz)
	# fora: frente e fundo, olhando a empena embaixo do telhado
	# câmera própria da foto (a do jogo segue o herói)
	var fc := Camera3D.new()
	fc.fov = 60.0
	fc.far = 600.0
	m.add_child(fc)
	fc.make_current()
	var foco := Vector3(sx, y + 6.0, sz)
	for v in [[Vector3(0, 9, 30), "-frente"], [Vector3(0, 9, -30), "-fundo"], [Vector3(22, 16, 24), "-lado"]]:
		fc.position = foco + v[0]
		fc.look_at(foco)
		await esperar(40)
		await foto(nome + v[1])
	if D.get("arco") is Dictionary: # o muro de pedra com o Arco do Muro, de fora
		var A: Dictionary = D.arco
		var fa := Vector3(float(A.x), y + 2.0, float(A.z))
		for v in [[Vector3(-4, 3, 12), "-arco"], [Vector3(-14, 9, 16), "-muro"]]:
			fc.position = fa + v[0]
			fc.look_at(fa)
			await esperar(40)
			await foto(nome + v[1])
	# dentro: o herói no meio do castelo, a câmera de fora (o telhado tem que ficar)
	m.mov.por_em(Vector3(sx, 0, sz))
	m.heroi.position = m.mov.posicao()
	await esperar(30)
	fc.position = foco + Vector3(22, 16, 24)
	fc.look_at(foco)
	await esperar(40)
	await foto(nome + "-heroi-dentro")
	for Sl in m.base_cla._saloes:
		var tel = Sl.no.get_node_or_null("telhado_galpao")
		print("TELHADO visivel com o heroi dentro: ", tel.visible if tel else "sem no", " castelo ", Sl.get("castelo"))
	# modo Desmontar mirando dentro do castelo (meio, perto das paredes e no palete)
	m.construcao.abrir()
	await esperar(5)
	m.construcao.escolher("desmontar")
	var pal = null
	for L in m.construcao.lotes.values():
		for p in L.pecas:
			if str(p.k) == "palete":
				pal = p
	var alvos := [["meio", Vector3(sx, y, sz)], ["parede", Vector3(sx + 7.0, y, sz)], ["frente", Vector3(sx, y, sz + 7.5)]]
	if pal != null:
		alvos.append(["palete", Vector3(float(pal.x), y, float(pal.z))])
	for a in alvos:
		m.construcao.mira = a[1]
		m.construcao._atualizar_mira()
		print("DESMONTAR ", a[0], " -> ", m.construcao.alvo)
	quit()
