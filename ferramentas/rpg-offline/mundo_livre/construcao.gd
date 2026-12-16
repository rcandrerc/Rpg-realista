extends Node
# CONSTRUÇÃO dentro do jogo (André 2026-12-16, depois de jogar a primeira versão separada): "eu queria que tudo
# continuasse igual como era o jogo e só adicionasse recursos", "ela perdeu o pulo, o rolamento, todos os skills",
# "quero matar monstros e ao mesmo tempo mexer no terreno" e "a barrinha de ação com 10 opções ficou perfeita".
# Então as Terras Livres agora são um lugar do jogo (mapa.gd montar_livre) com tudo dele (joystick, Atacar, skills,
# Rolar, poção, mochila, monstros, experiência) e este nó só soma a barra de 10 espaços e o que ela faz:
# - Espada: o jogo como sempre.
# - Picareta, pá e machado: o botão Atacar mexe no que está na mira (segurar quebra o bloco inteiro da grade de 1 m;
#   o anel na mira mostra quanto falta). Monstro perto na frente? O mesmo botão vira golpe normal da arma.
# - Blocos de terra, pedra e areia: cada toque em Atacar põe um no contorno verde.
# - Três espaços de peça (piso, parede, telhado... escolhidas no botão Construir): Atacar constrói, Girar gira.
# O que sai vai para os materiais das Terras (terra, pedra, areia, madeira, palha), salvos com a ilha.

const DL = preload("res://mundo_livre/dados_livres.gd")
const Ferramentas = preload("res://mundo_livre/ferramentas3d.gd")
const E = preload("res://estado.gd")

const ARQUIVO := "user://terras_livres.save"
const VERSAO := 3
const ARVORE_VOLTA := 600.0
const ALCANCE := 9.0 # m da Yukmei até onde ela mexe
const ALCANCE_RAIO := 30.0
# a barra de 10 espaços
const BARRA := ["espada", "picareta", "pa", "machado", "bloco_terra", "bloco_pedra", "bloco_areia", "peca0", "peca1", "peca2"]
const TOM := Color(0.86, 0.72, 0.42)
const D = preload("res://dados.gd")
# Metas do construtor (André 2026-12-16: "mais intuitivo, mais interativo, mais gamificado"): uma de cada vez, com o
# jeito de fazer embaixo (servem de passo a passo para quem chega) e prêmio de ouro e experiência do jogo.
# [id, texto, conta, quanto, dica, ouro, xp (em monstros do nível dela)]
const METAS := [
	["cavar", "Cave 5 blocos", "cavados", 5, "Toque na pá (3) e segure Atacar mirando o chão", 30, 2],
	["arvore", "Derrube uma árvore", "arvores", 1, "Machado (4): segure Atacar mirando o tronco", 30, 2],
	["por", "Ponha 10 blocos", "postos", 10, "Bloco de terra (5): cada toque em Atacar põe um", 40, 3],
	["piso", "Construa 4 pisos", "pisos", 4, "Espaço 8: mire o chão e toque em Atacar", 50, 3],
	["parede", "Levante 4 paredes", "paredes", 4, "Espaço 9: a parede encaixa na beira do piso; Girar vira", 60, 4],
	["telhado", "Cubra com 2 telhados", "telhados", 2, "Espaço 0: mire o alto das paredes", 60, 4],
	["porta", "Ponha uma porta", "portas", 1, "Toque no espaço 9 de novo e escolha Parede com porta", 60, 4],
	["pedra", "Quebre 10 pedras", "pedras", 10, "Picareta (2): cave fundo, lá embaixo é pedra", 70, 5],
	["minerio", "Ache 3 minérios", "minerios", 3, "Minério e gema saem da pedra funda", 80, 6],
	["monstro", "Derrote 5 monstros nas Terras", "monstros", 5, "Espada (1) ou qualquer coisa na mão perto deles", 80, 6],
	["ponte", "Atravesse o rio com uma ponte", "pontes", 1, "Construir: Ponte de tábuas ou Arco de ponte", 100, 8],
	["tesouro", "Ache um tesouro enterrado", "tesouros", 1, "Brilho dourado no chão: cave embaixo dele", 100, 8],
	["tesouros", "Ache os 6 tesouros da ilha", "tesouros", 6, "Os brilhos aparecem de perto; o mapa da ilha ajuda", 300, 20],
]
const TESOUROS := 6

var jogo
var mapa
var terreno
var pecas
var inv := {}
var slot := 0
var modo_pa := 0
var pecas_barra := ["piso", "parede_enxaimel", "telhado"]
var giro_peca := 0.0
var arvores_tiradas := {} # i -> hora (unix)
var mira := {}
var _quebra := {}
var _usou_em := -9.0 # última vez que Atacar mexeu no chão (segurar = chamadas seguidas)
var _por_t := 0.0
var _anim_t := 0.0
var _acao_nossa_ate := 0.0
var _plano_y = null
var _resto_terra := 0.0
var _sujo := false
var _salvar_t := 0.0
var _ferramenta: Node3D
var _ferr_tipo := ""
var _texturas := {}
var contorno: MeshInstance3D
var contorno_por: MeshInstance3D
var disco: MeshInstance3D
var fantasma: MeshInstance3D
var _fantasma_tipo := ""
var mat_ok: StandardMaterial3D
var mat_nao: StandardMaterial3D
var camada: CanvasLayer
var tela: Control
var janela: Control
var fonte: Font
var progresso := -1.0
var dica := ""
var _escolhendo_peca := -1
var contas := {}
var meta := 0
var tesouros: Array = [] # [{c: Vector3i (local), achado, brilho}]
var _meta_brilho := 0.0

# ---------------------------------------------------------------- salvar

static func ler_save() -> Dictionary:
	if not FileAccess.file_exists(ARQUIVO):
		return {}
	var f := FileAccess.open(ARQUIVO, FileAccess.READ)
	if f == null:
		return {}
	var d = f.get_var()
	f.close()
	if not (d is Dictionary) or not (int(d.get("versao", 0)) in [1, 2, VERSAO]):
		return {}
	# árvores cortadas: lista (v1) ou i -> hora; as de mais de 10 minutos nascem de novo
	var agora_u := Time.get_unix_time_from_system()
	var td := {}
	var tiradas = d.get("arvores_tiradas", {})
	if tiradas is Array:
		for i in tiradas:
			td[int(i)] = agora_u
	elif tiradas is Dictionary:
		for i in tiradas:
			if agora_u - float(tiradas[i]) < ARVORE_VOLTA:
				td[int(i)] = float(tiradas[i])
	d["arvores_tiradas_d"] = td
	return d

