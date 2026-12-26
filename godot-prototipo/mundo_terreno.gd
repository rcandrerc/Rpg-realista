extends Node3D
# Chão do mundo grande (FASE 3, André 2026-11-08): Vael, a Ilha do Meio e Aurora em volta do mapa de hoje, e o mar.
# Alturas da grade do terreno.gd (dados/mundo_grade.json, a mesma conta do servidor: shared/mundo.js). O mapa de hoje
# (onde a grade vale 0) continua com o chão plano do main.gd; aqui sai só o resto, em pedaços de PEDACO x PEDACO
# quadrados da grade (cada pedaço é uma malha: a câmera só desenha os que vê, e os longe somem com a névoa).
# O mar é uma água por pedaço, só onde o fundo fica abaixo da linha d'água (não passa por cima da terra nem dos lagos).

const Triplanar = preload("res://triplanar.gd") # material triplanar que compila na PowerVR (Moto G54): 1 varying só
const PEDACO := 32 # quadrados da grade por pedaço (32 x 4 m = 128 m)
const LONGE := 1100.0 # m: além disso o pedaço some (a névoa já apagou)
# 2026-11-09 (mundo 2x maior, celular): perto o pedaço tem a grade inteira (4 m); passando de PERTO m da câmera ele
# troca por uma malha de 16 m (1/16 dos triângulos, sem sombra) com uma saia em volta para não abrir fresta na emenda
const PERTO := 300.0
const PASSO_LONGE := 4

var T # terreno.gd
var _mat_chao: ShaderMaterial
var _mat_mar: ShaderMaterial
var fazendas := PackedVector3Array() # x, z, raio das fazendas de plantio (main.gd): grama viva e terra arada

func _init(terreno) -> void:
	T = terreno
	name = "MundoGrande"

func _ready() -> void:
	if T.mundo_g.is_empty():
		return
	_mat_chao = ShaderMaterial.new()
	_mat_chao.shader = load("res://terreno_mundo.gdshader")
	_mat_chao.set_shader_parameter("grama_tex", load("res://modelos/forrest_ground_01.jpg"))
	_mat_chao.set_shader_parameter("pedra_tex", load("res://relevo/rocky_terrain_02_foto.jpg")) # pedra de foto nas encostas (André 2026-12-08, tingir-pedra.py)
	_mat_chao.set_shader_parameter("areia_tex", load("res://modelos/stony_dirt_path.jpg"))
	_mat_chao.set_shader_parameter("terra_tex", load("res://modelos/stony_dirt_path.jpg")) # estradas (a mesma terra das trilhas de hoje)
	for i in mini(2, fazendas.size()):
		_mat_chao.set_shader_parameter(["fazenda_a", "fazenda_b"][i], fazendas[i])
	T.ligar_mascara(_mat_chao) # estradas com a borda macia dos dois lados (máscara de 1 m)
	_mat_mar = ShaderMaterial.new()
	_mat_mar.shader = load("res://agua.gdshader")
	_mat_mar.set_shader_parameter("fundo_lago", 6.0)
	_mat_mar.set_shader_parameter("prof_uv", true) # fundura com sinal na UV.x (_agua_longe)
	_mat_mar.set_shader_parameter("escala_fundo", 2.2)
	_mat_mar.set_shader_parameter("ondas", 1.25)
	_mat_mar.set_shader_parameter("ondas_tex", load("res://agua_ondas.png"))
	var g: Dictionary = T.mundo_g
	var t_guarda := Time.get_ticks_msec()
	var veio := _da_guarda()
	Engine.set_meta("guarda_chao", [1 if veio else 0, Time.get_ticks_msec() - t_guarda]) # registro da entrada (lentidao.gd)
	if not veio: # abertura sem a guarda (primeira depois de mudar o mapa): monta e guarda para a próxima
		_gravando = true
		for pj in range(0, int(g.nz) - 1, PEDACO):
			for pi in range(0, int(g.nx) - 1, PEDACO):
				_pedaco(pi, pj, false)
		_gravando = false
		_guardar()
	_mar_aberto()
	var t_obras := Time.get_ticks_msec()
	_obras_lidas = _ler_obras()
	_gravando_obras = _obras_lidas == null and OS.get_environment("CAIS_VELHO") == ""
	_cais()
	t_obras -= Time.get_ticks_msec()
	_olhar(true) # o chão que já aparece na primeira tela (o resto da margem vem aos poucos, um pedaço por quadro)
	_rios()
	_pontes()
	t_obras += Time.get_ticks_msec()
	_minas_grandes()
	if _gravando_obras: # (o cais velho, CAIS_VELHO só da foto, não vai para a guarda)
		_guardar_obras()
	_gravando_obras = false
	if not Engine.has_meta("obras_teste"): # (obras_guarda.gd compara as listas dos dois jeitos)
		_arrays_obra = {}
	Engine.set_meta("guarda_obras", [0 if _obras_lidas == null else 1, Time.get_ticks_msec() - t_obras])
	_obras_lidas = null
	_obras_feitas = []

# ---------- Só o que está perto (André 2026-12-08: "carrega só o que o jogador vê, com uma margem para ir carregando
# antes de ele chegar"). Do mundo inteiro ficam montados só o chão de longe (grade de 16 m, ~1/10 dos vértices) e o
# mar; o chão de perto (grade de 4 m, o que se vê até PERTO m) nasce para os pedaços a menos de CRIA m da câmera e sai
# passando de SOLTA m. A imagem é a mesma: o pedaço de perto só aparece até PERTO + 20 m (visibility_range), bem dentro
# de CRIA, e o de longe continua igual. Andando, um pedaço por quadro, o mais perto primeiro; o que já devia estar na
# tela (teleporte, totem, entrada) monta na hora. A conta dos vértices roda numa linha de fundo (nada de tranco andando);
# no quadro só entra a malha pronta. O servidor e as contas de chão (terreno.gd) não mudam: aqui é só o desenho.
const CRIA := PERTO + 170.0 # m do centro do pedaço até a câmera: o pedaço de perto nasce
const SOLTA := CRIA + 90.0 # m: sai da cena
const JA := PERTO + 20.0 + 10.0 # m: já devia estar na tela (aparece até PERTO + 20 m do centro): monta na hora
const OLHAR_CADA := 0.2 # s entre uma conferência e outra
const DP = preload("res://destino_previo.gd") # teleporte: o destino já marcado (casinha, totem, missão) monta antes
const SALTO := 25.0 # m num quadro só: foi teleporte, confere na hora
var _ult_cam = null
var _centros := {} # Vector2i -> centro da caixa (_centro)
var _perto := {} # Vector2i(i0, j0) -> o MeshInstance3D do chão de perto, ou null (pedaço sem chão de perto)
var _fila: Array = [] # pedaços a pedir, o mais perto primeiro
var _pedidos := {} # Vector2i -> [id da tarefa (-1 já esperada), [resultado], versão]: contando numa linha de fundo
var _orfas: Array = [] # tarefas de pedaços que saíram antes de acabar a conta
var _ver := {} # Vector2i -> versão (sobe quando o pedaço sai ou o chão muda): resultado de versão velha não vale
const PEDIDOS_MAX := 3 # contas de pedaço ao mesmo tempo nas linhas de fundo
const MONTA_QUADRO := 1 # pedaços de perto que entram na cena por quadro (a malha pronta: ~0,3 ms cada)
var _olhar_t := 0.0
var n_perto_feitos := 0 # quantos pedaços de perto já nasceram (testes e registro)

func _camera_pos():
	var vp := get_viewport()
	var c := vp.get_camera_3d() if vp != null else null
	return c.global_position if c != null else null

# o centro da caixa da malha de perto do pedaço: é dele que o motor mede a distância da câmera para o
# visibility_range (renderer_scene_cull.cpp, transformed_aabb.get_center()), então é a mesma conta para nascer e sumir
func _centro(k: Vector2i) -> Vector3:
	if _centros.has(k):
		return _centros[k]
	var g: Dictionary = T.mundo_g
	var nx: int = g.nx
	var i1 := mini(k.x + PEDACO, nx - 1)
	var j1 := mini(k.y + PEDACO, int(g.nz) - 1)
	var h: PackedFloat32Array = g.h
	var y0 := INF
	var y1 := -INF
	for j in range(k.y, j1 + 1):
		for i in range(k.x, i1 + 1):
			var y: float = h[j * nx + i]
			y = y if absf(y) > 0.08 else y - 0.06 # a mesma altura do vértice (_arrays_perto)
			y0 = minf(y0, y)
			y1 = maxf(y1, y)
	var c := Vector3(float(g.x0) + (k.x + i1) * 0.5 * float(g.passo), (y0 + y1) * 0.5, float(g.z0) + (k.y + j1) * 0.5 * float(g.passo))
	_centros[k] = c
	return c

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:mundo_terreno", us_parte)
		if us_parte >= 1000:
			L_parte.ev("mundo_terreno", t0_parte)

func _process_parte(dt: float) -> void:
	if T == null or T.mundo_g.is_empty():
		return
	_colher(MONTA_QUADRO)
	_ligar_fila_longe()
	_pedir_fila()
	_olhar_t -= dt
	var cp = _camera_pos()
	if cp != null and (_ult_cam == null or (cp as Vector3).distance_to(_ult_cam) > SALTO):
		_olhar_t = 0.0 # teleporte (totem, volta à vila, entrada): confere já, neste quadro
	_ult_cam = cp
	if _olhar_t <= 0.0:
		_olhar_t = OLHAR_CADA
		_olhar(false)

# confere o que precisa nascer ou sair em volta da câmera
func _olhar(_tudo: bool) -> void:
	var cp = _camera_pos()
	if cp == null:
		return
	_olhar_longe(cp)
	var g: Dictionary = T.mundo_g
	var fila: Array = []
	var agora: Array = []
	for pj in range(0, int(g.nz) - 1, PEDACO):
		for pi in range(0, int(g.nx) - 1, PEDACO):
			var k := Vector2i(pi, pj)
			var ck := _centro(k)
			var d: float = (cp as Vector3).distance_to(ck)
			var vai := DP.perto(ck.x, ck.z, JA) # teleporte a caminho (destino_previo.gd): vai estar na tela na chegada
			if _perto.has(k):
				if d > SOLTA and not vai:
					_soltar_perto(k)
			elif d < JA:
				agora.append(k) # já devia estar na tela
			elif (d < CRIA or vai) and not _pedidos.has(k):
				fila.append([minf(d, DP.dist(ck.x, ck.z)), k]) # pela fila (linha de fundo), um por quadro
	fila.sort_custom(func(x, y): return x[0] < y[0])
	_fila = fila.map(func(e): return e[1])
	if not agora.is_empty():
		_ja(agora)

# os que já deviam estar na tela: todos de uma vez, em paralelo, e espera (entrada, teleporte, totem)
func _ja(lista: Array) -> void:
	for k in lista:
		if not _pedidos.has(k):
			_pedir_perto(k)
	for k in lista:
		var p = _pedidos.get(k)
		if p != null:
			WorkerThreadPool.wait_for_task_completion(p[0])
			p[0] = -1
	_colher(1 << 30, lista)

# um pedaço de perto pedido a uma linha de fundo (só a conta dos vértices; a malha nasce aqui, em _colher)
func _pedir_perto(k: Vector2i) -> void:
	var r := [null]
	var g := _retrato(T.mundo_g)
	var id := WorkerThreadPool.add_task(func(): r[0] = _arrays_perto(g, k.x, k.y), false, "chao perto")
	_pedidos[k] = [id, r, int(_ver.get(k, 0))]

func _pedir_fila() -> void:
	for i in range(_orfas.size() - 1, -1, -1):
		if WorkerThreadPool.is_task_completed(_orfas[i]):
			WorkerThreadPool.wait_for_task_completion(_orfas[i])
			_orfas.remove_at(i)
	while not _fila.is_empty() and _pedidos.size() < PEDIDOS_MAX:
		var k: Vector2i = _fila.pop_front()
		if not _perto.has(k) and not _pedidos.has(k):
			_pedir_perto(k)

