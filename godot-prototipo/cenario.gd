extends Node3D
# Cenário da mata (pedido do André 2026-11-03: "acrescente ruínas, pedras, troncos caídos... o mapa está muito genérico").
# Os lugares e as peças vêm de mundo.cenario (shared/dados.js CONJUNTOS e sortearEnfeites, iguais no servidor):
#   pecas    = as peças dos marcos (torre caída, portal, santuário, rochedo, tronco caído, árvore morta, acampamento)
#   enfeites = mato e pedras soltas (cogumelo, orelha-de-pau, arbusto, samambaia, planta, pedras da beira da estrada)
# Modelos em res://cenario3d (CC0: Quaternius Stylized Nature e Medieval Village MegaKit, Poly Haven; montados por
# ferramentas/cenario/preparar.mjs). Tudo vira MultiMesh por modelo e por pedaço de 64 m, com o mesmo toon do resto
# (main.gd pintar: folha recortada some em degradê colada na câmera), e só é desenhado perto (os grandes até 85 m, o miúdo até 40 m, sem sombra).
# Colisão: os sólidos (mundo.cenario.solidos) entram na grade da mata (andar.gd), como no servidor.

var m # main.gd
const PEDACO := 64.0
# grandes: aparecem de longe e fazem sombra. O resto é miúdo (some antes, sem sombra: barato no celular).
const GRANDES := ["rocha1", "rocha2", "rocha3", "parede", "parede_janela", "pilar", "tronco_caido", "arvore_morta1", "arvore_morta3",
	"estatua", "carroca", "escada", "toco2", "arbusto", "arbusto_flor"]
# só as peças altas fazem sombra (arbusto, toco e escada quase não fazem: cada sombra é mais um desenho no celular)
const SEM_SOMBRA := ["arbusto", "arbusto_flor", "toco2", "escada"]
const LONGE := {"arvore_morta1": 120.0, "arvore_morta3": 120.0} # a árvore morta gigante marca o lugar por cima das copas
# pedra com a base suja e com musgo (ruina.gdshader) e a mancha de terra no pé de cada marco (mancha.gdshader):
# direção de arte 2026-11-04, para os marcos não parecerem blocos postos em cima da grama
const PEDRA_SUJA := ["parede", "parede_janela", "pilar", "escada", "estatua", "rocha1", "rocha2", "rocha3"]
const MANCHA_FOLGA := 1.5 # m além do raio do marco
# Assentar no chão (André 2026-11-06: "várias pedras flutuantes"). O chão aqui é só o relevo (terreno.relevo), nunca
# terreno.altura: essa soma o tampo de pulo das pedras e troncos (por_tampos), e a pedra ia parar em cima do próprio topo.
# Cada peça desce até o ponto mais baixo do chão debaixo da base dela (encosta da montanha, beira de lago) e afunda
# ENTERRA da altura do modelo; no máximo AFUNDA_MAX da altura abaixo do chão do meio. A base sai do próprio modelo
# (_base). ferramentas/testes/pedras-no-chao.mjs faz a mesma conta com os vértices de cada modelo e confere peça por peça.
const ENTERRA := 0.03
const AFUNDA_MAX := 0.3
const BASE_FAIXA := 0.12 # m (sem escala) acima do ponto mais baixo do modelo: o que encosta no chão
var bases := {} # nome -> {"r": raio da base, "alto": altura do modelo, "y0": ponto mais baixo} (sem escala)
var n_instancias := 0
var _manchas_nos: Array = [] # MeshInstance3D da mancha no pé de cada marco
var n_grupos := 0

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	m.terreno.chao_mudou.connect(chao_mudou_areas)
	var C: Dictionary = m.mundo.get("cenario", {})
	var grupos := {} # Vector3i(pedaço x, pedaço z, índice do modelo) -> [itens]
	var nomes: Array = []
	for lista in [C.get("pecas", []), C.get("enfeites", [])]:
		for p in lista:
			var nome := str(p.m)
			var i := nomes.find(nome)
			if i < 0:
				nomes.append(nome)
				i = nomes.size() - 1
			var k := Vector3i(floori(float(p.x) / PEDACO), floori(float(p.z) / PEDACO), i)
			if not grupos.has(k):
				grupos[k] = []
			grupos[k].append(p)
	_nomes = nomes
	_grupos = grupos
	for nome in nomes: # os modelos todos já na entrada (material e malha prontos): no caminho nasce só a cópia
		_malhas_de[nome] = _malhas(nome)
		bases[nome] = _base(_malhas_de[nome])
	for k in grupos:
		var c := Vector2i(k.x, k.y)
		if not _celulas.has(c):
			_celulas[c] = []
		_celulas[c].append(k)
	_manchas(C.get("marcos", []))
	_olhar()