func preparar(j, salvo: Dictionary) -> void:
	jogo = j
	mapa = j.mapa
	terreno = mapa.terreno
	pecas = mapa.pecas
	name = "Construcao"
	for k in DL.ORDEM_ITENS:
		inv[k] = 0
	var iv = salvo.get("inv", {})
	if iv is Dictionary:
		for k in iv:
			if inv.has(k):
				inv[k] = maxi(0, int(iv[k]))
	var pb = salvo.get("pecas_barra", [])
	if pb is Array and pb.size() == 3:
		for i in 3:
			if pecas.TIPOS.has(str(pb[i])):
				pecas_barra[i] = str(pb[i])
	slot = clampi(int(salvo.get("slot_barra", 0)), 0, BARRA.size() - 1)
	arvores_tiradas = salvo.get("arvores_tiradas_d", {})
	var ct = salvo.get("contas", {})
	if ct is Dictionary:
		contas = ct.duplicate()
	meta = clampi(int(salvo.get("meta", 0)), 0, METAS.size())
	_tesouros(salvo.get("tesouros_achados", []))
	if not salvo.has("meta"):
		E.aviso("Terras Livres: a barra de 10 espaços fica embaixo. Toque num espaço para pegar a ferramenta, o bloco ou a peça.", Color(0.75, 0.95, 1.0))
	fonte = jogo.hud.fonte_negrito
	_marcadores()
	camada = CanvasLayer.new()
	camada.layer = 6
	add_child(camada)
	tela = Control.new()
	tela.set_anchors_preset(Control.PRESET_FULL_RECT)
	tela.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tela.draw.connect(_desenhar)
	camada.add_child(tela)
	_atualizar_dica()

func salvar() -> void:
	if terreno == null:
		return
	var dados := {
		"versao": VERSAO,
		"terreno": terreno.salvar(),
		"pecas": pecas.salvar(),
		"arvores_tiradas": arvores_tiradas,
		"inv": inv,
		"slot_barra": slot,
		"pecas_barra": pecas_barra,
		"contas": contas,
		"meta": meta,
		"tesouros_achados": tesouros.filter(func(t): return t.achado).map(func(t): return tesouros.find(t)),
	}
	var f := FileAccess.open(ARQUIVO + ".novo", FileAccess.WRITE)
	if f == null:
		return
	f.store_var(dados)
	f.close()
	DirAccess.rename_absolute(ARQUIVO + ".novo", ARQUIVO)
	_sujo = false
	terreno.mudou = false

func sair() -> void:
	salvar()
	terreno.esperar_tudo()
	_guardar_ferramenta()
	if jogo.heroi:
		jogo.heroi.mostrar_arma(true)

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_CLOSE_REQUEST:
		if terreno and (_sujo or terreno.mudou):
			salvar()

# ---------------------------------------------------------------- barra (os botões são do hud.gd)

func item_do_slot(i: int) -> String:
	var id: String = BARRA[i]
	if id.begins_with("peca"):
		return "peca"
	return id

func peca_do_slot(i: int) -> String:
	var id: String = BARRA[i]
	return pecas_barra[int(id.substr(4))] if id.begins_with("peca") else ""

func rects_barra(s: Vector2) -> Array:
	# entre o joystick e o botão Rolar (que fica em s.x - 410)
	var lado := clampf((s.x - 470.0 - 30.0) / 10.5, 44.0, 62.0)
	var esp := 5.0
	var total := lado * 10 + esp * 9
	var x0 := maxf(18.0, (s.x - 452.0) - total)
	var l := []
	for i in BARRA.size():
		l.append(Rect2(x0 + i * (lado + esp), s.y - lado - 10, lado, lado))
	return l

func rect_girar(s: Vector2) -> Rect2:
	var r: Rect2 = rects_barra(s)[0]
	return Rect2(r.position.x, r.position.y - 58, 104, 46)

func botoes_hud(s: Vector2) -> Array:
	var l := []
	var rs := rects_barra(s)
	for i in rs.size():
		l.append({"id": "cons_slot%d" % i, "ret": rs[i], "texto": "", "cons": true})
	if item_do_slot(slot) == "peca":
		l.append({"id": "cons_girar", "ret": rect_girar(s), "texto": "Girar", "cons": true})
	return l

func apertou(id: String) -> void:
	if id.begins_with("cons_slot"):
		escolher(int(id.substr(9)))
	elif id == "cons_girar":
		giro_peca = wrapf(giro_peca + PI * 0.5, 0.0, TAU)
	jogo.som("clique")

func escolher(i: int) -> void:
	i = clampi(i, 0, BARRA.size() - 1)
	var mesmo := i == slot
	slot = i
	_quebra = {}
	progresso = -1.0
	_plano_y = null
	var it := item_do_slot(i)
	if mesmo and it == "pa":
		modo_pa = (modo_pa + 1) % DL.MODOS_PA.size()
		E.aviso("Pá: " + DL.MODOS_PA[modo_pa][1], Color(1, 0.9, 0.6))
	elif mesmo and it == "peca":
		abrir_construir(int(BARRA[i].substr(4)))
	_atualizar_dica()

func _atualizar_dica() -> void:
	var it := item_do_slot(slot)
	match it:
		"espada":
			dica = ""
		"pa":
			dica = "Pá: %s  ·  toque na pá de novo para trocar" % DL.MODOS_PA[modo_pa][1]
		"picareta":
			dica = "Picareta: segure Atacar para quebrar pedra"
		"machado":
			dica = "Machado: corta árvores e desmonta peças"
		"peca":
			var t := peca_do_slot(slot)
			dica = "%s (%s)  ·  toque de novo para trocar" % [pecas.nome(t), DL.texto_custo(DL.CUSTO.get(t, {}))]
		_:
			dica = "Bloco de %s: cada toque em Atacar põe um" % DL.nome_item(it.substr(6)).to_lower()

# ---------------------------------------------------------------- o botão Atacar

# jogo.atacar() pergunta primeiro aqui: true = foi usar a ferramenta (não bate)
func usar_mao() -> bool:
	var it := item_do_slot(slot)
	if it == "espada" or jogo.heroi.morto or jogo.heroi.montado:
		return false
	if _monstro_na_frente():
		return false
	if mira.is_empty():
		return false
	var agora: float = E.relogio
	var seguido := agora - _usou_em < 0.25
	var dt := clampf(agora - _usou_em, 0.0, 0.1) if seguido else 0.0
	_usou_em = agora
	match it:
		"bloco_terra", "bloco_pedra", "bloco_areia":
			if not seguido or agora >= _por_t:
				_por_t = agora + 0.3
				_por_bloco(it.substr(6))
		"peca":
			if not seguido:
				_por_peca()
		"pa":
			var modo: String = DL.MODOS_PA[modo_pa][0]
			if modo == "cavar":
				_quebrar(it, dt, not seguido)
			elif not seguido or agora >= _por_t:
				_por_t = agora + 0.15
				_moldar(modo, not seguido)
		_:
			_quebrar(it, dt, not seguido)
	return true

