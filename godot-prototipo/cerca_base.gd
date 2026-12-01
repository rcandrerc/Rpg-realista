extends Node
# Melhorar a cerca da base do clã (André 2026-12-01: "chegasse perto da cerca e tivesse lá um negócio para fazer upgrade, e eu colocava os materiais,
# em vez de um botão no menu"): perto da paliçada de madeira aparece o botão; a janela mostra o que precisa em ícones tenho/preciso e o Melhorar
# manda a ação "muro" (o servidor confere e cobra: shared/base.js muroBase, 4000 de ouro do cofre + 80 de pedra da mochila).
const Idioma = preload("res://idioma.gd")
const Menu = preload("res://menu.gd")
const PERTO := 3.4
const OURO_MURO := 4000
const PEDRA_MURO := 80

var m
var tela: CanvasLayer
var painel: PanelContainer
var col: VBoxContainer
var _t := 0.0

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	m.hud._botao("cerca", Vector2(685, 330), 30, "cs_muro_cla", m.hud.COR_TROCA) # perto da cerca de madeira da minha base: melhorar para muro
	m.hud.botoes[-1].oculto = true
	tela = CanvasLayer.new()
	tela.layer = 22
	add_child(tela)
	painel = PanelContainer.new()
	painel.add_theme_stylebox_override("panel", Menu.caixa(Color(Menu.FUNDO, 0.96), Menu.OURO.darkened(0.25), 2, 10, 10))
	painel.set_anchors_preset(Control.PRESET_CENTER)
	painel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	painel.grow_vertical = Control.GROW_DIRECTION_BOTH
	painel.custom_minimum_size = Vector2(420, 0)
	painel.visible = false
	tela.add_child(painel)
	col = VBoxContainer.new()
	col.add_theme_constant_override("separation", 8)
	painel.add_child(col)

# a paliçada de madeira da minha base está a até PERTO m do herói? (só do líder: a base é a minha)
func _perto() -> bool:
	if m.base_cla == null or m.heroi == null:
		return false
	var B: Dictionary = m.base_cla.minha()
	if B.is_empty() or int(B.get("nv", 1)) < 3 or int(B.get("muro", 0)) == 1:
		return false
	var hp: Vector3 = m.heroi.position
	for q in B.get("pecas", []):
		if str(q.m) == "cerca" and Vector2(float(q.x) - hp.x, float(q.z) - hp.z).length() <= PERTO:
			return true
	return false

func _process(dt: float) -> void:
	_t -= dt
	if _t > 0.0:
		return
	_t = 0.25
	var vivo: bool = m.h.morto <= 0.0
	var perto := _perto()
	m.hud.mostrar_botao("cerca", perto and vivo and m.on())
	if painel.visible and not perto:
		fechar()

func aberto() -> bool:
	return painel.visible

func abrir() -> void:
	if not m.on() or not _perto():
		return
	if m.menu and m.menu.aberto():
		m.menu.fechar()
	painel.visible = true
	_montar()

func fechar() -> void:
	painel.visible = false

func _montar() -> void:
	for c in col.get_children():
		c.queue_free()
	var topo := HBoxContainer.new()
	col.add_child(topo)
	var t := Menu.rotulo("Melhorar a cerca: paliçada → muro de pedra", 18, Menu.OURO)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(t)
	var x := Button.new()
	x.text = "X"
	x.focus_mode = Control.FOCUS_NONE
	Menu.estilo_botao(x, false)
	x.pressed.connect(fechar)
	topo.add_child(x)
	col.add_child(Menu.rotulo("O muro é de pedra, mais grosso e alto. A paliçada toda é trocada de uma vez; os vãos continuam abertos.", 13, Menu.APAGADO))
	var cofre := 0
	if m.P.get("cla") is Dictionary:
		cofre = int(m.P.cla.get("cofre", 0))
	var linha := HBoxContainer.new()
	linha.add_theme_constant_override("separation", 8)
	linha.alignment = BoxContainer.ALIGNMENT_CENTER
	linha.add_child(m.menu._icone_req_cla(Menu.icone_tex("it_ouro"), "", "Ouro no cofre", cofre, OURO_MURO))
	linha.add_child(m.menu.icone_material("pedra", m.P.contar("pedra"), PEDRA_MURO))
	col.add_child(linha)
	var ok: bool = cofre >= OURO_MURO and m.P.contar("pedra") >= PEDRA_MURO
	var b := Button.new()
	b.text = Idioma.frase("Melhorar")
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 17)
	b.custom_minimum_size = Vector2(0, 46)
	Menu.estilo_botao(b, ok)
	b.pressed.connect(func():
		m.rede("cla", {"acao": "muro"}) # o servidor confere o nível, a taxa, o ouro e a pedra e responde com o aviso de sempre
		fechar())
	col.add_child(b)
