extends SceneTree
# Mundo por pedaços, parte 10 (2026-12-17): o calçamento, as trilhas e o meio-fio das cidades (vilas_mundo.gd _montar)
# nascem aos poucos, VILA_QUADRO_US por quadro, em vez de travar um quadro inteiro quando o herói chega perto.
# Confere com as vilas do mundo.json de verdade:
# (1) cada vila montada aos poucos sai igual à montada de uma vez (mesmos nós, malhas, caixas, MultiMesh com as mesmas
#     posições e cores, e o mesmo chão sem mato);
# (2) nenhum quadro da obra passa muito do orçamento (o maior pedaço);
# (3) a vila que sai no meio da obra (herói longe) para sem erro, libera a próxima, e montada de novo sai igual.
# Rodar: godot --headless --path godot-prototipo -s ../ferramentas/testes/vilas_aos_poucos.gd   (CI: scripts-godot.yml)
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

# malha/material: o mesmo objeto (modelos e materiais guardados) ou, o que nasce novo a cada vila (o quadrado da luz do
# lampião), o tipo e a caixa
static func rec(r) -> Variant:
	if r == null:
		return null
	if r is Mesh and r.resource_path == "" and r is PrimitiveMesh:
		return [r.get_class(), r.get_aabb()]
	if r is Material and r.resource_path == "" and r.get_reference_count() <= 3:
		return [r.get_class()]
	return r

static func assinatura(no: Node) -> Array:
	var l: Array = []
	for c in no.get_children():
		var s: Array = [c.get_class()]
		if c is GeometryInstance3D:
			s.append_array([c.visibility_range_end, c.cast_shadow, c.transform])
		if c is MeshInstance3D and c.mesh != null:
			s.append(c.mesh.get_aabb())
			for i in c.mesh.get_surface_count():
				s.append([c.mesh.surface_get_array_len(i), c.mesh.surface_get_array_index_len(i)])
			s.append(rec(c.material_override))
		if c is MultiMeshInstance3D:
			var mm: MultiMesh = c.multimesh
			s.append_array([rec(mm.mesh), mm.instance_count, rec(c.material_override)])
			for j in mm.instance_count:
				s.append(mm.get_instance_transform(j))
				if mm.use_colors:
					s.append(mm.get_instance_color(j))
		s.append(assinatura(c))
		l.append(s)
	return l

