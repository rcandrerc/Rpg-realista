extends Node3D
const Idioma = preload("res://idioma.gd") # inglês: o texto montado também sai traduzido
const Menu = preload("res://menu.gd")
# "Editar árvores" (André 2026-12-09: "um poder de admin pra no próprio jogo... estilo a plantação, só que para criar e
# tirar zonas de árvores"; escolheu a opção B). Só a conta dele (o servidor manda arvAdmin no progresso e confere de novo
# cada marca: shared/arvores-admin.js). Abre em Configurações > Ajustes > Editar árvores.
# A tela é a do modo construção (construcao.gd): barra embaixo com as ferramentas (Pouca, Média, Muita, Tirar, Apagar) e
# botões à direita (Desfazer, Girar, Sair). Com o modo aberto, o dedo no lado direito da tela pinta a grade de 4 m das
# áreas de plantio: toque marca (ou desmarca) um quadrado, arrastar marca um retângulo (até 400 quadrados, 80 x 80 m).
# O joystick continua andando com o herói. Prévia na hora, só no celular dele: árvores onde vai pôr (o mesmo sorteio de
# ferramentas/arvores-admin/aplicar.mjs) e as árvores dos quadrados de tirar somem. As árvores de verdade entram para
# todos na próxima atualização (o PR lê as marcas do servidor). Ao sair, o mundo volta ao que é hoje.
# Desempenho: só existe aberto; quadrados num MultiMesh só e prévia em 6 MultiMesh (tronco e copa x 3 modelos), refeitos
# quando as marcas mudam ou o herói anda 6 m.

const Q := 4.0 # m do quadrado (ARVORES_ADMIN.quadrado, a grade do PLANTIO)
const AREA_MAX := 400 # quadrados por retângulo (ARVORES_ADMIN.area)
const RAIO := 44.0 # m em volta do herói com quadrados e prévia desenhados
const DENS := {1: 0.3, 2: 0.55, 3: 0.9} # chance de árvore por quadrado (ARVORES_ADMIN.dens)
const FOLGA := 3.4 # m até outra árvore (ARVORES_ADMIN.folga)
const VEL_GIRO := 420.0 # px/s, como o Girar do modo construção
const CORES := {1: Color(0.86, 1.0, 0.50), 2: Color(0.45, 0.95, 0.30), 3: Color(0.08, 0.70, 0.22), 9: Color(1.0, 0.30, 0.25)}
const SHADER := preload("res://arvores_marca.gdshader")
const FERRAMENTAS := [[1, "Pouca árvore"], [2, "Média"], [3, "Muita"], [9, "Tirar árvores"], [0, "Apagar marca"]]

var m # main.gd
var ativo := false
var teste := false # fotos sem servidor (ferramentas/arvores-admin-foto.gd)
var ferramenta := 2
var marcas := {} # Vector2i -> código (1, 2, 3 pôr; 9 tirar)
var _desfazer: Array = [] # cada toque: [[i, k, código de antes], ...]
var _arr_a = null # Vector2i: primeiro canto do retângulo
var _arr_b = null
var _girando := 0.0
var _centro := Vector2(INF, INF)
var _quads := {} # código (ou "arr": o retângulo arrastando) -> MultiMeshInstance3D com a cor dele
var _previa := {} # "tronco_v" / "copa_v" -> MultiMeshInstance3D
var _ocultas := {} # posição da árvore da mata (Vector2) -> true (escondida na prévia de tirar)
var tela: CanvasLayer
var painel: PanelContainer
var painel_acoes: PanelContainer
var txt_dica: Label
var txt_conta: Label
var _bt := {} # código -> Button
var b_desfazer: Button

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	_montar_tela()

# ---------- abrir e sair ----------
func pode() -> bool:
	return teste or (m.P != null and bool(m.P.get("arv_admin")) and m.on())

func abrir() -> void:
	if not pode():
		m.hud.aviso("Editar árvores só funciona online, na sua conta")
		return
	if m.construcao and m.construcao.ativo:
		m.construcao.sair()
	ativo = true
	_desfazer.clear()
	painel.visible = true
	painel_acoes.visible = true
	m.rede("arvAdmin", {"acao": "ver"})
	_escolher(ferramenta)
	_refazer()

