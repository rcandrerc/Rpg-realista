extends SceneTree
# FPS 2026-12-24 (Poco do André, app 5892: a primeira chegada na vila inicial rústica ficou ~8 s em 5 FPS, com a placa
# montando 9 a 22 pipelines por segundo): aquecer.gd pede o modelo das vilas na entrada e mostra atrás da capa uma peça
# de cada malha das vilas (vilas_mundo.gd pecas_aquecer). Confere:
# (1) pedir_carga começa a carga e pronto() termina em poucos quadros;
# (2) cada par material + formato de ponto de todas as peças das vilas está numa peça de aquecer, desenhada como a vila
#     desenha (MultiMesh com sombra e o sumir de longe);
# (3) os chãos de shader próprio (chão pisado, calçada, trilhas) também entram, com os mesmos dados de ponto do jogo;
# (3b) o halo e a mancha de luz dos lampiões entram;
# (4) as peças são bem menos que as malhas (só uma por material novo).
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/vilas_aquecer.gd   (CI: scripts-godot.yml)
var falhas := 0

func ok(c: bool, msg: String) -> void:
	if c:
		print("ok ", msg)
	else:
		falhas += 1
		print("FALHOU ", msg)

class Principal extends Node3D:
	var mundo: Dictionary
	var terreno
	var folhas: Array = []
	var lentidao = null
	var online = null
	var heroi = null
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
	var V = load("res://vilas_mundo.gd").new(m)
	m.add_child(V)
	V.set_process(false)
	V.pedir_carga()
	ok(V._pedido, "pedir_carga começa a carga")
	var quadros := 0
	while not V.pronto() and quadros < 20000:
		quadros += 1
		OS.delay_msec(2)
		await process_frame
	ok(not V.malhas.is_empty(), "modelo das vilas pronto (%d peças, %d quadros)" % [V.malhas.size(), quadros])
	var pecas: Array = V.pecas_aquecer()
	var cobertos := {}
	var shaders := {}
	var jeito_vila := true
	var n_mm := 0
	var luzes := 0
	for g in pecas:
		if g is MultiMeshInstance3D and g.multimesh.mesh is PrimitiveMesh: # o halo e a mancha de luz do lampião
			if g.visible and g.multimesh.mesh.material in [V.mat_halo, V.mat_poca]:
				luzes += 1
		elif g is MultiMeshInstance3D:
			n_mm += 1
			var mesh: Mesh = g.multimesh.mesh
			for i in mesh.get_surface_count():
				var mt: Material = mesh.surface_get_material(i)
				cobertos["%d|%d" % [mt.get_instance_id() if mt else 0, mesh.surface_get_format(i)]] = true
			if g.cast_shadow != GeometryInstance3D.SHADOW_CASTING_SETTING_ON or g.visibility_range_fade_mode != GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF:
				jeito_vila = false
		elif g is MeshInstance3D and g.material_override is ShaderMaterial:
			var fmt: int = g.mesh.surface_get_format(0) & (Mesh.ARRAY_FORMAT_NORMAL | Mesh.ARRAY_FORMAT_TEX_UV | Mesh.ARRAY_FORMAT_TEX_UV2)
			shaders["%s|%d" % [g.material_override.shader.resource_path.get_file(), fmt]] = true
	var faltam := 0
	var total := 0
	for nome in V.malhas:
		for par in V.malhas[nome]:
			var mesh: Mesh = par[0]
			for i in mesh.get_surface_count():
				var mt: Material = mesh.surface_get_material(i)
				total += 1
				if not cobertos.has("%d|%d" % [mt.get_instance_id() if mt else 0, mesh.surface_get_format(i)]):
					faltam += 1
	ok(faltam == 0, "todo material + formato das vilas tem peça de aquecer (%d pedaços, %d faltando)" % [total, faltam])
	ok(jeito_vila, "as peças desenham como a vila (sombra e sumir de longe)")
	var N := Mesh.ARRAY_FORMAT_NORMAL
	var U := Mesh.ARRAY_FORMAT_TEX_UV
	var U2 := Mesh.ARRAY_FORMAT_TEX_UV2
	ok(shaders.has("chao_pisado.gdshader|%d" % (N | U | U2)), "chão pisado com normal, UV e UV2")
	ok(shaders.has("calcada_musgo.gdshader|%d" % (N | U | U2)) and shaders.has("calcada_musgo.gdshader|%d" % (N | U2)), "calçada (normal, UV, UV2) e trilhas (normal, UV2)")
	ok(luzes == 2, "o halo e a mancha de luz do lampião entram acesos (25/12: a primeira cidade)")
	ok(n_mm > 0 and n_mm < total, "uma peça por material novo (%d peças para %d pedaços)" % [n_mm, total])
	for g in pecas:
		g.free()
	print("VILAS_AQUECER falhas=%d" % falhas)
	quit(1 if falhas > 0 else 0)
