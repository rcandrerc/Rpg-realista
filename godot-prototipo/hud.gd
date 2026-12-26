extends CanvasLayer
# HUD do celular, no mesmo arranjo do jogo HTML: joystick que aparece onde o dedo toca (esquerda),
# golpe grande embaixo à direita, as 4 habilidades do modo em coluna ao lado, Trocar em cima, Cura embaixo
# e Rolar, Dash e Pular na fileira de baixo. Painel do herói em cima à esquerda. Os botões só mostram símbolos.
# Todo toque passa por aqui (vários dedos ao mesmo tempo): botão, joystick ou câmera.

signal apertou(acao: String) # "zoom", "pocao", "pocao_mana", "basico", "hab0".."hab5", "cura", "troca", "pular", "dash", "rolar", "disparada", "coletar", "falar", "menu" (toque no painel do herói)
signal soltou(acao: String)
signal tocou(pos: Vector2) # toque rápido na tela, sem arrastar (fora dos botões): tocar num NPC vai até ele

const Menu = preload("res://menu.gd")
const Idioma = preload("res://idioma.gd") # Português ou English (Configurações > Idioma / Language)
const Patente = preload("res://patente.gd") # Patente de Guerra (André 2026-11-26): escudo com anel no quadro do herói
const COR_FUNDO := Color(0.1, 0.088, 0.072, 0.9)
const COR_BORDA := Color(0.72, 0.57, 0.32, 0.9) # dourado discreto, igual ao menu do personagem
const COR_GOLPE := Color(0.33, 0.16, 0.12, 0.95)
const COR_TROCA := Color(0.33, 0.24, 0.12, 0.95)
const COR_CURA := Color(0.12, 0.3, 0.2, 0.95)
const COR_POCAO := Color(0.3, 0.1, 0.09, 0.92) # fundo vinho da poção de vida
const COR_POCAO_MANA := Color(0.09, 0.14, 0.3, 0.92) # fundo azul-noite da poção de mana

var mover := Vector2.ZERO # joystick (-1..1)
const JOY_RAIO := 90.0 # px do centro até a borda: andar até a metade, correr no fim (era 60, curto demais)
var giro_cam := Vector2.ZERO # quanto o dedo da câmera andou neste quadro
# zoom da câmera (André 2026-11-03: o jogo HTML tinha e sumiu no Godot): dois dedos do lado da câmera
# afastando aproximam, juntando afastam; a roda do mouse também (teste no PC). Vem como fator (1 = nada)
var zoom_cam := 1.0
var _cam_dedos := {} # índice do dedo da câmera -> posição (para medir a pinça)
var _pinca := 0.0 # distância entre os dois dedos da câmera no quadro anterior (0 = sem pinça)
var botoes: Array = [] # {acao, centro (a partir do canto de baixo à direita), raio, icone, cor, cd, cd_max}
var _toques := {} # índice do dedo -> "joy" | "cam" | "morto" (zona morta) | acao
var _inicio := {} # índice do dedo -> [posição, hora] (joystick e câmera): toque rápido sem arrastar vira "tocou"
var _joy_centro := Vector2.ZERO
var _joy_dedo := Vector2.ZERO
var _tela: Control
# FPS (parte 17, 09/12): o painel do herói em camadas, na mesma ordem de desenho de antes: _tela_fundo (borda vermelha
# do dano, fundo do painel e retrato), _selos (5 camadas: halo do nível, medalhão do nível, número do nível + halo do
# combate, medalhão do combate com as espadas, aro de dentro do combate), a própria _tela (nome, barras e XP),
# _tela_buffs (ícones dos buffs) e _tela_topo (patente e as barras de concentrar). Em luta os selos pulsam e o painel
# inteiro era refeito a cada quadro (~0,6 ms no PC; no Poco mais de 1 ms). Agora, nos mesmos quadros em que o painel
# inteiro era refeito (a regra de antes, _sinal_tela), o que pulsa é refeito e cada outra camada só se o que ela mostra
# mudou desde o último desenho dela (o sinal dela, com os valores exatos: o desenho seria igual). Mesma tela, quadro a
# quadro; e cada camada é refeita a cada 32 quadros, por garantia.
var _tela_fundo: Control
var _selos: Array = []
var _selo_sinal: Array = [null, null] # o que os medalhões parados mostram: [nível], [alfa do selo de combate]
var _tela_buffs: Control
var _tela_topo: Control
var _sinal_fundo := []
var _fundo_anim := false # o último desenho da camada de baixo tinha a borda vermelha animando: refaz mais uma vez
var _sinal_c1 := []
var _sinal_buffs := []
var _sinal_topo := []
var _painel: Control
var vida := 1.0
var mana := 1.0
var estamina := 1.0 # barra amarela (Parte 3 do Quimera): correr, dash, rolar e mortal gastam
var sem_folego := false
var vigor := 1.0 # 0..1: energia para trabalhar (coletar e criar); barra própria embaixo da estamina, como no Quimera
var texto_vida := ""
var texto_mana := ""
var texto_vigor := "" # "atual/máximo" real do vigor (mesmo número da aba Clã)
var nome := "Ruiva"
var nivel := 1
var xp := 0.0 # 0..1 até o próximo nível
var escudo := false
var em_combate := false # main.gd: bateu ou apanhou nos últimos segundos (trabalho.em_combate)
var _combate_a := 0.0 # 0..1: o selo de combate entra e sai suave
var canal := -1.0 # magia concentrada: 0..1 (barra no meio da tela); -1 = nenhuma
var canal_vila := false # a barra é a do Voltar para a vila (dourada, com o nome em cima, mais alta na tela)
var canal_vila_txt := "Voltando para a vila" # ou "Viajando para ..." (totem de teleporte)
var bloqueado := false # menu do personagem aberto: a tela de jogo não recebe toque
var menu_topo # menu_topo.gd: toque nos ícones do canto de cima não vira joystick nem câmera
var minimapa # minimapa.gd: toque no minimapa abre o mapa completo (não vira câmera)
var construcao # construcao.gd: toque na barra do modo construção (e na janela de compra) não vira joystick nem câmera
var troca # troca.gd: o cartão do pedido de troca não vira joystick nem câmera
var missao # missao_ativa.gd: o cartão da missão ativa (e o "Ir para") não vira joystick nem câmera
var buffs # buffs.gd: tocar num ícone de buff/debuff abre a dica (não vira joystick nem câmera)
const PAINEL := Rect2(18, 14, 330, 104) # tocar aqui abre o menu do personagem; segurar abre o modo de editar a interface
# modo de editar a interface (André 2026-11-06, editar_hud.gd): cada elemento ganha um deslocamento (d, px) e uma escala (s)
var painel_d := Vector2.ZERO
var painel_s := 1.0
var joy_s := 1.0 # tamanho do joystick (ele continua nascendo onde o dedo toca)
var _sinal_tela := [] # o que o painel mostrou da última vez (redesenha só quando muda)
var _sinal_comb := []
# FPS (09/12, perfil do combate online: montar o sinal dos botões custava ~120 µs por quadro no PC, 12 valores de cada um
# dos ~33 botões): o sinal só é montado de novo quando algo que entra nele pode ter mudado. Os campos que entram nele
# (oculto, cor, borda, travado, sem_mana, n, icone, apertado, raio, canto, d, s) só são escritos aqui no hud.gd: cada
# escrita que troca o valor (outro tipo ou outro valor, _troca_comb) soma _comb_trocas, e botão novo muda o tamanho de
# botoes (cor e canto só são escritos quando o botão nasce). Sem nada disso, e com o modo de construção, a edição e o
# tamanho da camada iguais, o sinal sairia igual ao anterior. Botão NOVO que escreva um desses campos fora daqui precisa
# somar _comb_trocas também
var _comb_trocas := 0
var _comb_trocas_vistas := -1
var _comb_n := -1
var _comb_mc := false
var _comb_ed := false
var _comb_tam := Vector2(-1.0, -1.0)
var _comb_sempre := false # o último sinal não era igual a ele mesmo (número inválido num campo): monta todo quadro, como antes

func _troca_comb(antes, depois) -> void:
	if typeof(antes) != typeof(depois) or antes != depois:
		_comb_trocas += 1
var editando := false # modo de edição aberto: a HUD não anda, não ataca e não abre menu
var editor # editar_hud.gd
const SEGURAR := 0.55 # segundos segurando o painel para abrir o modo de edição
var _painel_dedo := -1
var _painel_t := 0.0
var _painel_ini := Vector2.ZERO
var _patente_rect := Rect2() # onde fica o escudo da Patente de Guerra na tela (tocar = "Sargento · 64% para Tenente")
var retrato: Texture2D # rosto do herói (main.gd monta o palco); sem ele fica a letra
var fonte: Font
var relogio_teste := -1.0 # só para gravar o clipe do medalhão (>= 0 troca o relógio do brilho)
var modo := "Espada"
var _icones := {}
var aviso_txt := ""
var _aviso_t := 0.0
var destaque_txt := "" # subiu de nível: grande e dourado, separado dos outros avisos
var _destaque_t := 0.0
var m # main.gd (Patente de Guerra: prog e relógio do servidor)
var festa # festa.gd (main.gd liga); sem ela o nível segue no destaque dourado de antes
var _dano_t := 0.0 # levou golpe: borda vermelha rápida (e fraca, contínua, com a vida baixa)