func _monstro_na_frente() -> bool:
	var h: Vector3 = jogo.heroi.position
	if jogo.alvo and is_instance_valid(jogo.alvo) and jogo.alvo.vivo() and jogo.alvo.position.distance_to(h) < 4.0:
		return true
	for m in jogo.monstros:
		if m.vivo() and m.position.distance_to(h) < 3.2:
			return true
	return false

func _golpe_anim() -> void:
	var agora: float = E.relogio
	if agora < _anim_t:
		return
	_anim_t = agora + 0.5
	_acao_nossa_ate = agora + 0.55
	if mira.has("pos"):
		jogo._virar(mira.pos)
	jogo.heroi.acao("minerar", 0.5, 1.5, 0.08, 0.2)

# segurar Atacar: quebra bloco, árvore, arbusto ou peça (o anel na mira mostra quanto falta)
func _quebrar(ferr: String, dt: float, primeiro: bool) -> void:
	var chave := ""
	var total := 0.0
	var vezes: Dictionary = DL.FERRAMENTA_VEZES.get(ferr, DL.FERRAMENTA_VEZES.mao)
	if mira.get("peca") != null:
		chave = "peca:%d" % mira.peca.no.get_instance_id()
		total = DL.PECA_TEMPO * float(vezes.get("peca", 1.0))
	elif int(mira.get("arvore", -1)) >= 0:
		var a = _arvore(int(mira.arvore))
		if a == null:
			return
		chave = "arvore:%d" % int(mira.arvore)
		total = DL.ARBUSTO_TEMPO if a.arbusto else DL.ARVORE_TEMPO * float(vezes.get("arvore", 1.0))
	elif mira.has("bloco"):
		var b: Vector3i = mira.bloco
		if not terreno.solido(b) or b.y <= 1:
			return
		var info: Array = DL.CHAO.get(terreno.material_em(b.x, b.y, b.z), DL.CHAO[0])
		var vz := float(vezes.get(info[0], 1.0))
		if vz < 0.0:
			if primeiro:
				E.aviso("Pedra só sai com a picareta", Color(1, 0.8, 0.6))
				jogo.som("erro")
			progresso = -1.0
			return
		chave = "bloco:%d,%d,%d" % [b.x, b.y, b.z]
		total = float(info[1]) * vz
	else:
		return
	if _quebra.get("chave", "") != chave:
		_quebra = {"chave": chave, "feito": 0.0, "total": maxf(total, 0.05), "peca": mira.get("peca")}
	_quebra.feito += dt if not primeiro else 0.12 # toque solto: uma pancada
	progresso = _quebra.feito / _quebra.total
	if E.relogio >= _anim_t:
		_golpe_anim()
		if chave.begins_with("arvore") or chave.begins_with("peca"):
			jogo.som("cortar")
		else:
			jogo.som("minerar%d" % (1 + randi() % 2), 1.25 if total < 0.6 else 1.0)
	if _quebra.feito >= _quebra.total:
		_quebrou()

func _quebrou() -> void:
	var chave: String = _quebra.chave
	var peca = _quebra.get("peca")
	_quebra = {}
	progresso = -1.0
	jogo.som("pegar")
	if chave.begins_with("peca:"):
		if peca != null and peca in pecas.pecas:
			_dar(DL.CUSTO.get(peca.tipo, {}), (peca.no as Node3D).position + Vector3(0, 1, 0))
			pecas.tirar(peca)
	elif chave.begins_with("arvore:"):
		var a = _arvore(int(chave.substr(7)))
		if a != null:
			_dar(DL.ARBUSTO_DA if a.arbusto else DL.ARVORE_DA, (a.no as Node3D).position + Vector3(0, 1.5, 0))
			if not a.arbusto:
				_contar("arvores")
			_tirar_arvore(a)
	else:
		var c := chave.substr(6).split(",")
		var b := Vector3i(int(c[0]), int(c[1]), int(c[2]))
		var mt: int = terreno.tirar_bloco(b)
		if mt >= 0:
			var item: String = DL.CHAO.get(mt, DL.CHAO[0])[0]
			_dar({item: 1}, Vector3(b) + mapa.LIVRE_O)
			_contar("cavados")
			if mt == terreno.ROCHA:
				_contar("pedras")
				_minerio(b)
			_arvores_soltas(b + Vector3i(0, 1, 0))
			_ver_tesouro(b)
	_sujo = true

func _por_bloco(item: String) -> void:
	if int(inv.get(item, 0)) <= 0:
		E.aviso("Sem %s: cave com a pá ou a picareta para juntar" % DL.nome_item(item).to_lower(), Color(1, 0.8, 0.6))
		jogo.som("erro")
		return
	if not mira.has("lugar"):
		return
	var l: Vector3i = mira.lugar
	var c: Vector3 = Vector3(l) + mapa.LIVRE_O
	var h: Vector3 = jogo.heroi.position
	if absf(c.x - h.x) < 0.8 and absf(c.z - h.z) < 0.8 and c.y + 0.5 > h.y + 0.05 and c.y - 0.5 < h.y + 1.6:
		if c.y + 0.5 <= h.y + 0.6:
			jogo.heroi.position.y = c.y + 0.55 # bloco embaixo dos pés: ela sobe nele
		else:
			E.aviso("Saia de onde o bloco vai ficar", Color(1, 0.8, 0.6))
			return
	if terreno.por_bloco(l, DL.BLOCO_MATERIAL[item]):
		inv[item] = int(inv[item]) - 1
		_contar("postos")
		jogo._particulas(c, _cor_item(item), 6, 1.5, 0.4, 0.12)
		_golpe_anim()
		jogo.som("passo_pedra0", 0.8)
		_sujo = true

func _por_peca() -> void:
	var t := peca_do_slot(slot)
	var custo: Dictionary = DL.CUSTO.get(t, {})
	if not _tem(custo):
		E.aviso("Falta " + _falta(custo), Color(1, 0.8, 0.6))
		jogo.som("erro")
		return
	var lugar := _lugar_peca(mira.pos)
	if pecas.repetida(t, lugar.pos, lugar.giro):
		E.aviso("Já tem essa peça aí", Color(1, 0.8, 0.6))
		return
	var caixa: AABB = Transform3D(Basis(Vector3.UP, lugar.giro), lugar.pos) * pecas.malha(t).get_aabb()
	var h: Vector3 = jogo.heroi.position
	if caixa.intersects(AABB(h + Vector3(-0.3, 0.05, -0.3), Vector3(0.6, 1.55, 0.6))):
		if caixa.end.y > h.y + 0.6:
			E.aviso("Saia de onde a peça vai ficar", Color(1, 0.8, 0.6))
			return
		jogo.heroi.position.y = caixa.end.y + 0.05
	pecas.colocar(t, lugar.pos, lugar.giro)
	_gastar(custo)
	if t in ["piso", "fundacao"]:
		_contar("pisos")
	elif t in ["parede_madeira", "parede_enxaimel", "parede_pedra", "porta", "janela"]:
		_contar("paredes")
		if t == "porta":
			_contar("portas")
	elif t == "telhado":
		_contar("telhados")
	elif t in ["ponte", "arco_ponte"]:
		_contar("pontes")
	jogo._particulas(lugar.pos + Vector3(0, 0.5, 0), Color(0.85, 0.7, 0.45), 10, 2.0, 0.5, 0.14)
	_golpe_anim()
	jogo.som("passo_madeira0", 0.85)
	_sujo = true