# põe na cena os pedaços já contados (até n por quadro); so: só esses
func _colher(n: int, so: Array = []) -> void:
	var feitos := 0
	var cp = _camera_pos()
	for k in _pedidos.keys():
		if feitos >= n:
			return
		if not so.is_empty() and not so.has(k):
			continue
		var p: Array = _pedidos[k]
		if p[0] >= 0:
			if not WorkerThreadPool.is_task_completed(p[0]):
				continue
			WorkerThreadPool.wait_for_task_completion(p[0])
		_pedidos.erase(k)
		if int(p[2]) != int(_ver.get(k, 0)) or _perto.has(k):
			continue # saiu ou o chão mudou enquanto contava: o resultado não vale
		var ck := _centro(k)
		if cp != null and (cp as Vector3).distance_to(ck) > SOLTA and not DP.perto(ck.x, ck.z, JA):
			continue # a câmera foi para longe (teleporte) enquanto contava
		var r: Array = p[1][0] if p[1][0] is Array else []
		_perto[k] = null
		if not r.is_empty():
			_por_malha("Chao_%d_%d" % [k.x, k.y], r[0], r[1], r[2], r[3], PackedVector2Array())
		feitos += 1

func _soltar_perto(k: Vector2i) -> void:
	_ver[k] = int(_ver.get(k, 0)) + 1 # um pedido que ainda está contando não vale mais
	if _pedidos.has(k):
		if _pedidos[k][0] >= 0:
			_orfas.append(_pedidos[k][0]) # termina sozinha; a tarefa é esperada depois (WorkerThreadPool pede)
		_pedidos.erase(k)
	var n = _perto.get(k)
	_perto.erase(k)
	if n != null and is_instance_valid(n):
		remove_child(n)
		n.queue_free()

func _exit_tree_perto() -> void:
	for id in _orfas:
		WorkerThreadPool.wait_for_task_completion(id)
	_orfas.clear()
	for k in _pedidos:
		if _pedidos[k][0] >= 0:
			WorkerThreadPool.wait_for_task_completion(_pedidos[k][0])
	_pedidos.clear()

# ---------- Guarda do chão (guarda_malhas.gd): os pedaços do chão e do mar (_pedaco) prontos de uma abertura para a
# outra (~0,33 s -> 0,08 s no PC). A terraplenagem das bases (refazer) continua montando na hora, por cima.
const Guarda = preload("res://guarda_malhas.gd")
const GUARDA := "user://chao_mundo.bin"
const GUARDA_VERSAO := 2 # suba quando mudar _pedaco, _pedaco_longe, _agua_longe, _passos ou _malha (guarda-chao.mjs confere)
# 2: a guarda leva só o chão de longe e o mar; o chão de perto nasce perto da câmera (_olhar)
var _gravando := false
var _guarda: Array = [] # [nome, vs, ns, idx, cs, uvs] de cada malha montada em _pedaco

func _da_guarda() -> bool:
	var l = Guarda.ler(GUARDA, Guarda.chave(GUARDA_VERSAO))
	if typeof(l) != TYPE_ARRAY or l.is_empty():
		return false
	for e in l:
		if typeof(e) != TYPE_ARRAY or e.size() != 6:
			return false
	for e in l:
		_por_malha(str(e[0]), e[1], e[2], e[3], e[4], e[5])
	return true

func _guardar() -> void:
	if not _guarda.is_empty():
		Guarda.gravar(GUARDA, Guarda.chave(GUARDA_VERSAO), _guarda)
	_guarda = []

# ---------- Guarda das obras (Parte 3 do mundo por pedaços, André 2026-12-08): os cais com o armazém e as minas
# abandonadas saem de centenas de caixas e cilindros juntados um a um (~0,15 s no PC, mais de 1 s no celular, toda
# abertura). A conta só depende do mapa (mundo.json e a grade) e do desenho (OBRAS_VERSAO, guarda-chao.mjs cobra):
# na primeira abertura monta como sempre e grava as malhas prontas; nas outras só lê. O mesmo nó, as mesmas malhas e os
# mesmos materiais. Os barquinhos (o molde vem do transporte.gd) e a altura do armazém (casas e sólidos) continuam na hora.
const OBRAS := "user://obras_mundo.bin"
const OBRAS_VERSAO := 2 # suba quando mudar o desenho dos cais, do armazém ou das minas (guarda-chao.mjs confere)
var _obras_lidas = null # o que veio da guarda (Array) ou null: monta agora
var _obras_feitas: Array = [] # [grupo, índice do cais, nó] montados agora (vão para a guarda)

var _gravando_obras := false
var _arrays_obra := {} # MeshInstance3D -> as listas da malha (o que vai para a guarda, sem ler de volta da placa)

func _obra(no: Node3D, grupo: String, ic: int) -> void:
	if _gravando_obras:
		_obras_feitas.append([grupo, ic, no])

# o mesmo que st.commit() (SurfaceTool::commit = commit_to_arrays + add_surface_from_arrays + o material), guardando
# as listas: da guarda a malha sai pela mesma conta, igual bit a bit
func _malha_obra(mi: MeshInstance3D, st: SurfaceTool, mat: Material) -> ArrayMesh:
	var a := st.commit_to_arrays()
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	if mat != null:
		am.surface_set_material(0, mat)
	if _gravando_obras:
		_arrays_obra[mi] = a
	return am

func _ler_obras():
	if OS.get_environment("OBRAS_SEM_GUARDA") != "" or OS.get_environment("CAIS_VELHO") != "":
		return null
	var l = Guarda.ler(OBRAS, Guarda.chave(OBRAS_VERSAO))
	if typeof(l) != TYPE_ARRAY:
		return null
	for e in l:
		if typeof(e) != TYPE_ARRAY or e.size() != 5 or typeof(e[4]) != TYPE_ARRAY:
			return null
		for ms in e[4]:
			if typeof(ms) != TYPE_ARRAY or ms.size() != 4 or typeof(ms[0]) != TYPE_ARRAY:
				return null
	return l

func _guardar_obras() -> void:
	var inv := {}
	for k in _mats_cais:
		inv[_mats_cais[k]] = k
	var l: Array = []
	for o in _obras_feitas:
		var no: Node3D = o[2]
		var malhas: Array = []
		for mi in no.get_children():
			if not (mi is MeshInstance3D) or mi.mesh == null or mi.mesh.get_surface_count() != 1:
				return # algo fora do jeito de sempre: não guarda (monta de novo na próxima)
			var mat = "#terra" if mi.material_override != null else inv.get(mi.mesh.surface_get_material(0), "")
			if mat == "":
				return
			if not _arrays_obra.has(mi):
				return
			malhas.append([_arrays_obra[mi], mat, mi.visibility_range_end, int(mi.cast_shadow)])
		l.append([o[0], int(o[1]), str(no.name), no.transform, malhas])
	Guarda.gravar(OBRAS, Guarda.chave(OBRAS_VERSAO), l)

# monta as obras de um grupo com as malhas da guarda (na mesma ordem em que nasceriam)
func _por_obras(grupo: String) -> void:
	var lista: Array = T.m.get("cais", [])
	for e in _obras_lidas:
		if e[0] == "cais" and grupo == "cais" or e[0] == "armazem" and grupo == "cais" or e[0] == grupo and grupo == "mina":
			var no := Node3D.new()
			no.name = "armazem" if e[0] == "armazem" else str(e[2])
			no.transform = e[3]
			var ic := int(e[1])
			if e[0] == "armazem" and ic >= 0 and ic < lista.size() and lista[ic].has("loja"):
				var L: Dictionary = lista[ic].loja
				no.position.y = T.altura(float(L.x), float(L.z)) # casas e sólidos: na hora, como antes
			add_child(no)
			for ms in e[4]:
				var am := ArrayMesh.new()
				am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, ms[0])
				var mi := MeshInstance3D.new()
				if Engine.has_meta("obras_teste"):
					_arrays_obra[mi] = ms[0]
				if ms[1] == "#terra":
					mi.material_override = _mat_terra()
				else:
					am.surface_set_material(0, _mat_cais(str(ms[1])))
				mi.mesh = am
				mi.visibility_range_end = float(ms[2])
				mi.cast_shadow = int(ms[3]) as GeometryInstance3D.ShadowCastingSetting
				no.add_child(mi)
			if e[0] == "cais" and ic >= 0 and ic < lista.size():
				_barquinhos.call_deferred(no, lista[ic])

func _exit_tree() -> void:
	_exit_tree_perto()
	Guarda.esperar()

# uma malha de pedaço (chão perto, chão longe ou mar), montada agora ou vinda da guarda: o nó sai igual nos dois casos
func _por_malha(nome: String, vs: PackedVector3Array, ns: PackedVector3Array, idx: PackedInt32Array, cs: PackedColorArray, uvs: PackedVector2Array) -> void:
	if _gravando:
		_guarda.append([nome, vs, ns, idx, cs, uvs])
	if nome.begins_with("Chao_"):
		var perto := _malha(nome, vs, ns, idx, _mat_chao, true, cs)
		perto.visibility_range_end = PERTO
		perto.visibility_range_end_margin = 20.0
		add_child(perto)
		_perto[Vector2i(int(nome.get_slice("_", 1)), int(nome.get_slice("_", 2)))] = perto
		n_perto_feitos += 1
	else: # chão de longe e mar: os dados ficam guardados; a malha só existe a menos de CRIA_L m da câmera
		_soltar_longe(nome)
		var c := _centro_malha(vs)
		_longe[nome] = [vs, ns, idx, cs, uvs, c, null]
		var cp = _camera_pos()
		if cp == null or (cp as Vector3).distance_to(c) < CRIA_L:
			_ligar_longe(nome)

# ---------- Chão de longe e mar por distância (mundo por pedaços, parte 4, André 2026-12-15: "foque nas melhorias pra
# expansão do mapa"). O pedaço de longe e o mar de cada pedaço só aparecem até LONGE m (visibility_range_end, medido do
# centro da caixa até a câmera); além disso a névoa já apagou tudo. Então a malha só existe a menos de CRIA_L m e sai
# passando de SOLTA_L: a mesma imagem, e com o mapa maior a placa não carrega o mundo inteiro. Os vértices continuam na
# memória (vêm da guarda ou da conta), então nascer é só subir a malha pronta: até LONGE_QUADRO por quadro, o mais
# perto primeiro; a menos de JA_L (teleporte, entrada) nasce na hora.
const JA_L := LONGE + 10.0
const CRIA_L := LONGE + 160.0
const SOLTA_L := CRIA_L + 100.0
const LONGE_QUADRO := 2
var _longe := {} # nome (ChaoLonge_i_j / Mar_i_j) -> [vs, ns, idx, cs, uvs, centro da caixa, MeshInstance3D ou null]
var _fila_longe: Array = []
var n_longe_feitos := 0 # (testes e registro)

func _centro_malha(vs: PackedVector3Array) -> Vector3:
	if vs.is_empty():
		return Vector3.ZERO
	var cx := AABB(vs[0], Vector3.ZERO)
	for v in vs:
		cx = cx.expand(v)
	return cx.get_center()

func _ligar_longe(nome: String) -> void:
	var e = _longe.get(nome)
	if e == null or e[6] != null:
		return
	var mi: MeshInstance3D
	if nome.begins_with("ChaoLonge_"):
		mi = _malha(nome, e[0], e[1], e[2], _mat_chao, false, e[3])
		mi.visibility_range_begin = PERTO
		mi.visibility_range_begin_margin = 20.0
	else:
		mi = _malha(nome, e[0], e[1], e[2], _mat_mar, false, PackedColorArray(), e[4])
	add_child(mi)
	e[6] = mi
	n_longe_feitos += 1

func _soltar_longe(nome: String) -> void:
	var e = _longe.get(nome)
	if e == null or e[6] == null:
		return
	var n: Node = e[6]
	e[6] = null
	if is_instance_valid(n):
		remove_child(n)
		n.queue_free()