# modo construção / compra de terreno (construcao.gd, como no Quimera): os botões de combate somem, o joystick fica
# (ele move a mira da câmera flutuante). arrastar = true: o dedo do lado direito marca o terreno em vez de girar a câmera
var modo_construcao := false
var arrastar_terreno := false
var esconder_combate := false # janela de um NPC aberta: skills, golpe, joystick e cura somem (fica o painel de vida)
var caido := false # herói caído (morte.gd): os botões de luta somem até ele levantar
const BARRA_Q := 1.0 / 512.0
# André 2026-11-21: o aviso ("Vá até uma bigorna...") ficava atrás da mochila aberta (menu, camada 20) e só aparecia
# ao fechar. Aviso e destaque agora têm camada própria por cima das janelas (30: acima do menu, da janela de criar e
# da festa; abaixo do medidor de teste, 50). Não pega toque.
var _avisos_camada: CanvasLayer
var _avisos: Control
var _avisos_tinha := false
var _combate: Control # joystick e botões, desenhados por cima de _tela (some com fade)
var _joy_ctl: Control # o joystick (filho de _combate, desenhado atrás dos botões)
var _joy_tinha := false
# Travar direção (André 2026-12-08: "um cadeadinho que eu travasse em linha reta; se eu mexesse o joystick, destravava"):
# travado, o main.gd põe em `mover` a direção guardada todo quadro (anda ou navega sozinho em linha reta). Um toque
# novo no joystick, ou o dedo que já segurava arrastar mais de TRAVA_SOLTA px, destrava na hora. Soltar não destrava.
# André 2026-12-08 (2): "botão demais aí embaixo": o cadeado não fica na fileira; aparece em cima do joystick enquanto
# ele é usado e trava arrastando o dedo para cima até ele (TRAVA_ALTO raios do centro). Travado, fica aceso ali.
# André 2026-12-22 ("estou travando controle com frequência sem querer"): o cadeado subiu de 1,9 para 2,5 raios e só
# pega a partir de 2,2 (era 1,6): correr empurrando para a frente leva o dedo até ~1,6 raio sem querer.
const TRAVA_ALTO := 2.5 # raios do joystick do centro até o cadeado
const TRAVA_SEGURAR := 1.5 # André 2026-12-09: travava rápido sem querer; o dedo precisa ficar no cadeado por 1,5 s (anel enche)
var _trava_seg := 0.0 # quanto tempo o dedo está no cadeado
const TRAVA_PEGA := 2.2 # raios para cima: o dedo chegou no cadeado
var trava := false
var _trava_dedo := -1 # dedo que segurava o joystick quando travou (soltar ele não destrava)
var _trava_ponto := Vector2.ZERO
const TRAVA_SOLTA := 40.0
signal destravou

func levou_dano() -> void:
	_dano_t = 0.35

func _ready() -> void:
	fonte = load("res://fontes/AlegreyaSans-Bold.ttf")
	_tela = Control.new()
	_tela.set_anchors_preset(Control.PRESET_FULL_RECT)
	_tela.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_tela.draw.connect(_desenhar)
	add_child(_tela)
	# as duas camadas de baixo (show_behind_parent: desenhadas antes da _tela, na ordem em que entram; os botões depois)
	_tela_fundo = Control.new()
	for i in 5:
		_selos.append(Control.new())
	for cam in [_tela_fundo] + _selos:
		cam.set_anchors_preset(Control.PRESET_FULL_RECT)
		cam.mouse_filter = Control.MOUSE_FILTER_IGNORE
		cam.show_behind_parent = true
		_tela.add_child(cam)
	_tela_fundo.draw.connect(_desenhar_fundo)
	for i in 5:
		_selos[i].draw.connect(_desenhar_selo.bind(i))
	# e as duas de cima (desenhadas depois da _tela, antes dos botões, que entram depois)
	_tela_buffs = Control.new()
	_tela_topo = Control.new()
	for cam in [_tela_buffs, _tela_topo]:
		cam.set_anchors_preset(Control.PRESET_FULL_RECT)
		cam.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_tela.add_child(cam)
	_tela_buffs.draw.connect(_desenhar_buffs)
	_tela_topo.draw.connect(_desenhar_topo)
	_avisos_camada = CanvasLayer.new()
	_avisos_camada.layer = 30
	add_child(_avisos_camada)
	_avisos = Control.new()
	_avisos.set_anchors_preset(Control.PRESET_FULL_RECT)
	_avisos.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_avisos.draw.connect(_desenhar_avisos)
	_avisos_camada.add_child(_avisos)
	_combate = Control.new()
	_combate.set_anchors_preset(Control.PRESET_FULL_RECT)
	_combate.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_combate.draw.connect(_desenhar_combate)
	_tela.add_child(_combate)
	# FPS (varredura 2026-11-12): o joystick numa camada só dele, atrás dos botões (show_behind_parent: a mesma ordem
	# de antes). Andando, só ele redesenha a cada quadro; os ~20 botões só quando mudam.
	_joy_ctl = Control.new()
	_joy_ctl.set_anchors_preset(Control.PRESET_FULL_RECT)
	_joy_ctl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_joy_ctl.show_behind_parent = true
	_joy_ctl.draw.connect(func():
		if _toques.values().has("joy"):
			desenhar_joystick(_joy_ctl, _joy_centro, mover)
		if _toques.values().has("joy") or trava:
			_desenhar_cadeado(_joy_ctl))
	_combate.add_child(_joy_ctl)
	# posições pensadas numa tela de 1280x576 (deitada); contadas a partir do canto de baixo à direita
	_botao("troca", Vector2(46, 250), 28, "troca", COR_TROCA)
	# as 6 skills escolhidas no menu do personagem, num arco em volta do golpe
	for i in 6:
		var ang := deg_to_rad(80.0 - 25.0 * i)
		_botao("hab%d" % i, Vector2(80, 158) + Vector2(cos(ang), sin(ang)) * 172.0, 33, "", COR_FUNDO)
	_botao("basico", Vector2(80, 158), 56, "basico", COR_GOLPE)
	_botao("cura", Vector2(80, 58), 31, "cura", COR_CURA)
	_botao("pular", Vector2(333, 64), 34, "pular", COR_FUNDO)
	_botao("dash", Vector2(421, 61), 31, "dash", COR_FUNDO)
	_botao("rolar", Vector2(503, 61), 31, "rolar", COR_FUNDO)
	_botao("coletar", Vector2(421, 160), 30, "pf_min", COR_TROCA) # perto de veio ou árvore: minerar ou cortar lenha
	botoes[-1].oculto = true
	# loja, forja e Mestre Ivo não têm mais botão próprio (André aprovou tirar, 2026-11-03): tudo pelo "Falar"
	_botao("falar", Vector2(509, 160), 30, "falar", COR_TROCA) # perto de qualquer NPC: abre a janela dele (conversa.gd)
	botoes[-1].oculto = true
	# porta da Caverna da Montanha (2026-11-06): usar o passe e o selo abre (caverna.gd). Fica no fim da lista, como os
	# outros botões novos (os índices de cima são usados em mostrar_build)
	# disparada (André 2026-11-03): liga e desliga a corrida que gasta estamina; o joystick sozinho só anda e trota.
	# Fica no fim da lista (os índices de cima são usados em mostrar_build) e na ponta da fileira de baixo.
	_botao("disparada", Vector2(585, 61), 31, "disparada", COR_FUNDO)
	# lobo (montaria): sobe e desce; aceso enquanto montado. Também no fim da lista, ao lado da disparada
	_botao("montar", Vector2(667, 61), 31, "lobo", COR_FUNDO)
	_botao("selo", Vector2(509, 160), 30, "selo", COR_TROCA)
	botoes[-1].oculto = true
	# nado (André 2026-11-06): segurar para afundar ou subir; só aparecem no lago fundo. No fim da lista, acima do pulo
	_botao("subir", Vector2(333, 245), 30, "subir", COR_FUNDO)
	botoes[-1].oculto = true
	_botao("afundar", Vector2(333, 158), 30, "afundar", COR_FUNDO)
	botoes[-1].oculto = true
	# poções (André 2026-11-07: "um slot pra poção de HP e outro pra poção de mana"). Primeiro ficaram ao lado do painel de
	# vida (em cima à esquerda), mas ali o polegar está no joystick; André 2026-11-07 (noite): "passar pro lado direito,
	# que dê pra apertar enquanto fujo". Agora ficam na beira direita, embaixo do minimapa e em cima do Trocar arma:
	# vida em cima, mana embaixo. Contadas do canto de baixo à direita como os outros botões; mostram quantas tem na
	# bolsa e a recarga; dá para mover no modo de editar a interface. (O jeito "tl", contado de cima à esquerda, continua
	# valendo em _centro e na zona morta para quem precisar.)
	_botao("pocao", Vector2(40, 380), 25, "it_pocao", COR_POCAO)
	botoes[-1].n = 0
	_botao("pocao_mana", Vector2(40, 318), 25, "it_pocao_mana", COR_POCAO_MANA)
	botoes[-1].n = 0
	# atalho do zoom (André 2026-11-12: "zoom out máximo com um toque só, sem atrapalhar o combate nem poluir a tela"):
	# botãozinho colado no minimapa, em cima à esquerda dele, longe do polegar das skills. Um toque afasta a câmera ao
	# máximo; outro volta (camera_heroi.gd zoom_maximo). A lupa troca de − para + quando está longe. Acompanha o
	# minimapa quando ele muda de lugar no modo de editar a interface (e dá para mover o botão também).
	_botao("zoom", Vector2.ZERO, 18, "zoom_longe", COR_FUNDO)
	botoes[-1].mini = true
	# microfone do comando de voz (André 2026-11-14, teste): só aparece com Configurações > Comando de voz ligado; um toque
	# escuta uma fala (voz.gd tocar). Fica à esquerda da poção de vida, longe do polegar das skills.
	_botao("voz", Vector2(104, 380), 25, "falar", COR_FUNDO)
	botoes[-1].oculto = true
	# Sair da dungeon (André 2026-12-08): dentro da dungeon, fora de luta; fica na fileira de ações de baixo do herói
	_botao("sair_dg", Vector2(597, 160), 30, "sair", COR_TROCA)
	botoes[-1].oculto = true
	# Trocar alvo (André 2026-11-23): por fora do arco das skills, em cima entre a 2ª e a 3ª. Sem tocar nele o alvo
	# continua o de sempre (o monstro mais perto até morrer); tocando escolhe pelas 4 camadas (main.gd trocar_alvo).
	# No fim da lista, como os outros botões novos (os índices de cima são usados em mostrar_build).
	_botao("trocar_alvo", Vector2(272, 332), 26, "trocar_alvo", COR_TROCA)
	# Abrir o baú da dungeon (André 2026-12-09: "tem um baú lá no final da última sala, você clica e aí pega os drops"):
	# depois do chefe, perto do baú da sala dele (main.gd dg_bau)
	_botao("bau_dg", Vector2(597, 160), 30, "cs_bau", COR_TROCA)
	botoes[-1].oculto = true

