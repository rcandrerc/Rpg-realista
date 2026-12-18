extends Control
# Janelas do jogo (feitas em código, tema marrom e dourado): título, mochila, herói, mapa, menu, baú, forja,
# bancada, alquimia, loja, portal dos mundos, masmorras e o resultado da masmorra.
const D = preload("res://dados.gd")
const CabeloTroca = preload("res://cabelo_troca.gd")
const RoupaTroca = preload("res://roupa_troca.gd")
const E = preload("res://estado.gd")
const Npc = preload("res://npc.gd")
const DLV = preload("res://mundo_livre/dados_livres.gd")

const OURO := Color(0.86, 0.72, 0.42)
const TEXTO := Color(1, 0.94, 0.8)
const FUNDO := Color(0.1, 0.085, 0.07, 0.96)
const BORDA := Color(0.52, 0.4, 0.24)
const CREME := Color(1.0, 0.94, 0.78)

var jogo
var janela := ""
var dados := {}
var raiz: Control
var tema: Theme
var sel := -1 # item escolhido
var sel_lista := "mochila"
var aba := ""

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	tema = Theme.new()
	var f := FontFile.new()
	f.load_dynamic_font("res://fonte/AlegreyaSans-Medium.ttf")
	tema.default_font = f
	tema.default_font_size = 22
	# André 2026-12-18: mesmo jeito do painel de obra (fundo quase preto, borda marrom fina, escolhido em creme)
	var sb := StyleBoxFlat.new()
	sb.anti_aliasing = true
	sb.bg_color = Color(0.1, 0.085, 0.07, 0.94)
	sb.border_color = BORDA
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	sb.content_margin_left = 12
	sb.content_margin_right = 12
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	var sb_h := sb.duplicate()
	sb_h.bg_color = Color(0.18, 0.15, 0.11, 0.97)
	var sb_p := sb.duplicate()
	sb_p.bg_color = Color(0.3, 0.25, 0.17, 0.98)
	sb_p.border_color = CREME
	var sb_d := sb.duplicate()
	sb_d.bg_color = Color(0.15, 0.13, 0.12, 0.8)
	sb_d.border_color = Color(0.4, 0.36, 0.3)
	tema.set_stylebox("normal", "Button", sb)
	tema.set_stylebox("hover", "Button", sb_h)
	tema.set_stylebox("pressed", "Button", sb_p)
	tema.set_stylebox("disabled", "Button", sb_d)
	var pb_f := StyleBoxFlat.new()
	pb_f.bg_color = Color(0.95, 0.72, 0.3)
	pb_f.set_corner_radius_all(4)
	var pb_b := StyleBoxFlat.new()
	pb_b.bg_color = Color(0.08, 0.07, 0.06, 0.9)
	pb_b.border_color = Color(0.35, 0.3, 0.24)
	pb_b.set_border_width_all(1)
	pb_b.set_corner_radius_all(4)
	tema.set_stylebox("fill", "ProgressBar", pb_f)
	tema.set_stylebox("background", "ProgressBar", pb_b)
	tema.set_stylebox("focus", "Button", StyleBoxEmpty.new())
	tema.set_color("font_color", "Button", TEXTO)
	tema.set_color("font_hover_color", "Button", Color(1, 1, 0.9))
	tema.set_color("font_disabled_color", "Button", Color(0.55, 0.5, 0.45))
	tema.set_color("font_color", "Label", TEXTO)
	tema.set_constant("outline_size", "Label", 0)
	var painel := StyleBoxFlat.new()
	painel.bg_color = Color(0.05, 0.043, 0.036, 0.94)
	painel.border_color = Color(0.55, 0.42, 0.25, 0.9)
	painel.anti_aliasing = true
	painel.set_border_width_all(2)
	painel.set_corner_radius_all(14)
	painel.content_margin_left = 18
	painel.content_margin_right = 18
	painel.content_margin_top = 14
	painel.content_margin_bottom = 14
	tema.set_stylebox("panel", "PanelContainer", painel)
	var barra := StyleBoxFlat.new()
	barra.bg_color = Color(0.5, 0.4, 0.25, 0.8)
	barra.set_corner_radius_all(6)
	tema.set_stylebox("grabber", "VScrollBar", barra)
	tema.set_stylebox("grabber_highlight", "VScrollBar", barra)
	tema.set_stylebox("grabber_pressed", "VScrollBar", barra)
	var trilho := StyleBoxFlat.new()
	trilho.bg_color = Color(0, 0, 0, 0.3)
	trilho.set_corner_radius_all(6)
	trilho.content_margin_left = 8
	tema.set_stylebox("scroll", "VScrollBar", trilho)
	theme = tema

func aberto() -> bool:
	return janela != ""

var filtro_slot := ""  # mochila mostrando só as peças de um encaixe (toque na boneca)
# telas que abrem como um livro/caderno (som de folhear, Kenney RPG Audio CC0)
const LIVRO := ["mochila", "heroi", "mapa", "menu", "diario", "cacadas", "bestiario", "colecao", "conquistas", "talentos", "habilidades", "guia", "atividades", "estatisticas"]

func fechar() -> void:
	if janela in LIVRO and jogo:
		jogo.som("livro_fecha", 1.1)
	janela = ""
	sel = -1
	filtro_slot = ""
	if raiz:
		raiz.queue_free()
		raiz = null
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	if jogo and not jogo.titulo:
		jogo.heroi.vestir(E.s.equip)
		E.salvar()

func abrir(nome: String, d := {}) -> void:
	if _sug and is_instance_valid(_sug):
		_sug.queue_free()
	if raiz:
		raiz.queue_free()
	if nome in LIVRO and janela != nome and jogo:
		jogo.som("livro", randf_range(0.95, 1.1))
	janela = nome
	dados = d
	if nome != "mochila":
		filtro_slot = ""
	mouse_filter = Control.MOUSE_FILTER_STOP
	raiz = Control.new()
	raiz.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(raiz)
	if nome != "titulo":
		var fundo := ColorRect.new()
		fundo.color = Color(0, 0, 0, 0.45)
		fundo.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		raiz.add_child(fundo)
	call("_j_" + nome)

func refazer() -> void:
	var s := sel
	var l := sel_lista
	abrir(janela, dados)
	sel = s
	sel_lista = l

# ================= peças =================
func _painel(titulo: String, larg := 1100.0, alt := 620.0) -> VBoxContainer:
	var p := PanelContainer.new()
	raiz.add_child(p)
	var tela := get_viewport_rect().size
	larg = min(larg, tela.x - 20)
	alt = min(alt, tela.y - 20)
	p.position = (tela - Vector2(larg, alt)) * 0.5
	p.size = Vector2(larg, alt)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	p.add_child(v)
	var topo := HBoxContainer.new()
	v.add_child(topo)
	var t := _rotulo(titulo, 30, OURO)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(t)
	var oc := _rotulo("Ouro: %d" % int(E.s.ouro), 22, Color(1, 0.85, 0.35))
	topo.add_child(oc)
	var x := _botao("Fechar", fechar)
	x.custom_minimum_size = Vector2(120, 46)
	x.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	topo.add_child(x)
	return v

func _rotulo(t: String, tam := 22, cor := TEXTO) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", tam)
	l.add_theme_color_override("font_color", cor)
	if t.length() > 40:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = 200
	return l

func _botao(t: String, fn: Callable, ativo := true) -> Button:
	var b := Button.new()
	b.text = t
	b.disabled = not ativo
	b.custom_minimum_size = Vector2(0, 50)
	b.pressed.connect(func():
		if jogo: jogo.som("clique")
		fn.call())
	return b

func _rolagem(pai: Control, expandir := true) -> VBoxContainer:
	var sc := ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	if expandir:
		sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	pai.add_child(sc)
	var v := VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_theme_constant_override("separation", 6)
	sc.add_child(v)
	return v

func _abas(pai: Control, lista: Array, atual: String) -> void:
	var h := HBoxContainer.new()
	pai.add_child(h)
	for a in lista:
		var b := _botao(a[1], func():
			aba = a[0]
			sel = -1
			refazer())
		b.custom_minimum_size = Vector2(160, 48)
		if a[0] == atual:
			b.add_theme_color_override("font_color", Color(1, 0.85, 0.35))
			var sb: StyleBoxFlat = tema.get_stylebox("pressed", "Button").duplicate()
			b.add_theme_stylebox_override("normal", sb)
		h.add_child(b)

func _cor_rar(it: Dictionary) -> Color:
	return E.cor_item(it)

func _texto_item(it: Dictionary) -> String:
	if it.get("eq", false):
		return "%s  (Nv %d)" % [E.nome_item(it), int(it.nv)]
	return "%s  x%d" % [E.nome_item(it), int(it.q)]

func _linha_item(pai: Control, it: Dictionary, fn: Callable, destaque := false) -> Button:
	var b := _botao(("» " if it.get("eq", false) and E.s.mochila.has(it) and E.melhor_que_vestida(it) else "") + _texto_item(it), fn)
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	var cor_t := _cor_rar(it)
	if cor_t.get_luminance() < 0.45:
		cor_t = cor_t.lightened(0.45)
	b.add_theme_color_override("font_color", cor_t)
	b.add_theme_color_override("font_hover_color", cor_t.lightened(0.2))
	b.custom_minimum_size = Vector2(0, 46)
	b.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	_por_icone(b, it, 38)
	if destaque:
		var sb: StyleBoxFlat = tema.get_stylebox("pressed", "Button").duplicate()
		sb.border_color = Color(1, 1, 0.7)
		b.add_theme_stylebox_override("normal", sb)
	pai.add_child(b)
	return b

# ---------- cartão "Vestir agora?" quando cai uma peça melhor que a vestida ----------
var _sug: Control
func sugerir_vestir(it: Dictionary) -> void:
	if not E.s.mochila.has(it) or not E.melhor_que_vestida(it):
		return
	if _sug and is_instance_valid(_sug):
		_sug.queue_free()
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", _moldura(Color(0.45, 1.0, 0.5), Color(0.1, 0.12, 0.08, 0.93), 3))
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(p)
	_sug = p
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 10)
	p.add_child(hb)
	var atual = E.s.equip.get(it.slot)
	if atual is Dictionary:
		hb.add_child(_celula(atual, func(): pass, false, 58))
		var seta := _rotulo("→", 26, Color(0.5, 1.0, 0.5))
		seta.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		hb.add_child(seta)
	hb.add_child(_celula(it, func(): pass, true, 58))
	var vi := VBoxContainer.new()
	vi.add_theme_constant_override("separation", 0)
	hb.add_child(vi)
	vi.add_child(_rotulo(E.nome_item(it), 16, E.cor_item(it).lightened(0.3)))
	var ganho := E.poder_item(it) - (E.poder_item(atual) if atual is Dictionary else 0)
	vi.add_child(_rotulo("Melhor que a vestida: +%d de poder" % ganho, 14, Color(0.6, 1.0, 0.6)))
	var bv := _botao("Vestir", func():
		var i: int = E.s.mochila.find(it)
		if i >= 0:
			var slot_v := E.slot_do_base(String(it.base))
			E.equipar_da_mochila(i)
			jogo.heroi.vestir(E.s.equip)
			_festa_vestir(slot_v)
			E.aviso("Vestiu: " + E.nome_item(it), E.cor_item(it), it)
		if is_instance_valid(p):
			p.queue_free())
	bv.custom_minimum_size = Vector2(110, 50)
	bv.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	hb.add_child(bv)
	var bx := _botao("×", func():
		if is_instance_valid(p):
			p.queue_free())
	bx.custom_minimum_size = Vector2(46, 46)
	bx.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	hb.add_child(bx)
	await get_tree().process_frame
	if not is_instance_valid(p):
		return
	var tela := get_viewport_rect().size
	p.position = Vector2((tela.x - p.size.x) * 0.5 - 60.0, tela.y - p.size.y - 120.0)
	var tw := p.create_tween()
	tw.tween_interval(9.0)
	tw.tween_property(p, "modulate:a", 0.0, 0.6)
	tw.tween_callback(p.queue_free)

# ---------- figurinhas: célula de item (ícone, moldura da raridade, quantidade) ----------
const CEL := 72
func _moldura(cor: Color, fundo: Color, borda := 3) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = fundo
	sb.border_color = cor
	sb.set_border_width_all(borda)
	sb.set_corner_radius_all(8)
	sb.shadow_color = Color(0, 0, 0, 0.35)
	sb.shadow_size = 2
	return sb

func _grade(pai: Control, colunas := 6) -> GridContainer:
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	pai.add_child(sc)
	var g := GridContainer.new()
	g.columns = colunas
	g.add_theme_constant_override("h_separation", 6)
	g.add_theme_constant_override("v_separation", 6)
	sc.add_child(g)
	return g

var _mats_raro := {}
func _mat_raro(rar: int) -> ShaderMaterial:
	if not _mats_raro.has(rar):
		var m := ShaderMaterial.new()
		m.shader = load("res://brilho_raro.gdshader")
		m.set_shader_parameter("cor", D.RAR[rar].cor.lightened(0.25))
		m.set_shader_parameter("forca", [0.0, 0.0, 0.0, 0.8, 1.0, 1.2][mini(rar, 5)])
		_mats_raro[rar] = m
	return _mats_raro[rar]

func _celula(it: Dictionary, fn: Callable, destaque := false, tam := CEL, etiqueta := "", cor_et := Color(1, 0.85, 0.35)) -> Button:
	var b := Button.new()
	b.custom_minimum_size = Vector2(tam, tam)
	b.focus_mode = Control.FOCUS_NONE
	b.tooltip_text = _texto_item(it)
	var cor := _cor_rar(it)
	if not it.get("eq", false):
		cor = Color(0.55, 0.48, 0.38)
	var fundo := Color(0.13, 0.1, 0.08, 0.95).lerp(cor, 0.16)
	var sb := _moldura(Color(1, 1, 0.75) if destaque else cor, fundo, 4 if destaque else 2)
	b.add_theme_stylebox_override("normal", sb)
	b.add_theme_stylebox_override("hover", _moldura(cor.lightened(0.3), fundo.lightened(0.06), 3))
	b.add_theme_stylebox_override("pressed", _moldura(Color(1, 1, 0.75), fundo.lightened(0.1), 4))
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	var ic: Array = E.icone_item(it)
	if ic[0] != null:
		var tr := TextureRect.new()
		tr.texture = ic[0]
		tr.modulate = ic[1]
		tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		tr.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		tr.offset_left = 7
		tr.offset_top = 7
		tr.offset_right = -7
		tr.offset_bottom = -7
		tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(tr)
	# peça rara (Épico para cima): borda que brilha e uma luz que passa
	if it.get("eq", false) and int(it.get("rar", 0)) >= 3:
		var br := ColorRect.new()
		br.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		br.mouse_filter = Control.MOUSE_FILTER_IGNORE
		br.material = _mat_raro(int(it.rar))
		b.add_child(br)
	var canto := ""
	if it.get("eq", false):
		canto = "+%d" % int(it.get("up", 0)) if int(it.get("up", 0)) > 0 else ""
		var nv := Label.new()
		nv.text = "%d" % int(it.nv)
		nv.add_theme_font_size_override("font_size", 14)
		nv.add_theme_color_override("font_outline_color", Color(0, 0, 0))
		nv.add_theme_constant_override("outline_size", 5)
		nv.add_theme_color_override("font_color", Color(0.9, 0.88, 0.8))
		nv.position = Vector2(5, tam - 22)
		nv.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(nv)
		if E.s.mochila.has(it) and E.melhor_que_vestida(it):
			var up := Label.new()
			up.text = "▲"
			up.add_theme_font_size_override("font_size", 18)
			up.add_theme_color_override("font_color", Color(0.4, 1.0, 0.4))
			up.add_theme_color_override("font_outline_color", Color(0, 0.15, 0))
			up.add_theme_constant_override("outline_size", 5)
			up.position = Vector2(5, 1)
			up.mouse_filter = Control.MOUSE_FILTER_IGNORE
			b.add_child(up)
	else:
		canto = "%d" % int(it.get("q", 1)) if int(it.get("q", 1)) > 1 else ""
	if canto != "":
		var q := Label.new()
		q.text = canto
		q.add_theme_font_size_override("font_size", 16)
		q.add_theme_color_override("font_outline_color", Color(0, 0, 0))
		q.add_theme_constant_override("outline_size", 5)
		q.add_theme_color_override("font_color", Color(1, 0.95, 0.75))
		q.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		q.size = Vector2(tam - 8, 20)
		q.position = Vector2(2, tam - 24)
		q.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(q)
	# peça que acabou de chegar: "NOVO" no canto até ela ser tocada
	if etiqueta == "" and it.get("novo", false) and E.s.mochila.has(it):
		etiqueta = "NOVO"
		cor_et = Color(1, 0.9, 0.3)
	if etiqueta != "":
		var et := Label.new()
		et.text = etiqueta
		et.add_theme_font_size_override("font_size", 13)
		et.add_theme_color_override("font_color", cor_et)
		et.add_theme_color_override("font_outline_color", Color(0, 0, 0))
		et.add_theme_constant_override("outline_size", 5)
		et.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		et.size = Vector2(tam - 8, 18)
		et.position = Vector2(2, 1)
		et.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(et)
	b.pressed.connect(func():
		jogo.som("clique")
		it.erase("novo")
		fn.call())
	return b

func _celula_vazia(slot: String, tam := CEL) -> Control:
	var p := Panel.new()
	p.custom_minimum_size = Vector2(tam, tam)
	p.add_theme_stylebox_override("panel", _moldura(Color(0.35, 0.3, 0.24, 0.8), Color(0.08, 0.06, 0.05, 0.7), 2))
	if slot != "":
		var base: String = {"arma": "espada", "elmo": "elmo", "peito": "peito", "luvas": "luvas", "calca": "calca", "botas": "botas", "anel": "anel", "amuleto": "amuleto"}.get(slot, "")
		var ic: Array = E.icone_item({"eq": true, "base": base})
		if ic[0] != null:
			var tr := TextureRect.new()
			tr.texture = ic[0]
			tr.modulate = Color(0.5, 0.45, 0.4, 0.35)
			tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			tr.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
			tr.offset_left = 10
			tr.offset_top = 10
			tr.offset_right = -10
			tr.offset_bottom = -10
			p.add_child(tr)
	return p

# janelinha com a Yukmei de verdade: uma câmera própria olhando a heroína no mundo
func _vitrine(tam: Vector2, perto := false, foco := "") -> Control:
	var moldura := PanelContainer.new()
	moldura.add_theme_stylebox_override("panel", _moldura(Color(0.55, 0.45, 0.3), Color(0.1, 0.12, 0.16, 0.9), 2))
	var cx := SubViewportContainer.new()
	cx.custom_minimum_size = tam
	cx.stretch = true
	moldura.add_child(cx)
	var vp := SubViewport.new()
	vp.msaa_3d = Viewport.MSAA_2X
	cx.add_child(vp)
	if jogo.heroi:
		var cam := Camera3D.new()
		cam.fov = 32.0
		vp.add_child(cam)
		var hr: Node3D = jogo.heroi
		var fr := Vector3(sin(hr.rotation.y), 0, cos(hr.rotation.y))
		var alvo := hr.global_position + Vector3(0, 1.2 if perto else 0.88, 0)
		var dist := 2.2 if perto else 3.4
		# provando uma peça: a câmera chega perto de onde ela veste
		var fc: Array = {"elmo": [1.45, 1.0], "amuleto": [1.25, 1.1], "luvas": [0.88, 2.1], "anel": [0.88, 2.1], "calca": [0.5, 1.9], "botas": [0.2, 1.3]}.get(foco, [])
		if not fc.is_empty():
			alvo = hr.global_position + Vector3(0, fc[0], 0)
			dist = fc[1]
		var pos := alvo + fr * dist + fr.cross(Vector3.UP) * (0.5 * dist / 3.4) + Vector3(0, 0.15 * dist / 3.4, 0)
		cam.look_at_from_position(pos, alvo)
		cam.current = true
	return moldura

# ao vestir: o encaixe pisca e a Yukmei faz uma pose (fora de luta)
var piscar_slot := ""
var piscar_em := -99.0
func _festa_vestir(slot: String) -> void:
	piscar_slot = slot
	piscar_em = E.relogio
	# som de vestir (Kenney RPG Audio, CC0): lâmina saindo da bainha, pano, ou fivela nas joias
	var sv: String = {"arma": "arma_sacar", "anel": "cinto", "amuleto": "cinto", "elmo": "cinto"}.get(slot, "pano")
	jogo.som(sv, randf_range(0.95, 1.08))
	if jogo.agora() >= jogo.em_luta_ate and not jogo.heroi.montado and not jogo.heroi.ocupado():
		jogo.heroi.acao("energia", 1.1, 1.6)

# a Yukmei no centro (câmera própria olhando a heroína de verdade) e os 8 encaixes em volta
func _boneca() -> Control:
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 6)
	var lados := [["elmo", "amuleto", "peito", "luvas"], ["arma", "anel", "calca", "botas"]]
	var esq := VBoxContainer.new()
	var dir := VBoxContainer.new()
	for col in [esq, dir]:
		col.add_theme_constant_override("separation", 8)
		col.alignment = BoxContainer.ALIGNMENT_CENTER
	hb.add_child(esq)
	var meio := VBoxContainer.new()
	hb.add_child(meio)
	hb.add_child(dir)
	# peça escolhida na mochila: acende o encaixe onde ela veste
	var slot_alvo := ""
	var ms = _item_sel()
	if sel_lista == "mochila" and ms is Dictionary and ms.get("eq", false):
		slot_alvo = E.slot_do_base(String(ms.base))
	# provador: a peça escolhida aparece na Yukmei antes de vestir (arma, peitoral, botas e amuleto se veem nela)
	var provando := slot_alvo != ""
	if jogo and jogo.heroi and not jogo.titulo:
		if provando:
			var prov: Dictionary = E.s.equip.duplicate()
			prov[slot_alvo] = ms
			jogo.heroi.vestir(prov)
		else:
			jogo.heroi.vestir(E.s.equip)
	for k in 2:
		for slot in lados[k]:
			var caixa := VBoxContainer.new()
			caixa.add_theme_constant_override("separation", 0)
			var it = E.s.equip.get(slot)
			var cel: Control
			if it is Dictionary:
				cel = _celula(it, func():
					sel_lista = "equip:" + slot
					sel = 0
					filtro_slot = slot
					if janela == "mochila":
						refazer()
					else:
						var sl := sel_lista
						abrir("mochila")
						sel_lista = sl
						sel = 0
						refazer(), sel_lista == "equip:" + slot and janela == "mochila", 76)
			else:
				cel = _celula_vazia(slot, 76)
				# encaixe vazio: toque mostra na mochila só o que veste ali
				cel.gui_input.connect(func(ev):
					if (ev is InputEventMouseButton and ev.pressed) or (ev is InputEventScreenTouch and ev.pressed):
						if jogo: jogo.som("clique")
						filtro_slot = slot
						sel = -1
						if janela == "mochila":
							refazer()
						else:
							abrir("mochila"))
			caixa.add_child(cel)
			if slot == piscar_slot and E.relogio - piscar_em < 1.5:
				# acabou de vestir: o encaixe brilha
				cel.modulate = Color(1.8, 1.8, 1.4)
				var tw_p := cel.create_tween()
				tw_p.tween_property(cel, "modulate", Color(1, 1, 1), 0.9).set_trans(Tween.TRANS_SINE)
				tw_p.parallel().tween_property(cel, "scale", Vector2.ONE, 0.5).from(Vector2(1.15, 1.15))
				cel.pivot_offset = Vector2(38, 38)
			if slot == slot_alvo:
				var verde := _moldura(Color(0.4, 1.0, 0.45), Color(0.1, 0.25, 0.12, 0.95), 4)
				if cel is Button:
					cel.add_theme_stylebox_override("normal", verde)
				else:
					cel.add_theme_stylebox_override("panel", verde)
				var tw := cel.create_tween().set_loops()
				tw.tween_property(cel, "modulate", Color(1.3, 1.5, 1.3), 0.5)
				tw.tween_property(cel, "modulate", Color(1, 1, 1), 0.5)
			var nm := _rotulo("veste aqui" if slot == slot_alvo else D.NOME_SLOT[slot], 13, Color(0.5, 1.0, 0.5) if slot == slot_alvo else Color(0.75, 0.7, 0.6))
			nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			caixa.add_child(nm)
			(esq if k == 0 else dir).add_child(caixa)
	var vit := _vitrine(Vector2(230, 430), false, slot_alvo if provando else "")
	meio.add_child(vit)
	if provando:
		var tag := Label.new()
		tag.text = "Provando"
		tag.add_theme_font_size_override("font_size", 17)
		tag.add_theme_color_override("font_color", Color(0.1, 0.25, 0.1))
		var sbp := StyleBoxFlat.new()
		sbp.bg_color = Color(0.55, 1.0, 0.55, 0.92)
		sbp.set_corner_radius_all(8)
		sbp.content_margin_left = 10
		sbp.content_margin_right = 10
		tag.add_theme_stylebox_override("normal", sbp)
		tag.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		tag.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		vit.add_child(tag)
	var st := E.stats()
	var pw := _rotulo("Poder %d" % E.poder(), 20, OURO)
	pw.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	meio.add_child(pw)
	var sl := _rotulo("Ataque %d · Defesa %d · Vida %d" % [int(st.atk), int(st.def), int(st.hp)], 14, Color(0.85, 0.8, 0.7))
	sl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	meio.add_child(sl)
	return hb

func _por_icone(b: Button, it, tam: int) -> void:
	var ic: Array = E.icone_item(it)
	if ic[0] == null:
		return
	b.icon = ic[0]
	b.expand_icon = false
	b.add_theme_constant_override("icon_max_width", tam)
	for k in ["icon_normal_color", "icon_hover_color", "icon_pressed_color", "icon_focus_color", "icon_hover_pressed_color"]:
		b.add_theme_color_override(k, ic[1])
	b.add_theme_color_override("icon_disabled_color", Color(ic[1].r, ic[1].g, ic[1].b, 0.4))

func _icone_grande(pai: Control, it, tam := 96) -> void:
	var ic: Array = E.icone_item(it)
	if ic[0] == null:
		return
	var tr := TextureRect.new()
	tr.texture = ic[0]
	tr.modulate = ic[1]
	tr.custom_minimum_size = Vector2(tam, tam)
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	tr.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	pai.add_child(tr)

func _detalhe_equip(pai: Control, it: Dictionary, comparar := true) -> void:
	var r: Dictionary = D.RAR[int(it.rar)]
	var vestida = E.s.equip.get(it.slot)
	if comparar and vestida is Dictionary and vestida != it:
		# vestida ➜ nova, lado a lado
		var cmp := HBoxContainer.new()
		cmp.add_theme_constant_override("separation", 8)
		pai.add_child(cmp)
		var cv1 := VBoxContainer.new()
		cmp.add_child(cv1)
		cv1.add_child(_celula(vestida, func(): pass, false, 80))
		var lv := _rotulo("vestida", 13, Color(0.75, 0.7, 0.6))
		lv.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		cv1.add_child(lv)
		var dp := E.poder_item(it) - E.poder_item(vestida)
		var seta := _rotulo("➜\n%s%d" % ["+" if dp >= 0 else "", dp], 22, Color(0.5, 1.0, 0.5) if dp >= 0 else Color(1, 0.5, 0.45))
		seta.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		seta.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		cmp.add_child(seta)
		var cv2 := VBoxContainer.new()
		cmp.add_child(cv2)
		cv2.add_child(_celula(it, func(): pass, dp > 0, 80))
		var ln := _rotulo("esta", 13, Color(0.75, 0.7, 0.6))
		ln.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		cv2.add_child(ln)
	else:
		_icone_grande(pai, it)
	pai.add_child(_rotulo(E.nome_item(it), 26, r.cor))
	pai.add_child(_rotulo("%s · %s · Nível %d · Poder %d" % [r.nome, D.NOME_SLOT[it.slot], int(it.nv), E.poder_item(it)], 18, Color(0.85, 0.8, 0.7)))
	pai.add_child(_rotulo("Conjunto %s (vista 3, 5 e 7 peças do mesmo mundo para bônus)" % D.NOME_TIER[clampi(int(it.get("tier", 0)), 0, 5)], 16, Color(0.6, 0.85, 0.6)))
	var st := E.stats_item(it)
	var atual = E.s.equip.get(it.slot)
	var st_a := E.stats_item(atual) if (atual is Dictionary and comparar and atual != it) else {}
	for k in st:
		var v: float = st[k]
		var txt := "%s: %s" % [D.NOME_STAT.get(k, k), _num(k, v)]
		var cor := TEXTO
		if not st_a.is_empty():
			var dif: float = v - float(st_a.get(k, 0.0))
			if abs(dif) > 0.05:
				txt += "  (%s%s)" % ["+" if dif > 0 else "", _num(k, dif)]
				cor = Color(0.5, 1.0, 0.5) if dif > 0 else Color(1, 0.5, 0.45)
		pai.add_child(_rotulo(txt, 19, cor))
	if it.has("poder") and D.PODERES.has(it.poder):
		var pw: Array = D.PODERES[it.poder]
		pai.add_child(_rotulo("Poder %s: %s" % [pw[0], pw[1]], 18, Color(1.0, 0.65, 0.2)))
	var gs: Array = it.get("gemas", [])
	var ocupados := gs.filter(func(x): return String(x) != "").size()
	pai.add_child(_rotulo("Engastes: %d/%d ocupados (Forja > Gemas)" % [ocupados, D.engastes(it)], 16, Color(0.75, 0.65, 0.95)))

func _num(k: String, v: float) -> String:
	if k in ["crit", "critdano", "vel_atk", "roubo", "xp", "ouro", "sorte", "atk_p", "hp_p", "def_p"]:
		return "%.1f%%" % v
	if k == "vel":
		return "%d%%" % int(v * 100)
	if k == "regen":
		return "%.1f/s" % v
	return str(int(round(v)))

# ================= título =================
func _j_titulo() -> void:
	var v := VBoxContainer.new()
	var tela := get_viewport_rect().size
	v.position = Vector2(tela.x * 0.5 - 300, 28)
	v.custom_minimum_size = Vector2(600, 0)
	v.add_theme_constant_override("separation", 6)
	raiz.add_child(v)
	var baixo := VBoxContainer.new()
	baixo.custom_minimum_size = Vector2(440, 0)
	baixo.add_theme_constant_override("separation", 12)
	raiz.add_child(baixo)
	var t := _rotulo("Crônicas de Yukmei", 64, Color(1, 0.88, 0.55))
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.add_theme_constant_override("outline_size", 12)
	t.add_theme_color_override("font_outline_color", Color(0.15, 0.08, 0.03))
	v.add_child(t)
	var st := _rotulo("Uma ilha para sobreviver, cavar e construir · Nível 300", 24, TEXTO)
	st.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	st.add_theme_constant_override("outline_size", 8)
	st.add_theme_color_override("font_outline_color", Color(0, 0, 0))
	v.add_child(st)
	if E.tem_save():
		var b := _botao("Continuar", func():
			fechar()
			jogo.comecar(true))
		b.custom_minimum_size = Vector2(0, 64)
		b.add_theme_font_size_override("font_size", 28)
		baixo.add_child(b)
	var n := _botao("Novo jogo", func():
		if E.tem_save() and not dados.get("confirma", false):
			dados["confirma"] = true
			refazer()
			return
		fechar()
		DirAccess.remove_absolute("user://terras_livres.save") # jogo novo: a ilha volta a ser a de antes de mexer
		if jogo.construcao:
			jogo.construcao.descartar = true
		jogo.comecar(false))
	n.custom_minimum_size = Vector2(0, 64)
	n.add_theme_font_size_override("font_size", 28)
	if dados.get("confirma", false):
		n.text = "Apagar o jogo salvo e começar?"
	baixo.add_child(n)
	var ver := _rotulo("Versão %s" % _versao(), 16, Color(1, 1, 1, 0.6))
	ver.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	baixo.add_child(ver)
	var nb := 2 if E.tem_save() else 1
	baixo.position = Vector2(tela.x * 0.5 - 220, tela.y - 40 - nb * 76 - 30)

