extends Node
# Dungeon = outro mundo (André 2026-12-08: "todas as dungeons que a gente fizer vai ter essa vantagem"). Com o herói lá
# dentro de uma dungeon de grade, o app esconde o mundo de cima: chão, relevo, mar, mata, vilas, bases, túneis, as outras
# dungeons, o sol (e a sombra dele), os sons presos nesses pedaços, e quem está fora da dungeon (jogadores, NPCs e
# monstros: online.gd _detalhe_outros e main.gd lod_inimigos perguntam esconder_fora()). Os pedaços pesados também
# param de rodar (chão por perto, mato, vilas). Saiu da dungeon (corda, selo, botão Sair, morreu e foi para o totem):
# tudo volta como estava. O servidor continua simulando o mundo todo; só o desenho do app muda.
# Genérico: vale para toda dungeon de terreno.gd dungeons (dados/dungeons.json), sem nada por dungeon.
# A troca acontece atrás de uma cortina preta curta (CORTINA s), para não aparecer o mundo sumindo.
# MUNDO SEPARADO (André 2026-12-09: "entra no mundo como se fosse num mapa novo, nem que tenha tela de carregamento
# curta"): a dungeon não tem mais boca nem rampa. O selo (ou a fogueira) leva o time direto para dentro; aqui a tela de
# entrada fica preta com "Entrando na dungeon..." até o labirinto em volta do herói estar montado (ENTRADA_MAX s no máximo).

const ENTRA_S := 0.3 # s lá dentro antes de trocar (não pisca na boca)
const SAI_S := 0.5 # s fora antes de voltar
const LONGE_BOCA := 15.0 # m: troca só depois daqui, longe da boca (na boca ainda se vê o túnel)
const CORTINA := 0.18 # s para escurecer e para clarear
const TICK := 0.25
const ENTRADA_MIN := 0.35 # s: a tela de entrada fica no mínimo isso (não pisca)
const ENTRADA_MAX := 3.0 # s: e no máximo isso, mesmo se o labirinto ainda estiver montando

var m # main.gd
var ativo := false # o mundo de cima está escondido
var dg := {} # a dungeon de agora (terreno.gd dungeons)
var _t := 0.0
var _dentro_t := 0.0
var _fora_t := 0.0
var _escondidos: Array = [] # [nó, visível antes, process_mode antes, para_processo]
var _sons: Array = [] # [AudioStreamPlayer3D, pausado antes]
var _mobs := {} # nó -> monstro (main.gd inimigos) escondido por estar fora (volta na saída)
var _cortina: ColorRect
var _fase := 0 # 0 parado, 1 escurecendo, 2 clareando, 3 tela de entrada (preta, esperando o labirinto)
var _texto: Label
var _fase_t := 0.0
var _troca_para := false

func _init(main) -> void:
	m = main
	name = "MundoDungeon"

func _ready() -> void:
	var cl := CanvasLayer.new()
	cl.layer = 90
	add_child(cl)
	_cortina = ColorRect.new()
	_cortina.color = Color(0, 0, 0, 0)
	_cortina.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_cortina.set_anchors_preset(Control.PRESET_FULL_RECT)
	_cortina.visible = false
	cl.add_child(_cortina)
	_texto = Label.new()
	_texto.text = "Entrando na dungeon..."
	_texto.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_texto.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_texto.set_anchors_preset(Control.PRESET_FULL_RECT)
	_texto.add_theme_font_size_override("font_size", 30)
	_texto.add_theme_color_override("font_color", Color(0.85, 0.85, 0.9))
	_texto.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_texto.visible = false
	_cortina.add_child(_texto)

