extends CanvasLayer
const Idioma = preload("res://idioma.gd") # falas dos NPCs em inglês quando o jogador escolhe English
# Interação com os NPCs (como no Quimera): perto de um NPC aparece o botão Falar (balão); tocar num NPC na tela
# faz o herói ir até ele sozinho. Os dois abrem a janela do NPC: o nome, a fala e o que dá para fazer com ele
# (vender itens, comprar, forja, missão, cura, resetar a build...). O que cada um oferece vem de "acoes"
# em shared/dados.js (MAPA_CLAREIRA.npcs, copiado para dados/mundo.json). Online quem decide é o servidor:
# a janela só manda "falar" ({npc, conversa}) ou abre o menu do personagem na aba certa (vender manda "item").

const Menu = preload("res://menu.gd")
const Aparencia = preload("res://aparencia.gd")
const VisualNpc = preload("res://visual_npc.gd")
const PERTO := 3.0 # metros para o botão aparecer (o servidor responde até 3,2)
const CHEGOU := 2.2 # andando sozinho: para a esta distância e abre a janela

# o que aparece na janela para cada ação de "acoes": texto e ícone
const ACOES := {
	"comprar": ["Comprar", "loja"],
	"vender": ["Vender itens", "it_ouro"],
	# "forja" e "alfaiate" saíram (André 2026-11-17, remoção aprovada): NPC não cria nada; bigorna, forninho e bancada ficam no mundo
	"consertar": ["Consertar", "cs_bigorna"], # durabilidade (penalidade de morte, André 2026-11-05)
	"habilidades": ["Habilidades", "basico"],
	"missao": ["Missão", "it_tomo"],
	"cura": ["Curar", "cura"],
	"resetar": ["Resetar build", "desfazer"],
	"passe": ["Fazer passe da caverna", "it_passe_caverna"], # Gaspar, na boca da Caverna da Montanha (2026-11-06)
	"pack": ["Packs (fazer e entregar)", "it_pack"], # mercadores de pack (FASE 1, transporte.gd)
	"alquimia": ["Sintetizar catalisador", "it_selo_epico"], # Mirela, a alquimista (André 2026-11-09)
	"leilao": ["Leilão (comprar e vender)", "negociar"], # Otávio, na Casa do Comércio do Rio Claro (história v2, Entrega 3)
	"guilda": ["Contratos da Guilda", "it_tomo"],
	"recrutar": ["Recrutar soldados", "eq_capa"], # Recrutador do clã (André 2026-11-22, shared/cla.js) # Brenda, Guilda dos Aventureiros no Rio Claro (André 2026-11-18)
	# Cecília, a amiga (shared/amiga.js, André 2026-11-09): o servidor decide o que ela responde
	"amiga_casa": ["Como vai a casa?", "lote"],
	"amiga_ajuda": ["Precisa de ajuda?", "falar"],
	"amiga_time": ["Chamar para o time", "basico"],
	"amiga_sair": ["Sair do time", "desfazer"],
	"amiga_dungeon": ["Vamos na caverna?", "it_passe_caverna"],
	"amiga_troca": ["Quer trocar itens?", "it_ouro"],
	"amiga_equip": ["Ver equipamento", "basico"],
}
const AMIGA_JANELA := false # a janela de conversa com botões de fala da Cecília/Dario (desligada a pedido do André, 2026-11-13)
# Conversa por opções (André 2026-11-19, sem IA): o botão de ação perto da Cecília/Dario abre esta janela com as opções
# que o servidor manda (shared/amiga.js opcoesAmiga); no time, tocar no nome dele no painel do time abre de longe.
# Tocar no corpo continua abrindo o cartão de jogador (troca.gd), que ganhou o botão "Conversar".
const AMIGA_OPCOES := false # André 2026-11-19: "a gente esquece tudo que a gente falou": Cecília e Dario iguais a jogador (cartão + chat com IA); o menu de perguntas fica guardado, desligado
var _amiga_menu := "inicio" # o menu que está na tela (o servidor confere a opção nele)
const AMIGA_BOTOES := ["amiga_casa", "amiga_ajuda", "amiga_time", "amiga_dungeon", "amiga_troca", "amiga_equip"]
var _amiga := {} # id -> a Cecília ou o Dario vistos como NPC da janela (o corpo vem do online.gd, como outro jogador)
var _amiga_pedido = null # o que ela pediu ({k, n, nome}): aparece o botão Dar
var _amiga_time := false # ela está no meu time: o botão vira "Sair do time" (fase 2)

var m # main.gd
var raiz: Control
var caixa_ui: PanelContainer
var nome_ui: Label
var papel_ui: Label
var fala_ui: Label
var itens_ui: HBoxContainer # material do passe do Gaspar, em ícones (André 2026-11-06: mostrar os itens, não escrever)
var opcoes: GridContainer
var retrato_ui: TextureRect
var _retratos := {} # id do NPC -> foto do rosto dele (ImageTexture), já pronta
var _retrato_vp := {} # id do NPC -> SubViewport montando o rosto (só na primeira conversa com ele nesta versão)
var npc = null # o NPC com a janela aberta (dicionário de main.npcs)
var ry_antes := 0.0 # o NPC vira para o herói e depois volta
var indo = null # {npc, ate, d, t}: tocou no NPC longe e o herói está indo até ele
var _falas := {} # sem internet: qual fala de cada NPC vem agora
# O mesmo toque que aperta o Falar (hud.gd _input) segue para a interface depois que a janela já abriu: caía no
# fundo escuro (fechava na hora) ou numa opção embaixo do dedo ("Até logo", "Vender"). Por isso a janela às vezes
# "não abria" (André 2026-11-05). Toques que chegam logo depois de abrir são ignorados.
const ESPERA_TOQUE := 400 # ms
var _aberto_ms := 0

func _toque_valido() -> bool:
	return Time.get_ticks_msec() - _aberto_ms >= ESPERA_TOQUE

func _init(principal) -> void:
	m = principal
	layer = 15 # acima da HUD, abaixo do menu do personagem (20)

func _ready() -> void:
	raiz = Control.new()
	raiz.set_anchors_preset(Control.PRESET_FULL_RECT)
	raiz.mouse_filter = Control.MOUSE_FILTER_IGNORE
	raiz.visible = false
	add_child(raiz)
	# fundo escurecido embaixo (a cena continua visível em cima, com o NPC)
	var sombra := ColorRect.new()
	sombra.color = Color(0, 0, 0, 0.35)
	sombra.set_anchors_preset(Control.PRESET_FULL_RECT)
	sombra.gui_input.connect(func(ev): if ((ev is InputEventScreenTouch and ev.pressed) or (ev is InputEventMouseButton and ev.pressed)) and _toque_valido(): fechar())
	raiz.add_child(sombra)
	caixa_ui = PanelContainer.new()
	caixa_ui.add_theme_stylebox_override("panel", Menu.caixa(Menu.FUNDO, Menu.OURO.darkened(0.25), 2, 10, 14))
	caixa_ui.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	caixa_ui.grow_horizontal = Control.GROW_DIRECTION_BOTH
	caixa_ui.grow_vertical = Control.GROW_DIRECTION_BEGIN
	caixa_ui.offset_left = -410
	caixa_ui.offset_right = 410
	caixa_ui.offset_bottom = -18
	raiz.add_child(caixa_ui)
	var lado := HBoxContainer.new()
	lado.add_theme_constant_override("separation", 16)
	caixa_ui.add_child(lado)
	# retrato do NPC (rosto renderizado do modelo dele), redondo com moldura dourada, como o do herói
	var moldura := Control.new()
	moldura.custom_minimum_size = Vector2(96, 96)
	moldura.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	lado.add_child(moldura)
	retrato_ui = TextureRect.new()
	retrato_ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	retrato_ui.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	retrato_ui.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	var sh := Shader.new()
	sh.code = "shader_type canvas_item;\nvoid fragment(){ vec4 c = texture(TEXTURE, UV); float r = length(UV - vec2(0.5)); COLOR = vec4(c.rgb, c.a * (1.0 - smoothstep(0.47, 0.49, r))); }"
	var mat := ShaderMaterial.new()
	mat.shader = sh
	retrato_ui.material = mat
	moldura.add_child(retrato_ui)
	var aro := Panel.new()
	aro.set_anchors_preset(Control.PRESET_FULL_RECT)
	aro.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sa := StyleBoxFlat.new()
	sa.bg_color = Color(0, 0, 0, 0)
	sa.border_color = Color(0.9, 0.75, 0.4)
	sa.set_border_width_all(3)
	sa.set_corner_radius_all(48)
	sa.anti_aliasing = true
	aro.add_theme_stylebox_override("panel", sa)
	moldura.add_child(aro)
	# meio: quem é e o que disse
	var txt := VBoxContainer.new()
	txt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	txt.add_theme_constant_override("separation", 3)
	lado.add_child(txt)
	nome_ui = Menu.rotulo("", 22, Menu.OURO_CLARO)
	txt.add_child(nome_ui)
	papel_ui = Menu.rotulo("", 13, Menu.APAGADO)
	txt.add_child(papel_ui)
	var linha := ColorRect.new()
	linha.color = Menu.BORDA
	linha.custom_minimum_size = Vector2(0, 1)
	txt.add_child(linha)
	fala_ui = Menu.rotulo("", 15, Menu.TEXTO)
	fala_ui.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	fala_ui.custom_minimum_size = Vector2(250, 0)
	fala_ui.visible = false # André 2026-11-18: a fala sai da janela de opções e aparece em cima dela (missao_fala.gd fala_npc)
	txt.add_child(fala_ui)
	itens_ui = HBoxContainer.new()
	itens_ui.add_theme_constant_override("separation", 8)
	itens_ui.visible = false
	txt.add_child(itens_ui)
	# direita: o que dá para fazer, em duas colunas (a janela fica baixa, uns 170 px)
	opcoes = GridContainer.new()
	opcoes.columns = 2
	opcoes.add_theme_constant_override("h_separation", 6)
	opcoes.add_theme_constant_override("v_separation", 6)
	opcoes.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	lado.add_child(opcoes)

