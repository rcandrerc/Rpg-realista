extends CanvasLayer
# Tela das Terras Livres (André 2026-12-16: "o menu tá meio zuado, queria uma coisa mais amigável e interativa").
# No jeito do jogo (painéis marrons com borda dourada, fonte Alegreya, ícones pintados):
# - em cima à esquerda a vida; em cima à direita Mochila, Construir e Sair;
# - embaixo a barra de itens (como no Minecraft): espada, picareta, pá, machado, blocos e a peça escolhida;
# - à direita o botão grande de usar, com o ícone do que está na mão, e o Pular;
# - no meio a mira e o anel de quanto falta para quebrar o bloco.
# Todo toque passa por aqui com o índice do dedo (andar com um dedo e segurar Usar com outro).
# PC: WASD anda, Shift corre, Espaço pula, clique usa no ponto, roda = zoom, 1 a 8 escolhem na barra, R gira a peça,
# B abre o Construir, I a Mochila.

signal apertou(acao: String)
signal soltou(acao: String)
signal tocou(pos: Vector2) # toque rápido sem arrastar fora dos botões

const OURO := Color(0.86, 0.72, 0.42)
const FUNDO := Color(0.13, 0.095, 0.065, 0.86)
const FUNDO_ATIVO := Color(0.36, 0.25, 0.1, 0.95)
const TEXTO := Color(1, 0.94, 0.82)
const JOY_RAIO := 90.0

var mover := Vector2.ZERO
var giro_cam := Vector2.ZERO
var zoom_cam := 1.0
var raiz: Control
var desenho: Control # mira, anel de quebrar, joystick
var aviso: Label
var dica: Label
var cortina: ColorRect
var cortina_txt: Label
var fonte: FontFile
var botoes: Array = [] # {acao, rect, no, visivel, ...}
var janela: Control # Mochila ou Construir aberta (por cima de tudo)
var _toques := {}
var _inicio := {}
var _joy_centro := Vector2.ZERO
var _joy_pos := Vector2.ZERO
var _joy_on := false
var _cam_dedos := {}
var _pinca := 0.0
var _aviso_t := 0.0
var _teclas := {}
var progresso := -1.0 # 0..1 quebrando o bloco (anel na mira); < 0 = nada
var _ganhos: Array = [] # [Control, tempo]
var _texturas := {}

func _init() -> void:
	layer = 5

func _ready() -> void:
	fonte = FontFile.new()
	fonte.load_dynamic_font("res://fonte/AlegreyaSans-Bold.ttf")
	var tema := Theme.new()
	tema.default_font = fonte
	raiz = Control.new()
	raiz.set_anchors_preset(Control.PRESET_FULL_RECT)
	raiz.mouse_filter = Control.MOUSE_FILTER_IGNORE
	raiz.theme = tema
	add_child(raiz)
	desenho = Control.new()
	desenho.set_anchors_preset(Control.PRESET_FULL_RECT)
	desenho.mouse_filter = Control.MOUSE_FILTER_IGNORE
	desenho.draw.connect(_desenhar)
	raiz.add_child(desenho)
	aviso = _rotulo("", 24)
	aviso.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	raiz.add_child(aviso)
	dica = _rotulo("", 17, Color(1, 0.93, 0.78))
	dica.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	raiz.add_child(dica)
	cortina = ColorRect.new()
	cortina.color = Color(0.05, 0.06, 0.09, 1.0)
	cortina.set_anchors_preset(Control.PRESET_FULL_RECT)
	cortina.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(cortina)
	cortina_txt = _rotulo("", 28, Color(1, 0.9, 0.7))
	cortina_txt.theme = tema
	cortina_txt.set_anchors_preset(Control.PRESET_FULL_RECT)
	cortina_txt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	cortina_txt.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	cortina.add_child(cortina_txt)
	get_viewport().size_changed.connect(arrumar)

func _rotulo(t: String, tam: int, cor := TEXTO) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", tam)
	l.add_theme_color_override("font_color", cor)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	l.add_theme_constant_override("outline_size", 6)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


# André 2026-12-18 ("parece que 5 pessoas diferentes desenvolveram"): toda caixa do jogo segue o painel de obra
# (Age of Embers): fundo quase preto, borda marrom fina, escolhido com borda creme
static func cor_fundo(f: Color) -> Color:
	if f.r > f.b and f.r >= 0.06 and f.r <= 0.5 and f.g < f.r + 0.02:
		return Color(0.24, 0.19, 0.12, f.a) if f.r >= 0.2 else Color(0.1, 0.085, 0.07, f.a)
	return f