# a dungeon de grade onde o ponto está (vazio fora)
func dungeon_em(p: Vector3) -> Dictionary:
	var T = m.terreno
	if T == null or T.dungeons.is_empty() or m.mov == null or not m.mov.na_dungeon(p.x, p.z, p.y):
		return {}
	for D in T.dungeons:
		if D.has("caixa") and not (D.caixa as Rect2).has_point(Vector2(p.x, p.z)):
			continue
		var f := float(D.passo)
		var i := int(round((p.x - float(D.x0)) / f))
		var j := int(round((p.z - float(D.z0)) / f))
		if i >= 0 and j >= 0 and i < int(D.nx) and j < int(D.nz):
			return D
	return {}

# pergunta dos laços de jogadores, NPCs e monstros: este corpo deve sumir agora? (fora da dungeon com o herói lá dentro)
func esconder_fora(p: Vector3) -> bool:
	if not ativo:
		return false
	return dungeon_em(p + Vector3(0, 0.3, 0)).is_empty()

func _quer_dentro() -> Dictionary:
	if m.heroi == null or m.mov == null:
		return {}
	var hp: Vector3 = m.heroi.position
	var D := dungeon_em(hp)
	if D.is_empty():
		return {}
	# na boca (fim do túnel) o túnel e a luz de fora ainda aparecem: troca só longe dela (com poço, o salão 1 já é longe)
	if D.has("nos") and not D.nos.is_empty() and float(D.nos[0].get("r", 0.0)) > 0.0: # mundo separado: sem boca, já é dentro
		var b: Dictionary = D.nos[0]
		var lb: float = LONGE_BOCA if not ativo else LONGE_BOCA - 3.0 # não pisca no limite
		if Vector2(hp.x - float(b.x), hp.z - float(b.z)).length() < lb:
			return {}
	return D

func _process(dt: float) -> void:
	if _fase != 0:
		_cortina_passo(dt)
		return
	_t -= dt
	if _t > 0.0:
		return
	_t = TICK
	var D := _quer_dentro()
	if not D.is_empty():
		_fora_t = 0.0
		_dentro_t += TICK
		if not ativo and _dentro_t >= ENTRA_S:
			dg = D
			_comecar(true)
		elif ativo and str(D.get("id", "")) != str(dg.get("id", "")):
			dg = D # (não acontece: as dungeons não se encostam)
	else:
		_dentro_t = 0.0
		if ativo:
			_fora_t += TICK
			if _fora_t >= SAI_S:
				_comecar(false)
	if ativo:
		_mobs_fora()

# o selo / a fogueira / o renascer levou o herói para dentro (volta_vila.chegar com a altura do servidor): tela de
# entrada já preta, o mundo de cima some na hora e só clareia com o labirinto em volta montado
func entrar_ja(p: Vector3) -> void:
	var D := dungeon_em(p)
	if D.is_empty():
		return
	if ativo and str(D.get("id", "")) != str(dg.get("id", "")):
		_mostrar()
	dg = D
	if not ativo:
		_esconder()
	_dentro_t = ENTRA_S
	_fora_t = 0.0
	_fase = 3
	_fase_t = 0.0
	_cortina.color.a = 1.0
	_cortina.visible = true
	_texto.visible = true

func _labirinto_pronto() -> bool:
	for n in m.get_children():
		if n.get_script() == preload("res://dungeon.gd") and str(n.D.get("id", "")) == str(dg.get("id", "")):
			return n.pronto()
	return true

func _comecar(entrar: bool) -> void:
	_troca_para = entrar
	_fase = 1
	_fase_t = 0.0
	_cortina.visible = true

func _cortina_passo(dt: float) -> void:
	_fase_t += dt
	if _fase == 3:
		if _fase_t >= ENTRADA_MAX or (_fase_t >= ENTRADA_MIN and _labirinto_pronto()):
			_texto.visible = false
			_fase = 2
			_fase_t = 0.0
			if m.online != null and not m.coberto(): # a tela saiu: o herói volta a existir no mundo (ENTRADA_SEGURA.tela)
				m.online.enviar("entrei")
		return
	var k := clampf(_fase_t / CORTINA, 0.0, 1.0)
	if _fase == 1:
		_cortina.color.a = k
		if k >= 1.0:
			if _troca_para:
				_esconder()
			else:
				_mostrar()
			_fase = 2
			_fase_t = 0.0
	else:
		_cortina.color.a = 1.0 - k
		if k >= 1.0:
			_fase = 0
			_cortina.visible = false
			_t = 0.0

