extends SceneTree
# A estradinha que a cidade abre até a estrada do mundo (base_cla.gd, main.gd; André 2026-12-24):
# (1) árvore de enfeite em cima dela não aparece nem bate; a cidade muda, a árvore e a batida voltam ("a não ser que elas
#     voltem"), sem repetir batida a cada aviso;
# (2) a chegada na estrada abre em curva para os lados por onde a estrada segue ("a conexão dela... é uma bosta"): em T
#     para os dois, quase paralela só para a frente; no fim da estrada, nada para onde ela não segue.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/estradinha_cidade.gd   (CI: scripts-godot.yml)
var falhas := 0
func ok(c: bool, msg: String) -> void:
	if not c:
		falhas += 1
	print(("ok " if c else "FALHOU ") + msg)

func _initialize() -> void:
	var M = load("res://main.gd").new()
	M.mundo = {}
	var BC = load("res://base_cla.gd").new(M)
	M.add_child(BC)
	M.base_cla = BC
	var Falso := GDScript.new()
	Falso.source_code = "extends RefCounted\nvar mata := {}\nvar mundo_g := {}\n"
	Falso.reload()
	# (1) três árvores: em cima da estradinha, perto do limite de fora e longe
	var mov = Falso.new()
	M.set("mov", mov)
	M.n_enfeite = 3
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = BoxMesh.new()
	mm.instance_count = 3
	var xs := [101.0, 108.5, 125.0]
	for i in 3:
		var pos := Vector2(xs[i], 50.0)
		var t := Transform3D(Basis(), Vector3(pos.x, 0.0, pos.y))
		mm.set_instance_transform(i, t)
		M.arvores_mata[pos] = {"t": t, "tronco": [mm, i], "enfeite": true}
		var kp := Vector2i(floori(pos.x / 32.0), floori(pos.y / 32.0))
		if not M._enfeite_montadas.has(kp):
			M._enfeite_montadas[kp] = []
		M._enfeite_montadas[kp].append(pos)
		var k := Vector2i(floori(pos.x / 6.0), floori(pos.y / 6.0))
		if not mov.mata.has(k):
			mov.mata[k] = []
		mov.mata[k].append({"x": pos.x, "z": pos.y, "r": 0.3, "e": true})
	mov.mata[Vector2i(16, 8)].append({"x": 101.5, "z": 50.0, "r": 1.0}) # uma pedra no mesmo lugar: nunca sai
	var batidas := func() -> int:
		var n := 0
		for k in mov.mata:
			n += mov.mata[k].size()
		return n
	var some := func(i: int) -> bool: return M.arvores_mata[Vector2(xs[i], 50.0)].get("caida", false)
	BC._estradinha = {Vector2i(12, 6): PackedVector2Array([Vector2(100.0, 50.0)])}
	for v in 2:
		M.tirar_enfeite_das_cidades()
		ok(some.call(0) and not some.call(1) and not some.call(2), "aviso %d: só a árvore de cima da estradinha some" % (v + 1))
		ok(batidas.call() == 3, "aviso %d: a batida dela sai, a pedra fica (%d de 4)" % [v + 1, batidas.call()])
	BC._estradinha = {}
	M.tirar_enfeite_das_cidades()
	ok(not some.call(0) and batidas.call() == 4, "a cidade mudou: a árvore e a batida voltam (%d de 4)" % batidas.call())
	# (1b) aviso das cidades com o mesmo lugar, raio e estradinha (só um móvel mudou): a conta não refaz e nada muda;
	# a cidade que cresce (raio) ou anda esconde de novo (André 2026-12-25: ~100 ms por aviso no Poco)
	BC.bases = [{"k": "c1", "x": 125.0, "z": 50.0, "cid": {"raio": 3.0}}]
	M.tirar_enfeite_das_cidades()
	ok(some.call(2) and batidas.call() == 3, "cidade nova em cima da árvore de longe: ela some (%d de 4)" % batidas.call())
	mov.mata[Vector2i(20, 8)].append({"x": 125.2, "z": 50.0, "r": 0.3, "e": true}) # marca: só some se a conta refizer
	BC.bases = [{"k": "c1", "x": 125.0, "z": 50.0, "cid": {"raio": 3.0, "predios": [1]}}]
	BC._estradinha = {}
	M.tirar_enfeite_das_cidades()
	ok(batidas.call() == 4, "aviso só com prédio novo (mesmo lugar e raio): não refaz (%d de 5)" % batidas.call())
	BC.bases = [{"k": "c1", "x": 125.0, "z": 50.0, "cid": {"raio": 3.5}}]
	M.tirar_enfeite_das_cidades()
	ok(some.call(2) and batidas.call() == 3, "a cidade cresceu: a conta refaz (%d de 5)" % batidas.call())
	BC.bases = []
	M.tirar_enfeite_das_cidades()
	ok(not some.call(2) and batidas.call() == 5, "a cidade saiu: tudo volta (%d de 5)" % batidas.call())
	# (2) a estrada passa em z = 0, de x = 0 a 60
	var T = Falso.new()
	var curva: Array = []
	for x in range(0, 61, 2):
		curva.append([float(x), 0.0, 0.0])
	T.mundo_g = {"estradas": [{"curva": curva, "larg": 2.6}]}
	M.set("terreno", T)
	var pontos := func(de: Vector2, ate: Vector2) -> Array:
		var l: Array = []
		for i in 11:
			var p := de.lerp(ate, i / 10.0)
			l.append(Vector3(p.x, 0.0, p.y))
		return l
	var emT: Array = BC._bocas_da_estradinha(pontos.call(Vector2(30, 20), Vector2(30, 1.5)))
	ok(emT.size() == 2, "em T: abre para os dois lados (%d)" % emT.size())
	for b in emT:
		var f: Vector3 = b.pts[-1]
		ok(absf(f.z) < 0.01 and absf(f.x - 30.0) > 7.0, "a curva termina em cima da estrada, longe do cruzamento (%s)" % f)
	var rasa: Array = BC._bocas_da_estradinha(pontos.call(Vector2(10, 6), Vector2(30, 1.0)))
	ok(rasa.size() == 1 and rasa[0].pts[-1].x > 30.0, "quase paralela: só para a frente")
	var ponta: Array = BC._bocas_da_estradinha(pontos.call(Vector2(60, 20), Vector2(60, 1.0)))
	ok(ponta.size() == 1 and ponta[0].pts[-1].x < 60.0, "no fim da estrada: só para o lado que ela segue")
	ok(BC._bocas_da_estradinha(pontos.call(Vector2(30, 60), Vector2(30, 40))).is_empty(), "sem estrada perto: nada")
	var eixo: Array = BC._ate_o_eixo(pontos.call(Vector2(30, 20), Vector2(30, 1.5)))
	ok(absf(eixo[-1].z) < 0.01, "a estradinha vai até o meio da estrada")
	print("FIM estradinha_cidade: %d falhas" % falhas)
	M.set("terreno", null)
	M.free()
	quit(1 if falhas else 0)