func _lugar_peca(p: Vector3) -> Dictionary:
	var yaw: float = jogo.cam_yaw + PI
	var g := wrapf(round(yaw / (PI * 0.5)) * PI * 0.5 + giro_peca, 0.0, TAU)
	var t := peca_do_slot(slot)
	var l: Dictionary = pecas.encaixar(t, p, g, true)
	if not l.encaixou:
		var q: Vector3 = l.pos
		if t in ["piso", "fundacao"]:
			q.x = round(q.x - 0.5) + 0.5
			q.z = round(q.z - 0.5) + 0.5
		else:
			q.x = round(q.x)
			q.z = round(q.z)
		l.pos = q
	return l

# Aplainar, Suavizar e Caminho (a pá): a terra que sobra vai para os materiais, a que falta sai deles
func _moldar(modo: String, primeiro: bool) -> void:
	var p: Vector3 = mapa.local_livre(mira.pos)
	_golpe_anim()
	if modo == "caminho":
		terreno.mexer("pintar", p, 1.4, 1.0, terreno.CAMINHO)
		_sujo = true
		return
	if modo == "aplainar" and _plano_y == null:
		_plano_y = round(p.y - 0.5) + 0.5
	var c := Vector3(p.x, _plano_y if modo == "aplainar" else p.y, p.z)
	var r := 4
	var a := Vector3i(int(floor(c.x)) - r, int(floor(c.y)) - r - 1, int(floor(c.z)) - r)
	var b := Vector3i(int(ceil(c.x)) + r, int(ceil(c.y)) + r + 2, int(ceil(c.z)) + r)
	var antes: float = terreno.volume(a, b)
	if modo == "aplainar":
		if int(inv.terra) <= 0 and _precisa_terra(c):
			E.aviso("Aplainar para cima gasta terra: cave para juntar", Color(1, 0.8, 0.6))
		terreno.mexer("aplainar", c, 2.5, 1.0 if primeiro else 0.5, -1, _plano_y)
	else:
		terreno.mexer("suavizar", c, 2.0, 1.0 if primeiro else 0.5)
	_resto_terra += antes - terreno.volume(a, b)
	var inteiro := int(_resto_terra) if _resto_terra > 0.0 else -int(ceil(-_resto_terra))
	if inteiro != 0:
		_resto_terra -= inteiro
		if inteiro > 0:
			_dar({"terra": inteiro})
		else:
			inv.terra = maxi(0, int(inv.terra) + inteiro)
	_sujo = true

func _precisa_terra(c: Vector3) -> bool:
	return terreno.densidade(int(round(c.x)), int(round(c.y)) - 1, int(round(c.z))) <= 0.0

# ---------------------------------------------------------------- materiais

func _dar(itens: Dictionary, onde = null) -> void:
	var y := 0.0
	for k in itens:
		inv[k] = int(inv.get(k, 0)) + int(itens[k])
		# número subindo de onde saiu (sem encher a lista de avisos)
		var p: Vector3 = onde if onde != null else jogo.heroi.position + Vector3(0, 2.0, 0)
		jogo._numero(p + Vector3(0, y, 0), "+%d %s" % [int(itens[k]), DL.nome_item(k)], _cor_item(k).lightened(0.35), 0.8)
		y += 0.35
		if onde != null and y < 0.4:
			jogo._particulas(p, _cor_item(k), 12, 3.0, 0.6, 0.13)
	_sujo = true

func _cor_item(k: String) -> Color:
	return {"terra": Color(0.55, 0.38, 0.22), "pedra": Color(0.6, 0.6, 0.6), "areia": Color(0.9, 0.78, 0.5),
		"madeira": Color(0.6, 0.42, 0.25), "palha": Color(0.95, 0.82, 0.4)}.get(k, Color(0.9, 0.85, 0.7))

# ---------------------------------------------------------------- metas, minério e tesouro

func _contar(k: String, n := 1) -> void:
	contas[k] = int(contas.get(k, 0)) + n
	_sujo = true
	while meta < METAS.size() and int(contas.get(METAS[meta][2], 0)) >= int(METAS[meta][3]):
		var m: Array = METAS[meta]
		var nv := int(E.s.nivel)
		var ouro := int(float(m[5]) * (1.0 + nv * 0.05))
		var xp: float = D.xp_monstro(nv) * float(m[6])
		E.s.ouro = int(E.s.ouro) + ouro
		E.ganhar_xp(xp)
		jogo.hud.faixa("META DE CONSTRUTOR!", "%s  ·  +%d ouro e experiência" % [m[1], ouro], Color(1, 0.85, 0.35))
		jogo.som("nivel", 1.1)
		jogo._onda(jogo.heroi.position, 3.0, Color(1, 0.85, 0.3))
		meta += 1
		_meta_brilho = 2.5

func matou() -> void:
	_contar("monstros")

# minério da pedra funda: sai sempre igual do mesmo bloco (não dá para tirar de novo pondo e quebrando)
func _minerio(b: Vector3i) -> void:
	var fundo: float = terreno.altura_em(b.x, b.z) - b.y
	var v := float(hash(Vector3i(b.x * 7 + 3, b.y * 13 + 1, b.z * 17 + 5)) % 10000) / 10000.0
	var id := ""
	if v < 0.11:
		id = "minerio_cobre"
	elif v < 0.16 and fundo > 4.0:
		id = "minerio_ferro"
	elif v < 0.175 and fundo > 6.0:
		id = "gema_ametista_1"
	elif v < 0.19:
		id = "frag_0"
	if id == "" or not E.dar_item(id, 1):
		return
	var nome: String = D.ITENS[id].nome if D.ITENS.has(id) else id
	E.aviso("Achou %s! (vai para a Mochila)" % nome, Color(1, 0.85, 0.45), {"id": id, "q": 1})
	jogo._numero(Vector3(b) + mapa.LIVRE_O + Vector3(0, 0.6, 0), nome + "!", Color(1, 0.85, 0.35), 1.0)
	jogo._particulas(Vector3(b) + mapa.LIVRE_O, Color(1, 0.85, 0.35), 16, 3.5, 0.7, 0.12)
	jogo.som("moedas", 1.2)
	_contar("minerios")

