extends Node
# Modo online: o herói anda no celular e o servidor confere (igual ao site depois do PR #42).
# Vão para o servidor: posição 20x por segundo, botões (golpe, habilidades, pulo, dash, rolar, troca).
# Vêm do servidor: vida e mana, inimigos (posição, animação, vida), outros jogadores e o dano de verdade.
# Golpes e magias aparecem na hora no celular (animação e efeitos); quem acerta e quanto tira é o servidor que diz.

const Rede = preload("res://rede.gd")
const D = preload("res://dados.gd")
const Idioma = preload("res://idioma.gd") # a IA da Cecília e do Dario responde no idioma do jogo
const Aparencia = preload("res://aparencia.gd")
const Penteado = preload("res://penteado.gd")
const Montaria = preload("res://montaria.gd")

var m # main.gd
var rede
var ligado := false # dentro da sala
var meu_id := ""
var amiga_id := "" # a Cecília (shared/amiga.js): o servidor só manda para o dono dela, que pode conversar
var amiga_ids: Array = [] # todos os amigos virtuais com quem posso conversar: Cecília e Dario (André 2026-11-11)
var amiga_papeis := {} # id -> "a guerreira" / "o guerreiro" (o título na janela de conversa)
var amiga_segue := {} # id -> true: dá para seguir (botão Seguir no cartão; só a Cecília, AMIGA.seguivel)
var amiga_sem_time := {} # id -> true: líder de clã bot, sem convite para o time (André 2026-11-25, shared/amiga.js semTimeAmiga)
var outros := {} # id -> {no, anim, alvo, ry, seq, barra, modo, uma_vez}
var eu_guerra := false # Chama x Geada: eu estou na zona de guerra (acima da Trégua e fora da zona segura)
var eu_raca := "" # "" = Chama
var eu_rastreio := 0 # Pó de rastreio (André 2026-11-22): segundos em que a outra raça ainda aparece no mapa (0 = desligado)
var _alvos_guerra := {}
# perigo (André 2026-11-22: "uma borda vermelha sinalizando perigo mesmo se eu estiver jogando sem som"): borda vermelha
# pulsando na tela enquanto alguém da outra raça acima da Trégua estiver a até PERIGO_M m e eu na zona de guerra
const PERIGO_M := 25.0 # GUERRA.alerta (shared/dados.js)
const TREGUA_NV := 30 # GUERRA.tregua (shared/dados.js)
var _perigo: ColorRect
var _perigo_t := 0.0
var _perigo_on := false
var _perigo_a := 0.0
var corpos := {} # id do servidor -> Node3D (para números de dano e efeitos)
var de_servidor := {} # nome da animação no servidor -> nome no Godot
var para_servidor := {} # o contrário
var _pos_t := 0.0
# FPS (varredura 2026-11-12, preset Alta): o quadro passava pelos ~420 monstros do mapa inteiro para mexer em uns 20 (os
# outros são vagas vazias ou mortos escondidos). Agora mexe só nos da lista _mexem: refeita a cada MEXEM_Q quadros, e o
# monstro que recebe foto do servidor (inimigo()) entra na hora. Mesmo resultado, ~1/20 do trabalho.
var _mexem: Array = []
var _mexem_q := -1000
const MEXEM_Q := 15
var _vagas_ver := 0 # FPS parte 46: sobe quando o estado das vagas vazias muda (ver _lista_mexem)
# André 2026-11-12 (rollback): número do último "corrigir" aplicado. Vai em cada posição; o servidor ignora as que saíram
# antes da correção mais nova (sem cascata) e aqui só vale correção mais nova que esta
var corr_seq := 0
const DESLIZA_MAX := 3.0 # m: correção menor que isso desliza na tela em vez de pular (main.gd desliza)
var _ent_t := 0.0
var _ultima_entrada := {}
var _tentar_de_novo := -1.0
# André (2026-11-07): caiu a conexão no meio do jogo, o jogo segue por até QUEDA_MAX s tentando voltar (e volta para o
# que o servidor guardou). Passou disso: "Você foi desconectado" e o jogo volta para a tela inicial (entrar de novo).
# André 2026-11-12: ligação no celular derruba a internet móvel por 8 a 20 s e os 5 s de antes jogavam ele na tela inicial
const QUEDA_MAX := 30.0
const QUEDA_REINICIO := 60.0 # o servidor avisou que ia reiniciar (reinicio.gd): espera ele ligar de novo (~15 s na Oracle)
var _queda_t := -1.0
static var _foi_desconectado := false # sobrevive ao recarregar a cena: a tela inicial mostra o aviso
static var _foi_trocado := false # saiu porque a conta entrou em outro aparelho (André 2026-11-13): o aviso diz isso
static var _conta_antes := {} # nome da conta para o botão "Entrar como…" mesmo com o servidor fora
var _build_ok := false
var _modo_ok := true # arma da conta já aplicada neste login
var _pronto := false
var _cla_pedido := false # já abriu a janela do nome do clã nesta sessão
var _nome_recusado := "" # nome que o servidor recusou no criador (já é de outra conta)
var _erro_nome := ""
var _ap_mandar = null # aparência do criador esperando para ir ao servidor (no máximo 4 por segundo)
var _ap_t := 0.0
var _ap_txt := "" # última aparência do meu herói que veio do servidor
var _visual_txt := "" # último corpo do meu herói que veio do servidor
var _visual_mandado := "" # corpo do criador que já foi para o servidor (conta nova, ao vivo)
var _status_t := 0.0
var _lugar_pendente := false # entrou agora: a primeira foto traz o herói para onde a conta guardou (onde ele saiu)
var jogadores := 0
# Área de interesse (server/visao.js): o servidor manda só o que está perto, e de cada corpo só o que mudou.
var bf_meu: Array = [] # buffs e debuffs do herói, da foto (shared/simulacao.js bfJogador; buffs.gd desenha)
var _srv := {} # id -> tudo o que já chegou daquele corpo (a foto nova completa o que faltou)
var no_mapa: Array = [] # [[id, x, z], ...] de todos os jogadores da sala (a cada 0,5 s): mapa e minimapa
# tela de login
var tela: CanvasLayer
var painel: Control
var aviso_login: Label
var status: Button
var titulo: Label
var sub: Label
var b_continuar: Button
var b_trocar: Button
var b_google: Button
var linha_giro: HBoxContainer # círculo girando + aviso enquanto entra (login)
var giro: Control
var abertura: AberturaSimbolo # símbolo AOE animado na capa (André 2026-12-24)
var _trava_abertura: Control # segura os toques enquanto a abertura roda (toque = pular)
var capa: TextureRect # arte do Aethra atrás da tela de login (pedido do André: login com arte, não com o jogo já aparecendo)
var carregando: Label # "Conectando…" em cima da capa enquanto ainda não dá para mostrar o jogo
# André (2026-11-03): ao abrir, o jogo não pode aparecer antes da tela de login / troca de conta / criador.
# A capa já abre cobrindo tudo e só sai quando o jogador escolhe (login, jogar sozinho) ou quando a primeira foto
# do servidor chega (aí o criador da conta nova já abriu por cima).
const DestinoPrevio = preload("res://destino_previo.gd")
const Lore = preload("res://lore.gd")
var _renasce = null # Vector3: onde vou levantar (evento renasce), marcado no destino_previo até levantar
var _cobrindo := false # capa na tela sem o painel: esperando o servidor
var _cobrir_t := 0.0 # segurança: sem resposta em alguns segundos, libera o jogo
const COBRIR_MAX := 12.0
# depois da primeira foto, a capa ainda espera os monstros e espantalhos nascerem (main.gd montando), no máximo CRIAR_MAX s
var _foto_capa := false
var _criar_t := 0.0
const CRIAR_MAX := 8.0

func _init(principal) -> void:
	m = principal

func _ready() -> void:
	para_servidor = m.mundo.anims
	for k in para_servidor:
		de_servidor[para_servidor[k]] = k
	de_servidor.merge({"Walk": "andar", "Run": "corrida", "Idle": "parada", "dash": "corrida", "puloCorrendo": "pulo"}, true)
	rede = Rede.new()
	add_child(rede)
	rede.estado.connect(func(t):
		aviso_login.text = Idioma.frase(t)
		if _cobrindo and t != "":
			carregando.text = Idioma.frase(t)
		atualizar_status(t))
	rede.precisa_login.connect(mostrar_login)
	rede.escolher_conta.connect(mostrar_escolha)
	rede.entrou.connect(ao_entrar)
	rede.mensagem.connect(ao_receber)
	rede.caiu.connect(ao_cair)
	montar_tela()
	cobrir("Conectando…")
	if _foi_desconectado and not _conta_antes.is_empty():
		rede.conta = _conta_antes.duplicate()
	rede.iniciar(true)

# ---------- tela de login ----------
func _abertura_fim() -> void:
	if is_instance_valid(_trava_abertura):
		_trava_abertura.queue_free()
	var tw := create_tween().set_pause_mode(Tween.TWEEN_PAUSE_PROCESS) # o jogo ainda está parado enquanto o painel aparece
	tw.tween_property(painel, "modulate:a", 1.0, 0.6)
	tw.tween_callback(_segurar_jogo.bind(false))

# André 2026-12-24 ("tá bem bonita, mas tá dando umas travadinhas ainda"): atrás da abertura o jogo inteiro seguia
# rodando e montando ~2100 peças da entrada (main.gd criar_aos_poucos), e a placa desenhava o mundo escondido. Do começo
# da animação até o painel aparecer o jogo fica parado (get_tree().paused) e o mundo não é desenhado; só a abertura, o
# painel, a conexão (rede) e a música andam. Quem solta: o fim do painel aparecendo, o toque em Entrar (cobrir), a capa
# saindo ou esta tela saindo da árvore; nunca fica preso.
var _jogo_parado := false
func _segurar_jogo(sim: bool) -> void:
	if sim == _jogo_parado or not is_inside_tree():
		return
	if sim and (not capa.visible or abertura.acabou):
		return
	_jogo_parado = sim
	get_tree().paused = sim
	if sim:
		m.npcs_por_ultimo()
	else:
		get_viewport().disable_3d = false
		if m.lentidao:
			m.lentidao._ult = 0 # o tempo parado não é um quadro lento

# os primeiros quadros (no preto) ainda desenham o mundo: a placa prepara os materiais antes da animação
func _abertura_comecou() -> void:
	if _jogo_parado:
		get_viewport().disable_3d = true

func _exit_tree() -> void:
	if _jogo_parado: # a árvore pausada passaria para a próxima cena
		_jogo_parado = false
		get_tree().paused = false
		get_viewport().disable_3d = false

func montar_tela() -> void:
	tela = CanvasLayer.new()
	tela.layer = CAMADA_LOGIN
	add_child(tela)
	capa = TextureRect.new()
	capa.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	capa.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	capa.set_anchors_preset(Control.PRESET_FULL_RECT)
	capa.mouse_filter = Control.MOUSE_FILTER_STOP # os toques não passam para o jogo
	capa.visible = false
	tela.add_child(capa)
	# André 2026-12-24: sai a ruiva e a paisagem; entra o símbolo AOE animado ("Anel de fogo", abertura_simbolo.gd).
	# O fundo da capa é o fundo escuro da abertura; as capas antigas (capa_age_of_embers.jpg, capa_aethra.jpg) ficam de
	# reserva em ui/ e só são lidas se ele faltar (antes a antiga era lida à toa em toda entrada).
	for arq in ["res://ui/abertura/fundo.jpg", "res://ui/capa_age_of_embers.jpg", "res://ui/capa_aethra.jpg"]:
		if ResourceLoader.exists(arq):
			capa.texture = load(arq)
			break
	abertura = AberturaSimbolo.new()
	capa.add_child(abertura)
	abertura.terminou.connect(_abertura_fim)
	abertura.esperar = m.npc_na_fila # os moradores da vila pesam até 1 s cada: nascem no preto, antes da animação
	abertura.na_tela.connect(_segurar_jogo.bind(true))
	abertura.comecou.connect(_abertura_comecou)
	rede.process_mode = Node.PROCESS_MODE_ALWAYS # a conta é conferida enquanto a abertura toca
	# direitos autorais (André 2026-11-14: "all rights reserved, para garantir"): linha pequena embaixo, some com a capa
	var direitos := Label.new()
	direitos.text = "© 2026 André Coutinho. Todos os direitos reservados."
	direitos.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	direitos.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	direitos.add_theme_font_size_override("font_size", 13)
	direitos.add_theme_color_override("font_color", Color(1, 0.95, 0.85, 0.8))
	direitos.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	direitos.add_theme_constant_override("outline_size", 4)
	direitos.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	direitos.offset_left = 14
	direitos.offset_top = -58 # acima da "versão NNNN" (inicio.gd, canto de baixo), sem embolar
	direitos.offset_bottom = -36
	direitos.grow_vertical = Control.GROW_DIRECTION_BEGIN
	direitos.mouse_filter = Control.MOUSE_FILTER_IGNORE
	capa.add_child(direitos)
	carregando = Label.new()
	carregando.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	carregando.add_theme_font_size_override("font_size", 20)
	carregando.add_theme_color_override("font_color", Color(1, 0.95, 0.85))
	carregando.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	carregando.add_theme_constant_override("outline_size", 5)
	carregando.anchor_left = 0.56
	carregando.anchor_right = 1.0
	carregando.anchor_top = 0.82
	carregando.anchor_bottom = 0.92
	carregando.visible = false
	# André 2026-12-23: círculo girando ao lado do "Entrando…/Conectando…" da capa (fica junto do texto, à esquerda)
	carregando.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	carregando.anchor_left = 0.62
	var giro_capa := LoginIcones.Giro.new(30.0)
	giro_capa.anchor_top = 0.5
	giro_capa.anchor_bottom = 0.5
	giro_capa.offset_left = -42
	giro_capa.offset_right = -12
	giro_capa.offset_top = -15
	giro_capa.offset_bottom = 15
	carregando.add_child(giro_capa)
	# barra sem fim embaixo do texto (André 2026-12-24: "uma barra dizendo entrando no jogo")
	var barra := LoginIcones.Barra.new()
	barra.anchor_right = 1.0
	barra.offset_left = 0
	barra.offset_right = -40
	barra.offset_top = 40
	barra.offset_bottom = 48
	carregando.add_child(barra)
	tela.add_child(carregando)
	status = Button.new()
	status.flat = true
	status.add_theme_font_size_override("font_size", 14)
	status.add_theme_color_override("font_color", Color(1, 0.95, 0.85))
	status.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	status.add_theme_constant_override("outline_size", 4)
	status.anchor_left = 0.5
	status.anchor_right = 0.5
	status.offset_left = -210
	status.offset_right = 210 # cabe o FPS junto do ping
	status.offset_top = 6
	status.offset_bottom = 34
	status.text = "Sozinho · tocar para jogar online"
	status.pressed.connect(func():
		if not ligado:
			mostrar_login()
		elif m.menu_topo: # André 2026-11-13: tocar no FPS do topo mostra/esconde os números do teste
			m.menu_topo.trocar_detalhes())
	tela.add_child(status)

	painel = PanelContainer.new()
	var caixa := StyleBoxFlat.new()
	caixa.bg_color = Color(0.07, 0.06, 0.09, 0.8)
	caixa.border_color = Color(0.95, 0.75, 0.42, 0.75)
	caixa.set_border_width_all(2)
	caixa.set_corner_radius_all(18)
	caixa.content_margin_left = 34
	caixa.content_margin_right = 34
	caixa.content_margin_top = 24
	caixa.content_margin_bottom = 24
	caixa.shadow_color = Color(0, 0, 0, 0.5)
	caixa.shadow_size = 16
	painel.add_theme_stylebox_override("panel", caixa)
	painel.anchor_left = 0.78 # à direita: a heroína da arte fica à esquerda
	painel.anchor_right = 0.78
	painel.anchor_top = 0.63 # à direita da arte; o título "Age of Embers" fica à esquerda
	painel.anchor_bottom = 0.63
	painel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	painel.grow_vertical = Control.GROW_DIRECTION_BOTH
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	painel.add_child(col)
	titulo = Label.new()
	titulo.text = "Jogar online"
	titulo.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	titulo.add_theme_font_size_override("font_size", 30)
	titulo.add_theme_color_override("font_color", Color(1, 0.86, 0.6))
	col.add_child(titulo)
	sub = Label.new()
	sub.text = "Entre com a mesma conta Google do site.\nO login abre no navegador e depois volta para cá."
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.add_theme_font_size_override("font_size", 16)
	sub.add_theme_color_override("font_color", Color(0.9, 0.87, 0.82))
	col.add_child(sub)
	b_continuar = _botao("Entrar", Color(0.93, 0.62, 0.25), func():
		_ocupar("Entrando no jogo…")
		if m.lentidao:
			m.lentidao.marcar("toque")
			m.lentidao.somar("toques")
		cobrir("Entrando no jogo…") # o jogo só aparece quando o servidor mandar o mundo (ou o criador abrir)
		rede.continuar())
	col.add_child(b_continuar)
	b_trocar = _botao("Trocar de conta", Color(0.97, 0.97, 0.97), func():
		_ocupar("Abrindo o Google…") # André 2026-11-13: o toque precisa mostrar que algo aconteceu
		rede.trocar_conta())
	_estilo_google(b_trocar) # André 2026-12-24: com conta salva só aparece este botão; o G do Google tem que aparecer nele também
	col.add_child(b_trocar)
	b_google = _botao("Entrar com Google", Color(0.97, 0.97, 0.97), func():
		_ocupar("Entrando com o Google…")
		rede.entrar_com_google())
	_estilo_google(b_google)
	col.add_child(b_google)
	col.add_child(_botao("Jogar sozinho", Color(0.3, 0.3, 0.36), func(): esconder_login()))
	# André 2026-12-23: tocou em entrar = botões travam e aparece um círculo girando com "Entrando…" (antes só tocava o
	# som e ele ficava sem saber se estava carregando; apertava de novo sem parar)
	linha_giro = HBoxContainer.new()
	linha_giro.alignment = BoxContainer.ALIGNMENT_CENTER
	linha_giro.add_theme_constant_override("separation", 10)
	giro = LoginIcones.Giro.new(30.0)
	linha_giro.add_child(giro)
	linha_giro.visible = false
	col.add_child(linha_giro)
	aviso_login = Label.new()
	aviso_login.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	aviso_login.add_theme_font_size_override("font_size", 15)
	aviso_login.add_theme_color_override("font_color", Color(1, 0.8, 0.55))
	col.add_child(aviso_login)
	painel.visible = false
	tela.add_child(painel)
	# o painel de login só aparece no fim da abertura (o símbolo vai para a esquerda e abre lugar); até lá um toque
	# em qualquer lugar pula a animação, sem apertar botão escondido
	painel.modulate.a = 0.0
	painel.process_mode = Node.PROCESS_MODE_ALWAYS # os botões já respondem enquanto ele aparece
	_trava_abertura = Control.new()
	_trava_abertura.set_anchors_preset(Control.PRESET_FULL_RECT)
	_trava_abertura.mouse_filter = Control.MOUSE_FILTER_STOP
	_trava_abertura.process_mode = Node.PROCESS_MODE_ALWAYS
	_trava_abertura.gui_input.connect(func(ev: InputEvent):
		if (ev is InputEventScreenTouch or ev is InputEventMouseButton) and ev.pressed:
			abertura.pular())
	tela.add_child(_trava_abertura)
	_trava_abertura.visible = false
	capa.visibility_changed.connect(func():
		if is_instance_valid(_trava_abertura):
			_trava_abertura.visible = capa.visible
		if not capa.visible:
			_segurar_jogo(false))

# botão branco como o do Google, com o G colorido à esquerda
func _estilo_google(b: Button) -> void:
	for est in ["normal", "hover", "pressed", "focus", "disabled"]:
		var sg := StyleBoxFlat.new()
		sg.bg_color = Color(0.82, 0.82, 0.82) if est in ["pressed", "disabled"] else Color(0.97, 0.97, 0.97)
		sg.set_corner_radius_all(27)
		sg.content_margin_left = 54
		b.add_theme_stylebox_override(est, sg)
	for cc in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_disabled_color"]:
		b.add_theme_color_override(cc, Color(0.2, 0.2, 0.22))
	var g_ico := LoginIcones.GoogleG.new(28.0)
	g_ico.position = Vector2(20, 13)
	b.add_child(g_ico)

func _botao(texto: String, cor: Color, fn: Callable) -> Button:
	var b := Button.new()
	b.set_meta("pt", texto) # o texto em português (o Idioma traduz e troca de novo ao mudar o idioma)
	b.text = Idioma.frase(str(b.get_meta("pt")))
	b.custom_minimum_size = Vector2(300, 54)
	b.add_theme_font_size_override("font_size", 20)
	for estado in ["normal", "hover", "pressed", "focus"]:
		var s := StyleBoxFlat.new()
		s.bg_color = cor.darkened(0.15) if estado == "pressed" else cor
		s.set_corner_radius_all(27)
		b.add_theme_stylebox_override(estado, s)
	# André 2026-11-13 ("clico e parece que não aconteceu nada"): o botão afunda e clareia ao tocar, faz o som da janela
	# do sistema (sistema_janela.ogg, o mesmo das janelas do jogo) e o celular dá uma vibrada curta, como tecla.
	b.button_down.connect(func(): _apertar(b, true))
	b.button_up.connect(func(): _apertar(b, false))
	b.pressed.connect(func():
		if m.sons:
			m.sons.tocar("sistema_janela", -6.0, 0.03)
		m.vibrar(25))
	b.pressed.connect(fn)
	return b

# tocou em entrar/Google: trava os botões (sem toque repetido) e mostra o círculo girando com o aviso
func _ocupar(texto: String) -> void:
	for b in [b_continuar, b_trocar, b_google]:
		b.disabled = true
	aviso_login.text = Idioma.frase(texto)
	linha_giro.visible = true

# volta os botões (login cancelado, erro, tela inicial de novo)
func _livrar() -> void:
	for b in [b_continuar, b_trocar, b_google]:
		b.disabled = false
	linha_giro.visible = false