func abrir_titulo() -> void:
	abrir("titulo")

func _versao() -> String:
	return FileAccess.get_file_as_string("res://versao.txt").strip_edges() if FileAccess.file_exists("res://versao.txt") else "dev"

# ================= mochila =================
func _j_mochila() -> void:
	var v := _painel("Mochila (%d/%d)" % [E.s.mochila.size(), E.MOCHILA_MAX], 1260, 690)
	var h := HBoxContainer.new()
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	h.add_theme_constant_override("separation", 12)
	v.add_child(h)
	# boneca: a Yukmei de verdade no meio e os encaixes em volta, onde cada peça veste
	h.add_child(_boneca())
	# mochila em grade
	var col2 := VBoxContainer.new()
	col2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(col2)
	var topo := HBoxContainer.new()
	col2.add_child(topo)
	var tl := _rotulo("Itens", 22, OURO)
	tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(tl)
	var n_melhor := 0
	for x in E.s.mochila:
		if x is Dictionary and E.melhor_que_vestida(x):
			n_melhor += 1
	var bvm := _botao("Vestir melhores" + (" (%d)" % n_melhor if n_melhor > 0 else ""), func():
		var n := E.vestir_melhores()
		jogo.heroi.vestir(E.s.equip)
		E.aviso("Vestiu %d peça%s melhor%s" % [n, "" if n == 1 else "s", "" if n == 1 else "es"], Color(0.6, 1.0, 0.6))
		sel = -1
		refazer(), n_melhor > 0)
	if n_melhor > 0:
		bvm.add_theme_color_override("font_color", Color(0.6, 1.0, 0.6))
	topo.add_child(bvm)
	topo.add_child(_botao("Ordenar", func():
		_ordenar(E.s.mochila)
		sel = -1
		refazer()))
	if jogo.lugar == "livre" and jogo.construcao:
		# como no Minecraft: o craft 2x2 fica na própria mochila
		var bcr := _botao("Craft 2x2", func():
			fechar()
			jogo.construcao.abrir_craft(2))
		bcr.add_theme_color_override("font_color", Color(1.0, 0.86, 0.5))
		topo.add_child(bcr)
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	col2.add_child(sc)
	var g := GridContainer.new()
	g.columns = 6
	g.add_theme_constant_override("h_separation", 6)
	g.add_theme_constant_override("v_separation", 6)
	sc.add_child(g)
	if filtro_slot != "":
		var bf := _botao("Só %s  ✕" % D.NOME_SLOT[filtro_slot], func():
			filtro_slot = ""
			refazer())
		bf.add_theme_color_override("font_color", Color(0.6, 1.0, 0.6))
		topo.add_child(bf)
		topo.move_child(bf, 1)
	var mostrados := 0
	for i in E.s.mochila.size():
		var it: Dictionary = E.s.mochila[i]
		if filtro_slot != "" and not (it.get("eq", false) and E.slot_do_base(String(it.base)) == filtro_slot):
			continue
		mostrados += 1
		g.add_child(_celula(it, func():
			sel_lista = "mochila"
			sel = i
			refazer(), sel_lista == "mochila" and sel == i))
	if filtro_slot != "" and mostrados == 0:
		var nada := _rotulo("Nenhuma peça de %s na mochila." % D.NOME_SLOT[filtro_slot].to_lower(), 18, Color(0.8, 0.75, 0.65))
		col2.add_child(nada)
		col2.move_child(nada, 1)
	for i in (E.MOCHILA_MAX - E.s.mochila.size()) if filtro_slot == "" else maxi(0, 24 - mostrados):
		g.add_child(_celula_vazia(""))
	# detalhe
	var col3 := VBoxContainer.new()
	col3.custom_minimum_size = Vector2(300, 0)
	h.add_child(col3)
	var det := _rolagem(col3)
	var it = _item_sel()
	if it == null:
		det.add_child(_rotulo("Toque num item para ver.", 20, Color(0.8, 0.75, 0.65)))
		return
	if it.get("eq", false):
		_detalhe_equip(det, it, sel_lista == "mochila")
		if sel_lista == "mochila":
			col3.add_child(_botao("Equipar", func():
				var slot_v := E.slot_do_base(String(it.base))
				E.equipar_da_mochila(sel)
				jogo.heroi.vestir(E.s.equip)
				_festa_vestir(slot_v)
				sel = -1
				refazer()))
			var dm := E.desmonte(it)
			var partes := []
			for k in dm:
				partes.append("%d %s" % [int(dm[k]), D.ITENS[k].nome if D.ITENS.has(k) else k])
			col3.add_child(_rotulo("Desmontar dá: " + ", ".join(partes), 15, Color(0.8, 0.75, 0.65)))
			col3.add_child(_botao("Desmontar", func():
				var r := E.desmontar(sel)
				if not r.is_empty():
					jogo.som("forja", 1.3)
					E.aviso("Desmontado: +%d Essência" % int(r.get("essencia", 0)), Color(0.5, 0.85, 1.0))
				sel = -1
				refazer()))
			if E.slot_do_base(String(it.base)) == "arma":
				var custo_t := _custo_transformar(it)
				var gt := HFlowContainer.new()
				col3.add_child(_rotulo("Transformar arma (%d ouro, %d Pedra Rúnica):" % [custo_t, 1 + int(it.rar) / 2], 15, Color(0.8, 0.75, 0.65)))
				col3.add_child(gt)
				for nb in ["espada", "montante", "adagas", "cajado"]:
					if nb == String(it.base):
						continue
					var bt := _botao(D.NOME_BASE[nb], _transformar_arma.bind(sel, nb), int(E.s.ouro) >= custo_t and E.qtd_total("runa") >= 1 + int(it.rar) / 2)
					bt.custom_minimum_size = Vector2(100, 44)
					gt.add_child(bt)
			col3.add_child(_botao("Jogar fora", func():
				E.s.mochila.remove_at(sel)
				sel = -1
				refazer()))
		else:
			col3.add_child(_botao("Tirar", func():
				E.desequipar(sel_lista.substr(6))
				jogo.heroi.vestir(E.s.equip)
				sel = -1
				refazer()))
	else:
		var d: Dictionary = D.ITENS.get(it.id, {})
		_icone_grande(det, it)
		det.add_child(_rotulo(d.get("nome", it.id), 26, d.get("cor", TEXTO)))
		det.add_child(_rotulo("Quantidade: %d" % int(it.q), 20))
		det.add_child(_rotulo(_descricao(it.id), 19, Color(0.85, 0.8, 0.7)))
		if d.get("tipo", "") == "poc":
			col3.add_child(_botao("Usar", func():
				jogo.usar_item(it.id)
				refazer()))
		col3.add_child(_botao("Jogar fora", func():
			E.s.mochila.remove_at(sel)
			sel = -1
			refazer()))

# ================= descanso (tempo fora do jogo) =================
func _j_descanso() -> void:
	var v := _painel("Bem-vinda de volta!", 640.0, 340.0)
	var fora: int = int(dados.get("fora", 0))
	v.add_child(_rotulo("Você ficou fora %dh %02dmin. Enquanto isso, a Yukmei treinou sozinha%s:" % [fora / 60, fora % 60, " (conta no máximo 8 h)" if fora > 480 else ""], 20))
	var fd := HBoxContainer.new()
	fd.alignment = BoxContainer.ALIGNMENT_CENTER
	fd.add_theme_constant_override("separation", 14)
	v.add_child(fd)
	fd.add_child(_tile("pocao_xp", "+%d" % int(dados.get("xp", 0)), "experiência", null, Color(0.75, 0.6, 1.0), Vector2(170, 140)))
	fd.add_child(_tile("passe_forja", "+%d" % int(dados.get("ouro", 0)), "ouro", null, Color(1, 0.85, 0.35), Vector2(170, 140)))
	if int(dados.get("niveis", 0)) > 0:
		fd.add_child(_tile("poderoso", "+%d nível(is)" % int(dados.niveis), "agora nível %d" % int(E.s.nivel), null, Color(0.6, 1.0, 0.6), Vector2(170, 140)))
	var b := _botao("Continuar", func():
		if E.diario_pronto():
			abrir("diario")
		else:
			fechar())
	b.custom_minimum_size = Vector2(0, 56)
	v.add_child(b)

# ================= prêmio diário =================
# fala da história (quem começa a missão nova)
const COR_FALA := {"Tomás": Color(0.55, 0.75, 1.0), "Selene": Color(0.75, 0.6, 1.0), "Brunilda": Color(1.0, 0.6, 0.35),
	"Otávio": Color(1.0, 0.85, 0.35), "Íris": Color(0.55, 0.95, 0.6), "Marta": Color(1.0, 0.65, 0.75)}
const PAPEL_FALA := {"Tomás": "guarda da vila", "Selene": "alquimista", "Brunilda": "ferreira", "Otávio": "mercador", "Íris": "batedora", "Marta": "moradora"}
# rosto de quem fala: o próprio morador, de perto, numa janelinha 3D
const APARENCIA_FALA := {
	"Brunilda": ["Superhero_Female_FullBody", "Female_Peasant", ["Hair_Buns", "Eyebrows_Female"], Color(0.42, 0.26, 0.16)],
	"Otávio": ["Superhero_Male_FullBody", "Male_Peasant", ["Hair_Beard", "Hair_Buzzed", "Eyebrows_Regular"], Color(0.3, 0.2, 0.12)],
	"Selene": ["Superhero_Female_FullBody", "Female_Ranger", ["Hair_Long", "Eyebrows_Female"], Color(0.92, 0.78, 0.5)],
	"Tomás": ["Superhero_Male_FullBody", "Male_Ranger", ["Hair_SimpleParted", "Eyebrows_Regular"], Color(0.12, 0.1, 0.08)],
	"Íris": ["Superhero_Female_FullBody", "Female_Ranger", ["Hair_Buns", "Eyebrows_Female"], Color(0.1, 0.08, 0.07)],
	"Marta": ["Superhero_Female_FullBody", "Female_Peasant", ["Hair_Long", "Eyebrows_Female"], Color(0.18, 0.12, 0.1)],
	"Brenna": D.MODELO_MONSTRO.merc_brenna.humano,
	"Odo": D.MODELO_MONSTRO.merc_odo.humano,
}
func _retrato(quem: String) -> Control:
	var caixa := SubViewportContainer.new()
	caixa.custom_minimum_size = Vector2(190, 210)
	caixa.stretch = true
	var vp := SubViewport.new()
	vp.own_world_3d = true
	vp.transparent_bg = true
	vp.msaa_3d = Viewport.MSAA_2X
	caixa.add_child(vp)
	var ap: Array = APARENCIA_FALA.get(quem, [])
	if ap.is_empty():
		return caixa
	var n = Npc.new()
	vp.add_child(n)
	n.montar(ap[0], ap[1], ap[2], ap[3], ap[4] if ap.size() > 4 else Color(1, 1, 1))
	var cam := Camera3D.new()
	cam.fov = 30.0
	vp.add_child(cam)
	cam.position = Vector3(0.25, 1.62, 1.35)
	cam.look_at_from_position(cam.position, Vector3(0, 1.5, 0))
	var luz := DirectionalLight3D.new()
	luz.rotation_degrees = Vector3(-30, 35, 0)
	luz.light_energy = 1.2
	vp.add_child(luz)
	var amb := WorldEnvironment.new()
	amb.environment = Environment.new()
	amb.environment.background_mode = Environment.BG_CLEAR_COLOR
	amb.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	amb.environment.ambient_light_color = Color(0.75, 0.7, 0.65)
	amb.environment.ambient_light_energy = 0.7
	vp.add_child(amb)
	return caixa

func _j_dialogo() -> void:
	var p := PanelContainer.new()
	raiz.add_child(p)
	var tela := get_viewport_rect().size
	var larg: float = minf(1000.0, tela.x - 40)
	p.position = Vector2((tela.x - larg) * 0.5, tela.y - 300)
	p.size = Vector2(larg, 270)
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 16)
	p.add_child(hb)
	var quem: String = dados.get("quem", "")
	hb.add_child(_retrato(quem))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hb.add_child(v)
	var topo := HBoxContainer.new()
	v.add_child(topo)
	topo.add_child(_rotulo(quem, 30, COR_FALA.get(quem, OURO)))
	topo.add_child(_rotulo("  " + PAPEL_FALA.get(quem, ""), 20, Color(0.75, 0.7, 0.6)))
	var tx := _rotulo(String(dados.get("texto", "")), 23)
	tx.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tx.custom_minimum_size = Vector2(larg - 250, 110)
	v.add_child(tx)
	var m: Dictionary = E.missao_atual()
	var baixo := HBoxContainer.new()
	v.add_child(baixo)
	var mt := _rotulo("Missão: " + String(m.get("t", "")), 19, OURO)
	mt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	baixo.add_child(mt)
	var b := _botao("Vamos lá", fechar)
	b.custom_minimum_size = Vector2(180, 50)
	baixo.add_child(b)

# ================= memória de Aldren (texto achado no mundo) =================
func _j_memoria() -> void:
	var v := _painel("Memória de Aldren · %d de 5" % int(dados.get("n", 1)), 860, 360)
	var tx := _rotulo("“%s”" % String(dados.get("texto", "")), 24, Color(0.9, 0.85, 1.0))
	tx.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tx.custom_minimum_size = Vector2(800, 0)
	v.add_child(tx)
	v.add_child(_rotulo("+1 Essência Arcana", 18, Color(0.6, 1.0, 0.6)))
	if String(dados.get("extra", "")) != "":
		v.add_child(_rotulo(String(dados.extra), 20, OURO))
	v.add_child(_rotulo("As memórias já lidas ficam no Mapa deste mundo.", 17, Color(0.75, 0.7, 0.6)))

# ================= Roda da Fortuna =================
var _roda_ang := 0.0
var _roda_girando := false
func _j_roda() -> void:
	var v := _painel("Roda da Fortuna", 900, 640)
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 24)
	v.add_child(hb)
	var c := Control.new()
	c.custom_minimum_size = Vector2(470, 470)
	hb.add_child(c)
	c.draw.connect(_roda_desenhar.bind(c))
	var dir := VBoxContainer.new()
	dir.add_theme_constant_override("separation", 12)
	dir.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hb.add_child(dir)
	var preco := E.roda_preco()
	var info := "Um giro grátis por dia." if preco == 0 else ("Giros de hoje acabaram. Volte amanhã!" if preco < 0 else "Próximo giro: %d ouro" % preco)
	dir.add_child(_rotulo(info, 22, OURO))
	var res := _rotulo(String(dados.get("res", "")), 24, Color(0.6, 1.0, 0.6))
	res.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	res.custom_minimum_size = Vector2(330, 60)
	var b := _botao("Girar!" if preco == 0 else ("Girar (%d ouro)" % preco if preco > 0 else "Volte amanhã"), func():
		if _roda_girando:
			return
		var r := E.girar_roda()
		if r.is_empty():
			return
		_roda_girando = true
		jogo.som("clique")
		var n: int = E.RODA.size()
		var passo := TAU / n
		# a seta fica em cima: a fatia i precisa parar centrada em -PI/2
		var alvo := -PI * 0.5 - (float(r[0]) + 0.5) * passo + randf_range(-0.35, 0.35) * passo
		var atual := fposmod(_roda_ang, TAU)
		var fim := _roda_ang - atual + TAU * 5.0 + fposmod(alvo, TAU)
		var tw := create_tween()
		tw.tween_method(func(a): _roda_ang = a; if is_instance_valid(c): c.queue_redraw(), _roda_ang, fim, 3.2).set_trans(Tween.TRANS_QUART).set_ease(Tween.EASE_OUT)
		tw.tween_callback(func():
			_roda_girando = false
			jogo.som("bau")
			if janela == "roda":
				abrir("roda", {"res": "Você ganhou: " + String(r[1])})), preco >= 0 and int(E.s.ouro) >= preco)
	b.custom_minimum_size = Vector2(300, 70)
	dir.add_child(b)
	dir.add_child(res)
	# prêmios em figurinhas (nada de lista escrita)
	var gp := GridContainer.new()
	gp.columns = 4
	gp.add_theme_constant_override("h_separation", 6)
	gp.add_theme_constant_override("v_separation", 6)
	dir.add_child(gp)
	for f in E.RODA:
		var cx := PanelContainer.new()
		cx.custom_minimum_size = Vector2(84, 84)
		cx.add_theme_stylebox_override("panel", _moldura((f[1] as Color).darkened(0.1), Color(0.12, 0.11, 0.1, 0.95), 2))
		gp.add_child(cx)
		var cc := VBoxContainer.new()
		cc.alignment = BoxContainer.ALIGNMENT_CENTER
		cc.add_theme_constant_override("separation", 0)
		cx.add_child(cc)
		var ir := TextureRect.new()
		var rt: Array = _roda_tex(f)
		ir.texture = rt[0]
		ir.modulate = rt[1]
		ir.custom_minimum_size = Vector2(44, 44)
		ir.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ir.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		cc.add_child(ir)
		var q := int(f[4])
		var lq := _rotulo(("%d" % int(float(q) * (1.0 + float(E.s.nivel) / 10.0)) if String(f[3]) == "ouro" else "×%d" % q), 14, Color(1, 0.9, 0.6))
		lq.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		cc.add_child(lq)
	dir.add_child(_rotulo("Giros extras por dia: %d (preço sobe a cada giro)" % E.RODA_EXTRAS, 16, Color(0.75, 0.7, 0.6)))

func _roda_tex(f: Array) -> Array:
	if String(f[3]) == "ouro":
		return [load("res://icones/passe_forja.png"), Color(1, 1, 1)]
	if String(f[3]) == "gema":
		return E.icone_item("gema_esmeralda_1")
	return E.icone_item(String(f[3]))

func _roda_desenhar(c: Control) -> void:
	var ctr := c.size * 0.5
	var raio: float = minf(c.size.x, c.size.y) * 0.5 - 14.0
	var n: int = E.RODA.size()
	var passo := TAU / n
	c.draw_circle(ctr, raio + 12, Color(0.35, 0.22, 0.12))
	c.draw_circle(ctr, raio + 6, Color(0.86, 0.72, 0.42))
	for i in n:
		var a0 := _roda_ang + i * passo
		var pts := PackedVector2Array([ctr])
		for k in 17:
			var a := a0 + passo * k / 16.0
			pts.append(ctr + Vector2(cos(a), sin(a)) * raio)
		var cor: Color = E.RODA[i][1]
		c.draw_colored_polygon(pts, cor.darkened(0.15 if i % 2 else 0.0))
		c.draw_line(ctr, ctr + Vector2(cos(a0), sin(a0)) * raio, Color(0.25, 0.15, 0.08), 3.0, true)
		var am := a0 + passo * 0.5
		var tp := ctr + Vector2(cos(am), sin(am)) * raio * 0.58
		var fonte := get_theme_default_font()
		var t: String = ["Ouro", "Vida ×3", "Essência ×3", "Bolsa", "Gema", "Mana ×3", "Elixir XP", "Runa"][i] if n == 8 else String(E.RODA[i][0])
		# figurinha do prêmio em pé, com sombra redonda atrás
		var rt: Array = _roda_tex(E.RODA[i])
		if rt[0] != null:
			c.draw_circle(tp, 33, Color(0, 0, 0, 0.28))
			c.draw_texture_rect(rt[0], Rect2(tp - Vector2(30, 30), Vector2(60, 60)), false, rt[1])
		var tl := ctr + Vector2(cos(am), sin(am)) * raio * 0.88
		c.draw_set_transform(tl, am + PI * 0.5 if sin(am) < 0 else am - PI * 0.5)
		c.draw_string_outline(fonte, Vector2(-60, 5), t, HORIZONTAL_ALIGNMENT_CENTER, 120, 14, 4, Color(0, 0, 0, 0.8))
		c.draw_string(fonte, Vector2(-60, 5), t, HORIZONTAL_ALIGNMENT_CENTER, 120, 14, Color(1, 1, 1))
		c.draw_set_transform(Vector2.ZERO)
		c.draw_circle(ctr + Vector2(cos(a0), sin(a0)) * (raio + 6), 5, Color(1, 0.95, 0.7))
	c.draw_circle(ctr, 30, Color(0.35, 0.22, 0.12))
	c.draw_circle(ctr, 22, Color(0.86, 0.72, 0.42))
	# seta em cima
	var s := ctr + Vector2(0, -raio - 4)
	c.draw_colored_polygon(PackedVector2Array([s + Vector2(-18, -26), s + Vector2(18, -26), s + Vector2(0, 14)]), Color(0.9, 0.15, 0.15))
	c.draw_polyline(PackedVector2Array([s + Vector2(-18, -26), s + Vector2(18, -26), s + Vector2(0, 14), s + Vector2(-18, -26)]), Color(0.3, 0.05, 0.05), 3.0, true)

# ================= amizade com um morador =================
func _j_morador() -> void:
	var quem: String = dados.get("quem", "")
	var a: Dictionary = D.AMIZADE.get(quem, {})
	if a.is_empty():
		return
	var p := PanelContainer.new()
	raiz.add_child(p)
	var tela := get_viewport_rect().size
	var larg: float = minf(1040.0, tela.x - 40)
	var alt: float = minf(470.0, tela.y - 30)
	p.position = Vector2((tela.x - larg) * 0.5, tela.y - alt - 12)
	p.size = Vector2(larg, alt)
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 16)
	p.add_child(hb)
	var esq := VBoxContainer.new()
	hb.add_child(esq)
	esq.add_child(_retrato(quem))
	var c := E.coracoes(quem)
	esq.add_child(_coracoes(c))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hb.add_child(v)
	var topo := HBoxContainer.new()
	v.add_child(topo)
	var nm := _rotulo(quem, 30, COR_FALA.get(quem, OURO))
	topo.add_child(nm)
	var pp := _rotulo("  " + PAPEL_FALA.get(quem, "") + " · amizade %d/10" % c, 20, Color(0.75, 0.7, 0.6))
	pp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(pp)
	topo.add_child(_botao("Fechar", fechar))
	var fala: String = dados.get("fala", "")
	if fala == "":
		fala = String(a.oi[(int(E.s.get("amizade", {}).get(quem, 0)) + Time.get_date_dict_from_system().day) % a.oi.size()])
	var tx := _rotulo("“%s”" % fala, 22)
	tx.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tx.custom_minimum_size = Vector2(larg - 260, 0)
	v.add_child(tx)
	var b: float = float(a.bonus[1])
	v.add_child(_rotulo("Amizade dá: +%s%% %s com 5 corações, +%s%% com 10. Agora: +%s%%" % [_num_c(b * 0.5), a.nome_bonus, _num_c(b), _num_c(E.amizade_bonus(quem))], 17, Color(0.6, 1.0, 0.6)))
	if E.presente_hoje(quem):
		v.add_child(_rotulo("Já ganhou um presente seu hoje. Volte amanhã!", 19, Color(0.85, 0.8, 0.7)))
		return
	if c >= 10:
		v.add_child(_rotulo("Amizade máxima! Ainda dá para presentear por carinho.", 18, OURO))
	v.add_child(_rotulo("Dar um presente (um por dia):", 19, OURO))
	var itens := []
	var vistos := {}
	for it in E.s.mochila:
		var id: String = it.get("id", "")
		if id == "" or it.get("eq", false) or vistos.has(id) or not D.ITENS.has(id):
			continue
		vistos[id] = true
		itens.append([E.gosto(quem, id), id])
	itens.sort_custom(func(x, y): return x[0] > y[0])
	var l := _rolagem(v)
	if itens.is_empty():
		l.add_child(_rotulo("A mochila não tem nada para dar.", 18, Color(0.8, 0.75, 0.65)))
	l.add_child(_rotulo("Toque no presente para dar. Verde: gosta · Dourado: ADORA.", 16, Color(0.8, 0.75, 0.65)))
	var gp := _grade_simples(l, 7)
	for x in itens.slice(0, 21):
		var cel := _celula({"id": x[1], "q": E.qtd_total(x[1])}, _dar_presente.bind(quem, String(x[1])), x[0] > 0, 78, ["", "gosta", "ADORA"][x[0]], [TEXTO, Color(0.6, 1.0, 0.6), OURO][x[0]])
		cel.tooltip_text = D.ITENS[x[1]].nome
		if x[0] == 2:
			cel.add_theme_stylebox_override("normal", _moldura(OURO, Color(0.28, 0.22, 0.08, 0.95), 3))
		elif x[0] == 1:
			cel.add_theme_stylebox_override("normal", _moldura(Color(0.5, 0.95, 0.5), Color(0.12, 0.2, 0.1, 0.95), 2))
		gp.add_child(cel)

func _num_c(x: float) -> String:
	return str(int(x)) if is_equal_approx(x, roundf(x)) else "%.1f" % x

func _coracoes(c: int) -> Control:
	var d := Control.new()
	d.custom_minimum_size = Vector2(190, 44)
	d.draw.connect(func():
		for k in 10:
			var cx := 10.0 + (k % 5) * 36.0 + 8.0
			var cy := 6.0 + (k / 5) * 20.0
			var cheio := k < c
			var cor := Color(1.0, 0.35, 0.45) if cheio else Color(0.35, 0.3, 0.3)
			var pts := PackedVector2Array()
			for i in 24:
				var ang := TAU * i / 24.0
				var hx := 16.0 * pow(sin(ang), 3)
				var hy := -(13.0 * cos(ang) - 5.0 * cos(2 * ang) - 2.0 * cos(3 * ang) - cos(4 * ang))
				pts.append(Vector2(cx + hx * 0.5 + 8.0, cy + hy * 0.5 + 8.0))
			d.draw_colored_polygon(pts, cor)
			d.draw_polyline(pts + PackedVector2Array([pts[0]]), Color(0.1, 0.05, 0.05), 1.2))
	return d

func _dar_presente(quem: String, id: String) -> void:
	var r := E.dar_presente(quem, id)
	if r.is_empty():
		return
	var a: Dictionary = D.AMIZADE[quem]
	var fala: String = a.adorou if r[0] == 2 else (a.obrigada if r[0] == 1 else "Obrigada pela lembrança!" if quem in ["Brunilda", "Selene", "Marta"] else "Obrigado pela lembrança!")
	jogo.som("bau" if r[0] == 2 else "pegar", 1.2)
	if r[1]:
		var c := E.coracoes(quem)
		var ouro := int(D.ouro_monstro(int(E.s.nivel)) * 20.0 * c)
		E.s.ouro = int(E.s.ouro) + ouro
		E.dar_item("essencia", 1 + c / 3)
		if c == 5 or c == 10:
			E.dar_item("runa", 1 if c == 5 else 3)
		E.aviso("%s: amizade %d/10! Presente de volta: %d ouro e essência%s" % [quem, c, ouro, " e pedra rúnica" if c == 5 or c == 10 else ""], Color(1, 0.55, 0.65))
		if c == 5 or c == 10:
			jogo.hud.faixa("AMIZADE COM %s" % quem.to_upper(), "%d corações · +%s%% %s" % [c, _num_c(E.amizade_bonus(quem)), a.nome_bonus], Color(1, 0.55, 0.65))
	E.salvar()
	abrir("morador", {"quem": quem, "fala": fala})

func _j_tarefas() -> void:
	var v := _painel("Tarefas do dia", 940.0, 520.0)
	var c = jogo.construcao
	v.add_child(_rotulo("Três pedidos que trocam todo dia. Cada um dá ouro, experiência e uma poção; os três juntos dão uma ametista.", 18, Color(0.85, 0.95, 0.75)))
	var l: Array = c.tarefas_do_dia()
	for i in l.size():
		var t: Dictionary = l[i]
		var feito: int = c.tarefa_feito(t)
		var pronto: bool = feito >= int(t.n)
		var cx := PanelContainer.new()
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(0.16, 0.22, 0.12, 0.95) if pronto and not bool(t.pego) else Color(0.12, 0.11, 0.1, 0.9)
		sb.border_color = Color(0.55, 1.0, 0.55) if pronto and not bool(t.pego) else Color(0.4, 0.35, 0.25)
		sb.set_border_width_all(2)
		sb.set_corner_radius_all(10)
		sb.content_margin_left = 12
		sb.content_margin_right = 12
		sb.content_margin_top = 6
		sb.content_margin_bottom = 6
		cx.add_theme_stylebox_override("panel", sb)
		v.add_child(cx)
		var h := HBoxContainer.new()
		h.add_theme_constant_override("separation", 16)
		cx.add_child(h)
		var ic := TextureRect.new()
		var arq := "res://icones/%s.png" % String(t.get("ic", "tomo"))
		ic.texture = load(arq) if ResourceLoader.exists(arq) else null
		ic.custom_minimum_size = Vector2(72, 72)
		ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		h.add_child(ic)
		var col := VBoxContainer.new()
		col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		col.alignment = BoxContainer.ALIGNMENT_CENTER
		h.add_child(col)
		col.add_child(_rotulo(String(t.txt), 22, Color(0.6, 0.6, 0.6) if bool(t.pego) else TEXTO))
		var barra := ProgressBar.new()
		barra.max_value = int(t.n)
		barra.value = feito
		barra.show_percentage = false
		barra.custom_minimum_size = Vector2(0, 14)
		var fb := StyleBoxFlat.new()
		fb.bg_color = Color(0.45, 0.85, 0.4)
		fb.set_corner_radius_all(6)
		barra.add_theme_stylebox_override("fill", fb)
		col.add_child(barra)
		col.add_child(_rotulo("%d de %d" % [feito, int(t.n)], 16, Color(0.8, 0.75, 0.65)))
		var b := _botao("Pego" if bool(t.pego) else ("Pegar prêmio" if pronto else "Fazendo"), func():
			if c.pegar_tarefa(i):
				refazer(), pronto and not bool(t.pego))
		b.custom_minimum_size = Vector2(200, 60)
		h.add_child(b)
	v.add_child(_rotulo("Novas tarefas amanhã.", 16, Color(0.6, 0.85, 0.6)))

# ================= coleção da ilha: álbum do que já achou (2026-12-17) =================
func _j_colecao() -> void:
	var v := _painel("Coleção da ilha", 1180.0, 660.0)
	var cc: Array = jogo.construcao.colecao_conta()
	v.add_child(_rotulo("Tudo que cai na mochila pela primeira vez, e cada bicho que vira amigo, acende aqui. Página completa dá ouro, experiência e uma ametista.  Achados: %d de %d" % [cc[0], cc[1]], 18, Color(0.85, 0.95, 0.75)))
	var c := _rolagem(v)
	var premios: Dictionary = E.s.get("colecao_premios", {})
	for pg in DLV.COLECAO:
		var lista: Array = pg[2]
		var achados := lista.filter(func(i): return jogo.construcao.colecao_tem(i)).size()
		var completa: bool = premios.has(String(pg[0]))
		c.add_child(_rotulo("%s  ·  %d de %d%s" % [pg[0], achados, lista.size(), "  ·  completa!" if completa else ""], 24, Color(1.0, 0.85, 0.4) if completa else OURO))
		var grade := GridContainer.new()
		grade.columns = 5
		grade.add_theme_constant_override("h_separation", 10)
		grade.add_theme_constant_override("v_separation", 10)
		c.add_child(grade)
		for id in lista:
			var tem: bool = jogo.construcao.colecao_tem(id)
			var cartao := PanelContainer.new()
			cartao.custom_minimum_size = Vector2(205, 0)
			cartao.add_theme_stylebox_override("panel", _moldura(Color(0.75, 0.6, 0.3) if tem else Color(0.28, 0.25, 0.22), Color(0.1, 0.09, 0.08, 0.95), 2))
			grade.add_child(cartao)
			var cv := VBoxContainer.new()
			cv.add_theme_constant_override("separation", 2)
			cartao.add_child(cv)
			var ic: Array = E.icone_item(id) if D.ITENS.has(id) else [load("res://icones/%s.png" % id) if ResourceLoader.exists("res://icones/%s.png" % id) else null, Color.WHITE]
			var fig := TextureRect.new()
			fig.texture = ic[0]
			fig.custom_minimum_size = Vector2(180, 84)
			fig.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			fig.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			fig.modulate = ic[1] if tem else Color(0, 0, 0, 0.7)
			cv.add_child(fig)
			var nome: String = (D.ITENS[id].nome if D.ITENS.has(id) else String(DLV.COLECAO_NOMES.get(id, id))) if tem else "???"
			var rn := _rotulo(nome, 17, TEXTO if tem else Color(0.55, 0.55, 0.55))
			rn.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			rn.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
			rn.custom_minimum_size = Vector2(185, 0)
			cv.add_child(rn)
			if not tem:
				var rd := _rotulo(String(DLV.COLECAO_DICA.get(id, "")), 13, Color(0.75, 0.7, 0.6))
				rd.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
				rd.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
				rd.custom_minimum_size = Vector2(185, 0)
				cv.add_child(rd)

