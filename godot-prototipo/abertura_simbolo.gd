extends Control
class_name AberturaSimbolo
# Abertura da tela de login (André 2026-12-24: "tirar essa ruiva, essa paisagem... o símbolo do jogo se juntar e formar
# um símbolo maneiro"; escolheu a prévia 3, "Anel de fogo", com som de impacto). Uma brasa cai e acende a chama,
# o fogo desenha o anel do O, o A e o E entram dos lados e batem (tremor, onda, faíscas), o nome aparece letra por letra
# e no fim o símbolo vai para a esquerda e o painel de login entra à direita.
# As camadas foram desenhadas uma vez no navegador (página em /mnt/project-files/age-of-embers/abertura-animada/
# abertura.html, Cinzel Decorative SIL OFL) e ficam em ui/abertura/; aqui só se move e se soma luz.
# Medidas no quadro de referência 1280x720 (o mesmo da prévia), escalado para caber na tela.
# Toque pula para o fim. Toca uma vez por abertura do app (depois a capa já mostra o fim).

signal terminou
signal na_tela # já desenhou os primeiros quadros: quem manda no jogo pode segurar o resto (online.gd _segurar_jogo)
signal comecou # a animação saiu do preto

const REF := Vector2(1280, 720)
const C := Vector2(640, 300) # centro do O
const RR := 121.0 # raio do anel
const RT := 36.0 # espessura do anel
const AX := 640.0 - 236.0
const EX := 640.0 + 236.0
const BASE_CHAMA := Vector2(640, 393)
# caixas (x, y, largura, altura) das camadas recortadas, no quadro de referência
const CX_A := Rect2(253, 98, 372, 376)
const CX_E := Rect2(751, 112, 265, 298)
const CX_R := Rect2(460, 120, 360, 360)
const CX_LOGO := Rect2(253, 98, 763, 382)
const CHAMA_RET := Rect2(530, 143, 220, 260) # onde cada quadro da chama fica
const CHAMA_Q := Vector2(165, 195) # tamanho de um quadro no atlas (8 x 6 = 48 quadros, 2 s)
const TITULO := [[0, 357, 467, 69, 70], [1, 410, 470, 74, 64], [2, 466, 470, 43, 53], [4, 528, 470, 59, 54],
	[5, 589, 470, 41, 53], [7, 649, 470, 42, 53], [8, 682, 465, 82, 69], [9, 748, 471, 43, 53], [10, 793, 470, 42, 53],
	[11, 834, 471, 64, 64], [12, 878, 470, 38, 59]]
const BATIDA := 3.15 # A e E batem no anel
const FIM := 5.4 # o símbolo vai para a esquerda
const IDA := 1.0
# sons (godot-prototipo/sons/, livres; ver README): [tempo, arquivo, volume dB]
const SONS := [[0.15, "faisca_lanca", -4.5], [0.95, "q_bola_lanca_1", -2.0], [1.4, "q_anel_1", -1.0],
	[2.5, "esp_vento_forte_1", -1.0], [2.62, "esp_investida", -2.0], [3.12, "esp_esmagar", 0.0],
	[3.15, "explosao", -2.0], [3.15, "pouso_forte", 0.0], [3.15, "q_meteoro_impacto_1", -1.0]]

var t := 0.0
var acabou := false
# André 2026-12-24: "quando vai começar tá dando uma travada": o app ainda está montando o jogo atrás da capa nos primeiros
# quadros. No preto: (1) espera o que pesa mais (esperar, até ESPERA_MAX s) e avisa na_tela (o jogo para); (2) espera
# ESTAVEL quadros seguidos lisos (ou LISO_MAX s), e nesse tempo cada textura é desenhada uma vez quase invisível (sobe
# para a placa antes da batida); aí começa
const ESTAVEL := 8
const QUADRO_LISO := 0.045
const ESPERA_MAX := 3.0
const LISO_MAX := 1.0
var esperar := Callable() # devolve true enquanto ainda tem peça pesada para montar antes da animação (online.gd)
var _avisou := false
var _lisos := 0
var _esperou := 0.0
var _comecou := false
const QUADROS_ANTES := 3 # o jogo ainda roda nestes primeiros quadros (o registro da entrada marca o 1º quadro)
var _vistos := 0
# como a animação rodou neste aparelho, de verdade (vai no registro da entrada, lentidao.gd): quadros, quantos passaram de
# 33 ms e o pior, em ms
var medida := {"ab_quadros": 0, "ab_33": 0, "ab_pior": 0}
var _ult_us := 0
var _som := {}
var volume_db := 0.0
var _som_i := 0
var _vozes: Array[AudioStreamPlayer] = []
var _amb: Array = [] # brasas do fundo: [x, y, velocidade, tamanho, fase, alfa]
var _tex := {}
var _fundo: TextureRect
var _palco: Node2D
var _luz1: Node2D # soma luz atrás das letras (brasas, chama, anel de fogo)
var _letras: Node2D # metal das letras e o nome (normal)
var _luz2: Node2D # soma luz na frente (rastro, onda, faíscas)
var _brilho: Sprite2D # faixa de luz e clarão só em cima do símbolo (shader)