func _apertar(b: Button, baixo: bool) -> void:
	b.pivot_offset = b.size / 2.0
	var tw := b.create_tween().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.tween_property(b, "scale", Vector2(0.94, 0.94) if baixo else Vector2.ONE, 0.06 if baixo else 0.12)
	tw.parallel().tween_property(b, "modulate", Color(1.25, 1.2, 1.1) if baixo else Color.WHITE, 0.06 if baixo else 0.12)

func mostrar_login() -> void:
	_livrar()
	_cobrindo = false
	_segurar_mundo(false)
	carregando.visible = false
	titulo.text = "Jogar online"
	sub.text = "Entre com a sua conta Google.\nA janela do Google abre aqui mesmo no jogo."
	b_continuar.visible = false
	b_trocar.visible = false
	b_google.visible = true
	painel.visible = true
	capa.visible = true
	status.visible = false # o aviso do topo ficaria em cima do cabelo e do círculo da arte
	m.hud.set_process_input(false) # os toques não mexem no joystick por trás
	atualizar_status("")

# abriu o jogo com conta salva: entra com ela ou troca de conta (pedido do André: perguntar toda vez)
func mostrar_escolha(conta: Dictionary) -> void:
	_livrar()
	if m.lentidao: # linha do tempo da entrada (lentidao.gd)
		m.lentidao.marcar("escolha")
	_cobrindo = false
	_segurar_mundo(false)
	carregando.visible = false
	titulo.text = "Bem-vindo de volta"
	var nome := str(conta.get("nome", ""))
	if nome == "": # o servidor ainda não respondeu: usa o nome guardado no aparelho (rede.nome_salvo)
		nome = rede.nome_salvo
	sub.text = Idioma.frase((tr("Conta salva: %s\nQuer entrar com ela ou usar outra conta Google?") % nome) if nome != "" else "Quer entrar com a conta salva ou usar outra conta Google?")
	if _foi_desconectado:
		titulo.text = "Você foi desconectado"
		sub.text = "A conexão com o servidor caiu.\nEntre de novo para continuar de onde o servidor salvou."
	if _foi_trocado:
		titulo.text = "Conta em outro aparelho"
		sub.text = "Sua conta entrou em outro aparelho.\nEntre aqui para jogar neste (o outro sai)."
	b_continuar.set_meta("pt", (tr("Entrar como %s") % nome) if nome != "" else "Entrar com a conta salva") # o texto em português (o Idioma traduz e troca de novo ao mudar o idioma)
	b_continuar.text = Idioma.frase(str(b_continuar.get_meta("pt")))
	b_continuar.visible = true
	b_trocar.visible = true
	b_google.visible = false
	painel.visible = true
	capa.visible = true
	status.visible = false # o aviso do topo ficaria em cima do cabelo e do círculo da arte
	m.hud.set_process_input(false)
	atualizar_status("")

# André 2026-12-24 ("o jogo tá rolando por trás enquanto eu tô carregando... às vezes aparece até o nome do mapinha"):
# enquanto carrega (_cobrindo) a capa fica por cima de tudo da tela (os avisos da HUD são a camada 30) e o mundo fica
# mudo: nem efeito, nem motor de carrinho, nem música (musica.gd calar). Tudo volta quando a capa sai. Na tela inicial,
# com os botões, a música toca como sempre. Monstros sem servidor e nome da zona: main.gd coberto().
const CAMADA_LOGIN := 5
const CAMADA_CARREGANDO := 45 # acima dos avisos (30) e do sono (40), abaixo do número da versão (50)
func _segurar_mundo(sim: bool) -> void:
	if m.sons:
		m.sons.mudo = sim
	if m.musica:
		m.musica.calar(sim)
	var c := CAMADA_CARREGANDO if sim else CAMADA_LOGIN
	if tela.layer != c:
		tela.layer = c
		if m.tela_unica:
			m.tela_unica.mudou_camada()

# só a capa, sem o painel: o jogo ainda não aparece (abrindo o app, entrando na sala)
func cobrir(texto: String) -> void:
	if abertura.acabou: # tocou em Entrar com o painel ainda aparecendo: o jogo volta a montar já
		_segurar_jogo(false)
	_cobrindo = true
	_segurar_mundo(true)
	if m.aquecer: # atrás da capa: cada efeito e monstro aparece uma vez (sem travada no primeiro uso; aquecer.gd)
		m.aquecer.comecar()
	_cobrir_t = COBRIR_MAX
	_foto_capa = false
	_criar_t = 0.0
	painel.visible = false
	capa.visible = true
	carregando.text = Idioma.frase(texto)
	carregando.visible = true
	status.visible = false
	m.hud.set_process_input(false)

func esconder_login() -> void:
	if ligado and (_cobrindo or capa.visible): # a tela abriu: o servidor tira a proteção da entrada (ENTRADA_SEGURA, André 2026-12-05)
		rede.enviar("entrei")
	_cobrindo = false
	_segurar_mundo(false)
	carregando.visible = false
	painel.visible = false
	capa.visible = false
	status.visible = true
	m.hud.set_process_input(true)

# FPS no topo (chave Configurações > FPS e ping), saiu do meio da tela
func _fps_topo() -> String:
	if m.menu_topo != null and not m.menu_topo.mostrar_fps:
		return ""
	return " · %d FPS" % Engine.get_frames_per_second()

func atualizar_status(_t := "") -> void:
	if ligado:
		# André 2026-11-03: o ping do servidor sempre na tela, com a palavra "Ping" e cor (verde bom, amarelo médio,
		# vermelho ruim) para saber na hora se o tranco é da internet/servidor ou do celular
		var p := " · Ping …" if rede.ping_ms < 0 else " · Ping %d ms" % rede.ping_ms # igual em inglês
		# André 2026-11-13: o FPS fica aqui no topo junto do ping (chave FPS e ping); o resto dos números some da tela
		var txt := tr("Online · %d %s%s%s") % [jogadores, tr("jogador") if jogadores == 1 else tr("jogadores"), _fps_topo(), p]
		# André 2026-11-12: de quem é a culpa. Nada chega do servidor há 1,5 s: a internet travou (o servidor responde em
		# ms; o ping velho ficava na tela até o pong atrasado chegar com 20000). Servidor com passo lento: "Servidor lento"
		var calado: float = (Time.get_ticks_msec() - rede.ult_pacote_ms) / 1000.0 if rede.ult_pacote_ms > 0 else 0.0
		calado = maxf(calado, rede.preso_ms / 1000.0 - 1.0) # o mundo chega, mas o que o celular manda não (2026-12-26)
		var aviso := ""
		if calado >= 1.5:
			aviso = tr("Internet travada · %d s sem resposta") % int(calado)
		elif rede.servidor_pico > 150.0:
			aviso = tr("Servidor lento%s") % p
		if aviso != "":
			txt = aviso
		if status.text != txt: # trocar o texto refaz o layout: só quando muda
			status.text = Idioma.frase(txt)
			var cor := Color(1, 0.95, 0.85)
			if aviso != "":
				cor = Color(1.0, 0.5, 0.45) if calado >= 1.5 else Color(1.0, 0.7, 0.35)
			elif rede.ping_ms >= 0:
				cor = Color(0.6, 1.0, 0.6) if rede.ping_ms < 100 else (Color(1.0, 0.9, 0.4) if rede.ping_ms < 200 else Color(1.0, 0.5, 0.45))
			status.add_theme_color_override("font_color", cor)
	elif _t != "" and _t != "Online":
		status.add_theme_color_override("font_color", Color(1, 0.95, 0.85))
		status.text = Idioma.frase(_t)
	else:
		status.add_theme_color_override("font_color", Color(1, 0.95, 0.85))
		var txt := tr("Sozinho%s · tocar para jogar online") % _fps_topo()
		if status.text != Idioma.frase(txt):
			status.text = Idioma.frase(txt)

# ---------- sala ----------
func ao_entrar(id: String, conta: Dictionary) -> void:
	ligado = true
	_desvio_srv = INF # sala nova ou servidor reiniciado: o relógio do servidor recomeça
	if id != meu_id:
		corr_seq = 0 # herói novo no servidor (entrou de novo): a conta das correções recomeça lá também
	meu_id = id
	_queda_t = -1.0
	_foi_desconectado = false
	_foi_trocado = false
	if m.reinicio:
		m.reinicio.voltou() # servidor de volta: some a faixa do reinício
	_conta_antes = conta.duplicate()
	_build_ok = false
	# entrou agora (vindo da capa): o herói vai para onde a conta guardou. Reconexão (já jogando): fica onde está, o caminho
	# andado sem internet vale (o servidor confere: Simulacao.folgaDaQueda; André 2026-11-12)
	_lugar_pendente = capa.visible
	m.volta.cancelar("", true) # a volta para a vila começada sem internet não vale aqui
	if capa.visible: # vindo da capa ou da tela de login: a capa sai quando a primeira foto do mundo chegar (aplicar_foto)
		cobrir("Entrando…")
	else: # já estava jogando (reconexão): nada de capa
		esconder_login()
		rede.enviar("entrei") # sem tela de carregamento: o herói volta ao mundo na hora (ENTRADA_SEGURA)
	m.hud.nome = str(conta.get("nome", m.hud.nome))
	m.hud.aviso("Online!")
	_modo_ok = false # a arma da conta (prog.modo) chega no primeiro "prog" e vale; o cliente não manda a dele antes (André 2026-11-24)
	for e in m.inimigos:
		e.estado = "vivo"
		e.seq = -1
		e.uma_vez = 0.0
		e.alvo = e.no.position
	_vagas_ver += 1 # as vagas vazias também (FPS parte 46)
	_mexem_q = -1000 # todos voltaram a valer: refaz a lista de quem mexe

func ao_cair(motivo: String) -> void:
	if motivo == "trocado": # a conta entrou em outro aparelho: o último login vale, este não tenta voltar sozinho
		_trocado()
		return
	var estava := ligado
	if m.lentidao and not ligado:
		m.lentidao.anotar("motivo", motivo) # registro da entrada (lentidao.gd somar/anotar)
	if _cobrindo:
		if rede.sessao != "": # tem conta (André 2026-11-07): sem servidor não entra no jogo, fica na tela inicial
			_tentar_de_novo = -1.0
			_voltar_a_tela_inicial()
			return
		esconder_login() # sem conta: joga sozinho em vez de ficar parado na capa
	ligado = false
	if m.troca:
		m.troca.fechar() # caiu a conexão: o servidor desfaz a troca
	if m.amigos:
		m.amigos.desligou() # o servidor desfaz o time
	if m.chat:
		m.chat.desligou()
	for id in outros:
		outros[id].no.queue_free()
	outros.clear()
	for e in m.inimigos: # inimigos voltam para a cabeça do celular
		if e.estado != "morto":
			e.estado = "vagar"
	_vagas_ver += 1 # as vagas vazias também (FPS parte 46)
	if estava and m.reinicio and m.reinicio.esperado(): # reinício avisado: a faixa já diz "Voltando…"
		_tentar_de_novo = 1.0
		_queda_t = QUEDA_REINICIO
	elif estava:
		if not rede.voltou_agora(): # voltando do segundo plano: reconecta em silêncio
			m.hud.aviso("Caiu a conexão. Tentando voltar…")
		_tentar_de_novo = 1.0
		_queda_t = QUEDA_MAX
	elif _queda_t > 0.0: # ainda dentro dos QUEDA_MAX s: tenta de novo logo
		_tentar_de_novo = 1.0
	elif motivo == "fora" or motivo == "sala" or motivo.begins_with("fechou"):
		_tentar_de_novo = 15.0 if rede.sessao != "" else -1.0
	atualizar_status("Sem conexão" if rede.sessao != "" else "")

# o jogador escolheu sair da sala (menu do topo: Jogar sozinho, Trocar ou Sair da conta): limpa sem tentar voltar
func desligar() -> void:
	_tentar_de_novo = -1.0
	_queda_t = -1.0
	if ligado:
		ligado = false
		if m.troca:
			m.troca.fechar() # saiu da sala: o servidor desfaz a troca
		if m.amigos:
			m.amigos.desligou()
		for id in outros:
			outros[id].no.queue_free()
		outros.clear()
		for e in m.inimigos: # inimigos voltam para a cabeça do celular
			if e.estado != "morto":
				e.estado = "vagar"
		_vagas_ver += 1 # as vagas vazias também (FPS parte 46)
	atualizar_status("")

# passou dos QUEDA_MAX s sem conexão: avisa e mostra a tela inicial (nada do que foi feito sem servidor fica: ao entrar de novo
# o servidor manda o progresso e o lugar dele). Sem recarregar a cena: o recarregar sem internet fechava o app (André 2026-11-07).
func _desconectado() -> void:
	_foi_desconectado = true
	if m.reinicio:
		m.reinicio.voltou() # não voltou a tempo: a tela inicial assume
	desligar()
	rede.fechar()
	_voltar_a_tela_inicial()
	aviso_login.text = "Sem conexão com o servidor."

# André 2026-11-13 (PC e celular ficavam se derrubando): outro aparelho entrou com a mesma conta. Volta para a tela
# inicial com o aviso, sem tentar voltar sozinho. Tocando em "Entrar como…", este volta e o outro é que sai.
func _trocado() -> void:
	_foi_desconectado = false
	_foi_trocado = true
	if m.reinicio:
		m.reinicio.voltou()
	desligar()
	if m.chat:
		m.chat.desligou()
	rede.fechar()
	_voltar_a_tela_inicial()
	aviso_login.text = "Sua conta entrou em outro aparelho."

# Apagou o personagem ou saiu da conta (menu do topo): volta para a tela de login sem recarregar a cena.
# André 2026-11-11: recarregar a cena (reload_current_scene) fechava o app no celular ao apagar o personagem, e só
# dava para criar outro reabrindo o jogo (o mesmo tranco da queda de conexão, #262). Agora limpa o que era da conta
# antiga e mostra "Entrar com Google"; entrando, a conta nova abre o criador normalmente.
func voltar_ao_login(texto := "") -> void:
	desligar()
	rede.fechar()
	meu_id = ""
	_pronto = false # conta nova: a primeira foto (ainda criando) abre o criador de novo
	_nome_recusado = ""
	_erro_nome = ""
	_ap_mandar = null
	_ap_txt = ""
	_visual_txt = ""
	_visual_mandado = ""
	_build_ok = false
	_lugar_pendente = false
	_srv.clear()
	corpos.clear()
	no_mapa = []
	amiga_id = ""
	amiga_ids.clear()
	amiga_papeis.clear()
	amiga_segue.clear()
	amiga_sem_time.clear()
	_foi_desconectado = false
	_foi_trocado = false
	_conta_antes = {}
	if m.criador and m.criador.aberto():
		m.criador.fechar()
	mostrar_login()
	aviso_login.text = Idioma.frase(texto)

# tela inicial com a conta salva (Entrar como… / Trocar de conta / Jogar sozinho) e o motivo embaixo
func _voltar_a_tela_inicial() -> void:
	if m.lentidao:
		m.lentidao.somar("voltas")
	var conta: Dictionary = rede.conta if rede.conta is Dictionary and not rede.conta.is_empty() else _conta_antes
	mostrar_escolha(conta)
	if aviso_login.text == "" or aviso_login.text.ends_with("…"):
		aviso_login.text = "O servidor não respondeu. Tente de novo."

func enviar(tipo: String, dados = null) -> void:
	if ligado:
		rede.enviar(tipo, dados)

func ao_receber(tipo, dados) -> void:
	if str(tipo) == "mundo_meio" and dados is Dictionary: # foto atrasada que chegou junto com outras (rede.gd): a mais nova vem depois
		if dados.has("foto"):
			_foto_meio(dados.foto)
		var t_ev := Time.get_ticks_usec()
		for ev in dados.get("eventos", []): # o aviso pesado vai para o registro com o nome dele, como na foto mais nova
			evento(ev)
			t_ev = _marca("ev:" + str(ev.get("t", "?")) if ev is Dictionary else "ev:?", t_ev)
		return
	if str(tipo) != "mundo" or not (dados is Dictionary):
		return
	var t0 := Time.get_ticks_usec()
	if dados.has("foto"):
		aplicar_foto(dados.foto)
	t0 = _marca("rx:foto", t0)
	# rx:eventos subiu de 3,2 s para 8,9 s somados nos quadros lentos do Poco (ronda de 25/11) e chegou a 1.971 ms num
	# quadro no Note 10 Lite, sem dizer qual aviso: cada um que passa de 1 ms vai para o registro como "ev:<tipo>"
	var t_ini := t0
	for ev in dados.get("eventos", []):
		evento(ev)
		t0 = _marca("ev:" + str(ev.get("t", "?")) if ev is Dictionary else "ev:?", t0)
	_marca("rx:eventos", t_ini)

# Quadro lento (2026-11-14, registros do celular: "rede" e "online" chegavam a 300 a 500 ms num quadro logo depois da
# capa, sem dizer o quê): cada pedaço que passa de 1 ms vai para o registro (lentidao.gd ev) com o nome dele.
func _marca(nome: String, t0_us: int) -> int:
	var agora := Time.get_ticks_usec()
	if agora - t0_us >= 1000 and m.lentidao:
		m.lentidao.ev(nome, t0_us)
	return agora

# corpo que veio pela metade (área de interesse): junta com o que já se sabia dele. "_mexeu" = trouxe posição nova
func _juntar(c: Dictionary, agora: Dictionary) -> Dictionary:
	var id := str(c.get("id", ""))
	var tudo: Dictionary = _srv.get(id, {})
	tudo.merge(c, true)
	tudo["_mexeu"] = c.has("x") or tudo.get("_mexeu_meio", false) # andou numa foto do meio: a posição dela vale
	tudo.erase("_mexeu_meio")
	tudo.erase("_q") # o caminho curto (_inimigo_igual) só vale de novo depois da passada inteira (aplicar_foto)
	_srv[id] = tudo
	agora[id] = true
	return tudo

# foto do meio (várias chegaram juntas depois de um engasgo): só completa o que se sabe de cada corpo, porque a área de
# interesse manda cada mudança uma vez só; a foto mais nova, que vem em seguida, é que mexe na tela
func _foto_meio(f: Dictionary) -> void:
	if not f.has("aoi"): # foto inteira (sem área de interesse): a mais nova já traz tudo
		return
	if f.has("mapa"):
		no_mapa = f.mapa
	# árvores plantadas e veios vêm UMA vez só (server/visao.js): numa foto do meio não podem se perder (André
	# 2026-11-17: a muda de outro jogador não aparecia, o quadrado ficava livre e só lá dizia "Já tem árvore")
	m.trabalho.veios_comuns(f.get("veios", []))
	if m.plantio:
		m.plantio.atualizar(f.get("plantadas", []))
	for lista in [f.get("jogadores", []), f.get("inimigos", [])]:
		for c in lista:
			var id := str(c.get("id", ""))
			if id == meu_id or id == "":
				continue
			var tudo: Dictionary = _srv.get(id, {})
			tudo.merge(c, true)
			if c.has("x"):
				tudo["_mexeu_meio"] = true
			if c.size() > 1: # mudou alguma coisa: o caminho curto (_inimigo_igual) espera a próxima passada inteira
				tudo.erase("_q")
			_srv[id] = tudo

const NOVOS_POR_FOTO := 1
const VOLTA_INTEIRA := 50 # fotos (~5 s): de quanto em quanto passa por todas as vagas de monstro do mapa
var _fotos_desde_volta := VOLTA_INTEIRA # a primeira foto passa por todas
var _vagas_antes := {} # vagas de monstro que vieram na foto anterior (v -> true)
var _novos_foto := 0 # corpos novos montados nesta foto (outro)
# personagens mais leves (2026-11-24, registros do Poco X7: o:aparencia ~50 ms + o:vestir ~20 + o:juntar ~22 no mesmo
# quadro): no máximo PESADOS_POR_FOTO trocas de cor/rosto ou de roupa por foto; as outras ficam para a foto seguinte (0,05 s)
const PESADOS_POR_FOTO := 1

# Roupa de Lore pronta antes de vestir (André 2026-12-23, app 5554: 0,9 s num quadro ao entrar, 359 ms dele lendo do
# disco os ajustes e carregando as texturas do Lore de quem chegou). Lore.preparar traz tudo numa linha de fundo; a
# cor (aparência) ou a roupa só trocam quando está pronto, no máximo ESPERA_LORE_MS depois (aí veste no quadro, como
# antes). Corpo que chega fica escondido até estar vestido (nunca aparece sem o Lore), no máximo SEM_ROUPA_MAX_MS
const ESPERA_LORE_MS := 1500
const SEM_ROUPA_MAX_MS := 4000
# Fila de quem chega (André 2026-12-23, ligação: "se a pessoa já tá se aproximando já começa a carregar"; "isso pode ser
# muito perigoso pro PvP"): o servidor manda os corpos antes de eles entrarem na vista (SOME_LONGE); o mais perto se
# veste primeiro (_prioridade, um passo pesado por foto) e quem já entrou na vista espera no máximo NA_VISTA_MAX_MS
const NA_VISTA_MAX_MS := 500
var _prioridade := "" # id do corpo ainda se vestindo mais perto da câmera (_detalhe_outros)
# é a vez dele de um passo pesado? O mais perto ainda se vestindo vai primeiro; se ele está só esperando o Lore chegar
# do disco (ou já foi embora), os outros não ficam parados
func _na_vez(id: String) -> bool:
	if _prioridade == "" or _prioridade == id or not outros.has(_prioridade):
		return true
	var p: Dictionary = outros[_prioridade]
	return not p.has("sem_roupa") or p.has("espera_lore")

func _lore_pronto(o: Dictionary, roupa, j) -> bool:
	var equip = m.Armadura.de_texto(roupa) if roupa != null else o.no.get_meta("equip_v5", null)
	var u = null
	if j != null: # a aparência nova troca o Lore escolhido (Aparencia.aplicar) e veste de novo se o corpo já está vestido
		if not o.no.has_meta("equip_v5"):
			return true
		var ap = j.get("aparencia")
		u = str(ap.get("lore")) if ap is Dictionary and ap.get("lore") != null and j.get("semLore", false) != true else ""
	var agora := Time.get_ticks_msec()
	if not o.has("espera_lore"):
		o.espera_lore = agora
	if m.Armadura.lore_pronto(o.no, equip, u) or agora - int(o.espera_lore) > ESPERA_LORE_MS:
		o.erase("espera_lore")
		return true
	return false
