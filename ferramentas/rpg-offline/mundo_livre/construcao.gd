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
const ALCANCE_RAIO := 60.0
const ALCANCE_OBRA := 45.0 # m: nos modos de obra (câmera drone) a área pode ser longe; ela anda até lá
# a barra de 10 espaços
const BARRA := ["espada", "picareta", "pa", "machado", "bloco_terra", "bloco_pedra", "bloco_areia", "peca0", "peca1", "peca2"]
const TOM := Color(0.86, 0.72, 0.42)
const D = preload("res://dados.gd")
# Metas do construtor (André 2026-12-16: "mais intuitivo, mais interativo, mais gamificado"): uma de cada vez, com o
# jeito de fazer embaixo (servem de passo a passo para quem chega) e prêmio de ouro e experiência do jogo.
# [id, texto, conta, quanto, dica, ouro, xp (em monstros do nível dela)]
const METAS := [
	["cavar", "Cave 5 blocos", "cavados", 5, "Escavação (em cima): arraste o dedo no chão e toque em Salvar", 30, 2],
	["arvore", "Derrube uma árvore", "arvores", 1, "Chegue perto da árvore e toque em Cortar", 30, 2],
	["fogueira", "Acenda uma fogueira", "fogueiras", 1, "Espaço 0 ou Construir: Fogueira (pedra sai das pedras soltas)", 40, 3],
	["por", "Ponha 10 blocos", "postos", 10, "Bloco de terra (5): toque no chão onde quer pôr", 40, 3],
	["piso", "Construa 4 pisos", "pisos", 4, "Espaço 8: toque no chão para pôr o piso", 50, 3],
	["parede", "Levante 4 paredes", "paredes", 4, "Espaço 9: a parede encaixa na beira do piso; Girar vira", 60, 4],
	["pescar", "Pesque 3 peixes", "peixes", 3, "Na beira d'água, de frente para o mar: Pescar e depois PUXE", 70, 5],
	["muda", "Plante uma muda", "mudas", 1, "A muda sai às vezes da árvore. Construir: Muda", 50, 4],
	["cama", "Durma uma noite na sua cama", "noites", 1, "Faça a Cama na Bancada e ponha pelo Construir. De noite chegue perto e use Dormir", 60, 5],
	["casa", "Durma em casa", "casas", 1, "Cama com 3 paredes em volta e telhado por cima: acorda com bônus", 120, 6],
	["porta", "Ponha uma porta", "portas", 1, "Construir: Parede com porta (nível 4)", 60, 4],
	["telhado", "Cubra com 2 telhados", "telhados", 2, "Construir: Telhado de palha (nível 5), mire o alto das paredes", 60, 4],
	["caverna", "Ache a caverna do morro", "cavernas", 1, "O morro de pedra a nordeste tem duas bocas de caverna", 60, 5],
	["pedra", "Quebre 10 pedras", "pedras", 10, "Picareta (2): pedras soltas ou o fundo do chão", 70, 5],
	["minerio", "Ache 3 minérios", "minerios", 3, "Pintas coloridas na pedra são minério", 80, 6],
	["ovos", "Pegue 3 ovos ou leite", "ovos", 3, "Chegue perto da galinha ou da vaca e use o botão de ação", 60, 4],
	["amigo", "Faça amizade com um bicho", "amigos", 1, "Três carinhos e depois Chamar: ele segue você até onde quiser", 60, 4],
	["cavalo", "Dome o cavalo selvagem", "cavalos", 1, "Ele pasta na ilha: três carinhos e Domar (nível 5)", 120, 6],
	["barco", "Reme de barco", "barcos", 1, "Construir: Barco a remo (nível 6), mire no mar e use Embarcar", 100, 7],
	["canteiro", "Colha um canteiro de ervas", "colheitas", 1, "Construir: Canteiro (nível 4) e plante a semente do arbusto", 80, 6],
	["ferramenta", "Faça uma ferramenta de cobre", "ferramentas", 1, "Forno (nível 5): 2 barras de cobre. Depois a Bancada", 120, 8],
	["monstro", "Derrote 5 monstros nas Terras", "monstros", 5, "Espada (1) ou qualquer coisa na mão perto deles", 80, 6],
	["ponte", "Atravesse o rio com uma ponte", "pontes", 1, "Construir: Ponte de tábuas (nível 8) ou Arco de ponte", 100, 8],
	["tesouro", "Ache um tesouro enterrado", "tesouros", 1, "Brilho dourado no chão: cave embaixo dele", 100, 8],
	["prata", "Ache prata no fundo da ilha", "pratas", 1, "Cave para baixo com a picareta. Para sair, ponha bloco nos pés", 150, 10],
	["ouro", "Ache ouro", "ouros", 1, "O ouro só aparece no fundo de tudo, embaixo da prata", 200, 12],
	["naufragio", "Ache o baú do naufrágio", "naufragios", 1, "De barco, reme até o canto do mar que o Mapa mostra", 150, 10],
	["concha", "Pegue 5 coisas no fundo do mar", "conchas", 5, "Nade no mar fundo, use Mergulhar e, perto da concha, Pegar", 120, 8],
	["guardiao", "Derrote o guardião da caverna", "guardiao", 1, "No salão do fundo do morro. Leve poções e suba uns níveis", 250, 15],
	["ferramentas", "Melhore as 3 ferramentas", "ferramentas", 3, "Bancada: picareta, pá e machado de cobre (depois ferro, prata e ouro)", 200, 12],
	["tesouros", "Ache os 6 tesouros da ilha", "tesouros", 6, "Os brilhos aparecem de perto; o mapa da ilha ajuda", 300, 20],
	["filhote", "Faça nascer um filhote", "filhotes", 1, "Construir: Cocho (nível 4). Encha de palha perto de dois bichos amigos iguais", 150, 8],
]
const TESOUROS := 6
const AMIZADE := 3 # carinhos até o bicho virar amigo e poder segui-la
const NIVEL_DOMAR := 5 # cavalo selvagem: domar a partir deste nível
# tarefas do dia: 3 pedidos pequenos que trocam todo dia [conta, texto, mínimo, máximo, nível, figura de res://icones]
const TAREFAS := [
	["arvores", "Corte %d árvores", 3, 6, 1, "lenha"],
	["peixes", "Pesque %d peixes", 2, 4, 1, "lambari"],
	["monstros", "Derrote %d monstros", 4, 8, 1, "espada"],
	["minerios", "Ache %d minérios", 2, 4, 1, "minerio_cobre"],
	["pedras", "Quebre %d pedras", 6, 10, 1, "pedra"],
	["postos", "Ponha %d blocos", 10, 20, 1, "pedra"],
	["cavados", "Cave %d blocos", 10, 20, 1, "pedra"],
	["ovos", "Pegue %d ovos ou baldes de leite", 2, 3, 1, "ovo"],
	["colheitas", "Colha %d canteiros", 1, 2, 4, "semente"],
	["noites", "Durma %d noite na sua cama", 1, 1, 3, "tomo"],
	["caixotes", "Abra %d caixote da praia", 1, 1, 1, "lenha"],
]
# ordem das metas antes da fogueira, da pesca e do canteiro (save velho guardava só o número)
const METAS_V1 := ["cavar", "arvore", "por", "piso", "parede", "telhado", "porta", "pedra", "minerio", "monstro", "ponte", "tesouro", "tesouros"]

var jogo
var mapa
var terreno
var pecas
var inv := {}
var slot := 0
var modo_pa := 0
var pecas_barra := ["piso", "parede_madeira", "fogueira"] # o que abre no nível 1 (enxaimel e telhado abrem depois)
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
var _ferr_tipo := ""
const MaosFerramenta = preload("res://mundo_livre/maos_ferramenta.gd")
var maos # maos_ferramenta.gd: a ferramenta na mão e o golpe de duas mãos, como no Age of Embers
var _texturas := {}
var contorno: MeshInstance3D
var contorno_por: MeshInstance3D
var disco: MeshInstance3D
var fantasma: MeshInstance3D
var cubo_sai: MeshInstance3D # o bloco que vai sair, pintado por dentro (André 2026-12-16: "difícil prever o que vai acontecer")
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
var tarefas := {"dia": "", "lista": []}
# caixote que o mar traz para a praia de tempos em tempos (luz dourada até ela abrir)
var caixote_praia := {}
var _prox_caixote := 0.0
var embarcado := {} # o barco em que ela está remando (estação "barco")
# naufrágio no mar aberto (só se chega de barco): baú que enche de novo todo dia
var naufragio := {}
var naufragio_dia := ""
var tesouros: Array = [] # [{c: Vector3i (local), achado, brilho}]
var _meta_brilho := 0.0
var ferr_nivel := {"picareta": 0, "pa": 0, "machado": 0}
var estacoes_postas: Array = [] # [{tipo, pos, giro, no, est}]
var _corte := {} # cortando sozinha pelo botão de ação: {i, feito, total}
var tocos: Array = []
var plantadas: Array = [] # árvores que nasceram de muda: [x, y, z, giro, escala, modelo]
var _prox_planta := 1000 # número das árvores plantadas (as da ilha vão até 220)
var _crescer_t := 0.0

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
			if pecas.TIPOS.has(str(pb[i])) or DL.ESTACOES.has(str(pb[i])):
				pecas_barra[i] = str(pb[i])
	slot = clampi(int(salvo.get("slot_barra", 0)), 0, BARRA.size() - 1)
	arvores_tiradas = salvo.get("arvores_tiradas_d", {})
	var ct = salvo.get("contas", {})
	if ct is Dictionary:
		contas = ct.duplicate()
	var id_meta := str(salvo.get("meta_id", ""))
	if id_meta == "" and salvo.has("meta"):
		var mv := int(salvo.meta)
		id_meta = METAS_V1[mv] if mv < METAS_V1.size() else "fim"
	meta = 0
	if id_meta == "fim":
		meta = METAS.size()
	else:
		for k in METAS.size():
			if METAS[k][0] == id_meta:
				meta = k
	# as metas novas que ficaram para trás: as já cumpridas passam sozinhas na próxima conta
	_tesouros(salvo.get("tesouros_achados", []))
	var bs = salvo.get("bichos", [])
	if bs is Array:
		for k in mini(bs.size(), mapa.animais_livres.size()):
			var b = bs[k]
			var an: Dictionary = mapa.animais_livres[k]
			if not (b is Array) or b.size() < 6 or not is_instance_valid(an.no):
				continue
			var pbi := Vector3(float(b[0]), float(b[1]), float(b[2]))
			an.no.position = pbi
			an.no.casa = pbi
			an.no.alvo = pbi
			an.amizade = int(b[3])
			an.tosquia = float(b[5])
			if bool(b[4]):
				an.segue = true
				an.no.seguir = jogo.heroi
	for f in salvo.get("filhotes", []):
		if f is Array and f.size() >= 9 and mapa.ESC_BICHO.has(str(f[0])):
			var nf: Dictionary = mapa.criar_bicho(str(f[0]), Vector3(float(f[1]), float(f[2]), float(f[3])))
			nf.amizade = int(f[4])
			nf.tosquia = float(f[6])
			nf.nasceu = float(f[7])
			nf.cria = float(f[8])
			mapa.animais_livres.append(nf)
			_tamanho_filhote(nf)
			if bool(f[5]):
				nf.segue = true
				nf.no.seguir = jogo.heroi
	naufragio_dia = String(salvo.get("naufragio_dia", ""))
	var cts = salvo.get("conchas_tiradas", {})
	if cts is Dictionary:
		conchas_tiradas = cts
	var tf = salvo.get("tarefas", {})
	if tf is Dictionary and tf.get("lista", null) is Array:
		tarefas = tf
	var fn = salvo.get("ferr_nivel", {})
	if fn is Dictionary:
		for k in ferr_nivel:
			ferr_nivel[k] = clampi(int(fn.get(k, 0)), 0, DL.FERR_NIVEIS.size() - 1)
	for e in salvo.get("estacoes", []):
		if e is Array and e.size() >= 5 and DL.ESTACOES.has(str(e[0])):
			var dd = e[5] if e.size() >= 6 and e[5] is Dictionary else {}
			_colocar_estacao(str(e[0]), Vector3(float(e[1]), float(e[2]), float(e[3])), float(e[4]), dd)
	for pl in salvo.get("plantadas", []):
		if pl is Array and pl.size() >= 6:
			_arvore_plantada(Vector3(float(pl[0]), float(pl[1]), float(pl[2])), float(pl[3]), float(pl[4]), str(pl[5]))
	_crescer()
	if not salvo.has("meta"):
		E.aviso("Terras Livres: a barra de 10 espaços fica embaixo. Toque num espaço para pegar a ferramenta, o bloco ou a peça.", Color(0.75, 0.95, 1.0))
	fonte = jogo.hud.fonte_negrito
	_marcadores()
	_montar_naufragio()
	_montar_conchas()
	_colecao_inicio()
	cardume = Cardume.new(jogo)
	cardume.name = "Cardumes"
	mapa.add_child(cardume)
	cardume.montar(terreno, mapa.LIVRE_O, mapa.nivel_agua)
	terra = Terraplanagem.new(self)
	fornalha = Fornalha.new(self)
	craft = Craft.new(self)
	natal = Natal.new(jogo, self)
	natal.name = "Natal"
	mapa.add_child(natal)
	natal.carregar(salvo.get("natal", {}))
	# meio segundo depois: as peças e árvores já entraram na física e o lugar livre fica certo
	get_tree().create_timer(0.5).timeout.connect(func():
		if is_instance_valid(natal):
			natal.montar())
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
		"meta_id": METAS[meta][0] if meta < METAS.size() else "fim",
		"ferr_nivel": ferr_nivel,
		"estacoes": estacoes_postas.map(func(e): return [e.tipo, e.pos.x, e.pos.y, e.pos.z, e.giro, e.dado]),
		"plantadas": plantadas.map(func(pl): return pl.duplicate()),
		"tarefas": tarefas,
		"naufragio_dia": naufragio_dia,
		"conchas_tiradas": conchas_tiradas,
		"natal": natal.salvar() if natal else {},
		"filhotes": mapa.animais_livres.slice(mapa.n_bichos_base).filter(func(a): return is_instance_valid(a.no)).map(func(a): return [a.tipo, (a.no as Node3D).position.x, (a.no as Node3D).position.y, (a.no as Node3D).position.z, int(a.get("amizade", 0)), bool(a.get("segue", false)), float(a.get("tosquia", 0.0)), float(a.get("nasceu", 0.0)), float(a.get("cria", 0.0))]),
		"bichos": mapa.animais_livres.slice(0, mapa.n_bichos_base).map(func(a): return [(a.no as Node3D).position.x, (a.no as Node3D).position.y, (a.no as Node3D).position.z, int(a.get("amizade", 0)), bool(a.get("segue", false)), float(a.get("tosquia", 0.0))] if is_instance_valid(a.no) else []),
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

var descartar := false # jogo novo: não salva a ilha velha por cima
func sair() -> void:
	if not descartar:
		salvar()
	terreno.esperar_tudo()
	_guardar_ferramenta()
	if jogo.heroi:
		jogo.heroi.mostrar_arma(true)
	if _lanterna and is_instance_valid(_lanterna):
		_lanterna.queue_free()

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
	var obra: bool = terra != null and terra.modo != ""
	if not obra:
		for i in rs.size():
			l.append({"id": "cons_slot%d" % i, "ret": rs[i], "texto": "", "cons": true})
		if item_do_slot(slot) == "peca":
			l.append({"id": "cons_girar", "ret": rect_girar(s), "texto": "Girar", "cons": true})
	if terra:
		for b in botoes_modo(s):
			l.append(b)
	return l

# menu recolhível do alto: Modo (Explorar, Construção, Escavação) e, na Escavação, Cavar / Aplanar / Aterrar / Parar
func botoes_modo(s: Vector2) -> Array:
	var l := []
	var x0 := maxf(s.x * 0.5 - 302, 348.0)
	painel_obra = Rect2()
	if terra.modo == "":
		# Explorar: só o botão do Modo no alto (abre Construção ou Escavação)
		var rm := Rect2(x0 + 122 * 5, 8, 116, 48)
		l.append({"id": "cons_modo", "ret": rm, "texto": terra.nome_modo(), "cons": true})
		if terra.menu_aberto:
			var k := 0
			for m in terra.MODOS:
				l.append({"id": "cons_m_" + (String(m[0]) if m[0] != "" else "explorar"), "ret": Rect2(rm.end.x - 170, 62 + k * 52, 170, 48), "texto": String(m[1]), "cons": true, "ligado": m[0] == terra.modo})
				k += 1
		elif terra.ativo():
			l.append({"id": "cons_parar", "ret": Rect2(s.x * 0.5 - 70, s.y - 170, 140, 56), "texto": "■  Parar", "cons": true, "estilo": "perigo"})
		elif terra.pode_desfazer() and E.relogio - terra.fim_t < 90.0:
			l.append({"id": "cons_desfazer", "ret": Rect2(s.x * 0.5 - 85, s.y - 170, 170, 56), "texto": "↶  Desfazer", "cons": true})
		return l
	# ---- modo de obra no jeito do Age of Embers (André 2026-12-18, com a foto): barra escura embaixo com abas,
	# linha do item escolhido e cartões; coluna pequena à direita com Salvar, altura, câmera e Sair
	var aba := aba_obra()
	var col_w := 206.0
	var bw := minf(s.x - col_w - 36.0, 1120.0)
	var bh := 186.0
	var bx := maxf(12.0, (s.x - col_w - 24.0 - bw) * 0.5)
	var by := s.y - bh - 10.0
	barra_obra = Rect2(bx, by, bw, bh)
	# abas
	var n_abas := ABAS_OBRA.size()
	var aw := minf(118.0, (bw - 16.0 - 215.0 - 6.0 * (n_abas - 1)) / n_abas)
	for k in n_abas:
		var a: Array = ABAS_OBRA[k]
		var id_a := "cons_m_escavacao" if a[0] == "escavar" else ("cons_m_construcao" if a[0] == "blocos" else "cons_aba_" + String(a[0]))
		l.append({"id": id_a, "ret": Rect2(bx + 8 + k * (aw + 6), by + 8, aw, 40), "texto": String(a[1]), "cons": true, "estilo": "o_aba", "ligado": aba == a[0]})
	# cartões
	var cartas := _cartas_obra(aba)
	var cw := 92.0
	var ch := 100.0
	var cy := by + bh - ch - 8.0
	var cabe := int((bw - 16.0 + 6.0) / (cw + 6.0))
	var x := bx + 8.0
	if cartas.size() > cabe:
		cabe = int((bw - 16.0 - 2.0 * 46.0 + 6.0) / (cw + 6.0))
		var paginas := int(ceil(cartas.size() / float(cabe)))
		_pag_obra = clampi(_pag_obra, 0, paginas - 1)
		l.append({"id": "cons_pag_ant", "ret": Rect2(bx + 8, cy, 40, ch), "texto": "‹", "cons": true, "estilo": "o_botao", "apagado": _pag_obra == 0})
		l.append({"id": "cons_pag_prox", "ret": Rect2(bx + bw - 48, cy, 40, ch), "texto": "›", "cons": true, "estilo": "o_botao", "apagado": _pag_obra >= paginas - 1})
		x += 46.0
		cartas = cartas.slice(_pag_obra * cabe, _pag_obra * cabe + cabe)
	else:
		_pag_obra = 0
	for c in cartas:
		c.ret = Rect2(x, cy, cw, ch)
		c.cons = true
		c.estilo = "o_carta"
		l.append(c)
		x += cw + 6.0
	# coluna da direita (de baixo para cima)
	var cx := s.x - col_w - 12.0
	var cw2 := col_w - 16.0
	var y := by + bh - 8.0
	var x2 := cx + 8.0
	y -= 44.0
	l.append({"id": "cons_limpar", "ret": Rect2(x2, y, cw2 * 0.5 - 3, 44), "texto": "Limpar", "cons": true, "estilo": "o_botao", "apagado": terra.quantos_marcados() == 0})
	l.append({"id": "cons_m_explorar", "ret": Rect2(x2 + cw2 * 0.5 + 3, y, cw2 * 0.5 - 3, 44), "texto": "Sair", "cons": true, "estilo": "o_botao"})
	y -= 50.0
	# câmera (André 2026-12-17: "quando tô em modo construção ter opção de girar câmera")
	l.append({"id": "cons_cam_esq", "ret": Rect2(x2, y, 46, 44), "texto": "↺", "cons": true, "estilo": "o_botao"})
	l.append({"id": "cons_cam_cima", "ret": Rect2(x2 + 52, y, cw2 - 104, 44), "texto": "De cima", "cons": true, "estilo": "o_botao", "ligado": jogo.cam_de_cima})
	l.append({"id": "cons_cam_dir", "ret": Rect2(x2 + cw2 - 46, y, 46, 44), "texto": "↻", "cons": true, "estilo": "o_botao"})
	if aba == "escavar":
		y -= 62.0
		l.append({"id": "cons_alt_menos", "ret": Rect2(x2, y, 50, 56), "texto": "−", "cons": true, "estilo": "o_botao"})
		l.append({"id": "cons_alt_zero", "ret": Rect2(x2 + 56, y, cw2 - 112, 56), "texto": ("%+d" % terra.altura) if terra.altura != 0 else "0", "sub": "altura", "cons": true, "estilo": "o_num"})
		l.append({"id": "cons_alt_mais", "ret": Rect2(x2 + cw2 - 50, y, 50, 56), "texto": "+", "cons": true, "estilo": "o_botao"})
	elif item_do_slot(slot) == "peca":
		y -= 50.0
		l.append({"id": "cons_girar", "ret": Rect2(x2, y, cw2, 44), "texto": "Girar peça", "cons": true, "estilo": "o_botao"})
	y -= 64.0
	if terra.ativo() and terra.quantos_marcados() == 0:
		l.append({"id": "cons_parar", "ret": Rect2(x2, y, cw2, 58), "texto": "Parar", "cons": true, "estilo": "o_perigo"})
	else:
		var nm: int = terra.quantos_marcados()
		l.append({"id": "cons_salvar", "ret": Rect2(x2, y, cw2, 58), "texto": "Salvar" + (" (%d)" % nm if nm > 0 else ""), "cons": true, "estilo": "o_verde", "apagado": nm == 0})
	coluna_obra = Rect2(cx, y - 8.0, col_w, by + bh - y + 8.0)
	painel_obra = barra_obra
	# o resto dos painéis segura o dedo (não marca chão por baixo deles)
	l.append({"id": "cons_painel", "ret": barra_obra, "texto": "", "cons": true, "estilo": "nada"})
	l.append({"id": "cons_painel", "ret": coluna_obra, "texto": "", "cons": true, "estilo": "nada"})
	return l

const ABAS_OBRA := [["escavar", "Escavar"], ["blocos", "Blocos"], ["casa", "Casa"], ["moveis", "Móveis"], ["ponte", "Pontes"], ["estacao", "Estações"], ["enfeite", "Enfeites"]]
var _aba_obra := ""
var _pag_obra := 0
var barra_obra := Rect2()
var coluna_obra := Rect2()

func aba_obra() -> String:
	if terra.modo == "escavacao":
		return "escavar"
	if _aba_obra == "":
		var it := item_do_slot(slot)
		_aba_obra = aba_de(peca_do_slot(slot)) if it == "peca" else "blocos"
	return _aba_obra

# os cartões da aba (o que aparece na fileira de baixo)
func _cartas_obra(aba: String) -> Array:
	var l := []
	if aba == "escavar":
		for a in terra.ACOES:
			var preset: int = {"cavar": -1, "aplanar": 0, "aterrar": 1}[String(a[0])]
			l.append({"id": "cons_acao_" + String(a[0]), "texto": String(a[1]), "desenho": String(a[0]), "ligado": terra.altura == preset and not terra.pegar})
		l.append({"id": "cons_alt_pegar", "texto": "Copiar altura", "desenho": "copiar", "ligado": terra.pegar})
		l.append({"id": "cons_desfazer", "texto": "Desfazer", "desenho": "desfazer", "apagado": not terra.pode_desfazer()})
		return l
	if aba == "blocos":
		for it in ["bloco_terra", "bloco_pedra", "bloco_areia"]:
			var q := int(inv.get(it.substr(6), 0))
			l.append({"id": "cons_bloco_" + it.substr(6), "texto": DL.nome_item(it.substr(6)), "icone": _icone_slot(BARRA.find(it)), "conta": str(q), "apagado": q <= 0, "ligado": item_do_slot(slot) == it})
		return l
	var todos: Array = (pecas.TIPOS.keys() + DL.ESTACOES.keys()).filter(func(t): return aba_de(t) == aba)
	var ordem := {}
	for k in todos.size():
		ordem[todos[k]] = k
	todos.sort_custom(func(a, b): return DL.nivel_de(a) * 100 + ordem[a] < DL.nivel_de(b) * 100 + ordem[b])
	var na_mao := peca_do_slot(slot) if item_do_slot(slot) == "peca" else ""
	for t in todos:
		var nv := DL.nivel_de(t)
		var c := {"id": "cons_peca_" + String(t), "texto": nome_peca(t), "icone": String(t), "ligado": t == na_mao}
		if int(E.s.nivel) < nv:
			c.nv = nv
			c.apagado = true
		elif t in DL.DO_CRAFT:
			c.conta = str(int(inv.get(t, 0)))
			c.apagado = int(inv.get(t, 0)) <= 0
		elif not _tem(_custo(t)):
			c.falta = true
		l.append(c)
	return l

# a linha do item escolhido (em cima dos cartões, como "Casa · abriga 4 · 15 madeira")
func linha_obra() -> String:
	var aba := aba_obra()
	if aba == "escavar":
		if terra.pegar:
			return "Copiar altura: toque num quadrado que já está na altura certa"
		return "Altura %s  ·  vermelho cava, verde enche, azul já está certo" % terra.texto_altura()
	var it := item_do_slot(slot)
	if it.begins_with("bloco_") and aba == "blocos":
		return "%s  ·  você tem %d" % [DL.nome_item(it.substr(6)), int(inv.get(it.substr(6), 0))]
	if it == "peca" and aba_de(peca_do_slot(slot)) == aba:
		var t := peca_do_slot(slot)
		if t in DL.DO_CRAFT:
			return "%s  ·  feitas: %d" % [nome_peca(t), int(inv.get(t, 0))]
		return "%s  ·  %s" % [nome_peca(t), DL.texto_custo(_custo(t))]
	return "Escolha um item aqui embaixo"

func recursos_obra() -> String:
	if aba_obra() == "escavar":
		return "terra %d  ·  pedra %d  ·  areia %d" % [int(inv.get("terra", 0)), int(inv.get("pedra", 0)), int(inv.get("areia", 0))]
	return "madeira %d  ·  pedra %d  ·  terra %d" % [int(inv.get("madeira", 0)), int(inv.get("pedra", 0)), int(inv.get("terra", 0))]

var painel_obra := Rect2()
var titulos_obra: Array = []

func apertou(id: String) -> void:
	if id == "cons_painel":
		return
	if id == "cons_salvar" and terra.quantos_marcados() == 0:
		E.aviso("Marque o chão primeiro: toque ou arraste o dedo nele", Color(1, 0.85, 0.6))
		return
	if id == "cons_limpar" and terra.quantos_marcados() == 0:
		return
	if id.begins_with("cons_aba_"):
		_aba_obra = id.substr(9)
		_pag_obra = 0
		if terra.modo != "construcao":
			terra.mudar_modo("construcao")
		_atualizar_dica()
		jogo.som("clique")
		return
	if id == "cons_m_construcao" and terra.modo != "":
		_aba_obra = "blocos"
		_pag_obra = 0
	if id == "cons_pag_ant" or id == "cons_pag_prox":
		_pag_obra += -1 if id == "cons_pag_ant" else 1
		jogo.som("clique")
		return
	if id.begins_with("cons_bloco_"):
		escolher(BARRA.find("bloco_" + id.substr(11)))
		jogo.som("clique")
		return
	if id.begins_with("cons_peca_"):
		_escolhendo_peca = int(BARRA[slot].substr(4)) if item_do_slot(slot) == "peca" else 0
		_escolheu_peca(id.substr(10))
		return
	if id == "cons_catalogo":
		abrir_construir()
		jogo.som("clique")
		return
	if id == "cons_desfazer" and not terra.pode_desfazer():
		E.aviso("Nada para desfazer ainda: o Desfazer volta o último trabalho da Escavação", Color(1, 0.85, 0.6))
		return
	if id.begins_with("cons_slot"):
		escolher(int(id.substr(9)))
	elif id == "cons_girar":
		giro_peca = wrapf(giro_peca + PI * 0.5, 0.0, TAU)
	elif id == "cons_modo":
		terra.menu_aberto = not terra.menu_aberto
	elif id.begins_with("cons_m_"):
		var m := id.substr(7)
		terra.mudar_modo("" if m == "explorar" else m)
		_atualizar_dica()
	elif id.begins_with("cons_acao_"):
		terra.escolher_acao(id.substr(10))
		E.aviso("%s: altura %s. Arraste o dedo no chão para marcar" % [terra._nome_acao(), terra.texto_altura()], Color(0.8, 0.95, 1.0))
	elif id == "cons_alt_mais":
		terra.mudar_altura(1)
	elif id == "cons_alt_menos":
		terra.mudar_altura(-1)
	elif id == "cons_alt_zero":
		terra.altura = 0
		terra.mudar_altura(0)
	elif id == "cons_alt_pegar":
		terra.pegar = not terra.pegar
		if terra.pegar:
			E.aviso("Toque num quadrado que está na altura certa: ela vira a altura escolhida", Color(0.6, 0.9, 1.0))
	elif id == "cons_desfazer":
		terra.desfazer_ultimo()
	elif id == "cons_cam_esq":
		jogo.girar_camera(-1)
	elif id == "cons_cam_dir":
		jogo.girar_camera(1)
	elif id == "cons_cam_cima":
		jogo.camera_de_cima(not jogo.cam_de_cima)
	elif id == "cons_parar":
		terra.parar("Parou o trabalho")
	elif id == "cons_salvar":
		terra.salvar()
	elif id == "cons_limpar":
		terra.limpar_plano()
	jogo.som("clique")

