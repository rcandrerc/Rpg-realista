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
	"montante": [["atk", 7.5, 2.9, 0.012], ["def", 1.0, 0.25, 0.0]],
	"cajado": [["atk", 5.5, 2.3, 0.010], ["mp", 10.0, 1.0, 0.0]],
	"adagas": [["atk", 5.4, 2.2, 0.009], ["crit", 4.0, 0.0, 0.0]],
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
# nome do tier concordando com a peça: [fem. sing., masc. plural, fem. plural] por tier (o masc. sing. é NOME_TIER)
const NOME_TIER_FORMAS := [["de Aurora", "de Aurora", "de Aurora"], ["Silvestre", "Silvestres", "Silvestres"], ["de Brasa", "de Brasa", "de Brasa"],
	["de Geada", "de Geada", "de Geada"], ["Vulcânica", "Vulcânicos", "Vulcânicas"], ["Etérea", "Etéreos", "Etéreas"]]
const GENERO_BASE := {"espada": 0, "adagas": 2, "luvas": 2, "calca": 2, "botas": 2}
static func nome_equip(base: String, tier: int) -> String:
	var t := clampi(tier, 0, 5)
	var g: int = GENERO_BASE.get(base, -1)
	return "%s %s" % [NOME_BASE[base], NOME_TIER[t] if g < 0 else NOME_TIER_FORMAS[t][g]]

# bênção do dia (dia da semana, 0 = domingo): [id, nome, efeito]
const BENCAOS := [["fartura", "Domingo de Fartura", "+50% de ouro dos monstros"], ["cacador", "Dia do Caçador", "+25% de experiência"],
	["minerador", "Dia do Minerador", "mineração em dobro"], ["sorte", "Dia da Sorte", "+30 de chance de item"],
	["masmorra", "Dia das Masmorras", "+30% de prêmio nas masmorras"], ["colheita", "Dia da Colheita", "colheita e corte em dobro"],
	["elites", "Dia dos Elites", "elites aparecem o dobro e dão +50% de experiência"]]