# cadeado em cima do joystick: apagado enquanto o dedo está no joystick (arraste até ele para travar), aceso travado
func _ponto_cadeado() -> Vector2:
	return _joy_centro + Vector2(0, -JOY_RAIO * joy_s * TRAVA_ALTO)

func _no_cadeado() -> bool:
	var d: Vector2 = (_joy_dedo - _joy_centro) / (JOY_RAIO * joy_s)
	return d.y < -0.9 * d.length() and -d.y >= TRAVA_PEGA

func _desenhar_cadeado(c: CanvasItem) -> void:
	var p := _ponto_cadeado()
	var r := 26.0 * joy_s
	var perto: bool = not trava and mover.y < -0.5
	c.draw_circle(p, r, Color(0.96, 0.78, 0.36, 0.95) if trava else Color(0.06, 0.05, 0.04, 0.55 if perto else 0.35))
	c.draw_circle(p, r, Color(0.96, 0.78, 0.36, 0.9 if trava or perto else 0.45), false, 2.0)
	var ic := icone("cadeado")
	if ic:
		var t := r * 1.15
		c.draw_texture_rect(ic, Rect2(p - Vector2(t, t) * 0.5, Vector2(t, t)), false, Color(0.1, 0.088, 0.072) if trava else Color(1, 1, 1, 0.85 if perto else 0.55))
	if _trava_seg > 0.0 and not trava: # anel enchendo: segure o dedo no cadeado para travar
		c.draw_arc(p, r + 5.0, -PI / 2.0, -PI / 2.0 + TAU * clampf(_trava_seg / TRAVA_SEGURAR, 0.0, 1.0), 40, Color(0.96, 0.78, 0.36), 4.0)
	if not trava: # setinha entre o joystick e o cadeado: "arraste para cima"
		var a := _joy_centro + Vector2(0, -JOY_RAIO * joy_s * 1.22)
		c.draw_colored_polygon(PackedVector2Array([a + Vector2(-7, 4) * joy_s, a + Vector2(7, 4) * joy_s, a + Vector2(0, -5) * joy_s]), Color(1, 1, 1, 0.45))

# liga a trava: guarda qual dedo segurava o joystick (ele pode soltar à vontade; arrastar ou tocar de novo destrava)
func travar() -> void:
	trava = true
	_trava_dedo = -1
	for i in _toques:
		if _toques[i] == "joy":
			_trava_dedo = i
			_trava_ponto = _joy_dedo

func destravar() -> void:
	if not trava:
		return
	trava = false
	_trava_dedo = -1
	if not _toques.values().has("joy"):
		mover = Vector2.ZERO
	destravou.emit()

func _botao(acao: String, canto: Vector2, raio: float, icone: String, cor: Color) -> void:
	botoes.append({"acao": acao, "canto": canto, "raio": raio, "raio0": raio, "d": Vector2.ZERO, "s": 1.0, "icone": icone, "cor": cor, "cd": 0.0, "cd_max": 1.0, "apertado": false, "travado": false, "oculto": false,
		"pronto_t": 0.0, "nega_t": 0.0, "sem_mana": false, "borda": null})

# FPS (08/12, perfil do combate online: mostrar_botao, recarga, sem_mana e botao() passam várias vezes por quadro, e
# cada chamada comparava o nome com todos os botões): índice nome -> botões com esse nome, na mesma ordem de botoes.
# Botão só entra por _botao e o nome dele não muda depois, então o índice é refeito só quando entra botão novo.
var _por_acao := {}
var _por_acao_n := -1
const _NENHUM := []
func _com_acao(acao: String) -> Array:
	if _por_acao_n != botoes.size():
		_por_acao = {}
		for b in botoes:
			if not _por_acao.has(b.acao):
				_por_acao[b.acao] = []
			_por_acao[b.acao].append(b)
		_por_acao_n = botoes.size()
	return _por_acao.get(acao, _NENHUM)

# apertou e não pôde (sem mana, recarga): o botão treme um instante
func negar(acao: String) -> void:
	for b in _com_acao(acao):
		b.nega_t = 0.25

# sem mana para a skill: o botão fica apagado com um véu azul
func sem_mana(acao: String, v: bool) -> void:
	for b in _com_acao(acao):
		_troca_comb(b.sem_mana, v)
		b.sem_mana = v

# borda do botão na cor do elemento da skill (fogo, gelo, arcano, lâmina); null = a dourada de sempre
func borda(acao: String, cor) -> void:
	for b in _com_acao(acao):
		_troca_comb(b.borda, cor)
		b.borda = cor

# botão que liga e desliga (disparada): aceso enquanto ligado
func ligar_botao(acao: String, v: bool) -> void:
	for b in _com_acao(acao):
		b.ligado = v

func mostrar_botao(acao: String, v: bool) -> void:
	for b in _com_acao(acao):
		if b.oculto == v: # vai trocar: a fileira das ações de perto confere de novo (_arrumar_acoes)
			_acoes_trocas += 1
		_troca_comb(b.oculto, not v)
		b.oculto = not v

func icone(nome_ico: String) -> Texture2D:
	if nome_ico == "":
		return null
	if not _icones.has(nome_ico):
		_icones[nome_ico] = Menu.icone_tex(nome_ico) # pintado quando houver, senão o .svg
	return _icones[nome_ico]

func icone_botao(acao: String, ic: String) -> void:
	for b in _com_acao(acao):
		_troca_comb(b.icone, ic)
		b.icone = ic

func mostrar_build(icones_modo: Array, modo_atual: String, travados: Array = []) -> void:
	modo = modo_atual
	for i in 6:
		var ic = icones_modo[i]
		_troca_comb(botoes[1 + i].icone, ic)
		botoes[1 + i].icone = ic
		var tv = travados[i] if i < travados.size() else false
		_troca_comb(botoes[1 + i].travado, tv)
		botoes[1 + i].travado = tv
	var ic7 := "basico" if modo == "Espada" else "magia"
	_troca_comb(botoes[7].icone, ic7)
	botoes[7].icone = ic7

func recarga(acao: String, falta: float, total: float) -> void:
	for b in _com_acao(acao):
		if b.cd > 0.0 and falta <= 0.0 and total > 1.5: # voltou a ficar pronta: brilho que abre
			b.pronto_t = 0.45
		b.cd = falta
		b.cd_max = max(total, 0.01)

# comando rápido do time que um colega mandou (André 2026-11-19): em destaque no meio da tela, para ver no meio da briga
func comando(de: String, t: String) -> void:
	destaque_txt = "%s: %s" % [de.split(",")[0], Idioma.frase(t)]
	_destaque_t = 2.6

func aviso(t: String) -> void:
	if m != null and m.get("chat") != null and t != "":
		m.chat.registrar_aviso(t) # aba Sistema do chat guarda o histórico (André 2026-12-01)
	if festa and festa.do_aviso(t): # nível, missão, liberado, skill: vira faixa de comemoração (festa.gd)
		return
	if t.begins_with("Nível "):
		destaque_txt = Idioma.frase(t)
		_destaque_t = 3.2
		return
	aviso_txt = Idioma.frase(t) # inglês (idioma.gd): o aviso chega em português do servidor ou do jogo
	# o tempo de ler (Mestra Moldura, conselho 2026-11-13): 2,2 s nos curtos; cerca de 15 letras por segundo nos longos
	_aviso_t = clampf(1.0 + t.length() / 15.0, 2.2, 12.0 if "\n" in t else 8.0) # várias linhas (resumo dos recrutas): mais tempo

# Botões de ação de perto (André 2026-12-08: "os botões que aparecem do lado direito quando me aproximo ficam onde eu
# controlo a câmera; queria embaixo do personagem"): os que aparecem perto de alguma coisa (Falar, Coletar, Pescar,
# Dirigir, Baú...) ficam numa fileira só, no meio da tela logo abaixo do herói, lado a lado na ordem de ACOES_PERTO.
# No modo de editar a interface eles voltam ao lugar de antes (dá para mexer neles lá, como sempre).
const ACOES_PERTO := ["falar", "coletar", "pescar", "veiculo", "pegar_pack", "atracar", "destravar", "selo", "bau_dg", "sair_dg", "bau", "bancada", "forno",
	"encher", "cama", "jantar", "sentar", "construir", "lote", "estacoes", "remover_arvore"]
const ACOES_ALTURA := 0.73 # fração da altura da tela (o herói fica perto do meio)
const ACOES_PASSO := 74.0 # px entre um botão e outro
var acoes_embaixo := true
var _acoes_pos := {} # acao -> ponto na fileira (refeito quando muda quem aparece)
var _acoes_sinal := []
# FPS (09/12, perfil do combate online: ~34 µs por quadro no PC só para ver que a fileira continuava igual): o que a
# fileira usa é quem está à mostra entre os botões de ACOES_PERTO e o tamanho da tela. "oculto" só troca em
# mostrar_botao (que conta as trocas) e quando um botão novo nasce escondido (botoes cresce junto); botão só entra no fim
# da lista e nunca sai. Sem troca, sem botão novo e com a tela do mesmo tamanho, a conta daria o mesmo sinal de antes
var _acoes_trocas := 0
var _acoes_trocas_vistas := -1
var _acoes_n := -1
var _acoes_tam := Vector2(-1.0, -1.0)
func _arrumar_acoes() -> void:
	if _acoes_trocas == _acoes_trocas_vistas and botoes.size() == _acoes_n and _tela.size == _acoes_tam:
		return
	_acoes_trocas_vistas = _acoes_trocas
	_acoes_n = botoes.size()
	_acoes_tam = _tela.size
	var vis := []
	for a in ACOES_PERTO:
		var b := botao(a)
		if not b.is_empty() and not b.oculto:
			vis.append(a)
	var sinal := [vis, _tela.size]
	if sinal == _acoes_sinal:
		return
	_acoes_sinal = sinal
	_acoes_pos.clear()
	var x0: float = _tela.size.x * 0.5 - (vis.size() - 1) * ACOES_PASSO * 0.5
	for i in vis.size():
		_acoes_pos[vis[i]] = Vector2(x0 + i * ACOES_PASSO, _tela.size.y * ACOES_ALTURA)