func escolher(i: int) -> void:
	i = clampi(i, 0, BARRA.size() - 1)
	var mesmo := i == slot
	slot = i
	_quebra = {}
	progresso = -1.0
	_plano_y = null
	var it := item_do_slot(i)
	if terra and (it.begins_with("bloco_") or it == "peca") and terra.modo != "construcao":
		terra.mudar_modo("construcao") # bloco ou peça na mão: já é para construir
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
			if terra and terra.modo == "":
				dica = "Pá: para cavar, aplanar ou aterrar abra Modo (em cima) > Escavação"
		"picareta":
			dica = "Picareta: segure Atacar para quebrar pedra"
		"machado":
			dica = "Machado: corta árvores e desmonta peças"
		"peca":
			var t := peca_do_slot(slot)
			dica = "%s (%s)  ·  toque de novo para trocar" % [nome_peca(t), DL.texto_custo(_custo(t))]
		_:
			dica = "Bloco de %s: cada toque em Atacar põe um" % DL.nome_item(it.substr(6)).to_lower()

# ---------------------------------------------------------------- o botão Atacar

# jogo.atacar() pergunta primeiro aqui: true = foi usar a ferramenta (não bate)
func usar_mao() -> bool:
	var it := item_do_slot(slot)
	if it == "espada" or jogo.heroi.morto or jogo.heroi.montado:
		return false
	if terra and terra.ativo(): # Atacar no meio do trabalho por área: para e luta
		terra.parar("Parou o trabalho")
		return false
	if _monstro_na_frente():
		return false
	# de frente para uma árvore (perto): corta a árvore, não o chão (André 2026-12-16)
	if it in ["picareta", "pa", "machado"]:
		var arv = null
		# a mesma árvore que já estava cortando continua (ela não troca de alvo no meio)
		if String(_quebra.get("chave", "")).begins_with("arvore:"):
			arv = _arvore(int(String(_quebra.chave).substr(7)))
			if arv != null and (arv.no as Node3D).position.distance_to(jogo.heroi.position) > 3.2:
				arv = null
		if arv == null:
			arv = _arvore_na_frente(2.4, false)
		if arv != null:
			mira = {"pos": (arv.no as Node3D).position + Vector3(0, 1.0, 0), "normal": Vector3.UP, "peca": null, "arvore": arv.i}
		elif terra and terra.modo == "":
			# Explorar: a ferramenta só corta árvore e quebra pedra solta; o chão fica (André 2026-12-17)
			if it == "pa" or (it == "picareta" and not _avisou_modo):
				_avisou_modo = true
				E.aviso("Para cavar: Modo (em cima) > Escavação", Color(1, 0.9, 0.6))
			return false
		elif terra and terra.modo != "" and mira.get("peca") == null and mira.get("estacao") == null:
			# nos modos de obra o chão só muda pela área marcada (André 2026-12-17: "tá escavando aleatoriamente")
			if E.relogio - _avisou_area > 4.0:
				_avisou_area = E.relogio
				E.aviso("Para cavar: Escavação (em cima) e arraste o dedo no chão para marcar a área", Color(1, 0.9, 0.6))
			return false
	if mira.is_empty():
		return false
	if terra and terra.modo == "construcao" and tipo_area() != "":
		# Atacar com bloco ou peça na Construção marca o lugar da mira (constrói no Salvar), como o toque
		if E.relogio - _usou_em > 0.25:
			terra.arrasto(ponto_mira(), 0)
			terra.arrasto(ponto_mira(), 2)
		_usou_em = E.relogio
		return true
	it = _ferramenta_certa(it)
	var agora: float = E.relogio
	if not _toque.is_empty():
		_toque.ate = agora + 3.0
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

# ferramenta na mão e o alvo pede outra: troca sozinha (árvore e peça = machado, pedra = picareta). No celular é bem
# mais fácil que ficar trocando na barra; a pá fica quando está aplainando, suavizando ou fazendo caminho.
var _avisou_troca := false
var _avisou_modo := false
var _avisou_area := -9.0
func _ferramenta_certa(it: String) -> String:
	if not (it in ["picareta", "pa", "machado"]):
		return it
	if it == "pa" and DL.MODOS_PA[modo_pa][0] != "cavar":
		return it
	var quer := it
	if int(mira.get("arvore", -1)) >= 0:
		var a = _arvore(int(mira.arvore))
		if a != null and a.get("tipo", "") == "rocha":
			quer = "picareta"
		elif a != null and not a.arbusto:
			quer = "machado"
	elif mira.get("peca") != null or mira.get("estacao") != null:
		quer = "machado"
	elif mira.has("bloco"):
		var b: Vector3i = mira.bloco
		if terreno.solido(b) and String(DL.CHAO.get(terreno.material_em(b.x, b.y, b.z), DL.CHAO[0])[0]) == "pedra":
			quer = "picareta"
	if quer == it:
		return it
	slot = BARRA.find(quer)
	_atualizar_dica()
	if not _avisou_troca:
		_avisou_troca = true
		E.aviso("Pegou %s sozinha: cada alvo usa a ferramenta certa" % {"picareta": "a picareta", "machado": "o machado", "pa": "a pá"}[quer], Color(0.75, 0.95, 1.0))
	return quer

func _monstro_na_frente() -> bool:
	var h: Vector3 = jogo.heroi.position
	if jogo.alvo and is_instance_valid(jogo.alvo) and jogo.alvo.vivo() and jogo.alvo.position.distance_to(h) < 4.0:
		return true
	for m in jogo.monstros:
		if m.vivo() and m.position.distance_to(h) < 3.2:
			return true
	return false

# golpe de ferramenta (picareta, pá, machado): as duas mãos no cabo, como no Age of Embers (maos_ferramenta.gd). O som
# e as lascas saem quando a ferramenta encosta (ao_bater). Sem ferramenta na mão (bloco, peça): o gesto de antes.
const GOLPE_DUR := {"lado": 1.0, "pedra": 0.72, "pa": 0.62} # s de um golpe (o machado do Age of Embers: 2 por batida de 2 s)
func _golpe_anim(ao_bater := Callable(), alvo = null) -> void:
	var agora: float = E.relogio
	if agora < _anim_t:
		return
	var p = alvo if alvo != null else (mira.pos if mira.has("pos") else null)
	if p != null:
		jogo._virar(p)
	if maos != null and maos.tipo != "" and not maos.em_golpe():
		var estilo: String = "lado" if maos.tipo == "machado" else ("pa" if maos.tipo == "pa" else "pedra")
		var dur: float = float(GOLPE_DUR[estilo])
		if maos.golpear(estilo, dur, ao_bater):
			_anim_t = agora + dur
			_acao_nossa_ate = agora + dur + 0.05
			jogo.heroi.acao("idle", dur, 1.0, 0.15)
			return
	_anim_t = agora + 0.5
	_acao_nossa_ate = agora + 0.55
	jogo.heroi.acao("minerar", 0.5, 1.5, 0.08, 0.2)
	if ao_bater.is_valid():
		ao_bater.call()

# segurar Atacar: quebra bloco, árvore, arbusto ou peça (o anel na mira mostra quanto falta)
func _quebrar(ferr: String, dt: float, primeiro: bool) -> void:
	var chave := ""
	var total := 0.0
	var vezes: Dictionary = DL.FERRAMENTA_VEZES.get(ferr, DL.FERRAMENTA_VEZES.mao)
	var melhor: float = float(DL.FERR_NIVEIS[int(ferr_nivel.get(ferr, 0))][3])
	if mira.get("estacao") != null:
		chave = "estacao:%d" % mira.estacao.no.get_instance_id()
		total = DL.PECA_TEMPO * 1.5 * float(vezes.get("peca", 1.0))
	elif mira.get("peca") != null:
		chave = "peca:%d" % mira.peca.no.get_instance_id()
		total = DL.PECA_TEMPO * float(vezes.get("peca", 1.0))
	elif int(mira.get("arvore", -1)) >= 0:
		var a = _arvore(int(mira.arvore))
		if a == null:
			return
		chave = "arvore:%d" % int(mira.arvore)
		if a.get("tipo", "") == "rocha":
			var vr := float(vezes.get("pedra", 1.0))
			if vr < 0.0:
				if primeiro:
					E.aviso("Pedra só sai com a picareta", Color(1, 0.8, 0.6))
					jogo.som("erro")
				progresso = -1.0
				return
			total = float(DL.CHAO[1][1]) * 1.5 * vr
		else:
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
	total *= melhor
	if _quebra.get("chave", "") != chave:
		_quebra = {"chave": chave, "feito": 0.0, "total": maxf(total, 0.05), "peca": mira.get("peca"), "estacao": mira.get("estacao")}
	_quebra.feito += dt if not primeiro else 0.12 # toque solto: uma pancada
	progresso = _quebra.feito / _quebra.total
	if E.relogio >= _anim_t:
		var madeira: bool = chave.begins_with("arvore") or chave.begins_with("peca")
		var tom: float = 1.25 if total < 0.6 else 1.0
		var onde: Vector3 = mira.pos if mira.has("pos") else jogo.heroi.position
		_golpe_anim(func():
			if madeira:
				jogo.som("cortar")
				jogo._particulas(onde + Vector3(0, 0.3, 0), Color(0.6, 0.42, 0.25), 6, 2.0, 0.4, 0.08)
			else:
				jogo.som("minerar%d" % (1 + randi() % 2), tom)
				jogo._particulas(onde + Vector3(0, 0.2, 0), Color(0.62, 0.58, 0.5), 6, 2.2, 0.4, 0.08)
				jogo._tremer(0.04))
	if _quebra.feito >= _quebra.total:
		_quebrou()

func _quebrou() -> void:
	var chave: String = _quebra.chave
	var peca = _quebra.get("peca")
	_quebra_est = _quebra.get("estacao")
	_quebra = {}
	progresso = -1.0
	jogo.som("pegar")
	if chave.begins_with("estacao:"):
		var est = _quebra_est
		if est != null and est in estacoes_postas:
			_dar(DL.CUSTO_ESTACAO.get(est.tipo, {}), est.pos + Vector3(0, 1, 0))
			_tirar_estacao(est)
	elif chave.begins_with("peca:"):
		if peca != null and peca in pecas.pecas:
			_dar(DL.CUSTO.get(peca.tipo, {}), (peca.no as Node3D).position + Vector3(0, 1, 0))
			pecas.tirar(peca)
	elif chave.begins_with("arvore:"):
		var a = _arvore(int(chave.substr(7)))
		if a != null:
			_colheu(a)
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

var _quebra_est = null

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
		# bloco no lugar dos pés (mesma casa dela): ela sobe nele, como escada de bloco; é assim que se sai de um buraco fundo
		var nos_pes: bool = absf(c.x - h.x) <= 0.5 and absf(c.z - h.z) <= 0.5 and c.y - 0.5 <= h.y + 0.3
		if c.y + 0.5 <= h.y + 0.6 or nos_pes:
			if terreno.solido(l + Vector3i(0, 1, 0)) or terreno.solido(l + Vector3i(0, 2, 0)):
				E.aviso("Sem espaço para subir: cave em cima primeiro", Color(1, 0.8, 0.6))
				return
			jogo.heroi.position.y = c.y + 0.55 # bloco embaixo dos pés: ela sobe nele
		else:
			E.aviso("Saia de onde o bloco vai ficar", Color(1, 0.8, 0.6))
			return
	if terreno.por_bloco(l, DL.BLOCO_MATERIAL[item]):
		inv[item] = int(inv[item]) - 1
		_pop_bloco(c, item)
		_contar("postos")
		jogo._particulas(c, _cor_item(item), 6, 1.5, 0.4, 0.12)
		_golpe_anim()
		jogo.som("passo_pedra0", 0.8)
		_sujo = true

# a malha do chão sai em segundo plano (uns quadros depois): um cubo com a textura do material aparece na hora,
# cresce num pulinho e some quando o chão de verdade já está lá. Pôr bloco fica instantâneo no celular.
var _mats_pop := {}
func _pop_bloco(c: Vector3, item: String) -> void:
	if not _mats_pop.has(item):
		var tx: String = {"terra": "brown_mud_leaves_01", "pedra": "stacked_stone_wall", "areia": "stony_dirt_path"}.get(item, "brown_mud_leaves_01")
		_mats_pop[item] = _mat_tex("res://mundo_livre/tex/%s.jpg" % tx, Color(0.95, 0.9, 0.85))
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3.ONE * 0.96
	mi.mesh = bm
	mi.material_override = _mats_pop[item]
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.position = c
	mi.scale = Vector3.ONE * 0.55
	mapa.add_child(mi)
	var tw := mi.create_tween()
	tw.tween_property(mi, "scale", Vector3.ONE * 1.04, 0.12).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(mi, "scale", Vector3.ONE * 0.9, 0.1)
	tw.tween_interval(0.25)
	tw.tween_callback(mi.queue_free)

func _por_peca() -> void:
	var t := peca_do_slot(slot)
	if int(E.s.nivel) < DL.nivel_de(t):
		E.aviso("%s abre no nível %d" % [nome_peca(t), DL.nivel_de(t)], Color(1, 0.8, 0.6))
		jogo.som("erro")
		return
	if DL.ESTACOES.has(t):
		_por_estacao(t)
		return
	var custo: Dictionary = DL.CUSTO.get(t, {})
	if not _tem(custo):
		E.aviso(("Faça tochas no craft (carvão ou palha em cima de um graveto)" if t in DL.DO_CRAFT else "Falta " + _falta(custo)), Color(1, 0.8, 0.6))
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
	contar_peca(t)
	jogo._particulas(lugar.pos + Vector3(0, 0.5, 0), Color(0.85, 0.7, 0.45), 10, 2.0, 0.5, 0.14)
	_golpe_anim()
	jogo.som("passo_madeira0", 0.85)
	_sujo = true

func contar_peca(t: String) -> void:
	if t in ["piso", "fundacao"]:
		_contar("pisos")
	elif t in ["parede_madeira", "parede_enxaimel", "parede_pedra", "parede_vidro", "porta", "janela"]:
		_contar("paredes")
		if t == "porta":
			_contar("portas")
	elif t == "telhado":
		_contar("telhados")
	elif t in ["ponte", "arco_ponte"]:
		_contar("pontes")

# Construção por área (André 2026-12-17: "direita eu seleciono a área"): o que dá para arrastar com o item da barra.
#   "bloco": um retângulo de blocos, uma camada por cima do chão; "grade": pisos e fundações lado a lado;
#   "linha": paredes, muretas, corrimões e pontes numa fileira (no sentido em que o dedo andou)
const AREA_GRADE := ["piso", "fundacao"]
const AREA_LINHA := ["parede_madeira", "parede_enxaimel", "parede_pedra", "parede_vidro", "porta", "janela", "mureta", "cerca", "porteira", "ponte"]
func tipo_area() -> String:
	var it := item_do_slot(slot)
	if it.begins_with("bloco_"):
		return "bloco"
	if it == "peca":
		var t := peca_do_slot(slot)
		if t in AREA_GRADE:
			return "grade"
		if t in AREA_LINHA:
			return "linha"
	return ""

func _lugar_peca(p: Vector3) -> Dictionary:
	var yaw: float = jogo.cam_yaw + PI
	var g := wrapf(round(yaw / (PI * 0.5)) * PI * 0.5 + giro_peca, 0.0, TAU)
	var t := peca_do_slot(slot)
	if DL.ESTACOES.has(t):
		return {"pos": Vector3(round(p.x), p.y, round(p.z)), "giro": g, "encaixou": false}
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
		"madeira": Color(0.6, 0.42, 0.25), "palha": Color(0.95, 0.82, 0.4), "muda": Color(0.45, 0.8, 0.35), "semente": Color(0.85, 0.75, 0.4)}.get(k, Color(0.9, 0.85, 0.7))

# ---------------------------------------------------------------- metas, minério e tesouro

func _contar(k: String, n := 1) -> void:
	contas[k] = int(contas.get(k, 0)) + n
	_sujo = true
	for t in tarefas_do_dia():
		if String(t.k) == k and not bool(t.get("avisou", false)) and tarefa_feito(t) >= int(t.n):
			t.avisou = true
			E.aviso("Tarefa do dia pronta: %s. Pegue o prêmio em Menu > Tarefas do dia" % String(t.txt), Color(0.6, 1.0, 0.6))
			jogo.som("moedas", 1.3)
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

# ---------------------------------------------------------------- barco a remo
func no_barco() -> bool:
	return not embarcado.is_empty()

func agua_barco(p: Vector3) -> bool:
	return mapa.chao(p) < mapa.nivel_agua - 0.45

func altura_barco() -> float:
	return mapa.nivel_agua + 0.1

func _terra_perto():
	var h: Vector3 = jogo.heroi.position
	for dist in [1.4, 2.2, 3.0]:
		for k in 12:
			var a: float = k * TAU / 12.0 + jogo.heroi.rotation.y
			var q: Vector3 = h + Vector3(sin(a), 0, cos(a)) * dist
			var c: float = mapa.chao(q)
			if c >= mapa.nivel_agua - 0.25 and c < mapa.nivel_agua + 1.4:
				var q2: Vector3 = mapa.limitar(Vector3(q.x, c, q.z), 0.35)
				if Vector2(q2.x - q.x, q2.z - q.z).length() < 0.2:
					return Vector3(q.x, c, q.z)
	return null

func _embarcar(e: Dictionary) -> void:
	if jogo.heroi.montado:
		jogo._apear()
	embarcado = e
	jogo.heroi.position = Vector3(e.pos.x, altura_barco(), e.pos.z)
	jogo.heroi.rotation.y = float(e.giro)
	_guardar_ferramenta()
	jogo.som("passo_madeira0", 0.8)
	_contar("barcos")
	E.aviso("No barco: ande para remar. Perto da terra, use Desembarcar", Color(0.75, 0.95, 1.0))

func _desembarcar() -> void:
	var t = _terra_perto()
	if t == null:
		E.aviso("Chegue mais perto da terra para descer", Color(1, 0.8, 0.6))
		return
	embarcado = {}
	jogo.heroi.position = t
	jogo.som("passo_madeira0", 1.0)
	_sujo = true

func _barco_passo() -> void:
	var e: Dictionary = embarcado
	if not is_instance_valid(e.get("no")):
		embarcado = {}
		return
	var h: Vector3 = jogo.heroi.position
	var no: Node3D = e.no
	# ela foi parar longe do barco (morreu, renasceu, salto de habilidade): desce
	if Vector2(no.position.x - h.x, no.position.z - h.z).length() > 4.0 or absf(h.y - altura_barco()) > 1.5:
		embarcado = {}
		return
	var t := E.relogio
	no.position = Vector3(h.x, mapa.nivel_agua - 0.03 + 0.04 * sin(t * 1.7), h.z)
	no.rotation = Vector3(0.03 * sin(t * 1.3), jogo.heroi.rotation.y, 0.04 * sin(t * 1.1))
	if is_instance_valid(e.get("corpo")):
		e.corpo.position = no.position
		e.corpo.rotation.y = no.rotation.y
	e.pos = Vector3(h.x, mapa.nivel_agua, h.z)
	e.giro = jogo.heroi.rotation.y

func _montar_naufragio() -> void:
	# no canto de mar mais longe da terra (uns 30 m da praia)
	var pos: Vector3 = Vector3(11.0, 0, 11.0) + mapa.LIVRE_O
	pos.y = mapa.nivel_agua
	var raiz := Node3D.new()
	raiz.position = pos
	raiz.rotation.y = 0.7
	mapa.add_child(raiz)
	var mad := _mat_tex("res://mundo_livre/tex/medieval_wood.jpg", Color(0.42, 0.32, 0.24))
	var musgo := _mat_tex("res://mundo_livre/tex/medieval_wood.jpg", Color(0.32, 0.4, 0.28))
	# casco quebrado meio afundado, inclinado de lado
	var partes := [
		[Vector3(0, -0.2, 0), Vector3(2.6, 0.25, 6.0), mad, Vector3(0, 0, 0.32)],
		[Vector3(1.25, 0.35, 0), Vector3(0.22, 1.3, 6.2), mad, Vector3(0, 0, 0.32)],
		[Vector3(-1.3, -0.4, 0.4), Vector3(0.22, 1.0, 5.0), musgo, Vector3(0, 0, 0.32)],
		[Vector3(0, 0.25, -2.9), Vector3(2.6, 1.2, 0.22), mad, Vector3(0, 0, 0.32)],
		[Vector3(0.2, 0.7, -1.0), Vector3(2.4, 0.12, 1.6), musgo, Vector3(0.1, 0, 0.3)],
	]
	for pt in partes:
		var mi := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = pt[1]
		mi.mesh = bm
		mi.material_override = pt[2]
		mi.position = pt[0]
		mi.rotation = pt[3]
		raiz.add_child(mi)
	var mastro := MeshInstance3D.new() # mastro quebrado
	var cm := CylinderMesh.new()
	cm.top_radius = 0.12
	cm.bottom_radius = 0.16
	cm.height = 3.2
	mastro.mesh = cm
	mastro.material_override = mad
	mastro.position = Vector3(0.3, 1.6, 0.8)
	mastro.rotation = Vector3(0.25, 0, 0.55)
	raiz.add_child(mastro)
	var bau: Node3D = mapa.por("res://modelos/props/Chest_Wood.gltf", Vector3(0.1, 0.78, -1.0), 0.0, 1.3, raiz)
	bau.rotation = Vector3(0.1, 0.4, 0.3)
	var brilho := OmniLight3D.new()
	brilho.light_color = Color(1.0, 0.8, 0.35)
	brilho.light_energy = 1.2
	brilho.omni_range = 5.0
	brilho.position = Vector3(0, 1.6, -1.0)
	raiz.add_child(brilho)
	naufragio = {"pos": pos, "no": raiz, "luz": brilho}
	_naufragio_luz()

func _naufragio_luz() -> void:
	if naufragio.is_empty():
		return
	(naufragio.luz as OmniLight3D).visible = naufragio_dia != Time.get_date_string_from_system()

func naufragio_cheio() -> bool:
	return naufragio_dia != Time.get_date_string_from_system()

func _abrir_naufragio() -> void:
	if not naufragio_cheio():
		E.aviso("O baú do naufrágio está vazio. Amanhã o mar traz mais.", Color(0.8, 0.85, 1.0))
		return
	naufragio_dia = Time.get_date_string_from_system()
	_naufragio_luz()
	var p: Vector3 = naufragio.pos + Vector3(0, 1.4, 0)
	var nv := int(E.s.nivel)
	var ouro := int(120.0 * (1.0 + nv * 0.05))
	E.s.ouro = int(E.s.ouro) + ouro
	_mochila("gema_ametista_1", 2, p)
	_mochila("pocao_vida", 3, p + Vector3(0, 0.4, 0))
	var extra: Array = [["minerio_prata", 2], ["frag_0", 5], ["mapa_tesouro", 1], ["minerio_ouro", 1]].pick_random()
	_mochila(String(extra[0]), int(extra[1]), p + Vector3(0, 0.8, 0))
	jogo._numero(p + Vector3(0, 1.0, 0), "+%d ouro" % ouro, Color(1, 0.85, 0.35), 1.2)
	jogo._particulas(p, Color(1, 0.85, 0.4), 30, 3.5, 0.9, 0.12)
	jogo.som("bau")
	jogo.som("moedas")
	jogo.hud.faixa("BAÚ DO NAUFRÁGIO!", "+%d ouro, ametistas e poções. Amanhã tem mais" % ouro, Color(1, 0.85, 0.45))
	_contar("naufragios")
	_sujo = true

# ---------------------------------------------------------------- fundo do mar (fundo_mar.gd)
const FundoMar = preload("res://mundo_livre/fundo_mar.gd")
const Cardume = preload("res://mundo_livre/cardume.gd")
const Natal = preload("res://mundo_livre/natal.gd")
const Fornalha = preload("res://mundo_livre/fornalha.gd")
const Craft = preload("res://mundo_livre/craft.gd")
const Terraplanagem = preload("res://mundo_livre/terraplanagem.gd")
var terra # terraplanagem.gd: modos Explorar/Construção/Escavação e o trabalho por área
var fornalha # fornalha.gd: os fornos como no Minecraft (entra, combustível, sai)
var craft # craft.gd: receitas com forma na grade, como no Minecraft
var cardume # cardume.gd: peixes nadando embaixo da água
var natal # natal.gd: árvore e presentes de dezembro
const CONCHA_VOLTA := 900.0 # s até nascer outra no mesmo lugar
var conchas: Array = [] # {i, tipo, perola, pos, no}
var conchas_tiradas := {} # "i" -> hora em que foi pega (unix)

func _montar_conchas() -> void:
	var r := RandomNumberGenerator.new()
	r.seed = 7090
	var T = terreno
	var O: Vector3 = mapa.LIVRE_O
	for k in 900:
		if conchas.size() >= 40:
			break
		var x := r.randf_range(4.0, T.LX - 4.0)
		var z := r.randf_range(4.0, T.LZ - 4.0)
		var w := Vector3(x, 0, z) + O
		var ch: float = mapa.chao(w)
		var tp := r.randf()
		var gi := r.randf() * TAU
		var pe := r.randf()
		if ch > mapa.nivel_agua - 1.7 or ch < mapa.nivel_agua - 9.0:
			continue
		var perto := false
		for c0 in conchas:
			if (c0.pos as Vector3).distance_to(Vector3(w.x, ch, w.z)) < 3.0:
				perto = true
				break
		if perto:
			continue
		var tipo := "concha" if tp < 0.5 else ("estrela" if tp < 0.78 else "ostra")
		var c := {"i": conchas.size(), "tipo": tipo, "perola": tipo == "ostra" and pe < 0.45, "pos": Vector3(w.x, ch, w.z), "giro": gi}
		var no: Node3D = FundoMar.modelo(tipo, c.perola)
		mapa.add_child(no)
		no.position = c.pos + Vector3(0, 0.02, 0)
		no.rotation.y = gi
		no.scale = Vector3.ONE * 1.6
		c["no"] = no
		conchas.append(c)
	_conchas_tick()
	_montar_algas()

# tufos de alga em grupos no fundo do mar (só enfeite, balançam com a correnteza)
var algas: Node3D
func _montar_algas() -> void:
	var r := RandomNumberGenerator.new()
	r.seed = 7092
	var T = terreno
	var O: Vector3 = mapa.LIVRE_O
	var pontos := []
	var cores := [Color(0.18, 0.55, 0.22), Color(0.32, 0.5, 0.16), Color(0.45, 0.38, 0.14), Color(0.12, 0.42, 0.3)]
	for k in 1400:
		if pontos.size() >= 520:
			break
		var x := r.randf_range(3.0, T.LX - 3.0)
		var z := r.randf_range(3.0, T.LZ - 3.0)
		var n := r.randi_range(4, 9)
		var cor: Color = cores[r.randi() % cores.size()]
		var w := Vector3(x, 0, z) + O
		var ch: float = mapa.chao(w)
		if ch > mapa.nivel_agua - 1.4 or ch < mapa.nivel_agua - 10.0:
			continue
		for i in n:
			var q := w + Vector3(r.randf_range(-1.6, 1.6), 0, r.randf_range(-1.6, 1.6))
			var cq: float = mapa.chao(q)
			var fundo: float = mapa.nivel_agua - cq
			if fundo < 1.2:
				continue
			pontos.append({"pos": Vector3(q.x, cq, q.z), "alt": minf(r.randf_range(0.8, 2.3), fundo - 0.4), "cor": cor.lightened(r.randf_range(-0.1, 0.15)), "fase": r.randf()})
	algas = FundoMar.algas(pontos)
	mapa.add_child(algas)

# as pegas voltam depois de CONCHA_VOLTA (a ostra volta com ou sem pérola, sorteado de novo)
func _conchas_tick() -> void:
	var agora := Time.get_unix_time_from_system()
	for c in conchas:
		var t := float(conchas_tiradas.get(str(c.i), 0.0))
		var some: bool = t > 0.0 and agora - t < CONCHA_VOLTA
		if not some and conchas_tiradas.has(str(c.i)):
			conchas_tiradas.erase(str(c.i))
			if c.tipo == "ostra":
				c.perola = randf() < 0.45
				var velho: Node3D = c.no
				c.no = FundoMar.modelo("ostra", c.perola)
				mapa.add_child(c.no)
				c.no.position = velho.position
				c.no.rotation = velho.rotation
				c.no.scale = velho.scale
				velho.queue_free()
		(c.no as Node3D).visible = not some

