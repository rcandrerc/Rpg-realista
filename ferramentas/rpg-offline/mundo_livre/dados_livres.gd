extends RefCounted
# Números do modo sobrevivência das Terras Livres (André 2026-12-16: "estilo o modo survival do Minecraft": ferramenta
# na mão, cavar dá terra e pedra que vão para a mochila e servem para construir ou largar em outro lugar).

# materiais que a mochila guarda: nome, ícone (mundo_livre/icones), de onde vem
const ITENS := {
	"terra": ["Terra", "Cave o chão com a pá (ou com a mão, mais devagar)"],
	"pedra": ["Pedra", "Quebre rocha ou pedra com a picareta"],
	"areia": ["Areia", "Cave a areia da beira d'água com a pá"],
	"madeira": ["Madeira", "Corte árvores com o machado"],
	"palha": ["Palha", "Arranque arbustos (qualquer ferramenta)"],
	"la": ["Lã", "Tosquie a ovelha amiga (volta a crescer em 5 minutos)"],
	"semente_trigo": ["Sementes de trigo", "Às vezes saem do arbusto: plante na Plantação de trigo"],
	"trigo": ["Trigo", "Colha a Plantação de trigo: 3 viram 1 pão na Bancada"],
	"muda": ["Muda", "Às vezes sai quando a árvore cai: plante e ela vira árvore"],
	"semente": ["Semente", "Às vezes sai do arbusto: plante no canteiro e colha ervas"],
	"semente_abobora": ["Sementes de abóbora", "Saem às vezes do arbusto: plante na Plantação"],
	"vidro": ["Vidro", "Areia derretida na Fornalha, como no Minecraft: faz a Parede de vidro"],
	"carvao": ["Carvão", "Pintas pretas na pedra (picareta) ou madeira queimada na fornalha: o melhor combustível"],
	"tabua": ["Tábuas", "Craft: 1 madeira vira 4 tábuas"],
	"graveto": ["Gravetos", "Craft: 2 tábuas viram 4 gravetos (cabo das ferramentas)"],
	# feitos no craft e depois postos pelo Construir, como no Minecraft (André 2026-12-17)
	"tocha": ["Tochas", "Craft: carvão (ou palha) em cima de um graveto"],
	"bancada": ["Bancada", "Craft 2x2: 4 tábuas"],
	"forno": ["Fornalha", "Bancada: 8 pedras em volta"],
	"bau": ["Baú", "Bancada: 8 tábuas em volta"],
	"cama": ["Cama", "Bancada: 3 lãs em cima de 3 tábuas"],
}
const ORDEM_ITENS := ["terra", "pedra", "areia", "madeira", "palha", "la", "muda", "semente", "semente_trigo", "trigo", "semente_abobora", "carvao", "vidro", "tabua", "graveto", "tocha", "bancada", "forno", "bau", "cama"]
# estações e peças que saem do craft (o Construir só põe; desmontar devolve o item)
const DO_CRAFT := ["bancada", "forno", "bau", "cama", "tocha"]

# o que sai de cada material do chão (terreno_liso.gd): item, segundos para quebrar com a mão
const CHAO := {
	0: ["terra", 0.9], # natural (grama/terra)
	1: ["pedra", 2.4], # rocha
	2: ["areia", 0.8],
	3: ["pedra", 2.0], # pedra lavrada (bloco de pedra posto)
	4: ["terra", 0.9], # caminho
}
# quanto cada ferramenta acelera (multiplica o tempo); falta = não quebra
const FERRAMENTA_VEZES := {
	"pa": {"terra": 0.3, "areia": 0.3, "pedra": -1.0},
	"picareta": {"terra": 0.6, "areia": 0.6, "pedra": 0.28},
	"machado": {"terra": 0.9, "areia": 0.9, "pedra": -1.0, "arvore": 0.35, "peca": 0.5},
	"espada": {"terra": 1.0, "areia": 1.0, "pedra": -1.0},
	"mao": {"terra": 1.0, "areia": 1.0, "pedra": -1.0},
}
const ARVORE_TEMPO := 3.2 # segundos para derrubar com a mão (machado: x0,35)
const ARBUSTO_TEMPO := 0.5
const PECA_TEMPO := 1.2 # desmontar peça (machado mais rápido)
const ARVORE_DA := {"madeira": 4, "palha": 1}
const ARBUSTO_DA := {"palha": 2}

# bloco que cada item vira no chão
const BLOCO_MATERIAL := {"terra": 0, "pedra": 3, "areia": 2}

