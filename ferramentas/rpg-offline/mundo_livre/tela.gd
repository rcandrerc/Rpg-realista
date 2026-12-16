extends CanvasLayer
# Tela das Terras Livres: joystick (aparece onde o dedo encosta na metade esquerda), câmera (arrastar do lado direito,
# pinça para o zoom), mira no meio e os botões. Como no hud.gd do jogo, todo toque passa por aqui com o índice do dedo:
# dá para andar com um dedo e segurar Usar com outro (os botões do Godot só ouvem o primeiro dedo).
# PC: WASD anda, Shift corre, Espaço pula, arrastar o mouse gira a câmera, clique usa no ponto, roda = zoom,
# 1 a 9 escolhem a ferramenta, Tab troca de aba, R gira a peça, F voa, E/Q sobem e descem voando.

signal apertou(acao: String)
signal soltou(acao: String)
signal tocou(pos: Vector2) # toque rápido sem arrastar fora dos botões

const COR_FUNDO := Color(0.1, 0.088, 0.072, 0.88)
const COR_BORDA := Color(0.72, 0.57, 0.32, 0.9)
const COR_ATIVO := Color(0.42, 0.3, 0.12, 0.95)
const COR_USAR := Color(0.33, 0.16, 0.12, 0.95)
const JOY_RAIO := 90.0

var mover := Vector2.ZERO
var giro_cam := Vector2.ZERO
var zoom_cam := 1.0
var raiz: Control
var mira: Control
var aviso: Label
var dica: Label
var cortina: ColorRect
var cortina_txt: Label
var joy_fundo: Panel
var joy_bola: Panel
var botoes: Array = [] # {acao, texto, rect, no, rotulo, visivel, ativo, segurar}
var _toques := {} # dedo -> "joy" | "cam" | acao
var _inicio := {} # dedo -> [pos, ms]
var _joy_centro := Vector2.ZERO
var _cam_dedos := {}
var _pinca := 0.0
var _aviso_t := 0.0
var _teclas := {}

func _init() -> void:
	layer = 5

func _ready() -> void:
	raiz = Control.new()
	raiz.set_anchors_preset(Control.PRESET_FULL_RECT)
	raiz.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tema := Theme.new()
	var f := FontFile.new()
	f.load_dynamic_font("res://fonte/AlegreyaSans-Bold.ttf")
	tema.default_font = f
	raiz.theme = tema
	add_child(raiz)
	mira = Control.new()
	mira.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mira.draw.connect(func():
		var c := Color(1, 1, 1, 0.85)
		var s := Color(0, 0, 0, 0.5)
		for o in [Vector2(1, 1)]:
			mira.draw_arc(o, 9.0, 0.0, TAU, 24, s, 3.0)
		mira.draw_arc(Vector2.ZERO, 9.0, 0.0, TAU, 24, c, 1.6)
		mira.draw_circle(Vector2.ZERO, 1.8, c))
	raiz.add_child(mira)
	joy_fundo = _painel(Color(0, 0, 0, 0.25), Color(1, 1, 1, 0.35), int(JOY_RAIO))
	joy_fundo.size = Vector2(JOY_RAIO, JOY_RAIO) * 2.0
	joy_fundo.visible = false
	raiz.add_child(joy_fundo)
	joy_bola = _painel(Color(1, 1, 1, 0.35), Color(1, 1, 1, 0.6), 34)
	joy_bola.size = Vector2(68, 68)
	joy_bola.visible = false
	raiz.add_child(joy_bola)
	aviso = Label.new()
	aviso.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	aviso.add_theme_font_size_override("font_size", 22)
	aviso.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	aviso.add_theme_constant_override("outline_size", 6)
	aviso.mouse_filter = Control.MOUSE_FILTER_IGNORE
	raiz.add_child(aviso)
	dica = Label.new()
	dica.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	dica.add_theme_font_size_override("font_size", 17)
	dica.add_theme_color_override("font_color", Color(1, 0.93, 0.78))
	dica.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	dica.add_theme_constant_override("outline_size", 5)
	dica.mouse_filter = Control.MOUSE_FILTER_IGNORE
	raiz.add_child(dica)
	cortina = ColorRect.new()
	cortina.color = Color(0.05, 0.06, 0.09, 1.0)
	cortina.set_anchors_preset(Control.PRESET_FULL_RECT)
	cortina.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(cortina)
	cortina_txt = Label.new()
	cortina_txt.set_anchors_preset(Control.PRESET_FULL_RECT)
	cortina_txt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	cortina_txt.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	cortina_txt.add_theme_font_size_override("font_size", 26)
	cortina_txt.add_theme_color_override("font_color", Color(1, 0.9, 0.7))
	cortina_txt.theme = raiz.theme
	cortina.add_child(cortina_txt)
	get_viewport().size_changed.connect(arrumar)