# ---------- Só perto (André 2026-12-08: "carrega só o que o jogador vê, com uma margem"). Cada quadrado de PEDACO m
# só ganha as suas peças quando a câmera chega a CRIA m do meio dele, e as perde passando de SOLTA m. O que se vê vai
# até 126 m (árvore morta 120 + 6), contado pelo motor do meio das peças, que fica dentro do quadrado: a mais de
# VE_MAX + meia diagonal do quadrado nada dele aparece. Andando, os quadrados nascem pela fila dentro de ORCAMENTO_US
# por quadro, o mais perto primeiro; o que já devia estar na tela (entrada, teleporte) nasce na hora. Os modelos e os
# sólidos (colisão, andar.gd) continuam como antes: muda só quando a cópia de cada peça entra na cena.
const VE_MAX := 126.0
const JA := VE_MAX + PEDACO * 0.7072 + 6.0 # ~177 m: já devia estar na tela
const CRIA := JA + 90.0
const SOLTA := CRIA + 60.0
const ORCAMENTO_US := 2000
const OLHAR_CADA := 0.25
const SALTO := 25.0
const DP = preload("res://destino_previo.gd") # teleporte: o destino já marcado (casinha, totem, missão) monta antes
var _nomes: Array = []
var _grupos := {} # Vector3i(pedaço x, pedaço z, modelo) -> [itens]
var _malhas_de := {} # nome -> [[Mesh, Transform3D], ...]
var _celulas := {} # Vector2i(pedaço) -> [Vector3i]
var _montadas := {} # Vector2i -> [nós]
var _grupos_de := {} # Vector2i -> [[Vector3i (pedaço x, pedaço z, modelo), [MultiMesh de cada malha do modelo]]]
var _fila: Array = []
var _olhar_t := 0.0
var _ult = null
var n_celulas_feitas := 0

func _cam():
	var c := get_viewport().get_camera_3d() if get_viewport() else null
	return c.global_position if c != null else null

func _meio(c: Vector2i) -> Vector2:
	return Vector2((c.x + 0.5) * PEDACO, (c.y + 0.5) * PEDACO)

func _process(dt: float) -> void:
	var cp = _cam()
	if cp == null:
		return
	_olhar_t -= dt
	if _ult == null or (cp as Vector3).distance_to(_ult) > SALTO:
		_olhar_t = 0.0 # teleporte: confere já
	_ult = cp
	if _olhar_t <= 0.0:
		_olhar_t = OLHAR_CADA
		_olhar()
	# andando: peça por peça dentro do orçamento (um quadrado cheio de samambaias passava de 8 ms no PC de uma vez)
	var t0 := Time.get_ticks_usec()
	while Time.get_ticks_usec() - t0 < ORCAMENTO_US:
		if _obra.is_empty():
			if _fila.is_empty():
				return
			var c: Vector2i = _fila.pop_front()
			if _montadas.has(c):
				continue
			_obra = _nova_obra(c)
		_passo_obra()

func _olhar() -> void:
	var cp = _cam()
	if cp == null:
		return
	var p := Vector2(cp.x, cp.z)
	var fila: Array = []
	for c in _celulas:
		var mc := _meio(c)
		var d := p.distance_to(mc)
		var vai := DP.perto(mc.x, mc.y, JA) # teleporte a caminho (destino_previo.gd): vai estar na tela na chegada
		if _montadas.has(c):
			if d > SOLTA and not vai:
				_soltar(c)
		elif d < JA:
			_montar(c) # já devia estar na tela: inteiro, agora
		elif d < CRIA or vai:
			fila.append([minf(d, DP.dist(mc.x, mc.y)), c]) # pela fila, com o orçamento de quando se anda
	var om = null if _obra.is_empty() else _meio(_obra.c)
	if om != null and p.distance_to(om) > SOLTA and not DP.perto(om.x, om.y, JA):
		for g in _obra.nos: # a câmera foi embora no meio da obra
			remove_child(g)
			g.queue_free()
		_obra = {}
	fila.sort_custom(func(x, y): return x[0] < y[0])
	_fila = fila.map(func(e): return e[1])

func _soltar(c: Vector2i) -> void:
	for g in _montadas[c]:
		if is_instance_valid(g):
			remove_child(g)
			g.queue_free()
	_montadas.erase(c)
	_grupos_de.erase(c)

# o quadrado inteiro de uma vez (continua a obra dele, se já tinha começado)
func _montar(c: Vector2i) -> void:
	if _montadas.has(c):
		return
	if _obra.is_empty() or _obra.c != c:
		var guarda := _obra
		_obra = _nova_obra(c)
		while not _obra.is_empty():
			_passo_obra()
		_obra = guarda
		return
	while not _obra.is_empty():
		_passo_obra()

