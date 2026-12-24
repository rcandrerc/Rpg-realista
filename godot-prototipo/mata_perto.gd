extends Node3D
# Mundo por pedaços, parte 7 (2026-12-15, preparando o mapa 2x): as árvores da mata só têm nó na cena perto da câmera.
# Antes, cada pedaço de 32 m da mata (main.montar_mata) entrava na cena na abertura: ~1.700 pedaços, ~3.400
# MultiMeshInstance3D (tronco e copa), cada um conferido pela placa de vídeo em todo quadro, mesmo a 1 km. A árvore
# some a 80 m (visibility_range_end 80 + margem 6, medido do centro da caixa do pedaço até a câmera), então longe disso
# o nó não desenha nada.
# Agora o MultiMesh de cada pedaço (as árvores, as cores, o que cortar/cair/base do clã mexem: main.arvores_mata guarda
# [MultiMesh, índice]) continua existindo desde a abertura, igual a antes; só o nó que o põe na tela nasce aqui:
# - a menos de JA m da câmera: na hora (teleporte, entrada);
# - a menos de CRIA m: numa fila, QUADRO_US por quadro (no mínimo um);
# - passando de SOLTA m: o nó sai (o MultiMesh fica, com tudo o que mudou nele).
# A distância é do centro do quadrado de 32 m do pedaço, só no chão (x, z). O centro da caixa fica a no máximo ~23 m
# (meia diagonal) + a copa (~10 m) dele, e a distância de verdade (3D) nunca é menor que a do chão: com o pedaço
# aparecendo até 86 m, JA 130 sobra.
const JA := 130.0
const CRIA := 170.0
const SOLTA := 230.0
const QUADRO_US := 700
const OLHAR_S := 0.25
const PULO := 25.0 # m: a câmera andou isso de uma vez (teleporte): olha já
const CEL := 32.0 # = main.MATA_PEDACO
const DP = preload("res://destino_previo.gd") # teleporte: o destino já marcado (casinha, totem, missão) monta antes

var blocos: Array = [] # [Vector2 centro, [[MultiMesh, material_override ou null], ...]]
var _cel := {} # Vector2i -> [índices em blocos]
var vivos := {} # índice -> [MultiMeshInstance3D, ...]
var _fila: Array = [] # índices esperando nó (do mais perto ao mais longe na hora de olhar)
var _na_fila := {}
var _t := 0.0
var _ultima := Vector3(INF, INF, INF)
var n_feitos := 0 # nós de pedaço criados (testes)
var n_ja := 0 # pedaços que nasceram na hora (testes)
var n_montados := 0 # pedaços de enfeite cujo MultiMesh já foi feito (testes)

func _init() -> void:
	name = "MataPerto"

# main.montar_mata: um pedaço (célula k de 32 m) e as partes dele ([[MultiMesh, material], ...] ou uma Callable que as faz)
func registrar(k: Vector2i, partes) -> void:
	var i := blocos.size()
	blocos.append([Vector2((k.x + 0.5) * CEL, (k.y + 0.5) * CEL), partes])
	if not _cel.has(k):
		_cel[k] = []
	_cel[k].append(i)

func _process(dt: float) -> void:
	var t0 := Time.get_ticks_usec()
	var cam := get_viewport().get_camera_3d()
	if cam != null:
		passo(cam.global_position, dt)
	var L = Engine.get_meta("lentidao", null) # soma por quadro (lentidao.gd, FPS parte 21)
	if L:
		L.soma("n:mata_perto", Time.get_ticks_usec() - t0)

# um quadro com a câmera em p (também usado pelo teste ferramentas/testes/mata_perto.gd)
func passo(p: Vector3, dt: float) -> void:
	_t -= dt
	if _t <= 0.0 or Vector2(p.x - _ultima.x, p.z - _ultima.z).length() > PULO:
		_t = OLHAR_S
		olhar(p)
	ligar_fila(p)

func olhar(p: Vector3) -> void:
	_ultima = p
	var c := Vector2(p.x, p.z)
	for i in vivos.keys():
		var b: Vector2 = blocos[i][0]
		if b.distance_to(c) > SOLTA and not DP.perto(b.x, b.y, JA):
			_soltar(i)
	var r := ceili(CRIA / CEL) + 1
	var k0 := Vector2i(floori(p.x / CEL), floori(p.z / CEL))
	var novos: Array = []
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			var l = _cel.get(k0 + Vector2i(dx, dz))
			if l == null:
				continue
			for i in l:
				if vivos.has(i):
					continue
				var d: float = (blocos[i][0] as Vector2).distance_to(c)
				if d < JA:
					_ligar(i)
					n_ja += 1
				elif d < CRIA and not _na_fila.has(i):
					novos.append([d, i])
	# teleporte a caminho (destino_previo.gd): o que vai estar a menos de JA da câmera lá entra na fila (pela distância ao
	# destino), para não nascer tudo no quadro da chegada
	var dp = DP.ponto()
	if dp != null:
		var rd := ceili((JA + DP.MARGEM) / CEL) + 1
		var kd := Vector2i(floori(dp.x / CEL), floori(dp.z / CEL))
		for dx in range(-rd, rd + 1):
			for dz in range(-rd, rd + 1):
				var l = _cel.get(kd + Vector2i(dx, dz))
				if l == null:
					continue
				for i in l:
					var b: Vector2 = blocos[i][0]
					if not vivos.has(i) and not _na_fila.has(i) and DP.perto(b.x, b.y, JA):
						novos.append([DP.dist(b.x, b.y), i])
	if not novos.is_empty():
		novos.sort_custom(func(a, b): return a[0] < b[0])
		for x in novos:
			_fila.append(x[1])
			_na_fila[x[1]] = true

func ligar_fila(p: Vector3) -> void:
	if _fila.is_empty():
		return
	var c := Vector2(p.x, p.z)
	var t0 := Time.get_ticks_usec()
	var feitos := 0
	while not _fila.is_empty():
		if feitos > 0 and Time.get_ticks_usec() - t0 >= QUADRO_US:
			break
		var i: int = _fila.pop_front()
		_na_fila.erase(i)
		var b: Vector2 = blocos[i][0]
		if vivos.has(i) or (b.distance_to(c) > CRIA and not DP.perto(b.x, b.y, JA)):
			continue # já nasceu (olhar), ou a câmera foi embora (e não é o destino do teleporte)
		_ligar(i)
		feitos += 1

# o mesmo nó que main.montar_mata punha na cena. Pedaço de árvores de enfeite (2026-12-24): registrado com uma Callable
# que faz o MultiMesh na primeira vez que ele chega perto; depois fica guardado como os outros
func _ligar(i: int) -> void:
	var nos: Array = []
	if blocos[i][1] is Callable:
		blocos[i][1] = (blocos[i][1] as Callable).call()
		n_montados += 1
	for parte in blocos[i][1]:
		var g := MultiMeshInstance3D.new()
		g.multimesh = parte[0]
		g.visibility_range_end = 80.0
		g.visibility_range_end_margin = 6.0
		g.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
		if parte[1] != null:
			g.material_override = parte[1]
		add_child(g)
		nos.append(g)
	vivos[i] = nos
	n_feitos += 1

func _soltar(i: int) -> void:
	for g in vivos[i]:
		if is_instance_valid(g):
			g.queue_free()
	vivos.erase(i)