func _j_diario() -> void:
	var v := _painel("Prêmio do dia", 1000.0, 430.0)
	var pego: Array = dados.get("pego", [])
	var d: Dictionary = E.s.get("diario", {})
	var seq_hoje: int = int(pego[0]) if not pego.is_empty() else 0
	v.add_child(_rotulo("Entre todo dia: o prêmio cresce até o 7º dia e depois recomeça. Perder um dia volta ao 1º." if pego.is_empty()
		else "Dia %d de 7! +%d de ouro e os itens abaixo." % [seq_hoje, int(pego[1])], 20, OURO if not pego.is_empty() else TEXTO))
	var linha := HBoxContainer.new()
	linha.add_theme_constant_override("separation", 10)
	v.add_child(linha)
	var proximo := 1
	if not pego.is_empty():
		proximo = seq_hoje
	else:
		var ontem := Time.get_date_string_from_unix_time(int(Time.get_unix_time_from_system()) - 86400)
		proximo = (int(d.get("seq", 0)) % 7) + 1 if String(d.get("dia", "")) == ontem else 1
	for i in 7:
		var cx := PanelContainer.new()
		cx.custom_minimum_size = Vector2(128, 190)
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(0.24, 0.19, 0.12, 0.96) if i + 1 == proximo else Color(0.1, 0.085, 0.07, 0.92)
		sb.border_color = CREME if i + 1 == proximo else BORDA
		sb.set_border_width_all(3 if i + 1 == proximo else 1)
		sb.set_corner_radius_all(10)
		cx.add_theme_stylebox_override("panel", sb)
		linha.add_child(cx)
		var c := VBoxContainer.new()
		c.alignment = BoxContainer.ALIGNMENT_CENTER
		cx.add_child(c)
		var p: Array = E.PREMIO_DIA[i]
		var rt := _rotulo("Dia %d" % (i + 1), 20, OURO if i + 1 == proximo else TEXTO)
		rt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		c.add_child(rt)
		var k: String = p[1].keys()[0]
		_icone_grande(c, k, 64)
		var ri := _rotulo("%s x%d" % [D.ITENS[k].nome, int(p[1][k])], 15)
		ri.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		ri.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		c.add_child(ri)
		var ro := _rotulo("%d ouro" % int(float(p[0]) * (1.0 + float(E.s.nivel) / 20.0)), 15, Color(1, 0.85, 0.35))
		ro.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		c.add_child(ro)
		if i + 1 < proximo or (not pego.is_empty() and i + 1 == proximo):
			cx.modulate = Color(0.6, 1.0, 0.6) if i + 1 == proximo else Color(0.6, 0.6, 0.6)
	var b := _botao("Pegar prêmio" if pego.is_empty() else "Continuar", func():
		if pego.is_empty():
			var r := E.pegar_diario()
			jogo.som("moedas")
			abrir("diario", {"pego": r})
		else:
			fechar())
	b.custom_minimum_size = Vector2(0, 60)
	v.add_child(b)

# ================= conquistas =================
func _usar_titulo(id: String) -> void:
	E.s["titulo"] = id
	jogo.heroi.por_titulo(E.titulo_nome())
	E.mexeu()
	jogo.som("clique")
	refazer()

func _j_conquistas() -> void:
	var v := _painel("Conquistas (%d/%d)" % [E.s.conquistas.size(), D.CONQUISTAS.size()], 1220, 650)
	v.add_child(_rotulo("Glória: cada conquista recebida dá +0,4%% de ataque, vida e defesa (agora +%s%%). Uma conquista recebida pode virar seu título." % ("%.1f" % (E.s.conquistas.size() * 0.4)).replace(".", ","), 17, Color(0.85, 0.8, 0.7)))
	var c := _rolagem(v)
	var g := _grade_simples(c, 3)
	# prontas primeiro, depois as em andamento, por último as recebidas
	var ordem: Array = D.CONQUISTAS.duplicate()
	var peso := func(cq) -> int:
		if E.s.conquistas.has(cq[0]):
			return 2
		return 0 if E.progresso_conquista(cq) >= int(cq[3]) else 1
	ordem.sort_custom(func(x, y): return peso.call(x) < peso.call(y))
	for cq in ordem:
		var feita: bool = E.s.conquistas.has(cq[0])
		var prog := E.progresso_conquista(cq)
		var pronta: bool = not feita and prog >= int(cq[3])
		var pc := PanelContainer.new()
		pc.custom_minimum_size = Vector2(380, 0)
		pc.add_theme_stylebox_override("panel", _moldura(Color(0.5, 1.0, 0.5) if pronta else (OURO if feita else Color(0.42, 0.35, 0.26)), Color(0.12, 0.1, 0.08, 0.96), 3 if pronta else 2))
		g.add_child(pc)
		var cv := VBoxContainer.new()
		cv.add_theme_constant_override("separation", 4)
		pc.add_child(cv)
		var linha := HBoxContainer.new()
		linha.add_theme_constant_override("separation", 8)
		cv.add_child(linha)
		linha.add_child(_medalha(String(cq[2]), feita, pronta))
		var info := VBoxContainer.new()
		info.add_theme_constant_override("separation", 0)
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		linha.add_child(info)
		info.add_child(_rotulo(String(cq[1]), 19, OURO if not feita else Color(0.55, 0.8, 0.5)))
		var ds := _rotulo("%s  ·  %d/%d" % [D.NOME_TIPO_CONQ[cq[2]] % int(cq[3]), min(prog, int(cq[3])), int(cq[3])], 14, Color(0.85, 0.8, 0.7))
		ds.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		ds.custom_minimum_size = Vector2(280, 0)
		info.add_child(ds)
		var bp := ProgressBar.new()
		bp.custom_minimum_size = Vector2(0, 8)
		bp.show_percentage = false
		bp.max_value = int(cq[3])
		bp.value = min(prog, int(cq[3]))
		cv.add_child(bp)
		var pr := HBoxContainer.new()
		pr.add_theme_constant_override("separation", 4)
		cv.add_child(pr)
		var ou := _tile("passe_forja", "", "", null, Color(1, 0.85, 0.35), Vector2(44, 44))
		pr.add_child(ou)
		var lo := _rotulo("%d" % int(cq[4]), 15, Color(1, 0.85, 0.35))
		lo.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		pr.add_child(lo)
		for id in cq[5]:
			if D.ITENS.has(id):
				pr.add_child(_celula({"id": id, "q": int(cq[5][id])}, func(): pass, false, 44))
		var esp := Control.new()
		esp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		pr.add_child(esp)
		if feita:
			var usando: bool = String(E.s.get("titulo", "")) == cq[0]
			var r := _botao("Tirar título" if usando else "Usar título", _usar_titulo.bind("" if usando else String(cq[0])))
			r.custom_minimum_size = Vector2(130, 44)
			if usando:
				r.add_theme_color_override("font_color", OURO)
			pr.add_child(r)
		elif pronta:
			var b := _botao("Receber", func():
				E.receber_conquista(cq)
				jogo.som("nivel")
				refazer())
			b.custom_minimum_size = Vector2(130, 44)
			pr.add_child(b)

# medalha da conquista: círculo com a figura do tipo (dourada se recebida, brilhando se pronta)
const ICONE_CONQ := {"abates": "espada", "nivel": "pocao_xp", "chefes": "reliquia_epica", "coleta": "minerio_cobre", "peixes": "lambari",
	"pratos": "ensopado", "ouro": "passe_forja", "aprimorar": "barra_ferro", "masmorra": "passe_caverna", "pets": "semente", "cavalos": "couro",
	"bestiario": "tomo", "dourados": "dourado", "lendarios": "runa_lendaria", "colheitas": "semente", "arena": "espada", "memorias": "cristal",
	"tesouros_x": "tomo", "giros_roda": "dourado", "corridas": "passe_rio", "presentes": "colar", "rivais": "espada", "esquivas": "passe_vesper",
	"luas_sangue": "alma_geada", "mundos_explorados": "passe_cristal", "cercos": "chapeu_aco", "expedicoes": "passe_forja", "ecos": "fragmento",
	"armadilhas": "botas_aco", "desafios_chefes": "reliquia_epica"}
func _medalha(tipo: String, feita: bool, pronta: bool) -> Control:
	var p := Panel.new()
	p.custom_minimum_size = Vector2(64, 64)
	var sb := StyleBoxFlat.new()
	sb.set_corner_radius_all(32)
	sb.bg_color = Color(0.35, 0.27, 0.1) if feita else (Color(0.2, 0.3, 0.15) if pronta else Color(0.14, 0.12, 0.11))
	sb.border_color = Color(1, 0.82, 0.35) if feita else (Color(0.5, 1, 0.5) if pronta else Color(0.35, 0.32, 0.3))
	sb.set_border_width_all(3)
	p.add_theme_stylebox_override("panel", sb)
	var arq := "res://icones/%s.png" % String(ICONE_CONQ.get(tipo, "dourado"))
	if ResourceLoader.exists(arq):
		var tr := TextureRect.new()
		tr.texture = load(arq)
		tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		tr.position = Vector2(12, 12)
		tr.size = Vector2(40, 40)
		tr.modulate = Color(1, 1, 1) if (feita or pronta) else Color(0.4, 0.4, 0.4, 0.8)
		p.add_child(tr)
	if pronta:
		var tw := p.create_tween().set_loops()
		tw.tween_property(p, "modulate", Color(1.4, 1.4, 1.2), 0.6)
		tw.tween_property(p, "modulate", Color(1, 1, 1), 0.6)
	return p

# ================= bestiário =================
func _j_bestiario() -> void:
	var v := _painel("Bestiário", 1200, 680)
	v.add_child(_rotulo("Cada marco de monstros derrotados dá +3% de dano e de experiência contra aquele tipo. Marcos: 25, 100, 400, 1500 e 5000.", 18, Color(0.85, 0.8, 0.7)))
	var c := _rolagem(v)
	for t in D.MUNDOS.size():
		var mu: Dictionary = D.MUNDOS[t]
		c.add_child(_rotulo(mu.nome, 24, OURO))
		var lista: Array = mu.monstros.duplicate()
		lista.append(mu.chefe)
		var grade := GridContainer.new()
		grade.columns = 6
		grade.add_theme_constant_override("h_separation", 8)
		grade.add_theme_constant_override("v_separation", 8)
		c.add_child(grade)
		for id in lista:
			var n: int = int(E.s.bestiario.get(id, 0))
			var nv := E.bestiario_nivel(id)
			var prox := 0
			for mc in D.BESTIARIO_MARCOS:
				if n < mc:
					prox = mc
					break
			var eh_chefe: bool = id == mu.chefe
			var cartao := PanelContainer.new()
			cartao.custom_minimum_size = Vector2(170, 0)
			var cor_b := Color(1, 0.6, 0.3) if eh_chefe else Color(0.45, 0.36, 0.25)
			cartao.add_theme_stylebox_override("panel", _moldura(cor_b if n > 0 else Color(0.25, 0.22, 0.2), Color(0.1, 0.09, 0.08, 0.95), 2))
			grade.add_child(cartao)
			var cv := VBoxContainer.new()
			cv.add_theme_constant_override("separation", 0)
			cartao.add_child(cv)
			var fig := TextureRect.new()
			fig.texture = _tex_monstro(id)
			fig.custom_minimum_size = Vector2(150, 110)
			fig.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			fig.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			if n == 0:
				fig.modulate = Color(0, 0, 0, 0.75)
			cv.add_child(fig)
			var nome: String = D.NOME_MONSTRO.get(id, id) if n > 0 else "???"
			var rn := _rotulo(("Chefe: " if eh_chefe and n > 0 else "") + nome, 15, (Color(1, 0.65, 0.35) if eh_chefe else TEXTO) if n > 0 else Color(0.5, 0.5, 0.5))
			rn.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			rn.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
			rn.custom_minimum_size = Vector2(150, 0)
			cv.add_child(rn)
			var ri := _rotulo("%d derrotados" % n + ("  ·  +%d%%" % int(nv * D.BESTIARIO_BONUS * 100) if nv > 0 else ""), 13, Color(0.8, 0.75, 0.65))
			ri.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			cv.add_child(ri)
			if prox > 0 and n > 0:
				var bp := ProgressBar.new()
				bp.custom_minimum_size = Vector2(140, 8)
				bp.show_percentage = false
				bp.max_value = prox
				bp.value = n
				cv.add_child(bp)

var _cache_tex_m := {}
func _tex_monstro(id: String) -> Texture2D:
	if not _cache_tex_m.has(id):
		var cam := "res://icones/monstros/%s.png" % id
		_cache_tex_m[id] = load(cam) if ResourceLoader.exists(cam) else null
	return _cache_tex_m[id]

func _descricao(id: String) -> String:
	var d: Dictionary = D.ITENS[id]
	match d.tipo:
		"gema":
			var gi := D.gema_info(id)
			return "Gema: +%s de %s na peça em que for engastada (Forja > Gemas). Junte 3 iguais para subir de nível." % [_num(gi[1], gi[2]), D.NOME_STAT.get(gi[1], gi[1])]
		"poc":
			if d.has("cura"): return "Recupera %d%% da vida." % int(d.cura * 100)
			if d.has("mana"): return "Recupera %d%% da mana." % int(d.mana * 100)
			if d.has("comida"):
				var p := []
				for k in d.comida:
					p.append("+%d%% de %s" % [int(d.comida[k]), {"atk_p": "ataque", "hp_p": "vida", "def_p": "defesa", "xp": "experiência", "regen": "regeneração"}.get(k, k)] if k != "regen" else "+%d de regeneração" % int(d.comida[k]))
				return "Prato: %s por 15 minutos. Só vale um prato por vez." % ", ".join(p)
			if d.has("mapa_x"): return "Leia num dos mundos: ele marca um X onde há um tesouro enterrado (no mapa e no minimapa). Chegue lá e a Yukmei cava sozinha. Às vezes há guardiões."
			if d.has("oleo"): return "Óleo de arma: por 10 minutos a arma ganha o poder %s (%s). Só vale um óleo por vez." % [D.PODERES[d.oleo][0], D.PODERES[d.oleo][1]]
			return "+50% de experiência por 30 minutos."
		"chave":
			return "Abre um andar da %s (Portal das Masmorras)." % D.MASMORRAS[d.tier]
	if id.begins_with("minerio"): return "Funda 3 na Forja para fazer uma barra."
	if id.begins_with("barra"): return "Usada para forjar e aprimorar equipamentos."
	if id.begins_with("madeira"): return "Usada na Forja (cabos) e na Bancada (chaves)."
	if id.begins_with("frag"): return "Cai dos monstros deste mundo. Forja equipamentos e chaves de masmorra."
	if id == "essencia": return "Aprimora equipamentos na Forja."
	if id == "runa": return "Para aprimorar acima de +10 e reforjar atributos."
	if id.begins_with("peixe"): return "Pesque no cais da vila. Vira prato na Alquimia e cozinha, ou vende na loja."
	return "Ingrediente de alquimia."

func _item_sel():
	if sel < 0:
		return null
	if sel_lista.begins_with("equip:"):
		return E.s.equip.get(sel_lista.substr(6))
	var lista: Array = E.s.mochila if sel_lista == "mochila" else E.s.bau
	return lista[sel] if sel < lista.size() else null

func _ordenar(lista: Array) -> void:
	lista.sort_custom(func(a, b):
		var ea: bool = a.get("eq", false)
		var eb: bool = b.get("eq", false)
		if ea != eb:
			return ea
		if ea:
			return E.poder_item(a) > E.poder_item(b)
		return String(a.id) < String(b.id))

# ================= herói =================
func _j_heroi() -> void:
	var v := _painel("Yukmei · Nível %d" % E.s.nivel, 1260, 690)
	var barra := HBoxContainer.new()
	barra.add_theme_constant_override("separation", 10)
	v.add_child(barra)
	var np := E.conquistas_prontas()
	for bt in [["Habilidades", "habilidades"], ["Bestiário", "bestiario"], ["Conquistas" + (" (%d!)" % np if np > 0 else ""), "conquistas"], ["Talentos" + (" (%d!)" % (E.talento_pontos() - E.talento_gastos()) if E.talento_pontos() > E.talento_gastos() else ""), "talentos"], ["Relíquias", "reliquias"], ["Aparência", "aparencia"], ["Estatísticas", "estatisticas"]]:
		var nome_j: String = bt[1]
		var b := _botao(bt[0], func(): abrir(nome_j))
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var ic_b: String = {"habilidades": "res://icones/hab/furia.svg", "bestiario": "res://icones/tomo.png", "conquistas": "res://icones/reliquia_epica.png",
			"talentos": "res://icones/hab/poderoso.svg", "reliquias": "res://icones/runa_lendaria.png", "aparencia": "res://icones/colar.png", "estatisticas": "res://icones/pocao_xp.png"}.get(nome_j, "")
		if ic_b != "" and ResourceLoader.exists(ic_b):
			b.icon = load(ic_b)
			b.expand_icon = true
			b.add_theme_constant_override("icon_max_width", 30)
			b.custom_minimum_size.y = 56
		if nome_j == "conquistas" and np > 0:
			b.add_theme_color_override("font_color", Color(1, 0.85, 0.35))
		barra.add_child(b)
	var h := HBoxContainer.new()
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	h.add_theme_constant_override("separation", 18)
	v.add_child(h)
	h.add_child(_boneca())
	var c1 := _rolagem(h)
	c1.custom_minimum_size = Vector2(250, 0)
	c1.size_flags_horizontal = Control.SIZE_FILL
	var st := E.stats()
	c1.add_child(_rotulo("Atributos", 24, OURO))
	var ga := GridContainer.new()
	ga.columns = 2
	ga.add_theme_constant_override("h_separation", 6)
	ga.add_theme_constant_override("v_separation", 6)
	c1.add_child(ga)
	var cores_st := {"atk": Color(1, 0.55, 0.4), "def": Color(0.55, 0.75, 1), "hp": Color(1, 0.4, 0.45), "mp": Color(0.45, 0.6, 1), "crit": Color(1, 0.85, 0.35), "critdano": Color(1, 0.7, 0.3)}
	for k in ["atk", "def", "hp", "mp", "crit", "critdano", "vel_atk", "vel", "regen", "roubo", "xp", "ouro", "sorte"]:
		var tile := PanelContainer.new()
		var cor_t: Color = cores_st.get(k, Color(0.85, 0.8, 0.7))
		tile.add_theme_stylebox_override("panel", _moldura(cor_t.darkened(0.45), Color(0.12, 0.1, 0.08, 0.95), 2))
		tile.custom_minimum_size = Vector2(130, 0)
		ga.add_child(tile)
		var th := HBoxContainer.new()
		th.add_theme_constant_override("separation", 4)
		tile.add_child(th)
		var arq_st: String = {"atk": "res://icones/hab/atacar.svg", "def": "res://icones/chapeu_aco.png", "hp": "res://icones/pocao.png", "mp": "res://icones/pocao_mana.png",
			"crit": "res://icones/hab/golpe_fatal.svg", "critdano": "res://icones/hab/furia.svg", "vel_atk": "res://icones/hab/laminas.svg", "vel": "res://icones/botas_aco.png",
			"regen": "res://icones/hab/cura.svg", "roubo": "res://icones/hab/veneno.svg", "xp": "res://icones/pocao_xp.png", "ouro": "res://icones/passe_forja.png", "sorte": "res://icones/runa_lendaria.png"}.get(k, "")
		if ResourceLoader.exists(arq_st):
			var ist := TextureRect.new()
			ist.texture = load(arq_st)
			ist.custom_minimum_size = Vector2(30, 30)
			ist.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			ist.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			ist.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			if arq_st.ends_with(".svg"):
				ist.modulate = cor_t
			th.add_child(ist)
		var tv := VBoxContainer.new()
		tv.add_theme_constant_override("separation", -2)
		th.add_child(tv)
		var nm := _rotulo(D.NOME_STAT[k], 13, Color(0.8, 0.75, 0.65))
		nm.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		nm.custom_minimum_size = Vector2(80, 0)
		tv.add_child(nm)
		tv.add_child(_rotulo(_num(k, st.get(k, 0.0)), 20, cor_t))
	c1.add_child(_rotulo("Dano mágico extra: %d" % int(st.magia), 17))
	var c2 := _rolagem(h)
	c2.add_child(_rotulo("Pontos para distribuir: %d" % int(E.s.pontos), 24, Color(0.5, 1.0, 0.5) if E.s.pontos > 0 else OURO))
	for a in [["for", "Força", "+2 de ataque"], ["vit", "Vitalidade", "+15 de vida"], ["des", "Destreza", "+0,6 defesa e +0,08% crítico"], ["int", "Inteligência", "+2 dano mágico e +6 mana"]]:
		var linha := _cartao()
		c2.add_child(linha.get_parent())
		var ic_a: String = {"for": "atacar", "vit": "cura", "des": "evasao", "int": "magia"}[a[0]]
		var cor_a: Color = {"for": Color(1, 0.55, 0.45), "vit": Color(0.5, 1.0, 0.55), "des": Color(0.6, 0.85, 1.0), "int": Color(0.8, 0.6, 1.0)}[a[0]]
		var fig_a := _tile(ic_a, str(int(E.s.attr[a[0]])), "", null, cor_a, Vector2(70, 70))
		linha.add_child(fig_a)
		var ca := VBoxContainer.new()
		ca.alignment = BoxContainer.ALIGNMENT_CENTER
		ca.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		linha.add_child(ca)
		ca.add_child(_rotulo(String(a[1]), 20, cor_a))
		var dsc := _rotulo(String(a[2]) + " por ponto", 15, Color(0.8, 0.76, 0.68))
		dsc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		dsc.custom_minimum_size = Vector2(150, 0)
		ca.add_child(dsc)
		for n in [1, 10]:
			var b := _botao("+%d" % n, func():
				var q: int = min(n, int(E.s.pontos))
				E.s.attr[a[0]] = int(E.s.attr[a[0]]) + q
				E.s.pontos = int(E.s.pontos) - q
				E.mexeu()
				refazer(), E.s.pontos > 0)
			b.custom_minimum_size = Vector2(64, 46)
			b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			linha.add_child(b)
	var la := HBoxContainer.new()
	c2.add_child(la)
	la.add_child(_botao("Distribuir pela arma", _pontos_auto, E.s.pontos > 0))
	var gasto := 0
	for k in E.s.attr:
		gasto += int(E.s.attr[k])
	var custo_r := 200 + int(E.s.nivel) * 50
	la.add_child(_botao("Refazer (%d ouro)" % custo_r, _pontos_refazer.bind(custo_r), gasto > 0 and int(E.s.ouro) >= custo_r))
	c2.add_child(_rotulo("", 10))
	var cj := E.conjunto()
	c2.add_child(_rotulo("Conjunto %s (%d peça%s)" % [D.NOME_TIER[clampi(int(cj[0]), 0, 5)], int(cj[1]), "" if int(cj[1]) == 1 else "s"], 24, OURO))
	for b in [[3, "+8% de vida"], [5, "+10% de ataque"], [7, "+12% de defesa e +5% de crítico"]]:
		c2.add_child(_rotulo("%d peças: %s" % [b[0], b[1]], 18, Color(0.6, 1.0, 0.6) if int(cj[1]) >= b[0] else Color(0.6, 0.6, 0.6)))
	c2.add_child(_rotulo("", 10))
	c2.add_child(_rotulo("Domínio de arma (sobe derrotando monstros)", 24, OURO))
	for base_d in ["espada", "montante", "cajado", "adagas"]:
		var dn := E.dominio_nivel(base_d)
		var dxp: float = float(E.s.get("dominio", {}).get(base_d, [0, 0.0])[1])
		var txt_d := "%s: nível %d / %d  ·  +%d%% de ataque" % [D.NOME_BASE[base_d], dn, E.DOMINIO_MAX, dn]
		if dn < E.DOMINIO_MAX:
			txt_d += "  (%d%%)" % int(100.0 * dxp / E.dominio_xp_prox(dn))
		c2.add_child(_rotulo(txt_d, 20))
		var marcos_d := 0
		for mc in E.DOMINIO_MARCOS:
			if dn >= int(mc):
				marcos_d += 1
		c2.add_child(_rotulo("  Níveis 10, 25 e 50: %s cada (%d de 3)" % [E.DOMINIO_BONUS[base_d], marcos_d], 16, Color(0.6, 1.0, 0.6) if marcos_d > 0 else Color(0.6, 0.6, 0.6)))
	c2.add_child(_rotulo("", 10))
	c2.add_child(_rotulo("Coleta", 24, OURO))
	for c in [["mineracao", "Mineração"], ["corte", "Corte de árvores"], ["colheita", "Colheita de ervas"]]:
		var dado: Array = E.s.coleta[c[0]]
		c2.add_child(_rotulo("%s: nível %d  (%d%%)" % [c[1], int(dado[0]), int(100.0 * float(dado[1]) / E.xp_coleta(int(dado[0])))], 20))
	c2.add_child(_rotulo("", 10))
	c2.add_child(_rotulo("", 10))
	c2.add_child(_rotulo("Progresso", 24, OURO))
	c2.add_child(_rotulo("Monstros derrotados: %d" % int(E.s.abates), 20))
	var tt: int = int(E.s.tempo)
	c2.add_child(_rotulo("Tempo de jogo: %dh %02dmin" % [tt / 3600, (tt / 60) % 60], 20))
	if E.s.nivel >= D.NIVEL_MAX:
		c2.add_child(_rotulo("Maestria %d (+%.1f%% de ataque, vida e defesa) · próxima: %d / %d" % [int(E.s.get("mestre", 0)), int(E.s.get("mestre", 0)) * 0.5, int(E.s.get("mestre_xp", 0.0)), int(E.xp_mestre())], 20, Color(1.0, 0.85, 0.4)))
	else:
		c2.add_child(_rotulo("Experiência: %d / %d" % [int(E.s.xp), int(D.xp_proximo(E.s.nivel))], 20))
	for t in 6:
		var melhor: int = int(E.s.masmorras.get(str(t), 0))
		if melhor > 0:
			c2.add_child(_rotulo("%s: andar %d vencido" % [D.MASMORRAS[t], melhor], 18, Color(1, 0.7, 0.5)))

# ================= quadro de caçadas =================
func _j_cacadas() -> void:
	var v := _painel("Quadro de Caçadas", 1000, 640)
	var c: Dictionary = E.cacadas()
	var falta: int = int(c.gerado) + E.CACADA_HORAS * 3600 - int(Time.get_unix_time_from_system())
	var topo_c := HBoxContainer.new()
	v.add_child(topo_c)
	var rc := _rotulo("Pedidos e encomendas dos moradores. Novos em %dh %02dmin." % [falta / 3600, (falta / 60) % 60], 18, Color(0.8, 0.75, 0.65))
	rc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo_c.add_child(rc)
	topo_c.add_child(_botao("Expedições", func(): abrir("expedicoes")))
	topo_c.add_child(_botao("Mercenários", func(): abrir("mercenarios")))
	# cerco da vila
	# faixa do cerco: figura do cristal, texto e o sino
	var faixa_c := PanelContainer.new()
	v.add_child(faixa_c)
	var lc := HBoxContainer.new()
	lc.add_theme_constant_override("separation", 12)
	faixa_c.add_child(lc)
	var falta_c: int = jogo.cerco_falta()
	var pronto_c: bool = int(E.s.nivel) >= jogo.CERCO_NV and falta_c == 0
	faixa_c.add_theme_stylebox_override("panel", _moldura(Color(1, 0.5, 0.3) if pronto_c else Color(0.45, 0.36, 0.25), Color(0.22, 0.1, 0.07, 0.95) if pronto_c else Color(0.14, 0.11, 0.08, 0.95), 3 if pronto_c else 2))
	lc.add_child(_tile("cristal", "", "", null, Color(1, 0.55, 0.4) if pronto_c else Color(0.5, 0.45, 0.4), Vector2(64, 64), not pronto_c))
	var ic := VBoxContainer.new()
	ic.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ic.alignment = BoxContainer.ALIGNMENT_CENTER
	lc.add_child(ic)
	var nv_ok: bool = int(E.s.nivel) >= jogo.CERCO_NV
	ic.add_child(_rotulo("Cerco da Vila", 21, Color(1, 0.55, 0.4) if nv_ok and falta_c == 0 else Color(0.65, 0.55, 0.5)))
	ic.add_child(_rotulo(("%d ondas de monstros vêm pelas estradas atrás do cristal da fonte. Prêmio: ouro por onda, equipamento Épico+ e runas." % jogo.CERCO_ONDAS) if nv_ok else "Abre no nível %d" % jogo.CERCO_NV, 16, Color(0.8, 0.75, 0.65)))
	var bc := _botao("Tocar o sino" if falta_c == 0 else "Volta em %dh %02dmin" % [falta_c / 3600, (falta_c / 60) % 60], jogo.comecar_cerco, nv_ok and falta_c == 0 and jogo.lugar == "vila" and jogo.cerco.is_empty())
	bc.custom_minimum_size = Vector2(200, 50)
	bc.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	lc.add_child(bc)
	# cartazes de caçada pregados no quadro: figura grande, pedido, progresso, prêmio e botão
	var lc_l := _rolagem(v)
	var gr := _grade_simples(lc_l, 3)
	for m in c.lista:
		gr.add_child(_cartaz_cacada(m))

func _cartaz_cacada(m: Dictionary) -> Control:
	var entregar := String(m.get("tipo", "")) == "entregar"
	var procurado := String(m.get("tipo", "")) == "procurado"
	var tem: int = E.qtd_total(String(m.alvo)) if entregar else 0
	var pronto: bool = (not m.pego and tem >= int(m.qtd)) if entregar else (m.feito and not m.pego)
	var cartaz := PanelContainer.new()
	cartaz.custom_minimum_size = Vector2(306, 0)
	var borda := Color(1, 0.35, 0.3) if procurado else (Color(0.5, 0.9, 0.5) if pronto else Color(0.55, 0.43, 0.28))
	cartaz.add_theme_stylebox_override("panel", _moldura(borda, Color(0.2, 0.15, 0.1, 0.96) if not m.pego else Color(0.12, 0.11, 0.1, 0.9), 2 if not pronto else 3))
	if m.pego:
		cartaz.modulate = Color(1, 1, 1, 0.55)
	var vc := VBoxContainer.new()
	vc.add_theme_constant_override("separation", 6)
	cartaz.add_child(vc)
	var topo := HBoxContainer.new()
	topo.add_theme_constant_override("separation", 8)
	vc.add_child(topo)
	var fig := _fig_cacada(m, 84)
	fig.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	topo.add_child(fig)
	var tv := VBoxContainer.new()
	tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(tv)
	if procurado:
		tv.add_child(_rotulo("PROCURADO", 15, Color(1, 0.45, 0.35)))
	var tl := _rotulo(String(m.t), 17, Color(0.6, 1.0, 0.6) if pronto else TEXTO)
	tl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tl.custom_minimum_size.x = 190
	tv.add_child(tl)
	# progresso
	var qtd := maxf(1.0, float(m.qtd))
	var feito_n: float = float(mini(tem, int(m.qtd))) if entregar else float(m.prog)
	var lp := HBoxContainer.new()
	vc.add_child(lp)
	var pb_c := ProgressBar.new()
	pb_c.custom_minimum_size = Vector2(0, 10)
	pb_c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	pb_c.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	pb_c.show_percentage = false
	pb_c.max_value = qtd
	pb_c.value = feito_n
	lp.add_child(pb_c)
	lp.add_child(_rotulo("%d/%d" % [int(feito_n), int(m.qtd)], 15, Color(0.85, 0.8, 0.7)))
	# prêmio
	var p := E.premio_cacada(m)
	vc.add_child(_chips_premio(p.xp * (1.5 if entregar else 1.0), int(p.ouro * (1.5 if entregar else 1.0)), p.itens))
	var b: Button
	if entregar:
		b = _botao("Entregue" if m.pego else "Entregar", _entregar.bind(m), pronto)
	else:
		b = _botao("Pego" if m.pego else "Pegar prêmio", func():
			E.pegar_cacada(m)
			jogo.som("moedas")
			refazer(), pronto)
	b.custom_minimum_size = Vector2(0, 48)
	vc.add_child(b)
	return cartaz

