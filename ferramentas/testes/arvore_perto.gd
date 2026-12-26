extends SceneTree
# Mundo por pedaços, parte 9 (2026-12-17): juntar_vila (main.gd) escolhia as peças da vila que ficam soltas por causa de
# uma árvore olhando as árvores do mapa inteiro, peça por peça. Agora olha só as da grade em volta (main.arvore_perto).
# Confere com as árvores do mundo.json de verdade que a resposta é a mesma da conta antiga (todas as árvores) em:
# pontos em cima das árvores, a 0,2 / 2,5 m delas (as duas beiras), nas beiradas das casas da grade, longe de tudo, com
# o pé (o) e o meio (c) separados, para peça rasteira e não rasteira. E que juntar_vila usa a conta nova.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/arvore_perto.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

# a conta de antes, igual à que estava no juntar_vila: árvore por árvore, sem a grade. arv em ordem de x: as que estão a mais
# de 3 m num eixo de o e de c nunca contam (a conta vai até 2,5 m), então começa e para por elas (26/12: 60 s -> 1 s)
static func antes(arv: Array, o: Vector2, c: Vector2, rasteira: bool) -> bool:
	var de := minf(o.x, c.x) - 3.0
	var ate := maxf(o.x, c.x) + 3.0
	for i in range(arv.bsearch_custom(de, func(a, x): return a.x < x), arv.size()):
		var a: Vector2 = arv[i]
		if a.x > ate:
			break
		if o.distance_to(a) < 0.2 or (not rasteira and (c.distance_to(a) < 2.5 or o.distance_to(a) < 2.5)):
			return true
	return false

func _initialize() -> void:
	var M = load("res://main.gd")
	var mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	var col: Array = mundo.get("coletaveis", [])
	# 2026-12-19 (André: "tirar as árvores permanentes todas"): o mundo não tem mais árvore fixa; a conta da grade segue
	# testada com árvores de teste no lugar das antigas (mataMapa)
	if not col.any(func(o): return str(o.tipo) == "arvore"):
		var n := 0
		for a in mundo.get("mataMapa", []):
			col.append({"id": "t%d" % n, "tipo": "arvore", "x": a.x, "z": a.z, "r": 0.32})
			n += 1
	var arv: Array = []
	for a in col:
		if str(a.tipo) == "arvore":
			arv.append(Vector2(float(a.x), float(a.z)))
	arv.sort_custom(func(a, b): return a.x < b.x)
	var g: Dictionary = M.grade_arvores(col)
	var na := 0
	for k in g:
		na += g[k].size()
	ok(arv.size() > 1000 and na == arv.size(), "grade com todas as %d árvores" % arv.size())
	var rng := RandomNumberGenerator.new()
	rng.seed = 1217
	var casos := 0
	var difs := 0
	var sim := 0
	var t_antes := 0
	var t_agora := 0
	var G: float = M.ARV_GRADE
	for n in 24000:
		var a: Vector2 = arv[rng.randi() % arv.size()]
		var o: Vector2
		match n % 6:
			0: o = a # em cima
			1: o = a + Vector2.from_angle(rng.randf() * TAU) * (0.2 + (rng.randf() - 0.5) * 1e-4) # beira do 0,2
			2: o = a + Vector2.from_angle(rng.randf() * TAU) * (2.5 + (rng.randf() - 0.5) * 1e-3) # beira do 2,5
			3: o = a + Vector2(rng.randf_range(-6, 6), rng.randf_range(-6, 6))
			4: # beirada de casa da grade
				o = Vector2(floorf(a.x / G) * G + (rng.randf() - 0.5) * 1e-3, a.y + rng.randf_range(-3, 3))
			_: o = Vector2(rng.randf_range(-1500, 1500), rng.randf_range(-1500, 1500)) # qualquer lugar
		var c: Vector2 = o if rng.randf() < 0.3 else o + Vector2(rng.randf_range(-5, 5), rng.randf_range(-3, 3))
		for rast in [false, true]:
			var t0 := Time.get_ticks_usec()
			var r0 := antes(arv, o, c, rast)
			var t1 := Time.get_ticks_usec()
			var r1: bool = M.arvore_perto(g, o, c, rast)
			t_agora += Time.get_ticks_usec() - t1
			t_antes += t1 - t0
			casos += 1
			if r0:
				sim += 1
			if r0 != r1:
				difs += 1
				if difs <= 5:
					print("  diferente: o=%s c=%s rasteira=%s antes=%s agora=%s" % [o, c, rast, r0, r1])
	print("ARVORE_PERTO %d casos (%d com árvore perto), antes %.1f us/peça, agora %.2f us/peça" % [casos, sim, float(t_antes) / casos, float(t_agora) / casos])
	ok(sim > casos / 4 and sim < casos * 3 / 4, "casos dos dois lados (com e sem árvore perto)")
	ok(difs == 0, "a mesma resposta da conta antiga em todos os casos (%d diferentes)" % difs)
	var src := FileAccess.get_file_as_string("res://main.gd")
	var i := src.find("func juntar_vila(")
	var corpo := src.substr(i, src.find("\nfunc ", i + 10) - i)
	ok(corpo.contains("arvore_perto(arv, o, c, rasteira.has(mi))") and corpo.contains("grade_arvores(") and not corpo.contains("for a in arv"), "juntar_vila usa a grade")
	print("FALHAS ", falhas)
	quit(1 if falhas > 0 else 0)
