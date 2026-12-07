extends RefCounted
# Crônicas de Yukmei: todos os números do jogo num lugar só (mundos, monstros, itens, receitas, curvas).
# Sem class_name (o boot só conhece as classes do APK): use  const D = preload("res://dados.gd")

const NIVEL_MAX := 300

# ---------------- raridades ----------------
const RAR := [
	{"nome": "Comum", "cor": Color(0.82, 0.82, 0.82), "mult": 1.0, "afixos": 0, "peso": 450},
	{"nome": "Incomum", "cor": Color(0.45, 0.9, 0.4), "mult": 1.2, "afixos": 1, "peso": 300},
	{"nome": "Raro", "cor": Color(0.35, 0.62, 1.0), "mult": 1.45, "afixos": 2, "peso": 160},
	{"nome": "Épico", "cor": Color(0.72, 0.42, 1.0), "mult": 1.75, "afixos": 3, "peso": 65},
	{"nome": "Lendário", "cor": Color(1.0, 0.62, 0.15), "mult": 2.1, "afixos": 4, "peso": 20},
	{"nome": "Mítico", "cor": Color(1.0, 0.25, 0.3), "mult": 2.6, "afixos": 5, "peso": 5},
]

# ---------------- equipamento ----------------
const SLOTS := ["arma", "elmo", "peito", "luvas", "calca", "botas", "anel", "amuleto"]
const NOME_SLOT := {"arma": "Arma", "elmo": "Elmo", "peito": "Peitoral", "luvas": "Luvas", "calca": "Calça",
	"botas": "Botas", "anel": "Anel", "amuleto": "Amuleto"}
# estatística principal de cada encaixe: [stat, base, por nível, por nível²]
const BASE_SLOT := {
	"espada": [["atk", 6.0, 2.4, 0.010]],
	"cajado": [["atk", 5.5, 2.3, 0.010], ["mp", 10.0, 1.0, 0.0]],
	"elmo": [["def", 2.0, 0.55, 0.002], ["hp", 15.0, 4.0, 0.010]],
	"peito": [["def", 4.0, 1.0, 0.004], ["hp", 25.0, 7.0, 0.020]],
	"luvas": [["def", 1.5, 0.4, 0.001], ["atk", 1.0, 0.35, 0.002]],
	"calca": [["def", 3.0, 0.8, 0.003], ["hp", 18.0, 5.0, 0.015]],
	"botas": [["def", 1.5, 0.45, 0.002], ["vel", 0.03, 0.0, 0.0]],
	"anel": [["atk", 1.5, 0.5, 0.003], ["crit", 2.0, 0.0, 0.0]],
	"amuleto": [["hp", 20.0, 6.0, 0.02], ["regen", 1.0, 0.15, 0.0]],
}
# afixos aleatórios: [stat, mínimo, máximo] (por cento ou valor por nível do item quando "pn")
const AFIXOS := [
	{"stat": "atk_p", "nome": "Ataque", "min": 3.0, "max": 10.0, "pct": true},
	{"stat": "hp_p", "nome": "Vida", "min": 4.0, "max": 12.0, "pct": true},
	{"stat": "def_p", "nome": "Defesa", "min": 4.0, "max": 12.0, "pct": true},
	{"stat": "crit", "nome": "Chance crítica", "min": 1.0, "max": 4.0, "pct": true},
	{"stat": "critdano", "nome": "Dano crítico", "min": 8.0, "max": 25.0, "pct": true},
	{"stat": "vel_atk", "nome": "Velocidade de ataque", "min": 3.0, "max": 8.0, "pct": true},
	{"stat": "roubo", "nome": "Roubo de vida", "min": 0.5, "max": 2.0, "pct": true},
	{"stat": "xp", "nome": "Experiência", "min": 3.0, "max": 10.0, "pct": true},
	{"stat": "ouro", "nome": "Ouro achado", "min": 5.0, "max": 15.0, "pct": true},
	{"stat": "sorte", "nome": "Chance de item", "min": 3.0, "max": 10.0, "pct": true},
	{"stat": "regen", "nome": "Regeneração", "min": 0.5, "max": 2.0, "pn": true},
]
const NOME_STAT := {"atk": "Ataque", "def": "Defesa", "hp": "Vida", "mp": "Mana", "crit": "Chance crítica",
	"critdano": "Dano crítico", "vel": "Velocidade", "regen": "Regeneração", "vel_atk": "Vel. de ataque",
	"roubo": "Roubo de vida", "xp": "Experiência", "ouro": "Ouro achado", "sorte": "Chance de item",
	"atk_p": "Ataque", "hp_p": "Vida", "def_p": "Defesa"}