func aberto() -> bool:
	return raiz != null and raiz.visible

# o NPC mais perto (até "metros"), ou null
func npc_perto(metros := PERTO):
	if m.heroi == null:
		return null
	var achou = null
	var md := metros
	for n in _com_amiga():
		var d := _dist(n)
		if d < md and abs(n.no.position.y - m.heroi.position.y) < 2.0:
			md = d
			achou = n
	return achou

func _dist(n: Dictionary) -> float: # folga: o totem é largo (conta da beira da pedra)
	return Vector2(n.no.position.x - m.heroi.position.x, n.no.position.z - m.heroi.position.z).length() - float(n.get("folga", 0.0))

# quem o Falar da HUD abre: o NPC da missão, se ele está no alcance; senão o mais perto (André 2026-11-15: com dois NPCs
# juntos, o Falar abria o vizinho e o balão piscava no NPC errado)
func npc_falar():
	var achou = npc_perto()
	if achou == null or m.guia == null:
		return achou
	var id: String = m.guia.npc_da_etapa(m.P.hist_info)
	if id == "" or str(achou.get("id", "")) == id:
		return achou
	for n in _com_amiga():
		if str(n.get("id", "")) == id and _dist(n) < PERTO and abs(n.no.position.y - m.heroi.position.y) < 2.0:
			return n
	return achou

# botão Falar da HUD
func tocar_botao() -> void:
	var n = npc_falar()
	if n != null:
		abrir(n)

# toque rápido na tela (sem arrastar): se foi num NPC, abre a janela (perto) ou vai até ele (longe)
func tocou_tela(pos: Vector2) -> void:
	if aberto() or m.menu.aberto() or m.h.morto > 0.0 or m.camera == null:
		return
	var achou = null
	var md := 1e9
	for n in _com_amiga(false):
		var d := _dist(n)
		if d > 35.0:
			continue
		var pe: Vector3 = n.no.position
		var cabeca: Vector3 = pe + Vector3.UP * 1.75
		if m.camera.is_position_behind(pe) or m.camera.is_position_behind(cabeca):
			continue
		var a: Vector2 = m.camera.unproject_position(pe)
		var b: Vector2 = m.camera.unproject_position(cabeca)
		var largura: float = max(34.0, (a.y - b.y) * 0.3) # meio corpo para cada lado (longe fica fácil de acertar)
		if pos.y < b.y - 14.0 or pos.y > a.y + 14.0 or abs(pos.x - lerp(a.x, b.x, 0.5)) > largura:
			continue
		if d < md:
			md = d
			achou = n
	if achou == null:
		return
	if md <= PERTO:
		abrir(achou)
		return
	indo = {"npc": achou, "ate": m.tempo + 3.0 + md / 3.0, "d": md, "t": m.tempo}
	m.hud.aviso("Indo até %s" % _curto(achou))

# os NPCs da vila e, para o dono dela, a Cecília (um jogador do servidor com bot: o corpo é o do online.gd)
func _com_amiga(falar := true) -> Array:
	var l: Array = m.npcs
	if m.totem: # totens de teleporte (totem.gd): a pedra abre a janela como um NPC
		l = l + m.totem.como_npcs()
	if m.get("base_cla") and m.on(): # a porta da Casa do Governador de cada cidade (comércio entre cidades)
		l = l + m.base_cla.como_npcs()
	if not m.on():
		return l
	if not AMIGA_JANELA and not (AMIGA_OPCOES and falar): # o toque no corpo fica com o cartão (troca.gd) # André 2026-11-13: Cecília e Dario são como jogadores (cartão do troca.gd + chat), sem botões que falam
		return l
	for aid in m.online.amiga_ids: # a Cecília e o Dario (André 2026-11-11)
		var a = _amiga_npc(str(aid))
		if a != null:
			l = l + [a]
	return l

func _amiga_npc(aid: String):
	var o = m.online.outros.get(aid)
	if o == null or not is_instance_valid(o.get("no")) or not o.no.visible:
		return null
	if not _amiga.has(aid):
		_amiga[aid] = {"id": aid, "nome": "%s, %s" % [str(o.get("nome", "Cecília")), str(m.online.amiga_papeis.get(aid, "a guerreira"))], "funcao": "amiga", "amiga": true,
			"acoes": [], "falas": [], "modelo": str(o.get("visual", "victoria")), "aparencia": {}, "info": {"roupa": str(o.get("roupa", ""))}}
	var a: Dictionary = _amiga[aid]
	a.no = o.no
	if a.aparencia.is_empty() and o.get("ap", "") != "": # as cores (as mesmas do corpo no mundo), para o retrato
		var ap = JSON.parse_string(str(o.ap))
		if ap is Dictionary:
			a.aparencia = Aparencia.valida(ap, m.P.dados.criador)
	return a

# botões da conversa com a Cecília (o Dar aparece quando ela pediu alguma coisa)
func _botoes_amiga() -> void:
	for c in opcoes.get_children():
		opcoes.remove_child(c)
		c.queue_free()
	var nid: String = str(npc.id) if npc != null else "" # qual amigo: Cecília ou Dario (o servidor responde com a cabeça dele)
	if _amiga_pedido is Dictionary:
		var p: Dictionary = _amiga_pedido
		opcoes.add_child(_opcao("Dar %d %s" % [int(p.n), str(p.nome).to_lower()], "it_" + str(p.k), func(): m.rede("amiga", {"acao": "dar", "id": nid})))
	for a0 in AMIGA_BOTOES:
		var a: String = "amiga_sair" if a0 == "amiga_time" and _amiga_time else a0
		var acao: String = a.trim_prefix("amiga_")
		if a == "amiga_equip": # ver o equipamento dela (o mesmo de qualquer jogador, troca.gd)
			opcoes.add_child(_opcao(ACOES[a][0], ACOES[a][1], func(): fechar(); m.troca.pedir_equip(nid)))
			continue
		opcoes.add_child(_opcao(ACOES[a][0], ACOES[a][1], func(): m.rede("amiga", {"acao": acao, "id": nid})))
	opcoes.add_child(_opcao("Até logo", "sair", func(): m.rede("amiga", {"acao": "tchau", "id": nid}); fechar()))