static func cor_borda(c: Color, b: int) -> Color:
	if b >= 3 and c.r > 0.8 and c.g > 0.6 and c.b < 0.75:
		return Color(1.0, 0.94, 0.78, c.a)
	if absf(c.r - 0.86) < 0.05 and absf(c.g - 0.72) < 0.05 and absf(c.b - 0.42) < 0.05:
		return Color(0.52, 0.4, 0.24, c.a)
	return c

static func caixa(fundo: Color, borda: Color, b := 2, raio := 10) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.anti_aliasing = true
	sb.bg_color = cor_fundo(fundo)
	sb.border_color = cor_borda(borda, b)
	sb.set_border_width_all(b)
	sb.set_corner_radius_all(raio)
	sb.shadow_color = Color(0, 0, 0, 0.35)
	sb.shadow_size = 4
	return sb

func tex(id: String) -> Texture2D:
	if _texturas.has(id):
		return _texturas[id]
	var t: Texture2D = null
	for c in ["res://mundo_livre/icones/%s.png" % id, "res://icones/%s.png" % id, "res://icones/hab/%s.svg" % id]:
		if ResourceLoader.exists(c):
			t = load(c)
			break
	_texturas[id] = t
	return t

# ---------------------------------------------------------------- botões

func botao(acao: String, texto := "", icone := "", tam_fonte := 17, pai: Control = null) -> Dictionary:
	var p := Panel.new()
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_theme_stylebox_override("panel", caixa(FUNDO, OURO))
	var ic := TextureRect.new()
	ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ic.texture = tex(icone) if icone != "" else null
	p.add_child(ic)
	var l := _rotulo(texto, tam_fonte)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.clip_text = true # sem quebra de linha: com ela o Label media a altura pela largura 0 e o texto saía do botão
	p.add_child(l)
	var num := _rotulo("", 18)
	num.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	num.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	p.add_child(num)
	(pai if pai else raiz).add_child(p)
	var b := {"acao": acao, "rect": Rect2(), "visivel": true, "ativo": false, "no": p, "icone": ic, "rotulo": l, "num": num, "cinza": false, "na_janela": pai != null}
	botoes.append(b)
	return b

# rect em coordenadas da tela; o ícone fica em cima e o texto embaixo (ou o texto no meio se não tem ícone)
func por(b: Dictionary, r: Rect2, so_icone := false) -> void:
	b.rect = r
	var p: Panel = b.no
	p.position = r.position - (p.get_parent() as Control).global_position if b.na_janela else r.position
	p.size = r.size
	var ic: TextureRect = b.icone
	var l: Label = b.rotulo
	var tem_texto: bool = l.text != ""
	l.visible = true
	if ic.texture and tem_texto and not so_icone:
		var lado := minf(r.size.x - 12, r.size.y - 30)
		ic.position = Vector2((r.size.x - lado) * 0.5, 6)
		ic.size = Vector2(lado, lado)
		l.position = Vector2(2, r.size.y - 28)
		l.size = Vector2(r.size.x - 4, 24)
	elif ic.texture:
		var lado2 := minf(r.size.x, r.size.y) - 14
		ic.position = (r.size - Vector2(lado2, lado2)) * 0.5
		ic.size = Vector2(lado2, lado2)
		l.position = Vector2.ZERO
		l.size = r.size
		l.visible = not so_icone
	else:
		l.position = Vector2(4, 0)
		l.size = r.size - Vector2(8, 0)
	(b.num as Label).position = Vector2(0, r.size.y - 26)
	(b.num as Label).size = Vector2(r.size.x - 7, 24)


func mostrar(b: Dictionary, sim: bool) -> void:
	b.visivel = sim
	b.no.visible = sim

func ativar(b: Dictionary, sim: bool, forte := false) -> void:
	b.ativo = sim
	var sb := caixa(FUNDO_ATIVO if sim else FUNDO, Color(1, 0.88, 0.5) if sim else OURO, 3 if sim else 2)
	if sim and forte:
		sb.shadow_color = Color(1, 0.8, 0.3, 0.55)
		sb.shadow_size = 10
	(b.no as Panel).add_theme_stylebox_override("panel", sb)

func cinza(b: Dictionary, sim: bool) -> void:
	b.cinza = sim
	b.no.modulate = Color(0.55, 0.55, 0.55, 0.85) if sim else Color.WHITE

func texto(b: Dictionary, t: String) -> void:
	(b.rotulo as Label).text = t

func numero(b: Dictionary, n: String) -> void:
	(b.num as Label).text = n

