extends SceneTree
# André 2026-12-25 (Poco: 45 a 70 ms em b:refazer_solidos a cada prédio mexido na cidade dele): quando só as paredes das
# bases mudam (o chão e o lugar das bases ficam), base_cla.gd manda as áreas que mudaram (_por_solidos -> _sol_areas) e
# construcao.solidos_base_mudaram refaz só os terrenos com peça ali. Confere, com 40 terrenos com fornalha e bancada
# (peças com topo, que sobem em cima de uma parede) e paredes de base que entram, saem e mudam de lugar, que os círculos
# saem iguais aos da conta de todos (_refazer_solidos(true)), e quanto custa cada jeito.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/solidos_base_areas.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func parede(x: float, z: float, y1: float) -> Dictionary:
	return {"x": x, "z": z, "cos": 1.0, "sen": 0.0, "hw": 3.0, "hd": 3.0, "y1": y1, "R": 4.3}

func circulos(C) -> Array:
	var r: Array = []
	for id in C.lotes:
		for o in C.lotes[id]._circ_l:
			r.append([id, snappedf(float(o.x), 0.001), snappedf(float(o.z), 0.001), snappedf(float(o.get("alto", -1.0)), 0.001)])
	return r

func _initialize() -> void:
	var M = load("res://main.gd").new()
	M.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	M.P = load("res://progresso.gd").new()
	M.terreno = load("res://terreno.gd").new(M.mundo)
	M.heroi = Node3D.new()
	var g: Dictionary = M.terreno.mundo_g
	var cx: float = float(g.x0) + 300.0
	var cz: float = float(g.z0) + 300.0
	var C = load("res://construcao.gd").new(M)
	C._carregar_modelos()
	var BC = load("res://base_cla.gd").new(M)
	M.base_cla = BC
	M.construcao = C
	var evs: Array = []
	for n in 40:
		var ox := cx + float(n % 8) * 7.0
		var oz := cz + float(n / 8) * 7.0
		evs.append({"lote": "t%d" % n, "dono": "d%d" % n, "ret": [ox - 1.0, oz - 1.0, ox + 5.0, oz + 5.0], "horta": [], "agora": 0,
			"pecas": [["f%d" % n, "fornalha", ox + 1.0, oz + 1.0, 0], ["b%d" % n, "bancada", ox + 3.0, oz + 3.0, 1]]})
	C.do_servidor_lotes({"meu": null, "lista": evs})
	var base := {"k": "c1", "x": cx + 25.0, "z": cz + 15.0, "sol": [parede(cx + 1.0, cz + 1.0, 2.0), parede(cx + 15.0, cz + 8.0, 3.0)]}
	BC.bases = [base]
	BC._por_solidos()
	C._refazer_solidos(true)
	var passos := [
		["uma parede muda de lugar", [parede(cx + 1.0, cz + 1.0, 2.0), parede(cx + 29.0, cz + 15.0, 3.0)]],
		["uma parede nova entra", [parede(cx + 1.0, cz + 1.0, 2.0), parede(cx + 29.0, cz + 15.0, 3.0), parede(cx + 43.0, cz + 22.0, 1.5)]],
		["uma parede sai", [parede(cx + 29.0, cz + 15.0, 3.0), parede(cx + 43.0, cz + 22.0, 1.5)]],
		["a altura de uma muda", [parede(cx + 29.0, cz + 15.0, 4.0), parede(cx + 43.0, cz + 22.0, 1.5)]],
	]
	C.solidos_base_mudaram([]) # (a primeira conta monta as grades guardadas: fora da medida)
	var t_areas := 0
	var t_tudo := 0
	for p in passos:
		var B2: Dictionary = base.duplicate()
		B2.sol = p[1]
		BC.bases = [B2]
		var mudou: bool = BC._por_solidos()
		M.terreno.solidos_em_fora_obra(cx, cz) # a grade das paredes refeita (fica fora da medida: os dois jeitos usam a mesma)
		var t0 := Time.get_ticks_usec()
		C.solidos_base_mudaram(BC._sol_areas)
		t_areas += Time.get_ticks_usec() - t0
		var so_areas := circulos(C)
		t0 = Time.get_ticks_usec()
		C._refazer_solidos(true)
		t_tudo += Time.get_ticks_usec() - t0
		var tudo := circulos(C)
		ok(mudou and so_areas == tudo, "%s: os círculos saem iguais aos da conta de todos (%d áreas)" % [p[0], BC._sol_areas.size()])
		if p[0] == "uma parede muda de lugar":
			ok(BC._sol_areas.size() == 2, "só a parede que mudou entra nas áreas (a de antes e a de agora)")
	var subiu := false
	for o in circulos(C):
		if o[3] > 3.0:
			subiu = true
	ok(subiu, "alguma peça está em cima de parede (o teste mexe no topo de verdade)")
	# a parede que veio igual é a MESMA de antes no terreno (2026-12-25: refazer todas as da cidade custava 38 a 52 ms no
	# A15 a cada prédio mexido), com outra no começo, no meio ou no fim da lista mudando; e os números são os do aviso
	var ps: Array = []
	for i in 6:
		ps.append(parede(cx + 6.0 * i, cz + 30.0, 2.0 + i))
	var nova := parede(cx + 50.0, cz + 30.0, 9.0)
	BC.bases = [{"k": "c2", "x": cx + 25.0, "z": cz + 30.0, "sol": ps}]
	BC._por_solidos()
	for caso in [["começo", 0], ["meio", 3], ["fim", 5]]:
		for jeito in ["troca", "tira", "põe"]:
			var antes: Array = BC._sol_por.c2.duplicate()
			var l: Array = ps.duplicate(true)
			if jeito == "troca":
				l[caso[1]] = nova
			elif jeito == "tira":
				l.remove_at(caso[1])
			else:
				l.insert(caso[1], nova)
			BC.bases = [{"k": "c2", "x": cx + 25.0, "z": cz + 30.0, "sol": l}]
			BC._por_solidos()
			var feitas: Array = BC._sol_por.c2
			var novas := 0
			var certo: bool = feitas.size() == l.size() and M.terreno.solidos.slice(-l.size()) == feitas
			for i in feitas.size():
				var era := false
				for a in antes:
					if is_same(a, feitas[i]):
						era = true
				if not era:
					novas += 1
				for c in l[i]:
					if not is_equal_approx(float(l[i][c]), float(feitas[i][c])):
						certo = false
			ok(certo and novas == (0 if jeito == "tira" else 1), "%s no %s: as outras paredes são as mesmas, números certos (%d nova)" % [jeito, caso[0], novas])
			BC.bases = [{"k": "c2", "x": cx + 25.0, "z": cz + 30.0, "sol": ps}]
			BC._por_solidos()
	print("SOLIDOS_BASE_AREAS só as áreas %.1f ms, todos %.1f ms" % [t_areas / 1000.0, t_tudo / 1000.0])
	print("SOLIDOS_BASE_AREAS falhas=%d" % falhas)
	quit(1 if falhas else 0)