func _concha_perto():
	var h: Vector3 = jogo.heroi.position
	var melhor = null
	var md := 1.9
	for c in conchas:
		if not (c.no as Node3D).visible:
			continue
		var p: Vector3 = c.pos
		var d := Vector2(p.x - h.x, p.z - h.z).length()
		if d < md and h.y - p.y < 2.4:
			md = d
			melhor = c
	return melhor

func _pegar_concha(c: Dictionary) -> void:
	var p: Vector3 = (c.no as Node3D).position + Vector3(0, 0.4, 0)
	conchas_tiradas[str(c.i)] = Time.get_unix_time_from_system()
	(c.no as Node3D).visible = false
	match c.tipo:
		"concha":
			_mochila("concha", 1 + int(randf() < 0.35), p)
		"estrela":
			_mochila("estrela_mar", 1, p)
		"ostra":
			if c.perola:
				_mochila("perola", 1, p)
				jogo.hud.faixa("PÉROLA!", "Uma pérola na ostra. Na Alquimia vira Elixir do Saber", Color(0.95, 0.95, 1.0))
				_contar("perolas")
			else:
				_mochila("concha", 2, p)
				E.aviso("Ostra vazia. Dentro tinha só concha", Color(0.8, 0.9, 1.0))
	jogo._particulas(p, Color(0.85, 0.95, 1.0), 12, 1.6, 0.9, 0.06, 2.0, 40.0) # bolhas subindo
	jogo.som("pegar", 1.2)
	_contar("conchas")
	_sujo = true

# ---------------------------------------------------------------- coleção da ilha (álbum)
func colecao_tem(id: String) -> bool:
	return E.s.get("vistos", {}).has(id)

func colecao_conta() -> Array: # [achados, total]
	var a := 0
	var t := 0
	for pg in DL.COLECAO:
		for id in pg[2]:
			t += 1
			if colecao_tem(id):
				a += 1
	return [a, t]

func _colecao_inicio() -> void:
	# save antigo: o que já está na mochila conta como achado, sem festa
	if not E.s.has("vistos") or not (E.s.vistos is Dictionary):
		E.s["vistos"] = {}
	for it in E.s.mochila:
		if it is Dictionary and not it.get("eq", false) and it.has("id"):
			E.s.vistos[String(it.id)] = true
	for an in mapa.animais_livres:
		if int(an.get("amizade", 0)) >= AMIZADE and DL.COLECAO_BICHO.has(String(an.tipo)) and String(an.tipo) != "Horse":
			E.s.vistos[String(DL.COLECAO_BICHO[String(an.tipo)])] = true
	if String(E.s.get("cavalo", "")) != "":
		E.s.vistos["bicho_cavalo"] = true
	E.s["vistos_novos"] = []
	if not E.s.has("colecao_premios") or not (E.s.colecao_premios is Dictionary):
		E.s["colecao_premios"] = {}
	# página que já estava completa (save antigo) ganha o prêmio na hora certa: no próximo tick
	for pg in DL.COLECAO:
		if (pg[2] as Array).all(func(i): return colecao_tem(i)) and not E.s.colecao_premios.has(String(pg[0])):
			E.s.vistos_novos.append(String((pg[2] as Array)[-1]))

func _colecao_tick() -> void:
	var novos = E.s.get("vistos_novos", [])
	if not (novos is Array) or novos.is_empty():
		return
	E.s["vistos_novos"] = []
	for id in novos:
		for pg in DL.COLECAO:
			var lista: Array = pg[2]
			if not lista.has(id):
				continue
			var achados := lista.filter(func(i): return colecao_tem(i)).size()
			var nome: String = D.ITENS[id].nome if D.ITENS.has(id) else String(DL.COLECAO_NOMES.get(id, id))
			if achados >= lista.size() and not E.s.colecao_premios.has(String(pg[0])):
				E.s.colecao_premios[String(pg[0])] = true
				var nv := int(E.s.nivel)
				var ouro := int(150.0 * (1.0 + nv * 0.05)) * (DL.COLECAO.find(pg) + 1)
				E.s.ouro = int(E.s.ouro) + ouro
				E.ganhar_xp(D.xp_monstro(nv) * 8.0)
				E.dar_item("gema_ametista_1", 1)
				jogo.hud.faixa("PÁGINA COMPLETA: %s!" % String(pg[0]).to_upper(), "+%d ouro, experiência e uma ametista. Veja em Menu > Coleção" % ouro, Color(1.0, 0.85, 0.4))
				jogo.som("nivel", 1.15)
			elif achados < lista.size() or E.s.colecao_premios.has(String(pg[0])):
				jogo.hud.faixa("NOVO NA COLEÇÃO: %s" % nome, "%s: %d de %d" % [String(pg[0]), achados, lista.size()], Color(0.75, 0.95, 1.0))
				jogo.som("moedas", 1.4)
	E.mexeu()

# ---------------------------------------------------------------- criação de bichos e gerador de pedra (André 2026-12-17)
# Cocho com palha (ou semente) perto de dois bichos amigos e adultos da mesma espécie, morando ali (não seguindo):
# de tempos em tempos nasce um filhote entre eles, que já nasce amigo e cresce em 10 minutos. A cerca segura os
# bichos (parede invisível baixa, camada 4). O gerador de pedra junta 1 pedra a cada GERADOR_TEMPO s, até 12.
const COCHO_MAX := 10
const COCHO_RAIO := 9.0
const CRESCE := 600.0 # s até o filhote virar adulto
const CRIA_ESPERA := 300.0 # s que o casal descansa depois de um filhote
const CRIACAO_MAX_ESPECIE := 10
const CRIACAO_MAX := 36
const GERADOR_TEMPO := 20.0
const GERADOR_MAX := 12
var _criacao_t := 0.0

func bicho_adulto(an: Dictionary) -> bool:
	return not an.has("nasceu") or Time.get_unix_time_from_system() - float(an.nasceu) >= CRESCE

func _tamanho_filhote(an: Dictionary) -> void:
	if not an.has("nasceu") or not is_instance_valid(an.no):
		return
	var k := clampf((Time.get_unix_time_from_system() - float(an.nasceu)) / CRESCE, 0.0, 1.0)
	(an.no as Node3D).scale = Vector3.ONE * lerpf(0.5, 1.0, k)

func gerador_pedras(e: Dictionary) -> int:
	var t0 := float(e.dado.get("t", 0.0))
	if t0 <= 0.0:
		e.dado["t"] = Time.get_unix_time_from_system()
		return int(e.dado.get("pedras", 0))
	var n := int(e.dado.get("pedras", 0)) + int(floor((Time.get_unix_time_from_system() - t0) / GERADOR_TEMPO))
	return mini(n, GERADOR_MAX)

func _gerador_visual(e: Dictionary) -> void:
	var b = (e.no as Node3D).get_node_or_null("Bloco")
	if b:
		var n := gerador_pedras(e)
		b.visible = n > 0
		b.scale = Vector3.ONE * (0.6 + 0.6 * float(n) / GERADOR_MAX)

func _cocho_visual(e: Dictionary) -> void:
	var f = (e.no as Node3D).get_node_or_null("Feno")
	if f:
		var n := int(e.dado.get("comida", 0))
		f.visible = n > 0
		f.scale.y = 0.3 + 0.7 * float(n) / COCHO_MAX

func _bichos_no_cocho(e: Dictionary) -> int:
	var cont := {}
	for an in mapa.animais_livres:
		if is_instance_valid(an.no) and String(an.tipo) != "Horse" and int(an.get("amizade", 0)) >= AMIZADE and bicho_adulto(an) and (an.no as Node3D).position.distance_to(e.pos) < COCHO_RAIO:
			cont[an.tipo] = int(cont.get(an.tipo, 0)) + 1
	var m := 0
	for k in cont:
		m = maxi(m, int(cont[k]))
	return m

func _criacao_tick() -> void:
	for an in mapa.animais_livres:
		if an.has("nasceu"):
			_tamanho_filhote(an)
	for e in estacoes_postas:
		if e.tipo == "gerador_pedra":
			_gerador_visual(e)
		elif e.tipo == "cocho":
			_cocho_visual(e)
	_criacao_t -= 1.0
	if _criacao_t > 0.0:
		return
	_criacao_t = 5.0
	var agora_u := Time.get_unix_time_from_system()
	for e in estacoes_postas:
		if e.tipo != "cocho" or int(e.dado.get("comida", 0)) < 2:
			continue
		var grupos := {}
		for an in mapa.animais_livres:
			if not is_instance_valid(an.no) or String(an.tipo) == "Horse" or bool(an.get("segue", false)):
				continue
			if int(an.get("amizade", 0)) < AMIZADE or not bicho_adulto(an) or float(an.get("cria", 0.0)) > agora_u:
				continue
			if (an.no as Node3D).position.distance_to(e.pos) > COCHO_RAIO:
				continue
			if not grupos.has(an.tipo):
				grupos[an.tipo] = []
			grupos[an.tipo].append(an)
		for tp in grupos:
			var par: Array = grupos[tp]
			if par.size() < 2:
				continue
			var da_especie: int = mapa.animais_livres.filter(func(x): return x.tipo == tp).size()
			if da_especie >= CRIACAO_MAX_ESPECIE or mapa.animais_livres.size() >= CRIACAO_MAX:
				continue
			_nascer(e, par[0], par[1])
			return

func _nascer(e: Dictionary, a: Dictionary, b: Dictionary) -> void:
	var agora_u := Time.get_unix_time_from_system()
	a.cria = agora_u + CRIA_ESPERA
	b.cria = agora_u + CRIA_ESPERA
	e.dado["comida"] = int(e.dado.get("comida", 0)) - 2
	_cocho_visual(e)
	var meio: Vector3 = ((a.no as Node3D).position + (b.no as Node3D).position) * 0.5
	meio.y = mapa.chao(meio)
	var f: Dictionary = mapa.criar_bicho(String(a.tipo), meio)
	f.amizade = AMIZADE
	f.nasceu = agora_u
	f.cria = 0.0
	f.tosquia = agora_u + CRESCE
	mapa.animais_livres.append(f)
	_tamanho_filhote(f)
	(f.no as Node3D).casa = meio
	jogo._particulas(meio + Vector3(0, 0.8, 0), Color(1.0, 0.45, 0.6), 22, 2.2, 1.0, 0.16, -1.0, 60.0)
	var nome: String = {"Sheep": "uma ovelhinha", "Cow": "um bezerro", "Pig": "um leitão", "Llama": "uma lhaminha", "galinha": "um pintinho"}.get(String(a.tipo), "um filhote")
	jogo.hud.faixa("NASCEU %s!" % nome.to_upper(), "Já nasce amigo e vira adulto em 10 minutos", Color(1.0, 0.7, 0.8))
	jogo.som("nivel", 1.4)
	_contar("filhotes")
	_sujo = true

var _agarrar_ate := 0.0

func _agarrar_peixe(alvo: Dictionary) -> void:
	var t := Time.get_ticks_msec() / 1000.0
	if t < _agarrar_ate:
		return
	_agarrar_ate = t + 0.7
	# peixe é liso: metade das vezes escapa; com sorte alta escapa menos
	var chance: float = 0.45 + minf(0.25, float(E.stats().sorte) / 400.0)
	if randf() > chance:
		cardume.assustar(alvo)
		E.aviso("Escapou! Chegue mais perto e tente de novo", Color(0.75, 0.9, 1.0))
		jogo._particulas(jogo.heroi.position + Vector3(0, 1.2, 0), Color(0.85, 0.95, 1.0), 8, 1.2, 0.7, 0.05, 1.6, 40.0)
		jogo.som("pesca_splash", 1.4)
		return
	var pos: Vector3 = cardume.tirar(alvo)
	# no mar fundo da ilha vem lambari e tilápia quase sempre; de vez em quando um robalo ou garoupa
	var id := "peixe_lambari"
	var r := randf()
	if r < 0.04:
		id = "peixe_garoupa"
	elif r < 0.18:
		id = "peixe_robalo"
	elif r < 0.55:
		id = "peixe_tilapia"
	_mochila(id, 1, pos)
	jogo._particulas(pos, Color(0.85, 0.95, 1.0), 12, 1.6, 0.9, 0.06, 2.0, 40.0)
	jogo.som("pegar", 1.1)
	E.s.contas["peixes"] = int(E.s.contas.get("peixes", 0)) + 1
	_contar("peixes")

func _caixote_tick() -> void:
	var agora := Time.get_unix_time_from_system()
	if _prox_caixote == 0.0:
		_prox_caixote = agora + 60.0 # o primeiro chega um minuto depois de entrar
	if not caixote_praia.is_empty() or agora < _prox_caixote:
		return
	var r := RandomNumberGenerator.new()
	r.randomize()
	for k in 300:
		var x := r.randf_range(4.0, terreno.LX - 4.0)
		var z := r.randf_range(4.0, terreno.LZ - 4.0)
		var hh: float = terreno.altura_em(x, z)
		if hh < terreno.AGUA + 0.25 or hh > terreno.AGUA + 1.3 or terreno.oco_embaixo(x, z):
			continue
		var pos: Vector3 = Vector3(x, 0, z) + mapa.LIVRE_O
		pos.y = mapa.chao(pos + Vector3(0, 3, 0))
		if pos.distance_to(jogo.heroi.position) < 12.0:
			continue
		_por_caixote(pos)
		E.aviso("O mar trouxe um caixote para a praia. Siga a luz dourada!", Color(1, 0.85, 0.45))
		jogo.som("moedas", 0.8)
		return
	_prox_caixote = agora + 60.0

func _por_caixote(pos: Vector3) -> void:
	var no: Node3D = mapa.por("res://modelos/props/Crate_Wooden.gltf", pos + Vector3(0, -0.12, 0), randf() * TAU, 0.85)
	no.rotation.z = 0.18
	var raio := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.05
	cm.bottom_radius = 0.22
	cm.height = 16.0
	cm.radial_segments = 10
	raio.mesh = cm
	var mt := StandardMaterial3D.new()
	mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mt.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mt.albedo_color = Color(1.0, 0.62, 0.12, 0.5)
	mt.cull_mode = BaseMaterial3D.CULL_DISABLED
	raio.material_override = mt
	raio.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	raio.position = pos + Vector3(0, 8.0, 0)
	mapa.add_child(raio)
	caixote_praia = {"pos": pos, "no": no, "raio": raio}

func _abrir_caixote() -> void:
	if caixote_praia.is_empty():
		return
	var pos: Vector3 = caixote_praia.pos
	jogo._virar(pos)
	_golpe_anim()
	var nv := int(E.s.nivel)
	var ouro := int(25.0 * (1.0 + nv * 0.05))
	E.s.ouro = int(E.s.ouro) + ouro
	var opcoes := [{"madeira": 6}, {"palha": 4}, {"semente": 2}, {"muda": 1}, {"pedra": 6}]
	opcoes.shuffle()
	_dar(opcoes[0], pos + Vector3(0, 0.8, 0))
	var jogo_itens := [["pocao_vida", 2], ["peixe_lambari", 2], ["minerio_ferro", 2], ["minerio_cobre", 3], ["ovo", 2], ["frag_0", 2]]
	var it: Array = jogo_itens.pick_random()
	_mochila(String(it[0]), int(it[1]), pos + Vector3(0, 1.2, 0))
	jogo._numero(pos + Vector3(0, 1.6, 0), "+%d ouro" % ouro, Color(1, 0.85, 0.35), 1.1)
	jogo._particulas(pos + Vector3(0, 0.6, 0), Color(1, 0.85, 0.4), 22, 3.0, 0.8, 0.12)
	jogo.som("moedas")
	for k in ["no", "raio"]:
		if is_instance_valid(caixote_praia[k]):
			caixote_praia[k].queue_free()
	caixote_praia = {}
	_prox_caixote = Time.get_unix_time_from_system() + 480.0 # outro em 8 minutos
	_contar("caixotes")

func tarefas_do_dia() -> Array:
	var hoje := Time.get_date_string_from_system()
	if String(tarefas.get("dia", "")) != hoje:
		var nv := int(E.s.nivel)
		var pool := TAREFAS.filter(func(t): return nv >= int(t[4]))
		pool.shuffle()
		var l := []
		var usadas := {}
		for t in pool:
			if l.size() >= 3:
				break
			if String(t[5]) == "pedra" and usadas.has("pedra"): # só uma das de bloco por dia
				continue
			usadas[String(t[5])] = true
			var n := randi_range(int(t[2]), int(t[3]))
			l.append({"k": t[0], "txt": String(t[1]) % n, "n": n, "base": int(contas.get(t[0], 0)), "pego": false, "avisou": false, "ic": t[5]})
		tarefas = {"dia": hoje, "lista": l}
		_sujo = true
	return tarefas.lista

func tarefa_feito(t: Dictionary) -> int:
	return clampi(int(contas.get(String(t.k), 0)) - int(t.base), 0, int(t.n))

func tarefas_prontas() -> int:
	return tarefas_do_dia().filter(func(t): return not bool(t.pego) and tarefa_feito(t) >= int(t.n)).size()

func pegar_tarefa(i: int) -> bool:
	var l := tarefas_do_dia()
	if i < 0 or i >= l.size() or bool(l[i].pego) or tarefa_feito(l[i]) < int(l[i].n):
		return false
	l[i].pego = true
	_sujo = true
	var nv := int(E.s.nivel)
	var ouro := int(30.0 * (1.0 + nv * 0.05))
	E.s.ouro = int(E.s.ouro) + ouro
	E.ganhar_xp(D.xp_monstro(nv) * 3.0)
	E.dar_item("pocao_vida", 1)
	jogo.som("moedas")
	if l.all(func(t): return bool(t.pego)):
		E.s.ouro = int(E.s.ouro) + ouro * 2
		E.dar_item("gema_ametista_1", 1)
		jogo.hud.faixa("TAREFAS DO DIA COMPLETAS!", "+%d ouro e uma ametista. Amanhã tem outras" % (ouro * 2), Color(0.6, 1.0, 0.6))
		jogo.som("nivel", 1.2)
	else:
		E.aviso("+%d ouro, experiência e uma poção de vida" % ouro, Color(1, 0.85, 0.45))
	return true

func matou(m = null) -> void:
	_contar("monstros")
	# como no Minecraft: bicho deixa carne crua (assa na Fornalha)
	if m != null and is_instance_valid(m) and randf() < (1.0 if m.chefe else 0.45):
		_mochila("carne_crua", 3 if m.chefe else 1, m.position + Vector3(0, 1.0, 0))
	if m != null and is_instance_valid(m) and randf() < (1.0 if m.chefe else 0.35):
		_mochila("couro", 3 if m.chefe else 1, m.position + Vector3(0, 1.3, 0))
	# guardião da caverna: baú de prêmio no salão e meta
	if m != null and m.ninho is Dictionary and m.ninho.get("caverna", false):
		jogo.hud.faixa("GUARDIÃO DA CAVERNA DERROTADO!", "Ele volta depois de um tempo, mais forte", Color(1, 0.75, 0.35))
		var nv := int(E.s.nivel)
		var ouro := int(D.ouro_monstro(nv) * 30.0)
		E.s.ouro = int(E.s.ouro) + ouro
		_mochila("gema_ametista_1", 1, m.position + Vector3(0, 1.4, 0))
		_mochila("minerio_ferro", 4, m.position + Vector3(0, 1.0, 0))
		E.aviso("+%d ouro do guardião" % ouro, Color(1, 0.85, 0.35))
		_contar("guardiao")
		m.ninho.nv = mini(int(m.ninho.nv) + 2, D.NIVEL_MAX)

# minério da pedra: sai sempre igual do mesmo bloco (não dá para tirar de novo pondo e quebrando). A conta é a mesma
# do terreno_liso.gdshader, que pinta as pintas do minério na pedra antes de quebrar (achar veio à vista, como no Minecraft).
static func minerio_de(b: Vector3i) -> String:
	const M := 0xFFFFFFFF
	var h: int = ((b.x * 73856093) ^ (b.y * 19349663) ^ (b.z * 83492791)) & M
	h ^= h >> 13
	h = (h * 1274126177) & M
	h ^= h >> 16
	var v := float(h & 0xFFFF) / 65536.0
	if v < 0.12:
		return "minerio_cobre"
	if v < 0.19 and b.y <= 10:
		return "minerio_ferro"
	if v < 0.205 and b.y <= 7:
		return "gema_ametista_1"
	if v < 0.22:
		return "frag_0"
	# fundo da ilha (cave com a picareta bem para baixo): prata e, mais rara, ouro
	if v < 0.235 and b.y <= 6:
		return "minerio_prata"
	if v < 0.245 and b.y <= 3:
		return "minerio_ouro"
	if v < 0.335: # carvão (pintas pretas): o mais comum, como no Minecraft; vai para a mochila da ilha
		return "carvao"
	return ""

const PICARETA_PEDE := {"minerio_ferro": 1, "minerio_prata": 2, "minerio_ouro": 2, "gema_ametista_1": 2}
var _aviso_picareta := -10000

func _minerio(b: Vector3i) -> void:
	var id := minerio_de(b)
	if id == "carvao":
		_dar({"carvao": 1}, Vector3(b) + mapa.LIVRE_O + Vector3(0, 0.6, 0))
		jogo._particulas(Vector3(b) + mapa.LIVRE_O, Color(0.15, 0.15, 0.16), 12, 2.5, 0.6, 0.1)
		_contar("carvoes")
		return
	# como no Minecraft: minério melhor pede picareta melhor (ferro: de cobre; prata, ouro e ametista: de ferro)
	var pede: int = int(PICARETA_PEDE.get(id, 0))
	if pede > int(ferr_nivel.get("picareta", 0)):
		var p_nome: String = String(DL.FERR_NIVEIS[pede][0])
		var nm: String = D.ITENS[id].nome if D.ITENS.has(id) else id
		jogo._numero(Vector3(b) + mapa.LIVRE_O + Vector3(0, 0.6, 0), "Picareta fraca", Color(1, 0.6, 0.5), 1.0)
		if Time.get_ticks_msec() - _aviso_picareta > 4000:
			_aviso_picareta = Time.get_ticks_msec()
			E.aviso("%s se perdeu: precisa de picareta %s (Bancada)" % [nm, p_nome], Color(1, 0.7, 0.55))
		jogo.som("erro")
		return
	if id == "" or not E.dar_item(id, 1):
		return
	var nome: String = D.ITENS[id].nome if D.ITENS.has(id) else id
	E.aviso("Achou %s! (vai para a Mochila)" % nome, Color(1, 0.85, 0.45), {"id": id, "q": 1})
	jogo._numero(Vector3(b) + mapa.LIVRE_O + Vector3(0, 0.6, 0), nome + "!", Color(1, 0.85, 0.35), 1.0)
	jogo._particulas(Vector3(b) + mapa.LIVRE_O, Color(1, 0.85, 0.35), 16, 3.5, 0.7, 0.12)
	jogo.som("moedas", 1.2)
	_contar("minerios")
	if id == "minerio_prata" or id == "minerio_ouro":
		_contar("pratas")
	if id == "minerio_ouro":
		_contar("ouros")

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

# a árvore estala, inclina devagar, desaba acelerando para longe dela, bate no chão (poeira e baque), fica deitada e
# afunda; o toco fica no lugar (André 2026-12-16: "as animações das árvores caindo estão horríveis; o Age of Embers já
# tem uma bem legal, a árvore cai, fica o toquinho lá embaixo"; tempos e som de queda_arvore.gd de lá)
const FatiaArvore = preload("res://mundo_livre/fatia_arvore.gd")
const CEDE := 0.7 # s rangendo e começando a inclinar, antes de desabar
const CEDE_ANG := 5.0 # graus inclinados antes de desabar
const TOMBA := 2.0 # s desabando: começa devagar e vai acelerando até bater no chão
const DEITADA := 1.4 # s no chão antes de sumir
const SOME := 0.7 # s apagando
func _tirar_arvore(a: Dictionary) -> void:
	var no: Node3D = a.no
	mapa.arvores_livres.erase(a)
	if a.has("plantada"): # a que nasceu de muda não volta sozinha (planta outra)
		plantadas.erase(a.plantada)
	else:
		arvores_tiradas[a.i] = Time.get_unix_time_from_system()
	for c in no.find_children("*", "StaticBody3D", true, false):
		c.queue_free()
	var pos: Vector3 = no.position
	if a.arbusto or a.get("tipo", "") == "rocha":
		var tb := no.create_tween()
		tb.tween_property(no, "scale", Vector3(no.scale.x * 1.2, 0.05, no.scale.z * 1.2), 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_IN)
		tb.tween_callback(no.queue_free)
		var cor_p := Color(0.62, 0.6, 0.56) if a.get("tipo", "") == "rocha" else Color(0.4, 0.6, 0.25)
		jogo._particulas(pos + Vector3(0, 0.5, 0), cor_p, 18, 2.8, 0.6, 0.14)
		if a.get("tipo", "") == "rocha":
			jogo._poeira(pos, Color(0.7, 0.68, 0.62))
			jogo.som("minerar1", 0.8)
		return
	var giro0: Vector3 = no.get_meta("giro0", no.rotation)
	var qual: String = String(a.get("qual", ""))
	var tc: Node3D = mapa.toco_arvore(qual, pos, giro0.y, no.scale.x)
	if tc == null:
		tc = mapa.toco_livre(pos, no.scale.x)
	tocos.append(tc)
	if not a.has("plantada"):
		mapa.tocos_livres[a.i] = tc
	var d: Vector3 = pos - jogo.heroi.position
	d.y = 0.0
	d = d.normalized() if d.length() > 0.05 else Vector3(1, 0, 0)
	var eixo := Vector3.UP.cross(d).normalized() # girar em volta dele leva o topo da árvore para d
	# cai só o que está acima do corte, girando em cima do toco (queda_arvore.gd: "cai a árvore inteira, a raiz
	# inteira, e fica o toco por cima")
	var esc: float = no.scale.x
	var corte_m: float = mapa.corte_arvore(qual)
	var corte: float = corte_m * esc
	var piv := Node3D.new()
	mapa.add_child(piv)
	piv.position = pos + Vector3(0, corte, 0)
	piv.set_meta("y0", piv.position.y)
	var mats: Array = []
	var caminho: String = mapa.nat(qual) if qual != "" else ""
	var copa: Node3D = FatiaArvore.montar(caminho, mapa.cena(caminho), corte_m, true, mats) if caminho != "" and ResourceLoader.exists(caminho) else null
	var alto: float = 7.0 * esc / float(mapa.escala_modelo(qual))
	if copa != null:
		piv.add_child(copa)
		copa.transform = Transform3D(Basis.from_euler(Vector3(0, giro0.y, 0)).scaled(Vector3.ONE * esc), Vector3(0, -corte, 0))
		alto = maxf(2.0, float(FatiaArvore.partes(caminho, mapa.cena(caminho)).alto) * esc - corte)
		no.queue_free()
	else: # modelo sem malha para cortar: cai inteira, como antes
		no.rotation = giro0
		no.reparent(piv, true)
	jogo.som("arvore_range", 1.0)
	var tw := piv.create_tween()
	# cede: inclina devagar uns 5 graus, tremendo um pouco (o tronco ainda segura)
	tw.tween_method(func(k: float): piv.basis = Basis(eixo, deg_to_rad(CEDE_ANG * (1.0 - cos(k * PI)) * 0.5 + sin(k * 40.0) * 0.35 * (1.0 - k))), 0.0, 1.0, CEDE)
	# desaba: o ângulo cresce com o cubo do tempo (quase parada no começo, rápida no fim)
	tw.tween_method(func(k: float): piv.basis = Basis(eixo, deg_to_rad(CEDE_ANG + (88.0 - CEDE_ANG) * k * k * k)), 0.0, 1.0, TOMBA)
	tw.tween_callback(_arvore_bateu.bind(pos, d, alto))
	# quica com o peso e assenta
	tw.tween_method(func(a2: float): piv.basis = Basis(eixo, a2), deg_to_rad(88.0), deg_to_rad(83.0), 0.18).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.tween_method(func(a2: float): piv.basis = Basis(eixo, a2), deg_to_rad(83.0), deg_to_rad(89.0), 0.24).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_interval(DEITADA)
	if not mats.is_empty(): # apaga, afundando um pouco (o lugar dela no relevo)
		tw.tween_callback(func():
			for mt in mats:
				mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS)
		tw.tween_method(func(k: float):
			for mt in mats:
				mt.albedo_color.a = (1.0 - k) * float(mt.get_meta("alfa", 1.0))
			piv.position.y = float(piv.get_meta("y0", 0.0)) - k * 0.3, 0.0, 1.0, SOME)
	else:
		tw.tween_property(piv, "position:y", piv.position.y - 1.6, 0.9).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_callback(piv.queue_free)

