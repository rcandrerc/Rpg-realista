extends CanvasLayer
const Idioma = preload("res://idioma.gd") # inglês (idioma.gd): texto montado também sai traduzido
# Janelinha do reforço de equipamento (igual ao Quimera, André 2026-11-07; regras em REFORCO de shared/dados.js).
# Sem o atributo a peça reforçada não equipa e, vestida, não dá bônus (progresso reforco_ok, igual ao Quimera).
# Na mochila: toque na peça e em "Reforçar 1 vez" ou "Até o máximo" (André 2026-11-09: era "Até cancelar"). A janela mostra a peça, "+e → +e+1 · chance X%",
# uma barrinha dourada que enche em 1,6 s ("Reforçando…") e depois SUCESSO! (verde) ou FALHOU… (vermelho, com "Voltou pra +N"
# ou "Continua +N"). Toque para continuar (ou fecha sozinha em 1,8 s). No automático tenta de novo até chegar no máximo,
# acabar o ouro ou tocar em Cancelar ("Vai parar depois deste"); embaixo fica a fila de +N que deram certo e errado.
# André 2026-11-17: um botão "Reforçar" só abre esta janela; nela, "1 vez" à esquerda, "Até o máximo" à direita e
# "Cancelar" embaixo. A janela fica aberta entre as tentativas, com a barrinha e a fila de acertos e falhas.
# Online quem cobra e sorteia é o servidor (item: { acao: 'reforcar' }, resposta no evento 'reforco'); sem internet, aqui.

const Menu = preload("res://menu.gd")
const VERDE := Color("8dff7a")
const VERMELHO := Color("ff7a5a")

var m # main.gd
var veu: ColorRect
var caixa: PanelContainer
var estilo: StyleBoxFlat
var icone: TextureRect
var nome_ui: Label
var info_ui: Label
var auto_ui: Label
var barra_fundo: Panel
var barra: ColorRect
var resultado_ui: Label
var resultado2_ui: Label
var toque_ui: Label
var cancelar_ui: Button
var fila_ui: HFlowContainer
var botoes_ui: HBoxContainer
var uma_ui: Button
var max_ui: Button
# Pergaminho de proteção (Loja da Arena, André 2026-11-30): marcado, a falha que faria a peça voltar gasta 1 e a peça fica
var protege_ui: CheckButton
var protege := false

var onde := {} # {"i": lugar da mochila} ou {"lugar": lugar do corpo}
var fase := "" # "" fechada · "barra" enchendo · "resultado" mostrando
var t := 0.0
var resp = null # o que voltou (servidor ou sem internet)
var auto := false
var parar := false
var tentativas := 0
var ouro0 := 0
var e0 := 0
var espera := 0.0 # automático: espera o progresso do servidor chegar antes da próxima

func _init(principal) -> void:
	m = principal
	layer = 22 # acima do menu do personagem (20)

