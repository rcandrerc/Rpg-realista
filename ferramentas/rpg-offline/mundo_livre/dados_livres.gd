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
}
const ORDEM_ITENS := ["terra", "pedra", "areia", "madeira", "palha"]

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
	"telhado": {"madeira": 1, "palha": 3},
	"empena": {"madeira": 2, "terra": 2},
	"escada": {"madeira": 3},
	"pilar": {"madeira": 1},
	"viga": {"madeira": 1},
	"ponte": {"madeira": 4},
	"arco_ponte": {"pedra": 12},
	"arco": {"pedra": 8},
	"mureta": {"pedra": 2},
	"cerca": {"madeira": 1},
	"rampa": {"madeira": 2},
	"tocha": {"madeira": 1, "palha": 1},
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