func _centro(b: Dictionary) -> Vector2:
	if acoes_embaixo and not editando and _acoes_pos.has(b.acao):
		return _acoes_pos[b.acao]
	if b.get("mini", false): # colado no minimapa (atalho do zoom)
		if minimapa and minimapa.has_method("ponto_zoom"):
			return minimapa.ponto_zoom(b.raio) + b.d
		return Vector2(_tela.size.x - 156.0, 36.0) + b.d
	if b.get("tl", false): # contado do canto de cima à esquerda (poções, ao lado do painel)
		return b.canto + b.d
	return _tela.size - b.canto + b.d

# quantas poções a bolsa tem (o número no canto do botão; sem nenhuma o botão fica apagado)
func contagem(acao: String, n: int) -> void:
	var b := botao(acao)
	if not b.is_empty():
		_troca_comb(b.get("n", -1), n)
		b.n = n

# onde o painel do herói está agora (o modo de edição pode ter mudado lugar e tamanho)
func painel_rect() -> Rect2:
	return Rect2(PAINEL.position + painel_d, PAINEL.size * painel_s)

func botao(acao: String) -> Dictionary:
	for b in _com_acao(acao):
		return b
	return {}

# muda lugar e tamanho de um botão (modo de edição)
func ajustar_botao(acao: String, d: Vector2, s: float) -> void:
	var b := botao(acao)
	if b.is_empty():
		return
	var r := float(b.raio0) * s
	_troca_comb(b.d, d)
	_troca_comb(b.s, s)
	_troca_comb(b.raio, r)
	b.d = d
	b.s = s
	b.raio = r

# o arco das skills ainda está no lugar de sempre? (a zona morta do arco só vale assim)
func _arco_padrao() -> bool:
	for i in 6:
		var b: Dictionary = botoes[1 + i]
		if b.d != Vector2.ZERO or b.s != 1.0:
			return false
	var g: Dictionary = botoes[7]
	return g.d == Vector2.ZERO and g.s == 1.0

func _input(ev: InputEvent) -> void:
	if editando: # o editor (editar_hud.gd) cuida do toque
		return
	if ev is InputEventScreenTouch and ev.index == _painel_dedo and not ev.pressed:
		_painel_dedo = -1 # soltou antes de abrir o modo de edição: toque curto abre o menu do personagem
		if not bloqueado:
			apertou.emit("menu")
		return
	if ev is InputEventScreenDrag and ev.index == _painel_dedo:
		if ev.position.distance_to(_painel_ini) > 30.0:
			_painel_dedo = -1 # arrastou para fora: não é toque nem segurar
		return
	if bloqueado:
		if not _toques.is_empty():
			soltar_tudo()
		return
	if ev is InputEventScreenTouch:
		if ev.pressed and buffs and buffs.tocar(ev.position): # ícone de buff/debuff (herói, alvo, time): dica
			return
		if ev.pressed and _patente_rect.has_point(ev.position) and m and m.P: # escudo da patente: quanto falta
			var pt := Patente.do_prog(m.P.prog, m.P.agora_ms())
			aviso(Patente.texto(int(pt.i), float(pt.pct)) + " · " + Idioma.frase("%d abates no mês") % int(pt.a))
			return
		if ev.pressed and menu_topo and menu_topo.cobre(ev.position):
			return
		if ev.pressed and minimapa and minimapa.cobre(ev.position) and not _no_zoom(ev.position): # tocar no minimapa abre o mapa (minimapa.gd)
			return
		if ev.pressed and construcao and construcao.cobre(ev.position): # barra do modo construção (construcao.gd)
			return
		if ev.pressed and troca and troca.cobre(ev.position): # cartão do pedido de troca (troca.gd)
			return
		if ev.pressed and missao and missao.cobre(ev.position): # cartão da missão ativa (missao_ativa.gd)
			return
		if ev.pressed and festa and festa.atalho(ev.position): # "+N PONTOS" da janelinha de nível: abre a aba Status (festa.gd)
			return
		if ev.pressed and painel_rect().has_point(ev.position):
			# toque curto abre o menu do personagem (ao soltar); segurar abre o modo de editar a interface
			_painel_dedo = ev.index
			_painel_t = 0.0
			_painel_ini = ev.position
			return
		# só marca/arrasta quando o terreno ainda não foi marcado ou o dedo pega um canto dourado; senão é câmera (gira e pinça)
		if ev.pressed and modo_construcao and arrastar_terreno and construcao and ev.position.x >= _tela.size.x * 0.42 and not ("sel" in _toques.values()) and construcao.pega_arrasto(ev.position):
			_toques[ev.index] = "sel" # compra de terreno: este dedo marca o canto e arrasta até o outro
			construcao.arrasto(ev.position, 0)
			return
		if ev.pressed:
			# com dois botões colados (poção de mana e Trocar arma), as áreas de toque (raio x 1,15) se cruzam: ganha o
			# botão cuja borda está mais perto do dedo, não o primeiro da lista (antes o Trocar arma roubava o toque)
			var achou = null
			var melhor := INF
			for b in botoes:
				if not modo_construcao and not b.oculto:
					var dd: float = ev.position.distance_to(_centro(b))
					if dd <= b.raio * 1.15 and dd - b.raio < melhor:
						melhor = dd - b.raio
						achou = b
			if achou != null:
				_toques[ev.index] = achou.acao
				_troca_comb(achou.apertado, true)
				achou.apertado = true
				apertou.emit(achou.acao)
				return
			# zona morta (André 2026-11-03): dedo perto das skills sem acertar o botão não vira câmera nem pinça
			if zona_morta(ev.position):
				_toques[ev.index] = "morto"
				return
			_inicio[ev.index] = [ev.position, Time.get_ticks_msec()]
			# lado esquerdo é sempre do joystick: a pinça do zoom só começa com os dois dedos no meio livre da tela
			# (antes um dedo na câmera fazia o toque no joystick virar pinça e o herói não andava)
			if ev.position.x < _tela.size.x * 0.42:
				_trava_seg = 0.0
				destravar() # tocou no joystick: a trava solta na hora
				_toques[ev.index] = "joy"
				_joy_centro = ev.position
				_joy_dedo = ev.position
			else:
				_toques[ev.index] = "cam"
				_cam_dedos[ev.index] = ev.position
				_pinca = _dist_pinca()
		else:
			if _cam_dedos.has(ev.index):
				_cam_dedos.erase(ev.index)
				_pinca = _dist_pinca()
			var o = _toques.get(ev.index)
			_toques.erase(ev.index)
			if o == "sel":
				if construcao:
					construcao.arrasto(ev.position, 2)
				return
			var ini = _inicio.get(ev.index)
			_inicio.erase(ev.index)
			if ini != null and (o == "joy" or o == "cam") and Time.get_ticks_msec() - int(ini[1]) < 350 and ev.position.distance_to(ini[0]) < 22.0:
				tocou.emit(ev.position)
			if o == "joy":
				_trava_seg = 0.0
				if ev.index == _trava_dedo:
					_trava_dedo = -1 # o dedo que segurava quando travou saiu: segue travado
				elif not trava:
					mover = Vector2.ZERO
			elif o != null and o != "cam" and o != "morto" and not segurando(o): # outro dedo ainda no mesmo botão: continua apertado
				for b in botoes:
					if b.acao == o:
						_troca_comb(b.apertado, false)
						b.apertado = false
				soltou.emit(o)
	elif ev is InputEventScreenDrag:
		var o = _toques.get(ev.index)
		if o == "sel":
			if construcao:
				construcao.arrasto(ev.position, 1)
		elif o == "joy":
			_joy_dedo = ev.position
			if trava and ev.index == _trava_dedo:
				if _joy_dedo.distance_to(_trava_ponto) < TRAVA_SOLTA * joy_s:
					return # dedo parado em cima do joystick: segue travado
				destravar()
			var d: Vector2 = (_joy_dedo - _joy_centro) / (JOY_RAIO * joy_s)
			mover = d.limit_length(1.0)
			# dedo subiu até o cadeado (em cima do joystick): trava a direção (main.gd alternar_trava)
			var pra_cima: bool = d.y < -0.9 * d.length()
			if not trava and pra_cima and -d.y >= TRAVA_PEGA:
				return # segurando no cadeado: _process_parte conta o tempo e trava
			_trava_seg = 0.0
			if d.length() > (TRAVA_ALTO + 0.5 if pra_cima else 1.4): # o joystick vem atrás do dedo (para cima, só passando do cadeado)
				_joy_centro = _joy_dedo - d.normalized() * JOY_RAIO * joy_s * 1.4
		elif o == "cam":
			_cam_dedos[ev.index] = ev.position
			# pinça: zoom, sem girar. Com o joystick em uso nunca tem pinça: andar + dedo na câmera é sempre girar
			if _cam_dedos.size() >= 2 and not ("joy" in _toques.values()):
				var d := _dist_pinca()
				if _pinca > 0.0 and d > 0.0:
					zoom_cam *= _pinca / d
				_pinca = d
			else:
				giro_cam += ev.relative
				_pinca = _dist_pinca() # sem salto de zoom quando o joystick solta com dois dedos na câmera
	elif ev is InputEventMouseButton and ev.pressed:
		if ev.button_index == MOUSE_BUTTON_WHEEL_UP:
			zoom_cam *= 0.9
		elif ev.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			zoom_cam *= 1.0 / 0.9
	elif ev is InputEventMagnifyGesture: # touchpad do PC
		if ev.factor > 0.0:
			zoom_cam /= ev.factor