# para onde o herói anda sozinho (main.direcao_joystick), ou zero
func direcao_auto() -> Vector3:
	if indo == null:
		return Vector3.ZERO
	var d: Vector3 = indo.npc.no.position - m.heroi.position
	d.y = 0
	return d.normalized() * (1.0 if d.length() > 6.0 else 0.55) # longe corre, perto anda

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:conversa", us_parte)
		if us_parte >= 1000:
			L_parte.ev("conversa", t0_parte)

func _process_parte(dt: float) -> void:
	if m.heroi == null:
		return
	_fala_fora()
	if indo != null:
		var d := _dist(indo.npc)
		if m.hud.mover.length() > 0.15 or m.tempo > indo.ate or not m.acao.is_empty() or m.h.morto > 0.0 or m.menu.aberto():
			indo = null # mexeu no joystick, fez outra coisa ou não chegou
		elif d <= CHEGOU:
			var n = indo.npc
			indo = null
			abrir(n, false)
		elif m.tempo - indo.t > 1.2: # a cada 1,2 s precisa ter chegado mais perto (casa ou pedra no meio)
			if d > indo.d - 0.4:
				m.hud.aviso("Não achei caminho até %s" % _curto(indo.npc))
				indo = null
			else:
				indo.d = d
				indo.t = m.tempo
	_reabrir()
	if npc != null and not is_same(m.P.hist_info, _hi_visto): # chegou progresso novo com a janela aberta
		_botao_missao()
	if npc != null and npc.get("longe", false): # conversa de longe pelo painel do time: fecha se ele sair do time
		if m.h.morto > 0.0 or not (m.amigos and m.amigos.no_meu_time(str(npc.id))):
			fechar()
	elif npc != null:
		# o NPC vira para o herói enquanto conversa e volta para onde olhava depois
		var alvo: float = atan2(m.heroi.position.x - npc.no.position.x, m.heroi.position.z - npc.no.position.z)
		if npc.funcao != "totem": # a pedra não vira
			npc.no.rotation.y = lerp_angle(npc.no.rotation.y, alvo, min(1.0, dt * 6.0))
		if _dist(npc) > 4.5 or m.h.morto > 0.0:
			fechar()
	for n in m.npcs:
		if n != npc and n.has("ry0"):
			n.no.rotation.y = lerp_angle(n.no.rotation.y, float(n.ry0), min(1.0, dt * 3.0))

# "Tomás, o ferreiro" -> "Tomás"
func _curto(n: Dictionary) -> String:
	return str(n.get("nome", "")).get_slice(",", 0)

# toque = a janela abriu por um toque agora (botão Falar, toque no NPC perto): os toques dos primeiros ESPERA_TOQUE ms
# são ignorados. Abrindo sozinha (chegou andando, o Ir da missão chegou) não tem toque nenhum para filtrar: antes o
# primeiro toque em "Missão" logo que a janela aparecia era jogado fora e precisava tocar de novo (robô das missões).
func abrir(n: Dictionary, toque := true) -> void:
	if m.menu.aberto():
		return
	var t0 := Time.get_ticks_usec() # quanto a conversa leva para abrir no celular (lentidao.gd, aba "npc:<id>")
	_abrir(n, toque)
	if m.lentidao and raiz.visible:
		m.lentidao.menu_aberto("npc:" + str(n.get("id", "")), t0, opcoes.get_child_count())

func _abrir(n: Dictionary, toque: bool) -> void:
	indo = null
	if n.funcao == "totem" and m.minimapa: # totem de teleporte (André 2026-11-11): abre o mapa mundi com os totens acesos
		m.minimapa.abrir_totem(n.totem)
		m.sons.tocar("q_anel_1", -14.0)
		return
	if (n.funcao == "cidade" or n.funcao == "cavalo") and m.get("base_cla"): # Casa do Governador (comércio entre cidades, base_cla.gd opcoes_cidade) e o tratador do Estábulo
		_janela_cidade(n)
		return
	if n.funcao == "mural": # mural da Guilda (André 2026-11-18): abre direto a aba Guilda da janela de Missões
		if not _liga("ligaGuilda"):
			m.hud.aviso(Idioma.frase("A Guilda está fechada por enquanto: as missões vão voltar de um jeito novo"))
			return
		m.menu.abrir("guilda")
		m.sons.tocar("q_anel_1", -14.0)
		return
	if m.trabalho.coletando != null:
		m.trabalho.parar(true)
	npc = n
	if not n.has("ry0"):
		n.ry0 = n.no.rotation.y
	# o herói vira para o NPC
	var ry: float = atan2(n.no.position.x - m.heroi.position.x, n.no.position.z - m.heroi.position.z)
	m.mov.ry = ry
	m.mov.ry_mira = null
	m.heroi.rotation.y = ry
	var nome := str(n.get("nome", ""))
	nome_ui.text = nome.get_slice(",", 0)
	var papel := nome.get_slice(",", 1).strip_edges() if nome.contains(",") else ""
	papel_ui.text = Idioma.frase((papel.substr(0, 1).to_upper() + papel.substr(1)) if papel != "" else "") # "O ferreiro"
	var falas: Array = n.get("falas", [])
	fala_ui.text = str(falas[0]) if falas.size() > 0 else "..."
	if n.funcao == "loja":
		fala_ui.text = Idioma.frase("Dá uma olhada no que eu tenho. E se quiser vender algo, eu compro.")
	elif n.funcao == "passe": # o Gaspar mostra o material do passe em ícones, com quanto você já tem
		fala_ui.text = Idioma.frase(_fala_passe())
	elif n.funcao == "pack" and m.transporte: # mercador de pack: material, quanto paga em cada um e o que dá para entregar
		fala_ui.text = Idioma.frase(m.transporte.opcoes_mercador(n)[0])
	elif n.funcao == "alquimia":
		fala_ui.text = Idioma.frase("Traga catalisadores fracos e ouro, que eu faço um mais forte. Até o Lendário.")
	elif n.funcao == "resetar" and falas.size() > 0:
		fala_ui.text = Idioma.frase("%s Custa %d de ouro." % [falas[0], m.custo_reset()])
	_itens_passe(n.funcao == "passe" or (n.funcao == "pack" and m.transporte != null))
	if n.funcao == "totem": # totem de teleporte: os destinos com a taxa no lugar das opções
		_destinos_totem(n)
		retrato_ui.texture = Menu.icone_tex("salto_arcano")
		retrato_ui.modulate = Color("8fe2ff") # o traço branco do ícone fica azul das runas
		_aberto_ms = Time.get_ticks_msec() if toque else -ESPERA_TOQUE
		raiz.visible = true
		m.hud.bloqueado = true
		m.hud.esconder_combate = true
		m.cam.olhar_conversa(m.heroi.position, n.no.position)
		m.sons.tocar("q_anel_1", -14.0)
		return
	if n.get("amiga", false): # Cecília: o servidor responde (shared/amiga.js) e os botões são os dela
		fala_ui.text = "..."
		_amiga_pedido = null # o pedido e o time são de cada amigo: a resposta do servidor traz os deste
		_amiga_time = false
		n.longe = false
		if AMIGA_OPCOES: # as opções chegam com a primeira fala dele (fala())
			_amiga_menu = "inicio"
			for c in opcoes.get_children():
				opcoes.remove_child(c)
				c.queue_free()
			m.rede("amiga", {"acao": "menu", "id": str(n.id)})
		else:
			m.rede("amiga", {"acao": "oi", "id": str(n.id)})
			_botoes_amiga()
	for c in (opcoes.get_children() if not n.get("amiga", false) else []):
		opcoes.remove_child(c)
		c.queue_free()
	# história v2 (André 2026-11-11): o NPC com quem a missão principal quer falar agora ganha o botão da missão, primeiro
	_btn_missao = null
	_botao_missao()
	for a in (n.get("acoes", []) if not n.get("amiga", false) else []):
		if not ACOES.has(a):
			continue
		var t: String = ACOES[a][0]
		if (a == "missao" and not _liga("liga")) or (a == "guilda" and not _liga("ligaGuilda")):
			continue # missões desligadas (André 2026-11-27, MISSOES_LIGA em shared/dados.js)
		if a == "missao" and str(n.get("missao", "")) != "":
			t = "Missão: %s" % n.missao
		elif a == "consertar":
			var custo: int = m.P.custo_conserto_tudo()
			t = ("Consertar · %d ouro" % custo) if custo > 0 else "Consertar (tudo inteiro)"
		if a == "pack" and m.transporte: # mercador de pack: "Criar pack" e "Entregar pack" separados (André 2026-11-12)
			_botoes_pack(n)
			continue
		opcoes.add_child(_opcao(t, ACOES[a][1], func(): escolher(a)))
	if not n.get("amiga", false):
		if not n.get("cid", false): # o ferreiro e o vendedor da cidade não têm conversa no servidor
			opcoes.add_child(_opcao("Conversar", "falar", func(): escolher("conversar")))
		opcoes.add_child(_opcao("Até logo", "sair", fechar))
	retrato_ui.texture = _retrato(n)
	_ultimo_retrato = str(n.id)
	retrato_ui.modulate = Color.WHITE
	_aberto_ms = Time.get_ticks_msec() if toque else -ESPERA_TOQUE
	raiz.visible = true
	m.hud.bloqueado = true
	m.hud.esconder_combate = true
	m.cam.olhar_conversa(m.heroi.position, n.no.position)
	m.sons.tocar("pano", -10.0)