func _ready() -> void:
	veu = ColorRect.new()
	veu.color = Color(0, 0, 0, 0.55)
	veu.set_anchors_preset(Control.PRESET_FULL_RECT)
	veu.mouse_filter = Control.MOUSE_FILTER_STOP
	veu.gui_input.connect(_tocou)
	veu.visible = false
	add_child(veu)
	var centro := CenterContainer.new()
	centro.set_anchors_preset(Control.PRESET_FULL_RECT)
	centro.mouse_filter = Control.MOUSE_FILTER_IGNORE
	veu.add_child(centro)
	caixa = PanelContainer.new()
	estilo = Menu.caixa(Color(0.118, 0.094, 0.07, 0.98), Color(0.925, 0.808, 0.55, 0.45), 1, 16, 0)
	estilo.content_margin_left = 18
	estilo.content_margin_right = 18
	estilo.content_margin_top = 16
	estilo.content_margin_bottom = 16
	caixa.add_theme_stylebox_override("panel", estilo)
	caixa.custom_minimum_size = Vector2(340, 0)
	caixa.mouse_filter = Control.MOUSE_FILTER_STOP # tocar na caixa não fecha; o resultado continua com toque em qualquer lugar
	caixa.gui_input.connect(_tocou_caixa)
	centro.add_child(caixa)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	caixa.add_child(v)
	var cab := HBoxContainer.new()
	cab.add_theme_constant_override("separation", 10)
	cab.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(cab)
	var fi := PanelContainer.new()
	fi.add_theme_stylebox_override("panel", Menu.caixa(Color(0, 0, 0, 0.3), Color(0, 0, 0, 0), 0, 9))
	fi.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cab.add_child(fi)
	icone = TextureRect.new()
	icone.custom_minimum_size = Vector2(46, 46)
	icone.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icone.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	icone.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fi.add_child(icone)
	var tx := VBoxContainer.new()
	tx.add_theme_constant_override("separation", 1)
	tx.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tx.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cab.add_child(tx)
	nome_ui = _rot("", 16, Menu.TEXTO)
	tx.add_child(nome_ui)
	info_ui = _rot("", 13, Color("cbbfa8"))
	tx.add_child(info_ui)
	auto_ui = _rot("", 13, Color("cbbfa8"))
	tx.add_child(auto_ui)
	barra_fundo = Panel.new()
	barra_fundo.custom_minimum_size = Vector2(0, 14)
	barra_fundo.add_theme_stylebox_override("panel", Menu.caixa(Color(0, 0, 0, 0.45), Color(0.925, 0.808, 0.55, 0.35), 1, 7))
	barra_fundo.clip_contents = true
	barra_fundo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(barra_fundo)
	barra = ColorRect.new()
	barra.mouse_filter = Control.MOUSE_FILTER_IGNORE
	barra.position = Vector2(1, 1)
	barra_fundo.add_child(barra)
	var res := VBoxContainer.new()
	res.custom_minimum_size = Vector2(0, 48)
	res.alignment = BoxContainer.ALIGNMENT_CENTER
	res.add_theme_constant_override("separation", 0)
	res.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(res)
	resultado_ui = _rot("Reforçando…", 16, Color("e8dcc0"), true)
	res.add_child(resultado_ui)
	resultado2_ui = _rot("", 13, Color("cbbfa8"), true)
	res.add_child(resultado2_ui)
	toque_ui = _rot("toque pra continuar", 12, Color(0.8, 0.75, 0.66, 0.7), true)
	res.add_child(toque_ui)
	fila_ui = HFlowContainer.new()
	fila_ui.alignment = FlowContainer.ALIGNMENT_CENTER
	fila_ui.add_theme_constant_override("h_separation", 4)
	fila_ui.add_theme_constant_override("v_separation", 4)
	fila_ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(fila_ui)
	protege_ui = CheckButton.new()
	protege_ui.focus_mode = Control.FOCUS_NONE
	protege_ui.expand_icon = true
	protege_ui.add_theme_font_size_override("font_size", 14)
	protege_ui.add_theme_constant_override("icon_max_width", 30)
	protege_ui.toggled.connect(func(on: bool): protege = on)
	v.add_child(protege_ui)
	botoes_ui = HBoxContainer.new()
	botoes_ui.add_theme_constant_override("separation", 10)
	v.add_child(botoes_ui)
	uma_ui = _botao("1 vez", true)
	uma_ui.pressed.connect(func(): _iniciar(false))
	botoes_ui.add_child(uma_ui)
	max_ui = _botao("Até o máximo", false)
	max_ui.tooltip_text = "Tenta de novo sozinho até o máximo da peça, até o ouro acabar ou até tocar em Cancelar"
	max_ui.pressed.connect(func(): _iniciar(true))
	botoes_ui.add_child(max_ui)
	cancelar_ui = Button.new()
	cancelar_ui.text = "Cancelar"
	cancelar_ui.focus_mode = Control.FOCUS_NONE
	cancelar_ui.add_theme_font_size_override("font_size", 14)
	cancelar_ui.custom_minimum_size = Vector2(0, 38)
	Menu.estilo_botao(cancelar_ui, false)
	cancelar_ui.pressed.connect(func():
		if fase == "pronta": # parada: Cancelar fecha a janela
			_fechar()
			return
		if not auto: # 1 vez: deixa terminar esta tentativa
			return
		parar = true
		cancelar_ui.text = Idioma.frase("Vai parar depois deste")
		cancelar_ui.disabled = true)
	v.add_child(cancelar_ui)

