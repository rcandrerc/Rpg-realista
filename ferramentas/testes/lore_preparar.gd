extends SceneTree
# Pré-leitura do Lore (godot-prototipo/lore.gd preparar, André 2026-12-23: travada de 0,9 s ao entrar no app 5554, 359 ms
# dela lendo os ajustes do disco e carregando texturas no quadro). Confere que, numa "sessão nova" (memória limpa, disco
# guardado), preparar começa devolvendo false, fica true depois que a linha de fundo lê tudo, e que o vestir seguinte
# usa o que foi lido (nada de ler o disco nem ajustar no quadro) e sai IGUAL ao da primeira vez.
# Corpo de teste: esqueleto com os ossos do próprio doador + uma caixa como "pele" (os modelos do jogo não estão no checkout).
# Uso: godot --headless --path godot-prototipo -s ../ferramentas/testes/lore_preparar.gd
const Lore := preload("res://lore.gd")

func _initialize() -> void:
	_rodar.call_deferred()

func _t(a: Array) -> Transform3D:
	return Transform3D(Basis(Vector3(a[0], a[1], a[2]), Vector3(a[3], a[4], a[5]), Vector3(a[6], a[7], a[8])), Vector3(a[9], a[10], a[11]))

func _corpo(arq: String) -> Array:
	var d: Dictionary = Lore.dados(arq)
	var raiz := Node3D.new()
	root.add_child(raiz)
	var esq := Skeleton3D.new()
	raiz.add_child(esq)
	for o in d.ossos:
		esq.add_bone(o.nome)
	for o in d.ossos:
		if str(o.pai) != "":
			esq.set_bone_parent(esq.find_bone(o.nome), esq.find_bone(o.pai))
	var g := {}
	for o in d.ossos:
		g[o.nome] = _t(o.g)
	for o in d.ossos:
		esq.set_bone_rest(esq.find_bone(o.nome), g[o.nome] if str(o.pai) == "" else g[o.pai].affine_inverse() * g[o.nome])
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
	return [raiz, esq]

func _esperar_gravar() -> void:
	for t in Lore._gravando:
		WorkerThreadPool.wait_for_task_completion(t)
	Lore._gravando.clear()

func _sessao_nova() -> void:
	for dic in [Lore._sup_ajustadas, Lore._ajustadas, Lore._origens, Lore._materiais, Lore._nome_disco, Lore._indice, Lore._pre, Lore._texturas, Lore._tex_ref]:
		dic.clear()
	Lore._indice_lido = false

func _assinatura(esq: Skeleton3D) -> String:
	var r := []
	for mi in esq.get_children():
		if mi is MeshInstance3D and mi.has_meta("lore"):
			var m: ArrayMesh = mi.mesh
			for s in m.get_surface_count():
				r.append("%s:%s:%d" % [mi.get_meta("lore"), m.surface_get_name(s), m.surface_get_array_len(s)])
	return ",".join(r)

func _rodar() -> void:
	await process_frame
	var falhas := 0
	DirAccess.make_dir_recursive_absolute(Lore.PASTA_AJUSTE)
	for f in DirAccess.get_files_at(Lore.PASTA_AJUSTE):
		DirAccess.remove_absolute(Lore.PASTA_AJUSTE + f)
	# traje inteiro + armadura nas pernas (recorte) e nos pés, como os bots
	for combo in ["armadura_f_r2", "armadura_f_r1+armadura_f_r3__baixo+armadura_f_r4__pe"]:
		_sessao_nova()
		var c := _corpo("armadura_f")
		var raiz: Node3D = c[0]
		var esq: Skeleton3D = c[1]
		raiz.set_meta("lore", combo)
		var t0 := Time.get_ticks_usec()
		Lore.vestir(raiz, esq)
		var t_primeira := Time.get_ticks_usec() - t0
		var ass1 := _assinatura(esq)
		_esperar_gravar()
		Lore._tirar(raiz, esq)
		_sessao_nova() # "outra sessão": só o disco ficou
		var quadros := 0
		var primeiro: bool = Lore.preparar(raiz, esq, combo)
		while not Lore.preparar(raiz, esq, combo) and quadros < 600:
			await process_frame
			quadros += 1
		if primeiro:
			print("FALHA %s: preparar devolveu true sem nada na memória" % combo)
			falhas += 1
		if quadros >= 600:
			print("FALHA %s: preparar nunca ficou pronto" % combo)
			falhas += 1
		var lidos := Lore._pre.size()
		var t1 := Time.get_ticks_usec()
		Lore.vestir(raiz, esq)
		var t_depois := Time.get_ticks_usec() - t1
		var ass2 := _assinatura(esq)
		print("%s: 1a vez %.1f ms; depois de preparar (%d quadros, %d arquivos) %.1f ms" % [combo, t_primeira / 1000.0, quadros, lidos, t_depois / 1000.0])
		if ass1 == "" or ass1 != ass2:
			print("FALHA %s: roupa diferente\n  %s\n  %s" % [combo, ass1, ass2])
			falhas += 1
		if lidos == 0:
			print("FALHA %s: nada foi lido na linha de fundo" % combo)
			falhas += 1
		for k in Lore._pre:
			if Lore._pre[k] != null:
				print("FALHA %s: arquivo lido e não usado (%s)" % [combo, k])
				falhas += 1
		if t_depois * 2 > t_primeira:
			print("FALHA %s: vestir depois de preparar não ficou mais rápido" % combo)
			falhas += 1
		if not Lore.preparar(raiz, esq, combo):
			print("FALHA %s: já vestido e preparar ainda pede coisa" % combo)
			falhas += 1
		_esperar_gravar()
		raiz.queue_free()
	for f in DirAccess.get_files_at(Lore.PASTA_AJUSTE):
		DirAccess.remove_absolute(Lore.PASTA_AJUSTE + f)
	print("lore_preparar: ", "OK" if falhas == 0 else "%d falhas" % falhas)
	quit(1 if falhas else 0)