# O botão "Missão: ..." (história v2) acompanha o servidor com a janela aberta: o progresso que chega um instante
# depois de abrir (subiu de nível, terminou a etapa lá fora, rede lenta) faz o botão aparecer ou sumir na hora. Antes
# ele só mudava fechando e abrindo a janela de novo (robô das missões, André 2026-11-12).
var _btn_missao: Button = null
var _hi_visto = null # o hist_info que o botão já mostra (progresso.gd troca o dicionário a cada pacote)
func _quer_missao() -> String:
	if npc == null or npc.get("amiga", false) or npc.funcao == "totem" or not m.on():
		return ""
	var hi: Dictionary = m.P.hist_info
	return "Missão: %s" % str(hi.get("nome", "")) if str(hi.get("npc", "")) == str(npc.id) else ""

func _botao_missao() -> void:
	_hi_visto = m.P.hist_info
	var t := _quer_missao()
	if _btn_missao != null and (not is_instance_valid(_btn_missao) or _btn_missao.is_queued_for_deletion() or _btn_missao.get_parent() != opcoes):
		_btn_missao = null
	if t == "":
		if _btn_missao != null:
			opcoes.remove_child(_btn_missao)
			_btn_missao.queue_free()
			_btn_missao = null
		return
	if _btn_missao == null:
		_btn_missao = _opcao(t, "it_tomo", func(): escolher("historia"))
		opcoes.add_child(_btn_missao)
		opcoes.move_child(_btn_missao, 0)
	elif _btn_missao.text != t:
		_btn_missao.set_meta("pt", t) # o guia das missões acha o botão pelo texto em português
		_btn_missao.text = Idioma.frase(str(_btn_missao.get_meta("pt")))

# Depois do toque em "Missão" a janela fecha (André 2026-11-12). Se a resposta do servidor deixa a próxima conversa com
# o mesmo NPC (entregou e ele já tem a próxima missão; aceitou e a etapa é entregar a ele), a janela volta sozinha com o
# botão, em vez de pedir Ir e Missão de novo. Só se o progresso mudou (o "Ainda falta" fica só no aviso).
var _depois: Dictionary = {}
var _depois_fala := {} # npc -> o que ele respondeu com a janela fechada (aparece quando ela reabre)
const REABRE := 2.5 # s esperando a resposta

func _reabrir() -> void:
	if _depois.is_empty():
		return
	var n: Dictionary = _depois.n
	if m.tempo > float(_depois.ate) or aberto() or m.h.morto > 0.0 or not is_instance_valid(n.get("no")):
		_depois = {}
		return
	if m.menu.aberto() or (m.cinematica and m.cinematica.ativa):
		return # espera a cena ou o menu (até REABRE)
	if m.missao_fala and m.missao_fala.aberto(): # o jogador está lendo a fala da missão: reabre depois do Ok
		_depois.ate = m.tempo + REABRE
		return
	var hi: Dictionary = m.P.hist_info
	if JSON.stringify(hi) == str(_depois.hi):
		return # a resposta ainda não chegou
	_depois = {}
	var t := str(_depois_fala.get(str(n.id), ""))
	_depois_fala.clear()
	if str(hi.get("npc", "")) == str(n.id) and _dist(n) <= 4.0:
		abrir(n, false)
		if t != "":
			fala_ui.text = Idioma.frase(t)

# a fala do NPC (fala_ui, escondido) aparece fora da janela de opções, em cima dela (missao_fala.gd fala_npc)
var _fala_vista := ""
func _fala_fora() -> void:
	if raiz == null or not raiz.visible or npc == null or m.missao_fala == null:
		return
	if fala_ui.text == _fala_vista:
		return
	if m.missao_fala.aberto() and not m.missao_fala._da_janela:
		return # a fala da missão está aberta: ela tem a vez
	if caixa_ui.size.y < 40.0:
		return # a janela ainda não tem tamanho (o primeiro quadro depois de abrir)
	_fala_vista = fala_ui.text
	m.missao_fala.fala_npc(npc, _fala_vista, caixa_ui.size.y)

func fechar() -> void:
	if raiz == null or not raiz.visible:
		return
	raiz.visible = false
	_fala_vista = ""
	if m.missao_fala:
		m.missao_fala.fechar_npc()
	if npc != null and _retrato_vp.has(npc.id): # a cena do retrato some; fica a foto
		var vp: SubViewport = _retrato_vp[npc.id]
		_retrato_vp.erase(npc.id)
		if _retratos.has(npc.id):
			vp.queue_free()
		else: # fechou antes de a foto sair: a cena fica guardada parada e tira a foto na próxima conversa
			vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
			_retrato_vp[npc.id] = vp
	npc = null
	m.hud.esconder_combate = false
	m.cam.soltar_conversa()
	if not m.menu.aberto():
		m.hud.bloqueado = false

# os botões do mercador de pack (transporte.gd opcoes_mercador): apagado = aparece mas não acende
var _pack_estado := "" # textos e acesos dos botões que estão na janela: só refaz quando muda
func _botoes_pack(n: Dictionary) -> void:
	var r: Array = m.transporte.opcoes_mercador(n)
	var est := ""
	for o in r[1]:
		var fn: Callable = o[2]
		var aceso: bool = o[3] if o.size() > 3 else true
		var b := _opcao(str(o[0]), str(o[1]), func(): fn.call(); if aceso: fechar()) # André 2026-11-21: escolheu a ação, a janela fecha (apagado só avisa e fica)
		b.disabled = not aceso
		if not aceso:
			b.modulate = Color(1, 1, 1, 0.7)
		opcoes.add_child(b)
		est += "%s|%s;" % [o[0], aceso]
	_pack_estado = est

# o progresso chegou (pack feito, entregue, material mudou): refaz o material e os botões se a janela do mercador está aberta
func atualizar_pack() -> void:
	if not raiz.visible or not (npc is Dictionary) or npc.get("funcao", "") != "pack" or not m.transporte:
		return
	_itens_passe(true)
	var r: Array = m.transporte.opcoes_mercador(npc)
	var est := ""
	for o in r[1]:
		est += "%s|%s;" % [o[0], o[3] if o.size() > 3 else true]
	if est != _pack_estado:
		escolher("pack")

func _opcao(t: String, ic: String, fn: Callable) -> Button:
	var b := Button.new()
	b.set_meta("pt", t) # o guia das missões acha o botão pelo texto em português
	b.text = Idioma.frase(str(b.get_meta("pt")))
	b.focus_mode = Control.FOCUS_NONE
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.custom_minimum_size = Vector2(196, 36)
	b.add_theme_font_size_override("font_size", 15)
	b.add_theme_constant_override("icon_max_width", 22)
	b.add_theme_constant_override("h_separation", 10)
	if ic != "":
		b.icon = Menu.icone_tex(ic)
	Menu.estilo_botao(b, false)
	b.pressed.connect(func(): if _toque_valido(): fn.call())
	return b