# zona morta em volta da HUD de combate: o arco das skills em volta do golpe e uma folga em volta de cada botão.
# Toque ali sem acertar o botão é ignorado (não gira a câmera, não entra na pinça, não rouba o joystick)
const FOLGA_BOTAO := 40.0 # px além do alvo do botão
const FOLGA_ARCO := 45.0 # px além da borda de fora do arco das skills
func zona_morta(p: Vector2) -> bool:
	if esconder_combate or modo_construcao:
		return false
	for b in botoes:
		if b.oculto:
			continue
		var c := _centro(b)
		# poções (canto de cima) e o zoom do minimapa: folga curta, para não roubar o joystick nem o giro da câmera ali perto
		if p.distance_to(c) <= b.raio * 1.15 + (8.0 if b.get("tl", false) or b.get("mini", false) else FOLGA_BOTAO):
			return true
		if b.acao == "basico" and _arco_padrao(): # o arco inteiro das skills (inclui os vãos entre elas)
			var v := p - c
			if v.length() <= 172.0 + 33.0 * 1.15 + FOLGA_ARCO and v.x <= 0.0 + b.raio and v.y <= b.raio:
				return true
	return false

# o toque pega o botão do zoom? (ele encosta na borda do minimapa: o toque nele não abre o mapa)
func _no_zoom(p: Vector2) -> bool:
	var b := botao("zoom")
	return not b.is_empty() and not b.oculto and not modo_construcao and _combate.visible and p.distance_to(_centro(b)) <= b.raio * 1.15

# distância entre os dois primeiros dedos da câmera (0 se não tem dois)
func _dist_pinca() -> float:
	if _cam_dedos.size() < 2:
		return 0.0
	var v: Array = _cam_dedos.values()
	return (v[0] as Vector2).distance_to(v[1])

# o botão continua apertado só enquanto algum dedo está nele (o ataque básico repete só assim)
func segurando(acao: String) -> bool:
	for o in _toques.values():
		if o == acao:
			return true
	return false

# solta todos os dedos de uma vez, avisando cada botão (menu abriu, app saiu da tela, toque perdido)
func soltar_tudo() -> void:
	var tinha: Array = _toques.values()
	_painel_dedo = -1
	_toques.clear()
	_inicio.clear()
	_cam_dedos.clear()
	_pinca = 0.0
	if not (minimapa and minimapa.aberto): # André 2026-12-09: abrir e fechar o mapa mantém o cadeado (main.gd passo_trava pausa)
		destravar() # menu abriu, app saiu da tela: para de andar sozinho
	mover = Vector2.ZERO
	for b in botoes:
		_troca_comb(b.apertado, false)
		b.apertado = false
	for o in tinha:
		if o != "joy" and o != "cam" and o != "morto":
			soltou.emit(o)

# o Android às vezes não manda o "soltou" (notificação puxada, app minimizado, tela bloqueada): solta tudo
func _notification(what: int) -> void:
	if what in [NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_WM_WINDOW_FOCUS_OUT]:
		if not _toques.is_empty():
			soltar_tudo()

func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:hud", us_parte)
		if us_parte >= 1000:
			L_parte.ev("hud", t0_parte)

func _process_parte(dt: float) -> void:
	if _trava_seg >= 0.0 and not trava and _toques.values().has("joy") and _no_cadeado():
		_trava_seg += dt
		_joy_ctl.queue_redraw()
		if _trava_seg >= TRAVA_SEGURAR:
			_trava_seg = 0.0
			apertou.emit("travar")
	elif _trava_seg > 0.0:
		_trava_seg = 0.0
		_joy_ctl.queue_redraw()
	if acoes_embaixo:
		_arrumar_acoes()
	if _painel_dedo >= 0:
		_painel_t += dt
		if _painel_t >= SEGURAR:
			_painel_dedo = -1
			if editor and not bloqueado:
				soltar_tudo()
				editor.abrir()
	if _aviso_t > 0:
		_aviso_t -= dt
	if _destaque_t > 0:
		_destaque_t -= dt
	if _dano_t > 0:
		_dano_t -= dt
	_combate_a = move_toward(_combate_a, 1.0 if em_combate else 0.0, dt / (0.25 if em_combate else 0.8))
	for b in botoes:
		if b.pronto_t > 0.0:
			b.pronto_t -= dt
		if b.nega_t > 0.0:
			b.nega_t -= dt
	# fade de 0,15 s da HUD de combate (janela do NPC)
	_combate.modulate.a = move_toward(_combate.modulate.a, 0.0 if (esconder_combate or caido) and not editando else 1.0, dt / (0.6 if caido else 0.15))
	_combate.visible = _combate.modulate.a > 0.0
	# FPS (auditoria 2026-11-11, Teste no celular: sem a interface a lógica caía de 15 para 9,6 ms): o painel e os
	# botões eram redesenhados todo quadro (cada círculo e cada texto refeito do zero). Agora só quando algo que
	# aparece mudou, ou todo quadro enquanto há coisa animando (aviso, dano, recarga, joystick, edição). O brilho
	# que respira no selo do nível é lento: 15 vezes por segundo bastam.
	var q := Engine.get_process_frames()
	var tem_aviso: bool = _aviso_t > 0 or _destaque_t > 0
	_avisos_camada.visible = visible # a camada de cima some junto com o HUD (cinemática, login)
	if tem_aviso or _avisos_tinha: # anima enquanto há aviso (e uma vez mais ao acabar, para sumir)
		_avisos.queue_redraw()
	_avisos_tinha = tem_aviso
	var anim_fundo: bool = editando or _dano_t > 0 or (vida < 0.3 and vida > 0.0)
	var anim_tela: bool = anim_fundo or editando or canal >= 0.0 or _combate_a > 0.0
	# FPS (varredura 2026-11-12): as barras entram no sinal arredondadas a 1/512 (menos de 1 pixel da barra: a vida e a
	# mana enchendo devagar redesenhavam o painel todo quadro sem mudar nada na tela). Se só as barras mudaram, o painel
	# redesenha em quadro par (30 vezes por segundo, como o brilho do selo que já era 15).
	var bl: Array = buffs.do_heroi() if buffs else []
	var corre := false # algum buff com tempo correndo: o anel encolhe a cada quadro em que o painel era refeito
	for it in bl:
		if float(it.falta) > 0.0:
			corre = true
			break
	var st := [snappedf(vida, BARRA_Q), snappedf(mana, BARRA_Q), snappedf(estamina, BARRA_Q), snappedf(vigor, BARRA_Q), snappedf(xp, BARRA_Q),
		texto_vida, texto_mana, texto_vigor, nivel, nome, modo, escudo, sem_folego, canal_vila, canal_vila_txt, painel_d, painel_s, retrato, _tela.size,
		buffs.assinatura(bl) if buffs else ""] # buffs e debuffs do herói (buffs.gd): ícone entra ou sai na hora
	var velho: bool = anim_tela or q % 4 == 0 or _muda_tela(st, _sinal_tela, q) # a regra de antes (o painel inteiro)
	if velho:
		_sinal_tela = st
		# o que pulsa (halo do nível; número do nível e halo do combate; aro de dentro do combate) em todo quadro da regra
		# de antes; os medalhões parados só quando o que eles mostram muda (o nível; o selo de combate entrando e saindo)
		_selos[0].queue_redraw()
		_selos[2].queue_redraw()
		_selos[4].queue_redraw()
		var s1 := [nivel, painel_d, painel_s]
		if s1 != _selo_sinal[0]:
			_selo_sinal[0] = s1
			_selos[1].queue_redraw()
		var s2 := [_combate_a, painel_d, painel_s]
		if s2 != _selo_sinal[1]:
			_selo_sinal[1] = s2
			_selos[3].queue_redraw()
		# as outras camadas: só se o que cada uma desenha mudou desde o último desenho dela (tudo o que ela lê)
		var garantia := q % 32 == 0
		var sf := [painel_d, painel_s, retrato, nome, _tela.size] # borda vermelha (anima), fundo, retrato (ou a letra)
		if garantia or anim_fundo or _fundo_anim or sf != _sinal_fundo:
			_sinal_fundo = sf
			_fundo_anim = anim_fundo
			_tela_fundo.queue_redraw()
		var sc := [nome, vida, texto_vida, escudo, mana, texto_mana, sem_folego, estamina, vigor, texto_vigor, xp, painel_d, painel_s]
		if garantia or editando or sc != _sinal_c1: # nome, barras (valor exato) e textos, XP com 2 casas
			_sinal_c1 = sc
			_tela.queue_redraw()
		var sb := [st[st.size() - 1], editando, painel_d, painel_s] # os ícones; com tempo correndo, o anel anda todo quadro
		if garantia or corre or sb != _sinal_buffs:
			_sinal_buffs = sb
			_tela_buffs.queue_redraw()
		var so := [_sinal_patente(), editando, painel_d, painel_s, canal, canal_vila, canal_vila_txt, _tela.size, Idioma.atual]
		if garantia or so != _sinal_topo: # patente e as barras de concentrar
			_sinal_topo = so
			_tela_topo.queue_redraw()
	var joy: bool = _toques.values().has("joy") or trava
	if joy or _joy_tinha: # o joystick redesenha sozinho (e uma vez mais ao soltar, para sumir)
		_joy_ctl.queue_redraw()
	_joy_tinha = joy
	if _combate.visible:
		var anim_comb: bool = editando
		for b in botoes:
			if b.cd > 0.0 or b.pronto_t > 0.0 or b.nega_t > 0.0 or b.get("ligado", false):
				anim_comb = true
				break
		var sc := _sinal_comb
		if _comb_sempre or _comb_trocas != _comb_trocas_vistas or botoes.size() != _comb_n or modo_construcao != _comb_mc \
				or editando != _comb_ed or _combate.size != _comb_tam:
			_comb_trocas_vistas = _comb_trocas
			_comb_n = botoes.size()
			_comb_mc = modo_construcao
			_comb_ed = editando
			_comb_tam = _combate.size
			sc = [modo_construcao, editando, _combate.size] # editando: ao fechar o modo de editar, os botões ocultos somem na hora (André 2026-11-14)
			for b in botoes:
				sc.append([b.oculto, b.cor, b.borda, b.travado, b.sem_mana, b.get("n", -1), b.icone, b.apertado, b.raio, b.canto, b.d, b.s])
			_comb_sempre = not (sc == sc.duplicate(true))
		# FPS (conselho de auditoria 2026-11-13): só a animação (recarga, brilho de pronto, tremidinha) redesenha a cada 2
		# quadros, como as barras; mudança de estado redesenha na hora
		if sc != _sinal_comb or (anim_comb and (q % 2 == 0 or editando)):
			_sinal_comb = sc
			_combate.queue_redraw()