# custo de cada peça de construção (pecas.gd)
const CUSTO := {
	"piso": {"madeira": 2},
	"fundacao": {"pedra": 4},
	"parede_madeira": {"madeira": 3},
	"parede_enxaimel": {"madeira": 2, "terra": 2},
	"parede_pedra": {"pedra": 4},
	"porta": {"madeira": 3, "terra": 1},
	"janela": {"madeira": 3, "terra": 1},
	"parede_vidro": {"vidro": 2, "madeira": 1},
	"telhado": {"madeira": 1, "palha": 3},
	"empena": {"madeira": 2, "terra": 2},
	"escada": {"madeira": 3},
	"pilar": {"madeira": 1},
	"escada_mao": {"graveto": 3},
	"viga": {"madeira": 1},
	"ponte": {"madeira": 4},
	"arco_ponte": {"pedra": 12},
	"arco": {"pedra": 8},
	"mureta": {"pedra": 2},
	"cerca": {"madeira": 1},
	"porteira": {"madeira": 3},
	"rampa": {"madeira": 2},
	"tocha": {"tocha": 1},
}

# barra de baixo (como no Minecraft): ferramentas, blocos e a peça escolhida no Construir
const BARRA := ["espada", "picareta", "pa", "machado", "bloco_terra", "bloco_pedra", "bloco_areia", "peca"]
const NOME_BARRA := {"espada": "Espada", "picareta": "Picareta", "pa": "Pá", "machado": "Machado",
	"bloco_terra": "Terra", "bloco_pedra": "Pedra", "bloco_areia": "Areia", "peca": "Peça"}
# a pá tem modos (tocar nela de novo troca): o Aplainar e o Suavizar que o André gostou continuam
const MODOS_PA := [["cavar", "Cavar"], ["aplainar", "Aplainar"], ["suavizar", "Suavizar"], ["caminho", "Caminho"]]

# monstros da ilha (os do primeiro mundo, no nível da Yukmei)
const MONSTROS := ["rato", "cobra", "sapo", "aranha", "raptor"]
const MONSTROS_MAX := 5
const MONSTRO_VOLTA := 45.0 # segundos para nascer outro depois de um morrer

static func nome_item(id: String) -> String:
	return ITENS[id][0] if ITENS.has(id) else id

static func texto_custo(custo: Dictionary) -> String:
	var l := []
	for k in ORDEM_ITENS:
		if custo.has(k):
			l.append("%d %s" % [int(custo[k]), nome_item(k)])
	return ", ".join(l)