func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	process_mode = Node.PROCESS_MODE_ALWAYS # segue com o jogo parado (online.gd _segurar_jogo)
	for k in ["A", "E", "R", "logo", "brasa"]:
		_tex[k] = load("res://ui/abertura/%s.png" % k)
	_tex.chama = load("res://ui/abertura/chama.jpg")
	for l in TITULO:
		_tex["t%d" % l[0]] = load("res://ui/abertura/t%d.png" % l[0])
	_fundo = TextureRect.new()
	_fundo.texture = load("res://ui/abertura/fundo.jpg")
	_fundo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_fundo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	_fundo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_fundo)
	_palco = Node2D.new()
	add_child(_palco)
	var soma := CanvasItemMaterial.new()
	soma.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
	_luz1 = Node2D.new()
	_luz1.material = soma
	_luz1.draw.connect(_desenha_luz1)
	_palco.add_child(_luz1)
	_letras = Node2D.new()
	_letras.draw.connect(_desenha_letras)
	_palco.add_child(_letras)
	_brilho = Sprite2D.new()
	_brilho.texture = _tex.logo
	_brilho.centered = false
	_brilho.position = CX_LOGO.position
	var sh := ShaderMaterial.new()
	sh.shader = preload("res://abertura_brilho.gdshader")
	_brilho.material = sh
	_palco.add_child(_brilho)
	_luz2 = Node2D.new()
	_luz2.material = soma
	_luz2.draw.connect(_desenha_luz2)
	_palco.add_child(_luz2)
	var r := RandomNumberGenerator.new()
	r.seed = 11
	for i in 70:
		_amb.append([r.randf() * REF.x, r.randf() * REF.y, 18.0 + r.randf() * 40.0, 0.25 + r.randf() * 0.55,
			r.randf() * 6.0, 0.3 + r.randf() * 0.6])
	for x in SONS: # carregados já (carregar no meio da animação travava)
		if not _som.has(x[1]):
			_som[x[1]] = load("res://sons/%s.ogg" % x[1])
	for i in 4:
		var p := AudioStreamPlayer.new()
		add_child(p)
		_vozes.append(p)
	_atualiza()

# toque pula a animação (quem já viu não precisa esperar)
func pular() -> void:
	if t < FIM:
		t = FIM
		_som_i = SONS.size()
	_comecar()

func _avisar() -> void:
	if not _avisou:
		_avisou = true
		na_tela.emit()

func _comecar() -> void:
	_avisar()
	if not _comecou:
		_comecou = true
		comecou.emit()

func _medir() -> void:
	var agora := Time.get_ticks_usec()
	if _ult_us > 0:
		var q := int((agora - _ult_us) / 1000.0)
		medida.ab_quadros += 1
		if q > 33:
			medida.ab_33 += 1
		medida.ab_pior = maxi(medida.ab_pior, q)
	_ult_us = agora

func _process(dt: float) -> void:
	if not is_visible_in_tree():
		_ult_us = 0
		return
	if not _avisou:
		_vistos += 1
		if _vistos > QUADROS_ANTES: # o 1º quadro traz o tempo todo da montagem: não conta como espera
			_esperou += dt
		if _vistos < QUADROS_ANTES or (_esperou < ESPERA_MAX and esperar.is_valid() and esperar.call()):
			_atualiza()
			return
		_avisar()
		_esperou = 0.0
	if not _comecou:
		_esperou += dt
		_lisos = _lisos + 1 if dt < QUADRO_LISO else 0
		if _lisos >= ESTAVEL or _esperou >= LISO_MAX:
			_comecar()
		else:
			_atualiza()
			return
	if acabou:
		if t < 9999.0:
			t += dt # a chama e as brasas seguem vivas
		_atualiza()
		return
	_medir()
	t += minf(dt, 0.05) # quadro travado (abrindo o app) não pula a batida
	while _som_i < SONS.size() and t >= SONS[_som_i][0]:
		_tocar(SONS[_som_i][1], SONS[_som_i][2])
		_som_i += 1
	if t >= FIM + IDA:
		acabou = true
		terminou.emit()
	_atualiza()