# novidades mostradas uma vez ao abrir o jogo depois de atualizar (a mais nova primeiro)
const NOVIDADES := [
	["Novidades de 18 de dezembro (18): um jeito só para cada coisa e o mesmo visual no jogo todo", [
		"Cavar fundo perto do mar: o buraco enche de água e ela continua cavando até a altura certa (antes parava no primeiro bloco).",
		"Escavar ficou só com a altura: menos cava, mais enche. Os cartões Cavar, Aplanar e Aterrar saíram porque faziam a mesma coisa.",
		"Um jeito só para cada coisa: o Construir do alto abre a barra de obra (saíram o botão Modo e a janela de peças) e a pá não troca mais de modo.",
		"Janelas, botões e quadros do jogo agora têm o mesmo visual da barra de obra.",
	]],
	["Novidades de 18 de dezembro (17): modo obra com cara do Age of Embers", [
		"Barra escura embaixo com abas (Escavar, Blocos, Casa, Móveis, Pontes, Estações, Enfeites) e cartões com a figura de cada item: toque no cartão e depois no chão.",
		"Na linha de cima dos cartões aparece o item escolhido e o custo; à direita, o que você tem e o que fazer agora.",
		"À direita, uma coluna pequena: Salvar, a altura com − e +, Girar peça, a câmera (↺ ↻ e De cima), Limpar e Sair.",
	]],
	["Novidades de 17 de dezembro (16): mexer no terreno com precisão", [
		"Escavação com altura certa: escolha a altura final com ▲▼ (0 = onde ela pisa). Marcar de novo na mesma altura não sobe nem desce mais: corrigir uma ponta ficou fácil.",
		"Antes de salvar você vê tudo: vermelho cava até ali, verde enche até ali, azul já está certo.",
		"Copiar altura: toque num quadrado bom e depois no que ficou errado. Desfazer volta o chão como estava.",
		"Um painel só, à direita, com tudo da obra: abas Construir e Escavar, a altura grande com as setas, Copiar altura, Desfazer e a câmera (girar e Ver de cima). Salvar fica verde embaixo e Sair volta a explorar.",
	]],
	["Novidades de 17 de dezembro (15): trigo, pão, carne, picaretas e armaduras", [
		"Plantação de trigo no Construir (nível 3), como a do Minecraft: o arbusto às vezes solta Sementes de trigo; plante, regue e espere ficar dourado.",
		"Colher dá 3 trigos e devolve sementes. Na Bancada, 3 trigos em fila viram Pão, que mata bem a fome.",
		"Como no Minecraft, minério melhor pede picareta melhor: ferro com a de cobre; prata, ouro e ametista com a de ferro. Com picareta fraca o minério se perde.",
		"A Plantação agora planta trigo, cenoura e abóbora, como no Minecraft. A cenoura se planta inteira; abóbora e trigo pela semente (saem do arbusto). Abóbora, ovo e trigo viram Torta de abóbora.",
		"Escada de mão no Construir (nível 3, 3 gravetos): encoste num paredão ou parede e suba empurrando o direcional para ela.",
		"Areia na Fornalha vira Vidro, e o Vidro faz a Parede de vidro no Construir (nível 7).",
		"O Craft 2x2 agora também fica na Mochila, como no Minecraft.",
		"Monstros também deixam Couro: na Bancada vira armadura de couro, a primeira do Minecraft.",
		"Monstros da ilha às vezes deixam Carne crua. Na Fornalha ela vira Carne assada, que mata muito mais a fome.",
		"Armaduras na Bancada com o desenho do Minecraft: elmo, peitoral, calça e botas só de barras. Cobre sai incomum, ferro raro, prata épico e ouro lendário, no seu nível.",
	]],
	["Novidades de 17 de dezembro (14): carvão e lã", [
		"Pintas pretas na pedra são Carvão, o minério mais comum, como no Minecraft. Quebre com a picareta: vai direto para a mochila e serve de combustível e para tochas.",
		"A ovelha amiga agora dá Lã ao tosquiar (de 1 a 3), e a Cama da Bancada é como lá: 3 lãs em cima de 3 tábuas.",
	]],
	["Novidades de 17 de dezembro (13): craft do Minecraft", [
		"A Bancada virou a mesa de craft do Minecraft: grade 3x3, livro de receitas do lado (verde = dá para fazer) e o resultado na seta.",
		"Toque numa receita e ela aparece desenhada na grade com os itens; depois é só tocar em Fazer.",
		"Novos itens: Tábuas (1 madeira vira 4) e Gravetos (2 tábuas viram 4).",
		"As ferramentas saem com o desenho de lá: picareta com 3 barras em cima e 2 gravetos no cabo, machado com 3 barras, pá com 1. Cobre, ferro, prata e ouro.",
		"No Construir tem o botão Craft 2x2, a grade da mochila para as receitas pequenas.",
		"Como no Minecraft, Bancada (4 tábuas, no Craft 2x2), Fornalha (8 pedras em volta), Baú (8 tábuas em volta), Cama (3 lãs em cima de 3 tábuas; tosquie a ovelha amiga) e Tochas (carvão ou palha em cima de um graveto) saem do craft. O Construir só põe o que você fez, e desmontar devolve.",
	]],
	["Novidades de 17 de dezembro (12): fornalha do Minecraft", [
		"O forno virou uma Fornalha igual à do Minecraft, com um cubo de pedra que acende a boca quando está queimando.",
		"Em cima vai o que você quer fundir, embaixo o combustível e do lado sai o resultado. Cada item leva 10 s e a seta mostra quanto falta.",
		"Minério vira barra (1 para 1), madeira vira Carvão e peixe vira Peixe Assado.",
		"O combustível vale como lá: Carvão queima 8 itens, madeira 1,5 e palha meio. Sem nada para fundir, o fogo apaga e o progresso volta do zero.",
		"Ela trabalha sozinha: com a janela fechada, longe ou até com o jogo fechado. Toque no resultado para pegar (dá um pouco de experiência). A fornalha agora custa 8 pedras.",
	]],
	["Novidades de 17 de dezembro (11): construção igual à escavação", [
		"Na Construção, tocar ou arrastar no chão agora só marca: os blocos e as peças (pisos, paredes, muretas, corrimões, pontes) aparecem em verde onde vão ficar.",
		"Toque num marcado para desmarcar. Dá para marcar blocos e peças diferentes antes de salvar.",
		"Toque em Salvar e ela volta a ser controlada por você e constrói tudo sozinha, andando até cada lugar. Limpar desmarca. Mexer o direcional ou Atacar interrompe.",
		"Móveis e estações (fogueira, cama, bancada) continuam indo direto, com um toque.",
	]],
	["Novidades de 17 de dezembro (10): escavação igual ao plantio", [
		"Dentro do modo, as abas Construção e Escavação ficam sempre à vista no alto.",
		"Na Escavação, escolha Cavar, Aplanar ou Aterrar, toque numa ponta e arraste o dedo no chão: a área fica verde enquanto você estica o retângulo do tamanho que quiser.",
		"Ao soltar, os quadrados ficam marcados no chão (toque num quadrado para marcar ou desmarcar). Dá para marcar várias áreas, até com ações diferentes.",
		"Toque em Salvar e ela volta a ser controlada por você e faz tudo sozinha, andando até cada quadrado e golpe por golpe. Limpar desmarca. Mexer o direcional ou Atacar interrompe.",
		"Tocar no chão ou Atacar dentro dos modos não cavam mais nada sem querer.",
	]],
	["Novidades de 17 de dezembro (9): fome e queda", [
		"Fome: a barra embaixo do quadro da Yukmei cai com o tempo (mais rápido correndo, nadando ou lutando). Toque nela para comer.",
		"De 50% a 100% a vida volta sozinha, e quanto mais cheia a barra, mais rápido. Abaixo de 50% a vida não volta, mas também não cai.",
		"Com a fome em 0% a vida vai caindo até ficar em 1: fome não mata, mas deixa ela fraca para lutar. Comer resolve.",
		"Comida enche a fome: Frutas Silvestres (15%) e os pratos da fogueira (de 40% a 100%).",
		"Queda alta machuca: até uns 4,5 m nada acontece; acima disso, quanto mais alto, mais dano. Cair na água não machuca.",
	]],
	["Novidades de 17 de dezembro (8): construir por área", [
		"Na Construção, arraste o dedo no chão para pôr vários de uma vez: um retângulo de blocos (terra, pedra, areia) ou de pisos e fundações.",
		"Com parede, mureta, corrimão, porteira ou ponte na barra, o arrasto vira uma fileira no sentido em que o dedo andou (até 12 peças).",
		"Ela anda até cada lugar e põe uma por uma. Se o material acabar no meio, ela para e avisa.",
		"Com a câmera voando longe, tocar no chão manda ela ir até lá e construir.",
		"As luzinhas da árvore de Natal voltaram a piscar.",
	]],
	["Novidades de 17 de dezembro (7): modos e trabalho por área", [
		"Botão Modo no alto (ao lado do Menu): Explorar, Construção ou Escavação. Em Explorar tocar no chão e Atacar não cavam mais sem querer.",
		"Construção: blocos e peças como antes. Pegar um bloco ou uma peça na barra já liga a Construção.",
		"Escavação: escolha Cavar, Aplanar (na altura onde ela está) ou Aterrar e arraste o dedo no chão para marcar a área (até 12 x 12). Ela faz sozinha, golpe por golpe.",
		"Dentro dos modos o direcional move a câmera livre, como um drone, e ela fica parada. O botão Construir do alto já abre a Construção.",
		"Se ela for atacada num desses modos, sai sozinha para lutar. Para parar o trabalho: Atacar ou Parar. No PC: B liga a Construção e X a Escavação. Na Escavação a câmera gira com dois dedos.",
	]],
	["Novidades de 17 de dezembro (6): criação e pedra sem fim", [
		"Criação de bichos: construa o Cocho (nível 4) e encha de palha. Dois bichos amigos iguais morando perto dele têm filhote de tempos em tempos.",
		"O filhote já nasce amigo e vira adulto em 10 minutos. O Corrimão de madeira agora segura os bichos: dá para fazer cercado.",
		"Gerador de pedra (nível 6): lava e água fazem 1 pedra a cada 20 segundos, até 12. É só chegar perto e pegar.",
		"As pedras soltas da ilha também voltam a aparecer depois de um tempo.",
	]],
	["Novidades de 17 de dezembro (5): móveis", [
		"Construir tem a aba Móveis: banquinho, cadeira, vaso, caixa e barril de maçãs, mesa, armário, castiçal e estante de livros.",
		"Cada um abre num nível (do 1 ao 6) e sai de madeira, terra, areia ou pedra. O castiçal acende velas à noite e afasta os bichos da noite como o lampião.",
	]],
	["Novidades de 17 de dezembro (4): corrida e rolar", [
		"Velocidades iguais às do Age of Embers: o joystick inteiro faz ela trotar (3,8 m/s) e o rolamento dura 1 segundo e anda uns 4 metros.",
		"Botão Correr (acima do Pular, ou C no PC): ligado, ela corre de verdade (5,4 m/s). Toque de novo para voltar a trotar.",
	]],
	["Novidades de 17 de dezembro (3): Natal na ilha", [
		"Até 6 de janeiro tem uma árvore de Natal enfeitada perto da entrada, com luzinhas piscando e um presente grande embaixo.",
		"Todo dia aparecem mais 5 presentes espalhados pela ilha. No Mapa eles são os quadradinhos vermelhos com fita.",
		"Abrir dá ouro e às vezes poção, ametista, pérola e, bem raro, um Dourado Lendário. No dia seguinte tem outros.",
		"No dia 31 de dezembro e no 1º de janeiro, de noite, tem fogos de artifício sobre o mar.",
	]],
	["Novidades de 17 de dezembro (2): coleção da ilha", [
		"Menu > Coleção da ilha: um álbum com 24 coisas para achar (peixes, fundo do mar, pedras e metais, natureza e bichos amigos).",
		"Cada coisa nova que cai na mochila acende no álbum com aviso na tela. O que falta mostra a dica de onde procurar.",
		"Página completa dá ouro, experiência e uma ametista.",
		"O fundo do mar ganhou tufos de alga balançando com a correnteza.",
	]],
	["Novidades de 17 de dezembro: o fundo do mar", [
		"Embaixo da água a tela fica azulada e não dá para ver longe.",
		"Mergulhando ela vai até o fundo do mar. Lá tem conchas, estrelas-do-mar e ostras: perto delas o botão do meio pega.",
		"A ostra às vezes tem pérola. Tudo volta a aparecer 15 minutos depois.",
		"Alquimia: 2 conchas e 1 estrela fazem Poção do Fôlego (o ar dura o triplo por 10 min). Pérola e 2 ervas fazem Elixir do Saber.",
		"Meta nova: pegue 5 coisas no fundo do mar.",
		"Cardumes de peixes nadam embaixo da água e fogem quando ela chega perto. Mergulhada perto deles, o botão do meio tenta agarrar um peixe.",
	]],
	["Novidades de 16 de dezembro (9): pular e nadar", [
		"Botão Pular (Espaço no PC): com ele ela sai de buraco fundo e sobe em muro de 2 blocos. Degrau baixo ela sobe andando.",
		"Na água funda ela nada: crawl andando e boiando parada.",
		"Nadando, o botão vira Mergulhar: ela vai para o fundo com o nado submerso. O anel azul é o fôlego; Subir volta à superfície.",
		"Cavando, o bloco que vai sair fica marcado por dentro, e embaixo da mira aparece o que o toque vai fazer.",
		"A mira não pula mais de um bloco para o vizinho a cada passo: só troca quando você mira em outro.",
	]],
	["Novidades de 16 de dezembro (8): ferramentas e árvores como no Age of Embers", [
		"A Yukmei segura a picareta, o machado e a pá pelo cabo, caídos ao lado da perna, com a mão fechada.",
		"Batendo, as duas mãos vão no cabo e o corpo todo trabalha: o machado vem de lado até o tronco, a picareta desce de cima.",
		"A árvore estala, inclina, desaba para longe de você, bate no chão com poeira e folhas e some devagar.",
		"Fica o toco da própria árvore, com a mesma casca e o corte de madeira clara por cima.",
		"Cortando ou quebrando pelo botão, ela anda sozinha até a ferramenta encostar no tronco ou na pedra.",
		"A cabeça da ferramenta mostra o nível dela: pedra, cobre, ferro, prata ou ouro.",
	]],
	["Novidades de 16 de dezembro (7): o fundo da ilha", [
		"Cavando reto para baixo até o fundo da ilha aparece prata (pintas brancas) e, no fundo de tudo, ouro (pintas douradas).",
		"A bancada agora faz picareta, pá e machado de prata e de ouro, ainda mais rápidos que os de ferro.",
		"Pinheiro dá Tora de Pinho em vez de carvalho.",
		"Duas metas novas: achar prata e achar ouro.",
		"Para sair de um buraco fundo, mire nos seus pés e ponha bloco: a Yukmei sobe nele.",
		"Bicho amigo: três carinhos e use Chamar, ele segue você. Use Deixar aqui para ele morar onde quiser, como num curral.",
		"Naufrágio no canto do mar (o Mapa mostra): de barco, abra o baú. Ele enche de novo todo dia.",
		"Cristais roxos brilham no fundo das cavernas: quebre com a picareta para ganhar ametista.",
		"Enfeites de jardim: canteiro de flores, samambaia, toco e tronco com musgo, pedra com musgo e carroça.",
		"Construir agora tem abas (Casa, Pontes e cercas, Estações, Enfeites), com quadros maiores para tocar.",
		"Moinho (nível 10): as pás giram com o vento e o canteiro a até 14 m dele cresce na metade do tempo.",
		"Torta de Frutas na fogueira (3 frutas, ovo e leite): mais vida e mais experiência por 15 minutos.",
		"Durma em casa: com 3 paredes em volta da cama e telhado por cima, ela acorda com +50% de experiência por 10 minutos.",
		"Arbusto de frutinhas: dá Frutas Silvestres, que curam um pouco quando comidas (Mochila). E tem vitória-régia na água rasa.",
		"Ilha mais viva: coqueiros na praia, salgueiros na beira, bétulas na grama e árvores secas no morro. Coqueiro dá mais palha e a árvore seca dá Madeira Seca.",
		"Barco a remo (nível 6): ponha no mar, use Embarcar e ande para remar em volta da ilha. Pescando do barco, peixe grande e raro sai três vezes mais.",
		"Cavalo selvagem: ele pasta na ilha. Três carinhos e, a partir do nível 5, Domar. Depois é só usar o botão do cavalo para montar.",
		"Caixote da praia: de tempos em tempos o mar traz um caixote com ouro e itens. Siga a luz dourada (e o quadradinho no mapa).",
		"Placa (nível 2): ponha onde quiser e escreva o nome do lugar.",
		"Porteira de madeira (nível 3): abre e fecha pelo botão de ação, boa para o curral.",
		"Tarefas do dia (Menu): três pedidos que trocam todo dia, com ouro, experiência e poção; os três juntos dão uma ametista.",
		"A galinha bota ovo e a vaca dá leite: chegue perto e use o botão de ação. Na fogueira saem Omelete de Ervas e Mingau de Leite.",
	]],
	["Novidades de 16 de dezembro (6): sobreviver na ilha", [
		"O morro de pedra a nordeste agora tem cavernas: duas bocas na encosta levam a túneis com minério nas paredes.",
		"O minério agora aparece na pedra antes de quebrar: pintas laranja são cobre, bege é ferro (mais fundo), roxo é ametista (bem fundo) e verde é fragmento.",
		"Arbusto dá Erva da Vida ou Erva de Mana e às vezes uma semente. Árvore dá Tora de Carvalho e às vezes uma muda.",
		"Pesca na beira da ilha: de frente para a água aparece o botão Pescar. Quando a boia afundar, toque em PUXE.",
		"Fogueira (nível 1): assa o peixe e perto do fogo a vida volta mais rápido. Muda (nível 1): plante e em 4 minutos vira árvore. Canteiro (nível 4): plante semente, regue uma vez para crescer mais rápido e colha 3 ervas.",
		"Forno (nível 5): funde o minério da pedra em barra de cobre ou de ferro, sem esperar a forja do nível 8. Com as barras, a Bancada faz ferramentas melhores.",
		"Cama (nível 3): de noite dá para dormir até de manhã com a vida cheia, e é do lado dela que você renasce.",
		"A ilha agora tem chuva, noite que rende mais experiência, Lua de Sangue, hordas de monstros e o monstro dourado, como nos mundos de antes.",
		"Metas novas no painel do construtor: acender fogueira, dormir na cama, pescar, plantar muda e colher canteiro.",
		"A janela Construir agora mostra as peças na ordem do nível em que abrem, e ao subir de nível aparece o que abriu para construir.",
		"Com bloco na mão, um cubo verde mostra onde o bloco novo vai ficar, e o bloco mirado fica marcado.",
		"O Mapa da ilha mostra a cama, as cavernas, os tesouros achados e as metas do construtor. No Menu, Atividades virou Prêmio do dia.",
		"Ferramenta certa sozinha: com ferramenta na mão, mirar árvore ou peça pega o machado e mirar pedra pega a picareta. Cortar pelo botão de ação também usa o machado.",
		"Pedras soltas, flores e cogumelos pela ilha: a pedra quebra com a picareta (pedra e às vezes minério), a flor dá Erva da Vida e o cogumelo Erva de Mana. Voltam depois de 10 minutos.",
		"Metas novas: fazer uma ferramenta de cobre e melhorar as 3 ferramentas.",
		"As duas cavernas do morro levam a um salão no fundo, onde mora a Guardiã da Caverna, uma aranha gigante. Derrotar dá ouro, ametista e ferro, e ela volta mais forte.",
		"No fundo da caverna fica escuro e a Yukmei acende uma lanterna. As pintas roxas e verdes do minério brilham no escuro.",
		"As metas do construtor seguem a ordem em que as coisas abrem por nível, e a barra começa com piso, parede de madeira e fogueira (que já abrem no nível 1).",
		"Noite de verdade: longe de luz aparecem bichos da noite em volta da Yukmei. Fogueira, tocha, lampião, forno ou a cama deixam a área segura, e de manhã os que sobraram vão embora.",
		"Árvores, pedras soltas e flores voltam sozinhas 10 minutos depois, no meio do jogo (o toco some quando a árvore cresce de novo).",
		"Tocar no chão, como no Minecraft do celular: com bloco ou peça na mão, um toque rápido no chão põe ali. Com ferramenta, dá uma pancada, e segurar Atacar continua no mesmo lugar. Andar volta a mira para o meio.",
		"Bichos mansos pela ilha: ovelhas, vaca, porco, lhama e galinhas. A ovelha dá 3 de palha ao tosquiar (a lã volta em 5 minutos), e os outros ganham carinho.",
		"Enfeites para decorar a ilha no Construir: caixote, barril, banco, lampião de parede (acende), estandarte, boneco de treino, suporte de armas, carrinho e barraca de feira.",
		"A câmera agora para antes da parede: dentro da caverna, de buraco e de casa ela não entra mais na pedra.",
		"O Guia do jogo começa pela ilha: barra, botão de ação, estações, minério, comida, tesouros e noite."]],
	["Novidades de 16 de dezembro (5): o jogo agora é a ilha", [
		"O Crônicas virou um jogo de sobrevivência numa ilha só: começa e continua nas Terras Livres. A vila, os outros mundos, a loja e as masmorras saíram. Nível, experiência, skills, equipamentos e as recompensas diárias continuam.",
		"Construções liberadas por nível: piso, parede e cerca desde o começo; porta no 4, telhado no 5, ponte no 8, parede de pedra no 12, arco de ponte no 18.",
		"Estações para construir: Baú (nível 2), Bancada (3, deixa picareta, pá e machado de cobre e de ferro, mais rápidos), Forja (8, funde minério em barra e forja armas e armaduras) e Alquimia (12, poções e comida). Chegue perto e use o botão de ação.",
		"Perto de árvore, arbusto ou porta aparece o botão de ação (Cortar, Colher, Porta). De frente para a árvore, o Atacar com ferramenta corta a árvore em vez do chão.",
		"A árvore cortada estala, inclina, cai para longe da Yukmei com poeira e baque e deixa o toco no lugar.",
		"Pôr bloco em cima de bloco: o novo vai colado na face que a mira toca, nunca na diagonal.",
	]],
	["Novidades de 16 de dezembro (4): Terras Livres com metas e tesouros", [
		"Metas do construtor: 13 desafios em sequência (cavar, derrubar árvore, construir piso, paredes, telhado, porta, ponte...), cada um com o jeito de fazer embaixo e prêmio de ouro e experiência.",
		"Pedra funda guarda minério de cobre e de ferro, ametista e fragmentos de Aurora, que vão para a Mochila do jogo.",
		"Seis tesouros enterrados pela ilha: um brilho dourado no chão mostra onde cavar. Dentro tem ouro, experiência e um item.",
		"Quebrar e pôr agora soltam poeira e mostram o que você pegou subindo do lugar; o contorno do bloco esquenta e treme enquanto quebra.",
	]],
	["Novidades de 16 de dezembro (3): Terras Livres com o jogo de sempre", [
		"As Terras Livres agora são um lugar do jogo, como a vila e os mundos: mesmo joystick, Atacar, skills, Rolar, poção, cavalo, luta automática, mochila, missões e os monstros do jogo, com experiência e saque de verdade.",
		"Por cima de tudo, a barra de 10 espaços: espada, picareta, pá, machado, blocos de terra, pedra e areia e três peças de construção. Toque no número para trocar.",
		"Com ferramenta, bloco ou peça na mão, o botão Atacar cava, põe o bloco ou constrói; com monstro perto, o mesmo botão volta a bater. Dá para lutar e mexer no terreno sem trocar de modo.",
		"Degrau de um bloco ela sobe sozinha; parede, bloco empilhado e tronco seguram. Lá dentro, o botão Construir abre a escolha das peças e o portal leva de volta para a vila.",
	]],
	["Novidades de 16 de dezembro (2): Terras Livres no modo sobrevivência", [
		"Grade de 1 metro: segure Usar e o bloco da mira sai inteiro (o anel na mira mostra quanto falta); com um bloco na barra, cada toque põe um no contorno verde. Acabou o cavar e erguer sem controle.",
		"Ferramentas na mão da Yukmei: picareta quebra pedra, pá cava terra e areia (toque na pá de novo para Aplainar, Suavizar ou fazer Caminho), machado corta árvores e desmonta peças.",
		"Tudo que sai vai para a Mochila das Terras (terra, pedra, areia, madeira e palha) e serve para pôr blocos ou construir: cada peça mostra o que custa, e desmontar devolve tudo.",
		"Monstros do primeiro mundo andam pela ilha no nível dela: espada na mão para lutar (com a ferramenta também dá, mais fraco). A experiência vai para o jogo; se ela cair, levanta no começo da ilha.",
		"Tela nova: barra de itens embaixo, botão Usar grande com o que está na mão, janelas de Mochila e Construir com fotos das peças, e os sons do jogo.",
	]],
	["Novidades de 16 de dezembro: Terras Livres", [
		"Botão Construir no alto da tela, ao lado do Menu: leva direto às Terras Livres.",
		"Terras Livres (botão Construir, Portal dos Mundos ou Menu): uma ilha só sua para cavar, erguer, aplainar e alisar o chão, e pintar de grama, caminho, areia ou pedra. O chão é liso, sem cubos.",
		"Blocos lisos de terra e de pedra: um do lado do outro vira um muro ou um morro inteiro, sem cara de bloco.",
		"Construção com encaixe: piso, fundação, paredes de madeira, enxaimel e pedra, porta que abre, janela, telhado de palha, empena, escada, pilar, viga, ponte de tábuas, arco de ponte de pedra, mureta, corrimão, rampa e tocha.",
		"Voar para construir alto, e tudo fica salvo no aparelho. O botão Voltar leva de volta para o jogo.",
	]],
	["Novidades de 9 de dezembro (rodada 53: qualidade)", [
		"Cavalo: o balanço dela na sela agora acompanha as patas do cavalo (antes corria solto e desencontrava), e no galope ela se curva para a frente.",
		"Desempenho: luta longa com as quatro armas e todas as habilidades conferida, sem efeito que fica para trás pesando o jogo.",
	]],
	["Novidades de 9 de dezembro (rodada 52: qualidade)", [
		"Investida dos chefes para antes de pedra, árvore ou rio (antes atravessava tudo e podia parar dentro da água).",
		"Monstro arremessado por golpe não voa mais através de pedra nem cai no rio.",
		"Monstro que nasce ou é chamado perto do rio aparece na beira seca, não dentro da água funda.",
	]],
	["Novidades de 9 de dezembro (rodada 51: qualidade)", [
		"Rolada e Evasão param na pedra, árvore ou água funda. Antes ela passava por dentro de pedra fina rolando.",
		"Salto Esmagador não pousa mais dentro do rio: cai na última beira seca do caminho.",
		"Passo Sombrio: quando atrás do alvo é rio, ela aparece do lado dele em vez de dentro da água.",
	]],
	["Novidades de 9 de dezembro (rodada 50: qualidade)", [
		"Golpe Poderoso agora atordoa, como a descrição promete (chefe fica tonto por menos tempo).",
		"Estocada Relâmpago e Investida param antes de pedra, árvore, parede ou água funda. Antes ela atravessava o que estivesse no meio do caminho.",
		"Poder Geada: o monstro congelado fica azul-gelo em vez de mostrar as estrelinhas de tonto.",
	]],
	["Novidades de 9 de dezembro (rodada 49: qualidade)", [
		"Monstro congelado pela Nova Gélida fica azul-gelo e ataca mais devagar; monstro envenenado pelas adagas fica verde enquanto o veneno age.",
		"Golpe Fatal: a execução (10 vezes o ataque) vale para cada monstro abaixo de 35% de vida que o corte pegar. Antes valia para todos quando o alvo estava fraco, e o aviso aparecia mesmo errando.",
		"Passo Sombrio e Golpe Fatal que erram não deixam mais o crítico garantido sobrando para o golpe seguinte.",
	]],
	["Novidades de 9 de dezembro (rodada 48: qualidade)", [
		"A onda de choque no chão (chutes, pisões, golpes em área), o pilar de luz e as faíscas dos feixes aparecem de dia (antes sumiam no chão claro).",
	]],
	["Novidades de 9 de dezembro (rodada 47: qualidade)", [
		"Explosão da Bola de Fogo e afins: o clarão aparece de dia (antes sumia no chão claro) e ganhou uma estrela de impacto.",
		"Raios do cajado aparecem de dia: mais grossos e em azul-violeta forte (antes eram fios brancos quase invisíveis).",
	]],
	["Novidades de 9 de dezembro (rodada 46: qualidade)", [
		"Câmera a cavalo: sobe e se afasta um pouco, então dá para ver o caminho por cima da Yukmei e do cavalo (antes o cavalo tampava o meio da tela).",
		"Companheiro e mercenário também não andam mais dentro dela nem dos monstros.",
	]],
	["Novidades de 9 de dezembro (rodada 45: qualidade)", [
		"Vila: as bandeirolas da praça somem em pontilhado quando a câmera passa por elas (antes uma bandeirinha gigante tampava a tela).",
		"Monstros não se amontoam mais um dentro do outro nem dentro da Yukmei: os que chegam juntos se espalham em volta dela.",
	]],
	["Novidades de 9 de dezembro (rodada 44: qualidade)", [
		"Textos não se atropelam mais: com a faixa grande (chefe, conquista, nível) o nome do lugar fica menor logo abaixo dela, e aviso comprido à esquerda quebra em duas linhas em vez de invadir o meio da tela.",
		"Masmorra: quando a câmera mostra o chefe por cima do ombro, ela não atravessa mais a parede, e pilar ou barril na frente some.",
	]],
	["Novidades de 9 de dezembro (rodada 43: qualidade)", [
		"Cobras e víboras agora tombam de lado ao morrer (não tinham animação de morte e ficavam paradas em pé até sumir).",
		"Bichos sem animação de dor (ratos, aranhas, cobras, sapos, dinossauros) dão um tranco para trás quando apanham.",
	]],
	["Novidades de 9 de dezembro (rodada 42: qualidade)", [
		"Cavalo não atravessa mais árvore, pedra e casa com a cabeça ou a garupa (antes só o meio dele batia).",
		"Dança das Lâminas com cores fortes e faíscas em cada corte (o lilás clarinho sumia no gramado).",
	]],
	["Novidades de 9 de dezembro (rodada 41: qualidade)", [
		"Cavalo no morro: empina na subida e abaixa o focinho na descida, e a Yukmei acompanha na sela (antes ficava reto, com as patas entrando no chão).",
		"Bichos de quatro patas, cobras e dinossauros também acompanham o morro ao andar.",
	]],
	["Novidades de 9 de dezembro (rodada 40: qualidade)", [
		"Monstro atordoado pelos golpes dela mostra estrelinhas rodando em cima da cabeça (Chute, Golpe Sísmico, Investida e o poder Geada).",
		"Chute Quebra-Guarda com estrela de impacto, lascas de pedra e poeira no chão.",
		"Evasão deixa um rastro de fumaça violeta na rolada, e a lâmina brilha enquanto sobram críticos.",
		"Corrigido: a Evasão nunca gastava as cargas, então todo golpe virava crítico para sempre.",
		"Montar no cavalo: ele surge com um tranco e a Yukmei sobe de um pulo na sela.",
	]],
	["Novidades de 9 de dezembro (rodada 39: qualidade)", [
		"Os monstros que o André fez no Tripo entraram no jogo: Demônio nas Terras Vulcânicas, Colosso de Pedra nos Picos de Geada e Dragão Guerreiro no Abismo Etéreo.",
		"Cavalo mais natural: vira em curva (mais aberta no galope) em vez de girar no lugar, inclina para dentro da curva, tem embalo ao acelerar e frear, e o pelo ficou liso, sem facetas.",
		"Golpes: a aura do Grito, da Fúria, da Cura e afins virou labareda macia com faíscas (antes eram chamas chapadas); o X do Corte Cruzado ficou maior e a Lança/Estocada aparecem de dia.",
		"Os rastros de corte de todos os golpes agora aparecem também de dia, e os giros (Redemoinho, Ciclone, Dança das Lâminas) levantam um redemoinho de vento no chão.",
	]],
	["Novidades de 9 de dezembro (rodada 38)", [
		"No Deserto, urubus rodam alto no céu, planando em círculos.",
		"Os cordões de bandeirinhas da praça ganharam lanterninhas de papel que acendem à noite.",
		"A Yukmei agora comenta o que acontece: chega num mundo novo, começa a chover, anoitece, a vida fica baixa, sobe de nível, cai item raro ou a terra treme.",
		"Nas Colinas do Moinho (Campos de Aurora) agora há moinhos de vento de pedra com as pás girando (mais rápido no temporal).",
		"No Abismo Etéreo, fendas brilhantes rasgam o chão e soltam faíscas do Véu.",
		"Se a Yukmei ficar parada um tempão, ela lembra em voz alta o próximo passo da missão.",
	]],
	["Novidades de 9 de dezembro (rodada 37)", [
		"Nas Terras Vulcânicas, de vez em quando a terra treme: o chão ronca, a tela sacode e pedras e poeira pulam do chão.",
		"Na chuva forte, poças se formam nas partes planas, espelham o céu e os pingos fazem anéis na água.",
		"No Abismo Etéreo, ilhas de pedra com árvores tortas flutuam no céu, subindo e descendo devagar.",
		"A praça da Vila de Aurora ganhou cordões de bandeirinhas coloridas de lampião a lampião, balançando no vento.",
		"A fonte da praça agora jorra: quatro jatos d'água saem do obelisco e respingam na bacia.",
		"No Deserto, bolas de mato seco passam rolando e quicando com o vento.",
	]],
	["Novidades de 9 de dezembro (rodada 36)", [
		"Nas Terras Vulcânicas, bolhas incham na lava e estouram soltando faíscas e fumaça, com um blup grave.",
		"Nas masmorras, goteiras pingam do teto escuro e respingam no chão com um plic.",
		"No Deserto, de dia, redemoinhos de areia andam pelas dunas.",
		"Nos Picos de Geada, rajadas de vento levantam a neve do chão e o vento assobia mais alto.",
		"No Abismo Etéreo, borboletas astrais brilham de dia e de noite.",
	]],
	["Novidades de 9 de dezembro (rodada 35)", [
		"Na chuva, os pingos espirram no chão em volta da Yukmei e cada passo levanta água do chão encharcado.",
		"Golpe crítico agora tem estrela dourada, faíscas e um tranco rápido no tempo, para sentir o impacto.",
		"Parada dentro d'água, a Yukmei solta marolas em volta das pernas.",
		"À noite, grilos cantam nos Campos, nas florestas e na vila.",
		"O céu da noite agora tem estrelas piscando e lua cheia (vermelha na Lua de Sangue); somem na chuva e na neblina.",
	]],
	["Novidades de 9 de dezembro (rodada 34)", [
		"A Yukmei vira a cabeça para olhar o monstro que ela enfrenta, e também bichos e moradores que chegam perto.",
		"As chaminés da vila soltam fumaça, que sobe devagar e vai com o vento (Gráficos Médio e Alto).",
		"De dia, a sombra das nuvens passa devagar pelo chão dos mundos e da vila.",
		"Na tempestade da Floresta, raios de verdade riscam o céu ao longe antes do trovão.",
	]],
	["Novidades de 9 de dezembro (rodada 33)", [
		"Neblina da madrugada: antes do sol nascer, uma névoa branca assenta nos vales dos Campos e das florestas e vai sumindo com a manhã.",
		"Monstro derrotado agora afunda no chão enquanto a alma sobe, em vez de encolher feito brinquedo.",
		"Borboletas coloridas voam em volta da Yukmei de dia nos Campos, nas florestas e na vila.",
		"Monstros grandes agora pisam pesado: cada passo faz um baque surdo, e chefes perto da Yukmei fazem a tela tremer.",
		"O vento agora mexe no cabelo da Yukmei: rajadas leves nos campos, mais fortes na chuva e nos Picos, e a cavalo o cabelo voa para trás.",
		"Os moradores da vila viram a cabeça e acompanham a Yukmei com o olhar quando ela passa perto.",
	]],
	["Novidades de 9 de dezembro (rodada 32)", [
		"Tempestade nos Campos agora tem trovão de verdade: o estouro chega logo depois do relâmpago e ronca longe até sumir.",
		"De dia, bandos de pássaros cruzam o céu dos mundos em formação, batendo asa e planando.",
		"Nas masmorras, de vez em quando um bando de morcegos assustados passa voando rente à cabeça da Yukmei.",
		"Peixes pulam nos rios e lagos de vez em quando, com respingo e barulhinho de água.",
	]],
	["Novidades de 9 de dezembro (rodada 31)", [
		"As folhas das árvores, o capim e as flores agora balançam no vento, e o capim abre caminho quando a Yukmei passa; na chuva o vento sopra mais forte (Gráficos Médio e Alto).",
		"Os monstros agora têm voz: gemem quando apanham, gritam ao cair e chefes e elites rugem ao ver a Yukmei. Bicho grande tem voz grave; aranha e vespa chiam.",
		"A chuva agora tem barulho de chuva, mais alto quanto mais forte ela cai.",
		"A cavalo, os cascos batem na madeira quando passam por pontes e pelo cais.",
	]],
	["Novidades de 9 de dezembro (rodada 30)", [
		"Mapa e minimapa agora mostram uma foto de cima do lugar de verdade (casas, rio, árvores, estradas) no lugar do desenho. Sai um pouco depois de chegar, em Gráficos Médio e Alto.",
		"Rios e lagos: espuma branca mexendo na beira, água mais clara no raso e mais escura no fundo. Na chuva, os pingos abrem rodinhas na água. A lava esfria em crosta escura na beira.",
		"Grito de Guerra e Fúria agora soltam labaredas de energia em volta da Yukmei, no lugar das bolinhas.",
		"Sons novos: vestir uma arma faz o som da lâmina saindo da bainha, roupa faz som de pano e joia de fivela; Mochila, Herói, Mapa e Menu abrem e fecham com som de folhear.",
		"O som do passo muda com o chão: madeira no cais e nas pontes, pedra na praça e na masmorra, grama nos campos e na floresta, neve nos Picos de Geada.",
		"Quando a Yukmei cai, o mundo perde a cor e escurece até ela voltar.",
		"Forja (Fundir e Fusão), Alquimia e cozinha e Bancada viraram cartões em grade com figurinhas, no lugar das linhas; o que dá para fazer fica com borda verde. Na Fusão o cartão mostra as 3 peças que vão entrar.",
		"À noite as janelas das casas da vila acendem com luz de vela e o cristal da fonte brilha azul.",
		"Figurinhas de peças Épicas, Lendárias e Míticas ganharam borda brilhante e uma luz que passa por elas.",
		"Expedições sem companheiro mostram as figurinhas deles e um botão que leva até a Loja.",
		"Monstro que volta ao ninho agora brota do chão numa nuvem de poeira, em vez de aparecer do nada.",
		"Masmorras: poeira dourada flutua no ar das salas, acesa pelas tochas (Gráficos Médio e Alto). A luz das tochas e das fogueiras agora treme como fogo de verdade.",
	]],
	["Novidades de 9 de dezembro (rodada 29)", [
		"O Cerco da Vila no Quadro de Caçadas virou uma faixa com a figura do cristal; quando o sino está pronto ela fica avermelhada.",
		"Conquista pronta agora aparece numa faixa grande no meio da tela, além do aviso.",
		"A câmera pode olhar um pouco mais para cima (arraste para baixo) para ver o céu.",
	]],
	["Novidades de 9 de dezembro (rodada 28)", [
		"O céu ganhou nuvens: brancas de dia, azuladas à noite e cinzentas na chuva (arraste a câmera para baixo para olhar mais para o céu).",
		"Barras de vida dos monstros mostram o dano: a parte que acabou de sair fica clarinha e escorre até a vida de verdade. A barra da Yukmei também.",
		"Mochila: peça de equipamento que acabou de chegar mostra \"NOVO\" no canto até você tocar nela, e o botão Mochila acende enquanto houver peça nova.",
		"Tochas e fogueiras com fogo de verdade: chama com textura girando, em vez de bolinhas.",
		"Na vila, um \"!\" dourado pula em cima do que tem coisa pronta: Quadro de Caçadas (prêmio, encomenda para entregar, expedição que voltou, cerco pronto), Horta para colher e giro grátis na Roda. No minimapa, o ícone ganha um anel dourado pulsando.",
	]],
	["Novidades de 9 de dezembro (rodada 27)", [
		"Som ambiente: pássaros de dia nos campos, na floresta e na vila; vento na areia, na neve e no astral; ronco grave nas terras de lava e corrente de ar na masmorra. Segue o botão Efeitos sonoros do Menu.",
		"Elite mostra o poder no corpo: estrelinhas de gelo no Gélido, gotas de sangue no Vampírico, chamas no Explosivo, rastro de vento no Veloz e faíscas douradas no Blindado.",
		"Cada golpe sacode o monstro um pouquinho para trás (mais no golpe forte e no crítico), sem atordoar. Chefes e bichos enormes não se mexem.",
		"Vida baixa (menos de 30%): as bordas da tela pulsam em vermelho, mais forte quanto menos vida. Hora de tomar poção!",
		"Beber poção agora solta estrelinhas subindo em volta dela (verdes na de vida, azuis na de mana).",
	]],
	["Novidades de 9 de dezembro (rodada 26)", [
		"Moedas de ouro saltam do monstro derrotado, quicam no chão e correm até a Yukmei.",
		"Golpes que batem no chão (Golpe Poderoso, Salto, Sismo e outros) agora levantam lascas de pedra que voam, quicam e afundam.",
		"No galope a câmera abre um pouco a lente, dando sensação de velocidade.",
		"Quadro de Caçadas virou um quadro de cartazes: figura grande do monstro ou item, barra de progresso, prêmio e botão em cada cartaz (procurado com borda vermelha, pronto com borda verde).",
		"Parada um tempo fora da luta, a Yukmei se espreguiça de vez em quando (mexeu o joystick, ela anda na hora).",
		"Escolha o alvo tocando no monstro na tela (até 20 m): o anel, o quadro do alvo e a câmera passam para ele.",
		"Expedições em cartões: retrato do companheiro, foto do mundo e os três tempos em botões grandes.",
	]],
	["Novidades de 9 de dezembro (rodada 25)", [
		"Na luta a câmera gira sozinha para ficar atrás da Yukmei olhando o alvo. Se você arrastar a câmera, ela respeita por uns segundos. Dá para desligar em Menu > Câmera no alvo.",
		"A Yukmei ganhou expressões: pisca sozinha, fecha a cara ao atacar, faz careta quando apanha, arregala os olhos na esquiva perfeita, sorri ao subir de nível e fica concentrada ao soltar magia.",
		"Passos: respingo e anel na água; poeirinha no chão quando ela corre ou galopa.",
		"O golpe que derruba o monstro joga ele para trás; golpe forte ou crítico arremessa mais longe (chefes não).",
		"O ar dos mundos ganhou forma: folhas de verdade caindo e girando na floresta; pólen, neve, areia e brasas agora são pontinhos macios em vez de quadradinhos.",
	]],
	["Novidades de 8 de dezembro (rodada 24)", [
		"Guia da Vila: no botão Mapa, dentro da vila, a lista \"Onde fica cada coisa\" com figurinha e botão Ir até lá (Loja, Estábulo, Quadro de Caçadas, Mercenários, Expedições, Forja, Bancada, Alquimia, Baú, portais, Roda e Horta). Estábulo, Mercenários e Expedições já abrem direto.",
	]],
	["Novidades de 8 de dezembro (rodada 23)", [
		"Golpes de espada, montante e adagas deixam um risco de meia-lua com textura (fios de luz) por cima do rastro.",
		"Acerto no monstro solta uma estrelinha de impacto.",
		"Nova Gélida: névoa gelada rente ao chão, cintilar de gelo e geada no chão que derrete.",
		"Meteoro cai com cauda de fogo de verdade e halo quente.",
		"Tiro dos monstros que atiram de longe virou brilho com rastro de energia (antes era uma bola lisa).",
		"Onda do golpe especial da espada (o X de luz) ganhou o risco de textura.",
	]],
	["Novidades de 8 de dezembro (rodada 22)", [
		"Efeitos das magias com textura de verdade (pacote CC0 da Kenney): a Bola de Fogo é uma chama com rastro de fogo, e a explosão solta labaredas, brasas, fumaça e deixa o chão queimado.",
		"Raios da Chuva Arcana viraram relâmpagos que piscam, com clarão e faíscas no chão.",
		"Onda de choque é um anel esfumado no chão; coluna de luz (Cura e outras) tem riscos de energia subindo; Lança Arcana solta clarão e faíscas ao longo do feixe; a mão junta energia girando antes da magia.",
		"Armas encaixadas de verdade na mão: o cabo atravessa o punho fechado (antes ficava ao longo dos dedos, por cima da mão) e os dedos fecham em volta dele. Vale para espada, montante, cajado e as duas adagas.",
	]],
	["Novidades de 8 de dezembro (rodada 21)", [
		"Na vila a arma fica guardada nas costas (as adagas na cintura). Ao golpear ela saca na hora, e volta às costas depois de uns segundos.",
		"A cavalo a arma também vai para as costas (antes sumia).",
		"Arma aprimorada solta faíscas: +10 azuis, +15 roxas, +20 douradas. No golpe elas ficam no ar como rastro.",
		"Masmorra e arena: barril, caixote, entulho ou pilar que fica entre a câmera e a Yukmei some até sair da frente.",
		"Anel com figurinha própria: o anel de verdade da raridade (prata até Raro, ouro do Épico para cima, pedra da cor da raridade).",
		"Desafio dos Chefes mostra o nome certo ao entrar (antes aparecia Arena dos Campeões).",
		"Monstro derrotado vira uma fumaça de alma subindo antes de sumir.",
		"Som de sacar a arma quando ela tira a lâmina das costas.",
		"Faixa grande (chefe, nível novo) some nas pontas e não risca mais os painéis dos cantos.",
		"Botão Cavalo aparece já no nível 3, mesmo sem cavalo: na vila ele abre a Loja direto no Estábulo (Cavalo Castanho, 600 de ouro, nível 5).",
		"Dá para montar o cavalo dentro da vila também (o botão Cavalo fica acima da poção).",
	]],
	["Novidades de 8 de dezembro (rodada 20)", [
		"Mochila: toque num encaixe da boneca (Botas, Elmo, Arma...) e a mochila mostra só as peças daquele lugar. O ✕ volta a mostrar tudo.",
		"Botão do Golpe Supremo com figurinha que acende quando enche; botão Rolar com nome.",
		"Barra de vida do alvo com o retrato do monstro (borda vermelha no chefe, roxa no elite).",
		"Ao cair, um anel conta os segundos até voltar e diz para onde ela volta.",
		"Luvas aparecem nas mãos da Yukmei, com a cor da raridade (dá para provar na mochila).",
		"Elmo aparece como uma tiara de metal na testa, com a joia na cor da raridade (prata até Raro, ouro do Épico para cima). Não esconde o rosto nem o cabelo.",
		"Figurinha de cada peça (elmo, luvas, calça, botas, amuleto) agora é como ela aparece na Yukmei, igual já era na arma e no peitoral.",
		"Anel aparece no dedo da mão esquerda, com a pedra na cor da raridade. Agora as 8 peças aparecem nela.",
		"Provador chega perto: provando um elmo a câmera mostra a cabeça, botas mostra os pés, luvas mostra as mãos.",
	]],
	["Novidades de 8 de dezembro (rodada 19)", [
		"Aparência toda em figurinhas: cada penteado, traje, sapato e acessório aparece como foto da própria Yukmei usando a peça.",
		"Auras em círculos de luz com a cor de cada uma; as travadas mostram o que falta para liberar.",
		"Botas, calça e amuleto aparecem na Yukmei: as botas viram o sapato, a calça aparece por baixo do traje e o amuleto vira o laço do pescoço, mudando com a raridade (dá para escolher outro na Aparência).",
		"O rosto no quadro do alto fica certo mesmo com ela correndo ou de lado.",
		"Provador: toque numa arma, peitoral, botas ou amuleto da mochila e a Yukmei aparece já usando a peça, antes de vestir.",
		"Avisos do canto (bênção do dia, Lua de Sangue, noite, chuva, horta, cerco, expedição) com figurinha.",
		"Mensagens que aparecem na tela (missão cumprida, conquista, nível, ouro...) também ganharam figurinha.",
		"Portal das Masmorras: cada andar é uma figurinha; os vencidos ganham ✓ verde e o próximo fica dourado.",
	]],
	["Novidades de 8 de dezembro (rodada 18)", [
		"Peça melhor caiu? Aparece um cartão com a figura da vestida → nova e o botão Vestir, sem abrir a mochila.",
		"Habilidades: os 4 botões aparecem redondos com o desenho de cada golpe.",
		"Uma seta no chão em volta da Yukmei aponta o objetivo da missão, com a distância em metros.",
		"Roda da Fortuna com a figurinha de cada prêmio na fatia e os prêmios em cartões ao lado.",
		"Monstros andam e correm no ritmo certo: a pata de cada bicho foi medida e não escorrega mais no chão.",
		"Mapa mostra o nome de cada lugar, com a figurinha de cada estação; na vila o mapa vem mais perto.",
		"Passada da Yukmei pela velocidade de verdade: o pé não escorrega mais no chão (andar, trote e corrida).",
		"Cavalo também: as patas acompanham a velocidade.",
		"Menu, Estatísticas e Guia viraram figurinhas (o Guia mostra o assunto ao lado ao tocar).",
		"Barra do alto com ícones; poção com o frasco; habilidades ainda travadas mostram o desenho com cadeado.",
		"Efeitos ativos (elixir, comida, descanso, grito...) aparecem como figurinhas com o tempo.",
		"Presentes aos moradores em grade (dourado = ADORA, verde = gosta). Mercenários em cartões.",
		"Espada e cajado com as cores de verdade (antes saíam brancos). A figurinha de cada arma é a própria arma 3D da raridade.",
		"A figurinha do peitoral mostra a roupa que a Yukmei veste com ele.",
		"Missão mostra o retrato do monstro ou do chefe; pontos de atributo e talentos com figurinha.",
		"Receitas como conta: ingredientes ➜ resultado. Forja em cartões. Atividades em grade.",
		"Horta: o canteiro aparece desenhado, com as mudas crescendo e florindo quando estão prontas.",
		"Mochila: ao tocar numa peça aparece a vestida ➜ a nova lado a lado, com o ganho de poder. Ao vestir, o encaixe pisca e a Yukmei faz uma pose.",
		"Botões de ação com figurinha (peixe para Puxar, minério/lenha/erva para Pegar, a estação para Usar, balão para Falar).",
	]],
	["Novidades de 8 de dezembro (manhã, parte 3)", [
		"Mochila em grade de figurinhas: moldura com a cor da raridade, quantidade e nível no canto, seta verde nas peças melhores.",
		"A Yukmei aparece no meio da mochila com os 8 encaixes em volta; ao tocar numa peça, o lugar onde ela veste acende em verde.",
		"Rolada corrigida: o corpo rola junto com o deslocamento, sem ir longe e voltar num estalo.",
		"Baú, Loja, Forja, receitas, Bestiário, Quadro de Caçadas, Conquistas, Portal, Masmorras, Expedições e Talentos trocaram lista por figuras.",
		"Bestiário com retrato de cada monstro (silhueta dos que você ainda não derrotou).",
		"Portal dos Mundos e Masmorras com foto de cada lugar e o chefe no canto.",
		"Avisos de saque com a figurinha do item.",
	]],
	["Novidades de 8 de dezembro (manhã, parte 2)", [
		"Mapa grande mostra o procurado, o monstro lendário e a horda.",
		"Herói: botão Distribuir pela arma (pontos de atributo) e Refazer pontos pagando ouro.",
		"Aurora boreal nas noites dos Picos de Geada (+15% de experiência).",
		"Kit de Acampamento (Bancada): monte uma fogueira no mundo para recuperar vida e mana e ganhar o bônus Descansado (+10% de experiência por 10 min).",
		"Roda da Fortuna na vila (perto da Loja): um giro grátis por dia e até 5 extras com ouro.",
		"Espectros: à noite alguns monstros nascem fantasmagóricos e rendem mais.",
		"Pasto na vila (noroeste) com vaca, ovelhas, porco e lhama.",
		"Menu > Atividades do dia: tudo que é diário ou tem hora marcada numa lista só.",
		"Arco-íris no céu quando a chuva passa de dia.",
		"Golpe Supremo: a barra redonda enche lutando; cheia, solta um golpe gigante da sua arma.",
		"Estrela cadente: em noites limpas, toque em Fazer um pedido a tempo e ganhe um bônus de 10 minutos.",
		"Rival: Kael aparece nos mundos para um duelo de vez em quando; vencer dá equipamento Épico ou melhor.",
		"Memórias de Aldren: 5 cristais roxos escondidos em cada mundo contam o que aconteceu antes da Yukmei chegar.",
		"Exploração: o mapa grande começa escuro e clareia por onde você passa; 25/50/75/90% dão prêmios.",
		"Vaga-lumes à noite nos Campos, na Floresta e na vila.",
		"Corrida das Argolas: bandeira no acampamento de cada mundo; passe pelas argolas da estrada antes do tempo acabar.",
		"Amizade com os moradores: toque em Falar na vila e dê um presente por dia; corações dão bônus permanentes.",
		"Modo foto no Menu: esconde a tela para tirar print do mundo.",
		"Lua de Sangue: algumas noites a lua fica vermelha; monstros mais fortes dão o dobro de experiência.",
		"Diário do Explorador: cai de monstros e baús antigos; leia num mundo e cave o tesouro do X vermelho (às vezes com guardiões).",
		"Mercenários (Quadro de Caçadas): contrate Brenna ou Odo para lutar do seu lado por 30 minutos.",
		"Cada companheiro ganhou um golpe especial (mordidas, investida, rugido, cura, cauda, pisão).",
		"Recursos ricos: um veio, árvore ou canteiro brilhante aparece de vez em quando (estrela no minimapa) e rende o triplo.",
		"Óleos de arma na Alquimia (nível 20+): por 10 minutos a arma ganha um poder lendário (chama, eco, trovão ou geada), somando ao que ela já tem.",
		"Mochila: peças melhores que as vestidas aparecem com » e o botão Vestir melhores troca tudo de uma vez (a arma só pelo mesmo tipo).",
	]],
	["Novidades de 8 de dezembro (manhã)", [
		"Títulos e glória: cada conquista recebida dá força; use o nome dela como título sobre a cabeça.",
		"Sequência de abates: derrubar um monstro atrás do outro dá até +50% de experiência.",
		"Saque automático (Loja): vende ou desmonta sozinho as peças Comuns/Incomuns que caem, nunca uma melhor que a sua.",
		"A história agora tem final: derrote o chefe do Abismo Etéreo para ver o epílogo e o resumo da sua jornada.",
		"Relíquias dos chefes: cada chefe de mundo larga uma relíquia com poder próprio; repetidas sobem de nível (Herói > Relíquias).",
		"Cerco da Vila (nível 15+, a cada 4 horas): toque o sino no Quadro e defenda o cristal da fonte de 5 ondas de monstros.",
		"Auras (Herói > Aparência): faíscas coloridas em volta da Yukmei, liberadas por marcos do jogo.",
		"Procurados no Quadro de Caçadas: um monstro com nome aparece no mundo dele, marcado com mira vermelha. Recompensa tripla.",
		"Esquiva perfeita: role bem na hora do golpe do monstro para desacelerar o tempo e garantir 2 críticos.",
		"Tela de viagem com dicas ao trocar de lugar.",
	]],
	["Novidades de 8 de dezembro (madrugada)", [
		"Talentos: em Herói > Talentos, 1 ponto a cada 5 níveis para gastar em três árvores (Ataque, Defesa e Utilidade).",
		"Masmorra: do andar 2 em diante, uma sala limpa às vezes deixa um baú de tesouro.",
		"Desafio dos Chefes (Portal dos Mundos, nível 30+): os chefes de todos os mundos abertos em sequência, uma vez por dia.",
	]],
	["Novidades de 7 de dezembro (noite)", [
		"Monstro lendário: aparece de tempos em tempos num mundo, marcado de roxo no minimapa. Some em 5 minutos; prêmio Lendário garantido.",
		"Bênção do dia: cada dia da semana tem um bônus (ouro, experiência, mineração, sorte, masmorras, colheita, elites).",
		"3 companheiros novos na loja: Parassaurolofo, Estegossauro e Apatossauro.",
		"Transformar arma: na mochila, troque o tipo de uma arma mantendo raridade, aprimoramento e gemas.",
		"Fusão na Forja: 3 peças da mesma raridade viram 1 da raridade seguinte, até Mítico.",
		"Expedições: no Quadro de Caçadas, mande um companheiro explorar por 30 min, 2 h ou 8 h (até com o jogo fechado).",
	]],
	["Novidades de 7 de dezembro", [
		"Adagas: a 4ª arma, uma em cada mão, combo rápido e 6 habilidades (veneno, evasão, golpe fatal...).",
		"Arena dos Campeões no Portal dos Mundos: ondas sem fim e medalhas para trocar na loja.",
		"Domínio de arma, horta da vila, encomendas dos moradores e a câmera que mostra o chefe.",
	]],
]