# uma opção da janela
func escolher(a: String) -> void:
	if npc == null:
		return
	var n: Dictionary = npc
	match a:
		"comprar":
			fechar()
			m.menu.abrir("loja")
		"vender": # André 2026-11-25 (remoção aprovada do Vender vários): abre a mochila; toque no item para vender
			fechar()
			m.menu.abrir("mochila")
			m.hud.aviso("%s compra: toque no item para vender" % _curto(n))
		"habilidades":
			fechar()
			m.menu.abrir("habilidades")
		"consertar": # André 2026-11-18: abre a janela do conserto por cima do equipamento: Consertar tudo ou só a peça
			# que quiser (cada uma inteira ou nada; online o servidor confere e cobra). Antes consertava tudo direto daqui.
			var custo: int = m.P.custo_conserto_tudo()
			if custo <= 0:
				fala_ui.text = Idioma.frase("Seu equipamento está inteiro. Volte quando ele apanhar lá fora.")
			else:
				fechar()
				m.menu.abrir("mochila")
				m.menu.abrir_conserto()
				return
			_atualizar_consertar()
		"pack": # FASE 1: as opções do mercador (fazer o pack, entregar o das costas, do carrinho ou do porão)
			var r: Array = m.transporte.opcoes_mercador(n)
			fala_ui.text = Idioma.frase(r[0])
			_itens_passe(true) # o material do pack em ícones com tem/precisa (refaz depois de fazer/entregar)
			for c in opcoes.get_children():
				opcoes.remove_child(c)
				c.queue_free()
			_btn_missao = null
			_botao_missao()
			_botoes_pack(n)
			opcoes.add_child(_opcao("Conversar", "falar", func(): escolher("conversar")))
			opcoes.add_child(_opcao("Até logo", "sair", fechar))
		"pack_volta": # depois de fazer/entregar, a lista refaz quando o servidor responde (o progresso chega um instante depois)
			await get_tree().create_timer(0.5).timeout
			if npc == n:
				escolher("pack")
		"leilao": # Otávio: a janela da Casa do Comércio abre quando o servidor responde (leilao_ui.gd)
			if not m.on():
				fala_ui.text = Idioma.frase("Sem conexão com o servidor o leilão fica fechado. Volte depois.")
			else:
				m.leilao.pedir({"acao": "ver"})
		"alquimia": # Mirela: a lista de sínteses (Selo e Runa, Épico e Lendário) no lugar das opções
			_lista_alquimia(n)
		"alquimia_volta": # depois de sintetizar, refaz a lista quando o servidor responde (mochila e ouro chegam depois)
			await get_tree().create_timer(0.6).timeout
			if npc == n:
				_lista_alquimia(n, false)
		"passe": # faz um passe com o material dos monstros (o servidor confere e gasta; a resposta chega em fala())
			if not m.on():
				fala_ui.text = Idioma.frase("Sem conexão com o servidor eu não posso fazer o passe. Volte depois.")
			elif _falta_passe() != "":
				fala_ui.text = Idioma.frase("Ainda falta o que está em vermelho. Os monstros carregam isso, é só caçar.")
			else:
				m.rede("item", {"acao": "fazer_passe"})
				m.sons.tocar("forja", -6.0)
				fechar() # André 2026-11-21: escolheu, fecha; a resposta do servidor vira aviso na tela (online.gd)
		"resetar":
			fechar()
			if m.on():
				m.rede("falar", {"npc": n.id}) # ele responde com o preço e a janela de confirmar abre (online.gd "fala")
			else:
				m.menu.perguntar_reset(m.custo_reset())
		"historia": # missão principal: aceitar, cumprir a etapa de falar ou entregar (o servidor responde em fala())
			m.rede("falar", {"npc": n.id, "missao": true})
			m.sons.tocar("q_anel_1", -14.0)
			_missao_iniciada()
		"missao", "cura":
			if m.on():
				m.rede("falar", {"npc": n.id}) # a resposta chega em fala()
				if a == "missao":
					_missao_iniciada()
				else:
					fechar() # cura: escolheu, fecha (a resposta vira aviso)
			elif a == "cura":
				m.h.vida = m.P.st.vidaMax
				m.h.mana = m.P.st.manaMax
				m.fx.cura(m.heroi)
				fala_ui.text = Idioma.frase("Pronto, novinho em folha. Vá com cuidado lá fora.")
				fechar()
			else:
				fala_ui.text = Idioma.frase("As missões só valem online (o progresso fica na sua conta).")
		"guilda": # Brenda: a aba Guilda da janela de Missões (contratos, rank e Prova)
			fechar()
			m.menu.abrir("guilda")
		"recrutar": # Recrutador: a aba Clã com os 3 níveis de recruta (perto dele dá para contratar)
			fechar()
			m.menu.abrir("cla")
		"conversar":
			if m.on():
				m.rede("falar", {"npc": n.id, "conversa": true})
			else:
				var falas: Array = n.get("falas", [])
				if falas.size() > 0:
					var i: int = (int(_falas.get(n.id, 0)) + 1) % falas.size()
					_falas[n.id] = i
					fala_ui.text = Idioma.frase(str(falas[i]))

# André 2026-11-12: "iniciar a missão, fecha, já aparece a barrinha lá". Tocou na missão: a janela do NPC fecha na hora
# (antes ficava aberta e tocar de novo travava), a resposta do NPC vira aviso na tela (online.gd "fala") e a barrinha da
# missão ativa (missao_ativa.gd) pisca para mostrar onde está o "Ir".
func _missao_iniciada() -> void:
	if npc != null:
		_depois = {"n": npc, "hi": JSON.stringify(m.P.hist_info), "ate": m.tempo + REABRE}
		_depois_fala.clear()
	fechar()
	if m.missao_ativa != null:
		m.missao_ativa.destacar()

# Totem de teleporte (André 2026-11-10, totem.gd): os outros totens, cada um com a taxa; o que ainda não foi visitado
# a pé aparece trancado. Tocar num destino fecha a janela e começa a viagem (volta_vila.gd pedir_totem).
# a janela da Casa do Governador: a fala do Tesoureiro e os botões de fazer/vender carga (a janela fecha ao escolher)
func _janela_cidade(n: Dictionary) -> void:
	npc = n
	var r: Array = m.base_cla.opcoes_cidade(n)
	nome_ui.text = str(n.get("nome", "")).get_slice(",", 0)
	papel_ui.text = str(n.get("nome", "")).get_slice(",", 1).strip_edges()
	fala_ui.text = Idioma.frase(str(r[0]))
	_itens_passe(false)
	for c in opcoes.get_children():
		opcoes.remove_child(c)
		c.queue_free()
	for o in r[1]:
		var fn: Callable = o[2]
		var aceso: bool = o[3]
		var b := _opcao(str(o[0]), str(o[1]), func(): fn.call(); if aceso and not n.get("taverna", false): fechar()) # na taverna pede-se mais de um prato
		b.disabled = not aceso
		if not aceso:
			b.modulate = Color(1, 1, 1, 0.7)
		opcoes.add_child(b)
	opcoes.add_child(_opcao("Até logo", "sair", fechar))
	retrato_ui.texture = Menu.icone_tex("pf_mer")
	retrato_ui.modulate = Color.WHITE
	_aberto_ms = -ESPERA_TOQUE
	raiz.visible = true
	m.hud.bloqueado = true
	m.hud.esconder_combate = true
	m.cam.olhar_conversa(m.heroi.position, n.no.position)
	m.sons.tocar("pano", -10.0)

