extends CanvasLayer
# Fim da corrida da dungeon (André 2026-12-03, "Dungeons de Aethra"):
# - janela GRANDE do DPS no meio da tela: ranking do 1º ao 4º (rosto, barra de dano, DPS e total; recruta conta) e o
#   tempo da corrida. Fecha só com um toque (André 2026-12-09: "você fecha quando você quer");
# - janelinha do baú do lado esquerdo: só os ÍCONES do que caiu, com a quantidade (regra do André: nada de lista de texto).
#   Aparece quando ele abre o baú da sala do chefe (dungeon.gd _bau, botão Abrir) e também fecha só com um toque.
# O servidor manda 'dg_ranking' e 'dg_bau' (shared/corrida.js); online.gd chama ranking() e bau().
const Idioma = preload("res://idioma.gd")
const Menu = preload("res://menu.gd")
const Progresso = preload("res://progresso.gd")

const RANK_DUR := 1.0e9 # não fecha sozinha
const BAU_DUR := 1.0e9 # não fecha sozinha; conta só depois que a janela do DPS fecha (André 2026-12-09: "não vi baú")
const FUNDO := Color(0.03, 0.05, 0.09, 0.9)
const BORDA := Color(1.0, 0.78, 0.36, 0.9)
const OURO := Color(1.0, 0.82, 0.36)
const MEDALHA := [Color("ffd36a"), Color("d8e2ee"), Color("e0a070"), Color("9fb4cc")]

var m # main.gd
var _tela: Control
var fonte: Font
var _rank: Dictionary = {} # {nome, tempo, l: [{id, nome, bot, dano, dps}]}
var _rank_t := 0.0
var _bau: Array = [] # [{k, n, r}]
var _ouro := 0
var _bau_t := 0.0

func _init(principal) -> void:
	m = principal
	layer = 22 # acima do menu e da janelinha de despojos, abaixo da festa (23)

func _ready() -> void:
	fonte = load("res://fontes/AlegreyaSans-Bold.ttf")
	_tela = Control.new()
	_tela.set_anchors_preset(Control.PRESET_FULL_RECT)
	_tela.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_tela.draw.connect(_desenhar)
	_tela.gui_input.connect(_toque)
	add_child(_tela)
	set_process(false)

func ranking(ev: Dictionary) -> void:
	_rank = ev
	_rank_t = 0.0
	_tela.mouse_filter = Control.MOUSE_FILTER_STOP # a janela grande segura o toque (fecha com ele)
	set_process(true)

func bau(ev: Dictionary) -> void:
	_bau = ev.get("itens", [])
	_ouro = int(ev.get("ouro", 0))
	_bau_t = 0.0
	_tela.mouse_filter = Control.MOUSE_FILTER_STOP # fecha com um toque
	set_process(true)

func _toque(e: InputEvent) -> void:
	if not ((e is InputEventMouseButton and e.pressed) or (e is InputEventScreenTouch and e.pressed)):
		return
	if not _rank.is_empty():
		if _rank_t >= 0.6:
			_rank = {}
	elif (not _bau.is_empty() or _ouro > 0) and _bau_t >= 0.6:
		_bau = []
		_ouro = 0
	if _rank.is_empty() and _bau.is_empty() and _ouro == 0:
		_tela.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_tela.queue_redraw()

func _process(dt: float) -> void:
	if not _rank.is_empty():
		_rank_t += dt
		if _rank_t >= RANK_DUR:
			_rank = {}
			_tela.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if (not _bau.is_empty() or _ouro > 0) and _rank.is_empty():
		_bau_t += dt
		if _bau_t >= BAU_DUR:
			_bau = []
			_ouro = 0
	if _rank.is_empty() and _bau.is_empty() and _ouro == 0:
		set_process(false)
	_tela.queue_redraw()

func _texto(p: Vector2, s: String, tam: int, cor: Color, larg := -1.0, alinha := HORIZONTAL_ALIGNMENT_LEFT) -> void:
	_tela.draw_string_outline(fonte, p, s, alinha, larg, tam, 4, Color(0, 0, 0, 0.85 * cor.a))
	_tela.draw_string(fonte, p, s, alinha, larg, tam, cor)

