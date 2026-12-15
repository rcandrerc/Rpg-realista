extends SceneTree
# Chão de perto só perto da câmera (godot-prototipo/mundo_terreno.gd, André 2026-12-08: "carrega só o que o jogador vê,
# com uma margem"). Anda a câmera pelo mundo inteiro (a pé, a cavalo e de barco rápido) e dá saltos de teleporte;
# a cada quadro confere que todo pedaço que devia estar na tela (centro a menos de PERTO + 20 m, onde a malha some)
# já está montado, que nenhum pedaço longe ficou na cena e que a malha montada na linha de fundo é a mesma conta de
# _arrays_perto. Falhou: sai com erro (o CI barra).
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/chao_perto.gd
func _initialize() -> void:
	_rodar.call_deferred()

func _rodar() -> void:
	await process_frame
	var mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	var T = load("res://terreno.gd").new(mundo)
	var base := Node3D.new()
	root.add_child(base)
	var cam := Camera3D.new()
	base.add_child(cam)
	cam.position = Vector3(0, 5, 0)
	cam.current = true
	var MT = load("res://mundo_terreno.gd").new(T)
	base.add_child(MT)
	MT.set_process(false)
	await process_frame
	var g: Dictionary = T.mundo_g
	var x0: float = g.x0
	var z0: float = g.z0
	var x1: float = x0 + (int(g.nx) - 1) * float(g.passo)
	var z1: float = z0 + (int(g.nz) - 1) * float(g.passo)
	# os pedaços com chão de perto (a conta inteira, uma vez)
	var com_chao := {}
	for pj in range(0, int(g.nz) - 1, MT.PEDACO):
		for pi in range(0, int(g.nx) - 1, MT.PEDACO):
			var r: Array = MT._arrays_perto(MT._retrato(g), pi, pj)
			if not r.is_empty():
				var vs: PackedVector3Array = r[0]
				var cx := AABB(vs[0], Vector3.ZERO)
				for v in vs:
					cx = cx.expand(v)
				com_chao[Vector2i(pi, pj)] = [vs.size(), cx.get_center()] # o centro de onde o motor mede o alcance
	var falhas := 0
	var quadros := 0
	var pior := 0.0
	var pior_salto := 0.0
	var dt := 1.0 / 30.0
	var n_longe_min := 1 << 30
	var rotas := [
		[6.0, [Vector3(0, 0, 0), Vector3(x1 - 50, 0, z0 + 50), Vector3(x0 + 50, 0, z0 + 400)]],
		[40.0, [Vector3(x0 + 50, 0, z0 + 400), Vector3(x1 - 50, 0, z1 - 400), Vector3(x0 + 50, 0, z1 - 50)]],
	]
	# teleportes: totem, volta à vila, entrada noutro continente
	var saltos := [Vector3(0, 0, 0), Vector3(x1 - 100, 0, z1 - 100), Vector3(x0 + 120, 0, z0 + 120), Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2)]
	var passos: Array = []
	for rt in rotas:
		var pts: Array = rt[1]
		for s in pts.size() - 1:
			var n := int(pts[s].distance_to(pts[s + 1]) / (float(rt[0]) * dt))
			for i in n:
				passos.append(pts[s].lerp(pts[s + 1], float(i) / n))
	var andando := passos.size() # daqui em diante são saltos: o pedaço da tela monta na hora (atrás do teleporte)
	for p in saltos:
		for i in 10:
			passos.append(p)
	for p0 in passos:
		var p: Vector3 = p0
		p.y = T.altura(p.x, p.z) + 6.0
		cam.position = p
		var t := Time.get_ticks_usec()
		MT._process(dt)
		var ms := (Time.get_ticks_usec() - t) / 1000.0
		if quadros > 0 and quadros < andando:
			pior = maxf(pior, ms)
		elif quadros >= andando:
			pior_salto = maxf(pior_salto, ms)
		quadros += 1
		if quadros % 30 == 0:
			await process_frame
		for k in com_chao:
			var d: float = p.distance_to(com_chao[k][1])
			var n = MT._perto.get(k)
			if d < MT.PERTO + 20.0 and n == null:
				falhas += 1
				if falhas < 10:
					printerr("FALTA pedaço %s a %.0f m da câmera em %s" % [k, d, p])
			if n != null and d > MT.SOLTA + 20.0: # confere a cada OLHAR_CADA s: a 40 m/s anda 8 m entre uma e outra
				falhas += 1
				if falhas < 10:
					printerr("SOBROU pedaço %s a %.0f m" % [k, d])
			if n != null and (n.mesh as ArrayMesh).surface_get_array_len(0) != int(com_chao[k][0]):
				falhas += 1
				printerr("MALHA DIFERENTE pedaço %s" % [k])
		# chão de longe e mar (parte 4): aparecem até LONGE m do centro da caixa
		for nome in MT._longe:
			var e: Array = MT._longe[nome]
			var d: float = p.distance_to(e[5])
			if d < MT.LONGE and e[6] == null:
				falhas += 1
				if falhas < 10:
					printerr("FALTA longe %s a %.0f m da câmera em %s" % [nome, d, p])
			if e[6] != null and d > MT.SOLTA_L + 20.0:
				falhas += 1
				if falhas < 10:
					printerr("SOBROU longe %s a %.0f m" % [nome, d])
			if e[6] != null and (e[6].mesh as ArrayMesh).surface_get_array_len(0) != (e[0] as PackedVector3Array).size():
				falhas += 1
				printerr("MALHA DIFERENTE longe %s" % [nome])
		if quadros >= andando:
			n_longe_min = mini(n_longe_min, MT.get_children().filter(func(c): return str(c.name).begins_with("ChaoLonge_") or str(c.name).begins_with("Mar_")).size())
	print("CHAO_LONGE malhas=%d nascidas=%d menor_na_cena_nos_saltos=%d" % [MT._longe.size(), MT.n_longe_feitos, n_longe_min])
	print("CHAO_PERTO quadros=%d falhas=%d pior_quadro_andando_ms=%.2f pior_salto_ms=%.1f pedacos_com_chao=%d montados=%d" % [quadros, falhas, pior, pior_salto, com_chao.size(), MT.n_perto_feitos])
	base.queue_free()
	await process_frame
	quit(1 if falhas > 0 else 0)