func _tesouros(achados: Array) -> void:
	var r := RandomNumberGenerator.new()
	r.seed = 6060
	var tent := 0
	while tesouros.size() < TESOUROS and tent < 400:
		tent += 1
		var x := r.randi_range(14, terreno.LX - 14)
		var z := r.randi_range(14, terreno.LZ - 14)
		var h: float = terreno.altura_em(x, z)
		if h < terreno.AGUA + 1.5:
			continue
		var perto := false
		for t in tesouros:
			if Vector2(t.c.x, t.c.z).distance_to(Vector2(x, z)) < 18.0:
				perto = true
		if perto:
			continue
		var c := Vector3i(x, int(floor(h)) - 2 - r.randi_range(0, 2), z)
		var t := {"c": c, "achado": tesouros.size() in achados, "brilho": null}
		tesouros.append(t)
		if not t.achado:
			t.brilho = _brilho(Vector3(x, h + 0.25, z) + mapa.LIVRE_O)

func _brilho(p: Vector3) -> Node3D:
	var pt := CPUParticles3D.new()
	pt.amount = 7
	pt.lifetime = 1.6
	pt.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	pt.emission_sphere_radius = 0.55
	pt.direction = Vector3(0, 1, 0)
	pt.spread = 20.0
	pt.initial_velocity_min = 0.3
	pt.initial_velocity_max = 0.7
	pt.gravity = Vector3.ZERO
	var curva := Curve.new()
	curva.add_point(Vector2(0, 0))
	curva.add_point(Vector2(0.3, 1))
	curva.add_point(Vector2(1, 0))
	pt.scale_amount_curve = curva
	var q := QuadMesh.new()
	q.size = Vector2(0.14, 0.14)
	var m: StandardMaterial3D = jogo._mat_brilho(Color(1, 0.85, 0.35))
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_texture = mapa._bolinha()
	q.material = m
	pt.mesh = q
	pt.visibility_range_end = 30.0
	mapa.add_child(pt)
	pt.position = p
	return pt

func _ver_tesouro(b: Vector3i) -> void:
	for t in tesouros:
		if t.achado:
			continue
		var c: Vector3i = t.c
		if absi(c.x - b.x) <= 1 and absi(c.y - b.y) <= 1 and absi(c.z - b.z) <= 1:
			_abrir_tesouro(t)

func _abrir_tesouro(t: Dictionary) -> void:
	t.achado = true
	if t.brilho and is_instance_valid(t.brilho):
		t.brilho.queue_free()
	t.brilho = null
	var p: Vector3 = Vector3(t.c) + mapa.LIVRE_O
	var nv := int(E.s.nivel)
	var ouro := 60 + nv * 8
	E.s.ouro = int(E.s.ouro) + ouro
	E.ganhar_xp(D.xp_monstro(nv) * 4.0)
	var premio: Array = [["pocao_vida", 2], ["gema_ametista_1", 1], ["frag_0", 3], ["minerio_ferro", 3], ["essencia", 1]].pick_random()
	if E.dar_item(premio[0], premio[1]):
		var nome: String = D.ITENS[premio[0]].nome if D.ITENS.has(premio[0]) else premio[0]
		E.aviso("Tesouro enterrado! +%d ouro e %d %s" % [ouro, premio[1], nome], Color(1, 0.85, 0.35), {"id": premio[0], "q": premio[1]})
	var bau: Node3D = mapa.por("res://modelos/masmorra/chest_gold.gltf", p + Vector3(0, -0.4, 0), jogo.cam_yaw, 0.8)
	var tw := bau.create_tween()
	tw.tween_property(bau, "position:y", p.y + 0.3, 0.5).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_interval(2.0)
	tw.tween_property(bau, "scale", Vector3.ONE * 0.01, 0.4)
	tw.tween_callback(bau.queue_free)
	jogo._particulas(p + Vector3(0, 0.5, 0), Color(1, 0.85, 0.35), 30, 4.5, 0.9, 0.14)
	jogo._numero(p + Vector3(0, 1.4, 0), "+%d ouro" % ouro, Color(1, 0.85, 0.35), 1.2)
	jogo.som("bau")
	jogo.som("moedas")
	jogo.hud.faixa("TESOURO!", "%d de %d tesouros da ilha" % [tesouros.filter(func(x): return x.achado).size(), TESOUROS], Color(1, 0.85, 0.35))
	_contar("tesouros")

func _tem(custo: Dictionary) -> bool:
	for k in custo:
		if int(inv.get(k, 0)) < int(custo[k]):
			return false
	return true

func _gastar(custo: Dictionary) -> void:
	for k in custo:
		inv[k] = int(inv.get(k, 0)) - int(custo[k])

func _falta(custo: Dictionary) -> String:
	var l := []
	for k in DL.ORDEM_ITENS:
		if custo.has(k) and int(inv.get(k, 0)) < int(custo[k]):
			l.append("%d %s" % [int(custo[k]) - int(inv.get(k, 0)), DL.nome_item(k)])
	return ", ".join(l)

# ---------------------------------------------------------------- árvores

func _arvore(i: int):
	for a in mapa.arvores_livres:
		if a.i == i:
			return a
	return null

func _tirar_arvore(a: Dictionary) -> void:
	var no: Node3D = a.no
	mapa.arvores_livres.erase(a)
	arvores_tiradas[a.i] = Time.get_unix_time_from_system()
	for c in no.find_children("*", "StaticBody3D", true, false):
		c.queue_free()
	var tw := no.create_tween()
	tw.tween_property(no, "rotation:z", PI * 0.45, 0.6).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_property(no, "scale", Vector3.ONE * 0.01, 0.3)
	tw.tween_callback(no.queue_free)

func _arvores_soltas(p: Vector3i) -> void:
	var w: Vector3 = Vector3(p) + mapa.LIVRE_O
	for a in mapa.arvores_livres.duplicate():
		var q: Vector3 = (a.no as Node3D).position
		if absf(q.x - w.x) < 0.9 and absf(q.z - w.z) < 0.9 and absf(q.y - w.y) < 1.2:
			_dar(DL.ARBUSTO_DA if a.arbusto else DL.ARVORE_DA)
			_tirar_arvore(a)

# ---------------------------------------------------------------- mira

func ponto_mira() -> Vector2:
	var v: Vector2 = tela.get_viewport_rect().size
	return Vector2(v.x * 0.5, v.y * 0.42)