# ---------------------------------------------------------------- progressão por nível (André 2026-12-16: "a tal nível
# eu consigo fazer ponte, a tal nível um forno, a tal nível a bancada de crafting"; mistura de Minecraft, Survivalcraft
# e RPG). Nível da Yukmei que libera cada peça e cada estação.
const NIVEL_PECA := {
	"piso": 1, "parede_madeira": 1, "pilar": 1, "viga": 1, "cerca": 1, "tocha": 2, "escada": 3, "escada_mao": 3, "rampa": 4,
	"porta": 4, "porteira": 3, "janela": 5, "parede_vidro": 7, "telhado": 5, "empena": 5, "parede_enxaimel": 6, "ponte": 8, "mureta": 10,
	"fundacao": 10, "parede_pedra": 12, "arco": 15, "arco_ponte": 18,
	"bau": 2, "bancada": 3, "forja": 8, "alquimia": 12,
	"fogueira": 1, "muda": 1, "canteiro": 4, "trigal": 3, "cama": 3, "forno": 5,
	"caixote": 1, "placa": 2, "barco": 6, "moinho": 10, "flores": 1, "samambaia": 1, "toco": 2, "tronco": 2, "pedra_musgo": 3, "carroca": 7, "barril": 2, "banco": 2, "lampiao": 3, "estandarte": 4, "boneco": 5, "suporte_armas": 6, "carrinho": 7, "barraca": 9,
	"cocho": 4, "gerador_pedra": 6,
	"banquinho": 1, "cadeira": 2, "vaso": 2, "caixa_macas": 2, "mesa": 3, "barril_macas": 3, "armario": 4, "castical": 5, "estante": 6,
}
# estações: nome, modelo (Quaternius CC0, os mesmos da vila de antes), escala, meia largura da caixa, o que faz
const ESTACOES := {
	"bau": ["Baú", "res://modelos/props/Chest_Wood.gltf", 1.5, Vector3(0.6, 0.5, 0.45), "guarda o que não cabe na mochila"],
	"bancada": ["Bancada", "res://modelos/props/Workbench.gltf", 1.2, Vector3(0.9, 0.55, 0.5), "craft como no Minecraft: grade 3x3, tábuas, gravetos e ferramentas"],
	"forja": ["Forja", "res://modelos/props/Anvil.gltf", 1.3, Vector3(0.55, 0.5, 0.4), "funde minério em barra e forja armas e armaduras"],
	"alquimia": ["Alquimia", "res://modelos/props/Cauldron.gltf", 1.4, Vector3(0.6, 0.6, 0.6), "poções e comida"],
	# sem modelo: construcao.gd monta (pedras, lenha e fogo; caixa de terra com as plantas)
	"fogueira": ["Fogueira", "", 1.0, Vector3(0.55, 0.3, 0.55), "assa o peixe e cura quem descansa perto"],
	"muda": ["Muda", "res://modelos/natureza/CommonTree_1.gltf", 0.16, Vector3(0.3, 0.45, 0.3), "vira árvore em 4 minutos"],
	"canteiro": ["Canteiro", "", 1.0, Vector3(0.95, 0.18, 0.65), "planta semente e colhe ervas"],
	"trigal": ["Plantação de trigo", "", 1.0, Vector3(0.95, 0.18, 0.65), "como no Minecraft: planta semente de trigo, colhe trigo; 3 trigos viram pão"],
	"forno": ["Fornalha", "", 1.0, Vector3(0.5, 0.5, 0.5), "como no Minecraft: minério vira barra, madeira vira carvão, peixe vira assado"],
	# enfeites para decorar a ilha (André 2026-12-16: "a gente vai explorando e decorando o mapa"); modelos Quaternius CC0
	"caixote": ["Caixote", "res://modelos/props/Crate_Wooden.gltf", 1.0, Vector3(0.45, 0.45, 0.45), "enfeite"],
	"barril": ["Barril", "res://modelos/props/Barrel.gltf", 1.0, Vector3(0.4, 0.55, 0.4), "enfeite"],
	"banco": ["Banco", "res://modelos/props/Bench.gltf", 1.0, Vector3(0.8, 0.3, 0.3), "enfeite"],
	"lampiao": ["Lampião de parede", "res://modelos/props/Lantern_Wall.gltf", 1.2, Vector3(0.25, 0.4, 0.25), "luz quente à noite"],
	"estandarte": ["Estandarte", "res://modelos/props/Banner_1.gltf", 1.0, Vector3(0.4, 1.2, 0.2), "enfeite"],
	"boneco": ["Boneco de treino", "res://modelos/props/Dummy.gltf", 1.0, Vector3(0.35, 0.9, 0.35), "enfeite"],
	"suporte_armas": ["Suporte de armas", "res://modelos/props/WeaponStand.gltf", 1.0, Vector3(0.7, 0.8, 0.3), "enfeite"],
	"carrinho": ["Carrinho", "res://modelos/props/Stall_Cart_Empty.gltf", 1.0, Vector3(1.0, 0.7, 0.7), "enfeite"],
	"barraca": ["Barraca de feira", "res://modelos/props/Stall_Empty.gltf", 1.0, Vector3(1.3, 1.2, 0.9), "enfeite"],
	"cama": ["Cama", "", 1.0, Vector3(0.55, 0.28, 1.05), "dorme a noite toda e é onde você renasce"],
	"placa": ["Placa", "", 1.0, Vector3(0.5, 0.62, 0.08), "escreva o nome do lugar"],
	"moinho": ["Moinho", "res://modelos/fazenda/TowerWindmill.fbx", 1.35, Vector3(1.6, 3.0, 1.6), "o vento gira as pás e os canteiros perto crescem na metade do tempo"],
	# jardim (natureza para enfeitar; Quaternius CC0, os mesmos da ilha)
	"flores": ["Canteiro de flores", "res://modelos/natureza/Flower_3_Group.gltf", 0.7, Vector3(0.4, 0.2, 0.4), "enfeite"],
	"samambaia": ["Samambaia", "res://modelos/natureza/Fern_1.gltf", 1.0, Vector3(0.4, 0.3, 0.4), "enfeite"],
	"tronco": ["Tronco caído", "res://modelos/natureza2/WoodLog_Moss.fbx", 1.3, Vector3(1.0, 0.3, 0.35), "enfeite"],
	"toco": ["Toco com musgo", "res://modelos/natureza2/TreeStump_Moss.fbx", 1.2, Vector3(0.45, 0.35, 0.45), "enfeite"],
	"pedra_musgo": ["Pedra com musgo", "res://modelos/natureza2/Rock_Moss_2.fbx", 0.9, Vector3(0.6, 0.45, 0.6), "enfeite"],
	"carroca": ["Carroça", "res://modelos/aldeia/Prop_Wagon.gltf", 1.0, Vector3(0.9, 0.8, 1.4), "enfeite"],
	"barco": ["Barco a remo", "", 1.0, Vector3(0.6, 0.3, 1.3), "rema pelo mar em volta da ilha (vai na água funda)"],
	# criação e pedra que não acaba (André 2026-12-17)
	"cocho": ["Cocho", "", 1.0, Vector3(0.65, 0.22, 0.3), "encha de palha: dois bichos amigos iguais perto dele têm filhote"],
	"gerador_pedra": ["Gerador de pedra", "", 1.0, Vector3(0.7, 0.3, 0.7), "lava e água fazem pedra sozinhas, como no Minecraft"],
	# móveis para dentro de casa (2026-12-17; Quaternius Fantasy Props MegaKit, CC0, os mesmos do baú e da bancada)
	"mesa": ["Mesa", "res://modelos/props/Table_Large.gltf", 0.8, Vector3(1.1, 0.33, 0.42), "móvel"],
	"cadeira": ["Cadeira", "res://modelos/props/Chair_1.gltf", 1.0, Vector3(0.26, 0.5, 0.25), "móvel"],
	"banquinho": ["Banquinho", "res://modelos/props/Stool.gltf", 1.0, Vector3(0.21, 0.29, 0.21), "móvel"],
	"estante": ["Estante de livros", "res://modelos/props/Bookcase_2.gltf", 0.85, Vector3(0.6, 1.07, 0.17), "móvel"],
	"armario": ["Armário", "res://modelos/props/Cabinet.gltf", 1.0, Vector3(0.65, 0.5, 0.16), "móvel"],
	"castical": ["Castiçal", "res://modelos/props/CandleStick_Stand.gltf", 1.0, Vector3(0.2, 0.65, 0.2), "luz de velas à noite"],
	"vaso": ["Vaso", "res://modelos/props/Vase_2.gltf", 1.0, Vector3(0.3, 0.25, 0.3), "móvel"],
	"barril_macas": ["Barril de maçãs", "res://modelos/props/Barrel_Apples.gltf", 1.0, Vector3(0.33, 0.45, 0.33), "móvel"],
	"caixa_macas": ["Caixa de maçãs", "res://modelos/props/FarmCrate_Apple.gltf", 1.0, Vector3(0.34, 0.12, 0.2), "móvel"],
}
const MOVEIS := ["mesa", "cadeira", "banquinho", "estante", "armario", "castical", "vaso", "barril_macas", "caixa_macas"]
# estações que o botão de ação usa como as do jogo (abre a janela delas); muda e canteiro têm botão próprio
const ESTACAO_JANELA := ["bau", "bancada", "forja", "alquimia", "fogueira", "forno"]
const MUDA_TEMPO := 240.0 # segundos até virar árvore (passa até com o jogo fechado)
const CANTEIRO_TEMPO := 180.0
const CANTEIRO_DA := 3 # ervas por colheita
const CUSTO_ESTACAO := {
	"bau": {"bau": 1},
	"bancada": {"bancada": 1},
	"forja": {"pedra": 12, "madeira": 4},
	"alquimia": {"pedra": 6, "madeira": 4, "terra": 2},
	"fogueira": {"madeira": 3, "pedra": 3},
	"muda": {"muda": 1},
	"canteiro": {"terra": 4, "madeira": 2},
	"trigal": {"terra": 4, "madeira": 2},
	"cama": {"cama": 1},
	"forno": {"forno": 1},
	"caixote": {"madeira": 2}, "placa": {"madeira": 2}, "barco": {"madeira": 10, "palha": 2}, "moinho": {"madeira": 20, "pedra": 12, "palha": 6},
	"flores": {"semente": 1}, "samambaia": {"palha": 1}, "toco": {"madeira": 2}, "tronco": {"madeira": 3}, "pedra_musgo": {"pedra": 3}, "carroca": {"madeira": 8}, "barril": {"madeira": 3}, "banco": {"madeira": 3}, "lampiao": {"madeira": 1, "pedra": 1, "palha": 1},
	"estandarte": {"madeira": 2, "palha": 2}, "boneco": {"madeira": 3, "palha": 2}, "suporte_armas": {"madeira": 4},
	"carrinho": {"madeira": 6}, "barraca": {"madeira": 8, "palha": 4},
	"cocho": {"madeira": 5}, "gerador_pedra": {"pedra": 10, "areia": 4, "madeira": 2},
	"banquinho": {"madeira": 2}, "cadeira": {"madeira": 3}, "vaso": {"terra": 3, "areia": 1}, "caixa_macas": {"madeira": 2},
	"mesa": {"madeira": 6}, "barril_macas": {"madeira": 4}, "armario": {"madeira": 6}, "castical": {"pedra": 2, "madeira": 1, "palha": 1},
	"estante": {"madeira": 8, "palha": 2},
}
# ferramentas melhores na bancada: [nome, barras do jogo, madeira, quanto do tempo sobra]
const FERR_NIVEIS := [["de pedra", "", 0, 1.0], ["de cobre", "barra_cobre", 2, 0.7], ["de ferro", "barra_ferro", 3, 0.5], ["de prata", "barra_prata", 4, 0.38], ["de ouro", "barra_ouro", 5, 0.28]]