func _botao(t: String, ativo: bool) -> Button:
	var b := Button.new()
	b.text = Idioma.frase(t)
	b.focus_mode = Control.FOCUS_NONE
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.custom_minimum_size = Vector2(0, 42)
	b.add_theme_font_size_override("font_size", 16)
	Menu.estilo_botao(b, ativo)
	return b

func _rot(s: String, tam: int, cor: Color, centro := false) -> Label:
	var l := Menu.rotulo(s, tam, cor)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if centro:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	return l

func aberta() -> bool:
	return fase != ""

# a peça de agora (online o progresso troca de objeto quando o servidor manda o novo)
func peca():
	var P = m.P
	if onde.has("i"):
		var i: int = int(onde.i)
		return P.prog.mochila[i] if i >= 0 and i < P.prog.mochila.size() else null
	return P.prog.equip.get(str(onde.get("lugar", "")))

# abre a janela parada, com "1 vez", "Até o máximo" e "Cancelar" (botão "Reforçar" da mochila, do medalhão e da bancada)
func abrir(lugar_onde: Dictionary) -> void:
	if aberta():
		return
	onde = lugar_onde
	if peca() == null:
		return
	tentativas = 0
	for c in fila_ui.get_children():
		c.queue_free()
	_preparar()

# abre e já começa: uma vez (automatico = false) ou até o máximo
func comecar(lugar_onde: Dictionary, automatico: bool) -> void:
	abrir(lugar_onde)
	if fase == "pronta":
		_iniciar(automatico)

func _iniciar(automatico: bool) -> void:
	if fase != "pronta":
		return
	var it = peca()
	if it == null:
		_fechar()
		return
	auto = automatico
	parar = false
	if auto: # o resumo do automático conta desta rodada
		tentativas = 0
		ouro0 = int(m.P.prog.ouro)
		e0 = int(it.get("e", 0))
	_tentar()

# parada esperando o toque: mostra a peça, a chance e o custo da próxima; os botões só valem se dá para reforçar
func _preparar() -> void:
	var P = m.P
	var it = peca()
	if it == null:
		_fechar()
		return
	fase = "pronta"
	veu.visible = true
	_info(it)
	auto_ui.visible = false
	barra.size = Vector2(0, 12)
	barra.color = Color("ffd76a")
	_pintar("")
	var erro: String = P.reforco_erro(it)
	resultado_ui.add_theme_font_size_override("font_size", 16)
	resultado_ui.add_theme_color_override("font_color", Color("ff8a7a") if erro != "" else Color("e8dcc0"))
	resultado_ui.text = Idioma.frase(erro) if erro != "" else ""
	toque_ui.visible = false
	uma_ui.disabled = erro != ""
	max_ui.disabled = erro != ""
	cancelar_ui.disabled = false
	cancelar_ui.text = Idioma.frase("Cancelar")
	fila_ui.visible = fila_ui.get_child_count() > 0
	_protecao()

# a linha do Pergaminho de proteção: só aparece com ele na mochila (ícone + quantos tem); sem nenhum, desmarca
func _protecao() -> void:
	var n: int = m.P.contar("protecao_reforco")
	protege_ui.visible = n > 0 and m.on()
	if n <= 0:
		protege = false
	protege_ui.set_pressed_no_signal(protege)
	protege_ui.icon = Menu.icone_tex(m.P.icone_item({"k": "protecao_reforco"}))
	protege_ui.text = Idioma.frase("Proteção: se falhar, não volta (tem %d)") % n