func sair() -> void:
	if not ativo:
		return
	ativo = false
	_arr_a = null
	_arr_b = null
	_girando = 0.0
	painel.visible = false
	painel_acoes.visible = false
	for k in _quads:
		_quads[k].queue_free()
	_quads.clear()
	for k in _previa:
		_previa[k].queue_free()
	_previa.clear()
	_mostrar_ocultas({})
	m.hud.modo_construcao = false

# a lista do servidor ("i,k,código;...")
func do_servidor(ev: Dictionary) -> void:
	marcas.clear()
	for t in str(ev.get("q", "")).split(";", false):
		var p := t.split(",")
		if p.size() >= 3:
			marcas[Vector2i(int(p[0]), int(p[1]))] = int(p[2])
	if ativo:
		_refazer()

func _process(dt: float) -> void:
	if not ativo:
		return
	if m.heroi == null or not pode():
		sair()
		return
	m.hud.modo_construcao = true # some os botões de luta, como no modo construção (construcao.gd também liga)
	if _girando != 0.0:
		m.hud.giro_cam.x += _girando * VEL_GIRO * dt
	var hp := Vector2(m.heroi.position.x, m.heroi.position.z)
	if hp.distance_to(_centro) > 6.0:
		_refazer()

# ---------- toque no chão (hud.gd manda o dedo do lado direito enquanto o modo está aberto) ----------
func cobre(p: Vector2) -> bool:
	for pn in [painel, painel_acoes]:
		if pn != null and pn.visible and pn.get_global_rect().grow(6).has_point(p):
			return true
	return false

func arrasto(pos: Vector2, fase: int) -> void:
	var p = _chao_na_tela(pos)
	if p == null:
		if fase == 2:
			_arr_a = null
			_arr_b = null
			_desenhar_quadrados()
		return
	var c := Vector2i(floori(p.x / Q), floori(p.z / Q))
	if fase == 0 or _arr_a == null:
		_arr_a = c
	_arr_b = c
	if fase < 2:
		var R := _ret()
		var n: int = R.size.x * R.size.y
		txt_dica.text = Idioma.frase("%d quadrados · solte para marcar" % n if n <= AREA_MAX else "Área grande demais (máximo %d quadrados)" % AREA_MAX)
		_desenhar_quadrados()
		return
	var R := _ret()
	_arr_a = null
	_arr_b = null
	if R.size.x * R.size.y > AREA_MAX:
		m.hud.aviso("Área grande demais: no máximo %d quadrados (80 x 80 m)" % AREA_MAX)
		_dica()
		_desenhar_quadrados()
		return
	var lista: Array = []
	var antes: Array = []
	var um: bool = R.size == Vector2i(1, 1)
	for i in range(R.position.x, R.end.x):
		for k in range(R.position.y, R.end.y):
			var q := Vector2i(i, k)
			var velho := int(marcas.get(q, 0))
			var novo := ferramenta
			if um and velho == ferramenta: # toque no quadrado já marcado com a mesma ferramenta: desmarca
				novo = 0
			if novo == velho:
				continue
			lista.append([i, k, novo])
			antes.append([i, k, velho])
	_dica()
	if lista.is_empty():
		_desenhar_quadrados()
		return
	_desfazer.append(antes)
	if _desfazer.size() > 30:
		_desfazer.pop_front()
	_aplicar(lista)

# marca já no celular (a prévia aparece na hora) e manda ao servidor; a lista dele volta e confirma
func _aplicar(lista: Array) -> void:
	for v in lista:
		var q := Vector2i(int(v[0]), int(v[1]))
		if int(v[2]) == 0:
			marcas.erase(q)
		else:
			marcas[q] = int(v[2])
	m.rede("arvAdmin", {"acao": "marcar", "q": lista})
	_refazer()

func desfazer() -> void:
	if _desfazer.is_empty():
		m.hud.aviso("Nada para desfazer")
		return
	_aplicar(_desfazer.pop_back())

func _ret() -> Rect2i:
	return Rect2i(mini(_arr_a.x, _arr_b.x), mini(_arr_a.y, _arr_b.y), absi(_arr_a.x - _arr_b.x) + 1, absi(_arr_a.y - _arr_b.y) + 1)