static func nivel_de(tipo: String) -> int:
	return int(NIVEL_PECA.get(tipo, 1))

# Coleção da ilha (2026-12-17, depois dos cardumes): um álbum do que dá para achar na ilha. Cada coisa nova que cai na
# mochila pela primeira vez acende no álbum; completar uma página dá prêmio. [página, ícone, itens]
const COLECAO := [
	["Peixes", "peixe_lambari", ["peixe_lambari", "peixe_tilapia", "peixe_robalo", "peixe_garoupa", "peixe_dourado"]],
	["Fundo do mar", "concha", ["concha", "estrela_mar", "perola"]],
	["Pedras e metais", "minerio_cobre", ["minerio_cobre", "minerio_ferro", "gema_ametista_1", "minerio_prata", "minerio_ouro"]],
	["Da natureza", "frutas", ["frutas", "erva_vida", "erva_mana", "ovo", "leite"]],
	["Bichos amigos", "bicho_ovelha", ["bicho_ovelha", "bicho_vaca", "bicho_porco", "bicho_lhama", "bicho_galinha", "bicho_cavalo"]],
]
# o que não é item da mochila: nome e figura (res://icones)
const COLECAO_NOMES := {"bicho_ovelha": "Ovelha", "bicho_vaca": "Vaca", "bicho_porco": "Porco", "bicho_lhama": "Lhama",
	"bicho_galinha": "Galinha", "bicho_cavalo": "Cavalo"}