func ler_mira(p: Vector2) -> Dictionary:
	var cam: Camera3D = jogo.cam
	if cam == null:
		return {}
	var o := cam.project_ray_origin(p)
	var d := cam.project_ray_normal(p)
	var q := PhysicsRayQueryParameters3D.create(o, o + d * ALCANCE_RAIO, 3)
	var r := cam.get_world_3d().direct_space_state.intersect_ray(q)
	if r.is_empty():
		return {}
	var pos: Vector3 = r.position
	if pos.distance_to(jogo.heroi.position + Vector3(0, 0.9, 0)) > ALCANCE:
		return {}
	var n: Vector3 = r.normal
	var m := {"pos": pos, "normal": n, "peca": pecas.peca_de(r.collider), "arvore": -1}
	if r.collider and r.collider.has_meta("arvore"):
		m.arvore = int(r.collider.get_meta("arvore"))
	var lp: Vector3 = mapa.local_livre(pos)
	if r.collider and r.collider.has_meta("terreno"):
		var b := Vector3i((lp - n * 0.35).round())
		if not terreno.solido(b):
			var melhor := b
			var md := 9.0
			for o2 in terreno.VIZ6:
				var q2: Vector3i = b + o2
				if terreno.solido(q2) and Vector3(q2).distance_to(lp) < md:
					md = Vector3(q2).distance_to(lp)
					melhor = q2
			b = melhor
		m["bloco"] = b
	var l := Vector3i((lp + n * 0.55).round())
	if terreno.solido(l):
		for o3 in terreno.VIZ6:
			var q3: Vector3i = l + o3
			if not terreno.solido(q3) and Vector3(q3).distance_to(lp) < 1.2:
				l = q3
				break
	m["lugar"] = l
	return m

# ---------------------------------------------------------------- quadro a quadro

func _process(dt: float) -> void:
	if terreno == null or jogo.titulo:
		return
	var it := item_do_slot(slot)
	mira = ler_mira(ponto_mira()) if (it != "espada" and janela == null and not jogo.ui.aberto()) else {}
	if E.relogio - _usou_em > 0.3:
		if not _quebra.is_empty():
			_quebra = {}
		progresso = -1.0
		_plano_y = null
	_mostrar_mira(it)
	_mostrar_ferramenta(it)
	terreno.foco = mapa.local_livre(jogo.heroi.position)
	_desenterrar()
	_salvar_t += dt
	if _salvar_t > 30.0:
		_salvar_t = 0.0
		if _sujo or terreno.mudou:
			salvar()
	tela.queue_redraw()

func _mostrar_ferramenta(it: String) -> void:
	var h = jogo.heroi
	if h == null or h.mao == null:
		return
	var quer := ""
	if it in ["picareta", "pa", "machado"]:
		quer = it
	# lutando (golpe, skill, rolar): a arma volta para a mão
	if h.ocupado() and E.relogio > _acao_nossa_ate:
		quer = ""
	if h.montado:
		quer = ""
	if quer != _ferr_tipo:
		_guardar_ferramenta()
		if quer != "":
			_ferramenta = Ferramentas.criar(quer)
			h.mao.add_child(_ferramenta)
			_ferramenta.position = Vector3(-0.02, 0.07, 0.02) # como a espada do jogo (heroi.gd vestir)
			_ferramenta.rotation_degrees = Vector3(0, 180, -90)
		_ferr_tipo = quer
	var com_arma: bool = quer == "" and not (it in ["bloco_terra", "bloco_pedra", "bloco_areia", "peca"] and not h.ocupado())
	h.mostrar_arma(com_arma or h.ocupado() and E.relogio > _acao_nossa_ate)

func _guardar_ferramenta() -> void:
	if _ferramenta and is_instance_valid(_ferramenta):
		_ferramenta.queue_free()
	_ferramenta = null
	_ferr_tipo = ""

func _marcadores() -> void:
	mat_ok = StandardMaterial3D.new()
	mat_ok.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_ok.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat_ok.albedo_color = Color(0.45, 1.0, 0.55, 0.38)
	mat_nao = mat_ok.duplicate()
	mat_nao.albedo_color = Color(1.0, 0.35, 0.3, 0.38)
	var linha := StandardMaterial3D.new()
	linha.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	linha.albedo_color = Color(1.0, 0.95, 0.75)
	contorno = MeshInstance3D.new()
	contorno.mesh = _malha_contorno(0.035)
	contorno.material_override = linha
	contorno.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	contorno.visible = false
	mapa.add_child(contorno)
	var linha_v := linha.duplicate()
	linha_v.albedo_color = Color(0.5, 1.0, 0.55)
	contorno_por = MeshInstance3D.new()
	contorno_por.mesh = contorno.mesh
	contorno_por.material_override = linha_v
	contorno_por.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	contorno_por.visible = false
	mapa.add_child(contorno_por)
	disco = MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 2.5
	cm.bottom_radius = 2.5
	cm.height = 0.06
	disco.mesh = cm
	var md := mat_ok.duplicate()
	md.albedo_color = Color(1.0, 0.9, 0.5, 0.3)
	disco.material_override = md
	disco.visible = false
	disco.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mapa.add_child(disco)

static func _malha_contorno(esp: float) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var h := 0.51
	for eixo in 3:
		for a in [-1.0, 1.0]:
			for b in [-1.0, 1.0]:
				var c := Vector3.ZERO
				var tam := Vector3.ONE * esp
				tam[eixo] = h * 2.0 + esp
				c[(eixo + 1) % 3] = a * h
				c[(eixo + 2) % 3] = b * h
				var bx := BoxMesh.new()
				bx.size = tam
				var arr := bx.get_mesh_arrays()
				var vs: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
				var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
				for i in idx:
					st.add_vertex(vs[i] + c)
	return st.commit()

func _mostrar_mira(it: String) -> void:
	contorno.visible = false
	contorno_por.visible = false
	disco.visible = false
	if fantasma:
		fantasma.visible = false
	var mat: ShaderMaterial = terreno.material
	if mira.is_empty():
		mat.set_shader_parameter("mira", Vector3(0, -1000, 0))
		return
	mat.set_shader_parameter("mira", mira.pos)
	var O: Vector3 = mapa.LIVRE_O
	match it:
		"peca":
			var t := peca_do_slot(slot)
			if _fantasma_tipo != t:
				if fantasma:
					fantasma.queue_free()
				fantasma = MeshInstance3D.new()
				fantasma.mesh = pecas.malha(t)
				fantasma.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				mapa.add_child(fantasma)
				_fantasma_tipo = t
			var lugar := _lugar_peca(mira.pos)
			fantasma.visible = true
			fantasma.global_position = lugar.pos
			fantasma.rotation = Vector3(0, lugar.giro, 0)
			var ok: bool = _tem(DL.CUSTO.get(t, {})) and not pecas.repetida(t, lugar.pos, lugar.giro)
			fantasma.material_override = mat_ok if ok else mat_nao
		"bloco_terra", "bloco_pedra", "bloco_areia":
			if mira.has("lugar"):
				contorno_por.visible = true
				contorno_por.global_position = Vector3(mira.lugar) + O
		"pa":
			var modo: String = DL.MODOS_PA[modo_pa][0]
			if modo == "aplainar":
				disco.visible = true
				var py: float = (_plano_y + O.y) if _plano_y != null else round(float(mira.pos.y) - 0.5) + 0.5
				disco.global_position = Vector3(mira.pos.x, py, mira.pos.z)
			elif modo == "cavar" and mira.has("bloco") and mira.get("peca") == null and int(mira.arvore) < 0:
				contorno.visible = true
				contorno.global_position = Vector3(mira.bloco) + O
		_:
			if mira.has("bloco") and mira.get("peca") == null and int(mira.arvore) < 0:
				contorno.visible = true
				contorno.global_position = Vector3(mira.bloco) + O
	# o contorno esquenta e treme enquanto o bloco vai quebrando
	var k := clampf(progresso, 0.0, 1.0)
	(contorno.material_override as StandardMaterial3D).albedo_color = Color(1.0, 0.95, 0.75).lerp(Color(1.0, 0.45, 0.15), k)
	contorno.scale = Vector3.ONE * (1.0 + 0.04 * k * sin(E.relogio * 40.0))

