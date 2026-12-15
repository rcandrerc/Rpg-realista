extends SceneTree
# Veios só perto da câmera (godot-prototipo/trabalho.gd, mundo por pedaços parte 5, André 2026-12-15). Monta os veios
# uma vez do zero (como a primeira abertura, que guarda os prontos), depois anda a câmera pelo mapa e dá teleportes
# usando só os prontos: a cada quadro confere que todo veio a menos de 86 m (onde a pedra some) está montado, que
# nenhum longe ficou, e que o veio esgotado nasce só com o cascalho (e o lugar livre). Falhou: sai com erro.
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/veios_perto.gd
func _initialize() -> void:
	_rodar.call_deferred()

func _rodar() -> void:
	await process_frame
	var mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	var m := {"P": {"dados": {"estamina": {}}}, "mov": {"vazios": {}}, "tempo": 0.0}
	var W = load("res://trabalho.gd").new(m)
	# (fora da cena: o _ready de verdade precisa do jogo inteiro; aqui só a parte dos veios)
	var x0 := INF
	var x1 := -INF
	var z0 := INF
	var z1 := -INF
	for c in mundo.coletaveis:
		if c.tipo != "arvore" and not c.get("solto", false):
			var o := {"id": str(c.id), "tipo": str(c.tipo), "pos": Vector3(float(c.x), float(c.get("y", 0.0)), float(c.z)), "r": float(c.r), "cargas": -1, "volta_ate": -1.0}
			o.ry_veio = float(c.get("ry", 0.0))
			W.veios.append(o)
			x0 = minf(x0, o.pos.x)
			x1 = maxf(x1, o.pos.x)
			z0 = minf(z0, o.pos.z)
			z1 = maxf(z1, o.pos.z)
	# primeira abertura: todos do zero, guardando
	W._guardando = true
	for o in W.veios:
		W._montar_veio(o, o.ry_veio)
	var prontos: Dictionary = W._novos
	W._guardando = false
	W._novos = {}
	for o in W.veios:
		W._soltar_veio(o)
	W._veios_mem = prontos
	# um de cada 5 esgotado (o servidor mandou cargas 0)
	var esg := 0
	for i in W.veios.size():
		if i % 5 == 0:
			W.veios[i].cargas = 0
			W.veios[i].volta_ate = 1e9
			esg += 1
	var falhas := 0
	var pior := 0.0
	var pior_salto := 0.0
	var dt := 1.0 / 30.0
	var passos: Array = []
	var rotas := [[6.0, [Vector3(0, 0, 0), Vector3(x1, 0, z0), Vector3(x0, 0, z0 + 300)]], [40.0, [Vector3(x0, 0, z0 + 300), Vector3(x1, 0, z1), Vector3(x0, 0, z1)]]]
	for rt in rotas:
		var pts: Array = rt[1]
		for s in pts.size() - 1:
			var n := int(pts[s].distance_to(pts[s + 1]) / (float(rt[0]) * dt))
			for i in n:
				passos.append(pts[s].lerp(pts[s + 1], float(i) / n))
	var andando := passos.size()
	for o in [W.veios[0], W.veios[W.veios.size() / 2], W.veios[-1], W.veios[7]]: # teleporte para perto de uma mina
		for i in 10:
			passos.append(o.pos + Vector3(4, 0, 4))
	var t_olhar := 0.0
	var ja_andando := 0
	var ja_inicio := 0
	var quadros := 0
	var tempos: Array = []
	for p0 in passos:
		var p: Vector3 = p0
		p.y += 6.0
		if quadros == andando:
			ja_andando = W.n_veios_ja - ja_inicio
		var t := Time.get_ticks_usec()
		# o mesmo do _process_parte do trabalho.gd
		W.ligar_veio_fila()
		t_olhar -= dt
		if W._veios_cam == null or p.distance_to(W._veios_cam) > 25.0:
			t_olhar = 0.0
		if t_olhar <= 0.0:
			t_olhar = 0.25
			W.olhar_veios(p)
		var ms := (Time.get_ticks_usec() - t) / 1000.0
		if quadros == 0:
			ja_inicio = W.n_veios_ja
		if quadros < andando:
			if quadros > 0:
				pior = maxf(pior, ms)
				tempos.append(ms)
		else:
			pior_salto = maxf(pior_salto, ms)
		quadros += 1
		if quadros % 30 == 0:
			await process_frame
		for o in W.veios:
			var d: float = p.distance_to(o.pos)
			var tem: bool = o.has("no")
			if d < 86.0 and not tem:
				falhas += 1
				if falhas < 10:
					printerr("FALTA veio %s a %.0f m da câmera em %s" % [o.id, d, p])
			if tem and d > W.VEIO_SOLTA + 20.0:
				falhas += 1
				if falhas < 10:
					printerr("SOBROU veio %s a %.0f m" % [o.id, d])
			if tem and W.esgotado(o) != (not o.corpo.visible and o.entulho.visible and m.mov.vazios.has(o.id)):
				falhas += 1
				if falhas < 10:
					printerr("ESTADO veio %s esgotado=%s" % [o.id, W.esgotado(o)])
	var na_cena: int = W.veios.filter(func(o): return o.has("no")).size()
	print("VEIOS_PERTO quadros=%d falhas=%d veios=%d esgotados=%d montados=%d na_cena_no_fim=%d pior_quadro_andando_ms=%.2f pior_salto_ms=%.1f na_hora_andando=%d p99_andando_ms=%.2f" % [quadros, falhas, W.veios.size(), esg, W.n_veios_feitos, na_cena, pior, pior_salto, ja_andando, _p99(tempos)])
	W.free()
	await process_frame
	quit(1 if falhas > 0 else 0)

func _p99(l: Array) -> float:
	if l.is_empty():
		return 0.0
	l.sort()
	return l[int(l.size() * 0.99)]