func _olhar_longe(cp: Vector3) -> void:
	var fila: Array = []
	for nome in _longe:
		var e: Array = _longe[nome]
		var d := cp.distance_to(e[5])
		var c5: Vector3 = e[5]
		var vai := DP.perto(c5.x, c5.z, JA_L) # teleporte a caminho (destino_previo.gd)
		if e[6] != null:
			if d > SOLTA_L and not vai:
				_soltar_longe(nome)
		elif d < JA_L:
			_ligar_longe(nome) # já devia estar na tela
		elif d < CRIA_L or vai:
			fila.append([minf(d, DP.dist(c5.x, c5.z)), nome])
	fila.sort_custom(func(x, y): return x[0] < y[0])
	_fila_longe = fila.map(func(x): return x[1])

func _ligar_fila_longe() -> void:
	var feitos := 0
	while feitos < LONGE_QUADRO and not _fila_longe.is_empty():
		var nome: String = _fila_longe.pop_front()
		var e = _longe.get(nome)
		if e != null and e[6] == null:
			_ligar_longe(nome)
			feitos += 1

# FASE 3, Parte 7b: os cais de madeira dos portos (mundo.cais, o mesmo tablado onde o servidor deixa andar): tábuas de
# madeira de verdade (construcao3d/medieval_wood), vigas dos lados e os esteios entrando no mar. 2 malhas por cais.
func _cais() -> void:
	var lista: Array = T.m.get("cais", [])
	if lista.is_empty():
		return
	var mat := _madeira_malha()
	var esteio := CylinderMesh.new()
	esteio.top_radius = 0.13
	esteio.bottom_radius = 0.15
	esteio.height = 5.0
	esteio.radial_segments = 8
	esteio.material = mat
	if OS.get_environment("CAIS_VELHO") == "": # o cais do mercante (André 2026-11-28); CAIS_VELHO=1 só para comparar na foto
		# continuam todos na entrada (André 2026-12-08: o que foi carregado de propósito para não travar fica): cada cais
		# leva ~30 ms no PC para montar, um tranco se nascesse no meio do caminho
		if _obras_lidas != null:
			_por_obras("cais")
			return
		for i in lista.size():
			_cais_porto(lista[i], i)
		return
	for c in lista:
		var no := Node3D.new()
		no.name = str(c.id)
		no.position = Vector3(float(c.x), 0.0, float(c.z))
		no.rotation.y = float(c.ry)
		add_child(no)
		var w: float = c.w
		var d: float = c.d
		var y1: float = c.y1
		var tab := MeshInstance3D.new() # tablado e as duas vigas da beira numa malha só
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for caixa in [[0.0, y1 - 0.09, w, 0.18], [-w / 2.0 + 0.1, y1 - 0.3, 0.2, 0.3], [w / 2.0 - 0.1, y1 - 0.3, 0.2, 0.3]]:
			var bm := BoxMesh.new()
			bm.size = Vector3(caixa[2], caixa[3], d)
			st.append_from(bm, 0, Transform3D(Basis(), Vector3(caixa[0], caixa[1], 0.0)))
		st.set_material(mat)
		tab.mesh = st.commit()
		tab.visibility_range_end = 260.0
		no.add_child(tab)
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = esteio
		var n := int(d / 3.0) + 1
		mm.instance_count = n * 2
		for i in n:
			for lado in 2:
				var z: float = -d / 2.0 + 0.4 + i * (d - 0.8) / maxf(1.0, n - 1)
				mm.set_instance_transform(i * 2 + lado, Transform3D(Basis(), Vector3((lado * 2 - 1) * (w / 2.0 - 0.1), y1 - 2.6, z)))
		var mi := MultiMeshInstance3D.new()
		mi.multimesh = mm
		mi.visibility_range_end = 260.0
		no.add_child(mi)

# depois da grade é mar até o horizonte: uma moldura de 4 quadrados em volta dela, no nível da água
func _mar_aberto() -> void:
	var g: Dictionary = T.mundo_g
	var x0: float = g.x0
	var z0: float = g.z0
	var x1: float = x0 + (int(g.nx) - 1) * float(g.passo)
	var z1: float = z0 + (int(g.nz) - 1) * float(g.passo)
	var L := 5000.0
	var y: float = T.agua.nivel
	var vs := PackedVector3Array()
	var idx := PackedInt32Array()
	for q in [[x0 - L, z0 - L, x1 + L, z0], [x0 - L, z1, x1 + L, z1 + L], [x0 - L, z0, x0, z1], [x1, z0, x1 + L, z1]]:
		var k := vs.size()
		vs.append_array([Vector3(q[0], y, q[1]), Vector3(q[2], y, q[1]), Vector3(q[0], y, q[3]), Vector3(q[2], y, q[3])])
		idx.append_array([k, k + 1, k + 3, k, k + 3, k + 2])
	var ns := PackedVector3Array()
	var uvs := PackedVector2Array()
	for v in vs:
		ns.append(Vector3.UP)
		uvs.append(Vector2(40.0, 0.0)) # mar aberto: fundo
	var mi := _malha("MarAberto", vs, ns, idx, _mat_mar, false, PackedColorArray(), uvs)
	mi.visibility_range_end = 0.0
	add_child(mi)

# perto: o chão de 4 m (só perto da câmera); longe: o chão de 16 m e o mar (o mundo inteiro, na guarda)
func _pedaco(i0: int, j0: int, perto := true, longe := true) -> void:
	var g: Dictionary = T.mundo_g
	var r := _arrays_perto(_retrato(g), i0, j0)
	if r.is_empty():
		return
	var i1 := mini(i0 + PEDACO, int(g.nx) - 1)
	var j1 := mini(j0 + PEDACO, int(g.nz) - 1)
	var agua: PackedInt32Array = r[4]
	if perto:
		var gravando := _gravando
		_gravando = false # o chão de perto não vai para a guarda
		_por_malha("Chao_%d_%d" % [i0, j0], r[0], r[1], r[2], r[3], PackedVector2Array())
		_gravando = gravando
	if not longe:
		return
	_pedaco_longe(i0, j0, i1, j1)
	if not agua.is_empty(): # água plana na linha d'água, só nos quadrados que têm fundo de mar
		_agua_longe(i0, j0, i1, j1)

# o que _arrays_perto lê da grade (os arrays empacotados são cópia na escrita: a terraplenagem das bases, que troca
# g.h no meio do jogo, não mexe no retrato que uma linha de fundo está lendo)
static func _retrato(g: Dictionary) -> Dictionary:
	return {"x0": float(g.x0), "z0": float(g.z0), "passo": float(g.passo), "nx": int(g.nx), "nz": int(g.nz), "h": g.h,
		"estrada": str(g.estrada), "rio": str(g.get("rio", ""))}

# os vértices do chão de perto de um pedaço: [vs, ns, idx, cs, agua], ou [] sem chão (o mapa de hoje inteiro).
# Só conta (nada de nó nem de placa): roda também numa linha de fundo (_pedir_perto)
static func _arrays_perto(g: Dictionary, i0: int, j0: int) -> Array:
	var nx: int = g.nx
	var nz: int = g.nz
	var h: PackedFloat32Array = g.h
	var passo: float = g.passo
	var x0: float = g.x0
	var z0: float = g.z0
	var i1 := mini(i0 + PEDACO, nx - 1)
	var j1 := mini(j0 + PEDACO, nz - 1)
	var w := i1 - i0 + 1
	var vs := PackedVector3Array()
	var ns := PackedVector3Array()
	var cs := PackedColorArray() # r = estrada de terra (shared/mundo.js abrirEstradas)
	var idx := PackedInt32Array()
	var agua := PackedInt32Array()
	var est: String = g.estrada
	var rio: String = g.rio
	for j in range(j0, j1 + 1):
		for i in range(i0, i1 + 1):
			var y: float = h[j * nx + i]
			# perto de 0 (a emenda com o mapa de hoje) fica um tiquinho embaixo do chão plano: sem briga de desenho
			vs.append(Vector3(x0 + i * passo, y if absf(y) > 0.08 else y - 0.06, z0 + j * passo))
			var hx: float = h[j * nx + mini(nx - 1, i + 1)] - h[j * nx + maxi(0, i - 1)]
			var hz: float = h[mini(nz - 1, j + 1) * nx + i] - h[maxi(0, j - 1) * nx + i]
			ns.append(Vector3(-hx, 2.0 * passo, -hz).normalized())
			cs.append(Color(float(est.unicode_at(j * nx + i) - 48) / 9.0 if est.length() > j * nx + i else 0.0,
				float(rio.unicode_at(j * nx + i) - 48) / 9.0 if rio.length() > j * nx + i else 0.0, 0)) # g = leito do rio
	for j in range(j1 - j0):
		for i in range(w - 1):
			var a := j * w + i
			var b := a + 1
			var c := a + w
			var d := c + 1
			var ha: float = h[(j + j0) * nx + i + i0]
			var hb: float = h[(j + j0) * nx + i + i0 + 1]
			var hc: float = h[(j + j0 + 1) * nx + i + i0]
			var hd: float = h[(j + j0 + 1) * nx + i + i0 + 1]
			if ha == 0.0 and hb == 0.0 and hc == 0.0 and hd == 0.0:
				continue # o mapa de hoje: o chão plano já desenha
			if absf(vs[a].y - vs[d].y) < absf(vs[b].y - vs[c].y):
				idx.append_array([a, b, d, a, d, c])
			else:
				idx.append_array([a, b, c, b, d, c])
			if minf(minf(ha, hb), minf(hc, hd)) < 0.0:
				agua.append_array([a, b, d, a, d, c])
	if idx.is_empty():
		return []
	return [vs, ns, idx, cs, agua]

# os índices da grade de PASSO_LONGE em PASSO_LONGE de a até b (o último é sempre b)
func _passos(a: int, b: int) -> Array:
	var r := []
	for i in range(a, b, PASSO_LONGE):
		r.append(i)
	r.append(b)
	return r

# o mesmo pedaço visto de longe: grade de 16 m e uma saia de 4 m para baixo na borda
func _pedaco_longe(i0: int, j0: int, i1: int, j1: int) -> void:
	var g: Dictionary = T.mundo_g
	var nx: int = g.nx
	var nz: int = g.nz
	var h: PackedFloat32Array = g.h
	var passo: float = g.passo
	var rio: String = g.get("rio", "")
	var xs := _passos(i0, i1)
	var zs := _passos(j0, j1)
	var w := xs.size()
	var vs := PackedVector3Array()
	var ns := PackedVector3Array()
	var cs := PackedColorArray()
	var idx := PackedInt32Array()
	for j in zs:
		for i in xs:
			var k: int = j * nx + i
			var y: float = h[k]
			vs.append(Vector3(float(g.x0) + i * passo, y if absf(y) > 0.08 else y - 0.06, float(g.z0) + j * passo))
			var hx: float = h[j * nx + mini(nx - 1, i + PASSO_LONGE)] - h[j * nx + maxi(0, i - PASSO_LONGE)]
			var hz: float = h[mini(nz - 1, j + PASSO_LONGE) * nx + i] - h[maxi(0, j - PASSO_LONGE) * nx + i]
			ns.append(Vector3(-hx, 2.0 * passo * PASSO_LONGE, -hz).normalized())
			cs.append(Color(0, float(rio.unicode_at(k) - 48) / 9.0 if rio.length() > k else 0.0, 0))
	for b in zs.size() - 1:
		for a in w - 1:
			# o mapa de hoje (tudo 0 no quadrado inteiro): o chão plano já desenha
			var zero := true
			for jj in range(zs[b], zs[b + 1] + 1):
				for ii in range(xs[a], xs[a + 1] + 1):
					if h[jj * nx + ii] != 0.0:
						zero = false
						break
				if not zero:
					break
			if zero:
				continue
			var q := b * w + a
			idx.append_array([q, q + 1, q + w + 1, q, q + w + 1, q + w])
	if idx.is_empty():
		return
	# saia: cada vértice da borda ganha um par 4 m abaixo, e a parede fecha a fresta com o pedaço vizinho
	var borda := []
	for a in w:
		borda.append(a)
	for b in range(1, zs.size()):
		borda.append(b * w + w - 1)
	for a in range(w - 2, -1, -1):
		borda.append((zs.size() - 1) * w + a)
	for b in range(zs.size() - 2, 0, -1):
		borda.append(b * w)
	borda.append(0)
	var base := vs.size()
	for n in borda.size():
		var v: Vector3 = vs[borda[n]]
		vs.append(v - Vector3(0, 4.0, 0))
		ns.append(ns[borda[n]])
		cs.append(cs[borda[n]])
	for n in borda.size() - 1:
		var a2: int = borda[n]
		var b2: int = borda[n + 1]
		idx.append_array([a2, b2, base + n + 1, a2, base + n + 1, base + n, a2, base + n + 1, b2, a2, base + n, base + n + 1])
	_por_malha("ChaoLonge_%d_%d" % [i0, j0], vs, ns, idx, cs, PackedVector2Array())

