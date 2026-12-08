extends SceneTree
# Guarda das obras (godot-prototipo/mundo_terreno.gd, Parte 3 do mundo por pedaços): os cais, os armazéns e as minas
# abandonadas vindos da guarda (user://obras_mundo.bin) saem IGUAIS aos montados na hora: os mesmos nós, posições,
# vértices, normais, UVs, índices, materiais, alcance e sombra. Monta uma vez sem a guarda (grava), depois outra
# lendo a guarda e compara nó por nó. Diferente: sai com erro (o CI barra).
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/obras_guarda.gd
const Guarda = preload("res://guarda_malhas.gd")
var falhas := 0

func _initialize() -> void:
	_rodar.call_deferred()

func _montar(T) -> Array:
	var base := Node3D.new()
	root.add_child(base)
	var cam := Camera3D.new()
	base.add_child(cam)
	cam.position = Vector3(0, 5, 0)
	cam.current = true
	var t0 := Time.get_ticks_usec()
	var MT = load("res://mundo_terreno.gd").new(T)
	base.add_child(MT)
	var us := Time.get_ticks_usec() - t0
	MT.set_process(false)
	return [base, MT, us]

func _obras(MT) -> Array:
	var r: Array = []
	for no in MT.get_children():
		if no is Node3D and not (no is MeshInstance3D) and no.get_child_count() > 0 and MT._arrays_obra.has(no.get_child(0)):
			r.append(no) # cais, armazéns e minas (as pontes e os rios montam na hora dos dois jeitos)
	return r

func _erro(m: String) -> void:
	falhas += 1
	if falhas <= 20:
		print("DIFERENTE ", m)

func _mat_igual(a: Material, b: Material) -> bool:
	if a == b:
		return true
	if a == null or b == null or a.get_class() != b.get_class():
		return false
	for p in a.get_property_list():
		if p.usage & PROPERTY_USAGE_STORAGE and a.get(p.name) != b.get(p.name):
			return false
	return true

func _rodar() -> void:
	await process_frame
	Engine.set_meta("obras_teste", true)
	var mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	var T = load("res://terreno.gd").new(mundo)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://obras_mundo.bin"))
	OS.set_environment("OBRAS_SEM_GUARDA", "1")
	var A := _montar(T)
	OS.unset_environment("OBRAS_SEM_GUARDA")
	Guarda.esperar()
	var B := _montar(T)
	for i in 3:
		await process_frame
	var g = Engine.get_meta("guarda_obras", [])
	var oa := _obras(A[1])
	var ob := _obras(B[1])
	print("OBRAS_GUARDA nos=%d/%d guarda=%s montar_ms=%.1f ler_ms=%.1f" % [oa.size(), ob.size(), str(g), A[2] / 1000.0, B[2] / 1000.0])
	if g.is_empty() or int(g[0]) != 1:
		_erro("a segunda abertura não leu a guarda")
	if oa.size() != ob.size() or oa.size() < 10:
		_erro("número de obras %d x %d" % [oa.size(), ob.size()])
	var n_malhas := 0
	for i in mini(oa.size(), ob.size()):
		var a: Node3D = oa[i]
		var b: Node3D = ob[i]
		var nome_a := str(a.name)
		if (nome_a.begins_with("@") or nome_a == "armazem") != (str(b.name).begins_with("@") or str(b.name) == "armazem") or (not nome_a.begins_with("@") and nome_a != "armazem" and nome_a != str(b.name)):
			_erro("nome %s x %s" % [a.name, b.name])
		if not a.transform.is_equal_approx(b.transform):
			_erro("%s posição %s x %s" % [a.name, a.transform, b.transform])
		if a.get_child_count() != b.get_child_count():
			_erro("%s filhos %d x %d" % [a.name, a.get_child_count(), b.get_child_count()])
			continue
		for j in a.get_child_count():
			var ma = a.get_child(j)
			var mb = b.get_child(j)
			if not (ma is MeshInstance3D) or not (mb is MeshInstance3D):
				continue
			n_malhas += 1
			# as listas que cada jeito entregou ao add_surface_from_arrays (ler de volta da placa falha às vezes no modo
			# sem tela, e no jogo ninguém lê de volta)
			var sa = A[1]._arrays_obra.get(ma)
			var sb = B[1]._arrays_obra.get(mb)
			if sa == null or sb == null:
				_erro("%s malha %d: sem as listas" % [a.name, j])
			elif sa != sb:
				_erro("%s malha %d: vértices diferentes" % [a.name, j])
			if ma.mesh.get_surface_count() != mb.mesh.get_surface_count() or ma.mesh.surface_get_format(0) != mb.mesh.surface_get_format(0):
				_erro("%s malha %d: formato %d x %d" % [a.name, j, ma.mesh.surface_get_format(0), mb.mesh.surface_get_format(0)])
			if not _mat_igual(ma.mesh.surface_get_material(0), mb.mesh.surface_get_material(0)) or not _mat_igual(ma.material_override, mb.material_override):
				_erro("%s malha %d: material" % [a.name, j])
			if ma.visibility_range_end != mb.visibility_range_end or ma.cast_shadow != mb.cast_shadow or ma.transform != mb.transform:
				_erro("%s malha %d: alcance/sombra/posição" % [a.name, j])
			if ma.mesh.get_aabb() != mb.mesh.get_aabb():
				_erro("%s malha %d: caixa %s x %s" % [a.name, j, ma.mesh.get_aabb(), mb.mesh.get_aabb()])
	print("OBRAS_GUARDA malhas=%d falhas=%d" % [n_malhas, falhas])
	A[0].queue_free()
	B[0].queue_free()
	await process_frame
	quit(1 if falhas > 0 else 0)