var _pesados_foto := 0
var _quadro_foto := -1 # quadro em que os limites acima foram zerados
var foto_ms := 0 # quando chegou a última foto (lentidao.gd mede o maior tempo sem foto)
func aplicar_foto(f: Dictionary) -> void:
	foto_ms = Time.get_ticks_msec()
	_medir_chegada()
	_marcar_tempo(f)
	corpos.clear()
	corpos[meu_id] = m.heroi
	var vistos := {}
	jogadores = 0
	var aoi := f.has("aoi")
	var agora := {} # ids que vieram nesta foto (área de interesse)
	if f.has("mapa"):
		no_mapa = f.mapa
	var tf := Time.get_ticks_usec()
	# conta por QUADRO, não por foto (registros do Poco 2026-11-30, v3828: depois de um tranco chegaram 8 fotos no mesmo
	# quadro e cada uma vestiu um corpo: o:vestir 4x = 657 ms num quadro de 683 ms). Assim fica 1 corpo pesado por quadro
	var qd := Engine.get_process_frames()
	if qd != _quadro_foto:
		_quadro_foto = qd
		_novos_foto = 0
		_pesados_foto = 0
	for j0 in f.get("jogadores", []):
		var j: Dictionary = _juntar(j0, agora) if aoi and str(j0.get("id", "")) != meu_id else j0
		if j.get("criando", false):
			if str(j.id) == meu_id and not _pronto: # conta nova: abre o criador (a base é a Ruiva)
				_pronto = true
				# André 2026-11-10: o jogador escolhe o nome (antes vinha o nome da conta Google); se o servidor
				# recusou (nome de outra conta), volta com o nome recusado e o aviso
				var nome := _nome_recusado
				m.criador.abrir_criacao(nome, m.aparencia, func(n, a, corpo):
					rede.enviar("pronto", {"nome": n, "visual": corpo, "aparencia": a})
					m.trocar_corpo(corpo, false)
					m.definir_aparencia(a)
					m.hud.nome = n,
					func(a, corpo):
						_ap_mandar = a # os outros jogadores veem mudando na hora
						if corpo != _visual_mandado:
							_visual_mandado = corpo
							rede.enviar("visual", corpo), m.visual)
				if _erro_nome != "":
					m.criador.erro.text = Idioma.frase(_erro_nome)
					_erro_nome = ""
			continue
		jogadores += 1
		if str(j.id) == meu_id:
			meu(j)
			bf_meu = j.get("bf", bf_meu) # buffs e debuffs do herói (buffs.gd, perto da barra de vida)
		else:
			vistos[str(j.id)] = true
			outro(j)
			var ob = outros.get(str(j.id))
			if ob is Dictionary and j.has("bf"): # buffs e debuffs dele (buffs.gd: quadro do alvo e barras do time)
				ob.bf = j.bf
				_icone_cla(ob)
	if aoi: # quem está na sala inteira (a foto só traz os de perto)
		jogadores = int(f.get("total", jogadores))
	for id in outros.keys():
		if not vistos.has(id):
			_soltar_corpo(outros[id])
			outros.erase(id)
	tf = _marca("rx:jogadores", tf)
	var com_corpo := {}
	for e0 in f.get("inimigos", []):
		if aoi and e0.size() == 1: # só o "id": nada mudou no servidor (monstro parado)
			var vq := _inimigo_igual(e0, agora)
			if vq >= 0:
				com_corpo[vq] = true
				continue
		var e: Dictionary = _juntar(e0, agora) if aoi else e0
		inimigo(e)
		com_corpo[int(e.get("v", -1))] = true
		if aoi:
			e["_q"] = 0 # a próxima foto pode usar o caminho curto (os números são lidos lá, só se ele chegar parado)
	if aoi: # quem saiu de perto (ou sumiu do servidor): esquece; se voltar, o servidor manda inteiro de novo
		for id in _srv.keys():
			if not agora.has(id):
				_srv.erase(id)
	# vaga vazia do campo de caça (o corpo já sumiu no servidor): aqui também some, até o servidor fazer nascer de novo.
	# Celular fraco (André 2026-11-16, Note 10 Lite da filha: rx:inimigos ~40 ms por segundo): passar por todas as
	# vagas do mapa a cada foto custava 2 a 4 ms. Agora só as que vieram na foto anterior; a volta inteira fica para
	# a primeira foto e uma vez a cada VOLTA_INTEIRA fotos (o que alguma outra conta tenha deixado vivo).
	if _cobrindo: # acabou de entrar (ou voltou do jogo sozinho): passa por todas
		_fotos_desde_volta = VOLTA_INTEIRA
	_fotos_desde_volta += 1
	var vagas: Array = range(m.inimigos.size()) if _fotos_desde_volta >= VOLTA_INTEIRA else _vagas_antes.keys()
	if _fotos_desde_volta >= VOLTA_INTEIRA:
		_fotos_desde_volta = 0
	for v in vagas:
		if com_corpo.has(v) or v < 0 or v >= m.inimigos.size(): # veio na foto (o caso comum): nada a fazer (FPS 08/12)
			continue
		var e: Dictionary = m.inimigos[v]
		if e.estado != "morto":
			e.estado = "morto"
			e.no.visible = false
			_barra_visivel(e, false)
			if e.get("vazio", false): # vaga vazia mudou: _lista_mexem refaz a conta delas (FPS parte 46)
				_vagas_ver += 1
	_vagas_antes = com_corpo
	tf = _marca("rx:inimigos", tf)
	# veios das zonas de mineração (o minério é de todos): quem já foi batido e quanto falta para voltar
	m.trabalho.veios_comuns(f.get("veios", []))
	if m.plantio: # árvores plantadas de perto (shared/plantio.js): cada uma vem uma vez; a cortada vem como [id]
		m.plantio.atualizar(f.get("plantadas", []))
	if m.pesca: # spots de pesca na água (pesca.gd): bolhas de perto, no mapa com o Radar
		m.pesca.atualizar_spots(f.get("spots", []))
	tf = _marca("rx:veios_pesca", tf)
	if m.transporte and f.has("carga"): # FASE 1: packs no chão, carrinhos, barquinhos e navios
		m.transporte.atualizar(f.carga)
	_marca("rx:carga", tf)
	if _cobrindo: # primeira foto depois de entrar: o mundo (ou o criador da conta nova) já está pronto
		_foto_capa = true
		_soltar_capa()

# efeitos ainda na frente da câmera (aquecer.gd) ou monstros ainda nascendo (main.gd montando): a capa fica
func _soltar_capa() -> void:
	if m.aquecer and m.aquecer.cobre:
		return
	if m.montando() and _criar_t < CRIAR_MAX:
		return
	if m.menu and m.menu.has_method("preparar_cla") and m.menu.preparar_cla(): # a aba Clã montada atrás da capa (uma vez)
		return
	if m.menu and m.menu.has_method("preparar_corpo") and m.menu.preparar_corpo(): # os recrutas para o "Ver menu", um por quadro
		return
	esconder_login()

var _corpos_pedidos := false
var _montado_dif := 0.0 # segundos (contados pelas fotos) com o app e o servidor discordando da montaria
func meu(j: Dictionary) -> void:
	var h: Dictionary = m.h
	eu_guerra = int(j.get("guerra", 0)) == 1
	eu_raca = str(j.get("raca", ""))
	eu_rastreio = int(j.get("rg", 0))
	if j.has("caverna"): # Caverna da Montanha: o selo deixa passar quem usou o passe (o servidor é quem sabe)
		m.mov.selo_aberto = j.caverna == true
	var ap_txt := JSON.stringify(j.get("aparencia"))
	var vis := str(j.get("visual", ""))
	if vis != "" and vis != _visual_txt: # corpo gravado na conta (vale o do servidor)
		_visual_txt = vis
		m.trocar_corpo(vis)
	if ap_txt != _ap_txt: # aparência gravada na conta (vale a do servidor)
		_ap_txt = ap_txt
		if j.get("aparencia") is Dictionary:
			m.definir_aparencia(j.aparencia)
	if _lugar_pendente and not j.get("criando", false) and not j.morto:
		_lugar_pendente = false
		m.volta.colocar(Vector3(float(j.x), float(j.y), float(j.z)), float(j.ry))
	# montaria: o servidor decide (se ele desceu o herói, ou não deixou subir, o app segue depois de um instante)
	var sm: bool = j.get("montado") != null
	if sm != (m.montaria != null) and h.morto <= 0.0:
		_montado_dif += 0.05
		if _montado_dif > 0.8:
			m.montar_lobo(sm, false)
			if not sm and m.rota and m.rota.ativo: # o servidor não deixou montar: o "Ir para" segue a pé (nada de chamar e soltar o lobo sem parar)
				m.rota.a_pe = true
	else:
		_montado_dif = 0.0
	h.mana = float(j.mana)
	if j.has("sta"):
		m.trabalho.do_servidor(float(j.sta))
	if j.morto:
		m.volta.cancelar("", true)
		if _renasce != null and DestinoPrevio.ponto() != _renasce: # o cancelar da volta para a vila desmarcou: o renascer segue marcado
			DestinoPrevio.marcar(_renasce)
		if h.morto <= 0.0:
			h.vida = 0.0
			h.morto = 999.0 # espera o servidor levantar
			m.acao = {}
			m.montar_lobo(false, false) # o servidor também desce
			if m.transporte:
				m.transporte.soltar_na_morte() # e do barquinho/navio/carrinho (shared/transporte.js morreuComCarga)
			m.heroi_anim.play("morrer", 0.1)
	elif h.morto > 0.0:
		h.morto = 0.0
		if m.transporte:
			m.transporte.soltar_na_morte() # renasce a pé (antes ficava "no barco" em terra, debaixo do chão)
		m.mov.mergulho_dir = 0.0
		# renasceu na fogueira da dungeon (shared/corrida.js, André 2026-12-08: "saí do lado de fora da dungeon"): debaixo
		# da terra vale a altura que o servidor mandou; sem ela o chão era o da superfície, lá em cima da rocha
		var rp := Vector3(float(j.x), float(j.y), float(j.z))
		m.mov.por_em(rp, not m.terreno.dentro_caverna(rp.x, rp.z, rp.y + 0.3).is_empty())
		m.heroi.position = m.mov.posicao()
		m.cam.colocar(m.heroi.position) # pode ter renascido longe (totem de teleporte, cama)
		if _renasce != null: # chegou: cada parte segue pela distância da câmera (destino_previo.gd)
			_renasce = null
			DestinoPrevio.limpar()
		m.heroi_anim.play("parada", 0.2)
	h.vida = float(j.vida)
	# Escudo Arcano (o que sobra dele vem do servidor)
	var esc := float(j.get("escudo", 0))
	if esc <= 0.0 and h.escudo > 0.0:
		m.fx.escudo_fim(m.heroi)
	h.escudo = esc
	h.escudo_ate = m.tempo + 1.0 if esc > 0.0 else 0.0
	# recargas: vale a maior (o servidor pode ter começado um pouco depois)
	var cds: Dictionary = j.get("cds", {})
	for k in cds:
		var v := float(cds[k])
		if k in ["basico", "magia"]:
			continue
		if v > m.recargas.get(k, 0.0) + 0.25:
			m.recargas[k] = v

func animacao(nome: String) -> String:
	return de_servidor.get(nome, nome)

func tocar(no_anim: AnimationPlayer, nome: String, vel := 1.0, fade := 0.15) -> void:
	var a := animacao(nome)
	if no_anim.has_animation(a) and no_anim.current_animation != a:
		no_anim.play(a, fade, vel)

func outro(j: Dictionary) -> void:
	var id := str(j.id)
	var o = outros.get(id)
	var vis: String = m.corpo_valido(j.get("visual", "ruiva")) # corpo que o jogador escolheu no criador
	if o != null and o.get("visual", "ruiva") != vis: # trocou de corpo: monta de novo
		if o.has("asa") and m.planador_fx:
			m.planador_fx.soltar_outro(o)
		o.no.queue_free()
		outros.erase(id)
		o = null
	if o == null:
		# NPC que já passou por aqui (André 2026-11-11, os 20 aventureiros): reaproveita o corpo guardado em vez de montar
		# um VRoid novo (montar dava um tranco de quase 1 s no celular toda vez que um NPC entrava na visão)
		# conselho de auditoria 2026-11-13: o corpo de outro jogador também é reaproveitado (antes ia embora e voltava montado)
		var g = _tirar_guardado(vis)
		if g != null:
			o = {"no": g.no, "visual": vis, "anim": g.anim, "esq": g.esq, "espada": g.espada, "cajado": g.cajado,
				"alvo": Vector3(float(j.x), float(j.y), float(j.z)), "ry": float(j.ry), "seq": -1, "modo": "", "uma_vez": 0.0,
				"barra": g.barra, "placa": g.placa, "placa_txt": "", "lod": -1, "sumiu": false, "molas": g.get("molas", []), "fase": g.get("fase", 0),
				# o corpo guardado já está com a cor e a roupa de antes: só pinta e veste de novo se mudou (André 2026-11-11:
				# "passa alguma coisa, vai pra 22": pintar de novo o corpo e o penteado custava ~120 ms a cada NPC que voltava)
				"ap": g.get("ap", ""), "roupa": g.get("roupa", "-"),
				"tit": g.get("tit", ""), # o título que o corpo ainda mostra: o de quem chega troca ou some (titulos.gd)
				"raca": g.get("raca", "")} # Chama x Geada: nome e capa ainda com a cor da raça de antes (abaixo troca)
			g.no.position = o.alvo
			# só aparece vestido (André 2026-12-23, travada ao entrar): com a roupa de quem saiu, ou sem a de quem chega, fica
			# escondido até a cor e a roupa ficarem certas (fim desta função)
			g.no.visible = false
			o.sem_roupa = Time.get_ticks_msec()
			g.no.process_mode = Node.PROCESS_MODE_INHERIT
			outros[id] = o
			_detalhe_t = 0.0 # acerta o detalhe dele já no próximo quadro
		else:
			# conselho 2026-11-14 (registros do celular: rx:jogadores 150 a 300 ms num quadro, vários corpos novos de uma
			# vez logo depois da capa): no máximo um corpo NOVO por foto; o próximo nasce na foto seguinte (0,05 s depois)
			if _novos_foto >= NOVOS_POR_FOTO:
				return
			_novos_foto += 1
			var tc := Time.get_ticks_usec()
			o = _montar_corpo(vis, Vector3(float(j.x), float(j.y), float(j.z)), float(j.ry), str(j.get("nome", "")))
			o.nasceu = Engine.get_process_frames()
			o.no.visible = false # nasce escondido: aparece já vestido, com o Lore (fim desta função)
			o.sem_roupa = Time.get_ticks_msec()
			outros[id] = o
			_marca("o:corpo", tc)
	# corpo novo neste quadro: a roupa e as cores ficam para a próxima foto (0,05 s depois). Juntos davam 280 ms num
	# quadro só no Poco X7 (o:corpo ~150 + o:vestir ~130, registros de 2026-11-14)
	var recem: bool = int(o.get("nasceu", -1)) == Engine.get_process_frames()
	var antes: Vector3 = o.alvo
	# FPS (09/12, perfil do combate online: ~26 µs no PC por jogador em cada foto, 20 fotos por segundo): o texto da
	# aparência só é refeito quando ela chega como outro dicionário. Na área de interesse o "tudo" do jogador (_juntar)
	# fica com o mesmo dicionário de foto em foto até o servidor mandar uma aparência nova (o merge troca a chave inteira
	# e ninguém mexe dentro dela), e o mesmo dicionário dá o mesmo texto. Foto inteira (sem área de interesse): o
	# dicionário é novo a cada foto e o texto é refeito, como antes
	var ap_d = j.get("aparencia")
	var ap_txt: String
	if o.has("ap_txt_de") and is_same(o.ap_txt_de, ap_d):
		ap_txt = o.ap_txt
	else:
		ap_txt = JSON.stringify(ap_d)
		o.ap_txt_de = ap_d
		o.ap_txt = ap_txt
	if j.get("semLore", false) == true: # roupa de Lore escondida pelo dono (lore.gd): veste de novo quando muda
		ap_txt += "|semLore"
	if ap_txt != o.ap and not recem and _pesados_foto < PESADOS_POR_FOTO and _na_vez(id) and _lore_pronto(o, null, j): # cores, altura e rosto que o jogador escolheu no criador
		_pesados_foto += 1
		o.ap = ap_txt
		# sem esperar o penteado de outro modelo carregar (era a travada de ~1 s da Cecília, 2026-11-13): _detalhe_outros põe
		# quando chegar
		var ta := Time.get_ticks_usec()
		o.no.set_meta("sem_lore", j.get("semLore", false) == true) # o dono escondeu a roupa de Lore (lore.gd)
		Aparencia.aplicar(o.no, Aparencia.valida(j.get("aparencia"), m.P.dados.criador), false)
		_marca("o:aparencia", ta)
	if str(j.get("nome", "")) != "":
		o.nome = str(j.nome) # troca.gd mostra o nome de quem tocou
	# André 2026-11-10: os outros jogadores veem o nome e o nível em cima da cabeça (só mexe no texto quando muda)
	var placa: String = Idioma.t("%s · Nv %d") % [str(j.get("nome", "")), int(j.get("nivel", 1))] if j.has("nivel") else str(j.get("nome", ""))
	if str(j.get("cn", "")) != "": # nome do clã antes do nome (André 2026-11-26: "coloca o nome do clã na cabeça")
		placa = "[%s] %s" % [str(j.cn), placa]
	if j.has("gss"): # vantagem SS da Guilda (Presidente 2026-11-19): a marca no nome, para todos verem
		placa = "[SS] " + placa
	# Arena PvP (André 2026-11-30: "deixa só o nome do jogador... tira se é Geada, se é do clã tal"): lá dentro a cabeça só
	# mostra o nome (sem nível, clã, guilda, título nem patente); a cor azul/vermelha do time vem de arena_pvp.gd
	var na_arena: bool = m.arena_pvp != null and m.arena_pvp.ativo() and m.arena_pvp.times.has(id)
	if na_arena:
		placa = str(j.get("nome", ""))
	if placa != o.placa_txt and o.placa != null:
		o.placa_txt = placa
		o.placa.text = placa
	# título em uso (André 2026-11-12): em cima do nome, mais brilhante quanto mais difícil (titulos.gd)
	var tit := str(j.get("tit", "")) if j.get("tit") != null and not na_arena else ""
	if tit != str(o.get("tit", "")) and m.titulos != null:
		o.tit = tit
		m.titulos.por(o.no, o.placa, tit)
	# Patente de Guerra do mês (André 2026-11-26): escudo ao lado do nome, da cor da raça (titulos.gd patente)
	var pt_n: int = 0 if na_arena else int(j.get("pt", 0))
	var ptc := "%d|%s|%s" % [pt_n, str(j.get("raca", "")), o.placa_txt]
	if ptc != str(o.get("pt", "")) and m.titulos != null:
		o.pt = ptc
		m.titulos.patente(o.no, o.placa, str(j.get("raca", "")), pt_n)
	if j.has("bot"):
		o.bot = true # a Cecília: não pede troca nem amizade (troca.gd)
	# Chama x Geada (André 2026-11-18): a raça vem só para quem não é da Chama (Kira, Rufo e Lis na fase 1). O nome fica da
	# cor da raça e a capa ganha as cores dela (RACAS em shared/dados.js); a Chama continua com o visual de sempre
	o.guerra = int(j.get("guerra", 0)) == 1 # na zona de guerra agora (o servidor decide; alvo_guerra)
	o.prot = int(j.get("prot", 0)) == 1 # protegido depois de cair (2 min)
	o.morto_srv = bool(j.get("morto", false))
	var raca := str(j.get("raca", ""))
	if raca != str(o.get("raca", "")):
		o.raca = raca
		o.capa_raca = "" # pinta de novo depois que a roupa vier
		o.roupa = "-" # veste de novo: a capa volta ao material normal (corpo reaproveitado de alguém de outra raça)
	# Arena 4x4 (André 2026-12-01: "lá dentro meu time fica azul e o oposto fica vermelho mesmo que eu tenha Geada no time"):
	# na arena a cor vem do time Sol/Lua de quem olha, não da raça; fora dela volta a ser pela raça
	var tm_arena: String = str(m.arena_pvp.times.get(id, "")) if na_arena else ""
	var ck := raca + "|" + eu_raca + "|" + tm_arena + "|" + (str(m.arena_pvp.meu_time) if na_arena else "") # cor do nome pela facção de quem olha (cor_nome): só quando muda
	if o.placa != null and ck != str(o.get("cor_k", "")):
		o.cor_k = ck
		o.placa.modulate = (ArenaPvp.AZUL if tm_arena == str(m.arena_pvp.meu_time) else ArenaPvp.VERMELHO) if na_arena else cor_nome(raca)
	o.alvo = Vector3(float(j.x), float(j.y), float(j.z))
	o.ry = float(j.ry)
	# roupa que aparece no corpo (armadura.gd) e a capa abrindo com a velocidade (a foto vem 20 vezes por segundo)
	var roupa := str(j.get("roupa", ""))
	if j.get("semCapacete", false) == true: # o dono escondeu o capacete
		roupa = ",".join(PackedStringArray(Array(roupa.split(",", false)).filter(func(p): return not str(p).begins_with("chapeu"))))
	if j.get("semCapa", false) == true: # o dono escondeu a capa (André 2026-12-18)
		roupa = ",".join(PackedStringArray(Array(roupa.split(",", false)).filter(func(p): return not str(p).begins_with("capa"))))
	if roupa != o.get("roupa", "-") and not recem and _pesados_foto < PESADOS_POR_FOTO and _na_vez(id) and _lore_pronto(o, roupa, null):
		_pesados_foto += 1
		o.roupa = roupa
		var tv := Time.get_ticks_usec()
		m.Armadura.vestir(o.no, m.Armadura.de_texto(roupa))
		tv = _marca("o:vestir", tv)
		preload("res://junta_pecas.gd").juntar(o.no) # peças da armadura numa malha por material (junta_pecas.gd)
		_marca("o:juntar", tv)
		o.capa_raca = "" # capa nova: pinta de novo (abaixo)
		o.lod = -1 # peça nova vem com sombra e contorno: o detalhe por distância confere de novo
	if raca != "" and str(o.get("capa_raca", "")) != raca + roupa and not recem and o.get("roupa", "-") == roupa: # (roupa ainda na fila: pinta depois dela)
		o.capa_raca = raca + roupa
		_pintar_capa(o.no, _raca(raca).get("capa", {}))
	if o.has("sem_roupa") and ((o.ap == ap_txt and o.get("roupa", "-") == roupa) or Time.get_ticks_msec() - int(o.sem_roupa) > SEM_ROUPA_MAX_MS):
		o.erase("sem_roupa")
		o.no.visible = not o.get("sumiu", false)
	var mexeu: bool = j.get("_mexeu", true) # área de interesse: sem posição nova, nada de amostra (senão ele tranca)
	if roupa.contains("capa") and mexeu:
		m.Armadura.vento(o.no, Vector2(o.alvo.x - antes.x, o.alvo.z - antes.z).length() * 20.0, 0.05)
	if mexeu:
		_amostra(o, o.alvo, o.ry, j.has("_mexeu"))
	corpos[id] = o.no
	if o.barra: # FPS parte 41: como em _barra_prevista, só reescreve quando a largura muda (a mesma vida a cada foto
		# não muda nada na tela, e cada escrita avisa o nó de novo)
		var kb: float = max(0.001, float(j.vida) / max(1.0, float(j.vidaMax)))
		var sb: Vector3 = o.barra.scale
		if sb.x != Vector3(kb, 0.0, 0.0).x:
			sb.x = kb
			o.barra.scale = sb
	o.vida = float(j.get("vida", o.get("vida", 0.0))) # cartão do oponente no duelo (duelo.gd)
	o.vida_max = float(j.get("vidaMax", o.get("vida_max", 1.0)))
	if j.has("nivel"):
		o.nivel = int(j.nivel)
	o.pack_k = j.get("pack") # pack nas costas (transporte.gd desenha)
	if mexeu: # a bordo de um navio: [dono do navio, lx, lz, giro] (shared/transporte.js fotoBordo); a foto manda junto com x/z
		o.bd = j.get("bd")
	o.planando = int(j.get("pl", 0)) == 1 and not j.get("morto", false) # Asas de Brasa abertas: planador.gd outro (André 2026-12-26)
	# montado no lobo (Simulacao.montar): o lobo embaixo, o corpo agachado na sela e as armas nas costas
	var montado: bool = j.get("montado") != null and not j.get("morto", false)
	if montado != (o.get("montaria") != null):
		if montado:
			o.montaria = Montaria.new(m, Montaria.PADRAO if str(j.montado) == "lobo" or not Montaria.DADOS.has(str(j.montado)) else str(j.montado), o.no, o.esq)
			o.vel_m = 0.0
		else:
			o.montaria.remover()
			o.montaria = null
			m.titulos.subir(o.no, o.placa, 0.0)
		o.modo = "" # arruma as armas de novo
	var modo := str(j.get("modo", "Espada"))
	if modo != o.modo:
		o.modo = modo
		var L: Dictionary = m.lugar_armas(o.visual)
		if o.get("montaria") != null or o.get("sentado", false): # montado, ou dirigindo o carrinho / remando (transporte.gd)
			m.prender(o.esq, o.espada, L.espadaCostas)
			m.prender(o.esq, o.cajado, L.cajadoCostas)
			if o.get("montaria") != null:
				m.armas_montado(o.esq, o.espada, o.cajado)
		elif modo == "Espada":
			m.colisor_espada(o.esq, null)
			m.prender(o.esq, o.espada, L.espadaMao)
			m.prender(o.esq, o.cajado, L.cajadoCostas)
		else:
			m.colisor_espada(o.esq, null)
			m.prender(o.esq, o.espada, L.espadaCostas)
			m.prender(o.esq, o.cajado, L.cajadoMao)
	if o.get("montaria") != null and not (j.get("acao") is Dictionary):
		tocar(o.anim, "Idle") # quem anda é o lobo
		return
	animar(o, j)