# 2026-11-09 (André: "as bordas são esquisitas"): a água do mar com a fundura de cada ponto (UV.x, em metros, negativa
# onde o chão já saiu da água). Perto da costa vai em quadrados de 4 m, com a mesma diagonal do chão: a fundura cai a
# zero exatamente onde o chão corta a água, então a beira fica rasa e transparente, com as ondinhas de espuma
# (agua.gdshader). Mar fundo (blocos de 16 m todos com mais de 3 m de água) vai num quadrado só (poucos triângulos).
const MAR_FUNDO := 3.0
func _agua_longe(i0: int, j0: int, i1: int, j1: int) -> void:
	var g: Dictionary = T.mundo_g
	var nx: int = g.nx
	var h: PackedFloat32Array = g.h
	var passo: float = g.passo
	var y: float = T.agua.nivel
	var xs := _passos(i0, i1)
	var zs := _passos(j0, j1)
	var vs := PackedVector3Array()
	var ns := PackedVector3Array()
	var uvs := PackedVector2Array()
	var idx := PackedInt32Array()
	var alt := func(i: int, j: int) -> float: # a mesma altura que o chão usa no vértice
		var a: float = h[j * nx + i]
		return a if absf(a) > 0.08 else a - 0.06
	var ponto := func(i: int, j: int) -> void:
		vs.append(Vector3(float(g.x0) + i * passo, y, float(g.z0) + j * passo))
		ns.append(Vector3.UP)
		uvs.append(Vector2(y - alt.call(i, j), 0.0))
	for b in zs.size() - 1:
		for a in xs.size() - 1:
			var molhado := false
			var fundo := true
			for jj in range(zs[b], zs[b + 1] + 1):
				for ii in range(xs[a], xs[a + 1] + 1):
					var hh: float = h[jj * nx + ii]
					if hh < y:
						molhado = true
					if hh > y - MAR_FUNDO:
						fundo = false
			if not molhado:
				continue
			if fundo:
				var k := vs.size()
				for q in [[xs[a], zs[b]], [xs[a + 1], zs[b]], [xs[a], zs[b + 1]], [xs[a + 1], zs[b + 1]]]:
					ponto.call(q[0], q[1])
				idx.append_array([k, k + 1, k + 3, k, k + 3, k + 2])
				continue
			for jj in range(zs[b], zs[b + 1]):
				for ii in range(xs[a], xs[a + 1]):
					var ha: float = alt.call(ii, jj)
					var hb: float = alt.call(ii + 1, jj)
					var hc: float = alt.call(ii, jj + 1)
					var hd: float = alt.call(ii + 1, jj + 1)
					if minf(minf(ha, hb), minf(hc, hd)) >= y:
						continue
					var k2 := vs.size()
					ponto.call(ii, jj)
					ponto.call(ii + 1, jj)
					ponto.call(ii, jj + 1)
					ponto.call(ii + 1, jj + 1)
					if absf(ha - hd) < absf(hb - hc): # a mesma diagonal do chão (_pedaco)
						idx.append_array([k2, k2 + 1, k2 + 3, k2, k2 + 3, k2 + 2])
					else:
						idx.append_array([k2, k2 + 1, k2 + 2, k2 + 1, k2 + 3, k2 + 2])
	if not idx.is_empty():
		_por_malha("Mar_%d_%d" % [i0, j0], vs, ns, idx, PackedColorArray(), uvs)

func _malha(nome: String, vs: PackedVector3Array, ns: PackedVector3Array, idx: PackedInt32Array, mat: Material, sombra: bool, cs := PackedColorArray(), uvs := PackedVector2Array()) -> MeshInstance3D:
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = vs
	arr[Mesh.ARRAY_NORMAL] = ns
	if not uvs.is_empty():
		arr[Mesh.ARRAY_TEX_UV] = uvs
	if not cs.is_empty():
		arr[Mesh.ARRAY_COLOR] = cs
	arr[Mesh.ARRAY_INDEX] = idx
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var mi := MeshInstance3D.new()
	mi.name = nome
	mi.mesh = mesh
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if sombra else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.visibility_range_end = LONGE
	return mi

var _mat_madeira: StandardMaterial3D
func _madeira() -> StandardMaterial3D:
	if _mat_madeira == null:
		_mat_madeira = StandardMaterial3D.new()
		_mat_madeira.albedo_texture = load("res://construcao3d/medieval_wood_diff_1k.jpg")
		_mat_madeira.normal_enabled = true
		_mat_madeira.normal_texture = load("res://construcao3d/medieval_wood_nor_gl_1k.jpg")
		_mat_madeira.roughness = 0.85
		_mat_madeira.uv1_triplanar = true
		_mat_madeira.uv1_scale = Vector3(0.45, 0.45, 0.45)
	return _mat_madeira

# a madeira para pôr na malha: o próprio _madeira() ou, na PowerVR, o shader de 1 varying igual a ele (triplanar.gd)
var _madeira_pronta: Material
func _madeira_malha() -> Material:
	if _madeira_pronta == null:
		_madeira_pronta = Triplanar.de(_madeira())
	return _madeira_pronta

# FASE 3, Parte 4b: a água de cada rio (uma fita no nível da água, rio abaixo) e a cachoeira (o trecho em que o nível
# despenca vira uma cortina de água caindo). O leito já vem aberto na grade (shared/mundo.js abrirRios).
const LARG_AGUA := 8.0
func _rios() -> void:
	var mat_rio := ShaderMaterial.new()
	mat_rio.shader = load("res://rio.gdshader")
	mat_rio.set_shader_parameter("ondas_tex", load("res://agua_ondas.png")) # as mesmas ondinhas do mar (2026-12-08)
	var mat_cai := ShaderMaterial.new()
	mat_cai.shader = load("res://cachoeira.gdshader")
	for R in T.mundo_g.get("rios", []):
		var C: Array = R.curva
		var cai = R.get("cachoeira")
		var ic: int = int(cai.i) if cai != null else -1
		var trechos := [[0, ic - 1], [ic, C.size() - 1]] if ic > 0 else [[0, C.size() - 1]]
		for tr in trechos:
			var mi := _fita(C, int(tr[0]), int(tr[1]), LARG_AGUA, 0.0)
			if mi != null:
				mi.material_override = mat_rio
				add_child(mi)
		if ic > 0: # a cortina: do último ponto de cima ao primeiro de baixo, um pouco mais larga e para fora do barranco
			var mc := _fita(C, ic - 1, ic, LARG_AGUA + 1.0, 0.04, true)
			if mc != null:
				mc.material_override = mat_cai
				add_child(mc)

# fita de água pelos pontos [a..b] da curva (x, z, nível); UV.y = metros / 4 (a cachoeira: 0 em cima, 1 embaixo)
func _fita(C: Array, a: int, b: int, larg: float, sobe: float, cortina := false) -> MeshInstance3D:
	if b - a < 1:
		return null
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var s := 0.0
	var pts := []
	for k in range(a, b + 1):
		var p := Vector3(float(C[k][0]), float(C[k][2]) + sobe, float(C[k][1]))
		var q := Vector3(float(C[mini(k + 1, C.size() - 1)][0]), 0, float(C[mini(k + 1, C.size() - 1)][1]))
		var o := Vector3(float(C[maxi(k - 1, 0)][0]), 0, float(C[maxi(k - 1, 0)][1]))
		var dir := Vector3(q.x - o.x, 0, q.z - o.z).normalized()
		var lado := Vector3(-dir.z, 0, dir.x) * larg * 0.5
		if k > a:
			s += Vector2(p.x - pts[-1][0].x, p.z - pts[-1][0].z).length()
		var queda := 0.0
		if k < C.size() - 1:
			queda = clampf((float(C[k][2]) - float(C[k + 1][2])) / 0.6, 0.0, 1.0)
		pts.append([p, lado, s, queda])
	for k in pts.size() - 1:
		var p0: Array = pts[k]
		var p1: Array = pts[k + 1]
		var v0 := 0.0 if cortina else float(p0[2]) / 4.0
		var v1 := 1.0 if cortina else float(p1[2]) / 4.0
		var quad := [[p0[0] - p0[1], 0.0, v0, p0[3]], [p0[0] + p0[1], 1.0, v0, p0[3]], [p1[0] + p1[1], 1.0, v1, p1[3]], [p1[0] - p1[1], 0.0, v1, p1[3]]]
		for ix in [0, 1, 2, 0, 2, 3]:
			st.set_color(Color(quad[ix][3], 0, 0))
			st.set_uv(Vector2(quad[ix][1], quad[ix][2]))
			st.set_normal(Vector3.UP)
			st.add_vertex(quad[ix][0])
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.visibility_range_end = 320.0
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi

# Parte 4b: as pontes de madeira onde o rio cruza a estrada (o chão delas vem em mundo.json como peças sólidas):
# tablado na rampa da estrada (ya numa ponta, yb na outra), corrimão dos dois lados e esteios descendo até o leito
func _pontes() -> void:
	var mat := _madeira_malha()
	for c in T.mundo_g.get("pontes", []):
		var no := Node3D.new()
		no.name = str(c.id)
		no.position = Vector3(float(c.x), (float(c.ya) + float(c.yb)) / 2.0, float(c.z))
		no.rotation.y = float(c.ry)
		add_child(no)
		var w: float = c.w
		var d: float = c.d
		var inc := atan2(float(c.yb) - float(c.ya), d) # sobe de -z para +z (local)
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var tomba := Basis(Vector3.RIGHT, -inc)
		var pecas := [[0.0, -0.1, w, 0.2], [-w / 2.0 + 0.1, -0.35, 0.22, 0.3], [w / 2.0 - 0.1, -0.35, 0.22, 0.3], # tablado e vigas
			[-w / 2.0 + 0.08, 0.95, 0.12, 0.12], [w / 2.0 - 0.08, 0.95, 0.12, 0.12]] # corrimão
		for pc in pecas:
			var bm := BoxMesh.new()
			bm.size = Vector3(pc[2], pc[3], d)
			st.append_from(bm, 0, Transform3D(tomba, tomba * Vector3(pc[0], pc[1], 0.0)))
		var n := int(d / 2.5) + 1
		for i in n: # balaústres do corrimão
			for lado in [-1.0, 1.0]:
				var z: float = -d / 2.0 + 0.3 + i * (d - 0.6) / maxf(1.0, n - 1)
				var bm := BoxMesh.new()
				bm.size = Vector3(0.12, 1.0, 0.12)
				st.append_from(bm, 0, Transform3D(Basis(), tomba * Vector3(lado * (w / 2.0 - 0.08), 0.45, z)))
		st.set_material(mat)
		var mi := MeshInstance3D.new()
		mi.mesh = st.commit()
		mi.visibility_range_end = 300.0
		no.add_child(mi)
		# esteios: do tablado até abaixo do leito, a cada 4 m
		var es := CylinderMesh.new()
		es.top_radius = 0.16
		es.bottom_radius = 0.19
		es.height = 1.0
		es.radial_segments = 8
		es.material = mat
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = es
		var ne := int(d / 4.0) + 1
		mm.instance_count = ne * 2
		var fundo: float = float(c.get("nivel", 0.0)) - 1.6 - no.position.y
		for i in ne:
			for k in 2:
				var z: float = -d / 2.0 + 0.5 + i * (d - 1.0) / maxf(1.0, ne - 1)
				var topo: float = (tomba * Vector3(0, -0.3, z)).y
				var alt := maxf(0.5, topo - fundo)
				mm.set_instance_transform(i * 2 + k, Transform3D(Basis().scaled(Vector3(1, alt, 1)), Vector3((k * 2 - 1) * (w / 2.0 - 0.1), topo - alt / 2.0, (tomba * Vector3(0, 0, z)).z)))
		var mx := MultiMeshInstance3D.new()
		mx.multimesh = mm
		mx.visibility_range_end = 300.0
		no.add_child(mx)

