extends SceneTree
# Cenário só perto da câmera (godot-prototipo/cenario.gd, André 2026-12-08: "carrega só o que o jogador vê, com uma
# margem"). Anda a câmera pelo mundo (a pé e a 40 m/s) e dá saltos de teleporte; a cada quadro confere que todo
# quadrado com alguma peça a menos de VE_MAX m da câmera (o alcance mais longo do cenário) já está montado e que nenhum
# longe ficou; mede o pior quadro andando. Falhou: sai com erro (o CI barra).
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/cenario_perto.gd
class Principal extends Node3D:
	var mundo: Dictionary
	var terreno
	var folhas: Array = []
	func pintar(_raiz: Node, _personagem: bool, _ruivo := false) -> void:
		pass

func _initialize() -> void:
	_rodar.call_deferred()

func _rodar() -> void:
	await process_frame
	var m := Principal.new()
	m.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	m.terreno = load("res://terreno.gd").new(m.mundo)
	root.add_child(m)
	var cam := Camera3D.new()
	m.add_child(cam)
	cam.position = Vector3(0, 5, 0)
	cam.current = true
	var t0 := Time.get_ticks_usec()
	var C = load("res://cenario.gd").new(m)
	m.add_child(C)
	print("CENARIO_PERTO ready_ms=%.1f celulas=%d" % [(Time.get_ticks_usec() - t0) / 1000.0, C._celulas.size()])
	C.set_process(false)
	await process_frame
	# onde está cada peça (o mesmo chão que o cenário usa), por quadrado
	var pecas := {} # Vector2i -> [Vector3]
	var CEN: Dictionary = m.mundo.get("cenario", {})
	for lista in [CEN.get("pecas", []), CEN.get("enfeites", [])]:
		for p in lista:
			var c := Vector2i(floori(float(p.x) / C.PEDACO), floori(float(p.z) / C.PEDACO))
			if not pecas.has(c):
				pecas[c] = []
			pecas[c].append(Vector3(float(p.x), m.terreno.relevo(float(p.x), float(p.z)), float(p.z)))
	var g: Dictionary = m.terreno.mundo_g
	var x0: float = g.x0
	var z0: float = g.z0
	var x1: float = x0 + (int(g.nx) - 1) * float(g.passo)
	var z1: float = z0 + (int(g.nz) - 1) * float(g.passo)
	var dt := 1.0 / 30.0
	var passos: Array = []
	for rt in [[6.0, [Vector3(0, 0, 0), Vector3(220, 0, 200), Vector3(-60, 0, 120), Vector3(x1 - 60, 0, z0 + 60)]], [40.0, [Vector3(x1 - 60, 0, z0 + 60), Vector3(x0 + 60, 0, z1 - 60), Vector3(0, 0, 0)]]]:
		var pts: Array = rt[1]
		for s in pts.size() - 1:
			var n := int(pts[s].distance_to(pts[s + 1]) / (float(rt[0]) * dt))
			for i in n:
				passos.append(pts[s].lerp(pts[s + 1], float(i) / n))
	var andando := passos.size()
	for p in [Vector3(150, 0, 100), Vector3(x1 - 100, 0, z1 - 100), Vector3(0, 0, 0)]:
		for i in 8:
			passos.append(p)
	var falhas := 0
	var pior := 0.0
	var pior_salto := 0.0
	var q := 0
	for p0 in passos:
		var p: Vector3 = p0
		p.y = m.terreno.altura(p.x, p.z) + 6.0
		cam.position = p
		var t := Time.get_ticks_usec()
		C._process(dt)
		var ms := (Time.get_ticks_usec() - t) / 1000.0
		if q > 0 and q < andando:
			pior = maxf(pior, ms)
		elif q >= andando:
			pior_salto = maxf(pior_salto, ms)
		q += 1
		if q % 30 == 0:
			await process_frame
		for c in pecas:
			var perto := INF
			for v in pecas[c]:
				perto = minf(perto, p.distance_to(v))
			if perto < C.VE_MAX and not C._montadas.has(c):
				falhas += 1
				if falhas < 10:
					printerr("FALTA quadrado %s (peça a %.0f m) em %s" % [c, perto, p])
			if C._montadas.has(c) and Vector2(p.x, p.z).distance_to(C._meio(c)) > C.SOLTA + 20.0:
				falhas += 1
				if falhas < 10:
					printerr("SOBROU quadrado %s" % [c])
	print("CENARIO_PERTO quadros=%d falhas=%d pior_quadro_andando_ms=%.2f pior_salto_ms=%.1f montados=%d" % [q, falhas, pior, pior_salto, C.n_celulas_feitas])
	m.queue_free()
	await process_frame
	quit(1 if falhas > 0 else 0)