func _destinos_totem(n: Dictionary) -> void:
	var de: Dictionary = n.totem
	var ouro := int(m.P.prog.get("ouro", 0))
	fala_ui.text = Idioma.frase("As runas brilham. Para onde você quer ir? Você tem %d de ouro." % ouro)
	for c in opcoes.get_children():
		opcoes.remove_child(c)
		c.queue_free()
	for t in m.totem.T.lista:
		if str(t.id) == str(de.id):
			continue
		var tt: Dictionary = t
		var ok: bool = m.totem.descoberto(str(t.id))
		var b := _opcao("%s · %d" % [t.nome, m.totem.taxa(t, de)] if ok else "%s (visite a pé)" % t.nome, "salto_arcano" if ok else "cadeado",
func(): _ir_totem(de, tt))
		b.tooltip_text = Idioma.frase(str(t.get("faixa", "")))
		if not ok:
			b.modulate = Color(1, 1, 1, 0.55)
		elif m.totem.taxa(t, de) > ouro:
			b.modulate = Color(1, 0.75, 0.7)
		opcoes.add_child(b)
	opcoes.add_child(_opcao("Até logo", "sair", fechar))

func _ir_totem(de: Dictionary, para: Dictionary) -> void:
	var r: String = m.totem.ir(de, para)
	if r != "":
		fala_ui.text = Idioma.frase(r)

# depois de consertar o botão mostra o preço novo (online o progresso chega um instante depois)
func _atualizar_consertar() -> void:
	await get_tree().create_timer(0.6).timeout
	if npc == null:
		return
	for b in opcoes.get_children():
		if b is Button and str(b.text).begins_with("Consertar"):
			var custo: int = m.P.custo_conserto_tudo()
			b.set_meta("pt", ("Consertar · %d ouro" % custo) if custo > 0 else "Consertar (tudo inteiro)") # o guia das missões acha o botão pelo texto em português
			b.text = Idioma.frase(str(b.get_meta("pt")))

# o servidor respondeu ("fala"): se a janela desse NPC está aberta, a fala aparece nela. true = mostrou aqui
# ---------- conversa por opções (André 2026-11-19) ----------
# Abre a conversa com a Cecília/Dario pelo id dele no online.gd: de perto (cartão "Conversar") ou de longe pelo painel do
# time (amigos.gd). De longe não tem corpo por perto: a janela abre sem virar a câmera.
func abrir_amiga(aid: String) -> void:
	if not m.on() or (m.h != null and m.h.morto > 0.0):
		return
	if m.troca:
		m.troca.esconder_cartao()
	var n = _amiga_npc(aid)
	if n != null and _dist(n) <= 4.5: # de perto: a janela de sempre (vira para ele)
		n.longe = false
		abrir(n)
		return
	var o = m.online.outros.get(aid)
	var nome: String = str(o.get("nome", "")) if o is Dictionary else ""
	if nome == "" and m.amigos:
		for t in m.amigos.time:
			if str(t.get("id", "")) == aid:
				nome = str(t.get("nome", ""))
	if not _amiga.has(aid): # longe: o NPC da janela sem o corpo (retrato pelo visual que o servidor manda)
		_amiga[aid] = {"id": aid, "nome": "%s, %s" % [nome if nome != "" else "Amigo", str(m.online.amiga_papeis.get(aid, ""))], "funcao": "amiga", "amiga": true,
			"acoes": [], "falas": [], "modelo": str(o.get("visual", "victoria")) if o is Dictionary else "victoria", "aparencia": {}, "info": {"roupa": ""}}
	n = _amiga[aid]
	n.longe = true
	if indo != null:
		indo = null
	npc = n
	nome_ui.text = str(n.nome).get_slice(",", 0)
	var papel := str(n.nome).get_slice(",", 1).strip_edges() if str(n.nome).contains(",") else ""
	papel_ui.text = Idioma.frase((papel.substr(0, 1).to_upper() + papel.substr(1)) if papel != "" else "")
	fala_ui.text = "..."
	_itens_passe(false)
	_btn_missao = null
	_amiga_menu = "inicio"
	for c in opcoes.get_children():
		opcoes.remove_child(c)
		c.queue_free()
	retrato_ui.texture = _retratos.get(aid) if _retratos.has(aid) else (_retrato(n) if n.has("no") and is_instance_valid(n.get("no")) else null)
	retrato_ui.modulate = Color.WHITE
	_aberto_ms = -ESPERA_TOQUE
	raiz.visible = true
	m.hud.bloqueado = true
	m.hud.esconder_combate = true
	m.sons.tocar("pano", -10.0)
	m.rede("amiga", {"acao": "menu", "id": aid})

# a fala dele e as próximas opções (texto vazio: só trocou de menu, a fala de antes fica)
func _fala_opcoes(texto: String, ev: Dictionary) -> void:
	if texto != "":
		fala_ui.text = Idioma.frase(texto)
	_amiga_menu = str(ev.get("menu", "inicio"))
	_amiga_time = ev.get("noTime", false) == true
	for c in opcoes.get_children():
		opcoes.remove_child(c)
		c.queue_free()
	var nid := str(npc.id)
	for o in ev.get("opcoes", []):
		var k := str(o.get("id", ""))
		var t := str(o.get("t", ""))
		opcoes.add_child(_opcao(t, _icone_opcao(k), func(): _tocar_opcao(nid, k)))
	if ev.get("fecha", false) == true:
		var quem = npc
		await get_tree().create_timer(1.6).timeout
		if npc == quem:
			fechar()

func _tocar_opcao(nid: String, k: String) -> void:
	if npc == null or str(npc.id) != nid:
		return
	match k:
		"equip": # o equipamento dele: a mesma janela de qualquer jogador (troca.gd)
			fechar()
			m.troca.pedir_equip(nid)
			return
		"seguir": # o herói segue ele até o campo (seguir.gd; o servidor escolhe o campo)
			fechar()
			m.rede("amiga", {"acao": "seguir", "id": nid})
			return
	m.rede("amiga", {"acao": "op", "op": k, "menu": _amiga_menu, "id": nid})
	m.sons.tocar("q_anel_1", -18.0)

const ICONE_OPCAO := {"comandos": "topo_multi", "timeMenu": "marcado", "equip": "eq_corpo", "tchau": "sair", "inicio": "desfazer", "time": "topo_multi",
	"sairTime": "sair", "troca": "troca", "dar": "it_ouro", "foco": "marcado", "atras": "barreira", "recua": "rolar", "livre": "it_espada",
	"seguir": "lobo", "vir": "disparada", "cacar": "it_espada", "pescar": "onda", "minerar": "picareta", "lenha": "it_lenha", "parar": "desfazer",
	"voltar": "topo_vila", "ajuda": "falar", "ondeUpar": "topo_missoes", "missao": "it_tomo", "piada": "falar", "fazendo": "falar"}
func _icone_opcao(k: String) -> String:
	return str(ICONE_OPCAO.get(k, "falar"))

func fala(npc_id: String, texto: String, ev := {}) -> bool:
	if not _depois.is_empty() and str(_depois.n.id) == npc_id:
		_depois_fala[npc_id] = texto
	if npc != null and npc.get("amiga", false) and str(ev.get("quem", "")) == str(npc.id) and ev.has("opcoes"):
		_fala_opcoes(texto, ev) # conversa por opções (André 2026-11-19)
		return true
	if npc == null or str(npc.id) != npc_id:
		return false
	fala_ui.text = Idioma.frase(texto)
	if npc.get("amiga", false): # Cecília: pediu alguma coisa (ou não pede mais) -> o botão Dar aparece ou some
		var p = ev.get("pedido")
		var no_time: bool = ev.get("noTime", false) == true
		if JSON.stringify(p) != JSON.stringify(_amiga_pedido) or no_time != _amiga_time:
			_amiga_pedido = p
			_amiga_time = no_time
			_botoes_amiga()
	if itens_ui.visible:
		_itens_passe(true)
	return true