# animação de quem vem do servidor: ação de uma vez (golpe, magia, apanhar) ou o laço do movimento
# (FPS 08/12) monstro parado que chega só com o id passa por _inimigo_igual, que repete o que esta função faria com ele:
# mudou aqui, confira lá
func animar(o: Dictionary, c: Dictionary) -> void:
	var an: AnimationPlayer = o.anim
	var acao = c.get("acao")
	if o.get("coleta") != null and not c.get("morto", false) and not (acao is Dictionary and int(c.get("acaoSeq", 0)) != o.seq):
		return # minerando ou cortando lenha: o golpe anda em _coleta_quadro
	if o.get("pesca") != null and not c.get("morto", false) and not (acao is Dictionary and int(c.get("acaoSeq", 0)) != o.seq):
		return # pescando: parado segurando a vara (_pesca_quadro)
	if acao is Dictionary and int(c.get("acaoSeq", 0)) != o.seq:
		o.seq = int(c.get("acaoSeq", 0))
		var a := animacao(str(acao.get("nome", "")))
		if an.has_animation(a):
			var vel := float(acao.get("ts", 1.0))
			an.play(a, 0.08, vel)
			an.seek(0.0, true)
			o.uma_vez = an.get_animation(a).length / max(0.1, vel)
			o.prep_fim = -1.0
			if acao.has("preparo"): # golpe de monstro: começa devagar (preparo) e depois sai rápido (ts2)
				var pr := float(acao.preparo)
				var v2 := float(acao.get("ts2", 1.0))
				o.prep_fim = m.tempo + pr
				o.prep_v2 = v2
				o.uma_vez = pr + max(0.1, an.get_animation(a).length - pr * vel) / max(0.1, v2)
			return
	if acao is Dictionary and o.uma_vez > 0.0:
		return
	if c.get("morto", false):
		# caiu: deitado na hora, mesmo se um "apanhar" passou por cima do tombo (André 2026-11-22: "continuam em pé lá
		# por alguns segundos, isso confunde")
		var am := animacao("morrer")
		if an.has_animation(am) and an.current_animation != am and an.assigned_animation != am:
			an.play(am, 0.05, 1.3)
		return
	o.uma_vez = 0.0
	var nome := str(c.get("anim", "Idle"))
	# sentado na Mesa do Clã (jantar.gd): o servidor manda kk_sentado; aqui vai a parada e o jantar.gd põe o quadril no
	# banco (sentar.gd), como no carrinho. A animação sentada do KayKit deixava o corpo VRoid flutuando atrás do banco
	o.mesa_sent = nome == "kk_sentado" or nome == "kk_banco" # kk_banco: no banco da praça (shared/cidade.js sentarCidade)
	o.banco = nome == "kk_banco"
	if o.mesa_sent:
		nome = "Idle"
	# outro jogador parado com o cajado na mão: a mesma guarda de mago do herói (o servidor manda só "parada")
	if o.get("modo", "") == "Magia" and not o.get("sentado", false) and animacao(nome) == "parada" and an.has_animation("cajado_parada"):
		nome = "cajado_parada"
	# outro jogador no lago fundo: nada andando e boia parado, como o herói (o servidor manda andar/parada)
	if o.has("esq") and an.has_animation("nadar") and m.terreno != null:
		var p: Vector3 = o.no.position
		if m.terreno.agua_no_corpo(p.x, p.z, p.y) >= float(m.terreno.agua.peito) - 0.12:
			var anda: bool = animacao(nome) in ["andar", "trote", "corrida"]
			nome = "nadar" if anda else "boiar"
			# nado do ActorCore (anim_heroi.gd NADO_AC): crawl e boiar_ac quando o corpo tem
			if m.heroi_anim != null and m.heroi_anim.NADO_AC and an.has_animation("crawl") and an.has_animation("boiar_ac"):
				nome = "crawl" if anda else "boiar_ac"
			o.sobe_alvo = m.SOBE_NADANDO if anda else m.SOBE_BOIANDO
		else:
			o.sobe_alvo = 0.0
	tocar(an, nome, 1.2 if nome == "nadar" else (1.15 if nome == "crawl" else (m.ritmo(animacao(nome)) if o.has("esq") else 1.0))) # outros jogadores: passo no ritmo da corrida

# (FPS 08/12) monstro parado que chega só com o id passa por _inimigo_igual, que repete o que esta função faria com ele:
# mudou aqui, confira lá
func inimigo(c: Dictionary) -> void:
	var v := int(c.get("v", -1))
	if v < 0 or v >= m.inimigos.size():
		return
	var e: Dictionary = m.inimigos[v]
	if e.get("vaga_dungeon", false) and (e.get("vazio", false) or str(e.tipo) != str(c.get("tipo", e.tipo)) or int(e.get("nivel", 0)) != int(c.get("nivel", e.get("nivel", 0))) \
			or (c.has("bm") and str(e.get("bm_dg", "")) != str(c.bm))): # monstro da corrida da dungeon (o chefe troca o corpo)
		m.vestir_vaga(v, c)
	if e.get("vazio", false): # campo do mundo grande ainda sem modelo (main.gd criar_vaga): monta agora
		m.materializar(e)
		m.entrou_online(e)
	corpos[str(c.id)] = e.no
	_chefe_com_nome(e, c)
	e.alvo = Vector3(float(c.x), float(c.y), float(c.z))
	if not e.get("_mexe", false): # chegou foto: volta a ser mexido já neste quadro (_lista_mexem)
		e._mexe = true
		_mexem.append(e)
	e.ry = float(c.ry)
	if c.get("_mexeu", true): # área de interesse: monstro parado vem só com o id
		_amostra(e, e.alvo, e.ry, c.has("_mexeu"))
	if float(c.vida) < float(e.get("vida", c.vida)):
		e.combate = m.tempo + 5.0 # levou dano: nome aparece por 5 s
	e.vida = float(c.vida)
	if e.has("boss") and c.has("vidaMax"): # boss de mundo: a vida inteira vem do servidor (barra do topo, boss_mundo.gd)
		e.vida_max = float(c.vidaMax)
	e.vida_max_srv = float(c.get("vidaMax", e.get("vida_max_srv", 1.0)))
	if c.has("bf"): # atordoado, lento, Quebrado (buffs.gd: quadro do alvo)
		e.bf = c.bf
	_barra_prevista(e)
	if not e.has("seq"):
		e.seq = -1
		e.uma_vez = 0.0
	if c.morto and e.estado != "morto":
		e.estado = "morto"
		e.anim.play("morrer", 0.1)
		e.prep_fim = -1.0
		m.combate.morreu(e.no)
		if m.SOM_MORTE_MOB: # teste do André 2026-11-08 (main.gd)
			m.sons.tocar("morte", -2.0, 0.1, e.no.position)
		_barra_visivel(e, false)
	elif not c.morto and e.estado == "morto" and e.get("morte_prev_ate", 0.0) > m.tempo:
		return # morreu aqui pelo combate otimista: espera o servidor confirmar (se não confirmar a tempo, volta à vida)
	elif not c.morto and e.estado == "morto":
		e.estado = "vivo"
		e.no.position = e.alvo
		e.buf = []
		_barra_visivel(e, true)
		e.anim.play("espada_parada", 0.2)
		m.combate.voltou(e.no)
	# atordoado / congelado (vem do servidor): estrelas ou gelo, e o congelado para a animação
	var ef := str(c.get("ef", "")) if c.get("ef") != null else ""
	if ef != e.get("ef", ""):
		e.ef = ef
		e.anim.speed_scale = 0.0 if ef == "congelado" else 1.0
		if ef == "congelado" or ef == "atordoado":
			m.fx.status(e.no, "congela" if ef == "congelado" else "atordoa", 3.0)
		else:
			m.fx.status_fim(e.no)
	if ef == "congelado" or ef == "atordoado":
		return
	if not c.morto:
		animar(e, c)

# FPS (08/12, medido no jogo online lutando na clareira): a cada foto chegam ~43 monstros e ~90% vêm só com o "id"
# (parados, nada mudou no servidor: server/visao.js). Cada um passava inteiro por _juntar e inimigo(), ~20 µs no PC
# (~1 ms por foto no PC, uns 4 ms no celular). O caminho curto faz exatamente o que aquelas duas fariam com o mesmo
# "tudo" (que não mudou desde a última passada inteira: _juntar e a foto do meio apagam o _q quando algo muda): usa os
# números dele lidos uma vez só (_q, _ler_igual) e confere no monstro o estado de agora. Qualquer caso com efeito (morre, volta, congela, golpe novo, animação a trocar, missão, vaga vazia, chefe da
# história) devolve -2 antes de mexer em qualquer coisa, e o monstro passa pelo caminho inteiro como antes.
# Devolve a vaga (v) quando fez tudo.
func _inimigo_igual(c0: Dictionary, agora: Dictionary) -> int:
	var id := str(c0.get("id", ""))
	var tudo = _srv.get(id)
	if tudo == null:
		return -2
	var q = tudo.get("_q") # [v, alvo, ry, vida, tem vidaMax, vidaMax, morto, ef, acao, acaoSeq, animação, mesa, tem bf]
	if q == null:
		return -2
	if q is int: # primeira vez parado depois da passada inteira: lê agora (o "tudo" não mudou desde ela)
		q = _ler_igual(tudo)
		if q == null:
			tudo.erase("_q")
			return -2
		tudo["_q"] = q
	var v: int = q[0]
	if v >= m.inimigos.size():
		return -2
	var e: Dictionary = m.inimigos[v]
	if e.get("vaga_dungeon", false) or e.get("vazio", false) or str(e.get("hc", "")) != "" or not e.has("seq") \
			or not e.has("uma_vez") or e.has("coleta") or e.has("pesca") or e.has("modo") or e.has("esq"):
		return -2
	# até onde o inimigo() iria, com o estado de agora: 0 = até o fim do animar; 1 = para depois da barra
	var ate := 0
	if q[6]: # morto no servidor: já caído aqui (senão é a queda, caminho inteiro)
		if e.estado != "morto" or q[7] != e.get("ef", ""):
			return -2
		ate = 1
	elif e.estado == "morto": # caiu aqui pelo combate otimista: espera o servidor (passou do prazo: volta, caminho inteiro)
		if not (e.get("morte_prev_ate", 0.0) > m.tempo):
			return -2
		ate = 1
	else:
		if q[7] != e.get("ef", ""):
			return -2
		if q[7] == "congelado" or q[7] == "atordoado":
			ate = 1
		elif q[8] and q[9] != e.seq: # golpe novo (animar toca)
			return -2
		elif q[8] and e.uma_vez > 0.0: # golpe ainda tocando
			ate = 1
		else:
			var an = e.anim
			if not is_instance_valid(an) or (an.current_animation != q[10] and an.has_animation(q[10])): # tocar() trocaria a animação
				return -2
	# o que _juntar faria
	tudo["_mexeu"] = false
	agora[id] = true
	# o que inimigo() faria
	corpos[id] = e.no
	e.alvo = q[1]
	if not e.get("_mexe", false):
		e._mexe = true
		_mexem.append(e)
	e.ry = q[2]
	if q[3] < float(e.get("vida", q[3])):
		e.combate = m.tempo + 5.0
	e.vida = q[3]
	if e.has("boss") and q[4]:
		e.vida_max = q[5]
	e.vida_max_srv = q[5] if q[4] else float(e.get("vida_max_srv", 1.0))
	if q[12]:
		e.bf = tudo.bf
	_barra_prevista(e)
	if ate == 0: # o que animar() faria (sem trocar a animação)
		e.uma_vez = 0.0
		e.mesa_sent = q[11]
	return v

# os números do caminho curto, lidos do "tudo" do mesmo jeito que inimigo() e animar() leem (sem "tudo" completo ou com
# chefe da história: null, sem caminho curto)
func _ler_igual(tudo: Dictionary):
	var v = tudo.get("v")
	var hc = tudo.get("hc")
	if not ((v is int or v is float) and int(v) >= 0 and (hc == null or str(hc) == "") and tudo.get("morto") is bool \
			and _numero(tudo.get("x")) and _numero(tudo.get("y")) and _numero(tudo.get("z")) and _numero(tudo.get("ry")) \
			and _numero(tudo.get("vida")) and (not tudo.has("vidaMax") or _numero(tudo.vidaMax)) \
			and (not tudo.has("acaoSeq") or _numero(tudo.acaoSeq))):
		return null
	var ef := str(tudo.get("ef", "")) if tudo.get("ef") != null else ""
	var nome := str(tudo.get("anim", "Idle"))
	var mesa := nome == "kk_sentado" or nome == "kk_banco"
	if mesa:
		nome = "Idle"
	return [int(v), Vector3(float(tudo.x), float(tudo.y), float(tudo.z)), float(tudo.ry), float(tudo.vida), tudo.has("vidaMax"),
		float(tudo.get("vidaMax", 0.0)), tudo.morto, ef, tudo.get("acao") is Dictionary, int(tudo.get("acaoSeq", 0)), animacao(nome), mesa,
		tudo.has("bf")]

static func _numero(x) -> bool:
	return x is float or x is int

# ---------- combate otimista (André 2026-11-12) ----------
# O golpe e a skill que acertam aqui já mostram o número, baixam a barra e, se zerar, derrubam o monstro na hora.
# Cada golpe previsto fica em e.prev até o servidor mandar o "dano" dele (confirmar_golpe) ou passar PREVISTO_DUR s.
# A barra mostra a vida do servidor menos o que ainda não foi confirmado. O servidor continua decidindo tudo: golpe que
# ele não confirmou some da barra e monstro que não morreu lá volta.
const PREVISTO_DUR := 1.5
var prever_golpes := true
# quanto o servidor tirou de verdade em cada golpe/skill (sem crítico): a conta daqui não sabe a arma, os atributos e
# as skills do Quimera, então depois do primeiro acerto confirmado vale a média do servidor
var _media_golpe := {}
func previsto(e: Dictionary, n: float, crit: bool, chave := "golpe") -> void:
	_limpar_previstos(e)
	if not e.has("prev"):
		e.prev = []
	if _media_golpe.has(chave):
		n = max(1.0, round(float(_media_golpe[chave]) * randf_range(0.85, 1.15) * (2.0 if crit else 1.0)))
	e.prev.append([m.tempo, n, chave])
	e.combate = m.tempo + 5.0
	e.comigo = m.tempo # lutou comigo: segura a música de combate (main.luta_perto)
	m.fx.numero(e.no.position, n, Color(1, 0.72, 0.25) if crit else Color(1, 0.95, 0.6), crit)
	m.trabalho.combate(e.get("treino", false) == true)
	_barra_prevista(e)
	if float(e.get("vida", 1.0)) - _soma_prev(e) <= 0.0 and e.estado != "morto": # zerou: cai na hora
		e.estado = "morto"
		e.morte_prev_ate = m.tempo + PREVISTO_DUR + 0.5
		e.anim.play("morrer", 0.1)
		e.prep_fim = -1.0
		m.combate.morreu(e.no)
		if m.SOM_MORTE_MOB:
			m.sons.tocar("morte", -2.0, 0.1, e.no.position)
		_barra_visivel(e, false)

# o servidor mandou o "dano" de um golpe meu neste corpo: tira o mais antigo previsto. true = o número já tinha saído
func confirmar_golpe(no, n := -1.0, crit := false) -> bool:
	for e in m.inimigos:
		if e.no == no:
			_limpar_previstos(e)
			if e.get("prev", []).is_empty():
				return false
			var p: Array = e.prev.pop_front()
			if n > 0.0: # aprende quanto esse golpe tira de verdade
				var base: float = n / 2.0 if crit else n
				var k := str(p[2])
				_media_golpe[k] = base if not _media_golpe.has(k) else lerpf(float(_media_golpe[k]), base, 0.3)
			if e.prev.is_empty():
				e.morte_prev_ate = 0.0 if e.estado != "morto" else e.get("morte_prev_ate", 0.0)
			_barra_prevista(e)
			return true
	return false

# (FPS 08/12: sem "prev" não monta uma lista vazia a cada chamada)
func _soma_prev(e: Dictionary) -> float:
	var s := 0.0
	var l = e.get("prev")
	if l != null:
		for p in l:
			s += float(p[1])
	return s

func _limpar_previstos(e: Dictionary) -> void:
	var l = e.get("prev")
	if l == null:
		return
	while not l.is_empty() and m.tempo - float(l[0][0]) > PREVISTO_DUR:
		l.pop_front()

# FPS (08/12): a barra só é reescrita quando a largura muda (a mesma largura não muda nada na tela, e cada escrita
# avisa o nó de novo). A escala fica guardada como número de 32 bits: comparado assim, igual = a mesma barra de antes
func _barra_prevista(e: Dictionary) -> void:
	_limpar_previstos(e)
	if e.barra:
		var v: float = float(e.get("vida", 0.0)) - _soma_prev(e)
		var k: float = max(0.001, v / max(1.0, float(e.get("vida_max_srv", 1.0))))
		var b = e.barra
		var sc: Vector3 = b.scale
		if sc.x != Vector3(k, 0.0, 0.0).x:
			sc.x = k
			b.scale = sc

func _barra_visivel(e: Dictionary, v: bool) -> void:
	if e.barra:
		e.barra.visible = v
		e.barra.get_parent().get_child(e.barra.get_index() - 1).visible = v

func cor(n) -> Color:
	return Color.hex((int(n) << 8) | 0xff) if n != null else Color(1, 1, 1)

# FPS (grind com os 12 clãs, 2026-12-03): cada "dano" e "preparo" de qualquer luta a até 100 m (bots caçando em volta:
# dezenas por segundo) passava pela lista inteira de monstros (~400) atrás do corpo. Agora a entrada fica guardada pelo
# corpo; a guarda é esquecida a cada 2 s (corpo trocado ou monstro que saiu da lista acha de novo na volta seguinte).
var _ini_no := {}
var _ini_no_t := 0
func _inimigo_do_no(no):
	if not is_instance_valid(no):
		return null
	var agora := Time.get_ticks_msec()
	if agora - _ini_no_t > 2000:
		_ini_no_t = agora
		_ini_no.clear()
	var k: int = no.get_instance_id()
	var e = _ini_no.get(k)
	if e != null and e.no == no:
		return e
	for x in m.inimigos:
		if x.no == no:
			_ini_no[k] = x
			return x
	return null