func _tempo(s: int) -> String:
	return "%d:%02d" % [s / 60, s % 60]

func _desenhar() -> void:
	var tela := _tela.size
	if not _rank.is_empty():
		_desenhar_rank(tela)
	if not _bau.is_empty() or _ouro > 0:
		_desenhar_bau(tela)

func _desenhar_rank(tela: Vector2) -> void:
	var a := smoothstep(0.0, 0.3, _rank_t) * (1.0 - smoothstep(RANK_DUR - 0.4, RANK_DUR, _rank_t))
	var l: Array = _rank.get("l", [])
	var larg := minf(tela.x - 40.0, 720.0)
	var linha := 74.0
	var alt := 110.0 + linha * l.size() + 34.0
	var x := (tela.x - larg) * 0.5
	var y := maxf(20.0, (tela.y - alt) * 0.5) + (1.0 - smoothstep(0.0, 0.3, _rank_t)) * 30.0
	_tela.draw_rect(Rect2(Vector2.ZERO, tela), Color(0, 0, 0, 0.35 * a))
	var caixa := Rect2(x, y, larg, alt)
	_tela.draw_rect(caixa, Color(FUNDO.r, FUNDO.g, FUNDO.b, FUNDO.a * a))
	_tela.draw_rect(caixa, Color(BORDA.r, BORDA.g, BORDA.b, BORDA.a * a), false, 3.0)
	_texto(Vector2(x, y + 44.0), Idioma.frase("VITÓRIA"), 34, Color(OURO.r, OURO.g, OURO.b, a), larg, HORIZONTAL_ALIGNMENT_CENTER)
	_texto(Vector2(x, y + 74.0), "%s  ·  %s %s" % [str(_rank.get("nome", "")), Idioma.frase("Tempo"), _tempo(int(_rank.get("tempo", 0)))], 20, Color(0.8, 0.9, 1.0, a), larg, HORIZONTAL_ALIGNMENT_CENTER)
	var topo := 1.0
	for q in l:
		topo = maxf(topo, float(q.get("dano", 0)))
	var eu: String = m.online.meu_id if m.online else ""
	for i in l.size():
		var q: Dictionary = l[i]
		var ly := y + 96.0 + linha * i
		var cor_m: Color = MEDALHA[mini(i, 3)]
		if str(q.get("id", "")) == eu:
			_tela.draw_rect(Rect2(x + 8.0, ly, larg - 16.0, linha - 6.0), Color(1.0, 0.85, 0.4, 0.10 * a))
		_texto(Vector2(x + 16.0, ly + 44.0), "%dº" % (i + 1), 28, Color(cor_m.r, cor_m.g, cor_m.b, a))
		# rosto: o meu é a foto do painel; dos outros, o medalhão com a inicial na cor da posição
		var rc := Vector2(x + 96.0, ly + linha * 0.5 - 3.0)
		var foto: Texture2D = m.hud.retrato if str(q.get("id", "")) == eu and m.hud.get("retrato") != null else null
		_tela.draw_circle(rc, 27.0, Color(cor_m.r, cor_m.g, cor_m.b, a))
		if foto:
			_tela.draw_texture_rect(foto, Rect2(rc - Vector2(24, 24), Vector2(48, 48)), false, Color(1, 1, 1, a))
		else:
			_tela.draw_circle(rc, 24.0, Color(0.12, 0.16, 0.24, a))
			_texto(Vector2(rc.x - 24.0, rc.y + 10.0), str(q.get("nome", "?")).substr(0, 1).to_upper(), 28, Color(cor_m.r, cor_m.g, cor_m.b, a), 48.0, HORIZONTAL_ALIGNMENT_CENTER)
		var nx := x + 136.0
		var lb := larg - 136.0 - 150.0
		_texto(Vector2(nx, ly + 26.0), str(q.get("nome", "?")), 21, Color(1, 1, 1, a), lb)
		# barra do dano (proporcional ao 1º)
		var k := float(q.get("dano", 0)) / topo
		var barra := Rect2(nx, ly + 36.0, lb, 16.0)
		_tela.draw_rect(barra, Color(0.1, 0.12, 0.18, 0.9 * a))
		_tela.draw_rect(Rect2(barra.position, Vector2(barra.size.x * k, barra.size.y)), Color(cor_m.r * 0.9, cor_m.g * 0.55, cor_m.b * 0.3, a).lightened(0.2))
		_tela.draw_rect(barra, Color(1, 1, 1, 0.25 * a), false, 1.0)
		_texto(Vector2(x + larg - 145.0, ly + 30.0), "%s DPS" % Progresso.num(float(q.get("dps", 0)), 0), 22, Color(OURO.r, OURO.g, OURO.b, a), 130.0, HORIZONTAL_ALIGNMENT_RIGHT)
		_texto(Vector2(x + larg - 145.0, ly + 54.0), Progresso.num(float(q.get("dano", 0)), 0), 18, Color(0.8, 0.88, 1.0, a), 130.0, HORIZONTAL_ALIGNMENT_RIGHT)
	_texto(Vector2(x, y + alt - 12.0), Idioma.frase("Toque para fechar"), 16, Color(0.7, 0.8, 0.95, 0.8 * a), larg, HORIZONTAL_ALIGNMENT_CENTER)