# rosto do NPC: o modelo dele num palco pequeno (192 px), câmera na altura da cabeça. Fica pronto na
# primeira conversa e só desenha enquanto a janela dele está aberta.
# Retrato em foto (André 2026-11-14, "quando vou comprar semente na Rosa ou falar com o Aldo sempre tem um lag alto"):
# o retrato montava o NPC inteiro numa cena 3D só dele e vestia a roupa na hora da primeira conversa (40 a 94 ms no PC
# na Rosa e no Aldo, fora os shaders da cena). Agora a cena monta só uma vez por NPC e por versão do jogo: depois de
# desenhar, vira uma foto guardada em user://retratos e a cena some. Nas outras conversas (e nas outras vezes que o
# jogo abre) o retrato é só a foto, lida em ~1 ms.
const RETRATOS := "user://retratos"
const RETRATO_VERSAO := 2 # suba quando o retrato mudar de jeito (luz, câmera, fundo)
func _arquivo_retrato(n: Dictionary) -> String:
	# antes ia o número da versão do jogo: toda atualização (várias por dia) refazia todos os retratos. Agora só quando
	# o visual do NPC muda (modelo, cores, roupa) ou quando RETRATO_VERSAO sobe (mudou o jeito de desenhar o retrato)
	var visual := str([n.get("modelo", "vivi"), n.get("aparencia", {}), n.get("info", {})]).hash()
	return "%s/%s_r%d_%d.png" % [RETRATOS, str(n.id).validate_filename(), RETRATO_VERSAO, visual]

# o rosto do NPC para a janela da missão (missao_fala.gd): a foto pronta ou o que a janela dele mostrou por último
func retrato_de(n: Dictionary) -> Texture2D:
	if _retratos.has(n.id):
		return _retratos[n.id]
	return retrato_ui.texture if _ultimo_retrato == str(n.id) else null
var _ultimo_retrato := ""

func _retrato(n: Dictionary) -> Texture2D:
	if _retratos.has(n.id):
		return _retratos[n.id]
	var arq := _arquivo_retrato(n)
	if FileAccess.file_exists(arq):
		var img := Image.load_from_file(arq)
		if img and not img.is_empty():
			_retratos[n.id] = ImageTexture.create_from_image(img)
			return _retratos[n.id]
	if _retrato_vp.has(n.id): # a cena já existe (a conversa fechou antes da foto)
		var vp0: SubViewport = _retrato_vp[n.id]
		vp0.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		_tirar_foto(n, vp0, arq)
		return vp0.get_texture()
	var vp := SubViewport.new()
	vp.size = Vector2i(192, 192)
	vp.own_world_3d = true
	# o mesmo MSAA do mundo (grafico.gd): com 4x a placa montava de novo os shaders de cada pedaço do NPC só para o
	# retrato (1 a 2 s na primeira conversa no Poco X7, robô e lentidão de 2026-11-14)
	vp.msaa_3d = get_viewport().msaa_3d
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(vp)
	var amb := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.16, 0.13, 0.1)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.85, 0.8, 0.72)
	env.ambient_light_energy = 0.7
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	amb.environment = env
	vp.add_child(amb)
	var sol := DirectionalLight3D.new()
	sol.light_energy = 1.1
	sol.rotation = Vector3(-0.5, 0.5, 0)
	vp.add_child(sol)
	var corpo: Node3D = m.modelo(str(n.get("modelo", "vivi")))
	corpo.get_parent().remove_child(corpo)
	vp.add_child(corpo)
	corpo.position = Vector3.ZERO
	corpo.rotation = Vector3.ZERO
	if not (n.get("aparencia", {}) as Dictionary).is_empty(): # mesma pintura do NPC no mundo
		Aparencia.aplicar(corpo, n.aparencia)
	VisualNpc.vestir(corpo, str(n.id), n.get("info", {}))
	var cab := Vector3(0, 1.45, 0)
	var esq: Skeleton3D = m.esqueleto(corpo)
	if esq:
		for i in esq.get_bone_count():
			var nb := esq.get_bone_name(i).to_lower()
			if nb.ends_with("head") or nb == "cabeca":
				cab = esq.get_bone_global_rest(i).origin
				break
	cab *= corpo.scale.y # NPC mais alto ou mais baixo (tinta: escala)
	var c := Camera3D.new()
	c.fov = 30.0
	vp.add_child(c)
	c.position = cab + Vector3(0.12, 0.03, 0.75)
	c.look_at_from_position(c.position, cab + Vector3(0, -0.01, 0))
	_retrato_vp[n.id] = vp
	_tirar_foto(n, vp, arq)
	return vp.get_texture()

# espera a cena desenhar (o corpo já na pose) e guarda a foto; a conversa aberta continua mostrando a cena viva
func _tirar_foto(n: Dictionary, vp: SubViewport, arq: String) -> void:
	var id = n.id
	for i in 3:
		await RenderingServer.frame_post_draw
	if not is_instance_valid(vp) or vp.render_target_update_mode == SubViewport.UPDATE_DISABLED or _retratos.has(id):
		return
	var img := vp.get_texture().get_image()
	if img == null or img.is_empty():
		return
	_retratos[id] = ImageTexture.create_from_image(img)
	DirAccess.make_dir_recursive_absolute(RETRATOS)
	_limpar_retratos_velhos(arq)
	img.save_png(arq)
	if not _retrato_vp.has(id) or (npc != null and npc.id == id):
		return # a conversa com ele continua aberta: a cena some quando fechar
	vp.queue_free()

# fotos de outra versão do jogo não servem mais (a roupa pode ter mudado): saem quando a primeira foto nova é guardada
var _limpou_retratos := false
func _limpar_retratos_velhos(arq: String) -> void:
	if _limpou_retratos:
		return
	_limpou_retratos = true
	var sufixo := "_" + arq.get_file().split("_")[-2] + "_"
	for f in DirAccess.get_files_at(RETRATOS):
		if not f.contains(sufixo):
			DirAccess.remove_absolute(RETRATOS + "/" + f)

# ---------- Gaspar, o guardião da Caverna da Montanha (receita em shared/dados.js CAVERNA_DUNGEON.passe) ----------
func _receita_passe() -> Dictionary:
	var dg = m.mundo.get("dungeon")
	return dg.passe if dg != null else {}

func _tenho(k: String) -> int:
	var n := 0
	for it in m.P.prog.mochila:
		if it is Dictionary and str(it.get("k", "")) == k and not it.has("h"):
			n += int(it.get("n", 1))
	return n

func _nome_item(k: String) -> String:
	return str(m.P.dados.itens.get(k, {}).get("nome", k))

func _falta_passe() -> String:
	var l := []
	var r := _receita_passe()
	for k in r:
		var falta := int(r[k]) - _tenho(k)
		if falta > 0:
			l.append("%d %s" % [falta, _nome_item(k)])
	return ", ".join(l)

func _fala_passe() -> String:
	return "Ninguém passa do selo sem passe. Traga isto e eu faço um. Cada passe abre o selo uma vez."

# os itens do passe em ícones: cada um com "tem/precisa" (verde quando já tem tudo, vermelho quando falta), uma seta
# e o passe que sai. Os mercadores de pack usam o mesmo desenho (André 2026-11-12): o material do pack dele e o pack.
func _itens_passe(mostrar: bool) -> void:
	for c in itens_ui.get_children():
		itens_ui.remove_child(c)
		c.queue_free()
	itens_ui.visible = mostrar
	if not mostrar:
		return
	var de_pack: bool = npc != null and npc.get("funcao", "") == "pack" and m.transporte != null
	var pk: Dictionary = m.transporte.receita_mercador(npc) if de_pack else {}
	var r: Dictionary = pk.get("custo", {}) if de_pack else _receita_passe()
	# no mercador o fala tem a lista de preços (comprida): os ícones vão logo acima dela; no Gaspar ficam embaixo
	var caixa_txt := itens_ui.get_parent()
	caixa_txt.move_child(itens_ui, mini(fala_ui.get_index(), itens_ui.get_index()) if de_pack else caixa_txt.get_child_count() - 1)
	if r.is_empty():
		itens_ui.visible = false
		return
	for k in r:
		var tem := _tenho(k)
		var precisa := int(r[k])
		itens_ui.add_child(_slot_item(k, "%d/%d" % [mini(tem, 99), precisa], Menu.VERDE if tem >= precisa else Color(0.92, 0.38, 0.32)))
	var seta := Menu.rotulo("›", 26, Menu.OURO_CLARO)
	seta.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	itens_ui.add_child(seta)
	if de_pack:
		itens_ui.add_child(_slot_item("pack", "x1", Menu.OURO_CLARO, str(pk.get("nome", "Pack"))))
		_destinos_pack()
	else:
		itens_ui.add_child(_slot_item("passe_caverna", "x%d" % _tenho("passe_caverna"), Menu.OURO_CLARO))

