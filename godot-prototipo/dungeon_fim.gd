extends CanvasLayer
# Fim da corrida da dungeon (André 2026-12-03, "Dungeons de Aethra"):
# - janela GRANDE do DPS no meio da tela: ranking do 1º ao 4º (rosto, barra de dano, DPS e total; recruta conta) e o
#   tempo da corrida. Fecha só com um toque (André 2026-12-09: "você fecha quando você quer");
# - janela do baú no meio da tela (era uma janelinha do lado esquerdo até 2026-12-14): só os ÍCONES do que caiu, com a
#   quantidade (regra do André: nada de lista de texto).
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

# contagem de saída (André 2026-12-14: "depois de abrir o baú... 10, 15, 20 segundos parado lá na dungeon, você é expulso
# automaticamente"): o servidor manda dg_sair ao abrir o baú; aqui só mostra quanto falta, em cima no meio da tela.
# Quem tira da dungeon é o servidor (shared/corrida.js dgSairEm). saida(0) apaga (o selo fechou: já saiu).
var _saida_ate := 0
var _saida_l: Label
func saida(seg: float) -> void:
	_saida_ate = Time.get_ticks_msec() + int(seg * 1000.0) if seg > 0.0 else 0
	if _saida_l == null:
		_saida_l = Label.new()
		_saida_l.set_anchors_preset(Control.PRESET_CENTER_TOP)
		_saida_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_saida_l.grow_horizontal = Control.GROW_DIRECTION_BOTH
		_saida_l.offset_top = 56
		_saida_l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_saida_l.add_theme_font_override("font", fonte)
		_saida_l.add_theme_font_size_override("font_size", 26)
		_saida_l.add_theme_color_override("font_color", OURO)
		_saida_l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.9))
		_saida_l.add_theme_constant_override("outline_size", 8)
		add_child(_saida_l)
	_saida_l.visible = _saida_ate > 0
	if _saida_ate > 0:
		set_process(true)

# CONTADOR DE MONSTROS (André 2026-12-14: "senão a gente passa direto correndo e mata o boss só... uma contagem de
# mobs"): em cima no meio, "Monstros m / t" e uma barra com a marca de quanto precisa para o chefe nascer (o servidor
# decide: shared/corrida.js chefeLiberado; aqui só mostra). Verde quando já pode. Some depois do chefe e fora da dungeon.
var _conta: Control
var _conta_l: Label
var _conta_barra: ColorRect
var _conta_cheia: ColorRect
var _conta_marca: ColorRect
const CONTA_LARG := 300.0
func conta(ev: Dictionary) -> void:
	var tot := int(ev.get("tot", 0))
	var mostra := tot > 0 and int(ev.get("fim", 0)) == 0
	if _conta == null:
		if not mostra:
			return
		_conta = Control.new()
		_conta.set_anchors_preset(Control.PRESET_CENTER_TOP)
		_conta.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_conta.offset_top = 52
		add_child(_conta)
		_conta_l = Label.new()
		_conta_l.position = Vector2(-CONTA_LARG * 0.5, 0)
		_conta_l.size = Vector2(CONTA_LARG, 30)
		_conta_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_conta_l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_conta_l.add_theme_font_override("font", fonte)
		_conta_l.add_theme_font_size_override("font_size", 22)
		_conta_l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.9))
		_conta_l.add_theme_constant_override("outline_size", 7)
		_conta.add_child(_conta_l)
		_conta_barra = ColorRect.new() # fundo da barra (com a borda escura por trás)
		_conta_barra.color = Color(0.05, 0.05, 0.07, 0.8)
		_conta_barra.position = Vector2(-CONTA_LARG * 0.5, 32)
		_conta_barra.size = Vector2(CONTA_LARG, 9)
		_conta_barra.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_conta.add_child(_conta_barra)
		_conta_cheia = ColorRect.new()
		_conta_cheia.position = Vector2(1, 1)
		_conta_cheia.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_conta_barra.add_child(_conta_cheia)
		_conta_marca = ColorRect.new() # onde o chefe nasce
		_conta_marca.color = Color(1, 1, 1, 0.95)
		_conta_marca.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_conta_barra.add_child(_conta_marca)
	_conta.visible = mostra
	if not mostra:
		return
	var mortos := int(ev.get("m", 0))
	var precisa := int(ev.get("min", tot))
	var ok := mortos >= precisa
	var cor := Color(0.55, 0.9, 0.5) if ok else OURO
	_conta_l.text = Idioma.frase("Monstros {1} / {2}").replace("{1}", str(mortos)).replace("{2}", str(tot)) + "   ·   " \
		+ (Idioma.frase("Chefe liberado") if ok else Idioma.frase("Chefe com {1}").replace("{1}", str(precisa)))
	_conta_l.add_theme_color_override("font_color", cor)
	var dentro := CONTA_LARG - 2.0
	_conta_cheia.size = Vector2(dentro * clampf(float(mortos) / maxf(1.0, float(tot)), 0.0, 1.0), 7)
	_conta_cheia.color = cor
	_conta_marca.position = Vector2(1.0 + dentro * clampf(float(precisa) / maxf(1.0, float(tot)), 0.0, 1.0) - 1.0, -3)
	_conta_marca.size = Vector2(2, 15)

