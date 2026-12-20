extends Node
# Gráficos, corte invisível (André 2026-12-08, "passar para gráficos"): a tela do jogo (HUD, minimapa, botões,
# menus, janelas, avisos, versão) desenhada numa camada só do RenderingServer, com a mesma imagem.
#
# Por quê: no renderer Mobile (Vulkan) cada CanvasLayer que tem algo para desenhar no quadro abre uma passada nova na
# tela cheia (servers/rendering/renderer_rd/renderer_canvas_render_rd.cpp, _render_batch_items -> draw_list_begin).
# Nas placas de celular (Mali, Adreno, PowerVR desenham a tela em quadradinhos) cada passada lê e grava a tela inteira
# de novo, mesmo para um rótulo pequeno. No A15 (bancada do robô, 08/12), esconder a tela toda tirou 12 ms da placa
# por quadro, e o desenho da tela em si é pouco (~200 desenhos pequenos): o resto são as passadas.
#
# Como: os nós ficam onde estão (toque, esconder, mostrar e a ordem entre irmãos seguem com o Godot). Só o desenho de
# cada item de topo de cada CanvasLayer passa, no RenderingServer, para uma camada única. A ordem entre as camadas de
# antes vira uma faixa de z por camada (Z_PASSO), na mesma ordem em que o Godot as desenha (layer, depois a posição
# entre os irmãos e por fim o RID: renderer_viewport.h, CanvasKey); dentro da faixa vale a ordem do Godot (o z do nó
# e o índice de desenho). Camada nova e item novo de topo entram na hora (node_added); duas vezes por segundo confere
# se alguma junta mudou de layer ou trocou de ordem com a vizinha (aí refaz as faixas).
#
# Fica de fora (desenha na própria camada, como antes): camada com layer <= 0 (o fundo do submerso, -1, por baixo do
# HUD), com transformação, que segue o viewport ou com viewport próprio, e todas as que vêm depois dela na ordem.
# Para quem mexer na tela: o z_index de um item de topo de CanvasLayer muda o RenderingServer direto e tiraria o item
# da faixa dele (hoje ninguém usa); z_as_relative = false dentro da tela também escaparia da faixa.

const Z_PASSO := 64 # faixa de z de cada camada; o Godot vai de -4096 a 4096 (até ~120 camadas)
const CONFERE_S := 0.5

var ligado := true # desligar devolve cada desenho para a sua camada (robo_celular.gd, bancada "tela em camadas")
var juntas := 0 # camadas juntas agora (para o robô e o diagnóstico)

var _uni := RID()
var _vp: Viewport
var _camadas := {} # CanvasLayer -> true: todas as do viewport do jogo que estão na árvore
var _z := {} # CanvasLayer -> z da faixa (só as juntas)
var _ordem: Array = [] # [CanvasLayer, layer] das juntas, na ordem das faixas (para ver se algo mudou de lugar)
var _pedido := false
var _t := 0.0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_vp = get_viewport()
	_uni = RenderingServer.canvas_create()
	RenderingServer.viewport_attach_canvas(_vp.get_viewport_rid(), _uni)
	for c in get_tree().root.find_children("*", "CanvasLayer", true, false):
		if c.get_viewport() == _vp:
			_camadas[c] = true
	get_tree().node_added.connect(_entrou)
	get_tree().node_removed.connect(_saiu)
	_pedir()

func _exit_tree() -> void:
	if get_tree().node_added.is_connected(_entrou):
		get_tree().node_added.disconnect(_entrou)
		get_tree().node_removed.disconnect(_saiu)
	for c in _z.keys():
		if is_instance_valid(c) and c.is_inside_tree():
			_devolver(c)
	_z.clear()
	if _uni.is_valid():
		RenderingServer.viewport_remove_canvas(_vp.get_viewport_rid(), _uni)
		RenderingServer.free_rid(_uni)
		_uni = RID()

func ligar(sim: bool) -> void:
	if sim == ligado:
		return
	ligado = sim
	_refazer()

func _process(dt: float) -> void:
	_t -= dt
	if _t > 0.0:
		return
	_t = CONFERE_S
	var antes: Array = []
	for a in _ordem:
		var c = a[0]
		if not is_instance_valid(c) or not c.is_inside_tree():
			continue # saiu da árvore: o Godot já tirou os itens dela (_saiu)
		if c.layer != a[1] or not _da_para_juntar(c):
			_pedir()
			return
		var k := [c.layer, c.get_index(), c.get_canvas().get_id()]
		if not antes.is_empty() and not _antes(antes, k):
			_pedir() # trocou de ordem com a de antes (move_child, layer igual): refaz as faixas
			return
		antes = k