# um passo da obra: o lugar de uma peça; fechou o grupo (quadrado x modelo), nascem as cópias; fechou o quadrado, pronto
var _obra := {}
func _nova_obra(c: Vector2i) -> Dictionary:
	return {"c": c, "ks": (_celulas[c] as Array).duplicate(), "nos": [], "grupos": [], "j": 0, "ts": []}

func _passo_obra() -> void:
	var k: Vector3i = _obra.ks[0]
	var nome: String = _nomes[k.z]
	var itens: Array = _grupos[k]
	if int(_obra.j) < itens.size():
		_obra.ts.append(_lugar(itens[_obra.j], bases[nome]))
		_obra.j += 1
		return
	var mms: Array = []
	for par in _malhas_de[nome]:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = par[0]
		mm.instance_count = itens.size()
		for j in itens.size():
			mm.set_instance_transform(j, _obra.ts[j] * par[1])
		var g := MultiMeshInstance3D.new()
		g.multimesh = mm
		var grande: bool = nome in GRANDES
		g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if grande and not nome in SEM_SOMBRA else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		g.visibility_range_end = LONGE.get(nome, 85.0 if grande else 40.0)
		g.visibility_range_end_margin = 6.0
		g.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
		add_child(g)
		_obra.nos.append(g)
		mms.append(mm)
		n_grupos += 1
	_obra.grupos.append([k, mms])
	n_instancias += itens.size()
	_obra.ks.pop_front()
	_obra.j = 0
	_obra.ts = []
	if _obra.ks.is_empty():
		_montadas[_obra.c] = _obra.nos
		_grupos_de[_obra.c] = _obra.grupos
		n_celulas_feitas += 1
		_obra = {}

# mancha de terra e musgo no pé de cada marco (um disco no chão, um pouco mais largo que o marco)
func _manchas(marcos: Array) -> void:
	var disco := PlaneMesh.new()
	disco.size = Vector2(2, 2)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://mancha.gdshader")
	disco.material = mat
	for o in marcos:
		var r: float = float(o.r) + MANCHA_FOLGA
		var mi := MeshInstance3D.new()
		mi.mesh = disco
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var x := float(o.x)
		var z := float(o.z)
		mi.transform = Transform3D(Basis(Vector3.UP, float(o.ry)).scaled(Vector3(r, 1, r)), Vector3(x, m.terreno.relevo(x, z) + 0.03, z))
		mi.visibility_range_end = 85.0
		mi.visibility_range_end_margin = 6.0
		mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
		add_child(mi)
		_manchas_nos.append(mi)

# o chão mudou de altura (aviso terreno.chao_mudou: a cidade do clã nivelou o chão; André 2026-12-21: "tem várias pedras
# flutuando... até árvore"): as peças já montadas e as manchas dessas áreas vão para o chão novo, pela mesma conta de
# quando nascem. O que ainda não está montado já nasce no chão novo; o grupo em obra recomeça com ele.
func chao_mudou_areas(areas: Array) -> void:
	for c in _grupos_de:
		if _toca(areas, Rect2(c.x * PEDACO, c.y * PEDACO, PEDACO, PEDACO).grow(1.0)):
			_assentar(_grupos_de[c], areas)
	if not _obra.is_empty():
		_assentar(_obra.grupos, areas)
		_obra.j = 0
		_obra.ts = []
	for mi: MeshInstance3D in _manchas_nos:
		var p := mi.position
		if _dentro(areas, Vector2(p.x, p.z)):
			mi.position.y = m.terreno.relevo(p.x, p.z) + 0.03

func _assentar(grupos: Array, areas: Array) -> void:
	for g in grupos:
		var k: Vector3i = g[0]
		var nome: String = _nomes[k.z]
		var pares: Array = _malhas_de[nome]
		var itens: Array = _grupos[k]
		for j in itens.size():
			var p: Dictionary = itens[j]
			if not _dentro(areas, Vector2(float(p.x), float(p.z))):
				continue
			var t := _lugar(p, bases[nome])
			for i in pares.size():
				g[1][i].set_instance_transform(j, t * pares[i][1])

static func _toca(areas: Array, r: Rect2) -> bool:
	for a: Rect2 in areas:
		if a.intersects(r):
			return true
	return false

static func _dentro(areas: Array, p: Vector2) -> bool:
	for a: Rect2 in areas:
		if a.has_point(p):
			return true
	return false

