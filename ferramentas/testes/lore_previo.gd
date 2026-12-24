extends SceneTree
# Encaixe prévio do Lore (godot-prototipo/lore.gd previo_*, André 2026-12-23: "todos esses modelos ficarem salvos no
# celular"): numa linha de fundo, o celular faz o encaixe dos trajes de bot e guarda no disco. Confere que o arquivo que
# a fila prévia grava tem o MESMO nome e os MESMOS bytes do que o vestir de verdade gravaria (o vestir seguinte acha e
# não ajusta no quadro), que a Arcana e o conjunto (peito + calça + calçado) entram, e que uma segunda rodada não refaz.
# Corpo de teste: esqueleto com os ossos do próprio doador + uma caixa como "pele" (os modelos do jogo não estão no checkout).
# Uso: godot --headless --path godot-prototipo -s ../ferramentas/testes/lore_previo.gd
const Lore := preload("res://lore.gd")
const LORE_TESTE := {"pecas": {"armadura_f_r2": ["Arcana", "peito", ["ruiva"]], "chinesa": ["Chinesa", "peito", ["ruiva"]], "terno": ["Terno", "peito", ["cabelo_m"]]}, "partes": {}, "foraDoAlbum": []}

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
	for dic in [Lore._sup_ajustadas, Lore._ajustadas, Lore._origens, Lore._materiais, Lore._nome_disco, Lore._indice, Lore._pre, Lore._texturas, Lore._tex_ref, Lore._previo_corpos, Lore._previo_pele, Lore._previo_malha]:
		dic.clear()
	Lore._previo_fila.clear()
	Lore._previo_planejar.clear()
	Lore._indice_lido = false

func _limpar_disco() -> void:
	DirAccess.make_dir_recursive_absolute(Lore.PASTA_AJUSTE)
	for f in DirAccess.get_files_at(Lore.PASTA_AJUSTE):
		DirAccess.remove_absolute(Lore.PASTA_AJUSTE + f)

func _arquivos() -> Dictionary:
	var r := {}
	for f in DirAccess.get_files_at(Lore.PASTA_AJUSTE):
		if f.ends_with(".bin") and not f.begins_with("malha_") and not f.begins_with("ok_"):
			r[f] = FileAccess.get_file_as_bytes(Lore.PASTA_AJUSTE + f)
	return r

func _rodar_previo(raiz: Node3D, esq: Skeleton3D) -> int:
	Lore.previo_corpo(raiz, esq, LORE_TESTE)
	var quadros := 0
	while Lore.previo_falta() > 0 and quadros < 3000:
		Lore.previo_passo(1.0, true)
		await process_frame
		quadros += 1
	_esperar_gravar()
	return quadros

func _rodar() -> void:
	await process_frame
	var falhas := 0
	var c := _corpo("armadura_f")
	var raiz: Node3D = c[0]
	var esq: Skeleton3D = c[1]
	var combos: Array = Lore._previo_combos(Lore._masc(esq), LORE_TESTE)
	print("trajes: ", combos)
	if combos.size() != 3: # Arcana + Arcana de peito + Chinesa (o Terno é de rapaz)
		print("FALHA: esperava 3 trajes no corpo de moça")
		falhas += 1
	# 1) o vestir de verdade, cada traje numa sessão nova: os arquivos que ele grava
	_limpar_disco()
	var sem_previo := {} # combo -> ms do vestir inteiro nesta máquina (a régua do passo 3)
	for combo in combos:
		_sessao_nova()
		raiz.set_meta("lore", combo)
		Lore._tirar(raiz, esq)
		var ts := Time.get_ticks_usec()
		Lore.vestir(raiz, esq)
		sem_previo[combo] = (Time.get_ticks_usec() - ts) / 1000.0
		_esperar_gravar()
	Lore._tirar(raiz, esq)
	var de_verdade := _arquivos()
	# 2) só a fila prévia, disco limpo
	_limpar_disco()
	_sessao_nova()
	var t0 := Time.get_ticks_msec()
	var q: int = await _rodar_previo(raiz, esq)
	var previos := _arquivos()
	print("prévio: %d arquivos em %d quadros (%d ms); vestir gravou %d (com recortes)" % [previos.size(), q, Time.get_ticks_msec() - t0, de_verdade.size()])
	if previos.is_empty():
		print("FALHA: a fila prévia não gravou nada")
		falhas += 1
	for f in de_verdade:
		if not previos.has(f):
			print("FALHA: o prévio não fez %s (o vestir fez)" % f)
			falhas += 1
	for f in previos:
		if not de_verdade.has(f):
			print("FALHA: %s não é o nome que o vestir usaria" % f)
			falhas += 1
		elif de_verdade[f] != previos[f]:
			print("FALHA: %s com bytes diferentes do vestir" % f)
			falhas += 1
	if Lore._indice.size() < 2: # armadura_f e chinesa
		print("FALHA: índice sem as chaves do prévio (%d)" % Lore._indice.size())
		falhas += 1
	# 3) vestir depois do prévio: não ajusta no quadro (lê do disco)
	for combo in combos:
		_sessao_nova()
		raiz.set_meta("lore", combo)
		Lore._tirar(raiz, esq)
		var n := 0
		while not Lore.preparar(raiz, esq, combo) and n < 600: # como online.gd: lê e carrega no fundo antes de vestir
			await process_frame
			n += 1
		var t1 := Time.get_ticks_usec()
		Lore.vestir(raiz, esq)
		var ms := (Time.get_ticks_usec() - t1) / 1000.0
		print("  vestir %s depois do prévio: %.1f ms (sem o prévio %.1f ms)" % [combo, ms, sem_previo[combo]])
		# máquina normal: até 20 ms. Máquina do CI 6x mais lenta (24/12: 24 ms no lugar de 4): vale a razão com o vestir
		# inteiro medido nela mesma, que o prévio tem que cortar para menos de 1/5
		if ms > 20.0 and ms > sem_previo[combo] / 5.0: # (sobra subir a malha para a placa, os ossos e as molas)
			print("FALHA: vestir depois do prévio ainda pesado")
			falhas += 1
		_esperar_gravar()
	var depois := _arquivos()
	for f in previos:
		if depois.get(f) != previos[f]:
			print("FALHA: o vestir refez %s" % f)
			falhas += 1
	# 4) segunda rodada (outra sessão, mesmo disco): nada a refazer
	_sessao_nova()
	Lore._tirar(raiz, esq)
	await _rodar_previo(raiz, esq)
	if Lore._previo_pele.size() != 0:
		print("FALHA: a segunda rodada leu a pele da placa sem precisar")
		falhas += 1
	if _arquivos() != depois:
		print("FALHA: a segunda rodada mudou arquivos")
		falhas += 1
	raiz.queue_free()
	_limpar_disco()
	print("lore_previo: ", "OK" if falhas == 0 else "%d falhas" % falhas)
	quit(1 if falhas else 0)