func _saida_passo() -> bool:
	if _saida_ate <= 0 or _saida_l == null:
		return false
	var falta := ceili((_saida_ate - Time.get_ticks_msec()) / 1000.0)
	if falta <= 0:
		_saida_l.text = Idioma.frase("Saindo da dungeon...")
		return true
	_saida_l.text = Idioma.frase("Saindo da dungeon em {1} s").replace("{1}", str(falta))
	var pulso := 1.0 if falta > 5 else 0.75 + 0.25 * sin(Time.get_ticks_msec() * 0.012)
	_saida_l.modulate = Color(1, 1, 1, pulso)
	return true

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
		if _bau_t == 0.0 and m.sons: # o baú aparece agora: som de festa (e de moedas, se veio ouro)
			m.sons.tocar("festa_libera", -6.0)
			if _ouro > 0:
				m.sons.tocar("moedas", -10.0)
		_bau_t += dt
		if _bau_t >= BAU_DUR:
			_bau = []
			_ouro = 0
	var contando := _saida_passo()
	if _rank.is_empty() and _bau.is_empty() and _ouro == 0 and not contando:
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
	if (not _bau.is_empty() or _ouro > 0) and _rank.is_empty():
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

# o baú (André 2026-12-14: "a janelinha que aparece é muito simplória, não chama atenção... chamando mais atenção dos
# drops que a gente pegou"): janela GRANDE no meio da tela, com brilho dourado pulsando, título, os ícones grandes
# pulando um a um com o brilho da raridade atrás (raios girando no Épico ou melhor), faíscas e o som de festa.
# Continua só com ÍCONES e a quantidade no canto (regra do André); embaixo, a melhor raridade que veio.
const BAU_ICO := 74.0
const BAU_COLS := 5
const BAU_PULO := 0.12 # intervalo entre um ícone e o próximo aparecer
func _desenhar_bau(tela: Vector2) -> void:
	var t := _bau_t
	var a := smoothstep(0.0, 0.3, t) * (1.0 - smoothstep(BAU_DUR - 0.6, BAU_DUR, t))
	var itens: Array = []
	if _ouro > 0:
		itens.append({"k": "ouro", "n": _ouro, "r": -1})
	itens.append_array(_bau)
	var melhor := -1
	for it in _bau:
		melhor = maxi(melhor, int(it.get("r", -1)))
	var esp := 14.0
	var cols := mini(BAU_COLS, itens.size())
	var linhas := int(ceil(itens.size() / float(BAU_COLS)))
	var larg := minf(tela.x - 40.0, maxf(cols * (BAU_ICO + esp) + esp + 40.0, 460.0))
	var alt := 128.0 + linhas * (BAU_ICO + esp) + (44.0 if melhor >= 0 else 10.0) + 34.0
	var x := (tela.x - larg) * 0.5
	var y := maxf(16.0, (tela.y - alt) * 0.5) + (1.0 - smoothstep(0.0, 0.35, t)) * 40.0
	var pulso := 0.5 + 0.5 * sin(t * 3.2)
	_tela.draw_rect(Rect2(Vector2.ZERO, tela), Color(0, 0, 0, 0.45 * a))
	var caixa := Rect2(x, y, larg, alt)
	# brilho dourado em volta da janela (camadas cada vez mais largas e fracas)
	for g in 12:
		var cresce := 3.0 + g * 3.5 + pulso * 4.0
		_tela.draw_rect(caixa.grow(cresce), Color(1.0, 0.72, 0.25, (0.065 - g * 0.005) * a))
	_tela.draw_rect(caixa, Color(0.06, 0.045, 0.03, 0.96 * a))
	_tela.draw_rect(Rect2(x, y, larg, 96.0), Color(0.35, 0.22, 0.06, 0.55 * a)) # faixa do título mais quente
	_tela.draw_rect(caixa, Color(BORDA.r, BORDA.g, BORDA.b, a), false, 3.0)
	_tela.draw_rect(caixa.grow(-6.0), Color(BORDA.r, BORDA.g, BORDA.b, 0.35 * a), false, 1.0)
	# cabeça: ícone do baú grande dos dois lados do título
	var tb: Texture2D = Menu.icone_tex("it_passe_caverna")
	var pulo_ic := sin(t * 4.0) * 3.0
	if tb:
		_tela.draw_texture_rect(tb, Rect2(x + 20.0, y + 16.0 + pulo_ic, 60.0, 60.0), false, Color(1, 1, 1, a))
		_tela.draw_texture_rect(tb, Rect2(x + larg - 80.0, y + 16.0 - pulo_ic, 60.0, 60.0), false, Color(1, 1, 1, a))
	var ouro_t := OURO.lerp(Color(1, 0.95, 0.75), pulso * 0.5)
	_texto(Vector2(x, y + 52.0), Idioma.frase("BAÚ DO CHEFE"), 36, Color(ouro_t.r, ouro_t.g, ouro_t.b, a), larg, HORIZONTAL_ALIGNMENT_CENTER)
	_texto(Vector2(x, y + 80.0), Idioma.frase("Tudo já está na sua mochila"), 17, Color(0.85, 0.9, 1.0, 0.9 * a), larg, HORIZONTAL_ALIGNMENT_CENTER)
	# os ícones: cada um pula com atraso, brilho da raridade atrás
	var gx0 := x + (larg - (cols * (BAU_ICO + esp) - esp)) * 0.5
	for i in itens.size():
		var it: Dictionary = itens[i]
		var ti := t - 0.35 - i * BAU_PULO
		if ti <= 0.0:
			continue
		var linha_i := i / BAU_COLS
		var na_linha := mini(BAU_COLS, itens.size() - linha_i * BAU_COLS)
		var lx0 := x + (larg - (na_linha * (BAU_ICO + esp) - esp)) * 0.5 if na_linha < cols else gx0
		var c := Vector2(lx0 + (i % BAU_COLS) * (BAU_ICO + esp) + BAU_ICO * 0.5, y + 112.0 + linha_i * (BAU_ICO + esp) + BAU_ICO * 0.5)
		# pulo com passada do tamanho (1.25 -> 1)
		var e := clampf(ti / 0.25, 0.0, 1.0)
		var esc := e * (1.0 + 0.25 * sin(e * PI))
		var ai := a * clampf(ti / 0.12, 0.0, 1.0)
		var r := int(it.get("r", -1))
		var cor := Color(0.55, 0.6, 0.7)
		if str(it.k) == "ouro":
			cor = OURO
		elif r >= 0 and m.P.dados.raridades.size() > r:
			cor = Color(m.P.dados.raridades[r].cor)
		var forte := 1.0 if r >= 2 or str(it.k) == "ouro" else (0.7 if r == 1 else 0.45)
		# raios girando atrás do Épico ou melhor
		if r >= 2:
			for k in 8:
				var ang := t * 0.9 + k * TAU / 8.0
				var d1 := Vector2(cos(ang), sin(ang))
				var d2 := Vector2(cos(ang + 0.16), sin(ang + 0.16))
				var raio := BAU_ICO * (0.7 + 0.08 * pulso) # não passa por cima do vizinho
				_tela.draw_colored_polygon(PackedVector2Array([c, c + d1 * raio, c + d2 * raio]), Color(cor.r, cor.g, cor.b, 0.28 * ai))
		for g in 4: # brilho redondo
			_tela.draw_circle(c, BAU_ICO * (0.42 + g * 0.09) * esc, Color(cor.r, cor.g, cor.b, (0.16 - g * 0.035) * forte * ai * (0.75 + 0.25 * pulso)))
		var lado := BAU_ICO * esc
		var q := Rect2(c - Vector2(lado, lado) * 0.5, Vector2(lado, lado))
		_tela.draw_rect(q, Color(cor.r * 0.22, cor.g * 0.22, cor.b * 0.22, 0.95 * ai))
		_tela.draw_rect(q, Color(cor.r, cor.g, cor.b, ai), false, 3.0 if (r >= 2 or it.get("rel", 0)) else 2.0)
		var tex: Texture2D = Menu.icone_tex("it_ouro" if str(it.k) == "ouro" else Progresso.icone_item({"k": str(it.k), "r": r}))
		if tex:
			_tela.draw_texture_rect(tex, q.grow(-5.0 * esc), false, Color(1, 1, 1, ai))
		var n := int(it.get("n", 1))
		if n > 1:
			_texto(Vector2(q.position.x, q.end.y - 5.0), Progresso.num(float(n), 0), 18, Color(1, 1, 1, ai), lado - 5.0, HORIZONTAL_ALIGNMENT_RIGHT)
		# faísca no instante em que o ícone chega
		if ti < 0.45:
			var f := ti / 0.45
			for k in 6:
				var ang := k * TAU / 6.0 + i
				_tela.draw_circle(c + Vector2(cos(ang), sin(ang)) * BAU_ICO * (0.4 + f * 0.6), 3.0 * (1.0 - f), Color(1, 0.95, 0.7, (1.0 - f) * ai))
	# a melhor raridade que veio, na cor dela
	if melhor >= 0 and m.P.dados.raridades.size() > melhor:
		var rm: Dictionary = m.P.dados.raridades[melhor]
		var cm := Color(rm.cor)
		var am := a * clampf((t - 0.35 - itens.size() * BAU_PULO) / 0.3, 0.0, 1.0)
		_texto(Vector2(x, y + alt - 48.0), "%s: %s" % [Idioma.frase("Melhor drop"), Idioma.frase(str(rm.nome))], 22, Color(cm.r, cm.g, cm.b, am), larg, HORIZONTAL_ALIGNMENT_CENTER)
	# faíscas subindo pela janela
	for k in 14:
		var fase := fposmod(t * 0.35 + k * 0.137, 1.0)
		var px := x + fposmod(k * 97.31, larg)
		var py := y + alt - fase * (alt + 30.0)
		_tela.draw_circle(Vector2(px, py), 2.2, Color(1.0, 0.85, 0.45, sin(fase * PI) * 0.8 * a))
	_texto(Vector2(x, y + alt - 12.0), Idioma.frase("Toque para fechar"), 16, Color(0.75, 0.82, 0.95, 0.8 * a), larg, HORIZONTAL_ALIGNMENT_CENTER)