func evento(ev: Dictionary) -> void:
	var t := str(ev.get("t", ""))
	var meu := str(ev.get("de", "")) == meu_id
	var fx = m.fx
	if t in ["bossSkill", "bossGolpe", "bosses", "furia", "efeito"]: # bosses de mundo (boss_mundo.gd)
		m.boss_mundo.evento(ev, corpos, meu_id)
		return
	match t:
		"prog": # nível, XP, atributos e skills da conta (o menu do personagem mostra)
			m.P.do_servidor(ev)
			if not _modo_ok: # entrou agora: pega a arma em que saiu (mago volta mago)
				_modo_ok = true
				var pr = ev.get("prog", {})
				var mq := str(pr.get("modo", "Espada")) if pr is Dictionary else "Espada"
				if mq != m.h.modo and mq in ["Espada", "Magia"]:
					m.armar(mq)
					m.mostrar_build()
			# clã (André 2026-11-22): conta sem clã abre a aba Clã uma vez para escolher o nome (depois do criador)
			if not _cla_pedido and int(m.P.cla.get("sem", 0)) == 1 and m.menu and not (m.criador and m.criador.aberto()):
				_cla_pedido = true
				m.menu.abrir("cla")
			if _cobrindo and not _corpos_pedidos and m.P.cla.get("m") is Array and not m.P.cla.m.is_empty():
				_corpos_pedidos = true
				m.rede("cla", {"acao": "corpos"}) # a resposta (claCorpos) é montada atrás da capa (menu.gd preparar_corpo)
			if m.troca:
				m.troca.progresso_mudou() # a mochila da janela de troca mostra o que sobrou
			if m.leilao:
				m.leilao.progresso_mudou() # o ouro e a mochila da janela do leilão
			if m.construcao:
				m.construcao.progresso_mudou() # custos e sementes da barra do modo construção
			if m.transporte:
				m.transporte.prog_chegou() # combustível do carrinho de verdade
			return
		# Vila dos Lotes (construcao.gd): todos os lotes ao entrar, um lote que mudou, o lote que comprei
		"amiga": # sou o dono da Cecília: tocar nela abre a conversa (conversa.gd)
			var aid := str(ev.get("id", ""))
			if amiga_id == "":
				amiga_id = aid
			if aid != "" and not aid in amiga_ids:
				amiga_ids.append(aid)
			amiga_papeis[aid] = str(ev.get("papel", "a guerreira"))
			if ev.get("segue", false):
				amiga_segue[aid] = true
			if ev.get("semTime", false):
				amiga_sem_time[aid] = true
			else: # o evento vem sempre completo: quem deixou de ser líder volta a ter o convite
				amiga_sem_time.erase(aid)
			return
		"seguir": # botão Seguir (seguir.gd, André 2026-11-17): ela topou, o herói vai atrás dela
			if m.seguir:
				m.seguir.comecar(str(ev.get("npc", "")), str(ev.get("nome", "")))
			return
		"lotes":
			if m.construcao:
				var t0 := Time.get_ticks_usec()
				m.construcao.do_servidor_lotes(ev)
				if m.lentidao:
					m.lentidao.ev("lotes", t0)
			return
		"lote":
			if m.construcao:
				var t0 := Time.get_ticks_usec()
				m.construcao.do_servidor_lote(ev)
				if m.lentidao: # terreno de alguém mudou e foi refeito aqui: vai para o registro das travadas
					m.lentidao.ev("lote", t0)
			return
		"baseVer": # a prévia de escolher o lugar da base: pode ou não aqui (shared/base.js verLugarBase)
			if m.base_cla:
				m.base_cla.ver_resposta(ev)
			if m.minimapa:
				m.minimapa.base_resposta(ev)
		"bases": # bases dos clãs (shared/base.js): todas, já desenhadas
			if m.base_cla:
				m.base_cla.do_servidor(ev)
			return
		"meuLote":
			if m.construcao:
				m.construcao.meu_lote(str(ev.lote))
			return
		"construiu":
			if m.construcao:
				m.construcao.construiu(ev)
			return
		"radar": # Radar de pesca: os spots aparecem no mapa e no minimapa por um tempo
			if m.pesca:
				m.pesca.radar(ev)
			return
		"veiculo": # FASE 1 (transporte.gd): subiu, desceu, quebrou, apanhou dentro do carrinho
			if m.transporte:
				m.transporte.evento(ev)
		"pesca": # pescaria (pesca.gd): lançou, boia na água, "!", briga, pegou, fim
			if m.pesca:
				m.pesca.evento(ev)
			return
		"pescaVer": # outro jogador ou bot pescando (André 2026-11-21): vara, linha e boia para quem vê
			if str(ev.get("id", "")) != meu_id and outros.has(str(ev.id)):
				_pesca_outro(outros[str(ev.id)], ev)
			return
		"regador": # encheu o regador (botão Encher ou mergulho)
			if m.construcao:
				m.construcao.encheu(ev)
			return
		"colheu":
			if m.construcao:
				m.construcao.colheu(ev)
			return
		"fabricando": # barrinha de criar: começou uma ou acabou a fila (construcao.gd)
			if m.construcao:
				m.construcao.fabricando(ev)
			return
		"fabricou": # criou peça da casa ou ferramenta da fazenda (construcao.gd)
			if m.construcao:
				m.construcao.fabricou(ev)
			return
		"destruiu", "evoluiu": # catalisador (André 2026-11-07): destruiu uma peça (o que ganhou) ou evoluiu (construcao.gd)
			if m.construcao:
				m.construcao.call(ev.t, ev)
			return
		"bau": # o baú do meu terreno (construcao.gd)
			if m.construcao:
				m.construcao.do_bau(ev)
			return
		"dormiu": # dormiu na cama (shared/simulacao.js dormir): a tela escurece, a hora pula para 6h30 e clareia
			if m.dia:
				m.dia.dormiu(ev)
			return
		"matcla": # o que o Baú do Clã tem ao alcance da mesa (shared/simulacao.js enviarMatCla): soma na conta de "tenho"
			m.P.mat_cla = ev.get("mc", {})
			if m.menu and m.menu.has_method("recontar_mat"):
				m.menu.recontar_mat()
			return
		"forno": # a fornalha do meu terreno (construcao.gd)
			m.P.mat_cla = ev.get("mc", {}) # o servidor só manda mc quando a fornalha é mesa do clã
			if m.construcao:
				m.construcao.do_forno(ev)
			return
		"totem": # totem de teleporte descoberto ou marcado para renascer (o aviso vem junto): o totem acende
			if m.totem:
				m.totem.brilhar(str(ev.get("id", "")), ev.get("novo", false) == true)
			return
		"vila": # Voltar para a vila (casinha do menu do topo): começou, desistiu ou chegou na praça
			var id := str(ev.id)
			var fase := str(ev.get("fase", ""))
			if id == meu_id:
				if fase == "cancela":
					m.volta.cancelar("", true) # o aviso do porquê vem do servidor
				elif fase == "comeca" and ev.has("x") and ev.has("z"):
					# o servidor diz para onde leva (André 2026-12-21: carregar a área antes do teleporte, destino_previo.gd)
					var pd := Vector3(float(ev.x), 0.0, float(ev.z))
					if int(ev.get("missao", 0)) == 1: # missão de clã aliado: a contagem começa aqui (shared/reputacao.js)
						m.volta.pedir_missao(float(ev.get("dur", 8.0)), pd, str(ev.get("nome", "")))
					else:
						m.volta.destino_do_servidor(pd)
				elif fase == "chegou":
					m.volta.chegar(Vector3(float(ev.x), float(ev.y), float(ev.z)), str(ev.get("totem", "")), ev.get("guilda", false) == true, int(ev.get("poco", 0)) == 1) # totem: chegou num totem de teleporte; poco: o poço da dungeon (shared/corrida.js)
				return # "comeca" da casinha, do totem e da Guilda: aqui no celular já começou na hora do toque
			var no = corpos.get(id)
			if no == null:
				return
			if fase == "comeca":
				fx.volta_vila(no, float(ev.get("dur", 8.0)))
			elif fase == "cancela":
				fx.volta_vila_fim(no, false)
			elif fase == "chegou":
				var x0 := float(ev.x0)
				var z0 := float(ev.z0)
				var para := Vector3(float(ev.x), float(ev.y), float(ev.z))
				if outros.has(id): # aparece direto na praça (sem deslizar o mapa todo)
					outros[id].alvo = para
					outros[id].buf = []
					no.position = para
				fx.volta_vila_fim(no, true, Vector3(x0, m.chao_em(x0, z0), z0))
			return
		"nivel":
			var no = corpos.get(str(ev.id))
			if no:
				fx.subir_nivel(no)
			return
		"escudo":
			var no = corpos.get(str(ev.id))
			if no:
				if float(ev.n) > 0.0:
					if not meu:
						fx.escudo(no, float(ev.dur))
				else:
					fx.escudo_fim(no)
			return
		"dano":
			if str(ev.get("alvo", "")).begins_with("veic:"): # golpe no carrinho ou mercante mirado (transporte.gd dano)
				if m.transporte:
					m.transporte.dano(ev, meu)
				return
			var quem = corpos.get(str(ev.get("de", ""))) # monstro que bateu: em combate por 5 s
			var eq = _inimigo_do_no(quem) if quem else null
			if eq != null:
				eq.combate = m.tempo + 5.0
				if str(ev.alvo) == meu_id:
					eq.comigo = m.tempo # me bateu: segura a música de combate (main.luta_perto)
			var no = corpos.get(str(ev.alvo))
			if str(ev.alvo) == meu_id and outros.has(str(ev.get("de", ""))) and float(ev.get("n", 0)) > 0.0:
				bateram[str(ev.de)] = m.tempo # jogador ou bot que me bateu: camada 1 do botão Trocar alvo (main.gd trocar_alvo)
			if no:
				var eu: bool = str(ev.alvo) == meu_id
				if eu or meu:
					var alvo = null if eu else _inimigo_do_no(no)
					m.trabalho.combate(alvo != null and alvo.get("treino", false) == true)
				if meu and not eu: # bati nele (boss também, que não passa pelo previsto): segura a música (main.luta_perto)
					var ea = _inimigo_do_no(no)
					if ea != null:
						ea.comigo = m.tempo
				var crit: bool = ev.get("crit", false) == true
				if ev.has("dot"): # sangramento, veneno ou queimadura de skill de boss: só o número, na cor do efeito
					fx.numero(no.position, ev.n, m.boss_mundo.cor_dot(str(ev.dot)), false)
					return
				if meu and not eu and confirmar_golpe(no, float(ev.n), crit): # combate otimista: o número já saiu na hora do golpe
					return
				# FPS (grind com os 12 clãs, 2026-12-03): número da luta de outros (bot x monstro) fora da tela ou além de onde
				# o corpo é desenhado (LONGE_INIMIGO) não nasce: ninguém veria, e cada um é um Label3D na fila dos números
				var ver_n: bool = eu or meu or not (m.fora_da_tela(no.position + Vector3(0, 1, 0)) \
						or no.position.distance_squared_to(m.heroi.position) > m.LONGE_INIMIGO * m.LONGE_INIMIGO)
				if ver_n:
					fx.numero(no.position, ev.n, Color(1, 0.45, 0.4) if eu else Color(1, 0.72, 0.25) if crit else Color(1, 0.95, 0.6), crit)
				if eu:
					m.apanhou()
				if eu and m.acao.is_empty() and m.mov.esc == null:
					m.heroi_anim.play("apanhar", 0.05, 1.4)
				if not eu and float(ev.n) > 0.0 and not m.combate.reagiu_agora(no): # golpe de outro jogador (o meu já reagiu na hora)
					var quem_bateu = corpos.get(str(ev.get("de", "")))
					m.combate.reacao(no, quem_bateu.position if quem_bateu else m.heroi.position, false, meu)
				if meu and not eu and float(ev.n) > 0.0:
					m.piscar(no)
					# o golpe de espada já deu o tranco na hora; skills e tiros dão aqui, quando o servidor confirma
					if m.tempo - m._impacto_t > 0.2 and m.tempo - m._faisca_t > 0.8: # Faísca: o acerto já soou na hora
						m.impacto_golpe(no.position, true, crit, false)
			return
		"cura":
			if str(ev.alvo) != meu_id and corpos.has(str(ev.alvo)):
				fx.cura(corpos[str(ev.alvo)])
				fx.numero(corpos[str(ev.alvo)].position, ev.n, Color("7dffa0"))
			return
		"nevoa_some": # monstro que some na névoa (emboscada das Missões de Reputação, dungeon que acabou): névoa no lugar e o corpo some na hora
			var p := Vector3(float(ev.get("x", 0)), float(ev.get("y", 0)), float(ev.get("z", 0)))
			if m.fx:
				m.fx.fumaca_chao(p.x, p.z, 1.6, 26, "b8bccc", 1.4)
			for e in m.inimigos:
				if str(e.get("hc", "")) != "" and e.no.visible and e.no.position.distance_to(p) < 3.0:
					e.no.visible = false
			if m.sons:
				m.sons.tocar("pano", -4.0)
			return
		"aviso":
			m.hud.aviso(str(ev.texto))
			if m.criador and m.criador.aberto():
				m.criador.aviso_servidor(str(ev.texto))
			return
		"keinIa": # só a conta do André: IA do Keingeam ligada ou não e quantas respostas faltam no dia (Configurações)
			m.P.kein_ia = ev
			if m.menu_topo:
				m.menu_topo.ia_mudou()
			return
		"nomeUsado": # criador: o nome já é de outra conta; a próxima foto (ainda criando) abre o criador de novo
			_nome_recusado = str(ev.get("nome", ""))
			_erro_nome = str(ev.get("texto", ""))
			_pronto = false
			return
		"nome": # troquei o nome pagando (botão no Aparência)
			m.hud.nome = str(ev.get("nome", m.hud.nome))
			if m.criador and m.criador.aberto():
				m.criador.nome_trocado(m.hud.nome)
			return
		"tomo": # aprendeu com o Tomo (André 2026-11-07): faixa de "Parabéns!" por cima da janela
			if m.menu:
				m.menu.aprendeu(str(ev.h), int(ev.nv))
			return
		"compra": # comprou na loja (André 2026-11-07): som de moedas e o "+n Item" subindo (menu.gd comprou)
			if m.menu: # o servidor só manda para quem comprou
				m.menu.comprou(ev)
			return
		"reforco": # reforço de equipamento: o servidor sorteou (reforco.gd mostra na janelinha)
			if m.reforco:
				m.reforco.do_servidor(ev)
			return
		"clasVer": # "Ver clãs": os clãs bot e os membros (só a conta do André, menu.gd clas_ver)
			if m.menu:
				m.menu.clas_ver(ev)
			return
		"claFicha": # o menu inteiro do recruta, só olhando (menu.gd ver_recruta, André 2026-11-24)
			if m.menu:
				m.menu.ver_recruta(ev)
			return
		"claCorpos":
			if m.menu:
				m.menu.corpos_do_servidor(ev)
			return
		"aliados": # aba Aliados da janela do Clã (menu.gd montar_aliados, shared/reputacao.js)
			if m.menu:
				m.menu.aliados_do_servidor(ev)
			return
		"claCandidatos": # os 3 candidatos do Recrutador, com ficha (troca.gd, André 2026-11-23)
			if m.troca:
				m.troca.mostrar_candidatos(ev)
			return
		"equipVer": # o equipamento de outro jogador ou da Cecília (troca.gd, André 2026-11-10)
			if m.troca:
				m.troca.mostrar_equip(ev)
			return
		"troca": # troca entre jogadores (troca.gd): pedido que chegou, como está a mesa, fim
			if m.troca:
				m.troca.do_servidor(ev)
			return
		"duelo": # duelo (duelo.gd, André 2026-11-17): pedido, início com o círculo, luta, fim
			if m.duelo:
				m.duelo.do_servidor(ev)
			return
		"pvp": # Arena PvP 3x3 (arena_pvp.gd, André 2026-11-21): fila, início, abates, pulos, fim e a loja
			if m.arena_pvp:
				m.arena_pvp.do_servidor(ev)
			return
		"reinicio": # o servidor vai reiniciar (merge ou reinício programado): faixa no alto e contagem (reinicio.gd)
			if m.reinicio:
				m.reinicio.do_servidor(int(ev.get("s", 0)))
			return
		"anuncio": # boss de mundo apareceu, caiu ou soltou Mítico: faixa na tela que some (festa.gd), fora do chat
			if m.hud.festa:
				m.hud.festa.anuncio(str(ev.get("cab", "")), str(ev.get("titulo", "")), str(ev.get("cor", "boss")))
			else:
				m.hud.aviso(str(ev.get("titulo", "")))
			return
		"chat", "chatHist": # chat geral e de amigos (chat.gd)
			if m.chat:
				m.chat.do_servidor(ev)
			return
		"amigos", "amigo", "time", "amigoBusca": # lista de amigos, pedido de amizade, time e busca pelo nome (amigos.gd)
			if m.amigos:
				m.amigos.do_servidor(ev)
			return
		# profissões (Parte 3): batida de coleta, o que saiu, fim da coleta e peça criada
		"coleta":
			if str(ev.id) == meu_id:
				m.trabalho.comecou(str(ev.no), float(ev.dur), str(ev.get("prof", "min")))
			else: # outro jogador ou bot minerando / cortando lenha: os outros veem o golpe (André 2026-11-21)
				_coleta_outro(str(ev.id), str(ev.no), float(ev.dur), str(ev.get("prof", "min")))
			return
		"coletou":
			m.trabalho.coletou(ev)
			return
		"diaria_ir": # o "Ir" de uma diária (menu.gd, aba Diárias): para onde o servidor mandou
			if m.menu:
				m.menu.ir_diaria(ev)
			return
		"plantou": # plantei uma árvore (plantio.gd): terra mexida
			if m.plantio:
				m.plantio.plantou(ev)
			return
		"coletaFim":
			if str(ev.id) == meu_id:
				m.trabalho.parar(false)
			elif outros.has(str(ev.id)):
				_coleta_fim(outros[str(ev.id)])
			return
		"criou":
			m.trabalho.criou(ev)
			return
		"profNivel":
			m.sons.tocar("nivel", -6.0)
			return
		"renasce": # caí: onde vou levantar (shared/simulacao.js morrer); o lugar monta durante a tela de morte (André 2026-12-22)
			_renasce = Vector3(float(ev.get("x", 0.0)), 0.0, float(ev.get("z", 0.0)))
			DestinoPrevio.marcar(_renasce)
			return
		"caverna": # o selo da Caverna da Montanha abriu (usei o passe) ou fechou (saí, morri)
			if str(ev.get("id", "")) == meu_id:
				m.mov.selo_aberto = ev.get("aberta", false) == true
				m.dg_venceu = false # entrou de novo ou saiu: o Sair da dungeon some até o próximo chefe cair
				if m.dungeon_fim:
					m.dungeon_fim.saida(0.0) # e a contagem de saída também
					if not m.mov.selo_aberto:
						m.dungeon_fim.conta({}) # saiu: o contador de monstros some
				if m.mov.selo_aberto:
					m.sons.tocar("magia", -6.0)
			return
		"leilao": # Casa do Comércio (leilao_ui.gd): a busca, os meus anúncios e o que está guardado com o Otávio
			if m.leilao:
				m.leilao.do_servidor(ev)
			return
		"comando": # comando rápido do time (André 2026-11-19): alguém do time mandou "Espera aqui", "Me segue"...
			m.hud.comando(str(ev.get("nome", "")), str(ev.get("texto", "")))
			m.sons.tocar("q_anel_1", -12.0)
		"jantar", "jantarInfo", "jantarSentar": # jantar do clã (jantar.gd, shared/jantar.js): a comida na mesa, a janela e o herói sentado
			if m.jantar != null:
				m.jantar.do_servidor(ev)
			return
		"balao": # chat Local (André 2026-11-18): a frase em cima da cabeça de quem falou, por uns segundos
			_balao(str(ev.get("id", "")), str(ev.get("texto", "")), int(ev.get("npc", 0)) == 1, str(ev.get("lingua", "")) != "")
			return
		"fala":
			var fala_txt := Idioma.frase(str(ev.texto)) # inglês: a fala do NPC chega em português (a da IA já vem no idioma)
			if not (m.conversa and m.conversa.fala(str(ev.get("npc", "")), fala_txt, ev)) and fala_txt != "": # janela do NPC aberta: a fala aparece nela
				m.hud.aviso(fala_txt)
			if str(ev.get("abrir", "")) == "resetar":
				m.menu.perguntar_reset(int(ev.get("custo", 0)))
			return
		"veio": # alguém bateu num veio de zona de mineração ou numa árvore: a pedra some e a árvore cai para todo mundo quando esgota
			m.trabalho.veio_comum(str(ev.no), int(ev.cargas), float(ev.volta), ev.get("dir"))
			return
		"dg_ranking": # fim da corrida da dungeon: a janela grande do DPS (dungeon_fim.gd)
			m.dg_venceu = true # o chefe caiu: agora aparece o Sair da dungeon (main.gd)
			if m.dungeon_fim:
				m.dungeon_fim.ranking(ev)
			return
		"dg_bau_pronto": # venceu o chefe: o baú da sala dele espera o toque em Abrir (main.gd dg_bau)
			m.dg_bau = ev
			m.dg_venceu = true
			return
		"dg_conta": # contador de monstros da corrida: o chefe só nasce com min mortos (shared/corrida.js contaCorrida)
			if m.dungeon_fim:
				m.dungeon_fim.conta(ev)
			return
		"dg_sair": # abri o baú do chefe: em s segundos o selo me leva para fora (contagem na tela; shared/corrida.js abrirBauDungeon)
			if m.dungeon_fim:
				m.dungeon_fim.saida(float(ev.get("s", 20)))
			return
		"dg_bau": # o baú do chefe da dungeon: só os ícones (já está tudo na mochila)
			m.dg_bau = {}
			if m.dungeon_fim:
				m.dungeon_fim.bau(ev)
			if m.chat and m.drops_painel:
				var its := []
				for it in ev.get("itens", []):
					its.append({"k": it.k, "n": it.n, "r": it.get("r", -1), "nome": str(m.P.dados.itens.get(str(it.k), {}).get("nome", it.k))})
				m.chat.registrar_sistema(m.drops_painel.resumo(int(ev.get("ouro", 0)), its)) # aba Sistema: o histórico de sempre
			return
		"drop": # ouro e itens do monstro que eu ajudei a derrubar (já estão na mochila)
			var x := float(ev.x)
			var z := float(ev.z)
			m.mostrar_drop(Vector3(x, m.chao_em(x, z), z), int(ev.get("ouro", 0)), ev.get("itens", []), ev.get("boss", 0) != 0)
			return
		"corrigir": # o servidor não aceitou a posição: volta para onde ele sabe
			if ev.has("c"): # numerado: correção velha (chegou depois de uma mais nova) não puxa de novo
				if int(ev.c) <= corr_seq:
					return
				corr_seq = int(ev.c)
			var antes: Vector3 = m.heroi.position - m.desliza
			# com a altura que ele mandou: sem ela, dentro da caverna o chão virava o topo da montanha por cima do túnel
			m.mov.por_em(Vector3(float(ev.x), float(ev.y), float(ev.z)), true)
			m.mov.ry = float(ev.ry)
			var novo: Vector3 = m.mov.posicao()
			var dif: Vector3 = antes - novo
			if m.lentidao:
				m.lentidao.corrigiu(dif.length())
			# correção pequena: o corpo desliza até o lugar certo (a câmera vai junto); grande: pula como antes
			m.desliza = dif if Vector2(dif.x, dif.z).length() < DESLIZA_MAX and absf(dif.y) < 1.0 else Vector3.ZERO
			m.heroi.position = novo + m.desliza
			return
	if meu: # o que eu fiz já apareceu na hora, aqui no celular
		return
	# magia dos outros longe (André 2026-11-11: os NPCs caçando juntos travavam o spot): a mais de FX_LONGE m nem desenha
	if t in ["proj", "raio", "explosao", "chuva", "meteoro", "cadeia"] and ev.has("x") and ev.has("z") and m.heroi != null:
		var cv: Vector3 = m.centro_visao() # vendo o recruta: a magia perto dele aparece
		if Vector2(float(ev.x) - cv.x, float(ev.z) - cv.z).length() > FX_LONGE:
			return
	match t:
		"proj":
			var info := {"outro": true, "vel": float(ev.vel), "cor": cor(ev.get("cor")), "tam": float(ev.get("tam", 0.24)), "estilo": str(ev.get("estilo", "arcano"))}
			if ev.get("explosao"):
				info.explosao = float(ev.explosao)
			fx.projetil(Vector3(float(ev.x), float(ev.y), float(ev.z)), Vector3(float(ev.dx), float(ev.dy), float(ev.dz)).normalized(), info, 0, 22.0)
		"raio":
			fx.raio(float(ev.x), float(ev.z), m.chao_em(float(ev.x), float(ev.z)))
		"explosao":
			var x := float(ev.x)
			var z := float(ev.z)
			var k := str(ev.get("fx", "explosao"))
			fx.explosao_hab(m.P.FX.get(k, k), x, z, float(ev.r), m.chao_em(x, z), float(ev.get("ry", -999.0))) # ry: Corte Duplo e Esmagador
		"chuva":
			fx.chuva(float(ev.x), float(ev.z), float(ev.r), int(ev.ondas), func(_p): pass)
		"meteoro":
			var x := float(ev.x)
			var z := float(ev.z)
			fx.meteoro(x, z, float(ev.r), float(ev.queda), m.chao_em(x, z), func(_p): pass, false)
		"cadeia":
			var x := float(ev.x)
			var z := float(ev.z)
			fx.cadeia(Vector3(float(ev.x0), float(ev.y0), float(ev.z0)), Vector3(x, m.chao_em(x, z) + 1.0, z))
		"teleporte":
			var x0 := float(ev.x0)
			var z0 := float(ev.z0)
			var x := float(ev.x)
			var z := float(ev.z)
			fx.teleporte(Vector3(x0, m.chao_em(x0, z0), z0), Vector3(x, m.chao_em(x, z), z))
			var no = corpos.get(str(ev.id))
			if no and no != m.heroi and outros.has(str(ev.id)): # aparece direto lá (sem deslizar)
				outros[str(ev.id)].alvo = Vector3(x, m.chao_em(x, z), z)
				outros[str(ev.id)].buf = []
				no.position = outros[str(ev.id)].alvo
		"preparo": # o monstro vai bater: brilho vermelho crescendo
			var no = corpos.get(str(ev.id))
			if no:
				m.combate.preparo(no, float(ev.dur))
				var ep = _inimigo_do_no(no) # vai bater: ainda está na luta (a música de combate não corta, main.luta_perto)
				if ep != null:
					ep.luta = m.tempo + 5.0
			return
		"firme": # o monstro aguentou muitos golpes: fica firme e revida
			var no = corpos.get(str(ev.id))
			if no:
				m.combate.firme(no, float(ev.dur))
			return
		"esquiva": # rolou ou deu dash na hora do golpe: o próximo golpe vale mais
			if str(ev.id) == meu_id:
				m.combate.esquiva(m.heroi)
			return
		"impacto":
			var x := float(ev.x)
			var z := float(ev.z)
			var k := str(ev.get("fx", "investida"))
			fx.impacto(x, z, float(ev.ry), m.P.FX.get(k, k), m.chao_em(x, z))
		"vortice":
			var x := float(ev.x)
			var z := float(ev.z)
			fx.vortice(x, z, float(ev.r), m.chao_em(x, z))
		"anel":
			var x := float(ev.x)
			var z := float(ev.z)
			fx.anel(x, z, float(ev.r), cor(ev.get("cor")), float(ev.get("dur", 0.8)), m.chao_em(x, z))
		"conjura":
			var no = corpos.get(str(ev.id))
			if no and no != m.heroi:
				fx.conjura(no, m.P.FX.get(str(ev.hab), str(ev.hab)), float(ev.dur), func(): return [no.position + Vector3(0, 1.2, 0)])
		"dash":
			var no = corpos.get(str(ev.id))
			if no and no != m.heroi:
				fx.dash(no, float(ev.get("dur", 0.28)), ev.get("forte", 0) == 1)