const UP_MAX := 20

# nomes dos equipamentos por mundo (tier) e encaixe
const NOME_TIER := ["de Aurora", "Silvestre", "de Brasa", "de Geada", "Vulcânico", "Etéreo"]
const NOME_BASE := {"espada": "Espada", "cajado": "Cajado", "elmo": "Elmo", "peito": "Peitoral", "luvas": "Luvas",
	"calca": "Grevas", "botas": "Botas", "anel": "Anel", "amuleto": "Amuleto"}

# ---------------- mundos ----------------
# nv: faixa de nível; chao: cores (grama, terra, pedra) e "tinta" das texturas; ceu; névoa; monstros (id do modelo)
const MUNDOS := [
	{"id": "aurora", "nome": "Campos de Aurora", "nv": [1, 50], "minerio": "cobre", "madeira": "carvalho", "erva": "erva_vida",
		"monstros": ["blob_greenblob", "blob_pinkblob", "blob_chicken", "blob_mushnub", "big_bunny", "big_frog", "blob_dog"],
		"chefe": "big_mushroomking", "nome_chefe": "Rei Cogumelo",
		"grama": Color(0.42, 0.62, 0.26), "terra": Color(0.55, 0.42, 0.28), "pedra": Color(0.55, 0.55, 0.52),
		"ceu_topo": Color(0.3, 0.52, 0.85), "ceu_horiz": Color(0.78, 0.84, 0.9), "nevoa": Color(0.75, 0.82, 0.9),
		"sol": Color(1.0, 0.95, 0.85), "agua": Color(0.18, 0.42, 0.55), "arvores": ["CommonTree_1", "CommonTree_3", "CommonTree_5", "CommonTree_1", "CommonTree_5"],
		"enfeites": ["Grass_Common_Tall", "Flower_3_Group", "Fern_1", "Grass_Wispy_Short", "Bush_Common_Flowers"], "neve": 0.0,
		"chao": ["n2/BushBerries_1", "n2/TreeStump", "Bush_Common", "n2/WoodLog"], "beira": ["Bush_Common_Flowers", "CommonTree_3", "Bush_Common"]},
	{"id": "floresta", "nome": "Floresta Sussurrante", "nv": [50, 100], "minerio": "ferro", "madeira": "pinho", "erva": "erva_mana",
		"monstros": ["blob_mushnub_evolved", "flying_goleling", "flying_armabee", "big_monkroose", "big_ninja", "blob_cat", "blob_ninja"],
		"chefe": "flying_armabee_evolved", "nome_chefe": "Rainha Vespa",
		"grama": Color(0.26, 0.45, 0.2), "terra": Color(0.38, 0.3, 0.2), "pedra": Color(0.42, 0.46, 0.4),
		"ceu_topo": Color(0.32, 0.45, 0.6), "ceu_horiz": Color(0.62, 0.72, 0.66), "nevoa": Color(0.5, 0.62, 0.55),
		"sol": Color(0.95, 0.95, 0.8), "agua": Color(0.12, 0.3, 0.3), "arvores": ["Pine_1", "Pine_3", "CommonTree_3", "Pine_1", "CommonTree_5", "Pine_3"],
		"enfeites": ["Fern_1", "Mushroom_Common", "Grass_Wispy_Short", "Plant_1", "Fern_1"], "neve": 0.0, "mata": -0.05,
		"chao": ["n2/TreeStump_Moss", "n2/WoodLog_Moss", "Mushroom_Common", "n2/Rock_Moss_1", "Fern_1"], "pedras": ["n2/Rock_Moss_1", "n2/Rock_Moss_2", "n2/Rock_Moss_3", "Rock_Medium_2"],
		"beira": ["Fern_1", "Pine_3", "Bush_Common"]},
	{"id": "deserto", "nome": "Deserto de Brasa", "nv": [100, 150], "minerio": "prata", "madeira": "seca", "erva": "flor_deserto",
		"monstros": ["big_cactoro", "blob_cactoro", "big_dino", "flying_alpaking", "big_birb", "blob_birb", "flying_pigeon"],
		"chefe": "flying_alpaking_evolved", "nome_chefe": "Alparrei Dourado",
		"grama": Color(0.78, 0.66, 0.4), "terra": Color(0.82, 0.6, 0.36), "pedra": Color(0.7, 0.5, 0.36),
		"ceu_topo": Color(0.35, 0.55, 0.85), "ceu_horiz": Color(0.95, 0.85, 0.65), "nevoa": Color(0.95, 0.85, 0.65),
		"sol": Color(1.0, 0.9, 0.7), "agua": Color(0.15, 0.5, 0.55), "arvores": ["n2/Cactus_2", "n2/Cactus_1", "n2/Cactus_3", "DeadTree_1", "n2/CommonTree_Dead_1", "n2/Cactus_4"],
		"enfeites": ["Grass_Wispy_Short", "Grass_Wispy_Short", "Plant_1", "Grass_Wispy_Short", "Grass_Wispy_Short", "n2/Cactus_5", "Grass_Wispy_Short", "Plant_1", "Grass_Wispy_Short", "n2/CactusFlowers_3"], "neve": 0.0, "mata": 0.25, "corte": "DeadTree_1",
		"chao": ["n2/CactusFlowers_2", "n2/Rock_2"], "pedras": ["n2/Rock_1", "n2/Rock_2", "n2/Rock_3"],
		"beira": ["n2/PalmTree_1", "n2/PalmTree_2", "n2/PalmTree_3"]},
	{"id": "geada", "nome": "Picos de Geada", "nv": [150, 200], "minerio": "ouro", "madeira": "abeto", "erva": "lirio_gelo",
		"monstros": ["big_yeti", "blob_yeti", "flying_glub", "flying_squidle", "big_fish", "blob_fish", "blob_pigeon"],
		"chefe": "flying_glub_evolved", "nome_chefe": "Glub Glacial",
		"grama": Color(0.9, 0.93, 0.97), "terra": Color(0.62, 0.66, 0.72), "pedra": Color(0.55, 0.6, 0.68),
		"ceu_topo": Color(0.45, 0.58, 0.78), "ceu_horiz": Color(0.85, 0.9, 0.95), "nevoa": Color(0.85, 0.9, 0.96),
		"sol": Color(0.9, 0.95, 1.0), "agua": Color(0.45, 0.65, 0.8), "arvores": ["n2/PineTree_Snow_1", "n2/PineTree_Snow_2", "n2/PineTree_Snow_3", "n2/CommonTree_Snow_1", "n2/CommonTree_Snow_2", "n2/BirchTree_Dead_1"], "corte": "n2/PineTree_Snow_2",
		"enfeites": ["Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "n2/Bush_Snow_1"], "neve": 1.0,
		"chao": ["n2/Bush_Snow_1", "n2/Rock_Snow_3"], "pedras": ["n2/Rock_Snow_1", "n2/Rock_Snow_2", "n2/Rock_Snow_3"]},
	{"id": "vulcao", "nome": "Terras Vulcânicas", "nv": [200, 250], "minerio": "obsidiana", "madeira": "carvao", "erva": "flor_cinza",
		"monstros": ["big_demon", "big_bluedemon", "big_orc", "blob_orc", "flying_dragon", "flying_hywirl", "blob_greenspikyblob"],
		"chefe": "flying_dragon_evolved", "nome_chefe": "Dragão Ancião",
		"grama": Color(0.25, 0.2, 0.18), "terra": Color(0.35, 0.22, 0.16), "pedra": Color(0.22, 0.2, 0.2),
		"ceu_topo": Color(0.25, 0.12, 0.1), "ceu_horiz": Color(0.7, 0.35, 0.2), "nevoa": Color(0.45, 0.25, 0.18),
		"sol": Color(1.0, 0.7, 0.5), "agua": Color(1.0, 0.35, 0.05), "arvores": ["DeadTree_1", "DeadTree_3", "n2/CommonTree_Dead_2", "n2/Willow_Dead_1", "n2/Willow_Dead_2"],
		"enfeites": ["Grass_Wispy_Short"], "neve": 0.0, "lava": true, "mata": 0.15,
		"chao": ["n2/Rock_3", "n2/WoodLog"], "pedras": ["n2/Rock_1", "n2/Rock_2", "n2/Rock_3", "Rock_Medium_3"]},
	{"id": "abismo", "nome": "Abismo Etéreo", "nv": [250, 300], "minerio": "cristal", "madeira": "eterea", "erva": "flor_astral",
		"monstros": ["flying_ghost", "flying_ghost_skull", "big_alien", "blob_alien", "blob_wizard", "flying_tribal", "big_tribal"],
		"chefe": "big_orc_skull", "nome_chefe": "Senhor do Abismo",
		"grama": Color(0.3, 0.25, 0.45), "terra": Color(0.25, 0.2, 0.35), "pedra": Color(0.35, 0.32, 0.5),
		"ceu_topo": Color(0.08, 0.05, 0.2), "ceu_horiz": Color(0.45, 0.3, 0.65), "nevoa": Color(0.35, 0.25, 0.55),
		"sol": Color(0.8, 0.75, 1.0), "agua": Color(0.4, 0.2, 0.8), "arvores": ["TwistedTree_1", "TwistedTree_3", "DeadTree_1", "n2/Willow_Dead_2"],
		"enfeites": ["Mushroom_Common", "Grass_Wispy_Short", "Fern_1"], "neve": 0.0,
		"chao": ["Mushroom_Common", "n2/TreeStump"]},
]

# nomes dos monstros (modelo -> nome no jogo)
const NOME_MONSTRO := {
	"blob_greenblob": "Gosma Verde", "blob_pinkblob": "Gosma Rosada", "blob_chicken": "Galinhoca", "blob_mushnub": "Cogumelinho",
	"big_bunny": "Coelhão Brigão", "big_frog": "Sapo Lutador", "blob_dog": "Cãozinho Bravo", "big_mushroomking": "Rei Cogumelo",
	"blob_mushnub_evolved": "Cogumelo Ancião", "flying_goleling": "Golemzinho Alado", "flying_armabee": "Vespa Blindada",
	"big_monkroose": "Macacão da Mata", "big_ninja": "Ninja Sombrio", "blob_cat": "Gato Selvagem", "blob_ninja": "Ninjinha",
	"flying_armabee_evolved": "Rainha Vespa", "big_cactoro": "Cactão", "blob_cactoro": "Cactinho", "big_dino": "Dino das Dunas",
	"flying_alpaking": "Alpaca Voadora", "big_birb": "Pássaro Brutamontes", "blob_birb": "Passarinho Bravo",
	"flying_pigeon": "Pombo das Areias", "flying_alpaking_evolved": "Alparrei Dourado", "big_yeti": "Yeti",
	"blob_yeti": "Yetizinho", "flying_glub": "Glub Gelado", "flying_squidle": "Lula Voadora", "big_fish": "Peixe Guerreiro",
	"blob_fish": "Peixinho Gélido", "blob_pigeon": "Pombo da Neve", "flying_glub_evolved": "Glub Glacial",
	"big_demon": "Demônio Rubro", "big_bluedemon": "Demônio Azul", "big_orc": "Orc de Cinzas", "blob_orc": "Orquinho",
	"flying_dragon": "Dragonete", "flying_hywirl": "Redemoinho de Fogo", "blob_greenspikyblob": "Gosma Espinhenta",
	"flying_dragon_evolved": "Dragão Ancião", "flying_ghost": "Fantasma", "flying_ghost_skull": "Caveira Fantasma",
	"big_alien": "Viajante Astral", "blob_alien": "Gosma Astral", "blob_wizard": "Feiticeiro Etéreo", "flying_tribal": "Máscara Voadora",
	"big_tribal": "Guardião Tribal", "big_orc_skull": "Senhor do Abismo",
}

# ---------------- itens (materiais e consumíveis) ----------------
# tipo: mat, poc (poção), chave. tier = mundo (0..5). preço = venda na loja.
const ITENS := {
	"minerio_cobre": {"nome": "Minério de Cobre", "tipo": "mat", "tier": 0, "preco": 3, "cor": Color(0.85, 0.5, 0.3)},
	"minerio_ferro": {"nome": "Minério de Ferro", "tipo": "mat", "tier": 1, "preco": 8, "cor": Color(0.6, 0.6, 0.65)},
	"minerio_prata": {"nome": "Minério de Prata", "tipo": "mat", "tier": 2, "preco": 18, "cor": Color(0.85, 0.88, 0.95)},
	"minerio_ouro": {"nome": "Minério de Ouro", "tipo": "mat", "tier": 3, "preco": 35, "cor": Color(1.0, 0.82, 0.3)},
	"minerio_obsidiana": {"nome": "Obsidiana Bruta", "tipo": "mat", "tier": 4, "preco": 60, "cor": Color(0.3, 0.2, 0.35)},
	"minerio_cristal": {"nome": "Cristal Etéreo Bruto", "tipo": "mat", "tier": 5, "preco": 100, "cor": Color(0.7, 0.5, 1.0)},
	"barra_cobre": {"nome": "Barra de Cobre", "tipo": "mat", "tier": 0, "preco": 10, "cor": Color(0.9, 0.55, 0.3)},
	"barra_ferro": {"nome": "Barra de Ferro", "tipo": "mat", "tier": 1, "preco": 25, "cor": Color(0.7, 0.7, 0.75)},
	"barra_prata": {"nome": "Barra de Prata", "tipo": "mat", "tier": 2, "preco": 55, "cor": Color(0.9, 0.92, 1.0)},
	"barra_ouro": {"nome": "Barra de Ouro", "tipo": "mat", "tier": 3, "preco": 110, "cor": Color(1.0, 0.85, 0.35)},
	"barra_obsidiana": {"nome": "Lingote de Obsidiana", "tipo": "mat", "tier": 4, "preco": 190, "cor": Color(0.4, 0.25, 0.45)},
	"barra_cristal": {"nome": "Lingote Etéreo", "tipo": "mat", "tier": 5, "preco": 320, "cor": Color(0.8, 0.6, 1.0)},
	"madeira_carvalho": {"nome": "Tora de Carvalho", "tipo": "mat", "tier": 0, "preco": 2, "cor": Color(0.6, 0.42, 0.25)},
	"madeira_pinho": {"nome": "Tora de Pinho", "tipo": "mat", "tier": 1, "preco": 6, "cor": Color(0.5, 0.35, 0.2)},
	"madeira_seca": {"nome": "Madeira Seca", "tipo": "mat", "tier": 2, "preco": 14, "cor": Color(0.75, 0.6, 0.4)},
	"madeira_abeto": {"nome": "Tora de Abeto", "tipo": "mat", "tier": 3, "preco": 28, "cor": Color(0.45, 0.32, 0.22)},
	"madeira_carvao": {"nome": "Madeira Carbonizada", "tipo": "mat", "tier": 4, "preco": 48, "cor": Color(0.2, 0.15, 0.12)},
	"madeira_eterea": {"nome": "Madeira Etérea", "tipo": "mat", "tier": 5, "preco": 80, "cor": Color(0.55, 0.45, 0.85)},
	"erva_vida": {"nome": "Erva da Vida", "tipo": "mat", "tier": 0, "preco": 3, "cor": Color(0.4, 0.85, 0.35)},
	"erva_mana": {"nome": "Erva de Mana", "tipo": "mat", "tier": 1, "preco": 7, "cor": Color(0.35, 0.55, 1.0)},
	"flor_deserto": {"nome": "Flor do Deserto", "tipo": "mat", "tier": 2, "preco": 15, "cor": Color(1.0, 0.55, 0.3)},
	"lirio_gelo": {"nome": "Lírio de Gelo", "tipo": "mat", "tier": 3, "preco": 30, "cor": Color(0.7, 0.9, 1.0)},
	"flor_cinza": {"nome": "Flor de Cinzas", "tipo": "mat", "tier": 4, "preco": 50, "cor": Color(0.9, 0.35, 0.2)},
	"flor_astral": {"nome": "Flor Astral", "tipo": "mat", "tier": 5, "preco": 85, "cor": Color(0.85, 0.6, 1.0)},
	"frag_0": {"nome": "Fragmento de Aurora", "tipo": "mat", "tier": 0, "preco": 4, "cor": Color(0.6, 0.9, 0.5)},
	"frag_1": {"nome": "Fragmento Silvestre", "tipo": "mat", "tier": 1, "preco": 10, "cor": Color(0.35, 0.7, 0.35)},
	"frag_2": {"nome": "Fragmento de Brasa", "tipo": "mat", "tier": 2, "preco": 22, "cor": Color(1.0, 0.6, 0.3)},
	"frag_3": {"nome": "Fragmento de Geada", "tipo": "mat", "tier": 3, "preco": 40, "cor": Color(0.7, 0.85, 1.0)},
	"frag_4": {"nome": "Fragmento Vulcânico", "tipo": "mat", "tier": 4, "preco": 70, "cor": Color(1.0, 0.35, 0.15)},
	"frag_5": {"nome": "Fragmento Etéreo", "tipo": "mat", "tier": 5, "preco": 120, "cor": Color(0.75, 0.55, 1.0)},
	"essencia": {"nome": "Essência Arcana", "tipo": "mat", "tier": 0, "preco": 15, "cor": Color(0.5, 0.85, 1.0)},
	"runa": {"nome": "Pedra Rúnica", "tipo": "mat", "tier": 2, "preco": 200, "cor": Color(1.0, 0.75, 0.3)},
	"pocao_vida": {"nome": "Poção de Vida", "tipo": "poc", "tier": 0, "preco": 8, "cor": Color(0.95, 0.25, 0.3), "cura": 0.35},
	"pocao_vida_g": {"nome": "Poção de Vida Grande", "tipo": "poc", "tier": 2, "preco": 40, "cor": Color(1.0, 0.15, 0.25), "cura": 0.6},
	"pocao_mana": {"nome": "Poção de Mana", "tipo": "poc", "tier": 0, "preco": 8, "cor": Color(0.3, 0.45, 1.0), "mana": 0.5},
	"elixir_xp": {"nome": "Elixir do Saber", "tipo": "poc", "tier": 1, "preco": 120, "cor": Color(1.0, 0.9, 0.4), "buff": "xp"},
	"chave_0": {"nome": "Chave da Cripta de Aurora", "tipo": "chave", "tier": 0, "preco": 20, "cor": Color(0.7, 0.9, 0.5)},
	"chave_1": {"nome": "Chave do Covil Silvestre", "tipo": "chave", "tier": 1, "preco": 50, "cor": Color(0.4, 0.75, 0.4)},
	"chave_2": {"nome": "Chave do Templo de Brasa", "tipo": "chave", "tier": 2, "preco": 110, "cor": Color(1.0, 0.6, 0.3)},
	"chave_3": {"nome": "Chave da Fortaleza Gélida", "tipo": "chave", "tier": 3, "preco": 200, "cor": Color(0.7, 0.85, 1.0)},
	"chave_4": {"nome": "Chave da Forja Infernal", "tipo": "chave", "tier": 4, "preco": 350, "cor": Color(1.0, 0.35, 0.15)},
	"chave_5": {"nome": "Chave do Trono do Abismo", "tipo": "chave", "tier": 5, "preco": 600, "cor": Color(0.75, 0.55, 1.0)},
}
const MINERIOS := ["cobre", "ferro", "prata", "ouro", "obsidiana", "cristal"]
const MADEIRAS := ["carvalho", "pinho", "seca", "abeto", "carvao", "eterea"]
const ERVAS := ["erva_vida", "erva_mana", "flor_deserto", "lirio_gelo", "flor_cinza", "flor_astral"]
const MASMORRAS := ["Cripta de Aurora", "Covil Silvestre", "Templo de Brasa", "Fortaleza Gélida", "Forja Infernal", "Trono do Abismo"]
# nível para coletar cada tier (mineração/corte/colheita usam o nível da coleta, que sobe coletando)
const COLETA_TIER_NV := [1, 10, 25, 40, 60, 80]
const COLETA_MAX := 99

# ---------------- receitas ----------------
# estação: forja (fundir e forjar), bancada (madeira e chaves), alquimia (poções)
static func receitas() -> Array:
	var r := []
	for t in 6:
		var m: String = MINERIOS[t]
		r.append({"est": "forja", "faz": "barra_" + m, "q": 1, "pede": {"minerio_" + m: 3}, "ouro": 2 + t * 6, "nv": 1})
	for t in 6:
		r.append({"est": "bancada", "faz": "chave_%d" % t, "q": 1, "pede": {"frag_%d" % t: 8, "madeira_" + MADEIRAS[t]: 4}, "ouro": 20 + t * 40, "nv": MUNDOS[t].nv[0]})
	r.append({"est": "alquimia", "faz": "pocao_vida", "q": 3, "pede": {"erva_vida": 2}, "ouro": 2, "nv": 1})
	r.append({"est": "alquimia", "faz": "pocao_mana", "q": 3, "pede": {"erva_mana": 2}, "ouro": 4, "nv": 1})
	r.append({"est": "alquimia", "faz": "pocao_vida_g", "q": 3, "pede": {"flor_deserto": 2, "erva_vida": 2}, "ouro": 15, "nv": 100})
	r.append({"est": "alquimia", "faz": "elixir_xp", "q": 1, "pede": {"lirio_gelo": 2, "essencia": 3}, "ouro": 60, "nv": 50})
	r.append({"est": "alquimia", "faz": "essencia", "q": 1, "pede": {"frag_0": 4}, "ouro": 5, "nv": 1})
	r.append({"est": "alquimia", "faz": "runa", "q": 1, "pede": {"essencia": 10, "barra_prata": 2}, "ouro": 150, "nv": 100})
	return r

# equipamento forjado: tier t, encaixe s -> materiais
static func receita_equip(t: int, s: String) -> Dictionary:
	var barras := 4 if s in ["peito", "arma"] else 3
	if s in ["anel", "amuleto"]:
		barras = 2
	var p := {"barra_" + MINERIOS[t]: barras, "frag_%d" % t: 6 if s in ["anel", "amuleto"] else 4}
	if s in ["arma", "calca", "botas", "elmo"]:
		p["madeira_" + MADEIRAS[t]] = 2
	if s in ["anel", "amuleto"]:
		p["essencia"] = 2 + t
	return {"pede": p, "ouro": 30 + t * 120 + (20 if s == "arma" else 0)}

# ---------------- curvas ----------------
static func xp_monstro(n: int) -> float:
	return 12.0 + 5.0 * n + 0.06 * n * n

static func xp_proximo(n: int) -> float:
	return xp_monstro(n) * (10.0 + 0.55 * n)

static func hp_monstro(n: int) -> float:
	return 50.0 + 18.0 * n + 0.6 * n * n

static func atk_monstro(n: int) -> float:
	# começo mais gentil (até o nível 40 o golpe vai subindo para o valor cheio)
	return (12.0 + 5.5 * n + 0.035 * n * n) * lerp(0.55, 1.0, clampf(n / 40.0, 0.0, 1.0))

static func def_monstro(n: int) -> float:
	return 1.5 * n

static func ouro_monstro(n: int) -> float:
	return 2.0 + 0.8 * n

# dano: ataque contra defesa relativa ao nível de quem bate
static func dano(atk: float, def: float, nv_atacante: int) -> float:
	var k := 40.0 + 10.0 * nv_atacante
	return atk * k / (k + def)

static func mundo_do_nivel(n: int) -> int:
	for i in range(MUNDOS.size() - 1, -1, -1):
		if n >= MUNDOS[i].nv[0]:
			return i
	return 0

# chance de sucesso do aprimoramento +n -> +n+1
static func chance_up(n: int) -> float:
	if n < 5:
		return 1.0
	return clampf(1.0 - (n - 4) * 0.05, 0.25, 1.0)

static func custo_up(item: Dictionary) -> Dictionary:
	var n: int = item.get("up", 0)
	var t: int = clampi(mundo_do_nivel(item.get("nv", 1)), 0, 5)
	var p := {"essencia": 1 + n, "barra_" + MINERIOS[t]: 1 + n / 3}
	if n >= 10:
		p["runa"] = 1 + (n - 10) / 4
	return {"pede": p, "ouro": int((20 + item.get("nv", 1) * 3) * (1 + n * 0.6))}

# ================= missões (a história que guia o jogador pelos 6 mundos) =================
static func missoes() -> Array:
	var r := []
	r.append({"t": "Derrote 5 monstros nos Campos de Aurora", "tipo": "matar", "alvo": 0, "qtd": 5, "nv": 3})
	r.append({"t": "Colete 3 ervas (botão Colher perto das flores que brilham)", "tipo": "coletar", "alvo": "colheita", "qtd": 3, "nv": 3})
	r.append({"t": "Minere 5 minérios de cobre", "tipo": "coletar", "alvo": "mineracao", "qtd": 5, "nv": 4})
	r.append({"t": "Forje um equipamento na Forja da vila", "tipo": "forjar", "alvo": 0, "qtd": 1, "nv": 5})
	for t in MUNDOS.size():
		var m: Dictionary = MUNDOS[t]
		var n0: int = m.nv[0]
		var n1: int = m.nv[1]
		var meio := int((n0 + n1) / 2)
		if t > 0:
			r.append({"t": "Viaje até %s (Portal dos Mundos)" % m.nome, "tipo": "entrar", "alvo": t, "qtd": 1, "nv": n0})
			r.append({"t": "Derrote %d monstros em %s" % [20 + t * 10, m.nome], "tipo": "matar", "alvo": t, "qtd": 20 + t * 10, "nv": n0 + 2})
			r.append({"t": "Forje um equipamento de nível %d ou mais" % n0, "tipo": "forjar", "alvo": n0, "qtd": 1, "nv": n0 + 3})
		r.append({"t": "Abra um baú antigo nas ruínas de %s" % m.nome, "tipo": "tesouro", "alvo": t, "qtd": 1, "nv": n0 + 5})
		r.append({"t": "Aprimore um equipamento até +%d" % [3, 5, 7, 9, 11, 13][t], "tipo": "aprimorar", "alvo": [3, 5, 7, 9, 11, 13][t], "qtd": 1, "nv": n0 + 6})
		r.append({"t": "Derrote %d monstros elite em %s" % [3 + t, m.nome], "tipo": "elite", "alvo": t, "qtd": 3 + t, "nv": meio - 10})
		r.append({"t": "Vença o andar %d de %s" % [t + 1, MASMORRAS[t]], "tipo": "masmorra", "alvo": t, "andar": t + 1, "qtd": 1, "nv": meio})
		r.append({"t": "Alcance o nível %d" % (meio + 10), "tipo": "nivel", "alvo": meio + 10, "qtd": 1, "nv": meio + 10})
		r.append({"t": "Derrote %s, o chefe de %s" % [m.nome_chefe, m.nome], "tipo": "chefe", "alvo": t, "qtd": 1, "nv": n1})
		r.append({"t": "Vença o andar %d de %s" % [t + 4, MASMORRAS[t]], "tipo": "masmorra", "alvo": t, "andar": t + 4, "qtd": 1, "nv": n1})
		r.append({"t": "Alcance o nível %d" % mini(n1, NIVEL_MAX), "tipo": "nivel", "alvo": mini(n1, NIVEL_MAX), "qtd": 1, "nv": n1})
	return r

# prêmio da missão: ouro, experiência e materiais do mundo
static func premio_missao(mi: Dictionary) -> Dictionary:
	var nv: int = mi.nv
	var t := mundo_do_nivel(nv)
	var p := {"ouro": int(ouro_monstro(nv) * 40.0), "xp": xp_monstro(nv) * 18.0, "itens": {"frag_%d" % t: 3 + t}}
	if mi.tipo in ["chefe", "masmorra"]:
		p.itens["chave_%d" % t] = 1
		p.itens["essencia"] = 2
		p.ouro *= 2
	return p