# prêmio em figurinhas pequenas: experiência, ouro e cada item com a quantidade
func _chips_premio(xp: float, ouro: int, itens: Dictionary) -> Control:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 10)
	var lista := [[load("res://icones/pocao_xp.png"), Color(1, 1, 1), "%d XP" % int(xp)], [load("res://icones/passe_forja.png"), Color(1, 1, 1), str(ouro)]]
	for id in itens:
		var ic: Array = E.icone_item(String(id))
		lista.append([ic[0], ic[1], "×%d" % int(itens[id])])
	for c in lista:
		if c[0] == null:
			continue
		var tr := TextureRect.new()
		tr.texture = c[0]
		tr.modulate = c[1]
		tr.custom_minimum_size = Vector2(26, 26)
		tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		h.add_child(tr)
		var l := _rotulo(String(c[2]), 16, Color(1, 0.9, 0.6))
		h.add_child(l)
	return h

# figura do pedido: o monstro (caçar/procurado), o item (encomenda), a chave (masmorra) ou o recurso
func _fig_cacada(m: Dictionary, tam := 64) -> Control:
	var tipo := String(m.get("tipo", ""))
	if tipo == "entregar":
		return _celula({"id": String(m.alvo), "q": int(m.qtd)}, func(): pass, false, tam)
	if tipo == "masmorra":
		return _celula({"id": "chave_%d" % int(m.alvo), "q": 1}, func(): pass, false, tam)
	if tipo == "coletar":
		var t := clampi(int(E.s.mundo), 0, D.MUNDOS.size() - 1)
		var rid := "minerio_" + String(D.MINERIOS[t]) if String(m.alvo) == "mineracao" else ("madeira_" + String(D.MADEIRAS[t]) if String(m.alvo) == "lenhador" else String(D.MUNDOS[t].erva))
		if D.ITENS.has(rid):
			return _celula({"id": rid, "q": 1}, func(): pass, false, tam)
	var id_m := ""
	if tipo == "procurado":
		id_m = String(m.get("mod", ""))
	elif tipo in ["matar", "elite"]:
		var mu: Dictionary = D.MUNDOS[clampi(int(m.alvo), 0, D.MUNDOS.size() - 1)]
		id_m = String(mu.monstros[0]) if tipo == "matar" else String(mu.monstros[mu.monstros.size() - 1])
	var p := Panel.new()
	p.custom_minimum_size = Vector2(tam, tam)
	p.add_theme_stylebox_override("panel", _moldura(Color(1, 0.35, 0.3) if tipo == "procurado" else Color(0.55, 0.42, 0.3), Color(0.13, 0.1, 0.08, 0.95), 2))
	var tr := TextureRect.new()
	tr.texture = _tex_monstro(id_m)
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	tr.position = Vector2(3, 3)
	tr.size = Vector2(tam - 6, tam - 6)
	p.add_child(tr)
	return p

func _entregar(m: Dictionary) -> void:
	if E.entregar_encomenda(m):
		jogo.som("moedas")
	refazer()

# pontos de atributo: reparte pelo estilo da arma vestida (lâmina: força; cajado: inteligência)
func _pontos_auto() -> void:
	var p := int(E.s.pontos)
	if p <= 0:
		return
	var principal := "int" if E.arma_tipo() == "cajado" else "for"
	var parte := {principal: 0.5, "vit": 0.3, "des": 0.2}
	var dados_p := 0
	for k in parte:
		var q := int(floor(p * float(parte[k])))
		E.s.attr[k] = int(E.s.attr[k]) + q
		dados_p += q
	E.s.attr[principal] = int(E.s.attr[principal]) + (p - dados_p)
	E.s.pontos = 0
	E.mexeu()
	jogo.som("nivel", 1.4)
	refazer()

func _pontos_refazer(custo: int) -> void:
	if int(E.s.ouro) < custo:
		return
	var total := 0
	for k in E.s.attr:
		total += int(E.s.attr[k])
		E.s.attr[k] = 0
	E.s.ouro = int(E.s.ouro) - custo
	E.s.pontos = int(E.s.pontos) + total
	E.mexeu()
	jogo.som("moedas")
	refazer()

# ================= talentos =================
func _j_talentos() -> void:
	var livres := E.talento_pontos() - E.talento_gastos()
	var v := _painel("Talentos", 1100, 640)
	var topo := HBoxContainer.new()
	v.add_child(topo)
	var rt := _rotulo("Pontos livres: %d  (1 a cada 5 níveis e 1 a cada 2 de maestria; até %d por talento)" % [livres, D.TALENTO_MAX], 19, Color(0.5, 1.0, 0.5) if livres > 0 else OURO)
	rt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(rt)
	var custo := E.talento_reset_custo()
	topo.add_child(_botao("Refazer (%d ouro)" % custo, _talentos_reset, E.talento_gastos() > 0 and int(E.s.ouro) >= custo))
	var h := HBoxContainer.new()
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	h.add_theme_constant_override("separation", 16)
	v.add_child(h)
	var tal: Dictionary = E.s.get("talentos", {})
	for arv in D.TALENTOS:
		var col := _rolagem(h)
		col.add_child(_rotulo(arv, 24, OURO))
		var cor_arv: Color = {0: Color(1, 0.5, 0.35), 1: Color(0.45, 0.7, 1), 2: Color(0.7, 1, 0.5)}.get(D.TALENTOS.keys().find(arv), OURO)
		for tl in D.TALENTOS[arv]:
			var rk: int = int(tal.get(tl[0], 0))
			var cart_t := PanelContainer.new()
			cart_t.add_theme_stylebox_override("panel", _moldura(cor_arv if rk > 0 else Color(0.35, 0.3, 0.25), Color(0.12, 0.1, 0.08, 0.95).lerp(cor_arv, 0.08 if rk > 0 else 0.0), 2))
			col.add_child(cart_t)
			var ct := HBoxContainer.new()
			cart_t.add_child(ct)
			var ic_t: String = {"afiada": "laminas", "aguia": "estocada", "brutal": "golpe_fatal", "ritmo": "redemoinho", "sangue": "furia", "ferro": "chapeu_aco",
				"vigor": "cura", "regen": "pocao", "mente": "pocao_mana", "guarda": "peitoral_aco", "estudo": "tomo", "mao_leve": "passe_forja", "sortuda": "runa_lendaria",
				"pes": "botas_aco", "foco": "nova", "concentracao": "nova"}.get(String(tl[0]), "poderoso")
			ct.add_child(_tile(ic_t, "", "", null, cor_arv if rk > 0 else Color(0.45, 0.4, 0.35), Vector2(58, 58), rk == 0))
			var cv_t := VBoxContainer.new()
			cv_t.add_theme_constant_override("separation", 0)
			cv_t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			ct.add_child(cv_t)
			cv_t.add_child(_rotulo(String(tl[1]), 18, cor_arv if rk > 0 else TEXTO))
			cv_t.add_child(_rotulo("%s por ponto" % tl[4], 13, Color(0.8, 0.75, 0.65)))
			var pips := "".join(range(D.TALENTO_MAX).map(func(i): return "●" if i < rk else "○"))
			cv_t.add_child(_rotulo(pips, 15, cor_arv if rk > 0 else Color(0.5, 0.45, 0.4)))
			var b := _botao("+1", _talento_mais.bind(String(tl[0])), livres > 0 and rk < D.TALENTO_MAX)
			b.custom_minimum_size = Vector2(60, 50)
			b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			ct.add_child(b)

func _talento_mais(id: String) -> void:
	if E.talento_subir(id):
		jogo.som("clique")
	refazer()

func _talentos_reset() -> void:
	var c := E.talento_reset_custo()
	if int(E.s.ouro) < c:
		return
	E.s.ouro = int(E.s.ouro) - c
	E.s["talentos"] = {}
	E.mexeu()
	refazer()

# ================= expedições =================
func _j_expedicoes() -> void:
	var v := _painel("Expedições dos companheiros", 1000, 640)
	v.add_child(_rotulo("Mande um companheiro explorar um mundo: ele volta com materiais, ouro e, nas mais longas, runas e gemas. O tempo corre até com o jogo fechado.", 17, Color(0.8, 0.75, 0.65)))
	var l := _rolagem(v)
	var pets: Array = E.s.get("pets", [])
	if pets.is_empty():
		# sem companheiro: figurinhas de quem dá para comprar e o caminho até a Loja
		l.add_child(_rotulo("Você ainda não tem companheiro. Eles ficam na Loja da vila:", 20))
		var hf := HBoxContainer.new()
		hf.add_theme_constant_override("separation", 12)
		l.add_child(hf)
		for id_c in ["raptor", "estegossauro", "trex"]:
			var cam_c := "res://icones/monstros/%s.png" % id_c
			if ResourceLoader.exists(cam_c):
				var fig := _retrato_fig(load(cam_c))
				fig.custom_minimum_size = Vector2(120, 120)
				hf.add_child(fig)
		if jogo.lugar == "vila":
			for e in jogo.mapa.estacoes:
				if e.id == "loja":
					var pl: Vector3 = e.pos
					var bl := _botao("Ir até a Loja", func():
						jogo.ir_na_vila(pl)
						abrir("loja"))
					bl.custom_minimum_size = Vector2(240, 52)
					l.add_child(bl)
		return
	# um cartão por companheiro: retrato grande, foto do mundo e os três tempos (ou a volta)
	var agora := Time.get_unix_time_from_system()
	var gr := _grade_simples(l, 2)
	for pt in D.PETS:
		var pid: String = pt[0]
		if not pid in pets:
			continue
		var e := E.expedicao(pid)
		var cartao := PanelContainer.new()
		cartao.custom_minimum_size = Vector2(470, 0)
		cartao.add_theme_stylebox_override("panel", _moldura(Color(0.55, 0.43, 0.28), Color(0.18, 0.14, 0.1, 0.96), 2))
		gr.add_child(cartao)
		var vc := VBoxContainer.new()
		vc.add_theme_constant_override("separation", 8)
		cartao.add_child(vc)
		var topo := HBoxContainer.new()
		topo.add_theme_constant_override("separation", 10)
		vc.add_child(topo)
		topo.add_child(_retrato_fig(_tex_monstro(String(pt[1]))))
		var tv := VBoxContainer.new()
		tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		tv.alignment = BoxContainer.ALIGNMENT_CENTER
		topo.add_child(tv)
		tv.add_child(_rotulo(String(pt[2]), 21, OURO))
		tv.add_child(_rotulo("Nível %d" % E.pet_nivel(pid), 16, Color(0.8, 0.75, 0.65)))
		var t_m: int = int(E.s.mundos_abertos) - 1 if e.is_empty() else int(e.tier)
		var foto := _foto_lugar("mundo_%d" % t_m, Vector2(450, 120))
		var nome_m := _rotulo(String(D.MUNDOS[t_m].nome), 20, Color(1, 0.95, 0.85))
		nome_m.add_theme_color_override("font_outline_color", Color(0, 0, 0))
		nome_m.add_theme_constant_override("outline_size", 6)
		nome_m.position = Vector2(10, 84)
		foto.add_child(nome_m)
		vc.add_child(foto)
		if e.is_empty():
			tv.add_child(_rotulo("descansando na vila", 16, Color(0.6, 0.9, 0.6)))
			var grade := HBoxContainer.new()
			grade.add_theme_constant_override("separation", 8)
			vc.add_child(grade)
			for k in E.EXPEDICAO_DUR.size():
				var b := _botao(String(E.EXPEDICAO_DUR[k][0]), _expedicao_ir.bind(pid, t_m, k))
				b.custom_minimum_size = Vector2(0, 54)
				b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
				b.add_theme_font_size_override("font_size", 18)
				grade.add_child(b)
		else:
			var falta: float = float(e.ini) + float(e.dur) - agora
			tv.add_child(_rotulo(("explorando · volta em %dh %02dmin" % [int(falta) / 3600, (int(falta) / 60) % 60]) if falta > 0.0 else "voltou da expedição!", 16, Color(0.6, 1.0, 0.5) if falta <= 0.0 else TEXTO))
			if falta > 0.0:
				var pb := ProgressBar.new()
				pb.custom_minimum_size = Vector2(0, 10)
				pb.show_percentage = false
				pb.max_value = float(e.dur)
				pb.value = float(e.dur) - falta
				vc.add_child(pb)
			var b := _botao("Pegar prêmio", _expedicao_volta.bind(pid), falta <= 0.0)
			b.custom_minimum_size = Vector2(0, 54)
			vc.add_child(b)

func _expedicao_ir(pid: String, t: int, k: int) -> void:
	if E.expedicao_enviar(pid, t, k):
		# o que está seguindo ela vai junto: fica sem companheiro até ele voltar
		if E.s.get("pet", "") == pid:
			E.s["pet"] = ""
			jogo.trocar_pet()
		jogo.som("clique")
		E.salvar()
	refazer()

func _expedicao_volta(pid: String) -> void:
	var r := E.expedicao_trazer(pid)
	if not r.is_empty():
		jogo.som("bau")
		E.aviso("Expedição: +%d ouro e materiais" % int(r.get("ouro", 0)), Color(1, 0.85, 0.4))
		E.salvar()
	refazer()

# ================= aparência =================
func _j_aparencia() -> void:
	var v := _painel("Aparência", 1240, 690)
	var ap: Dictionary = E.s.aparencia
	var hv := HBoxContainer.new()
	hv.size_flags_vertical = Control.SIZE_EXPAND_FILL
	hv.add_theme_constant_override("separation", 14)
	v.add_child(hv)
	hv.add_child(_vitrine(Vector2(300, 560), true))
	var c := _rolagem(hv)
	# tudo em figurinhas tiradas da própria Yukmei (icones/aparencia, roteiro icap)
	var secao := func(titulo: String) -> GridContainer:
		c.add_child(_rotulo(titulo, 24, OURO))
		var g := GridContainer.new()
		g.columns = 6
		g.add_theme_constant_override("h_separation", 8)
		g.add_theme_constant_override("v_separation", 8)
		c.add_child(g)
		return g
	var fig := func(g: GridContainer, arq: String, nome: String, ativo: bool, fn: Callable, cor := Color(0.55, 0.45, 0.3), sub := "", livre := true) -> void:
		var t := _tile(arq if ResourceLoader.exists(arq) else "", nome, sub, fn if livre else null, Color(0.45, 1.0, 0.5) if ativo else cor, Vector2(136, 172), not livre, 100.0 if (arq.contains("/aparencia/") or arq.contains("/trajes/")) and not arq.ends_with("aura.png") else 0.0)
		if arq.ends_with("aura.png"):
			for tr in t.get_children():
				if tr is TextureRect:
					tr.modulate = cor if livre else Color(0.4, 0.4, 0.4, 0.8)
		if ativo:
			var ok := Label.new()
			ok.text = "✓"
			ok.add_theme_font_size_override("font_size", 22)
			ok.add_theme_color_override("font_color", Color(0.45, 1.0, 0.5))
			ok.position = Vector2(110, 0)
			t.add_child(ok)
		g.add_child(t)
	var ir := func(chave: String, valor: String) -> Callable:
		return func():
			ap[chave] = valor
			_aplicar_visual()
	var g1: GridContainer = secao.call("Penteado")
	for id in [""] + CabeloTroca.IDS:
		fig.call(g1, "res://icones/aparencia/cabelo_%s.png" % (id if id != "" else "dela"), String(CabeloTroca.NOMES.get(id, id)), ap.get("cabelo", "") == id, ir.call("cabelo", id))
	c.add_child(_rotulo("", 6))
	var g2: GridContainer = secao.call("Traje")
	var peito = E.s.equip.get("peito")
	fig.call(g2, "res://icones/trajes/peito_%d.png" % (clampi(int(peito.rar), 0, 5) if peito is Dictionary else 1), "Pela armadura", ap.get("traje", "auto") == "auto", ir.call("traje", "auto"), OURO, "muda com a raridade")
	for forma in RoupaTroca.FORMAS:
		for cor in RoupaTroca.CORES:
			var chave: String = forma + "/" + cor
			fig.call(g2, "res://icones/aparencia/traje_%s_%s.png" % [forma, cor], RoupaTroca.NOMES_FORMA[forma], ap.get("traje", "auto") == chave, ir.call("traje", chave), Color(0.55, 0.45, 0.3), String(RoupaTroca.NOMES_COR[cor]).to_lower())
	c.add_child(_rotulo("", 6))
	var g3: GridContainer = secao.call("Aura")
	fig.call(g3, "", "Nenhuma", ap.get("aura", "") == "", ir.call("aura", ""))
	for au in D.AURAS:
		var lib: bool = E.aura_liberada(au)
		fig.call(g3, "res://icones/aparencia/aura.png", String(au[1]).replace("Aura ", "").replace("da ", "").replace("de ", "").replace("do ", "").capitalize(), ap.get("aura", "") == String(au[0]), ir.call("aura", String(au[0])), Color(au[2]), "" if lib else String(au[5]), lib)
	for enc in [["baixo", "Calça", "Nenhuma"], ["pes", "Sapato", "Dela"], ["acessorio", "Acessório", "Nenhum"]]:
		c.add_child(_rotulo("", 6))
		var g4: GridContainer = secao.call(enc[1])
		# calça: só as compridas (as saias somem por baixo do vestido)
		var ops := [{"id": "", "nome": enc[2]}] + RoupaTroca.pecas().filter(func(x): return x.encaixe == enc[0] and (enc[0] != "baixo" or x.id in jogo.heroi.PECA_CALCA))
		var eq_p = E.s.equip.get({"pes": "botas", "acessorio": "amuleto", "baixo": "calca"}[enc[0]])
		var id_auto := ""
		if eq_p is Dictionary:
			id_auto = {"pes": jogo.heroi.PECA_BOTAS, "acessorio": jogo.heroi.PECA_AMULETO, "baixo": jogo.heroi.PECA_CALCA}[enc[0]][clampi(int(eq_p.rar), 0, 5)]
		fig.call(g4, "res://icones/aparencia/%s_%s.png" % [enc[0], id_auto if id_auto != "" else "dela"] if (id_auto != "" or enc[0] == "pes") else "",
			{"pes": "Pelas botas", "acessorio": "Pelo amuleto", "baixo": "Pela calça"}[enc[0]], ap.get(enc[0], "auto") == "auto", ir.call(enc[0], "auto"), OURO, "muda com a raridade")
		for k in ops.size():
			var o: Dictionary = ops[k]
			var arq := "res://icones/aparencia/%s_%s.png" % [enc[0], o.id if o.id != "" else "dela"]
			fig.call(g4, arq, String(o.nome) if k == 0 else "Modelo %d" % k, ap.get(enc[0], "auto") == o.id, ir.call(enc[0], String(o.id)))

func _aplicar_visual() -> void:
	E.salvar()
	jogo.heroi.vestir(E.s.equip)
	jogo.heroi.por_aura(E.aura_cor())
	refazer()

# ================= mapa =================
const ICONE_MAPA := {"forno": "barra_cobre", "fogueira": "peixe_assado", "alquimia": "pocao", "bancada": "passe_caverna", "bancada_livre": "barra_ferro", "bau": "couro", "cacadas": "tomo", "corrida": "hab/cavalo", "desafio": "hab/golpe_fatal",
	"forja": "barra_ferro", "horta": "semente", "loja": "passe_forja", "masmorra": "passe_velados", "pesca": "lambari", "portal": "passe_cristal", "roda": "hab/ciclone", "tesouro": "reliquia_epica"}
var _mapa_tx := {}
func _tex_mapa(id: String) -> Texture2D:
	if not _mapa_tx.has(id):
		var n: String = ICONE_MAPA.get(id, "")
		var arq := ("res://icones/%s.svg" % n) if n.begins_with("hab/") else ("res://icones/%s.png" % n)
		_mapa_tx[id] = load(arq) if n != "" and ResourceLoader.exists(arq) else null
	return _mapa_tx[id]

# linha da legenda com a figurinha do mapa
func _legenda(pai: Control, id: String, txt: String, cor: Color) -> void:
	var hl := HBoxContainer.new()
	hl.add_theme_constant_override("separation", 8)
	pai.add_child(hl)
	var tx: Texture2D = _tex_mapa(id)
	var c := Control.new()
	c.custom_minimum_size = Vector2(30, 30)
	c.draw.connect(func():
		c.draw_circle(Vector2(15, 15), 13, Color(0.09, 0.08, 0.07, 0.9))
		c.draw_arc(Vector2(15, 15), 13, 0, TAU, 24, cor, 2.0)
		if tx != null:
			c.draw_texture_rect(tx, Rect2(5, 5, 20, 20), false, cor if tx.resource_path.ends_with(".svg") else Color.WHITE)
		else:
			c.draw_circle(Vector2(15, 15), 7, cor))
	hl.add_child(c)
	hl.add_child(_rotulo(txt, 17, cor))

func _j_mapa() -> void:
	var v := _painel("Mapa · " + jogo.hud.lugar_nome, 1000, 640)
	var h := HBoxContainer.new()
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(h)
	var tr := TextureRect.new()
	# na vila tudo fica no centro: aproxima o mapa
	var zoom_m := 1.6 if jogo.lugar == "vila" else 1.0
	var ini_m := (1.0 - 1.0 / zoom_m) * 0.5
	# a foto de cima do lugar de verdade (quando já foi tirada); senão o desenho
	var tx_m: Texture2D = jogo.mapa.foto_cima if jogo.mapa.foto_cima != null else jogo.mapa.minimapa
	if zoom_m > 1.0:
		var at := AtlasTexture.new()
		at.atlas = tx_m
		var tam_t: Vector2 = tx_m.get_size()
		at.region = Rect2(tam_t * ini_m, tam_t / zoom_m)
		tr.texture = at
	else:
		tr.texture = tx_m
	tr.custom_minimum_size = Vector2(500, 500)
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	h.add_child(tr)
	var marca := Control.new()
	tr.add_child(marca)
	marca.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	marca.clip_contents = true
	marca.draw.connect(func():
		var m = jogo.mapa
		var uvz := func(pw: Vector3) -> Vector2: return (m.mapa_para_uv(pw) - Vector2(ini_m, ini_m)) * zoom_m
		var ss: Vector2 = tr.size
		var lado: float = min(ss.x, ss.y)
		var o := (ss - Vector2(lado, lado)) * 0.5
		# névoa: partes do mundo que ela ainda não visitou
		if jogo.lugar == "mundo":
			var st_e: String = jogo.explorado()
			var cl: float = lado / jogo.EXP_N
			for jj in jogo.EXP_N:
				for ii in jogo.EXP_N:
					if st_e[jj * jogo.EXP_N + ii] != "1":
						var a0 := (o + Vector2(ii, jj) * cl).floor()
						var a1 := (o + Vector2(ii + 1, jj + 1) * cl).floor()
						marca.draw_rect(Rect2(a0, a1 - a0), Color(0.06, 0.06, 0.09, 0.78))
		for e in m.estacoes:
			var q: Vector2 = o + uvz.call(e.pos) * lado
			var cor_e: Color = Color(0.4, 0.75, 1.0) if e.id == "portal" else (Color(1, 0.45, 0.25) if e.id == "masmorra" else OURO)
			var tx_e: Texture2D = _tex_mapa(String(e.id))
			if tx_e != null:
				marca.draw_circle(q, 13, Color(0.09, 0.08, 0.07, 0.9))
				marca.draw_arc(q, 13, 0, TAU, 24, cor_e, 2.0)
				var svg_e: bool = tx_e.resource_path.ends_with(".svg")
				marca.draw_texture_rect(tx_e, Rect2(q - Vector2(10, 10), Vector2(20, 20)), false, cor_e if svg_e else Color.WHITE)
			else:
				marca.draw_circle(q, 7, cor_e)
			if jogo.lugar == "vila" or e.id in ["portal", "masmorra", "loja", "desafio", "corrida"]:
				var fn_m := get_theme_default_font()
				var nm_e := String(e.nome)
				var lw := fn_m.get_string_size(nm_e, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x
				var pt_e := q + Vector2(-lw * 0.5, 30.0 if e.id in ["roda", "bau", "loja"] else -16.0)
				marca.draw_string_outline(fn_m, pt_e, nm_e, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, 4, Color(0, 0, 0, 0.85))
				marca.draw_string(fn_m, pt_e, nm_e, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(1, 0.95, 0.8))
		if jogo.lugar == "livre" and jogo.construcao:
			# bocas de caverna e a cama (onde ela renasce)
			var fn_l := get_theme_default_font()
			for bc in m.terreno.bocas:
				var qb: Vector2 = o + uvz.call(Vector3(bc) + m.LIVRE_O) * lado
				marca.draw_circle(qb, 9, Color(0.08, 0.07, 0.07, 0.95))
				marca.draw_arc(qb, 9, 0, TAU, 20, Color(0.75, 0.85, 1.0), 2.0)
				marca.draw_string_outline(fn_l, qb + Vector2(-26, -14), "Caverna", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, 4, Color(0, 0, 0, 0.85))
				marca.draw_string(fn_l, qb + Vector2(-26, -14), "Caverna", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0.8, 0.9, 1.0))
			if not jogo.construcao.naufragio.is_empty():
				var qn: Vector2 = o + uvz.call(jogo.construcao.naufragio.pos) * lado
				marca.draw_circle(qn, 10, Color(0.12, 0.08, 0.03, 0.95))
				marca.draw_arc(qn, 10, 0, TAU, 20, Color(1, 0.8, 0.3) if jogo.construcao.naufragio_cheio() else Color(0.6, 0.6, 0.6), 2.5)
				marca.draw_string_outline(fn_l, qn + Vector2(-34, -16), "Naufrágio", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, 4, Color(0, 0, 0, 0.85))
				marca.draw_string(fn_l, qn + Vector2(-34, -16), "Naufrágio", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(1, 0.85, 0.45))
			if jogo.construcao.natal:
				for pn in jogo.construcao.natal.presentes:
					if pn.has("no") and (pn.no as Node3D).visible:
						var qp: Vector2 = o + uvz.call(pn.pos) * lado
						marca.draw_rect(Rect2(qp - Vector2(7, 7), Vector2(14, 14)), Color(0.8, 0.1, 0.12))
						marca.draw_rect(Rect2(qp - Vector2(1.5, 7), Vector2(3, 14)), Color(1.0, 0.85, 0.3))
						marca.draw_rect(Rect2(qp - Vector2(7, 1.5), Vector2(14, 3)), Color(1.0, 0.85, 0.3))
						if pn.grande:
							marca.draw_string_outline(fn_l, qp + Vector2(-38, -14), "Árvore de Natal", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, 4, Color(0, 0, 0, 0.85))
							marca.draw_string(fn_l, qp + Vector2(-38, -14), "Árvore de Natal", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(1, 0.6, 0.55))
			if not jogo.construcao.caixote_praia.is_empty():
				var qx: Vector2 = o + uvz.call(jogo.construcao.caixote_praia.pos) * lado
				marca.draw_rect(Rect2(qx - Vector2(8, 8), Vector2(16, 16)), Color(0.12, 0.08, 0.03, 0.95))
				marca.draw_rect(Rect2(qx - Vector2(6, 6), Vector2(12, 12)), Color(1.0, 0.8, 0.3))
				marca.draw_string_outline(fn_l, qx + Vector2(-24, -14), "Caixote", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, 4, Color(0, 0, 0, 0.85))
				marca.draw_string(fn_l, qx + Vector2(-24, -14), "Caixote", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(1, 0.85, 0.45))
			for ce in jogo.construcao.estacoes_postas:
				if ce.tipo == "cama":
					var qc: Vector2 = o + uvz.call(ce.pos) * lado
					marca.draw_circle(qc, 9, Color(0.62, 0.16, 0.14))
					marca.draw_arc(qc, 9, 0, TAU, 20, Color(1, 0.9, 0.8), 2.0)
					marca.draw_string_outline(fn_l, qc + Vector2(-16, -14), "Cama", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, 4, Color(0, 0, 0, 0.85))
					marca.draw_string(fn_l, qc + Vector2(-16, -14), "Cama", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(1, 0.9, 0.8))
		if m.pontos.has("chefe"):
			marca.draw_circle(o + uvz.call(m.pontos.chefe) * lado, 8, Color(0.9, 0.1, 0.1))
		var am = jogo.alvo_missao() if jogo.lugar != "livre" else null
		if am != null:
			var qa: Vector2 = o + uvz.call(am) * lado
			var los := PackedVector2Array([qa + Vector2(0, -10), qa + Vector2(10, 0), qa + Vector2(0, 10), qa + Vector2(-10, 0)])
			marca.draw_colored_polygon(los, Color(1.0, 0.85, 0.25))
			marca.draw_polyline(los + PackedVector2Array([los[0]]), Color(0.2, 0.1, 0.0), 2.0)
		# alvos especiais do momento
		if jogo.procurado != null and is_instance_valid(jogo.procurado) and jogo.procurado.vivo():
			var qp: Vector2 = o + uvz.call(jogo.procurado.position) * lado
			marca.draw_circle(qp, 7, Color(0.95, 0.15, 0.1))
			marca.draw_arc(qp, 12, 0, TAU, 20, Color(1, 0.85, 0.3), 2.5)
		if jogo.lendario != null and is_instance_valid(jogo.lendario) and jogo.lendario.vivo():
			var ql: Vector2 = o + uvz.call(jogo.lendario.position) * lado
			marca.draw_circle(ql, 9, Color(0.75, 0.35, 1.0))
			marca.draw_arc(ql, 12, 0, TAU, 20, Color.WHITE, 2.0)
		var tx = jogo.tesouro_x_pos()
		if tx != null:
			var qx: Vector2 = o + uvz.call(tx) * lado
			marca.draw_line(qx + Vector2(-9, -9), qx + Vector2(9, 9), Color(0.15, 0.05, 0.0), 7.0)
			marca.draw_line(qx + Vector2(-9, 9), qx + Vector2(9, -9), Color(0.15, 0.05, 0.0), 7.0)
			marca.draw_line(qx + Vector2(-8, -8), qx + Vector2(8, 8), Color(0.95, 0.2, 0.1), 4.0)
			marca.draw_line(qx + Vector2(-8, 8), qx + Vector2(8, -8), Color(0.95, 0.2, 0.1), 4.0)
		if not jogo.horda.is_empty():
			var qh: Vector2 = o + uvz.call(jogo.horda.pos) * lado
			marca.draw_circle(qh, 9, Color(1, 0.15, 0.1))
			marca.draw_arc(qh, 12, 0, TAU, 20, Color(1, 0.9, 0.3), 2.0)
		var p: Vector2 = o + uvz.call(jogo.heroi.position) * lado
		marca.draw_circle(p, 8, Color.WHITE)
		marca.draw_arc(p, 8, 0, TAU, 16, Color.BLACK, 2.0))
	var info := _rolagem(h)
	if jogo.lugar == "mundo":
		var pe: int = jogo.explorado_pct()
		var prox := -1
		for mk in jogo.EXP_MARCOS:
			if pe < mk:
				prox = mk
				break
		info.add_child(_rotulo("Explorado: %d%%" % pe + ("  (prêmio em %d%%)" % prox if prox > 0 else "  · completo!"), 20, Color(0.6, 0.9, 1.0)))
	if jogo.lugar == "mundo":
		var ach: Array = jogo.memorias_achadas(jogo.tier)
		info.add_child(_rotulo("Memórias de Aldren: %d de 5" % ach.size(), 20, Color(0.8, 0.65, 1.0)))
	if jogo.lugar == "vila":
		_guia_vila(info)
	info.add_child(_rotulo("Legenda", 22, OURO))
	_legenda(info, "voce", "Você", Color.WHITE)
	if jogo.lugar == "livre" and jogo.construcao:
		_mapa_ilha(info)
		return
	_legenda(info, "portal", "Portal", Color(0.4, 0.75, 1.0))
	if jogo.lugar == "vila":
		_legenda(info, "masmorra", "Portal das masmorras", Color(1, 0.45, 0.25))
	else:
		_legenda(info, "chefe", "Chefe do mundo", Color(1, 0.3, 0.3))
		_legenda(info, "tesouro", "Baú antigo", OURO)
	_legenda(info, "missao", "Objetivo da missão (losango)", Color(1.0, 0.85, 0.25))
	if jogo.procurado != null and is_instance_valid(jogo.procurado) and jogo.procurado.vivo():
		info.add_child(_rotulo("Mira vermelha: procurado (%s)" % jogo.procurado.nome, 18, Color(1, 0.45, 0.35)))
	if jogo.tesouro_x_pos() != null:
		info.add_child(_rotulo("X vermelho: tesouro do Diário do Explorador", 18, Color(1, 0.5, 0.35)))
	if jogo.lugar == "mundo" and not jogo.memorias_achadas(jogo.tier).is_empty():
		info.add_child(_rotulo("Memórias lidas", 22, Color(0.8, 0.65, 1.0)))
		var ach2: Array = jogo.memorias_achadas(jogo.tier).duplicate()
		ach2.sort()
		for im in ach2:
			var tm := _rotulo("• " + String(D.MEMORIAS[jogo.tier][int(im)]), 16, Color(0.85, 0.8, 0.95))
			tm.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			tm.custom_minimum_size = Vector2(420, 0)
			info.add_child(tm)
	if jogo.lendario != null and is_instance_valid(jogo.lendario) and jogo.lendario.vivo():
		info.add_child(_rotulo("Roxo: monstro lendário", 18, Color(0.8, 0.55, 1.0)))
	if not jogo.horda.is_empty():
		info.add_child(_rotulo("Vermelho com aro: horda atacando", 18, Color(1, 0.4, 0.3)))
	var pv: Array = jogo.pontos_viagem()
	if not pv.is_empty():
		info.add_child(_rotulo("", 8))
		info.add_child(_rotulo("Viagem rápida", 22, OURO))
		for ponto in pv:
			var lv := HBoxContainer.new()
			info.add_child(lv)
			var rv := _rotulo(ponto.nome if ponto.visto else "??? (passe perto para liberar)", 18, TEXTO if ponto.visto else Color(0.6, 0.55, 0.5))
			rv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			lv.add_child(rv)
			if ponto.visto:
				var bv := _botao("Ir", jogo.viajar.bind(ponto.pos))
				bv.custom_minimum_size = Vector2(80, 42)
				lv.add_child(bv)
	info.add_child(_rotulo("", 8))
	var l_m := E.lista_missoes()
	info.add_child(_rotulo("Missões: %d de %d cumpridas" % [mini(int(E.s.missao), l_m.size()), l_m.size()], 22, OURO))
	for k in 4:
		var i := int(E.s.missao) + k
		if i >= l_m.size():
			break
		var mi: Dictionary = l_m[i]
		var txt: String = ("▶ " if k == 0 else "   ") + String(mi.t)
		if k == 0 and int(mi.qtd) > 1:
			txt += "  (%d/%d)" % [int(E.s.missao_prog), int(mi.qtd)]
		info.add_child(_rotulo(txt, 17 if k == 0 else 15, TEXTO if k == 0 else Color(0.75, 0.7, 0.62)))
	if jogo.lugar == "mundo":
		info.add_child(_rotulo("", 8))
		info.add_child(_rotulo("Regiões", 22, OURO))
		var nv: Array = D.MUNDOS[jogo.tier].nv
		for z in jogo.mapa.zonas:
			info.add_child(_rotulo("%s  (Nv %d-%d)" % [z[2], int(lerp(float(nv[0]), float(nv[1]), z[0])), int(lerp(float(nv[0]), float(nv[1]), z[1]))], 18))
		info.add_child(_rotulo("O nível dos monstros sobe do acampamento (sul) até a arena do chefe (norte).", 17, Color(0.8, 0.75, 0.65)))