func _rodar() -> void:
	await process_frame
	var m := Principal.new()
	m.mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	m.terreno = load("res://terreno.gd").new(m.mundo)
	root.add_child(m)
	var V = load("res://vilas_mundo.gd").new(m)
	m.add_child(V)
	V.set_process(false) # a obra anda pelo process_frame da árvore; o _process (olhar o herói) não entra no teste
	V._pedido = true
	ResourceLoader.load_threaded_request(V.ARQUIVO)
	ResourceLoader.load_threaded_request(V.FOGUEIRA)
	while ResourceLoader.load_threaded_get_status(V.ARQUIVO) == ResourceLoader.THREAD_LOAD_IN_PROGRESS or ResourceLoader.load_threaded_get_status(V.FOGUEIRA) == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
		OS.delay_msec(5)
	# (4) FPS 23/12: a carga anda uma etapa por quadro (vilas, prédios da cidade, fogueira) e "malhas" só enche no fim
	var etapas := 0
	var mesmo_quadro: bool = V._carregado() or V._carregado() # a segunda chamada no mesmo quadro não anda
	ok(not mesmo_quadro and V._carga == 1 and V.malhas.is_empty(), "carga: uma etapa no primeiro quadro, malhas ainda vazia")
	while not V._carregado() and etapas < 10:
		etapas += 1
		await process_frame
	ok(etapas == 2, "carga em 3 quadros (%d)" % (etapas + 1))
	ok(V.malhas.has("fogueira") and V.malhas.has("portao_madeira") and V.malhas.size() > 20, "modelo das vilas carregado (%d peças)" % V.malhas.size())
	var cidades := 0
	for Vi in V.vilas:
		var id := str(Vi.id)
		# de uma vez (como antes)
		Engine.set_meta("vilas_tudo_junto", true)
		var t0 := Time.get_ticks_usec()
		V._montar(Vi)
		var t_junto := Time.get_ticks_usec() - t0
		Engine.remove_meta("vilas_tudo_junto")
		ok(not V._obra, "%s: de uma vez termina no mesmo quadro" % id)
		var a := assinatura(V.montadas[id])
		var sm_a := str(V._sm_grade)
		V.montadas[id].free()
		V.montadas.erase(id)
		V._sm_grade = {}
		V._sm_feitas = {}
		# aos poucos
		var maior := 0
		var quadros := 0
		V._montar(Vi)
		maior = Time.get_ticks_usec() - V._q0
		while V._obra:
			await process_frame
			quadros += 1
			maior = maxi(maior, Time.get_ticks_usec() - V._q0)
		var b := assinatura(V.montadas[id])
		var igual := str(a) == str(b) and sm_a == str(V._sm_grade)
		if not igual:
			print("  sm igual: ", sm_a == str(V._sm_grade), " filhos ", a.size(), " x ", b.size())
			for i in mini(a.size(), b.size()):
				if str(a[i]) != str(b[i]):
					print("  filho ", i, ": ", str(a[i]).left(300))
					print("  filho ", i, ": ", str(b[i]).left(300))
					break
		if Vi.get("cidade") is Dictionary:
			cidades += 1
		print("VILAS_AOS_POUCOS %s: de uma vez %.1f ms, aos poucos %d quadros, maior pedaço %.1f ms" % [id, t_junto / 1000.0, quadros + 1, maior / 1000.0])
		ok(igual, "%s: aos poucos sai igual a de uma vez" % id)
		ok(maior < V.VILA_QUADRO_US + 12000, "%s: nenhum pedaço muito acima do orçamento (%.1f ms)" % [id, maior / 1000.0])
		V.montadas[id].free()
		V.montadas.erase(id)
		V._sm_grade = {}
		V._sm_feitas = {}
	# só o Juncal tem calçamento desde que as cidades fixas saíram (André 2026-12-21)
	ok(cidades >= 1, "cidades com calçamento no teste (%d)" % cidades)
	# a vila sai no meio da obra
	var aur: Dictionary = {}
	for Vi in V.vilas:
		if str(Vi.id) == "juncal":
			aur = Vi
	ok(not aur.is_empty(), "Juncal no mundo.json")
	# o Juncal virou o bloco simples da vila (2026-12-24): monta em ~3 quadros, então confere logo no primeiro.
	# 24/12: orçamento 0 nesta parte (a obra pausa em todo ponto): numa máquina rápida do GitHub ela terminava no 1º quadro
	# e o teste falhava sem nada ter mudado; assim são os mesmos quadros em toda máquina
	V.quadro_us = 0
	V._montar(aur)
	await process_frame
	ok(V._obra, "Juncal ainda montando depois de 1 quadro")
	V.montadas[str(aur.id)].queue_free()
	V.montadas.erase(str(aur.id))
	for i in 5:
		await process_frame
	ok(not V._obra and not V._sm_liga, "obra parou e liberou a próxima")
	ok(not V._sm_feitas.has(str(aur.id)), "vila que não terminou não fica marcada como feita")
	V.quadro_us = V.VILA_QUADRO_US
	V._sm_grade = {}
	Engine.set_meta("vilas_tudo_junto", true)
	V._montar(aur)
	var a2 := assinatura(V.montadas[str(aur.id)])
	V.montadas[str(aur.id)].free()
	V.montadas.erase(str(aur.id))
	V._sm_grade = {}
	V._sm_feitas = {}
	V._montar(aur)
	Engine.remove_meta("vilas_tudo_junto")
	ok(str(a2) == str(assinatura(V.montadas[str(aur.id)])), "montada de novo sai igual")
	print("FALHAS ", falhas)
	quit(1 if falhas > 0 else 0)
