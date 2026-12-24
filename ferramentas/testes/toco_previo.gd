extends SceneTree
# Toco sem travada (FPS 2026-12-23, Poco do André, app 5637: toco_malha 118 ms no quadro da primeira árvore de cada
# espécie cortada): as contas do corte saem numa linha de fundo quando o modelo da espécie carrega (queda_arvore.gd
# prever). Confere, com os modelos de verdade (cenario3d/arv_*.glb): (1) o toco e a parte que cai feitos com a conta do
# fundo são iguais aos feitos no quadro (mesmas superfícies, vértices, normais, UV, cores e materiais); (2) quanto o
# quadro do corte leva antes e agora.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/toco_previo.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

func igual(a: Dictionary, b: Dictionary) -> bool:
	if (a.mesh == null) != (b.mesh == null) or a.mapa != b.mapa:
		return false
	if a.mesh == null:
		return true
	var A: ArrayMesh = a.mesh
	var B: ArrayMesh = b.mesh
	if A.get_surface_count() != B.get_surface_count():
		return false
	for s in A.get_surface_count():
		if A.surface_get_material(s) != B.surface_get_material(s):
			return false
		var x := A.surface_get_arrays(s)
		var y := B.surface_get_arrays(s)
		for q in Mesh.ARRAY_MAX:
			if x[q] != y[q]:
				return false
	return true

func _initialize() -> void:
	var Q = load("res://queda_arvore.gd")
	var antes := 0
	var agora := 0
	var n := 0
	for s in ["betula", "carvalho", "pinheiro", "macieira", "cerejeira", "antiga"]:
		var arq := "res://cenario3d/arv_%s.glb" % s
		if not ResourceLoader.exists(arq):
			continue
		var cena: Node3D = (load(arq) as PackedScene).instantiate()
		var malhas: Array = []
		for mi in cena.find_children("*", "MeshInstance3D", true, false):
			malhas.append((mi as MeshInstance3D).mesh)
		cena.free()
		var velho = Q.new(null)
		velho._mats_toco()
		var novo = Q.new(null)
		novo._mats_toco()
		novo._mat_corte = velho._mat_corte
		novo.prever(malhas)
		for mesh in malhas:
			if not novo._previas.has(mesh):
				continue
			n += 1
			for cima in [true, false]:
				var t0 := Time.get_ticks_usec()
				var r0: Dictionary = velho._cortar(mesh, cima)
				var t1 := Time.get_ticks_usec()
				var pr = novo._previa(mesh, cima)
				var r1: Dictionary = novo._montar(mesh, pr)
				var t2 := Time.get_ticks_usec()
				antes += t1 - t0
				agora += t2 - t1
				ok(igual(r0, r1), "%s %s: conta do fundo igual à do quadro" % [s, "cima" if cima else "toco"])
		velho.free()
		novo.free()
	ok(n > 0, "malhas cortadas no teste: %d" % n)
	print("TOCO_PREVIO quadro do corte: antes %.1f ms, agora %.1f ms (todas as espécies)" % [antes / 1000.0, agora / 1000.0])
	print("FIM ok" if falhas == 0 else "FIM com %d falhas" % falhas)
	quit(1 if falhas else 0)