# a ilha: o que há no mapa e as metas do construtor no lugar das missões da vila
func _mapa_ilha(info: Control) -> void:
	var c = jogo.construcao
	info.add_child(_rotulo("●  Estações que você construiu", 17, OURO))
	info.add_child(_rotulo("●  Cama: é ali que você renasce", 17, Color(1, 0.75, 0.7)))
	info.add_child(_rotulo("●  Caverna: túneis com minério no morro de pedra", 17, Color(0.8, 0.9, 1.0)))
	if not jogo.horda.is_empty():
		info.add_child(_rotulo("Vermelho com aro: horda atacando", 17, Color(1, 0.4, 0.3)))
	var achados: int = c.tesouros.filter(func(t): return t.achado).size()
	info.add_child(_rotulo("Tesouros enterrados: %d de %d" % [achados, c.TESOUROS], 18, Color(1, 0.85, 0.45)))
	info.add_child(_rotulo("", 8))
	var metas: Array = c.METAS
	info.add_child(_rotulo("Metas do construtor: %d de %d" % [mini(int(c.meta), metas.size()), metas.size()], 22, OURO))
	for k in 4:
		var i := int(c.meta) + k
		if i >= metas.size():
			if k == 0:
				info.add_child(_rotulo("Todas cumpridas!", 17, Color(0.6, 1.0, 0.6)))
			break
		var mt: Array = metas[i]
		var txt: String = ("▶ " if k == 0 else "   ") + String(mt[1])
		if k == 0:
			txt += "  (%d/%d)" % [mini(int(c.contas.get(mt[2], 0)), int(mt[3])), int(mt[3])]
		var r := _rotulo(txt, 17 if k == 0 else 15, TEXTO if k == 0 else Color(0.75, 0.7, 0.62))
		info.add_child(r)
		if k == 0:
			var d := _rotulo("   " + String(mt[4]), 15, Color(0.75, 0.9, 0.7))
			d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			d.custom_minimum_size = Vector2(400, 0)
			info.add_child(d)

# ================= estatísticas =================
func _j_estatisticas() -> void:
	var v := _painel("Estatísticas da Yukmei", 940, 640)
	var c: Dictionary = E.s.get("contas", {})
	var tempo := int(E.s.get("tempo", 0.0))
	var chefes := 0
	for k in E.s.chefes:
		chefes += int(E.s.chefes[k])
	var melhor_m := 0
	var melhor_t := 0
	for k in E.s.masmorras:
		if int(E.s.masmorras[k]) > melhor_m:
			melhor_m = int(E.s.masmorras[k])
			melhor_t = int(k)
	var linhas := [
		["Tempo de jogo", "%dh %02dmin" % [tempo / 3600, (tempo / 60) % 60]],
		["Nível", ("%d · Maestria %d" % [int(E.s.nivel), int(E.s.get("mestre", 0))]) if int(E.s.nivel) >= D.NIVEL_MAX else str(int(E.s.nivel))],
		["Poder", str(E.poder())],
		["Monstros derrotados", str(int(E.s.abates))],
		["Chefes derrotados", str(chefes)],
		["Melhor masmorra", ("andar %d da %s" % [melhor_m, D.MASMORRAS[melhor_t]]) if melhor_m > 0 else "nenhuma ainda"],
		["Maior sequência de abates", "%d" % int(E.s.get("seq_melhor", 0))],
		["Desafios dos Chefes vencidos", "%d" % int(E.s.contas.get("desafios_chefes", 0))],
		["Recorde da arena", ("onda %d" % int(E.s.get("arena_melhor", 0))) if int(E.s.get("arena_melhor", 0)) > 0 else "ainda não lutou"],
		["Maior golpe", str(int(c.get("maior_dano", 0)))],
		["Ouro dos monstros", str(int(c.get("ouro_monstros", 0)))],
		["Missões cumpridas", "%d de %d" % [mini(int(E.s.missao), E.lista_missoes().size()), E.lista_missoes().size()]],
		["Conquistas", "%d de %d" % [E.s.conquistas.size(), D.CONQUISTAS.size()]],
		["Monstros dourados", str(int(c.get("dourados", 0)))],
		["Ecos vencidos", str(int(c.get("ecos", 0)))],
		["Peixes pescados", str(int(c.get("peixes", 0)))],
		["Pratos comidos", str(int(c.get("pratos", 0)))],
		["Armadilhas evitadas", str(int(c.get("armadilhas", 0)))],
		["Quedas", str(int(c.get("mortes", 0)))],
	]
	var ic_est := ["passe_vesper", "pocao_xp", "furia", "espada", "reliquia_epica", "passe_caverna", "laminas", "golpe_fatal", "chapeu_aco", "meteoro", "passe_forja", "tomo", "runa_lendaria", "dourado", "fragmento", "lambari", "ensopado", "botas_aco", "alma_geada"]
	var g := _grade(v, 5)
	for i in linhas.size():
		var ln: Array = linhas[i]
		g.add_child(_tile(ic_est[i] if i < ic_est.size() else "dourado", String(ln[1]), String(ln[0]), null, OURO, Vector2(166, 146)))

# ================= atividades: tudo que tem hora ou é diário, num lugar só =================
func _hm(seg: int) -> String:
	seg = maxi(0, seg)
	if seg >= 3600:
		return "%dh%02d" % [seg / 3600, (seg % 3600) / 60]
	return "%d min" % maxi(1, int(ceil(seg / 60.0)))

func _j_atividades() -> void:
	var v := _painel("Atividades", 1000, 640)
	var bz := E.bencao()
	v.add_child(_rotulo("Hoje: %s (%s)" % [bz[1], bz[2]], 20, OURO))
	var l := _rolagem(v)
	var agora_s := int(Time.get_unix_time_from_system())
	var hoje := Time.get_date_string_from_system()
	var nv := int(E.s.nivel)
	var linhas := []
	# [nome, situação, pronto?, ação]
	linhas.append(["Prêmio do dia", "pronto para pegar (abre ao entrar no jogo)" if E.diario_pronto() else "já pego hoje", E.diario_pronto(), null])
	var cl: Array = E.cacadas().get("lista", [])
	var feitas := cl.filter(func(c): return c.feito).size()
	var pegas := cl.filter(func(c): return c.get("pego", false)).size()
	var novas := _cacada_resta()
	linhas.append(["Quadro de Caçadas", "%d de %d feitas · %d prêmio(s) para pegar · quadro novo em %s" % [feitas, cl.size(), feitas - pegas, _hm(novas)], feitas > pegas, null])
	if nv >= 30:
		var feito_c: bool = String(E.s.get("chefes_dia", "")) == hoje
		linhas.append(["Desafio dos Chefes", "feito hoje" if feito_c else "disponível (Portal)", not feito_c, null])
	if nv >= jogo.CERCO_NV:
		var fc: int = jogo.cerco_falta()
		linhas.append(["Cerco da Vila", "pronto (sino no Quadro)" if fc <= 0 else "pronto em " + _hm(fc), fc <= 0, null])
	var prontos := 0
	var ocupados := 0
	for i in 6:
		if E.horta_pronta(i):
			prontos += 1
		elif not E.horta_canteiro(i).is_empty():
			ocupados += 1
	var rdp := E.roda_preco()
	linhas.append(["Roda da Fortuna", "giro grátis disponível (praça da vila)" if rdp == 0 else ("giros de hoje acabaram" if rdp < 0 else "giro grátis já usado · extra por %d ouro" % rdp), rdp == 0, null])
	linhas.append(["Horta da vila", "%d pronto(s) para colher · %d crescendo · %d vazio(s)" % [prontos, ocupados, 6 - prontos - ocupados], prontos > 0, null])
	var ex_p := 0
	var ex_f := 0
	for pid in E.s.get("pets", []):
		if E.expedicao_pronta(String(pid)):
			ex_p += 1
		elif not E.expedicao(String(pid)).is_empty():
			ex_f += 1
	if not E.s.get("pets", []).is_empty():
		linhas.append(["Expedições", "%d voltaram · %d fora" % [ex_p, ex_f], ex_p > 0, null])
	var dados_p := 0
	for quem in D.AMIZADE:
		if E.presente_hoje(quem):
			dados_p += 1
	linhas.append(["Presentes aos moradores", "%d de %d hoje" % [dados_p, D.AMIZADE.size()], dados_p < D.AMIZADE.size(), null])
	var cd: Dictionary = E.s.get("corrida_dia", {})
	var cor_f := 0
	var abertos := int(E.s.get("mundos_abertos", 1))
	for k in abertos:
		if String(cd.get(str(k), "")) == hoje:
			cor_f += 1
	linhas.append(["Corrida das Argolas", "prêmio do dia pego em %d de %d mundo(s)" % [cor_f, abertos], cor_f < abertos, null])
	if nv >= 8:
		var rp := int(E.s.get("rival", {}).get("prox", 0)) - agora_s
		linhas.append(["Rival Kael", "pode aparecer a qualquer momento nos mundos" if rp <= 0 else "volta em " + _hm(rp), rp <= 0, null])
	var mc := E.merc_ativo()
	linhas.append(["Mercenário", ("%s com você · faltam %s" % [mc[1], _hm(int(E.s.merc.ate) - agora_s)]) if not mc.is_empty() else "ninguém contratado (Quadro de Caçadas)", false, null])
	var mem_t := 0
	for k in 6:
		mem_t += jogo.memorias_achadas(k).size()
	linhas.append(["Memórias de Aldren", "%d de 30 achadas" % mem_t, false, null])
	var fig_at := {"Prêmio do dia": "passe_forja", "Quadro de Caçadas": "tomo", "Desafio dos Chefes": "reliquia_epica", "Cerco da Vila": "chapeu_aco",
		"Horta da vila": "semente", "Expedições": "passe_forja", "Presentes aos moradores": "colar", "Corrida das Argolas": "passe_rio",
		"Rival Kael": "espada", "Mercenário": "peitoral_aco", "Memórias de Aldren": "cristal", "Roda da Fortuna": "ciclone"}
	var g_at := _grade_simples(l, 4)
	for ln in linhas:
		var pronto: bool = ln[2]
		var fig := String(fig_at.get(String(ln[0]), "passe_forja"))
		var tl := _tile(fig, String(ln[0]), String(ln[1]), null, Color(0.55, 1.0, 0.55) if pronto else Color(0.72, 0.62, 0.45), Vector2(240, 158), not pronto)
		g_at.add_child(tl)
	l.add_child(_rotulo("Verde: tem algo para fazer ou pegar agora.", 16, Color(0.6, 0.85, 0.6)))

func _cacada_resta() -> int:
	var c: Dictionary = E.cacadas()
	return int(c.get("gerado", 0)) + E.CACADA_HORAS * 3600 - int(Time.get_unix_time_from_system())

# ================= menu =================
func _j_menu() -> void:
	var v := _painel("Menu", 960, 640)
	var g := _grade_simples(v, 5)
	if jogo and jogo.lugar == "livre": # na ilha só sobrou o prêmio diário (André 2026-12-16)
		g.add_child(_tile("tomo", "Prêmio do dia", "", func(): abrir("diario")))
		var prontas: int = jogo.construcao.tarefas_prontas()
		g.add_child(_tile("lenha", "Tarefas do dia", ("%d pronta%s" % [prontas, "s" if prontas > 1 else ""]) if prontas > 0 else "", func(): abrir("tarefas"), Color(0.55, 1.0, 0.55) if prontas > 0 else Color(1, 0.82, 0.35)))
		var cc: Array = jogo.construcao.colecao_conta()
		g.add_child(_tile("concha", "Coleção da ilha", "%d de %d" % [cc[0], cc[1]], func(): abrir("colecao")))
	else:
		g.add_child(_tile("tomo", "Atividades do dia", "", func(): abrir("atividades")))
	g.add_child(_tile("passe_forja", "Salvar agora", "", func():
		E.salvar()
		E.aviso("Jogo salvo.")
		fechar()))
	var mus: bool = E.s.get("musica_on", true)
	g.add_child(_tile("danca", "Música", "ligada" if mus else "desligada", func():
		E.s.musica_on = not E.s.get("musica_on", true)
		if E.s.musica_on: jogo.musica.play()
		else: jogo.musica.stop()
		refazer(), OURO if mus else Color(0.55, 0.5, 0.45), Vector2(168, 150), not mus))
	var sons: bool = E.s.get("sons_on", true)
	g.add_child(_tile("grito", "Efeitos sonoros", "ligados" if sons else "desligados", func():
		E.s.sons_on = not E.s.get("sons_on", true)
		refazer(), OURO if sons else Color(0.55, 0.5, 0.45), Vector2(168, 150), not sons))
	var ca: bool = E.s.get("cam_alvo", true)
	g.add_child(_tile("redemoinho", "Câmera no alvo", "gira sozinha na luta" if ca else "desligada", func():
		E.s.cam_alvo = not E.s.get("cam_alvo", true)
		refazer(), OURO if ca else Color(0.55, 0.5, 0.45), Vector2(168, 150), not ca))
	g.add_child(_tile("magia", "Gráficos", ["Leve (rápido)", "Médio", "Alto (bonito)"][E.graficos()], func():
		E.mudar_graficos((E.graficos() + 1) % 3)
		jogo.aplicar_graficos()
		E.aviso("Gráficos mudados. Vale por completo ao trocar de lugar.")
		refazer()))
	g.add_child(_tile("cristal", "Modo foto", "esconde a tela", func():
		fechar()
		jogo.modo_foto(true)))
	g.add_child(_tile("tomo", "Guia do jogo", "", func(): abrir("guia")))
	g.add_child(_tile("runa_lendaria", "Novidades", "", func(): abrir("novidades")))
	g.add_child(_tile("pocao_xp", "Estatísticas", "", func(): abrir("estatisticas")))
	g.add_child(_tile("colar", "Créditos", "", func():
		dados["cred"] = not dados.get("cred", false)
		refazer()))
	g.add_child(_tile("evasao", "Sair para o título", "", func():
		E.salvar()
		fechar()
		jogo.titulo = true
		jogo.ir_para("livre", 0, 1)
		jogo.heroi.visible = false
		jogo.cam_dist = 16.0
		abrir_titulo(), Color(0.85, 0.5, 0.4)))
	if dados.get("cred", false):
		var c := _rolagem(v)
		c.add_child(_rotulo("Yukmei: VRoid Studio (André). Feras: Mixamo (Adobe) e Golem de Magma (André). Bichos, dinossauros, moradores, natureza e objetos: Quaternius (CC0). Masmorra e minérios: KayKit (CC0). Texturas: Poly Haven (CC0). Sons: Kenney (CC0). Músicas: Pixabay e kiluaboy (CC0). Animações: Mixamo. Fonte: Alegreya Sans (OFL).", 17, Color(0.85, 0.8, 0.7)))

# ================= epílogo: depois do último chefe =================
func _j_epilogo() -> void:
	var v := _painel("O Véu se fecha", 980, 640)
	var l := _rolagem(v)
	for par in [
		"O Senhor do Abismo cai, e com ele o último caco do Véu se apaga. Lá no alto, a rachadura que dividia o céu começa a costurar a si mesma, devagar, como uma ferida que finalmente pode sarar.",
		"Na Vila de Aurora, Tomás larga a lança e ri pela primeira vez em meses. Selene guarda os seis cacos num baú de ferro. Brunilda já fala em forjar uma lâmina com eles. Otávio quer vender os ingressos para a história.",
		"Mas o Trono do Abismo ainda ecoa. Os monstros que o Véu despertou não somem de uma hora para outra, e cada eco lá embaixo é mais forte que o anterior. A jornada de Yukmei não acabou: agora ela é escolha dela.",
	]:
		var r := _rotulo(par, 20, Color(0.95, 0.9, 0.82))
		r.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.add_child(r)
		l.add_child(_rotulo("", 6))
	l.add_child(_rotulo("Sua jornada", 26, OURO))
	var tempo := int(E.s.get("tempo", 0.0))
	var masm := 0
	for k in E.s.get("masmorras", {}):
		masm = maxi(masm, int(E.s.masmorras[k]))
	for linha in [
		"Tempo de jogo: %d h %02d min" % [tempo / 3600, (tempo / 60) % 60],
		"Nível %d  ·  Poder %d" % [int(E.s.nivel), E.poder()],
		"Monstros derrotados: %d" % int(E.s.abates),
		"Conquistas: %d de %d" % [E.s.conquistas.size(), D.CONQUISTAS.size()],
		"Andar mais fundo numa masmorra: %d" % masm,
	]:
		l.add_child(_rotulo("•  " + linha, 19))
	l.add_child(_rotulo("", 6))
	l.add_child(_rotulo("Daqui em diante", 26, OURO))
	for linha in ["Suba até o nível 300 e depois a Maestria, sem fim.", "Desça nos Ecos do Totem do Desafio, cada vez mais fundo.", "Arena dos Campeões, Desafio dos Chefes, monstros lendários e masmorras amaldiçoadas esperam por você."]:
		l.add_child(_rotulo("•  " + linha, 19))
	l.add_child(_rotulo("", 6))
	var cr := _rotulo("Crônicas de Yukmei, uma aventura do André. Yukmei: VRoid Studio. Modelos: Quaternius e KayKit (CC0), Mixamo. Texturas: Poly Haven. Sons: Kenney. Músicas: Pixabay e kiluaboy.", 16, Color(0.7, 0.65, 0.58))
	cr.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_child(cr)
	var b := _botao("Continuar a jornada", fechar)
	b.custom_minimum_size = Vector2(320, 56)
	b.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(b)

# ================= mercenários =================
func _j_mercenarios() -> void:
	var v := _painel("Mercenários", 900, 560)
	v.add_child(_rotulo("Contrate alguém para lutar do seu lado por %d minutos (tempo real). Recontratar a mesma pessoa soma o tempo. O preço acompanha o seu nível." % D.MERC_MIN, 17, Color(0.85, 0.8, 0.7)))
	var at := E.merc_ativo()
	if not at.is_empty():
		var falta := int(E.s.merc.ate) - int(Time.get_unix_time_from_system())
		v.add_child(_rotulo("Com você agora: %s · faltam %d min" % [at[1], int(ceil(falta / 60.0))], 20, Color(0.7, 0.9, 1.0)))
	var fila := HBoxContainer.new()
	fila.alignment = BoxContainer.ALIGNMENT_CENTER
	fila.add_theme_constant_override("separation", 24)
	v.add_child(fila)
	for x in D.MERCENARIOS:
		var p := E.merc_preco(x)
		var mesmo: bool = not at.is_empty() and at[0] == x[0]
		var pc := PanelContainer.new()
		pc.add_theme_stylebox_override("panel", _moldura(Color(0.55, 0.95, 0.6) if mesmo else Color(0.6, 0.48, 0.3), Color(0.12, 0.1, 0.08, 0.96), 3 if mesmo else 2))
		pc.custom_minimum_size = Vector2(380, 0)
		fila.add_child(pc)
		var cv := VBoxContainer.new()
		cv.add_theme_constant_override("separation", 6)
		pc.add_child(cv)
		var rt := _retrato(String(x[1]).get_slice(",", 0))
		rt.custom_minimum_size = Vector2(360, 200)
		cv.add_child(rt)
		var nm := _rotulo(String(x[1]), 23, OURO)
		nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		cv.add_child(nm)
		var fx := HBoxContainer.new()
		fx.alignment = BoxContainer.ALIGNMENT_CENTER
		fx.add_theme_constant_override("separation", 14)
		cv.add_child(fx)
		fx.add_child(_tile("atacar", "%d%%" % int(float(x[3]) * 100), "do seu ataque", null, Color(1, 0.75, 0.5), Vector2(120, 112)))
		var ds := _rotulo(String(x[5]), 16, Color(0.85, 0.8, 0.7))
		ds.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		ds.custom_minimum_size = Vector2(220, 0)
		ds.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		fx.add_child(ds)
		var b := _botao(("Mais %d min" % D.MERC_MIN if mesmo else "Contratar") + " · %d ouro" % p, _contratar.bind(String(x[0])), int(E.s.ouro) >= p)
		b.custom_minimum_size = Vector2(0, 54)
		cv.add_child(b)

func _contratar(id: String) -> void:
	jogo.contratar_merc(id)
	refazer()

# ================= relíquias =================
func _j_reliquias() -> void:
	var v := _painel("Relíquias dos Chefes", 1100, 640)
	var eq: Array = E.s.get("reliq_eq", [])
	v.add_child(_rotulo("Cada chefe de mundo guarda uma relíquia: a primeira vitória sempre dá, depois %d%% de chance. Repetida sobe de nível (até %d). Equipe %d agora%s." % [int(D.RELIQUIA_CHANCE * 100), D.RELIQUIA_MAX, E.reliquia_slots(), "" if E.reliquia_slots() > 1 else "; a 2ª vaga abre no nível 150"], 17, Color(0.85, 0.8, 0.7)))
	var l := _rolagem(v)
	var g := _grade_simples(l, 3)
	for r in D.RELIQUIAS:
		var nv := int(E.s.get("reliquias", {}).get(r[0], 0))
		var usando: bool = r[0] in eq
		var pc := PanelContainer.new()
		pc.custom_minimum_size = Vector2(340, 0)
		pc.add_theme_stylebox_override("panel", _moldura(OURO if usando else (Color(0.75, 0.5, 1.0) if nv > 0 else Color(0.35, 0.3, 0.28)), Color(0.12, 0.1, 0.12, 0.96), 3 if usando else 2))
		g.add_child(pc)
		var cv := VBoxContainer.new()
		cv.add_theme_constant_override("separation", 4)
		pc.add_child(cv)
		var topo := HBoxContainer.new()
		topo.alignment = BoxContainer.ALIGNMENT_CENTER
		topo.add_theme_constant_override("separation", 12)
		cv.add_child(topo)
		var tr := TextureRect.new()
		tr.texture = load("res://icones/%s.png" % String(r[5]))
		tr.modulate = Color(r[6]) if nv > 0 else Color(0.25, 0.25, 0.25)
		tr.custom_minimum_size = Vector2(96, 96)
		tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		topo.add_child(tr)
		var fr: Control = _retrato_fig(_tex_monstro(String(r[2])), nv > 0)
		fr.custom_minimum_size = Vector2(84, 84)
		fr.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		if nv == 0:
			(fr.get_child(0) as TextureRect).modulate = Color(0, 0, 0, 0.7)
		topo.add_child(fr)
		var chefe_nome := ""
		for mu in D.MUNDOS:
			if mu.chefe == r[2]:
				chefe_nome = mu.nome_chefe
		var nm := _rotulo(String(r[1]), 21, Color(0.85, 0.6, 1.0) if nv > 0 else Color(0.55, 0.5, 0.5))
		nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		cv.add_child(nm)
		if nv > 0:
			var pips := _rotulo("".join(range(D.RELIQUIA_MAX).map(func(i): return "●" if i < nv else "○")), 16, Color(0.85, 0.6, 1.0))
			pips.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			cv.add_child(pips)
		var val := float(r[4]) * maxi(nv, 1)
		var ef := _rotulo(String(r[7]) % ("%.0f" % val), 16, Color(0.85, 0.8, 0.7) if nv > 0 else Color(0.5, 0.48, 0.45))
		ef.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		ef.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		cv.add_child(ef)
		var de := _rotulo("de: " + chefe_nome, 14, Color(0.7, 0.65, 0.6))
		de.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		cv.add_child(de)
		if nv > 0:
			var b := _botao("Tirar" if usando else "Equipar", _reliquia_trocar.bind(String(r[0])))
			b.custom_minimum_size = Vector2(0, 48)
			if usando:
				b.add_theme_color_override("font_color", OURO)
			cv.add_child(b)
		else:
			var tr2 := _rotulo("Vença o chefe para ganhar", 14, Color(0.55, 0.5, 0.48))
			tr2.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			cv.add_child(tr2)

func _reliquia_trocar(id: String) -> void:
	E.reliquia_trocar(id)
	jogo.som("clique")
	refazer()