# ---------- interpolação de quem vem do servidor ----------
const ATRASO := 0.1 # s atrás do servidor: sempre tem duas fotos para andar entre elas
const SEGUE_MAX := 0.3 # s que um corpo segue andando sozinho quando a próxima foto atrasa (_interpolar)

func _agora() -> float:
	return Time.get_ticks_usec() / 1000000.0

# Atraso que se ajusta à internet (2026-11-03): no 4G as fotos às vezes chegam com 100-300 ms de folga e depois várias
# juntas; com atraso fixo de 0,1 s faltava foto, o monstro parava e depois dava um salto. Mede a folga entre as fotos
# (sobe na hora, desce devagar) e anda até 0,25 s atrás do servidor só quando a internet está assim. No Wi-Fi bom fica 0,1 s.
const ATRASO_MAX := 0.25
var _atraso := ATRASO
var _folga := 0.0
var _ult_chegada := -1.0
func _medir_chegada() -> void:
	var agora := _agora()
	if _ult_chegada > 0.0:
		var desvio: float = absf((agora - _ult_chegada) - 0.05)
		_folga = maxf(desvio, _folga * 0.985)
		_atraso = clampf(ATRASO + _folga * 1.2, ATRASO, ATRASO_MAX)
	_ult_chegada = agora

# André 2026-11-12 ("os mobs começam a pipocar"): cada amostra leva a hora do SERVIDOR (foto.tempo) passada para o relógio
# daqui pelo menor atraso já visto. Antes valia a hora em que a foto chegou: fotos que chegavam juntas ficavam com a mesma
# hora e o monstro andava aos saltos; e a velocidade para seguir andando entre fotos (_interpolar) saía errada.
var _ts_foto := -1.0
var _desvio_srv := INF # relógio daqui menos o do servidor, no melhor caso (a foto que chegou mais rápido)
func _marcar_tempo(f: Dictionary) -> void:
	var ag := _agora()
	if not f.has("tempo"):
		_ts_foto = ag
		return
	var d: float = ag - float(f.tempo)
	if d < _desvio_srv or absf(d - _desvio_srv) > 30.0: # mais rápido que o melhor caso (ou servidor reiniciou): vale este
		_desvio_srv = d
	else: # sobe devagar (o relógio do celular e o do servidor andam um pouco diferente)
		_desvio_srv += (d - _desvio_srv) * 0.002
	_ts_foto = float(f.tempo) + _desvio_srv

func _amostra(o: Dictionary, p: Vector3, ry: float, aoi := false) -> void:
	if not o.has("buf"):
		o.buf = []
	var ag := _ts_foto if _ts_foto > 0.0 else _agora()
	# área de interesse: parado não manda posição; quando volta a andar, segura onde estava até um instante antes
	# (senão ele pularia direto para o meio do caminho)
	if aoi and not o.buf.is_empty() and ag - o.buf[o.buf.size() - 1][0] > 0.15:
		var u: Array = o.buf[o.buf.size() - 1]
		o.buf.append([ag - 0.05, u[1], u[2]])
	o.buf.append([ag, p, ry])
	while o.buf.size() > 8:
		o.buf.pop_front()

# FPS (09/12, perfil do combate online: roda para cada monstro e jogador em cada quadro): o relógio é lido como em
# _agora(), sem chamar a função; o tamanho da lista e a hora da última foto são lidos uma vez, e o giro do corpo também;
# a lista vazia de quem ainda não tem foto não é criada de novo a cada chamada. As mesmas contas, na mesma ordem
const _SEM_FOTO := [] # buf de quem ainda não tem foto (aqui só é lido)
func _interpolar(o: Dictionary, no: Node3D, dt: float) -> void:
	var buf: Array = o.get("buf", _SEM_FOTO)
	var t := Time.get_ticks_usec() / 1000000.0 - _atraso # _agora() - _atraso
	var n := buf.size()
	var tu: float = buf[n - 1][0] if n >= 2 else 0.0 # hora da última foto (só conta com duas ou mais)
	if n >= 2 and t >= tu and t - tu < SEGUE_MAX:
		# a próxima foto atrasou um pouco: segue andando na mesma velocidade por até SEGUE_MAX s (antes parava e depois
		# pulava; André 2026-11-12 "os mobs começam a pipocar")
		var a0: Array = buf[n - 2]
		var b0: Array = buf[n - 1]
		var dtb: float = b0[0] - a0[0]
		if dtb > 0.02 and dtb < 0.5:
			var vel: Vector3 = ((b0[1] as Vector3) - (a0[1] as Vector3)) / dtb
			if vel.length() < 15.0:
				var pe: Vector3 = (b0[1] as Vector3) + vel * (t - b0[0])
				_pos_giro(no, no.position.lerp(pe, min(1.0, dt * 20.0)), lerp_angle(no.rotation.y, b0[2], min(1.0, dt * 15.0)))
				return
	if n < 2 or t >= tu or t < buf[0][0]:
		# sem duas fotos em volta (começo, ou o servidor atrasou): desliza até a última
		var k: float = min(1.0, dt * 10.0)
		var ry_no: float = no.rotation.y
		_pos_giro(no, no.position.lerp(o.alvo, k), lerp_angle(ry_no, o.get("ry", ry_no), k))
		return
	var i := n - 2
	while i > 0 and buf[i][0] > t:
		i -= 1
	var a: Array = buf[i]
	var b: Array = buf[i + 1]
	var u: float = clamp((t - a[0]) / max(0.001, b[0] - a[0]), 0.0, 1.0)
	var p: Vector3 = (a[1] as Vector3).lerp(b[1], u)
	var np: Vector3 = p if p.distance_to(no.position) > 6.0 else no.position.lerp(p, min(1.0, dt * 25.0)) # longe: teleporte ou renascer, vai direto
	_pos_giro(no, np, lerp_angle(no.rotation.y, lerp_angle(a[2], b[2], u), min(1.0, dt * 15.0)))

# FPS (08/12, medido sem tela e sem o sono que o Godot põe em cada quadro: recolocar 27 corpos parados com o mesmo
# valor custava ~180 µs por quadro no PC, porque o aviso de "mexeu" desce por todas as malhas do corpo): só mexe no nó
# quando a posição ou o giro mudam de verdade. Parado (o caso comum na clareira) não avisa nada. O ângulo fica
# guardado no nó como número de 32 bits: comparado assim, igual = o mesmo giro de antes
func _pos_giro(no: Node3D, p: Vector3, ry: float) -> void:
	if no.position != p:
		no.position = p
	var r: Vector3 = no.rotation
	if r.y != Vector3(0.0, ry, 0.0).y:
		r.y = ry
		no.rotation = r

# ---------- muitos personagens na tela (André 2026-11-11: os 20 aventureiros travavam a vila) ----------
# Cada corpo VRoid perto custava sombra, contorno, cabelo com mola e animação cheia, e era montado do zero toda vez que
# entrava na visão. Agora: só os DETALHE_MAX mais perto (até DETALHE_PERTO m) ficam com tudo; os outros ficam sem
# sombra, sem contorno e sem mola (como os NPCs da vila de longe), e a animação deles anda a cada 2 quadros (até
# ANIM_LONGE m) ou 3 quadros (mais longe). O corpo do NPC que sai da visão fica guardado para voltar sem tranco.
# André 2026-11-11 ("reduzir qualidade dos npcs e personagens", liso em celular mediano): 2 com tudo (até 10 m),
# corpos somem a 45 m (era 75) e no máximo 10 na tela (era 24); LOD mais forte em quem não está entre os mais perto.
const DETALHE_MAX := 2
const SOME_LONGE := 45.0 # m: mais longe que isso o corpo de outro jogador ou NPC some (fica o ponto no minimapa)
const VISIVEIS_MAX := 10 # no máximo 10 corpos de outros na tela (os mais perto)
const FX_LONGE := 45.0 # m: magia dos outros mais longe que isso não é desenhada (o servidor já corta a 100 m)
const DETALHE_PERTO := 10.0
const ANIM_LONGE := 25.0
const GUARDADOS_MAX := 10 # corpos de NPC guardados escondidos (por corpo do criador)
var _guardados := {} # visual -> [o]
var _detalhe_t := 0.0
var _quadro := 0

func _molas_de(esq: Skeleton3D) -> Array:
	var l := []
	if esq != null:
		for c in esq.get_children():
			if c is SpringBoneSimulator3D:
				l.append(c)
	return l

var _cps_antes := 0
func _detalhe_outros(dt: float) -> void:
	_quadro += 1
	_detalhe_t -= dt
	if _detalhe_t > 0.0 or m.heroi == null:
		return
	_detalhe_t = 0.25
	var hp: Vector3 = m.centro_visao() # herói, ou o recruta que está sendo visto (espiar.gd)
	var td := Time.get_ticks_usec()
	for id in outros: # penteado que estava carregando no fundo (Penteado.aplicar sem esperar): põe agora, um por vez
		var oe: Dictionary = outros[id]
		if is_instance_valid(oe.no) and oe.no.has_meta("penteado_espera") and Penteado.pronto(str(oe.no.get_meta("penteado_espera"))):
			Aparencia.aplicar(oe.no, Aparencia.valida(JSON.parse_string(str(oe.ap).trim_suffix("|semLore")), m.P.dados.criador), false)
			break
	td = _marca("on:penteado", td)
	var lista := []
	_prioridade = ""
	for id in outros:
		lista.append([outros[id].no.position.distance_squared_to(hp), id])
	lista.sort_custom(func(a, b): return a[0] < b[0])
	# degraus mínimos da Baixa (grafico.gd corpos, André 2026-11-25: celular fraco): ninguém com detalhe cheio, menos
	# corpos na tela e somem mais perto
	var cps: int = m.grafico.corpos() if m.grafico else 0
	if (cps >= 1) != (_cps_antes >= 1): # entrou ou saiu dos degraus mínimos: contorno da roupa e da arma (main.gd sem_contornos)
		for id in outros:
			if int(outros[id].get("lod", -1)) != 2:
				m.sem_contornos(outros[id].no, cps >= 1)
	_cps_antes = cps
	var det_max: int = DETALHE_MAX if cps == 0 else 0
	var vis_max: int = [VISIVEIS_MAX, 6, 4][clampi(cps, 0, 2)]
	var some_longe: float = [SOME_LONGE, 30.0, 22.0][clampi(cps, 0, 2)]
	for k in lista.size():
		var o: Dictionary = outros[lista[k][1]]
		var d2: float = lista[k][0]
		var perto: float = DETALHE_PERTO + (2.0 if int(o.get("lod", -1)) == 2 else 0.0) # não pisca no limite
		var anim_l: float = ANIM_LONGE + (3.0 if int(o.get("lod", -1)) >= 1 else 0.0)
		var nivel := 2 if k < det_max and d2 < perto * perto else (1 if d2 < anim_l * anim_l else 0)
		if nivel != int(o.get("lod", -1)):
			_aplicar_detalhe(o, nivel)
		# muito longe (ou além dos VISIVEIS_MAX mais perto): o corpo some e para de animar; o ponto continua no minimapa
		var some_l: float = some_longe - (5.0 if o.get("sumiu", false) else 0.0)
		var sumiu: bool = d2 > some_l * some_l or k >= vis_max
		if not sumiu and m.mundo_dg != null and m.mundo_dg.esconder_fora(o.no.position): # herói na dungeon, este lá em cima
			sumiu = true
		if o.has("sem_roupa"): # ainda se vestindo (fila de quem chega, _lore_pronto)
			if _prioridade == "":
				_prioridade = lista[k][1] # o mais perto se veste primeiro
			if not sumiu: # já na vista (PvP: ninguém some): espera no máximo NA_VISTA_MAX_MS e aparece como estiver
				if not o.has("na_vista"):
					o.na_vista = Time.get_ticks_msec()
				elif Time.get_ticks_msec() - int(o.na_vista) > NA_VISTA_MAX_MS:
					o.erase("sem_roupa")
					o.no.visible = true
		if sumiu != o.get("sumiu", false):
			o.sumiu = sumiu
			o.no.visible = not sumiu and not o.has("sem_roupa") # (ainda se vestindo: aparece quando ficar pronto)
			if o.get("montaria") != null and is_instance_valid(o.montaria.no):
				o.montaria.no.visible = not sumiu
	_marca("on:detalhe", td)

func _aplicar_detalhe(o: Dictionary, nivel: int) -> void:
	var antes := int(o.get("lod", -1))
	o.lod = nivel
	var cheio := nivel == 2
	# FPS parte 42 (14/12, PC com 8 bots andando perto: ~4 trocas de sombra por segundo, ~0,5 ms cada): uma lista das
	# malhas só, para tudo abaixo (antes eram até 5 find_children numa troca), feita depois da mancha (a npc_simples a
	# põe de novo: já existe, não muda nada) e antes do resto, que não põe nem tira malha. A npc_simples não põe o
	# lod_bias: ele vai logo abaixo, em todas (antes ia duas vezes, a primeira trocada no mesmo quadro).
	var malhas: Array = []
	if antes == -1 or (antes == 2) != cheio:
		m._mancha(o.no, not cheio)
		malhas = o.no.find_children("*", "MeshInstance3D", true, false)
		if cheio:
			m.sem_contornos(o.no, false, malhas)
		m.npc_simples(o.no, not cheio, malhas, false)
		if not cheio and m.grafico and m.grafico.corpos() >= 1:
			m.sem_contornos(o.no, true, malhas)
		for mo in o.get("molas", []):
			if is_instance_valid(mo):
				mo.active = cheio
	else:
		malhas = o.no.find_children("*", "MeshInstance3D", true, false) # a armadura juntada nasce depois (junta_pecas.gd)
	o.anim_passo = [3, 2, 1][nivel]
	# malha mais simples mais cedo (o LOD automático do Godot) para quem não está entre os mais perto
	var primeira: bool = antes == -1 or not o.has("malhas")
	o.malhas = malhas
	if primeira:
		m.LodMalha.pedir(o.no, malhas) # roupa, cabelo e corpo montados no jogo ganham LOD (lod_malha.gd)
		m.pecinhas_de_perto(o.no, malhas) # olhos, cílios, fivelas: só desenhados de perto
	var b: float = [0.2, 0.4, 0.8][nivel]
	for mi in malhas:
		if is_instance_valid(mi):
			mi.lod_bias = b
	m.anim_espacada(o.anim, o.esq, not cheio)
	o.anim_acc = 0.0

# um corpo novo de outro jogador (ou NPC do servidor): o modelo, as armas, a barra e o nome
func _montar_corpo(vis: String, pos: Vector3, ry: float, nome: String) -> Dictionary:
	var no: Node3D = m.modelo(vis) # todo corpo do criador tem as animações do herói (exportar.js)
	no.set_meta("pano_outro", true) # capa de outro: pano de verdade só nas mais perto da câmera (pano_capa.gd)
	var esq: Skeleton3D = m.esqueleto(no)
	var tp := Time.get_ticks_usec() # FPS parte 30: as partes do o:corpo (o modelo marca as dele, main.gd _parte_modelo)
	var esp: Node3D = m.nova_arma("espada")
	var caj: Node3D = m.nova_arma("cajado")
	tp = _marca("oc:armas", tp)
	var o := {"no": no, "visual": vis, "anim": no.find_child("AnimationPlayer", true, false), "esq": esq, "espada": esp, "cajado": caj,
		"alvo": pos, "ry": ry, "seq": -1, "modo": "", "uma_vez": 0.0}
	no.position = o.alvo
	o.barra = m.barra_vida(no, nome, Color(0.35, 0.85, 0.4))
	m.nome_legivel(no) # André 2026-11-12: nome, nível e título dos outros do tamanho dos nomes dos NPCs
	tp = _marca("oc:barra", tp)
	o.placa = null
	for f in no.get_children(): # o nome em cima da cabeça (barra_vida põe o Label3D primeiro)
		if f is Label3D:
			o.placa = f
			break
	o.placa_txt = ""
	o.ap = ""
	o.lod = -1
	o.molas = _molas_de(esq)
	_marca("oc:molas", tp)
	o.fase = randi() % 6
	return o