# onde fica cada item: gira (ry), inclina (rx, rz: parede torta, carroça largada), escala e pousa no chão (y = enterrado)
func _lugar(p: Dictionary, base: Dictionary) -> Transform3D:
	var b := Basis(Vector3.UP, float(p.ry))
	if p.has("rx") or p.has("rz"):
		b = b * Basis.from_euler(Vector3(float(p.get("rx", 0.0)), 0.0, float(p.get("rz", 0.0))))
	b = b.scaled(Vector3.ONE * float(p.get("s", 1.0)))
	var x := float(p.x)
	var z := float(p.z)
	if p.has("ez"): # muro mais grosso (Arena PvP, André 2026-11-30): estica só a espessura (z do modelo, 0 a -0,2 m) e centraliza
		b = b * Basis.from_scale(Vector3(1.0, 1.0, float(p.ez)))
		var meio := b * Vector3(0.0, 0.0, 0.1)
		x += meio.x
		z += meio.z
	return Transform3D(b, Vector3(x, chao_da_peca(x, z, float(p.get("s", 1.0)), base) + float(p.get("y", 0.0)), z))

# o chão de uma peça: o mais baixo do relevo no meio e em 8 pontos da borda da base, menos o tanto enterrado
func chao_da_peca(x: float, z: float, s: float, base: Dictionary) -> float:
	var meio: float = m.terreno.relevo(x, z)
	var h := meio
	var r: float = float(base.get("r", 0.0)) * s
	if r > 0.05:
		for i in 8:
			var a := TAU * i / 8.0
			h = minf(h, m.terreno.relevo(x + cos(a) * r, z + sin(a) * r))
	var alto: float = float(base.get("alto", 0.0)) * s
	# modelo com o ponto mais baixo acima da origem (a planta fica 4 cm no ar): desce até encostar
	return maxf(h, meio - AFUNDA_MAX * alto) - ENTERRA * alto - maxf(0.0, float(base.get("y0", 0.0))) * s

# raio da base (o que encosta no chão) e altura do modelo, das próprias malhas
func _base(lista: Array) -> Dictionary:
	var pts: Array = []
	var y0 := INF
	var y1 := -INF
	for par in lista:
		var mesh: Mesh = par[0]
		var t: Transform3D = par[1]
		for i in mesh.get_surface_count():
			var arr := mesh.surface_get_arrays(i)
			for v in arr[Mesh.ARRAY_VERTEX]:
				var w: Vector3 = t * v
				pts.append(w)
				y0 = minf(y0, w.y)
				y1 = maxf(y1, w.y)
	if pts.is_empty():
		return {}
	var r := 0.0
	for w in pts:
		if w.y <= y0 + BASE_FAIXA:
			r = maxf(r, Vector2(w.x, w.z).length())
	return {"r": r, "alto": y1 - y0, "y0": y0}

# as malhas de um modelo (com a posição de cada uma dentro dele), já com o material toon do jogo
func _malhas(nome: String) -> Array:
	var cena: PackedScene = load("res://cenario3d/%s.glb" % nome)
	if cena == null:
		push_warning("cenário: falta o modelo " + nome)
		return []
	var raiz: Node3D = cena.instantiate()
	add_child(raiz) # pintar e global_transform precisam dele na cena
	m.pintar(raiz, false)
	# folha recortada (samambaia, arbusto, hera, planta): baixa, fica entre a câmera e o herói. Some em degradê já a
	# 4 m da câmera (o pintar() só sabe o tamanho da malha sem a escala do modelo e deixava a samambaia tapar a tela)
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		for i in (mi.mesh.get_surface_count() if mi.mesh else 0):
			var mt = mi.mesh.surface_get_material(i)
			if mt is BaseMaterial3D and mt.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
				mt.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_DITHER
				mt.distance_fade_min_distance = 2.2
				mt.distance_fade_max_distance = 4.2
	if nome in PEDRA_SUJA:
		for mi in raiz.find_children("*", "MeshInstance3D", true, false):
			for i in (mi.mesh.get_surface_count() if mi.mesh else 0):
				var mt = mi.mesh.surface_get_material(i)
				if mt is BaseMaterial3D and mt.albedo_texture:
					var sm := ShaderMaterial.new()
					sm.shader = load("res://ruina.gdshader")
					sm.set_shader_parameter("tex", mt.albedo_texture)
					sm.set_shader_parameter("cor", mt.albedo_color)
					mi.mesh.surface_set_material(i, sm)
	var l: Array = []
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null:
			continue
		l.append([mi.mesh, raiz.global_transform.affine_inverse() * mi.global_transform])
	# as folhas desse modelo-guia não entram no apagar da câmera (ele sai da cena agora)
	for i in range(m.folhas.size() - 1, -1, -1):
		if not is_instance_valid(m.folhas[i][0]) or raiz.is_ancestor_of(m.folhas[i][0]):
			m.folhas.remove_at(i)
	raiz.queue_free()
	return l