# um bloco em cima da Yukmei: ela sobe para a superfície (não fica presa dentro da terra)
var _desenterrar_t := 0.0
func _desenterrar() -> void:
	_desenterrar_t -= get_process_delta_time()
	if _desenterrar_t > 0.0:
		return
	_desenterrar_t = 0.2
	var j: Vector3 = mapa.local_livre(jogo.heroi.position)
	var x := int(round(j.x))
	var z := int(round(j.z))
	var y := int(round(j.y + 0.8))
	if terreno.densidade(x, y, z) <= 0.0:
		return
	for k in range(1, 12):
		if terreno.densidade(x, y + k, z) <= 0.0 and terreno.densidade(x, y + k + 1, z) <= 0.0:
			jogo.heroi.position.y = y + k - 0.4 + mapa.LIVRE_O.y
			return

# ---------------------------------------------------------------- desenho (barra, mira, anel)

func tex(id: String) -> Texture2D:
	if _texturas.has(id):
		return _texturas[id]
	var t: Texture2D = null
	for c in ["res://mundo_livre/icones/%s.png" % id, "res://icones/%s.png" % id]:
		if ResourceLoader.exists(c):
			t = load(c)
			break
	_texturas[id] = t
	return t

func _icone_slot(i: int) -> String:
	var it := item_do_slot(i)
	match it:
		"bloco_terra":
			return "terra"
		"bloco_pedra":
			return "bloco_pedra"
		"bloco_areia":
			return "areia"
		"peca":
			return peca_do_slot(i)
	return it

func _caixa(fundo: Color, borda: Color, b := 2) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = fundo
	sb.border_color = borda
	sb.set_border_width_all(b)
	sb.set_corner_radius_all(9)
	return sb

func _desenhar() -> void:
	if jogo.titulo or jogo.hud.modo_foto or jogo.ui.aberto():
		return
	var s: Vector2 = tela.get_viewport_rect().size
	var rs := rects_barra(s)
	for i in rs.size():
		var r: Rect2 = rs[i]
		var ativo := i == slot
		tela.draw_style_box(_caixa(Color(0.36, 0.25, 0.1, 0.95) if ativo else Color(0.13, 0.095, 0.065, 0.82), Color(1, 0.86, 0.5) if ativo else TOM, 3 if ativo else 2), r)
		var tx := tex(_icone_slot(i))
		var vazio := false
		var n := ""
		match item_do_slot(i):
			"bloco_terra":
				n = str(inv.terra)
				vazio = int(inv.terra) <= 0
			"bloco_pedra":
				n = str(inv.pedra)
				vazio = int(inv.pedra) <= 0
			"bloco_areia":
				n = str(inv.areia)
				vazio = int(inv.areia) <= 0
			"peca":
				vazio = not _tem(DL.CUSTO.get(peca_do_slot(i), {}))
		if tx:
			var m := 6.0
			tela.draw_texture_rect(tx, Rect2(r.position + Vector2(m, m), r.size - Vector2(m, m) * 2), false, Color(1, 1, 1, 0.45) if vazio and not ativo else Color.WHITE)
		if n != "":
			tela.draw_string_outline(fonte, r.position + Vector2(0, r.size.y - 5), n, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 5, 17, 5, Color(0, 0, 0, 0.85))
			tela.draw_string(fonte, r.position + Vector2(0, r.size.y - 5), n, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 5, 17, Color(1, 0.94, 0.82))
		tela.draw_string_outline(fonte, r.position + Vector2(5, 17), str((i + 1) % 10), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, 4, Color(0, 0, 0, 0.8))
		tela.draw_string(fonte, r.position + Vector2(5, 17), str((i + 1) % 10), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(1, 0.9, 0.7, 0.8))
	if item_do_slot(slot) == "peca":
		var rg := rect_girar(s)
		tela.draw_style_box(_caixa(Color(0.13, 0.095, 0.065, 0.82), TOM), rg)
		tela.draw_string_outline(fonte, rg.position + Vector2(0, 30), "Girar", HORIZONTAL_ALIGNMENT_CENTER, rg.size.x, 19, 5, Color(0, 0, 0, 0.85))
		tela.draw_string(fonte, rg.position + Vector2(0, 30), "Girar", HORIZONTAL_ALIGNMENT_CENTER, rg.size.x, 19, Color(1, 0.94, 0.82))
	if dica != "":
		var y0: float = rs[0].position.y - (68.0 if item_do_slot(slot) == "peca" else 12.0)
		var x0: float = rs[0].position.x + (112.0 if item_do_slot(slot) == "peca" else 0.0)
		tela.draw_string_outline(fonte, Vector2(x0, y0), dica, HORIZONTAL_ALIGNMENT_LEFT, -1, 17, 5, Color(0, 0, 0, 0.85))
		tela.draw_string(fonte, Vector2(x0, y0), dica, HORIZONTAL_ALIGNMENT_LEFT, -1, 17, Color(1, 0.93, 0.78))
	_painel_meta()
	# mira (só com ferramenta, bloco ou peça na mão)
	if item_do_slot(slot) != "espada" and janela == null:
		var c := ponto_mira()
		tela.draw_arc(c + Vector2(1, 1), 10.0, 0.0, TAU, 28, Color(0, 0, 0, 0.5), 3.0, true)
		tela.draw_arc(c, 10.0, 0.0, TAU, 28, Color(1, 1, 1, 0.9), 1.8, true)
		tela.draw_circle(c, 2.0, Color(1, 1, 1, 0.9))
		if progresso >= 0.0:
			tela.draw_arc(c, 22.0, 0.0, TAU, 40, Color(0, 0, 0, 0.45), 7.0, true)
			tela.draw_arc(c, 22.0, -PI * 0.5, -PI * 0.5 + TAU * clampf(progresso, 0.0, 1.0), 40, Color(1, 0.85, 0.35), 5.0, true)

# ---------------------------------------------------------------- janela Construir (botão Construir do alto)