func icone(b: Dictionary, id: String) -> void:
	(b.icone as TextureRect).texture = tex(id)

func remover(b: Dictionary) -> void:
	botoes.erase(b)
	b.no.queue_free()

# ---------------------------------------------------------------- janelas (Mochila, Construir)

func abrir_janela(titulo: String, larg: float, alt: float) -> Control:
	fechar_janela()
	var v := raiz.get_viewport_rect().size
	var fundo := ColorRect.new()
	fundo.color = Color(0, 0, 0, 0.45)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	raiz.add_child(fundo)
	var p := Panel.new()
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_theme_stylebox_override("panel", caixa(Color(0.16, 0.115, 0.075, 0.97), OURO, 3, 14))
	larg = minf(larg, v.x - 40)
	alt = minf(alt, v.y - 30)
	p.size = Vector2(larg, alt)
	p.position = (v - p.size) * 0.5
	fundo.add_child(p)
	var t := _rotulo(titulo, 30, OURO)
	t.position = Vector2(22, 10)
	p.add_child(t)
	janela = fundo
	janela.set_meta("painel", p)
	var x := botao("fechar_janela", "Fechar", "", 18, p)
	por(x, Rect2(p.position + Vector2(larg - 132, 12), Vector2(118, 46)))
	return p

func fechar_janela() -> void:
	if janela == null:
		return
	for b in botoes.duplicate():
		if b.na_janela:
			botoes.erase(b)
	janela.queue_free()
	janela = null

func janela_aberta() -> bool:
	return janela != null

# ---------------------------------------------------------------- avisos, ganhos

func avisar(t: String, s := 2.5) -> void:
	aviso.text = t
	_aviso_t = s

func ganhou(id: String, q: int, nome: String) -> void:
	var h := HBoxContainer.new()
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ic := TextureRect.new()
	ic.texture = tex(id)
	ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	ic.custom_minimum_size = Vector2(34, 34)
	ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	h.add_child(ic)
	h.add_child(_rotulo(("+%d " % q if q > 0 else "%d " % q) + nome, 22, Color(0.75, 1.0, 0.6) if q > 0 else Color(1, 0.7, 0.6)))
	raiz.add_child(h)
	_ganhos.push_front([h, 2.2])
	while _ganhos.size() > 5:
		var velho = _ganhos.pop_back()
		(velho[0] as Control).queue_free()
	_arrumar_ganhos()

func _arrumar_ganhos() -> void:
	var v := raiz.get_viewport_rect().size
	for i in _ganhos.size():
		(_ganhos[i][0] as Control).position = Vector2(24, v.y * 0.3 + i * 40)

var ao_arrumar: Callable
func arrumar() -> void:
	var v := raiz.get_viewport_rect().size
	aviso.position = Vector2(0, 74)
	aviso.size = Vector2(v.x, 40)
	dica.position = Vector2(0, v.y * 0.46 + 34)
	dica.size = Vector2(v.x, 30)
	if ao_arrumar.is_valid():
		ao_arrumar.call(v)
	desenho.queue_redraw()

func ponto_mira() -> Vector2:
	var v := raiz.get_viewport_rect().size
	return Vector2(v.x * 0.5, v.y * 0.46)

func cortinar(t: String, ligada := true) -> void:
	cortina_txt.text = t
	if ligada:
		cortina.visible = true
		cortina.modulate.a = 1.0
	else:
		var tw := create_tween()
		tw.tween_property(cortina, "modulate:a", 0.0, 0.4)
		tw.tween_callback(func(): cortina.visible = false)

# ---------------------------------------------------------------- desenho (mira, anel, joystick)

func _desenhar() -> void:
	var c := ponto_mira()
	var branco := Color(1, 1, 1, 0.9)
	var sombra := Color(0, 0, 0, 0.5)
	desenho.draw_arc(c + Vector2(1, 1), 10.0, 0.0, TAU, 28, sombra, 3.0, true)
	desenho.draw_arc(c, 10.0, 0.0, TAU, 28, branco, 1.8, true)
	desenho.draw_circle(c, 2.0, branco)
	if progresso >= 0.0:
		desenho.draw_arc(c, 22.0, 0.0, TAU, 40, Color(0, 0, 0, 0.45), 7.0, true)
		desenho.draw_arc(c, 22.0, -PI * 0.5, -PI * 0.5 + TAU * clampf(progresso, 0.0, 1.0), 40, Color(1, 0.85, 0.35), 5.0, true)
	if _joy_on:
		desenho.draw_circle(_joy_centro, JOY_RAIO, Color(0, 0, 0, 0.22))
		desenho.draw_arc(_joy_centro, JOY_RAIO, 0.0, TAU, 48, Color(1, 1, 1, 0.35), 2.0, true)
		desenho.draw_circle(_joy_pos, 34.0, Color(1, 1, 1, 0.35))
		desenho.draw_arc(_joy_pos, 34.0, 0.0, TAU, 32, Color(1, 1, 1, 0.6), 2.0, true)