# Corpos prontos de reserva (André 2026-11-15, "dá uma olhada nas travadas"): montar o corpo de um jogador que chega
# perto levava 100 a 600 ms num quadro no Poco X7 (o:corpo, quase toda volta para a vila). Atrás da capa, na fila da
# abertura (main.gd criar_aos_poucos), já ficam montados e guardados RESERVA corpos de cada corpo do criador; quem
# chega usa um deles (_tirar_guardado), como os corpos que saíram da visão.
const RESERVA := 2
func reservar_corpo(vis: String) -> void:
	if _guardados.get(vis, []).size() >= RESERVA or not ResourceLoader.exists("res://modelos/%s.glb" % vis):
		return
	var o := _montar_corpo(vis, Vector3(0, -50, 0), 0.0, "")
	o.sumiu = false
	o.tit = ""
	o.roupa = "-"
	# registros de 25/11 (Poco X7): a primeira roupa num corpo de outro modelo (o menino, por exemplo) custou 441 ms num
	# quadro (o:vestir: ar:inicio 179 + ar:montar_corpo 124 cada), porque as malhas apertadas de cada modelo
	# (armadura.gd _malhas) nascem na primeira vez. A primeira reserva de cada modelo veste um conjunto comum aqui,
	# atrás da capa: as malhas ficam prontas e quem chega só troca a cor. Nada muda na tela (o corpo está guardado)
	if not _vestido_quente.has(vis):
		_vestido_quente[vis] = true
		var tv := Time.get_ticks_usec()
		m.Armadura.vestir(o.no, m.Armadura.de_texto(VESTIR_QUENTE))
		tv = _marca("o:vestir_quente", tv)
		# encaixe prévio (André 2026-12-23): a fila dos trajes de bot neste corpo; a pele dele é lida aqui, atrás da capa
		if vis in m.P.dados.get("criador", {}).get("corpos", []):
			Lore.previo_corpo(o.no, o.esq, m.P.dados.get("lore", {}))
		_marca("o:lore_previo", tv)
	_soltar_corpo(o)

const VESTIR_QUENTE := "chapeu0,peitoral0,calca0,botas0,capa0"
var _vestido_quente := {}

# Repor a reserva com o menu aberto (frente "personagens mais leves", André 2026-11-24): quem chega perto e acha a
# reserva vazia monta um corpo novo, e isso dava 116 a 160 ms num quadro no Poco X7 (o:corpo, registros de 23/11).
# Montar numa linha de fundo deu erro no servidor de desenho (robô 2, #825). Então, com um menu aberto (o jogo atrás
# fica parado na tela, ninguém sente o tranco), monta de novo um corpo da reserva que foi usado: no máximo um a cada
# REPOR_INTERVALO, até RESERVA de cada corpo do criador. Nada muda na tela.
const REPOR_INTERVALO := 0.5 # s
# registros de 25/11 (Poco X7): cada corpo montado aqui custou 100 a 267 ms num quadro (o:repor) e a lista do menu
# engasgava quando o dedo estava rolando ou tocando. Só monta com o dedo parado há REPOR_PARADO_MS (lendo o menu)
const REPOR_PARADO_MS := 2000
var _repor_t := 0.0
var _toque_ms := 0 # último toque ou arrasto na tela
func _input(ev: InputEvent) -> void:
	if ev is InputEventScreenTouch or ev is InputEventScreenDrag or ev is InputEventMouseButton:
		_toque_ms = Time.get_ticks_msec()

func _repor_reserva(dt: float) -> void:
	_repor_t -= dt
	if _repor_t > 0.0 or _cobrindo:
		return
	if not ((m.menu and m.menu.aberto()) or (m.menu_topo and m.menu_topo.aberto())):
		return
	if Time.get_ticks_msec() - _toque_ms < REPOR_PARADO_MS:
		return
	_repor_t = REPOR_INTERVALO
	var cri = m.P.dados.get("criador") if m.P.dados is Dictionary else null
	for c in (cri.get("corpos", ["ruiva"]) if cri is Dictionary else ["ruiva"]):
		if _guardados.get(str(c), []).size() < RESERVA and ResourceLoader.exists("res://modelos/%s.glb" % str(c)):
			var tr := Time.get_ticks_usec()
			reservar_corpo(str(c))
			_marca("o:repor", tr)
			return

# saiu da visão: o corpo fica escondido e parado para ser reaproveitado (NPC e, desde 2026-11-13, jogador também)
# o ícone do Bônus do clã ao lado da barra de vida em cima de quem está em clã (André 2026-12-20: "apareça do lado da barra
# de HP de todos os personagens, tanto meu, quanto meus recrutas, quanto dos bots"): o servidor põe 'cla' no bf de todo
# corpo em clã (shared/simulacao.js bfJogador); fora de clã some. Do tamanho fixo da barra (main.gd barra_vida), à esquerda.
func _icone_cla(o: Dictionary) -> void:
	var tem := false
	for b in o.get("bf", []):
		if b is Array and not b.is_empty() and str(b[0]) == "cla":
			tem = true
			break
	var ic = o.get("icone_cla")
	if not tem:
		if ic is Sprite3D and is_instance_valid(ic):
			ic.visible = false
		return
	if ic is Sprite3D and is_instance_valid(ic):
		ic.visible = true
		return
	if not (o.get("no") is Node3D) or m.buffs == null:
		return
	var sp := Sprite3D.new()
	sp.texture = m.buffs.textura_cla()
	sp.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	sp.fixed_size = true
	sp.no_depth_test = true
	sp.pixel_size = 0.00036 # uns 14 px na tela, como a barra (0,1 = 60 px)
	sp.offset = Vector2(-186, 0) # à esquerda da barra
	sp.render_priority = 2
	sp.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	sp.position = Vector3(0, 1.95, 0)
	sp.visibility_range_end = 60.0 # como o nome em cima da barra
	o.no.add_child(sp)
	o.icone_cla = sp

func _soltar_corpo(o: Dictionary) -> void:
	_coleta_fim(o) # a ferramenta da coleta não fica no corpo guardado
	_pesca_fim(o) # nem a vara, a linha e a boia
	o.planando = false
	if o.has("asa") and m.planador_fx: # foi embora planando: a asa não fica no corpo guardado
		m.planador_fx.soltar_outro(o)
	if o.get("montaria") != null:
		o.montaria.remover()
		o.montaria = null
		m.titulos.subir(o.no, o.placa, 0.0) # o corpo guardado volta com a placa no lugar
	var l: Array = _guardados.get(o.visual, [])
	if l.size() >= GUARDADOS_MAX or not is_instance_valid(o.no):
		if is_instance_valid(o.no):
			o.no.queue_free()
		return
	if o.has("esq_y0") and o.esq:
		o.esq.position.y = float(o.esq_y0)
	o.no.visible = false
	o.no.process_mode = Node.PROCESS_MODE_DISABLED
	l.append(o)
	_guardados[o.visual] = l

func _tirar_guardado(vis: String):
	var l: Array = _guardados.get(vis, [])
	while not l.is_empty():
		var g = l.pop_back()
		if is_instance_valid(g.no):
			return g
	return null

# ---------- quadro a quadro ----------
var ms := 0.0 # tempo gasto aqui por quadro (média), aparece no Teste
func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	if Engine.has_meta("lentidao"):
		var L = Engine.get_meta("lentidao")
		var us := Time.get_ticks_usec() - t0_parte
		L.soma("online", us) # média por quadro no resumo de cada minuto (lentidao.gd: partes e pt_tot, FPS 09/12)
		if us >= 1000: # quadro lento (lentidao.gd)
			L.ev("online", t0_parte)

func _process_parte(dt: float) -> void:
	var t0 := Time.get_ticks_usec()
	_passo(dt)
	_passo_perigo(dt)
	_repor_reserva(dt)
	var tl := Time.get_ticks_usec()
	Lore.previo_passo(dt, dt < 0.045) # encaixe prévio do Lore (lore.gd): uma malha lida da placa só com o quadro folgado
	_marca("on:lore_previo", tl)
	ms = lerp(ms, (Time.get_ticks_usec() - t0) / 1000.0, 0.05)

func _passo(dt: float) -> void:
	if _cobrindo and _foto_capa: # o servidor já respondeu: só falta o jogo acabar de montar (não volta para a tela inicial)
		_criar_t += dt
		_soltar_capa()
	elif _cobrindo and not (m.aquecer and m.aquecer.cobre): # preparando os efeitos atrás da capa não conta como espera
		# no máximo 0,25 s por quadro (2026-11-19, Galaxy S9 no Test Lab voltou para "O servidor não respondeu" no meio da
		# entrada): no celular fraco a montagem dá quadros de vários segundos, e eles comiam os 12 s de espera do servidor
		_cobrir_t -= minf(dt, 0.25)
		if _cobrir_t <= 0.0: # o servidor não respondeu
			if m.lentidao: # o que já tinha chegado quando desistiu (registro da entrada)
				m.lentidao.anotar("capa_sem_resposta", "ws=%s ligado=%s" % [rede.conectado, ligado])
			if rede.sessao != "": # com conta: volta para a tela inicial (André 2026-11-07)
				_voltar_a_tela_inicial()
			else: # sem conta: libera o jogo sozinho
				esconder_login()
	if _queda_t > 0.0:
		_queda_t -= dt
		if _queda_t <= 0.0 and not ligado:
			_desconectado()
			return
	if _tentar_de_novo > 0.0:
		_tentar_de_novo -= dt
		if _tentar_de_novo <= 0.0 and not ligado and rede.sessao != "":
			rede.religar() # mesma sessão se o servidor ainda segura o herói; senão entra de novo (rede.iniciar)
	if not ligado:
		# sozinho (André 2026-11-13): o FPS também fica no topo, 2 vezes por segundo
		_status_t -= dt
		if _status_t <= 0.0 and status.visible and status.text.begins_with(tr("Sozinho")):
			_status_t = 0.5
			atualizar_status()
		return
	_ap_t -= dt
	if _ap_mandar != null and _ap_t <= 0.0:
		rede.enviar("aparencia", _ap_mandar)
		_ap_mandar = null
		_ap_t = 0.25
	# outros jogadores e inimigos: o servidor manda a posição 20 vezes por segundo; aqui eles andam entre as duas
	# últimas fotos com 0,1 s de atraso (velocidade constante, sem os tranquinhos de antes)
	# 2026-11-03: a posição anda no tempo de verdade (a câmera lenta da morte e a congelada do golpe só deixam a
	# animação mais lenta). Antes eles ficavam para trás durante a câmera lenta e davam um salto quando ela acabava,
	# porque o servidor não para.
	var dt_pos: float = dt / max(Engine.time_scale, 0.001)
	_detalhe_outros(dt)
	var tp := Time.get_ticks_usec()
	for id in outros:
		var o: Dictionary = outros[id]
		var antes: Vector3 = o.no.position
		if not (o.get("bd") is Array and m.transporte and m.transporte.veic.has("n:" + str(o.bd[0]))):
			_interpolar(o, o.no, dt_pos) # a bordo de um navio na tela: transporte.gd _no_conves põe ele no convés
		var passo: int = o.get("anim_passo", 1)
		if passo > 1 and o.no.visible: # longe ou fora dos mais perto: a animação anda a cada 2 ou 3 quadros (o mesmo tempo total)
			o.anim_acc = float(o.get("anim_acc", 0.0)) + dt
			if (_quadro + int(o.get("fase", 0))) % passo == 0 and m.fora_da_tela(o.no.position + Vector3(0, 1, 0)):
				o.anim_acc = minf(o.anim_acc, m.FORA_ACC_MAX) # sem sombra e fora da tela: espera voltar (main.gd fora_da_tela)
			elif (_quadro + int(o.get("fase", 0))) % passo == 0:
				if o.anim:
					o.anim.advance(o.anim_acc)
				if o.esq:
					o.esq.advance(o.anim_acc) # os ajustes de osso (molas, mão, ombro) andam junto com a animação
				o.anim_acc = 0.0
		if o.has("sobe_alvo") and o.esq: # nadando: o corpo sobe como o do herói (main.gd SOBE_*)
			o.sobe = move_toward(float(o.get("sobe", 0.0)), float(o.sobe_alvo), dt_pos * 0.6)
			if not o.has("esq_y0"):
				o.esq_y0 = o.esq.position.y
			# FPS parte 41 (14/12): em terra a altura fica a mesma, mas cada escrita da posição avisa todas as malhas do
			# corpo (o Godot não confere se o valor é igual) e cada aviso vira um recado ao desenho, em todo quadro e para
			# cada jogador/bot na tela (8 bots parados: quadro 5,65 -> 5,36 ms no PC). Agora só escreve quando a altura
			# muda. Comparado como número de 32 bits (o Vector3 guarda assim): igual = a mesma posição de antes
			var y_esq: float = float(o.esq_y0) + o.sobe
			if o.esq.position.y != Vector3(0.0, y_esq, 0.0).y:
				o.esq.position.y = y_esq
		o.uma_vez = max(0.0, o.uma_vez - dt)
		if o.get("coleta") != null:
			_coleta_quadro(o, dt)
		if o.get("pesca") != null:
			_pesca_quadro(o, dt)
		var v_o: float = Vector2(o.no.position.x - antes.x, o.no.position.z - antes.z).length() / max(dt_pos, 0.001)
		o.vel_m = lerp(float(o.get("vel_m", 0.0)), min(v_o, 12.0), min(1.0, dt_pos * 6.0))
		if o.get("montaria") != null: # o lobo anda no ritmo do que o corpo andou de verdade neste quadro
			o.montaria.passo(dt, o.vel_m)
			m.titulos.subir(o.no, o.placa, o.montaria.alto_placa)
		else:
			_passo_no_ritmo(o.anim, o.vel_m, PASSO_HUMANO[0], PASSO_HUMANO[1])
		if (o.get("planando", false) or o.has("asa")) and m.planador_fx:
			m.planador_fx.outro(o, dt_pos)
	tp = _marca("on:outros", tp)
	_lista_mexem()
	# FPS (09/12, perfil do combate online: uns 8 µs por monstro em cada quadro no PC, 27 na clareira): o que não muda no
	# laço (o divisor e o peso da velocidade) é contado uma vez antes dele, e o corpo e a posição depois de _interpolar
	# são lidos do monstro uma vez só. As mesmas contas, com os mesmos números
	var div_v: float = max(dt_pos, 0.001)
	var peso_v: float = min(1.0, dt_pos * 6.0)
	for e in _mexem:
		if e.estado == "morto" and not e.no.visible: # escondido (longe ou vaga vazia): nada para mexer
			continue
		if e.has("alvo"): # morto também: o golpe final joga o corpo para trás (o servidor manda onde ele cai)
			var no_e = e.no
			var antes_e: Vector3 = no_e.position
			_interpolar(e, no_e, dt_pos)
			var depois_e: Vector3 = no_e.position
			var v_e: float = Vector2(depois_e.x - antes_e.x, depois_e.z - antes_e.z).length() / div_v
			var vel_e: float = lerp(float(e.get("vel_m", 0.0)), min(v_e, 12.0), peso_v)
			e.vel_m = vel_e
			if e.estado != "morto":
				# FPS (08/12): a lista de reserva (bicho sem medida) só é montada quando falta; antes era montada para todo
				# monstro em todo quadro, mesmo quando o tipo estava em PASSO_MONSTRO
				var ref = PASSO_MONSTRO.get(str(e.get("tipo", "")))
				if ref == null:
					ref = [float(D.COMBATE.chegar), float(D.COMBATE.perseguir)]
				_passo_no_ritmo(e.anim, vel_e, ref[0], ref[1])
			e.uma_vez = max(0.0, e.get("uma_vez", 0.0) - dt)
			if e.get("prep_fim", -1.0) > 0.0 and m.tempo >= e.prep_fim: # fim do preparo: o golpe sai rápido
				e.prep_fim = -1.0
				var pos_a: float = e.anim.current_animation_position
				e.anim.play(e.anim.current_animation, 0.0, e.prep_v2)
				e.anim.seek(pos_a, true)
	_marca("on:inimigos", tp)
	# minha posição (o servidor confere velocidade e altura)
	_pos_t -= dt
	# _lugar_pendente: o herói ainda não foi para o lugar da conta. Mandar o lugar velho parecia que ele tinha andado e
	# tirava a proteção da entrada (ENTRADA_SEGURA) com a tela ainda carregando (André 2026-12-24)
	if _pos_t <= 0.0 and m.h.morto <= 0.0 and not _lugar_pendente:
		_pos_t = 0.05 if rede.preso_ms < rede.PRESO_LENTO_MS else 0.2 # subida presa: menos posições na fila (só a última importa)
		var p: Vector3 = m.heroi.position - m.desliza # o lugar de verdade (sem o deslize da correção na tela)
		var a: String = para_servidor.get(m.heroi_anim.current_animation, {"freada": "Walk", "meia_volta": "Run"}.get(m.heroi_anim.current_animation, "Idle"))
		if m.jantar != null and m.jantar.sentado_ok(): # sentado na Mesa do Clã: os outros veem sentado (jantar.gd)
			a = "kk_banco" if int(m.jantar.sentado.get("banco", 0)) == 1 else "kk_sentado" # kk_banco: no banco da praça
		if m.montaria != null: # montado: vai o passo do lobo (o site e os outros apps põem o lobo andando ou galopando)
			a = "Run" if m.mov.velocidade() > 4.4 else ("Walk" if m.mov.velocidade() > 0.35 else "Idle")
		# e: 1 = este app conhece a estamina (o servidor só deixa correr com fôlego); pl: 1 = planando (pode ficar alto descendo)
		var pos := {"x": snappedf(p.x, 0.001), "y": snappedf(p.y, 0.001), "z": snappedf(p.z, 0.001), "ry": snappedf(m.mov.ry, 0.001), "anim": a, "e": 1, "c": corr_seq}
		if m.mov.planando or (m.mov.caindo_do_planador and not m.mov.chao): # caindo do planador fechado: o servidor deixa descer do alto
			pos.pl = 1
			if not m.mov.planando:
				pos.pq = 1 # asas fechadas, caindo: os outros não veem a asa
		rede.enviar("pos", pos)
	# para onde o joystick aponta (o servidor usa no rolamento e no dash)
	_ent_t -= dt
	if _ent_t <= 0.0:
		_ent_t = 0.1
		var d: Vector3 = m.direcao_joystick()
		var ent := {"mx": snappedf(d.x, 0.01), "mz": snappedf(d.z, 0.01), "correr": m.hud.mover.length() >= 0.55}
		if ent != _ultima_entrada:
			_ultima_entrada = ent
			rede.enviar("entrada", ent)
	_status_t -= dt
	if _status_t <= 0.0:
		_status_t = 0.5
		atualizar_status()

# Plano de animações, passo 3 (André 2026-11-24): o pé não desliza mais. Antes o andar e a corrida dos outros tocavam
# num ritmo fixo e o corpo andava na velocidade que o servidor mandasse (rodeando devagar, chegando, parando no meio):
# o pé escorregava no chão. Agora o ritmo segue a velocidade de verdade (medida da posição, suavizada), entre 0,6x e
# 2,2x. ref_andar / ref_corrida = a velocidade em que o pé apoiado fica parado com o laço a 1x, medida no banco de
# provas (ferramentas/animacoes/video-trabalho.gd CENA=passos CALIBRA=1: varre velocidades e acha a de menor deslize).
# Humanos: medido já com o ritmo() do herói por cima. Monstro sem medida: chegar e perseguir do COMBATE_INIMIGO.
# Só muda o speed_scale: sem custo de quadro.
const PASSO_HUMANO := [1.9, 6.0]
const PASSO_MONSTRO := {"lobo": [1.2, 2.8], "puglin": [0.8, 1.2], "imp": [0.8, 1.4], "golem": [1.8, 2.8], "maw": [0.8, 4.0], "golem_pedra": [1.8, 2.8], "golem_lider": [1.8, 2.8]}
func _passo_no_ritmo(an: AnimationPlayer, v: float, ref_andar: float, ref_corrida: float) -> void:
	if an == null or an.speed_scale == 0.0: # congelado: parado de propósito
		return
	var a := an.current_animation
	var k := 1.0
	if a == "andar" or a == "lado_e_andar" or a == "lado_d_andar" or a == "tras_andar":
		k = clampf(v / ref_andar, 0.6, 2.2)
	elif a == "trote":
		k = clampf(v / m.mov.TROTE, 0.6, 2.2)
	elif a == "corrida" or a == "lado_e_correr" or a == "lado_d_correr" or a == "tras_correr":
		k = clampf(v / ref_corrida, 0.6, 2.2)
	if absf(an.speed_scale - k) > 0.01:
		an.speed_scale = k

# monstros que o quadro mexe (ver _mexem): fora da lista só fica quem está morto e escondido (vaga vazia, longe)
# FPS parte 46 (PC com o mapa de hoje: a volta pelos 641 lugares da lista custava ~440 µs a cada MEXEM_Q quadros, agora
# ~90; no Poco, uns 2 ms de uma vez): ~515 deles são vagas vazias (main.gd, parte 45). A conta de uma vaga vazia
# (estado, nó visível, tem alvo) só muda aqui no online (ao_entrar, ao_cair, desligar e a volta das vagas em
# aplicar_foto, que sobem _vagas_ver) ou quando a vaga ganha corpo (a grade de main.gd é refeita e sobe _ini_ver). Agora
# a volta refaz a conta só dos que têm corpo; a das vagas, só quando um desses dois números mudou. Mesmo resultado: a
# lista sai na mesma ordem (a da lista dos monstros) e cada um fica com a mesma marca _mexe.
var _vm_ini := -1 # main._ini_ver da última conta das vagas
var _vm_ver := -1 # _vagas_ver da última conta das vagas
var _vm_mexem := PackedInt32Array() # índices (em ordem) das vagas vazias que mexem, nessa conta
func _lista_mexem() -> void:
	var q := Engine.get_process_frames()
	if q - _mexem_q < MEXEM_Q and q >= _mexem_q:
		return
	_mexem_q = q
	_mexem.clear()
	m.vagas_em_dia()
	var lista: Array = m.inimigos
	if m._ini_ver != _vm_ini or _vagas_ver != _vm_ver:
		_vm_ini = m._ini_ver
		_vm_ver = _vagas_ver
		_vm_mexem = PackedInt32Array()
		for i in m._ini_vagas_todas:
			var e: Dictionary = lista[i]
			var mexe: bool = not (e.estado == "morto" and not e.no.visible) and e.has("alvo")
			e._mexe = mexe
			if mexe:
				_vm_mexem.append(i)
	var vm := _vm_mexem
	var nv := vm.size()
	var j := 0
	for i in m._ini_corpos:
		while j < nv and vm[j] < i: # as vagas que mexem entram no lugar delas na lista
			_mexem.append(lista[vm[j]])
			j += 1
		var e: Dictionary = lista[i]
		var mexe: bool = not (e.estado == "morto" and not e.no.visible) and e.has("alvo")
		e._mexe = mexe
		if mexe:
			_mexem.append(e)
	while j < nv:
		_mexem.append(lista[vm[j]])
		j += 1