# todo nó que entra na árvore passa aqui: o caminho comum (nó 3D, item de dentro de um painel) sai na primeira conta
func _entrou(n: Node) -> void:
	if n is CanvasItem:
		if _z.is_empty() or _pedido or not (n.top_level or not (n.get_parent() is CanvasItem)):
			return
		var c: CanvasLayer = n.get_canvas_layer_node()
		if c != null and _z.has(c):
			_juntar(n, _z[c])
	elif n is CanvasLayer:
		if n.get_viewport() == _vp:
			_camadas[n] = true
			_pedir()

func _saiu(n: Node) -> void:
	if n is CanvasLayer and _camadas.has(n):
		_camadas.erase(n)
		if _z.has(n):
			_z.erase(n) # o Godot tira os itens dela da camada única quando eles saem da árvore
			_pedir()

# Entrada (André 2026-12-17, "às vezes abre o mapa, volta, abre a aba do clã, aí volta pra tela de carregamento"):
# a troca de layer de uma camada só era vista na conferência de meio em meio segundo, DEPOIS do quadro desenhado. O
# menu desce de 20 para 4 (atrás da capa de carregamento, 5) para aquecer atrás dela e abre no mesmo quadro: esse
# quadro (no Poco, segundos montando a placa) saía com o menu na faixa de antes, por cima da capa. Quem troca o layer
# chama isto logo depois: as faixas se refazem na hora, antes do desenho.
func mudou_camada() -> void:
	_refazer()

func _pedir() -> void:
	if not _pedido:
		_pedido = true
		_refazer.call_deferred()

static func _antes(a: Array, b: Array) -> bool:
	if a[0] != b[0]:
		return a[0] < b[0]
	if a[1] != b[1]:
		return a[1] < b[1]
	return a[2] < b[2]

func _da_para_juntar(c: CanvasLayer) -> bool:
	return c.layer >= 1 and c.transform == Transform2D.IDENTITY and not c.follow_viewport_enabled and c.custom_viewport == null

func _refazer() -> void:
	_pedido = false
	if not is_inside_tree():
		return
	var lista: Array = []
	for c in _camadas.keys():
		if is_instance_valid(c) and c.is_inside_tree():
			lista.append([c.layer, c.get_index(), c.get_canvas().get_id(), c])
		else:
			_camadas.erase(c)
	lista.sort_custom(_antes)
	# na ordem do Godot: as de layer >= 1 até a primeira que não dá para juntar (dali para frente, cada uma na sua)
	var novas: Array = []
	if ligado:
		for k in lista:
			var c: CanvasLayer = k[3]
			if c.layer < 1:
				continue
			if not _da_para_juntar(c):
				break
			novas.append(c)
	for c in _z.keys():
		if is_instance_valid(c) and c.is_inside_tree() and not novas.has(c):
			_devolver(c)
	_z.clear()
	_ordem.clear()
	var z0 := -Z_PASSO * (novas.size() / 2)
	for i in novas.size():
		var c: CanvasLayer = novas[i]
		_z[c] = z0 + i * Z_PASSO
		_ordem.append([c, c.layer])
	juntas = novas.size()
	if novas.is_empty():
		return
	# a camada única fica no lugar da primeira junta (o mundo 2D, layer 0, e o submerso, -1, continuam antes dela)
	RenderingServer.viewport_set_canvas_stacking(_vp.get_viewport_rid(), _uni, novas[0].layer, novas[0].get_index())
	for c in novas:
		for f in c.get_children():
			_juntar_ramo(f, _z[c])

# os itens de topo de uma camada: filhos que são CanvasItem, ou CanvasItem embaixo de nós que não são (Node, Timer...)
func _juntar_ramo(n: Node, z: int) -> void:
	if n is CanvasLayer:
		return # camada dentro de camada é outra camada (entra na lista dela)
	if n is CanvasItem:
		_juntar(n, z)
		return
	for f in n.get_children():
		_juntar_ramo(f, z)

func _juntar(n: CanvasItem, z: int) -> void:
	var ci := n.get_canvas_item()
	RenderingServer.canvas_item_set_parent(ci, _uni)
	RenderingServer.canvas_item_set_z_index(ci, clampi(z + n.z_index, RenderingServer.CANVAS_ITEM_Z_MIN, RenderingServer.CANVAS_ITEM_Z_MAX))

func _devolver(c: CanvasLayer) -> void:
	for f in c.get_children():
		_devolver_ramo(f, c.get_canvas())

func _devolver_ramo(n: Node, canvas: RID) -> void:
	if n is CanvasLayer:
		return
	if n is CanvasItem:
		RenderingServer.canvas_item_set_parent(n.get_canvas_item(), canvas)
		RenderingServer.canvas_item_set_z_index(n.get_canvas_item(), n.z_index)
		return
	for f in n.get_children():
		_devolver_ramo(f, canvas)