func _painel(fundo: Color, borda: Color, raio := 8, b := 2) -> Panel:
	var p := Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = fundo
	sb.border_color = borda
	sb.set_border_width_all(b)
	sb.set_corner_radius_all(raio)
	p.add_theme_stylebox_override("panel", sb)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p

# botões: o jogo dá a lista (acao, texto) e onde ficam; aqui só desenha e acha o dedo
func botao(acao: String, texto: String, segurar := false, cor := COR_FUNDO, tam_fonte := 17) -> Dictionary:
	var b := {"acao": acao, "texto": texto, "rect": Rect2(), "visivel": true, "ativo": false, "segurar": segurar, "cor": cor}
	var p := _painel(cor, COR_BORDA, 10)
	var l := Label.new()
	l.text = texto
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.set_anchors_preset(Control.PRESET_FULL_RECT)
	l.add_theme_font_size_override("font_size", tam_fonte)
	l.add_theme_color_override("font_color", Color(1, 0.95, 0.85))
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(l)
	raiz.add_child(p)
	b.no = p
	b.rotulo = l
	botoes.append(b)
	return b

func por(b: Dictionary, r: Rect2) -> void:
	b.rect = r
	b.no.position = r.position
	b.no.size = r.size

func mostrar(b: Dictionary, sim: bool) -> void:
	b.visivel = sim
	b.no.visible = sim

func ativar(b: Dictionary, sim: bool) -> void:
	if b.ativo == sim:
		return
	b.ativo = sim
	var sb: StyleBoxFlat = (b.no as Panel).get_theme_stylebox("panel").duplicate()
	sb.bg_color = COR_ATIVO if sim else b.cor
	sb.border_color = Color(1, 0.85, 0.45) if sim else COR_BORDA
	sb.set_border_width_all(3 if sim else 2)
	b.no.add_theme_stylebox_override("panel", sb)

func texto(b: Dictionary, t: String) -> void:
	b.texto = t
	b.rotulo.text = t

func remover(b: Dictionary) -> void:
	botoes.erase(b)
	b.no.queue_free()

func avisar(t: String, s := 2.5) -> void:
	aviso.text = t
	_aviso_t = s

var ao_arrumar: Callable
func arrumar() -> void:
	var v := raiz.get_viewport_rect().size
	mira.position = ponto_mira()
	aviso.position = Vector2(0, 70)
	aviso.size = Vector2(v.x, 40)
	dica.position = Vector2(0, v.y * 0.5 + 26)
	dica.size = Vector2(v.x, 30)
	if ao_arrumar.is_valid():
		ao_arrumar.call(v)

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

func _process(dt: float) -> void:
	if _aviso_t > 0.0:
		_aviso_t -= dt
		aviso.modulate.a = clampf(_aviso_t * 2.0, 0.0, 1.0)
	# teclado (PC): soma no joystick
	var k := Vector2(float(_t(KEY_D)) - float(_t(KEY_A)), float(_t(KEY_S)) - float(_t(KEY_W)))
	if k != Vector2.ZERO:
		mover = k.normalized() * (1.0 if _t(KEY_SHIFT) else 0.7)
	elif not ("joy" in _toques.values()):
		mover = Vector2.ZERO

func _t(k: int) -> bool:
	return _teclas.get(k, false)

func _achar(p: Vector2):
	for i in range(botoes.size() - 1, -1, -1):
		var b: Dictionary = botoes[i]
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
				_inicio.erase(i)
			elif e.position.x < raiz.get_viewport_rect().size.x * 0.4 and not ("joy" in _toques.values()):
				_toques[i] = "joy"
				_joy_centro = e.position
				joy_fundo.visible = true
				joy_bola.visible = true
				joy_fundo.position = e.position - joy_fundo.size * 0.5
				joy_bola.position = e.position - joy_bola.size * 0.5
				_inicio[i] = [e.position, Time.get_ticks_msec()]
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
				joy_fundo.visible = false
				joy_bola.visible = false
			elif q == "cam":
				_cam_dedos.erase(i)
				_pinca = 0.0
			elif q != null:
				soltou.emit(q)
			var ini = _inicio.get(i)
			_inicio.erase(i)
			if ini != null and q == "cam" and e.position.distance_to(ini[0]) < 14.0 and Time.get_ticks_msec() - ini[1] < 350:
				tocou.emit(e.position)
	elif e is InputEventScreenDrag:
		var i: int = e.index
		var q = _toques.get(i)
		if q == "joy":
			var d: Vector2 = e.position - _joy_centro
			if d.length() > JOY_RAIO:
				d = d.normalized() * JOY_RAIO
			joy_bola.position = _joy_centro + d - joy_bola.size * 0.5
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
