extends SceneTree
# Paredes das bases trocadas sem refazer a grade inteira (André 2026-12-25, Poco: aviso de cidade 100-155 ms em
# b:solidos e o passo seguinte do herói 45-70 ms, a grade de 4 m de todos os sólidos refeita do zero). terreno.gd
# trocar_da_base mexe só nas casas da grade que as paredes velhas e novas tocam. Confere, com milhares de sólidos do mundo,
# pisos de obra no fim da lista e paredes de várias bases que ficam (os mesmos dicionários), mudam de lugar, saem e
# entram, que as listas, a grade (cada casa, peça por peça, na ordem) e o número de cada sólido (_i) saem iguais aos da
# grade feita do zero; que a altura nos pontos de teste é a mesma; e quanto custa cada jeito.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/grade_bases_trocadas.gd   (CI: scripts-godot.yml)
var falhas := 0
var rng := RandomNumberGenerator.new()
func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func peca(x: float, z: float, extra := {}) -> Dictionary:
	var a := rng.randf() * TAU
	var r := {"casa": true, "x": x, "z": z, "cos": cos(a), "sen": sin(a), "hw": rng.randf_range(0.5, 4.0), "hd": rng.randf_range(0.5, 4.0),
		"sobe": 0.0, "y1": rng.randf_range(0.5, 6.0), "base": 0.0, "R": rng.randf_range(0.8, 5.5)}
	r.merge(extra)
	return r

func parede_base(cx: float, cz: float) -> Dictionary:
	return peca(cx + rng.randf_range(-35, 35), cz + rng.randf_range(-35, 35), {"da_base": true})

# a grade comparada peça por peça (identidade), nas duas grades, e os números
func mesma_grade(A, B) -> bool:
	if A.solidos.size() != B.solidos.size() or A.casas.size() != B.casas.size():
		print("  tamanho das listas")
		return false
	for i in A.solidos.size():
		if not is_same(A.solidos[i], B.solidos[i]) or int(A.solidos[i]._i) != i:
			print("  lista/número ", i)
			return false
	for par in [[A._sol_grade, B._sol_grade], [A._casas_grade, B._casas_grade]]:
		var ga: Dictionary = par[0]
		var gb: Dictionary = par[1]
		if ga.size() != gb.size():
			print("  casas da grade: %d contra %d" % [ga.size(), gb.size()])
			return false
		for c in gb:
			var la: Array = ga.get(c, [])
			var lb: Array = gb[c]
			if la.size() != lb.size():
				print("  casa ", c, " tamanho")
				return false
			for i in lb.size():
				if not is_same(la[i], lb[i]):
					print("  casa ", c, " ordem")
					return false
	return true

func _initialize() -> void:
	rng.seed = 2512
	var mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	var A = load("res://terreno.gd").new(mundo)
	var fora := [] # os sólidos do mundo (pedras, casas das vilas, peças dos terrenos)
	for i in 6000:
		fora.append(peca(rng.randf_range(-900, 900), rng.randf_range(-900, 900)))
	A.solidos.assign(A.solidos + fora)
	A.casas.assign(A.casas + fora.slice(0, 3000))
	var centros := []
	for k in 12:
		centros.append(Vector2(rng.randf_range(-800, 800), rng.randf_range(-800, 800)))
	var por_base := {}
	for k in 12:
		var l := []
		for i in 60:
			l.append(parede_base(centros[k].x, centros[k].y))
		por_base[k] = l
	var junta := func(pb: Dictionary) -> Array:
		var r := []
		for k in pb:
			r.append_array(pb[k])
		return r
	var sol: Array = junta.call(por_base)
	A.trocar_da_base(false, sol)
	# pisos de obra no fim (como construcao._refazer_pisos_de) e a grade feita
	var pisos := []
	for i in 300:
		pisos.append(peca(rng.randf_range(-900, 900), rng.randf_range(-900, 900), {"obra": true, "_piso": true}))
	A.solidos.append_array(pisos)
	A.casas.append_array(pisos)
	A.solidos_mudaram()
	A.solidos_em(0, 0)
	var t_inc := 0
	var t_tudo := 0
	for rodada in 6:
		# uma base com paredes mudadas, uma que entra ou sai, as outras iguais (os mesmos dicionários)
		var k := rodada % 12
		var l: Array = por_base[k].duplicate()
		for i in 5:
			l[rng.randi_range(0, l.size() - 1)] = parede_base(centros[k].x, centros[k].y)
		l.append(parede_base(centros[k].x, centros[k].y))
		por_base[k] = l
		if rodada == 3:
			por_base.erase(7)
		if rodada == 4:
			var nova := []
			for i in 40:
				nova.append(parede_base(0, 0))
			por_base[20] = nova
		sol = junta.call(por_base)
		var t0 := Time.get_ticks_usec()
		A.trocar_da_base(true, sol)
		t_inc += Time.get_ticks_usec() - t0
		var B = load("res://terreno.gd").new(mundo) # a grade do zero com as mesmas listas
		B.solidos.assign(A.solidos)
		B.casas.assign(A.casas)
		t0 = Time.get_ticks_usec()
		B._refazer_grade_sol()
		t_tudo += Time.get_ticks_usec() - t0
		ok(A.grade_toda_certa(), "rodada %d: a grade fica certa sem refazer" % rodada)
		ok(mesma_grade(A, B), "rodada %d: listas, grade e números iguais aos da grade do zero" % rodada)
		var alt_ok := true
		for i in 400:
			var x := rng.randf_range(-900, 900)
			var z := rng.randf_range(-900, 900)
			if i < 200: # perto das bases
				var c: Vector2 = centros[i % 12]
				x = c.x + rng.randf_range(-40, 40)
				z = c.y + rng.randf_range(-40, 40)
			var y := rng.randf_range(0.0, 8.0)
			if A.altura(x, z, y) != B.altura(x, z, y) or A.teto(x, z, y) != B.teto(x, z, y):
				alt_ok = false
		ok(alt_ok, "rodada %d: a altura e o teto nos pontos de teste são os mesmos" % rodada)
		# um aviso com a grade suja (a lista mudou antes): cai na grade do zero, igual
		if rodada == 5:
			A.solidos_mudaram()
			A.trocar_da_base(true, sol)
			A.solidos_em(0, 0)
			B._refazer_grade_sol()
			ok(mesma_grade(A, B), "grade suja antes: refaz do zero, igual")
	ok(t_inc * 3 < t_tudo, "trocar só as casas custa bem menos (%.1f ms contra %.1f, 6 avisos)" % [t_inc / 1000.0, t_tudo / 1000.0])
	print("GRADE_BASES inc %.1f ms, tudo %.1f ms (6 avisos, %d sólidos)" % [t_inc / 1000.0, t_tudo / 1000.0, A.solidos.size()])
	print("GRADE_BASES falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)