# talentos: árvore -> [[id, nome, stat, valor por ponto, texto]] ; 5 pontos cada
const TALENTO_MAX := 5
const TALENTOS := {
	"Ataque": [["afiada", "Lâmina Afiada", "atk_p", 3.0, "+3% de ataque"], ["aguia", "Olho de Águia", "crit", 1.5, "+1,5% de chance crítica"],
		["brutal", "Golpe Brutal", "critdano", 8.0, "+8% de dano crítico"], ["ritmo", "Ritmo de Luta", "vel_atk", 3.0, "+3% de velocidade de ataque"],
		["sangue", "Sede de Sangue", "roubo", 0.6, "+0,6% de roubo de vida"]],
	"Defesa": [["ferro", "Pele de Ferro", "def_p", 4.0, "+4% de defesa"], ["vigor", "Vigor", "hp_p", 4.0, "+4% de vida"],
		["regen", "Regeneração", "regen_p", 15.0, "+15% de regeneração"], ["mente", "Mente Clara", "mp_p", 6.0, "+6% de mana"],
		["guarda", "Guarda Alta", "reduz", 2.0, "-2% de dano recebido"]],
	"Utilidade": [["estudo", "Estudiosa", "xp", 4.0, "+4% de experiência"], ["mao_leve", "Mão Leve", "ouro", 5.0, "+5% de ouro"],
		["sortuda", "Sortuda", "sorte", 4.0, "+4 de chance de item"], ["pes", "Pés Ligeiros", "vel", 0.02, "+2% de velocidade"],
		["foco", "Concentração", "recarga", 3.0, "-3% de recarga das habilidades"]],
}