func _process(dt: float) -> void:
	if _aviso_t > 0.0:
		_aviso_t -= dt
		aviso.modulate.a = clampf(_aviso_t * 2.0, 0.0, 1.0)
	for g in _ganhos.duplicate():
		g[1] -= dt
		(g[0] as Control).modulate.a = clampf(g[1] * 2.0, 0.0, 1.0)
		if g[1] <= 0.0:
			(g[0] as Control).queue_free()
			_ganhos.erase(g)
	var k := Vector2(float(_t(KEY_D)) - float(_t(KEY_A)), float(_t(KEY_S)) - float(_t(KEY_W)))
	if k != Vector2.ZERO:
		mover = k.normalized() * (1.0 if _t(KEY_SHIFT) else 0.7)
	elif not _joy_on:
		mover = Vector2.ZERO
	desenho.queue_redraw()

func _t(k: int) -> bool:
	return _teclas.get(k, false)

func _achar(p: Vector2):
	for i in range(botoes.size() - 1, -1, -1):
		var b: Dictionary = botoes[i]
		if janela and not b.na_janela:
			continue
		if b.visivel and b.rect.has_point(p):
			return b
	return null

func _input(e: InputEvent) -> void:
	if cortina.visible and cortina.modulate.a > 0.5:
		return
	if e is InputEventKey:
		_teclas[e.keycode] = e.pressed
		if e.pressed and not e.echo:
			apertou.emit("tecla_%d" % e.keycode)
		return
	if e is InputEventMouseButton:
		if e.pressed and (e.button_index == MOUSE_BUTTON_WHEEL_UP or e.button_index == MOUSE_BUTTON_WHEEL_DOWN):
			zoom_cam *= 0.9 if e.button_index == MOUSE_BUTTON_WHEEL_UP else 1.1
		return
	if e is InputEventScreenTouch:
		var i: int = e.index
		if e.pressed:
			var b = _achar(e.position)
			if b != null:
				_toques[i] = b.acao
				apertou.emit(b.acao)
			elif janela:
				_toques[i] = "morto" # fora da janela aberta: nada
			elif e.position.x < raiz.get_viewport_rect().size.x * 0.4 and not _joy_on:
				_toques[i] = "joy"
				_joy_centro = e.position
				_joy_pos = e.position
				_joy_on = true
			else:
				_toques[i] = "cam"
				_cam_dedos[i] = e.position
				_inicio[i] = [e.position, Time.get_ticks_msec()]
				_pinca = 0.0
			get_viewport().set_input_as_handled()
		else:
			var q = _toques.get(i)
			_toques.erase(i)
			if q == "joy":
				mover = Vector2.ZERO
				_joy_on = false
			elif q == "cam":
				_cam_dedos.erase(i)
				_pinca = 0.0
				var ini = _inicio.get(i)
				_inicio.erase(i)
				if ini != null and e.position.distance_to(ini[0]) < 14.0 and Time.get_ticks_msec() - ini[1] < 350:
					tocou.emit(e.position)
			elif q != null and q != "morto":
				soltou.emit(q)
	elif e is InputEventScreenDrag:
		var i: int = e.index
		var q = _toques.get(i)
		if q == "joy":
			var d: Vector2 = e.position - _joy_centro
			if d.length() > JOY_RAIO:
				d = d.normalized() * JOY_RAIO
			_joy_pos = _joy_centro + d
			mover = d / JOY_RAIO
		elif q == "cam":
			_cam_dedos[i] = e.position
			if _cam_dedos.size() >= 2:
				var ps: Array = _cam_dedos.values()
				var dist: float = (ps[0] as Vector2).distance_to(ps[1])
				if _pinca > 0.0:
					zoom_cam *= _pinca / maxf(dist, 1.0)
				_pinca = dist
			else:
				giro_cam += e.relative
		get_viewport().set_input_as_handled()

func tirar_giro() -> Vector2:
	var g := giro_cam
	giro_cam = Vector2.ZERO
	return g

func tirar_zoom() -> float:
	var z := zoom_cam
	zoom_cam = 1.0
	return z