# Chão nivelado das bases dos clãs (base_cla.gd _chao_das_bases, 2026-11-23): a grade mudou nesses pontos (k da grade);
# os pedaços que encostam neles (e nos vizinhos, por causa da normal) são montados de novo.
func refazer(mexidos: Dictionary) -> void:
	var g: Dictionary = T.mundo_g
	if g.is_empty() or mexidos.is_empty():
		return
	var nx: int = g.nx
	var nz: int = g.nz
	var ped := {}
	for k in mexidos:
		var i: int = int(k) % nx
		var j: int = int(k) / nx
		for di in [-1, 0, 1]:
			for dj in [-1, 0, 1]:
				var ii: int = clampi(i + di, 0, nx - 1)
				var jj: int = clampi(j + dj, 0, nz - 1)
				var pi: int = (ii / PEDACO) * PEDACO
				var pj: int = (jj / PEDACO) * PEDACO
				ped[Vector2i(pi, pj)] = true
				if ii % PEDACO == 0 and ii > 0:
					ped[Vector2i(pi - PEDACO, pj)] = true
				if jj % PEDACO == 0 and jj > 0:
					ped[Vector2i(pi, pj - PEDACO)] = true
					if ii % PEDACO == 0 and ii > 0:
						ped[Vector2i(pi - PEDACO, pj - PEDACO)] = true
	for p in ped:
		var tinha_perto: bool = _perto.get(p) != null
		_centros.erase(p) # a altura mudou
		_soltar_perto(p)
		for nome in ["ChaoLonge_%d_%d", "Mar_%d_%d"]:
			_soltar_longe(nome % [p.x, p.y])
			_longe.erase(nome % [p.x, p.y]) # (o mar pode sumir do pedaço aplainado)
		if p.x < nx - 1 and p.y < nz - 1:
			_pedaco(p.x, p.y, false, true)
			if tinha_perto:
				_ja([p]) # o de perto que estava na tela volta já com o chão novo; os outros nascem quando chegar perto


# ---------- Cais do mercante (André 2026-11-28, referência que ele fez: "caprichar mais nesse cais, vai receber
# mercante, mais robusto, madeira mais pesada, envelhecida", "uns barquinhos parados na lateral" e o armazém aberto do
# mercador junto do cais). Tablado de tábuas grossas de madeira velha sobre pilares redondos de pedra amarrados com
# corda, corda caída entre os pilares, tochas, caixas, barris e sacos, um guindaste do lado do navio e barquinhos
# amarrados do outro lado. O armazém (c.loja = o lugar do mercador, shared/dados.js beiraDoCais) fica do lado da raiz:
# alicerce de pedra, paredes de tábua no fundo e nos lados, frente aberta com o balcão, telhado de duas águas.
# Medidas do cais no espaço dele: x = largura (c.w), z = comprimento (terra em -d/2). Tudo junto por material (poucas
# malhas por cais, celular).
var _mats_cais := {}
func _mat_cais(k: String) -> Material:
	if _mats_cais.has(k):
		return _mats_cais[k]
	var mt: StandardMaterial3D
	match k:
		"velha", "escura":
			mt = _madeira().duplicate()
			mt.albedo_color = Color(0.86, 0.7, 0.54) if k == "velha" else Color(0.64, 0.5, 0.38)
			mt.roughness = 0.95
		"pedra":
			mt = StandardMaterial3D.new()
			mt.albedo_texture = load("res://construcao3d/T_RockTrim_BaseColor.png")
			mt.normal_enabled = true
			mt.normal_texture = load("res://construcao3d/T_RockTrim_Normal.png")
			mt.roughness = 0.9
			mt.uv1_triplanar = true
			mt.uv1_scale = Vector3(0.5, 0.5, 0.5)
			mt.albedo_color = Color(0.82, 0.8, 0.76)
		"chama":
			mt = StandardMaterial3D.new()
			mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			mt.albedo_color = Color(1.0, 0.62, 0.2)
		_:
			mt = StandardMaterial3D.new()
			mt.roughness = 0.95
			mt.albedo_color = {"corda": Color(0.62, 0.5, 0.33), "ferro": Color(0.2, 0.2, 0.22), "lona": Color(0.78, 0.7, 0.55),
				"vermelho": Color(0.55, 0.2, 0.18), "verde": Color(0.4, 0.48, 0.38), "breu": Color(0.025, 0.02, 0.018),
				"min_ferro": Color(0.46, 0.32, 0.26), "min_cristal": Color(0.62, 0.45, 0.95), "trilho": Color(0.3, 0.24, 0.2)}.get(k, Color.WHITE)
			if k == "min_cristal":
				mt.emission_enabled = true
				mt.emission = Color(0.35, 0.2, 0.7)
				mt.emission_energy_multiplier = 0.6
			elif k == "trilho":
				mt.metallic = 0.6
				mt.roughness = 0.55
	_mats_cais[k] = Triplanar.de(mt) # madeira e pedra triplanar: na PowerVR, o shader de 1 varying igual a ele
	return _mats_cais[k]

# monta as malhas juntando por material: _peca(k, malha, transform)
var _sts := {}
func _peca(k: String, malha: Mesh, t: Transform3D) -> void:
	if not _sts.has(k):
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		_sts[k] = st
	_sts[k].append_from(malha, 0, t)
func _bx(k: String, tam: Vector3, pos: Vector3, b := Basis()) -> void:
	var bm := BoxMesh.new()
	bm.size = tam
	_peca(k, bm, Transform3D(b, pos))
func _cil_c(k: String, r: float, h: float, pos: Vector3, b := Basis(), seg := 10, r2 := -1.0) -> void:
	var cm := CylinderMesh.new()
	cm.top_radius = r
	cm.bottom_radius = r if r2 < 0.0 else r2
	cm.height = h
	cm.radial_segments = seg
	cm.rings = 1
	_peca(k, cm, Transform3D(b, pos))
func _fechar(no: Node3D, alcance: float) -> void:
	for k in _sts:
		var st: SurfaceTool = _sts[k]
		var mi := MeshInstance3D.new()
		mi.mesh = _malha_obra(mi, st, _mat_cais(k)) # (= st.commit() com o material)
		mi.visibility_range_end = alcance
		if k == "corda" or k == "chama":
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		no.add_child(mi)
	_sts = {}

# corda caída entre dois pontos (catenária de leve) em n gomos
func _corda(a: Vector3, b: Vector3, cai: float, n := 6) -> void:
	var ant := a
	for i in range(1, n + 1):
		var u := float(i) / n
		var p := a.lerp(b, u) + Vector3(0, -cai * 4.0 * u * (1.0 - u), 0)
		var meio := (ant + p) * 0.5
		var dirv := p - ant
		_cil_c("corda", 0.025, dirv.length() + 0.02, meio, Basis(Quaternion(Vector3.UP, dirv.normalized())), 5)
		ant = p

# caixas, barris e sacos num canto (pos = chão, gira = ry da pilha)
func _carga(pos: Vector3, gira: float, tipo: int) -> void:
	var b := Basis(Vector3.UP, gira)
	match tipo:
		0: # caixas empilhadas
			_bx("escura", Vector3(0.7, 0.6, 0.7), pos + b * Vector3(0, 0.3, 0), b)
			_bx("velha", Vector3(0.6, 0.5, 0.6), pos + b * Vector3(0.05, 0.85, 0.02), Basis(Vector3.UP, gira + 0.2))
			_bx("escura", Vector3(0.55, 0.5, 0.55), pos + b * Vector3(0.68, 0.25, 0.1), Basis(Vector3.UP, gira - 0.15))
		1: # barris
			for q in [Vector3(0, 0, 0), Vector3(0.62, 0, 0.1), Vector3(0.3, 0, 0.58)]:
				_cil_c("velha", 0.27, 0.78, pos + b * q + Vector3(0, 0.39, 0), Basis(), 12, 0.24)
				_cil_c("ferro", 0.285, 0.05, pos + b * q + Vector3(0, 0.6, 0), Basis(), 12)
				_cil_c("ferro", 0.285, 0.05, pos + b * q + Vector3(0, 0.18, 0), Basis(), 12)
		2: # sacos e fardos de pano
			var sm := SphereMesh.new()
			sm.radius = 0.3
			sm.height = 0.42
			sm.radial_segments = 10
			sm.rings = 5
			for q in [Vector3(0, 0.2, 0), Vector3(0.5, 0.2, 0.08), Vector3(0.25, 0.52, 0.04)]:
				_peca("lona", sm, Transform3D(b.scaled(Vector3(1.0, 1.0, 0.8)), pos + b * q))
			_bx("vermelho", Vector3(0.7, 0.18, 0.5), pos + b * Vector3(-0.05, 0.09, 0.6), b)
			_bx("verde", Vector3(0.66, 0.18, 0.48), pos + b * Vector3(-0.03, 0.27, 0.6), Basis(Vector3.UP, gira + 0.1))
			_bx("vermelho", Vector3(0.62, 0.16, 0.46), pos + b * Vector3(-0.05, 0.44, 0.58), Basis(Vector3.UP, gira - 0.08))

func _tocha(pos: Vector3) -> void:
	_cil_c("escura", 0.05, 1.7, pos + Vector3(0, 0.85, 0), Basis(), 6)
	_cil_c("ferro", 0.1, 0.18, pos + Vector3(0, 1.75, 0), Basis(), 8, 0.06)
	var fogo := CylinderMesh.new()
	fogo.top_radius = 0.0
	fogo.bottom_radius = 0.09
	fogo.height = 0.28
	fogo.radial_segments = 6
	fogo.rings = 1
	_peca("chama", fogo, Transform3D(Basis(), pos + Vector3(0, 1.97, 0)))

# píer em pente (André 2026-12-16, shared/dados.js CAIS_PENTE): este cais tem as partes novas (praça, braços, ponta)?
func _tem_pente(c: Dictionary) -> bool:
	for k in T.m.get("cais", []):
		if str(k.get("de", "")) == str(c.id):
			return true
	return false