# a copa bateu no chão: poeira ao longo do tronco, folhas voando, baque e tranco (mais forte perto)
func _arvore_bateu(pos: Vector3, d: Vector3, alto: float) -> void:
	var fim: Vector3 = pos + d * alto * 0.75
	jogo.som("arvore_queda", 1.0)
	jogo.som("pouso_forte", 0.9)
	for i in 4:
		var p: Vector3 = pos + d * alto * (0.2 + 0.22 * i)
		jogo._poeira(Vector3(p.x, pos.y + 0.15, p.z), Color(0.6, 0.52, 0.4))
	jogo._particulas(fim + Vector3(0, 0.8, 0), Color(0.45, 0.65, 0.28), 22, 4.0, 1.2, 0.1) # folhas
	jogo._particulas(fim + Vector3(0, 0.3, 0), Color(0.55, 0.45, 0.32), 16, 3.0, 0.9, 0.2, -2.0, 120.0)
	var dist: float = jogo.heroi.position.distance_to(fim)
	if dist < 14.0:
		jogo._tremer(0.22 * (1.0 - dist / 14.0))

func _arvore_na_frente(alcance: float, com_arbusto := true):
	var h: Vector3 = jogo.heroi.position
	var f := Vector3(sin(jogo.heroi.rotation.y), 0, cos(jogo.heroi.rotation.y))
	var melhor = null
	var md := alcance
	for a in mapa.arvores_livres:
		if a.arbusto and not com_arbusto:
			continue
		var q: Vector3 = (a.no as Node3D).position - h
		q.y = 0.0
		var dd := q.length()
		if dd < md and (dd < 1.2 or f.dot(q / maxf(dd, 0.01)) > 0.2):
			md = dd
			melhor = a
	return melhor

# ---------------------------------------------------------------- botão de ação (o do jogo, no meio embaixo)
# perto de árvore, arbusto ou porta aparece o botão dizendo o que faz (André 2026-12-16)

func interacao() -> Dictionary:
	var h: Vector3 = jogo.heroi.position
	if not _corte.is_empty():
		return {"tipo": "livre", "texto": "Cortando...", "verbo": "Parar", "icone": "lenha", "parar": true}
	if jogo.nadando:
		var c = _concha_perto()
		if c != null:
			var tx: String = {"concha": "Pegar a concha", "estrela": "Pegar a estrela-do-mar", "ostra": "Abrir a ostra"}[c.tipo]
			return {"tipo": "livre", "texto": tx, "verbo": "Pegar", "icone": "dourado", "concha": c}
		if cardume and jogo.mergulhada:
			var pz = cardume.peixe_perto(h)
			if pz != null:
				return {"tipo": "livre", "texto": "Agarrar o peixe", "verbo": "Agarrar", "icone": "dourado", "peixe": pz}
		return {}
	if no_barco():
		if not naufragio.is_empty() and Vector2(naufragio.pos.x - h.x, naufragio.pos.z - h.z).length() < 4.5:
			return {"tipo": "livre", "texto": "Abrir o baú do naufrágio" if naufragio_cheio() else "Baú vazio: volte amanhã", "verbo": "Abrir", "icone": "dourado", "naufragio": true}
		if _terra_perto() != null:
			return {"tipo": "livre", "texto": "Sair do barco", "verbo": "Desembarcar", "icone": "lenha", "desembarcar": true}
		var ag0 := _agua_na_frente()
		if ag0 > 0.0:
			return {"tipo": "livre", "texto": "Pescar do barco", "verbo": "Pescar", "icone": "lambari", "pescar": true, "dist": ag0}
		return {}
	if natal:
		var pr = natal.perto(h)
		if pr != null:
			return {"tipo": "livre", "texto": "Abrir o presente de Natal" + (" da árvore" if pr.grande else ""), "verbo": "Abrir", "icone": "dourado", "presente": pr}
	if not caixote_praia.is_empty() and Vector2(caixote_praia.pos.x - h.x, caixote_praia.pos.z - h.z).length() < 2.2:
		return {"tipo": "livre", "texto": "Abrir o caixote da praia", "verbo": "Abrir", "icone": "lenha", "caixote": true}
	var a = _arvore_na_frente(2.6)
	# bicho do lado ganha da pedra ou da árvore mais longe (senão o bicho perto de pedra nunca recebe carinho)
	var bicho_perto = null
	var d_bicho := 1.9
	for an0 in mapa.animais_livres:
		if is_instance_valid(an0.no):
			var dd: float = (an0.no as Node3D).position.distance_to(h)
			if dd < d_bicho:
				d_bicho = dd
				bicho_perto = an0
	if a != null and bicho_perto != null and d_bicho < (a.no as Node3D).position.distance_to(h) + 0.6:
		a = null
	if a != null:
		match String(a.get("tipo", "")):
			"rocha":
				if String(a.get("qual", "")) == "cristal":
					return {"tipo": "livre", "texto": "Quebrar cristal", "verbo": "Quebrar", "icone": "cristal", "arvore": a}
				return {"tipo": "livre", "texto": "Quebrar pedra", "verbo": "Quebrar", "icone": "pedra", "arvore": a}
			"flor":
				return {"tipo": "livre", "texto": "Colher cogumelo" if String(a.get("qual", "")).begins_with("Mush") else "Colher flores", "verbo": "Colher", "icone": "semente", "arvore": a}
		return {"tipo": "livre", "texto": "Colher arbusto" if a.arbusto else "Cortar árvore", "verbo": "Colher" if a.arbusto else "Cortar", "icone": "semente" if a.arbusto else "lenha", "arvore": a}
	for an in ([bicho_perto] if bicho_perto != null else []):
		if true:
			var nome_a: String = {"Sheep": "a ovelha", "Cow": "a vaca", "Pig": "o porco", "Llama": "a lhama", "galinha": "a galinha", "Horse": "o cavalo"}.get(an.tipo, "o bicho")
			if not bicho_adulto(an):
				var falta_c := int(ceil((CRESCE - (Time.get_unix_time_from_system() - float(an.nasceu))) / 60.0))
				return {"tipo": "livre", "texto": "Filhote: vira adulto em %d min" % maxi(1, falta_c), "verbo": "Carinho", "icone": "cura", "bicho": an, "so_carinho": true}
			if an.tipo == "Horse" and String(E.s.get("cavalo", "")) == "":
				if int(an.get("amizade", 0)) >= AMIZADE:
					if int(E.s.nivel) >= NIVEL_DOMAR:
						return {"tipo": "livre", "texto": "Domar o cavalo selvagem", "verbo": "Domar", "icone": "cura", "bicho": an, "domar": true}
					return {"tipo": "livre", "texto": "O cavalo confia em você. Domar abre no nível %d" % NIVEL_DOMAR, "verbo": "Carinho", "icone": "cura", "bicho": an}
				return {"tipo": "livre", "texto": "Fazer carinho no cavalo selvagem (%d/%d)" % [int(an.get("amizade", 0)), AMIZADE], "verbo": "Carinho", "icone": "cura", "bicho": an}
			if bool(an.get("segue", false)):
				return {"tipo": "livre", "texto": "Deixar %s morar aqui" % nome_a, "verbo": "Deixar aqui", "icone": "semente", "bicho": an, "deixar": true}
			if Time.get_unix_time_from_system() >= float(an.tosquia):
				match String(an.tipo):
					"Sheep": return {"tipo": "livre", "texto": "Tosquiar a ovelha (lã)", "verbo": "Tosquiar", "icone": "semente", "bicho": an}
					"galinha": return {"tipo": "livre", "texto": "Pegar o ovo da galinha", "verbo": "Pegar ovo", "icone": "ovo", "bicho": an}
					"Cow": return {"tipo": "livre", "texto": "Tirar leite da vaca", "verbo": "Ordenhar", "icone": "leite", "bicho": an}
			if int(an.get("amizade", 0)) >= AMIZADE:
				return {"tipo": "livre", "texto": "Chamar %s para seguir você" % nome_a, "verbo": "Chamar", "icone": "cura", "bicho": an, "chamar": true}
			return {"tipo": "livre", "texto": "Fazer carinho n" + nome_a.substr(0, 1) + " " + nome_a.substr(2) + " (%d/%d)" % [int(an.get("amizade", 0)), AMIZADE], "verbo": "Carinho", "icone": "cura", "bicho": an}
	var c = _canteiro_perto()
	if c != null:
		if c.dado.erva == "":
			if c.tipo == "trigal":
				var cu: String = _cultura_para(c)
				return {"tipo": "livre", "texto": "Plantar %s (tem %d)" % [String(CULTURAS[cu].nome_semente), _tem_semente(cu)], "verbo": "Plantar", "icone": "semente", "canteiro": c}
			return {"tipo": "livre", "texto": "Plantar semente (tem %d)" % int(inv.get("semente", 0)), "verbo": "Plantar", "icone": "semente", "canteiro": c}
		var k := _canteiro_k(c)
		if k >= 1.0:
			return {"tipo": "livre", "texto": "Colher %s" % (String(CULTURAS.get(c.dado.erva, CULTURAS.trigo).nome) if c.tipo == "trigal" else D.ITENS[c.dado.erva].nome), "verbo": "Colher", "icone": "semente", "canteiro": c}
		var falta := int(ceil((1.0 - k) * DL.CANTEIRO_TEMPO))
		if not c.dado.get("regado", false):
			return {"tipo": "livre", "texto": "Regar (pronto em %d:%02d)" % [falta / 60, falta % 60], "verbo": "Regar", "icone": "semente", "canteiro": c}
	for e in estacoes_postas:
		if e.tipo == "gerador_pedra" and Vector2(e.pos.x - h.x, e.pos.z - h.z).length() < 1.9:
			var np := gerador_pedras(e)
			if np > 0:
				return {"tipo": "livre", "texto": "Pegar %d pedra%s do gerador" % [np, "s" if np > 1 else ""], "verbo": "Pegar", "icone": "pedra", "gerador": e}
			return {"tipo": "livre", "texto": "A pedra está se formando (1 a cada %d s)" % int(GERADOR_TEMPO), "verbo": "Esperar", "icone": "pedra", "gerador": e}
		if e.tipo == "cocho" and Vector2(e.pos.x - h.x, e.pos.z - h.z).length() < 1.9:
			var cm0 := int(e.dado.get("comida", 0))
			var tem := int(inv.get("palha", 0)) + int(inv.get("semente", 0))
			if cm0 < COCHO_MAX and tem > 0:
				return {"tipo": "livre", "texto": "Encher o cocho com palha (%d de %d)" % [cm0, COCHO_MAX], "verbo": "Encher", "icone": "semente", "cocho": e}
			return {"tipo": "livre", "texto": ("Cocho com %d de comida" % cm0) if cm0 > 0 else "Cocho vazio: arranque arbustos para ter palha", "verbo": "Ver", "icone": "semente", "cocho": e}
		if e.tipo == "barco" and Vector2(e.pos.x - h.x, e.pos.z - h.z).length() < 2.8:
			return {"tipo": "livre", "texto": "Entrar no barco", "verbo": "Embarcar", "icone": "lenha", "barco": e}
		if e.tipo == "placa" and Vector2(e.pos.x - h.x, e.pos.z - h.z).length() < 1.8:
			return {"tipo": "livre", "texto": "Escrever na placa", "verbo": "Escrever", "icone": "tomo", "placa": e}
		if e.tipo == "cama" and Vector2(e.pos.x - h.x, e.pos.z - h.z).length() < 2.0:
			if jogo.e_noite():
				return {"tipo": "livre", "texto": "Dormir até de manhã", "verbo": "Dormir", "icone": "cura", "cama": e}
			return {"tipo": "livre", "texto": "Sua cama: você renasce aqui", "verbo": "Deitar", "icone": "cura", "cama": e}
	for p in pecas.pecas:
		if (p.tipo == "porta" or p.tipo == "porteira") and (p.no as Node3D).position.distance_to(h) < 2.6:
			var qual_p := "porteira" if p.tipo == "porteira" else "porta"
			return {"tipo": "livre", "texto": ("Fechar a " if p.aberta else "Abrir a ") + qual_p, "verbo": "Fechar" if p.aberta else "Abrir", "icone": "", "porta": p}
	var ag := _agua_na_frente()
	if ag > 0.0:
		return {"tipo": "livre", "texto": "Pescar", "verbo": "Pescar", "icone": "lambari", "pescar": ag}
	return {}

# beira d'água: a Yukmei em terra olhando para a água (a boia cai onde é fundo o bastante)
func _agua_na_frente() -> float:
	if jogo.heroi.montado or jogo.heroi.morto:
		return -1.0
	var h: Vector3 = jogo.heroi.position
	if mapa.na_agua(h) and not no_barco():
		return -1.0
	var f := Vector3(sin(jogo.heroi.rotation.y), 0, cos(jogo.heroi.rotation.y))
	var longe := -1.0
	var d := 2.0
	while d <= 9.0:
		var p := h + f * d
		if mapa.chao(p) < mapa.nivel_agua - 0.5:
			longe = d
		elif longe < 0.0 and d > 4.0:
			return -1.0
		d += 1.0
	return longe

func agir(i: Dictionary) -> void:
	if i.get("parar", false):
		_corte = {}
		return
	if i.has("concha"):
		_pegar_concha(i.concha)
		return
	if i.has("peixe"):
		_agarrar_peixe(i.peixe)
		return
	if i.has("presente"):
		natal.abrir(i.presente)
		return
	if i.has("gerador"):
		var np := gerador_pedras(i.gerador)
		if np > 0:
			i.gerador.dado["pedras"] = 0
			i.gerador.dado["t"] = Time.get_unix_time_from_system()
			_gerador_visual(i.gerador)
			_dar({"pedra": np}, (i.gerador.pos as Vector3) + Vector3(0, 0.8, 0))
			jogo.som("pegar", 0.9)
		return
	if i.has("cocho"):
		var e: Dictionary = i.cocho
		var cm0 := int(e.dado.get("comida", 0))
		var poe := 0
		for k in ["palha", "semente"]:
			while cm0 + poe < COCHO_MAX and int(inv.get(k, 0)) > 0:
				inv[k] = int(inv[k]) - 1
				poe += 1
		if poe > 0:
			e.dado["comida"] = cm0 + poe
			_cocho_visual(e)
			jogo._numero((e.pos as Vector3) + Vector3(0, 0.9, 0), "+%d comida" % poe, Color(0.95, 0.85, 0.45), 0.9)
			jogo.som("pano", 1.2)
			_sujo = true
			if _bichos_no_cocho(e) < 2:
				E.aviso("Traga dois bichos amigos iguais para perto do cocho (Chamar e Deixar aqui). Com cerca em volta eles não fogem", Color(0.85, 1.0, 0.75))
		return
	if i.has("porta"):
		pecas.alternar_porta(i.porta)
		jogo.som("clique")
		return
	if i.has("cama"):
		_deitar(i.cama)
		return
	if i.has("caixote"):
		_abrir_caixote()
		return
	if i.has("naufragio"):
		_abrir_naufragio()
		return
	if i.has("desembarcar"):
		_desembarcar()
		return
	if i.has("barco"):
		_embarcar(i.barco)
		return
	if i.has("placa"):
		jogo.ui.abrir("placa", {"e": i.placa})
		return
	if i.has("bicho"):
		var an: Dictionary = i.bicho
		var pb: Vector3 = (an.no as Node3D).position
		jogo._virar(pb)
		_golpe_anim()
		if i.get("so_carinho", false):
			jogo._particulas(pb + Vector3(0, 0.6, 0), Color(1.0, 0.45, 0.6), 8, 1.4, 0.7, 0.1, -1.0, 40.0)
			jogo._numero(pb + Vector3(0, 0.9, 0), "Carinho!", Color(1.0, 0.55, 0.7), 0.9)
			jogo.som("clique", 1.6)
			return
		var pronto: bool = Time.get_unix_time_from_system() >= float(an.tosquia)
		var nome_a: String = {"Sheep": "A ovelha", "Cow": "A vaca", "Pig": "O porco", "Llama": "A lhama", "galinha": "A galinha", "Horse": "O cavalo"}.get(an.tipo, "O bicho")
		if i.get("domar", false):
			# vira a montaria dela: some do pasto e o botão do cavalo aparece
			if not E.s.has("cavalos"):
				E.s["cavalos"] = []
			if not "castanho" in E.s.cavalos:
				E.s.cavalos.append("castanho")
			E.s["cavalo"] = "castanho"
			if mapa.animais_livres.find(an) < mapa.n_bichos_base:
				mapa.n_bichos_base -= 1
			mapa.animais_livres.erase(an)
			if is_instance_valid(an.no):
				an.no.queue_free()
			_sujo = true
			_contar("cavalos")
			E.visto("bicho_cavalo")
			jogo.hud.faixa("CAVALO DOMADO!", "Toque no botão do cavalo (à direita) para montar", Color(1, 0.85, 0.45))
			jogo._particulas(pb + Vector3(0, 1.2, 0), Color(1.0, 0.85, 0.45), 24, 2.5, 0.9, 0.12)
			jogo.som("nivel", 1.0)
			E.salvar()
			return
		if i.get("deixar", false):
			an.segue = false
			an.no.seguir = null
			an.no.casa = (an.no as Node3D).position
			an.no.alvo = (an.no as Node3D).position
			_sujo = true
			E.aviso("%s mora aqui agora" % nome_a, Color(0.75, 1.0, 0.7))
			jogo.som("clique", 1.2)
			return
		if i.get("chamar", false):
			for o in mapa.animais_livres: # um amigo por vez atrás dela
				if bool(o.get("segue", false)) and is_instance_valid(o.no):
					o.segue = false
					o.no.seguir = null
			an.segue = true
			an.no.seguir = jogo.heroi
			_sujo = true
			_contar("amigos")
			E.aviso("%s segue você. Chegue perto e use Deixar aqui para ela morar onde quiser" % nome_a, Color(0.75, 1.0, 0.7))
			jogo._particulas(pb + Vector3(0, 1.0, 0), Color(1.0, 0.45, 0.6), 14, 1.8, 0.8, 0.12, -1.0, 40.0)
			jogo.som("nivel", 1.6)
			return
		if an.tipo == "Sheep" and pronto:
			an.tosquia = Time.get_unix_time_from_system() + 300.0 # a lã cresce de novo em 5 minutos
			_dar({"la": randi_range(1, 3)}, pb + Vector3(0, 1.0, 0)) # lã, como no Minecraft (era palha)
			jogo._particulas(pb + Vector3(0, 0.7, 0), Color(0.95, 0.93, 0.85), 18, 2.5, 0.6, 0.12)
			jogo.som("pano")
		elif an.tipo == "galinha" and pronto:
			an.tosquia = Time.get_unix_time_from_system() + 240.0 # outro ovo em 4 minutos
			_mochila("ovo", 1, pb + Vector3(0, 0.6, 0))
			_contar("ovos")
			jogo.som("clique", 1.6)
		elif an.tipo == "Cow" and pronto:
			an.tosquia = Time.get_unix_time_from_system() + 300.0
			_mochila("leite", 1, pb + Vector3(0, 1.0, 0))
			_contar("ovos")
			jogo.som("pano", 1.3)
		else:
			jogo._particulas(pb + Vector3(0, 1.0, 0), Color(1.0, 0.45, 0.6), 10, 1.5, 0.8, 0.12, -1.0, 40.0)
			an.amizade = mini(int(an.get("amizade", 0)) + 1, AMIZADE)
			if int(an.amizade) >= AMIZADE and DL.COLECAO_BICHO.has(String(an.tipo)) and String(an.tipo) != "Horse":
				E.visto(String(DL.COLECAO_BICHO[String(an.tipo)]))
			_sujo = true
			jogo._numero(pb + Vector3(0, 1.3, 0), "Carinho!" if int(an.amizade) < AMIZADE else "Amigo!", Color(1.0, 0.55, 0.7), 1.0)
			jogo.som("clique", 1.4)
		return
	if i.has("canteiro"):
		jogo._virar(i.canteiro.pos)
		_usar_canteiro(i.canteiro)
		return
	if i.has("pescar"):
		_guardar_ferramenta()
		jogo._pescar_comecar({"pos": jogo.heroi.position, "dist": float(i.pescar), "frente": true})
		return
	if i.has("arvore"):
		var a: Dictionary = i.arvore
		var rocha: bool = a.get("tipo", "") == "rocha"
		if rocha and item_do_slot(slot) != "picareta":
			slot = BARRA.find("picareta") # quebrar pedra pelo botão já pega a picareta
			_atualizar_dica()
		elif not a.arbusto and not rocha and item_do_slot(slot) in ["espada", "picareta", "pa"]:
			slot = BARRA.find("machado") # cortar pelo botão já pega o machado
			_atualizar_dica()
		var ferr := item_do_slot(slot)
		var vezes: Dictionary = DL.FERRAMENTA_VEZES.get(ferr, DL.FERRAMENTA_VEZES.mao)
		var nv_f := float(DL.FERR_NIVEIS[int(ferr_nivel.get(ferr, 0))][3])
		var total: float = DL.ARBUSTO_TEMPO if a.arbusto else DL.ARVORE_TEMPO * float(vezes.get("arvore", 1.0)) * nv_f
		if rocha:
			total = float(DL.CHAO[1][1]) * 1.5 * float(vezes.get("pedra", 1.0)) * nv_f
		_corte = {"a": a, "feito": 0.0, "total": total}
		jogo._virar((a.no as Node3D).position)

# árvore derrubada ou arbusto colhido: material de construir, mais o que serve no resto do jogo (a madeira e as ervas
# das receitas da forja, da alquimia e da fogueira) e às vezes muda ou semente para plantar
func _colheu(a: Dictionary) -> void:
	var p: Vector3 = (a.no as Node3D).position + Vector3(0, 1.5, 0)
	var r := {}
	if a.get("tipo", "") == "rocha" and String(a.get("qual", "")) == "cristal":
		_mochila("gema_ametista_1", 1 + int(randf() < 0.3), p + Vector3(0, 0.4, 0))
		r["pedra"] = 1
		_contar("cristais")
		_dar(r, p - Vector3(0, 0.8, 0))
		jogo._particulas(p - Vector3(0, 1.0, 0), Color(0.7, 0.4, 1.0), 20, 2.5, 0.7, 0.1)
		_tirar_arvore(a)
		return
	if a.get("tipo", "") == "rocha":
		r["pedra"] = 3
		if randf() < 0.35:
			_mochila("minerio_cobre" if randf() < 0.75 else "minerio_ferro", 1, p + Vector3(0, 0.6, 0))
		_contar("pedras")
		_dar(r, p - Vector3(0, 0.8, 0))
		_tirar_arvore(a)
		return
	if a.get("tipo", "") == "flor":
		_mochila("erva_mana" if String(a.get("qual", "")).begins_with("Mush") else "erva_vida", 1, p)
		if randf() < 0.25:
			r["semente"] = 1
		if not r.is_empty():
			_dar(r, p - Vector3(0, 0.8, 0))
		_tirar_arvore(a)
		return
	for k in (DL.ARBUSTO_DA if a.arbusto else DL.ARVORE_DA):
		r[k] = (DL.ARBUSTO_DA if a.arbusto else DL.ARVORE_DA)[k]
	if a.arbusto:
		if randf() < 0.4:
			r["semente"] = 1
		if randf() < 0.3:
			r["semente_trigo"] = randi_range(1, 2) # trigo, como a grama do Minecraft
		if randf() < 0.1:
			r["semente_abobora"] = 1
		if randf() < 0.08:
			_mochila("cenoura", 1, p + Vector3(0, 0.9, 0))
		if "Berries" in String(a.get("qual", "")):
			_mochila("frutas", 2, p + Vector3(0, 0.7, 0))
		else:
			_mochila("erva_vida" if randf() < 0.6 else "erva_mana", 1, p + Vector3(0, 0.7, 0))
	else:
		if randf() < 0.45:
			r["muda"] = 1
		# pinheiro dá tora de pinho, árvore seca dá madeira seca; as outras, de carvalho. Coqueiro dá mais palha
		var qa := String(a.get("qual", ""))
		_mochila("madeira_pinho" if "Pine" in qa else ("madeira_seca" if "Dead" in qa else "madeira_carvalho"), 1, p + Vector3(0, 1.1, 0))
		if "Palm" in qa:
			r["palha"] = int(r.get("palha", 0)) + 2
		_contar("arvores")
	_dar(r, p)
	_tirar_arvore(a)

# item do jogo (mochila da Yukmei, não a de construir), com o número subindo de onde saiu
func _mochila(id: String, q: int, onde: Vector3) -> void:
	if not D.ITENS.has(id) or not E.dar_item(id, q):
		return
	var it: Dictionary = D.ITENS[id]
	jogo._numero(onde, "+%d %s" % [q, it.nome], (it.cor as Color).lightened(0.3), 0.8)

func _cortar_passo(dt: float) -> void:
	if _corte.is_empty():
		return
	var a: Dictionary = _corte.a
	if not (a in mapa.arvores_livres) or jogo.mover.length() > 0.2 or (a.no as Node3D).position.distance_to(jogo.heroi.position) > 3.4:
		_corte = {}
		return
	# como no Age of Embers (trabalho.gd _falta): primeiro ela chega na distância em que a cabeça da ferramenta
	# encosta na casca (ou na pedra), andando sozinha; só então bate
	var falta: float = _falta_corte(a)
	if absf(falta) > 0.08 and not maos.em_golpe() and E.relogio - float(_corte.get("t0", E.relogio)) < 2.5:
		if not _corte.has("t0"):
			_corte.t0 = E.relogio
		return
	_corte.feito += dt
	if _corte.feito >= _corte.total and (maos == null or not maos.em_golpe()):
		_corte = {}
		jogo.som("pegar")
		_colheu(a)
		return
	if E.relogio >= _anim_t:
		var pa: Vector3 = (a.no as Node3D).position
		var rocha: bool = a.get("tipo", "") == "rocha"
		_golpe_anim(func():
			# a lâmina encostou: lascas de casca na altura em que o machado bate (ou de pedra na picareta)
			var d: Vector3 = pa - jogo.heroi.position
			d.y = 0.0
			var p: Vector3 = jogo.heroi.position + d.normalized() * maxf(0.3, d.length() - 0.3) + Vector3(0, 0.4 if rocha else 0.9, 0)
			if rocha:
				jogo.som("minerar%d" % (1 + randi() % 2))
				jogo._particulas(p, Color(0.62, 0.58, 0.5), 8, 2.4, 0.45, 0.08)
			else:
				jogo.som("cortar")
				jogo._particulas(p, Color(0.85, 0.7, 0.45), 8, 2.2, 0.45, 0.07)
			jogo._tremer(0.06)
			_balancar_arvore(a), pa)

# m que ainda faltam até o lugar de bater (negativo: perto demais, dá uns passos para trás)
func _falta_corte(a: Dictionary) -> float:
	if maos == null or maos.tipo == "":
		return 0.0
	var no: Node3D = a.no
	var rocha: bool = a.get("tipo", "") == "rocha"
	var r: float = _raio_alvo(a)
	var c: Vector2 = maos.cabeca("pedra" if rocha else ("lado" if maos.tipo == "machado" else "pedra"), maos.tipo)
	var encosto: float = c.x + (r if rocha else r * 0.55) # o tronco afina do corte até a altura do peito
	encosto = maxf(encosto, r + 0.72) # mais perto que isso o corpo bate
	var h: Vector3 = jogo.heroi.position
	return Vector2(no.position.x - h.x, no.position.z - h.z).length() - encosto

func _raio_alvo(a: Dictionary) -> float:
	if a.has("raio"):
		return float(a.raio)
	var no: Node3D = a.no
	var r := 0.35
	var qual: String = String(a.get("qual", ""))
	if a.get("tipo", "") == "rocha" or qual == "":
		var ab := AABB()
		var prim := true
		for mi in no.find_children("*", "MeshInstance3D", true, false):
			var bx: AABB = (mi as MeshInstance3D).global_transform * (mi as MeshInstance3D).get_aabb()
			ab = bx if prim else ab.merge(bx)
			prim = false
		if not prim:
			r = clampf(maxf(ab.size.x, ab.size.z) * 0.5 * 0.8, 0.2, 1.4)
	else:
		var caminho: String = mapa.nat(qual)
		if ResourceLoader.exists(caminho):
			var rr: float = FatiaArvore.raio(caminho, mapa.cena(caminho), mapa.corte_arvore(qual)) * no.scale.x
			if rr > 0.05:
				r = rr
	a["raio"] = r
	return r

# para onde ela anda sozinha até o lugar de bater (jogo.gd _andar), no mundo; zero = parada
func direcao_auto() -> Vector3:
	if terra and terra.ativo():
		return terra.direcao()
	if _corte.is_empty() or maos == null or maos.em_golpe() or jogo.heroi.ocupado():
		return Vector3.ZERO
	var a: Dictionary = _corte.a
	if not (a in mapa.arvores_livres):
		return Vector3.ZERO
	var falta: float = _falta_corte(a)
	if absf(falta) <= 0.06 or E.relogio - float(_corte.get("t0", E.relogio)) >= 2.5:
		return Vector3.ZERO
	var d: Vector3 = (a.no as Node3D).position - jogo.heroi.position
	d.y = 0.0
	return d.normalized() * (0.5 if falta > 0.0 else -0.35)

# a machadada sacode a árvore um pouquinho (a copa balança e volta)
func _balancar_arvore(a: Dictionary) -> void:
	if a.get("tipo", "") == "rocha" or not (a in mapa.arvores_livres):
		return
	var no: Node3D = a.no
	if not no.has_meta("giro0"):
		no.set_meta("giro0", no.rotation)
	var r0: Vector3 = no.get_meta("giro0")
	var d: Vector3 = no.position - jogo.heroi.position
	var lado := Vector3(d.z, 0, -d.x).normalized() * deg_to_rad(1.6)
	var tw := no.create_tween()
	tw.tween_property(no, "rotation", r0 + Vector3(lado.x, 0, lado.z), 0.07).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.tween_property(no, "rotation", r0 - Vector3(lado.x, 0, lado.z) * 0.4, 0.12)
	tw.tween_property(no, "rotation", r0, 0.14)