# ponto do chão debaixo do dedo (plano na altura do herói, refinado pelo relevo; como construcao.gd)
func _chao_na_tela(pos: Vector2):
	if m.camera == null or m.heroi == null:
		return null
	var o: Vector3 = m.camera.project_ray_origin(pos)
	var d: Vector3 = m.camera.project_ray_normal(pos)
	if absf(d.y) < 0.01:
		return null
	var y: float = m.heroi.position.y
	var p := Vector3.ZERO
	for i in 4:
		var t: float = (y - o.y) / d.y
		if t <= 0.0 or t > 160.0:
			return null
		p = o + d * t
		y = m.terreno.altura(p.x, p.z)
	return p

# ---------- desenho ----------
func _refazer() -> void:
	if m.heroi == null:
		return
	_centro = Vector2(m.heroi.position.x, m.heroi.position.z)
	_desenhar_quadrados()
	_desenhar_previa()
	_esconder_tiradas()
	_dica()

func _desenhar_quadrados() -> void:
	var grupos := {1: [], 2: [], 3: [], 9: [], "arr": []}
	for q in marcas:
		if _meio(q).distance_to(_centro) <= RAIO and grupos.has(int(marcas[q])):
			grupos[int(marcas[q])].append(q)
	var cor_arr := Color(1, 1, 1)
	if _arr_a != null and _arr_b != null: # retângulo sendo arrastado: mais forte, na cor da ferramenta
		var R := _ret()
		cor_arr = Color(1, 0.3, 0.25) if R.size.x * R.size.y > AREA_MAX else (Color(0.95, 0.95, 0.95) if ferramenta == 0 else CORES[ferramenta])
		if R.size.x * R.size.y <= AREA_MAX * 4:
			for i in range(R.position.x, R.end.x):
				for k in range(R.position.y, R.end.y):
					grupos.arr.append(Vector2i(i, k))
	for g in grupos:
		var lista: Array = grupos[g]
		if lista.is_empty() and not _quads.has(g):
			continue
		var mm: MultiMesh = _grupo(g, cor_arr if g is String else CORES[g]).multimesh
		mm.instance_count = lista.size()
		for n in lista.size():
			mm.set_instance_transform(n, _no_chao(lista[n], 0.12 if g is String else 0.08))

# MultiMesh de um código (cor fixa no material: um varying só, placas PowerVR)
func _grupo(g, cor: Color) -> MultiMeshInstance3D:
	if not _quads.has(g):
		var mi := MultiMeshInstance3D.new()
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		var pm := PlaneMesh.new()
		pm.size = Vector2(Q, Q)
		mm.mesh = pm
		mi.multimesh = mm
		var sm := ShaderMaterial.new()
		sm.shader = SHADER
		if g is String:
			sm.set_shader_parameter("miolo_forca", 0.5)
			sm.render_priority = 1
		mi.material_override = sm
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
		_quads[g] = mi
	(_quads[g].material_override as ShaderMaterial).set_shader_parameter("cor", cor)
	return _quads[g]

# o quadrado deita na ladeira (não some dentro do morro)
func _no_chao(q: Vector2i, alto: float) -> Transform3D:
	var c := _meio(q)
	var h := Q * 0.47
	var y0: float = m.terreno.altura(c.x - h, c.y)
	var y1: float = m.terreno.altura(c.x + h, c.y)
	var z0: float = m.terreno.altura(c.x, c.y - h)
	var z1: float = m.terreno.altura(c.x, c.y + h)
	var ex := Vector3(Q * 0.94, y1 - y0, 0).normalized()
	var ez := Vector3(0, z1 - z0, Q * 0.94).normalized()
	var up := ez.cross(ex).normalized()
	var yc: float = maxf(m.terreno.altura(c.x, c.y), (y0 + y1 + z0 + z1) * 0.25)
	return Transform3D(Basis(ex, up, ez), Vector3(c.x, yc + alto, c.y))

static func _meio(q: Vector2i) -> Vector2:
	return Vector2(q.x * Q + Q * 0.5, q.y * Q + Q * 0.5)