const COLECAO_BICHO := {"Sheep": "bicho_ovelha", "Cow": "bicho_vaca", "Pig": "bicho_porco", "Llama": "bicho_lhama",
	"galinha": "bicho_galinha", "Horse": "bicho_cavalo"}
# onde procurar o que ainda falta (aparece no lugar do nome)
const COLECAO_DICA := {
	"peixe_lambari": "Pesque na beira d'água", "peixe_tilapia": "Pesque ou agarre no cardume", "peixe_robalo": "Mais comum pescando do barco",
	"peixe_garoupa": "Peixe grande: do barco, em mar aberto", "peixe_dourado": "O mais raro de todos: muita pesca",
	"concha": "No fundo do mar, mergulhando", "estrela_mar": "No fundo do mar, mergulhando", "perola": "Dentro de algumas ostras do fundo do mar",
	"minerio_cobre": "Pintas na pedra, com a picareta", "minerio_ferro": "Pedra mais funda, com a picareta", "gema_ametista_1": "Brilho roxo bem fundo na pedra",
	"minerio_prata": "Cavando para baixo, no fundo da ilha", "minerio_ouro": "Embaixo da prata, no fundo de tudo",
	"frutas": "Nos arbustos", "erva_vida": "Nos arbustos ou no canteiro", "erva_mana": "Nos arbustos ou no canteiro",
	"ovo": "Galinha amiga dá ovo", "leite": "Vaca amiga dá leite",
	"bicho_ovelha": "Três carinhos numa ovelha", "bicho_vaca": "Três carinhos na vaca", "bicho_porco": "Três carinhos no porco",
	"bicho_lhama": "Três carinhos na lhama", "bicho_galinha": "Três carinhos numa galinha", "bicho_cavalo": "Dome o cavalo selvagem (nível 5)",
}