# ================= guia =================
const GUIA := [
	["Lutar", "Toque em Atacar perto de um monstro. Habilidades ficam nos botões redondos; Rolar desvia. Desviar bem na hora do golpe garante um crítico. O botão AUTO caça sozinho. Para escolher o alvo, toque no monstro na tela."],
	["Armas", "A arma muda o estilo: Espada (rápida), Montante (espada de duas mãos, lenta e larga, golpes que atordoam), Adagas (duas lâminas, muito rápidas, crítico e veneno) e Cajado (magia de longe). Cada arma tem 6 habilidades; escolha 4 em Herói > Habilidades."],
	["Aprimorar habilidades", "Em Herói > Habilidades, cada habilidade sobe até +10 com ouro e Essência (Pedra Rúnica a partir do +6): +12% de dano e 3% menos espera por nível."],
	["Companheiros", "Os filhotes da loja lutam ao seu lado e sobem até o nível 20 com as lutas: cada nível dá +1% da sua força e deixa o bicho maior."],
	["Lendários", "Peças Lendárias e Míticas trazem um poder: Eco (golpe duplo), Chama (queima), Geada (congela), Vida (cura ao derrotar), Trovão (raio no crítico) ou Fúria (mais força com menos vida). Duas peças com o mesmo poder somam."],
	["Elites", "Monstros elite têm um poder: Veloz (anda e bate mais rápido), Vampírico (cura ao acertar), Explosivo (explode ao morrer: saia do círculo), Gélido (deixa você lenta) ou Blindado (resiste até a metade da vida)."],
	["Monstro lendário", "De tempos em tempos um monstro lendário aparece num mundo, marcado de roxo no minimapa. Ele é bem mais forte e some em 5 minutos se ninguém mexer com ele. Derrotar garante equipamento Lendário, runas e gema."],
	["Saque automático", "Na Loja (aba de vender), o botão Saque automático escolhe o que fazer com peças Comuns ou Incomuns que caem dos monstros: guardar, vender na hora ou desmontar em essência e fragmentos. Peça melhor que a que você veste sempre vai para a mochila."],
	["Sequência de abates", "Derrube monstros um atrás do outro, com até 6 segundos entre eles: cada abate da sequência soma +1% de experiência, até +50%. O contador aparece no alto da tela."],
	["Mercenários", "No Quadro de Caçadas, botão Mercenários: contrate Brenna (espadachim, corte duplo) ou Odo (veterano, grito que aumenta o seu ataque) para lutar do seu lado por 30 minutos. Eles seguem você por todos os lugares e somam com o companheiro."],
	["Golpe do companheiro", "A cada 9 segundos de luta o companheiro usa o golpe especial dele: Raptor morde 3 vezes, Tricerátops dá uma investida que atordoa, T-Rex ruge e atordoa quem estiver perto, Parassaurolofo cura você, Estegossauro gira a cauda em área e Apatossauro dá um pisão que acerta todo mundo em volta."],
	["Diário do Explorador", "Cai de monstros (mais de chefes e elites) e de baús antigos. Leia num mundo: aparece um X vermelho no mapa e no minimapa. Chegando lá a Yukmei cava um baú com ouro, gema, pedra rúnica e um equipamento bom. Às vezes guardiões saem da terra: derrote-os e cave de novo."],
	["Aurora boreal", "Nas noites limpas dos Picos de Geada, uma aurora boreal aparece no céu. Enquanto ela brilha, os monstros dão 15% mais experiência."],
	["Fogueira de acampamento", "Faça um Kit de Acampamento na Bancada (6 madeiras de carvalho e 2 ervas de vida). Use no mundo, longe de monstros: a fogueira dura 2 minutos, recupera vida e mana de quem fica perto e, depois de 5 segundos, dá o bônus Descansado (+10% de experiência por 10 minutos)."],
	["Roda da Fortuna", "Fica na praça da vila. Um giro grátis por dia; depois, até 5 giros extras pagos com ouro (o preço sobe a cada giro). Prêmios: ouro, poções, essência, gemas, elixir de experiência e pedra rúnica."],
	["Espectros", "À noite, alguns monstros nascem como espectros: brilham azulados e meio transparentes, correm mais, dão 50% mais experiência e às vezes soltam Essência Arcana."],
	["Lua de Sangue", "Do nível 10 em diante, algumas noites a lua fica vermelha. Os monstros que nascem nessa noite brilham em vermelho: batem 25% mais forte e têm 30% mais vida, mas dão o dobro de experiência, 50% mais ouro e mais essência. Acaba quando amanhece."],
	["Modo foto", "Menu > Modo foto esconde botões e barras. Arraste para girar a câmera, faça pinça para aproximar (vai mais perto e mais longe que o normal) e use o joystick para andar. Tire o print do celular e toque em Sair da foto."],
	["Atividades", "Menu > Atividades do dia mostra tudo que é diário ou tem hora marcada: prêmio do dia, caçadas, desafio dos chefes, cerco, horta, expedições, presentes, corrida, rival, mercenário e memórias. Verde quer dizer que dá para fazer ou pegar agora."],
	["Golpe Supremo", "Do nível 5 em diante, o botão redondo acima das habilidades enche enquanto você bate e apanha. Cheio, ele brilha: toque para soltar o golpe supremo da sua arma (Lâmina da Aurora na espada, Terremoto no montante, Chuva de Estrelas no cajado, Dança das Sombras nas adagas). Acerta tudo em volta com muita força e deixa você intocável por um instante."],
	["Estrela cadente", "Em noites limpas, às vezes uma estrela cadente risca o céu e aparece o botão Fazer um pedido por alguns segundos. Toque a tempo e ganhe por 10 minutos um desejo: mais experiência, mais ouro ou mais sorte."],
	["Rival", "Do nível 8 em diante, Kael aparece nos mundos de tempos em tempos (uns 25 minutos) para um duelo. Ele tem o seu nível, bem mais vida e fica mais forte a cada derrota. Vencer dá ouro, pedra rúnica e um equipamento Épico ou melhor. Se você fugir para longe ou cair, ele volta mais tarde."],
	["Memórias de Aldren", "Cada mundo esconde 5 cristais roxos com o diário de Aldren, o último vigia do céu, que viu o Véu rachar. Quando um está perto, você ouve um som e aparece um aviso. Cada memória dá essência; achar as 5 de um mundo dá ouro e pedras rúnicas. As já lidas ficam no Mapa."],
	["Exploração", "O mapa grande de cada mundo começa escuro e vai clareando por onde a Yukmei passa. Com 25%, 50%, 75% e 90% explorado você ganha ouro e essência (e pedra rúnica nos dois últimos). O total aparece no Mapa."],
	["Corrida das Argolas", "No acampamento de cada mundo há uma bandeira de largada. Toque em Usar e passe pelas argolas douradas da estrada (a próxima aparece no minimapa). Cada argola dá mais tempo; a última é roxa. Vale a pé ou a cavalo. A primeira vitória do dia em cada mundo dá medalhas da arena e essência, e o recorde fica guardado."],
	["Amizade", "Na vila, chegue perto de Brunilda, Otávio, Selene, Tomás ou Marta e toque em Falar. Dê um presente por dia a cada um: o que a pessoa gosta vale mais, e o que ela ADORA vale muito mais. Cada coração novo traz um presente de volta; com 5 corações vem metade de um bônus permanente e com 10, o bônus inteiro (defesa, ouro, experiência, ataque ou vida)."],
	["Recursos ricos", "Andando pelos mundos, de vez em quando um veio de minério, uma árvore ou um canteiro começa a brilhar (estrela dourada no minimapa). Ele rende o triplo e às vezes essência, mas some em 4 minutos."],
	["Óleos de arma", "Na Alquimia (nível 20+) faça óleos com ervas e essência. Use pela mochila: por 10 minutos a arma ganha um poder lendário (Chama, Eco, Trovão ou Geada), somando com o poder que a arma já tiver."],
	["Esquiva perfeita", "Role (botão de rolar) bem na hora em que um monstro vai acertar: o tempo desacelera e os próximos 2 golpes são críticos garantidos."],
	["Procurados", "Todo Quadro de Caçadas novo traz um procurado: um monstro com nome, bem mais forte, que aparece longe quando você entra no mundo dele (mira vermelha no minimapa). A recompensa é o triplo de uma caçada, com pedra rúnica."],
	["Auras", "Em Herói > Aparência, escolha uma aura: faíscas coloridas em volta da Yukmei. Cada uma é liberada por um marco (nível 100, 150, 200 e 300, 15 conquistas, onda 30 na Arena, fechar o Véu)."],
	["Cerco da Vila", "A partir do nível 15, de 4 em 4 horas (tempo real), toque o sino no Quadro de Caçadas: 5 ondas de monstros entram pelas estradas e atacam o cristal da fonte. Se o cristal cair, acabou. Vença as 5 para ganhar equipamento Épico ou melhor e runas."],
	["Relíquias", "Cada chefe de mundo guarda uma relíquia com um poder próprio (vida, ataque, crítico, defesa, experiência e ouro, recarga). A primeira vitória sobre o chefe sempre dá a dele; depois a chance é pequena e a repetida sobe de nível. Equipe em Herói > Relíquias: 1 vaga, 2 a partir do nível 150."],
	["Títulos e glória", "Em Herói > Conquistas, cada conquista recebida soma +0,4% de ataque, vida e defesa. Toque em Usar título numa conquista recebida para exibir o nome dela sobre a cabeça da Yukmei."],
	["Desafio dos Chefes", "No Portal dos Mundos (nível 30+), uma vez por dia: enfrente os chefes de todos os mundos que você abriu, um atrás do outro, no seu nível. Vencer todos dá equipamento Lendário, medalhas e runas."],
	["Talentos", "Herói > Talentos: 1 ponto a cada 5 níveis (e 1 a cada 2 de maestria). Três árvores: Ataque, Defesa e Utilidade, 5 talentos cada, até 5 pontos por talento. Dá para refazer pagando ouro."],
	["Fusão", "Na Forja, aba Fusão: 3 peças da mesma raridade viram 1 da raridade seguinte (até Mítico), no maior nível das três. As gemas voltam."],
	["Expedições", "No Quadro de Caçadas da vila, botão Expedições: mande um companheiro explorar um mundo por 30 minutos, 2 horas ou 8 horas (tempo real, até com o jogo fechado). Ele volta com materiais, ouro e, nas longas, runas e gemas."],
	["Bênção do dia", "Cada dia da semana traz um bônus, mostrado embaixo do mapa na vila: domingo ouro, segunda experiência, terça mineração, quarta sorte, quinta masmorras, sexta colheita e corte, sábado elites."],
	["Horta", "A oeste da praça da vila. Plante sementes de ervas nos 6 canteiros: elas crescem no tempo real, mesmo com o jogo fechado. Cada mundo aberto libera uma erva nova. Colher dá ervas para poções e pratos e experiência de colheita."],
	["Domínio de arma", "Cada tipo de arma (espada, montante, adagas, cajado) sobe de nível com os monstros que você derrota usando ela, até o 50. Cada nível dá +1% de ataque com essa arma; nos níveis 10, 25 e 50 ganha um bônus próprio. Veja em Herói."],
	["Arena dos Campeões", "No Portal dos Mundos da vila (nível 10+). Ondas sem fim no seu nível, um campeão a cada 5 ondas. Cada onda dá ouro e medalhas; troque as medalhas na loja por runas, gemas e baús de equipamento Épico ou Lendário. Saia pelo portal ou ao cair: o que ganhou fica."],
	["Andares amaldiçoados", "Do andar 3 em diante, um andar pode vir amaldiçoado: monstros Furiosos (+30% ataque), Robustos (+50% vida), Apressados (+30% velocidade) ou Hordas (mais monstros por sala). Vencer dá +40% de XP e ouro e um prêmio a mais."],
	["Viagem rápida", "No mundo, o acampamento, o Totem, a entrada da masmorra, as ruínas e a arena do chefe viram pontos de viagem quando você passa perto. Abra o Mapa e toque em Ir."],
	["Cavalo", "Compre um cavalo no estábulo da loja da vila e toque no botão Cavalo. Montada ela anda bem mais rápido; ao atacar, usar habilidade ou levar golpe, desce sozinha."],
	["Subir de nível", "Monstros, masmorras, caçadas do quadro e missões dão experiência. À noite, os monstros do mundo dão +20%. Cada nível dá 3 pontos de atributo (Herói)."],
	["Equipamento", "8 peças. Raridade: Comum, Incomum, Raro, Épico, Lendário e Mítico. Vista 3, 5 ou 7 peças do mesmo mundo para bônus de conjunto. Todas as 8 peças aparecem na Yukmei (o elmo vira uma tiara de metal e o anel fica no dedo da mão esquerda). Na mochila, toque numa peça para provar antes de vestir, ou toque num encaixe da boneca para ver só as peças daquele lugar."],
	["Forja", "Fundir minério em barras, forjar peças, aprimorar até +20, reforjar atributos com Pedra Rúnica, engastar gemas e desmontar o que não serve (vira Essência e fragmentos)."],
	["Gemas", "Rubi (ataque), Esmeralda (vida), Safira (defesa), Topázio (crítico) e Ametista (sorte). Saem da mineração, de chefes e de masmorras. 3 iguais viram 1 do nível seguinte."],
	["Tempo dos mundos", "Cada mundo tem seu tempo, que vem de vez em quando por alguns minutos: chuva nos Campos e na Floresta (ervas em dobro), tempestade de areia no Deserto (mineração em dobro), nevasca nos Picos (corte em dobro), chuva de cinzas no Vulcão (+25% de experiência) e aurora astral no Abismo (gemas 3x)."],
	["Coleta e pesca", "Minere, corte e colha nos mundos. No cais da vila dá para pescar: espere a boia afundar e puxe."],
	["Cozinha", "Na Alquimia e cozinha, peixes e ervas viram pratos: ataque, vida, defesa ou experiência a mais por 15 minutos. Um prato por vez."],
	["Masmorras", "Cada andar pede uma chave do mundo (Bancada ou Loja). As masmorras vão até o andar 15; o Abismo Etéreo não tem fim."],
	["Eventos", "Hordas aparecem no mapa de tempos em tempos. Um monstro dourado às vezes surge e foge: derrote em 45 segundos para ganhar tesouro."],
	["Acampamento", "Todo mundo tem um acampamento na entrada: mercador viajante (loja), batedora com dicas e o Totem do Desafio, que chama um eco do chefe no seu nível a cada 8 minutos (gema, Pedra Rúnica e equipamento)."],
	["Bandidos", "Acampamentos abandonados viraram esconderijo de bandidos, com Capitão ou Capitã. Humanos carregam o dobro de ouro."],
	["Fim de jogo", "Depois do nível 300, a experiência vira Maestria: cada ponto dá +0,5% de ataque, vida e defesa, sem limite."],
	["Todo dia", "Entre todo dia para o prêmio diário (7 dias seguidos). Fora do jogo, a Yukmei treina sozinha por até 8 horas."],
]
const ICONE_GUIA := {"Tocar no chão": "atacar", "A ilha": "semente", "Barra de 10": "pedra", "Botão de ação": "lenha", "Construir": "passe_forja", "Estações": "barra_ferro", "Minério e cavernas": "minerio_cobre", "Comida e ervas": "peixe_assado", "Tesouros": "dourado", "Tarefas do dia": "lenha", "Coleção": "concha", "Natal": "dourado", "Criação": "ovo", "Modos": "passe_forja", "Fome e queda": "peixe_assado", "Fornalha": "barra_cobre", "Trigo e pão": "semente", "Escada de mão": "lenha", "Craft": "passe_forja", "Bichos": "ovo", "Caixote da praia": "lenha", "Mergulho": "concha", "Barco": "lenha", "Noite": "tomo", "Lutar": "atacar", "Armas": "espada", "Aprimorar habilidades": "poderoso", "Companheiros": "semente", "Lendários": "runa_lendaria",
	"Elites": "furia", "Monstro lendário": "reliquia_epica", "Saque automático": "passe_forja", "Sequência de abates": "laminas", "Mercenários": "cruzado",
	"Golpe do companheiro": "investida", "Diário do Explorador": "tomo", "Aurora boreal": "chuva", "Fogueira de acampamento": "lenha", "Roda da Fortuna": "passe_forja",
	"Espectros": "alma_geada", "Lua de Sangue": "meteoro", "Modo foto": "cristal", "Atividades": "tomo", "Golpe Supremo": "golpe_fatal", "Estrela cadente": "nova",
	"Rival": "estocada", "Memórias de Aldren": "cristal", "Exploração": "passe_cristal", "Corrida das Argolas": "cavalo", "Amizade": "colar", "Recursos ricos": "minerio_ferro",
	"Óleos de arma": "veneno", "Esquiva perfeita": "rolar", "Procurados": "chapeu_aco", "Auras": "magia", "Cerco da Vila": "sismo", "Relíquias": "reliquia_epica",
	"Títulos e glória": "runa_lendaria", "Desafio dos Chefes": "golpe_fatal", "Talentos": "poderoso", "Fusão": "fragmento", "Expedições": "passe_vesper",
	"Bênção do dia": "cura", "Horta": "semente", "Domínio de arma": "lamina_ceu", "Arena dos Campeões": "redemoinho", "Andares amaldiçoados": "passe_velados",
	"Viagem rápida": "passe_rio", "Cavalo": "cavalo", "Subir de nível": "pocao_xp", "Equipamento": "peitoral_aco", "Forja": "barra_ferro", "Gemas": "cristal",
	"Tempo dos mundos": "chuva", "Coleta e pesca": "lambari", "Cozinha": "ensopado", "Masmorras": "passe_caverna", "Eventos": "nova", "Acampamento": "lenha",
	"Bandidos": "chute", "Fim de jogo": "reliquia_epica", "Todo dia": "pocao"}
# a ilha (André 2026-12-16: "só quero a ilha"): o guia começa pelo que se faz nela e esconde o que era da vila e dos mundos
const GUIA_ILHA := [
	["A ilha", "O jogo é uma ilha só. Corte árvores, cave, construa, pesque e lute. O painel do construtor, no canto de cima, mostra a próxima meta e como fazer. Cada meta dá ouro e experiência."],
	["Barra de 10", "Embaixo fica a barra: 1 espada, 2 picareta, 3 pá, 4 machado, 5 a 7 blocos de terra, pedra e areia, 8 a 0 as peças. Com ferramenta, segure Atacar mirando o chão ou a árvore. Com bloco ou peça, cada toque põe um. Para cavar ou encher o chão use Construir (no alto) > Escavar. Tocar de novo numa peça (8 a 0) abre a barra de obra para trocar."],
	["Tocar no chão", "No modo Construção, com bloco ou peça na mão, um toque rápido no chão põe ali, sem precisar mirar com a câmera. No modo Escavação, tocar num quadrado faz a ação escolhida nele, e arrastar marca uma área. Em Explorar o toque no chão não mexe em nada."],
	["Botão de ação", "Perto de árvore, arbusto, porta, canteiro, cama, estação ou da beira d'água aparece o botão do meio: Cortar, Colher, Porta, Plantar, Regar, Dormir, Pescar ou Usar."],
	["Construir", "O botão Construir no alto abre as peças em abas (Casa, Pontes e cercas, Estações, Enfeites), em ordem de nível. A peça escolhida vai para o espaço 8, 9 ou 0 da barra. Girar vira a peça. Quebrar uma peça devolve o material."],
	["Estações", "Fogueira (1): assa peixe e cura perto. Muda (1): vira árvore. Baú (2). Cama (3): dorme a noite e é onde você renasce. Bancada (3): ferramentas de cobre e ferro. Canteiro (4): ervas. Forno (5): barras. Forja (8): armas e armaduras. Alquimia (12): poções."],
	["Minério e cavernas", "Pintas coloridas na pedra são minério: laranja cobre, bege ferro (mais fundo), roxo ametista (bem fundo), verde fragmento. Cavando reto para baixo até o fundo da ilha aparece prata (branca) e, no fundo de tudo, ouro. Para sair do buraco, mire nos seus pés e ponha bloco: ela sobe nele. Só a picareta quebra pedra, e como no Minecraft o minério melhor pede picareta melhor: ferro só sai com picareta de cobre ou acima; prata, ouro e ametista, com a de ferro. Com picareta fraca o minério se perde. O morro de pedra tem duas bocas de caverna com túneis, e lá dentro brilham cristais roxos que dão ametista."],
	["Comida e ervas", "Arbusto dá erva e às vezes semente. Árvore dá tora e às vezes muda (pinheiro dá pinho, árvore seca dá madeira seca, coqueiro dá mais palha). O arbusto de frutinhas dá Frutas Silvestres, que curam ao comer. Pesque na beira d'água e asse na fogueira. A galinha bota ovo e a vaca dá leite: viram omelete e mingau na fogueira. No canteiro, plante a semente, regue uma vez e colha 3 ervas. Um moinho (nível 10) perto faz o canteiro crescer na metade do tempo."],
	["Tesouros", "A ilha tem 6 tesouros enterrados. De perto aparece um brilho dourado no chão: cave embaixo dele. O Mapa conta quantos você já achou."],
	["Bichos", "Ovelha dá palha, galinha bota ovo e vaca dá leite (botão de ação perto deles). Três carinhos e o bicho vira amigo: use Chamar e ele segue você. Perto do lugar que quiser, use Deixar aqui e ele passa a morar ali, bom para montar um curral com corrimão e uma porteira (nível 3) que abre e fecha. Na ilha pasta um cavalo selvagem: três carinhos e, a partir do nível 5, Domar. Aí ele vira sua montaria (botão do cavalo, à direita)."],
	["Barco", "Barco a remo (nível 6): no Construir, mire no mar fundo para pôr. Chegue perto e use Embarcar; ande para remar. Do barco dá para pescar (peixe grande e raro sai três vezes mais), e perto da terra use Desembarcar. No canto do mar há um naufrágio com um baú que enche de novo todo dia."],
	["Mergulho", "Na água funda ela nada. O botão Pular vira Mergulhar: ela desce e nada embaixo da água enquanto o anel azul de fôlego durar (Subir volta). No fundo do mar tem conchas, estrelas-do-mar e ostras: perto delas o botão do meio pega. A ostra às vezes tem pérola. Perto de um cardume de peixes, mergulhada, o botão do meio tenta agarrar um peixe (metade das vezes ele escapa). Na Alquimia, concha e estrela fazem Poção do Fôlego, e a pérola faz Elixir do Saber."],
	["Caixote da praia", "De tempos em tempos o mar traz um caixote para a praia, com uma luz dourada que se vê de longe. No mapa aparece como um quadradinho dourado. Abra pelo botão de ação: tem ouro, material e um item."],
	["Tarefas do dia", "Menu > Tarefas do dia: três pedidos pequenos que trocam todo dia, como cortar árvores, pescar ou derrotar monstros. Cada um dá ouro, experiência e uma poção. Fazendo os três, ganha também uma ametista."],
	["Craft", "Como no Minecraft: Bancada, Fornalha, Baú, Cama e Tochas saem do craft, e o Construir só põe o que você fez (desmontar devolve). A Bancada sai do Craft 2x2 (botão no Construir) com 4 tábuas; ela é a grade 3x3. Toque numa receita do livro e ela aparece desenhada na grade; depois toque em Fazer. Madeira vira Tábuas, tábuas viram Gravetos, e barras com gravetos viram picareta, machado e pá melhores. As armaduras também têm o desenho de lá (elmo, peitoral, calça e botas): couro (que os monstros deixam) sai comum, cobre incomum, ferro raro, prata épico e ouro lendário, no seu nível, e vão para a Mochila para vestir no Herói."],
	["Escada de mão", "Como no Minecraft: no Construir (nível 3, 3 gravetos). Ponha encostada num paredão, numa parede ou na beira de um buraco, e empurre o direcional para ela: ela sobe. Parada na escada ela não cai; no alto, siga em frente para sair em cima. Dá para empilhar uma em cima da outra."],
	["Trigo e pão", "Faça a Plantação de trigo no Construir (nível 3). Ela também planta cenoura (a própria cenoura, que sai às vezes do arbusto) e abóbora (sementes do arbusto); planta a mesma da última vez, se você tiver. Abóbora, ovo e trigo na Bancada viram Torta de abóbora. Sementes de trigo saem às vezes ao quebrar arbustos. Plante, regue uma vez para crescer mais rápido e colha quando ficar dourado: 3 trigos e sementes de volta. Na Bancada, 3 trigos em fila viram Pão, que enche a fome."],
	["Fornalha", "Como no Minecraft: em cima o que vai fundir (minério, madeira ou peixe), embaixo o combustível (carvão, madeira ou palha) e do lado o resultado. Um item a cada 10 s, e ela funciona sozinha, até com o jogo fechado. Minério vira barra, madeira vira carvão (o melhor combustível), areia vira vidro (para a Parede de vidro), peixe vira assado e a carne crua que os monstros deixam vira carne assada. Toque no resultado para pegar."],
	["Fome e queda", "A barra de fome fica embaixo do quadro da Yukmei: toque nela para comer a comida que você tem. De 50% a 100% a vida volta sozinha, mais rápido quanto mais cheia. Abaixo de 50% a vida não volta, e em 0% vai caindo até 1 (fome não mata). Frutas Silvestres enchem 15% e os pratos da fogueira de 40% a 100%. Queda de mais de uns 4,5 m tira vida; cair na água não machuca."],
	["Modos", "O botão Construir, no alto, abre o modo de obra; Sair (na coluna da direita) volta a explorar. Embaixo fica a barra de obra com as abas: Escavar, Blocos, Casa, Móveis, Pontes, Estações e Enfeites. Escolha um cartão e toque ou arraste no chão: blocos e pisos marcam um retângulo, paredes, muretas, corrimões e pontes uma fileira; móveis e estações vão direto. Na aba Escavar você escolhe a ALTURA FINAL do chão com − e + na coluna da direita (0 = onde ela pisa, menos cava, mais enche; tocar no número volta para 0). Arraste o dedo no chão e veja antes: vermelho cava até ali, verde enche até ali, azul já está certo. Toque num quadrado marca ou desmarca. Para corrigir uma ponta use o cartão Copiar altura: toque num quadrado que ficou bom e depois na ponta. Salvar e ela faz tudo; Desfazer (cartão da aba Escavar) volta o chão como estava antes do último trabalho. Limpar desmarca. A câmera fica na coluna: ↺ ↻ giram e De cima mostra o chão de cima. Nos modos o direcional move a câmera como um drone. Parar interrompe o trabalho, e se ela for atacada sai do modo sozinha. No PC: B e X."],
	["Criação", "Construir: Cocho (nível 4). Encha de palha (sai dos arbustos) e deixe dois bichos amigos da mesma espécie morando perto (Chamar e Deixar aqui). De tempos em tempos nasce um filhote, que vira adulto em 10 minutos. O Corrimão de madeira segura os bichos dentro do cercado. Gerador de pedra (nível 6): faz 1 pedra a cada 20 segundos, até 12."],
	["Natal", "De 1º de dezembro a 6 de janeiro: árvore de Natal perto da entrada com um presente grande embaixo, e 5 presentes por dia espalhados pela ilha (quadradinhos vermelhos no Mapa). Chegue perto e use Abrir. No dia seguinte aparecem outros."],
	["Coleção", "Menu > Coleção da ilha: um álbum do que dá para achar na ilha. Cada coisa nova que cai na mochila, e cada bicho que vira amigo, acende nele; o que falta aparece escuro, com a dica de onde procurar. Completar uma página dá ouro, experiência e uma ametista."],
	["Noite", "De noite a experiência rende mais e pode vir Lua de Sangue. Longe de luz aparecem bichos da noite: fogueira, tocha, lampião, forno ou cama por perto deixam a área segura. Se a noite apertar, durma na cama. Com 3 paredes em volta da cama e telhado por cima, ela acorda descansada: +50% de experiência por 10 minutos."],
]
const GUIA_FORA_DA_ILHA := ["Companheiros", "Mercenários", "Golpe do companheiro", "Diário do Explorador", "Aurora boreal", "Roda da Fortuna",
	"Atividades", "Rival", "Memórias de Aldren", "Exploração", "Corrida das Argolas", "Amizade", "Recursos ricos", "Procurados",
	"Cerco da Vila", "Desafio dos Chefes", "Expedições", "Horta", "Arena dos Campeões", "Andares amaldiçoados", "Viagem rápida",
	"Tempo dos mundos", "Masmorras", "Bandidos", "Fim de jogo", "Coleta e pesca", "Cozinha", "Forja", "Eventos"]

func _guia_lista() -> Array:
	if jogo == null or jogo.lugar != "livre":
		return GUIA
	var l: Array = GUIA_ILHA.duplicate()
	for g in GUIA:
		if not (String(g[0]) in GUIA_FORA_DA_ILHA):
			l.append(g)
	return l

func _j_guia() -> void:
	var lista: Array = _guia_lista()
	var v := _painel("Guia do jogo", 1220, 650)
	var h := HBoxContainer.new()
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	h.add_theme_constant_override("separation", 14)
	v.add_child(h)
	var esq := VBoxContainer.new()
	esq.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(esq)
	var g := _grade(esq, 6)
	var sel: int = clampi(int(dados.get("g", 0)), 0, lista.size() - 1)
	for i in lista.size():
		var t: String = lista[i][0]
		if t == "epico":
			continue
		var idx := i
		g.add_child(_tile(String(ICONE_GUIA.get(t, "tomo")), t, "", func():
			dados["g"] = idx
			refazer(), Color(0.55, 1, 0.55) if i == sel else Color(0.75, 0.62, 0.4), Vector2(116, 108)))
	var dir := PanelContainer.new()
	dir.custom_minimum_size = Vector2(400, 0)
	dir.add_theme_stylebox_override("panel", _moldura(OURO, Color(0.1, 0.09, 0.08, 0.97), 2))
	h.add_child(dir)
	var dv := VBoxContainer.new()
	dv.add_theme_constant_override("separation", 12)
	dir.add_child(dv)
	var tl: String = lista[sel][0]
	var ic := _tile(String(ICONE_GUIA.get(tl, "tomo")), "", "", null, OURO, Vector2(110, 96))
	ic.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	dv.add_child(ic)
	var tt := _rotulo(tl, 28, OURO)
	tt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	dv.add_child(tt)
	var r := _rotulo(String(lista[sel][1]), 19, Color(0.92, 0.88, 0.8))
	r.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	r.custom_minimum_size = Vector2(370, 0)
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.add_child(r)
	dv.add_child(sc)

# ================= habilidades =================
func _j_habilidades() -> void:
	var tipo := E.arma_tipo()
	var v := _painel("Habilidades (%s)" % tipo, 1100, 640)
	if not E.s.has("hab_eq"):
		E.s["hab_eq"] = {}
	var eq: Array = E.s.hab_eq.get(tipo, [0, 1, 2, 3]).duplicate()
	var slot: int = int(dados.get("slot", 0))
	v.add_child(_rotulo("Escolha o botão e depois a habilidade que vai nele. Troque a arma para ver as do outro estilo.", 18, Color(0.85, 0.8, 0.7)))
	var linha := HBoxContainer.new()
	linha.add_theme_constant_override("separation", 10)
	v.add_child(linha)
	var todas: Array = jogo.hud.todas_habilidades()
	for k in 4:
		var h: Dictionary = todas[clampi(int(eq[k]) if k < eq.size() else k, 0, todas.size() - 1)]
		var b := Button.new()
		b.custom_minimum_size = Vector2(84, 84)
		b.focus_mode = Control.FOCUS_NONE
		var sbr := StyleBoxFlat.new()
		sbr.set_corner_radius_all(42)
		sbr.bg_color = Color(0.16, 0.12, 0.09, 0.95)
		sbr.border_color = Color(1, 0.9, 0.55) if k == slot else Color(0.6, 0.48, 0.3)
		sbr.set_border_width_all(4 if k == slot else 2)
		for st_n in ["normal", "hover", "pressed"]:
			b.add_theme_stylebox_override(st_n, sbr)
		var ich_s := "res://icones/hab/%s.svg" % h.id
		if ResourceLoader.exists(ich_s):
			var ti := TextureRect.new()
			ti.texture = load(ich_s)
			ti.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			ti.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			ti.position = Vector2(18, 16)
			ti.size = Vector2(48, 48)
			ti.modulate = Color(1, 0.88, 0.6) if E.arma_tipo() != "cajado" else Color(0.6, 0.88, 1.0)
			ti.mouse_filter = Control.MOUSE_FILTER_IGNORE
			b.add_child(ti)
		b.pressed.connect(func():
			dados["slot"] = k
			refazer())
		var cb := VBoxContainer.new()
		cb.add_theme_constant_override("separation", 0)
		cb.add_child(b)
		var lb := _rotulo("Botão %d" % (k + 1), 14, OURO if k == slot else Color(0.75, 0.7, 0.6))
		lb.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		cb.add_child(lb)
		linha.add_child(cb)
	var c := _rolagem(v)
	var gh := _grade_simples(c, 3)
	for i in todas.size():
		var h: Dictionary = todas[i]
		var livre: bool = int(E.s.nivel) >= int(h.nv)
		var usando := eq.find(i)
		var cor_h: Color = (Color(1, 0.88, 0.6) if E.arma_tipo() != "cajado" else Color(0.6, 0.88, 1.0))
		var pc := PanelContainer.new()
		pc.custom_minimum_size = Vector2(345, 0)
		pc.add_theme_stylebox_override("panel", _moldura(OURO if usando >= 0 else (Color(0.5, 0.42, 0.3) if livre else Color(0.3, 0.28, 0.26)), Color(0.12, 0.1, 0.08, 0.96), 3 if usando >= 0 else 2))
		gh.add_child(pc)
		var cv := VBoxContainer.new()
		cv.add_theme_constant_override("separation", 4)
		pc.add_child(cv)
		var topo := HBoxContainer.new()
		topo.add_theme_constant_override("separation", 8)
		cv.add_child(topo)
		# ícone redondo, como no botão da tela
		var ic := Control.new()
		ic.custom_minimum_size = Vector2(70, 70)
		var tx_h: Texture2D = load("res://icones/hab/%s.svg" % h.id) if ResourceLoader.exists("res://icones/hab/%s.svg" % h.id) else null
		ic.draw.connect(func():
			ic.draw_circle(Vector2(35, 35), 33, Color(0.16, 0.12, 0.09))
			ic.draw_arc(Vector2(35, 35), 33, 0, TAU, 40, OURO if livre else Color(0.4, 0.38, 0.35), 2.5)
			if tx_h:
				ic.draw_texture_rect(tx_h, Rect2(12, 12, 46, 46), false, cor_h if livre else Color(0.4, 0.4, 0.4))
			if not livre:
				ic.draw_rect(Rect2(46, 6, 16, 12), Color(0.85, 0.75, 0.5))
				ic.draw_arc(Vector2(54, 6), 6, PI, TAU, 12, Color(0.85, 0.75, 0.5), 2.5)
			if usando >= 0:
				ic.draw_circle(Vector2(60, 60), 11, OURO)
				ic.draw_string(get_theme_default_font(), Vector2(49, 66), str(usando + 1), HORIZONTAL_ALIGNMENT_CENTER, 22, 16, Color(0.15, 0.1, 0.05)))
		topo.add_child(ic)
		var info := VBoxContainer.new()
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		info.alignment = BoxContainer.ALIGNMENT_CENTER
		topo.add_child(info)
		var rk := E.hab_rank(h.id)
		info.add_child(_rotulo("%s%s" % [h.nome, ("  +%d" % rk) if rk > 0 else ""], 20, OURO if livre else Color(0.6, 0.6, 0.6)))
		info.add_child(_rotulo(("Nv %d · %d mana · espera %.1fs" % [int(h.nv), int(h.mp), E.hab_cd(h)]) if livre else "abre no nível %d" % int(h.nv), 14, Color(0.8, 0.75, 0.65)))
		var ds := _rotulo(String(h.get("desc", "")), 15, Color(0.85, 0.8, 0.7) if livre else Color(0.5, 0.5, 0.5))
		ds.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		ds.custom_minimum_size = Vector2(320, 0)
		cv.add_child(ds)
		if livre:
			if rk >= E.HAB_NV_MAX:
				cv.add_child(_rotulo("Aprimorada ao máximo: +%d%% de dano, %d%% menos espera" % [rk * 12, rk * 3], 14, Color(0.6, 1.0, 0.6)))
			else:
				var cu := E.hab_custo(h)
				var pode_a: bool = int(E.s.nivel) >= int(cu[3]) and int(E.s.ouro) >= int(cu[0]) and E.qtd_total("essencia") >= int(cu[1]) and E.qtd_total("runa") >= int(cu[2])
				var lr := HBoxContainer.new()
				lr.add_theme_constant_override("separation", 6)
				cv.add_child(lr)
				var pede := {"essencia": int(cu[1])}
				if int(cu[2]) > 0:
					pede["runa"] = int(cu[2])
				lr.add_child(_ingredientes(pede, int(cu[0])))
				var esp := Control.new()
				esp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
				lr.add_child(esp)
				var ba := _botao("+%d" % (rk + 1), func():
					if E.hab_aprimorar(h):
						jogo.som("forja", 1.2)
						E.aviso("%s agora +%d (+12%% de dano, 3%% menos espera)" % [h.nome, E.hab_rank(h.id)], Color(1, 0.85, 0.4))
					refazer(), pode_a)
				ba.tooltip_text = "Aprimorar: +12% de dano e 3% menos espera por nível"
				ba.custom_minimum_size = Vector2(70, 46)
				ba.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				lr.add_child(ba)
				if int(E.s.nivel) < int(cu[3]):
					cv.add_child(_rotulo("o próximo nível precisa Nv %d" % int(cu[3]), 13, Color(0.9, 0.55, 0.5)))
		var b := _botao(("No botão %d" % (usando + 1)) if usando >= 0 else ("Pôr no botão %d" % (slot + 1)), func():
			while eq.size() < 4:
				eq.append(eq.size())
			var antes := eq.find(i)
			if antes >= 0:
				eq[antes] = eq[slot]
			eq[slot] = i
			E.s.hab_eq[tipo] = eq
			E.salvar()
			refazer(), livre)
		b.custom_minimum_size = Vector2(0, 46)
		cv.add_child(b)

