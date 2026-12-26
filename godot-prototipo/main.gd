extends Node3D
# Vila da Clareira em Godot: mesma vila, mesmos personagens anime e as mesmas habilidades do jogo HTML (que fica de backup).
# Por enquanto tudo roda no aparelho (modo solo); o servidor Colyseus entra depois.

const D = preload("res://dados.gd")
const MundoTerreno = preload("res://mundo_terreno.gd") # FASE 3: continentes e mar
const Hud = preload("res://hud.gd")
const Idioma = preload("res://idioma.gd") # Português ou English (Configurações > Idioma / Language)
const Efeitos = preload("res://efeitos.gd")
const BossMundo = preload("res://boss_mundo.gd")
const Malhas = preload("res://malhas.gd") # juntar malhas sem ler da placa (o jogo não espera o desenho)
const LodMalha = preload("res://lod_malha.gd") # LOD para roupa, cabelo e corpo montados no jogo (NPCs e outros jogadores)
const Terreno = preload("res://terreno.gd")
const Relevo = preload("res://relevo.gd")
const Grafico = preload("res://grafico.gd")
const Mato = preload("res://mato.gd") # mato alto perto do herói (André 2026-11-10)
const Submerso = preload("res://submerso.gd")
const Caverna = preload("res://caverna.gd")
const Andar = preload("res://andar.gd")
const Online = preload("res://online.gd")
const Aquecer = preload("res://aquecer.gd")
const Progresso = preload("res://progresso.gd")
const Menu = preload("res://menu.gd")
const BracoEspada = preload("res://braco_espada.gd")
const MaoFechada = preload("res://mao_fechada.gd")
const Armas = preload("res://armas.gd")
const AnimHeroi = preload("res://anim_heroi.gd")
const CameraHeroi = preload("res://camera_heroi.gd")
const Sons = preload("res://sons.gd")
const Musica = preload("res://musica.gd")
const Inclinar = preload("res://inclinar.gd")
const Encostar = preload("res://encostar.gd") # escalando, corpo, mãos e pés encostam na pedra (André 2026-11-07)
const AguaFx = preload("res://agua_fx.gd")
const Planador = preload("res://planador.gd") # Asas de Brasa: a asa, o rastro e as correntes de vento (protótipo 2026-12-21)
const Armadura = preload("res://armadura.gd")
const Aparencia = preload("res://aparencia.gd")
const VisualNpc = preload("res://visual_npc.gd")
const VidaNpc = preload("res://vida_npc.gd") # NPCs das vilas vivos: ferreiro na bigorna, voltinhas (André 2026-11-27)
var vida_npc
const Criador = preload("res://criador.gd")
const Titulos = preload("res://titulos.gd") # títulos com bônus em cima da cabeça (André 2026-11-12)
const TelaUnica = preload("res://tela_unica.gd") # a tela toda desenhada numa camada só (gráficos, 2026-12-08)
const Trabalho = preload("res://trabalho.gd")
const NadoCrawl = preload("res://nado_crawl.gd") # braçada de crawl por cima do nado do Mixamo (André 2026-11-15)
const Pesca = preload("res://pesca.gd")
const Plantio = preload("res://plantio.gd") # árvores plantadas pelos jogadores (André 2026-11-16)
const Transporte = preload("res://transporte.gd") # FASE 1: packs e transportes do Quimera
const Cenario = preload("res://cenario.gd") # ruínas, rochedos, troncos caídos e mato da mata (2026-11-03)
var cenario # cenario.gd
const VilasMundo = preload("res://vilas_mundo.gd") # as mini vilas do mundo grande (história v2, Entrega 3)
var vilas_mundo # vilas_mundo.gd
const MenuTopo = preload("res://menu_topo.gd")
const Combate = preload("res://combate.gd")
const Conversa = preload("res://conversa.gd")
const MissaoFala = preload("res://missao_fala.gd") # a fala do NPC numa janela só dela (André 2026-11-18)
const Troca = preload("res://troca.gd")
const Duelo = preload("res://duelo.gd") # duelo (André 2026-11-17, shared/duelo.js)
const ArenaPvp = preload("res://arena_pvp.gd") # Arena PvP 3x3 Geada x Chama (André 2026-11-21, shared/arena.js)
const AlvoQuadro = preload("res://alvo_quadro.gd") # quadro do alvo (André 2026-11-17, como no Quimera)
const Buffs = preload("res://buffs.gd") # buffs e debuffs perto da barra de vida (André 2026-11-25)
const LeilaoUi = preload("res://leilao_ui.gd") # Casa do Comércio: o leilão do Otávio no Rio Claro (história v2, Entrega 3)
const Reforco = preload("res://reforco.gd")
const Festa = preload("res://festa.gd")
const DropsPainel = preload("res://drops_painel.gd")
const DungeonFim = preload("res://dungeon_fim.gd")
const Reinicio = preload("res://reinicio.gd")
const Amigos = preload("res://amigos.gd")
const Chat = preload("res://chat.gd")
const Minimapa = preload("res://minimapa.gd")
const VoltaVila = preload("res://volta_vila.gd")
const Totem = preload("res://totem.gd") # totens de teleporte (André 2026-11-10)
const DestinoPrevio = preload("res://destino_previo.gd") # teleporte: o destino monta durante a canalização (André 2026-12-21)
const MissaoAtiva = preload("res://missao_ativa.gd") # missão ativa no canto esquerdo com "Ir para" (André 2026-11-11)
const Nevoa = preload("res://nevoa.gd") # névoa das zonas ainda fechadas (progressão até o Nv 100, André 2026-11-10)
const Rota = preload("res://rota.gd")
const Seguir = preload("res://seguir.gd") # botão Seguir da Cecília (André 2026-11-17)
const Construcao = preload("res://construcao.gd")
const BaseCla = preload("res://base_cla.gd") # base do clã no mapa (André 2026-11-22)
const CidadeViva = preload("res://cidade_viva.gd") # moradores trabalhando na rua da cidade perto do herói (André 2026-12-18)
const Jantar = preload("res://jantar.gd") # jantar do clã na Mesa do Clã (André 2026-11-25)
const EditarHud = preload("res://editar_hud.gd")
const RetratoHeroi = preload("res://retrato_heroi.gd")
const Montaria = preload("res://montaria.gd")
const Morte = preload("res://morte.gd") # sensação de morrer: vida baixa (vermelho, coração) e a tela de queda

const RAIO := 34.0
const RESOLUCAO_PADRAO := 0.6 # mesma nitidez do site (1.75x numa tela de ~904 pontos de largura)
const LACOS := ["parada", "parada_solta", "parada_solta_m", "parada_maleta", "parada_calma", "parada_bracos", "parada_esticar_bracos", "parada_esticar_pescoco", "andar", "trote", "corrida", "lado_e_andar", "lado_d_andar", "tras_andar", "lado_e_correr", "lado_d_correr", "tras_correr", "espada_parada", "cajado_parada", "queda", "parede_agarrado", "parede_beirada", "parede_balanca", "nadar", "boiar", "crawl", "boiar_ac", "golfinho", "afundar", "sentado_chao"]

# inimigos: monstros do Bestiário (modelos/puglin.glb e imp.glb), nunca dentro da vila. Os do acampamento do leste
# saíram (pedido do André 2026-11-02): agora ficam no campo de caça lá fora (mundo.caca, regra do Quimera, veja passo_cacas)
const BANDO := []
const NOME_TIPO := {"puglin": "Puglin", "imp": "Imp", "chefe": "Imp Chefe", "lobo": "Lobo", "golem": "Golem de Magma", "maw": "Maw", "warrok": "Warrok", "tita": "Titã", "dragao": "Dragão", "golem_pedra": "Golem de Pedra", "golem_lider": "Golem de Magma Líder"}
# o lobo (modelos/lobo.glb, feito por IA) era montaria de teste e virou bicho de caça (pedido do André 2026-11-03)
const MODELO_TIPO := {"puglin": "puglin", "imp": "imp", "chefe": "imp", "lobo": "lobo", "golem": "golemlava", "maw": "lagarto", "warrok": "warrok", "tita": "tita", "dragao": "dragao", "golem_pedra": "golempedra", "golem_lider": "golemlava"}
# NPCs: lugar e função vêm do servidor (dados/mundo.json); aqui só o modelo de cada um
const MODELO_NPC := {"lider": "fumiriya", "curandeira": "shino", "comerciante": "vivi", "andarilho": "vita", "ferreiro": "cabelo_m", "reset": "cabelo_m",
	"m_lenha": "cabelo_m", "m_pedra": "cabelo_m", "m_metal": "cabelo_m", "m_horta": "vivi", "m_peixe": "cabelo_m", "m_couro": "cabelo_m", # mercadores de pack (FASE 1)
	"m_conserva": "vivi", "m_abobora": "cabelo_m", "m_perola": "vivi", "m_ervas": "cabelo_m", "m_obsid": "cabelo_m", "m_brasa": "vivi", "m_sal": "cabelo_m", # e os do mundo grande (FASE 3); Bartolo do Cais Sul (2026-11-28)
	"alquimista": "shibu"} # Mirela, a alquimista (André 2026-11-09)
# NPCs pintados com a "tinta" de shared/dados.js (cabelo, roupa, calça e tamanho). O Tomás virou homem (pedido do André,
# 2026-11-03): base masculina com roupa de couro marrom, mais alto, para não ficar igual ao Mestre Ivo
# O Aldo virou o ancião da vila (pedido do André, 2026-11-05): cabelo grisalho da tinta dele
const TINGIR_NPC := ["ferreiro", "lider", "m_lenha", "m_pedra", "m_metal", "m_horta", "m_peixe", "m_couro", "m_conserva", "m_abobora", "m_perola", "m_ervas", "m_obsid", "m_brasa", "m_sal", "alquimista"]
const VIDA_INIMIGO := {"puglin": 80.0, "imp": 110.0, "chefe": 220.0, "lobo": 95.0, "golem": 130.0, "maw": 140.0, "warrok": 260.0, "tita": 260.0, "dragao": 260.0, "golem_pedra": 140.0, "golem_lider": 260.0} # TIPOS_INIMIGO de shared/dados.js
# monstros longe do herói (outra clareira): não desenha, não anima e (sem internet) não pensa
const LONGE_INIMIGO := 70.0
const NOME_LONGE := 30.0
# corpos que vêm do VRoid de casaco/moletom com capuz: a blusa vira camisa de linho justa (visual_npc.tirar_casaco)
const SEM_CASACO := ["cabelo_m"]
const EXTRAS := ["shibu", "shibu_sombrio", "cabelo_m", "fumiriya", "shino", "vivi", "vita", "victoria", "cabelo_m", "fumiriya"]

var sol: DirectionalLight3D
var desliza := Vector3.ZERO # "corrigir" pequeno do servidor (online.gd): o corpo desliza até o lugar certo em vez de pular
var camera: Camera3D
var grama: MultiMeshInstance3D
var mato # mato.gd: capim alto e samambaia perto do herói
var hud
var fx
var boss_mundo # boss_mundo.gd: bosses de mundo (André 2026-11-11): aviso no chão, barra no topo, efeitos no herói
var morte # morte.gd: bordas vermelhas, coração e cor sumindo com a vida baixa; "VOCÊ CAIU" e o escuro ao morrer
var combate # combate.gd: aviso antes do golpe do monstro, tranco, firme, esquiva, morte em fumaça
var cache := {}
var armas_lugar := {} # por personagem: onde a espada e o cajado ficam presos (cada corpo tem a mão num jeito)
var mundo: Dictionary # dados/mundo.json: pedras, casas e regras de escalada (iguais às do servidor)
var terreno
var relevo # relevo.gd: montanha e lagos (desenho)
var leve # visual_leve.gd: Sombras "Leves" e cor da grama "Natural" (Configurações, André 2026-11-10)
var grafico # grafico.gd: qualidade gráfica Baixa/Média/Alta (Configurações; a primeira vez escolhe pelo celular)
var dia # dia_noite.gd: dia e noite do Quimera (relógio da conta, céu, luz e o sono na cama)
var caverna # caverna.gd: a Caverna da Montanha (primeira dungeon), desenhada aos poucos quando o herói chega perto
var cavernas_mundo: Array = [] # caverna.gd das cavernas do mundo grande (Parte 8)
# o quanto o herói está no escuro de alguma caverna (0 fora): quem manda na luz lá dentro é a caverna.gd
func escuro_caverna() -> float:
	var e: float = float(caverna.escuro) if caverna != null else 0.0
	for c in cavernas_mundo:
		e = maxf(e, float(c.escuro))
	return e
var mov # andar.gd: como o herói anda, colide e escala
var _clip_visto := -1
var online # online.gd: servidor do Oracle (login, outros jogadores, dano de verdade)
var aquecer # aquecer.gd: mostra cada efeito e monstro uma vez atrás da capa (sem travada no primeiro uso)
var lentidao # lentidao.gd: anota sozinho os segundos de câmera lenta, puxão do servidor e travada (manda para o servidor)
var mascara: Image
var vila_no: Node3D # a vila (vila.glb): de onde sai a pedra dos veios
var trabalho # trabalho.gd: estamina, veios, coleta e criação (Parte 3 do Quimera)
var transporte # transporte.gd: packs, carrinho, barquinho e navio mercante (FASE 1, cópia do Quimera)
var plantio # plantio.gd: árvores plantadas pelos jogadores (muda, jovem, adulta), André 2026-11-16
var pesca # pesca.gd: pescaria igual à do Quimera (André 2026-11-08): botão Pescar, vara, boia, linha e a briga

# ---------- herói ----------
var heroi: Node3D
var expressao: Expressao # rosto no combate: olhos semicerrados no dano, olhar firme no combo (expressao.gd)
var heroi_anim # anim_heroi.gd: AnimationTree com locomoção misturada e ações por cima (mesma cara do AnimationPlayer)
var heroi_esq: Skeleton3D
var espada: Node3D
var cajado: Node3D
var mao_direita := -1
var mao_esquerda := -1
var h := {"vida": 120.0, "mana": 100.0, "vy": 0.0, "pulos": 0, "morto": 0.0, "modo": "Espada", "combo": 0, "combo_ate": 0.0,
	"dash": 0.0, "dash_dir": Vector3.ZERO, "segurando": false, "ultimo_basico": 0.0, "escudo": 0.0, "escudo_ate": 0.0,
	"combo_fim": -9.0, "mao": 0, "pend": null, "lunge": null, "sem_alvo": -9.0, "vel_k": 1.0, "golpe_forte": false,
	"alvo_fixo": null, "mira_ate": -9.0, "mira_espada": null, "alvo_botao": false} # alvo_fixo: monstro travado do mago (alvo_travado)
# alvo_botao: o alvo_fixo veio do botão Trocar alvo (trocar_alvo): aí a espada e as skills de espada também vão nele
# mira_espada: o bicho do último corte da espada (o corpo continua virado para ele até mira_ate, andando de lado)
# mira_ate: até quando o mago continua virado para o alvo depois do último tiro da Faísca (anda de lado e de costas)
var acao := {} # o que o herói está fazendo agora (golpe, habilidade, rolamento...)
var recargas := {} # nome -> segundos que faltam
var P # progresso.gd: nível, atributos, skills e os 6 botões
var menu # menu.gd: menu do personagem (toque na barra de vida)
var conversa # conversa.gd: botão Falar e janela do NPC (tocar no NPC vai até ele)
var missao_fala # missao_fala.gd: o que o NPC fala, fora da janela de opções dele
var troca # troca.gd: troca entre jogadores com cadeado (tocar noutro jogador, só online)
var duelo # duelo.gd: duelo entre jogadores e com a Cecília/Dario (botão no cartão da troca)
var arena_pvp # arena_pvp.gd: Arena PvP 3x3 Geada x Chama (botão PvP do menu do topo)
var alvo_atual = null # quem a marca no chão aponta (monstro, chefe ou o outro do duelo)
var alvo_quadro # alvo_quadro.gd: nome, nível e vida do alvo, à esquerda
var buffs # buffs.gd: ícones de buff/debuff do herói, do alvo e do time, e a dica ao tocar
var leilao # leilao_ui.gd: a janela da Casa do Comércio (só online)
var reforco # reforco.gd: janelinha do reforço de equipamento (igual ao Quimera)
var reinicio # reinicio.gd: faixa "o servidor vai reiniciar" e a contagem de 10 s no alto da tela (André 2026-11-12)
var drops_painel # drops_painel.gd: despojos do boss em coluna na lateral (ícone, nome, quantidade)
var dungeon_fim # dungeon_fim.gd: janela do DPS e o baú no fim da corrida da dungeon (André 2026-12-03)
# o chefe da corrida já caiu (eventos dg_ranking/dg_bau_pronto; online.gd). Só então aparece o Sair da dungeon (André
# 2026-12-14: "aquele botão só deve aparecer no final... somente após matar o boss")
var dg_venceu := false
var dg_bau := {} # baú da dungeon esperando eu abrir ({dg, x, y, z}, evento dg_bau_pronto; shared/corrida.js bauDaCorrida)
var festa # festa.gd: comemoração de nível, missão, liberado, reforço e evoluir (faixa, faíscas, coluna de luz, som)
var chat # chat.gd: chat geral e de amigos (só online; o geral pode ser silenciado)
var amigos # amigos.gd: lista de amigos (até 20) e time com barras de vida e mana (só online)
var volta # volta_vila.gd: casinha do menu do topo (Voltar para a vila) e o lugar onde o herói estava ao sair
var totem # totem.gd: totens de teleporte (descobrir, viajar pagando, área segura, renascer)
var missao_ativa # missao_ativa.gd: a missão da vez à esquerda, embaixo do time; tocar dá "Ir para" (autopath)
var nevoa # nevoa.gd: zonas que a missão principal ainda não abriu (parede de névoa, o herói para na borda)
var menu_topo # menu_topo.gd: Conta, Multijogador e Configurações no canto de cima, recolhe na seta (como o Quimera)
var rota # rota.gd: "Ir para" do mapa, o herói vai sozinho pela estrada (o joystick cancela)
var seguir # seguir.gd: o herói vai atrás da Cecília (botão Seguir no cartão dela)
var espiar # espiar.gd: a câmera segue um recruta do clã (só olha)
var minimapa # minimapa.gd: minimapa no canto de cima à direita; tocar abre o mapa completo
var voz # voz.gd: comando de voz no celular (Configurações > Comando de voz; André 2026-11-14)
var construcao # construcao.gd: Vila dos Lotes (comprar lote, modo construção e horta, como no Quimera)
var base_cla # base_cla.gd: as bases dos clãs (a cidade de cada clã)
var cidade_viva # cidade_viva.gd: moradores animados na rua da cidade mais perto (só enfeite do app)
var jantar # jantar.gd: o jantar do clã (a janela, a comida na mesa e o herói sentado)
var editar_hud # editar_hud.gd: segurar o painel de vida e mana abre o modo de editar a interface
var retrato_heroi # retrato_heroi.gd: rosto do herói no painel
var vibracao := true # Configurações: vibrar no golpe e no dano
var criador # criador.gd: criador de personagem (conta nova e botão Aparência do menu)
var titulos # titulos.gd: nome, nível e título em uso em cima da cabeça
var tela_unica # tela_unica.gd: as CanvasLayer da tela desenhadas numa camada só do RenderingServer (mesma imagem)
var aparencia := {} # cores, altura e rosto do herói (a base é sempre a Ruiva)
var visual := "ruiva" # corpo do herói (criador: a Ruiva e o cabelo_m, CRIADOR.corpos)
const ARQUIVO_APARENCIA := "user://aparencia.cfg" # última aparência (para jogar sem internet)
var tempo := 0.0

# ---------- outros ----------
var inimigos: Array = []
# FPS (varredura 2026-11-10): os monstros a menos de LONGE_INIMIGO do herói, refeita todo quadro em lod_inimigos. O mundo
# grande tem ~400 monstros; as contas de todo quadro que só valem de perto (barras e nomes, quem empurra o herói) olham
# só esta lista em vez de passar pelos 400.
var inimigos_perto: Array = []
var npcs: Array = []
var mundo_dg # mundo_dungeon.gd: com o herói dentro de uma dungeon, o mundo de cima some da tela (André 2026-12-08)
var extras: Array = []

var cam # camera_heroi.gd: segue com mola, vai para as costas correndo, treme no golpe
var braco # braco_espada.gd: espada baixa e para trás ao andar e correr no modo espada
var mao_fechada # mao_fechada.gd: dedos fechados em volta do cajado na mão
var inclinar # inclinar.gd: tronco inclina na curva e o quadril afunda no pouso
var encostar # encostar.gd: escalando, mãos e pés na pedra; _encosta = m que o desenho do herói vai para a frente
var _encosta := 0.0
var _encosta_giro := 0.0 # rad: o corpo fica de frente para a face da pedra
var sons # sons.gd
var musica # musica.gd: música de fundo em loop (volume em Configurações > Música)
var montaria = null # montaria.gd: montado no lobo (botão do lobo); null = a pé
var planador_fx # planador.gd: o visual do planador (quem plana é o andar.gd)
# sensação do combate (ajuste aqui testando no celular)
const FILA_TEMPO := 0.3 # s que um botão apertado na hora errada fica guardado esperando poder sair
const FILA_PULO := 0.15 # o pulo apertado pouco antes de pousar sai no pouso
const TREME := 0.15 # André 2026-11-02: pouca mudança de câmera no combate (era 0,22)
const TREME_FORTE := 0.38
var fila = null # botão guardado: {q, ate}
var _impacto_quadro := -1
var _passo_dist := 0.0 # metros andados desde o último som de passo
var _quadril := 0.0 # afundada do quadril no pouso (m)
# Nado nos lagos fundos (André 2026-11-06): boiando o herói nada (anim_heroi.gd), as armas vão para as costas e não
# dá para lutar. O corpo sobe um pouco para a cabeça e as costas ficarem fora da água (o Mixamo nada mais baixo).
var _nadando := false
var crawl # nado_crawl.gd: os braços em moinho e a batida de pernas (André 2026-11-15, no jeito do ArcheAge)
var agua_fx # agua_fx.gd: espuma em volta, rastro em V e respingo das braçadas
# cajado nas costas nadando (direção de arte 2026-11-06): deitado, a chama passava da cabeça como uma lança; desliza
# CAJADO_NADO m para os pés (a chama fica na nuca). Boiando de pé fica no lugar.
const CAJADO_NADO := 0.35
var _caj_base = null # posição do cajado nas costas (no osso), guardada ao prender
var _saindo_agua := 0.0 # segundos que faltam da saída do lago (do nado até ficar de pé)
var _sobe_agua := 0.0 # metros que o corpo sobe agora
# André 2026-11-06 (2ª): estava alto demais (peito todo fora). Agora só cabeça e ombros saem da água
const SOBE_BOIANDO := 0.05 # boiando parado: ombros e braços abertos na linha da água (André 2026-11-15, como no ArcheAge; antes -0.18)
const SOBE_NADANDO := 0.32 # nadando (Swimming): cabeça e nuca fora, as costas rente à água
const SAIR_AGUA_RITMO := 1.15
# molas do peso do corpo (corpo_vivo): ângulo e velocidade do tronco para a frente e para o lado
const MOLA_K := 110.0 # força da mola (maior = volta mais rápido)
const MOLA_AMORT := 10.0 # amortecimento (menor = balança mais vezes; 10 dá um tranco e meio)
var _frente := 0.0
var _frente_v := 0.0
var _incl := 0.0
var _incl_v := 0.0
var _vel_ant := 0.0
var cam_alvo = null # bicho que o herói está atacando agora (camera_heroi.gd gira para ele)
var _dir_joy := Vector2.ZERO # para onde o joystick aponta agora (a cabeça vira antes do corpo)
var _olhar := 0.0
var _forca_joy := 0.0
# arrancada (pernas da animação própria, anim_heroi.gd): ritmo da animação e até onde ela vai antes de virar corrida
const ARR_RITMO := 1.6 # a animação do Mixamo sai devagar (trote); 1,6x acompanha a rampa de ~0,5 s até a corrida
const ARR_FIM := 1.05 # s da animação: depois disso as pernas voltam para a corrida normal
var _cansaco := 0.0 # 0 a 1: sobe correndo, desce parado; parado, o peito respira mais forte e mais rápido
var _respira := 0.0 # fase da respiração
var _resp_peso := 0.0 # respiração só aparece parado (entra e sai aos poucos)
var _acel := 0.0 # aceleração no chão (m/s², suavizada): + arrancando, - freando
var _flash := {} # Node3D do inimigo -> {mat, t}
# FPS (08/12): o _flash_passo olhava TODOS os inimigos que já piscaram na sessão (a lista só crescia: cada monstro novo
# que o herói acerta entra e não sai, com o material dele). Agora o quadro anda só nos que estão piscando (t > 0, mesma
# conta), e quem já foi apagado do jogo sai da lista quando ela dobra de tamanho (nunca mais seria usado: piscar()
# ignora nó apagado)
var _flash_vivos := {} # os de _flash com t > 0
var _flash_poda := 64

# teste de desempenho
var etapas := []
var etapa := -1
var t_etapa := 0.0
var quadros := 0
var soma_proc := 0.0
# FPS (2026-11-10): o Teste também mede a placa de vídeo (tempo que a GPU leva para desenhar o quadro) e o tempo do
# processador para mandar desenhar. Assim dá para ver no celular quem segura o FPS: o jogo (CPU) ou a placa (GPU).
var soma_gpu := 0.0
var soma_rcpu := 0.0
var resultados := []
# FPS (auditoria 2026-11-11): o "jogo" (TIME_PROCESS) é o PIOR quadro do último segundo e ainda inclui a espera da tela,
# por isso dava 60-80 ms com o jogo a 40 FPS. Agora o quadro é medido por partes, com os sinais do motor:
# física (passos de física), lógica (scripts, animações, ossos), desenho (mandar desenhar e esperar a tela) e o resto
# (o limite de FPS segurando). Média dos últimos quadros, sempre ligada (são 4 relógios por quadro).
var _q_fis := 0
var _q_proc := 0
var _q_pre := 0
var _q_fim := 0
var q_ms := {"quadro": 0.0, "fisica": 0.0, "logica": 0.0, "desenho": 0.0, "espera": 0.0}
var soma_q := {}
# tranco (conselho de auditoria 2026-11-13): a média esconde a travada. Cada etapa do Teste guarda o tempo de todos os
# quadros (pior, p99, quantos passaram de 33 ms) e conta as chamadas de desenho, os triângulos e os objetos. Fora do
# Teste, a linha mostra o pior quadro dos últimos 5 s e quantas travadas (quadro de 100 ms ou mais) já teve desde que abriu.
var _q_quadros := PackedFloat32Array()
var _pior_janela := 0.0
var _pior_mostra := 0.0
var _pior_t := 0
var travadas := 0
const TRAVADA_MS := 100.0
var _sem_gente := [] # etapa "Sem personagens": [nó, estava visível]
var _desligados_teste := [] # etapas "Sem interface", "Herói sem animação", "Sem monstros": [objeto, propriedade, valor de antes]
var _tela_teste: CanvasLayer
var _rotulo_t := 0.0
var ms_main := 0.0 # tempo do _process do main por quadro (média), aparece no Teste
var rotulo: Label
var botao_teste: Button
const ESPERA := 2.5
const MEDE := 5.0

var t_ready0 := 0 # ms (desde que o app abriu) no começo do _ready: a linha do tempo da entrada (lentidao.gd)
# André 2026-11-15 ("a tela de login está muito lenta"): quanto cada parte do _ready levou (ms), vai junto da linha
# do tempo da entrada (lentidao.gd, campo "partes") para achar o que pesa na abertura do celular
var t_partes := {}
var _t_passo := 0
func _passo(nome: String) -> void:
	var t := Time.get_ticks_msec()
	t_partes[nome] = t - (_t_passo if _t_passo > 0 else t_ready0)
	_t_passo = t
	print("[entrada] ", nome, " ", t_partes[nome], " ms | ", memoria_txt())
# Memória numa linha (2026-11-19, Galaxy S9 de 4 GB morto pelo Android 4 s depois do Entrar): quanto o celular ainda
# tem livre, quanto o Godot pegou no processador e quanto a placa guarda. Vai no log da entrada e no robô do celular.
static func memoria_txt() -> String:
	var info := OS.get_memory_info()
	return "livre %d MB, jogo %d MB, placa %d MB" % [int(info.get("available", -1)) / 1048576,
		OS.get_static_memory_usage() / 1048576, int(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)) / 1048576]
func _ready() -> void:
	t_ready0 = Time.get_ticks_msec()
	if preload("res://opengl_seguro.gd").trocar_se_preciso(get_tree()): # PC em OpenGL: reabre sem o desenho em paralelo
		set_process(false)
		set_physics_process(false)
		set_process_input(false)
		set_process_unhandled_input(false)
		return
	# preparo da placa guardado mesmo quando o Android mata o app no fundo (retomada.gd)
	preload("res://retomada.gd").ajustar()
	# e nunca estragado pela gravação torta do motor: olha o arquivo de tempos em tempos e corta a sobra (retomada.gd)
	var olhar_pso := Timer.new()
	olhar_pso.wait_time = preload("res://retomada.gd").PSO_OLHAR_S
	olhar_pso.autostart = true
	olhar_pso.process_mode = Node.PROCESS_MODE_ALWAYS
	olhar_pso.timeout.connect(func(): preload("res://retomada.gd").pso_olhar())
	add_child(olhar_pso)
	Idioma.iniciar() # Português ou English (idioma.gd): antes de montar qualquer texto
	get_tree().quit_on_go_back = false # o Voltar do Android fecha a janela de cima (voltar_android)
	# Godot 4.7 (André 2026-11-12, "o app não abre"): mais linhas de fundo (grafico.gd ajustar_linhas), gravado para a
	# próxima abertura. Não fecha mais o jogo: a trava de verdade era o pré-carregamento em segundo plano (pre_carregar).
	if Grafico.ajustar_linhas():
		Grafico.linhas_avisou()
	get_viewport().scaling_3d_scale = RESOLUCAO_PADRAO
	grafico = Grafico.new(self) # primeiro: tudo que entra na cena daqui em diante recebe o alcance do nível escolhido
	add_child(grafico)
	# desenho em paralelo (APK 2026-11-12): rodou uns segundos sem cair, a escolha do jogador volta a valer (grafico.gd)
	get_tree().create_timer(Grafico.PARALELO_OK).timeout.connect(func():
		if is_instance_valid(grafico):
			grafico.paralelo_confirmar())
	# cardápio do app no balde da Oracle, sem APK novo (André 2026-11-18): grava o endereço para a próxima abertura
	add_child(preload("res://balde_cardapio.gd").new())
	# junta as atualizações antigas guardadas no celular, para nunca precisar baixar o jogo inteiro (André 2026-12-24)
	add_child(preload("res://juntar_atualizacoes.gd").new())
	# toda lista rola arrastando o dedo, com inércia (André 2026-11-24, rolagem_toque.gd)
	add_child(preload("res://rolagem_toque.gd").new())
	montar_versao()
	P = Progresso.new()
	h.vida = P.st.vidaMax
	h.mana = P.st.manaMax
	armas_lugar = JSON.parse_string(FileAccess.get_file_as_string("res://modelos/armas.json"))
	mundo = JSON.parse_string(FileAccess.get_file_as_string("res://dados/mundo.json"))
	pre_carregar()
	pedir_aparencia_salva()
	_passo("dados")
	terreno = Terreno.new(mundo)
	mov = Andar.new(terreno, mundo)
	mov.jogo = self
	mascara = preload("res://imagem_cpu.gd").ler(load("res://modelos/mascara_vila.png")) # pelo arquivo, não pela placa (Mali-G72)
	if mascara.is_compressed():
		mascara.decompress()
	montar_ambiente()
	_passo("ambiente")
	var vila: Node3D = load("res://modelos/vila.glb").instantiate()
	add_child(vila)
	vila_no = vila
	_passo("vila_glb")
	for mi in vila.find_children("*", "MeshInstance3D", true, false):
		if mi.get_aabb().size.x > 200.0: # o chão do site: troco pelo meu, com as trilhas
			mi.visible = false
	pintar(vila, false)
	_passo("pintar")
	montar_mata(vila)
	_passo("mata")
	cenario = Cenario.new(self)
	add_child(cenario)
	_passo("cenario")
	vilas_mundo = VilasMundo.new(self)
	add_child(vilas_mundo)
	_passo("vilas_mundo")
	alcance_da_vila(vila)
	achar_troncos(vila)
	juntar_vila(vila)
	_passo("juntar_vila")
	montar_chao()
	_passo("chao")
	# André 2026-11-10 ("pode tirar essas plantinhas quadradas que sobraram, todas, no mapa inteiro; deixa só o mato
	# novo"): as folhinhas de grama antigas (montar_grama, grama.gdshader) não são mais montadas; o capim e a samambaia
	# do mato.gd ficam. O nó vazio fica para quem ainda fala com a grama (Teste "Sem grama", construcao.gd).
	grama = MultiMeshInstance3D.new()
	# fonte do jogo (Alegreya Sans, OFL) no lugar da letra padrão do Godot: HUD, menus e números de dano
	ThemeDB.fallback_font = load("res://fontes/AlegreyaSans-Bold.ttf")
	fx = Efeitos.new()
	fx.mundo = self
	add_child(fx)
	boss_mundo = BossMundo.new(self)
	add_child(boss_mundo)
	_passo("fx_boss")
	agua_fx = AguaFx.new()
	add_child(agua_fx)
	planador_fx = Planador.new(self)
	add_child(planador_fx)
	combate = Combate.new(self)
	criar_heroi()
	_passo("heroi")
	for b in BANDO:
		var e := criar_inimigo(b.id, Vector3(b.x, 0, b.z), b.get("nome", "Inimigo"), b.get("escala", 1.0))
		e.tipo = b.tipo
		e.vida_max = VIDA_INIMIGO.get(b.tipo, D.INIMIGO.vida)
		e.vida = e.vida_max
	# 111 monstros e os espantalhos nascem aos poucos depois que a tela abre (criar_aos_poucos), na mesma ordem de
	# antes: o servidor chama cada um pela posição na lista (v). Todos ficam a mais de 70 m de onde o herói nasce.
	montar_cacas() # só põe na fila
	_a_criar.append(montar_treino)
	# André 2026-11-15 ("a tela de login está muito lenta"): os NPCs da vila eram quase metade da montagem com a tela
	# parada (5,4 s de 12,6 s no robô). Agora nascem na fila (criar_aos_poucos), na frente dos monstros, atrás da capa e
	# da janela "Entrar como…"; a capa só sai quando a fila acaba (online.gd), então ninguém vê a vila sem eles.
	var fila_npcs: Array = []
	npcs_pack = fichas_pack(mundo.get("npcs", []))
	for n in mundo.get("npcs", []):
		if npc_so_de_perto(n): # gente das mini vilas e mestres longe da vila inicial: o corpo só nasce de perto (npcs_das_vilas)
			npcs_vila.append(n)
			continue
		fila_npcs.append(criar_npc.bind(MODELO_NPC.get(n.id, "vivi"), Vector3(float(n.x), 0, float(n.z)), str(n.nome).get_slice(",", 0), n))
	_a_criar = fila_npcs + _a_criar # NPC não entra em inimigos: a ordem dos monstros (o v do servidor) não muda
	camera = Camera3D.new()
	camera.far = 400
	add_child(camera)
	cam = CameraHeroi.new(self, camera)
	cam.colocar(heroi.position)
	_passo("bando_npcs")
	sons = Sons.new()
	add_child(sons)
	sons.ouvinte = heroi
	sons.terreno = terreno
	musica = Musica.new()
	add_child(musica)
	hud = Hud.new()
	add_child(hud)
	hud.apertou.connect(usar)
	_passo("sons_hud")
	morte = Morte.new(self)
	add_child(morte)
	hud.soltou.connect(func(a): if a == "basico": h.segurando = false)
	hud.nome = "Ruiva"
	mostrar_build()
	trabalho = Trabalho.new(self)
	add_child(trabalho)
	_passo("trabalho")
	pesca = Pesca.new(self)
	add_child(pesca)
	plantio = Plantio.new(self)
	add_child(plantio)
	transporte = Transporte.new(self)
	add_child(transporte)
	menu = Menu.new(self)
	add_child(menu)
	_passo("menu")
	conversa = Conversa.new(self)
	add_child(conversa)
	missao_fala = MissaoFala.new(self)
	add_child(missao_fala)
	_passo("conversa")
	rota = Rota.new(self)
	add_child(rota)
	seguir = Seguir.new(self)
	add_child(seguir)
	hud.tocou.connect(conversa.tocou_tela)
	troca = Troca.new(self)
	add_child(troca)
	duelo = Duelo.new(self)
	add_child(duelo)
	arena_pvp = ArenaPvp.new(self)
	add_child(arena_pvp)
	buffs = Buffs.new(self)
	add_child(buffs)
	hud.buffs = buffs
	hud.m = self # Patente de Guerra (hud.gd): o escudo lê o prog e o relógio do servidor
	alvo_quadro = AlvoQuadro.new(self)
	add_child(alvo_quadro)
	leilao = LeilaoUi.new(self)
	add_child(leilao)
	_passo("troca_leilao")
	reforco = Reforco.new(self)
	add_child(reforco)
	festa = Festa.new(self)
	add_child(festa)
	reinicio = Reinicio.new(self)
	add_child(reinicio)
	drops_painel = DropsPainel.new(self)
	add_child(drops_painel)
	dungeon_fim = DungeonFim.new(self)
	add_child(dungeon_fim)
	hud.festa = festa
	hud.tocou.connect(troca.tocou_tela) # tocar noutro jogador perto: pedir troca
	hud.troca = troca
	amigos = Amigos.new(self)
	add_child(amigos)
	_passo("festa_amigos")
	hud.tocou.connect(tocou_inimigo) # tocar num monstro: vira o alvo travado do mago
	criador = Criador.new(self)
	add_child(criador)
	_passo("menus")
	var cfg := ConfigFile.new()
	var tem_cfg := cfg.load(ARQUIVO_APARENCIA) == OK
	if tem_cfg: # corpo escolhido da última vez (sem internet vale o do celular; online vale o da conta)
		trocar_corpo(str(cfg.get_value("heroi", "visual", "ruiva")), false)
	definir_aparencia(JSON.parse_string(str(cfg.get_value("heroi", "aparencia", "{}"))) if tem_cfg else {}, false)
	montar_teste()
	_passo("aparencia")
	botao_teste.visible = false # André 2026-11-14: o Botão Teste saiu (os registros automáticos já mapeiam o jogo)
	aquecer = Aquecer.new(self)
	add_child(aquecer)
	lentidao = load("res://lentidao.gd").new(self)
	add_child(lentidao)
	online = Online.new(self)
	add_child(online)
	if not preload("res://robo_celular.gd").config().is_empty(): # celular de teste (Firebase Test Lab): joga sozinho
		add_child(preload("res://robo_celular.gd").new(self))
	# corpos de reserva para os jogadores que chegam perto (online.gd reservar_corpo): no fim da fila, atrás da capa
	var cri = P.dados.get("criador") if P.dados is Dictionary else null
	for c in (cri.get("corpos", ["ruiva"]) if cri is Dictionary else ["ruiva"]):
		for i in Online.RESERVA:
			_a_criar.append(online.reservar_corpo.bind(str(c)))
	_passo("online")
	chat = Chat.new(self) # antes do menu do topo: o ícone do balão liga o número de não lidas
	add_child(chat)
	menu_topo = MenuTopo.new(self)
	add_child(menu_topo)
	hud.menu_topo = menu_topo
	musica.tocar() # depois do menu do topo, que já aplicou o volume salvo da música
	minimapa = Minimapa.new(self)
	add_child(minimapa)
	hud.minimapa = minimapa
	espiar = load("res://espiar.gd").new(self) # "Ver" o recruta do painel do clã (André 2026-11-23)
	add_child(espiar)
	voz = load("res://voz.gd").new(self) # só faz algo no Android com o plugin VozJogo; começa desligado
	add_child(voz)
	volta = VoltaVila.new(self)
	add_child(volta)
	totem = Totem.new(self)
	add_child(totem)
	mundo_dg = preload("res://mundo_dungeon.gd").new(self) # dungeon = outro mundo: lá dentro o mundo de cima some (André 2026-12-08)
	add_child(mundo_dg)
	nevoa = Nevoa.new(self)
	add_child(nevoa)
	if mov:
		mov.nevoa = nevoa
	missao_ativa = MissaoAtiva.new(self)
	add_child(missao_ativa)
	hud.missao = missao_ativa
	_passo("paineis")
	volta.carregar() # entra de volta onde estava (online, a primeira foto do servidor manda o lugar da conta)
	construcao = Construcao.new(self)
	add_child(construcao)
	base_cla = BaseCla.new(self)
	add_child(base_cla)
	cidade_viva = CidadeViva.new(self)
	add_child(cidade_viva)
	jantar = Jantar.new(self)
	add_child(jantar)
	hud.construcao = construcao
	hud.tocou.connect(construcao.tocou_tela) # modo construção: tocar no chão leva a mira para lá
	editar_hud = EditarHud.new(self) # por último: lê o layout guardado e passa para todos os elementos
	add_child(editar_hud)
	hud.editor = editar_hud
	retrato_heroi = RetratoHeroi.new(self)
	add_child(retrato_heroi)
	titulos = Titulos.new(self)
	add_child(titulos)
	_passo("fim")
	grafico.aplicar() # resolução, sombra, névoa e alcance do nível escolhido (Alta = como sempre foi)
	_passo("grafico")
	# por último: junta o desenho das camadas da tela que já existem; as que nascem depois entram sozinhas
	tela_unica = TelaUnica.new()
	add_child(tela_unica)

# ---------- cenário ----------
func montar_ambiente() -> void:
	var ceu := PanoramaSkyMaterial.new()
	ceu.panorama = load("res://modelos/ceu.hdr")
	var sky := Sky.new()
	sky.sky_material = ceu
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("cfe2ff")
	env.ambient_light_energy = 0.4
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.68
	env.fog_enabled = true
	env.fog_light_color = Color("a9c8e6")
	env.fog_density = 0.0075
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.22 # cores mais vivas, como o passe de cor do site
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	sol = DirectionalLight3D.new()
	sol.light_color = Color("fff1d6")
	sol.light_energy = 0.9
	sol.shadow_enabled = true
	sol.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sol.directional_shadow_max_distance = 20.0 # era 30 m; André 2026-11-07 aprovou 20 m (FPS na vila: a sombra era ~45% das chamadas de desenho)
	sol.rotation = Vector3(deg_to_rad(-52), deg_to_rad(60), 0)
	add_child(sol)

func montar_chao() -> void:
	var m := ShaderMaterial.new()
	m.shader = load("res://chao.gdshader")
	m.set_shader_parameter("grama_tex", load("res://modelos/forrest_ground_01.jpg"))
	m.set_shader_parameter("terra_tex", load("res://modelos/stony_dirt_path.jpg"))
	m.set_shader_parameter("pedra_tex", load("res://modelos/cobblestone_floor_01.jpg"))
	m.set_shader_parameter("mascara", load("res://modelos/mascara_vila.png"))
	var mk: Dictionary = mundo.get("mascara", {"x0": -30.0, "z0": -34.0, "tam": 56.0})
	m.set_shader_parameter("area", Vector3(float(mk.x0), float(mk.z0), float(mk.tam)))
	m.set_shader_parameter("grama_cru", load("res://modelos/forrest_ground_01.jpg"))
	m.set_shader_parameter("pedra_cru", load("res://modelos/cobblestone_floor_01.jpg"))
	var p := PlaneMesh.new()
	p.size = Vector2(3000, 3000) # a vila, o campo de fora, a mata e, do alto da montanha, a mata até o horizonte (2026-11-05)
	var chao := MeshInstance3D.new()
	chao.mesh = p
	chao.position = Vector3(95, 0, 70)
	# FASE 3 (mundo grande): o chão plano fica só em volta do mapa de hoje (caixa das áreas + 40 m); o resto é o chão dos
	# continentes e o mar (mundo_terreno.gd)
	if not terreno.mundo_g.is_empty():
		var cx0 := INF
		var cx1 := -INF
		var cz0 := INF
		var cz1 := -INF
		for a in mundo.get("areas", []):
			var r: float = maxf(float(a.get("r", 0.0)), maxf(float(a.get("rx", 0.0)), float(a.get("rz", 0.0)))) * 1.2 + 40.0
			cx0 = minf(cx0, float(a.x) - r)
			cx1 = maxf(cx1, float(a.x) + r)
			cz0 = minf(cz0, float(a.z) - r)
			cz1 = maxf(cz1, float(a.z) + r)
		p.size = Vector2(cx1 - cx0, cz1 - cz0)
		chao.position = Vector3((cx0 + cx1) * 0.5, 0, (cz0 + cz1) * 0.5)
		terreno.ligar_mascara(m) # o chão plano só onde a grade do mundo é o mapa de hoje (nada de quadrado)
		_passo("chao_plano")
		var chao_mundo := MundoTerreno.new(terreno)
		chao_mundo.fazendas = Mato.fazendas(P.dados)
		add_child(chao_mundo)
		_passo("chao_mundo") # registro da entrada: as partes do "chao" (Poco 08/12: 3,8 s no total) aparecem separadas
	chao.material_override = m
	chao.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(chao)
	# lagos e montanha (relevo.gd, pedido do André 2026-11-05): o chão plano abre buraco nos lagos
	# Caverna da Montanha (2026-11-06): nasce antes da montanha, que abre o buraco da boca para o arco da caverna
	caverna = Caverna.new(self, terreno)
	relevo = Relevo.new(terreno, m, load("res://modelos/forrest_ground_01.jpg"), caverna.buraco_na_montanha)
	add_child(relevo)
	add_child(caverna)
	_passo("chao_relevo")
	# Parte 8 (2026-11-09): as cavernas do mundo grande, o mesmo desenho (montam só com o herói perto)
	for cm in terreno.tuneis_mundo:
		var cw = Caverna.new(self, terreno, cm)
		cavernas_mundo.append(cw)
		add_child(cw)
	# Dungeons de grade (André 2026-12-03): o labirinto largo de cada uma (dungeon.gd, monta só com o herói perto)
	for dg in terreno.dungeons:
		add_child(preload("res://dungeon.gd").new(self, terreno, dg))
	_passo("chao_cavernas")
	dia = preload("res://dia_noite.gd").new(self) # dia e noite (André 2026-11-07): depois do ambiente e da caverna
	add_child(dia)
	add_child(Submerso.new(self)) # câmera dentro do lago: tom azul, neblina e luz da superfície (André 2026-11-07)
	_passo("chao_dia")
	relevo.copas_simples(arvores_mata, _malhas_mata) # do alto: as árvores além de 80 m viram copas simples
	_passo("chao_copas")
	mato = Mato.new(self) # capim alto e samambaia de verdade em volta do herói (André 2026-11-10)
	add_child(mato)
	add_child(preload("res://pedras_encosta.gd").new(self)) # pedras soltas nas encostas (revisão do mapa, 2026-12-08)
	leve = preload("res://visual_leve.gd").new(self) # depois da mata, do chão e do mato (acha tudo que já existe)
	add_child(leve)

# chão onde um efeito ou um drop cai: com o herói lá dentro da caverna da montanha, o chão da caverna (não o alto da
# montanha, que fica por cima do túnel)
func chao_em(x: float, z: float) -> float:
	if heroi != null and terreno != null and not terreno.dentro_caverna(heroi.position.x, heroi.position.z, heroi.position.y + 0.3).is_empty():
		return terreno.altura(x, z, heroi.position.y + 0.5)
	return terreno.altura(x, z) if terreno else 0.0

func peso_vila(x: float, z: float) -> float:
	var mk: Dictionary = mundo.get("mascara", {"x0": -30.0, "z0": -34.0, "tam": 56.0})
	var i := int((x - float(mk.x0)) / float(mk.tam) * mascara.get_width())
	var j := int((z - float(mk.z0)) / float(mk.tam) * mascara.get_height())
	if i < 0 or j < 0 or i >= mascara.get_width() or j >= mascara.get_height():
		return 0.0
	var c := mascara.get_pixel(i, j)
	return max(c.r, c.g)

# Estilo pintado do site: sombra em degraus (toon), sem brilho de foto, contorno escuro nos personagens
var pintados := {}
var folhas: Array = [] # [MeshInstance3D, AABB no mundo] de copas e samambaias (somem quando tapam o herói)
func pintar(raiz: Node, personagem: bool, ruivo := false) -> void:
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		if not personagem and mi.mesh.get_surface_count() > 0:
			var m0 = mi.mesh.surface_get_material(0)
			if m0 is BaseMaterial3D and m0.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
				folhas.append([mi, null])
		for i in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(i)
			if not (m is StandardMaterial3D):
				continue
			# a malha é a mesma em todos os corpos do mesmo modelo (e em todas as cópias de uma árvore ou casa): o
			# material dela já foi pintado no primeiro. Antes cada NPC novo pintava de novo por cima (~30 materiais
			# novos por NPC, 1800 numa volta pelo mapa) e trocava o material de todos os corpos iguais já na cena
			if m.has_meta("pintado"):
				continue
			var nome_mat: String = m.resource_name + " " + mi.mesh.surface_get_name(i)
			var chave = [m, ruivo]
			if not pintados.has(chave):
				var n: StandardMaterial3D = m.duplicate()
				n.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
				n.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
				n.metallic = 0.0
				n.roughness = 1.0
				n.normal_enabled = false
				if personagem:
					n.emission_enabled = false # o brilho próprio do VRoid deixava pele e cabelo lavados
				if n.albedo_texture and not personagem:
					n.albedo_color = n.albedo_color.lerp(Color.WHITE, 0.3)
				if not personagem and n.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
					# folhagem (copas, samambaias): some em degradê perto da câmera, em vez de virar uma folha gigante na tela
					n.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_DITHER
					# samambaia e arbusto (baixos, ficam entre a câmera e o herói): somem mais cedo que as copas
					var baixo: bool = mi.mesh.get_aabb().size.y < 2.0
					n.distance_fade_min_distance = 1.4 if baixo else 0.6
					n.distance_fade_max_distance = 3.0 if baixo else 1.5
				if personagem and "(Outline)" in nome_mat:
					# contorno escuro de desenho (como o MToon): casca um pouco maior, só o lado de trás
					n.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
					n.cull_mode = BaseMaterial3D.CULL_FRONT
					n.grow = true
					n.grow_amount = 0.006
					n.albedo_color = Color(0.12, 0.08, 0.08)
					n.albedo_texture = null
					# sem recorte: a cópia herdava o "recorte" (alpha scissor) do VRoid, mas sem textura o alfa é sempre 1 e nada
					# era cortado. O recorte custava um descarte por pixel na cor e na sombra e tirava da placa o teste de
					# profundidade antecipado (Mali, PowerVR). A imagem é a mesma (gráficos 2026-12-08, corte invisível).
					n.transparency = BaseMaterial3D.TRANSPARENCY_DISABLED
				elif personagem:
					if "SKIN" in nome_mat:
						n.albedo_color = Color(1.0, 0.9, 0.84) # pele com um pouco de cor (o MToon do site sombreia em rosado)
						pele_viva(n, "Face" in nome_mat)
					n.rim_enabled = true # contorno de luz de desenho
					n.rim = 0.25
					n.rim_tint = 0.6
				if ruivo and "HAIR" in nome_mat:
					n.albedo_color = Color(0.9, 0.5, 0.36)
				n.set_meta("pintado", true)
				pintados[chave] = n
			mi.mesh.surface_set_material(i, pintados[chave])

# pele com volume (André 2026-11-05: "um branco liso sem sombra sem brilho"), só com o que o material do Godot já faz,
# sem shader novo nem passe a mais (custa o mesmo no celular):
# - sombra quente: a luz de trás (backlight) entra só no lado escuro, rosada, como o sangue por baixo da pele (sem ela
#   a sombra fica cinza e o claro fica um branco só)
# - contorno de luz um pouco mais forte (o brilho da pele na borda)
# A rugosidade fica 1.0: no toon ela é a largura da passagem luz/sombra, e abaixo disso o rosto do VRoid escurece
# inteiro (cinza). O rosto leva menos rosado que o corpo (o desenho do VRoid já traz blush).
# A pele com cor do criador (aparencia.gd, _shader com pele) faz a mesma ideia na luz própria dela.
static func pele_viva(n: BaseMaterial3D, rosto: bool) -> void:
	n.backlight_enabled = true
	n.backlight = Color(0.24, 0.1, 0.06) if rosto else Color(0.32, 0.12, 0.07)
	n.rim = 0.32

func hsl(hh: float, s: float, l: float) -> Color:
	var v: float = l + s * min(l, 1.0 - l)
	return Color.from_hsv(hh, 0.0 if v == 0.0 else 2.0 * (1.0 - l / v), v)

func montar_grama() -> void:
	var m := PlaneMesh.new()
	m.size = Vector2(0.06, 0.3)
	m.orientation = PlaneMesh.FACE_Z
	m.subdivide_depth = 2
	m.center_offset = Vector3(0, 0.15, 0)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://grama.gdshader")
	m.material = mat
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = m
	# a vila com a mesma quantidade do celular no site; as áreas de fora (mundo.areas depois da primeira) na mesma densidade
	var n0 := 22000
	var fora: Array = mundo.get("areas", []).slice(1).filter(func(o): return not o.get("mata", false)) # a mata tem a dela (grama_da_mata)
	var extras: Array = []
	for o in fora:
		var area: float = float(o.rx) * float(o.rz) if o.has("rx") else float(o.r) * float(o.r)
		extras.append(int(n0 * area / pow(RAIO * 1.15, 2) * 0.8))
	mm.instance_count = n0 + extras.reduce(func(s, n): return s + n, 0)
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261103 # sempre o mesmo sorteio: dá para guardar pronto no celular (grama_guardada)
	var buf := grama_guardada("vila", mm.instance_count)
	if buf.size() != mm.instance_count * 16:
		buf.resize(mm.instance_count * 16)
		for i in mm.instance_count:
			var cx := 0.0
			var cz := 0.0
			var rr := RAIO * 1.15
			var ini := n0
			for q in fora.size():
				if i >= ini:
					cx = float(fora[q].x)
					cz = float(fora[q].z)
					rr = (max(float(fora[q].rx), float(fora[q].rz)) * 1.27) if fora[q].has("rx") else float(fora[q].r) * 1.1
				ini += extras[q]
			var a := 0.0
			var r := 0.0
			for k in 20: # não nasce nas trilhas, na praça nem colada nas casas
				a = rng.randf() * TAU
				r = sqrt(rng.randf()) * rr
				if peso_vila(cx + cos(a) * r, cz + sin(a) * r) <= 0.2 and (i < n0 or mov.dentro_do_mapa(cx + cos(a) * r, cz + sin(a) * r, -3.0)) and not fora_do_plano(cx + cos(a) * r, cz + sin(a) * r):
					break
			var s := rng.randf_range(0.7, 1.3)
			var b := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(s, s * rng.randf_range(0.6, 1.4), s))
			folha(buf, i, b, Vector3(cx + cos(a) * r, 0, cz + sin(a) * r), hsl(rng.randf_range(0.22, 0.27), rng.randf_range(0.45, 0.62), rng.randf_range(0.3, 0.46))) # PALETA.grama do site
		guardar_grama("vila", buf)
	mm.buffer = buf
	grama = MultiMeshInstance3D.new()
	grama.multimesh = mm
	grama.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(grama)
	picar_grama(mm, buf, grama) # o desenho vai em pedaços, filhos deste (o "Sem grama" do Teste ainda esconde tudo)
	grama_da_mata(m, rng)

# Mata (2026-11-03): chão de floresta com pouca grama, mais cheia nas clareiras. Um pedaço por círculo da mata, que
# só é desenhado até 70 m (são muitos)
# lago (com a beirada) ou encosta da montanha: grama solta não nasce (shared/dados.js noRelevo)
# 2026-11-06: a beirada é a faixa de terra em volta da água (mundo.beira) mais um tiquinho
var _folga_beira := 0.8
# em cima da pedra de um totem de teleporte (André 2026-11-10)? Grama e mato não nascem ali
var _totens_chao: Array = []
func no_totem(x: float, z: float) -> bool:
	if _totens_chao.is_empty():
		var td = P.dados.get("totens", {})
		var rr: float = float(td.get("raio", 1.75)) + 0.4 if td is Dictionary else 2.0
		for t in (td.get("lista", []) if td is Dictionary else []):
			_totens_chao.append(Vector3(float(t.x), rr, float(t.z)))
		if _totens_chao.is_empty():
			_totens_chao.append(Vector3(1e9, 0, 1e9))
	for t in _totens_chao:
		if absf(x - t.x) < t.y and absf(z - t.z) < t.y and Vector2(x - t.x, z - t.z).length() < t.y:
			return true
	return false

func fora_do_plano(x: float, z: float) -> bool:
	if no_totem(x, z):
		return true
	if mundo.has("beira"):
		_folga_beira = float(mundo.beira.get("terra_max", 1.6)) * 0.5 + 0.3
	if terreno.altura_montanha(x, z) > 0.15:
		return true
	for L in terreno.lagos:
		if absf(x - L.x) < L.R + 2.0 and absf(z - L.z) < L.R + 2.0 and Terreno.margem_lago(L, x, z) < 1.0 + _folga_beira / minf(L.rx, L.rz):
			return true
	return false

func grama_da_mata(m: Mesh, rng: RandomNumberGenerator) -> void:
	var areas: Array = mundo.get("areas", [])
	for q in areas.size():
		var o: Dictionary = areas[q]
		if not o.get("mata", false):
			continue
		var r0: float = float(o.rx)
		rng.seed = 7000 + q # sempre o mesmo sorteio por círculo (dá para guardar pronto)
		var guardada := grama_guardada("mata%d" % q, -1)
		if guardada.size() >= 16:
			var mg := MultiMesh.new()
			mg.transform_format = MultiMesh.TRANSFORM_3D
			mg.use_colors = true
			mg.mesh = m
			mg.instance_count = guardada.size() / 16
			mg.buffer = guardada
			var gg := MultiMeshInstance3D.new()
			gg.multimesh = mg
			gg.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			gg.visibility_range_end = 70.0
			add_child(gg)
			grama_mata.append(gg)
			continue
		var pts: Array = []
		for t in int(r0 * r0 * 3.2):
			var a := rng.randf() * TAU
			var r := sqrt(rng.randf()) * r0 * 1.1
			var x := float(o.x) + cos(a) * r
			var z := float(o.z) + sin(a) * r
			if not mov.dentro_do_mapa(x, z, -2.0) or peso_vila(x, z) > 0.2 or fora_do_plano(x, z):
				continue
			var antes := false # o pedaço de outro círculo já cobre aqui
			for k in q:
				var o2: Dictionary = areas[k]
				if o2.get("mata", false) and Vector2(x - float(o2.x), z - float(o2.z)).length() < float(o2.rx) * 1.1:
					antes = true
					break
			if antes:
				continue
			var na_clareira := false
			for c in mundo.get("caca", []):
				if Vector2(x - float(c.x), z - float(c.z)).length() < float(c.r) + 1.0:
					na_clareira = true
					break
			if na_clareira or rng.randf() < 0.3:
				pts.append(Vector2(x, z))
		if pts.is_empty():
			continue
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.mesh = m
		mm.instance_count = pts.size()
		var buf := PackedFloat32Array()
		buf.resize(pts.size() * 16)
		for i in pts.size():
			var sc := rng.randf_range(0.7, 1.3)
			var b := Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(sc, sc * rng.randf_range(0.6, 1.4), sc))
			folha(buf, i, b, Vector3(pts[i].x, 0, pts[i].y), hsl(rng.randf_range(0.22, 0.27), rng.randf_range(0.45, 0.62), rng.randf_range(0.3, 0.46)))
		mm.buffer = buf
		var g := MultiMeshInstance3D.new()
		g.multimesh = mm
		g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		g.visibility_range_end = 70.0
		add_child(g)
		grama_mata.append(g)
		guardar_grama("mata%d" % q, buf)

# uma folha de grama no formato do MultiMesh (TRANSFORM_3D + cor): 12 números da posição/giro e 4 da cor
func folha(buf: PackedFloat32Array, i: int, b: Basis, o: Vector3, c: Color) -> void:
	var k := i * 16
	buf[k] = b.x.x; buf[k + 1] = b.y.x; buf[k + 2] = b.z.x; buf[k + 3] = o.x
	buf[k + 4] = b.x.y; buf[k + 5] = b.y.y; buf[k + 6] = b.z.y; buf[k + 7] = o.y
	buf[k + 8] = b.x.z; buf[k + 9] = b.y.z; buf[k + 10] = b.z.z; buf[k + 11] = o.z
	buf[k + 12] = c.r; buf[k + 13] = c.g; buf[k + 14] = c.b; buf[k + 15] = c.a

# Grama pronta guardada no celular (2026-11-03): sortear ~40 mil folhas, conferindo trilha, casa e borda do mapa, levava
# uns 3 s na abertura. O sorteio agora é sempre o mesmo, então na primeira vez ele fica gravado em user://grama/ e nas
# próximas só lê. Muda o mapa (mundo.json ou a máscara da vila) ou a versão abaixo: sorteia e grava de novo.
const GRAMA_VERSAO := "1"
var _grama_chave := ""
func _chave_grama() -> String:
	if _grama_chave == "":
		var hc := HashingContext.new()
		hc.start(HashingContext.HASH_MD5)
		hc.update((GRAMA_VERSAO + JSON.stringify(mundo)).to_utf8_buffer())
		if mascara:
			hc.update(mascara.get_data())
		_grama_chave = hc.finish().hex_encode().left(16)
	return _grama_chave

func grama_guardada(nome: String, n: int) -> PackedFloat32Array:
	var f := FileAccess.open("user://grama/%s_%s.bin" % [nome, _chave_grama()], FileAccess.READ)
	if f == null:
		return PackedFloat32Array()
	var b := f.get_buffer(f.get_length()).to_float32_array()
	if n >= 0 and b.size() != n * 16:
		return PackedFloat32Array()
	return b

func guardar_grama(nome: String, buf: PackedFloat32Array) -> void:
	DirAccess.make_dir_recursive_absolute("user://grama")
	var f := FileAccess.open("user://grama/%s_%s.bin" % [nome, _chave_grama()], FileAccess.WRITE)
	if f:
		f.store_buffer(buf.to_byte_array())

# A grama da vila e das áreas de fora era uma peça só: a placa de vídeo desenhava as ~30 mil folhas sempre que qualquer
# pedacinho aparecia na tela. Agora vai em pedaços de 24 m, e cada pedaço só é desenhado perto (como a grama da mata)
# e quando está na frente da câmera.
const GRAMA_PEDACO := 24.0
const GRAMA_ALCANCE := 92.0 # o pedaço some a 92 m do centro; cada folha some antes, encolhendo de 65 a 75 m (grama.gdshader)
var grama_pedacos: Array = []
var grama_mata: Array = [] # grama das clareiras da mata (a construção também tira a que fica embaixo das peças)
func picar_grama(mm: MultiMesh, buf: PackedFloat32Array, inteira: MultiMeshInstance3D) -> void:
	var grupos := {}
	for i in mm.instance_count:
		var k := Vector2i(floori(buf[i * 16 + 3] / GRAMA_PEDACO), floori(buf[i * 16 + 11] / GRAMA_PEDACO))
		if not grupos.has(k):
			grupos[k] = PackedInt32Array()
		grupos[k].append(i)
	for k in grupos:
		var idx: PackedInt32Array = grupos[k]
		var parte := PackedFloat32Array()
		parte.resize(idx.size() * 16)
		for j in idx.size():
			for c in 16:
				parte[j * 16 + c] = buf[idx[j] * 16 + c]
		var p := MultiMesh.new()
		p.transform_format = MultiMesh.TRANSFORM_3D
		p.use_colors = true
		p.mesh = mm.mesh
		p.instance_count = idx.size()
		p.buffer = parte
		var g := MultiMeshInstance3D.new()
		g.multimesh = p
		g.cast_shadow = inteira.cast_shadow
		g.visibility_range_end = GRAMA_ALCANCE
		inteira.add_child(g)
		grama_pedacos.append(g)
	mm.visible_instance_count = 0 # a peça inteira não desenha mais nada (os pedaços desenham)

# Desempenho (2026-11-03): na mata, a vila inteira (619 peças, a 100-200 m, atrás das árvores e da neblina) ainda era
# desenhada: ~600 das ~900 chamadas de desenho do quadro. Agora cada peça da vila só é desenhada até uma distância
# que depende do tamanho (caixote/balde 60 m, cerca/carroça 90 m, casa e árvore 120 m, maiores sempre), com fade curtinho.
# Dentro da vila nada muda (tudo fica bem mais perto que isso).
func alcance_da_vila(vila: Node3D) -> void:
	for mi in vila.find_children("*", "MeshInstance3D", true, false):
		if not mi.visible or mi.mesh == null:
			continue
		var bb: AABB = mi.global_transform * mi.get_aabb()
		var tam: float = max(bb.size.x, max(bb.size.y, bb.size.z))
		if tam >= 20.0:
			continue # chão, morros e o que marca o horizonte ficam sempre
		# André 2026-11-07 ("prefiro perder um pouquinho de qualidade do que ter jogo travando"): 60/90/120 m viraram
		# 45/70/100 m; a neblina já apaga bastante nessa distância e o fade curtinho evita o susto de aparecer de repente
		mi.visibility_range_end = 45.0 if tam < 2.0 else (70.0 if tam < 6.0 else 100.0)
		mi.visibility_range_end_margin = 8.0
		mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF

# Vila em blocos (André 2026-11-07, FPS na vila: "vai só o lance excluindo pedra e árvore"): as 619 peças soltas do
# vila.glb viram poucos blocos, um por pedaço de chão, por distância de sumir (alcance_da_vila), por material e por
# sombra. Cada bloco é uma chamada de desenho só (antes era uma por peça). Ficam soltas, como eram:
# - árvores da vila e do campo (queda_arvore.gd derruba e esconde cada uma; achar_troncos apaga o tronco na câmera)
# - copas transparentes (somem quando tapam o herói: lista folhas); as samambaias entram nos blocos (veja abaixo)
# - pedras (encostar.gd lê a forma de cada pedra de escalar) e tudo perto de um sólido que não é casa
# - o chão e o que é grande (sempre desenhado) e material com shader próprio
var fetos_terras: Array = [] # samambaias do vila.glb nas Terras {mm, i, t, r}: a construção esconde as que caem num terreno
# Mundo por pedaços, parte 9 (2026-12-17): cada peça da vila olhava as 2.841 árvores do mapa inteiro (611 peças x 2.841
# = 1,7 milhão de contas, ~0,17 s no PC e ~0,9 s no Poco em toda entrada, e dobrando com o mapa 2x). Agora as árvores
# ficam numa grade de ARV_GRADE m e cada peça olha só as das casas em volta do pé (o) e do meio (c). A conta de cada
# árvore é a mesma de antes (mesmos < 0,2 e < 2,5): a mais de 2,5 m não conta, e 2,5 < ARV_GRADE, então toda árvore que
# conta está na casa do ponto ou numa vizinha. O resultado é o mesmo, peça por peça (ferramentas/testes/arvore_perto.gd).
const ARV_GRADE := 4.0
const _SEM_ARV: Array = []
static func grade_arvores(coletaveis: Array) -> Dictionary:
	var g := {}
	for a in coletaveis:
		if str(a.tipo) == "arvore":
			var p := Vector2(float(a.x), float(a.z))
			var k := Vector2i(floori(p.x / ARV_GRADE), floori(p.y / ARV_GRADE))
			if not g.has(k):
				g[k] = []
			g[k].append(p)
	return g

# a peça fica solta (fora dos blocos) por causa de uma árvore: o pé dela em cima de uma árvore (< 0,2 m) ou, fora a
# rasteira, o pé ou o meio a menos de 2,5 m de uma
static func arvore_perto(g: Dictionary, o: Vector2, c: Vector2, rasteira: bool) -> bool:
	for p: Vector2 in ([o] if rasteira else [o, c]):
		var k0 := Vector2i(floori(p.x / ARV_GRADE), floori(p.y / ARV_GRADE))
		for dz in range(-1, 2):
			for dx in range(-1, 2):
				for a: Vector2 in g.get(k0 + Vector2i(dx, dz), _SEM_ARV):
					if o.distance_to(a) < 0.2 or (not rasteira and (c.distance_to(a) < 2.5 or o.distance_to(a) < 2.5)):
						return true
	return false

const VILA_BLOCO := {45.0: 12.0, 70.0: 20.0, 100.0: 28.0} # distância de sumir -> lado do pedaço de chão (m)
func juntar_vila(vila: Node3D) -> void:
	# samambaias (400 e poucas, todas com o mesmo material): entram nos blocos. Saem do apagar da câmera e somem em
	# degradê já a 4 m dela, como as samambaias do cenario.gd (o bloco inteiro não pode ficar transparente)
	# (cada samambaia veio do glb com uma cópia do mesmo material: a textura diz quem é igual, e o bloco usa um só)
	var uso := {} # textura -> quantas
	var mat_unico := {} # textura -> material que o bloco usa
	for f in folhas:
		var m0 = (f[0] as MeshInstance3D).mesh.surface_get_material(0)
		if f.size() <= 3 and m0 is BaseMaterial3D and m0.albedo_texture != null:
			uso[m0.albedo_texture] = uso.get(m0.albedo_texture, 0) + 1
	var manter := {}
	var rasteira := {} # MeshInstance3D -> material do bloco
	for f in folhas:
		var mi: MeshInstance3D = f[0]
		var m0 = mi.mesh.surface_get_material(0)
		if f.size() <= 3 and m0 is BaseMaterial3D and uso.get(m0.albedo_texture, 0) >= 20 and mi.material_override == null \
				and mi.mesh.get_surface_count() == 1 and (mi.global_transform * mi.get_aabb()).size.y < 2.0:
			if not mat_unico.has(m0.albedo_texture):
				var mu: BaseMaterial3D = m0.duplicate()
				mu.distance_fade_min_distance = 2.2
				mu.distance_fade_max_distance = 4.2
				mat_unico[m0.albedo_texture] = mu
			rasteira[mi] = mat_unico[m0.albedo_texture]
		else:
			manter[mi] = true
	var arv := grade_arvores(mundo.get("coletaveis", []))
	var pedras: Array = []
	for r in terreno.solidos:
		if not r.get("casa", false):
			pedras.append(r)
	# 2026-11-13 (André: "ainda tem planta sobressaindo na terra arada"): as samambaias do vila.glb que caem nas Terras
	# (área com lotes) ficam fora dos blocos, soltas: a construção esconde as que ficam dentro de um terreno com obra ou
	# horta (construcao.gd _grama_sob_horta). Umas poucas dezenas, e só desenhadas perto.
	var areas_lotes: Array = []
	for ar in mundo.get("areas", []):
		if ar.get("lotes", false):
			areas_lotes.append(ar)
	var fetos_soltos: Array = []
	var base_inv: Transform3D = vila.global_transform.affine_inverse()
	var grupos := {} # [lado_x, lado_z, alcance, sombra] -> {material id -> [material, Malhas.Junta]}
	var feitos: Array = []
	for mi: MeshInstance3D in vila.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null or mi.skin != null or not mi.is_visible_in_tree() or manter.has(mi) or mi.get_child_count() > 0:
			continue
		var alc: float = mi.visibility_range_end
		if not VILA_BLOCO.has(alc):
			continue # grande, sempre desenhado
		var bb: AABB = mi.global_transform * mi.get_aabb()
		var c := Vector2(bb.get_center().x, bb.get_center().z)
		var o := Vector2(mi.global_position.x, mi.global_position.z)
		var solta := arvore_perto(arv, o, c, rasteira.has(mi))
		if not solta and not rasteira.has(mi):
			for r in pedras:
				if c.distance_to(Vector2(r.x, r.z)) < float(r.R) * 1.6 + 0.8:
					solta = true
					break
		if solta:
			continue
		if rasteira.has(mi):
			var nas_terras := false
			for ar in areas_lotes:
				var rx: float = float(ar.get("rx", ar.get("r", 0.0))) + 2.0
				var rz: float = float(ar.get("rz", ar.get("r", 0.0))) + 2.0
				if pow((c.x - float(ar.x)) / rx, 2.0) + pow((c.y - float(ar.z)) / rz, 2.0) < 1.0:
					nas_terras = true
					break
			if nas_terras:
				fetos_soltos.append(mi)
				feitos.append(mi)
				continue
		var tem_shader := false
		for i in mi.mesh.get_surface_count():
			var mt = mi.get_active_material(i)
			if mt != null and not (mt is BaseMaterial3D):
				tem_shader = true
			elif mt is BaseMaterial3D and mt.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED and not rasteira.has(mi):
				tem_shader = true
			if mi.mesh is ArrayMesh and (mi.mesh as ArrayMesh).surface_get_primitive_type(i) != Mesh.PRIMITIVE_TRIANGLES:
				tem_shader = true
		if tem_shader:
			continue
		var lado: float = VILA_BLOCO[alc]
		var k := [floori(c.x / lado), floori(c.y / lado), alc, int(mi.cast_shadow)]
		if not grupos.has(k):
			grupos[k] = {}
		var t: Transform3D = base_inv * mi.global_transform
		for i in mi.mesh.get_surface_count():
			var mat: Material = rasteira.get(mi, mi.get_active_material(i))
			var chave := mat.get_instance_id() if mat else 0
			if not grupos[k].has(chave):
				grupos[k][chave] = [mat, Malhas.Junta.new()] # sem ler da placa (malhas.gd)
			grupos[k][chave][1].append_from(mi.mesh, i, t)
		feitos.append(mi)
	var n := 0
	for k in grupos:
		var am := ArrayMesh.new()
		for chave in grupos[k]:
			var g: Array = grupos[k][chave]
			var n0 := am.get_surface_count()
			g[1].commit(am)
			for si in range(n0, am.get_surface_count()):
				am.surface_set_material(si, g[0])
		if am.get_surface_count() == 0:
			continue
		var bloco := MeshInstance3D.new()
		bloco.name = "bloco_%d" % n
		bloco.mesh = am
		bloco.cast_shadow = k[3]
		bloco.visibility_range_end = k[2]
		bloco.visibility_range_end_margin = 8.0
		bloco.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
		vila.add_child(bloco)
		n += 1
	# as samambaias das Terras: um MultiMesh por malha (uma chamada de desenho cada); a construção encolhe para zero a
	# que cai num terreno
	var por_malha := {}
	for mi: MeshInstance3D in fetos_soltos:
		var k2 := [mi.mesh, rasteira[mi], mi.visibility_range_end]
		if not por_malha.has(k2):
			por_malha[k2] = []
		por_malha[k2].append(mi)
	for k2 in por_malha:
		var lista: Array = por_malha[k2]
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = k2[0]
		mm.instance_count = lista.size()
		for i in lista.size():
			var mi: MeshInstance3D = lista[i]
			var t: Transform3D = base_inv * mi.global_transform
			mm.set_instance_transform(i, t)
			var fb: AABB = mi.global_transform * mi.get_aabb()
			fetos_terras.append({"mm": mm, "i": i, "t": t, "r": Rect2(fb.position.x, fb.position.z, fb.size.x, fb.size.z)})
		var mmi := MultiMeshInstance3D.new()
		mmi.name = "samambaias_terras"
		mmi.multimesh = mm
		mmi.material_override = k2[1]
		mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mmi.visibility_range_end = k2[2]
		vila.add_child(mmi)
	for i in range(folhas.size() - 1, -1, -1):
		if rasteira.has(folhas[i][0]) and feitos.has(folhas[i][0]):
			folhas.remove_at(i)
	for mi: MeshInstance3D in feitos:
		mi.get_parent().remove_child(mi)
		mi.free()
	print("vila em blocos: ", feitos.size(), " peças -> ", n, " blocos; samambaias soltas nas Terras: ", fetos_terras.size())

# Árvores da mata (mundo.mata, as mesmas do servidor): o vila.glb traz um modelo de cada (mata_tronco_v e mata_copa_v,
# na origem) e aqui elas viram MultiMesh por pedaços de 32 m, desenhados até 80 m (a neblina esconde o resto).
# Direção de arte (nada de pomar): cada árvore gira, inclina até 5°, fica um pouco mais alta ou mais larga e a copa
# varia de tom (±8% de valor). O sorteio sai da posição, então é sempre o mesmo. Colisão: andar.gd (perto_na_mata).
const MATA_PEDACO := 32.0
const MATA_FADE := 0.15 # s para a árvore inteira sumir (ou voltar) quando tapa a câmera
var arvores_mata := {} # posição -> {t: Transform3D, tronco: [MultiMesh, i], copa: [MultiMesh, i, cor], s}
var _sumindo := {} # posição -> {no: Node3D (cópia com alfa), k: 0..1 (1 = some), quer: 0 ou 1, mats: []}
var _malhas_mata := {} # "tronco_v" / "copa_v" -> Mesh
const MataPerto = preload("res://mata_perto.gd")
var mata_perto # mata_perto.gd: o nó de cada pedaço só perto da câmera
func montar_mata(vila: Node3D) -> void:
	var modelos := {}
	for mi in vila.find_children("mata_*", "MeshInstance3D", true, false):
		var nome := str(mi.name)
		modelos[nome] = mi.mesh
		for i in range(folhas.size() - 1, -1, -1): # o modelo na origem não entra na conta das copas que tapam o herói
			if folhas[i][0] == mi:
				folhas.remove_at(i)
		mi.queue_free()
	var pedacos := {}
	for a in mundo.get("mata", []):
		var k := Vector3i(floori(float(a.x) / MATA_PEDACO), floori(float(a.z) / MATA_PEDACO), int(a.v))
		if not pedacos.has(k):
			pedacos[k] = []
		pedacos[k].append(a)
	var mats := {}
	var rng := RandomNumberGenerator.new()
	# Mundo por pedaços, parte 7 (2026-12-15): o nó de cada pedaço nasce só perto da câmera (mata_perto.gd); o
	# MultiMesh (as árvores) é feito aqui como antes
	mata_perto = MataPerto.new()
	add_child(mata_perto)
	for k in pedacos:
		var lista: Array = pedacos[k]
		var mms := {}
		var partes: Array = [] # [MultiMesh, material_override ou null], na ordem em que os nós entravam
		for parte in ["tronco", "copa"]:
			var mesh: Mesh = modelos.get("mata_%s_%d" % [parte, k.z])
			if mesh == null:
				continue
			_malhas_mata["%s_%d" % [parte, k.z]] = mesh
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.use_colors = parte == "copa"
			mm.mesh = mesh
			mm.instance_count = lista.size()
			mms[parte] = mm
			var sobre = null
			var base = mesh.surface_get_material(0)
			if base is BaseMaterial3D and parte == "copa": # o verde de cada árvore multiplica a cor da folha
				if not mats.has(base):
					var mt: BaseMaterial3D = base.duplicate()
					mt.vertex_color_use_as_albedo = true
					mt.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_DISABLED # sem pontilhado: quem some é a árvore inteira
					mats[base] = mt
				sobre = mats[base]
			partes.append([mm, sobre]) # o nó (alcance 80 m, margem 6, some sozinho) nasce em mata_perto._ligar
		for i in lista.size():
			var a: Dictionary = lista[i]
			var pos := Vector2(float(a.x), float(a.z))
			rng.seed = hash(pos)
			var sc := float(a.s)
			var eixo := Vector3(rng.randf_range(-1, 1), 0, rng.randf_range(-1, 1)).normalized()
			var b := Basis(eixo, deg_to_rad(rng.randf_range(-5.0, 5.0))) * Basis(Vector3.UP, float(a.ry))
			b = b.scaled(Vector3(sc * rng.randf_range(0.9, 1.1), sc * rng.randf_range(0.88, 1.15), sc * rng.randf_range(0.9, 1.1)))
			var t := Transform3D(b, Vector3(pos.x, float(a.get("y", 0.0)), pos.y))
			var info := {"t": t, "s": sc, "v": int(a.v)}
			if mms.has("tronco"):
				mms.tronco.set_instance_transform(i, t)
				info.tronco = [mms.tronco, i]
			if mms.has("copa"):
				var j := i + int(a.x * 7.0)
				var cor := hsl(0.22 + (j % 5) * 0.012, 0.35, 0.62 + (j % 3) * 0.06)
				cor = Color.from_hsv(cor.h, cor.s, clamp(cor.v * rng.randf_range(0.92, 1.08), 0.0, 1.0))
				mms.copa.set_instance_transform(i, t)
				mms.copa.set_instance_color(i, cor)
				info.copa = [mms.copa, i, cor]
			arvores_mata[pos] = info
		if not partes.is_empty():
			mata_perto.registrar(Vector2i(k.x, k.y), partes)
	# Árvores de enfeite fixas (André 2026-12-23/24, mundo.enfeite: [x, z, escala, giro, modelo, y] x n): ninguém corta e o
	# servidor não sabe delas. Nada longe do herói é montado no celular (André 2026-12-22): aqui só a lista de cada pedaço
	# de 32 m; o MultiMesh nasce quando o pedaço chega perto (mata_perto._ligar chama _pedaco_enfeite) e fica guardado
	_modelos_mata = modelos
	_mats_copa = mats
	var E: Array = mundo.get("enfeite", [])
	var ped_e := {}
	for j in range(0, E.size() - 5, 6):
		var k := Vector3i(floori(float(E[j]) / MATA_PEDACO), floori(float(E[j + 1]) / MATA_PEDACO), int(E[j + 4]))
		if not ped_e.has(k):
			ped_e[k] = PackedInt32Array()
		ped_e[k].append(j)
	for k in ped_e:
		if modelos.has("mata_tronco_%d" % k.z) or modelos.has("mata_copa_%d" % k.z):
			mata_perto.registrar(Vector2i(k.x, k.y), _pedaco_enfeite.bind(ped_e[k], k.z))
	n_enfeite = E.size() / 6

var _modelos_mata := {}
var _mats_copa := {}
var n_enfeite := 0
# cidade de clã, ou a estradinha dela, em cima de árvore de enfeite (o servidor não sabe delas): a árvore some e o herói
# não bate mais nela. A cidade mudou ou acabou: a árvore volta (André 2026-12-24: "a não ser que elas voltem").
# base_cla.do_servidor chama a cada lista de bases; os pedaços montados depois já saem certos (_pedaco_enfeite)
var _enfeite_fora := {} # casa de 6 m -> [batidas (mov.mata) guardadas das árvores escondidas]
var _enfeite_pedacos := {} # pedaço de 32 m -> true: onde pode ter árvore escondida
func _na_cidade(x: float, z: float) -> bool:
	return base_cla != null and (not base_cla.cidade_em(x, z, 2.0).is_empty() or base_cla.na_estradinha(x, z))
# as casas de "tam" m que as cidades e as estradinhas tocam
func _casas_das_cidades(tam: float) -> Dictionary:
	var d: Dictionary = base_cla.pedacos_estradinha(tam)
	for B in base_cla.bases:
		var ci = B.get("cid")
		var r := float(ci.raio) + 2.0 if ci is Dictionary and ci.has("raio") else float(base_cla.D_base().pegada) + 2.0
		for i in range(floori((float(B.x) - r) / tam), floori((float(B.x) + r) / tam) + 1):
			for j in range(floori((float(B.z) - r) / tam), floori((float(B.z) + r) / tam) + 1):
				d[Vector2i(i, j)] = true
	return d
# FPS (André 2026-12-25, as travadas do Poco: cada aviso das cidades custava ~100 ms só aqui, b:arvores, também quando
# a mudança era só um móvel ou um prédio dentro da cidade): o que esta conta esconde depende só do lugar e do raio de cada
# cidade e da estradinha (_na_cidade, _casas_das_cidades). Com os dois iguais ao da última vez, o resultado sai igual:
# as batidas guardadas voltariam e sairiam as mesmas, e cada árvore montada já está com o "caida" certo (o pedaço que
# monta depois, _pedaco_enfeite, já confere _na_cidade na hora). Então não refaz
var _enfeite_cidades_antes = null # [lugar e raio das cidades, a estradinha] da última conta
func tirar_enfeite_das_cidades() -> void:
	if n_enfeite == 0 or base_cla == null:
		return
	var onde := PackedFloat64Array()
	for B in base_cla.bases:
		var ci = B.get("cid")
		onde.append(float(B.x))
		onde.append(float(B.z))
		onde.append(float(ci.raio) if ci is Dictionary and ci.has("raio") else -1.0)
	var agora_cid := [onde, base_cla._estradinha, mov != null]
	if _enfeite_cidades_antes != null and _enfeite_cidades_antes == agora_cid:
		return
	_enfeite_cidades_antes = [onde, base_cla._estradinha.duplicate(true), mov != null]
	if mov != null:
		for k in _enfeite_fora: # devolve todas e tira de novo só as de agora
			if not mov.mata.has(k):
				mov.mata[k] = []
			mov.mata[k].append_array(_enfeite_fora[k])
		_enfeite_fora.clear()
		for k in _casas_das_cidades(6.0):
			var l = mov.mata.get(k)
			if l == null:
				continue
			var some: Array = l.filter(func(o): return o.get("e", false) and _na_cidade(float(o.x), float(o.z)))
			if not some.is_empty():
				_enfeite_fora[k] = some
				mov.mata[k] = l.filter(func(o): return not (o.get("e", false) and _na_cidade(float(o.x), float(o.z))))
	var agora := _casas_das_cidades(MATA_PEDACO)
	var ver := agora.duplicate()
	ver.merge(_enfeite_pedacos)
	_enfeite_pedacos = agora
	for k in ver:
		for pos in _enfeite_montadas.get(k, []):
			var c = arvores_mata.get(pos)
			if c == null:
				continue
			var some := _na_cidade(pos.x, pos.y)
			if some == bool(c.get("caida", false)):
				continue
			c.caida = some
			var t: Transform3D = Transform3D(Basis().scaled(Vector3.ZERO), c.t.origin) if some else c.t
			for parte in ["tronco", "copa"]:
				if c.has(parte):
					c[parte][0].set_instance_transform(c[parte][1], t)
var _enfeite_montadas := {} # Vector2i (pedaço de 32 m) -> [posições], das árvores de enfeite já montadas
# o MultiMesh de um pedaço de árvores de enfeite (do mesmo jeito que as da mata de cima: giro, inclinação e cor da copa)
func _pedaco_enfeite(idx: PackedInt32Array, v: int) -> Array:
	var E: Array = mundo.get("enfeite", [])
	var partes: Array = []
	var mms := {}
	for parte in ["tronco", "copa"]:
		var mesh: Mesh = _modelos_mata.get("mata_%s_%d" % [parte, v])
		if mesh == null:
			continue
		_malhas_mata["%s_%d" % [parte, v]] = mesh
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = parte == "copa"
		mm.mesh = mesh
		mm.instance_count = idx.size()
		mms[parte] = mm
		var sobre = null
		var base = mesh.surface_get_material(0)
		if base is BaseMaterial3D and parte == "copa":
			if not _mats_copa.has(base):
				var mt: BaseMaterial3D = base.duplicate()
				mt.vertex_color_use_as_albedo = true
				mt.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_DISABLED
				_mats_copa[base] = mt
			sobre = _mats_copa[base]
		partes.append([mm, sobre])
	var rng := RandomNumberGenerator.new()
	for i in idx.size():
		var j: int = idx[i]
		var pos := Vector2(float(E[j]), float(E[j + 1]))
		rng.seed = hash(pos)
		var sc := float(E[j + 2])
		var eixo := Vector3(rng.randf_range(-1, 1), 0, rng.randf_range(-1, 1)).normalized()
		var b := Basis(eixo, deg_to_rad(rng.randf_range(-5.0, 5.0))) * Basis(Vector3.UP, float(E[j + 3]))
		b = b.scaled(Vector3(sc * rng.randf_range(0.9, 1.1), sc * rng.randf_range(0.88, 1.15), sc * rng.randf_range(0.9, 1.1)))
		var t := Transform3D(b, Vector3(pos.x, float(E[j + 5]), pos.y))
		var info := {"t": t, "s": sc, "v": v, "enfeite": true}
		var kp := Vector2i(floori(pos.x / MATA_PEDACO), floori(pos.y / MATA_PEDACO))
		if not _enfeite_montadas.has(kp):
			_enfeite_montadas[kp] = []
		_enfeite_montadas[kp].append(pos)
		if _na_cidade(pos.x, pos.y): # dentro de cidade de clã ou na estradinha dela: não aparece
			info.caida = true
			t = Transform3D(Basis().scaled(Vector3.ZERO), t.origin)
		if mms.has("tronco"):
			mms.tronco.set_instance_transform(i, t)
			info.tronco = [mms.tronco, i]
		if mms.has("copa"):
			var q := i + int(pos.x * 7.0)
			var cor := hsl((0.24 if v == 2 else 0.22) + (q % 5) * 0.012, 0.35, 0.62 + (q % 3) * 0.06)
			cor = Color.from_hsv(cor.h, cor.s, clamp(cor.v * rng.randf_range(0.92, 1.08), 0.0, 1.0))
			mms.copa.set_instance_transform(i, t)
			mms.copa.set_instance_color(i, cor)
			info.copa = [mms.copa, i, cor]
		arvores_mata[pos] = info
	return partes

# ---------- personagens ----------
# FPS (2026-12-09, parte 24): o importador do glTF cria um BoneAttachment3D para cada nó solto preso num osso do corpo
# (as pontas "_end" das cadeias, os "Node", "Node2"... dos braços e do peito, pontas do cabelo e da saia): uns 38 por
# corpo VRoid, cada um só com Node3D vazios embaixo. Todo quadro cada um seguia o osso (sinal skeleton_updated do
# esqueleto) sem nada para mostrar: na vila de início, 531 deles custavam ~0,19 ms por quadro no PC (a fila do fim do
# quadro). Saem antes de o corpo entrar na cena; o gancho que tem qualquer outra coisa embaixo (malha, luz, script)
# fica como era. Nenhum código procura esses nós (as armas, capas e peças usam ganchos próprios).
static func sem_ganchos_vazios(no: Node) -> void:
	for ba in no.find_children("*", "BoneAttachment3D", true, false):
		if ba.get_script() == null and _so_nos_vazios(ba):
			ba.get_parent().remove_child(ba)
			ba.free()

static func _so_nos_vazios(n: Node) -> bool:
	for c in n.get_children():
		if c.get_class() != "Node3D" or c.get_script() != null or not _so_nos_vazios(c):
			return false
	return true

func modelo(id: String) -> Node3D:
	if not cache.has(id):
		var t0 := Time.get_ticks_usec()
		cache[id] = load("res://modelos/%s.glb" % id)
		if lentidao:
			lentidao.ev("glb:" + id, t0) # a primeira vez que o modelo sai do disco
	var t := Time.get_ticks_usec()
	var no: Node3D = cache[id].instantiate()
	sem_ganchos_vazios(no)
	t = _parte_modelo("md:instanciar", t)
	add_child(no)
	t = _parte_modelo("md:arvore", t)
	var anim: AnimationPlayer = no.find_child("AnimationPlayer", true, false)
	# FPS parte 31 (2026-12-14): as animações vêm do GLB e são as MESMAS em todos os corpos do mesmo modelo (um recurso
	# só). Mexer no loop_mode avisa "changed" mesmo com o mesmo valor, e o AnimationPlayer de TODOS os corpos daquele
	# modelo joga o cache fora e monta de novo no quadro seguinte. Era a cada corpo novo (outro jogador, bot, NPC,
	# monstro que nasce); no PC, com 25 corpos iguais na cena: humanos 0,2 -> 6 a 10 ms, monstros 0,05 -> 0,4 a 1,3 ms.
	# Agora só muda quando o valor é outro (o primeiro corpo de cada modelo); o resultado é o mesmo.
	for nome in anim.get_animation_list():
		var modo := Animation.LOOP_LINEAR if nome in LACOS else Animation.LOOP_NONE
		var a := anim.get_animation(nome)
		if a.loop_mode != modo:
			a.loop_mode = modo
	anim.play("parada")
	t = _parte_modelo("md:anim", t)
	pintar(no, true, id == "ruiva")
	sem_sombra_no_rosto(no)
	t = _parte_modelo("md:pintar", t)
	if id in SEM_CASACO:
		VisualNpc.tirar_casaco(no)
	t = _parte_modelo("md:casaco", t)
	molas(no)
	_parte_modelo("md:molas", t)
	return no

# FPS parte 30: montar o corpo de quem chega perto (online.gd o:corpo) leva 100 a 170 ms num quadro no Poco e ~6 ms
# no PC. Cada parte de 1 ms ou mais vai para o registro das travadas (lentidao.gd ev, "md:..."), para a ronda ver onde
func _parte_modelo(nome: String, t0: int) -> int:
	var agora := Time.get_ticks_usec()
	if agora - t0 >= 1000 and lentidao:
		lentidao.ev(nome, t0)
	return agora

# NPC de longe (André 2026-11-07, FPS na vila, escolheu sombra e contorno só de perto): a mais de 15 m o NPC não
# desenha sombra e o contorno de desenho (a casca escura um pouco maior que o corpo) troca por um material que não
# desenha nada; de perto volta tudo igual (a sombra que cada pedaço tinha e o contorno de antes).
const NPC_LONGE := 45.0 # m: NPC da vila mais longe que isso some (era 70, o mesmo dos monstros)
const NPC_DETALHE := 10.0 # André 2026-11-11: era 15 (NPCs mais leves, celular mediano)
const NPC_DETALHE_SAI := 12.0 # volta a ter detalhe só abaixo de 10 m, sai acima de 12 m (não pisca no limite)
const NPC_ANIM_LONGE := 25.0 # m: NPC da vila mais longe que isso anima a cada 3 quadros (perto disso, a cada 2)
static var _mat_nada: ShaderMaterial
# FPS (auditoria 2026-11-11, Teste no celular): cada corpo humano custava quase 1 ms do processador por quadro, mesmo
# longe. Longe do herói, a animação E os ajustes de osso (molas do cabelo e da saia, mão fechada, ombro do ferreiro,
# capa) passam a andar só quando o jogo manda (advance), a cada 2 ou 3 quadros. Antes o esqueleto refazia todos os
# ossos todo quadro só porque tinha um modificador, mesmo com a animação espaçada. Perto (e o herói) fica igual.
static func anim_espacada(anim: AnimationPlayer, esq: Skeleton3D, espacar: bool) -> void:
	if anim:
		anim.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL if espacar else AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_IDLE
	if esq:
		esq.modifier_callback_mode_process = Skeleton3D.MODIFIER_CALLBACK_MODE_PROCESS_MANUAL if espacar else Skeleton3D.MODIFIER_CALLBACK_MODE_PROCESS_IDLE

# Fora da tela (André 2026-11-12, aprovou a "versão pequena" do item 4 do prompt de performance): quem já está sem
# sombra (NPC a mais de 10 m, jogador fora dos mais perto) e não aparece na câmera não precisa animar. A conta do tempo
# continua e a animação anda tudo de uma vez quando ele volta para a tela, então ninguém vê a pausa. Perto (com
# sombra) fica igual: a sombra de quem está atrás da câmera ainda aparece no chão.
const FORA_RAIO := 2.0 # m: folga em volta do corpo (braço, arma, capa na beira da tela continuam animando)
const FORA_ACC_MAX := 0.25 # s: ao voltar para a tela, as molas (cabelo, saia) não recebem um passo grande demais
var _planos: Array[Plane] = []
var _planos_q := -1

# onde o jogo "olha" para decidir o que anima, aparece e faz sombra: o herói, ou o recruta que o painel do clã mandou
# "Ver" (espiar.gd). André 2026-11-23: vendo o recruta, ele sumia e os monstros em volta ficavam sem animação, porque
# tudo isso media a distância até o herói, parado longe. Combate, alvo, lojas e conversa continuam pelo herói.
func centro_visao() -> Vector3:
	if espiar != null and espiar.ativo() and cam != null and cam.espiar is Node3D and is_instance_valid(cam.espiar):
		return cam.espiar.position
	return heroi.position

func fora_da_tela(p: Vector3) -> bool:
	if camera == null:
		return false
	var q := Engine.get_process_frames()
	if q != _planos_q:
		_planos_q = q
		_planos = camera.get_frustum()
	for pl in _planos:
		if pl.distance_to(p) > FORA_RAIO:
			return true
	return false

# Sombra de mancha (conselho de auditoria 2026-11-13, pacote 3; André "Seguir" no NPC leve): o NPC longe já não faz
# sombra de verdade (custava desenhar o corpo todo de novo) e parecia flutuar. Agora ganha uma mancha escura no chão,
# debaixo dos pés: um quadrado só, sem luz, que não entra na sombra nem escreve profundidade. Perto volta a sombra real.
const MANCHA_LADO := 0.95 # m
static var _mancha_malha: QuadMesh
static var _mancha_mat: ShaderMaterial
static func _mancha(no: Node, ligar: bool) -> void:
	var mi: MeshInstance3D = no.get_node_or_null("SombraMancha")
	if not ligar:
		if mi:
			mi.visible = false
		return
	if mi == null:
		if _mancha_malha == null:
			var sh := Shader.new()
			sh.code = "shader_type spatial;\nrender_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;\nvoid fragment() { float d = length(UV - vec2(0.5)) * 2.0; ALBEDO = vec3(0.0); ALPHA = 0.42 * (1.0 - smoothstep(0.35, 1.0, d)); }\n"
			_mancha_mat = ShaderMaterial.new()
			_mancha_mat.shader = sh
			_mancha_mat.render_priority = -1
			# QuadMesh e material_override: quem percorre as malhas do corpo pula como pula a barra de vida (flash do
			# golpe, gelo, pele, tinta), então a mancha nunca pisca nem muda de cor
			_mancha_malha = QuadMesh.new()
			_mancha_malha.orientation = PlaneMesh.FACE_Y
			_mancha_malha.size = Vector2(MANCHA_LADO, MANCHA_LADO)
		mi = MeshInstance3D.new()
		mi.name = "SombraMancha"
		mi.mesh = _mancha_malha
		mi.material_override = _mancha_mat
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.position = Vector3(0, 0.04, 0)
		no.add_child(mi)
	mi.visible = true

# FPS parte 42 (14/12, PC com 8 bots andando perto do herói: a sombra e o contorno de algum corpo trocavam ~4 vezes por
# segundo e cada troca custava ~0,5 ms): cada lod_bias, cast_shadow e material trocado é um recado ao desenho (o Godot
# manda na hora para a linha do desenho e acorda ela). Espalhados no meio das contas, cada um custava 3 a 5 µs; um atrás
# do outro, ~0,8 µs. Agora primeiro as contas e as metas (nada vai para o desenho), depois os recados todos juntos, um
# tipo de cada vez, e só os que mudam alguma coisa (a sombra que já está desligada não é desligada de novo). Os valores
# finais (nó, desenho e metas) são os mesmos de antes. malhas: a lista do find_children de quem chama (a mesma que ele
# faria aqui, depois da _mancha); bias falso: quem chama põe o lod_bias logo depois em todas elas (online.gd
# _aplicar_detalhe), então aqui ele não vai (seria trocado no mesmo quadro, antes do desenho)
static func npc_simples(no: Node, simples: bool, malhas: Array = [], bias := true) -> void:
	_mancha(no, simples)
	if _mat_nada == null:
		var sh := Shader.new()
		sh.code = "shader_type spatial;\nrender_mode unshaded, cull_disabled, shadows_disabled;\nvoid vertex() { POSITION = vec4(2.0, 2.0, 2.0, 1.0); }\nvoid fragment() { ALBEDO = vec3(0.0); }\n"
		_mat_nada = ShaderMaterial.new()
		_mat_nada.shader = sh
	var lista: Array = malhas if not malhas.is_empty() else no.find_children("*", "MeshInstance3D", true, false)
	var com_malha: Array[MeshInstance3D] = []
	var sombra: Array = [] # [malha, sombra nova] (só as que mudam)
	var sup: Array = [] # [malha, superfície, material]
	for mi: MeshInstance3D in lista:
		if mi.mesh == null:
			continue
		com_malha.append(mi)
		if simples:
			if not mi.has_meta(&"sombra_perto"):
				mi.set_meta(&"sombra_perto", mi.cast_shadow)
			if mi.cast_shadow != GeometryInstance3D.SHADOW_CASTING_SETTING_OFF:
				sombra.append([mi, GeometryInstance3D.SHADOW_CASTING_SETTING_OFF])
			if mi.material_override != null:
				continue
			for i in mi.mesh.get_surface_count():
				var mt := mi.get_active_material(i)
				if mt is BaseMaterial3D and (mt as BaseMaterial3D).grow and (mt as BaseMaterial3D).cull_mode == BaseMaterial3D.CULL_FRONT:
					mi.set_meta(_k_sup(_k_contorno, "contorno_", i), [mi.get_surface_override_material(i)]) # [null] = o da malha
					sup.append([mi, i, _mat_nada])
		else:
			if mi.has_meta(&"sombra_perto"):
				var s = mi.get_meta(&"sombra_perto")
				mi.remove_meta(&"sombra_perto")
				if mi.cast_shadow != s:
					sombra.append([mi, s])
			for i in mi.mesh.get_surface_count():
				var k := _k_sup(_k_contorno, "contorno_", i)
				if mi.has_meta(k):
					sup.append([mi, i, mi.get_meta(k)[0]])
					mi.remove_meta(k)
	if bias:
		var b := 0.35 if simples else 0.8 # LOD mais forte nos NPCs (o herói não passa por aqui)
		for mi in com_malha:
			mi.lod_bias = b
	for par in sombra:
		par[0].cast_shadow = par[1]
	for s in sup:
		s[0].set_surface_override_material(s[1], s[2])

# os nomes das metas de cada superfície ("contorno_3", "sem_passe_0"...), montados uma vez só (FPS parte 42: antes o
# texto era montado e procurado na lista de nomes do Godot a cada superfície de cada malha, em cada troca)
static var _k_contorno: Array[StringName] = []
static var _k_sem_passe: Array[StringName] = []
static func _k_sup(l: Array[StringName], pre: String, i: int) -> StringName:
	while l.size() <= i:
		l.append(StringName(pre + str(l.size())))
	return l[i]

# Contorno da roupa, da arma e do cabelo (Luísa, Note 10 Lite, 2026-11-27: 14 a 16 FPS no último degrau do Auto, ~825
# chamadas de desenho por quadro na Clareira). O "sem contorno" do personagem simples (npc_simples) só trocava o contorno
# do corpo; a roupa vestida, a arma e algumas peças desenham o contorno como segundo passe do material (next_pass): cada
# um é mais uma chamada de desenho, ~10 a 14 por personagem. Nos degraus mínimos da Baixa (grafico.gd corpos >= 1) o
# personagem simples usa uma cópia do material sem esse passe; de perto, ou saindo dos degraus mínimos, volta o de antes.
# A cópia divide shader e texturas com o original (nenhum shader novo para montar). Herói nunca passa por aqui.
static var _sem_passe := {} # material com contorno -> cópia sem o passe
static func _copia_sem_passe(mt: Material) -> Material:
	var c: Material = _sem_passe.get(mt)
	if c == null:
		if _sem_passe.size() > 600: # roupas trocadas deixam cópias velhas: começa de novo
			_sem_passe.clear()
		c = mt.duplicate()
		c.next_pass = null
		_sem_passe[mt] = c
	return c

# malhas: a lista do find_children de quem chama (FPS parte 42: a mesma que ele faria aqui)
static func sem_contornos(no: Node, tirar: bool, malhas: Array = []) -> void:
	if no == null or not is_instance_valid(no):
		return
	for mi: MeshInstance3D in (malhas if not malhas.is_empty() else no.find_children("*", "MeshInstance3D", true, false)):
		if mi.mesh == null:
			continue
		if tirar:
			var ov := mi.material_override
			if ov != null:
				if ov.next_pass != null and ov != _mat_nada:
					var c := _copia_sem_passe(ov)
					mi.set_meta(&"sem_passe_ov", [ov, c])
					mi.material_override = c
				continue
			for i in mi.mesh.get_surface_count():
				var mt := mi.get_active_material(i)
				if mt != null and mt.next_pass != null and mt != _mat_nada:
					var c := _copia_sem_passe(mt)
					mi.set_meta(_k_sup(_k_sem_passe, "sem_passe_", i), [mi.get_surface_override_material(i), c]) # [null] = o da malha
					mi.set_surface_override_material(i, c)
		else:
			if mi.has_meta(&"sem_passe_ov"):
				var par: Array = mi.get_meta(&"sem_passe_ov")
				if mi.material_override == par[1]: # a roupa não foi trocada enquanto estava sem contorno
					mi.material_override = par[0]
				mi.remove_meta(&"sem_passe_ov")
			for i in mi.mesh.get_surface_count():
				var k := _k_sup(_k_sem_passe, "sem_passe_", i)
				if mi.has_meta(k):
					var par: Array = mi.get_meta(k)
					if mi.get_surface_override_material(i) == par[1]:
						mi.set_surface_override_material(i, par[0])
					mi.remove_meta(k)

# Pecinhas do corpo (olho, cílio, brilho, fivela, rebite: menos de PECINHA_TRIS triângulos) só são desenhadas até
# PECINHA_LONGE m da câmera (alcance de visão do Godot). De longe elas viram 1 ou 2 pontos na tela, mas cada uma é uma
# chamada de desenho a mais: ~40 por NPC (André 2026-11-11: liso em celular mediano). O herói não passa por aqui.
const PECINHA_TRIS := 400
const PECINHA_LONGE := 14.0
# malhas: a lista do find_children de quem chama (FPS parte 42: a mesma que ele faria aqui); os recados ao desenho (cada
# alcance é um) saem juntos no fim, como na npc_simples
static func pecinhas_de_perto(no: Node, malhas: Array = []) -> void:
	var pecinhas: Array[MeshInstance3D] = []
	for mi: MeshInstance3D in (malhas if not malhas.is_empty() else no.find_children("*", "MeshInstance3D", true, false)):
		if not (mi.mesh is ArrayMesh) or mi.visibility_range_end > 0.0:
			continue
		var am: ArrayMesh = mi.mesh
		var tris := 0
		for i in am.get_surface_count():
			var n := am.surface_get_array_index_len(i)
			tris += (n if n > 0 else am.surface_get_array_len(i)) / 3
		if tris < PECINHA_TRIS:
			pecinhas.append(mi)
	for mi in pecinhas:
		mi.visibility_range_end = PECINHA_LONGE
		mi.visibility_range_end_margin = 1.0

# FPS (André 2026-11-07, vila): cada personagem (herói, NPC, outro jogador) tem 8 pecinhas do rosto (olhos, brilho do
# olho, boca, cílios, delineado, sobrancelha) e cada uma também era desenhada de novo na sombra. Elas ficam coladas no
# rosto, dentro da sombra da cabeça, então a sombra delas não aparece: só gastava 8 chamadas de desenho por personagem.
# A sombra da cabeça, do cabelo e do corpo continua igual.
const ROSTO_SEM_SOMBRA := ["FaceMouth", "EyeIris", "EyeHighlight", "EyeWhite", "EyeExtra", "FaceEyelash", "FaceEyeline", "FaceBrow"]
static func sem_sombra_no_rosto(no: Node) -> void:
	for mi: MeshInstance3D in no.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null or mi.mesh.get_surface_count() == 0:
			continue
		var so_rosto := true
		for i in mi.mesh.get_surface_count():
			var mt := mi.mesh.surface_get_material(i)
			var nome: String = mt.resource_name if mt else ""
			var achou := false
			for k in ROSTO_SEM_SOMBRA:
				if k in nome:
					achou = true
					break
			if not achou:
				so_rosto = false
				break
		if so_rosto:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

# aparência do herói (criador de personagem): pinta o herói e o boneco do menu e guarda no celular
func definir_aparencia(a, salvar := true) -> void:
	aparencia = Aparencia.valida(a, P.dados.criador)
	Aparencia.aplicar(heroi, aparencia)
	if menu and menu.boneco:
		Aparencia.aplicar(menu.boneco, aparencia)
	if salvar:
		var cfg := ConfigFile.new()
		cfg.set_value("heroi", "aparencia", JSON.stringify(aparencia))
		cfg.set_value("heroi", "visual", visual)
		cfg.save(ARQUIVO_APARENCIA)

# botão Aparência do menu do personagem: abre o criador sem o nome; online quem grava é o servidor ("mudarAparencia"
# e "mudarVisual" para o corpo)
func abrir_aparencia() -> void:
	criador.abrir_edicao(aparencia, func(a, corpo):
		# 21/12 (André: peça de Lore da moça recusada depois de trocar o sexo): o recado ao servidor sai ANTES de
		# refazer o corpo (se algo falhasse lá no meio, o servidor ficava com o corpo antigo) e o corpo vai sempre, não só
		# quando difere do daqui (o daqui pode já estar diferente do servidor); o servidor ignora o igual
		if on():
			rede("mudarAparencia", a)
			rede("mudarVisual", corpo)
		trocar_corpo(corpo, false)
		definir_aparencia(a)
		hud.aviso("Aparência salva"), visual)

# corpo que existe no jogo (lista do criador e modelo exportado); senão a Ruiva
# FPS (09/12, perfil do combate online: a conferência do arquivo custava ~20 µs no PC para cada outro jogador em cada
# foto, 20 por segundo): o modelo que existe fica anotado. Arquivo do jogo não some com o jogo aberto (um pacote novo só
# acrescenta ou troca arquivos), então "existe" continua valendo; o que não existe é conferido de novo, como antes
var _modelo_existe := {}
func corpo_valido(v) -> String:
	var l: Array = P.dados.criador.get("corpos", ["ruiva"])
	var s := str(v)
	if s in l and (_modelo_existe.has(s) or _modelo_existe_agora(s)):
		return s
	# corpo que saiu do criador (André 2026-11-07: só um homem e uma mulher): o do criador do mesmo sexo
	var antigo = P.dados.criador.get("corposAntigos", {}).get(s, "ruiva")
	return antigo if str(antigo) in l else "ruiva"

func _modelo_existe_agora(s: String) -> bool:
	if ResourceLoader.exists("res://modelos/%s.glb" % s):
		_modelo_existe[s] = true
		return true
	return false

# onde a espada e o cajado ficam presos no corpo do herói (cada corpo tem a mão num jeito)
func lugar_armas(id := "") -> Dictionary:
	var k := id if id != "" else visual
	return armas_lugar.get(k, armas_lugar.ruiva)

# troca o corpo do herói (criador de personagem) no mesmo lugar: refaz o modelo, as armas, a roupa e a pintura
func trocar_corpo(v, salvar := true) -> void:
	var novo := corpo_valido(v)
	if novo == visual and heroi != null:
		return
	montar_lobo(false, false) # o lobo segura o esqueleto do corpo antigo (o servidor acerta pela foto)
	visual = novo
	if heroi == null:
		return
	var pos: Vector3 = heroi.position
	var ry: float = heroi.rotation.y
	var modo: String = h.modo
	if pesca:
		pesca.recolher() # a vara sai das mãos antes de trocar o corpo
	if trabalho:
		trabalho.parar(true) # a picareta e o machado saem da mão antes (senão iam junto com o corpo velho)
		soltar_ferramenta_mao(false) # e a que ficou na mão depois de coletar ou pescar
		for k in trabalho.ferramentas:
			var f: Node3D = trabalho.ferramentas[k]
			if f.get_parent() != self:
				f.get_parent().remove_child(f)
				add_child(f)
			f.visible = false
	acao = {}
	heroi.queue_free()
	heroi = null
	criar_heroi(false)
	heroi.position = pos
	heroi.rotation.y = ry
	armar(modo)
	_roupa = "-"
	vestir_heroi()
	Aparencia.aplicar(heroi, aparencia)
	if sons:
		sons.ouvinte = heroi
	if menu:
		menu.trocar_boneco()
	if online and online.get("corpos") is Dictionary:
		online.corpos[online.meu_id] = heroi
	if salvar:
		definir_aparencia(aparencia)

func esqueleto(no: Node) -> Skeleton3D:
	var l := no.find_children("*", "Skeleton3D", true, false)
	return l[0] if l.size() > 0 else null

# arma presa num osso (BoneAttachment), na mesma posição do jogo HTML
func prender(esq: Skeleton3D, arma: Node3D, lugar: Dictionary) -> BoneAttachment3D:
	var ba := BoneAttachment3D.new()
	ba.bone_name = lugar.osso
	esq.add_child(ba)
	var q := Quaternion(lugar.quat[0], lugar.quat[1], lugar.quat[2], lugar.quat[3])
	ba.set_meta("de_prender", true)
	arma.transform = Transform3D(Basis(q).scaled(Vector3.ONE * lugar.escala), Vector3(lugar.pos[0], lugar.pos[1], lugar.pos[2]))
	soltar_arma(arma)
	ba.add_child(arma)
	if arma.has_meta("cajado"): # Cajado A: 15% menor (pedido do André) e, na mão, preso na palma em pé
		arma.scale *= Armas.ESCALA_CAJADO
		Armas.segurar(esq, arma)
	if lugar.osso == "J_Bip_C_UpperChest": # nas costas: com capa passa por fora do pano
		arma.set_meta("afastada", 0.0)
		Armadura.costas(esq, arma, esq.get_node_or_null("Armadura_capa") != null)
	return ba

# tira a arma de onde está. O osso preso que prender() criou e ficou vazio sai junto: antes ele ficava no esqueleto
# e cada troca de modo (coletar, montar, nadar, escalar, trocar de arma) deixava 2 nós vazios seguindo o osso em
# todo quadro (800 deles somavam ~0,5 ms por quadro no PC, ~1,5 ms no celular)
func soltar_arma(arma: Node3D) -> void:
	var pai := arma.get_parent()
	if pai == null:
		return
	pai.remove_child(arma)
	if pai is BoneAttachment3D and pai.has_meta("de_prender") and pai.get_child_count() == 0:
		if pai.get_parent():
			pai.get_parent().remove_child(pai)
		pai.queue_free()

# do_heroi: Espada A e Cajado A (armas3d/, armas.gd); os humanos inimigos seguem com a espada antiga
# FPS parte 32 (2026-12-14): a cena da arma ficava sem ninguém segurando depois do load() (o corpo usa a cópia da malha
# feita no Armas.preparar), então cada arma nova (todo corpo de outro jogador e bot, NPC, monstro de espada) lia o
# arquivo de novo e as malhas vinham com outro id: o cache do Armas.preparar nunca achava e copiava a malha de novo
# (Mesh.duplicate lê a malha da placa de vídeo: espera o desenho e para a placa), e guardava mais uma cópia a cada
# corpo. Com a linha do desenho ocupada (teste) as duas armas de um corpo levavam ~60 ms; no Poco é parte do o:corpo
# de 100 a 170 ms. Agora a cena de cada arma fica guardada: as mesmas malhas, o cache acha, nada é lido da placa e a
# arma na mão é a mesma.
var _cenas_armas := {} # caminho do arquivo -> PackedScene
func _cena_arma(caminho: String) -> PackedScene:
	var p = _cenas_armas.get(caminho)
	if p == null:
		p = load(caminho)
		_cenas_armas[caminho] = p
	return p

func nova_arma(nome: String, do_heroi := true) -> Node3D:
	var caminho := "res://armas3d/%s.glb" % nome
	if do_heroi and (_cenas_armas.has(caminho) or ResourceLoader.exists(caminho)):
		var n: Node3D = _cena_arma(caminho).instantiate()
		Armas.preparar(n)
		if nome == "cajado":
			n.set_meta("cajado", true) # na mão vai para a palma (Armas.segurar)
		return n
	var a: Node3D = _cena_arma("res://modelos/arma_%s.glb" % nome).instantiate()
	for mi in a.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	return a

func criar_heroi(nascer := true) -> void:
	heroi = modelo(visual)
	heroi.position = D.NASCIMENTO
	expressao = Expressao.new(heroi, visual)
	heroi_anim = AnimHeroi.new(heroi.find_child("AnimationPlayer", true, false))
	heroi_esq = esqueleto(heroi)
	mao_direita = heroi_esq.find_bone(lugar_armas().espadaMao.osso)
	mao_esquerda = heroi_esq.find_bone(String(lugar_armas().espadaMao.osso).replace("_R_", "_L_").replace("Right", "Left"))
	if nascer:
		mov.por_em(D.NASCIMENTO)
	espada = nova_arma("espada")
	cajado = nova_arma("cajado")
	armar("Espada")
	armas_guardadas = false # corpo novo começa com a espada na mão
	_parado_livre = 0.0
	braco = BracoEspada.new()
	heroi_esq.add_child(braco)
	heroi_esq.move_child(braco, 0) # antes das molas do cabelo e da saia
	var L: Dictionary = lugar_armas().espadaMao
	braco.preparar(heroi_esq, Basis(Quaternion(L.quat[0], L.quat[1], L.quat[2], L.quat[3])))
	mao_fechada = MaoFechada.new() # dedos em volta do cajado (pedido do André, 2026-11-03)
	heroi_esq.add_child(mao_fechada)
	mao_fechada.preparar(heroi_esq, mao_direita)
	inclinar = Inclinar.new()
	heroi_esq.add_child(inclinar)
	heroi_esq.move_child(inclinar, 0) # antes do braço da espada (que lê a pose do ombro)
	inclinar.preparar(heroi_esq)
	# corpo masculino (sem osso de busto): postura firme de guerreiro, peito erguido e ombros para trás (inclinar.porte)
	inclinar.porte = 0.0 if heroi_esq.find_bone("J_Sec_L_Bust1") >= 0 else 1.0
	heroi_anim.usar_solta(inclinar.porte > 0.0)
	encostar = Encostar.new()
	heroi_esq.add_child(encostar)
	heroi_esq.move_child(encostar, 1) # depois do inclinar, antes do braço da espada e das molas do cabelo
	encostar.preparar(heroi_esq)
	if vila_no != null:
		encostar.achar_rochas(vila_no, terreno.solidos)
	# altura do quadril do herói (m): a freada e a meia-volta andam pelo caminho do quadril da animação, medido nela
	var iq := heroi_esq.find_bone("J_Bip_C_Hips")
	if iq >= 0 and heroi_esq.is_inside_tree():
		var hq: float = (heroi.global_transform.affine_inverse() * (heroi_esq.global_transform * heroi_esq.get_bone_global_rest(iq).origin)).y
		if hq > 0.4 and hq < 1.6:
			mov.altura_quadril = hq
	print("altura do quadril: ", mov.altura_quadril)

# Escalando pedra (André 2026-11-07: "estou muito distante das pedras"): a conta da escalada (andar.gd, igual ao
# servidor) deixa o herói longe da pedra redonda; só o desenho chega para a frente até encostar (encostar.gd mede no
# modelo da pedra) e vira de frente para a face dela. Na escada e passando por cima da beirada fica como era.
const CLIPS_ENCOSTAR := ["parede_agarrado", "parede_beirada", "parede_balanca", "esc_subirParede", "esc_descerParede", "esc_esquerda", "esc_direita"]
func passo_encostar(dt: float) -> void:
	if encostar == null:
		return
	var quer: bool = mov.esc != null and mov.esc.get("escada") == null and mov.anim in CLIPS_ENCOSTAR and h.morto <= 0.0
	encostar.peso = move_toward(encostar.peso, 1.0 if quer else 0.0, dt * 5.0)
	if quer:
		encostar.escolher_perto(heroi.position)
		_encosta = clamp(_encosta + float(encostar.falta) * minf(1.0, dt * 10.0), -0.25, 1.3)
		var n: Vector3 = encostar.normal
		var giro := 0.0
		if n != Vector3.ZERO:
			giro = clamp(mov.ad(atan2(-n.x, -n.z), mov.ry), -0.5, 0.5)
		_encosta_giro = lerpf(_encosta_giro, giro, minf(1.0, dt * 6.0))
	else:
		_encosta = move_toward(_encosta, 0.0, dt * 1.6)
		_encosta_giro = move_toward(_encosta_giro, 0.0, dt * 2.0)
		if encostar.peso <= 0.0 and _encosta == 0.0:
			encostar.escolher_perto(Vector3(1e6, 0, 1e6)) # longe de tudo: não mede nada
	if _encosta != 0.0 or _encosta_giro != 0.0:
		heroi.position += Vector3(sin(mov.ry), 0.0, cos(mov.ry)) * _encosta
		heroi.rotation.y = mov.ry + _encosta_giro

# Mãos livres (André 2026-11-13: "se eu ficar parado, ela guardar e ficar com as duas armas nas costas"): fora de
# combate GUARDAR_DEPOIS s, as duas armas vão para as costas (cruzadas, como na coleta), parado, andando ou correndo, e
# parado o anim_heroi.gd toca as paradas de mãos vazias. Atacou ou entrou em combate: a arma volta para a mão. Montar,
# escalar, nadar, coletar e pescar arrumam as armas do jeito deles.
const GUARDAR_DEPOIS := 1.2 # André: "sem arma nas mãos" (guarda logo)
var armas_guardadas := false
var _parado_livre := 0.0
func passo_maos_livres(dt: float, _vel: float) -> void:
	# André 2026-11-13: andando e correndo fora de combate também vão nas costas ("só no combate ... fica com a arma na mão")
	passo_ferramenta_mao(dt)
	var pode: bool = heroi_anim.tem_vazia and not heroi_anim.em_guarda and acao.is_empty() and h.morto <= 0.0 \
		and (trabalho == null or trabalho.coletando == null) and mov.esc == null and montaria == null and not _nadando \
		and mov.veiculo.is_empty() and not (pesca != null and pesca.ativo()) and _ferr_mao.is_empty()
	_parado_livre = _parado_livre + dt if pode else 0.0
	if pode and not armas_guardadas and _parado_livre >= GUARDAR_DEPOIS:
		armas_guardadas = true
		armar("Coleta")
		sons.tocar("pano", -10.0)
	elif not pode and armas_guardadas:
		armas_guardadas = false
		# escalando, coletando ou pescando quem arruma as armas é quem começou (armar("Escalada") / armar("Coleta"))
		if mov.esc == null and (trabalho == null or trabalho.coletando == null) and not (pesca != null and pesca.ativo()) \
			and _ferr_mao.is_empty():
			armar(h.modo)
			sons.tocar("pano", -10.0)
	heroi_anim.maos_livres = armas_guardadas

# Ferramenta na mão depois do trabalho (André 2026-11-18: "entre uma mineração e outra aparece uma espada na mão"):
# parou de minerar, cortar lenha ou pescar, a picareta, o machado ou a vara fica na mão FERRAMENTA_DEPOIS s, com as
# armas nas costas. Entrou em combate (bateu, levou golpe, usou skill): a ferramenta some e a arma vem na hora.
# Passou o tempo sem combate: a ferramenta some e as mãos ficam vazias (as armas nas costas, como em AFK).
const FERRAMENTA_DEPOIS := 10.0
const FERRAMENTA_MAO := true # false volta para o jeito antigo (a arma volta para a mão quando para de coletar)
var _ferr_mao := {} # {no: Node3D, k: "min"/"len"/"vara", t: s que faltam}

# trabalho.gd e pesca.gd chamam ao parar. Devolve false quando não dá para segurar (aí quem chamou arma como antes).
func segurar_ferramenta_depois(no: Node3D, k: String) -> bool:
	soltar_ferramenta_mao(false)
	if not FERRAMENTA_MAO or no == null or heroi_esq == null or _sai_da_mao():
		return false
	armar("Coleta") # espada e cajado nas costas, cruzados
	var L: Dictionary = lugar_armas()
	prender(heroi_esq, no, L.espadaMao)
	if k == "vara": # a vara não cresce com a escala da espada; a mão fica no cabo de cortiça (0,2 m do pé)
		no.transform.basis = no.transform.basis.orthonormalized()
		no.position -= no.transform.basis.y * 0.2
	no.visible = true
	_ferr_mao = {"no": no, "k": k, "t": FERRAMENTA_DEPOIS, "esc": no.global_transform.basis.get_scale()}
	_pose_ferramenta_mao()
	armas_guardadas = false
	_parado_livre = 0.0
	return true

func ferramenta_na_mao(k := "") -> bool:
	return not _ferr_mao.is_empty() and (k == "" or _ferr_mao.k == k)

# pose B (André 2026-11-18, "b pras 2"): segura pelo cabo e a ferramenta fica caída ao lado da perna, de pé para
# baixo (o peso puxa), seja qual for a parada. Picareta com a ponta para a frente, machado com o fio para fora. A vara
# (1,7 m) não cabe de pé: vai baixa, apontada para a frente, com a ponta acima do chão.
func _pose_ferramenta_mao() -> void:
	var no: Node3D = _ferr_mao.no
	var pai := no.get_parent() as Node3D
	if pai == null:
		return
	# a mão de verdade é o BoneAttachment (já com o braco_espada e as outras correções); a ferramenta fica solta dele
	# (top_level) para o giro do pulso não balançar a ferramenta, só a posição da mão conta
	no.top_level = true
	var mao: Vector3 = pai.global_transform.origin
	var fr := Vector3(sin(heroi.rotation.y), 0, cos(heroi.rotation.y))
	var di := fr.cross(Vector3.UP) # direita do herói
	var y: Vector3
	var z: Vector3
	var pos: Vector3
	if _ferr_mao.k == "vara":
		y = (fr * 0.9 - Vector3.UP * 0.26 + di * 0.15).normalized()
		z = (Vector3.DOWN - y * y.dot(Vector3.DOWN)).normalized() # molinete para baixo
		pos = mao - y * 0.2 # a mão no cabo de cortiça
	else:
		y = Vector3.DOWN
		z = fr if _ferr_mao.k == "min" else di
		pos = mao + y * 0.08 # do pulso até o meio da palma
	var b := Basis(y.cross(z).normalized(), y, z).orthonormalized().scaled(_ferr_mao.esc)
	no.global_transform = Transform3D(b, pos)

# combate, golpe, morte ou o corpo indo para outro lugar (montar, nadar, escalar, dirigir): a ferramenta sai na hora
func _sai_da_mao() -> bool:
	return trabalho.em_combate() or not acao.is_empty() or h.morto > 0.0 or montaria != null \
		or _nadando or mov.esc != null or not mov.veiculo.is_empty()

# tira a ferramenta da mão e devolve para o main (escondida). armar_depois: arruma as armas para o modo atual.
func soltar_ferramenta_mao(armar_depois: bool) -> void:
	if _ferr_mao.is_empty():
		return
	var no: Node3D = _ferr_mao.no
	_ferr_mao = {}
	if is_instance_valid(no):
		no.visible = false
		no.top_level = false
		soltar_arma(no)
		add_child(no)
		if pesca != null and no == pesca.vara:
			pesca.vara_guardada()
	if armar_depois and mov.esc == null: # escalando quem arruma é a escalada
		armar(h.modo)

func passo_ferramenta_mao(dt: float) -> void:
	if _ferr_mao.is_empty():
		return
	if not is_instance_valid(_ferr_mao.no) or _sai_da_mao():
		soltar_ferramenta_mao(true) # combate: a arma vem para a mão na hora
		if is_instance_valid(espada):
			espada.visible = true
		if is_instance_valid(cajado):
			cajado.visible = true
		return
	_ferr_mao.t -= dt
	_pose_ferramenta_mao()
	if _ferr_mao.k == "vara" and pesca != null:
		pesca.vara_na_mao()
	if _ferr_mao.t > 0.0:
		return
	# acabou o tempo sem combate: mãos vazias, as armas ficam nas costas (como em AFK)
	soltar_ferramenta_mao(false)
	if heroi_anim.tem_vazia:
		armas_guardadas = true
		_parado_livre = GUARDAR_DEPOIS
		heroi_anim.maos_livres = true
	else:
		armar(h.modo)
	sons.tocar("pano", -10.0)

# roupas que aparecem no corpo (armadura.gd): refaz só quando o equipamento muda
var _roupa := "-"
func vestir_heroi() -> void:
	# "Mostrar Lore" (André 2026-12-16): desmarcado, a roupa de Lore some do herói e do boneco do menu (lore.gd)
	var sem_lore: bool = P.prog.get("semLore", false) == true
	# a roupa vem dos 4 lugares de Lore da tela de equipamento (prog.lore, André 2026-12-16: virou equipamento de drop)
	var combo = P.lore_combo(visual)
	if aparencia is Dictionary and aparencia.get("lore") != combo:
		aparencia.lore = combo
		heroi.set_meta("sem_lore", not sem_lore) # força o aplicar abaixo
	if sem_lore != heroi.get_meta("sem_lore", false):
		heroi.set_meta("sem_lore", sem_lore)
		Aparencia.aplicar(heroi, aparencia)
		if menu:
			menu.vestir_lore_boneco() # o boneco do menu segue a mesma caixinha (e a roupa nova)
	var eq: Dictionary = P.equip_visivel() # sem o capacete se o jogador escondeu (menu, tela de equipamento)
	var k := ""
	for l in Armadura.LUGARES:
		var it = eq.get(l)
		k += (str(it.k) + str(int(it.r)) if it is Dictionary else "") + ","
	# Patrulheiro 2 / Roupão 2 (equip2.gd): espada e cajado feitos à mão na raridade da arma equipada
	var traje := str(heroi.get_meta("traje", ""))
	var rv := int(heroi.get_meta("raridade_visual", -1)) # raridade do visual da Aparência (Armadura.visual)
	var r_arma := func(l: String) -> int:
		var it = eq.get(l)
		return (rv if rv >= 0 else int(it.get("r", 0))) if it is Dictionary else -1
	# brilho do reforço (armas.gd, André 2026-11-24): o +N da espada e do cajado equipados
	var e_arma := func(l: String) -> int:
		var it = eq.get(l)
		return int(it.get("e", 0)) if it is Dictionary else 0
	k += traje + str(r_arma.call("espada")) + str(r_arma.call("cajado")) + "v" + str(rv)
	k += "e" + str(e_arma.call("espada")) + "," + str(e_arma.call("cajado"))
	if k == _roupa:
		return
	_roupa = k
	Armadura.vestir(heroi, eq)
	Progresso.heroi_tiara = Armadura.usa_tiara(heroi)
	Armadura.Equip2.armas(espada, cajado, traje, r_arma.call("espada"), r_arma.call("cajado"))
	Armas.brilho_reforco(espada, e_arma.call("espada"), "espada")
	Armas.brilho_reforco(cajado, e_arma.call("cajado"), "cajado")

# sentado no carrinho ou no barquinho (transporte.gd + sentar.gd): as mãos vão no volante ou no remo
func sentado_veiculo() -> bool:
	return mov != null and mov.veiculo.get("k", "") in ["carrinho", "barquinho"]

# a arma veio para a mão: deixa de contar como guardada (passo_maos_livres guarda de novo depois de GUARDAR_DEPOIS s).
# Sem isso, trocar de arma fora de combate deixava o cajado solto no pé do herói (André 2026-12-26): cajado_na_mao()
# dizia não e ninguém o levava para a mão.
func _arma_na_mao() -> void:
	armas_guardadas = false
	_parado_livre = 0.0

func armar(modo: String) -> void:
	# modo espada: espada na mão e cajado nas costas; modo magia: o contrário
	# "Coleta" (minerando ou cortando lenha): as duas nas costas, cruzadas em X (pedido do André, 2026-11-06)
	if modo != "Escalada" and modo != "Coleta":
		h.modo = modo
	var L: Dictionary = lugar_armas()
	if modo == "Escalada" or modo == "Coleta" or montaria != null or _nadando or sentado_veiculo(): # escalando, coletando, montado, nadando ou sentado no carrinho/barco: as duas nas costas, mãos livres
		prender(heroi_esq, espada, L.espadaCostas)
		prender(heroi_esq, cajado, L.cajadoCostas)
		if montaria != null:
			armas_montado(heroi_esq, espada, cajado)
		elif modo == "Coleta":
			armas_cruzadas(heroi_esq, espada, cajado)
		_caj_base = cajado.position if _nadando and montaria == null else null
	elif modo == "Espada":
		_arma_na_mao()
		colisor_espada(heroi_esq, null)
		prender(heroi_esq, espada, L.espadaMao)
		prender(heroi_esq, cajado, L.cajadoCostas)
	else:
		_arma_na_mao()
		colisor_espada(heroi_esq, null)
		prender(heroi_esq, espada, L.espadaCostas)
		soltar_arma(cajado)
		heroi.add_child(cajado) # na mão: segue a mão mas fica de pé (como no site), ver _process

# Montado: as armas continuam nas costas e giram para acompanhar o tronco deitado (direção de arte 2026-11-03):
# o cajado vai rente à coluna (chama na altura da nuca, ponteira saindo pelo quadril) e a espada cruza com ele
# num X raso, colada nas costas e abaixo do rabo de cavalo.
const MONTADO_ATRAS := deg_to_rad(25.0) # cajado: giro no eixo do lado do corpo
const MONTADO_CAJADO := [0.0, -0.6] # [giro no plano das costas (rad), desliza pelo cabo (m; - = para o quadril)]
# espada (presa pelo cabo, lâmina para baixo e para trás): com o peito deitado a lâmina já aponta para o rabo do lobo;
# [giro no plano das costas, giro no eixo do lado do corpo (rad)] a deixa rente às costas, e ela desliza
# MONTADO_ESPADA_RECUA m para trás pela lâmina, para o cabo sair do lado da cabeça
const MONTADO_ESPADA := [0.35, 0.45]
const MONTADO_ESPADA_RECUA := 0.22
# Montado em X (pedido do André 2026-11-05: "nas costas cruzando", sem flutuar; montado não ataca): as duas armas
# deitadas no plano das costas, cruzando no meio delas. Cajado com a chama sobre o ombro direito e a ponteira saindo
# pelo quadril esquerdo; espada com o cabo sobre o ombro esquerdo e a ponta no quadril direito, por cima do cajado.
const X_ANGULO := deg_to_rad(35.0) # espada, longe da coluna
const X_ANGULO_CAJADO := deg_to_rad(20.0) # o cajado é mais comprido: mais rente à coluna para a ponteira não sair de lado
const X_FUNDO := 0.115 # m do osso do peito até as costas (cajado); a espada vai X_ESPADA_FORA mais para fora
const X_ESPADA_FORA := 0.03
const X_CENTRO := -0.12 # m pela coluna (- = para o quadril): onde as duas cruzam
const X_CABO := 0.32 # m do cruzamento até o cabo da espada
const X_CAJADO_FIO := 0.55 # o cajado cruza nesse ponto do comprimento dele (0 = ponteira, 1 = chama)
func armas_montado(esq: Skeleton3D, esp: Node3D, caj: Node3D) -> void:
	var b := esq.find_bone("J_Bip_C_UpperChest")
	if b < 0:
		return
	var p := func(n: String) -> Vector3: return esq.get_bone_global_rest(esq.find_bone(n)).origin
	var cima: Vector3 = (p.call("J_Bip_C_Head") - p.call("J_Bip_C_Hips")).normalized()
	var dir: Vector3 = (p.call("J_Bip_R_UpperArm") - p.call("J_Bip_L_UpperArm")).normalized()
	var fr: Vector3 = cima.cross(dir).normalized()
	if (p.call("J_Bip_R_ToeBase") - p.call("J_Bip_R_Foot")).dot(fr) < 0.0:
		fr = -fr
	var rb := esq.get_bone_global_rest(b).basis.orthonormalized().inverse()
	var c: Vector3 = (rb * cima).normalized() # no espaço do osso do peito
	var dr: Vector3 = (rb * dir).normalized() # para o lado direito do corpo
	var fora: Vector3 = (rb * -fr).normalized() # para fora das costas
	dr = (dr - fora * dr.dot(fora)).normalized()
	c = fora.cross(dr).normalized() if fora.cross(dr).dot(c) > 0.0 else -fora.cross(dr).normalized()
	var meio: Vector3 = c * X_CENTRO
	# cajado: +Y do modelo vai da ponteira (origem) até a chama
	var ec: float = caj.basis.get_scale().y
	var uc: Vector3 = (c * cos(X_ANGULO_CAJADO) + dr * sin(X_ANGULO_CAJADO)).normalized()
	var comp: float = 1.105 * ec
	caj.transform = Transform3D(_base_arma(uc, fora).scaled(Vector3.ONE * ec), meio + fora * X_FUNDO - uc * comp * X_CAJADO_FIO)
	# espada: origem no cabo, +Y para a ponta (lâmina para baixo)
	var es: float = esp.basis.get_scale().y
	var us: Vector3 = (c * cos(X_ANGULO) - dr * sin(X_ANGULO)).normalized()
	esp.transform = Transform3D(_base_arma(-us, fora).scaled(Vector3.ONE * es), meio + fora * (X_FUNDO + X_ESPADA_FORA) + us * X_CABO)
	colisor_espada(esq, esp)

# Coletando (minerando ou cortando lenha; André 2026-11-06: "a arma fica flutuando do meu lado, tem que ir para as
# costas e ficar cruzada"): o mesmo X das costas do montado, com a picareta ou o machado nas mãos. Com capa as duas
# vão 9 cm para fora, por cima do pano (Armadura.costas).
func armas_cruzadas(esq: Skeleton3D, esp: Node3D, caj: Node3D) -> void:
	armas_montado(esq, esp, caj)
	var capa := esq.get_node_or_null("Armadura_capa") != null
	for a in [esp, caj]:
		a.set_meta("afastada", 0.0)
		Armadura.costas(esq, a, capa)

# cajado na mão (modo magia): não quando escala, monta, nada ou coleta (aí ele vai para as costas)
func cajado_na_mao() -> bool:
	return h.modo == "Magia" and not armas_guardadas and mov.esc == null and montaria == null and not _nadando and (trabalho == null or trabalho.coletando == null) \
		and not sentado_veiculo() \
		and not (pesca != null and pesca.ativo()) and _ferr_mao.is_empty() # dirigindo o carrinho ou remando: o cajado vai para as costas (André 2026-11-13); pescando ou com a vara/picareta/machado na mão também (André 2026-12-23: cajado e vara na mão ao mesmo tempo)

# base com +Y ao longo da arma e o lado chato (+Z) virado para fora das costas
func _base_arma(y: Vector3, fora: Vector3) -> Basis:
	var z: Vector3 = (fora - y * fora.dot(y)).normalized()
	return Basis(y.cross(z).normalized(), y, z)

# Montado: a lâmina vira um colisor (cápsula de 4 cm) para o cabelo (molas) cair por fora dela, como no site.
# esp = null tira o colisor (a pé a espada volta para a mão ou para o lugar de sempre nas costas)
func colisor_espada(esq: Skeleton3D, esp) -> void:
	var sim: SpringBoneSimulator3D = null
	for c in esq.get_children():
		if c is SpringBoneSimulator3D:
			sim = c
			break
	if sim == null:
		return
	var col = sim.get_node_or_null("ColisorEspada")
	if esp == null:
		if col:
			col.queue_free()
			col.name = "ColisorEspada_fora"
		return
	if col == null:
		col = SpringBoneCollisionCapsule3D.new()
		col.name = "ColisorEspada"
		col.radius = 0.04
		sim.add_child(col)
	var t: Transform3D = esp.transform # no espaço do osso do peito (a espada está presa nele)
	var k: float = t.basis.get_scale().y
	col.bone_name = "J_Bip_C_UpperChest"
	col.position_offset = t * Vector3(0, 0.56, 0) # meio da lâmina (de 0,2 a 0,92 da espada)
	col.rotation_offset = t.basis.orthonormalized().get_rotation_quaternion()
	col.height = 0.72 * k + 0.08

# tem cavalo para montar? (André 2026-12-19: comprado no Estábulo; quem já montava antes ficou com o dele: prog.cavalo)
func tem_cavalo() -> bool:
	return P != null and int(P.prog.get("cavalo", 0)) == 1

# sobe ou desce do lobo (o servidor também: Simulacao.montar); a pé de novo, as armas voltam para o modo de antes
func montar_lobo(v: bool, avisar_servidor := true) -> void:
	if v == (montaria != null):
		return
	var t0 := Time.get_ticks_usec()
	_montar_lobo(v, avisar_servidor)
	if lentidao: # subir no lobo (o "Ir" do mapa já sai montado): vai para o registro das travadas
		lentidao.ev("lobo:montar", t0)

func _montar_lobo(v: bool, avisar_servidor: bool) -> void:
	if v:
		montaria = Montaria.new(self, Montaria.PADRAO, heroi, heroi_esq)
		mov.montado = Montaria.DADOS[Montaria.PADRAO]
		mov.manobra = null
		acao = {}
		h.pend = null
		heroi_anim.play("parada", 0.2)
		sons.tocar("pano", -6.0)
	else:
		montaria.remover()
		montaria = null
		mov.montado = {}
	armar(h.modo)
	hud.ligar_botao("montar", v)
	if avisar_servidor:
		rede("montar")

# quanto cada monstro levou para nascer vai para o registro das travadas (lentidao.gd ev)
func criar_inimigo(id: String, pos: Vector3, nome := "Inimigo", escala := 1.0) -> Dictionary:
	var t0 := Time.get_ticks_usec()
	var e := _criar_inimigo(id, pos, nome, escala)
	if lentidao:
		lentidao.ev("mob:" + id, t0)
	return e

func _criar_inimigo(id: String, pos: Vector3, nome := "Inimigo", escala := 1.0) -> Dictionary:
	var no := modelo(id)
	no.position = pos
	no.scale *= escala
	if armas_lugar.has(id): # humano (VRoid) luta de espada; monstro do Bestiário luta com garra e soco
		prender(esqueleto(no), nova_arma("espada", false), armas_lugar[id].espadaMao)
	elif MIXAMO.has(id):
		estilo_mixamo(no, MIXAMO[id])
	else:
		contorno(no, 0.012)
	var e := {"no": no, "anim": no.find_child("AnimationPlayer", true, false), "vida": D.INIMIGO.vida, "centro": pos,
		"estado": "vagar", "t": randf() * 3.0, "alvo": pos, "cd": 0.0, "golpe": -1.0, "vida_max": D.INIMIGO.vida, "tipo": id,
		"parado": 0.0, "lento": 0.0, "lento_k": 0.0, "vuln": 0.0, "vuln_k": 0.0, "puxao": Vector3.ZERO, "puxao_t": 0.0}
	e.barra = barra_vida(no, nome, Color(0.85, 0.25, 0.2))
	nome_legivel(no)
	# com 10 clareiras no mapa: o corpo some a LONGE_INIMIGO m e o nome e a barra a NOME_LONGE m (atravessavam o mapa)
	for g in no.find_children("*", "GeometryInstance3D", true, false):
		g.visibility_range_end = NOME_LONGE if (g is Label3D or g.get_parent() == no) else LONGE_INIMIGO
	if MIXAMO.has(id): # nome e barra acima da cabeça (os do Mixamo são bem mais altos)
		e.alto = float(MIXAMO[id].alto) # local ao corpo: o nó já escala (nome/barra são filhos), multiplicar de novo jogava o nome lá no alto no boss
	inimigos.append(e)
	return e

# Monstros do Mixamo (pedido do André 2026-11-03; receita da direção de arte, Warrok v2 2026-11-04): shader próprio
# (monstro.gdshader: 3 faixas de luz, borda quente, olhos acesos) e contorno mais grosso (alto em m: nome e barra).
const MIXAMO := {"warrok": {"alto": 2.55, "contorno": 0.02}, "maw": {"alto": 2.85, "contorno": 0.02, "olho": "9cff5a"},
	"pumpkinhulk": {"alto": 2.65, "contorno": 0.02, "olho": "ffd34a", "brilho": 1.2},
	# Golem de Magma novo (André 2026-12-05): golem de lava do Tripo com esqueleto Mixamo (ferramentas/golem-lava); as
	# rachaduras de lava acendem pela textura de brilho. Mais alto que o Pumpkinhulk (cabeça espetada): nome e barra sobem.
	"golemlava": {"alto": 2.8, "contorno": 0.02, "olho": "ffd34a", "brilho": 1.6},
	# Golem de Pedra (André 2026-12-14, Clareira dos Golens): o "monstro de pedra" do Tripo, sem rabo, pesos do rig do Tripo
	# Lagarto guerreiro (André 2026-12-14): o Reptilian Warrior do Tripo no lugar do Maw (tipo maw, Mandíbula Velha e Mãe-Maw),
	# esqueleto Mixamo com juntas e pesos do rig do Tripo (ferramentas/lagarto), animações do Maw; contorno fino como o golem de pedra
	"lagarto": {"alto": 2.75, "contorno": 0.012, "olho": "ffa030"},
	"golempedra": {"alto": 2.6, "contorno": 0.012, "olho": "ffc040"}, # contorno fino (André: o grosso parecia "desenho chapado")
	# bosses de mundo com modelo próprio (André 2026-11-11): Titã do Quimera e dragão da Quaternius (client/exportar-godot/bosses-modelos.js)
	"tita": {"alto": 2.4, "contorno": 0.02, "olho": "ffa31a", "brilho": 2.2}, "dragao": {"alto": 2.9, "contorno": 0.008, "olho": "ffd34a", "brilho": 1.6}} # dragão humanoide do Tripo (2026-12-21, esqueleto Mixamo, ferramentas/dragao-humanoide): o fogo do peito acende pela textura de brilho; contorno fino (André: parecia "desenho chapado")
const BalancoDragao = preload("res://balanco_dragao.gd")
const ESCALA_TIPO := {"chefe": 1.15, "golem_lider": 1.3} # tamanho no campo de caça (TIPOS_INIMIGO.escala): o líder de magma é maior
const CHEFES := ["chefe", "warrok", "tita", "dragao", "golem_lider"] # chefe: não voa longe, não é puxado, sofre metade do controle (TIPOS_INIMIGO.chefe)
var _shader_monstro: Shader
func estilo_mixamo(no: Node3D, cfg: Dictionary) -> void:
	if _shader_monstro == null:
		_shader_monstro = load("res://monstro.gdshader")
	for mi in no.find_children("*", "MeshInstance3D", true, false):
		var k: float = snappedf(float(cfg.contorno) / max(0.0001, mi.global_transform.basis.get_scale().x), 0.0001)
		if not mat_contorno.has(k):
			var c := StandardMaterial3D.new()
			c.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			c.cull_mode = BaseMaterial3D.CULL_FRONT
			c.grow = true
			c.grow_amount = k
			c.albedo_color = Color(0.1, 0.07, 0.06)
			mat_contorno[k] = c
		for i in mi.mesh.get_surface_count():
			var m = mi.get_surface_override_material(i)
			if m == null:
				m = mi.mesh.surface_get_material(i)
			if not (m is BaseMaterial3D):
				continue
			var s := ShaderMaterial.new()
			s.shader = _shader_monstro
			s.set_shader_parameter("textura", m.albedo_texture)
			s.set_shader_parameter("borda_forca", float(cfg.get("borda", 0.15))) # meio-termo (André achou a v3 colorida demais)
			if m.emission_texture: # o pintar() desliga a emissão dos personagens, mas a textura dos olhos fica
				s.set_shader_parameter("brilho", m.emission_texture)
				s.set_shader_parameter("brilho_forca", float(cfg.get("brilho", 0.6)))
			s.next_pass = mat_contorno[k]
			mi.set_surface_override_material(i, s)
	# olhos (direção de arte, Warrok v3): o olho do modelo é minúsculo; um ponto de brilho de 5 cm em cada (nós olho_e e
	# olho_d presos no osso da cabeça, feitos pelo converter-mixamo.html), amarelo #ffcc40, emissão 2, sem sombra
	for o in no.find_children("olho_*", "", true, false):
		var p := MeshInstance3D.new()
		var esf := SphereMesh.new()
		var k: float = 1.0 / max(0.0001, o.global_transform.basis.get_scale().x)
		esf.radius = 0.025 * k
		esf.height = 0.05 * k
		esf.radial_segments = 8
		esf.rings = 4
		var mb := StandardMaterial3D.new()
		mb.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mb.albedo_color = Color(str(cfg.get("olho", "ffcc40")))
		mb.emission_enabled = true
		mb.emission = mb.albedo_color
		mb.emission_energy_multiplier = 2.0
		esf.material = mb
		p.mesh = esf
		p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		o.add_child(p)
	BalancoDragao.ligar(no) # asas e rabo do dragão humanoide (só modelo com os ossos dragaoCauda*/dragaoAsa*)

# contorno escuro de desenho nos monstros (como o MToon da Ruiva): casca um pouco maior, só o lado de trás
var mat_contorno := {}
func contorno(no: Node3D, metros: float) -> void:
	for mi in no.find_children("*", "MeshInstance3D", true, false):
		var k: float = snappedf(metros / max(0.0001, mi.global_transform.basis.get_scale().x), 0.0001)
		if not mat_contorno.has(k):
			var c := StandardMaterial3D.new()
			c.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			c.cull_mode = BaseMaterial3D.CULL_FRONT
			c.grow = true
			c.grow_amount = k
			c.albedo_color = Color(0.1, 0.07, 0.06)
			mat_contorno[k] = c
		for i in mi.mesh.get_surface_count():
			var m = mi.mesh.surface_get_material(i)
			if m is BaseMaterial3D and m.next_pass == null and m.transparency == BaseMaterial3D.TRANSPARENCY_DISABLED: # mecha de pelo (lobo): sem contorno
				var n: BaseMaterial3D = m.duplicate()
				n.next_pass = mat_contorno[k]
				mi.set_surface_override_material(i, n)

# XP do monstro: sobe com o nível do campo e cai quando o herói passou muito dele (xpDoInimigo de shared/progresso.js)
func xp_do_inimigo(e: Dictionary) -> int:
	var N: Dictionary = P.dados.get("nivelInimigo", {})
	var nv := int(e.get("nivel", 1))
	var base: float = float(P.dados.xpInimigo.get(e.tipo, 5)) * (1.0 + float(N.get("xp", 0.0)) * max(0, nv - 1))
	if N.has("xpSobe"): # diferença de nível igual ao Quimera (xpNivel de shared/progresso.js)
		var d: int = nv - int(P.prog.nivel)
		if d >= 2:
			base *= min(float(N.xpMax), 1.0 + float(N.xpSobe) * (d - 1))
		else:
			base *= clampf(1.0 - float(N.xpCai) * (-d - 2), float(N.xpMin), 1.0)
			if N.has("xpAlem"): # sem limite de nível: o corte continua além do piso (André 2026-11-09)
				base *= pow(float(N.xpAlem), max(0, -d - int(N.xpAlemDe)))
	else: # dados antigos sem os números do Quimera
		var sobra: float = int(P.prog.nivel) - nv - float(N.get("folga", 99))
		if sobra > 0.0:
			base *= max(float(N.get("min", 0.1)), 1.0 - float(N.get("perde", 0.15)) * sobra)
	return max(1, roundi(base))

# Diferença de nível como no Quimera (danoMonstroNivel, tetoMonstroNivel e golpeHeroiNivel de shared/progresso.js).
# d = nível do monstro - nível do herói. Sem os números (dados antigos) tudo fica 1.
func _desconto_abaixo(N: Dictionary, d: int) -> float:
	return max(float(N.danoAbaixoMin), 1.0 - float(N.danoAbaixo) * -d) if d < 0 else 1.0

func dano_monstro_nivel(nv: int) -> float:
	var N: Dictionary = P.dados.get("nivelInimigo", {})
	if not N.has("danoAcima"):
		return 1.0
	var d: int = nv - int(P.prog.nivel)
	return (1.0 + float(N.danoAcima) * max(0, d)) * _desconto_abaixo(N, d)

func teto_monstro_nivel(nv: int, chefe: bool) -> float:
	var N: Dictionary = P.dados.get("nivelInimigo", {})
	if not N.has("teto"):
		return 99.0
	return float(N.tetoChefe if chefe else N.teto) * _desconto_abaixo(N, nv - int(P.prog.nivel))

func golpe_heroi_nivel(nv: int) -> float:
	var N: Dictionary = P.dados.get("nivelInimigo", {})
	if not N.has("golpeFolga"):
		return 1.0
	var d: int = nv - int(P.prog.nivel)
	if d > int(N.golpeFolga):
		return max(float(N.golpeMin), 1.0 - float(N.golpeCai) * (d - int(N.golpeFolga)))
	if d < 0:
		return min(float(N.golpeMax), 1.0 + float(N.golpeSobe) * -d)
	return 1.0

# cor do nome pelo nível (Quimera): cinza = fácil, verde = no seu nível, vermelho = mais forte que você
func cor_nivel(nv: int) -> Color:
	var N: Dictionary = P.dados.get("nivelInimigo", {})
	var d: int = nv - int(P.prog.nivel)
	if d <= int(N.get("corFacil", -3)):
		return Color(0.66, 0.69, 0.66)
	if d >= int(N.get("corForte", 2)):
		return Color(1.0, 0.42, 0.35)
	return Color(0.55, 1.0, 0.48)

var _nivel_cores := -1
func colorir_niveis() -> void: # quando o herói sobe de nível, os nomes dos monstros trocam de cor
	if _nivel_cores == int(P.prog.nivel):
		return
	_nivel_cores = int(P.prog.nivel)
	for e in inimigos:
		if not e.has("nivel") or e.get("treino", false):
			continue
		for l in e.no.get_children():
			if l is Label3D:
				l.modulate = cor_nivel(int(e.nivel))
				break

func criar_npc(id: String, pos: Vector3, nome: String, info := {}, aos_poucos := false) -> void:
	var t0 := Time.get_ticks_usec()
	_criar_npc(id, pos, nome, info, aos_poucos)
	if lentidao:
		lentidao.ev("npc:" + id, t0)

# FPS 2026-12-23 (Poco do André, app 5637, chegando no Juncal: npc:shibu 100 ms num quadro): o NPC das vilas que nasce
# perto (npcs_das_vilas) monta em dois quadros: no primeiro só o corpo (modelo, escondido); no seguinte o nome, a cor, a
# roupa e a arma, e aí aparece. O resultado é o mesmo; na entrada e no resto continua tudo de uma vez
func _criar_npc(id: String, pos: Vector3, nome: String, info := {}, aos_poucos := false) -> void:
	if str(info.get("funcao", "")) == "mural": # mural da Guilda (André 2026-11-18): sem corpo (o quadro é da Casa do
		# Comércio); só o nome em cima e o botão de ação perto, como um NPC (André: tudo com botão de ação)
		var mu := Node3D.new()
		add_child(mu)
		mu.position = Vector3(pos.x, terreno.altura(pos.x, pos.z) if terreno else 0.0, pos.z)
		mu.rotation.y = float(info.get("ry", 0.0))
		barra_vida(mu, nome, Color(0, 0, 0, 0))
		for l in mu.get_children():
			if l is Label3D:
				l.font = load("res://fontes/AlegreyaSans-Bold.ttf")
				l.pixel_size = 0.00034 * 1.5
				l.position.y = 3.05
				l.offset = Vector2.ZERO
		titulo_npc(mu, str(info.get("cargo", "")))
		npcs.append({"aparencia": {}, "modelo": "", "no": mu, "funcao": "mural", "id": str(info.get("id", id)), "info": info, "folga": 1.3,
			"nome": str(info.get("nome", nome)), "acoes": [], "falas": info.get("falas", []), "missao": ""})
		return
	var no := modelo(id)
	no.position = pos
	no.position.y = terreno.altura(pos.x, pos.z) if terreno else 0.0
	no.rotation.y = float(info.get("ry", randf() * TAU))
	if aos_poucos:
		no.visible = false
		await get_tree().process_frame
		if not is_instance_valid(no) or no.is_queued_for_deletion():
			return
		no.visible = true
		var t2 := Time.get_ticks_usec()
		_vestir_npc(no, id, nome, info)
		if lentidao:
			lentidao.ev("npc2:" + id, t2)
		return
	_vestir_npc(no, id, nome, info)

func _vestir_npc(no: Node3D, id: String, nome: String, info: Dictionary) -> void:
	barra_vida(no, nome, Color(0, 0, 0, 0))
	# nome do NPC com 14 px na Alegreya (direção de arte: estava pequeno e borrado)
	for l in no.get_children():
		if l is Label3D:
			l.font = load("res://fontes/AlegreyaSans-Bold.ttf")
			l.pixel_size = 0.00034 * 1.5
			l.offset = Vector2(0, 52.0 / 1.5)
	titulo_npc(no, str(info.get("cargo", "")))
	var ap := {}
	if (str(info.get("id", "")) in TINGIR_NPC or info.get("vila") != null) and info.get("tinta") is Dictionary:
		var t: Dictionary = info.tinta
		ap = {"cabelo": t.get("cabelo"), "roupa": t.get("roupa"), "calca": t.get("calca"), "altura": float(info.get("escala", 1.0))}
		Aparencia.aplicar(no, ap)
	no.set_meta("pano_outro", true) # capa de NPC: pano de verdade só nas mais perto da câmera (pano_capa.gd)
	VisualNpc.vestir(no, str(info.get("id", "")), info) # roupa de ofício (avental e martelo do ferreiro) e de fantasia
	# arma do NPC (André 2026-11-05: guerreiros e magos, nada moderno): espada ou cajado nas costas, ou cajado na mão
	var arma := str(info.get("arma", ""))
	var esq_npc := esqueleto(no)
	if arma != "" and esq_npc and armas_lugar.has(id):
		var tipo := "espada" if arma == "espada" else "cajado"
		var lugar = lugar_armas(id).get({"espada": "espadaCostas", "cajado": "cajadoCostas", "cajado_mao": "cajadoMao"}.get(arma, ""))
		if lugar is Dictionary:
			prender(esq_npc, nova_arma(tipo), lugar)
	npcs.append({"aparencia": ap, "modelo": id, "no": no, "funcao": str(info.get("funcao", "")), "id": str(info.get("id", id)), "info": info,
		"nome": str(info.get("nome", nome)), "acoes": info.get("acoes", []), "falas": info.get("falas", []), "missao": str(info.get("missao", ""))})

# título da função embaixo do nome do NPC (André 2026-11-12: "Ferreiro", "Alquimista", "Mercador de pack"...): letra
# menor e dourada; o nome sobe um pouco para o título caber entre ele e a cabeça. Vem de mundo.json "cargo" (cargoNpc).
func titulo_npc(no: Node3D, cargo: String) -> void:
	if cargo == "":
		return
	var nome: Label3D = null
	for l in no.get_children():
		if l is Label3D:
			nome = l
			break
	if nome == null:
		return
	nome.offset = Vector2(0, 0.034 / nome.pixel_size)
	var t := Label3D.new()
	t.name = "Titulo"
	t.text = Idioma.frase(cargo)
	t.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	t.fixed_size = true
	t.font = nome.font
	t.font_size = 72
	t.outline_size = 14
	t.pixel_size = 0.00034 * 1.15
	t.offset = Vector2(0, 0.005 / t.pixel_size)
	t.modulate = Color(1.0, 0.85, 0.5)
	t.position = nome.position
	t.visibility_range_end = nome.visibility_range_end
	no.add_child(t)

# perto da Rosa, a comerciante? (o servidor confere a mesma distância para comprar e vender)
func perto_da_loja() -> bool:
	for n in npcs:
		if n.funcao == "loja" and Vector2(n.no.position.x - heroi.position.x, n.no.position.z - heroi.position.z).length() < float(P.dados.lojaDistancia) - 0.3:
			return true
	return base_cla != null and base_cla.oficio_perto("loja", heroi.position, float(P.dados.lojaDistancia) - 0.3) # a Vendinha da cidade

# perto de quem compra itens (a Rosa ou o Tomás, o ferreiro)? O servidor confere o mesmo (pertoDeQuemCompra)
func perto_de_quem_compra() -> bool:
	if perto_da_loja() or perto_de_quem_conserta():
		return true
	for n in npcs:
		if "vender" in n.get("acoes", []) and Vector2(n.no.position.x - heroi.position.x, n.no.position.z - heroi.position.z).length() < float(P.dados.lojaDistancia) - 0.3:
			return true
	return false

# perto do Tomás (quem conserta)? O servidor confere o mesmo (pertoDeQuemConserta)
func perto_de_quem_conserta() -> bool:
	for n in npcs:
		if "consertar" in n.get("acoes", []) and Vector2(n.no.position.x - heroi.position.x, n.no.position.z - heroi.position.z).length() < float(P.dados.lojaDistancia) - 0.3:
			return true
	return base_cla != null and base_cla.oficio_perto("ferreiro", heroi.position, float(P.dados.lojaDistancia) - 0.3) # a Ferraria da cidade

func perto_do_npc(funcao: String, metros: float) -> bool:
	for n in npcs:
		if n.funcao == funcao and Vector2(n.no.position.x - heroi.position.x, n.no.position.z - heroi.position.z).length() < metros:
			return true
	return base_cla != null and base_cla.oficio_perto(funcao, heroi.position, metros) # a Casa do Comércio das cidades (André 2026-12-21)

# preço do Mestre Ivo (RESET_BUILD de shared/dados.js, o mesmo de Simulacao.custoReset)
func custo_reset() -> int:
	var R: Dictionary = mundo.get("resetBuild", {"minimo": 50, "porNivel": 10})
	return max(int(R.minimo), int(R.porNivel) * int(P.prog.nivel))

# botão de poção da HUD: a primeira pilha daquela poção na bolsa, pelo mesmo caminho do "Usar" da bolsa (menu.acao_item)
func beber_pocao(k: String) -> void:
	var i := -1
	for j in P.prog.mochila.size():
		var it = P.prog.mochila[j]
		if it != null and it.k == k:
			i = j
			break
	if i < 0:
		hud.aviso("Sem %s na bolsa" % ("poção de vida" if k == "pocao" else "poção de mana"))
		hud.negar(k)
		return
	menu.acao_item({"acao": "usar", "i": i})

# recarga da poção (POCAO_RECARGA de shared/dados.js; o servidor confere a mesma)
func recarga_pocao() -> float:
	return float(P.dados.get("pocaoRecarga", 10))

# poção da mochila: confere se vale a pena; sem internet já recupera aqui (online quem aplica é o servidor)
func usar_pocao(it: Dictionary) -> bool:
	if h.morto > 0.0:
		return false
	var u: Dictionary = P.dados.itens[it.k].get("usar", {})
	var rc: float = recargas.get("it:" + str(it.k), 0.0)
	if rc > 0.0 and not P.dados.itens[it.k].get("comida", false):
		hud.aviso("Espere %d s para outra %s" % [int(ceil(rc)), str(P.dados.itens[it.k].nome).to_lower()])
		hud.negar(it.k)
		return false
	if u.has("xp2") or u.has("vigorPct"): # Poção de XP e de vigor (Loja da Arena): o servidor confere e avisa; sem recarga
		return true
	if P.dados.itens[it.k].get("comida", false): # prato do fogão (2026-11-07): o servidor confere vida, mana e vigor
		if u.has("vida") and h.vida < P.st.vidaMax:
			var nc: float = min(P.st.vidaMax - h.vida, round(P.st.vidaMax * float(u.vida)))
			fx.cura(heroi)
			fx.numero(heroi.position, nc, Color("7dffa0"))
			if not on():
				h.vida += nc
		if u.has("mana") and not on():
			h.mana = min(P.st.manaMax, h.mana + P.st.manaMax * float(u.mana))
		return true
	if u.has("vida"):
		if h.vida >= P.st.vidaMax:
			hud.aviso("A vida já está cheia")
			return false
		var n: float = min(P.st.vidaMax - h.vida, round(P.st.vidaMax * float(u.vida)))
		fx.cura(heroi)
		fx.numero(heroi.position, n, Color("7dffa0"))
		if not on():
			h.vida += n
	if u.has("mana"):
		if h.mana >= P.st.manaMax:
			hud.aviso("A mana já está cheia")
			return false
		if not on():
			h.mana = min(P.st.manaMax, h.mana + P.st.manaMax * float(u.mana))
	recargas["it:" + str(it.k)] = recarga_pocao() # o mesmo tempo do servidor: o botão da HUD mostra a contagem
	return true

# ouro e itens que caíram do monstro: sobem do corpo dele (cor da raridade)
func mostrar_drop(pos: Vector3, ouro: int, itens: Array, boss := false) -> void:
	if chat and drops_painel and (ouro > 0 or not itens.is_empty()):
		chat.registrar_sistema(drops_painel.resumo(ouro, itens)) # aba Sistema (André 2026-12-01): todo drop fica no histórico
	# vários itens (boss, chefe): janelinha em coluna na tela + resumo no chat; no chão sobe só o que cabe sem encavalar
	# André 2026-12-01: a janelinha é só de boss/chefe (sempre, mesmo com poucos itens); mob comum e líder de mob: só o texto que sobe do corpo
	if boss and drops_painel:
		drops_painel.mostrar(ouro, itens)
		if chat and itens.size() >= 3:
			chat.do_servidor({"t": "chat", "canal": "geral", "nome": "Sistema", "texto": drops_painel.resumo(ouro, itens), "hora": Time.get_unix_time_from_system() * 1000.0})
		return
	# uma linha embaixo da outra, saindo com 0,15 s de diferença (direção de arte: sem aviso repetido no topo)
	var linhas := []
	if ouro > 0:
		linhas.append(["+%d ouro" % ouro, Color("ffd36a")])
	for it in itens:
		var r := int(it.get("r", -1))
		linhas.append([str(it.nome), Color(P.dados.raridades[r].cor) if r >= 0 else Color("e8f0ff")])
	for i in linhas.size():
		fx.texto(pos - Vector3(0, 0.36 * i, 0), linhas[i][0], linhas[i][1], 0.15 * i)

# nome do monstro legível no celular (direção de arte): Alegreya 1,5x como os NPCs (~21 px numa tela de 576),
# contorno de ~2 px e letra em MSDF com mipmaps (borda lisa em qualquer tamanho, sem serrilhado)
var _fonte_nome: FontFile
func fonte_nome() -> FontFile:
	if _fonte_nome == null:
		_fonte_nome = (load("res://fontes/AlegreyaSans-Bold.ttf") as FontFile).duplicate()
		_fonte_nome.multichannel_signed_distance_field = true
		_fonte_nome.msdf_pixel_range = 16
		_fonte_nome.msdf_size = 64
		_fonte_nome.generate_mipmaps = true
	return _fonte_nome

func nome_legivel(no: Node3D) -> void:
	for l in no.get_children():
		if l is Label3D:
			l.font = fonte_nome()
			l.pixel_size = 0.00034 * 1.5
			l.offset = Vector2(0, 52.0 / 1.5)
			l.outline_size = 7 # 7 px da letra de 72 = uns 2 px na tela
			l.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS

# nome e barra de vida em cima da cabeça
func barra_vida(no: Node3D, nome: String, cor: Color) -> MeshInstance3D:
	var l := Label3D.new()
	l.text = Idioma.frase(nome) # inglês: "Magma Golem  Lv 28" (o nome chega montado em português)
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	# tamanho fixo na tela (uns 14 px de letra numa tela de 576 de altura), não cresce quando a câmera chega perto
	l.fixed_size = true
	l.font_size = 72 # letra grande em pixel bem pequeno: fica nítida
	l.outline_size = 16
	l.pixel_size = 0.00034
	l.offset = Vector2(0, 52) # em cima da barra
	l.modulate = Color(1, 0.93, 0.8)
	l.position = Vector3(0, 1.95, 0)
	l.visibility_range_end = 60.0 # de longe (vista do alto) os nomes não se empilham lá na vila; monstros: NOME_LONGE
	no.add_child(l)
	if cor.a == 0:
		return null
	var fundo := MeshInstance3D.new()
	var q := QuadMesh.new()
	q.size = Vector2(0.1, 0.009) # 60 x 5 px na tela (tamanho fixo, como o nome)
	fundo.mesh = q
	var mf := StandardMaterial3D.new()
	mf.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mf.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	mf.billboard_keep_scale = true
	mf.fixed_size = true
	mf.no_depth_test = true
	mf.albedo_color = Color(0, 0, 0, 0.6)
	mf.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	fundo.material_override = mf
	fundo.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	fundo.position = Vector3(0, 1.95, 0)
	no.add_child(fundo)
	var barra := MeshInstance3D.new()
	barra.mesh = q
	var mb: StandardMaterial3D = mf.duplicate()
	mb.albedo_color = cor
	mb.render_priority = 1
	barra.material_override = mb
	barra.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	barra.position = Vector3(0, 1.95, 0)
	no.add_child(barra)
	return barra

# cabelo, saia e acessórios do VRoid (ossos J_Sec_...) balançam com mola, como as spring bones do site
func molas(no: Node) -> void:
	var esq := esqueleto(no)
	if esq == null:
		return
	var cadeias := []
	for i in esq.get_bone_count():
		var nome := esq.get_bone_name(i)
		var pai := esq.get_bone_parent(i)
		if nome.begins_with("J_Sec_") and (pai < 0 or not esq.get_bone_name(pai).begins_with("J_Sec_")):
			var fim := i
			while true:
				var filhos := esq.get_bone_children(fim)
				if filhos.is_empty():
					break
				fim = filhos[0]
			if fim != i:
				cadeias.append([i, fim])
	if cadeias.is_empty():
		return
	var sim := SpringBoneSimulator3D.new()
	esq.add_child(sim)
	sim.setting_count = cadeias.size()
	for k in cadeias.size():
		sim.set_root_bone(k, cadeias[k][0])
		sim.set_end_bone(k, cadeias[k][1])
		sim.set_stiffness(k, 1.0)
		sim.set_drag(k, 0.4)
		sim.set_gravity(k, 0.0)

# o selo de dungeon na frente do herói (caverna.gd selo_perto): a montanha ou uma gruta do mundo (fase 2, 2026-12-03)
func caverna_do_selo():
	# só a que está aqui (2026-12-14): a gruta longe (teleporte, totem) não refaz o selo_perto e ficava com o de antes
	if caverna != null and caverna.selo_perto and caverna._distancia(heroi.position) < 2.0:
		return caverna
	for c in cavernas_mundo:
		if c.selo_perto and c._distancia(heroi.position) < 2.0:
			return c
	return null

func selo_botao() -> void:
	hud.mostrar_botao("selo", caverna_do_selo() != null)

# ---------- combate ----------
# dentro da Caverna da Montanha (primeira masmorra)
func na_masmorra() -> bool:
	if caverna == null:
		return false
	var c: Dictionary = terreno.dentro_caverna(heroi.position.x, heroi.position.z, heroi.position.y + 0.3)
	return not c.is_empty() and c.id == "" # só a dungeon (as cavernas do mundo grande são caminho aberto)

# algum monstro vivo a até 15 m bateu ou apanhou nos últimos segundos (a luta continua mesmo se o herói ficou sem bater)
func luta_perto() -> bool:
	for e in _lista_perto(heroi.position, 15.0):
		# só monstro que lutou COMIGO nos últimos 15 s (e.comigo): o que o Dario está caçando perto não segura a música
		# (André 2026-11-24)
		if e.estado != "morto" and e.vida > 0.0 and maxf(float(e.get("combate", 0.0)), float(e.get("luta", 0.0))) > tempo \
				and float(e.get("comigo", -99.0)) > tempo - 15.0 and e.no.position.distance_to(heroi.position) < 15.0:
			return true
	return false

# algum chefe (Imp Chefe, Warrok) bateu ou apanhou nos últimos segundos: a música de combate vira a de chefe
var _chefe_musica := false # luta_com_chefe() or na_masmorra(), refeito a cada 0,25 s (m:musica)
var _chefe_musica_t := 0.0
func luta_com_chefe() -> bool:
	for e in _lista_perto(heroi.position, 30.0):
		if (e.tipo in CHEFES or str(e.get("hc", "")) != "") and e.vida > 0.0 and float(e.get("combate", 0.0)) > tempo and e.no.position.distance_to(heroi.position) < 30.0:
			return true
	return false

# o primeiro monstro vivo da lista (na ordem de inimigos) no ponto do tiro (efeitos.gd, projéteis)
# FPS (09/12, parte 11; perfil do combate do mago: ~165 µs por tiro em cada quadro no PC, passando pelos ~650 da lista):
# a posição de cada monstro vivo é lida uma vez só (eram três). As mesmas contas, com os mesmos números
func inimigo_em(pos: Vector3, raio: float):
	var r: float = raio + 0.35
	for e in inimigos:
		if e.estado != "morto":
			var q: Vector3 = e.no.position
			if Vector2(q.x - pos.x, q.z - pos.z).length() < r and pos.y < q.y + 2.2:
				return e
	return null

# FPS (09/12, parte 11): com vários tiros no ar no mesmo quadro (muitos bots lutando perto), cada um passava pela lista
# inteira. Agora o laço dos projéteis tira uma vez a "foto" dos monstros vivos (posição e lugar na lista, na ordem) e
# cada tiro procura só nela, com a mesma conta de inimigo_em. Só vale enquanto nada mexeu nos monstros: o laço joga a
# foto fora a cada golpe (ferir e dano_area podem matar, empurrar ou criar) e tira outra se ainda faltar tiro
func foto_vivos() -> Array:
	var ps := PackedVector3Array()
	var vagas := PackedInt32Array()
	var i := 0
	for e in inimigos:
		if e.estado != "morto":
			ps.append(e.no.position)
			vagas.append(i)
		i += 1
	return [ps, vagas]

func inimigo_na_foto(foto: Array, pos: Vector3, raio: float):
	var ps: PackedVector3Array = foto[0]
	var r: float = raio + 0.35
	for j in ps.size():
		var q: Vector3 = ps[j]
		if Vector2(q.x - pos.x, q.z - pos.z).length() < r and pos.y < q.y + 2.2:
			return inimigos[(foto[1] as PackedInt32Array)[j]]
	return null

# FPS (conselho de auditoria 2026-11-13): mais_perto e luta_perto rodam todo quadro e passavam pelos ~413 monstros do
# mapa. Perto do herói e dentro de LONGE_INIMIGO, a lista dos monstros a até 70 m (inimigos_perto, refeita a cada 4
# quadros em lod_inimigos) dá o mesmo resultado.
var _perto_quadro := -100
var _perto_hp := Vector3(1e9, 0, 1e9) # centro da visão quando a lista perto foi refeita (lod_inimigos)
func _lista_perto(pos: Vector3, max_d: float) -> Array:
	if max_d < LONGE_INIMIGO - 2.0 and Engine.get_process_frames() - _perto_quadro <= 8 and heroi and pos.distance_squared_to(heroi.position) < 1.0:
		return inimigos_perto
	return inimigos

# visao: só quem a magia enxerga de pos (visao_livre: nada de pedra, muro, árvore ou casa no meio)
# medir: a marca do alvo no chão (_passo_main) soma o tempo de cada pedaço da busca (ma:*, lentidao.gd ma_pt)
func mais_perto(pos: Vector3, max_d: float, visao := false, medir := false):
	var melhor = null
	var md := max_d
	var tm := Time.get_ticks_usec() if medir else 0
	var lista: Array = _lista_perto(pos, max_d)
	for e in lista:
		if e.estado == "morto" or not is_instance_valid(e.no):
			continue
		var d: float = e.no.position.distance_to(pos)
		if d < md and (not visao or visao_livre(pos, e.no.position)):
			md = d
			melhor = e
	if medir: # a lista dos perto (lod_inimigos) ou, sem ela em dia, a de todos os monstros do mapa
		tm = _parte("ma:lista" if is_same(lista, inimigos_perto) else "ma:lista_todos", tm)
	# duelo (André 2026-11-17: "não consegui atacar ela no duelo"): o outro também é alvo do golpe e das skills; sem
	# isso o app dizia "Nenhum inimigo por perto" e nem mandava o golpe. O dano quem decide é o servidor (shared/duelo.js).
	var o = duelo.alvo() if duelo else null
	if o != null and o.no.position.distance_to(pos) < md and (not visao or visao_livre(pos, o.no.position)):
		melhor = o
		md = o.no.position.distance_to(pos)
	if medir:
		tm = _parte("ma:duelo", tm)
	var ar = (arena_pvp.alvo(pos, md, func(p: Vector3): return visao_livre(pos, p)) if visao else arena_pvp.alvo(pos, md)) if arena_pvp else null # Arena PvP (arena_pvp.gd): o mais perto do outro time
	if ar != null:
		melhor = ar
		md = ar.no.position.distance_to(pos)
	if medir:
		tm = _parte("ma:arena", tm)
	# Chama x Geada: o mais perto da outra raça na zona de guerra também é alvo (online.gd alvo_guerra)
	var gu = (online.alvo_guerra(pos, md, func(p: Vector3): return visao_livre(pos, p)) if visao else online.alvo_guerra(pos, md)) if online and online.ligado else null
	if gu != null:
		melhor = gu
	if medir:
		tm = _parte("ma:guerra", tm)
	# carrinho e mercante da outra raça (André 2026-12-07, transporte.gd alvo_veic): só quando não tem monstro nem gente perto
	if melhor == null and transporte and online and online.ligado:
		melhor = transporte.alvo_veic(pos, max_d, func(p: Vector3): return visao_livre(pos, p)) if visao else transporte.alvo_veic(pos, max_d)
	if medir:
		_parte("ma:veic", tm)
	return melhor

# hab: a skill que acertou (crítico pela Destreza e efeitos: atordoa, congela, lento, vulnerável), como Simulacao.ferir
func ferir(e: Dictionary, dmg: float, de: Vector3, hab = null) -> void:
	if e.estado == "morto" or e.get("duelo", false): # duelo: o número e a barra vêm do servidor (evento "dano")
		return
	if on(): # online: quem acerta e quanto tira é o servidor; o tranco, o flash e a congelada saem na hora aqui
		var forte_on: bool = h.golpe_forte or not (hab is Dictionary and hab.has("combo"))
		# combate otimista (André 2026-11-12: com internet ruim o golpe e a skill "não pegavam"): o número, a barra e a
		# morte saem na hora com a conta daqui; o servidor confirma depois (online.gd previsto / confirmar_golpe)
		var crit_on := false
		if not e.has("boss") and online.prever_golpes:
			var n: float = dmg * randf_range(0.85, 1.15)
			crit_on = randf() < P.st.critico
			if crit_on:
				n = n * 2.0 + float(P.st.get("danoCritico", 0)) # + dano crítico do equipamento (André 2026-11-17)
			if e.vuln > tempo:
				n *= 1.0 + e.vuln_k
			if e.has("nivel"):
				n *= golpe_heroi_nivel(int(e.nivel))
			var chave := str(hab.get("nome", hab.get("anim", "golpe"))) if hab is Dictionary else "golpe"
			online.previsto(e, max(1.0, round(n)), crit_on, chave)
		impacto_golpe(e.no.position, forte_on, crit_on, hab is Dictionary and hab.has("combo") and h.modo == "Espada", tiro_basico(hab))
		piscar(e.no)
		combate.reacao(e.no, de, forte_on)
		return
	if e.get("treino", false):
		ferir_treino(e, dmg, de, hab)
		return
	trabalho.combate()
	dmg *= randf_range(0.85, 1.15) # como no Quimera: ±15% e crítico ×2
	var crit: bool = randf() < P.st.critico
	if crit:
		dmg = dmg * 2.0 + float(P.st.get("danoCritico", 0)) # + dano crítico do equipamento (André 2026-11-17)
	if e.vuln > tempo:
		dmg *= 1.0 + e.vuln_k
	if e.has("nivel"): # diferença de nível (Quimera)
		dmg *= golpe_heroi_nivel(int(e.nivel))
	if h.get("contra_ate", 0.0) > tempo: # contra-ataque depois da esquiva (como Simulacao.ferir)
		dmg *= float(D.COMBATE.contraK)
		crit = true
		h.contra_ate = 0.0
	dmg = max(1.0, round(dmg))
	e.vida -= dmg
	e.combate = tempo + 5.0 # nome aparece enquanto está em combate
	e.comigo = tempo # lutou comigo: segura a música de combate (luta_perto)
	fx.numero(e.no.position, dmg, Color(1, 0.72, 0.25) if crit else Color(1, 0.95, 0.6), crit)
	var basico_hab: bool = hab is Dictionary and hab.has("combo")
	impacto_golpe(e.no.position, h.golpe_forte or not basico_hab, crit, basico_hab and h.modo == "Espada", tiro_basico(hab))
	piscar(e.no)
	# resistência: muitos golpes seguidos e o monstro fica firme (aguenta e revida), como no servidor
	if tempo - e.get("golpe_t", -9.0) > D.COMBATE.firmeJanela:
		e.golpes = 0
	e.golpe_t = tempo
	e.golpes = e.get("golpes", 0) + 1
	if e.vida > 0.0 and e.golpes >= int(D.COMBATE.firmeGolpes.get(e.tipo, 6)) and e.get("firme", 0.0) <= tempo and e.parado <= tempo:
		e.firme = tempo + D.COMBATE.firmeDur
		e.golpes = 0
		e.cd = min(e.cd, 0.25)
		combate.firme(e.no, D.COMBATE.firmeDur)
	var firme: bool = e.get("firme", 0.0) > tempo
	combate.reacao(e.no, de, h.golpe_forte or not basico_hab)
	e.barra.scale.x = max(0.001, e.vida / e.vida_max)
	var empurra: Vector3 = (e.no.position - de)
	empurra.y = 0
	var metros: float = float(hab.get("empurra", 0.25)) if hab is Dictionary else 0.25
	if empurra.length() > 0.01 and not (e.tipo in CHEFES) and not firme: # o inimigo voa para longe (em 0,22 s)
		e.puxao = empurra.normalized() * metros / 0.22
		e.puxao_t = 0.22
	if e.vida <= 0:
		e.estado = "morto"
		e.t = D.INIMIGO.renascer
		e.morreu = tempo
		e.parado = 0.0
		e.anim.speed_scale = 1.0
		e.anim.play("morrer", 0.1)
		e.golpe = -1.0
		if not (e.tipo in CHEFES) and empurra.length() > 0.01: # o golpe final joga o corpo para trás
			e.puxao = empurra.normalized() * D.COMBATE.voaMorte / 0.35
			e.puxao_t = 0.35
		combate.morreu(e.no)
		if SOM_MORTE_MOB: # teste do André 2026-11-08: sem o estalo seco quando o monstro morre
			sons.tocar("morte", -2.0, 0.1, e.no.position)
		e.barra.get_parent().get_child(e.barra.get_index() - 1).visible = false
		e.barra.visible = false
		var subiu: String = P.ganhar_xp(xp_do_inimigo(e))
		if subiu != "":
			h.vida = P.st.vidaMax
			h.mana = P.st.manaMax
			hud.aviso(subiu)
			fx.subir_nivel(heroi)
		return
	if hab is Dictionary:
		var chefe: float = 0.5 if e.tipo in CHEFES else 1.0
		if hab.has("lento"): # no chefe lentidão e Quebrado valem metade
			e.lento = tempo + hab.lento.dur
			e.lento_k = hab.lento.k * chefe
		if hab.has("vulneravel"):
			e.vuln = tempo + hab.vulneravel.dur
			e.vuln_k = hab.vulneravel.k * chefe
		for k in ["atordoa", "congela"]:
			if hab.has(k) and not (k == "atordoa" and hab.get("tipo") == "esmagar" and e.tipo in CHEFES):
				e.parado = max(e.parado, tempo + hab[k] * chefe)
				e.golpe = -1.0
				fx.status(e.no, k, hab[k] * chefe)
				if k == "congela":
					e.anim.speed_scale = 0.0
	if e.parado > tempo or firme: # atordoado, congelado ou firme: não para o que está fazendo
		return
	e.golpe = -1.0 # apanhou no meio do preparo: o golpe dele foi cortado
	e.estado = "apanhar"
	e.t = 0.45
	e.anim.play("apanhar", 0.05, 1.6)

# ---------- peso do golpe: congelada, tremida, flash, som e vibração ----------
# Golpe que acertou (uma vez por quadro, mesmo pegando vários inimigos). forte = último do combo ou skill.
var _impacto_t := -9.0
# tiro_basico: a Faísca do cajado acertou. O herói continua andando enquanto atira, então aqui NÃO congela o jogo
# nem treme a câmera (André 2026-11-03: "correndo e trava, parece lag"); fica o som, o flash, o número e um toque leve.
const SOM_ACERTO_MAGIA := false # false = magia acerta sem o som genérico de golpe (teste do André 2026-11-08)
const SOM_MORTE_MOB := false # false = monstro morre sem o som "morte" (estalo seco). Para voltar, true
# Sons novos da espada (André 2026-11-12: "som das skills estão péssimos"): vento do corte (esp_vento), lâmina acertando
# (esp_corte) e um som por skill (golpes.gd). false = volta o vento sintetizado, o soco e o corte antigos (continuam na pasta).
const SOM_ESPADA_NOVO := true
var _faisca_t := -9.0 # último acerto da Faísca: a confirmação do servidor não toca outro golpe por cima
func impacto_golpe(pos: Vector3, forte: bool, crit: bool, lamina: bool, tiro_basico := false) -> void:
	if _impacto_quadro == Engine.get_process_frames():
		return
	_impacto_quadro = Engine.get_process_frames()
	_impacto_t = tempo
	var pesado := forte or crit
	if tiro_basico:
		# o som do acerto da Faísca é o impacto de fogo (faisca_acerto, efeitos.gd); o "acerto" genérico tapava ele (André 2026-11-07)
		_faisca_t = tempo
		vibrar(18 if pesado else 12)
		return
	cam.tremer(TREME_FORTE if pesado else TREME)
	# teste do André (2026-11-08): skills de mago sem o "acerto" genérico ("saco duro batendo"); ficam os sons próprios
	# de cada magia (explosão, gelo, raio...). Para voltar como era, troque SOM_ACERTO_MAGIA para true.
	var esp_novo: bool = SOM_ESPADA_NOVO and h.modo == "Espada" and sons.tem("esp_corte")
	if esp_novo: # lâmina acertando: 'tchak' + baque + brilho, um som só (sons/esp_corte*, André 2026-11-12)
		sons.tocar("esp_corte_forte" if pesado else "esp_corte", -1.0 if pesado else -2.5, 0.07, pos)
	elif SOM_ACERTO_MAGIA or h.modo != "Magia":
		sons.tocar("acerto_forte" if pesado else "acerto", -1.0 if pesado else -3.0, 0.1, pos)
	if lamina:
		if not esp_novo:
			sons.tocar("corte", -7.0, 0.1, pos)
		# faíscas do corte no ponto do golpe
		var p := pos + Vector3(0, 1.05, 0) - frente() * 0.25
		fx.surto(p.x, p.y, p.z, 14 if pesado else 9, "ffffff", "ffd27a", 6.0 if pesado else 4.5, 0.08)
		fx.marca_corte(p, heroi.rotation.y, pesado)
	vibrar(40 if pesado else 22)

# a Faísca (ataque básico do cajado) é tiro de longe feito andando: o acerto dela não congela o jogo
func tiro_basico(hab) -> bool:
	return hab is Dictionary and str(hab.get("tipo", "")) == "basicoMagia"

# André 2026-11-23 ("apaga esse slow motion completamente, tanto da esquiva quanto dos golpes"): o jogo não para nem
# desacelera o tempo em lugar nenhum. Saíram a congelada do golpe (hitstop), a câmera lenta da esquiva, a do último
# monstro e a da própria morte. Ficam o tranco da câmera, o flash, o som e a vibração.

# folhagem entre a câmera e o peito do herói (cápsula de 0,8 m) fica transparente: alfa 0,25 em 0,15 s,
# volta em 0,4 s. Os troncos são outra malha e continuam sólidos. (direção de arte, pacote A)
const FOLHA_RAIO := 0.8
const FOLHA_ALFA := 0.25
const TRONCO_PERTO := 1.1 # m: tronco a menos disso da câmera (do lado, tapando meia tela) também apaga
# troncos das árvores (opacos, finos e altos, em cima de uma árvore do mapa): entram no mesmo apagar das copas,
# assim a câmera não fica atrás de um tronco sem precisar chegar perto (o André não quer a câmera colando no herói)
var _n_troncos := 0
func achar_troncos(raiz: Node) -> void:
	var arv: Array = []
	for a in mundo.get("coletaveis", []):
		if str(a.tipo) == "arvore" and str(a.id).begins_with("a"): # as da mata (m0...) são MultiMesh: têm o apagar delas
			arv.append(Vector2(float(a.x), float(a.z)))
	for mi in raiz.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null or mi.mesh.get_surface_count() == 0:
			continue
		var m0 = mi.mesh.surface_get_material(0)
		if not (m0 is BaseMaterial3D) or m0.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
			continue
		var bb: AABB = mi.global_transform * mi.mesh.get_aabb()
		if bb.size.y < 2.0 or bb.size.y > 9.0 or bb.size.x > 6.0 or bb.size.z > 6.0: # tronco com os galhos
			continue
		var c := Vector2(bb.get_center().x, bb.get_center().z)
		for a in arv:
			if c.distance_to(a) < 1.6:
				folhas.append([mi, null, 0.0, true])
				_n_troncos += 1
				break

func folhagem_na_frente(dt: float) -> void:
	if camera == null or heroi == null:
		return
	var tf := Time.get_ticks_usec()
	copas_da_mata_na_frente(dt)
	tf = _parte("f:mata", tf) # registro do quadro lento (2026-11-14: m:folhagem 70 a 98 ms quase todo segundo no campo)
	var a: Vector3 = camera.global_position
	var b: Vector3 = heroi.global_position + Vector3(0, 1.2, 0)
	var cand := _folhas_perto(a, b)
	tf = _parte("f:grade", tf)
	for f in cand:
		if not is_instance_valid(f[0]): # (Godot 4.7) olhar antes de pôr na variável com tipo: nó já apagado dá erro
			continue
		var mi: MeshInstance3D = f[0]
		if f[1] == null:
			f[1] = (mi.global_transform * mi.mesh.get_aabb()).grow(FOLHA_RAIO)
		var tapa: bool = f[1].intersects_segment(a, b) != null
		if not tapa and f.size() > 3: # tronco colado na câmera, de lado
			var bb: AABB = f[1]
			var cxz := Vector2(bb.get_center().x, bb.get_center().z)
			tapa = cxz.distance_to(Vector2(a.x, a.z)) < TRONCO_PERTO + FOLHA_RAIO and (Vector3(cxz.x, a.y, cxz.y) - a).dot(b - a) > 0.0
		var quer: float = (1.0 - FOLHA_ALFA) if tapa else 0.0
		var atual: float = f[2] if f.size() > 2 else 0.0
		if atual == quer:
			continue
		atual = move_toward(atual, quer, dt * (1.0 - FOLHA_ALFA) / (0.15 if tapa else 0.4))
		if f.size() < 3:
			f.append(atual)
		f[2] = atual
		# alfa de verdade (sem o pontilhado do dither): cópia do material só enquanto a copa está apagando
		if atual > 0.0:
			if mi.material_override == null:
				# a cópia fica guardada na copa (meta): apagar e soltar a cópia toda vez fazia a placa montar o shader de
				# novo na próxima vez (nenhum material usava mais aquela combinação)
				var mt = mi.get_meta("copia_alfa") if mi.has_meta("copia_alfa") else null
				if mt == null:
					var base: BaseMaterial3D = mi.mesh.surface_get_material(0)
					mt = base.duplicate()
					mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
					mt.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_DISABLED
					mi.set_meta("copia_alfa", mt)
				mi.material_override = mt
			var cor: Color = mi.mesh.surface_get_material(0).albedo_color
			mi.material_override.albedo_color = Color(cor, cor.a * (1.0 - atual))
		else:
			mi.material_override = null
	_folhas_vivas.clear() # as que ficaram apagadas (ou voltando) são conferidas no próximo quadro mesmo longe da linha
	for f in cand:
		if f.size() > 2 and float(f[2]) > 0.0 and is_instance_valid(f[0]):
			_folhas_vivas.append(f)
	_parte("f:copas", tf)

# FPS (varredura 2026-11-12, preset Alta): a conta acima passava por todas as copas e troncos da vila e do mapa todo
# quadro. Agora uma grade de FOLHA_G m diz quais estão perto da linha câmera-herói; só elas (e as que ainda estão
# apagadas) entram. Mesmo resultado: as de fora nem tocavam a linha e já estavam inteiras. A grade é refeita quando a
# lista folhas muda de tamanho (só cresce na montagem e só diminui quando um pedaço do cenário sai).
const FOLHA_G := 8.0
var _folhas_grade := {}
var _folhas_n := -1
var _folhas_vivas: Array = []
func _folhas_perto(a: Vector3, b: Vector3) -> Array:
	if folhas.size() != _folhas_n:
		_folhas_n = folhas.size()
		_folhas_grade.clear()
		_folhas_vivas.clear()
		for f in folhas:
			if not is_instance_valid(f[0]):
				continue
			var mi: MeshInstance3D = f[0]
			if f[1] == null:
				f[1] = (mi.global_transform * mi.mesh.get_aabb()).grow(FOLHA_RAIO)
			if f.size() > 2 and float(f[2]) > 0.0: # apagada agora: volta mesmo se a linha já estiver longe
				_folhas_vivas.append(f)
			var bb: AABB = f[1]
			for i in range(floori(bb.position.x / FOLHA_G), floori(bb.end.x / FOLHA_G) + 1):
				for j in range(floori(bb.position.z / FOLHA_G), floori(bb.end.z / FOLHA_G) + 1):
					var k := i * 100003 + j
					if not _folhas_grade.has(k):
						_folhas_grade[k] = []
					_folhas_grade[k].append(f)
	var folga: float = TRONCO_PERTO + FOLHA_RAIO + 0.5 # o tronco colado na câmera, de lado, também conta
	var x0: float = minf(a.x, b.x) - folga
	var x1: float = maxf(a.x, b.x) + folga
	var z0: float = minf(a.z, b.z) - folga
	var z1: float = maxf(a.z, b.z) + folga
	var vistos := {}
	var r: Array = []
	for f in _folhas_vivas:
		if is_instance_valid(f[0]):
			vistos[f[0].get_instance_id() * 2 + int(f.size() > 3)] = true
			r.append(f)
	# FPS parte 44 (Poco, app 4954: f:grade de 1,7 a 6,7 ms por quadro durante uns 3 minutos, com a câmera longe do
	# herói, olhando um recruta pelo "Ver"): a conta passava por todas as casas da caixa câmera-herói, e com a câmera a
	# 1 km do herói são milhares de casas (no PC: 10 µs a 5 m, 112 µs a 300 m, 424 µs a 600 m). Agora, coluna por coluna
	# da grade, só as casas perto do pedaço da linha que passa naquela coluna (com a mesma folga), dentro da caixa de
	# antes. Mesmo resultado: a copa que a linha corta está na casa de um ponto da linha, o tronco colado na câmera
	# (menos de TRONCO_PERTO + FOLHA_RAIO) está numa casa a menos da folga da câmera, e as casas que ficaram de fora só
	# têm folhas que não mudam (não tapam e já estão inteiras; as que estão apagando ou voltando vêm de _folhas_vivas).
	var dx: float = b.x - a.x
	var dz: float = b.z - a.z
	for i in range(floori(x0 / FOLHA_G), floori(x1 / FOLHA_G) + 1):
		var zi0 := z0
		var zi1 := z1
		if absf(dx) > 0.001: # linha quase em pé no eixo z: a coluna é a caixa inteira, como antes
			var t0: float = (i * FOLHA_G - folga - a.x) / dx
			var t1: float = ((i + 1) * FOLHA_G + folga - a.x) / dx
			if t0 > t1:
				var tt := t0
				t0 = t1
				t1 = tt
			t0 = maxf(t0, 0.0)
			t1 = minf(t1, 1.0)
			if t0 > t1:
				continue
			var za: float = a.z + dz * t0
			var zb: float = a.z + dz * t1
			zi0 = maxf(minf(za, zb) - folga, z0)
			zi1 = minf(maxf(za, zb) + folga, z1)
		for j in range(floori(zi0 / FOLHA_G), floori(zi1 / FOLHA_G) + 1):
			for f in _folhas_grade.get(i * 100003 + j, _FOLHAS_NADA):
				if not is_instance_valid(f[0]):
					continue
				var id: int = f[0].get_instance_id() * 2 + int(f.size() > 3) # a mesma malha pode ser copa e tronco
				if not vistos.has(id):
					vistos[id] = true
					r.append(f)
	return r
const _FOLHAS_NADA := [] # casa vazia da grade (sem montar uma lista nova a cada casa olhada)

# crawl: liga por cima do nado do Mixamo quando o herói nada de verdade (boiando parado fica o Treading Water)
func _passo_crawl(dt: float) -> void:
	if heroi_esq == null:
		return
	# nado do ActorCore (anim_heroi.gd NADO_AC): as animações já fazem tudo; a braçada em código fica desligada
	if heroi_anim != null and heroi_anim.tem_nado_ac:
		heroi_anim.fundo = smoothstep(0.25, 0.55, float(mov.mergulho))
		var mg: float = float(mov.mergulho)
		heroi_anim.descendo = float(mov.mergulho_dir) > 0.0 and mg > heroi_anim.mergulho_ant + 0.0005 # só enquanto desce mesmo
		heroi_anim.mergulho_ant = mg
		if crawl != null and is_instance_valid(crawl):
			crawl.peso = 0.0
		return
	if crawl == null or not is_instance_valid(crawl) or crawl.get_parent() != heroi_esq:
		if not _nadando:
			return
		if crawl != null and is_instance_valid(crawl):
			crawl.queue_free()
		crawl = NadoCrawl.new()
		heroi_esq.add_child(crawl) # por último: depois da animação e da inclinação
		crawl.preparar(heroi_esq)
	# debaixo d'água volta o nado de peito do Mixamo (André 2026-11-15: "por baixo d'água é o sapinho, por cima o crawl")
	var fundo: float = smoothstep(0.25, 0.55, float(mov.mergulho))
	crawl.peso = float(heroi_anim._nado) if _nadando else move_toward(crawl.peso, 0.0, dt * 4.0)
	crawl.boia = 1.0 - float(heroi_anim._nada) # parado na água: braços abertos varrendo e pernas pedalando
	crawl.fase_boia += dt * 0.5
	crawl.sapo = fundo
	crawl.fase_sapo += dt * float(heroi_anim.voltas_nado) * 2.0 # de peito (mais lento: a água segura, André 2026-11-15): uma braçada por ciclo, com o deslize
	crawl.fase += dt * float(heroi_anim.voltas_nado) * 1.05 # (mais lento, André 2026-11-15) 2 braçadas por ciclo; agua_fx conta 3 por volta
	crawl.frente = Vector3(sin(mov.ry), 0, cos(mov.ry))

# Mata (direção de arte): árvore a menos de 2,5 m da câmera, ou com a copa entre a câmera e o herói, some INTEIRA
# (tronco, galhos e copa) num fade de 0,15 s, sem pontilhado: a cópia dela no MultiMesh encolhe para zero e no lugar
# entra uma cópia solta com alfa de verdade, que apaga; quando sai da frente, a cópia volta e a do MultiMesh também.
func copas_da_mata_na_frente(dt := 0.016) -> void:
	if arvores_mata.is_empty():
		return
	var a: Vector3 = camera.global_position
	var b: Vector3 = heroi.global_position + Vector3(0, 1.2, 0)
	var vistas := {}
	for p in [a, (a + b) * 0.5, b]:
		for k in mov.perto_na_mata(p.x, p.z):
			vistas[Vector2(k.x, k.z)] = true
	var tapam := {}
	for pos in vistas:
		var c = arvores_mata.get(pos)
		if c == null or c.get("caida", false): # derrubada (queda_arvore.gd): ela mesma cuida da cópia e de crescer de novo
			continue
		var s: float = c.s
		var perto_cam: bool = Vector2(a.x, a.z).distance_to(pos) < 2.5 + 0.32 * s
		var centro := Vector3(pos.x, 3.6 * s, pos.y)
		var na_frente: bool = Geometry3D.get_closest_point_to_segment(centro, a, b).distance_to(centro) < 2.7 * s
		var tronco: bool = Geometry3D.get_closest_point_to_segment(Vector3(pos.x, min(a.y, 2.0), pos.y), a, b).distance_to(Vector3(pos.x, min(a.y, 2.0), pos.y)) < 0.5 * s + 0.3
		if perto_cam or na_frente or tronco:
			tapam[pos] = true
	for pos in tapam:
		if not _sumindo.has(pos):
			_sumir_arvore(pos)
		_sumindo[pos].quer = 1.0
	for pos in _sumindo.keys():
		var f: Dictionary = _sumindo[pos]
		if not tapam.has(pos):
			f.quer = 0.0
		f.k = move_toward(f.k, f.quer, dt / MATA_FADE)
		for m in f.mats:
			m.albedo_color.a = (1.0 - f.k) * float(m.get_meta("alfa", 1.0))
		if f.k <= 0.0 and f.quer == 0.0:
			_voltar_arvore(pos)

var _mats_mata_livres := {} # "tronco_3" -> cópias com alfa que sobraram (até 8 por tipo)
func _sumir_arvore(pos: Vector2) -> void:
	var c: Dictionary = arvores_mata[pos]
	var no := Node3D.new()
	no.transform = c.t
	add_child(no)
	var mats: Array = []
	for parte in ["tronco", "copa"]:
		if not c.has(parte):
			continue
		var mesh: Mesh = _malhas_mata.get("%s_%d" % [parte, c.v])
		var mi := MeshInstance3D.new()
		mi.mesh = mesh
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		# cópia com alfa de verdade, reaproveitada de uma árvore que já voltou (_voltar_arvore guarda): soltar a cópia
		# fazia a placa montar o shader de novo na próxima árvore (conselho 2026-11-14)
		var chave := "%s_%d" % [parte, c.v]
		var livres: Array = _mats_mata_livres.get(chave, [])
		var mt: BaseMaterial3D
		if livres.is_empty():
			mt = (mesh.surface_get_material(0) as BaseMaterial3D).duplicate()
			mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
			mt.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_DISABLED
			mt.set_meta("cor0", mt.albedo_color)
			mt.set_meta("chave", chave)
		else:
			mt = livres.pop_back()
		mt.albedo_color = mt.get_meta("cor0")
		if parte == "copa":
			mt.albedo_color = mt.albedo_color * c.copa[2]
		mt.set_meta("alfa", mt.albedo_color.a)
		mi.material_override = mt
		mats.append(mt)
		no.add_child(mi)
		var mm: MultiMesh = c[parte][0]
		mm.set_instance_transform(c[parte][1], Transform3D(Basis().scaled(Vector3.ZERO), c.t.origin))
	_sumindo[pos] = {"no": no, "k": 0.0, "quer": 1.0, "mats": mats}

# atrás da capa (aquecer.gd, 2026-11-26: registro do Poco, 1ª árvore que apagava na frente da câmera = f:mata 82 ms):
# uma cópia com alfa de cada tronco e copa é desenhada uma vez escondida e fica no estoque (_mats_mata_livres), então a
# primeira árvore que some no jogo já sai sem montar shader
func aquecer_mata(pai: Node3D) -> void:
	for chave in _malhas_mata:
		var mesh: Mesh = _malhas_mata[chave]
		if mesh == null or mesh.get_surface_count() == 0 or not (mesh.surface_get_material(0) is BaseMaterial3D):
			continue
		var l: Array = _mats_mata_livres.get(chave, [])
		if not l.is_empty():
			continue
		var mt: BaseMaterial3D = (mesh.surface_get_material(0) as BaseMaterial3D).duplicate()
		mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
		mt.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_DISABLED
		mt.set_meta("cor0", mt.albedo_color)
		mt.set_meta("chave", chave)
		var mi := MeshInstance3D.new()
		mi.mesh = mesh
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.material_override = mt
		pai.add_child(mi)
		l.append(mt)
		_mats_mata_livres[chave] = l

func _voltar_arvore(pos: Vector2) -> void:
	var c: Dictionary = arvores_mata[pos]
	for parte in ["tronco", "copa"]:
		if c.has(parte):
			c[parte][0].set_instance_transform(c[parte][1], c.t)
	for mt in _sumindo[pos].mats: # a cópia volta para o estoque (a próxima árvore usa sem montar shader)
		var l: Array = _mats_mata_livres.get(mt.get_meta("chave"), [])
		if l.size() < 8:
			l.append(mt)
		_mats_mata_livres[mt.get_meta("chave")] = l
	_sumindo[pos].no.queue_free()
	_sumindo.erase(pos)

func vibrar(ms: int) -> void:
	if OS.has_feature("mobile") and vibracao:
		Input.vibrate_handheld(ms)

# inimigo pisca branco por um instante quando apanha (direção de arte: no máximo 55% para branco, 0,06 s; era 85% e 0,11 s)
const FLASH_DUR := 0.06
const FLASH_MAX := 0.55
func piscar(no: Node3D) -> void:
	if not is_instance_valid(no):
		return
	var f = _flash.get(no)
	if f == null:
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color = Color(1, 1, 1, 0)
		mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		var malhas := []
		for mi in no.find_children("*", "MeshInstance3D", true, false):
			if not (mi.mesh is QuadMesh): # o corpo, não a barra de vida
				malhas.append(mi)
		f = {"mat": mat, "t": 0.0, "malhas": malhas}
		if _flash.size() >= _flash_poda:
			for k in _flash.keys():
				if not is_instance_valid(k):
					_flash.erase(k)
			_flash_poda = maxi(64, _flash.size() * 2)
		_flash[no] = f
	f.t = FLASH_DUR
	_flash_vivos[no] = f
	for mi in f.malhas:
		mi.material_overlay = f.mat

func _flash_passo(dt: float) -> void:
	if _flash_vivos.is_empty():
		return
	for no in _flash_vivos.keys():
		var f: Dictionary = _flash_vivos[no]
		if f.t <= 0.0:
			_flash_vivos.erase(no)
			continue
		f.t -= dt
		f.mat.albedo_color.a = clamp(f.t / FLASH_DUR, 0.0, 1.0) * FLASH_MAX
		if f.t <= 0.0:
			_flash_vivos.erase(no)
			for mi in f.malhas:
				if is_instance_valid(mi): # congelado: volta para o gelo, não limpa
					mi.material_overlay = mi.get_meta("overlay_base") if mi.has_meta("overlay_base") else null

func dano_area(pos: Vector3, raio: float, dmg: float, hab = null) -> void:
	var magia: bool = hab is Dictionary and str(hab.get("tipo", "")) in VISAO_TIPOS # magia de área não passa por pedra nem casa
	for e in inimigos.duplicate():
		if e.estado != "morto" and Vector2(e.no.position.x - pos.x, e.no.position.z - pos.z).length() < raio and (not magia or visao_livre(Vector3(pos.x, e.no.position.y, pos.z), e.no.position)):
			ferir(e, dmg, pos, hab)

func dano_arco(alcance: float, arco: float, dmg: float, hab = null) -> Array:
	var frente := frente()
	var acertou := []
	for e in inimigos.duplicate():
		if e.estado == "morto":
			continue
		var d: Vector3 = e.no.position - heroi.position
		if abs(d.y) > 1.6: # em cima da pedra o golpe não alcança quem está embaixo
			continue
		d.y = 0
		if d.length() < alcance + 0.4 and (d.length() < 0.6 or frente.angle_to(d) < arco * 0.5):
			acertou.append(e.no.position)
			ferir(e, dmg, heroi.position, hab)
	return acertou

func virar_para_inimigo() -> void:
	var e = mais_perto(heroi.position, 8.0)
	if e:
		var d: Vector3 = e.no.position - heroi.position
		mov.mirar(atan2(d.x, d.z))

# para onde o herói está virado (ou virando: o golpe já mira no alvo enquanto o corpo gira)
func frente() -> Vector3:
	var r: float = mov.direcao()
	return Vector3(sin(r), 0, cos(r))

func ponto_mao() -> Vector3:
	return heroi_esq.global_transform * heroi_esq.get_bone_global_pose(mao_direita).origin

# mão esquerda (a Faísca alterna as mãos; a Bola de Fogo junta as duas)
func ponto_mao_esq() -> Vector3:
	if mao_esquerda < 0:
		return ponto_mao()
	return heroi_esq.global_transform * heroi_esq.get_bone_global_pose(mao_esquerda).origin

func comecar(nome: String, ts: float, hits: Array, ao_acertar: Callable, extra := {}) -> void:
	mov.fechar_planador() # golpe ou skill no ar fecha as Asas de Brasa
	var dur: float = heroi_anim.get_animation(nome).length / ts
	heroi_anim.play(nome, extra.get("fade", 0.08), ts)
	acao = {"nome": nome, "t": 0.0, "dur": dur, "hits": hits.duplicate(), "feitos": 0, "fn": ao_acertar}
	acao.merge(extra)

func on() -> bool:
	return online != null and online.ligado

func rede(tipo: String, dados = null) -> void:
	if on():
		online.enviar(tipo, dados)

func pode_agir() -> bool:
	return h.morto <= 0.0 and acao.is_empty() and mov.esc == null

var _lupa_zoom := "zoom_longe" # ícone do atalho do zoom agora (troca só quando muda)

# Botão apertado. Se não dá para fazer agora (golpe ainda no fim, no ar, recarga quase acabando), o botão fica
# guardado um instante (fila) e sai assim que der: o combo e as skills emendam sem perder toque.
func usar(qual: String) -> void:
	if qual == "voz": # microfone do comando de voz (voz.gd): só escuta, não para golpe, coleta nem viagem
		if voz:
			voz.tocar()
		return
	if qual == "zoom": # atalho do zoom (2026-11-12): só a câmera; não para golpe, coleta, volta nem fila
		cam.zoom_maximo()
		return
	if qual == "trocar_alvo": # botão Trocar alvo (2026-11-23): só escolhe o alvo; não para golpe, coleta nem volta
		trocar_alvo()
		return
	if h.morto > 0.0:
		return
	if qual == "travar": # cadeado (André 2026-12-08): anda ou navega sozinho em linha reta; o joystick destrava
		alternar_trava()
		return
	if boss_mundo.preso() and (qual in ["basico", "cura", "dash", "rolar", "pular", "montar", "disparada", "coletar"] or qual.begins_with("hab")):
		return # atordoado por skill de boss: só poção
	if qual in ["pocao", "pocao_mana"]: # botões de poção da HUD (2026-11-07): não param coleta, volta nem golpe
		beber_pocao(qual)
		return
	if trabalho.coletando != null and not qual in ["coletar", "menu", "troca", "falar", "construir", "lote", "bancada", "bau", "forno", "encher"]:
		trabalho.parar(true) # qualquer ação para a coleta
	if pesca != null and pesca.ativo() and not qual in ["pescar", "menu", "troca", "falar", "encher"]:
		pesca.recolher() # Quimera: bater, pular, dash, rolar ou montar recolhe a linha
	if qual == "pescar": # beira de um lago com a vara (pesca.gd): lança, puxa no "!" e toca rápido na briga
		pesca.tocar()
		return
	if qual == "veiculo": # FASE 1 (transporte.gd): dirigir, descer, abrir o carrinho ou o navio, pôr o barquinho na água
		transporte.usar_botao()
		return
	if qual == "pegar_pack":
		transporte.pegar_pack()
		return
	if qual == "remover_arvore": # muda ou jovem ao lado (plantio.gd): o aviso e o pedido (André 2026-12-26)
		plantio.pedir_remover()
		return
	if qual == "destravar": # navio mercante ou carrinho travado: reaparece no lugar livre mais perto (André 2026-12-17)
		transporte.usar_destravar()
		return
	if qual == "atracar": # no leme perto do cais: o navio vai sozinho e encosta (André 2026-12-07)
		transporte.usar_atracar()
		return
	# dirigindo não dá para lutar, pular, rolar, montar nem coletar (Quimera)
	if not mov.veiculo.is_empty() and (qual in ["basico", "cura", "dash", "rolar", "pular", "coletar", "montar", "disparada"] or qual.begins_with("hab")):
		hud.aviso("Desça primeiro")
		return
	if volta.ativo() and not qual in ["menu", "troca", "loja", "forja", "resetar", "falar"]:
		volta.cancelar() # atacar, pular, dash, coletar: a volta para a vila para
	if qual in ["afundar", "subir"]: # mergulho: quem age é o botão seguro (_process)
		return
	# nadando não dá para lutar nem coletar (as armas estão nas costas)
	if _nadando and (qual in ["basico", "dash", "rolar", "coletar"] or qual.begins_with("hab")):
		hud.aviso("Nadando não dá")
		return
	# montado: golpe, skill, cura, dash, rolar, pulo e coleta descem do lobo antes (como no servidor: luta a pé)
	if montaria != null and (qual in ["basico", "cura", "dash", "rolar", "pular", "coletar"] or qual.begins_with("hab")):
		montar_lobo(false)
		if qual == "pular":
			return # o pulo só desce do lobo
	if qual in ["pular", "dash", "rolar"]: # pular, dash e rolar cancelam a magia concentrada e cortam o golpe
		if acao.get("canal", false):
			cancelar_canal()
		elif acao.get("basico", false) or (acao.get("cancela", false) and acao.feitos >= acao.hits.size()):
			acao = {} # golpe que já acertou: esquiva na hora
	if _tentar(qual):
		fila = null
	elif not qual in ["troca", "menu", "coletar", "falar", "selo", "disparada", "montar", "construir", "lote", "bancada", "bau", "forno", "cama", "encher", "jantar", "sentar", "entregar", "farm"]:
		fila = {"q": qual, "ate": tempo + (FILA_PULO if qual == "pular" else FILA_TEMPO)}

# 3ª velocidade (André 2026-11-03): o botão liga a corrida que gasta estamina (andar.gd disparada).
# Desliga só tocando de novo ou quando a estamina acaba (trabalho.gd). André 2026-11-13: parar de andar não desliga mais;
# parado com ela ligada não gasta estamina (trabalho.gd só gasta acima do trote).
const GUARDA_DEPOIS := 3.0 # s em guarda depois de golpear o ar (sem acertar ninguém não entra em combate)
var _guarda_ate := 0.0
func ligar_disparada(v: bool) -> void:
	if v and trabalho.sem_folego and montaria == null: # montado quem corre é o lobo
		hud.aviso("Sem fôlego!")
		hud.negar("disparada")
		return
	if v and montaria == null and P.prog.get("pack") is Dictionary: # pack pesa: só anda (André 2026-11-18)
		hud.aviso("Com pack nas costas não dá pra correr")
		hud.negar("disparada")
		return
	mov.disparada = v
	hud.ligar_botao("disparada", v)

# Correr pelo joystick (André 2026-12-23, Configurações > Correr > "Auto run"; o padrão segue o Botão): correr é o
# normal. Empurrou o joystick além de AUTO_CORRE, corre; só a inclinação bem leve, de dentro do anel (hud.gd desenha), anda.
# Acabou a estamina, segue sem correr até o fôlego voltar (trabalho.gd sem_folego) e volta a correr sozinho. Com pack nas
# costas, montado ou no veículo nada muda. O botão de correr some nesse modo (passo do hud).
const AUTO_CORRE := 0.35
func corrida_auto() -> bool:
	return menu_topo != null and menu_topo.corrida_modo == "auto"

func passo_corrida_auto(forca: float) -> void:
	if not corrida_auto() or montaria != null or not mov.veiculo.is_empty():
		return
	var quer: bool = forca >= AUTO_CORRE and not trabalho.sem_folego and not (P.prog.get("pack") is Dictionary)
	if quer != mov.disparada:
		mov.disparada = quer

func passo_disparada(_dt: float, _forca: float) -> void:
	hud.ligar_botao("disparada", mov.disparada) # o botão acompanha quando a disparada desliga sozinha (sem fôlego)

# tenta fazer agora. false = ocupado (vale guardar na fila); true = fez, ou não vai dar mesmo (já avisou)
func _tentar(qual: String) -> bool:
	match qual:
		"disparada":
			ligar_disparada(not mov.disparada)
		"montar": # botão do lobo: sobe (parado ou andando, no chão) ou desce
			if rota and rota.ativo: # no "Ir para": desceu no botão segue a pé; subiu, volta a ir no lobo (rota.gd)
				rota.a_pe = montaria != null
			if montaria != null:
				montar_lobo(false)
			elif nevoa and not nevoa.liberado("lobo", true): # lobo ainda não liberado (nível): nem tenta
				hud.negar("montar")
			elif not tem_cavalo(): # o Estábulo (André 2026-12-19): o cavalo agora se compra (shared/cidade.js comprarCavalo)
				hud.aviso("Você ainda não tem cavalo: compre um no Estábulo de uma cidade")
				hud.negar("montar")
			elif mov.motivo_sem_montaria() != "": # na dungeon, ou pack nas costas: só o carrinho leva (André 2026-11-18 e 2026-12-26; o servidor também nega)
				hud.aviso(mov.motivo_sem_montaria())
				hud.negar("montar")
			elif mov.na_agua() < 1.0: # na água não monta (André 2026-11-27: desce ao encostar na água)
				hud.aviso("Na água não dá pra montar")
				hud.negar("montar")
			elif mov.esc != null or not mov.chao or not acao.is_empty() or mov.arrancada != null:
				hud.negar("montar")
			else:
				if trabalho.coletando != null:
					trabalho.parar(true)
				montar_lobo(true)
		"basico":
			# segura só se o dedo ainda está no botão (um toque que saiu da fila depois de soltar não trava a repetição)
			h.segurando = hud.segurando("basico")
			return basico()
		"troca":
			var outro := "Magia" if h.modo == "Espada" else "Espada"
			if (trabalho != null and trabalho.coletando != null) or (pesca != null and pesca.ativo()):
				h.modo = outro # mãos na ferramenta: as armas seguem nas costas e a nova vem para a mão quando ele parar
			else:
				soltar_ferramenta_mao(false) # a ferramenta que ficou na mão depois do trabalho sai para a arma entrar
				armar(outro)
			rede("modo", h.modo)
			mostrar_build()
			hud.aviso("Modo espada" if h.modo == "Espada" else "Modo magia")
			sons.tocar("sacar", -4.0)
		"cura":
			if h.mana < D.CURA.mana:
				hud.aviso("Mana insuficiente") # André 2026-11-07: antes não dizia nada
				return true
			if recargas.get("cura", 0.0) > FILA_TEMPO:
				return true
			if not pode_agir() or recargas.get("cura", 0.0) > 0.0:
				return false
			h.mana -= D.CURA.mana
			recargas["cura"] = D.CURA.cd
			rede("habilidade", 9)
			fx.conjura(heroi, "cura", heroi_anim.get_animation(D.CURA.anim).length / D.CURA.ts, maos)
			comecar(D.CURA.anim, D.CURA.ts, D.CURA.hits, func(_i):
				# André 2026-11-24: 15% da vida máx. + 3 por Int acima de 3, no mínimo 38 (igual curaDe no servidor)
				var c: int = maxi(int(D.CURA.cura), roundi(D.CURA.cura_vida * float(P.st.vidaMax) + D.CURA.cura_int * maxi(0, int(P.prog.atr.get("int", 3)) - 3)))
				h.vida = min(P.st.vidaMax, h.vida + c)
				fx.cura(heroi)
				fx.numero(heroi.position, c, Color("7dffa0")))
		"pular":
			if not acao.is_empty() and not acao.get("pulo", false):
				return false
			var folego: bool = trabalho.pode(float(trabalho.E.mortal))
			var p: String = mov.pular(folego)
			if p == "planador" or p == "fecha_planador": # no ar depois do pulo duplo: abre (ou fecha) as Asas de Brasa
				acao = {}
				sons.tocar("pano", -4.0 if p == "planador" else -10.0)
				return true
			if p == "":
				if not folego and not mov.chao and mov.pulos == 1:
					hud.aviso("Sem fôlego!")
				return false # no ar sem pulo sobrando: se pousar logo, pula no pouso
			if p == "mortal":
				trabalho.gastar(float(trabalho.E.mortal))
			rede("pular")
			acao = {}
			heroi_anim.play(p, 0.06, 1.2)
			sons.tocar("pano", -8.0)
			if p == "mortal":
				sons.tocar("golpe", -6.0, 0.05, null, 0.7)
		"dash":
			if recargas.get("dash", 0.0) > FILA_TEMPO:
				return true
			if recargas.get("dash", 0.0) > 0.0 or not acao.is_empty() or mov.esc != null:
				return false
			if not trabalho.pode(float(trabalho.E.dash)):
				hud.aviso("Sem fôlego!")
				return true
			var dir := direcao_joystick()
			var na_parede: bool = mov.dash(dir.x, dir.z)
			if mov.esc == null and mov.arrancada == null:
				return true # não deu (já usou o dash no ar)
			recargas["dash"] = D.MOVIMENTO.dash_cd
			trabalho.gastar(float(trabalho.E.dash))
			rede("dash")
			if not na_parede:
				fx.dash(heroi, D.MOVIMENTO.dash_tempo, false)
			heroi.rotation.y = mov.ry
		"rolar":
			if recargas.get("rolar", 0.0) > FILA_TEMPO:
				return true
			if not pode_agir() or recargas.get("rolar", 0.0) > 0.0 or not mov.chao:
				return false
			if not trabalho.gastar(float(trabalho.E.rolar)):
				return true
			recargas["rolar"] = D.HEROI.rolar_cd
			rede("rolar")
			var dir := direcao_joystick()
			if dir.length() > 0.1:
				mov.ry = atan2(dir.x, dir.z)
				mov.ry_mira = null
				heroi.rotation.y = mov.ry
			comecar("rolar", 1.15, [], func(_i): pass, {"anda": 6.0})
			sons.tocar("pano", -4.0)
			sons.tocar("dash", -10.0, 0.1, null, 0.8)
		"menu":
			menu.abrir()
		"falar": # perto de um NPC: abre a janela dele (conversa.gd)
			conversa.tocar_botao()
		"bau_dg": # baú da sala do chefe: o servidor confere a distância e põe o drop na mochila (dg_bau mostra os ícones)
			if on():
				rede("bau_dg")
		"sair_dg": # dentro da dungeon: pergunta antes (André 2026-12-14, menu.perguntar_sair_dg); o "Sair" de lá volta para
			# fora do selo (o servidor confere a luta e a posição)
			if on():
				menu.perguntar_sair_dg(not dg_bau.is_empty())
			else:
				hud.aviso("Sair da dungeon só com o jogo ligado ao servidor")
		"selo": # na porta da Caverna da Montanha ou de uma gruta com dungeon: gasta o passe e o selo abre (caverna.gd; o servidor confere)
			var cs = caverna_do_selo()
			if cs != null:
				menu.perguntar_selo(cs) # janela com nome, nível, texto, baú e passe (André 2026-12-14); o botão dela usa o passe
		"coletar": # veio ou árvore perto: minera ou corta lenha (trabalho.gd)
			trabalho.tocar_botao()
		"bancada": # perto de uma estação do lote (construcao.gd): bancada = Alfaiate; bigorna ou fornalha = Ferreiro
			# André 2026-11-05: um menu só, a aba Criar inteira. 2026-11-07: longe (ou do outro lado da parede) o herói
			# vai andando até a estação, entrando pela porta, e abre quando chega (construcao.gd tocar_estacao)
			construcao.tocar_estacao("bancada")
		"construir": # no meu lote: abre ou fecha o modo construção (construcao.gd)
			construcao.tocar_botao_construir()
		"lote": # perto da placa de um lote à venda: pergunta se quer comprar
			construcao.perguntar_compra()
		"entregar": # perto de uma obra da minha cidade que espera material (construcao.gd _obra_perto)
			construcao.tocar_entregar()
		"farm": # perto de um prédio da minha cidade que farma (construcao.gd _farm_perto): o item e quanto por hora
			construcao.tocar_farm()
		"bau": # perto do meu baú (construcao.gd): abre o baú
			construcao.tocar_estacao("bau") # 2026-11-07: longe ou do lado de fora da parede, anda até ele e abre
		"encher": # perto do poço da vila ou na beira do lago (André 2026-11-07): enche o regador
			construcao.encher_regador()
		"jantar": # perto da Mesa do Clã (jantar.gd, André 2026-11-25): abre a janela do jantar
			jantar.abrir()
		"sentar": # perto de um banco da praça ou de uma mesa da taverna (cidade viva parte 4): senta (o servidor acha o lugar)
			rede("pack", {"acao": "cidadeSentar"})
		"cama": # à noite, perto da minha cama (construcao.gd, dia e noite do Quimera 2026-11-07): anda até ela e dorme
			construcao.tocar_estacao("cama")
		"forno": # a minha fornalha (construcao.gd, 2026-11-07): anda até o lado dela e abre a janela de combustível + material
			construcao.tocar_estacao("forno")
		"estacoes": # no terreno/casa (André 2026-11-07): recolhe ou expande os botões das estações (construcao.gd)
			construcao.alternar_estacoes()
		_:
			if qual.begins_with("hab"):
				return habilidade(int(qual.substr(3)))
	return true

# ---------- skills do Quimera (progresso.gd / shared/progresso.js; cada tipo = uma função do Quimera) ----------
# a barra da arma na mão (Trocar mostra a outra)
func barra_atual() -> Array:
	return P.prog.barras[P.barra_de(h.modo)]

# algum monstro vivo a até r m do herói, na mesma altura (botão Sair da dungeon: a mesma regra do servidor,
# shared/corrida.js sairDungeonPedido; antes o app olhava "em combate" e o servidor outra coisa, e o botão aparecia sem sair)
const SAIR_DG_LIVRE := 10.0
func monstro_perto(r: float) -> bool:
	for e in inimigos_perto:
		if vivo(e) and is_instance_valid(e.no) and absf(e.no.position.y - heroi.position.y) < 4.0 \
				and Vector2(e.no.position.x - heroi.position.x, e.no.position.z - heroi.position.z).length() < r:
			return true
	return false

func vivo(e) -> bool:
	return e is Dictionary and e.estado != "morto"

func virar_para(e) -> void:
	if vivo(e):
		var d: Vector3 = e.no.position - heroi.position
		mov.mirar(atan2(d.x, d.z)) # vira em ~0,1 s (antes estalava na hora)

# toca a animação durando dur segundos; hits em segundos (como as skills do Quimera)
func comecar_q(nome: String, dur: float, hits: Array, ao_acertar: Callable, extra := {}) -> void:
	var fr := []
	for t in hits:
		fr.append(float(t) / dur)
	comecar(nome, heroi_anim.get_animation(nome).length / dur, fr, ao_acertar, extra)

func sem_alvo() -> void:
	if tempo - h.sem_alvo > 1.2:
		h.sem_alvo = tempo
		if h.get("sem_visao", false):
			hud.aviso("Sem visão do alvo")
		else:
			hud.aviso("Longe demais" if mais_perto(heroi.position, 40.0) else "Nenhum inimigo por perto")

# ---------- linha de visão da magia (André 2026-11-21: "as skills de mágico se tiver algum objeto entre o alvo não deve
# ser possível usar... isso não pode no mundo todo"). A mesma conta de Simulacao.visaoLivre (shared/simulacao.js) e os
# números de VISAO (shared/dados.js): pedra, rochedo, casa, muro, pilar, árvore, peça construída e o relevo entre o peito
# de quem solta (a) e o do alvo (b) tapam. Aqui é só para avisar na hora e não gastar a mana; quem decide é o servidor.
const VISAO_TIPOS := ["basicoMagia", "bola", "cadeia", "meteoro", "anel", "gelo", "puxar"]
const VISAO_PEITO := 1.2
func visao_livre(a: Vector3, b: Vector3) -> bool:
	if terreno == null or mov == null:
		return true
	var ay := a.y + VISAO_PEITO
	var by := b.y + VISAO_PEITO
	var dx := b.x - a.x
	var dz := b.z - a.z
	var l2 := dx * dx + dz * dz
	var l := sqrt(l2)
	if l < 1.0:
		return true # colado no alvo
	var ponta: float = min(0.5, l / 4.0)
	var s := 0.0
	while s <= l + 2.0:
		var t: float = min(1.0, s / l)
		var px := a.x + dx * t
		var pz := a.z + dz * t
		var ci := Vector2i(floori(px / 6.0), floori(pz / 6.0))
		var lista: Array = mov.perto_obstaculos(px, pz) + mov._obst_extras.get(ci, [])
		if fmod(s, 6.0) < 2.0:
			lista += mov.perto_na_mata(px, pz)
		for k in lista:
			if k.has("gente") or k.has("semTopo"):
				continue
			var tk: float = ((float(k.x) - a.x) * dx + (float(k.z) - a.z) * dz) / l2
			if tk <= 0.0 or tk >= 1.0 or tk * l < ponta or tk * l > l - ponta:
				continue
			var r: float = float(k.r)
			if Vector2(a.x + dx * tk - float(k.x), a.z + dz * tk - float(k.z)).length() >= r * 0.85:
				continue
			if Vector2(a.x - float(k.x), a.z - float(k.z)).length() < r or Vector2(b.x - float(k.x), b.z - float(k.z)).length() < r:
				continue # em cima dele
			var y: float = ay + (by - ay) * tk
			if k.has("alto") and y > float(k.alto):
				continue
			if k.has("base") and y < float(k.base) - 2.5:
				continue
			if k.has("veio") and mov.vazios.has(k.veio):
				continue
			return false
		s += 2.0
	var n := ceili(l / 0.4)
	for i in range(1, n):
		var t: float = float(i) / n
		if t * l < ponta or t * l > l - ponta:
			continue
		var y: float = ay + (by - ay) * t
		if terreno.altura(a.x + dx * t, a.z + dz * t, y) > y:
			return false
	return true

# Golpe básico da arma na mão. Não trava: dá para andar enquanto bate (como no Quimera)
func basico() -> bool:
	if acao.get("basico", false) and acao.t >= acao.fim: # o golpe anterior já acabou (só segura a pose): emenda
		acao = {}
	if h.morto > 0.0 or mov.esc != null or not acao.is_empty() or recargas.get("basico", 0.0) > 0.0:
		return false
	h.ultimo_basico = tempo
	if h.modo == "Espada":
		basico_espada()
	else:
		basico_magia()
	return true

# Espada: combo de 4 cortes (0,48 s cada, volta ao 1º depois de 0,8 s sem bater). Alvo longe (até 12 m): corre até ele
func basico_espada() -> void:
	var hab: Dictionary = P.hab_pronta("espada_basico")
	var alvo = mais_perto(heroi.position, hab.alcance)
	var bt = alvo_do_botao() # botão Trocar alvo: vai nele (no alcance bate, até 12 m corre até ele)
	if bt != null:
		var db: float = bt.no.position.distance_to(heroi.position)
		if db <= hab.alcance:
			alvo = bt
		elif db <= hab.persegue:
			h.pend = {"e": bt, "t": 3.0}
			recargas["basico"] = 0.15
			return
	if alvo == null:
		var longe = mais_perto(heroi.position, hab.persegue)
		if longe:
			h.pend = {"e": longe, "t": 3.0}
			recargas["basico"] = 0.15
		else:
			sem_alvo()
			recargas["basico"] = 0.25
		return
	h.pend = null
	virar_para(alvo)
	var i: int = 0 if tempo - h.combo_fim > hab.comboZera else (h.combo + 1) % hab.combo.size()
	passo_golpe(alvo, i == hab.combo.size() - 1)
	h.combo = i
	if expressao:
		expressao.golpeou()
	var g: Dictionary = hab.combo[i]
	var fade: float = 0.14 if i == 0 else 0.05 # 4º -> 1º golpe: a pose muda muito, mistura mais devagar
	h.combo_fim = tempo + g.dur
	recargas["basico"] = max(hab.cd, g.dur) # o 4º golpe é mais longo: o próximo espera ele terminar
	rede("habQ", msg_botao("espada_basico", alvo) if e_botao(alvo) else "espada_basico") # sem o botão: igual antes
	var ultimo: bool = i == hab.combo.size() - 1
	comecar_q(g.anim, g.dur, [g.hit], func(_k):
		h.golpe_forte = ultimo # o último corte do combo pesa mais (congela e treme mais)
		var acertou := dano_arco(hab.alcance, hab.arco, hab.dmg, hab)
		if acertou.is_empty() and vivo(alvo) and alvo.no.position.distance_to(heroi.position) < 3.6:
			ferir(alvo, hab.dmg, heroi.position, hab)
			if on():
				acertou.append(alvo.no.position)
		h.golpe_forte = false
		if not acertou.is_empty() and on(): # online o dano vem do servidor, mas a sensação do corte é na hora
			impacto_golpe(acertou[0], ultimo, false, true)
		acertou.clear(), {"cancela": true, "lamina": true, "alvo": alvo, "basico": true, "fade": fade})
	# André 2026-11-06: andando de lado e batendo, o corpo ficava indo e voltando entre o joystick e o alvo (tremia).
	# Entre um corte e outro ele continua virado para o alvo e anda de lado, como o mago.
	h.mira_espada = alvo
	h.mira_ate = tempo + g.dur + 0.6
	# vento da lâmina um pouco antes do corte
	var vento_t: float = max(0.0, g.hit - 0.12)
	if SOM_ESPADA_NOVO and sons.tem("esp_vento"):
		fx.agenda.append({"t": vento_t, "fn": func(): sons.tocar("esp_vento_forte" if ultimo else "esp_vento", -2.0 if ultimo else -3.5, 0.06)})
	else:
		fx.agenda.append({"t": vento_t, "fn": func(): sons.tocar("golpe", -3.0 if ultimo else -5.0, 0.08, null, 0.85 if ultimo else 1.0)})
	segurar_pose(0.35)

# Alvo travado do mago (André 2026-11-03): o 1º ataque pega o monstro mais perto e daí em diante o alvo
# só troca quando ele toca em outro monstro ou quando o alvo morre (aí volta a pegar o mais perto).
# Antes cada faísca escolhia de novo o mais perto e o alvo pulava sozinho. Devolve o monstro, ou false se o
# travado está vivo mas fora do alcance (continua travado), ou null se não tem ninguém.
const ALVO_SOLTA := 25.0 # travado mais longe que isso (fugiu, voltou para a clareira dele) solta
func alvo_travado(alcance: float):
	h.sem_visao = false
	if not vivo(h.alvo_fixo):
		h.alvo_fixo = null
	if h.alvo_fixo != null:
		var d: float = h.alvo_fixo.no.position.distance_to(heroi.position)
		if d <= alcance:
			if visao_livre(heroi.position, h.alvo_fixo.no.position):
				return h.alvo_fixo
			# travado atrás de pedra, muro ou casa (André 2026-11-21): vai no mais perto que enxerga, sem destravar
			var outro = mais_perto(heroi.position, alcance, true)
			if outro != null:
				return outro
			h.sem_visao = true
			return false
		if d <= ALVO_SOLTA:
			return false
		h.alvo_fixo = null
	var e = mais_perto(heroi.position, alcance, true)
	if e != null:
		h.alvo_fixo = e
	elif mais_perto(heroi.position, alcance) != null:
		h.sem_visao = true # tem alguém no alcance, mas atrás de alguma coisa
		return false
	return e

# toque rápido na tela em cima de um monstro: ele vira o alvo travado (o mais perto do dedo na tela)
func tocou_inimigo(pos: Vector2) -> void:
	if camera == null or h.morto > 0.0 or menu.aberto():
		return
	var achou = null
	var md := 1e9
	for e in inimigos:
		if not vivo(e) or e.get("longe", false) or not e.no.visible:
			continue
		var pe: Vector3 = e.no.position
		if pe.distance_to(heroi.position) > ALVO_SOLTA:
			continue
		var cabeca: Vector3 = pe + Vector3.UP * 1.6 * max(0.5, e.no.scale.y)
		if camera.is_position_behind(pe) or camera.is_position_behind(cabeca):
			continue
		var a: Vector2 = camera.unproject_position(pe)
		var b: Vector2 = camera.unproject_position(cabeca)
		var largura: float = max(40.0, (a.y - b.y) * 0.45) # dedo é grosso: folga para os lados
		if pos.y < b.y - 24.0 or pos.y > a.y + 24.0 or abs(pos.x - lerp(a.x, b.x, 0.5)) > largura:
			continue
		var dt: float = pos.distance_to(a.lerp(b, 0.5))
		if dt < md:
			md = dt
			achou = e
	# carrinho e mercante da outra raça (André 2026-12-07): tocar nele mira (vale também para a espada, como o botão Trocar alvo)
	var veic_tocado := false
	if transporte and on():
		for e in transporte.alvos_veic(heroi.position, ALVO_SOLTA):
			var pe: Vector3 = e.no.position
			var topo: Vector3 = pe + Vector3.UP * (2.2 if str(e.tipo_v) == "c" else 4.0)
			if camera.is_position_behind(pe) or camera.is_position_behind(topo):
				continue
			var a: Vector2 = camera.unproject_position(pe)
			var b: Vector2 = camera.unproject_position(topo)
			var largura: float = max(60.0, (a.y - b.y) * 0.8)
			if pos.y < b.y - 24.0 or pos.y > a.y + 24.0 or abs(pos.x - lerp(a.x, b.x, 0.5)) > largura:
				continue
			var dt: float = pos.distance_to(a.lerp(b, 0.5))
			if dt < md:
				md = dt
				achou = e
				veic_tocado = true
	if achou != null:
		h.alvo_fixo = achou
		if veic_tocado:
			h.alvo_botao = true
			h.pend = null

# índice do monstro (o "v" do servidor) para o servidor mirar no mesmo alvo travado
func indice_inimigo(e) -> int:
	return inimigos.find(e) if vivo(e) else -1

# ---------- botão Trocar alvo (André 2026-11-23) ----------
# Sem tocar nele nada muda: o golpe continua no monstro mais perto até ele morrer (regra do André). Tocando, o alvo
# sai por camadas: 1) jogador ou bot inimigo que te bateu nos últimos 5 s; 2) jogador ou bot inimigo no alcance;
# 3) monstro no alcance; 4) espantalho de treino, só se não houver nada nas outras. Na mesma camada, o mais perto.
# Toques seguidos (até 3 s um do outro) passam para o próximo da lista. A busca roda só no toque, nunca por quadro.
# Quem decide o dano é o servidor (Simulacao.alvoTravado com "b": vale também para a espada).
const TROCA_ALVO_BATEU := 5.0 # s: quem te bateu há menos que isso é a camada 1
const TROCA_ALVO_SEGUIDO := 3.0 # s: toque até isso depois do outro passa para o próximo candidato
var _troca_alvo_t := -99.0

func trocar_alvo() -> void:
	if h.morto > 0.0 or heroi == null:
		return
	var pos: Vector3 = heroi.position
	var alcance: float = float(P.hab_pronta("cajado_basico").alcance) + 0.5 if h.modo == "Magia" else float(P.hab_pronta("espada_basico").persegue)
	var pks: Array = [] # jogadores e bots que dá para ferir agora (duelo, arena, outra raça na guerra)
	var o = duelo.alvo() if duelo else null
	if o != null:
		pks.append(o)
	if arena_pvp:
		pks.append_array(arena_pvp.alvos(pos, ALVO_SOLTA))
	if on():
		pks.append_array(online.pks_perto(pos, ALVO_SOLTA))
		if transporte: # carrinho e mercante da outra raça (transporte.gd alvos_veic), na camada de quem dá para ferir
			pks.append_array(transporte.alvos_veic(pos, ALVO_SOLTA))
	var c1: Array = []
	var c2: Array = []
	var c3: Array = []
	var c4: Array = []
	var vistos := {}
	for e in pks:
		if vistos.has(e.no):
			continue
		vistos[e.no] = true
		var d: float = e.no.position.distance_to(pos)
		var bateu: float = float(online.bateram.get(str(e.get("id", "")), -99.0)) if online else -99.0
		if tempo - bateu <= TROCA_ALVO_BATEU:
			c1.append([d, e])
		elif d <= alcance:
			c2.append([d, e])
	for e in inimigos:
		if not vivo(e) or e.get("longe", false) or not is_instance_valid(e.no) or not e.no.visible:
			continue
		var d: float = e.no.position.distance_to(pos)
		if d <= alcance:
			(c4 if e.get("treino", false) else c3).append([d, e])
	var lista: Array = []
	for c in ([c1, c2, c3] if not (c1.is_empty() and c2.is_empty() and c3.is_empty()) else [c4]):
		c.sort_custom(func(a, b): return a[0] < b[0])
		for par in c:
			lista.append(par[1])
	if lista.is_empty():
		hud.aviso("Nenhum alvo por perto")
		hud.negar("trocar_alvo")
		return
	var i := 0
	var atual = h.alvo_fixo if h.alvo_botao and h.alvo_fixo != null else alvo_atual
	var ja := -1
	for k in lista.size():
		if is_same(lista[k], atual):
			ja = k
	if ja >= 0 and (tempo - _troca_alvo_t <= TROCA_ALVO_SEGUIDO or ja == 0):
		i = (ja + 1) % lista.size() # toque seguido (ou o melhor já é o alvo): o próximo
	_troca_alvo_t = tempo
	h.alvo_fixo = lista[i]
	h.alvo_botao = true
	h.pend = null
	sons.tocar("pano", -10.0)

# o alvo escolhido no botão, se ainda vale (vivo, perto e, se for jogador, ainda inimigo e à vista); senão null
func alvo_do_botao():
	if not h.alvo_botao or not vivo(h.alvo_fixo) or not alvo_pk_ok(h.alvo_fixo):
		return null
	return h.alvo_fixo

func e_botao(alvo) -> bool:
	if alvo is Dictionary and alvo.get("veic", false): # carrinho ou mercante: o servidor só acha pelo id (transporte.gd)
		return true
	return alvo != null and h.alvo_botao and is_same(alvo, h.alvo_fixo)

# o que vai no habQ com o alvo do botão: monstro pelo v, jogador ou bot pelo j; "b" = escolhido no botão
func msg_botao(k: String, alvo) -> Dictionary:
	var msg := {"id": k, "v": indice_inimigo(alvo), "b": true}
	if alvo.get("duelo", false) and alvo.has("id"):
		msg.j = str(alvo.id)
	return msg

# jogador ou bot (duelo, arena, guerra) travado: ainda está no mundo, à vista e não caiu nem entrou na zona segura
func alvo_pk_ok(e) -> bool:
	if not (e is Dictionary) or not e.get("duelo", false) or not e.has("id"):
		return true
	if e.get("veic", false): # carrinho ou mercante mirado: ainda da outra raça, com pack e fora da zona segura
		return transporte != null and transporte.alvo_valido(e)
	if online == null:
		return false
	var o = online.outros.get(str(e.id))
	return o != null and is_instance_valid(o.get("no")) and o.no == e.no and o.no.visible and not o.get("morto_srv", false) and not o.get("prot", false)

# Cajado: faísca de fogo que mira sozinha no alvo travado (alvo_travado; 9 m), alternando as mãos
func basico_magia() -> void:
	var hab: Dictionary = P.hab_pronta("cajado_basico")
	var alvo = alvo_travado(hab.alcance + 0.5)
	if alvo is bool:
		if tempo - h.sem_alvo > 1.2:
			h.sem_alvo = tempo
			hud.aviso("Sem visão do alvo" if h.get("sem_visao", false) else "Alvo longe demais")
		recargas["basico"] = 0.25
		return
	if alvo == null:
		sem_alvo()
		recargas["basico"] = 0.25
		return
	virar_para(alvo)
	h.mao = 1 - h.mao
	var g: Dictionary = hab.combo[h.mao]
	recargas["basico"] = hab.cd
	rede("habQ", msg_botao("cajado_basico", alvo) if e_botao(alvo) else {"id": "cajado_basico", "v": indice_inimigo(alvo)})
	comecar_q(g.anim, g.dur, [g.hit], func(_k): atirar(hab, alvo, hab.alcance + 3.0), {"livre": true, "alvo": alvo, "basico": true})
	heroi_anim.so_tronco = true # andando, as pernas continuam no passo e só os braços atiram
	h.mira_ate = tempo + g.dur + 0.6 # entre um tiro e outro continua virado para o alvo (não fica virando para lá e para cá)
	segurar_pose(0.35)

# Mago atirando a Faísca: o alvo para onde o corpo fica virado (o tiro de agora ou logo depois do último).
# null = anda normal, virando para onde o joystick aponta.
func mira_mago():
	if montaria != null or mov.esc != null:
		return null
	if h.modo == "Espada":
		return mira_espada()
	if h.modo != "Magia":
		return null
	if not acao.is_empty() and acao.get("basico", false) and acao.has("alvo"):
		if vivo(acao.alvo):
			return acao.alvo
		# o alvo morreu no meio do tiro (André 2026-11-04): vira para o mais perto; sem ninguém, cancela a Faísca
		# (antes o último tiro saía no ar, para onde ele corria)
		var novo = novo_alvo_mago()
		if novo != null:
			acao.alvo = novo
			return novo
		if h.modo == "Magia":
			acao = {}
		return null
	if acao.is_empty() and tempo < float(h.mira_ate):
		if vivo(h.alvo_fixo):
			return h.alvo_fixo
		return novo_alvo_mago() # entre um tiro e outro o bicho morreu: já gira para o próximo
	return null

# Espada: virado para o bicho do último corte enquanto ainda está batendo (botão segurado ou golpe logo depois).
# Golpe plantando o pé (não cancelado) já vira sozinho; aqui é o pedaço em que o joystick cortou o resto do golpe.
func mira_espada():
	if not acao.is_empty() or tempo >= float(h.mira_ate) or not vivo(h.mira_espada):
		return null
	var hab: Dictionary = P.hab_pronta("espada_basico")
	if h.mira_espada.no.position.distance_to(heroi.position) > float(hab.alcance) + 3.0:
		return null # foi embora: volta a andar virado para o joystick
	return h.mira_espada

# o próximo alvo do mago quando o travado morre: o mais perto no alcance da Faísca (vira o novo travado)
func novo_alvo_mago():
	var hab: Dictionary = P.hab_pronta("cajado_basico")
	var e = alvo_travado(hab.alcance + 0.5)
	return e if e is Dictionary else null

# o golpe básico fica parado no último quadro mais um pouco: o próximo golpe do combo emenda direto,
# sem voltar para a corrida no meio (era o "pulo" que aparecia no loop do combo)
func segurar_pose(extra: float) -> void:
	var hit_s: float = acao.hits[0] * acao.dur
	acao.fim = acao.dur
	acao.dur += extra
	acao.hits = [hit_s / acao.dur]

func atirar(hab: Dictionary, alvo, alcance: float) -> void:
	var info: Dictionary = hab.proj.duplicate()
	info.cor = Color(info.cor)
	info.hab = hab
	var de := ponto_mao()
	if hab.get("basico", false) and h.mao == 1: # Faísca: a 2ª do combo sai da mão esquerda
		de = ponto_mao_esq()
	elif hab.tipo == "bola": # Bola de Fogo: sai do meio das duas mãos
		de = (ponto_mao() + ponto_mao_esq()) * 0.5
	var dir := frente()
	if hab.get("basico", false) and not vivo(alvo):
		# Faísca com o alvo morto: vai no novo alvo (mira_mago já virou o corpo); sem ninguém, não sai no ar
		alvo = acao.get("alvo") if vivo(acao.get("alvo")) else novo_alvo_mago()
		if alvo == null:
			return
	if vivo(alvo):
		dir = ((alvo.no.position + Vector3(0, 1.0, 0)) - de).normalized()
	fx.projetil(de, dir, info, hab.dmg, alcance)

# o alvo que a skill precisa (igual a Simulacao.alvoHab): sem ninguém no alcance ela nem sai. false = não pode
func alvo_hab(hab: Dictionary):
	var t: String = hab.tipo
	h.sem_visao = false
	var bt = alvo_do_botao() # botão Trocar alvo: as skills de espada vão nele quando ele está no alcance
	if t == "corte" or t == "esmagar":
		if bt != null and bt.no.position.distance_to(heroi.position) <= hab.lunge.r:
			return bt
		return mais_perto(heroi.position, hab.lunge.r)
	if t in ["bola", "cadeia", "meteoro"] and vivo(h.alvo_fixo) and h.alvo_fixo.no.position.distance_to(heroi.position) <= hab.alcance + 0.5 and visao_livre(heroi.position, h.alvo_fixo.no.position):
		return h.alvo_fixo # magia de alvo único vai no alvo travado do mago quando ele está no alcance (e à vista)
	if t == "investida":
		if bt != null and bt.no.position.distance_to(heroi.position) <= hab.alcance + 0.5:
			return bt
		var e = mais_perto(heroi.position, hab.alcance + 0.5)
		return e if e else false
	# magia (André 2026-11-21): só quem ela enxerga; alguém no alcance mas atrás de pedra, muro ou casa = "Sem visão do alvo"
	if t in ["bola", "cadeia", "meteoro", "anel", "gelo", "puxar"]:
		var r: float = hab.area if t in ["anel", "gelo", "puxar"] else hab.alcance + 0.5
		var e = mais_perto(heroi.position, r, true)
		if e == null and mais_perto(heroi.position, r) != null:
			h.sem_visao = true
		return e if e else false
	return null

# Botão i da barra da arma na mão
func habilidade(i: int) -> bool:
	var k = barra_atual()[i]
	if k == null or not P.habs.has(k):
		hud.aviso("Escolha uma skill no menu do personagem")
		return true
	if not P.liberada(k):
		hud.aviso("Libera no nível %d" % int(P.habs[k].libera))
		return true
	if recargas.get(k, 0.0) > FILA_TEMPO:
		return true
	if h.morto > 0.0 or mov.esc != null or not mov.chao or not acao.is_empty() or recargas.get(k, 0.0) > 0.0:
		return false # como no Quimera: não corta uma skill no meio (fica na fila e sai quando a outra acabar)
	var hab: Dictionary = P.hab_pronta(k)
	if h.mana < hab.get("mana", 0):
		hud.aviso("Mana insuficiente")
		hud.negar("hab%d" % i)
		return true
	var alvo = alvo_hab(hab)
	if alvo is bool:
		sem_alvo()
		return true
	h.pend = null
	h.mana -= hab.get("mana", 0)
	virar_para(alvo)
	var dir := direcao_joystick()
	if hab.tipo == "teleporte":
		rede("habQ", {"id": k, "dx": snappedf(dir.x, 0.01), "dz": snappedf(dir.z, 0.01)})
	elif e_botao(alvo): # alvo do botão Trocar alvo: o servidor mira nele (monstro pelo v, jogador pelo j)
		rede("habQ", msg_botao(k, alvo))
	elif hab.tipo in ["bola", "cadeia", "meteoro"] and vivo(alvo):
		rede("habQ", {"id": k, "v": indice_inimigo(alvo)}) # o servidor mira no mesmo alvo
	else:
		rede("habQ", k)
	if hab.has("canal"): # magia concentrada: andar (joystick forte), pular ou dar dash cancela e devolve 70% da mana
		var dur: float = hab.canal / hab.at
		fx.conjura(heroi, P.FX.get(k, "magia"), dur, maos2 if hab.tipo in ["bola", "gelo", "meteoro"] else maos)
		if hab.tipo == "meteoro" and vivo(alvo): # portal no céu em cima do alvo enquanto concentra
			fx.meteoro_portal(alvo.no.position.x, alvo.no.position.z, chao_em(alvo.no.position.x, alvo.no.position.z), dur + float(hab.queda))
		if hab.has("area"): # aviso no chão de onde a magia vai pegar enquanto concentra (Meteoro: em cima do alvo)
			combate.aviso_area(alvo.no if hab.tipo == "meteoro" and vivo(alvo) else heroi, float(hab.area), dur, Color(fx.cor_de(P.FX.get(k, "magia"))[1]))
		comecar_q(hab.anim, dur, [hab.canal], func(_n):
			acao.canal = false
			acao.cancela = true
			recargas[k] = hab.cd
			contar_offline(k)
			soltar(k, hab, alvo if vivo(alvo) else alvo_hab(hab), dir), {"canal": true, "hab": k, "mana": hab.get("mana", 0)})
		return true
	recargas[k] = hab.cd
	contar_offline(k)
	soltar(k, hab, alvo, dir)
	return true

func contar_offline(k: String) -> void:
	if not on():
		var subiu: String = P.contar_uso(k)
		if subiu != "":
			hud.aviso(subiu)

func cancelar_canal(motivo := "Cancelado") -> void:
	if not acao.get("canal", false):
		return
	h.mana = min(P.st.manaMax, h.mana + acao.mana * 0.7)
	acao = {}
	fx.status_fim(heroi)
	fx.cancelar_conjura(heroi)
	combate.aviso_area_fim()
	rede("cancelar")
	hud.aviso(motivo)
	heroi_anim.play("parada" if h.modo == "Magia" else "espada_parada", 0.15)

# cada corte do básico dá meio passo para o alvo (o 4º, um passo inteiro), sem encostar nele
func passo_golpe(alvo, forte: bool) -> void:
	if not vivo(alvo) or h.lunge != null:
		return
	var d: Vector3 = alvo.no.position - heroi.position
	d.y = 0
	var falta: float = d.length() - 1.25
	if falta <= 0.05:
		return
	var t := 0.12
	h.lunge = {"v": d.normalized() * min(falta, 0.8 if forte else 0.4) / t, "t": t, "fantasma": false}

# passo rápido até o inimigo (lunge do Quimera, antes do Corte Duplo e do Golpe Esmagador)
func lunge(alvo, para: float) -> void:
	if not vivo(alvo):
		return
	var d: float = Vector2(alvo.no.position.x - heroi.position.x, alvo.no.position.z - heroi.position.z).length() - para
	if d > 0.3:
		var t: float = min(0.25, 0.05 + d * 0.04)
		h.lunge = {"v": frente() * d / t, "t": t, "fantasma": false}

func soltar(k: String, hab: Dictionary, alvo, dir: Vector3) -> void:
	var p0 := heroi.position
	var fxk: String = P.FX.get(k, "magia")
	match hab.tipo:
		"corte", "esmagar":
			lunge(alvo, hab.lunge.para)
			fx.conjura(heroi, fxk, hab.dur, ponta_espada)
			comecar_q(hab.anim, hab.dur, hab.hits, func(_n):
				var p: Vector3 = heroi.position + frente() * hab.ponto
				dano_area(p, hab.area, hab.dmg, hab)
				fx.explosao_hab(fxk, p.x, p.z, hab.area, heroi.position.y, heroi.rotation.y), {"cancela": true, "lamina": true})
		"giro", "pisao":
			fx.conjura(heroi, fxk, hab.dur, ponta_espada)
			comecar_q(hab.anim, hab.dur, hab.hits, func(_n):
				dano_area(heroi.position, hab.area, hab.dmg, hab)
				fx.explosao_hab(fxk, heroi.position.x, heroi.position.z, hab.area, heroi.position.y), {"cancela": true, "lamina": true})
		"investida": # dash atravessando os inimigos em linha
			var L: float = min(hab.alcance, alvo.no.position.distance_to(p0) + 2.5)
			var f := frente()
			h.lunge = {"v": f * L / hab.dashT, "t": hab.dashT, "fantasma": true}
			fx.dash(heroi, hab.dashT + 0.12, true)
			comecar_q(hab.anim, hab.dur, hab.hits, func(_n):
				var linha := []
				for e in inimigos:
					if e.estado == "morto":
						continue
					var d: Vector3 = e.no.position - p0
					var a: float = d.x * f.x + d.z * f.z
					var lado: float = abs(d.x * f.z - d.z * f.x)
					if a > -0.5 and a < L + 1.0 and lado < hab.largura:
						linha.append([a, e])
				linha.sort_custom(func(x, y): return x[0] < y[0])
				for i in min(linha.size(), int(round(hab.alvos))):
					var e = linha[i][1]
					ferir(e, hab.dmg * pow(hab.cai, i), p0, hab)
					fx.impacto(e.no.position.x, e.no.position.z, heroi.rotation.y, fxk, e.no.position.y), {"lamina": true})
		"bola":
			atirar(hab, alvo, hab.alcance + 6.0)
		"anel":
			mov.vy = 3.2 # pulinho
			mov.chao = false
			dano_area(p0, hab.area, hab.dmg, hab)
			fx.explosao_hab(fxk, p0.x, p0.z, hab.area, p0.y)
		"gelo":
			dano_area(p0, hab.area, hab.dmg, hab)
			fx.explosao_hab(fxk, p0.x, p0.z, hab.area, p0.y)
		"meteoro":
			var c: Vector3 = alvo.no.position if vivo(alvo) else p0 + frente() * 5.0
			fx.meteoro(c.x, c.z, hab.area, hab.queda, chao_em(c.x, c.z), func(_p): dano_area(c, hab.area, hab.dmg, hab))
		"cadeia": # da mão no alvo, depois pula para o mais perto dele (5,5 m)
			var feitos := []
			var de := ponto_mao()
			var e = alvo
			for i in int(round(hab.alvos)):
				if not vivo(e):
					break
				feitos.append(e)
				var n: float = hab.dmg * pow(hab.cai, i)
				var a: Vector3 = de
				var alvo_i = e
				fx.agenda.append({"t": i * 0.08, "fn": func():
					if vivo(alvo_i):
						fx.cadeia(a, alvo_i.no.position + Vector3(0, 1.0, 0))
						ferir(alvo_i, n, a, hab)})
				de = e.no.position + Vector3(0, 1.0, 0)
				var prox = null
				var md: float = hab.pula
				for q in inimigos:
					var dq: float = q.no.position.distance_to(e.no.position)
					if q.estado != "morto" and not feitos.has(q) and dq < md:
						md = dq
						prox = q
				e = prox
		"teleporte":
			teleportar(hab, dir)
		"cura":
			var n: float = min(round(P.st.vidaMax * hab.curaPct), P.st.vidaMax - h.vida)
			h.vida += n
			fx.cura(heroi)
			fx.numero(heroi.position, n, Color("7dffa0"))
			fx.anel(p0.x, p0.z, hab.grupo, "9be08f", 0.9, p0.y)
		"escudo":
			comecar_q(hab.anim, hab.dur, [], func(_n): pass, {"cancela": true})
			h.escudo = float(hab.absorve)
			h.escudo_ate = tempo + float(hab.duracao)
			fx.escudo(heroi, float(hab.duracao))
		"puxar": # puxa para perto (não puxa chefe) e segura um instante; não tira vida
			fx.vortice(p0.x, p0.z, hab.area, p0.y)
			for e in inimigos:
				if e.estado == "morto" or e.tipo in CHEFES:
					continue
				var d: Vector3 = p0 - e.no.position
				d.y = 0
				if d.length() < hab.area:
					e.puxao = d.normalized() * max(0.0, d.length() - 1.6) / 0.3
					e.puxao_t = 0.3
					e.parado = max(e.parado, tempo + hab.atordoa)

# Salto Arcano: some e aparece até 5,5 m (+0,6 por nível) para onde o joystick aponta, parando antes da parede
func teleportar(hab: Dictionary, dir: Vector3) -> void:
	var f := Vector3(dir.x, 0, dir.z).normalized() if dir.length() > 0.15 else frente()
	mov.ry = atan2(f.x, f.z)
	heroi.rotation.y = mov.ry
	var de := heroi.position
	var outros_antes: Array = mov.outros.duplicate()
	mov.outros.clear() # passa por cima de quem estiver no caminho
	for i in int(round(hab.distancia / 0.25)):
		var x0: float = mov.x
		var z0: float = mov.z
		var y0: float = mov.y
		mov.bloqueado = false
		mov.mover(f.x * 0.25, f.z * 0.25)
		if mov.bloqueado or Vector2(mov.x - x0, mov.z - z0).length() < 0.2:
			mov.x = x0
			mov.z = z0
			mov.y = y0
			break
	mov.outros = outros_antes
	heroi.position = mov.posicao()
	fx.teleporte(de, heroi.position)
	heroi.visible = false
	fx.agenda.append({"t": 0.1, "fn": func(): heroi.visible = true})

func maos() -> Array:
	return [ponto_mao()]

# ponta da espada na mão (o brilho do começo das skills de espada, golpes.gd)
func ponta_espada() -> Array:
	if espada and espada.is_inside_tree() and espada.visible:
		return [espada.global_transform * Vector3(0, 0.92, 0)]
	return [ponto_mao()]

func maos2() -> Array:
	return [ponto_mao(), ponto_mao_esq()]

# botões da tela: a barra da arma na mão (skill ainda não liberada aparece apagada)
func mostrar_build() -> void:
	var icones := []
	var travados := []
	for k in barra_atual():
		icones.append(P.ICONE.get(k, "") if k != null else "")
		travados.append(k != null and not P.liberada(k))
	hud.mostrar_build(icones, h.modo, travados)
	# borda de cada botão na cor do elemento da skill
	var barra: Array = barra_atual()
	for i in barra.size():
		var k = barra[i]
		hud.borda("hab%d" % i, Color(fx.cor_de(P.FX.get(k, "magia"))[1]).lightened(0.15) if k != null and P.habs.has(k) else null)

# velocidade da animação de andar/correr para o passo bater com o chão (andar.gd: PASSO_*)
func ritmo(a: String) -> float:
	if a == "corrida":
		return mov.CORRIDA / mov.PASSO_CORRIDA
	if a == "andar":
		return mov.ANDAR / mov.PASSO_ANDAR
	return 1.0

func direcao_joystick() -> Vector3:
	var m: Vector2 = hud.mover
	if construcao and construcao.camera_livre(): # modo construção / compra de terreno: o joystick move a mira, o herói fica
		return Vector3.ZERO
	if m.length() < 0.15:
		if voz and voz.andar != Vector2.ZERO: # andando por voz ("frente", "esquerda"...): como o joystick, câmera parada
			return Vector3(voz.andar.x, 0, voz.andar.y).rotated(Vector3.UP, cam.yaw)
		if transporte and transporte.ida_ativa(): # criando pack com outro nas costas: vai até o carrinho, põe e volta
			return transporte.direcao_ida()
		if conversa and conversa.indo != null: # tocou num NPC longe: vai até ele
			return conversa.direcao_auto()
		if seguir and seguir.direto: # Seguir de barquinho/navio: reto pela água (seguir.gd)
			return seguir.direcao_auto()
		if rota and rota.ativo: # "Ir para" do mapa: vai pela estrada
			return rota.direcao_auto()
		if construcao and construcao.plano and construcao.plano.andando(): # plano da fazenda: vai até o próximo canteiro
			return construcao.plano.direcao_auto()
		if plantio and plantio.andando(): # Fazenda (terreno ou área): vai até o quadrado escolhido (plantio.gd)
			return plantio.direcao_auto()
		return trabalho.direcao_auto() if trabalho else Vector3.ZERO
	return Vector3(m.x, 0, m.y).rotated(Vector3.UP, cam.yaw)

# ---------- quadro a quadro ----------
# tela de aviso da primeira abertura depois do ajuste do motor (ajustar_linhas): o mundo não é montado
func _abrir_de_novo() -> void:
	set_process(false)
	var cl := CanvasLayer.new()
	add_child(cl)
	var fundo := ColorRect.new()
	fundo.color = Color(0.05, 0.06, 0.09)
	fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	cl.add_child(fundo)
	if ResourceLoader.exists("res://ui/abertura_simbolo.png"):
		var capa := TextureRect.new()
		capa.texture = load("res://ui/abertura_simbolo.png")
		capa.set_anchors_preset(Control.PRESET_FULL_RECT)
		capa.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		capa.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		cl.add_child(capa)
	var faixa := ColorRect.new()
	faixa.color = Color(0, 0, 0, 0.55)
	faixa.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	faixa.offset_top = -150
	cl.add_child(faixa)
	var t := Label.new()
	t.text = "Ajuste feito.\nAbra o jogo de novo."
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	t.set_anchors_preset(Control.PRESET_FULL_RECT)
	t.add_theme_font_size_override("font_size", 30)
	t.add_theme_color_override("font_outline_color", Color(0, 0, 0))
	t.add_theme_constant_override("outline_size", 8)
	faixa.add_child(t)
	Grafico.linhas_avisou()
	get_tree().create_timer(4.0).timeout.connect(func(): get_tree().quit())

# app indo para o fundo ou fechando: grava na hora a cópia do progresso que estava esperando
func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		voltar_android()
		return
	if what == NOTIFICATION_APPLICATION_PAUSED:
		preload("res://retomada.gd").pso_olhar(true) # o Android pode matar no fundo: arquivo de pipelines certo já
	if (what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_PREDELETE) and P != null:
		P.guardar_agora()
		if volta:
			volta.guardar(true)

# Botão Voltar do Android (auditoria 2026-11-13): antes fechava o jogo na hora, mesmo com uma janela aberta. Agora fecha
# a janela de cima, como o X dela; sem janela aberta, avisa e só sai com um segundo toque em até VOLTAR_SAIR s.
const VOLTAR_SAIR := 2.5
var _voltar_ms := 0
func voltar_android() -> void:
	if _fechar_de_cima():
		_voltar_ms = 0
		return
	if trabalho and trabalho.preso_na_luta(): # em combate não sai (André 2026-12-24)
		_voltar_ms = 0
		return
	var agora := Time.get_ticks_msec()
	if _voltar_ms > 0 and agora - _voltar_ms < int(VOLTAR_SAIR * 1000.0):
		if P != null:
			P.guardar_agora()
		if volta:
			volta.guardar(true)
		get_tree().quit()
		return
	_voltar_ms = agora
	if hud:
		hud.aviso("Toque Voltar de novo para sair")

# fecha a janela que está por cima (a mesma ordem em que elas se cobrem); false = nenhuma aberta
func _fechar_de_cima() -> bool:
	if criador and criador.aberto():
		return true # o criador tem os botões dele (conta nova não pode sair dele): o Voltar não faz nada
	if reforco and reforco.aberta():
		reforco._fechar()
		return true
	if menu and menu._confirma != null and is_instance_valid(menu._confirma):
		menu.fechar_confirma()
		return true
	if troca and troca.aberto():
		troca.cancelar() # como o X da troca: o servidor desfaz
		return true
	if leilao and leilao.aberto():
		leilao.fechar()
		return true
	if construcao and construcao.painel_bau and construcao.painel_bau.visible:
		construcao.fechar_bau()
		return true
	if construcao and construcao.painel_forno and construcao.painel_forno.visible:
		construcao.fechar_forno()
		return true
	if menu and menu.aberto():
		if menu.janela_aberta():
			menu.fechar_janela()
		elif menu.sel_mochila >= 0 or menu.sel_equip != "":
			menu.fechar_item()
		else:
			menu.fechar()
		return true
	if conversa and conversa.aberto():
		conversa.fechar()
		return true
	if chat and chat.aberto():
		chat.fechar()
		return true
	if menu_topo and menu_topo.aberto():
		menu_topo.fechar()
		return true
	if minimapa and minimapa.aberto:
		minimapa.fechar()
		return true
	if editar_hud and editar_hud.aberto:
		editar_hud.fechar()
		return true
	return false

func _process(dt: float) -> void:
	var t0_main := Time.get_ticks_usec()
	_passo_main(dt)
	ms_main = lerp(ms_main, (Time.get_ticks_usec() - t0_main) / 1000.0, 0.05)

# cada parte passa por _parte (quadro lento: lentidao.gd); tp guarda o fim da parte anterior
func _parte(nome: String, t0_us: int) -> int:
	var agora := Time.get_ticks_usec()
	if lentidao:
		lentidao.soma(nome, agora - t0_us) # média por quadro no resumo de cada minuto (lentidao.gd soma)
		if agora - t0_us >= 1000:
			lentidao.ev(nome, t0_us)
	return agora

func _passo_main(dt: float) -> void:
	var tp := Time.get_ticks_usec()
	if not _a_criar.is_empty():
		criar_aos_poucos()
	tp = _parte("m:criar", tp)
	var t_lod := Time.get_ticks_usec()
	LodMalha.passo() # LOD das malhas montadas no jogo, aos poucos e na linha de fundo
	if lentidao and Time.get_ticks_usec() - t_lod > 1000:
		lentidao.ev("lod", t_lod)
	tp = Time.get_ticks_usec()
	var dt_real: float = dt / max(Engine.time_scale, 0.001)
	tempo += dt
	P.passo(dt_real) # grava a cópia do progresso fora do quadro (progresso.gd)
	tp = _parte("m:progresso", tp)
	volta.passo(dt) # Voltar para a vila (canalização) e o lugar guardado no aparelho
	for k in recargas.keys():
		recargas[k] = max(0.0, recargas[k] - dt)
	tp = _parte("m:volta", tp)
	atualizar_heroi(dt)
	tp = _parte("m:heroi", tp)
	lod_inimigos()
	tp = _parte("m:lod_inimigos", tp)
	if not on() and not coberto(): # sem servidor e com a capa na tela ninguém está jogando: monstro não ataca atrás dela
		atualizar_inimigos(dt)
	tp = _parte("m:inimigos", tp)
	barras_perto()
	tp = _parte("m:barras", tp)
	avisar_zona()
	tp = _parte("m:zona", tp)
	# andando ou correndo de espada na mão (sem golpe nem parede): braço direito segura a lâmina baixa e para trás
	var andando: bool = heroi_anim.current_animation in ["andar", "corrida"] and mov.velocidade() > 0.3
	var quer: float = 1.0 if h.modo == "Espada" and not armas_guardadas and acao.is_empty() and mov.esc == null and andando and h.morto <= 0.0 and not _nadando else 0.0 # nadando os braços são da braçada
	braco.peso = move_toward(braco.peso, quer, dt * 6.0)
	vestir_heroi()
	tp = _parte("m:vestir", tp)
	Armadura.vento(heroi, mov.velocidade() if h.morto <= 0.0 else 0.0, dt)
	_flash_passo(dt_real)
	tp = _parte("m:vento", tp)
	combate.passo(dt_real)
	tp = _parte("m:combate", tp)
	# marca no chão de quem o golpe vai pegar (o mais perto, até 12 m; de cajado, o alvo travado)
	if h.alvo_fixo != null and (not vivo(h.alvo_fixo) or not alvo_pk_ok(h.alvo_fixo) or h.alvo_fixo.no.position.distance_to(heroi.position) > ALVO_SOLTA):
		h.alvo_fixo = null # morreu (ou fugiu longe): o próximo ataque pega o mais perto
	if h.alvo_fixo == null:
		h.alvo_botao = false # o alvo do botão Trocar alvo acabou: volta a regra de sempre (o mais perto)
	# FPS (Poco do André 24/12, app 5754, chegando na Clareira e no Juncal): o m:marcar ficou em 0,2-0,55 ms por quadro
	# todo minuto e em janelas de ~5 s com quadros de 10-18 ms; os pedaços (ma:*, em ma_pt no resumo de cada minuto)
	# dizem qual parte da busca pesa. tm é só o relógio destes pedaços; o m:marcar segue somando o trecho inteiro.
	var tm := _parte("ma:fixo", tp)
	var marcado = mais_perto(heroi.position, 12.0, false, true) if h.morto <= 0.0 else null
	tm = Time.get_ticks_usec()
	if (h.modo == "Magia" or h.alvo_botao) and h.alvo_fixo != null and h.morto <= 0.0:
		marcado = h.alvo_fixo
	combate.marcar(marcado.no if marcado else null, dt_real)
	alvo_atual = marcado # quadro do alvo à esquerda (alvo_quadro.gd)
	_parte("ma:marca", tm)
	tp = _parte("m:marcar", tp)
	# câmera em volta do herói (arrastar o dedo do lado direito gira): camera_heroi.gd
	var g: Vector2 = hud.giro_cam
	hud.giro_cam = Vector2.ZERO
	cam.zoom(hud.zoom_cam) # dois dedos (pinça) ou roda do mouse
	hud.zoom_cam = 1.0
	cam.atualizar(min(dt_real, 0.1), g)
	tp = _parte("m:camera", tp)
	var lupa := "zoom_perto" if cam.longe() else "zoom_longe" # atalho do zoom: − afasta, + volta
	if lupa != _lupa_zoom:
		_lupa_zoom = lupa
		hud.icone_botao("zoom", lupa)
	folhagem_na_frente(dt_real)
	tp = _parte("m:folhagem", tp)
	# HUD
	hud.vida = h.vida / P.st.vidaMax
	hud.mana = h.mana / P.st.manaMax
	hud.estamina = trabalho.sta / max(1.0, trabalho.sta_max())
	hud.sem_folego = trabalho.sem_folego
	hud.vigor = P.vigor() / max(1.0, P.vigor_max())
	hud.texto_vida = "%d/%d" % [ceil(h.vida), P.st.vidaMax]
	hud.texto_mana = "%d/%d" % [floor(h.mana), P.st.manaMax]
	hud.texto_vigor = "%d/%d" % [floor(P.vigor()), int(P.vigor_max())]
	hud.nivel = P.prog.nivel
	colorir_niveis()
	hud.xp = float(P.prog.xp) / max(1, P.xp_prox)
	hud.escudo = h.escudo > 0.0 and h.escudo_ate > tempo
	# em combate (bateu ou apanhou nos últimos segundos): símbolo no painel e música de combate
	hud.em_combate = trabalho.em_combate()
	# André 2026-11-06: "Eye of the Storm" para chefe e masmorra; "Battle for the Kingdom" para os monstros em geral
	# André 2026-11-07: a música não corta enquanto um monstro perto ainda está na luta (preparando golpe, perseguindo)
	var luta_musica: bool = hud.em_combate or (musica.lutando and luta_perto()) # só segura a luta que já começou
	# FPS (grind com os 12 clãs, 2026-12-03: m:musica 0,4 a 1 ms por quadro no Poco): chefe/masmorra é conferido 4 vezes
	# por segundo, e só nos monstros perto (luta_com_chefe passava pelos ~400 do mapa em todo quadro de luta)
	if luta_musica:
		_chefe_musica_t -= dt_real
		if _chefe_musica_t <= 0.0:
			_chefe_musica_t = 0.25
			_chefe_musica = luta_com_chefe() or na_masmorra()
	else:
		_chefe_musica_t = 0.0
	musica.combate(luta_musica, dt_real, luta_musica and _chefe_musica)
	tp = _parte("m:musica", tp)
	# FPS (auditoria 2026-11-11): recargas a cada 2 quadros; poções e o botão Falar a cada 6 (mudam devagar)
	var q_hud := Engine.get_process_frames()
	var barra: Array = barra_atual() if q_hud % 2 == 0 else []
	for i in barra.size():
		var k = barra[i]
		hud.recarga("hab%d" % i, recargas.get(k, 0.0) if k != null else 0.0, P.hab_nivel(k).cd * (1 - P.st.recarga) if k != null else 1.0)
		hud.sem_mana("hab%d" % i, k != null and P.habs.has(k) and h.mana < float(P.habs[k].get("mana", 0)))
	var destravando: bool = transporte != null and not volta.ativo() and transporte.destrava_ativo() # botão Destravar (André 2026-12-17)
	hud.canal = acao.t / (acao.dur * acao.hits[0]) if acao.get("canal", false) else (transporte.destrava_prog() if destravando else volta.progresso())
	hud.canal_vila = volta.ativo() or destravando
	if volta.ativo():
		hud.canal_vila_txt = volta.texto()
	elif destravando:
		hud.canal_vila_txt = transporte.destrava_txt()
	if q_hud % 6 == 0:
		hud.mostrar_botao("falar", conversa != null and conversa.npc_perto() != null and h.morto <= 0.0)
		# Sair da dungeon (André 2026-12-08: "tô aqui na sala preso, sem botão de sair da dungeon"): dentro de uma dungeon
		# de grade, vivo e fora de luta, o botão leva para fora do selo (o servidor confere: shared/corrida.js sairDungeonPedido)
		# baú da dungeon (André 2026-12-09): perto do baú da sala do chefe, depois da vitória. Fora da dungeon esquece
		# (o servidor já entregou o que estava nele)
		if not dg_bau.is_empty():
			var bp := Vector3(float(dg_bau.x), float(dg_bau.y), float(dg_bau.z))
			if not mov.na_dungeon(heroi.position.x, heroi.position.z, heroi.position.y):
				dg_bau = {}
			hud.mostrar_botao("bau_dg", not dg_bau.is_empty() and h.morto <= 0.0 and Vector2(heroi.position.x - bp.x, heroi.position.z - bp.z).length() < 4.0)
		else:
			hud.mostrar_botao("bau_dg", false)
		# Só depois do chefe (André 2026-12-14: "somente após matar o boss"; antes dava medo de esbarrar nele lutando).
		# O servidor continua aceitando o pedido (robôs e testes usam), quem esconde é o app
		var pode_sair_dg: bool = dg_venceu and h.morto <= 0.0 and mov.selo_aberto and not monstro_perto(SAIR_DG_LIVRE) \
			and mov.na_dungeon(heroi.position.x, heroi.position.z, heroi.position.y)
		hud.mostrar_botao("sair_dg", pode_sair_dg)
		if not pode_sair_dg and menu and menu._sair_j: # um monstro chegou (ou caiu/saiu) com a pergunta aberta: fecha ela
			menu.fechar_sair_dg()
	# lobo: o botão só aparece depois da missão que amansa o lobo (André 2026-11-11: "tira o botão de montaria enquanto
	# não tiver liberado"). Montado continua aparecendo, para poder descer.
	# André 2026-12-08 ("botão demais aí embaixo"): dirigindo/navegando, pular, dash, rolar, disparada e lobo não funcionam
	# ("Desça primeiro"), então somem da fileira de baixo enquanto está no veículo
	var a_pe: bool = mov.veiculo.is_empty()
	hud.mostrar_botao("montar", montaria != null or nevoa == null or nevoa.liberado("lobo", true)) # estrito: queda de conexão não abre
	# na dungeon e com pack nas costas não monta: o botão some para não ser tocado sem querer (André 2026-12-26)
	if montaria == null and mov.motivo_sem_montaria() != "":
		hud.mostrar_botao("montar", false)
	if not a_pe:
		hud.mostrar_botao("montar", false)
	for bt in ["pular", "dash", "rolar", "disparada"]:
		hud.mostrar_botao(bt, a_pe)
	if corrida_auto(): # Auto run: corre pelo joystick, o botão de correr some
		hud.mostrar_botao("disparada", false)
	tp = _parte("m:hud", tp)
	if P.mudou:
		P.mudou = false
		mostrar_build()
		tp = _parte("m:build", tp)
		if menu:
			menu.atualizar_do_servidor() # aba Clã aberta e só HP/mana/vigor andando: troca os números no lugar (menu.gd)
			tp = _parte("m:menu_srv:" + str(menu.aba) if menu.aberto() else "m:menu_srv", tp) # qual aba pesa (registro)
	hud.recarga("cura", recargas.get("cura", 0.0), D.CURA.cd)
	for k in ["pocao", "pocao_mana"]:
		hud.recarga(k, recargas.get("it:" + k, 0.0), recarga_pocao())
		if q_hud % 6 == 0:
			hud.contagem(k, P.contar(k))
	hud.recarga("dash", recargas.get("dash", 0.0), D.MOVIMENTO.dash_cd)
	hud.recarga("rolar", recargas.get("rolar", 0.0), D.HEROI.rolar_cd)
	tp = Time.get_ticks_usec()
	atualizar_teste(dt)
	_parte("m:teste", tp)

# ---------- Travar direção (André 2026-12-08) ----------
# "um cadeadinho que eu travasse em linha reta; se eu mexesse o joystick, destravava". A direção fica presa no MUNDO
# (girar a câmera não entorta o caminho): a pé, de lobo, de carrinho, barquinho ou navio. Destrava: joystick (hud.gd),
# cadeado de novo, morte, menu, subir ou descer do veículo, atracar sozinho.
var _trava_ang := 0.0 # ângulo no mundo, como mov.ry (frente = sin, cos)
var _trava_forca := 1.0
var _trava_veic := "" # veículo de quando travou ("" = a pé)
func alternar_trava() -> void:
	if hud.trava:
		hud.destravar()
		return
	var a: float = mov.ry
	var f := 1.0
	if hud.mover.length() >= 0.15: # segurando o joystick: trava para onde ele aponta, com a mesma força
		var d := direcao_joystick()
		a = atan2(d.x, d.z)
		f = clampf(hud.mover.length(), 0.5, 1.0)
	_trava_ang = a
	_trava_forca = f
	_trava_veic = str(mov.veiculo.get("k", "")) if not mov.veiculo.is_empty() else ""
	hud.travar()
	hud.aviso("Direção travada: toque no joystick para soltar")

func passo_trava() -> void:
	var veic: String = str(mov.veiculo.get("k", "")) if not mov.veiculo.is_empty() else ""
	if hud.trava:
		# mapa aberto (André 2026-12-09): o herói segue andando para ver no mapa para onde vai; só os outros menus destravam
		var so_mapa: bool = hud.bloqueado and minimapa.aberto and not menu.aberto()
		if h.morto > 0.0 or (hud.bloqueado and not so_mapa) or veic != _trava_veic or mov.veiculo.has("auto"):
			hud.destravar()
		else:
			var w := Vector3(sin(_trava_ang), 0.0, cos(_trava_ang)).rotated(Vector3.UP, -cam.yaw)
			hud.mover = Vector2(w.x, w.z) * _trava_forca

func atualizar_heroi(dt: float) -> void:
	passo_trava()
	if h.morto > 0.0:
		corpo_caido(dt)
		if on():
			return # online: o servidor levanta o herói
		h.morto -= dt
		if h.morto <= 0.0:
			h.vida = P.st.vidaMax
			h.mana = P.st.manaMax
			mov.por_em(totem.onde_renascer(D.NASCIMENTO, heroi.position) if totem else D.NASCIMENTO) # totem mais perto de onde caiu (André 2026-11-24)
			heroi.position = mov.posicao()
			cam.colocar(heroi.position)
			heroi_anim.play("parada", 0.2)
			hud.aviso("Você se levanta de novo" + _penalidade_txt)
			_penalidade_txt = ""
		return
	# registro do quadro lento por pedaço (2026-11-26, Note 10 Lite: m:heroi ~10 ms por quadro, sem dizer onde)
	var th := Time.get_ticks_usec()
	var luta: bool = trabalho.em_combate() # Quimera: em luta a mana volta a 35% e a vida não volta
	var R: Dictionary = P.regen()
	h.mana = min(P.st.manaMax, h.mana + P.st.regenMana * (float(R.manaCombate) if luta else 1.0) * dt)
	if not on():
		h.vida = min(P.st.vidaMax, h.vida + P.st.regenVida * (float(R.vidaCombate) if luta else 1.0) * (totem.regen_k(heroi.position) if totem else 1.0) * dt)
	if h.escudo_ate <= tempo:
		h.escudo = 0.0
	# repete o ataque básico só enquanto o dedo está no botão; soltou, para na hora (sem deixar o herói farmando sozinho)
	if h.segurando and not hud.segurando("basico"):
		h.segurando = false
	if h.segurando and tempo - h.ultimo_basico > 0.2:
		basico()
	# botão guardado na fila: sai assim que der
	if fila != null:
		if tempo > fila.ate:
			fila = null
		elif _tentar(fila.q):
			fila = null
	var dir := direcao_joystick()
	var forca: float = 0.0 if construcao and construcao.camera_livre() else hud.mover.length()
	if voz and voz.andar != Vector2.ZERO and forca < 0.15:
		forca = 1.0 # voz = joystick todo empurrado (a câmera não vai para as costas: ela olha o hud.mover)
	# espada: tocou o golpe com o alvo longe, corre até ele e bate quando chega (o joystick cancela)
	if h.pend != null:
		var pe: Dictionary = h.pend
		pe.t -= dt
		var e = pe.e
		if forca > 0.15 or pe.t <= 0.0 or not vivo(e) or h.modo != "Espada":
			h.pend = null
		else:
			var d: Vector3 = e.no.position - heroi.position
			d.y = 0
			if d.length() < 2.9 + 0.25:
				h.pend = null
				recargas["basico"] = 0.0
				basico()
			else:
				dir = d.normalized()
				forca = 1.0
	# voltando para a vila: parado; mexer o joystick cancela
	if volta.ativo():
		if forca > 0.3:
			volta.cancelar("Você se mexeu: volta para a vila cancelada")
		else:
			dir = Vector3.ZERO
			forca = 0.0
	# magia concentrada: o herói fica parado; puxar o joystick com força cancela
	if acao.get("canal", false):
		if forca > 0.55:
			cancelar_canal()
		else:
			dir = Vector3.ZERO
			forca = 0.0
	th = _parte("h:entrada", th)
	mov.outros.clear()
	var fantasma: bool = h.lunge != null and h.lunge.fantasma
	if not fantasma:
		# só quem está a menos de 20 m (o empurrão é a 0,7 m): antes iam os ~400 monstros do mapa, e andar.gd confere
		# cada um em todo passo do movimento
		for e in inimigos_perto:
			if e.estado != "morto" and e.no.position.distance_squared_to(heroi.position) < 400.0:
				mov.outros.append(e.no.position)
		for n in npcs: # NPC longe (sumido) ou a mais de 20 m não empurra ninguém: fica de fora como os monstros
			if not n.get("longe", false) and n.no.position.distance_squared_to(heroi.position) < 400.0:
				mov.outros.append(n.no.position)
	if h.lunge != null: # passo rápido até o alvo (lunge) ou o dash da Investida
		var lg: Dictionary = h.lunge
		var passo: float = min(dt, lg.t)
		mov.mover(lg.v.x * passo, lg.v.z * passo)
		lg.t -= dt
		if lg.t <= 0.0:
			h.lunge = null
	# ação em andamento: golpes acertam no tempo certo da animação; avanço e rolamento andam pelo terreno
	if not acao.is_empty():
		acao.t += dt
		var frac: float = acao.t / acao.dur
		while acao.feitos < acao.hits.size() and frac >= acao.hits[acao.feitos]:
			acao.fn.call(acao.feitos)
			if acao.is_empty():
				break
			acao.feitos += 1
		if not acao.is_empty():
			var f := frente()
			if acao.has("avanco") and acao.t < acao.dur * acao.avanco_t:
				var v: float = acao.avanco / (acao.dur * acao.avanco_t) * dt
				mov.mover(f.x * v, f.z * v)
			if acao.has("anda"):
				var v2: float = acao.anda * (1.0 - frac) * dt * 1.4
				mov.mover(f.x * v2, f.z * v2)
			if acao.t >= acao.dur:
				acao = {}
	var estava_escalando: bool = mov.esc != null
	var estava_no_chao: bool = mov.chao
	# golpe e skill de espada não travam: anda enquanto bate, virado para o alvo
	# golpe de espada e skills plantam o pé; depois que o golpe acerta, mexer o joystick corta o resto e o herói anda
	# (como nos RPGs de referência: dá para girar em volta do alvo entre um golpe e outro)
	if not acao.is_empty() and acao.get("cancela", false) and forca > 0.15 and acao.feitos >= acao.hits.size():
		acao = {}
	var livre: bool = acao.is_empty() or acao.get("pulo", false) or acao.get("livre", false)
	# o tiro básico do cajado anda junto, mais devagar (P.dados.andarAtirando), mudando aos poucos (sem tranco)
	var k_alvo: float = float(P.dados.andarAtirando) if not acao.is_empty() and acao.get("livre", false) else 1.0
	var alvo_mira = mira_mago()
	# câmera acompanha o alvo enquanto bate (André 2026-11-26): o de quem está atacando agora; parou, fica livre
	cam_alvo = alvo_mira
	if cam_alvo == null and not acao.is_empty() and acao.has("alvo") and vivo(acao.alvo):
		cam_alvo = acao.alvo
	if alvo_mira != null:
		k_alvo = float(P.dados.andarAtirando) # andando de lado ou de costas: o mesmo passo de quem atira
	h.vel_k = move_toward(h.vel_k, k_alvo, dt * 4.0)
	if boss_mundo.preso(): # atordoado, congelado ou derrubado por skill de boss: não anda
		livre = false
	passo_corrida_auto(forca)
	th = _parte("h:acao", th)
	mov.passo(dt, dir.x, dir.z, forca >= 0.85, livre and h.lunge == null, h.vel_k * boss_mundo.lento())
	# encostou na água montado (André 2026-11-27): desce do lobo sozinho e segue a pé/nadando, devagar como na água
	if montaria != null and mov.na_agua() < 1.0:
		montar_lobo(false)
		hud.aviso("Você desceu do lobo na água")
	th = _parte("h:mov", th)
	_dir_joy = Vector2(dir.x, dir.z) if forca > 0.15 else Vector2.ZERO
	_forca_joy = forca
	trabalho.passo_estamina(dt)
	passo_disparada(dt, forca)
	if not acao.is_empty() and acao.get("livre", false) and vivo(acao.get("alvo")):
		var da: Vector3 = acao.alvo.no.position - heroi.position
		mov.mirar(atan2(da.x, da.z))
	elif alvo_mira != null:
		var dm: Vector3 = alvo_mira.no.position - heroi.position
		mov.mirar(atan2(dm.x, dm.z))
	# pernas: virado para o alvo, anda de lado e de costas para onde o joystick manda (anim_heroi.gd)
	heroi_anim.mirando = alvo_mira != null and mov.chao and mov.esc == null and montaria == null and mov.manobra == null
	if heroi_anim.mirando:
		var s_ry := sin(mov.ry)
		var c_ry := cos(mov.ry)
		heroi_anim.dir_local = Vector2(mov.vx * c_ry - mov.vz * s_ry, mov.vx * s_ry + mov.vz * c_ry)
	if desliza != Vector3.ZERO: # some em ~0,3 s
		desliza = desliza.lerp(Vector3.ZERO, minf(1.0, dt * 12.0))
		if desliza.length_squared() < 0.0004:
			desliza = Vector3.ZERO
	if jantar != null and jantar.sentado_ok(): # sentado na Mesa do Clã (jantar.gd): fica no lugar; o joystick levanta
		jantar.prender_heroi(forca)
	heroi.position = mov.posicao() + desliza
	heroi.rotation.y = mov.ry
	th = _parte("h:mira", th)
	passo_encostar(dt)
	th = _parte("h:encostar", th)
	# nado: entrou ou saiu da água funda
	var nada_agora: bool = mov.nadando() and h.morto <= 0.0
	if nada_agora != _nadando:
		_nadando = nada_agora
		if _nadando:
			if acao.get("canal", false):
				cancelar_canal()
			acao = {}
			_saindo_agua = 0.0
		elif mov.velocidade() > 0.4 and mov.chao and acao.is_empty() and heroi_anim.has_animation("sair_agua"):
			# chegou no raso nadando: as pernas descem e ele fica de pé (pedaço do Mixamo Swimming To Edge)
			_saindo_agua = heroi_anim.get_animation("sair_agua").length / SAIR_AGUA_RITMO
			heroi_anim.play("sair_agua", 0.3, SAIR_AGUA_RITMO)
		if mov.esc == null:
			armar(h.modo)
	_saindo_agua = maxf(0.0, _saindo_agua - dt)
	# mergulho (André 2026-11-06): segurar Afundar desce, segurar Subir volta para a superfície (andar.gd)
	mov.mergulho_dir = 0.0
	if _nadando:
		if hud.botao("afundar").get("apertado", false):
			mov.mergulho_dir = 1.0
		elif hud.botao("subir").get("apertado", false):
			mov.mergulho_dir = -1.0
	hud.mostrar_botao("afundar", _nadando)
	hud.mostrar_botao("subir", _nadando)
	# armas: escalando, as duas nas costas
	if mov.esc != null and not estava_escalando:
		acao = {}
		armar("Escalada")
	elif mov.esc == null and estava_escalando:
		armar(h.modo)
	# animação
	if mov.esc != null:
		if mov.anim != "" and (heroi_anim.current_animation != mov.anim or mov.clip_seq != _clip_visto) and heroi_anim.has_animation(mov.anim):
			_clip_visto = mov.clip_seq
			var clip_esc: bool = mov.anim.begins_with("esc_")
			var vel := 1.0
			if clip_esc:
				vel = heroi_anim.get_animation(mov.anim).length / max(0.05, float(mundo.escalada[mov.anim.substr(4)].dur))
			var mesma: bool = heroi_anim.current_animation == mov.anim
			heroi_anim.play(mov.anim, 0.12, vel)
			if mesma:
				heroi_anim.seek(0.0, true)
	elif acao.is_empty():
		var a := ""
		if _saindo_agua > 0.0 and not _nadando and mov.chao:
			a = "sair_agua" # termina de ficar de pé antes de andar
		elif _nadando:
			a = "andar" if mov.velocidade() > 0.3 else "parada" # quem troca para nadar/boiar é o anim_heroi.gd (nome para o servidor)
		elif jantar != null and jantar.sentado_ok():
			a = "parada" # sentado na Mesa do Clã: o jantar.gd põe o quadril no banco (sentar.gd) por cima da parada
		elif montaria != null:
			a = "parada" # montado: quem anda é o lobo (cavalgar.gd põe o corpo na sela por cima)
		elif not mov.veiculo.is_empty():
			a = "parada" # no carrinho, no barco ou no navio: quem anda é o veículo (sentar.gd põe o corpo no banco)
		elif mov.manobra != null and heroi_anim.has_animation(mov.manobra.nome):
			a = mov.manobra.nome # freada e meia-volta: o corpo anda pelo caminho do quadril da animação (andar.gd)
		elif mov.arrancada != null:
			a = "corrida"
		elif mov.planando:
			a = "parede_balanca" # braços esticados acima da cabeça (Mixamo Hanging); deitada, viram as mãos na barra da frente (planador.gd)
		elif mov.mortal > 0.0:
			a = "mortal"
		elif not mov.chao:
			a = "pulo" if mov.pulos == 1 and mov.vy > 0 and mov.pulo_t < 0.45 else "queda"
		elif mov.pouso > 0.0 and dir.length() < 0.15:
			a = "pouso"
		elif dir.length() > 0.15 or mov.velocidade() > 0.6:
			# a mistura parada/andar/corrida vem da velocidade de verdade (anim_heroi.gd); o nome é para o servidor
			a = "corrida" if mov.velocidade() > 3.2 else "andar"
		else:
			a = "parada" if h.modo == "Magia" else "espada_parada"
		if a != "sair_agua" and _saindo_agua > 0.0:
			_saindo_agua = 0.0 # pulou, caiu ou voltou para o fundo: corta a saída
		if heroi_anim.current_animation != a and heroi_anim.has_animation(a):
			# andar e correr no ritmo da velocidade: o pé acompanha o chão (sem parecer que desliza)
			if mov.manobra != null and a == mov.manobra.nome:
				heroi_anim.play(a, 0.1 if a == "meia_volta" else 0.15, mov.ritmo_manobra())
			else:
				# saindo da freada: o corpo se arruma devagar (mistura longa)
				heroi_anim.play(a, 0.35 if heroi_anim.current_animation == "freada" else 0.15, ritmo(a) if mov.arrancada == null else 1.0)
		elif mov.manobra != null and a == mov.manobra.nome:
			heroi_anim.ritmo_acao(mov.ritmo_manobra())
	th = _parte("h:anim", th)
	# cajado na mão (modo magia): segue a mão e fica de pé, um pouco inclinado, com a mão fechada em volta dele
	# (montado as duas armas vão nas costas e a mão segura a juba)
	var mao_no_cajado: bool = cajado_na_mao() and cajado.visible
	mao_fechada.peso = move_toward(mao_fechada.peso, 1.0 if mao_no_cajado else 0.0, dt * 8.0)
	if cajado_na_mao():
		# meio do cajado na palma, não no punho (Armas.pose_na_mao; pedido do André, 2026-11-03)
		cajado.global_transform = Armas.pose_na_mao(heroi_esq, mao_direita, heroi, heroi_anim.peso_guarda())
		if cajado.visible and heroi.visible:
			Armas.chama(fx.mg, cajado, dt) # chama pintada no topo do Cajado A
	if heroi.visible: # faíscas do reforço +20 ou mais (armas.gd), na mão ou nas costas
		Armas.faiscas(fx.mg, espada, dt)
		Armas.faiscas(fx.mg, cajado, dt)
	# rastro da espada durante o golpe e do vento no dash
	var lamina = null
	if not acao.is_empty() and acao.get("lamina", false) and h.modo == "Espada" and mov.esc == null:
		lamina = [espada.global_transform * Vector3(0, 0.2, 0), espada.global_transform * Vector3(0, 0.92, 0)]
	fx.corpo_passo(heroi, dt, mov.arrancada != null, lamina)
	sol.global_position = centro_visao() # a sombra acompanha o que a câmera mostra ("Ver" o recruta)
	th = _parte("h:armas_fx", th)
	corpo_vivo(dt, estava_no_chao)
	_parte("h:corpo", th)

# o que dá peso ao corpo: mistura da locomoção, inclinar na curva, afundar no pouso e o som dos passos
func corpo_vivo(dt: float, estava_no_chao: bool) -> void:
	var vel: float = mov.velocidade()
	var vel_anim: float = vel
	if mov.arrancada != null:
		vel_anim = mov.CORRIDA * 1.2
	elif not mov.chao or mov.esc != null or montaria != null or not mov.veiculo.is_empty():
		vel_anim = 0.0
	# postura de luta só em combate ou logo depois de um golpe/magia (fora disso, parada relaxada)
	if not acao.is_empty() and not acao.get("nome", "") in ["coleta", "pesca"]: # minerar, cortar e pescar não é luta
		_guarda_ate = tempo + GUARDA_DEPOIS
	heroi_anim.em_guarda = trabalho.em_combate() or tempo < _guarda_ate
	# parado com o cajado na mão: postura de mago em guarda (no chão, sem montaria e sem escalar)
	heroi_anim.guarda_cajado = h.modo == "Magia" and not (pesca != null and pesca.ativo()) and _ferr_mao.is_empty() and montaria == null and mov.chao and mov.esc == null and not _nadando and mov.veiculo.is_empty()
	heroi_anim.nadando = _nadando
	# parada solta fora de combate (André 2026-11-09) só em pé no chão, com as mãos livres
	heroi_anim.pode_soltar = montaria == null and mov.chao and mov.esc == null and mov.veiculo.is_empty() and not _nadando \
		and h.modo != "Coleta" and not (pesca != null and pesca.ativo())
	passo_maos_livres(dt, vel)
	heroi_anim.atualizar(dt, vel_anim)
	if expressao:
		expressao.atualizar(dt)
	if montaria != null:
		montaria.passo(dt, vel)
	# Peso do corpo: molas que passam do ponto e voltam (o "tranco" da freada e da arrancada).
	# Arrancando, o tronco vai para a frente; freando, vai para trás e o quadril desce; quando para,
	# a mola joga o tronco para a frente e ele volta ao lugar. Na curva deita para dentro e, ao endireitar, volta balançando.
	var vel_antes: float = _vel_ant
	var _a_inst: float = clamp((vel - _vel_ant) / max(dt, 0.0001), -30.0, 30.0) # teleporte e fim do dash não viram tranco gigante
	_vel_ant = vel
	_acel = lerp(_acel, _a_inst, min(1.0, dt * 14.0))
	var livre_corpo: bool = mov.chao and mov.esc == null and mov.arrancada == null and mov.manobra == null and acao.is_empty() and montaria == null and mov.veiculo.is_empty() and not _nadando and _saindo_agua <= 0.0
	# arrancada: saindo do parado com o joystick todo, as pernas tocam a animação de sair correndo
	if heroi_anim.arrancando <= 0.0:
		if livre_corpo and vel_antes < 0.4 and _forca_joy > 0.85 and mov.vel_max > 4.0 and mov.disparada: # arranca só na disparada (o joystick sozinho trota)
			heroi_anim.arrancar(ARR_RITMO)
	elif heroi_anim.arrancando > ARR_FIM or not livre_corpo or _forca_joy < 0.15:
		heroi_anim.soltar_arrancada()
	var alvo_frente := 0.0
	var alvo_incl := 0.0
	if livre_corpo:
		alvo_frente = clamp(_acel * (0.016 if _acel > 0.0 else 0.02), -0.3, 0.2)
		# no trote o corpo deita na curva quase como na corrida (sem isso o trote ficava liso)
		alvo_incl = clamp(-mov.giro * vel * 0.022 * (1.0 + 0.25 * smoothstep(mov.ANDAR, mov.TROTE, vel) * (1.0 - clamp((vel - mov.TROTE) / (mov.CORRIDA - mov.TROTE), 0.0, 1.0))), -0.26, 0.26)
	_frente_v += ((alvo_frente - _frente) * MOLA_K - _frente_v * MOLA_AMORT) * dt
	_frente += _frente_v * dt
	_incl_v += ((alvo_incl - _incl) * MOLA_K * 0.8 - _incl_v * MOLA_AMORT) * dt
	_incl += _incl_v * dt
	# cansaço e respiração: depois de correr, parado, o peito sobe e desce forte e vai acalmando
	if vel > 3.5 and mov.chao:
		_cansaco = min(1.0, _cansaco + dt / 8.0)
	elif vel < 0.5:
		_cansaco = max(0.0, _cansaco - dt / 10.0)
	_respira += dt * TAU * lerp(0.28, 0.75, _cansaco)
	_resp_peso = move_toward(_resp_peso, 1.0 if livre_corpo and vel < 0.5 else 0.0, dt * 3.0)
	var resp: float = sin(_respira) * lerp(0.01, 0.05, _cansaco) * _resp_peso
	inclinar.frente = clamp(_frente + resp, -0.4, 0.3)
	# cabeça vira antes do corpo para onde o joystick aponta (o corpo vem logo atrás)
	var alvo_olhar := 0.0
	if livre_corpo and _dir_joy.length() > 0.1:
		alvo_olhar = clamp(mov.ad(atan2(_dir_joy.x, _dir_joy.y), mov.ry) * 0.6, -0.7, 0.7)
	_olhar = lerp(_olhar, alvo_olhar, min(1.0, dt * 12.0))
	inclinar.olhar = _olhar
	inclinar.inclinacao = clamp(_incl, -0.32, 0.32)
	var freada: float = clamp(-_acel / mov.FREIA, 0.0, 1.0) if livre_corpo else 0.0
	# pouso: câmera e quadril afundam, poeira e som (mesmo correndo)
	if mov.pousou > 0.0:
		var q: float = mov.pousou
		mov.pousou = 0.0
		cam.afundar(0.05 + q * 0.12)
		_quadril = 0.04 + q * 0.08
		sons.tocar("pouso_forte" if q > 0.6 else "pouso", -6.0 + q * 5.0, 0.08)
		fx.fumaca_chao(heroi.position.x, heroi.position.z, 0.5 + q * 0.5, int(4 + q * 8), "9a948a", 0.6 + q * 0.6)
		if q > 0.6:
			vibrar(25)
	elif mov.chao and not estava_no_chao:
		sons.tocar("pouso", -10.0, 0.08)
	_quadril = move_toward(_quadril, 0.0, dt * 0.5)
	# nadando o corpo sobe (cabeça e costas fora da água); saindo do lago desce aos poucos até os pés acharem o fundo
	var sobe_alvo := 0.0
	if _nadando:
		sobe_alvo = lerpf(SOBE_BOIANDO, SOBE_NADANDO, smoothstep(0.15, 0.9, vel))
	_sobe_agua = move_toward(_sobe_agua, sobe_alvo, dt * (0.9 if _saindo_agua > 0.0 else 0.6))
	inclinar.afunda = _quadril + freada * 0.035 - _sobe_agua
	# cajado nas costas nadando: desce para os pés conforme o corpo deita
	if _caj_base != null and _nadando and cajado.get_parent() is BoneAttachment3D:
		var b := heroi_esq.find_bone("J_Bip_C_UpperChest")
		if b >= 0:
			var desce: Vector3 = heroi_esq.get_bone_global_rest(b).basis.inverse() * Vector3(0, -CAJADO_NADO, 0)
			cajado.position = _caj_base + desce * heroi_anim._nada
	_passo_crawl(dt)
	if agua_fx:
		agua_fx.passo(dt, heroi, heroi_esq, _nadando and mov.mergulho < 0.4, float(terreno.agua.nivel), heroi_anim._nada, vel, mov.ry, heroi_anim.voltas_nado)
	if planador_fx:
		planador_fx.passo(dt)
	# passos: um som a cada passada (mais longa correndo), só no chão (nadando não tem passo)
	if mov.chao and mov.esc == null and vel > 0.5 and not _nadando and mov.veiculo.is_empty():
		_passo_dist += vel * dt
		var passada: float = lerp(0.75, 1.45, clamp((vel - 1.8) / 3.6, 0.0, 1.0))
		if montaria != null: # patas do lobo: passada mais longa no galope
			passada = lerp(0.9, 2.6, clamp((vel - 3.0) / 6.0, 0.0, 1.0))
		if _passo_dist >= passada:
			_passo_dist = 0.0
			if montaria != null: # o lobo tem som de patas próprio, não o passo do herói (André 2026-11-07)
				# o cavalo tem casco de coco ("pocotó" do Quimera, André 2026-12-23; cada som é uma passada); andando, o passo mais fraco
				var som: String = montaria.d.get("som", "pata")
				if vel < montaria.d.get("corre_de", 4.4) and sons.tem(som + "_andar"):
					som += "_andar"
				sons.tocar(som, -6.0, 0.1)
			else:
				sons.tocar("passo", -14.0 + vel * 1.4, 0.12)
	else:
		_passo_dist = 0.6

# monstros não entram uns nos outros: 1,2 m entre os centros (raio de uns 0,6 m cada), como Simulacao.colidir
const SEPARACAO := 1.2
func separar_inimigos() -> void:
	var lista: Array = _ativos
	for i in lista.size():
		var a: Dictionary = lista[i]
		if a.estado == "morto" or a.get("treino", false): # o espantalho é obstáculo (mundo.obstaculos), não empurra nem é empurrado
			continue
		for j in range(i + 1, lista.size()):
			var b: Dictionary = lista[j]
			if b.estado == "morto" or b.get("treino", false):
				continue
			var d := Vector2(b.no.position.x - a.no.position.x, b.no.position.z - a.no.position.z)
			var l := d.length()
			if l < SEPARACAO:
				var n := d / l if l > 0.001 else Vector2(1, 0)
				var empurra := (SEPARACAO - l) * 0.5
				a.no.position -= Vector3(n.x, 0, n.y) * empurra
				b.no.position += Vector3(n.x, 0, n.y) * empurra

# História v2, Entrega 3: a gente das mini vilas do mundo grande (são 26, longe uma vila da outra). O corpo de cada um
# só nasce com o herói a menos de NPC_VILA_NASCE m (um por vez, a cada meio segundo: nada de travada) e sai da cena
# passando de NPC_VILA_SAI m. Antes disso não pesa nada no celular (nem memória, nem carregar na abertura).
const NPC_VILA_NASCE := 110.0
const NPC_VILA_SAI := 170.0
var npcs_vila: Array = [] # as fichas (mundo.json npcs com "vila" e os fixos longe da vila inicial, npc_so_de_perto)
# Mundo por pedaços, parte 6 (2026-12-15, preparando o mapa 2x): NPC fixo a mais de NPC_FIXO_LONGE m da vila inicial (os
# mestres de pack do mundo grande, de 173 m a 1,3 km) nasce como a gente das mini vilas: o corpo só existe perto do herói.
# Antes os 11 nasciam todos na entrada, atrás da capa. Quem precisa deles de longe (lista de mercadores no mapa, preço em
# cada mercador, de onde veio o pack) usa npcs_pack, as fichas, e não o corpo.
const NPC_FIXO_LONGE := 160.0
static func npc_so_de_perto(n: Dictionary) -> bool:
	return n.get("vila") != null or Vector2(float(n.get("x", 0.0)), float(n.get("z", 0.0))).length() > NPC_FIXO_LONGE

# os mercadores de pack, com ou sem corpo na cena: [{id, nome, funcao, info, x, z}] na ordem de mundo.json (a mesma em
# que os corpos nasciam). x e z passam por um Vector3, como a posição do corpo: as contas dão o mesmo número de antes.
var npcs_pack: Array = []
static func fichas_pack(lista: Array) -> Array:
	var r := []
	for n in lista:
		if n is Dictionary and str(n.get("funcao", "")) == "pack":
			var p := Vector3(float(n.x), 0, float(n.z))
			r.append({"id": str(n.get("id", "")), "nome": str(n.get("nome", "")), "funcao": "pack", "info": n, "x": p.x, "z": p.z})
	return r
const NPC_VILA_GUARDA := 16 # NPCs de vila que saíram de perto e ficam guardados escondidos (id -> ficha de npcs)
var _npcs_vila_guardados := {}
var _npc_vila_t := 0.0
func npcs_das_vilas(dt: float) -> void:
	_npc_vila_t -= dt
	if _npc_vila_t > 0.0 or npcs_vila.is_empty():
		return
	_npc_vila_t = 0.5
	var hp: Vector3 = centro_visao()
	var criou := false
	for info in npcs_vila:
		var d := Vector2(float(info.x) - hp.x, float(info.z) - hp.z).length()
		d = minf(d, DestinoPrevio.dist(float(info.x), float(info.z))) # teleporte a caminho (destino_previo.gd): nasce antes
		var id := str(info.id)
		var n = null
		for o in npcs:
			if o.id == id:
				n = o
				break
		if n == null and d < NPC_VILA_NASCE and _npcs_vila_guardados.has(id):
			# já esteve aqui: volta o mesmo corpo guardado, sem montar de novo (registros do Poco 30/11: npc:vivi 132 ms)
			n = _npcs_vila_guardados[id]
			_npcs_vila_guardados.erase(id)
			if is_instance_valid(n.no):
				var lg: bool = n.get("longe", false) # o detalhe por distância (lod_inimigos) segue de onde parou
				n.no.visible = not lg
				n.no.process_mode = Node.PROCESS_MODE_DISABLED if lg else Node.PROCESS_MODE_INHERIT
				npcs.append(n)
		elif n == null and d < NPC_VILA_NASCE and not criou:
			criar_npc(MODELO_NPC.get(id, str(info.get("visual", "vivi"))), Vector3(float(info.x), 0, float(info.z)), str(info.nome).get_slice(",", 0), info, not (online != null and online._cobrindo))
			criou = true
		elif n != null and d > NPC_VILA_SAI and (conversa == null or conversa.npc != n):
			npcs.erase(n)
			# guarda escondido em vez de apagar: na volta à vila não monta de novo (no máximo NPC_VILA_GUARDA corpos)
			n.no.visible = false
			n.no.process_mode = Node.PROCESS_MODE_DISABLED
			_npcs_vila_guardados[id] = n
			if _npcs_vila_guardados.size() > NPC_VILA_GUARDA:
				var velho = _npcs_vila_guardados.keys()[0]
				_npcs_vila_guardados[velho].no.queue_free()
				_npcs_vila_guardados.erase(velho)

# monstro longe (outra clareira): a animação para (o corpo já não é desenhado: visibility_range_end em criar_inimigo).
# Online ele continua andando pelo que o servidor manda; sem internet ele não pensa (atualizar_inimigos)
const NPC_TROCAS_QUADRO := 2
const NPC_MAX_MINIMO := [0, 8, 5] # quantos NPCs aparecem nos degraus mínimos da Baixa (0 = sem limite)
const NPC_LISTA_Q := 15
var _cps_npc := 0
var _npcs_deixados := {} # NPCs que podem aparecer agora (nó -> true), só nos degraus mínimos

# os k NPCs mais perto (até "ate" m), para os degraus mínimos
func _npcs_mais_perto(hp: Vector3, k: int, ate: float) -> Dictionary:
	var l := []
	var lim := (ate + 5.0) * (ate + 5.0)
	for n in npcs:
		if is_instance_valid(n.no):
			var d2: float = n.no.position.distance_squared_to(hp)
			if d2 <= lim:
				if _npcs_deixados.has(n.no):
					d2 *= 0.6 # quem já está na tela leva vantagem: dois NPCs à mesma distância não ficam trocando
				if conversa != null and conversa.npc == n:
					d2 = 0.0 # o NPC da conversa aberta nunca some
				l.append([d2, n.no])
	l.sort_custom(func(a, b): return a[0] < b[0])
	var r := {}
	for i in mini(k, l.size()):
		r[l[i][1]] = true
	if r.is_empty():
		r[null] = true # lista feita (vazia): não refaz todo quadro
	return r

const NPC_MOSTRAR_QUADRO := 1 # registros de 25/11 (Poco X7): cada NPC que aparece custa uns 10 ms (li:npc_mostrar)
func lod_inimigos() -> void:
	if heroi == null:
		return
	# cada pedaço vai para o registro do quadro lento (li:*): no celular esta parte chegou a 243 ms num quadro
	var tl := Time.get_ticks_usec()
	materializar_perto(get_process_delta_time())
	tl = _parte("li:materializar", tl)
	npcs_das_vilas(get_process_delta_time())
	tl = _parte("li:npcs_vilas", tl)
	var hp: Vector3 = centro_visao() # herói, ou o recruta que está sendo visto
	var trocas_detalhe := 0 # NPCs que trocaram de detalhe neste quadro (NPC_TROCAS_QUADRO)
	# NPCs (FPS 2026-11-07): longe como os monstros (outra ponta do mapa, 70 m), o NPC some e para de animar (o guardião
	# do leste animava e era desenhado com o herói na vila). Perto volta igual; a conversa e a loja só valem de perto.
	var mostrar_n := 0 # NPCs que apareceram ou sumiram neste quadro (NPC_MOSTRAR_QUADRO)
	# degraus mínimos da Baixa (grafico.gd corpos, André 2026-11-25: celular fraco): NPC some mais perto e, de perto,
	# também fica simples (sem sombra e sem contorno)
	var cps: int = grafico.corpos() if grafico else 0
	var npc_longe: float = [NPC_LONGE, 30.0, 22.0][clampi(cps, 0, 2)]
	var npc_det: float = NPC_DETALHE if cps == 0 else 0.0
	var npc_det_sai: float = NPC_DETALHE_SAI if cps == 0 else 0.0
	# o Auto entrou ou saiu dos degraus mínimos: os NPCs que já estavam simples tiram (ou voltam) o contorno da roupa
	if (cps >= 1) != (_cps_npc >= 1):
		for n in npcs:
			if n.get("simples", false):
				sem_contornos(n.no, cps >= 1)
	_cps_npc = cps
	# degraus mínimos (Luísa, 2026-11-27): só os NPC_MAX_MINIMO[cps] NPCs mais perto aparecem (a Clareira tem uns 8 a
	# 12 à vista, ~40 chamadas de desenho cada). A lista é refeita a cada NPC_LISTA_Q quadros.
	var npc_max: int = NPC_MAX_MINIMO[clampi(cps, 0, 2)]
	if npc_max > 0 and (Engine.get_process_frames() % NPC_LISTA_Q == 0 or _npcs_deixados.is_empty()):
		_npcs_deixados = _npcs_mais_perto(hp, npc_max, npc_longe)
	# FPS (09/12, parte 13; robô na vila: li:npc_simples ~0,33 ms por quadro): as duas folgas abaixo (some a 50 m e
	# volta a 45 m; perde o detalhe a 12 m e volta a 10 m) estavam trocadas desde 11/11: o NPC escondido voltava já
	# abaixo de 50 m e o que estava na tela sumia acima de 45 m (o simples voltava a ter detalhe abaixo de 12 m e o
	# detalhado perdia acima de 10 m). Na faixa entre as duas (10 a 12 m, 45 a 50 m) o NPC trocava em TODO quadro:
	# sombra e contorno piscando e ~0,5 ms por troca no PC. Agora fica como o comentário de NPC_DETALHE_SAI sempre
	# disse (e o André aprovou em 11/11): perto, só perde o detalhe acima de 12 m; longe, só volta abaixo de 10 m.
	for n in npcs:
		var dn: float = n.no.position.distance_squared_to(hp)
		var longe_n: bool = dn > npc_longe * npc_longe if n.get("longe", false) else dn > (npc_longe + 5.0) * (npc_longe + 5.0)
		if npc_max > 0 and not longe_n and not _npcs_deixados.has(n.no):
			longe_n = true
		if mundo_dg != null and mundo_dg.ativo: # dentro da dungeon: NPC nenhum (são todos lá de cima)
			longe_n = true
		# personagens mais leves (2026-11-23, registros do Poco X7: li:npcs 16 a 37 ms no pior quadro do minuto, entrando
		# na vila): no máximo NPC_MOSTRAR_QUADRO NPCs aparecem ou somem por quadro (mostrar liga sombra, malhas e animação
		# de uma vez); os outros ficam para os quadros seguintes, a 45 m ninguém nota
		if longe_n != n.get("longe", false) and mostrar_n >= NPC_MOSTRAR_QUADRO:
			longe_n = n.get("longe", false)
		if longe_n != n.get("longe", false):
			mostrar_n += 1
			n.longe = longe_n
			n.no.visible = not longe_n
			n.no.process_mode = Node.PROCESS_MODE_DISABLED if longe_n else Node.PROCESS_MODE_INHERIT
			tl = _parte("li:npc_mostrar", tl)
		# André 2026-11-07 (escolheu "as duas" no FPS da vila): NPC a mais de 15 m fica sem sombra e sem contorno
		var meio_n: bool = dn > npc_det * npc_det if n.get("simples", false) else dn > npc_det_sai * npc_det_sai
		# registros do celular 2026-11-16: entrando na cidade de lobo, vários NPCs passavam de 15 m no mesmo quadro e a
		# troca (sombra, contorno, animação) somava 300-370 ms num segundo (li:npc_simples). No máximo
		# NPC_TROCAS_QUADRO por quadro; os outros trocam nos quadros seguintes (alguns centésimos de segundo depois)
		if meio_n != n.get("simples", false) and trocas_detalhe < NPC_TROCAS_QUADRO:
			trocas_detalhe += 1
			n.simples = meio_n
			# FPS parte 42: uma lista das malhas para as três contas (antes cada uma fazia a sua). A mancha vem antes da lista
			# (a npc_simples a põe de novo: já existe, não muda nada), como a lista que a npc_simples fazia depois dela
			_mancha(n.no, meio_n)
			var malhas_n: Array = n.no.find_children("*", "MeshInstance3D", true, false)
			if not meio_n:
				sem_contornos(n.no, false, malhas_n)
			npc_simples(n.no, meio_n, malhas_n)
			if meio_n and cps >= 1:
				sem_contornos(n.no, true, malhas_n)
			if not n.has("anim_p"):
				n.anim_p = n.no.find_child("AnimationPlayer", true, false)
				n.esq_p = esqueleto(n.no)
				n.fase = npcs.find(n)
			anim_espacada(n.anim_p, n.esq_p, meio_n)
			n.anim_acc = 0.0
			tl = _parte("li:npc_simples", tl)
		# FPS (auditoria 2026-11-11): longe do herói, o NPC anima a cada 2 quadros (a 25 m, a cada 3), no mesmo tempo total
		if n.get("simples", false) and not longe_n and n.get("anim_p") != null: # (a troca pode ter ficado para o próximo quadro)
			n.anim_acc = float(n.get("anim_acc", 0.0)) + get_process_delta_time()
			var passo_n: int = 3 if dn > NPC_ANIM_LONGE * NPC_ANIM_LONGE else 2
			if (Engine.get_process_frames() + int(n.fase)) % passo_n == 0:
				if fora_da_tela(n.no.position + Vector3(0, 1, 0)):
					n.anim_acc = minf(n.anim_acc, FORA_ACC_MAX)
				else:
					n.anim_p.advance(n.anim_acc)
					if n.esq_p:
						n.esq_p.advance(n.anim_acc)
					n.anim_acc = 0.0
		# (registros 2026-11-16, li:npcs 345 ms num segundo entrando na cidade): um NPC por quadro
		if not longe_n and dn <= (npc_longe + 5.0) * (npc_longe + 5.0) and not n.has("lod_pedido") and trocas_detalhe < NPC_TROCAS_QUADRO + 1: # (longe de verdade, só esperando a vez de sumir: sem LOD; some acima de npc_longe + 5, parte 13) # roupa e cabelo montados no jogo ganham LOD (lod_malha.gd)
			trocas_detalhe = NPC_TROCAS_QUADRO + 1
			n.lod_pedido = true
			tl = _parte("li:npcs", tl)
			LodMalha.pedir(n.no)
			tl = _parte("li:lod_pedir", tl)
			pecinhas_de_perto(n.no)
			tl = _parte("li:pecinhas", tl)
	tl = _parte("li:npcs", tl)
	npcs_vivos(hp)
	tl = _parte("li:npcs_vivos", tl)
	anim_monstros_longe(hp)
	tl = _parte("li:anim_monstros", tl)
	# FPS (auditoria 2026-11-11): a lista dos monstros perto é refeita a cada 4 quadros (são centenas no mapa; um
	# monstro que chega a LONGE_INIMIGO entra na lista no máximo 3 quadros depois)
	# FPS (Poco do André, 08/12): com a lista vazia (na vila ou na base, nenhum monstro a 70 m) ela era refeita TODO
	# quadro, passando pelos ~650 do mapa (~1 ms por quadro no celular, o grosso do m:lod_inimigos). Agora a cada 4
	# quadros mesmo vazia; se o centro da visão pulou de lugar (mais de 10 m desde a última vez: teleporte, renascer,
	# olhar um recruta) refaz na hora, como antes.
	if Engine.get_process_frames() % 4 != 0 and hp.distance_squared_to(_perto_hp) < 100.0:
		return
	_perto_hp = hp
	_perto_quadro = Engine.get_process_frames()
	_refazer_perto(hp)

# FPS parte 45 (PC com o mapa de hoje: 641 lugares na lista dos monstros, e a volta por todos custava ~420 µs a cada 4
# quadros, agora ~126; no Poco o m:lod_inimigos ficava em ~430 µs por quadro mesmo sem monstro perto): ~515 deles são
# vagas vazias (campo do mundo grande ainda sem modelo, criar_vaga, e vagas das dungeons,
# montar_vagas_dungeon), paradas no mesmo lugar até ganharem corpo (materializar, vestir_vaga). Agora a volta passa
# pelos que têm corpo, pelas vagas das casas da grade perto do centro da visão (INI_G m, com 1 m de folga além de
# LONGE_INIMIGO) e pelas vagas que estão marcadas perto, na mesma ordem da lista. Mesmo resultado: a vaga fora dessas
# casas está a mais de LONGE_INIMIGO + 1 m e já está marcada longe (as marcadas perto estão em _ini_vagas_perto), então
# a volta inteira não mexeria nela nem a poria na lista; as outras recebem a mesma conta, na mesma ordem.
const INI_G := 64.0 # m: casa da grade das vagas vazias
var _ini_n := -1 # o tamanho da lista dos monstros quando a grade foi feita
var _ini_sujo := true # uma vaga vazia ganhou corpo: a grade é refeita na próxima volta
var _ini_corpos := PackedInt32Array() # índices (em ordem) dos que têm corpo: entram em toda volta
var _ini_vagas := {} # Vector2i (casa) -> PackedInt32Array: índices das vagas vazias daquela casa
var _ini_vagas_perto := {} # índice -> true: vagas vazias marcadas perto (longe falso)
var _ini_vagas_todas := PackedInt32Array() # FPS parte 46: índices (em ordem) de todas as vagas vazias (online._lista_mexem)
var _ini_ver := 0 # FPS parte 46: sobe cada vez que a grade é refeita (online._lista_mexem refaz então a conta das vagas)
func _refazer_perto(hp: Vector3) -> void:
	inimigos_perto.clear()
	vagas_em_dia()
	var olhar := _ini_corpos.duplicate()
	var r := LONGE_INIMIGO + 1.0
	for ci in range(floori((hp.x - r) / INI_G), floori((hp.x + r) / INI_G) + 1):
		for cj in range(floori((hp.z - r) / INI_G), floori((hp.z + r) / INI_G) + 1):
			var l = _ini_vagas.get(Vector2i(ci, cj))
			if l != null:
				olhar.append_array(l)
	for i in _ini_vagas_perto:
		olhar.append(i)
	olhar.sort()
	var ant := -1
	for i in olhar:
		if i == ant: # a mesma vaga pela casa e pela lista das perto
			continue
		ant = i
		var e: Dictionary = inimigos[i]
		var longe: bool = e.no.position.distance_squared_to(hp) > LONGE_INIMIGO * LONGE_INIMIGO
		if longe != e.get("longe", false):
			e.longe = longe
			if e.anim:
				e.anim.active = not longe
			# FPS (varredura 2026-11-12, preset Alta): longe, o esqueleto do monstro ainda era conferido todo quadro pelo
			# motor (uns 120 no mapa, ~10% do quadro). Parado como o NPC longe; perto volta igual (o corpo já nem é desenhado)
			e.no.process_mode = Node.PROCESS_MODE_DISABLED if longe else Node.PROCESS_MODE_INHERIT
		if not longe:
			inimigos_perto.append(e)
		if e.get("vazio", false):
			if longe:
				_ini_vagas_perto.erase(i)
			else:
				_ini_vagas_perto[i] = true

# a grade das vagas em dia com a lista dos monstros (cresceu, ou uma vaga ganhou corpo: refaz)
func vagas_em_dia() -> void:
	if inimigos.size() != _ini_n or _ini_sujo:
		_separar_vagas()

func _separar_vagas() -> void:
	_ini_n = inimigos.size()
	_ini_sujo = false
	_ini_ver += 1
	_ini_corpos = PackedInt32Array()
	_ini_vagas_todas = PackedInt32Array()
	_ini_vagas_perto.clear()
	var g := {}
	for i in inimigos.size():
		var e: Dictionary = inimigos[i]
		if not e.get("vazio", false):
			_ini_corpos.append(i)
			continue
		_ini_vagas_todas.append(i)
		var p: Vector3 = e.no.position
		var k := Vector2i(floori(p.x / INI_G), floori(p.z / INI_G))
		if not g.has(k):
			g[k] = []
		g[k].append(i)
		if not e.get("longe", false): # (a vaga da dungeon nasce sem "longe": entra na próxima volta, como antes)
			_ini_vagas_perto[i] = true
	for k in g:
		g[k] = PackedInt32Array(g[k])
	_ini_vagas = g

# NPCs das vilas vivos (André 2026-11-27): o ferreiro bate na bigorna e para um pouco, os outros dão voltinhas curtas
# em volta da casa. Só os que aparecem (até NPC_LONGE) entram, e só os perto do herói começam algo (vida_npc.gd VIVO);
# herói perto ou conversa aberta: o NPC volta para o lugar fixo (o servidor confere loja e conserto de lá).
const NPCS_VIVOS := true
func npcs_vivos(hp: Vector3) -> void:
	if not NPCS_VIVOS:
		return
	if vida_npc == null:
		vida_npc = VidaNpc.new(self)
	var dt := get_process_delta_time()
	for n in npcs:
		if n.get("longe", false) or not is_instance_valid(n.no):
			continue
		vida_npc.passo(n, n.no.position.distance_squared_to(hp), dt)

# FPS (varredura 2026-11-12, preset Alta): monstro além da sombra (MONSTRO_ANIM_PERTO m; a sombra do Alta acaba em
# 20 m) anima como o NPC longe: a cada 2 quadros (a cada 3 além de MONSTRO_ANIM_LONGE m), no mesmo tempo total, e fora
# da câmera espera e anda tudo de uma vez ao voltar (como o NPC sem sombra, André 2026-11-12). Perto fica igual.
const MONSTRO_ANIM_PERTO := 20.0
const MONSTRO_ANIM_LONGE := 40.0
func anim_monstros_longe(hp: Vector3) -> void:
	var dt := get_process_delta_time()
	var q := Engine.get_process_frames()
	for i in inimigos_perto.size():
		var e: Dictionary = inimigos_perto[i]
		var an = e.get("anim")
		if an == null or not is_instance_valid(an) or e.get("longe", false):
			continue
		var d2: float = e.no.position.distance_squared_to(hp)
		var esp: bool = d2 > MONSTRO_ANIM_PERTO * MONSTRO_ANIM_PERTO
		if e.get("anim_esp") != (an if esp else null): # mudou de faixa (ou o corpo foi trocado: monstro da dungeon)
			e.anim_esp = an if esp else null
			anim_espacada(an, null, esp)
			e.anim_acc = 0.0
		if not esp:
			continue
		e.anim_acc = float(e.get("anim_acc", 0.0)) + dt
		var passo: int = 3 if d2 > MONSTRO_ANIM_LONGE * MONSTRO_ANIM_LONGE else 2
		if (q + i) % passo != 0:
			continue
		if fora_da_tela(e.no.position + Vector3(0, 1, 0)):
			e.anim_acc = minf(e.anim_acc, FORA_ACC_MAX)
		else:
			an.advance(e.anim_acc)
			e.anim_acc = 0.0

# barra de vida do monstro: some quando ele está com a vida cheia e longe. Nome só do alvo atual (o mais perto, que o
# golpe pega sozinho) e de quem está em combate (levou ou deu dano nos últimos 5 s): três monstros juntos não encavalam
func barras_perto() -> void:
	var alvo = null
	var md := 12.0
	for e in inimigos_perto: # os longe (outra clareira) nem entram (lod_inimigos)
		if e.estado != "morto" and not e.get("longe", false):
			var d0: float = e.no.position.distance_to(heroi.position)
			if d0 < md:
				md = d0
				alvo = e
	for e in inimigos_perto:
		if e.barra == null or e.estado == "morto" or e.get("longe", false): # longe (outra clareira) nem é desenhado
			continue
		var d: float = e.no.position.distance_to(heroi.position)
		var v: bool = e.barra.scale.x < 0.999 or d < 9.0
		var nome: Node3D = e.barra.get_parent().get_child(e.barra.get_index() - 2)
		nome.visible = e == alvo or e == h.alvo_fixo or float(e.get("combate", 0.0)) > tempo
		if e.barra.visible != v:
			e.barra.visible = v
			e.barra.get_parent().get_child(e.barra.get_index() - 1).visible = v
	empilhar_nomes()

# dois ou mais monstros a menos de 1,5 m: os nomes empilham (18 px entre eles) em vez de se encavalar;
# o "Firme!" fica no lugar do nome enquanto dura (direção de arte)
const NOME_OFFSET := 52.0
const NOME_PASSO := (14.0 + 18.0) * 72.0 / 14.0 # letra de 14 px + 18 px de espaço, em unidades da fonte (72)
const NOME_PASSO_M := 0.42 # m que cada nome empilhado sobe (com a barra junto)
func empilhar_nomes() -> void:
	var lista := []
	for e in inimigos_perto:
		if e.barra != null and e.estado != "morto" and not e.get("longe", false): # os de outras clareiras nem aparecem
			lista.append(e)
	# FPS (08/12, parte 7; perfil do combate online: ordenar a lista toda pela distância até a câmera era a maior parte
	# dos ~0,11 ms por quadro daqui no PC): a ordem só serve para contar, para cada um, os nomes VISÍVEIS que vêm antes
	# dele (mais perto da câmera) a menos de 1,5 m. Com as distâncias todas diferentes, "vem antes na ordem" é o mesmo que
	# "está mais perto", então a conta sai igual sem ordenar a lista. Com distância repetida (a ordem do empate é do
	# sort) ou sem câmera, faz como antes: ordena e "vem antes" = posição na lista
	var dist := PackedFloat64Array()
	var por_dist := false
	if camera:
		# a distância de cada um até a câmera é contada uma vez (antes, duas vezes em cada comparação)
		var cp: Vector3 = camera.global_position
		dist.resize(lista.size())
		for i in lista.size():
			dist[i] = lista[i].no.global_position.distance_to(cp)
		var ord := dist.duplicate()
		ord.sort()
		por_dist = true
		for i in range(1, ord.size()):
			if not (ord[i - 1] < ord[i]): # repetida (ou número inválido)
				por_dist = false
				break
		if not por_dist:
			var pares := []
			for i in lista.size():
				pares.append([dist[i], lista[i]])
			pares.sort_custom(func(a, b): return a[0] < b[0])
			for i in pares.size():
				lista[i] = pares[i][1]
	var nomes := []
	nomes.resize(lista.size())
	var vis := [] # posição na lista de quem está com o nome à mostra
	for i in lista.size():
		var nome: Label3D = lista[i].barra.get_parent().get_child(lista[i].barra.get_index() - 2)
		nomes[i] = nome
		if nome.visible:
			vis.append(i)
	for i in lista.size():
		var e = lista[i]
		var nome: Label3D = nomes[i]
		var k := 0
		for j in vis:
			if (dist[j] < dist[i]) if por_dist else (j < i):
				var o = lista[j]
				if Vector2(o.no.position.x - e.no.position.x, o.no.position.z - e.no.position.z).length() < 1.5:
					k += 1
		# nome, fundo e barra sobem juntos (4 px entre nome e barra continuam iguais)
		var y_pilha: float = float(e.get("alto", 1.95)) + k * NOME_PASSO_M # alto: o lobo é mais baixo
		# FPS: só mexe em quem mudou de altura (antes os 3 eram recolocados em todo quadro, cada um avisando o desenho).
		# y32 = como a altura fica guardada no nó (número de 32 bits): igual a ela = o mesmo lugar de antes
		var y32: float = Vector3(0.0, y_pilha, 0.0).y
		if nome.position.y != y32:
			nome.position.y = y_pilha
		if e.barra.position.y != y32:
			e.barra.position.y = y_pilha
		var fundo: Node3D = e.barra.get_parent().get_child(e.barra.get_index() - 1)
		if fundo.position.y != y32:
			fundo.position.y = y_pilha
		var c = combate._corpos.get(e.no)
		var firme_on: bool = c != null and c.firme_txt != null and is_instance_valid(c.firme_txt) and c.firme_txt.visible
		var na: float = 0.0 if firme_on else 1.0
		if nome.modulate.a != na:
			nome.modulate.a = na
		if nome.outline_modulate.a != nome.modulate.a:
			nome.outline_modulate.a = nome.modulate.a
		if firme_on:
			c.firme_txt.offset.y = nome.offset.y * 14.0 / 22.0
			c.firme_txt.position.y = nome.position.y

# Câmera não atravessa casa, telhado, pedra nem tronco: anda do herói até a câmera e para 0,2 m antes do que bater
# (copa de árvore deixa passar). Mesmas formas que o movimento usa (terreno.gd e obstáculos do mundo.json).
# sem_minerio: os veios de minério não puxam a câmera (André 2026-11-02: chegava perto e virava primeira pessoa)
# Desempenho (2026-11-03): antes, a cada passo de 0,2 m, juntava os 110 obstáculos do mapa com as árvores de perto e
# conferia as 22 pedras/casas do chão (uns 3 ms por quadro só na câmera, bem mais no celular). Agora separa uma vez só
# o que está perto da linha herói-câmera e confere só isso a cada passo (o resultado é o mesmo).
func distancia_livre(de: Vector3, dir: Vector3, ate: float, sem_minerio := false) -> float:
	var fim: Vector3 = de + dir * maxf(ate, 0.0)
	var a2 := Vector2(de.x, de.z)
	var b2 := Vector2(fim.x, fim.z)
	var perto: Array = []
	var vistos := {}
	for q in [de, (de + fim) * 0.5, fim]:
		for k in mov.perto_obstaculos(q.x, q.z) + mov.perto_na_mata(q.x, q.z):
			if vistos.has(k) or (k.has("veio") and mov.vazios.has(k.veio)): # veio esgotado não segura a câmera
				continue
			vistos[k] = true
			var c := Vector2(float(k.x), float(k.z))
			if Geometry2D.get_closest_point_to_segment(c, a2, b2).distance_to(c) < float(k.r) + 0.2:
				perto.append(k)
	var chao: Array = []
	# dentro de casa no modo jogo (André 2026-11-05, como no Quimera) a câmera não bate nas paredes nem no telhado da
	# casa: fica longe como lá fora e a parede que tapa a vista apaga (construcao.gd _telhados_visiveis)
	# modo construção (André 2026-11-13): a câmera flutuante também passa pelas peças das casas. Antes, no andar do
	# telhado, a mira fica logo abaixo do telhado e a linha até a câmera batia nele: a câmera colava nas vigas e o "−"
	# não afastava; no térreo batia no telhado escondido. De cima e de longe ela não entra na casa.
	var sem_casa: bool = construcao != null and (construcao.dentro_de_casa or construcao.ativo)
	# FPS (2026-11-07): só os sólidos das casas de 4 m que a linha cruza (terreno.gd solidos_em), não todos os do mapa
	# (cada parede e fundação construída é um sólido). Mesmo resultado: quem não toca a linha já ficava de fora.
	var cand := []
	var vistos_s := {}
	var G: float = terreno.SOL_G
	for i in range(floori(minf(a2.x, b2.x) / G), floori(maxf(a2.x, b2.x) / G) + 1):
		for j in range(floori(minf(a2.y, b2.y) / G), floori(maxf(a2.y, b2.y) / G) + 1):
			for r in terreno.solidos_em(i * G + 0.5, j * G + 0.5):
				if not vistos_s.has(r._i): # _i: número do sólido (a grade põe)
					vistos_s[r._i] = true
					cand.append(r)
	for r in cand:
		if sem_casa and r.get("obra", false):
			continue
		var c := Vector2(r.x, r.z)
		if Geometry2D.get_closest_point_to_segment(c, a2, b2).distance_to(c) <= r.R:
			chao.append(r)
	var t := 0.35
	# FPS (varredura 2026-11-12): a conta da caverna só quando a linha passa perto de alguma (era ~4 us por passo)
	var com_caverna: bool = terreno.caverna_na_caixa(Rect2(a2, Vector2.ZERO).expand(b2).grow(1.0))
	# FPS (08/12): o relevo de toda a caixa da linha (terreno.gd relevo_max_caixa) abaixo do ponto mais baixo dela menos
	# 0,25 m: nenhum ponto bate no chão nem na encosta, e a altura (~2 µs) e a caverna (que só baixa o chão) nem são
	# pedidas. Os sólidos de perto (chao) e as pedras e árvores (perto) continuam conferidos em cada ponto, como antes
	var y_baixo: float = minf(de.y + dir.y * t, de.y + dir.y * maxf(ate, t)) - 0.25 - terreno.FOLGA_CAIXA
	var sem_relevo: bool = terreno.relevo_max_caixa(minf(a2.x, b2.x) - 0.01, minf(a2.y, b2.y) - 0.01, maxf(a2.x, b2.x) + 0.01, maxf(a2.y, b2.y) + 0.01) <= y_baixo
	while t <= ate:
		var p := de + dir * t
		var h: float = -INF if sem_relevo else terreno.altura_montanha(p.x, p.z) # a encosta da montanha também segura a câmera (lago: fica acima da água)
		var cv: float = terreno.chao_caverna(p.x, p.z, p.y + 0.45) if com_caverna and not sem_relevo else NAN # dentro da caverna: o chão dela (o teto e as paredes seguram)
		if not is_nan(cv) and cv < h:
			h = cv
		for r in chao:
			h = maxf(h, terreno.altura_na(r, p.x, p.z, p.y))
		if h > p.y - 0.25:
			return max(0.6, t - 0.2)
		for k in perto:
			if p.y < float(k.get("alto", 4.0)) and Vector2(p.x - k.x, p.z - k.z).length() < float(k.r) + 0.2:
				return max(0.6, t - 0.2)
		if trabalho and not sem_minerio and trabalho.dentro_de_pedra(p):
			return max(0.6, t - 0.2)
		t += 0.2
	return ate

# inimigos não atravessam casas, pedras, árvores e o poço (como Simulacao.colidir no servidor)
func colidir_inimigo(no: Node3D) -> void:
	var p := no.position
	for lista in [mov.perto_obstaculos(p.x, p.z), mundo.rochasInimigo, mov.perto_na_mata(p.x, p.z)]: # só os de perto (desempenho)
		for k in lista:
			if k.has("veio") and mov.vazios.has(k.veio):
				continue # veio esgotado: não está mais lá
			if k.has("base") and p.y < float(k.base) - 2.5:
				continue # árvore em cima da montanha (o monstro está na caverna embaixo)
			var dx: float = p.x - k.x
			var dz: float = p.z - k.z
			var d := sqrt(dx * dx + dz * dz)
			var mm: float = k.r + 0.35
			if d < mm and d > 0:
				p.x = k.x + dx / d * mm
				p.z = k.z + dz / d * mm
	for k in mundo.casasInimigo:
		var dx: float = p.x - k.x
		var dz: float = p.z - k.z
		var lx: float = dx * k.cos - dz * k.sin
		var lz: float = dx * k.sin + dz * k.cos
		var px: float = k.hw - abs(lx)
		var pz: float = k.hd - abs(lz)
		if px <= 0 or pz <= 0:
			continue
		var nx := lx
		var nz := lz
		if px < pz:
			nx = (1.0 if lx >= 0 else -1.0) * k.hw
		else:
			nz = (1.0 if lz >= 0 else -1.0) * k.hd
		p.x = k.x + nx * k.cos + nz * k.sin
		p.z = k.z - nx * k.sin + nz * k.cos
	var lim: Vector2 = mov.limitar_ao_mapa(p.x, p.z, 2.2) # não passa das pedras que fecham o mapa (como Simulacao.colidir)
	p.x = lim.x
	p.z = lim.y
	no.position = p

# ---------- campo de caça (regra do Quimera, igual a Simulacao.passoCacas do servidor) ----------
# sempre caca.n monstros: a cada caca.passo s, se falta algum (o corpo já sumiu), nasce um ao acaso no campo, longe
# do herói; o próximo vem em caca.rapido s com menos da metade vivos, senão em caca.normal s
var cacas: Array = []
func montar_cacas() -> void:
	for ci in mundo.get("caca", []).size():
		var c: Dictionary = mundo.caca[ci]
		var k := {"def": c, "vagas": [], "nx": 0.0, "t": 0.0}
		for i in c.tipos.size():
			_a_criar.append(criar_vaga.bind(k, ci, i)) # um monstro por vez (criar_aos_poucos), na ordem do servidor
		cacas.append(k)

# FASE 3 (mundo grande): os campos novos (caca.mundo) são 20 campos x 11 monstros. Para o celular não carregar ~220
# monstros que estão a centenas de metros, cada vaga deles começa como um lugar vazio na lista (o v do servidor não
# muda) e o modelo só nasce quando o herói chega a MUNDO_PERTO m do campo (ou o servidor manda o monstro).
const MUNDO_PERTO := 140.0
func criar_vaga(k: Dictionary, ci: int, i: int) -> void:
	var c: Dictionary = k.def
	if c.get("mundo", false) and (heroi == null or Vector2(heroi.position.x - float(c.x), heroi.position.z - float(c.z)).length() > MUNDO_PERTO):
		var no := Node3D.new()
		no.visible = false
		no.position = Vector3(float(c.x), 0, float(c.z))
		add_child(no)
		inimigos.append({"no": no, "anim": null, "barra": null, "estado": "morto", "vida": 0.0, "vida_max": 1.0, "tipo": str(c.tipos[i]),
			"vazio": true, "longe": true, "centro": no.position, "alvo": no.position, "morreu": -999.0, "caca": ci, "_k": k, "_i": i})
		return
	_criar_vaga(k, ci, i)

# monta o modelo de uma vaga vazia do mundo grande no mesmo lugar da lista (inimigos[v])
func materializar(e: Dictionary) -> void:
	if not e.get("vazio", false) or not e.has("_k"): # vaga da dungeon: vestir_vaga
		return
	var k: Dictionary = e._k
	_criar_vaga(k, int(e.caca), int(e._i))
	var novo: Dictionary = inimigos.pop_back()
	k.vagas[k.vagas.find(novo)] = e
	e.no.queue_free()
	e.clear()
	e.merge(novo, true)
	_ini_sujo = true # FPS parte 45: deixou de ser vaga vazia (a grade das vagas é refeita na próxima volta)

var _mundo_t := 0.0
func materializar_perto(dt: float) -> void:
	_mundo_t -= dt
	if _mundo_t > 0.0 or heroi == null:
		return
	_mundo_t = 1.0
	var cv: Vector3 = centro_visao()
	var i := _vaga_perto(Vector2(cv.x, cv.z))
	var dp = DestinoPrevio.ponto()
	if i < 0 and dp != null: # teleporte a caminho (destino_previo.gd): os monstros de lá ganham corpo antes, no mesmo ritmo
		i = _vaga_perto(Vector2(dp.x, dp.z))
	if i >= 0:
		materializar(inimigos[i])
		# um corpo por vez, a cada 0,1 s (até 10 por segundo): montar um monstro (modelo, tinta, contorno, nome) leva
		# ~5 ms no PC e uns 20 ms no celular; antes saíam 3 no mesmo quadro (engasgo de ~60 ms chegando num campo)
		_mundo_t = 0.1

# a primeira vaga vazia do mundo grande (na ordem da lista) a menos de MUNDO_PERTO do ponto, ou -1. FPS parte 45: antes a
# procura passava pelos 641 lugares da lista a cada segundo; agora só pelas vagas das casas da grade perto (a mesma de
# _refazer_perto). Mesmo resultado: a vaga do mundo nasce com o centro no lugar do nó (criar_vaga) e os dois não mudam
# até ela ganhar corpo, então a vaga fora dessas casas está a mais de MUNDO_PERTO + 1 m.
func _vaga_perto(hp: Vector2) -> int:
	vagas_em_dia()
	var olhar := PackedInt32Array()
	var r := MUNDO_PERTO + 1.0
	for ci in range(floori((hp.x - r) / INI_G), floori((hp.x + r) / INI_G) + 1):
		for cj in range(floori((hp.y - r) / INI_G), floori((hp.y + r) / INI_G) + 1):
			var l = _ini_vagas.get(Vector2i(ci, cj))
			if l != null:
				olhar.append_array(l)
	olhar.sort()
	for i in olhar:
		var e: Dictionary = inimigos[i]
		if e.has("_k") and hp.distance_to(Vector2(e.centro.x, e.centro.z)) < MUNDO_PERTO:
			return i
	return -1

func _criar_vaga(k: Dictionary, ci: int, i: int) -> void:
	var c: Dictionary = k.def
	var tipo := str(c.tipos[i])
	var nv := int(c.get("nivel", 1))
	var nome: String = NOME_TIPO.get(tipo, "Inimigo") + ("  Nv %d" % nv if c.has("nivel") else "")
	var bv: Dictionary = c.get("visual", {}) if c.has("boss") and i == 0 else {} # boss de mundo (boss_mundo.gd): maior, outra cor, nome dele
	if not bv.is_empty():
		nome = "%s  Nv %d" % [str(bv.get("nome", nome)), nv]
	var e := criar_inimigo(MODELO_TIPO.get(tipo, "puglin"), ponto_caca(c, true, i / int(c.n)), nome, float(bv.get("esc", 1.0)) if not bv.is_empty() else float(ESCALA_TIPO.get(tipo, 1.0)))
	if not bv.is_empty():
		e.boss = str(c.boss)
		boss_mundo.vestir(e, bv)
	e.tipo = tipo
	e.nivel = nv
	for l in e.no.get_children(): # cor do nome pelo nível (Quimera); colorir_niveis troca quando o herói sobe
		if l is Label3D:
			l.modulate = cor_nivel(nv)
			break
	if tipo == "lobo": # bicho de quatro patas: nome e barra mais perto do lombo
		e.alto = 1.45 # local (o nó do boss já é escalado)
	var st: Dictionary = c.get("status", {}).get(tipo, {}) # vida e dano no nível do campo (statusInimigo do servidor)
	e.vida_max = float(st.get("vida", VIDA_INIMIGO.get(tipo, D.INIMIGO.vida)))
	e.dano = float(st.get("dano", D.INIMIGO.dmg))
	e.vida = e.vida_max
	e.caca = ci
	e.grupo = i / int(c.n) # grupos do campo (c.centros, c.rg): cada um com o seu relógio de nascer
	e.centro = e.no.position
	k.vagas.append(e)
	entrou_online(e)

# monstro que nasceu da fila (criar_aos_poucos) depois que o jogo já entrou na sala: fica como os outros ficaram ao
# entrar (online.ao_entrar), parado esperando a foto do servidor
func entrou_online(e: Dictionary) -> void:
	if online and online.ligado:
		e.estado = "vivo"
		e.seq = -1
		e.uma_vez = 0.0
		e.alvo = e.no.position

# Tela de carregamento mais curta (2026-11-03): o que antes nascia tudo de uma vez no _ready (os 111 monstros dos
# campos de caça e os espantalhos) entra numa fila e nasce aos poucos, poucos milissegundos por quadro.
var _a_criar: Array = [] # Callables, na ordem em que precisam entrar em inimigos (o v do servidor)
# Travada no primeiro passo (André 2026-11-13, "renasci na vila... logo que eu me desloquei, deu uma travada"): a capa
# saía com a fila ainda andando e os espantalhos (73 ms no PC, todos juntos) e os monstros da Caverna da Montanha
# (11 ms) nasciam meio segundo depois, bem quando o herói começava a andar. Agora cada um é um item da fila, a capa
# espera a fila acabar (online.gd) e, atrás da capa, a fila anda com mais tempo por quadro (ninguém vê o jogo ainda).
const CRIAR_US := 4000 # µs por quadro com o jogo na tela
# atrás da capa (a arte de entrada ou o "Conectando…"; André 2026-11-13, entrada mais curta: na tela "Entrar como…" a
# fila também anda rápido, enquanto ele lê e toca em Entrar)
const CRIAR_CAPA_US := 12000
# atrás do "Entrando…" só o círculo gira: anda mais por quadro (24/12: durante a animação da abertura a fila fica parada)
const CRIAR_ENTRANDO_US := 28000
func criar_aos_poucos() -> void:
	var t0 := Time.get_ticks_usec()
	var limite: int = CRIAR_ENTRANDO_US if online and online._cobrindo else CRIAR_CAPA_US if online and online.capa and online.capa.visible else CRIAR_US
	while not _a_criar.is_empty() and Time.get_ticks_usec() - t0 < limite:
		var c: Callable = _a_criar.pop_front()
		var t1 := Time.get_ticks_usec()
		c.call()
		if lentidao:
			lentidao.ev("fila:" + str(c.get_method()), t1)

# próximo da fila é um morador da vila (vestir pesa até ~1 s no PC): a abertura espera eles no preto (abertura_simbolo.gd)
func npc_na_fila() -> bool:
	return not _a_criar.is_empty() and str(_a_criar[0].get_method()) == "criar_npc"

# os que não couberam na espera vão para o fim da fila: não travam os botões assim que o painel aparece (a ordem dos
# monstros não muda; a capa espera a fila inteira)
func npcs_por_ultimo() -> void:
	var npcs_fila := _a_criar.filter(func(c): return str(c.get_method()) == "criar_npc")
	if not npcs_fila.is_empty():
		_a_criar = _a_criar.filter(func(c): return str(c.get_method()) != "criar_npc") + npcs_fila

# ainda tem monstro ou espantalho para nascer (a fila de cima ou os monstros da Caverna da Montanha) ou mini vila perto
# por montar (vilas_mundo.gd, 6 ms no PC): a capa espera
func montando() -> bool:
	if not _a_criar.is_empty():
		return true
	if vilas_mundo != null and vilas_mundo.pendente():
		return true
	if nevoa != null and nevoa.pendente():
		return true
	return caverna != null and caverna.monstros_pendentes()

# Os modelos grandes (vila, corpos, monstros) começam a carregar todos juntos, em várias linhas do processador, logo no
# começo. Quando o código chega no load() de cada um, só espera o que ainda falta (antes era um depois do outro).
#
# Godot 4.7 (André 2026-11-12, "fica só procurando atualização"): com o cache de shaders vazio (1ª abertura) esses
# carregamentos em segundo plano disputam as linhas de fundo com o preparo dos shaders e o jogo para antes do primeiro
# quadro, com ou sem sub-linhas. Testado com o APK 2006 e cache vazio: sem o pré-carregamento abre em ~1 min (no PC de
# teste, sem placa de vídeo); com ele, nem em 7 min. No 4.7 cada load() carrega na hora, como era antes.
# Entrada (2026-12-17): o penteado, o rosto e o formato do olho escolhidos (cabelo e rosto de outro modelo, penteado.gd
# e rosto.gd) abriam o modelo doador no passo "aparencia", parados na linha principal (PC: penteado 0,39 s, rosto e
# olho ~0,05 s cada; no Poco ~1,5 s dos 2,3-3 s do passo). Agora eles são pedidos numa linha de fundo logo no começo da
# entrada, lidos da aparência salva no celular; até o passo "aparencia" (vila, chão, herói, menus: alguns segundos) já
# chegaram e só montam. O mesmo arquivo e a mesma conta: sai igual. Se ainda não chegou, carrega na hora como antes
# (nunca espera a linha de fundo, #423).
func pedir_aparencia_salva() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(ARQUIVO_APARENCIA) != OK:
		return
	var a = JSON.parse_string(str(cfg.get_value("heroi", "aparencia", "{}")))
	if not a is Dictionary:
		return
	# os corpos do criador (ruiva, cabelo_m) não: o herói abre o mesmo arquivo agora, e a linha principal esperando um
	# carregamento de fundo pode travar no 4.7 (#423)
	var corpos: Array = P.dados.criador.get("corpos", ["ruiva"])
	if a.get("penteado") != null and str(a.penteado) != "" and not str(a.penteado) in corpos:
		preload("res://penteado.gd").pedir(str(a.penteado))
	for k in ["rosto", "olho"]:
		if a.get(k) != null and str(a[k]) != "" and not str(a[k]) in corpos:
			preload("res://rosto.gd").pedir(str(a[k]))

func pre_carregar() -> void:
	if Engine.get_version_info().hex >= 0x040700:
		return
	var lista := ["res://modelos/vila.glb", "res://modelos/ruiva.glb", "res://treino3d/Dummy.gltf", "res://modelos/arma_espada.glb",
		"res://armas3d/espada.glb", "res://armas3d/cajado.glb"]
	for n in mundo.get("npcs", []):
		lista.append("res://modelos/%s.glb" % MODELO_NPC.get(n.id, str(n.get("visual", "vivi"))))
	for t in MODELO_TIPO.values():
		lista.append("res://modelos/%s.glb" % t)
	var vistos := {}
	for p in lista:
		if not vistos.has(p) and ResourceLoader.exists(p):
			vistos[p] = true
			ResourceLoader.load_threaded_request(p, "", true)

# ponto ao acaso no campo (até caca.ate do raio), longe do herói e fora de árvore, pedra e veio
func ponto_caca(c: Dictionary, inicio := false, grupo := 0):
	var cx := float(c.x)
	var cz := float(c.z)
	var rmax: float = float(c.r) * float(c.ate)
	if c.has("centros"): # campo com grupos: nasce em volta do centro do grupo
		cx = float(c.centros[grupo][0])
		cz = float(c.centros[grupo][1])
		rmax = float(c.rg)
	for t in 8:
		var a := randf() * TAU
		var r: float = sqrt(randf()) * rmax
		var p := Vector3(cx + cos(a) * r, 0, cz + sin(a) * r)
		if c.has("tunel") and terreno: # covil dentro de caverna do mundo grande: no chão dela, longe da parede
			var cv: Dictionary = terreno.no_tunel(p.x, p.z)
			if cv.is_empty() or cv.id != str(c.tunel) or float(cv.d) > float(cv.l) - 1.0:
				continue
			p.y = float(cv.y)
		elif c.get("mundo", false) and terreno: # campo do mundo grande (FASE 3): platô acima do 0
			p.y = maxf(0.0, terreno.relevo(p.x, p.z))
		if not inicio and heroi and Vector2(p.x - heroi.position.x, p.z - heroi.position.z).length() < float(c.longe):
			continue
		var livre := true
		for k in mundo.obstaculos:
			if Vector2(p.x - float(k.x), p.z - float(k.z)).length() < float(k.r) + 0.8:
				livre = false
				break
		if livre:
			return p
	if inicio and c.has("tunel") and terreno: # covil: o meio da sala, no chão da caverna
		var cv0: Dictionary = terreno.no_tunel(float(c.x), float(c.z))
		return Vector3(float(c.x), float(cv0.get("y", 0.0)), float(c.z))
	return null if not inicio else Vector3(float(c.x), maxf(0.0, terreno.relevo(float(c.x), float(c.z))) if c.get("mundo", false) and terreno else 0.0, float(c.z))

func passo_cacas(dt: float) -> void:
	for k in cacas:
		var c: Dictionary = k.def
		k.t -= dt
		if k.t > 0.0:
			continue
		k.t = float(c.passo)
		var nxg: Array = k.get("nxg", [])
		for g in int(c.get("grupos", 1)):
			var vivos := 0
			var vaga = null
			for e in k.vagas:
				if int(e.get("grupo", 0)) != g:
					continue
				if e.estado != "morto":
					vivos += 1
				elif vaga == null and tempo - e.get("morreu", 0.0) >= float(c.corpo):
					vaga = e
			while nxg.size() <= g:
				nxg.append(0.0)
			if vaga == null or tempo < float(nxg[g]):
				continue
			var p = ponto_caca(c, false, g)
			if p == null:
				nxg[g] = tempo + float(c.rapido)
				continue
			nxg[g] = tempo + (float(c.rapido) if vivos < int(c.n) / 2.0 else float(c.normal))
			var e: Dictionary = vaga
			e.vida = e.vida_max
			e.estado = "vagar"
			e.no.position = p
			e.centro = p
			e.alvo = p
			e.barra.visible = true
			e.barra.scale.x = 1.0
			e.barra.get_parent().get_child(e.barra.get_index() - 1).visible = true
			e.anim.play("espada_parada", 0.2)
			combate.voltou(e.no)
		k.nxg = nxg

# ---------- espantalho de treino (pedido do André 2026-11-03) ----------
# Ao lado da ferraria (mundo.treino, de shared/dados.js MAPA_CLAREIRA.treino). Apanha de tudo e mostra o dano, mas
# não anda, não bate, não morre (a vida acaba e volta cheia na hora; parado `volta` s sem apanhar, enche de novo)
# e não dá XP nem item. Online quem decide é o servidor (Simulacao.ferirTreino); aqui é o mesmo sem internet.
# Modelo: Dummy do Fantasy Props MegaKit (Quaternius, CC0), em treino3d/. O balanço do golpe é a mola de combate.gd.
const ANIMS_TREINO := ["parada", "espada_parada", "andar", "corrida", "apanhar", "morrer", "golpe1", "golpe2"]
# um espantalho por item da fila (criar_aos_poucos): todos juntos eram 73 ms num quadro só (no PC)
func montar_treino() -> void:
	for t in mundo.get("treino", []):
		_a_criar.append(montar_um_treino.bind(t))
	_a_criar.append(montar_vagas_dungeon)

# Dungeons de Aethra (shared/corrida.js): lugares vazios na lista, no v que o servidor reservou (depois do espantalho)
# para os monstros das corridas. O corpo nasce quando o monstro chega na foto (vestir_vaga).
func montar_vagas_dungeon() -> void:
	var dv: Dictionary = mundo.get("dungeon_vagas", {})
	if dv.is_empty():
		return
	if inimigos.size() != int(dv.v):
		push_warning("vagas das dungeons fora do lugar na lista: %d != %d" % [inimigos.size(), int(dv.v)])
	var n := int(dv.n)
	for i in n:
		var no := Node3D.new()
		no.visible = false
		add_child(no)
		inimigos.append({"no": no, "anim": null, "barra": null, "estado": "morto", "vida": 0.0, "vida_max": 1.0, "tipo": "",
			"vazio": true, "vaga_dungeon": true, "centro": no.position, "alvo": no.position, "morreu": -999.0})

# o monstro da corrida da dungeon chegou (ou trocou de bicho na mesma vaga): monta o corpo no lugar inimigos[v]
func vestir_vaga(v: int, c: Dictionary) -> void:
	var e: Dictionary = inimigos[v]
	var tipo := str(c.get("tipo", "puglin"))
	var nv := int(c.get("nivel", 1))
	var dg := c.has("cr") # monstro da corrida de uma dungeon (shared/corrida.js): o Warrok é elite, o chefe vem com bm
	var nome: String = NOME_TIPO.get(tipo, "Inimigo") + "  Nv %d" % nv
	var esc := 1.0
	if dg and c.has("bm"): # chefe da dungeon (Gorrak): nome dele e tamanho de boss
		nome = str(c.get("nome", "Chefe")) + "  Nv %d" % nv
		esc = float(c.get("esc", 1.7))
	var pos := Vector3(float(c.x), float(c.get("y", 0.0)), float(c.z))
	var novo := criar_inimigo(MODELO_TIPO.get(tipo, "puglin"), pos, nome, esc)
	inimigos.pop_back()
	novo.tipo = tipo
	novo.nivel = nv
	novo.vaga_dungeon = true
	novo.bm_dg = str(c.get("bm", "")) if dg else ""
	novo.centro = pos
	novo.vida_max = float(c.get("vidaMax", c.get("vida", 1.0)))
	novo.vida = float(c.get("vida", novo.vida_max))
	for l in novo.no.get_children():
		if l is Label3D:
			l.modulate = cor_nivel(nv)
			break
	if tipo == "lobo":
		novo.alto = 1.45
	e.no.queue_free()
	e.clear()
	e.merge(novo, true)
	_ini_sujo = true # FPS parte 45: a vaga ganhou corpo (a grade das vagas é refeita na próxima volta)
	entrou_online(e)

func montar_um_treino(t: Dictionary) -> void:
	if inimigos.size() != int(t.v): # o v do servidor é a posição na lista (depois das vagas da caça)
		push_warning("espantalho fora do lugar na lista: %d != %d" % [inimigos.size(), int(t.v)])
	inimigos.append(criar_espantalho(t))
	entrou_online(inimigos[-1])

func criar_espantalho(t: Dictionary) -> Dictionary:
	var no := Node3D.new()
	no.name = "Espantalho"
	add_child(no)
	var cena = load("res://treino3d/Dummy.gltf")
	if cena:
		var corpo: Node3D = cena.instantiate()
		no.add_child(corpo)
		pintar(corpo, false) # mesmo jeito pintado (toon) dos objetos da vila
	var pos := Vector3(float(t.x), 0, float(t.z))
	pos.y = terreno.altura(pos.x, pos.z) if terreno else 0.0
	no.position = pos
	no.rotation.y = float(t.get("ry", 0.0))
	# as mesmas animações que os monstros têm (o código de combate e o online chamam pelo nome); são paradas:
	# quem balança o espantalho no golpe é a mola de combate.gd (reacao)
	var ap := AnimationPlayer.new()
	ap.name = "AnimationPlayer"
	var lib := AnimationLibrary.new()
	for nome in ANIMS_TREINO:
		var a := Animation.new()
		a.length = 0.45 if nome == "apanhar" else 1.0
		a.loop_mode = Animation.LOOP_NONE if nome == "apanhar" else Animation.LOOP_LINEAR
		lib.add_animation(nome, a)
	ap.add_animation_library("", lib)
	no.add_child(ap)
	ap.play("parada")
	var vida := float(t.get("vida", 1000))
	var e := {"no": no, "anim": ap, "vida": vida, "centro": pos, "estado": "treino", "t": 0.0, "alvo": pos, "cd": 0.0, "golpe": -1.0,
		"vida_max": vida, "tipo": str(t.get("tipo", "espantalho")), "treino": true, "volta": float(t.get("volta", 4.0)),
		"parado": 0.0, "lento": 0.0, "lento_k": 0.0, "vuln": 0.0, "vuln_k": 0.0, "puxao": Vector3.ZERO, "puxao_t": 0.0}
	e.barra = barra_vida(no, str(t.get("nome", "Espantalho de treino")), Color(0.85, 0.62, 0.25))
	nome_legivel(no)
	return e

# sem internet: o golpe no espantalho (como Simulacao.ferirTreino) — dano, número, tranco e efeitos; nunca morre
func ferir_treino(e: Dictionary, dmg: float, de: Vector3, hab = null) -> void:
	trabalho.combate()
	dmg *= randf_range(0.85, 1.15)
	var crit: bool = randf() < P.st.critico
	if crit:
		dmg = dmg * 2.0 + float(P.st.get("danoCritico", 0)) # + dano crítico do equipamento (André 2026-11-17)
	if e.vuln > tempo:
		dmg *= 1.0 + e.vuln_k
	if h.get("contra_ate", 0.0) > tempo:
		dmg *= float(D.COMBATE.contraK)
		crit = true
		h.contra_ate = 0.0
	dmg = max(1.0, round(dmg))
	e.vida -= dmg
	if e.vida <= 0.0:
		e.vida = e.vida_max # acabou a vida: volta cheia na hora
	e.golpe_t = tempo
	e.combate = tempo + 5.0
	fx.numero(e.no.position, dmg, Color(1, 0.72, 0.25) if crit else Color(1, 0.95, 0.6), crit)
	var basico_hab: bool = hab is Dictionary and hab.has("combo")
	impacto_golpe(e.no.position, h.golpe_forte or not basico_hab, crit, basico_hab and h.modo == "Espada", tiro_basico(hab))
	piscar(e.no)
	combate.reacao(e.no, de, h.golpe_forte or not basico_hab)
	e.barra.scale.x = max(0.001, e.vida / e.vida_max)
	if hab is Dictionary:
		if hab.has("lento"):
			e.lento = tempo + hab.lento.dur
			e.lento_k = hab.lento.k
		if hab.has("vulneravel"):
			e.vuln = tempo + hab.vulneravel.dur
			e.vuln_k = hab.vulneravel.k
		for k in ["atordoa", "congela"]:
			if hab.has(k):
				e.parado = max(e.parado, tempo + hab[k])
				fx.status(e.no, k, hab[k])

# sem internet: o espantalho fica plantado; parado um tempo sem apanhar, a vida enche de novo
func passo_treino(e: Dictionary) -> void:
	if e.estado == "morto": # um servidor sem espantalho escondeu ele (online.aplicar_foto): sem internet ele volta
		e.estado = "treino"
		e.no.visible = true
		e.barra.visible = true
		e.barra.get_parent().get_child(e.barra.get_index() - 1).visible = true
	if e.parado > tempo:
		return
	if e.vida < e.vida_max and tempo - e.get("golpe_t", -99.0) > e.volta:
		e.vida = e.vida_max
		e.barra.scale.x = 1.0

# entrou no campo de caça ou na zona de mineração: aviso com o nome (como o Quimera: "Zona de caça: ...")
var _zona_atual := ""
# a capa (carregando ou tela inicial) está na frente: o jogador ainda não está no mundo (André 2026-12-24)
func coberto() -> bool:
	return online != null and online.capa != null and online.capa.visible

func avisar_zona() -> void:
	var z := ""
	if coberto(): # o nome do lugar aparece quando a capa sair
		_zona_atual = ""
		return
	# na caverna ou dungeon (André 2026-12-08): é outro mundo, os avisos do mapa de cima não aparecem
	if not terreno.dentro_caverna(heroi.position.x, heroi.position.z, heroi.position.y + 0.3).is_empty():
		_zona_atual = ""
		return
	z = _zona_em(heroi.position.x, heroi.position.z)
	if z != _zona_atual:
		_zona_atual = z
		if z != "":
			hud.aviso(z)

# o aviso de zona em (x, z): vale a última zona de caça (mundo.caca) que contém o ponto e, por cima, a última mina
# (mundo.mina, com 1 m a mais). FPS (08/12, perfil online: ~0,13 ms por quadro no PC, umas 3x isso no celular): eram
# as 157 zonas olhadas todo quadro, cada uma lendo o dicionário. Agora uma grade de ZONA_G m guarda, por casa, as zonas
# cuja caixa (com folga) encosta nela, em ordem, e só essas fazem a MESMA conta: Vector2(x - cx, z - cz).length() < r.
# Fora da caixa a conta daria falso (a folga cobre o arredondamento do Vector2 em float32), então a resposta é igual.
const ZONA_G := 64.0
const ZONA_FOLGA := 0.05
var _zn_fonte: Array = [] # [mundo.caca, mundo.mina] de onde a grade saiu (lista trocada: monta de novo)
var _zn_grade := {} # Vector2i -> PackedInt32Array (índices nas listas abaixo, em ordem)
var _zn_x := PackedFloat64Array()
var _zn_z := PackedFloat64Array()
var _zn_r := PackedFloat64Array()
var _zn_texto := PackedStringArray()
func _zona_em(x: float, z: float) -> String:
	var cc = mundo.get("caca")
	var mn = mundo.get("mina")
	if _zn_fonte.size() != 2 or not is_same(cc, _zn_fonte[0]) or not is_same(mn, _zn_fonte[1]):
		_zonas_montar(cc, mn)
	var l = _zn_grade.get(Vector2i(floori(x / ZONA_G), floori(z / ZONA_G)))
	if l == null:
		return ""
	var r := ""
	for i in (l as PackedInt32Array):
		if Vector2(x - _zn_x[i], z - _zn_z[i]).length() < _zn_r[i]:
			r = _zn_texto[i]
	return r

func _zonas_montar(cc, mn) -> void:
	_zn_fonte = [cc, mn]
	_zn_x = PackedFloat64Array()
	_zn_z = PackedFloat64Array()
	_zn_r = PackedFloat64Array()
	_zn_texto = PackedStringArray()
	for c in (cc if cc is Array else []):
		_zn_x.append(float(c.x))
		_zn_z.append(float(c.z))
		_zn_r.append(float(c.r))
		_zn_texto.append("Zona de caça: " + str(c.nome))
	for c in (mn if mn is Array else []):
		_zn_x.append(float(c.x))
		_zn_z.append(float(c.z))
		_zn_r.append(float(c.r) + 1.0)
		_zn_texto.append("Mineração: " + str(c.nome))
	var g := {}
	for i in _zn_x.size():
		var f: float = _zn_r[i] + ZONA_FOLGA
		for cj in range(floori((_zn_z[i] - f) / ZONA_G), floori((_zn_z[i] + f) / ZONA_G) + 1):
			for ci in range(floori((_zn_x[i] - f) / ZONA_G), floori((_zn_x[i] + f) / ZONA_G) + 1):
				var k := Vector2i(ci, cj)
				if not g.has(k):
					g[k] = []
				g[k].append(i)
	for k in g:
		g[k] = PackedInt32Array(g[k])
	_zn_grade = g

var _ativos: Array = [] # monstros perto do herói (os de outras clareiras ficam parados, sem pensar)
func atualizar_inimigos(dt: float) -> void:
	passo_cacas(dt)
	_ativos = []
	for e in inimigos:
		if (e.get("longe", false) and e.estado != "apanhar") or e.get("vazio", false): # vaga ainda sem corpo (chegou de teleporte)
			continue
		_ativos.append(e)
		if not e.get("treino", false): # o espantalho não sai do lugar
			colidir_inimigo(e.no)
	separar_inimigos()
	for e in _ativos:
		if e.get("treino", false):
			passo_treino(e)
			continue
		e.t -= dt
		e.cd -= dt
		var no: Node3D = e.no
		if e.puxao_t > 0.0: # puxado pelo vórtice
			e.puxao_t -= dt
			no.position += e.puxao * dt
		# atordoado ou congelado: fica parado (congelado até a animação para)
		if e.estado != "morto" and e.parado > tempo:
			continue
		if e.anim.speed_scale != 1.0:
			e.anim.speed_scale = 1.0
		match e.estado:
			"morto":
				if e.has("caca"): # campo de caça: quem volta é passo_cacas (outra vaga, outro lugar)
					continue
				if e.t <= 0.0:
					e.vida = e.vida_max
					e.estado = "vagar"
					no.position = e.centro
					e.barra.visible = true
					e.barra.scale.x = 1.0
					e.barra.get_parent().get_child(e.barra.get_index() - 1).visible = true
					e.anim.play("espada_parada", 0.2)
					combate.voltou(no)
				continue
			"apanhar":
				if e.t <= 0.0:
					e.estado = "perseguir"
				continue
		var ate: Vector3 = heroi.position - no.position
		ate.y = 0
		var d := ate.length()
		if totem and totem.seguro(heroi.position): # área segura do totem: o monstro não persegue nem acerta
			d = 999.0
		var dy: float = abs(heroi.position.y - no.position.y)
		if e.golpe >= 0.0: # corte em andamento: preparo devagar, depois acerta perto da metade (como no servidor)
			e.golpe += dt
			if e.get("preparo", 0.0) > 0.0 and e.golpe >= e.preparo: # fim do preparo: o golpe sai rápido
				e.preparo = 0.0
				var pos_a: float = e.anim.current_animation_position
				e.anim.play(e.anim.current_animation, 0.0, D.COMBATE.golpeTs)
				e.anim.seek(pos_a, true)
			if e.golpe > e.golpe_at and not e.get("acertou", false):
				e.acertou = true
				if h.morto <= 0.0 and mov.esc == null and d < 6.0 and (mov.arrancada != null or acao.get("nome", "") == "rolar"):
					h.contra_ate = tempo + D.COMBATE.contraDur # rolou ou deu dash na hora: esquiva e contra-ataque
					combate.esquiva(heroi)
				elif d < 2.4 and dy < 1.3 and h.morto <= 0.0 and mov.esc == null:
					var nv_e: int = int(e.get("nivel", P.prog.nivel)) # diferença de nível (Quimera): dano e teto por golpe
					ferir_heroi(float(e.get("dano", D.INIMIGO.dmg)) * dano_monstro_nivel(nv_e), teto_monstro_nivel(nv_e, e.get("tipo", "") in CHEFES))
					e.combate = tempo + 5.0
					e.comigo = tempo
			if e.golpe > e.golpe_dur:
				e.golpe = -1.0
			continue
		if e.get("vez", false) and (h.morto > 0.0 or d > 5.0):
			e.vez = false
		# no máximo COMBATE.aoMesmoTempo batem juntos; os outros rodeiam a COMBATE.roda m esperando a vez
		var na_vez := 0
		for o in inimigos:
			if o != e and o.estado != "morto" and o.get("vez", false):
				na_vez += 1
		var folga: bool = e.get("folga_ate", 0.0) > tempo # acabou de passar a vez: recua um pouco para outro entrar
		if h.morto <= 0.0 and not e.get("vez", false) and (folga or na_vez >= int(D.COMBATE.aoMesmoTempo)) and d < D.COMBATE.roda + 1.2:
			no.rotation.y = lerp_angle(no.rotation.y, atan2(ate.x, ate.z), min(1.0, dt * 8.0))
			var lado_r: float = 1.0 if inimigos.find(e) % 2 == 1 else -1.0
			var lado_v := Vector3(ate.z, 0, -ate.x).normalized() * lado_r * D.COMBATE.rodaVel
			no.position += (lado_v + ate.normalized() * (d - D.COMBATE.roda) * 1.5) * dt
			if e.anim.current_animation != "andar":
				e.anim.play("andar", 0.15)
		elif h.morto <= 0.0 and d < D.INIMIGO.visao:
			no.rotation.y = lerp_angle(no.rotation.y, atan2(ate.x, ate.z), min(1.0, dt * 8.0))
			if d > D.INIMIGO.alcance or dy >= 1.3:
				if d > 1.2:
					var longe: bool = d > float(D.COMBATE.chegarDist) # vai para cima correndo; só anda no último passo
					var v: float = (float(D.COMBATE.perseguir) if longe else float(D.COMBATE.chegar)) * ((1.0 - e.lento_k) if e.lento > tempo else 1.0)
					no.position += ate.normalized() * v * dt
					var a := "corrida" if longe else "andar"
					if e.anim.current_animation != a:
						e.anim.play(a, 0.15)
				elif e.anim.current_animation != "espada_parada":
					e.anim.play("espada_parada", 0.2)
			elif e.cd <= 0.0:
				e.cd = D.INIMIGO.ataque_cd
				e.golpe = 0.0
				e.acertou = false
				e.vez = true
				# preparo: o braço vai para trás bem devagar e o corpo acende vermelho; depois o golpe sai rápido
				var g := "golpe1" if randf() < 0.5 else "golpe2"
				var C: Dictionary = D.COMBATE
				var pr: float = float(C.preparo.get(e.tipo, 0.5))
				var L: float = e.anim.get_animation(g).length
				e.preparo = pr
				e.golpe_at = pr + max(0.05, L * C.acerto - pr * C.preparoTs) / C.golpeTs
				e.golpe_dur = pr + max(0.1, L - pr * C.preparoTs) / C.golpeTs
				e.cd = e.golpe_at + randf_range(float(C.cdMin), float(C.cdMax)) # Quimera: próximo golpe conta do acerto
				e.anim.play(g, 0.08, C.preparoTs)
				combate.preparo(no, pr)
				if randf() < 0.5:
					e.vez = false # passa a vez para quem está rodeando
					e.folga_ate = tempo + e.golpe_dur + float(D.COMBATE.folga)
			elif e.anim.current_animation != "espada_parada":
				e.anim.play("espada_parada", 0.2)
		else:
			# passeia perto de onde nasceu
			if e.t <= 0.0:
				e.t = randf_range(2.0, 5.0)
				e.alvo = e.centro + Vector3(randf_range(-3, 3), 0, randf_range(-3, 3))
			var ir: Vector3 = e.alvo - no.position
			ir.y = 0
			if ir.length() > 0.3:
				no.position += ir.normalized() * 1.2 * dt
				no.rotation.y = lerp_angle(no.rotation.y, atan2(ir.x, ir.z), min(1.0, dt * 6.0))
				if e.anim.current_animation != "andar":
					e.anim.play("andar", 0.2)
			elif e.anim.current_animation != "espada_parada":
				e.anim.play("espada_parada", 0.2)

func ferir_heroi(dmg: float, teto := 99.0) -> void:
	trabalho.combate()
	if trabalho.coletando != null:
		trabalho.parar(false)
	dmg = max(1.0, round(dmg * (1.0 - P.st.reducao)))
	dmg = max(1.0, min(dmg, round(float(P.st.vidaMax) * teto))) # um golpe não tira mais que o teto da vida (Quimera)
	if h.escudo > 0.0 and h.escudo_ate > tempo: # Escudo Arcano segura primeiro
		var seg: float = min(h.escudo, dmg)
		h.escudo -= seg
		dmg -= seg
		if h.escudo <= 0.0:
			fx.escudo_fim(heroi)
		if dmg <= 0.0:
			fx.numero(heroi.position, 0, Color(1, 0.9, 0.5))
			return
	h.vida -= dmg
	fx.numero(heroi.position, dmg, Color(1, 0.45, 0.4))
	apanhou()
	if acao.is_empty() and mov.esc == null and h.vida > 0.0: # a heroína sente o golpe (online vem do servidor igual)
		heroi_anim.play("apanhar", 0.05, 1.4)
	if h.vida <= 0.0:
		h.vida = 0.0
		h.morto = D.HEROI.renascer
		acao = {}
		volta.cancelar("")
		montar_lobo(false, false) # caiu: desce do lobo (o servidor também)
		heroi_anim.play("morrer", 0.1)
		if not on(): # penalidade (André 2026-11-05): online quem tira o ouro e desgasta é o servidor
			_penalidade_txt = P.penalidade_morte()

# caído (André 2026-11-05: "fiquei paralisado no céu"): antes, morto, nada do corpo andava, então a mistura da
# animação não ia para a de morte e o herói ficava duro em pé, ou parado no ar se caiu pulando. Agora a gravidade
# continua (desce até o chão) e a animação de morte (Mixamo, cai de costas) toca até o fim e fica deitada.
var _penalidade_txt := "" # sem internet: o que a morte custou, avisado quando levanta
func corpo_caido(dt: float) -> void:
	if mov.esc != null:
		mov.soltar()
	mov.arrancada = null
	mov.manobra = null
	mov.vx = 0.0
	mov.vz = 0.0
	mov.passo_vertical(dt)
	heroi.position = mov.posicao()
	if heroi_anim.current_animation != "morrer" and heroi_anim.has_animation("morrer"):
		heroi_anim.play("morrer", 0.1)
	heroi_anim.mirando = false
	heroi_anim.guarda_cajado = false
	heroi_anim.atualizar(dt, 0.0)
	mao_fechada.peso = move_toward(mao_fechada.peso, 0.0, dt * 8.0)
	if h.modo == "Magia" and montaria == null and cajado.visible and cajado.get_parent() == heroi: # o cajado cai junto com a mão (não fica no ar)
		cajado.global_transform = Armas.pose_na_mao(heroi_esq, mao_direita, heroi, heroi_anim.peso_guarda())

# o herói levou dano: tranco na câmera, som e vibração (offline e online)
func apanhou() -> void:
	mov.fechar_planador() # levou golpe planando: cai
	volta.cancelar("Atacado! A volta para a vila parou")
	cam.tremer(0.45)
	hud.levou_dano()
	if expressao:
		expressao.levou_dano()
	sons.tocar("apanhar", -2.0, 0.1)
	vibrar(60)

# ---------- versão do jogo sempre à vista, desde a tela de carregamento (André 2026-11-09) ----------
func montar_versao() -> void:
	var tela := CanvasLayer.new()
	tela.layer = 50 # por cima de tudo (capa de login, HUD, menus); é pequeno e não pega toque
	add_child(tela)
	var l := Label.new()
	var n := str(load("res://versao.gd").NUMERO)
	l.text = Idioma.frase("versão " + (n if n != "" else "dev"))
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l.add_theme_font_size_override("font_size", 13)
	l.add_theme_color_override("font_color", Color(1, 1, 1, 0.75))
	l.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.75))
	l.add_theme_constant_override("outline_size", 3)
	l.anchor_top = 1.0
	l.anchor_bottom = 1.0
	l.offset_left = 16
	l.offset_top = -26
	l.offset_right = 200
	l.offset_bottom = -6
	tela.add_child(l)

# ---------- teste de desempenho (botão Teste) ----------
func montar_teste() -> void:
	var tela := CanvasLayer.new()
	tela.layer = 2
	add_child(tela)
	_tela_teste = tela
	rotulo = Label.new()
	rotulo.add_theme_font_size_override("font_size", 15)
	rotulo.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	rotulo.add_theme_constant_override("outline_size", 4)
	rotulo.anchor_left = 1.0
	rotulo.anchor_right = 1.0
	rotulo.offset_left = -500
	rotulo.offset_right = -176 # à esquerda do minimapa (minimapa.gd)
	rotulo.offset_top = 182 # abaixo do botão Teste (o menu do topo fica no canto)
	rotulo.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	rotulo.grow_horizontal = Control.GROW_DIRECTION_BEGIN # linha comprida cresce para a esquerda, nunca por baixo do minimapa
	tela.add_child(rotulo)
	botao_teste = Button.new()
	botao_teste.text = "Teste"
	botao_teste.add_theme_font_size_override("font_size", 18)
	botao_teste.anchor_left = 1.0
	botao_teste.anchor_right = 1.0
	botao_teste.offset_left = -272
	botao_teste.offset_right = -176 # à esquerda do minimapa
	botao_teste.offset_top = 130 # abaixo do menu do topo (que fica na altura do centro do minimapa)
	botao_teste.offset_bottom = 172
	botao_teste.pressed.connect(comecar_teste)
	tela.add_child(botao_teste)
	etapas = [
		{"nome": "Normal (0.6x)", "f": func(): pass},
		{"nome": "Resolução cheia 1.0x", "f": func(): get_viewport().scaling_3d_scale = 1.0},
		{"nome": "Sem sombra", "f": func(): sol.shadow_enabled = false},
		{"nome": "Sem grama", "f": func(): _sem_grama()},
		{"nome": "20 personagens", "f": func(): mostrar_extras(true)},
		{"nome": "Resolução menor 0.45x", "f": func(): get_viewport().scaling_3d_scale = 0.45},
		{"nome": "Sem mato alto", "f": func(): mato.visible = false},
		{"nome": "Sem personagens", "f": func(): _esconder_gente(true)},
		{"nome": "Sem limite de FPS", "f": func(): Engine.max_fps = 0},
		{"nome": "Sem interface", "f": func(): _teste_desligar("interface")},
		{"nome": "Herói sem animação", "f": func(): _teste_desligar("heroi")},
		{"nome": "Sem monstros", "f": func(): _teste_desligar("monstros")},
	]
	get_tree().physics_frame.connect(_q_fisica)
	_q_paralelo = grafico != null and grafico.paralelo_agora()
	if _q_paralelo:
		# desenho em paralelo (APK 2026-11-12): o desenho roda em outra linha, então o quadro daqui é física + lógica +
		# espera (a linha principal parada esperando a tela ou a linha do desenho). A lógica acaba no último _process.
		get_tree().process_frame.connect(_q_par_proc)
		var ult := _UltimoQ.new()
		ult.name = "UltimoDoQuadro"
		ult.process_priority = 1 << 30
		ult.cb = func(): _q_ult = Time.get_ticks_usec()
		add_child(ult)
	else:
		get_tree().process_frame.connect(_q_logica)
		RenderingServer.frame_pre_draw.connect(_q_desenho)
		RenderingServer.frame_post_draw.connect(_q_fechar)

class _UltimoQ extends Node:
	var cb: Callable
	func _process(_d: float) -> void:
		cb.call()

var _q_paralelo := false
var _q_ult := 0
var _q_fis_ant := 0

func _q_par_proc() -> void:
	var agora := Time.get_ticks_usec()
	var ini: int = _q_fis if _q_fis > 0 and _q_fis <= agora else agora # começo desta volta (física, se teve)
	if _q_fim > 0 and _q_proc > 0 and _q_ult >= _q_proc:
		var v := {"quadro": ini - _q_fim, "fisica": _q_fis_ant, "logica": _q_ult - _q_proc, "desenho": 0}
		v.espera = max(0, v.quadro - v.fisica - v.logica)
		_q_somar(v)
	_q_fis_ant = agora - ini
	_q_fim = ini
	_q_proc = agora
	_q_fis = 0

func _q_somar(v: Dictionary) -> void:
	for k in v:
		q_ms[k] = lerp(float(q_ms[k]), v[k] / 1000.0, 0.05)
		if etapa >= 0 and t_etapa > ESPERA:
			soma_q[k] = soma_q.get(k, 0.0) + v[k] / 1000.0
	var qms: float = v.quadro / 1000.0
	if etapa >= 0 and t_etapa > ESPERA:
		_q_quadros.append(qms)
	if qms >= TRAVADA_MS and not (online and online.capa and online.capa.visible): # atrás da capa (carregando) não conta
		travadas += 1
	_pior_janela = max(_pior_janela, qms)
	var agora := Time.get_ticks_msec()
	if agora - _pior_t >= 5000:
		_pior_mostra = _pior_janela
		_pior_janela = 0.0
		_pior_t = agora

# pior quadro, p99 e quadros acima de 33 ms da etapa; e o que a placa desenhou no último quadro (lido uma vez por etapa:
# com o desenho em paralelo, essa leitura espera a outra linha, então nunca por quadro)
func _resumo_quadros() -> String:
	var l := _q_quadros.duplicate()
	l.sort()
	var n := l.size()
	var lentos := 0
	for x in l:
		if x > 33.4:
			lentos += 1
	var pior: float = l[n - 1] if n else 0.0
	var p99: float = l[mini(n - 1, int(n * 0.99))] if n else 0.0
	var chamadas := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME)
	var tris := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)
	var objs := RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME)
	return " · pior %.0f · p99 %.0f · >33 ms: %d · %d chamadas · %dk tri · %d obj" % [pior, p99, lentos, chamadas, tris / 1000, objs]

func _q_fisica() -> void:
	if _q_fis == 0:
		_q_fis = Time.get_ticks_usec()

func _q_logica() -> void:
	_q_proc = Time.get_ticks_usec()

func _q_desenho() -> void:
	_q_pre = Time.get_ticks_usec()

func _q_fechar() -> void:
	var agora := Time.get_ticks_usec()
	if _q_fim > 0 and _q_proc > _q_fim and _q_pre >= _q_proc:
		var ini: int = _q_fis if _q_fis > _q_fim and _q_fis < _q_proc else _q_proc
		var v := {"quadro": agora - _q_fim, "fisica": _q_proc - ini, "logica": _q_pre - _q_proc, "desenho": agora - _q_pre}
		v.espera = v.quadro - v.fisica - v.logica - v.desenho
		_q_somar(v)
	_q_fim = agora
	_q_fis = 0

# etapas do Teste que desligam uma parte do jogo para ver quanto ela pesa no celular (restaurar() devolve tudo)
func _teste_guardar(o: Object, prop: String, v) -> void:
	_desligados_teste.append([o, prop, o.get(prop)])
	o.set(prop, v)

func _teste_desligar(qual: String) -> void:
	match qual:
		"interface": # as telas da HUD, do menu, do minimapa e do chat (fica só a do Teste)
			for c in get_tree().root.find_children("*", "CanvasLayer", true, false):
				if c != _tela_teste and c.visible:
					_teste_guardar(c, "visible", false)
		"heroi": # animação e ajustes de osso do herói (ele congela na pose; a capa fica dura)
			for a in heroi.find_children("*", "AnimationMixer", true, false):
				if a.active:
					_teste_guardar(a, "active", false)
			for mo in heroi.find_children("*", "SkeletonModifier3D", true, false):
				if mo.active:
					_teste_guardar(mo, "active", false)
		"monstros":
			for e in inimigos:
				if is_instance_valid(e.no):
					_teste_guardar(e.no, "visible", false)
					_teste_guardar(e.no, "process_mode", Node.PROCESS_MODE_DISABLED)

func _teste_religar() -> void:
	for i in range(_desligados_teste.size() - 1, -1, -1):
		var d: Array = _desligados_teste[i]
		if is_instance_valid(d[0]):
			d[0].set(d[1], d[2])
	_desligados_teste.clear()

# etapa do Teste: esconde os outros corpos (NPCs da vila, jogadores e bots) para ver quanto eles pesam
func _esconder_gente(v: bool) -> void:
	if v:
		var nos := []
		for n in npcs:
			nos.append(n.no)
		if online:
			for o in online.outros.values():
				nos.append(o.no)
				if o.get("montaria") != null:
					nos.append(o.montaria.no)
		for no in nos:
			if no is Node3D and is_instance_valid(no):
				_sem_gente.append([no, no.visible, no.process_mode])
				no.visible = false
				no.process_mode = Node.PROCESS_MODE_DISABLED
	else:
		for g in _sem_gente:
			if is_instance_valid(g[0]):
				g[0].visible = g[1]
				g[0].process_mode = g[2]
		_sem_gente.clear()

func _sem_grama() -> void:
	grama.visible = false
	mato.visible = false

func mostrar_extras(v: bool) -> void:
	if v and extras.is_empty():
		for i in EXTRAS.size():
			var a := TAU * i / EXTRAS.size()
			var no := modelo(EXTRAS[i])
			no.position = Vector3(cos(a) * 10.0, 0, sin(a) * 10.0)
			var an: AnimationPlayer = no.find_child("AnimationPlayer", true, false)
			an.play("andar")
			extras.append(no)
	for no in extras:
		no.visible = v
		no.process_mode = Node.PROCESS_MODE_INHERIT if v else Node.PROCESS_MODE_DISABLED

func restaurar() -> void:
	get_viewport().scaling_3d_scale = RESOLUCAO_PADRAO
	sol.shadow_enabled = true
	grama.visible = true
	mato.visible = true
	mostrar_extras(false)
	_esconder_gente(false)
	_teste_religar()
	if grafico:
		grafico.aplicar() # volta para a qualidade gráfica escolhida

func comecar_teste() -> void:
	if not _q_paralelo:
		RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(), true)
	resultados.clear()
	botao_teste.visible = false
	etapa = -1
	proxima_etapa()
	ver_rotulo()

# os números do teste (André 2026-11-13, tela limpa; a chave saiu em 2026-11-14): à vista só durante
# o Teste. Escondidos, atualizar_teste nem monta o texto.
func ver_rotulo() -> void:
	if rotulo == null:
		return
	var mt = menu_topo
	rotulo.visible = etapa >= 0 or (mt != null and mt.mostrar_fps and mt.detalhes_fps)

func proxima_etapa() -> void:
	restaurar()
	etapa += 1
	if etapa >= etapas.size():
		etapa = -1
		botao_teste.visible = false
		ver_rotulo()
		RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(), false)
		return
	etapas[etapa].f.call()
	t_etapa = 0.0
	quadros = 0
	soma_proc = 0.0
	soma_gpu = 0.0
	soma_rcpu = 0.0
	soma_q.clear()
	_q_quadros.clear()

func atualizar_teste(dt: float) -> void:
	if not rotulo.visible and etapa < 0: # FPS escondido (Configurações > FPS e ping): nem monta o texto
		return
	var fps := Engine.get_frames_per_second()
	var txt := "%d FPS" % fps
	if online and online.ligado and online.rede.ping_ms >= 0: # André 2026-11-03: ping do servidor sempre à vista
		txt += " · ping %d ms" % online.rede.ping_ms
	if online:
		txt += "\nefeitos %.1f ms · online %.1f ms · rede %.1f ms" % [fx.ms, online.ms, online.rede.ms]
		txt += " · mato %.1f ms · capas %.1f ms · main %.1f ms" % [mato.ms if mato else 0.0, Armadura.PanoCapa.ms_quadro, ms_main] # auditoria de FPS 2026-11-11
	if _q_paralelo:
		txt += "\nquadro %.1f ms = física %.1f + lógica %.1f + espera %.1f (desenho em paralelo)" % [q_ms.quadro, q_ms.fisica, q_ms.logica, q_ms.espera]
	else:
		txt += "\nquadro %.1f ms = física %.1f + lógica %.1f + desenho %.1f + espera %.1f" % [q_ms.quadro, q_ms.fisica, q_ms.logica, q_ms.desenho, q_ms.espera]
	txt += " · pior 5 s %.0f ms · travadas %d" % [_pior_mostra, travadas]
	if lentidao:
		txt += " · lentas %d" % lentidao.lentas
	if etapa >= 0:
		var proc := Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0
		t_etapa += dt
		if t_etapa > ESPERA:
			quadros += 1
			soma_proc += proc
			if not _q_paralelo: # em paralelo, ler o tempo da placa faz a linha principal esperar o desenho (distorce)
				soma_gpu += RenderingServer.viewport_get_measured_render_time_gpu(get_viewport().get_viewport_rid())
				soma_rcpu += RenderingServer.viewport_get_measured_render_time_cpu(get_viewport().get_viewport_rid())
		txt += "\nTestando %d/%d: %s…" % [etapa + 1, etapas.size(), etapas[etapa].nome]
		if t_etapa >= ESPERA + MEDE:
			var q: float = max(1, quadros)
			if _q_paralelo:
				resultados.append("%s: %.0f FPS · física %.1f · lógica %.1f · espera %.1f ms" % [etapas[etapa].nome, quadros / MEDE,
						soma_q.get("fisica", 0.0) / q, soma_q.get("logica", 0.0) / q, soma_q.get("espera", 0.0) / q] + _resumo_quadros())
			else:
				resultados.append("%s: %.0f FPS · física %.1f · lógica %.1f · desenho %.1f · espera %.1f · placa %.1f ms" % [etapas[etapa].nome, quadros / MEDE,
						soma_q.get("fisica", 0.0) / q, soma_q.get("logica", 0.0) / q, soma_q.get("desenho", 0.0) / q, soma_q.get("espera", 0.0) / q, soma_gpu / q] + _resumo_quadros())
			proxima_etapa()
	if not resultados.is_empty():
		txt += "\n" + "\n".join(resultados)
	# trocar o texto refaz a letra toda (caro no celular): só quando mudou (FPS, 2026-11-07) e no máximo 4 vezes por
	# segundo (auditoria 2026-11-11: os números do Teste mudam todo quadro, e o próprio Teste pesava na lógica)
	_rotulo_t -= dt
	if rotulo.text != txt and _rotulo_t <= 0.0:
		rotulo.text = txt
		_rotulo_t = 0.25