func _info(it) -> void:
	var P = m.P
	var e := int(it.get("e", 0))
	var cor: Color = P.cor_item(it)
	icone.texture = Menu.icone_tex(P.icone_item(it))
	nome_ui.text = P.nome_item(it)
	nome_ui.add_theme_color_override("font_color", cor)
	if e >= P.reforco_max(it):
		info_ui.text = Idioma.frase("+%d · no máximo da peça" % e)
		return
	var custo_txt: String = "grátis (missão)" if P.etapa_gratis("reforcar") else "%d de ouro" % P.custo_reforco(it) # shared/kit.js
	info_ui.text = Idioma.frase("+%d → +%d · chance %d%% · %s" % [e, e + 1, P.chance_reforco(e), custo_txt])
	var mat: Dictionary = P.material_reforco(it)
	if not mat.is_empty():
		info_ui.text += (" · %d %s" % [int(mat.n), Idioma.t(str(P.dados.itens[mat.k].nome))]) if Idioma.ingles() else (" · %d de %s" % [int(mat.n), str(P.dados.itens[mat.k].nome)])

func _tentar() -> void:
	var P = m.P
	var it = peca()
	if it == null:
		_fechar()
		return
	var erro: String = P.reforco_erro(it)
	if erro != "":
		# o automático para sozinho no limite da peça, no limite do atributo ou quando o ouro acaba
		m.hud.aviso(_resumo(erro) if auto and tentativas > 0 else erro)
		if m.sons:
			m.sons.tocar("pano", -8.0)
		_preparar()
		return
	_info(it)
	tentativas += 1
	auto_ui.visible = auto
	auto_ui.text = Idioma.frase("Automático: tentativa %d · %d de ouro" % [tentativas, ouro0 - int(P.prog.ouro) + P.custo_reforco(it)])
	resultado_ui.text = "Reforçando…"
	resultado_ui.add_theme_color_override("font_color", Color("e8dcc0"))
	resultado_ui.add_theme_font_size_override("font_size", 16)
	resultado2_ui.text = ""
	toque_ui.visible = false
	_pintar("")
	barra.color = Color("ffd76a")
	barra.size = Vector2(0, 12)
	uma_ui.disabled = true
	max_ui.disabled = true
	cancelar_ui.disabled = not auto
	cancelar_ui.text = Idioma.frase("⏹ Cancelar" if auto else "Cancelar")
	fila_ui.visible = true
	resp = null
	fase = "barra"
	t = 0.0
	veu.visible = true
	if m.sons:
		m.sons.tocar("forja", -6.0, 0.06)
	if m.on():
		var msg := {"acao": "reforcar"}
		msg.merge(onde)
		if protege and m.P.contar("protecao_reforco") > 0:
			msg["protege"] = true
		m.rede("item", msg)
	else:
		resp = P.reforcar(it)

# o servidor respondeu (evento 'reforco' em online.gd)
func do_servidor(ev: Dictionary) -> void:
	if fase == "barra":
		resp = ev

func _pintar(como: String) -> void:
	var b := Color(0.925, 0.808, 0.55, 0.45)
	estilo.shadow_size = 0
	if como == "win":
		b = VERDE
		estilo.shadow_color = Color(0.47, 1, 0.43, 0.35)
		estilo.shadow_size = 18
	elif como == "lose":
		b = VERMELHO
		estilo.shadow_color = Color(1, 0.35, 0.27, 0.3)
		estilo.shadow_size = 18
	estilo.border_color = b
	caixa.scale = Vector2(1.04, 1.04) if como == "win" else Vector2.ONE
	caixa.pivot_offset = caixa.size * 0.5

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	if Time.get_ticks_usec() - t0_parte >= 1000 and Engine.has_meta("lentidao"): # quadro lento (lentidao.gd)
		Engine.get_meta("lentidao").ev("reforco", t0_parte)

func _process_parte(dt: float) -> void:
	if fase == "barra":
		t += dt
		var dur: float = float(m.P.reforco_dados().get("tempo", 1.6))
		barra.size = Vector2((barra_fundo.size.x - 2) * min(1.0, t / dur), 12)
		if t >= dur and resp != null:
			_mostrar()
		elif t > 7.0: # o servidor não respondeu
			m.hud.aviso("O servidor não respondeu. Tente de novo")
			_preparar()
	elif fase == "resultado":
		t += dt
		if t >= 1.8:
			_continuar()
	elif fase == "esperar":
		espera -= dt
		var it = peca()
		if espera <= 0.0 or (it != null and resp != null and int(it.get("e", 0)) == int(resp.get("e", -1))):
			_tentar()

