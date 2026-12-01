extends CanvasLayer
# Despojos do boss em coluna (André 2026-11-30: "os drops do boss passam da janelinha em uma linha só, teria que ser
# em coluna"): janelinha na lateral esquerda da tela com um item por linha (ícone + nome na cor da raridade + quantidade) e o
# ouro no topo. Sai sozinha e nunca rouba toque. O resumo "Sistema: você pegou ..." vai também para o chat (main.gd).
const Idioma = preload("res://idioma.gd")
const Menu = preload("res://menu.gd")
const Progresso = preload("res://progresso.gd")

const MAX_LINHAS := 9 # passou disso: a última linha diz quantos ficaram de fora (o chat tem todos)
const LARGURA := 300.0
const LINHA := 34.0
const ICONE := 28.0
const CAB := 30.0
const OURO := Color(1.0, 0.82, 0.36)
const FUNDO := Color(0.03, 0.05, 0.09, 0.82)
const BORDA := Color(0.36, 0.78, 1.0, 0.85)

var m # main.gd
var _tela: Control
var fonte: Font
var _linhas: Array = [] # {nome, n, cor, k, r, ouro}
var _extra := 0
var _t := 0.0
var _dur := 0.0

func _init(principal) -> void:
	m = principal
	layer = 21 # acima do menu (20): aparece até com o menu aberto, abaixo da festa (23)

func _ready() -> void:
	fonte = load("res://fontes/AlegreyaSans-Bold.ttf")
	_tela = Control.new()
	_tela.set_anchors_preset(Control.PRESET_FULL_RECT)
	_tela.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_tela.draw.connect(_desenhar)
	add_child(_tela)
	set_process(false)

# junta o que é igual (3 poções saem como "Poção x3") e mostra a janelinha
func mostrar(ouro: int, itens: Array) -> void:
	var juntos: Array = []
	for it in itens:
		var k := str(it.get("k", ""))
		var r := int(it.get("r", -1))
		var nome := str(it.get("nome", "?"))
		var n := int(it.get("n", 1))
		var achou := false
		for j in juntos:
			if j.nome == nome and j.r == r:
				j.n += n
				achou = true
				break
		if not achou:
			var cor := Color("e8f0ff")
			if r >= 0 and m.P.dados.raridades.size() > r:
				cor = Color(m.P.dados.raridades[r].cor)
			juntos.append({"nome": nome, "n": n, "cor": cor, "k": k, "r": r, "ouro": false})
	_linhas.clear()
	if ouro > 0:
		_linhas.append({"nome": "Ouro", "n": ouro, "cor": OURO, "k": "ouro", "r": -1, "ouro": true})
	var vagas := MAX_LINHAS - _linhas.size()
	_extra = 0
	for j in juntos:
		if _linhas.size() >= MAX_LINHAS - (1 if juntos.size() > vagas else 0):
			_extra += 1
		else:
			_linhas.append(j)
	_t = 0.0
	_dur = 5.5 + 0.35 * _linhas.size()
	set_process(true)
	_tela.queue_redraw()

# o mesmo resumo em uma frase, para a linha do chat
func resumo(ouro: int, itens: Array) -> String:
	var partes: Array = []
	if ouro > 0:
		partes.append("%d ouro" % ouro)
	var vistos := {}
	for it in itens:
		var nome := str(it.get("nome", "?"))
		vistos[nome] = int(vistos.get(nome, 0)) + int(it.get("n", 1))
	for nome in vistos:
		partes.append(nome if vistos[nome] <= 1 else "%s x%d" % [nome, vistos[nome]])
	return Idioma.frase("Você pegou: ") + ", ".join(partes)

func _process(dt: float) -> void:
	_t += dt
	if _t >= _dur:
		_linhas.clear()
		set_process(false)
	_tela.queue_redraw()

func _desenhar() -> void:
	if _linhas.is_empty():
		return
	var tela := _tela.size
	var linhas := _linhas.size() + (1 if _extra > 0 else 0)
	var alt := CAB + LINHA * linhas + 8.0
	var entra := smoothstep(0.0, 0.25, _t) # desliza da borda
	var sai := 1.0 - smoothstep(_dur - 0.6, _dur, _t)
	var a := entra * sai
	var x := 10.0 - (1.0 - entra) * 40.0 # lado esquerdo, embaixo do quadro do herói: a direita é dos botões de golpe
	var y := tela.y * 0.27
	var caixa := Rect2(x, y, LARGURA, alt)
	_tela.draw_rect(caixa, Color(FUNDO.r, FUNDO.g, FUNDO.b, FUNDO.a * a))
	_tela.draw_rect(caixa, Color(BORDA.r, BORDA.g, BORDA.b, BORDA.a * a), false, 2.0)
	_tela.draw_string(fonte, Vector2(x + 12.0, y + 21.0), Idioma.frase("Despojos"), HORIZONTAL_ALIGNMENT_LEFT, -1, 19, Color(0.6, 0.9, 1.0, a))
	_tela.draw_line(Vector2(x + 8.0, y + CAB - 2.0), Vector2(x + LARGURA - 8.0, y + CAB - 2.0), Color(BORDA.r, BORDA.g, BORDA.b, 0.4 * a), 1.0)
	for i in _linhas.size():
		var l: Dictionary = _linhas[i]
		var ly := y + CAB + LINHA * i
		var tex: Texture2D = Menu.icone_tex(Progresso.icone_item({"k": l.k, "r": l.r})) if str(l.k) != "" else null
		if tex:
			_tela.draw_texture_rect(tex, Rect2(x + 10.0, ly + (LINHA - ICONE) * 0.5, ICONE, ICONE), false, Color(1, 1, 1, a))
		else:
			_tela.draw_circle(Vector2(x + 10.0 + ICONE * 0.5, ly + LINHA * 0.5), 6.0, Color(l.cor.r, l.cor.g, l.cor.b, a))
		var cor: Color = l.cor
		cor.a = a
		var qtd := "x%d" % int(l.n) if int(l.n) > 1 or l.ouro else ""
		var larg_q := fonte.get_string_size(qtd, HORIZONTAL_ALIGNMENT_LEFT, -1, 19).x
		var nome: String = l.nome
		var max_nome := LARGURA - 52.0 - larg_q - 10.0
		_tela.draw_string_outline(fonte, Vector2(x + 46.0, ly + LINHA * 0.5 + 6.5), nome, HORIZONTAL_ALIGNMENT_LEFT, max_nome, 18, 4, Color(0, 0, 0, 0.8 * a))
		_tela.draw_string(fonte, Vector2(x + 46.0, ly + LINHA * 0.5 + 6.5), nome, HORIZONTAL_ALIGNMENT_LEFT, max_nome, 18, cor)
		if qtd != "":
			_tela.draw_string(fonte, Vector2(x + LARGURA - 10.0 - larg_q, ly + LINHA * 0.5 + 6.5), qtd, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, Color(1, 1, 1, a))
	if _extra > 0:
		var ey := y + CAB + LINHA * _linhas.size()
		_tela.draw_string(fonte, Vector2(x + 46.0, ey + LINHA * 0.5 + 6.0), Idioma.frase("+%d no chat") % _extra, HORIZONTAL_ALIGNMENT_LEFT, -1, 17, Color(0.7, 0.85, 1.0, a))