# ---------------------------------------------------------------- estações (baú, bancada, forja, alquimia)

func nome_peca(t: String) -> String:
	return String(DL.ESTACOES[t][0]) if DL.ESTACOES.has(t) else pecas.nome(t)

func _custo(t: String) -> Dictionary:
	return DL.CUSTO_ESTACAO.get(t, {}) if DL.ESTACOES.has(t) else DL.CUSTO.get(t, {})

var _fantasmas := {}
func _malha_fantasma(t: String) -> Mesh:
	if not DL.ESTACOES.has(t):
		return pecas.malha(t)
	if not _fantasmas.has(t):
		var b := BoxMesh.new()
		var meia: Vector3 = DL.ESTACOES[t][3]
		b.size = meia * 2.0
		var st := SurfaceTool.new()
		st.append_from(b, 0, Transform3D(Basis(), Vector3(0, meia.y, 0)))
		_fantasmas[t] = st.commit()
	return _fantasmas[t]

func _por_estacao(t: String) -> void:
	var custo := _custo(t)
	if not _tem(custo):
		if t in DL.DO_CRAFT:
			E.aviso("Faça a %s no craft primeiro (%s), depois ponha aqui" % [nome_peca(t), "Craft 2x2 no Construir" if t == "bancada" else "na Bancada"], Color(1, 0.8, 0.6))
			jogo.som("erro")
			return
		E.aviso("Falta " + _falta(custo), Color(1, 0.8, 0.6))
		jogo.som("erro")
		return
	var lugar := _lugar_peca(mira.pos)
	if t == "barco": # boia: vai na água funda, na altura do mar
		var lp: Vector3 = lugar.pos
		if not agua_barco(lp):
			E.aviso("O barco vai na água funda: mire no mar", Color(1, 0.8, 0.6))
			jogo.som("erro")
			return
		lugar.pos = Vector3(lp.x, mapa.nivel_agua, lp.z)
	for e in estacoes_postas:
		if e.pos.distance_to(lugar.pos) < 1.2:
			E.aviso("Já tem uma estação aí", Color(1, 0.8, 0.6))
			return
	_colocar_estacao(t, lugar.pos, lugar.giro)
	_gastar(custo)
	_golpe_anim()
	jogo.som("bau" if t == "bau" else "forja" if t == "forja" else "passo_madeira0")
	jogo._particulas(lugar.pos + Vector3(0, 0.6, 0), Color(1, 0.85, 0.45), 16, 2.5, 0.6, 0.14)
	if t == "muda":
		E.aviso("Muda plantada: em %d minutos vira árvore" % int(DL.MUDA_TEMPO / 60.0), Color(0.75, 1.0, 0.6))
		_contar("mudas")
	elif t == "canteiro":
		E.aviso("Canteiro pronto: chegue perto e plante uma semente", Color(0.75, 1.0, 0.6))
	elif t == "trigal":
		E.aviso("Plantação pronta: chegue perto e plante sementes de trigo", Color(0.75, 1.0, 0.6))
	elif t == "barco":
		E.aviso("Barco na água: chegue perto e use Embarcar", Color(0.75, 0.95, 1.0))
		for o in estacoes_postas.duplicate(): # um barco só: o novo vale
			if o.tipo == "barco" and o != estacoes_postas.back():
				_dar(DL.CUSTO_ESTACAO.barco, jogo.heroi.position + Vector3(0, 1, 0))
				_tirar_estacao(o)
	elif t == "cama":
		E.aviso("Cama pronta: de noite dá para dormir, e é aqui que você renasce", Color(0.75, 1.0, 0.6))
		for o in estacoes_postas.duplicate(): # uma cama só: a nova vale
			if o.tipo == "cama" and o != estacoes_postas.back():
				_dar(DL.CUSTO_ESTACAO.cama, o.pos + Vector3(0, 1, 0))
				_tirar_estacao(o)
	else:
		E.aviso("%s pronta: chegue perto e use o botão de ação" % nome_peca(t), Color(0.75, 1.0, 0.6))
	if t == "fogueira":
		_contar("fogueiras")
	_contar("estacoes")
	_sujo = true

func _colocar_estacao(t: String, pos: Vector3, giro: float, dado := {}) -> void:
	var info: Array = DL.ESTACOES[t]
	var no: Node3D
	if String(info[1]) == "":
		no = _modelo_estacao(t)
		no.position = pos
		no.rotation.y = giro
		mapa.add_child(no)
	else:
		no = mapa.por(String(info[1]), pos, giro, float(info[2]))
	if t == "moinho": # as pás giram com o vento (mais rápido na chuva)
		for mi in no.find_children("*", "MeshInstance3D", true, false):
			if String(mi.name).ends_with("Blades"):
				mapa.pas_moinho.append([mi, randf_range(0.6, 0.9)])
	if t == "castical": # velas: luz amarela e fraca, com um tremido
		var lv := OmniLight3D.new()
		lv.name = "Luz"
		lv.light_color = Color(1.0, 0.75, 0.42)
		lv.light_energy = 1.1
		lv.omni_range = 5.5
		lv.position = Vector3(0, 1.35, 0)
		no.add_child(lv)
	if t == "lampiao": # luz quente (de dia quase não aparece)
		var luz := OmniLight3D.new()
		luz.light_color = Color(1.0, 0.72, 0.4)
		luz.light_energy = 1.4
		luz.omni_range = 7.0
		luz.position = Vector3(0, 0.6, 0.15)
		no.add_child(luz)
	var corpo := StaticBody3D.new()
	if t in ["muda", "barco", "flores", "samambaia"]: # não segura ninguém, mas a mira acha (como o arbusto)
		corpo.collision_layer = 2
		corpo.collision_mask = 0
	var cs := CollisionShape3D.new()
	var bx := BoxShape3D.new()
	var meia: Vector3 = info[3]
	bx.size = meia * 2.0
	cs.shape = bx
	cs.position = Vector3(0, meia.y, 0)
	corpo.add_child(cs)
	corpo.position = pos
	corpo.rotation.y = giro
	corpo.set_meta("estacao_livre", t)
	mapa.add_child(corpo)
	var est := {}
	if t in DL.ESTACAO_JANELA:
		var id := "bancada_livre" if t == "bancada" else t
		est = {"id": id, "nome": String(info[0]), "pos": pos}
		mapa.estacoes.append(est)
	var d := dado.duplicate()
	if t == "muda" and not d.has("t0"):
		d["t0"] = Time.get_unix_time_from_system()
	if t == "placa":
		d["texto"] = String(d.get("texto", "Minha ilha"))
		for nome in ["Texto", "Texto2"]:
			var lb = no.get_node_or_null(nome)
			if lb:
				lb.text = d.texto
				if jogo and jogo.hud and jogo.hud.fonte_negrito:
					lb.font = jogo.hud.fonte_negrito
	if t in ["canteiro", "trigal"]:
		d["t0"] = float(d.get("t0", 0.0))
		d["erva"] = String(d.get("erva", ""))
	var e := {"tipo": t, "pos": pos, "giro": giro, "no": no, "corpo": corpo, "est": est, "dado": d, "plantas": []}
	estacoes_postas.append(e)
	if t in ["canteiro", "trigal"] and d.erva != "":
		_brotar(e)

func _tirar_estacao(e: Dictionary) -> void:
	if e.tipo == "forno" and fornalha:
		fornalha.esvaziar(e)
	estacoes_postas.erase(e)
	if not e.est.is_empty():
		mapa.estacoes.erase(e.est)
	if is_instance_valid(e.no):
		e.no.queue_free()
	if is_instance_valid(e.corpo):
		e.corpo.queue_free()

# ---------------------------------------------------------------- fogueira, muda e canteiro (sobrevivência)