# nós que nunca somem: o herói, a câmera, a dungeon de agora, o céu e quem não é desenho
func _fica(n: Node, ents: Dictionary) -> bool:
	if not (n is Node3D) or n == m.heroi or n == m.camera or ents.has(n):
		return true
	if n is WorldEnvironment or n == m.fx or n == m.trabalho: # efeitos e trabalho: o que nasce lá dentro (golpes, coleta)
		return true
	if n.get_script() == preload("res://dungeon.gd"):
		return str(n.D.get("id", "")) == str(dg.get("id", ""))
	if n == m.sol:
		return false
	# o que anda junto do herói (lanterna, montaria, rastro) está lá dentro com ele: fica
	return not dungeon_em((n as Node3D).global_position + Vector3(0, 0.3, 0)).is_empty()

# os corpos que os laços já cuidam (sumir por posição): não entram na varredura
func _entidades() -> Dictionary:
	var e := {}
	for x in m.inimigos:
		if is_instance_valid(x.no):
			e[x.no] = true
	for n in m.npcs:
		if is_instance_valid(n.no):
			e[n.no] = true
	if m.online != null:
		for id in m.online.outros:
			var o: Dictionary = m.online.outros[id]
			if is_instance_valid(o.no):
				e[o.no] = true
			if o.get("montaria") != null and is_instance_valid(o.montaria.no):
				e[o.montaria.no] = true
	return e

# pedaços pesados que também param de rodar (chão por perto, mato, vilas...): o resto só some da tela
func _para_processo(n: Node) -> bool:
	if n == m.mato or n == m.vilas_mundo or n == m.cenario or n == m.relevo or n == m.construcao or n == m.base_cla:
		return true
	var s = n.get_script()
	return s != null and str(s.resource_path).get_file() in ["mundo_terreno.gd", "pedras_encosta.gd", "mata_perto.gd"]

func _esconder() -> void:
	ativo = true
	_escondidos.clear()
	_sons.clear()
	var ents := _entidades()
	for n in m.get_children():
		if _fica(n, ents):
			continue
		var pp := _para_processo(n)
		_escondidos.append([n, n.visible, n.process_mode, pp])
		n.visible = false
		if pp:
			n.process_mode = Node.PROCESS_MODE_DISABLED
		for a in n.find_children("*", "AudioStreamPlayer3D", true, false):
			_sons.append([a, a.stream_paused])
			a.stream_paused = true
	_mobs_fora()
	if m.online != null:
		m.online._detalhe_t = 0.0 # os jogadores de fora somem já no próximo quadro

func _mostrar() -> void:
	ativo = false
	for x in _escondidos:
		if is_instance_valid(x[0]):
			x[0].visible = x[1]
			if x[3]:
				x[0].process_mode = x[2]
	_escondidos.clear()
	for x in _sons:
		if is_instance_valid(x[0]):
			x[0].stream_paused = x[1]
	_sons.clear()
	for no in _mobs:
		if is_instance_valid(no) and str(_mobs[no].get("estado", "")) != "morto":
			no.visible = true
	_mobs.clear()
	dg = {}
	if m.online != null:
		m.online._detalhe_t = 0.0

# monstros de fora (mundo de cima): somem enquanto o herói está lá dentro; os de dentro aparecem como sempre
func _mobs_fora() -> void:
	for e in m.inimigos:
		if not is_instance_valid(e.no):
			continue
		var fora := dungeon_em(e.no.position + Vector3(0, 0.3, 0)).is_empty()
		if fora and e.no.visible:
			e.no.visible = false
			_mobs[e.no] = e
		elif not fora and _mobs.has(e.no):
			if str(e.get("estado", "")) != "morto":
				e.no.visible = true
			_mobs.erase(e.no)