func _cais_porto(c: Dictionary, ic := -1) -> void:
	if c.has("parte"):
		_cais_parte(c, ic)
		return
	var pente := _tem_pente(c)
	var no := Node3D.new()
	no.name = str(c.id)
	no.position = Vector3(float(c.x), 0.0, float(c.z))
	no.rotation.y = float(c.ry)
	add_child(no)
	_obra(no, "cais", ic)
	var w: float = c.w
	var d: float = c.d
	var y1: float = c.y1
	var fundo := y1 - 5.0
	var bx := w / 2.0 + 0.05 # pilares na beira (meio para fora)
	# tábuas de través, cada uma um tiquinho torta (madeira velha)
	var n_tab := int(d / 0.34)
	for i in n_tab:
		var z := -d / 2.0 + 0.17 + i * (d - 0.34) / maxf(1.0, n_tab - 1)
		_bx("velha" if i % 5 != 2 else "escura", Vector3(w - 0.02 + 0.08 * sin(i * 1.7), 0.1, 0.31), Vector3(0.04 * sin(i * 3.1), y1 - 0.05 + 0.012 * sin(i * 2.3), z), Basis(Vector3.UP, 0.006 * sin(i * 5.3)))
	for x in [-w / 2.0 + 0.2, 0.0, w / 2.0 - 0.2]: # vigas de baixo
		_bx("escura", Vector3(0.34, 0.42, d), Vector3(x, y1 - 0.31, 0.0))
	# pilares de pedra: dos lados a cada ~3 m, passam 0,55 m do tablado (onde se amarra); travessa embaixo em cada fileira
	var n := int(d / 3.0) + 1
	var topo := y1 + 0.55
	var pil: Array = []
	for i in n:
		var z: float = -d / 2.0 + 0.4 + i * (d - 0.8) / maxf(1.0, n - 1)
		for lado in [-1.0, 1.0]:
			var p := Vector3(lado * bx, 0.0, z)
			pil.append(Vector3(p.x, y1 + 0.32, z))
			if _em_terra(no, p):
				continue # na areia da raiz não tem pilar
			_cil_c("pedra", 0.3, topo - fundo, Vector3(p.x, (topo + fundo) / 2.0, z), Basis(), 10)
			_cil_c("pedra", 0.34, 0.12, Vector3(p.x, topo - 0.02, z), Basis(), 10) # capa
			var anel := TorusMesh.new()
			anel.inner_radius = 0.29
			anel.outer_radius = 0.36
			anel.rings = 10
			anel.ring_segments = 5
			_peca("corda", anel, Transform3D(Basis(), Vector3(p.x, y1 + 0.3, z)))
		_bx("escura", Vector3(w + 0.5, 0.3, 0.32), Vector3(0.0, y1 - 0.66, z))
		if i > 0 and i < n - 1:
			_cil_c("pedra", 0.3, y1 - 0.5 - fundo, Vector3(0.0, (y1 - 0.5 + fundo) / 2.0, z), Basis(), 8)
	# corda caída entre os pilares, dos dois lados (a raiz fica livre para entrar)
	for i in range(1, n - 1):
		for lado in [0, 1]:
			var a: Vector3 = pil[i * 2 + lado]
			var b2: Vector3 = pil[(i + 1) * 2 + lado]
			if not _em_terra(no, a) and not _em_terra(no, b2):
				_corda(a, b2, 0.28)
	# tochas nas duas beiras (no meio e na ponta; no T a ponta encosta na barra, que tem as dela)
	for z in ([-d / 2.0 + 4.0] if pente else [-d / 2.0 + 4.0, d / 2.0 - 0.9]):
		for lado in [-1.0, 1.0]:
			_tocha(Vector3(lado * (w / 2.0 - 0.18), y1, z + 0.75))
	# carga do lado do armazém e na ponta (na faixa da beira, fora do caminho)
	_carga(Vector3(-w / 2.0 + 0.45, y1, -d / 2.0 + 5.6), 0.1, 0)
	_carga(Vector3(-w / 2.0 + 0.4, y1, 1.6), -0.2, 1)
	if not pente:
		_carga(Vector3(-w / 2.0 + 0.45, y1, d / 2.0 - 2.6), 0.3, 2)
		_carga(Vector3(w / 2.0 - 0.55, y1, d / 2.0 - 2.2), 2.9, 0)
	else:
		_frades(-d / 2.0 + float(T.m.get("pente", {}).get("frades", 0.45)), w, y1)
	# guindaste do lado do navio: poste, braço, corda e um fardo pendurado. André 2026-11-30: o mercante atraca embaixo
	# dele (shared/dados.js ATRACA); o braço fica virado por cima do tablado (sobre a água batia no convés do navio)
	var gx := w / 2.0 - 0.35
	var gz := -0.6
	_bx("escura", Vector3(0.28, 3.6, 0.28), Vector3(gx, y1 + 1.8, gz))
	_bx("escura", Vector3(0.22, 0.22, 2.6), Vector3(gx, y1 + 3.45, gz - 1.05))
	var esc := Vector3(gx, y1 + 3.35, gz - 1.0) - Vector3(gx, y1 + 2.4, gz)
	_bx("escura", Vector3(0.16, 0.16, esc.length()), Vector3(gx, y1 + 2.88, gz - 0.5), Basis.looking_at(esc, Vector3.UP))
	_cil_c("ferro", 0.09, 0.08, Vector3(gx, y1 + 3.3, gz - 2.2), Basis(Vector3.FORWARD, PI / 2.0), 8)
	_cil_c("corda", 0.02, 0.8, Vector3(gx, y1 + 2.85, gz - 2.2), Basis(), 5)
	_bx("velha", Vector3(0.6, 0.5, 0.6), Vector3(gx, y1 + 2.2, gz - 2.2), Basis(Vector3.UP, 0.3))
	# a vaga do carrinho (André 2026-11-30, shared/dados.js ATRACA.carrinho [3,6, -0,8], de frente para a terra): um
	# cabo esticado no chão marcando o retângulo e dois calços de madeira na frente
	# André 2026-12-07 (mercante em T na ponta, shared/dados.js ATRACA.ponta): a vaga vem para [0,8, -0,6]
	# (ATRACA.carrinhoPonta) para a caçamba não tapar a prancha na ponta
	if pente: # píer em pente (André 2026-12-16): carrinho não entra no cais, a vaga marcada no tablado saiu
		_fechar(no, 220.0)
		_barquinhos.call_deferred(no, c)
		if c.has("loja"):
			_armazem(c.loja, ic)
		return
	var vu := 0.8
	var vv := -0.6
	var v0 := Vector2(vv - 0.95, vu - 1.5) # [x, z] dos cantos (frente do trator em z menor)
	var v1 := Vector2(vv + 0.95, vu + 4.1)
	for lz in [v0.y, v1.y]:
		_bx("corda", Vector3(v1.x - v0.x, 0.035, 0.06), Vector3((v0.x + v1.x) * 0.5, y1 + 0.018, lz))
	for lx in [v0.x, v1.x]:
		_bx("corda", Vector3(0.06, 0.035, v1.y - v0.y), Vector3(lx, y1 + 0.018, (v0.y + v1.y) * 0.5))
	for lx in [vv - 0.55, vv + 0.55]:
		_bx("escura", Vector3(0.3, 0.12, 0.16), Vector3(lx, y1 + 0.06, v0.y + 0.15))
	_fechar(no, 220.0)
	_barquinhos.call_deferred(no, c) # o transporte.gd (modelo do barquinho) pode nascer depois
	if c.has("loja"):
		_armazem(c.loja, ic)

# os frades de pedra na entrada do cais (André 2026-12-16: "aquelas coisas que impedem que carros passem... uma mini
# torrezinha ali na frente"): 3 marcos baixos com capa de ferro; gente passa entre eles, carrinho não (o servidor trava)
func _frades(z: float, w: float, y1: float) -> void:
	for x in [-w / 2.0 + 0.55, 0.0, w / 2.0 - 0.55]:
		_cil_c("pedra", 0.2, 0.78, Vector3(x, y1 + 0.39, z), Basis(), 10, 0.24)
		_cil_c("pedra", 0.24, 0.1, Vector3(x, y1 + 0.82, z), Basis(), 10)
		var bola := SphereMesh.new()
		bola.radius = 0.15
		bola.height = 0.2
		bola.radial_segments = 8
		bola.rings = 4
		_peca("ferro", bola, Transform3D(Basis(), Vector3(x, y1 + 0.9, z)))

# as partes do cais em T (shared/dados.js partesDoPente): o mesmo tablado do cais (tábuas, vigas, pilares de pedra com
# argola e corda caída entre eles), sem guindaste, armazém nem barquinhos. barra: paralela à praia, sem pilar onde o tronco
# e os dentes encostam, tochas nas pontas e entre os dentes; dente: pilares dos lados e, na ponta (onde o navio encosta de
# lado), duas tochas e dois cabeços de ferro
func _cais_parte(c: Dictionary, ic := -1) -> void:
	var no := Node3D.new()
	no.name = str(c.id).replace(":", "_")
	no.position = Vector3(float(c.x), 0.0, float(c.z))
	no.rotation.y = float(c.ry)
	add_child(no)
	_obra(no, "cais", ic)
	var w: float = c.w
	var d: float = c.d
	var parte := str(c.parte)
	var y1: float = float(c.y1) + (0.015 if parte == "barra" else 0.0) # a barra cobre a ponta do tronco sem piscar
	var fundo := y1 - 5.0
	var n_tab := int(d / 0.34)
	for i in n_tab:
		var z := -d / 2.0 + 0.17 + i * (d - 0.34) / maxf(1.0, n_tab - 1)
		_bx("velha" if (i + int(d)) % 5 != 2 else "escura", Vector3(w - 0.02 + 0.08 * sin(i * 1.9), 0.1, 0.31), Vector3(0.04 * sin(i * 2.7), y1 - 0.05 + 0.012 * sin(i * 2.1), z), Basis(Vector3.UP, 0.006 * sin(i * 4.7)))
	for x in [-w / 2.0 + 0.2, 0.0, w / 2.0 - 0.2]:
		_bx("escura", Vector3(0.34, 0.42, d), Vector3(x, y1 - 0.31, 0.0))
	var topo := y1 + 0.55
	var bx := w / 2.0 + 0.05
	var P: Dictionary = T.m.get("pente", {})
	var dentes: Array = P.get("dentes", [])
	var meio_dente: float = float(P.get("dente_larg", 5.0)) / 2.0 + 0.35
	# os pilares: [x, z, corda até o próximo do mesmo lado]
	var pts: Array = []
	var n := int(d / 3.0) + 1
	for lado in [-1.0, 1.0]:
		var ant := false
		for i in n:
			var z: float = -d / 2.0 + 0.4 + i * (d - 0.8) / maxf(1.0, n - 1)
			var livre := true
			if parte == "barra":
				if lado > 0.0: # o lado da terra: onde o tronco encosta fica livre
					livre = absf(z) > 2.5 + 0.35
				else: # o lado do mar: onde cada dente encosta fica livre
					for v in dentes:
						if absf(z - float(v)) < meio_dente:
							livre = false
			elif i == 0: # o dente encosta na barra pela raiz
				livre = false
			if livre:
				pts.append([lado * bx, z, ant])
			ant = livre
	for q in pts:
		var x: float = q[0]
		var z: float = q[1]
		_cil_c("pedra", 0.3, topo - fundo, Vector3(x, (topo + fundo) / 2.0, z), Basis(), 10)
		_cil_c("pedra", 0.34, 0.12, Vector3(x, topo - 0.02, z), Basis(), 10)
		var anel := TorusMesh.new()
		anel.inner_radius = 0.29
		anel.outer_radius = 0.36
		anel.rings = 10
		anel.ring_segments = 5
		_peca("corda", anel, Transform3D(Basis(), Vector3(x, y1 + 0.3, z)))
	# corda caída entre pilares vizinhos do mesmo lado
	for k in range(1, pts.size()):
		var a: Array = pts[k - 1]
		var b: Array = pts[k]
		if bool(b[2]) and float(a[0]) == float(b[0]):
			_corda(Vector3(float(a[0]), y1 + 0.32, float(a[1])), Vector3(float(b[0]), y1 + 0.32, float(b[1])), 0.28)
	var nt := int(d / 3.0) + 1
	for i in nt:
		var z: float = -d / 2.0 + 0.4 + i * (d - 0.8) / maxf(1.0, nt - 1)
		_bx("escura", Vector3(w + 0.5, 0.3, 0.32), Vector3(0.0, y1 - 0.66, z))
		_cil_c("pedra", 0.3, y1 - 0.5 - fundo, Vector3(0.0, (y1 - 0.5 + fundo) / 2.0, z), Basis(), 8)
	if parte == "dente": # na ponta: duas tochas e dois cabeços de amarrar (o navio encosta aqui)
		for lado in [-1.0, 1.0]:
			_tocha(Vector3(lado * (w / 2.0 - 0.18), y1, d / 2.0 - 0.35))
			_cil_c("ferro", 0.13, 0.42, Vector3(lado * 1.1, y1 + 0.21, d / 2.0 - 0.3), Basis(), 8)
			_cil_c("ferro", 0.18, 0.06, Vector3(lado * 1.1, y1 + 0.44, d / 2.0 - 0.3), Basis(), 8)
		if int(absf(float(c.x)) + absf(float(c.z))) % 2 == 0:
			_carga(Vector3(w / 2.0 - 0.6, y1, -d / 2.0 + 1.2), 0.2, 1)
		else:
			_carga(Vector3(-w / 2.0 + 0.6, y1, -d / 2.0 + 1.4), -0.3, 0)
	elif parte == "barra": # tochas nas pontas e entre os dentes; carga do lado da terra, perto do tronco
		for z in [-d / 2.0 + 0.4, d / 2.0 - 0.4]:
			for x in [-w / 2.0 + 0.3, w / 2.0 - 0.3]:
				_tocha(Vector3(x, y1, z))
		for k in range(1, dentes.size()):
			_tocha(Vector3(-w / 2.0 + 0.3, y1, (float(dentes[k - 1]) + float(dentes[k])) / 2.0))
		_carga(Vector3(w / 2.0 - 0.7, y1, -5.5), 0.2, 1)
		_carga(Vector3(w / 2.0 - 0.7, y1, 5.8), -0.3, 0)
	_fechar(no, 220.0)