# o mesmo sorteio de ferramentas/arvores-admin/aplicar.mjs (arvoreDoQuadrado): chance, lugar, giro, tamanho e modelo
static func arvore_do_quadrado(q: Vector2i, cod: int):
	var h: int = ((q.x * 73856093) ^ (q.y * 19349663)) & 0xFFFFFFFF
	if float(h & 1023) / 1023.0 >= float(DENS.get(cod, 0.0)):
		return null
	return {
		"x": q.x * Q + Q * 0.5 + (float((h >> 10) & 255) / 255.0 * 2.0 - 1.0) * 1.3,
		"z": q.y * Q + Q * 0.5 + (float((h >> 18) & 255) / 255.0 * 2.0 - 1.0) * 1.3,
		"ry": float((h >> 26) & 63) / 63.0 * 6.28,
		"s": 0.85 + float((h >> 3) & 127) / 127.0 * 0.4,
		"v": (h >> 7) % 3,
	}

func _desenhar_previa() -> void:
	var por_v := {0: [], 1: [], 2: []}
	for q in marcas:
		var cod := int(marcas[q])
		if cod < 1 or cod > 3 or _meio(q).distance_to(_centro) > RAIO:
			continue
		var a = arvore_do_quadrado(q, cod)
		if a == null or _perto_de_arvore(a.x, a.z):
			continue
		por_v[int(a.v)].append(a)
	for v in por_v:
		for parte in ["tronco", "copa"]:
			var chave := "%s_%d" % [parte, v]
			var mesh: Mesh = m._malhas_mata.get(chave)
			if mesh == null:
				continue
			if not _previa.has(chave):
				var g := MultiMeshInstance3D.new()
				var mm := MultiMesh.new()
				mm.transform_format = MultiMesh.TRANSFORM_3D
				mm.mesh = mesh
				g.multimesh = mm
				add_child(g)
				_previa[chave] = g
			var mm2: MultiMesh = _previa[chave].multimesh
			var l: Array = por_v[v]
			mm2.instance_count = l.size()
			for n in l.size():
				var a: Dictionary = l[n]
				var b := Basis(Vector3.UP, float(a.ry)).scaled(Vector3.ONE * float(a.s))
				mm2.set_instance_transform(n, Transform3D(b, Vector3(a.x, m.terreno.altura(a.x, a.z), a.z)))

# árvore da mata (que não vai sair) perto demais do lugar: ali não nasce (o aplicar.mjs também confere estrada, vila...)
func _perto_de_arvore(x: float, z: float) -> bool:
	if m.mov == null:
		return false
	for o in m.mov.perto_na_mata(x, z):
		var pos := Vector2(float(o.x), float(o.z))
		if _ocultas.has(pos) or not m.arvores_mata.has(pos):
			continue
		if pos.distance_to(Vector2(x, z)) < FOLGA:
			return true
	return false

# as árvores da mata nos quadrados de tirar somem (só aqui, só com o modo aberto)
func _esconder_tiradas() -> void:
	var quer := {}
	for pos in m.arvores_mata:
		if int(marcas.get(Vector2i(floori(pos.x / Q), floori(pos.y / Q)), 0)) == 9 and not m.arvores_mata[pos].get("caida", false):
			quer[pos] = true
	_mostrar_ocultas(quer)

func _mostrar_ocultas(quer: Dictionary) -> void:
	for pos in _ocultas.keys():
		if quer.has(pos):
			continue
		var c: Dictionary = m.arvores_mata.get(pos, {})
		c.erase("adm")
		for parte in ["tronco", "copa"]:
			if c.has(parte):
				c[parte][0].set_instance_transform(c[parte][1], c.t)
		_ocultas.erase(pos)
	for pos in quer:
		if _ocultas.has(pos):
			continue
		if m._sumindo.has(pos): # estava apagada por tapar a câmera: volta antes de esconder
			m._voltar_arvore(pos)
		var c: Dictionary = m.arvores_mata[pos]
		c["adm"] = true # main.gd copas_da_mata_na_frente não mexe nela
		for parte in ["tronco", "copa"]:
			if c.has(parte):
				c[parte][0].set_instance_transform(c[parte][1], Transform3D(Basis().scaled(Vector3.ZERO), c.t.origin))
		_ocultas[pos] = true

