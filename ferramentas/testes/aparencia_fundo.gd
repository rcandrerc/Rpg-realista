extends SceneTree
# Entrada (2026-12-17): o penteado, o rosto e o formato do olho salvos são pedidos numa linha de fundo logo no começo
# da entrada (main.pedir_aparencia_salva). Confere:
# 1) rosto.pedir + rosto._cena: chegando pelo fundo, ainda vindo (cópia separada) e sem pedido dão a mesma cena
#    (mesmos nós, malhas e esqueleto) que o load() de antes;
# 2) penteado.pedir chega pelo fundo (pronto) com a mesma cena;
# 3) main.gd pede a aparência salva antes de montar o herói e pula os corpos do criador (#423: o herói abre o mesmo
#    arquivo e a linha principal esperando um carregamento de fundo pode travar no 4.7).
# Uso: godot --headless --path godot-prototipo -s ferramentas/testes/aparencia_fundo.gd

const Rosto = preload("res://rosto.gd")
const Penteado = preload("res://penteado.gd")

var falhas := 0

func _falha(t: String) -> void:
	falhas += 1
	print("FALHOU ", t)

# assinatura de uma cena: nós (caminho, classe), malhas (superfícies, vértices), esqueletos (ossos)
func _assin(ps: PackedScene) -> Array:
	var r: Array = []
	var no := ps.instantiate()
	var pilha: Array = [no]
	while not pilha.is_empty():
		var n: Node = pilha.pop_back()
		var s := "%s|%s" % [no.get_path_to(n), n.get_class()]
		if n is MeshInstance3D and n.mesh:
			s += "|%d" % n.mesh.get_surface_count()
			for i in n.mesh.get_surface_count():
				s += ",%d" % (n.mesh as ArrayMesh).surface_get_array_len(i) if n.mesh is ArrayMesh else ""
		if n is Skeleton3D:
			s += "|%d" % n.get_bone_count()
			for b in n.get_bone_count():
				s += "," + n.get_bone_name(b)
		r.append(s)
		for c in n.get_children():
			pilha.append(c)
	no.free()
	r.sort()
	return r

func _esperar(arq: String) -> void:
	var t0 := Time.get_ticks_msec()
	while ResourceLoader.load_threaded_get_status(arq) == ResourceLoader.THREAD_LOAD_IN_PROGRESS and Time.get_ticks_msec() - t0 < 60000:
		OS.delay_msec(5)

func _initialize() -> void:
	var casos := 0
	# 1) rosto: pelo fundo, sem pedido e ainda vindo
	for d in ["vf1", "vf2"]:
		var arq: String = Rosto._arquivo(d)
		if not ResourceLoader.exists(arq):
			_falha("sem %s" % arq)
			continue
		var base := _assin(ResourceLoader.load(arq, "", ResourceLoader.CACHE_MODE_IGNORE_DEEP))
		Rosto.pedir(d)
		if not Rosto._pedidos.has(d):
			_falha("rosto.pedir(%s) não pediu" % d)
		var vindo: PackedScene = Rosto._cena(d) # logo depois do pedido: normalmente ainda vindo (cópia separada)
		if vindo == null or _assin(vindo) != base:
			_falha("rosto %s: cena (logo após o pedido) diferente" % d)
		_esperar(arq)
		var fundo: PackedScene = Rosto._cena(d)
		if fundo == null or _assin(fundo) != base:
			_falha("rosto %s: cena do fundo diferente" % d)
		if Rosto._pedidos.has(d) and ResourceLoader.load_threaded_get_status(arq) != ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			_falha("rosto %s: pedido ficou pendurado" % d)
		var sem: PackedScene = Rosto._cena(d) # sem pedido: o load() de antes
		if sem == null or _assin(sem) != base:
			_falha("rosto %s: cena sem pedido diferente" % d)
		casos += 3
	# rosto.pedir de doador inexistente ou vazio: nada pedido
	Rosto.pedir("")
	Rosto.pedir("nao_existe_xyz")
	if Rosto._pedidos.has("") or Rosto._pedidos.has("nao_existe_xyz"):
		_falha("rosto.pedir pediu doador que não existe")
	casos += 1
	# 2) penteado pelo fundo
	var d2 := "vc1"
	var arq2: String = Penteado._arquivo(d2)
	if ResourceLoader.exists(arq2):
		var base2 := _assin(ResourceLoader.load(arq2, "", ResourceLoader.CACHE_MODE_IGNORE_DEEP))
		Penteado.pedir(d2)
		_esperar(arq2)
		if not Penteado.pronto(d2):
			_falha("penteado %s não chegou pelo fundo" % d2)
		elif _assin(Penteado._cenas[d2]) != base2:
			_falha("penteado %s: cena do fundo diferente" % d2)
		casos += 1
	else:
		_falha("sem %s" % arq2)
	# 3) main.gd: pede antes do herói e pula os corpos do criador
	var src := FileAccess.get_file_as_string("res://main.gd")
	var i_ped := src.find("\n\tpedir_aparencia_salva()")
	var i_heroi := src.find("criar_heroi(")
	if i_ped < 0 or i_heroi < 0 or i_ped > i_heroi:
		_falha("main.gd não chama pedir_aparencia_salva() antes de criar_heroi")
	var f := src.find("func pedir_aparencia_salva()")
	var corpo := src.substr(f, src.find("\nfunc ", f + 10) - f) if f >= 0 else ""
	if corpo.count("in corpos") < 2:
		_falha("pedir_aparencia_salva não pula os corpos do criador (#423)")
	casos += 2
	print("APARENCIA_FUNDO %s: %d casos, %d falhas" % ["ok" if falhas == 0 else "FALHOU", casos, falhas])
	quit(1 if falhas else 0)