# o ponto (no espaço do cais) cai em terra firme?
func _em_terra(no: Node3D, p: Vector3) -> bool:
	var g := no.transform * Vector3(p.x, 0.0, p.z)
	return T.altura_mundo(g.x, g.z) > 0.2

# os barquinhos amarrados do lado de fora (do lado do armazém, depois dele)
func _barquinhos(no: Node3D, c: Dictionary) -> void:
	var j = get_parent()
	if j == null or j.get("transporte") == null:
		return
	var d: float = c.d
	var nivel: float = T.agua.nivel
	var bqs: Array = [[d / 2.0 - 5.6, 0.06], [d / 2.0 - 2.3, -0.08]]
	if _tem_pente(c): # cais em T: os barquinhos ficam nos vãos entre os dentes, amarrados na barra
		var P: Dictionary = T.m.get("pente", {})
		var dn: Array = P.get("dentes", [])
		if dn.size() >= 3:
			var z0: float = d / 2.0 + 5.0 + 2.2 # a barra começa no fim do tronco (CAIS_PENTE.barra.larg = 5)
			for k in [0, dn.size() - 2]:
				var x: float = (float(dn[k]) + float(dn[k + 1])) / 2.0 + (1.2 if k == 0 else -1.2)
				var bq: Node3D = j.transporte.veiculo_no("b", 1)
				bq.position = Vector3(x, nivel, z0)
				bq.rotation.y = 0.05 if k == 0 else -0.07
				no.add_child(bq)
				_corda(Vector3(x, float(c.y1) + 0.32, d / 2.0 + 5.05), Vector3(x, nivel + 0.45, z0 - 1.3), 0.15, 3)
		_fechar(no, 120.0)
		return
	for b in bqs:
		var bq: Node3D = j.transporte.veiculo_no("b", 1) # cópia do molde (transporte.gd veiculo_no): não monta peça por peça
		bq.position = Vector3(-float(c.w) / 2.0 - 0.95, nivel, float(b[0]))
		bq.rotation.y = float(b[1])
		no.add_child(bq)
		_corda(Vector3(-float(c.w) / 2.0 - 0.05, float(c.y1) + 0.32, float(b[0]) + 1.4), Vector3(-float(c.w) / 2.0 - 0.95, nivel + 0.45, float(b[0]) + 1.25), 0.15, 3)
	_fechar(no, 120.0)

# o armazém aberto do mercador: a origem é o lugar dele (atrás do balcão), olhando para o cais (+z)
func _armazem(L: Dictionary, ic := -1) -> void:
	var no := Node3D.new()
	no.name = "armazem"
	var y0: float = T.altura(float(L.x), float(L.z))
	no.position = Vector3(float(L.x), y0, float(L.z))
	no.rotation.y = float(L.ry)
	add_child(no)
	_obra(no, "armazem", ic)
	var fr := 1.45 # frente (aberta)
	var fu := -3.05 # fundo
	var lx := 3.0 # meia largura
	var pd := 3.0 # pé-direito
	var meio_z := (fr + fu) / 2.0
	var fundo_z := fr - fu
	# alicerce de pedra (desce até o fundo do mar quando a ponta fica na água) e o piso de tábuas
	_bx("pedra", Vector3(lx * 2.0 + 0.3, 3.0, fundo_z + 0.3), Vector3(0, -1.55, meio_z))
	_bx("velha", Vector3(lx * 2.0, 0.1, fundo_z), Vector3(0, 0.0, meio_z))
	_bx("pedra", Vector3(lx * 2.2, 0.2, 0.5), Vector3(0, -0.15, fr + 0.3)) # degrau
	# paredes: base de pedra e tábuas em pé no fundo e nos lados
	_bx("pedra", Vector3(lx * 2.0, 0.6, 0.3), Vector3(0, 0.3, fu + 0.15))
	_bx("escura", Vector3(lx * 2.0, pd - 0.6, 0.14), Vector3(0, 0.6 + (pd - 0.6) / 2.0, fu + 0.1))
	for s in [-1.0, 1.0]:
		_bx("pedra", Vector3(0.3, 0.6, fundo_z), Vector3(s * (lx - 0.15), 0.3, meio_z))
		_bx("escura", Vector3(0.14, pd - 0.6, fundo_z - 0.3), Vector3(s * (lx - 0.1), 0.6 + (pd - 0.6) / 2.0, meio_z - 0.1))
		for z in [fr - 0.15, fu + 0.15, meio_z]: # esteios grossos
			_bx("velha", Vector3(0.28, pd, 0.28), Vector3(s * (lx - 0.12), pd / 2.0, z))
		_bx("velha", Vector3(0.18, 0.18, 1.1), Vector3(s * (lx - 0.45), pd - 0.4, fr - 0.45), Basis(Vector3.RIGHT, 0.0) * Basis(Vector3.UP, s * 0.75)) # mão-francesa
	# tábuas de meia altura no fundo e lados (veio de tábua) e as vigas de cima
	for i in 9:
		_bx("velha", Vector3(0.05, pd - 0.7, 0.2), Vector3(-lx + 0.4 + i * (lx * 2.0 - 0.8) / 8.0, 0.6 + (pd - 0.6) / 2.0, fu + 0.19))
	_bx("velha", Vector3(lx * 2.0 + 0.3, 0.32, 0.3), Vector3(0, pd, fr - 0.15)) # verga da frente
	_bx("velha", Vector3(lx * 2.0 + 0.3, 0.3, 0.3), Vector3(0, pd, fu + 0.15))
	for s in [-1.0, 1.0]:
		_bx("velha", Vector3(0.3, 0.3, fundo_z + 0.3), Vector3(s * (lx - 0.12), pd, meio_z))
	# telhado de duas águas (cumeeira de frente para trás, empena virada para o cais)
	var alto := 2.0
	var aba := lx + 0.55
	var inc := atan2(alto, lx)
	var comp := aba / cos(inc)
	var ytop := pd + 0.15 + alto
	for s in [-1.0, 1.0]:
		var b := Basis(Vector3.BACK, -s * inc)
		var nrm := b * Vector3.UP
		var ponta := Vector3(s * aba, ytop - aba * tan(inc), meio_z + 0.25)
		var cume := Vector3(0, ytop, meio_z + 0.25)
		_bx("escura", Vector3(comp, 0.14, fundo_z + 1.2), (cume + ponta) * 0.5 + nrm * 0.07, b)
		for k in 8: # ripas (telhas de tábua)
			var u := (k + 0.5) / 8.0
			_bx("velha", Vector3(0.07, 0.05, fundo_z + 1.2), cume.lerp(ponta, u) + nrm * 0.16, b)
	_bx("velha", Vector3(0.26, 0.26, fundo_z + 1.3), Vector3(0, ytop + 0.12, meio_z + 0.25)) # cumeeira
	# empenas: fechada no fundo, só tesoura na frente
	var emp := PrismMesh.new()
	emp.size = Vector3(lx * 2.0, alto, 0.14)
	_peca("escura", emp, Transform3D(Basis(), Vector3(0, pd + 0.15 + alto / 2.0, fu + 0.1)))
	_bx("velha", Vector3(0.22, alto, 0.22), Vector3(0, pd + 0.15 + alto / 2.0, fr - 0.15))
	for s in [-1.0, 1.0]:
		var e := Vector3(-s * lx, -alto, 0)
		_bx("velha", Vector3(0.2, 0.2, e.length()), Vector3(s * lx / 2.0, pd + 0.15 + alto / 2.0, fr - 0.15), Basis.looking_at(e, Vector3.UP))
	# balcão (deixa uma passagem do lado esquerdo) com o tampo
	_bx("escura", Vector3(4.6, 0.7, 0.55), Vector3(0.45, 0.35, 0.95))
	_bx("velha", Vector3(4.8, 0.08, 0.7), Vector3(0.45, 0.74, 0.95))
	_bx("velha", Vector3(0.3, 0.12, 0.22), Vector3(-0.6, 0.84, 0.95), Basis(Vector3.UP, 0.4)) # livro de contas
	# prateleiras no fundo e carga lá dentro
	for h in [1.0, 1.7, 2.4]:
		_bx("velha", Vector3(4.2, 0.06, 0.4), Vector3(0.4, h, fu + 0.42))
		for i in 5:
			_bx("escura" if i % 2 == 0 else "velha", Vector3(0.45, 0.35, 0.32), Vector3(-1.2 + i * 0.8, h + 0.2, fu + 0.42), Basis(Vector3.UP, 0.1 * sin(i * 2.0 + h)))
	_carga(Vector3(-2.3, 0.05, -2.2), 0.2, 1)
	_carga(Vector3(2.0, 0.05, -1.9), -0.3, 0)
	_carga(Vector3(2.1, 0.05, -0.6), 1.2, 2)
	_carga(Vector3(-2.55, 0.05, -0.4), 1.6, 0)
	# lampião pendurado na verga
	_cil_c("ferro", 0.1, 0.22, Vector3(0.45, pd - 0.45, fr - 0.15), Basis(), 6)
	_cil_c("chama", 0.06, 0.12, Vector3(0.45, pd - 0.45, fr - 0.15), Basis(), 6)
	_cil_c("ferro", 0.012, 0.3, Vector3(0.45, pd - 0.2, fr - 0.15), Basis(), 4)
	# fora: sacos e caixas encostados na parede do lado do mar
	_carga(Vector3(lx + 0.5, 0.05, fr - 0.6), 0.0, 2)
	_carga(Vector3(-lx - 0.55, 0.05, fr - 1.0), 0.0, 1)
	_fechar(no, 220.0)

# A mina abandonada (André 2026-12-03: "uma entrada assim como se fosse de uma mina abandonada mesmo... e lá tivesse
# bastante recurso e uma marcação no mapa"): nas minas grandes (mundo.mina com grande e boca, shared/dados.js MINAS_PVP),
# do lado de longe da estrada, a entrada de madeira tapada com tábuas no pé do morro de pedra (as pedras, a carroça e a
# fogueira vêm do cenário), os trilhos saindo dela, o carrinho cheio de minério, caixotes, barris, lanternas e uma
# picareta largada. As medidas batem com MINA_ABANDONADA (colisão no servidor): x de lado, z a partir da borda (raio r)
# na direção da entrada. Tudo junto por material (poucas malhas por mina, celular).
func _minas_grandes() -> void:
	if _obras_lidas != null:
		_por_obras("mina")
		return
	for mn in T.m.get("mina", []):
		if not mn.get("grande", false) or mn.get("boca") == null:
			continue
		var no := Node3D.new()
		no.name = str(mn.id)
		var y0: float = T.altura_mundo(float(mn.x), float(mn.z))
		no.position = Vector3(float(mn.x), y0, float(mn.z))
		no.rotation.y = float(mn.boca)
		var espelho: bool = mn.get("espelho", false)
		if espelho: # a da ilha (André 2026-12-05: "muito parecida... só muda um pouquinho"): o conjunto virado de lado
			no.scale = Vector3(-1.0, 1.0, 1.0)
		add_child(no)
		_obra(no, "mina", -1)
		_mina_abandonada(no, float(mn.r), "min_cristal" if str(mn.tipo) == "cristal" else "min_ferro", espelho)

# chão (y local) no ponto (x, z a partir da borda) do conjunto
func _chao_mina(no: Node3D, r: float, x: float, z: float) -> float:
	var g := no.transform * Vector3(x, 0.0, r + z)
	return T.altura_mundo(g.x, g.z) - no.position.y