func _dica() -> void:
	if txt_dica == null:
		return
	var por := 0
	var tirar := 0
	for q in marcas:
		if int(marcas[q]) == 9:
			tirar += 1
		else:
			por += 1
	txt_dica.text = Idioma.frase("Toque num quadrado ou arraste o dedo para marcar uma área")
	txt_conta.text = Idioma.frase("Marcados: %d de pôr · %d de tirar · entram para todos na próxima atualização") % [por, tirar]
	if b_desfazer:
		b_desfazer.disabled = _desfazer.is_empty()

# ---------- tela (igual à do modo construção) ----------
func _botao(t: String, fn: Callable, ativo_ := false, tam := 15) -> Button:
	var b := Button.new()
	b.set_meta("pt", t)
	b.text = Idioma.frase(t)
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", tam)
	b.custom_minimum_size = Vector2(0, 40)
	Menu.estilo_botao(b, ativo_)
	b.pressed.connect(fn)
	return b

func _escolher(cod: int) -> void:
	ferramenta = cod
	for k in _bt:
		Menu.estilo_botao(_bt[k], k == cod)

func _montar_tela() -> void:
	tela = CanvasLayer.new()
	tela.layer = 6
	add_child(tela)
	painel = PanelContainer.new()
	painel.add_theme_stylebox_override("panel", Menu.caixa(Color(Menu.FUNDO, 0.93), Menu.OURO.darkened(0.25), 2, 10, 10))
	painel.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	painel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	painel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	painel.offset_bottom = -12
	painel.offset_left = -8
	painel.visible = false
	tela.add_child(painel)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	painel.add_child(col)
	var tit := HBoxContainer.new()
	tit.add_theme_constant_override("separation", 10)
	col.add_child(tit)
	var t := Menu.rotulo("Editar árvores (só você)", 19, Menu.OURO_CLARO)
	tit.add_child(t)
	txt_dica = Menu.rotulo("", 15, Color("b8f0a0"))
	txt_dica.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	txt_dica.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	tit.add_child(txt_dica)
	var linha := HBoxContainer.new()
	linha.add_theme_constant_override("separation", 6)
	col.add_child(linha)
	for f in FERRAMENTAS:
		var cod: int = f[0]
		var caixa := VBoxContainer.new()
		caixa.add_theme_constant_override("separation", 0)
		var b := _botao(str(f[1]), func(): _escolher(cod), cod == ferramenta, 18)
		b.custom_minimum_size = Vector2(150, 50)
		caixa.add_child(b)
		var faixa := ColorRect.new() # a cor do quadrado no chão
		faixa.color = CORES[cod] if CORES.has(cod) else Color(0.85, 0.85, 0.85)
		faixa.custom_minimum_size = Vector2(150, 6)
		caixa.add_child(faixa)
		linha.add_child(caixa)
		_bt[cod] = b
	txt_conta = Menu.rotulo("", 15, Menu.APAGADO)
	col.add_child(txt_conta)
	painel_acoes = PanelContainer.new()
	painel_acoes.add_theme_stylebox_override("panel", Menu.caixa(Color(Menu.FUNDO, 0.93), Menu.OURO.darkened(0.25), 2, 10, 10))
	painel_acoes.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	painel_acoes.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	painel_acoes.grow_vertical = Control.GROW_DIRECTION_BEGIN
	painel_acoes.offset_right = -12
	painel_acoes.offset_bottom = -12
	painel_acoes.visible = false
	tela.add_child(painel_acoes)
	var acoes := VBoxContainer.new()
	acoes.add_theme_constant_override("separation", 8)
	painel_acoes.add_child(acoes)
	b_desfazer = _botao("Desfazer", desfazer, false, 18)
	b_desfazer.custom_minimum_size = Vector2(170, 50)
	acoes.add_child(b_desfazer)
	var gir := HBoxContainer.new()
	gir.add_theme_constant_override("separation", 8)
	for g in [[-1.0, "◀ Girar"], [1.0, "Girar ▶"]]:
		var bg := _botao(str(g[1]), func(): pass, false, 18)
		bg.custom_minimum_size = Vector2(81, 50)
		bg.button_down.connect(func(): _girando = float(g[0]))
		bg.button_up.connect(func(): _girando = 0.0)
		gir.add_child(bg)
	acoes.add_child(gir)
	var bs := _botao("Sair", sair, true, 22)
	bs.custom_minimum_size = Vector2(170, 62)
	acoes.add_child(bs)