func _tocar(nome: String, vol: float) -> void:
	var s = _som.get(nome)
	if s == null:
		return
	for p in _vozes:
		if not p.playing:
			p.stream = s
			p.volume_db = vol + volume_db
			p.play()
			return

func _atualiza() -> void:
	var tam := size if size.x > 0 else get_viewport_rect().size
	var esc := minf(tam.x / REF.x, tam.y / REF.y)
	var base := (tam - REF * esc) * 0.5
	# tremor na batida
	var tremor := Vector2.ZERO
	var k := t - BATIDA
	if k > 0.0 and k < 0.4:
		var a := (1.0 - k / 0.4) * 10.0
		tremor = Vector2(sin(k * 90.0), cos(k * 70.0)) * a
	# ida para a esquerda (abre lugar para o painel de login à direita)
	var ida := _ease_io((t - FIM) / IDA)
	var s := lerpf(1.0, 0.74, ida)
	var desl := Vector2(lerpf(0.0, -260.0, ida), lerpf(0.0, 10.0, ida))
	# ponto da tela = base + esc * (C + desl + s * (p - C) + tremor)
	_palco.scale = Vector2.ONE * esc * s
	_palco.position = base + esc * (C + desl + tremor - C * s)
	var mat := _brilho.material as ShaderMaterial
	var pf := (t - 4.4) / 0.9
	mat.set_shader_parameter("faixa", lerpf(-150.0, 1000.0, pf) if pf >= 0.0 and pf <= 1.0 else -9999.0)
	mat.set_shader_parameter("clarao", (1.0 - k / 0.35) * 0.7 if k > 0.0 and k < 0.35 else 0.0)
	_luz1.queue_redraw()
	_letras.queue_redraw()
	_luz2.queue_redraw()

# ---------- camadas ----------
func _desenha_luz1() -> void:
	var c := _luz1
	_brasas_fundo(c, clampf((t - 1.0) / 1.5, 0.0, 1.0))
	# brasa caindo
	if t < 1.0:
		var p := _ease_io(t / 1.0)
		for i in 10:
			var q := maxf(0.0, p - i * 0.012)
			var pos := Vector2(C.x + sin(q * 7.0) * 40.0 * (1.0 - q), lerpf(-30.0, C.y + 70.0, q))
			_brasa(c, pos, 22.0 - i * 1.8, 1.0 - i / 10.0)
	# chama
	var kc := _ease_io((t - 0.95) / 0.7)
	if kc > 0.0:
		_chama(c, kc)
	_faiscas(c, C + Vector2(0, 70), (t - 0.95) / 0.8, 5, 26, 0.7)
	# anel desenhado pelo fogo
	var pr := _ease((t - 1.4) / 1.0)
	var met := clampf((t - 2.4) / 0.5, 0.0, 1.0)
	if pr > 0.0 and met < 1.0:
		var a0 := PI / 2.0
		var a1 := a0 + pr * TAU
		var n := maxi(4, int(64 * pr))
		var f := 1.0 - met
		c.draw_arc(C, RR, a0, a1, n, Color(1.0, 0.35, 0.06, 0.25 * f), RT + 40.0, true)
		c.draw_arc(C, RR, a0, a1, n, Color(1.0, 0.47, 0.1, 0.9 * f), RT, true)
		c.draw_arc(C, RR, a0, a1, n, Color(1.0, 0.94, 0.75, 0.9 * f), RT * 0.35, true)
		if pr < 1.0:
			var cab := C + Vector2(cos(a1), sin(a1)) * RR
			_brasa(c, cab, 80.0, 1.0)
			_faiscas(c, cab, fmod(t * 4.0, 1.0), int(t * 4.0), 8, 0.4)

func _desenha_letras() -> void:
	var c := _letras
	var met := clampf((t - 2.4) / 0.5, 0.0, 1.0)
	if met > 0.0:
		c.draw_texture_rect(_tex.R, CX_R, false, Color(1, 1, 1, met))
	var pa := clampf((t - 2.5) / 0.65, 0.0, 1.0)
	if pa > 0.0:
		var off := (1.0 - pow(pa, 2.2)) * 720.0
		c.draw_texture_rect(_tex.A, Rect2(CX_A.position - Vector2(off, 0), CX_A.size), false)
		c.draw_texture_rect(_tex.E, Rect2(CX_E.position + Vector2(off, 0), CX_E.size), false)
	var n := (t - 3.6) * 14.0
	for l in TITULO:
		var a := clampf(n - l[0], 0.0, 1.0)
		if a > 0.0:
			c.draw_texture_rect(_tex["t%d" % l[0]], Rect2(l[1], l[2] + (1.0 - a) * 14.0, l[3], l[4]), false, Color(1, 1, 1, a))
	if not _comecou: # aquece: cada textura passa uma vez pela placa, embaixo do preto
		for k in _tex:
			c.draw_texture(_tex[k], Vector2.ZERO, Color(1, 1, 1, 0.004))
	# entra do preto (o fundo fica embaixo do palco: cobre com um retângulo bem grande)
	if t < 0.35:
		c.draw_rect(Rect2(-4000, -4000, 9000, 9000), Color(0, 0, 0, 1.0 - t / 0.35))