func _mina_abandonada(no: Node3D, r: float, minerio: String, ilha := false) -> void:
	var P := func(x: float, z: float, y := 0.0) -> Vector3: return Vector3(x, _chao_mina(no, r, x, z) + y, r + z)
	_chao_terra(no, r)
	# a entrada: dois esteios grossos, a verga, as mãos-francesas e o buraco escuro tapado com tábuas
	var zb := 3.5
	var yb: float = _chao_mina(no, r, 0.0, zb)
	var alto := 3.0
	for s in [-1.0, 1.0]:
		_bx("escura", Vector3(0.32, alto + 0.6, 0.32), Vector3(s * 1.55, yb + (alto + 0.6) / 2.0 - 0.6, r + zb), Basis(Vector3.FORWARD, s * 0.03))
		_bx("velha", Vector3(0.18, 0.18, 1.0), Vector3(s * 1.2, yb + alto - 0.38, r + zb - 0.05), Basis(Vector3.FORWARD, -s * 0.75))
	_bx("escura", Vector3(3.9, 0.36, 0.42), Vector3(0.0, yb + alto + 0.1, r + zb), Basis(Vector3.FORWARD, 0.025))
	_bx("velha", Vector3(2.6, 0.5, 0.08), Vector3(0.0, yb + alto + 0.55, r + zb - 0.22), Basis(Vector3.FORWARD, -0.04)) # a tábua da placa
	_bx("breu", Vector3(2.9, alto, 0.12), Vector3(0.0, yb + alto / 2.0, r + zb + 0.35))
	var tabuas := [[0.55, 0.05, 2.9], [1.15, -0.06, 2.6], [1.8, 0.04, 3.0], [2.45, -0.03, 2.2]]
	for t in tabuas:
		_bx("velha" if int(t[0] * 10) % 2 == 0 else "escura", Vector3(t[2], 0.24, 0.06), Vector3(0.05 * sin(t[0] * 7.0), yb + t[0], r + zb - 0.2), Basis(Vector3.FORWARD, t[1]))
	_bx("velha", Vector3(3.2, 0.22, 0.06), Vector3(0.0, yb + 1.45, r + zb - 0.26), Basis(Vector3.FORWARD, 0.62)) # a tábua em diagonal
	# os trilhos: dois ferros sobre dormentes, da boca até dentro da mina
	var z := zb - 0.3
	while z > -3.2:
		var a := P.call(0.0, z) as Vector3
		var b := P.call(0.0, z - 1.0) as Vector3
		var meio := (a + b) * 0.5
		var dirv := b - a
		var bs := Basis.looking_at(dirv, Vector3.UP)
		for s in [-1.0, 1.0]:
			_bx("trilho", Vector3(0.07, 0.09, dirv.length() + 0.02), meio + Vector3(s * 0.42, 0.13, 0.0), bs)
		_bx("escura", Vector3(1.25, 0.09, 0.2), a + Vector3(0.0, 0.05, 0.0), Basis(Vector3.UP, 0.04 * sin(z * 3.0)))
		_bx("escura", Vector3(1.2, 0.09, 0.2), meio + Vector3(0.0, 0.05, 0.0), Basis(Vector3.UP, -0.05 * sin(z * 2.0)))
		z -= 1.0
	# o carrinho de minério nos trilhos, cheio
	var c := P.call(0.0, 1.9) as Vector3
	_bx("escura", Vector3(1.0, 0.5, 1.3), c + Vector3(0.0, 0.62, 0.0))
	_bx("escura", Vector3(1.12, 0.12, 1.42), c + Vector3(0.0, 0.92, 0.0))
	for zz in [-0.45, 0.45]:
		_bx("ferro", Vector3(1.04, 0.08, 0.08), c + Vector3(0.0, 0.62, zz))
		for s in [-1.0, 1.0]:
			_cil_c("ferro", 0.19, 0.08, c + Vector3(s * 0.42, 0.33, zz), Basis(Vector3.FORWARD, PI / 2.0), 10)
	var pedra := SphereMesh.new()
	pedra.radius = 0.22
	pedra.height = 0.36
	pedra.radial_segments = 7
	pedra.rings = 4
	for q in [Vector3(-0.25, 1.0, -0.35), Vector3(0.2, 1.02, -0.3), Vector3(-0.15, 1.05, 0.1), Vector3(0.25, 1.0, 0.25), Vector3(0.0, 1.12, -0.05), Vector3(-0.28, 0.98, 0.4)]:
		_peca(minerio, pedra, Transform3D(Basis(Vector3(q.z, 1.0, q.x).normalized(), q.x * 3.0), c + q))
	# minério caído do lado (de quem largou com pressa) e a picareta encostada no esteio
	for q in [Vector3(1.3, 0.1, 1.2), Vector3(1.6, 0.12, 0.9), Vector3(1.45, 0.1, 0.6), Vector3(1.9, 0.1, 1.3)]:
		_peca(minerio, pedra, Transform3D(Basis(Vector3.UP, q.x * 5.0).scaled(Vector3(0.8, 0.6, 0.8)), P.call(q.x, q.z, q.y)))
	var pp := P.call(-1.95, zb - 0.35) as Vector3
	var cabo := Basis(Vector3.RIGHT, -0.35) * Basis(Vector3.FORWARD, 0.2)
	_cil_c("velha", 0.035, 1.0, pp + cabo * Vector3(0.0, 0.5, 0.0), cabo, 6)
	_bx("ferro", Vector3(0.62, 0.07, 0.09), pp + cabo * Vector3(0.0, 1.0, 0.0), cabo * Basis(Vector3.FORWARD, 0.12))
	# caixotes e barris (MINA_ABANDONADA.solidos)
	_carga(P.call(-3.1, 2.2), 0.4, 0)
	_carga(P.call(3.2, 2.6), -0.3, 1)
	_carga(P.call(-2.4, 0.3), 1.2, 0)
	# lanternas: dois postes com braço e a lanterna pendurada, e uma no meio da verga
	for s in [-1.0, 1.0]:
		var lp := P.call(s * 2.5, zb - 0.7) as Vector3
		_bx("escura", Vector3(0.16, 2.5, 0.16), lp + Vector3(0.0, 1.25, 0.0))
		_bx("escura", Vector3(0.12, 0.12, 0.7), lp + Vector3(0.0, 2.35, -0.3))
		_lanterna(lp + Vector3(0.0, 1.95, -0.6))
	_lanterna(Vector3(0.0, yb + alto - 0.42, r + zb - 0.32))
	if ilha:
		_sarilho(P.call(6.2, 0.4) as Vector3)
		_carrinho_tombado(P.call(2.4, 0.9) as Vector3, minerio, pedra)
	_fechar(no, 260.0)

# o sarilho de um poço velho (a da ilha, no lugar da carroça): boca de pedra, dois cavaletes, o rolo com a manivela, a
# corda descendo e o balde pendurado
func _sarilho(c: Vector3) -> void:
	for i in 8:
		var a := i * TAU / 8.0
		_bx("pedra", Vector3(0.55, 0.5, 0.32), c + Vector3(cos(a) * 0.72, 0.25, sin(a) * 0.72), Basis(Vector3.UP, -a + PI / 2.0))
	_cil_c("breu", 0.62, 0.06, c + Vector3(0.0, 0.42, 0.0), Basis(), 12)
	for s in [-1.0, 1.0]:
		for q in [-0.22, 0.22]:
			_bx("escura", Vector3(0.12, 1.55, 0.12), c + Vector3(s * 0.95, 0.75, q * 2.0), Basis(Vector3.RIGHT, q * 0.6))
	_cil_c("velha", 0.11, 2.1, c + Vector3(0.0, 1.45, 0.0), Basis(Vector3.FORWARD, PI / 2.0), 8)
	_bx("ferro", Vector3(0.06, 0.4, 0.06), c + Vector3(1.12, 1.3, 0.0))
	_bx("escura", Vector3(0.08, 0.08, 0.3), c + Vector3(1.12, 1.12, 0.13))
	_cil_c("corda", 0.02, 0.85, c + Vector3(0.15, 0.98, 0.0), Basis(), 4)
	_cil_c("velha", 0.16, 0.26, c + Vector3(0.15, 0.45, 0.0), Basis(), 8, 0.13)
	_cil_c("ferro", 0.17, 0.03, c + Vector3(0.15, 0.55, 0.0), Basis(), 8)

# um carrinho de minério tombado de lado, com o minério esparramado
func _carrinho_tombado(c: Vector3, minerio: String, pedra: Mesh) -> void:
	var b := Basis(Vector3.UP, 0.5) * Basis(Vector3.FORWARD, 1.35)
	_bx("escura", Vector3(1.0, 0.5, 1.3), c + Vector3(0.0, 0.5, 0.0), b)
	_bx("escura", Vector3(1.12, 0.12, 1.42), c + Vector3(0.0, 0.5, 0.0) + b * Vector3(0.0, 0.3, 0.0), b)
	for zz in [-0.45, 0.45]:
		for s in [-1.0, 1.0]:
			_cil_c("ferro", 0.19, 0.08, c + Vector3(0.0, 0.5, 0.0) + b * Vector3(s * 0.42, -0.29, zz), b * Basis(Vector3.FORWARD, PI / 2.0), 10)
	for q in [Vector3(-0.8, 0.12, 0.2), Vector3(-1.1, 0.1, -0.3), Vector3(-0.6, 0.1, -0.6), Vector3(-1.4, 0.1, 0.4), Vector3(-0.9, 0.2, -0.05)]:
		_peca(minerio, pedra, Transform3D(Basis(Vector3.UP, q.x * 4.0).scaled(Vector3(0.85, 0.6, 0.85)), c + Basis(Vector3.UP, 0.5) * q))

# lanterna de ferro pendurada (pos = o fundo dela): armação, vidro de chama e a alça
func _lanterna(pos: Vector3) -> void:
	_cil_c("corda", 0.015, 0.3, pos + Vector3(0.0, 0.5, 0.0), Basis(), 4)
	_bx("ferro", Vector3(0.24, 0.04, 0.24), pos + Vector3(0.0, 0.02, 0.0))
	_cil_c("ferro", 0.15, 0.1, pos + Vector3(0.0, 0.38, 0.0), Basis(), 8, 0.03)
	for q in [Vector3(-0.1, 0, -0.1), Vector3(0.1, 0, -0.1), Vector3(-0.1, 0, 0.1), Vector3(0.1, 0, 0.1)]:
		_bx("ferro", Vector3(0.025, 0.3, 0.025), pos + q + Vector3(0.0, 0.18, 0.0))
	_cil_c("chama", 0.07, 0.2, pos + Vector3(0.0, 0.16, 0.0), Basis(), 6, 0.05)

func _mat_terra() -> StandardMaterial3D:
	var mt := StandardMaterial3D.new()
	mt.albedo_texture = load("res://modelos/stony_dirt_path.jpg")
	mt.albedo_color = Color(0.78, 0.7, 0.62)
	mt.vertex_color_use_as_albedo = true
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
	mt.roughness = 1.0
	return mt

# o chão pisado de terra e cascalho na frente da entrada (some aos poucos na grama, borda macia)
func _chao_terra(no: Node3D, r: float) -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var nx := 28
	var nz := 26
	var x0 := -7.0
	var z0 := -5.0
	var dx := 14.0 / nx
	var dz := 10.5 / nz
	for j in nz + 1:
		for i in nx + 1:
			var x := x0 + i * dx
			var z := z0 + j * dz
			var e := Vector2(x / 7.0, (z - 1.5) / 5.6).length() # elipse: 1 na borda
			var a := clampf((1.0 - e) * 3.0, 0.0, 1.0) * (0.85 + 0.15 * sin(x * 2.3 + z * 1.7))
			st.set_color(Color(1, 1, 1, a))
			st.set_normal(Vector3.UP)
			st.set_uv(Vector2(x, z) * 0.35)
			st.add_vertex(Vector3(x, _chao_mina(no, r, x, z) + 0.035, r + z))
	for j in nz:
		for i in nx:
			var a := j * (nx + 1) + i
			st.add_index(a)
			st.add_index(a + 1)
			st.add_index(a + nx + 1)
			st.add_index(a + 1)
			st.add_index(a + nx + 2)
			st.add_index(a + nx + 1)
	st.generate_normals()
	var mi := MeshInstance3D.new()
	mi.mesh = _malha_obra(mi, st, null)
	mi.material_override = _mat_terra()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.visibility_range_end = 200.0
	no.add_child(mi)