# o sinal mudou de um jeito que aparece agora: barras (arredondadas) só em quadro par; o resto na hora
func _muda_tela(st: Array, ant: Array, q: int) -> bool:
	return st != ant and (q % 2 == 0 or ant.size() != st.size() or st.slice(5) != ant.slice(5))

# o que a patente mostra: o mesmo que _desenhar_topo passa para Patente.desenhar (degrau, anel e a raça, que dá a cor)
func _sinal_patente():
	if not (m and m.P):
		return null
	var pt := Patente.do_prog(m.P.prog, m.P.agora_ms())
	return [int(pt.i), float(pt.pct), str(m.online.eu_raca) if m.online else ""]

# joystick e botões (num Control próprio, para sumir com fade quando a janela de um NPC abre)
func _desenhar_combate() -> void:
	var f := ThemeDB.fallback_font
	# joystick: camada própria (_joy_ctl), atrás dos botões
	# botões
	for b in botoes:
		if (b.oculto or modo_construcao) and not editando: # no modo de edição aparecem todos (Coletar e Falar também)
			continue
		var c := _centro(b)
		if b.nega_t > 0.0: # tremidinha de "não deu"
			c.x += sin(b.nega_t * 90.0) * 5.0 * (b.nega_t / 0.25)
		var r: float = b.raio * (0.94 if b.apertado else 1.0)
		_combate.draw_circle(c + Vector2(0, 3), r, Color(0, 0, 0, 0.35))
		_combate.draw_circle(c, r, b.cor)
		var cor_borda: Color = COR_BORDA if b.cor == COR_FUNDO else b.cor.lightened(0.35)
		if b.borda != null:
			cor_borda = b.borda
		_combate.draw_circle(c, r, cor_borda, false, 2.5)
		var ligado: bool = b.get("ligado", false)
		if ligado: # disparada ligada (direção de arte): âmbar da estamina, pulso discreto de ~1,2 s (escala 1,00-1,04, anel 0,5-0,9)
			var pulso: float = 0.5 + 0.5 * sin(Time.get_ticks_msec() / 1000.0 * TAU / 1.2)
			r *= 1.0 + 0.04 * pulso
			_combate.draw_circle(c, r - 2.0, Color(0.93, 0.82, 0.32, 0.92))
			_combate.draw_circle(c, r - 1.0, Color("8a6a2a"), false, 2.5) # borda escura: o círculo não some no âmbar
			_combate.draw_circle(c, r + 3.0, Color(0.93, 0.82, 0.32, 0.5 + 0.4 * pulso), false, 2.0)
		var t := icone(b.icone)
		if t:
			var s := r * 1.15
			# ligado: ícone no marrom escuro do fundo, para não perder contraste no âmbar
			var cor_ico: Color = Color(0.1, 0.088, 0.072) if ligado else (Color(1, 1, 1, 0.3) if b.travado or b.get("n", -1) == 0 else Color.WHITE)
			if b.has("n"): # poção pintada: um pouco maior, ocupa o círculo
				s = r * 1.45
			_combate.draw_texture_rect(t, Rect2(c - Vector2(s, s) * 0.5, Vector2(s, s)), false, Menu.tinta(t, cor_ico))
		if b.travado: # ainda não liberada no nível do herói
			_combate.draw_circle(c, r, Color(0, 0, 0, 0.35))
		elif b.sem_mana and b.cd <= 0.0: # sem mana: apagado com véu azul
			_combate.draw_circle(c, r, Color(0.05, 0.1, 0.3, 0.55))
		if b.pronto_t > 0.0: # voltou a ficar pronta: anel que abre e some
			var k: float = 1.0 - b.pronto_t / 0.45
			_combate.draw_circle(c, r * (1.0 + 0.35 * k), Color(cor_borda.lightened(0.4), 0.85 * (1.0 - k)), false, 3.0)
		if b.has("n"): # quantas tem na bolsa, embaixo à direita (contorno escuro: lê em cima do frasco)
			var tn := str(b.n)
			var pn := c + Vector2(r * 0.42, r * 0.98)
			_combate.draw_string_outline(fonte, pn, tn, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, 4, Color(0, 0, 0, 0.85))
			_combate.draw_string(fonte, pn, tn, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color(1, 0.92, 0.7) if b.n > 0 else Color(0.75, 0.7, 0.65))
		if b.cd > 0.0:
			var frac: float = b.cd / b.cd_max
			_combate.draw_arc(c, r * 0.5, -PI / 2, -PI / 2 + TAU * frac, 24, Color(0, 0, 0, 0.55), r, true)
			var txt := str(int(ceil(b.cd)))
			var w := f.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 20).x
			_combate.draw_string(f, c + Vector2(-w * 0.5, 7), txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color.WHITE)

func desenhar_joystick(c: CanvasItem, centro: Vector2, dir: Vector2) -> void:
	c.draw_circle(centro, 96 * joy_s, Color(1, 1, 1, 0.12))
	c.draw_circle(centro, 96 * joy_s, Color(1, 1, 1, 0.25), false, 2.0)
	# Auto run (main.gd corrida_auto): o anel de dentro marca a zona de andar; fora dele o dedo corre e a bolinha fica laranja
	var auto: bool = m != null and m.has_method("corrida_auto") and m.corrida_auto()
	var correndo: bool = auto and m.mov != null and m.mov.disparada and dir.length() >= m.AUTO_CORRE
	if auto:
		c.draw_circle(centro, m.AUTO_CORRE * JOY_RAIO * joy_s, Color(1, 1, 1, 0.35), false, 2.0)
	c.draw_circle(centro + dir * JOY_RAIO * joy_s, 40 * joy_s, Color(1, 0.62, 0.25, 0.7) if correndo else Color(1, 1, 1, 0.55))