func _desenha_luz2() -> void:
	var c := _luz2
	var pa := clampf((t - 2.5) / 0.65, 0.0, 1.0)
	if pa > 0.0 and pa < 1.0: # rastro do A e do E
		var off := (1.0 - pow(pa, 2.2)) * 720.0
		for s in range(1, 6):
			var cor := Color(1, 1, 1, 0.12 * (1.0 - pa))
			c.draw_texture_rect(_tex.A, Rect2(CX_A.position - Vector2(off + s * 28.0, 0), CX_A.size), false, cor)
			c.draw_texture_rect(_tex.E, Rect2(CX_E.position + Vector2(off + s * 28.0, 0), CX_E.size), false, cor)
	var k := (t - BATIDA) / 0.9
	if k > 0.0 and k < 1.0: # onda de choque
		c.draw_arc(C, 620.0 * _ease(k), 0.0, TAU, 96, Color(1.0, 0.67, 0.27, 0.7 * (1.0 - k)), 18.0 * (1.0 - k), true)
	_faiscas(c, Vector2(AX + 110.0, C.y), (t - BATIDA) / 1.0, 41, 30, 1.0)
	_faiscas(c, Vector2(EX - 110.0, C.y), (t - BATIDA) / 1.0, 42, 30, 1.0)
	if t > 3.4:
		_brasas_fundo(c, clampf(t - 3.4, 0.0, 1.0) * 0.6)

# ---------- peças ----------
func _brasa(c: CanvasItem, p: Vector2, s: float, a: float) -> void:
	if s <= 0.0 or a <= 0.0:
		return
	c.draw_texture_rect(_tex.brasa, Rect2(p - Vector2(s, s) * 0.5, Vector2(s, s)), false, Color(1, 1, 1, a))

func _brasas_fundo(c: CanvasItem, a: float) -> void:
	if a <= 0.0:
		return
	for e in _amb:
		var y := fposmod(e[1] - t * e[2], REF.y)
		var x: float = e[0] + sin(t * 0.8 + e[4]) * 20.0
		_brasa(c, Vector2(x, y), 14.0 * e[3], a * e[5] * (0.6 + 0.4 * sin(t * 5.0 + e[4])))

func _faiscas(c: CanvasItem, p: Vector2, k: float, semente: int, n: int, forca: float) -> void:
	if k < 0.0 or k > 1.0:
		return
	var r := RandomNumberGenerator.new()
	r.seed = semente
	for i in n:
		var ang := r.randf() * TAU
		var v := (80.0 + r.randf() * 260.0) * forca
		var q := p + Vector2(cos(ang) * v * k, sin(ang) * v * k + 180.0 * k * k)
		_brasa(c, q, (6.0 + r.randf() * 8.0) * (1.0 - k), 1.0 - k)

func _chama(c: CanvasItem, k: float) -> void:
	# brilho em volta
	var g := 214.0 * k
	_brasa(c, BASE_CHAMA - Vector2(0, g * 0.4), g * 2.2, 0.55 * minf(1.0, k))
	var q := int(fposmod(t, 2.0) * 24.0) % 48
	var src := Rect2(Vector2(q % 8, q / 8) * CHAMA_Q, CHAMA_Q)
	# cresce a partir da base: altura k, largura um pouco antes
	var lx := minf(1.0, k * 1.3)
	var ret := CHAMA_RET
	var bx := BASE_CHAMA.x
	var by := ret.position.y + 250.0 # base da chama dentro do quadro
	var dst := Rect2(bx + (ret.position.x - bx) * lx, by + (ret.position.y - by) * k, ret.size.x * lx, ret.size.y * k)
	c.draw_texture_rect_region(_tex.chama, dst, src)

static func _ease(x: float) -> float:
	return 1.0 - pow(1.0 - clampf(x, 0.0, 1.0), 3.0)

static func _ease_io(x: float) -> float:
	x = clampf(x, 0.0, 1.0)
	return 4.0 * x * x * x if x < 0.5 else 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0