func _mat_tex(caminho: String, tom: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	if ResourceLoader.exists(caminho):
		m.albedo_texture = load(caminho)
	m.albedo_color = tom
	m.roughness = 0.95
	m.uv1_triplanar = true
	m.uv1_scale = Vector3(1.5, 1.5, 1.5)
	return m

func _modelo_estacao(t: String) -> Node3D:
	var raiz := Node3D.new()
	if t == "cocho":
		# cocho de tábuas com feno dentro (o feno some quando acaba)
		var mad := _mat_tex("res://mundo_livre/tex/weathered_brown_planks.jpg", Color(0.8, 0.62, 0.45))
		for pt in [[Vector3(0, 0.05, 0), Vector3(1.25, 0.1, 0.55)], [Vector3(0, 0.22, 0.25), Vector3(1.25, 0.34, 0.06)], [Vector3(0, 0.22, -0.25), Vector3(1.25, 0.34, 0.06)],
				[Vector3(0.6, 0.22, 0), Vector3(0.06, 0.34, 0.55)], [Vector3(-0.6, 0.22, 0), Vector3(0.06, 0.34, 0.55)]]:
			var mi := MeshInstance3D.new()
			var bm := BoxMesh.new()
			bm.size = pt[1]
			mi.mesh = bm
			mi.material_override = mad
			mi.position = pt[0]
			raiz.add_child(mi)
		var feno := MeshInstance3D.new()
		feno.name = "Feno"
		var fb := BoxMesh.new()
		fb.size = Vector3(1.12, 0.24, 0.42)
		feno.mesh = fb
		feno.material_override = _mat_tex("res://mundo_livre/tex/thatch_roof_angled.jpg", Color(1.15, 1.0, 0.65))
		feno.position = Vector3(0, 0.2, 0)
		raiz.add_child(feno)
		return raiz
	if t == "gerador_pedra":
		# bacia de pedra: metade lava (brilha), metade água, e no meio a pedra que vai se formando
		var pedra := _mat_tex("res://mundo_livre/tex/stacked_stone_wall.jpg", Color(0.8, 0.78, 0.75))
		var aro := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.72
		cm.bottom_radius = 0.78
		cm.height = 0.42
		aro.mesh = cm
		aro.material_override = pedra
		aro.position.y = 0.21
		raiz.add_child(aro)
		var lava := MeshInstance3D.new()
		var lm := CylinderMesh.new()
		lm.top_radius = 0.6
		lm.bottom_radius = 0.6
		lm.height = 0.04
		lava.mesh = lm
		var ml := StandardMaterial3D.new()
		ml.albedo_color = Color(1.0, 0.35, 0.05)
		ml.emission_enabled = true
		ml.emission = Color(1.0, 0.42, 0.08)
		ml.emission_energy_multiplier = 2.6
		lava.material_override = ml
		lava.position = Vector3(-0.3, 0.43, 0)
		lava.scale = Vector3(0.5, 1, 1)
		raiz.add_child(lava)
		var agua := MeshInstance3D.new()
		agua.mesh = lm
		var ma := StandardMaterial3D.new()
		ma.albedo_color = Color(0.2, 0.5, 0.85, 0.85)
		ma.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		ma.roughness = 0.05
		ma.metallic = 0.2
		agua.material_override = ma
		agua.position = Vector3(0.3, 0.43, 0)
		agua.scale = Vector3(0.5, 1, 1)
		raiz.add_child(agua)
		var bloco := MeshInstance3D.new()
		bloco.name = "Bloco"
		var bb := BoxMesh.new()
		bb.size = Vector3(0.34, 0.34, 0.34)
		bloco.mesh = bb
		bloco.material_override = _mat_tex("res://mundo_livre/tex/rocky_terrain_02.jpg", Color(0.62, 0.6, 0.58))
		bloco.position = Vector3(0, 0.5, 0)
		raiz.add_child(bloco)
		var luz := OmniLight3D.new()
		luz.light_color = Color(1.0, 0.5, 0.2)
		luz.light_energy = 0.9
		luz.omni_range = 3.5
		luz.position = Vector3(-0.3, 0.8, 0)
		raiz.add_child(luz)
		return raiz
	if t == "fogueira":
		# roda de pedras, três toras cruzadas, brasa, fogo e luz que tremula
		var pedra := _mat_tex("res://mundo_livre/tex/rocky_terrain_02.jpg", Color(0.75, 0.72, 0.68))
		for k in 9:
			var a := TAU * k / 9.0
			var mi := MeshInstance3D.new()
			var sm := SphereMesh.new()
			sm.radius = 0.13
			sm.height = 0.2
			mi.mesh = sm
			mi.material_override = pedra
			mi.position = Vector3(cos(a) * 0.48, 0.07, sin(a) * 0.48)
			mi.scale = Vector3(1.0 + 0.3 * sin(k * 2.1), 1.0, 1.0 + 0.3 * cos(k * 1.7))
			raiz.add_child(mi)
		var lenha := _mat_tex("res://mundo_livre/tex/medieval_wood.jpg", Color(0.7, 0.55, 0.42))
		for k in 3:
			var mi := MeshInstance3D.new()
			var cm := CylinderMesh.new()
			cm.top_radius = 0.06
			cm.bottom_radius = 0.07
			cm.height = 0.75
			mi.mesh = cm
			mi.material_override = lenha
			mi.position = Vector3(0, 0.12, 0)
			mi.rotation = Vector3(deg_to_rad(70), TAU * k / 3.0, 0)
			raiz.add_child(mi)
		var brasa := MeshInstance3D.new()
		var bm := SphereMesh.new()
		bm.radius = 0.2
		bm.height = 0.12
		brasa.mesh = bm
		var mb := StandardMaterial3D.new()
		mb.albedo_color = Color(0.3, 0.08, 0.02)
		mb.emission_enabled = true
		mb.emission = Color(1.0, 0.35, 0.08)
		mb.emission_energy_multiplier = 2.5
		brasa.material_override = mb
		brasa.position.y = 0.05
		raiz.add_child(brasa)
		var fogo := CPUParticles3D.new()
		fogo.amount = 30
		fogo.lifetime = 0.9
		fogo.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
		fogo.emission_sphere_radius = 0.16
		fogo.direction = Vector3.UP
		fogo.spread = 12.0
		fogo.gravity = Vector3(0, 1.4, 0)
		fogo.initial_velocity_min = 0.4
		fogo.initial_velocity_max = 0.9
		fogo.scale_amount_min = 0.6
		fogo.scale_amount_max = 1.1
		var curva := Curve.new()
		curva.add_point(Vector2(0, 0.6))
		curva.add_point(Vector2(0.3, 1.0))
		curva.add_point(Vector2(1, 0.0))
		fogo.scale_amount_curve = curva
		var gr := Gradient.new()
		gr.set_color(0, Color(1.0, 0.9, 0.45, 1.0))
		gr.set_color(1, Color(0.9, 0.2, 0.05, 0.0))
		gr.add_point(0.45, Color(1.0, 0.5, 0.1, 0.9))
		fogo.color_ramp = gr
		var qm := QuadMesh.new()
		qm.size = Vector2(0.42, 0.56)
		var mf := StandardMaterial3D.new()
		mf.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mf.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mf.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		mf.vertex_color_use_as_albedo = true
		var lua := GradientTexture2D.new()
		var gl := Gradient.new()
		gl.set_color(0, Color(1, 1, 1, 1))
		gl.set_color(1, Color(1, 1, 1, 0))
		lua.gradient = gl
		lua.fill = GradientTexture2D.FILL_RADIAL
		lua.fill_from = Vector2(0.5, 0.5)
		lua.fill_to = Vector2(0.5, 0.0)
		mf.albedo_texture = lua
		qm.material = mf
		fogo.mesh = qm
		fogo.position.y = 0.15
		raiz.add_child(fogo)
		var luz := OmniLight3D.new()
		luz.light_color = Color(1.0, 0.62, 0.3)
		luz.light_energy = 1.8
		luz.omni_range = 8.0
		luz.position.y = 0.7
		luz.name = "Luz"
		raiz.add_child(luz)
	elif t == "forno":
		# fornalha do Minecraft (2026-12-17): cubo de pedra com a boca escura na frente, que acende com o fogo
		var pedra := _mat_tex("res://mundo_livre/tex/stacked_stone_wall.jpg", Color(0.78, 0.76, 0.74))
		var cubo := MeshInstance3D.new()
		var bm0 := BoxMesh.new()
		bm0.size = Vector3(1.0, 1.0, 1.0)
		cubo.mesh = bm0
		cubo.material_override = pedra
		cubo.position.y = 0.5
		raiz.add_child(cubo)
		var tampa := MeshInstance3D.new()
		var bt := BoxMesh.new()
		bt.size = Vector3(1.06, 0.1, 1.06)
		tampa.mesh = bt
		tampa.material_override = _mat_tex("res://mundo_livre/tex/stacked_stone_wall.jpg", Color(0.6, 0.58, 0.56))
		tampa.position.y = 1.02
		raiz.add_child(tampa)
		var boca := MeshInstance3D.new()
		boca.name = "Boca"
		var bb := BoxMesh.new()
		bb.size = Vector3(0.56, 0.3, 0.06)
		boca.mesh = bb
		var mb := StandardMaterial3D.new()
		mb.albedo_color = Color(0.08, 0.06, 0.05)
		mb.emission_enabled = true
		mb.emission = Color(1.0, 0.45, 0.12)
		mb.emission_energy_multiplier = 0.0
		boca.material_override = mb
		boca.position = Vector3(0, 0.3, 0.505)
		raiz.add_child(boca)
		var grade := MeshInstance3D.new()
		var bg := BoxMesh.new()
		bg.size = Vector3(0.56, 0.06, 0.05)
		grade.mesh = bg
		var mg := StandardMaterial3D.new()
		mg.albedo_color = Color(0.12, 0.11, 0.1)
		grade.material_override = mg
		grade.position = Vector3(0, 0.62, 0.51)
		raiz.add_child(grade)
	elif t == "cama":
		# estrado de tábuas, colchão de palha, coberta vermelha e travesseiro (comprida no z)
		var lenha := _mat_tex("res://mundo_livre/tex/weathered_brown_planks.jpg", Color(0.85, 0.7, 0.55))
		var palha := _mat_tex("res://mundo_livre/tex/thatch_roof_angled.jpg", Color(1.0, 0.95, 0.8))
		var pano := StandardMaterial3D.new()
		pano.albedo_color = Color(0.62, 0.16, 0.14)
		pano.roughness = 1.0
		var branco := StandardMaterial3D.new()
		branco.albedo_color = Color(0.93, 0.9, 0.82)
		branco.roughness = 1.0
		for pd in [[Vector3(0, 0.17, 0), Vector3(1.08, 0.16, 2.08), lenha], [Vector3(0, 0.33, 0.0), Vector3(0.98, 0.16, 1.96), palha],
				[Vector3(0, 0.43, -0.22), Vector3(1.02, 0.06, 1.5), pano], [Vector3(0, 0.46, 0.74), Vector3(0.7, 0.12, 0.34), branco],
				[Vector3(0, 0.45, 1.02), Vector3(1.08, 0.6, 0.08), lenha]]:
			var mi := MeshInstance3D.new()
			var bm := BoxMesh.new()
			bm.size = pd[1]
			mi.mesh = bm
			mi.material_override = pd[2]
			mi.position = pd[0]
			raiz.add_child(mi)
		for pe in [Vector3(-0.48, 0.05, -0.95), Vector3(0.48, 0.05, -0.95), Vector3(-0.48, 0.05, 0.95), Vector3(0.48, 0.05, 0.95)]:
			var mi := MeshInstance3D.new()
			var bm := BoxMesh.new()
			bm.size = Vector3(0.12, 0.12, 0.12)
			mi.mesh = bm
			mi.material_override = lenha
			mi.position = pe
			raiz.add_child(mi)
	elif t in ["canteiro", "trigal"]:
		# caixa de madeira cheia de terra fofa; as plantas nascem em cima (_brotar)
		var lenha := _mat_tex("res://mundo_livre/tex/weathered_brown_planks.jpg", Color(0.85, 0.72, 0.58))
		var terra := _mat_tex("res://mundo_livre/tex/brown_mud_leaves_01.jpg", Color(0.7, 0.55, 0.42))
		var miolo := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(1.74, 0.26, 1.14)
		miolo.mesh = bm
		miolo.material_override = terra
		miolo.position.y = 0.13
		raiz.add_child(miolo)
		for lado in [[Vector3(0, 0.15, 0.6), Vector3(1.9, 0.3, 0.1)], [Vector3(0, 0.15, -0.6), Vector3(1.9, 0.3, 0.1)],
				[Vector3(0.92, 0.15, 0), Vector3(0.1, 0.3, 1.1)], [Vector3(-0.92, 0.15, 0), Vector3(0.1, 0.3, 1.1)]]:
			var tab := MeshInstance3D.new()
			var tb := BoxMesh.new()
			tb.size = lado[1]
			tab.mesh = tb
			tab.material_override = lenha
			tab.position = lado[0]
			raiz.add_child(tab)
	elif t == "barco":
		# barco a remo: fundo, costados que fecham em ponta na proa, popa reta, banco, borda escura e dois remos
		var mad := _mat_tex("res://mundo_livre/tex/medieval_wood.jpg", Color(0.72, 0.52, 0.34))
		var escura := _mat_tex("res://mundo_livre/tex/medieval_wood.jpg", Color(0.45, 0.32, 0.22))
		var caixas_b := [
			[Vector3(0, 0.05, -0.15), Vector3(0.9, 0.1, 2.1), mad, Vector3.ZERO],
			[Vector3(0.48, 0.25, -0.15), Vector3(0.08, 0.42, 2.1), mad, Vector3(0, 0, 0.1)],
			[Vector3(-0.48, 0.25, -0.15), Vector3(0.08, 0.42, 2.1), mad, Vector3(0, 0, -0.1)],
			[Vector3(0, 0.25, -1.2), Vector3(1.02, 0.42, 0.08), mad, Vector3.ZERO],
			[Vector3(0.25, 0.25, 1.25), Vector3(0.08, 0.42, 0.88), mad, Vector3(0, -0.62, 0)],
			[Vector3(-0.25, 0.25, 1.25), Vector3(0.08, 0.42, 0.88), mad, Vector3(0, 0.62, 0)],
			[Vector3(0, 0.44, -0.25), Vector3(0.92, 0.06, 0.32), escura, Vector3.ZERO],
			[Vector3(0.5, 0.48, -0.15), Vector3(0.11, 0.05, 2.12), escura, Vector3(0, 0, 0.1)],
			[Vector3(-0.5, 0.48, -0.15), Vector3(0.11, 0.05, 2.12), escura, Vector3(0, 0, -0.1)],
			[Vector3(0, 0.62, 1.62), Vector3(0.1, 0.3, 0.1), escura, Vector3(0.3, 0, 0)],
		]
		for cb in caixas_b:
			var mi_b := MeshInstance3D.new()
			var bx_b := BoxMesh.new()
			bx_b.size = cb[1]
			mi_b.mesh = bx_b
			mi_b.material_override = cb[2]
			mi_b.position = cb[0]
			mi_b.rotation = cb[3]
			raiz.add_child(mi_b)
		var fundo_p := MeshInstance3D.new() # fundo da proa (triângulo deitado)
		var pr := PrismMesh.new()
		pr.size = Vector3(0.9, 0.72, 0.1)
		fundo_p.mesh = pr
		fundo_p.material_override = mad
		fundo_p.position = Vector3(0, 0.05, 1.25)
		fundo_p.rotation = Vector3(PI * 0.5, 0, 0)
		raiz.add_child(fundo_p)
		for lado_r in [1.0, -1.0]:
			var remo := MeshInstance3D.new()
			var rm := CylinderMesh.new()
			rm.top_radius = 0.025
			rm.bottom_radius = 0.025
			rm.height = 1.5
			rm.radial_segments = 6
			remo.mesh = rm
			remo.material_override = escura
			remo.position = Vector3(0.78 * lado_r, 0.32, -0.25)
			remo.rotation = Vector3(0.35, 0, 1.15 * lado_r)
			raiz.add_child(remo)
			var pa_r := MeshInstance3D.new()
			var pm_r := BoxMesh.new()
			pm_r.size = Vector3(0.04, 0.38, 0.16)
			pa_r.mesh = pm_r
			pa_r.material_override = escura
			pa_r.position = Vector3(1.38 * lado_r, 0.02, -0.12)
			pa_r.rotation = Vector3(0.35, 0, 1.15 * lado_r)
			raiz.add_child(pa_r)
	elif t == "placa":
		# poste fincado e tábua com o nome escrito dos dois lados
		var mad := _mat_tex("res://mundo_livre/tex/medieval_wood.jpg", Color(0.78, 0.6, 0.42))
		var poste := MeshInstance3D.new()
		var pm := BoxMesh.new()
		pm.size = Vector3(0.1, 1.25, 0.1)
		poste.mesh = pm
		poste.material_override = mad
		poste.position.y = 0.62
		raiz.add_child(poste)
		var tabua := MeshInstance3D.new()
		var tm := BoxMesh.new()
		tm.size = Vector3(1.0, 0.46, 0.07)
		tabua.mesh = tm
		tabua.material_override = mad
		tabua.position.y = 1.02
		raiz.add_child(tabua)
		for lado2 in [1.0, -1.0]:
			var lb := Label3D.new()
			lb.name = "Texto" if lado2 > 0 else "Texto2"
			lb.text = "Minha ilha"
			lb.font_size = 72
			lb.pixel_size = 0.0026
			lb.modulate = Color(0.2, 0.11, 0.05)
			lb.outline_size = 0
			lb.width = 350.0
			lb.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			lb.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			lb.position = Vector3(0, 1.02, 0.06 * lado2)
			lb.alpha_cut = Label3D.ALPHA_CUT_OPAQUE_PREPASS
			lb.double_sided = false
			lb.rotation.y = 0.0 if lado2 > 0 else PI
			raiz.add_child(lb)
	return raiz

func escrever_placa(e: Dictionary, txt: String) -> void:
	var t := txt.strip_edges().substr(0, 28)
	if t == "":
		t = "Minha ilha"
	e.dado.texto = t
	_sujo = true
	if is_instance_valid(e.no):
		for nome in ["Texto", "Texto2"]:
			var lb = e.no.get_node_or_null(nome)
			if lb:
				lb.text = t

# cama: de noite dorme até de manhã (vida cheia); de dia só lembra que é ali que ela renasce
func _deitar(e: Dictionary) -> void:
	if not jogo.e_noite():
		E.aviso("Só dá sono de noite. Se cair em batalha, você acorda aqui.", Color(0.8, 0.85, 1.0))
		jogo.som("clique")
		return
	for m in jogo.monstros:
		if is_instance_valid(m) and m.vivo() and m.position.distance_to(jogo.heroi.position) < 12.0:
			E.aviso("Não dá para dormir com monstro por perto", Color(1, 0.6, 0.5))
			jogo.som("erro")
			return
	jogo.com_cortina("Bom dia!", _acordar.bind(e))

func _acordar(e: Dictionary) -> void:
	var k := fmod(float(E.s.tempo) / jogo.CICLO_DIA + 0.15, 1.0)
	E.s.tempo = float(E.s.tempo) + fposmod(0.03 - k, 1.0) * jogo.CICLO_DIA
	E.s.hp = E.stats().hp
	jogo.mapa.hora(fmod(float(E.s.tempo) / jogo.CICLO_DIA + 0.15, 1.0))
	jogo.heroi.position = e.pos + Basis(Vector3.UP, e.giro) * Vector3(0, 0, 1.3)
	jogo.heroi.position.y = jogo.mapa.chao(jogo.heroi.position)
	_contar("noites")
	if em_casa(e.pos):
		# dormiu em casa de verdade (paredes e telhado): acorda descansada
		E.s.buff_xp = float(E.s.get("buff_xp", 0.0)) + 600.0
		_contar("casas")
		E.aviso("Dormiu em casa: +50% de experiência por 10 minutos", Color(1, 0.9, 0.5))
	else:
		E.aviso("Dica: com paredes e telhado em volta da cama, ela acorda descansada (+50% de experiência)", Color(0.8, 0.9, 1.0))
	salvar()

func moinho_perto(p: Vector3) -> bool:
	for o in estacoes_postas:
		if o.tipo == "moinho" and Vector2(o.pos.x - p.x, o.pos.z - p.z).length() < 14.0:
			return true
	return false

# casa de verdade em volta de um ponto: 3 paredes (porta e janela contam) e algo cobrindo por cima
func em_casa(p: Vector3) -> bool:
	var paredes := 0
	var teto := false
	for pc in pecas.pecas:
		var q: Vector3 = (pc.no as Node3D).position
		var dh := Vector2(q.x - p.x, q.z - p.z).length()
		if String(pc.tipo) in ["parede_madeira", "parede_enxaimel", "parede_pedra", "parede_vidro", "porta", "janela"] and dh < 4.5 and absf(q.y - p.y) < 2.0:
			paredes += 1
		elif String(pc.tipo) in ["telhado", "piso", "fundacao", "viga"] and dh < 3.6 and q.y > p.y + 1.6 and q.y < p.y + 6.0:
			teto = true
	return paredes >= 3 and teto

# dentro da caverna: o dia some aos poucos e acende a lanterna dela (luz quente em volta, alcança uns 7 m)
var _lanterna: OmniLight3D
var _escuro_t := 0.0
var _escuro_alvo := 0.0
func _escuro_caverna(dt: float) -> void:
	_escuro_t -= dt
	if _escuro_t <= 0.0:
		_escuro_t = 0.25
		var l: Vector3 = mapa.local_livre(jogo.heroi.position) + Vector3(0, 1.4, 0)
		var dentro := false
		var cv = terreno.caverna.get(terreno._idx(clampi(int(round(l.x)), 0, terreno.LX), clampi(int(round(l.y)), 0, terreno.LY), clampi(int(round(l.z)), 0, terreno.LZ)))
		if cv != null and float(cv) < 0.2:
			# fundo de verdade: bem abaixo do chão de cima (na boca ainda entra a luz do dia)
			dentro = terreno.altura_em(l.x, l.z) - l.y > 2.5
		_escuro_alvo = 1.0 if dentro else 0.0
	mapa.caverna_escuro = move_toward(mapa.caverna_escuro, _escuro_alvo, dt * 0.8)
	if mapa.caverna_escuro > 0.05:
		if _lanterna == null or not is_instance_valid(_lanterna):
			_lanterna = OmniLight3D.new()
			_lanterna.light_color = Color(1.0, 0.78, 0.5)
			_lanterna.omni_range = 7.5
			_lanterna.shadow_enabled = false
			jogo.heroi.add_child(_lanterna)
			_lanterna.position = Vector3(0.3, 1.9, 0.2)
		_lanterna.visible = true
		_lanterna.light_energy = 1.1 * mapa.caverna_escuro
	elif _lanterna and is_instance_valid(_lanterna):
		_lanterna.visible = false

# árvore, pedra solta e flor voltam no meio do jogo depois de 10 minutos (antes só ao abrir o jogo de novo);
# não nasce em cima de quem está perto nem onde já tem bloco ou peça
func _renascer_arvores() -> void:
	var agora := Time.get_unix_time_from_system()
	for i in arvores_tiradas.keys():
		if agora - float(arvores_tiradas[i]) < ARVORE_VOLTA:
			continue
		var pa = mapa.arvore_params.get(int(i))
		if pa == null:
			arvores_tiradas.erase(i)
			continue
		var p: Vector3 = pa[1]
		if Vector2(p.x - jogo.heroi.position.x, p.z - jogo.heroi.position.z).length() < 4.0:
			continue
		var l: Vector3 = mapa.local_livre(p)
		if terreno.solido(Vector3i(int(round(l.x)), int(round(l.y + 0.6)), int(round(l.z)))) or not terreno.solido(Vector3i(int(round(l.x)), int(round(l.y - 0.4)), int(round(l.z)))):
			continue # tapado por bloco ou cavaram embaixo: espera
		arvores_tiradas.erase(i)
		mapa.renascer_livre(int(i))
		_sujo = true

# noite da ilha (como no Minecraft): longe de luz aparecem bichos da noite em volta dela; fogueira, tocha, lampião,
# forno ou a cama por perto deixam a área segura. De manhã os que sobraram vão embora.
var _noite_prox := 0.0
var noturnos: Array = []
func perto_de_luz(p: Vector3, raio := 11.0) -> bool:
	for e in estacoes_postas:
		if e.tipo in ["fogueira", "lampiao", "castical", "forno", "cama"] and e.pos.distance_to(p) < raio:
			return true
	for pc in pecas.pecas:
		if pc.tipo == "tocha" and (pc.no as Node3D).position.distance_to(p) < raio:
			return true
	return false

func _noite_tick() -> void:
	noturnos = noturnos.filter(func(m): return is_instance_valid(m) and m.vivo())
	if mapa.noite < 0.25:
		for m in noturnos:
			if m.position.distance_to(jogo.heroi.position) > 12.0:
				jogo.monstros.erase(m)
				m.queue_free()
		noturnos = noturnos.filter(func(m): return is_instance_valid(m) and not m.is_queued_for_deletion())
		return
	if mapa.noite < 0.7 or E.relogio < _noite_prox or jogo.heroi.morto or mapa.caverna_escuro > 0.5:
		return
	_noite_prox = E.relogio + randf_range(18.0, 30.0)
	var h: Vector3 = jogo.heroi.position
	if noturnos.size() >= 4 or perto_de_luz(h):
		return
	for k in 1 + randi() % 2:
		var a := randf() * TAU
		var p := h + Vector3(cos(a), 0, sin(a)) * randf_range(14.0, 20.0)
		p.y = mapa.chao(p)
		if mapa.na_agua(p) or perto_de_luz(p):
			continue
		var mod: String = DL.MONSTROS[randi() % DL.MONSTROS.size()]
		var m = jogo._criar_monstro(mod, int(E.s.nivel), p, false, false)
		m.set_meta("noturno", true)
		m.casa = h # vêm vindo para onde ela está
		jogo._marcar_espectro(m)
		jogo._surgir(m)
		noturnos.append(m)
	if not noturnos.is_empty() and int(contas.get("noites_avisou", 0)) == 0:
		contas["noites_avisou"] = 1
		E.aviso("De noite, longe de luz, aparecem bichos. Fogueira, tocha ou lampião deixam a área segura.", Color(0.7, 0.8, 1.0))

# subiu de nível (monstro, meta, colheita...): avisa o que abriu para construir
var _nivel_visto := -1
func _ver_nivel() -> void:
	var nv := int(E.s.nivel)
	if _nivel_visto < 0:
		_nivel_visto = nv
		return
	if nv <= _nivel_visto:
		_nivel_visto = nv
		return
	var novos := []
	for t in pecas.TIPOS.keys() + DL.ESTACOES.keys():
		var n := DL.nivel_de(t)
		if n > _nivel_visto and n <= nv:
			novos.append(nome_peca(t))
	_nivel_visto = nv
	if novos.is_empty():
		return
	E.aviso("Abriu para construir: " + ", ".join(novos), Color(1.0, 0.85, 0.4))
	jogo.hud.faixa("NOVO PARA CONSTRUIR", ", ".join(novos), Color(1.0, 0.85, 0.4))
	jogo.som("moedas", 1.3)

# primeira vez dentro de uma caverna: festa e dica do minério
func _ver_caverna() -> void:
	if int(contas.get("cavernas", 0)) > 0 or jogo.heroi == null:
		return
	var l: Vector3 = mapa.local_livre(jogo.heroi.position) + Vector3(0, 1.0, 0)
	var cv = terreno.caverna.get(terreno._idx(int(round(l.x)), int(round(l.y)), int(round(l.z))))
	if cv == null or float(cv) > -0.5:
		return
	jogo.hud.faixa("CAVERNA!", "As pintas coloridas na pedra são minério: quebre com a picareta", Color(0.75, 0.85, 1.0))
	jogo.som("bau", 0.8)
	_contar("cavernas")

func perto_fogueira() -> bool:
	if jogo == null or jogo.heroi == null:
		return false
	for e in estacoes_postas:
		if e.tipo == "fogueira" and e.pos.distance_to(jogo.heroi.position) < 3.5:
			return true
	return false

# plantas do canteiro (6 pés, crescem com o tempo)
func _brotar(e: Dictionary) -> void:
	for pl in e.plantas:
		if is_instance_valid(pl):
			pl.queue_free()
	e.plantas = []
	if e.tipo == "trigal":
		var madura: bool = _canteiro_k(e) >= 1.0
		var cul: Dictionary = CULTURAS.get(e.dado.erva, CULTURAS.trigo)
		var mod: String = "res://modelos/natureza/%s.glb" % String(cul.mod_b if madura else cul.mod_a)
		var nq: int = int(cul.get("pes", 6))
		for k in nq:
			var p2: Vector3 = e.pos + Basis(Vector3.UP, e.giro) * (Vector3(-0.6 + (k % 3) * 0.6, 0.2, -0.25 + (k / 3) * 0.5) if nq == 6 else Vector3(-0.45 + k * 0.9, 0.2, 0))
			var no: Node3D = mapa.por(mod, p2, e.giro + k * 0.4, 0.4)
			if e.dado.erva == "trigo" or e.dado.erva == "":
				_pintar_trigo(no, madura)
			else:
				_pintar_cultura(no, madura, cul)
			e.plantas.append(no)
		return
	for k in 6:
		var p: Vector3 = e.pos + Basis(Vector3.UP, e.giro) * Vector3(-0.55 + (k % 3) * 0.55, 0.26, -0.27 + (k / 3) * 0.54)
		var pl: Node3D = mapa.por("res://modelos/natureza/Plant_1.gltf" if e.dado.erva == "erva_vida" else "res://modelos/natureza/Fern_1.gltf", p, randf() * TAU, 0.05)
		e.plantas.append(pl)

func _crescer() -> void:
	var agora := Time.get_unix_time_from_system()
	for e in estacoes_postas.duplicate():
		if e.tipo == "muda":
			var k := clampf((agora - float(e.dado.t0)) / DL.MUDA_TEMPO, 0.0, 1.0)
			if k >= 1.0:
				_tirar_estacao(e)
				var qual: String = ["CommonTree_1", "CommonTree_3", "CommonTree_5", "Pine_1"][randi() % 4]
				var esc := randf_range(0.85, 1.15)
				var a := _arvore_plantada(e.pos, e.giro, esc, qual)
				if not a.is_empty() and jogo.heroi and e.pos.distance_to(jogo.heroi.position) < 30.0:
					var no: Node3D = a.no
					no.scale = Vector3.ONE * 0.2
					no.create_tween().tween_property(no, "scale", Vector3.ONE * esc, 0.9).set_trans(Tween.TRANS_ELASTIC).set_ease(Tween.EASE_OUT)
					jogo._particulas(e.pos + Vector3(0, 1.5, 0), Color(0.5, 0.85, 0.4), 18, 3.0, 0.8, 0.14)
					jogo.som("pegar", 0.8)
				_sujo = true
			elif is_instance_valid(e.no):
				e.no.scale = Vector3.ONE * lerpf(0.16, 0.45, k)
		elif e.tipo == "canteiro" and e.dado.erva != "":
			var k := _canteiro_k(e)
			for pl in e.plantas:
				if is_instance_valid(pl):
					pl.scale = Vector3.ONE * lerpf(0.05, 0.32, k)
		elif e.tipo == "trigal" and e.dado.erva != "":
			# trigo: verde crescendo, depois dourado (Kenney Nature Kit, CC0)
			var k2 := _canteiro_k(e)
			var maduro: bool = k2 >= 1.0
			if bool(e.get("maduro", false)) != maduro or e.plantas.is_empty():
				e["maduro"] = maduro
				_brotar(e)
			for pl in e.plantas:
				if is_instance_valid(pl):
					pl.scale = Vector3.ONE * (0.85 if maduro else lerpf(0.3, 0.75, k2)) * float(CULTURAS.get(e.dado.erva, CULTURAS.trigo).get("esc", 1.0))

func _canteiro_k(e: Dictionary) -> float:
	return clampf((Time.get_unix_time_from_system() - float(e.dado.t0)) / DL.CANTEIRO_TEMPO, 0.0, 1.0)

func _arvore_plantada(pos: Vector3, giro: float, esc: float, qual: String) -> Dictionary:
	var a: Dictionary = mapa.arvore_livre(qual, pos, giro, esc, _prox_planta)
	_prox_planta += 1
	if a.is_empty():
		return a
	var pl := [pos.x, pos.y, pos.z, giro, esc, qual]
	a["plantada"] = pl
	plantadas.append(pl)
	return a

func _canteiro_perto():
	var h: Vector3 = jogo.heroi.position
	for e in estacoes_postas:
		if e.tipo in ["canteiro", "trigal"] and Vector2(e.pos.x - h.x, e.pos.z - h.z).length() < 2.2:
			return e
	return null

func _usar_canteiro(e: Dictionary) -> void:
	if e.tipo == "trigal":
		_usar_trigal(e)
		return
	if e.dado.erva == "":
		if int(inv.get("semente", 0)) <= 0:
			E.aviso("Precisa de semente: colha arbustos (às vezes sai uma)", Color(1, 0.8, 0.6))
			jogo.som("erro")
			return
		inv["semente"] = int(inv.semente) - 1
		e.dado.erva = "erva_vida" if randf() < 0.6 else "erva_mana"
		e.dado.t0 = Time.get_unix_time_from_system()
		e.dado["regado"] = false
		_brotar(e)
		_crescer()
		_golpe_anim()
		jogo.som("pegar", 0.9)
		jogo._particulas(e.pos + Vector3(0, 0.4, 0), Color(0.55, 0.4, 0.25), 14, 2.0, 0.5, 0.1)
		if moinho_perto(e.pos):
			e.dado.t0 = float(e.dado.t0) - DL.CANTEIRO_TEMPO * 0.5
			_crescer()
			E.aviso("Plantou %s: com o moinho perto, fica pronta em %d minutos" % [D.ITENS[e.dado.erva].nome, int(ceil(DL.CANTEIRO_TEMPO * 0.5 / 60.0))], Color(0.7, 1.0, 0.6))
		else:
			E.aviso("Plantou %s: fica pronta em %d minutos" % [D.ITENS[e.dado.erva].nome, int(DL.CANTEIRO_TEMPO / 60.0)], Color(0.7, 1.0, 0.6))
	elif _canteiro_k(e) < 1.0:
		if e.dado.get("regado", false):
			return
		# regar adianta um bom pedaço (uma vez por plantio)
		e.dado.regado = true
		e.dado.t0 = float(e.dado.t0) - DL.CANTEIRO_TEMPO * 0.35
		jogo._particulas(e.pos + Vector3(0, 0.9, 0), Color(0.6, 0.8, 1.0), 26, 2.5, 0.7, 0.08, -6.0, 40.0)
		jogo.som("pesca_splash", 1.4)
		_crescer()
		E.aviso("Regou o canteiro: cresce mais rápido", Color(0.6, 0.85, 1.0))
	else:
		var erva: String = e.dado.erva
		_mochila(erva, DL.CANTEIRO_DA, e.pos + Vector3(0, 1.0, 0))
		var volta := 1 if randf() < 0.75 else 2
		_dar({"semente": volta}, e.pos + Vector3(0, 0.6, 0))
		E.ganhar_xp(D.xp_monstro(int(E.s.nivel)) * 2)
		jogo._particulas(e.pos + Vector3(0, 0.5, 0), (D.ITENS[erva].cor as Color), 22, 3.0, 0.7, 0.12)
		jogo.som("bau", 1.1)
		e.dado.erva = ""
		e.dado.t0 = 0.0
		for pl in e.plantas:
			if is_instance_valid(pl):
				pl.queue_free()
		e.plantas = []
		_contar("colheitas")
	_sujo = true

# bancada: picareta, pá e machado melhores (barras da forja + madeira)
func abrir_bancada() -> void:
	abrir_craft(3)

func _abrir_bancada_antiga() -> void:
	fechar_janela()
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
	p.size = Vector2(minf(980, v.x - 40), minf(520, v.y - 30))
	p.position = (v - p.size) * 0.5
	fundo.add_child(p)
	var tema := Theme.new()
	tema.default_font = fonte
	p.theme = tema
	var tt := _rotulo("Bancada: ferramentas melhores cavam e cortam mais rápido", 24, TOM)
	tt.position = Vector2(20, 12)
	p.add_child(tt)
	var sub := _rotulo("Barras saem da Forja (Fundir: 3 minérios viram 1 barra). Você tem: %d barras de cobre, %d de ferro, %d madeira." % [E.qtd("barra_cobre"), E.qtd("barra_ferro"), int(inv.madeira)], 16, Color(0.85, 0.95, 0.75))
	sub.position = Vector2(22, 48)
	p.add_child(sub)
	var fechar := _botao("Fechar", Vector2(118, 46))
	fechar.position = Vector2(p.size.x - 136, 12)
	fechar.pressed.connect(fechar_janela)
	p.add_child(fechar)
	var x := 20.0
	var larg := (p.size.x - 40.0 - 2 * 12.0) / 3.0
	for f in ["picareta", "pa", "machado"]:
		var nv := int(ferr_nivel[f])
		var card := Panel.new()
		card.add_theme_stylebox_override("panel", _caixa(Color(0.13, 0.095, 0.065, 0.9), TOM))
		card.position = Vector2(x, 86)
		card.size = Vector2(larg, p.size.y - 106)
		p.add_child(card)
		var ic := TextureRect.new()
		ic.texture = tex(f)
		ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ic.position = Vector2((larg - 120) * 0.5, 10)
		ic.size = Vector2(120, 120)
		card.add_child(ic)
		var nome: String = {"picareta": "Picareta", "pa": "Pá", "machado": "Machado"}[f] + " " + String(DL.FERR_NIVEIS[nv][0])
		var nl := _rotulo(nome, 21, Color(1, 0.94, 0.82))
		nl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		nl.position = Vector2(0, 140)
		nl.size = Vector2(larg, 30)
		card.add_child(nl)
		if nv + 1 < DL.FERR_NIVEIS.size():
			var prox: Array = DL.FERR_NIVEIS[nv + 1]
			var pede_b := 2
			var tem_b: bool = E.qtd(String(prox[1])) >= pede_b and int(inv.madeira) >= int(prox[2])
			var cl := _rotulo("Fazer %s:\n%d %s e %d madeira\n%d%% mais rápida" % [String(prox[0]), pede_b, String(D.ITENS[prox[1]].nome), int(prox[2]), int(round((1.0 - float(prox[3]) / float(DL.FERR_NIVEIS[nv][3])) * 100))], 16, Color(0.75, 1.0, 0.6) if tem_b else Color(1, 0.6, 0.5))
			cl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			cl.position = Vector2(0, 176)
			cl.size = Vector2(larg, 80)
			card.add_child(cl)
			var b := _botao("Fazer", Vector2(larg - 40, 50))
			b.position = Vector2(20, card.size.y - 66)
			b.disabled = not tem_b
			b.pressed.connect(_melhorar.bind(f))
			card.add_child(b)
		else:
			var cl2 := _rotulo("A melhor que existe", 17, Color(1, 0.85, 0.45))
			cl2.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			cl2.position = Vector2(0, 180)
			cl2.size = Vector2(larg, 30)
			card.add_child(cl2)
		x += larg + 12.0

func _melhorar(f: String) -> void:
	var nv := int(ferr_nivel[f])
	if nv + 1 >= DL.FERR_NIVEIS.size():
		return
	var prox: Array = DL.FERR_NIVEIS[nv + 1]
	if not E.gastar({String(prox[1]): 2}):
		return
	inv.madeira = int(inv.madeira) - int(prox[2])
	ferr_nivel[f] = nv + 1
	_sujo = true
	jogo.som("forja")
	jogo.som("nivel", 1.3)
	E.aviso("Agora a %s é %s" % [{"picareta": "picareta", "pa": "pá", "machado": "machado"}[f], String(prox[0])], Color(1, 0.85, 0.45))
	_contar("ferramentas")
	abrir_bancada()

func _arvores_soltas(p: Vector3i) -> void:
	var w: Vector3 = Vector3(p) + mapa.LIVRE_O
	for a in mapa.arvores_livres.duplicate():
		var q: Vector3 = (a.no as Node3D).position
		if absf(q.x - w.x) < 0.9 and absf(q.z - w.z) < 0.9 and absf(q.y - w.y) < 1.2:
			_colheu(a)

# ---------------------------------------------------------------- mira

func ponto_mira() -> Vector2:
	if not _toque.is_empty() and E.relogio < float(_toque.ate) and jogo.mover.length() < 0.2:
		return _toque.p
	_toque = {}
	var v: Vector2 = tela.get_viewport_rect().size
	return Vector2(v.x * 0.5, v.y * 0.42)

# toque rápido no chão (como no Minecraft do celular): mira ali e faz uma vez (põe o bloco ou a peça, ou dá uma
# pancada); segurar Atacar logo depois continua no mesmo lugar. Andar ou esperar 3 s volta a mira para o meio.
var _toque := {}
func tocou(p: Vector2) -> void:
	if terra and (terra.modo == "" or janela != null or jogo.ui.aberto()):
		return # Explorar: tocar no chão não mexe em nada
	if terra and terra.modo == "escavacao":
		terra.tocou(p)
		return
	var it := item_do_slot(slot)
	if it == "espada" or janela != null or jogo.ui.aberto() or jogo.heroi.morto:
		return
	if terra and terra.modo == "construcao" and tipo_area() != "":
		# Construção (André 2026-12-17, igual à Escavação): o toque marca o lugar; ela constrói depois do Salvar
		terra.arrasto(p, 0)
		terra.arrasto(p, 2)
		return
	var m := ler_mira(p)
	if m.is_empty():
		return
	_toque = {"p": p, "ate": E.relogio + 3.0}
	mira = m
	_usou_em = -9.0
	usar_mao()

# Mira firme: o chão liso tem a normal mudando a cada passo e a mira pulava de um bloco para o vizinho (de cima, do
# lado). Enquanto o ponto mirado ainda está perto do bloco de antes (15 cm além da borda dele), fica o mesmo bloco e o
# mesmo lugar do bloco novo: só troca quando a mira sai de verdade.
var _mira_ant := {}
func _mira_firme(m: Dictionary) -> Dictionary:
	if m.has("bloco") and _mira_ant.has("bloco") and m.get("peca") == null and int(m.get("arvore", -1)) < 0:
		var lp: Vector3 = mapa.local_livre(m.pos)
		var b0: Vector3i = _mira_ant.bloco
		var d: Vector3 = (lp - Vector3(b0)).abs()
		if maxf(d.x, maxf(d.y, d.z)) < 0.65 and terreno.solido(b0):
			m.bloco = b0
			if _mira_ant.has("lugar") and not terreno.solido(_mira_ant.lugar):
				m.lugar = _mira_ant.lugar
	_mira_ant = m
	return m

# o que vai acontecer se tocar em Atacar agora, escrito embaixo da mira
func acao_mira() -> String:
	if mira.is_empty():
		return ""
	var it := item_do_slot(slot)
	if mira.get("estacao") != null:
		return "Desmontar " + nome_peca(mira.estacao.tipo).to_lower() if it in ["picareta", "machado", "pa"] else ""
	if mira.get("peca") != null and it in ["picareta", "machado", "pa"]:
		return "Desmontar " + nome_peca(mira.peca.tipo).to_lower()
	if int(mira.get("arvore", -1)) >= 0:
		var a = _arvore(int(mira.arvore))
		if a == null:
			return ""
		if a.get("tipo", "") == "rocha":
			return "Quebrar a pedra" if it == "picareta" else "Pedra: use a picareta"
		return "Colher o arbusto" if a.arbusto else "Cortar a árvore"
	match it:
		"bloco_terra", "bloco_pedra", "bloco_areia":
			if not mira.has("lugar"):
				return ""
			return ("Pôr %s no quadrado verde" % DL.nome_item(it.substr(6)).to_lower()) if int(inv.get(it.substr(6), 0)) > 0 else "Sem %s" % DL.nome_item(it.substr(6)).to_lower()
		"pa", "picareta", "machado":
			if it == "pa" and DL.MODOS_PA[modo_pa][0] != "cavar":
				return DL.MODOS_PA[modo_pa][1]
			if not mira.has("bloco"):
				return ""
			var b: Vector3i = mira.bloco
			var info: Array = DL.CHAO.get(terreno.material_em(b.x, b.y, b.z), DL.CHAO[0])
			var vz := float(DL.FERRAMENTA_VEZES.get(it, DL.FERRAMENTA_VEZES.mao).get(info[0], 1.0))
			if vz < 0.0:
				return "Pedra: use a picareta"
			if b.y <= 1:
				return "Fundo da ilha: não cava"
			return "Tirar o bloco marcado (%s)" % DL.nome_item(info[0]).to_lower()
	return ""

func ler_mira(p: Vector2, longe := false) -> Dictionary:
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
	if pos.distance_to(jogo.heroi.position + Vector3(0, 0.9, 0)) > (ALCANCE_OBRA if longe else ALCANCE):
		return {} # longe: nos modos de obra a câmera voa (drone) e ela anda até o lugar
	var n: Vector3 = r.normal
	var m := {"pos": pos, "normal": n, "peca": pecas.peca_de(r.collider), "arvore": -1, "estacao": null}
	if r.collider and r.collider.has_meta("arvore"):
		m.arvore = int(r.collider.get_meta("arvore"))
	if r.collider and r.collider.has_meta("estacao_livre"):
		for e in estacoes_postas:
			if e.corpo == r.collider:
				m.estacao = e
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
	if m.has("bloco"):
		# o bloco novo vai colado na face que a mira tocou (em cima, do lado), nunca na diagonal
		var ax := n.abs()
		var oe := Vector3i.ZERO
		if ax.y >= ax.x and ax.y >= ax.z:
			oe.y = 1 if n.y > 0.0 else -1
		elif ax.x >= ax.z:
			oe.x = 1 if n.x > 0.0 else -1
		else:
			oe.z = 1 if n.z > 0.0 else -1
		if not terreno.solido(m.bloco + oe):
			l = m.bloco + oe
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
	if terra and terra.ativo():
		it = terra.ferramenta() # trabalho por área: a ferramenta certa na mão, sem mira
	var com_mira: bool = it != "espada" and janela == null and not jogo.ui.aberto() and terra != null and terra.modo == "construcao" and not terra.ativo()
	mira = _mira_firme(ler_mira(ponto_mira())) if com_mira else {}
	if E.relogio - _usou_em > 0.3:
		if not _quebra.is_empty():
			_quebra = {}
		progresso = -1.0
		_plano_y = null
	_mostrar_mira(it)
	if terra:
		terra.mostrar_plano()
		if fornalha:
			fornalha.tick(dt)
			_atualizar_fornalha()
		terra.mostrar_obra()
		terra.passo(dt)
		var qv = terra.quadrado_da_vez()
		if qv != null:
			_mostrar_cubo_sai(qv)
	_mostrar_ferramenta(it)
	terreno.foco = mapa.local_livre(jogo.heroi.position)
	_cortar_passo(dt)
	_desenterrar()
	_crescer_t += dt
	if _crescer_t > 1.0:
		_crescer_t = 0.0
		_crescer()
		_ver_caverna()
		_ver_nivel()
		_renascer_arvores()
		_noite_tick()
		_caixote_tick()
		_conchas_tick()
		_colecao_tick()
		_criacao_tick()
		if natal:
			natal.conferir_dia()
	_escuro_caverna(dt)
	if no_barco():
		_barco_passo()
	for e in estacoes_postas:
		if e.tipo == "fogueira" and is_instance_valid(e.no):
			var luz = e.no.get_node_or_null("Luz")
			if luz:
				luz.light_energy = 1.7 + 0.35 * sin(E.relogio * 9.0 + e.pos.x) + 0.2 * sin(E.relogio * 23.0)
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
	if h.montado or jogo.nadando: # nadando as duas mãos vão na água
		quer = ""
	if maos == null:
		maos = MaosFerramenta.new(jogo)
		maos.name = "MaosFerramenta"
		add_child(maos)
	var nv_q: int = int(ferr_nivel.get(quer, 0)) if quer != "" else 0
	if quer != _ferr_tipo or nv_q != maos.nivel:
		maos.mostrar(quer, nv_q)
		_ferr_tipo = quer
	var com_arma: bool = quer == "" and not (it in ["bloco_terra", "bloco_pedra", "bloco_areia", "peca"] and not h.ocupado())
	h.mostrar_arma((com_arma or h.ocupado() and E.relogio > _acao_nossa_ate) and not jogo.nadando)

func _guardar_ferramenta() -> void:
	if maos != null:
		maos.mostrar("")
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

# o bloco que vai sair: um cubo laranja clarinho que aparece mesmo dentro do chão (o chão é liso, o bloco não)
func _mostrar_cubo_sai(p: Vector3) -> void:
	if cubo_sai == null:
		cubo_sai = MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3.ONE * 1.02
		cubo_sai.mesh = bm
		var mt := StandardMaterial3D.new()
		mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mt.no_depth_test = true
		mt.albedo_color = Color(1.0, 0.45, 0.08, 0.38)
		mt.render_priority = 1
		cubo_sai.material_override = mt
		cubo_sai.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mapa.add_child(cubo_sai)
	cubo_sai.visible = true
	cubo_sai.global_position = p
	var k := clampf(progresso, 0.0, 1.0)
	(cubo_sai.material_override as StandardMaterial3D).albedo_color.a = 0.38 + 0.25 * k

func _mostrar_mira(it: String) -> void:
	if cubo_sai:
		cubo_sai.visible = false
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
				fantasma.mesh = _malha_fantasma(t)
				fantasma.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				mapa.add_child(fantasma)
				_fantasma_tipo = t
			var lugar := _lugar_peca(mira.pos)
			fantasma.visible = true
			fantasma.global_position = lugar.pos
			fantasma.rotation = Vector3(0, lugar.giro, 0)
			var ok: bool = _tem(_custo(t)) and int(E.s.nivel) >= DL.nivel_de(t) and (DL.ESTACOES.has(t) or not pecas.repetida(t, lugar.pos, lugar.giro))
			fantasma.material_override = mat_ok if ok else mat_nao
		"bloco_terra", "bloco_pedra", "bloco_areia":
			if mira.has("lugar"):
				contorno_por.visible = true
				contorno_por.global_position = Vector3(mira.lugar) + O
				# cubo transparente onde o bloco novo vai ficar, e o bloco mirado de leve: dá para ver em qual face encosta
				if _fantasma_tipo != "_bloco":
					if fantasma:
						fantasma.queue_free()
					fantasma = MeshInstance3D.new()
					var bm := BoxMesh.new()
					bm.size = Vector3.ONE * 0.98
					fantasma.mesh = bm
					fantasma.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
					mapa.add_child(fantasma)
					_fantasma_tipo = "_bloco"
				fantasma.visible = true
				fantasma.global_position = Vector3(mira.lugar) + O
				fantasma.rotation = Vector3.ZERO
				fantasma.material_override = mat_ok if int(inv.get(it.substr(6), 0)) > 0 else mat_nao
				if mira.has("bloco"):
					contorno.visible = true
					contorno.global_position = Vector3(mira.bloco) + O
		"pa":
			var modo: String = DL.MODOS_PA[modo_pa][0]
			if modo == "aplainar":
				disco.visible = true
				var py: float = (_plano_y + O.y) if _plano_y != null else round(float(mira.pos.y) - 0.5) + 0.5
				disco.global_position = Vector3(mira.pos.x, py, mira.pos.z)
			elif modo == "cavar" and mira.has("bloco") and mira.get("peca") == null and int(mira.arvore) < 0:
				contorno.visible = true
				contorno.global_position = Vector3(mira.bloco) + O
				_mostrar_cubo_sai(Vector3(mira.bloco) + O)
		_:
			if mira.has("bloco") and mira.get("peca") == null and int(mira.arvore) < 0:
				contorno.visible = true
				contorno.global_position = Vector3(mira.bloco) + O
				if it in ["picareta", "machado"]:
					_mostrar_cubo_sai(Vector3(mira.bloco) + O)
	# o contorno esquenta e treme enquanto o bloco vai quebrando
	var k := clampf(progresso, 0.0, 1.0)
	(contorno.material_override as StandardMaterial3D).albedo_color = Color(1.0, 0.95, 0.75).lerp(Color(1.0, 0.45, 0.15), k)
	contorno.scale = Vector3.ONE * (1.0 + 0.04 * k * sin(E.relogio * 40.0))

# um bloco em cima da Yukmei: ela sobe para a superfície (não fica presa dentro da terra)
var _desenterrar_t := 0.0
# escada de mão perto dela: {topo, pos} (topo da pilha de escadas) ou vazio
func escada_mao_em(p: Vector3) -> Dictionary:
	var r := {}
	for pc in pecas.pecas:
		if pc.tipo != "escada_mao":
			continue
		var q: Vector3 = (pc.no as Node3D).position
		if Vector2(q.x - p.x, q.z - p.z).length() > 0.9 or p.y < q.y - 0.6 or p.y > q.y + pecas.H + 0.1:
			continue
		if r.is_empty() or q.y + pecas.H > float(r.topo):
			r = {"topo": q.y + pecas.H, "pos": q}
	return r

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
	# na beira de um morro o bloco vizinho arredondado engana: só desenterra se ela está de fato abaixo do chão ali
	if jogo.heroi.position.y >= mapa.chao(jogo.heroi.position) - 0.3 or jogo.no_ar:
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
	var em_obra: bool = terra != null and terra.modo != ""
	for i in (0 if em_obra else rs.size()):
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
				vazio = not _tem(_custo(peca_do_slot(i))) or int(E.s.nivel) < DL.nivel_de(peca_do_slot(i))
		if tx:
			var m := 6.0
			tela.draw_texture_rect(tx, Rect2(r.position + Vector2(m, m), r.size - Vector2(m, m) * 2), false, Color(1, 1, 1, 0.45) if vazio and not ativo else Color.WHITE)
		if n != "":
			tela.draw_string_outline(fonte, r.position + Vector2(0, r.size.y - 5), n, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 5, 17, 5, Color(0, 0, 0, 0.85))
			tela.draw_string(fonte, r.position + Vector2(0, r.size.y - 5), n, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 5, 17, Color(1, 0.94, 0.82))
		tela.draw_string_outline(fonte, r.position + Vector2(5, 17), str((i + 1) % 10), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, 4, Color(0, 0, 0, 0.8))
		tela.draw_string(fonte, r.position + Vector2(5, 17), str((i + 1) % 10), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(1, 0.9, 0.7, 0.8))
	if item_do_slot(slot) == "peca" and not em_obra:
		var rg := rect_girar(s)
		tela.draw_style_box(_caixa(Color(0.13, 0.095, 0.065, 0.82), TOM), rg)
		tela.draw_string_outline(fonte, rg.position + Vector2(0, 30), "Girar", HORIZONTAL_ALIGNMENT_CENTER, rg.size.x, 19, 5, Color(0, 0, 0, 0.85))
		tela.draw_string(fonte, rg.position + Vector2(0, 30), "Girar", HORIZONTAL_ALIGNMENT_CENTER, rg.size.x, 19, Color(1, 0.94, 0.82))
	if dica != "" and not em_obra:
		var y0: float = rs[0].position.y - (68.0 if item_do_slot(slot) == "peca" else 12.0)
		var x0: float = rs[0].position.x + (112.0 if item_do_slot(slot) == "peca" else 0.0)
		tela.draw_string_outline(fonte, Vector2(x0, y0), dica, HORIZONTAL_ALIGNMENT_LEFT, -1, 17, 5, Color(0, 0, 0, 0.85))
		tela.draw_string(fonte, Vector2(x0, y0), dica, HORIZONTAL_ALIGNMENT_LEFT, -1, 17, Color(1, 0.93, 0.78))
	_painel_meta()
	if terra:
		var bm: Array = botoes_modo(s)
		if em_obra:
			tela.draw_style_box(_o_caixa("painel"), barra_obra)
			tela.draw_style_box(_o_caixa("painel"), coluna_obra)
		for b in bm:
			_desenhar_botao_obra(b)
		var tt: String = terra.texto_area if terra.texto_area != "" else terra.texto_trabalho()
		if terra.modo == "escavacao" and tt == "":
			tt = terra.texto_plano()
		if terra.modo == "escavacao" and tt == "":
			tt = "Toque numa ponta e arraste o dedo no chão para marcar a área (fica verde)"
		elif terra.modo == "construcao" and tt == "":
			tt = terra.texto_plano()
		if terra.modo == "construcao" and tt == "" and tipo_area() != "":
			tt = "Toque ou arraste no chão para marcar" + (" uma fileira" if tipo_area() == "linha" else " a área") + ", depois Salvar"
		if em_obra:
			_textos_obra(tt)
		elif tt != "": # na linha da dica, em cima da barra (no alto as faixas de aviso cobriam)
			var y_t: float = rs[0].position.y - (68.0 if item_do_slot(slot) == "peca" else 12.0) - (24.0 if dica != "" else 0.0)
			tela.draw_string_outline(fonte, Vector2(rs[0].position.x, y_t), tt, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, 5, Color(0, 0, 0, 0.85))
			tela.draw_string(fonte, Vector2(rs[0].position.x, y_t), tt, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, Color(1, 0.88, 0.5))
	# mira (só com ferramenta, bloco ou peça na mão, e só nos modos de construir ou escavar)
	if item_do_slot(slot) != "espada" and janela == null and terra != null and terra.modo == "construcao" and not terra.ativo():
		var c := ponto_mira()
		tela.draw_arc(c + Vector2(1, 1), 10.0, 0.0, TAU, 28, Color(0, 0, 0, 0.5), 3.0, true)
		tela.draw_arc(c, 10.0, 0.0, TAU, 28, Color(1, 1, 1, 0.9), 1.8, true)
		tela.draw_circle(c, 2.0, Color(1, 1, 1, 0.9))
		var txt_m := acao_mira()
		if txt_m != "":
			tela.draw_string_outline(fonte, c + Vector2(-200, 42), txt_m, HORIZONTAL_ALIGNMENT_CENTER, 400, 17, 5, Color(0, 0, 0, 0.85))
			tela.draw_string(fonte, c + Vector2(-200, 42), txt_m, HORIZONTAL_ALIGNMENT_CENTER, 400, 17, Color(1, 0.93, 0.78))
		if progresso >= 0.0:
			tela.draw_arc(c, 22.0, 0.0, TAU, 40, Color(0, 0, 0, 0.45), 7.0, true)
			tela.draw_arc(c, 22.0, -PI * 0.5, -PI * 0.5 + TAU * clampf(progresso, 0.0, 1.0), 40, Color(1, 0.85, 0.35), 5.0, true)

# ---------------------------------------------------------------- janela Construir (botão Construir do alto)

func janela_aberta() -> bool:
	return janela != null

# abas do Construir (são muitas peças: uma aba por tipo, com quadros maiores no celular)
const ABAS_CONSTRUIR := [["casa", "Casa"], ["moveis", "Móveis"], ["ponte", "Pontes e cercas"], ["estacao", "Estações"], ["enfeite", "Enfeites"]]
const ESTACOES_UTEIS := ["bau", "bancada", "forja", "alquimia", "fogueira", "forno", "cama", "canteiro", "trigal", "muda", "barco", "moinho", "cocho", "gerador_pedra"]
var _aba_construir := ""

func aba_de(t: String) -> String:
	if pecas.TIPOS.has(t):
		return String(pecas.TIPOS[t][1])
	if t in DL.MOVEIS:
		return "moveis"
	return "estacao" if t in ESTACOES_UTEIS else "enfeite"

func abrir_construir(peca_slot := -1, aba := "") -> void:
	fechar_janela()
	_escolhendo_peca = peca_slot if peca_slot >= 0 else (int(BARRA[slot].substr(4)) if item_do_slot(slot) == "peca" else 0)
	_aba_construir = aba if aba != "" else aba_de(String(pecas_barra[_escolhendo_peca]))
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
		if int(inv.get(k, 0)) > 0 or k in ["terra", "pedra", "areia", "madeira"]:
			mats.append("%s %d" % [DL.nome_item(k), int(inv.get(k, 0))])
	var linha_m := _rotulo("Você tem: " + "  ·  ".join(mats), 17, Color(0.85, 0.95, 0.75))
	linha_m.position = Vector2(22, 46)
	p.add_child(linha_m)
	var fechar := _botao("Fechar", Vector2(118, 46))
	fechar.position = Vector2(p.size.x - 136, 12)
	fechar.pressed.connect(fechar_janela)
	p.add_child(fechar)
	var bc := _botao("Craft 2x2", Vector2(150, 46))
	bc.position = Vector2(p.size.x - 296, 12)
	bc.pressed.connect(func():
		jogo.som("clique")
		abrir_craft(2))
	p.add_child(bc)
	var xa := 20.0
	for ab in ABAS_CONSTRUIR:
		var ba := _botao(String(ab[1]), Vector2(190, 46))
		ba.position = Vector2(xa, 80)
		if ab[0] == _aba_construir:
			ba.add_theme_stylebox_override("normal", _caixa(Color(0.36, 0.25, 0.1, 0.95), Color(1, 0.86, 0.5), 3))
		ba.pressed.connect(func():
			jogo.som("clique")
			abrir_construir(_escolhendo_peca, String(ab[0])))
		p.add_child(ba)
		xa += 197.0
	# em ordem de nível: o que abre primeiro vem antes (dá para ver o que vem pela frente)
	var todos: Array = (pecas.TIPOS.keys() + DL.ESTACOES.keys()).filter(func(t): return aba_de(t) == _aba_construir)
	var ordem := {}
	for k in todos.size():
		ordem[todos[k]] = k
	todos.sort_custom(func(a, b): return DL.nivel_de(a) * 100 + ordem[a] < DL.nivel_de(b) * 100 + ordem[b])
	var col := 6 if todos.size() <= 12 else (7 if todos.size() <= 21 else 8)
	var linhas := maxi(2, int(ceil(todos.size() / float(col))))
	var esp := 8.0
	var larg := (p.size.x - 40.0 - esp * (col - 1)) / col
	var alt := minf((p.size.y - 140.0 - 8.0 - esp * (linhas - 1)) / float(linhas), larg * 1.05)
	var i := 0
	for t in todos:
		var custo := _custo(t)
		var nv_t := DL.nivel_de(t)
		var travada: bool = int(E.s.nivel) < nv_t
		var b := _botao("", Vector2(larg, alt))
		b.position = Vector2(20 + (i % col) * (larg + esp), 136 + (i / col) * (alt + esp))
		if t == pecas_barra[_escolhendo_peca]:
			b.add_theme_stylebox_override("normal", _caixa(Color(0.36, 0.25, 0.1, 0.95), Color(1, 0.86, 0.5), 3))
		elif DL.ESTACOES.has(t):
			b.add_theme_stylebox_override("normal", _caixa(Color(0.1, 0.12, 0.16, 0.92), Color(0.55, 0.75, 1.0)))
		p.add_child(b)
		var ic := TextureRect.new()
		ic.texture = tex(t)
		ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var lado := minf(larg - 16, alt - 50)
		ic.position = Vector2((larg - lado) * 0.5, 6)
		ic.size = Vector2(lado, lado)
		if travada:
			ic.modulate = Color(0.35, 0.33, 0.3)
		b.add_child(ic)
		var nm := _rotulo(nome_peca(t), 16, Color(1, 0.94, 0.82) if not travada else Color(0.6, 0.57, 0.52))
		nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		nm.clip_text = true
		nm.position = Vector2(2, alt - 44)
		nm.size = Vector2(larg - 4, 22)
		b.add_child(nm)
		var txt_custo: String = DL.texto_custo(custo)
		if t in DL.DO_CRAFT:
			var tem_k: int = int(inv.get(t, 0))
			txt_custo = ("Feitas: %d" % tem_k) if tem_k > 0 else ("Faça no Craft 2x2" if t == "bancada" else "Faça na Bancada")
		var c := _rotulo("Abre no nível %d" % nv_t if travada else txt_custo, 14, Color(1, 0.75, 0.4) if travada else (Color(0.75, 1.0, 0.6) if _tem(custo) else Color(1, 0.55, 0.45)))
		c.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		c.clip_text = true
		c.position = Vector2(2, alt - 23)
		c.size = Vector2(larg - 4, 20)
		b.add_child(c)
		if travada:
			var cad := _rotulo("Nv %d" % nv_t, 18, Color(1, 0.8, 0.45))
			cad.position = Vector2(8, 4)
			b.add_child(cad)
		b.pressed.connect(_escolheu_peca.bind(t))
		i += 1

func _escolheu_peca(t: String) -> void:
	if int(E.s.nivel) < DL.nivel_de(t):
		E.aviso("%s abre no nível %d" % [nome_peca(t), DL.nivel_de(t)], Color(1, 0.8, 0.6))
		jogo.som("erro")
		return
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
	var dica_m: String = String(METAS[meta][4]) if meta < METAS.size() else ""
	var duas := fonte.get_string_size(dica_m, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x > 312.0
	var r := Rect2(10, 146, 330, 82 if duas else 66)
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
	# a dica quebra em duas linhas quando não cabe (antes cortava no meio)
	tela.draw_multiline_string_outline(fonte, p + Vector2(10, 59), String(m[4]), HORIZONTAL_ALIGNMENT_LEFT, 312, 13, 2, 5, Color(0, 0, 0, 0.85))
	tela.draw_multiline_string(fonte, p + Vector2(10, 59), String(m[4]), HORIZONTAL_ALIGNMENT_LEFT, 312, 13, 2, Color(0.8, 0.9, 0.75))
	var bar := Rect2(p.x + 200, p.y + 11, 118, 9)
	tela.draw_rect(bar, Color(0, 0, 0, 0.5))
	tela.draw_rect(Rect2(bar.position, Vector2(bar.size.x * float(feito) / float(m[3]), bar.size.y)), Color(1, 0.8, 0.3))

func _texto(t: String, p: Vector2, tam: int, cor: Color) -> void:
	tela.draw_string_outline(fonte, p, t, HORIZONTAL_ALIGNMENT_LEFT, 316, tam, 5, Color(0, 0, 0, 0.85))
	tela.draw_string(fonte, p, t, HORIZONTAL_ALIGNMENT_LEFT, 316, tam, cor)

# ---------------------------------------------------------------- janela da fornalha (igual à do Minecraft)
# Em cima o que entra, embaixo o combustível, a seta enchendo e o resultado do lado. Do lado direito o que você tem para
# fundir e para queimar: tocar põe tudo (até 64). Tocar num espaço da fornalha tira de volta (o resultado vai para a
# mochila e dá um pouco de experiência).
var _forno_ui := {}
func abrir_fornalha(e: Dictionary) -> void:
	fechar_janela()
	jogo.mover = Vector2.ZERO
	var F = fornalha
	var d: Dictionary = F.dado(e)
	var v: Vector2 = tela.get_viewport_rect().size
	var fundo := ColorRect.new()
	fundo.color = Color(0, 0, 0, 0.45)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.mouse_filter = Control.MOUSE_FILTER_STOP
	camada.add_child(fundo)
	janela = fundo
	var p := Panel.new()
	p.add_theme_stylebox_override("panel", _caixa(Color(0.16, 0.115, 0.075, 0.97), TOM, 3))
	p.size = Vector2(minf(1000, v.x - 40), minf(540, v.y - 30))
	p.position = (v - p.size) * 0.5
	fundo.add_child(p)
	var tema := Theme.new()
	tema.default_font = fonte
	p.theme = tema
	var tt := _rotulo("Fornalha", 26, TOM)
	tt.position = Vector2(20, 12)
	p.add_child(tt)
	var sub := _rotulo("Um item a cada 10 s. Funciona sozinha, até com o jogo fechado.", 16, Color(0.85, 0.95, 0.75))
	sub.position = Vector2(22, 50)
	p.add_child(sub)
	var fechar := _botao("Fechar", Vector2(118, 46))
	fechar.position = Vector2(p.size.x - 136, 12)
	fechar.pressed.connect(fechar_janela)
	p.add_child(fechar)
	# fornalha: entrada, fogo, combustível, seta, resultado
	var caixa_f := Panel.new()
	caixa_f.add_theme_stylebox_override("panel", _caixa(Color(0.12, 0.09, 0.06, 0.95), Color(0.55, 0.45, 0.32)))
	caixa_f.position = Vector2(20, 90)
	caixa_f.size = Vector2(470, p.size.y - 110)
	p.add_child(caixa_f)
	var ent := _espaco_forno(String(d.ent), int(d.nent), 96, "Para fundir")
	ent.position = Vector2(60, 34)
	ent.pressed.connect(func():
		F.devolver(e, "ent")
		abrir_fornalha(e))
	caixa_f.add_child(ent)
	var fogo := ProgressBar.new()
	fogo.fill_mode = ProgressBar.FILL_BOTTOM_TO_TOP
	fogo.show_percentage = false
	fogo.min_value = 0.0
	fogo.max_value = 1.0
	fogo.position = Vector2(88, 152)
	fogo.size = Vector2(40, 54)
	var sb_f := StyleBoxFlat.new()
	sb_f.bg_color = Color(1.0, 0.5, 0.12)
	sb_f.set_corner_radius_all(6)
	fogo.add_theme_stylebox_override("fill", sb_f)
	fogo.add_theme_stylebox_override("background", _caixa(Color(0.08, 0.06, 0.05), Color(0.35, 0.28, 0.2)))
	caixa_f.add_child(fogo)
	var comb := _espaco_forno(String(d.comb), int(d.ncomb), 96, "Combustível")
	comb.position = Vector2(60, 230)
	comb.pressed.connect(func():
		F.devolver(e, "comb")
		abrir_fornalha(e))
	caixa_f.add_child(comb)
	var seta := ProgressBar.new()
	seta.show_percentage = false
	seta.min_value = 0.0
	seta.max_value = 1.0
	seta.position = Vector2(184, 150)
	seta.size = Vector2(110, 30)
	var sb_s := StyleBoxFlat.new()
	sb_s.bg_color = Color(0.95, 0.92, 0.85)
	sb_s.set_corner_radius_all(6)
	seta.add_theme_stylebox_override("fill", sb_s)
	seta.add_theme_stylebox_override("background", _caixa(Color(0.08, 0.06, 0.05), Color(0.35, 0.28, 0.2)))
	caixa_f.add_child(seta)
	var ponta := _rotulo("➜", 34, Color(0.95, 0.92, 0.85))
	ponta.position = Vector2(296, 140)
	caixa_f.add_child(ponta)
	var sai := _espaco_forno(String(d.sai), int(d.nsai), 116, "Pronto: toque para pegar")
	sai.position = Vector2(336, 112)
	sai.pressed.connect(func():
		F.devolver(e, "sai")
		abrir_fornalha(e))
	caixa_f.add_child(sai)
	# o que você tem: para fundir e para queimar
	var x0 := 510.0
	var lt := _rotulo("Para fundir (toque para pôr tudo)", 18, Color(1, 0.94, 0.82))
	lt.position = Vector2(x0, 92)
	p.add_child(lt)
	var y := 124.0
	var k := 0
	for id in F.RECEITAS:
		var n: int = F.qtd(id)
		if n <= 0:
			continue
		var b := _espaco_forno(id, n, 76, "")
		b.position = Vector2(x0 + (k % 5) * 92, y + int(k / 5) * 84)
		b.tooltip_text = "%s vira %s" % [F.nome(id), F.nome(F.RECEITAS[id])]
		b.pressed.connect(func():
			F.por_para_fundir(e, id)
			abrir_fornalha(e))
		p.add_child(b)
		k += 1
	if k == 0:
		var nada := _rotulo("Nada para fundir: minério (picareta na pedra), madeira ou peixe", 15, Color(0.8, 0.7, 0.6))
		nada.position = Vector2(x0, y + 10)
		p.add_child(nada)
		k = 1
	y += (int((k - 1) / 5) + 1) * 84 + 20
	var lc := _rotulo("Combustível (toque para pôr tudo)", 18, Color(1, 0.94, 0.82))
	lc.position = Vector2(x0, y)
	p.add_child(lc)
	y += 32
	var k2 := 0
	for id in F.COMBUSTIVEL:
		var n: int = F.qtd(id)
		if n <= 0:
			continue
		var b := _espaco_forno(id, n, 76, "")
		b.position = Vector2(x0 + k2 * 92, y)
		b.tooltip_text = "%s: fogo para %.1f itens" % [F.nome(id), float(F.COMBUSTIVEL[id]) / F.TEMPO]
		b.pressed.connect(func():
			F.por_no_fogo(e, id)
			abrir_fornalha(e))
		p.add_child(b)
		k2 += 1
	if k2 == 0:
		var nada2 := _rotulo("Sem combustível: carvão, madeira ou palha", 15, Color(0.8, 0.7, 0.6))
		nada2.position = Vector2(x0, y + 10)
		p.add_child(nada2)
	_forno_ui = {"e": e, "fogo": fogo, "seta": seta, "ent": ent, "comb": comb, "sai": sai, "n": [int(d.nent), int(d.ncomb), int(d.nsai)]}
	_atualizar_fornalha()

func abrir_fornalha_em(pos: Vector3) -> void:
	for e in estacoes_postas:
		if e.tipo == "forno" and e.pos.distance_to(pos) < 0.5:
			abrir_fornalha(e)
			return

# espaço com o ícone e a quantidade (vazio = só a moldura e o nome embaixo)
func _espaco_forno(id: String, n: int, lado: float, nome_embaixo: String) -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.size = Vector2(lado, lado)
	b.add_theme_stylebox_override("normal", _caixa(Color(0.2, 0.16, 0.12, 0.95), Color(0.6, 0.5, 0.36)))
	b.add_theme_stylebox_override("hover", _caixa(Color(0.26, 0.2, 0.14, 0.95), TOM))
	b.add_theme_stylebox_override("pressed", _caixa(Color(0.36, 0.25, 0.1, 0.95), Color(1, 0.86, 0.5), 3))
	if id != "" and n > 0:
		var t: Texture2D = tex(id)
		if t == null:
			var ic: Array = E.icone_item({"id": id, "q": 1})
			t = ic[0]
		if t != null:
			var tr := TextureRect.new()
			tr.texture = t
			tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			tr.position = Vector2(lado * 0.12, lado * 0.08)
			tr.size = Vector2(lado * 0.76, lado * 0.76)
			tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
			b.add_child(tr)
		var q := _rotulo(str(n), int(lado * 0.24), Color(1, 1, 1))
		q.name = "Qtd"
		q.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		q.position = Vector2(0, lado - lado * 0.36)
		q.size = Vector2(lado - 6, lado * 0.3)
		b.add_child(q)
	if nome_embaixo != "":
		var nl := _rotulo(nome_embaixo, 14, Color(0.85, 0.78, 0.65))
		nl.position = Vector2(-20, lado + 2)
		nl.size = Vector2(lado + 40, 20)
		nl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		b.add_child(nl)
	return b

# a cada quadro com a janela aberta: o fogo e a seta andando; se um número mudou, monta de novo
func _atualizar_fornalha() -> void:
	if _forno_ui.is_empty():
		return
	if janela == null or not is_instance_valid(_forno_ui.fogo):
		_forno_ui = {}
		return
	var e: Dictionary = _forno_ui.e
	var d: Dictionary = fornalha.dado(e)
	(_forno_ui.fogo as ProgressBar).value = float(d.queima) / maxf(1.0, float(d.queima_total)) if float(d.queima) > 0.0 else 0.0
	(_forno_ui.seta as ProgressBar).value = float(d.prog) / fornalha.TEMPO
	if [int(d.nent), int(d.ncomb), int(d.nsai)] != _forno_ui.n:
		abrir_fornalha(e)

# ---------------------------------------------------------------- craft (grade do Minecraft)
# Bancada = grade 3x3; Craft 2x2 (botão no Construir) = a grade da mochila. À esquerda o livro de receitas (verde = dá
# para fazer); tocar numa receita põe o desenho na grade com os itens; Fazer tira os itens e dá o resultado.
var _craft_sel := ""
func abrir_craft(lado := 3) -> void:
	fechar_janela()
	jogo.mover = Vector2.ZERO
	var lista: Array = Craft.receitas().filter(func(r): return Craft.cabe(r, lado))
	if _craft_sel == "" or not lista.any(func(r): return _chave_receita(r) == _craft_sel):
		_craft_sel = _chave_receita(lista[0])
		for r in lista: # a primeira que dá para fazer vem escolhida
			if craft.pode(r):
				_craft_sel = _chave_receita(r)
				break
	var sel: Dictionary = lista.filter(func(r): return _chave_receita(r) == _craft_sel)[0]
	var v: Vector2 = tela.get_viewport_rect().size
	var fundo := ColorRect.new()
	fundo.color = Color(0, 0, 0, 0.45)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.mouse_filter = Control.MOUSE_FILTER_STOP
	camada.add_child(fundo)
	janela = fundo
	var p := Panel.new()
	p.add_theme_stylebox_override("panel", _caixa(Color(0.16, 0.115, 0.075, 0.97), TOM, 3))
	p.size = Vector2(minf(1040, v.x - 40), minf(580, v.y - 30))
	p.position = (v - p.size) * 0.5
	fundo.add_child(p)
	var tema := Theme.new()
	tema.default_font = fonte
	p.theme = tema
	var tt := _rotulo("Bancada de trabalho" if lado == 3 else "Craft da mochila (2x2)", 26, TOM)
	tt.position = Vector2(20, 12)
	p.add_child(tt)
	var sub := _rotulo("Toque numa receita do livro: ela vai para a grade. Depois toque em Fazer." if lado == 3 else "Receitas pequenas. As ferramentas pedem a Bancada (grade 3x3).", 16, Color(0.85, 0.95, 0.75))
	sub.position = Vector2(22, 50)
	p.add_child(sub)
	var fechar := _botao("Fechar", Vector2(118, 46))
	fechar.position = Vector2(p.size.x - 136, 12)
	fechar.pressed.connect(fechar_janela)
	p.add_child(fechar)
	# livro de receitas
	var rol := ScrollContainer.new()
	rol.position = Vector2(20, 88)
	rol.size = Vector2(360, p.size.y - 108)
	rol.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	p.add_child(rol)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	col.custom_minimum_size = Vector2(340, 0)
	rol.add_child(col)
	for r in lista:
		var ok: bool = craft.pode(r)
		var b := Button.new()
		b.focus_mode = Control.FOCUS_NONE
		b.custom_minimum_size = Vector2(336, 58)
		var escolhida: bool = _chave_receita(r) == _craft_sel
		var borda := Color(1, 0.86, 0.5) if escolhida else (Color(0.45, 0.85, 0.45) if ok else Color(0.4, 0.33, 0.25))
		var fundo_b := Color(0.3, 0.22, 0.1, 0.97) if escolhida else Color(0.14, 0.1, 0.07, 0.92)
		b.add_theme_stylebox_override("normal", _caixa(fundo_b, borda, 3 if escolhida else 2))
		b.add_theme_stylebox_override("hover", _caixa(fundo_b.lightened(0.08), borda, 3 if escolhida else 2))
		b.add_theme_stylebox_override("pressed", _caixa(Color(0.36, 0.25, 0.1, 0.95), Color(1, 0.86, 0.5), 3))
		var ic := TextureRect.new()
		ic.texture = craft.textura(r)
		ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ic.position = Vector2(6, 5)
		ic.size = Vector2(48, 48)
		ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		if r.has("ferr"):
			ic.modulate = _cor_tier(int(r.nivel))
		b.add_child(ic)
		var nl := _rotulo("%s%s" % [r.nome, (" x%d" % int(r.q)) if int(r.q) > 1 else ""], 17, Color(1, 0.94, 0.82) if ok else Color(0.7, 0.64, 0.56))
		nl.position = Vector2(62, 16)
		b.add_child(nl)
		var chave := _chave_receita(r)
		b.pressed.connect(func():
			_craft_sel = chave
			jogo.som("clique", 1.2)
			abrir_craft(lado))
		col.add_child(b)
	# a grade com o desenho da receita escolhida
	var cel := 86.0
	var gx := 410.0
	var gy := 104.0
	var caixa_g := Panel.new()
	caixa_g.add_theme_stylebox_override("panel", _caixa(Color(0.12, 0.09, 0.06, 0.95), Color(0.55, 0.45, 0.32)))
	caixa_g.position = Vector2(gx - 14, gy - 14)
	caixa_g.size = Vector2(lado * (cel + 6) + 22, lado * (cel + 6) + 22)
	p.add_child(caixa_g)
	var p_tem := {}
	for linha_i in lado:
		for col_i in lado:
			var id := ""
			if linha_i < sel.forma.size() and col_i < String(sel.forma[linha_i]).length():
				var ch: String = String(sel.forma[linha_i])[col_i]
				if ch != ".":
					id = String(sel.chaves[ch])
			var cb := Panel.new()
			var tem_id: bool = id != "" and int(craft.qtd(id)) - int(p_tem.get(id, 0)) > 0
			if id != "":
				p_tem[id] = int(p_tem.get(id, 0)) + 1
			cb.add_theme_stylebox_override("panel", _caixa(Color(0.22, 0.18, 0.13, 0.95), (Color(0.45, 0.85, 0.45) if tem_id else Color(0.85, 0.35, 0.3)) if id != "" else Color(0.4, 0.33, 0.25)))
			cb.position = Vector2(gx + col_i * (cel + 6), gy + linha_i * (cel + 6))
			cb.size = Vector2(cel, cel)
			p.add_child(cb)
			if id != "":
				var ti := TextureRect.new()
				ti.texture = tex(id)
				if ti.texture == null:
					ti.texture = E.icone_item({"id": id, "q": 1})[0]
				ti.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
				ti.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
				ti.position = Vector2(8, 8)
				ti.size = Vector2(cel - 16, cel - 16)
				if not tem_id:
					ti.modulate = Color(1, 1, 1, 0.45)
				cb.add_child(ti)
	var gx_fim := gx + lado * (cel + 6)
	var seta := _rotulo("➜", 46, Color(0.95, 0.92, 0.85))
	seta.position = Vector2(gx_fim + 18, gy + lado * (cel + 6) * 0.5 - 34)
	p.add_child(seta)
	var rx := gx_fim + 82
	var ry := gy + lado * (cel + 6) * 0.5 - 62
	var res := Panel.new()
	res.add_theme_stylebox_override("panel", _caixa(Color(0.22, 0.18, 0.13, 0.95), Color(1, 0.86, 0.5) if craft.pode(sel) else Color(0.5, 0.42, 0.3), 3))
	res.position = Vector2(rx, ry)
	res.size = Vector2(124, 124)
	p.add_child(res)
	var tr := TextureRect.new()
	tr.texture = craft.textura(sel)
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	tr.position = Vector2(12, 10)
	tr.size = Vector2(100, 100)
	if sel.has("ferr"):
		tr.modulate = _cor_tier(int(sel.nivel))
	res.add_child(tr)
	if int(sel.q) > 1:
		var qn := _rotulo(str(int(sel.q)), 26, Color(1, 1, 1))
		qn.position = Vector2(84, 86)
		res.add_child(qn)
	var nome_r := _rotulo(String(sel.nome), 19, Color(1, 0.94, 0.82))
	nome_r.position = Vector2(rx - 40, ry + 130)
	nome_r.size = Vector2(204, 26)
	nome_r.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	p.add_child(nome_r)
	var mot: String = craft.motivo(sel)
	var y_b := gy + lado * (cel + 6) + 24
	var info := _rotulo(mot if mot != "" else ("Pronto para fazer" + (": a ferramenta antiga é trocada pela nova" if sel.has("ferr") else "")), 17, Color(1, 0.6, 0.5) if mot != "" else Color(0.6, 1.0, 0.6))
	info.position = Vector2(gx - 10, y_b)
	p.add_child(info)
	var bf := _botao("Fazer", Vector2(170, 56))
	bf.position = Vector2(gx - 10, y_b + 34)
	bf.disabled = mot != ""
	bf.pressed.connect(func():
		if craft.fazer(sel, 1) > 0:
			jogo._particulas(jogo.heroi.position + Vector3(0, 1.2, 0), Color(1, 0.85, 0.45), 10, 1.8, 0.4, 0.1)
		abrir_craft(lado))
	p.add_child(bf)
	if not sel.has("ferr") and not sel.has("armadura"):
		var bt := _botao("Fazer tudo", Vector2(170, 56))
		bt.position = Vector2(gx + 172, y_b + 34)
		bt.disabled = mot != ""
		bt.pressed.connect(func():
			var n: int = craft.fazer(sel, 999)
			if n > 0:
				E.aviso("Fez %d %s" % [n * int(sel.q), String(sel.nome).to_lower()], Color(0.7, 1.0, 0.6))
			abrir_craft(lado))
		p.add_child(bt)
	# o que você tem que entra nas receitas
	var mats := []
	for k in ["madeira", "tabua", "graveto"]:
		mats.append("%s %d" % [DL.nome_item(k), craft.qtd(k)])
	for nv in range(1, DL.FERR_NIVEIS.size()):
		var b_id: String = DL.FERR_NIVEIS[nv][1]
		if craft.qtd(b_id) > 0:
			mats.append("%s %d" % [craft.nome(b_id), craft.qtd(b_id)])
	var lm := _rotulo("Você tem: " + "  ·  ".join(mats), 16, Color(0.85, 0.95, 0.75))
	lm.position = Vector2(gx - 10, p.size.y - 40)
	p.add_child(lm)

func _chave_receita(r: Dictionary) -> String:
	return String(r.chave) if r.has("chave") else "%s:%d" % [String(r.id), int(r.get("nivel", 0))]

func _cor_tier(nv: int) -> Color:
	return [Color(1, 1, 1), Color(1.0, 0.72, 0.5), Color(0.85, 0.88, 0.92), Color(0.92, 0.95, 1.0), Color(1.0, 0.86, 0.35)][clampi(nv, 0, 4)]


# plantação de trigo (Minecraft): planta 1 semente de trigo, rega uma vez, colhe 3 trigos e 1 ou 2 sementes de volta
func _usar_trigal(e: Dictionary) -> void:
	if e.dado.erva == "":
		var cu: String = _cultura_para(e)
		if _tem_semente(cu) <= 0:
			E.aviso("Precisa de sementes: trigo e abóbora saem às vezes do arbusto, e a cenoura se planta inteira", Color(1, 0.8, 0.6))
			jogo.som("erro")
			return
		_gastar_semente(cu)
		e.dado.erva = cu
		e.dado["ultima"] = cu
		e.dado.t0 = Time.get_unix_time_from_system()
		e.dado["regado"] = false
		if moinho_perto(e.pos):
			e.dado.t0 = float(e.dado.t0) - DL.CANTEIRO_TEMPO * 0.5
		e["maduro"] = false
		_brotar(e)
		_crescer()
		_golpe_anim()
		jogo.som("pegar", 0.9)
		jogo._particulas(e.pos + Vector3(0, 0.4, 0), Color(0.55, 0.4, 0.25), 14, 2.0, 0.5, 0.1)
		E.aviso("Plantou " + String(CULTURAS[cu].nome) + ": fica pronto em %d minutos" % int(ceil(DL.CANTEIRO_TEMPO * (0.5 if moinho_perto(e.pos) else 1.0) / 60.0)), Color(0.7, 1.0, 0.6))
	elif _canteiro_k(e) < 1.0:
		if e.dado.get("regado", false):
			return
		e.dado.regado = true
		e.dado.t0 = float(e.dado.t0) - DL.CANTEIRO_TEMPO * 0.35
		jogo._particulas(e.pos + Vector3(0, 0.9, 0), Color(0.6, 0.8, 1.0), 26, 2.5, 0.7, 0.08, -6.0, 40.0)
		jogo.som("pesca_splash", 1.4)
		_crescer()
		E.aviso("Regou a plantação: cresce mais rápido", Color(0.6, 0.85, 1.0))
	else:
		match String(e.dado.erva):
			"cenoura":
				_mochila("cenoura", randi_range(2, 4), e.pos + Vector3(0, 0.8, 0))
			"abobora":
				_mochila("abobora", 1, e.pos + Vector3(0, 0.8, 0))
				_dar({"semente_abobora": randi_range(1, 2)}, e.pos + Vector3(0, 1.1, 0))
			_:
				_dar({"trigo": 3, "semente_trigo": randi_range(1, 2)}, e.pos + Vector3(0, 0.8, 0))
		E.ganhar_xp(D.xp_monstro(int(E.s.nivel)) * 2)
		jogo._particulas(e.pos + Vector3(0, 0.5, 0), Color(0.95, 0.8, 0.35), 22, 3.0, 0.7, 0.12)
		jogo.som("bau", 1.1)
		e.dado.erva = ""
		e.dado.t0 = 0.0
		for pl in e.plantas:
			if is_instance_valid(pl):
				pl.queue_free()
		e.plantas = []
		_contar("colheitas")
	_sujo = true


var _mat_trigo: Array = []
# os modelos do Kenney vêm metálicos (ficam cinza); trigo verde crescendo e dourado quando maduro
func _pintar_trigo(no: Node, madura: bool) -> void:
	if no == null:
		return
	if _mat_trigo.is_empty():
		for cor in [Color(0.42, 0.72, 0.26), Color(0.93, 0.76, 0.3), Color(0.62, 0.48, 0.22)]:
			var m := StandardMaterial3D.new()
			m.albedo_color = cor
			m.metallic = 0.0
			m.roughness = 0.85
			m.cull_mode = BaseMaterial3D.CULL_DISABLED
			_mat_trigo.append(m)
	for f in no.find_children("*", "MeshInstance3D", true, false):
		var mi := f as MeshInstance3D
		for i in mi.get_surface_override_material_count():
			var nome: String = String(mi.mesh.surface_get_material(i).resource_name) if mi.mesh.surface_get_material(i) else ""
			mi.set_surface_override_material(i, _mat_trigo[(2 if nome == "woodInner" else 1) if madura else 0])


# plantação (Minecraft): trigo pela semente, cenoura plantando a própria cenoura, abóbora pela semente
const CULTURAS := {
	"trigo": {"nome": "trigo", "nome_semente": "sementes de trigo", "semente": "semente_trigo", "mod_a": "crops_wheatStageA", "mod_b": "crops_wheatStageB", "pes": 6},
	"cenoura": {"nome": "cenoura", "nome_semente": "cenoura", "semente": "cenoura", "mod_a": "crop_carrot", "mod_b": "crop_carrot", "pes": 6, "esc": 1.4, "cores": {"leafsFall": Color(0.95, 0.5, 0.14), "grass": Color(0.32, 0.62, 0.22)}},
	"abobora": {"nome": "abóbora", "nome_semente": "sementes de abóbora", "semente": "semente_abobora", "mod_a": "crop_pumpkin", "mod_b": "crop_pumpkin", "pes": 2, "esc": 2.0, "cores": {"leafsFall": Color(0.88, 0.38, 0.05), "grass": Color(0.3, 0.55, 0.2)}},
}
const ORDEM_CULTURAS := ["trigo", "cenoura", "abobora"]

func _tem_semente(cu: String) -> int:
	var s: String = CULTURAS[cu].semente
	return int(inv.get(s, 0)) if DL.ITENS.has(s) else E.qtd(s)

func _gastar_semente(cu: String) -> void:
	var s: String = CULTURAS[cu].semente
	if DL.ITENS.has(s):
		inv[s] = int(inv.get(s, 0)) - 1
	else:
		E.gastar({s: 1})

# a mesma da última vez nesse canteiro, se ainda tiver; senão a primeira que tiver
func _cultura_para(e: Dictionary) -> String:
	var ult: String = String(e.dado.get("ultima", ""))
	if CULTURAS.has(ult) and _tem_semente(ult) > 0:
		return ult
	for cu in ORDEM_CULTURAS:
		if _tem_semente(cu) > 0:
			return cu
	return ult if CULTURAS.has(ult) else "trigo"

var _mat_cultura := {}
# crescendo tudo verde; pronta com as cores da cultura (os modelos do Kenney vêm metálicos)
func _pintar_cultura(no: Node, madura: bool, cul: Dictionary) -> void:
	if no == null:
		return
	var cores: Dictionary = cul.get("cores", {})
	for f in no.find_children("*", "MeshInstance3D", true, false):
		var mi := f as MeshInstance3D
		for i in mi.get_surface_override_material_count():
			var nome: String = String(mi.mesh.surface_get_material(i).resource_name) if mi.mesh.surface_get_material(i) else ""
			var cor: Color = cores.get(nome, Color(0.4, 0.65, 0.25)) if madura else Color(0.42, 0.72, 0.26)
			var k: String = cor.to_html()
			if not _mat_cultura.has(k):
				var m := StandardMaterial3D.new()
				m.albedo_color = cor
				m.metallic = 0.0
				m.roughness = 0.8
				_mat_cultura[k] = m
			mi.set_surface_override_material(i, _mat_cultura[k])


# um botão do menu de obra com cara de jogo (André 2026-12-17: "parecendo um app de consultório"; 2026-12-18: "mais
# clara e mais moderninha"): azul vivo, amarelo no escolhido, verde no Salvar, vermelho no Parar, painel claro, base 3D
# que afunda ao apertar (texturas de ui_jogo/, desenho próprio feito por ui_jogo/gerar.py)
var _ui_tex := {}
func _ui_caixa(nome: String) -> StyleBoxTexture:
	if _ui_tex.has(nome):
		return _ui_tex[nome]
	var sb := StyleBoxTexture.new()
	sb.texture = load("res://ui_jogo/%s.png" % nome)
	if nome == "painel":
		sb.set_texture_margin_all(34)
	else:
		sb.texture_margin_left = 18
		sb.texture_margin_right = 18
		sb.texture_margin_top = 16
		sb.texture_margin_bottom = 22 if not nome.ends_with("_apertado") else 16
	_ui_tex[nome] = sb
	return sb

func _desenhar_botao_obra(b: Dictionary) -> void:
	var est: String = b.get("estilo", "")
	if est == "nada":
		return
	if est.begins_with("o_"):
		_desenhar_o(b)
		return
	var rb: Rect2 = b.ret
	var lig: bool = b.get("ligado", false) or (b.id == "cons_modo" and terra.modo != "")
	var apag: bool = b.get("apagado", false)
	var apertado: bool = jogo.hud != null and jogo.hud.toques.values().has(b.id)
	var tex_n := "madeira"
	var tam := 19
	match est:
		"aba", "chip":
			tex_n = "ouro" if lig else "madeira"
			tam = 21 if est == "aba" else 18
		"seta":
			tam = 30
		"numero":
			tex_n = "visor"
		"verde":
			tex_n = "verde"
			tam = 24
		"perigo":
			tex_n = "vermelho"
			tam = 21
		_:
			tex_n = "ouro" if lig else "madeira"
	var desce := 0.0
	if apertado and tex_n != "visor":
		tex_n += "_apertado"
		desce = 5.0
	var cor_mod := Color(1, 1, 1, 0.45) if apag else Color.WHITE
	tela.draw_style_box(_ui_caixa(tex_n), Rect2(rb.position, rb.size))
	if apag:
		var sbv := StyleBoxFlat.new()
		sbv.bg_color = Color(0, 0, 0, 0.45)
		sbv.set_corner_radius_all(14)
		tela.draw_style_box(sbv, rb.grow(-4))
	var area := Rect2(rb.position + Vector2(0, desce - 3.0), rb.size)
	var dourado := tex_n.begins_with("ouro")
	var cor_t := Color(0.35, 0.16, 0.02) if dourado else Color(1, 1, 1)
	var cor_o := Color(1, 0.97, 0.8, 0.6) if dourado else Color(0.05, 0.14, 0.32, 0.95)
	cor_t.a *= cor_mod.a
	var tx_b: String = String(b.texto) + ("  ▾" if b.id == "cons_modo" and not terra.menu_aberto else ("  ▴" if b.id == "cons_modo" else ""))
	var x_t := area.position.x
	var w_t := area.size.x
	if b.has("icone"):
		var ic: Texture2D = tex(String(b.icone))
		if ic:
			var lado := area.size.y - 18.0
			tela.draw_texture_rect(ic, Rect2(area.position + Vector2(12, 8), Vector2(lado, lado)), false, cor_mod)
			x_t += lado + 8.0
			w_t -= lado + 14.0
	if est == "numero":
		tela.draw_string_outline(fonte, area.position + Vector2(0, 42), tx_b, HORIZONTAL_ALIGNMENT_CENTER, area.size.x, 38, 8, Color(0, 0, 0, 0.9))
		tela.draw_string(fonte, area.position + Vector2(0, 42), tx_b, HORIZONTAL_ALIGNMENT_CENTER, area.size.x, 38, Color(1, 0.93, 0.45))
		tela.draw_string(fonte, area.position + Vector2(0, 60), String(b.get("sub", "")), HORIZONTAL_ALIGNMENT_CENTER, area.size.x, 13, Color(0.75, 0.88, 1.0, 0.9))
		return
	if tx_b == "▲" or tx_b == "▼":
		# seta desenhada (a letra da fonte sai pequenininha), creme com contorno escuro
		var cc := area.get_center()
		var h := 14.0
		var dy := -1.0 if tx_b == "▲" else 1.0
		var pts := PackedVector2Array([cc + Vector2(0, dy * h * 1.25), cc + Vector2(-h * 1.3, -dy * h * 0.85), cc + Vector2(h * 1.3, -dy * h * 0.85)])
		var fora := PackedVector2Array()
		for p in pts:
			fora.append(cc + (p - cc) * 1.3)
		tela.draw_colored_polygon(fora, Color(0.05, 0.14, 0.32, 0.95))
		tela.draw_colored_polygon(pts, Color(1, 1, 1))
		return
	var yb := area.position.y + area.size.y * 0.5 + tam * 0.36
	tela.draw_string_outline(fonte, Vector2(x_t, yb), tx_b, HORIZONTAL_ALIGNMENT_CENTER, w_t, tam, 7, cor_o)
	tela.draw_string(fonte, Vector2(x_t, yb), tx_b, HORIZONTAL_ALIGNMENT_CENTER, w_t, tam, cor_t)


# ---------------------------------------------------------------- modo de obra no jeito do Age of Embers
# (André 2026-12-18: "a interface +- nessa pegada", foto do modo construção do Age of Embers): painel escuro meio
# transparente, borda marrom-dourada fina, letras creme; o escolhido ganha borda clara
const O_TEXTO := Color(0.97, 0.91, 0.78)
const O_BORDA := Color(0.52, 0.4, 0.24)
const O_CLARA := Color(1.0, 0.94, 0.78)
var _o_sb := {}

func _o_caixa(nome: String) -> StyleBoxFlat:
	if _o_sb.has(nome):
		return _o_sb[nome]
	var sb := StyleBoxFlat.new()
	sb.anti_aliasing = true
	sb.set_corner_radius_all(10)
	sb.set_border_width_all(2)
	sb.border_color = O_BORDA
	match nome:
		"painel":
			sb.bg_color = Color(0.04, 0.035, 0.03, 0.78)
			sb.set_corner_radius_all(14)
			sb.border_color = Color(0.55, 0.42, 0.25, 0.85)
		"normal":
			sb.bg_color = Color(0.1, 0.085, 0.07, 0.92)
		"aceso":
			sb.bg_color = Color(0.24, 0.19, 0.12, 0.96)
			sb.set_border_width_all(3)
			sb.border_color = O_CLARA
		"apertado":
			sb.bg_color = Color(0.3, 0.25, 0.17, 0.98)
			sb.border_color = O_CLARA
		"verde":
			sb.bg_color = Color(0.15, 0.32, 0.13, 0.95)
			sb.border_color = Color(0.62, 0.86, 0.42)
		"verde_apertado":
			sb.bg_color = Color(0.24, 0.45, 0.2, 0.98)
			sb.border_color = Color(0.85, 1.0, 0.7)
		"perigo":
			sb.bg_color = Color(0.38, 0.1, 0.08, 0.95)
			sb.border_color = Color(1.0, 0.55, 0.45)
		"num":
			sb.bg_color = Color(0.02, 0.02, 0.02, 0.85)
			sb.border_color = Color(0.4, 0.31, 0.19)
	_o_sb[nome] = sb
	return sb

func _o_texto(p: Vector2, t: String, w: float, tam: int, cor: Color, alin := HORIZONTAL_ALIGNMENT_CENTER) -> void:
	tela.draw_string_outline(fonte, p, t, alin, w, tam, 4, Color(0, 0, 0, 0.75 * cor.a))
	tela.draw_string(fonte, p, t, alin, w, tam, cor)

func _desenhar_o(b: Dictionary) -> void:
	var est: String = b.estilo
	var r: Rect2 = b.ret
	var lig: bool = b.get("ligado", false)
	var apag: bool = b.get("apagado", false)
	var apertado: bool = jogo.hud != null and jogo.hud.toques.values().has(b.id)
	var caixa := "aceso" if lig else "normal"
	if est == "o_verde":
		caixa = "verde_apertado" if apertado else "verde"
	elif est == "o_perigo":
		caixa = "perigo"
	elif est == "o_num":
		caixa = "num"
	elif apertado:
		caixa = "apertado"
	if apag and est == "o_verde":
		caixa = "normal"
	tela.draw_style_box(_o_caixa(caixa), r)
	var a := 0.42 if apag else 1.0
	var cor := Color(O_TEXTO.r, O_TEXTO.g, O_TEXTO.b, a)
	var t: String = b.texto
	match est:
		"o_aba":
			_o_texto(r.position + Vector2(0, r.size.y * 0.5 + 6), t, r.size.x, 17, cor)
		"o_num":
			_o_texto(r.position + Vector2(0, 30), t, r.size.x, 28, Color(1, 0.86, 0.4))
			_o_texto(r.position + Vector2(0, 49), String(b.get("sub", "")), r.size.x, 12, Color(0.85, 0.8, 0.7, 0.85))
		"o_carta":
			_desenhar_carta(b, r, a)
		_:
			var tam := 22 if est in ["o_verde", "o_perigo"] else (26 if t.length() <= 2 else 17)
			_o_texto(r.position + Vector2(0, r.size.y * 0.5 + tam * 0.36), t, r.size.x, tam, cor)

func _desenhar_carta(b: Dictionary, r: Rect2, a: float) -> void:
	var area_ic := Rect2(r.position + Vector2(14, 8), Vector2(r.size.x - 28, r.size.y - 38))
	var mod := Color(1, 1, 1, a) if not b.has("nv") else Color(0.4, 0.38, 0.35, 1)
	if b.has("icone"):
		var ic: Texture2D = tex(String(b.icone))
		if ic:
			var lado := minf(area_ic.size.x, area_ic.size.y)
			tela.draw_texture_rect(ic, Rect2(area_ic.get_center() - Vector2(lado, lado) * 0.5, Vector2(lado, lado)), false, mod)
	elif b.has("desenho"):
		_pictograma(String(b.desenho), area_ic, a)
	var cor_n := Color(O_TEXTO.r, O_TEXTO.g, O_TEXTO.b, a)
	if b.get("falta", false):
		cor_n = Color(1, 0.6, 0.5)
	var tam := 14
	while tam > 10 and fonte.get_string_size(String(b.texto), HORIZONTAL_ALIGNMENT_LEFT, -1, tam).x > r.size.x - 8:
		tam -= 1
	_o_texto(Vector2(r.position.x + 3, r.end.y - 10), String(b.texto), r.size.x - 6, tam, cor_n)
	if b.has("conta"):
		_o_texto(Vector2(r.position.x, r.position.y + 18), String(b.conta), r.size.x - 7, 15, Color(1, 0.95, 0.8, maxf(a, 0.7)), HORIZONTAL_ALIGNMENT_RIGHT)
	if b.has("nv"):
		_o_texto(Vector2(r.position.x + 7, r.position.y + 20), "Nv %d" % int(b.nv), r.size.x, 15, Color(1, 0.78, 0.45), HORIZONTAL_ALIGNMENT_LEFT)

# desenhos simples do corte do chão para os cartões da Escavação
func _pictograma(d: String, r: Rect2, a: float) -> void:
	var terra_c := Color(0.55, 0.38, 0.22, a)
	var grama := Color(0.45, 0.72, 0.3, a)
	var c := r.get_center()
	var w := minf(r.size.x, 64.0)
	var x0 := c.x - w * 0.5
	var base := r.end.y - 4.0
	var nivel := c.y + 6.0
	match d:
		"cavar", "aplanar", "aterrar":
			var alts := [nivel, nivel, nivel, nivel]
			var cor_m := Color(0.4, 0.62, 1.0, a)
			if d == "cavar":
				alts = [nivel, nivel + 14, nivel + 14, nivel]
				cor_m = Color(1.0, 0.4, 0.35, a)
			elif d == "aterrar":
				alts = [nivel, nivel - 14, nivel - 14, nivel]
				cor_m = Color(0.45, 0.9, 0.4, a)
			for k in 4:
				var rr := Rect2(x0 + k * w / 4.0, alts[k], w / 4.0 + 0.5, base - alts[k])
				tela.draw_rect(rr, cor_m if k in [1, 2] else terra_c)
				tela.draw_rect(Rect2(rr.position, Vector2(rr.size.x, 4)), grama if not (k in [1, 2]) else cor_m.lightened(0.3))
			if d != "aplanar":
				var dy := 1.0 if d == "cavar" else -1.0
				var p := Vector2(c.x, nivel - 10.0 if d == "cavar" else nivel - 26.0)
				tela.draw_line(p - Vector2(0, dy * 8), p + Vector2(0, dy * 6), Color(1, 1, 1, a), 3.0, true)
				tela.draw_colored_polygon(PackedVector2Array([p + Vector2(0, dy * 13), p + Vector2(-7, dy * 4), p + Vector2(7, dy * 4)]), Color(1, 1, 1, a))
			else:
				tela.draw_line(Vector2(x0 - 2, nivel - 8), Vector2(x0 + w + 2, nivel - 8), Color(1, 1, 1, a), 2.5, true)
		"copiar":
			for k in 4:
				var h := nivel - (10.0 if k < 2 else 0.0)
				var rr := Rect2(x0 + k * w / 4.0, h, w / 4.0 + 0.5, base - h)
				tela.draw_rect(rr, terra_c)
				tela.draw_rect(Rect2(rr.position, Vector2(rr.size.x, 4)), grama)
			# conta-gotas
			var p := Vector2(x0 + w * 0.25, nivel - 22.0)
			tela.draw_line(p, p + Vector2(18, -18), Color(1, 1, 1, a), 5.0, true)
			tela.draw_circle(p + Vector2(20, -20), 5.0, Color(1, 0.85, 0.4, a))
		"desfazer":
			tela.draw_arc(c + Vector2(2, 4), 17.0, -PI * 0.95, PI * 0.55, 24, Color(1, 1, 1, a), 4.0, true)
			var q := c + Vector2(2, 4) + Vector2(cos(-PI * 0.95), sin(-PI * 0.95)) * 17.0
			tela.draw_colored_polygon(PackedVector2Array([q + Vector2(-9, -3), q + Vector2(5, -8), q + Vector2(3, 7)]), Color(1, 1, 1, a))

# textos da barra: linha do item escolhido (esquerda), recursos (alto à direita) e a dica do que fazer (direita)
func _textos_obra(dica_t: String) -> void:
	var r := barra_obra
	var n_abas := ABAS_OBRA.size()
	var aw := minf(118.0, (r.size.x - 16.0 - 215.0 - 6.0 * (n_abas - 1)) / n_abas)
	var xr := r.position.x + 8 + n_abas * (aw + 6)
	var wr := r.end.x - 10 - xr
	_o_texto(Vector2(xr, r.position.y + 31), recursos_obra(), wr, 14, Color(0.92, 0.88, 0.8), HORIZONTAL_ALIGNMENT_RIGHT)
	var y_l := r.position.y + 72.0
	var lin := linha_obra()
	var w_l := fonte.get_string_size(lin, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
	_o_texto(Vector2(r.position.x + 12, y_l), lin, r.size.x - 24, 16, O_TEXTO, HORIZONTAL_ALIGNMENT_LEFT)
	if dica_t != "":
		var resto := r.size.x - 24 - w_l - 24
		var tam := 15
		while tam > 11 and fonte.get_string_size(dica_t, HORIZONTAL_ALIGNMENT_LEFT, -1, tam).x > resto:
			tam -= 1
		if resto > 120:
			_o_texto(Vector2(r.position.x + 12 + w_l + 24, y_l), dica_t, resto, tam, Color(1, 0.88, 0.4), HORIZONTAL_ALIGNMENT_RIGHT)