const NOME_BASE := {"espada": "Espada", "montante": "Montante", "adagas": "Adagas", "cajado": "Cajado", "elmo": "Elmo", "peito": "Peitoral", "luvas": "Luvas",
	"calca": "Grevas", "botas": "Botas", "anel": "Anel", "amuleto": "Amuleto"}

# ---------------- mundos ----------------
# nv: faixa de nível; chao: cores (grama, terra, pedra) e "tinta" das texturas; ceu; névoa; monstros (id do modelo)
const MUNDOS := [
	{"id": "aurora", "nome": "Campos de Aurora", "nv": [1, 50], "minerio": "cobre", "madeira": "carvalho", "erva": "erva_vida",
		"monstros": ["rato", "cobra", "sapo", "aranha", "vespa", "vibora", "raptor", "bandido"],
		"chefe": "abobora", "nome_chefe": "Colosso de Abóbora",
		"grama": Color(0.42, 0.62, 0.26), "terra": Color(0.55, 0.42, 0.28), "pedra": Color(0.55, 0.55, 0.52),
		"ceu_topo": Color(0.3, 0.52, 0.85), "ceu_horiz": Color(0.78, 0.84, 0.9), "nevoa": Color(0.75, 0.82, 0.9),
		"sol": Color(1.0, 0.95, 0.85), "agua": Color(0.18, 0.42, 0.55), "arvores": ["CommonTree_1", "CommonTree_3", "CommonTree_5", "CommonTree_1", "CommonTree_5"],
		"enfeites": ["Grass_Common_Tall", "Flower_3_Group", "Fern_1", "Grass_Wispy_Short", "Bush_Common_Flowers"], "neve": 0.0,
		"chao": ["n2/BushBerries_1", "n2/TreeStump", "Bush_Common", "n2/WoodLog"], "beira": ["Bush_Common_Flowers", "CommonTree_3", "Bush_Common"]},
	{"id": "floresta", "nome": "Floresta Sussurrante", "nv": [50, 100], "minerio": "ferro", "madeira": "pinho", "erva": "erva_mana",
		"monstros": ["aranha_mata", "vespa_rubra", "vibora", "raptor", "rato", "maw", "abobora", "saqueadora"],
		"chefe": "warrok", "nome_chefe": "Warrok, Senhor da Mata",
		"grama": Color(0.26, 0.45, 0.2), "terra": Color(0.38, 0.3, 0.2), "pedra": Color(0.42, 0.46, 0.4),
		"ceu_topo": Color(0.32, 0.45, 0.6), "ceu_horiz": Color(0.62, 0.72, 0.66), "nevoa": Color(0.5, 0.62, 0.55),
		"sol": Color(0.95, 0.95, 0.8), "agua": Color(0.12, 0.3, 0.3), "arvores": ["Pine_1", "Pine_3", "CommonTree_3", "Pine_1", "CommonTree_5", "Pine_3"],
		"enfeites": ["Fern_1", "Mushroom_Common", "Grass_Wispy_Short", "Plant_1", "Fern_1"], "neve": 0.0, "mata": -0.05,
		"chao": ["n2/TreeStump_Moss", "n2/WoodLog_Moss", "Mushroom_Common", "n2/Rock_Moss_1", "Fern_1"], "pedras": ["n2/Rock_Moss_1", "n2/Rock_Moss_2", "n2/Rock_Moss_3", "Rock_Medium_2"],
		"beira": ["Fern_1", "Pine_3", "Bush_Common"]},
	{"id": "deserto", "nome": "Deserto de Brasa", "nv": [100, 150], "minerio": "prata", "madeira": "seca", "erva": "flor_deserto",
		"monstros": ["rato_duna", "cobra_areia", "raptor", "parassauro", "triceratops", "estegossauro", "apatossauro", "bandido", "saqueadora"],
		"chefe": "trex", "nome_chefe": "Tirano das Dunas",
		"grama": Color(0.78, 0.66, 0.4), "terra": Color(0.82, 0.6, 0.36), "pedra": Color(0.7, 0.5, 0.36),
		"ceu_topo": Color(0.35, 0.55, 0.85), "ceu_horiz": Color(0.95, 0.85, 0.65), "nevoa": Color(0.95, 0.85, 0.65),
		"sol": Color(1.0, 0.9, 0.7), "agua": Color(0.15, 0.5, 0.55), "arvores": ["n2/Cactus_2", "n2/Cactus_1", "n2/Cactus_3", "DeadTree_1", "n2/CommonTree_Dead_1", "n2/Cactus_4"],
		"enfeites": ["Grass_Wispy_Short", "Grass_Wispy_Short", "Plant_1", "Grass_Wispy_Short", "Grass_Wispy_Short", "n2/Cactus_5", "Grass_Wispy_Short", "Plant_1", "Grass_Wispy_Short", "n2/CactusFlowers_3"], "neve": 0.0, "mata": 0.25, "corte": "DeadTree_1",
		"chao": ["n2/CactusFlowers_2", "n2/Rock_2"], "pedras": ["n2/Rock_1", "n2/Rock_2", "n2/Rock_3"],
		"beira": ["n2/PalmTree_1", "n2/PalmTree_2", "n2/PalmTree_3"]},
	{"id": "geada", "nome": "Picos de Geada", "nv": [150, 200], "minerio": "ouro", "madeira": "abeto", "erva": "lirio_gelo",
		"monstros": ["aranha_gelo", "rato_gelo", "raptor_gelo", "vespa_gelo", "maw_gelo", "monstro_pedra", "warrok_gelo", "golem_gelo"],
		"chefe": "golem_gelo", "nome_chefe": "Colosso Glacial",
		"grama": Color(0.9, 0.93, 0.97), "terra": Color(0.62, 0.66, 0.72), "pedra": Color(0.55, 0.6, 0.68),
		"ceu_topo": Color(0.45, 0.58, 0.78), "ceu_horiz": Color(0.85, 0.9, 0.95), "nevoa": Color(0.85, 0.9, 0.96),
		"sol": Color(0.9, 0.95, 1.0), "agua": Color(0.45, 0.65, 0.8), "arvores": ["n2/PineTree_Snow_1", "n2/PineTree_Snow_2", "n2/PineTree_Snow_3", "n2/CommonTree_Snow_1", "n2/CommonTree_Snow_2", "n2/BirchTree_Dead_1"], "corte": "n2/PineTree_Snow_2",
		"enfeites": ["Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "Grass_Wispy_Short", "n2/Bush_Snow_1"], "neve": 1.0,
		"chao": ["n2/Bush_Snow_1", "n2/Rock_Snow_3"], "pedras": ["n2/Rock_Snow_1", "n2/Rock_Snow_2", "n2/Rock_Snow_3"]},
	{"id": "vulcao", "nome": "Terras Vulcânicas", "nv": [200, 250], "minerio": "obsidiana", "madeira": "carvao", "erva": "flor_cinza",
		"monstros": ["aranha_brasa", "raptor_cinza", "demonio", "estegossauro_brasa", "maw_brasa", "abobora_brasa", "cultista_brasa", "trex_brasa", "golem"],
		"chefe": "golem", "nome_chefe": "Brasaferro",
		"grama": Color(0.25, 0.2, 0.18), "terra": Color(0.35, 0.22, 0.16), "pedra": Color(0.22, 0.2, 0.2),
		"ceu_topo": Color(0.25, 0.12, 0.1), "ceu_horiz": Color(0.7, 0.35, 0.2), "nevoa": Color(0.45, 0.25, 0.18),
		"sol": Color(1.0, 0.7, 0.5), "agua": Color(1.0, 0.35, 0.05), "arvores": ["DeadTree_1", "DeadTree_3", "n2/CommonTree_Dead_2", "n2/Willow_Dead_1", "n2/Willow_Dead_2"],
		"enfeites": ["Grass_Wispy_Short"], "neve": 0.0, "lava": true, "mata": 0.15,
		"chao": ["n2/Rock_3", "n2/WoodLog"], "pedras": ["n2/Rock_1", "n2/Rock_2", "n2/Rock_3", "Rock_Medium_3"]},
	{"id": "abismo", "nome": "Abismo Etéreo", "nv": [250, 300], "minerio": "cristal", "madeira": "eterea", "erva": "flor_astral",
		"monstros": ["aranha_abismo", "raptor_abismo", "vespa_abismo", "maw_abismo", "cultista_abismo", "dragao_h", "golem_abismo", "trex_abismo", "warrok_abismo"],
		"chefe": "warrok_abismo", "nome_chefe": "Senhor do Abismo",
		"grama": Color(0.3, 0.25, 0.45), "terra": Color(0.25, 0.2, 0.35), "pedra": Color(0.35, 0.32, 0.5),
		"ceu_topo": Color(0.08, 0.05, 0.2), "ceu_horiz": Color(0.45, 0.3, 0.65), "nevoa": Color(0.35, 0.25, 0.55),
		"sol": Color(0.8, 0.75, 1.0), "agua": Color(0.4, 0.2, 0.8), "arvores": ["TwistedTree_1", "TwistedTree_3", "DeadTree_1", "n2/Willow_Dead_2"],
		"enfeites": ["Mushroom_Common", "Grass_Wispy_Short", "Fern_1"], "neve": 0.0,
		"chao": ["Mushroom_Common", "n2/TreeStump"]},
]

# monstros "sérios" (2026-12-07, André achou os Ultimate Monsters infantis): bichos e dinossauros da Quaternius (CC0),
# esqueletos da KayKit (CC0) e as feras Mixamo do jogo 3D (Warrok, Maw, Pumpkinhulk, Golem de Lava do André).
# arq: modelo; alt: altura em metros (tamanho normal); tipo: grande/medio/pequeno/voa; anims: biblioteca extra;
# tinta: cor misturada na textura (variações); arma: peça presa na mão (esqueletos)
const MODELO_MONSTRO := {
	"rato": {"arq": "Rat.fbx", "golpe": {"atacar": 0.37}, "esc": 0.4835, "alt": 0.8, "tipo": "pequeno"},
	"aranha": {"arq": "Spider.fbx", "golpe": {"atacar": 0.4}, "esc": 0.256, "alt": 0.75, "tipo": "medio"},
	"vespa": {"arq": "Wasp.fbx", "golpe": {"atacar": 0.2}, "esc": 0.42, "alt": 1.0, "tipo": "voa", "dist": [Color(1.0, 0.85, 0.2), "ferrão"]},
	"cobra": {"arq": "Snake.fbx", "golpe": {"atacar": 0.33}, "esc": 0.327, "alt": 1.1, "tipo": "pequeno", "dist": [Color(0.5, 1.0, 0.3), "veneno"]},
	"vibora": {"arq": "Snake_angry.fbx", "golpe": {"atacar": 0.33}, "esc": 0.413, "alt": 1.4, "tipo": "medio"},
	"sapo": {"arq": "Frog.fbx", "golpe": {"atacar": 0.4}, "esc": 0.39, "alt": 0.8, "tipo": "pequeno"},
	"bandido": {"humano": ["Superhero_Male_FullBody", "Male_Peasant", ["Hair_Beard", "Hair_Buzzed", "Eyebrows_Regular"], Color(0.15, 0.1, 0.08)],
		"anims": "res://anims/bandido.res", "golpe": {"atacar": 0.55}, "esc": 1.0, "alt": 1.8, "tipo": "medio", "arma_rar": 0, "nome_elite": "Capitão dos Bandidos"},
	"saqueadora": {"humano": ["Superhero_Female_FullBody", "Female_Ranger", ["Hair_Long", "Eyebrows_Female"], Color(0.12, 0.08, 0.06)],
		"anims": "res://anims/bandido.res", "golpe": {"atacar": 0.55}, "esc": 1.0, "alt": 1.75, "tipo": "medio", "arma_rar": 1, "nome_elite": "Capitã Saqueadora"},
	"cultista_brasa": {"humano": ["Superhero_Female_FullBody", "Female_Ranger", ["Hair_Long", "Eyebrows_Female"], Color(0.6, 0.12, 0.06), Color(0.75, 0.25, 0.18)],
		"anims": "res://anims/bandido.res", "golpe": {"atacar": 0.55}, "esc": 1.0, "alt": 1.75, "tipo": "medio", "arma_rar": 3, "nome_elite": "Sacerdotisa da Brasa"},
	"cultista_abismo": {"humano": ["Superhero_Male_FullBody", "Male_Ranger", ["Hair_Buzzed", "Eyebrows_Regular"], Color(0.2, 0.15, 0.3), Color(0.45, 0.32, 0.7)],
		"anims": "res://anims/bandido.res", "golpe": {"atacar": 0.55}, "esc": 1.0, "alt": 1.8, "tipo": "medio", "arma_rar": 4, "nome_elite": "Arauto do Abismo"},
	"rival_kael": {"humano": ["Superhero_Male_FullBody", "Male_Ranger", ["Hair_SimpleParted", "Eyebrows_Regular"], Color(0.85, 0.85, 0.92), Color(0.3, 0.3, 0.38)],
		"anims": "res://anims/bandido.res", "golpe": {"atacar": 0.5}, "esc": 1.05, "alt": 1.85, "tipo": "medio", "arma_rar": 4},
	"merc_brenna": {"humano": ["Superhero_Female_FullBody", "Female_Ranger", ["Hair_Long", "Eyebrows_Female"], Color(0.55, 0.25, 0.1), Color(0.85, 0.4, 0.35)],
		"anims": "res://anims/bandido.res", "golpe": {"atacar": 0.55}, "esc": 1.0, "alt": 1.75, "tipo": "medio", "arma_rar": 3},
	"merc_odo": {"humano": ["Superhero_Male_FullBody", "Male_Ranger", ["Hair_Beard", "Hair_Buzzed", "Eyebrows_Regular"], Color(0.2, 0.14, 0.1), Color(0.6, 0.58, 0.55)],
		"anims": "res://anims/bandido.res", "golpe": {"atacar": 0.55}, "esc": 1.05, "alt": 1.85, "tipo": "medio", "arma_rar": 4},
	"raptor": {"arq": "Velociraptor.fbx", "golpe": {"atacar": 0.3}, "esc": 0.3, "alt": 1.8, "tipo": "medio"},
	"triceratops": {"arq": "Triceratops.fbx", "golpe": {"atacar": 0.4}, "esc": 0.2006, "alt": 2.0, "tipo": "grande"},
	"estegossauro": {"arq": "Stegosaurus.fbx", "golpe": {"atacar": 0.67}, "esc": 0.2335, "alt": 2.4, "tipo": "grande"},
	"parassauro": {"arq": "Parasaurolophus.fbx", "golpe": {"atacar": 0.3}, "esc": 0.477, "alt": 2.8, "tipo": "grande"},
	"apatossauro": {"arq": "Apatosaurus.fbx", "golpe": {"atacar": 0.67}, "esc": 0.292, "alt": 4.5, "tipo": "grande"},
	"trex": {"arq": "Trex.fbx", "golpe": {"atacar": 0.4}, "esc": 0.2433, "alt": 3.8, "tipo": "grande"},
	"esq_lacaio": {"arq": "Skeleton_Minion.glb", "alt": 1.7, "tipo": "medio", "kk": true, "arma": "Skeleton_Axe"},
	"esq_guerreiro": {"arq": "Skeleton_Warrior.glb", "alt": 1.9, "tipo": "medio", "kk": true, "arma": "Skeleton_Blade"},
	"esq_ladino": {"arq": "Skeleton_Rogue.glb", "alt": 1.8, "tipo": "medio", "kk": true, "arma": "Skeleton_Blade"},
	"esq_mago": {"arq": "Skeleton_Mage.glb", "alt": 1.9, "tipo": "medio", "kk": true, "arma": "Skeleton_Staff"},
	"warrok": {"arq": "Warrok.glb", "golpe": {"atacar": 1.33, "atacar2": 0.83, "rugir": 1.57}, "giro": 3.1416, "esc": 0.01333, "alt": 2.6, "tipo": "grande", "anims": "res://anims/mx_warrok.res"},
	"maw": {"arq": "Maw.glb", "golpe": {"atacar": 1.33, "atacar2": 1.53, "rugir": 1.57}, "giro": 3.1416, "esc": 0.01069, "alt": 2.4, "tipo": "grande", "anims": "res://anims/mx_maw.res"},
	"abobora": {"arq": "Pumpkinhulk.glb", "golpe": {"atacar": 1.33, "atacar2": 1.53, "rugir": 1.57}, "giro": 3.1416, "esc": 0.01319, "alt": 2.4, "tipo": "grande", "anims": "res://anims/mx_pumpkinhulk.res"},
	# monstros do Tripo do André (12-08), no esqueleto Mixamo com as animações de monstro embutidas
	"demonio": {"arq": "Demonio.glb", "golpe": {"atacar": 0.95, "atacar2": 0.45, "rugir": 1.6}, "alt": 1.75, "tipo": "medio"},
	"dragao_h": {"arq": "DragaoHumanoide.glb", "golpe": {"atacar": 0.95, "atacar2": 0.45, "rugir": 1.6}, "alt": 2.6, "tipo": "grande"},
	"monstro_pedra": {"arq": "MonstroPedra.glb", "golpe": {"atacar": 0.95, "atacar2": 0.45, "rugir": 1.6}, "alt": 2.6, "tipo": "grande"},
	"golem": {"arq": "GolemLava.glb", "golpe": {"atacar": 1.33, "atacar2": 1.53, "rugir": 1.57}, "giro": 3.1416, "esc": 0.01377, "alt": 2.8, "tipo": "grande", "anims": "res://anims/mx_golemlava.res"},
}

# gemas: [id, stat, valor por nível 1..5]. Engastes: 1 por peça, 2 do Raro, 3 do Lendário. Juntar 3 iguais = 1 do nível seguinte.
const GEMAS := [["rubi", "atk_p", [2, 4, 7, 11, 16]], ["esmeralda", "hp_p", [2, 4, 7, 11, 16]], ["safira", "def_p", [2, 4, 7, 11, 16]], ["topazio", "crit", [1, 2, 3.5, 5, 7]], ["ametista", "sorte", [3, 6, 10, 15, 22]]]
const GEMA_NV_MAX := 5
static func engastes(it: Dictionary) -> int:
	return 1 + (1 if int(it.rar) >= 2 else 0) + (1 if int(it.rar) >= 4 else 0)

static func gema_info(id: String) -> Array:
	# [tipo, stat, valor, nível]
	var p := id.split("_")
	for g in GEMAS:
		if g[0] == p[1]:
			var n := int(p[2])
			return [g[0], g[1], float(g[2][n - 1]), n]
	return []

# companheiros: [id, modelo, nome, preço, fração do ataque dela, escala]
const PETS := [["raptor", "raptor", "Filhote de Raptor", 3000, 0.15, 0.5], ["tricera", "triceratops", "Filhote de Tricerátops", 25000, 0.25, 0.45],
	["trex", "trex", "Filhote de T-Rex", 120000, 0.4, 0.35], ["parassauro", "parassauro", "Filhote de Parassaurolofo", 300000, 0.5, 0.3],
	["estegossauro", "estegossauro", "Filhote de Estegossauro", 800000, 0.6, 0.35], ["apatossauro", "apatossauro", "Filhote de Apatossauro", 2000000, 0.75, 0.22]]

# poderes das peças Lendárias e Míticas: id -> [nome, o que faz]
const PODERES := {
	"eco": ["Eco", "10% de chance de o golpe bater duas vezes"],
	"chama": ["Chama", "os golpes queimam: 25% do ataque por segundo durante 3 segundos"],
	"geada": ["Geada", "12% de chance de congelar o inimigo por 1,5 segundo"],
	"vida": ["Vida", "cada inimigo derrotado cura 3% da vida"],
	"trovao": ["Trovão", "o golpe crítico solta um raio em até 2 inimigos perto"],
	"furia": ["Fúria", "+1% de ataque a cada 10% de vida que falta"],
}

# Memórias de Aldren: 5 cristais escondidos em cada mundo, com o diário do último vigia do céu
const MEMORIAS := [
	["Diário de Aldren, dia 1: o céu sobre os Campos rachou como vidro. Uma luz roxa caiu, e depois veio o silêncio.",
	"Dia 3: as abóboras crescem do tamanho de casas. O fazendeiro Juca jura que uma delas piscou para ele.",
	"Dia 7: chamei a luz de Véu. Ela não queima: ela muda. O que ela toca passa a querer mais.",
	"Dia 9: um caco caiu no campo de abóboras. Na manhã seguinte o campo tinha sumido... e algo enorme se mexia no lugar.",
	"Dia 12: vou para a floresta. Se alguém ler isto, diga à vila de Aurora que o Véu tem fundo. E que algo mora lá."],
	["Dia 15: as árvores sussurram meu nome. Não respondo. Uma vez respondi e passei a noite andando em círculos.",
	"Dia 18: Warrok, o guardião, me deixou passar. Ele ainda era bom, mas os olhos já tinham um brilho roxo.",
	"Dia 20: os vaga-lumes daqui fogem da luz do Véu. Eu sigo os vaga-lumes.",
	"Dia 22: achei ruínas mais velhas que a vila. As pedras contam de outra rachadura no céu, há mil anos.",
	"Dia 25: o caco da floresta puxa para o sul, para o calor. Levo pouca água. Erro meu."],
	["Dia 30: as dunas andam à noite. De verdade: acordei a cem passos de onde dormi.",
	"Dia 33: uma caravana inteira enterrada, com ouro e tudo. Ninguém volta para buscar o que o deserto engole.",
	"Dia 35: um rugido sacudiu a areia. O Tirano das Dunas caça pelo cheiro do Véu. Escondi meu caco no cantil.",
	"Dia 38: os escorpiões andam em roda em volta de onde o caco caiu. Parece um ritual.",
	"Dia 41: o vento do deserto sopra para os picos gelados. Os cacos chamam uns pelos outros."],
	["Dia 47: aqui em cima o frio é tanto que as palavras congelam antes de sair. Escrevo rápido.",
	"Dia 50: um templo selado pelo gelo. Lá dentro, estátuas de vigias como eu, todas olhando para o céu.",
	"Dia 53: o Colosso Glacial não dorme. Ele guarda o caco como um avô guarda o neto.",
	"Dia 55: perdi dois dedos para o frio. Ainda seguro a pena. Ainda consigo contar o que vi.",
	"Dia 58: daqui de cima vejo a fumaça dos vulcões. Os cultistas acenderam fogueiras em forma de olho."],
	["Dia 64: os cultistas da Brasa me acolheram. Acham que o Véu é um deus. Eu acho que é uma ferida.",
	"Dia 67: forjaram um gigante de ferro e magma, o Brasaferro, e puseram um caco no peito dele, como coração.",
	"Dia 70: fugi do templo à noite e levei o mapa deles. O Véu se abre de verdade no Abismo Etéreo.",
	"Dia 73: a lava aqui corre para cima quando o céu pisca. Nada mais obedece às regras.",
	"Dia 76: deixo meu último caco escondido aqui. Se alguém juntar todos, que seja alguém de coração bom."],
	["Dia ?: não há dias no Abismo. A luz vem de baixo. Estou caindo devagar há horas, ou anos.",
	"O Senhor do Abismo falou comigo. Disse que o céu sempre foi uma tampa, e que ele só queria sair.",
	"Vi a vila de Aurora daqui, pequena como uma moeda. Vi uma moça de cabelo branco chegando, com uma espada.",
	"Se você é ela: o Véu fecha quando quem o abriu cai. Mas o eco fica. O eco sempre fica.",
	"Último registro de Aldren: obrigado por ler até aqui, Yukmei. Agora eu posso descansar."],
]

# amizade com os moradores: um presente por dia cada. [prefixos que gosta], [prefixos que adora], bônus (metade com 5 corações, inteiro com 10)
const AMIZADE := {
	"Brunilda": {"gosta": ["barra_", "minerio_"], "ama": ["gema_", "runa"], "bonus": ["def_p", 6.0], "nome_bonus": "de defesa",
		"oi": ["Ah, você! Trouxe algo pra forja?", "O fogo tá bom hoje. Quer conversar um pouco?", "Minha martelada favorita é a última. Sabe por quê? Porque acabou!"],
		"obrigada": "Nossa, que beleza! Vou guardar com carinho.", "adorou": "Isso é... perfeito! Você entende de metal, hein?"},
	"Otávio": {"gosta": ["peixe_"], "ama": ["peixe_dourado", "peixe_garoupa"], "bonus": ["ouro", 10.0], "nome_bonus": "de ouro",
		"oi": ["Minha cliente favorita! Não conta pros outros.", "Os negócios vão bem. Graças a você, em boa parte!", "Já pensou em abrir uma banca? Eu seria seu sócio."],
		"obrigada": "Ora, ora! Isso vende bem. Obrigado!", "adorou": "Um desses?! Você é demais! Vou contar pra vila inteira."},
	"Selene": {"gosta": ["erva_", "flor_", "lirio_"], "ama": ["essencia", "elixir_xp"], "bonus": ["xp", 5.0], "nome_bonus": "de experiência",
		"oi": ["As estrelas falaram de você ontem à noite.", "O caldeirão borbulha mais feliz quando você aparece.", "Sabia que a flor astral só abre com chuva de estrelas?"],
		"obrigada": "Que gentileza! Vai direto pro caldeirão.", "adorou": "Essência pura... você leu meus pensamentos?"},
	"Tomás": {"gosta": ["prato_", "pocao_"], "ama": ["prato_banquete", "prato_moqueca"], "bonus": ["atk_p", 4.0], "nome_bonus": "de ataque",
		"oi": ["Tudo calmo no portal. Graças a você, aliás.", "Um dia ainda vou ver os seis mundos. Me conta como é lá?", "Guarda também sente fome, sabia?"],
		"obrigada": "Obrigado! Turno longo hoje, isso ajuda.", "adorou": "Um banquete?! Vou comer tudo antes do capitão ver."},
	"Marta": {"gosta": ["prato_", "erva_", "flor_", "madeira_"], "ama": ["peixe_dourado", "prato_banquete"], "bonus": ["hp_p", 6.0], "nome_bonus": "de vida",
		"oi": ["Yukmei! Vem cá, tenho fofoca nova!", "Meu marido ainda não pescou nada. Nem um lambari!", "Você comeu direito hoje? Está magrinha."],
		"obrigada": "Ai, que amor! Obrigada, querida.", "adorou": "Um dourado?! Vou mostrar pro meu marido como se pesca!"},
}
const AMIZADE_PONTOS := [4, 12, 25] # outro item, gosta, adora (10 pontos = 1 coração, máx. 10)

# rival: Kael aparece de tempos em tempos nos mundos para um duelo. [fala ao chegar, fala ao perder]
const RIVAL_FALAS := [
	["Então você é a tal Yukmei? Dizem que fecha o Véu sozinha. Quero ver.", "Hm. Sorte de principiante. Isso não acaba aqui."],
	["Treinei dia e noite desde aquela vez. Hoje você cai!", "De novo?! Como você... Tá. Da próxima eu venço."],
	["Aldren era meu avô. Os cacos deviam ser meus, entendeu? Meus!", "...Ele teria gostado de você. Que raiva."],
	["Não vim pelos cacos hoje. Vim saber se consigo te alcançar.", "Ainda não. Mas estou chegando perto, sente?"],
	["Ouvi dizer que você vai ao Abismo. Antes, me mostra o que tem.", "Vai lá. E volta inteira, senão quem eu vou derrotar?"],
	["Mais uma rodada, parceira?", "Ha! Boa luta. Até a próxima."],
]
const RIVAL_MIN := 25 # minutos de tempo real entre um duelo e outro

# mercenários da vila: lutam do seu lado por um tempo (tempo real). [id, nome, modelo, dano (x ataque), preço (x ouro de um monstro do seu nível), golpe especial]
const MERCENARIOS := [
	["brenna", "Brenna, a Espadachim", "merc_brenna", 0.35, 120.0, "Corte duplo: dois golpes rápidos"],
	["odo", "Odo, o Veterano", "merc_odo", 0.3, 100.0, "Grito de batalha: +35% de ataque para você por 8 s"],
]
const MERC_MIN := 30

# relíquias: cada chefe de mundo pode largar a sua (a 1ª vitória sempre dá). Repetida sobe de nível até RELIQUIA_MAX.
# [id, nome, modelo do chefe, atributo, valor por nível, ícone, tinta, texto (%s = valor)]
const RELIQUIA_MAX := 5
const RELIQUIA_CHANCE := 0.12
const RELIQUIAS := [
	["semente", "Semente do Colosso", "abobora", "hp_p", 6.0, "semente", Color(1.3, 0.8, 0.35), "+%s%% de vida máxima"],
	["garra", "Garra do Guardião", "warrok", "atk_p", 4.0, "fragmento", Color(0.6, 1.2, 0.55), "+%s%% de ataque"],
	["dente", "Dente do Tirano", "trex", "critdano", 8.0, "cristal", Color(1.3, 1.2, 0.85), "+%s%% de dano crítico"],
	["nucleo", "Núcleo Glacial", "golem_gelo", "reduz", 3.0, "alma_geada", Color(1, 1, 1), "-%s%% de dano recebido"],
	["coracao", "Coração de Magma", "golem", "xp_ouro", 5.0, "cristal", Color(1.5, 0.55, 0.3), "+%s%% de experiência e ouro"],
	["veu", "Fragmento do Véu", "warrok_abismo", "recarga", 3.0, "reliquia_epica", Color(0.9, 0.6, 1.4), "-%s%% de recarga das habilidades"],
]

# auras: brilho em volta da Yukmei, liberado por marcos. [id, nome, cor, requisito, valor, texto do requisito]
const AURAS := [
	["brasa", "Aura de Brasa", Color(1.0, 0.45, 0.15), "nivel", 100, "Nível 100"],
	["mata", "Aura da Mata", Color(0.45, 1.0, 0.4), "conquistas", 15, "15 conquistas"],
	["geada", "Aura Glacial", Color(0.55, 0.85, 1.0), "nivel", 150, "Nível 150"],
	["campea", "Aura da Campeã", Color(1.0, 0.3, 0.3), "arena", 30, "Arena onda 30"],
	["ouro", "Aura Dourada", Color(1.0, 0.82, 0.3), "nivel", 200, "Nível 200"],
	["veu", "Aura do Véu", Color(0.75, 0.45, 1.0), "epilogo", 1, "Feche o Véu"],
	["estelar", "Aura Estelar", Color(0.9, 0.95, 1.0), "nivel", 300, "Nível 300"],
]

# montarias: [id, nome, preço, nível mínimo, velocidade (x a corrida)]
const CAVALOS := [["castanho", "Cavalo Castanho", 600, 5, 1.6], ["negro", "Cavalo Negro", 8000, 40, 1.8],
	["branco", "Cavalo Branco", 40000, 100, 2.0], ["fogo", "Corcel de Brasa", 200000, 200, 2.25]]

static func cavalo_info(id: String) -> Array:
	for c in CAVALOS:
		if c[0] == id:
			return c
	return []

# pesca: [peixe, peso]
const PEIXES := [["peixe_lambari", 45], ["peixe_tilapia", 30], ["peixe_robalo", 15], ["peixe_garoupa", 8], ["peixe_dourado", 2]]

# bestiário: marcos de abates por tipo de monstro (+3% de dano e XP contra ele em cada um)
const BESTIARIO_MARCOS := [25, 100, 400, 1500, 5000]
const BESTIARIO_BONUS := 0.03

# conquistas: [id, nome, tipo, alvo, ouro, {item: qtd}]
const CONQUISTAS := [
	["abates_100", "Caçadora", "abates", 100, 300, {"pocao_vida": 5}],
	["abates_1000", "Exterminadora", "abates", 1000, 3000, {"essencia": 10}],
	["abates_10000", "Lenda dos Campos", "abates", 10000, 30000, {"runa": 3}],
	["abates_50000", "Ceifadora", "abates", 50000, 150000, {"runa": 10}],
	["nivel_10", "Aprendiz", "nivel", 10, 200, {"pocao_mana": 5}],
	["nivel_50", "Aventureira", "nivel", 50, 5000, {"essencia": 15}],
	["nivel_100", "Heroína", "nivel", 100, 20000, {"runa": 3}],
	["nivel_200", "Campeã", "nivel", 200, 80000, {"runa": 8}],
	["nivel_300", "Lenda de Yukmei", "nivel", 300, 300000, {"runa": 20}],
	["chefes_1", "Primeiro Colosso", "chefes", 1, 1000, {"elixir_xp": 1}],
	["chefes_10", "Matadora de Chefes", "chefes", 10, 10000, {"elixir_xp": 3}],
	["chefes_50", "Terror dos Chefes", "chefes", 50, 60000, {"runa": 5}],
	["masmorra_5", "Exploradora", "masmorra", 5, 2000, {"essencia": 8}],
	["masmorra_15", "Desbravadora", "masmorra", 15, 15000, {"runa": 2}],
	["masmorra_30", "Senhora das Profundezas", "masmorra", 30, 60000, {"runa": 6}],
	["coleta_25", "Mão Firme", "coleta", 25, 2000, {"elixir_xp": 1}],
	["coleta_60", "Mestra Artesã", "coleta", 60, 20000, {"runa": 3}],
	["coleta_99", "Grã-Mestra", "coleta", 99, 80000, {"runa": 8}],
	["aprimorar_10", "Ferreira", "aprimorar", 10, 5000, {"essencia": 10}],
	["aprimorar_15", "Forja Viva", "aprimorar", 15, 25000, {"runa": 4}],
	["aprimorar_20", "Obra-Prima", "aprimorar", 20, 100000, {"runa": 10}],
	["bestiario_10", "Estudiosa", "bestiario", 10, 5000, {"essencia": 10}],
	["bestiario_30", "Enciclopédia Viva", "bestiario", 30, 40000, {"runa": 5}],
	["maestria_10", "Mestra", "maestria", 10, 200000, {"gema_rubi_3": 1}],
	["maestria_50", "Grã-Mestra da Lâmina", "maestria", 50, 1000000, {"gema_rubi_5": 1}],
	["dourados_1", "Caça ao Tesouro", "dourados", 1, 2000, {"gema_topazio_1": 1}],
	["dourados_10", "Mão de Ouro", "dourados", 10, 20000, {"gema_topazio_3": 1}],
	["peixes_20", "Pescadora", "peixes", 20, 1500, {"pocao_vida": 10}],
	["peixes_200", "Rainha do Rio", "peixes", 200, 20000, {"gema_safira_3": 1}],
	["ecos_5", "Desafiante", "ecos", 5, 10000, {"gema_rubi_2": 1}],
	["ecos_50", "Caçadora de Ecos", "ecos", 50, 100000, {"gema_ametista_4": 1}],
	["pets_1", "Melhor Amiga", "pets", 1, 1000, {"essencia": 5}],
	["pets_3", "Domadora", "pets", 3, 50000, {"gema_esmeralda_4": 1}],
	["pets_6", "Mãe dos Dinos", "pets", 6, 500000, {"runa": 15}],
	["cavalos_1", "Cavaleira", "cavalos", 1, 1000, {"essencia": 5}],
	["cavalos_4", "Estábulo Completo", "cavalos", 4, 100000, {"gema_safira_4": 1}],
	["pratos_10", "Boa de Garfo", "pratos", 10, 3000, {"peixe_dourado": 1}],
	["pratos_100", "Chef da Vila", "pratos", 100, 40000, {"gema_esmeralda_3": 1}],
	["armadilhas_50", "Pés Ligeiros", "armadilhas", 50, 8000, {"runa": 1}],
	["lendarios_1", "Caçadora de Lendas", "lendarios", 1, 5000, {"runa": 2}],
	["lendarios_20", "Lenda Viva", "lendarios", 20, 150000, {"gema_topazio_4": 1}],
	["expedicoes_10", "Exploradora", "expedicoes", 10, 8000, {"essencia": 15}],
	["colheitas_10", "Mão Verde", "colheitas", 10, 2000, {"erva_mana": 10}],
	["colheitas_100", "Jardineira da Vila", "colheitas", 100, 30000, {"gema_esmeralda_3": 1}],
	["arena_10", "Gladiadora", "arena", 10, 5000, {"medalha_arena": 10}],
	["arena_30", "Campeã da Arena", "arena", 30, 60000, {"gema_rubi_4": 1}],
	["arena_60", "Invicta", "arena", 60, 300000, {"runa": 10}],
	["esquivas_50", "Dança das Lâminas", "esquivas", 50, 10000, {"gema_topazio_3": 1}],
	["cercos_1", "Guardiã da Fonte", "cercos", 1, 5000, {"runa": 2}],
	["cercos_20", "Muralha de Aurora", "cercos", 20, 100000, {"gema_safira_4": 1}],
	["tesouros_x_1", "Caçadora de Tesouros", "tesouros_x", 1, 3000, {"mapa_tesouro": 1}],
	["tesouros_x_25", "Pá de Ouro", "tesouros_x", 25, 80000, {"runa": 5}],
	["rival_5", "Melhor que o Kael", "rivais", 5, 25000, {"runa": 3}],
	["roda_30", "Sortuda", "giros_roda", 30, 5000, {"essencia": 10}],
	["memorias_10", "Leitora de Aldren", "memorias", 10, 10000, {"essencia": 5}],
	["memorias_30", "Guardiã das Memórias", "memorias", 30, 150000, {"runa": 10}],
	["explorar_1", "Cartógrafa", "mundos_explorados", 1, 8000, {"essencia": 5}],
	["explorar_6", "Mapa Completo", "mundos_explorados", 6, 120000, {"runa": 8}],
	["corridas_10", "Pés de Vento", "corridas", 10, 15000, {"medalha_arena": 10}],
	["presentes_30", "Amiga da Vila", "presentes", 30, 20000, {"runa": 2}],
	["luas_sangue_10", "Filha da Lua Vermelha", "luas_sangue", 10, 30000, {"runa": 3}],
	["desafios_1", "Desafiante dos Reis", "desafios_chefes", 1, 10000, {"medalha_arena": 10}],
	["desafios_10", "Regicida", "desafios_chefes", 10, 120000, {"gema_ametista_4": 1}],
]
const NOME_TIPO_CONQ := {"abates": "Derrote %d monstros", "nivel": "Chegue ao nível %d", "chefes": "Derrote %d chefes de mundo",
	"masmorra": "Vença o andar %d de uma masmorra", "coleta": "Leve uma coleta ao nível %d", "aprimorar": "Aprimore um equipamento a +%d",
	"bestiario": "Chegue ao 1º marco do bestiário em %d tipos de monstro", "maestria": "Chegue à maestria %d (depois do nível 300)",
	"dourados": "Derrote %d monstro(s) dourado(s)", "peixes": "Pesque %d peixes", "pets": "Tenha %d companheiro(s)", "ecos": "Vença %d eco(s) no Totem do Desafio",
	"cavalos": "Tenha %d cavalo(s)", "pratos": "Coma %d pratos da cozinha", "armadilhas": "Escape de %d armadilhas de espinhos", "arena": "Chegue à onda %d na Arena dos Campeões", "colheitas": "Colha %d canteiros na horta da vila", "lendarios": "Derrote %d monstro(s) lendário(s)", "expedicoes": "Complete %d expedições de companheiros", "desafios_chefes": "Vença o Desafio dos Chefes %d vez(es)", "cercos": "Defenda a vila em %d cerco(s)", "esquivas": "Faça %d esquivas perfeitas", "tesouros_x": "Desenterre %d tesouro(s) do Diário do Explorador", "luas_sangue": "Sobreviva a %d Luas de Sangue", "presentes": "Dê %d presentes aos moradores", "corridas": "Complete %d Corridas das Argolas", "mundos_explorados": "Explore 90%% de %d mundo(s)", "memorias": "Ache %d Memórias de Aldren", "rivais": "Vença %d duelo(s) contra o Kael", "giros_roda": "Gire a Roda da Fortuna %d vezes"}

# variações: id -> [modelo base, tinta]
const VARIANTE := {
	"aranha_mata": ["aranha", Color(0.35, 0.55, 0.25)], "vespa_rubra": ["vespa", Color(0.9, 0.3, 0.2)],
	"rato_duna": ["rato", Color(0.85, 0.7, 0.45)], "cobra_areia": ["cobra", Color(0.9, 0.75, 0.45)],
	"aranha_gelo": ["aranha", Color(0.6, 0.8, 1.0)], "maw_gelo": ["maw", Color(0.65, 0.85, 1.0)], "golem_gelo": ["golem", Color(0.55, 0.8, 1.0)],
	"esq_gelo": ["esq_guerreiro", Color(0.7, 0.85, 1.0)], "esq_mago_gelo": ["esq_mago", Color(0.7, 0.85, 1.0)],
	"raptor_cinza": ["raptor", Color(0.45, 0.4, 0.4)], "trex_brasa": ["trex", Color(0.6, 0.25, 0.15)], "maw_brasa": ["maw", Color(1.0, 0.5, 0.3)],
	"aranha_brasa": ["aranha", Color(0.9, 0.35, 0.15)], "abobora_brasa": ["abobora", Color(1.0, 0.55, 0.35)],
	"esq_abismo": ["esq_guerreiro", Color(0.55, 0.4, 0.8)], "esq_ladino_abismo": ["esq_ladino", Color(0.55, 0.4, 0.8)],
	"esq_mago_abismo": ["esq_mago", Color(0.55, 0.4, 0.8)], "warrok_abismo": ["warrok", Color(0.6, 0.45, 0.9)],
	"maw_abismo": ["maw", Color(0.55, 0.4, 0.85)], "rato_gelo": ["rato", Color(0.8, 0.9, 1.0)], "raptor_gelo": ["raptor", Color(0.75, 0.88, 1.0)],
	"vespa_gelo": ["vespa", Color(0.6, 0.85, 1.0)], "warrok_gelo": ["warrok", Color(0.75, 0.9, 1.0)], "estegossauro_brasa": ["estegossauro", Color(0.6, 0.3, 0.2)],
	"raptor_abismo": ["raptor", Color(0.5, 0.35, 0.7)], "vespa_abismo": ["vespa", Color(0.55, 0.35, 0.8)], "trex_abismo": ["trex", Color(0.45, 0.3, 0.65)], "aranha_abismo": ["aranha", Color(0.5, 0.3, 0.7)], "golem_abismo": ["golem", Color(0.6, 0.4, 1.0)],
}

# nomes dos monstros (modelo -> nome no jogo)
const NOME_MONSTRO := {
	"rival_kael": "Kael", "merc_brenna": "Brenna", "merc_odo": "Odo",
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
	"rato": "Ratazana", "aranha": "Aranha Caçadora", "vespa": "Vespa Gigante", "cobra": "Cobra do Capim", "vibora": "Víbora",
	"bandido": "Bandido", "saqueadora": "Saqueadora", "cultista_brasa": "Cultista da Brasa", "cultista_abismo": "Cultista do Abismo", "sapo": "Sapo Venenoso", "raptor": "Raptor", "triceratops": "Tricerátopo", "estegossauro": "Estegossauro",
	"parassauro": "Parassauro", "apatossauro": "Colosso das Dunas", "trex": "Tirano das Dunas", "esq_lacaio": "Esqueleto Lacaio",
	"esq_guerreiro": "Esqueleto Guerreiro", "esq_ladino": "Esqueleto Ladino", "esq_mago": "Esqueleto Feiticeiro",
	"demonio": "Demônio", "dragao_h": "Dragão Guerreiro", "monstro_pedra": "Colosso de Pedra",
	"warrok": "Warrok", "maw": "Devorador", "abobora": "Colosso de Abóbora", "golem": "Golem de Magma",
	"aranha_mata": "Aranha da Mata", "vespa_rubra": "Vespa Rubra", "rato_duna": "Rato das Dunas", "cobra_areia": "Cobra da Areia",
	"aranha_gelo": "Aranha de Gelo", "maw_gelo": "Devorador Gélido", "golem_gelo": "Golem de Gelo", "esq_gelo": "Esqueleto Congelado",
	"esq_mago_gelo": "Feiticeiro do Gelo", "raptor_cinza": "Raptor de Cinzas", "trex_brasa": "Tirano de Brasa",
	"maw_brasa": "Devorador de Brasa", "aranha_brasa": "Aranha de Lava", "abobora_brasa": "Colosso Ardente",
	"esq_abismo": "Cavaleiro do Abismo", "esq_ladino_abismo": "Assassino do Abismo", "esq_mago_abismo": "Necromante",
	"warrok_abismo": "Warrok do Abismo", "maw_abismo": "Devorador do Vazio", "aranha_abismo": "Aranha do Vazio",
	"golem_abismo": "Golem do Vazio", "rato_gelo": "Rato da Neve", "raptor_gelo": "Raptor Glacial", "vespa_gelo": "Vespa do Gelo",
	"warrok_gelo": "Warrok das Neves", "estegossauro_brasa": "Estegossauro de Cinzas", "raptor_abismo": "Raptor do Vazio",
	"vespa_abismo": "Vespa do Vazio", "trex_abismo": "Tirano do Vazio",
}

# ---------------- itens (materiais e consumíveis) ----------------
# tipo: mat, poc (poção), chave. tier = mundo (0..5). preço = venda na loja.
const ITENS := {
	"gema_rubi_1": {"nome": "Rubi Bruto", "tipo": "gema", "tier": 0, "preco": 30, "cor": Color(1.0, 0.25, 0.3)},
	"gema_rubi_2": {"nome": "Rubi Lapidado", "tipo": "gema", "tier": 1, "preco": 90, "cor": Color(1.0, 0.25, 0.3)},
	"gema_rubi_3": {"nome": "Rubi Polido", "tipo": "gema", "tier": 2, "preco": 270, "cor": Color(1.0, 0.25, 0.3)},
	"gema_rubi_4": {"nome": "Rubi Brilhante", "tipo": "gema", "tier": 3, "preco": 810, "cor": Color(1.0, 0.25, 0.3)},
	"gema_rubi_5": {"nome": "Rubi Perfeito", "tipo": "gema", "tier": 4, "preco": 2430, "cor": Color(1.0, 0.25, 0.3)},
	"gema_esmeralda_1": {"nome": "Esmeralda Bruta", "tipo": "gema", "tier": 0, "preco": 30, "cor": Color(0.3, 0.95, 0.45)},
	"gema_esmeralda_2": {"nome": "Esmeralda Lapidada", "tipo": "gema", "tier": 1, "preco": 90, "cor": Color(0.3, 0.95, 0.45)},
	"gema_esmeralda_3": {"nome": "Esmeralda Polida", "tipo": "gema", "tier": 2, "preco": 270, "cor": Color(0.3, 0.95, 0.45)},
	"gema_esmeralda_4": {"nome": "Esmeralda Brilhante", "tipo": "gema", "tier": 3, "preco": 810, "cor": Color(0.3, 0.95, 0.45)},
	"gema_esmeralda_5": {"nome": "Esmeralda Perfeita", "tipo": "gema", "tier": 4, "preco": 2430, "cor": Color(0.3, 0.95, 0.45)},
	"gema_safira_1": {"nome": "Safira Bruta", "tipo": "gema", "tier": 0, "preco": 30, "cor": Color(0.3, 0.5, 1.0)},
	"gema_safira_2": {"nome": "Safira Lapidada", "tipo": "gema", "tier": 1, "preco": 90, "cor": Color(0.3, 0.5, 1.0)},
	"gema_safira_3": {"nome": "Safira Polida", "tipo": "gema", "tier": 2, "preco": 270, "cor": Color(0.3, 0.5, 1.0)},
	"gema_safira_4": {"nome": "Safira Brilhante", "tipo": "gema", "tier": 3, "preco": 810, "cor": Color(0.3, 0.5, 1.0)},
	"gema_safira_5": {"nome": "Safira Perfeita", "tipo": "gema", "tier": 4, "preco": 2430, "cor": Color(0.3, 0.5, 1.0)},
	"gema_topazio_1": {"nome": "Topázio Bruto", "tipo": "gema", "tier": 0, "preco": 30, "cor": Color(1.0, 0.8, 0.25)},
	"gema_topazio_2": {"nome": "Topázio Lapidado", "tipo": "gema", "tier": 1, "preco": 90, "cor": Color(1.0, 0.8, 0.25)},
	"gema_topazio_3": {"nome": "Topázio Polido", "tipo": "gema", "tier": 2, "preco": 270, "cor": Color(1.0, 0.8, 0.25)},
	"gema_topazio_4": {"nome": "Topázio Brilhante", "tipo": "gema", "tier": 3, "preco": 810, "cor": Color(1.0, 0.8, 0.25)},
	"gema_topazio_5": {"nome": "Topázio Perfeito", "tipo": "gema", "tier": 4, "preco": 2430, "cor": Color(1.0, 0.8, 0.25)},
	"gema_ametista_1": {"nome": "Ametista Bruta", "tipo": "gema", "tier": 0, "preco": 30, "cor": Color(0.75, 0.4, 1.0)},
	"gema_ametista_2": {"nome": "Ametista Lapidada", "tipo": "gema", "tier": 1, "preco": 90, "cor": Color(0.75, 0.4, 1.0)},
	"gema_ametista_3": {"nome": "Ametista Polida", "tipo": "gema", "tier": 2, "preco": 270, "cor": Color(0.75, 0.4, 1.0)},
	"gema_ametista_4": {"nome": "Ametista Brilhante", "tipo": "gema", "tier": 3, "preco": 810, "cor": Color(0.75, 0.4, 1.0)},
	"gema_ametista_5": {"nome": "Ametista Perfeita", "tipo": "gema", "tier": 4, "preco": 2430, "cor": Color(0.75, 0.4, 1.0)},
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
	"medalha_arena": {"nome": "Medalha da Arena", "tipo": "mat", "tier": 2, "preco": 25, "cor": Color(1.0, 0.8, 0.35)},
	"runa": {"nome": "Pedra Rúnica", "tipo": "mat", "tier": 2, "preco": 200, "cor": Color(1.0, 0.75, 0.3)},
	"pocao_vida": {"nome": "Poção de Vida", "tipo": "poc", "tier": 0, "preco": 8, "cor": Color(0.95, 0.25, 0.3), "cura": 0.35},
	"pocao_vida_g": {"nome": "Poção de Vida Grande", "tipo": "poc", "tier": 2, "preco": 40, "cor": Color(1.0, 0.15, 0.25), "cura": 0.6},
	"pocao_mana": {"nome": "Poção de Mana", "tipo": "poc", "tier": 0, "preco": 8, "cor": Color(0.3, 0.45, 1.0), "mana": 0.5},
	"frutas": {"nome": "Frutas Silvestres", "tipo": "poc", "tier": 0, "preco": 3, "cor": Color(0.85, 0.2, 0.35), "cura": 0.12},
	"ovo": {"nome": "Ovo", "tipo": "mat", "tier": 0, "preco": 3, "cor": Color(0.97, 0.9, 0.78)},
	"leite": {"nome": "Balde de Leite", "tipo": "mat", "tier": 0, "preco": 4, "cor": Color(0.97, 0.97, 0.95)},
	"pao": {"nome": "Pão", "tipo": "poc", "tier": 0, "preco": 6, "cor": Color(0.9, 0.62, 0.3), "cura": 0.1},
	"couro": {"nome": "Couro", "tipo": "mat", "tier": 0, "preco": 5, "cor": Color(0.62, 0.4, 0.24)},
	"cenoura": {"nome": "Cenoura", "tipo": "poc", "tier": 0, "preco": 4, "cor": Color(0.95, 0.5, 0.15), "cura": 0.04},
	"abobora": {"nome": "Abóbora", "tipo": "mat", "tier": 0, "preco": 6, "cor": Color(0.96, 0.55, 0.1)},
	"torta_abobora": {"nome": "Torta de abóbora", "tipo": "poc", "tier": 0, "preco": 18, "cor": Color(0.85, 0.5, 0.2), "cura": 0.15},
	"carne_crua": {"nome": "Carne crua", "tipo": "poc", "tier": 0, "preco": 4, "cor": Color(0.9, 0.4, 0.42), "cura": 0.03},
	"carne_assada": {"nome": "Carne assada", "tipo": "poc", "tier": 0, "preco": 14, "cor": Color(0.75, 0.45, 0.2), "cura": 0.15},
	"prato_torta": {"nome": "Torta de Frutas", "tipo": "poc", "tier": 0, "preco": 30, "cor": Color(0.9, 0.35, 0.4), "comida": {"hp_p": 8.0, "xp": 12.0}},
	"prato_omelete": {"nome": "Omelete de Ervas", "tipo": "poc", "tier": 0, "preco": 15, "cor": Color(1.0, 0.82, 0.3), "comida": {"hp_p": 6.0, "regen": 2.0}},
	"prato_mingau": {"nome": "Mingau de Leite", "tipo": "poc", "tier": 0, "preco": 18, "cor": Color(0.96, 0.92, 0.8), "comida": {"def_p": 8.0, "regen": 2.0}},
	"prato_peixe": {"nome": "Peixe Assado", "tipo": "poc", "tier": 0, "preco": 20, "cor": Color(1.0, 0.75, 0.45), "comida": {"atk_p": 8.0}},
	"prato_sopa": {"nome": "Sopa de Ervas", "tipo": "poc", "tier": 0, "preco": 25, "cor": Color(0.6, 0.95, 0.5), "comida": {"hp_p": 10.0, "regen": 3.0}},
	"prato_ensopado": {"nome": "Ensopado de Robalo", "tipo": "poc", "tier": 1, "preco": 80, "cor": Color(0.95, 0.65, 0.4), "comida": {"atk_p": 10.0, "def_p": 10.0}},
	"prato_moqueca": {"nome": "Moqueca de Garoupa", "tipo": "poc", "tier": 2, "preco": 180, "cor": Color(1.0, 0.5, 0.3), "comida": {"atk_p": 15.0, "hp_p": 15.0}},
	"prato_banquete": {"nome": "Banquete Dourado", "tipo": "poc", "tier": 3, "preco": 900, "cor": Color(1.0, 0.85, 0.3), "comida": {"atk_p": 20.0, "hp_p": 20.0, "def_p": 20.0, "xp": 20.0}},
	"kit_acampar": {"nome": "Kit de Acampamento", "tipo": "poc", "tier": 0, "preco": 30, "cor": Color(1.0, 0.65, 0.3), "acampar": true},
	"mapa_tesouro": {"nome": "Diário do Explorador", "tipo": "poc", "tier": 0, "preco": 120, "cor": Color(0.95, 0.75, 0.4), "mapa_x": true},
	"oleo_chama": {"nome": "Óleo Flamejante", "tipo": "poc", "tier": 0, "preco": 60, "cor": Color(1.0, 0.5, 0.2), "oleo": "chama"},
	"oleo_eco": {"nome": "Óleo do Eco", "tipo": "poc", "tier": 1, "preco": 120, "cor": Color(0.7, 0.85, 1.0), "oleo": "eco"},
	"oleo_trovao": {"nome": "Óleo do Trovão", "tipo": "poc", "tier": 2, "preco": 250, "cor": Color(1.0, 0.95, 0.4), "oleo": "trovao"},
	"oleo_geada": {"nome": "Óleo Gélido", "tipo": "poc", "tier": 3, "preco": 400, "cor": Color(0.5, 0.85, 1.0), "oleo": "geada"},
	"elixir_xp": {"nome": "Elixir do Saber", "tipo": "poc", "tier": 1, "preco": 120, "cor": Color(1.0, 0.9, 0.4), "buff": "xp"},
	"concha": {"nome": "Concha", "tipo": "mat", "tier": 0, "preco": 5, "cor": Color(0.98, 0.8, 0.72)},
	"estrela_mar": {"nome": "Estrela-do-mar", "tipo": "mat", "tier": 0, "preco": 9, "cor": Color(1.0, 0.55, 0.3)},
	"perola": {"nome": "Pérola", "tipo": "mat", "tier": 2, "preco": 120, "cor": Color(0.96, 0.96, 1.0)},
	"pocao_folego": {"nome": "Poção do Fôlego", "tipo": "poc", "tier": 0, "preco": 25, "cor": Color(0.45, 0.85, 1.0), "folego": true},
	"peixe_lambari": {"nome": "Lambari", "tipo": "mat", "tier": 0, "preco": 6, "cor": Color(0.75, 0.8, 0.85)},
	"peixe_tilapia": {"nome": "Tilápia", "tipo": "mat", "tier": 0, "preco": 14, "cor": Color(0.7, 0.8, 0.7)},
	"peixe_robalo": {"nome": "Robalo", "tipo": "mat", "tier": 1, "preco": 32, "cor": Color(0.75, 0.82, 0.9)},
	"peixe_garoupa": {"nome": "Garoupa", "tipo": "mat", "tier": 2, "preco": 70, "cor": Color(0.85, 0.6, 0.45)},
	"peixe_dourado": {"nome": "Dourado Lendário", "tipo": "mat", "tier": 3, "preco": 300, "cor": Color(1.0, 0.8, 0.25)},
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
	r.append({"est": "bancada", "faz": "kit_acampar", "q": 1, "pede": {"madeira_carvalho": 6, "erva_vida": 2}, "ouro": 20, "nv": 5})
	r.append({"est": "alquimia", "faz": "pocao_vida", "q": 3, "pede": {"erva_vida": 2}, "ouro": 2, "nv": 1})
	r.append({"est": "alquimia", "faz": "pocao_mana", "q": 3, "pede": {"erva_mana": 2}, "ouro": 4, "nv": 1})
	r.append({"est": "alquimia", "faz": "pocao_vida_g", "q": 3, "pede": {"flor_deserto": 2, "erva_vida": 2}, "ouro": 15, "nv": 100})
	# cozinha: pratos dão bônus por 15 minutos (um prato por vez)
	r.append({"est": "alquimia", "faz": "prato_peixe", "q": 1, "pede": {"peixe_lambari": 2, "madeira_carvalho": 1}, "ouro": 5, "nv": 1})
	r.append({"est": "alquimia", "faz": "prato_omelete", "q": 1, "pede": {"ovo": 2, "erva_vida": 1}, "ouro": 3, "nv": 1})
	r.append({"est": "alquimia", "faz": "prato_torta", "q": 1, "pede": {"frutas": 3, "ovo": 1, "leite": 1}, "ouro": 6, "nv": 4})
	r.append({"est": "alquimia", "faz": "pocao_folego", "q": 2, "pede": {"concha": 2, "estrela_mar": 1}, "ouro": 4, "nv": 3})
	r.append({"est": "alquimia", "faz": "elixir_xp", "q": 1, "pede": {"perola": 1, "erva_vida": 2}, "ouro": 10, "nv": 3})
	r.append({"est": "alquimia", "faz": "prato_mingau", "q": 1, "pede": {"leite": 1, "ovo": 1}, "ouro": 4, "nv": 3})
	r.append({"est": "alquimia", "faz": "prato_sopa", "q": 1, "pede": {"peixe_tilapia": 1, "erva_vida": 2}, "ouro": 8, "nv": 5})
	r.append({"est": "alquimia", "faz": "prato_ensopado", "q": 1, "pede": {"peixe_robalo": 2, "erva_mana": 2}, "ouro": 30, "nv": 50})
	r.append({"est": "alquimia", "faz": "prato_moqueca", "q": 1, "pede": {"peixe_garoupa": 2, "flor_deserto": 2}, "ouro": 80, "nv": 100})
	r.append({"est": "alquimia", "faz": "prato_banquete", "q": 1, "pede": {"peixe_dourado": 1, "lirio_gelo": 2, "essencia": 2}, "ouro": 300, "nv": 150})
	r.append({"est": "alquimia", "faz": "oleo_chama", "q": 1, "pede": {"erva_vida": 3, "essencia": 2}, "ouro": 40, "nv": 20})
	r.append({"est": "alquimia", "faz": "oleo_eco", "q": 1, "pede": {"erva_mana": 3, "essencia": 3}, "ouro": 120, "nv": 50})
	r.append({"est": "alquimia", "faz": "oleo_trovao", "q": 1, "pede": {"flor_deserto": 3, "essencia": 4}, "ouro": 300, "nv": 100})
	r.append({"est": "alquimia", "faz": "oleo_geada", "q": 1, "pede": {"lirio_gelo": 3, "essencia": 5}, "ouro": 600, "nv": 150})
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
# nível dos monstros do andar; a última masmorra (Abismo) não tem teto: andares sem fim para a maestria
static func nivel_masmorra(t: int, n: int) -> int:
	var nv: Array = MUNDOS[t].nv
	var teto: int = 9999 if t == MUNDOS.size() - 1 else int(nv[1]) + 25
	return clampi(int(nv[0]) + (n - 1) * 6, 1, teto)

static func andar_max(t: int) -> int:
	return 9999 if t == MUNDOS.size() - 1 else 15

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
# história: quem fala quando a missão começa (moradores da vila e Íris, a batedora)
const HISTORIA_MUNDO := [
	{"entrar": [], "tesouro": ["Otávio", "As ruínas dos Campos guardam baús de antes da rachadura no céu. Se achar um, o que tiver dentro é seu. Eu só compro o que você não quiser!"],
		"chefe": ["Tomás", "O Colosso de Abóbora engoliu um caco do Véu, aquela luz roxa que caiu do céu. É por isso que os bichos enlouqueceram. Derrube ele, Yukmei."],
		"depois": ["Selene", "Esse caco ainda pulsa... e aponta para a Floresta Sussurrante. O Véu não caiu num lugar só. Vai ser uma longa viagem."]},
	{"entrar": ["Íris", "A Floresta Sussurrante mudou. As árvores falam à noite e os bichos andam em bando. Fique longe dos ninhos maiores até estar forte."],
		"tesouro": ["Otávio", "Um caçador me vendeu um mapa da floresta. Tem um X perto das ruínas. Leve, de presente... por enquanto."],
		"chefe": ["Tomás", "Warrok era o guardião da mata. O caco virou ele contra a gente. Liberte ele com a sua lâmina."],
		"depois": ["Selene", "Dois cacos. Juntos eles esquentam, como se quisessem ir para o sul. O Deserto de Brasa é o próximo."]},
	{"entrar": ["Íris", "No Deserto de Brasa o sol castiga e as dunas escondem coisa grande. Leve poção sobrando."],
		"tesouro": ["Otávio", "Caravanas antigas sumiram nesse deserto cheias de ouro. Se achar alguma, lembre do velho Otávio."],
		"chefe": ["Tomás", "O Tirano das Dunas sente o caco de longe e vai caçar você. Melhor você caçar ele primeiro."],
		"depois": ["Brunilda", "Esses cacos dão um brilho estranho no metal. Traga minério bom que eu faço uma arma à altura do que vem pela frente."]},
	{"entrar": ["Íris", "Os Picos de Geada congelam até a coragem. Lá em cima, um colosso de gelo guarda o quarto caco."],
		"tesouro": ["Otávio", "Dizem que os templos dos Picos têm baús selados pelo frio. Gelo não segura uma boa picareta."],
		"chefe": ["Tomás", "O Colosso Glacial não sente dor nem frio. Mas sente uma espada bem dada. Vá."],
		"depois": ["Selene", "Quatro cacos. Agora consigo ler: eles formam uma chave. O Véu está se abrindo nas Terras Vulcânicas."]},
	{"entrar": ["Íris", "As Terras Vulcânicas queimam a sola da bota. Os cultistas da brasa adoram o Véu e vão defender o caco."],
		"tesouro": ["Otávio", "Obsidiana vale ouro na capital. E os baús dos cultistas valem mais ainda."],
		"chefe": ["Tomás", "Brasaferro foi forjado no próprio vulcão. Brunilda diz que até ele tem um ponto fraco: o coração de magma."],
		"depois": ["Selene", "Cinco cacos. A chave está quase completa e o céu sobre o Abismo Etéreo já não fecha. É lá que tudo termina."]},
	{"entrar": ["Íris", "O Abismo Etéreo... não tem chão de verdade aqui. O que caiu do céu mora no fundo. Eu volto para a vila; boa sorte, Yukmei."],
		"tesouro": ["Otávio", "Nem eu sei o que se acha no Abismo. Mas se for brilhante, eu compro!"],
		"chefe": ["Tomás", "O Senhor do Abismo é quem rachou o céu. A vila inteira está com você. Feche o Véu de uma vez."],
		"depois": ["Selene", "Você conseguiu! O céu está fechando. Mas o Trono do Abismo ainda ecoa lá embaixo... e o eco não tem fim. Quanto mais fundo, mais forte."]},
]

static func missoes() -> Array:
	var r := []
	r.append({"t": "Derrote 5 monstros nos Campos de Aurora", "tipo": "matar", "alvo": 0, "qtd": 5, "nv": 3,
		"fala": ["Tomás", "Então você é a Yukmei! Sou Tomás, guarda da vila. Desde que o céu rachou, os bichos dos Campos de Aurora andam agressivos. Mostre do que é capaz: derrote 5 deles."]})
	r.append({"t": "Colete 3 ervas (botão Colher perto das flores que brilham)", "tipo": "coletar", "alvo": "colheita", "qtd": 3, "nv": 3,
		"fala": ["Selene", "Muito bem! Eu sou Selene, a alquimista. As flores que brilham guardam um resto de luz da Aurora. Traga 3 e você aprende a fazer poções."]})
	r.append({"t": "Minere 5 minérios de cobre", "tipo": "coletar", "alvo": "mineracao", "qtd": 5, "nv": 4,
		"fala": ["Brunilda", "Espada boa nasce de minério bom. Sou Brunilda, a ferreira. Minere cobre nas pedras com veios e traga para a forja."]})
	r.append({"t": "Forje um equipamento na Forja da vila", "tipo": "forjar", "alvo": 0, "qtd": 1, "nv": 5,
		"fala": ["Brunilda", "Agora é com você: funda as barras e forje sua primeira peça. Martelo firme e paciência."]})
	for t in MUNDOS.size():
		var m: Dictionary = MUNDOS[t]
		var hi: Dictionary = HISTORIA_MUNDO[t] if t < HISTORIA_MUNDO.size() else {}
		var n0: int = m.nv[0]
		var n1: int = m.nv[1]
		var meio := int((n0 + n1) / 2)
		if t > 0:
			r.append({"t": "Viaje até %s (Portal dos Mundos)" % m.nome, "tipo": "entrar", "alvo": t, "qtd": 1, "nv": n0})
			r.append({"t": "Derrote %d monstros em %s" % [20 + t * 10, m.nome], "tipo": "matar", "alvo": t, "qtd": 20 + t * 10, "nv": n0 + 2, "fala": hi.get("entrar", [])})
			r.append({"t": "Forje um equipamento de nível %d ou mais" % n0, "tipo": "forjar", "alvo": n0, "qtd": 1, "nv": n0 + 3})
		r.append({"t": "Abra um baú antigo nas ruínas de %s" % m.nome, "tipo": "tesouro", "alvo": t, "qtd": 1, "nv": n0 + 5, "fala": hi.get("tesouro", [])})
		r.append({"t": "Aprimore um equipamento até +%d" % [3, 5, 7, 9, 11, 13][t], "tipo": "aprimorar", "alvo": [3, 5, 7, 9, 11, 13][t], "qtd": 1, "nv": n0 + 6})
		r.append({"t": "Derrote %d monstros elite em %s" % [3 + t, m.nome], "tipo": "elite", "alvo": t, "qtd": 3 + t, "nv": meio - 10})
		r.append({"t": "Vença o andar %d de %s" % [t + 1, MASMORRAS[t]], "tipo": "masmorra", "alvo": t, "andar": t + 1, "qtd": 1, "nv": meio})
		r.append({"t": "Alcance o nível %d" % (meio + 10), "tipo": "nivel", "alvo": meio + 10, "qtd": 1, "nv": meio + 10})
		r.append({"t": "Derrote %s, o chefe de %s" % [m.nome_chefe, m.nome], "tipo": "chefe", "alvo": t, "qtd": 1, "nv": n1, "fala": hi.get("chefe", [])})
		r.append({"t": "Vença o andar %d de %s" % [t + 4, MASMORRAS[t]], "tipo": "masmorra", "alvo": t, "andar": t + 4, "qtd": 1, "nv": n1, "fala": hi.get("depois", [])})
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