func _mostrar() -> void:
	var P = m.P
	if resp.has("erro"):
		m.hud.aviso(str(resp.erro))
		_preparar()
		return
	var ok: bool = resp.get("ok", false) == true
	var de := int(resp.get("de", 0))
	var e := int(resp.get("e", 0))
	fase = "resultado"
	t = 0.0
	barra.size = Vector2(barra_fundo.size.x - 2, 12)
	barra.color = Color("6ee06a") if ok else Color("c0503a")
	_pintar("win" if ok else "lose")
	resultado_ui.add_theme_font_size_override("font_size", 26)
	if ok:
		resultado_ui.text = "SUCESSO!"
		resultado_ui.add_theme_color_override("font_color", VERDE)
		resultado2_ui.text = Idioma.frase(str(resp.get("nome", "")))
		if m.sons:
			m.sons.tocar("nivel", -4.0)
	else:
		resultado_ui.text = "FALHOU…"
		resultado_ui.add_theme_color_override("font_color", Color("ff8a7a"))
		resultado2_ui.text = Idioma.frase(("Voltou pra +%d" % e) if e < de else ("Protegido: continua +%d" % e) if resp.has("salvo") else ("Continua +%d" % e))
		if m.sons:
			m.sons.tocar("pano", -4.0)
	toque_ui.visible = true
	if m.festa: # comemoração (festa.gd): faíscas e borda dourada; a cada +5, festa grande; falhou, borda vermelha
		m.festa.reforco(ok, e, str(resp.get("nome", "")))
	if true: # fila de acertos e falhas (André 2026-11-17: também no 1 vez, a janela fica aberta)
		var chip := PanelContainer.new()
		chip.add_theme_stylebox_override("panel", Menu.caixa(Color(0.5, 0.86, 0.41, 0.25) if ok else Color(1, 0.43, 0.35, 0.2), Color(0, 0, 0, 0), 0, 6))
		chip.mouse_filter = Control.MOUSE_FILTER_IGNORE
		chip.add_child(_rot("+%d" % (de + 1), 11, Color("b8ffa8") if ok else Color("ffb3a3")))
		fila_ui.add_child(chip)
	if m.menu:
		m.menu.atualizar()

func _tocou(ev: InputEvent) -> void:
	var tq: bool = (ev is InputEventMouseButton and ev.pressed) or (ev is InputEventScreenTouch and ev.pressed)
	if tq and fase == "resultado":
		_continuar()
	elif tq and fase == "pronta": # parada: tocar fora fecha
		_fechar()

func _tocou_caixa(ev: InputEvent) -> void:
	if fase == "resultado" and ((ev is InputEventMouseButton and ev.pressed) or (ev is InputEventScreenTouch and ev.pressed)):
		_continuar()

func _continuar() -> void:
	var it = peca()
	if auto and not parar and it != null and int(resp.get("e", 0)) < m.P.reforco_max(it):
		fase = "esperar" # online: espera o progresso novo chegar (até 1,5 s) para cobrar e mostrar certo
		espera = 1.5 if m.on() else 0.0
		return
	if auto and tentativas > 0:
		m.hud.aviso(_resumo("cancelado" if parar else "a peça chegou no máximo"))
	auto = false
	_preparar() # a janela fica aberta: dá para tentar de novo ou tocar em Cancelar

# "Reforço automático (chegou no máximo da peça): +0 → +5 · 9 tentativas · 230 de ouro"
func _resumo(por: String) -> String:
	var it = peca()
	var e := int(it.get("e", 0)) if it != null else e0
	return "Reforço automático parou (%s): +%d → +%d · %d %s · %d de ouro" % [por, e0, e, tentativas, "tentativa" if tentativas == 1 else "tentativas", ouro0 - int(m.P.prog.ouro)]

func _fechar() -> void:
	fase = ""
	veu.visible = false
	_pintar("")
	if m.menu:
		m.menu.atualizar()