# ================= baú =================
func _j_bau() -> void:
	var v := _painel("Baú (%d/%d)" % [E.s.bau.size(), E.BAU_MAX])
	var h := HBoxContainer.new()
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	h.add_theme_constant_override("separation", 14)
	v.add_child(h)
	for lado in ["mochila", "bau"]:
		var col := VBoxContainer.new()
		col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(col)
		var topo := HBoxContainer.new()
		col.add_child(topo)
		var t := _rotulo("Mochila (toque para guardar)" if lado == "mochila" else "Baú (toque para pegar)", 20, OURO)
		t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		topo.add_child(t)
		if lado == "mochila":
			topo.add_child(_botao("Guardar materiais", func():
				var i := 0
				while i < E.s.mochila.size():
					var it: Dictionary = E.s.mochila[i]
					if not it.get("eq", false) and D.ITENS.get(it.id, {}).get("tipo", "") == "mat":
						_mover(it, E.s.mochila, E.s.bau, E.BAU_MAX)
					else:
						i += 1
				refazer()))
		else:
			topo.add_child(_botao("Ordenar", func():
				_ordenar(E.s.bau)
				refazer()))
		var l := _grade(col, 6)
		var lista: Array = E.s.mochila if lado == "mochila" else E.s.bau
		for i in lista.size():
			var it: Dictionary = lista[i]
			_celula_em(l, it, func():
				if lado == "mochila":
					_mover(it, E.s.mochila, E.s.bau, E.BAU_MAX)
				else:
					_mover(it, E.s.bau, E.s.mochila, E.MOCHILA_MAX)
				jogo.som("pegar")
				refazer())

func _celula_em(pai: Control, it: Dictionary, fn: Callable) -> void:
	pai.add_child(_celula(it, fn))

func _mover(it: Dictionary, de: Array, para: Array, maximo: int) -> void:
	if not it.get("eq", false):
		for o in para:
			if o.get("id", "") == it.id:
				o.q = int(o.q) + int(it.q)
				de.erase(it)
				return
	if para.size() >= maximo:
		E.aviso("Sem espaço!", Color(1, 0.4, 0.3))
		return
	de.erase(it)
	para.append(it)

# ================= forja =================
func _j_forja() -> void:
	if aba == "" or not aba in ["fundir", "forjar", "aprimorar", "reforjar", "gemas", "desmontar", "fusao"]:
		aba = "fundir"
	var v := _painel("Forja")
	_abas(v, [["fundir", "Fundir"], ["forjar", "Forjar"], ["aprimorar", "Aprimorar"], ["reforjar", "Reforjar"], ["gemas", "Gemas"], ["desmontar", "Desmontar"], ["fusao", "Fusão"]], aba)
	match aba:
		"fundir": _receitas(v, "forja")
		"forjar": _forjar(v)
		"aprimorar": _aprimorar(v, false)
		"reforjar": _aprimorar(v, true)
		"gemas": _aprimorar(v, false, true)
		"desmontar": _desmontar_aba(v)
		"fusao": _fusao_aba(v)

# fusão: 3 peças iguais em raridade viram 1 da raridade seguinte
func _fusao_aba(v: Control) -> void:
	v.add_child(_rotulo("Junte 3 peças da mesma raridade (as mais fracas da mochila) e ganhe 1 da raridade seguinte, no maior nível das três. As gemas voltam para a mochila.", 17, Color(0.8, 0.75, 0.65)))
	var l := _rolagem(v)
	# cartões: as 3 peças que vão entrar (as mais fracas daquela raridade) ➜ a peça nova
	var gf := _grade_simples(l, 2)
	for rar in D.RAR.size() - 1:
		var idx := E.fusao_pecas(rar)
		var qtd := 0
		for it in E.s.mochila:
			if it is Dictionary and it.get("eq", false) and int(it.rar) == rar:
				qtd += 1
		var pode: bool = not idx.is_empty() and int(E.s.ouro) >= E.fusao_custo(rar)
		var cf := PanelContainer.new()
		cf.custom_minimum_size = Vector2(560, 0)
		cf.add_theme_stylebox_override("panel", _moldura(Color(0.5, 0.9, 0.5) if pode else Color(0.45, 0.36, 0.25), Color(0.12, 0.1, 0.08, 0.95), 2))
		gf.add_child(cf)
		var cv := VBoxContainer.new()
		cv.add_theme_constant_override("separation", 4)
		cf.add_child(cv)
		cv.add_child(_rotulo("3 %s ➜ 1 %s" % [D.RAR[rar].nome, D.RAR[rar + 1].nome], 19, D.RAR[rar + 1].cor))
		var linha := HBoxContainer.new()
		linha.add_theme_constant_override("separation", 6)
		cv.add_child(linha)
		for k in 3:
			if k < idx.size():
				linha.add_child(_celula(E.s.mochila[idx[k]], func(): pass, false, 60))
			else:
				linha.add_child(_celula_vazia("", 60))
		var seta := _rotulo("➜", 30, Color(0.6, 1.0, 0.6) if pode else Color(0.5, 0.45, 0.4))
		seta.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		linha.add_child(seta)
		var nova := Panel.new()
		nova.custom_minimum_size = Vector2(60, 60)
		nova.add_theme_stylebox_override("panel", _moldura(D.RAR[rar + 1].cor, Color(0.08, 0.06, 0.05, 0.9), 3))
		var q := _rotulo("?", 30, D.RAR[rar + 1].cor)
		q.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		q.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		q.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		nova.add_child(q)
		nova.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		linha.add_child(nova)
		var info := VBoxContainer.new()
		info.alignment = BoxContainer.ALIGNMENT_CENTER
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		linha.add_child(info)
		info.add_child(_rotulo("você tem %d" % qtd, 15, Color(0.8, 0.75, 0.65)))
		info.add_child(_rotulo("%d ouro" % E.fusao_custo(rar), 16, OURO))
		var b := _botao("Fundir", _fundir.bind(rar), pode)
		b.custom_minimum_size = Vector2(0, 46)
		cv.add_child(b)

func _fundir(rar: int) -> void:
	var it := E.fundir_pecas(rar)
	if not it.is_empty():
		jogo.som("forja", 0.9)
		E.aviso("Fusão: " + E.nome_item(it), E.cor_item(it))
		E.salvar()
	refazer()

# desmontar: equipamento da mochila vira Essência, fragmentos e Pedra Rúnica (as gemas voltam)
func _desmontar_aba(v: Control) -> void:
	v.add_child(_rotulo("Equipamento que não serve mais vira material para aprimorar. As gemas engastadas voltam para a mochila.", 17, Color(0.8, 0.75, 0.65)))
	var topo := HBoxContainer.new()
	topo.add_theme_constant_override("separation", 10)
	v.add_child(topo)
	for lim in [[0, "Desmontar todos Comuns"], [1, "Comuns e Incomuns"], [2, "Até Raros"]]:
		var mx: int = lim[0]
		topo.add_child(_botao(lim[1], func():
			var n := 0
			var ess := 0
			var i: int = E.s.mochila.size() - 1
			while i >= 0:
				var it_d: Dictionary = E.s.mochila[i]
				if it_d.get("eq", false) and int(it_d.rar) <= mx:
					ess += int(E.desmontar(i).get("essencia", 0))
					n += 1
				i -= 1
			if n > 0:
				jogo.som("forja", 1.3)
				E.aviso("%d peças desmontadas: +%d Essência e fragmentos" % [n, ess], Color(0.5, 0.85, 1.0))
			refazer()))
	v.add_child(_rotulo("Toque numa peça para desmontar (o número azul é a Essência que ela dá).", 17, Color(0.8, 0.75, 0.65)))
	var l := _grade(v, 12)
	for i in E.s.mochila.size():
		var it: Dictionary = E.s.mochila[i]
		if not it.get("eq", false):
			continue
		var dm := E.desmonte(it)
		var partes := []
		for k in dm:
			partes.append("%d %s" % [int(dm[k]), D.ITENS[k].nome if D.ITENS.has(k) else k])
		var b := _celula(it, func():
			E.desmontar(i)
			jogo.som("forja", 1.3)
			refazer(), false, CEL, "+%d" % int(dm.get("essencia", 0)), Color(0.5, 0.85, 1.0))
		b.tooltip_text = _texto_item(it) + "  ->  " + ", ".join(partes)
		l.add_child(b)

func _j_bancada() -> void:
	var v := _painel("Bancada · chaves de masmorra")
	_receitas(v, "bancada")

func _j_alquimia() -> void:
	var v := _painel("Alquimia e cozinha")
	_receitas(v, "alquimia")

# placa das Terras Livres: o nome que ela quiser (casa, curral, mina...)
func _j_placa() -> void:
	var v := _painel("Placa", 760.0, 330.0)
	var e: Dictionary = dados.get("e", {})
	v.add_child(_rotulo("Escreva o que vai na placa (até 28 letras):", 20, TEXTO))
	var ed := LineEdit.new()
	ed.text = String(e.get("dado", {}).get("texto", ""))
	ed.max_length = 28
	ed.custom_minimum_size = Vector2(0, 64)
	ed.add_theme_font_size_override("font_size", 28)
	ed.select_all_on_focus = true
	v.add_child(ed)
	var salvar := func():
		if jogo and jogo.construcao and not e.is_empty():
			jogo.construcao.escrever_placa(e, ed.text)
		fechar()
	ed.text_submitted.connect(func(_t): salvar.call())
	var b := _botao("Pôr na placa", salvar)
	b.custom_minimum_size = Vector2(0, 60)
	v.add_child(b)
	ed.grab_focus.call_deferred()

# forno das Terras Livres (André 2026-12-16: "a tal nível eu consigo fazer um forno"): só fundir minério em barra
func _j_forno() -> void:
	var v := _painel("Forno · fundir minério")
	v.add_child(_rotulo("O minério sai da pedra: procure as pintas coloridas e quebre com a picareta.", 17, Color(1.0, 0.8, 0.55)))
	_receitas(v, "forja", "barra_")

# fogueira das Terras Livres: só a comida (peixe pescado na beira da ilha e ervas do canteiro)
func _j_fogueira() -> void:
	var v := _painel("Fogueira · cozinhar")
	v.add_child(_rotulo("Pesque na beira da ilha, colha ervas e pegue ovos e leite dos bichos. Perto do fogo a vida volta mais rápido.", 17, Color(1.0, 0.8, 0.55)))
	_receitas(v, "alquimia", "prato_")

func _texto_pede(pede: Dictionary, ouro: int) -> String:
	var p := []
	for id in pede:
		p.append("%s %d/%d" % [D.ITENS[id].nome, E.qtd_total(id), int(pede[id])])
	if ouro > 0:
		p.append("%d ouro" % ouro)
	return ", ".join(p)

# ingredientes em figurinhas: ícone pequeno com "tem/precisa" (verde se dá, vermelho se falta)
func _ingredientes(pede: Dictionary, ouro := 0) -> HBoxContainer:
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 6)
	for k in pede:
		var tem := E.qtd_total(k)
		var precisa := int(pede[k])
		var cx := Panel.new()
		cx.custom_minimum_size = Vector2(50, 50)
		cx.tooltip_text = "%s: tem %d, precisa %d" % [D.ITENS[k].nome if D.ITENS.has(k) else k, tem, precisa]
		var ok := tem >= precisa
		cx.add_theme_stylebox_override("panel", _moldura(Color(0.35, 0.6, 0.35) if ok else Color(0.7, 0.3, 0.25), Color(0.1, 0.08, 0.07, 0.95), 2))
		var ic: Array = E.icone_item({"id": k, "q": 1})
		if ic[0] != null:
			var tr := TextureRect.new()
			tr.texture = ic[0]
			tr.modulate = ic[1]
			tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			tr.position = Vector2(5, 3)
			tr.size = Vector2(40, 34)
			cx.add_child(tr)
		var q := Label.new()
		q.text = "%d/%d" % [mini(tem, 999), precisa]
		q.add_theme_font_size_override("font_size", 12)
		q.add_theme_color_override("font_color", Color(0.6, 1.0, 0.6) if ok else Color(1, 0.55, 0.5))
		q.add_theme_color_override("font_outline_color", Color(0, 0, 0))
		q.add_theme_constant_override("outline_size", 4)
		q.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		q.position = Vector2(0, 33)
		q.size = Vector2(50, 16)
		cx.add_child(q)
		hb.add_child(cx)
	if ouro > 0:
		var o := _rotulo("%d ouro" % ouro, 16, Color(1, 0.85, 0.35) if int(E.s.ouro) >= ouro else Color(1, 0.55, 0.5))
		o.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		hb.add_child(o)
	return hb

# figurinha grande: ícone + nome (+ texto pequeno). Sem fn vira só um quadro.
func _tile(icone: String, titulo: String, sub := "", fn = null, cor := Color(1, 0.82, 0.35), tam := Vector2(168, 150), cinza := false, ic_fixo := 0.0) -> Control:
	var b: Control
	if fn is Callable:
		var bt := Button.new()
		bt.pressed.connect(func():
			if jogo: jogo.som("clique")
			fn.call())
		for st in ["normal", "hover", "pressed", "focus"]:
			bt.add_theme_stylebox_override(st, _moldura(cor.lerp(Color.WHITE, 0.3) if st == "pressed" else cor, Color(0.14, 0.12, 0.1, 0.96) if st != "hover" else Color(0.2, 0.17, 0.12, 0.98), 2))
		b = bt
	else:
		b = Panel.new()
		b.add_theme_stylebox_override("panel", _moldura(cor, Color(0.13, 0.115, 0.1, 0.95), 2))
	b.custom_minimum_size = tam
	b.clip_contents = true
	var arq := icone if icone.begins_with("res://") else ("res://icones/hab/%s.svg" % icone if ResourceLoader.exists("res://icones/hab/%s.svg" % icone) else "res://icones/%s.png" % icone)
	var ti := minf(tam.y * 0.46, 72.0) if titulo != "" else tam.y * 0.66
	if ic_fixo > 0.0:
		ti = ic_fixo
	if ResourceLoader.exists(arq):
		var tr := TextureRect.new()
		tr.texture = load(arq)
		tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		tr.position = Vector2((tam.x - ti) / 2.0, 10 if titulo != "" else (tam.y - ti) / 2.0)
		tr.size = Vector2(ti, ti)
		tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
		if cinza:
			tr.modulate = Color(0.45, 0.45, 0.45, 0.85)
		b.add_child(tr)
	var l := Label.new()
	l.text = titulo
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.add_theme_font_size_override("font_size", 18 if titulo.length() < 18 else 16)
	l.add_theme_color_override("font_color", cor if not cinza else Color(0.6, 0.58, 0.55))
	l.position = Vector2(6, ti + 14)
	l.size = Vector2(tam.x - 12, 40)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(l)
	if sub != "":
		var sl := Label.new()
		sl.text = sub
		sl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		sl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		sl.add_theme_font_size_override("font_size", 15 if sub.length() < 20 else 14)
		sl.add_theme_color_override("font_color", Color(0.82, 0.78, 0.7))
		sl.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
		sl.position = Vector2(4, tam.y - 44)
		sl.size = Vector2(tam.x - 8, 40)
		sl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(sl)
	return b

func _grade_simples(pai: Control, col: int) -> GridContainer:
	var g := GridContainer.new()
	g.columns = col
	g.add_theme_constant_override("h_separation", 10)
	g.add_theme_constant_override("v_separation", 10)
	pai.add_child(g)
	return g

func _retrato_fig(tx: Texture2D, tem := true) -> Control:
	var p := Panel.new()
	p.custom_minimum_size = Vector2(84, 84)
	p.add_theme_stylebox_override("panel", _moldura(Color(0.6, 0.48, 0.3) if tem else Color(0.35, 0.3, 0.25), Color(0.16, 0.18, 0.2, 0.95), 2))
	var tr := TextureRect.new()
	tr.texture = tx
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	tr.position = Vector2(3, 3)
	tr.size = Vector2(78, 78)
	p.add_child(tr)
	return p

func _cartao() -> HBoxContainer:
	var cartao := PanelContainer.new()
	cartao.add_theme_stylebox_override("panel", _moldura(Color(0.45, 0.36, 0.25), Color(0.12, 0.1, 0.08, 0.95), 2))
	var hc := HBoxContainer.new()
	hc.add_theme_constant_override("separation", 10)
	cartao.add_child(hc)
	return hc

func _receitas(v: Control, est: String, so := "") -> void:
	v.add_child(_rotulo("Os materiais podem estar na mochila ou no baú.", 17, Color(0.8, 0.75, 0.65)))
	var l := _rolagem(v)
	# cartões em grade (figurinhas, não lista): resultado grande em cima, ingredientes embaixo
	var gf := _grade_simples(l, 3)
	for r in D.receitas():
		if r.est != est or (so != "" and not String(r.faz).begins_with(so)):
			continue
		var it: Dictionary = D.ITENS[r.faz]
		var pode = E.pode_pagar(r.pede, r.ouro) and E.s.nivel >= r.nv
		var cf := PanelContainer.new()
		cf.custom_minimum_size = Vector2(370, 0)
		cf.add_theme_stylebox_override("panel", _moldura(Color(0.5, 0.9, 0.5) if pode else Color(0.45, 0.36, 0.25), Color(0.12, 0.1, 0.08, 0.95), 2))
		gf.add_child(cf)
		var cv := VBoxContainer.new()
		cv.add_theme_constant_override("separation", 4)
		cf.add_child(cv)
		var linha := HBoxContainer.new()
		linha.add_theme_constant_override("separation", 8)
		cv.add_child(linha)
		linha.add_child(_celula({"id": r.faz, "q": int(r.q)}, func(): pass, pode, 64))
		var info := VBoxContainer.new()
		info.alignment = BoxContainer.ALIGNMENT_CENTER
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		linha.add_child(info)
		info.add_child(_rotulo("%s x%d" % [it.nome, int(r.q)], 18, it.cor))
		if E.s.nivel < r.nv:
			info.add_child(_rotulo("precisa Nv %d" % r.nv, 15, Color(0.9, 0.55, 0.5)))
		# conta em figurinhas: o que pede
		var ing := _ingredientes(r.pede, r.ouro)
		cv.add_child(ing)
		var bts := HBoxContainer.new()
		bts.add_theme_constant_override("separation", 6)
		cv.add_child(bts)
		for n in [1, 10]:
			var b := _botao("Fazer" if n == 1 else "x10", func():
				var feitos := 0
				for _k in n:
					if E.s.nivel < r.nv or not E.gastar(r.pede, r.ouro):
						break
					E.dar_item(r.faz, r.q)
					feitos += 1
				if feitos > 0:
					jogo.som("forja" if est == "forja" else "pegar")
					E.aviso("Feito: %d x %s" % [feitos * int(r.q), it.nome], it.cor)
				refazer(), pode)
			b.custom_minimum_size = Vector2(0, 46)
			b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			bts.add_child(b)

func _forjar(v: Control) -> void:
	v.add_child(_rotulo("Forje equipamento do tier de um mundo aberto. O nível do item segue o seu (dentro da faixa do mundo) e a raridade é sorteada.", 17, Color(0.8, 0.75, 0.65)))
	var l := _rolagem(v)
	for t in int(E.s.mundos_abertos):
		var nv: Array = D.MUNDOS[t].nv
		var nv_item: int = clampi(E.s.nivel, int(nv[0]), int(nv[1]))
		l.add_child(_rotulo("%s (item Nv %d)" % [D.MUNDOS[t].nome, nv_item], 22, OURO))
		var gf := _grade_simples(l, 3)
		for base in ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]:
			var rec := D.receita_equip(t, E.slot_do_base(base))
			var pode := E.pode_pagar(rec.pede, rec.ouro)
			var cf := PanelContainer.new()
			cf.custom_minimum_size = Vector2(370, 0)
			cf.add_theme_stylebox_override("panel", _moldura(Color(0.5, 0.9, 0.5) if pode else Color(0.45, 0.36, 0.25), Color(0.12, 0.1, 0.08, 0.95), 2))
			gf.add_child(cf)
			var cv := VBoxContainer.new()
			cf.add_child(cv)
			var linha := HBoxContainer.new()
			linha.add_theme_constant_override("separation", 8)
			cv.add_child(linha)
			linha.add_child(_celula({"eq": true, "base": base, "nv": nv_item, "rar": 0, "tier": t, "nome": D.nome_equip(base, t)}, func(): pass, false, 64))
			var info := VBoxContainer.new()
			info.alignment = BoxContainer.ALIGNMENT_CENTER
			info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			linha.add_child(info)
			info.add_child(_rotulo(D.nome_equip(base, t), 18))
			info.add_child(_rotulo("raridade sorteada", 13, Color(0.7, 0.65, 0.58)))
			var ing_f := _ingredientes(rec.pede, rec.ouro)
			cv.add_child(ing_f)
			var b := _botao("Forjar", func():
				if not E.gastar(rec.pede, rec.ouro):
					return
				var it := E.gerar_equip(base, nv_item, E.sortear_rar(0.3 + E.stats().sorte / 100.0), t)
				E.dar_equip(it)
				jogo.som("forja")
				E.aviso("Forjou: " + E.nome_item(it) + " (" + D.RAR[int(it.rar)].nome + ")", E.cor_item(it))
				E.missao_evento("forjar", 0, 1, int(it.nv))
				refazer(), pode)
			b.custom_minimum_size = Vector2(0, 46)
			cv.add_child(b)

func _aprimorar(v: Control, reforjar: bool, gemas := false) -> void:
	var h := HBoxContainer.new()
	h.size_flags_vertical = Control.SIZE_EXPAND_FILL
	h.add_theme_constant_override("separation", 14)
	v.add_child(h)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(col)
	col.add_child(_rotulo("Escolha um equipamento", 20, OURO))
	var l := _grade(col, 7)
	var lista := []
	for slot in D.SLOTS:
		if E.s.equip.get(slot) is Dictionary:
			lista.append(["equip:" + slot, E.s.equip[slot]])
	for i in E.s.mochila.size():
		if E.s.mochila[i].get("eq", false):
			lista.append(["m:%d" % i, E.s.mochila[i]])
	var escolhido = null
	for par in lista:
		var marca: String = par[0]
		var it: Dictionary = par[1]
		var b := _celula(it, func():
			dados["sel_up"] = marca
			refazer(), dados.get("sel_up", "") == marca, CEL, "vestida" if marca.begins_with("equip:") else "", Color(0.6, 1.0, 0.6))
		l.add_child(b)
		if dados.get("sel_up", "") == marca:
			escolhido = it
	var det := VBoxContainer.new()
	det.custom_minimum_size = Vector2(430, 0)
	h.add_child(det)
	if escolhido == null:
		det.add_child(_rotulo("Toque num equipamento.", 20, Color(0.8, 0.75, 0.65)))
		return
	var dl := _rolagem(det)
	_detalhe_equip(dl, escolhido, false)
	if gemas:
		_engastar(det, escolhido)
		return
	if reforjar:
		var custo := {"runa": 1, "essencia": 2 + int(escolhido.rar)}
		var ouro: int = 50 + int(escolhido.nv) * 4
		det.add_child(_rotulo("Sorteia de novo os atributos extras.", 17, Color(0.8, 0.75, 0.65)))
		det.add_child(_rotulo(_texto_pede(custo, ouro), 17))
		det.add_child(_botao("Reforjar", func():
			if not E.gastar(custo, ouro):
				return
			var novo := E.gerar_equip(escolhido.base, int(escolhido.nv), int(escolhido.rar), int(escolhido.get("tier", -1)))
			escolhido.afx = novo.afx
			E.mexeu()
			jogo.som("forja")
			E.aviso("Atributos reforjados!", Color(0.8, 0.6, 1.0))
			refazer(), E.pode_pagar(custo, ouro) and int(escolhido.rar) > 0))
		return
	var up: int = int(escolhido.get("up", 0))
	if up >= D.UP_MAX:
		det.add_child(_rotulo("Já está no máximo (+%d)." % D.UP_MAX, 20, Color(1, 0.85, 0.35)))
		return
	var c := D.custo_up(escolhido)
	var chance := D.chance_up(up)
	det.add_child(_rotulo("+%d  ->  +%d   (chance %d%%)" % [up, up + 1, int(chance * 100)], 22, OURO))
	det.add_child(_rotulo("Cada + dá 8% a mais nos números principais. Falhar só gasta os materiais.", 16, Color(0.8, 0.75, 0.65)))
	det.add_child(_rotulo(_texto_pede(c.pede, c.ouro), 17))
	det.add_child(_botao("Aprimorar", func():
		if not E.gastar(c.pede, c.ouro):
			return
		if randf() < chance:
			escolhido.up = up + 1
			jogo.som("nivel", 1.2)
			E.aviso("Sucesso! %s" % E.nome_item(escolhido), Color(0.5, 1.0, 0.5))
			E.missao_evento("aprimorar", 0, 1, up + 1)
		else:
			jogo.som("erro")
			E.aviso("Falhou... os materiais se perderam.", Color(1, 0.45, 0.4))
		E.mexeu()
		refazer(), E.pode_pagar(c.pede, c.ouro)))

# ================= gemas =================
func _gemas_na_mochila() -> Array:
	var r := []
	for it in E.s.mochila:
		if String(it.get("id", "")).begins_with("gema_"):
			r.append(String(it.id))
	r.sort()
	return r

func _engastar(det: Control, it: Dictionary) -> void:
	var n := D.engastes(it)
	if not it.has("gemas"):
		it["gemas"] = []
	while it.gemas.size() < n:
		it.gemas.append("")
	det.add_child(_rotulo("Engastes: %d (Raro ganha o 2º, Lendário o 3º)" % n, 18, OURO))
	var minhas := _gemas_na_mochila()
	for i in n:
		var g: String = String(it.gemas[i])
		var h := HBoxContainer.new()
		det.add_child(h)
		if g != "":
			var gi := D.gema_info(g)
			var rg := _rotulo("● %s  (+%s %s)" % [D.ITENS[g].nome, _num(gi[1], gi[2]), D.NOME_STAT.get(gi[1], gi[1])], 18, D.ITENS[g].cor)
			rg.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			h.add_child(rg)
			var custo_t: int = 100 * int(gi[3]) * int(gi[3])
			h.add_child(_botao("Tirar (%d ouro)" % custo_t, func():
				if int(E.s.ouro) < custo_t or not E.cabe(g):
					return
				E.s.ouro = int(E.s.ouro) - custo_t
				E.dar_item(g, 1)
				it.gemas[i] = ""
				E.mexeu()
				jogo.som("forja")
				refazer(), int(E.s.ouro) >= custo_t))
		else:
			var rv := _rotulo("○ Vazio", 18, Color(0.6, 0.58, 0.55))
			rv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			h.add_child(rv)
			var seletor := OptionButton.new()
			seletor.add_theme_font_size_override("font_size", 17)
			seletor.custom_minimum_size = Vector2(0, 44)
			var unicas := []
			for gm in minhas:
				if not gm in unicas:
					unicas.append(gm)
			if unicas.is_empty():
				h.add_child(_rotulo("sem gemas", 16, Color(0.6, 0.58, 0.55)))
				continue
			for gm in unicas:
				seletor.add_item("%s x%d" % [D.ITENS[gm].nome, E.qtd(gm)])
			h.add_child(seletor)
			h.add_child(_botao("Engastar", func():
				var gm: String = unicas[seletor.selected]
				if E.gastar({gm: 1}):
					it.gemas[i] = gm
					E.mexeu()
					jogo.som("nivel", 1.3)
					E.aviso("%s engastada!" % D.ITENS[gm].nome, D.ITENS[gm].cor)
					refazer()))
	# juntar 3 gemas iguais
	var juntaveis := []
	for gm in minhas:
		if not gm in juntaveis and E.qtd(gm) >= 3 and D.gema_info(gm)[3] < D.GEMA_NV_MAX:
			juntaveis.append(gm)
	if not juntaveis.is_empty():
		det.add_child(_rotulo("Juntar 3 gemas iguais em 1 melhor:", 18, OURO))
		for gm in juntaveis:
			var gi := D.gema_info(gm)
			var nova := "gema_%s_%d" % [gi[0], int(gi[3]) + 1]
			var custo: int = 150 * int(gi[3]) * int(gi[3])
			det.add_child(_botao("3x %s  ->  %s  (%d ouro)" % [D.ITENS[gm].nome, D.ITENS[nova].nome, custo], func():
				if E.gastar({gm: 3}, custo):
					E.dar_item(nova, 1)
					jogo.som("forja")
					E.aviso("Nova gema: %s!" % D.ITENS[nova].nome, D.ITENS[nova].cor)
					refazer(), int(E.s.ouro) >= custo))

# ================= loja =================
const LOJA := [["pocao_vida", 25], ["pocao_mana", 25], ["pocao_vida_g", 120], ["chave_0", 90], ["essencia", 60], ["elixir_xp", 400]]

# transformar arma: mesma peça (raridade, aprimoramento, afixos, gemas) em outro tipo de arma
func _custo_transformar(it: Dictionary) -> int:
	return 200 + int(it.nv) * 30 * (1 + int(it.rar))

func _transformar_arma(i: int, nova: String) -> void:
	if i < 0 or i >= E.s.mochila.size():
		return
	var it: Dictionary = E.s.mochila[i]
	var custo := _custo_transformar(it)
	var runas := 1 + int(it.rar) / 2
	if int(E.s.ouro) < custo or not E.gastar({"runa": runas}):
		return
	E.s.ouro = int(E.s.ouro) - custo
	it.base = nova
	it.nome = D.nome_equip(nova, int(it.get("tier", 0)))
	jogo.som("forja", 1.1)
	E.aviso("Agora é: " + E.nome_item(it), E.cor_item(it))
	E.salvar()
	refazer()

# ================= novidades da versão =================
func _j_novidades() -> void:
	E.s["novidades"] = String(D.NOVIDADES[0][0])
	var v := _painel("Novidades", 900, 600)
	var l := _rolagem(v)
	for bloco in D.NOVIDADES:
		l.add_child(_rotulo(String(bloco[0]), 24, OURO))
		for txt in bloco[1]:
			l.add_child(_rotulo("•  " + String(txt), 19))
		l.add_child(_rotulo("", 8))
	var b := _botao("Jogar", fechar)
	b.custom_minimum_size = Vector2(220, 56)
	v.add_child(b)

