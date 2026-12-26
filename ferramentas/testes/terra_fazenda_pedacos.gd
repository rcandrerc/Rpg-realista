extends SceneTree
# FPS 2026-12-24 (Poco do André, app 5754: a cidade que chegava perto parava o quadro 185 ms em b:enfeites): a terra
# arada da Fazenda (base_cla.gd _terra_fazenda) agora corre em pedaços de TERRA_QUADRO_US por quadro (_passo_terras).
# Confere:
# (1) em pedaços a malha sai IGUAL à de uma vez (pontos, cores, UV, triângulos e normais, número a número) e a área sem
#     mato é a mesma, já na hora;
# (2) nenhum quadro passa muito do orçamento (folga de uma linha de pontos);
# (3) a cidade que saiu antes de a terra ficar pronta larga a conta (nada entra num nó que está saindo).
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/terra_fazenda_pedacos.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

class Prog:
	var dados := {"cidade": {"fazenda": {"canteiros": [[-0.5, -4, 2.5, -2], [3.5, -4, 6.5, -2], [-0.5, -1, 2.5, 1], [3.5, -1, 6.5, 1], [-0.5, 2, 2.5, 4], [3.5, 2, 6.5, 4]]}}}

func malha(raiz: Node) -> ArrayMesh:
	var mi = raiz.get_node_or_null("TerraFazenda")
	return mi.mesh if mi else null

func _initialize() -> void:
	var M = load("res://main.gd").new()
	M.mundo = {}
	M.P = Prog.new()
	M.heroi = Node3D.new()
	M.add_child(M.heroi)
	var C = load("res://construcao.gd").new(M) if load("res://construcao.gd").can_instantiate() else null
	var BC = load("res://base_cla.gd").new(M)
	M.add_child(BC)
	var q := {"x": 123.4, "z": -56.7, "ry": 0.6, "m": "cid_fazenda"}
	# de uma vez (como antes)
	var r1 := Node3D.new()
	BC.add_child(r1)
	var sem1: Array = []
	BC._terra_agora = true
	BC._terra_fazenda(r1, C, q, sem1)
	var m1 := malha(r1)
	ok(m1 != null, "de uma vez: a terra entrou na hora")
	# em pedaços
	var r2 := Node3D.new()
	BC.add_child(r2)
	var sem2: Array = []
	BC._terra_prontas.clear() # (a terra guardada fica para a conferência do fim)
	BC._terra_agora = false
	BC._terra_fazenda(r2, C, q, sem2)
	BC._terra_agora = true
	ok(malha(r2) == null, "em pedaços: a terra ainda não entrou no mesmo quadro")
	ok(sem1 == sem2 and sem2.size() == 1, "a área sem mato é a mesma e já vale na hora")
	var quadros := 0
	var pior := 0
	while not BC._terras.is_empty() and quadros < 20000:
		var t0 := Time.get_ticks_usec()
		BC._passo_terras()
		pior = maxi(pior, Time.get_ticks_usec() - t0)
		quadros += 1
		OS.delay_usec(1000) # (o quadro seguinte; as normais correm na linha de fundo)
	var m2 := malha(r2)
	ok(m2 != null and quadros > 1, "em pedaços: pronta depois de %d quadros" % quadros)
	ok(pior < BC.TERRA_QUADRO_US * 3, "pior quadro %d µs (orçamento %d)" % [pior, BC.TERRA_QUADRO_US])
	if m1 and m2:
		var a1: Array = m1.surface_get_arrays(0)
		var a2: Array = m2.surface_get_arrays(0)
		var igual := true
		for k in [Mesh.ARRAY_VERTEX, Mesh.ARRAY_NORMAL, Mesh.ARRAY_COLOR, Mesh.ARRAY_TEX_UV, Mesh.ARRAY_INDEX]:
			if a1[k] != a2[k]:
				igual = false
				print("  diferente: ", k)
		ok(igual and (a1[Mesh.ARRAY_VERTEX] as PackedVector3Array).size() > 1000, "malha igual número a número (%d pontos)" % (a1[Mesh.ARRAY_VERTEX] as PackedVector3Array).size())
		ok(m1.surface_get_material(0) == m2.surface_get_material(0) and r1.get_node("TerraFazenda").material_override == r2.get_node("TerraFazenda").material_override, "mesmo material")
	# a cidade saiu antes de a terra ficar pronta
	var r3 := Node3D.new()
	BC.add_child(r3)
	BC._terra_prontas.clear()
	BC._terra_agora = false
	BC._terra_fazenda(r3, C, q, [])
	BC._terra_agora = true
	r3.queue_free()
	BC._passo_terras()
	ok(BC._terras.is_empty() and r3.get_child_count() == 0, "cidade que saiu larga a conta")
	# outro prédio da cidade mudou (2026-12-25): a fazenda no mesmo lugar entra na hora, com a mesma malha; girada, conta de novo
	var r4 := Node3D.new()
	var r5 := Node3D.new()
	var r6 := Node3D.new()
	for r in [r4, r5, r6]:
		BC.add_child(r)
	BC._terra_fazenda(r4, C, q, [])
	BC._terra_agora = false
	BC._terra_fazenda(r5, C, q, [])
	ok(BC._terras.is_empty() and malha(r5) != null and malha(r5) == malha(r4), "no mesmo lugar: a terra pronta entra na hora")
	var q2: Dictionary = q.duplicate()
	q2.ry = float(q.get("ry", 0.0)) + PI / 2.0
	BC._terra_fazenda(r6, C, q2, [])
	BC._terra_agora = true
	ok(BC._terras.size() == 1 and malha(r6) == null, "girada: conta de novo")
	print("TERRA_FAZENDA %s: %d falhas" % ["ok" if falhas == 0 else "FALHOU", falhas])
	quit(1 if falhas else 0)