# André 2026-12-02: quanto cada mercador paga agora pelo pack feito aqui, em cartões (ícone de ouro, valor e queda), sem lista
# de texto. A queda (vermelha) é a do mercado cheio para você (todos os packs que você entregou, em qualquer mercador) (shared/transporte.js mercadoK).
var destinos_ui: HFlowContainer
func _destinos_pack() -> void:
	if destinos_ui == null:
		destinos_ui = HFlowContainer.new()
		destinos_ui.add_theme_constant_override("h_separation", 6)
		destinos_ui.add_theme_constant_override("v_separation", 6)
		destinos_ui.custom_minimum_size = Vector2(300, 0)
		itens_ui.get_parent().add_child(destinos_ui)
		itens_ui.visibility_changed.connect(func(): destinos_ui.visible = itens_ui.visible)
	for c in destinos_ui.get_children():
		destinos_ui.remove_child(c)
		c.queue_free()
	destinos_ui.get_parent().move_child(destinos_ui, itens_ui.get_index() + 1)
	destinos_ui.visible = true
	for d in m.transporte.destinos_mercador(npc):
		var col := VBoxContainer.new()
		col.add_theme_constant_override("separation", 0)
		var caixa := PanelContainer.new()
		var caiu: float = float(d.queda)
		caixa.add_theme_stylebox_override("panel", Menu.caixa(Menu.FUNDO3, (Color(0.92, 0.38, 0.32) if caiu > 0.005 else Menu.OURO_CLARO).darkened(0.35), 2, 7))
		caixa.custom_minimum_size = Vector2(92, 0)
		var dentro := VBoxContainer.new()
		dentro.add_theme_constant_override("separation", 0)
		caixa.add_child(dentro)
		var nome := Menu.rotulo(str(d.nome), 10, Menu.APAGADO)
		nome.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		nome.clip_text = true
		nome.custom_minimum_size = Vector2(88, 0)
		dentro.add_child(nome)
		var linha := HBoxContainer.new()
		linha.alignment = BoxContainer.ALIGNMENT_CENTER
		linha.add_theme_constant_override("separation", 2)
		var ic := TextureRect.new()
		ic.texture = Menu.icone_tex("it_ouro")
		ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ic.custom_minimum_size = Vector2(20, 20)
		linha.add_child(ic)
		linha.add_child(Menu.rotulo(str(d.valor), 16, Menu.OURO_CLARO))
		dentro.add_child(linha)
		if caiu > 0.005:
			var q := Menu.rotulo("−%d%%" % int(round(caiu * 100.0)), 12, Color(0.92, 0.38, 0.32))
			q.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			dentro.add_child(q)
		# André 2026-12-03: tocar num cartão abre o mapa com todos os mercadores (valor e distância); tocar num deles vai
		caixa.mouse_filter = Control.MOUSE_FILTER_STOP
		caixa.gui_input.connect(func(ev: InputEvent):
			if ev is InputEventMouseButton and ev.button_index == MOUSE_BUTTON_LEFT and not ev.pressed:
				var pk := {"k": str(npc.get("info", {}).get("merch", "")), "ox": npc.no.position.x, "oz": npc.no.position.z}
				fechar()
				m.minimapa.abrir_pack(pk))
		col.add_child(caixa)
		destinos_ui.add_child(col)

func _slot_item(k: String, conta: String, cor: Color, nome := "") -> Control:
	if nome == "":
		nome = _nome_item(k)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 2)
	col.tooltip_text = nome
	var caixa := PanelContainer.new()
	caixa.add_theme_stylebox_override("panel", Menu.caixa(Menu.FUNDO3, cor.darkened(0.2), 2, 7))
	caixa.custom_minimum_size = Vector2(54, 50)
	caixa.mouse_filter = Control.MOUSE_FILTER_STOP # no celular não tem tooltip: tocar mostra o nome (André 2026-11-09)
	caixa.gui_input.connect(func(ev: InputEvent):
		if ev is InputEventMouseButton and ev.button_index == MOUSE_BUTTON_LEFT and not ev.pressed:
			Menu.balao_nome(caixa, nome))
	var ic := TextureRect.new()
	ic.texture = Menu.icone_tex("it_" + k)
	ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	ic.custom_minimum_size = Vector2(40, 40)
	caixa.add_child(ic)
	col.add_child(caixa)
	var n := Menu.rotulo(conta, 16, cor) # "tem/precisa", ex.: 2/4
	n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(n)
	return col

# ---------- Mirela, a alquimista (André 2026-11-09; números em CATALISADOR.sintese, shared/dados.js) ----------
# Junta n catalisadores de uma raridade + ouro e faz 1 da raridade de cima, do mesmo tipo. Até Mítico; pode falhar
# (sintese.falha[r], André 2026-12-01: perde os catalisadores e o ouro). Cada botão faz 1; "Fazer o máximo" liga e desliga fazer quantos der de uma vez (até o lote). Online só:
# o servidor confere a distância, os catalisadores e o ouro, e responde com a fala dela.
var _alq_max := false

func _lista_alquimia(n: Dictionary, falar := true) -> void:
	var C: Dictionary = m.P.dados.get("catalisador", {})
	var S = C.get("sintese")
	for c in opcoes.get_children():
		opcoes.remove_child(c)
		c.queue_free()
	if S == null:
		fala_ui.text = Idioma.frase("O caldeirão ainda está frio. Volte depois.")
	else:
		if falar:
			fala_ui.text = Idioma.frase("Escolha o catalisador. Mostro quanto você tem de cada um. Os fortes às vezes desandam no caldeirão.")
		for tipo in ["armadura", "arma"]:
			for r in range(2, int(S.ate) + 1):
				var custo = S.custo[r]
				if custo == null:
					continue
				var k: String = str(C[tipo][r - 1])
				var de: String = str(C[tipo][r - 2])
				var tem := _tenho(de)
				var da := mini(tem / int(custo.n), int(m.P.prog.ouro) / int(custo.ouro))
				var t := "%s\n%d %s (tem %d) + %d ouro" % [_nome_item(k), int(custo.n), _nome_item(de), tem, int(custo.ouro)]
				var fl = S.get("falha")
				var pf: float = float(fl[r]) if fl is Array and fl.size() > r and fl[r] != null else 0.0
				if pf > 0.0:
					t += " · %d%% de dar certo" % roundi((1.0 - pf) * 100.0)
				var b := _opcao(t, "it_" + k, func(): _sintetizar(n, k, da))
				if da >= 1:
					b.set_meta("guia", "alq") # guia das missões (guia.gd): a síntese que dá para fazer agora
				b.custom_minimum_size = Vector2(250, 52)
				b.add_theme_font_size_override("font_size", 13)
				b.add_theme_constant_override("icon_max_width", 30)
				if da < 1:
					b.modulate = Color(1, 1, 1, 0.55)
				opcoes.add_child(b)
	opcoes.add_child(_opcao("Fazer o máximo: %s" % ("sim" if _alq_max else "não"), "it_ouro", func():
		_alq_max = not _alq_max
		_lista_alquimia(n, false)))
	opcoes.add_child(_opcao("Voltar", "desfazer", func(): abrir(n)))

func _sintetizar(n: Dictionary, k: String, da: int) -> void:
	if not m.on():
		fala_ui.text = Idioma.frase("Sem conexão com o servidor o caldeirão não acende. Volte depois.")
		return
	if da < 1:
		fala_ui.text = Idioma.frase("Ainda não dá: falta catalisador ou ouro. O que está apagado é o que falta.")
		return
	var quantos: int = mini(da, int(m.P.dados.catalisador.sintese.lote)) if _alq_max else 1
	m.rede("item", {"acao": "sintetizar", "k": k, "n": quantos})
	m.sons.tocar("magia", -6.0)
	fechar() # André 2026-11-21: sintetizou, fecha; fala a resposta do servidor em aviso


# missões desligadas (André 2026-11-27): habilidades.json historia.liga / ligaGuilda (shared/historia.js historiaParaApp)
func _liga(k: String) -> bool:
	var hi = m.P.dados.get("historia")
	return not (hi is Dictionary and hi.get(k, true) == false)