# ================= horta =================
# desenho do canteiro: terra com sulcos e as mudas crescendo (k = 0..1)
func _canteiro_fig(k: float, cor: Color, vazio: bool) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(360, 92)
	c.draw.connect(func():
		var w: float = c.size.x
		c.draw_rect(Rect2(0, 18, w, 70), Color(0.32, 0.2, 0.12))
		for r in 3:
			var y := 34.0 + r * 20.0
			c.draw_rect(Rect2(8, y, w - 16, 9), Color(0.22, 0.13, 0.07))
			c.draw_line(Vector2(8, y), Vector2(w - 8, y), Color(0.45, 0.3, 0.18), 1.5)
		if vazio:
			return
		for r in 3:
			for q in 7:
				var x := 26.0 + q * (w - 52.0) / 6.0 + (8.0 if r % 2 == 1 else 0.0)
				var base := Vector2(x, 40.0 + r * 20.0)
				var hgt: float = 4.0 + 22.0 * k
				var verde := Color(0.3, 0.65, 0.22).lerp(Color(0.45, 0.85, 0.3), k)
				c.draw_line(base, base + Vector2(0, -hgt), verde, 2.0)
				if k > 0.2:
					var fol: float = 3.0 + 6.0 * k
					c.draw_colored_polygon(PackedVector2Array([base + Vector2(0, -hgt * 0.45), base + Vector2(-fol, -hgt * 0.65), base + Vector2(0, -hgt * 0.6)]), verde)
					c.draw_colored_polygon(PackedVector2Array([base + Vector2(0, -hgt * 0.65), base + Vector2(fol, -hgt * 0.85), base + Vector2(0, -hgt * 0.8)]), verde)
				if k >= 1.0:
					c.draw_circle(base + Vector2(0, -hgt - 2), 4.0, cor)
					c.draw_circle(base + Vector2(0, -hgt - 2), 1.6, Color(1, 0.95, 0.7))
	)
	return c

func _j_horta() -> void:
	var v := _painel("Horta da Vila", 1220, 620)
	v.add_child(_rotulo("Plante sementes de ervas: crescem no tempo real, até com o jogo fechado. Mundos novos liberam ervas novas. Colher dá ervas e experiência de colheita.", 17, Color(0.8, 0.75, 0.65)))
	var topo := HBoxContainer.new()
	v.add_child(topo)
	var bt := _botao("Colher tudo", _horta_colher_tudo, _horta_alguma_pronta())
	topo.add_child(bt)
	var l := _rolagem(v)
	var gh := _grade_simples(l, 3)
	var agora := Time.get_unix_time_from_system()
	for i in 6:
		var d: Dictionary = E.horta_canteiro(i)
		var cart := PanelContainer.new()
		cart.custom_minimum_size = Vector2(380, 0)
		gh.add_child(cart)
		var linha := VBoxContainer.new()
		cart.add_child(linha)
		if d.is_empty():
			cart.add_theme_stylebox_override("panel", _moldura(Color(0.45, 0.33, 0.2), Color(0.2, 0.14, 0.09, 0.95), 2))
			linha.add_child(_rotulo("Canteiro %d · vazio: escolha a semente" % (i + 1), 16, Color(0.85, 0.75, 0.6)))
			linha.add_child(_canteiro_fig(0.0, Color.WHITE, true))
			var grade := HFlowContainer.new()
			grade.add_theme_constant_override("h_separation", 6)
			linha.add_child(grade)
			for t in int(E.s.mundos_abertos):
				var erva: String = D.ERVAS[t]
				var preco: int = E.HORTA_SEMENTE[t]
				var cel := _celula({"id": erva, "q": 1}, _horta_plantar.bind(i, t), false, 58, "%d" % preco)
				cel.tooltip_text = "%s · %d ouro · %d min" % [D.ITENS[erva].nome, preco, int(E.horta_dur(t) / 60.0)]
				cel.disabled = int(E.s.ouro) < preco
				if cel.disabled:
					cel.modulate = Color(0.5, 0.5, 0.5)
				grade.add_child(cel)
		else:
			var falta: float = float(d.ini) + float(d.dur) - agora
			var pronta := falta <= 0.0
			cart.add_theme_stylebox_override("panel", _moldura(Color(0.5, 1.0, 0.5) if pronta else Color(0.45, 0.6, 0.3), Color(0.12, 0.16, 0.08, 0.95), 2))
			linha.add_child(_canteiro_fig(clampf(1.0 - falta / maxf(1.0, float(d.dur)), 0.0, 1.0), D.ITENS[d.erva].cor, false))
			var hl := HBoxContainer.new()
			linha.add_child(hl)
			hl.add_child(_celula({"id": String(d.erva), "q": 1}, func(): pass, false, 64))
			var vi := VBoxContainer.new()
			vi.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			hl.add_child(vi)
			vi.add_child(_rotulo(D.ITENS[d.erva].nome, 17, Color(0.6, 1.0, 0.5) if pronta else TEXTO))
			vi.add_child(_rotulo("pronta para colher!" if pronta else "falta %d min" % int(ceil(falta / 60.0)), 14, Color(0.8, 0.75, 0.65)))
			var pb := ProgressBar.new()
			pb.custom_minimum_size = Vector2(160, 10)
			pb.show_percentage = false
			pb.max_value = float(d.dur)
			pb.value = float(d.dur) - maxf(falta, 0.0)
			vi.add_child(pb)
			var b := _botao("Colher", _horta_colher.bind(i), pronta)
			b.custom_minimum_size = Vector2(100, 50)
			b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			hl.add_child(b)

func _horta_alguma_pronta() -> bool:
	for i in 6:
		if E.horta_pronta(i):
			return true
	return false

func _horta_plantar(i: int, t: int) -> void:
	if E.horta_plantar(i, t):
		jogo.som("clique")
		jogo.mapa.horta_atualizar()
		E.salvar()
	refazer()

func _horta_colher(i: int) -> void:
	var r := E.horta_colher(i)
	if r.is_empty():
		E.aviso("Mochila cheia", Color(1, 0.5, 0.4))
	else:
		E.aviso("+%d %s" % [int(r[1]), D.ITENS[r[0]].nome], D.ITENS[r[0]].cor)
		jogo.som("bau")
		jogo.mapa.horta_atualizar()
		E.salvar()
	refazer()

func _horta_colher_tudo() -> void:
	for i in 6:
		if E.horta_pronta(i):
			var r := E.horta_colher(i)
			if not r.is_empty():
				E.aviso("+%d %s" % [int(r[1]), D.ITENS[r[0]].nome], D.ITENS[r[0]].cor)
	jogo.mapa.horta_atualizar()
	E.salvar()
	refazer()

# [id, nome, medalhas]
const TROCA_ARENA := [["elixir_xp", "Elixir de Experiência", 6], ["runa", "Pedra Rúnica", 8], ["gema", "Gema polida aleatória", 15],
	["epico", "Baú do Campeão (equipamento Épico do seu nível)", 30], ["lendario", "Baú Lendário (equipamento Lendário do seu nível)", 90]]

func _trocar_medalhas(tr: Array) -> void:
	var custo := int(tr[2])
	if E.qtd_total("medalha_arena") < custo:
		return
	var ok := true
	match String(tr[0]):
		"gema":
			ok = E.dar_item(E.gema_aleatoria(3), 1)
		"epico", "lendario":
			var bases := ["espada", "montante", "cajado", "adagas", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
			var it := E.gerar_equip(bases.pick_random(), mini(int(E.s.nivel), D.NIVEL_MAX), 3 if tr[0] == "epico" else 4)
			ok = E.dar_equip(it)
			if ok:
				E.aviso("Ganhou: " + String(it.get("nome", "equipamento")), D.RAR[int(it.rar)].cor)
		_:
			ok = E.dar_item(String(tr[0]), 1)
	if not ok:
		E.aviso("Mochila cheia", Color(1, 0.5, 0.4))
		return
	E.gastar({"medalha_arena": custo})
	jogo.som("moedas")
	refazer()

func _j_loja() -> void:
	if aba == "" or not aba in ["comprar", "vender"]:
		aba = "comprar"
	var v := _painel("Loja")
	_abas(v, [["comprar", "Comprar"], ["vender", "Vender"]], aba)
	if aba == "comprar":
		var l := _rolagem(v)
		var gl := GridContainer.new()
		gl.columns = 3
		gl.add_theme_constant_override("h_separation", 10)
		gl.add_theme_constant_override("v_separation", 10)
		l.add_child(gl)
		for par in LOJA:
			var it: Dictionary = D.ITENS[par[0]]
			var cartao := PanelContainer.new()
			cartao.add_theme_stylebox_override("panel", _moldura(Color(0.45, 0.36, 0.25), Color(0.12, 0.1, 0.08, 0.95), 2))
			cartao.custom_minimum_size = Vector2(330, 0)
			gl.add_child(cartao)
			var hc := HBoxContainer.new()
			hc.add_theme_constant_override("separation", 8)
			cartao.add_child(hc)
			hc.add_child(_celula({"id": par[0], "q": 1}, func(): pass, false, 70))
			var vc := VBoxContainer.new()
			vc.add_theme_constant_override("separation", 2)
			vc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			hc.add_child(vc)
			var r := _rotulo(it.nome, 18, it.cor)
			r.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
			r.custom_minimum_size = Vector2(150, 0)
			vc.add_child(r)
			vc.add_child(_rotulo("%d ouro" % par[1], 16, Color(1, 0.85, 0.35)))
			var linha := HBoxContainer.new()
			vc.add_child(linha)
			for n in [1, 10]:
				var b := _botao("x%d" % n, func():
					if E.s.ouro < par[1] * n:
						return
					if E.dar_item(par[0], n):
						E.s.ouro = int(E.s.ouro) - par[1] * n
						jogo.som("moedas")
					refazer(), E.s.ouro >= par[1] * n)
				b.custom_minimum_size = Vector2(80, 40)
				linha.add_child(b)
		# companheiros
		l.add_child(_rotulo("Companheiros (luta ao seu lado)", 20, OURO))
		var gp := _grade_simples(l, 3)
		for pt in D.PETS:
			var id_p: String = pt[0]
			var tem: bool = id_p in E.s.pets
			var cart_p := _cartao()
			gp.add_child(cart_p.get_parent())
			cart_p.add_child(_retrato_fig(_tex_monstro(String(pt[1])), tem))
			var linha_p := VBoxContainer.new()
			linha_p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			cart_p.add_child(linha_p)
			linha_p.add_child(_rotulo("%s%s" % [String(pt[2]).replace("Filhote de ", ""), ("  Nv %d" % E.pet_nivel(id_p)) if tem else ""], 17, OURO))
			linha_p.add_child(_rotulo("ataca com %d%% da sua força" % int((float(pt[4]) + (0.01 * E.pet_nivel(id_p) if tem else 0.0)) * 100), 13, Color(0.85, 0.8, 0.7)))
			linha_p.add_child(_rotulo("já é seu" if tem else "%d ouro" % int(pt[3]), 14, Color(0.6, 1.0, 0.6) if tem else Color(1, 0.85, 0.35)))
			var usando: bool = E.s.pet == id_p
			var bp := _botao("Com você" if usando else ("Levar" if tem else "Comprar"), func():
				if not tem:
					if E.s.ouro < int(pt[3]):
						return
					E.s.ouro = int(E.s.ouro) - int(pt[3])
					E.s.pets.append(id_p)
					jogo.som("moedas")
				E.s.pet = "" if usando else id_p
				jogo.trocar_pet()
				refazer(), (tem and E.expedicao(id_p).is_empty()) or (not tem and E.s.ouro >= int(pt[3])))
			if usando:
				bp.text = "Deixar na vila"
			elif tem and not E.expedicao(id_p).is_empty():
				bp.text = "Em expedição"
			bp.custom_minimum_size = Vector2(150, 40)
			linha_p.add_child(bp)
		var rot_est := _rotulo("Estábulo (botão Cavalo: anda bem mais rápido; desce ao lutar ou levar golpe)", 20, OURO)
		l.add_child(rot_est)
		if dados.get("rolar_estabulo", false):
			# veio do botão Cavalo: rola até o Estábulo
			dados.erase("rolar_estabulo")
			var sc_e: ScrollContainer = l.get_parent()
			get_tree().create_timer(0.08).timeout.connect(func():
				if is_instance_valid(sc_e) and is_instance_valid(rot_est):
					sc_e.scroll_vertical = int(rot_est.position.y) - 10)
		var gc := _grade_simples(l, 3)
		for cv in D.CAVALOS:
			var id_c: String = cv[0]
			var cavs: Array = E.s.get("cavalos", [])
			var tem_c: bool = id_c in cavs
			var cart_c := _cartao()
			gc.add_child(cart_c.get_parent())
			cart_c.add_child(_retrato_fig(_tex_monstro("cavalo_" + id_c), tem_c))
			var linha_c := VBoxContainer.new()
			linha_c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			cart_c.add_child(linha_c)
			linha_c.add_child(_rotulo(String(cv[1]), 17, OURO))
			linha_c.add_child(_rotulo("%d%% mais rápido" % int((float(cv[4]) - 1.0) * 100), 13, Color(0.85, 0.8, 0.7)))
			linha_c.add_child(_rotulo("já é seu" if tem_c else ("%d ouro · Nv %d" % [int(cv[2]), int(cv[3])]), 14, Color(0.6, 1.0, 0.6) if tem_c else Color(1, 0.85, 0.35)))
			var usando_c: bool = E.s.get("cavalo", "") == id_c
			var pode_c: bool = tem_c or (E.s.ouro >= int(cv[2]) and E.s.nivel >= int(cv[3]))
			var bc := _botao("Seu cavalo" if usando_c else ("Usar" if tem_c else "Comprar"), func():
				if not tem_c:
					if E.s.ouro < int(cv[2]) or E.s.nivel < int(cv[3]):
						return
					E.s.ouro = int(E.s.ouro) - int(cv[2])
					if not E.s.has("cavalos"):
						E.s["cavalos"] = []
					E.s.cavalos.append(id_c)
					jogo.som("moedas")
					E.aviso("%s comprado! Toque no botão Cavalo para montar." % cv[1], Color(1, 0.85, 0.4))
				E.s["cavalo"] = id_c
				if jogo.heroi.montado:
					jogo.heroi.desmontar()
					jogo.heroi.montar(id_c)
				refazer(), pode_c and not usando_c)
			bc.custom_minimum_size = Vector2(150, 40)
			linha_c.add_child(bc)
		# troca de medalhas da arena
		l.add_child(_rotulo("Troca de medalhas da Arena (você tem %d)" % E.qtd_total("medalha_arena"), 20, OURO))
		var gm := _grade_simples(l, 3)
		for tr in TROCA_ARENA:
			var cart_m := _cartao()
			gm.add_child(cart_m.get_parent())
			if D.ITENS.has(String(tr[0])):
				cart_m.add_child(_celula({"id": String(tr[0]), "q": 1}, func(): pass, false, 70))
			else:
				var fig_m: Control = _retrato_fig(load("res://icones/%s.png" % {"gema": "cristal", "epico": "reliquia_epica", "lendario": "runa_lendaria"}.get(String(tr[0]), "dourado")))
				fig_m.custom_minimum_size = Vector2(70, 70)
				cart_m.add_child(fig_m)
			var linha_m := VBoxContainer.new()
			linha_m.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			cart_m.add_child(linha_m)
			linha_m.add_child(_rotulo(String(tr[1]), 17, OURO))
			linha_m.add_child(_rotulo("%d medalhas" % int(tr[2]), 14, Color(1, 0.85, 0.35)))
			var bm := _botao("Trocar", _trocar_medalhas.bind(tr), E.qtd_total("medalha_arena") >= int(tr[2]))
			bm.custom_minimum_size = Vector2(150, 40)
			linha_m.add_child(bm)
		# equipamentos simples para começar
		l.add_child(_rotulo("Equipamento comum do seu nível", 20, OURO))
		var ge := _grade_simples(l, 3)
		for base in ["espada", "montante", "cajado", "adagas", "peito", "elmo", "botas"]:
			var preco: int = 40 + E.s.nivel * 12
			var cart_e := _cartao()
			ge.add_child(cart_e.get_parent())
			cart_e.add_child(_celula({"eq": true, "base": base, "nv": int(E.s.nivel), "rar": 0, "nome": D.NOME_BASE[base]}, func(): pass, false, 70))
			var linha := VBoxContainer.new()
			linha.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			cart_e.add_child(linha)
			linha.add_child(_rotulo("%s comum (Nv %d)" % [D.NOME_BASE[base], E.s.nivel], 16, OURO))
			linha.add_child(_rotulo("%d ouro" % preco, 14, Color(1, 0.85, 0.35)))
			var b := _botao("Comprar", func():
				if E.s.ouro < preco:
					return
				if E.dar_equip(E.gerar_equip(base, E.s.nivel, 0)):
					E.s.ouro = int(E.s.ouro) - preco
					jogo.som("moedas")
				refazer(), E.s.ouro >= preco)
			b.custom_minimum_size = Vector2(150, 40)
			linha.add_child(b)
	else:
		var topo := HBoxContainer.new()
		v.add_child(topo)
		topo.add_child(_botao("Vender todos Comuns", func():
			_vender_filtro(func(it): return it.get("eq", false) and int(it.rar) == 0)
			refazer()))
		topo.add_child(_botao("Vender Comuns e Incomuns", func():
			_vender_filtro(func(it): return it.get("eq", false) and int(it.rar) <= 1)
			refazer()))
		topo.add_child(_botao("Vender peixes", func():
			_vender_filtro(func(it): return String(it.get("id", "")).begins_with("peixe_"))
			refazer()))
		var fs := clampi(int(E.s.get("filtro_saque", 0)), 0, E.FILTRO_SAQUE.size() - 1)
		var bf := _botao("Saque automático: " + String(E.FILTRO_SAQUE[fs][0]), func():
			E.s["filtro_saque"] = (fs + 1) % E.FILTRO_SAQUE.size()
			jogo.som("clique")
			refazer())
		if fs > 0:
			bf.add_theme_color_override("font_color", OURO)
		v.add_child(bf)
		v.add_child(_rotulo("Toque num item para vender (o preço aparece em dourado).", 17, Color(0.8, 0.75, 0.65)))
		var l := _grade(v, 13)
		for i in E.s.mochila.size():
			var it: Dictionary = E.s.mochila[i]
			l.add_child(_celula(it, func():
				_vender(it)
				refazer(), false, CEL, "%d" % _preco(it)))

func _preco(it: Dictionary) -> int:
	if it.get("eq", false):
		return E.preco_equip(it)
	return int(D.ITENS[it.id].preco) * int(it.q)

func _vender(it: Dictionary) -> void:
	E.s.ouro = int(E.s.ouro) + _preco(it)
	E.s.mochila.erase(it)
	jogo.som("moedas")

func _vender_filtro(f: Callable) -> void:
	var total := 0
	var i := 0
	while i < E.s.mochila.size():
		var it: Dictionary = E.s.mochila[i]
		if f.call(it):
			total += _preco(it)
			E.s.mochila.remove_at(i)
		else:
			i += 1
	E.s.ouro = int(E.s.ouro) + total
	if total > 0:
		jogo.som("moedas")
		E.aviso("Vendeu por %d ouro" % total, Color(1, 0.85, 0.35))

# ================= portais =================
func _j_portal() -> void:
	var v := _painel("Portal dos Mundos", 1240, 690)
	var l := _rolagem(v)
	var gm := _grade_simples(l, 3)
	for t in 6:
		var m: Dictionary = D.MUNDOS[t]
		var aberto: bool = t < int(E.s.mundos_abertos)
		var cartao := PanelContainer.new()
		cartao.add_theme_stylebox_override("panel", _moldura(Color(0.75, 0.6, 0.35) if aberto else Color(0.3, 0.27, 0.24), Color(0.1, 0.09, 0.08, 0.95), 2))
		gm.add_child(cartao)
		var cv := VBoxContainer.new()
		cv.add_theme_constant_override("separation", 4)
		cartao.add_child(cv)
		var foto := _foto_lugar("mundo_%d" % t, Vector2(372, 150), aberto)
		cv.add_child(foto)
		# chefe no canto da foto
		var ch := TextureRect.new()
		ch.texture = _tex_monstro(String(m.chefe))
		ch.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ch.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ch.position = Vector2(372 - 84, 150 - 84)
		ch.size = Vector2(80, 80)
		if not aberto:
			ch.modulate = Color(0, 0, 0, 0.7)
		foto.add_child(ch)
		var nm := _rotulo(String(m.nome), 20, OURO if aberto else Color(0.6, 0.55, 0.5))
		cv.add_child(nm)
		var hb := HBoxContainer.new()
		cv.add_child(hb)
		var inf := _rotulo(("Nv %d-%d · Chefe: %s" % [int(m.nv[0]), int(m.nv[1]), m.nome_chefe]) if aberto else "Abre no nível %d" % int(m.nv[0]), 14, Color(0.8, 0.75, 0.65))
		inf.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		inf.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		hb.add_child(inf)
		var b := _botao("Viajar", func():
			fechar()
			jogo.ir_com_cortina("mundo", t), aberto)
		b.custom_minimum_size = Vector2(110, 44)
		hb.add_child(b)
	# Arena dos Campeões
	var la := _cartao()
	l.add_child(la.get_parent())
	la.add_child(_foto_lugar("arena", Vector2(180, 100), int(E.s.nivel) >= jogo.ARENA_NV))
	var ia := VBoxContainer.new()
	ia.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	la.add_child(ia)
	var abre: bool = int(E.s.nivel) >= jogo.ARENA_NV
	ia.add_child(_rotulo("Arena dos Campeões", 24, Color(1, 0.75, 0.35) if abre else Color(0.6, 0.55, 0.5)))
	ia.add_child(_rotulo(("Ondas sem fim no seu nível; campeão a cada 5 ondas. Ganhe medalhas e troque na loja. Recorde: onda %d" % int(E.s.get("arena_melhor", 0))) if abre else "Abre no nível %d" % jogo.ARENA_NV, 17, Color(0.8, 0.75, 0.65)))
	var ba := _botao("Lutar", func():
		fechar()
		jogo.com_cortina("Arena dos Campeões", jogo.entrar_arena), abre)
	ba.custom_minimum_size = Vector2(140, 56)
	la.add_child(ba)
	# Terras Livres (André 2026-12-16): ilha para cavar, moldar o chão e construir, sem monstros
	var lt := _cartao()
	l.add_child(lt.get_parent())
	lt.add_child(_foto_lugar("terras_livres", Vector2(180, 100)))
	var it := VBoxContainer.new()
	it.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lt.add_child(it)
	it.add_child(_rotulo("Terras Livres", 24, OURO))
	it.add_child(_rotulo("Uma ilha só sua: cave, erga e alise o chão, e construa casas, pontes e muros. Fica salva no aparelho.", 17, Color(0.8, 0.75, 0.65)))
	var bt := _botao("Ir", func():
		fechar()
		jogo.ir_terras_livres())
	bt.custom_minimum_size = Vector2(140, 56)
	lt.add_child(bt)
	var lc := _cartao()
	l.add_child(lc.get_parent())
	var fch := _retrato_fig(_tex_monstro(String(D.MUNDOS[mini(int(E.s.mundos_abertos), 6) - 1].chefe)), int(E.s.nivel) >= 30)
	fch.custom_minimum_size = Vector2(100, 100)
	lc.add_child(fch)
	var ic := VBoxContainer.new()
	ic.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lc.add_child(ic)
	var feito_hoje: bool = String(E.s.get("chefes_dia", "")) == Time.get_date_string_from_system()
	var abre_c: bool = int(E.s.nivel) >= 30 and not feito_hoje
	ic.add_child(_rotulo("Desafio dos Chefes", 24, Color(1, 0.5, 0.35) if abre_c else Color(0.6, 0.55, 0.5)))
	ic.add_child(_rotulo("Os chefes dos mundos abertos, um atrás do outro, no seu nível. Uma vez por dia: equipamento Lendário, medalhas e runas." if int(E.s.nivel) >= 30 else "Abre no nível 30", 17, Color(0.8, 0.75, 0.65)))
	var bc := _botao("Feito hoje" if feito_hoje else "Desafiar", func():
		fechar()
		jogo.com_cortina("Desafio dos Chefes", jogo.entrar_desafio_chefes), abre_c)
	bc.custom_minimum_size = Vector2(140, 56)
	lc.add_child(bc)

func _foto_lugar(nome: String, tam: Vector2, aberto := true) -> Control:
	var c := Control.new()
	c.custom_minimum_size = tam
	c.clip_contents = true
	var arq := "res://icones/mundos/%s.jpg" % nome
	if ResourceLoader.exists(arq):
		var tr := TextureRect.new()
		tr.texture = load(arq)
		tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		tr.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		if not aberto:
			tr.modulate = Color(0.3, 0.3, 0.33)
		c.add_child(tr)
	return c

func _j_masmorra() -> void:
	var v := _painel("Portal das Masmorras")
	v.add_child(_rotulo("Cada andar gasta 1 chave do mundo (Bancada ou Loja). Vença o guardião para liberar o próximo andar. Prêmios maiores a cada andar.", 17, Color(0.8, 0.75, 0.65)))
	var l := _rolagem(v)
	var so: int = dados.get("tier", -1)
	for t in int(E.s.mundos_abertos):
		if so >= 0 and t != so:
			continue
		var melhor: int = int(E.s.masmorras.get(str(t), 0))
		var chave := "chave_%d" % t
		var cab := _cartao()
		l.add_child(cab.get_parent())
		cab.add_child(_foto_lugar("masmorra_%d" % t, Vector2(200, 112)))
		var ci := VBoxContainer.new()
		ci.custom_minimum_size = Vector2(220, 0)
		cab.add_child(ci)
		ci.add_child(_rotulo(D.MASMORRAS[t], 22, OURO))
		ci.add_child(_rotulo("Melhor andar: %d" % melhor, 16, Color(0.8, 0.75, 0.65)))
		var hk := HBoxContainer.new()
		ci.add_child(hk)
		hk.add_child(_celula({"id": chave, "q": E.qtd_total(chave)}, func(): pass, false, 52))
		hk.add_child(_rotulo("  chaves", 15, Color(0.8, 0.75, 0.65)))
		var grade := HFlowContainer.new()
		grade.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		cab.add_child(grade)
		var ultimo: int = mini(melhor + 1, D.andar_max(t))
		var primeiro: int = max(1, ultimo - 9)
		var lista_n: Array = [] if primeiro == 1 else [1]
		lista_n.append_array(range(primeiro, ultimo + 1))
		if t == D.MUNDOS.size() - 1:
			l.add_child(_rotulo("Abismo sem fim: cada andar fica mais forte, sem limite de nível.", 17, Color(0.75, 0.6, 1.0)))
		for n in lista_n:
			var nv: int = D.nivel_masmorra(t, n)
			# andar em figurinha: porta da masmorra; vencido com ✓ verde, o novo em dourado
			var tem_ch: bool = E.qtd_total(chave) > 0
			var vencido: bool = n <= melhor
			var b := _tile("passe_velados", "Andar %d" % n, "Nv %d" % nv, (func():
				fechar()
				jogo.com_cortina("%s · Andar %d" % [D.MASMORRAS[t], n], jogo.entrar_masmorra.bind(t, n))) if tem_ch else null,
				Color(0.45, 1.0, 0.5) if vencido else OURO, Vector2(112, 124), not tem_ch)
			if vencido:
				var ok := Label.new()
				ok.text = "✓"
				ok.add_theme_font_size_override("font_size", 20)
				ok.add_theme_color_override("font_color", Color(0.45, 1.0, 0.5))
				ok.position = Vector2(88, 0)
				b.add_child(ok)
			grade.add_child(b)

func _j_vitoria() -> void:
	var v := _painel("Masmorra vencida! Andar %d" % int(dados.andar), 760, 470)
	var tempo: float = dados.tempo
	var fv := HBoxContainer.new()
	fv.alignment = BoxContainer.ALIGNMENT_CENTER
	fv.add_theme_constant_override("separation", 14)
	v.add_child(fv)
	fv.add_child(_tile("passe_vesper", "%d:%02d" % [int(tempo) / 60, int(tempo) % 60], "tempo", null, Color(0.7, 0.9, 1.0), Vector2(160, 130)))
	fv.add_child(_tile("pocao_xp", "+%d" % int(dados.xp), "experiência", null, Color(0.75, 0.6, 1.0), Vector2(160, 130)))
	fv.add_child(_tile("passe_forja", "+%d" % int(dados.ouro), "ouro", null, Color(1, 0.85, 0.35), Vector2(160, 130)))
	v.add_child(_rotulo("Também ganhou essências, fragmentos e talvez pedras rúnicas.", 18, Color(0.8, 0.75, 0.65)))
	var l := _grade(v, 9)
	for it in dados.premios:
		l.add_child(_celula(it, func(): pass))
	var h := HBoxContainer.new()
	v.add_child(h)
	h.add_child(_botao("Sair para a Vila", func():
		fechar()
		jogo.ir_com_cortina("vila", 0)))
	h.add_child(_botao("Próximo andar", func():
		fechar()
		var prox_n := mini(jogo.andar + 1, D.andar_max(jogo.tier))
		jogo.com_cortina("%s · Andar %d" % [D.MASMORRAS[jogo.tier], prox_n], jogo.entrar_masmorra.bind(jogo.tier, prox_n)), E.qtd_total("chave_%d" % jogo.tier) > 0 and jogo.andar < D.andar_max(jogo.tier)))
	h.add_child(_botao("Ficar aqui", fechar))


# ================= guia da vila: onde fica cada coisa, com "Ir até lá" =================
const GUIA_VILA := [
	["loja", "Loja", "Poções, chaves e venda de itens", ""],
	["loja", "Estábulo (cavalos)", "Fica dentro da Loja, no fim da lista", "estabulo"],
	["cacadas", "Quadro de Caçadas", "Caçadas, encomendas dos moradores, Cerco da Vila", ""],
	["cacadas", "Mercenários", "Botão no alto do Quadro de Caçadas", "mercenarios"],
	["cacadas", "Expedições", "Botão no alto do Quadro de Caçadas", "expedicoes"],
	["forja", "Forja", "Fundir barras, forjar, aprimorar, gemas, desmontar", ""],
	["bancada", "Bancada", "Chaves de masmorra e kit de acampamento", ""],
	["alquimia", "Alquimia", "Poções e comidas", ""],
	["bau", "Baú", "Guardar itens (forja e bancada usam o que está nele)", ""],
	["portal", "Portal dos Mundos", "Mundos, Arena dos Campeões, Desafio dos Chefes", ""],
	["masmorra", "Portal das Masmorras", "Masmorras e andares", ""],
	["roda", "Roda da Fortuna", "Um giro grátis por dia", ""],
	["horta", "Horta", "Plantar e colher ervas", ""],
]
func _guia_vila(info: Control) -> void:
	info.add_child(_rotulo("Onde fica cada coisa", 22, OURO))
	var achadas := {}
	for e in jogo.mapa.estacoes:
		achadas[String(e.id)] = e.pos
	for g in GUIA_VILA:
		if not achadas.has(g[0]):
			continue
		var cart := _cartao()
		info.add_child(cart.get_parent())
		var fig := _retrato_fig(_tex_mapa(g[0]))
		fig.custom_minimum_size = Vector2(56, 56)
		cart.add_child(fig)
		var tx := VBoxContainer.new()
		tx.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		tx.add_theme_constant_override("separation", 0)
		cart.add_child(tx)
		tx.add_child(_rotulo(g[1], 17, OURO))
		var d := _rotulo(g[2], 13, Color(0.85, 0.8, 0.7))
		d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		d.custom_minimum_size = Vector2(220, 0)
		tx.add_child(d)
		var alvo_p: Vector3 = achadas[g[0]]
		var extra: String = g[3]
		var b := _botao("Ir até lá", func():
			jogo.ir_na_vila(alvo_p)
			if extra == "estabulo":
				abrir("loja", {"rolar_estabulo": true})
			elif extra != "":
				abrir(extra))
		b.custom_minimum_size = Vector2(118, 44)
		cart.add_child(b)
	info.add_child(_rotulo("", 8))
