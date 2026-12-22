extends SceneTree
# Ajuste do Lore guardado no celular (godot-prototipo/lore.gd _ajuste, André 2026-12-21 "picos de travada"): a roupa
# empurrada para fora da pele vai para user://lore_ajuste/ e, na vez seguinte, sai do disco. Confere que a do disco é
# IGUAL à calculada (cada lista de cada superfície), que fica mais rápida e que roupa nova (outra chave) não reusa a velha.
# Corpo de teste: esqueleto com os ossos do próprio doador + uma caixa como "pele" (os modelos do jogo não estão no checkout).
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/lore_ajuste_disco.gd
const Lore := preload("res://lore.gd")

func _initialize() -> void:
	_rodar.call_deferred()

func _t(a: Array) -> Transform3D:
	return Transform3D(Basis(Vector3(a[0], a[1], a[2]), Vector3(a[3], a[4], a[5]), Vector3(a[6], a[7], a[8])), Vector3(a[9], a[10], a[11]))

func _rodar() -> void:
	await process_frame
	var falhas := 0
	DirAccess.make_dir_recursive_absolute(Lore.PASTA_AJUSTE)
	for f in DirAccess.get_files_at(Lore.PASTA_AJUSTE):
		DirAccess.remove_absolute(Lore.PASTA_AJUSTE + f)
	for arq in ["armadura_f", "armadura_m"]:
		var d: Dictionary = Lore.dados(arq)
		var raiz := Node3D.new()
		root.add_child(raiz)
		var esq := Skeleton3D.new()
		raiz.add_child(esq)
		for o in d.ossos:
			esq.add_bone(o.nome)
		for o in d.ossos:
			var i := esq.find_bone(o.nome)
			if str(o.pai) != "":
				esq.set_bone_parent(i, esq.find_bone(o.pai))
		var g := {}
		for o in d.ossos:
			g[o.nome] = _t(o.g)
		for o in d.ossos:
			var i := esq.find_bone(o.nome)
			var local: Transform3D = g[o.nome] if str(o.pai) == "" else g[o.pai].affine_inverse() * g[o.nome]
			esq.set_bone_rest(i, local)
		var pele := MeshInstance3D.new()
		var cx := BoxMesh.new()
		cx.size = Vector3(0.3, 1.4, 0.2)
		var am := ArrayMesh.new()
		var arrs := cx.get_mesh_arrays()
		for k in (arrs[Mesh.ARRAY_VERTEX] as PackedVector3Array).size():
			arrs[Mesh.ARRAY_VERTEX][k] += Vector3(0, 0.9, 0)
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrs)
		pele.mesh = am
		esq.add_child(pele)
		var T := []
		for b in d.binds:
			T.append(g.get(b.nome, Transform3D.IDENTITY) * _t(b.p))
		var giro := Basis.IDENTITY
		var chave := "%s|teste|%s" % [arq, str(Time.get_ticks_usec())]
		var t0 := Time.get_ticks_usec()
		var a: Array = Lore._ajuste(chave, raiz, esq, arq, T, giro, PackedFloat32Array())
		var t1 := Time.get_ticks_usec()
		for t in Lore._gravando:
			WorkerThreadPool.wait_for_task_completion(t)
		Lore._gravando.clear()
		var t2 := Time.get_ticks_usec()
		var b: Array = Lore._ajuste(chave, raiz, esq, arq, T, giro, PackedFloat32Array())
		var t3 := Time.get_ticks_usec()
		print("%s: calculado %.1f ms, do disco %.1f ms, %d superfícies" % [arq, (t1 - t0) / 1000.0, (t3 - t2) / 1000.0, a.size()])
		if a.is_empty() or a.size() != b.size():
			print("FALHA %s: tamanhos %d x %d" % [arq, a.size(), b.size()])
			falhas += 1
		else:
			for s in a.size():
				if a[s][0] != b[s][0] or var_to_bytes(a[s][1]) != var_to_bytes(b[s][1]):
					print("FALHA %s: superfície %d diferente" % [arq, s])
					falhas += 1
		if (t3 - t2) * 2 > (t1 - t0):
			print("FALHA %s: o disco não ficou mais rápido" % arq)
			falhas += 1
		# outra chave (outro corpo) não pode sair do mesmo arquivo: calcula de novo e grava outro
		var antes := DirAccess.get_files_at(Lore.PASTA_AJUSTE).size()
		Lore._ajuste(chave + "|outro", raiz, esq, arq, T, giro, PackedFloat32Array())
		for t in Lore._gravando:
			WorkerThreadPool.wait_for_task_completion(t)
		Lore._gravando.clear()
		if DirAccess.get_files_at(Lore.PASTA_AJUSTE).size() != antes + 1:
			print("FALHA %s: chave nova não gerou arquivo novo" % arq)
			falhas += 1
		# recorte (vestido cortado na cintura): do disco igual ao calculado
		Lore._sup_ajustadas[chave] = a
		var origem := range(a.size())
		var r1: Array = Lore._recorte(chave, chave + "|sem[]|cima", origem, {0: true}, d)
		for t in Lore._gravando:
			WorkerThreadPool.wait_for_task_completion(t)
		Lore._gravando.clear()
		var r2: Array = Lore._recorte(chave, chave + "|sem[]|cima", origem, {0: true}, d)
		if var_to_bytes(r1) != var_to_bytes(r2) or (r1[1] as Array).is_empty():
			print("FALHA %s: recorte do disco diferente" % arq)
			falhas += 1
		var m: ArrayMesh = Lore._malha_de(b)
		if m.get_surface_count() != b.size():
			print("FALHA %s: malha montada com %d superfícies" % [arq, m.get_surface_count()])
			falhas += 1
		raiz.queue_free()
	for f in DirAccess.get_files_at(Lore.PASTA_AJUSTE):
		DirAccess.remove_absolute(Lore.PASTA_AJUSTE + f)
	print("lore_ajuste_disco: ", "OK" if falhas == 0 else "%d falhas" % falhas)
	quit(1 if falhas else 0)
