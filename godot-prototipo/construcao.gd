extends Node3D
const Idioma = preload("res://idioma.gd") # inglês (idioma.gd): texto montado também sai traduzido
# Terras da Estrada: construção e fazenda do Quimera (pedido do André 2026-11-03, refeito em 2026-11-04).
# Não tem lote pronto: numa área de terra livre com uma estrada central, o jogador marca o terreno que quer comprar
# (toca num canto e arrasta até o outro) e paga por bloco de 1 m². Só constrói e planta dentro do terreno dele.
# Modo construção como no Quimera: a câmera fica flutuando (segue a mira, não o herói), o joystick move a mira e
# tocar no chão leva a mira para lá. Embaixo, a barra de itens com as abas Construir e Fazenda; fantasma verde (pode)
# ou vermelho (não pode, com o motivo), Girar, Colocar e Sair.
# Quem decide é o servidor (shared/simulacao.js: comprarLote, construir, desmontar, horta); aqui só se mostra e se
# pede. As contas de "pode ou não pode" são as mesmas do servidor (motivoTerreno / motivoPeca / motivoHorta), para o
# fantasma e o terreno marcado já ficarem vermelhos antes de mandar.
# Números: dados/habilidades.json (lote, construcoes, plantas, horta) · área e estradas: dados/mundo.json (vilaLotes)
# Modelos: construcao3d/ (Quaternius CC0: Workbench, Anvil_Log, Prop_WoodenFence_Single); a fornalha é de pedra,
# montada aqui com a mesma pedra e brasa da forja da ferraria da vila.
# 2026-11-04 (André, remoção aprovada): saíram os 6 lotes prontos com estaca, corda e placa "À venda".
# 2026-11-04 (André: "não consigo criar nada"): a casa inteira do Quimera. Cada peça é criada antes (botão Criar,
# vira o item obra_* na mochila; parede, porta, janela, telhado e móveis pedem uma bancada perto) e depois colocada.
# Abas Casa (fundação, parede, porta, janela, telhado), Móveis (bancada, bigorna, fornalha, cerca, baú, cama, tocha, palete)
# e Fazenda (enxada e regador também se criam aqui). Casa numa grade de 2 m: fundação no quadrado (dá para andar em
# cima), parede/porta/janela na borda, telhado em cima; os telhados vizinhos viram um telhado só, inclinado, que some
# quando o herói entra. Baú guarda 40 pilhas (todos os seus baús são o mesmo), cama é onde você volta ao morrer.
# Modelos da casa: Quaternius Medieval Village MegaKit (CC0); o telhado é montado aqui com a telha T_RoundTiles.

const Menu = preload("res://menu.gd")
const Andar = preload("res://andar.gd")
const Malhas = preload("res://malhas.gd") # juntar malhas sem ler da placa (o jogo não espera o desenho)
const FazendaPlano = preload("res://fazenda_plano.gd")
const Triplanar = preload("res://triplanar.gd") # material triplanar que compila na PowerVR (Moto G54): 1 varying só
var plano # fazenda_plano.gd: marcar os canteiros e o herói faz tudo depois do Salvar (André 2026-11-07)
var b_salvar: Button
var b_limpar: Button
var linha_girar: HBoxContainer # dois botões de girar a câmera na Fazenda (André 2026-11-22)
var _girando := 0.0 # -1 / +1 enquanto um dos botões está apertado
var b_area: Button # liga/desliga a seleção de área na fazenda

var m # main.gd
var D: Dictionary # m.P.dados
var lotes := {} # id -> {def: {id, x0, z0, x1, z1}, dono (nome ou null), pecas: [{id, k, x, z, r, no}], horta: {"i,j": {c, g, w, u, no, fase, molhada}}, raiz}
# FPS (Poco do André, 08/12): muda sempre que a lista de peças de algum terreno muda (L.pecas é trocada por outra lista em
# do_servidor_lote, nunca mexida no lugar) ou um terreno entra ou sai: os índices das peças (_pecas_do_tipo, _bordas_em)
# se refazem na próxima consulta
var _ver_pecas := 0
var meu := "" # id do meu terreno ("" = não tenho)
var relogio := 0.0 # ms do servidor menos ms deste celular (a horta cresce igual nos dois)
var _modelos := {} # k -> Node3D modelo (escondido) para duplicar
var _mats := {}
var _t_horta := 0.0
var _pisos: Array = [] # fundações que viraram chão no terreno.gd (o herói anda em cima)
var _portas: Array = [] # folhas das portas (abrem quando o herói chega perto)
var _mat_telha: StandardMaterial3D
var _mat_forro: StandardMaterial3D
var _mat_reboco: StandardMaterial3D
var _mat_viga: StandardMaterial3D
var terras: Dictionary # mundo.vilaLotes: area (elipse), estradas [{largura, pontos}]
var vilas: Array # FASE 3: mundo.vilasTerreno (Terras da Estrada, Porto de Vael e os bairros de Aurora), mesmo formato

# modo construção
var ativo := false
var aba := "casa" # "casa", "moveis", "cidade", "ruas" ou "fazenda" (a aba Clã saiu: André 2026-12-19)
var sel := "fundacao" # peça (CONSTRUCOES), "desmontar" ou ação da fazenda ("arar", "plantar", "regar", "colher", "tirar")
var semente := "rabanete"
var arvore := "" # muda de árvore escolhida na barra da Fazenda (André 2026-11-16: "padronizar")
# Fazenda aberta numa área de plantio (André 2026-11-16 23:54: "o menu de árvore e o menu de plantação fossem iguais"):
# a mesma barra da Fazenda, só com as mudas; a mira fica a até 16 m do herói e marca o quadrado de 4 m da área
var na_area := false
var giro := 0 # 0..3 (x 90°)
var mira := Vector3.ZERO # onde a câmera flutuante olha e onde o fantasma fica
var alvo := {} # o que o botão Colocar vai fazer agora: {ok, motivo, msg (tipo, dados), x, z}
var fantasma: Node3D
var _fantasma_k := ""
var _mat_ok: StandardMaterial3D
var _mat_nao: StandardMaterial3D
var _destaque: MeshInstance3D # peça marcada para desmontar / quadrado da horta
var _borda_lote: MeshInstance3D # contorno do meu terreno no chão (só no modo construção)
var _mira_no: MeshInstance3D # anel no chão onde a mira está (câmera flutuante)

# compra do terreno (toque num canto e arraste)
var comprando := false
var _canto_a = null # Vector2i: primeiro canto (quadrado de 1 m)
var _canto_b = null
var _ret := {} # {x0, z0, x1, z1} marcado agora
var _ret_motivo := ""
var _ret_no: MeshInstance3D # o terreno marcado pintado no chão
var _outros_no: MeshInstance3D # terrenos que já têm dono (vermelho, só na compra)
var _ret_txt: Label3D # "8 x 6 m · 192 de ouro" em cima do terreno marcado
# expansão mais leve e clara (André 2026-11-06: "quase trava" ao abrir e "não entendi como expandir"):
# - a altura do chão de cada ponto da grade fica guardada (_alt): antes cada quadro repintava o terreno marcado
#   chamando terreno.altura ~7 mil vezes (cada uma passa por todas as peças construídas), o celular ia a poucos FPS;
# - a tela só se refaz quando o retângulo, o ouro ou os terrenos mudam (_chave_compra);
# - alças no chão: + e - no meio de cada lado (um toque cresce ou encolhe 1 m) e os cantos dourados (arrastar);
# - toque fora das alças é da câmera de novo (girar e pinça), o joystick continua andando com a câmera.
var _alt := {} # Vector2i -> altura do chão + 5 cm (pintura no chão; zera ao abrir a tela)
var _chave_compra := ""
var _alcas: Array = [] # [{no, tipo: "canto"/"mais"/"menos", lado}]

# tela
var tela: CanvasLayer
var painel: PanelContainer # barra de itens embaixo (modo construção)
var linha_abas: HBoxContainer
var painel_acoes: PanelContainer # botões grandes à direita (Colocar, Criar, Girar, Sair)
# andares do modo construção (André 2026-11-05: "quando eu estiver no térreo, só consiga mexer no térreo"):
# "terreo" (fundação, paredes, móveis) ou "telhado" (o último andar). Desmontar e colocar só pegam o andar escolhido;
# no térreo o telhado do meu terreno some para ver dentro. Quando houver andar de cima, ele entra entre os dois.
var andar := "terreo"
var linha_andares: HBoxContainer
var _botoes_andar := {}
const ANDARES := [["terreo", "Térreo"], ["telhado", "Telhado"]]
# criar com quantidade e barrinha (André 2026-11-05)
var painel_qtd: PanelContainer # janela: quantas criar
var txt_qtd_tit: Label
var txt_qtd_custo: Label
var txt_qtd_n: Label
var b_qtd_ok: Button
var qtd := 1
var _qtd_k := ""
var _qtd_tipo := "obra" # "obra" (peça/ferramenta: fabricar) ou "receita" (Ferreiro/Alfaiate: criar)
var tela_criar: CanvasLayer # janela e barrinha por cima do menu (a aba Criar da mochila e a mesa também usam)
var painel_fab: PanelContainer # "Criando Fundação 2/6" com a barrinha carregando
var txt_fab: Label
var barra_fab: ProgressBar
var _fab := {} # {k, n, feito, dur, ini (s deste celular), fim (s em que some)}
var linha_itens: HBoxContainer
var b_girar: Button
var b_criar: Button
var b_2d: Button # modo 2D da cidade (André 2026-12-19)
# a planta da cidade (André 2026-12-19: "eu faço todas as modificações... pré-programam tudo... quando eu apertar o botão
# salvar... todas as mudanças são carregadas"): pôr, mover, derrubar prédio, mudar a forja e pintar rua ficam marcados aqui
# (sombra no chão, sem ir ao servidor); o Salvar manda tudo numa mensagem só (acao cidadeLote) e o app remonta a cidade
# uma vez (antes cada toque remontava a cidade inteira: 1 a 10 s de tela parada no Poco)
const SAI_DO_LUGAR := ["cidadeTirar", "cidadeMover", "cidadeGuardar"] # na planta: o prédio sai do lugar de agora
const PLANTA := ["cidadePor", "cidadeMover", "cidadeTirar", "cidadeGuardar", "cidadeForja", "cidadeChao"]
var plano_cid: Array = []
var _plano_no: Node3D = null
var b_salvar_cid: Button
var b_descartar_cid: Button
var modo2d := false
var b_ok: Button
var b_sair: Button
var txt_motivo: Label
var txt_nome: Label
var _botoes_abas := {}
var painel_compra: PanelContainer
var b_recomecar: Button
var txt_compra: Label
var txt_compra_info: Label
var b_comprar: Button
var txt_compra_tit: Label
# baú
var painel_bau: PanelContainer
var grade_bau: GridContainer
var grade_mochila: GridContainer
var tipos_bau: VBoxContainer # o que aparece (menu.gd botoes_ver) e Tirar/Guardar tudo em cima de cada grade
var tipos_mochila: VBoxContainer
var txt_bau: Label
var bau_itens: Array = []
var bau_slots := 40 # lugares do baú (André 2026-11-07: Melhorar 40 → 60 → 80)
var bau_prox = null # custo do próximo tamanho ({lenha, barra_ferro, ouro...}) ou null se já é o maior
var bau_prox_slots := 0
var bt_melhorar: Button
var txt_melhorar: Label
var fila_melhorar: HBoxContainer # custo do próximo tamanho em ícones tenho/preciso (André: nada de lista de texto)
var bau_px = null
var bau_cofre := 0 # ouro do cofre do clã (só mexe aqui, no Baú do Clã; André 2026-12-14)
var linha_cofre: HBoxContainer
var txt_cofre: Label
var txt_inv: Label
var rolar_bau: Array = [] # as duas listas (baú e mochila): rolam arrastando o dedo em cima dos itens
var _bau_dentro: ScrollContainer = null
var _bau_soma := 0.0
var _bau_arrastou := false # arrastou a lista: o item embaixo do dedo não vale
# fornalha do meu terreno (2026-11-07): combustível + material, queima sozinha no servidor
var painel_forno: PanelContainer
var forno_id := ""
var forno: Dictionary = {}
var forno_t := 0.0 # segundos desde que o servidor mandou (as barrinhas andam sozinhas até a próxima conta)
var forno_pediu := 0.0
var forno_alvo := "ent" # onde vai a lenha quando toca nela na mochila: combustível ou material (vira carvão)
var forno_tipo := "fornalha" # fornalha ou fogão (André 2026-11-07: o fogão cozinha sozinho como a fornalha)
var forno_prato := "" # fogão: o prato escolhido para pôr na panela
var fogao_alvo := "" # fogão (André 2026-11-21: "igual o forno, eu escolho"): "comb" mostra a lenha, "ent" mostra os pratos
var titulo_forno: Label
var txt_moch_forno: Label
var caixa_forno: VBoxContainer
var barra_fogo: ProgressBar
var barra_forno: ProgressBar
var txt_forno: Label
var grade_forno: GridContainer

const VEL_MIRA := 7.0 # m/s da mira com o joystick (Quimera: 7)
const ESCALA_UI := 1.0

func _init(principal) -> void:
	m = principal
	D = m.P.dados

func _ready() -> void:
	m.terreno.chao_mudou.connect(chao_mudou_areas)
	terras = m.mundo.get("vilaLotes", {})
	vilas = m.mundo.get("vilasTerreno", [])
	_mat_ok = _mat_fantasma(Color(0.43, 1.0, 0.54, 0.45))
	_mat_nao = _mat_fantasma(Color(1.0, 0.35, 0.29, 0.45))
	_carregar_modelos()
	_estacoes_publicas.call_deferred()
	plano = FazendaPlano.new(self)
	add_child(plano)
	_montar_tela()
	# botões da HUD: comprar terreno (nas terras, sem terreno), construir (no meu terreno) e a estação perto (Alfaiate/Ferreiro)
	m.hud._botao("construir", Vector2(597, 160), 30, "construir", m.hud.COR_TROCA)
	m.hud.botoes[-1].oculto = true
	m.hud._botao("lote", Vector2(597, 160), 30, "terreno", m.hud.COR_TROCA)
	m.hud.botoes[-1].oculto = true
	m.hud._botao("bancada", Vector2(333, 160), 30, "pf_alf", m.hud.COR_TROCA)
	m.hud.botoes[-1].oculto = true
	m.hud._botao("bau", Vector2(333, 250), 30, "cs_bau", m.hud.COR_TROCA) # perto do meu baú: abre o baú
	m.hud.botoes[-1].oculto = true
	m.hud._botao("forno", Vector2(333, 340), 30, "cs_fornalha", m.hud.COR_TROCA) # 2026-11-07: a minha fornalha
	m.hud.botoes[-1].oculto = true
	# perto de uma obra da minha cidade que espera material (André 2026-12-19: "eu não achei esse botão entregar"): entrega
	# da mochila e depois do Baú do Clã, só quando ele toca (quer escolher qual obra termina primeiro)
	m.hud._botao("entregar", Vector2(423, 160), 30, "it_lenha", m.hud.COR_TROCA)
	m.hud.botoes[-1].oculto = true
	# perto de um prédio pronto da minha cidade que farma: colhe o guardado ou abre a janelinha do farm. No mesmo lugar
	# do Entregar (uma obra não farma ainda: os dois nunca aparecem juntos)
	m.hud._botao("farm", Vector2(423, 160), 30, "it_pedra", m.hud.COR_TROCA)
	m.hud.botoes[-1].oculto = true
	m.hud._botao("encher", Vector2(509, 250), 30, "cs_regar", m.hud.COR_TROCA) # perto do poço da vila ou na beira do lago: encher o regador
	m.hud._botao("cama", Vector2(423, 250), 30, "cs_cama", m.hud.COR_TROCA) # à noite, perto da minha cama: dormir (Quimera)
	m.hud.botoes[-1].oculto = true
	# recolher/expandir as estações (André 2026-11-07: entrando rápido na casa ele esbarrava nos botões): um botão só,
	# no alto da coluna, que esconde ou mostra bancada, baú, fornalha e cama. Começa recolhido e lembra a escolha
	m.hud._botao("estacoes", Vector2(423, 340), 26, "lote", m.hud.COR_FUNDO)
	m.hud.botoes[-1].oculto = true
	_carregar_recolhidas()

# ---------- modelos ----------
func _carregar_modelos() -> void:
	_modelos["bancada"] = _modelo_gltf("res://construcao3d/Workbench.gltf", 1.0)
	_modelos["bigorna"] = _modelo_gltf("res://construcao3d/Anvil_Log.gltf", 1.1)
	_modelos["cerca"] = _modelo_gltf("res://construcao3d/Prop_WoodenFence_Single.gltf", 0.97)
	_modelos["fornalha"] = _modelo_fornalha()
	_modelos["fogao"] = _modelo_fogao()
	# casa: o modelo da parede vai de z -0,31 a 0,09; +0,11 põe o meio da parede na linha da grade
	var meio := Vector3(0, 0, 0.11)
	_modelos["parede"] = _modelo_gltf("res://construcao3d/Wall_Plaster_Straight.gltf", 1.0, meio)
	_modelos["porta"] = _modelo_gltf("res://construcao3d/Wall_Plaster_Door_Flat.gltf", 1.0, meio,
		[["res://construcao3d/Door_1_Flat.gltf", Vector3(-0.53, 0, 0.0), "folha"]])
	_modelos["janela"] = _modelo_gltf("res://construcao3d/Wall_Plaster_Window_Wide_Flat.gltf", 1.0, meio,
		[["res://construcao3d/Window_Wide_Flat1.gltf", meio, ""]])
	# de pedra (André 2026-11-23: "esse tipo de parede aí de pedra eu queria"): o mesmo modelo com a pedra do salão do clã
	_modelos["parede_pedra"] = _de_pedra(_modelo_gltf("res://construcao3d/Wall_Plaster_Straight.gltf", 1.0, meio))
	_modelos["porta_pedra"] = _de_pedra(_modelo_gltf("res://construcao3d/Wall_Plaster_Door_Flat.gltf", 1.0, meio,
		[["res://construcao3d/Door_1_Flat.gltf", Vector3(-0.53, 0, 0.0), "folha"]]))
	_modelos["janela_pedra"] = _de_pedra(_modelo_gltf("res://construcao3d/Wall_Plaster_Window_Wide_Flat.gltf", 1.0, meio,
		[["res://construcao3d/Window_Wide_Flat1.gltf", meio, ""]]))
	for k in ["parede", "porta", "janela", "parede_pedra", "porta_pedra", "janela_pedra"]: # juntas (André 2026-11-05): pilar de madeira nas duas pontas fecha o canto
		_pilares(_modelos[k])
	_modelos["fundacao"] = _modelo_fundacao()
	_modelos["fundacao_pedra"] = _modelo_fundacao(true)
	_modelos["telhado"] = _modelo_telhado_um()
	_modelos["bau"] = _modelo_gltf("res://construcao3d/Chest_Wood.gltf", 1.0)
	_modelos["bau_cla"] = _modelo_bau_cla() # Baú do Clã (André 2026-11-22): o mesmo baú com ferragem e faixa vermelha do clã
	_modelos["cama"] = _modelo_gltf("res://construcao3d/Bed_Twin1.gltf", 1.0)
	_modelos["tocha"] = _modelo_tocha()
	_modelos["palete"] = _modelo_palete() # palete de packs (André 2026-11-23): os packs ficam em cima e não somem
	_modelos["mesa_cla"] = _modelo_mesa_cla() # Mesa do Clã (André 2026-11-25): 8 lugares para o jantar do clã (jantar.gd)
	_modelos["mesas_bar"] = _modelo_mesas_bar() # as mesinhas de bar da Taverna (André 2026-12-21): os mesmos 8 lugares do jantar
	_modelos["galpao"] = _modelo_galpao() # Galpão do Clã (André 2026-11-30): oco, com baús dentro; o telhado some quando o herói entra
	for k in _modelos:
		juntar_malhas(_modelos[k]) # FPS (2026-11-07): a peça vira 1 ou 2 malhas, com o mesmo visual
		_alcance_peca(_modelos[k], k)
		if achatar:
			_achatar(_modelos[k])
		_modelos[k].visible = false
		add_child(_modelos[k])

# Mundo por pedaços, parte 8: o modelo de cada peça vem de cenas glTF (a parede, a folha da porta, o caixilho...), e
# duplicate() com DUPLICATE_USE_INSTANTIATION (o padrão) monta cada pedaço instanciado de novo a partir da cena: 0,3 a
# 1,7 ms por peça no PC. Achatado (cada nó do modelo passa a ser dele mesmo, sem cena por trás), a cópia sem instanciar
# sai com os mesmos nós, nomes, posições, malhas, materiais, alcances e metas (ferramentas/testes/lotes_perto.gd confere
# nó por nó), 3 a 6 vezes mais rápida.
static func _achatar(raiz: Node) -> void:
	for d in raiz.find_children("*", "", true, false):
		d.scene_file_path = ""
		d.owner = raiz
	raiz.scene_file_path = ""
var achatar := true # (teste: false = o modelo como vem da cena, para comparar as cópias)
const COPIA_FLAGS := Node.DUPLICATE_SIGNALS | Node.DUPLICATE_GROUPS | Node.DUPLICATE_SCRIPTS

# FPS na construção (André 2026-11-07: "perdas muito grandes de FPS na vila e na hora da construção"): cada peça era um
# monte de malhas soltas (a fornalha tinha 17 caixas, a tocha 11, cada parede do kit várias), e cada malha é uma chamada
# de desenho a mais, e outra na sombra. Aqui as malhas paradas da peça viram uma malha só, com uma parte por material:
# o desenho é o mesmo (mesmos vértices, mesmos materiais), só que em bem menos chamadas. O que mexe sozinho fica solto:
# a folha da porta (abre), os pilares (escala por giro), a chama da tocha (sem sombra) e o que tiver nome em MANTER.
const MANTER := ["folha", "pilares", "chama", "bandeira", "telhado_galpao"]
# trabalho.gd guarda no aparelho os veios já juntados por esta função (veios_prontos.bin): suba JUNTAR_VERSAO quando
# ela mudar o resultado, senão os veios guardados ficam com o desenho velho
const JUNTAR_VERSAO := 1
static func juntar_malhas(raiz: Node3D) -> void:
	var grupos := {} # sombra -> {material id -> [material, Malhas.Junta]}
	var feitos := []
	for mi: MeshInstance3D in raiz.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null or mi.skin != null or not mi.visible or _dentro_de_manter(mi, raiz):
			continue
		# posição da malha em relação à raiz da peça (a raiz ainda está fora da árvore: soma os pais na mão)
		var t := mi.transform
		var p := mi.get_parent()
		var escondido := false
		while p != null and p != raiz:
			if p is Node3D:
				escondido = escondido or not (p as Node3D).visible
				t = (p as Node3D).transform * t
			p = p.get_parent()
		if escondido or p == null:
			continue # algum pai escondido: fica como está
		var sombra: int = mi.cast_shadow
		if not grupos.has(sombra):
			grupos[sombra] = {}
		for i in mi.mesh.get_surface_count():
			if mi.mesh is ArrayMesh and (mi.mesh as ArrayMesh).surface_get_primitive_type(i) != Mesh.PRIMITIVE_TRIANGLES:
				continue
			var mat: Material = mi.material_override
			if mat == null:
				mat = mi.get_surface_override_material(i)
			if mat == null:
				mat = mi.mesh.surface_get_material(i)
			var chave := mat.get_instance_id() if mat else 0
			if not grupos[sombra].has(chave):
				grupos[sombra][chave] = [mat, Malhas.Junta.new()] # sem ler da placa (malhas.gd)
			grupos[sombra][chave][1].append_from(mi.mesh, i, t)
		feitos.append(mi)
	if feitos.size() < 2:
		return # nada a ganhar
	for sombra in grupos:
		var am := ArrayMesh.new()
		for chave in grupos[sombra]:
			var g: Array = grupos[sombra][chave]
			var n0 := am.get_surface_count()
			g[1].commit(am)
			for si in range(n0, am.get_surface_count()):
				am.surface_set_material(si, g[0])
		if am.get_surface_count() == 0:
			continue
		var junto := MeshInstance3D.new()
		junto.name = "junto_%d" % sombra
		junto.mesh = am
		junto.cast_shadow = sombra
		raiz.add_child(junto)
	for mi: MeshInstance3D in feitos:
		if mi.get_child_count() == 0:
			mi.get_parent().remove_child(mi)
			mi.free()
		else:
			mi.mesh = null # tem filho (luz, outra malha solta): o nó fica, só não desenha mais

static func _dentro_de_manter(n: Node, raiz: Node) -> bool:
	while n != null and n != raiz:
		if str(n.name) in MANTER:
			return true
		n = n.get_parent()
	return false

# de longe a peça não é desenhada (como a vila em main.gd alcance_da_vila): paredes, portas, janelas e fundação até
# 100 m como as casas da vila; móveis 45 m (pequenos) ou 70 m. Perto (no terreno e na vila) nada muda.
# Baú do Clã: o baú de madeira um pouco maior, com uma faixa de pano vermelho por cima (dá para ver qual é qual)
func _modelo_bau_cla() -> Node3D:
	var raiz := _modelo_gltf("res://construcao3d/Chest_Wood.gltf", 1.08)
	var faixa := MeshInstance3D.new()
	var bx := BoxMesh.new()
	bx.size = Vector3(0.22, 0.04, 0.86)
	faixa.mesh = bx
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.62, 0.12, 0.1)
	mat.roughness = 0.85
	faixa.material_override = mat
	faixa.position = Vector3(0, 0.74, 0)
	raiz.add_child(faixa)
	return raiz

static func _alcance_peca(raiz: Node3D, k: String) -> void:
	# André 2026-11-07: apertado como a vila (era 120/90/60 m)
	var longe := 100.0 if k in ["parede", "porta", "janela", "fundacao", "telhado", "parede_pedra", "porta_pedra", "janela_pedra", "fundacao_pedra"] else 70.0
	if k in ["bau", "bau_cla", "tocha", "bigorna"]:
		longe = 45.0
	for mi: GeometryInstance3D in raiz.find_children("*", "GeometryInstance3D", true, false):
		mi.visibility_range_end = longe
		mi.visibility_range_end_margin = 8.0
		mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF

# extra: outros modelos juntos [caminho, posição, nome] (a folha da porta, o caixilho da janela)
func _modelo_gltf(caminho: String, escala: float, pos := Vector3.ZERO, extra := []) -> Node3D:
	var raiz := Node3D.new()
	for e in [[caminho, pos, ""]] + extra:
		var cena = load(e[0])
		if cena:
			var f: Node3D = cena.instantiate()
			f.scale = Vector3.ONE * escala
			f.position = e[1]
			if e[2] != "":
				f.name = e[2]
			raiz.add_child(f)
	m.pintar(raiz, false) # mesmo jeito pintado da vila (toon, sem brilho de plástico)
	return raiz

# Juntas das paredes (André 2026-11-05: "e a junta das paredes"): a parede de 2 m acaba na linha da grade, então no
# canto (e entre duas paredes) ficava uma fresta. Cada parede ganha um pilar de madeira de 36 x 36 cm em cada ponta,
# do pé ao alto, como os esteios das casas de enxaimel. Dois pilares no mesmo canto ficam um dentro do outro (na
# mesma posição; cada giro fica um tiquinho maior, para não piscar), e o pilar some junto com a parede cortada.
const PILAR := 0.36
var _mat_pilar: StandardMaterial3D
func _pilares(raiz: Node3D) -> void:
	var alto := float(D.get("casa", {}).get("parede", 3.1)) + 0.04
	var h := PILAR / 2.0
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	# madeira clara da faixa de cima da textura (v 0,02 a 0,28), com o veio correndo de pé
	for lado in [-1.0, 1.0]:
		var c := Vector3(lado * grade() / 2.0, 0, 0)
		var y0 := -0.25
		var cantos := [Vector3(-h, 0, -h), Vector3(h, 0, -h), Vector3(h, 0, h), Vector3(-h, 0, h)]
		for k in 4:
			var a: Vector3 = c + cantos[k]
			var b: Vector3 = c + cantos[(k + 1) % 4]
			var q := [[a + Vector3(0, y0, 0), Vector2(0.0, 0.02)], [b + Vector3(0, y0, 0), Vector2(0.0, 0.28)],
				[b + Vector3(0, alto, 0), Vector2(alto / 3.0, 0.28)], [a + Vector3(0, alto, 0), Vector2(alto / 3.0, 0.02)]]
			for t in [0, 2, 1, 0, 3, 2]:
				st.set_uv(q[t][1] + Vector2(k * 0.21 + lado * 0.37, 0)) # cada face pega outro pedaço do veio
				st.add_vertex(q[t][0])
		var topo := [c + Vector3(-h, alto, -h), c + Vector3(h, alto, -h), c + Vector3(h, alto, h), c + Vector3(-h, alto, h)]
		for t in [0, 1, 2, 0, 2, 3]:
			st.set_uv(Vector2(0.5 + topo[t].x * 0.3, 0.05 + (topo[t].z + h) * 0.6))
			st.add_vertex(topo[t])
	st.generate_normals()
	var mi := MeshInstance3D.new()
	mi.name = "pilares"
	mi.mesh = st.commit()
	if _mat_pilar == null: # a mesma madeira dos caibros da parede (T_WoodTrim do kit)
		_mat_pilar = StandardMaterial3D.new()
		_mat_pilar.albedo_texture = load("res://construcao3d/T_WoodTrim_BaseColor.png")
		_mat_pilar.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		_mat_pilar.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		_mat_pilar.roughness = 1.0
	mi.material_override = _mat_pilar
	raiz.add_child(mi)

# Fundação: bloco de pedra de 2 x 2 m (o topo fica 20 cm acima do chão; desce 60 cm para não flutuar em chão torto)
# com o assoalho de tábuas escuras em cima
func _modelo_fundacao(calcada := false) -> Node3D:
	var r := Node3D.new()
	_caixa(r, Vector3(2.0, 0.8, 2.0), Vector3(0, -0.2, 0), _mat_tex("stacked_stone_wall", Color("d6cec4"), 0.8))
	if calcada: # chão de pedra igual ao da forja do clã (André 2026-11-23); a de antes fica com o piso de madeira
		_caixa(r, Vector3(2.0, 0.02, 2.0), Vector3(0, 0.205, 0), _mat_pedra())
		return r
	var piso := _modelo_gltf("res://construcao3d/Floor_WoodDark.gltf", 1.0, Vector3(0, 0.205, 0))
	r.add_child(piso)
	return r

# a pedra do salão do clã (vilas.glb MI_UnevenBrick): 2 m por ladrilho, pelo mundo (as peças vizinhas continuam o desenho)
var _pedra_mat: StandardMaterial3D
var _pedra_malha: Material # o que vai na malha (Triplanar.de: o próprio _pedra_mat, ou na PowerVR o shader igual a ele)
func _mat_pedra() -> Material:
	if _pedra_mat == null:
		_pedra_mat = StandardMaterial3D.new()
		_pedra_mat.albedo_texture = load("res://vilas3d/vilas_T_UnevenBrick_BaseColor.jpg")
		_pedra_mat.uv1_triplanar = true
		_pedra_mat.uv1_world_triplanar = true
		_pedra_mat.uv1_scale = Vector3.ONE * 0.5
		_pedra_mat.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
		_pedra_mat.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		_pedra_mat.roughness = 1.0
		_pedra_malha = Triplanar.de(_pedra_mat)
	return _pedra_malha

# troca o reboco (e o tijolo da janela) da parede pela pedra do salão; a madeira e a pedra da soleira ficam
func _de_pedra(raiz: Node3D) -> Node3D:
	for mi: MeshInstance3D in raiz.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null or str(mi.get_parent().name) == "folha" or str(mi.name) == "folha":
			continue
		for i in mi.mesh.get_surface_count():
			var mt: Material = mi.mesh.surface_get_material(i)
			var nome: String = (mt.resource_name if mt else "") + " " + mi.mesh.surface_get_name(i)
			if "Plaster" in nome or "Brick" in nome:
				mi.set_surface_override_material(i, _mat_pedra())
	return raiz

# Tocha de pé: poste de madeira, suporte de ferro, chama acesa e uma luz quente sem sombra (some de longe)
# Palete de packs (André 2026-11-23: "como se fosse pallets para botar os packs em cima"): 1,6 x 1,2 m e 0,16 m de alto,
# três vigas embaixo (com os blocos) e as tábuas de cima com frestas, na madeira das outras peças. A marca pintada no
# chão em volta (a "área marcada" do armazém) contorna o grupo de paletes encostados (_marca_paletes). Os 5 packs ficam em cima (transporte.gd, PALETE.alto).
# Madeira velha (André 2026-11-27: "aspecto mais de madeira mesmo com marcas de tempo, envelhecidos"): textura própria
# palete_velho_512.jpg (ferramentas/palete/madeira-velha.py) com 8 tábuas em colunas; cada tábua do palete pega uma
# coluna inteira (_mat_palete), com pregos enferrujados em cima das 3 vigas, rachas, borda gasta e pontas sujas.
func _modelo_palete() -> Node3D:
	var r := Node3D.new()
	var escura := _mat_palete(7, 0.12, 1.6, Color("a89078"))
	for z in [-0.5, 0.0, 0.5]: # vigas de baixo, de ponta a ponta (deitadas no x: o veio corre no comprido)
		_caixa(r, Vector3(0.12, 0.04, 1.6), Vector3(0, 0.02, z), escura, Vector3(0, PI / 2, 0))
		for x in [-0.72, 0.0, 0.72]: # blocos
			_caixa(r, Vector3(0.14, 0.08, 0.14), Vector3(x, 0.08, z), _mat_palete((int(x * 10) + int(z * 10) + 20) % 7, 0.14, 1.6, Color("9a8068")))
	for i in 7: # tábuas de cima, com fresta
		var x := -0.69 + i * 0.23
		_caixa(r, Vector3(0.19, 0.035, 1.2), Vector3(x, 0.1425, 0), _mat_palete(i, 0.19, 1.2, Color("fff4e8")), Vector3(0, 0, 0.004 * (i % 3 - 1)))
	return r

# uma tábua da textura do palete (coluna 0..7) esticada na caixa de largura larg e comprimento comp (no z da caixa):
# triplanar no espaço da própria caixa, então a coluna cai certinha na tábua, sem emenda; as pontas da textura (sujas,
# com os pregos) ficam nas pontas da tábua. Material guardado: todos os paletes dividem os mesmos 15.
func _mat_palete(coluna: int, larg: float, comp: float, cor: Color) -> Material:
	var k := "palete%d_%s_%s_%s" % [coluna, larg, comp, cor.to_html()]
	if _mats.has(k):
		return _mats[k]
	var mt := StandardMaterial3D.new()
	mt.albedo_texture = load("res://construcao3d/palete_velho_512.jpg")
	mt.albedo_color = cor
	mt.uv1_triplanar = true
	mt.uv1_scale = Vector3(0.125 / larg, 2.0, 1.0 / comp)
	mt.uv1_offset = Vector3((coluna + 0.5) * 0.125, 0.0, 0.5)
	mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	mt.roughness = 1.0
	_mats[k] = Triplanar.de(mt) # na PowerVR, o shader de 1 varying igual a ele
	return _mats[k] # a marca pintada no chão é do grupo todo (_marca_paletes): encostados viram uma área só

# Mesa do Clã (André 2026-11-25: "aumentar aquela mesa ali do clã... bastante, pra que dê um clã inteiro"; "3 de um lado,
# 3 do outro e a cabeceira"): tampo de tábuas grossas de 3,6 x 1,1 m em cavaletes, um banco comprido de cada lado (3
# lugares) e uma cadeira de espaldar em cada cabeceira (a do líder em +x, com o pano do clã). Os lugares batem com
# JANTAR.lugares (shared/dados.js): lados em z = ±1,0, cabeceiras em x = ±2,35. Assento a MESA_ASSENTO m (a pose
# kk_sentado do KayKit apoia o quadril aí). Caminho de mesa vermelho com borda dourada e dois castiçais.
const MESA_ASSENTO := 0.46
const MESA_TAMPO := 0.78
# Galpão do Clã (André 2026-11-30, fase 5b): 6 x 8 m, simples e bonito com poucos triângulos: piso de laje, paredes de pedra
# empilhada com cantos e vigas de madeira, porta de 2,4 m na frente (+z) e telhado de duas águas (o nó "telhado_galpao" fica solto
# de juntar_malhas e some quando o herói está dentro: _galpoes_visiveis). As paredes sólidas são os círculos de CONSTRUCOES.galpao.
func _modelo_galpao() -> Node3D:
	return _modelo_hall(10.0, 13.0, 4.0, 4.0)

# o galpão de pedra de entrar: paredes de pedra, vão da frente SEM porta, piso de tábuas e telhado que some quando o herói
# entra (nó "telhado_galpao")
const PISO_SALAO := 0.04 # o topo das tábuas do piso acima do chão
func _modelo_hall(W: float, D: float, H: float, V: float) -> Node3D:
	var r := Node3D.new()
	var pedra: Material = _mat_pedra() # a mesma pedra das paredes das cidades (vilas.glb)
	var laje := _mat_tex("stacked_stone_wall", Color("a79d92"), 0.9)
	var madeira := _mat_tex("medieval_wood", Color("8a6446"), 1.0)
	var escura := _mat_tex("medieval_wood", Color("5a3f2b"), 1.0)
	var telha := _mat_cor(Color("6b4a3a"))
	var piso_b := _mat_tex("medieval_wood", Color("a07850"), 1.0)
	var E := 0.4 # V = vão da frente, sem porta (André 2026-12-01: "um galpão gigante sem porta")
	var lado := (W - V) / 2.0
	# piso de tábuas de madeira (André 2026-11-30: nada de grama no chão): laje grossa, sobe um pouco acima do terreno
	# e desce abaixo dele, para o capim não aparecer nas ondulações; tábuas ao longo, em dois tons
	_caixa(r, Vector3(W - 0.1, 0.5, D - 0.1), Vector3(0, -0.4, 0), laje) # base de pedra por baixo (o piso fica rente ao chão: PISO_SALAO)
	var tabuas := int(W * 1.4)
	for i in tabuas:
		var tom: Material = madeira if i % 2 == 0 else piso_b
		_caixa(r, Vector3((W - 0.3) / tabuas - 0.012, 0.06, D - 0.3), Vector3(-(W - 0.3) / 2.0 + (i + 0.5) * (W - 0.3) / tabuas, PISO_SALAO - 0.03, 0), tom)
	_caixa(r, Vector3(W, H, E), Vector3(0, H / 2.0, -D / 2.0 + E / 2.0), pedra) # fundo
	for sx in [-1.0, 1.0]:
		_caixa(r, Vector3(E, H, D), Vector3(sx * (W / 2.0 - E / 2.0), H / 2.0, 0), pedra) # laterais
	for sx in [-1.0, 1.0]:
		_caixa(r, Vector3(lado, H, E), Vector3(sx * (V / 2.0 + lado / 2.0), H / 2.0, D / 2.0 - E / 2.0), pedra) # frente, dos dois lados do vão
	_caixa(r, Vector3(V + 0.8, 0.7, E), Vector3(0, H - 0.35, D / 2.0 - E / 2.0), pedra) # verga
	for sx in [-1.0, 1.0]: # pilares do vão e vigas de canto
		_caixa(r, Vector3(0.4, H - 0.7, 0.4), Vector3(sx * (V / 2.0 + 0.2), (H - 0.7) / 2.0, D / 2.0 - 0.2), escura)
		for sz in [-1.0, 1.0]:
			_caixa(r, Vector3(0.4, H + 0.1, 0.4), Vector3(sx * (W / 2.0 - 0.15), (H + 0.1) / 2.0, sz * (D / 2.0 - 0.15)), escura)
	_caixa(r, Vector3(V + 1.2, 0.22, 0.4), Vector3(0, H - 0.8, D / 2.0 - 0.1), escura) # viga sobre o vão
	for sx in [-1.0, 1.0]: # viga ao longo, no alto das laterais
		_caixa(r, Vector3(0.32, 0.26, D), Vector3(sx * (W / 2.0 - 0.16), H + 0.05, 0), madeira)
	# empena (triângulo de pedra) na frente e no fundo, em degraus
	for sz in [-1.0, 1.0]:
		var z: float = sz * (D / 2.0 - E / 2.0)
		for k in 4:
			_caixa(r, Vector3(W - 0.8 - 2.0 * k, 0.6, E), Vector3(0, H + 0.3 + 0.6 * k, z), pedra)
		# o triângulo de pedra até a cumeeira (André 2026-12-01: "o telhado tá faltando um pouco de pedra ali, no final")
		var sobe := (W / 2.0 + 0.5) * tan(0.45) + 0.1 # a altura da cumeeira acima das paredes (a mesma do telhado logo abaixo)
		var tri := MeshInstance3D.new()
		var pm := PrismMesh.new()
		pm.size = Vector3(W - 0.1, sobe, E)
		tri.mesh = pm
		tri.material_override = pedra
		tri.position = Vector3(0, H + sobe / 2.0, z)
		tri.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		r.add_child(tri)
	# telhado de duas águas: um nó só, que some quando o herói entra
	var tel := Node3D.new()
	tel.name = "telhado_galpao"
	var ang := 0.45
	var comp := (W / 2.0 + 0.5) / cos(ang)
	for sx in [-1.0, 1.0]:
		var laje_t := _caixa(tel, Vector3(comp, 0.18, D + 0.9), Vector3(sx * (W / 4.0 + 0.25), H + comp / 2.0 * sin(ang) + 0.1, 0), telha, Vector3(0, 0, -sx * ang))
		laje_t.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	_caixa(tel, Vector3(0.34, 0.22, D + 1.0), Vector3(0, H + comp * sin(ang) + 0.2, 0), escura) # cumeeira
	r.add_child(tel)
	return r

func _modelo_mesa_cla() -> Node3D:
	var r := Node3D.new()
	var madeira := _mat_tex("medieval_wood", Color("8a6446"), 1.0)
	var escura := _mat_tex("medieval_wood", Color("5a3f2b"), 1.0)
	var pano := _mat_cor(Color(0.55, 0.1, 0.08))
	var ouro := _mat_cor(Color(0.85, 0.66, 0.25))
	var ferro := _mat_cor(Color(0.16, 0.15, 0.14))
	# tampo: 5 tábuas ao comprido, com fresta, em duas travessas
	for i in 5:
		var z := -0.44 + i * 0.22
		_caixa(r, Vector3(3.6, 0.07, 0.205), Vector3(0, MESA_TAMPO - 0.035, z), madeira, Vector3(0.0, 0.0, 0.003 * (i % 3 - 1)))
	for x in [-1.45, 0.0, 1.45]:
		_caixa(r, Vector3(0.12, 0.08, 1.0), Vector3(x, MESA_TAMPO - 0.11, 0), escura)
	# cavaletes em X nas duas pontas e uma viga no meio, embaixo
	for x in [-1.45, 1.45]:
		for lado in [-1.0, 1.0]:
			_caixa(r, Vector3(0.09, 0.86, 0.09), Vector3(x, (MESA_TAMPO - 0.14) / 2.0, 0), escura, Vector3(lado * 0.62, 0, 0))
		_caixa(r, Vector3(0.1, 0.07, 0.9), Vector3(x, 0.04, 0), escura)
	_caixa(r, Vector3(2.9, 0.1, 0.1), Vector3(0, 0.3, 0), escura)
	# caminho de mesa do clã: vermelho com a borda dourada, caindo um pouco nas cabeceiras
	_caixa(r, Vector3(3.9, 0.012, 0.42), Vector3(0, MESA_TAMPO + 0.006, 0), pano)
	for z in [-0.22, 0.22]:
		_caixa(r, Vector3(3.9, 0.014, 0.03), Vector3(0, MESA_TAMPO + 0.008, z), ouro)
	for x in [-1.95, 1.95]:
		_caixa(r, Vector3(0.012, 0.22, 0.42), Vector3(x, MESA_TAMPO - 0.1, 0), pano)
	# bancos compridos (3 lugares cada): assento de duas tábuas e três pés de cada lado
	for lz in [-1.0, 1.0]:
		var z: float = lz * 1.02
		for k in 2:
			_caixa(r, Vector3(3.2, 0.05, 0.17), Vector3(0, MESA_ASSENTO - 0.025, z + (k - 0.5) * 0.18), madeira)
		for x in [-1.45, 0.0, 1.45]:
			for dz in [-0.13, 0.13]:
				_caixa(r, Vector3(0.07, MESA_ASSENTO - 0.05, 0.07), Vector3(x, (MESA_ASSENTO - 0.05) / 2.0, z + dz), escura)
		_caixa(r, Vector3(3.0, 0.06, 0.05), Vector3(0, 0.14, z), escura)
	# cadeiras das cabeceiras (espaldar alto; a do líder, em +x, com o pano do clã e o friso dourado)
	for sx in [1.0, -1.0]:
		var cx: float = sx * 2.4
		_caixa(r, Vector3(0.46, 0.06, 0.5), Vector3(cx, MESA_ASSENTO - 0.03, 0), madeira)
		for p in [Vector2(-0.2, -0.21), Vector2(-0.2, 0.21), Vector2(0.2, -0.21), Vector2(0.2, 0.21)]:
			_caixa(r, Vector3(0.06, MESA_ASSENTO - 0.06, 0.06), Vector3(cx + p.x, (MESA_ASSENTO - 0.06) / 2.0, p.y), escura)
		var alto := 1.25 if sx > 0.0 else 1.0
		for dz in [-0.22, 0.22]:
			_caixa(r, Vector3(0.07, alto - MESA_ASSENTO, 0.07), Vector3(cx + sx * 0.21, MESA_ASSENTO + (alto - MESA_ASSENTO) / 2.0, dz), escura)
		for k in 3:
			_caixa(r, Vector3(0.04, 0.07, 0.42), Vector3(cx + sx * 0.21, MESA_ASSENTO + 0.18 + k * (alto - MESA_ASSENTO - 0.2) / 2.0, 0), madeira)
		if sx > 0.0:
			_caixa(r, Vector3(0.015, 0.5, 0.3), Vector3(cx + sx * 0.18, alto - 0.33, 0), pano)
			_caixa(r, Vector3(0.017, 0.05, 0.3), Vector3(cx + sx * 0.18, alto - 0.07, 0), ouro)
			_caixa(r, Vector3(0.08, 0.08, 0.08), Vector3(cx + sx * 0.21, alto + 0.04, -0.22), ouro)
			_caixa(r, Vector3(0.08, 0.08, 0.08), Vector3(cx + sx * 0.21, alto + 0.04, 0.22), ouro)
	# dois castiçais de ferro com vela (a chama brilha; sem luz, pelo FPS)
	for x in [-0.8, 0.8]:
		_caixa(r, Vector3(0.12, 0.02, 0.12), Vector3(x, MESA_TAMPO + 0.02, 0), ferro)
		_caixa(r, Vector3(0.03, 0.14, 0.03), Vector3(x, MESA_TAMPO + 0.09, 0), ferro)
		_caixa(r, Vector3(0.05, 0.12, 0.05), Vector3(x, MESA_TAMPO + 0.22, 0), _mat_cor(Color(0.95, 0.92, 0.82)))
		var ch := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 0.025
		sm.height = 0.07
		sm.radial_segments = 6
		sm.rings = 3
		ch.mesh = sm
		ch.material_override = _mat_cor(Color(1.0, 0.72, 0.3), 3.0)
		ch.position = Vector3(x, MESA_TAMPO + 0.31, 0)
		ch.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		ch.name = "chama"
		r.add_child(ch)
	return r

# A Taverna (André 2026-12-21: "várias mesinhas pequenas de bar no lugar da mesa de palácio"; 2026-12-23: "coloca uns
# banquinhos no balcão... a gente sentasse todo mundo junto"): 4 mesinhas redondas de tábua num pé só, com 2 banquinhos
# redondos cada (um de cada lado em x), e 6 banquinhos altos na frente do balcão (o clã inteiro janta junto ali). As
# posições batem com JANTAR.bar (shared/dados.js; o jantar.gd lê daqui); mesinha e banquinho nas alturas da Mesa do Clã
# (MESA_TAMPO, MESA_ASSENTO), banquinho do balcão em BALCAO_ASSENTO (o balcão tem BALCAO_TAMPO de altura).
const BAR_RAIO := 0.42
const MESAS_BAR := [Vector2(1.55, 1.3), Vector2(-1.55, 1.3), Vector2(1.55, -0.9), Vector2(-1.55, -0.9)] # JANTAR.bar.mesas
const BAR_SIT := 0.8 # JANTAR.bar.sitBar: do meio da mesinha ao banquinho (em x)
const BALCAO_Z := -2.45 # JANTAR.bar.balcao.z
const BALCAO_X := [-1.35, -0.65, 0.05, 0.75, 1.45, 2.15] # JANTAR.bar.balcao.x
const BALCAO_ASSENTO := 0.74
const BALCAO_TAMPO := 1.1 # o balcão do dentro_taverna (shared/vilas.js interiorTaverna)
func _modelo_mesas_bar() -> Node3D:
	var r := Node3D.new()
	var madeira := _mat_tex("medieval_wood", Color("8a6446"), 1.0)
	var escura := _mat_tex("medieval_wood", Color("5a3f2b"), 1.0)
	var ferro := _mat_cor(Color(0.16, 0.15, 0.14))
	var vela := _mat_cor(Color(0.95, 0.92, 0.82))
	var fogo := _mat_cor(Color(1.0, 0.72, 0.3), 3.0)
	var n := 0
	for c in MESAS_BAR:
		var m := Vector3(c.x, 0.0, c.y)
		var giro := 0.35 * float(n % 3 - 1) # cada mesinha um pouco girada: não fica com cara de fila
		n += 1
		# tampo redondo com aro de ferro, pé central grosso e cruz de pés no chão
		_cil(r, BAR_RAIO, 0.06, m + Vector3(0, MESA_TAMPO - 0.03, 0), madeira, 14)
		_cil(r, BAR_RAIO + 0.012, 0.025, m + Vector3(0, MESA_TAMPO - 0.045, 0), ferro, 14)
		_cil(r, 0.06, MESA_TAMPO - 0.06, m + Vector3(0, (MESA_TAMPO - 0.06) / 2.0, 0), escura, 8)
		for k in 2:
			_caixa(r, Vector3(0.62, 0.06, 0.08), m + Vector3(0, 0.03, 0), escura, Vector3(0, giro + k * PI / 2.0, 0))
		# no meio, uma vela num pires de ferro (a chama brilha; sem luz, pelo FPS)
		var pv := m + Vector3(-0.05, 0, 0.1)
		_cil(r, 0.05, 0.015, pv + Vector3(0, MESA_TAMPO + 0.008, 0), ferro, 8)
		_cil(r, 0.022, 0.1, pv + Vector3(0, MESA_TAMPO + 0.065, 0), vela, 6)
		_chama_vela(r, pv + Vector3(0, MESA_TAMPO + 0.14, 0), fogo)
		# os 2 banquinhos: assento redondo e 3 pés abertos
		for lado in [-1.0, 1.0]:
			_banquinho(r, m + Vector3(lado * BAR_SIT, 0, 0), MESA_ASSENTO, 0.19, giro, madeira, escura)
	# os banquinhos altos do balcão: assento redondo, 4 pés e o aro de descansar os pés
	for x in BALCAO_X:
		_banquinho(r, Vector3(x, 0, BALCAO_Z), BALCAO_ASSENTO, 0.17, 0.3 * float(int(x * 10.0) % 3), madeira, escura, ferro)
	return r

func _banquinho(r: Node3D, b: Vector3, alto: float, raio: float, giro: float, madeira: Material, escura: Material, aro: Material = null) -> void:
	_cil(r, raio, 0.05, b + Vector3(0, alto - 0.025, 0), madeira, 10)
	var pes := 4 if aro != null else 3
	var abre := 0.1 if aro != null else 0.12
	for i in pes:
		var a := giro + i * TAU / float(pes)
		_caixa(r, Vector3(0.045, alto - 0.04, 0.045), b + Vector3(cos(a) * abre, (alto - 0.04) / 2.0, sin(a) * abre), escura, Vector3(sin(a) * 0.1, 0, -cos(a) * 0.1))
	if aro != null:
		var anel := MeshInstance3D.new()
		var tm := TorusMesh.new()
		tm.inner_radius = abre + 0.005
		tm.outer_radius = abre + 0.03
		tm.rings = 10
		tm.ring_segments = 4
		anel.mesh = tm
		anel.material_override = aro
		anel.position = b + Vector3(0, 0.28, 0)
		r.add_child(anel)

func _chama_vela(r: Node3D, pos: Vector3, fogo: Material) -> void:
	var ch := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.02
	sm.height = 0.06
	sm.radial_segments = 6
	sm.rings = 3
	ch.mesh = sm
	ch.material_override = fogo
	ch.position = pos
	ch.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ch.name = "chama"
	r.add_child(ch)

func _cil(pai: Node3D, raio: float, alto: float, pos: Vector3, mat: Material, lados := 10) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = raio
	cm.bottom_radius = raio
	cm.height = alto
	cm.radial_segments = lados
	cm.rings = 1
	mi.mesh = cm
	mi.material_override = mat
	mi.position = pos
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	pai.add_child(mi)
	return mi

func _modelo_tocha() -> Node3D:
	var r := Node3D.new()
	var madeira := _mat_tex("medieval_wood", Color("8a6a4a"), 2.0)
	var ferro := _mat_cor(Color(0.16, 0.15, 0.15))
	_caixa(r, Vector3(0.1, 1.5, 0.1), Vector3(0, 0.75, 0), madeira)
	_caixa(r, Vector3(0.24, 0.08, 0.24), Vector3(0, 0.04, 0), madeira)
	_caixa(r, Vector3(0.18, 0.05, 0.18), Vector3(0, 1.5, 0), ferro)
	for i in 4:
		var a := i * PI / 2.0
		_caixa(r, Vector3(0.025, 0.2, 0.025), Vector3(cos(a) * 0.08, 1.6, sin(a) * 0.08), ferro)
	for c in [[Color(1.0, 0.45, 0.12), 2.8, 0.13, 0.26, 1.64], [Color(1.0, 0.82, 0.35), 3.2, 0.07, 0.16, 1.62]]:
		var mi := MeshInstance3D.new()
		var s := SphereMesh.new()
		s.radius = c[2]
		s.height = c[3]
		s.radial_segments = 8
		s.rings = 4
		mi.mesh = s
		mi.material_override = _mat_cor(c[0], c[1])
		mi.position = Vector3(0, c[4], 0)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.name = "chama"
		r.add_child(mi)
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.68, 0.36)
	luz.light_energy = 1.6
	luz.omni_range = 6.0
	luz.shadow_enabled = false
	luz.distance_fade_enabled = true
	luz.distance_fade_begin = 22.0
	luz.distance_fade_length = 6.0
	luz.position = Vector3(0, 1.75, 0)
	r.add_child(luz)
	return r

# telhado sozinho (um quadrado), para o fantasma; os de verdade são montados por terreno (_refazer_telhado)
func _modelo_telhado_um() -> Node3D:
	var r := Node3D.new()
	var mi := MeshInstance3D.new()
	mi.mesh = _malha_rampas(m.terreno.rampas_telhado([[0.0, 0.0, 0]], grade(), _telha_sobe()), 0.0) # rampa subindo para +z (o Girar vira o nó)
	r.add_child(mi)
	return r

# material com textura de verdade (mesmas da vila), em coordenadas do mundo para não esticar
func _mat_tex(nome: String, cor: Color, escala := 1.0) -> Material:
	var k := nome + cor.to_html()
	if _mats.has(k):
		return _mats[k]
	var mt := StandardMaterial3D.new()
	mt.albedo_texture = load("res://construcao3d/%s_diff_1k.jpg" % nome)
	mt.albedo_color = cor
	mt.uv1_triplanar = true
	mt.uv1_world_triplanar = true
	mt.uv1_scale = Vector3.ONE * escala
	mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	mt.roughness = 1.0
	_mats[k] = Triplanar.de(mt) # na PowerVR, o shader de 1 varying igual a ele
	return _mats[k]

func _mat_cor(cor: Color, brilho := 0.0) -> StandardMaterial3D:
	var k := cor.to_html() + str(brilho)
	if _mats.has(k):
		return _mats[k]
	var mt := StandardMaterial3D.new()
	mt.albedo_color = cor
	mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	mt.roughness = 1.0
	if brilho > 0.0:
		mt.emission_enabled = true
		mt.emission = cor
		mt.emission_energy_multiplier = brilho
	_mats[k] = mt
	return mt

func _caixa(pai: Node3D, tam: Vector3, pos: Vector3, mat: Material, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = tam
	mi.mesh = bm
	mi.material_override = mat
	mi.position = pos
	mi.rotation = rot
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	pai.add_child(mi)
	return mi

# Chama que mexe (fogão e fornalha, 2026-11-07): um cone com o shader chama_fogo. Fica solta (nome "chama" em MANTER),
# sem sombra; cada cone tem sua fase para não mexerem juntos.
var _shader_chama: Shader
func _chama(pai: Node3D, base: Color, ponta: Color, raio: float, altura: float, pos: Vector3) -> MeshInstance3D:
	if _shader_chama == null:
		_shader_chama = load("res://chama_fogo.gdshader")
	var mi := MeshInstance3D.new()
	var cn := CylinderMesh.new()
	cn.top_radius = 0.0
	cn.bottom_radius = raio
	cn.height = altura
	cn.radial_segments = 8
	cn.rings = 3 # anéis no meio para a chama poder dobrar
	mi.mesh = cn
	var mt := ShaderMaterial.new()
	mt.shader = _shader_chama
	mt.set_shader_parameter("cor_base", base)
	mt.set_shader_parameter("cor_ponta", ponta)
	mt.set_shader_parameter("altura", altura)
	mt.set_shader_parameter("fase", pai.get_child_count() * 1.9)
	mi.material_override = mt
	mi.position = pos
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.name = "chama"
	pai.add_child(mi)
	return mi

# Fornalha: bloco de pedra com a boca acesa (brasa), grelha de ferro e chaminé atrás (como a forja do Tomás)
func _modelo_fornalha() -> Node3D:
	var r := Node3D.new()
	var pedra := _mat_tex("stacked_stone_wall", Color("cfc6bc"), 1.4)
	var escuro := _mat_cor(Color(0.09, 0.07, 0.06))
	var brasa := _mat_cor(Color(1.0, 0.42, 0.12), 2.6)
	var ferro := _mat_cor(Color(0.2, 0.2, 0.22))
	_caixa(r, Vector3(1.36, 0.82, 1.1), Vector3(0, 0.41, 0), pedra)
	_caixa(r, Vector3(1.2, 0.2, 0.96), Vector3(0, 0.92, -0.02), pedra)
	_caixa(r, Vector3(1.04, 0.14, 0.8), Vector3(0, 1.09, -0.04), pedra)
	# boca: buraco escuro com a brasa no fundo e a grelha na frente
	_caixa(r, Vector3(0.56, 0.4, 0.05), Vector3(0, 0.46, 0.53), escuro)
	# o fogo (brasa e chamas) fica num nó solto "chama" (MANTER): só acende enquanto a fornalha trabalha (_fogo_fornalhas)
	var fogo := Node3D.new()
	fogo.name = "chama"
	r.add_child(fogo)
	_caixa(fogo, Vector3(0.46, 0.08, 0.04), Vector3(0, 0.3, 0.55), brasa)
	_caixa(fogo, Vector3(0.36, 0.12, 0.04), Vector3(0, 0.38, 0.552), _mat_cor(Color(1.0, 0.62, 0.2), 1.8))
	for i in 4:
		_caixa(r, Vector3(0.025, 0.4, 0.025), Vector3(-0.2 + i * 0.133, 0.46, 0.575), ferro)
	# (2026-11-07) chamas achatadas atrás da grelha, mexendo como as do fogão
	for c in [[0.0, 0.07, 0.22], [-0.13, 0.05, 0.15], [0.13, 0.05, 0.17]]:
		var ch := _chama(fogo, Color(1.0, 0.42, 0.12), Color(1.0, 0.85, 0.4), c[1], c[2], Vector3(c[0], 0.33 + c[2] / 2.0, 0.578))
		ch.scale = Vector3(1.0, 1.0, 0.12)
	_caixa(r, Vector3(0.64, 0.06, 0.08), Vector3(0, 0.69, 0.56), pedra)
	# chaminé
	_caixa(r, Vector3(0.44, 1.25, 0.42), Vector3(0, 1.62, -0.3), pedra)
	_caixa(r, Vector3(0.52, 0.08, 0.5), Vector3(0, 2.27, -0.3), pedra)
	_caixa(r, Vector3(0.22, 0.02, 0.2), Vector3(0, 2.32, -0.3), escuro)
	return r

# Fogão (2026-11-07): a fogueira de pedra da mata (Poly Haven stone_fire_pit, CC0), lenha acesa no meio, tripé de
# ferro e o caldeirão com o ensopado em cima; luz quente sem sombra que some de longe (como a tocha)
func _modelo_fogao() -> Node3D:
	var r := _modelo_gltf("res://cenario3d/fogueira.glb", 0.95, Vector3(0, 0.18, 0))
	var madeira := _mat_tex("medieval_wood", Color("6a4a32"), 2.0)
	var ferro := _mat_cor(Color(0.13, 0.12, 0.12))
	var brasa := _mat_cor(Color(1.0, 0.42, 0.12), 2.6)
	for i in 4: # lenha cruzada dentro da roda de pedra
		var a := i * PI / 4.0
		_caixa(r, Vector3(0.62, 0.09, 0.09), Vector3(0, 0.12 + i * 0.03, 0), madeira, Vector3(0, a, 0.12 if i % 2 == 0 else -0.12))
	_caixa(r, Vector3(0.42, 0.04, 0.42), Vector3(0, 0.1, 0), brasa)
	# chamas em ponta (cones) saindo da lenha: uma laranja grande e três amarelas menores em volta
	# (2026-11-07) as chamas mexem: shader chama_fogo estica, encolhe e balança a ponta (só na placa de vídeo)
	for c in [[Color(1.0, 0.45, 0.12), Color(1.0, 0.8, 0.3), 0.16, 0.42, Vector2.ZERO], [Color(1.0, 0.7, 0.25), Color(1.0, 0.9, 0.5), 0.08, 0.26, Vector2(0.09, 0.05)],
			[Color(1.0, 0.7, 0.25), Color(1.0, 0.9, 0.5), 0.07, 0.22, Vector2(-0.08, 0.06)], [Color(1.0, 0.55, 0.18), Color(1.0, 0.85, 0.4), 0.08, 0.28, Vector2(0.0, -0.1)]]:
		_chama(r, c[0], c[1], c[2], c[3], Vector3(c[4].x, 0.16 + c[3] / 2.0, c[4].y))
	# tripé: três pernas de ferro inclinadas que se encontram em cima, a corrente e o caldeirão
	for i in 3:
		var a := i * TAU / 3.0
		var pe := Vector3(cos(a) * 0.62, 0.0, sin(a) * 0.62)
		var topo := Vector3(0, 1.32, 0)
		var meio := (pe + topo) / 2.0
		var mi := _caixa(r, Vector3(0.04, pe.distance_to(topo), 0.04), meio, ferro)
		mi.look_at_from_position(meio, topo, Vector3(1, 0, 0) if absf(pe.x) < 0.01 else Vector3(0, 0, 1))
		mi.rotate_object_local(Vector3.RIGHT, PI / 2.0)
	_caixa(r, Vector3(0.02, 0.36, 0.02), Vector3(0, 1.14, 0), ferro)
	var cal := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.27
	cm.bottom_radius = 0.2
	cm.height = 0.32
	cm.radial_segments = 16
	cal.mesh = cm
	cal.material_override = ferro
	cal.position = Vector3(0, 0.8, 0)
	r.add_child(cal)
	var borda := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 0.25
	tm.outer_radius = 0.3
	tm.rings = 16
	tm.ring_segments = 6
	borda.mesh = tm
	borda.material_override = ferro
	borda.position = Vector3(0, 0.96, 0)
	r.add_child(borda)
	var sopa := MeshInstance3D.new()
	var dm := CylinderMesh.new()
	dm.top_radius = 0.25
	dm.bottom_radius = 0.25
	dm.height = 0.02
	sopa.mesh = dm
	sopa.material_override = _mat_cor(Color("a0582a"), 0.25)
	sopa.position = Vector3(0, 0.93, 0)
	r.add_child(sopa)
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.66, 0.34)
	luz.light_energy = 0.9
	luz.omni_range = 4.5
	luz.shadow_enabled = false
	luz.distance_fade_enabled = true
	luz.distance_fade_begin = 22.0
	luz.distance_fade_length = 6.0
	luz.position = Vector3(0, 0.6, 0)
	r.add_child(luz)
	return r

func _mat_fantasma(cor: Color) -> StandardMaterial3D:
	var mt := StandardMaterial3D.new()
	mt.albedo_color = cor
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mt.no_depth_test = false
	mt.cull_mode = BaseMaterial3D.CULL_DISABLED
	return mt

# a peça na tela (o nó dela dentro do terreno); sem modelo ou telhado (um só por terreno, _refazer_telhado): nada
func _por_no(p: Dictionary, L: Dictionary) -> void:
	if not _modelos.has(p.k) or p.k == "telhado" or (p.get("no") != null and is_instance_valid(p.no)):
		return
	p.no = _copia(p.k)
	p.no.position = Vector3(p.x, _y_peca(p), p.z)
	p.no.rotation.y = p.r * PI / 2.0
	var pil = p.no.get_node_or_null("pilares")
	if pil: # dois pilares no mesmo canto: cada giro um tiquinho maior, para um cobrir o outro sem piscar
		pil.scale = Vector3(1.0 + 0.012 * p.r, 1.0 + 0.003 * p.r, 1.0 + 0.012 * p.r)
	L.raiz.add_child(p.no)

# ---------- mundo por pedaços, parte 8 (2026-12-16, preparando o mapa 2x) ----------
# As peças dos terrenos e das bases dos clãs (paredes, portas, baús, fornalhas...: milhares no mundo todo, todas com nó
# desde a entrada) só têm nó com a câmera perto. Os dados (L.pecas: id, k, x, z, r) continuam todos aqui como antes:
# batida (sólidos), pisos, telhado, horta, paletes, botões e o que o servidor manda não mudam. A peça mais longe que
# aparece é a parede (alcance 100 m + margem 8, _alcance_peca, medido do centro dela); a caixa das peças do terreno
# (_cx_pecas, com 4 m de folga) dá a distância:
# - a menos de LOTE_JA m: o terreno acorda na hora (entrada, teleporte);
# - a menos de LOTE_CRIA m: entra na fila, LOTE_QUADRO_US por quadro (no mínimo uma peça);
# - passando de LOTE_SOLTA m: as peças saem da tela (os dados ficam). Peça nova num terreno dormindo só ganha nó
#   quando ele acorda.
const LOTE_JA := 125.0
const LOTE_CRIA := 200.0
const LOTE_SOLTA := 260.0
const LOTE_QUADRO_US := 1000
const LOTE_OLHAR_S := 0.25
var pedacos_lotes := true # (teste: false = todas as peças com nó, como antes)
var _lotes_fila: Array = [] # ids de terreno acordando, do mais perto ao mais longe
var _lotes_t := 0.0
var _lotes_ultima := Vector3(INF, INF, INF)
var n_lotes_ja := 0 # terrenos que acordaram na hora (testes)

static func _caixa_pecas(pecas: Array) -> Rect2:
	var r := Rect2()
	var primeira := true
	for p in pecas:
		var q := Rect2(float(p.x) - 4.0, float(p.z) - 4.0, 8.0, 8.0)
		r = q if primeira else r.merge(q)
		primeira = false
	return r

func _dist_lote(L: Dictionary, p: Vector3) -> float:
	var r: Rect2 = L.get("_cx_pecas", Rect2())
	if r.size == Vector2.ZERO:
		return INF # sem peça: nada para pôr na tela
	var c := Vector2(clampf(p.x, r.position.x, r.end.x), clampf(p.z, r.position.y, r.end.y))
	return c.distance_to(Vector2(p.x, p.z))

# distância do terreno ao destino do teleporte marcado (destino_previo.gd); INF sem destino
const DestinoPrevio = preload("res://destino_previo.gd")
func _dist_lote_destino(L: Dictionary) -> float:
	var dp = DestinoPrevio.ponto()
	return INF if dp == null else _dist_lote(L, dp)

# de onde o mundo é visto: a câmera (ou o herói, antes dela)
func _pos_olhar() -> Vector3:
	if m.get("camera") != null and is_instance_valid(m.camera) and m.camera.is_inside_tree():
		return m.camera.global_position
	if m.get("heroi") != null and is_instance_valid(m.heroi):
		return m.heroi.position
	return Vector3.ZERO

# um quadro com a câmera em p (também usado pelo teste ferramentas/testes/lotes_perto.gd)
func passo_lotes(p: Vector3, dt: float) -> void:
	if not pedacos_lotes:
		return
	_lotes_t -= dt
	if _lotes_t <= 0.0 or Vector2(p.x - _lotes_ultima.x, p.z - _lotes_ultima.z).length() > 25.0:
		_lotes_t = LOTE_OLHAR_S
		olhar_lotes(p)
	_acordar_fila(p)

func olhar_lotes(p: Vector3) -> void:
	_lotes_ultima = p
	var novos: Array = []
	for id in lotes:
		var L: Dictionary = lotes[id]
		var d := _dist_lote(L, p)
		var dd := _dist_lote_destino(L) # teleporte a caminho (destino_previo.gd): acorda antes, pela fila
		if L.get("vivo", true):
			if d > LOTE_SOLTA and dd >= LOTE_JA + DestinoPrevio.MARGEM:
				_dormir_lote(L)
		elif d < LOTE_JA:
			_acordar_lote(L)
			n_lotes_ja += 1
		elif (d < LOTE_CRIA or dd < LOTE_JA + DestinoPrevio.MARGEM) and not L.get("_na_fila", false):
			novos.append([minf(d, dd), id])
	if not novos.is_empty():
		novos.sort_custom(func(a, b): return a[0] < b[0])
		for x in novos:
			lotes[x[1]]._na_fila = true
			_lotes_fila.append(x[1])

func _acordar_fila(p: Vector3) -> void:
	if _lotes_fila.is_empty():
		return
	var t0 := Time.get_ticks_usec()
	var feitas := 0
	while not _lotes_fila.is_empty():
		var L = lotes.get(_lotes_fila[0])
		if L == null or L.get("vivo", true) or (_dist_lote(L, p) > LOTE_CRIA and _dist_lote_destino(L) >= LOTE_JA + DestinoPrevio.MARGEM):
			if L != null:
				L._na_fila = false
			_lotes_fila.pop_front() # saiu, já acordou, ou a câmera foi embora
			continue
		for q in L.pecas: # peça por peça, com o tempo do quadro
			if feitas > 0 and Time.get_ticks_usec() - t0 >= LOTE_QUADRO_US:
				return
			if _modelos.has(q.k) and q.k != "telhado" and q.get("no") == null:
				_por_no(q, L)
				feitas += 1
		_lotes_fila.pop_front()
		L._na_fila = false
		_acordar_lote(L) # o que faltou (nada) e o resto: nomes dos baús, portas, fogo
		if feitas > 0 and Time.get_ticks_usec() - t0 >= LOTE_QUADRO_US:
			return

func _acordar_lote(L: Dictionary) -> void:
	L.vivo = true
	for q in L.pecas:
		_por_no(q, L)
	_rotulos_bau(L)
	_pede.portas = true # as folhas das portas novas (_achar_portas: no fim da lista ou aos poucos)
	_fogo_no_fim_do_quadro()

func _dormir_lote(L: Dictionary) -> void:
	L.vivo = false
	for q in L.pecas:
		var no = q.get("no")
		if no != null and is_instance_valid(no):
			no.queue_free()
		q.erase("no")
	_pede.portas = true

func _copia(k: String) -> Node3D:
	var n: Node3D = _modelos[k].duplicate(COPIA_FLAGS if achatar else Node.DUPLICATE_DEFAULT) # (achatado: _achatar)
	n.visible = true
	return n

# ---------- estações públicas da vila (André 2026-11-11: "não criar no próprio NPC, que tá esquisito") ----------
# O Tomás e a Rosa não criam mais: o herói cria na bigorna e no forninho da ferraria e na bancada ao lado da Rosa
# (shared/dados.js ESTACOES_PUBLICAS, mundo.json "estacoes"). Funcionam como as peças do terreno: o botão da estação
# aparece perto, toca e o herói vai até o lado. A bigorna já é desenhada com a ferraria (desenho: false).
var publicas: Array = []

func _estacoes_publicas() -> void:
	publicas = []
	for e in m.mundo.get("estacoes", []):
		var p := {"id": str(e.id), "k": str(e.k), "x": float(e.x), "z": float(e.z), "ry": float(e.get("ry", 0.0)), "r": 0,
			"nome": str(e.get("nome", "")), "npc": str(e.get("npc", "")), "publica": true}
		publicas.append(p)
		if e.get("desenho", true) == false or not _modelos.has(p.k):
			continue
		var n := _copia(p.k)
		n.name = "Publica_" + p.id
		add_child(n)
		n.position = Vector3(p.x, float(e.y) if e.has("y") else _chao_publica(p.x, p.z), p.z)
		n.rotation.y = p.ry
		if e.has("vila"): # as das mini vilas do mundo grande (história v2): só desenha de perto
			for g in n.find_children("*", "GeometryInstance3D", true, false):
				(g as GeometryInstance3D).visibility_range_end = 90.0

# chão da estação pública: o piso de pedra da ferraria conta, o telhado dela não (_chao pegaria o alto do telhado)
func _chao_publica(x: float, z: float) -> float:
	var h := 0.0
	for r in m.terreno.solidos_em(x, z):
		var a: float = m.terreno.altura_na(r, x, z, 0.0)
		if a > h and a < 0.6:
			h = a
	return h

# a pública de um desses tipos perto do herói (mesma distância do servidor) ou {}
func publica_perto(tipos: Array) -> Dictionary:
	if m.heroi == null:
		return {}
	var hp: Vector3 = m.heroi.position
	var melhor := {}
	var dm := float(D.lote.estacaoDist) + 0.3
	for p in publicas:
		var d := Vector2(p.x - hp.x, p.z - hp.z).length()
		if p.k in tipos and d < dm:
			dm = d
			melhor = p
	return melhor

# "Forja" do Tomás ou "Bancada" da Rosa na conversa: o herói vai até a estação pública e ela abre (quem cria é ele)
func ir_publica(prof: String) -> void:
	if m.heroi == null:
		return
	var tipos := ["bigorna"] if prof == "fer" else ["bancada"]
	var alvos := []
	for p in publicas:
		if p.k in tipos:
			alvos.append(p)
	if alvos.is_empty():
		m.menu.abrir("profissoes", prof)
		return
	var p0: Dictionary = _mais_perta(alvos)
	if _colado(p0):
		_indo_estacao = {}
		_abrir_estacao("bancada", p0)
		return
	var ida := _rota_ate([p0])
	if ida.is_empty():
		m.hud.aviso("%s fica logo ali, do lado" % p0.nome)
		return
	_indo_estacao = {"qual": "bancada", "id": str(p0.id)}
	m.rota.ir(ida.r, "", 0.7)

# ---------- terrenos: nascem quando alguém compra (o servidor manda o retângulo) ----------
func _lote_novo(id: String, ret: Array) -> Dictionary:
	var L := {"def": {"id": id, "nome": "Terreno", "x0": float(ret[0]), "z0": float(ret[1]), "x1": float(ret[2]), "z1": float(ret[3])},
		"dono": null, "pecas": [], "horta": {}, "raiz": Node3D.new()}
	L.raiz.name = "Terreno_" + id
	add_child(L.raiz)
	lotes[id] = L
	_ver_pecas += 1
	return L

# FPS parte 27 (09/12; teste com 79 terrenos: 270 a 400 ms no PC por terreno que sai, e a base do clã que muda de lugar
# tira e põe de volta cada terreno dela, até 5): o terreno que saiu refazia na hora os pisos de TODOS os terrenos
# (172 a 262 ms) e a batida das peças de todos (55 a 90 ms). O piso de um terreno só olha as peças dele, o chão e as
# fundações em volta (_piso): agora só os terrenos com peça perto de uma fundação do que saiu são refeitos (os outros
# dariam o mesmo), e a batida e as portas vão para a fila (_pede: no fim da lista ou um por quadro, junto com as do
# terreno que volta no lugar novo), como as de um terreno que mudou. A grama continua na hora (é leve).
func _lote_fora(id: String) -> void:
	var L = lotes.get(id)
	if L == null:
		return
	L.raiz.queue_free()
	lotes.erase(id)
	_ver_pecas += 1
	_sem_pisos_perto(_caixa_fundacoes(L.pecas))
	_refazer_pisos_de("-") # os pisos dele saem das listas agora; os dos vizinhos, refeitos
	_pede.solidos = true
	_pede.portas = true
	_grama_sob_horta() # a grama volta onde o terreno saiu

# FPS parte 27: a caixa [x0, z0, x1, z1] dos meios das fundações da lista de peças ([] = nenhuma fundação)
func _caixa_fundacoes(pecas: Array) -> Array:
	var c: Array = []
	for p in pecas:
		if tipo_peca(p.k) != "fundacao":
			continue
		var x: float = p.x
		var z: float = p.z
		if c.is_empty():
			c = [x, z, x, z]
		else:
			c[0] = minf(c[0], x)
			c[1] = minf(c[1], z)
			c[2] = maxf(c[2], x)
			c[3] = maxf(c[3], z)
	return c

# os terrenos com alguma peça a menos de duas meias grades de uma fundação da caixa refazem os pisos (_pisos_l sai):
# a parede olha o piso dos dois lados dela, o telhado o do quadrado dele (_piso), e esse piso conta a fundação de
# qualquer terreno. Mais longe, a fundação não muda nada no terreno. (_caixa: a caixa das peças, guardada por terreno)
func _sem_pisos_perto(caixa: Array) -> void:
	if caixa.is_empty():
		return
	var e := grade() + 0.01
	var x0: float = caixa[0] - e
	var z0: float = caixa[1] - e
	var x1: float = caixa[2] + e
	var z1: float = caixa[3] + e
	for id in lotes:
		var L: Dictionary = lotes[id]
		if not L.has("_pisos_l") or L.pecas.is_empty():
			continue
		if not L.has("_caixa"):
			var c := [INF, INF, -INF, -INF]
			for p in L.pecas:
				c[0] = minf(c[0], p.x)
				c[1] = minf(c[1], p.z)
				c[2] = maxf(c[2], p.x)
				c[3] = maxf(c[3], p.z)
			L._caixa = c
		var cl: Array = L._caixa
		if cl[2] <= x0 or cl[0] >= x1 or cl[3] <= z0 or cl[1] >= z1:
			continue
		for p in L.pecas:
			if p.x > x0 and p.x < x1 and p.z > z0 and p.z < z1:
				L.erase("_pisos_l")
				break

# ---------- o que vem do servidor ----------
# Conselho 2026-11-14 (registros do celular: "lotes" custava 115 a 262 ms logo depois da capa): cada terreno da lista
# refazia portas, grama e sólidos de TODOS os terrenos (N terrenos = N x N). Na lista, cada um só anota o que precisa
# e isso é refeito uma vez no fim (o mesmo resultado: as contas olham todos os terrenos de uma vez).
var _em_lista := false
var _pede := {}
func do_servidor_lotes(ev: Dictionary) -> void:
	meu = str(ev.meu) if ev.get("meu") != null else ""
	_em_lista = true
	for d in ev.get("lista", []):
		do_servidor_lote(d)
	_em_lista = false
	_fogo_fornalhas()
	if _pede.has("portas"):
		_achar_portas()
	if _pede.has("grama"):
		_grama_sob_horta()
	if _pede.has("solidos"):
		_refazer_solidos()
	_pede = {}

func meu_lote(id: String) -> void:
	meu = id
	if id != "":
		m.sons.tocar("nivel", -6.0)
	if comprando:
		sair_compra()
	if id == "" and ativo:
		sair()

# Terreno que mudou num aviso solto (ronda de 25/11: lote 189 ms e construcao 382 ms no mesmo quadro no Note 10 Lite;
# os clãs bot constroem e a Cecília e o Dario mexem na horta a toda hora): portas, grama embaixo da horta e sólidos
# passam por TODOS os terrenos. Agora ficam anotados e saem um por quadro, depois de PEDE_ESPERA s (vários avisos
# seguidos viram uma passada só). As peças e a altura do piso continuam na hora.
const PEDE_ESPERA := 0.15 # s
var _pede_t := -1.0
func _pede_aos_poucos(dt: float) -> void:
	if _em_lista or _pede.is_empty():
		_pede_t = -1.0
		return
	if _pede_t < 0.0:
		_pede_t = PEDE_ESPERA
	_pede_t -= dt
	if _pede_t > 0.0:
		return
	for k in ["solidos", "portas", "grama"]: # sólidos primeiro (é o que segura o herói na parede nova)
		if _pede.has(k):
			_pede.erase(k)
			match k:
				"solidos": _refazer_solidos()
				"portas": _achar_portas()
				"grama": _grama_sob_horta()
			return

func do_servidor_lote(ev: Dictionary) -> void:
	var id := str(ev.get("lote", ""))
	if ev.get("dono") == null: # terreno sem dono (conta apagada): o chão volta a ser livre
		_lote_fora(id)
		return
	var L = lotes.get(id)
	var ret = ev.get("ret")
	# 2026-11-12 (travadas): a Cecília e o Dario mexem na horta a toda hora e cada mexida manda o terreno inteiro.
	# Refazer tudo (terra de todos os canteiros, pisos, telhado, grama, sólidos) custava 80+ ms por aviso no PC e
	# muito mais no celular. Agora só refaz o que mudou de verdade.
	var mudou_forma := false
	if L == null:
		if not (ret is Array) or ret.size() < 4:
			return
		L = _lote_novo(id, ret)
		mudou_forma = true
	elif ret is Array and ret.size() >= 4: # o dono mudou o tamanho
		var r4 := [float(ret[0]), float(ret[1]), float(ret[2]), float(ret[3])]
		if r4 != [float(L.def.x0), float(L.def.z0), float(L.def.x1), float(L.def.z1)]:
			mudou_forma = true
		L.def.x0 = r4[0]; L.def.z0 = r4[1]; L.def.x1 = r4[2]; L.def.z1 = r4[3]
	L.area = ev.get("area") if ev.get("area") is Dictionary else null # área da base onde o lote do líder também constrói
	L.taxa = float(ev.get("taxa")) if ev.get("taxa") != null else 0.0
	relogio = float(ev.get("agora", 0)) - Time.get_unix_time_from_system() * 1000.0
	L.dono = ev.get("dono")
	# peças: as que sumiram saem, as novas entram (as que ficaram não piscam)
	var novas := {}
	for p in ev.get("pecas", []):
		novas[str(p[0])] = {"id": str(p[0]), "k": str(p[1]), "x": float(p[2]), "z": float(p[3]), "r": int(p[4])}
	var ficam: Array = []
	var saiu_peca := false
	for p in L.pecas:
		var n = novas.get(p.id)
		if n != null and n.k == p.k and is_equal_approx(n.x, p.x) and is_equal_approx(n.z, p.z) and n.r == p.r:
			ficam.append(p)
			novas.erase(p.id)
		else:
			saiu_peca = true
			if p.get("no"):
				p.no.queue_free()
	for k in novas:
		ficam.append(novas[k])
	var pecas_antes: Array = L.pecas
	L.pecas = ficam
	var mudou_pecas: bool = mudou_forma or saiu_peca or not novas.is_empty()
	# FPS parte 26 (09/12, Poco: os 19 avisos de lote que chegam junto de cada mudança de base custavam 623 a 1050 ms):
	# os índices das peças do mundo (_fundacoes_em, _bordas_em, _pecas_do_tipo) só dependem das peças de cada terreno.
	# Aviso sem peça nova, sem peça que saiu e sem mudar o tamanho deixa as mesmas peças, na mesma ordem: os índices
	# continuam valendo. Antes cada aviso fazia a conta de novo por todas as peças do mundo (~3 mil no teste: 3 a 7 ms no PC).
	if mudou_pecas:
		_ver_pecas += 1
		L.erase("_caixa")
		L.erase("_tipos") # (FPS parte 28: o índice por tipo deste terreno, _pecas_do_tipo)
		L.erase("_fund_d") # (FPS parte 29: as grades das fundações e das bordas deste terreno)
		L.erase("_bordas_d")
		# FPS parte 27: os terrenos com peça perto de uma fundação dele (a de antes e a de agora) também refazem os pisos,
		# para o terreno que sai (_lote_fora) poder refazer só os vizinhos dele (os outros ficam sempre certos)
		_sem_pisos_perto(_caixa_fundacoes(pecas_antes))
		_sem_pisos_perto(_caixa_fundacoes(ficam))
		_refazer_pisos_de(id) # antes de pôr as peças: o que fica em cima da fundação usa a altura do piso (só este terreno)
	if mudou_pecas:
		L._cx_pecas = _caixa_pecas(L.pecas) # (mundo por pedaços, parte 8: de onde o terreno é visto)
	if not L.has("vivo"): # terreno novo: perto da câmera nasce com as peças, longe só os dados (acordam em olhar_lotes)
		L.vivo = not pedacos_lotes or _dist_lote(L, _pos_olhar()) < LOTE_CRIA
	if L.vivo:
		for k in novas:
			_por_no(novas[k], L)
	L.bn = ev.get("bn") if ev.get("bn") is Dictionary else {} # nomes dos baús (André 2026-11-27)
	_rotulos_bau(L)
	var fogos = ev.get("fogo", {}) # fornalhas que trabalham: id -> ms (relógio do servidor) até quando
	for p in L.pecas:
		if p.k == "fornalha":
			p["fim"] = float(fogos.get(p.id, 0.0)) if fogos is Dictionary else 0.0
	if not _em_lista: # na lista inteira (do_servidor_lotes) acende uma vez só, no fim (o mesmo resultado)
		_fogo_no_fim_do_quadro()
	if mudou_pecas:
		_marca_paletes(L)
		_refazer_telhado(L)
		_pede.portas = true # junto: no fim da lista ou, um aviso solto, aos poucos (_pede_aos_poucos)
		L.erase("_moveis_chave") # peças mudaram: _moveis_dentro confere de novo
	# horta
	var mudou_canteiros := false
	var vistas := {}
	for t in ev.get("horta", []):
		var c := str(t[0])
		vistas[c] = true
		var h: Dictionary = L.horta.get(c, {})
		var antes_c = h.get("c")
		var antes_w = h.get("w")
		h.c = str(t[1])
		h.g = float(t[2]) if t[2] != null else 0.0
		h.w = float(t[3]) if t[3] != null else 0.0 # terra recém-arada ainda não foi regada (null)
		h.u = float(t[4]) if t[4] != null else 0.0
		# só o canteiro que mudou de verdade (plantou, colheu, regou) é desenhado de novo na marra; o crescimento
		# (g) muda a cada aviso e o desenho normal (_desenhar_canteiro sem forçar) já troca a fase quando precisa
		if antes_c != h.c or antes_w != h.w:
			h.mudou = true
		if not h.has("no"):
			mudou_canteiros = true
			h.no = Node3D.new()
			var ij := c.split(",")
			h.i = int(ij[0])
			h.j = int(ij[1])
			h.no.position = Vector3(h.i + 0.5, m.terreno.altura(h.i + 0.5, h.j + 0.5), h.j + 0.5)
			L.raiz.add_child(h.no)
			if m.get("mato") != null and m.mato.has_method("tirar_em"): # o mato alto em cima da terra arada some na hora
				m.mato.tirar_em(h.i - 0.25, h.j - 0.25, h.i + 1.25, h.j + 1.25)
			h.fase = -9
			h.molhada = null
		L.horta[c] = h
	for c in L.horta.keys():
		if not vistas.has(c):
			L.horta[c].no.queue_free()
			L.horta.erase(c)
			mudou_canteiros = true
	# terra emenda com os vizinhos: refaz quem mudou e quem ganhou ou perdeu vizinho
	for c in L.horta:
		var h: Dictionary = L.horta[c]
		if mudou_canteiros or not h.has("mask"): # a máscara só depende de quais canteiros existem (FPS parte 26)
			h.mask = _mask_horta(L, h)
		if h.get("mudou", false):
			h.erase("mudou")
			_enfileirar_canteiro(h, true)
		elif h.mask != h.get("mask_feita", -1):
			_enfileirar_canteiro(h)
	if mudou_pecas or mudou_canteiros:
		_pede.grama = true
	if mudou_pecas:
		_pede.solidos = true
	if ativo and id == meu:
		_mostrar_borda(true)
		_montar_itens()

func construiu(ev: Dictionary) -> void:
	var p := Vector3(float(ev.px), 0, float(ev.pz))
	p.y = m.terreno.altura(p.x, p.z)
	m.fx.texto(p + Vector3(0, 1.4, 0), str(D.construcoes[str(ev.k)].nome), Color("ffe2a0"), 0.0)
	m.sons.tocar("forja", -6.0, 0.06, p)

func colheu(ev: Dictionary) -> void:
	var ij := str(ev.c).split(",")
	var p := Vector3(float(ij[0]) + 0.5, 0, float(ij[1]) + 0.5)
	p.y = m.terreno.altura(p.x, p.z) + 0.8
	m.fx.texto(p, "+%d %s" % [int(ev.n), str(ev.nome)], Color("b8f0a0"), 0.0)
	m.sons.tocar("moedas", -8.0, 0.05, p)

# os círculos sólidos de cada peça vão para o andar do herói (mesma conta do servidor: solidosPeca)
# Com CONSTRUCOES.alto o círculo ganha o topo (2026-11-05): dá para pular e ficar em cima da bancada, baú, bigorna...
# FPS parte 28 (teste com 91 terrenos e ~7 mil círculos: 50 a 80 ms no PC a cada peça que um bot põe ou tira, num
# quadro só): cada passada refazia os círculos de TODAS as peças do mundo (o topo de cada móvel pede o piso, _piso), a
# grade de 6 m de todos eles (andar.gd) e os tampos do mundo inteiro (terreno.gd). Agora cada terreno guarda os
# círculos dele (_circ_l), feitos com os pisos dele de agora (_circ_de): o topo usa o mesmo chão e as mesmas fundações
# em volta que os pisos, e os pisos do terreno são refeitos sempre que algo disso muda (_refazer_pisos_de,
# _sem_pisos_perto, chao_mudou_areas). Só os terrenos refeitos, novos ou que saíram trocam a grade e os tampos, e só nas
# casas de 6 m dos círculos deles (andar.gd trocar_extras). A lista, a grade e os tampos ficam iguais aos da conta do
# zero, na mesma ordem. tudo = o chão, os sólidos e as vilas das bases mudaram (base_cla.gd): todos refazem, como antes.
var _circ_ver := 0 # sobe a cada "tudo": os círculos guardados antes não valem mais
var _circ_ant := {} # id do terreno -> [terreno, círculos, caixa das casas] da última passada (de onde os círculos saem)
var _circ_lista = null # a lista que foi para o m.mov.extras na última passada
func _refazer_solidos(tudo := false) -> void:
	_pede.erase("solidos") # (FPS parte 27: o pedido que estava na fila sai com esta mesma conta, com tudo o que mudou até agora)
	if tudo:
		_circ_ver += 1
	var mov = m.mov
	# a conta inteira, como antes: "tudo", a primeira vez, ou alguém trocou a lista do andar.gd por outra
	var inteira: bool = tudo or _circ_lista == null or mov == null or not is_same(mov.extras, _circ_lista)
	var casas := {} # casas de 6 m da grade do andar.gd onde entrou ou saiu círculo
	var caixas: Array = [] # as caixas dessas casas, uma por lista de círculos que entrou ou saiu
	var mudou := inteira
	var ant := _circ_ant
	_circ_ant = {}
	for id in lotes:
		var L: Dictionary = lotes[id]
		var cl = L.get("_circ_l")
		if cl == null or int(L.get("_circ_v", -1)) != _circ_ver or not L.has("_pisos_l") or not is_same(L.get("_circ_de"), L._pisos_l):
			var novo := _circulos_do_lote(L)
			if cl != null and novo == cl:
				novo = cl # deu o mesmo (pisos refeitos por uma fundação perto, o topo não mudou): nada muda na grade
			else:
				L._circ_cx = _caixa_casas(novo)
			L._circ_l = novo
			L._circ_v = _circ_ver
			L._circ_de = L.get("_pisos_l")
			cl = novo
		var a = ant.get(id)
		# terreno novo, que saiu e voltou (vai para o fim da ordem) ou com círculos novos: as casas dele de antes e de agora
		if a == null or not is_same(a[0], L) or not is_same(a[1], cl):
			mudou = true
			if not inteira:
				if a != null:
					_marcar_casas(a[1], a[2], casas, caixas)
				_marcar_casas(cl, L._circ_cx, casas, caixas)
		_circ_ant[id] = [L, cl, L._circ_cx]
	for id in ant:
		if not lotes.has(id): # o terreno saiu: as casas dos círculos dele
			mudou = true
			if not inteira:
				_marcar_casas(ant[id][1], ant[id][2], casas, caixas)
	if not mudou:
		return # nada entrou nem saiu: a lista, a grade e os tampos de agora são os da conta do zero
	var l: Array = []
	for id in lotes:
		l.append_array(lotes[id]._circ_l)
	_circ_lista = l
	if mov == null:
		return
	if inteira:
		mov.extras = l
		mov.refazer_tampos()
		return
	# os círculos que podem tocar numa casa marcada: os dos terrenos com a caixa encostando numa das caixas (na ordem da lista)
	var perto: Array = []
	for id in lotes:
		var cx: Array = lotes[id]._circ_cx
		if cx.is_empty():
			continue
		for b: Array in caixas:
			if cx[0] <= b[2] and cx[2] >= b[0] and cx[1] <= b[3] and cx[3] >= b[1]:
				perto.append_array(lotes[id]._circ_l)
				break
	mov.trocar_extras(l, casas, perto)

# as paredes de uma base mudaram (base_cla.gd do_servidor; o chão e o lugar das bases ficaram): o topo dos móveis
# (_piso -> _chao) só muda onde uma parede entrou ou saiu, então só os terrenos com peça nessas áreas refazem os círculos
# (os outros ficam com os guardados) e a grade do andar.gd troca só as casas deles. Mesmo resultado da conta de todos
# (_refazer_solidos(true)): teste ferramentas/testes/solidos_base_areas.gd
func solidos_base_mudaram(areas: Array) -> void:
	for id in lotes:
		var L: Dictionary = lotes[id]
		for p in L.get("pecas", []):
			if p is Dictionary and _em_alguma(areas, Vector2(float(p.x), float(p.z))):
				L._circ_v = -1
				break
	_refazer_solidos()

# os círculos das peças de um terreno, na ordem das peças (a mesma conta de antes, terreno por terreno)
func _circulos_do_lote(L: Dictionary) -> Array:
	var l: Array = []
	for p in L.pecas:
		var a: float = p.r * PI / 2.0
		var c := roundi(cos(a))
		var s := roundi(sin(a))
		var C: Dictionary = D.construcoes[p.k]
		var tem_topo := C.has("alto")
		var topo := _piso(p.x, p.z) + float(C.alto) if tem_topo else 0.0
		for q in C.circulos:
			var o := {"x": p.x + float(q[0]) * c + float(q[1]) * s, "z": p.z - float(q[0]) * s + float(q[1]) * c, "r": float(q[2])}
			if tem_topo:
				o.alto = topo
			l.append(o)
	return l

# a caixa [i0, j0, i1, j1] das casas de 6 m que os círculos tocam na grade do andar.gd (_grade: r + 1 m de folga); [] = nenhum
static func _caixa_casas(l: Array) -> Array:
	if l.is_empty():
		return []
	var b := [1 << 30, 1 << 30, -(1 << 30), -(1 << 30)]
	for o in l:
		var r: float = float(o.r) + 1.0
		b[0] = mini(b[0], floori((float(o.x) - r) / 6.0))
		b[1] = mini(b[1], floori((float(o.z) - r) / 6.0))
		b[2] = maxi(b[2], floori((float(o.x) + r) / 6.0))
		b[3] = maxi(b[3], floori((float(o.z) + r) / 6.0))
	return b

# marca as casas de 6 m que cada círculo da lista toca (a mesma conta do andar.gd _grade) e guarda a caixa delas
static func _marcar_casas(l: Array, caixa: Array, casas: Dictionary, caixas: Array) -> void:
	if l.is_empty():
		return
	caixas.append(caixa)
	for o in l:
		var r: float = float(o.r) + 1.0
		for i in range(floori((float(o.x) - r) / 6.0), floori((float(o.x) + r) / 6.0) + 1):
			for j in range(floori((float(o.z) - r) / 6.0), floori((float(o.z) + r) / 6.0) + 1):
				casas[Vector2i(i, j)] = true

# ---------- casa: grade de 2 m (a mesma conta do servidor: shared/simulacao.js noMeioDaGrade, ladosDaBorda...) ----------
func grade() -> float:
	return float(D.get("casa", {}).get("grade", 2.0))

func tipo_peca(k: String) -> String:
	return str(D.construcoes[k].get("tipo", "movel")) if D.construcoes.has(k) else "movel"

# a peça de base da variante (parede_pedra -> parede, porta_pedra -> porta): mesmas regras, outra textura
func como_peca(k: String) -> String:
	return str(D.construcoes[k].get("como", k)) if D.construcoes.has(k) else k

static func _inteiro(v: float) -> bool:
	return absf(v - roundf(v)) < 1e-4

func no_meio_da_grade(v: float) -> bool:
	return _inteiro((v - grade() / 2.0) / grade())

func na_linha_da_grade(v: float) -> bool:
	return _inteiro(v / grade())

static func _mesmo_lugar(o: Dictionary, x: float, z: float) -> bool:
	return absf(o.x - x) < 0.01 and absf(o.z - z) < 0.01

func fundacao_em(L: Dictionary, x: float, z: float):
	for o in L.pecas:
		if tipo_peca(o.k) == "fundacao" and _mesmo_lugar(o, x, z):
			return o
	return null

func borda_em(L: Dictionary, x: float, z: float, eixo: int):
	for o in L.pecas:
		if tipo_peca(o.k) == "borda" and (o.r & 1) == eixo and _mesmo_lugar(o, x, z):
			return o
	return null

func telhado_em(L: Dictionary, x: float, z: float) -> bool:
	for o in L.pecas:
		if tipo_peca(o.k) == "telhado" and _mesmo_lugar(o, x, z):
			return true
	return false

# os dois quadrados dos lados de uma parede (r par: parede no eixo x; r ímpar: no eixo z)
func lados_da_borda(x: float, z: float, r: int) -> Array:
	var g := grade() / 2.0
	return [Vector2(x - g, z), Vector2(x + g, z)] if r & 1 else [Vector2(x, z - g), Vector2(x, z + g)]

# as quatro bordas de um quadrado: [x, z, eixo]
func bordas_do_quadrado(x: float, z: float) -> Array:
	var g := grade() / 2.0
	return [[x, z - g, 0], [x, z + g, 0], [x - g, z, 1], [x + g, z, 1]]

# chão sem as casas dos jogadores (pedras e casas da vila contam)
func _chao(x: float, z: float) -> float:
	var h := 0.0 # FASE 3: nas vilas do mundo grande o chão é o platô (shared/dados.js chaoDaVila); no mapa de hoje, 0
	if vila_em(x, z).get("mundo", false) or (m.base_cla != null and not m.base_cla.base_em(x, z).is_empty()): # base do clã: o relevo de verdade
		h = maxf(0.0, m.terreno.relevo(x, z))
	for r in m.terreno.solidos_em_fora_obra(x, z): # só os da casa de 4 m do ponto (FPS 2026-11-07); pisos de obra mudando não refazem a grade (parte 12)
		if r.get("obra", false):
			continue
		var a: float = m.terreno.altura_na(r, x, z)
		if a > h:
			h = a
	return h

# piso num ponto: o chão, ou o topo da fundação que estiver ali
func _piso(x: float, z: float) -> float:
	var g := grade() / 2.0
	# FPS (Poco do André, 08/12): as fundações de todos os terrenos numa grade (_fundacoes_em): só as das casas em volta
	# do ponto são conferidas. Antes era uma passada por todas as peças do mundo a cada chamada: todo quadro com o herói
	# dentro de casa, e para cada móvel em _refazer_solidos (cada peça que um bot põe). Mesma conta, mesma resposta.
	var F := _fundacoes_em()
	var e := g + 0.001 # folga do arredondamento: a casa de qualquer fundação que passa no teste entra na busca
	for i in range(floori((x - e) / FUND_G), floori((x + e) / FUND_G) + 1):
		for j in range(floori((z - e) / FUND_G), floori((z + e) / FUND_G) + 1):
			for p in F.get(Vector2i(i, j), _NADA_T):
				if absf(p.x - x) < g and absf(p.z - z) < g:
					return _chao(x, z) + float(D.casa.fundacao)
	return _chao(x, z)

const FUND_G := 2.0 # m: casa da grade das fundações
var _fund := {} # Vector2i(floori(x / FUND_G), floori(z / FUND_G)) -> [fundações com o meio nessa casa]
var _fund_ver := -1
# FPS parte 29 (14/12; teste com 79 terrenos: 3,5 ms no PC a cada peça que um bot põe ou tira, no quadro do aviso): cada
# terreno guarda a grade das fundações dele (_fund_d, apagada quando as peças dele mudam) e a do mundo junta as dos
# terrenos na ordem dos terrenos (_juntar_grades): as mesmas listas, na mesma ordem, da passada por todas as peças.
func _fundacoes_em() -> Dictionary:
	if _fund_ver == _ver_pecas:
		return _fund
	_fund_ver = _ver_pecas
	var gs: Array = []
	for id in lotes:
		var L: Dictionary = lotes[id]
		var d = L.get("_fund_d")
		if d == null:
			d = {}
			for p in L.pecas:
				if tipo_peca(p.k) != "fundacao":
					continue
				var k := Vector2i(floori(float(p.x) / FUND_G), floori(float(p.z) / FUND_G))
				if not d.has(k):
					d[k] = []
				d[k].append(p)
			L._fund_d = d
		gs.append(d)
	_fund = _juntar_grades(gs)
	return _fund

# junta as grades dos terrenos (casa -> lista), na ordem dos terrenos (FPS parte 29). A casa que um terreno só toca usa a
# lista dele mesmo (as grades do mundo são só lidas); a que mais de um toca ganha uma lista nova, a do primeiro e depois a
# dos outros, como a passada por todas as peças faria.
static func _juntar_grades(gs: Array) -> Dictionary:
	var g := {}
	var novas := {} # casas com lista nova (mais de um terreno)
	for d: Dictionary in gs:
		for k in d:
			var l = g.get(k)
			if l == null:
				g[k] = d[k]
			elif novas.has(k):
				l.append_array(d[k])
			else:
				var n: Array = l.duplicate()
				n.append_array(d[k])
				g[k] = n
				novas[k] = true
	return g

# altura onde a peça fica: a fundação no chão; parede/porta/janela no piso mais alto dos dois lados; móvel no piso
func _y_peca(p: Dictionary) -> float:
	if tipo_peca(p.k) == "fundacao":
		return _chao(p.x, p.z)
	if tipo_peca(p.k) == "borda":
		var y := -INF
		for q in lados_da_borda(p.x, p.z, p.r):
			y = maxf(y, _piso(q.x, q.y))
		return y
	return _piso(p.x, p.z)

# A casa vira chão e parede de verdade no terreno.gd (2026-11-04, André: "a gente deve ser capaz de ficar em cima do
# telhado"): fundação é piso, parede e janela se escalam até o topo, a porta tem batentes e a verga por cima, e o
# telhado (quadrados juntos) é chão para quem está em cima e teto para quem está dentro. Mesma conta do servidor:
# shared/simulacao.js pecasCasaSolidas.
# 2026-11-26 (robô 2: tranco de ~140 ms a cada minuto desde o #966, a obra dos bots põe uma peça por minuto): cada peça
# nova refazia o chão de TODOS os terrenos, e tirar os pisos velhos com erase comparava cada um com a lista inteira de
# sólidos (dicionário por dicionário). Agora os pisos de cada terreno ficam guardados nele (_pisos_l) e só o terreno
# que mudou é refeito (so_id); os velhos saem da lista numa passada só (marca _piso). O chão que sai é o mesmo.
func _refazer_pisos() -> void:
	_refazer_pisos_de("")

# FPS (09/12, parte 12): os pisos novos são contados antes de os velhos saírem da lista. O chão embaixo das peças
# (_chao) pula os pisos das obras, então a conta dá o mesmo, e a grade de todos os sólidos do mundo não é refeita
# para a lista do meio, sem pisos (era uma vez por aviso de lote, mais outra logo depois para pôr as peças novas).
# FPS parte 27 (09/12): com a grade dos sólidos toda certa e os pisos no fim das listas, ela não é mais refeita do zero
# (26 a 46 ms no PC com 79 terrenos, a cada peça que um bot põe): o terreno.gd troca só os pisos que saíram e os que
# entraram, nas casas da grade que eles tocam (terreno.obras_trocadas; a mesma grade da conta do zero).
func _refazer_pisos_de(so_id: String) -> void:
	var T = m.terreno
	var novos: Array = [] # os pisos refeitos agora (dicionários novos)
	for id in lotes:
		var L: Dictionary = lotes[id]
		if so_id == "" or id == so_id or not L.has("_pisos_l"):
			L._pisos_l = _pisos_do_lote(L)
			novos.append_array(L._pisos_l)
	var certa: bool = T.grade_certa_fora_obra() # antes de mexer na lista
	var toda: bool = T.grade_toda_certa()
	var fim_s := _tirar_pisos(T.solidos, _pisos)
	var fim_c := _tirar_pisos(T.casas, _pisos)
	var antes: Array = _pisos # os que estão na grade
	_pisos = []
	for id in lotes:
		_pisos.append_array(lotes[id]._pisos_l)
	T.solidos.append_array(_pisos)
	T.casas.append_array(_pisos) # teto: dentro de casa a cabeça bate no telhado e na verga da porta
	if toda and fim_s and fim_c:
		T.obras_trocadas(antes, novos, _pisos)
	else:
		T.pisos_de_obra_mudaram(certa) # a grade de 4 m dos sólidos (terreno.gd) se refaz (o chão das peças não espera por ela)

# tira da lista (no lugar, sem trocar o Array que o terreno.gd guarda) tudo o que é piso de obra. true = eles estavam
# todos no fim da lista (nenhum outro sólido depois de um piso)
# FPS parte 29: ultimos = os pisos que a última passada pôs (_pisos). Só _refazer_pisos_de põe piso nas listas, todos
# juntos e no fim, depois de tirar todos os de antes; fora daqui as listas só ganham sólidos no fim (terreno.gd,
# base_cla.gd) ou perdem os da base (filter, sem mudar a ordem): os pisos ficam um bloco só, na ordem. Se o primeiro
# deles está onde o fim da lista começa e o último é o último da lista, o fim são eles e são os únicos pisos: sai só o fim
# (a volta pela lista inteira, milhares de sólidos do mundo, duas vezes a cada peça, dava o mesmo).
static func _tirar_pisos(l: Array, ultimos: Array = []) -> bool:
	var n := ultimos.size()
	if n > 0 and l.size() >= n and is_same(l[l.size() - n], ultimos[0]) and is_same(l[l.size() - 1], ultimos[n - 1]):
		l.resize(l.size() - n)
		return true
	var k := 0
	var fim := true
	var viu := false
	for i in l.size():
		var r = l[i]
		if r is Dictionary and r.get("_piso", false):
			viu = true
			continue
		if viu:
			fim = false
		l[k] = r
		k += 1
	l.resize(k)
	return fim

func _pisos_do_lote(L: Dictionary) -> Array:
	var lista: Array = []
	var C: Dictionary = D.casa
	var g := grade() / 2.0
	var peca := func(x: float, z: float, hw: float, hd: float, y1: float, base: float) -> Dictionary:
		return {"casa": true, "obra": true, "_piso": true, "x": x, "z": z, "cos": 1.0, "sen": 0.0, "hw": hw, "hd": hd, "sobe": 0.0, "y1": y1, "base": base, "R": Vector2(hw, hd).length()}
	var cel: Array = []
	var topo := -INF
	for p in L.pecas:
		var T := tipo_peca(p.k)
		if T == "fundacao":
			var c0 := _chao(p.x, p.z)
			lista.append(peca.call(p.x, p.z, g, g, c0 + float(C.fundacao), c0))
		elif T == "borda":
			var eixo: int = p.r & 1
			var y0 := _chao(p.x, p.z)
			var y1 := _y_peca(p) + float(C.parede)
			var e := float(C.espessura) / 2.0 + 0.02
			var partes: Array = [[-0.85, 0.3, y0, y1], [0.85, 0.3, y0, y1], [0.0, g + 0.15, y1 - float(C.parede) + float(C.porta), y1]] if como_peca(p.k) == "porta" else [[0.0, g + 0.15, y0, y1]]
			for q in partes:
				if eixo:
					lista.append(peca.call(p.x, p.z + q[0], e, q[1], q[3], q[2]))
				else:
					lista.append(peca.call(p.x + q[0], p.z, q[1], e, q[3], q[2]))
		elif T == "telhado":
			cel.append([p.x, p.z, int(p.r)])
			topo = maxf(topo, _piso(p.x, p.z) + float(C.parede))
	if cel.is_empty():
		return lista
	var tem := {}
	for c in cel:
		tem[Vector2(c[0], c[1])] = true
	var seg: Array = []
	var x0 := INF
	var z0 := INF
	var x1 := -INF
	var z1 := -INF
	var bei := float(C.beiral)
	for c in cel:
		var x: float = c[0]
		var z: float = c[1]
		if not tem.has(Vector2(x - 2 * g, z)): seg.append([x - g, z - g, x - g, z + g])
		if not tem.has(Vector2(x + 2 * g, z)): seg.append([x + g, z - g, x + g, z + g])
		if not tem.has(Vector2(x, z - 2 * g)): seg.append([x - g, z - g, x + g, z - g])
		if not tem.has(Vector2(x, z + 2 * g)): seg.append([x - g, z + g, x + g, z + g])
		x0 = minf(x0, x - g - bei); x1 = maxf(x1, x + g + bei)
		z0 = minf(z0, z - g - bei); z1 = maxf(z1, z + g + bei)
	lista.append({"casa": true, "obra": true, "_piso": true, "cel": cel, "seg": seg, "g": g, "base": topo, "beiral": bei, "inclina": float(C.inclina),
		"max": float(C.telhaMax), "x0": x0, "z0": z0, "x1": x1, "z1": z1, "x": (x0 + x1) / 2.0, "z": (z0 + z1) / 2.0, "cos": 1.0, "sen": 0.0,
		"hw": (x1 - x0) / 2.0, "hd": (z1 - z0) / 2.0, "sobe": 0.0, "y1": topo, "R": Vector2(x1 - x0, z1 - z0).length() / 2.0,
		"rampa": m.terreno.rampas_telhado(cel, 2.0 * g, _telha_sobe())}) # telhado em rampa (2026-11-05)
	return lista

# altura do topo das paredes de um quadrado (piso + parede)
func _topo_parede(x: float, z: float) -> float:
	return _piso(x, z) + float(D.get("casa", {}).get("parede", 3.1))

# Telhado (Quimera: telhados vizinhos se juntam num só): uma malha por terreno. A altura sobe com a distância até a
# borda de fora do conjunto de quadrados com telhado (como um telhado de quatro águas que se ajeita a qualquer
# formato), com beiral de 45 cm para fora. Telha T_RoundTiles por cima, tábuas por baixo.
# números do telhado em dados/habilidades.json casa (beiral, inclina, telhaMax): os mesmos do servidor
# (os de baixo são os mesmos números, guardados aqui como referência; quem vale é o dados)
const BEIRAL := 0.45
const INCLINA := 0.6
const TELHA_MAX := 1.8 # o telhado para de subir aqui (casa grande fica com o topo reto)

# telha (T_RoundTiles) e forro de madeira, uma vez só
func _criar_mats_telha() -> void:
	if _mat_telha != null:
		return
	_mat_telha = StandardMaterial3D.new()
	_mat_telha.albedo_texture = load("res://construcao3d/T_RoundTiles_BaseColor.png")
	_mat_telha.albedo_color = Color("d9b9a6")
	_mat_telha.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	_mat_telha.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	_mat_telha.roughness = 1.0
	_mat_forro = StandardMaterial3D.new()
	_mat_forro.albedo_texture = load("res://construcao3d/medieval_wood_diff_1k.jpg")
	_mat_forro.albedo_color = Color("9a7a5c")
	_mat_forro.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	_mat_forro.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	_mat_forro.roughness = 1.0
	_mat_forro.cull_mode = BaseMaterial3D.CULL_DISABLED
	# oitão como continuação da parede (André 2026-11-05): o reboco e a madeira do kit da parede (Wall_Plaster_Straight)
	_mat_reboco = StandardMaterial3D.new()
	_mat_reboco.albedo_texture = load("res://construcao3d/T_Plaster_BaseColor.png")
	_mat_reboco.normal_enabled = true
	_mat_reboco.normal_texture = load("res://construcao3d/T_Plaster_Normal.png")
	_mat_reboco.roughness = 1.0
	_mat_reboco.cull_mode = BaseMaterial3D.CULL_DISABLED
	_mat_viga = StandardMaterial3D.new()
	_mat_viga.albedo_texture = load("res://construcao3d/T_WoodTrim_BaseColor.png")
	_mat_viga.normal_enabled = true
	_mat_viga.normal_texture = load("res://construcao3d/T_WoodTrim_Normal.png")
	_mat_viga.roughness = 1.0

func _malha_telhado(celulas: Array, base: float) -> ArrayMesh:
	var g := grade() / 2.0
	var tem := {}
	for c in celulas:
		tem[c] = true
	# bordas de fora (segmentos) e o retângulo de cada quadrado com o beiral onde não tem vizinho
	var bordas: Array = []
	var rets: Array = []
	for c in celulas:
		var w := not tem.has(c + Vector2(-2 * g, 0))
		var e := not tem.has(c + Vector2(2 * g, 0))
		var n := not tem.has(c + Vector2(0, -2 * g))
		var s := not tem.has(c + Vector2(0, 2 * g))
		if w: bordas.append([c + Vector2(-g, -g), c + Vector2(-g, g)])
		if e: bordas.append([c + Vector2(g, -g), c + Vector2(g, g)])
		if n: bordas.append([c + Vector2(-g, -g), c + Vector2(g, -g)])
		if s: bordas.append([c + Vector2(-g, g), c + Vector2(g, g)])
		rets.append([c, w, e, n, s])
	var altura := func(q: Vector2) -> float:
		var d := INF
		for b in bordas:
			d = minf(d, q.distance_to(Geometry2D.get_closest_point_to_segment(q, b[0], b[1])))
		var dentro := false
		for c in celulas:
			if absf(q.x - c.x) <= g + 0.001 and absf(q.y - c.y) <= g + 0.001:
				dentro = true
				break
		if not dentro:
			d = -d
		return base + 0.2 + float(D.casa.inclina) * minf(d, float(D.casa.telhaMax) / float(D.casa.inclina))
	var cima := SurfaceTool.new()
	var baixo := SurfaceTool.new()
	var borda := SurfaceTool.new()
	for st in [cima, baixo, borda]:
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for R in rets:
		var c: Vector2 = R[0]
		# eixos com 8 divisões de 25 cm no quadrado + 1 no beiral (os vizinhos encaixam ponto com ponto)
		var xs: Array = []
		var zs: Array = []
		if R[1]: xs.append(c.x - g - float(D.casa.beiral))
		if R[3]: zs.append(c.y - g - float(D.casa.beiral))
		for i in 9:
			xs.append(c.x - g + i * g / 4.0)
			zs.append(c.y - g + i * g / 4.0)
		if R[2]: xs.append(c.x + g + float(D.casa.beiral))
		if R[4]: zs.append(c.y + g + float(D.casa.beiral))
		var P: Array = []
		for j in zs.size():
			for i in xs.size():
				var q := Vector2(xs[i], zs[j])
				P.append(Vector3(q.x, altura.call(q), q.y))
		var nx := xs.size()
		for j in zs.size() - 1:
			for i in nx - 1:
				var a: Vector3 = P[j * nx + i]
				var b: Vector3 = P[j * nx + i + 1]
				var cc: Vector3 = P[(j + 1) * nx + i + 1]
				var d: Vector3 = P[(j + 1) * nx + i]
				for v in [a, b, cc, a, cc, d]:
					cima.set_uv(Vector2(v.x, v.z) * 0.5)
					cima.add_vertex(v)
				for v in [a, cc, b, a, d, cc]:
					baixo.set_uv(Vector2(v.x, v.z) * 0.7)
					baixo.add_vertex(v - Vector3(0, 0.1, 0))
		# testeira: tábua de 10 cm na ponta do beiral
		var lados := []
		if R[1]: lados.append(range(zs.size()).map(func(j): return P[j * nx]))
		if R[2]: lados.append(range(zs.size()).map(func(j): return P[j * nx + nx - 1]))
		if R[3]: lados.append(range(nx).map(func(i): return P[i]))
		if R[4]: lados.append(range(nx).map(func(i): return P[(zs.size() - 1) * nx + i]))
		for L in lados:
			for k in L.size() - 1:
				var a: Vector3 = L[k]
				var b: Vector3 = L[k + 1]
				var a2 := a - Vector3(0, 0.12, 0)
				var b2 := b - Vector3(0, 0.12, 0)
				for v in [a, b, b2, a, b2, a2]:
					borda.set_uv(Vector2(v.x + v.z, v.y) * 0.7)
					borda.add_vertex(v)
	var malha := ArrayMesh.new()
	for st in [cima, baixo, borda]:
		st.generate_normals()
		st.generate_tangents()
		st.commit(malha)
	_criar_mats_telha()
	malha.surface_set_material(0, _mat_telha)
	malha.surface_set_material(1, _mat_forro)
	malha.surface_set_material(2, _mat_forro)
	return malha

# quanto cada quadrado de telhado sobe (dados casa.telhaSobe, o mesmo do servidor)
# altura do pé da rampa de um telhado novo em (x, z) virado para r, contando os que já estão no terreno
func _y_rampa_nova(L: Dictionary, x: float, z: float, r: int) -> float:
	var cel: Array = [[x, z, r]]
	var base := _topo_parede(x, z)
	for p in L.pecas:
		if p.k == "telhado" and not _mesmo_lugar(p, x, z):
			cel.append([p.x, p.z, int(p.r)])
			base = maxf(base, _topo_parede(p.x, p.z))
	return base + float(m.terreno.rampas_telhado(cel, grade(), _telha_sobe())[0].h0)

func _telha_sobe() -> float:
	return float(D.get("casa", {}).get("telhaSobe", 1.2))

# Telhado em rampa (André 2026-11-05: "o telhado é pra ser uma rampa contínua... o mesmo esquema do Quimera"):
# cada quadrado é uma rampa na direção do Girar; o seguinte na mesma direção começa onde o anterior parou (mais alto);
# duas rampas de frente fecham a cumeeira. Telha por cima, forro por baixo, testeira na beirada e oitão (o triângulo
# de madeira) nos lados abertos e atrás da parte alta. rampas = terreno.gd rampas_telhado.
func _malha_rampas(rampas: Array, base: float) -> ArrayMesh:
	var g := grade() / 2.0
	var bei := float(D.casa.beiral)
	var cima := SurfaceTool.new()
	var baixo := SurfaceTool.new()
	var borda := SurfaceTool.new()
	var reboco := SurfaceTool.new() # oitão: reboco da parede (André 2026-11-05)
	var vigas := SurfaceTool.new() # e o enxaimel de madeira por cima
	for st in [cima, baixo, borda, reboco, vigas]:
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for q in rampas:
		var dx: float = q.dx
		var dz: float = q.dz
		var P := func(u: float, v: float, h: float) -> Vector3:
			return Vector3(q.x + u * dx + v * dz, h, q.z + u * dz - v * dx)
		var H := func(u: float) -> float:
			return base + 0.2 + m.terreno.altura_na_rampa(q, u, g) # com a ponta no meio quando o vão é ímpar
		var u0 := -g - (0.0 if q.atras else bei)
		var u1 := g + (0.0 if q.frente else bei * 0.6)
		var v0 := -g - (0.0 if q.esq else bei)
		var v1 := g + (0.0 if q.dir else bei)
		var us: Array = [u0, 0.0, g] if u1 <= g + 0.001 else [u0, 0.0, g, u1] # 0: o meio (ponta do telhado ímpar)
		for i in us.size() - 1:
			var a: Vector3 = P.call(us[i], v0, H.call(us[i]))
			var b: Vector3 = P.call(us[i], v1, H.call(us[i]))
			var cc: Vector3 = P.call(us[i + 1], v1, H.call(us[i + 1]))
			var d: Vector3 = P.call(us[i + 1], v0, H.call(us[i + 1]))
			for v in [a, b, cc, a, cc, d]:
				cima.set_uv(Vector2(v.x, v.z) * 0.5)
				cima.add_vertex(v)
			for v in [a, cc, b, a, d, cc]:
				baixo.set_uv(Vector2(v.x, v.z) * 0.7)
				baixo.add_vertex(v - Vector3(0, 0.1, 0))
		# testeira (tábua de 12 cm) nas beiradas sem vizinho
		var lados: Array = []
		if not q.atras: lados.append([[u0, v0], [u0, v1]])
		if not q.frente: lados.append([[u1, v1], [u1, v0]])
		if not q.esq: lados.append(us.map(func(u): return [u, v0]))
		if not q.dir:
			var ld: Array = us.map(func(u): return [u, v1])
			ld.reverse()
			lados.append(ld)
		for L in lados:
			for k in L.size() - 1:
				var a: Vector3 = P.call(L[k][0], L[k][1], H.call(L[k][0]))
				var b: Vector3 = P.call(L[k + 1][0], L[k + 1][1], H.call(L[k + 1][0]))
				var a2 := a - Vector3(0, 0.12, 0)
				var b2 := b - Vector3(0, 0.12, 0)
				for v in [a, b, b2, a, b2, a2]:
					borda.set_uv(Vector2(v.x + v.z, v.y) * 0.7)
					borda.add_vertex(v)
		# oitão: fecha o vão entre o alto da parede e o telhado nos lados abertos (e atrás da parte alta da rampa).
		# André 2026-11-05: "uma parede tipo continuação do estilo da parede, como são as casas da vila": reboco claro
		# do kit (o mesmo da parede) com o enxaimel de madeira por cima, sozinho: frechal no pé, caibro rente ao telhado,
		# esteio nas emendas dos quadrados e na ponta, e mão-francesa onde o triângulo já é alto.
		var oitoes: Array = []
		if not q.esq: # em duas partes: a ponta pode ficar no meio
			oitoes.append([[-g, -g], [0.0, -g]])
			oitoes.append([[0.0, -g], [g, -g]])
		if not q.dir:
			oitoes.append([[g, g], [0.0, g]])
			oitoes.append([[0.0, g], [-g, g]])
		if not q.frente and not q.plano: oitoes.append([[g, -g], [g, g]])
		for o in oitoes:
			var a := P.call(o[0][0], o[0][1], base) as Vector3
			var b := P.call(o[1][0], o[1][1], base) as Vector3
			var ha: float = H.call(o[0][0]) - 0.1
			var hb: float = H.call(o[1][0]) - 0.1
			var b2 := Vector3(b.x, hb, b.z)
			var a2 := Vector3(a.x, ha, a.z)
			for v in [a, b, b2, a, b2, a2]:
				reboco.set_uv(Vector2((v.x + v.z) * 0.5, -v.y * 0.29)) # mesma escala do reboco da parede de 2 m
				reboco.add_vertex(v)
			var n := (b - a).cross(Vector3.UP).normalized() # para fora da parede (os dois lados levam madeira)
			if ha - base < 0.15 and hb - base < 0.15:
				continue
			_viga(vigas, a + Vector3(0, 0.09, 0), b + Vector3(0, 0.09, 0), n, 0.18) # frechal (em cima da parede)
			_viga(vigas, a2 - Vector3(0, 0.09, 0), b2 - Vector3(0, 0.09, 0), n, 0.18) # caibro, rente ao telhado
			var lado: bool = absf(float(o[0][1])) > g - 0.01 and absf(float(o[1][1])) > g - 0.01 # oitão do lado (v = ±g)
			var u_a: float = o[0][0]
			# esteio: na emenda dos quadrados (u = ±g) e na ponta do meio; o da beira de fora fica no pilar da parede
			var esteio_a: bool = ha - base > 0.35 and (not lado or absf(u_a) > g - 0.01 or (q.hm > q.h0 + 0.01 and q.hm > q.h1 + 0.01))
			if esteio_a and (q.atras or absf(u_a + g) > 0.01 or not lado):
				_viga(vigas, a + Vector3(0, 0.18, 0), a2 - Vector3(0, 0.18, 0), n, 0.2)
			if not lado and hb - base > 0.35:
				_viga(vigas, b + Vector3(0, 0.18, 0), b2 - Vector3(0, 0.18, 0), n, 0.2)
			if minf(ha, hb) - base > 0.9: # mão-francesa: do pé do lado baixo até o alto do outro
				var baixo_a: bool = ha < hb
				var p0 := (a if baixo_a else b) + Vector3(0, 0.18, 0)
				var alto := b2 if baixo_a else a2
				_viga(vigas, p0, alto - Vector3(0, 0.3, 0), n, 0.16)
	var malha := ArrayMesh.new()
	_criar_mats_telha() # mesmos materiais do telhado antigo
	var mats := [_mat_telha, _mat_forro, _mat_forro, _mat_reboco, _mat_viga]
	var sts := [cima, baixo, borda, reboco, vigas]
	for i in sts.size():
		var st: SurfaceTool = sts[i]
		st.generate_normals()
		st.generate_tangents()
		var antes := malha.get_surface_count()
		st.commit(malha)
		if malha.get_surface_count() > antes: # superfície vazia (sem oitão) não entra
			malha.surface_set_material(antes, mats[i])
	return malha

# uma viga de madeira (T_WoodTrim, a madeira da parede) de p0 a p1, de largura larg, saindo 5 cm dos dois lados da
# parede (n = para fora); o veio corre ao longo dela
func _viga(st: SurfaceTool, p0: Vector3, p1: Vector3, n: Vector3, larg: float) -> void:
	var t := p1 - p0
	var L := t.length()
	if L < 0.05:
		return
	var s := n.cross(t / L).normalized() * (larg / 2.0) # no plano da parede, de través da viga
	var f := n * 0.2 # meia grossura: a parede tem uns 30 cm; a madeira sai um pouco do reboco
	var c := [p0 - s - f, p0 + s - f, p0 + s + f, p0 - s + f]
	for k in 4:
		var e: Vector3 = c[k]
		var d: Vector3 = c[(k + 1) % 4]
		var vu := 0.02 + 0.26 * float(k % 2)
		var q := [[e, Vector2(0.0, 0.02)], [d, Vector2(0.0, 0.28)], [d + t, Vector2(L / 3.0, 0.28)], [e + t, Vector2(L / 3.0, 0.02)]]
		for i in [0, 2, 1, 0, 3, 2]:
			st.set_uv(q[i][1] + Vector2(k * 0.21 + vu, 0))
			st.add_vertex(q[i][0])
	for ponta in [[p0, false], [p1, true]]: # tampas
		var o: Vector3 = ponta[0] - p0
		var tp := [c[0] + o, c[1] + o, c[2] + o, c[3] + o]
		var ordem: Array = [0, 1, 2, 0, 2, 3] if not ponta[1] else [0, 2, 1, 0, 3, 2]
		for i in ordem:
			st.set_uv(Vector2(0.5, 0.1))
			st.add_vertex(tp[i])

func _refazer_telhado(L: Dictionary) -> void:
	var celulas: Array = []
	var base := -INF
	var cel_r: Array = [] # [x, z, r]: a direção de cada rampa (Girar)
	for p in L.pecas:
		if p.k == "telhado":
			celulas.append(Vector2(p.x, p.z))
			cel_r.append([p.x, p.z, int(p.r)])
			base = maxf(base, _topo_parede(p.x, p.z))
	var velho = L.get("telhado")
	var chave := str(cel_r) + str(base)
	if velho != null and L.get("telhado_chave", "") == chave:
		return
	if velho != null:
		velho.queue_free()
		L.erase("telhado")
	L.telhado_chave = chave
	_ver_telhados += 1 # (FPS parte 35: _moveis_dentro confere os terrenos de novo)
	L.telhado_celulas = celulas
	L.telhado_base = base
	if celulas.is_empty():
		return
	var mi := MeshInstance3D.new()
	mi.name = "telhado"
	mi.mesh = _malha_rampas(m.terreno.rampas_telhado(cel_r, grade(), _telha_sobe()), base) # rampa (o _malha_telhado antigo fica guardado)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	mi.visibility_range_end = 110.0 # FPS (2026-11-07): de muito longe não desenha (o telhado inteiro é grande; era 140 m)
	mi.visibility_range_end_margin = 8.0
	mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
	L.raiz.add_child(mi)
	L.telhado = mi

# Como no Quimera: dentro de casa (debaixo do telhado; em cima dele não conta) o telhado some e as paredes que ficam
# entre a câmera e o herói também, conforme o ângulo (fica só a sombra, a luz de dentro não muda). No modo construção
# o telhado some com a mira lá dentro (para pôr móveis e paredes); colocando telhado ou desmontando, ele aparece.
# André (2026-11-05): "igualzinho o Quimera, dependendo do ângulo e posição a parede some; não é pra sumir a parede
# toda assim que entra". Só no modo jogo: no modo construção nenhuma parede some. Dentro de casa (em cima da fundação
# ou debaixo do telhado) a câmera não bate mais nas paredes da casa (main.distancia_livre), fica longe como lá fora, e
# só as paredes que tapam a linha herói → câmera (um cone que abre para o lado da câmera) apagam devagar.
const CORTE_PERTO := 0.75 # m: meia largura do corte junto do herói
const CORTE_ABRE := 0.3 # m a mais por metro andado para o lado da câmera (cone)
const CORTE_VEL := 5.0 # quanto o apagar/voltar anda por segundo (1 = some em 0,2 s)
const TERRENO_PERTO := 25.0 # m: terreno mais longe que isso do herói não tem telhado nem parede sumindo
var dentro_de_casa := false # o herói está dentro de uma casa, no modo jogo (a câmera ignora as paredes da casa)

# FPS parte 35 (14/12; teste com 91 terrenos, como no servidor de verdade, e o herói longe de todos: a construção gastava
# ~0,85 ms por quadro no PC, ~9 µs por terreno): os telhados, as paredes, os galpões e os móveis mediam a distância até
# TODOS os terrenos do mundo a cada quadro, as portas até todas as portas, e os botões das estações (7 vezes por segundo)
# passavam por todas as peças de cada tipo. Agora cada conta guarda a lista do que pode estar perto (o raio dela mais
# FOLGA_PERTO) e só ela entra no quadro, até o herói andar (o caminho, só x e z: _andou) quase a folga; aí a lista se refaz
# olhando todos. O que ficou fora estava a mais de raio + folga e o herói andou menos que a folga: continua longe, e a
# conta de antes também pulava (a mesma resposta). Terreno ou peça que muda (_ver_pecas), telhado refeito (_ver_telhados)
# e portas achadas de novo (_ver_portas) refazem a lista na hora.
const FOLGA_PERTO := 20.0 # m
const FOLGA_ARRED := 0.05 # m: o arredondamento das contas (Vector2 é float de 32 bits)
var _andou := 0.0 # m andados pelo herói, somados a cada posição que entra numa dessas contas
var _andou_h := Vector2.ZERO
var _andou_tem := false
var _ver_telhados := 0
var _ver_portas := 0

func _andou_ate(hp: Vector3) -> float:
	var h := Vector2(hp.x, hp.z)
	if _andou_tem:
		var passo := h.distance_to(_andou_h)
		_andou += passo if is_finite(passo) else 1000.0 # posição estranha (NaN): as listas se refazem
	_andou_tem = true
	_andou_h = h
	return _andou

# terrenos a menos de TERRENO_PERTO + FOLGA_PERTO do herói na última conta inteira (telhados, paredes e galpões)
var _lp: Array = []
var _lp_ate := -1.0 # a lista vale enquanto _andou não chegar aqui
var _lp_ver := -1
var _lp_n := 0 # quantas vezes a lista foi refeita
func _lotes_que_podem(hp: Vector3) -> Array:
	var a := _andou_ate(hp)
	if _lp_ver == _ver_pecas and a < _lp_ate:
		return _lp
	_lp_ver = _ver_pecas
	_lp_ate = a + FOLGA_PERTO - FOLGA_ARRED
	_lp_n += 1
	_lp = []
	for id in lotes:
		if dist_ret(lotes[id].def, hp.x, hp.z) < TERRENO_PERTO + FOLGA_PERTO:
			_lp.append(id)
	return _lp

# os terrenos que _telhados_visiveis olha no quadro: os que podem estar perto, os que ainda não voltaram ao normal
# (_mexendo: telhado ou parede apagando ou voltando, ou terreno que ainda não foi olhado) e o meu, construindo. Os outros
# estão longe e quietos: as duas passadas de antes pulavam eles.
var _mexendo: Array = []
var _mexendo_n := -1
var _olhar: Array = []
func _lotes_a_olhar(hp: Vector3) -> Array:
	var lp := _lotes_que_podem(hp)
	if _mexendo_n != _lp_n: # lista refeita: confere todos (terreno novo ainda não tem "quieto")
		_mexendo_n = _lp_n
		_mexendo = []
		for id in lotes:
			if not lotes[id].get("quieto", false):
				_mexendo.append(id)
	var ja := {}
	var l: Array = []
	for id in lp:
		ja[id] = true
		l.append(id)
	for id in _mexendo:
		if not ja.has(id) and lotes.has(id):
			ja[id] = true
			l.append(id)
	if ativo and lotes.has(meu) and not ja.has(meu):
		l.append(meu)
	return l

# o telhado do Galpão do Clã some quando o herói está dentro (10 vezes por segundo, só nos terrenos perto)
var _t_galpao := 0.0
func _galpoes_visiveis(hp: Vector3, dt: float) -> void:
	_t_galpao -= dt
	if _t_galpao > 0.0:
		return
	_t_galpao = 0.1
	for id in _lotes_que_podem(hp): # FPS parte 35: os de fora estão a mais de TERRENO_PERTO (pulados aqui embaixo)
		var L: Dictionary = lotes[id]
		if dist_ret(L.def, hp.x, hp.z) > TERRENO_PERTO:
			continue
		for p in _grupos(L).k.get("galpao", _NADA_T):
			if not p.has("no") or not is_instance_valid(p.no):
				continue
			var tel = p.no.get_node_or_null("telhado_galpao")
			if tel == null:
				continue
			var gir: int = int(p.r) & 1
			var hw: float = float(D.construcoes.galpao.d if gir == 1 else D.construcoes.galpao.w) / 2.0
			var hd: float = float(D.construcoes.galpao.w if gir == 1 else D.construcoes.galpao.d) / 2.0
			var dentro_g: bool = absf(hp.x - float(p.x)) < hw and absf(hp.z - float(p.z)) < hd
			tel.visible = not dentro_g

# FPS (Poco do André, 08/12): as peças do terreno separadas pelo tipo (tipo_peca: borda, fundacao, movel...) e pelo k,
# guardadas até a lista de peças trocar (do_servidor_lote sempre põe uma lista nova). Os telhados, as paredes e os galpões
# perto do herói passavam por todas as peças de cada terreno todo quadro, perguntando o tipo de cada uma.
func _grupos(L: Dictionary) -> Dictionary:
	var gr = L.get("_grupos")
	if gr != null and is_same(gr.de, L.pecas):
		return gr
	gr = {"de": L.pecas, "tipo": {}, "k": {}}
	for p in L.pecas:
		var t := tipo_peca(p.k)
		if not gr.tipo.has(t):
			gr.tipo[t] = []
		gr.tipo[t].append(p)
		var k := str(p.k)
		if not gr.k.has(k):
			gr.k[k] = []
		gr.k[k].append(p)
	L._grupos = gr
	return gr

func _telhados_visiveis(hp: Vector3, dt := 0.016) -> void:
	var g := grade() / 2.0
	var dentro := false
	var livre := ativo or comprando
	# FPS (2026-11-07): só os terrenos perto do herói (ou o meu, construindo) podem ter telhado ou parede sumindo; os de
	# longe que já voltaram ao normal ("quieto") nem são olhados. Antes o laço passava por todas as peças de todos os
	# terrenos a cada quadro.
	# FPS parte 35: só os terrenos de _lotes_a_olhar (os outros estão longe e quietos: seriam pulados nas duas passadas)
	_olhar = _lotes_a_olhar(hp)
	var perto := {}
	for id in _olhar:
		if dist_ret(lotes[id].def, hp.x, hp.z) < TERRENO_PERTO or (ativo and id == meu):
			perto[id] = true
	for id in _olhar:
		var L: Dictionary = lotes[id]
		if not perto.has(id) and L.get("quieto", false):
			continue
		var mi = L.get("telhado")
		if mi == null:
			continue
		var some := false
		if perto.has(id):
			for c in L.telhado_celulas:
				if absf(hp.x - c.x) < g and absf(hp.z - c.y) < g and hp.y < float(L.telhado_base) - 0.3:
					some = true
					dentro = true
				if ativo and id == meu and not sel in ["telhado", "desmontar"] and absf(mira.x - c.x) < g + 0.3 and absf(mira.z - c.y) < g + 0.3:
					some = true
				if ativo and id == meu and andar == "terreo": # andar térreo: o telhado inteiro some (fica a sombra)
					some = true
		_apagar(mi, some, dt)
	# em cima de uma fundação (casa ainda sem telhado também conta), abaixo do alto das paredes
	if not dentro:
		var topo := float(D.get("casa", {}).get("parede", 3.1)) - 0.3
		for id in perto:
			for p in _grupos(lotes[id]).tipo.get("fundacao", _NADA_T):
				if absf(hp.x - p.x) < g and absf(hp.z - p.z) < g and hp.y < _piso(p.x, p.z) + topo:
					dentro = true
					break
			if dentro:
				break
	dentro_de_casa = dentro and not livre
	# paredes (Quimera): a linha do herói até a câmera, vista de cima; a parede que encosta nela (com folga que abre
	# para o lado da câmera) apaga. As de trás do herói e as de lado ficam.
	var a2 := Vector2(hp.x, hp.z)
	var b2 := a2
	var dir := Vector2.ZERO
	var comp := 0.0
	if dentro_de_casa and m.camera:
		var v: Vector3 = m.camera.global_position - hp
		comp = Vector2(v.x, v.z).length()
		if comp > 0.3:
			dir = Vector2(v.x, v.z) / comp
			comp += 0.6
			b2 = a2 + dir * comp
	for id in _olhar:
		var L: Dictionary = lotes[id]
		var eh_perto := perto.has(id)
		if not eh_perto and L.get("quieto", false):
			continue
		var quieto := not eh_perto
		var bordas: Array = _grupos(L).tipo.get("borda", _NADA_T)
		# FPS parte 35: herói fora de casa (nenhuma parede corta: dir zero) e todas as paredes deste terreno paradas no
		# normal na última passada, com a mesma lista (_paradas): a passada não mudaria nada (cortada continua false e o
		# apagar fica em 0). Perto das casas eram ~16 a 40 paredes por terreno a cada quadro.
		if dir != Vector2.ZERO or not is_same(L.get("_paradas"), bordas):
			var paradas := true
			for p in bordas:
				if not p.get("no") or not is_instance_valid(p.no):
					continue
				var corta := false
				if eh_perto and dir != Vector2.ZERO and absf(p.x - hp.x) < comp + g + 1.0 and absf(p.z - hp.z) < comp + g + 1.0:
					corta = _parede_tapa(p, a2, b2, dir, g)
				p.cortada = corta # a parede está cortada agora (o apagar anda devagar até lá)
				if _apagar(p.no, corta, dt) != 0.0: # (a parede não está no normal: o terreno não fica quieto)
					paradas = false
			if paradas:
				L._paradas = bordas
			else:
				L.erase("_paradas")
				quieto = false
		var tl = L.get("telhado")
		if quieto and tl != null and is_instance_valid(tl) and tl.get_meta("apagado", 0.0) != 0.0:
			quieto = false
		L.quieto = quieto
	_mexendo = [] # (FPS parte 35) os olhados que ainda não voltaram ao normal: continuam no próximo quadro
	for id in _olhar:
		if not lotes[id].get("quieto", false):
			_mexendo.append(id)

# Móveis dentro de casa (ideia do André, 2026-11-07: "o que tiver dentro das casas, só carregar quando a pessoa
# entrar"): móvel debaixo de um telhado (mesa, baú, cama, fornalha, tocha...) só é desenhado com o herói a até 8 m do
# terreno (ou construindo nele). De longe a casa fechada esconde ele mesmo; com 6, 7, 8 casas perto, os móveis de
# todo mundo deixam de ser desenhados à toa. Móvel no quintal (sem telhado em cima) continua sempre.
const MOVEIS_PERTO := 8.0
# FPS parte 35: a passada por todos os terrenos só acontece quando a lista dos que podem estar perto (_mp, MOVEIS_PERTO +
# FOLGA_PERTO) se refaz: o herói andou quase a folga, alguma peça ou telhado mudou, meu terreno mudou ou o modo
# construção/compra abriu ou fechou. Nos outros quadros, os de fora da lista continuam longe (mostra = false) com as
# mesmas peças e o mesmo telhado: a chave deles não mudou e a conta de antes pulava (só os da lista entram).
var _mp: Array = []
var _mp_ate := -1.0
var _mp_ver := -1
var _mp_vt := -1
var _mp_meu := ""
var _mp_livre := false
func _moveis_dentro(hp: Vector3) -> void:
	var G := grade()
	var a := _andou_ate(hp)
	var livre := ativo or comprando
	var todos := a >= _mp_ate or _mp_ver != _ver_pecas or _mp_vt != _ver_telhados or _mp_meu != meu or _mp_livre != livre
	if todos:
		_mp_ate = a + FOLGA_PERTO - FOLGA_ARRED
		_mp_ver = _ver_pecas
		_mp_vt = _ver_telhados
		_mp_meu = meu
		_mp_livre = livre
		_mp = []
	for id in (lotes if todos else _mp):
		var L: Dictionary = lotes[id]
		var d := dist_ret(L.def, hp.x, hp.z)
		if todos and d < MOVEIS_PERTO + FOLGA_PERTO:
			_mp.append(id)
		var mostra: bool = d < MOVEIS_PERTO or ((ativo or comprando) and id == meu)
		# a mesma chave de antes (mostra, telhado, quantas peças), sem montar uma lista nova por terreno todo quadro (FPS 08/12)
		var tc: String = L.get("telhado_chave", "")
		var np: int = L.pecas.size()
		if L.has("_moveis_chave") and L._moveis_m == mostra and L._moveis_n == np and L._moveis_tc == tc:
			continue
		L._moveis_chave = true
		L._moveis_m = mostra
		L._moveis_n = np
		L._moveis_tc = tc
		var cel := {}
		for c in L.get("telhado_celulas", []):
			cel[c] = true
		for p in L.pecas:
			if tipo_peca(p.k) != "movel" or not p.get("no") or not is_instance_valid(p.no):
				continue
			var coberto := cel.has(Vector2(floorf(p.x / G) * G + G / 2.0, floorf(p.z / G) * G + G / 2.0))
			p.no.visible = mostra or not coberto

# a parede p (de 2 m, na linha da grade) tapa a vista do herói (a2) até a câmera (b2)?
func _parede_tapa(p: Dictionary, a2: Vector2, b2: Vector2, dir: Vector2, g: float) -> bool:
	var e := Vector2(0.0, g) if p.r & 1 else Vector2(g, 0.0)
	var c := Vector2(p.x, p.z)
	var w0 := c - e
	var w1 := c + e
	# o ponto da parede mais perto da linha
	var pts: Array = [w0, w1, Geometry2D.get_closest_point_to_segment(a2, w0, w1), Geometry2D.get_closest_point_to_segment(b2, w0, w1)]
	var cruz = Geometry2D.segment_intersects_segment(a2, b2, w0, w1)
	if cruz != null:
		pts.append(cruz)
	for q in pts:
		var t: float = (q - a2).dot(dir)
		if t < 0.25:
			continue # atrás do herói ou colada nele: fica
		var lado: float = absf((q - a2).cross(dir))
		if lado < CORTE_PERTO + CORTE_ABRE * t and t < (b2 - a2).length():
			return true
	return false

# apaga devagar (transparência) e, apagado de vez, fica só a sombra; volta do mesmo jeito. Devolve o quanto está apagado
# depois da conta (0 = normal; FPS parte 35)
func _apagar(no: Node3D, some: bool, dt: float) -> float:
	var k: float = no.get_meta("apagado", 0.0)
	var alvo := 1.0 if some else 0.0
	if k == alvo:
		return k
	k = move_toward(k, alvo, dt * CORTE_VEL)
	no.set_meta("apagado", k)
	var malhas: Array = [no] if no is MeshInstance3D else no.find_children("*", "MeshInstance3D", true, false)
	for q in malhas:
		if k >= 1.0:
			q.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY # some, mas a sombra fica
			q.transparency = 0.0
		else:
			q.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			q.transparency = k
	return k

# portas: a folha abre quando o herói chega perto e fecha quando ele sai
# FPS (Poco do André, 08/12: 3 a 4,6 ms a cada terreno que muda; os clãs bot constroem o tempo todo): antes passava por
# todas as peças de todos os terrenos (~2 mil, como_peca em cada uma). Agora só pelas peças dos tipos que são porta, do
# índice por tipo (_pecas_do_tipo, refeito quando alguma peça muda). As mesmas folhas; a ordem da lista não importa
# (_mexer_portas mexe em cada folha sozinha)
# FPS parte 28 (14/12): a folha de cada porta é achada uma vez só por nó de peça (_folhas: id do nó -> folha). A busca
# descia o modelo inteiro de todas as portas do mundo a cada terreno que mudava (4 a 7 ms no PC com 91 terrenos); o modelo
# de uma peça não muda depois que ela nasce (_copia), então a folha guardada é a mesma que a busca acharia.
var _folhas := {}
func _achar_portas() -> void:
	_portas.clear()
	_ver_portas += 1 # (FPS parte 35: a lista das portas perto se refaz)
	_pecas_do_tipo("") # (refaz o índice se alguma peça mudou)
	var ant := _folhas
	_folhas = {}
	for k in _por_tipo:
		if como_peca(k) != "porta":
			continue
		for e in _por_tipo[k]:
			var p: Dictionary = e[1]
			if p.get("no") and is_instance_valid(p.no):
				var nid: int = p.no.get_instance_id()
				var f = ant[nid] if ant.has(nid) else p.no.find_child("folha", true, false)
				_folhas[nid] = f
				if f and is_instance_valid(f):
					_portas.append(f)

# FPS parte 35: só as portas a menos de 1,6 m + FOLGA_PERTO, ou abertas/mexendo, na última conta inteira (_pp). As de
# fora estão fechadas (giro 0) e longe: a conta de antes não mexia nelas (move_toward de 0 até 0).
var _pp: Array = []
var _pp_ate := -1.0
var _pp_ver := -1
func _mexer_portas(hp: Vector3, dt: float) -> void:
	var a := _andou_ate(hp)
	if a >= _pp_ate or _pp_ver != _ver_portas:
		_pp_ate = a + FOLGA_PERTO - FOLGA_ARRED
		_pp_ver = _ver_portas
		_pp = []
		for f in _portas:
			if not is_instance_valid(f):
				continue
			var c0: Vector3 = f.get_parent().global_position
			if Vector2(c0.x - hp.x, c0.z - hp.z).length() < 1.6 + FOLGA_PERTO or f.rotation.y != 0.0:
				_pp.append(f)
	for f in _pp:
		if not is_instance_valid(f):
			continue
		var c: Vector3 = f.get_parent().global_position
		var perto := Vector2(c.x - hp.x, c.z - hp.z).length() < 1.6
		# FPS (Poco do André, 08/12): parada (aberta ou fechada), a folha não recebe o mesmo giro de novo; cada escrita
		# refazia a posição dela no desenho, todo quadro, para as portas de todos os terrenos do mundo
		var y0: float = f.rotation.y
		var y1 := move_toward(y0, -1.75 if perto else 0.0, dt * 4.0)
		if y1 != y0:
			f.rotation.y = y1

# ---------- horta: terra arada, molhada e a planta em cada fase ----------
func agora_ms() -> float:
	return Time.get_unix_time_from_system() * 1000.0 + relogio

# André 2026-11-26: "eu passando de longe conseguiria perceber que ela está em funcionamento": o fogo da fornalha só fica
# aceso até o instante (fim) que o servidor mandou; sem material, sem combustível ou pronto cheio, apaga
var _fogo_t := 0.0
# FPS parte 26: vários avisos de lote no mesmo quadro (o servidor manda 19 a cada mudança de base) acendiam e apagavam o
# fogo de todas as fornalhas do mundo a cada aviso; agora uma vez só, no fim do mesmo quadro (antes de desenhar)
var _fogo_adiado := false
func _fogo_no_fim_do_quadro() -> void:
	if _fogo_adiado:
		return
	_fogo_adiado = true
	_fogo_adiado_agora.call_deferred()

func _fogo_adiado_agora() -> void:
	_fogo_adiado = false
	_fogo_fornalhas()

func _fogo_fornalhas() -> void:
	var agora := agora_ms()
	for e in _pecas_do_tipo("fornalha"): # FPS 08/12: só as fornalhas, não todas as peças do mundo
		var p: Dictionary = e[1]
		var no = p.get("no")
		if no == null or not is_instance_valid(no):
			continue
		var f = no.get_node_or_null("chama")
		if f != null:
			f.visible = float(p.get("fim", 0.0)) > agora

func _crescida(h: Dictionary) -> float:
	if h.c == "" or not D.plantas.has(h.c):
		return 0.0
	var ag := agora_ms()
	var rega: float = float(D.horta.rega) * 3600000.0
	var g: float = h.g
	var ini: float = max(h.u, h.w)
	var fim: float = min(ag, h.w + rega)
	if fim > ini:
		g += (fim - ini) / 3600000.0
	var G := float(D.plantas[h.c].G)
	return g / G

static func fase(f: float) -> int:
	return 4 if f >= 1.0 else 0 if f < 0.03 else 1 if f < 0.4 else 2 if f < 0.75 else 3

func _molhada(h: Dictionary) -> bool:
	return h.w > 0.0 and agora_ms() < h.w + float(D.horta.rega) * 3600000.0

# Canteiros aos poucos (2026-11-14, registro das travadas: logo depois de entrar, a lista dos terrenos custou 197 ms
# no PC, 148 deles desenhando os 36 canteiros; a terra arada sozinha, 114 ms: uns 145 pontos por canteiro, cada um
# com a altura do chão). Agora o canteiro entra numa fila e sai desenhado igual, CANTEIRO_US por quadro (pelo menos
# um por quadro). na_fila guarda se é para refazer a terra também (forcar).
const CANTEIRO_US := 3000
var _fila_canteiros: Array = []
func _enfileirar_canteiro(h: Dictionary, forcar := false) -> void:
	if h.has("na_fila"):
		h.na_fila = h.na_fila or forcar
		return
	h.na_fila = forcar
	_fila_canteiros.append(h)

func _desenhar_fila_canteiros() -> void:
	var t0 := Time.get_ticks_usec()
	while not _fila_canteiros.is_empty():
		var h: Dictionary = _fila_canteiros.pop_front()
		var forcar: bool = h.get("na_fila", false)
		h.erase("na_fila")
		if h.get("no") != null and is_instance_valid(h.no) and h.no.is_inside_tree():
			_desenhar_canteiro(h, forcar)
		if Time.get_ticks_usec() - t0 >= CANTEIRO_US:
			break
	if m.lentidao and Time.get_ticks_usec() - t0 > 1000:
		m.lentidao.ev("canteiros", t0)

# o chão mudou de altura (aviso terreno.chao_mudou; André 2026-11-23: "grama sobrepondo a terra arada"): a terra arada e
# as peças dos lotes dessas áreas vão para o chão novo
func chao_mudou_areas(areas: Array) -> void:
	var mexeu: Array = [] # terrenos com peça dentro da área: chão (pisos) e telhado refeitos na altura nova
	for id in lotes:
		var L: Dictionary = lotes[id]
		if L.has("def"):
			var rl := Rect2(float(L.def.x0), float(L.def.z0), float(L.def.x1) - float(L.def.x0), float(L.def.z1) - float(L.def.z0)).grow(1.0)
			for area: Rect2 in areas:
				if area.intersects(rl):
					mexeu.append(L)
					break
		for c in L.get("horta", {}):
			var h: Dictionary = L.horta[c]
			if h.has("no") and is_instance_valid(h.no) and _em_alguma(areas, Vector2(h.no.position.x, h.no.position.z)):
				h.no.position.y = m.terreno.altura(h.i + 0.5, h.j + 0.5)
				_desenhar_canteiro(h, true)
		for p in L.get("pecas", []):
			if p is Dictionary and _em_alguma(areas, Vector2(float(p.x), float(p.z))):
				L._circ_v = -1 # FPS parte 28: o topo dos móveis daqui usa o chão novo (_refazer_solidos refaz este terreno)
				if p.has("no") and is_instance_valid(p.no):
					p.no.position.y = _y_peca(p)
	# André 2026-11-26 ("as casas ainda estão sem telhado até hoje"): o telhado é uma malha só por terreno, feita na
	# altura do chão de quando a peça chegou. Na base do clã o chão nivela depois (este aviso): paredes e fundação
	# subiam para o chão novo, mas o telhado ficava na altura velha, enterrado dentro da casa, e o chão de andar
	# (pisos, guardado por terreno desde o #979) também. Agora os dois são refeitos para os terrenos da área.
	if not mexeu.is_empty():
		for L in mexeu:
			L.erase("_pisos_l")
		_refazer_pisos_de("-") # só os terrenos sem _pisos_l (os da área) são refeitos; os outros usam o guardado
		for L in mexeu:
			_refazer_telhado(L)
	# André 2026-11-23 (v2975: "todos os móveis, bancadas, baús e fornos ficaram não sólidos"): a batida dos móveis tem
	# altura (topo = chão + alto); feita com o chão de antes do nivelamento, o herói passava por cima dela quando o
	# chão subiu. Refaz com o chão novo.
	_refazer_solidos()

static func _em_alguma(areas: Array, p: Vector2) -> bool:
	for r: Rect2 in areas:
		if r.has_point(p):
			return true
	return false

func _desenhar_canteiro(h: Dictionary, forcar := false) -> void:
	var f := fase(_crescida(h)) if h.c != "" else -1
	var mo := _molhada(h)
	# 2026-11-13 (André: "o terreno arado seco tá com falhas nas conexões, dá pra ver a grama por baixo"): arar o
	# vizinho muda a emenda (mask), mas a terra seca saía aqui sem refazer a malha e ficava com a borda solta (o
	# desbotado no chão) virada para o vizinho. A molhada se refazia ao regar, por isso ficava perfeita.
	if not forcar and f == h.fase and mo == h.molhada and h.get("mask", 0) == h.get("mask_feita", -1):
		return
	var mudou_terra: bool = forcar or mo != h.molhada or h.get("mask", 0) != h.get("mask_feita", -1)
	h.fase = f
	h.molhada = mo
	for n in h.no.get_children():
		if n.name == "info": # placa da planta (barra e tempo) fica; _info_planta cuida dela
			continue
		if mudou_terra or n.name != "terra":
			n.queue_free()
	if mudou_terra or h.no.get_node_or_null("terra") == null:
		var terra := MeshInstance3D.new()
		terra.name = "terra"
		terra.mesh = _malha_terra(h)
		terra.material_override = _mat_terra(mo)
		terra.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		terra.visibility_range_end = TERRA_LONGE
		terra.visibility_range_end_margin = 8.0
		terra.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
		h.no.add_child(terra)
		h.mask_feita = h.get("mask", 0)
	if f >= 0:
		_desenhar_planta(h.no, h.c, f)
		_aliviar_planta(h.no.get_child(h.no.get_child_count() - 1), h.c)
	_info_planta(h, _placa_perto(h.no.position.distance_squared_to(m.heroi.position))) # plantou/regou: a placa já muda

# ---------- placa da planta (André 2026-11-07: "quando eu plantei não mostra nada") ----------
# Em cima de cada planta, perto do herói: nome + fase, barra de crescimento e o que fazer: "Precisa regar!" (terra
# seca, não cresce), "Regada · falta 1h 20min" ou "Pronta para colher!". Conta igual à do servidor (_crescida).
# André 2026-11-07 (2): placa curta ("Rabanete 42%" e embaixo "Regada") e só no modo construção; fora dele aparecem só
# as plantas e o terreno. No modo construção a câmera anda solta, então a placa vale para o terreno todo (60 m).
const INFO_PERTO := 14.0 # metros
const INFO_PERTO_CONSTRUINDO := 60.0

func _placa_perto(d2: float) -> bool:
	return ativo and d2 < INFO_PERTO_CONSTRUINDO * INFO_PERTO_CONSTRUINDO

# entrou ou saiu do modo construção: mostra ou esconde as placas na hora (sem esperar os 2 s)
func _refrescar_placas() -> void:
	if m.heroi == null:
		return
	var hp: Vector3 = m.heroi.position
	for id in lotes:
		for c in lotes[id].horta:
			var h: Dictionary = lotes[id].horta[c]
			if h.has("no") and is_instance_valid(h.no):
				_info_planta(h, _placa_perto(h.no.position.distance_squared_to(hp)))
const FASES_PLANTA := ["Semente", "Brotando", "Crescendo", "Quase pronta", "Pronta"]
const BARRA_W := 0.62
var _mat_barra := {}

func _mat_info(cor: Color, prio: int) -> StandardMaterial3D:
	var k := "%s/%d" % [cor.to_html(), prio]
	if not _mat_barra.has(k):
		var mt := StandardMaterial3D.new()
		mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mt.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
		mt.no_depth_test = true
		mt.albedo_color = cor
		mt.render_priority = prio
		_mat_barra[k] = mt
	return _mat_barra[k]

static func _tempo_txt(horas: float) -> String:
	var mn := int(ceil(horas * 60.0))
	if mn < 60:
		return "%d min" % maxi(1, mn)
	return "%dh %02dmin" % [mn / 60, mn % 60] if mn % 60 else "%dh" % (mn / 60)

func _info_planta(h: Dictionary, perto: bool) -> void:
	# FPS 08/12: a placa só existe no canteiro que já mostrou uma (tem_info); longe, nos outros não há o que esconder
	# (a conferência de 2 s passava por todos os canteiros do mundo procurando a placa pelo nome)
	if not perto and not h.get("tem_info", false):
		return
	var info: Node3D = h.no.get_node_or_null("info")
	if not perto or h.c == "" or not D.plantas.has(h.c):
		if info:
			info.visible = false
		return
	if info == null:
		h.tem_info = true
		info = Node3D.new()
		info.name = "info"
		var fundo := MeshInstance3D.new()
		fundo.name = "fundo"
		var qf := QuadMesh.new()
		qf.size = Vector2(BARRA_W + 0.04, 0.095)
		fundo.mesh = qf
		fundo.material_override = _mat_info(Color(0.08, 0.06, 0.04, 0.8), 10)
		fundo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		info.add_child(fundo)
		var cheio := MeshInstance3D.new()
		cheio.name = "cheio"
		cheio.mesh = QuadMesh.new()
		cheio.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		info.add_child(cheio)
		var t := Label3D.new()
		t.name = "txt"
		t.font = m.fonte_nome()
		t.font_size = 34
		t.pixel_size = 0.0045
		t.outline_size = 10
		t.outline_modulate = Color(0.08, 0.06, 0.04)
		t.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		t.no_depth_test = true
		t.render_priority = 12
		t.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM # o texto fica todo acima da barra
		t.position.y = 0.07
		info.add_child(t)
		h.no.add_child(info)
	info.visible = true
	var P: Dictionary = D.plantas[h.c]
	var cr := minf(1.0, _crescida(h))
	var f := fase(cr)
	var mo := _molhada(h)
	var txt: Label3D = info.get_node("txt")
	var cor_barra: Color
	var linha2: String
	if f >= 4:
		cor_barra = Color(0.45, 0.9, 0.35)
		linha2 = "Pronta!"
		txt.modulate = Color(0.6, 1.0, 0.5)
	elif not mo:
		cor_barra = Color(0.85, 0.7, 0.3)
		linha2 = "Precisa regar"
		txt.modulate = Color(1.0, 0.72, 0.35)
	else:
		cor_barra = Color(0.35, 0.7, 1.0)
		linha2 = "Regada"
		txt.modulate = Color(0.85, 0.93, 1.0)
	txt.text = "%s %d%%\n%s" % [Idioma.t(str(P.nome)), int(cr * 100.0), Idioma.t(linha2)]
	# barra: o pedaço cheio cresce da esquerda (center_offset no espaço da malha acompanha o billboard)
	var cheio: MeshInstance3D = info.get_node("cheio")
	var q: QuadMesh = cheio.mesh
	var w := maxf(0.005, BARRA_W * cr)
	q.size = Vector2(w, 0.06)
	q.center_offset = Vector3((w - BARRA_W) / 2.0, 0, 0)
	cheio.material_override = _mat_info(cor_barra, 11)
	info.position.y = 0.95 # acima da planta (abóbora e milho são os mais altos)

# Terra arada como a do Quimera (mgSoGeo, melhoria pedida pelo André em 2026-11-04): uma malha por canteiro que
# emenda com os vizinhos arados e, onde não tem vizinho, se desfaz no chão com borda irregular (ruído), sem caixa
# quadrada. Sulcos em ondas (3 por metro), cor e altura variando com ruído; molhada fica mais escura e brilhante.
# mask: 1 = arado a oeste (x-1), 2 = leste (x+1), 4 = norte (z-1), 8 = sul (z+1)
static func _ruido(x: float, z: float) -> float:
	var i := floorf(x)
	var j := floorf(z)
	var fx := x - i
	var fz := z - j
	var u := fx * fx * (3.0 - 2.0 * fx)
	var v := fz * fz * (3.0 - 2.0 * fz)
	return (_h2(i, j) * (1.0 - u) + _h2(i + 1.0, j) * u) * (1.0 - v) + (_h2(i, j + 1.0) * (1.0 - u) + _h2(i + 1.0, j + 1.0) * u) * v

static func _h2(i: float, j: float) -> float:
	var n := sin(i * 127.1 + j * 311.7) * 43758.5453
	return n - floorf(n)

func _mask_horta(L: Dictionary, h: Dictionary) -> int:
	var i: int = h.i
	var j: int = h.j
	var mk := 0
	if L.horta.has("%d,%d" % [i - 1, j]): mk |= 1
	if L.horta.has("%d,%d" % [i + 1, j]): mk |= 2
	if L.horta.has("%d,%d" % [i, j - 1]): mk |= 4
	if L.horta.has("%d,%d" % [i, j + 1]): mk |= 8
	return mk

func _malha_terra(h: Dictionary) -> ArrayMesh:
	var mk: int = h.get("mask", 0)
	var W := mk & 1 != 0
	var E := mk & 2 != 0
	var N := mk & 4 != 0
	var S := mk & 8 != 0
	var R := 0.25 # quanto a terra solta passa da borda do canteiro (sem vizinho)
	var x0 := -0.5 if W else -0.5 - R
	var x1 := 0.5 if E else 0.5 + R
	var z0 := -0.5 if N else -0.5 - R
	var z1 := 0.5 if S else 0.5 + R
	var nx := int(round((x1 - x0) * 8.0))
	var nz := int(round((z1 - z0) * 12.0))
	var cx: float = h.no.position.x
	var cz: float = h.no.position.z
	var gy: float = h.no.position.y
	var P := PackedVector3Array()
	var C := PackedColorArray()
	var U := PackedVector2Array()
	var A := PackedFloat32Array()
	var I := PackedInt32Array()
	for j in nz + 1:
		for i in nx + 1:
			var lx := x0 + (x1 - x0) * i / nx
			var lz := z0 + (z1 - z0) * j / nz
			var wx := cx + lx
			var wz := cz + lz
			var qx := maxf(0.0, absf(lx) - 0.34) if ((not W and lx < 0.0) or (not E and lx > 0.0)) else 0.0
			var qz := maxf(0.0, absf(lz) - 0.34) if ((not N and lz < 0.0) or (not S and lz > 0.0)) else 0.0
			var q := Vector2(qx, qz).length()
			if q > 0.0:
				q += (_ruido(wx * 2.3, wz * 2.3) - 0.5) * 0.26 + (_ruido(wx * 7.1 + 9.0, wz * 7.1 + 3.0) - 0.5) * 0.1
			var t := clampf(q / 0.3, 0.0, 1.0)
			var f := 1.0 - t * t * (3.0 - 2.0 * t)
			var rg := -cos(wz * PI * 6.0) # sulcos
			var n2 := _ruido(wx * 3.1 + 17.0, wz * 3.1 + 5.0)
			var y: float = m.terreno.altura(wx, wz) - gy
			P.append(Vector3(lx, y + 0.018 + (0.04 + rg * 0.034 + (n2 - 0.5) * 0.014) * f, lz))
			var b := 0.93 + (n2 - 0.5) * 0.24 + rg * 0.13 + (1.0 - f) * 0.07
			var a := minf(1.0, f * 1.6)
			C.append(Color(b, b * 0.985, b * 0.965, a))
			A.append(a)
			U.append(Vector2(wx, wz) * 0.5)
	for j in nz:
		for i in nx:
			var p := j * (nx + 1) + i
			var q := p + nx + 1
			if A[p] + A[p + 1] + A[q] + A[q + 1] < 0.01:
				continue
			I.append_array([p, p + 1, q, p + 1, q + 1, q])
	var st := SurfaceTool.new()
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = P
	arr[Mesh.ARRAY_COLOR] = C
	arr[Mesh.ARRAY_TEX_UV] = U
	arr[Mesh.ARRAY_INDEX] = I
	# direto das listas (2026-11-14): criar a malha e ler de volta (create_from) fazia o jogo esperar o desenho (malhas.gd)
	st.create_from_arrays(arr)
	st.generate_normals()
	return st.commit()

# A grama do chão (main.gd grama_pedacos) não fura a terra arada: as folhas em cima de um canteiro (com a borda solta)
# ficam com tamanho zero; desarou, voltam. Só mexe nos pedaços que encostam no lote.
var _grama_original := {} # MultiMeshInstance3D -> buffer de antes
var _grama_buf0 := {} # MultiMeshInstance3D -> buffer de antes, guardado para não ler da placa de novo
var _grama_ret := {} # MultiMeshInstance3D -> retângulo no chão (x, z)
# 2026-11-05 (André: "o chão continua com grama"): cada pedaço de grama (24 m) pega vários terrenos. A conta refazia o
# pedaço a partir da grama original olhando só o terreno que chegou, e devolvia a grama embaixo das casas dos vizinhos
# (o último terreno a chegar ganhava). Agora a conta olha todos os terrenos de uma vez, sempre que um deles muda.
# FPS (Poco do André, 08/12: 9 a 11 ms a cada terreno que muda; no PC, com 85 terrenos, 9 ms): a grama de folhinhas
# (montar_grama) saiu do jogo (André 2026-11-10) e as listas da grama ficaram vazias, mas a conta ainda montava o
# retângulo de todas as peças de todos os terrenos para ela. Agora as caixas, os canteiros e as peças só são montados
# quando há um pedaço de grama para conferir (_tapas_grama). E as samambaias: a lista dos terrenos cheios é guardada;
# igual à da última vez, cada samambaia já está como devia (só esta conta mexe nelas) e nada é refeito. Mudou, só a
# que troca de estado (_tapa) é escrita de novo. O que fica tapado e o que fica à vista é o mesmo de antes
var _cheios_antes = null # a lista de retângulos dos terrenos cheios na última passada (null = nunca passou)
func _grama_sob_horta(_L = null) -> void:
	if m.get("grama_pedacos") == null:
		return
	# samambaias do vila.glb nas Terras (main.gd fetos_terras, André 2026-11-13: "ainda tem planta sobressaindo na
	# terra arada"): a que encosta num terreno com obra ou horta some; o terreno saiu ou ficou vazio, ela volta
	var cheios: Array = []
	for id in lotes:
		var L: Dictionary = lotes[id]
		if not (L.pecas.is_empty() and L.horta.is_empty()):
			var l: Dictionary = L.def
			cheios.append(Rect2(float(l.x0), float(l.z0), float(l.x1) - float(l.x0), float(l.z1) - float(l.z0)))
	var fetos: Array = m.get("fetos_terras") if m.get("fetos_terras") != null else []
	if _cheios_antes == null or cheios != _cheios_antes or (not fetos.is_empty() and not fetos[0].has("_tapa")):
		_cheios_antes = cheios
		for f in fetos:
			var tapa := false
			for R in cheios:
				if R.intersects(f.r):
					tapa = true
					break
			if f.get("_tapa") != tapa: # (sem _tapa: nunca escrita aqui; escreve)
				f["_tapa"] = tapa
				(f.mm as MultiMesh).set_instance_transform(f.i, Transform3D(Basis().scaled(Vector3.ZERO), f.t.origin) if tapa else f.t)
	# a grama da vila e a das clareiras da mata (os lotes ficam perto da mata: era a que ainda furava o piso)
	var caixas: Array = []
	var celulas := {}
	var tampas: Array = []
	var montou := false
	for g in m.grama_pedacos + m.get("grama_mata") if m.get("grama_mata") != null else m.grama_pedacos:
		if not is_instance_valid(g) or g.multimesh == null:
			continue
		var mm: MultiMesh = g.multimesh
		var n := mm.instance_count
		if n == 0:
			continue
		if not montou:
			montou = true
			_tapas_grama(caixas, celulas, tampas)
		# o retângulo e o buffer de antes são lidos da placa uma vez por pedaço (get_aabb e buffer fazem o jogo esperar o
		# desenho) e ficam guardados; o retângulo de antes vale sempre (a grama tapada encolhe, mas o lugar é o mesmo)
		var rb: Rect2
		if _grama_ret.has(g):
			rb = _grama_ret[g]
		else:
			var bb: AABB = g.global_transform * mm.get_aabb()
			rb = Rect2(bb.position.x, bb.position.z, bb.size.x, bb.size.z)
			_grama_ret[g] = rb
		var perto: Array = []
		for c in caixas:
			if c.intersects(rb):
				perto.append(c)
		if perto.is_empty() and not _grama_original.has(g):
			continue
		var orig: PackedFloat32Array
		if _grama_buf0.has(g):
			orig = _grama_buf0[g]
		else:
			orig = mm.buffer
			_grama_buf0[g] = orig
		var estava := _grama_original.has(g)
		_grama_original[g] = orig
		var buf := orig.duplicate()
		var mexeu := false
		for i in n:
			var x: float = buf[i * 16 + 3]
			var z: float = buf[i * 16 + 11]
			var dentro := false
			for c in perto:
				if c.has_point(Vector2(x, z)):
					dentro = true
					break
			if not dentro:
				continue
			var tapa := false
			for di in [-1, 0, 1]: # a terra solta passa uns 25 cm da borda
				for dj in [-1, 0, 1]:
					var k := Vector2i(floori(x) + di, floori(z) + dj)
					if celulas.has(k) and absf(x - (k.x + 0.5)) < 0.72 and absf(z - (k.y + 0.5)) < 0.72:
						tapa = true
			if not tapa:
				for R in tampas:
					if R.has_point(Vector2(x, z)):
						tapa = true
						break
			if tapa:
				for c in [0, 1, 2, 4, 5, 6, 8, 9, 10]:
					buf[i * 16 + c] = 0.0
				mexeu = true
		if mexeu or estava: # nada tapado e nada para destapar: não manda o buffer de novo para a placa
			mm.buffer = buf
		if not mexeu:
			_grama_original.erase(g)

# as caixas dos terrenos (e da área da base), os canteiros e o retângulo de cada peça que tapa a grama do _grama_sob_horta
func _tapas_grama(caixas: Array, celulas: Dictionary, tampas: Array) -> void:
	for id in lotes:
		var L: Dictionary = lotes[id]
		var l: Dictionary = L.def
		caixas.append(Rect2(float(l.x0) - 1.0, float(l.z0) - 1.0, float(l.x1) - float(l.x0) + 2.0, float(l.z1) - float(l.z0) + 2.0))
		var ra := _ret_area(L.get("area"))
		if not ra.is_empty(): # horta na área comum da base do clã
			caixas.append(Rect2(float(ra.x0) - 1.0, float(ra.z0) - 1.0, float(ra.x1) - float(ra.x0) + 2.0, float(ra.z1) - float(ra.z0) + 2.0))
		for c in L.horta:
			celulas[Vector2i(L.horta[c].i, L.horta[c].j)] = true
		# nada de grama furando a fundação, o piso ou os móveis; o retângulo de cada peça (menos o telhado, que fica no
		# alto) tapa a grama embaixo, com uma folga de 15 cm
		for p in L.pecas:
			if tipo_peca(p.k) != "telhado" and D.construcoes.has(p.k):
				tampas.append(ret_peca(p.k, p.x, p.z, p.r).grow(0.15))

var _mats_terra := {}
func _mat_terra(molhada: bool) -> StandardMaterial3D:
	if _mats_terra.has(molhada):
		return _mats_terra[molhada]
	var mt := StandardMaterial3D.new()
	var tex = load("res://modelos/stony_dirt_path.jpg") if ResourceLoader.exists("res://modelos/stony_dirt_path.jpg") else null
	if tex:
		mt.albedo_texture = tex
	mt.vertex_color_use_as_albedo = true
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	# a textura já é terra marrom (média ~0,40/0,27/0,16): a cor só clareia ou escurece um pouco. Antes ela multiplicava
	# por um marrom de novo e a terra saía quase preta (direção de arte 2026-11-04: alvo #6b4a30, molhada mais escura)
	mt.albedo_color = Color(0.68, 0.62, 0.6) if molhada else Color(1.12, 1.06, 1.0)
	mt.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	mt.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	mt.metallic = 0.0
	mt.roughness = 0.6 if molhada else 1.0
	mt.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_mats_terra[molhada] = mt
	return mt

# planta feita de folhas e fruto nas cores do Quimera (PLANTAS.cor e .folha), maior a cada fase
# FPS (André 2026-11-13: "juntar tudo como se fosse um desenho só"; as travadas no lobo eram na entrada das Terras da
# Estrada): cada planta eram 6 a 10 caixinhas soltas, cada uma com sombra e desenhada de qualquer distância (uma chamada
# de desenho por caixinha, e outra na sombra). Agora a planta vira uma malha só (uma parte por material, o mesmo
# desenho), as baixinhas ficam sem sombra (o milho, alto, continua com) e de longe a planta não é desenhada.
const PLANTA_LONGE := 60.0 # m
const TERRA_LONGE := 100.0 # m: a terra arada some junto com as casas (alcance das paredes)
func _aliviar_planta(r: Node3D, c: String) -> void:
	juntar_malhas(r)
	_longe(r, PLANTA_LONGE)
	if c != "milho":
		for g: GeometryInstance3D in r.find_children("*", "GeometryInstance3D", true, false):
			g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

static func _longe(raiz: Node3D, longe: float) -> void:
	for g: GeometryInstance3D in raiz.find_children("*", "GeometryInstance3D", true, false):
		g.visibility_range_end = longe
		g.visibility_range_end_margin = 6.0
		g.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF

func _desenhar_planta(pai: Node3D, c: String, f: int) -> void:
	var P: Dictionary = D.plantas[c]
	var folha := _mat_cor(Color(str(P.folha)))
	var fruto := _mat_cor(Color(str(P.cor)))
	var r := Node3D.new()
	r.position.y = 0.08
	r.rotation.y = fmod(abs(pai.position.x * 7.3 + pai.position.z * 13.1), TAU)
	pai.add_child(r)
	if f == 0: # sementes na terra
		for i in 3:
			_caixa(r, Vector3(0.05, 0.03, 0.05), Vector3(-0.15 + i * 0.15, 0.0, 0), _mat_cor(Color(0.23, 0.15, 0.09)))
		return
	var alto: float = [0.0, 0.14, 0.28, 0.42, 0.46][f]
	if c == "milho":
		var h: float = [0.0, 0.3, 0.7, 1.1, 1.3][f]
		_caixa(r, Vector3(0.05, h, 0.05), Vector3(0, h / 2.0, 0), folha)
		for i in 3:
			_caixa(r, Vector3(0.04, 0.02, 0.36), Vector3(0, h * (0.35 + i * 0.22), 0.12), folha, Vector3(-0.5, i * 2.1, 0))
		if f >= 3:
			_caixa(r, Vector3(0.09, 0.24, 0.09), Vector3(0.06, h * 0.6, 0), fruto if f >= 4 else _mat_cor(Color("cfe08a")), Vector3(0, 0, -0.3))
		return
	# folhas em roseta
	var n_folhas := 5
	for i in n_folhas:
		var a := TAU * i / n_folhas
		var fo := _caixa(r, Vector3(0.07, 0.015, alto * 0.75 + 0.05), Vector3(sin(a) * alto * 0.3, alto * 0.45, cos(a) * alto * 0.3), folha)
		fo.rotation = Vector3(-0.9, a, 0)
	if f < 3:
		return
	var k := 1.0 if f >= 4 else 0.6
	match c:
		"abobora":
			var s := SphereMesh.new()
			s.radius = 0.2 * k
			s.height = 0.3 * k
			s.radial_segments = 12
			s.rings = 6
			var mi := MeshInstance3D.new()
			mi.mesh = s
			mi.material_override = fruto if f >= 4 else _mat_cor(Color("9fbf5a"))
			mi.position = Vector3(0.18, 0.13 * k, 0.1)
			r.add_child(mi)
		"tomate":
			for i in 4:
				var s := SphereMesh.new()
				s.radius = 0.05 * k
				s.height = 0.1 * k
				s.radial_segments = 8
				s.rings = 4
				var mi := MeshInstance3D.new()
				mi.mesh = s
				mi.material_override = fruto if f >= 4 else _mat_cor(Color("8fc04a"))
				mi.position = Vector3(sin(i * 1.7) * 0.12, alto * 0.5 + (i % 2) * 0.08, cos(i * 1.7) * 0.12)
				r.add_child(mi)
		_: # rabanete, cenoura, batata: o topo aparece na terra
			var s := SphereMesh.new()
			s.radius = 0.06 * k
			s.height = 0.09 * k
			s.radial_segments = 8
			s.rings = 4
			var mi := MeshInstance3D.new()
			mi.mesh = s
			mi.material_override = fruto
			mi.position = Vector3(0, 0.02, 0)
			r.add_child(mi)

# ---------- conta de "pode ou não pode" (a mesma do servidor: shared/simulacao.js motivoPeca / motivoHorta) ----------
func ret_peca(k: String, x: float, z: float, r: int) -> Rect2:
	var C: Dictionary = D.construcoes[k]
	var w: float = float(C.d) if r % 2 == 1 else float(C.w)
	var d: float = float(C.w) if r % 2 == 1 else float(C.d)
	return Rect2(x - w / 2.0, z - d / 2.0, w, d)

# Móvel encostado na parede (pedido do André, 2026-11-06): a grade de 0,5 m deixava o baú, o fogão e a bancada
# quase meio metro longe da parede (ou em cima dela, vermelho). Com a mira a até ENCOSTA m da face de uma
# parede/porta/janela, o móvel vai colado nela (folga de 4 cm, que passa pelas juntas). Longe da parede, fica na
# grade de 0,5 m de antes (dá para centralizar). O servidor aceita a posição (arredonda em 5 cm e confere o espaço).
# Paletes juntos (André 2026-11-23: "quando eu juntasse um do lado do outro, ficassem como se fosse uma coisa só"): a
# marca amarela do chão contorna o grupo todo, sem emenda entre os encostados (só os lados que não encostam em outro).
func _marca_paletes(L: Dictionary) -> void:
	var velha = L.raiz.get_node_or_null("marca_paletes")
	if velha:
		velha.queue_free()
	var pals := []
	for p in L.pecas:
		if str(p.k) == "palete":
			pals.append(p)
	if pals.is_empty():
		return
	var raiz := Node3D.new()
	raiz.name = "marca_paletes"
	L.raiz.add_child(raiz)
	var tinta := _mat_cor(Color(0.86, 0.74, 0.3))
	const F := 0.15 # a marca fica 15 cm pra fora da madeira
	const E := 0.06 # largura da faixa
	for p in pals:
		var R := ret_peca("palete", float(p.x), float(p.z), int(p.r)).grow(F)
		var y := _y_peca(p) + 0.006
		# cada lado: [início, fim, fixo, ao longo de x?, pra fora]
		for lado in [[R.position.x, R.end.x, R.position.y, true, -1.0], [R.position.x, R.end.x, R.end.y, true, 1.0],
				[R.position.y, R.end.y, R.position.x, false, -1.0], [R.position.y, R.end.y, R.end.x, false, 1.0]]:
			# trechos do lado cobertos por outro palete encostado não ganham faixa
			var cortes := [[float(lado[0]), float(lado[1])]]
			for o in pals:
				if o == p:
					continue
				var Q := ret_peca("palete", float(o.x), float(o.z), int(o.r)).grow(F + 0.05)
				var dentro: bool = (Q.position.y <= float(lado[2]) + 0.06 and Q.end.y >= float(lado[2]) - 0.06) if lado[3] else (Q.position.x <= float(lado[2]) + 0.06 and Q.end.x >= float(lado[2]) - 0.06)
				# o outro precisa estar do lado de fora deste lado (encostado), não por cima
				var fora: bool = ((Q.position.y + Q.end.y) / 2.0 - float(lado[2])) * float(lado[4]) > 0.0 if lado[3] else ((Q.position.x + Q.end.x) / 2.0 - float(lado[2])) * float(lado[4]) > 0.0
				if not (dentro and fora):
					continue
				var a0: float = Q.position.x if lado[3] else Q.position.y
				var a1: float = Q.end.x if lado[3] else Q.end.y
				var novos := []
				for c in cortes:
					if a1 <= c[0] or a0 >= c[1]:
						novos.append(c)
						continue
					if a0 > c[0]:
						novos.append([c[0], a0])
					if a1 < c[1]:
						novos.append([a1, c[1]])
				cortes = novos
			for c in cortes:
				var tam: float = float(c[1]) - float(c[0])
				if tam < 0.05:
					continue
				var meio: float = (float(c[0]) + float(c[1])) / 2.0
				var pos: Vector3 = Vector3(meio, y, float(lado[2])) if lado[3] else Vector3(float(lado[2]), y, meio)
				var mi := _caixa(raiz, Vector3(tam + E, 0.01, E) if lado[3] else Vector3(E, 0.01, tam + E), pos, tinta)
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

# encaixe do palete ao lado de outro (mesmo lote): perto de um lado (até PALETE.junta m), vai colado nele, alinhado
func _encaixe_palete(L: Dictionary, x: float, z: float, r: int):
	var junta: float = float(D.get("palete", {}).get("junta", 0.9))
	var R := ret_peca("palete", x, z, r)
	var melhor = null
	var md := junta
	for o in L.pecas:
		if str(o.k) != "palete":
			continue
		var Q := ret_peca("palete", float(o.x), float(o.z), int(o.r))
		var ox := float(o.x)
		var oz := float(o.z)
		for c in [Vector2(ox + (Q.size.x + R.size.x) / 2.0, oz), Vector2(ox - (Q.size.x + R.size.x) / 2.0, oz),
				Vector2(ox, oz + (Q.size.y + R.size.y) / 2.0), Vector2(ox, oz - (Q.size.y + R.size.y) / 2.0)]:
			var d := Vector2(x, z).distance_to(c)
			if d < md:
				md = d
				melhor = Vector2(snappedf(c.x, 0.05), snappedf(c.y, 0.05))
	return melhor

const ENCOSTA := 0.6
const FOLGA_PAREDE := 0.04
func encostar_movel(L: Dictionary, k: String, x: float, z: float, r: int, px: float, pz: float) -> Vector2:
	if k == "palete":
		var enc = _encaixe_palete(L, x, z, r)
		if enc != null:
			return enc
	var R := ret_peca(k, x, z, r)
	var hw := R.size.x / 2.0
	var hd := R.size.y / 2.0
	var nx := x
	var nz := z
	var melhor_x := INF
	var melhor_z := INF
	for o in L.pecas:
		if tipo_peca(o.k) != "borda":
			continue
		var W := ret_peca(o.k, float(o.x), float(o.z), int(o.r))
		if int(o.r) % 2 == 0: # parede ao longo do x: encosta em z
			if R.position.x >= W.end.x - 0.05 or R.end.x <= W.position.x + 0.05:
				continue
			var lado := 1.0 if pz >= float(o.z) else -1.0
			var face: float = W.end.y if lado > 0 else W.position.y
			var dist := absf(pz - face) - hd # quanto a mira (centro) está longe de colar
			if absf(pz - face) <= hd + ENCOSTA and dist < melhor_z:
				melhor_z = dist
				nz = face + lado * (hd + FOLGA_PAREDE)
		else: # parede ao longo do z: encosta em x
			if R.position.y >= W.end.y - 0.05 or R.end.y <= W.position.y + 0.05:
				continue
			var lado := 1.0 if px >= float(o.x) else -1.0
			var face: float = W.end.x if lado > 0 else W.position.x
			var dist := absf(px - face) - hw
			if absf(px - face) <= hw + ENCOSTA and dist < melhor_x:
				melhor_x = dist
				nx = face + lado * (hw + FOLGA_PAREDE)
	return Vector2(snappedf(nx, 0.05), snappedf(nz, 0.05))

static func _cruza(a: Rect2, b: Rect2) -> bool:
	return a.position.x < b.end.x - 0.01 and b.position.x < a.end.x - 0.01 and a.position.y < b.end.y - 0.01 and b.position.y < a.end.y - 0.01

# Área da cidade (André 2026-12-18: "a cidade é meu lote"): o dono constrói em toda a terra da cidade, menos em cima da Casa
# do Governador, da forja, do Baú e da Mesa do Clã e dos prédios. A mesma conta de shared/simulacao.js naAreaBase.
static func _ret_area(A) -> Dictionary:
	if not (A is Dictionary) or not (A.get("ret") is Array):
		return {}
	return {"x0": float(A.ret[0]), "z0": float(A.ret[1]), "x1": float(A.ret[2]), "z1": float(A.ret[3])}

func _na_area_base(R: Rect2, A) -> bool:
	var ra := _ret_area(A)
	if ra.is_empty() or _fora_do_lote(R, ra):
		return false
	var lv = A.get("livre")
	if lv is Array and lv.size() >= 4 and _cruza(R, Rect2(float(lv[0]), float(lv[1]), float(lv[2]) - float(lv[0]), float(lv[3]) - float(lv[1]))):
		return false
	if _fora_do_circulo(R, A):
		return false
	var px := maxf(0.01, minf(0.5, R.size.x / 2.0))
	var pz := maxf(0.01, minf(0.5, R.size.y / 2.0))
	var meio := R.get_center()
	for o in A.get("sol", []):
		var ox := float(o[0])
		var oz := float(o[1])
		if absf(ox - meio.x) > float(o[4]) + float(o[5]) + R.size.x / 2.0 + 1.0 or absf(oz - meio.y) > float(o[4]) + float(o[5]) + R.size.y / 2.0 + 1.0:
			continue # longe: nem amostra
		var c := float(o[2])
		var sn := float(o[3])
		var x := R.position.x
		while x <= R.end.x + 0.001:
			var z := R.position.y
			while z <= R.end.y + 0.001:
				var dx := x - ox
				var dz := z - oz
				if absf(dx * c + dz * sn) < float(o[4]) + 0.05 and absf(-dx * sn + dz * c) < float(o[5]) + 0.05:
					return false
				z += pz
			x += px
	return true

# terra da cidade (shared/base.js areaBase, André 2026-12-18: "a cidade é meu lote"): algum canto de R fora do círculo?
static func _fora_do_circulo(R: Rect2, A) -> bool:
	if not (A is Dictionary) or not A.has("raio") or not (A.get("c") is Array):
		return false
	var c := Vector2(float(A.c[0]), float(A.c[1]))
	var raio := float(A.raio)
	for q in [R.position, R.position + Vector2(R.size.x, 0), R.position + Vector2(0, R.size.y), R.end]:
		if q.distance_to(c) > raio:
			return true
	return false

# o aviso de quando R ficou fora do terreno e da área da base/cidade (shared/simulacao.js motivoForaArea)
static func _motivo_fora_area(R: Rect2, A, faz: String) -> String:
	if A is Dictionary and A.has("raio"):
		return ("Fora da terra da cidade (%d m do centro)" % int(A.raio)) if _fora_do_circulo(R, A) else "Aí fica um prédio da cidade"
	if A != null and not _fora_do_lote(R, _ret_area(A)):
		return "Aí fica o salão, o portão ou o Baú do Clã"
	return "Só dá para plantar dentro do seu terreno" if faz == "plantar" else "Só dá para construir dentro do seu terreno"

# distância do (x, z) ao meu terreno (e à área da base, se o lote é o do líder)
func dist_meu(x: float, z: float) -> float:
	if not lotes.has(meu):
		return INF
	var d := dist_ret(lotes[meu].def, x, z)
	var ra := _ret_area(lotes[meu].get("area"))
	return minf(d, dist_ret(ra, x, z)) if not ra.is_empty() else d

static func _fora_do_lote(R: Rect2, l: Dictionary) -> bool:
	return R.position.x < float(l.x0) - 0.01 or R.end.x > float(l.x1) + 0.01 or R.position.y < float(l.z0) - 0.01 or R.end.y > float(l.z1) + 0.01

func motivo_peca(L: Dictionary, k: String, x: float, z: float, r: int) -> String:
	var R := ret_peca(k, x, z, r)
	var T := tipo_peca(k)
	if _fora_do_lote(R, L.def) and not _na_area_base(R, L.get("area")):
		return _motivo_fora_area(R, L.get("area"), "construir")
	if L.get("area") is Dictionary and L.area.has("raio") and _agua_no_ret(R):
		return "Dentro da água não dá"
	var na_horta := func() -> bool:
		for c in L.horta:
			if _cruza(R, Rect2(L.horta[c].i, L.horta[c].j, 1, 1)):
				return true
		return false
	var movel_cruza := func() -> bool:
		for o in L.pecas:
			if tipo_peca(o.k) == "movel" and _cruza(R, ret_peca(o.k, o.x, o.z, o.r)):
				return true
		return false
	var hp: Vector3 = m.heroi.position
	var em_cima := hp.x > R.position.x - 0.35 and hp.x < R.end.x + 0.35 and hp.z > R.position.y - 0.35 and hp.z < R.end.y + 0.35
	if T == "fundacao":
		if not no_meio_da_grade(x) or not no_meio_da_grade(z):
			return "Fora da grade da casa"
		if fundacao_em(L, x, z) != null:
			return "Já tem fundação aqui"
		if movel_cruza.call():
			return "Lugar ocupado"
		if na_horta.call():
			return "Tem horta aí"
		return ""
	if T == "borda":
		var eixo := r & 1
		if (not (na_linha_da_grade(x) and no_meio_da_grade(z))) if eixo else (not (no_meio_da_grade(x) and na_linha_da_grade(z))):
			return "Fora da grade da casa"
		var apoio := false
		for q in lados_da_borda(x, z, r):
			if fundacao_em(L, q.x, q.y) != null:
				apoio = true
		if not apoio:
			return "%s vai na borda de uma fundação" % D.construcoes[k].nome
		if borda_em(L, x, z, eixo) != null:
			return "Já tem parede aqui"
		if movel_cruza.call():
			return "Lugar ocupado"
		if em_cima:
			return "Saia de cima do lugar"
		return ""
	if T == "telhado":
		if not no_meio_da_grade(x) or not no_meio_da_grade(z):
			return "Fora da grade da casa"
		if fundacao_em(L, x, z) == null:
			return "O telhado vai em cima de uma fundação"
		if telhado_em(L, x, z):
			return "Já tem telhado aqui"
		var tem_apoio := false
		for b in bordas_do_quadrado(x, z):
			if borda_em(L, b[0], b[1], b[2]) != null:
				tem_apoio = true
		var G := grade()
		for dd in [Vector2(G, 0), Vector2(-G, 0), Vector2(0, G), Vector2(0, -G)]:
			if telhado_em(L, x + dd.x, z + dd.y):
				tem_apoio = true
		if not tem_apoio:
			return "Precisa de parede em volta (ou outro telhado do lado)"
		return ""
	for o in L.pecas:
		if not tipo_peca(o.k) in ["fundacao", "telhado"] and _cruza(R, ret_peca(o.k, o.x, o.z, o.r)):
			return "Lugar ocupado"
	if na_horta.call():
		return "Tem horta aí"
	if em_cima:
		return "Saia de cima do lugar"
	return ""

# o que impede desmontar ("" = pode): fundação com telhado ou com parede que só se apoia nela (mesma do servidor)
func motivo_desmontar(L: Dictionary, p: Dictionary) -> String:
	if tipo_peca(p.k) != "fundacao":
		return ""
	if telhado_em(L, p.x, p.z):
		return "Tire o telhado de cima primeiro"
	for b in bordas_do_quadrado(p.x, p.z):
		var o = borda_em(L, b[0], b[1], b[2])
		if o == null:
			continue
		var outra := false
		for q in lados_da_borda(o.x, o.z, o.r):
			if not _mesmo_lugar(p, q.x, q.y) and fundacao_em(L, q.x, q.y) != null:
				outra = true
		if not outra:
			return "Tire as paredes de cima primeiro"
	return ""

# ---------- criar (Quimera: a peça vira item na mochila antes de ir para o chão) ----------
# k: peça (CONSTRUCOES) ou ferramenta da fazenda (enxada, regador). "" = dá para criar
func dados_criar(k: String) -> Dictionary:
	if D.construcoes.has(k):
		return D.construcoes[k]
	return D.get("ferramentas", {}).get(k, {})

func item_criado(k: String) -> String:
	return "obra_" + k if D.construcoes.has(k) else k

func motivo_criar(k: String) -> String:
	var C := dados_criar(k)
	if C.is_empty():
		return "Isso não se cria"
	# varios (galão de combustível): empilha, dá para criar quantos quiser (André 2026-11-15: fez 1 e travou nos outros 3)
	if not D.construcoes.has(k) and not C.get("varios", false) and m.P.contar(k) > 0:
		return "Você já tem %s" % str(D.itens[k].nome).to_lower()
	if C.get("bancada", false) and not estacao_perto(["bancada"]):
		return "Crie perto de uma bancada de trabalho (faça a bancada primeiro)"
	for c in C.custo:
		if m.P.contar_mat(c) < int(C.custo[c]):
			return "Falta %s (%d/%d)" % [str(D.itens[c].nome).to_lower(), m.P.contar_mat(c), int(C.custo[c])]
	if int(C.get("ouro", 0)) > int(m.P.prog.get("ouro", 0)): # navio: 40.000 de ouro (o servidor confere de novo)
		return "Falta ouro (%d/%d)" % [int(m.P.prog.get("ouro", 0)), int(C.ouro)]
	return ""

# o que o botão Criar faz agora ("" = nada): a peça escolhida, ou a ferramenta que falta na fazenda
func _criar_qual(acao := "") -> String:
	if acao == "":
		acao = sel
	if aba == "fazenda" or acao != sel:
		if acao == "arar" and m.P.contar("enxada") < 1:
			return "enxada"
		if acao == "regar" and m.P.contar("regador") < 1:
			return "regador"
		return ""
	return sel if D.construcoes.has(sel) else ""

func criar() -> void:
	var k := _criar_qual()
	if k == "":
		return
	var mot := motivo_criar(k)
	if mot != "":
		m.hud.aviso(mot)
		m.sons.tocar("dash", -12.0)
		return
	if not _fab.is_empty() and not _fab.get("acabou", false):
		m.hud.aviso("Já está criando: espere a barrinha ou toque em Parar")
		return
	pedir_criar("obra", k)

# abre a janelinha de quantas (construção, aba Criar da mochila e mesa de criar).
# tipo "obra": peça da casa ou ferramenta (ferramenta sai uma só, direto na barrinha); "receita": Ferreiro/Alfaiate.
func pedir_criar(tipo: String, k: String) -> void:
	if not m.on():
		m.hud.aviso("Criar só funciona online (a peça fica na sua conta)")
		return
	if not _fab.is_empty() and not _fab.get("acabou", false):
		m.hud.aviso("Já está criando: espere a barrinha ou toque em Parar")
		return
	if tipo == "obra":
		var mot := motivo_criar(k)
		if mot != "":
			m.hud.aviso(mot)
			return
		if not D.construcoes.has(k) and not dados_criar(k).get("varios", false): # galão: abre a janelinha de quantas
			m.rede("fabricar", {"k": k, "n": 1})
			return
	_qtd_tipo = tipo
	_qtd_k = k
	qtd = 1
	_mostrar_qtd()
	painel_qtd.visible = true

# custo em materiais de uma unidade (peça: custo; receita: usa)
func _custo_qtd() -> Dictionary:
	return D.receitas[_qtd_k].usa if _qtd_tipo == "receita" else dados_criar(_qtd_k).custo

func _nome_qtd() -> String:
	if _qtd_tipo == "receita":
		return str(D.itens[str(D.receitas[_qtd_k].faz)].nome)
	return str(dados_criar(_qtd_k).get("nome", D.itens.get(item_criado(_qtd_k), {}).get("nome", _qtd_k))) # ferramenta (galão) não tem nome próprio

# vigor de uma receita (0 nas peças)
func _vigor_qtd() -> float:
	if _qtd_tipo != "receita":
		return 0.0
	var R: Dictionary = D.receitas[_qtd_k]
	return float(m.P.custo_vigor(str(R.prof), float(R.vigor)))

# quantas dá para criar com o que tenho (no máximo a fila do servidor)
func _qtd_max(k: String) -> int:
	var n := _quantas(_custo_qtd()) if k == _qtd_k else _quantas(dados_criar(k).custo)
	var vg := _vigor_qtd() if k == _qtd_k else 0.0
	if vg > 0.0:
		n = mini(n, int(floor(float(m.P.vigor()) / vg + 0.001)))
	return clampi(n, 1, int(D.get("criarObra", {}).get("maxFila", 20)))

# segundos de uma (mesma conta de tempoCriar em shared/dados.js)
func tempo_custo(custo: Dictionary) -> float:
	var R: Dictionary = D.get("criarObra", {"min": 3.0, "max": 5.0, "porMaterial": 0.125})
	var soma := 0
	for c in custo:
		soma += int(custo[c])
	return clampf(float(R.min) + soma * float(R.porMaterial), float(R.min), float(R.max))

func tempo_criar(k: String) -> float:
	return tempo_custo(dados_criar(k).get("custo", {}))

func _mostrar_qtd() -> void:
	var custo := _custo_qtd()
	var mx := _qtd_max(_qtd_k)
	var t := tempo_custo(custo)
	var vg := _vigor_qtd()
	qtd = clampi(qtd, 1, mx)
	txt_qtd_tit.text = Idioma.frase("Criar %s" % _nome_qtd())
	var total := {}
	for c in custo:
		total[c] = int(custo[c]) * qtd
	var cada := custo_txt(custo) + ((" · vigor %s" % Idioma.decimal(str(snappedf(vg, 0.1)))) if vg > 0.0 else "")
	var tudo := custo_txt(total) + ((" · vigor %s" % Idioma.decimal(str(snappedf(vg * qtd, 0.1)))) if vg > 0.0 else "")
	txt_qtd_custo.text = Idioma.frase("Cada uma: %s · %s s\nTotal: %s · %s s (dá para %d)" % [cada, Idioma.decimal(str(snappedf(t, 0.1))),
		tudo, Idioma.decimal(str(snappedf(t * qtd, 0.1))), mx])
	txt_qtd_n.text = str(qtd)
	b_qtd_ok.set_meta("pt", "Criar %d" % qtd) # o texto em português (o Idioma traduz e troca de novo ao mudar o idioma)
	b_qtd_ok.text = Idioma.frase(str(b_qtd_ok.get_meta("pt")))

func _mudar_qtd(d: int) -> void:
	qtd = clampi(qtd + d, 1, _qtd_max(_qtd_k)) if d != 999 else _qtd_max(_qtd_k)
	_mostrar_qtd()

func _confirmar_qtd() -> void:
	painel_qtd.visible = false
	if _qtd_tipo == "receita":
		m.rede("criar", {"r": _qtd_k, "n": qtd})
		return
	var mot := motivo_criar(_qtd_k)
	if mot != "":
		m.hud.aviso(mot)
		return
	m.rede("fabricar", {"k": _qtd_k, "n": qtd})

# o servidor começou uma (barrinha do zero) ou acabou a fila
func fabricando(ev: Dictionary) -> void:
	var k := str(ev.get("k", ""))
	var nome := str(ev.get("nome", "")) # receitas mandam o nome
	if nome == "" and k != "":
		nome = str(dados_criar(k).get("nome", D.itens.get(item_criado(k), {}).get("nome", ""))) # galão: o nome vem do item
	if ev.get("fim", false):
		if k == "pack" and m.transporte: # a barrinha do pack acabou: a ida ao carrinho também (André 2026-11-30)
			m.transporte.parar_ida()
		if _fab.is_empty():
			return
		_fab.acabou = true
		_fab.feito = int(ev.get("feito", 0))
		_fab.fim = Time.get_ticks_msec() / 1000.0 + 1.2
		barra_fab.value = 1.0 if _fab.feito >= int(_fab.n) else barra_fab.value
		txt_fab.text = Idioma.frase(("Pronto: %d %s" % [_fab.feito, nome]) if _fab.feito > 0 else "Parou de criar")
		if str(ev.get("msg", "")) != "": # destruir/evoluir (catalisador): o resultado fica um pouco mais na barrinha
			txt_fab.text = Idioma.frase(str(ev.msg))
			_fab.fim = Time.get_ticks_msec() / 1000.0 + 3.0
		return
	if k == "pack" and ev.get("ida") is Dictionary and m.transporte: # pack nas costas: anda até o carrinho, põe e volta
		m.transporte.comecar_ida(ev.ida)
	_fab = {"k": k, "nome": nome, "v": str(ev.get("v", "Criando")), "n": int(ev.get("n", 1)), "feito": int(ev.get("feito", 0)), "dur": maxf(0.1, float(ev.get("dur", 3.0))), "ini": Time.get_ticks_msec() / 1000.0}
	painel_fab.visible = true

func _passo_fab() -> void:
	if _fab.is_empty():
		return
	var agora := Time.get_ticks_msec() / 1000.0
	if _fab.get("acabou", false):
		if agora >= float(_fab.fim):
			_fab = {}
			painel_fab.visible = false
		return
	barra_fab.value = clampf((agora - float(_fab.ini)) / float(_fab.dur), 0.0, 1.0)
	txt_fab.text = Idioma.t("%s %s · %d de %d") % [Idioma.frase(str(_fab.get("v", "Criando"))), Idioma.frase(str(_fab.nome)), int(_fab.feito) + 1, int(_fab.n)] # inglês: "Crafting Iron Bar · 2 of 3"

# catalisador (André 2026-11-07): cada peça destruída mostra o que deu ("+1 Selo Raro"), na cor da raridade
func destruiu(ev: Dictionary) -> void:
	if m.heroi == null:
		return
	m.sons.tocar("minerar", -10.0, 0.12)
	var ganho: Array = ev.get("ganho", [])
	if ganho.is_empty():
		m.fx.texto(m.heroi.position + Vector3(0, 2.0, 0), "Não sobrou nada", Color("b9ae9a"), 0.0)
		return
	for n in ganho.size():
		var g: Dictionary = ganho[n]
		var it: Dictionary = D.itens.get(str(g.k), {})
		var cor: Color = Color(D.raridades[int(it.cr)].cor) if it.has("cr") else Color("ffe2a0")
		m.fx.texto(m.heroi.position + Vector3(0, 2.0, 0), "+%d %s" % [int(g.n), str(g.nome)], cor, n * 0.25)

func evoluiu(ev: Dictionary) -> void:
	if m.heroi == null:
		return
	var p: Vector3 = m.heroi.position + Vector3(0, 1.2, 0)
	if ev.get("ok", false):
		var r := clampi(int(ev.get("r", 0)), 0, D.raridades.size() - 1)
		var cor := Color(D.raridades[r].cor)
		m.sons.tocar("nivel", -4.0)
		m.fx.surto(p.x, p.y, p.z, 18 if ev.get("sorte", false) else 12, "ffffff", cor.to_html(false), 4.0, 0.07)
		m.fx.texto(m.heroi.position + Vector3(0, 2.0, 0), ("Sorte! " if ev.get("sorte", false) else "") + str(ev.get("nome", "")), cor, 0.0)
		if m.festa: # comemoração (festa.gd): faixa e coluna de luz na cor da raridade nova
			m.festa.evoluiu(str(ev.get("nome", "")), cor, ev.get("sorte", false) == true)
	else:
		m.sons.tocar("acerto_forte", -8.0)
		m.fx.texto(m.heroi.position + Vector3(0, 2.0, 0), "Falhou!", Color("ff7a5a"), 0.0)
		if m.festa:
			m.festa.falhou()

func parar_criar() -> void:
	m.rede("fabricar", {"parar": true})

# o servidor criou: brilho e som de bancada; a barra se atualiza quando a mochila chegar
func fabricou(ev: Dictionary) -> void:
	if m.heroi:
		m.fx.texto(m.heroi.position + Vector3(0, 2.0, 0), "+1 " + str(ev.get("nome", "")), Color("ffe2a0"), 0.0)
	m.sons.tocar("forja", -8.0)

func motivo_horta(L: Dictionary, i: int, j: int) -> String:
	var R := Rect2(i, j, 1, 1)
	# área comum da base do clã também (André 2026-11-23); o servidor confere igual (motivoHorta)
	if _fora_do_lote(R, L.def) and not _na_area_base(R, L.get("area")):
		return _motivo_fora_area(R, L.get("area"), "plantar")
	if L.get("area") is Dictionary and L.area.has("raio") and _agua_no_ret(R):
		return "Dentro da água não dá"
	for o in L.pecas:
		if _cruza(R, ret_peca(o.k, o.x, o.z, o.r)):
			return "Lugar ocupado"
	# folga de 1 m da casa (André 2026-11-22: a terra arada subia pela parede); o servidor confere igual (motivoHorta)
	for o in L.pecas:
		var t := tipo_peca(o.k)
		if t == "borda" or t == "fundacao" or t == "telhado":
			if _cruza(R, ret_peca(o.k, o.x, o.z, o.r).grow(1.0)):
				return "Perto demais da casa: deixe 1 m de folga para arar"
	return ""

# lote em que o ponto está (ou null)
func lote_em(x: float, z: float):
	for id in lotes:
		var l: Dictionary = lotes[id].def
		if x >= float(l.x0) and x <= float(l.x1) and z >= float(l.z0) and z <= float(l.z1):
			return lotes[id]
	return null

func custo_txt(custo: Dictionary) -> String:
	var l: Array = []
	for k in custo:
		l.append("%d %s" % [int(custo[k]), str(D.itens[k].nome).to_lower()])
	return " · ".join(l)

# custo de prédio da cidade: madeira, pedra... (CIDADE.itemDe: lenha, pedra... da mochila e do Baú do Clã)
func custo_cidade_txt(custo: Dictionary) -> String:
	var l: Array = []
	for k in custo:
		l.append("%d %s" % [int(custo[k]), Idioma.frase(str(k))])
	return " · ".join(l)

func tem_custo(custo: Dictionary) -> bool:
	for k in custo:
		if m.P.contar_mat(k) < int(custo[k]):
			return false
	return true

# estação construída perto (bigorna/fornalha: Ferreiro; bancada: Alfaiate), qualquer terreno. Mesma distância do servidor.
func estacao_perto(tipos: Array) -> bool:
	if m.heroi == null:
		return false
	var hp: Vector3 = m.heroi.position
	if not publica_perto(tipos).is_empty(): # bigorna, forninho e bancada públicos da vila (2026-11-11)
		return true
	# FPS 08/12: só as peças dos tipos pedidos (_pecas_do_tipo), não todas as do mundo; a resposta (sim/não) é a mesma
	# FPS parte 35: e só as que podem estar perto (_pecas_do_tipo_perto)
	var vistos := {}
	for k in tipos:
		if vistos.has(str(k)):
			continue
		vistos[str(k)] = true
		for e in _pecas_do_tipo_perto(str(k), hp):
			var p: Dictionary = e[1]
			if p.k == "fogao" and e[0] != meu: # fogão (2026-11-07): só o do meu terreno, como no servidor
				continue
			if Vector2(p.x - hp.x, p.z - hp.z).length() < float(D.lote.estacaoDist) + 0.3 and sem_parede(Vector2(hp.x, hp.z), Vector2(p.x, p.z)):
				return true
	return false

func _fornalha_de_outro_perto() -> bool:
	if m.heroi == null:
		return false
	var hp: Vector3 = m.heroi.position
	for e in _pecas_do_tipo_perto("fornalha", hp): # FPS 08/12: só as fornalhas, não todas as peças do mundo (parte 35: e as perto)
		if e[0] == meu:
			continue
		var p: Dictionary = e[1]
		if Vector2(p.x - hp.x, p.z - hp.z).length() < float(D.lote.estacaoDist) + 0.3 and sem_parede(Vector2(hp.x, hp.z), Vector2(p.x, p.z)):
			return true
	return false

# a receita dá para criar aqui? (oficina do NPC ou a estação certa: shared/dados.js RECEITA_ESTACAO)
func estacao_da_receita(R: Dictionary) -> String:
	var faz := str(R.faz)
	if faz.begins_with("barra_") or faz == "carvao":
		return "fornalha"
	return "bigorna" if str(R.prof) == "fer" else "fogao" if str(R.prof) == "coz" else "bancada"

# ---------- terreno marcado: a mesma conta do servidor (shared/simulacao.js motivoTerreno) ----------
static func dist_ret(R: Dictionary, x: float, z: float) -> float:
	return Vector2(maxf(maxf(float(R.x0) - x, 0.0), x - float(R.x1)), maxf(maxf(float(R.z0) - z, 0.0), z - float(R.z1))).length()

static func max_pecas(L: Dictionary, regra: Dictionary) -> int:
	var a: float = (float(L.def.x1) - float(L.def.x0)) * (float(L.def.z1) - float(L.def.z0))
	return maxi(int(regra.pecasMin), mini(int(regra.maxPecas), roundi(a * float(regra.pecasPorBloco))))

func preco_terreno(R: Dictionary) -> int:
	return int((float(R.x1) - float(R.x0)) * (float(R.z1) - float(R.z0))) * int(D.lote.precoBloco)

# FASE 3: a vila de terrenos de um ponto ({} fora de todas); a mesma conta do servidor (shared/dados.js vilaEm)
# FPS (09/12, parte 23; perfil no PC: ~20 µs por quadro, a conta do ângulo em cada vila): o raio de uma vila em qualquer
# direção nunca passa do teto dela (Andar: o maior de rx e rz vezes as ondas, com folga); mais longe que o teto, nem faz a
# conta do ângulo. A mesma resposta de antes
var _tetos_vilas := PackedFloat64Array()
var _vilas_ref = null
func vila_em(x: float, z: float) -> Dictionary:
	if not is_same(vilas, _vilas_ref) or _tetos_vilas.size() != vilas.size():
		_vilas_ref = vilas
		_tetos_vilas.resize(vilas.size())
		for i in vilas.size():
			_tetos_vilas[i] = _teto_area(vilas[i].area)
	for i in vilas.size():
		var V: Dictionary = vilas[i]
		var A: Dictionary = V.area
		var d := Vector2(x - float(A.x), z - float(A.z)).length()
		if d > _tetos_vilas[i]:
			continue
		if d <= Andar.raio_na_direcao(A, atan2(z - float(A.z), x - float(A.x))):
			return V
	return {}

static func _teto_area(A: Dictionary) -> float:
	var t: float = float(A.get("r", 0.0)) if not A.has("rx") else maxf(float(A.rx), float(A.rz))
	if A.has("rx"):
		for l in A.get("lobos", []):
			t *= 1.0 + absf(float(l[1]))
	return t * 1.001 + 0.05

func dentro_das_terras(x: float, z: float, folga := 0.0, V := {}) -> bool:
	var A: Dictionary = (V if not V.is_empty() else terras).get("area", {})
	if A.is_empty():
		return false
	return Vector2(x - float(A.x), z - float(A.z)).length() <= Andar.raio_na_direcao(A, atan2(z - float(A.z), x - float(A.x))) - folga

func motivo_terreno(R: Dictionary, menos := "") -> String:
	var lo: Dictionary = D.lote
	var w: int = int(R.x1) - int(R.x0)
	var d: int = int(R.z1) - int(R.z0)
	if w < int(lo.ladoMin) or d < int(lo.ladoMin):
		return "O terreno precisa de pelo menos %d x %d m" % [int(lo.ladoMin), int(lo.ladoMin)]
	if w > int(lo.ladoMax) or d > int(lo.ladoMax):
		return "Cada lado vai até %d m" % int(lo.ladoMax)
	if w * d > int(lo.areaMax):
		return "No máximo %d blocos (este tem %d)" % [int(lo.areaMax), w * d]
	var V := vila_em((float(R.x0) + float(R.x1)) / 2.0, (float(R.z0) + float(R.z1)) / 2.0)
	if V.is_empty():
		V = vilas[0] if not vilas.is_empty() else terras
	for t in 2 * (w + d) + 1:
		var x: float
		var z: float
		if t <= w:
			x = R.x0 + t; z = R.z0
		elif t <= w + d:
			x = R.x1; z = R.z0 + (t - w)
		elif t <= 2 * w + d:
			x = R.x1 - (t - w - d); z = R.z1
		else:
			x = R.x0; z = R.z1 - (t - 2 * w - d)
		if not dentro_das_terras(x, z, float(lo.folgaBorda), V):
			return "Passa da borda das terras"
	for e in V.get("estradas", []):
		var meia: float = float(e.largura) / 2.0 + float(lo.folgaRua)
		var pts: Array = e.pontos
		for i in range(1, pts.size()):
			var a := Vector2(float(pts[i - 1][0]), float(pts[i - 1][1]))
			var b := Vector2(float(pts[i][0]), float(pts[i][1]))
			var n := int(ceil(a.distance_to(b) / 0.5))
			for q in n + 1:
				var p := a.lerp(b, float(q) / n)
				if dist_ret(R, p.x, p.y) < meia:
					return "Não pode pegar a estrada"
	for id in lotes:
		var o: Dictionary = lotes[id].def
		if id != menos and lotes[id].dono != null and R.x0 < o.x1 and o.x0 < R.x1 and R.z0 < o.z1 and o.z0 < R.z1:
			return "Encosta no terreno de outra pessoa"
	# sem frestinha (o mesmo do servidor): lado a lado com o vizinho, ou encosta ou deixa pelo menos lote.fresta m
	for id in lotes:
		if id == menos or lotes[id].dono == null:
			continue
		var o: Dictionary = lotes[id].def
		var vao := 0.0
		if maxf(R.x0, o.x0) < minf(R.x1, o.x1):
			vao = maxf(o.z0 - R.z1, R.z0 - o.z1)
		elif maxf(R.z0, o.z0) < minf(R.z1, o.z1):
			vao = maxf(o.x0 - R.x1, R.x0 - o.x1)
		if vao > 0.01 and vao < float(lo.fresta) - 0.01:
			return "Encoste no vizinho ou deixe %d m de caminho (está com %d m)" % [int(lo.fresta), int(round(vao))]
	return ""

# ímã: a borda marcada gruda na beira da estrada e na borda dos vizinhos quando passa a até lote.ima m
func _ima(R: Dictionary) -> Dictionary:
	var xs: Array = []
	var zs: Array = []
	for id in lotes:
		if lotes[id].dono == null:
			continue
		var o: Dictionary = lotes[id].def
		xs.append_array([float(o.x0), float(o.x1)])
		zs.append_array([float(o.z0), float(o.z1)])
	for e in terras.get("estradas", []):
		var meia: float = float(e.largura) / 2.0 + float(D.lote.folgaRua)
		var pts: Array = e.pontos
		for i in range(1, pts.size()):
			if is_equal_approx(float(pts[i][0]), float(pts[i - 1][0])): # trecho norte-sul
				xs.append_array([ceilf(float(pts[i][0]) + meia), floorf(float(pts[i][0]) - meia)])
			elif is_equal_approx(float(pts[i][1]), float(pts[i - 1][1])): # trecho leste-oeste
				zs.append_array([ceilf(float(pts[i][1]) + meia), floorf(float(pts[i][1]) - meia)])
	var r := R.duplicate()
	var ima := float(D.lote.ima)
	var lmin := float(D.lote.ladoMin)
	for par in [["x0", "x1", xs], ["z0", "z1", zs]]:
		for k in [par[0], par[1]]:
			var melhor := ima + 0.01
			var alvo_ := float(r[k])
			for c in par[2]:
				var dd := absf(float(c) - float(r[k]))
				if dd > 0.01 and dd < melhor:
					melhor = dd
					alvo_ = float(c)
			var outro: float = float(r[par[1]]) if k == par[0] else float(r[par[0]])
			if absf(outro - alvo_) >= lmin:
				r[k] = alvo_
	return r

# ---------- água do regador (André 2026-11-07): 20 regas; enche no poço da praça ou na beira do lago ----------
func agua_regador() -> int:
	return int(m.P.prog.get("agua", D.horta.get("agua", 20)))

# a mesma conta do servidor (shared/simulacao.js pertoDeAgua)
func perto_de_agua(hp: Vector3) -> bool:
	var pc: Dictionary = D.horta.get("poco", {})
	if not pc.is_empty() and Vector2(hp.x - float(pc.x), hp.z - float(pc.z)).length() <= float(pc.r):
		return true
	var b := float(D.horta.get("beira", 2.5))
	for o in [Vector2.ZERO, Vector2(b, 0), Vector2(-b, 0), Vector2(0, b), Vector2(0, -b), Vector2(b, b) * 0.7, Vector2(-b, b) * 0.7, Vector2(b, -b) * 0.7, Vector2(-b, -b) * 0.7]:
		if not m.terreno.no_lago(hp.x + o.x, hp.z + o.y).is_empty():
			return true
	return false

func encher_regador() -> void:
	if not m.on():
		m.hud.aviso("Encher o regador só funciona online")
		return
	m.rede("regador", {})

# o servidor encheu (botão ou mergulho): respingo nas mãos, "+20" azul subindo e o aviso
func encheu(ev: Dictionary) -> void:
	var p: Vector3 = m.heroi.position + Vector3(0, 0.9, 0) + m.heroi.global_transform.basis.z * 0.45
	if m.agua_fx:
		m.agua_fx._espirrar(p, 18)
		get_tree().create_timer(0.3).timeout.connect(func(): m.agua_fx._espirrar(p, 12))
	m.fx.numero(m.heroi.position + Vector3(0, 1.6, 0), float(ev.get("agua", 20)), Color("7cc8ff"))
	m.sons.tocar("pano_1", -6.0, 0.15)
	m.hud.aviso(str(ev.get("texto", "Regador cheio")))

# ---------- a cada quadro ----------
func _process(dt: float) -> void:
	var t0_parte := Time.get_ticks_usec()
	_process_parte(dt)
	var L_parte = Engine.get_meta("lentidao", null) # quadro lento e a soma por quadro (lentidao.gd; a soma: FPS parte 21)
	if L_parte:
		var us_parte := Time.get_ticks_usec() - t0_parte
		L_parte.soma("n:construcao", us_parte)
		if us_parte >= 1000:
			L_parte.ev("construcao", t0_parte)

func _process_parte(dt: float) -> void:
	if m.heroi == null or m.hud == null:
		return
	_pede_aos_poucos(dt)
	if not _celulas_falta.is_empty():
		_celulas_aos_poucos()
	passo_lotes(_pos_olhar(), dt)
	_fogo_t -= dt
	if _fogo_t <= 0.0:
		_fogo_t = 0.5
		_fogo_fornalhas()
	if not _fila_canteiros.is_empty():
		_desenhar_fila_canteiros()
	var hp: Vector3 = m.heroi.position
	var vivo: bool = m.h.morto <= 0.0
	var livre := ativo or comprando
	m.hud.modo_construcao = livre
	m.hud.arrastar_terreno = comprando or _area_ok() or _pinta_ok()
	# FASE 3: as terras de agora são a vila onde o herói está (fora da compra; comprando, ficam as mesmas)
	if not livre and not vilas.is_empty():
		var vh := vila_em(hp.x, hp.z)
		if not vh.is_empty():
			terras = vh
	# nas terras e sem terreno: botão Comprar terreno
	m.hud.mostrar_botao("lote", meu == "" and dentro_das_terras(hp.x, hp.z, -2.0) and vivo and not livre)
	var no_meu := meu != "" and lotes.has(meu) and (dist_meu(hp.x, hp.z) <= float(D.lote.alcance) or na_minha_cidade(hp.x, hp.z))
	m.hud.mostrar_botao("construir", false) # André 2026-11-06: o martelo foi para o menu do topo (menu_topo.gd), aceso aqui
	_pode_aqui = (no_meu or (m.plantio != null and m.plantio.area_perto(Vector2(hp.x, hp.z)))) and vivo and not comprando
	# estação do terreno perto: um botão só (o André tirou o botão da forja da HUD; a forja do Tomás fica no Falar)
	# 2026-11-07 (André): no meu terreno os botões da mesa, do baú e da fornalha aparecem já ao chegar perto da casa;
	# tocar faz o herói ir andando até o lado da estação (entra pela porta) e só aí ela abre (tocar_estacao)
	# FPS (2026-11-07): os botões das estações passam por todas as peças de todos os terrenos (e pela conta de parede no
	# meio); 7 vezes por segundo basta (o botão aparece no máximo 0,15 s depois). Muda o modo, morre ou abre/fecha a
	# construção: confere na hora.
	_t_botoes -= dt
	var chave_b := [vivo, livre, no_meu]
	if _t_botoes <= 0.0 or chave_b != _chave_botoes:
		_t_botoes = 0.15
		_chave_botoes = chave_b
		_botoes_estacao(no_meu, vivo, livre, hp)
	_passo_ir_estacao()
	_passo_forno(dt)
	_passo_fab()
	_mexer_portas(hp, dt)
	_telhados_visiveis(hp, dt)
	_galpoes_visiveis(hp, dt)
	_moveis_dentro(hp)
	if livre:
		if not vivo or m.menu.aberto():
			sair()
			sair_compra()
		else:
			_mover_mira(dt)
			if ativo:
				if _girando != 0.0 and aba == "fazenda":
					m.hud.giro_cam.x += _girando * VEL_GIRO * dt # o mesmo giro do dedo na câmera (hud.giro_cam -> camera_heroi.gd)
				elif _girando != 0.0 and aba in ["cidade", "ruas"] and not m.cam.iso(): # André 2026-12-24: girar a câmera na construção da cidade (na vista de cima o dedo arrasta, não gira)
					m.cam.yaw -= _girando * VEL_GIRO * dt * m.cam.SENS_GIRO
				if _area_a == null: # arrastando a área: o retângulo da prévia não pode ser apagado pela mira
					_atualizar_mira()
			else:
				_atualizar_compra()
	# horta cresce sozinha: confere a fase de vez em quando
	_t_horta -= dt
	if _t_horta <= 0.0:
		_t_horta = 2.0
		# FPS (Poco do André, 08/12): esta passada olha os canteiros de todos os terrenos do mundo (as hortas dos bots das 14
		# bases: ~3 ms no PC a cada 2 s). A hora sai uma vez por passada; o canteiro a mais de 60 m no chão (só x e z, com
		# folga) também está a mais de 60 m com a altura, então não entra na fila nem tem placa perto, sem a conta inteira;
		# e _info_planta só é chamada para mostrar ou esconder uma placa que existe (sem placa e longe, ela não faz nada)
		for id in lotes:
			for h: Dictionary in lotes[id].horta.values():
				var dx: float = float(h.i) + 0.5 - hp.x
				var dz: float = float(h.j) + 0.5 - hp.z
				if dx * dx + dz * dz > 3604.0:
					if h.get("tem_info", false):
						_info_planta(h, false)
				else:
					var d2: float = h.no.position.distance_squared_to(hp)
					if d2 < 3600.0:
						_enfileirar_canteiro(h)
					_info_planta(h, _placa_perto(d2))

func _carregar_recolhidas() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(ARQ_CFG) == OK:
		estacoes_recolhidas = bool(cfg.get_value("hud", "estacoes_recolhidas", true))

# botão "estacoes": recolhe ou expande todos os botões das estações e guarda a escolha
func alternar_estacoes() -> void:
	estacoes_recolhidas = not estacoes_recolhidas
	var cfg := ConfigFile.new()
	cfg.load(ARQ_CFG) # sem arquivo ainda: começa vazio (as outras seções continuam como estão)
	cfg.set_value("hud", "estacoes_recolhidas", estacoes_recolhidas)
	cfg.save(ARQ_CFG)
	_t_botoes = 0.0 # confere os botões já no próximo quadro
	m.hud.aviso("Estações recolhidas" if estacoes_recolhidas else "Estações à mostra")

# um botão de estação: só aparece se não estiver recolhido; anota que existe para o botão de recolher aparecer
var _alguma_estacao := false
# a obra da minha cidade que espera material a até OBRA_PERTO m do herói: {acao, i} ({} = nenhuma). A da Casa do
# Governador também (cidadeGov, até obraGov.perto do centro)
const OBRA_PERTO := 4.0
var _obra_alvo := {}
func _obra_perto(hp: Vector3) -> Dictionary:
	var B: Dictionary = m.base_cla.minha() if m.base_cla != null else {}
	var Ci = B.get("cid")
	if not (Ci is Dictionary):
		return {}
	var gov = Ci.get("gov")
	if gov is Dictionary:
		var perto := float(D.cidade.get("obraGov", {}).get("perto", 15.0))
		if float(gov.get("fim", 0)) == 0.0 and Vector2(hp.x - float(B.x), hp.z - float(B.z)).length() <= perto:
			return {"acao": "cidadeGov"}
		return {}
	var prs: Array = Ci.get("pr", [])
	for i in prs.size():
		var o = prs[i]
		if o is Array and o.size() > 5 and o[5] is Dictionary and _ret_cidade(str(o[0]), float(o[1]), float(o[2]), int(o[3])).grow(OBRA_PERTO).has_point(Vector2(hp.x, hp.z)):
			return {"acao": "cidadeEntregar", "i": i}
	return {}

# ---------- o farm de um prédio da cidade (André 2026-12-20: "farm AFK... A pedreira pode farmar, eu escolho qual material")
# perto de um prédio pronto da minha cidade que farma (CIDADE.predios[t].farm) aparece o botão com o ícone do item e quanto
# tem guardado nele (o farm junta no prédio até CIDADE.farm.teto e espera: "até 50, aí você tem que ir lá e colher").
# Tocar colhe para a mochila (acao cidadeColher); sem nada guardado abre a janelinha: quanto por hora e, na pedreira e na
# fazenda (escolhe), o item (acao cidadeFarm, shared/cidade.js escolherFarm). Só o primeiro prédio pronto de cada tipo farma
# (desenho fm: [i, item, por hora, guardado])
const FARM_PERTO := 3.0
var _farm_alvo := -1
var _farm_i := -1
var _farm_jan: CanvasLayer
func _farm_perto(hp: Vector3) -> int:
	var B: Dictionary = m.base_cla.minha() if m.base_cla != null else {}
	var Ci = B.get("cid")
	if not (Ci is Dictionary) or Ci.get("gov") is Dictionary:
		return -1
	var prs: Array = Ci.get("pr", [])
	for i in prs.size():
		var o: Array = prs[i]
		if int(o[4]) > 0 or (D.cidade.predios.get(str(o[0]), {}).get("farm", {}) as Dictionary).is_empty():
			continue
		if _ret_cidade(str(o[0]), float(o[1]), float(o[2]), int(o[3])).grow(FARM_PERTO).has_point(Vector2(hp.x, hp.z)):
			return i
	return -1

# o farm do prédio i da minha cidade: {k: item, n: por hora, ac: guardado, farma: é o primeiro do tipo}
func _farm_de(i: int) -> Dictionary:
	var B: Dictionary = m.base_cla.minha() if m.base_cla != null else {}
	var Ci = B.get("cid")
	if not (Ci is Dictionary) or i < 0 or i >= (Ci.get("pr", []) as Array).size():
		return {}
	var farm: Dictionary = D.cidade.predios.get(str(Ci.pr[i][0]), {}).get("farm", {})
	if farm.is_empty():
		return {}
	var r := {"k": str(farm.keys()[0]), "n": 0, "ac": 0, "farma": false}
	for e in Ci.get("esc", []):
		if e is Array and int(e[0]) == i:
			r.k = str(e[1])
	r.n = int(farm.get(r.k, 0))
	for f in Ci.get("fm", []):
		if f is Array and int(f[0]) == i:
			r.farma = true
			r.ac = int(f[3]) if f.size() > 3 else 0
	return r

func tocar_farm() -> void:
	if _farm_alvo < 0:
		return
	if int(_farm_de(_farm_alvo).get("ac", 0)) > 0:
		m.rede("cla", {"acao": "cidadeColher", "i": _farm_alvo}) # shared/cidade.js colherFarm: para a mochila
		m.sons.tocar("pano", -8.0)
	else:
		abrir_farm(_farm_alvo)

func fechar_farm() -> void:
	if _farm_jan and is_instance_valid(_farm_jan):
		_farm_jan.queue_free()
	_farm_jan = null
	_farm_i = -1
	if not m.menu.aberto():
		m.hud.bloqueado = false

func abrir_farm(i: int) -> void:
	var B: Dictionary = m.base_cla.minha() if m.base_cla != null else {}
	var Ci = B.get("cid")
	if not (Ci is Dictionary) or i >= (Ci.get("pr", []) as Array).size():
		return
	var t := str(Ci.pr[i][0])
	var T: Dictionary = D.cidade.predios.get(t, {})
	var farm: Dictionary = T.get("farm", {})
	var F := _farm_de(i)
	var teto := int(D.cidade.get("farm", {}).get("teto", 50))
	var vb := _janela_farm(i, str(T.get("nome", t)))
	if F.get("farma", false):
		vb.add_child(m.transporte._rotulo(Idioma.t("+%d %s por hora, junta aqui até %d") % [int(F.n), m.P.nome_item({"k": F.k}), teto], 18, Color("#7fd66b")))
		vb.add_child(m.transporte._rotulo(Idioma.t("Guardado: %d de %d") % [int(F.ac), teto], 16, Color("#ffd36b") if int(F.ac) >= teto else Color("#ffe7a8")))
	else:
		vb.add_child(m.transporte._rotulo(Idioma.t("Parado: só o primeiro prédio de cada tipo farma (%s)") % Idioma.frase(str(T.get("nome", t))), 14, Color("#ffd36b")))
	if int(F.get("ac", 0)) > 0:
		var bc := Button.new()
		bc.text = Idioma.t("Colher %d") % int(F.ac)
		bc.custom_minimum_size = Vector2(0, 52)
		bc.add_theme_font_size_override("font_size", 18)
		bc.pressed.connect(func():
			m.rede("cla", {"acao": "cidadeColher", "i": i})
			m.sons.tocar("pano", -8.0)
			fechar_farm())
		vb.add_child(bc)
	if T.has("escolhe"):
		var linha := HBoxContainer.new()
		linha.add_theme_constant_override("separation", 8)
		linha.alignment = BoxContainer.ALIGNMENT_CENTER
		vb.add_child(linha)
		for k in farm:
			var kk := str(k)
			var b: Button = m.transporte._slot(Vector2(64, 64), m.menu.icone_tex(m.P.icone_item({"k": kk})), "%s +%d" % [m.P.nome_item({"k": kk}), int(farm[k])], Color("#7fd66b") if kk == str(F.k) else Color(0.32, 0.28, 0.22), func(): _escolher_farm(i, kk))
			linha.add_child(b)
		vb.add_child(m.transporte._rotulo(Idioma.frase("Toque no item que este prédio vai farmar (colha o guardado antes de trocar)."), 12, Color("#a89a80")))
	vb.add_child(m.transporte._rotulo(Idioma.frase("Farma 24 horas por dia. Cheio: para e espera você colher, nada se perde."), 12, Color("#a89a80")))

# a moldura da janelinha: fundo que fecha ao tocar, título e ✕; devolve a coluna de dentro
func _janela_farm(i: int, titulo: String) -> VBoxContainer:
	if _farm_jan and is_instance_valid(_farm_jan):
		_farm_jan.queue_free()
	_farm_i = i
	_farm_jan = CanvasLayer.new()
	_farm_jan.layer = 16
	add_child(_farm_jan)
	m.hud.bloqueado = true
	var fundo := ColorRect.new()
	fundo.color = Color(0, 0, 0, 0.35)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	fundo.gui_input.connect(func(ev: InputEvent):
		if ev is InputEventMouseButton and ev.pressed:
			fechar_farm())
	_farm_jan.add_child(fundo)
	var pc := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.09, 0.07, 0.05, 0.97)
	sb.border_color = Color("#c9a66b")
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(14)
	sb.set_content_margin_all(18)
	pc.add_theme_stylebox_override("panel", sb)
	pc.set_anchors_preset(Control.PRESET_CENTER)
	pc.grow_horizontal = Control.GROW_DIRECTION_BOTH
	pc.grow_vertical = Control.GROW_DIRECTION_BOTH
	_farm_jan.add_child(pc)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	pc.add_child(vb)
	var topo := HBoxContainer.new()
	vb.add_child(topo)
	var tit: Label = m.transporte._rotulo(titulo, 20, Color("#ffe7a8"))
	tit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(tit)
	var x := Button.new()
	x.text = "✕"
	x.focus_mode = Control.FOCUS_NONE
	x.custom_minimum_size = Vector2(44, 44)
	x.add_theme_font_size_override("font_size", 20)
	x.pressed.connect(fechar_farm)
	topo.add_child(x)
	return vb

func _escolher_farm(i: int, k: String) -> void:
	m.rede("cla", {"acao": "cidadeFarm", "i": i, "k": k}) # shared/cidade.js escolherFarm
	m.sons.tocar("pano", -8.0)
	fechar_farm() # a janela abre de novo com o item novo quando o desenho da cidade chegar

func tocar_entregar() -> void:
	if _obra_alvo.is_empty():
		return
	m.rede("cla", _obra_alvo.duplicate())
	m.sons.tocar("moedas", -6.0)

func _mostrar_estacao(acao: String, v: bool) -> void:
	_alguma_estacao = _alguma_estacao or v
	m.hud.mostrar_botao(acao, v and not estacoes_recolhidas)

func _botoes_estacao(no_meu: bool, vivo: bool, livre: bool, hp: Vector3) -> void:
	_alguma_estacao = false
	var prof := prof_da_estacao()
	var mesa_minha := _mais_perta(_pecas_minhas(["bancada", "bigorna"])) # o fogão tem o botão da fornalha (2026-11-07)
	var com_mesa := prof != "" or (no_meu and not mesa_minha.is_empty())
	_mostrar_estacao("bancada", com_mesa and vivo and not livre)
	# estação pública (bigorna da ferraria, bancada da Rosa): o botão aparece mesmo com as estações recolhidas
	var pub_mesa := publica_perto(["bancada", "bigorna"])
	if not pub_mesa.is_empty() and vivo and not livre:
		m.hud.mostrar_botao("bancada", true)
	if prof != "":
		m.hud.icone_botao("bancada", "pf_" + prof)
	elif not mesa_minha.is_empty():
		m.hud.icone_botao("bancada", "pf_alf" if mesa_minha.k == "bancada" else "pf_coz" if mesa_minha.k == "fogao" else "pf_fer")
	_obra_alvo = _obra_perto(hp) if vivo and not livre and not ativo else {}
	m.hud.mostrar_botao("entregar", not _obra_alvo.is_empty())
	_farm_alvo = _farm_perto(hp) if vivo and not livre and not ativo and _obra_alvo.is_empty() else -1
	m.hud.mostrar_botao("farm", _farm_alvo >= 0)
	if _farm_alvo >= 0: # o ícone do item que o prédio farma e quanto tem guardado nele (André 2026-12-20)
		var Fb := _farm_de(_farm_alvo)
		m.hud.icone_botao("farm", m.P.icone_item({"k": str(Fb.get("k", "pedra"))}))
		m.hud.contagem("farm", int(Fb.get("ac", 0)))
	if _farm_jan and is_instance_valid(_farm_jan) and _farm_alvo != _farm_i:
		fechar_farm() # andou para longe do prédio: a janela fecha
	_mostrar_estacao("bau", ((no_meu and not _pecas_minhas(["bau", "bau_cla"]).is_empty()) or _meu_bau_perto() or (m.base_cla != null and m.base_cla.bau_perto())) and vivo and not livre)
	# fornalha e fogão (2026-11-07) dividem o botão: o ícone é o da minha mais perto
	var fornos_meus := _pecas_minhas(["fornalha", "fogao"])
	_mostrar_estacao("forno", ((no_meu and not fornos_meus.is_empty()) or minha_fornalha_perto() != "") and vivo and not livre)
	var pub_forno := publica_perto(["fornalha"]) # o forninho da ferraria (2026-11-11): cada um com a sua carga
	if not pub_forno.is_empty() and vivo and not livre:
		m.hud.mostrar_botao("forno", true)
		m.hud.icone_botao("forno", "cs_fornalha")
	elif not fornos_meus.is_empty():
		m.hud.icone_botao("forno", "cs_fogao" if _mais_perta(fornos_meus).k == "fogao" else "cs_fornalha")
	# dormir (dia e noite do Quimera, André 2026-11-07): só à noite, no meu terreno ou com a minha cama perto
	# André 2026-11-07 ("cliquei na cama e não aconteceu nada"): perto da cama o botão aparece também de dia (aí o
	# servidor responde que só dá à noite e diz a hora); à noite, em qualquer lugar do meu terreno
	var noite: bool = m.get("dia") != null and m.dia.eh_noite()
	_mostrar_estacao("cama", ((noite and no_meu and not _pecas_minhas(["cama"]).is_empty()) or not _cama_perto().is_empty()) and vivo and not livre)
	m.hud.mostrar_botao("estacoes", _alguma_estacao)
	m.hud.ligar_botao("estacoes", not estacoes_recolhidas)
	m.hud.mostrar_botao("encher", m.P.contar("regador") > 0 and agua_regador() < int(D.horta.get("agua", 20)) and perto_de_agua(hp) and vivo and not livre)
	# o Baú do Clã do salão da base também segura a janela aberta (André 2026-11-23: "não estou conseguindo abrir meu baú":
	# ela abria e fechava no mesmo quadro)
	if painel_bau.visible and (not (_meu_bau_perto() or (bau_cla and m.base_cla != null and m.base_cla.bau_perto())) or not vivo or livre):
		fechar_bau()
	# 2026-11-28: entre 3 fornalhas lado a lado a "mais perta" trocava a cada passo e a janela abria e fechava. Agora a
	# janela só fecha quando a fornalha aberta sai do alcance (a que abriu fica; não importa qual é a mais perta)
	if painel_forno.visible and (not _fornalha_ainda_perto(forno_id) or not vivo or livre):
		fechar_forno()

# câmera flutuante (Quimera iD): o joystick move a mira a 7 m/s na direção da câmera; a mira não sai do terreno
# (construindo) nem das terras (comprando).
# Câmera solta da mira (André 2026-11-18: "quando eu clico num lugar a câmera volta para aquele lugar e eu perco a
# visão"): a câmera olha para o próprio ponto (foco). Tocar no chão só mexe a mira (marca/escolhe); o joystick anda
# com as duas juntas. Vale no modo construção todo (Casa, Móveis, Fazenda, árvores na área de plantio, Terreno) e na
# compra do terreno. As setas da câmera saíram a pedido do André (versão 2613: "as setas estão estranhas, pode tirar").
var foco := Vector3.ZERO
var _foco_ok := false # false: na próxima conta a câmera começa onde a mira está (abrir, mudar de modo)
func _mover_mira(dt: float) -> void:
	if not _foco_ok:
		foco = mira
		_foco_ok = true
	if modo2d: # 2D: o dedo arrasta a cidade (camera_heroi.gd pan_2d), a mira fica onde foi tocada
		var pan: Vector2 = m.cam.tomar_pan()
		var mpp: float = m.cam.cima / maxf(1.0, get_viewport().get_visible_rect().size.y)
		foco.x -= pan.x * mpp * PAN_2D
		foco.z -= pan.y * mpp * PAN_2D
	var j: Vector2 = m.hud.mover
	if j.length() > 0.12:
		var dj: Vector3 = Vector3(j.x, 0, j.y).rotated(Vector3.UP, m.cam.yaw) * VEL_MIRA * (m.cam.cima / 12.0 if modo2d else 1.0) * minf(dt, 0.1) * minf(1.0, j.length() * 1.2)
		mira += dj
		foco += dj
	mira = _prender(mira, 0.0)
	foco = _prender(foco, 2.0) # a câmera vai um pouco além da borda, para ver o canto inteiro
	mira.y = _altura_mira(mira)
	foco.y = _altura_mira(foco)
	m.cam.entrar_livre(foco)
	if _mira_no == null:
		_mira_no = MeshInstance3D.new()
		var t := TorusMesh.new()
		t.inner_radius = 0.34
		t.outer_radius = 0.42
		t.rings = 24
		t.ring_segments = 6
		_mira_no.mesh = t
		var mt := StandardMaterial3D.new()
		mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mt.albedo_color = Color(1.0, 0.9, 0.55, 0.9)
		mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mt.no_depth_test = true
		_mira_no.material_override = mt
		_mira_no.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_mira_no.scale = Vector3(1, 0.15, 1)
		add_child(_mira_no)
	_mira_no.visible = true
	_mira_no.position = mira + Vector3(0, 0.07, 0)
	var pulso := 1.0 + 0.12 * sin(Time.get_ticks_msec() / 1000.0 * 6.0)
	_mira_no.scale = Vector3(pulso, 0.15, pulso)

func camera_livre() -> bool:
	return ativo or comprando

# o ponto não sai de onde dá para mexer (folga: metros a mais além da borda, para a câmera)
func _prender(p: Vector3, folga: float) -> Vector3:
	if ativo and na_area:
		var hpm: Vector3 = m.heroi.position
		var dv := Vector2(p.x - hpm.x, p.z - hpm.z).limit_length(m.plantio.RAIO_MODO + folga)
		p.x = hpm.x + dv.x
		p.z = hpm.z + dv.y
	elif ativo and aba in ["cidade", "ruas"] and _cidade_minha().has("raio"): # aba Cidade: a mira anda pela terra toda da cidade
		var B: Dictionary = m.base_cla.minha()
		var dc := Vector2(p.x - float(B.x), p.z - float(B.z)).limit_length(_raio_alcance() + 2.0 + folga)
		p.x = float(B.x) + dc.x
		p.z = float(B.z) + dc.y
	elif ativo and lotes.has(meu):
		var l: Dictionary = lotes[meu].def.duplicate()
		var ra := _ret_area(lotes[meu].get("area"))
		if not ra.is_empty(): # a câmera também anda pela área da base
			l = {"x0": minf(l.x0, ra.x0), "z0": minf(l.z0, ra.z0), "x1": maxf(l.x1, ra.x1), "z1": maxf(l.z1, ra.z1)}
		if _area_cidade() and _cidade_minha().has("raio"): # e até o que ficou além do raio, para poder tirar
			var Bl: Dictionary = m.base_cla.minha()
			var ral := _raio_alcance()
			l = {"x0": minf(l.x0, float(Bl.x) - ral), "z0": minf(l.z0, float(Bl.z) - ral), "x1": maxf(l.x1, float(Bl.x) + ral), "z1": maxf(l.z1, float(Bl.z) + ral)}
		p.x = clampf(p.x, float(l.x0) - 1.5 - folga, float(l.x1) + 1.5 + folga)
		p.z = clampf(p.z, float(l.z0) - 1.5 - folga, float(l.z1) + 1.5 + folga)
	elif comprando:
		var A: Dictionary = terras.area
		p.x = clampf(p.x, float(A.x) - float(A.rx) - 2.0 - folga, float(A.x) + float(A.rx) + 2.0 + folga)
		p.z = clampf(p.z, float(A.z) - float(A.rz) - 2.0 - folga, float(A.z) + float(A.rz) + 2.0 + folga)
	return p

func _altura_mira(p: Vector3) -> float:
	var y: float
	if na_area: # área de plantio (André 2026-11-17: em Rio Claro a câmera ia para debaixo da cidade): o chão de verdade,
		# com relevo e calçada; o _piso só conhece o chão do terreno (0 fora das vilas do mundo grande)
		y = m.terreno.altura(p.x, p.z)
	elif aba in ["cidade", "ruas"]: # a terra da cidade: o relevo de verdade (o _piso subia no telhado do prédio vizinho)
		y = _chao_cidade(p.x, p.z)
	else:
		y = _piso(p.x, p.z) # dentro da casa a mira fica no piso, não em cima do telhado
	if andar == "telhado" and lotes.has(meu): # mexendo no telhado (André 2026-11-05): a câmera sobe até o alto das paredes
		y = maxf(y, _topo_parede(p.x, p.z) - 0.6)
	return y

# ---------- modo 2D da cidade (André 2026-12-19: "uma opção tipo 2D... ver a cidade de cima e num grid... clicar e mover
# o que eu quisesse para onde eu quisesse... sem cobrança... numa distância que eu consiga ver a cidade inteira... zoom in,
# zoom out") ----------
# Câmera ortográfica reta para baixo (camera_heroi.gd cima), começando com a cidade inteira na tela; grade de 2 m na terra
# da cidade; na aba Cidade o Mover já vem escolhido: toca no prédio (pega), toca onde quer e "Mover aqui" (de graça, na hora:
# CIDADE.mover). Arrastar o dedo anda pela cidade; pinça e − + fazem o zoom.
const PAN_2D := 1.0
func alternar_2d() -> void:
	if modo2d:
		_sair_2d()
		_montar_itens()
		return
	var Ci := _cidade_minha()
	if not Ci.has("raio"):
		return
	if not (aba in ["cidade", "ruas"]):
		trocar_aba("cidade")
	modo2d = true
	var B: Dictionary = m.base_cla.minha()
	var raio := float(Ci.raio)
	m.cam.cima = raio * 2.25
	m.cam.set_meta("cima_max", raio * 2.6 + 10.0)
	# a barra de baixo cobre a parte de baixo da tela: a câmera fica um pouco ao sul e a cidade aparece mais para cima
	foco = Vector3(float(B.x), _chao_cidade(float(B.x), float(B.z)), float(B.z) + raio * 0.3)
	_foco_ok = true
	if aba == "cidade":
		sel = "mover"
		_movendo = -1
	_mostrar_borda(true)
	_sombras_planta()
	_montar_itens()
	_atualizar_mira()
	m.hud.aviso(Idioma.frase("Vista de cima: toque num prédio para pegar e depois onde ele vai. Arraste para andar, pinça para o zoom"))

func _sair_2d() -> void:
	if not modo2d:
		return
	modo2d = false
	_sombras_planta() # de volta ao 3D: a planta volta a ser sombra verde e o prédio antigo reaparece até o Salvar
	if m.cam:
		m.cam.cima = 0.0
		m.cam.tomar_pan()
	if ativo:
		_mostrar_borda(true)

func _soltar_camera() -> void:
	_foco_ok = false

# ---------- modo construção ----------
func abrir() -> void:
	if not m.on():
		m.hud.aviso("Construir só funciona online (o terreno fica guardado no servidor)")
		return
	var hp0: Vector3 = m.heroi.position
	var perto_lote: bool = meu != "" and lotes.has(meu) and (dist_meu(hp0.x, hp0.z) <= float(D.lote.alcance) or na_minha_cidade(hp0.x, hp0.z))
	if not perto_lote and m.plantio and m.plantio.area_perto(Vector2(hp0.x, hp0.z)):
		abrir_area(arvore)
		return
	if meu == "" or not lotes.has(meu):
		m.hud.aviso("Compre um terreno nas Terras da Estrada para construir")
		return
	if m.trabalho.coletando != null:
		m.trabalho.parar(true)
	plano.parar() # trabalhando no plano: para; o que falta continua marcado
	var t0 := Time.get_ticks_usec()
	ativo = true
	giro = 0
	andar = "terreo"
	if dist_meu(hp0.x, hp0.z) > float(D.lote.alcance) and not (aba in ["cidade", "ruas"]):
		aba = "cidade" # longe do Baú do Clã, na terra da cidade: abre direto nos prédios da cidade
		sel = "cid:casa"
	var hp: Vector3 = m.heroi.position
	var ry: float = m.mov.ry
	mira = hp + Vector3(sin(ry), 0, cos(ry)) * 2.0
	_foco_ok = false
	painel.visible = true
	painel_acoes.visible = true
	_montar_itens()
	_alt.clear()
	_mostrar_borda(true)
	_refrescar_placas()
	m.hud.aviso("Modo construção: o joystick move a câmera e a mira. Toque no chão para mirar.")
	if m.lentidao: # quanto o modo construção levou para abrir (lentidao.gd, tipo "menu")
		m.lentidao.menu_aberto("construir", t0, 0)

# Fazenda numa área de plantio: só as mudas (s = a muda já escolhida, se tiver)
func abrir_area(s := "") -> void:
	if not m.on():
		m.hud.aviso("Plantar árvore só funciona online")
		return
	if ativo:
		sair()
	if m.trabalho.coletando != null:
		m.trabalho.parar(true)
	plano.parar()
	na_area = true
	ativo = true
	aba = "fazenda"
	sel = "arvore"
	arvore = s
	if arvore == "" or m.P.contar("semente_" + arvore) < 1:
		for k in m.plantio.tipos():
			if m.P.contar("semente_" + k) > 0:
				arvore = k
				break
	andar = "terreo"
	var hp: Vector3 = m.heroi.position
	var ry: float = m.mov.ry
	mira = hp + Vector3(sin(ry), 0, cos(ry)) * 3.0
	_foco_ok = false
	painel.visible = true
	painel_acoes.visible = true
	for k in _botoes_abas:
		_botoes_abas[k].visible = k == "fazenda"
	_montar_itens()
	m.plantio.mostrar_quadrados(true)

func sair() -> void:
	if not ativo:
		return
	if not plano_cid.is_empty(): # fechou o martelo com a planta marcada: salva (nada se perde)
		salvar_planta()
	ativo = false
	modo_area = false
	_area_a = null
	_girando = 0.0
	_sair_2d()
	if na_area:
		na_area = false
		for k in _botoes_abas:
			_botoes_abas[k].visible = true
		m.plantio.mostrar_quadrados(false)
	painel.visible = false
	painel_acoes.visible = false
	if fantasma:
		fantasma.queue_free()
		fantasma = null
		_fantasma_k = ""
	if _destaque:
		_destaque.visible = false
	if _mira_no:
		_mira_no.visible = false
	_mostrar_borda(false)
	_refrescar_placas()
	_soltar_camera()
	m.cam.sair_livre()

func _mostrar_borda(v: bool) -> void:
	if _borda_lote == null:
		_borda_lote = MeshInstance3D.new()
		_borda_lote.mesh = ImmediateMesh.new()
		_borda_lote.material_override = _mat_chao(Color(1.0, 0.9, 0.55, 0.9))
		_borda_lote.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_borda_lote)
	# abas Cidade e Ruas (André 2026-12-18: "a área da cidade não tá sendo marcada"): o círculo verde da terra da cidade e,
	# em vermelho, o que não pode (a Casa do Governador e a forja); nada do terreno
	# todas as abas (André 2026-12-18: "a cidade é meu lote"): a casa, os móveis e a horta também vão na terra da cidade toda
	var Bc: Dictionary = m.base_cla.minha() if m.base_cla and (aba == "cidade" or aba == "ruas" or _area_cidade()) else {}
	if v and Bc.get("cid") is Dictionary and not Bc.cid.is_empty():
		_borda_lote.visible = true
		var imc: ImmediateMesh = _borda_lote.mesh
		imc.clear_surfaces()
		_pintar_terra_cidade(imc, Bc)
		return
	_borda_lote.visible = v and lotes.has(meu)
	if _borda_lote.visible:
		var im: ImmediateMesh = _borda_lote.mesh
		im.clear_surfaces()
		_pintar_ret(im, lotes[meu].def, Color(1.0, 0.9, 0.55, 0.0), Color(1.0, 0.9, 0.55, 0.95))
		var ra := _ret_area(lotes[meu].get("area"))
		if not ra.is_empty():
			_pintar_ret(im, ra, Color(1.0, 0.9, 0.55, 0.0), Color(1.0, 0.9, 0.55, 0.95))

# o meu lote é a terra da cidade (a área que o servidor manda tem raio)?
func _area_cidade() -> bool:
	return lotes.has(meu) and lotes[meu].get("area") is Dictionary and lotes[meu].area.has("raio")

# a terra da cidade: anel verde no raio de agora (o servidor confere igual: shared/cidade.js motivoPredio) e os retângulos
# vermelhos do que não pode (a Casa do Governador e a forja)
func _pintar_terra_cidade(im: ImmediateMesh, B: Dictionary) -> void:
	var c := Vector2(float(B.x), float(B.z))
	var raio := float(B.cid.get("raio", 30))
	# André 2026-12-19 ("o diâmetro da cidade não tá aparecendo pra mim"): a linha de 35 cm ia na altura da grade do lote
	# (_alt_em), que longe do centro fica debaixo do chão. Agora: o chão de verdade, uma faixa larga que some para dentro e
	# uma cortina verde em pé no limite, que se vê de longe e do alto
	var y := func(x: float, z: float) -> float: return _chao_cidade(x, z)
	const FAIXA := 1.6
	const CORTINA := 3.0
	var forte := Color(0.3, 1.0, 0.4, 1.0)
	var nada := Color(0.3, 1.0, 0.4, 0.0)
	var meia := Color(0.3, 1.0, 0.4, 0.65)
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := maxi(64, int(raio * 3.0))
	for i in n:
		var a0 := TAU * i / n
		var a1 := TAU * (i + 1) / n
		var d0 := Vector2(cos(a0), sin(a0))
		var d1 := Vector2(cos(a1), sin(a1))
		var p := c + d0 * raio
		var q := c + d1 * raio
		var p2 := c + d0 * (raio - FAIXA)
		var q2 := c + d1 * (raio - FAIXA)
		var yp: float = y.call(p.x, p.y) + 0.06
		var yq: float = y.call(q.x, q.y) + 0.06
		# faixa no chão: forte no limite, some para dentro
		var v := [Vector3(p.x, yp, p.y), Vector3(q.x, yq, q.y), Vector3(q2.x, y.call(q2.x, q2.y) + 0.06, q2.y), Vector3(p2.x, y.call(p2.x, p2.y) + 0.06, p2.y)]
		var cs := [forte, forte, nada, nada]
		for k in [0, 1, 2, 0, 2, 3]:
			im.surface_set_color(cs[k])
			im.surface_add_vertex(v[k])
		# cortina em pé: verde embaixo, some para cima
		var w := [Vector3(p.x, yp, p.y), Vector3(q.x, yq, q.y), Vector3(q.x, yq + CORTINA, q.y), Vector3(p.x, yp + CORTINA, p.y)]
		var cw := [meia, meia, nada, nada]
		for k in [0, 1, 2, 0, 2, 3]:
			im.surface_set_color(cw[k])
			im.surface_add_vertex(w[k])
	im.surface_end()
	if modo2d: # a grade de 2 m da vista de cima (linhas finas no chão, só dentro da cidade)
		var gl := Color(1.0, 1.0, 1.0, 0.28)
		im.surface_begin(Mesh.PRIMITIVE_LINES)
		var n2 := int(raio / 2.0)
		for eixo in 2:
			for a in range(-n2, n2 + 1):
				var u := a * 2.0
				var meia_g := sqrt(maxf(0.0, raio * raio - u * u))
				var b0 := -floorf(meia_g / 2.0) * 2.0
				var b := b0
				while b < meia_g - 0.01:
					var b1 := minf(b + 2.0, meia_g)
					var pa := c + (Vector2(u, b) if eixo == 0 else Vector2(b, u))
					var pb := c + (Vector2(u, b1) if eixo == 0 else Vector2(b1, u))
					im.surface_set_color(gl)
					im.surface_add_vertex(Vector3(pa.x, y.call(pa.x, pa.y) + 0.1, pa.y))
					im.surface_set_color(gl)
					im.surface_add_vertex(Vector3(pb.x, y.call(pb.x, pb.y) + 0.1, pb.y))
					b = b1
		im.surface_end()
	for R in _rets_sem_cidade(B):
		_pintar_ret(im, {"x0": R.position.x, "z0": R.position.y, "x1": R.end.x, "z1": R.end.y}, Color(1.0, 0.35, 0.3, 0.0), Color(1.0, 0.35, 0.3, 0.95))

# onde a cidade não constrói no centro (o mesmo de shared/cidade.js motivoPredio): a Casa do Governador e a forja
func _rets_sem_cidade(B: Dictionary) -> Array:
	var out := []
	var Gv: Dictionary = D.cidade.get("governador", {})
	if not Gv.has("centro"):
		return out
	var c := Vector2(float(B.x), float(B.z))
	var gc: Array = Gv.centro
	out.append(Rect2(c.x + float(gc[0]), c.y + float(gc[1]), float(gc[2]) - float(gc[0]), float(gc[3]) - float(gc[1])))
	return out # a forja do clã virou prédio da cidade (André 2026-12-23): vem em Ci.pr, como os outros

# hora local (HH:MM) de um instante do servidor em ms (a obra da Casa do Governador: "fica pronta às 17:40")
func _hora_local(ms: float) -> String:
	var t := Time.get_datetime_dict_from_unix_time(int(ms / 1000.0) + int(Time.get_time_zone_from_system().get("bias", 0)) * 60)
	return "%02d:%02d" % [int(t.hour), int(t.minute)]

# material do que se pinta no chão (terreno marcado, borda): cor por vértice, sem luz, por cima da grama
func _mat_chao(cor: Color) -> StandardMaterial3D:
	var mt := StandardMaterial3D.new()
	mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mt.vertex_color_use_as_albedo = true
	mt.albedo_color = Color(1, 1, 1, cor.a)
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mt.cull_mode = BaseMaterial3D.CULL_DISABLED
	mt.render_priority = 2
	return mt

# retângulo no chão seguindo o relevo: miolo em quadrados de 1 m (cor "miolo") e faixa de 12 cm na borda ("borda")
func _pintar_ret(im: ImmediateMesh, R: Dictionary, miolo: Color, borda: Color) -> void:
	var x0: float = float(R.x0)
	var z0: float = float(R.z0)
	var x1: float = float(R.x1)
	var z1: float = float(R.z1)
	var y := func(x: float, z: float) -> float: return _alt_em(x, z)
	im.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
	if miolo.a > 0.0:
		var nx := mini(int(x1 - x0), 60)
		var nz := mini(int(z1 - z0), 60)
		for i in nx:
			for k in nz:
				var a := Vector2(x0 + i, z0 + k)
				var xadrez := 0.86 if (i + k) % 2 == 0 else 1.0 # quadradinhos de 1 m: dá para contar os blocos
				var c := Color(miolo.r * xadrez, miolo.g * xadrez, miolo.b * xadrez, miolo.a)
				var q := [Vector3(a.x, y.call(a.x, a.y), a.y), Vector3(a.x + 1, y.call(a.x + 1, a.y), a.y),
					Vector3(a.x + 1, y.call(a.x + 1, a.y + 1), a.y + 1), Vector3(a.x, y.call(a.x, a.y + 1), a.y + 1)]
				for v in [q[0], q[1], q[2], q[0], q[2], q[3]]:
					im.surface_set_color(c)
					im.surface_add_vertex(v)
		# linhas da grade a cada 1 m (alpha 0,5, direção de arte)
		var linha := Color(miolo.r * 1.25, miolo.g * 1.25, miolo.b * 1.25, 0.5)
		for i in range(1, nx):
			for k in nz:
				_faixa(im, Vector2(x0 + i - 0.03, z0 + k), Vector2(x0 + i + 0.03, z0 + k + 1), linha, y)
		for k in range(1, nz):
			for i in nx:
				_faixa(im, Vector2(x0 + i, z0 + k - 0.03), Vector2(x0 + i + 1, z0 + k + 0.03), linha, y)
	var cantos := [Vector2(x0, z0), Vector2(x1, z0), Vector2(x1, z1), Vector2(x0, z1)]
	for i in 4:
		var a: Vector2 = cantos[i]
		var b: Vector2 = cantos[(i + 1) % 4]
		var dentro: Vector2 = ((cantos[(i + 2) % 4] + cantos[(i + 3) % 4]) / 2.0 - (a + b) / 2.0).normalized() * 0.12
		var n := maxi(1, int(a.distance_to(b)))
		for s in n:
			var p: Vector2 = a.lerp(b, float(s) / n)
			var q: Vector2 = a.lerp(b, float(s + 1) / n)
			var v1 := Vector3(p.x, y.call(p.x, p.y) + 0.01, p.y)
			var v2 := Vector3(q.x, y.call(q.x, q.y) + 0.01, q.y)
			var v3 := Vector3(q.x + dentro.x, y.call(q.x + dentro.x, q.y + dentro.y) + 0.01, q.y + dentro.y)
			var v4 := Vector3(p.x + dentro.x, y.call(p.x + dentro.x, p.y + dentro.y) + 0.01, p.y + dentro.y)
			for v in [v1, v2, v3, v1, v3, v4]:
				im.surface_set_color(borda)
				im.surface_add_vertex(v)
	im.surface_end()

# altura do chão guardada nos pontos inteiros da grade (1 m); entre eles, interpolada
func _alt_grade(i: int, k: int) -> float:
	var c := Vector2i(i, k)
	var v = _alt.get(c)
	if v == null:
		v = m.terreno.altura(float(i), float(k)) + 0.05
		_alt[c] = v
	return v

func _alt_em(x: float, z: float) -> float:
	var i := floori(x)
	var k := floori(z)
	var fx := x - i
	var fz := z - k
	var a := _alt_grade(i, k)
	if fx < 0.001 and fz < 0.001:
		return a
	var b := _alt_grade(i + 1, k)
	var c := _alt_grade(i, k + 1)
	var d := _alt_grade(i + 1, k + 1)
	return lerpf(lerpf(a, b, fx), lerpf(c, d, fx), fz)

# retângulo fino alinhado aos eixos (linha da grade), 5 mm acima do miolo
func _faixa(im: ImmediateMesh, a: Vector2, b: Vector2, cor: Color, y: Callable) -> void:
	var q := [Vector3(a.x, y.call(a.x, a.y) + 0.005, a.y), Vector3(b.x, y.call(b.x, a.y) + 0.005, a.y),
		Vector3(b.x, y.call(b.x, b.y) + 0.005, b.y), Vector3(a.x, y.call(a.x, b.y) + 0.005, b.y)]
	for v in [q[0], q[1], q[2], q[0], q[2], q[3]]:
		im.surface_set_color(cor)
		im.surface_add_vertex(v)

# profissão da estação construída mais perto: bancada = Alfaiate, bigorna ou fornalha = Ferreiro ("" = nenhuma)
func prof_da_estacao() -> String:
	if estacao_perto(["bigorna"]) or _fornalha_de_outro_perto(): # a minha fornalha tem botão próprio (2026-11-07)
		return "fer"
	if estacao_perto(["bancada"]):
		return "alf"
	# fogão (2026-11-07): só o meu vale, e ele tem o botão da fornalha (dentro dele, "Cozinhar na hora" abre a aba Criar)
	return ""

# no meu terreno e vivo: o martelo do topo fica aceso
var _pode_aqui := false
var estacoes_recolhidas := true # botões das estações escondidos atrás do botão "estacoes" (guardado no aparelho)
const ARQ_CFG := "user://config.cfg" # o mesmo da HUD e do chat (seção "hud")
var _t_botoes := 0.0 # FPS: os botões das estações se conferem a cada 0,15 s (_process)
var _chave_botoes := []
# "Colocar" na mochila (André 2026-11-07): abre o modo construção (igual ao martelo) já com a peça escolhida
func abrir_com(k: String) -> void:
	if not ativo:
		abrir()
	if not ativo or not D.construcoes.has(k):
		return
	aba = str(D.construcoes[k].get("aba", "moveis"))
	escolher(k)

func pode_construir_aqui() -> bool:
	return _pode_aqui

func tocar_botao_construir() -> void:
	if ativo:
		sair()
	else:
		abrir()

# ponto do chão debaixo do dedo (plano na altura da mira, refinado duas vezes pelo relevo)
# o toque caiu em cima de uma cama minha? (distância do raio da câmera até o meio da cama, ~0,5 m acima do chão)
func _tocou_cama(pos: Vector2) -> bool:
	if m.camera == null or m.heroi == null or m.h.morto > 0.0:
		return false
	var o: Vector3 = m.camera.project_ray_origin(pos)
	var d: Vector3 = m.camera.project_ray_normal(pos)
	for p in _pecas_minhas(["cama"]):
		var c := Vector3(p.x, _piso(p.x, p.z) + 0.45, p.z)
		var t: float = maxf(0.0, (c - o).dot(d))
		if (o + d * t).distance_to(c) < 1.1 and t < 40.0:
			tocar_estacao("cama")
			return true
	return false

func _chao_na_tela(pos: Vector2):
	if m.camera == null:
		return null
	var o: Vector3 = m.camera.project_ray_origin(pos)
	var d: Vector3 = m.camera.project_ray_normal(pos)
	if absf(d.y) < 0.01:
		return null
	var y := mira.y
	var p := Vector3.ZERO
	for i in 3:
		var t: float = (y - o.y) / d.y
		if t <= 0.0:
			return null
		p = o + d * t
		y = m.terreno.altura(p.x, p.z)
	return p

# toque rápido no chão com o modo aberto: a mira vai para lá
func tocou_tela(pos: Vector2) -> void:
	if not ativo and not comprando and _tocou_cama(pos): # tocar na minha cama: vai até ela e dorme (ou diz por que não)
		return
	if comprando and not cobre(pos):
		var a = _alca_na_tela(pos, ["mais", "menos"])
		if a != null:
			_crescer(int(a.lado), 1 if a.tipo == "mais" else -1)
		return
	if not ativo or cobre(pos):
		return
	var p = _chao_na_tela(pos)
	var vale := false
	if p != null and na_area:
		vale = Vector2(p.x - m.heroi.position.x, p.z - m.heroi.position.z).length() <= m.plantio.RAIO_MODO
	elif p != null and lotes.has(meu) and dist_meu(p.x, p.z) <= 1.5:
		vale = true
	if not vale and p != null and (modo2d or _area_cidade()) and _cidade_minha().has("raio"):
		var Bm: Dictionary = m.base_cla.minha()
		vale = Vector2(p.x - float(Bm.x), p.z - float(Bm.z)).length() <= _raio_alcance() + 2.0
	if vale:
		mira = p
		if modo2d and aba == "cidade" and sel == "mover" and _movendo < 0: # 2D: tocar no prédio já pega (André: "clicar e mover")
			_atualizar_mira()
			if alvo.get("ok", false) and alvo.has("pegar"):
				colocar()
			return
		if aba == "fazenda" and plano and plano.planeja(sel): # fazenda: tocar no canteiro já marca (ou desmarca)
			_atualizar_mira()
			_do_toque = true
			colocar()
			_do_toque = false

func _atualizar_mira() -> void:
	if _area_a != null: # arrastando a área: o retângulo da prévia não pode ser apagado (mochila, servidor e quadro chamam daqui)
		return
	var p: Vector3 = mira
	var L = lotes.get(meu)
	if L == null and not na_area:
		sair()
		return
	alvo = {"ok": false, "motivo": ""}
	if na_area and sel != "cortar":
		sel = "arvore"
	if aba == "fazenda" or sel == "desmontar":
		_mostrar_fantasma("")
	if sel == "cortar" and aba == "fazenda": # colher árvore: só por área (arrastar), a mira não marca nada
		_destaque_em(null)
		alvo = {"ok": false, "motivo": "Arraste sobre as árvores adultas que quer cortar · %d marcados · depois toque em Salvar" % (plano.quantos() if plano else 0)}
		txt_motivo.text = Idioma.frase(alvo.motivo)
		txt_motivo.add_theme_color_override("font_color", Color("b8f0a0"))
		b_ok.disabled = true
		return
	if aba in ["cidade", "ruas"]:
		_mira_cidade(p)
	elif aba != "fazenda" and sel != "desmontar":
		var T := tipo_peca(sel)
		var G := grade()
		var x: float
		var z: float
		var r := giro
		if T == "fundacao" or T == "telhado": # no meio do quadrado de 2 m
			x = floorf(p.x / G) * G + G / 2.0
			z = floorf(p.z / G) * G + G / 2.0
		elif T == "borda": # na borda mais perto; Girar vira a frente da parede
			var ax := floorf(p.x / G) * G + G / 2.0
			var az := roundf(p.z / G) * G
			var bx := roundf(p.x / G) * G
			var bz := floorf(p.z / G) * G + G / 2.0
			if absf(p.z - az) <= absf(p.x - bx):
				x = ax; z = az; r = 2 * (giro % 2)
			else:
				x = bx; z = bz; r = 1 + 2 * (giro % 2)
		else: # móvel: grade de 0,5 m
			x = round(p.x * 2.0) / 2.0
			z = round(p.z * 2.0) / 2.0
			var enc := encostar_movel(L, sel, x, z, r, p.x, p.z)
			x = enc.x
			z = enc.y
		var mot := motivo_peca(L, sel, x, z, r)
		if mot == "" and L.pecas.size() >= max_pecas(L, D.lote):
			mot = "Limite de %d peças no terreno" % max_pecas(L, D.lote)
		if m.P.contar("obra_" + sel) < 1: # não tem a peça pronta: diz o que falta para criar
			var mc := motivo_criar(sel)
			if mc != "":
				mc = Idioma.frase(mc) # inglês: traduz antes de pôr a primeira letra em minúscula
				mot = "Para criar: " + mc.substr(0, 1).to_lower() + mc.substr(1)
			elif mot == "":
				mot = "Toque em Criar primeiro (%s)" % custo_txt(D.construcoes[sel].custo)
		alvo = {"ok": mot == "", "motivo": mot, "tipo": "construir", "dados": {"k": sel, "x": x, "z": z, "r": r}}
		_mostrar_fantasma(sel)
		var y: float = _y_peca({"k": sel, "x": x, "z": z, "r": r}) + (0.0 if T == "fundacao" else 0.01)
		if T == "telhado":
			y = _y_rampa_nova(L, x, z, r) # já na altura em que a rampa vai ficar (a seguinte sobe)
		fantasma.position = Vector3(x, y, z)
		fantasma.rotation.y = r * PI / 2.0
		_pintar_fantasma(alvo.ok)
		_destaque_em(null)
	elif sel == "desmontar":
		# o que está mais em cima sai primeiro: telhado, parede/porta/janela, móvel e por último a fundação
		var achou = null
		var md := 1e9
		var ordem := {"telhado": 0, "borda": 1, "movel": 2, "fundacao": 3}
		for o in L.pecas:
			if not no_andar(o.k): # só o andar escolhido (no térreo o telhado não atrapalha a janela)
				continue
			var R := ret_peca(o.k, o.x, o.z, o.r).grow(0.3)
			var dd: float = Vector2(o.x - p.x, o.z - p.z).length() + ordem.get(tipo_peca(o.k), 2) * 100.0
			if R.has_point(Vector2(p.x, p.z)) and dd < md:
				md = dd
				achou = o
		if achou:
			var dm := motivo_desmontar(L, achou)
			alvo = {"ok": dm == "", "motivo": dm if dm != "" else "Vai desmontar: %s (volta para a mochila)" % D.construcoes[achou.k].nome, "tipo": "desmontar", "dados": {"p": achou.id}}
			var R2 := ret_peca(achou.k, achou.x, achou.z, achou.r)
			var T2 := tipo_peca(achou.k)
			var y0: float = _chao(achou.x, achou.z)
			var alto := 1.2
			if T2 == "telhado":
				y0 = _topo_parede(achou.x, achou.z) - 0.3
				alto = 2.4
			elif T2 == "borda":
				alto = 3.3
			elif T2 == "fundacao":
				alto = 0.35
			_destaque_em(Vector3(R2.get_center().x, y0, R2.get_center().y), Vector3(R2.size.x + 0.1, alto, R2.size.y + 0.1), Color(1, 0.35, 0.29, 0.35))
		else:
			alvo = {"ok": false, "motivo": "Mire numa peça sua para desmontar"}
			_destaque_em(null)
	elif sel == "arvore":
		# muda de árvore (André 2026-11-17: igual às sementes da horta): quadrado de 4 m da grade do mundo (2 x 2 na
		# árvore antiga); toque marca, toque de novo desmarca, e o Salvar põe o herói para plantar todas (fazenda_plano.gd)
		var Q: float = m.plantio.Q if m.plantio else 4.0
		var grande: bool = bool(m.plantio.tipos().get(arvore, {}).get("grande", false)) if m.plantio else false
		var n := 2 if grande else 1
		var q := Vector2i(floori(p.x / Q), floori(p.z / Q))
		var R := Rect2(q.x * Q, q.y * Q, Q * n, Q * n)
		var dados := {"acao": "arvore", "c": "a:%d,%d" % [q.x, q.y], "s": arvore, "i": q.x, "k": q.y, "area": na_area}
		var mot := motivo_arvore(q, arvore, na_area)
		if plano:
			mot = plano.motivo_marcar(L if L != null else {}, dados, mot)
		alvo = {"ok": mot == "", "motivo": mot, "tipo": "horta", "dados": dados}
		if mot == "" and plano:
			alvo.motivo = plano.dica(dados)
		var cc := R.get_center()
		_destaque_em(Vector3(cc.x, m.terreno.altura(cc.x, cc.y), cc.y), Vector3(R.size.x - 0.2, 0.16, R.size.y - 0.2), Color(1.0, 0.77, 0.08, 0.4) if alvo.ok else Color(1, 0.35, 0.29, 0.35))
	else:
		# horta: quadrado de 1 m
		var i := floori(p.x)
		var j := floori(p.z)
		var c := "%d,%d" % [i, j]
		var dados := {"acao": sel, "c": c}
		if sel == "plantar":
			dados.s = semente
		var mot := motivo_fazenda(L, sel, i, j, semente)
		# planejar (André 2026-11-07): arar, plantar, regar e colher só marcam; o Salvar põe o herói para trabalhar
		if plano and plano.planeja(sel):
			mot = plano.motivo_marcar(L, dados, mot)
		alvo = {"ok": mot == "", "motivo": mot, "tipo": "horta", "dados": dados}
		if mot == "" and plano and plano.planeja(sel):
			alvo.motivo = plano.dica(dados)
		_destaque_em(Vector3(i + 0.5, m.terreno.altura(i + 0.5, j + 0.5), j + 0.5), Vector3(1.0, 0.16, 1.0), Color(0.43, 1.0, 0.54, 0.35) if alvo.ok else Color(1, 0.35, 0.29, 0.35))
	txt_motivo.text = Idioma.frase(alvo.motivo if alvo.motivo != "" else "Pode colocar aqui")
	txt_motivo.add_theme_color_override("font_color", Color("b8f0a0") if alvo.ok else Color("ffb3a3"))
	b_ok.disabled = not alvo.ok

# o item de uma lista de {x, z} mais perto da mira (até `lim` m); {} = nenhum
# ---------- cidade do clã: construção livre (André 2026-12-17; o servidor decide: shared/cidade.js motivoPredio) ----------
# a sombra é o próprio modelo da vila (vilas.glb), verde onde pode e vermelha onde não pode; grade de 1 m, Girar de 90 em 90
func _cidade_minha() -> Dictionary:
	var B: Dictionary = m.base_cla.minha() if m.base_cla else {}
	return B.cid if B.get("cid") is Dictionary else {}

# até onde a mira vai na minha cidade: a terra dela ou o que ficou além do raio (rua, prédio, peça; a cidade caiu para 45 m e
# nada saiu do lugar, André 2026-12-24), para dar para apagar, mover e recolher. Construir segue só dentro do raio
var _alcance := 0.0
var _alcance_ms := -1000
func _raio_alcance() -> float:
	if Time.get_ticks_msec() - _alcance_ms < 500:
		return _alcance
	_alcance_ms = Time.get_ticks_msec()
	var Ci := _cidade_minha()
	var r := float(Ci.get("raio", 0))
	if r > 0.0:
		var B: Dictionary = m.base_cla.minha()
		var c := Vector2(float(B.x), float(B.z))
		for o in Ci.get("pr", []):
			r = maxf(r, Vector2(float(o[1]), float(o[2])).distance_to(c))
		var ch: Array = Ci.get("chao", [])
		for i in range(0, ch.size() - 2, 3):
			r = maxf(r, Vector2(ch[i], ch[i + 1]).length() * _grade_chao())
		var pn: Array = Ci.get("pin", [])
		for i in range(0, pn.size() - 2, 3):
			r = maxf(r, Vector2(pn[i], pn[i + 1]).length())
		if _area_cidade():
			for pc in lotes[meu].pecas:
				r = maxf(r, Vector2(float(pc.x), float(pc.z)).distance_to(c))
	_alcance = minf(r, 80.0)
	return _alcance

# o herói está dentro da terra da minha cidade? (André 2026-12-18: "é pra eu abrir em qualquer lugar dentro da minha
# cidade"; o lote do líder virou um ponto no Baú do Clã e o martelo só acendia ali)
func na_minha_cidade(x: float, z: float) -> bool:
	var B: Dictionary = m.base_cla.minha() if m.base_cla else {}
	if not B.get("cid") is Dictionary or not B.cid.has("raio"):
		return false
	return Vector2(x - float(B.x), z - float(B.z)).length() <= float(B.cid.raio) + 2.0

# a estrada passa a menos da largura + folga das bases do prédio R (shared/base.js estradaNoRet: estradas do mundo grande
# 2 + 3 m, a estrada da Clareira 1,5 + 3 m). Os prédios da cidade nunca tapam a estrada (André 2026-12-23)
func _estrada_no_ret(R: Rect2) -> bool:
	var linhas: Array = []
	for e in m.terreno.mundo_g.get("estradas", []):
		linhas.append([e.get("curva", e.get("pontos", [])), 5.0])
	linhas.append([m.mundo.get("estrada", []), 4.5])
	return _linha_no_ret(R, linhas)

# alguma linha [pontos, folga] passa a menos da folga do retângulo R?
func _linha_no_ret(R: Rect2, linhas: Array) -> bool:
	var c := R.get_center()
	var meia := R.size.length() / 2.0
	for L in linhas:
		var pts: Array = L[0]
		var r: float = L[1]
		for i in range(1, pts.size()):
			var a := Vector2(float(pts[i - 1][0]), float(pts[i - 1][1]))
			var b := Vector2(float(pts[i][0]), float(pts[i][1]))
			if Geometry2D.get_closest_point_to_segment(c, a, b).distance_to(c) >= r + meia:
				continue
			var n: int = maxi(1, ceili(a.distance_to(b)))
			for k in n + 1:
				var q := a.lerp(b, float(k) / n)
				var dx := maxf(maxf(R.position.x - q.x, 0.0), q.x - R.end.x)
				var dz := maxf(maxf(R.position.y - q.y, 0.0), q.y - R.end.y)
				if Vector2(dx, dz).length() < r:
					return true
	return false

# mar, lago ou o leito de um rio no retângulo R? (shared/base.js aguaNoRet; André 2026-12-24: "dentro da água não pode
# colocar nem nada"). 3.5 = LEITO_RIO: o rio corre acima do nível do mar e o na_agua não vê
func _agua_no_ret(R: Rect2) -> bool:
	var n: int = maxi(1, ceili(R.size.x / 2.0))
	var mm: int = maxi(1, ceili(R.size.y / 2.0))
	for i in n + 1:
		for j in mm + 1:
			if m.terreno.na_agua(R.position.x + R.size.x * i / n, R.position.y + R.size.y * j / mm):
				return true
	var linhas: Array = []
	for r in m.terreno.mundo_g.get("rios", []):
		linhas.append([r.get("curva", []), 3.5])
	return _linha_no_ret(R, linhas)

func _ret_cidade(k: String, x: float, z: float, r: int) -> Rect2:
	var T: Dictionary = D.cidade.predios[k]
	var w := float(T.w)
	var d := float(T.d)
	if r % 2 == 1:
		var t := w
		w = d
		d = t
	return Rect2(x - w / 2.0, z - d / 2.0, w, d)

# a mesma conta do servidor (motivoPredio), menos o chão torto e a água (o servidor avisa)
func motivo_cidade(B: Dictionary, k: String, x: float, z: float, r: int, sem := -1) -> String: # sem: o prédio que está mudando de lugar
	var Ci: Dictionary = B.get("cid", {}) if B.get("cid") is Dictionary else {}
	if Ci.is_empty():
		return "Funde a base do clã para construir a cidade"
	var T: Dictionary = D.cidade.predios[k]
	if T.get("fixo", false) and sem < 0:
		return "%s: já vem com a cidade (mude de lugar com Mover)" % str(T.nome)
	if int(T.get("era", 1)) > int(Ci.era):
		return "%s: só a partir da Era %s" % [T.nome, D.cidade.eras[int(T.era)]]
	if T.get("unico", false): # o Totem da cidade: um por cidade
		var prs_u: Array = Ci.get("pr", [])
		for iu in prs_u.size():
			if iu != sem and str(prs_u[iu][0]) == k:
				return "A cidade já tem um %s" % str(T.nome)
	var R := _ret_cidade(k, x, z, r)
	var c := Vector2(float(B.x), float(B.z))
	for q in [R.position, R.position + Vector2(R.size.x, 0), R.position + Vector2(0, R.size.y), R.end]:
		if q.distance_to(c) > float(Ci.raio):
			return "Fora da terra da cidade (%d m do centro)" % int(Ci.raio)
	var Gv: Dictionary = D.cidade.get("governador", {})
	if Gv.has("centro"): # a base antiga saiu (André 2026-12-18): no centro só a Casa do Governador e a forja
		var rs := _rets_sem_cidade(B)
		for i in rs.size():
			if R.intersects(rs[i]):
				return "Em cima da Casa do Governador" if i == 0 else "Em cima da forja do clã"
	else:
		var hc := float(B.get("centro", 14)) / 2.0 + 1.0
		if R.intersects(Rect2(c.x - hc, c.y - hc, hc * 2.0, hc * 2.0)):
			return "Em cima do centro do clã"
	for L in B.get("lotes", []):
		if R.intersects(Rect2(float(L[1]) - 0.5, float(L[2]) - 0.5, float(L[3]) - float(L[1]) + 1.0, float(L[4]) - float(L[2]) + 1.0)):
			return "Em cima de um lote do clã"
	for io in Ci.get("pr", []).size():
		var o: Array = Ci.pr[io]
		if io != sem and R.intersects(_ret_cidade(str(o[0]), float(o[1]), float(o[2]), int(o[3])).grow(1.0)):
			return "Em cima de outro prédio"
	if _estrada_no_ret(R): # André 2026-12-23: a mesma conta do servidor (shared/base.js estradaNoRet)
		return "Em cima da estrada: a estrada fica livre para todo mundo passar"
	if _area_cidade(): # a casa, os móveis e a horta do dono na terra da cidade (shared/cidade.js predioNasPecas)
		var Lm: Dictionary = lotes[meu]
		for p in Lm.pecas:
			if D.construcoes.has(p.k) and _cruza(R, ret_peca(p.k, p.x, p.z, p.r)):
				return "Em cima da sua casa ou dos seus móveis"
		for hc in Lm.horta:
			if _cruza(R, Rect2(Lm.horta[hc].i, Lm.horta[hc].j, 1, 1)):
				return "Em cima da sua horta"
	for v in m.mundo.get("veios", []):
		if R.grow(1.5).has_point(Vector2(float(v.x), float(v.z))):
			return "Em cima de um veio de minério"
	# água e chão torto (o mesmo de shared/cidade.js motivoPredio): antes o app mostrava verde e o servidor recusava
	# (André 2026-12-18 19:52: "tô tentando pôr as casas no chão mas não consegue")
	var alts: Array = []
	if _agua_no_ret(R):
		return "Aqui é água: nada pode ficar dentro da água"
	for q in [R.position, R.position + Vector2(R.size.x, 0), R.position + Vector2(0, R.size.y), R.end, R.get_center()]:
		alts.append(m.terreno.altura_montanha(q.x, q.y))
	if float(alts.max()) - float(alts.min()) > float(D.cidade.get("inclina", 1.5)):
		return "O chão é torto demais aqui"
	return "" # sem material também pode: a obra vai para o chão e espera o material (André 2026-12-18)

func _modelo_cidade(k: String) -> bool:
	var chave := "cid:" + k
	if _modelos.has(chave):
		return true
	var V = m.get("vilas_mundo")
	var nome := str(D.cidade.predios[k].m)
	if V != null and V.has_method("_garantir_predio_app"): # a Fazenda e o Estábulo são feitos no app (vilas_mundo.gd)
		V._garantir_predio_app(nome)
	if V == null or not V.malhas.has(nome):
		return false
	var no := Node3D.new()
	for par in V.malhas[nome]:
		var mi := MeshInstance3D.new()
		mi.mesh = par[0]
		mi.transform = par[1]
		no.add_child(mi)
	no.visible = false
	add_child(no)
	_modelos[chave] = no
	return true

# ---------- pintar o chão da cidade (André 2026-12-18): o dedo arrasta e pinta quadrados de 2 m; ao soltar vai ao servidor ----------
var _pinta_ult = null # Vector2i do último quadrado pintado neste arrasto

func _grade_chao() -> float:
	return float(D.cidade.chao.grade) if D.cidade.has("chao") else 2.0

# t 1 terra reta, 2 pedra reta, 0 apagar: quadrados de 2 m; t 3 terra, 4 pedra e 5 grama (André 2026-12-19): o pincel,
# de metro em metro (shared/cidade.js pintarChaoCidade)
func _e_pincel(t: int) -> bool:
	return t >= 3

func _celula_chao(p: Vector3, t := 1) -> Vector2i:
	var B: Dictionary = m.base_cla.minha()
	var G := 1.0 if _e_pincel(t) else _grade_chao()
	return Vector2i(roundi((p.x - float(B.x)) / G), roundi((p.z - float(B.z)) / G))

func _raio_pincel() -> float:
	return float(D.cidade.chao.get("pincel", {}).get("r", 1.4)) if D.cidade.has("chao") else 1.4

func _pinta_ok() -> bool:
	return ativo and aba == "ruas" and sel.begins_with("chao:") and _cidade_minha().has("raio")

var _traco := {} # o que este arrasto pintou ("i,j" ou "pX,Z"): só isso vai ao servidor
var _pinta_refaz := 0 # ms do último desenho do chão (no arrasto, no máximo ~8 por segundo)
func _arrasto_chao(pos: Vector2, fase_: int) -> void:
	if fase_ == 0 and cobre(pos):
		return
	var B: Dictionary = m.base_cla.minha()
	var k := str(B.k)
	var t := int(sel.substr(5))
	var pinc := _e_pincel(t)
	var G := 1.0 if pinc else _grade_chao()
	var raio: float = float(_cidade_minha().raio) if t > 0 else _raio_alcance() + 2.0 # a borracha alcança a rua que ficou de fora
	var loc: Dictionary = m.base_cla.chao_local.get(k, {})
	if fase_ == 0:
		_traco.clear()
	var p = _chao_na_tela(pos)
	if p != null:
		var c := _celula_chao(p, t)
		var de: Vector2i = c if fase_ == 0 or _pinta_ult == null else _pinta_ult
		var passos := maxi(absi(c.x - de.x), absi(c.y - de.y)) # sem buraco quando o dedo corre
		for n in passos + 1:
			var q := Vector2i(roundi(lerpf(de.x, c.x, float(n) / maxf(1.0, passos))), roundi(lerpf(de.y, c.y, float(n) / maxf(1.0, passos))))
			if Vector2(q.x * G, q.y * G).length() <= raio:
				var kq := ("p%d,%d" if pinc else "%d,%d") % [q.x, q.y]
				loc[kq] = t - 2 if pinc else t
				_traco[kq] = true
		_pinta_ult = c
		mira = Vector3(p.x, mira.y, p.z)
		m.base_cla.chao_local[k] = loc
		if fase_ == 2 or Time.get_ticks_msec() - _pinta_refaz > 120:
			_pinta_refaz = Time.get_ticks_msec()
			m.base_cla.refazer_chao(k)
		var cx := float(B.x) + c.x * G
		var cz := float(B.z) + c.y * G
		var tam := _raio_pincel() * 2.0 if pinc else G
		_destaque_em(Vector3(cx, _chao_cidade(cx, cz), cz), Vector3(tam, 0.3, tam), Color(0.43, 1.0, 0.54, 0.45))
	if fase_ == 2:
		_pinta_ult = null
		m.base_cla.refazer_chao(k)
		var lista: Array = []
		for key in _traco:
			var pp: PackedStringArray = str(key).trim_prefix("p").split(",")
			lista.append([int(pp[0]), int(pp[1])])
		_traco.clear()
		var porvez := int(D.cidade.chao.get("porVez", 400)) if D.cidade.has("chao") else 400
		while not lista.is_empty():
			plano_cid.append({"acao": "cidadeChao", "t": t, "c": lista.slice(0, porvez)}) # na planta: vai no Salvar
			lista = lista.slice(porvez)
		_montar_itens()
		# o desenho local fica até o Salvar (base_cla.gd só limpa quando a planta está vazia)
		m.sons.tocar("passo", -10.0)

# o chão de verdade (relevo) da terra da cidade: o _chao só conhece a área da base e sobe no telhado do vizinho
func _chao_cidade(x: float, z: float) -> float:
	return m.terreno.chao_relevo(x, z)

# o prédio da cidade debaixo da mira (o índice em Ci.pr); -1 = nenhum
# "12 lenha e 30 pedra": o que falta numa obra da cidade ({madeira: n, pedra: n}; a madeira vem como lenha)
# mover prédio pronto (André 2026-12-18 "remodelar a cidade"): 1º toque pega o prédio, depois a sombra dele vai com a
# mira e o Colocar manda para o lugar novo (o servidor cobra CIDADE.mover: uma parte do material, parado umas horas)
var _movendo := -1
const MOVENDO_FORJA := -2 # _movendo: a forja do clã (não é prédio da cidade)

# a forja do clã com a mira (Mover, depois de Pegar): a caixa de 7 x 7 m verde ou vermelha (shared/cidade.js motivoForjaCidade)
func _mira_mover_forja(B: Dictionary, Ci: Dictionary, p: Vector3) -> void:
	_mostrar_fantasma("")
	var x := roundf(p.x * 2.0) / 2.0
	var z := roundf(p.z * 2.0) / 2.0
	var R := Rect2(x - 3.5, z - 3.5, 7.0, 7.0)
	var mot := ""
	var c := Vector2(float(B.x), float(B.z))
	for q in [R.position, R.position + Vector2(R.size.x, 0), R.position + Vector2(0, R.size.y), R.end]:
		if q.distance_to(c) > float(Ci.get("raio", 0)):
			mot = "Fora da terra da cidade (%d m do centro)" % int(Ci.get("raio", 0))
	var rs := _rets_sem_cidade(B)
	if mot == "" and not rs.is_empty() and R.intersects(rs[0]):
		mot = "Em cima da Casa do Governador"
	if mot == "":
		for o in Ci.get("pr", []):
			if R.intersects(_ret_cidade(str(o[0]), float(o[1]), float(o[2]), int(o[3])).grow(1.0)):
				mot = "Em cima de um prédio da cidade"
				break
	if mot == "" and _area_cidade():
		for pc in lotes[meu].pecas:
			if D.construcoes.has(pc.k) and _cruza(R, ret_peca(pc.k, pc.x, pc.z, pc.r)):
				mot = "Em cima da sua casa ou dos seus móveis"
				break
	b_ok.text = Idioma.frase("Mover aqui")
	alvo = {"ok": mot == "", "motivo": mot if mot != "" else "Mudar a Forja do Clã para cá (de graça)", "tipo": "cla", "dados": {"acao": "cidadeForja", "x": x, "z": z}}
	_destaque_em(Vector3(x, _chao_cidade(x, z), z), Vector3(7.2, 3.5, 7.2), Color(0.43, 1.0, 0.54, 0.35) if mot == "" else Color(1, 0.35, 0.29, 0.35))

func _mira_mover(B: Dictionary, Ci: Dictionary, p: Vector3) -> void:
	var prs: Array = Ci.get("pr", [])
	if _movendo >= prs.size():
		_movendo = -1
	if _movendo == MOVENDO_FORJA:
		_mira_mover_forja(B, Ci, p)
		return
	if _movendo < 0:
		_mostrar_fantasma("")
		var ap := _predio_na_mira(Ci, p)
		b_ok.text = Idioma.frase("Pegar")
		var rf := _rets_sem_cidade(B)
		if ap < 0 and rf.size() > 1 and rf[1].grow(0.3).has_point(Vector2(p.x, p.z)): # a forja do clã também muda de lugar (André 2026-12-19)
			alvo = {"ok": true, "motivo": Idioma.t("Pegar %s para mudar de lugar") % Idioma.frase("Forja do Clã"), "pegar": MOVENDO_FORJA}
			_destaque_em(Vector3(rf[1].get_center().x, _chao_cidade(rf[1].get_center().x, rf[1].get_center().y), rf[1].get_center().y), Vector3(rf[1].size.x + 0.2, 3.5, rf[1].size.y + 0.2), Color(0.43, 1.0, 0.54, 0.35))
			return
		if ap < 0:
			alvo = {"ok": false, "motivo": "Mire num prédio pronto e toque em Pegar para mudar de lugar"}
			_destaque_em(null)
			return
		var op: Array = prs[ap]
		var Tp: Dictionary = D.cidade.predios[str(op[0])]
		var pronto := float(op[4]) <= 0.0
		alvo = {"ok": pronto, "motivo": Idioma.t("Pegar %s para mudar de lugar") % Idioma.frase(str(Tp.nome)) if pronto else Idioma.t("%s ainda está em obra: mova depois de pronto") % Idioma.frase(str(Tp.nome)), "pegar": ap}
		var Rp := _ret_cidade(str(op[0]), float(op[1]), float(op[2]), int(op[3]))
		_destaque_em(Vector3(Rp.get_center().x, _chao_cidade(Rp.get_center().x, Rp.get_center().y), Rp.get_center().y), Vector3(Rp.size.x + 0.2, 3.5, Rp.size.y + 0.2), Color(0.43, 1.0, 0.54, 0.35) if pronto else Color(1, 0.35, 0.29, 0.35))
		return
	var o: Array = prs[_movendo]
	var k := str(o[0])
	var T: Dictionary = D.cidade.predios[k]
	var x := roundf(p.x)
	var z := roundf(p.z)
	var gi := 0 if bool(T.get("semGiro", false)) else giro
	var mot := motivo_cidade(B, k, x, z, gi, _movendo)
	if mot == "":
		mot = _choca_planta(k, x, z, gi, _movendo)
	var custo := {}
	for r in T.custo:
		custo[r] = ceili(float(T.custo[r]) * float(D.cidade.get("mover", {}).get("parte", 0.25)))
	b_ok.text = Idioma.frase("Mover aqui")
	var preco: String = Idioma.t("Mudar %s para cá: %s") % [Idioma.frase(str(T.nome)), custo_cidade_txt(custo)] if _mover_custa() else Idioma.t("Mudar %s para cá (de graça)") % Idioma.frase(str(T.nome))
	alvo = {"ok": mot == "", "motivo": mot if mot != "" else preco, "tipo": "cla", "dados": {"acao": "cidadeMover", "i": _movendo, "x": x, "z": z, "r": gi}}
	_destaque_em(null)
	if _modelo_cidade(k):
		_mostrar_fantasma("cid:" + k)
		fantasma.position = Vector3(x, _chao_cidade(x, z), z)
		fantasma.rotation.y = gi * PI / 2.0
		_pintar_fantasma(alvo.ok)
	else:
		_mostrar_fantasma("")
		var R := _ret_cidade(k, x, z, gi)
		_destaque_em(Vector3(x, _chao_cidade(x, z), z), Vector3(R.size.x, 3.0, R.size.y), Color(0.43, 1.0, 0.54, 0.35) if alvo.ok else Color(1, 0.35, 0.29, 0.35))

# mudar prédio de lugar custa? (CIDADE.mover; de graça desde 2026-12-19)
func _mover_custa() -> bool:
	var M: Dictionary = D.cidade.get("mover", {})
	return float(M.get("parte", 0.0)) > 0.0 or float(M.get("horas", 0.0)) > 0.0

func _falta_txt(f: Dictionary) -> String:
	var l: Array = []
	for r in f:
		var it := str(D.cidade.get("itemDe", {}).get(r, r))
		l.append("%d %s" % [int(f[r]), Idioma.frase(str(D.itens[it].nome).to_lower()) if D.itens.has(it) else it])
	return " e ".join(l)

func _predio_na_mira(Ci: Dictionary, p: Vector3) -> int:
	var achou := -1
	for i in Ci.get("pr", []).size():
		var o: Array = Ci.pr[i]
		if _ret_cidade(str(o[0]), float(o[1]), float(o[2]), int(o[3])).grow(0.3).has_point(Vector2(p.x, p.z)):
			achou = i
	return achou

func _mira_cidade(p: Vector3) -> void:
	var B: Dictionary = m.base_cla.minha() if m.base_cla else {}
	var Ci: Dictionary = B.get("cid", {}) if B.get("cid") is Dictionary else {}
	if sel == "gov": # a obra da Casa do Governador: tocar entrega (o servidor tira da mochila e do Baú do Clã)
		_mostrar_fantasma("")
		var g = Ci.get("gov")
		var fim := float(g.get("fim", 0)) if g is Dictionary else 1.0
		alvo = {"ok": fim == 0.0, "motivo": "Entregar o material na obra da Casa do Governador" if fim == 0.0 else "Material todo entregue: a obra termina sozinha", "tipo": "cla", "dados": {"acao": "cidadeGov"}}
		return
	if sel == "mover":
		_mira_mover(B, Ci, p)
		return
	if sel == "guardar":
		_mostrar_fantasma("")
		var ig := _predio_na_mira(Ci, p)
		if ig < 0:
			alvo = {"ok": false, "motivo": "Mire num prédio da cidade para guardar"}
			_destaque_em(null)
			return
		var og: Array = Ci.pr[ig]
		var Tg: Dictionary = D.cidade.predios[str(og[0])]
		var fixo := bool(Tg.get("fixo", false))
		alvo = {"ok": not fixo, "motivo": (Idioma.t("%s não se guarda: mude de lugar com Mover") if fixo else Idioma.t("Vai guardar: %s")) % Idioma.frase(str(Tg.nome)), "tipo": "cla", "dados": {"acao": "cidadeGuardar", "i": ig}}
		var Rg := _ret_cidade(str(og[0]), float(og[1]), float(og[2]), int(og[3]))
		_destaque_em(Vector3(Rg.get_center().x, _chao_cidade(Rg.get_center().x, Rg.get_center().y), Rg.get_center().y), Vector3(Rg.size.x + 0.2, 3.5, Rg.size.y + 0.2), Color(1, 0.35, 0.29, 0.35) if fixo else Color(0.4, 0.75, 1.0, 0.35))
		return
	if sel == "desmontar":
		_mostrar_fantasma("")
		var achou := -1
		for i in Ci.get("pr", []).size():
			var o: Array = Ci.pr[i]
			if _ret_cidade(str(o[0]), float(o[1]), float(o[2]), int(o[3])).grow(0.3).has_point(Vector2(p.x, p.z)):
				achou = i
		if achou < 0:
			alvo = {"ok": false, "motivo": "Mire num prédio da cidade para derrubar"}
			_destaque_em(null)
			return
		var o2: Array = Ci.pr[achou]
		var T2: Dictionary = D.cidade.predios[str(o2[0])]
		alvo = {"ok": true, "motivo": "Vai derrubar: %s (metade do material volta)" % T2.nome, "tipo": "cla", "dados": {"acao": "cidadeTirar", "i": achou}}
		var R2 := _ret_cidade(str(o2[0]), float(o2[1]), float(o2[2]), int(o2[3]))
		_destaque_em(Vector3(R2.get_center().x, _chao_cidade(R2.get_center().x, R2.get_center().y), R2.get_center().y), Vector3(R2.size.x + 0.2, 3.5, R2.size.y + 0.2), Color(1, 0.35, 0.29, 0.35))
		return
	if sel.begins_with("chao:"):
		_mostrar_fantasma("")
		var tp := int(sel.substr(5))
		var c := _celula_chao(p, tp)
		var G := 1.0 if _e_pincel(tp) else _grade_chao()
		var tam := _raio_pincel() * 2.0 if _e_pincel(tp) else G
		var cx := float(B.x) + c.x * G
		var cz := float(B.z) + c.y * G
		var na_terra: bool = Vector2(c.x * G, c.y * G).length() <= (float(Ci.get("raio", 0)) if tp > 0 else _raio_alcance() + 2.0)
		var dentro: bool = na_terra and (tp == 0 or not _agua_no_ret(Rect2(cx, cz, 0, 0)))
		alvo = {"ok": dentro, "motivo": "Arraste o dedo no chão para pintar" if dentro else ("Dentro da água não dá" if na_terra else "Fora da terra da cidade (%d m do centro)" % int(Ci.get("raio", 0))), "tipo": "cla", "dados": {"acao": "cidadeChao", "t": int(sel.substr(5)), "c": [[c.x, c.y]]}}
		_destaque_em(Vector3(cx, _chao_cidade(cx, cz), cz), Vector3(tam, 0.3, tam), Color(0.43, 1.0, 0.54, 0.45) if dentro else Color(1, 0.35, 0.29, 0.45))
		return
	# mirando numa obra que espera material: Entregar (da mochila, depois do Baú do Clã; André 2026-12-18)
	var ao := _predio_na_mira(Ci, p)
	if ao >= 0 and (Ci.pr[ao] as Array).size() > 5 and Ci.pr[ao][5] is Dictionary:
		var oa: Array = Ci.pr[ao]
		var Ta: Dictionary = D.cidade.predios[str(oa[0])]
		_mostrar_fantasma("")
		alvo = {"ok": true, "motivo": Idioma.t("Entregar na obra de %s · falta %s") % [Idioma.frase(str(Ta.nome)), _falta_txt(oa[5])], "tipo": "cla", "dados": {"acao": "cidadeEntregar", "i": ao}}
		var Ra := _ret_cidade(str(oa[0]), float(oa[1]), float(oa[2]), int(oa[3]))
		_destaque_em(Vector3(Ra.get_center().x, _chao_cidade(Ra.get_center().x, Ra.get_center().y), Ra.get_center().y), Vector3(Ra.size.x + 0.2, 3.5, Ra.size.y + 0.2), Color(1.0, 0.85, 0.35, 0.35))
		b_ok.text = Idioma.frase("Entregar")
		return
	var k := sel.substr(4)
	if not D.cidade.predios.has(k):
		b_ok.text = Idioma.frase("Colocar")
		return
	# o que está guardado no martelo volta de graça; sem guardado, é obra NOVA (André 2026-12-23: pôs 4 praças achando que era a mesma)
	b_ok.text = Idioma.frase("Pôr guardado") if _guardados(k) > 0 else Idioma.frase("Construir obra nova")
	var r := 0 if bool(D.cidade.predios[k].get("semGiro", false)) else giro
	var x := roundf(p.x)
	var z := roundf(p.z)
	var mot := motivo_cidade(B, k, x, z, r)
	if mot == "":
		mot = _choca_planta(k, x, z, r)
	alvo = {"ok": mot == "", "motivo": mot, "tipo": "cla", "dados": {"acao": "cidadePor", "t": k, "x": x, "z": z, "r": r}}
	_destaque_em(null)
	if _modelo_cidade(k):
		_mostrar_fantasma("cid:" + k)
		fantasma.position = Vector3(x, _chao_cidade(x, z), z)
		fantasma.rotation.y = r * PI / 2.0
		_pintar_fantasma(alvo.ok)
	else:
		_mostrar_fantasma("")
		var R := _ret_cidade(k, x, z, r)
		_destaque_em(Vector3(x, _chao_cidade(x, z), z), Vector3(R.size.x, 3.0, R.size.y), Color(0.43, 1.0, 0.54, 0.35) if alvo.ok else Color(1, 0.35, 0.29, 0.35))

# por que a muda s não pode ser plantada no quadrado q de 4 m ('' = pode): no meu terreno, ou numa área de plantio
# (area = Fazenda aberta na área). Usado na mira e no plano (fazenda_plano.gd)
func motivo_arvore(q: Vector2i, s: String, area: bool) -> String:
	if m.plantio == null or not m.on():
		return "Plantar árvore só funciona online"
	var T: Dictionary = m.plantio.tipos().get(s, {})
	if m.P.contar("semente_" + s) < 1:
		return "Sem semente de %s (a Rosa vende)" % str(T.get("nome", "")).to_lower()
	var Q: float = m.plantio.Q
	var grande := bool(T.get("grande", false))
	var n := 2 if grande else 1
	var oc: Dictionary = m.plantio._ocupados()
	for di in n:
		for dk in n:
			if oc.has(q + Vector2i(di, dk)):
				return "Já tem árvore nesse quadrado"
	if m.plantio.perto_de_nativa(q, grande): # a mesma regra do servidor (shared/plantio.js)
		return "Perto demais de outra árvore ou pedra"
	# André 2026-12-24 (app 5767): na terra da cidade do clã, pela Fazenda do menu de construir (fora do modo área), dava
	# "Só dá para plantar dentro do seu terreno": só o lote antigo contava. A cidade vale igual à fazenda (plantio.gd tem)
	if area or m.plantio._na_minha_cidade(q):
		if not m.plantio.tem(q):
			return m.plantio.motivo_fora(q)
		for di in n:
			for dk in n:
				if not m.plantio.tem(q + Vector2i(di, dk)):
					return "A árvore antiga precisa de 2 x 2 quadrados livres"
		return ""
	var L = lotes.get(meu)
	var R := Rect2(q.x * Q, q.y * Q, Q * n, Q * n)
	if L == null or _fora_do_lote(R, L.def):
		return "Só dá para plantar dentro do seu terreno"
	for o in L.pecas:
		if _cruza(R, ret_peca(o.k, o.x, o.z, o.r)):
			return "Tem construção nesse quadrado"
	for h in L.horta:
		var ab: PackedStringArray = str(h).split(",")
		if R.has_point(Vector2(float(ab[0]) + 0.5, float(ab[1]) + 0.5)):
			return "Tem horta nesse quadrado"
	return ""

# por que não dá para cortar a árvore plantada id ('' = dá). Usado na seleção de área e no plano (fazenda_plano.gd)
func motivo_cortar(id: String) -> String:
	if m.plantio == null or not m.plantio.arvores.has(id):
		return "Essa árvore já foi cortada"
	var a: Dictionary = m.plantio.arvores[id]
	if int(a.fase) < 2:
		return "Ainda está crescendo: só corta adulta"
	var C: Dictionary = m.P.dados.coleta.arvore
	if m.P.vigor() < float(m.P.custo_vigor(str(C.prof), float(C.vigor))):
		return "Sem vigor: ele volta sozinho com o tempo (cheio a cada 6 h)"
	return ""

# por que a ação da fazenda não pode ser feita no quadrado (i, j) ('' = pode). Usado na mira e no plano (fazenda_plano.gd)
func motivo_fazenda(L: Dictionary, acao: String, i: int, j: int, s: String) -> String:
	var h = L.horta.get("%d,%d" % [i, j])
	var mot := ""
	match acao:
		"arar":
			mot = "Essa terra já está arada" if h != null else motivo_horta(L, i, j)
		"plantar":
			if h == null:
				mot = "Precisa arar a terra primeiro"
			elif h.c != "":
				mot = "Já tem planta aqui"
			elif m.P.contar("semente_" + s) < 1:
				mot = "Sem semente de %s (a Rosa vende)" % str(D.plantas[s].nome).to_lower()
		"regar":
			if h == null:
				mot = "Precisa arar a terra primeiro"
			elif _molhada(h):
				mot = "A terra ainda está molhada"
			elif m.P.contar("regador") > 0 and agua_regador() <= 0:
				mot = "Regador sem água: encha no poço da vila ou na beira de um lago"
		"colher":
			if h == null or h.c == "":
				mot = "Não tem nada plantado aqui"
			elif fase(_crescida(h)) < 4:
				mot = "%s: %d%% crescida%s" % [D.plantas[h.c].nome, int(_crescida(h) * 100), "" if _molhada(h) else " (precisa de água!)"]
		"tirar":
			if h == null:
				mot = "Aqui não tem terra arada"
			elif h.c != "":
				mot = "Colha a planta antes de desfazer a terra"
	if mot == "" and _criar_qual(acao) != "":
		var f := _criar_qual(acao)
		var mc := motivo_criar(f)
		mot = "Precisa de %s: toque em Criar%s" % [str(D.itens[f].nome).to_lower(), "" if mc == "" else " (" + mc.to_lower() + ")"]
	if mot == "" and m.P.vigor() < float(m.P.custo_vigor("faz", float(D.horta.vigor))) and acao != "tirar":
		mot = "Sem vigor: ele volta sozinho com o tempo (cheio a cada 6 h) ou durma na cama"
	return mot

func _mostrar_fantasma(k: String) -> void:
	if k == _fantasma_k:
		return
	if fantasma:
		fantasma.queue_free()
		fantasma = null
	_fantasma_k = k
	if k == "":
		return
	fantasma = _copia(k)
	_fantasma_cor = -1
	add_child(fantasma)
	for mi in fantasma.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if k.begins_with("cid:"):
		_seta_frente(fantasma)

# André 2026-12-19 ("uma setinha identificando qual é a frente... enquanto ela está verde"): seta amarela no chão diante
# da porta do prédio da cidade (os modelos olham para +z, shared/vilas.js), gira junto com o fantasma
func _seta_frente(f: Node3D) -> void:
	var caixa := AABB()
	var tem := false
	var inv := f.global_transform.affine_inverse()
	for mi: MeshInstance3D in f.find_children("*", "MeshInstance3D", true, false):
		var bb: AABB = (inv * mi.global_transform) * mi.get_aabb()
		caixa = bb if not tem else caixa.merge(bb)
		tem = true
	var z0: float = (caixa.end.z if tem else 2.0) + 0.35
	var am := ImmediateMesh.new()
	am.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
	var pts := [Vector3(-0.35, 0, 0), Vector3(0.35, 0, 0), Vector3(0.35, 0, 1.1), Vector3(-0.35, 0, 1.1), # haste
		Vector3(-0.95, 0, 1.1), Vector3(0.95, 0, 1.1), Vector3(0, 0, 2.2)] # ponta
	for i in [0, 1, 2, 0, 2, 3, 4, 5, 6]:
		am.surface_add_vertex(pts[i] * 1.5 + Vector3(0, 0.12, z0))
	am.surface_end()
	var seta := MeshInstance3D.new()
	seta.name = "SetaFrente"
	seta.mesh = am
	var mt := StandardMaterial3D.new()
	mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mt.albedo_color = Color(1.0, 0.85, 0.2, 0.95)
	mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mt.cull_mode = BaseMaterial3D.CULL_DISABLED
	mt.no_depth_test = true # aparece mesmo com a grama ou o chão um pouco acima
	mt.render_priority = 3
	seta.material_override = mt
	seta.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	f.add_child(seta)

var _fantasma_cor := -1 # FPS: a cor do fantasma (1 pode, 0 não) só se repinta quando muda
func _pintar_fantasma(ok: bool) -> void:
	if int(ok) == _fantasma_cor:
		return
	_fantasma_cor = int(ok)
	var mt := _mat_ok if ok else _mat_nao
	for mi in fantasma.find_children("*", "MeshInstance3D", true, false):
		if mi.name != "SetaFrente":
			mi.material_override = mt

func _destaque_em(pos, tam := Vector3.ONE, cor := Color.WHITE) -> void:
	if _destaque == null:
		_destaque = MeshInstance3D.new()
		_destaque.mesh = BoxMesh.new()
		_destaque.material_override = _mat_fantasma(cor)
		_destaque.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_destaque)
	if pos == null:
		_destaque.visible = false
		return
	_destaque.visible = true
	_destaque.position = pos + Vector3(0, tam.y / 2.0, 0)
	(_destaque.mesh as BoxMesh).size = tam
	(_destaque.material_override as StandardMaterial3D).albedo_color = cor

# _do_toque: veio do toque no chão (marca ou desmarca). O botão Marcar só marca (André 2026-11-18, versão 2613: tocava no
# quadrado, marcava, depois apertava Marcar e desmarcava sem querer)
var _do_toque := false
func colocar() -> void:
	if alvo.get("ok", false) and alvo.has("pegar"): # mover prédio: pegou; agora a sombra dele vai com a mira
		_movendo = int(alvo.pegar)
		if _movendo >= 0:
			var op: Array = _cidade_minha().get("pr", [])[_movendo]
			giro = int(op[3])
		_atualizar_mira()
		return
	if not alvo.get("ok", false):
		m.hud.aviso(str(alvo.get("motivo", "")))
		m.sons.tocar("dash", -12.0)
		return
	if alvo.tipo == "horta" and plano and plano.planeja(str(alvo.dados.acao)): # só marca; o Salvar faz tudo
		if not _do_toque and plano.marcado(alvo.dados):
			m.hud.aviso("Já está marcado · para desmarcar, toque no quadrado")
			return
		plano.alternar(alvo.dados)
		_montar_itens()
		_atualizar_mira()
		return
	if m.montaria != null: # montado no lobo: desce sozinho e faz (André 2026-11-13; o servidor também desce)
		m.montar_lobo(false)
	if str(alvo.tipo) == "cla" and str(alvo.dados.get("acao", "")) == "cidadePor" and _guardados(str(alvo.dados.t)) <= 0 and _ja_tem_tipo(str(alvo.dados.t)):
		# André 2026-12-23: sem nenhum guardado deste tipo e a cidade já tem um, pergunta antes de gastar material numa obra nova
		var T: Dictionary = D.cidade.predios[str(alvo.dados.t)]
		var dados_novo: Dictionary = alvo.dados.duplicate(true)
		m.menu.confirmar(Idioma.frase("Construir mais um?"), Idioma.t("Você não tem mais nenhum %s guardado. Quer construir um novo? Custa %s.") % [Idioma.frase(str(T.nome)).to_lower(), custo_cidade_txt(T.custo)], Idioma.frase("Construir"), func(): _planejar(dados_novo))
		return
	if str(alvo.tipo) == "cla" and str(alvo.dados.get("acao", "")) in PLANTA:
		_planejar(alvo.dados.duplicate(true))
		if str(alvo.dados.get("acao", "")) in ["cidadeMover", "cidadeForja"]:
			_movendo = -1
		return
	m.rede(str(alvo.tipo), alvo.dados)
	if str(alvo.dados.get("acao", "")) in ["cidadeMover", "cidadeForja"]:
		_movendo = -1

func girar() -> void:
	giro = (giro + 1) % 4

# ---------- a planta da cidade (Salvar) ----------
func _planejar(d: Dictionary) -> void:
	var a := str(d.get("acao", ""))
	if a in SAI_DO_LUGAR: # o mesmo prédio de novo: vale o último
		plano_cid = plano_cid.filter(func(o): return not (str(o.acao) in SAI_DO_LUGAR and o.has("i") and int(o.i) == int(d.get("i", -1))))
	if a == "cidadeForja":
		plano_cid = plano_cid.filter(func(o): return str(o.acao) != "cidadeForja")
	plano_cid.append(d)
	m.sons.tocar("passo", -10.0)
	m.hud.aviso(Idioma.t("Marcado na planta (%d) · toque em Salvar quando terminar") % plano_cid.size())
	_sombras_planta()
	_montar_itens()

# as sombras da planta: o prédio novo e o lugar novo em verde, o que vai sair em vermelho (nada vai ao servidor).
# André 2026-12-19 ("ficasse tudo como se tivesse já modificado... fica aparecendo o lugar antigo e o lugar novo... não
# consigo nem ter noção do como ficou"): o prédio marcado aparece de verdade (sem o verde) e o que sai ou muda de lugar
# some do lugar antigo; o servidor e a cidade de verdade só mudam no Salvar
func _sombras_planta() -> void:
	if _plano_no != null:
		_plano_no.queue_free()
		_plano_no = null
	var vm = m.get("vilas_mundo")
	if plano_cid.is_empty():
		if vm != null:
			vm.esconder_planta([])
		return
	_plano_no = Node3D.new()
	_plano_no.name = "PlantaCidade"
	add_child(_plano_no)
	var Ci := _cidade_minha()
	var prs: Array = Ci.get("pr", [])
	# 2D: os prédios que saem ou mudam de lugar somem do lugar antigo; os que não são de entrar ficam com a caixa
	var tapa := {}
	if vm != null:
		var pts: Array = []
		for o in plano_cid:
			if str(o.acao) in SAI_DO_LUGAR and int(o.get("i", -1)) < prs.size():
				var q: Array = prs[int(o.i)]
				pts.append(Vector2(float(q[1]), float(q[2])))
				# os bancos e os lampiões da praça também saem do lugar velho (André 2026-12-19: "a pracinha também... duplicando")
				var Tq: Dictionary = D.cidade.predios.get(str(q[0]), {})
				var bq := Basis(Vector3.UP, float(int(q[3]) & 3) * PI / 2.0)
				var Dq: Dictionary = Tq.get("dentro", {}) if Tq.get("dentro") is Dictionary else {}
				for e in Tq.get("bancos", []) + Tq.get("enfeites", []) + Dq.get("moveis", []) + Dq.get("fora", []):
					var v: Vector3 = bq * Vector3(float(e[1]), 0.0, float(e[2]))
					pts.append(Vector2(float(q[1]) + v.x, float(q[2]) + v.z))
		for p in vm.esconder_planta(pts):
			tapa[p] = true
	for o in plano_cid:
		var a := str(o.acao)
		if a == "cidadePor" or a == "cidadeMover":
			var k := str(o.get("t", "")) if a == "cidadePor" else (str(prs[int(o.i)][0]) if int(o.get("i", -1)) < prs.size() else "")
			if k == "" or not D.cidade.predios.has(k) or not _modelo_cidade(k):
				continue
			var g: Node3D = _copia("cid:" + k)
			_plano_no.add_child(g)
			g.position = Vector3(float(o.x), _chao_cidade(float(o.x), float(o.z)), float(o.z))
			g.rotation.y = int(o.get("r", 0)) * PI / 2.0
			for mi in g.find_children("*", "MeshInstance3D", true, false):
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if a in SAI_DO_LUGAR and int(o.get("i", -1)) < prs.size():
			var p: Array = prs[int(o.i)]
			if not tapa.has(Vector2(float(p[1]), float(p[2]))):
				continue # já sumiu do lugar antigo
			var R := _ret_cidade(str(p[0]), float(p[1]), float(p[2]), int(p[3]))
			var cx := R.get_center()
			var cx_y := _chao_cidade(cx.x, cx.y)
			var mi2 := MeshInstance3D.new()
			var bm := BoxMesh.new()
			bm.size = Vector3(R.size.x + 0.2, 0.3 if a == "cidadeMover" else 4.0, R.size.y + 0.2)
			mi2.mesh = bm
			mi2.material_override = _mat_nao if a == "cidadeTirar" else _mat_fantasma(Color(0.4, 0.75, 1.0, 0.35))
			mi2.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi2.position = Vector3(cx.x, cx_y + bm.size.y / 2.0, cx.y)
			_plano_no.add_child(mi2)

# o prédio marcado na planta (novo ou no lugar novo) também ocupa o chão: o próximo não cai em cima dele
func _choca_planta(k: String, x: float, z: float, r: int, sem := -1) -> String:
	var R := _ret_cidade(k, x, z, r)
	var prs: Array = _cidade_minha().get("pr", [])
	for o in plano_cid:
		var a := str(o.acao)
		if a != "cidadePor" and a != "cidadeMover":
			continue
		if a == "cidadeMover" and int(o.get("i", -1)) == sem:
			continue
		var t := str(o.get("t", "")) if a == "cidadePor" else (str(prs[int(o.i)][0]) if int(o.get("i", -1)) < prs.size() else "")
		if t != "" and D.cidade.predios.has(t) and R.intersects(_ret_cidade(t, float(o.x), float(o.z), int(o.get("r", 0))).grow(1.0)):
			return "Em cima de outro prédio marcado na planta"
	return ""

# quantos prédios do tipo k estão guardados (cid.gd do servidor), contando a planta: guardar soma, pôr desse tipo gasta um
# a cidade (ou a planta ainda sem Salvar) já tem um prédio deste tipo?
func _ja_tem_tipo(k: String) -> bool:
	for o in _cidade_minha().get("pr", []):
		if str(o[0]) == k:
			return true
	for o in plano_cid:
		if str(o.acao) == "cidadePor" and str(o.get("t", "")) == k:
			return true
	return false

func _guardados(k: String) -> int:
	var Ci := _cidade_minha()
	var gd = Ci.get("gd", {})
	var n := int(gd.get(k, 0)) if gd is Dictionary else 0
	var prs: Array = Ci.get("pr", [])
	for o in plano_cid:
		if str(o.acao) == "cidadeGuardar" and int(o.get("i", -1)) < prs.size() and str(prs[int(o.i)][0]) == k:
			n += 1
		elif str(o.acao) == "cidadePor" and str(o.get("t", "")) == k:
			n -= 1
	return maxi(n, 0)

# Resetar a cidade (André 2026-12-21: "tudo que está na minha cidade vai para o meu inventário... não perco nada"): pergunta
# antes, porque desfaz o arranjo de agora. A planta que estava marcada é desfeita junto
func perguntar_resetar() -> void:
	var Ci := _cidade_minha()
	if Ci.is_empty():
		return
	var n := 0
	for o in Ci.get("pr", []):
		if not bool(D.cidade.predios.get(str(o[0]), {}).get("fixo", false)):
			n += 1
	if n == 0:
		m.hud.aviso(Idioma.frase("A cidade não tem prédio para guardar"))
		return
	m.menu.confirmar(Idioma.frase("Resetar a cidade"), Idioma.t("Os %d prédios saem da cidade e ficam guardados aqui no martelo, como estão, para você pôr de novo sem custo. Fica só a Casa do Governador (o Armazém e a forja também voltam ao martelo e as ruas pintadas são apagadas). Só dá para resetar de 10 em 10 minutos.") % n, Idioma.frase("Resetar"), _resetar_ja, true)

func _resetar_ja() -> void:
	if not plano_cid.is_empty():
		descartar_planta()
	m.rede("cla", {"acao": "cidadeResetar"})

# Salvar: tudo de uma vez (o servidor aplica na ordem e remonta a cidade uma vez só)
func salvar_planta() -> void:
	if plano_cid.is_empty():
		return
	var lote := plano_cid.duplicate(true)
	plano_cid.clear()
	var porvez := 120
	while not lote.is_empty():
		m.rede("cla", {"acao": "cidadeLote", "l": lote.slice(0, porvez)})
		lote = lote.slice(porvez)
	m.hud.aviso(Idioma.frase("Salvando a cidade... espere um pouco"))
	m.sons.tocar("moedas", -6.0)
	_sombras_planta()
	if ativo:
		_montar_itens()

func descartar_planta() -> void:
	plano_cid.clear()
	_sombras_planta()
	var k := str(m.base_cla.meu) if m.base_cla else ""
	if m.base_cla:
		m.base_cla.chao_local.clear()
		if k != "":
			m.base_cla.refazer_chao(k)
	m.hud.aviso(Idioma.frase("Planta desfeita"))
	_montar_itens()

# ---------- comprar o terreno: toque num canto e arraste até o outro (o preço aparece na hora) ----------
func perguntar_compra() -> void:
	if not m.on():
		m.hud.aviso("Comprar terreno só funciona online (fica guardado no servidor)")
		return
	if meu != "":
		m.hud.aviso("Você já tem um terreno")
		return
	if m.trabalho.coletando != null:
		m.trabalho.parar(true)
	sair()
	comprando = true
	_canto_a = null
	_canto_b = null
	_ret = {}
	mira = m.heroi.position
	_foco_ok = false
	_abrir_tela_compra()

func sair_compra() -> void:
	if not comprando:
		return
	comprando = false
	painel_compra.visible = false
	for n in [_ret_no, _outros_no, _ret_txt, _mira_no]:
		if n:
			n.visible = false
	_mostrar_alcas(false)
	_soltar_camera()
	m.cam.sair_livre()

# fase 0 = encostou o dedo (primeiro canto), 1 = arrastando, 2 = soltou
func arrasto(pos: Vector2, fase_: int) -> void:
	if _pinta_ok():
		_arrasto_chao(pos, fase_)
		return
	if _area_ok():
		_arrasto_area(pos, fase_)
		return
	if not comprando or (fase_ == 0 and cobre(pos)):
		return
	var p = _chao_na_tela(pos)
	if p == null:
		return
	var c := Vector2i(floori(p.x), floori(p.z))
	if fase_ == 0 and not _ret.is_empty():
		# mudar o tamanho: encostou perto de um canto, o canto oposto fica parado e este acompanha o dedo
		var perto := 1e9
		for cx in [float(_ret.x0), float(_ret.x1)]:
			for cz in [float(_ret.z0), float(_ret.z1)]:
				var dd := Vector2(p.x - cx, p.z - cz).length()
				if dd < perto and dd <= 4.0: # a alça do canto se pega pela tela (pega_arrasto); de longe o dedo fica a uns metros
					perto = dd
					var ox: int = int(_ret.x1) - 1 if cx == float(_ret.x0) else int(_ret.x0)
					var oz: int = int(_ret.z1) - 1 if cz == float(_ret.z0) else int(_ret.z0)
					_canto_a = Vector2i(ox, oz)
		if perto < 1e9:
			_canto_b = c
			_ret = _ima({"x0": mini(_canto_a.x, _canto_b.x), "z0": mini(_canto_a.y, _canto_b.y), "x1": maxi(_canto_a.x, _canto_b.x) + 1, "z1": maxi(_canto_a.y, _canto_b.y) + 1})
			_atualizar_compra()
			return
	if fase_ == 0 or _canto_a == null:
		_canto_a = c
	_canto_b = c
	_ret = _ima({"x0": mini(_canto_a.x, _canto_b.x), "z0": mini(_canto_a.y, _canto_b.y), "x1": maxi(_canto_a.x, _canto_b.x) + 1, "z1": maxi(_canto_a.y, _canto_b.y) + 1})
	_atualizar_compra()

# ---------- selecionar área na fazenda (André 2026-11-22): arrastar um retângulo marca todos os quadrados de uma vez ----------
# Botão "Área" na aba Fazenda: ligado, o dedo na tela arrasta o retângulo (a câmera só gira com ele desligado). Ao soltar, cada
# quadrado entra no plano pelas MESMAS regras do toque (sementes, vigor, água do regador, terra arada...); os que não dá
# ficam de fora e o aviso diz quantos e por quê. Depois é só Salvar, como antes.
const VEL_GIRO := 420.0 # px/s de giro da câmera com o botão apertado (como arrastar o dedo)
const AREA_MAX := 400 # quadrados por retângulo (20 x 20 m)
var modo_area := false
var _area_a = null # Vector2i do primeiro canto
var _area_b = null

func _area_ok() -> bool:
	# André 2026-11-22: sem botões Marcar/Área; na Fazenda, com arar/plantar/regar/colher/muda escolhido, o dedo no chão
	# sempre arrasta a área (toque simples marca ou desmarca um quadrado). A câmera gira em outras abas ou com Desfazer.
	return ativo and aba == "fazenda" and plano != null and plano.planeja(sel)

func alternar_area() -> void:
	modo_area = not modo_area
	_area_a = null
	_area_b = null
	if not modo_area:
		_atualizar_mira()
	else:
		_destaque_em(null)
		m.hud.aviso("Área ligada: arraste o dedo no chão para marcar vários quadrados. Desligue para girar a câmera")
	_montar_itens()

func _area_lado() -> float:
	return (m.plantio.Q if m.plantio else 4.0) if sel == "arvore" else 1.0

func _arrasto_area(pos: Vector2, fase_: int) -> void:
	if fase_ == 0 and cobre(pos):
		return
	var p = _chao_na_tela(pos)
	if p == null:
		if fase_ == 2:
			_area_a = null
		return
	var Q := _area_lado()
	var c := Vector2i(floori(p.x / Q), floori(p.z / Q))
	if fase_ == 0 or _area_a == null:
		_area_a = c
	_area_b = c
	if fase_ == 2:
		_aplicar_area()
		_area_a = null
		_area_b = null
		_montar_itens()
		_atualizar_mira()
		return
	var R := _area_ret()
	var n: int = int(R.size.x) * int(R.size.y)
	var cor := Color(0.43, 1.0, 0.54, 0.45) if n <= AREA_MAX else Color(1, 0.35, 0.29, 0.45)
	var Qm := _area_lado()
	var cx: float = (R.position.x + R.size.x / 2.0) * Qm
	var cz: float = (R.position.y + R.size.y / 2.0) * Qm
	# a caixa da prévia fica acima do ponto mais alto da área (em ladeira ou terra arada ela sumia dentro do chão)
	var topo: float = m.terreno.altura(cx, cz)
	var x0: float = R.position.x * Qm
	var z0: float = R.position.y * Qm
	for pt in [Vector2(x0, z0), Vector2(x0 + R.size.x * Qm, z0), Vector2(x0, z0 + R.size.y * Qm), Vector2(x0 + R.size.x * Qm, z0 + R.size.y * Qm)]:
		topo = maxf(topo, m.terreno.altura(pt.x, pt.y))
	_destaque_em(Vector3(cx, topo, cz), Vector3(R.size.x * Qm, 0.3, R.size.y * Qm), cor)
	txt_motivo.text = Idioma.frase("%d quadrados na área · solte para marcar" % n if n <= AREA_MAX else "Área grande demais (máximo %d quadrados)" % AREA_MAX)

# retângulo em quadrados (posição e tamanho inteiros, no mínimo 1 x 1)
func _area_ret() -> Rect2i:
	var x0: int = mini(_area_a.x, _area_b.x)
	var z0: int = mini(_area_a.y, _area_b.y)
	return Rect2i(x0, z0, absi(_area_a.x - _area_b.x) + 1, absi(_area_a.y - _area_b.y) + 1)

# colher árvore por área: toda árvore plantada adulta com o tronco dentro do retângulo (mais 0,75 m de folga, para um toque
# simples pegar a árvore do quadrado) entra no plano; árvore já marcada num toque simples é desmarcada
func _aplicar_area_cortar(R: Rect2i, L) -> void:
	if m.plantio == null:
		return
	var rf := Rect2(Vector2(R.position), Vector2(R.size)).grow(0.75)
	var ids: Array = []
	for id in m.plantio.arvores:
		var o: Dictionary = m.plantio.arvores[id].o
		if rf.has_point(Vector2(o.pos.x, o.pos.z)):
			ids.append(str(id))
	var tap: bool = R.size.x == 1 and R.size.y == 1
	var novos := 0
	var ja := 0
	var fora := 0
	var parou := ""
	var ult := ""
	for id in ids:
		var o: Dictionary = m.plantio.arvores[id].o
		var dados := {"acao": "cortar", "c": "c:" + id, "id": id, "x": o.pos.x, "z": o.pos.z}
		if plano.marcado(dados):
			if tap:
				plano.alternar(dados)
				return
			ja += 1
			continue
		var mot := motivo_cortar(id)
		if mot == "":
			mot = plano.motivo_marcar(L if L != null else {}, dados, "")
		if mot != "":
			ult = mot
			if mot.begins_with("Sem vigor"):
				parou = mot
				break
			fora += 1
			continue
		plano.marcar(dados)
		novos += 1
	m.sons.tocar("passo", -10.0)
	if ids.is_empty():
		m.hud.aviso("Nenhuma árvore plantada nessa área")
		return
	var txt := "%d árvores marcadas" % novos
	if ja > 0:
		txt += " (%d já estavam)" % ja
	if parou != "":
		txt += " · parou: " + parou
	elif fora > 0:
		txt += " · %d de fora: %s" % [fora, ult.to_lower()]
	m.hud.aviso(txt)

func _aplicar_area() -> void:
	var R := _area_ret()
	if R.size.x * R.size.y > AREA_MAX:
		m.hud.aviso("Área grande demais: no máximo %d quadrados de uma vez" % AREA_MAX)
		return
	var L = lotes.get(meu)
	if L == null:
		L = {}
	if sel == "cortar":
		_aplicar_area_cortar(R, L)
		return
	if R.size.x == 1 and R.size.y == 1: # toque simples: marca ou desmarca um quadrado, como antes
		var d1: Dictionary
		var mot1 := ""
		if sel == "arvore":
			d1 = {"acao": "arvore", "c": "a:%d,%d" % [R.position.x, R.position.y], "s": arvore, "i": R.position.x, "k": R.position.y, "area": na_area}
			mot1 = motivo_arvore(R.position, arvore, na_area)
		else:
			d1 = {"acao": sel, "c": "%d,%d" % [R.position.x, R.position.y]}
			if sel == "plantar":
				d1.s = semente
			mot1 = motivo_fazenda(L, sel, R.position.x, R.position.y, semente) if not L.is_empty() else "Só dá para plantar dentro do seu terreno"
		mot1 = plano.motivo_marcar(L, d1, mot1)
		if mot1 != "":
			m.hud.aviso(mot1)
			m.sons.tocar("dash", -12.0)
		else:
			plano.alternar(d1)
		return
	var novos := 0
	var ja := 0
	var fora := 0
	var motivos := {} # motivo -> quantos
	var parou := ""
	for i in range(R.position.x, R.end.x):
		for j in range(R.position.y, R.end.y):
			var dados: Dictionary
			var mot := ""
			if sel == "arvore":
				dados = {"acao": "arvore", "c": "a:%d,%d" % [i, j], "s": arvore, "i": i, "k": j, "area": na_area}
				mot = motivo_arvore(Vector2i(i, j), arvore, na_area)
			else:
				dados = {"acao": sel, "c": "%d,%d" % [i, j]}
				if sel == "plantar":
					dados.s = semente
				mot = motivo_fazenda(L, sel, i, j, semente) if not L.is_empty() else "Só dá para plantar dentro do seu terreno"
			if plano.marcado(dados):
				ja += 1
				continue
			mot = plano.motivo_marcar(L, dados, mot)
			if mot != "":
				if mot.begins_with("Sem vigor") or mot.begins_with("As sementes") or mot.begins_with("A água do regador"):
					parou = mot # acabou o recurso: nada mais cabe no plano
					break
				motivos[mot] = int(motivos.get(mot, 0)) + 1
				fora += 1
				continue
			plano.marcar(dados)
			novos += 1
		if parou != "":
			break
	m.sons.tocar("passo", -10.0)
	var txt := "%d marcados" % novos
	if ja > 0:
		txt += " (%d já estavam)" % ja
	if parou != "":
		txt += " · parou: " + parou
	elif fora > 0:
		var top := ""
		var mx := 0
		for k in motivos:
			if int(motivos[k]) > mx:
				mx = int(motivos[k])
				top = k
		txt += " · %d de fora: %s" % [fora, top.to_lower()]
	m.hud.aviso(txt)

func _abrir_tela_compra() -> void:
	_alt.clear()
	_chave_compra = ""
	painel_compra.visible = true
	_desenhar_outros()
	_atualizar_compra()
	m.hud.aviso("Joystick: anda com a câmera · arraste a tela: gira · dois dedos: zoom")

# botão da barra: na compra apaga o marcado (marca de novo)
func recomecar() -> void:
	_canto_a = null
	_canto_b = null
	_ret = {}
	_atualizar_compra()

func _atualizar_compra() -> void:
	var ouro := int(m.P.prog.get("ouro", 0))
	var chave := "%s|%d|%d" % [str(_ret), ouro, lotes.size()]
	if chave == _chave_compra:
		return # nada mudou: não repinta (antes era todo quadro)
	_chave_compra = chave
	b_recomecar.set_meta("pt", "Marcar de novo") # o texto em português (o Idioma traduz e troca de novo ao mudar o idioma)
	b_recomecar.text = Idioma.frase(str(b_recomecar.get_meta("pt")))
	b_recomecar.disabled = _ret.is_empty()
	txt_compra_tit.text = Idioma.frase("Comprar terreno")
	b_comprar.set_meta("pt", "Comprar") # o texto em português (o Idioma traduz e troca de novo ao mudar o idioma)
	b_comprar.text = Idioma.frase(str(b_comprar.get_meta("pt")))
	if _ret.is_empty():
		_mostrar_alcas(false)
		txt_compra.text = "1. Encoste o dedo no chão e arraste para marcar o terreno"
		txt_compra.add_theme_color_override("font_color", Menu.TEXTO)
		txt_compra_info.text = Idioma.t("%d de ouro por bloco de 1 x 1 m · lados de %d a %d m · você tem %d de ouro") % [int(D.lote.precoBloco), int(D.lote.ladoMin), int(D.lote.ladoMax), ouro]
		b_comprar.disabled = true
		if _ret_no:
			_ret_no.visible = false
			_ret_txt.visible = false
		return
	var w: int = int(_ret.x1) - int(_ret.x0)
	var d: int = int(_ret.z1) - int(_ret.z0)
	var preco := preco_terreno(_ret)
	_ret_motivo = motivo_terreno(_ret)
	if _ret_motivo == "" and ouro < preco:
		_ret_motivo = "Faltam %d de ouro" % (preco - ouro)
	var ok := _ret_motivo == ""
	txt_compra.text = Idioma.t("%d x %d m = %d blocos · %d de ouro") % [w, d, w * d, preco]
	txt_compra.add_theme_color_override("font_color", Menu.OURO_CLARO if ok else Color("ffb3a3"))
	txt_compra_info.text = Idioma.frase(("2. Ajuste: toque no + ou - de um lado (1 m) ou arraste um canto dourado · 3. Comprar · você tem %d de ouro" % ouro) if ok else _ret_motivo)
	b_comprar.disabled = not ok
	_pintar_marcado(ok, "%d x %d m\n%d de ouro" % [w, d, preco])

# chão pintado: verde (dá) ou vermelho (não dá), quadriculado de 1 m, com o tamanho e o preço em cima
func _pintar_marcado(ok: bool, texto: String) -> void:
	if _ret_no == null:
		_ret_no = MeshInstance3D.new()
		_ret_no.mesh = ImmediateMesh.new()
		_ret_no.material_override = _mat_chao(Color(1, 1, 1, 1))
		_ret_no.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_ret_no)
		_ret_txt = Label3D.new()
		_ret_txt.font = m.fonte_nome()
		_ret_txt.font_size = 40
		_ret_txt.pixel_size = 0.0011
		_ret_txt.outline_size = 10
		_ret_txt.outline_modulate = Color(0.08, 0.06, 0.04)
		_ret_txt.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		_ret_txt.no_depth_test = true
		_ret_txt.fixed_size = true # mesmo tamanho na tela de perto e de longe (~20 px)
		add_child(_ret_txt)
	var im: ImmediateMesh = _ret_no.mesh
	im.clear_surfaces()
	var cor := Color(0.45, 0.95, 0.5, 0.3) if ok else Color(1.0, 0.4, 0.32, 0.32)
	_pintar_ret(im, _ret, cor, Color(cor, 0.95))
	_ret_no.visible = true
	var cx: float = (float(_ret.x0) + float(_ret.x1)) / 2.0
	var cz: float = (float(_ret.z0) + float(_ret.z1)) / 2.0
	_ret_txt.position = Vector3(cx, m.terreno.altura(cx, cz) + 1.4, cz)
	_ret_txt.text = Idioma.frase(texto)
	_ret_txt.modulate = Color("fff1c8") if ok else Color("ffb3a3")
	_ret_txt.visible = true
	_por_alcas()

# ---------- alças da expansão: + e - no meio de cada lado, cantos dourados para arrastar ----------
# lado: 0 = x0 (oeste), 1 = x1 (leste), 2 = z0, 3 = z1
func _crescer(lado: int, n: int) -> void:
	if _ret.is_empty():
		return
	var r := _ret.duplicate()
	match lado:
		0: r.x0 = float(r.x0) - n
		1: r.x1 = float(r.x1) + n
		2: r.z0 = float(r.z0) - n
		3: r.z1 = float(r.z1) + n
	if float(r.x1) - float(r.x0) < 1.0 or float(r.z1) - float(r.z0) < 1.0:
		return
	_ret = r
	m.sons.tocar("dash", -14.0)
	_atualizar_compra()

func _nova_alca(tipo: String, lado: int) -> Dictionary:
	var raiz := Node3D.new()
	var disco := MeshInstance3D.new()
	var cil := CylinderMesh.new()
	cil.top_radius = 0.45 if tipo != "canto" else 0.3
	cil.bottom_radius = cil.top_radius
	cil.height = 0.06
	cil.radial_segments = 20
	disco.mesh = cil
	var mt := StandardMaterial3D.new()
	mt.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mt.albedo_color = {"canto": Color(1.0, 0.82, 0.35), "mais": Color(0.36, 0.78, 0.4), "menos": Color(0.85, 0.42, 0.32)}[tipo]
	mt.no_depth_test = true
	mt.render_priority = 3
	disco.material_override = mt
	disco.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	raiz.add_child(disco)
	if tipo != "canto":
		var t := Label3D.new()
		t.font = m.fonte_nome()
		t.text = "+" if tipo == "mais" else "-"
		t.font_size = 110
		t.pixel_size = 0.0011
		t.outline_size = 18
		t.outline_modulate = Color(0.08, 0.06, 0.04)
		t.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		t.no_depth_test = true
		t.fixed_size = true
		t.render_priority = 6 # por cima do disco
		t.outline_render_priority = 5
		t.position = Vector3(0, 0.08, 0)
		raiz.add_child(t)
	else: # poste baixo no canto: dá para ver que se pega ali
		var poste := MeshInstance3D.new()
		var pm := CylinderMesh.new()
		pm.top_radius = 0.06
		pm.bottom_radius = 0.08
		pm.height = 0.7
		poste.mesh = pm
		poste.material_override = mt
		poste.position = Vector3(0, 0.35, 0)
		poste.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		raiz.add_child(poste)
	add_child(raiz)
	return {"no": raiz, "tipo": tipo, "lado": lado}

func _mostrar_alcas(v: bool) -> void:
	for a in _alcas:
		a.no.visible = v

func _por_alcas() -> void:
	if _alcas.is_empty():
		for i in 4:
			_alcas.append(_nova_alca("canto", i))
		for i in 4:
			_alcas.append(_nova_alca("mais", i))
			_alcas.append(_nova_alca("menos", i))
	var x0 := float(_ret.x0)
	var x1 := float(_ret.x1)
	var z0 := float(_ret.z0)
	var z1 := float(_ret.z1)
	var cx := (x0 + x1) / 2.0
	var cz := (z0 + z1) / 2.0
	var meio := [Vector2(x0, cz), Vector2(x1, cz), Vector2(cx, z0), Vector2(cx, z1)]
	var fora := [Vector2(-1, 0), Vector2(1, 0), Vector2(0, -1), Vector2(0, 1)]
	var cantos := [Vector2(x0, z0), Vector2(x1, z0), Vector2(x1, z1), Vector2(x0, z1)]
	for a in _alcas:
		var p: Vector2
		if a.tipo == "canto":
			p = cantos[a.lado]
		else:
			p = meio[a.lado] + fora[a.lado] * (0.9 if a.tipo == "mais" else -0.9)
		a.no.position = Vector3(p.x, _alt_em(p.x, p.y), p.y)
		a.no.visible = true

# a alça mais perto do dedo na tela (até 64 px), ou null
func _alca_na_tela(pos: Vector2, tipos: Array):
	if m.camera == null:
		return null
	var melhor = null
	var perto := 64.0
	for a in _alcas:
		if not a.no.visible or not (a.tipo in tipos):
			continue
		var w: Vector3 = a.no.global_position + Vector3(0, 0.2 if a.tipo == "canto" else 0.08, 0)
		if m.camera.is_position_behind(w):
			continue
		var dd: float = m.camera.unproject_position(w).distance_to(pos)
		if dd < perto:
			perto = dd
			melhor = a
	return melhor

# o hud pergunta: este dedo marca/arrasta o terreno (true) ou é da câmera (false)?
# Sem nada marcado: marca. Com o terreno marcado: só o canto dourado arrasta; o resto gira a câmera (o + e o - são toque).
func pega_arrasto(pos: Vector2) -> bool:
	if _area_ok(): # modo Área da fazenda: o dedo arrasta o retângulo (a câmera só gira com o modo desligado)
		return true
	if _pinta_ok(): # pintando o chão da cidade: o dedo pinta (a câmera gira com outro item escolhido)
		return not cobre(pos)
	if not comprando:
		return false
	if _ret.is_empty():
		return true
	return _alca_na_tela(pos, ["canto"]) != null

# terrenos que já têm dono, em vermelho fraco (só enquanto se escolhe)
func _desenhar_outros() -> void:
	if _outros_no == null:
		_outros_no = MeshInstance3D.new()
		_outros_no.mesh = ImmediateMesh.new()
		_outros_no.material_override = _mat_chao(Color(1, 1, 1, 1))
		_outros_no.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_outros_no)
	var im: ImmediateMesh = _outros_no.mesh
	im.clear_surfaces()
	var algum := false
	for id in lotes:
		if lotes[id].dono != null:
			_pintar_ret(im, lotes[id].def, Color(0.75, 0.3, 0.25, 0.16), Color(0.95, 0.45, 0.35, 0.8))
			algum = true
	_outros_no.visible = algum

func comprar() -> void:
	if _ret.is_empty() or _ret_motivo != "":
		m.hud.aviso(_ret_motivo if _ret_motivo != "" else "Marque o terreno primeiro")
		return
	m.rede("lote", {"x0": int(_ret.x0), "z0": int(_ret.z0), "x1": int(_ret.x1), "z1": int(_ret.z1)})

# ---------- tela: barra de itens embaixo, no meio (como a do Quimera); o joystick à esquerda continua livre ----------
func cobre(p: Vector2) -> bool:
	for pn in [painel, painel_acoes, painel_compra, painel_bau, painel_forno, painel_qtd, painel_fab]:
		if pn != null and pn.visible and pn.get_global_rect().grow(6).has_point(p):
			return true
	return false

# algum botão da construção (Pegar, Girar, Ver 3D, Salvar...) em p? O minimapa não abre por baixo dele (André 2026-12-19:
# "mesmo o botão sobrepondo o mapa, quando eu aperto em pegar, tá abrindo o mapa")
func botao_em(p: Vector2) -> bool:
	if not ativo or tela == null:
		return false
	for b in tela.find_children("*", "BaseButton", true, false):
		if b.is_visible_in_tree() and b.get_global_rect().has_point(p):
			return true
	return false

func _botao(t: String, fn: Callable, ativo_ := false, tam := 15) -> Button:
	var b := Button.new()
	b.set_meta("pt", t) # o texto em português (o Idioma traduz e troca de novo ao mudar o idioma)
	b.text = Idioma.frase(str(b.get_meta("pt")))
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", tam)
	b.custom_minimum_size = Vector2(0, 40)
	Menu.estilo_botao(b, ativo_)
	b.pressed.connect(fn)
	return b

func _barra_embaixo() -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", Menu.caixa(Color(Menu.FUNDO, 0.93), Menu.OURO.darkened(0.25), 2, 10, 10))
	p.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	p.grow_horizontal = Control.GROW_DIRECTION_BOTH
	p.grow_vertical = Control.GROW_DIRECTION_BEGIN
	p.offset_bottom = -12
	p.visible = false
	tela.add_child(p)
	return p

func _montar_tela() -> void:
	tela = CanvasLayer.new()
	tela.layer = 6
	add_child(tela)
	# modo construção (2026-11-05, André: letras maiores e mais fácil no celular): embaixo, as abas grandes, o nome
	# e o custo do que está escolhido, o aviso (verde pode / vermelho não pode) e os quadrados com nome embaixo;
	# à direita, os botões grandes: Colocar, Criar, Girar e Sair
	painel = _barra_embaixo()
	painel.offset_left = -8
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 4)
	painel.add_child(col)
	linha_abas = HBoxContainer.new()
	linha_abas.add_theme_constant_override("separation", 6)
	col.add_child(linha_abas)
	for k in ["casa", "moveis", "cidade", "ruas", "fazenda"]: # sem a aba Clã (André 2026-12-19: "queria apagar essa barra clã"; a forja muda pelo Mover da aba Cidade)
		var b := _botao({"casa": "Casa", "moveis": "Móveis", "cidade": "Cidade", "ruas": "Ruas", "fazenda": "Fazenda"}[k], func(): trocar_aba(k), k == aba, 19)
		b.custom_minimum_size = Vector2(100, 42)
		_botoes_abas[k] = b
		linha_abas.add_child(b)
	# barra mais enxuta (André 2026-11-18: "a barra é gigantesca, o campo de plantação fica curto"; os botões ficam do
	# mesmo tamanho): o texto ao lado das abas quebra em até duas linhas na altura das abas (antes esticava a barra
	# para a direita e era cortado), e o nome com o aviso (verde pode / vermelho não pode) dividem uma linha só
	var pc := Menu.rotulo("", 15, Menu.APAGADO)
	pc.name = "pecas"
	pc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	pc.custom_minimum_size = Vector2(200, 0)
	pc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	pc.max_lines_visible = 2
	pc.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	pc.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	linha_abas.add_child(pc)
	var linha_txt := HBoxContainer.new()
	linha_txt.add_theme_constant_override("separation", 10)
	col.add_child(linha_txt)
	txt_nome = Menu.rotulo("", 17, Menu.OURO_CLARO)
	txt_nome.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	txt_nome.custom_minimum_size = Vector2(480, 0)
	txt_nome.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	linha_txt.add_child(txt_nome)
	txt_motivo = Menu.rotulo("", 17, Color("ffb3a3"))
	txt_motivo.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	txt_motivo.custom_minimum_size = Vector2(300, 0)
	txt_motivo.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	linha_txt.add_child(txt_motivo)
	var rolar := ScrollContainer.new()
	rolar.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	rolar.custom_minimum_size = Vector2(800, 96) # um pouco mais larga e mais baixa: cabe nome e aviso numa linha
	col.add_child(rolar)
	linha_itens = HBoxContainer.new()
	linha_itens.add_theme_constant_override("separation", 6)
	rolar.add_child(linha_itens)
	painel_acoes = PanelContainer.new()
	painel_acoes.add_theme_stylebox_override("panel", Menu.caixa(Color(Menu.FUNDO, 0.93), Menu.OURO.darkened(0.25), 2, 10, 10))
	painel_acoes.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	painel_acoes.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	painel_acoes.grow_vertical = Control.GROW_DIRECTION_BEGIN
	painel_acoes.offset_right = -12
	painel_acoes.offset_bottom = -12
	painel_acoes.visible = false
	tela.add_child(painel_acoes)
	var acoes := VBoxContainer.new()
	acoes.add_theme_constant_override("separation", 8)
	painel_acoes.add_child(acoes)
	b_ok = _botao("Colocar", colocar, true, 24)
	b_ok.custom_minimum_size = Vector2(170, 76)
	acoes.add_child(b_ok)
	acoes.move_child(b_ok, 0)
	# André 2026-11-07: regando sem vigor o botão só ficava vermelho. Travado, o toque agora mostra o motivo (colocar() avisa)
	Menu.ao_tocar_travado(b_ok, colocar)
	# fazenda: Salvar põe o herói para fazer o que foi marcado; Limpar desmarca tudo
	b_salvar = _botao("Salvar", salvar_plano, true, 22)
	b_salvar.custom_minimum_size = Vector2(170, 62)
	b_salvar.visible = false
	acoes.add_child(b_salvar)
	acoes.move_child(b_salvar, 1)
	b_limpar = _botao("Limpar", limpar_plano, false, 18)
	b_limpar.custom_minimum_size = Vector2(170, 46)
	b_limpar.visible = false
	acoes.add_child(b_limpar)
	acoes.move_child(b_limpar, 2)
	linha_girar = HBoxContainer.new()
	linha_girar.add_theme_constant_override("separation", 8)
	linha_girar.visible = false
	for g in [[-1.0, "◀ Girar"], [1.0, "Girar ▶"]]:
		var bg := _botao(str(g[1]), func(): pass, false, 18)
		bg.custom_minimum_size = Vector2(81, 50)
		bg.button_down.connect(func(): _girando = float(g[0]))
		bg.button_up.connect(func(): _girando = 0.0)
		linha_girar.add_child(bg)
	acoes.add_child(linha_girar)
	acoes.move_child(linha_girar, 0)
	b_area = _botao("Área", alternar_area, false, 18)
	b_area.custom_minimum_size = Vector2(170, 46)
	b_area.visible = false
	acoes.add_child(b_area)
	acoes.move_child(b_area, 3)
	linha_andares = HBoxContainer.new()
	linha_andares.add_theme_constant_override("separation", 8)
	acoes.add_child(linha_andares)
	acoes.move_child(linha_andares, 0) # andares em cima de tudo
	for a in ANDARES:
		var ba := _botao(a[1], func(): trocar_andar(a[0]), a[0] == andar, 18)
		ba.custom_minimum_size = Vector2(81, 50)
		linha_andares.add_child(ba)
		_botoes_andar[a[0]] = ba
	b_criar = _botao("Criar", criar, false, 22)
	b_criar.custom_minimum_size = Vector2(170, 62)
	Menu.ao_tocar_travado(b_criar, criar) # travado: criar() diz o que falta (André 2026-11-07)
	acoes.add_child(b_criar)
	b_girar = _botao("Girar", girar, false, 20)
	b_girar.custom_minimum_size = Vector2(170, 54)
	acoes.add_child(b_girar)
	b_2d = _botao("Ver de cima", alternar_2d, false, 20)
	b_2d.custom_minimum_size = Vector2(170, 54)
	b_2d.visible = false
	acoes.add_child(b_2d)
	b_salvar_cid = _botao("Salvar", salvar_planta, false, 22)
	b_salvar_cid.custom_minimum_size = Vector2(170, 62)
	b_salvar_cid.visible = false
	acoes.add_child(b_salvar_cid)
	b_descartar_cid = _botao("Desfazer tudo", descartar_planta, false, 18)
	b_descartar_cid.custom_minimum_size = Vector2(170, 48)
	b_descartar_cid.visible = false
	acoes.add_child(b_descartar_cid)
	# zoom do modo construção (André 2026-11-05: a pinça ia de muito perto a muito longe): passinhos de 20%
	var zm := HBoxContainer.new()
	zm.add_theme_constant_override("separation", 8)
	acoes.add_child(zm)
	for z in [["−", 1.2], ["+", 1.0 / 1.2]]:
		var bz := _botao(z[0], func(): m.cam.zoom(z[1]), false, 28)
		bz.custom_minimum_size = Vector2(81, 54)
		bz.tooltip_text = "Afastar" if z[1] > 1.0 else "Aproximar"
		zm.add_child(bz)
	b_sair = _botao("Sair", sair, false, 20)
	b_sair.custom_minimum_size = Vector2(170, 50)
	acoes.add_child(b_sair)
	# compra do terreno
	painel_compra = _barra_embaixo()
	var cc := VBoxContainer.new()
	cc.add_theme_constant_override("separation", 6)
	painel_compra.add_child(cc)
	var t1 := HBoxContainer.new()
	t1.add_theme_constant_override("separation", 10)
	cc.add_child(t1)
	txt_compra_tit = Menu.rotulo("Comprar terreno", 19, Menu.OURO)
	t1.add_child(txt_compra_tit)
	txt_compra = Menu.rotulo("", 19)
	txt_compra.custom_minimum_size = Vector2(380, 0)
	t1.add_child(txt_compra)
	var t2 := HBoxContainer.new()
	t2.add_theme_constant_override("separation", 10)
	cc.add_child(t2)
	txt_compra_info = Menu.rotulo("", 16, Menu.APAGADO)
	txt_compra_info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	txt_compra_info.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	txt_compra_info.custom_minimum_size = Vector2(360, 0)
	t2.add_child(txt_compra_info)
	b_recomecar = _botao("Marcar de novo", recomecar, false, 16)
	b_recomecar.custom_minimum_size = Vector2(130, 54)
	t2.add_child(b_recomecar)
	var canc := _botao("Cancelar", sair_compra, false, 18)
	canc.custom_minimum_size = Vector2(120, 54)
	t2.add_child(canc)
	b_comprar = _botao("Comprar", comprar, true, 20)
	b_comprar.custom_minimum_size = Vector2(150, 54)
	Menu.ao_tocar_travado(b_comprar, func():
		m.hud.aviso(_ret_motivo if not _ret.is_empty() and _ret_motivo != "" else "Marque o terreno arrastando o dedo no chão" if _ret.is_empty() else "Nada mudou no terreno")
		m.sons.tocar("dash", -12.0))
	t2.add_child(b_comprar)
	_montar_tela_bau()
	_montar_tela_forno()
	_montar_tela_criar()

func _montar_tela_criar() -> void:
	painel_qtd = PanelContainer.new()
	painel_qtd.add_theme_stylebox_override("panel", Menu.caixa(Color(Menu.FUNDO, 0.97), Menu.OURO.darkened(0.15), 2, 12, 12))
	painel_qtd.set_anchors_preset(Control.PRESET_CENTER)
	painel_qtd.grow_horizontal = Control.GROW_DIRECTION_BOTH
	painel_qtd.grow_vertical = Control.GROW_DIRECTION_BOTH
	painel_qtd.visible = false
	tela_criar = CanvasLayer.new()
	tela_criar.layer = 25 # acima do menu (20): a aba Criar e a mesa abrem a mesma janela
	add_child(tela_criar)
	tela_criar.add_child(painel_qtd)
	var c := VBoxContainer.new()
	c.add_theme_constant_override("separation", 10)
	painel_qtd.add_child(c)
	txt_qtd_tit = Menu.rotulo("", 24, Menu.OURO)
	txt_qtd_tit.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	c.add_child(txt_qtd_tit)
	txt_qtd_custo = Menu.rotulo("", 18, Menu.TEXTO)
	txt_qtd_custo.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	txt_qtd_custo.custom_minimum_size = Vector2(440, 0)
	c.add_child(txt_qtd_custo)
	var linha := HBoxContainer.new()
	linha.alignment = BoxContainer.ALIGNMENT_CENTER
	linha.add_theme_constant_override("separation", 10)
	c.add_child(linha)
	for d in [-5, -1]:
		var b := _botao(str(d), func(): _mudar_qtd(d), false, 24)
		b.custom_minimum_size = Vector2(70, 62)
		linha.add_child(b)
	txt_qtd_n = Menu.rotulo("1", 36, Color.WHITE)
	txt_qtd_n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	txt_qtd_n.custom_minimum_size = Vector2(80, 0)
	linha.add_child(txt_qtd_n)
	for d in [1, 5]:
		var b := _botao("+%d" % d, func(): _mudar_qtd(d), false, 24)
		b.custom_minimum_size = Vector2(70, 62)
		linha.add_child(b)
	var bm := _botao("Máx", func(): _mudar_qtd(999), false, 20)
	bm.custom_minimum_size = Vector2(80, 62)
	linha.add_child(bm)
	var fim := HBoxContainer.new()
	fim.alignment = BoxContainer.ALIGNMENT_CENTER
	fim.add_theme_constant_override("separation", 14)
	c.add_child(fim)
	var canc := _botao("Cancelar", func(): painel_qtd.visible = false, false, 20)
	canc.custom_minimum_size = Vector2(160, 62)
	fim.add_child(canc)
	b_qtd_ok = _botao("Criar 1", _confirmar_qtd, true, 24)
	b_qtd_ok.custom_minimum_size = Vector2(200, 62)
	fim.add_child(b_qtd_ok)
	# barrinha (em cima, no meio; continua aparecendo fora do modo construção)
	painel_fab = PanelContainer.new()
	painel_fab.add_theme_stylebox_override("panel", Menu.caixa(Color(Menu.FUNDO, 0.93), Menu.OURO.darkened(0.25), 2, 10, 10))
	painel_fab.set_anchors_preset(Control.PRESET_CENTER_TOP)
	painel_fab.grow_horizontal = Control.GROW_DIRECTION_BOTH
	painel_fab.offset_top = 132
	painel_fab.visible = false
	tela_criar.add_child(painel_fab)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 12)
	painel_fab.add_child(h)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 6)
	h.add_child(v)
	txt_fab = Menu.rotulo("", 20, Menu.OURO_CLARO)
	v.add_child(txt_fab)
	barra_fab = ProgressBar.new()
	barra_fab.min_value = 0.0
	barra_fab.max_value = 1.0
	barra_fab.show_percentage = false
	barra_fab.custom_minimum_size = Vector2(360, 22)
	barra_fab.add_theme_stylebox_override("background", Menu.caixa(Color(0.05, 0.04, 0.03), Menu.OURO.darkened(0.5), 1, 6))
	barra_fab.add_theme_stylebox_override("fill", Menu.caixa(Color("e0a94a"), Color("ffe2a0"), 1, 6))
	v.add_child(barra_fab)
	var bp := _botao("Parar", parar_criar, false, 18)
	bp.custom_minimum_size = Vector2(100, 56)
	h.add_child(bp)

# ---------- baú (André 2026-11-27: cada baú com o seu estoque, nome e tamanho) ----------
func _meu_bau_perto() -> bool:
	if meu == "" or not lotes.has(meu) or m.heroi == null:
		return false
	var hp: Vector3 = m.heroi.position
	for p in lotes[meu].pecas:
		if p.k in ["bau", "bau_cla"] and Vector2(p.x - hp.x, p.z - hp.z).length() <= float(D.lote.estacaoDist) + 0.4 and sem_parede(Vector2(hp.x, hp.z), Vector2(p.x, p.z)):
			return true
	return false

# a minha cama a até 6 m (fora do terreno não acontece, mas a casa pode passar da borda)
func _cama_perto() -> Dictionary:
	var c := _mais_perta(_pecas_minhas(["cama"]))
	if c.is_empty() or Vector2(c.x - m.heroi.position.x, c.z - m.heroi.position.z).length() > 6.0:
		return {}
	return c

var _bau_pedido := 0 # µs do toque em abrir o baú (o registro conta a espera pelo servidor)
var bt_mudar_bau: Button
var bau_cla := false # a janela aberta é a do Baú do Clã (o servidor guarda separado do particular)
var bau_p := "" # id da peça do baú aberto (André 2026-11-27: cada baú tem o seu estoque)
var bau_nome := "" # nome que o dono deu ao baú
var bt_nome_bau: Button
func abrir_bau() -> void:
	if not m.on():
		return
	_bau_pedido = Time.get_ticks_usec()
	# o baú mais perto decide: o particular ou o do clã
	var b := _mais_perta(_pecas_minhas(["bau", "bau_cla"]))
	bau_cla = not b.is_empty() and str(b.k) == "bau_cla"
	bau_p = str(b.id) if not b.is_empty() and str(b.k) == "bau" else ""
	# o Baú do Clã do salão da base (base_cla.gd), se for o mais perto
	if m.base_cla != null and m.base_cla.bau_perto() and (b.is_empty() or m.base_cla.dist_bau() < Vector2(float(b.x) - m.heroi.position.x, float(b.z) - m.heroi.position.z).length()):
		bau_cla = true
	_rede_bau({"acao": "abrir"})

# todo pedido do baú leva junto qual dos dois está aberto
func _rede_bau(d: Dictionary) -> void:
	if bau_cla:
		d["cla"] = true
	elif bau_p != "":
		d["p"] = bau_p
	_bau_eu_ms = Time.get_ticks_msec()
	m.rede("bau", d)

# Baú aberto e os recrutas guardando (André 2026-11-30, "lag spike que tinha quase sumido"; registro do Poco: 100 a
# 113 ms por "bau" e outros 100 por "prog" no MESMO quadro, várias vezes por minuto, na base do clã): a janela era
# montada inteira a cada aviso. Agora o refazer fica para o fim do quadro (os dois avisos juntos montam uma vez só) e,
# quando quem mexeu não fui eu (recruta, outro membro, o XP do grind), no máximo uma vez a cada BAU_CALMO_MS. O que
# eu guardo ou tiro aparece na hora, como antes.
const BAU_CALMO_MS := 2500
var _bau_eu_ms := -100000 # último pedido meu ao baú (guardar, tirar, abrir)
var _bau_feito_ms := -100000 # última vez que a janela foi montada
var _bau_agendado := false
func _bau_refazer() -> void:
	if _bau_agendado:
		return
	_bau_agendado = true
	var agora := Time.get_ticks_msec()
	var espera := 0
	if agora - _bau_eu_ms > 1500:
		espera = maxi(0, BAU_CALMO_MS - (agora - _bau_feito_ms))
	if espera <= 0:
		_bau_refazer_agora.call_deferred()
	else:
		get_tree().create_timer(espera / 1000.0).timeout.connect(_bau_refazer_agora)

func _bau_refazer_agora() -> void:
	_bau_agendado = false
	if painel_bau == null or not painel_bau.visible:
		return
	_bau_feito_ms = Time.get_ticks_msec()
	_montar_bau()

# o servidor mandou o baú (ao abrir, ou depois de guardar ou tirar)
func do_bau(ev: Dictionary) -> void:
	bau_cla = int(ev.get("cla", 0)) == 1
	bau_itens = ev.get("itens", []) if ev.get("itens") is Array else []
	bau_slots = int(ev.get("slots", bau_itens.size() if bau_itens.size() > 0 else 40))
	bau_prox = ev.get("prox") if ev.get("prox") is Dictionary else null
	bau_prox_slots = int(ev.get("proxSlots", 0))
	bau_px = ev.get("px") if ev.get("px") is Dictionary else null
	if ev.has("cofre"):
		bau_cofre = int(ev.get("cofre", 0))
	if not bau_cla:
		bau_p = str(ev.get("p", bau_p))
		bau_nome = str(ev.get("nome", ""))
	var t0 := Time.get_ticks_usec()
	var abriu: bool = ev.get("abrir", false)
	if abriu:
		m.menu.limpar_ver() # o filtro do que aparece é só do momento (André 2026-11-25)
		painel_bau.visible = true
		m.sons.tocar("pano", -6.0)
	if abriu:
		_bau_feito_ms = Time.get_ticks_msec()
		_bau_agendado = false
		_montar_bau() # abrindo: na hora (o registro mede quanto a janela leva para abrir)
	elif painel_bau.visible:
		_bau_refazer()
	if abriu and m.lentidao:
		m.lentidao.menu_aberto("bau", t0, bau_itens.size(), roundi((t0 - _bau_pedido) / 1000.0) if _bau_pedido > 0 else -1)
		_bau_pedido = 0

func fechar_bau() -> void:
	painel_bau.visible = false
	m.menu.limpar_ver()

# baú ou fornalha aberta: arrastar o dedo para cima/baixo em cima dos itens rola a lista; um toque parado ainda guarda/tira
func _input(ev: InputEvent) -> void:
	if not ((painel_bau != null and painel_bau.visible) or (painel_forno != null and painel_forno.visible)):
		return
	if m.menu != null and m.menu._confirma != null: # a janelinha da quantidade (menu.gd pedir_qtd) está por cima
		return
	if m.menu != null and m.menu.menu_ver_aberto(): # o menuzinho do filtro está por cima: ele é que rola
		return
	if ev is InputEventScreenTouch:
		if ev.pressed:
			_bau_dentro = null
			for sc in rolar_bau:
				var vb: VScrollBar = sc.get_v_scroll_bar()
				if sc.is_visible_in_tree() and sc.get_global_rect().has_point(ev.position) and not (vb.visible and vb.mouse_filter != Control.MOUSE_FILTER_IGNORE and vb.get_global_rect().has_point(ev.position)):
					_bau_dentro = sc # na barra não: a própria barra rola
			if _bau_dentro != null and Engine.has_meta("rolagem_toque"):
				Engine.get_meta("rolagem_toque", null).esquecer()
			_bau_soma = 0.0
			_bau_arrastou = false
		else:
			if _bau_dentro != null and _bau_arrastou and Engine.has_meta("rolagem_toque"):
				Engine.get_meta("rolagem_toque", null).inercia(_bau_dentro) # soltou arrastando: segue deslizando (rolagem_toque.gd)
			_bau_dentro = null
			if _bau_arrastou: # o soltar passa, mas o item não dispara
				(func(): _bau_arrastou = false).call_deferred()
	elif ev is InputEventScreenDrag and _bau_dentro != null:
		_bau_soma += abs(ev.relative.y)
		if _bau_soma > 12.0:
			_bau_arrastou = true
		_bau_dentro.scroll_vertical -= int(round(ev.relative.y))
		if Engine.has_meta("rolagem_toque"):
			Engine.get_meta("rolagem_toque", null).anotar(ev.relative.y)
		get_viewport().set_input_as_handled()

func _montar_tela_bau() -> void:
	painel_bau = PanelContainer.new()
	painel_bau.add_theme_stylebox_override("panel", Menu.caixa(Color(Menu.FUNDO, 0.96), Menu.OURO.darkened(0.25), 2, 10, 10))
	painel_bau.set_anchors_preset(Control.PRESET_CENTER)
	painel_bau.grow_horizontal = Control.GROW_DIRECTION_BOTH
	painel_bau.grow_vertical = Control.GROW_DIRECTION_BOTH
	painel_bau.visible = false
	tela.add_child(painel_bau)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	painel_bau.add_child(col)
	var topo := HBoxContainer.new()
	col.add_child(topo)
	txt_bau = Menu.rotulo("Baú", 20, Menu.OURO)
	txt_bau.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(txt_bau)
	txt_melhorar = Menu.rotulo("", 14, Menu.APAGADO) # custo do próximo tamanho
	txt_melhorar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	topo.add_child(txt_melhorar)
	fila_melhorar = HBoxContainer.new()
	fila_melhorar.add_theme_constant_override("separation", 4)
	fila_melhorar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	topo.add_child(fila_melhorar)
	bt_melhorar = _botao("Melhorar", melhorar_bau, false, 16)
	bt_melhorar.custom_minimum_size = Vector2(130, 46)
	topo.add_child(bt_melhorar)
	# o Baú do Clã da porta do salão vai para a mochila e o líder põe onde quiser (André 2026-11-23); nada de dentro se perde
	bt_mudar_bau = _botao("Mudar de lugar", func(): _rede_bau({"acao": "recolher"}); fechar_bau(), false, 16)
	bt_mudar_bau.custom_minimum_size = Vector2(160, 46)
	topo.add_child(bt_mudar_bau)
	bt_nome_bau = _botao("Nome", pedir_nome_bau, false, 16) # renomear o baú (André 2026-11-27)
	bt_nome_bau.custom_minimum_size = Vector2(100, 46)
	topo.add_child(bt_nome_bau)
	var fe := _botao("Fechar", fechar_bau, false, 18)
	fe.custom_minimum_size = Vector2(120, 46)
	topo.add_child(fe)
	# André 2026-12-14: o cofre do clã (ouro) só se mexe aqui, perto do Baú do Clã; o menu do clã só mostra o saldo
	linha_cofre = HBoxContainer.new()
	linha_cofre.add_theme_constant_override("separation", 8)
	linha_cofre.visible = false
	col.add_child(linha_cofre)
	var linhas := VBoxContainer.new() # André 2026-12-14: duas linhas curtas, "Cofre do clã" e "Inventário", cada uma com o ícone do ouro
	linhas.add_theme_constant_override("separation", 2)
	linhas.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	linha_cofre.add_child(linhas)
	var rotulos: Array = []
	for nome in ["Cofre do clã", "Inventário"]:
		var lh := HBoxContainer.new()
		lh.add_theme_constant_override("separation", 6)
		linhas.add_child(lh)
		var ic := TextureRect.new()
		ic.texture = Menu.icone_tex("it_ouro")
		ic.custom_minimum_size = Vector2(22, 22)
		ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		lh.add_child(ic)
		var rt := Menu.rotulo("", 16, Menu.OURO_CLARO)
		rt.set_meta("nome", nome)
		lh.add_child(rt)
		rotulos.append(rt)
	txt_cofre = rotulos[0]
	txt_inv = rotulos[1]
	var b_dep := _botao("Depositar", func(): m.menu.pedir_ouro("Depositar", int(m.P.prog.get("ouro", 0)), "Ouro na bolsa", func(n: int): _rede_bau({"acao": "depositar", "ouro": n})), true, 15)
	b_dep.custom_minimum_size = Vector2(130, 42)
	linha_cofre.add_child(b_dep)
	var b_sac := _botao("Sacar", func(): m.menu.pedir_ouro("Sacar", bau_cofre, "Ouro no cofre", func(n: int): _rede_bau({"acao": "sacar", "ouro": n})), false, 15)
	b_sac.custom_minimum_size = Vector2(110, 42)
	linha_cofre.add_child(b_sac)
	var lados := HBoxContainer.new()
	lados.add_theme_constant_override("separation", 14)
	col.add_child(lados)
	for qual in ["bau", "mochila"]:
		var c := VBoxContainer.new()
		lados.add_child(c)
		var cab := HBoxContainer.new() # André 2026-11-07: cada lado tem o seu botão Organizar
		cab.add_theme_constant_override("separation", 8)
		c.add_child(cab)
		var tt := Menu.rotulo("No baú (toque para tirar)" if qual == "bau" else "Mochila (toque para guardar)", 16, Menu.APAGADO)
		tt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		tt.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		cab.add_child(tt)
		var org := _botao("Organizar", organizar_bau if qual == "bau" else organizar_mochila_bau, false, 15)
		org.custom_minimum_size = Vector2(118, 38)
		cab.add_child(org)
		# André 2026-11-25: o mesmo filtro da mochila, venda e troca (2 botões) e o Tirar/Guardar tudo do que aparece
		var tipos := VBoxContainer.new()
		tipos.add_theme_constant_override("separation", 6)
		c.add_child(tipos)
		if qual == "bau":
			tipos_bau = tipos
		else:
			tipos_mochila = tipos
		var sc := ScrollContainer.new()
		sc.custom_minimum_size = Vector2(7 * 60 + 12 + 22, 4 * 60 + 6) # itens + respiro + barra larga
		sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		Menu.barra_larga(sc)
		c.add_child(sc)
		rolar_bau.append(sc)
		sc.set_meta("arrasto_proprio", true) # rola pelo _input daqui (rolagem_toque.gd só dá a inércia)
		var margem := MarginContainer.new() # respiro entre os itens e a barra: o dedo não pega item ao mirar na barra
		margem.add_theme_constant_override("margin_right", 12)
		sc.add_child(margem)
		var g := GridContainer.new()
		g.columns = 7
		g.add_theme_constant_override("h_separation", 4)
		g.add_theme_constant_override("v_separation", 4)
		margem.add_child(g)
		if qual == "bau":
			grade_bau = g
		else:
			grade_mochila = g

# Melhorar o baú (André 2026-11-07): o servidor confere o custo, tira da mochila e aumenta os lugares (shared/simulacao.js bau)
# André 2026-11-27: dar nome ao baú para organizar por material; o nome aparece em cima dele, só de perto
func pedir_nome_bau() -> void:
	var campo := LineEdit.new()
	campo.text = bau_nome
	campo.placeholder_text = Idioma.t("Ex.: Minérios")
	campo.max_length = 18
	campo.select_all_on_focus = true
	campo.custom_minimum_size = Vector2(0, 52)
	campo.add_theme_font_size_override("font_size", 22)
	m.menu.confirmar(Idioma.t("Nome do baú"), Idioma.t("Vazio volta a ser só \"Baú\"."), Idioma.t("Salvar"), func(): _rede_bau({"acao": "nome", "nome": campo.text.strip_edges()}), false, "", Callable(), campo)

# nome flutuando em cima de cada baú com nome. visibility_range: o motor esconde de longe sozinho, sem conta por quadro.
# A distância é contada da CÂMERA, não do herói (André 2026-11-29: "hora os nomes somem, horas aparecem"): com 8 m, o
# zoom longe (câmera até 8 m atrás e acima, camera_heroi.gd ZOOM_LONGE) escondia o nome mesmo com o herói colado no baú.
# 20 m = zoom mais longe + herói a uns 10 m do baú. 2026-12-08: o zoom mais longe passou de 8 para 10 m (camera_heroi.gd
# ZOOM_LONGE), então 22 m: o nome continua aparecendo com o herói à mesma distância do baú
const NOME_BAU_LONGE := 22.0
func _rotulos_bau(L) -> void:
	var bn: Dictionary = L.get("bn", {})
	for p in L.pecas:
		if p.k != "bau" or p.get("no") == null:
			continue
		var t: Label3D = p.no.get_node_or_null("nome_bau")
		var nome := str(bn.get(p.id, ""))
		if nome == "":
			if t:
				t.queue_free()
			continue
		if t == null:
			t = Label3D.new()
			t.name = "nome_bau"
			t.font = m.fonte_nome()
			t.font_size = 30
			t.pixel_size = 0.0045
			t.outline_size = 9
			t.outline_modulate = Color(0.08, 0.06, 0.04)
			t.modulate = Color(1.0, 0.9, 0.65)
			t.billboard = BaseMaterial3D.BILLBOARD_ENABLED
			t.position.y = 1.05
			t.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			t.visibility_range_end = NOME_BAU_LONGE
			t.visibility_range_end_margin = 1.0
			t.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
			p.no.add_child(t)
		t.text = Idioma.frase(nome)

func melhorar_bau() -> void:
	if m.on():
		_rede_bau({"acao": "melhorar"})

# botões Organizar da janela do baú: o servidor junta as pilhas e põe em ordem (organizar() em shared/progresso.js)
func organizar_bau() -> void:
	if m.on():
		_rede_bau({"acao": "organizar"})

func organizar_mochila_bau() -> void:
	if m.on():
		m.rede("item", {"acao": "organizar"})

# FPS parte 53 (registro do Poco do André, apps 4966 e 4968: o Baú do Clã levava 107 a 175 ms para abrir e a fornalha 79 a
# 168 ms; no PC, com 120 lugares no baú e 50 do Baú do Clã na fornalha, 66 e 126 ms, e a janela inteira era feita de novo
# também a cada guardar, tirar ou pôr): as células das grades do baú, da mochila do baú e da fornalha/fogão ficam de uma
# montagem para a outra, também com a janela fechada. Cada célula só é feita de novo quando muda a chave dela (o que ela
# mostra, menu.gd chave_da_peca, e o que o toque dela leva); a que fica é igual, nó por nó, à que seria feita agora. Na
# fornalha isso pesa mais: a estrelinha ★ das células do Baú do Clã não existe na fonte do jogo e o Godot procura outra
# fonte no sistema toda vez que ela entra na tela (~2 ms por célula no PC).
var _chaves_grade := {} # GridContainer -> as chaves das células que estão nela, na ordem
# André 2026-12-23 ("a fornalha ainda dá lagg"): com o Baú do Clã cheio a grade inteira era feita num quadro só. Agora cada
# chamada faz células novas só até CELULAS_MS (no mínimo CELULAS_MIN); as que faltam entram nos quadros seguintes
# (_celulas_aos_poucos), na ordem da tela. As que já estavam ficam como antes
const CELULAS_MS := 6.0
const CELULAS_MIN := 8
var _celulas_falta := {} # GridContainer -> a lista que ainda tem célula por fazer
func _celulas(g: GridContainer, lista: Array) -> void: # lista: [[chave, fazer: Callable que devolve a célula], ...] na ordem da tela
	var t0 := Time.get_ticks_usec()
	var antes: Array = _chaves_grade.get(g, [])
	var velhas := {} # chave -> a célula que está na grade com ela
	var filhos := g.get_children()
	if filhos.size() == antes.size():
		for j in filhos.size():
			velhas[antes[j]] = filhos[j]
	var ficam := {}
	var chave_de := {} # célula -> chave
	var feitas := 0
	var falta := false
	for p in lista.size():
		var ch: Array = lista[p][0]
		var c = velhas.get(ch)
		if c == null or ficam.has(c):
			if feitas >= CELULAS_MIN and Time.get_ticks_usec() - t0 >= CELULAS_MS * 1000.0:
				falta = true # fica para o próximo quadro
				continue
			c = lista[p][1].call()
			g.add_child(c)
			feitas += 1
		var idx := ficam.size()
		ficam[c] = true
		chave_de[c] = ch
		if c.get_index() != idx:
			g.move_child(c, idx)
	for c in filhos:
		if not ficam.has(c):
			g.remove_child(c)
			c.queue_free()
	var chaves := []
	for c in g.get_children():
		chaves.append(chave_de.get(c, []))
	_chaves_grade[g] = chaves
	if falta:
		_celulas_falta[g] = lista
	else:
		_celulas_falta.erase(g)

func _celulas_aos_poucos() -> void:
	for g in _celulas_falta.keys():
		if is_instance_valid(g):
			_celulas(g, _celulas_falta[g])
		else:
			_celulas_falta.erase(g)

var _bau_moch: Array = [] # a mochila da última montagem do baú (o toque numa célula da mochila conta as pilhas nela)
func _montar_bau() -> void:
	for g in [tipos_bau, tipos_mochila]:
		for n in g.get_children():
			n.queue_free()
	# o mesmo filtro da mochila, venda e troca (menu.gd botoes_ver) + "Tirar tudo" / "Guardar tudo" do que aparece
	for lado in [[tipos_bau, bau_itens, "Tirar tudo", "tirar", "bau"], [tipos_mochila, m.P.prog.get("mochila", []), "Guardar tudo", "guardar", "moch"]]:
		var fila := HBoxContainer.new()
		fila.add_theme_constant_override("separation", 6)
		fila.add_child(m.menu.botoes_ver(lado[1], _montar_bau, 88, lado[4]))
		var vis: Array = m.menu.ids_visiveis(lado[1], true)
		var bt := _botao(lado[2], func(): _rede_bau({"acao": lado[3], "lista": vis}), false, 15)
		bt.custom_minimum_size = Vector2(150, 38)
		bt.disabled = vis.is_empty()
		fila.add_child(bt)
		lado[0].add_child(fila)

	var cheios := 0
	for c in fila_melhorar.get_children():
		c.queue_free()
	if bau_px != null: # ícones: nível do clã, ouro e cada material, com tem/precisa
		txt_melhorar.text = Idioma.frase("Para %d:" % bau_prox_slots)
		if bau_px.has("cla"):
			fila_melhorar.add_child(m.menu._icone_req_cla(null, "Nv", "Nível do clã", int(bau_px.get("claNv", 1)), int(bau_px.cla)))
		fila_melhorar.add_child(m.menu._icone_req_cla(Menu.icone_tex("it_ouro"), "", "Ouro no cofre" if bau_cla else "Ouro", int(bau_px.get("temOuro", 0)), int(bau_px.get("ouro", 0))))
		for it in bau_px.get("itens", []):
			fila_melhorar.add_child(m.menu.icone_material(str(it.k), int(it.tem), int(it.n)))
	elif bau_prox != null:
		var partes: Array = []
		for k in bau_prox:
			partes.append(("%d de ouro" % int(bau_prox[k])) if k == "ouro" else ("%d %s" % [int(bau_prox[k]), m.P.nome_item({"k": k})]))
		txt_melhorar.text = Idioma.frase("Para %d lugares:\n%s" % [bau_prox_slots, ", ".join(partes)])
	else:
		txt_melhorar.text = "Tamanho máximo" if not bau_cla or bau_slots >= 200 else ""
	bt_melhorar.visible = bau_prox != null
	bt_mudar_bau.visible = bau_cla and m.base_cla != null and m.base_cla.bau_perto()
	bt_nome_bau.visible = not bau_cla
	var lista := []
	for i in bau_slots:
		var it = bau_itens[i] if i < bau_itens.size() else null
		if it != null:
			cheios += 1
		if m.menu.filtrando() and not m.menu.aparece(it): # filtro: só o que aparece, sem lugar vazio
			continue
		var fn := func():
			if not _bau_arrastou: # pilha: Tudo ou quantos (menu.gd pedir_qtd, André 2026-11-17)
				m.menu.pedir_qtd(it, m.menu.total_igual(bau_itens, i), "Tirar", func(n: int): _rede_bau({"acao": "tirar", "i": i, "n": n}))
		lista.append([["bau", i] + m.menu.chave_da_peca(it), func(): return m.menu.celula(it, false, fn if it != null else func(): pass, 56)])
	_celulas(grade_bau, lista)
	txt_bau.text = Idioma.frase("%s · %d/%d" % ["Baú do Clã" if bau_cla else (bau_nome if bau_nome != "" else Idioma.t("Baú")), cheios, bau_slots])
	if linha_cofre != null:
		linha_cofre.visible = bau_cla
		txt_cofre.text = Idioma.frase("Cofre do clã") + ": " + str(bau_cofre)
		txt_inv.text = Idioma.frase("Inventário") + ": " + str(int(m.P.prog.get("ouro", 0)))
	_bau_moch = m.P.prog.get("mochila", [])
	var moch: Array = _bau_moch
	lista = []
	for i in moch.size():
		var it = moch[i]
		if it == null or not m.menu.aparece(it):
			continue
		var fn := func():
			if not _bau_arrastou: # pilha: Tudo ou quantos (menu.gd pedir_qtd, André 2026-11-17)
				m.menu.pedir_qtd(it, m.menu.total_igual(_bau_moch, i), "Guardar", func(n: int): _rede_bau({"acao": "guardar", "i": i, "n": n}))
		lista.append([["moch", i] + m.menu.chave_da_peca(it), func(): return m.menu.celula(it, false, fn, 56)])
	_celulas(grade_mochila, lista)

# ---------- tocar numa estação (André 2026-11-07): o herói vai andando até o lado dela e só aí abre ----------
# "Não abrir o baú a 5 metros de distância, fica feio." Ao lado (COLADO da borda da peça, sem parede no meio) abre na
# hora; senão uma rota pela grade do terreno (AStarGrid2D de GRADE_IR m, desviando dos sólidos das peças, então entra pela
# porta e dá a volta na casa) leva o herói até o lugar livre mais perto ao lado da estação (rota.gd anda como o joystick).
const COLADO := 1.25 # m da borda da peça
const GRADE_IR := 0.4 # m por quadrado da grade
const FOLGA_IR := 0.3 # m de folga do corpo do herói para os sólidos
const TIPOS_ESTACAO := {"bau": ["bau", "bau_cla"], "forno": ["fornalha", "fogao"], "fornalha": ["fornalha"], "bancada": ["bancada", "bigorna"], "cama": ["cama"]}
var _indo_estacao := {} # {"qual", "id"} enquanto anda até a estação

func _circulos_peca(p) -> Array:
	var a: float = float(p.ry) if p.has("ry") else p.r * PI / 2.0 # as públicas têm o giro livre (ry)
	var c: float = cos(a) if p.has("ry") else float(roundi(cos(a)))
	var s: float = sin(a) if p.has("ry") else float(roundi(sin(a)))
	var l := []
	for q in D.construcoes[p.k].circulos:
		l.append(Vector3(p.x + float(q[0]) * c + float(q[1]) * s, p.z - float(q[0]) * s + float(q[1]) * c, float(q[2])))
	return l

# parede, janela ou batente de porta entre os dois pontos? (mesma conta do servidor: shared/simulacao.js semParede)
# FPS (Poco do André, 08/12): a conta passava por todas as peças de todos os terrenos do mundo (as casas dos bots das 14
# bases: ~7 ms no PC por chamada) e é feita a cada 0,15 s perto do baú, da fornalha ou da bancada, e várias vezes no
# toque de ir até a estação. Agora os círculos das bordas ficam numa grade (_bordas_em) e só os das casas que o segmento
# toca são conferidos, com a mesma conta. Um círculo que bloqueia encosta no segmento, então a caixa dele (centro ± 0,9 r,
# com folga) cruza a caixa do segmento e os dois caem numa mesma casa: a resposta é a mesma.
func sem_parede(a: Vector2, b: Vector2) -> bool:
	var g := _bordas_em()
	var c0 := Vector2i(floori((minf(a.x, b.x) - BORDA_FOLGA) / BORDA_G), floori((minf(a.y, b.y) - BORDA_FOLGA) / BORDA_G))
	var c1 := Vector2i(floori((maxf(a.x, b.x) + BORDA_FOLGA) / BORDA_G), floori((maxf(a.y, b.y) + BORDA_FOLGA) / BORDA_G))
	for i in range(c0.x, c1.x + 1):
		for j in range(c0.y, c1.y + 1):
			for o: Vector3 in g.get(Vector2i(i, j), _NADA_B):
				var c := Vector2(o.x, o.y)
				if Geometry2D.get_closest_point_to_segment(c, a, b).distance_to(c) < o.z * 0.9:
					return false
	return true

const BORDA_G := 4.0 # m: casa da grade dos círculos das bordas
const BORDA_FOLGA := 0.05 # m a mais em volta da caixa do segmento (arredondamento: Vector2 é float de 32 bits)
const _NADA_B: Array = []
var _bordas := {} # Vector2i -> [Vector3(x, z, r) dos círculos das bordas que encostam na casa]
var _bordas_ver := -1
# FPS parte 29 (teste com 79 terrenos: 9 ms no PC na primeira conta perto do baú, da fornalha ou da bancada depois de
# cada peça que um bot põe ou tira em qualquer lugar do mundo): cada terreno guarda a grade das bordas dele (_bordas_d,
# apagada quando as peças dele mudam) e a do mundo junta as dos terrenos na ordem dos terrenos (_juntar_grades): os
# mesmos círculos, na mesma ordem, da passada por todas as peças.
func _bordas_em() -> Dictionary:
	if _bordas_ver == _ver_pecas:
		return _bordas
	_bordas_ver = _ver_pecas
	var gs: Array = []
	for id in lotes:
		var L: Dictionary = lotes[id]
		var d = L.get("_bordas_d")
		if d == null:
			d = {}
			for p in L.pecas:
				if tipo_peca(p.k) != "borda":
					continue
				for o: Vector3 in _circulos_peca(p):
					var r: float = o.z * 0.9 + BORDA_FOLGA
					for i in range(floori((o.x - r) / BORDA_G), floori((o.x + r) / BORDA_G) + 1):
						for j in range(floori((o.y - r) / BORDA_G), floori((o.y + r) / BORDA_G) + 1):
							var k := Vector2i(i, j)
							if not d.has(k):
								d[k] = []
							d[k].append(o)
			L._bordas_d = d
		gs.append(d)
	_bordas = _juntar_grades(gs)
	return _bordas

# as peças de um tipo (k) de todos os terrenos: [[id do terreno, peça], ...] (FPS 08/12: as consultas das estações passavam
# por todas as peças do mundo; a lista se refaz quando alguma peça muda, _ver_pecas)
const _NADA_T: Array = []
var _por_tipo := {}
var _por_tipo_ver := -1
# FPS parte 28 (14/12): cada terreno guarda o índice dele (_tipos: k -> [[id, peça], ...], na ordem das peças), refeito só
# quando as peças dele mudam (do_servidor_lote apaga). O do mundo junta os dos terrenos na ordem dos terrenos: as mesmas
# listas, na mesma ordem, da passada por todas as peças do mundo (3 a 4 ms no PC com 79 terrenos a cada peça que muda).
func _pecas_do_tipo(k: String) -> Array:
	if _por_tipo_ver != _ver_pecas:
		_por_tipo_ver = _ver_pecas
		_por_tipo = {}
		for id in lotes:
			var L: Dictionary = lotes[id]
			var t = L.get("_tipos")
			if t == null:
				t = {}
				for p in L.pecas:
					var pk := str(p.k)
					if not t.has(pk):
						t[pk] = []
					t[pk].append([id, p])
				L._tipos = t
			for pk in t:
				if not _por_tipo.has(pk):
					_por_tipo[pk] = []
				_por_tipo[pk].append_array(t[pk])
	return _por_tipo.get(k, _NADA_T)

# FPS parte 35: as peças do tipo k (como _pecas_do_tipo, na mesma ordem) a menos de estacaoDist + 0,3 + FOLGA_PERTO do
# herói quando a lista foi feita; vale até ele andar quase a folga ou alguma peça mudar (_ver_pecas). Para as contas de
# estação perto (a menos de estacaoDist + 0,3): as de fora continuam mais longe que isso, a resposta é a mesma.
var _tp := {} # k -> [_andou até quando vale, [[id do terreno, peça], ...]]
var _tp_ver := -1
func _pecas_do_tipo_perto(k: String, hp: Vector3) -> Array:
	var a := _andou_ate(hp)
	if _tp_ver != _ver_pecas:
		_tp_ver = _ver_pecas
		_tp = {}
	var e = _tp.get(k)
	if e != null and a < float(e[0]):
		return e[1]
	var r := float(D.lote.estacaoDist) + 0.3 + FOLGA_PERTO
	var l: Array = []
	for q in _pecas_do_tipo(k):
		var p: Dictionary = q[1]
		if Vector2(p.x - hp.x, p.z - hp.z).length() < r:
			l.append(q)
	_tp[k] = [a + FOLGA_PERTO - FOLGA_ARRED, l]
	return l

# distância do ponto até a borda da peça (o círculo sólido mais perto)
func _dist_peca(p, q: Vector2) -> float:
	var d := Vector2(p.x, p.z).distance_to(q)
	for o: Vector3 in _circulos_peca(p):
		d = minf(d, Vector2(o.x, o.y).distance_to(q) - o.z)
	return d

func _pecas_minhas(tipos: Array) -> Array:
	var l := []
	if meu != "" and lotes.has(meu):
		for p in lotes[meu].pecas:
			if p.k in tipos:
				l.append(p)
	return l

func _mais_perta(l: Array) -> Dictionary:
	if m.heroi == null or l.is_empty():
		return {}
	var h := Vector2(m.heroi.position.x, m.heroi.position.z)
	var melhor = l[0]
	for p in l:
		if Vector2(p.x, p.z).distance_to(h) < Vector2(melhor.x, melhor.z).distance_to(h):
			melhor = p
	return melhor

func _colado(p) -> bool:
	if m.heroi == null:
		return false
	var h := Vector2(m.heroi.position.x, m.heroi.position.z)
	return _dist_peca(p, h) <= COLADO and sem_parede(h, Vector2(p.x, p.z))

# as peças que o botão serve: baú e fornalha só as minhas; a mesa também a de outro terreno (como antes)
func _alvos_estacao(qual: String) -> Array:
	var tipos: Array = TIPOS_ESTACAO.get(qual, [])
	var pub := []
	for p in publicas:
		if p.k in tipos:
			pub.append(p)
	if qual != "bancada":
		return _pecas_minhas(tipos) + pub
	var l := pub.duplicate()
	for id in lotes:
		for p in lotes[id].pecas:
			if p.k in tipos:
				l.append(p)
	return l

func tocar_estacao(qual: String) -> void:
	if m.heroi == null:
		return
	# 2026-11-29 (André: "cliquei na fornalha da base e não abre"): o botão da fornalha aparece a 3,3 m, mas só abria
	# colado (1,25 m da borda); mais longe ele traçava rota até TODAS as fornalhas do mundo, a grade estourava e vinha
	# "Não achei caminho". Se a fornalha já está ao alcance (o servidor confere o mesmo), abre direto.
	if qual == "forno" or qual == "fornalha":
		var perto := minha_fornalha_perto()
		if perto != "":
			_indo_estacao = {}
			abrir_forno(perto)
			return
	var alvos := _alvos_estacao(qual)
	alvos = _so_os_perto(alvos)
	for p in alvos:
		if _colado(p):
			_indo_estacao = {}
			_abrir_estacao(qual, p)
			return
	var ida := _rota_ate(alvos)
	if ida.is_empty():
		if qual == "bancada" and prof_da_estacao() != "": # mesa de outro jeito perto (ex.: sem caminho livre): abre como antes
			m.menu.abrir_estacao()
		else:
			m.hud.aviso("Não achei caminho até lá")
		return
	_indo_estacao = {"qual": qual, "id": str(ida.p.id)}
	m.rota.ir(ida.r, "", 0.7)

# só as estações até 30 m: a rota (grade de 0,4 m) não aguenta alvos do outro lado do mundo; sem nenhuma perto, fica a mais perta
func _so_os_perto(alvos: Array) -> Array:
	if alvos.size() < 2 or m.heroi == null:
		return alvos
	var h := Vector2(m.heroi.position.x, m.heroi.position.z)
	var perto := []
	for p in alvos:
		if Vector2(p.x, p.z).distance_to(h) <= 30.0:
			perto.append(p)
	if perto.is_empty():
		perto.append(_mais_perta(alvos))
	return perto

func _abrir_estacao(qual: String, p) -> void:
	match qual:
		"bau":
			abrir_bau()
		"forno", "fornalha": # "fornalha": botão da aba Criar (menu.gd ir_fornalha) vai só até a fornalha
			abrir_forno(str(p.id))
		"cama": # do lado da cama: o servidor confere a noite e os monstros e responde "dormiu" (dia_noite.gd)
			if m.on():
				m.rede("dormir", {})
			else:
				m.hud.aviso("Dormir precisa estar online")
		_:
			m.menu.abrir_estacao()

# chegou ao lado: abre; a rota parou longe (joystick, algo no meio): desiste
func _passo_ir_estacao() -> void:
	if _indo_estacao.is_empty():
		return
	var p = null
	for q in _alvos_estacao(_indo_estacao.qual):
		if str(q.id) == _indo_estacao.id:
			p = q
	if p == null or m.h.morto > 0.0:
		_indo_estacao = {}
		return
	if _colado(p) and (not m.rota.ativo or _dist_peca(p, Vector2(m.heroi.position.x, m.heroi.position.z)) <= COLADO - 0.35):
		m.rota.parar()
		var qual: String = _indo_estacao.qual
		_indo_estacao = {}
		_abrir_estacao(qual, p)
	elif not m.rota.ativo:
		_indo_estacao = {}

# rota até o lugar livre mais perto ao lado de uma das peças: {"r": PackedVector2Array, "p": peça} ou {}
func _rota_ate(alvos: Array) -> Dictionary:
	if alvos.is_empty():
		return {}
	var h := Vector2(m.heroi.position.x, m.heroi.position.z)
	var lo := h
	var hi := h
	for p in alvos:
		lo = Vector2(minf(lo.x, p.x), minf(lo.y, p.z))
		hi = Vector2(maxf(hi.x, p.x), maxf(hi.y, p.z))
	lo -= Vector2(4, 4)
	hi += Vector2(4, 4)
	var n := Vector2i(ceili((hi.x - lo.x) / GRADE_IR) + 1, ceili((hi.y - lo.y) / GRADE_IR) + 1)
	if n.x * n.y > 40000:
		return {}
	var g := AStarGrid2D.new()
	g.region = Rect2i(0, 0, n.x, n.y)
	g.cell_size = Vector2(GRADE_IR, GRADE_IR)
	g.offset = lo
	g.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	g.update()
	for o in m.mov.extras:
		var r: float = float(o.r) + FOLGA_IR
		var c0 := Vector2i(floori((o.x - r - lo.x) / GRADE_IR), floori((o.z - r - lo.y) / GRADE_IR))
		var c1 := Vector2i(ceili((o.x + r - lo.x) / GRADE_IR), ceili((o.z + r - lo.y) / GRADE_IR))
		for cx in range(maxi(c0.x, 0), mini(c1.x, n.x - 1) + 1):
			for cz in range(maxi(c0.y, 0), mini(c1.y, n.y - 1) + 1):
				if (lo + Vector2(cx, cz) * GRADE_IR).distance_to(Vector2(o.x, o.z)) < r:
					g.set_point_solid(Vector2i(cx, cz), true)
	for pp in publicas: # as estações públicas (não estão em mov.extras: são obstáculos do mundo.json)
		for o: Vector3 in _circulos_peca(pp):
			var r: float = o.z + FOLGA_IR
			for cx in range(maxi(floori((o.x - r - lo.x) / GRADE_IR), 0), mini(ceili((o.x + r - lo.x) / GRADE_IR), n.x - 1) + 1):
				for cz in range(maxi(floori((o.y - r - lo.y) / GRADE_IR), 0), mini(ceili((o.y + r - lo.y) / GRADE_IR), n.y - 1) + 1):
					if (lo + Vector2(cx, cz) * GRADE_IR).distance_to(Vector2(o.x, o.y)) < r:
						g.set_point_solid(Vector2i(cx, cz), true)
	var ch := Vector2i(roundi((h.x - lo.x) / GRADE_IR), roundi((h.y - lo.y) / GRADE_IR))
	g.set_point_solid(ch, false)
	var melhor := {}
	var melhor_d := INF
	for p in alvos:
		var centro := Vector2(p.x, p.z)
		for o: Vector3 in _circulos_peca(p):
			for k in 16:
				var q := Vector2(o.x, o.y) + Vector2.from_angle(TAU * k / 16.0) * (o.z + FOLGA_IR + 0.25)
				var cq := Vector2i(roundi((q.x - lo.x) / GRADE_IR), roundi((q.y - lo.y) / GRADE_IR))
				if not g.is_in_boundsv(cq) or g.is_point_solid(cq):
					continue
				var fim := lo + Vector2(cq) * GRADE_IR
				if _dist_peca(p, fim) > COLADO - 0.3 or not sem_parede(fim, centro):
					continue
				var r: PackedVector2Array = g.get_point_path(ch, cq)
				if r.is_empty():
					continue
				var d := 0.0
				for i in range(1, r.size()):
					d += r[i - 1].distance_to(r[i])
				if d < melhor_d:
					melhor_d = d
					if r.size() > 1:
						r.remove_at(0)
					melhor = {"r": r, "p": p}
	return melhor

# ---------- fornalha (2026-11-07: "o forno tá igual uma mesa de craft"): combustível, material e o que ficou pronto ----------
# A conta é do servidor (shared/simulacao.js avancarForno) e segue mesmo com você longe; aqui só mostra e anda as barrinhas.
func minha_fornalha_perto() -> String:
	if m.heroi == null:
		return ""
	var hp: Vector3 = m.heroi.position
	var melhor := ""
	var dm := float(D.lote.estacaoDist) + 0.4
	var pub := publica_perto(["fornalha"]) # o forninho público da ferraria também (cada um com a sua carga)
	if not pub.is_empty():
		melhor = str(pub.id)
		dm = Vector2(pub.x - hp.x, pub.z - hp.z).length()
	if meu == "" or not lotes.has(meu):
		return melhor
	for p in lotes[meu].pecas:
		if p.k == "fornalha" or p.k == "fogao":
			var d := Vector2(p.x - hp.x, p.z - hp.z).length()
			if d <= dm and sem_parede(Vector2(hp.x, hp.z), Vector2(p.x, p.z)):
				dm = d
				melhor = str(p.id)
	return melhor

# a fornalha/fogão `id` (minha ou pública) ainda está ao alcance, sem parede no meio (com folga de 0,6 m para não tremer)
func _fornalha_ainda_perto(id: String) -> bool:
	if id == "" or m.heroi == null:
		return false
	var hp: Vector3 = m.heroi.position
	var dm := float(D.lote.estacaoDist) + 0.6
	for p in publicas:
		if str(p.id) == id and p.k == "fornalha":
			return Vector2(p.x - hp.x, p.z - hp.z).length() <= dm
	if meu != "" and lotes.has(meu):
		for p in lotes[meu].pecas:
			if str(p.id) == id and (p.k == "fornalha" or p.k == "fogao"):
				return Vector2(p.x - hp.x, p.z - hp.z).length() <= dm and sem_parede(Vector2(hp.x, hp.z), Vector2(p.x, p.z))
	return false

var _forno_pedido := 0 # µs do toque em abrir a fornalha (o registro conta a espera pelo servidor)
func abrir_forno(id := "") -> void:
	if id == "":
		id = minha_fornalha_perto()
	if id == "" or not m.on():
		return
	forno_id = id
	_forno_pedido = Time.get_ticks_usec()
	m.rede("forno", {"acao": "abrir", "p": id})

func fechar_forno() -> void:
	painel_forno.visible = false

# o servidor mandou a fornalha (ao abrir, ou depois de pôr ou tirar)
func do_forno(ev: Dictionary) -> void:
	if str(ev.get("p", "")) != forno_id:
		return
	forno = ev
	forno_t = 0.0
	var tipo := str(ev.get("tipo", "fornalha"))
	if tipo != forno_tipo:
		forno_tipo = tipo
		forno_prato = ""
	var t0 := Time.get_ticks_usec()
	var abriu: bool = ev.get("abrir", false) and not painel_forno.visible
	if abriu:
		fogao_alvo = "" # o fogão abre no lugar que faz sentido (sem fogo: combustível; com fogo: panela)
		painel_forno.visible = true
		m.sons.tocar("pano", -6.0)
	# Com a fornalha ou o fogão funcionando o servidor manda o estado a cada peça pronta, quase sempre só com o preparo
	# (prog) e o fogo andando, e a janela era montada inteira de novo (Poco 29 e 30/11: ev:forno 3,5 a 5,9 s somados por
	# janela de 30 min). Se nada além disso mudou, as barras seguem andando pelo _passo_forno e a janela fica como está.
	var chave := _chave_forno(ev)
	if painel_forno.visible and (abriu or chave != _forno_chave):
		_montar_forno()
	_forno_chave = chave if painel_forno.visible else ""
	if abriu and m.lentidao:
		m.lentidao.menu_aberto("forno", t0, 0, roundi((t0 - _forno_pedido) / 1000.0) if _forno_pedido > 0 else -1)
		_forno_pedido = 0

var _forno_chave := ""
func _chave_forno(ev: Dictionary) -> String:
	var e := ev.duplicate()
	e.erase("prog") # anda sozinhos até o próximo aviso (_passo_forno)
	e.erase("fogo")
	return JSON.stringify([e, m.P.prog.get("mochila", []), forno_alvo, forno_tipo])

func _passo_forno(dt: float) -> void:
	if painel_forno == null or not painel_forno.visible or forno.is_empty():
		return
	forno_t += dt
	forno_pediu = maxf(0.0, forno_pediu - dt)
	var anda: bool = forno.get("anda", false)
	var dur := float(forno.get("dur", 0))
	var prog := float(forno.get("prog", 0)) + (forno_t if anda else 0.0)
	var fogo := float(forno.get("fogo", 0)) - (forno_t if anda else 0.0)
	var fmax := maxf(1.0, float(forno.get("fogoMax", 0)))
	barra_forno.value = clampf(prog / dur, 0.0, 1.0) if dur > 0 else 0.0
	barra_fogo.value = clampf(fogo / fmax, 0.0, 1.0)
	# acabou uma peça ou a lenha: pede a conta nova ao servidor (no máximo uma vez por segundo)
	if anda and forno_pediu <= 0.0 and (prog >= dur or fogo <= 0.0):
		forno_pediu = 1.0
		m.rede("forno", {"acao": "abrir", "p": forno_id})

func _nome(k: String) -> String:
	return str(D.itens.get(k, {}).get("nome", k)) if D.has("itens") else k

func _montar_tela_forno() -> void:
	painel_forno = PanelContainer.new()
	painel_forno.add_theme_stylebox_override("panel", Menu.caixa(Color(Menu.FUNDO, 0.96), Menu.OURO.darkened(0.25), 2, 10, 10))
	painel_forno.set_anchors_preset(Control.PRESET_CENTER)
	painel_forno.grow_horizontal = Control.GROW_DIRECTION_BOTH
	painel_forno.grow_vertical = Control.GROW_DIRECTION_BOTH
	painel_forno.visible = false
	tela.add_child(painel_forno)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 6)
	painel_forno.add_child(col)
	var topo := HBoxContainer.new()
	col.add_child(topo)
	var ti := Menu.rotulo("Fornalha", 20, Menu.OURO)
	ti.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	topo.add_child(ti)
	titulo_forno = ti
	var fe := _botao("Fechar", fechar_forno, false, 18)
	fe.custom_minimum_size = Vector2(120, 46)
	topo.add_child(fe)
	caixa_forno = VBoxContainer.new()
	col.add_child(caixa_forno)
	barra_fogo = _barra_forno(Color("ff7a2a"), Color("ffc070"))
	barra_forno = _barra_forno(Color("e0a94a"), Color("ffe2a0"))
	txt_forno = Menu.rotulo("", 14, Menu.APAGADO)
	txt_forno.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	txt_forno.custom_minimum_size = Vector2(7 * 60, 0)
	col.add_child(txt_forno)
	txt_moch_forno = Menu.rotulo("Mochila (toque para pôr na fornalha)", 16, Menu.APAGADO)
	col.add_child(txt_moch_forno)
	var sc := ScrollContainer.new()
	sc.custom_minimum_size = Vector2(7 * 60 + 12 + 22, 2 * 60 + 6) # itens + respiro + barra larga (como no baú)
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	Menu.barra_larga(sc)
	col.add_child(sc)
	rolar_bau.append(sc) # arrastar em cima dos itens também rola
	sc.set_meta("arrasto_proprio", true)
	var margem := MarginContainer.new()
	margem.add_theme_constant_override("margin_right", 12)
	sc.add_child(margem)
	grade_forno = GridContainer.new()
	grade_forno.columns = 7
	grade_forno.add_theme_constant_override("h_separation", 4)
	grade_forno.add_theme_constant_override("v_separation", 4)
	margem.add_child(grade_forno)

func _barra_forno(cor: Color, borda: Color) -> ProgressBar:
	var b := ProgressBar.new()
	b.min_value = 0.0
	b.max_value = 1.0
	b.show_percentage = false
	b.custom_minimum_size = Vector2(64, 10)
	b.add_theme_stylebox_override("background", Menu.caixa(Color(0.05, 0.04, 0.03), Menu.OURO.darkened(0.5), 1, 4))
	b.add_theme_stylebox_override("fill", Menu.caixa(cor, borda, 1, 4))
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return b

# um lugar da fornalha: título, a célula (toque para tirar) e, embaixo, a barrinha (fogo ou preparo)
func _lugar_forno(titulo: String, lugar: String, barra, marcado: bool) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 3)
	v.add_child(Menu.rotulo(titulo, 14, Menu.OURO if marcado else Menu.APAGADO))
	var it = forno.get(lugar)
	var fn := func():
		# André 2026-11-26: o 1º toque num lugar só o seleciona; o 2º devolve o que está nele para a bolsa (o "Pronto" já sai no 1º)
		if forno_tipo == "fogao" and lugar != "sai" and fogao_alvo != lugar:
			fogao_alvo = lugar # André 2026-11-21: toca no combustível e aparece a lenha; na panela, os pratos
			_montar_forno()
		elif forno_tipo != "fogao" and lugar != "sai" and forno_alvo != lugar:
			forno_alvo = lugar # o item que você tocar na bolsa vai para o lugar selecionado
			_montar_forno()
		elif forno.get(lugar) != null:
			_tirar_forno(forno.get(lugar), lugar)
	var cel: Button = m.menu.celula(it, marcado, fn, 64)
	v.add_child(cel)
	if barra != null:
		if barra.get_parent():
			barra.get_parent().remove_child(barra)
		v.add_child(barra)
	return v

func _montar_forno() -> void:
	for b in [barra_fogo, barra_forno]: # as barrinhas são sempre as mesmas: saem antes de apagar a linha velha
		if b.get_parent():
			b.get_parent().remove_child(b)
	for n in caixa_forno.get_children():
		n.queue_free()
	# as células da grade (mochila e Baú do Clã) ficam: _celulas no fim refaz só as que mudaram (FPS parte 53)
	if forno_tipo == "fogao":
		_montar_fogao()
		return
	titulo_forno.text = "Fornalha"
	txt_moch_forno.visible = true
	grade_forno.get_parent().get_parent().visible = true
	txt_moch_forno.text = "Mochila (toque para pôr na fornalha)"
	var cfg: Dictionary = D.get("fornalha", {})
	var comb: Dictionary = cfg.get("combustivel", {})
	var rec: Dictionary = cfg.get("receitas", {})
	var ent2k := {} # o que vai no Material 2 (o aço pede carvão)
	for rk in rec:
		if rec[rk].has("ent2"):
			ent2k[str(rec[rk].ent2.k)] = true
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 16)
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	caixa_forno.add_child(h)
	# André 2026-11-26: os dois materiais em cima, o combustível embaixo; a barrinha de preparo fica no Pronto (só o
	# combustível "gasta", então só ele tem a barra de consumo)
	h.add_child(_lugar_forno("Material", "ent", null, forno_alvo == "ent"))
	h.add_child(_lugar_forno("Material 2", "ent2", null, forno_alvo == "ent2"))
	var seta := Menu.rotulo("→", 30, Menu.OURO)
	seta.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(seta)
	h.add_child(_lugar_forno("Pronto", "sai", barra_forno, false))
	var h2 := HBoxContainer.new()
	h2.alignment = BoxContainer.ALIGNMENT_CENTER
	caixa_forno.add_child(h2)
	h2.add_child(_lugar_forno("Combustível", "comb", barra_fogo, forno_alvo == "comb"))
	# o que está acontecendo, em poucas palavras
	var t := ""
	var faz := str(forno.get("faz", ""))
	var pede2 = forno.get("pede2")
	if str(forno.get("precisa", "")) != "":
		t = Idioma.frase("%s só sai com %s no combustível." % [_nome(faz), _nome(str(forno.precisa)).to_lower()])
	elif pede2 != null:
		t = Idioma.frase("%s pede mais %d %s no Material 2." % [_nome(faz), int(pede2.n), _nome(str(pede2.k)).to_lower()])
	elif forno.get("anda", false):
		t = Idioma.frase("Funcionando: %s a cada %d s." % [_nome(faz), int(forno.get("dur", 0))])
	elif forno.get("ent") == null:
		t = Idioma.frase("Ponha o material e o combustível.")
	elif forno.get("comb") == null and float(forno.get("fogo", 0)) <= 0.0:
		t = Idioma.frase("Sem combustível.")
	elif forno.get("sai") != null and str(forno.sai.k) != faz:
		t = Idioma.frase("Tire o pronto.")
	else:
		t = Idioma.frase("Parada.")
	txt_forno.text = t # a frase já saiu traduzida (inglês)
	# mochila: só o que entra na fornalha
	var lista := []
	var moch: Array = m.P.prog.get("mochila", [])
	for i in moch.size():
		var it = moch[i]
		if it == null:
			continue
		var k := str(it.k)
		var e_comb := comb.has(k)
		var e_mat := rec.has(k)
		var e_mat2 := ent2k.has(k)
		if not e_comb and not e_mat and not e_mat2:
			continue
		var onde: Array = []
		if e_comb:
			onde.append("comb")
		if e_mat:
			onde.append("ent")
		if e_mat2:
			onde.append("ent2")
		var lugar: String = forno_alvo if forno_alvo in onde else str(onde[0]) # o selecionado, se serve; senão o primeiro que serve
		var fn := func():
			if not _bau_arrastou:
				forno_alvo = lugar # o lugar onde foi fica selecionado
				_por_forno(it, lugar, i)
		lista.append([["forno", i, lugar] + m.menu.chave_da_peca(it), func():
			var cel: Button = m.menu.celula(it, false, fn, 56)
			return cel])
	_celulas_bau_cla(func(k: String) -> Array: # Baú do Clã ao alcance (André 2026-11-29)
		var onde: Array = []
		if comb.has(k):
			onde.append("comb")
		if rec.has(k):
			onde.append("ent")
		if ent2k.has(k):
			onde.append("ent2")
		return onde, lista)
	_celulas(grade_forno, lista)

# o que o Baú do Clã tem e serve na fornalha ou no fogão (o servidor manda em forno.bm = [[lugar no baú, k, n]] só quando a mesa é do clã)
# vai na mesma grade da mochila, com uma estrelinha de ouro no canto para distinguir. onde_serve(k) -> lugares onde o item pode ir;
# as células entram em lista ([chave, fazer], FPS parte 53), que o _celulas põe na grade
func _celulas_bau_cla(onde_serve: Callable, lista: Array) -> void:
	for b in forno.get("bm", []):
		var ci := int(b[0])
		var k := str(b[1])
		var onde: Array = onde_serve.call(k)
		if onde.is_empty():
			continue
		var it := {"k": k, "n": int(b[2])}
		var lugar: String = forno_alvo if forno_alvo in onde else str(onde[0])
		var fn := func():
			if not _bau_arrastou:
				forno_alvo = lugar
				_por_forno(it, lugar, -1, true, ci)
		lista.append([["cla", ci, lugar] + m.menu.chave_da_peca(it), func():
			var cel: Button = m.menu.celula(it, false, fn, 56)
			cel.tooltip_text = "Baú do Clã"
			cel.add_child(_estrela_cla())
			return cel])

# a estrelinha de ouro no canto da célula do Baú do Clã, desenhada (André 2026-12-23: "a fornalha ainda dá lagg": a ★ em
# texto não existe na fonte do jogo e o Godot procurava outra fonte no sistema a cada célula; Poco: 808 ms para abrir a
# fornalha da cidade com o Baú do Clã cheio). Mesmo lugar, tamanho e cor da ★ de antes
const ESTRELA_PONTOS := 5
static var _estrela_pts := PackedVector2Array()
static func _estrela_cla() -> Control:
	if _estrela_pts.is_empty():
		for i in ESTRELA_PONTOS * 2:
			var a := -PI / 2.0 + i * PI / ESTRELA_PONTOS
			var r := 6.0 if i % 2 == 0 else 2.6
			_estrela_pts.append(Vector2(9.0, 9.5) + Vector2(cos(a), sin(a)) * r)
	var e := Control.new()
	e.set_anchors_preset(Control.PRESET_TOP_LEFT)
	e.size = Vector2(18, 18)
	e.mouse_filter = Control.MOUSE_FILTER_IGNORE
	e.draw.connect(func(): e.draw_colored_polygon(_estrela_pts, Menu.OURO))
	return e

# pôr na fornalha ou no fogão (André 2026-11-17 e 2026-12-01: "mesmo padrão dos outros: toco e escolho quanto vai, 50, 200, setinha"):
# pilha abre a janelinha do menu.gd (pedir_qtd) com o máximo que cabe no lugar; cheio ou um só vai direto (o servidor avisa se não couber)
func _por_forno(it: Dictionary, lugar: String, i: int, cla := false, c := -1) -> void:
	var tem := int(it.get("n", 1))
	var atual = forno.get(lugar)
	if atual != null and str(atual.get("k", "")) == str(it.k):
		var pilha := int(D.get("fornalha", {}).get("max", 0)) if forno_tipo != "fogao" else 0
		if pilha <= 0:
			pilha = int(D.get("itens", {}).get(str(it.k), {}).get("pilha", 50))
		tem = mini(tem, pilha - int(atual.get("n", 0)))
	elif forno_tipo != "fogao":
		tem = mini(tem, int(D.get("fornalha", {}).get("max", tem)))
	var msg := {"acao": "por", "p": forno_id, "lugar": lugar, "i": i}
	if cla:
		msg["cla"] = true
		msg["c"] = c
	if tem <= 1:
		m.rede("forno", msg)
		return
	m.menu.pedir_qtd(it, tem, "Pôr", func(n: int):
		msg["n"] = n
		m.rede("forno", msg))

# tirar da fornalha ou do fogão com a mesma janelinha (André 2026-12-01); a panela do fogão devolve os ingredientes de uma vez, sem janelinha
func _tirar_forno(it: Dictionary, lugar: String) -> void:
	var msg := {"acao": "tirar", "p": forno_id, "lugar": lugar}
	var n := int(it.get("n", 1))
	if n <= 1 or (forno_tipo == "fogao" and lugar == "ent"):
		m.rede("forno", msg)
		return
	m.menu.pedir_qtd(it, n, "Pegar" if lugar == "sai" else "Tirar", func(q: int):
		msg["n"] = q
		m.rede("forno", msg))

# ---------- fogão a lenha (André 2026-11-07: "que nem a fornalha: coloco o combustível e os itens lá e posso sair") ----------
# Combustível como a fornalha; na panela vai o prato escolhido (os ingredientes saem da mochila na hora). A conta é do
# servidor (shared/simulacao.js forno com FOGAO) e segue com você longe.
func _montar_fogao() -> void:
	titulo_forno.text = "Fogão a lenha"
	txt_moch_forno.text = "Mochila (toque na lenha ou no carvão para pôr no fogo)"
	var cfg: Dictionary = D.get("fogao", {})
	var comb: Dictionary = cfg.get("combustivel", {})
	var rec: Dictionary = cfg.get("receitas", {})
	var na_panela = forno.get("ent")
	if na_panela != null:
		forno_prato = str(na_panela.k)
	elif forno_prato == "" or not rec.has(forno_prato):
		forno_prato = str(rec.keys()[0]) if not rec.is_empty() else ""
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 16)
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	caixa_forno.add_child(h)
	if fogao_alvo == "":
		var tem_fogo: bool = forno.get("comb") != null or float(forno.get("fogo", 0)) > 0.0
		fogao_alvo = "ent" if tem_fogo or na_panela != null else "comb"
	var na_lenha := fogao_alvo == "comb"
	h.add_child(_lugar_forno("Combustível", "comb", barra_fogo, na_lenha))
	h.add_child(_lugar_forno("Panela", "ent", barra_forno, not na_lenha))
	var seta := Menu.rotulo("→", 30, Menu.OURO)
	seta.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(seta)
	h.add_child(_lugar_forno("Pronto", "sai", null, false))
	# os pratos: toque para escolher; embaixo os ingredientes e quantos pôr
	var pr := HBoxContainer.new()
	pr.add_theme_constant_override("separation", 6)
	pr.alignment = BoxContainer.ALIGNMENT_CENTER
	if not na_lenha:
		caixa_forno.add_child(pr)
	for k in rec:
		var kk := str(k)
		var fn := func():
			forno_prato = kk
			_montar_forno()
		pr.add_child(m.menu.celula({"k": kk, "n": 1}, kk == forno_prato, fn, 52))
	var t := ""
	if na_lenha:
		t = Idioma.frase("Toque na lenha ou no carvão da mochila para pôr no fogo. Toque na panela para escolher o prato.") + " "
	if forno_prato != "" and not na_lenha:
		var R: Dictionary = rec[forno_prato]
		var ing: Dictionary = R.get("ing", {})
		var falta := false
		var mats := HBoxContainer.new() # André 2026-11-14: ingredientes em ícone x/y, igual a tudo que se cria
		mats.add_theme_constant_override("separation", 6)
		var cabe := 999
		for k in ing:
			var tem: int = m.P.contar_mat(str(k))
			mats.add_child(m.menu.icone_material(str(k), tem, int(ing[k])))
			cabe = mini(cabe, tem / maxi(1, int(ing[k])))
			if tem < int(ing[k]):
				falta = true
		var nv := int(R.get("nivel", 1))
		var baixo: bool = not m.P.prof_ok("coz", nv, str(R.get("faz", forno_prato)))
		var linha := HBoxContainer.new()
		linha.add_theme_constant_override("separation", 8)
		caixa_forno.add_child(linha)
		var col := VBoxContainer.new()
		col.add_theme_constant_override("separation", 2)
		col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		col.custom_minimum_size = Vector2(250, 0)
		linha.add_child(col)
		var desc := Menu.rotulo("%s (%d s, Nv %d)" % [_nome(forno_prato), int(R.get("dur", 0)), nv], 14, Menu.APAGADO if falta or baixo else Menu.TEXTO)
		desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		col.add_child(desc)
		col.add_child(mats)
		var por := func(n: int):
			m.rede("forno", {"acao": "por", "p": forno_id, "lugar": "ent", "r": forno_prato, "n": n})
		for q in [1, 5]:
			var b := _botao("+%d" % q, por.bind(q), not falta and not baixo, 16)
			b.custom_minimum_size = Vector2(56, 42)
			b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			linha.add_child(b)
		var bm := _botao("Máx", por.bind(99), not falta and not baixo, 16)
		bm.custom_minimum_size = Vector2(64, 42)
		bm.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		linha.add_child(bm)
		if baixo:
			t = Idioma.frase("Precisa de Cozinheiro Nv %d." % nv) + " "
		elif falta:
			t = Idioma.frase("Faltam ingredientes (dá para fazer %d)." % maxi(0, cabe)) + " "
	if forno.get("anda", false):
		t += Idioma.frase("Cozinhando: sai %s a cada %d s. Pode ir embora, o fogão continua." % [_nome(str(forno.get("faz", ""))), int(forno.get("dur", 0))])
	elif na_panela == null and not na_lenha:
		t += Idioma.frase("Escolha o prato e toque em +1, +5 ou Máx: os ingredientes vão da mochila para a panela.")
	elif na_panela == null:
		pass
	elif forno.get("comb") == null and float(forno.get("fogo", 0)) <= 0.0:
		t += Idioma.frase("Sem fogo: ponha lenha ou carvão no combustível.")
	elif forno.get("sai") != null and str(forno.sai.k) != str(forno.get("faz", "")):
		t += Idioma.frase("Tire o que está pronto para começar outro prato.")
	else:
		t += Idioma.frase("Parado: o lugar de pronto encheu.")
	if not na_lenha:
		t += " " + Idioma.frase("Toque no combustível para pôr lenha. Tocar na panela devolve os ingredientes do que não cozinhou.")
	txt_forno.text = t # cada frase já saiu traduzida (inglês)
	# mochila: só o que vai no fogo, e só com o combustível escolhido
	txt_moch_forno.visible = na_lenha
	grade_forno.get_parent().get_parent().visible = na_lenha
	var lista := []
	var moch: Array = m.P.prog.get("mochila", [])
	for i in moch.size():
		var it = moch[i]
		if not na_lenha or it == null or not comb.has(str(it.k)):
			continue
		var fn := func():
			if not _bau_arrastou:
				_por_forno(it, "comb", i)
		lista.append([["fogao", i] + m.menu.chave_da_peca(it), func(): return m.menu.celula(it, false, fn, 56)])
	if na_lenha: # Baú do Clã ao alcance (André 2026-11-29): a lenha e o carvão dele também vão no fogo
		_celulas_bau_cla(func(k: String) -> Array: return ["comb"] if comb.has(k) else [], lista)
	_celulas(grade_forno, lista) # FPS parte 53: só as células que mudaram
	# os pratos na hora (aba Criar, como antes) continuam aqui
	var na_hora := _botao("Cozinhar na hora (aba Criar)", func():
		fechar_forno()
		m.menu.abrir_estacao(), false, 15)
	na_hora.custom_minimum_size = Vector2(0, 40)
	na_hora.size_flags_horizontal = Control.SIZE_SHRINK_END
	caixa_forno.add_child(na_hora)

# troca a aba da barra de construção (Casa, Móveis, Fazenda, Cidade, Ruas)
func trocar_aba(k: String) -> void:
	aba = k
	if modo2d and not (k in ["cidade", "ruas"]):
		_sair_2d()
	if ativo:
		_mostrar_borda(true) # Cidade/Ruas: a terra da cidade; as outras: o terreno
	sel = {"casa": "fundacao", "moveis": "bancada", "cidade": "mover" if modo2d else "cid:casa", "ruas": "chao:1"}.get(k, "arar")
	if k != "casa":
		andar = "terreo" # móveis e fazenda são do chão
	elif andar == "telhado":
		sel = "telhado"
	_montar_itens()

# a peça é do andar escolhido? (telhado no andar Telhado; o resto no Térreo)
func no_andar(k: String) -> bool:
	return (tipo_peca(k) == "telhado") == (andar == "telhado")

func trocar_andar(a: String) -> void:
	andar = a
	if a == "telhado":
		aba = "casa"
		if sel != "desmontar":
			sel = "telhado"
	elif sel == "telhado":
		sel = "fundacao"
	_montar_itens()

# quadrado da barra (Quimera bhi): ícone, número embaixo à direita, aro dourado no escolhido, apagado sem material
func _slot(k: String, ico: String, numero: String, escolhido: bool, tem: bool, cor_ico := Color.WHITE, rotulo := "") -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(84, 92)
	if rotulo == "":
		rotulo = _nome_slot(k)
	Menu.estilo_botao(b, escolhido)
	if escolhido:
		var st: StyleBoxFlat = Menu.caixa(Menu.FUNDO3, Menu.OURO_CLARO, 3, 8)
		b.add_theme_stylebox_override("normal", st)
		b.add_theme_stylebox_override("hover", st)
	var t := TextureRect.new()
	t.texture = Menu.icone_tex(ico)
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.set_anchors_preset(Control.PRESET_FULL_RECT)
	# pintado ocupa ~78% do quadrado (direção de arte, 2026-11-06); o traço antigo segue no tamanho de antes
	var pintado: bool = t.texture != null and not t.texture.resource_path.ends_with(".svg")
	t.offset_left = 8 if pintado else 18
	t.offset_right = -8 if pintado else -18
	t.offset_top = 3 if pintado else 8
	t.offset_bottom = -23 if pintado else -34
	t.modulate = Menu.tinta(t.texture, cor_ico if tem else Color(cor_ico, 0.38))
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(t)
	var nm := Menu.rotulo(rotulo, 14, Color("f3e6c8") if tem else Color(0.85, 0.8, 0.72, 0.6))
	nm.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	nm.grow_vertical = Control.GROW_DIRECTION_BEGIN
	nm.offset_bottom = -4
	nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	nm.clip_text = true
	nm.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(nm)
	if numero != "": # quantas tem prontas: no canto de cima, à direita
		var n := Menu.rotulo(numero, 18, Color.WHITE if tem else Color("e0a090"))
		n.set_anchors_preset(Control.PRESET_TOP_RIGHT)
		n.grow_horizontal = Control.GROW_DIRECTION_BEGIN
		n.offset_right = -6
		n.offset_top = 2
		n.add_theme_constant_override("outline_size", 4)
		n.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
		n.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(n)
	if k == "regar" and m.P.contar("regador") > 0:
		Menu.barra_agua(b, m.P.agua_frac())
	b.pressed.connect(func(): escolher(k))
	return b

# nome curto embaixo do quadrado
func _nome_slot(k: String) -> String:
	if k.begins_with("plantar:"):
		var pl = D.plantas.get(k.substr(8))
		return str(pl.nome) if pl else "Plantar"
	if k.begins_with("arvore:") and m.plantio:
		return str(m.plantio.tipos().get(k.substr(7), {}).get("nome", "Árvore")).split(" ")[0]
	if D.construcoes.has(k): # nome comprido ("Fundação de pedra"): só a primeira palavra cabe no quadrado
		var nome := str(D.construcoes[k].nome)
		return nome.split(" ")[0] if nome.length() > 11 else nome
	return {"desmontar": "Desmontar", "arar": "Arar", "regar": "Regar", "colher": "Colher", "cortar": "Cortar", "tirar": "Desfazer"}.get(k, "")

# quantas peças dá para fazer com o que tenho na mochila
func _quantas(custo: Dictionary) -> int:
	var n := 999
	for k in custo:
		n = mini(n, int(m.P.contar_mat(k) / maxi(1, int(custo[k]))))
	return n

func _montar_itens() -> void:
	for b in _botoes_abas:
		Menu.estilo_botao(_botoes_abas[b], b == aba)
	for n in linha_itens.get_children():
		n.queue_free()
	var L = lotes.get(meu)
	var pc: Label = linha_abas.get_node("pecas")
	pc.max_lines_visible = 2
	pc.text = Idioma.frase(("Peças %d/%d" % [L.pecas.size(), max_pecas(L, D.lote)] if L else "") if aba != "fazenda" else "Arar → Plantar → Regar → Colher · Vigor %d · Água %d/%d" % [int(m.P.vigor()), agua_regador(), int(D.horta.get("agua", 20))])
	var nome := ""
	if na_area: # Fazenda na área de plantio: só as mudas de árvore
		pc.text = Idioma.t("Área de plantio · Vigor %d") % int(m.P.vigor())
		var TA: Dictionary = m.plantio.tipos()
		var alguma := false
		for k in TA:
			var n_a: int = m.P.contar("semente_" + k)
			if n_a > 0 or arvore == k:
				alguma = true
				linha_itens.add_child(_slot("arvore:" + k, "it_semente_" + k, str(n_a), arvore == k, n_a > 0, Color(str(TA[k].get("copa", "#7aa04a"))).lightened(0.15)))
		linha_itens.add_child(_slot("cortar", "it_lenha", "", sel == "cortar", true))
		if sel == "cortar":
			nome = "Colher árvore: arraste sobre as árvores adultas que você plantou"
		elif alguma:
			nome = "Plantar %s (%d sementes · a Rosa vende)" % [str(TA.get(arvore, {}).get("nome", "")).to_lower(), m.P.contar("semente_" + arvore)]
		else:
			nome = "Sem semente de árvore (a Rosa vende)"
	elif aba == "cidade" or aba == "ruas": # construção livre da cidade do clã (André 2026-12-17): ícones grandes dos prédios, a obra pede o material
		var Bc: Dictionary = m.base_cla.minha() if m.base_cla else {}
		var Ci: Dictionary = Bc.get("cid", {}) if Bc.get("cid") is Dictionary else {}
		var gov = Ci.get("gov")
		if gov is Dictionary and aba == "cidade": # a Casa do Governador em obra (André 2026-12-18): só entregar o material
			if sel != "gov":
				sel = "gov"
			var partes := []
			for r in gov.c:
				partes.append("%s %d/%d" % [Idioma.frase(str(D.itens.get(r, {}).get("nome", r))).to_lower(), int(gov.m.get(r, 0)), int(gov.c[r])])
			pc.text = Idioma.frase("Casa do Governador em obra") + " · " + " · ".join(PackedStringArray(partes))
			if float(gov.get("fim", 0)) > 0.0:
				pc.text += "\n" + Idioma.t("Pronta em %s") % m.base_cla.tempo_falta(float(gov.fim))
			pc.max_lines_visible = 2
			linha_itens.add_child(_slot("gov", "it_lenha", "", true, float(gov.get("fim", 0)) == 0.0, Color.WHITE, "Entregar"))
			nome = "Entregar lenha e pedra na obra (da mochila e do Baú do Clã)" if float(gov.get("fim", 0)) == 0.0 else "Material todo entregue: a obra termina sozinha"
		else:
			if Ci.is_empty():
				pc.text = Idioma.frase("Funde a base do clã para construir a cidade")
			else:
				pc.text = Idioma.t("%s · %d prédios") % [Idioma.frase(str(D.cidade.eras[int(Ci.era)])), (Ci.get("pr", []) as Array).size()]
			pc.max_lines_visible = 2
			# quantos de cada a cidade já tem, prontos ou em obra (André 2026-12-19: "casas 6, capela 1... se não tiver, 0")
			var conta := {}
			for o in Ci.get("pr", []):
				conta[str(o[0])] = int(conta.get(str(o[0]), 0)) + 1
			for k in (D.cidade.predios if aba == "cidade" else {}):
				var T: Dictionary = D.cidade.predios[k]
				if T.get("fixo", false): # o Armazém já vem com a cidade (só Mover)
					continue
				var abre := int(T.get("era", 1)) <= int(Ci.get("era", 1)) # sem material também acende: a obra espera o material
				var gk := _guardados(k) # os guardados (André 2026-12-21): "3+2" = 3 na cidade e 2 guardados
				linha_itens.add_child(_slot("cid:" + k, "cid_" + k, "" if Ci.is_empty() else str(int(conta.get(k, 0))) + ("+%d" % gk if gk > 0 else ""), sel == "cid:" + k, (abre or gk > 0) and not Ci.is_empty(), Color.WHITE, str(T.nome)))
				if sel == "cid:" + k and gk > 0:
					nome = Idioma.t("%s · %d guardado: volta como estava, sem custo") % [Idioma.frase(str(T.nome)), gk]
				elif sel == "cid:" + k:
					var faz := ""
					if T.has("farm"): # o farm (André 2026-12-20): o que põe no Baú do Clã por hora
						var fk: Array = (T.farm as Dictionary).keys()
						faz = ("farma %s por hora" % " ou ".join(PackedStringArray(fk.map(func(x): return "%d %s" % [int(T.farm[x]), str(D.itens.get(x, {}).get("nome", x)).to_lower()])))) if fk.size() > 1 else "farma %d %s por hora" % [int(T.farm[fk[0]]), str(D.itens.get(fk[0], {}).get("nome", fk[0])).to_lower()]
					elif k == "totem":
						faz = "teleporte para a sua raça"
					nome = "%s · %s · %s · obra %d h" % [T.nome, faz, custo_cidade_txt(T.custo), int(T.obraH)]
			# aba Ruas: pintar o chão com terra, pedrinha e a borracha (arrastar o dedo no chão da cidade)
			# André 2026-12-19: terra reta, terra pincel, pedra reta, pedra pincel, grama (só pincel) e apagar
			const RUAS_ICONE := ["cid_chao_apagar", "cid_chao_terra", "cid_chao_pedra", "cid_chao_terra_pincel", "cid_chao_pedra_pincel", "cid_chao_grama"]
			const RUAS_NOME := ["Apagar", "Terra reta", "Pedra reta", "Terra pincel", "Pedra pincel", "Grama"]
			const RUAS_DICA := ["Apagar o chão pintado: arraste o dedo por cima", "Estrada de terra reta: arraste o dedo no chão da cidade",
				"Estrada de pedrinha reta: arraste o dedo no chão da cidade", "Pincel de terra: arraste o dedo e faça curvas e diagonais",
				"Pincel de pedrinha: arraste o dedo e faça curvas e diagonais", "Pincel de grama: pinte grama por cima da terra e das ruas"]
			for t in ([1, 3, 2, 4, 5, 0] if aba == "ruas" else []):
				var kc := "chao:%d" % t
				linha_itens.add_child(_slot(kc, RUAS_ICONE[t], "", sel == kc, not Ci.is_empty(), Color.WHITE, RUAS_NOME[t]))
				if sel == kc:
					nome = RUAS_DICA[t]
			if aba == "cidade":
				linha_itens.add_child(_slot("mover", "cs_mover", "", sel == "mover", not Ci.is_empty(), Color.WHITE, "Mover"))
				linha_itens.add_child(_slot("guardar", "cs_bau", "", sel == "guardar", not Ci.is_empty(), Color.WHITE, "Guardar"))
				linha_itens.add_child(_slot("desmontar", "cs_desmontar", "", sel == "desmontar", true, Color("ffb3a3")))
				linha_itens.add_child(_slot("resetar", "desfazer", "", false, not Ci.is_empty(), Color("ffb3a3"), "Resetar"))
			if sel == "mover":
				nome = ("Mudar um prédio pronto de lugar: mire nele, toque em Pegar e leve a sombra (custa %d%% do material, fica parado umas horas)" % int(float(D.cidade.get("mover", {}).get("parte", 0.25)) * 100.0)) if _mover_custa() else "Mudar um prédio pronto de lugar: toque nele e depois onde ele vai (de graça, na hora)"
			if sel == "guardar":
				nome = "Guardar um prédio: sai da cidade inteiro e fica aqui no martelo, para pôr de novo sem custo"
			if sel == "desmontar":
				nome = "Derrubar um prédio da cidade (metade do material volta ao Baú do Clã)"
	elif aba != "fazenda":
		# o número é quantas dessa peça já estão criadas na mochila (prontas para colocar)
		for k in D.construcoes:
			var C: Dictionary = D.construcoes[k]
			if str(C.get("aba", "moveis")) != aba or not no_andar(k):
				continue
			var q: int = m.P.contar("obra_" + k)
			linha_itens.add_child(_slot(k, "cs_" + k, str(q), sel == k, q > 0 or motivo_criar(k) == ""))
			if sel == k:
				nome = "%s · tem %d · criar: %s%s" % [C.nome, q, custo_txt(C.custo), " (bancada perto)" if C.get("bancada", false) else ""]
		linha_itens.add_child(_slot("desmontar", "cs_desmontar", "", sel == "desmontar", true, Color("ffb3a3")))
		if sel == "desmontar":
			nome = "Desmontar no %s (a peça volta para a mochila)" % ("telhado" if andar == "telhado" else "térreo")
	else:
		linha_itens.add_child(_slot("arar", "cs_enxada" if m.P.contar("enxada") > 0 else "cs_arar", "", sel == "arar", m.P.contar("enxada") > 0))
		var alguma := false
		for k in D.plantas:
			var n_sem: int = m.P.contar("semente_" + k)
			if n_sem <= 0 and not (sel == "plantar" and semente == k):
				continue
			alguma = true
			linha_itens.add_child(_slot("plantar:" + k, "it_semente_" + k, str(n_sem), sel == "plantar" and semente == k, n_sem > 0, Color(str(D.plantas[k].cor)).lightened(0.25)))
		if not alguma:
			linha_itens.add_child(_slot("plantar:" + semente, "it_semente_" + semente, "0", false, false))
		if m.plantio: # mudas de árvore (as que tem na mochila), quadrado de 4 m
			var TA: Dictionary = m.plantio.tipos()
			for k in TA:
				var n_a: int = m.P.contar("semente_" + k)
				if n_a > 0 or (sel == "arvore" and arvore == k):
					linha_itens.add_child(_slot("arvore:" + k, "it_semente_" + k, str(n_a), sel == "arvore" and arvore == k, n_a > 0, Color(str(TA[k].get("copa", "#7aa04a"))).lightened(0.15)))
		linha_itens.add_child(_slot("regar", "cs_regar", "", sel == "regar", m.P.contar("regador") > 0))
		linha_itens.add_child(_slot("colher", "it_colheita", "", sel == "colher", true))
		linha_itens.add_child(_slot("cortar", "it_lenha", "", sel == "cortar", true))
		linha_itens.add_child(_slot("tirar", "desfazer", "", sel == "tirar", true))
		nome = {"arar": "Arar a terra", "regar": "Regar (a terra fica molhada %d h)" % int(D.horta.rega), "colher": "Colher", "cortar": "Colher árvore: arraste sobre as árvores adultas que você plantou", "tirar": "Desfazer a terra arada"}.get(sel, "")
		if sel == "plantar":
			nome = "Plantar %s (%d sementes · a Rosa vende)" % [str(D.plantas[semente].nome).to_lower(), m.P.contar("semente_" + semente)]
		elif sel == "arvore" and m.plantio:
			nome = "Plantar %s (%d sementes · a Rosa vende)" % [str(m.plantio.tipos().get(arvore, {}).get("nome", "")).to_lower(), m.P.contar("semente_" + arvore)]
		var f := _criar_qual()
		if f != "":
			nome = "Falta %s · criar: %s%s" % [str(D.itens[f].nome).to_lower(), custo_txt(dados_criar(f).custo), " (bancada perto)" if dados_criar(f).get("bancada", false) else ""]
	txt_nome.text = Idioma.frase(nome)
	var cq := _criar_qual()
	b_criar.visible = cq != ""
	b_criar.disabled = cq != "" and motivo_criar(cq) != ""
	Menu.estilo_botao(b_criar, cq != "" and m.P.contar(item_criado(cq)) < 1)
	if b_salvar_cid:
		b_salvar_cid.visible = not plano_cid.is_empty()
		b_salvar_cid.text = Idioma.t("Salvar (%d)") % plano_cid.size()
		Menu.estilo_botao(b_salvar_cid, true)
		b_descartar_cid.visible = not plano_cid.is_empty()
	if b_2d:
		b_2d.visible = aba in ["cidade", "ruas"] and _cidade_minha().has("raio")
		b_2d.text = Idioma.frase("Ver em 3D" if modo2d else "Ver de cima")
		Menu.estilo_botao(b_2d, modo2d)
	b_girar.visible = aba != "fazenda" and aba != "ruas" and sel != "desmontar" and sel != "consertar" and not sel.begins_with("cons:") and tipo_peca(sel) != "fundacao" # telhado gira: vira a rampa (2026-11-05)
	for a in _botoes_andar:
		Menu.estilo_botao(_botoes_andar[a], a == andar)
	if linha_andares:
		linha_andares.visible = aba == "casa" or aba == "moveis"
	b_ok.set_meta("pt", {"desmontar": "Desmontar", "arar": "Arar", "plantar": "Plantar", "arvore": "Plantar", "regar": "Regar", "colher": "Colher", "tirar": "Desfazer"}.get(sel, "Colocar")) # o texto em português (o Idioma traduz e troca de novo ao mudar o idioma)
	b_ok.text = Idioma.frase(str(b_ok.get_meta("pt")))
	Menu.estilo_botao(b_ok, true)
	var n_plano: int = plano.quantos() if plano else 0
	if aba == "fazenda" and plano and plano.planeja(sel):
		b_ok.text = "Marcar"
	b_ok.visible = not (aba == "fazenda" and plano != null and plano.planeja(sel)) # só Salvar e Limpar
	if linha_girar:
		linha_girar.visible = aba == "fazenda" or (aba in ["cidade", "ruas"] and not m.cam.iso())
		if not linha_girar.visible:
			_girando = 0.0
	if b_area:
		b_area.visible = false # o arrasto agora é sempre de área (ver _area_ok)
		b_area.set_meta("pt", "Área: ligada" if _area_ok() else "Área")
		b_area.text = Idioma.frase(str(b_area.get_meta("pt")))
		Menu.estilo_botao(b_area, _area_ok())
	if b_salvar:
		b_salvar.visible = aba == "fazenda" and n_plano > 0
		b_salvar.set_meta("pt", "Salvar (%d)" % n_plano) # o texto em português (o Idioma traduz e troca de novo ao mudar o idioma)
		b_salvar.text = Idioma.frase(str(b_salvar.get_meta("pt")))
		b_limpar.visible = b_salvar.visible
	if aba == "fazenda" and n_plano > 0:
		txt_nome.text += (" · " if txt_nome.text != "" else "") + Idioma.t("%d marcados: toque em Salvar") % n_plano

# Salvar o plano da fazenda: sai do modo construção e o herói vai fazendo cada tarefa marcada (fazenda_plano.gd)
func salvar_plano() -> void:
	if plano.quantos() == 0:
		return
	sair()
	plano.comecar()

func limpar_plano() -> void:
	plano.limpar()
	_montar_itens()
	_atualizar_mira()

func escolher(k: String) -> void:
	if k == "resetar":
		perguntar_resetar()
		return
	if k.begins_with("plantar:"):
		semente = k.substr(8)
		k = "plantar"
	elif k.begins_with("arvore:"):
		arvore = k.substr(7)
		k = "arvore"
	sel = k
	_movendo = -1
	if D.construcoes.has(k):
		andar = "telhado" if tipo_peca(k) == "telhado" else "terreo"
	_montar_itens()

# mochila mudou (o servidor mandou o progresso): os custos e as sementes da barra se atualizam
func progresso_mudou() -> void:
	if ativo:
		_montar_itens()
	if painel_bau and painel_bau.visible:
		_bau_refazer()
	if comprando:
		_atualizar_compra()