# Monstro com nome (o elite e a Prova da Guilda, shared/guilda.js): o servidor transforma um monstro do campo nele (hc).
# Aqui o mesmo modelo cresce (esc), o nome vira o dele em dourado e a barra fica da cor do brilho; quando o corpo volta a
# ser um monstro comum (outro id, sem hc), desfaz.
func _chefe_com_nome(e: Dictionary, c: Dictionary) -> void:
	var hc := str(c.get("hc", "")) if c.get("hc") != null else ""
	if hc == str(e.get("hc", "")):
		# o mesmo monstro mudou de tamanho: só cresce, sem refazer o corpo
		if hc != "" and e.has("escala0") and is_instance_valid(e.get("no")) and absf(float(c.get("esc", 1.5)) - float(e.get("hc_esc", 0.0))) > 0.01:
			e.hc_esc = float(c.get("esc", 1.5))
			e.no.scale = e.escala0 * e.hc_esc
		return
	if not e.has("escala0"):
		e.escala0 = e.no.scale
	var nome_l: Label3D = null
	for l in e.no.get_children():
		if l is Label3D:
			nome_l = l
			break
	if nome_l != null and not e.has("nome0"):
		e.nome0 = nome_l.text
		e.cor_nome0 = nome_l.modulate
	if hc != "":
		e.hc_esc = float(c.get("esc", 1.5))
		e.no.scale = e.escala0 * e.hc_esc
		if nome_l != null:
			nome_l.text = Idioma.frase(str(c.get("nome", nome_l.text)))
			nome_l.modulate = Color("ffd76a")
		e.combate = m.tempo + 8.0 # o nome aparece logo
	else:
		e.no.scale = e.escala0
		if nome_l != null:
			nome_l.text = str(e.get("nome0", nome_l.text))
			nome_l.modulate = e.get("cor_nome0", Color.WHITE)
	e.hc = hc

# cor do nome de quem é jogador (André 2026-11-26: "isso já é assim no 4x4"): as mesmas cores da Arena (arena_pvp.gd
# AZUL/VERMELHO), pela facção de quem olha. A sua (e você) = azul, a inimiga = vermelho. Hoje todo jogador é Chama, então
# a Geada fica vermelha; quem for da Geada um dia vê a Geada azul.
const ArenaPvp = preload("res://arena_pvp.gd")
func cor_nome(raca: String) -> Color:
	return ArenaPvp.AZUL if (raca if raca != "" else "chama") == (eu_raca if eu_raca != "" else "chama") else ArenaPvp.VERMELHO

# Chama x Geada (André 2026-11-18): as cores de cada raça (shared/dados.js RACAS, exportado em habilidades.json)
func _raca(raca: String) -> Dictionary:
	if raca == "":
		return {}
	var r = m.P.dados.get("racas", {}).get(raca, {})
	return r if r is Dictionary else {}

# a capa com as cores da raça: o material é copiado só para este corpo (a capa dos outros não muda)
func _pintar_capa(no: Node3D, capa: Dictionary) -> void:
	if capa.is_empty():
		return
	for dono in no.find_children("*", "Node3D", true, false):
		if not dono.has_meta("capa_mi"):
			continue
		var mi = dono.get_meta("capa_mi")
		if not (mi is MeshInstance3D) or not (mi.material_override is ShaderMaterial):
			continue
		var mat: ShaderMaterial = preload("res://malhas.gd").copia(mi.material_override) # FPS parte 32: sem esperar o desenho
		for k in ["fora", "dentro", "friso"]:
			if capa.has(k):
				mat.set_shader_parameter(k, Color(str(capa[k])))
		mi.material_override = mat

# balão do chat Local (André 2026-11-18): balão de quadrinho em cima da cabeça de quem falou (baloes.gd), some sozinho
var baloes = null
func _balao(id: String, texto: String, npc: bool, lingua := false) -> void: # lingua: da outra raça, embaralhado
	var no: Node3D = m.heroi if id == meu_id else (outros[id].no if outros.has(id) and is_instance_valid(outros[id].no) else null)
	if no == null or texto == "":
		return
	if baloes == null:
		baloes = preload("res://baloes.gd").new(m)
		add_child(baloes)
	baloes.falar(no, Idioma.frase(texto) if npc and not lingua else texto, lingua)


# ---------- coleta dos outros (André 2026-11-21: "minerando e cortando lenha eles também não têm animação, eu quero") ----------
# O servidor manda "coleta" a cada batida (para todos) e "coletaFim" no fim. Quem vê: a picareta ou o machado na mão, as
# armas nas costas, virado para o veio ou a árvore, e o golpe de cima para baixo no tempo da batida (o mesmo
# "descendente" por partes do herói, trabalho.gd _tempo_golpe), dois golpes por batida.
const FERRAMENTA_OUTRO := {"min": ["res://ferramentas3d/Pickaxe_Bronze.gltf", 0.8], "len": ["res://ferramentas3d/Axe_Bronze.gltf", 1.05]}

func _coleta_outro(id: String, no_id: String, dur: float, prof: String) -> void:
	var o = outros.get(id)
	if o == null or not is_instance_valid(o.no) or o.get("esq") == null or o.get("montaria") != null:
		return
	var c = o.get("coleta")
	if c == null:
		c = {"f": null}
		if FERRAMENTA_OUTRO.has(prof) and m.trabalho:
			var f: Node3D = m.trabalho._ferramenta(FERRAMENTA_OUTRO[prof][0], FERRAMENTA_OUTRO[prof][1])
			var L: Dictionary = m.lugar_armas(o.visual)
			m.colisor_espada(o.esq, null)
			m.prender(o.esq, o.espada, L.espadaCostas)
			m.prender(o.esq, o.cajado, L.cajadoCostas)
			# duas mãos no cabo, igualzinho ao herói (André 2026-12-01: bots usavam o golpe antigo de uma mão só)
			var dm: Dictionary = m.trabalho.montar_duas_outro(o.esq)
			if not dm.is_empty():
				# o _ferramenta já pôs a ferramenta no Main: tira de lá antes (robô 2, 2026-12-03: "Can't add child ... already has
				# a parent 'Main'", e a ferramenta ficava no Main, solta no mundo quando o corpo saía)
				m.soltar_arma(f)
				o.no.add_child(f) # a ferramenta anda por código (trabalho.gd passo_corpo); sai junto com o corpo
				c.duas = dm.du
				c.dedos = dm.dedos
				c.molas = {}
				c.tipo = "arvore" if prof == "len" else "pedra"
			else:
				m.prender(o.esq, f, L.espadaMao)
			f.visible = true
			c.f = f
		o.coleta = c
		if c.get("duas") != null:
			o.anim.play(animacao("Idle"), 0.2)
		elif o.anim.has_animation("descendente"):
			o.anim.play("descendente", 0.12, 0.0)
	c.t0 = m.tempo
	c.dur = max(0.2, dur)
	var alvo = m.trabalho.por_id.get(no_id) if m.trabalho else null
	c.pos = alvo.pos if alvo != null else null

# um quadro do golpe de quem está coletando (chamado em _process, depois de mexer o corpo)
func _coleta_quadro(o: Dictionary, dt := 0.016) -> void:
	var c: Dictionary = o.coleta
	var t: float = m.tempo - float(c.t0)
	if t > float(c.dur) + 2.0: # a batida seguinte não veio (saiu da visão, o aviso de fim se perdeu): para
		_coleta_fim(o)
		return
	if c.get("pos") != null: # de frente para o veio ou a árvore
		var d: Vector3 = c.pos - o.no.position
		o.no.rotation.y = lerp_angle(o.no.rotation.y, atan2(d.x, d.z), 0.3)
	var an: AnimationPlayer = o.anim
	var meio: float = float(c.dur) / 2.0
	var f: float = clamp(fmod(t, meio) / meio, 0.0, 1.0) if t < float(c.dur) else 0.0
	if c.get("duas") != null and is_instance_valid(c.duas) and c.f != null and is_instance_valid(c.f):
		m.trabalho.passo_corpo(str(c.tipo), f, o.no, c.f, c.duas, c.molas, c.dedos, dt)
		return
	if an == null or not an.has_animation("descendente"):
		return
	if an.current_animation != "descendente":
		an.play("descendente", 0.12, 0.0)
	an.seek(m.trabalho._tempo_golpe(f), true)

func _coleta_fim(o: Dictionary) -> void:
	var c = o.get("coleta")
	if c == null:
		return
	o.erase("coleta")
	if c.get("duas") != null and is_instance_valid(c.duas):
		c.duas.peso = 0.0
		c.duas.queue_free()
		for d in c.dedos:
			if is_instance_valid(d):
				d.queue_free()
	if c.get("f") != null and is_instance_valid(c.f):
		m.soltar_arma(c.f)
		c.f.queue_free()
	o.modo = "" # a próxima foto põe a espada ou o cajado de volta na mão
	o.seq = -1
	if o.anim and o.anim.current_animation == "descendente":
		o.anim.play(animacao("Idle"), 0.2)

# ---------- pesca dos outros (André 2026-11-21: "quero animação de pesca sim neles") ----------
# O servidor manda "pescaVer" a cada passo da pesca de alguém (lancando, espera, fisgou, briga, pegou, fim) com onde a
# boia está. Quem vê: a vara na mão (cabo de cortiça, haste de madeira e molinete, como a do herói em pesca.gd), a linha
# da ponta até a boia vermelha e branca, a boia balançando na água, afundando no "!" e a vara sacudindo na briga.
const VARA_OUTRO := 1.7

func _pesca_outro(o: Dictionary, ev: Dictionary) -> void:
	var st := str(ev.get("st", ""))
	if st == "fim":
		_pesca_fim(o)
		return
	if not is_instance_valid(o.no) or o.get("esq") == null or o.get("montaria") != null:
		return
	var p = o.get("pesca")
	if p == null:
		_coleta_fim(o)
		p = _montar_pesca_outro(o)
		o.pesca = p
		var an: AnimationPlayer = o.anim
		if an and an.has_animation(animacao("Idle")):
			an.play(animacao("Idle"), 0.2)
	p.st = st
	p.t = 0.0
	p.vista = m.tempo
	if ev.has("x"):
		p.alvo = Vector3(float(ev.x), float(m.terreno.agua.nivel) if m.terreno else 0.0, float(ev.z))
	if st == "lancando": # a boia sai da ponta e cai na água
		p.voo = 0.0

func _montar_pesca_outro(o: Dictionary) -> Dictionary:
	var L: Dictionary = m.lugar_armas(o.visual)
	m.colisor_espada(o.esq, null)
	m.prender(o.esq, o.espada, L.espadaCostas)
	m.prender(o.esq, o.cajado, L.cajadoCostas)
	var vara := Node3D.new()
	var madeira := StandardMaterial3D.new()
	madeira.albedo_color = Color("5a3b22")
	madeira.roughness = 0.38
	var cortica := StandardMaterial3D.new()
	cortica.albedo_color = Color("a8835a")
	cortica.roughness = 0.9
	var metal := StandardMaterial3D.new()
	metal.albedo_color = Color("7d848c")
	metal.roughness = 0.35
	metal.metallic = 0.85
	var pecas := [[0.024, 0.022, 0.34, cortica, 0.2], [0.018, 0.005, VARA_OUTRO - 0.3, madeira, 0.3 + (VARA_OUTRO - 0.3) / 2.0]]
	for q in pecas:
		var c := CylinderMesh.new()
		c.bottom_radius = q[0]
		c.top_radius = q[1]
		c.height = q[2]
		c.radial_segments = 8
		c.rings = 1
		var mi := MeshInstance3D.new()
		mi.mesh = c
		mi.material_override = q[3]
		mi.position.y = q[4]
		vara.add_child(mi)
	var mol := MeshInstance3D.new()
	var mc := CylinderMesh.new()
	mc.top_radius = 0.042
	mc.bottom_radius = 0.042
	mc.height = 0.04
	mol.mesh = mc
	mol.material_override = metal
	mol.rotation.z = PI / 2.0
	mol.position = Vector3(0, 0.42, 0.06)
	vara.add_child(mol)
	var ponta := Marker3D.new()
	ponta.position = Vector3(0, VARA_OUTRO, 0)
	vara.add_child(ponta)
	m.add_child(vara)
	var ba: BoneAttachment3D = m.prender(o.esq, vara, L.espadaMao)
	# a boia: metade de cima vermelha, de baixo branca (a mesma do herói, pesca.gd _montar_boia)
	var boia := Node3D.new()
	for metade in [0, 1]:
		var sm := SphereMesh.new()
		sm.radius = 0.055
		sm.height = 0.055
		sm.is_hemisphere = true
		sm.radial_segments = 12
		sm.rings = 4
		var bi := MeshInstance3D.new()
		bi.mesh = sm
		var bm := StandardMaterial3D.new()
		bm.albedo_color = Color("e8463a" if metade == 0 else "f2f1ec")
		bm.roughness = 0.35
		if metade == 0:
			bm.emission_enabled = true
			bm.emission = Color("401010")
		bi.material_override = bm
		if metade == 1:
			bi.rotation.x = PI
		bi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		boia.add_child(bi)
	boia.visible = false
	m.add_child(boia)
	# a linha: da ponta da vara até a boia, com uma barriga de leve (redesenhada a cada quadro)
	var im := ImmediateMesh.new()
	var linha := MeshInstance3D.new()
	linha.mesh = im
	var lm := StandardMaterial3D.new()
	lm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	lm.albedo_color = Color(0.92, 0.92, 0.88, 0.85)
	lm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	linha.material_override = lm
	linha.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	m.add_child(linha)
	return {"vara": vara, "ba": ba, "ponta": ponta, "boia": boia, "linha": linha, "im": im, "st": "", "t": 0.0, "voo": 1.0, "alvo": null, "vista": m.tempo, "rot0": vara.rotation}

func _pesca_quadro(o: Dictionary, dt: float) -> void:
	var p: Dictionary = o.pesca
	if m.tempo - float(p.vista) > 40.0: # o fim se perdeu (saiu da visão): tira
		_pesca_fim(o)
		return
	p.t = float(p.t) + dt
	if not is_instance_valid(p.vara) or not is_instance_valid(p.boia):
		return
	var tp: Vector3 = (p.ponta as Node3D).global_position
	if p.alvo != null: # de frente para a boia
		var d: Vector3 = p.alvo - o.no.position
		o.no.rotation.y = lerp_angle(o.no.rotation.y, atan2(d.x, d.z), 0.2)
	# a vara: sacode na briga, dá um tranco no "!" e no peixe saindo
	var sac := 0.0
	match str(p.st):
		"briga":
			sac = sin(float(p.t) * 18.0) * 0.12
		"fisgou":
			sac = sin(float(p.t) * 30.0) * 0.06
		"pegou":
			sac = -0.25 * max(0.0, 1.0 - float(p.t) * 2.0)
	p.vara.rotation = p.rot0 + Vector3(sac, 0, 0)
	var boia: Node3D = p.boia
	if p.alvo == null:
		boia.visible = false
		p.im.clear_surfaces()
		return
	boia.visible = str(p.st) != "pegou" or float(p.t) < 0.4
	var bp: Vector3 = p.alvo
	if float(p.voo) < 1.0: # voando da ponta até a água (arco)
		p.voo = min(1.0, float(p.voo) + dt / 0.6)
		var k: float = float(p.voo)
		bp = tp.lerp(p.alvo, k) + Vector3(0, sin(k * PI) * 1.2, 0)
	else:
		var afunda := 0.0
		match str(p.st):
			"fisgou":
				afunda = 0.07 + sin(float(p.t) * 22.0) * 0.03
			"briga":
				afunda = 0.05 + sin(float(p.t) * 9.0) * 0.04
				bp += Vector3(sin(float(p.t) * 3.1) * 0.25, 0, cos(float(p.t) * 2.3) * 0.25) # o peixe puxa
			"pegou":
				bp = bp.lerp(tp, min(1.0, float(p.t) * 1.5)) # recolhe
			_:
				afunda = -0.01 + sin(float(p.t) * 2.2) * 0.012 # balança na água
		bp.y -= afunda
	boia.global_position = bp
	# a linha com barriga (desce até 0,25 m no meio quando frouxa; reta na briga)
	var frouxa: float = 0.0 if str(p.st) in ["briga", "fisgou"] else 0.25
	var im: ImmediateMesh = p.im
	im.clear_surfaces()
	im.surface_begin(Mesh.PRIMITIVE_LINE_STRIP)
	for i in 13:
		var f := float(i) / 12.0
		var q: Vector3 = tp.lerp(bp + Vector3(0, 0.05, 0), f)
		q.y -= sin(f * PI) * frouxa
		im.surface_add_vertex(q)
	im.surface_end()

func _pesca_fim(o: Dictionary) -> void:
	var p = o.get("pesca")
	if p == null:
		return
	o.erase("pesca")
	for k in ["boia", "linha"]:
		if is_instance_valid(p[k]):
			p[k].queue_free()
	if is_instance_valid(p.vara):
		m.soltar_arma(p.vara)
		p.vara.queue_free()
	o.modo = "" # a espada ou o cajado volta para a mão na próxima foto
	o.seq = -1

# Chama x Geada (André 2026-11-22: "apareceu um geada na minha frente... mas não consegui atacar"): o mais perto da outra
# raça que pode ser atacado agora (os dois na zona de guerra, ele vivo e sem a proteção da queda), como o adversário do
# duelo e o outro time da arena. Quem acerta e quanto tira é o servidor (shared/guerra.js).
func _passo_perigo(dt: float) -> void:
	_perigo_t -= dt
	if _perigo_t <= 0.0: # procura 4 vezes por segundo
		_perigo_t = 0.25
		_perigo_on = false
		if ligado and eu_guerra and m.heroi != null:
			var eu: Vector3 = m.heroi.position
			for id in outros:
				var o = outros[id]
				if str(o.get("raca", "")) == eu_raca or o.get("morto_srv", false) or int(o.get("nivel", 0)) <= TREGUA_NV:
					continue
				if is_instance_valid(o.no) and o.no.visible and o.no.position.distance_to(eu) <= PERIGO_M:
					_perigo_on = true
					break
	_perigo_a = move_toward(_perigo_a, 1.0 if _perigo_on else 0.0, dt * 3.0)
	if _perigo_a <= 0.0:
		if _perigo != null:
			_perigo.visible = false
		return
	if _perigo == null:
		var camada := CanvasLayer.new()
		camada.layer = 5
		add_child(camada)
		_perigo = ColorRect.new()
		_perigo.set_anchors_preset(Control.PRESET_FULL_RECT)
		_perigo.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var sm := ShaderMaterial.new()
		sm.shader = Shader.new()
		sm.shader.code = """shader_type canvas_item;
uniform float forca = 1.0;
void fragment() {
	vec2 d = min(UV, 1.0 - UV); // distância até a borda mais perto (fração da tela)
	float b = min(d.x * 1.6, d.y); // a tela é larga: a borda dos lados fica da mesma grossura
	float pulso = 0.6 + 0.4 * sin(TIME * 6.0);
	float a = (1.0 - smoothstep(0.0, 0.09, b)) * pulso * forca;
	COLOR = vec4(0.9, 0.05, 0.03, a * 0.75);
}"""
		_perigo.material = sm
		camada.add_child(_perigo)
	_perigo.visible = true
	(_perigo.material as ShaderMaterial).set_shader_parameter("forca", _perigo_a)

# botão Trocar alvo (André 2026-11-23): id -> m.tempo do último golpe que o jogador ou bot deu em mim
var bateram := {}

# botão Trocar alvo: todos da outra raça na zona de guerra até max_d (mesma regra e mesmas entradas de alvo_guerra).
# Só roda no toque do botão.
func pks_perto(pos: Vector3, max_d: float) -> Array:
	var l: Array = []
	if not eu_guerra:
		return l
	for id in outros:
		var o: Dictionary = outros[id]
		if str(o.get("raca", "")) == eu_raca or not o.get("guerra", false) or o.get("prot", false) or o.get("morto_srv", false):
			continue
		if not is_instance_valid(o.get("no")) or not o.no.visible or o.no.position.distance_to(pos) > max_d:
			continue
		if not _alvos_guerra.has(id) or _alvos_guerra[id].no != o.no:
			_alvos_guerra[id] = {"no": o.no, "estado": "vivo", "duelo": true, "id": id}
		_alvos_guerra[id].estado = "vivo"
		l.append(_alvos_guerra[id])
	return l

func alvo_guerra(pos: Vector3, max_d: float, filtro := Callable()):
	if not eu_guerra:
		return null
	var melhor = null
	var md := max_d
	for id in outros:
		var o: Dictionary = outros[id]
		if str(o.get("raca", "")) == eu_raca or not o.get("guerra", false) or o.get("prot", false) or o.get("morto_srv", false):
			continue
		if not is_instance_valid(o.get("no")) or not o.no.visible:
			continue
		var d: float = o.no.position.distance_to(pos)
		if d >= md or (filtro.is_valid() and not filtro.call(o.no.position)):
			continue
		if not _alvos_guerra.has(id) or _alvos_guerra[id].no != o.no:
			_alvos_guerra[id] = {"no": o.no, "estado": "vivo", "duelo": true, "id": id}
		_alvos_guerra[id].estado = "vivo"
		md = d
		melhor = _alvos_guerra[id]
	return melhor