func _barra(pos: Vector2, tam: Vector2, frac: float, cor: Color, texto: String) -> void:
	_tela.draw_rect(Rect2(pos, tam), Color(0, 0, 0, 0.45))
	_tela.draw_rect(Rect2(pos, Vector2(tam.x * clamp(frac, 0.0, 1.0), tam.y)), cor)
	var f := ThemeDB.fallback_font
	var w := f.get_string_size(texto, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
	_tela.draw_string_outline(f, pos + Vector2((tam.x - w) * 0.5, tam.y - 4), texto, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, 3, Color(0, 0, 0, 0.7))
	_tela.draw_string(f, pos + Vector2((tam.x - w) * 0.5, tam.y - 4), texto, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color.WHITE)

# barra fina com um brilho em cima (estamina e vigor)
func _barra_fina(pos: Vector2, tam: Vector2, frac: float, cor: Color, claro: Color) -> void:
	_tela.draw_rect(Rect2(pos - Vector2(1, 1), tam + Vector2(2, 2)), Color(0, 0, 0, 0.55))
	var w: float = tam.x * clampf(frac, 0.0, 1.0)
	if w > 0.5:
		_tela.draw_rect(Rect2(pos, Vector2(w, tam.y)), cor)
		_tela.draw_rect(Rect2(pos, Vector2(w, max(1.0, tam.y * 0.35))), Color(claro, 0.55))

# simbolozinho na frente da barra: estamina = o boneco correndo do botão de disparada (é ela que gasta a estamina);
# vigor = picareta (o ⛏️ do Quimera: vigor é a energia de trabalhar); traço branco tingido com a cor da barra
func _icone_barra(qual: String, c: Vector2, cor: Color) -> void:
	var nome := "disparada" if qual == "estamina" else "picareta"
	if not _icones.has("barra_" + nome):
		_icones["barra_" + nome] = Menu.icone_tex(nome)
	var tx: Texture2D = _icones["barra_" + nome]
	if tx == null:
		return
	var t := 13.0
	var r := Rect2(c - Vector2(t, t) * 0.5, Vector2(t, t))
	for o in [Vector2(-1, 0), Vector2(1, 0), Vector2(0, -1), Vector2(0, 1)]: # contorno escuro
		_tela.draw_texture_rect(tx, Rect2(r.position + o, r.size), false, Color(0, 0, 0, 0.8))
	_tela.draw_texture_rect(tx, r, false, cor.lerp(Color.WHITE, 0.15))

# XP (Quimera): barra um pouco mais alta com "XP" à esquerda e o percentual com 2 casas à direita, letra pequena
func _barra_xp(pos: Vector2, tam: Vector2) -> void:
	_tela.draw_rect(Rect2(pos, tam), Color(0, 0, 0, 0.5))
	var w: float = tam.x * clampf(xp, 0.0, 1.0)
	if w > 0.5:
		_tela.draw_rect(Rect2(pos, Vector2(w, tam.y)), Color(0.66, 0.42, 0.82))
		_tela.draw_rect(Rect2(pos, Vector2(w, 3)), Color(0.9, 0.74, 1.0, 0.6))
	_tela.draw_rect(Rect2(pos, tam), Color(0.62, 0.48, 0.26, 0.45), false, 1.0)
	var f := ThemeDB.fallback_font
	var pct := Idioma.decimal("%.2f%%" % (clamp(xp, 0.0, 1.0) * 100.0))
	var y := pos.y + tam.y - 2.0
	for t in [["XP", pos.x + 5.0], [pct, pos.x + tam.x - 5.0 - f.get_string_size(pct, HORIZONTAL_ALIGNMENT_LEFT, -1, 10).x]]:
		_tela.draw_string_outline(f, Vector2(t[1], y), t[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 10, 3, Color(0, 0, 0, 0.75))
		_tela.draw_string(f, Vector2(t[1], y), t[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(1, 1, 1, 0.95) if t[0] != "XP" else Color(0.92, 0.85, 1.0, 0.9))

# borda vermelha da tela: golpe recebido (forte e rápida) ou vida abaixo de 30% (fraca, pulsando)
func _borda_dano() -> void:
	var a: float = clamp(_dano_t / 0.35, 0.0, 1.0) * 0.45
	if vida < 0.3 and vida > 0.0:
		a = max(a, (0.3 - vida) / 0.3 * (0.16 + 0.08 * sin(Time.get_ticks_msec() / 1000.0 * 5.0)))
	if a <= 0.01:
		return
	var t := _tela.size
	var faixas := 10
	var larg: float = min(t.x, t.y) * 0.11
	for i in faixas:
		var k: float = 1.0 - float(i) / faixas
		var w: float = larg / faixas
		var c := Color(0.75, 0.02, 0.02, a * k * k)
		var o: float = w * i
		_tela_fundo.draw_rect(Rect2(o, o, t.x - o * 2.0, w), c)
		_tela_fundo.draw_rect(Rect2(o, t.y - o - w, t.x - o * 2.0, w), c)
		_tela_fundo.draw_rect(Rect2(o, o + w, w, t.y - (o + w) * 2.0), c)
		_tela_fundo.draw_rect(Rect2(t.x - o - w, o + w, w, t.y - (o + w) * 2.0), c)

# parte 17: camada de baixo (borda vermelha, fundo do painel e retrato)
func _desenhar_fundo() -> void:
	_borda_dano()
	# painel do herói (lugar e tamanho do modo de edição: desenha em coordenadas próprias com escala)
	_tela_fundo.draw_set_transform(PAINEL.position + painel_d, 0.0, Vector2(painel_s, painel_s))
	var p0 := Vector2.ZERO
	_tela_fundo.draw_rect(Rect2(p0, PAINEL.size), Color(0.08, 0.07, 0.06, 0.74))
	_tela_fundo.draw_rect(Rect2(p0, PAINEL.size), Color(0.62, 0.48, 0.26, 0.55), false, 1.5)
	_retrato_heroi(p0 + Vector2(42, 42), 32.0)

# parte 17: as camadas dos selos, por cima do retrato e embaixo do nome e das barras (i = qual pedaço, na ordem de antes)
func _desenhar_selo(i: int) -> void:
	var ci: Control = _selos[i]
	ci.draw_set_transform(PAINEL.position + painel_d, 0.0, Vector2(painel_s, painel_s))
	var p0 := Vector2.ZERO
	if i <= 2:
		_selo_nivel(ci, p0 + Vector2(68, 70), i)
	if i >= 2 and _combate_a > 0.0:
		_selo_combate(ci, p0 + Vector2(24, 70), _combate_a, i - 2) # 4 px dentro da borda do painel, com o halo

func _desenhar() -> void:
	var f := ThemeDB.fallback_font
	# painel do herói (lugar e tamanho do modo de edição: desenha em coordenadas próprias com escala)
	_tela.draw_set_transform(PAINEL.position + painel_d, 0.0, Vector2(painel_s, painel_s))
	var p0 := Vector2.ZERO
	_tela.draw_string(f, p0 + Vector2(92, 24), nome.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color(0.95, 0.75, 0.4))
	_barra(p0 + Vector2(92, 31), Vector2(225, 17), vida, Color(0.8, 0.22, 0.2), texto_vida)
	if escudo: # Escudo Arcano ligado: moldura dourada na vida
		_tela.draw_rect(Rect2(p0 + Vector2(90, 29), Vector2(229, 21)), Color(1, 0.8, 0.35, 0.9), false, 2.0)
	_barra(p0 + Vector2(92, 51), Vector2(225, 17), mana, Color(0.22, 0.45, 0.85), texto_mana)
	# André 2026-11-07 (igual ao Quimera): embaixo da mana, estamina (amarela; sem fôlego fica ocre até voltar) e vigor
	# (dourado; acabando fica vermelho), cada uma com o seu simbolozinho; e o XP com "XP" e o percentual dentro da barra
	var cor_sta := Color(0.86, 0.6, 0.22) if sem_folego else Color(0.71, 0.88, 0.29) # verde-limão do Quimera (b6e04a)
	var cor_vig := Color(0.88, 0.29, 0.24) if vigor < 0.15 else Color(0.95, 0.77, 0.3) # dourado do Quimera (f2c94c)
	_icone_barra("estamina", p0 + Vector2(103, 74.5), cor_sta)
	_barra_fina(p0 + Vector2(113, 71), Vector2(204, 7), estamina, cor_sta, Color(0.96, 1.0, 0.7))
	_icone_barra("vigor", p0 + Vector2(103, 84.5), cor_vig)
	_barra_fina(p0 + Vector2(113, 82), Vector2(204, 5), vigor, cor_vig, Color(1.0, 0.96, 0.7))
	if texto_vigor != "":
		var fv := ThemeDB.fallback_font
		var wv := fv.get_string_size(texto_vigor, HORIZONTAL_ALIGNMENT_LEFT, -1, 8).x
		_tela.draw_string_outline(fv, p0 + Vector2(113 + 204 - wv - 2, 87.5), texto_vigor, HORIZONTAL_ALIGNMENT_LEFT, -1, 8, 3, Color(0, 0, 0, 0.8))
		_tela.draw_string(fv, p0 + Vector2(113 + 204 - wv - 2, 87.5), texto_vigor, HORIZONTAL_ALIGNMENT_LEFT, -1, 8, Color.WHITE)
	_barra_xp(p0 + Vector2(92, 91), Vector2(225, 11))

# parte 17: buffs e debuffs do herói (André 2026-11-25, buffs.gd): fileira de ícones logo à direita da barra de vida;
# tocar = dica. Camada própria, por cima das barras (o anel do tempo anda sem refazer o resto do painel)
func _desenhar_buffs() -> void:
	if buffs:
		_tela_buffs.draw_set_transform(PAINEL.position + painel_d, 0.0, Vector2(painel_s, painel_s))
		var bl: Array = buffs.do_heroi() if not editando else []
		if bl.is_empty():
			buffs.limpar("heroi")
		else:
			var bp := Vector2(PAINEL.size.x + 6.0, 29.0)
			buffs.desenhar(_tela_buffs, "heroi", bl, bp, 24.0, PAINEL.position + painel_d + bp * painel_s, painel_s, 8)

# parte 17: camada de cima (patente e as barras de concentrar), por cima dos buffs, como antes
func _desenhar_topo() -> void:
	var f := ThemeDB.fallback_font
	_tela_topo.draw_set_transform(PAINEL.position + painel_d, 0.0, Vector2(painel_s, painel_s))
	# Patente de Guerra (André 2026-11-26, patente.gd): escudo com o anel de 0 a 100% até a próxima, embaixo dos buffs
	_patente_rect = Rect2()
	if m and m.P and not editando:
		var pt := Patente.do_prog(m.P.prog, m.P.agora_ms())
		var pc := Vector2(PAINEL.size.x + 26.0, 80.0)
		Patente.desenhar(_tela_topo, pc, 19.0, str(m.online.eu_raca) if m.online else "", int(pt.i), float(pt.pct))
		_patente_rect = Rect2(PAINEL.position + painel_d + (pc - Vector2(24, 24)) * painel_s, Vector2(48, 48) * painel_s)
	_tela_topo.draw_set_transform(Vector2.ZERO)
	if canal >= 0.0 and canal_vila: # Voltar para a vila: barra própria no meio da tela, acima dos botões (direção de arte)
		var tam := Vector2(280, 10)
		# acima da cabeça (nos pés ela some no brilho do círculo). André 2026-12-22 ("tem um aviso meia boca na tela"): nunca
		# por baixo do aviso do meio da tela (_desenhar_avisos: fundo de 124 a 160 numa linha); o fundo da barra começa em 172
		var pc := Vector2((_tela.size.x - tam.x) * 0.5, maxf(_tela.size.y * 0.3, 196.0))
		_tela_topo.draw_rect(Rect2(pc - Vector2(4, 24), tam + Vector2(8, 28)), Color(0.03, 0.025, 0.02, 0.6)) # fundo escuro: lê contra qualquer luz
		_tela_topo.draw_rect(Rect2(pc, tam), Color(0.05, 0.04, 0.03, 0.7))
		_tela_topo.draw_rect(Rect2(pc, Vector2(tam.x * clamp(canal, 0.0, 1.0), tam.y)), Color(1.0, 0.78, 0.38))
		_tela_topo.draw_rect(Rect2(pc - Vector2(1, 1), tam + Vector2(2, 2)), Color(0.925, 0.81, 0.55, 0.9), false, 1.0)
		var tv := Idioma.frase(canal_vila_txt)
		var wv := f.get_string_size(tv, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x
		_tela_topo.draw_string_outline(f, Vector2((_tela.size.x - wv) * 0.5, pc.y - 6), tv, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, 4, Color(0, 0, 0, 0.6))
		_tela_topo.draw_string(f, Vector2((_tela.size.x - wv) * 0.5, pc.y - 6), tv, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(1, 0.9, 0.68))
	elif canal >= 0.0: # concentrando a magia
		var tam := Vector2(240, 10)
		var pc := Vector2((_tela.size.x - tam.x) * 0.5, _tela.size.y - 150)
		_tela_topo.draw_rect(Rect2(pc - Vector2(2, 2), tam + Vector2(4, 4)), Color(0, 0, 0, 0.55))
		_tela_topo.draw_rect(Rect2(pc, Vector2(tam.x * clamp(canal, 0.0, 1.0), tam.y)), Color(0.75, 0.55, 1.0))
		_tela_topo.draw_rect(Rect2(pc - Vector2(2, 2), tam + Vector2(4, 4)), COR_BORDA, false, 1.5)

# aviso e destaque (subiu de nível, comando do time): mesmo desenho de antes, na camada de cima (_avisos_camada)
func _desenhar_avisos() -> void:
	var f := ThemeDB.fallback_font
	if _aviso_t > 0:
		# várias linhas (André 2026-11-22: o resumo dos recrutas "numa linha só, n consigo ver na tela toda"): uma embaixo
		# da outra, cada uma centralizada, com o fundo escuro atrás de todas
		var linhas := aviso_txt.split("\n")
		var w := 0.0
		for l in linhas:
			w = maxf(w, f.get_string_size(l, HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x)
		var a: float = clamp(_aviso_t, 0.0, 1.0)
		# fundo escuro atrás do texto: por cima da mochila aberta ele precisa ler contra os quadros do menu
		_avisos.draw_rect(Rect2((_avisos.size.x - w) * 0.5 - 14.0, 150.0 - 26.0, w + 28.0, 36.0 + 28.0 * (linhas.size() - 1)), Color(0.05, 0.04, 0.03, 0.6 * a))
		for i in linhas.size():
			var wl := f.get_string_size(linhas[i], HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x
			var y := 150.0 + 28.0 * i
			_avisos.draw_string_outline(f, Vector2((_avisos.size.x - wl) * 0.5, y), linhas[i], HORIZONTAL_ALIGNMENT_LEFT, -1, 22, 5, Color(0, 0, 0, 0.6 * a))
			_avisos.draw_string(f, Vector2((_avisos.size.x - wl) * 0.5, y), linhas[i], HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color(1, 0.92, 0.7, a))
	if _destaque_t > 0:
		var tam := 40
		var wd := f.get_string_size(destaque_txt, HORIZONTAL_ALIGNMENT_LEFT, -1, tam).x
		var ad: float = clamp(_destaque_t / 0.6, 0.0, 1.0) * clamp((3.2 - _destaque_t) / 0.15, 0.0, 1.0)
		var pd := Vector2((_avisos.size.x - wd) * 0.5, _avisos.size.y * 0.36)
		_avisos.draw_string_outline(f, pd, destaque_txt, HORIZONTAL_ALIGNMENT_LEFT, -1, tam, 10, Color(0.16, 0.08, 0.0, 0.85 * ad))
		_avisos.draw_string(f, pd, destaque_txt, HORIZONTAL_ALIGNMENT_LEFT, -1, tam, Color(1.0, 0.8, 0.3, ad))

# rosto do herói no círculo do painel (André 2026-11-06: "a foto do meu avatar, e não essa letra"); sem palco, a letra
func _retrato_heroi(c: Vector2, r: float) -> void:
	_tela_fundo.draw_circle(c, r + 1.0, Color(0.16, 0.13, 0.1))
	if retrato:
		var pts := PackedVector2Array()
		var uvs := PackedVector2Array()
		for i in 40:
			var a := TAU * i / 40.0
			var v := Vector2(cos(a), sin(a))
			pts.append(c + v * r)
			uvs.append(Vector2(0.5, 0.5) + v * 0.5)
		_tela_fundo.draw_colored_polygon(pts, Color.WHITE, uvs, retrato)
		_tela_fundo.draw_circle(c, r - 1.0, Color(0, 0, 0, 0.35), false, 3.0) # sombra por dentro da moldura
	else:
		_tela_fundo.draw_circle(c, r, Color(0.85, 0.42, 0.3))
		var f := ThemeDB.fallback_font
		_tela_fundo.draw_string(f, c + Vector2(-14, 10), nome.substr(0, 1), HORIZONTAL_ALIGNMENT_LEFT, -1, 30, Color.WHITE)
	_tela_fundo.draw_circle(c, r, Color(0.9, 0.75, 0.4), false, 3.0)
	_tela_fundo.draw_circle(c, r + 2.5, Color(0.35, 0.24, 0.1, 0.8), false, 1.5)

# selo de combate (André 2026-11-06: "algum símbolozinho identificando que a gente tá em combate"):
# medalhão de ferro com duas espadas cruzadas, do lado oposto ao do nível, com brilho vermelho que pulsa devagar
# parte: 0 = halo (pulsa), 1 = medalhão com as espadas e o aro dourado (parado), 2 = brilho vermelho de dentro (pulsa)
func _selo_combate(ci: CanvasItem, c: Vector2, a: float, parte: int) -> void:
	var t: float = relogio_teste if relogio_teste >= 0.0 else Time.get_ticks_msec() / 1000.0
	var pulso: float = 0.5 + 0.5 * sin(t * TAU / 1.4)
	var esc: float = lerp(0.6, 1.0, ease(a, 0.4)) # entra crescendo um pouco
	var r: float = 16.0 * esc # mesmo diâmetro do selo de nível
	if parte == 0:
		for i in 4: # halo vermelho macio, curto: fica dentro do painel (direção de arte)
			var k := float(i) / 4.0
			ci.draw_circle(c, r + 1.0 + 3.0 * (1.0 - k), Color(0.95, 0.22, 0.12, (0.06 + 0.08 * pulso) * (k + 0.25) * a))
		return
	if parte == 1:
		ci.draw_circle(c + Vector2(0, 2), r, Color(0, 0, 0, 0.45 * a))
		ci.draw_circle(c, r, Color(0.2, 0.05, 0.04, a)) # fundo vinho escuro
		ci.draw_circle(c, r - 3.0 * esc, Color(0.42, 0.09, 0.06, a))
		ci.draw_circle(c + Vector2(-3, -4) * esc, 7.0 * esc, Color(1.0, 0.55, 0.4, 0.16 * a)) # reflexo em cima
		for lado in [-1.0, 1.0]: # duas espadas em X, ponta para cima (65 a 70% do miolo)
			_espadinha(ci, c, lado * 0.68, 13.0 * esc, a)
		# aro dourado igual ao do selo de nível; o brilho vermelho de dentro não passa de alfa 0,6
		ci.draw_circle(c, r, Color(1.0, 0.84, 0.45, a), false, 2.5)
		return
	ci.draw_circle(c, r - 3.5 * esc, Color(1.0, 0.45, 0.3, (0.25 + 0.35 * pulso) * a), false, 1.0)

# espada pequena (lâmina, guarda dourada, cabo e pomo), girada em `ang` a partir da vertical, centro em c
func _espadinha(ci: CanvasItem, c: Vector2, ang: float, tam: float, a: float) -> void:
	var u := Vector2(sin(ang), -cos(ang)) # para a ponta
	var v := Vector2(-u.y, u.x)
	var pt := func(x: float, y: float) -> Vector2: return c + u * ((y - 0.12) * tam) + v * (x * tam) # espada inteira centrada
	var contorno := Color(0.1, 0.04, 0.02, a)
	var lamina := PackedVector2Array([pt.call(-0.15, -0.25), pt.call(0.15, -0.25), pt.call(0.15, 0.76), pt.call(0.0, 1.0), pt.call(-0.15, 0.76)])
	ci.draw_colored_polygon(lamina, Color(0.847, 0.867, 0.898, a)) # d8dde5
	ci.draw_line(pt.call(0.0, -0.22), pt.call(0.0, 0.88), Color(0.6, 0.64, 0.7, a), 1.0) # fio do meio
	ci.draw_polyline(lamina + PackedVector2Array([lamina[0]]), contorno, 1.0)
	ci.draw_line(pt.call(-0.38, -0.28), pt.call(0.38, -0.28), contorno, 4.2) # guarda (contorno)
	ci.draw_line(pt.call(-0.35, -0.28), pt.call(0.35, -0.28), Color(1.0, 0.8, 0.38, a), 2.2)
	ci.draw_line(pt.call(0.0, -0.3), pt.call(0.0, -0.64), contorno, 4.0) # cabo de couro com contorno
	ci.draw_line(pt.call(0.0, -0.31), pt.call(0.0, -0.62), Color(0.45, 0.24, 0.1, a), 2.2)
	ci.draw_circle(pt.call(0.0, -0.73), 0.13 * tam, contorno) # pomo
	ci.draw_circle(pt.call(0.0, -0.73), 0.09 * tam, Color(1.0, 0.8, 0.38, a))

# selo do nível: medalhão dourado com brilho que respira, número grande (antes era uma bolinha quase escondida)
# parte: 0 = halo (pulsa), 1 = medalhão e o contorno do número (parado), 2 = o número (a cor pulsa)
func _selo_nivel(ci: CanvasItem, c: Vector2, parte: int) -> void:
	var t: float = relogio_teste if relogio_teste >= 0.0 else Time.get_ticks_msec() / 1000.0
	var pulso: float = 0.5 + 0.5 * sin(t * TAU / 2.7) # um ciclo de 2,7 s, suave, sem piscar (direção de arte)
	if parte == 0:
		for i in 5: # halo dourado macio
			var k := float(i) / 5.0
			ci.draw_circle(c, 17.0 + 9.0 * (1.0 - k), Color(1.0, 0.78, 0.3, (0.05 + 0.05 * pulso) * (k + 0.2)))
		return
	if parte == 1:
		ci.draw_circle(c + Vector2(0, 2), 16.0, Color(0, 0, 0, 0.45))
		ci.draw_circle(c, 16.0, Color(0.42, 0.2, 0.08)) # fundo cobre escuro
		ci.draw_circle(c, 13.0, Color(0.62, 0.32, 0.1))
		ci.draw_circle(c + Vector2(-3, -4), 7.0, Color(1.0, 0.75, 0.4, 0.22)) # reflexo em cima
		ci.draw_circle(c, 16.0, Color(1.0, 0.84, 0.45), false, 2.5)
		ci.draw_circle(c, 12.5, Color(0.98, 0.78, 0.38, 0.55), false, 1.0)
	var tn := str(nivel)
	var tam := 19 if tn.length() < 3 else 15
	var fn: Font = fonte if fonte else ThemeDB.fallback_font
	var sz := fn.get_string_size(tn, HORIZONTAL_ALIGNMENT_LEFT, -1, tam)
	var pos := c + Vector2(-sz.x * 0.5, sz.y * 0.32)
	if parte == 1:
		ci.draw_string_outline(fn, pos, tn, HORIZONTAL_ALIGNMENT_LEFT, -1, tam, 4, Color(0.2, 0.08, 0.0, 0.9))
	else:
		ci.draw_string(fn, pos, tn, HORIZONTAL_ALIGNMENT_LEFT, -1, tam, Color(1.0, 0.95, 0.75).lerp(Color(1.0, 1.0, 0.9), pulso * 0.5))