func janela_aberta() -> bool:
	return janela != null

func abrir_construir(peca_slot := -1) -> void:
	fechar_janela()
	_escolhendo_peca = peca_slot if peca_slot >= 0 else (int(BARRA[slot].substr(4)) if item_do_slot(slot) == "peca" else 0)
	jogo.mover = Vector2.ZERO
	var v: Vector2 = tela.get_viewport_rect().size
	var fundo := ColorRect.new()
	fundo.color = Color(0, 0, 0, 0.45)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.mouse_filter = Control.MOUSE_FILTER_STOP
	camada.add_child(fundo)
	janela = fundo
	var p := Panel.new()
	p.add_theme_stylebox_override("panel", _caixa(Color(0.16, 0.115, 0.075, 0.97), TOM, 3))
	p.size = Vector2(minf(1220, v.x - 40), minf(660, v.y - 30))
	p.position = (v - p.size) * 0.5
	fundo.add_child(p)
	var tema := Theme.new()
	tema.default_font = fonte
	p.theme = tema
	var titulo := _rotulo("Construir: escolha a peça do espaço %d da barra" % (8 + _escolhendo_peca), 26, TOM)
	titulo.position = Vector2(20, 10)
	p.add_child(titulo)
	var mats := []
	for k in DL.ORDEM_ITENS:
		mats.append("%s %d" % [DL.nome_item(k), int(inv.get(k, 0))])
	var linha_m := _rotulo("Você tem: " + "  ·  ".join(mats), 17, Color(0.85, 0.95, 0.75))
	linha_m.position = Vector2(22, 46)
	p.add_child(linha_m)
	var fechar := _botao("Fechar", Vector2(118, 46))
	fechar.position = Vector2(p.size.x - 136, 12)
	fechar.pressed.connect(fechar_janela)
	p.add_child(fechar)
	var col := 7
	var esp := 8.0
	var larg := (p.size.x - 40.0 - esp * (col - 1)) / col
	var alt := (p.size.y - 92.0 - 6.0 - esp * 2) / 3.0
	var i := 0
	for t in pecas.TIPOS:
		var custo: Dictionary = DL.CUSTO.get(t, {})
		var b := _botao("", Vector2(larg, alt))
		b.position = Vector2(20 + (i % col) * (larg + esp), 84 + (i / col) * (alt + esp))
		if t == pecas_barra[_escolhendo_peca]:
			b.add_theme_stylebox_override("normal", _caixa(Color(0.36, 0.25, 0.1, 0.95), Color(1, 0.86, 0.5), 3))
		p.add_child(b)
		var ic := TextureRect.new()
		ic.texture = tex(t)
		ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var lado := minf(larg - 16, alt - 50)
		ic.position = Vector2((larg - lado) * 0.5, 6)
		ic.size = Vector2(lado, lado)
		b.add_child(ic)
		var nm := _rotulo(pecas.nome(t), 15, Color(1, 0.94, 0.82))
		nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		nm.clip_text = true
		nm.position = Vector2(2, alt - 44)
		nm.size = Vector2(larg - 4, 22)
		b.add_child(nm)
		var c := _rotulo(DL.texto_custo(custo), 13, Color(0.75, 1.0, 0.6) if _tem(custo) else Color(1, 0.55, 0.45))
		c.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		c.clip_text = true
		c.position = Vector2(2, alt - 23)
		c.size = Vector2(larg - 4, 20)
		b.add_child(c)
		b.pressed.connect(_escolheu_peca.bind(t))
		i += 1

func _escolheu_peca(t: String) -> void:
	pecas_barra[_escolhendo_peca] = t
	slot = BARRA.find("peca%d" % _escolhendo_peca)
	_fantasma_tipo = ""
	_sujo = true
	jogo.som("clique")
	fechar_janela()
	_atualizar_dica()

func fechar_janela() -> void:
	if janela:
		janela.queue_free()
	janela = null

func _rotulo(t: String, tam: int, cor: Color) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", tam)
	l.add_theme_color_override("font_color", cor)
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.85))
	l.add_theme_constant_override("outline_size", 6)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l

func _botao(t: String, tam: Vector2) -> Button:
	var b := Button.new()
	b.text = t
	b.size = tam
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_stylebox_override("normal", _caixa(Color(0.13, 0.095, 0.065, 0.9), TOM))
	b.add_theme_stylebox_override("hover", _caixa(Color(0.2, 0.15, 0.09, 0.95), TOM))
	b.add_theme_stylebox_override("pressed", _caixa(Color(0.36, 0.25, 0.1, 0.95), Color(1, 0.86, 0.5), 3))
	b.add_theme_font_size_override("font_size", 19)
	b.add_theme_color_override("font_color", Color(1, 0.94, 0.82))
	return b

# quadro das metas do construtor (embaixo da missão do jogo)
func _painel_meta() -> void:
	var r := Rect2(10, 226, 330, 66)
	_meta_brilho = maxf(0.0, _meta_brilho - get_process_delta_time())
	tela.draw_style_box(_caixa(Color(0.13, 0.095, 0.065, 0.82), TOM.lerp(Color(1, 0.95, 0.6), clampf(_meta_brilho, 0.0, 1.0))), r)
	if _meta_brilho > 0.0:
		tela.draw_rect(r.grow(-3), Color(1, 0.85, 0.3, clampf(_meta_brilho, 0.0, 1.0) * 0.25))
	var p := r.position
	if meta >= METAS.size():
		_texto("Construtor", p + Vector2(10, 22), 17, TOM)
		_texto("Todas as metas cumpridas: mestre construtor!", p + Vector2(10, 47), 15, Color(1, 0.94, 0.82))
		return
	var m: Array = METAS[meta]
	var feito := mini(int(contas.get(m[2], 0)), int(m[3]))
	_texto("Construtor %d/%d" % [meta + 1, METAS.size()], p + Vector2(10, 21), 16, TOM)
	_texto("%s  %d/%d" % [m[1], feito, int(m[3])], p + Vector2(10, 41), 16, Color(1, 0.94, 0.82))
	_texto(String(m[4]), p + Vector2(10, 59), 13, Color(0.8, 0.9, 0.75))
	var bar := Rect2(p.x + 200, p.y + 11, 118, 9)
	tela.draw_rect(bar, Color(0, 0, 0, 0.5))
	tela.draw_rect(Rect2(bar.position, Vector2(bar.size.x * float(feito) / float(m[3]), bar.size.y)), Color(1, 0.8, 0.3))

func _texto(t: String, p: Vector2, tam: int, cor: Color) -> void:
	tela.draw_string_outline(fonte, p, t, HORIZONTAL_ALIGNMENT_LEFT, 316, tam, 5, Color(0, 0, 0, 0.85))
	tela.draw_string(fonte, p, t, HORIZONTAL_ALIGNMENT_LEFT, 316, tam, cor)