# o baú: ícones em grade, quantidade no canto; ouro como o primeiro ícone
func _desenhar_bau(tela: Vector2) -> void:
	var a := smoothstep(0.0, 0.3, _bau_t) * (1.0 - smoothstep(BAU_DUR - 0.6, BAU_DUR, _bau_t))
	var itens: Array = []
	if _ouro > 0:
		itens.append({"k": "ouro", "n": _ouro, "r": -1})
	itens.append_array(_bau)
	var ico := 52.0
	var esp := 8.0
	var cols := mini(4, itens.size())
	var linhas := int(ceil(itens.size() / 4.0))
	var larg := cols * (ico + esp) + esp + 4.0
	var alt := 40.0 + linhas * (ico + esp) + esp
	var x := 10.0 - (1.0 - smoothstep(0.0, 0.3, _bau_t)) * 40.0
	var y := tela.y * 0.25
	var caixa := Rect2(x, y, maxf(larg, 150.0), alt)
	_tela.draw_rect(caixa, Color(FUNDO.r, FUNDO.g, FUNDO.b, FUNDO.a * a))
	_tela.draw_rect(caixa, Color(BORDA.r, BORDA.g, BORDA.b, BORDA.a * a), false, 2.0)
	var tb: Texture2D = Menu.icone_tex("it_passe_caverna")
	if tb:
		_tela.draw_texture_rect(tb, Rect2(x + 8.0, y + 6.0, 26.0, 26.0), false, Color(1, 1, 1, a))
	_texto(Vector2(x + 40.0, y + 27.0), Idioma.frase("Baú"), 20, Color(OURO.r, OURO.g, OURO.b, a))
	for i in itens.size():
		var it: Dictionary = itens[i]
		var cx := x + esp + 2.0 + (i % 4) * (ico + esp)
		var cy := y + 38.0 + (i / 4) * (ico + esp)
		var r := int(it.get("r", -1))
		var cor := Color(0.3, 0.36, 0.48)
		if str(it.k) == "ouro":
			cor = OURO
		elif r >= 0 and m.P.dados.raridades.size() > r:
			cor = Color(m.P.dados.raridades[r].cor)
		var q := Rect2(cx, cy, ico, ico)
		_tela.draw_rect(q, Color(cor.r * 0.25, cor.g * 0.25, cor.b * 0.25, 0.9 * a))
		_tela.draw_rect(q, Color(cor.r, cor.g, cor.b, a), false, 2.0 if not it.get("rel", 0) else 3.0)
		var tex: Texture2D = Menu.icone_tex("it_ouro" if str(it.k) == "ouro" else Progresso.icone_item({"k": str(it.k), "r": r}))
		if tex:
			_tela.draw_texture_rect(tex, q.grow(-4.0), false, Color(1, 1, 1, a))
		var n := int(it.get("n", 1))
		if n > 1:
			_texto(Vector2(cx, cy + ico - 4.0), Progresso.num(float(n), 0), 15, Color(1, 1, 1, a), ico - 4.0, HORIZONTAL_ALIGNMENT_RIGHT)
