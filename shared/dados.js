// Dados do jogo. Cliente e servidor leem este mesmo arquivo:
// para criar uma habilidade, horda ou mapa novo, mexa só aqui.

import { raioNaDirecao, dentroDoMapa } from './mapa.js';
import { alturaMontanha, pertoDaAgua, beiraDosLagos, LAGOS, AGUA, MONTANHA, INGREME, usarMundo, gradeDoMundo } from './relevo.js';
import { montarMundo, alturaMundo, terraEm, dentroDaGrade, ARENAS_BOSS, ARENA_PVP, ARENA_X1, LUGARES_MUNDO, ESTRADAS_MUNDO, CAMPOS_GEADA, CAMPO_GEADA_R, VEIOS_GEADA, RIOS_MUNDO, PONTES_MUNDO, defsDasCavernas, CAVERNA_MUNDO_FORMA, CAVERNAS_MUNDO, MORRO_BOCA } from './mundo.js';
import { montarDungeon, registrarDungeon } from './dungeon.js';
import { CAVERNA, TUNEL, TUNEL_ANTIGO, noTunel, noTuneis, pontoDoTunel, montarCaverna, registrarTunel } from './caverna.js';
import { arrumarVila, lugarNaVila, naPeca, MODELOS_VILA, arrumarCidade, distRuas, distRet, CALCADA, COMERCIO_GRANDE, CAVALO_CARROCA, CACAMBA_CARROCA, LOJA_SOLIDOS, interiorCasa, interiorTaverna } from './vilas.js';
export { LAGOS, AGUA, MONTANHA, INGREME, CAVERNA, TUNEL };
export { JANTAR_FALAS, JANTAR_LACUNAS, JANTAR_LUGARES, falaJantar, totalFalasJantar, comidaNaFala } from './jantar-falas.js'; // conversas do jantar do clã (André 2026-11-25)

// Apelidos das animações do Mixamo (nome do arquivo em client/public/assets/personagens/anims.json.gz)
export const A = {
  slash: 'mx_inward_slashing_with_a_sword_standing_st',
  slash2: 'mx_outward_slashing_with_a_sword_standing_s',
  raio: 'mx_sword_and_shield_slash_combo',
  giro: 'mx_sword_and_shield_power_slash',
  jump: 'mx_sword_and_shield_jump_attack',
  block: 'mx_sword_and_shield_block_idle',
  swordIdle: 'mx_sword_and_shield_idle',
  bolt: 'mx_one_handed_casting_spell_fowards',
  onda: 'mx_casting_a_magic_spell_wide_with_two_arms',
  heal: 'mx_casting_a_healing_spell_with_one_hand',
  ground: 'mx_two_handed_casting_spell_towards_ground',
  rain: 'mx_two_handed_casting_spell_upward_pull',
  hit: 'mx_large_hit_reaction_from_the_right',
  death: 'mx_sword_and_shield_falling_back_death',
  roll: 'rolamento',
  estocada: 'mx_thrust_and_slash_with_blade',
  cruzado: 'mx_sword_and_shield_cross_slash',
  descendente: 'mx_sword_and_shield_downward_slash',
  lanca: 'mx_two_handed_casting_spell_fowards',
  ceu: 'mx_one_handed_casting_spell_upwards',
  vortice: 'mx_two_handed_casting_spell_pull_in_blast_o',
  // magias novas do cajado (André 2026-11-03): Mixamo Magic Pack e Kevin Iglesias Spellcasting (livres, em fontes)
  bolaForte: 'bolaForte', novaGelo: 'novaGelo', meteoroCeu: 'meteoroCeu',
};

// Duração de cada animação em segundos. O servidor usa para saber quando o golpe acerta.
export const DURACAO = {
  aterrissa_queda: 1.067, espada_combo: 4.533, mortal_frente: 1.1, pulo_correndo: 1.067, pulo_impulso: 0.833, queda: 0.7, rolamento: 1.4,
  mx_casting_a_healing_spell_with_one_hand: 2.667, mx_casting_a_magic_spell_wide_with_two_arms: 3.533, mx_inward_slashing_with_a_sword_standing_st: 2.2,
  mx_large_hit_reaction_from_the_right: 1.633, mx_one_handed_casting_spell_fowards: 2.3, mx_outward_slashing_with_a_sword_standing_s: 2.033,
  mx_sword_and_shield_block_idle: 1.4, mx_sword_and_shield_falling_back_death: 2.3, mx_sword_and_shield_idle: 2.533, mx_sword_and_shield_jump_attack: 2.333,
  mx_sword_and_shield_power_slash: 2.433, mx_sword_and_shield_slash_combo: 3.533, mx_two_handed_casting_spell_towards_ground: 2.967,
  mx_two_handed_casting_spell_upward_pull: 2.167, mx_thrust_and_slash_with_blade: 3, mx_sword_and_shield_cross_slash: 1.667,
  mx_sword_and_shield_downward_slash: 1.5, mx_two_handed_casting_spell_fowards: 2.7, mx_one_handed_casting_spell_upwards: 2.267,
  mx_conjuring_magic_and_throwing: 7.7, mx_two_handed_casting_spell_pull_in_blast_o: 3.267, mx_casting_a_spell_with_one_hand: 4.267,
  mx_one_handed_casting_spell_sweep_right_to: 2.2,
  esc_braced_hang_to_crouch: 1.133, esc_climbing_down_wall: 2, esc_climbing_ladder: 0.767, esc_climbing_to_top: 4, esc_climbing_up_wall: 2,
  esc_diagonal_wall_run: 1.133, esc_sprint_to_wall_climb: 1.8, esc_start_climbing_ladder: 2.033, esc_wall_run: 2.1,
  mx_hanging_by_hands_against_wall: 2.333, mx_hanging_by_hands_gently_swaying: 2.333, mx_hanging_from_a_ledge_idle: 4.7,
  mx_left_braced_hang_shimmy: 1.167, mx_right_braced_hang_shimmy: 1.167,
  // Mixamo Run To Stop e Running Turn 180 (app Godot: o jogo leva o corpo pelo caminho do quadril, ver RAIZ)
  freada: 1.8, meia_volta: 0.667,
  // Mixamo Rifle Start Run: no app Godot só as pernas e o quadril tocam (os braços seguram fuzil)
  arrancada: 1.733,
  // Mixamo Jogging (André 2026-11-03): o trote do joystick, 3 passadas por volta
  trote: 2.567,
  // Mixamo Pro Magic Pack, Standing Walk/Run Left, Right e Back (André 2026-11-04): o mago anda de lado e de costas
  // enquanto atira a Faísca, virado para o alvo
  lado_e_andar: 1.167, lado_d_andar: 1.2, tras_andar: 1.2, lado_e_correr: 0.767, lado_d_correr: 0.767, tras_correr: 0.633,
  // Mixamo Pro Magic Pack, Standing Idle 03 (André 2026-11-04): guarda do cajado, joelhos dobrados e a mão livre na frente
  cajado_parada: 11.167,
  // parada solta fora de combate (André 2026-11-09): a parada do Mixamo com o peso numa perna e a mão na cintura
  // (ferramentas/assar-animacoes/parada-solta.mjs)
  parada_solta: 9.933,
  // a do corpo masculino (André: a do homem estava feminina demais): pernas abertas, peito erguido, braços soltos
  parada_solta_m: 9.933,
  // parada fora de combate dos dois corpos (André 2026-11-13: "poe aquela animacao q baixei"): Mixamo Standing W_Briefcase
  // Idle, mexe o peso, olha em volta e ajeita a mão. A parada_solta e a parada_solta_m continuam no arquivo (anim_heroi.gd).
  parada_maleta: 13.933,
  // as outras paradas de mãos vazias (armas nas costas): Quaternius Universal Animation Library 1 e 2 (CC0), passadas para
  // o esqueleto do Mixamo por ferramentas/assar-animacoes/quaternius.py
  parada_calma: 2.5, parada_bracos: 2.5,
  // espreguiçadas do Mixamo que o André mandou (2026-11-13): Arm Stretching e Neck Stretching
  parada_esticar_bracos: 8.867, parada_esticar_pescoco: 3.2,
  // magias novas do cajado: Kevin Iglesias Magic Attack Direct 1H (direita/esquerda) e Mixamo Standing 2H Magic Attack 01,
  // 2H Magic Area Attack 01 e 2H Cast Spell 01
  mg_basico_d: 1.2, mg_basico_e: 1.2, mg_bola: 2.667, mg_gelo: 2.967, mg_meteoro: 2.167,
  // nado nos lagos fundos (André 2026-11-06): Mixamo Swimming, Treading Water e Swimming To Edge
  nadar: 4.533, boiar: 3, sair_agua: 5,
  // nado do ActorCore (André comprou 2026-11-16): Freestyle (começo, volta e fim), Above Water Float Idle, Dolphin Kick Idle e
  // Submerge (começo, volta e fim), passadas para o esqueleto do Mixamo por ferramentas/assar-animacoes/actorcore.mjs
  crawl_ini: 1.067, crawl: 4.4, crawl_fim: 2.3, boiar_ac: 4.667, golfinho: 3, afundar_ini: 2.2, afundar: 3.233, afundar_fim: 2.3,
  // trabalho do herói (plano de animações 2026-11-24): KayKit Character Animations (CC0), Rig_Medium_Tools e Simulation,
  // passadas para o esqueleto do Mixamo por ferramentas/assar-animacoes/kaykit.py
  kk_pesca_lanca: 1.933, kk_pesca_espera: 2.333, kk_pesca_belisca: 2.233, kk_pesca_puxao: 1.9, kk_pesca_recolhe: 1.6, kk_pesca_briga: 3.433, kk_pesca_pega: 3.233, kk_sentado: 3.6,
};

// Pedaços de animação: [arquivo, início, fim] em fração da duração. O combo de espada do Mixamo
// (One Hand Sword Combo) vira 4 golpes; pulo, mortal e pouso perdem o agachamento do começo.
export const CORTES = {
  combo1: ['espada_combo', 0.12, 0.32], combo2: ['espada_combo', 0.32, 0.53], combo3: ['espada_combo', 0.53, 0.74], combo4: ['espada_combo', 0.74, 0.93],
  // golpe básico de magia (3 disparos), a investida e o arremesso triplo
  magia1: ['mx_one_handed_casting_spell_sweep_right_to', 0.05, 0.55], magia2: ['mx_one_handed_casting_spell_fowards', 0.12, 0.55],
  magia3: ['mx_casting_a_spell_with_one_hand', 0.32, 0.6], investida: ['mx_thrust_and_slash_with_blade', 0.15, 0.6],
  arremesso: ['mx_conjuring_magic_and_throwing', 0.45, 0.92],
  // Faísca nova (alterna as mãos), Bola de Fogo (junta as duas mãos e empurra), Nova de Gelo (bate no chão), Meteoro (braços ao céu)
  magiaD: ['mg_basico_d', 0.1, 0.7], magiaE: ['mg_basico_e', 0.1, 0.7], bolaForte: ['mg_bola', 0.1, 0.75],
  novaGelo: ['mg_gelo', 0.05, 0.7], meteoroCeu: ['mg_meteoro', 0, 0.85],
  // saindo do lago fundo: do nado até ficar de pé (o resto do Swimming To Edge segura numa borda de piscina)
  saiAgua: ['sair_agua', 0.34, 0.58],
  pulo: ['pulo_impulso', 0.42, 1], puloCorrendo: ['pulo_correndo', 0.72, 1], mortal: ['mortal_frente', 0.33, 0.92], pouso: ['aterrissa_queda', 0.28, 0.85],
};
for (const [nome, [arq, ini, fim]] of Object.entries(CORTES)) DURACAO[nome] = DURACAO[arq] * (fim - ini);
// Nestas o quadril não sobe nem desce na animação: quem dá a altura do pulo é o jogo
export const SEM_ALTURA = ['pulo', 'puloCorrendo', 'mortal', 'queda'];
// Nestas o quadril não anda para a frente na animação: quem leva o corpo é o jogo (a investida já sai no impulso)
export const SEM_AVANCO = ['investida', 'freada', 'meia_volta', 'arrancada'];
// Nestas o quadril não gira em volta do corpo: quem vira o herói é o jogo, pelo giro gravado (meia-volta correndo)
export const SEM_GIRO = ['meia_volta'];
// Animações em que o jogo (app Godot) anda e vira o corpo pelo caminho do quadril da própria animação
export const RAIZ = ['freada', 'meia_volta'];

// Escalada (animações do Mixamo, pasta mixamo/movimento e mixamo/combate do New-Game-Anime-fontes).
// "traj" = caminho do quadril na animação em 13 pontos: [lado (+ = esquerda), sobe, frente] em metros, já na escala do herói.
// O cliente deixa o quadril parado na animação e o jogo move o corpo por esse caminho: assim dá para esticar para a altura de cada pedra.
export const ESCALADA = {
  miniSubida: { anim: 'esc_climbing_to_top', ts: 1.8, traj: [[0,0,0], [-0.01,0.03,0.01], [-0.11,0.3,-0.01], [-0.07,0.52,-0.02], [0.05,0.65,0.02], [-0.06,0.9,0.16], [-0.14,0.93,0.22], [-0.09,1.28,0.47], [-0.15,1.44,0.83], [-0.13,1.35,1.04], [-0.02,1.38,1.13], [-0.03,1.38,1.15], [-0.04,1.37,1.15]] },
  subirParede: { anim: 'esc_climbing_up_wall', ts: 1.35, traj: [[0,0,0], [0.06,0.14,0.01], [0.2,0.38,-0.06], [0.27,0.54,-0.08], [0.25,0.59,-0.04], [0.21,0.53,0.04], [0.18,0.57,0], [0.14,0.69,-0.12], [0.08,0.84,-0.17], [0.03,1.01,-0.19], [0,1.09,-0.12], [-0.01,1.08,-0.02], [0,1.06,0]] },
  descerParede: { anim: 'esc_climbing_down_wall', ts: 1.35, traj: [[0,0,0], [-0.01,0.02,-0.01], [0,0.03,-0.09], [0.03,-0.04,-0.14], [0.09,-0.19,-0.11], [0.15,-0.35,-0.06], [0.19,-0.47,0.06], [0.21,-0.52,0.09], [0.25,-0.46,0.01], [0.27,-0.51,-0.04], [0.2,-0.69,-0.04], [0.06,-0.94,0.01], [0,-1.06,0]] },
  topo: { anim: 'esc_braced_hang_to_crouch', ts: 0.9, traj: [[0,0,0], [-0.01,0.11,-0.07], [-0.02,0.35,0.02], [-0.04,0.61,0.1], [-0.06,0.79,0.13], [-0.07,1.01,0.14], [-0.07,1.13,0.15], [-0.07,1.22,0.18], [-0.07,1.28,0.24], [-0.07,1.34,0.33], [-0.07,1.37,0.38], [-0.09,1.35,0.45], [-0.1,1.29,0.49]] },
  esquerda: { anim: 'mx_left_braced_hang_shimmy', ts: 1.2, traj: [[0,0,0], [0.07,0.01,0.04], [0.15,0.06,0.07], [0.21,0.12,0.09], [0.25,0.15,0.08], [0.26,0.16,0.08], [0.27,0.16,0.06], [0.28,0.16,0.04], [0.32,0.14,-0.01], [0.36,0.11,-0.04], [0.4,0.07,-0.05], [0.45,0.02,-0.03], [0.5,0,0]] },
  direita: { anim: 'mx_right_braced_hang_shimmy', ts: 1.2, traj: [[0,0,0], [-0.07,0.01,0.03], [-0.15,0.05,0.07], [-0.22,0.11,0.09], [-0.26,0.15,0.09], [-0.27,0.16,0.08], [-0.28,0.16,0.06], [-0.29,0.16,0.04], [-0.32,0.15,-0.01], [-0.36,0.11,-0.04], [-0.41,0.07,-0.04], [-0.45,0.02,-0.03], [-0.5,0,0]] },
  corridaParede: { anim: 'esc_sprint_to_wall_climb', ts: 1, traj: [[0,0,0], [-0.03,-0.12,0.72], [-0.01,-0.06,1.23], [0.05,0.33,1.79], [0.03,0.6,2.08], [-0.01,0.99,2.24], [0.01,1.23,2.35], [0.02,1.49,2.44], [0.03,1.66,2.5], [0.03,1.77,2.57], [0.03,1.82,2.65], [0.01,1.79,2.75], [0,1.72,2.79]] },
  correrNaParede: { anim: 'esc_wall_run', ts: 1.2, traj: [[0,0,0], [0.05,0.06,0.79], [0.02,0.49,1.62], [0.05,0.9,2], [0.05,1.34,2.21], [0.03,1.67,2.31], [0.02,1.95,2.46], [0.03,1.83,2.62], [0.05,1.62,2.68], [0.02,1.6,2.67], [0,1.62,2.68], [-0.01,1.62,2.69], [0,1.61,2.69]] },
  diagonal: { anim: 'esc_diagonal_wall_run', ts: 1, traj: [[0,0,0], [0.09,0.16,0.33], [0.16,0.36,0.61], [0.17,0.52,0.82], [0.14,0.66,0.94], [0.05,0.85,1.1], [-0.12,1.03,1.19], [-0.28,1.16,1.25], [-0.44,1.22,1.31], [-0.62,1.22,1.35], [-0.8,1.2,1.38], [-1.12,1.12,1.41], [-1.45,0.95,1.44]] },
  pegarEscada: { anim: 'esc_start_climbing_ladder', ts: 1.3, traj: [[0,0,0], [0.01,0,0.01], [0.05,-0.02,-0.02], [0.08,-0.11,-0.05], [0.16,-0.12,0.04], [0.36,-0.11,0.21], [0.45,-0.09,0.33], [0.59,0.04,0.43], [0.74,0.28,0.43], [0.89,0.38,0.39], [0.93,0.51,0.33], [0.9,0.67,0.34], [0.87,0.7,0.34]] },
  subirEscada: { anim: 'esc_climbing_ladder', ts: 1, traj: [[0,0,0], [0,0.02,-0.01], [0.01,0.08,-0.01], [0.03,0.14,0], [0.06,0.18,0.01], [0.07,0.19,0.01], [0.09,0.2,0], [0.09,0.22,0], [0.08,0.28,0], [0.06,0.34,0.02], [0.03,0.38,0.02], [0.02,0.4,0.03], [0,0.42,0.02]] },
};
// Paradas na parede (repetem): agarrado, pendurado na beirada e balançando quando fica muito tempo parado
export const PARADO_PAREDE = { agarrado: 'mx_hanging_by_hands_against_wall', beirada: 'mx_hanging_from_a_ledge_idle', balanca: 'mx_hanging_by_hands_gently_swaying' };
// Todas as animações de escalada: o cliente tira delas o sobe-desce e o anda do quadril (quem move é o jogo)
export const ANIMS_ESCALADA = [...Object.values(ESCALADA).map((e) => e.anim), ...Object.values(PARADO_PAREDE)];
export const SUBIDA = { degrau: 0.45, mini: 1.95, empurrar: 0.18, maoAcima: 1.53, topo: 1.6, parede: 0.32, tampoMin: 0.4, tampoMax: 1.95 }; // m: sobe andando; mini escalada até; tampoMin/tampoMax: obstáculo baixo (mesa, bancada, baú, tronco caído) com o alto entre esses dois tem tampo: pulando, o herói pousa em cima (André 2026-11-05); mini escalada até; tempo empurrando; altura das mãos acima do corpo; topo: beirada no máximo isso acima do corpo para subir no topo (a animação sobe 1,29 m); parede: distância do quadril até a parede agarrado (mãos e pés encostam)

// Uma arma só: a espada mágica. Corta e solta magia; o jogador monta a build escolhendo as habilidades.
// "at" = fração da animação em que acerta; ts = velocidade da animação; "hits" = vários acertos na mesma animação;
// "lamina" = deixa rastro na espada; "fx" = acende o círculo mágico (pentagrama) no chão enquanto conjura.
export const ARMA = { nome: 'Espada mágica', idle: A.swordIdle };
export const BASICO = {
  nome: 'Golpe', desc: 'Combo de 4 cortes, de 12 a 20 de dano. Toque de novo no fim do corte para emendar.', alcance: 2.3, arco: 1.6, cd: 0.15, lamina: true,
  combo: [{ anim: 'combo1', ts: 1.45, at: 0.5, dmg: 12 }, { anim: 'combo2', ts: 1.45, at: 0.53, dmg: 13 },
    { anim: 'combo3', ts: 1.45, at: 0.58, dmg: 14 }, { anim: 'combo4', ts: 1.35, at: 0.41, dmg: 20 }],
};
// Golpe básico de magia: tiros de energia sem gastar mana, para quem prefere lutar de longe
export const BASICO_MAGIA = {
  nome: 'Disparo', tipo: 'Magia', desc: 'Três tiros de energia arcana, de 9 a 15 de dano. Não gasta mana.', cd: 0.15,
  proj: { vel: 18, cor: 0x9a6bff, tam: 0.24, estilo: 'arcano', largura: 0.8 },
  combo: [{ anim: 'magia1', ts: 1.5, at: 0.34, dmg: 9 }, { anim: 'magia2', ts: 1.5, at: 0.44, dmg: 10 }, { anim: 'magia3', ts: 1.35, at: 0.4, dmg: 15 }],
};
export const HABILIDADES = {
  bola: { nome: 'Cometa de Fogo', tipo: 'Magia', anim: A.bolt, ts: 1.7, at: 0.43, proj: { vel: 14, cor: 0xff7a2a, tam: 0.26, explosao: 1.8, estilo: 'fogo' }, dmg: 24, cd: 1.5, mana: 10, fx: true, desc: 'Cometa de fogo com cauda que explode no alvo.' },
  relampago: { nome: 'Combo Relâmpago', tipo: 'Espada', anim: A.raio, ts: 1.6, hits: [0.14, 0.4, 0.6, 0.76], dmg: 11, alcance: 2.6, arco: 2.4, cd: 5, lamina: true, fx: true, desc: 'Quatro cortes seguidos e um salto.' },
  explosao: { nome: 'Explosão', tipo: 'Magia', anim: A.ground, ts: 1.6, at: 0.6, dmg: 34, area: 3.6, cd: 7, mana: 25, fx: true, desc: 'Fogo explode no chão em volta de você.' },
  giro: { nome: 'Giro da Lâmina', tipo: 'Espada', anim: A.giro, ts: 1.2, hits: [0.52, 0.74], dmg: 30, area: 4, cd: 6, lamina: true, fx: true, desc: 'Salta girando e corta forte tudo em volta, duas vezes (raio de 4 m).' },
  salto: { nome: 'Salto Esmagador', tipo: 'Espada', anim: A.jump, ts: 1.1, at: 0.55, dmg: 26, area: 3.2, avanco: 3.5, cd: 7, lamina: true, fx: true, desc: 'Pula para a frente e crava a espada no chão.' },
  onda: { nome: 'Onda Arcana', tipo: 'Magia', anim: A.onda, ts: 1.8, at: 0.45, dmg: 22, area: 4.2, empurra: 2.4, cd: 6, mana: 25, fx: true, desc: 'Onda de gelo que empurra tudo para longe.' },
  chamas: { nome: 'Círculo de Chamas', tipo: 'Magia', anim: A.ground, ts: 1.6, at: 0.6, campo: { r: 3.2, dps: 16, dur: 4 }, cd: 10, mana: 30, fx: true, desc: 'Incendeia o chão sob o alvo por 4 s.' },
  meteoros: { nome: 'Chuva de Meteoros', tipo: 'Magia', anim: A.rain, ts: 1.2, at: 0.6, chuva: { r: 3.4, ondas: 4, dmg: 12 }, cd: 10, mana: 30, fx: true, desc: 'Bolas de fogo caem na área do alvo.' },
  investida: { nome: 'Investida', tipo: 'Espada', anim: 'investida', ts: 1.5, hits: [0.22, 0.78], dmg: 19, alcance: 2.8, arco: 2.4, avanco: 7, avancoT: 0.2, cd: 4, lamina: true, fx: true, dash: true, impacto: true, desc: 'Dash até o alvo e já crava a estocada, depois um corte.' },
  furia: { nome: 'Fúria', tipo: 'Espada', anim: 'espada_combo', ts: 1.5, hits: [0.22, 0.43, 0.65, 0.82], dmg: 15, alcance: 2.5, arco: 2.4, avanco: 2, cd: 8, lamina: true, fx: true, desc: 'O combo inteiro da espada, sem parar, mais forte.' },
  corte: { nome: 'Corte Aéreo', tipo: 'Espada', anim: A.cruzado, ts: 1.3, at: 0.43, proj: { vel: 16, cor: 0x7fe3ff, tam: 0.9, atravessa: true, largura: 1.3, estilo: 'corte', vida: 0.8 }, dmg: 22, cd: 5, lamina: true, fx: true, desc: 'Corta o ar e solta uma lâmina de energia que atravessa todos.' },
  fenda: { nome: 'Fenda de Fogo', tipo: 'Espada', anim: A.descendente, ts: 1.15, at: 0.4, linha: { comp: 8, larg: 1.6, passos: 6, dmg: 20 }, cd: 7, lamina: true, fx: true, desc: 'Golpe no chão que abre uma trilha de explosões à frente.' },
  lanca: { nome: 'Lança de Gelo', tipo: 'Magia', anim: A.lanca, ts: 1.5, at: 0.4, proj: { vel: 20, cor: 0x7fd0ff, tam: 0.22, atravessa: true, largura: 0.9, estilo: 'gelo' }, dmg: 26, cd: 4, mana: 15, fx: true, desc: 'Uma lança de gelo que atravessa a fila inteira.' },
  raio: { nome: 'Raio Celeste', tipo: 'Magia', anim: A.ceu, ts: 1.3, at: 0.3, raios: { n: 3, alcance: 14, dmg: 28 }, cd: 8, mana: 25, fx: true, desc: 'Raios caem do céu em até 3 inimigos.' },
  rajada: { nome: 'Rajada de Cometas', tipo: 'Magia', anim: 'arremesso', ts: 1.5, at: 0.53, proj: { vel: 15, cor: 0xffa21a, tam: 0.2, explosao: 1.3, estilo: 'fogo', leque: 3 }, dmg: 18, cd: 7, mana: 25, fx: true, desc: 'Três cometas de fogo em leque.' },
  vortice: { nome: 'Vórtice', tipo: 'Magia', anim: A.vortice, ts: 1.3, at: 0.52, puxa: { r: 7, de: 0.12 }, dmg: 30, area: 3, cd: 10, mana: 30, fx: true, desc: 'Puxa os inimigos para perto e explode.' },
  barreira: { nome: 'Barreira Arcana', tipo: 'Magia', anim: A.block, ts: 1, segurar: 2.6, defesa: 0.8, cd: 10, mana: 15, fx: true, desc: 'Uma bolha de luz: recebe 80% menos dano.' },
};
// A cura tem botão próprio, fora da build
// André 2026-11-24: a cura escala. Cura = curaVida da vida máxima + curaInt por ponto de Inteligência acima de 3, nunca
// menos que `cura` (38, o valor fixo de antes). Conta: curaDe() logo abaixo.
export const CURA = { nome: 'Cura', tipo: 'Magia', anim: A.heal, ts: 1.2, at: 0.55, cura: 38, curaVida: 0.15, curaInt: 3, cd: 8, mana: 25, fx: true, time: 0.5, timeR: 8, desc: 'Recupera 15% da sua vida máxima mais 3 por ponto de Inteligência (no mínimo 38). Quem é do seu time e está perto (8 m) recebe metade.' }; // time: André 2026-11-09
export const curaDe = (h, vidaMax = 0, int = 3) => Math.max(h.cura, Math.round((h.curaVida || 0) * vidaMax + (h.curaInt || 0) * Math.max(0, (int ?? 3) - 3)));
export const ESPACOS_ESPADA = 4, ESPACOS_MAGIA = 4; // 4 de espada (modo espada) e 4 de magia (modo magia); o botão Trocar alterna
export const ESPACOS_BUILD = ESPACOS_ESPADA + ESPACOS_MAGIA;
// a build é a lista das 8: primeiro as 4 de espada, depois as 4 de magia
export const BUILD_PADRAO = ['investida', 'giro', 'salto', 'relampago', 'bola', 'raio', 'explosao', 'meteoros'];
export const buildValida = (b) => Array.isArray(b) && b.length === ESPACOS_BUILD && new Set(b).size === b.length
  && b.every((k, i) => HABILIDADES[k]?.tipo === (i < ESPACOS_ESPADA ? 'Espada' : 'Magia'));

export const HEROI = { vida: 120, mana: 100, manaPorSeg: 7, andar: 1.8, correr: 5.4, rolarCd: 1.2, renascer: 3.5, altura: 1.7 }; // altura: até a cabeça (teto da ferraria)
// Pulo (no ar, de novo: mortal), dash (arrancada curta; nenhum golpe pega) e rolamento no chão. Velocidades em m/s.
export const MOVIMENTO = { pulo: 6.2, gravidade: 17, dashVel: 11, dashTempo: 0.28, dashCd: 0.9 };
// Conferência da posição que o celular manda (Simulacao.posicaoCliente): metros guardados para dash/rolamento/avanço
// e altura máxima acima do chão (pulo duplo, escalada de casa e pedra).
// silencio (André 2026-11-12, rollback com a internet engasgando): depois de X s sem notícia do celular, as posições que
// chegam juntas podem somar até X s de corrida (teto); antes a folga parava em burst e 1,5 s de engasgo já virava rollback.
// correcao: por quantos s o servidor ignora as posições que o celular mandou antes de receber o "corrigir" (sem cascata).
// queda (André 2026-11-12: "se a internet cair por alguns segundos, quando ele voltar... vai voltar"): entrou de novo depois
// de cair, a primeira posição do celular pode estar até queda s de corrida (ou de lobo) longe de onde o servidor o viu por último.
// queda: até 15 s (Segurança 2026-11-19: era 60; com a velocidade do lobo virava ~700 m de teleporte)
export const ORCAMENTO = { burst: 10, altura: 9, silencio: 5, correcao: 5, queda: 15 };
// Montarias (teste): o herói sobe e anda mais rápido. Habilidade, dash, rolar ou escalar fazem descer.
// modelo: GLB com as animações parado, andar, correr (feito por IA: ferramentas/monstros-ia). escala: tamanho no jogo.
export const MONTARIAS = {
  lobo: { nome: 'Lobo', modelo: 'assets/monstros/lobo.glb', andar: 3, correr: 9, escala: 1.9, sela: 0.3, flanco: 0.15 },
};

// Inimigos: cada horda usa um personagem anime que o jogador não pode escolher (nunca fica igual ao herói).
// Mudam tamanho, números e o brilho da espada. Hordas novas entram aqui.
// Monstros do Bestiário (Quaternius): visual 'bst:<Nome>' = client/src/bestiario.js (site) e godot-prototipo/modelos/<nome>.glb.
// Atacam com garra e soco, sem espada. Nascem só no acampamento do leste, nunca dentro da vila.
export const TIPOS_INIMIGO = {
  puglin: { nome: 'Puglin', horda: 'Monstros do Leste', visual: 'bst:Puglin', vida: 80, dano: 8, intervalo: 1.7, escala: 1, brilho: 0x8a3dff },
  imp: { nome: 'Imp', horda: 'Monstros do Leste', visual: 'bst:Imp', vida: 110, dano: 11, intervalo: 1.8, escala: 1, brilho: 0xff6a2a },
  chefe: { nome: 'Imp Chefe', horda: 'Monstros do Leste', visual: 'bst:Imp', vida: 220, dano: 16, intervalo: 1.5, escala: 1.15, brilho: 0xff2a3a },
  // o lobo (feito por IA, ferramentas/monstros-ia) era montaria de teste; virou bicho de caça (pedido do André 2026-11-03)
  lobo: { nome: 'Lobo', horda: 'Monstros do Leste', visual: 'lobo', vida: 95, dano: 10, intervalo: 1.5, escala: 1, brilho: 0xd8e6ff },
  // Monstros do Mixamo (pedido do André 2026-11-03; visual aprovado pela direção de arte 2026-11-04). O Warrok é chefe
  // (chefe: true vale como o Imp Chefe: não voa longe, não é puxado, sofre metade do controle). O golem de magma é o
  // Pumpkinhulk do Mixamo repintado de pedra e lava.
  golem: { nome: 'Golem de Magma', horda: 'Monstros do Leste', visual: 'golem', vida: 130, dano: 13, intervalo: 2.6, escala: 1, brilho: 0xff7a1a },
  maw: { nome: 'Maw', horda: 'Monstros do Leste', visual: 'maw', vida: 140, dano: 14, intervalo: 2.4, escala: 1, brilho: 0x9cff5a },
  warrok: { nome: 'Warrok', horda: 'Monstros do Leste', visual: 'warrok', vida: 260, dano: 18, intervalo: 2.0, escala: 1, brilho: 0xffcc40, chefe: true },
  // Clareira dos Golens (André 2026-12-14: "golem de pedra como o grupo geral, e ter um golem de magma como se fosse o
  // líder, e ele usasse um skill de range... no lugar do Warrok"; decisão: Forja e Clareira dos Golens). O golem de pedra
  // é o "monstro de pedra" do Tripo (rig do Tripo, ferramentas/golem-lava); no site (reserva) aparece com o corpo do golem.
  // O líder é o Golem de Magma maior, chefe como o Warrok, e joga bola de fogo de longe: skills = golpe de boss
  // (Simulacao.passoTipoSkills -> lancarSkillBoss 'pedra': círculo no chão no alvo, a bola voa e explode na hora do golpe).
  golem_pedra: { nome: 'Golem de Pedra', horda: 'Monstros do Leste', visual: 'golem', vida: 140, dano: 13, intervalo: 2.6, escala: 1, brilho: 0xffc040 },
  golem_lider: { nome: 'Golem de Magma Líder', horda: 'Monstros do Leste', visual: 'golem', vida: 260, dano: 18, intervalo: 2.0, escala: 1.3, brilho: 0xff7a1a, chefe: true,
    skills: [{ k: 'pedra', nome: 'Bola de Fogo', cd: 9, aviso: 1.3, r: 2.6, dano: 0.9, bola: true, longe: [4, 18], ef: { dot: { k: 'queima', dps: 0.012, dur: 3, max: 1 } } }] },
  // Bosses de mundo com modelo próprio (André 2026-11-11): o Titã do Quimera (do André; malha IA no esqueleto KayKit, CC0)
  // e o dragão evoluído da Quaternius (CC0). Só aparecem como boss (BOSSES_MUNDO); a força vem do boss, isto é a base.
  tita: { nome: 'Titã', horda: 'Monstros do Leste', visual: 'tita', vida: 260, dano: 18, intervalo: 2.2, escala: 1, brilho: 0x9ad8ff, chefe: true },
  dragao: { nome: 'Dragão', horda: 'Monstros do Leste', visual: 'dragao', vida: 260, dano: 18, intervalo: 2.0, escala: 1, brilho: 0xff6a2a, chefe: true },
  // espantalho de treino (TREINO, abaixo): não anda, não bate, não morre, não dá XP nem item
  espantalho: { nome: 'Espantalho de treino', horda: 'Treino', visual: 'espantalho', vida: 1000, dano: 0, intervalo: 99, escala: 1, brilho: 0, treino: true },
};
// Espantalho de treino (pedido do André 2026-11-03: "coloca um espantalho pra eu treinar golpes e testar na vila ali perto
// do ferreiro"). Apanha de tudo (golpe, skill, magia, crítico, congelar, atordoar), mostra o dano, mas nunca morre:
// quando a vida acaba ela volta cheia na hora, e depois de `volta` s sem apanhar também enche de novo.
// Não anda, não revida, não dá XP nem item e não conta para missão. raio = o quanto ele ocupa (ninguém atravessa).
// Modelo: Dummy do Fantasy Props MegaKit (Quaternius, CC0) em godot-prototipo/treino3d/.
export const TREINO = { volta: 4, raio: 0.38, alto: 1.6 }; // alto: a câmera passa por cima dele

// Combate dos monstros (André 2026-11-02, "combate amador"): o monstro avisa antes de bater (preparo, em s, com a
// animação bem devagar e um brilho vermelho), no máximo `aoMesmoTempo` batem no mesmo herói (os outros rodeiam a
// `roda` m), aguenta `firmeGolpes` golpes seguidos e fica firme (não para de apanhar, revida) por `firmeDur` s.
// Rolar ou dar dash na hora do golpe = esquiva: o próximo golpe do herói em `contraDur` s vale `contraK`x e é crítico.
export const COMBATE_INIMIGO = {
  // André 2026-11-04: "pode fazer igual Quimera tudo": preparo de 0,4 s, sem limite de quantos batem juntos
  // (aoMesmoTempo alto = todos vão para cima), perseguem correndo até encostar e, depois do golpe acertar,
  // esperam de cdMin a cdMax s (sorteado) para bater de novo, como o cd na(1.05, 1.5) do Quimera
  preparo: { puglin: 0.4, imp: 0.4, chefe: 0.4, lobo: 0.4, golem: 0.4, maw: 0.4, warrok: 0.4, golem_pedra: 0.4, golem_lider: 0.4 }, preparoTs: 0.3, golpeTs: 1.1, acerto: 0.45,
  aoMesmoTempo: 99, roda: 2.9, rodaVel: 1.6, perseguir: 3.6, chegar: 2.2, chegarDist: 2.6, folga: 0, cdMin: 1.05, cdMax: 1.5,
  // (2026-11-06: aqui tinha sobrado um 'aoMesmoTempo: 2' de um merge antigo que valia por cima do 99 e deixava só 2 baterem
  // juntos; André achou fácil demais tancar 7 ou 8. Saiu para voltar a regra do Quimera que ele pediu.)
  firmeGolpes: { puglin: 6, imp: 6, chefe: 4, lobo: 6, golem: 5, maw: 5, warrok: 4, golem_pedra: 5, golem_lider: 4 }, firmeJanela: 1.6, firmeDur: 2.0,
  contraDur: 1.5, contraK: 1.5, voaMorte: 1.4,
};

// Chave das missões (André 2026-11-27: "vou remover todas as missões... vou ter que refazer essas missões todas com
// uma pegada diferente"; depois voltam opcionais, com XP e prêmio, e os bots também fazem). false = desligada: nada é
// apagado (HISTORIA, DIARIAS, GUILDA, Escolta e o Aldo continuam aqui e o progresso salvo de cada conta fica). Com a
// história desligada a névoa abre cada região e recurso (pesca, lobo, forja...) no nível da missão que abria
// (historia.js liberado); quem já tinha feito a missão continua com tudo aberto. Os bots não procuram missão
// (missaoAtual = null) e o tempo livre volta para o grind. Para religar: troque para true.
// Névoa aberta (André 2026-12-03: "a área até o nível 30 já devia começar toda desbloqueada"): com as missões desligadas,
// toda região que abria até o Nv `ate` já começa aberta para todos (jogador e bot, Chama e Geada). 0 volta como era.
// André 2026-12-17: "essa área central... do 1 ao 50... não vai ter névoa nenhuma ali": até o Nv 48 (Vael inteiro: Oeste,
// Norte, Leste e Sul/Porto). A Ilha (Nv 50) e Aurora continuam com névoa.
export const NEVOA_ABERTA = { ate: 48 };
// André 2026-12-07 ("se não tiver história, vou reativá-las"): Diárias e Guilda voltam; não dependem da história (só do nível)
export const MISSOES_LIGA = { historia: false, diarias: true, guilda: true, escolta: false, aldo: false };

// Missões que os NPCs dão. horda = qual bando conta (TIPOS_INIMIGO[..].horda). {faltam} vira o número.
export const MISSOES = {
  bando: {
    nome: 'Expulsar os monstros do leste', horda: 'Monstros do Leste', total: 4,
    pedido: 'Monstros apareceram no leste, no fim do caminho. Derrube quatro deles e volte aqui.',
    andamento: 'Ainda faltam {faltam}. O acampamento fica no leste, é só seguir o caminho de terra.',
    pronto: 'Você conseguiu! A vila está em dívida com você, andarilho.',
    depois: 'Graças a você a estrada do leste anda mais calma.',
  },
};

// Mapa da Clareira de Vael. Cada mapa novo vira um objeto como este.
// Vila do começo: casas, praça, caminhos e árvores. Tudo aqui é sólido (servidor) e desenhado igual no cliente (client/src/vila.js).
const PRACA = { x: -6, z: -14, r: 4.6 };
const CASAS = [
  // w = largura (frente), d = fundo, h = altura da parede; a porta fica na frente (+z do giro ry), virada para a praça
  { id: 'lider', x: -6, z: -23.2, w: 7.4, d: 5.6, h: 3.6, chamine: true },
  { id: 'casa1', x: -15.5, z: -17.5, w: 5.6, d: 4.6, h: 2.8, chamine: true },
  { id: 'casa2', x: -16.5, z: -8.5, w: 5, d: 4.4, h: 2.7 },
  { id: 'curandeira', x: 4, z: -20.5, w: 5.4, d: 4.6, h: 2.8, chamine: true },
  { id: 'casa3', x: 5.5, z: -12.5, w: 4.8, d: 4.2, h: 2.6 },
  { id: 'ferraria', x: 4.4, z: -5, w: 4.4, d: 3.6, h: 2.6, ry: -1.25, aberta: true, chamine: true }, // virada para o caminho
].map((c) => ({ ...c, ry: c.ry ?? Math.atan2(PRACA.x - c.x, PRACA.z - c.z) }));
const portaDe = (c, dist = 1.2) => ({ x: c.x + Math.sin(c.ry) * (c.d / 2 + dist), z: c.z + Math.cos(c.ry) * (c.d / 2 + dist) });
// ---------- a mata: estrada principal tortuosa e 10 clareiras de caça (pedido do André 2026-11-03) ----------
// A estradinha de terra do leste vira a estrada principal: atravessa o campo de fora, sai dele pelo sul e segue em
// curvas pela mata (nunca reta). Nenhum monstro fica perto dela: cada campo de caça é uma clareira plana e limpa
// (sem árvore nem pedra dentro, só em volta) no meio da mata, a 26 m ou mais da estrada; chega-se por uma trilha
// estreita que sai da estrada e entra entre as árvores. A mata é andável (árvores espaçadas) e fecha nas bordas.
const ESTRADA = [[45, -3.2], [48.5, 1.5], [53, 7.5], [58, 13], [62.5, 19], [64, 27], [62, 37], [67, 47], [80, 56], [98, 62],
  [118, 56], [134, 44], [152, 50], [160, 66], [146, 82], [118, 88], [94, 98], [80, 114], [86, 136], [108, 148], [136, 142],
  [164, 148], [186, 166]];
// distância de (x, z) até a linha de pontos L (e o ponto mais perto)
function pertoDaLinha(L, x, z) {
  let md = Infinity, mp = L[0];
  for (let i = 1; i < L.length; i++) {
    const [ax, az] = L[i - 1], [bx, bz] = L[i], vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1))), px = ax + vx * t, pz = az + vz * t;
    const d = Math.hypot(x - px, z - pz); if (d < md) { md = d; mp = [px, pz]; }
  }
  return { d: md, p: mp };
}
// Os 10 campos de caça, da vila para o fim da estrada (nível 1 ao 25; o herói vai até o 30). Cada um tem UM bicho só
// (Puglin, Imp ou Lobo, alternando) e o mesmo nível aparece de novo com outro bicho, para o jogador escolher onde
// subir. A exceção é o Imp Chefe: todo campo tem 1 (pedido do André). caca1 é o campo antigo, agora só de Puglins.
const CLAREIRAS = [
  { id: 'caca1', tipo: 'puglin', nivel: 1, x: 77, z: -8 },
  { id: 'caca2', tipo: 'imp', nivel: 3, x: 34, z: 58 },
  { id: 'caca3', tipo: 'lobo', nivel: 5, x: 104, z: 30 },
  { id: 'caca4', tipo: 'puglin', nivel: 5, x: 160, z: 24 },
  { id: 'caca5', tipo: 'imp', nivel: 10, x: 190, z: 64 },
  { id: 'caca6', tipo: 'lobo', nivel: 10, x: 50, z: 96 },
  { id: 'caca7', tipo: 'puglin', nivel: 15, x: 116, z: 118 },
  { id: 'caca8', tipo: 'imp', nivel: 15, x: 52, z: 150 },
  { id: 'caca9', tipo: 'lobo', nivel: 20, x: 152, z: 112 },
  { id: 'caca10', tipo: 'imp', nivel: 25, x: 206, z: 134 },
  // fim da estrada (2026-11-04): monstros do Mixamo para variar antes do 30; o chefe destes é o Warrok
  { id: 'caca11', tipo: 'golem_pedra', nivel: 28, x: 162, z: 190, chefe: 'golem_lider' }, // golens de pedra + líder de magma (André 2026-12-14); antes golem + Warrok
  { id: 'caca12', tipo: 'maw', nivel: 30, x: 208, z: 186, chefe: 'warrok' },
];
const CLAREIRA_R = 12; // raio do campo (área de combate lisa); as árvores começam 1,5 m depois
// trilha de cada clareira: sai do ponto da estrada mais perto, faz uma curva entre as árvores e entra na clareira
const TRILHAS = CLAREIRAS.map((c, i) => {
  const { p } = pertoDaLinha(ESTRADA, c.x, c.z), dx = c.x - p[0], dz = c.z - p[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
  const lado = i % 2 ? 1 : -1, curva = (L - CLAREIRA_R) * 0.28 * lado;
  const em = (t, k) => [+(p[0] + dx * t - uz * k).toFixed(2), +(p[1] + dz * t + ux * k).toFixed(2)];
  const fim = (L - CLAREIRA_R + 2.5) / L;
  return [[+p[0].toFixed(2), +p[1].toFixed(2)], em(fim * 0.3, curva * 0.8), em(fim * 0.62, curva), em(fim, curva * 0.15)];
});

// caminhos de terra (linhas de pontos, largura em metros)
const CAMINHOS = [
  { largura: 2.4, pontos: [[0, 1], [-1.5, -4], [-4, -8.5], [PRACA.x, PRACA.z]] },
  // saída da vila para o leste: sai da estrada larga onde o herói nasce, por fora das casas (o André pediu, 2026-11-02:
  // a estradinha antiga passava espremida entre a casa3 e a ferraria)
  { largura: 2.4, pontos: [[0, 1], [5, 1.2], [10, 0.4], [14, -0.6], [17.5, -1.6], [21, -2.2]] },
  // a estradinha do leste continua: sai da vila pela passagem nas pedras e vira a estrada principal (ESTRADA, abaixo)
  { largura: 2.2, pontos: [[17, -2], [21, -2.2], [24.7, -3.1], [28, -3.9], [31.5, -3.5], [38, -3.4], [45, -3.2]] },
  // trilha estreita até o veio de cobre
  { largura: 1.5, pontos: [[44, -3.4], [45, -7.5], [46, -11.5]] },
  // estrada principal tortuosa pela mata (com o mesmo lastro de terra) e as trilhas que entram na mata até cada clareira
  { largura: 2.2, pontos: ESTRADA },
  ...TRILHAS.map((t) => ({ largura: 1.4, forca: 0.6, pontos: t })),
  ...CASAS.map((c) => ({ largura: 1.5, pontos: [[PRACA.x, PRACA.z], [portaDe(c, 0.6).x, portaDe(c, 0.6).z]] })),
];
// Pedras de verdade (Poly Haven): o herói não atravessa, sobe nas baixas (mini escalada) e escala as grandes.
// modelo = grade de alturas em shared/rochas.js (musgoN = pedra N do rock_moss_set_01); y = quanto fica enterrada
const ROCHAS = [
    { modelo: 'boulder04', x: -7, z: 7, s: 2.4, ry: 0, grande: true },
    { modelo: 'boulder04', x: -12.6, z: 12.6, s: 3.9, ry: 1.1, grande: true }, // a maior: lá de cima se vê a vila
    { modelo: 'boulder04', x: 5, z: 4, s: 0.72, ry: 2 },
    { modelo: 'musgo0', x: 10, z: -16.5, s: 1.9, ry: 0.5, y: -0.1 },
    { modelo: 'musgo1', x: -9, z: -3, s: 1.4, ry: 2.1, y: -0.1 },
    { modelo: 'musgo3', x: 11, z: 9, s: 1.6, ry: 1.2, y: -0.1 },
    { modelo: 'musgo4', x: -25, z: -2, s: 2.5, ry: 4, y: -0.1 },
    { modelo: 'musgo5', x: 15, z: -11, s: 1.3, ry: 0.8, y: -0.1 },
    { modelo: 'musgo0', x: 2, z: 14, s: 2, ry: 3, y: -0.1 },
    { modelo: 'musgo1', x: -19, z: 4, s: 1.8, ry: 5.1, y: -0.1 },
];
// árvores espalhadas em volta (sorteio fixo: servidor e cliente veem as mesmas)
function sortearArvores() {
  let sem = 1234; const rnd = (a, b) => { sem = (sem * 16807) % 2147483647; return a + (sem / 2147483647) * (b - a); };
  const livre = (x, z) => {
    if (x > -22 && x < 11 && z > -28.5 && z < -1.5) return false; // vila
    if (Math.hypot(x - 18, z - 3) < 8) return false; // acampamento do Bando
    if (Math.hypot(x, z) < 6) return false; // onde o herói nasce
    if (Math.hypot(x + 10, z - 10) < 9) return false; // rochas grandes
    if (ROCHAS.some((r) => Math.hypot(x - r.x, z - r.z) < 2.2 * r.s + 1)) return false;
    return true;
  };
  const lista = [];
  for (let t = 0; lista.length < 46 && t < 3000; t++) {
    const a = rnd(0, 6.283), r = rnd(9, 31), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!livre(x, z) || lista.some((o) => Math.hypot(o.x - x, o.z - z) < 3.6)) continue;
    lista.push({ x: +x.toFixed(2), z: +z.toFixed(2), s: +rnd(0.8, 1.25).toFixed(2), ry: +rnd(0, 6.28).toFixed(2), v: lista.length % 3 });
  }
  // algumas na vila, para sombra
  lista.push({ x: -12, z: -12.5, s: 1.1, ry: 1, v: 0 }, { x: -11.5, z: -26.5, s: 0.95, ry: 2, v: 1 }, { x: -1, z: -26, s: 1.2, ry: 4, v: 2 }, { x: -20, z: -13, s: 1, ry: 3, v: 1 });
  // lá fora (depois das da vila, para os ids a0... das árvores de antes não mudarem): bosque em volta do campo de caça,
  // que fica aberto e plano no meio (como as zonas de caça do Quimera), e do veio de cobre
  const longeDe = (x, z, cx, cz, r) => Math.hypot(x - cx, z - cz) > r;
  // a estrada agora vira para o sul dentro do campo de fora (ESTRADA) e uma trilha leva ao campo dos Puglins
  const estrada = [[24.7, -3.1], [28, -3.9], [31.5, -3.5], [38, -3.4], ...ESTRADA.slice(0, 7)];
  const naEstrada = (x, z) => pertoDaLinha(estrada, x, z).d < 4.5 || pertoDaLinha(TRILHAS[0], x, z).d < 2.4; // a câmera passa sem entrar em tronco
  for (let t = 0, n = 0; n < 34 && t < 4000; t++) {
    const a = rnd(0, 6.283), r = rnd(4, raioNaDirecao(FORA, a) - 2.5), x = FORA.x + Math.cos(a) * r, z = FORA.z + Math.sin(a) * r;
    if (!longeDe(x, z, CACA[0].x, CACA[0].z, CACA[0].r + 1.5) || !longeDe(x, z, MINA[0].x, MINA[0].z, MINA[0].r + 2.2) || naEstrada(x, z)) continue;
    if (Math.abs(x - 45.5) < 2.2 && z < -3 && z > -12) continue; // trilha do cobre
    if (lista.some((o) => Math.hypot(o.x - x, o.z - z) < 3.6)) continue;
    lista.push({ x: +x.toFixed(2), z: +z.toFixed(2), s: +rnd(0.85, 1.3).toFixed(2), ry: +rnd(0, 6.28).toFixed(2), v: lista.length % 3 }); n++;
  }
  // três árvores grandes em cima da borda de pedras, para quebrar a linha (direção de arte)
  for (const a of [0.55, 2.35, 4.6]) {
    const r = raioNaDirecao(FORA, a) + 0.4;
    lista.push({ x: +(FORA.x + Math.cos(a) * r).toFixed(2), z: +(FORA.z + Math.sin(a) * r).toFixed(2), s: 1.55, ry: +(a * 2).toFixed(2), v: lista.length % 3 });
  }
  return lista;
}

// ---------- mapa de fora da vila ----------
// A vila é o círculo de raio 34; a estradinha do leste sai por uma passagem nas pedras (corredor) e chega numa clareira
// grande (FORA, borda irregular) com o primeiro campo de caça e um veio de cobre pequeno.
// borda orgânica (direção de arte): elipse 30 × 23 m alongada para o leste, com ondas na borda (raio varia uns ±20%)
const FORA = { x: 66, z: -3, rx: 30, rz: 23, lobos: [[3, 0.13, 2.1], [2, 0.07, -0.6], [5, 0.05, 2.2]] };
// Campo de caça (regra das zonas de caça do Quimera, znSp): sempre "n" monstros. A cada "passo" s, se falta algum,
// nasce um num ponto ao acaso do campo (até 85% do raio, a pelo menos "longe" m de qualquer jogador). O próximo vem
// em "rapido" s enquanto houver menos da metade, senão em "normal" s. Quem morre some depois de "corpo" s e abre a vaga.
// tipos: um por vaga, para o Godot ter um modelo fixo por vaga. Cada campo é uma clareira (CLAREIRAS, acima) com um
// bicho só e 1 Imp Chefe; nivel = nível dos monstros (vida, dano e XP sobem com ele: NIVEL_INIMIGO).
// ritmo igual para TODOS os campos de caça e covis (André 2026-11-29: "quero que todos sejam iguais", sem variar por
// nível ou spot): um monstro a cada 10 s (normal), 5 s com menos da metade (rapido). afasta = m mínimos entre os que
// nascem ("eles ficam sempre muito juntos": é para puxar e juntar). Antes: 0,3 s / 1,5 s (covis 0,4 s / 2 s), sem distância
export const CACA_RITMO = { passo: 0.35, rapido: 5, normal: 10, afasta: 5 };
const NOME_CLAREIRA = { puglin: 'Clareira dos Puglins', imp: 'Clareira dos Imps', lobo: 'Clareira dos Lobos', golem: 'Clareira dos Golens', golem_pedra: 'Clareira dos Golens', maw: 'Clareira dos Maws' };
export const CACA = [
  ...CLAREIRAS.map((c) => ({ id: c.id, nome: NOME_CLAREIRA[c.tipo], nivel: c.nivel, bicho: c.tipo, x: c.x, z: c.z, r: CLAREIRA_R,
    n: 11, tipos: [...Array(10).fill(c.tipo), 'chefe'].map((t) => (t === 'chefe' && c.chefe) || t), ...CACA_RITMO, longe: 6, corpo: 2.2, ate: 0.85 })),
];
// Nível dos monstros: cada nível acima do 1 soma uma fração da vida, do dano, do XP e do ouro de base (TIPOS_INIMIGO,
// XP_INIMIGO e DROPS). A curva acompanha o herói (dano +8%/nível mais os pontos e o equipamento); XP cai quando o herói
// passa muito do nível do bicho (acima de "folga" níveis, perde "perde" por nível, até "min").
// Diferença de nível igual ao Quimera (André 2026-11-04, "o dano vai diminuindo de acordo com o nível"):
//  - monstro acima do herói bate +danoAcima por nível; herói acima do monstro apanha -danoAbaixo por nível (até danoAbaixoMin)
//  - um golpe de monstro nunca tira mais que teto (chefe: tetoChefe) da vida máxima, vezes o mesmo desconto
//  - herói bate menos em monstro com mais de golpeFolga níveis acima (-golpeCai por nível, até golpeMin) e mais no de
//    nível abaixo (+golpeSobe por nível, até golpeMax)
//  - XP: monstro 2+ níveis acima dá +xpSobe por nível (até xpMax); herói 3+ níveis acima perde xpCai por nível (até xpMin)
//    e, passando xpAlemDe níveis acima, cada nível a mais multiplica o XP por xpAlem (André 2026-11-09: sem limite de
//    nível, o castigo de XP só aumenta quanto mais acima do bicho)
//  - nome do monstro: cinza (fácil) com corFacil níveis ou menos, vermelho (perigo) com corForte ou mais, verde no meio
// folga, perde e min eram a regra de XP de antes (sem uso desde 2026-11-04, ficam por causa da regra "Nada some").
// Ajuste fino depois do teste (André 2026-11-06: "volta a regra do Quimera, testo, se achar fácil ainda modificamos"):
// forca = o dano de base dos monstros vezes isto; resistencia = a vida de base vezes isto; defesaBase + defesaNivel x nível do monstro = o quanto de defesa o herói
// precisa para segurar metade do golpe (reducaoContra em shared/progresso.js). Com forca 1 e defesaNivel 0 fica igual a
// antes (regra do Quimera). André testou a 1515 e achou fácil: ligado forca 1.5, resistencia 1.6 e defesaNivel 6
// (simulador: Nv5 com Rara aguenta 3 a 5 Puglins Nv5, com 10 morre; 10 níveis acima, mata 10 fácil).
// André 2026-11-07 ("mexe no dano dos bichos, pode aumentar mais; a defesa do equipamento igual ao Quimera"): a defesa
// segue a conta do Quimera (Gl: def / (def + 10 + 3 x nível do monstro), sem teto), o dano cresce 0.32 por nível como
// no Quimera (era 0.18) e forca 1.8 (era 1.5). Simulador: Nv5 com Rara aguenta 3 Puglins Nv5, com 5 morre.
// ouro (André 2026-11-16, estudo da economia): era 0.15 por nível; agora 0.06 (o ouro dos monstros crescia demais e o pack
// não compensava). A base também cai: ECONOMIA.ouroMonstro.
export const NIVEL_INIMIGO = { forca: 1.8, resistencia: 1.6, defesaBase: 10, defesaNivel: 3, defesaMax: 1, vida: 0.16, dano: 0.32, xp: 0.5, ouro: 0.06, folga: 5, perde: 0.15, min: 0.1,
  danoAcima: 0.06, danoAbaixo: 0.05, danoAbaixoMin: 0.55, teto: 0.3, tetoChefe: 0.45,
  golpeFolga: 3, golpeCai: 0.06, golpeMin: 0.6, golpeSobe: 0.04, golpeMax: 1.4,
  xpSobe: 0.15, xpMax: 1.6, xpCai: 0.2, xpMin: 0.15, xpAlemDe: 7, xpAlem: 0.9, corFacil: -3, corForte: 2,
  // vida extra (André 2026-11-28): do Nv 40 a vida sobe forte para o equipamento ser necessário: no 40 já se sente, no 50
  // mais, no 60 sem Épico "não sai do lugar"; depois do 60 continua subindo até o 100. Nv 1-39 igual. Dano, XP e
  // habilidades não mudam. Pontos [nível, vezes a vida], reta entre eles, fixo depois do último.
  vidaExtra: [[40, 1], [50, 2.6], [60, 5], [100, 6.5]],
  // vida de TODOS os monstros +10% (André 2026-12-03, sem exceção, igual para quem caça sozinho ou em time; dano, XP e habilidades iguais).
  // Boss de mundo (a cada ~5 h) fica com +20% no total (COMBATE_BOSS.vidaExtra): virarBoss troca o +10% pelo +20%.
  vidaMobs: 1.1 };
export const vidaExtraInimigo = (nivel = 1, N = NIVEL_INIMIGO) => {
  const p = N.vidaExtra || [], n = nivel || 1;
  if (!p.length || n <= p[0][0]) return 1;
  for (let i = 1; i < p.length; i++) if (n <= p[i][0]) { const [a, va] = p[i - 1], [b, vb] = p[i]; return va + (vb - va) * (n - a) / (b - a); }
  return p[p.length - 1][1];
};
export const statusInimigo = (tipo, nivel = 1) => {
  const t = TIPOS_INIMIGO[tipo], k = Math.max(0, (nivel || 1) - 1);
  return { vida: Math.round(t.vida * (NIVEL_INIMIGO.resistencia ?? 1) * (1 + NIVEL_INIMIGO.vida * k) * vidaExtraInimigo(nivel) * (NIVEL_INIMIGO.vidaMobs ?? 1)), dano: Math.round(t.dano * (NIVEL_INIMIGO.forca ?? 1) * (1 + NIVEL_INIMIGO.dano * k)) };
};
// A mata andável: círculos de borda ondulada ao longo da estrada e em volta de cada clareira, ligados por corredores
// (a saída do campo de fora pelo sul e as trilhas). Sem anel de pedra (direção de arte: borda de mata fechada).
// círculos de mata aberta que ligam vila, campo de fora, Terras da Estrada e a mata (x, z, raio)
const LIGACOES = [
  [-44, -12, 16], [-40, 18, 16], [-22, -42, 16], [8, -46, 16], [32, -34, 15], // volta da vila (oeste e norte)
  [52, -36, 14], [78, -36, 15], [100, -20, 14], [104, 8, 14], // volta do campo de fora (norte e leste)
  [28, 25, 14], [18, 45, 15], [16, 72, 15], [8, 98, 16], // entre a vila, o campo de fora, as Terras e a mata
  [-18, 106, 15], [-40, 100, 15], [-46, 75, 16], [-44, 45, 15], // volta das Terras da Estrada
  [-28, 36, 12], [-36, -30, 12], [38, -16, 10], // buracos que ainda deixavam pedaço de borda na vila
  [48, 22, 12], [70, 26, 13], [90, 20, 12], // sul do campo de fora (encosta na mata da estrada)
  [38, 7, 7], [0, 40, 7], [88, -25, 7], // fecham as últimas falhas do anel de pedras (vila leste e norte, FORA oeste e sudeste)
];
function montarMata() {
  const areas = [], corredores = [{ a: [63, 12], b: [63.5, 34], larg: 12, mata: true }];
  const folga = (x, z) => { // quanto falta até a borda do campo de fora e da vila (para a mata não abrir o anel de pedras)
    const df = Math.hypot(x - FORA.x, z - FORA.z) - raioNaDirecao(FORA, Math.atan2(z - FORA.z, x - FORA.x));
    return Math.min(df, Math.hypot(x, z) - 34);
  };
  const circulo = (x, z, r) => {
    const n = areas.length, rr = Math.min(r, folga(x, z) - 4);
    if (rr >= 9) areas.push({ x: +x.toFixed(2), z: +z.toFixed(2), rx: +rr.toFixed(2), rz: +rr.toFixed(2), mata: true, lobos: [[3, 0.07, n * 1.7], [5, 0.05, n * 0.9]] });
  };
  for (let i = 5; i < ESTRADA.length - 1; i++) { // a cada ~16 m da estrada
    const [ax, az] = ESTRADA[i], [bx, bz] = ESTRADA[i + 1], L = Math.hypot(bx - ax, bz - az);
    for (let d = 0; d < L; d += 16) circulo(ax + (bx - ax) * d / L, az + (bz - az) * d / L, 24);
  }
  circulo(...ESTRADA[ESTRADA.length - 1], 20);
  CLAREIRAS.forEach((c, i) => {
    if (i === 0) return; // o campo dos Puglins fica dentro do campo de fora
    circulo(c.x, c.z, CLAREIRA_R + 9);
    const t = TRILHAS[i];
    for (let k = 1; k < t.length; k++) corredores.push({ a: t[k - 1], b: t[k], larg: 10, mata: true });
  });
  // Mapa aberto (André 2026-11-04: "não quero essas ilhas... o mapa tem que ser uma coisa só, fluida e aberta"): mata
  // andável em volta da vila, do campo de fora e das Terras da Estrada, encostando nelas e na mata da estrada. Assim
  // não sobra borda de ilha: sai-se da vila andando para dentro da mata aberta, e o limite do mapa fica lá no fundo,
  // na mata fechada. Vêm depois das outras áreas (as de antes não mudam de índice).
  for (const [x, z, r] of LIGACOES) {
    const n = areas.length;
    areas.push({ x, z, rx: r, rz: r, mata: true, ligacao: true, lobos: [[3, 0.07, n * 1.7], [5, 0.05, n * 0.9]] });
  }
  return { areas, corredores };
}
const MATA = montarMata();

// ---------- cenário da mata: ruínas, pedras, troncos caídos (pedido do André 2026-11-03: "o mapa está muito genérico") ----------
// Modelos CC0 (godot-prototipo/cenario3d, montados por ferramentas/cenario/preparar.mjs a partir do New-Game-Anime-fontes:
// Quaternius Stylized Nature e Medieval Village MegaKit, Poly Haven). Cada CONJUNTO é um lugar marcante montado com várias
// peças: [modelo, dx, dz, dy, ry, s, rx, rz] (metros e radianos, no sistema do conjunto; dy < 0 = enterrado, que é o que
// faz parede e pilar inteiros virarem ruína quebrada). r = raio que o conjunto ocupa (árvore nenhuma nasce dentro).
// Cada clareira de caça ganha um na borda (direção de arte: clareira com um marco) e a estrada ganha outros pelo caminho.
const CONJUNTOS = {
  // torre de vigia caída: quatro pilares de alturas diferentes, paredes afundadas e tortas, uma tombada no chão.
  // 2026-11-04 (direção de arte, André aprovou): 1,45x maior e com um pedaço de pilar e de parede por cima, para o canto
  // mais alto passar das copas (~6 m) e o marco aparecer de longe; mais hera.
  ruina: { r: 4.6, esc: 1.45, pecas: [
    ['pilar', -2, -2, 1.2, 0.3, 1, 0.04, 0], ['parede', -1.3, -2, 0.9, 0, 1, 0, -0.12],
    ['hera1', -2.15, -1.8, 4.0, 0.3, 1], ['hera1', 1, -1.78, 1.35, 0, 0.8], ['hera4', -2.2, 1.0, 0.95, 1.57, 1], ['hera4', -1.6, -2.2, 3.7, 3.14, 1],
    ['piso', -1, -1, 0.02, 0, 1, 0.02, 0], ['piso', 1, -1, 0.03, 0, 1, 0, -0.03], ['piso', -1, 1, 0.01, 0, 1, -0.03, 0.02],
    ['pilar', -2, -2, -0.3, 0, 1], ['pilar', 2, -2, -1.5, 1.57, 1, 0, 0.05], ['pilar', 2, 2, -2.2, 3.14, 1], ['pilar', -2, 2, -0.9, 4.71, 1, 0.06, 0],
    ['parede', -1, -2, -0.8, 0, 1], ['parede', 1, -2, -1.7, 0, 1, 0, 0.22],
    ['parede_janela', -2, -1, -0.5, 1.57, 1], ['parede', -2, 1, -2.1, 1.57, 1, 0.1, 0],
    ['parede', 3.6, 1.2, 0.05, 0.35, 1, -1.5, 0],
    ['hera1', -1.78, -1, 2.45, 1.57, 1], ['hera4', -0.6, -1.8, 2.2, 0, 1],
    ['tijolo1', 0.4, 0.6, 0.06, 0.4, 1.2], ['tijolo3', 1.3, 1.6, 0.06, 1.9, 1.3], ['tijolo1', 2.8, -0.6, 0.06, 2.6, 1.1], ['tijolo3', -0.2, 2.9, 0.06, 0.2, 1.2],
    ['tijolo1', 3.1, 2.7, 0.06, 1.1, 1], ['tijolo3', -2.9, -2.8, 0.06, 2.2, 1.1], ['tijolo1', 1.6, -2.8, 0.06, 0.8, 1.2],
    ['cogumelo', -2.4, 2.5, 0, 0.5, 0.9], ['samambaia', 2.9, -2.9, 0, 1.2, 0.8], ['arbusto', -3.2, 0.2, 0, 2, 0.9],
  ] },
  // portal em ruínas: um arco de janela de pé entre dois pilares, a escada afundada na frente e a parede vizinha caída.
  // 2026-11-04: 1,7x maior (o arco fica com ~5 m e passa das copas de perto) e hera nos pilares.
  arco: { r: 3.6, esc: 1.7, pecas: [
    ['hera4', -1.15, 0.25, 2.55, 0, 1], ['hera1', 1.15, 0.25, 2.0, 0, 0.8], ['hera4', 2.25, 0.42, 1.0, 0, 0.9],
    ['parede_janela', 0, 0, -0.35, 0, 1], ['pilar', -1.15, 0, -0.3, 0, 1], ['pilar', 1.15, 0, -0.9, 3.14, 1, 0, -0.04],
    ['escada', 0, 1.35, -0.55, 3.14, 1, 0.05, 0], ['parede', 2.25, 0.2, -1.9, 0, 1, 0, 0.25], ['parede', -2.4, -0.6, -2.3, 0.2, 1, 0, -0.18],
    ['hera4', 0.55, 0.12, 2.25, 0, 1], ['hera1', -0.95, 0.15, 2.5, 0, 0.9],
    ['tijolo1', 1.2, 1.2, 0.06, 0.4, 1.2], ['tijolo3', 2.6, 1.4, 0.06, 1.2, 1.2], ['tijolo1', -1.8, 1.6, 0.06, 2.2, 1.1], ['tijolo3', -2.9, 0.8, 0.06, 0.6, 1.2],
    ['arbusto', -2.5, 1.9, 0, 0.3, 0.8], ['samambaia', 2.6, -1.4, 0, 2.2, 0.7],
  ] },
  // santuário: uma estátua velha num piso de pedra, cercada por pilares quebrados quase no chão
  estatua: { r: 3.4, pecas: [
    ['piso', -1, -1, 0.02, 0, 1, 0.02, 0], ['piso', 1, -1, 0.02, 0, 1, 0, 0.02], ['piso', -1, 1, 0.01, 0, 1, -0.02, 0], ['piso', 1, 1, 0.03, 0, 1, 0, -0.03],
    ['estatua', 0, -0.2, 0.02, 0, 1.25],
    ['pilar', -1.9, -1.9, -2.2, 0, 1], ['pilar', 1.9, -1.9, -2.4, 1.57, 1], ['pilar', 1.9, 1.9, -1.9, 3.14, 1, 0.08, 0], ['pilar', -1.9, 1.9, -2.5, 4.71, 1],
    ['tijolo1', 2.3, 0.4, 0.06, 0.4, 1.2], ['tijolo3', -2.4, -0.3, 0.06, 1.7, 1.2], ['tijolo1', 0.5, 2.5, 0.06, 2.4, 1.1],
    ['arbusto_flor', -2.6, 1.0, 0, 0.6, 0.8], ['arbusto_flor', 2.6, -1.2, 0, 2.6, 0.75], ['samambaia', 0.3, -2.7, 0, 1.4, 0.7],
  ] },
  // rochedo: pedras grandes amontoadas, com cogumelo e samambaia na sombra
  rochedo: { r: 4.2, pecas: [
    ['rocha3', 0, 0, 0, 0, 1.6], ['rocha1', 2.7, 1.1, 0, 1, 1.1], ['rocha2', -2.4, 1.3, 0, 2, 0.8], ['rocha2', 1.1, 2.8, 0, 4, 0.45],
    ['cogumelo', -1.2, 2.6, 0, 0.3, 1], ['cogumelo', -0.7, 2.9, 0, 2, 0.7], ['cogumelo', 3.3, -0.6, 0, 1, 0.8],
    ['samambaia', -2.6, -1.6, 0, 0.8, 0.8], ['arbusto', 3.4, 2.6, 0, 1.4, 0.8],
  ] },
  // tronco caído: dois troncos velhos no chão, com orelha-de-pau e cogumelos
  tronco: { r: 3.8, pecas: [
    ['tronco_caido', 0, 0, 0.05, 0, 1.5], ['tronco_caido', 1.0, 2.3, 0.02, 0.9, 1.0],
    ['orelha_de_pau', 0.9, 0.35, 0.45, 0, 0.6], ['orelha_de_pau', -1.6, -0.45, 0.3, 3.1, 0.5],
    ['cogumelo', -0.6, 0.95, 0, 0.4, 0.9], ['cogumelo', -0.2, 1.1, 0, 2.2, 0.6], ['cogumelo', 2.4, 1.2, 0, 1.1, 0.8],
    ['toco2', 3.4, -0.9, 0, 0.5, 1], ['samambaia', -2.8, 1.2, 0, 1.2, 0.8], ['planta', 1.6, -1.3, 0, 0.6, 1.2],
  ] },
  // árvore morta gigante: marca de longe (sem folha), pedras na raiz. 2026-11-04: ~16 m (o dobro das árvores vivas)
  // e o tronco cinza-claro (ferramentas/cenario/preparar.mjs pinta a casca)
  arvore_morta: { r: 3.4, pecas: [
    ['arvore_morta3', 0, 0, 0, 0, 1.25], ['rocha2', 1.8, 1.1, 0, 0.7, 0.5], ['rocha1', -1.7, -1.4, 0, 2.3, 0.35],
    ['cogumelo', 0.9, -1.0, 0, 0.3, 0.8], ['orelha_de_pau', -0.55, 0.35, 0.7, 2.6, 0.5], ['samambaia', -1.8, 1.6, 0, 0.4, 0.7],
  ] },
  // acampamento abandonado: fogueira de pedra, tocos de banco, um tronco e a carroça largada torta
  acampamento: { r: 4.4, pecas: [
    ['fogueira', 0, 0, 0.05, 0, 1], ['toco2', 1.7, 0.4, 0, 0.5, 0.8], ['toco2', -1.2, 1.4, 0, 2.1, 0.75], ['tronco_caido', 0, -1.9, 0.02, 0.15, 0.9],
    ['carroca', 3.0, -1.6, 0.0, 0.6, 1, 0, 0.12], ['arbusto', -2.8, -1.5, 0, 0.4, 0.9], ['cogumelo', -2.0, 2.2, 0, 1.2, 0.8],
  ] },
};
// esc: o conjunto inteiro cresce (posições e peças de pedra); planta, cogumelo, arbusto e samambaia mudam só de lugar
const NAO_CRESCE = new Set(['cogumelo', 'samambaia', 'arbusto', 'arbusto_flor', 'planta', 'orelha_de_pau']);
for (const C of Object.values(CONJUNTOS)) {
  if (!C.esc) continue;
  C.r = +(C.r * C.esc).toFixed(2);
  C.pecas = C.pecas.map(([m, dx, dz, dy, ry, s, rx = 0, rz = 0]) => [m, dx * C.esc, dz * C.esc, dy * C.esc, ry, NAO_CRESCE.has(m) ? s : s * C.esc, rx, rz]);
}
// raio de colisão de cada modelo (os pequenos não têm: o herói passa por cima de tijolo, cogumelo e planta).
// tronco_caido e paredes viram uma fila de círculos ao longo do comprimento (x do modelo).
const SOLIDO_CENARIO = { pilar: 0.4, estatua: 0.75, rocha1: 1.35, rocha2: 1.2, rocha3: 1.4, arvore_morta1: 0.55, arvore_morta3: 0.6, fogueira: 0.75, toco2: 0.65 };
// altura de cada modelo (m, sem escala): por cima disso não bate (a câmera passa por cima do tronco caído)
const ALTO_CENARIO = { pilar: 3, estatua: 1.7, rocha1: 2, rocha2: 1.85, rocha3: 2, arvore_morta1: 9, arvore_morta3: 12.9, fogueira: 0.2, toco2: 0.3, parede: 3.1, parede_janela: 3.1, tronco_caido: 0.75, carroca: 1.5, escada: 1 };
const FILA_CENARIO = { parede: [[-0.65, 0.4], [0, 0.4], [0.65, 0.4]], parede_janela: [[-0.7, 0.4], [0.7, 0.4]], tronco_caido: [[-1.35, 0.4], [-0.45, 0.42], [0.45, 0.42], [1.35, 0.4]], carroca: [[0, 0.9]], escada: [[0, 0.95]] };
// marcos: cada clareira (menos a primeira, que fica no campo de fora) e alguns pontos da estrada (índice em ESTRADA, lado)
const MARCOS_CLAREIRA = ['ruina', 'rochedo', 'estatua', 'tronco', 'arco', 'arvore_morta', 'ruina', 'acampamento', 'rochedo', 'rochedo', 'arvore_morta']; // caca11 (golem) e caca12 (Maw): 2026-11-04
const MARCOS_ESTRADA = [[5, 1, 'tronco'], [8, -1, 'arco'], [11, 1, 'arvore_morta'], [14, -1, 'ruina'], [17, 1, 'estatua'], [20, -1, 'tronco'], [22, 1, 'ruina']];
function montarCenario() {
  const M = { areas: [{ x: 0, z: 0, r: 34 }, FORA].concat(MATA.areas), corredores: [{ a: [27, -2.7], b: [44, -3.4], larg: 9 }].concat(MATA.corredores) };
  const marcos = [], pecas = [], solidos = [], arvoresVila = sortearArvores();
  const cabe = (x, z, r) => arvoresVila.every((a) => Math.hypot(x - a.x, z - a.z) > r + 0.6) && dentroDoMapa(M, x, z, r * 0.6) && Math.hypot(x, z) > 40
    && pertoDaLinha(ESTRADA, x, z).d > r + 3 && TRILHAS.every((L) => pertoDaLinha(L, x, z).d > r + 2)
    && CLAREIRAS.every((c) => Math.hypot(x - c.x, z - c.z) > CLAREIRA_R + r + 0.5)
    && Math.hypot(x - MINA[0].x, z - MINA[0].z) > MINA[0].r + r + 2
    && marcos.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 6);
  // procura um lugar perto de (cx, cz) na direção ang (tenta girar e afastar) e vira a frente (+z do conjunto) para (fx, fz)
  const colocar = (tipo, cx, cz, ang, dist, fx, fz) => {
    const C = CONJUNTOS[tipo];
    for (let t = 0; t < 40; t++) {
      const a = ang + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 0.22, d = dist + (t >= 20 ? 2.5 : 0);
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!cabe(x, z, C.r)) continue;
      const ry = Math.atan2(fx - x, fz - z);
      marcos.push({ tipo, x: +x.toFixed(2), z: +z.toFixed(2), r: C.r, ry: +ry.toFixed(3) });
      return true;
    }
    return false;
  };
  CLAREIRAS.slice(1).forEach((c, i) => {
    const t = TRILHAS[i + 1], [ex, ez] = t[t.length - 1]; // a trilha entra por aqui: o marco fica do outro lado, um pouco de lado
    const ang = Math.atan2(c.z - ez, c.x - ex) + (i % 2 ? 0.7 : -0.7);
    colocar(MARCOS_CLAREIRA[i], c.x, c.z, ang, CLAREIRA_R + CONJUNTOS[MARCOS_CLAREIRA[i]].r + 1.2, c.x, c.z);
  });
  for (const [i, lado, tipo] of MARCOS_ESTRADA) {
    const [ax, az] = ESTRADA[Math.max(0, i - 1)], [bx, bz] = ESTRADA[Math.min(ESTRADA.length - 1, i + (i === ESTRADA.length - 1 ? 0 : 1))];
    const [px, pz] = ESTRADA[i], dir = Math.atan2(bz - az, bx - ax) + lado * Math.PI / 2;
    colocar(tipo, px, pz, dir, CONJUNTOS[tipo].r + 4.2, px, pz);
  }
  // as peças em coordenadas do mundo (y = dy: o chão da mata é plano) e os sólidos de cada uma
  for (const mk of marcos) {
    const cs = Math.cos(mk.ry), sn = Math.sin(mk.ry);
    const mundo = (dx, dz) => [mk.x + dx * cs + dz * sn, mk.z - dx * sn + dz * cs];
    for (const [m, dx, dz, dy, ry, s, rx = 0, rz = 0] of CONJUNTOS[mk.tipo].pecas) {
      const [x, z] = mundo(dx, dz), rr = mk.ry + ry;
      pecas.push({ m, x: +x.toFixed(2), z: +z.toFixed(2), y: dy, ry: +rr.toFixed(3), s, ...(rx ? { rx } : {}), ...(rz ? { rz } : {}) });
      const alto = +Math.max(0.2, (rx ? 0.45 : ALTO_CENARIO[m] * s) + dy).toFixed(2); // parede tombada (rx) fica baixinha
      if (SOLIDO_CENARIO[m]) solidos.push({ x: +x.toFixed(2), z: +z.toFixed(2), r: +(SOLIDO_CENARIO[m] * s).toFixed(2), alto });
      for (const [lx, r] of FILA_CENARIO[m] || []) { // ao longo do x do modelo, girado com ele
        const c2 = Math.cos(rr), s2 = Math.sin(rr);
        solidos.push({ x: +(x + lx * s * c2).toFixed(2), z: +(z - lx * s * s2).toFixed(2), r: +(r * s).toFixed(2), alto });
      }
    }
  }
  return { marcos, pecas, solidos };
}
let CENARIO_FEITO = null; // montado na primeira vez que alguém pede (a MINA é declarada mais abaixo)
const cenario = () => (CENARIO_FEITO ||= montarCenario());
// Árvores da mata (enfeite sólido; desde 2026-11-03 todas dão lenha, ids m0, m1...): espaçadas dentro da área andável
// (dá para andar entre elas), fechadas num anel em volta de cada clareira e numa faixa densa logo depois da borda.
// Nada na estrada, nas trilhas, dentro das clareiras nem em cima dos marcos (CENARIO). Sorteio fixo: servidor, site e
// Godot veem as mesmas (o Godot desenha em MultiMesh, por pedaços).
// 2026-11-03 (André: "pode diminuir a quantidade delas"): por dentro da mata andável o espaço entre árvores subiu de
// 5,4 m para 6,6 m (menos árvores, mais chão para os marcos e o mato); o anel das clareiras e a borda continuam fechados.
function sortearMata() {
  let sem = 4321; const rnd = (a, b) => { sem = (sem * 16807) % 2147483647; return a + (sem / 2147483647) * (b - a); };
  const M = { areas: MATA.areas, corredores: MATA.corredores };
  const x0 = Math.min(...MATA.areas.map((a) => a.x - a.rx)) - 12, x1 = Math.max(...MATA.areas.map((a) => a.x + a.rx)) + 12;
  const z0 = Math.min(...MATA.areas.map((a) => a.z - a.rz)) - 12, z1 = Math.max(...MATA.areas.map((a) => a.z + a.rz)) + 12;
  const grade = new Map(), cel = 6, chave = (i, j) => i * 10007 + j, lista = [];
  const livre = (x, z, esp) => {
    const i = Math.floor(x / cel), j = Math.floor(z / cel);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const o of grade.get(chave(a, b)) || []) if (Math.hypot(o.x - x, o.z - z) < esp) return false;
    return true;
  };
  const tentativas = Math.round((x1 - x0) * (z1 - z0) / 2.2);
  for (let t = 0; t < tentativas; t++) {
    const x = rnd(x0, x1), z = rnd(z0, z1), dentro = dentroDoMapa(M, x, z, 0);
    if (!dentro && !dentroDoMapa(M, x, z, -9)) continue; // longe demais da borda: ninguém vê
    const df = Math.hypot(x - FORA.x, z - FORA.z) - raioNaDirecao(FORA, Math.atan2(z - FORA.z, x - FORA.x));
    if (df < 2 || Math.hypot(x, z) < 37) continue; // o campo de fora e a vila têm as árvores deles
    if (naTerras(x, z, 1.5)) continue; // as Terras da Estrada são chão de construir (a mata aberta só encosta nelas)
    if (pertoDaLinha(ESTRADA, x, z).d < 5.5 || TRILHAS.some((L) => pertoDaLinha(L, x, z).d < 2.2)) continue;
    const dc = Math.min(...CLAREIRAS.map((c) => Math.hypot(x - c.x, z - c.z)));
    if (dc < CLAREIRA_R + 1.5) continue; // a área de combate fica limpa
    if (cenario().marcos.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1.2)) continue; // em cima de ruína ou rochedo, não
    const anel = dc < CLAREIRA_R + 5, esp = anel ? 2.7 : dentro ? 6.6 : 3.3;
    if (!livre(x, z, esp)) continue;
    // direção de arte: nada de pomar. Tamanho de 0,7 a 1,4, modelo ao acaso e a posição ainda sai até 40% do espaço
    // para o lado (a grade de espaço usa a posição sorteada; o tremido só vale se não cair na estrada nem na clareira)
    let jx = x + rnd(-0.4, 0.4) * esp, jz = z + rnd(-0.4, 0.4) * esp;
    if (pertoDaLinha(ESTRADA, jx, jz).d < 5.5 || TRILHAS.some((L) => pertoDaLinha(L, jx, jz).d < 2.2)
      || Math.min(...CLAREIRAS.map((c) => Math.hypot(jx - c.x, jz - c.z))) < CLAREIRA_R + 1.5
      || cenario().marcos.some((o) => Math.hypot(jx - o.x, jz - o.z) < o.r + 1.2)) { jx = x; jz = z; }
    const a = { x: +jx.toFixed(2), z: +jz.toFixed(2), s: +(dentro && !anel ? rnd(0.7, 1.4) : rnd(0.9, 1.4)).toFixed(2), ry: +rnd(0, 6.28).toFixed(2), v: Math.floor(rnd(0, 2.999)) };
    lista.push(a);
    const k = chave(Math.floor(x / cel), Math.floor(z / cel)); if (!grade.has(k)) grade.set(k, []); grade.get(k).push(a);
  }
  // Terras da Estrada (2026-11-04, André tirou o anel de pedras): a borda vira mata fechada, três fileiras de árvores
  // tortas por fora da área e da passagem. Vêm depois das outras, para os ids m0, m1... de antes não mudarem.
  const T = VILA_LOTES.area, P = VILA_LOTES.passagem;
  const andavel = { areas: [{ x: 0, z: 0, r: 34 }, FORA, ...MATA.areas, T], corredores: [...MATA.corredores, P, LAGO_GRANDE_PASSAGEM] }; // 2026-11-06: + a passagem do Lago Grande
  const borda = [];
  for (const [fora, esp] of [[1.2, 2.6], [3.9, 3.0], [6.8, 3.6]]) {
    for (let a = 0; a < 6.283;) {
      const R = raioNaDirecao(T, a) + fora;
      borda.push([T.x + Math.cos(a) * R, T.z + Math.sin(a) * R, esp]);
      a += esp / R;
    }
  }
  const [pax, paz] = P.a, [pbx, pbz] = P.b, pl = Math.hypot(pbx - pax, pbz - paz); // paredes da passagem
  for (let d = 0; d <= pl; d += 2.8) for (const lado of [-1, 1]) for (const fora of [1.2, 3.9]) {
    const off = P.larg / 2 + fora, ux = (pbx - pax) / pl, uz = (pbz - paz) / pl;
    borda.push([pax + ux * d - uz * off * lado, paz + uz * d + ux * off * lado, 2.6]);
  }
  for (const [bx, bz, esp] of borda) {
    const x = bx + rnd(-0.35, 0.35) * esp, z = bz + rnd(-0.35, 0.35) * esp;
    if (dentroDoMapa(andavel, x, z, -0.9) || !livre(x, z, esp * 0.8)) continue; // não fecha a passagem nem a estrada
    if (pertoDaLinha(VILA_LOTES.estrada, x, z).d < 3) continue;
    const a = { x: +x.toFixed(2), z: +z.toFixed(2), s: +rnd(0.9, 1.4).toFixed(2), ry: +rnd(0, 6.28).toFixed(2), v: Math.floor(rnd(0, 2.999)) };
    lista.push(a);
    const k = chave(Math.floor(x / cel), Math.floor(z / cel)); if (!grade.has(k)) grade.set(k, []); grade.get(k).push(a);
  }
  return lista;
}
// (x, z) cai nas Terras da Estrada, na passagem delas ou na estrada de terra até lá (com "folga" metros a mais)?
function naTerras(x, z, folga = 0) {
  const T = VILA_LOTES.area, P = VILA_LOTES.passagem;
  return dentroDoMapa({ areas: [T], corredores: [P] }, x, z, -folga) || pertoDaLinha(VILA_LOTES.estrada, x, z).d < 2.5 + folga;
}
// Veio de cobre (zona de mineração do Quimera, só que pequena e com pouco minério, pedido do André 2026-11-02):
// "veios" pedras no círculo de raio r. O minério é de todos: quando alguém esgota uma pedra, ela some para todo mundo
// e volta em "volta" s (no Quimera a pedra minerada volta em 6 min).
// 2026-11-05 (André: "faz um de pedra maior que o de cobre e um de ferro menor, espaçados no mapa"): veio de pedra ao
// norte da vila (Minerador Nv 1, pedras grandes) e veio de ferro a leste, perto dos lobos Nv 5 (Minerador Nv 5, pedras
// menores e mais raras). Cada zona abre uma clareirinha na mata (sem árvore, mato nem pedra solta em r + 2,5 m).
// Nome de cada spot de mineração (André 2026-11-21: "colocar nomes nos spots de mineração e exibi-los no mapa"): o
// tipo do veio + o lugar ("Veio de cobre do Riacho"), um nome diferente para cada spot. Os do mundo grande levam o
// nome do campo de caça de perto (os 2 ou 3 veios dele têm minérios diferentes, então o nome não repete) e os das
// cavernas, o nome da gruta. O inglês fica em godot-prototipo/dados/idioma_en.json.
export const NOME_VEIO = { pedra: 'Veio de pedra', cobre: 'Veio de cobre', ferro: 'Veio de ferro', cristal: 'Veio de cristal' };
export const LUGAR_DO_VEIO = {
  cobre1: 'da Clareira', pedra1: 'do Lajedo', ferro1: 'do Morro Vermelho',
  pedra2: 'da Toca', pedra3: 'do Seixo', pedra4: 'do Penedo', pedra5: 'da Lapa', pedra6: 'do Cascalho',
  cobre2: 'do Riacho', cobre3: 'da Encosta', cobre4: 'do Barranco', cobre5: 'da Raiz Torta',
  ferro2: 'da Bigorna', ferro3: 'do Corvo', ferro4: 'da Ferrugem',
  cristal1: 'do Luar', cristal2: 'da Geada', cristal3: 'do Eco', cristal4: 'do Penhasco', // cristal4: avulso do oeste (MINAS_PVP, 2026-12-03)
  ferro5: 'do Rio Claro', ferro6: 'da Serra Velha', ferro7: 'da Ribeira', // avulsos de ferro da zona de combate de Vael (MINAS_PVP, 2026-12-03 14:19)
  pedra7: 'do Moinho', cobre6: 'da Raposa', pedra8: 'do Musgo', pedra9: 'da Coruja', cobre7: 'do Vau',
  // mundo grande: pelo campo de caça de perto (LUGARES_MUNDO, perto)
  c_v1: 'da Serra Cinzenta', c_v2: 'do Vale Frio', c_v3: 'do Espinheiro', c_v4: 'da Ribanceira', c_v5: 'do Rochedo Alto',
  c_v6: 'do Despenhadeiro', c_v7: 'da Fenda', c_v8: 'do Pinheiral', c_v9: 'do Charco',
  c_i1: 'da Duna', c_i2: 'da Maré Baixa', c_i3: 'do Coral', c_i4: 'da Gaivota',
  c_a1: 'do Alvorecer', c_a2: 'da Brasa', c_a3: 'do Orvalho', c_a4: 'do Cometa', c_a5: 'da Estrela Cadente',
  c_a6: 'do Relâmpago', c_a7: 'da Bruma', c_a8: 'do Trovão', c_a9: 'do Crepúsculo',
  // campos da Geada Nv 1-30 em volta do Juncal (CAMPOS_GEADA)
  gcaca1: 'do Junco Seco', gcaca2: 'da Margem Fria', gcaca3: 'do Sincelo', gcaca4: 'da Neblina', gcaca5: 'do Gelo Fino', gcaca6: 'da Pedra Branca', gcaca11: 'do Inverno',
};
const nomeDoVeio = (tipo, lugar) => (LUGAR_DO_VEIO[lugar] ? `${NOME_VEIO[tipo]} ${LUGAR_DO_VEIO[lugar]}` : NOME_VEIO[tipo]);
export const MINA = [
  { id: 'cobre1', nome: nomeDoVeio('cobre', 'cobre1'), tipo: 'cobre', x: 46, z: -15, r: 4.5, veios: 6, volta: 360 },
  { id: 'pedra1', nome: nomeDoVeio('pedra', 'pedra1'), tipo: 'pedra', x: 8, z: -48, r: 6.5, veios: 7, volta: 240 },
  { id: 'ferro1', nome: nomeDoVeio('ferro', 'ferro1'), tipo: 'ferro', x: 104, z: 8, r: 4, veios: 5, volta: 420 },
  // FASE 2 (André 2026-11-08: "pequenos spots de minério bem diluídos e espalhados por todo o mapa... já preveja o
  // cristal"): veios pequenos (3 pedras) em chão plano, longe de árvore, estrada e campo de caça, para ter pedra e cobre
  // perto de qualquer canto, ferro do meio para a frente e cristal (Minerador Nv 8) perto dos campos mais altos.
  // Ficam fora de naMina (abaixo): os lugares já não têm árvore, então o sorteio da mata não muda nada.
  ...[['pedra2', 'pedra', -48, -2], ['pedra3', 'pedra', 72, 30], ['pedra4', 'pedra', -28, 212], ['pedra5', 'pedra', 186, 150],
    ['pedra6', 'pedra', 88, -30], ['cobre2', 'cobre', 34, 24], ['cobre3', 'cobre', 82, 80], ['cobre4', 'cobre', 142, 162],
    ['cobre5', 'cobre', -26, -40], ['ferro2', 'ferro', 130, 40], ['ferro3', 'ferro', 0, 138], ['ferro4', 'ferro', 190, 108],
    ['cristal1', 'cristal', 168, 84], ['cristal2', 'cristal', 96, 156], ['cristal3', 'cristal', 174, 172],
    ['pedra7', 'pedra', 170, 50], ['cobre6', 'cobre', 140, 90], ['pedra8', 'pedra', 120, 72], ['pedra9', 'pedra', 30, 190], ['cobre7', 'cobre', 62, 114]].map(([id, tipo, x, z]) => ({
    id, nome: nomeDoVeio(tipo, id), tipo, x, z,
    r: { pedra: 4.2, cobre: 3.4, ferro: 2.8, cristal: 3.4 }[tipo], veios: 3, volta: { pedra: 240, cobre: 360, ferro: 420, cristal: 480 }[tipo], pequeno: true })),
];
// tamanho de cada pedra de veio (1 = a de cobre): a de pedra é maior, a de ferro menor. Vale para o desenho no Godot e
// para o raio sólido (VEIO_RAIO x tamanho).
export const TAMANHO_VEIO = { pedra: 1.4, cobre: 1, ferro: 0.8, cristal: 1 };
// Emendas do mapa andável (André 2026-11-05: "o jogador não consegue chegar no veio de pedra"): a vila (raio 34) e a
// mata ao norte se encostam por pouco, e com a folga de 2,2 m da borda (andar.gd limitar_ao_mapa) virava uma parede
// invisível em z ~ -32. Este círculo fica todo dentro do que já era andável e só emenda as duas áreas.
// Vêm por último na lista de áreas (as de antes não mudam de índice nem de sorteio).
const EMENDAS = [{ x: 6, z: -36, r: 12, rx: 12, rz: 12, mata: true, ligacao: true },
  // 2026-11-05: as Terras maiores deixavam dois furinhos fora do mapa entre elas e a mata (teste relevo.mjs)
  { x: -32.5, z: 53.5, r: 2.5, rx: 2.5, rz: 2.5, mata: true, ligacao: true }, { x: -35.5, z: 113.5, r: 2.5, rx: 2.5, rz: 2.5, mata: true, ligacao: true }]; // rx/rz: a grama da mata (main.gd grama_da_mata) lê rx
// Trilhas de terra até os veios novos (André 2026-11-05: "tem que liberar o caminho"): a de pedra sai da estradinha do
// leste, sobe pelo norte da vila entre as árvores e entra na mata; a de ferro sai da estrada principal e cruza o campo de
// fora para o leste. Entram nos caminhos (chão de terra, minimapa e o "Ir para" do mapa, rota.gd).
const TRILHAS_MINA = [
  { largura: 1.5, pontos: [[18, -1.9], [18.6, -9], [17.2, -15.5], [16.25, -19.3], [15.8, -22.5], [11, -28], [9, -40]] }, // pedra1
  { largura: 1.5, pontos: [[61.6, 17.8], [68, 14], [79, 10], [88.5, 3], [94, 0.3], [99.5, 5]] }, // ferro1
];
// Trilha da caverna (André 2026-11-06: "coloca um caminhozinho"): continua a trilha do veio de ferro para o leste, passa
// ao sul do Lago da Montanha e sobe a encosta até a boca da caverna (shared/caverna.js), onde fica o guardião.
const TRILHA_CAVERNA = { largura: 1.6, pontos: [[99.5, 5], [108, 2.8], [117, 1.6], [126.5, 1.2], [134.5, -3.5], [139.2, -11.5], [141.6, -18.5], [143.6, -23.2], [146, -25]] };
// Lago Grande: o campo em volta, a passagem desde o sul das Terras e a trilha (o resto fica junto de sortearMataLago)
const LAGO_GRANDE_AREA = { x: -3, z: 196, rx: 43, rz: 34, lobos: [[3, 0.06, 0.7], [5, 0.04, 2.3]], mata: true, lagoGrande: true };
const LAGO_GRANDE_PASSAGEM = { a: [-16, 128], b: [-8, 170], larg: 9, semPedras: true };
const TRILHA_LAGO = { largura: 1.8, pontos: [[-16, 132], [-15.2, 141], [-13, 150], [-10.4, 159], [-8.2, 166], [-6.6, 172], [-6.1, 175.2]] };
// Estrada de terra em volta do Lago Grande (André 2026-12-01: "faz uma estrada mesmo de terra contornando... beirando o
// lago"; "o auto path agora segue ela"): a Estrada do Porto (shared/mundo.js e_sul) sai de [-16, 175] e passava por
// dentro do lago (5,5 m de fundo): o carrinho parava na margem e a caravana do clã bot empacava (Seu Joca > Dona Marta).
// Agora a estrada de terra beira a margem oeste do lago e encontra a Estrada do Porto depois dele. A e_sul não mudou de
// pontos (mudar regera as árvores do mundo inteiro); a rota (shared/rota.js e rota.gd) não usa o trecho dela dentro do
// lago. As árvores da mata que caíam nela vão para o lado (os ids m0, m1... continuam)
const TRILHA_LAGO_OESTE = { largura: 2.4, pontos: [[-16, 175], [-23, 170], [-31, 170.5], [-36, 178], [-37.5, 188], [-37.5, 198], [-37.4, 207], [-37.7, 216.2]] };
// Guardião da caverna: do lado esquerdo da boca, olhando para quem chega pela trilha
const GUARDA_CAVERNA = { x: 147.4, z: -23.6, ry: -1.6 };
// (x, z) dentro de uma zona de mineração da mata ou em cima da trilha dela (com folga): ali não nasce árvore, mato nem
// pedra solta
const naMina = (x, z, folga = 2.5) => MINA.some((m) => m.id !== 'cobre1' && !m.pequeno && Math.hypot(x - m.x, z - m.z) < m.r + folga)
  || TRILHAS_MINA.some((t) => pertoDaLinha(t.pontos, x, z).d < 2);
// em cima da trilha do Lago Grande (árvore da mata de antes que caía ali sai)
const naTrilhaLago = (x, z) => pertoDaLinha(TRILHA_LAGO.pontos, x, z).d < 2.4;
// NPC de resetar a build (o Mestre Ivo do Quimera): devolve os pontos de atributo; as skills ficam (sobem usando).
// Preço do Quimera: max(500, 50 x nível); aqui o ouro é mais curto, então max(minimo, porNivel x nível).
export const RESET_BUILD = { minimo: 150, porNivel: 30 }; // André 2026-11-16 (estudo da economia): era 50 e 10
// Voltar para a vila (André 2026-11-03): botão da casinha no menu do topo. Canalização lenta (canal s, parado; andar,
// atacar ou levar dano cancela) e o herói aparece na praça. Recarga de cd s (10 min, como no Quimera), guardada na conta:
// sair e entrar de novo não zera. Dentro da vila (raio vila m do centro) não precisa.
export const VOLTA_VILA = { canal: 8, cd: 600, vila: 30 };

// ---------- Terras (construção e fazenda, pedido do André 2026-11-03, base no Quimera) ----------
// Ao sul da vila do começo, uma área de terra livre com uma estrada central de terra. Não tem lote pronto: o jogador
// escolhe o pedaço que quer comprar (toca num canto e arrasta até o outro, como no Quimera) e paga por bloco de 1 m².
// Fora do terreno dele não se constrói (regra do André: "não vai poder construir em qualquer lugar").
// 2026-11-04 (André, "remoção aprovada"): saíram os 6 lotes prontos com estaca, corda e placa, a rua de través e o
// anel de pedras em volta da área (a borda agora é de árvores, como a mata). Quem já tinha comprado um lote antigo
// fica com o mesmo pedaço de chão (LOTES_ANTIGOS), agora como terreno.
// Terreno: retângulo alinhado aos eixos (x0..x1, z0..z1, em metros inteiros; a horta usa quadrados de 1 m).
export const VILA_LOTES = {
  nome: 'Terras da Estrada',
  // semPedras: a área e a passagem não ganham anel de pedras (client/src/cena.js); a borda é de árvores (sortearArvores)
  // 2026-11-05 (André: "abrir mais essa área, com 6 jogadores já encheu"): quase o dobro, esticada para o sul (onde só
  // tinha mata). Antes: x -16, z 68,5, rx 22, rz 27. A oeste fica a beira da máscara do chão (x -38); a leste, o lago e
  // a clareira dos Imps. Os lotes antigos (LOTES_ANTIGOS) continuam dentro.
  area: { x: -13.5, z: 88, rx: 24.5, rz: 48, lobos: [[3, 0.025, 1.3], [5, 0.02, 0.4]], lotes: true, semPedras: true },
  passagem: { a: [-10, 28], b: [-15, 47], larg: 9, semPedras: true },
  // estrada de terra que sai de onde o herói nasce, passa pela passagem e vira a estrada central das terras
  estrada: [[0, 1], [-1, 10], [-2, 15], [-6.5, 21], [-10, 28], [-12.5, 35], [-14.5, 42], [-16, 48]],
  ruas: [
    { largura: 2.8, pontos: [[-16, 48], [-16, 58], [-16, 70], [-16, 92], [-16, 112], [-16, 132]] }, // estrada central (norte-sul; 2026-11-05 vai até o sul das Terras maiores)
  ],
  lotes: [], // não tem lote pronto: os terrenos nascem quando alguém compra (Simulacao.comprarLote)
};
// Lotes da primeira versão (2026-11-03): quem comprou um deles continua dono do mesmo chão
export const LOTES_ANTIGOS = {
  lote1: { x0: -28, x1: -18, z0: 51, z1: 61 }, lote2: { x0: -14, x1: -4, z0: 51, z1: 61 },
  lote3: { x0: -28, x1: -18, z0: 64, z1: 74 }, lote4: { x0: -14, x1: -4, z0: 64, z1: 74 },
  lote5: { x0: -28, x1: -18, z0: 76, z1: 86 }, lote6: { x0: -14, x1: -4, z0: 76, z1: 86 },
};
// Regras do terreno (o servidor confere tudo em Simulacao.comprarLote / construir / horta)
// precoBloco: ouro por bloco de 1 x 1 m (maior = mais caro; estimativa, o André ajusta depois)
// ladoMin / ladoMax: lados do terreno em metros (mínimo 6 x 6 desde 2026-11-05, André: "tem que ter um mínimo"; era 3) · areaMax: blocos no máximo · uma pessoa tem um terreno só
// folgaRua: metros livres entre o terreno e a beira da estrada · folgaBorda: metros até a borda das árvores
// alcance: até quantos metros fora do terreno o herói pode estar para construir (a câmera flutua, como no Quimera)
// pecasPorBloco: peças que cabem (0,4 -> 0,6 em 2026-11-30, André: lote 10x10 de 40 para 60 peças) (mínimo pecasMin, máximo maxPecas) · estacaoDist: perto da estação para criar
// preco e placaDist eram do lote pronto de 10 x 10 (sem uso desde 2026-11-04, ficam por causa da regra "Nada some")
// Regra para não ficar bagunçado: entre dois terrenos ou encosta ou deixa pelo menos 'fresta' m (um caminho); ao marcar,
// a borda gruda (ímã) na estrada e no vizinho a até 'ima' m. Vender, mudar o tamanho e a conta do correio saíram com as
// bases do clã (André 2026-11-23: "apaga os dois aí... quero deixar tudo limpinho"): a taxa agora é a do clã, pelo cofre.
export const LOTE = { preco: 400, placaDist: 3, precoBloco: 4, ladoMin: 6, ladoMax: 20, areaMax: 300, folgaRua: 0.6, folgaBorda: 1.5,
  alcance: 6, pecasPorBloco: 0.6, pecasMin: 12, maxPecas: 120, estacaoDist: 3,
  fresta: 3, ima: 1.5 };
export const precoTerreno = (w, d) => Math.max(0, Math.round(w) * Math.round(d)) * LOTE.precoBloco;
// André 2026-11-30 (fase 4): a área da base (dentro da paliçada, fora do quadrado do lote 1) tem orçamento próprio de peças, à parte do lote
export const PECAS_AREA_BASE = 80;
export const maxPecasTerreno = (w, d) => Math.max(LOTE.pecasMin, Math.min(LOTE.maxPecas, Math.round(w * d * LOTE.pecasPorBloco)));
// Peças que se constroem no lote (aba Construir do modo construção, como no Quimera). w x d = tamanho no chão (m)
// sem girar; circulos = sólidos [dx, dz, r] no espaço da peça (o herói não atravessa); alto = altura do topo (m): pulando
// dá para subir e ficar em cima (André 2026-11-05: "pular sobre as mesas de craft"); custo sai da mochila e volta
// inteiro ao desmontar. estacao: as receitas que dá para criar perto dela (mesma conta do servidor, RECEITA_ESTACAO).
// Modelos: Fantasy Props MegaKit e Medieval Village MegaKit (Quaternius, CC0, do repositório de fontes); a fornalha é
// de pedra como a forja da ferraria da vila (godot-prototipo/construcao.gd).
// círculos sólidos das paredes do Galpão do Clã (10 x 13 m, entrada larga de 4 m SEM porta no meio da frente, +z; André 2026-12-01:
// "podia ser um galpão gigante sem porta, só quero poder entrar... espaço pra botar baú"); o centro é livre
const GALPAO_CIRCULOS = (() => {
  const c = [], r = 0.4, W = 5, D = 6.5, passo = 0.7;
  const linha = (a, b) => { const n = Math.ceil((b - a) / passo), st = (b - a) / n; return Array.from({ length: n + 1 }, (_, i) => +(a + i * st).toFixed(2)); };
  for (const x of linha(-W, W)) c.push([x, -D, r]);
  for (const x of linha(2.1, W)) c.push([-x, D, r], [x, D, r]); // frente: vão de 4 m no meio, simétrico
  for (const z of linha(-D, D).slice(1, -1)) c.push([-W, z, r], [W, z, r]);
  return c;
})();
export const CONSTRUCOES = {
  bancada: { nome: 'Bancada de trabalho', w: 2, d: 1, circulos: [[-0.5, 0, 0.5], [0.5, 0, 0.5]], custo: { lenha: 6, pedra: 3 }, estacao: 'alf', alto: 0.89,
    desc: 'Perto dela você costura como na banca da Rosa (receitas do Alfaiate).' },
  bigorna: { nome: 'Bigorna', w: 0.8, d: 0.8, circulos: [[0, 0, 0.4]], custo: { barra_ferro: 3, lenha: 2 }, estacao: 'fer', alto: 1.18,
    desc: 'Perto dela você forja espadas, cajados, colares e armaduras (receitas do Ferreiro).' },
  fornalha: { nome: 'Fornalha', w: 1.4, d: 1.2, circulos: [[0, 0, 0.7]], custo: { pedra: 12, lenha: 2 }, estacao: 'fundir', alto: 1.16,
    desc: 'Derrete minério em barras e queima lenha em carvão.' },
  // Fogão (André 2026-11-07: "uma bancada de comida, tipo uma fogueirinha, um forno, pra fazer os pratos"): fogo de
  // pedra com o caldeirão em cima; perto dele o Cozinheiro faz os pratos de RECEITAS (prof 'coz')
  fogao: { nome: 'Fogão a lenha', w: 1.4, d: 1.2, circulos: [[0, 0, 0.65]], custo: { pedra: 8, lenha: 4, barra_ferro: 1 }, estacao: 'coz', alto: 0.9,
    desc: 'Fogo de pedra com caldeirão. Perto dele você cozinha os pratos (receitas do Cozinheiro).' },
  cerca: { nome: 'Cerca', w: 2, d: 0.3, circulos: [[-0.75, 0, 0.2], [0, 0, 0.2], [0.75, 0, 0.2]], custo: { lenha: 2 }, alto: 0.8,
    desc: 'Cerca de madeira de 2 m. Gire para mudar a direção.' },
};
// ---------- Construção completa como no Quimera (pedido do André 2026-11-04: "tem que ter todas as funções") ----------
// Cada peça agora é um item: cria-se primeiro (custo = receita; as do Quimera com needBench precisam de uma bancada
// construída perto) e coloca-se depois; desmontar devolve o item. Quimera Zv: bench 6 madeira + 3 pedra, found 4 pedra,
// wall 4 madeira, door 4 madeira, window 3 madeira + 1 pedra, roof 2 madeira + 1 pedra, chest 10 madeira,
// bed 8 madeira + 3 couro, torch 2 madeira + 1 gel (aqui carvão), fence 3 madeira, hoe 3 madeira + 2 pedra,
// can 1 barra de cobre + 2 madeira.
// Casa numa grade de CASA.grade m (as paredes do Medieval Village MegaKit têm 2 m): a fundação ocupa um quadrado,
// parede, porta e janela vão na borda de um quadrado com fundação e o telhado vai em cima do quadrado (vários juntos
// formam um telhado inclinado de verdade, que some quando você entra).
// tipo: 'movel' (padrão: fica no chão ou em cima da fundação), 'fundacao', 'borda' (parede/porta/janela), 'telhado'
// aba: em que aba do modo construção a peça aparece ('casa' ou 'moveis') · bancada: precisa de bancada perto para criar
// palete de packs (shared/transporte.js): lugar = os 5 lugares de cima [x, z] do meio da peça (sem girar; André: "cada
// pallet dá cinco"); perto = m do jogador até o palete pra largar em cima; porBase 0 = sem teto: o limite é o espaço
// da base (André: "o limite é o espaço" de construir; cabem quantos paletes couberem nos lotes)
export const PALETE = { lugar: [[-0.52, -0.3], [0, -0.3], [0.52, -0.3], [-0.26, 0.3], [0.26, 0.3]], perto: 2.2, porBase: 0, alto: 0.16, janela: 6, junta: 0.9 }; // janela: m até um palete do grupo pra mexer pela janela; junta: m pra encaixar ao lado de outro
export const CASA = { grade: 2, parede: 3.1, fundacao: 0.2, espessura: 0.3,
  // telhado das casas do jogador (2026-11-04: dá para ficar em pé em cima): sobe 0,6 m por metro até o meio, no máximo 1,8 m
  beiral: 0.45, inclina: 0.6, telhaMax: 1.8, porta: 2.2,
  // telhado em rampa (André 2026-11-05, igual ao Quimera): cada peça seguida na mesma direção (Girar) sobe telhaSobe m;
  // duas rampas de frente uma para a outra fecham a cumeeira
  telhaSobe: 1.2 };
for (const [k, v] of Object.entries(CONSTRUCOES)) Object.assign(v, { tipo: 'movel', aba: 'moveis', bancada: k !== 'bancada' });
Object.assign(CONSTRUCOES, {
  fundacao: { nome: 'Fundação de pedra', tipo: 'fundacao', aba: 'casa', w: 2, d: 2, circulos: [], custo: { pedra: 4 }, bancada: false,
    desc: 'Base da casa (2 x 2 m). Paredes, portas, janelas e telhados só vão em cima dela.' },
  parede: { nome: 'Parede', tipo: 'borda', aba: 'casa', w: 2, d: 0.3, circulos: [[-0.85, 0, 0.2], [-0.42, 0, 0.2], [0, 0, 0.2], [0.42, 0, 0.2], [0.85, 0, 0.2]],
    custo: { lenha: 4 }, bancada: true, desc: 'Vai na borda da fundação e os cantos se encaixam.' },
  porta: { nome: 'Porta', tipo: 'borda', aba: 'casa', w: 2, d: 0.3, circulos: [[-0.85, 0, 0.2], [0.85, 0, 0.2]], custo: { lenha: 4 }, bancada: true,
    desc: 'Vai na borda, como a parede. Dá para passar por ela.' },
  janela: { nome: 'Janela', tipo: 'borda', aba: 'casa', w: 2, d: 0.3, circulos: [[-0.85, 0, 0.2], [-0.42, 0, 0.2], [0, 0, 0.2], [0.42, 0, 0.2], [0.85, 0, 0.2]],
    custo: { lenha: 3, pedra: 1 }, bancada: true, desc: 'Parede com janela. Vai na borda da fundação.' },
  telhado: { nome: 'Telhado', tipo: 'telhado', aba: 'casa', w: 2, d: 2, circulos: [], custo: { lenha: 2, pedra: 1 }, bancada: true,
    desc: 'Vai em cima da fundação, com parede em volta. Vários juntos formam um telhado inclinado. Some quando você entra.' },
  // pedra igual à do salão do clã (André 2026-11-23: "essa pedrinha aí eu achei bem maneira... esse tipo de parede aí
  // de pedra eu queria"): mesmas regras da peça de 'como', só a textura muda (a de antes continua)
  fundacao_pedra: { nome: 'Fundação de calçamento', tipo: 'fundacao', como: 'fundacao', aba: 'casa', w: 2, d: 2, circulos: [], custo: { pedra: 6 }, bancada: false,
    desc: 'Base da casa (2 x 2 m) com chão de pedra, igual ao da forja do clã. Serve como a fundação de pedra.' },
  parede_pedra: { nome: 'Parede de pedra', tipo: 'borda', como: 'parede', aba: 'casa', w: 2, d: 0.3, circulos: [[-0.85, 0, 0.2], [-0.42, 0, 0.2], [0, 0, 0.2], [0.42, 0, 0.2], [0.85, 0, 0.2]],
    custo: { pedra: 6 }, bancada: true, desc: 'Parede de pedra igual à do salão do clã. Vai na borda da fundação.' },
  porta_pedra: { nome: 'Porta na pedra', tipo: 'borda', como: 'porta', aba: 'casa', w: 2, d: 0.3, circulos: [[-0.85, 0, 0.2], [0.85, 0, 0.2]], custo: { pedra: 4, lenha: 2 }, bancada: true,
    desc: 'Porta numa parede de pedra. Dá para passar por ela.' },
  janela_pedra: { nome: 'Janela na pedra', tipo: 'borda', como: 'janela', aba: 'casa', w: 2, d: 0.3, circulos: [[-0.85, 0, 0.2], [-0.42, 0, 0.2], [0, 0, 0.2], [0.42, 0, 0.2], [0.85, 0, 0.2]],
    custo: { pedra: 4, lenha: 1 }, bancada: true, desc: 'Parede de pedra com janela.' },
  bau: { nome: 'Baú', tipo: 'movel', aba: 'moveis', w: 1.3, d: 0.8, circulos: [[-0.3, 0, 0.38], [0.3, 0, 0.38]], custo: { lenha: 10 }, bancada: true, alto: 0.69,
    desc: 'Guarda até 40 pilhas de itens. Todos os seus baús guardam as mesmas coisas. Toque nele para abrir.' },
  // base do clã (André 2026-11-22): o terreno do líder é a base; o Baú do Clã (um por clã) é onde os recrutas deixam o
  // que juntam. O baú particular continua só do dono.
  bau_cla: { nome: 'Baú do Clã', tipo: 'movel', aba: 'moveis', w: 1.3, d: 0.8, circulos: [[-0.3, 0, 0.38], [0.3, 0, 0.38]], custo: { lenha: 20, barra_ferro: 2 }, bancada: true, alto: 0.69,
    desc: 'Um por clã, no terreno do líder. Os recrutas guardam aqui o que farmam e colhem. Toque nele para abrir.' },
  // Mesa do Clã (André 2026-11-25: "aumentar aquela mesa ali do clã... pra que dê um clã inteiro"; "essa mesa é só do clã,
  // não posso fazer várias, mas quero poder mudar ela de lugar"): 8 lugares (3 de cada lado e 2 cabeceiras, JANTAR.lugares).
  // Nasce na frente do salão da base; recolhida (Mudar de lugar) vira esta peça, uma por clã, no lote 1 (área da base).
  // Só o tampo é sólido (os bancos não: o corpo sentado fica no lugar do banco)
  mesa_cla: { nome: 'Mesa do Clã', tipo: 'movel', aba: 'moveis', w: 5.2, d: 2.6, circulos: [[-1.2, 0, 0.5], [0, 0, 0.5], [1.2, 0, 0.5]], custo: { lenha: 30 }, bancada: true, alto: 0.78,
    desc: 'Uma por clã. Mesa de 8 lugares para o jantar do clã: chame os recrutas, ponha a comida e sente com eles.' },
  // Galpão do Clã (André 2026-11-30, fase 5b: "um galpão gigante dentro, com textura bacana e poucos triângulos, para pôr baús
  // como se fosse a base"): 6 x 8 m, UMA peça só (conta 1 no limite de peças) com as paredes sólidas em círculos e a porta na
  // frente (+z, o giro r vira a porta). Dentro dele cabem as outras peças (baús, mesas, cama): motivoPeca deixa. O telhado some no
  // app quando o herói entra. Um por lote; o salão da base continua como está.
  galpao: { nome: 'Galpão do Clã', tipo: 'movel', aba: 'moveis', w: 10, d: 13, circulos: GALPAO_CIRCULOS, custo: { lenha: 80, pedra: 60 }, bancada: true,
    desc: 'Um galpão gigante e simples, com a frente aberta (sem porta). Entre nele e ponha baús, mesas e cama lá dentro, como numa base. Um por terreno.' },
  // a torre de vigia da base do clã (André 2026-12-01): objeto como o resto. Desmonte a da base (modo Desmontar) e ponha de volta
  // num lugar vazio da base; não vai em outro lugar (shared/base.js porTorre), então o custo só vale se perder a torre
  torre_cla: { nome: 'Torre de vigia do Clã', tipo: 'movel', aba: 'cla', w: 4, d: 4, circulos: [], custo: { pedra: 60, lenha: 30 }, bancada: true,
    desc: 'A torre da base do clã. Toque nela no modo Desmontar para pegá-la; ponha de volta num lugar vazio da base.' },
  // a cerca e o muro da paliçada do clã (André 2026-12-01): o pedaço de cerca é objeto como a bancada, na aba Clã (shared/base.js desmontarCerca / porCerca); o muro é a melhoria da cerca perto dela (cerca_base.gd)
  cerca_cla: { nome: 'Pedaço de cerca do Clã', tipo: 'movel', aba: 'cla', w: 2, d: 0.5, circulos: [], custo: { lenha: 6 }, bancada: true,
    desc: 'Um pedaço da paliçada da base do clã. Desmonte um pedaço (modo Desmontar) para abrir um vão; ponha este item perto de um vão para fechar.' },
  // o Arco do Muro (André 2026-12-01: "craftar... tipo um arco... coloque no muro... vira um vão... uma porta sem porta"): posto num
  // pedaço do muro de pedra da base, aquele pedaço vira um arco de passar (shared/base.js porArco / desmontarArco)
  arco_cla: { nome: 'Arco do Muro', tipo: 'movel', aba: 'cla', w: 2, d: 0.8, circulos: [], custo: { pedra: 30, lenha: 6 }, bancada: true,
    desc: 'Um arco de pedra para o muro da base do clã. Ponha perto de um pedaço do muro: ali vira uma passagem em arco. Desmonte o arco para fechar o muro de novo.' },
  // o salão da base do clã (o castelo no Nv 6; André 2026-12-01): objeto como a bancada. Desmonte (modo Desmontar) e ponha onde quiser na área do clã
  salao_cla: { nome: 'Salão do Clã', tipo: 'movel', aba: 'cla', w: 10, d: 10, circulos: [], custo: { pedra: 200, lenha: 100 }, bancada: true,
    desc: 'O salão da base do clã (castelo no Nv 5 do clã), com porta que abre. Toque nele no modo Desmontar para pegar; ponha de volta em qualquer lugar da área do clã.' },
  // a forja da base do clã (André 2026-12-01): telheiro com fornalha, bigorna e bancada, contando como UM objeto. Só dentro da área do clã
  forja_cla: { nome: 'Forja do Clã', tipo: 'movel', aba: 'cla', w: 6, d: 7, circulos: [], custo: { pedra: 80, lenha: 40, barra_ferro: 10 }, bancada: true,
    desc: 'Fornalha, bigorna e bancada juntas num objeto só. Toque nela no modo Desmontar para pegar; ponha de volta em qualquer lugar da área do clã.' },
  cama: { nome: 'Cama', tipo: 'movel', aba: 'moveis', w: 1.9, d: 2.4, circulos: [[0, -0.6, 0.6], [0, 0.6, 0.6]], custo: { lenha: 8, couro: 3 }, bancada: true, alto: 0.6,
    desc: 'Você renasce nela quando cai. Deite à noite para pular até o amanhecer: vida e mana cheias.' },
  tocha: { nome: 'Tocha', tipo: 'movel', aba: 'moveis', w: 0.4, d: 0.4, circulos: [[0, 0, 0.15]], custo: { lenha: 2, carvao: 1 }, bancada: false,
    desc: 'Ilumina em volta. Coloque no chão.' },
  // palete de packs (André 2026-11-23: "como se fosse pallets para botar os packs em cima ... craftar, nem que seja com
  // madeira"): só dentro da base do clã; o pack largado perto dele vai pra cima e não some (shared/transporte.js)
  palete: { nome: 'Palete de packs', tipo: 'movel', aba: 'moveis', w: 1.6, d: 1.2, circulos: [], custo: { lenha: 8, barra_ferro: 1 }, bancada: true, alto: 0.16,
    desc: 'Na base do clã: largue o pack perto dele e o pack fica em cima, sem nunca sumir (5 por palete). Pack no chão some em 30 min.' },
});
// ferramentas da fazenda (Quimera: enxada para arar, regador para regar); ficam na mochila, não gastam
export const FERRAMENTAS_FAZENDA = {
  enxada: { custo: { lenha: 3, pedra: 2 }, bancada: false, para: 'arar' },
  // André 2026-11-07: picareta e machado de pedra obrigatórios desde o começo (sem bancada, como a enxada)
  picareta: { custo: { lenha: 2, pedra: 3 }, bancada: false, para: 'minerar' },
  machado: { custo: { lenha: 3, pedra: 2 }, bancada: false, para: 'cortar' },
  regador: { custo: { barra_cobre: 1, lenha: 2 }, bancada: true, para: 'regar' },
  vara: { custo: { lenha: 3, couro: 1 }, bancada: false, para: 'pescar' }, // Quimera: 3 madeira + 1 couro, na mochila
  radar_pesca: { custo: { barra_cobre: 1, cristal: 1 }, bancada: true, para: 'radar' }, // spots de pesca no mapa (André 2026-11-08)
};
// Criar peça da casa ou ferramenta (André 2026-11-05): cada uma leva de 3 a 5 s (mais material, mais tempo), com a
// barrinha carregando; dá para pedir várias de uma vez (até maxFila) e elas saem uma atrás da outra
// tempoCriar serve para peça (custo) e receita do Ferreiro/Alfaiate (usa)
export const CRIAR_OBRA = { min: 3, max: 5, porMaterial: 0.125, maxFila: 20 };
export const tempoCriar = (C) => Math.min(CRIAR_OBRA.max, Math.max(CRIAR_OBRA.min, CRIAR_OBRA.min + Object.values(C.custo || C.usa || {}).reduce((a, n) => a + n, 0) * CRIAR_OBRA.porMaterial));
export const BAU = { slots: 40, // pilhas guardadas (todos os baús do jogador são o mesmo, como no Quimera)
  // Melhorar o baú (André 2026-11-07): toque em Melhorar e ele cresce 40 → 60 → 80 lugares, sem tirar nada de dentro.
  // niveis[n] = lugares no nível n; melhorar[n] = o que custa para ir do nível n-1 para o n (ouro sai do bolso)
  niveis: [40, 60, 80],
  melhorar: [null, { lenha: 30, barra_ferro: 10, ouro: 500 }, { lenha: 60, barra_aco: 15, ouro: 2000 }] };
// Melhorar o Baú do Clã (André 2026-11-27, opção A: "eu quero que tenha custo para aumentar o baú"): 60 → 90 → 120 → 160
// → 200 lugares. Subir o clã NÃO aumenta o baú: só libera o próximo upgrade, que se paga à parte (ouro do cofre do clã;
// material do Baú do Clã ou da mochila do líder, igual a subir o clã). melhorar[n]: ir do nível n-1 para o n; cla = nível
// mínimo do clã. O tamanho fica no próprio baú (o comprimento da lista), nada novo no save. Clã bot: o líder melhora com
// o ouro dele (acima da reserva) quando o baú passa de bot cheio.
export const BAU_CLA = {
  niveis: [60, 90, 120, 160, 200],
  melhorar: [null,
    { cla: 2, ouro: 1000, mat: { lenha: 100, barra_ferro: 15 } },
    { cla: 3, ouro: 4000, mat: { lenha: 150, barra_aco: 20 } },
    { cla: 4, ouro: 15000, mat: { lenha: 200, barra_aco: 40, cristal: 10 } },
    { cla: 5, ouro: 40000, mat: { lenha: 250, barra_aco: 60, cristal: 20 } }],
  bot: 0.8, // fração cheia em que o líder bot tenta melhorar
};
// nível do Baú do Clã pelo tamanho dele; tamanho certo de uma lista salva (nunca encolhe nem passa de 200)
export const nivelBauCla = (n) => Math.max(0, BAU_CLA.niveis.filter((v) => v <= (n | 0)).length - 1);
export const tamanhoBauCla = (n) => Math.min(BAU_CLA.niveis[BAU_CLA.niveis.length - 1], Math.max(BAU_CLA.niveis[0], n | 0));
export const bauLugares = (nv) => BAU.niveis[Math.max(0, Math.min(BAU.niveis.length - 1, nv | 0))];
// Fornalha de verdade (André 2026-11-07: "o forno tá igual uma mesa de craft"): um lugar de combustível (lenha ou carvão)
// e um de material; ela fica queimando sozinha, mesmo com você longe ou fora do jogo, e o que fica pronto espera no
// lugar de saída até você pegar. combustivel = segundos de fogo de cada unidade; receitas pelo material posto:
// usa = quantos viram um, dur = segundos de cada um, fogo = só com esse combustível (aço: ferro com carvão),
// nivel = Ferreiro mínimo, vigor = pontos de Ferreiro (e XP) por unidade, dados quando você pega.
// André 2026-11-26 (fornalha com 2 espaços de material): "a partir do ferro já deveria ser obrigatório usar carvão"; lenha
// serve só para o cobre (e para virar carvão). ent2 = o que vai no segundo espaço de material, por unidade feita (aço:
// 1 barra de ferro no Material 1 e 2 carvões no Material 2, mais o carvão do combustível). Sem ent2 a receita só usa o 1.
// max (André 2026-11-30): a fornalha aceita até 500 de cada lugar (combustível, materiais e o pronto); as outras mesas seguem a pilha do item
export const FORNALHA = {
  max: 500,
  combustivel: { lenha: 12, carvao: 30 },
  receitas: {
    minerio_ferro: { faz: 'barra_ferro', usa: 3, dur: 12, nivel: 1, vigor: 1, fogo: 'carvao' },
    minerio_cobre: { faz: 'barra_cobre', usa: 3, dur: 12, nivel: 1, vigor: 1 },
    lenha: { faz: 'carvao', usa: 2, dur: 8, nivel: 1, vigor: 1 },
    barra_ferro: { faz: 'barra_aco', usa: 1, dur: 30, nivel: 5, vigor: 2, fogo: 'carvao', ent2: { k: 'carvao', n: 2 } },
  },
};
// Plantas da horta (números do Quimera: G = horas de rega para ficar madura, y = quantos saem na colheita,
// a terra regada fica molhada por "rega" horas; sem água a planta não cresce)
// agua (André 2026-11-07): o regador cheio dá 20 regas; enche no poço da praça (poco) ou na beira de um lago, ou nadando
export const HORTA = { rega: 24, vigor: 1, agua: 20, poco: { x: PRACA.x, z: PRACA.z, r: 3.2 }, beira: 2.5,
  missaoSeg: 8 }; // missaoSeg: planta da missão cresce nesses segundos, com a barrinha andando (André 2026-11-17: "5 ou 10 segundos... n ficar pronto imediato")
export const PLANTAS = {
  rabanete: { nome: 'Rabanete', G: 0.5, y: [2, 3], semente: 2, venda: 2, cura: 0.05, cor: '#e8486a', folha: '#5fae4a' },
  cenoura: { nome: 'Cenoura', G: 2, y: [2, 4], semente: 4, venda: 3, cura: 0.08, cor: '#ff8a2a', folha: '#4f9a44' },
  batata: { nome: 'Batata', G: 2, y: [3, 5], semente: 4, venda: 3, cura: 0.06, cor: '#c9a46a', folha: '#5f8f3a' },
  tomate: { nome: 'Tomate', G: 2, y: [3, 6], semente: 8, venda: 5, cura: 0.08, cor: '#e8402e', folha: '#4f9a44' },
  milho: { nome: 'Milho', G: 2, y: [2, 4], semente: 8, venda: 5, cura: 0.08, cor: '#ffd23f', folha: '#7fb04a' },
  abobora: { nome: 'Abóbora', G: 4, y: [1, 2], semente: 20, venda: 14, cura: 0.2, cor: '#ff9a2a', folha: '#4f8a3c' },
};
// fase da planta (0 semente, 1 broto, 2 média, 3 quase, 4 madura) pela fração crescida (Quimera WJ)
export const fasePlanta = (f) => (f >= 1 ? 4 : f < 0.03 ? 0 : f < 0.4 ? 1 : f < 0.75 ? 2 : 3);
// qual estação serve para a receita: barras e carvão na fornalha; o resto do Ferreiro na bigorna; Alfaiate na bancada
export const RECEITA_ESTACAO = (R) => (/^barra_|^carvao$/.test(R.faz) ? 'fornalha' : R.prof === 'fer' ? 'bigorna' : R.prof === 'coz' ? 'fogao' : 'bancada');
CAMINHOS.push({ largura: 2.4, pontos: VILA_LOTES.estrada }, ...VILA_LOTES.ruas);
CAMINHOS.push(...TRILHAS_MINA); // trilhas dos veios de pedra e de ferro (2026-11-05)
CAMINHOS.push(TRILHA_CAVERNA); // trilha da caverna da montanha (2026-11-06)
CAMINHOS.push(TRILHA_LAGO); // trilha das Terras até o Lago Grande (2026-11-06)
// Estrada do Mercador (André 2026-11-17, esboço aprovado: /mnt/project-files/estrada-pedrao/1-antes-e-depois.png):
// o Mestre Pedrão, primeiro mercador de pack, não tinha estrada e o "Ir" de carrinho e de lobo batia nas casas. Sai da
// rua da praça e contorna a vila por fora, entre as casas e as pedras (folga de 1,5 m), até o Pedrão. No fim da lista:
// nenhuma árvore, pedra ou solto muda de lugar (nada disso olha os caminhos).
CAMINHOS.push({ largura: 2.2, pontos: [[-1.5, -4], [-4.5, -6.6], [-8, -7.3], [-11.5, -6], [-14.5, -3.8], [-18.5, -3.6], [-22.5, -6], [-27, -10],
  [-31.5, -14.5], [-35.5, -19], [-38.5, -23.5], [-39.6, -27.6]] });
CAMINHOS.push(TRILHA_LAGO_OESTE); // estrada de terra em volta do Lago Grande (2026-12-01; no fim: nada muda de índice)

// Mapa aberto (André 2026-11-04): onde ainda sobra uma fresta entre a borda da vila, do campo de fora ou das Terras e a
// mata andável (parede invisível logo depois da borda), um círculo pequeno de mata costura os dois. Vêm por último.
(function costurarBordas() {
  const andavel = () => ({ areas: [{ x: 0, z: 0, r: 34 }, FORA, ...MATA.areas, VILA_LOTES.area], corredores: [...MATA.corredores, VILA_LOTES.passagem] });
  for (const o of [{ x: 0, z: 0, r: 34 }, FORA, VILA_LOTES.area]) {
    for (let g = 0; g < 360; g += 2) {
      const a = g * Math.PI / 180, R = raioNaDirecao(o, a);
      if (dentroDoMapa(andavel(), o.x + Math.cos(a) * (R + 1.5), o.z + Math.sin(a) * (R + 1.5))) continue;
      const n = MATA.areas.length;
      MATA.areas.push({ x: +(o.x + Math.cos(a) * (R + 5)).toFixed(2), z: +(o.z + Math.sin(a) * (R + 5)).toFixed(2), rx: 7, rz: 7, mata: true, ligacao: true, lobos: [[3, 0.07, n * 1.7], [5, 0.05, n * 0.9]] });
    }
  }
})();
// sorteadas todas (a ordem do sorteio não muda) e só depois tiradas das zonas de mineração
const ARVORES_MATA = sortearMata();

// ---------- mapa todo andável, lagos e montanha (pedido do André 2026-11-05) ----------
// "Eu quero que o mapa inteiro que está disponível seja possível caminhar... onde der pra ir, tem que poder ir." A folga
// da borda agora vale para a borda de verdade do mapa (shared/mapa.js dentroDoMapa). Sobravam buracos fechados no meio
// da mata (pedaços sem área nenhuma, cercados de mata andável): estes círculos cobrem cada um. Vêm por último na lista
// de áreas (as de antes não mudam de índice nem de sorteio de árvores).
const BURACOS = [[20, -28, 3], [44, -25, 3], [85.5, -18, 3.5], [-21, 27, 3], [42.8, 36.1, 8.5], [-37, 61, 3], [60.9, 75.6, 22.2], [-4, 106, 3], [167, 126, 3], [169, 5, 3], [-7, -46.8, 3]]
  .map(([x, z, r]) => ({ x, z, rx: r, rz: r, mata: true, ligacao: true, buraco: true }));
// Pé da montanha: mata aberta que sai do leste do campo de fora (depois do veio de ferro) e sobe a encosta oeste da
// montanha (shared/relevo.js). O paredão norte e leste é o fim do mapa (íngreme demais para subir andando).
const MONTE_AREAS = [
  { x: 120, z: -22, rx: 17, rz: 17, lobos: [[3, 0.07, 0.3], [5, 0.05, 1.1]] },
  { x: 128, z: -42, rx: 16, rz: 16, lobos: [[3, 0.07, 1.9], [5, 0.05, 0.4]] },
  { x: 144, z: -12, rx: 14, rz: 12, lobos: [[3, 0.07, 2.6], [5, 0.05, 2.2]] },
  { x: 131, z: 6.6, rx: 25, rz: 25, lobos: [[3, 0.05, 0.2], [5, 0.04, 0.9]] }, // fecha o buraco entre o pé da montanha, o campo de fora e a mata da estrada
  { x: 188, z: -62, rx: 76, rz: 76, lobos: [[3, 0.05, 0.8], [5, 0.04, 1.6]] }, // a montanha inteira: o limite é a mata depois do pé do outro lado
].map((a) => ({ ...a, mata: true, monte: true }));
// chão diferente do plano (lago ou montanha): ali não nasce árvore da mata baixa, mato, grama nem pedra solta
const noRelevo = (x, z, folga = 1.5) => pertoDaAgua(x, z, folga) || alturaMontanha(x, z) > 0.15;
// árvores do pé da montanha (sorteio próprio, vêm depois das da mata: os ids m0, m1... de antes não mudam): soltas por
// dentro da mata aberta e uma faixa fechada logo depois da borda, no plano e no pé da encosta (y = altura do chão ali)
function sortearMataMonte() {
  let sem = 5051; const rnd = (a, b) => { sem = (sem * 16807) % 2147483647; return a + (sem / 2147483647) * (b - a); };
  const M = { areas: MONTE_AREAS, corredores: [] }, velhas = { areas: [{ x: 0, z: 0, r: 34 }, FORA, ...MATA.areas], corredores: MATA.corredores };
  const lista = [], perto = (x, z, esp) => lista.some((o) => Math.abs(o.x - x) < esp && Math.abs(o.z - z) < esp && Math.hypot(o.x - x, o.z - z) < esp);
  for (let t = 0; t < 26000; t++) {
    const x = rnd(96, 276), z = rnd(-150, 16), dentro = dentroDoMapa(M, x, z, 0);
    if (!dentro && !dentroDoMapa(M, x, z, -9)) continue;
    const hm = alturaMontanha(x, z), inc = Math.hypot(alturaMontanha(x + 1, z) - alturaMontanha(x - 1, z), alturaMontanha(x, z + 1) - alturaMontanha(x, z - 1)) / 2;
    // linha das árvores (direção de arte): sobem esparsas até ~40% da altura da montanha e vão rareando, sem corte reto
    const linha = MONTANHA.alto * 0.4, sobe = hm / linha;
    if (dentroDoMapa(velhas, x, z, -1) || pertoDaAgua(x, z, 2) || naMina(x, z, 3) || inc > 0.6 || sobe > 1 || rnd(0, 1) < sobe * sobe * 0.9) continue;
    if (CLAREIRAS.some((c) => Math.hypot(x - c.x, z - c.z) < CLAREIRA_R + 3) || pertoDaLinha(ESTRADA, x, z).d < 5.5 || TRILHAS.some((L) => pertoDaLinha(L, x, z).d < 2.2)) continue;
    const esp = (dentro ? 6.4 : 3.2) * (1 + sobe * 1.2); // mais alto, mais espaçadas
    if (perto(x, z, esp)) continue;
    lista.push({ x: +x.toFixed(2), z: +z.toFixed(2), s: +rnd(0.8, 1.4).toFixed(2), ry: +rnd(0, 6.28).toFixed(2), v: Math.floor(rnd(0, 2.999)), ...(hm > 0 ? { y: +(hm - 0.08).toFixed(2) } : {}) });
  }
  return lista;
}
// sem árvore em cima da trilha da caverna, na boca nem no túnel (2026-11-06; tirar depois do sorteio não muda as outras)
const ARVORES_MONTE = sortearMataMonte().filter((a) => pertoDaLinha(TRILHA_CAVERNA.pontos, a.x, a.z).d > 2.4 && !noTunel(TUNEL_ANTIGO, a.x, a.z, 3.5)
  && Math.hypot(a.x - GUARDA_CAVERNA.x, a.z - GUARDA_CAVERNA.z) > 3);
// Lago Grande (André 2026-11-06: "acrescentar um lago maior... vou acrescentar pescaria, barquinho"): campo aberto ao
// sul das Terras da Estrada, com o lago no meio (shared/relevo.js LAGOS lago_grande) e a mata fechando em volta. A
// estrada central das Terras continua numa trilha de terra até a margem norte. Vêm no fim das listas (áreas, corredores
// e árvores): o que já existia não muda de índice nem de sorteio.
// árvores do Lago Grande (sorteio próprio, depois das da montanha): soltas pelo campo (nada perto da água nem na
// trilha) e uma faixa fechada logo depois da borda
function sortearMataLago() {
  let sem = 7177; const rnd = (a, b) => { sem = (sem * 16807) % 2147483647; return a + (sem / 2147483647) * (b - a); };
  const A = LAGO_GRANDE_AREA, M = { areas: [A], corredores: [LAGO_GRANDE_PASSAGEM] };
  const velhas = { areas: [{ x: 0, z: 0, r: 34 }, FORA, ...MATA.areas, VILA_LOTES.area], corredores: [...MATA.corredores, VILA_LOTES.passagem] };
  const lista = [], perto = (x, z, esp) => lista.some((o) => Math.abs(o.x - x) < esp && Math.abs(o.z - z) < esp && Math.hypot(o.x - x, o.z - z) < esp);
  for (let t = 0; t < 14000; t++) {
    const x = rnd(A.x - A.rx - 12, A.x + A.rx + 12), z = rnd(A.z - A.rz - 12, A.z + A.rz + 12), dentro = dentroDoMapa(M, x, z, 0);
    if (!dentro && !dentroDoMapa(M, x, z, -9)) continue;
    if (dentroDoMapa(velhas, x, z, -1) || pertoDaAgua(x, z, dentro ? 7 : 3) || pertoDaLinha(TRILHA_LAGO.pontos, x, z).d < 2.4) continue;
    if (CLAREIRAS.some((c) => Math.hypot(x - c.x, z - c.z) < CLAREIRA_R + 3)) continue;
    const esp = dentro ? 8.5 : 3.2;
    if (perto(x, z, esp)) continue;
    lista.push({ x: +x.toFixed(2), z: +z.toFixed(2), s: +rnd(0.8, 1.4).toFixed(2), ry: +rnd(0, 6.28).toFixed(2), v: Math.floor(rnd(0, 2.999)) });
  }
  return lista;
}
const ARVORES_LAGO = sortearMataLago();
// ---------- mapa todo circulável (André 2026-11-07) ----------
// "Eu não quero nenhuma barreira invisível nesse mapa, nenhuma em lugar nenhum. A única barreira que vai ter é quando o
// mapa acabar." Entre as áreas andáveis sobravam baías de mata (do terreno nas Terras da Estrada até a trilha dos Lobos
// Nv10, por exemplo): dava para ver a estrada do outro lado e o herói parava numa parede invisível. Estes círculos cobrem
// cada baía (ferramentas/mapa/frestas.mjs gera a lista: fechamento de 30 m do mapa andável). Vêm no fim das áreas: as de
// antes não mudam de índice. Rodar a ferramenta de novo quando entrar área nova.
const FRESTAS = [[33.5, 79.5, 14], [29.5, 93.5, 14], [30.5, 107.5, 14], [24.5, 120.5, 14], [41.5, 116.5, 14], [20.5, 134.5, 14], [56.5, 117.5, 14], [35.5, 129.5, 14], [16.5, 148.5, 14], [169.5, 123.5, 14], [11.5, 163.5, 14], [165.5, 97.5, 14], [31.5, 143.5, 14], [6.5, 135.5, 14], [183.5, 127.5, 14], [175.5, 110.5, 14], [173.5, 85.5, 14], [2.5, 149.5, 14], [25.5, 159.5, 14], [176.5, 10.5, 14], [175.5, 43.5, 14], [181.5, 97.5, 14], [24.5, 173.5, 14], [152.5, 170.5, 14], [179.5, 24.5, 14], [106.5, -32.5, 14], [189.5, 114.5, 14], [181.5, 184.5, 14], [190.5, 11.5, 14], [203.5, 156.5, 14], [37.5, 167.5, 14], [189.5, 85.5, 14], [138.5, 167.5, 14], [-14.5, 160.5, 14], [92.5, -36.5, 13.9], [188.5, 37.5, 12.6], [113.5, -45.5, 12.3], [-46.5, 59.5, 12.3], [195.5, 101.5, 10.7], [36.5, 181.5, 9.7], [-8.5, -49.5, 9.3], [73.5, 155.5, 9.3], [143.5, 181.5, 9.1], [193.5, 25.5, 8.5], [-47.5, 30.5, 8.3], [-20.5, 147.5, 8.3], [203.5, 113.5, 8.2], [123.5, 167.5, 7.8], [65.5, -41.5, 7.5], [187.5, 197.5, 6.9], [214.5, 165.5, 6.3], [-49.5, 4.5, 6], [116.5, -57.5, 5.7], [51.5, 169.5, 5], [198.5, 45.5, 4.4], [202.5, 79.5, 4.4], [101.5, -48.5, 4.3], [205.5, 11.5, 4.3], [181.5, 201.5, 3.8], [-47.5, -27.5, 3.5], [117.5, -63.5, 3.4], [-42.5, 115.5, 3.4], [217.5, 153.5, 3.3], [-27.5, 167.5, 3.3], [-52.5, 90.5, 2.9]]
  .map(([x, z, r]) => ({ x, z, rx: r, rz: r, mata: true, ligacao: true, fresta: true }));
// árvores das baías abertas (sorteio próprio, vêm depois de todas as outras: os ids m0, m1... de antes não mudam).
// A faixa fechada que já existia logo depois da borda antiga fica (agora dá para andar entre as árvores dela); onde a
// baía era mais larga que essa faixa entra mata solta como a de dentro, e a borda nova ganha a faixa fechada dela.
function sortearMataFrestas(existentes) {
  let sem = 9091; const rnd = (a, b) => { sem = (sem * 16807) % 2147483647; return a + (sem / 2147483647) * (b - a); };
  const velhas = { areas: [{ x: 0, z: 0, r: 34 }, FORA, ...MATA.areas, VILA_LOTES.area, ...EMENDAS, ...BURACOS, ...MONTE_AREAS, LAGO_GRANDE_AREA],
    corredores: [...MATA.corredores, VILA_LOTES.passagem, LAGO_GRANDE_PASSAGEM] };
  const novas = { areas: FRESTAS, corredores: [] }, todas = { areas: [...velhas.areas, ...FRESTAS], corredores: velhas.corredores };
  const grade = new Map(), cel = 6, chave = (i, j) => i * 10007 + j, lista = [];
  const guarda = (a) => { const k = chave(Math.floor(a.x / cel), Math.floor(a.z / cel)); if (!grade.has(k)) grade.set(k, []); grade.get(k).push(a); };
  existentes.forEach(guarda);
  const livre = (x, z, esp) => {
    const i = Math.floor(x / cel), j = Math.floor(z / cel);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const o of grade.get(chave(a, b)) || []) if (Math.hypot(o.x - x, o.z - z) < esp) return false;
    return true;
  };
  const x0 = Math.min(...FRESTAS.map((a) => a.x - a.rx)) - 10, x1 = Math.max(...FRESTAS.map((a) => a.x + a.rx)) + 10;
  const z0 = Math.min(...FRESTAS.map((a) => a.z - a.rz)) - 10, z1 = Math.max(...FRESTAS.map((a) => a.z + a.rz)) + 10;
  const tentativas = Math.round((x1 - x0) * (z1 - z0) / 2.2);
  for (let t = 0; t < tentativas; t++) {
    const x = rnd(x0, x1), z = rnd(z0, z1);
    if (!dentroDoMapa(novas, x, z, -9)) continue; // longe das baías: nada muda
    const dentro = dentroDoMapa(todas, x, z, 0);
    if (dentroDoMapa(velhas, x, z, -9)) continue; // perto da borda antiga: a faixa de árvores dela já está lá
    if (!dentro && !dentroDoMapa(todas, x, z, -9)) continue;
    const df = Math.hypot(x - FORA.x, z - FORA.z) - raioNaDirecao(FORA, Math.atan2(z - FORA.z, x - FORA.x));
    if (df < 2 || Math.hypot(x, z) < 37 || naTerras(x, z, 1.5) || naMina(x, z, 3) || noRelevo(x, z) || naTrilhaLago(x, z)) continue;
    if (pertoDaLinha(ESTRADA, x, z).d < 5.5 || TRILHAS.some((L) => pertoDaLinha(L, x, z).d < 2.2) || pertoDaLinha(TRILHA_CAVERNA.pontos, x, z).d < 2.4 || noTunel(TUNEL_ANTIGO, x, z, 3.5)) continue;
    if (CLAREIRAS.some((c) => Math.hypot(x - c.x, z - c.z) < CLAREIRA_R + 1.5)) continue;
    if (cenario().marcos.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1.2)) continue;
    const esp = dentro ? 6.6 : 3.3;
    if (!livre(x, z, esp)) continue;
    const a = { x: +x.toFixed(2), z: +z.toFixed(2), s: +rnd(dentro ? 0.7 : 0.9, 1.4).toFixed(2), ry: +rnd(0, 6.28).toFixed(2), v: Math.floor(rnd(0, 2.999)) };
    lista.push(a); guarda(a);
  }
  return lista;
}
export const MAPA_CLAREIRA = {
  id: 'clareira',
  nome: 'Vila da Clareira',
  raio: 34,
  nascimento: { x: 0, z: 1 },
  // onde dá para andar: a vila (raio 34), a passagem da estradinha do leste e a clareira de fora (shared/mapa.js)
  // e a mata (MATA, pedido do André 2026-11-03): círculos ao longo da estrada e das clareiras, sem anel de pedra
  areas: [{ x: 0, z: 0, r: 34 }, FORA].concat(MATA.areas, [VILA_LOTES.area], EMENDAS, BURACOS, MONTE_AREAS, [LAGO_GRANDE_AREA], FRESTAS), // + baías abertas (2026-11-07) // + Vila dos Lotes (construção e fazenda)
  corredores: [{ a: [27, -2.7], b: [44, -3.4], larg: 9, semPedras: true }].concat(MATA.corredores, [VILA_LOTES.passagem], [LAGO_GRANDE_PASSAGEM]), // semPedras: a mata aberta em volta faz a borda (mapa aberto, André 2026-11-04)
  // máscara do chão (trilhas e praça) cobre a vila e a área de fora: x0, z0 e o tamanho do quadrado em metros
  mascara: { x0: -38, z0: -62, tam: 292, px: 2048 }, // 2026-11-03: cresceu para cobrir a mata (mesma nitidez)
  // minimapa (desenho de cima: client/src/minimapa.js -> modelos/minimapa.png): quadrado que pega o mapa todo
  minimapa: { x0: -64, z0: -146, tam: 412, px: 1024 }, // 2026-11-05: cresceu para o norte (montanha); antes x0 -64, z0 -64, tam 308
  lagos: LAGOS, // lagos rasos e fundos (shared/relevo.js)
  montanha: MONTANHA, // 2026-11-04: cresceu para a mata aberta em volta da vila e das Terras
  // inimigos parados num lugar (renascem no mesmo lugar). Dentro da vila não tem mais nenhum (pedido do André
  // 2026-11-02): os monstros ficam no campo de caça lá fora (CACA)
  inimigos: [],
  caca: CACA,
  mina: MINA,
  // espantalho de treino ao lado da ferraria, na grama entre a parede dela, os caixotes e a estrada larga (fora dos
  // caminhos), a 4,6 m do Tomás para os nomes não se encostarem (direção de arte);
  // virado para a estrada, de onde o herói chega. O v dele vem depois das vagas dos campos de caça.
  treino: [{ id: 'espantalho1', tipo: 'espantalho', x: 12, z: 35, ry: 3.14 }], // André 2026-11-23: longe do totem (PVP), na margem norte do Lago Raso (zona aberta desde o começo; o Lago Grande fica na névoa)
  // NPCs da vila: personagens anime (VRoid CC0) com cabelo, roupa e tamanho próprios.
  // roupa: peças da armadura do herói que o NPC veste (mesmo texto do servidor: peça + raridade, "peitoral0,capa3").
  // arma: 'espada' ou 'cajado' nas costas, 'cajado_mao' na mão. anciao: corpo curvado, barba e bigode (o Aldo).
  // veste: roupa de ofício para quem não luta (sem couraça): cor da túnica, saia até o joelho ou a canela, faixa,
  // corpete e avental (godot-prototipo/visual_npc.gd). esconder: malhas do modelo que somem (no Godot o Bento usa o
  // corpo vita, e o HAIR_03 dele é o fone/tiara sci-fi).
  // André 2026-11-05: NPCs da vila estavam modernos demais; agora vestem roupa de guerreiro e mago de fantasia. funcao: o que o botão Falar faz (veja Simulacao.falar e client/src/main.js)
  // acoes: o que aparece no menu do NPC no app (botão de interação, como no Quimera); 'Conversar' sempre aparece.
  // 'vender' = ele compra itens da mochila (o servidor confere: Simulacao.pertoDeQuemCompra)
  npcs: [
    { id: 'lider', nome: 'Aldo, o líder da vila', x: -6, z: -18.6, ry: 0, visual: 'fumiriya', escala: 1.03, roupa: 'peitoral0,botas0,capa3', veste: { tunica: 0x5a4a3a, saia: 0x5a4a3a, ate: 'canela', faixa: 0x8a7350 }, arma: 'cajado_mao', anciao: true, tinta: { cabelo: 0xc9c7c2, roupa: 0x5b3a24, calca: 0x3b3229 }, funcao: 'missao', missao: 'bando', acoes: ['missao'], falas: [
      'Andarilho, monstros apareceram no leste. Derrube quatro deles e a vila te deve uma.',
      'A praça foi construída pelos nossos avós. Enquanto eu viver, ela fica de pé.',
    ] },
    { id: 'ferreiro', nome: 'Tomás, o ferreiro', x: 1.5, z: -4.2, ry: -1.25, visual: 'cabelo_m', escala: 1.08, roupa: 'peitoral0,calca0,botas0', veste: { tunica: 0xb9a47e }, tinta: { cabelo: 0x4a2f1c, roupa: 0x6b4a2e, calca: 0x2f2a24 }, funcao: 'habilidades', acoes: ['vender', 'consertar', 'habilidades'], falas: [
      'Essa espada corta e conjura. Fale comigo para escolher os seus golpes e magias.',
      'Bigorna boa é bigorna quente. Volte quando quiser trocar a build.',
    ] },
    { id: 'curandeira', nome: 'Irmã Lúcia, a curandeira', x: 1.4, z: -17.6, ry: -1, visual: 'shino', roupa: 'peitoral0,botas0,capa1', veste: { tunica: 0x3a5a8a, saia: 0x3a5a8a, ate: 'joelho', faixa: 0xe4dccb }, arma: 'cajado', tinta: { cabelo: 0xe4e0d8, roupa: 0xe8e1cf, calca: 0x6d7f8c }, funcao: 'cura', acoes: ['cura'], falas: [
      'Ferido? Fale comigo e eu cuido de você.',
      'As ervas da clareira curam quase tudo. Quase.',
    ] },
    { id: 'andarilho', nome: 'Bento, o andarilho', x: -3.5, z: 5.2, ry: 2.4, visual: 'fumiriya', escala: 0.9, roupa: 'peitoral0,calca0,botas0,capa0', arma: 'espada', esconder: ['HAIR_03'], limpar_rosto: true, tinta: { cabelo: 0x8a4a22, roupa: 0x4f5e36, calca: 0x4a3c2c }, funcao: 'dica', acoes: [], falas: [
      'Já subiu na rocha mais alta, perto daqui? Lá de cima se vê a vila inteira.',
      'A escada na rocha menor é o jeito fácil. Na grande, só escalando.',
      'Pedra baixa você sobe andando. Na alta, agarre e vá subindo. Correndo contra ela, dá até para correr pela parede.',
    ] },
    { id: 'comerciante', nome: 'Rosa, a comerciante', x: -9.6, z: -11.2, ry: 0.9, visual: 'vivi', roupa: 'peitoral0,botas0', veste: { tunica: 0xc47a3a, corpete: 0xa9622c, saia: 0x6b4a2e, ate: 'joelho', avental: 0xe8dfc8 }, tinta: { cabelo: 0x5a1e24, roupa: 0xa0563c, calca: 0x3c3a52 }, funcao: 'loja', acoes: ['comprar', 'vender'], falas: [
      'Minha carroça chega em breve com mercadoria da cidade.',
      'Tenho de tudo um pouco... quer dizer, vou ter.',
    ] },
    // Guardião da caverna da montanha (André 2026-11-06): pega o material dos monstros e faz o passe da dungeon.
    { id: 'guardiao', nome: 'Gaspar, o guardião da caverna', x: GUARDA_CAVERNA.x, z: GUARDA_CAVERNA.z, ry: GUARDA_CAVERNA.ry, visual: 'cabelo_m', escala: 1.06, roupa: 'peitoral2,calca2,botas2,capa2', arma: 'espada', tinta: { cabelo: 0x3a3632, roupa: 0x4a4038, calca: 0x2e2a26 }, funcao: 'passe', acoes: ['passe'], falas: [
      'Ninguém passa do selo sem passe. Traga o material dos monstros e eu faço um para você.',
      'Lá embaixo a pedra respira. Golens, Maws... e o Warrok no fundo. Vá preparado.',
      'O passe abre o selo uma vez. Saiu da caverna, precisa de outro.',
    ] },
    { id: 'reset', nome: 'Mestre Ivo, o instrutor', x: 2.6, z: 4.6, ry: -2.4, visual: 'cabelo_m', escala: 1.0, roupa: 'peitoral3,calca3,botas3,capa3', arma: 'espada', friso: true, tinta: { cabelo: 0x2a2622, roupa: 0x3c4a5e, calca: 0x2b2a30 }, funcao: 'resetar', acoes: ['resetar'], falas: [
      'Quer recomeçar a build? Eu devolvo seus pontos de atributo. As skills ficam, porque sobem usando.',
    ] },
    // Recrutador do clã (André 2026-11-22): vende recrutas (shared/cla.js); abre a aba Clã do menu
    { id: 'recrutador', nome: 'Sargento Bruno, o recrutador', x: -12.6, z: -6.4, ry: 2.43, visual: 'cabelo_m', escala: 1.06, roupa: 'peitoral2,calca2,botas2,capa2', arma: 'espada', tinta: { cabelo: 0x3a2a1e, roupa: 0x6e1e2a, calca: 0x2f2a24 }, funcao: 'recrutador', acoes: ['recrutar'], falas: [
      'Todo líder precisa de soldados. Tenho recrutas para todo bolso.',
      'Recruta novo sai barato. Veterano e elite custam mais, e a semana também.',
      'Pague a semana em dia. Soldado sem soldo vai embora.',
    ] },
    // Alquimista (André 2026-11-09): sintetiza catalisador da raridade de cima (CATALISADOR.sintese), na porta da casa3.
    { id: 'alquimista', nome: 'Mirela, a alquimista', x: 2.3, z: -12.4, ry: -1.7, visual: 'shibu', escala: 0.98, roupa: 'peitoral0,botas0,capa2', veste: { tunica: 0x3e2a5c, saia: 0x3e2a5c, ate: 'canela', faixa: 0xc9a23a, avental: 0x4a3626 }, tinta: { cabelo: 0x2f4a3c, roupa: 0x3e2a5c, calca: 0x2b2433 }, funcao: 'alquimia', acoes: ['alquimia'], falas: [
      'Dez selos fracos viram um forte, se o ouro ajudar. Alquimia é paciência e moeda.',
      'Até o Mítico eu chego. Mas o Mítico quase sempre desanda no caldeirão.',
      'Runa com runa, selo com selo. Misturar os dois só dá fumaça.',
    ] },
  ],
  rochas: ROCHAS,
  // escada de madeira encostada na rocha grande: pé no chão e topo na beirada
  escadas: [{ x: -7, z: 4, ry: 0, topo: { x: -7, z: 5.3 } }],
  // sólidos pequenos: poço da praça, caixotes da ferraria, banca da comerciante
  obstaculos: [{ x: PRACA.x, z: PRACA.z, r: 1.15 }, { x: 6.6, z: -2.4, r: 0.8, alto: 0.86 }, { x: -10.7, z: -12.3, r: 0.75, alto: 0.8 }], // alto: o topo (dá para pular e ficar em cima)
  // objetos de enfeite (Poly Haven) desenhados pelo cliente; os que atrapalham a passagem estão em obstaculos
  props: [
    { tipo: 'caixote', x: 6.4, z: -2.2, ry: 0.4 }, { tipo: 'caixote', x: 7.2, z: -2.9, s: 0.8, ry: 1.1 }, { tipo: 'caixote', x: 6.6, z: -2.3, s: 0.7, ry: 0.9, y: 0.62 },
    { tipo: 'mesa', x: -10.7, z: -12.3, ry: 0.9 }, { tipo: 'caixote', x: -11.6, z: -11.2, s: 0.8, ry: 0.3 }, { tipo: 'balde', x: -9.9, z: -13.3, ry: 1 },
    { tipo: 'balde', x: PRACA.x + 1.25, z: PRACA.z + 0.5, ry: 2 }, { tipo: 'toco', x: -18.5, z: -14, ry: 1 }, { tipo: 'toco', x: 8.6, z: -19, s: 0.8, ry: 3 },
  ],
  vila: { praca: PRACA, casas: CASAS, caminhos: CAMINHOS, arvores: sortearArvores() },
  // Vila dos Lotes: onde se compra lote para construir e plantar (VILA_LOTES, LOTE, CONSTRUCOES, PLANTAS)
  lotes: VILA_LOTES.lotes,
  // árvores da mata (enfeite sólido, sem lenha) e a estrada principal (minimapa)
  mata: ARVORES_MATA.filter((a) => !naMina(a.x, a.z) && !noRelevo(a.x, a.z) && !naTrilhaLago(a.x, a.z)).concat(ARVORES_MONTE, ARVORES_LAGO), // as zonas de mineração e os lagos ficam limpos
  estrada: ESTRADA,
};
// árvores das baías abertas: no fim da lista (os ids das de antes não mudam)
MAPA_CLAREIRA.mata.push(...sortearMataFrestas(MAPA_CLAREIRA.mata));
// árvore da mata em cima da estrada do Lago Grande (TRILHA_LAGO_OESTE) vai para o lado (o id m0, m1... continua o mesmo)
for (const a of MAPA_CLAREIRA.mata) {
  const P = pertoDaLinha(TRILHA_LAGO_OESTE.pontos, a.x, a.z), folga = TRILHA_LAGO_OESTE.largura / 2 + 1.6;
  if (P.d >= folga) continue;
  const [px, pz] = P.p, dx = a.x - px, dz = a.z - pz, d = Math.hypot(dx, dz) || 1, ux = P.d > 0.05 ? dx / d : 1, uz = P.d > 0.05 ? dz / d : 0;
  const s = pertoDaAgua(px + ux * folga, pz + uz * folga, 1) ? -1 : 1; // nunca para dentro do lago
  a.hx ??= a.x; a.hz ??= a.z; // o sorteio da mata nativa (NATIVAS) sai da posição de antes: a mesma árvore fica
  a.x = +(px + s * ux * folga).toFixed(2); a.z = +(pz + s * uz * folga).toFixed(2);
}
// Estações públicas da vila (André 2026-11-11: "não criar no próprio NPC, que tá esquisito"). O Tomás e a Rosa não
// criam mais pelo jogador: quem cria é o próprio herói, numa estação ao lado deles (e ganha o XP da profissão).
// Ferraria do Tomás: a bigorna que já existe (terreno.js, esteio da ferraria) e um forninho novo no canto da frente
// (fornalha de verdade: põe minério e lenha, tira as barras; cada jogador tem a sua carga). Rosa: uma bancada atrás dela.
// lx/lz: lugar dentro da ferraria (mesma conta do terreno.js); desenho: false = o app já desenha (bigorna da ferraria).
// Todas valem para qualquer um; a fornalha também dá barra na hora pela aba Criar (como a forja do Tomás dava).
export const ESTACOES_PUBLICAS = (() => {
  const F = CASAS.find((c) => c.id === 'ferraria'), cos = Math.cos(F.ry), sen = Math.sin(F.ry);
  const naFerraria = (lx, lz) => ({ x: +(F.x + lx * cos + lz * sen).toFixed(3), z: +(F.z - lx * sen + lz * cos).toFixed(3) });
  return [
    { id: 'pub_bigorna', k: 'bigorna', nome: 'Bigorna da ferraria', npc: 'ferreiro', ...naFerraria(0.55, 0.15), ry: F.ry, desenho: false },
    { id: 'pub_fornalha', k: 'fornalha', nome: 'Forninho da ferraria', npc: 'ferreiro', ...naFerraria(-1.1, 1.0), ry: F.ry, y: 0.22 }, // y: em cima do piso da ferraria (terreno.js Y0)
    { id: 'pub_bancada', k: 'bancada', nome: 'Bancada da Rosa', npc: 'comerciante', x: -11.1, z: -9.9, ry: 0.9 },
  ];
})();
MAPA_CLAREIRA.estacoes = ESTACOES_PUBLICAS;
// as novas (a bigorna já é sólida) viram obstáculo com tampo, como as do terreno: o herói não atravessa e pode pular em cima
for (const E of ESTACOES_PUBLICAS) {
  if (E.desenho === false) continue;
  const C = CONSTRUCOES[E.k], c = Math.cos(E.ry), s = Math.sin(E.ry);
  for (const [dx, dz, r] of C.circulos) MAPA_CLAREIRA.obstaculos.push({ x: +(E.x + dx * c + dz * s).toFixed(3), z: +(E.z - dx * s + dz * c).toFixed(3), r, alto: +(C.alto + (E.y || 0)).toFixed(3) });
}

// Título e símbolo de cada NPC (André 2026-11-12): um títulozinho da função embaixo do nome ("Ferreiro", "Alquimista",
// "Leiloeiro", "Mercador de pack") e um símbolo próprio da função no mapa e no minimapa, para achar de longe. O título
// sai do próprio nome ("Tomás, o ferreiro" -> "Ferreiro"; já vem no masculino ou no feminino certo) ou de `cargo` na
// ficha do NPC. O desenho de cada símbolo e a legenda do mapa ficam em godot-prototipo/icones_npc.gd.
export const TITULO_FUNCAO = { pack: 'Mercador de pack', ferreiro: 'Ferreiro', habilidades: 'Ferreiro', loja: 'Comerciante', alquimia: 'Alquimista',
  leilao: 'Leiloeiro', cura: 'Curandeira', passe: 'Guardião', resetar: 'Instrutor', missao: 'Líder da vila', recrutador: 'Recrutador' };
// símbolo de cada função (o NPC que só conversa e dá missão: 'chefe' se manda na vila, senão 'conversa')
export const ICONE_FUNCAO = { ferreiro: 'ferreiro', habilidades: 'ferreiro', loja: 'loja', alquimia: 'alquimia', leilao: 'leilao', pack: 'pack',
  cura: 'cura', passe: 'passe', resetar: 'instrutor', missao: 'chefe' };
export function cargoNpc(n) {
  if (n.cargo) return n.cargo;
  if (n.funcao === 'pack') return TITULO_FUNCAO.pack; // "Seu Joca, mercador": o pack é o que importa
  const i = String(n.nome || '').indexOf(', ');
  if (i < 0) return TITULO_FUNCAO[n.funcao] || '';
  const t = n.nome.slice(i + 2).replace(/^(o|a|os|as) /, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export function iconeNpc(n) {
  if (n.icone) return n.icone;
  if (ICONE_FUNCAO[n.funcao]) return ICONE_FUNCAO[n.funcao];
  return /^(Chefe|Líder)/.test(cargoNpc(n)) ? 'chefe' : 'conversa';
}

// Corpos que o jogador pode escolher para o herói. Os avatares VRoid A, B e C nunca entram (licença).
// As duas bases (VRoid CC0) vêm primeiro: o criador de personagem pinta cabelo, olhos, pele e roupa em cima delas.
export const PERSONAGENS = [
  { id: 'cabelo_f', nome: 'Base feminina', tipo: 'vrm', base: true },
  { id: 'cabelo_m', nome: 'Base masculina', tipo: 'vrm', base: true },
  { id: 'ruiva', nome: 'Ruiva', tipo: 'vrm' },
  { id: 'vita', nome: 'Vita', tipo: 'vrm' },
  { id: 'vivi', nome: 'Vivi', tipo: 'vrm' },
  { id: 'victoria', nome: 'Victoria', tipo: 'vrm' },
  { id: 'shino', nome: 'Shino', tipo: 'vrm' },
  { id: 'shibu', nome: 'Shibu', tipo: 'vrm' },
  { id: 'shibu_sombrio', nome: 'Shibu Sombrio', tipo: 'vrm' },
  { id: 'yukmei', nome: 'Yukmei', tipo: 'vrm' }, // André 2026-12-06: feita por ele no VRoid Studio (PC)
];
// Cores do criador (null = a cor original do modelo). O servidor só aceita cores desta lista.
export const CRIADOR = {
  cabelo: [null, 0x1c1a1f, 0x3b2619, 0x6b4429, 0xa8401c, 0xd9b36c, 0xe9e4d8, 0x9a9894, 0x2f4f9c, 0xd9799a, 0x3f7a4a, 0x5b3a8a, 0x9c1c24],
  // pontas do cabelo (André 2026-12-15, como no Crônicas de Yukmei): segunda cor nas pontas; null = sem cor nas pontas
  ponta: [null, 0xe9e4d8, 0xd9b36c, 0xe0703a, 0xc02a2a, 0xd9799a, 0xff9ad0, 0x7a4ac0, 0x3a6fd0, 0x6ae8ff, 0x3f9a5a, 0x1c1a1f],
  olhos: [null, 0x6b3f22, 0xb07a2a, 0x3d8a4a, 0x3a6fd0, 0x8a96a0, 0x7a4ac0, 0xc02a2a, 0xe0b030],
  pele: [null, 0xffe6d6, 0xf3cdb0, 0xe2ad88, 0xc68a62, 0x996344, 0x6e4530],
  roupa: [null, 0xf0eee8, 0x222226, 0x24345c, 0x6e1e2a, 0x4a5a32, 0x6b4a2e, 0x7a7c80, 0xa8322c, 0x7aa6d0, 0x5a3a7a],
  calca: [null, 0x222226, 0x3c3a52, 0x5a4632, 0x2a3a5a, 0x6e1e2a, 0x7a7c80, 0x4a5a32, 0xe8e2d4],
  // André 2026-11-25: cada set tem só duas cores que aparecem, a do pano e a da borda; a capa idem. Aba "Set" (roupa =
  // cor do set inteiro, borda = barra/friso) e aba "Capa" (capa, capa_borda). null = a cor original do set; capa null
  // segue a cor do set (como antes). calca continua aceita: contas com calça escolhida antes seguem iguais.
  borda: [null, 0xd8a848, 0xc8d0dc, 0xb0703a, 0x1c1816, 0xeeeef2, 0xa8322c, 0x3a6fd0, 0x3f7a4a, 0x7a4ac0, 0x4a3020, 0x6ae8ff],
  capa: [null, 0xf0eee8, 0x222226, 0x24345c, 0x6e1e2a, 0x4a5a32, 0x6b4a2e, 0x7a7c80, 0xa8322c, 0x7aa6d0, 0x5a3a7a],
  capa_borda: [null, 0xd8a848, 0xc8d0dc, 0xb0703a, 0x1c1816, 0xeeeef2, 0xa8322c, 0x3a6fd0, 0x3f7a4a, 0x7a4ac0, 0x4a3020, 0x6ae8ff],
  altura: [0.92, 1.08],
  // formato do rosto: tamanho dos olhos, do nariz e da boca (1 = original)
  rosto: { olhosT: [0.75, 1.25], narizT: [0.7, 1.3], bocaT: [0.7, 1.3] },
  // corpos que o criador do app Godot mostra (sem nome, pedido do André 2026-11-03). André 2026-11-07: "vai ficar só
  // um homem e só uma mulher" como opção de personagem principal: a Ruiva e o cabelo_m. Os outros seguem nos NPCs.
  corpos: ['ruiva', 'cabelo_m'],
  // André 2026-12-06: a Yukmei (VRoid Studio dele) foi corpo do criador por um dia; saiu e ficaram o rosto (rostos)
  // e o cabelo (penteados) dela na Ruiva. Conta com o corpo dela vira Ruiva com os dois (server/contas.js).
  // corpos que já estiveram no criador (2026-11-03 a 2026-11-07): contas antigas com eles continuam válidas no
  // servidor, e o app mostra o herói com o corpo do criador do mesmo sexo (main.gd, corpo_valido)
  // penteados (André 2026-11-07): o cabelo de outro modelo VRoid do jogo na cabeça do herói (godot penteado.gd).
  // Por corpo do criador; null = o cabelo do próprio corpo. Só cabelo de moça na moça e de rapaz no rapaz.
  penteados: { ruiva: ['vivi', 'vita', 'victoria', 'shino', 'shibu', 'shibu_sombrio', 'yukmei'], cabelo_m: ['fumiriya', 'vc1', 'vc2', 'vc3', 'vc4', 'vc5', 'vc6', 'vc7'] },
  // rostos (André 2026-12-06): o rosto de outro modelo VRoid na cabeça do corpo (godot rosto.gd). A Yukmei (VRoid
  // Studio dele) no corpo da Ruiva; o cabelo dela também virou penteado da Ruiva.
  // André 2026-12-15 ("6 tipos de olho, 5 de boca... masculino e feminino; o corpo se mantém o mesmo"): rostos do VRoid
  // Studio (godot-prototipo/rostos/vf*.glb moça, vm*.glb rapaz; ferramentas/aparencia/rosto-vroid.py): o formato dos
  // olhos muda a malha do rosto, então é um rosto inteiro.
  rostos: { ruiva: ['yukmei', 'vf0', 'vf1', 'vf2', 'vf3', 'vf4', 'vf5', 'vf6'], cabelo_m: ['vm1', 'vm2', 'vm3', 'vm4', 'vm5', 'vm6'] },
  // formato do olho separado do rosto (André 2026-12-16: "formato do rosto... e olhos vai ter todos os olhos, tudo
  // separado"): os olhos de outro rosto no rosto da cabeça; a boca, o queixo e a orelha ficam (godot rosto.gd
  // aplicar_olho). Só a moça: o rosto próprio do rapaz é de outra malha (o rapaz segue trocando o rosto inteiro).
  // Na moça a linha "Formato do rosto" passa a ter a Ruiva, a Yukmei e os 5 formatos; vf* em "rosto" vira olho.
  olho: { ruiva: ['ruiva', 'yukmei', 'vf0', 'vf1', 'vf2', 'vf3', 'vf4', 'vf5', 'vf6'] },
  // peças soltas do rosto (godot rosto_pecas.gd; rostos/iris_N.png, nariz_N.png, boca_N.png, pecas-rosto.py): valem
  // em qualquer rosto, de moça e de rapaz. null = a peça do próprio rosto.
  iris: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], // 11 = a da Ruiva (com a cor dela), 12 = a da Yukmei (André 2026-12-16: os olhos delas em qualquer rosto)
  nariz: [1, 2, 3, 4, 5, 6],
  boca: [1, 2, 3, 4, 5, 6],
  // formato do rosto (queixo, mandíbula, bochechas; godot rosto_formas.gd, rostos/formas.json, formas-rosto.py,
  // André 2026-12-15): vale em qualquer rosto, de moça e de rapaz; o corpo não muda. null = o do próprio rosto.
  forma: [1, 2, 3, 4, 5], // 5 formatos (forma-f1..f5 do VRoid Studio, com o dobro da força)
  corposAntigos: { yukmei: 'ruiva', shibu: 'ruiva', shibu_sombrio: 'ruiva', fumiriya: 'cabelo_m', shino: 'ruiva', vivi: 'ruiva', vita: 'ruiva', victoria: 'ruiva' },
};
// Roupa de Lore (godot lore.gd, lore/<id>/, ferramentas/aparencia/lore-prep.gd). André 2026-12-16: saiu da Aparência e
// virou COLECIONÁVEL, um álbum de figurinhas (aba Lore do menu do personagem) com um lugar para cada peça. Cai de
// monstro (1%), do baú do chefe de dungeon (20%) e do chefe do mundo (30%), só peça do corpo que o herói usa na hora
// (moça ou rapaz). A primeira de cada peça vai direto para o álbum (não ocupa a mochila); as repetidas vão para a
// mochila: trocam com amigos, vendem no NPC pelo preço de peça Comum (VENDA_EQUIP[0]) e vão para o leilão pelo preço que
// o jogador quiser; quem não tem no álbum usa a repetida para registrar. No álbum o herói escolhe a peça de cada lugar
// (só visual, a armadura continua valendo) e troca quando quiser. Lugar novo (arma, depois) = mais um em lugares.
// Peças: os 3 moldes do Crônicas de Yukmei com cetim pintado por nós (casaco_/vestido_/curto_<cor>, lore-cetim.py), as
// roupas inteiras dos modelos VRoid livres e peças soltas deles (p_<doador>_<cima|baixo|pe|acessorio>, lore-prep --pecas).
// A peça solta de baixo, de pé ou de acessório troca a parte igual da roupa inteira (lore.gd). corpo: os corpos que vestem.
const LF = ['ruiva'], LM = ['cabelo_m'], LFM = ['ruiva', 'cabelo_m'];
export const LORE = {
  lugares: ['peito', 'baixo', 'pe', 'acessorio'],
  nomeLugar: { peito: 'Lore · peito', baixo: 'Lore · calça ou saia', pe: 'Lore · calçado', acessorio: 'Lore · acessório' },
  drop: { monstro: 0.01, dungeon: 0.2, boss: 0.3 },
  pecas: {
    casaco_verde: ['Casaco de cetim verde', 'peito', LF], casaco_vermelho: ['Casaco de cetim vermelho', 'peito', LF],
    casaco_roxo: ['Casaco de cetim roxo', 'peito', LF], casaco_preto: ['Casaco de cetim preto', 'peito', LF],
    vestido_verde: ['Vestido de cetim verde', 'peito', LF], vestido_vermelho: ['Vestido de cetim vermelho', 'peito', LF],
    vestido_roxo: ['Vestido de cetim roxo', 'peito', LF], vestido_preto: ['Vestido de cetim preto', 'peito', LF],
    curto_verde: ['Vestido curto verde', 'peito', LF], curto_vermelho: ['Vestido curto vermelho', 'peito', LF],
    curto_roxo: ['Vestido curto roxo', 'peito', LF], curto_preto: ['Vestido curto preto', 'peito', LF],
    sombrio: ['Sobretudo sombrio', 'peito', LF], branco: ['Vestido branco', 'peito', LF], gotico: ['Vestido gótico estampado', 'peito', LF],
    victoria: ['Vestido de renda branco', 'peito', LF], vita: ['Vestido preto e azul', 'peito', LF], vivi: ['Vestido creme', 'peito', LF],
    shino: ['Uniforme escolar', 'peito', LF], p_base_f_cima: ['Colete escolar', 'peito', LF],
    moletom: ['Moletom branco', 'peito', LM], fumiriya: ['Uniforme de colete', 'peito', LM], p_base_m_cima: ['Colete escolar', 'peito', LM],
    p_shino_baixo: ['Saia pregueada', 'baixo', LF], p_moletom_baixo: ['Calça escura', 'baixo', LFM],
    p_base_f_pe: ['Mocassim', 'pe', LF], p_base_m_pe: ['Mocassim', 'pe', LM], p_d_escuro_pe: ['Sandália de plataforma', 'pe', LF],
    p_gotico_pe: ['Plataforma gótica', 'pe', LF], p_branco_pe: ['Plataforma branca', 'pe', LF], p_e_pe: ['Bota de couro', 'pe', LFM],
    p_f_pe: ['Bota azul', 'pe', LFM],
    p_d_acessorio: ['Laço laranja', 'acessorio', LF], p_shino_acessorio: ['Laço azul', 'acessorio', LF], p_base_m_acessorio: ['Gravata laranja', 'acessorio', LFM],
    // rapaz (André 2026-12-17: "quero novas, não repintar"): roupas de verdade das Outfits Fantasy da Quaternius (CC0),
    // encaixadas no corpo do rapaz por ferramentas/aparencia/lore-outfit.gd
    patrulheiro: ['Traje de patrulheiro', 'peito', LM], campones: ['Traje de camponês', 'peito', LM],
    p_patrulheiro_baixo: ['Calça de patrulheiro', 'baixo', LM], p_campones_baixo: ['Calça de camponês', 'baixo', LM],
    p_patrulheiro_pe: ['Bota de patrulheiro', 'pe', LM], p_campones_pe: ['Bota de camponês', 'pe', LM],
    // rapaz, feitas por nós no VRoid Studio só com as peças que vêm nele (uso comercial liberado; André 2026-12-17: "faz as
    // roupas usando o template deles"), ferramentas/aparencia/lore-prep.gd; originais no fontes vroid/estudio/roupas
    fidalgo: ['Casaco de fidalgo', 'peito', LM], terno: ['Terno preto', 'peito', LM], vampiro: ['Casaca de vampiro', 'peito', LM],
    chines: ['Jaqueta chinesa', 'peito', LM], sobretudo: ['Sobretudo bege', 'peito', LM], jaqueta: ['Jaqueta preta', 'peito', LM],
    havaiana: ['Camisa havaiana', 'peito', LM], moletom2: ['Moletom verde', 'peito', LM], casaco_longo: ['Casaco longo preto', 'peito', LM],
    colete: ['Colete de gala', 'peito', LM],
    // moça, também feitas no VRoid Studio (André 2026-12-17: "milhões de roupas, feminino e masculino"); a meia longa
    // pintada na pele do VRoid vem junto com o calçado (lore-prep.gd _meias)
    lolita_rosa: ['Vestido lolita rosa', 'peito', LF], gotica: ['Vestido gótico de estrelas', 'peito', LF],
    alice: ['Vestido azul de avental', 'peito', LF], vermelho: ['Vestido vermelho de festa', 'peito', LF],
    chinesa: ['Vestido chinês vermelho', 'peito', LF], kimono: ['Quimono de flores', 'peito', LF],
    longo_azul: ['Vestido longo azul', 'peito', LF], preto_longo: ['Vestido longo preto', 'peito', LF],
    // modernas e de aventureiro (André 2026-12-17: "quero modelos modernos e modelos tipo de aventureiro"; aprovadas nas
    // fotos dos protótipos): peças do VRoid Studio com cor e estampa nossas (ferramentas/aparencia/lore-pinta.py)
    moletom_azul: ['Moletom azul de faixa', 'peito', LM], camiseta_sol: ['Camiseta do pôr do sol', 'peito', LM],
    patrulheiro_verde: ['Casaco de patrulheiro verde', 'peito', LM], cacador: ['Sobretudo de caçador', 'peito', LM],
    moletom_rosa: ['Moletom rosa', 'peito', LF], sobretudo_caramelo: ['Sobretudo caramelo', 'peito', LF],
    corsaria: ['Corpete de corsária', 'peito', LF], camisa_azul: ['Camisa azul', 'peito', LF],
    // André 2026-12-18: "cria mais roupas masculinas, algumas modernas fora do contexto medieval e outras dentro, pelo
    // VRoid Studio": medievais e modernas montadas só com peças do VRoid Studio
    monge: ['Hábito de monge', 'peito', LM], nobre: ['Túnica de nobre', 'peito', LM], la_creme: ['Blusa de lã', 'peito', LM],
    tatico: ['Traje tático preto', 'peito', LM], blazer_marinho: ['Blazer marinho', 'peito', LM],
    jaqueta_vermelha: ['Jaqueta vermelha', 'peito', LM], moletom_cinza: ['Moletom cinza', 'peito', LM],
    // André 2026-12-19: kimono de lutadora, "um kimono mais foda, pra usar mesmo" (não o fofinho)
    lutadora: ['Kimono de lutadora carmesim', 'peito', LF], lutadora_negra: ['Kimono de lutadora negro', 'peito', LF],
    samurai_branca: ['Kimono de samurai branco', 'peito', LF],
  },
  // nome da parte de baixo quando não é saia (moça) nem calça (rapaz)
  tipoBaixo: { moletom_rosa: 'Short', sobretudo_caramelo: 'Calça', corsaria: 'Short', camisa_azul: 'Short', monge: 'Barra do hábito', lutadora: 'Calça', lutadora_negra: 'Calça' },
  // roupa inteira em partes (André 2026-12-17: "colocar tudo o que for da parte superior na parte superior, o que for da
  // parte inferior na parte inferior, e eu poder fazer as combinações"): no peito a roupa veste só a parte de cima; a
  // calça/saia e o calçado viram peças próprias (<roupa>__baixo, <roupa>__pe, lore.gd), ou a peça solta que já existia.
  // Quem registra a roupa ganha as partes dela no álbum (Simulacao.loreRegistrar).
  partes: {
    patrulheiro: { baixo: 'p_patrulheiro_baixo', pe: 'p_patrulheiro_pe' }, campones: { baixo: 'p_campones_baixo', pe: 'p_campones_pe' },
    moletom: { baixo: 'p_moletom_baixo', pe: 1 }, fumiriya: { baixo: 1, pe: 1 }, shino: { baixo: 'p_shino_baixo', pe: 1 },
    gotico: { baixo: 1, pe: 'p_gotico_pe' }, branco: { baixo: 1, pe: 'p_branco_pe' }, sombrio: { baixo: 1, pe: 'p_d_escuro_pe' },
    victoria: { baixo: 1, pe: 1 }, vita: { baixo: 1, pe: 1 }, vivi: { baixo: 1, pe: 1 },
    fidalgo: { baixo: 1, pe: 1 }, terno: { baixo: 1, pe: 1 }, vampiro: { baixo: 1, pe: 1 }, chines: { baixo: 1, pe: 1 },
    sobretudo: { baixo: 1, pe: 1 }, jaqueta: { baixo: 1, pe: 1 }, havaiana: { baixo: 1, pe: 1 }, moletom2: { baixo: 1, pe: 1 },
    casaco_longo: { baixo: 1, pe: 1 }, colete: { baixo: 1, pe: 1 },
    lolita_rosa: { baixo: 1, pe: 1 }, gotica: { baixo: 1, pe: 1 }, alice: { baixo: 1, pe: 1 }, vermelho: { baixo: 1, pe: 1 },
    chinesa: { baixo: 1, pe: 1 }, kimono: { baixo: 1, pe: 1 }, longo_azul: { baixo: 1, pe: 1 }, preto_longo: { baixo: 1, pe: 1 },
    moletom_azul: { baixo: 1, pe: 1 }, camiseta_sol: { baixo: 1, pe: 1 }, patrulheiro_verde: { baixo: 1, pe: 1 }, cacador: { baixo: 1, pe: 1 },
    moletom_rosa: { baixo: 1, pe: 1 }, sobretudo_caramelo: { baixo: 1, pe: 1 }, corsaria: { baixo: 1, pe: 1 }, camisa_azul: { baixo: 1, pe: 1 },
    monge: { baixo: 1, pe: 1 }, nobre: { baixo: 1, pe: 1 }, la_creme: { baixo: 1, pe: 'nobre__pe' }, tatico: { baixo: 1, pe: 1 },
    blazer_marinho: { baixo: 1, pe: 1 }, jaqueta_vermelha: { baixo: 1, pe: 1 }, moletom_cinza: { baixo: 1, pe: 1 },
    lutadora: { baixo: 1, pe: 1 }, lutadora_negra: { baixo: 1, pe: 1 }, samurai_branca: { baixo: 1, pe: 1 },
  },
};
for (const c of ['verde', 'vermelho', 'roxo', 'preto']) for (const m of ['casaco', 'vestido', 'curto']) LORE.partes[`${m}_${c}`] = { baixo: 1, pe: 1 };
// 1 = parte nova tirada da roupa (<roupa>__<lugar>), com o nome dela: "Saia · Vestido branco", "Calça · Moletom branco"
for (const [id, pt] of Object.entries(LORE.partes)) {
  const [nome, , corpos] = LORE.pecas[id];
  for (const l of ['baixo', 'pe']) {
    if (pt[l] !== 1) continue;
    pt[l] = `${id}__${l}`;
    LORE.pecas[pt[l]] = [`${l === 'pe' ? 'Calçado' : LORE.tipoBaixo[id] || (corpos.includes('cabelo_m') ? 'Calça' : 'Saia')} · ${nome}`, l, corpos];
  }
}
// número do conjunto (André 2026-12-17: "cada lore tivesse um número e os que fossem conjuntos tivessem o mesmo número,
// para encaixar sem sair testando"): a roupa e as partes dela levam o mesmo; peça solta vai com a roupa do mesmo modelo
// (p_<modelo>_<lugar>) ou ganha um número do modelo dela. Só cresce: roupa nova entra no fim da lista, com número novo.
LORE.numero = {};
{
  const modelo = (id) => (id.startsWith('p_base_') ? id.slice(2, 8) : id.slice(2).split('_')[0]);
  const dono = {}; // peça -> roupa dona do conjunto
  for (const [id, pt] of Object.entries(LORE.partes)) for (const x of Object.values(pt)) {
    if (typeof x === 'string' && x.includes('__') && x.split('__')[0] !== id) continue; // parte emprestada de outra roupa fica no número dela
    dono[x] = id; if (x.startsWith('p_')) dono[modelo(x)] ??= id;
  }
  const grupo = {};
  let n = 0;
  // pela ordem da lista (a primeira peça do conjunto dá o número): peça nova vai no fim e não muda o número das outras
  for (const id of Object.keys(LORE.pecas)) {
    const g = dono[id] || (id.startsWith('p_') ? dono[modelo(id)] || 'p:' + modelo(id) : id);
    LORE.numero[id] = grupo[g] ??= ++n;
  }
}
// fora do álbum e do drop (quem já tem continua com ela; o número dos conjuntos não muda): André 2026-12-18, o
// Uniforme escolar inteiro (19) repetia o Colete escolar (20) com a saia; ficam as peças separadas
LORE.foraDoAlbum = ['shino'];
// quem tinha a que saiu ganha as peças separadas dela (e veste no lugar dela): André 2026-12-18 "continua com ele com as duas peças"
LORE.trocaAlbum = { shino: { peito: 'p_base_f_cima', acessorio: 'p_shino_acessorio' } };
// a peça e as partes dela (as que já são de outra roupa também contam)
// (a que saiu do álbum também traz as peças separadas dela, LORE.trocaAlbum)
export const lorePartes = (id) => [id, ...Object.values(LORE.partes[id] || {}), ...Object.values(LORE.trocaAlbum[id] || {})];
// corpo de base (moça 'ruiva' ou rapaz 'cabelo_m') de um visual, para as peças de Lore
export const corpoLore = (v) => (CRIADOR.corposAntigos[v] || v) === 'cabelo_m' ? 'cabelo_m' : 'ruiva';
export const loreServe = (id, visual) => !!LORE.pecas[id]?.[2].includes(corpoLore(visual));
// a roupa de Lore escolhida no álbum (prog.lore { peito, baixo, pe, acessorio }: id da peça) no texto do lore.gd:
// "a+b+c"; só as peças do corpo de agora
export function loreCombo(lore, visual) {
  if (!lore || typeof lore !== 'object') return null;
  const ids = LORE.lugares.map((l) => lore[l]).filter((id) => typeof id === 'string' && loreServe(id, visual));
  return ids.length ? ids.join('+') : null;
}

// Corpo do personagem (visual) que o servidor aceita: os do jogo HTML (PERSONAGENS) e os do criador do app Godot
export function visualValido(v) {
  return typeof v === 'string' && (PERSONAGENS.some((p) => p.id === v) || CRIADOR.corpos.includes(v) || Object.hasOwn(CRIADOR.corposAntigos, v));
}
// Aparência mandada pelo jogador: só cores da lista e altura dentro do limite (o resto vira a cor original)
export function aparenciaValida(a) {
  if (!a || typeof a !== 'object') return null;
  const r = {};
  for (const k of ['cabelo', 'ponta', 'olhos', 'pele', 'roupa', 'calca', 'borda', 'capa', 'capa_borda']) r[k] = CRIADOR[k].includes(a[k]) ? a[k] : null;
  const [min, max] = CRIADOR.altura;
  r.altura = Number.isFinite(a.altura) ? Math.round(Math.min(max, Math.max(min, a.altura)) * 100) / 100 : 1;
  for (const [k, [lo, hi]] of Object.entries(CRIADOR.rosto)) r[k] = Number.isFinite(a[k]) ? Math.round(Math.min(hi, Math.max(lo, a[k])) * 100) / 100 : 1;
  r.penteado = Object.values(CRIADOR.penteados).some((l) => l.includes(a.penteado)) ? a.penteado : null;
  r.rosto = Object.values(CRIADOR.rostos).some((l) => l.includes(a.rosto)) ? a.rosto : null;
  r.olho = Object.values(CRIADOR.olho).some((l) => l.includes(a.olho)) ? a.olho : null; // formato do olho (rosto.gd)
  for (const k of ['iris', 'nariz', 'boca', 'forma']) r[k] = CRIADOR[k].includes(a[k]) ? a[k] : null;
  // roupa de Lore (lore.gd): "a+b+c" de peças da lista; o servidor troca pela que o herói veste (Simulacao.loreAparencia)
  r.lore = typeof a.lore === 'string' && a.lore.length < 200 && a.lore.split('+').every((id) => LORE.pecas[id]) ? a.lore : null;
  // traje da armadura (André 2026-11-23): 'patrulha' ou 'roupao'; null = moça patrulheira, rapaz de roupão
  r.traje = ['roupao', 'patrulha', 'patrulheiro2', 'roupao2'].includes(a.traje) ? a.traje : null;
  // 'patrulheiro2' / 'roupao2' = peças da thread de arte (equip2.gd), para o André comparar com a v5
  // raridade do visual (André 2026-11-23): 0 Comum a 4 Mítico em todas as peças vestidas; null = a do item. Só aparência.
  r.raridade = Number.isInteger(a.raridade) && a.raridade >= 0 && a.raridade <= 4 ? a.raridade : null;
  return r;
}
export const PERSONAGEM_PADRAO = 'ruiva';
// Nome do personagem: 3 a 16 letras, números ou espaços (sem espaço sobrando). Devolve o nome limpo ou null.
// André 2026-11-10: o nome é escolhido no criador e fica travado; trocar depois custa `troca` de ouro (botão no
// Aparência). Nome único entre as contas (sem diferença de maiúscula).
export const NOME = { min: 3, max: 16, troca: 10000 };
export function nomeValido(n) {
  if (typeof n !== 'string') return null;
  const s = n.normalize('NFC').replace(/\s+/g, ' ').trim();
  return s.length >= NOME.min && s.length <= NOME.max && /^[\p{L}\p{N} ]+$/u.test(s) ? s : null;
}

// ---------- Itens (Parte 2 do Quimera: mochila, equipamento, drops, Tomos e loja) ----------
// Raridades e números do Set de Bruxa do Quimera (wiki.html). Cada número vai de Comum até Mítico.
export const RARIDADES = [
  { nome: 'Comum', cor: 0xcfc8b8 }, { nome: 'Raro', cor: 0x5aa8ff }, { nome: 'Épico', cor: 0xb974ff },
  { nome: 'Lendário', cor: 0xffb03a }, { nome: 'Mítico', cor: 0xff5a72 },
];
// Lugares do corpo (pedido do André): Capacete (cabeca), Camisa (corpo), Calça ou Short (pernas), Botas (pes), Capa,
// Acessório e Arma (a Arma mostra a da mão: a espada ou o cajado, cada um no seu lugar). Capacete, camisa, calça,
// short, botas e capa aparecem no corpo do herói (godot-prototipo/armadura.gd).
export const LUGARES = ['cabeca', 'corpo', 'pernas', 'capa', 'pes', 'acessorio', 'espada', 'cajado'];
export const MOCHILA = 40; // lugares de UMA página da mochila: 10 x 4 (André 2026-11-03; antes 8 x 4 = 32)
// Páginas da mochila (André 2026-11-03): começa com 1 e compra as outras com ouro, uma de cada vez, até 4.
// PAGINA_PRECO[n] = ouro para liberar a página n+1 (a primeira é de graça). Compra em qualquer lugar, pelo menu.
export const MOCHILA_PAGINAS = 4;
export const PAGINA_PRECO = [0, 1000, 5000, 15000]; // André 2026-11-16 (estudo da economia): era 500, 2000 e 6000
// Atalhos de teste da conta do André (André 2026-11-11: "quero ser um player normal"). Desligados, o código fica:
// nivel = botões −10/−1/+1/+10 e "Zerar pontos" no Status (Simulacao.nivelTeste); paginas = as 4 páginas da mochila de graça.
// devolver: com paginas desligado, a conta de teste volta a ter só as páginas que precisa UMA vez (marca prog.devPag).
// Nada some: itens das páginas 2-4 vão para os lugares vazios da página 1; se não couberem, fica a página que precisar.
// missoes: botões "Voltar 1 missão" e "Zerar missões" na aba Missões, só na conta do André (André 2026-11-14: "só pra mim
// e temporário"). Para tirar: missoes: false (o servidor recusa e o app esconde os botões).
// Combate de teste (André 2026-11-27): só na conta do robô de testes (servidor: publica -> combateTeste), por uma semana;
// ninguém mais muda até novo OK:
// ideia do Old School RuneScape, onde o equipamento MULTIPLICA o dano (golpe máximo x (bônus + 64) / 64). Aqui:
// dano = dano de nível e atributo x (base + arma x bonus da arma) / ref. Pelado = base/ref (metade); Épica +10 ~ igual a
// hoje; Lendária/Mítica com + alto passam de hoje. As skills usam esse dano, então caem e sobem junto (tabela delas igual).
// armadura: vida e defesa de cada peça vezes isto, pela raridade (André 2026-11-27: "a armadura também podia ter um
// decréscimo de defesa no comum"): Comum fica como hoje e cada raridade acima vale mais, então evoluir pesa. desgasteGolpes: a cada N golpes de monstro que pegam no herói, cada peça do
// corpo perde 1 de durabilidade (PvP não conta; a morte segue tirando MORTE.desgaste).
// zerar: marca do reset completo do robô (nível, itens, skills, história, tudo); trocar o texto zera de novo na próxima entrada.
// '2026-11-27c' (André 2026-11-27: "toda mudança assim, mais drástica... essa mudança aí vai mudar tudo"): teste 2. Junto com as
// contas novas abaixo, o robô passou a puxar um bicho por vez pela borda e a descansar com pouca vida, então a medição recomeça
// do Nv 1. Mudança pequena não zera.
// '2026-11-27d' (André 2026-11-27, "Reseta"): teste 3. Do Nv 1 com o set Comum +0 de novo, já com o conserto de graça só
// do robô (consertoGratis) e a Rara do chefe e do Warrok do campo em 25% para todos (DROPS raridadeCampo). As contas do
// teste 2 e o puxar pela borda continuam iguais.
// upgrade: o robô não evolui nem reforça sozinho (André 2026-11-27); quando o relatório pedir, o André diz o que muda e
// entra aqui: v = marca nova (texto), equip = { lugar: { k, r, e } } vestido na próxima entrada do robô (uma vez por marca).
// so (2026-12-01): 'guerreiro' ou 'mago' veste só um dos dois robôs (o servidor diz qual é em contas.js -> combateTeste);
// sem so, os dois. O outro fica com o que tem e com a marca dele.
// Teste 2 (André 2026-11-27, "pensei q já tava rodando"): pontos e nível dão menos e o set escala bem mais por raridade;
// drop da Rara bem menor. nivel = dano a mais por nível; atr = dano a mais por ponto de Força/Int; mana/vit/forVida/nivelVida =
// mana por Int, vida por Vit, vida por Força, vida por nível. armadura = quanto vale o dano da arma, a vida e a defesa das
// peças (Comum..Mítica). O drop menor da Rara vale para todos (DROPS).
// consertoGratis (André 2026-11-27, "deixa o reparo dele somente dele free pra gente avaliar o resto gasto de gold deixa pra
// vermos depois"): o Tomás conserta o equipamento do robô de graça (consertarTudo/consertarPecas em shared/progresso.js). No
// teste 2 o ouro acabou no Nv 33 e 6 das 8 peças ficaram quebradas; jogadores, bots e recrutas seguem pagando. Não zera.
export const COMBATE_TESTE = { base: 64, ref: 128, arma: 2.5, armadura: [0.5, 1, 1.6, 2.2, 3], nivel: 0.06, atr: 0.05, mana: 5, vit: 6, forVida: 2, nivelVida: 5,
  desgasteGolpes: 150, zerar: '2026-11-27d', consertoGratis: true,
  // 2026-11-27: herói novo começa com o set Comum +0 (EQUIP_INICIAL); o robô, já zerado pelado, ganhou o mesmo set uma vez
  // (marca 'set-comum-2026-11-27': as 8 peças { k, r: 0 }, já vestidas pelos dois robôs).
  // 2026-11-30 (André, cartão do relatório das 9h: "Raro +5 nos dois"): os dois travaram de verdade (guerreiro no Nv 69, mago
  // no 52: as mortes comem o XP do nível) e vestiram o set Raro reforçado até +5 na entrada seguinte, uma vez (marca
  // 'set-raro5-2026-11-30': as 8 peças { k, r: 1, e: 5 }, PR #1071). A arma que não é a do robô fica +5 sem bônus para ele
  // (reforço acima do atributo não vale em bonusEquip), como seria com um jogador.
  // 2026-12-01 (André, cartão do relatório das 9h: "Épico +5 só no guerreiro"): o guerreiro travou de verdade no Nv 70 (um
  // turno inteiro sem subir, 1 morte a cada 5 abates; o 71 pede menos de 1 a cada 14) e veste o set Épico reforçado até +5 na
  // próxima entrada, uma vez. O mago, que desvia do golpe (kite) e sobe ~1 nível por hora, fica com o Raro +5 e com a marca
  // dele. Épico +0 seria pior que o Raro +5 para o guerreiro (Nv 70, Força 72: vida 1.171 x 1.206, espada 182 x 195); com o
  // +5, vida 1.452 e espada 296. Acima de +7 o reforço não vale para ele (cada + pede 10 de Força).
  // (marca 'set-epico5-2026-12-01': as 8 peças { k, r: 2, e: 5 } só no guerreiro, PR #1132.)
  // 2026-12-02 (André, 23:10 BRT de 01/12, depois de saber que o Épico +5 não bastou: "pode aumentar mais a força dele ele já
  // tá nível 70"; no cartão das 23:19 escolheu "Épico +7 só no guerreiro"): o guerreiro passou um turno inteiro com o Épico +5
  // sem sair do Nv 70 (1 morte a cada 6,8 abates). Veste o set Épico reforçado até +7, o máximo do Épico que conta com a
  // Força 72 dele (+8 pede mais Força). Segue a meta do André (Lendário reforçado é para o Nv 100) e mede o máximo do Épico;
  // se não bastar, fica claro que no Nv 70 quem não desvia precisa de mais que Épico. Contra bicho Nv 70 (reducaoContra):
  // vida 1.565 (Épico +5: 1.452), leva 48,2% do golpe (52,2%), espada 343 (296). Lendário +5: 1.872, 40%, 479; Lendário +7:
  // 2.093, 35,6%, 575. O mago segue com o Raro +5 e o kite.
  upgrade: { v: 'set-epico7-2026-12-02', so: 'guerreiro', equip: { cabeca: { k: 'chapeu', r: 2, e: 7 }, corpo: { k: 'peitoral', r: 2, e: 7 }, pernas: { k: 'calca', r: 2, e: 7 },
    capa: { k: 'capa', r: 2, e: 7 }, pes: { k: 'botas', r: 2, e: 7 }, acessorio: { k: 'colar', r: 2, e: 7 }, espada: { k: 'espada', r: 2, e: 7 }, cajado: { k: 'cajado', r: 2, e: 7 } } } };
// nivel ligado de novo (André 2026-11-28: "pra não ficar resetando personagem dos outros... quero que você bote em mim...
// diminuir meu nível e diminuir o nível das minhas skills, 1 por 1 ou só zerar, sem perder nada"): Status ganha "Nível 1" e
// "Skills −1/+1"/"Zerar skills" (Simulacao.skillTeste). Só a conta dele (j.testador); clã, ouro, itens, baús e recrutas ficam.
// André 2026-12-03 ("quero jogar agora como se fosse um jogador normal, sem esses botões"; remoção aprovada): nivel e missoes
// desligados (Teste de nível, Skills −1/+1, Zerar skills, Voltar/Zerar missões somem e o servidor recusa). O código fica.
export const CONTA_TESTE = { aliados: true, nivel: false, paginas: false, devolver: '2026-11-11', missoes: false, verClas: true, cidadeJa: true }; // cidadeJa: a cidade do André constrói na hora (André 2026-12-19: "liga Instant Construction pra mim... quando eu quiser jogar normal eu desfaço"), só com o material entregue; false = tempo normal (shared/cidade.js obrasJa). verClas: "Ver clãs" (André 2026-12-01, shared/cla.js verClasBot)
// Devolução do bug da fornalha (André 2026-11-30, PR #1073: tirar mais de 50 da fornalha virava 1): só a conta dele (Yukmei),
// uma vez por marca `v`. Vai para a mochila; o que não couber fica guardado e entra na próxima vez que ele entrar no jogo.
// André 2026-12-03 ("não é pra acontecer isso de novo, caso eu resete"): desligada (v null). A marca ficava no progresso e o
// reset total apagou, então ele ganhou tudo de novo. Os itens que já entraram ficam com ele.
export const DEVOLVER_FORNALHA = { v: null, itens: { barra_ferro: 80, lenha: 200, carvao: 150 } };
// Castelo e forja de volta (André 2026-12-01, foi dormir: "põe o castelo de volta... e a fornalha também... do jeito que tava antes"):
// só a conta dele, uma vez por marca `v`. Se o salão ou a forja da base estiverem na mochila, voltam para o lugar onde estavam
// (salaoP/forjaP continuam guardados) e o item sai da mochila. Os móveis nunca saíram do lugar, então ficam dentro do castelo de novo.
// Mudar a base de graça e sem espera (André 2026-12-09: "reseta pra eu poder mover minha base e free só hoje"): só a conta dele (j.testador),
// só até `ate` (fim do dia 09/12 em Brasília). Não gasta a mudança grátis nem o cofre; depois do prazo tudo volta ao normal.
export const MUDAR_BASE_LIVRE = { ate: Date.UTC(2026, 11, 10, 2, 59, 59) };
export const RESTAURAR_BASE = { v: null }; // desligada (André 2026-12-03: entrega única não volta depois de reset)
// presentes únicos da conta de teste (Pó de rastreio, André 2026-11-22): desligados pelo mesmo motivo (André 2026-12-03)
export const PRESENTE_TESTE = { rastreio: false };
// Passes para testar as dungeons (André 2026-12-14: "me dá 50 passes de cada, porque aí eu posso testar à vontade as
// dungeons"): só a conta dele (j.testador), uma vez por marca `v`: n de cada passe das 6 dungeons. Vai para a mochila;
// o que não couber entra na próxima vez que ele entrar. v null desliga (os que já entraram ficam com ele).
// André 2026-12-14 18:50 ("era só uma vez"): o presente vinha de novo a cada entrada (a marca não era salva). Desligado (v null) e
// a marca agora é salva (progresso.js presPasses). Os passes que ele já ganhou ficam com ele (pediu para não tirar).
export const PRESENTE_PASSES = { v: null, n: 50 };
// st: o que a peça soma no herói (vida, mana, defesa, critico, danoFisico, danoMagico), por raridade
// André 2026-11-17: um atributo a mais por peça (capacete e botas: dano crítico em número; arma: chance de crítico;
// capa: regeneração de mana; colar: dano %). Sobe com raridade e reforço (danoCritico sobe como o crítico, bonusCritico).
export const ITENS = {
  // Uma linha só de armadura (serve para espada e magia). Comum é de couro; do Raro em diante, placas de aço.
  peitoral: { nome: 'Peitoral', lugar: 'corpo', st: { defesa: [4, 7, 10, 14, 20], vida: [10, 15, 22, 32, 46], mana: [4, 7, 10, 14, 20] } },
  chapeu: { nome: 'Capacete', lugar: 'cabeca', st: { defesa: [2, 3, 4, 6, 8], vida: [4, 7, 10, 14, 20], danoCritico: [2, 4, 6, 9, 12] } }, // a chave antiga 'chapeu' continua: contas antigas não perdem a peça
  short: { nome: 'Short', lugar: 'pernas', st: { defesa: [1, 2, 3, 4, 6], vida: [4, 7, 10, 14, 20], mana: [4, 6, 9, 13, 18] } }, // mais leve que a calça: menos defesa, mais mana
  calca: { nome: 'Calça', lugar: 'pernas', st: { defesa: [2, 3, 4, 6, 8], vida: [6, 9, 13, 19, 27], mana: [3, 5, 7, 10, 14] } },
  capa: { nome: 'Capa', lugar: 'capa', st: { defesa: [1, 2, 2, 3, 5], mana: [7, 10, 14, 21, 30], regenManaK: [0.01, 0.015, 0.02, 0.03, 0.04] } },
  botas: { nome: 'Botas', lugar: 'pes', st: { defesa: [2, 3, 4, 6, 8], vida: [6, 9, 13, 19, 27], danoCritico: [2, 4, 6, 9, 12] } },
  colar: { nome: 'Colar de Estrela', lugar: 'acessorio', st: { vida: [15, 22, 30, 42, 60], defesa: [1, 2, 3, 4, 6], danoK: [0.003, 0.005, 0.007, 0.01, 0.013] } },
  espada: { nome: 'Espada', lugar: 'espada', st: { danoFisico: [3, 5, 7, 10, 14], critico: [0.002, 0.003, 0.004, 0.006, 0.008] } },
  cajado: { nome: 'Cajado', lugar: 'cajado', st: { danoMagico: [3, 5, 7, 10, 14], critico: [0.002, 0.003, 0.004, 0.006, 0.008] } },
  pocao: { nome: 'Poção de vida', pilha: 20, usar: { vida: 0.35 }, preco: 20, venda: 5, desc: 'Recupera 35% da vida.' },
  pocao_mana: { nome: 'Poção de mana', pilha: 20, usar: { mana: 0.4 }, preco: 24, venda: 6, desc: 'Recupera 40% da mana.' },
  // Loja da Arena (André 2026-11-30): só saem de lá (LOJA_PVP). xp2: segundos de XP em dobro dos monstros (usar várias soma o
  // tempo, até LOJA_PVP_REGRAS.xp2Max); vigorPct: fração do vigor máximo; moral: dada a um recruta no menu do clã (shared/cla.js).
  pocao_xp: { nome: 'Poção de XP', pilha: 20, usar: { xp2: 3600 }, venda: 1, desc: 'XP em dobro dos monstros por 1 hora. Usar mais de uma soma o tempo.' },
  pocao_vigor: { nome: 'Poção de vigor', pilha: 20, usar: { vigorPct: 0.5 }, venda: 1, desc: 'Recupera metade do vigor máximo.' },
  pocao_moral: { nome: 'Poção de moral', pilha: 20, moral: 30, venda: 1, desc: 'Não dá mais moral (a moral zera à meia-noite, 2026-12-02). Pode vender.' },
  // Pergaminho de proteção (André 2026-11-30: "chance de reforço sem perder... vai criar um item novo? pode ser"): marcado na
  // janela do reforço, se a tentativa falhar e a peça fosse voltar um +, ele se gasta e a peça fica onde estava. Sem perda, não gasta.
  protecao_reforco: { nome: 'Pergaminho de proteção', mat: true, pilha: 20, venda: 1, desc: 'No reforço: se falhar, a peça não volta. Só se gasta quando salva a peça.' },
  tomo: { nome: 'Tomo', pilha: 20, desc: 'Sobe a skill do nível anterior para o deste Tomo quando a barra de usos dela estiver cheia.' },
  // materiais (Parte 3: profissões). mat = não se usa, serve para criar coisas (RECEITAS) ou vender
  minerio_ferro: { nome: 'Minério de ferro', mat: true, pilha: 50, venda: 2, desc: 'Sai dos veios de ferro. Na forja, 3 viram uma barra.' },
  minerio_cobre: { nome: 'Minério de cobre', mat: true, pilha: 50, venda: 2, desc: 'Sai dos veios de cobre. Na forja, 3 viram uma barra.' },
  cristal: { nome: 'Cristal arcano', mat: true, pilha: 50, venda: 8, desc: 'Cristal que guarda magia. Sai dos veios de cristal (e, às vezes, dos de ferro e cobre).' },
  lenha: { nome: 'Lenha', mat: true, pilha: 50, venda: 1, desc: 'Madeira cortada das árvores. Alimenta a forja e vira cabo e cajado.' },
  barra_ferro: { nome: 'Barra de ferro', mat: true, pilha: 50, venda: 8, desc: 'Ferro fundido na forja. Vira lâmina de espada.' },
  barra_cobre: { nome: 'Barra de cobre', mat: true, pilha: 50, venda: 8, desc: 'Cobre fundido na forja. Vira joia e ponteira de cajado.' },
  pedra: { nome: 'Pedra', mat: true, pilha: 50, venda: 1, desc: 'Pedra comum. Sai dos veios de pedra (e, às vezes, junto quando você minera outro veio). Serve para construir e para afiar ferramentas.' },
  carvao: { nome: 'Carvão', mat: true, pilha: 50, venda: 2, desc: 'Lenha queimada na forja. Misturado ao ferro, vira aço.' },
  barra_aco: { nome: 'Barra de aço', mat: true, pilha: 50, venda: 20, desc: 'Ferro com carvão, mais duro que o ferro. Vira armadura e lâmina melhores.' },
  // Fragmentos de Alma (André 2026-11-22: "só ganha matando geadas pra fazer upgrade do clã"): cai 1 de quem é da outra
  // raça quando você (ou um recruta seu) derruba. A Chama precisa de Alma Geada; a Geada, de Alma Chama (CLA.niveis)
  alma_geada: { nome: 'Fragmento de Alma Geada', mat: true, pilha: 999, venda: 0, cor: '#7fd3ff', desc: 'Só cai de quem é da Geada. A Chama usa para melhorar o clã.' },
  alma_chama: { nome: 'Fragmento de Alma Chama', mat: true, pilha: 999, venda: 0, cor: '#ff8a4a', desc: 'Só cai de quem é da Chama. A Geada usa para melhorar o clã.' },
  couro: { nome: 'Couro', mat: true, pilha: 50, venda: 3, desc: 'Couro grosso dos Puglins. O alfaiate faz botas e reforços.' },
  tecido: { nome: 'Tecido', mat: true, pilha: 50, venda: 3, desc: 'Pano encantado que os Imps carregam. O alfaiate faz calças, shorts e capas. Também vai na camisa, nas botas e no colar, e para evoluir e reforçar o que não é arma.' },
  // dungeon da montanha (2026-11-06): o fragmento cai dos monstros; o Gaspar junta e faz o passe que abre o selo
  fragmento: { nome: 'Fragmento rúnico', mat: true, pilha: 50, venda: 4, desc: 'Lasca de pedra com uma runa apagada. Os monstros carregam sem saber. O Gaspar, na boca da caverna da montanha, faz passes com ela.' },
  // carne (2026-11-07): cai dos bichos (Puglin, Lobo, Maw) e vai para o fogão
  carne: { nome: 'Carne crua', mat: true, pilha: 50, venda: 2, desc: 'Carne de caça. No fogão vira carne assada ou ensopado.' },
  // pratos do fogão (Cozinheiro): comer recupera vida/mana; André 2026-11-24: comida não dá mais vigor (excesso com os recrutas)
  // e dá buff (buff.b: dano/defesa = fração a mais, critico = chance somada, regenMana = fração a mais; buff.dur em s).
  // Um buff por vez (comer outro troca), morrer tira. Tabela aprovada pelo André em 2026-11-24; sem recarga nem limite por enquanto (André 2026-11-07)
  carne_assada: { nome: 'Carne assada', pilha: 20, comida: true, usar: { vida: 0.25 }, venda: 6, buff: { b: { dano: 0.05 }, dur: 600 }, desc: 'Recupera 25% da vida. Buff: +5% de dano por 10 min.' },
  sopa_legumes: { nome: 'Sopa de legumes', pilha: 20, comida: true, usar: { vida: 0.3 }, venda: 8, buff: { b: { defesa: 0.1 }, dur: 600 }, desc: 'Recupera 30% da vida. Buff: +10% de defesa por 10 min.' },
  pao_milho: { nome: 'Pão de milho', pilha: 20, comida: true, usar: { mana: 0.3 }, venda: 8, buff: { b: { regenMana: 0.2 }, dur: 600 }, desc: 'Recupera 30% da mana. Buff: +20% na volta da mana por 10 min.' },
  ensopado: { nome: 'Ensopado de carne', pilha: 20, comida: true, usar: { vida: 0.5 }, venda: 14, buff: { b: { dano: 0.08, defesa: 0.05 }, dur: 900 }, desc: 'Recupera 50% da vida. Buff: +8% de dano e +5% de defesa por 15 min.' },
  torta_abobora: { nome: 'Torta de abóbora', pilha: 20, comida: true, usar: { vida: 0.4, mana: 0.4 }, venda: 22, buff: { b: { critico: 0.03, dano: 0.05 }, dur: 1200 }, desc: 'Recupera 40% da vida e 40% da mana. Buff: +3% de crítico e +5% de dano por 20 min.' },
  catalisador_memoria: { nome: 'Catalisador da Memória', mat: true, pilha: 1, venda: 1, desc: 'Feito pela Mirela com obsidiana, ervas e cristal de Aurora. Devolve a memória a quem a Névoa comeu. Só serve uma vez.' },
  // Dungeons de Aethra (André 2026-12-03): selo partido vai nos passes da D2 para cima; as relíquias saem do baú do chefe
  // e ficam presas no herói (prog.rel, não vão para a mochila: não vende, não troca, não vai pro baú). Cada uma é um
  // catalisador perfeito: evoluir para aquela raridade sem chance de falha.
  selo_partido: { nome: 'Selo partido', mat: true, pilha: 50, venda: 30, desc: 'Pedaço de um selo antigo. Cai de chefes e bosses de mundo. Vai nos passes das dungeons mais fundas.' },
  reliquia_epica: { nome: 'Relíquia Épica', pilha: 1, rel: 2, desc: 'Catalisador perfeito: evolui uma peça para Épico sem chance de falha. Presa ao herói.' },
  reliquia_lendaria: { nome: 'Relíquia Lendária', pilha: 1, rel: 3, desc: 'Catalisador perfeito: evolui uma peça para Lendário sem chance de falha. Presa ao herói.' },
  reliquia_mitica: { nome: 'Relíquia Mítica', pilha: 1, rel: 4, desc: 'Catalisador perfeito: evolui uma peça para Mítico sem chance de falha. Presa ao herói.' },
  passe_caverna: { nome: 'Passe da Caverna', mat: true, pilha: 20, venda: 10, desc: 'Abre o selo da Caverna da Montanha uma vez. Use na porta (o botão aparece quando você chega perto).' },
  // Dungeons de Aethra, fase 2 (André 2026-12-03): um passe por gruta. O selo da gruta faz o passe na hora com o material
  // (quem tem o material não precisa voltar ao Gaspar); só o líder do time paga.
  passe_velados: { nome: 'Passe da Toca dos Velados', mat: true, pilha: 20, venda: 40, desc: 'Abre o selo da Gruta da Serra do Norte (Toca dos Velados) uma vez. 40 fragmentos, 3 Selos partidos e 6 barras de aço: faça o passe numa bancada de trabalho.' },
  passe_rio: { nome: 'Passe do Rio Subterrâneo', mat: true, pilha: 20, venda: 55, desc: 'Abre o selo da Gruta dos Juncos (Rio Subterrâneo) uma vez. 55 fragmentos, 5 Selos partidos, 9 barras de aço e 12 couros: faça o passe numa bancada de trabalho.' },
  passe_cristal: { nome: 'Passe do Coração de Cristal', mat: true, pilha: 20, venda: 75, desc: 'Abre o selo da Gruta da Ilha (Coração de Cristal) uma vez. 75 fragmentos, 8 Selos partidos, 12 cristais e 6 barras de aço: faça o passe numa bancada de trabalho.' },
  passe_forja: { nome: 'Passe da Forja Afundada', mat: true, pilha: 20, venda: 95, desc: 'Abre o selo da Gruta de Aurora (Forja Afundada) uma vez. 95 fragmentos, 11 Selos partidos e 18 cristais: faça o passe numa bancada de trabalho.' },
  passe_vesper: { nome: 'Passe do Santuário de Vesper', mat: true, pilha: 20, venda: 120, desc: 'Abre o selo da Gruta da Névoa (Santuário de Vesper) uma vez. 120 fragmentos, 15 Selos partidos e 24 cristais: faça o passe numa bancada de trabalho.' },
  // pescaria (igual ao Quimera, André 2026-11-08): peixes crus (comer recupera um pouco; preço e vigor do Quimera) e o peixe assado do fogão
  lambari: { nome: 'Lambari', pilha: 99, comida: true, peixe: true, usar: { vida: 0.06 }, venda: 3, desc: 'Peixinho de rio e lago. Asse dois no fogão.' },
  tilapia: { nome: 'Tilápia', pilha: 99, comida: true, peixe: true, usar: { vida: 0.1 }, venda: 6, desc: 'Peixe de lago e rio. Vale umas moedas.' },
  traira: { nome: 'Traíra', pilha: 99, comida: true, peixe: true, usar: { vida: 0.14 }, venda: 11, desc: 'Peixe bravo de água doce. Briga muito na linha!' },
  sardinha: { nome: 'Sardinha', pilha: 99, comida: true, peixe: true, usar: { vida: 0.06 }, venda: 3, desc: 'Peixinho do mar.' },
  robalo: { nome: 'Robalo', pilha: 99, comida: true, peixe: true, usar: { vida: 0.14 }, venda: 9, desc: 'Peixe do mar. Ótimo pra moqueca.' },
  garoupa: { nome: 'Garoupa', pilha: 99, comida: true, peixe: true, usar: { vida: 0.2 }, venda: 18, desc: 'Peixe grande do mar. Vale bem.' },
  atum: { nome: 'Atum', pilha: 99, comida: true, peixe: true, usar: { vida: 0.28 }, venda: 30, buff: { b: { critico: 0.02 }, dur: 300 }, desc: 'Peixe enorme do mar aberto. Raro! Buff: +2% de crítico por 5 min.' },
  dourado: { nome: 'Peixe-Dourado', pilha: 99, comida: true, peixe: true, usar: { vida: 0.6 }, venda: 160, buff: { b: { critico: 0.05, dano: 0.1 }, dur: 900 }, desc: 'Lendário! Só nas águas em volta da ilha. Vale uma fortuna. Buff: +5% de crítico e +10% de dano por 15 min.' },
  peixe_assado: { nome: 'Peixe assado', pilha: 20, comida: true, usar: { vida: 0.3 }, venda: 7, buff: { b: { critico: 0.02 }, dur: 600 }, desc: 'Recupera 30% da vida. Buff: +2% de crítico por 10 min.' },
};
// Recarga das poções (André 2026-11-06): segundos entre uma poção e outra do mesmo tipo (vida e mana contam separado).
export const POCAO_RECARGA = 10;
// André 2026-11-16 (estudo da economia): a Rosa pagava 20 e 80 por Comum e Rara (vindas dos monstros); agora 6 e 25.
// Épico para cima só sai criando e fica igual. O conserto não usa mais esta tabela (MORTE.consertoTabela).
export const VENDA_EQUIP = [6, 25, 250, 700, 2000]; // quanto a loja paga por raridade
// itens das peças de Lore (LORE.pecas): lore_<id>, um por lugar da mochila, sem atributo; vende pelo preço de peça Comum
for (const [id, [nome, lugar]] of Object.entries(LORE.pecas)) {
  ITENS['lore_' + id] = { nome, lore: lugar, pilha: 1, venda: VENDA_EQUIP[0], desc: `Roupa de Lore (${LORE.nomeLugar[lugar].split(' · ')[1]}), repetida: venda, troque ou use para registrar no álbum de Lore se ainda não tiver.` };
}
// Penalidade de morte (André 2026-11-05): quem cai perde `ouro` do ouro que carrega e cada peça equipada perde `desgaste`
// de durabilidade (de durMax). Peça com 0 fica Quebrada: continua no corpo, mas não dá bônus (nem conta para o conjunto)
// até o Tomás consertar. Conserto: o que falta da durabilidade x VENDA_EQUIP da raridade x `conserto` (em ouro).
// consertoTabela (André 2026-11-16, estudo da economia): ouro da peça inteira por raridade, no lugar de VENDA_EQUIP x conserto
// (conserto 0.3 fica para quem não tiver a tabela)
// André 2026-11-18 (conselho, opção 2): a morte não tira mais ouro ("pode até remover e deixar só a perda de xp, porém
// aumentar mais ainda o custo de reparo"): ouro 0 (era 0.1) e consertoTabela em dobro (era 50 / 400 / 2000 / 8000 / 30000)
export const MORTE = { ouro: 0, desgaste: 10, durMax: 100, conserto: 0.3, xp: 0.05, consertoTabela: [100, 800, 4000, 16000, 60000] }; // André 2026-11-17: "pesar no bolso" (era 30 / 120 / 450 / 1500 / 4500) // xp (André 2026-11-11): perde 5% do XP que já tem no nível atual (nunca cai de nível)
// Reforço de equipamento (igual ao Quimera, André 2026-11-07): toque na peça e em "Reforçar". Cada tentativa custa ouro e
// pode falhar. Números do Quimera (index.html: Sh = chance, Th = custo, Rh = bônus, mgGNeed = atributo):
// - max: até onde cada raridade vai, igual ao Quimera (André 2026-11-07: "faz igual Quimera"): Comum não reforça,
//   Rara +10, Épica +20, Lendária +30, Mítica +40. Antes era +5/+10/+15/+20; só subiu, nenhuma peça perde reforço.
// - chance[e]: % de sair de +e para +e+1. custo: round((base + porRaridade x raridade) x sobe^e) de ouro.
// - falhou: volta 1 (+e-1), mas nunca abaixo do último múltiplo de `seguro` (+5, +10...: de +5 falhando continua +5).
// - bônus: cada + soma `bonus` (40%) dos números da peça; o crítico soma `bonusCritico` (20%).
// - atributo: de +3 em diante precisa de porNivel x (nível do reforço) de Força (espada), Inteligência (cajado) ou da
//   maior das duas (armadura e acessório). `tempo`: segundos da barrinha da janela.
// Dano da arma em % (André 2026-11-28, "a arma, em vez de dar stats... devia dar percentual de dano... com 0 int, a arma não
// vai fazer diferença; se eu colocar uns pontos de int e uma arma incrível, o combo é que vai fazer tudo ficar forte"):
// dano = 10 x nível x (1 + bônus do atributo x (1 + % da arma)). Bônus do atributo (Força com espada, Int com cajado): atr por
// ponto até atrAte, depois atrDepois por ponto (freia quem põe tudo num atributo só). % da arma: pct pela raridade + reforco por +.
// Vale para todos (jogador, bots, recrutas). Os números de dano da espada/cajado em ITENS ficam (o combate de teste do robô usa).
export const DANO_ARMA = { pct: [0, 0.1, 0.4, 0.8, 1.2], reforco: 0.03, atr: 0.06, atrAte: 60, atrDepois: 0.01 };
export const REFORCO = {
  max: [0, 10, 20, 30, 40],
  chance: [100, 80, 75, 70, 66, 62, 59, 56, 53, 50, 48, 46, 44, 42, 40, 38, 36, 34, 32, 30, 29, 28, 27, 26, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25],
  custo: { base: 10, porRaridade: 12, sobe: 1.07 },
  seguro: 5, bonus: 0.4, bonusCritico: 0.2,
  atributo: { livre: 2, porNivel: 10 },
  tempo: 1.6,
  // André 2026-11-09: peça que não é arma também gasta Tecido dos Imps a cada tentativa, além do ouro:
  // 1 até o +10, 2 até o +20, 3 até o +30, 4 até o +40 (porFaixa: de quantos em quantos + sobe 1).
  material: { k: 'tecido', porFaixa: 10 },
};
export const VENDA_TOMO = 15; // x nível do Tomo (André 2026-11-16: era 30)
export const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
// Bônus de conjunto (Set de Bruxa): peças da mesma raridade ou melhor (a Arma conta se a espada ou o cajado for)
// DESLIGADO (André 2026-11-17, remoção aprovada): não soma mais no herói; vale só o CONJUNTO_CRITICO. Fica aqui para voltar.
// 2 peças: vida e mana; 3: dano (e defesa); 6: crítico, área das skills e regeneração de mana. Vale o melhor de cada.
export const CONJUNTO = [
  null,
  { 2: { mana: 10 }, 3: { danoK: 0.05 }, 6: { critico: 0.02, regenManaK: 0.25 } },
  { 2: { vida: 20, mana: 20 }, 3: { danoK: 0.12 }, 6: { critico: 0.04, areaK: 0.15, regenManaK: 0.4 } },
  { 2: { vida: 40, mana: 35 }, 3: { danoK: 0.2, defesa: 15 }, 6: { critico: 0.06, areaK: 0.25, regenManaK: 0.55 } },
  { 2: { vida: 70, mana: 60 }, 3: { danoK: 0.3, defesa: 30 }, 6: { critico: 0.08, areaK: 0.35, regenManaK: 0.7 } },
];
// Conjunto (André 2026-11-17, no lugar do CONJUNTO antigo): 2, 4 e 6 peças da mesma raridade (ou melhor). Só a
// raridade conta (o reforço não aumenta). Cada nível SOMA com o anterior; em cada nível vale a melhor raridade que tem
// as peças. danoCritico = número somado no golpe crítico. André: "total 10% de crítico e 20% de dano" no Mítico, com
// vida e mana (o guerreiro precisa de mana para as skills sem gastar tanto ponto em Inteligência).
export const CONJUNTO_CRITICO = [
  null,
  { 2: { vida: 15, mana: 15 }, 4: { critico: 0.015, danoK: 0.03, danoCritico: 5 }, 6: { critico: 0.015, danoK: 0.03, danoCritico: 10 } },
  { 2: { vida: 25, mana: 25 }, 4: { critico: 0.025, danoK: 0.05, danoCritico: 8 }, 6: { critico: 0.025, danoK: 0.05, danoCritico: 15 } },
  { 2: { vida: 35, mana: 35 }, 4: { critico: 0.035, danoK: 0.07, danoCritico: 12 }, 6: { critico: 0.035, danoK: 0.07, danoCritico: 22 } },
  { 2: { vida: 50, mana: 50 }, 4: { critico: 0.05, danoK: 0.1, danoCritico: 18 }, 6: { critico: 0.05, danoK: 0.1, danoCritico: 30 } },
];
// Loja da Rosa (a comerciante): poções e só as peças Comum (Rara em diante: leilão ou upgrade)
// André 2026-11-16 (estudo da economia: tudo custava menos que poucos minutos de caça): poção 15 e 18 viram
// preco + porNivel x nível de quem compra (precoLoja); peça Comum 60 -> 150 e Rara 240 -> 900.
export const LOJA = [
  { k: 'pocao', preco: 20, porNivel: 2 }, { k: 'pocao_mana', preco: 24, porNivel: 2.4 },
  ...['chapeu', 'peitoral', 'calca', 'short', 'botas', 'capa', 'colar', 'espada', 'cajado'].flatMap((k) => [{ k, r: 0, preco: 150 }]),
  // André 2026-11-22 (remoção aprovada): NPC só vende equipamento Comum; Rara em diante vem de outro jogador (leilão) ou de upgrade.
];
// preço de um item da loja para quem está no nível nv (antes do desconto do Mercador)
export const precoLoja = (o, nv = 1) => Math.round((o?.preco || 0) + (o?.porNivel || 0) * Math.max(1, nv | 0));
// Economia (André 2026-11-16, estudo em claude.ai/artifact/UWEQY9d7iWXwipr7pdXYKd): ouroMonstro = parte do ouro de base
// dos monstros (DROPS) que cai (era tudo); o resto da proposta está nos próprios números (NIVEL_INIMIGO.ouro,
// VENDA_EQUIP, VENDA_TOMO, LOJA, MORTE.consertoTabela, RESET_BUILD, PAGINA_PRECO, PACK_REGRAS.k e areas.forte).
// André 2026-11-17 (remoção aprovada: "Mob não dropa mais Gold... se você quiser fazer Gold, é vendendo os equipamentos,
// fazendo pack"): ouroMonstro 0.6 -> 0 e ouroBoss 0 (boss de mundo também). semente: as sementes da Rosa custam
// semente x PLANTAS/ARVORES_PLANTIO.semente ("tá muito barato").
export const ECONOMIA = { ouroMonstro: 0, ouroBoss: 0, semente: 2.5 };
export const LOJA_DISTANCIA = 4; // metros da Rosa para comprar e vender
export const LOJA_MAX = 999; // compra várias de uma vez (André 2026-11-07): até quantas por toque em Comprar
// Troca entre jogadores (como no Quimera, André 2026-11-04): pedir perto, cada um põe itens e ouro, tranca a oferta
// (cadeado) e, com as duas trancadas, os dois confirmam. Qualquer mudança destranca as duas. Quem decide é o servidor.
export const TROCA = { perto: 6, longe: 14, maxItens: 12, pedido: 30, entrePedidos: 3 }; // metros, metros, itens, s, s
// Duelo (André 2026-11-17: "opção pra chamar duelo tanto contra Dario e Cecília qt contra jogadores"), shared/duelo.js.
// perto: m para chamar; pedido: s para aceitar; contagem: 3, 2, 1; raio: círculo (sair = perde); fim: fração da vida que
// encerra (ninguém morre); sem limite de tempo (André 2026-11-17); travar: atordoar/congelar vale essa fração do tempo (igual chefe).
// npc: vontade da Cecília e do Dario (base + por ponto de amizade; menos cansado, de noite). humor: s que o sim/não vale.
export const DUELO = { perto: 6, pedido: 15, entrePedidos: 4, contagem: 3, raio: 20, fim: 0.1, travar: 0.5,
  npc: { base: 0.65, porAmizade: 0.03, cansada: 0.45, noite: 0.2, min: 0.05, max: 0.95, humor: 90 } };
// Arena PvP (André 2026-11-21; 4x4 desde 2026-11-22: "agora o 3x3 pode virar 4x4"; 5x5 + X1 desde 2026-12-15; times livres Sol x Lua, Geada e Chama
// misturados, desde 2026-11-30), shared/arena.js. "o 3x3 dura 5 mins, o time que matar mais nesse tempo
// vence, no final abre uma janela com a qtd de kills e quem venceu". Entra pelo menu do topo (botão PvP); o Battle Royale
// fica "em breve". Para testar sozinho, os NPCs completam os times (Cecília, Dario e os aventureiros na Chama; Kira, Rufo e
// Lis na Geada). Ninguém morre de verdade: quem cai levanta na base do time em renascer s, sem perder XP nem desgastar.
// espera: s na fila antes de completar com NPCs (PVP.time * 2 pessoas de verdade começam na hora); contagem: s antes de valer;
// duracao: s da partida; borda: m além do raio da arena que o servidor ainda aceita antes de puxar de volta.
// moeda: Insígnias da Arena (prog.pvp.pts), ganhas no fim da partida (vitória, derrota, empate e cada abate, com teto).
// minimo: quem ficou menos que isso da partida (s) não ganha nada (entrou e saiu). Valores para teste: o André ajusta.
export const PVP = {
  // time: 4 -> 5 (André 2026-12-15: "transforma em 5x5 q aí posso ir com o meu clã inteiro": líder + 4 recrutas = 5)
  arena: ARENA_PVP, time: 5, espera: 15, contagem: 5, duracao: 300, renascer: 5, borda: 1.5, base: 45, // base: 15 -> 45 com a arena 3x maior (2026-11-30)
  // Modos da fila (André 2026-12-15: "e cria um X1 tb"). Cada modo tem a sua fila; a arena é uma só, então uma partida por
  // vez (a fila que ficou pronta primeiro). O que o modo não diz vem de cima. X1: um contra um, faltando gente um bot
  // completa; bases mais perto (o duelo não vira corrida pela arena) e 3 minutos.
  modos: {
    '5x5': { nome: 'Arena 5x5' },
    // André 2026-12-15 ("tipo duelo mesmo... melhor de 3... sempre com contagem de uma para outra... um espaço sem
    // obstáculos"): arena própria (ARENA_X1, plana e limpa), melhor de rounds; cada round acaba na 1ª derrubada, volta
    // todo mundo para a base com vida e mana cheias e conta de novo. duracao: teto de cada round (sem derrubada, vence
    // quem tirou mais vida, em fração; igual = round empatado e joga de novo). moeda: vitória, derrota com 1 round, 2 a 0.
    x1: { nome: 'X1', time: 1, arena: ARENA_X1, base: 10, rounds: 3, duracao: 120, entreRounds: 3,
      moeda: { vitoria: 30, derrota1: 12, derrota: 6 } },
  },
  modoPadrao: '5x5',
  nomeMoeda: 'Insígnias da Arena',
  moeda: { vitoria: 30, derrota: 12, empate: 20, abate: 2, abateMax: 20, minimo: 60 },
  // André 2026-11-30: "em vez de ser Geada contra Chama... posso pegar Geada no meu time só nessa situação". Na arena os
  // dois lados não são raças: Sol (oeste) e Lua (leste), cada um com Geada e Chama misturados (shared/arena.js comecarPvp).
  // Fora da arena tudo continua Geada x Chama.
  times: { sol: { nome: 'Sol', cor: 'ffc04a' }, lua: { nome: 'Lua', cor: 'b49cff' } },
  // os clãs de cada raça (referência). Desde 2026-11-22 (André: "se eu estiver em time vai meu time, se não vai sorteio entre
  // os bots") quem completa os times é sorteado; desde 2026-11-30 entre TODOS os bots, das duas raças (shared/arena.js comecarPvp)
  npcs: { chama: ['cecilia', 'dario', 'lia', 'leandro', 'renata', 'romulo', 'moana', 'caetano'], geada: ['kira', 'rufo', 'lis', 'gael', 'kael', 'varek', 'ulric', 'sigrun', 'thorvald'] },
  travar: 0.5, // atordoar/congelar de jogador em jogador vale essa fração do tempo (igual ao duelo)
};
// Loja da Arena (André 2026-11-21: "moeda específica que vai ter item exclusivo de uma loja", "loja pontos fixa"): preço
// fixo em Insígnias. Exclusivos por enquanto são títulos (só saem daqui); os itens de visual (capa, estandarte, montaria)
// entram quando tiverem modelo. k: item da mochila (n por compra) ou t: título.
export const LOJA_PVP = [
  { id: 'pocao5', k: 'pocao', n: 5, preco: 15 },
  { id: 'mana5', k: 'pocao_mana', n: 5, preco: 15 },
  { id: 'tit_lamina', t: 'arena_lamina', preco: 150 },
  { id: 'tit_muralha', t: 'arena_muralha', preco: 150 },
  { id: 'tit_lenda', t: 'arena_lenda', preco: 600 },
  // André 2026-11-30 (loja nova; preços para ajustar). dia = quantas a mesma conta compra por dia (dia de Brasília); sem dia = à vontade.
  // Uma partida dá 12 a 50 Insígnias (PVP.moeda): ~25 por partida, ~200 por hora de arena.
  { id: 'xp2', k: 'pocao_xp', n: 1, preco: 300, dia: 1 },
  { id: 'vigor', k: 'pocao_vigor', n: 1, preco: 120, dia: 2 },
  // { id: 'moral', k: 'pocao_moral', n: 1, preco: 100, dia: 2 }, // remoção aprovada (André 2026-12-02: "não quero nada dando moral"): a moral do dia não se recupera
  { id: 'runa_rara', k: 'runa_rara', n: 1, preco: 100 }, // Raro, não Épico (André: "a pessoa vai ter que juntar os raros" no Alquimista)
  { id: 'selo_raro', k: 'selo_raro', n: 1, preco: 100 },
  { id: 'tecido10', k: 'tecido', n: 10, preco: 30 },
  { id: 'protecao', k: 'protecao_reforco', n: 1, preco: 150 },
];
// Tomos do dia (André 2026-11-30: "a cada dia na loja aparecer um tomo... aleatório... tipo fica fazendo sorteio"): o mesmo
// sorteio para todo mundo no dia de Brasília (shared/arena.js tomosDoDia). n tomos (skill e nível VI a X sorteados), preço
// porNivel x nível do Tomo, dia = quantos de cada a conta compra no dia. xp2Max: teto do tempo somado da Poção de XP (s).
export const LOJA_PVP_REGRAS = { tomos: 3, porNivel: 35, tomoDia: 1, fuso: -3, xp2Max: 24 * 3600 };
// Amigos e time (André 2026-11-05): até 20 amigos na conta; o time junta até 5 amigos da mesma sala.
// XP e drop dos monstros valem para quem do time está a até 'perto' metros do monstro que caiu e lutou há pouco.
export const AMIGOS = { soLideres: true, max: 20, pedido: 30, entrePedidos: 3, buscaMin: 2, buscaMax: 8, entreBuscas: 1, pedidoDias: 14 }; // amigos, s, s; busca por nome (André 2026-11-15): letras, resultados, s; pedido a distância guardado (dias)
// soLideres (André 2026-11-23: "tira os recrutas da minha lista... só posso adicionar líderes de clã, do lado da Chama"):
// dos bots, só o líder de clã bot da mesma raça aparece na lista e na busca e aceita pedido (para aliança). Os recrutas
// continuam obedecendo e no painel do clã; false volta como era.
// combate: só ganha quem lutou (bateu ou apanhou) nos últimos 10 s. bonus: +10% de XP para cada outro do time que ganhou junto
// (2 = +10%, 5 = +40%).
// Chat (André 2026-11-06: "cria um chat geral e um de amigos"; o geral pode ser silenciado no app).
// geral: todo mundo que está online, em qualquer mundo (sala). amigos: só você e seus amigos online.
// max: letras por mensagem; entre: segundos entre duas mensagens; historico: quantas o servidor guarda para quem acabou de entrar.
// pm (André 2026-11-06: "tipo um pm, private msg pra cada amigo"): conversa só entre você e um amigo; historicoPm = quantas
// mensagens privadas o servidor guarda (de todo mundo junto) para quem acabou de entrar.
export const CHAT = { max: 120, entre: 1.2, historico: 40, historicoPm: 300, canais: ['geral', 'amigos', 'pm', 'time', 'local'], respostaTime: 30, local: 30 }; // time (André 2026-11-11): fala com todos do time de uma vez; os NPCs do time respondem no time por respostaTime segundos
// local (André 2026-11-18, Chama x Geada): quem está a até CHAT.local m (as duas raças) lê; balão em cima da cabeça; não fica no histórico
// Reinício programado do servidor (André 2026-11-11: "a cada 5 horas tem um reset, reinicia automaticamente"):
// avisa no chat geral antes (minutos), grava o progresso de todos e reinicia; o systemd liga de novo em segundos.
// Faixa na tela (André 2026-11-12: "um aviso na tela, em cima, meio grande... servidor está reiniciando em 10, 9, 8"; "primeiro
// o servidor reiniciará em um minuto, e depois uma contagem de 10 segundos"): vale para o reinício programado e para o servidor
// novo que chega com o merge. aviso = segundos antes do reinício em que sai "reinicia em 1 minuto"; contagem = a contagem grande.
// Remoção aprovada (Presidente do estúdio, 2026-11-19, plano de lançamento v3; o André passou a ele as autorizações
// até o lançamento): sai o "a cada 5 horas" (horas: 5). Agora o reinício é FIXO às 05h e às 14h de Brasília, dentro das
// janelas em que o servidor novo instala (server/atualizar.js): a cada 5 h um deles cairia às 20h, no horário nobre e na
// hora do lançamento. O pacote do servidor que estiver esperando instala junto com esse reinício (não reinicia duas vezes).
export const REINICIO = { horarios: [5, 14], avisos: [5, 1], aviso: 60, contagem: 10 };
export const TIME = { max: 5, convite: 30, entreConvites: 3, perto: 40, combate: 10, bonus: 0.1, envio: 0.5 }; // pessoas, s, s, metros, s, fração, s
// Time entre líderes de clã (André 2026-11-27: "dar time pros líderes de clã da mesma raça", a filha, o irmão, o Dario):
// cada líder entra com os recrutas dele. max vale para CADA clã (líder + recrutas), clas = quantos clãs cabem num time;
// bonusMax segura o bônus de XP do time no de antes (5 pessoas = +40%), por maior que fique o time. liderBot: o líder
// de clã bot da mesma raça (o Dario) topa quando quem chama lidera um clã, é amigo dele e a base dele não está sendo
// atacada; os recrutas dele vêm junto protegendo (escolta: aparecem no grupo dele, até max - 1)
Object.assign(TIME, { clas: 5, bonusMax: 4, liderBot: true }); // André 2026-11-27: 5 clãs (3 na coluna da esquerda, 2 na da direita)
// André 2026-11-30 ("toda vez que desconecta ou deslogo o time é desfeito... até 5 minutos de retorno, os bichos estão lá
// me esperando"): quem cai, desloga ou fica de fora num reinício do servidor guarda a vaga no time por `ausencia` s. Os
// recrutas e os bots do time dele esperam parados onde estavam (lutam só com o que chegar perto). Voltou a tempo: o time
// está montado. Passou: ele sai do time e cada recruta volta para a última ordem dada (sem ordem: Livre).
// André 2026-12-01: "aumente para 10 minutos... até 10 minutos eles me esperam ali" (300 -> 600)
Object.assign(TIME, { ausencia: 600 });
// André 2026-11-11 ("ninguém ficar protegendo, puxando ninguém"): no time, quem está muito ABAIXO do mais alto que ganhou
// o mesmo monstro ganha menos XP (jogador ou NPC). Até nerfLivre níveis de diferença: normal; depois -nerfPorNivel por nível
// (com 5 de folga e 0,1 por nível: 10 níveis abaixo = metade, 15 ou mais = nada). Ninguém muda de nível, só o XP.
export const TIME_XP = { nerfLivre: 5, nerfPorNivel: 0.1 };
export const fatorXpTime = (meu, maior, T = TIME_XP) => Math.max(0, Math.min(1, 1 - T.nerfPorNivel * ((maior | 0) - (meu | 0) - T.nerfLivre)));
// André 2026-11-24 (opção C): drop cai quando o herói está muito acima do bicho (anti-farm de bicho Nv 1).
// d = nível do herói - nível do bicho. Até livre níveis: chance cheia; depois cai a cada `degrau` níveis
// (6-10 acima: 70%, 11-15: 40%, 16+: 25%). Item valioso (valiosos + peça + Tomo) não cai mais com d > valiosoAte.
// Ouro não muda (já cresce com o nível do bicho). Boss de mundo também (dropBoss, André 2026-11-29): poção comum, peça/catalisador/Mítico/Tomo valiosos; ouro não muda.
export const DROP_NIVEL = { livre: 5, degrau: 5, chances: [1, 0.7, 0.4, 0.25], valiosoAte: 10, valiosos: ['fragmento', 'cristal'] };
// Drops: cada herói que ganhou XP com o monstro tira a sua sorte (vai direto para a mochila dele).
// ouro [mín, máx]; pocao/mana/equip/tomo = chance; raridade = chance de cada raridade da peça (Comum..Mítico)
// mat: materiais para o alfaiate { item: [chance, quantos] }
// André 2026-11-06 (remoção aprovada: "só devia dropar armadura comum e rara; épico, lendário e mítico só craftando"):
// monstro só solta peça Comum ou Rara. Épico, Lendário e Mítico saem só da criação (RARIDADE_CRIAR).
// André 2026-11-27 ("set completo raro em 20-30 min... pode baixar já para todos"): Rara do bicho comum 15% -> 2% da peça
// (1,5% -> 0,2% por bicho) e do líder 40% -> 10% (14% -> 3,5%); chefe segue garantido. Antes: [0.85, 0.15] e [0.6, 0.4].
// André 2026-11-27 ("cortar para todos os jogadores pra 25%"; "os bosses principais... só spawnam de 6 em 6 hrs, eles eu
// acho q pode até deixar garantido"): o chefe e o Warrok que nascem a toda hora no campo de caça (e no covil) dão a peça
// Rara em 25% das vezes, e Comum no resto (raridadeCampo; antes 100% Rara). No robô, 63 das 65 Raras do teste 2 vieram
// deles. Seguem com a Rara garantida (raridade) os que nascem pouco: chefe da história e elite da Guilda (hc), sala da
// caverna e emboscada da Escolta do Clã. O boss de mundo (4 a 6 h) tem o drop dele (dropBoss) e também segue garantido.
const DROP_COMUM = { ouro: [3, 7], pocao: 0.12, mana: 0.1, equip: 0.1, tomo: 0.01, raridade: [0.98, 0.02, 0, 0, 0] };
export const DROPS = {
  // fragmento: material do passe da caverna (2026-11-06), cai de todos os monstros de caça
  puglin: { ...DROP_COMUM, mat: { couro: [0.45, 1], fragmento: [0.08, 1], carne: [0.3, 1] } }, lobo: { ...DROP_COMUM, ouro: [3, 8], mat: { couro: [0.6, 1], fragmento: [0.08, 1], carne: [0.5, 1] } }, imp: { ...DROP_COMUM, ouro: [4, 9], mat: { tecido: [0.45, 1], fragmento: [0.08, 1] } }, sombrio: DROP_COMUM,
  lider: { ouro: [12, 20], pocao: 0.3, mana: 0.25, equip: 0.35, tomo: 0.08, raridade: [0.9, 0.1, 0, 0, 0] },
  chefe: { ouro: [35, 55], pocao: 0.5, mana: 0.4, equip: 1, tomo: 0.3, raridade: [0, 1, 0, 0, 0], raridadeCampo: [0.75, 0.25, 0, 0, 0], mat: { couro: [1, 3], tecido: [1, 3], fragmento: [0.5, 1], selo_partido: [0.25, 1] } },
  golem: { ...DROP_COMUM, ouro: [5, 10], mat: { fragmento: [0.1, 1] } }, golem_pedra: { ...DROP_COMUM, ouro: [5, 10], mat: { fragmento: [0.1, 1] } }, maw: { ...DROP_COMUM, ouro: [5, 11], mat: { couro: [0.6, 1], fragmento: [0.1, 1], carne: [0.4, 1] } },
  golem_lider: { ouro: [45, 70], pocao: 0.6, mana: 0.5, equip: 1, tomo: 0.35, raridade: [0, 1, 0, 0, 0], raridadeCampo: [0.75, 0.25, 0, 0, 0], mat: { couro: [2, 3], tecido: [1, 3], fragmento: [1, 2], selo_partido: [0.25, 1] } }, // como o Warrok (2026-12-14)
  warrok: { ouro: [45, 70], pocao: 0.6, mana: 0.5, equip: 1, tomo: 0.35, raridade: [0, 1, 0, 0, 0], raridadeCampo: [0.75, 0.25, 0, 0, 0], mat: { couro: [2, 3], tecido: [1, 3], fragmento: [1, 2], selo_partido: [0.25, 1] } },
  // selo_partido (André 2026-12-03, Dungeons de Aethra): material dos passes das grutas; Warrok e Imp Chefe 25%, boss de
  // mundo 2 a 3 (Simulacao.dropBoss)
};

// ---------- Bosses de mundo (André 2026-11-11) ----------
// "uns bosses espalhados pelo mundo... que spawnassem de 6 horas, de 4 horas, e dropassem alguma coisa especial, um
// catalisador mítico"; "não ficar todos iguais... skills especiais, não só bater: um pulo com stun ou alguma skill em
// área... bleed" (eram exemplos). Esboço aprovado ("Pode"): /mnt/project-files/bosses-mundo/esboco-bosses-v1.jpg.
// Não são de missão. Cada um mora numa arena limpa (shared/mundo.js ARENAS_BOSS: chão plano, sem árvore) e não sai dela:
// quem foge para fora da arena + `solta` m é largado, e o boss sem ninguém volta para o meio com a vida cheia.
// tipo = o bicho (modelo e golpe comum); vida/dano = vezes o status do bicho nesse nível (statusInimigo); esc = tamanho;
// cor = tinta do modelo; volta = [mín, máx] horas até nascer de novo depois de morrer (sorteado; o horário fica salvo
// no servidor, então reiniciar não faz nascer antes). xp = vezes o XP do bicho. ativo: false = esperando o modelo novo
// (André vê a foto antes de entrar).
// skills (todas avisam antes: marca vermelha no chão por `aviso` s; rolar ou dar dash na hora escapa):
//   k: 'salto' (pula no alvo, círculo r) · 'area' (em volta dele, r) · 'cone' (na frente, alcance e ang) · 'investida'
//   (corre em linha: comp x larg) · 'pocas' (n poças de r que ficam `fica` s machucando) · 'uivo' (r em volta + chama os
//   `invoca`) · 'sumir' (some e aparece atrás do alvo, golpe em r) · 'pedra' (cai no alvo, r) · 'voo' (sobe `aviso` s sem
//   poder ser atingido e cai no alvo, r). dano = vezes o dano do boss; cd = s entre usos (fúria: x COMBATE_BOSS.furiaCd).
//   ef (no herói): atordoa / congela / derruba (s parado, sem agir) · lento { k, dur } · dot { k: 'sangra' | 'veneno' |
//   'queima', dps (fração da vida máxima do herói por s), dur, max (quantas vezes acumula) }.
export const COMBATE_BOSS = { solta: 4, aggro: 14, reset: 4, furia: 0.5, furiaCd: 0.65, furiaDano: 1.15, furiaIntervalo: 0.8, alcance: 2.6, raio: 1.4, primeiraSkill: 4, vidaExtra: 1.2 };
export const BOSSES_MUNDO = {
  brasaferro: { nome: 'Brasaferro', titulo: 'o Golem Ancião', tipo: 'golem', nivel: 28, regiao: 'Terras dos Golens', vida: 15, dano: 1.4, esc: 2.3, cor: 0xff6a1a, volta: [4, 4.5], xp: 25,
    skills: [
      { k: 'salto', nome: 'Salto esmagador', cd: 10, aviso: 1.3, r: 6, dano: 2.0, ef: { atordoa: 1.5 } },
      { k: 'pocas', nome: 'Chão de lava', cd: 15, aviso: 1.1, n: 3, r: 3, fica: 5, dano: 0.6, ef: { dot: { k: 'queima', dps: 0.05, dur: 5, max: 1 } } },
    ],
    drop: { cat: 1, mitico: 0.05 } },
  uivo_rei: { nome: 'Uivo-Rei', titulo: 'o Lobo Cinzento', tipo: 'lobo', nivel: 36, regiao: 'Oeste de Vael', vida: 15, dano: 1.4, esc: 2.4, cor: 0xc8d8f0, volta: [4, 4.5], xp: 25, invoca: ['lobo', 'lobo', 'lobo'],
    skills: [
      { k: 'cone', nome: 'Mordida dilacerante', cd: 7, aviso: 0.9, alcance: 4, ang: 1.3, dano: 1.6, ef: { dot: { k: 'sangra', dps: 0.025, dur: 6, max: 3 } } },
      { k: 'uivo', nome: 'Uivo', cd: 20, aviso: 1.2, r: 12, dano: 0, ef: { lento: { k: 0.3, dur: 5 } } },
    ],
    drop: { cat: 1, mitico: 0.08 } },
  mandibula: { nome: 'Mandíbula Velha', titulo: 'o Devorador', tipo: 'maw', nivel: 42, regiao: 'Norte de Vael', vida: 18, dano: 1.45, esc: 2.0, cor: 0x5a7a3a, volta: [4.5, 5.5], xp: 28,
    skills: [
      { k: 'investida', nome: 'Investida', cd: 11, aviso: 1.2, comp: 14, larg: 3, dano: 1.8, ef: { derruba: 1.2 } },
      { k: 'cone', nome: 'Vômito ácido', cd: 13, aviso: 1.0, alcance: 8, ang: 1.05, dano: 0.8, ef: { dot: { k: 'veneno', dps: 0.04, dur: 6, max: 1 } } },
    ],
    drop: { cat: 2, mitico: 0.10 } },
  chifre_ferro: { nome: 'Chifre-de-Ferro', titulo: 'o Warrok Couraçado', tipo: 'warrok', nivel: 48, regiao: 'Leste de Vael', vida: 10, dano: 1.45, esc: 1.8, cor: 0x8a929c, volta: [4.5, 5.5], xp: 30,
    skills: [
      { k: 'area', nome: 'Giro do machado', cd: 9, aviso: 1.0, r: 5, dano: 1.6, ef: { dot: { k: 'sangra', dps: 0.025, dur: 6, max: 3 } } },
      { k: 'salto', nome: 'Salto de guerra', cd: 13, aviso: 1.3, r: 7, dano: 2.0, ef: { atordoa: 2 } },
    ],
    drop: { cat: 2, mitico: 0.12 } },
  // Chefe da Fenda do Warrok (dungeon da Montanha, André 2026-12-03). dg = é de dungeon: não aparece no mundo, não volta
  // pela hora (cada corrida tem o seu) e o prêmio é o baú (shared/corrida.js), não o drop de boss de mundo.
  gorrak: { nome: 'Gorrak', titulo: 'o Warrok do Trono', tipo: 'warrok', nivel: 22, regiao: 'Fenda do Warrok', vida: 7, dano: 1.3, esc: 1.7, cor: 0x7a5038, volta: [0, 0], xp: 12, dg: 'montanha', invoca: ['golem', 'golem'],
    skills: [
      { k: 'salto', nome: 'Salto do Trono', cd: 11, aviso: 1.3, r: 6, dano: 1.8, ef: { atordoa: 1.5 } },
      { k: 'uivo', nome: 'Uivo de Guerra', cd: 22, aviso: 1.2, r: 10, dano: 0, ef: { lento: { k: 0.3, dur: 4 } } },
    ],
    drop: { cat: 1, mitico: 0 } },
  // Chefe da Toca dos Velados (Gruta da Serra do Norte, D2 das Dungeons de Aethra, André 2026-12-03): o Velado é um Warrok
  // de máscara (o mesmo corpo, escuro); chama lobos.
  hrodo: { nome: 'Hrodo', titulo: 'o Velado Caçador', tipo: 'warrok', nivel: 48, regiao: 'Toca dos Velados', vida: 9, dano: 1.4, esc: 1.85, cor: 0x3a4458, volta: [0, 0], xp: 14, dg: 'velados', invoca: ['lobo', 'lobo'],
    skills: [
      { k: 'area', nome: 'Giro da lâmina', cd: 9, aviso: 1.0, r: 5, dano: 1.6, ef: { dot: { k: 'sangra', dps: 0.025, dur: 6, max: 3 } } },
      { k: 'uivo', nome: 'Uivo do caçador', cd: 20, aviso: 1.2, r: 11, dano: 0, ef: { lento: { k: 0.3, dur: 4 } } },
      { k: 'salto', nome: 'Bote', cd: 13, aviso: 1.3, r: 6, dano: 1.9, ef: { atordoa: 1.5 } },
    ],
    drop: { cat: 1, mitico: 0 } },
  // Chefe do Rio Subterrâneo (Gruta dos Juncos, D3, André 2026-12-03): a Mãe-Maw, uma maw gigante que chama as crias.
  mae_maw: { nome: 'Mãe-Maw', titulo: 'a Rainha do Rio', tipo: 'maw', nivel: 52, regiao: 'Rio Subterrâneo', vida: 11, dano: 1.45, esc: 2.4, cor: 0x3e6e64, volta: [0, 0], xp: 16, dg: 'rio', invoca: ['maw', 'maw', 'maw'],
    skills: [
      { k: 'cone', nome: 'Jato ácido', cd: 9, aviso: 1.0, alcance: 9, ang: 1.0, dano: 1.0, ef: { dot: { k: 'veneno', dps: 0.04, dur: 6, max: 1 } } },
      { k: 'uivo', nome: 'Chamado da ninhada', cd: 22, aviso: 1.2, r: 12, dano: 0, ef: { lento: { k: 0.25, dur: 4 } } },
      { k: 'investida', nome: 'Arrastão', cd: 12, aviso: 1.2, comp: 14, larg: 3.5, dano: 1.8, ef: { derruba: 1.2 } },
      { k: 'pocas', nome: 'Poças de lodo', cd: 16, aviso: 1.1, n: 3, r: 3, fica: 6, dano: 0.5, ef: { dot: { k: 'veneno', dps: 0.03, dur: 5, max: 1 } } },
    ],
    drop: { cat: 1, mitico: 0 } },
  // Chefe do Coração de Cristal (Gruta da Ilha, D4, André 2026-12-03): o titã (o mesmo modelo do Colosso), de cristal azul.
  tita_cristal: { nome: 'Titã de Cristal', titulo: 'o Coração da Ilha', tipo: 'tita', nivel: 64, regiao: 'Coração de Cristal', vida: 12, dano: 1.45, esc: 2.0, cor: 0x7aa8ff, tinta: 0, volta: [0, 0], xp: 18, dg: 'cristal', invoca: ['golem', 'golem'],
    skills: [
      { k: 'pedra', nome: 'Estilhaço', cd: 9, aviso: 1.4, r: 4, dano: 1.9, ef: { atordoa: 1.2 } },
      { k: 'cone', nome: 'Rajada de cristal', cd: 11, aviso: 1.1, alcance: 9, ang: 1.1, dano: 1.2, ef: { lento: { k: 0.35, dur: 4 } } },
      { k: 'salto', nome: 'Pisão', cd: 13, aviso: 1.3, r: 6, dano: 1.8, ef: { atordoa: 1.5 } },
      { k: 'uivo', nome: 'Ressonância', cd: 22, aviso: 1.2, r: 12, dano: 0, ef: { lento: { k: 0.25, dur: 4 } } },
    ],
    drop: { cat: 1, mitico: 0 } },
  // Chefe da Forja Afundada (Gruta de Aurora, D5, André 2026-12-03): o Cinzaréu, um dragão (o modelo do Dragão de Cinzas)
  // que dormia no calor da forja. Sem o voo (o teto da gruta), só sopro, cauda e brasas.
  cinzareu: { nome: 'Cinzaréu', titulo: 'o Dragão da Forja', tipo: 'dragao', nivel: 82, regiao: 'Forja Afundada', vida: 13, dano: 1.5, esc: 1.9, cor: 0xd8642a, tinta: 0.3, volta: [0, 0], xp: 20, dg: 'forja', invoca: ['golem', 'golem_pedra'],
    skills: [
      { k: 'cone', nome: 'Sopro da forja', cd: 10, aviso: 1.1, alcance: 10, ang: 1.0, dano: 1.2, ef: { dot: { k: 'queima', dps: 0.05, dur: 6, max: 1 } } },
      { k: 'pocas', nome: 'Chuva de brasas', cd: 15, aviso: 1.1, n: 4, r: 3, fica: 6, dano: 0.5, ef: { dot: { k: 'queima', dps: 0.04, dur: 5, max: 1 } } },
      { k: 'area', nome: 'Rabada', cd: 9, aviso: 1.0, r: 5.5, dano: 1.7, ef: { derruba: 1.2 } },
      { k: 'uivo', nome: 'Rugido', cd: 22, aviso: 1.2, r: 12, dano: 0, ef: { lento: { k: 0.3, dur: 4 } } },
    ],
    drop: { cat: 1, mitico: 0 } },
  // Chefe do Santuário de Vesper (Gruta da Névoa, D6, André 2026-12-03): o Arauto de Vesper (o modelo do Imp Chefe, escuro).
  arauto_vesper: { nome: 'Arauto de Vesper', titulo: 'a Voz da Névoa', tipo: 'chefe', nivel: 102, regiao: 'Santuário de Vesper', vida: 14, dano: 1.55, esc: 2.2, cor: 0x3a2a5a, volta: [0, 0], xp: 22, dg: 'vesper', invoca: ['imp', 'imp', 'warrok'],
    skills: [
      { k: 'sumir', nome: 'Passo do véu', cd: 11, aviso: 0.8, r: 4, dano: 1.9, ef: { lento: { k: 0.35, dur: 3 } } },
      { k: 'pocas', nome: 'Névoa que corrói', cd: 13, aviso: 1.0, n: 4, r: 3.2, fica: 6, dano: 0.55, ef: { dot: { k: 'veneno', dps: 0.045, dur: 6, max: 1 } } },
      { k: 'cone', nome: 'Lamento de Vesper', cd: 12, aviso: 1.1, alcance: 10, ang: 1.1, dano: 1.25, ef: { lento: { k: 0.35, dur: 4 } } },
      { k: 'salto', nome: 'Queda do arauto', cd: 14, aviso: 1.3, r: 6, dano: 1.9, ef: { atordoa: 1.5 } },
    ],
    drop: { cat: 1, mitico: 0 } },
  // 5 a 7: modelo próprio. O 6 (Titã do Quimera) e o 7 (dragão da Quaternius) o André escolheu (2026-11-11).
  // O 5 entrou em 2026-11-30 (André: "entre o 48 e o 76 tem um gap muito grande... só encaixa um boss aí"): o Imp Chefe
  // gigante e roxo (o modelo que já está no jogo; o demônio da Quaternius ele achou feio). Vida, dano e XP acertados
  // para o Imp Chefe (220 de vida, 16 de dano, 25 de XP): vida e dano no meio do Chifre (48) e do Colosso (76).
  garra_abismo: { nome: 'Garra do Abismo', titulo: 'o Demônio', tipo: 'chefe', nivel: 62, regiao: 'Ilha do Meio', vida: 13, dano: 1.6, esc: 2.4, cor: 0x7a3ab0, volta: [4.5, 5.5], xp: 13,
    skills: [
      { k: 'pocas', nome: 'Nuvem venenosa', cd: 12, aviso: 1.0, n: 3, r: 3.2, fica: 6, dano: 0.5, ef: { dot: { k: 'veneno', dps: 0.04, dur: 6, max: 1 } } },
      { k: 'sumir', nome: 'Passo das sombras', cd: 11, aviso: 0.8, r: 4, dano: 1.8, ef: { lento: { k: 0.35, dur: 3 } } },
    ],
    drop: { cat: 2, mitico: 0.15 } },
  colosso_gelido: { nome: 'Colosso Gélido', titulo: 'o Titã da Serra', tipo: 'tita', nivel: 76, regiao: 'Oeste de Aurora', vida: 22, dano: 1.5, esc: 2.2, cor: 0x9ad8ff, tinta: 0, volta: [5.5, 6], xp: 35,
    skills: [
      { k: 'cone', nome: 'Sopro gelado', cd: 11, aviso: 1.1, alcance: 9, ang: 1.2, dano: 1.2, ef: { congela: 1.5 } },
      { k: 'pedra', nome: 'Pedra arremessada', cd: 9, aviso: 1.4, r: 4, dano: 2.0, ef: { atordoa: 1.2 } },
    ],
    drop: { cat: 2, mitico: 0.20 } },
  dragao_cinzas: { nome: 'Dragão de Cinzas', titulo: 'o Último Dragão', tipo: 'dragao', nivel: 92, regiao: 'Leste de Aurora', vida: 25, dano: 1.55, esc: 2.6, cor: 0xff4a2a, tinta: 0.25, volta: [5.5, 6], xp: 40,
    skills: [
      { k: 'cone', nome: 'Sopro de fogo', cd: 10, aviso: 1.1, alcance: 11, ang: 1.0, dano: 1.2, ef: { dot: { k: 'queima', dps: 0.05, dur: 6, max: 1 } } },
      { k: 'voo', nome: 'Voo e queda', cd: 18, aviso: 2.2, r: 8, dano: 2.2, ef: { atordoa: 1.5 } },
    ],
    drop: { cat: 2, mitico: 0.25 } },
};
// drop de boss: cada herói que ganhou (mesma regra do XP) tira a sua sorte. ouro = [mín, máx] vezes o nível; 1 peça
// Rara (monstro só solta até Rara: Épico+ só craftando); tomo = chance; cat = raridade do catalisador garantido
// (1 Épico, 2 Lendário, na lista CATALISADOR: runa ou selo, sorteado); mitico = chance de um catalisador Mítico (runa
// ou selo). Hoje o Mítico não sai da Mirela: é a fonte nova (André 2026-11-11).
export const DROP_BOSS = { ouro: [8, 12], tomo: 0.35, pocao: [2, 4] };

// ---------- Dungeon: Caverna da Montanha (pedido do André 2026-11-06) ----------
// O túnel (forma, chão, teto, porta) fica em shared/caverna.js. Aqui o conteúdo:
// - passe: o Gaspar (NPC 'guardiao', na boca) faz um passe com estes materiais; cada entrada pelo selo gasta um passe.
//   Quem sai da caverna (volta para fora da boca), morre ou sai do jogo perde a entrada; para voltar, outro passe.
// - salas: os monstros de cada sala só NASCEM quando tem alguém lá dentro com passe chegando perto da sala (perto, em
//   metros pelo túnel). Ninguém dentro por "esvazia" s: somem todos (o servidor não gasta nada com caverna vazia).
//   Sala limpa com gente dentro: volta cheia depois de "volta" s. lado = metros para o lado do meio do túnel.
export const CAVERNA_DUNGEON = {
  npc: 'guardiao',
  // André 2026-12-03 (Dungeons de Aethra, receitas aprovadas): D1 = 24 fragmentos, 9 couros, 9 tecidos (~1 h sozinho)
  passe: { fragmento: 24, couro: 9, tecido: 9 },
  perto: 4.5, // metros do Gaspar para fazer o passe
  portaPerto: 4, // metros (pelo túnel) antes do selo em que o botão de usar o passe aparece
  esvazia: 60, volta: 240, corpo: 6, avistar: 16,
  // André 2026-11-06: "se for para nível 20, tem que ser muito difícil para um nível 20 fazer sozinho; é para grupo".
  // Os monstros das salas têm vida, dano e XP vezes estes números (pensado para um time de 3 ou 4 do nível da sala).
  forte: { vida: 3, dano: 1.6, xp: 2 },
  // Só quem abre o selo paga o passe: quem é do mesmo time entra de graça enquanto alguém do time estiver lá dentro.
  passeDoTime: true,
  // as 3 salas do túnel antigo (Galeria dos Golens, Poço dos Maws, Trono do Warrok) saíram: remoção aprovada pelo André
  // (2026-12-03, "modificar todos os interiores"). As ondas da dungeon nova estão em DUNGEON_MONTANHA.corrida.
  salas: [],
};
// ---------- Dungeons de verdade (André 2026-12-03, proposta aprovada "Dungeons de Aethra") ----------
// Layout de cada uma: nós (salões) em metros a partir do fim do túnel da boca (x = para o lado, y = para a frente) e a
// altura h acima da base; arestas = corredores (obs: 'ram' rampa, 'deg' degraus, 'esc' paredão, 'bur' buraco, 'pul'
// abismo com pedras; ramo = beco; laco = atalho). Sai do mapa aprovado (/mnt/project-files/dungeons/, ferramenta
// mapas.py, semente 11). A grade de chão e teto é shared/dungeon.js (montarDungeon).
// D1 v2 (André 2026-12-03, depois das 6: "maior, com parkour"): mapas.py semente 11 v2 (16 salões, obstáculo a cada 2) +
// gerar-mundo.mjs montanha (flip 1, giro -120°). A rampa da boca agora é a automática (rampaDaBoca), como nas grutas.
export const DUNGEON_MONTANHA = {
  id: 'montanha', nome: 'Fenda do Warrok', desc: 'Uma fenda funda embaixo da Montanha. Golens de pedra, puglins e maws guardam o trono de Gorrak, o Warrok. A primeira dungeon de Aethra: entre em time.', semente: 11, rampaAuto: true, rampaLado: true, semParkour: true, // André 2026-12-09: sem parkour, como a Coração de Cristal
  base: -28,
  nos: [
    { x: 0, y: 5, r: 6, h: 0, tipo: 'boca' },
    { x: 44.04, y: -15.2, r: 10.26, h: 0, tipo: 'sala' },
    { x: 70.83, y: 11.04, r: 10.26, h: 2, tipo: 'sala' },
    { x: 107.61, y: 24.56, r: 8.93, h: 8, tipo: 'sala' },
    { x: 135.07, y: 47.29, r: 12.05, h: 8, tipo: 'sala' },
    { x: 117.21, y: 86.68, r: 12.91, h: 9, tipo: 'sala' },
    { x: 97.77, y: 127.76, r: 11.25, h: 2, tipo: 'sala' },
    { x: 143.32, y: 134.48, r: 8.32, h: 3, tipo: 'sala' },
    { x: 183.82, y: 131.65, r: 8.15, h: 8, tipo: 'sala' },
    { x: 226.76, y: 128.36, r: 12.21, h: 8, tipo: 'sala' },
    { x: 231.05, y: 85.32, r: 8.02, h: 8, tipo: 'sala' },
    { x: 249.46, y: 42.41, r: 10.03, h: 6, tipo: 'sala' },
    { x: 246.07, y: 4.58, r: 11.54, h: 8, tipo: 'sala' },
    { x: 203.14, y: -7.61, r: 9.45, h: 8, tipo: 'sala' },
    { x: 171.77, y: 15.14, r: 16, h: 6, tipo: 'chefe' },
  ],
  arestas: [
    { a: 0, b: 1 },
    { a: 1, b: 2, obs: 'deg' },
    { a: 2, b: 3, obs: 'esc' },
    { a: 3, b: 4, obs: 'pul' },
    { a: 4, b: 5 },
    { a: 5, b: 6, obs: 'bur' },
    { a: 6, b: 7 },
    { a: 7, b: 8, obs: 'esc' },
    { a: 8, b: 9 },
    { a: 9, b: 10, obs: 'pul' },
    { a: 10, b: 11 },
    { a: 11, b: 12, obs: 'deg' },
    { a: 12, b: 13 },
    { a: 13, b: 14 },
  ],
};
// A corrida (André 2026-12-03): ondas que nascem quando o time chega no salão (sem respawn), a fogueira (renasce nela se
// alguém do time está de pé), o elite e o chefe no fim. m: [tipo, quantos com 2 no time] (CORRIDA.mult ajusta pelo tamanho).
DUNGEON_MONTANHA.corrida = {
  nivel: 20, nv: [18, 22], // nível dos monstros (onda 1 no menor, chefe no maior)
  fogueiras: [4, 9],
  ondas: [
    { no: 1, m: [['golem', 4], ['maw', 1]] },
    { no: 2, m: [['puglin', 5], ['golem', 1]] },
    { no: 3, m: [['puglin', 5], ['maw', 2]] },
    { no: 5, m: [['golem', 5], ['puglin', 1]] },
    { no: 6, m: [['maw', 3], ['puglin', 1]] },
    { no: 7, m: [['warrok', 1], ['golem', 2]], elite: true },
    { no: 8, m: [['puglin', 5], ['maw', 1]] },
    { no: 11, m: [['maw', 5], ['puglin', 2]] },
    { no: 12, m: [['golem', 5], ['puglin', 1]] },
    { no: 13, m: [['golem', 4], ['maw', 1]] },
    { no: 14, chefe: 'gorrak' },
  ],
  // relíquias em camadas (André 2026-12-03, como no Quimera): no máximo 1 por vitória, a mais alta que sair
  reliquias: { epica: 0.05 },
  mitico: 0.01, // catalisador Mítico no baú
  catEpico: false, // catalisador Épico garantido só da D3 para cima
};
// Janela do selo (André 2026-12-14: "aparece o menu com o nome da dungeon, nível recomendado e passe, e até o drop do
// baú"): antes de entrar, o app mostra nome, nível (corrida.nv), a desc de cada dungeon, os ÍCONES do que o baú pode dar
// (sai de bauCorrida em shared/corrida.js; peca = o ícone da peça Rara garantida) e o passe. O botão usa o passe como
// antes (usar_passe -> entrarNaDungeon).
export const SELO_JANELA = { ligada: true, peca: 'peitoral' };
// Regras comuns das corridas (shared/corrida.js). André 2026-12-03: time de até 4 (recruta conta 1 vaga), só o líder paga
// o passe, baú em toda vitória, sem trava diária (o freio é o passe).
export const CORRIDA = {
  grupoMax: 4,
  vagas: 80, // lugares v para os monstros das corridas (o app só mostra monstro com v conhecido); 80 desde a fase 2 (6 dungeons, vários times ao mesmo tempo)
  mult: [0.75, 1, 1.35, 1.7], // monstros por onda com 1, 2, 3 e 4 no time
  vidaChefe: [0.6, 1, 1.45, 1.9], // vida do chefe com 1..4 no time
  forte: { vida: 2.2, dano: 1.4, xp: 2 },
  chega: 4, // m além da borda do salão: a onda nasce
  vidas: 4, // renascimentos de cada um na fogueira por corrida (André 2026-12-07)
  areaMob: 30, longeMob: 7, reforco: 2, // espaço: m² do salão para cada monstro de uma vez; m longe do time ao nascer; quantos vêm por reforço (André 2026-12-07)
  esvazia: 60, // s sem ninguém do time lá dentro: a corrida acaba
  sair: 20, // s depois de abrir o baú do chefe: o selo leva para fora, com contagem na tela (André 2026-12-14: "10, 15, 20 segundos... depois de abrir o baú, pra ninguém perder"; era 60 s para todos depois do chefe)
  sairBau: 600, // s: com baú ainda fechado, espera até isso (André 2026-12-09: baú de verdade na sala do chefe, abre quando quiser); abriu o último, volta a contar sair
  bauPerto: 4, // m do baú para abrir
  chefeMin: 0.75, // parte dos monstros das ondas que o time precisa matar para o chefe nascer, com contador na tela (André 2026-12-14: "senão a gente passa direto correndo e mata o boss só... 70%, 80%")
  sairLivre: 10, // m: botão Sair da dungeon só sem monstro vivo até aqui (app: main.gd SAIR_DG_LIVRE)
  corpo: 4,
  pity: 0.01, // +1 ponto por corrida sem a relíquia mais alta da dungeon (zera quando ela sai)
  pocao: [2, 4], tomo: 0.35,
};
const fimTunel = TUNEL.amostras[TUNEL.amostras.length - 1];
DUNGEON_MONTANHA.origem = { x: fimTunel.x, z: fimTunel.z, y: fimTunel.y, dx: fimTunel.dx, dz: fimTunel.dz };
export const GRADE_MONTANHA_DG = registrarDungeon(montarDungeon(DUNGEON_MONTANHA));
// Todas as dungeons (André 2026-12-03, fase 2): cada uma sabe o túnel dela (T, não vai para o JSON), o s do selo nesse
// túnel (porta) e o passe (k = item; usa = o material, que o selo das grutas troca pelo passe na hora).
Object.defineProperty(DUNGEON_MONTANHA, 'T', { enumerable: false, value: TUNEL });
DUNGEON_MONTANHA.tunel = CAVERNA.id;
DUNGEON_MONTANHA.porta = CAVERNA.porta;
DUNGEON_MONTANHA.passe = { k: 'passe_caverna', usa: CAVERNA_DUNGEON.passe, gaspar: true };
export const DUNGEONS = [DUNGEON_MONTANHA];
// onde cada monstro da sala fica (x, z, chão) no túnel de verdade
// os monstros das salas ganham v depois do espantalho (Simulacao.passoCaverna)
MAPA_CLAREIRA.dungeon = CAVERNA_DUNGEON;
for (const S of CAVERNA_DUNGEON.salas) S.pontos = S.monstros.map(([tipo, s, lado]) => { const p = pontoDoTunel(s, lado); return { tipo, x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: +p.y.toFixed(3), s }; });

// ---------- Parte 3 do Quimera: estamina, vigor e profissões ----------
// Estamina (a barra amarela, números do Quimera): máx. = base + porNivel x nível + porDes x Destreza.
// Correr no fim do joystick (acima de "trote" da corrida) gasta por segundo (x combateK em combate); sem fôlego o herói
// só trota (trote x a corrida). No Quimera a corrida é um botão à parte; aqui é o joystick, então gasta menos. Dash, rolamento e o mortal (2º pulo) gastam de uma vez, e o gasto
// seguido (dentro de seguidaJanela s) sobe seguidaK até seguidaMax. Volta "volta" do máximo por segundo depois de
// "espera" s parado de gastar (em combate volta mais devagar e, depois de correr, espera esperaCombate s).
// Zerou: sem fôlego, só volta a correr com "folego" do máximo. combate = s depois de bater ou apanhar.
// Regeneração de vida e mana copiada do Quimera (Bh.hp / Bh.mana no laço do herói). Por segundo:
// vida = vida + vidaNivel·nível + vidaVit·Vitalidade, e só fora de combate (vidaCombate 0 = parada em luta);
// mana = (mana + manaNivel·nível + manaInt·Inteligência + Mente Arcana) × (1 + conjunto), e em luta cai para manaCombate.
// "Em combate" = bateu ou apanhou há menos de ESTAMINA.combate segundos (5 s, igual ao combatT do Quimera).
export const REGEN = { vida: 1, vidaNivel: 0.05, vidaVit: 0.25, vidaCombate: 0, mana: 1.1, manaNivel: 0.07, manaInt: 0.05, manaMente: 0.3, manaCombate: 0.35 };
export const ESTAMINA = { base: 50, porNivel: 2, porDes: 5, correr: 10, trote: 0.7, combateK: 1.5, volta: 0.17, voltaCombate: 0.55, espera: 0.9,
  esperaCombate: 8, dash: 8, rolar: 8, mortal: 6, seguidaK: 0.5, seguidaMax: 2.4, seguidaJanela: 1.3, folego: 0.2, combate: 5,
  nado: 2.5, nadoFundo: 3.5, voltaAgua: 0.35, nadoCansado: 0.55 };
// Nado (André 2026-11-18: "adicionar um gasto de estamina"): nadando (andando na água funda) gasta nado/s na superfície e
// nadoFundo/s submerso; boiando parado não gasta, mas na água funda a estamina volta só a voltaAgua do normal. Sem fôlego
// na água o nado cai para nadoCansado da velocidade (não afoga).
// Vigor: energia para trabalhar (coletar e criar). Vai de 0 a max e enche sozinho em "enche" segundos (6 h), mesmo com o jogo fechado.
// porNivel (André 2026-11-24): cada nível que sobe aumenta o vigor MÁXIMO em porNivel, sem teto (Nv 50 = 149), para
// jogador e recruta (comida e cama não dão mais vigor). 0 desliga. +10 ele achou demais; escolheu +1.
// O que enche sozinho continua "max" (100) a cada "enche" s, seja qual for o máximo.
export const VIGOR = { max: 100, enche: 6 * 3600, porNivel: 1 };
// Dia e noite (igual ao Quimera, André 2026-11-07): 1 hora do jogo = horaSeg s (o dia inteiro em 12 min). Escurece das
// 18h30 às 20h30 e clareia das 4h30 às 6h30; é "noite" (dá para dormir) das 19h às 5h. Cada conta tem o seu relógio
// (prog.dia = { h, t }: hora h no instante t, em ms); conta que nunca dormiu segue o relógio do mundo (comeco às 0 ms).
export const DIA = { horaSeg: 30, comeco: 8, noite: 19, manha: 5, escurece: [18.5, 20.5], clareia: [4.5, 6.5], acorda: 6.5 };
// Dormir na cama do seu terreno (Quimera): só à noite e sem monstro a menos de "perigo" m. Pula até as 6h30 com vida,
// mana e estamina cheias; o vigor ganha "vigor" uma vez a cada "cada" s (se ainda não deu, avisa quando volta).
export const CAMA = { vigor: 0, cada: 6 * 3600, perigo: 14 }; // vigor: era 40; André 2026-11-24 tirou o vigor da cama (0 = não dá)
// Profissões (as do Quimera que cabem no mapa de agora; Pescador e Fazendeiro chegam com água e horta).
// Trabalhar gasta vigor e dá pontos na profissão: Nv = raiz(pontos / 8) + 1, até 20. Rank sobe a cada 2 níveis
// (19 e 20 têm rank próprio): rank maior gasta menos vigor (-4% por rank), trabalha mais rápido (+3,5%), dá chance
// de +1 na coleta (+2%) e, na criação, chance de a peça sair numa raridade melhor.
export const PROFISSOES = {
  min: { nome: 'Minerador', grupo: 'Coleta', desc: 'Minerar veios de ferro, cobre e cristal' },
  len: { nome: 'Lenhador', grupo: 'Coleta', desc: 'Cortar lenha das árvores' },
  fer: { nome: 'Ferreiro', grupo: 'Criação', desc: 'Barras, espadas, cajados e colares na forja do Tomás' },
  alf: { nome: 'Alfaiate', grupo: 'Criação', desc: 'Calças, shorts, capas, botas e óculos na banca da Rosa' },
  coz: { nome: 'Cozinheiro', grupo: 'Criação', desc: 'Pratos de comida no fogão do seu terreno' },
  pes: { nome: 'Pescador', grupo: 'Coleta', desc: 'Pescar nos lagos (vara de pescar)' }, // André 2026-11-08: pescaria igual à do Quimera
  mer: { nome: 'Mercador', grupo: 'Comércio', desc: 'Packs: mais ouro na entrega, menos material e vigor. Na Rosa: vende mais caro e compra mais barato' }, // André 2026-11-30: deixar claro que vale no pack
};
export const RANKS = ['Novato', 'Veterano', 'Especialista', 'Mestre', 'Autoridade', 'Campeão', 'Adepto', 'Arauto', 'Virtuoso', 'Celebridade', 'Famoso'];
export const PROF_MAX = 20;
// Mercador: no Nv 20 a Rosa paga +25% e cobra -15% (sobe aos poucos desde o Nv 1). Ganha 1 ponto a cada "pontoOuro" de ouro negociado.
export const MERCADOR = { venda: 0.25, compra: 0.15, pontoOuro: 10 };
// Veios (Minerador) e árvores (Lenhador): cada batida leva "tempo" s, gasta "vigor" e dá os itens de "da"
// (raro = chance de um item a mais). Cada veio aguenta "cargas" batidas e volta em "volta" s. Árvores e veios das
// zonas de mineração são de todos (André 2026-11-04): a árvore cai e some (fica o toco), a pedra vira cascalho, e voltam no tempo.
// A coleta continua sozinha enquanto houver carga e vigor; mexer o joystick, pular, bater ou apanhar para.
// Do chão saem 3 minérios brutos (cobre, ferro e, mais tarde, mitril) e o cristal; o resto é mistura na forja
// (aço = ferro + carvão). nivel = nível de Minerador para conseguir minerar.
export const COLETA = {
  ferro: { nome: 'Veio de ferro', prof: 'min', nivel: 5, vigor: 2, tempo: 2.4, cargas: 3, volta: 90, da: { minerio_ferro: 1 }, raro: { cristal: 0.05, pedra: 0.5 } },
  pedra: { nome: 'Veio de pedra', prof: 'min', vigor: 1, tempo: 2.0, cargas: 4, volta: 90, da: { pedra: 2 }, raro: { pedra: 0.5, minerio_cobre: 0.03 } },
  cobre: { nome: 'Veio de cobre', prof: 'min', vigor: 1.5, tempo: 2.2, cargas: 3, volta: 90, da: { minerio_cobre: 1 }, raro: { cristal: 0.04, pedra: 0.5 } },
  cristal: { nome: 'Veio de cristal', prof: 'min', nivel: 8, vigor: 3, tempo: 2.8, cargas: 2, volta: 150, da: { cristal: 1 }, raro: { cristal: 0.1, pedra: 0.4 } },
  arvore: { nome: 'Árvore', esgotado: 'esgotada', prof: 'len', vigor: 1, tempo: 2.0, cargas: 3, volta: 86400, da: { lenha: 1 }, raro: { lenha: 0.25 } },
};
export const COLETA_DISTANCIA = 2.4; // metros da borda do veio ou do tronco
// Onde ficam os veios (fora da vila e longe do acampamento dos monstros). As árvores do mapa todas dão lenha.
// Dentro da vila não tem mais veio (pedido do André 2026-11-02): o cobre fica na zona de mineração lá fora (MINA).
// 2026-11-05: pedra e ferro ganharam zona também; o cristal fica para depois (COLETA continua sabendo minerá-lo).
// mina = id da zona (o minério é de todos e volta no tempo da zona); sorteio fixo, igual no servidor e no Godot.
export const veiosDaZona = (z) => {
  let sem = 777; const rnd = (a, b) => { sem = (sem * 16807) % 2147483647; return a + (sem / 2147483647) * (b - a); };
  const lista = [];
  for (let t = 0; lista.length < z.veios && t < 500; t++) {
    const k = TAMANHO_VEIO[z.tipo] ?? 1; // pedra maior pede mais espaço entre uma e outra
    const a = rnd(0, 6.283), r = Math.sqrt(rnd(0, 1)) * (z.r - 0.9 * k), x = z.x + Math.cos(a) * r, zz = z.z + Math.sin(a) * r;
    if (lista.some((o) => Math.hypot(o.x - x, o.z - zz) < 2.3 * k)) continue;
    lista.push({ tipo: z.tipo, x: +x.toFixed(2), z: +zz.toFixed(2), ry: +rnd(0, 6.28).toFixed(2), mina: z.id });
  }
  return lista;
};
export const VEIOS = MINA.flatMap(veiosDaZona);
export const VEIO_RAIO = 0.8; // sólido: ninguém atravessa
// Linha de visão da magia (André 2026-11-21: "se tiver algum objeto entre o alvo não deve ser possível usar... no mundo
// todo"): Simulacao.visaoLivre e godot-prototipo/main.gd visao_livre. peito: altura (m) da linha acima do pé de quem
// solta e do alvo; ponta: o primeiro e o último pedaço (m) que não contam; raio: quanto do círculo sólido tapa (a beirada
// não); passo: de quanto em quanto (m) confere o chão; colado: mais perto que isso sempre vê; tipos: skills que precisam
export const VISAO = { peito: 1.2, ponta: 0.5, raio: 0.85, passo: 0.4, colado: 1, tipos: ['basicoMagia', 'bola', 'cadeia', 'meteoro', 'anel', 'gelo', 'puxar'] };
// Receitas (Ferreiro na forja do Tomás, Alfaiate na banca da Rosa): usa os materiais, gasta vigor e dá pontos.
// Peça de equipamento sai Comum, com chance de subir de raridade (melhor com o nível da profissão: 6% no Nv 1, 30% no Nv 20).
export const RECEITAS = {
  barra_ferro: { prof: 'fer', faz: 'barra_ferro', usa: { minerio_ferro: 3, lenha: 1 }, vigor: 1, nivel: 1 },
  carvao: { prof: 'fer', faz: 'carvao', usa: { lenha: 2 }, vigor: 1, nivel: 1 },
  barra_aco: { prof: 'fer', faz: 'barra_aco', usa: { barra_ferro: 1, carvao: 2 }, vigor: 2, nivel: 5 },
  barra_cobre: { prof: 'fer', faz: 'barra_cobre', usa: { minerio_cobre: 3, lenha: 1 }, vigor: 1, nivel: 1 },
  espada: { prof: 'fer', faz: 'espada', usa: { barra_ferro: 3, lenha: 2 }, vigor: 4, nivel: 1 },
  cajado: { prof: 'fer', faz: 'cajado', usa: { lenha: 4, barra_cobre: 1, cristal: 1 }, vigor: 4, nivel: 2 },
  colar: { prof: 'fer', faz: 'colar', usa: { barra_cobre: 2, cristal: 2, tecido: 1 }, vigor: 4, nivel: 4 },
  botas: { prof: 'alf', faz: 'botas', usa: { couro: 4, tecido: 1 }, vigor: 8, nivel: 1 },
  chapeu: { prof: 'fer', faz: 'chapeu', usa: { barra_ferro: 2, couro: 1, tecido: 1 }, vigor: 6, nivel: 2 }, // Capacete
  short: { prof: 'alf', faz: 'short', usa: { couro: 2, tecido: 1 }, vigor: 8, nivel: 1 },
  capa: { prof: 'alf', faz: 'capa', usa: { tecido: 4, couro: 1 }, vigor: 8, nivel: 2 },
  manto: { prof: 'alf', faz: 'manto', usa: { tecido: 5, couro: 2 }, vigor: 8, nivel: 3 },
  // peças das armaduras visíveis (camisa, calça, botas, capa, acessório): entram quando o item existir em ITENS
  calca: { prof: 'alf', faz: 'calca', usa: { couro: 3, tecido: 1 }, vigor: 8, nivel: 1 },
  peitoral: { prof: 'fer', faz: 'peitoral', usa: { barra_ferro: 4, couro: 2, tecido: 2 }, vigor: 6, nivel: 3 },
  // Cozinheiro no fogão (2026-11-07): carne dos bichos e o que sai da horta
  carne_assada: { prof: 'coz', faz: 'carne_assada', usa: { carne: 1 }, vigor: 2, nivel: 1 }, // sem lenha: lenha é só combustível (André 2026-11-21)
  sopa_legumes: { prof: 'coz', faz: 'sopa_legumes', usa: { cenoura: 1, batata: 1, rabanete: 1 }, vigor: 3, nivel: 1 },
  pao_milho: { prof: 'coz', faz: 'pao_milho', usa: { milho: 2 }, vigor: 3, nivel: 2 }, // sem lenha (André 2026-11-21)
  ensopado: { prof: 'coz', faz: 'ensopado', usa: { carne: 2, batata: 1, tomate: 1 }, vigor: 4, nivel: 3 },
  torta_abobora: { prof: 'coz', faz: 'torta_abobora', usa: { abobora: 1, milho: 1 }, vigor: 5, nivel: 5 },
  peixe_assado: { prof: 'coz', faz: 'peixe_assado', usa: { lambari: 2 }, vigor: 2, nivel: 1 }, // Quimera: 2 lambaris no forno
};
// receita de item que não existe (ex.: o manto, que virou peitoral) some sozinha
for (const k of Object.keys(RECEITAS)) if (!ITENS[RECEITAS[k].faz]) delete RECEITAS[k];
// Fogão a lenha que cozinha sozinho (André 2026-11-07: "que nem a fornalha: coloco o combustível e os itens lá e posso
// sair"): mesmo fogo da fornalha (lenha 12 s, carvão 30 s); você escolhe o prato e quantos, os ingredientes saem da
// mochila para a panela e cada prato leva dur segundos de fogo. O pronto espera na saída; pontos de Cozinheiro e XP
// quando você pega (como a fornalha). Os pratos na hora pela aba Criar continuam iguais.
// receitas[prato] = { faz, usa: 1 (cada um na panela vira um prato), dur, nivel, vigor, ing: ingredientes de um prato }
export const FOGAO = {
  combustivel: { lenha: 12, carvao: 30 },
  tempo: { carne_assada: 10, sopa_legumes: 15, pao_milho: 15, ensopado: 20, torta_abobora: 25, peixe_assado: 10 },
  receitas: {},
};
for (const [k, R] of Object.entries(RECEITAS)) if (R.prof === 'coz') FOGAO.receitas[R.faz] = { faz: R.faz, receita: k, usa: 1, dur: FOGAO.tempo[R.faz] || 15, nivel: R.nivel, vigor: R.vigor, ing: R.usa };
// Onde cada profissão de criação trabalha. André 2026-11-11: o NPC não cria mais; npc = de quem é a estação pública ao
// lado (ESTACOES_PUBLICAS), onde = o texto do lugar. OFICINA_DISTANCIA ficou para o app (era a distância do NPC).
export const OFICINA = { fer: { npc: 'ferreiro', onde: 'na bigorna ou no forninho da ferraria do Tomás' }, alf: { npc: 'comerciante', onde: 'na bancada ao lado da Rosa' }, coz: { npc: '', onde: 'no seu fogão' } };
// tentou evoluir longe da estação (André 2026-11-21): avisa para ir até uma. O menu.gd do Godot mostra o mesmo texto
// antes de mandar (aviso_evoluir_longe), e idioma_en.json tem a tradução
export const AVISO_EVOLUIR = {
  fer: 'Vá até uma bigorna para evoluir: a da ferraria da vila ou uma construída num terreno',
  alf: 'Vá até uma bancada para evoluir: a da vila, ao lado da banca, ou uma construída num terreno',
};
export const OFICINA_DISTANCIA = 4.5;
// Passes das dungeons na bancada de trabalho (André 2026-12-14: "colocar a feita na mesa de trabalho. Aí coloca numa área
// específica, para as pessoas acharem fácil"): os 6 passes saem em qualquer bancada (a da Rosa na Vila da Clareira, a de
// um terreno, a da Forja do Clã), no grupo "Passes das dungeons", o primeiro da lista da bancada. Mesmo material do selo
// (passe.usa de cada dungeon), sem profissão, sem vigor. O Gaspar e o selo continuam iguais.
export const MESA_PASSES = { ligada: true, estacao: 'bancada',
  longe: 'Os passes são feitos numa bancada de trabalho: a da Rosa, na Vila da Clareira, ou uma construída num terreno' };
// chance de subir cada raridade e até qual (André 2026-11-06: era até 2 = Épico; agora até 4 = Mítico, que só sai criando).
// Cada degrau é um sorteio: no Nv 20 da profissão, Épico 9%, Lendário 2,7%, Mítico 0,8%.
export const RARIDADE_CRIAR = { base: 0.06, max: 0.3, ate: 4 };
// Catalisador (André 2026-11-07, como no Quimera): destruir uma peça da mochila dá catalisador; com ele a peça sobe
// um degrau de raridade (Comum > Raro > Épico > Lendário > Mítico). Um tipo para arma (espada, cajado: Runa) e outro
// para armadura (o resto, colar junto: Selo). arma[r - 1] / armadura[r - 1] = o catalisador que leva a peça para a raridade r.
// Só sai destruindo equipamento (André: não cai de monstro).
// destruir: Comum dá `comum`; da Rara em diante dá o catalisador da raridade de baixo (Rara e Épica dão o Raro),
//   em quantidade sorteada (`quantos`: até 8% nada, até 90% 1, até 98% 2, senão 3), e ainda `extra[r]` de chance de
//   vir 1 da própria raridade. Cada peça leva `tempoDestruir` s de barrinha; "Destruir todas" só faz os cliques.
// evoluir: peça da mochila + 1 catalisador + `usa` (por raridade de destino, arma ou armadura), perto de onde se cria
//   a peça (Ferreiro: forja do Tomás ou bigorna; Alfaiate: banca da Rosa ou bancada). Gasta `vigor`. Pode falhar
//   (`falha[r]`, cai pela metade no Nv máximo da profissão: perde o catalisador e o material, a peça fica) ou, com
//   `sorte` (de 2% a 6% com a profissão), pular uma raridade. A peça nova sai +0, inteira e com o cadeado se tinha.
export const CATALISADOR = {
  arma: ['runa_rara', 'runa_epica', 'runa_lendaria', 'runa_mitica'],
  armadura: ['selo_raro', 'selo_epico', 'selo_lendario', 'selo_mitico'],
  comum: 'barra_cobre',
  quantos: [0.08, 0.9, 0.98],
  extra: [0, 0, 0.25, 0.2, 0.15],
  tempoDestruir: 1.5,
  usa: {
    arma: [{ lenha: 4, barra_cobre: 3 }, { lenha: 6, barra_ferro: 4 }, { lenha: 8, cristal: 5 }, { lenha: 10, cristal: 6, barra_aco: 2 }],
    // André 2026-11-09: armadura também leva Tecido dos Imps (3 / 5 / 8 / 12)
    armadura: [{ couro: 4, barra_cobre: 3, tecido: 3 }, { couro: 6, barra_ferro: 4, tecido: 5 }, { couro: 8, cristal: 5, tecido: 8 }, { couro: 10, cristal: 6, barra_aco: 2, tecido: 12 }],
  },
  falha: [0, 0.1, 0.15, 0.2, 0.25],
  sorte: [0.02, 0.06],
  vigor: 8,
  tempoEvoluir: 3,
  // Alquimista (André 2026-11-09): a Mirela, na casa do lado leste da praça, junta `n` catalisadores de uma raridade
  // com `ouro` e faz 1 da raridade de cima, do mesmo tipo (Selo com Selo, Runa com Runa). sintese[r] = o que custa
  // fazer um catalisador da raridade r. Só até Lendário (`ate`, André: "só até lendário"); Mítico ela nunca faz.
  // Sem barrinha e sem falha. n por clique: 1 ou o máximo que dá (`lote`).
  // André 2026-11-09: 4 + 800/3000 estava fácil (no Nv 30 ele tinha uns 40 mil): "o preço e a qtd de catalizador tb".
  // André 2026-12-01: síntese pode falhar (falha[r]: Épico nunca, Lendário 35%) e agora faz Mítico (10 Lendários +
  // 100 mil, só 8% de sucesso). Falhou: perde os catalisadores e o ouro daquela tentativa. Em lote, cada um sorteia.
  sintese: { npc: 'alquimista', perto: 4.5, ate: 4, lote: 20, custo: [null, null, { n: 10, ouro: 8000 }, { n: 10, ouro: 30000 }, { n: 10, ouro: 100000 }],
    falha: [null, null, 0, 0.35, 0.92] },
};
{
  const NOME_R = ['', 'Raro', 'Épico', 'Lendário', 'Mítico'], NOME_A = ['', 'Rara', 'Épica', 'Lendária', 'Mítica'];
  const VENDA = [0, 15, 40, 120, 350];
  CATALISADOR.armadura.forEach((k, j) => { ITENS[k] = { nome: `Selo ${NOME_R[j + 1]}`, mat: true, pilha: 99, venda: VENDA[j + 1], catalisador: 'armadura', cr: j + 1,
    desc: `Catalisador de armadura: evolui capacete, camisa, calça, short, botas, capa ou colar ${j ? NOME_R[j] : 'Comum'} para ${NOME_R[j + 1]}. Sai destruindo equipamento.` }; });
  CATALISADOR.arma.forEach((k, j) => { ITENS[k] = { nome: `Runa ${NOME_A[j + 1]}`, mat: true, pilha: 99, venda: VENDA[j + 1], catalisador: 'arma', cr: j + 1,
    desc: `Catalisador de arma: evolui espada ou cajado ${j ? NOME_R[j] : 'Comum'} para ${NOME_R[j + 1]}. Sai destruindo equipamento.` }; });
}
MAPA_CLAREIRA.veios = VEIOS;

// ---------- horta (Vila dos Lotes): sementes na loja da Rosa, o que se colhe vira item (cura um pouco ou vende) ----------
for (const [k, p] of Object.entries(PLANTAS)) {
  ITENS['semente_' + k] = { nome: 'Semente de ' + p.nome.toLowerCase(), mat: true, pilha: 50, venda: Math.max(1, Math.floor(p.semente / 2)), cor: p.cor,
    desc: `Plante na terra arada do seu lote (modo construção, aba Fazenda). Fica madura com ${p.G < 1 ? Math.round(p.G * 60) + ' min' : p.G + ' h'} de rega.` };
  ITENS[k] = { nome: p.nome, pilha: 50, usar: { vida: p.cura }, venda: p.venda, cor: p.cor, colheita: true,
    desc: `Da horta. Recupera ${Math.round(p.cura * 100)}% da vida ou vende para a Rosa.` };
  LOJA.push({ k: 'semente_' + k, preco: Math.round(p.semente * ECONOMIA.semente) }); // André 2026-11-17: x2,5
}
// Fazendeiro (o Quimera tem; chegou com a horta): arar, plantar, regar e colher dão pontos
PROFISSOES.faz = { nome: 'Fazendeiro', grupo: 'Coleta', desc: 'Arar, plantar, regar e colher na horta do seu lote' };
// peças da construção viram itens (criar primeiro, colocar depois; desmontar devolve) e as ferramentas da fazenda
for (const [k, C] of Object.entries(CONSTRUCOES)) {
  ITENS['obra_' + k] = { nome: C.nome, pilha: 20, venda: 1, obra: k,
    desc: `${C.desc} Coloque no seu terreno pelo modo construção (martelo).` };
}
ITENS.enxada = { nome: 'Enxada', pilha: 1, venda: 2, ferramenta: 'arar', desc: 'Prepara a terra para plantar (modo construção, aba Fazenda).' };
ITENS.picareta = { nome: 'Picareta de pedra', pilha: 1, venda: 2, ferramenta: 'minerar', desc: 'Precisa dela para minerar os veios. Crie na mochila (Criar > Ferramentas), sem bancada.' };
ITENS.machado = { nome: 'Machado de pedra', pilha: 1, venda: 2, ferramenta: 'cortar', desc: 'Precisa dele para cortar árvores. Crie na mochila (Criar > Ferramentas), sem bancada.' };
// minerar pede a picareta e cortar pede o machado (o galho e a pedra soltos no chão saem com a mão)
for (const C of Object.values(COLETA)) C.ferramenta = C.prof === 'min' ? 'picareta' : 'machado';
ITENS.regador = { nome: 'Regador', pilha: 1, venda: 3, ferramenta: 'regar', desc: 'Rega as plantas (modo construção, aba Fazenda). Cada rega vale por 1 dia. Cheio dá 20 regas: encha no poço da vila ou na beira de um lago.' };
ITENS.radar_pesca = { nome: 'Radar de pesca', pilha: 1, venda: 10, ferramenta: 'radar', usar: { radar: true }, desc: 'Use na mochila: mostra no mapa todos os spots de pesca por 3 minutos. Não gasta.' };
ITENS.vara = { nome: 'Vara de pescar', pilha: 1, venda: 8, ferramenta: 'pescar', desc: 'Chegue na beira de um spot de pesca (a água borbulhando) e toque no botão de pescar. Quando a boia afundar, toque de novo rapidinho! Aguenta 150 peixes.' };
// ---------- pescaria (igual ao Quimera, André 2026-11-08) ----------
// No Quimera não tem lugar fixo (qualquer água; o tipo da água escolhe o peixe). Aqui o André pediu spots marcados (spots,
// lá embaixo): a boia cai de 2,2 a 4,4 m da beira e precisa cair dentro de um spot; o spot escolhe o peixe.
// tier: 0 e 1 vêm direto; 2 em diante brigam (toque rápido até encher a barra); 3 "Que peixão!", 4 LENDÁRIO.
// peso [min, max] kg, sai quase sempre puxando para o menor (sorteio^1.6). vigor: o que custa cada peixe (antes do Pescador).
// Tempos do Quimera: lança em 0,6 s, espera 2,5 a 7,5 s / 1,5, janela do "!" 0,95 s (0,75 no tier 3+). Briga: começa em 0,3,
// cada toque soma max(0,06; 0,13 - 0,018 x tier), cai 0,1 + 0,045 x tier por segundo, 8 s no máximo.
// folga: o celular está longe do servidor (ping), então a janela do "!" ganha esse tanto a mais no servidor.
export const PESCA = {
  tier: { lambari: 0, sardinha: 0, tilapia: 1, robalo: 1, traira: 2, garoupa: 2, atum: 3, dourado: 4 },
  peso: { lambari: [0.05, 0.18], sardinha: [0.06, 0.2], tilapia: [0.4, 1.6], robalo: [1.2, 5], traira: [0.8, 3.2], garoupa: [4, 18], atum: [20, 90], dourado: [3, 9] },
  vigor: { lambari: 0.5, sardinha: 0.5, tilapia: 1, robalo: 1, traira: 2, garoupa: 2, atum: 4, dourado: 6 },
  cor: { lambari: ['#b8c4cc', '#7a8a96'], tilapia: ['#8a9a7a', '#5a6a4a'], traira: ['#6a5a3a', '#3a2a1a'], sardinha: ['#a8c8e0', '#5a7a9a'], robalo: ['#c8d0d8', '#4a5a6a'], garoupa: ['#b06a4a', '#6a3a2a'], atum: ['#4a6a9a', '#c8d8e8'], dourado: ['#ffd040', '#c08010'] },
  vigorLancar: 0.5, // precisa ter isso de vigor para lançar
  distancias: [4, 3.4, 2.8, 2.2], // onde a boia cai (m do herói), na frente; depois procura dos lados
  lancar: 0.6, espera: [2.5, 7.5], esperaK: 1 / 1.5, janela: 0.95, janelaRaro: 0.75, folga: 0.3,
  briga: { comeco: 0.3, toque: 0.13, toqueTier: 0.018, toqueMin: 0.06, cai: 0.1, caiTier: 0.045, max: 8, toquesSeg: 14 },
  durabilidade: 150, // peixes que a vara aguenta
  dobro: 0.02, // por rank de Pescador: chance de vir mais um
  // Spots marcados (André 2026-11-08, mudou do Quimera): só se pesca dentro de um spot (a água borbulhando). O spot
  // dura "vida" s e some; "volta" s depois nasce outro no mesmo lago (em outro lugar). por = quantos ao mesmo tempo em
  // cada água (lago com pesca: true ganha "grande"). peixes[agua] = o que sai do spot nessa água. Comum: lagos, rios e
  // mar (toda hora); raro e épico: só no mar (menos e bem menos). Lambari, tilápia e traíra são só de água doce.
  raioSpot: 5, // André 2026-11-08: uns 10 m de largura
  spots: {
    comum: { nome: 'Spot comum', cor: '#7fd0ff', vida: [240, 480], volta: [5, 25], por: { doce: 1, mar: 2 }, grande: 3,
      peixes: { doce: [['lambari', 55], ['tilapia', 30], ['traira', 14]], mar: [['sardinha', 60], ['robalo', 40]] } },
    raro: { nome: 'Spot raro', cor: '#5f8cff', vida: [180, 300], volta: [180, 420], por: { mar: 1 },
      peixes: { mar: [['sardinha', 42], ['robalo', 32], ['garoupa', 17], ['atum', 9]] } },
    epico: { nome: 'Spot épico', cor: '#c070ff', vida: [120, 240], volta: [900, 1800], por: { mar: 1 },
      peixes: { mar: [['garoupa', 40], ['atum', 45], ['dourado', 15]] } },
  },
  // Radar de pesca: usado na mochila, mostra todos os spots no mapa e no minimapa por "mostra" s; recarga "recarga" s
  radar: { mostra: 180, recarga: 60 },
  // Pesca no mar (André 2026-11-13: "pode inserir a pesca no mar... uma coisa espalhada, vai ter que usar a ferramenta
  // para localizar... aí vai de barquinho"): spots soltos no mar aberto em volta dos cais, longe da margem (só de barco),
  // achados com o Radar de pesca. quantos = vagas de cada tipo; de/ate = metros do cais; margem = sem terra a menos disso.
  mar: { quantos: { comum: 8, raro: 4, epico: 2 }, de: 30, ate: 160, margem: 7, fundo: 1.5 },
};
// pedra e lenha também na Rosa, para quem quer construir sem minerar tudo (no Quimera a pedra sai das rochas do mapa)
// André 2026-11-17: "uns 80, se não ninguém corta ou cata pedra" (eram 3 e 4); 2026-11-21: compra só de emergência, 200-500 ouro
// conforme o esforço do farm (lenha 200, pedra 300). A venda ao NPC continua 1 (sem exploit).
LOJA.push({ k: 'lenha', preco: 200 }, { k: 'pedra', preco: 300 });
// Botão "Organizar" da mochila e do baú (André 2026-11-07): junta as pilhas pela metade e põe em ordem de tipo (esta
// lista), depois raridade (a melhor primeiro), reforço e nome. Equipamento segue a ordem dos lugares do corpo (LUGARES).
export const ORGANIZAR = ['equip', 'consumivel', 'tomo', 'ferramenta', 'obra', 'semente', 'material', 'outro'];

// Mato e pedras soltas da mata (pedido do André 2026-11-03, junto com os marcos do CENARIO): sorteio fixo em volta das
// árvores (cogumelo no pé, orelha-de-pau no tronco, arbusto e samambaia entre elas) e pedras na beira da estrada.
// O Godot desenha em MultiMesh por pedaços (godot-prototipo/cenario.gd); só as pedras maiores são sólidas.
// orelha-de-pau -> a árvore em que está grudada (André 2026-11-16, "cogumelos flutuando"): quando a árvore sai do mundo
// (mata nativa, NATIVAS lá embaixo), a orelha sai junto; fica de fora do JSON (não vai pela rede)
const ORELHA_DA_ARVORE = new WeakMap();
function sortearEnfeites(arvores) {
  let sem = 9157; const rnd = (a, b) => { sem = (sem * 16807) % 2147483647; return a + (sem / 2147483647) * (b - a); };
  const lista = [], solidos = [], r2 = (n) => +n.toFixed(2);
  const longeDoCaminho = (x, z, d) => !naTerras(x, z, 1) && Math.hypot(x, z) > 35 && pertoDaLinha(ESTRADA, x, z).d > d && TRILHAS.every((L) => pertoDaLinha(L, x, z).d > d - 1.5)
    && CLAREIRAS.every((c) => Math.hypot(x - c.x, z - c.z) > CLAREIRA_R + 0.5) && cenario().marcos.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + 0.5);
  for (const a of arvores) {
    const sorte = rnd(0, 1), ang = rnd(0, 6.283), sa = Math.cos(ang), ca = Math.sin(ang);
    if (sorte < 0.09) { // tufo de 3 a 6 cogumelos no pé da árvore, juntinhos (direção de arte 2026-11-04: em tufos, não soltos)
      for (let k = 0, n = 3 + Math.floor(rnd(0, 3.999)); k < n; k++) {
        const d = 0.32 * a.s + rnd(0.2, 0.75), b = ang + rnd(-0.55, 0.55);
        lista.push({ m: 'cogumelo', x: r2(a.x + Math.cos(b) * d), z: r2(a.z + Math.sin(b) * d), ry: r2(rnd(0, 6.28)), s: r2(k === 0 ? rnd(1.0, 1.3) : rnd(0.45, 0.95)) });
      }
    } else if (sorte < 0.13) { // orelha-de-pau grudada no tronco, virada para fora
      const d = 0.32 * a.s * 0.75;
      // altura no tronco: até o alto do toco (0,42 x tamanho, queda_arvore.gd), senão fica no ar quando a árvore é cortada
      const o = { m: 'orelha_de_pau', x: r2(a.x + sa * d), z: r2(a.z + ca * d), y: r2(Math.min(rnd(0.3, 0.9), 0.42 * a.s * 0.75)), ry: r2(Math.atan2(sa, ca)), s: r2(rnd(0.4, 0.6)) };
      ORELHA_DA_ARVORE.set(o, a);
      lista.push(o);
    }
    const outra = rnd(0, 1), d = rnd(1.6, 2.8), x = a.x + Math.cos(ang + 2) * d, z = a.z + Math.sin(ang + 2) * d;
    if (!longeDoCaminho(x, z, 3.2)) continue;
    if (outra < 0.13) lista.push({ m: outra < 0.035 ? 'arbusto_flor' : 'arbusto', x: r2(x), z: r2(z), ry: r2(rnd(0, 6.28)), s: r2(rnd(0.6, 1.0)) });
    else if (outra < 0.21) { // tufo de 3 a 5 samambaias encostado no tronco
      for (let k = 0, n = 3 + Math.floor(rnd(0, 2.999)); k < n; k++) {
        const b = ang + 2 + rnd(-0.7, 0.7), dd = 0.32 * a.s + rnd(0.5, 1.6);
        lista.push({ m: 'samambaia', x: r2(a.x + Math.cos(b) * dd), z: r2(a.z + Math.sin(b) * dd), ry: r2(rnd(0, 6.28)), s: r2(rnd(0.45, 0.8)) });
      }
    }
    else if (outra < 0.26) lista.push({ m: 'planta', x: r2(x), z: r2(z), ry: r2(rnd(0, 6.28)), s: r2(rnd(0.9, 1.4)) });
    else if (outra < 0.29) {
      const s = r2(rnd(0.22, 0.5)), m = ['rocha1', 'rocha2', 'rocha3'][Math.floor(rnd(0, 2.999))];
      lista.push({ m, x: r2(x), z: r2(z), ry: r2(rnd(0, 6.28)), s });
      if (s >= 0.38) solidos.push({ x: r2(x), z: r2(z), r: r2(1.2 * s), alto: r2(1.9 * s) });
      for (let k = 0, n = 3 + Math.floor(rnd(0, 2.999)); k < n; k++) { // cogumelos e samambaias encostados na pedra
        const b = rnd(0, 6.28), dd = 1.5 * s + rnd(0.1, 0.5);
        lista.push({ m: k % 2 ? 'samambaia' : 'cogumelo', x: r2(x + Math.cos(b) * dd), z: r2(z + Math.sin(b) * dd), ry: r2(rnd(0, 6.28)), s: r2(k % 2 ? rnd(0.4, 0.6) : rnd(0.5, 0.9)) });
      }
    }
  }
  // pedras na beira da estrada: uma a cada ~14 m, alternando o lado, a 4 a 5,5 m do meio (fora da terra batida)
  for (let i = 3; i < ESTRADA.length - 1; i++) {
    const [ax, az] = ESTRADA[i], [bx, bz] = ESTRADA[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let t = rnd(3, 9); t < L; t += rnd(11, 17)) {
      const lado = rnd(0, 1) < 0.5 ? -1 : 1, off = rnd(4, 5.5), x = ax + ux * t - uz * off * lado, z = az + uz * t + ux * off * lado;
      if (!dentroDoMapa({ areas: MATA.areas, corredores: MATA.corredores }, x, z, 0.5) || Math.hypot(x, z) < 40) continue;
      if (TRILHAS.some((Lt) => pertoDaLinha(Lt, x, z).d < 2.5) || cenario().marcos.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1)) continue;
      if (arvores.some((o) => Math.hypot(o.x - x, o.z - z) < 1.6)) continue;
      const s = r2(rnd(0.3, 0.6)), m = ['rocha1', 'rocha2', 'rocha3'][Math.floor(rnd(0, 2.999))];
      lista.push({ m, x: r2(x), z: r2(z), ry: r2(rnd(0, 6.28)), s });
      if (s >= 0.38) solidos.push({ x: r2(x), z: r2(z), r: r2(1.2 * s), alto: r2(1.9 * s) });
      if (rnd(0, 1) < 0.5) lista.push({ m: 'samambaia', x: r2(x + rnd(-1.2, 1.2)), z: r2(z + rnd(-1.2, 1.2)), ry: r2(rnd(0, 6.28)), s: r2(rnd(0.45, 0.7)) });
    }
  }
  return { lista, solidos };
}
// cenário da mata: peças dos marcos (ruínas, rochedos, troncos caídos...), mato solto e os sólidos de tudo (o servidor
// e o Godot colidem com eles na mesma grade das árvores da mata)
{
  const c = cenario(), e = sortearEnfeites(ARVORES_MATA); // a lista toda: o mato do resto da mata fica igual
  const fora = (o) => !naMina(o.x, o.z) && !noRelevo(o.x, o.z, 0.8);
  // pedras da beira dos lagos (pequenas, sem colisão; os juncos e as taboas o Godot desenha, relevo.gd) vêm no fim
  const pedrasLago = beiraDosLagos().filter((b) => b.tipo === 'pedra').map((b, i) => ({ m: ['rocha1', 'rocha2', 'rocha3'][i % 3], x: b.x, z: b.z, ry: b.ry, s: b.s, y: b.y ?? -0.06 }));
  MAPA_CLAREIRA.cenario = { marcos: c.marcos, pecas: c.pecas, enfeites: e.lista.filter(fora).concat(pedrasLago), solidos: [...c.solidos, ...e.solidos.filter(fora)] };
}

// ---------- pedras e galhos soltos no chão (André 2026-11-07) ----------
// Picareta e machado de pedra viraram obrigatórios para minerar e cortar (FERRAMENTAS_FAZENDA). Para o começo não
// travar (sem picareta não sai pedra), ficam pedras e galhos soltos no chão: muitos na vila de início e alguns na
// beira da estrada e das trilhas. Pega com a mão (botão Coletar, na hora, sem vigor nem ferramenta), cada um dá 1 e
// volta em COLETA.galho.volta s só para quem pegou. Dá menos que minerar ou cortar, para não valer a pena no fim do jogo.
// Sorteio fixo (servidor e Godot veem os mesmos): s0, s1... ferramentas/testes/soltos.mjs confere se cada um está no chão livre.
export const SOLTOS = (() => {
  let sem = 4243; const rnd = (a, b) => { sem = (sem * 16807) % 2147483647; return a + (sem / 2147483647) * (b - a); };
  const M = MAPA_CLAREIRA, lista = [], r2 = (n) => +n.toFixed(2);
  const longe = (l, x, z, d) => l.every((o) => Math.hypot(x - o.x, z - o.z) > d(o));
  const livre = (x, z) => dentroDoMapa(M, x, z, 2) && !noRelevo(x, z, 1.5) && !naMina(x, z, 1) && !naTerras(x, z, 2)
    && Math.hypot(x - PRACA.x, z - PRACA.z) > PRACA.r + 1.5
    && CLAREIRAS.every((c) => Math.hypot(x - c.x, z - c.z) > CLAREIRA_R + 4)
    && ((x - FORA.x) / (FORA.rx + 3)) ** 2 + ((z - FORA.z) / (FORA.rz + 3)) ** 2 > 1 // o campo dos lobos fica limpo
    && longe(M.vila.casas, x, z, (c) => Math.hypot(c.w, c.d) / 2 + 1.2) && longe(M.npcs, x, z, () => 2.5)
    && longe([...M.obstaculos, ...M.props, ...M.escadas, ...M.treino], x, z, (o) => (o.r || 0.6) + 1.2)
    && longe(M.rochas, x, z, (r) => 1.9 * r.s + 1) && longe(M.vila.arvores, x, z, (a) => 0.32 * a.s + 1)
    && longe(M.mata, x, z, (a) => 0.32 * a.s + 0.9) && longe(M.cenario.solidos, x, z, (o) => o.r + 0.8)
    && longe(M.cenario.marcos, x, z, (o) => o.r + 0.5) && longe(M.veios, x, z, () => 3) && longe(lista, x, z, () => 4);
  const por = (tipo, x, z) => { if (!livre(x, z)) return false; lista.push({ tipo, x: r2(x), z: r2(z), ry: r2(rnd(0, 6.28)) }); return true; };
  // vila: 8 galhos e 8 pedras entre as casas (dá para a picareta, o machado e a enxada)
  for (const tipo of ['galho', 'pedrinha']) for (let n = 0, t = 0; n < 8 && t < 400; t++) {
    const a = rnd(0, 6.283), d = rnd(7, 31);
    if (por(tipo, Math.cos(a) * d, Math.sin(a) * d)) n++;
  }
  // mapa: na beira da estrada e das trilhas das clareiras, de 2,5 a 4,5 m do caminho (quem anda acha)
  const beira = (L, n) => {
    for (let k = 0, t = 0; k < n && t < 200; t++) {
      const i = Math.floor(rnd(0, L.length - 1.001)), f = rnd(0, 1), [ax, az] = L[i], [bx, bz] = L[i + 1];
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1, lado = rnd(0, 1) < 0.5 ? -1 : 1, off = rnd(2.5, 4.5) * lado;
      if (por(rnd(0, 1) < 0.5 ? 'galho' : 'pedrinha', ax + dx * f - (dz / len) * off, az + dz * f + (dx / len) * off)) k++;
    }
  };
  beira(ESTRADA, 16);
  for (const L of TRILHAS) beira(L, 1);
  return lista;
})();
MAPA_CLAREIRA.soltos = SOLTOS;
COLETA.galho = { nome: 'Galho no chão', mao: true, prof: 'len', vigor: 0, tempo: 0, cargas: 1, volta: 300, da: { lenha: 1 } };
COLETA.pedrinha = { nome: 'Pedra solta', mao: true, prof: 'min', vigor: 0, tempo: 0, cargas: 1, volta: 300, da: { pedra: 1 } };

// ======================================================================================================================
// FASE 1 (André 2026-11-08/09): packs e transportes, cópia do Quimera (mesma conta, mesma capacidade, mesmos upgrades).
// Pack: o mercador faz o pack com o material dele (gasta vigor) e você leva para OUTRO mercador: quanto mais longe e
// mais forte a área, mais paga. Nas costas: anda mais devagar, não corre, não monta, não teleporta (nem Voltar para a
// vila) e, se morrer, o pack cai no chão. Carrinho, barquinho e navio levam mais.
// Material: os mesmos números do Quimera, com o material equivalente do Aethra (gel = tecido, osso = carne, frutinha =
// rabanete, pão = pão de milho, presa = fragmento, obsidiana = cristal, barra de obsidiana = barra de aço; peixe do mar
// = peixe de lago enquanto o mar não existe, FASE 3). Quem ajusta o visual depois é o André.
export const PACKS = {
  lenha: { nome: 'Pack de Lenha Nobre', custo: { lenha: 20 }, base: 45, cor: '#a0703a' },
  pedra: { nome: 'Pack de Pedra Lapidada', custo: { pedra: 18, cristal: 1 }, base: 60, cor: '#a8a29a' },
  horta: { nome: 'Pack de Temperos da Horta', custo: { rabanete: 4, cenoura: 4, tomate: 3 }, base: 85, cor: '#e8742a' },
  conserva: { nome: 'Pack de Conservas', custo: { batata: 5, milho: 4, tecido: 2 }, base: 100, cor: '#c9a46a' },
  abobora: { nome: 'Pack de Doce de Abóbora', custo: { abobora: 2, rabanete: 6, pao_milho: 2 }, base: 130, cor: '#ff9a2a' },
  couro: { nome: 'Pack de Couro Curtido', custo: { couro: 8, carne: 2 }, base: 80, cor: '#8a5a34' },
  metal: { nome: 'Pack de Barras de Metal', custo: { barra_ferro: 3, barra_cobre: 3 }, base: 140, cor: '#9aa3ad' },
  peixe: { nome: 'Pack de Peixe Salgado', custo: { lambari: 4, tilapia: 2, pedra: 3 }, base: 95, cor: '#7ab8e0' },
  perola: { nome: 'Pack de Pérolas', custo: { traira: 3, cristal: 2, tecido: 3 }, base: 150, cor: '#e8e4f4' },
  ervas: { nome: 'Pack de Ervas do Pântano', custo: { rabanete: 8, tecido: 4, fragmento: 2 }, base: 160, cor: '#6a9a3a' },
  obsid: { nome: 'Pack de Obsidiana', custo: { pedra: 25, cristal: 3, barra_ferro: 2 }, base: 190, cor: '#3a3040' },
  brasa: { nome: 'Pack de Brasa Viva', custo: { cristal: 4, carvao: 6, barra_aco: 1 }, base: 220, cor: '#d0461c' },
  // o 13º (André 2026-11-28, um mercador em cada cais): o Bartolo, do Cais Sul da Ilha, salga peixe do mar e faz sal
  sal: { nome: 'Pack de Sal Marinho', custo: { pedra: 14, tilapia: 2, tecido: 2 }, base: 120, cor: '#dcd6c8' },
  // packs iguais dos dois lados (André 2026-12-09, opção A: "do lado chamas tinha que ser alguma coisa que fosse farmado nos
  // monstros também para ficar equivalente... no lado juncal seria cobre cru"): o Seu Abel (PvP da Chama) faz carne de
  // monstro como o Bráulio (PvP da Geada), ~13 monstros e 0 vigor; o Mestre Pedrão (seguro do Juncal) faz cobre cru, ~18
  // vigor como a lenha do Joca, sem o cristal que só sai no PvP. Remoção aprovada: o Abel deixa de fazer o Doce de Abóbora
  // e o Pedrão a Pedra Lapidada; as duas receitas ficam aqui para os packs que já existem continuarem valendo na entrega.
  carne: { nome: 'Pack de Carne Defumada', custo: { carne: 6, couro: 3 }, base: 130, cor: '#9a3a2a' },
  // Carga da cidade (André 2026-12-17, comércio entre cidades): feita na Casa do Governador com CIDADE.comercio.carga do
  // armazém (sem custo na mochila); só vende na Casa do Governador de outra cidade (shared/cidade.js), nunca em mercador
  cid_comida: { nome: 'Carga de Comida', custo: {}, base: 0, cor: '#d9a441', cidade: 'comida' },
  cid_madeira: { nome: 'Carga de Madeira', custo: {}, base: 0, cor: '#8a5a2b', cidade: 'madeira' },
  cid_pedra: { nome: 'Carga de Pedra', custo: {}, base: 0, cor: '#9c968c', cidade: 'pedra' },
  cid_metal: { nome: 'Carga de Metal', custo: {}, base: 0, cor: '#7d8790', cidade: 'metal' },
  cid_tecido: { nome: 'Carga de Tecido', custo: {}, base: 0, cor: '#8b5fb8', cidade: 'tecido' },
  cobre: { nome: 'Pack de Cobre Bruto', custo: { minerio_cobre: 12 }, base: 60, cor: '#b87333' },
};
// Conta do preço (Quimera UK/VK): preco = base x dist x 1,4 x Mercador x área x 1,2 x mercado cheio.
// dist: até 462 m = 0,3 + d/140 (entre 0,3 e 3,6); depois sobe devagar até 6 (3,6 + (d - 462)/500).
// perto: pack feito a menos disso do mercador não vende ali. area: o fator da área mais forte entre a de onde saiu e a
// de entrega (pelo nível dos campos de caça em volta: niveis[i] ou mais vale areas[i]; Quimera: 1 / 1,8 / 2,9 / 4,3 / 5,9).
// mercado: cada entrega do mesmo pack no mesmo mercador conta 1 (some 1 a cada "volta" s); depois de "livres", cai
// "cai" por entrega, no mínimo "minimo". mercador: Nv 20 de Mercador = -15% de material e +25% no preço.
// vigor: o que custa fazer um pack. navio: entrega que atravessou o mar no porão do navio (regra do André: a troca mais
// cara do jogo) vale "navio" vezes mais; conta se o navio andou ao menos "navioMin" m com o pack no porão.
// k (André 2026-11-16, estudo da economia: o pack tem que render mais que caçar): era 1.4. areas.forte: a área do mercador
// vira a do campo de caça mais forte a até forte m (antes: o mais perto a até raio m; Aurora pagava área 1).
export const PACK_REGRAS = {
  k: 2.88, extra: 1.2, perto: 40, vigor: 12,
  dist: { curto: 462, a: 0.3, porM: 1 / 140, maxCurto: 3.6, porMLongo: 1 / 500, max: 6 },
  areas: { niveis: [1, 10, 30, 50, 70], fator: [1, 1.8, 2.9, 4.3, 5.9], raio: 60, forte: 250 },
  // rota segura (André 2026-12-03): pack feito e entregue dentro da área inicial paga preco fixo (+ bônus de Mercador) e
  // entra na Regra F como qualquer pack (shared/transporte.js packSeguro). false volta a conta de antes em toda rota
  segura: { ligada: true, preco: 300 },
  // tabela por zonas (André 2026-12-03, estilo ArcheAge: "se tem um mercador, eles deviam aceitar, pode até ter preço
  // diferente"): o preço do pack sai da zona de onde foi feito x zona do mercador que recebe (S = zona segura, C = PvP do
  // continente, I = Ilha do Meio, A = Aurora), nos dois sentidos, sem fórmula. curto: rota dentro da MESMA terra com menos
  // de curto m paga só a parte proporcional (preço x d / curto); atravessar o mar para outra terra paga cheio (o mar é o
  // risco). ilha/aurora: z a partir do qual o mapa é a Ilha do Meio / Aurora. Por cima: bônus de Mercador e Regra F.
  // ligada: false volta a conta antiga (distância x área x navio)
  zonas: {
    ligada: true, curto: 400, ilha: 480, aurora: 880,
    tabela: { SS: 300, SC: 1500, SI: 2500, SA: 5000, CC: 2500, CI: 3500, CA: 6000, II: 2500, IA: 5000, AA: 5000 },
  },
  mercado: { livres: 12, cai: 0.04, minimo: 0.2, volta: 7200 }, // regra F (André 2026-12-02): era livres 4, cai 0.03, minimo 0.5, volta 360 e por mercador
  mercador: { material: 0.15, preco: 0.25 },
  navio: 1.5, navioMin: 30,
  // nas costas: velocidade x0,5 da corrida (5,4 -> 2,7 m/s), sem corrida e sem montaria. André 2026-11-18: "dá uma nerfada
  // na velocidade... como se eu estivesse carregando peso mesmo... não consegue correr... só de carrinho" (era x0,68 = 3,67
  // m/s, quase o trote de 3,78, e não pesava). O servidor confere (Simulacao.posicaoCliente) e o app segue (trabalho.gd).
  // nadando com pack (André 2026-12-01: "quando eu estiver nadando com o pack, tem que ser mais lento ainda... proporcional
  // ao que acontece no chão... tem que ficar bem lento"): a mesma conta do chão (com pack 2,7 / correndo 5,4 = 0,5) vale no
  // nado: 1,4 -> 0,7 m/s boiando e 1,15 -> 0,58 submerso. Jogador (trabalho.gd), modo leve (leve.js) e bots/recrutas (passoJogador)
  costas: { vel: 0.5, nado: 0.5 },
  pegar: 2.5, // metros para pegar um pack do chão
  falar: 4, // metros do mercador para fazer ou entregar
  // Criar pack com outro nas costas (André 2026-11-30: "o carrinho tem que estar a 6, 8 metros do NPC e enquanto a barra de
  // craft tá rolando o personagem vai até o carrinho, põe o pack e volta... odeio coisas teleportando da minha mão"):
  // npc: m máximos do carrinho parado até o mercador; encosta: m do carrinho em que o herói põe o pack; anda: m/s que a
  // barrinha conta para a ida e a volta (o passo com pack); espera: s a mais que o servidor espera ele pôr e voltar.
  carrinho: { npc: 8, encosta: 2.6, anda: 1.8, espera: 25 },
};
// Veículos (Quimera): o carrinho anda a combustível na terra; o barquinho é a remo (leva só o pack das suas costas); o
// navio mercante leva 16 no porão e mais 1 nas costas. Ficam na mochila; "Colocar" põe no chão (carrinho) ou na água.
// Carrinho: vida 2500 (André 2026-11-21, emboscadas; era 400), 2,8 m/s menos 0,05 por pack acima de 2, curva 2,4 rad/s, combustível: 1 galão = 160 m, tanque de
// 50 galões (André 2026-11-09: um lugar só de combustível; 2026-11-21: de 8 para 50, cabe um pack inteiro de galão). Leva 2 packs no Nv 1 e +2 por melhoria (até Nv 4 = 8 packs). Apanhando dentro dele: o carrinho leva 110% do
// golpe e você 20%. Vida zero = quebra e os packs caem no chão. Não entra na água.
export const VEICULOS = {
  carrinho: { nome: 'Carrinho de carga', vida: 2500, vel: 2.8, perdePorPack: 0.05, packsLivres: 2, giro: 1.6, acelera: 1.3, freia: 3.5,
    curvaFechada: 1.6, curvaK: 0.3, galao: 160, tanque: 50, capacidade: 2, nivelMax: 4,
    melhorar: [null, null, { lenha: 40, barra_ferro: 8, barra_cobre: 6, couro: 6, ouro: 2000 }, { lenha: 60, barra_ferro: 14, barra_cobre: 10, couro: 10, ouro: 8000 },
      { lenha: 100, barra_ferro: 24, barra_cobre: 16, couro: 16, ouro: 25000 }],
    cantos: [[-0.8, 1.3], [0.8, 1.3], [-0.8, -2.6], [0.8, -2.6]], // [lx, lz] dos cantos: não cai do cais (transporte.js cantosForaDoCais; andar.gd CANTOS_CARRINHO)
    golpe: 1.1, heroi: 0.2, consertoQuebrado: { lenha: 8, barra_ferro: 1 }, consertoParcial: { lenha: 4 }, perto: 3.5, entregar: 12, carregar: 8 ,
    // carrinho sólido (André 2026-11-13: "não quero passar por dentro dele"; "outras pessoas também podem pular em cima"):
    // caixas [xmin, xmax, zmin, zmax, topo] em metros. trator: no espaço do carrinho (z+ = frente). carreta: no espaço do
    // engate (gira na curva); cada fileira de engradados é uma caixa (o 2º andar sobe 'andar2'). O topo vira chão
    // (shared/transporte.js topoCarrinho e godot-prototipo/terreno.gd moveis): não atravessa, pula e fica em cima.
    solido: {
      trator: [[-0.42, 0.42, 0.08, 1.32, 1.37], [-0.6, 0.6, 0.7, 1.3, 0.6], [-0.48, 0.48, -0.86, 0.08, 0.63],
        [-0.35, 0.35, -0.62, -0.23, 0.97], [-0.75, -0.48, -0.86, 0.14, 1.04], [0.48, 0.75, -0.86, 0.14, 1.04]],
      engate: [0, 0.52, -0.82], lanca: [-0.4, 0.4, -0.55, 0, 0.04], rodas: [-0.88, 0.88, 0.46], // rodas: [xmin, xmax, topo] na caçamba toda
      cacamba: { meia: 0.7, frente: -0.55, folga: 0.06, fileira: 0.62, topo: 0.68, andar2: 0.58 },
    } },
  // 2026-11-09 (André: "o barco tá muito rápido"): 5,6 -> 3,2 m/s, gira mais devagar; acelera só com as pás na água
  // (acelera) e desliza parando de remar (deriva: quanto a água freia por segundo)
  // 2026-11-13 (André: "na velocidade final tá parecendo uma lancha... a curva mais lenta"): 3,2 -> 2,1 m/s (ritmo de
  // barco a remo de verdade) e giro 1,15 -> 0,65 rad/s; a física (acelera/deriva) fica igual
  barquinho: { nome: 'Barquinho', vel: 2.1, giro: 0.45, acelera: 0.8, deriva: 0.45, pessoas: 2, packs: 0, fundo: 0.35, perto: 3.5 },
  // leme (André 2026-11-21, navio novo de 12,8 m): quem pilota fica de pé leme m atrás do meio (godot transporte.gd NAV_LEME)
  // solido (André 2026-11-21: "ele tem que ser sólido, eu posso subir em cima dele. Outras pessoas podem subir e ir
  // comigo"): o convés fica conves m acima da água; boca = [z, meia largura] do convés de popa (z-) a proa (z+), por
  // dentro da amurada (alta m acima do convés). escada: z do vão na amurada com a escada de corda de cada lado (sobe da
  // água). bordo: lugares no convés [x, z] onde os bots do time passeiam quando o dono está a bordo (perto: embarcam de
  // até perto m). Mesmos números no app (godot transporte.gd caixas_navio) e no servidor (shared/transporte.js).
  // casco (André 2026-11-28: "conseguia pegar os packs do mercante de uma distância meio absurda... não precisa ser colado
  // mas tem que estar próximo"): o porão (pôr e tirar pack) só a até casco m do costado (no convés ou no leme vale);
  // carrinho <-> porão com o carrinho a até carrinhoCasco m do costado; entregar do porão no mercador com o costado a
  // até entregarCasco m do herói. perto (18 m do meio) segue para subir no leme, guardar e consertar.
  navio: { nome: 'Navio mercante', vida: 6000, consertoQuebrado: { lenha: 30, barra_ferro: 4 }, consertoParcial: { lenha: 10 }, vel: 4, acelera: 0.9, giro: 0.5, porao: 16, fundo: 1.6, ancorar: 1.6, perto: 18, cabe: 4.5, leme: -5.15,
    casco: 3, carrinhoCasco: 8, entregarCasco: 6,
    solido: { conves: 0.9, alta: 0.85, escada: -2.0,
      boca: [[-6.3, 0.95], [-5, 1.22], [-4, 1.4], [-2, 1.58], [0, 1.62], [2, 1.54], [4, 1.2], [5, 0.9], [5.8, 0.5]],
      bordo: [[-0.9, -3.4], [0.9, -3.6], [-1.0, -0.2], [1.0, 0.2], [-0.8, 2.2], [0.8, 2.0], [-0.5, 3.9], [0.5, 4.3], [0, -2.0], [-1.1, -4.6]], perto: 30, pertoTime: 60 } },
};
// Destravar (André 2026-12-17: "um botão pra meio que resumonar o navio ou carrinho quando estiver travado... reaparece o
// mais próximo possível destravado, no máximo 10 metros... sem ter que remover os packs... um cooldown razoável"): o navio
// mercante ou o carrinho reaparece no lugar livre mais perto (min a raio m, de passo em passo; navio na água funda, carrinho
// em terra), com a carga dentro. recarga s por veículo; barra s parada; não vale em combate (dano há combate s) nem com
// inimigo a até inimigo m; dano durante a barra cancela. perto: m do veículo parado para usar a pé (navio: do meio dele).
export const DESTRAVAR = { raio: 10, min: 1, passo: 0.5, recarga: 300, barra: 5, inimigo: 15, perto: { carrinho: 6, navio: 18 } };
// itens: galão de combustível (pilha) e os veículos (um de cada, na mochila)
ITENS.galao = { nome: 'Combustível', mat: true, pilha: 20, venda: 4, desc: 'Galão pro carrinho de carga. Cada um roda uns 160 m. Toque no carrinho pra abastecer.' };
ITENS.carrinho = { nome: 'Carrinho de carga', pilha: 1, venda: 60, ferramenta: 'carrinho', usar: { veiculo: 'carrinho' },
  desc: 'Carrinho a combustível. Leva 2 packs (melhore na bancada até 8), e você ainda leva 1 nas costas. Quebra se apanhar muito dos monstros, mas dá pra consertar. Use na mochila pra colocar no chão.' };
ITENS.barquinho = { nome: 'Barquinho', pilha: 1, venda: 40, ferramenta: 'barquinho', usar: { veiculo: 'barquinho' },
  desc: 'Barco de madeira pra 2 pessoas, a remo. Chegue na beira da água e use na mochila. Leva só o pack das suas costas.' };
ITENS.navio = { nome: 'Navio mercante', pilha: 1, venda: 4000, ferramenta: 'navio', usar: { veiculo: 'navio' },
  desc: 'Leva 16 packs no porão (mais 1 nas costas). Na beira de água funda, use na mochila pra pôr na água; você pilota e ancora em qualquer margem. Fazer custa 40.000 de ouro e precisa Nv 60.' };
// receitas (Quimera: na bancada). varios: dá para ter mais de um (o galão). nivel e ouro: o navio pede Nv 60 e 40.000.
FERRAMENTAS_FAZENDA.galao = { custo: { carvao: 2, tecido: 1 }, bancada: true, para: 'abastecer', varios: true };
// Pó de rastreio (André 2026-11-22: "uma skill ou ferramenta que eu conseguisse detectar os Geada no mapa... por 5 minutos...
// a cada 30 minutos... podia ter um custo"): gasta um por uso; GUERRA.radar diz quanto tempo mostra e a recarga
ITENS.rastreio = { nome: 'Pó de rastreio', pilha: 10, venda: 6, usar: { radarGuerra: true },
  desc: 'Use na mochila: por 5 minutos, todos da outra raça aparecem em vermelho no mapa e no minimapa. Gasta um por uso; recarga de 30 minutos.' };
FERRAMENTAS_FAZENDA.rastreio = { custo: { cristal: 2, carvao: 1 }, bancada: true, para: 'rastreio', varios: true };
FERRAMENTAS_FAZENDA.carrinho = { custo: { lenha: 30, barra_ferro: 6, barra_cobre: 4, couro: 4 }, bancada: true, para: 'carrinho' };
FERRAMENTAS_FAZENDA.barquinho = { custo: { lenha: 30, couro: 4 }, bancada: true, para: 'barquinho' };
FERRAMENTAS_FAZENDA.navio = { custo: { lenha: 400, barra_ferro: 40, barra_cobre: 30, couro: 40 }, bancada: true, para: 'navio', nivel: 60, ouro: 40000 };
// Mercadores de pack (FASE 1: poucos, só para testar a economia no mapa de hoje; a FASE 2 espalha de novo, mais longe).
// FASE 2 (André 2026-11-08: "reduzir a quantidade de mercadores... spots mais distantes para valorizar a viagem e o
// combustível"): 6 mercadores (o Quimera tinha 12), nos cantos do mapa: Pedrão no noroeste, Malaquias ao pé da montanha,
// Sálvia no sul do meio, Bráulio no sudeste (perto dos campos Nv 28-30, paga mais), Joca na vila e Nico no Lago Grande.
// Humanos com o corpo do herói e roupa medieval (CLAUDE.md). merch = o pack que ele faz; todos compram os packs dos outros.
// Troca aprovada (André 2026-12-02: "pega aí 2 NPC de lá e joga lá pro lado juncal, só 2... uma trade relativamente fácil
// no lado chamas e uma no lado juncal... distância e valor mais ou menos igual"): a Geada não tinha mercador do lado dela e
// a caravana dos clãs Geada atravessava o mapa até a Clareira. O Malaquias (era 104, -30) foi para o pátio das carroças do
// Juncal e o Bráulio (era 206, 166) para a ponta leste da Estrada do Leste, o lado contrário ao da Clareira: 143 m, paga
// 1.858 / 1.062 (a Chama fica com Joca, Pedrão, Sálvia e Nico: Pedrão <-> Nico, 204 m, 1.055 / 1.671). raca: 'geada' =
// a caravana de clã bot só usa mercador do lado da raça dela (shared/caravana.js rotaCaravana); o jogador usa todos.
// Packs na área de combate (André 2026-12-03, proposta aprovada: "jogar tudo pra área de combate... só ficar um mercador
// na área segura do lado chama e um do lado juncal... opção inicial para quem está começando"): na área inicial ficam só o
// Joca (Clareira) e o Pedrão, que foi para o pátio das carroças do Juncal (o lugar do Malaquias; pedra é material de
// iniciante, metal pede fornalha); a rota entre os dois paga PACK_REGRAS.segura. O Malaquias foi para o nordeste (estrada
// do covil, depois da ponte do Juncos) e a Dona Sálvia para o noroeste (estrada do campo Nv 44): lugares planos, colados
// em estrada que já existia (o mapa não muda) e longe dos campos (nivelArea 1: caravana de qualquer nível usa). O Nico
// deixa de ser mercador (semPack, remoção aprovada): fica no mesmo lugar como pescador. A Dona Marta fica no cais.
// antes: o lugar de cada um antes da mudança (o sorteio das árvores do mundo usa ele, para nenhuma árvore mudar de índice)
export const MERCADORES_PACK = [
  { id: 'm_lenha', nome: 'Seu Joca', merch: 'lenha', x: 20, z: 10, ry: -1.6, visual: 'cabelo_m', veste: { tunica: 0x6b4a2e, faixa: 0x3a2616 }, tinta: { cabelo: 0x5a3a22, roupa: 0x6b4a2e, calca: 0x3a3028 } },
  { id: 'm_pedra', nome: 'Mestre Pedrão', merch: 'cobre', x: 560, z: 74, ry: 3.14, antes: [-40, -30], mundo: true, visual: 'cabelo_m', escala: 1.1, veste: { tunica: 0x8a8580, faixa: 0x4a4640 }, tinta: { cabelo: 0x3a3a3a, roupa: 0x7a756e, calca: 0x3a3630 } },
  { id: 'm_metal', nome: 'Malaquias', merch: 'metal', x: 660, z: -146, ry: 1.6, antes: [560, 74], raca: 'geada', mundo: true, visual: 'cabelo_m', veste: { tunica: 0x5a6068, faixa: 0x2a2a2a }, tinta: { cabelo: 0x2a2420, roupa: 0x5a6068, calca: 0x2f2a24 } },
  { id: 'm_horta', nome: 'Dona Sálvia', merch: 'horta', x: -404, z: -220, ry: -1.6, antes: [56, 126], mundo: true, visual: 'vivi', veste: { tunica: 0x5f8f3a, saia: 0x5f8f3a, ate: 'canela', faixa: 0xe8742a }, tinta: { cabelo: 0x6a4a2a, roupa: 0x6f9a44, calca: 0x4a3c2c } },
  { id: 'm_peixe', nome: 'Pescador Nico', merch: 'peixe', x: -14, z: 172, ry: 2.8, semPack: true, visual: 'cabelo_m', veste: { tunica: 0x3a5a7a, faixa: 0xd9d2c6 }, tinta: { cabelo: 0xd9d2c6, roupa: 0x3a5a7a, calca: 0x2f4a6a } },
  { id: 'm_couro', nome: 'Bráulio Curtidor', merch: 'couro', x: 703, z: 64, ry: -0.46, raca: 'geada', mundo: true, visual: 'cabelo_m', escala: 1.05, veste: { tunica: 0x8a5a34, faixa: 0x3a2616 }, tinta: { cabelo: 0x3a2616, roupa: 0x8a5a34, calca: 0x3a2a20 } },
];
// os mercadores de pack entram na lista de NPCs do mapa (depois do sorteio das árvores e dos soltos, para nada mudar de
// lugar; as posições acima foram conferidas longe de árvore, pedra, veio e solto)
MAPA_CLAREIRA.npcs.push(...MERCADORES_PACK.map((n) => (n.semPack ? { ...n, merch: undefined, roupa: 'peitoral0,calca0,botas0', acoes: [], // o Nico (2026-12-03): pescador, sem pack
  falas: ['Os packs agora são feitos longe daqui, onde tem briga. Eu fico com a minha vara.', 'Peixe bom é peixe de lago calmo.'] }
  : { ...n, nome: `${n.nome}, mercador`, roupa: 'peitoral0,calca0,botas0', funcao: 'pack', acoes: ['pack'],
  falas: [`Eu faço o ${PACKS[n.merch].nome}. Traga o material e leve pra bem longe: quanto mais longe, mais paga!`,
    'Pack de outro mercador? Me entregue que eu pago bem. Pack feito aqui eu não compro.'] })));

export const TUNEIS_MUNDO = []; // túneis das cavernas do mundo grande (shared/caverna.js montarCaverna)
// FASE 3, Parte 3 (André 2026-11-08): o mundo grande (shared/mundo.js) em volta do mapa de hoje. A grade sai das áreas
// andáveis de hoje (ali ela vale 0, nada muda); depois disso a terra dos continentes também é andável (até a água pela
// cintura na praia) e o mar vira água de verdade (relevo.js noLago). andavelMundo não vai para o JSON (não enumerável).
{
  const G = montarMundo(MAPA_CLAREIRA);
  usarMundo(G);
  // Parte 8: os túneis das cavernas do mundo grande (shared/mundo.js CAVERNAS_MUNDO): chão e teto de cada uma valem
  // para todo mundo (shared/terreno.js altura e teto)
  for (const def of defsDasCavernas()) TUNEIS_MUNDO.push(registrarTunel(montarCaverna((x, z) => alturaMundo(G, x, z), def)));
  // parede invisível (André 2026-12-07: "tem alguma coisa invisível que bloqueia... uma área relativamente grande"): o
  // chão que sobe depois da costa (morro da boca da caverna, aplainar, cais) caía em célula marcada como mar (terra 0)
  // e não era andável, mas aparece como terra. Agora vale o chão que se vê: seco é acima de -0,9 dentro da grade
  // (terraEm só para saber de qual terra é). Mesma conta no app (terreno.gd terra_mundo)
  const seco = (x, z) => alturaMundo(G, x, z) > -0.9 && dentroDaGrade(G, x, z);
  Object.defineProperty(MAPA_CLAREIRA, 'andavelMundo', { enumerable: false, value: (x, z, margem = 0) => seco(x, z)
    && (margem <= 0 || (seco(x + margem, z) && seco(x - margem, z) && seco(x, z + margem) && seco(x, z - margem))) });
}

// ---------- Dungeons de Aethra, fase 2 (André 2026-12-03): as grutas do mundo grande viram dungeons ----------
// O túnel de cada gruta continua igual (o covil e a sala do minério ficam ANTES do selo, de graça); o selo fica no fim do
// túnel e a dungeon de grade começa ali (a boca 5 m depois do fim). O layout é o do mapa aprovado (mapas.py), girado
// (flip/rot) para a dungeon toda ficar debaixo de terra, sem passar por baixo do mar, e funda o bastante (base) para ter
// pelo menos 6 m de rocha por cima do teto (ferramentas/dungeons/gerar-mundo.mjs). A rampa da boca é automática
// (shared/dungeon.js rampaDaBoca, até 25°).
function dungeonDoMundo(def, tunelId) {
  const T = TUNEIS_MUNDO.find((t) => t.id === tunelId); if (!T) return null;
  const f = T.amostras[T.amostras.length - 1];
  def.origem = { x: f.x, z: f.z, y: f.y, dx: f.dx, dz: f.dz };
  def.tunel = tunelId;
  def.porta = +(f.s - 2.5).toFixed(2); // o selo, 2,5 m antes do fim do túnel
  def.rampaAuto = !def.poco; // D4: poço em vez de rampa (a ilha é pequena demais para a descida)
  Object.defineProperty(def, 'T', { enumerable: false, value: T });
  registrarDungeon(montarDungeon(def));
  DUNGEONS.push(def);
  return def;
}
// D2 Toca dos Velados (Gruta da Serra do Norte, Nv 46): mapa semente 23 v2 (André 2026-12-03: maior, com parkour; 17
// salões, 14 ondas), gerar-mundo.mjs flip 1, giro -150°
export const DUNGEON_VELADOS = dungeonDoMundo({
  id: 'velados', nome: 'Toca dos Velados', desc: 'A gruta da Serra do Norte. Lobos e maws caçam no escuro para Hrodo, o Velado Caçador, e um Velado guarda o salão do meio.', semente: 23, semParkour: true, // André 2026-12-09: sem parkour, como a Coração de Cristal
  base: -22.5,
  nos: [
    { x: 0, y: 5, r: 6, h: 0, tipo: 'boca' },
    { x: 45.25, y: 18.52, r: 12.62, h: -2, tipo: 'sala' },
    { x: 83.31, y: 0.35, r: 8.09, h: 0, tipo: 'sala' },
    { x: 117.89, y: 10.91, r: 8.07, h: 3, tipo: 'sala' },
    { x: 146.28, y: 42.82, r: 8.43, h: 3, tipo: 'sala' },
    { x: 157.11, y: 83.3, r: 10.56, h: -4, tipo: 'sala' },
    { x: 190.72, y: 107.51, r: 10.86, h: -0.5, tipo: 'sala' },
    { x: 198, y: 60.46, r: 11.1, h: -0.5, tipo: 'sala' },
    { x: 215.09, y: 14.27, r: 9.19, h: -0.5, tipo: 'sala' },
    { x: 252.56, y: 14.65, r: 8.28, h: -0.5, tipo: 'sala' },
    { x: 276.5, y: 45.39, r: 10.69, h: -9.5, tipo: 'sala' },
    { x: 237.79, y: 62.02, r: 9.73, h: -12, tipo: 'sala' },
    { x: 269.22, y: 87.8, r: 16, h: -11, tipo: 'chefe' },
  ],
  arestas: [
    { a: 0, b: 1 },
    { a: 1, b: 2, obs: 'deg' },
    { a: 2, b: 3, obs: 'esc' },
    { a: 3, b: 4, obs: 'pul' },
    { a: 4, b: 5, obs: 'bur' },
    { a: 5, b: 6, obs: 'esc' },
    { a: 6, b: 7 },
    { a: 7, b: 8, obs: 'pul' },
    { a: 8, b: 9, obs: 'deg' },
    { a: 9, b: 10, obs: 'bur' },
    { a: 10, b: 11 },
    { a: 11, b: 12 },
  ],

  passe: { k: 'passe_velados', usa: { fragmento: 40, selo_partido: 3, barra_aco: 6 } },
  corrida: {
    nivel: 46, nv: [44, 48],
    fogueiras: [4, 8, 10],
    ondas: [
      { no: 1, m: [['maw', 3], ['lobo', 2]] },
      { no: 2, m: [['maw', 5], ['lobo', 2]] },
      { no: 3, m: [['lobo', 5], ['maw', 2]] },
      { no: 5, m: [['lobo', 3], ['maw', 2]] },
      { no: 6, m: [['warrok', 1], ['lobo', 2]], elite: true, aviso: 'Um Velado guarda o salão! Cuidado' },
      { no: 7, m: [['maw', 3], ['lobo', 1]] },
      { no: 8, m: [['maw', 5], ['lobo', 1]] },
      { no: 9, m: [['maw', 4], ['lobo', 1]] },
      { no: 10, m: [['lobo', 5], ['maw', 2]] },
      { no: 11, m: [['lobo', 3], ['maw', 1]] },
      { no: 12, chefe: 'hrodo' },
    ],
    reliquias: { epica: 0.08 },
    mitico: 0.015,
    catEpico: false,
  },
}, 'cav_serra_norte');
// D3 Rio Subterrâneo (Gruta dos Juncos, Nv 50): v2 maior (André 2026-12-03: "só 9 ondas, é muito pequena" e quer parkour
// natural): ~760 m de caminho, escalada, degraus, buraco e pulo entre pedras a cada 2 salões, 15 ondas, 3 fogueiras.
// Mapa: ferramentas/dungeons/mapas.py semente 37 + gerar-mundo.mjs (flip 1, giro 120°: 6 m de rocha por cima, nada no mar)
export const DUNGEON_RIO = dungeonDoMundo({
  id: 'rio', nome: 'Rio Subterrâneo', desc: 'Embaixo do Rio dos Juncos corre um rio escondido. As maws fazem ninho nas margens e a Mãe-Maw, rainha do rio, espera no último salão.', semente: 37, semParkour: true, // André 2026-12-09: sem parkour, como a Coração de Cristal
  base: -34,
  nos: [
    { x: 0, y: 5, r: 6, h: 0, tipo: 'boca' },
    { x: -29.34, y: 29.22, r: 11.41, h: 1, tipo: 'sala' },
    { x: -23.65, y: -13.76, r: 11.95, h: 8, tipo: 'sala' },
    { x: -44.08, y: -50.18, r: 9.81, h: 7, tipo: 'sala' },
    { x: -42.55, y: -95.8, r: 9.83, h: 0, tipo: 'sala' },
    { x: -24.62, y: -129.49, r: 8.34, h: 1.5, tipo: 'sala' },
    { x: 8.86, y: -136.77, r: 10.64, h: 1.5, tipo: 'sala' },
    { x: 37.45, y: -104.88, r: 8.07, h: 0, tipo: 'sala' },
    { x: 79.64, y: -89.21, r: 11.5, h: 2, tipo: 'sala' },
    { x: 109.75, y: -119.34, r: 11.12, h: 2, tipo: 'sala' },
    { x: 99.98, y: -159.79, r: 8.72, h: -5, tipo: 'sala' },
    { x: 58.25, y: -157.63, r: 10.19, h: -6.5, tipo: 'sala' },
    { x: 60.38, y: -192.33, r: 11.24, h: -1.5, tipo: 'sala' },
    { x: 57.2, y: -229.13, r: 8.78, h: -0.5, tipo: 'sala' },
    { x: 30.16, y: -250.27, r: 16, h: -3, tipo: 'chefe' },
  ],
  arestas: [
    { a: 0, b: 1 },
    { a: 1, b: 2, obs: 'deg' },
    { a: 2, b: 3, obs: 'pul' },
    { a: 3, b: 4, obs: 'bur' },
    { a: 4, b: 5, obs: 'esc' },
    { a: 5, b: 6, obs: 'pul' },
    { a: 6, b: 7 },
    { a: 7, b: 8, obs: 'deg' },
    { a: 8, b: 9 },
    { a: 9, b: 10, obs: 'bur' },
    { a: 10, b: 11 },
    { a: 11, b: 12, obs: 'esc' },
    { a: 12, b: 13 },
    { a: 13, b: 14 },
  ],
  passe: { k: 'passe_rio', usa: { fragmento: 55, selo_partido: 5, barra_aco: 9, couro: 12 } },
  corrida: {
    nivel: 50, nv: [48, 53],
    fogueiras: [3, 7, 12],
    vida: 1.5, // monstros com 50% a mais de vida que na D1/D2 (corrida mais longa, ~15 min para 4)
    ondas: [
      { no: 1, m: [['maw', 4]] },
      { no: 2, m: [['maw', 3], ['imp', 3]] },
      { no: 3, m: [['maw', 4], ['puglin', 2]] },
      { no: 4, m: [['imp', 5], ['maw', 1]] },
      { no: 5, m: [['warrok', 1], ['maw', 3]], elite: true, aviso: 'Uma Maw Anciã guarda o rio! Cuidado' },
      { no: 6, m: [['puglin', 4], ['imp', 3]] },
      { no: 8, m: [['maw', 4], ['imp', 3]] },
      { no: 10, m: [['maw', 6]] },
      { no: 11, m: [['puglin', 4], ['maw', 3]] },
      { no: 13, m: [['maw', 5], ['imp', 3]] },
      { no: 14, chefe: 'mae_maw' },
    ],
    reliquias: { epica: 0.20, lendaria: 0.07 },
    mitico: 0.02,
    catEpico: false,
  },
}, 'cav_juncos');
// D4 Coração de Cristal (Gruta da Ilha, Nv 62): a ilha é pequena, então a dungeon fica funda, debaixo do mar (a caverna
// é seca: terreno.gd agua_no_corpo e posicaoCliente ignoram a água lá dentro) e a boca desce por um POÇO (def.poco,
// shared/corrida.js): pisou no fundo da boca, o time aparece no salão 1; a corda no salão 1 sobe de volta.
// v3 (André 2026-12-08: "refaz do zero... esquece esse negócio de parkour... uma dungeon com calma, decente, não bugada...
// iluminada"; remoção aprovada do labirinto v2 com abismos, paredões e becos): um caminho só, sem obstáculo e sem beco,
// 14 salões largos (r 12-16) ligados por galerias de 9-10,5 m de largura e 7 m de teto, descendo devagar (no máximo ~1,5 m
// por galeria) do salão do poço até o Coração, a câmara do Titã. As ondas ficam só nos salões; os salões da fogueira
// (1, 5, 10 e a antecâmara 14) são calmos: quem cai renasce em paz. Planta conferida por ferramentas/testes/coracao-cristal.mjs
// (sem degrau, sem buraco, teto alto, rocha por cima, tudo ligado). Luz: dungeon.gd LUZ_DG.cristal (tochas a cada 5,5 m,
// cristais acesos nas paredes, luz mínima em todo canto)
// Debaixo da ILHA, não do mar (André 2026-12-08: "os bots só me seguem, mas não me ajudam" nas primeiras salas): os bots
// olham a terra e a água do mundo de cima (terraId, fundoAgua) e, com o dono "no mar", só nadavam atrás dele sem lutar.
// O poço leva para longe da boca (a boca fica na costa): todo salão e galeria ficam debaixo da terra da ilha (teste
// coracao-cristal.mjs)
export const DUNGEON_CRISTAL = dungeonDoMundo({
  id: 'cristal', nome: 'Coração de Cristal', desc: 'Cavernas de cristal vivo embaixo da Ilha do Meio. Golens e imps protegem o Titã de Cristal, o coração que faz a ilha brilhar.', semente: 41, poco: true, mar: true,
  base: -18, largCorr: 9, tetoCorr: 7,
  nos: [
    { x: 0, y: 2, r: 4, h: 0, tipo: 'boca' },
    { x: 230, y: 150, r: 12, h: 0, tipo: 'sala' }, // 1 salão do poço (chegada, fogueira)
    { x: 239.1, y: 107.5, r: 13, h: -1.5, tipo: 'sala' },
    { x: 266.3, y: 70.6, r: 13, h: -3, tipo: 'sala' },
    { x: 313, y: 77, r: 15, h: -3.5, tipo: 'sala' },
    { x: 321.2, y: 124.7, r: 12, h: -5, tipo: 'sala' }, // 5 fogueira
    { x: 282.4, y: 155.2, r: 14, h: -6.5, tipo: 'sala' },
    { x: 298.5, y: 201.5, r: 13, h: -7, tipo: 'sala' },
    { x: 291.9, y: 246, r: 16, h: -8.5, tipo: 'sala' }, // 8 o salão grande (elite)
    { x: 263, y: 284.4, r: 12, h: -9, tipo: 'sala' },
    { x: 229.3, y: 315.7, r: 14, h: -10.5, tipo: 'sala' }, // 10 fogueira
    { x: 184.8, y: 309.2, r: 13, h: -11, tipo: 'sala' },
    { x: 160.6, y: 270.5, r: 14, h: -12.5, tipo: 'sala' },
    { x: 169.7, y: 228.1, r: 12, h: -13, tipo: 'sala' }, // 13 elite
    { x: 203.7, y: 198.9, r: 12, h: -14, tipo: 'sala' }, // 14 antecâmara (fogueira)
    { x: 241.7, y: 231.9, r: 18, h: -16, tipo: 'chefe' }, // 15 o Coração
  ],
  arestas: [
    { a: 1, b: 2 }, { a: 2, b: 3 }, { a: 3, b: 4 }, { a: 4, b: 5 }, { a: 5, b: 6 }, { a: 6, b: 7 }, { a: 7, b: 8 },
    { a: 8, b: 9 }, { a: 9, b: 10 }, { a: 10, b: 11 }, { a: 11, b: 12 }, { a: 12, b: 13 }, { a: 13, b: 14 }, { a: 14, b: 15 },
  ],
  passe: { k: 'passe_cristal', usa: { fragmento: 75, selo_partido: 8, cristal: 12, barra_aco: 6 } },
  corrida: {
    nivel: 62, nv: [60, 65],
    fogueiras: [1, 5, 10, 14],
    vida: 1.6,
    ondas: [
      { no: 2, m: [['imp', 5]] },
      { no: 3, m: [['golem', 3], ['imp', 3]] },
      { no: 4, m: [['golem', 5], ['imp', 4]] },
      { no: 6, m: [['imp', 5], ['golem', 3]] },
      { no: 7, m: [['golem', 4], ['imp', 2]] },
      { no: 8, m: [['warrok', 1], ['golem', 4], ['imp', 3]], elite: true, aviso: 'Um Golem de Cristal guarda o salão! Cuidado' },
      { no: 9, m: [['imp', 5], ['golem', 2]] },
      { no: 11, m: [['golem', 5], ['imp', 2]] },
      { no: 12, m: [['imp', 6], ['golem', 4]] },
      { no: 13, m: [['warrok', 1], ['golem', 3], ['imp', 2]], elite: true, aviso: 'Outro Golem de Cristal! O Coração está perto' },
      { no: 15, chefe: 'tita_cristal' },
    ],
    reliquias: { epica: 0.25, lendaria: 0.09 },
    mitico: 0.025,
    catEpico: false,
  },
}, 'cav_ilha');

// D5 Forja Afundada (Gruta de Aurora, Nv 80, André 2026-12-03): a forja dos anões que a terra engoliu, longa (17 ondas,
// 4 tipos de obstáculo) e com o Cinzaréu, um dragão que dormia no calor da forja.
// Mapa: mapas.py semente 53 (v2) + gerar-mundo.mjs (flip -1, giro 0°, 6 m de rocha)
export const DUNGEON_FORJA = dungeonDoMundo({
  id: 'forja', nome: 'Forja Afundada', desc: 'Uma forja antiga engolida pela Serra de Aurora. Golens de pedra, o Golem de Magma com a bola de fogo e, no fundo, Cinzaréu, o Dragão da Forja.', semente: 53, semParkour: true, // André 2026-12-09: sem parkour, como a Coração de Cristal
  base: -8.5,
  nos: [
    { x: 0, y: 5, r: 6, h: 0, tipo: 'boca' },
    { x: 38.34, y: 12.8, r: 11.09, h: 0, tipo: 'sala' },
    { x: 77.92, y: 31.62, r: 12.68, h: 2, tipo: 'sala' },
    { x: 108.28, y: 13.7, r: 11.64, h: 7, tipo: 'sala' },
    { x: 145.8, y: 36.55, r: 8.85, h: 4.5, tipo: 'sala' },
    { x: 136.32, y: 72.81, r: 8.63, h: -2.5, tipo: 'sala' },
    { x: 122.11, y: 109.95, r: 12.26, h: -4.5, tipo: 'sala' },
    { x: 78.15, y: 116.62, r: 9.66, h: 0.5, tipo: 'sala' },
    { x: 31.19, y: 116.73, r: 10.77, h: -2, tipo: 'sala' },
    { x: -13.65, y: 119.84, r: 11.79, h: -2, tipo: 'sala' },
    { x: -59.26, y: 110.4, r: 9.16, h: 0, tipo: 'sala' },
    { x: -72.74, y: 73.55, r: 10.08, h: -4, tipo: 'sala' },
    { x: -101.08, y: 46.33, r: 12.91, h: -6.5, tipo: 'sala' },
    { x: -143.4, y: 39.55, r: 9.95, h: -13.5, tipo: 'sala' },
    { x: -162.34, y: 77.56, r: 9.14, h: -13.5, tipo: 'sala' },
    { x: -184.14, y: 107.48, r: 16, h: -16, tipo: 'chefe' },
  ],
  arestas: [
    { a: 0, b: 1 },
    { a: 1, b: 2, obs: 'deg' },
    { a: 2, b: 3, obs: 'esc' },
    { a: 3, b: 4 },
    { a: 4, b: 5, obs: 'pul' },
    { a: 5, b: 6 },
    { a: 6, b: 7, obs: 'esc' },
    { a: 7, b: 8 },
    { a: 8, b: 9, obs: 'pul' },
    { a: 9, b: 10, obs: 'deg' },
    { a: 10, b: 11, obs: 'bur' },
    { a: 11, b: 12 },
    { a: 12, b: 13, obs: 'pul' },
    { a: 13, b: 14 },
    { a: 14, b: 15 },
  ],
  passe: { k: 'passe_forja', usa: { fragmento: 95, selo_partido: 11, cristal: 18 } },
  corrida: {
    nivel: 80, nv: [78, 84],
    fogueiras: [5, 10, 12],
    vida: 1.7,
    ondas: [
      // golens de pedra e de magma misturados e o Golem de Magma líder (bola de fogo) no lugar do Warrok (André 2026-12-14:
      // "a dungeon misturar... golems de pedra e os golems de magma também"; card: Forja e Clareira dos Golens)
      { no: 1, m: [['maw', 4], ['imp', 3]] },
      { no: 2, m: [['imp', 5], ['golem_pedra', 2]] },
      { no: 3, m: [['imp', 6], ['golem_pedra', 1], ['golem', 1]] },
      { no: 4, m: [['imp', 6], ['maw', 2]] },
      { no: 5, m: [['golem_pedra', 3], ['golem', 1], ['imp', 3]] },
      { no: 7, m: [['imp', 5], ['golem_pedra', 2], ['golem', 1]] },
      { no: 10, m: [['golem_lider', 1], ['golem_pedra', 3]], elite: true, aviso: 'O Golem de Magma guarda a forja! Cuidado com a bola de fogo' },
      { no: 11, m: [['golem_pedra', 3], ['golem', 1], ['imp', 3]] },
      { no: 13, m: [['maw', 6], ['imp', 2]] },
      { no: 14, m: [['golem_pedra', 4], ['golem', 2], ['maw', 1]] },
      { no: 15, chefe: 'cinzareu' },
    ],
    reliquias: { epica: 0.30, lendaria: 0.12 },
    mitico: 0.05,
    catEpico: false,
  },
}, 'cav_aurora');

// D6 Santuário de Vesper (Gruta da Névoa, Nv 100, André 2026-12-03): o templo escondido de Vesper, a mais longa
// (19 ondas, 4 fogueiras) e com o Arauto de Vesper no altar.
// Mapa: mapas.py semente 67 (v2) + gerar-mundo.mjs (flip 1, giro -150°, 6,5 m de rocha; o giro -105° caía por cima da Forja)
export const DUNGEON_VESPER = dungeonDoMundo({
  id: 'vesper', nome: 'Santuário de Vesper', desc: 'No fundo da Névoa fica o santuário de Vesper. Imps, lobos e Warroks servem o Arauto de Vesper, a Voz da Névoa. A dungeon mais difícil de Aethra.', semente: 67, semParkour: true, // André 2026-12-09: sem parkour, como a Coração de Cristal
  base: -10,
  nos: [
    { x: 0, y: 5, r: 6, h: 0, tipo: 'boca' },
    { x: 46.74, y: -9.28, r: 8.37, h: 0, tipo: 'sala' },
    { x: 88.32, y: -9.92, r: 9.33, h: -7, tipo: 'sala' },
    { x: 127.98, y: 18.27, r: 11.33, h: -4.5, tipo: 'sala' },
    { x: 162.88, y: -16.59, r: 10, h: -2.5, tipo: 'sala' },
    { x: 159.9, y: 34.18, r: 12.86, h: 0, tipo: 'sala' },
    { x: 192.53, y: 72.11, r: 9.17, h: -9, tipo: 'sala' },
    { x: 213.18, y: 31.18, r: 8.68, h: -11.5, tipo: 'sala' },
    { x: 212.28, y: -5.97, r: 11.68, h: -6.5, tipo: 'sala' },
    { x: 243.33, y: -42.57, r: 8.31, h: -11.5, tipo: 'sala' },
    { x: 267.12, y: -3.24, r: 12.93, h: -14, tipo: 'sala' },
    { x: 241.12, y: 38.78, r: 8.48, h: -9, tipo: 'sala' },
    { x: 285, y: 52.02, r: 9.35, h: -11, tipo: 'sala' },
    { x: 320.6, y: 24.29, r: 8.7, h: -13.5, tipo: 'sala' },
    { x: 359.25, y: -2.04, r: 16, h: -12.5, tipo: 'chefe' },
  ],
  arestas: [
    { a: 0, b: 1 },
    { a: 1, b: 2, obs: 'bur' },
    { a: 2, b: 3, obs: 'esc' },
    { a: 3, b: 4, obs: 'pul' },
    { a: 4, b: 5, obs: 'esc' },
    { a: 5, b: 6, obs: 'bur' },
    { a: 6, b: 7, obs: 'pul' },
    { a: 7, b: 8, obs: 'esc' },
    { a: 8, b: 9, obs: 'deg' },
    { a: 9, b: 10 },
    { a: 10, b: 11, obs: 'pul' },
    { a: 11, b: 12, obs: 'pul' },
    { a: 12, b: 13 },
    { a: 13, b: 14 },
  ],
  passe: { k: 'passe_vesper', usa: { fragmento: 120, selo_partido: 15, cristal: 24 } },
  corrida: {
    nivel: 100, nv: [96, 104],
    fogueiras: [4, 7, 10, 12],
    vida: 1.8,
    ondas: [
      { no: 1, m: [['lobo', 6], ['golem', 1]] },
      { no: 2, m: [['warrok', 4], ['lobo', 3]] },
      { no: 3, m: [['lobo', 5], ['imp', 1]] },
      { no: 5, m: [['golem', 5], ['lobo', 3]] },
      { no: 6, m: [['golem', 5], ['warrok', 1]] },
      { no: 8, m: [['golem', 5], ['lobo', 2]] },
      { no: 9, m: [['imp', 6], ['golem', 1]] },
      { no: 11, m: [['warrok', 4], ['golem', 1]] },
      { no: 13, m: [['warrok', 5], ['imp', 3]] },
      { no: 14, chefe: 'arauto_vesper' },
    ],
    reliquias: { epica: 0.35, lendaria: 0.15 },
    mitico: 0.08,
    catEpico: false,
  },
}, 'cav_nevoa');

// FASE 3, Parte 5 (André 2026-11-08: "spots de grind do 1 ao 100"): campos de caça novos nos lugares planos do mundo
// grande (shared/mundo.js LUGARES_MUNDO), mesma regra do Quimera dos campos de hoje (11 monstros, um deles chefe).
// Os bichos são os que já temos, mais fortes pelo nível (statusInimigo); em Vael misturam dois tipos por campo, na ilha
// e em Aurora também, e o chefe é sempre o Warrok. mundo: true = o app só monta os modelos quando o herói chega perto.
{
  const PAR = { vael: [['lobo', 'golem'], ['maw', 'lobo'], ['golem', 'imp'], ['maw', 'golem']], ilha: [['maw', 'lobo'], ['golem', 'maw']], aurora: [['golem', 'maw'], ['lobo', 'maw'], ['maw', 'golem']] };
  const REGIAO = { vael: 'Vael', ilha: 'Ilha do Meio', aurora: 'Aurora' };
  const NOME = { lobo: 'Lobos', golem: 'Golens', maw: 'Maws', imp: 'Imps', puglin: 'Puglins' };
  // os veios pequenos de cada campo (shared/mundo.js lugaresDeMina) entram nas zonas de mineração, depois das de hoje
  // NOME_VEIO e o lugar de cada spot (LUGAR_DO_VEIO) ficam junto de MINA, lá em cima
  const VOLTA_VEIO = { pedra: 240, cobre: 360, ferro: 420, cristal: 480 };
  for (const L of LUGARES_MUNDO.filter((l) => l.tipo === 'mina')) {
    const z = { id: L.id, nome: nomeDoVeio(L.minerio, L.perto), tipo: L.minerio, x: L.x, z: L.z, r: L.r, veios: 3, volta: VOLTA_VEIO[L.minerio], pequeno: true, mundo: true };
    MINA.push(z); VEIOS.push(...veiosDaZona(z));
  }
  let n = 0;
  for (const L of LUGARES_MUNDO.filter((l) => l.tipo === 'caca')) {
    const [a, b] = PAR[L.terra][n++ % PAR[L.terra].length];
    CACA.push({ id: L.id, nome: `Campo dos ${NOME[a]} e ${NOME[b]} (${REGIAO[L.terra]})`, nivel: L.nivel, bicho: a, x: L.x, z: L.z, r: L.r - 2, mundo: true,
      n: 11, tipos: [...Array(5).fill(a), ...Array(5).fill(b), 'warrok'], ...CACA_RITMO, longe: 6, corpo: 2.2, ate: 0.85 });
  }
  // Parte 8 (André 2026-11-09): dentro de cada caverna do mundo grande, a primeira sala é um covil (monstros de pedra
  // e de sombra do nível da região, um pouco acima do campo de fora, e um Warrok) e a segunda tem o minério bom da
  // região (ferro em Vael, cristal na ilha e em Aurora), mais farto que os veios de fora. tunel = id da caverna: o
  // monstro e a pedra ficam no chão dela (o servidor prende o monstro no túnel, Simulacao.prenderNoTunel).
  const FORMA = CAVERNA_MUNDO_FORMA;
  for (const C of TUNEIS_MUNDO) {
    const L = LUGARES_MUNDO.find((l) => l.id === C.id), [s1, s2] = FORMA.salas, p1 = pontoDoTunel(s1.s, 0, C), p2 = pontoDoTunel(s2.s, 0, C);
    CACA.push({ id: C.id, nome: `Covil da ${L.nome} (${REGIAO[L.terra]})`, nivel: L.nivel, bicho: 'golem', x: +p1.x.toFixed(2), z: +p1.z.toFixed(2), r: 6, tunel: C.id, mundo: true,
      n: 6, tipos: ['golem', 'golem', 'maw', 'maw', 'golem', 'warrok'], ...CACA_RITMO, longe: 5, corpo: 2.2, ate: 1 });
    const tipo = L.terra === 'vael' ? 'ferro' : 'cristal';
    const z = { id: `m_${C.id}`, nome: `${NOME_VEIO[tipo]} da ${L.nome}`, tipo, x: +p2.x.toFixed(2), z: +p2.z.toFixed(2), r: 4.6, veios: 4, volta: VOLTA_VEIO[tipo], pequeno: true, mundo: true, tunel: C.id };
    MINA.push(z);
    VEIOS.push(...veiosDaZona(z).map((v) => ({ ...v, y: +noTunel(C, v.x, v.z).y.toFixed(3) })));
  }
}

// Bosses de mundo (BOSSES_MUNDO, acima): cada um é um "campo" de 1 vaga (o boss) mais as vagas de quem ele chama, no
// meio da arena dele. O servidor faz nascer pela hora salva (Simulacao.passoBosses), nunca pela regra dos campos.
for (const A of ARENAS_BOSS) {
  const B = BOSSES_MUNDO[A.id];
  if (!B || B.ativo === false) continue;
  CACA.push({ id: `boss_${A.id}`, nome: `${B.nome}, ${B.titulo}`, nivel: B.nivel, bicho: B.tipo, x: A.x, z: A.z, r: A.r, mundo: true, boss: A.id,
    visual: { esc: B.esc, cor: B.cor, nome: B.nome, tinta: B.tinta ?? 0.55 }, n: 1 + (B.invoca?.length || 0), tipos: [B.tipo, ...(B.invoca || [])],
    passo: 1, rapido: 1, normal: 1, longe: 0, corpo: 6, ate: 0.15 });
}
// Campos da Geada Nv 1 a 30 (CAMPOS_GEADA e VEIOS_GEADA agora ficam em shared/mundo.js, para a trilha deles sair junto das outras;
// André 2026-11-27: "os geadas começam no lado do mapa que já é nível alto... deviam ter
// alguns mobs que acompanhassem o nível ali da progressão do início, pelo menos até o nível 30. Depois do 30 todo mundo
// grinda nos mesmos spots"; mapa aprovado: /mnt/project-files/geada-spots/). A mesma escada da Chama (CLAREIRAS: níveis
// e bichos), a oeste do Juncal: o Nv 1 a ~80 m dele e o nível sobe indo para a divisa. Cada um num chão quase plano
// já existente, sem árvore, pedra, veio, estrada, trilha, rio, totem nem base de clã bot dentro (a 50 m+ um do outro):
// o terreno NÃO muda (nada de aplainar nem abrir trilha). raca: 'geada' = bot da Chama não vem caçar aqui (campoAmiga).
// porta: o ponto da estrada de onde se entra a pé (sem trilha, a estrada mais perto às vezes é de outro ramo e a rota dava
// a volta pela Estrada do Norte; shared/rota.js planejarRota sai e chega por ela).
// os veios deles (regra dos campos, André 2026-11-08: "de qualquer campo de caça tem pedra e cobre por perto", até 75 m):
// 5 de pedra e 4 de cobre, uns servem a mais de um campo; chão já plano, sem árvore, estrada, rio nem base (terreno não muda)
for (const [tipo, x, z, perto] of VEIOS_GEADA) {
  const m = { id: `m_${perto}_${tipo}`, nome: nomeDoVeio(tipo, perto), tipo, x, z, r: tipo === 'pedra' ? 4.2 : 3.4, veios: 3, volta: { pedra: 240, cobre: 360 }[tipo], pequeno: true, mundo: true };
  MINA.push(m); VEIOS.push(...veiosDaZona(m));
}
for (const c of CAMPOS_GEADA) CACA.push({ id: c.id, nome: `${NOME_CLAREIRA[c.tipo]} (Juncal)`, nivel: c.nivel, bicho: c.tipo, x: c.x, z: c.z, r: CLAREIRA_R, mundo: true, raca: 'geada',
  n: 11, tipos: [...Array(10).fill(c.tipo), 'chefe'].map((t) => (t === 'chefe' && c.chefe) || t), ...CACA_RITMO, longe: 6, corpo: 2.2, ate: 0.85 });
// Ferro e cristal só na zona de PvP (André 2026-12-03: "deixar só pedra e cobre na safe, não quero nem 1 spot de ferro na
// safe; ferro e cristal sempre na zona PvP pra forçar os jogadores a ir pra elas e movimentar o mapa... uma, duas ou no
// máximo três minas grandes onde todos vão... pode pôr uns avulsos com respawn muito lento e escasso"):
// 1. os spots de ferro e cristal da área inicial (ZONA_INICIAL) viram cobre ou pedra: o lugar, as pedras e o id ficam,
//    só muda o minério (o mapa não muda). Lista fixa: ferramentas/testes/minas-pvp.mjs confere que nenhum veio de ferro ou
//    cristal ficou dentro da área inicial.
// 2. duas minas grandes, logo depois de cada ponte da fronteira (o ponto da zona PvP mais perto de todo mundo), em chão já
//    plano, sem árvore, pedra, campo de caça, rio nem caverna, a 5-15 m da estrada (o terreno não muda; nada de trilha nova):
//    ferro a oeste do Rio Claro (região que abre no Nv 30, junto com o fim da Trégua) e cristal a leste do Rio dos Juncos
//    (abre no Nv 42). Um lado de cada: a Chama atravessa para o Juncal atrás de cristal e a Geada atravessa o mapa atrás de ferro.
// 3. os spots pequenos de ferro e cristal que ficam (fora da área inicial e fora das cavernas) voltam devagar (MINAS_PVP.voltaAvulso).
// O cristal que às vezes sai junto do cobre e do ferro (COLETA.raro) também só sai fora da área inicial (Simulacao.terminarBatida).
export const MINAS_PVP = {
  // id do spot da área inicial -> minério novo (ferro vira cobre; cristal vira pedra)
  trocar: { ferro1: 'cobre', ferro2: 'cobre', ferro3: 'cobre', ferro4: 'cobre', cristal1: 'pedra', cristal2: 'pedra', cristal3: 'pedra',
    m_c_v1_ferro: 'cobre', m_c_v3_ferro: 'cobre', m_c_v5_ferro: 'cobre', m_c_v7_ferro: 'cobre', m_cav_serra_norte: 'cobre' },
  // André 2026-12-03 14:11 (remoção aprovada no cartão das 14:19, "Sim, sem mexer no clã"): "era para os recursos
  // migalhinhas ficarem nesse continente inicial e na ilha do meio e no continente principal, que é onde o jogo vai ser o
  // endgame, tem as minas abandonadas lá". As duas minas grandes saíram de Vael (-340,32 e 672,28) e foram para a Aurora,
  // na região que abre no Nv 80, perto da estrada: ferro farto só lá; em Vael só os pontinhos lentos.
  grandes: [
    { id: 'mina_ferro_oeste', nome: 'Mina Abandonada de Ferro de Aurora', tipo: 'ferro', x: 400, z: 1194, r: 13, veios: 24, volta: 420, boca: 1.86 },
    { id: 'mina_cristal_leste', nome: 'Mina Abandonada de Cristal de Aurora', tipo: 'cristal', x: 766, z: 1116, r: 11, veios: 14, volta: 480, boca: -0.49 },
    // André 2026-12-05 ("uma mina abandonada também na ilha... 60 e 65... desbloqueada depois de 60"): ferro de qualidade no
    // meio do jogo. Na Ilha do Meio, numa área que abre no Nv 60 (zona C2, missão c15); parecida com a da Aurora, mas
    // espelhada e com o sarilho do poço e um carrinho tombado (espelho: o app e as colisões viram o conjunto de lado).
    { id: 'mina_ferro_ilha', nome: 'Mina Abandonada da Ilha', tipo: 'ferro', x: 98, z: 584, r: 11, veios: 18, volta: 420, boca: -1.69, espelho: true },
  ],
  // avulsos novos (pequenos, lentos): o oeste ganha um de cristal; ferro: 2 de cada lado da zona de combate de Vael
  // (ferro5-7 e o do campo Nv 47, m_c_v9_ferro) e a Gruta dos Juncos (André 14:13: "3 ou 4 na zona de combate dos lados
  // ali, e acabou... o respawn time ser longuinho")
  avulsos: [['cristal4', 'cristal', -432, -284], ['ferro5', 'ferro', -364, 36], ['ferro6', 'ferro', -420, -332], ['ferro7', 'ferro', 700, -128]],
  voltaAvulso: 1800, // s: o spot pequeno de cristal fora da área inicial (antes 480)
  voltaFerro: 3600, // s: todo ferro de Vael (pontinhos e Gruta dos Juncos) volta em 1 h (antes 420 e 1800)
  raroSoPvp: ['cristal'], // o bônus da batida (COLETA.raro) e o drop de monstro (DROPS.mat) que não saem na área inicial (drop: André 2026-12-03 02:42)
};
{
  const V = { pedra: 240, cobre: 360 };
  for (const m of MINA) {
    const novo = MINAS_PVP.trocar[m.id]; if (!novo) continue;
    const lugar = LUGAR_DO_VEIO[m.id] ? m.id : m.id.replace(/^m_(c_[a-z]\d+)_\w+$/, '$1');
    m.tipo = novo; m.volta = V[novo];
    m.nome = m.tunel ? `${NOME_VEIO[novo]} da ${m.nome.split(' da ').slice(1).join(' da ')}` : nomeDoVeio(novo, lugar);
    for (const v of VEIOS) if (v.mina === m.id) v.tipo = novo;
  }
  for (const m of MINA) if ((m.tipo === 'ferro' || m.tipo === 'cristal') && m.pequeno && !m.tunel) m.volta = MINAS_PVP.voltaAvulso;
  for (const m of MINA) if (m.tipo === 'ferro' && (m.pequeno || m.tunel)) m.volta = MINAS_PVP.voltaFerro; // o da Gruta dos Juncos também
  // pequeno: fora do naMina (o chão já está livre; a mata não muda)
  for (const g of MINAS_PVP.grandes) { const m = { ...g, grande: true, pequeno: true, mundo: true }; MINA.push(m); VEIOS.push(...veiosDaZona(m)); }
  for (const [id, tipo, x, z] of MINAS_PVP.avulsos) {
    const m = { id, nome: nomeDoVeio(tipo, id), tipo, x, z, r: 3.4, veios: 3, volta: tipo === 'ferro' ? MINAS_PVP.voltaFerro : MINAS_PVP.voltaAvulso, pequeno: true, mundo: true };
    MINA.push(m); VEIOS.push(...veiosDaZona(m));
  }
}
// cara de mina abandonada nas minas grandes (André 2026-12-03 14:06, "Sim, com fotos antes"): do lado de longe da estrada
// (boca = rotação: o +z do conjunto aponta do meio da mina para a entrada), um morro de pedra com a entrada de madeira
// tapada com tábuas, os trilhos saindo dela, o carrinho de minério, caixotes, barris, lanternas, a carroça largada e uma
// fogueira apagada. Tudo FORA do raio dos veios (ferramentas/testes/minas-pvp.mjs: nada sólido a menos de r + 1 do meio).
// As pedras vêm do cenário (rocha1-3, com colisão); a madeira, os trilhos e o carrinho o app monta
// (godot-prototipo/mundo_terreno.gd _minas_grandes) nos mesmos lugares de MINA_ABANDONADA. Aqui só os círculos de colisão.
export const MINA_ABANDONADA = {
  // [modelo, x, z (z a partir da borda r), ry, s]: o morro atrás da entrada
  rochas: [['rocha3', 0, 7.2, 0.3, 2.6], ['rocha1', -3.6, 5.6, 1.1, 2.0], ['rocha1', 3.7, 5.8, 2.6, 1.9], ['rocha2', -6.0, 3.9, 0.7, 1.5],
    ['rocha2', 6.0, 4.2, 2.0, 1.4], ['rocha3', -1.8, 9.6, 1.9, 1.8], ['rocha2', 2.6, 9.2, 4.0, 1.6], ['rocha1', -7.6, 1.8, 2.2, 0.9], ['rocha2', 7.8, 2.0, 5.1, 0.8]],
  enfeites: [['carroca', 6.2, 0.4, 2.2, 1, 0.1], ['fogueira', -5.2, -0.2, 0, 0.9], ['toco2', -6.6, -1.4, 0.5, 0.75], ['toco2', -3.8, -1.6, 2.1, 0.7],
    ['tronco_caido', -8.4, -0.4, 1.3, 0.8]],
  // círculos sólidos das peças de madeira (x, z a partir da borda, r): moldura da entrada, carrinho, caixotes e barris
  solidos: [[-1.55, 3.5, 0.35], [1.55, 3.5, 0.35], [0, 3.8, 1.3], [0, 1.9, 0.75], [-3.1, 2.2, 0.65], [3.2, 2.6, 0.8]],
  // a da ilha (espelho): no lugar da carroça, o sarilho de um poço velho; e um carrinho tombado do lado dos trilhos
  semNoEspelho: ['carroca'], solidosEspelho: [[6.2, 0.4, 1.1], [2.4, 0.9, 0.7]],
};
{
  const C = MAPA_CLAREIRA.cenario, G = gradeDoMundo();
  for (const m of MINA) {
    if (!m.grande || m.boca == null) continue;
    const cs = Math.cos(m.boca), sn = Math.sin(m.boca), e = m.espelho ? -1 : 1; // espelho: o conjunto virado de lado (a da ilha)
    const W = (lx, lz) => [m.x + e * lx * cs + (m.r + lz) * sn, m.z - e * lx * sn + (m.r + lz) * cs];
    for (const [md, lx, lz, ry, s, rz = 0] of [...MINA_ABANDONADA.rochas, ...MINA_ABANDONADA.enfeites]) {
      if (m.espelho && MINA_ABANDONADA.semNoEspelho.includes(md)) continue;
      const [x, z] = W(lx, lz), a = m.boca + e * ry;
      C.pecas.push({ m: md, x: +x.toFixed(2), z: +z.toFixed(2), y: md.startsWith('rocha') ? -0.25 * s : 0, ry: +a.toFixed(3), s, ...(rz ? { rz } : {}) });
      const alto = +(alturaMundo(G, x, z) + Math.max(0.2, ALTO_CENARIO[md] * s)).toFixed(2); // topo no mundo (o chão ali fica a 9-14 m)
      if (SOLIDO_CENARIO[md]) C.solidos.push({ x: +x.toFixed(2), z: +z.toFixed(2), r: +(SOLIDO_CENARIO[md] * s).toFixed(2), alto });
      for (const [fx, r] of FILA_CENARIO[md] || []) C.solidos.push({ x: +(x + fx * s * Math.cos(a)).toFixed(2), z: +(z - fx * s * Math.sin(a)).toFixed(2), r: +(r * s).toFixed(2), alto });
    }
    for (const [lx, lz, r] of [...MINA_ABANDONADA.solidos, ...(m.espelho ? MINA_ABANDONADA.solidosEspelho : [])]) { const [x, z] = W(lx, lz); C.solidos.push({ x: +x.toFixed(2), z: +z.toFixed(2), r, alto: +(alturaMundo(G, x, z) + 2.2).toFixed(2) }); }
  }
}
// enfeite das arenas (André 2026-11-11: "umas ruínas assim... só para dar uma graça, mas cuidado para não travar"):
// um portal em ruínas do lado de longe da estrada e dois pilares quebrados, todos FORA da arena (o boss nunca passa da
// borda e quem está ali já foi largado por ele), então não dá para se esconder atrás nem prender o boss.
{
  const rotas = ESTRADAS_MUNDO.map((E) => E.curva).filter(Boolean);
  const C = MAPA_CLAREIRA.cenario;
  const peca = (m, x, z, ry, s, rx = 0, rz = 0, dy = 0) => {
    C.pecas.push({ m, x: +x.toFixed(2), z: +z.toFixed(2), y: dy, ry: +ry.toFixed(3), s, ...(rx ? { rx } : {}), ...(rz ? { rz } : {}) });
    const alto = +Math.max(0.2, (rx ? 0.45 : ALTO_CENARIO[m] * s) + dy).toFixed(2);
    if (SOLIDO_CENARIO[m]) C.solidos.push({ x: +x.toFixed(2), z: +z.toFixed(2), r: +(SOLIDO_CENARIO[m] * s).toFixed(2), alto });
    for (const [lx, r] of FILA_CENARIO[m] || []) C.solidos.push({ x: +(x + lx * s * Math.cos(ry)).toFixed(2), z: +(z - lx * s * Math.sin(ry)).toFixed(2), r: +(r * s).toFixed(2), alto });
  };
  for (const A of ARENAS_BOSS) {
    if (!CACA.some((c) => c.boss === A.id)) continue;
    let md = 1e9, ang = 0; // direção da estrada mais perto: o portal fica do outro lado (a entrada fica livre)
    for (const L of rotas) for (const [x, z] of L) { const d = Math.hypot(x - A.x, z - A.z); if (d < md) { md = d; ang = Math.atan2(z - A.z, x - A.x); } }
    const R = A.r + 5.5, fundo = ang + Math.PI;
    const px = A.x + Math.cos(fundo) * R, pz = A.z + Math.sin(fundo) * R, ry = Math.atan2(A.x - px, A.z - pz); // de frente para o meio
    const cs = Math.cos(ry), sn = Math.sin(ry); // as peças do CONJUNTO já vêm no tamanho dele (esc)
    for (const [m, dx, dz, dy, r2, s, rx = 0, rz = 0] of CONJUNTOS.arco.pecas) peca(m, px + dx * cs + dz * sn, pz - dx * sn + dz * cs, ry + r2, s, rx, rz, dy);
    for (const lado of [-1.15, 1.15]) {
      const a = fundo + lado, x = A.x + Math.cos(a) * (R + 0.5), z = A.z + Math.sin(a) * (R + 0.5);
      peca('pilar', x, z, a, 1.1, 0, lado > 0 ? 0.06 : -0.05, -0.9);
      peca('tijolo3', x + 1.2, z + 0.8, a + 1, 1.2, 0, 0, 0.06);
    }
  }
}

// enfeite da Arena PvP (André 2026-11-21, shared/arena.js): um anel de pilares em volta (fora da borda, ninguém se esconde
// atrás) e duas estátuas, uma atrás de cada base (a do Sol a oeste, a da Lua a leste; até 2026-11-30 Chama e Geada). O chão das bases e as cores
// dos times o app desenha quando a partida começa (godot-prototipo/arena_pvp.gd).
{
  const C = MAPA_CLAREIRA.cenario, A = ARENA_PVP;
  const peca = (m, x, z, ry, s, rz = 0, dy = 0) => {
    // André 2026-11-30 ("umas paredezinhas tão fina quanto uma folha... tem que ter pelo menos uma grossurinha"): o muro do
    // modelo (peça de casa) tem 20 cm e as pontas abertas; na arena ele sai 3x mais grosso (ez, cenario.gd) e ganha um pilar
    // de pedra em cada ponta (fecha o vão do lado e segura como coluna de ruína)
    const muro = m === 'parede' || m === 'parede_janela';
    C.pecas.push({ m, x: +x.toFixed(2), z: +z.toFixed(2), y: dy, ry: +ry.toFixed(3), s, ...(rz ? { rz } : {}), ...(muro ? { ez: 3 } : {}) });
    if (muro) for (const l of [-1, 1]) peca('pilar', x + l * s * Math.cos(ry), z - l * s * Math.sin(ry), ry, s * 0.95);
    // alto é a altura do topo no mundo (o chão da arena fica a uns 10 m): só pula por cima quem está acima dele.
    // André 2026-11-21: "queria que eles fossem sólidos, não dessem pra passar por dentro"
    const alto = +(alturaMundo(gradeDoMundo(), x, z) + Math.max(0.2, ALTO_CENARIO[m] * s + dy)).toFixed(2);
    if (SOLIDO_CENARIO[m]) C.solidos.push({ x: +x.toFixed(2), z: +z.toFixed(2), r: +(SOLIDO_CENARIO[m] * s).toFixed(2), alto, arena: 1 });
    for (const [lx, r] of FILA_CENARIO[m] || []) C.solidos.push({ x: +(x + lx * s * Math.cos(ry)).toFixed(2), z: +(z - lx * s * Math.sin(ry)).toFixed(2), r: +(r * s).toFixed(2), alto, arena: 1 });
  };
  // dentro (André 2026-11-21: "vai ter obstáculos, lugar pra se esconder... plano, mas não liso"; 2026-11-30, arena 3x
  // maior: "difícil de bolar qualquer estratégia... não esqueça de colocar os obstáculos, e obstáculos sólidos"): ruínas
  // espelhadas (justo para os dois lados), com as bases livres (6 m em volta) e cinco regiões para escolher caminho:
  // a praça do meio (muros com vão em volta da pedra grande), as duas alas (norte e sul, com carroças, rochas e muros
  // compridos), o miolo de cada lado (um muro atravessado tapa a linha reta entre as bases) e a frente de cada base.
  // [modelo, dx, dz, ry, escala] do lado da Lua (dx > 0); o lado do Sol é o espelho (dx e ry trocam de sinal). dx = 0 fica
  // só uma vez. Tudo vira MultiMesh por modelo no app (cenario.gd): mais peça não é mais desenho por peça.
  const DENTRO = [
    // praça do meio
    ['rocha2', 0, 0, 0.6, 1.6], // a pedra grande do meio
    ['parede', 0, 9, 0, 1.4], ['parede', 0, -9, 0, 1.4], // muros norte e sul da praça
    ['parede_janela', 7.5, 3.5, Math.PI / 2, 1.2], ['parede', 7.5, -4.5, Math.PI / 2, 1.1], // leste/oeste da praça, com vão
    ['pilar', 5.5, 8.5, 0.3, 1], ['pilar', 5.5, -8.5, -0.5, 0.85], ['tijolo3', 3, 6, 0.4, 1.3],
    // alas norte e sul (z ±30)
    ['rocha1', 0, 30, 1.2, 1.3], ['rocha3', 0, -30, 2.1, 1.3],
    ['carroca', 9, 25, 0.4, 1.1], ['carroca', 10, -34, 2.6, 1.1],
    ['tronco_caido', 15, 33, 0.2, 1.1], ['tronco_caido', 15, -27, Math.PI / 2, 1],
    ['parede', 21, 39, 0.3, 1.4], ['parede', 21, -39, -0.3, 1.4],
    ['rocha2', 26, 23, 0.9, 1.1], ['rocha1', 26, -23, 2.2, 1.1],
    ['pilar', 6, 41, 0.1, 1.1], ['pilar', 6, -41, 0.7, 1],
    // miolo de cada lado: o muro atravessado tapa a linha reta de base a base
    ['parede', 18, 0, Math.PI / 2, 1.4], ['pilar', 15, 7, 0.3, 1], ['pilar', 15, -7, -0.4, 1],
    ['rocha3', 22, 12, 1.6, 1.05], ['rocha2', 22, -12, 0.4, 1.05],
    ['toco2', 12, 18, 0, 1.1], ['toco2', 12, -18, 1, 1.1],
    ['tronco_caido', 28, 5, 0.3, 1], ['arvore_morta1', 31, 18, 0.8, 0.8], ['arvore_morta1', 31, -18, 2.4, 0.75],
    // frente da base
    ['parede_janela', 37, 7, Math.PI / 2, 1.1], ['parede_janela', 37, -7, Math.PI / 2, 1.1],
    ['rocha1', 40, 16, 1.2, 1], ['rocha3', 40, -16, 2.1, 0.95],
    // em volta e atrás da base
    ['carroca', 48, 22, 0.35, 1], ['rocha2', 48, -22, 0.9, 0.9],
    ['toco2', 44, 31, 0, 1], ['tronco_caido', 44, -31, 0.5, 0.9], ['arvore_morta1', 50, 26, 0.8, 0.75], ['arvore_morta1', 50, -26, 1.9, 0.7],
    // beiradas das alas
    ['rocha1', 9, 49, 0.5, 1.2], ['rocha3', 9, -49, 1.4, 1.2],
    ['arvore_morta3', 21, 46, 0.6, 0.6], ['arvore_morta3', 21, -46, 2.2, 0.55],
    ['pilar', 31, 42, 0.2, 1.2], ['pilar', 31, -42, -0.3, 1.2],
  ];
  for (const [m, dx, dz, ry, sc] of DENTRO) for (const lado of dx ? [1, -1] : [1]) peca(m, A.x + dx * lado, A.z + dz, ry * lado, sc);
  const N = 44, R = A.r + 2.5; // o anel de pilares (16 com a arena de 20 m; 44 com a de 60 m: o mesmo espaço entre eles)
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) / N * Math.PI * 2; if (Math.abs(Math.cos(a)) > 0.995) continue; // atrás das bases fica a estátua
    peca('pilar', A.x + Math.cos(a) * R, A.z + Math.sin(a) * R, -a, i % 3 === 1 ? 1.05 : 1.25, i % 5 === 2 ? 0.05 : 0);
  }
  for (const lado of [-1, 1]) peca('estatua', A.x + lado * (A.r + 3), A.z, lado < 0 ? Math.PI / 2 : -Math.PI / 2, 1.6);
  // Arena do X1 (André 2026-12-15: "um espaço sem obstáculos"): nada dentro; só o anel de pilares fora da borda (o mesmo
  // espaço entre eles da arena grande) e uma estátua atrás de cada lado
  const X = ARENA_X1, NX = 18, RX = X.r + 2.5;
  for (let i = 0; i < NX; i++) {
    const a = (i + 0.5) / NX * Math.PI * 2; if (Math.abs(Math.cos(a)) > 0.99) continue;
    peca('pilar', X.x + Math.cos(a) * RX, X.z + Math.sin(a) * RX, -a, i % 3 === 1 ? 1.05 : 1.25, i % 5 === 2 ? 0.05 : 0);
  }
  for (const lado of [-1, 1]) peca('estatua', X.x + lado * (X.r + 3), X.z, lado < 0 ? Math.PI / 2 : -Math.PI / 2, 1.6);
}

// FASE 3, Parte 6 (André 2026-11-08: "reduzir a quantidade de mercadores... spots mais distantes"; 2026-11-09: "6 muito
// pra uma região"): o mundo grande ganha 6 mercadores de pack, poucos por região, com os 6 packs que faltavam. Vael
// (anel novo): 2, no Porto de Vael e no Posto do Oeste. Ilha do Meio: 1, no cais oeste (pérolas). Aurora: 3, no cais,
// na vila e no Posto do Leste. Pack que cruza o mar no porão do navio paga 1,5x (PACK_REGRAS.navio).
// Cais do mercante (André 2026-11-28, referência dele): cais de 5 m de largura e o armazém aberto do mercador do lado
// da raiz, frente para o tablado: o mercador fica atrás do balcão, 2 m antes da raiz do cais (o armazém inteiro em terra
// firme nos 4 portos) e 4,25 m para o lado. O armazém (6 m ao longo do cais x 4,5 m de fundo) fica com a frente a 0,3 m
// da beira do tablado. ARMAZEM_CAIS: paredes e balcão sólidos (no espaço do mercador, +z = para o cais).
export const CAIS_MERCADOR = { atras: 2, lado: -4.25, largura: 5 };
// André 2026-11-30 ("estacionar o carrinho num lugar específico no deck... o mercante atracado no cais"): em cada cais
// um lugar fixo para o mercante, do lado do guindaste (+x do cais), e a vaga do carrinho no tablado. prancha: u (ao longo
// do cais, a partir do meio) do vão da escada lateral, entre dois pilares (lá a prancha liga o cais ao convés); folga: m
// entre a beira do cais e o casco; meiaBoca: meia largura de fora do casco; raio: largando o leme até raio m do lugar, o
// navio amarra ali (e fica até alguém pegar o leme); carrinho: [u, v, giro] da vaga (giro PI = de frente para a terra);
// vaga: parando o carrinho até vaga m dela, ele encaixa. O app (transporte.gd, mundo_terreno.gd) usa os mesmos números.
// pranchaTerra: o u do vão com a proa virada para a terra (André 2026-11-30: "quando eu estiver chegando, o barco tem que
// ficar preso ali na direção da terra"; atraca do jeito que chegou, sem girar), entre os dois pilares seguintes
// Botão Atracar (André 2026-12-07: "quando eu chegar próximo da plataforma do cais vai aparecer atracar e o barco vai
// meio que automaticamente e encosta no cantinho correto"; antes largar o leme teleportava o navio para o lugar): no leme,
// com o meio do navio até botao m de um lugar livre e do lado do lugar (fora do tablado), aparece o botão; tocando, o
// navio desliza sozinho: primeiro até aproxima m para fora do lugar, já no rumo dele, e depois encosta de lado. vel: m/s
// do leme no deslize (abaixo de VEICULOS.navio.vel, que o servidor confere). Invocar o navio em cima do cais (ou a até
// invocar m dele) põe o navio já atracado, com a proa para o mar (a saída).
// ponta (André 2026-12-07, com foto: "em vez do navio atracar de frente e de costas e ficar com essa frescura... ele vai
// atracar perpendicular ao cais... uma posição só serve para sair e para entrar"): UM lugar por cais, o navio de lado
// encostado na PONTA do píer, em T (o píer chega no vão da escada do lado, no meio do costado), proa para o lado do
// guindaste. O botão Atracar, largar o leme perto e invocar em cima do cais vão todos para ele. ponta = false volta aos
// dois lugares do lado do cais (proa pro mar ou pra terra) de antes.
export const ATRACA = { prancha: 1.43, pranchaTerra: 4.3, folga: 0.45, meiaBoca: 1.9, raio: 9, carrinho: [3.6, -0.8, Math.PI], vaga: 2.5, botao: 16, aproxima: 5, vel: 2.6, invocar: 6, ponta: true, carrinhoPonta: [0.8, -0.6, Math.PI], pente: true, aproximaPente: 9.5, raioPente: 3, botaoPente: 26, solta: { longe: 40, min: 5 } };
// carrinhoPonta: com o navio na ponta, a vaga do carrinho vem 2,8 m para a raiz (a caçamba chegava a 1,3 m da ponta e
// tapava a prancha); o app desenha a corda no mesmo lugar (mundo_terreno.gd)
// terra: a proa virada para a terra (o navio fica do mesmo lado do cais, com a prancha do outro bordo); com ATRACA.ponta,
// o lugar da ponta (terra não conta). fora: para onde o navio se afasta do cais (o deslize do Atracar encosta por ali)
export function atracadouro(c, terra = false) {
  const dx = Math.sin(c.ry), dz = Math.cos(c.ry), P = (u, v) => ({ x: +(c.x + dx * u + dz * v).toFixed(2), z: +(c.z + dz * u - dx * v).toFixed(2) });
  if (ATRACA.ponta) { // de lado na ponta: o vão da escada (z local = escada) em frente ao meio do píer, o lado +x virado para ele
    const esc = VEICULOS.navio.solido.escada, n = P(c.d / 2 + ATRACA.folga + ATRACA.meiaBoca, -esc), K = ATRACA.carrinhoPonta, k = P(K[0], K[1]);
    return { cais: c.id, terra: false, ponta: true, x: n.x, z: n.z, ry: +(c.ry + Math.PI / 2).toFixed(4), lado: 1, pe: P(c.d / 2 - 0.7, 0), fora: { x: dx, z: dz }, carrinho: { x: k.x, z: k.z, ry: +(c.ry + K[2]).toFixed(4) } };
  }
  const up = terra ? ATRACA.pranchaTerra : ATRACA.prancha, esc = VEICULOS.navio.solido.escada;
  const n = P(terra ? up + esc : up - esc, c.w / 2 + ATRACA.folga + ATRACA.meiaBoca);
  const k = P(ATRACA.carrinho[0], ATRACA.carrinho[1]);
  // lado: o lado do navio (x local) virado para o cais; pe: o pé da prancha, no cais
  return { cais: c.id, terra, x: n.x, z: n.z, ry: +(terra ? c.ry + Math.PI : c.ry).toFixed(4), lado: terra ? 1 : -1, pe: P(up, c.w / 2 - 0.7), fora: { x: dz, z: -dx }, carrinho: { x: k.x, z: k.z, ry: +(c.ry + ATRACA.carrinho[2]).toFixed(4) } };
}
// CAIS EM T COM DENTES (André 2026-12-16: "com 50 pessoas no servidor... o cais vai dar problema"; o pente com o navio
// entrando de ré ficou para trás: "engraçado barco a vela dar ré"; o esboço dele em T aprovado: "os barcos atracarem nas
// pontinhas para ter mais espaço... sem entrar de lado, e sim andando de frente"). O cais de antes vira o caminho (tronco)
// e termina numa barra paralela à praia (barra: u do começo, larg m, meia = metade do comprimento) com n dentes de comp x
// larg m indo para o mar a cada passo m. O navio para de lado na ponta de cada dente, paralelo à barra, chegando de proa
// (de qualquer um dos dois lados) e saindo de proa: 5 vagas por cais, dentes a cada 26 m: mesmo com dois navios de proa
// um para o outro ficam ~10 m de mar entre os cascos (com 22 m os gurupés quase se cruzavam na foto). Números no
// espaço do cais (u ao longo dele, a partir do meio do cais de antes; v para o lado, +v = lado do guindaste). Carrinho
// NÃO entra no cais (André: "vai engarrafar tudo"): fica em terra, com frades de pedra na entrada (frades: m da raiz). As
// partes novas vão em MAPA_CLAREIRA.cais como cais a mais (de = o cais do porto; parte = barra ou dente): onde se anda
// (andar.gd, simulacao.js naCais, terreno.js) e o casco que bate no tablado valem igual para elas.
export const CAIS_PENTE = { barra: { u: 9, larg: 5, meia: 54.5 }, dente: { comp: 7, larg: 5, passo: 26, n: 5 }, frades: 0.45 };
// o v do meio de cada dente
export function dentesDoCais() { const D = CAIS_PENTE.dente; return Array.from({ length: D.n }, (_, i) => (i - (D.n - 1) / 2) * D.passo); }
// as partes do cais em T do cais c (no mesmo formato de um cais: x, z, ry, w, d, y1)
export function partesDoPente(c) {
  const dx = Math.sin(c.ry), dz = Math.cos(c.ry), P = (u, v) => ({ x: +(c.x + dx * u + dz * v).toFixed(2), z: +(c.z + dz * u - dx * v).toFixed(2) });
  const B = CAIS_PENTE.barra, D = CAIS_PENTE.dente, y1 = c.y1;
  const parte = (nome, tipo, u, v, w, d, giro = 0) => ({ id: `${c.id}:${nome}`, nome: c.nome, de: c.id, parte: tipo, ...P(u, v), ry: +(c.ry + giro).toFixed(4), w, d, y1 });
  return [
    parte('barra', 'barra', B.u + B.larg / 2, 0, B.larg, B.meia * 2, Math.PI / 2), // de lado: o comprimento (d) vai ao longo de v
    ...dentesDoCais().map((v, i) => parte(`dente${i + 1}`, 'dente', B.u + B.larg + D.comp / 2, v, D.larg, D.comp)),
  ];
}
// as vagas do cais c em T (no formato de atracadouro): na ponta de cada dente, de lado, com o vão da escada na frente do
// meio do dente. Cada dente tem duas: proa para +v (lado 1: o +x do navio virado para o dente) ou para -v (lado -1); as
// duas são a mesma vaga n (1 a 5, da esquerda para a direita do esboço): o navio fica do jeito que chegou. pe: o pé da
// prancha, na ponta do dente; fora: para o mar
export function vagasDoPente(c) {
  const dx = Math.sin(c.ry), dz = Math.cos(c.ry), P = (u, v) => ({ x: +(c.x + dx * u + dz * v).toFixed(2), z: +(c.z + dz * u - dx * v).toFixed(2) });
  const B = CAIS_PENTE.barra, D = CAIS_PENTE.dente, esc = VEICULOS.navio.solido.escada, ab = ATRACA.folga + ATRACA.meiaBoca;
  const ponta = B.u + B.larg + D.comp, l = [];
  dentesDoCais().forEach((v, i) => {
    for (const s of [1, -1]) {
      const m = P(ponta + ab, v - s * esc);
      l.push({ cais: c.id, terra: false, ponta: true, pente: true, n: i + 1, x: m.x, z: m.z, ry: +(c.ry + s * Math.PI / 2).toFixed(4), lado: s, pe: P(ponta - 0.7, v), fora: { x: +dx.toFixed(4), z: +dz.toFixed(4) } });
    }
  });
  return l;
}
export const ARMAZEM_CAIS = {
  paredes: [[-2.9, -2.95, 2.9, -2.95], [-2.9, -2.95, -2.9, 1.3], [2.9, -2.95, 2.9, 1.3]], // fundo e os dois lados
  balcao: [-1.85, 0.95, 2.75, 0.95], alto: 0.8, // o balcão tem passagem do lado esquerdo; dá para pular em cima
};
export const MERCADORES_MUNDO = [
  // cais (André 2026-11-28: "o npc que faz/entrega o pack na beira mais próxima... um deles em cada cais"): quem tem
  // cais fica em terra, do lado da raiz do cais (caisDoPorto/beiraDoCais), olhando para ele. A Dona Marta saiu da Vila de
  // Vael para o Cais de Vael; o Bartolo é novo, no Cais Sul da Ilha (o único cais sem mercador).
  { id: 'm_conserva', nome: 'Dona Marta', merch: 'conserva', lugar: 'vila_vael', cais: 'porto_vael', dx: -6, dz: 8, ry: 2.4, visual: 'vivi', veste: { tunica: 0x8a3a2e, saia: 0x8a3a2e, ate: 'canela', faixa: 0xe0c070 }, tinta: { cabelo: 0x3a2616, roupa: 0x8a3a2e, calca: 0x4a3c2c } },
  { id: 'm_abobora', nome: 'Seu Abel', merch: 'carne', lugar: 'posto_oeste', dx: 3, dz: 5, ry: 3.6, visual: 'cabelo_m', veste: { tunica: 0xc0702a, faixa: 0x5a3a1a }, tinta: { cabelo: 0x6a4a2a, roupa: 0xc0702a, calca: 0x3a3028 } },
  { id: 'm_perola', nome: 'Maré', merch: 'perola', lugar: 'porto_ilha_o', cais: 'porto_ilha_o', dx: 2, dz: 6, ry: -1.6, visual: 'vivi', veste: { tunica: 0x3a7a9a, saia: 0x3a7a9a, ate: 'joelho', faixa: 0xe8e4f4 }, tinta: { cabelo: 0x1a2a3a, roupa: 0x3a7a9a, calca: 0x2f4a6a } },
  { id: 'm_ervas', nome: 'Velho Sálvio', merch: 'ervas', lugar: 'porto_aurora', cais: 'porto_aurora', dx: 3, dz: 5, ry: -1.6, visual: 'cabelo_m', escala: 0.98, veste: { tunica: 0x4a7a3a, faixa: 0x2a3a1a }, tinta: { cabelo: 0xd9d2c6, roupa: 0x4a7a3a, calca: 0x3a3028 } },
  { id: 'm_obsid', nome: 'Ônix', merch: 'obsid', lugar: 'vila_aurora', dx: 10, dz: -10, ry: 0.8, visual: 'cabelo_m', escala: 1.08, veste: { tunica: 0x3a3040, faixa: 0x8a6ad0 }, tinta: { cabelo: 0x1a1a1a, roupa: 0x3a3040, calca: 0x2a2a2a } },
  { id: 'm_brasa', nome: 'Fagulha', merch: 'brasa', lugar: 'posto_leste', dx: -3, dz: 5, ry: 3.4, visual: 'vivi', veste: { tunica: 0xb8401e, saia: 0xb8401e, ate: 'joelho', faixa: 0xffb040 }, tinta: { cabelo: 0xb83a1a, roupa: 0xb8401e, calca: 0x3a2a20 } },
  { id: 'm_sal', nome: 'Bartolo', merch: 'sal', lugar: 'porto_ilha_l', cais: 'porto_ilha_l', dx: 0, dz: 0, ry: 0, visual: 'cabelo_m', escala: 1.04, veste: { tunica: 0x2e5a6a, faixa: 0xc8a050 }, tinta: { cabelo: 0x3a2a1a, roupa: 0x2e5a6a, calca: 0x2a3440 } },
];
for (const n of MERCADORES_MUNDO) {
  const L = LUGARES_MUNDO.find((l) => l.id === n.lugar);
  n.x = L.x + n.dx; n.z = L.z + n.dz; n.mundo = true;
  if (n.cais) { const B = beiraDoCais(caisDoPorto(LUGARES_MUNDO.find((l) => l.id === n.cais))); n.x = B.x; n.z = B.z; n.ry = B.ry; n.cais = 'cais_' + n.cais; }
  MERCADORES_PACK.push(n);
  MAPA_CLAREIRA.npcs.push({ ...n, nome: `${n.nome}, mercador`, roupa: 'peitoral0,calca0,botas0', funcao: 'pack', acoes: ['pack'], mundo: true,
    falas: [`Eu faço o ${PACKS[n.merch].nome}. Leve pra bem longe, do outro lado do mar paga muito mais!`,
      'Pack de outro mercador? Me entregue que eu pago bem. Pack feito aqui eu não compro.'] });
}

// FASE 3, Parte 7a: mata nas terras novas (direção de arte: nada de chão pelado). Bosques e árvores soltas pelos morros,
// mais ralas que a mata de hoje (campo aberto entre os bosques), longe da praia, das estradas, dos lugares planos e das
// encostas fortes. Entram no fim de mata (as árvores de hoje não mudam de índice: o "a" de cada uma continua igual) e
// todas dão lenha, como as outras. y = altura do chão do mundo grande.
{
  // arenas dos bosses (BOSSES_MUNDO): o sorteio usa o chão de antes delas (assim nenhuma árvore muda de índice nem de tamanho)
  const G = gradeDoMundo().hAntesArenas ? { ...gradeDoMundo(), h: gradeDoMundo().hAntesArenas } : gradeDoMundo();
  let sem = 20261109; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
  const P = new Float32Array(64 * 64); for (let i = 0; i < P.length; i++) P[i] = rnd();
  const val = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, g = (a, b) => P[((iz + b) & 63) * 64 + ((ix + a) & 63)];
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz); return (g(0, 0) * (1 - ux) + g(1, 0) * ux) * (1 - uz) + (g(0, 1) * (1 - ux) + g(1, 1) * ux) * uz; };
  // as trilhas dos campos da Geada (E.geada, 2026-11-30) não entram no sorteio: as árvores sorteiam como sempre (nenhuma muda
  // de índice) e as que caem em cima delas só mudam de lugar, logo abaixo
  // Malaquias e Bráulio foram para o lado Juncal (André 2026-12-02): ficam fora do sorteio (um continue aqui mudaria a
  // sequência e todas as árvores depois); a árvore que caiu em cima deles só sai para o lado, logo abaixo
  const MUDARAM_JUNCAL = ['m_metal', 'm_couro']; // 2026-12-03: Pedrão, Malaquias e Sálvia mudaram de novo; o sorteio usa n.antes (abaixo)
  const rotas = ESTRADAS_MUNDO.filter((E) => !E.geada).map((E) => E.curva);
  const pertoDaEstrada = (x, z) => rotas.some((C) => C.some(([px, pz]) => Math.abs(px - x) < 7 && Math.abs(pz - z) < 7 && Math.hypot(px - x, pz - z) < 6.5));
  const novas = [], PASSO = 6.5;
  for (let z = G.z0 + 4; z < G.z0 + (G.nz - 1) * G.passo - 4; z += PASSO) for (let x = G.x0 + 4; x < G.x0 + (G.nx - 1) * G.passo - 4; x += PASSO) {
    const bosque = val(x / 48, z / 48) * 0.7 + val(x / 13, z / 13) * 0.3; // manchas de bosque
    if (rnd() > (bosque > 0.52 ? 0.85 : 0.07)) continue;
    const ax = x + (rnd() - 0.5) * PASSO * 0.8, az = z + (rnd() - 0.5) * PASSO * 0.8, y = alturaMundo(G, ax, az);
    // o mapa de hoje (altura 0 exata) e a praia ficam sem; 2026-11-09 (André: "dá para perceber as árvores... um
    // quadrado perfeito que era o mapa antigo"): a mata chega até a borda do mapa de hoje, sem o anel pelado em volta
    if (y === 0 || !terraEm(G, ax, az)) continue;
    if (y < 1.4 && [[10, 0], [-10, 0], [0, 10], [0, -10], [7, 7], [-7, -7], [7, -7], [-7, 7]].some(([dx, dz]) => alturaMundo(G, ax + dx, az + dz) < -0.05)) continue;
    let inc = 0; for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) inc = Math.max(inc, Math.abs(alturaMundo(G, ax + dx, az + dz) - y) / 1.5);
    if (inc > 0.55 || y > 42) continue; // paredão e cume de montanha: pedra pelada
    if (LUGARES_MUNDO.some((l) => Math.hypot(l.x - ax, l.z - az) < l.r + 7) || pertoDaEstrada(ax, az)) continue;
    if (MERCADORES_PACK.some((n) => !MUDARAM_JUNCAL.includes(n.id) && Math.hypot((n.antes ? n.antes[0] : n.x) - ax, (n.antes ? n.antes[1] : n.z) - az) < 5)) continue;
    if (RIOS_MUNDO.some((R) => R.curva.some(([px, pz]) => Math.abs(px - ax) < 8 && Math.abs(pz - az) < 8 && Math.hypot(px - ax, pz - az) < 7.5))) continue; // o leito do rio (Parte 4b)
    novas.push({ x: +ax.toFixed(2), z: +az.toFixed(2), s: +(0.75 + rnd() * 0.6).toFixed(2), ry: +(rnd() * 6.28).toFixed(2), v: Math.floor(rnd() * 3), y: +y.toFixed(2), mundo: true });
  }
  { // árvore em cima da trilha de um campo da Geada: sai para o lado (6,5 m da trilha, nunca para dentro de um campo); não some
    const trilhasG = ESTRADAS_MUNDO.filter((E) => E.geada).map((E) => E.curva);
    const noCampo = (x, z) => CAMPOS_GEADA.some((c) => Math.hypot(x - c.x, z - c.z) < CAMPO_GEADA_R + 2);
    const noRio = (x, z) => RIOS_MUNDO.some((R) => R.curva.some(([px, pz]) => Math.hypot(px - x, pz - z) < 7.5));
    for (const t of novas) {
      let melhor = null;
      for (const C of trilhasG) for (const q of C) { const d = Math.hypot(q[0] - t.x, q[1] - t.z); if (d < 6.5 && (!melhor || d < melhor.d)) melhor = { d, q }; }
      if (!melhor) continue;
      const { d, q } = melhor, ux = d ? (t.x - q[0]) / d : 1, uz = d ? (t.z - q[1]) / d : 0;
      for (const k of [10, 8.5, 7.2]) {
        const nx2 = q[0] + ux * k, nz2 = q[1] + uz * k;
        if (noCampo(nx2, nz2) || noRio(nx2, nz2) || !terraEm(G, nx2, nz2) || trilhasG.some((C) => C.some((r) => Math.hypot(r[0] - nx2, r[1] - nz2) < 6.5))) continue;
        t.hx ??= t.x; t.hz ??= t.z; // o sorteio das nativas (fica) vale o lugar de antes: as mesmas árvores ficam, com o mesmo id
        t.x = +nx2.toFixed(2); t.z = +nz2.toFixed(2); break;
      }
    }
    for (const t of novas) if (trilhasG.some((C) => C.some((q) => Math.abs(q[0] - t.x) < 12 && Math.abs(q[1] - t.z) < 12))) { const yr = +alturaMundo(gradeDoMundo(), t.x, t.z).toFixed(2); if (Math.abs(yr - t.y) > 0.004) t.y = yr; } // o chão aplainado da trilha (o sorteio usa o chão de antes das arenas, que já não tem a trilha)
  }
  for (const t of novas) for (const n of MERCADORES_PACK) { // Malaquias e Bráulio no Juncal: a árvore a menos de 5 m vai para 6 m (não some)
    if (!MUDARAM_JUNCAL.includes(n.id) && !n.antes) continue;
    const d = Math.hypot(t.x - n.x, t.z - n.z); if (d >= 5) continue;
    t.hx ??= t.x; t.hz ??= t.z; const k = 6 / (d || 1); t.x = +(n.x + (t.x - n.x) * k + (d ? 0 : 6)).toFixed(2); t.z = +(n.z + (t.z - n.z) * k).toFixed(2);
    t.y = +alturaMundo(gradeDoMundo(), t.x, t.z).toFixed(2);
  }
  // árvore que caiu dentro de uma arena de boss vai para fora da borda (não some: só muda de lugar) e as da rampa
  // acompanham o chão novo
  const GR = gradeDoMundo();
  for (const t of novas) for (const A of [...ARENAS_BOSS, ARENA_PVP, ARENA_X1]) { // + a Arena PvP (André 2026-11-21) e a do X1 (2026-12-15)
    const d = Math.hypot(t.x - A.x, t.z - A.z);
    if (d > A.r + 20) continue;
    if (d < A.r + 4 && (A === ARENA_PVP || A === ARENA_X1)) { t.hx = t.x; t.hz = t.z; } // Arena PvP (2026-11-21): o sorteio das nativas (NATIVAS) vale o lugar de antes: as mesmas árvores ficam
    if (d < A.r + 4) { const k = (A.r + 4 + (d % 3)) / (d || 1); t.x = +(A.x + (t.x - A.x) * k + (d ? 0 : A.r + 4)).toFixed(2); t.z = +(A.z + (t.z - A.z) * k).toFixed(2); }
    t.y = +alturaMundo(GR, t.x, t.z).toFixed(2);
  }
  // o morro em volta da boca das cavernas (shared/mundo.js morroNasBocas, 2026-11-17) também vem depois do sorteio: a
  // árvore que ficou nele acompanha o chão novo (não muda de lugar nem de índice)
  for (const t of novas) {
    if (!CAVERNAS_MUNDO.some((D) => D.linha && D.linha.some(([px, pz]) => Math.hypot(px - t.x, pz - t.z) < MORRO_BOCA.alcance + 12))) continue;
    t.y = +alturaMundo(GR, t.x, t.z).toFixed(2);
  }
  MAPA_CLAREIRA.mata.push(...novas);
}

// Totens de teleporte (André 2026-11-10, escolheu "Só os 7 principais"): poucos, um por faixa de nível, na beira da
// estrada principal (fora dos campos de caça). Passou a até `toque` m de um totem a pé: ele fica descoberto na conta
// (prog.totens) e vira o lugar onde você renasce ao morrer (prog.totem, o último tocado; o da vila deixa a cama valer).
// A pedra (plataforma de raio `raio` m) bloqueia a passagem. Perto de um totem (até `usar` m do meio) dá para ir a outro já descoberto pagando ouroPorMetro x a distância em linha reta até o destino (mínimo
// taxaMin; André 2026-12-19: o preço não é fixo, vale a distância teletransportada) de ouro, depois de `canal` s parado (andar ou levar dano cancela). Pack nas costas e carrinho não vão (igual
// ao Voltar para a vila: o comércio continua pela estrada). Em volta (`seguro` m) é área segura: monstro não persegue
// nem bate em quem está lá dentro, e a vida volta `regen` vezes mais rápido. O botão Voltar para a vila não muda.
// partida: o ponto de partida de cada raça (Clareira da Chama, Juncal da Geada) custa sempre a taxa mínima (André
// 2026-12-09: "o Juncal é o ponto de partida da Geada, tem que custar a mesma coisa da Clareira, que é o ponto de partida
// da Chama, não pode ser diferente"; vale para todos, jogador e bot). Antes o Juncal custava 450 (10 x nível 45)
export const TOTENS = { toque: 8, usar: 4, canal: 5, ouroPorMetro: 0.8, taxaMin: 50, seguro: 15, regen: 2, raio: 1.75, lista: [
  { id: 'clareira', nome: 'Vila da Clareira', nivel: 1, faixa: 'Nv 1-30', x: -6, z: 1, partida: true },
  // história v2, Entrega 3 (André 2026-11-11: "um totem em cada vila"; totem perto de uma vila nova muda para dentro
  // dela, com o mesmo id, e quem já tinha descoberto continua com ele). Antes: Ponte do Rio Claro (-261, 11), Ponte dos
  // Juncos (564, 45), Ilha do Meio (173, 663) e Posto do Leste (640, 1075). Esboço aprovado: historia/mini-vilas-v2.jpg
  { id: 'rio_claro', nome: 'Vila do Rio Claro', nivel: 35, faixa: 'Nv 32-44', x: -234, z: 85 },
  { id: 'juncos', nome: 'Juncal', nivel: 1, faixa: 'Nv 1-30', x: 546, z: 43, partida: true }, // partida da Geada: Nv 1 como a Clareira (André 2026-12-17)
  { id: 'porto_vael', nome: 'Porto de Vael', nivel: 50, faixa: 'Nv 50', x: 104, z: 310 },
  { id: 'ilha', nome: 'Vila da Maré', nivel: 60, faixa: 'Nv 50-65', x: 241, z: 624 },
  { id: 'aurora', nome: 'Aurora', nivel: 100, faixa: 'Nv 60-100', x: 186, z: 1068 },
  { id: 'posto_leste', nome: 'Vila do Véu', nivel: 88, faixa: 'Nv 82-95', x: 652, z: 1095 },
  { id: 'pouso_serra', nome: 'Pouso da Serra', nivel: 38, faixa: 'Nv 38-42', x: 4, z: -271 }, // totens novos (Entrega 3)
  { id: 'ultimo_pouso', nome: 'Último Pouso', nivel: 95, faixa: 'Nv 95-100', x: 222, z: 1328 },
] };
// ouro para ir até o totem t
// Bots e recrutas usam os totens como um jogador (André 2026-11-24: "ele se aproxima de um totem, teleporta para outro
// totem, em vez de correr o mapa inteiro"; nunca teleporta de qualquer lugar). Na viagem longa (longeAmiga) ele compara:
// ir de lobo pela estrada até o destino, ou ir até o totem descoberto mais perto dele, canalizar e sair no totem
// descoberto mais perto do destino. Vale o totem só quando poupa pelo menos `ganho` m de estrada (a canalização conta
// como `canal` s de galope parado). Mesmas regras do jogador: só totens que ele já tocou, paga a taxa, sem pack nem
// carrinho, sem zona na névoa. Deu errado (sem ouro, levou dano): tenta de novo só depois de `espera` s.
// Vale a pena? (André 2026-12-02, depois da simulação em que um recruta gastou 88% do que ganhou em totem para poupar 80 m):
// poupa pelo menos `ganho` m (era 80) e a taxa é no máximo `bolso` do ouro da bolsa dele; senão vai andando. A volta para a
// base depois de 5 quedas seguidas (BOT_MORTES) não entra nisso
export const TOTEM_BOT = { ganho: 150, folga: 3, espera: 45, olhaOutra: 5, bolso: 0.1 };
// Bot que morre em sequência (André 2026-12-01: "se ele morrer 5 vezes seguidas, depois que ele sair do totem que ele renasceu,
// ele mesmo vai pagar para se teleportar para... a base do clã dele": Chama = Vila da Clareira, Geada = Juncal). Cada bot
// renasce no totem mais perto de onde caiu (simulacao.js morrer). Para onde vai (André 2026-12-09, regra-bot.js
// totemDaVoltaBot): a casinha até o Baú do Clã, de graça; sem ela, o totem de casa da raça (`base`), que custa 50 para as
// duas raças (TOTENS, partida). seguidas: quedas que disparam a volta; janela: s máximos entre uma queda e a próxima para
// contar como seguida; base: o totem de casa de cada raça (todo bot o conhece); dura: s até desistir da volta (sem ouro para
// a taxa, ele vai andando até lá). Bot no time de alguém não volta (fica com o dono).
// rapida/rapidas (2026-12-03, servidor: o Varek morreu 5 vezes em 40 s renascendo no totem da Vila da Maré com a Chama
// esperando do lado): morrer até `rapida` s depois de renascer, `rapidas` vezes seguidas, já manda para a base da raça
export const BOT_MORTES = { seguidas: 5, janela: 600, base: { chama: 'clareira', geada: 'juncos' }, dura: 1200, rapida: 30, rapidas: 2 };
// André 2026-12-19: o preço do totem vai pela DISTÂNCIA (linha reta, em metros, da origem ao destino), não é mais fixo por destino.
// Antes: 10 x nível do destino (partida 50). Agora: 0,8 de ouro por metro, arredondado de 5 em 5, mínimo 50 (taxaMin).
// de/para: qualquer coisa com {x, z} (totem, ou a posição de quem está longe de um totem).
export const taxaTotem = (de, para) => {
  const d = Math.hypot((para?.x || 0) - (de?.x || 0), (para?.z || 0) - (de?.z || 0));
  return Math.max(TOTENS.taxaMin, Math.round((d * TOTENS.ouroPorMetro) / 5) * 5);
};
// o totem a até r m de (x, z), ou null
export const totemPerto = (x, z, r = TOTENS.usar) => TOTENS.lista.find((t) => Math.hypot(t.x - x, t.z - z) < r) || null;
// o totem mais próximo de (x, z) (André 2026-11-24: ao morrer renasce no totem mais perto de onde caiu, não no último tocado)
export const totemMaisPerto = (x, z) => TOTENS.lista.reduce((m, t) => (!m || Math.hypot(t.x - x, t.z - z) < Math.hypot(m.x - x, m.z - z) ? t : m), null);
// Base do clã segura (André 2026-11-24: "a área dentro da nossa base deve ser safe igual os totens, somente a área da
// base mesmo, sem raio de segurança"): os retângulos de cada base (o centro no nível de agora e os lotes abertos, sem
// folga em volta), refeitos por Base.refazerBases (shared/base.js). Valem as mesmas regras do totem (abaixo).
export const AREAS_SEGURAS_BASE = [];
// bases sem lenha (DESPENSA.lenha): a chave B.k; deixam de ser área segura até a lenha chegar (shared/cla.js)
export const BASES_FRIAS = new Set();
export const naBaseSegura = (x, z) => AREAS_SEGURAS_BASE.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && !BASES_FRIAS.has(r.k));
// dentro da área segura de algum totem (ou de uma base de clã)?
export const naAreaSegura = (x, z) => TOTENS.lista.some((t) => Math.abs(t.x - x) < TOTENS.seguro && Math.abs(t.z - z) < TOTENS.seguro && Math.hypot(t.x - x, t.z - z) < TOTENS.seguro) || naBaseSegura(x, z);
// ---------- Mini vilas do mundo grande (história v2, Entrega 3; André 2026-11-11) ----------
// Esboço aprovado (com um totem em cada vila): /mnt/project-files/historia/mini-vilas-v2.jpg. Cada vila tem a praça com
// o totem no meio, casas do Medieval Village MegaKit (godot-prototipo/vilas3d/vilas.glb, feito por
// ferramentas/vilas/montar.mjs) viradas para a praça, uma ferraria aberta com bigorna, forninho e bancada de uso
// público, a banca da loja e o chefe que dá as missões dali (Entregas 4 e 5). Terreno só no Porto de Vael e em Aurora,
// como o André decidiu (2026-11-08): as vilas novas não têm terreno, e o Porto e Aurora não ganham casa (o chão de lá é
// dos terrenos), só a ferraria, a banca e os NPCs. shared/vilas.js arruma as casas. Todos os NPCs são humanos com o
// corpo do herói, a cor e a roupa medieval deles (CLAUDE.md). onde: 'totem' (o chefe, entre o totem e a estrada),
// 'forja' (dentro da ferraria), 'banca' (atrás da banca), 'comercio:e' / 'comercio:d' (na frente da Casa do Comércio, à
// esquerda e à direita da porta), 'casa:n' (na porta da casa n). oficio: o avental e o martelo do ferreiro (visual_npc.gd).
const ROUPA_OFICIO = 'peitoral0,calca0,botas0';
const ferreiroDe = (id, nome, visual, tinta, veste, falas, extra = {}) => ({ id, nome, visual, onde: 'forja', roupa: ROUPA_OFICIO, tinta, veste, oficio: visual === 'cabelo_m',
  funcao: 'ferreiro', acoes: ['vender', 'consertar'], falas, ...extra });
// vendedor de enfeite da Rua do Mercado (Rio Claro): atrás da banca b, virado para a rua, só conversa
const vendedor = (id, nome, cargo, visual, b, tinta, veste, fala) => ({ id, nome, cargo, visual, onde: `peca:${b}:0:-1.1:0`, escala: 1.0, roupa: 'peitoral0,botas0', tinta, veste,
  funcao: 'dica', acoes: [], falas: [fala] });
const lojaDe = (id, nome, visual, tinta, veste, falas) => ({ id, nome, visual, onde: 'banca', roupa: 'peitoral0,botas0', tinta, veste, funcao: 'loja', acoes: ['comprar', 'vender'], falas });
export const VILAS_MUNDO = [
  { id: 'rio_claro', nome: 'Vila do Rio Claro', nivel: 30, totem: 'rio_claro', jeito: 'O centro comercial de Aethra: a Casa do Comércio grande, a praça de pedra e a Rua do Mercado',
    // André 2026-11-16 ("a casa de leilão tinha que ser uma casa grande que a gente pudesse entrar... não uma vila tipo
    // acampamento, o centro comercial de Aethra"; esboço: /mnt/project-files/vila-comercio/). Tudo no lugar fixo (x, z do
    // mundo; ry = para onde a porta olha): a Casa do Comércio grande (o Otávio atrás do balcão, a Mestra Iara e a Mirela
    // nos corredores), a praça de pedra com o totem, a Rua do Mercado com sobrados e bancas (vendedores de enfeite), o
    // Pátio das Caravanas com carroças e cavalos. A ferraria, as quatro casas, a banca da Dália e os enfeites de antes
    // continuam (só mudaram de lugar). A casinha antiga do comércio (6 x 10) deu lugar à grande, como o André pediu.
    itens: [], banca: true,
    enfeites: [['estandarte', 'praca'], ['mesa', 'praca'], ['banco', 'praca'], ['estandarte', 'praca']],
    cidade: {
      fixa: true, chao: 'rio_chao', largura: 6,
      praca: { x: -234, z: 85, r: 13 }, // Praça do Comércio (a estrada passa no lado oeste dela)
      ruas: [[[-221.5, 85], [-166, 85]], [[-226, 96], [-226, 99.6]]], // Rua do Mercado e a entrada da Casa do Comércio
      banca: { x: -225, z: 78, ry: -0.9098 }, // a banca da Dália: de frente para o meio da praça (André 2026-12-08: estava de costas, virada para a grama)
      pecas: [
        { n: 'comercio', m: 'comercio_grande', x: -226, z: 109, ry: Math.PI },
        { m: 'forja', x: -240, z: 69, ry: 0 },
        { m: 'casa_4x6', x: -231, z: 67, ry: 0 },
        { m: 'casa_4x4', x: -223, z: 68, ry: 0 },
        { m: 'casa_6x6', x: -256, z: 81, ry: Math.PI / 2 },
        { m: 'casa_4x4', x: -255, z: 92, ry: Math.PI / 2 },
        { m: 'sobrado_4x6', x: -213, z: 74, ry: 0 },
        { m: 'sobrado_6x6', x: -205, z: 74, ry: 0 },
        { m: 'sobrado_4x4', x: -197, z: 75, ry: 0 },
        { m: 'sobrado_4x6', x: -190, z: 74, ry: 0 },
        { m: 'sobrado_4x6', x: -207, z: 96, ry: Math.PI },
        { m: 'sobrado_6x6', x: -199, z: 96, ry: Math.PI },
        { m: 'sobrado_4x4', x: -191, z: 95, ry: Math.PI },
        { m: 'sobrado_4x6', x: -184, z: 96, ry: Math.PI },
      ],
      enfeites: [
        { n: 'b1', m: 'banca_frutas', x: -214, z: 80.5, ry: 0 },
        { n: 'b2', m: 'banca_tecidos', x: -206, z: 89.5, ry: Math.PI },
        { n: 'b3', m: 'banca_peixe', x: -200, z: 80.5, ry: 0 },
        { n: 'b4', m: 'banca_ceramica', x: -192, z: 89.5, ry: Math.PI },
        { n: 'b5', m: 'banca_temperos', x: -187, z: 80.5, ry: 0 },
        { m: 'carroca_carga', x: -173, z: 79, ry: 0.2 },
        { m: 'carroca_carga', x: -170, z: 86, ry: -0.1 },
        { m: 'carroca_carga', x: -174, z: 92, ry: 0.4 },
        { m: 'carroca_carga', x: -237, z: 94.5, ry: -0.6 },
        { m: 'carga', x: -168, z: 76, ry: 0 },
        { m: 'barris', x: -219.5, z: 68, ry: 0.3 },
        { m: 'caixotes', x: -235.5, z: 67.5, ry: 0 },
        { m: 'carroca', x: -248, z: 65, ry: 1.2 },
        // lampiões de ferro com duas lanternas que acendem de noite (André 2026-11-17, no lugar dos postes de madeira)
        { m: 'lampiao', x: -218, z: 81.6, ry: 0 },
        { m: 'lampiao', x: -210, z: 88.4, ry: 0 },
        { m: 'lampiao', x: -202, z: 81.6, ry: 0 },
        { m: 'lampiao', x: -194, z: 88.4, ry: 0 },
        { m: 'lampiao', x: -186, z: 81.6, ry: 0 },
        { m: 'lampiao', x: -244, z: 75, ry: 0 },
        { m: 'lampiao', x: -220, z: 75, ry: 0 },
        { m: 'lampiao', x: -244, z: 96, ry: 0 },
        { m: 'lampiao', x: -229.3, z: 97.5, ry: 0 }, { m: 'lampiao', x: -222.7, z: 97.5, ry: 0 }, // na entrada da Casa do Comércio
        { m: 'lampiao', x: -178, z: 81.6, ry: 0 }, { m: 'lampiao', x: -176, z: 88.4, ry: 0 }, // no fim da rua, perto das carroças
        { m: 'cerca', x: -164, z: 75.0, ry: Math.PI / 2 },
        { m: 'cerca', x: -164, z: 77.5, ry: Math.PI / 2 },
        { m: 'cerca', x: -164, z: 80.0, ry: Math.PI / 2 },
        { m: 'cerca', x: -164, z: 82.5, ry: Math.PI / 2 },
        { m: 'cerca', x: -164, z: 85.0, ry: Math.PI / 2 },
        { m: 'cerca', x: -164, z: 87.5, ry: Math.PI / 2 },
        { m: 'cerca', x: -164, z: 90.0, ry: Math.PI / 2 },
        { m: 'cerca', x: -164, z: 92.5, ry: Math.PI / 2 },
        { m: 'cerca', x: -164, z: 95.0, ry: Math.PI / 2 },
      ],
    },
    npcs: [
      { id: 'v_heitor', nome: 'Capitão Heitor, o chefe do Rio Claro', visual: 'cabelo_m', onde: 'totem', escala: 1.06, roupa: 'peitoral2,calca2,botas2,capa2', arma: 'espada',
        tinta: { cabelo: 0x3a2a1e, roupa: 0x2e4a6a, calca: 0x2a2a30 }, funcao: 'dica', acoes: [], falas: [
          'Faz anos que ninguém chega do leste. Seja bem-vindo à cidade da ponte.',
          'Tudo que é raro passa por esta estrada. E a Névoa também.',
          'Tem manhã em que o rio amanhece cinza. Os velhos dizem que é mau sinal.'] },
      { id: 'v_otavio', nome: 'Otávio, o leiloeiro', visual: 'cabelo_m', onde: 'peca:comercio:0:-7:0', escala: 1.0, roupa: ROUPA_OFICIO, veste: { tunica: 0x2f5a3a, faixa: 0xd4a84a },
        tinta: { cabelo: 0x1e1a18, roupa: 0x2f5a3a, calca: 0x2a2620 }, funcao: 'leilao', acoes: ['leilao'], falas: [
          'Aqui o mundo inteiro vende e compra. Quem sabe negociar não precisa caçar tudo.',
          'Ponha à venda, escolha o preço e o prazo. Quando vender, o ouro fica comigo até você vir buscar.',
          'A casa fica com cinco por cento de cada venda. Justo, não acha?'] },
      { id: 'v_iara', nome: 'Mestra Iara, a instrutora', visual: 'shino', onde: 'peca:comercio:-6.4:-4:1.5708', escala: 1.0, roupa: 'peitoral3,calca3,botas3,capa3', arma: 'espada', friso: true,
        tinta: { cabelo: 0x1a1a22, roupa: 0x5a2a3a, calca: 0x2b2a30 }, funcao: 'resetar', acoes: ['resetar'], falas: [
          'Quer lutar de outro jeito? Eu devolvo seus pontos de atributo. As skills ficam, porque sobem usando.'] },
      // Guilda dos Aventureiros (André 2026-11-18; regras em shared/guilda.js, GUILDA aqui embaixo): a Brenda atrás do
      // balcão em L do corredor da frente e o mural de contratos na parede atrás dela. O mural não tem corpo (o quadro é
      // da Casa do Comércio, @quadro): é um "NPC objeto" só para o botão de ação aparecer perto (André: tudo com botão)
      { id: 'v_brenda', nome: 'Brenda, mestra da guilda', visual: 'vita', onde: 'peca:comercio:-6.4:3.4:1.5708', escala: 1.0, roupa: 'peitoral1,calca1,botas1,capa1', arma: 'espada',
        tinta: { cabelo: 0x7a3a1e, roupa: 0x5a4028, calca: 0x2e2a26 }, funcao: 'guilda', acoes: ['guilda'], falas: [
          'Contrato novo no mural. Escolha o seu.', 'Do F ao SS. Cada contrato conta.', 'Subir de rank pede pontos, nível e a Prova.'] },
      { id: 'v_mural_guilda', nome: 'Mural de contratos', cargo: 'Guilda dos Aventureiros', funcao: 'mural', objeto: true, onde: 'peca:comercio:-7.4:5:1.5708',
        acoes: [], falas: ['Contratos do dia. Pegue até 3.'] },
      ferreiroDe('v_galdino', 'Galdino, o ferreiro', 'cabelo_m', { cabelo: 0x2a1a10, roupa: 0x5a3a22, calca: 0x2f2a24 }, { tunica: 0x8a6a4a }, [
        'A bigorna, o forninho e a bancada são de todos. Use à vontade, eu só conserto e compro.',
        'Peça batida? Eu deixo nova por um punhado de ouro.'], { escala: 1.1 }),
      lojaDe('v_dalia', 'Dália, a comerciante', 'vivi', { cabelo: 0xc8a060, roupa: 0x6a8a3a, calca: 0x3c3a52 }, { tunica: 0x6a8a3a, corpete: 0x4a6a2a, saia: 0x5a4030, ate: 'joelho', avental: 0xe8dfc8 }, [
        'Poção, lenha, pedra... o que a estrada pede, eu tenho.',
        'A bancada aqui do lado é de todos, se quiser costurar.']),
      // os vendedores da Rua do Mercado (André 2026-11-16: "uns vendedores ambulantes que não fazem nada"): de enfeite,
      // atrás das bancas, só conversam
      vendedor('v_rosalina', 'Rosalina, a fruteira', 'Vendedora de frutas', 'shino', 'b1', { cabelo: 0x6a2a1a, roupa: 0xa85a3a, calca: 0x4a3a2a }, { tunica: 0xa85a3a, saia: 0x6a4a2a, ate: 'canela', avental: 0xf0e8d0 },
        'Maçã do vale, fresquinha. Leva duas, que a estrada é longa.'),
      vendedor('v_benedito', 'Benedito, o tecelão', 'Vendedor de tecidos', 'cabelo_m', 'b2', { cabelo: 0x3a3a3a, roupa: 0x5a3a7a, calca: 0x2a2a38 }, { tunica: 0x5a3a7a, faixa: 0xd4a84a },
        'Linho, lã e seda do leste. Toque, pode tocar.'),
      vendedor('v_marisa', 'Marisa, a peixeira', 'Vendedora de peixe', 'vivi', 'b3', { cabelo: 0x1a1a1a, roupa: 0x3a6a8a, calca: 0x2a3040 }, { tunica: 0x3a6a8a, saia: 0x2a4a5a, ate: 'joelho', avental: 0xe8e8e0 },
        'Peixe do Rio Claro, pescado hoje cedo. Juro pela minha avó.'),
      vendedor('v_anibal', 'Aníbal, o oleiro', 'Vendedor de cerâmica', 'fumiriya', 'b4', { cabelo: 0x5a4a3a, roupa: 0x8a6a4a, calca: 0x3a3028 }, { tunica: 0x8a6a4a, faixa: 0xc8b070 },
        'Pote de barro do Rio Claro não racha nem no inverno.'),
      vendedor('v_jurema', 'Jurema, a dos temperos', 'Vendedora de temperos', 'shibu', 'b5', { cabelo: 0x2a1a10, roupa: 0x9a7a2a, calca: 0x3a3020 }, { tunica: 0x9a7a2a, saia: 0x6a5020, ate: 'canela', faixa: 0x8a2a1a },
        'Pimenta, cravo e erva-doce. Comida sem tempero é castigo.'),
    ] },
  { id: 'pouso_serra', nome: 'Pouso da Serra', nivel: 38, totem: 'pouso_serra', jeito: 'Pedra, peles e fogueira grande, ao pé da serra',
    itens: ['forja', 'pedra_6x6', 'pedra_4x6', 'pedra_4x6'], banca: true,
    enfeites: [['fogueira', 'praca'], ['barris', 'casa'], ['caixotes', 'casa'], ['estandarte', 'praca'], ['banco', 'praca'], ['armas', 'casa']],
    npcs: [
      { id: 'v_ursula', nome: 'Úrsula, a caçadora', visual: 'shino', onde: 'totem', escala: 1.04, roupa: 'peitoral1,calca1,botas1,capa1', arma: 'espada',
        tinta: { cabelo: 0x6a3a1e, roupa: 0x5a4a32, calca: 0x3a3028 }, funcao: 'dica', acoes: [], falas: [
          'Que bom que chegou ao Pouso da Serra. Aqui a gente vive do que a serra deixa caçar.',
          'Tem uma gruta lá em cima que canta. Quem entra ouvindo aquele canto sai sem lembrar o caminho.',
          'A fogueira da praça é de todo mundo. Senta, esquenta e conta uma história.'] },
      ferreiroDe('v_bruno', 'Bruno Martelo, o ferreiro', 'cabelo_m', { cabelo: 0x1a1410, roupa: 0x4a3a2a, calca: 0x2a2620 }, { tunica: 0x6a5040 }, [
        'Ferro da serra é duro de trabalhar. E duro de quebrar.',
        'A bigorna é de todos. Eu só conserto e compro.'], { escala: 1.12 }),
      lojaDe('v_cida', 'Cida, a comerciante', 'vivi', { cabelo: 0x3a2214, roupa: 0x8a5a3a, calca: 0x3a3028 }, { tunica: 0x8a5a3a, saia: 0x5a3a2a, ate: 'canela', faixa: 0xd8c8a0 }, [
        'Pele, lenha e poção. Na serra não precisa de mais nada.',
        'O frio aqui pega de noite. Leve comida quente.']),
    ] },
  { id: 'juncal', nome: 'Juncal', nivel: 1, totem: 'juncos', jeito: 'A vila-forte da Geada na beira do Rio dos Juncos: praça e ruas de pedra, o Salão da Geada e as torres de vigia',
    itens: ['forja', 'casa_4x6', 'casa_4x4', 'casa_6x6'], banca: true,
    enfeites: [['barris', 'casa'], ['caixotes', 'casa'], ['estandarte', 'praca'], ['mesa', 'praca'], ['banco', 'praca']],
    // André 2026-12-01 ("a base principal do Juncal... onde vai nascer, muito parecida com a base do lado Chama... aumentar
    // um pouco de tamanho, mais bonitinha, mais elaborada; faz o padrão que você quiser"): a casa da Geada vira vila de
    // pedra como o Rio Claro. As casas, a ferraria, a banca e os enfeites de antes continuam onde estavam (itens, mesma
    // conta); em volta entram a praça e as ruas de pedra (a estrada do leste até a ponte e a do norte), o Salão da Geada
    // (a Pousada na cor do Rio Claro), sobrados e casas de pedra nos quatro bairros, duas torres de vigia no norte, o
    // pátio das carroças do outro lado da estrada e lampiões. Fica longe das bases dos clãs da Geada (Lobos em 479, 22).
    cidade: {
      fixa: true, chao: 'rio_chao', largura: 5, mataDepois: true, // árvores: ver "Juncal maior" depois das nativas
      praca: { x: 546, z: 43, r: 8.5 }, // Praça do Juncal (o totem no meio; as casas de antes em volta)
      ruas: [['e_leste', (x) => x > 516 && x < 578], ['t_gcaca1', (x, z) => z > -1 && z < 53], [[547.5, 34.6], [547.2, 21.5]], [[546.4, 51.4], [546.9, 55.2]]],
      pecas: [
        // bairro do norte: o Salão da Geada no fim da rua do norte, dois sobrados e as torres de vigia
        { n: 'salao', m: 'aurora_pousada', x: 547, z: 13.5, ry: 0 },
        { m: 'sobrado_6x6', x: 535, z: 17, ry: Math.PI / 2 },
        { m: 'sobrado_4x6', x: 557, z: 18, ry: -Math.PI / 2 },
        { n: 'torre_o', m: 'aurora_torre', x: 530, z: 6, ry: 0 },
        { n: 'torre_l', m: 'aurora_torre', x: 556, z: 4, ry: 0 },
        // bairro do oeste: casas de pedra viradas para a praça
        { m: 'pedra_6x6', x: 524, z: 35, ry: Math.PI / 2 },
        { m: 'pedra_4x6', x: 525, z: 47, ry: Math.PI / 2 },
        { m: 'sobrado_4x4', x: 524, z: 25, ry: Math.PI / 2 },
        // bairro do rio: entre a estrada do norte e o Rio dos Juncos
        { m: 'pedra_4x6', x: 572, z: 40, ry: -Math.PI / 2 },
        { m: 'sobrado_4x4', x: 572, z: 31, ry: -Math.PI / 2 },
        // do outro lado da estrada do leste, viradas para ela
        { m: 'pedra_6x6', x: 532, z: 70, ry: Math.PI },
        { m: 'sobrado_6x6', x: 561, z: 63, ry: Math.PI },
      ],
      enfeites: [
        { m: 'lampiao', x: 551.5, z: 27, ry: 0 }, { m: 'lampiao', x: 543.6, z: 23, ry: 0 },
        { m: 'lampiao', x: 530, z: 57.5, ry: 0 }, { m: 'lampiao', x: 540, z: 61, ry: 0 }, { m: 'lampiao', x: 553, z: 57.5, ry: 0 }, { m: 'lampiao', x: 566, z: 54.5, ry: 0 },
        { m: 'lampiao', x: 573.5, z: 46, ry: 0 }, { m: 'lampiao', x: 558, z: 42, ry: 0 }, { m: 'lampiao', x: 568.5, z: 22, ry: 0 },
        { m: 'estandarte', x: 543, z: 21.2, ry: 0 }, { m: 'estandarte', x: 551, z: 21.2, ry: 0 },
        { m: 'estandarte', x: 529.5, z: 9, ry: 0 }, { m: 'estandarte', x: 556.5, z: 7.5, ry: 0 },
        { m: 'armas', x: 534, z: 6.5, ry: Math.PI / 2 }, { m: 'armas', x: 552, z: 5, ry: -Math.PI / 2 },
        { m: 'fogueira', x: 531.5, z: 29.5, ry: 0 }, { m: 'banco', x: 529.5, z: 29.5, ry: Math.PI / 2 }, { m: 'banco', x: 531.5, z: 27.3, ry: 0 },
        { m: 'mesa', x: 539, z: 24.5, ry: 0 }, { m: 'banco', x: 539, z: 22.3, ry: 0 }, { m: 'banco', x: 539, z: 26.7, ry: Math.PI },
        { m: 'barris', x: 528, z: 51.5, ry: 0.4 }, { m: 'caixotes', x: 569, z: 44.5, ry: 0 }, { m: 'barril', x: 568.5, z: 35.5, ry: 0 },
        { m: 'carroca_carga', x: 545, z: 69, ry: 1.3 }, { m: 'carroca_carga', x: 551, z: 70.5, ry: 1.5 }, { m: 'carga', x: 540.5, z: 67, ry: 0.3 },
        { m: 'caixotes', x: 555.5, z: 66.5, ry: 0.2 }, { m: 'barris', x: 537.5, z: 74, ry: 0 },
      ],
    },
    npcs: [
      { id: 'v_tiao', nome: 'Tião dos Juncos, o chefe do Juncal', visual: 'fumiriya', onde: 'totem', escala: 0.98, roupa: 'peitoral0,calca0,botas0,capa0',
        veste: { tunica: 0x4a6a5a, faixa: 0xc8b070 }, tinta: { cabelo: 0x5a4a3a, roupa: 0x4a6a5a, calca: 0x3a3a30 }, funcao: 'dica', acoes: [], falas: [
          'O rio dá peixe, junco e notícia. Quase sempre nessa ordem.',
          'De noite uma luz roxa sai da gruta e vai para o mar. Ninguém aqui chega perto.',
          'Com três totens acesos você atravessa Vael inteiro num piscar de olhos.'] },
      { id: 'v_recrutador_geada', nome: 'Sargenta Hela, a recrutadora', visual: 'shibu', onde: 'casa:0', escala: 1.04, roupa: 'peitoral2,calca2,botas2,capa2', arma: 'espada',
        tinta: { cabelo: 0xe9e4d8, roupa: 0x1c2a4a, calca: 0x2b2a30 }, funcao: 'recrutador', acoes: ['recrutar'], falas: [ // clã (André 2026-11-22, shared/cla.js)
          'Quer soldados? A Geada não falta gente com fome de luta.', 'Recruta barato, veterano caro, elite do seu tamanho.', 'Soldado sem soldo vai embora. Pague a semana.'] },
      ferreiroDe('v_lia', 'Lia, a ferreira', 'shibu', { cabelo: 0x8a2a1e, roupa: 0x5a3a2a, calca: 0x2f2a24 }, { tunica: 0x7a5a3a, saia: 0x4a3626, ate: 'joelho', avental: 0x3a2a1e }, [
        'Ferro molhado enferruja. Aqui tudo leva graxa de peixe. Funciona, juro.',
        'A bigorna é de todos. Eu conserto e compro o que você não quiser.']),
      lojaDe('v_zeca', 'Zeca, o comerciante', 'cabelo_m', { cabelo: 0x2a2a2a, roupa: 0x3a5a7a, calca: 0x2a3040 }, { tunica: 0x3a5a7a, faixa: 0xe0d0a0 }, [
        'Isca, linha, poção. E o peixe mais fresco de Vael.',
        'Vende pra mim o que pescar. Eu pago justo.']),
    ] },
  { id: 'porto', nome: 'Porto de Vael', nivel: 48, totem: 'porto_vael', semCasas: true, jeito: 'Cais, armazéns e barcos (os terrenos continuam)',
    itens: ['forja'], banca: true, enfeites: [['barris', 'praca'], ['caixotes', 'praca'], ['estandarte', 'praca']],
    npcs: [
      { id: 'v_odete', nome: 'Capitã Odete, a chefe do Porto', visual: 'vivi', onde: 'totem', escala: 1.04, roupa: 'peitoral2,calca2,botas2,capa2', arma: 'espada',
        tinta: { cabelo: 0x2a1a14, roupa: 0x1e3a5a, calca: 0x2a2a30 }, funcao: 'dica', acoes: [], falas: [
          'O barquinho leva dois. Navio de verdade, só com quarenta mil de ouro e muita madeira.',
          'O mar esquece quem não respeita ele.',
          'Antes da névoa, dava pra ver a Ilha do Meio daqui.'] },
      ferreiroDe('v_ruy', 'Ruy, o ferreiro', 'cabelo_m', { cabelo: 0x4a3a2a, roupa: 0x4a4038, calca: 0x2e2a26 }, { tunica: 0x7a6a5a }, [
        'Âncora, corrente, prego de casco. E espada, se pedir com jeito.',
        'A bigorna é de todos. Eu conserto e compro.']),
      lojaDe('v_graca', 'Graça, a comerciante', 'shibu', { cabelo: 0x3a2a1a, roupa: 0x8a6a3a, calca: 0x3a3028 }, { tunica: 0x8a6a3a, saia: 0x5a4030, ate: 'canela', avental: 0xe8dfc8 }, [
        'Tudo que chega pelo mar passa pela minha banca.',
        'Corda e poção nunca sobram num porto.']),
    ] },
  { id: 'vila_mare', nome: 'Vila da Maré', nivel: 50, totem: 'ilha', jeito: 'Redes de pesca e barcos virados no meio da Ilha do Meio',
    itens: ['forja', 'casa_4x6', 'casa_4x4', 'casa_6x6'], banca: true,
    enfeites: [['barris', 'casa'], ['caixotes', 'casa'], ['mesa', 'praca'], ['estandarte', 'praca'], ['banco', 'praca']],
    npcs: [
      { id: 'v_coral', nome: 'Avó Coral, a chefe da Maré', visual: 'shino', onde: 'totem', escala: 0.95, roupa: 'peitoral0,botas0,capa1',
        veste: { tunica: 0x3a6a8a, saia: 0x3a6a8a, ate: 'canela', faixa: 0xe8e4f4 }, tinta: { cabelo: 0xe8e4dc, roupa: 0x3a6a8a, calca: 0x2f4a6a }, funcao: 'dica', acoes: [], falas: [
          'Na Maré todo mundo pesca, até as crianças.',
          'Barco que não navega mais vira telhado. Aqui nada se perde.',
          'Toda noite a luz roxa passa por cima da ilha, indo para o sul.'] },
      ferreiroDe('v_teodoro', 'Teodoro, o ferreiro', 'cabelo_m', { cabelo: 0x6a5a4a, roupa: 0x4a5a5a, calca: 0x2e2a26 }, { tunica: 0x6a7a7a }, [
        'Sal come o ferro. Eu como o sal: venho consertando há quarenta anos.',
        'A bigorna é de todos. Eu conserto e compro.'], { escala: 1.04 }),
      lojaDe('v_perola', 'Pérola, a comerciante', 'vivi', { cabelo: 0x1a2a3a, roupa: 0x5a8aaa, calca: 0x2f4a6a }, { tunica: 0x5a8aaa, saia: 0x3a6a8a, ate: 'joelho', faixa: 0xf0e8d8 }, [
        'Concha, pérola, peixe seco. E poção, que ninguém vive só de peixe.',
        'Do continente quase ninguém vem. Que bom que você veio.']),
    ] },
  { id: 'aurora', nome: 'Aurora', nivel: 64, totem: 'aurora', semCasas: true, jeito: 'Pedra branca e torres apagadas; só a praça tem gente (os bairros são dos terrenos)',
    itens: ['forja'], banca: true, enfeites: [['estandarte', 'praca'], ['estandarte', 'praca'], ['barris', 'praca'], ['mesa', 'praca']],
    // Aurora viva (André 2026-11-12, esboço aprovado: /mnt/project-files/historia/aurora-viva-v1.jpg): a cidade de pedra
    // branca (2026-11-29: casas do Rio Claro, prédios grandes na cor do Rio Claro no app) nos corredores entre os 4 bairros dos terrenos (nada em cima deles). Peças no lugar do esboço (x, z do mundo;
    // ry = para onde a porta olha). Escura e vazia até a Vesper cair (acende: a missão que acende as janelas e as torres).
    cidade: {
      acende: 'f3',
      praca: { x: 200, z: 1085, r: 10 }, // Praça das Luzes (calçada branca); a estrada passa no meio dela
      // a banca da Lume (André 2026-12-08: "uma vendinha que em vez de tá virada pra rua, tá virada pro mato"): no lugar
      // fixo, de frente para a estrada do mar (a conta das mini vilas virava a banca para o totem, que fica na grama)
      banca: { x: 185.4, z: 1063.6, ry: 1.4 },
      // ruas de pedra branca: em cima das estradas que já existem (do Portão do Mar à praça, para o leste até o Templo,
      // para o oeste até a Pousada) e a nova, da praça ao Paço
      ruas: [['e_aurora', (x, z) => z >= 1024.5 && z < 1084.6 && x > 185 && x < 215], [[192.13, 1048.7], [188.62, 1047.88]], // a estrada até a praça e o caminho da estrada até a porta da Casa do Comércio
        ['e_aurora', (x, z) => z > 1084.6 && z < 1105 && x > 199 && x <= 258],
        ['e_aurora_n', (x, z) => x >= 136 && x <= 201 && z > 1080 && z < 1100], [[200, 1093], [200, 1146.6]],
        [[254, 1097.4], [255.8, 1088.6]], [[130.6, 1094.2], [129.4, 1086.8]], // e os caminhos até a porta do Templo e da Pousada
        // as estradas de entrada viram rua no bairro novo (André 2026-11-29): a do oeste até x 100 e a do leste até x 300
        ['e_aurora_n', (x, z) => x >= 100 && x < 137], ['e_aurora', (x, z) => x >= 257 && x <= 300 && z > 1090]],
      pecas: [
        { n: 'portao', m: 'aurora_portao', x: 198.3, z: 1023, ry: -0.184 }, // Portão do Mar, na estrada do cais
        // Casa do Comércio de Aurora (André 2026-12-08: "uma casa do comércio em Aurora, no mesmo esquema... outros NPCs"):
        // a mesma Casa do Comércio grande do Rio Claro (leilão, reset, alquimia e Guilda), de entrar a pé. Primeiro ficou
        // fora da cidade, do lado do Portão do Mar (216, 1013); André 2026-12-08: "ficou fora da cidade, do lado esquerdo.
        // Logo entrando na cidade, à direita tem uma área gigante vazia. Transfere pra lá": entrando pelo Portão do Mar, à
        // direita da estrada, no canto da rua do Bairro do Noroeste (os terrenos ficam no resto do bairro: a Casa entra como
        // praça, terreno nenhum em cima dela), a porta virada para a estrada (leste), de frente para a Rua do Mercado
        { n: 'comercio', m: 'comercio_grande', x: 178.5, z: 1045.5, ry: 1.34 },
        { n: 'fonte', m: 'aurora_fonte', x: 204.5, z: 1079.5, ry: 0 }, // a fonte e a Chama de Aethra, no canto da praça sem estrada
        // Rua do Mercado, do lado leste da estrada do mar (a estrada encosta no bairro do noroeste)
        { n: 'padaria', m: 'sobrado_4x4', x: 203.5, z: 1034, ry: -Math.PI / 2 },
        { n: 'velas', m: 'sobrado_4x4', x: 203.5, z: 1041, ry: -Math.PI / 2 },
        { n: 'tecidos', m: 'sobrado_4x4', x: 203.5, z: 1048, ry: -Math.PI / 2 },
        { n: 'cristais', m: 'sobrado_4x4', x: 203.5, z: 1055, ry: -Math.PI / 2 },
        { n: 'comida', m: 'sobrado_4x4', x: 203.5, z: 1062, ry: -Math.PI / 2 },
        // rua do oeste: a casa da avó da Cecília, a do Kael e a Pousada da Lanterna na entrada da cidade
        { n: 'avo', m: 'casa_4x6', x: 155, z: 1080, ry: 0 },
        { n: 'kael', m: 'casa_4x6', x: 174, z: 1080, ry: 0 },
        { n: 'pousada', m: 'aurora_pousada', x: 130, z: 1080, ry: 0 },
        // rua do leste: duas casas de moradores e o Templo da Luz no fim da rua, olhando para a praça
        { n: 'casa_leste1', m: 'casa_4x6', x: 226, z: 1085, ry: 0 },
        { n: 'casa_leste2', m: 'casa_4x6', x: 246, z: 1086, ry: 0 },
        { n: 'templo', m: 'aurora_templo', x: 264, z: 1088, ry: -Math.PI / 2 },
        // rua do sul: o Paço da Guardiã, olhando para a praça, com uma torre de cada lado
        { n: 'paco', m: 'aurora_paco', x: 200, z: 1154, ry: Math.PI },
        { n: 'torre_paco_o', m: 'aurora_torre', x: 190, z: 1150, ry: Math.PI },
        { n: 'torre_paco_l', m: 'aurora_torre', x: 210, z: 1150, ry: Math.PI },
        // as 4 torres de cristal, nos cantos da cidade (as de oeste e a de sudeste no alto do morro)
        { n: 'torre_no', m: 'aurora_torre', x: 124, z: 1030, olha: true },
        { n: 'torre_ne', m: 'aurora_torre', x: 266, z: 1019, olha: true },
        { n: 'torre_so', m: 'aurora_torre', x: 130, z: 1148, olha: true },
        { n: 'torre_se', m: 'aurora_torre', x: 270, z: 1146, olha: true },
        // André 2026-11-29 ("as casas de Aurora no estilo das do Rio Claro e preencher mais a cidade, parece um deserto
        // espaçado"): casas do Rio Claro dos dois lados das ruas e das estradas de entrada (oeste e leste), em duas
        // fileiras, fora dos 4 bairros dos terrenos, das árvores e das estradas. Gerado uma vez (posição fixa).
        { m: 'casa_4x4', x: 196.1, z: 1059.5, ry: -1.666 },
        { m: 'casa_4x6', x: 190.4, z: 1028.7, ry: 1.335 },
        { m: 'sobrado_4x4', x: 216.1, z: 1086.1, ry: -0.284 },
        { m: 'sobrado_4x6', x: 139.1, z: 1100.3, ry: -3.015 },
        { m: 'casa_4x4', x: 180.5, z: 1082.2, ry: 0.157 },
        { m: 'sobrado_4x4', x: 167.7, z: 1084.1, ry: 0.146 },
        { m: 'casa_4x6', x: 161.9, z: 1084, ry: 0.145 },
        { m: 'casa_4x4', x: 150.5, z: 1086.7, ry: 0.146 },
        { m: 'casa_4x6', x: 144, z: 1086.6, ry: 0.139 },
        { m: 'sobrado_4x4', x: 205.5, z: 1100, ry: -1.571 },
        { m: 'sobrado_4x6', x: 206.5, z: 1136.7, ry: -1.571 },
        { m: 'pedra_4x6', x: 206.5, z: 1142.6, ry: -1.571 },
        { m: 'casa_4x4', x: 194.5, z: 1100, ry: 1.571 },
        { m: 'sobrado_4x4', x: 194.5, z: 1105.9, ry: 1.571 },
        { m: 'casa_4x6', x: 193.5, z: 1136.7, ry: 1.571 },
        { m: 'sobrado_4x6', x: 193.5, z: 1142.6, ry: 1.571 },
        { m: 'casa_4x4', x: 124.4, z: 1090.4, ry: 1.732 },
        { m: 'casa_4x6', x: 133.1, z: 1100.9, ry: -3.063 },
        { m: 'sobrado_4x4', x: 126.6, z: 1100.9, ry: -2.857 },
        { m: 'sobrado_4x6', x: 273.8, z: 1092.4, ry: -0.116 },
        { m: 'casa_4x4', x: 262.3, z: 1103.9, ry: 3.077 },
        { m: 'sobrado_4x4', x: 268.1, z: 1104.1, ry: 3.115 },
        { m: 'casa_4x6', x: 205.7, z: 1067.8, ry: -1.409 },
        { m: 'sobrado_4x6', x: 183.3, z: 1021.5, ry: 1.346 },
        { m: 'casa_4x4', x: 214.4, z: 1076.7, ry: -0.328 },
        { m: 'sobrado_4x4', x: 237, z: 1081.9, ry: -0.147 },
        { m: 'sobrado_4x6', x: 252.2, z: 1082.6, ry: -0.089 },
        { m: 'casa_4x4', x: 148.5, z: 1078.4, ry: 0.141 },
        { m: 'casa_4x6', x: 142.8, z: 1078.2, ry: 0.139 },
        { m: 'casa_4x4', x: 214, z: 1143.6, ry: -1.571 },
        { m: 'sobrado_4x4', x: 186, z: 1143.6, ry: 1.571 },
        { m: 'sobrado_4x6', x: 135.6, z: 1109.2, ry: -3.068 },
        { m: 'casa_4x4', x: 129.7, z: 1108.8, ry: -2.943 },
        { m: 'sobrado_4x4', x: 121.1, z: 1082.1, ry: 0.285 },
        { m: 'casa_4x6', x: 114.7, z: 1083.4, ry: 0.391 },
        { m: 'sobrado_4x6', x: 105.8, z: 1086.3, ry: 0.101 },
        { m: 'casa_4x4', x: 264.8, z: 1112.5, ry: 3.094 },
        { m: 'casa_4x6', x: 278.3, z: 1117.1, ry: 2.698 },
      ],
      // lampiões dos dois lados das ruas e barris, caixotes, bancos e carroças encostados nas casas (sólidos)
      enfeites: [
        { m: 'lampiao', x: 189.87, z: 1044.78, ry: 1.34 }, { m: 'lampiao', x: 188.36, z: 1051.21, ry: 1.34 }, // na entrada da Casa do Comércio (como no Rio Claro)
        { m: 'lampiao', x: 197.8, z: 1038, ry: -0.255 },
        { m: 'lampiao', x: 195.4, z: 1048.1, ry: -0.213 },
        { m: 'lampiao', x: 193.4, z: 1062.5, ry: -0.023 },
        { m: 'lampiao', x: 194.2, z: 1071.3, ry: 0.242 },
        { m: 'lampiao', x: 193, z: 1032.7, ry: -0.248 },
        { m: 'lampiao', x: 187.9, z: 1070.7, ry: 0.162 },
        { m: 'lampiao', x: 218.3, z: 1089.4, ry: 1.306 },
        { m: 'lampiao', x: 249.9, z: 1094.5, ry: 1.481 },
        { m: 'lampiao', x: 211.8, z: 1093.7, ry: 1.27 },
        { m: 'lampiao', x: 182.3, z: 1090.5, ry: -1.414 },
        { m: 'lampiao', x: 148.5, z: 1095.5, ry: -1.43 },
        { m: 'lampiao', x: 185.8, z: 1083.9, ry: -1.419 },
        { m: 'lampiao', x: 172.9, z: 1085.9, ry: -1.426 },
        { m: 'lampiao', x: 159.2, z: 1087.9, ry: -1.422 },
        { m: 'lampiao', x: 147.7, z: 1089.6, ry: -1.43 },
        { m: 'lampiao', x: 137.4, z: 1091, ry: -1.444 },
        { m: 'lampiao', x: 203, z: 1105.4, ry: 0 },
        { m: 'lampiao', x: 203, z: 1116.3, ry: 0 },
        { m: 'lampiao', x: 203, z: 1127.3, ry: 0 },
        { m: 'lampiao', x: 197, z: 1109.4, ry: 0 },
        { m: 'lampiao', x: 197, z: 1120.3, ry: 0 },
        { m: 'lampiao', x: 197, z: 1131.2, ry: 0 },
        { m: 'lampiao', x: 257.9, z: 1093.5, ry: 2.94 },
        { m: 'lampiao', x: 132.8, z: 1089, ry: -2.981 },
        { m: 'lampiao', x: 122.9, z: 1099.5, ry: -1.18 },
        { m: 'lampiao', x: 113.2, z: 1102.9, ry: -1.306 },
        { m: 'lampiao', x: 101.6, z: 1104.2, ry: -1.713 },
        { m: 'lampiao', x: 121.7, z: 1093.6, ry: -1.216 },
        { m: 'lampiao', x: 112.6, z: 1096.9, ry: -1.301 },
        { m: 'lampiao', x: 103.4, z: 1098.4, ry: -1.713 },
        { m: 'lampiao', x: 266.9, z: 1095.6, ry: 1.549 },
        { m: 'lampiao', x: 278.2, z: 1097, ry: 1.253 },
        { m: 'lampiao', x: 287, z: 1101.2, ry: 1.191 },
        { m: 'lampiao', x: 295.6, z: 1104.2, ry: 1.309 },
        { m: 'lampiao', x: 271.5, z: 1101.8, ry: 1.518 },
        { m: 'lampiao', x: 279.7, z: 1104.3, ry: 1.09 },
        { m: 'lampiao', x: 288.9, z: 1108.4, ry: 1.223 },
      ] },
    npcs: [
      // ate: depois do fim da história ela muda para o Paço da Guardiã (v_elara_paco, Aurora viva)
      { id: 'v_elara', nome: 'Guardiã Elara, a chefe de Aurora', visual: 'shibu', onde: 'totem', ate: 'f3', escala: 1.03, roupa: 'peitoral3,calca3,botas3,capa3', arma: 'espada', friso: true,
        tinta: { cabelo: 0xd8d8e8, roupa: 0xe8e4d8, calca: 0x5a5a6a }, funcao: 'dica', acoes: [], falas: [
          'Só a praça ainda tem gente. As casas vazias acendem as janelas sozinhas à noite.',
          'Aurora esqueceu de si mesma. A gente só lembra porque não sai de perto da praça.'] },
      ferreiroDe('v_icaro', 'Ícaro, o ferreiro', 'cabelo_m', { cabelo: 0xb8a888, roupa: 0x5a5a6a, calca: 0x2e2a30 }, { tunica: 0x8a8a9a }, [
        'O cristal daqui corta melhor que aço. Pena que quase ninguém lembra como forjar.',
        'A bigorna é de todos. Eu conserto e compro.']),
      lojaDe('v_lume', 'Lume, a comerciante', 'shino', { cabelo: 0xe8c860, roupa: 0xc8b890, calca: 0x4a4a5a }, { tunica: 0xc8b890, saia: 0x8a7a5a, ate: 'canela', faixa: 0x8a6ad0 }, [
        'Velas, poções e pão. O resto, a Névoa levou.',
        'Você não é daqui... mas parece que eu te conheço.']),
      // o Kael passa a morar em Aurora depois da missão "Kael" (depois: o app só mostra para quem já fez; Entrega 5)
      { id: 'v_kael', nome: 'Kael, a Lâmina Cinzenta', visual: 'cabelo_m', onde: 'cidade:kael', depois: 'h14', escala: 1.04, roupa: 'peitoral2,calca2,botas2,capa2', arma: 'espada',
        tinta: { cabelo: 0x9a9aa4, roupa: 0x6a6e78, calca: 0x2e2e34 }, funcao: 'dica', acoes: [], falas: [
          'Aurora é terra livre. Aqui eu não levanto a espada. Lá fora, é outra conversa.',
          'O Dario escolheu a Chama. Pior para ele.',
          'A Geada não esquece. Nem eu.'] },
      // Aurora viva (André 2026-11-12, esboço aprovado): depois da Vesper (depois: 'f3', a última missão) a cidade tem
      // gente de novo. A Elara muda para o Paço; o mercado abre; moradores na porta de casa.
      { id: 'v_elara_paco', nome: 'Guardiã Elara, a chefe de Aurora', visual: 'shibu', onde: 'cidade:paco', depois: 'f3', escala: 1.03, roupa: 'peitoral3,calca3,botas3,capa3', arma: 'espada', friso: true,
        tinta: { cabelo: 0xd8d8e8, roupa: 0xe8e4d8, calca: 0x5a5a6a }, funcao: 'dica', acoes: [], falas: [
          'As janelas acendem sozinhas de novo. Mas agora tem alguém atrás de cada uma.',
          'Aurora lembrou o próprio nome. E o seu, Estrela de Aethra.'] },
      { ...lojaDe('v_iris', 'Íris, a tecelã', 'vivi', { cabelo: 0x6a3a5a, roupa: 0x8a5aa0, calca: 0x3a3048 }, { tunica: 0x8a5aa0, saia: 0x5a3a6a, ate: 'canela', faixa: 0xe8d8a0 }, [
        'Linho branco de Aurora, tingido de azul da manhã. Faz trezentos anos que eu não tecia.',
        'O tear lembrou antes de mim. As mãos foram sozinhas.']), onde: 'cidade:tecidos', depois: 'f3' },
      { ...lojaDe('v_caio', 'Caio, o cristaleiro', 'cabelo_m', { cabelo: 0x3a4a5a, roupa: 0x4a6a8a, calca: 0x2a2e38 }, { tunica: 0x4a6a8a, faixa: 0x9ad0f0 }, [
        'Cristal de Aurora canta quando está bem lapidado. Escute.',
        'As torres acenderam e eu chorei. Não conte para a Íris.']), onde: 'cidade:cristais', depois: 'f3' },
      { ...lojaDe('v_nina', 'Nina, a quitandeira', 'shino', { cabelo: 0x8a4a2a, roupa: 0xb88a4a, calca: 0x4a3a2a }, { tunica: 0xb88a4a, saia: 0x6a4a2a, ate: 'joelho', avental: 0xf0e8d0 }, [
        'Fruta do pomar do Paço, pão do Olavo, mel da serra. Aurora come bem de novo.',
        'Leva uma maçã. Por conta da casa, Estrela.']), onde: 'cidade:comida', depois: 'f3' },
      { id: 'v_olavo', nome: 'Olavo, o padeiro', visual: 'cabelo_m', onde: 'cidade:padaria', depois: 'f3', escala: 1.02, roupa: 'peitoral0,botas0',
        tinta: { cabelo: 0x5a4a3a, roupa: 0xe8e0d0, calca: 0x4a4038 }, veste: { tunica: 0xe8e0d0, avental: 0xf4efe4 }, funcao: 'dica', acoes: [], falas: [
          'O forno ficou trezentos anos frio. Hoje o pão saiu dourado na primeira fornada.',
          'Cheiro de pão é o jeito mais rápido de uma cidade lembrar que está viva.'] },
      { id: 'v_zelia', nome: 'Dona Zélia, a das velas', cargo: 'Vendedora de velas', visual: 'shino', onde: 'cidade:velas', depois: 'f3', escala: 0.95, roupa: 'peitoral0,botas0,capa1',
        tinta: { cabelo: 0xe0dcd4, roupa: 0x7a5a8a, calca: 0x3a3040 }, veste: { tunica: 0x7a5a8a, saia: 0x5a4068, ate: 'canela', faixa: 0xf0e0a0 }, funcao: 'dica', acoes: [], falas: [
          'Eu acendia vela para ninguém, toda noite. Agora acendo para todo mundo.',
          'Vela de Aurora não apaga com vento. Só com esquecimento.'] },
      { id: 'v_anselmo', nome: 'Irmão Anselmo, do Templo da Luz', cargo: 'Sacerdote do Templo', visual: 'cabelo_m', onde: 'cidade:templo', depois: 'f3', escala: 1.0, roupa: 'peitoral0,botas0,capa1', arma: 'cajado',
        tinta: { cabelo: 0x8a8a8a, roupa: 0xe8e4d8, calca: 0x6a6a7a }, veste: { tunica: 0xe8e4d8, saia: 0xe8e4d8, ate: 'canela', faixa: 0x9ad0f0 }, funcao: 'dica', acoes: [], falas: [
          'O Templo guardava a luz da estrela. Você devolveu o resto.',
          'Reze se quiser. Ou só sente um pouco. A luz não cobra nada.'] },
      { id: 'v_lia', nome: 'Lia, a dona da Pousada da Lanterna', visual: 'vivi', onde: 'cidade:pousada', depois: 'f3', escala: 1.0, roupa: 'peitoral0,botas0',
        tinta: { cabelo: 0xc87a3a, roupa: 0x5a7a4a, calca: 0x3a3028 }, veste: { tunica: 0x5a7a4a, saia: 0x3a4a30, ate: 'canela', avental: 0xf0e8d8 }, funcao: 'dica', acoes: [], falas: [
          'Pousada cheia! Gente que nem sabia que era de Aurora voltando para casa.',
          'A lanterna da porta acendeu sozinha. Por isso o nome.'] },
      { id: 'v_hugo', nome: 'Hugo, o guarda do Portão do Mar', visual: 'fumiriya', onde: 'cidade:portao', depois: 'f3', escala: 1.05, roupa: 'peitoral2,calca2,botas2,capa2', arma: 'espada',
        tinta: { cabelo: 0x2a2018, roupa: 0x2e4a7a, calca: 0x2a2a30 }, funcao: 'dica', acoes: [], falas: [
          'Navio chegando todo dia. Eu tinha esquecido como é bom ter trabalho.',
          'Bem-vinda a Aurora. É a primeira vez que eu digo isso em trezentos anos.'] },
      { id: 'v_teo', nome: 'Teo, o menino da praça', visual: 'cabelo_m', onde: 'cidade:fonte', depois: 'f3', escala: 0.82, roupa: 'peitoral0,botas0',
        tinta: { cabelo: 0x6a4a2a, roupa: 0x4a7aa0, calca: 0x3a3a48 }, veste: { tunica: 0x4a7aa0 }, funcao: 'dica', acoes: [], falas: [
          'Você é a Estrela! A minha avó disse. Ela lembra de tudo agora!',
          'Quando eu crescer vou ter uma espada igual a sua.'] },
      // Casa do Comércio de Aurora (André 2026-12-08: "que tenha tudo que tem na casa do comércio... mas vão ser outros
      // NPCs"): os mesmos lugares da do Rio Claro (o leiloeiro atrás do balcão, o instrutor e a alquimista nos corredores,
      // a mestra da guilda e o mural no corredor da frente), gente nova. O leilão é um só para o mundo todo (o mesmo do
      // Otávio); a Guilda é a mesma (rank, contratos e o "Voltar à Guilda", que leva ao mural do Rio Claro). Sempre
      // abertos (não esperam o fim da história, como o resto de Aurora viva)
      { id: 'v_aurelio', nome: 'Aurélio, o leiloeiro', visual: 'fumiriya', onde: 'peca:comercio:0:-7:0', escala: 1.0, roupa: ROUPA_OFICIO, veste: { tunica: 0x2a3e6a, faixa: 0xc8ccd8 },
        tinta: { cabelo: 0x8a8a94, roupa: 0x2a3e6a, calca: 0x2a2a34 }, funcao: 'leilao', acoes: ['leilao'], falas: [
          'O leilão daqui e o do Rio Claro são o mesmo livro. O que se vende lá, se compra aqui.',
          'Ponha à venda, escolha o preço e o prazo. Quando vender, o ouro espera por você no meu balcão.',
          'Navio no cais, mercadoria no balcão. Aurora voltou a negociar.'] },
      { id: 'v_caetano', nome: 'Mestre Caetano, o instrutor', visual: 'cabelo_m', onde: 'peca:comercio:-6.4:-4:1.5708', escala: 1.04, roupa: 'peitoral3,calca3,botas3,capa3', arma: 'espada', friso: true,
        tinta: { cabelo: 0x2a2620, roupa: 0x2e4a6a, calca: 0x2a2a30 }, funcao: 'resetar', acoes: ['resetar'], falas: [
          'Errou a mão nos atributos? Eu devolvo os pontos. As skills ficam, porque sobem usando.',
          'A Iara, do Rio Claro, aprendeu comigo. Ou fui eu que aprendi com ela. Já nem lembro.'] },
      { id: 'v_selene', nome: 'Selene, a alquimista', visual: 'vivi', onde: 'peca:comercio:6.4:-4:-1.5708', escala: 0.98, roupa: 'peitoral0,botas0,capa2',
        veste: { tunica: 0x2a4a5a, saia: 0x2a4a5a, ate: 'canela', faixa: 0x9ad0f0, avental: 0x3a3a44 }, tinta: { cabelo: 0xd8dce8, roupa: 0x2a4a5a, calca: 0x2a2e38 },
        funcao: 'alquimia', acoes: ['alquimia'], falas: [
          'Dez selos fracos viram um forte, se o ouro ajudar. A Mirela ensina igual, mas o meu caldeirão é de cristal.',
          'Até o Mítico eu chego. Mas o Mítico quase sempre desanda, até aqui em Aurora.',
          'Runa com runa, selo com selo. Misturar os dois só dá fumaça azul.'] },
      { id: 'v_valquiria', nome: 'Valquíria, mestra da guilda', visual: 'shino', onde: 'peca:comercio:-6.4:3.4:1.5708', escala: 1.02, roupa: 'peitoral2,calca2,botas2,capa2', arma: 'espada',
        tinta: { cabelo: 0x1a1a22, roupa: 0x3a4a5a, calca: 0x2a2a30 }, funcao: 'guilda', acoes: ['guilda'], falas: [
          'Os mesmos contratos do mural do Rio Claro. A Guilda é uma só.', 'Do F ao SS. Em Aurora só chega quem já subiu.', 'Subir de rank pede pontos, nível e a Prova.'] },
      { id: 'v_mural_guilda_aurora', nome: 'Mural de contratos', cargo: 'Guilda dos Aventureiros', funcao: 'mural', objeto: true, onde: 'peca:comercio:-7.4:5:1.5708',
        acoes: [], falas: ['Contratos do dia. Pegue até 3.'] },
    ] },
  { id: 'vila_veu', nome: 'Vila do Véu', nivel: 80, totem: 'posto_leste', jeito: 'Forjas de brasa e pedra escura em volta do Posto do Leste',
    itens: ['forja', 'pedra_6x6', 'pedra_4x6', 'pedra_4x6'], banca: true,
    enfeites: [['barris', 'casa'], ['caixotes', 'casa'], ['bigorna_enfeite', 'casa'], ['estandarte', 'praca'], ['armas', 'casa']],
    npcs: [
      { id: 'v_bras', nome: 'Brás, o vigia', visual: 'fumiriya', onde: 'totem', escala: 1.05, roupa: 'peitoral2,calca2,botas2,capa2', arma: 'espada',
        tinta: { cabelo: 0x1a1410, roupa: 0x3a2a2a, calca: 0x2a2020 }, funcao: 'dica', acoes: [], falas: [
          'Daqui se vê o Morro do Véu. Ninguém sobe lá faz trezentos anos.',
          'As forjas de brasa nunca apagam. Nem de noite.'] },
      ferreiroDe('v_nadia', 'Nádia, a ferreira', 'vivi', { cabelo: 0x1a1a1a, roupa: 0x5a2a1e, calca: 0x2a2020 }, { tunica: 0x6a3a2a, saia: 0x3a2a20, ate: 'joelho', avental: 0x2a1e18 }, [
        'Brasa viva derrete até cristal. Cuidado com os dedos.',
        'A bigorna é de todos. Eu conserto e compro.']),
      lojaDe('v_otto', 'Otto, o comerciante', 'cabelo_m', { cabelo: 0x5a3a2a, roupa: 0x5a4a3a, calca: 0x2e2a26 }, { tunica: 0x5a4a3a, faixa: 0xb8401e }, [
        'Carvão, poção, couro grosso. No leste a gente se vira com pouco.',
        'Vende pra mim o que achar no morro. Eu pago bem.']),
    ] },
  { id: 'ultimo_pouso', nome: 'Último Pouso', nivel: 95, totem: 'ultimo_pouso', jeito: 'Acampamento da Ordem, de estandartes azuis, ao pé do Pico da Névoa',
    itens: ['pedra_4x6', 'pedra_4x6'], banca: true,
    enfeites: [['fogueira', 'praca'], ['estandarte', 'praca'], ['estandarte', 'praca'], ['estandarte', 'praca'], ['estandarte', 'praca'], ['mesa', 'praca'], ['armas', 'casa'], ['caixotes', 'casa']],
    npcs: [
      { id: 'v_rui', nome: 'Sentinela Rui, da Ordem', cargo: 'Sentinela da Ordem', visual: 'cabelo_m', onde: 'totem', escala: 1.06, roupa: 'peitoral3,calca3,botas3,capa3', arma: 'espada', friso: true,
        tinta: { cabelo: 0x2a2622, roupa: 0x2e4a7a, calca: 0x2b2a30 }, funcao: 'dica', acoes: [], falas: [
          'O acampamento da Ordem esperou trezentos anos por alguém como você.',
          'Daqui pra frente é o Pico da Névoa. Quem sobe não volta pela estrada.'] },
      { id: 'v_celeste', nome: 'Irmã Celeste, a curandeira', visual: 'shino', onde: 'casa:0', escala: 1.0, roupa: 'peitoral0,botas0,capa1', arma: 'cajado',
        veste: { tunica: 0x2e4a7a, saia: 0x2e4a7a, ate: 'canela', faixa: 0xe4dccb }, tinta: { cabelo: 0xe8e4dc, roupa: 0xe8e1cf, calca: 0x6d7f8c }, funcao: 'cura', acoes: ['cura'], falas: [
          'Ferido? Venha cá. A Ordem cuida dos seus.',
          'Toda arma que sobe o Pico passa pela minha bênção.'] },
      lojaDe('v_dimas', 'Dimas, o intendente', 'cabelo_m', { cabelo: 0x3a3632, roupa: 0x2e4a7a, calca: 0x2a2a30 }, { tunica: 0x2e4a7a, faixa: 0xd8c070 }, [
        'Poções, comida, lenha. No pé do Pico ninguém cobra caro.',
        'A Ordem paga o que você trouxer. Tudo serve na subida.']),
    ] },
];
// Mirela, a alquimista, muda para o Rio Claro (André 2026-11-11, plano aprovado: "a alquimia passa a ser lá"; a casa
// dela na Clareira continua de pé, como o laboratório antigo). Fica na porta da casa grande, perto da Casa do Comércio.
const MUDA_PARA_VILA = { alquimista: { vila: 'rio_claro', onde: 'peca:comercio:6.4:-4:-1.5708' } }; // 2026-11-16: dentro da Casa do Comércio grande
{
  const G = gradeDoMundo(), mar = -0.05;
  const totem = (id) => TOTENS.lista.find((t) => t.id === id);
  // o que nenhuma casa pode pisar: campos, minas, cavernas, cais, arenas e os mercadores que já estão no lugar
  const evitar = [...LUGARES_MUNDO.filter((l) => l.tipo !== 'vila' && l.tipo !== 'posto').map((l) => ({ x: l.x, z: l.z, r: l.r + 4 })),
    ...[...ARENAS_BOSS, ARENA_PVP, ARENA_X1].map((a) => ({ x: a.x, z: a.z, r: a.r + 10 })), ...MERCADORES_MUNDO.map((n) => ({ x: n.x, z: n.z, r: 2.5 })),
    ...(MAPA_CLAREIRA.cais || []).map((c) => ({ x: c.x, z: c.z, r: c.d / 2 + 3 }))];
  // os bairros de Aurora (terrenos dos jogadores): nada de casa em cima
  const AUR = LUGARES_MUNDO.find((l) => l.id === 'vila_aurora');
  const areas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dz]) => ({ x: AUR.x + dx * 34, z: AUR.z + dz * 34, r: 27 }));
  const amb = { G, alturaMundo, terraEm, mar, estradas: ESTRADAS_MUNDO.map((e) => e.curva), rios: RIOS_MUNDO.map((r) => r.curva), evitar, areas };
  const npcs = MAPA_CLAREIRA.npcs, obst = MAPA_CLAREIRA.obstaculos;
  MAPA_CLAREIRA.casasMundo = []; // peças sólidas das casas (shared/terreno.js): paredes que se escalam e telhado de andar em cima
  for (const V of VILAS_MUNDO) {
    const T = totem(V.totem);
    V.x = T.x; V.z = T.z;
    // Aurora viva e Rio Claro: as peças da cidade entram como casas da vila (sólidas, terreno nenhum em cima, gente na
    // porta). Rio Claro (fixa) tem tudo no lugar: o que ainda se arruma sozinho (banca, enfeites da praça) foge das peças.
    const C = V.cidade && arrumarCidade(V.cidade, { ...amb, estradasPorId: Object.fromEntries(ESTRADAS_MUNDO.map((e) => [e.id, e.curva])) });
    if (C && V.cidade.fixa) V.ocupado = [...C.postos];
    const nFixas = V.ocupado ? V.ocupado.length : 0;
    const A = arrumarVila(V, amb);
    delete V.ocupado;
    V.casas = A.casas; V.banca = A.banca; V.enfeites = A.enfeites; V.raio = A.raio;
    // Juncal maior (André 2026-12-01): as árvores seguem a conta de antes (só as casas de antes), e as que caem nas peças
    // novas, na praça ou nas ruas saem depois do sorteio das nativas (lá embaixo): o sorteio e os ids m<n> não mudam
    if (V.cidade?.mataDepois) { let r = 10; for (const P of A.postos.slice(nFixas)) r = Math.max(r, Math.hypot(P.x - V.x, P.z - V.z) + Math.hypot(P.w, P.d) / 2); V.raioMata = +r.toFixed(1); }
    if (C) {
      A.casas.push(...C.pecas); A.enfeites.push(...C.enfeites); if (C.banca) V.banca = A.banca = C.banca;
      if (!V.cidade.fixa) A.postos.push(...C.postos);
      V.ruas = C.ruas; V.praca = C.praca;
      for (const q of C.pisos) MAPA_CLAREIRA.casasMundo.push({ ...q, sobe: 0, piso: true }); // calçamento: chão de andar
    }
    // casas: o retângulo das paredes vira peça sólida (a cumeeira corre de frente para trás: a peça gira 90 graus, como o
    // telhado de duas águas do terreno.js, que sobe no meio do fundo)
    for (const c of A.casas) {
      const M = MODELOS_VILA[c.m];
      if (M.aberta) { // ferraria: piso de pedra (chão), muro do fundo e quatro esteios
        const [px, pz] = naPeca(c, 0, 0), [mx, mz] = naPeca(c, 0, -M.d / 2 + 0.15);
        MAPA_CLAREIRA.casasMundo.push({ x: px, z: pz, ry: c.ry, hw: M.w / 2 + 0.1, hd: M.d / 2 + 0.1, y1: c.y + 0.03, sobe: 0, piso: true },
          { x: mx, z: mz, ry: c.ry, hw: M.w / 2, hd: 0.2, y1: c.y + 3.1, sobe: 0 });
        for (const [sx, sz] of [[1, 1], [-1, 1]]) { const [ex, ez] = naPeca(c, sx * M.w / 2, sz * M.d / 2); obst.push({ x: ex, z: ez, r: 0.16 }); }
        continue;
      }
      if (M.entra) { // Casa do Comércio grande (Rio Claro): piso de tábua, paredes, torres, balcão e os pilares dos arcos
        const [px, pz] = naPeca(c, 0, 0), K = COMERCIO_GRANDE;
        MAPA_CLAREIRA.casasMundo.push({ x: px, z: pz, ry: c.ry, hw: 8.1, hd: 10.1, y1: c.y + 0.03, sobe: 0, piso: true });
        for (const [lx, lz, hw, hd, alto] of [...K.paredes, K.balcao]) { const [x, z] = naPeca(c, lx, lz); MAPA_CLAREIRA.casasMundo.push({ x, z, ry: c.ry, hw, hd, y1: +(c.y + alto).toFixed(2), sobe: 0 }); }
        for (const [lx, lz, hw, hd, alto] of K.soleira) { const [x, z] = naPeca(c, lx, lz); MAPA_CLAREIRA.casasMundo.push({ x, z, ry: c.ry, hw, hd, y1: +(c.y + alto).toFixed(2), sobe: 0, piso: true }); }
        for (const [lx, lz] of K.pilares) { const [x, z] = naPeca(c, lx, lz); obst.push({ x, z, r: 0.3 }); }
        for (const [lx, lz, r] of K.moveis) { const [x, z] = naPeca(c, lx, lz); obst.push({ x, z, r, alto: +(c.y + 0.9).toFixed(2) }); }
        continue;
      }
      if (M.portao) { // Portão do Mar: os dois pilares de 2 x 2 m (por baixo da ponte de pedra se passa)
        for (const sx of [-4, 4]) { const [px, pz] = naPeca(c, sx, 0); obst.push({ x: px, z: pz, r: 1.3 }); }
        continue;
      }
      if (M.w == null) { obst.push({ x: c.x, z: c.z, r: M.r, alto: +(c.y + M.alto).toFixed(2) }); continue; } // fonte: a borda da bacia é tampo
      MAPA_CLAREIRA.casasMundo.push({ x: c.x, z: c.z, ry: c.ry + Math.PI / 2, hw: M.d / 2, hd: M.w / 2, y1: c.y + M.alto, sobe: M.sobe });
    }
    for (const e of A.enfeites) { const M = MODELOS_VILA[e.m]; obst.push({ x: e.x, z: e.z, r: M.r || 0.5, ...(M.alto ? { alto: +(e.y + M.alto).toFixed(2) } : {}) }); }
    for (const e of A.enfeites) if (e.m === 'carroca_carga') {
      const [x, z] = naPeca(e, ...CAVALO_CARROCA), [cx, cz] = naPeca(e, ...CACAMBA_CARROCA);
      obst.push({ x, z, r: 0.75 }, { x: cx, z: cz, r: 1.0, alto: +(e.y + 1.5).toFixed(2) }); // o cavalo entre os varais e a caçamba com a carga
    }
    if (A.banca) obst.push({ x: A.banca.x, z: A.banca.z, r: MODELOS_VILA.banca.r, alto: +(A.banca.y + MODELOS_VILA.banca.alto).toFixed(2) });
    // as lojas novas (2026-11-27): fundo e lados fechados, sem tampo (o telhado é alto)
    for (const P of [...(A.banca ? [{ ...A.banca, m: 'banca' }] : []), ...A.enfeites]) for (const [lx, lz, r] of LOJA_SOLIDOS[P.m] || []) { const [x, z] = naPeca(P, lx, lz); obst.push({ x: +x.toFixed(2), z: +z.toFixed(2), r }); }
    // estações públicas: bigorna e forninho na ferraria, bancada ao lado da banca (qualquer um usa, como as da Clareira)
    const F = A.casas.find((c) => c.m === 'forja');
    const est = [];
    if (F) {
      const [bx, bz] = naPeca(F, 0.6, 0.35), [fx, fz] = naPeca(F, -0.85, -1.0);
      est.push({ id: 'pub_bigorna_' + V.id, k: 'bigorna', nome: 'Bigorna da ferraria', x: bx, z: bz, ry: F.ry, y: +(F.y + 0.03).toFixed(2), vila: V.id },
        { id: 'pub_fornalha_' + V.id, k: 'fornalha', nome: 'Forninho da ferraria', x: fx, z: fz, ry: F.ry, y: +(F.y + 0.03).toFixed(2), vila: V.id });
    }
    if (A.banca) { const [qx, qz] = naPeca(A.banca, 2.3, 0.2); est.push({ id: 'pub_bancada_' + V.id, k: 'bancada', nome: 'Bancada da praça', x: qx, z: qz, ry: A.banca.ry, y: +alturaMundo(G, qx, qz).toFixed(2), vila: V.id }); }
    for (const E of est) {
      ESTACOES_PUBLICAS.push(E);
      const C = CONSTRUCOES[E.k], c = Math.cos(E.ry), s = Math.sin(E.ry);
      for (const [dx, dz, r] of C.circulos) obst.push({ x: +(E.x + dx * c + dz * s).toFixed(3), z: +(E.z - dx * s + dz * c).toFixed(3), r, alto: +(C.alto + E.y).toFixed(3) });
    }
    // os NPCs: no lugar de cada um, virados para a praça (o chefe olha para a estrada, de onde se chega)
    const perto = (lx, lz, P) => lugarNaVila(A, ...naPeca(P, lx, lz), 0.5);
    let estrada = [V.x, V.z + 1], de = Infinity;
    for (const L of amb.estradas) for (const [x, z] of L) { const d = Math.hypot(x - V.x, z - V.z); if (d < de) { de = d; estrada = [x, z]; } }
    const lugar = (onde) => {
      if (onde === 'totem') { const a = Math.atan2(estrada[0] - V.x, estrada[1] - V.z); return [...lugarNaVila(A, V.x + Math.sin(a) * 3.6, V.z + Math.cos(a) * 3.6, 0.6), a]; }
      if (onde === 'forja' && F) return [...perto(-1.15, 0.85, F), F.ry];
      if (onde === 'banca' && A.banca) return [...naPeca(A.banca, 0, -1.15), A.banca.ry];
      if (onde.startsWith('peca:')) { // no lugar exato dentro de uma peça (n) da vila: x, z e giro no espaço dela (Rio Claro)
        const [, n, lx, lz, lry] = onde.split(':'), P = A.casas.find((c) => c.n === n) || A.enfeites.find((c) => c.n === n);
        return [...naPeca(P, +lx, +lz), P.ry + Number(lry)];
      }
      if (onde.startsWith('cidade:')) { // Aurora viva: na frente da porta da peça (a fonte: na beira da bacia, para a praça)
        const C = A.casas.find((c) => c.n === onde.slice(7)), D = MODELOS_VILA[C.m];
        if (D.w == null) { const a = Math.atan2(V.cidade.praca.x - C.x, V.cidade.praca.z - C.z); return [...lugarNaVila(A, C.x + Math.sin(a) * (D.r + 0.9), C.z + Math.cos(a) * (D.r + 0.9), 0.5), a]; }
        return D.portao ? [...perto(-5.3, 2.4, C), C.ry] : [...perto(D.porta + 0.9, D.d / 2 + 1.4, C), C.ry]; // o guarda do portão: do lado do pilar, fora da estrada
      }
      const [o, q] = onde.split(':');
      const C = o === 'comercio' ? A.casas.find((c) => c.m === 'comercio') : A.casas.filter((c) => c.m !== 'forja')[Number(q) || 0];
      if (C) { const D = MODELOS_VILA[C.m]; return [...perto(o === 'comercio' ? (q === 'e' ? -2.2 : 2.2) : 1.4, D.d / 2 + 1.3, C), C.ry]; }
      return [...lugarNaVila(A, V.x + 5, V.z + 5, 0.6), 0];
    };
    for (const n of V.npcs) {
      const [x, z, ry] = lugar(n.onde);
      npcs.push({ ...n, x, z, ry: +ry.toFixed(3), vila: V.id, mundo: true });
    }
    for (const [id, D] of Object.entries(MUDA_PARA_VILA)) if (D.vila === V.id) {
      const n = npcs.find((o) => o.id === id), [x, z, ry] = lugar(D.onde);
      Object.assign(n, { x, z, ry: +ry.toFixed(3), vila: V.id, mundo: true });
    }
  }
  // as árvores do mundo que caíam dentro de uma vila vão para fora da borda dela, na mesma direção (não somem; o "a" de
  // cada uma continua o mesmo). Se cair numa estrada ou em outra vila, anda mais um pouco.
  const naEstrada = (x, z) => amb.estradas.some((L) => L.some(([a, b]) => Math.abs(a - x) < 5 && Math.abs(b - z) < 5 && Math.hypot(a - x, b - z) < 4));
  for (const t of MAPA_CLAREIRA.mata) {
    if (!t.mundo) continue;
    for (const V of VILAS_MUNDO) {
      const d = Math.hypot(t.x - V.x, t.z - V.z), R = (V.raioMata ?? V.raio) + 3;
      if (d >= R) continue;
      const ux = d ? (t.x - V.x) / d : 1, uz = d ? (t.z - V.z) / d : 0;
      let r = R + (d % 3);
      while (r < R + 14 && (naEstrada(V.x + ux * r, V.z + uz * r) || VILAS_MUNDO.some((W) => W !== V && Math.hypot(V.x + ux * r - W.x, V.z + uz * r - W.z) < (W.raioMata ?? W.raio) + 3))) r += 2;
      t.x = +(V.x + ux * r).toFixed(2); t.z = +(V.z + uz * r).toFixed(2); t.y = +alturaMundo(G, t.x, t.z).toFixed(2);
    }
  }
  // Aurora viva: as árvores que caíam numa peça da cidade, na praça ou numa rua de pedra vão para o lado mais perto que
  // estiver livre (não somem; o "a" de cada uma continua o mesmo)
  for (const V of VILAS_MUNDO) if (V.cidade && !V.cidade.mataDepois) {
    const ocupado = (x, z) => V.casas.some((c) => { const M = MODELOS_VILA[c.m]; return M.w == null ? Math.hypot(x - c.x, z - c.z) < M.r + 2 : distRet({ x: c.x, z: c.z, ry: c.ry, w: M.w + 3, d: M.d + 3 }, x, z) === 0; })
      || Math.hypot(x - V.praca.x, z - V.praca.z) < V.praca.r + 2 || distRuas(V.ruas, x, z) < (V.cidade.largura || CALCADA.largura) / 2 + 1.5
      || VILAS_MUNDO.some((W) => Math.hypot(x - W.x, z - W.z) < (W.raioMata ?? W.raio) + 3) || naEstrada(x, z) || !terraEm(G, x, z) || alturaMundo(G, x, z) < mar + 0.5;
    for (const t of MAPA_CLAREIRA.mata) {
      if (!t.mundo || Math.abs(t.x - V.praca.x) > 170 || Math.abs(t.z - V.praca.z) > 170 || !ocupado(t.x, t.z)) continue;
      busca: for (let r = 2; r <= 40; r += 1.5) for (let a = 0; a < 12; a++) {
        const x = t.x + Math.sin(a * Math.PI / 6) * r, z = t.z + Math.cos(a * Math.PI / 6) * r;
        if (ocupado(x, z)) continue;
        t.x = +x.toFixed(2); t.z = +z.toFixed(2); t.y = +alturaMundo(G, t.x, t.z).toFixed(2);
        break busca;
      }
    }
  }
}

// a pedra do totem bloqueia a passagem (servidor e app, que lê mundo.json)
for (const t of TOTENS.lista) MAPA_CLAREIRA.obstaculos.push({ x: t.x, z: t.z, r: TOTENS.raio, totem: t.id });

// FASE 3, Parte 7b (André 2026-11-08: vilas pequenas de no máximo 5 terrenos; a grande do Nv 100 em bairros de ~5
// terrenos a 60-80 m um do outro, 20-25 terrenos). Cada vila é uma área onde se compra terreno, com as mesmas regras
// das Terras da Estrada (LOTE). A primeira é a de hoje, igual (a área e as estradas são as mesmas objetos); as do mundo
// grande ficam nos platôs das vilas (shared/mundo.js) e não podem pegar as estradas do mundo. max: terrenos com dono.
const curvaRua = (id) => ({ largura: 4, pontos: ESTRADAS_MUNDO.find((e) => e.id === id).curva });
const VAEL = LUGARES_MUNDO.find((l) => l.id === 'vila_vael'), AURORA = LUGARES_MUNDO.find((l) => l.id === 'vila_aurora');
// a praça da vila (onde fica o mercador) entra como "estrada": terreno nenhum em cima dela
const praca = (x, z, r) => ({ largura: 2 * r, pontos: [[x - 0.05, z], [x + 0.05, z]] });
export const VILAS_TERRENO = [
  { id: 'terras', nome: VILA_LOTES.nome, area: VILA_LOTES.area, estradas: [{ largura: 2.4, pontos: VILA_LOTES.estrada }, ...VILA_LOTES.ruas], max: 5 },
  { id: 'vila_vael', nome: 'Porto de Vael', nivel: 50, mundo: true, area: { x: VAEL.x, z: VAEL.z, rx: VAEL.r - 3, rz: VAEL.r - 3 },
    estradas: [curvaRua('e_leste'), curvaRua('e_norte'), praca(MERCADORES_MUNDO[0].x, MERCADORES_MUNDO[0].z, 4)], max: 5 },
  // Aurora: a praça no meio (mercador, encontro de todo mundo) e 4 bairros nas diagonais, a 48 m do centro (68 m entre
  // os vizinhos); cada bairro é uma área de 5 terrenos
  ...[['no', 'Bairro do Noroeste', -1, -1], ['ne', 'Bairro do Nordeste', 1, -1], ['so', 'Bairro do Sudoeste', -1, 1], ['se', 'Bairro do Sudeste', 1, 1]].map(([s, nome, dx, dz]) => ({
    id: `aurora_${s}`, nome: `Aurora, ${nome}`, nivel: 100, mundo: true, bairro: true,
    area: { x: AURORA.x + dx * 34, z: AURORA.z + dz * 34, rx: 24, rz: 24 }, estradas: [curvaRua('e_aurora')], max: 5 })),
];
// bloqueio: só tira o lote dali; não é rua (o "Ir" do rota.gd e o mapa pulam). Sem isso as faixas da Casa do Comércio
// de Aurora viravam estradas atravessando as paredes e o herói parava a 7 m do Aurélio (2026-12-08)
const bloqueio = (e) => { e.bloqueio = true; return e; };
// a pedra do totem (TOTENS) entra como praça: terreno nenhum em cima dela
for (const V of VILAS_TERRENO) for (const t of TOTENS.lista) if (Math.hypot(t.x - V.area.x, t.z - V.area.z) < Math.max(V.area.rx, V.area.rz) + 6) V.estradas.push(bloqueio(praca(t.x, t.z, 3)));
// e as peças das mini vilas do mundo grande (ferraria e banca do Porto, banca de Aurora...): terreno nenhum em cima delas
for (const V of VILAS_TERRENO) for (const W of VILAS_MUNDO) {
  if (Math.hypot(W.x - V.area.x, W.z - V.area.z) > Math.max(V.area.rx, V.area.rz) + W.raio + 6) continue;
  for (const c of W.casas) {
    const M = MODELOS_VILA[c.m];
    // a Casa do Comércio grande (24 x 20) de Aurora fica no canto do Bairro do Noroeste (André 2026-12-08): um círculo em
    // volta dela comia meio bairro (não cabiam mais 5 terrenos); faixas de 3 m que cobrem só o retângulo dela + 1 m
    if (M.entra) { for (let lz = -M.d / 2; lz <= M.d / 2 + 0.01; lz += 2) V.estradas.push(bloqueio({ largura: 3, pontos: [naPeca(c, -M.w / 2 - 1, lz), naPeca(c, M.w / 2 + 1, lz)] })); continue; }
    V.estradas.push(bloqueio(praca(c.x, c.z, (M.w == null ? M.r : Math.hypot(M.w, M.d) / 2) + 1)));
  }
  if (W.banca) V.estradas.push(bloqueio(praca(W.banca.x, W.banca.z, 3)));
  for (const e of W.enfeites) V.estradas.push(bloqueio(praca(e.x, e.z, (MODELOS_VILA[e.m].r || 0.6) + 1)));
}
// a vila de um ponto (o meio do terreno), ou null
// O maior raio da vila primeiro (2026-12-07, desempenho do servidor): o raio numa direção nunca passa do maior eixo da
// elipse vezes as ondas no máximo, então quem está mais longe que isso do meio (com folga para o arredondamento) não está
// nela, e a conta do ângulo fica só para quem está perto. A mesma vila
const raioMaxVila = (a) => (a.rx == null ? a.r : Math.max(Math.abs(a.rx), Math.abs(a.rz)) * (a.lobos || []).reduce((m, [, amp]) => m * (1 + Math.abs(amp)), 1)) * (1 + 1e-9);
export function vilaEm(x, z) {
  for (const V of VILAS_TERRENO) {
    const d = Math.hypot(x - V.area.x, z - V.area.z);
    if (d > (V.raioMax ??= raioMaxVila(V.area))) continue;
    if (d <= raioNaDirecao(V.area, Math.atan2(z - V.area.z, x - V.area.x))) return V;
  }
  return null;
}
// o chão de um terreno: 0 no mapa de hoje (como sempre foi); nas vilas do mundo grande, o platô
// Base do clã (shared/base.js): as áreas das bases que existem agora (x, z, r). Lá o chão é o relevo de verdade
// Base do clã na névoa (André 2026-12-03): trava true = o jogador só funda/muda a base onde a névoa já abriu para ele ("mesmo
// que tenha névoa aí, não vou poder ir pra base"); a área até o Nv 30 já começa aberta (NEVOA_ABERTA). false = sem trava.
export const BASE_NEVOA = { trava: true };
export const AREAS_BASE = [];
export const naBaseCla = (x, z) => AREAS_BASE.some((a) => Math.abs(a.x - x) < a.r && Math.abs(a.z - z) < a.r);
export const chaoDaVila = (x, z) => (vilaEm(x, z)?.mundo || naBaseCla(x, z) ? Math.max(0, alturaMontanha(x, z)) : 0);

// FASE 3, Parte 7b: cais de madeira em cada porto do mundo grande (André 2026-11-08: barco e navio saem do cais). Sai da
// praia para o lado mais fundo, 3 m de largura, com o tablado a 0,6 m (acima da água, o herói anda por cima).
{
  const G = gradeDoMundo();
  MAPA_CLAREIRA.cais = LUGARES_MUNDO.filter((l) => l.tipo === 'porto').map((L) => { const c = caisDoPorto(L, G); return { ...c, loja: beiraDoCais(c) }; }); // loja: o mercador (o armazém fica atrás dele)
  // o cais em T (CAIS_PENTE): as partes novas entram como cais a mais, depois dos cais dos portos (com de = o cais)
  if (ATRACA.pente) MAPA_CLAREIRA.cais.push(...MAPA_CLAREIRA.cais.flatMap((c) => partesDoPente(c)));
  // o armazém do mercador de cada cais: paredes de fundo e dos lados e o balcão viram círculos sólidos
  for (const c of MAPA_CLAREIRA.cais) {
    if (!c.loja) continue; // as partes do píer em pente não têm armazém
    const L = c.loja, sn = Math.sin(L.ry), cs = Math.cos(L.ry), y0 = alturaMundo(G, L.x, L.z);
    const linha = ([ax, az, bx, bz], r, alto) => {
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.65));
      for (let k = 0; k <= n; k++) {
        const lx = ax + (bx - ax) * k / n, lz = az + (bz - az) * k / n;
        MAPA_CLAREIRA.obstaculos.push({ x: +(L.x + lx * cs + lz * sn).toFixed(2), z: +(L.z - lx * sn + lz * cs).toFixed(2), r, ...(alto != null ? { alto: +(y0 + alto).toFixed(2) } : {}) });
      }
    };
    for (const P of ARMAZEM_CAIS.paredes) linha(P, 0.38);
    linha(ARMAZEM_CAIS.balcao, 0.38, ARMAZEM_CAIS.alto);
  }
}
function caisDoPorto(L, G = gradeDoMundo()) {
  let melhor = 0, hMin = Infinity;
  for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI, h = alturaMundo(G, L.x + Math.sin(a) * 22, L.z + Math.cos(a) * 22); if (h < hMin) { hMin = h; melhor = a; } }
  const dx = Math.sin(melhor), dz = Math.cos(melhor);
  let t0 = 0; while (t0 < 40 && alturaMundo(G, L.x + dx * t0, L.z + dz * t0) > 0.25) t0 += 0.5;
  const ini = t0 - 3, fim = t0 + 15;
  return { id: 'cais_' + L.id, nome: L.nome, x: +(L.x + dx * (ini + fim) / 2).toFixed(2), z: +(L.z + dz * (ini + fim) / 2).toFixed(2), ry: +melhor.toFixed(4), w: CAIS_MERCADOR.largura, d: fim - ini, y1: 0.6 };
}
// o lugar do mercador do cais (André 2026-11-28): em terra, CAIS_MERCADOR.atras m antes da raiz do cais e lado m para o
// lado (fora do caminho de quem entra no cais), olhando para o caminho; a barraca dele fica atrás (CAIS_MERCADOR.barraca)
export function beiraDoCais(c) {
  const dx = Math.sin(c.ry), dz = Math.cos(c.ry), t = -c.d / 2 - CAIS_MERCADOR.atras, s = CAIS_MERCADOR.lado;
  return { x: +(c.x + dx * t + dz * s).toFixed(2), z: +(c.z + dz * t - dx * s).toFixed(2), ry: +Math.atan2(dz * Math.sign(-s), -dx * Math.sign(-s)).toFixed(3) };
}
// por onde o bot anda até o mercador (ronda de 2026-12-05: 195 teleportes de bot no Cais de Aurora): o do cais fica dentro
// do armazém (ARMAZEM_CAIS: paredes no fundo e nos lados, balcão na frente), e quem andava reto até ele por trás ou pelo lado
// batia na parede. Devolve o próximo ponto do caminho de quem está em `de`: na frente do balcão (FRENTE_MERCADOR.frente m);
// do lado de fora de uma parede, antes a quina da frente; atrás do fundo, antes a quina de trás. Quem chega a
// PACK_REGRAS.falar do mercador já entrega, então o ponto da frente é só a direção. Os outros mercadores: o lugar dele mesmo
export const FRENTE_MERCADOR = { frente: 2.2, folga: 0.4, quina: 1.1, fundo: 1.1 };
export function frenteDoMercador(n, de = null) {
  if (!n?.cais) return n;
  const s = Math.sin(n.ry || 0), c = Math.cos(n.ry || 0), F = FRENTE_MERCADOR;
  const P = (lx, lz) => ({ x: n.x + lx * c + lz * s, z: n.z - lx * s + lz * c }); // local do armazém -> mundo (como no MAPA_CLAREIRA)
  if (!de) return P(0, F.frente);
  const px = Math.max(...ARMAZEM_CAIS.paredes.map((w) => Math.max(Math.abs(w[0]), Math.abs(w[2])))); // 2,9: as paredes dos lados
  const pf = Math.max(...ARMAZEM_CAIS.paredes.map((w) => Math.max(w[1], w[3]))); // 1,3: onde as paredes dos lados acabam na frente
  const pb = Math.min(...ARMAZEM_CAIS.paredes.map((w) => Math.min(w[1], w[3]))); // -2,95: a parede do fundo
  const dx = de.x - n.x, dz = de.z - n.z, lx = dx * c - dz * s, lz = dx * s + dz * c, lado = lx < 0 ? -1 : 1;
  if (lz >= pf + F.quina || (Math.abs(lx) <= px + F.folga && lz >= ARMAZEM_CAIS.balcao[1] + F.folga)) return P(0, F.frente); // na frente
  const quina = P(lado * (px + F.quina), pf + F.quina + 0.4); // a quina da frente, do lado dele
  if (lz >= pb - 0.1) return Math.abs(lx) > px + F.folga ? quina : P(0, F.frente); // do lado: a quina da frente (dentro do armazém: a frente)
  // atrás do fundo: primeiro a quina de trás; já para fora do lado da parede, sobe reto até a quina da frente
  return Math.abs(lx) >= px + F.quina ? quina : P(lado * (px + F.quina + 0.2), pb - F.fundo);
}

// FASE 3, Parte 4b: as pontes de madeira onde os rios cruzam as estradas (shared/mundo.js abrirRios) são chão de
// verdade (shared/terreno.js), e os rios vão para o app desenhar a água e as cachoeiras (mundo_grade.json)
MAPA_CLAREIRA.pontes = PONTES_MUNDO;
export { RIOS_MUNDO, PONTES_MUNDO };

// ---------- Cecília, a amiga (André 2026-11-07 e 2026-11-09) ----------
// Uma "jogadora" que vive no servidor (shared/amiga.js): guerreira brincalhona, amiga de igual para igual, não ajudante.
// Mora num terreno das Terras da Estrada, constrói a casa dela peça por peça e cuida da horta. Só o André conversa com
// ela (contas de teste, server/contas.js); os outros veem ela andando e trabalhando, mas tocar nela não abre nada.
// Visual escolhido pelo André (opção B, 2026-11-09): corpo victoria, cabelo preto, olhos vermelhos, vinho e capa roxa.
// Fase 1: corpo, casa, horta, passeio pela vila e conversa por botões. Fase 2: time e combate. Troca de verdade vem na fase 3.
// Recomeço do zero (André 2026-11-11): a conta de teste dele volta ao Nv 1 uma vez (server/contas.js recomecar) e a
// Cecília também (AMIGA.recomeco). Trocar a data zera de novo; o anterior fica guardado ('antes') para dar para voltar.
export const RECOMECO = { data: '2026-11-11' };
export const AMIGA = {
  id: 'cecilia', nome: 'Cecília', conta: 'a:cecilia', papel: 'a guerreira',
  puxaAssunto: true,
  // André 2026-11-17: "se eu não responder ela não manda mais mensagem até eu falar com ela ou relogar" (só a Cecília)
  naoInsiste: true,
  // André 2026-11-17: botão Seguir no cartão dela; ela escolhe para onde vai e o herói segue. No time ela vai na frente
  // até o campo (espera ele quando passa de espera m de distância); dura até ate s ou até ele parar
  seguivel: true, lidera: { espera: 15, ate: 1800, perto: 8 },
  // André 2026-11-17: "posso ir com você? Ela: claro, vem. Me dá time. Aí eu aceito": topou pelo chat, ELA manda o convite
  // do time (o cartão Entrar/Recusar de qualquer jogador); com o campo dela, ele aceita e vai atrás dela até lá
  convida: true,
  // André 2026-11-11: ele recomeça do zero e ela também (nível, peças, ouro, bolsa, amizades, diário). Trocar este texto
  // zera de novo; o save anterior fica em 'antes' no terreno dela.
  recomeco: RECOMECO.data,
  // André 2026-11-17 (a história deles estava marcada como toda feita por bug): recomeça só o jogo (nível, peças, ouro,
  // bolsa, história); amizades e lembranças ficam. Trocar a data recomeça de novo. Vale para a Cecília e o Dario.
  recomecoJogo: '2026-11-17',
  // André 2026-11-11: todas as moças no corpo da Ruiva (a armadura foi ajustada para ele); o cabelo da Victoria vira penteado
  visual: 'ruiva',
  aparencia: { cabelo: 0x1c1a1f, olhos: 0xc02a2a, roupa: 0x6e1e2a, calca: 0x222226, altura: 1, penteado: 'victoria' },
  equip: { corpo: { k: 'peitoral', r: 2 }, pernas: { k: 'short', r: 2 }, pes: { k: 'botas', r: 2 }, capa: { k: 'capa', r: 2 }, espada: { k: 'espada', r: 1 } },
  terreno: { w: 10, d: 10 }, // tamanho do terreno dela (procura o primeiro lugar livre perto da entrada das Terras)
  // a casa (6 x 4 m, a 2 m da borda, porta para o sul) e a horta, relativas ao canto do terreno (x0, z0); a grade é a de CASA.grade
  // b: lado da borda de um quadrado de fundação ('n','s','l','o'); a casa sai peça por peça, nesta ordem
  casa: [
    ['fundacao', 3, 3], ['fundacao', 5, 3], ['fundacao', 7, 3], ['fundacao', 3, 5], ['fundacao', 5, 5], ['fundacao', 7, 5],
    ['parede', 3, 3, 'n'], ['janela', 5, 3, 'n'], ['parede', 7, 3, 'n'], ['parede', 3, 3, 'o'], ['parede', 3, 5, 'o'],
    ['parede', 7, 3, 'l'], ['janela', 7, 5, 'l'], ['parede', 3, 5, 's'], ['porta', 5, 5, 's'], ['parede', 7, 5, 's'],
    ['telhado', 3, 3, 0], ['telhado', 5, 3, 0], ['telhado', 7, 3, 0], ['telhado', 3, 5, 2], ['telhado', 5, 5, 2], ['telhado', 7, 5, 2],
    ['cama', 3.4, 4.3, 1], ['bau', 7, 5.2, 0], ['tocha', 4.1, 6.6, 0],
  ],
  dentro: [2, 2, 8, 6], // o retângulo da casa (relativo ao canto do terreno): dentro dele ela entra e sai pela porta
  porta: [5, 6.7], // em pé na frente da porta, do lado de fora
  horta: { x: 2, z: 7, w: 6, d: 3 }, // canteiros de 1 m na frente da casa
  plantas: ['cenoura', 'rabanete', 'batata'],
  passo: { obra: 14, canteiro: 6, passeio: 40 }, // segundos entre uma peça e outra, um canteiro e outro, e quanto passeia
  // amizade (André 2026-11-14: "deveria subir interagindo de qq forma"): teto 10. Presente (troca sem nada dela na mesa) e o
  // pedido entregue: +1 cada, fora do limite do dia. Conversa (pelo menos 'conversa' falas dele), 'caca' monstros mortos
  // juntos no time, uma rodada de coleta junto (coleta.dividir itens) e chefe vencido junto ('chefe'): até 'porDia' por dia.
  amizade: { max: 10, porDia: 5, conversa: 4, caca: 20, chefe: 2 },
  // Lista de amigos conquistada (André 2026-11-16): a pessoa pede (tocando no NPC ou pela busca) e ele decide. Chance de
  // aceitar = base + amizade x porAmizade (amizade 4 já aceita sempre). Ocupado (lutando, caçando, no time de outro): pede
  // para esperar 'esperaOcupada' s; sem clima: 'esperaRecusa' s. Falas neutras (valem para a Cecília e o Dario).
  amigoLista: {
    base: 0.6, porAmizade: 0.1, esperaOcupada: 60, esperaRecusa: 180,
    aceita: ['Fechou, te add! Agora me chama quando quiser.', 'Bora, aceito sim! Tmj.', 'Aceito! Me chama pra upar qualquer hora.'],
    ocupada: ['Tô no meio de uma luta aqui, me pede de novo daqui a pouco!', 'Agora tô ocupad{o}, depois a gente vê isso!'],
    antes: ['Calma, a gente mal se conhece kkk. Bora jogar junto um pouco antes?', 'Hmm, deixa eu te conhecer melhor primeiro. Me chama pra caçar!'],
  },
  conversa: 25, // segundos parada olhando para o André depois do último botão
  // Fase 2 (André 2026-11-09): time e combate. Ela decide por regras com sorteio (sem IA paga): a vontade começa em
  // base e muda com a amizade, o cansaço, a horta, a noite e a diferença de nível; depois sorteia. Recusou: espera
  // 'esperaRecusa' s para ser chamada de novo; 'humor' s que a vontade sorteada vale e 'humorRecusa' s que um não continua não (André 2026-11-13: não muda de ideia a cada fala). No time ela segue o dono, luta de espada (golpe e as 4 skills de espada),
  // bebe poção com pouca vida e foge para perto dele quando não tem poção.
  // André 2026-11-16: até amizade 4 = 60%; de 4 a 10 sobe até 100% (amizadeBase); cada 5 níveis que ela está ACIMA de quem
  // chama tira 5% (acimaCada/acimaTira), para ninguém se aproveitar. Aceitando com ele bem mais fraco (acimaFala níveis),
  // comenta de leve (falas.nivelBaixo). base/porAmizade/amizadeMax ficam para quem não usa a regra nova.
  amizadeBase: 4, acimaCada: 5, acimaTira: 0.05, acimaFala: 5,
  time: {
    // pediu com jeito depois do não (André 2026-11-17): uma vez por recusa, chance = vontade + soma (até max)
    apelo: { soma: 0.45, max: 0.95, palavras: ['por favor', 'pfv', 'pfvr', 'pls', 'plis', 'preciso muito', 'to precisando', 'tô precisando', 'precisando muito', 'e importante', 'eh importante', 'muito importante', 'realmente importante', 'importante', 'te imploro', 'serio', 'de verdade', 'faz isso por mim', 'por mim', 'me ajuda', 'preciso da sua ajuda', 'preciso de voce', 'preciso de vc'] },
    base: 0.6, porAmizade: 0.035, amizadeMax: 0.35, // amizade 0 a 10: o máximo chega no 10 (André 2026-11-14; antes 0.08, máximo no 5)
    cansada: 0.35, horta: 0.2, noite: 0.2, nivelLivre: 6, porNivel: 0.05, perigoMax: 0, // André 2026-11-09: ele dá "powerlevel" nela; nível alto dele não pesa mais contra (antes 0.4)
    min: 0.05, max: 1, esperaRecusa: 45, humor: 90, humorRecusa: 180, seguir: 2.6, correr: 6, longe: 45, ajudar: 12, pocao: 0.4, fugir: 0.2, skill: 5, pocoes: 3 },
  // André 2026-11-10 ("ela não se teleporta: entra na montaria e vem até mim, eu vejo ela no mapa vindo, como um jogador
  // normal"; "vai pelas estradas para não travar"): longe do dono (chamada pelo chat ou no time) ela monta no lobo e vem
  // pela rede de estradas (shared/rota.js, a mesma do "Ir para"). estrada: m a partir de quando vai pela estrada; chega: m
  // do dono em que larga a estrada e segue direto; olha: m para mirar no próximo ponto; replanejar: m que o dono andou
  // longe do fim da rota para refazer (no máximo a cada novaEm s); preso: s sem sair do lugar = desvia de lado por desvio s
  // (depois de 3 desvios no mesmo ponto pula para o próximo); seco: s fora da água para subir de novo no lobo; agua: fundo
  // (m) que já desce do lobo e atravessa a nado; frente: m adiante na rota para ver a água
  // travessia (André 2026-11-21): o dono no cais ou na água a até agua m, ou no navio a até navio m: o bot vai reto até ele
  travessia: { agua: 90, navio: 200 },
  viagem: { estrada: 25, chega: 10, olha: 2.4, replanejar: 12, novaEm: 3, preso: 1.5, desvio: 0.8, seco: 0.8, agua: 0.5, frente: 3, folga: 1.6, extra: 60 },
  // André 2026-11-12 ("ficam caminhando sem sair do lugar o tempo todo, batendo na parede... ou ficam parados, ou ficam
  // andando de verdade"): querendo andar mas sem sair do lugar por preso s (andou menos que minimo do passo esperado):
  // passeio à toa é largado (fica parado e escolhe outro); indo para um lugar, desvia de lado por desvio s; depois de
  // desvios tentativas seguidas sem sair, aparece no ponto (só fora do time e até salto m; no time só desvia)
  parede: { preso: 1.5, minimo: 0.25, desvio: 0.9, desvios: 3, salto: 30 },
  // o que ela pede ao André (e paga de volta com o que colheu, ou em ouro)
  pedidos: [{ k: 'lenha', n: 5 }, { k: 'pedra', n: 4 }, { k: 'couro', n: 2 }, { k: 'semente_cenoura', n: 3 }, { k: 'minerio_cobre', n: 3 }],
  falas: {
    oi: ['Ei, você! Veio me ver ou veio filar uma cenoura?', 'Olha quem apareceu! Tava com saudade, sabia?', 'Opa! Chegou na hora certa, eu tava precisando de companhia.'],
    obra: ['Tô levantando minha casinha, peça por peça. Ficando linda, né?', 'Mais umas peças e eu durmo debaixo de telhado de verdade!', 'Parede, porta, janela... quem diria que espada também serve de martelo.'],
    pronta: ['Minha casa ficou pronta! Pode entrar, só não repara a bagunça.', 'Casa pronta, horta plantada. Agora só falta aventura!'],
    horta: ['Essa horta é meu orgulho. Cenoura daqui é outro nível.', 'Plantar é fácil, difícil é não comer tudo antes de colher.'],
    time: ['Bora! Tô no seu time. Vai na frente que eu cuido das suas costas.', 'Fechou! Time formado. Quem cair primeiro paga o jantar!', 'Partiu! Espada afiada e cenoura no bolso.'],
    // André 2026-11-13 ("como se fosse um jogador real"): no chat ela só topa; quem dá o time é ele, pelo botão
    timeCombinado: ['Bora! Manda o convite do time.', 'Topo! Me chama pro time que eu vou.', 'Fechou! Manda o time aí.'],
    timeConvidou: ['Claro, vem! Te mandei o convite da pt.', 'Bora! Mandei a pt, aceita aí.', 'Vem comigo! Já te chamei pra pt.'], // ela manda o convite (convida)
    // André 2026-11-19 ("vamos, eu te sigo... aí ele escolhe"): ela escolhe o campo, manda o time e vai na frente
    liderar: ['Fechou! Bora na {lugar}, te mandei a pt. Cola em mim!', 'Deixa comigo: {lugar}! Aceita a pt e vem atrás.', 'Já sei pra onde: {lugar}. Mandei a pt, bora!'],
    // aceitou com ele bem mais fraco (André 2026-11-16: "vou te ajudar porque você é meu amigo... mas não tão grosseira")
    nivelBaixo: ['Vou sim, você é meu amigo! Mas tá {n} níveis abaixo de mim, hein... bora upar você um pouco.', 'Bora! Só não some do meu lado, que com {n} níveis de diferença os mobs te pegam fácil kkk.', 'Tô dentro! Mas cê tá {n} níveis atrás, vou ter que segurar o aggro pra você.'],
    jaNoTime: ['Ué, eu já tô no seu time! Bora caçar!'],
    // André 2026-11-17: quando a IA dela acaba no dia ("vai descansar, já jogou demais"); depois, só "tô ocupada"
    apeloSim: ['Tá bom, tá bom... se é tão importante assim, eu vou. Manda o convite!', 'Ai, assim você me pega... beleza, eu vou. Manda o time!', 'Falando desse jeito não tem como dizer não. Bora, manda o convite!'],
    apeloNao: ['Poxa, desculpa mesmo... hoje não dá. Amanhã eu compenso, prometo.', 'Sei que é importante, mas agora não consigo mesmo. Me perdoa?'],
    cansouIa: ['Ufa, joguei demais hoje... vou dar uma descansada. Depois a gente se fala!', 'Chega por hoje, tô exausta de tanto jogar. Vou descansar um pouco, mais tarde a gente conversa!'],
    ocupadaIa: ['Tô meio ocupada agora, depois a gente conversa!', 'Agora não dá, tô no meu canto. Mais tarde?', 'Tô de boa aqui no meu ritmo agora. Depois a gente fala!'],
    recusa: {
      fraco: 'Hoje não, vai... você tá bem abaixo do meu nível e eu queria upar no meu ritmo. Outra hora a gente vai junto!', // André 2026-11-16
      ocupada: 'Tô meio ocupada agora... outra hora a gente vai, tá?', // a IA dela acabou por hoje (André 2026-11-17)
      cansada: 'Ai, tô moída... deixa eu descansar um pouco antes, tá?',
      horta: 'Agora não, minha horta tá precisando de mim. Me chama daqui a pouco!',
      noite: 'De noite? Prefiro ficar em casa. Amanhã cedo a gente vai!',
      perigo: 'Hmm, você tá forte demais pra mim. Lá eu ia só atrapalhar...',
      cheio: 'Seu time tá lotado! Não cabe mais ninguém.',
      vontade: 'Hoje não tô no clima, desculpa! Me chama mais tarde?',
      jaFalei: 'Já te falei, daqui a pouco! Paciência, guerreiro.',
      // soldado de clã bot com quem não é o líder dele (André 2026-11-25: o Dario, "não no mesmo time"); {cla} = nome do clã
      lider: 'Sou líder do clã {cla}, não entro no time de ninguém. Meu time é o meu clã.',
      semCla: 'Só faço time com líder de clã. Funda o seu e me chama.', base: 'Agora não, estão atacando a base do {cla}. Chama daqui a pouco.', outraRaca: 'Com a outra raça? Nunca.', // André 2026-11-27: líder de clã bot topa time com líder da mesma raça
      cla: 'Sou do clã {cla}. Só ando com o meu clã, no seu time eu não entro.',
    },
    caiu: 'Ai... essa doeu. Vou pra casa me recuperar e já volto pro time.',
    voltou: 'Valeu pela caçada! Vou cuidar da minha horta.',
    dungeon: ['Caverna? Adoro! Mas lá embaixo o Warrok morde. Primeiro eu me equipo melhor, combinado?', 'Dungeon comigo vai ser divertido. Ainda não, mas logo!'],
    troca: ['Troca? Ainda tô juntando minhas coisas. Quando eu tiver mais, a gente negocia.', 'Hmm, tenho pouca coisa ainda. Volta quando a horta render!'],
    pedido: ['Pra falar a verdade, preciso sim: {item}. Você tem aí? Eu te pago!', 'Tô precisando de {item}. Se você me arrumar, fico te devendo uma.'],
    semPedido: ['Agora não preciso de nada, mas valeu por perguntar!', 'Tô tranquila. Se precisar, eu grito!'],
    obrigada: ['Valeu demais! Toma {paga}, foi o que eu tinha. Amigo é pra isso!', 'Você é demais! Fica com {paga} de presente.'],
    falta: ['Você não tem {item} na mochila. Tudo bem, sem pressa!'],
    ocupada: ['Peraí, já já eu falo com você!'],
    tchau: ['Até mais! Passa aqui de novo.', 'Tchau! Cuidado com os lobos.'],
  },
  // Fase 3 (André 2026-11-09: "quero que ela tenha inventário e gold próprio", "mesma qtd de slots que eu tenho, as 4
  // páginas", "o que não for de interesse pra ela ela vende, o que for interessante ela guarda ou usa").
  // Mochila: 4 páginas como a do jogador. De tempos em tempos (fora do time) ela arruma: veste peça melhor, guarda poção,
  // semente, colheita e o que costuma pedir, e vende o resto (cajado ela não usa: é guerreira).
  // Troca: pela janela normal de troca. Ela não põe nada sozinha; o André pede no chat ("quero 3 cenouras") ou põe o que
  // tem pra ela. Ela cobra o valor de venda x margem (menos com amizade) e paga em ouro o que ele põe na mesa
  // (ou nada, se ele disser que é presente). Tranca e confirma sozinha quando a conta fecha.
  mochila: { paginas: 4, arrumar: 30, pocoes: 10 },
  // André 2026-11-09: "idêntica a um jogador, nem mais forte, nem mais fraca". O equip acima vira só a aparência dela
  // (look B, como uma skin); de verdade ela começa com as peças Comuns e compra poção com o ouro dela.
  justa: { raridade: 0, curaVida: 0.5, curaDono: 0.45 },
  // Coleta junto (André 2026-11-09: "chamar pra pescar, chamar pra minerar"; divisão: parte de presente e o resto à
  // venda). No time, "bora pescar/minerar/lenha": ela faz a própria ferramenta (pega pedra e galho soltos se faltar),
  // coleta como um jogador (vigor, profissão, mesma velocidade) perto do André e, a cada 'dividir' itens e no fim,
  // dá 'presente' (+ 'porAmizade' por ponto, até 'presenteMax') do que pegou; o resto ela oferece pelo preço de amiga.
  // memória (André 2026-11-10: "ir aprendendo com o dia a dia"): ao fim de cada conversa a IA escreve o diário dela sobre a pessoa
  // (até 'max' anotações curtas, as velhas resumidas) e as dicas que viram regra no jogo. pausa = s sem mensagem para fechar a conversa.
  // equipamento (André 2026-11-10): ela liga para as peças dela, pede a mais fraca e veste na hora a melhor que ganhar
  equipInteresse: { pedir: 0.4, rarMax: 3 }, // chance do "precisa de ajuda?" virar a peça mais fraca; não pede acima de Lendário
  falasEquip: {
    lista: 'Tô usando: {lista}. A mais fraquinha é {fraca}.',
    pede: ['Tô precisando de algo melhor que {meu}... se tiver, me passa na troca?', 'Sabe o que eu queria? Trocar {meu} por algo melhor. Se achar, lembra de mim!'],
    melhor: 'Nossa, {item}! Bem melhor que o que eu uso. Vou querer!',
    pior: '{item} não serve pra mim, o que eu uso é melhor. Por isso eu não pago, tá?',
    vestiu: 'Vesti {item}! Ficou bom em mim? Valeu demais!',
  },
  // fatos (André 2026-11-17: "se eu falar que meu pai morreu, que trabalho no restaurante... ela guarda?"): lista à parte que
  // só cresce (a IA não reescreve), salva no banco e vai em toda conversa
  fatos: { max: 80, tamanho: 140 },
  memoria: { max: 30, tamanho: 140, pausa: 180, minimo: 2, cheia: 10, gostoMin: 3, gostoChance: 0.5,
    regras: { // dica que ele ensinou -> o que muda nela (no time de quem ensinou)
      curaCedo: { texto: 'curar ele mais cedo', curaDono: 0.65 },
      pocaoCedo: { texto: 'beber poção mais cedo', pocao: 0.6 },
      pertinho: { texto: 'andar mais perto dele', seguir: 1.6 },
      naoChefe: { texto: 'não atacar chefe', naoChefe: true },
    },
  },
  coleta: { raio: 28, presente: 0.3, porAmizade: 0.02, presenteMax: 0.5, // 50% no 10 (antes 0.03, máximo no 7)
    dividir: 10, reacao: [0.25, 0.6], toquesK: 0.8, pedirDeNovo: 90 },
  atividades: {
    pescar: { ferramenta: 'vara', nome: 'pescar', lugar: 'um spot de pesca (água borbulhando)' },
    minerar: { ferramenta: 'picareta', nome: 'minerar', lugar: 'um veio de minério' },
    lenha: { ferramenta: 'machado', nome: 'cortar lenha', lugar: 'árvore pra cortar' },
  },
  falasColeta: {
    aceita: ['Bora {o}! Fica perto que eu acho um lugar.', 'Fechou, bora {o}! Quem pegar menos paga o jantar.'],
    fazendo: 'Peraí, vou fazer {item} rapidinho.',
    falta: 'Pra fazer {item} me falta {falta}. Tem aí pra me dar? (dá pela troca: "é presente")',
    semLugar: 'Não achei {lugar} aqui perto. Me leva até um?',
    cansada: 'Ufa, acabou meu vigor... vou parar por aqui.',
    parte: 'Toma sua parte: {itens}!',
    resto: 'O resto ({itens}) eu te vendo por {preco} de ouro, se quiser. É só abrir a troca.',
    fim: 'Foi divertido! Me chama de novo.',
    nada: 'Hoje não rendeu nada... próxima a gente pega mais!',
  },
  troca: { margem: 1.5, porAmizade: 0.04, margemMin: 1.1, // preço de amiga mais baixo no 10 (antes 0.05, no 8)
    pensar: 1.2, longe: 6 },
  falasTroca: {
    abre: ['Bora negociar! Me diz o que você quer ("quero 3 cenouras") ou põe na mesa o que tem pra mim.', 'Troca? Adoro! Fala o que você quer ou mostra o que trouxe.'],
    topa: ['Bora! Toca em mim e pede a troca.', 'Claro! Chega perto e pede a troca.'], // André 2026-11-13: no chat ela só topa; a troca ele abre
    longe: 'Chega mais perto que a gente troca! Toca em mim e escolhe Troca.',
    ocupada: 'Agora não dá, tô no meio de uma coisa! Daqui a pouco a gente troca.',
    pus: 'Coloquei na mesa: {item}. Sai por {preco} de ouro.',
    naoTenho: 'Hmm, isso eu não tenho aqui na mochila.',
    oferta: 'Tenho sim: {item}. Não vou usar, te vendo por {preco} de ouro. Chega perto e pede a troca comigo que eu já ponho na mesa!',
    preciso: 'Tenho {item}, mas tô precisando. Esse eu não vendo!',
    falta: 'Assim não fecha, hein! Põe mais {falta} de ouro que eu topo.',
    pago: 'Gostei! Te pago {ouro} de ouro por isso.',
    presente: 'Presente?! Ai, que fofo! Vou guardar com carinho.',
    feita: ['Negócio fechado! Bom fazer troca com você.', 'Feito! Volta sempre, freguês!'],
    obrigada: 'Obrigada pelo presente! Você é demais.',
  },
  // Chat de longe (André 2026-11-09: "falar com ela no chat como uma pessoa normal", "ter ela na lista de amigos",
  // "amigos reais e amigos virtuais, como eu fiz no Quimera", "de longe eu trocar ideia com ela e chamar ela, ou até ela
  // me chamar"). Ela fica em "Amigos virtuais" na lista do Multijogador e conversa pela mensagem privada do chat.
  // Quem responde: a IA grátis (Gemini, só se o servidor tiver a chave GEMINI_CHAVE, até 'iaPorDia' respostas por dia)
  // e, sem IA, as regras abaixo (palavras -> assunto -> fala + o que ela faz). A IA também só escolhe entre as mesmas ações.
  chat: {
    digitando: [1.2, 3], // segundos até a resposta (parece gente digitando)
    pedidoCurto: 7, // palavras: até aqui "vamos"/"missão" é pedido de time mesmo com a IA achando que é conversa; mais longo, vale a IA (André 2026-11-12)
    iaPorJogador: 300, iaPorMinuto: 8, // por conta (revisão de segurança 2026-11-19): um jogador sozinho não gasta a IA de todo mundo; passou, só ele recebe as falas prontas
    iaPorDia: 800, // respostas por dia nas chaves do servidor (só as que a IA deu): Gemini (500) + Groq (3 modelos, cada um com seu limite) (André 2026-11-19)
    // André 2026-11-17 ("armazenar mais do que poucas linhas"; "ela mesmo reclamar... perguntar coisas pessoais"; "não quero
    // que ela fique me pentelhando"): a conversa guardada (e salva no banco) por pessoa; quanto ela pensa; e ela puxa
    // assunto pela IA de vez em quando: quieto s sem ninguém falar, entre [min, max] s entre uma e outra, evento [min, max] s
    // depois de ele subir de nível ou cair (respeitando eventoMin s desde a última)
    historico: 40, esforco: 'high', semIa: 3 * 3600, // semIa: s (de verdade) que ela fica "ocupada" depois que a IA acaba
    puxar: { quieto: 240, entre: [900, 1800], evento: [30, 90], eventoMin: 300 },
    chamar: { primeiro: [240, 480], entre: [600, 1200], longe: 30, espera: 150 }, combinado: 300, // ela chama o André: s até a 1ª, s entre uma e outra, m de distância, s esperando resposta
    // assunto: palavras que contam (sem acento, minúsculas)
    assuntos: {
      sairTime: ['sai do time', 'sair do time', 'pode ir pra casa', 'pode voltar pra casa', 'volta pra casa', 'te libero'],
      time: ['time', 'vamos', 'partiu', 'cacar', 'caca', 'upar', 'grind', 'lutar', 'aventura', 'me ajuda a matar', 'missao'],
      liderar: ['te sigo', 'sigo voce', 'sigo vc', 'sigo tu', 'vai na frente', 'vai na frente que eu vou', 'me leva', 'me guia', 'vou atras de voce', 'vou atras de vc', 'eu vou atras', 'voce lidera', 'vc lidera', 'voce que manda', 'vc que manda'], // André 2026-11-19: ela escolhe e vai na frente
      vir: ['vem ca', 'vem aqui', 'vem pra ca', 'vem me ver', 'cola aqui', 'chega aqui', 'aparece', 'vem comigo', 'onde voce', 'cade voce', 'cade vc', 'onde vc', 'onde ce'],
      sim: ['sim', 'claro', 'pode ser', 'fechou', 'beleza', 'blz', 'ok', 'vou', 'to indo', 'ja vou', 'bora', 'simbora', 'demorou'],
      nao: ['nao', 'agora nao', 'depois', 'mais tarde', 'nem', 'to ocupado', 'nao da'],
      oi: ['oi', 'ola', 'e ai', 'eai', 'opa', 'bom dia', 'boa tarde', 'boa noite', 'salve', 'fala'],
      comoVai: ['como vai', 'como voce ta', 'como vc ta', 'tudo bem', 'td bem', 'como esta', 'beleza?', 'suave', 'de boa'],
      casa: ['casa', 'obra', 'construi', 'construcao'],
      horta: ['horta', 'planta', 'cenoura', 'rabanete', 'batata', 'colheita', 'fazenda'],
      ajuda: ['precisa de algo', 'precisa de alguma', 'quer alguma coisa', 'posso ajudar', 'te ajudo', 'precisa de ajuda', 'quer ajuda'],
      dungeon: ['dungeon', 'caverna', 'masmorra', 'chefe', 'boss', 'warrok'],
      // André 2026-11-16: perguntas que o chat básico responde com o jogo de verdade (vêm antes de "upar"/"missão" = time)
      ondeUpar: ['onde upar', 'onde da pra upar', 'onde eu upo', 'onde upo', 'onde farmar', 'onde cacar', 'onde da pra cacar', 'onde eu caco', 'lugar pra upar', 'lugar bom pra upar'],
      nivel: ['seu nivel', 'que nivel voce', 'qual nivel voce', 'qual seu nivel', 'qual o seu nivel', 'que nivel vc', 'qual nivel vc', 'ce ta nivel', 'voce ta nivel', 'vc ta nivel', 'tu ta nivel'],
      missao: ['minha missao', 'qual missao', 'que missao', 'qual a missao', 'qual e a missao', 'missao agora'],
      // André 2026-11-21: "se eu perguntar eles me falem qual missão estão fazendo e eu poder me oferecer pra ajudar"
      missaoDela: ['sua missao', 'tua missao', 'missao sua', 'que missao voce', 'qual missao voce', 'que missao vc', 'qual missao vc', 'que missao ce', 'qual missao ce', 'que missao tu', 'qual missao tu', 'qual missao ta', 'que missao ta', 'fazendo qual missao', 'fazendo que missao', 'ta em missao', 'ta em qual missao', 'em que missao', 'em qual missao', 'ta de missao', 'suas diarias', 'sua diaria', 'tuas diarias', 'fez as diarias', 'fez a diaria', 'fez suas diarias', 'fez diaria', 'fez as missoes'],
      ajudarMissao: ['ajudo na missao', 'ajudo na sua missao', 'ajudar na missao', 'ajudar na sua missao', 'ajudar voce na missao', 'ajudar vc na missao', 'te ajudar na missao', 'te ajudo na missao', 'ajudo com a missao', 'ajudar com a missao', 'ajudo com sua missao', 'ajudar com sua missao', 'ajudo com a sua missao', 'ajudar com a sua missao', 'ajudo nessa missao', 'ajudar nessa missao', 'ajudo na tua missao', 'vou com voce na missao', 'vou contigo na missao', 'vou com vc na missao', 'bora na sua missao', 'bora fazer sua missao', 'bora fazer a sua missao', 'vamos fazer sua missao', 'vamos fazer a sua missao', 'fazer sua missao junto', 'fazer sua missao comigo', 'quer ajuda na missao', 'quer ajuda com a missao', 'quer ajuda na sua missao', 'quer ajuda com a sua missao', 'quer ajuda com sua missao', 'precisa de ajuda na missao', 'precisa de ajuda com a missao'],
      equip: ['equipamento', 'equipamentos', 'equipada', 'usando', 'vestindo', 'armadura', 'sua roupa', 'seu peitoral', 'sua espada', 'seu capacete', 'suas botas'], // André 2026-11-10
      troca: ['troca', 'trocar', 'vende', 'vender', 'compra', 'comprar', 'item', 'tem '],
      // só valem com a janela de troca aberta (fase 3)
      presente: ['presente', 'de graca', 'pra voce', 'e seu', 'e sua', 'toma'],
      pedirItem: ['quero', 'me vende', 'vende', 'me ve', 'tem ', 'me da', 'preciso de', 'compro'],
      // coleta junto (vem antes de "time": "vamos pescar" é pescar, não caçar)
      pararAtividade: ['para de', 'parar de', 'chega de', 'pode parar', 'vamos parar', 'bora parar'],
      pescar: ['pescar', 'pesca', 'pescaria', 'peixe'],
      minerar: ['minerar', 'minerio', 'minera', 'mineracao', 'minerando'],
      lenha: ['lenha', 'madeira', 'cortar arvore', 'cortar arvores', 'lenhador', 'lenhar'],
      obrigado: ['obrigado', 'obrigada', 'valeu', 'vlw', 'brigado', 'agradeco'],
      elogio: ['linda', 'bonita', 'legal', 'gosto de voce', 'te adoro', 'melhor amiga', 'incrivel', 'top'],
      piada: ['piada', 'conta uma', 'me faz rir', 'algo engracado'],
      tchau: ['tchau', 'falou', 'flw', 'ate mais', 'ate logo', 'fui', 'boa noite cecilia', 'vou dormir', 'vou sair'],
    },
    falas: {
      oi: ['Oii! Tava pensando em você agora mesmo, sério.', 'Ei! Que bom que mandou mensagem, tava entediada.', 'Opa! Fala, aventureiro!', 'Aeee, apareceu! Tudo certo por aí?', 'Oi oi! Tava aqui arrancando mato da horta.', 'Olha só quem lembrou de mim, hehe.'],
      comoVai: ['Tô ótima! A horta tá linda e eu tô cheia de energia.', 'Tudo certo por aqui! E você, matou muito lobo hoje?', 'Bem! Meio suja de terra, mas feliz.', 'De boa! Um lobo quase me pegou cedo, mas tô inteira.', 'Tô bem, só com fome. E aí, como tá sua aventura?', 'Melhor agora que você apareceu, hehe.'],
      vir: ['Tô indo aí! Me espera que eu já chego.', 'Já vou! Não sai daí, hein?', 'Partiu! Chego num instante.'],
      chegou: ['Cheguei! Sentiu minha falta?', 'Pronto, tô aqui! Que foi?'],
      // André 2026-11-10: ela vem de lobo pela estrada (nunca aparece do lado); longe avisa que está a caminho
      aCaminho: ['Tô montando no lobo e indo pela estrada! Me espera aí.', 'Subi no lobo, tô indo pela estrada. Já já chego!', 'Partiu de lobo! Vou pela estrada pra não me perder.'],
      outraTerra: ['Você tá do outro lado do mar! De lobo não chego aí... me espera voltar pra essa terra?', 'Eita, você tá em outra terra. Sem barco eu não chego, te espero por aqui!'],
      // André 2026-11-23 ("eles precisam ir pro mar... nadando, de barco, de navio"): outra terra, vai até a praia e nada
      nado: ['Você tá do outro lado do mar! Vou até a praia e vou nadando até você.', 'Tô indo! Daqui é a nado mesmo, me espera aí.'],
      // André 2026-11-09 ("as respostas têm que ter lógica"): chegou porque ele chamou, então pergunta o que vão fazer;
      // o que ela topou (vir, caçar) fica combinado por 'combinado' s e o convite de time entra sem sorteio
      chegouPergunta: ['O que vamos fazer? Bora caçar?', 'Tô pronta! Vamos caçar ou você tem outra ideia?', 'E aí, qual o plano? Caçar uns monstros?'],
      naoVir: ['Agora não dá, tô no meio de uma coisa aqui. Daqui a pouco!', 'Ai, agora não consigo... me chama mais tarde?'],
      perto: ['Ué, eu tô do seu lado! Olha pra trás.', 'Tô aqui pertinho, bobo!'],
      chamaRespostaSim: ['Eba! Tô indo aí!', 'Isso! Já tô a caminho.'],
      comOutro: ['Agora tô com {nome}! Assim que eu terminar aqui, a gente vê isso, tá?', 'Opa, tô ocupada com {nome} agora. Me chama daqui a pouco!'], // André 2026-11-10: ela é de todos, mas um de cada vez
      chamaRespostaNao: ['Tudo bem, fica pra próxima!', 'Poxa... tá bom, mais tarde então.'],
      elogio: ['Para, assim eu fico vermelha!', 'Hehe, você também é demais!', 'Eu sei, eu sei. Mas obrigada mesmo assim!', 'Ai, para! Mas pode continuar, hehe.'],
      obrigado: ['De nada! Amigo é pra isso.', 'Imagina! Você faria o mesmo por mim.', 'Que nada! Tamo junto.', 'Disponha, sempre!'],
      piada: ['Sabe por que o lobo não joga cartas? Porque sempre tem um lobo na manga... tá, essa foi ruim.', 'Minha cenoura falou que me ama. Ela é bem raiz!', 'Por que o esqueleto não briga? Porque ele não tem estômago pra isso!'],
      naoEntendi: ['Hmm, não entendi direito. Fala de outro jeito?', 'Hã? Tô aqui regando a horta, me explica melhor!', 'Hehe, você tá falando enigma? Me explica!', 'Haha, sério? Conta mais!', 'Hmm, faz sentido... acho. Mas me chama pra caçar que eu entendo na hora!', 'Kkk não peguei essa. Quer caçar, pescar ou só bater papo?', 'Tô meio distraída com a horta, repete pra mim?'],
      tchau: ['Tchau! Me chama quando quiser.', 'Até mais! Cuidado por aí.', 'Falou! Vou voltar pra minha horta.', 'Vai lá! Não morre pra lobo, hein?', 'Beijo! Amanhã tem mais.'],
      semIa: 'Tô meio cansada de conversar hoje, mas me chama pra caçar que eu topo!',
      // ela chama o André (sozinha, de vez em quando, quando ele está longe e fora do time)
      // convite pelo que vocês mais fazem juntos (memória: gostos)
      chamaGosto: { time: 'Bora caçar de novo? Tô com saudade das nossas caçadas!', pescar: 'Bora pescar? Sei que você curte!', minerar: 'Bora minerar juntos de novo? Tô precisando de minério!', lenha: 'Bora cortar lenha? Igual da outra vez!' },
      chama: [
        { texto: 'Ei! Bora caçar uns lobos? Tô entediada aqui.', quer: 'time' },
        { texto: 'Vem ver minha horta! As cenouras tão enormes.', quer: 'vir' },
        { texto: 'Tô precisando de uma ajudinha... passa aqui?', quer: 'ajuda' },
        { texto: 'Cadê você? Faz tempo que não aparece!', quer: 'vir' },
        { texto: 'Bora fazer alguma coisa juntos? Me chama pro time!', quer: 'time' },
        // André 2026-11-17: "mais variado o jeito dela chegar em mim"
        { texto: 'Ô sumido! Tá vivo aí?', quer: 'vir' },
        { texto: 'Acabei de colher umas cenouras. Quer?', quer: 'vir' },
        { texto: 'Tô a fim de sair da vila hoje. Topa?', quer: 'time' },
        { texto: 'Fiquei pensando em você agora. Tá fazendo o quê?', quer: 'vir' },
        { texto: 'Sozinha aqui de novo... aparece!', quer: 'vir' },
        { texto: 'Me dá uma força rapidinho? Juro que é rápido.', quer: 'ajuda' },
        { texto: 'Afiei a espada hoje cedo. Bora testar?', quer: 'time' },
      ],
    },
  },
  falasLeva: { // botão Seguir (André 2026-11-17): ela diz para onde vai
    // André 2026-11-17 (print): "Destino: ..." soava robô
    campo: ['Segue eu! Conheço um lugar bom de caçar: {lugar}.', '{lugar}, é pra lá que eu vou. Cola em mim!', 'Vem comigo, sei onde tem bicho bom: {lugar}.'],
    solo: ['Tô indo caçar ali, {lugar}. Vem atrás!', '{lugar}, é pra lá que eu tô indo. Cola aí!'],
    casa: ['Tô indo pra casa agora. Vem junto?', 'Vou passar em casa. Me acompanha?'],
    junto: ['Vem comigo, vou dar uma volta.', 'Segue eu, já te mostro.'],
  },
};

// ---------- Dario, o amigo (André 2026-11-11) ----------
// "Mais um NPC estilo Cecília, só que homem e guerreiro também." Idêntico a ela em tudo (shared/amiga.js): mochila de 4
// páginas, ouro, terreno com casa e horta (vizinho ao dela, começa do zero), amizade, diário e gostos, tudo só dele.
// Rotina e decisões próprias: os dois podem estar no time do André ao mesmo tempo (TIME.max 5). A IA usa a chave de
// quem conversa, a mesma da Cecília. Aqui só o que muda; o resto vem da AMIGA (mesclarAmigo).
function mesclarAmigo(base, muda) {
  if (!muda || typeof muda !== 'object' || Array.isArray(muda)) return muda === undefined ? base : muda;
  const r = { ...base };
  for (const [k, v] of Object.entries(muda)) r[k] = base && typeof base[k] === 'object' && !Array.isArray(base[k]) ? mesclarAmigo(base[k], v) : v;
  return r;
}
export const DARIO = mesclarAmigo(AMIGA, {
  id: 'dario', nome: 'Dario', conta: 'a:dario', papel: 'o guerreiro', genero: 'm',
  // André 2026-11-19 ("eu tinha modificado um pouco a Cecília e deixado o Dário para trás"): agora igual a ela em
  // inteligência e decisões (puxa assunto, não insiste, botão Seguir, manda o convite); só o jeito de falar é dele
  persona: 'um guerreiro de anime num RPG medieval de fantasia: calmo, confiante, leal, de humor seco e provocador com os amigos, competitivo nas caçadas e orgulhoso da espada',
  visual: 'cabelo_m',
  // visual B (cabelo preto rebelde, olhos dourados, capa roxo-escura); só aparência, as peças de verdade começam Comuns
  aparencia: { cabelo: 0x1c1a1f, olhos: 0xe0b030, roupa: 0x24345c, calca: 0x222226, altura: 1.06, penteado: 'fumiriya' }, // cores da lista do criador (CRIADOR)
  equip: { corpo: { k: 'peitoral', r: 2 }, pernas: { k: 'calca', r: 2 }, pes: { k: 'botas', r: 2 }, capa: { k: 'capa', r: 2 }, espada: { k: 'espada', r: 1 } },
  falasLeva: { // o mesmo botão Seguir da Cecília, com o jeito dele
    campo: ['Fica atrás de mim. Vamos pra {lugar}.', '{lugar}. É pra lá. Acompanha o ritmo.', 'Sei onde tem bicho bom: {lugar}. Vem.'],
    solo: ['Tô indo pra {lugar}. Vem atrás se quiser.', '{lugar}, é pra lá que eu vou. Cola.'],
    casa: ['Vou passar em casa. Vem junto?', 'Tô indo pra casa. Me acompanha?'],
    junto: ['Vem comigo, vou dar uma volta.', 'Segue aí, já te mostro.'],
  },
  plantas: ['batata', 'cenoura', 'rabanete'],
  pedidos: [{ k: 'minerio_cobre', n: 4 }, { k: 'couro', n: 3 }, { k: 'lenha', n: 5 }, { k: 'pedra', n: 4 }, { k: 'semente_batata', n: 3 }],
  falas: {
    oi: ['E aí! Veio treinar ou veio só me ver afiar a espada?', 'Opa, chegou quem faltava. Tava ficando parado demais aqui.', 'Fala! Bom te ver.'],
    obra: ['Tô levantando minha casa. Parede torta não entra, tá?', 'Mais umas peças e acabou dormir no relento.', 'Construir é que nem lutar: firmeza e paciência.'],
    pronta: ['Casa pronta! Simples, mas aguenta qualquer tempestade.', 'Telhado em cima, horta plantada. Agora sim, aventura.'],
    horta: ['A horta me acalma. Batata daqui dá força pra caçada.', 'Plantar dá menos trabalho que matar lobo. Quase.'],
    time: ['Fechado. Vai na frente que eu seguro o que vier.', 'Bora! Quem matar menos paga a janta.', 'Partiu. Espada afiada, cabeça fria.'],
    timeCombinado: ['Fechado. Manda o convite do time.', 'Bora. Me chama pro time.', 'Pode ser. Manda o time.'],
    timeConvidou: ['Fechado. Te mandei o convite do time.', 'Bora. Mandei o time, aceita aí.', 'Vem comigo. Já te chamei pro time.'],
    liderar: ['Deixa comigo. {lugar}, te mandei o time. Fica atrás de mim.', 'Já sei: {lugar}. Aceita o time e cola.', 'Bora pra {lugar}. Mandei o time, vem atrás.'],
    jaNoTime: ['Já tô no seu time, parceiro. Bora caçar!'],
    apeloSim: ['Tá, tá... se é importante assim, eu vou. Manda o convite.', 'Desse jeito não tem como negar. Bora, manda o time.'],
    apeloNao: ['Foi mal, parceiro... hoje não dá mesmo. Amanhã eu compenso.', 'Sei que é importante, mas agora não consigo. Desculpa.'],
    cansouIa: ['Joguei demais hoje. Vou dar uma pausa, depois a gente se fala.', 'Chega por hoje, tô moído. Mais tarde a gente conversa.'],
    ocupadaIa: ['Tô ocupado agora. Depois a gente fala.', 'Agora não, parceiro. Mais tarde.', 'Tô no meu ritmo aqui. Depois a gente troca ideia.'],
    recusa: {
      fraco: 'Hoje não. Cê tá bem abaixo do meu nível e eu queria upar no meu ritmo. Outra hora a gente vai.',
      ocupada: 'Tô meio ocupado agora. Outra hora a gente vai.',
      cansada: 'Tô moído... deixa eu recuperar o fôlego antes.',
      horta: 'Agora não, a horta precisa de mim. Me chama daqui a pouco.',
      noite: 'De noite eu prefiro guardar a casa. Amanhã cedo a gente vai.',
      vontade: 'Hoje não tô no clima. Me chama mais tarde?',
      jaFalei: 'Já te falei, daqui a pouco. Paciência, guerreiro.',
      lider: 'Sou o líder do clã {cla}. Não entro no time de ninguém: meu time é o meu clã.', // André 2026-11-25
      semCla: 'Só faço time com líder de clã. Funda o seu e me chama.', base: 'Agora não, estão atacando a base do {cla}. Chama daqui a pouco.', outraRaca: 'Com a outra raça? Nunca.', // André 2026-11-27: líder de clã bot topa time com líder da mesma raça
      cla: 'Sou do clã {cla}. Só ando com o meu clã, no seu time eu não entro.',
    },
    caiu: 'Argh... essa pegou. Vou pra casa me recuperar e já volto pro time.',
    voltou: 'Boa caçada! Vou cuidar das minhas coisas.',
    dungeon: ['Caverna? Gosto. Mas o Warrok não perdoa, primeiro eu me equipo melhor.', 'Dungeon comigo vai ser bom. Ainda não, mas logo.'],
    troca: ['Troca? Ainda tô juntando minhas coisas. Volta depois que a gente negocia.'],
    pedido: ['Pra falar a verdade, preciso sim: {item}. Tem aí? Eu pago.', 'Tô precisando de {item}. Se arrumar, fico te devendo uma.'],
    semPedido: ['Agora não preciso de nada, mas valeu.', 'Tô tranquilo. Se precisar, eu falo.'],
    obrigada: ['Valeu, parceiro! Toma {paga}, foi o que eu tinha.', 'Você é dos bons. Fica com {paga}.'],
    ocupada: ['Peraí, já falo com você!'],
    tchau: ['Até mais! Passa aqui de novo.', 'Falou! Cuidado com os lobos.'],
  },
  falasEquip: {
    pede: ['Tô precisando de algo melhor que {meu}... se tiver, me passa na troca?', 'Sabe o que eu queria? Trocar {meu} por algo melhor. Se achar, lembra de mim.'],
    melhor: '{item}! Bem melhor que o que eu uso. Vou querer.',
    pior: '{item} não serve pra mim, o que eu uso é melhor. Por isso não pago.',
    vestiu: 'Vesti {item}! Caiu bem. Valeu, parceiro!',
  },
  falasColeta: {
    aceita: ['Bora {o}! Fica perto que eu acho um lugar.', 'Fechou, bora {o}! Quem pegar menos paga a janta.'],
    cansada: 'Ufa, acabou meu vigor... vou parar por aqui.',
    fim: 'Foi bom! Me chama de novo.',
  },
  falasTroca: {
    abre: ['Bora negociar. Me diz o que você quer ("quero 3 batatas") ou põe na mesa o que tem pra mim.', 'Troca? Pode ser. Fala o que quer ou mostra o que trouxe.'],
    topa: ['Pode ser. Toca em mim e pede a troca.', 'Beleza. Chega perto e pede a troca.'],
    presente: 'Presente? Valeu mesmo, vou guardar.',
    feita: ['Negócio fechado. Bom fazer troca com você.', 'Feito! Volta sempre.'],
    obrigada: 'Obrigado pelo presente! Você é dos bons.',
  },
  chat: {
    assuntos: {
      tchau: ['tchau', 'falou', 'flw', 'ate mais', 'ate logo', 'fui', 'boa noite dario', 'vou dormir', 'vou sair'],
      elogio: ['lindo', 'bonito', 'legal', 'gosto de voce', 'te adoro', 'melhor amigo', 'incrivel', 'top', 'forte', 'brabo'],
    },
    falas: {
      oi: ['Fala! Tava afiando a espada aqui.', 'E aí! Bom ver mensagem sua, tava parado demais.', 'Opa! Fala, aventureiro.', 'Salve! Tudo tranquilo por aí?', 'E aí, parceiro! Sumido, hein.', 'Opa! Acabei de voltar do treino.'],
      comoVai: ['Tô bem! Treinei cedo e a horta tá firme.', 'Tudo certo. E você, derrubou muito lobo hoje?', 'Bem! Meio sujo de terra, mas inteiro.', 'Tranquilo. Só a espada que tá pedindo briga.', 'Suave! E você, como tá o nível?'],
      vir: ['Tô indo aí. Me espera.', 'Já vou! Não sai daí.', 'Partiu! Chego num instante.'],
      chegou: ['Cheguei. Sentiu minha falta?', 'Pronto, tô aqui. Que foi?'],
      aCaminho: ['Montei no lobo, tô indo pela estrada. Me espera aí.', 'Subi no lobo, já já chego pela estrada.', 'Partiu de lobo! Vou pela estrada pra não me perder.'],
      outraTerra: ['Você tá do outro lado do mar. De lobo não chego aí... volta pra essa terra que eu te encontro.', 'Você tá em outra terra. Sem barco não chego, te espero por aqui.'],
      nado: ['Você tá do outro lado do mar. Vou até a praia e vou nadando até você.', 'Tô indo. Daqui é a nado mesmo, me espera aí.'],
      chegouPergunta: ['E aí, qual o plano? Bora caçar?', 'Tô pronto. Vamos caçar ou tem outra ideia?', 'Fala o plano. Caçar uns monstros?'],
      naoVir: ['Agora não dá, tô no meio de uma coisa. Daqui a pouco.', 'Agora não consigo... me chama mais tarde?'],
      perto: ['Eu tô do seu lado! Olha pra trás.', 'Tô aqui pertinho, parceiro.'],
      chamaRespostaSim: ['Boa! Tô indo aí.', 'Isso! Já tô a caminho.'],
      comOutro: ['Agora tô com {nome}! Quando eu terminar aqui, a gente vê isso.', 'Opa, tô ocupado com {nome} agora. Me chama daqui a pouco.'],
      chamaRespostaNao: ['Tranquilo, fica pra próxima.', 'Beleza, mais tarde então.'],
      elogio: ['Para com isso, assim eu fico sem graça.', 'Hehe, você também é brabo!', 'Eu sei. Mas valeu mesmo assim!'],
      obrigado: ['De nada! Parceiro é pra isso.', 'Imagina, você faria o mesmo.', 'Tamo junto!'],
      piada: ['Sabe por que o lobo perdeu o duelo? Faltou dente pra tanta coragem... tá, essa foi fraca.', 'Minha batata me desafiou. Descasquei ela na hora.', 'Por que o esqueleto não luta? Porque não tem estômago pra isso.'],
      naoEntendi: ['Hmm, não entendi. Fala de outro jeito?', 'Hã? Tava concentrado na horta, me explica melhor.', 'Isso foi charada? Explica aí.', 'Haha, entendi nada, mas tô contigo.', 'Hmm, saquei mais ou menos. Bora caçar que eu entendo melhor!', 'Repete aí, tava amolando a espada.'],
      tchau: ['Falou! Me chama quando quiser.', 'Até mais! Cuidado por aí.', 'Tchau! Vou voltar pra minha horta.', 'Vai firme! Qualquer coisa me chama.', 'Falou, parceiro. Até a próxima caçada.'],
      semIa: 'Tô cansado de conversar hoje, mas me chama pra caçar que eu topo!',
      chamaGosto: { time: 'Bora caçar de novo? Tô com a espada coçando.', pescar: 'Bora pescar? Sei que você curte.', minerar: 'Bora minerar? Tô precisando de minério.', lenha: 'Bora cortar lenha? Igual da outra vez.' },
      chama: [
        { texto: 'Ei! Bora caçar uns lobos? Tô parado demais aqui.', quer: 'time' },
        { texto: 'Passa aqui pra ver minha horta, as batatas tão enormes.', quer: 'vir' },
        { texto: 'Tô precisando de uma mão... passa aqui?', quer: 'ajuda' },
        { texto: 'Cadê você? Faz tempo que não aparece!', quer: 'vir' },
        { texto: 'Bora fazer alguma coisa juntos? Me chama pro time.', quer: 'time' },
      ],
    },
  },
});
// Os 20 aventureiros (André 2026-11-11, lista aprovada em "Os 22 NPCs do Aethra"): iguais à Cecília e ao Dario por dentro
// (cérebro, memória, dicas, conversa, time, troca), cada um com o seu jeito e a sua cara. Mesmo padrão do criador de
// personagem: moças no corpo da Ruiva e rapazes no cabelo_m; muda só penteado, cores, altura (André 2026-11-11). Sem
// terreno (terreno: null): moram na vila do nível deles (NPC_VIDA.moradia) e o progresso vai para o banco (tabela mundo).
// [id, nome, g, penteado, cabelo, olhos, pele, roupa, calça, altura, nível inicial, gosto, jeito]
const AV = [
  ['lia', 'Lia Brasa', 'f', null, 0xa8401c, 0x3d8a4a, 0xf3cdb0, 0xa8322c, 0x222226, 0.97, 3, 'cacar', 'impulsiva e risonha, a primeira a pular na briga, caça sem parar'],
  ['tome', 'Tomé Pedreira', 'm', null, 0x6b4429, 0x6b3f22, 0xc68a62, 0x6b4a2e, 0x5a4632, 0.94, 5, 'minerar', 'teimoso e trabalhador, fala pouco e vive na mina'],
  ['nara', 'Nara do Vale', 'f', 'shino', 0x3f7a4a, 0x6b3f22, 0xe2ad88, 0x4a5a32, 0x4a5a32, 1, 2, 'cacar', 'calma e observadora, curandeira de coração, gosta de plantar e colher ervas'],
  ['ravi', 'Ravi Lenhador', 'm', null, 0x1c1a1f, 0x6b3f22, 0x6e4530, 0x7a7c80, 0x222226, 1.08, 6, 'lenha', 'brincalhão e fortão, conta vantagem das árvores que derrubou'],
  ['isolda', 'Isolda Vane', 'f', 'victoria', 0x9a9894, 0x3a6fd0, 0xffe6d6, 0x24345c, 0x2a3a5a, 1.07, 14, 'cacar', 'séria e orgulhosa, maga estudiosa que corrige os outros'],
  ['bia', 'Bia Anzol', 'f', 'vivi', 0xd9799a, 0xe0b030, 0xf3cdb0, 0xf0eee8, 0x2a3a5a, 0.95, 4, 'pescar', 'tagarela e otimista, pescadora de coração que vende peixe para todo mundo'],
  ['caio', 'Caio Rocha', 'm', 'fumiriya', 0xd9b36c, 0x8a96a0, 0xffe6d6, 0x4a5a32, 0x3c3a52, 1.02, 9, 'cacar', 'cauteloso e estrategista, odeia arriscar à toa, bom de equipe'],
  ['maya', 'Maya Corvo', 'f', 'shibu_sombrio', 0x1c1a1f, 0x7a4ac0, 0xffe6d6, 0x222226, 0x222226, 1, 16, 'cacar', 'misteriosa e irônica, gosta de caçar sozinha à noite'],
  ['jonas', 'Jonas Ferro', 'm', null, 0xa8401c, 0x6b3f22, 0xf3cdb0, 0x6e1e2a, 0x5a4632, 1.05, 11, 'minerar', 'ferreiro aventureiro, rabugento mas generoso, conserta as coisas dos amigos'],
  ['lune', 'Lune Orvalho', 'f', 'vita', 0x2f4f9c, 0x3a6fd0, 0xffe6d6, 0x7aa6d0, 0xe8e2d4, 0.92, 1, 'cacar', 'tímida e doce, morre de medo de chefe, prefere magia de longe'],
  ['breno', 'Breno Galope', 'm', 'fumiriya', 0x6b4429, 0xb07a2a, 0xe2ad88, 0x7aa6d0, 0x2a3a5a, 1.03, 12, 'cacar', 'aventureiro viajante, adora estrada e montaria, está sempre de passagem'],
  ['helena', 'Helena Torre', 'f', null, 0xe9e4d8, 0x8a96a0, 0xf3cdb0, 0x7a7c80, 0x3c3a52, 1.08, 20, 'cacar', 'veterana disciplinada que dá conselhos sem pedir; chefe é com ela'],
  ['pipo', 'Pipo Moeda', 'm', null, 0xd9b36c, 0x3d8a4a, 0xffe6d6, 0x6b4a2e, 0x5a4632, 0.92, 7, 'cacar', 'comerciante esperto, vende tudo e vive negociando preço'],
  ['sora', 'Sora Vento', 'f', 'shibu', 0xd9b36c, 0x3d8a4a, 0xf3cdb0, 0x4a5a32, 0x4a5a32, 0.98, 8, 'cacar', 'alegre e veloz, vive correndo de um canto para outro'],
  ['ulisses', 'Ulisses Grave', 'm', null, 0x9a9894, 0x6b3f22, 0x996344, 0x222226, 0x222226, 1.08, 18, 'cacar', 'velho guerreiro filosófico, de poucas palavras e frases fortes'],
  ['mel', 'Mel Colmeia', 'f', 'vivi', 0x6b4429, 0x6b3f22, 0xe2ad88, 0x6b4a2e, 0x5a4632, 0.96, 2, 'pescar', 'caseira e carinhosa, adora horta e cozinhar para os amigos'],
  ['theo', 'Theo Faísca', 'm', 'fumiriya', 0x9c1c24, 0x7a4ac0, 0xf3cdb0, 0xa8322c, 0x222226, 1, 13, 'cacar', 'mago metido e engraçado, adora explosão e magia de área'],
  ['ayla', 'Ayla Pena', 'f', 'shino', 0x5b3a8a, 0xc02a2a, 0xffe6d6, 0x5a3a7a, 0x3c3a52, 1, 10, 'minerar', 'curiosa e sonhadora, explora cavernas atrás de minério raro'],
  ['gael', 'Gael Lobo', 'm', null, 0x1c1a1f, 0xe0b030, 0xc68a62, 0x7a7c80, 0x222226, 1.04, 15, 'cacar', 'caçador frio e eficiente, competitivo, não gosta de perder drop'],
  ['rosamar', 'Rosa-Mar', 'f', 'vita', 0xa8401c, 0x3a6fd0, 0xf3cdb0, 0x24345c, 0xe8e2d4, 1, 9, 'pescar', 'marinheira animada, ama o mar e adora contar histórias'],
];
// André 2026-11-21 ("pega os que já tem pronto"): a Lia Brasa e o Gael Lobo saíram daqui e viraram bots completos
// (LIA na Chama, GAEL na Geada, mais abaixo); a linha deles em AV continua (a cara, o jeito e o nível vêm de lá).
export const AV_PROMOVIDOS = ['lia', 'gael'];
const linhaAv = (id) => AV.find((r) => r[0] === id);
export const AVENTUREIROS = AV.filter(([id]) => !AV_PROMOVIDOS.includes(id)).map(([id, nome, g, penteado, cabelo, olhos, pele, roupa, calca, altura, nivel, gosto, jeito]) => mesclarAmigo(g === 'm' ? DARIO : AMIGA, {
  id, nome, conta: 'a:' + id, papel: g === 'm' ? 'o aventureiro' : 'a aventureira', genero: g,
  persona: `${g === 'm' ? 'um aventureiro' : 'uma aventureira'} de anime num RPG medieval de fantasia: ${jeito}`,
  visual: g === 'm' ? 'cabelo_m' : 'ruiva', aparencia: { cabelo, olhos, pele, roupa, calca, altura, penteado }, // penteado null = o cabelo do próprio corpo
  terreno: null, nivelInicial: nivel, gosto, puxaAssunto: false, naoInsiste: false, seguivel: false, convida: false, recomecoJogo: null, // o recomeço de 2026-11-17 é só da Cecília e do Dario
}));
// os amigos virtuais do jogo, na ordem (a Cecília é a própria Simulacao; os outros vêm em shared/amiga.js contextoDeAmigo)
export const AMIGOS_VIRTUAIS = [AMIGA, DARIO, ...AVENTUREIROS];

// ---------- Cidade do clã (André 2026-12-17, /mnt/project-files/endgame-vila/proposta-final-cidade.md) ----------
// A base do clã vira uma cidade (estilo Banished): moradores que comem, se aquecem, trabalham e enchem o armazém.
// Uma progressão só: a Era da cidade é o nível do clã (CLA.niveis); para subir, além do custo de hoje, a cidade precisa
// ficar cheia e estável por dias (eras[n].subir). Na zona segura ela para na Aldeia (seguraAteEra): para crescer, muda para
// uma zona de risco, que rende mais (zonas). Regras em shared/cidade.js; vale igual para clã de jogador e de bot.
// Depois (partes seguintes): construção livre, durabilidade, conselheiros, prédios públicos (ferreiro, loja, mercado que
// qualquer um usa, até o inimigo, com lucro para o dono), trocas entre cidades.
export const CIDADE = {
  eras: [
    null,
    { nome: 'Acampamento', teto: 20, subir: { moradores: 20, dias: 3, alegria: 50 } },
    { nome: 'Aldeia', teto: 40, subir: { moradores: 40, dias: 5, alegria: 50, comidas: 3 } },
    { nome: 'Vila', teto: 70, subir: { moradores: 70, dias: 7, alegria: 60, comidas: 3 } },
    { nome: 'Cidade', teto: 110, subir: { moradores: 110, dias: 10, alegria: 70, comidas: 3 } },
    { nome: 'Capital', teto: 160 },
  ],
  inicio: 5, // moradores de uma cidade nova (a migrada começa com o teto da Era anterior: ninguém perde o nível)
  seguraAteEra: 2, // na zona segura do começo a cidade só chega até a Aldeia (André 2026-12-17 19:49)
  comida: 0.5, // ração por morador por dia
  lenha: 0.05, // lenha por morador por dia (0,2 por casa de 4)
  fomeH: 24, // horas sem comida até começar a perder moradores (−1 por hora)
  trabalho: 3, // unidades por trabalhador por dia (antes dos bônus)
  comeco: { peixe: 10, grao: 10, carne: 10, lenha: 10, madeira: 60, pedra: 25 }, // o armazém de uma cidade nova (as primeiras casas)
  trabalha: 0.8, // parte dos moradores que trabalha (o resto: crianças e velhos)
  folgaDias: 3, // o Intendente põe gente na comida e na lenha até ter esses dias guardados
  crescerH: 2, // +1 morador a cada 2 h (1 h com alegria 70+)
  offlineH: 48, // sem o líder entrar, a cidade roda 48 h e depois "dorme"
  armazem: 150, // lugar no armazém por recurso, vezes a Era
  // tipos de comida no celeiro (variedade); o Intendente reparte a comida entre eles
  comidas: ['peixe', 'grao', 'carne'],
  recursos: ['comida', 'madeira', 'pedra', 'metal', 'tecido'],
  alegria: { base: 50, guardada: 10, variedade: 10, umTipo: -10, frio: -20, fome: -30, desabrigados: -15, passoH: 2, ruim: 40, foge: 20, boa: 70, prodRuim: -0.25, prodBoa: 0.1, fogeH: 6 },
  // especialização (André 2026-12-17 19:55): pontos por Era (1/1/2/2/2 = 8), +15% por ponto, máximo 5 num recurso
  // ("Mestre"); trocar tudo custa ouro do cofre e só a cada 7 dias
  especializacao: { pontos: [0, 1, 1, 2, 2, 2], porPonto: 0.15, max: 5, trocaOuro: 5000, trocaDias: 7 },
  // comércio entre cidades (parte 9, plano 17/12 seção 8): cada cidade tem preço próprio por recurso, caro quando falta
  // (caro x) e barato quando sobra (barato x); cheio = o estoque (dias de comida para a comida, unidades para o resto) a
  // partir do qual o preço é o mais baixo. A Carga da cidade (um pack: costas, carrinho, navio; cai se morrer) leva
  // carga unidades do armazém; entregue na Casa do Governador de OUTRA cidade (até perto m), o cofre dela paga o preço
  // dela ao cofre da cidade de origem e o recurso entra no armazém dela. Geada e Chama não comerciam.
  comercio: { carga: 40, preco: { comida: 3, madeira: 2, pedra: 3, metal: 12, tecido: 6 }, caro: 2, barato: 0.5, cheio: { comida: 10, outros: 200 }, perto: 10 },
  zonas: { segura: 0, pvp: 0.25, ilha: 0.4 }, // bônus de produção pela zona (Vael fora da zona segura / Ilha e Aurora)
  // construção livre (parte 2): a terra da cidade cresce com a Era (raio em m do centro); prédio pronto, posto onde o líder
  // quiser (grade de 1 m, girando de 90 em 90 graus), pago do armazém; os moradores constroem (obraH horas, uma obra por vez)
  raio: [0, 30, 38, 46, 53, 60], // terra da cidade por Era (André 2026-12-18: a Capital com 60 m, o tamanho de Aurora)
  // m: o modelo (André 2026-12-18: os prédios do fontes, cidade_cla/predios_cidade.glb; em obra = m + '_obra')
  predios: {
    casa: { nome: 'Casa de madeira', m: 'cid_casa_madeira', abriga: 4, custo: { madeira: 20 }, obraH: 2, dias: 60 },
    casa_grande: { nome: 'Casa grande de madeira', m: 'cid_casa_grande_madeira', abriga: 8, custo: { madeira: 30, pedra: 15 }, obraH: 4, era: 2, dias: 75 },
    // casas de pedra (André 2026-12-18: "só quero poder escolher casas de pedra"): o mesmo abrigo, mais pedra e menos madeira
    casa_pedra: { nome: 'Casa de pedra', m: 'cid_casa_pedra', abriga: 4, custo: { madeira: 5, pedra: 20 }, obraH: 3, dias: 120 },
    casa_grande_pedra: { nome: 'Casa grande de pedra', m: 'cid_casa_grande_pedra', abriga: 8, custo: { madeira: 10, pedra: 40 }, obraH: 5, era: 2, dias: 150 },
    lenhador: { nome: 'Lenhador', m: 'cid_lenhador', prod: { madeira: 0.25 }, custo: { madeira: 20, pedra: 10 }, obraH: 3, dias: 60, dentro: { moveis: [['barril', 0.45, -1.9, 0], ['barril', 0.45, -1.15, 0]] } },
    pedreira: { nome: 'Pedreira', m: 'cid_pedreira', prod: { pedra: 0.25 }, custo: { madeira: 20, pedra: 10 }, obraH: 3, dias: 90, dentro: { moveis: [['caixotes', -0.2, -1.7, 0]] } },
    pescador: { nome: 'Pescador', m: 'cid_pescador', prod: { comida: 0.25 }, custo: { madeira: 15 }, obraH: 2, dias: 45, dentro: { moveis: [['mesa', -1.4, -1.0, 0], ['barris', -2.6, 0.5, 0]] } },
    celeiro: { nome: 'Celeiro', m: 'cid_celeiro', armazem: 1, custo: { madeira: 30, pedra: 30 }, obraH: 6, dias: 90, dentro: { moveis: [['caixotes', -2.3, -3.8, 0], ['caixotes', 2.3, -3.8, 0], ['barris', -2.5, 0.5, 0], ['barris', 2.5, 1.5, 0]] } },
    poco: { nome: 'Poço', m: 'cid_poco', alegria: 5, custo: { pedra: 20 }, obraH: 2, dias: 150 },
    // alegria (parte 5, proposta aprovada 17/12: "poço, praça, taverna, capela"); cada tipo conta uma vez só. Modelos de
    // Aurora por enquanto (o irmão do André faz os da cidade em cidade_cla; trocar o m quando chegarem)
    // bancos (cidade viva parte 4, André 2026-12-18 "na praça um brinquedo pra sentar"): [modelo, x, z, ry] no espaço da praça;
    // quem senta olha para ry (de frente para a fonte)
    praca: { nome: 'Praça', m: 'aurora_fonte', alegria: 5, custo: { pedra: 30 }, obraH: 4, dias: 150,
      bancos: [['banco', 0, 3.9, Math.PI], ['banco', 0, -3.9, 0], ['banco', 3.9, 0, -Math.PI / 2], ['banco', -3.9, 0, Math.PI / 2]],
      // cara de praça (André 2026-12-19: "pensei que ia ter uma praça meio que pré-pronta", via só a fonte): lampiões nos quatro
      // cantos e chão de pedrinha em volta (raio chao m, pintado no CIDADE.chao quando a praça vai para o chão)
      enfeites: [['lampiao', 3.4, 3.4, 0], ['lampiao', -3.4, 3.4, 0], ['lampiao', 3.4, -3.4, 0], ['lampiao', -3.4, -3.4, 0]], chao: 5.5 },
    // de entrar (cidade viva parte 4, André 2026-12-18 "a taverna com um NPC que a cidade abastece"): a casa grande de pedra
    // com as mesas, o balcão e o taverneiro lá dentro (dentro.moveis/taverneiro no espaço da casa, frente +z); era a pousada de Aurora
    taverna: { nome: 'Taverna', m: 'cid_casa_grande_pedra', alegria: 8, custo: { madeira: 40, pedra: 20 }, obraH: 8, era: 2, dias: 90,
      // (André 2026-12-19: o balcão com as bebidas e o taverneiro atrás dele: o resto vem de INTERIORES.dentro_taverna, abaixo)
      dentro: { moveis: [['mesa', -1.6, 0.7, Math.PI / 2], ['mesa', 1.6, 0.7, Math.PI / 2]], taverneiro: [0, -3.05], fora: [['lampiao', 1.6, 4.6, 0], ['barril', -2.6, 4.4, 0]] } },
    capela: { nome: 'Capela', m: 'aurora_templo', alegria: 10, custo: { madeira: 20, pedra: 60 }, obraH: 12, era: 3, dias: 150 },
    // o Totem da cidade (André 2026-12-19: "poder colocar um totem... muito recurso, muito difícil, parada endgame... quem
    // quiser do seu lado pode teleportar para ela para comprar suas coisas"): só na Capital, um por cidade. Pronto, vira um
    // destino de teleporte para toda a raça (Simulacao.irTotem: o preço dos totens pela distância, para o cofre do dono); o app desenha a pedra com o obelisco (totem.gd), o servidor só o sólido
    totem: { nome: 'Totem da cidade', m: 'totem_cidade', unico: 1, custo: { madeira: 250, pedra: 400, metal: 150, tecido: 100 }, obraH: 72, era: 5, dias: 150 },
    // o Armazém (André 2026-12-19: "em vez de ser baú, um prédio chamado armazém... com cara de armazém... entrável... bastante
    // caixa dentro e do lado de fora... o NPC fica entrando e saindo com os packs nas costas... movível na cidade... o baú do
    // clã morreu"): toda cidade já nasce com ele (fixo: não se constrói, não se derruba, não gasta; só Mover). É o Baú do Clã
    // de sempre (os mesmos lugares e a mesma melhoria), aberto lá dentro em bau [x, z] (espaço do prédio, frente +z). O desenho
    // é o Galpão do Clã dos Móveis, 8 x 10 m (godot-prototipo/construcao.gd _modelo_hall); caixas e barris dentro e fora
    armazem: { nome: 'Armazém', m: 'cid_armazem', fixo: 1, unico: 1, custo: {}, obraH: 0, dias: 0, bau: [0, -1.6],
      dentro: { moveis: [['caixotes', -2.4, -3.5, 0], ['caixotes', 0, -3.6, 0.2], ['caixotes', 2.4, -3.5, -0.15], ['barris', -2.7, -0.9, 0], ['caixotes', 2.6, -0.7, 0.35],
        ['caixotes', -2.6, 1.6, 1.2], ['barris', 2.7, 1.9, 0], ['barril', -2.9, 3.7, 0], ['barril', 2.9, 3.7, 0]],
        fora: [['caixotes', -3.3, 6.4, 0.3], ['caixotes', 3.4, 6.5, -0.2], ['barril', -1.95, 6.1, 0], ['barris', 5.1, 3.4, 0], ['carga', -5.1, 2.2, 0.5], ['caixotes', 5.1, -1.6, 1.2], ['barril', -5.0, -2.9, 0]] } },
  },
  // desgaste (proposta aprovada 17/12: "cada prédio dura de 45 a 150 dias sem reparo, fica com cara de velho abaixo de
  // 50% e vira ruína em 0%"): dias = quanto o prédio pronto dura sem conserto (madeira menos, pedra mais). Abaixo de
  // conserta %, os moradores consertam sozinhos porHora % por hora, pagando do armazém; consertar 100% custa custo x o
  // preço da obra. Ruína não abriga nem produz. O martelo (aba Cidade, Consertar) conserta na hora, pelo mesmo preço
  desgaste: { velho: 50, conserta: 60, porHora: 5, custo: 0.3 },
  // pedidos do povo (proposta aprovada 17/12: "1 por dia... dão alegria"): o povo pede um prédio, comida guardada ou o
  // conserto dos prédios velhos; atendido, +agrado de alegria por agradoH horas. Um pedido dura um dia; o próximo vem no
  // dia seguinte. alegriaMax: a soma dos prédios de alegria (cada tipo uma vez)
  pedidos: { agrado: 10, agradoH: 48, horas: 24, comidaDias: 3 },
  // a taverna (cidade viva parte 4): o taverneiro serve pratos feitos com a comida do armazém da cidade. O clã dono come de
  // graça; quem é de fora paga venda x paga de ouro para o cofre da cidade. Não vende o que deixaria a cidade com menos de
  // reserva dias de comida dos moradores. perto: m do taverneiro
  // banco da cidade: m para sentar no mais perto; mais longe que solta levanta; os 4 lugares da mesa [x, z, giro] (o glb 'mesa' tem
  // os bancos dos dois lados, a 0,8 m do meio)
  sentar: { perto: 1.6, solta: 2.2, mesa: [[-0.65, 0.82, Math.PI], [0.65, 0.82, Math.PI], [-0.65, -0.82, 0], [0.65, -0.82, 0]] },
  taverna: { perto: 3.5, paga: 2, reserva: 1.5, pratos: { peixe_assado: { peixe: 2 }, carne_assada: { carne: 2 }, pao_milho: { grao: 2 }, ensopado: { carne: 3, grao: 1 } } },
  alegriaMax: 30,
  semTaxa: true,
  // a base antiga saiu (André 2026-12-18 09:34: "pode apagar tudo... só queria que mantivesse o baú do clã com as coisas
  // dentro"): no centro só a Casa do Governador, com o Baú do Clã na frente, a Mesa do Clã do lado e a forja (Nv 4+) à
  // esquerda; sem castelo, torre, cerca, muro e sem lotes dos recrutas. Ninguém tem lote (André 2026-12-18 11:51:
  // "só existe o lote da cidade"). centro: o que a cidade não pode ocupar (lx0, lz0, lx1, lz1 a partir do centro)
  semBase: true,
  // as peças da base antiga que viram material no Baú do Clã (André 2026-12-19, sem a aba Clã): shared/cidade.js pecasVelhasCidade
  pecasVelhas: ['torre_cla', 'cerca_cla', 'arco_cla', 'salao_cla', 'forja_cla'],
  // peças (casa, móveis, cerca, torre) que o dono põe na terra da cidade (André 2026-12-18: "a cidade é meu lote"); a área
  // da base antiga tinha PECAS_AREA_BASE
  pecasDono: 300,
  // a Casa do Governador nasce em OBRA (André 2026-12-18 12:23: "aparecia lá casa do governador, quais os materiais que
  // precisa. A gente tinha que colher"): o líder entrega o material (mochila, depois Baú do Clã); com tudo entregue, horas h
  // de obra e chegam os primeiros moradores. Clã bot entrega do baú dele; o que faltar depois de botCompraH h ele compra
  // (ouro por unidade, do cofre). Placa em cima da obra no estilo Age of Empires: ícone, 20/60
  obraGov: { custo: { lenha: 60, pedra: 40 }, horas: 6, perto: 15, botCompraH: 24, ouro: 4 },
  // os prédios de entrar (cidade viva, André 2026-12-18): no espaço do modelo (frente +z), onde o glb é cortado em térreo e
  // "cima" (ferramentas/vilas/governador_partes.py), o vão da porta [x0, x1] na parede da frente (z), as folhas [x da dobradiça,
  // lado para onde a folha vai: 1 = +x], o piso do térreo e a meia largura/meio fundo de dentro (o app esconde o de cima com o
  // herói ali). As casas viram paredes com o vão (shared/base.js); a Casa do Governador tem as paredes dela (governador.dentro)
  dentro: {
    cid_governador: { corte: 3.4, porta: [-0.85, 0.85], z: 3.9, folhas: [[-0.85, 1], [0.85, -1]], piso: 0.3, meio: [6.4, 3.9] },
    cid_casa_madeira: { corte: 2.5, porta: [-1.45, -0.45], z: 1.95, folhas: [[-1.45, 1]], piso: 0.25, meio: [1.85, 1.85] },
    cid_casa_grande_madeira: { corte: 3.2, porta: [-0.55, 0.55], z: 2.95, folhas: [[-0.55, 1]], piso: 0.25, meio: [2.85, 2.85] },
    cid_casa_pedra: { corte: 2.5, porta: [0.15, 1.25], z: 2.95, folhas: [[0.15, 1]], piso: 0.2, meio: [1.85, 2.85] },
    cid_casa_grande_pedra: { corte: 3.2, porta: [-0.65, 0.65], z: 3.95, folhas: [[-0.65, 1], [0.65, -1]], piso: 0.2, meio: [2.85, 3.85] },
    // as oficinas e o celeiro (André 2026-12-19 "e as outras áreas, estão entráveis?"): a casa do modelo não fica no meio dele
    // (a varanda, o monte de lenha, o tripé e o varal de peixe ficam do lado): caixa = [x, z, meia largura, meio fundo] das
    // paredes; sol = o que fica fora e continua sólido [x, z, meia largura, meio fundo, alto]; alto = a altura do vão da
    // porta (o celeiro tem portão); npc = onde fica o morador [x, z] (o lenhador e o pedreiro trabalham: oficio = onde ele
    // fica e o monte em que bate [x, z, mx, mz]); anda = o carregador do celeiro vai e volta entre os 2 pontos
    cid_lenhador: { corte: 2.6, porta: [-1.5, -0.5], z: 2.45, folhas: [[-1.5, 1]], piso: 0.25, meio: [1.8, 2.3], caixa: [-1, 0, 2, 2.5], sol: [[2.35, 0, 1.25, 2.6, 2.6]], oficio: [-2.0, -1.4, -2.0, -0.3] },
    cid_pedreira: { corte: 2.4, porta: [-1.8, -0.8], z: 1.35, folhas: [[-1.8, 1]], piso: 0.2, meio: [1.7, 1.7], caixa: [-1.3, -0.6, 2, 2], sol: [[2.3, 0, 1.6, 2.4, 2.2]], oficio: [-2.4, -1.6, -2.4, -0.5] },
    cid_pescador: { corte: 2.6, porta: [-1.9, -0.9], z: 1.45, folhas: [[-1.9, 1]], piso: 0.25, meio: [1.8, 1.8], caixa: [-1.4, -0.5, 2, 2], sol: [[2.3, -0.4, 1.6, 1.8, 2.2]], npc: [-1.4, -2.0] },
    // o Armazém (o Galpão do Clã, 8 x 10 m, vão de 3,2 m sem porta): o carregador entra e sai com a Carga nas costas (anda)
    cid_armazem: { corte: 3.6, porta: [-1.6, 1.6], z: 5, folhas: [], piso: 0.04, meio: [3.6, 4.6], npc: [0, -1.0], anda: [[0, -1.0], [0, 7.4]] },
    cid_celeiro: { corte: 3.8, porta: [-1.6, 1.6], z: 5.05, alto: 3.6, folhas: [[-1.6, 1], [1.6, -1]], piso: 0.3, meio: [3.3, 4.8], caixa: [0, 0, 3.5, 5], npc: [0, -3.3], anda: [[0, -3.3], [0, 2.8]] },
  },
  governador: { velhas: ['torre_cla', 'cerca_cla', 'arco_cla', 'salao_cla', 'bau_cla'], m: 'cid_governador', bau: [0, 8.2], mesa: [-5.2, 10.6], forja: [-11.8, -1], centro: [-8, -7.5, 8, 12],
    // de entrar (cidade viva parte 2, André 2026-12-18: "todos os prédios de entrar"): no espaço da casa (frente +z), o piso do térreo
    // e da varanda [x, z, meia largura, meio fundo, altura], as paredes com o vão da porta (x -0,85 a 0,85), a torre da frente
    // (fechada) e os esteios da varanda; o Intendente atrás da mesa, olhando a porta. O app esconde o andar de cima com o herói lá dentro
    dentro: { pisos: [[0, 0, 6.3, 3.75, 0.3], [0, 5.05, 2.1, 1.05, 0.3]], paredes: [[0, -3.85, 6.65, 0.25, 7], [-6.4, 0, 0.25, 4.1, 7], [6.4, 0, 0.25, 4.1, 7], [-3.8, 3.85, 2.95, 0.25, 7], [3.8, 3.85, 2.95, 0.25, 7], [-4.6, 2.7, 1.95, 1.95, 7], [-1.6, 5.7, 0.3, 0.3, 3.4], [1.6, 5.7, 0.3, 0.3, 3.4]],
      moveis: [['mesa', 3.4, -0.9, 0], ['barris', 5.3, -2.9, 0], ['caixotes', -5.2, -2.6, 0], ['armas', -1.8, -3.1, 0], ['barril', 5.6, -0.8, 0]], intendente: [3.4, -2.6],
      // decorar (André 2026-12-18 "a casa do governador decorável, com baú pessoal"): o dono põe móveis da aba Móveis (baú,
      // cama, fogão...) no salão de baixo: ret = o chão livre de parede a parede; fora = a passagem da porta e o canto do Intendente
      decorar: { ret: [-6.1, -3.55, 6.1, 3.55], fora: [[-1.2, 1.3, 1.2, 3.6], [2.4, -3.6, 4.4, -1.8]] } } }, // a taxa semanal da base acabou (plano da cidade, André 17/12): a cidade se paga com os moradores
  // os conselheiros (parte 6, plano 17/12): moram no Paço, não lutam; cada Era traz um. O Intendente cuida da comida e da
  // lenha (reparte os trabalhadores e avisa avisoDias antes de faltar); o Mestre de obras cuida dos prédios (conserto
  // conserto x mais rápido e avisa o prédio caindo abaixo de caindo %); o Tesoureiro (comércio) e o Capitão (defesa)
  // chegam agora e ganham as tarefas nas partes de comércio e de guardas
  conselheiros: {
    intendente: { nome: 'Intendente', era: 1, icone: 'pf_faz', faz: 'Cuida da comida e da lenha' },
    mestre: { nome: 'Mestre de obras', era: 2, icone: 'pf_fer', faz: 'Cuida das obras e conserta mais rápido' },
    tesoureiro: { nome: 'Tesoureiro', era: 3, icone: 'pf_mer', faz: 'Cuida do dinheiro e do comércio' },
    capitao: { nome: 'Capitão', era: 4, icone: 'it_espada', faz: 'Cuida da defesa da cidade' },
  },
  intendente: { avisoDias: 1.5 },
  mestre: { conserto: 1.25, caindo: 30 },
  predioMax: 60, // prédios por cidade (o desenho da base vai inteiro para o app)
  // pintar o chão da cidade (André 2026-12-18: "estradinha de terra... ou de pedrinha", só a textura): quadrados de 2 m,
  // de graça, dentro da terra da cidade. t: 1 = terra, 2 = pedrinha (0 apaga)
  // pincel (André 2026-12-19): pontos de 1 m (t 3 terra, 4 pedrinha, 5 grama na acao), cada um uma mancha redonda de raio
  // r m no app com a borda em degradê
  chao: { grade: 2, max: 1500, porVez: 400, tipos: ['', 'terra', 'pedra'], pincel: { grade: 1, max: 2500, tipos: ['', 'terra', 'pedra', 'grama'], r: 1.4 } },
  devolve: 0.5, // derrubar devolve metade do custo ao armazém
  // mover prédio pronto (André 2026-12-18 "remodelar a cidade"; 2026-12-19 modo 2D: "clicar e mover o que eu quisesse para
  // onde eu quisesse... sem cobrança"): parte 0 e horas 0 = de graça e na hora (com parte/horas > 0 vira obra curta paga)
  mover: { parte: 0, horas: 0 },
  // obra sem material (André 2026-12-18): o item da mochila/Baú do Clã que vale cada recurso da obra. Todo recurso de CIDADE.predios[].custo
  // precisa estar aqui (André 2026-12-19: o metal do Totem aparecia sem ícone e não dava para entregar)
  itemDe: { madeira: 'lenha', pedra: 'pedra', metal: 'barra_ferro', tecido: 'tecido' },
  inclina: 1.5, // m de desnível máximo embaixo de um prédio
};
// as casas de morar e a taverna por dentro (André 2026-12-19, shared/vilas.js interiorCasa e interiorTaverna): cada tipo é um
// enfeite só, 'dentro_<prédio>' (ferramentas/vilas/pecas.mjs põe no vilas.glb), posto no meio da casa na altura do piso;
// sol: o que segura o herói (shared/base.js entrar); senta: a cadeira do morador (godot-prototipo/cidade_viva.gd)
export const INTERIORES = {};
for (const t of ['casa', 'casa_grande', 'casa_pedra', 'casa_grande_pedra']) {
  const T = CIDADE.predios[t], D = CIDADE.dentro[T.m], M = MODELOS_VILA[T.m];
  INTERIORES['dentro_' + t] = interiorCasa(M.w, M.d, +(D.corte - D.piso).toFixed(2), D.porta);
  T.dentro = { moveis: [['dentro_' + t, 0, 0, 0]] };
  D.senta = INTERIORES['dentro_' + t].senta;
  D.parede = INTERIORES['dentro_' + t].parede; // a parede entre a sala e o quarto (x): a câmera de dentro fica no cômodo do herói
}
{
  const T = CIDADE.predios.taverna, D = CIDADE.dentro[T.m], M = MODELOS_VILA[T.m];
  INTERIORES.dentro_taverna = interiorTaverna(M.w, M.d, +(D.corte - D.piso).toFixed(2));
  T.dentro.moveis.push(['dentro_taverna', 0, 0, 0]);
}

// ---------- Clã e recrutas (André 2026-11-22: "o jogo vai mudar") ----------
// Todo jogador funda um clã e é o líder. O Recrutador (Clareira e Juncal) vende recrutas em 3 níveis; cada um custa
// uma semana que sai do cofre do clã e sobe com o nível do recruta e com a quantidade. Regras em shared/cla.js.
// tiers: preco = fixo + porNivel × nível do recruta; semana = fixo + porNivel × nível ATUAL do recruta (sobe com ele).
// nivel: 'um' (Nv 1), 'metade' (metade do nível do líder), 'igual' (o nível do líder).
// claNv 1 em todos (André 2026-12-03: "desde o começo eu posso contratar qualquer um... só o que vai mudar é o preço"): os
// três tiers abrem no clã Nv 1, para jogador e líder bot (regraRecrutar); era veterano no clã Nv 3 e elite no Nv 5.
export const CLA = {
  // salário dos soldados (plano da cidade aprovado pelo André em 17/12: "salário = fórmula de hoje x3, crescendo com o nível,
  // vai para o bolso do soldado"): a semana do recruta (semanaDe em shared/cla.js) vezes isto, paga na bolsa dele
  salarioX: 3,
  // vigor no modo livre (André 2026-11-26: "sempre reservam 80% do vigor deles para o clã. 20% eles gastam quando estão no
  // modo livre"): membro de clã (recruta de jogador ou de clã bot, membro fixo) sem ordem só gasta vigor acima disto (fração
  // do máximo). Ordem do líder (Farmar recurso, encomenda) usa tudo. retoma: sem o líder no jogo, quem caiu no Livre por
  // falta de vigor volta à ordem de coleta com esta fração do máximo (não fica indo e voltando a cada ponto de vigor)
  livreVigor: { reserva: 0.8, retoma: 0.1 },
  painelVer: 40, // painel do clã: líder da outra raça (Geada) só aparece no mapa a até 40 m de você ou de um recruta seu (como o minimapa)
  nome: { min: 3, max: 20 },
  fundarNv: 5, // André 2026-12-03 ("pode criar o clã nível 5"): o jogador funda o clã a partir deste nível do herói (os líderes bot já nascem com clã)
  // queda de conexão ou servidor reiniciando no meio do caminho (André 2026-11-23: "no mar eles saem do meu time e somem do
  // mapa"): quem estava no time do líder e ele volta em até voltaTime s, volta para o time e do lado dele.
  // André 2026-11-30 ("eles me esperam até 5 minutos de retorno"): 600 -> 300, igual ao TIME.ausencia
  // André 2026-12-01: 10 minutos (300 -> 600), igual ao TIME.ausencia
  voltaTime: 600,
  max: 5, // nível máximo do clã (e o teto de recrutas guardados de clãs antigos); até 03/12 também as vagas. Nível máximo do clã (André 2026-12-01: "o jogo está autônomo demais"; era 10 desde 2026-11-23, 6 antes, 5 no começo)
  // vagas de recruta (André 2026-12-03: "em vez de ser 6, ser 5 no total... nível 1 não pode botar um bot, nível 2 a gente já
  // consegue botar o bot... nível 5 vão ficar 4 bots"): líder + recrutas = 5. Clã Nv 1 = 0 (só a base), Nv 2 = 1 ... Nv 5 = 4
  // (vagasCla). Quem já tinha mais fica com todos (ninguém é demitido); só não contrata até ficar abaixo do limite.
  // Vale para jogador e todo clã bot (regraRecrutar, vagasClaNpc).
  recrutas: 4,
  // Missão do Clã: Escolta (André 2026-11-23, shared/missao-cla.js): levar os recrutas vivos até o totem mais perto a
  // pelo menos destMin m da base. entre: ms até abrir de novo; dura: s; abrir: m do Baú do Clã; perto: m do líder para
  // o recruta entrar; fugiu: m longe do líder e o recruta sai; chegou: m do totem; longe: m à frente onde a emboscada
  // nasce; em: fração da viagem; nível dos monstros = o do líder; vida/dano: força a mais; provoca: s que o monstro
  // acertado pelo líder vai nele; xp: fração do XP do nível do recruta que chegou; cofre: ouro por recruta que chegou
  // (x nível do líder / 10); alma: Fragmentos de Alma para o líder.
  // vagas: índices v fixos (depois do espantalho) para os monstros das emboscadas aparecerem no app (André 2026-11-23: "não tô vendo os mobs")
  missao: { vagas: 24, entre: 6 * 3600e3, dura: 600, abrir: 12, perto: 40, fugiu: 60, chegou: 18, maxRec: 6, longe: 16, destMin: 300,
    vida: 1.2, dano: 1, provoca: 4, xp: 1, cofre: 40, alma: 1, botVista: 150, botChega: 0.8, // clã bot: perto de jogador a escolta é de verdade; longe, cada recruta chega com essa chance
    emboscadas: [{ em: 0.15, tipos: ['puglin', 'lobo'], n: 3 }, { em: 0.4, tipos: ['imp', 'lobo'], n: 4 }, { em: 0.65, tipos: ['golem', 'maw'], n: 4 }, { em: 0.85, tipos: ['imp', 'maw', 'golem'], n: 4 }],
    chefe: { tipo: 'warrok', nome: 'Chefe da Emboscada', nv: 2, vida: 4, dano: 1.3, escala: 1.3 } },
  semana: 7 * 86400000, // ms
  calote: 7 * 86400000, // sem pagamento por 7 dias: o recruta vai embora
  extra: { de: 3, por: 0.10 }, // cada recruta depois do 3º: +10% na semana toda
  perto: 5, // m do Recrutador para contratar
  log: 20, // linhas do histórico de gastos
  volta: { min10: 10, parte: 0.5, min: 50 }, // dispensado: min10 minutos para chamar de volta; taxa = parte do preço de contratar de novo (mínimo min). André 2026-11-24
  tiers: [
    { id: 'recruta', nome: 'Recruta', nivel: 'um', preco: 150, porNivel: 0, semana: 22, semanaNivel: 3, claNv: 1 },
    { id: 'veterano', nome: 'Veterano', nivel: 'metade', preco: 0, porNivel: 40, semana: 0, semanaNivel: 6, claNv: 1 },
    { id: 'elite', nome: 'Elite', nivel: 'igual', preco: 0, porNivel: 80, semana: 0, semanaNivel: 12, claNv: 1 },
  ],
  // nível do clã (André 2026-11-22: "fosse uma coisa progressiva"): cada nível abre 1 vaga (o nível = as vagas, contando
  // os membros fixos dos clãs bot). Para subir: o nível do líder, ouro do cofre (clã bot: do líder), materiais e
  // Fragmentos de Alma da outra raça (do Baú do Clã ou da mochila do líder). Igual para todos os clãs.
  niveis: [
    null,
    { nv: 1 },
    // André 2026-11-23: "2 e 3 n precisaria de alma geada mas recursos sim aí do 4 ao 10 a qtd de fragmento de alma
    // de geada vai aumentando" (era alma 5 e 15). Do 7 ao 10: +1 vaga cada; a base para no Castelo (CLA.base.niveis).
    // Reajuste (André 2026-12-01: "o Nv 5 equiparável ao Nv 10, e cada passo mais difícil que o anterior"): o Nv 5 custa o que
    // custava o Nv 10 (250 mil de ouro, 160 aço, 130 cristal, 100 couro, 900 almas); antes era 500 / 1.500 / 4.000 / 10.000 de
    // ouro e líder Nv 10 / 20 / 35 / 50.
    { nv: 2, lider: 15, ouro: 2500, mat: { lenha: 120, pedra: 80, barra_ferro: 15 }, alma: 0 },
    { nv: 3, lider: 35, ouro: 12000, mat: { lenha: 200, barra_ferro: 60, couro: 20 }, alma: 0 },
    { nv: 4, lider: 60, ouro: 50000, mat: { barra_aco: 80, cristal: 30, couro: 50 }, alma: 250 },
    { nv: 5, lider: 90, ouro: 250000, mat: { barra_aco: 160, cristal: 130, couro: 100 }, alma: 900 },
    // André 2026-12-01: o clã para no Nv 5 (CLA.max). Os níveis 6 a 10 (25 mil a 250 mil de ouro, Nv do líder 70 a 100) saíram
    // com o limite; o Castelo da base e as 4 melhorias do Baú do Clã foram redistribuídos para caber até o Nv 5.
  ],
  // o que aparece como recurso do clã (somado das bolsas dos recrutas)
  recursos: ['minerio_ferro', 'minerio_cobre', 'cristal', 'pedra', 'lenha', 'peixe'],
  // sorteio do recruta: nome, cara e jeito
  nomes: {
    // André 2026-12-08: "um nome só. Igual meu, Ney, Joana, Rodrigo": recruta tem UM nome, simples, e nunca repete o de outro
    // bot ou jogador (nomeUnico em shared/cla.js). Sem sobrenome; a lista cresceu para não faltar nome. 'Alma' saiu (lia como
    // apelido, "Alma Penada"). Acabando a lista, nomeUnico inventa um nome curto que ninguém usa.
    f: ['Ana', 'Bruna', 'Clara', 'Dalva', 'Elisa', 'Flora', 'Greta', 'Hilda', 'Irene', 'Jade', 'Luna', 'Marta', 'Nina', 'Olga', 'Paula', 'Rita', 'Selma', 'Tânia', 'Vera', 'Zélia', 'Cora', 'Íris', 'Maia',
      'Joana', 'Beatriz', 'Camila', 'Daniela', 'Fernanda', 'Gabriela', 'Juliana', 'Larissa', 'Mariana', 'Patrícia', 'Sandra', 'Simone', 'Sofia', 'Valéria', 'Vitória',
      'Adriana', 'Alice', 'Amanda', 'Bianca', 'Carla', 'Cíntia', 'Débora', 'Eva', 'Fabiana', 'Gisele', 'Heloísa', 'Ingrid', 'Janaína', 'Jéssica', 'Kátia', 'Laura',
      'Lívia', 'Lorena', 'Lúcia', 'Márcia', 'Marina', 'Natália', 'Neide', 'Odete', 'Priscila', 'Raquel', 'Regina', 'Rosana', 'Sabrina', 'Silvia', 'Tereza', 'Úrsula',
      'Vanessa', 'Yara', 'Zilda', 'Bárbara', 'Cássia', 'Denise', 'Estela', 'Fátima', 'Glória', 'Isabel', 'Lara', 'Míriam', 'Noemi', 'Pietra', 'Rebeca', 'Telma'],
    m: ['Abel', 'Bento', 'Caio', 'Davi', 'Elias', 'Fábio', 'Gil', 'Hugo', 'Ivo', 'Joel', 'Lauro', 'Mauro', 'Nilo', 'Otto', 'Pedro', 'Raul', 'Saulo', 'Tito', 'Vítor', 'Zeca', 'Artur', 'Ciro', 'Enzo', 'Igor',
      'Ney', 'Rodrigo', 'Bruno', 'Carlos', 'Diego', 'Eduardo', 'Felipe', 'Gustavo', 'Henrique', 'Júlio', 'Lucas', 'Marcos', 'Nelson', 'Paulo', 'Ricardo',
      'Sérgio', 'Tiago', 'Wagner', 'Alexandre', 'Antônio', 'Benedito', 'César', 'Cláudio', 'Danilo', 'Edson', 'Emanuel', 'Fernando', 'Flávio', 'Gilberto', 'Heitor',
      'Hélio', 'Jorge', 'José', 'Juca', 'Leonardo', 'Luís', 'Manoel', 'Mário', 'Matheus', 'Murilo', 'Nicolas', 'Orlando', 'Osvaldo', 'Rafael', 'Reinaldo', 'Roberto',
      'Rogério', 'Samuel', 'Silvio', 'Tomás', 'Valter', 'Vicente', 'Wilson', 'Yuri', 'Amauri', 'Cristiano', 'Douglas', 'Gabriel', 'Jair', 'Otávio'],
  },
  // sobrenomes: não entram mais no nome do recruta (André 2026-12-08, um nome só); a lista fica guardada (nada some)
  sobrenomes: ['Brasa', 'Pedra', 'Vento', 'Lobo', 'Ferro', 'Corvo', 'Rocha', 'Orvalho', 'Espinho', 'Trovão', 'Cinza', 'Raposa', 'Falcão', 'Bravo', 'Serra', 'Neve', 'Fogo', 'Escudo', 'Lança', 'Machado'],
  jeitos: ['disciplinado e leal, fala pouco e cumpre ordem', 'brincalhão, conta piada até no meio da luta', 'ambicioso, quer subir de posto no clã', 'medroso mas esforçado, treina escondido', 'rabugento, reclama de tudo mas nunca falha', 'curioso, pergunta de tudo sobre o mundo', 'orgulhoso, se acha o melhor soldado do clã', 'calmo e gentil, cuida dos feridos', 'competitivo, quer ganhar de todo mundo no treino', 'saudoso da vila natal, vive contando histórias de casa'],
  gostos: ['cacar', 'cacar', 'minerar', 'lenha', 'pescar'],
  cores: {
    cabelo: [0xa8401c, 0x6b4429, 0x1c1a1f, 0xd9b36c, 0x9a9894, 0x3f7a4a, 0x2f4f9c, 0x9c1c24, 0x5b3a8a, 0xe9e4d8, 0xd9799a],
    olhos: [0x3d8a4a, 0x6b3f22, 0x3a6fd0, 0xe0b030, 0x8a96a0, 0x7a4ac0, 0xc02a2a],
    pele: [0xf3cdb0, 0xe2ad88, 0xc68a62, 0x996344, 0x6e4530, 0xffe6d6],
    roupa: [0xa8322c, 0x6b4a2e, 0x4a5a32, 0x24345c, 0x7a7c80, 0x222226, 0x6e1e2a, 0x5a3a7a, 0x7aa6d0],
    calca: [0x222226, 0x5a4632, 0x2a3a5a, 0x3c3a52, 0x4a5a32, 0xe8e2d4],
  },
  penteados: { f: [null, 'shino', 'vivi', 'vita', 'shibu', 'victoria'], m: [null, 'fumiriya'] },
  altura: [0.93, 1.08],
  deposito: [100, 1000, 10000], // botões do cofre (ouro)
  // função de cada recruta, escolhida no painel (André 2026-11-22: "determinar funções tipo grind, farmar recurso especifico,
  // proteger um membro, me seguir etc"). recurso: as chaves de ENCOMENDA.recursos; proteger: o líder ou outro recruta.
  funcoes: [
    { id: 'livre', nome: 'Livre' }, { id: 'seguir', nome: 'Me seguir' }, { id: 'grind', nome: 'Grind' },
    { id: 'recurso', nome: 'Farmar recurso' }, { id: 'proteger', nome: 'Proteger' }, { id: 'fazenda', nome: 'Fazenda' }, { id: 'arvores', nome: 'Plantar árvores' }, // André 2026-11-25
  ],
  bauCla: 60, // lugares do Baú do Clã
  bonusNivel: 0.02, // (antes: por nível acima do 1; agora vale a tabela bonusPorNivel)
  // + XP e + ouro dos monstros para o líder e todos os membros (André 2026-11-22). 2026-12-01: o salto cresce a cada nível e o
  // Nv 5 dá o que o antigo Nv 10 dava (+18%). Índice = nível do clã.
  bonusPorNivel: [0, 0, 0.02, 0.05, 0.10, 0.18],
  // Fazenda (André 2026-11-22: "solicitar plante tal coisa"): cuida dos canteiros arados do terreno do líder (base do
  // clã). Colhe o que está maduro, rega o que está seco e planta a semente escolhida no painel. A semente sai do Baú do
  // Clã; sem ela, compra na Rosa com o cofre do clã. A colheita vai para o Baú do Clã (sem baú, fica na bolsa dele).
  fazenda: { passo: 1.6, perto: 1.4 },
  // Plantar árvores (André 2026-11-25): o que o líder bot manda plantar (clãs bot também). O limite é o do jogador
  // (PLANTIO.mudasMax mudas crescendo); a vez de cada um e a regra ficam em shared/cla.js passoArvoresRecruta
  arvores: { bots: ['betula', 'carvalho', 'pinheiro'] },
  farmar: 40, // quanto ele junta por viagem (o máximo da encomenda); acabou, vai de novo
  // entrega (André 2026-11-23): só o recurso pedido vai para o Baú do Clã, e ele leva andando (perto: m do baú para deixar)
  entrega: { perto: 2.4 },
  esvaziar: { max: 900 }, // botão Esvaziar bags (shared/cla.js esvaziarRecruta): s até desistir se travar no caminho
  // recall (André 2026-11-24: "além de totem, eles podem usar o recall para guardar as coisas no baú"): longe do Baú do
  // Clã (mais de `min` m), o recruta que leva o recurso usa a casinha como o jogador (VOLTA_VILA: canaliza parado,
  // andar ou dano cancela, recarga de 10 min) e aparece na frente do baú. Em recarga: vai andando (ou pelo totem).
  recall: { min: 100 },
  protegeRaio: 9, // m em volta de quem ele protege: monstro ou inimigo ali dentro, ele ataca
  // Proteger carrinho / mercante (André 2026-11-23: "proteger meu carrinho... proteger meu mercante"; "se esse bicho se
  // afastando, ele não correr atrás. A função dele é só defender"): raio = inimigo a até isso do carrinho, ele ataca sem
  // esperar apanhar; coleira = o inimigo passou disso do carrinho, ele larga e volta (nunca persegue); roda = m do carrinho
  // onde ele fica. No mercante ele sobe no convés e não sai do navio (não cai na água no trajeto): bate só no que alcança.
  protegeVeiculo: { raio: 12, coleira: 15, roda: 3 },
  // com o líder fora do jogo (André 2026-11-22: "eqt estou offline ele faz oq eu mandei?"): a sala fecha sem ninguém,
  // então quando ele volta o servidor conta o tempo fora (até max) e dá o resultado da função: Grind = XP (era nivelHora
  // níveis por hora; André 2026-11-24, Jeito B: o XP de mobsHora monstros do nível dele por hora; nunca passa do nível do líder); Farmar = o que o vigor pagaria (o vigor enche no tempo fora)
  fora: { minimo: 5 * 60e3, max: 12 * 3600e3, nivelHora: 0.25, mobsHora: 6, peixe: 'tilapia', couroVigor: 3, couroHora: 5.5 }, // couroHora (André 2026-11-26): caça fora não gasta vigor; ~o que o vigor pagava (16,7/h ÷ 3)
  // Base do clã (André 2026-11-22: "já pode implantar o lance da base"; shared/base.js). Cada clã tem uma base no mapa:
  // o líder funda onde está. No meio fica o centro (salão do clã, com o Baú do Clã); em volta, os lotes de 10 x 10 m.
  // Sem aluguel: a taxa do clã sai do cofre toda semana (clã bot: do ouro do líder). O nível da base é o nível do clã.
  // Atrasou trava semanas: não constrói nem abre o Baú do Clã até pagar (nada some).
  // distMin: m entre os centros de duas bases quaisquer (mesma raça e bots também; conta a base no Nv 6: raio 65 + 40 de
  // folga). pegada: m do centro até o fim do lote mais longe (as regras de "não pode" contam a base inteira).
  // divisa: no Continente de Vael (terras do começo), x menor = Chama (Clareira), maior = Geada (Juncal). Ilha do Meio
  // e Aurora (o continente novo): as duas raças (André 2026-11-22: "só o território da própria raça... lá poderia").
  // lugares: centro dos lotes (x, z a partir do centro da base), na ordem em que abrem. desnivel: m de diferença máxima
  // do chão dentro do centro (cada prédio tem o alicerce dele) e de cada lote.
  base: {
    distMin: 100, pegada: 44, totem: 20, vila: 10, lugar: 10, npc: 20, estrada: 3, rio: 6, desnivel: { centro: 20, lote: 20 }, desnivelFixo: { centro: 10, lote: 6 }, lote: 10, divisa: 270, mudar: { ouro: 10000, dias: 7 }, // mudar: realocar a base (André 2026-11-22: "uma realocação free e as próximas uma boa quantia e cooldown"); a 1ª é grátis
    // desnível (André 2026-11-23: "o que tá ferrando a construção são as áreas planas"): o chão da base é nivelado
    // (shared/terrapleno.js), então vale até 20 m; onde a grade do mundo não mexe (mapa de hoje, beira), o de antes
    // André 2026-11-22 ("Totem 20 metros, outra base 100 metros, vila 10 metros, NPC e missão 20 metros, masmorra, arena, etc. 10 metros, estrada e rio 6 metros"; depois: "Estrada 3 m rio 6 m"); desnível 8/5 m
    taxaTrava: 2, bauPerto: 2.6, forjaPerto: 3.4,
    lugares: [[26, 0], [-26, 0], [0, -26], [0, 26], [26, -26], [-26, 26]],
    // nível do clã (1 a 5) -> linha de `niveis`: o Nv 5 já é o Castelo (André 2026-12-01); a linha 5 (Salão grande) fica de passagem
    mapa: [1, 2, 3, 4, 6],
    niveis: [
      null,
      { centro: 14, lotes: 1, raio: 32, taxa: 300, tem: 'Salão pequeno e Baú do Clã' },
      { centro: 18, lotes: 2, raio: 36, taxa: 900, tem: 'Torre de vigia' },
      { centro: 22, lotes: 3, raio: 40, taxa: 2200, tem: 'Paliçada de madeira' },
      { centro: 26, lotes: 4, raio: 47, taxa: 4800, tem: 'Forja do clã' },
      { centro: 30, lotes: 5, raio: 55, taxa: 5000, tem: 'Salão grande' },
      { centro: 34, lotes: 6, raio: 65, taxa: 9000, tem: 'Castelo' }, // Nv 5 do clã = a taxa do antigo Nv 10 (André 2026-12-01)
    ],
  },
};
// Despensa e lenha do clã (André 2026-11-24: "um esquema tipo Age of Empires... um custo de comida também... que eu
// tivesse que farmar com os bots para manter o clã"; aprovou A + B, para ele e para os bots). Soma ao ouro da semana
// (nada some). shared/cla.js passoDespensa.
// - Comida: a comida do Baú do Clã é a despensa. Cada morador (líder + recrutas; clã bot: líder + fixos + recrutas) come
//   porDia rações por dia, um pouco por hora; a partir do (extra.de + 1)º morador cada um come extra.por a mais.
// - racao: quanto cada comida vale. Cozinhar rende mais (o fogão tem função). Come primeiro o mais simples (peixe cru,
//   horta) e guarda os pratos. Fora da lista (dourado e o resto) nunca é comido.
// - Despensa vazia: castigo leve, ninguém vai embora por fome. fome[]: a partir de 'h' horas sem comida, os recrutas
//   ficam com 'nome' (dano e XP x (1 + mult); vigor: fração da volta do vigor). Chegou comida, volta na hora.
// - bem: despensa com 'dias' de estoque e 'tipos' comidas diferentes: os recrutas ficam Bem alimentados (+mult).
// - lenha: a base gasta lenha do Baú do Clã por semana (índice = nível da base). Sem lenha a base fica fria: deixa de ser
//   área segura (torre e paliçada sem fogo não defendem). O Baú continua abrindo. Chegou lenha, volta na hora.
// - bots: o líder bot manda buscar comida e lenha quando o estoque baixa de 'dias'; 'esquece' é a chance de esquecer na
//   rodada de ordens (nunca com fome/frio). Com fome ou frio há mais de 'compraH' horas, ele compra com o ouro dele
//   (preço: venda x 'compraK') para o clã nunca travar.
export const DESPENSA = {
  ligado: true,
  porDia: 3, extra: { de: 3, por: 0.05 },
  racao: { lambari: 1, sardinha: 1, tilapia: 1, traira: 2, robalo: 2, garoupa: 3, atum: 4, carne: 1,
    rabanete: 1, cenoura: 1, batata: 1, tomate: 1, milho: 1, abobora: 2,
    carne_assada: 3, peixe_assado: 3, sopa_legumes: 3, pao_milho: 3, ensopado: 5, torta_abobora: 5 },
  fome: [{ h: 0, nome: 'Com fome', mult: -0.10, vigor: 1 }, { h: 48, nome: 'Famintos', mult: -0.25, vigor: 0.5 }],
  bem: { dias: 2, tipos: 3, mult: 0.05, nome: 'Bem alimentados' },
  lenha: [0, 20, 40, 70, 110, 150, 200],
  bots: { dias: 1.5, esquece: 0.1, compraH: 6, compraK: 3, comida: 'tilapia' },
};
// Jantar do clã (André 2026-11-25: "eu podia chamar eles para comer... selecionava os que eu queria... clicando na mesa
// aparece um slot de comida igual o dos packs... eles sentam, comem... conversam entre si... a moral sobe 30 a 40... uma vez
// por dia"; "3 de um lado, 3 do outro e a cabeceira... depois de servir eu poder sentar também... ganhava um buff").
// lugares: [x, z] na mesa (x ao comprido); o 0 é a cabeceira do líder. convidados: até 7 recrutas (todo lugar menos o do
// líder). slots: lugares de comida na mesa (cada convidado sentado come 1 prato: um item de comida de DESPENSA.racao).
// perto: m da mesa para pôr comida, servir e sentar; presenca: m que o líder pode estar da mesa durante o jantar (longe
// mais que ausente s, o jantar não dá moral). comer: s do jantar depois de servir. chamar: s esperando os convidados
// chegarem (depois disso o jantar se desfaz). moral: o que cada recruta sentado ganha (com o líder presente). buff: o do
// líder que sentou (soma com o da comida, não troca). fala: s entre uma conversa e outra; resposta: s até o outro responder.
// bots: o líder bot faz o jantar dele uma vez por dia (hora sorteada entre as duas), com a comida do Baú do Clã.
export const JANTAR = {
  ligado: true,
  lugares: [[2.35, 0], [-2.35, 0], [-1.2, 1.0], [0, 1.0], [1.2, 1.0], [-1.2, -1.0], [0, -1.0], [1.2, -1.0]],
  convidados: 7, slots: 8, perto: 4, presenca: 14, ausente: 30, comer: 240, chamar: 600,
  moral: 35, buff: { nome: 'Banquete do clã', dano: 0.1, xp: 0.1, dur: 3 * 3600 }, // André 2026-12-02: 3 h, para o líder e os recrutas que comeram (era 1 h, só o líder); o jantar não dá mais moral
  fala: [4, 8], resposta: [2.2, 3.6],
  bots: { horas: [11, 21], guarda: 0 },
};
// Moral dos recrutas (André 2026-11-25: "o que não tem muita interatividade com o líder vai perdendo eficiência... medida
// de uma maneira bem clara"; aprovou a versão enxuta com seta e percentual; "deixar um tempo livre... mais de 2 horas numa
// tarefa ele começa a perder moral, sobrecarregado"). De 0 a 100, recruta novo com 'inicio'. A faixa dá o rende (dano, XP
// e coleta: quantidade por batida com o mesmo vigor, não velocidade, André 2026-11-26), multiplicado pelo da Despensa (com fome/bem alimentados); o menu do clã (jogo e painel) mostra só o total.
// - perto: o líder no jogo a até 'perto' m, ou no time dele: +pertoH por hora (não soma com o Livre: vale o maior).  - livre: na ordem Livre (descanso): +livreH por hora.
// - elogio: botão Elogiar, no jogo e a até 'elogioPerto' m, 1 vez a cada 'elogioH' horas por recruta: +elogio.
// - graca: passou 'graca' h sem o líder entrar no jogo: -semLiderH por hora.
// - cansa: 'cansaH' h seguidas em ordem de trabalho (tudo que não é Livre; trocar de ordem não descansa): -cansaPorH por hora.
// - prod: produção da ordem por hora (~N/h), medida de verdade nas últimas 'janelaH' h (com ida, volta e descanso);
//   aparece depois de 'minMin' minutos na mesma ordem.
// Clã bot: as mesmas regras; o líder bot está sempre no jogo e elogia quem está perto (abaixo de 90) quando pode.
// MUNDO SEMPRE LIGADO (André 2026-12-02: "O mundo continua mesmo que não tinha jogador nenhum online. A partir de agora"):
// o servidor abre a sala do mundo ao ligar e ela nunca fecha. Uma presença sem corpo (id, como um painel do clã aberto
// para todos os clãs) conta como gente online (shared/cla.js genteOnline): os bots andam, caçam e fazem caravana de
// verdade, sem ninguém online. A conta do tempo fora (grindForaBot, foraRecrutas) fica só para o servidor desligado (reinício).
export const MUNDO_SEMPRE = { ligado: true, id: '__mundo' };
export const MORAL = {
  ligado: true, inicio: 70,
  faixas: [{ de: 90, nome: 'Leal', rende: 1.10, seta: 'cima', cor: '#3fbf3f' }, { de: 70, nome: 'Firme', rende: 1.00, seta: 'cima', cor: '#9ad86a' },
    { de: 50, nome: 'Desanimado', rende: 0.90, seta: 'lado', cor: '#e8c95a' }, { de: 30, nome: 'Abatido', rende: 0.75, seta: 'baixo', cor: '#e9913f' },
    { de: 0, nome: 'Revoltado', rende: 0.60, seta: 'baixo', cor: '#e5574a' }],
  perto: 40, pertoH: 15, // 15: 1 h jogando com o clã deixa todo mundo feliz (André 2026-11-25: "10 bots... jogar 1 hora e deixar todo mundo feliz")
  livreH: 3, elogio: 10, elogioH: 8, elogioPerto: 8, graca: 12, semLiderH: 1, cansaH: 3, cansaPorH: 2,
  prod: { janelaH: 2, minMin: 15 },
  // líder bot administra a moral (André 2026-11-25: "vale para todos os bots... o próprio bot vai ter que administrar"):
  // na rodada de ordens, quem está cansado (cansaH h seguidas) ou abaixo de 'abaixo' ganha Livre por 'descansoH' h.
  // Às vezes esquece ('esquece'), como na Despensa. Perto dele, elogia (passoMoralNpc).
  bots: { abaixo: 50, descansoH: 1, esquece: 0.1 },
  // MORAL NOVA (André 2026-11-26: "o Vigor controla as profissões... e a moral controla o grind"; "mesmo que eles estejam com
  // moral baixa vão farmar do mesmo jeito, só vão ser prejudicados no grind"). Uma regra só, online e offline, todos os clãs:
  // - a moral só mexe na XP (xp = moral/100, piso xpMin). Coleta, profissão e dano não mudam (a Despensa continua a dela).
  // - grind sozinho: cai cada vez mais rápido (cai: [acima de, por hora]): 100 -> 85 -> 60 -> 25 -> 0 em ~4 h. Nunca para.
  // - outras ordens e Livre: a moral fica parada (livreH 0, semLiderH 0). Perto do líder / no time dele: +pertoH por
  //   hora até 100; Elogiar e Jantar passam de 100 até o teto.
  // - clã bot: o líder sai com os recrutas (passeio: vezes por dia, h cada; esquece às vezes) no lugar do Livre e do limite de horasDia.
  // Livre = descanso (André 2026-11-29): a moral sobe devagar até 100 (livreNovaH por hora, ~20 h do zero ao cheio). Se ele
  // caçar no Livre, XP, ouro e drops valem a moral de agora (a.moXp), e tudo é dele: nada vai ao clã.
  nova: true, livreNovaH: 5, teto: 120, xpMin: 0.05, cai: [[85, 15], [60, 25], [25, 35], [0, 45]], pertoNovaH: 60,
  passeio: { vezes: 2, h: 1, esquece: 0.1 },
  // MORAL DO DIA (André 2026-12-02, regra única de TODOS os bots, líderes inclusive; shared/regra-bot.js): a moral zera
  // (volta a 100) à meia-noite de Brasília e não se recupera no dia (Livre, Elogiar, Jantar e perto do líder não sobem).
  // Cai com o grind sozinho na mesma curva de 'cai', esticada para chegar a 0 em 'horas' h; a XP (e o ouro/drop) = moral/100,
  // sem piso. No time com um jogador real a XP é normal e o tempo não conta. Online ou offline: a mesma conta.
  // troca (André 2026-12-02: "sem trava nenhuma... uma inteligênciazinha: tô com a moral baixa, vou fazer outra coisa"):
  // grind sem limite de horas; com a moral do dia em 'troca'% ou menos, na escolha DELE o bot vai coletar/plantar/descansar
  // em vez de caçar por quase 0 de XP. Ordem de grind do dono e time com jogador real seguem caçando. Vale para todos.
  dia: { ligado: true, horas: 3, troca: 15 },
};
// Ficha do recruta (André 2026-11-23: "aparecem 3 recrutas... corajoso, preferência magia... cuidadoso, preferência
// guerreiro, e eu escolho entre 3"; "e dependendo da preferência eles focam o status em inteligência em vez de STR").
// Cada recruta tem coragem (co), cuidado com o time (cu) e gosto pelo cajado (ca), de 0 a 1: os mesmos números de
// CEREBRO.jeitos, então ele luta e põe os pontos (pontosAmiga: Força pelo 1 - ca, Inteligência pelo ca) conforme a ficha.
// jeitos: na ordem de CLA.jeitos, o nome curto (ele, ela) e a coragem e o cuidado de base (±vari no sorteio), para o
// medroso não sair o mais corajoso. estilos: a preferência sorteada e a faixa do cajado. Recruta de antes (sem ficha)
// ganha uma sorteada pelo id, sempre a mesma (fichaLuta). candidatos: quantos o Recrutador mostra; validade: ms.
// escolhaLider: o que o líder bot olha para escolher entre os candidatos (Gael quer coragem, Dario quer cuidado).
export const FICHA_RECRUTA = {
  candidatos: 3, validade: 10 * 60000, vari: 0.1,
  jeitos: [
    { nome: ['Disciplinado', 'Disciplinada'], co: 0.65, cu: 0.6 }, { nome: ['Brincalhão', 'Brincalhona'], co: 0.7, cu: 0.45 },
    { nome: ['Ambicioso', 'Ambiciosa'], co: 0.8, cu: 0.3 }, { nome: ['Medroso', 'Medrosa'], co: 0.3, cu: 0.6 },
    { nome: ['Rabugento', 'Rabugenta'], co: 0.6, cu: 0.4 }, { nome: ['Curioso', 'Curiosa'], co: 0.5, cu: 0.5 },
    { nome: ['Orgulhoso', 'Orgulhosa'], co: 0.85, cu: 0.25 }, { nome: ['Gentil', 'Gentil'], co: 0.4, cu: 0.9 },
    { nome: ['Competitivo', 'Competitiva'], co: 0.8, cu: 0.35 }, { nome: ['Saudoso', 'Saudosa'], co: 0.5, cu: 0.65 },
  ],
  estilos: [
    { id: 'espada', nome: 'Espada', cajado: [0.05, 0.3] },
    { id: 'meio', nome: 'Meio a meio', cajado: [0.4, 0.6] },
    { id: 'magia', nome: 'Magia', cajado: [0.7, 0.95] },
  ],
  gostos: { cacar: 'Caçar', minerar: 'Minerar', lenha: 'Cortar lenha', pescar: 'Pescar' },
  escolhaLider: { gael: 'co', dario: 'cu', ulric: 'co' },
};
// a luta de um recruta novo (rnd: () => 0..1) pelo jeito dele
export function sortearLuta(rnd, jeito) {
  const F = FICHA_RECRUTA, J = F.jeitos[Math.max(0, CLA.jeitos.indexOf(jeito))] || F.jeitos[0], E = F.estilos[Math.floor(rnd() * F.estilos.length)] || F.estilos[0];
  const v = (b) => +Math.max(0.05, Math.min(1, b + (rnd() * 2 - 1) * F.vari)).toFixed(2);
  return { co: v(J.co), cu: v(J.cu), ca: +(E.cajado[0] + rnd() * (E.cajado[1] - E.cajado[0])).toFixed(2) };
}
const lutaOk = (L) => !!L && typeof L === 'object' && ['co', 'cu', 'ca'].every((k) => Number.isFinite(+L[k]) && +L[k] >= 0 && +L[k] <= 1);
// a ficha de luta do membro m: a dele ou, se é recruta de antes, uma sorteada pelo id (sempre a mesma, nada some)
export function fichaLuta(m) {
  if (lutaOk(m?.lu)) return { co: +m.lu.co, cu: +m.lu.cu, ca: +m.lu.ca };
  let s = 7; for (const c of String(m?.id || '')) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  rnd(); return sortearLuta(rnd, m?.jeito);
}
// a preferência pelo gosto do cajado
export const estiloDe = (ca) => FICHA_RECRUTA.estilos.reduce((b, E) => (Math.abs(ca - (E.cajado[0] + E.cajado[1]) / 2) < Math.abs(ca - (b.cajado[0] + b.cajado[1]) / 2) ? E : b));
// para onde vão os pontos de atributo (igual a pontosAmiga em shared/amiga.js), em %
export function pontosDaFicha(ca) {
  const p = { for: Math.max(0.05, 1 - ca), int: Math.max(0.05, ca), vit: 0.8 }, t = p.for + p.int + p.vit;
  return { for: Math.round(p.for / t * 100), int: Math.round(p.int / t * 100), vit: Math.round(p.vit / t * 100) };
}
// a ficha do jogador (André 2026-11-23: "no jogador também tem esse espaço... a gente preenche se quiser, pode deixar em
// branco"): as mesmas escolhas da do recruta, só escolhas (sem texto livre). prog.fic = { j: índice de jeitos, e: estilo, g: gosto }
export function fichaJogadorValida(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const F = FICHA_RECRUTA, r = {};
  if (Number.isInteger(o.j) && o.j >= 0 && o.j < F.jeitos.length) r.j = o.j;
  if (F.estilos.some((E) => E.id === o.e)) r.e = o.e;
  if (Object.hasOwn(F.gostos, o.g)) r.g = o.g;
  return Object.keys(r).length ? r : null;
}
// o que o app mostra da ficha do jogador (só o que ele preencheu)
export function fichaJogadorInfo(o, f) {
  const F = FICHA_RECRUTA, v = fichaJogadorValida(o); if (!v) return null;
  return { ...(v.j !== undefined ? { jeito: F.jeitos[v.j].nome[f ? 1 : 0] } : {}), ...(v.e ? { estilo: F.estilos.find((E) => E.id === v.e).nome } : {}),
    ...(v.g ? { gosto: F.gostos[v.g] } : {}), jogador: 1 };
}
// o que o app mostra (perfil do recruta e candidatos do Recrutador). L: { co, cu, ca }; jeito: texto de CLA.jeitos
export function fichaInfo(L, jeito, gosto, g) {
  const i = CLA.jeitos.indexOf(jeito), J = FICHA_RECRUTA.jeitos[i];
  return { ...(J ? { jeito: J.nome[g === 'f' ? 1 : 0], txt: jeito } : {}), estilo: estiloDe(L.ca).nome, co: L.co, cu: L.cu, ca: L.ca,
    ...(FICHA_RECRUTA.gostos[gosto] ? { gosto: FICHA_RECRUTA.gostos[gosto] } : {}), pts: pontosDaFicha(L.ca) };
}
// o recruta m do clã (shared/cla.js) vira um NPC igual aos aventureiros por dentro (cérebro, conversa, time, troca,
// encomenda, barco...), com dono: só o líder conversa e manda nele, e ele só existe com o líder no jogo.
// luta: o jeito de luta (no lugar de CEREBRO.jeitos.padrao); ficha: o jeito em texto e o gosto (o perfil no app)
const lutaDoRecruta = (m) => { const L = fichaLuta(m); return { luta: { coragem: L.co, cuidado: L.cu, cajado: L.ca }, ficha: { jeito: m.jeito, gosto: m.gosto } }; };
export function defRecruta(m, lider, nomeCla, raca) {
  const f = m.g !== 'm';
  return mesclarAmigo(f ? AMIGA : DARIO, {
    id: m.id, nome: m.nome, conta: 'r:' + m.id, papel: f ? 'a recruta' : 'o recruta', genero: f ? 'f' : 'm',
    persona: `${f ? 'uma soldada' : 'um soldado'} do clã ${nomeCla} num RPG medieval de fantasia, contratado por quem fala com você (o líder do clã), a quem você trata como chefe com respeito e bom humor: ${m.jeito}`,
    visual: f ? 'ruiva' : 'cabelo_m', aparencia: { ...m.ap }, terreno: null, nivelInicial: m.nv0, gosto: m.gosto,
    puxaAssunto: false, naoInsiste: true, recomeco: null, recomecoJogo: null,
    lider, recruta: true, cla: nomeCla, ...(raca && raca !== RACA_PADRAO ? { raca } : {}),
    guerra: { coragem: 0.7, honra: 0.6, paciencia: 0.5 }, // soldado: defende o líder da outra raça (ronda e emboscada, não: fica com ele)
    ...lutaDoRecruta(m),
  });
}
// ---------- Clãs bot (André 2026-11-22: "não gente solta... pode até ter 2, 3 clãs inimigos depois") ----------
// Cada clã bot tem um líder (um dos bots de hoje), os membros fixos e cresce sozinho: o líder junta ouro e, a cada
// CLAS_NPC_REGRAS.entre h, contrata um recruta do nível que o ouro dele paga (os mesmos CLA.tiers), até max. A semana sai
// do ouro do líder; sem ouro, o recruta mais caro vai embora. Os recrutas são bots da raça do clã com jeito de guerra
// (ronda, emboscada, atacam a outra raça a 25 m) e as falas de um membro (falas). Estado na tabela mundo ('clas_npc').
// Caravana de pack do clã bot (André 2026-12-01; shared/caravana.js): só o líder faz pack; os recrutas carregam, escoltam e
// entregam (ouro no cofre do clã). cada: s entre olhadas do líder; min/max: recrutas na caravana (os mais fortes livres a
// até chama m dele); margem: o nível médio da caravana pode ficar até isso abaixo do nível da área das pontas; espera: m da
// escolta em que o líder para o carrinho e espera; dura: s até desistir; lembra/quente/quenteH: memória das rotas (perdeu
// `quente` das últimas `lembra`, a rota fica fora por quenteH h); chance0: chance de chegar de quem nunca foi;
// depoisRoubo: s até sair de novo depois de perder uma; folgaComb: combustível a mais que a distância; farmar: os packs que
// o líder manda os recrutas farmarem (material que eles sabem pegar); viagensMat: viagens cheias de material que o baú
// guarda (a sobra o líder vende: o baú nunca enche, André 2026-12-01); recurso: item -> recurso da ordem de farmar.
// vigorPiso: as ordens de farmar do clã bot param com essa fração do vigor (André: "até 80% do vigor quem manda é o líder").
// Seguir quem vai de carrinho (André 2026-12-02: recrutas "travando", "tremendo" atrás do carrinho dele e do Kael).
// O bot anda na velocidade medida de quem ele segue + ganho x (distância até o lugar dele), até a corrida do herói.
// atras/fila/lado: lugar na fila atrás da caçamba (o carrinho vai de +1,3 a -2,6 m do motorista). Parado: abaixo de
// parar m/s (para sair de novo precisa de sair m/s) e a menos de perto m do lugar. correr: acima disso, anima corrida.
// suave: quanto a medida da velocidade do líder acompanha por s; maxLider: acima disso foi pulo (não é velocidade).
// escolta: lugar dos recrutas da caravana do clã bot em volta do carrinho do líder (caravana.js escoltaAmiga).
export const SEGUE_VEICULO = { atras: 4.2, fila: 1.9, lado: 0.9, ganho: 1.1, parar: 0.35, sair: 0.8, perto: 1.2, correr: 3.4, suave: 4, maxLider: 14, pulo: 4, janela: 0.8, comando: 6, posSuave: 3 };

// min (André 2026-12-03: "assim que tiver o carrinho já poderia fazer"): 0 = o líder sai sozinho e leva os recrutas que tiver
// (era 2 desde 01/12; com o clã Nv 1 sem vaga, a caravana só sairia no clã Nv 3). Sozinho, ele mesmo põe e tira os packs do carrinho
export const CARAVANA = { ligado: true, cada: 300, min: 0, max: 4, chama: 120, margem: 5, espera: 25, esperaMax: 60, empaca: { m: 5, s: 45, vezes: 4 }, dura: 2700, lembra: 5, quente: 2, quenteH: 24,
  chance0: 0.85, depoisRoubo: 1800, folgaComb: 1.3, tecidoGalao: 10, farmar: ['lenha', 'pedra', 'couro'], viagensMat: 2,
  recurso: { barra_ferro: 'ferro', barra_cobre: 'cobre', minerio_ferro: 'ferro', minerio_cobre: 'cobre', carvao: 'lenha' }, vigorPiso: 0.2, chamaS: 600 }; // recurso: o nome da ORDEM (RECURSOS_CLA: 'ferro', 'cobre'); 2026-12-01: era 'minerio_ferro' e o líder nunca mandava farmar o ferro/cobre do carrinho. chamaS: s que os recrutas ficam chamados para a caravana
// REPUTAÇÃO ENTRE CLÃS (André 2026-12-04, thread "Criar reputação com clãs aliados da Chama"): o líder de outro clã da
// mesma raça não é recruta de ninguém. Ele (com os recrutas que ele traz) só entra no time de quem tem reputação Conhecido
// ou mais com o clã dele, e só pelo tempo da semana daquele nível (semana, s): "se eu quiser usar tudo num dia só, uso".
// O relógio corre só com ele no time; zerou, ele sai. Volta cheio na segunda 00h (Brasília), sem acumular. Ajuda = estar
// no time (guarda o perímetro, luta junto); nunca carrega pack, coleta, encomenda nem ordem. A reputação é por clã: sobe só
// com a missão do dia daquele clã (missao) e cai só com o tempo (cai: depois de dias sem missão, porDia por dia).
export const REPUTACAO = {
  ligado: true,
  raca: 'chama', // André 2026-12-04 ("tem até missões aliado pra clã geada"): aba Aliados e missão do dia só com os clãs da Chama
  niveis: [{ n: 'Neutro', min: 0 }, { n: 'Conhecido', min: 100 }, { n: 'Amigo', min: 300 }, { n: 'Aliado', min: 600 }, { n: 'Irmão de armas', min: 900 }],
  max: 1000,
  semana: [0, 3600, 7200, 10800, 18000], // s de time por semana em cada nível (0, 1 h, 2 h, 3 h, 5 h)
  // clã mais alto pede mais pontos (André 2026-12-04): os mínimos dos níveis e o máximo vezes multCla[nível do clã]
  multCla: [1, 1, 1.25, 1.5, 1.75, 2, 2.25],
  missao: { cacada: 30, escolta: 45, dungeon: 60 }, // falhar não tira nada (André: "a reputação se perde só com o tempo")
  cai: { dias: 3, porDia: 5 },
  // missão do dia de cada clã (André 2026-12-04): uma por clã por dia, sorteada entre os tipos ligados; não é obrigatória.
  // Aceitou: o líder entra no seu time só para ela (não gasta o tempo da semana) e sai quando ela acaba. Longe do lugar
  // dela mais que longe m por mais que longeS s = falhou ("Volte para perto do líder"); morreu, tem morteS s para voltar.
  // Falhar não tira reputação: só perde a missão do dia.
  tipos: ['cacada', 'dungeon', 'escolta'],
  // André 2026-12-05: aceitou, você tem chegar s (10 min) para alcançar o líder (ele vai a pé fazer os packs); a junto m dele o
  // carrinho sai e começam estrada s (50 min) para entregar
  escolta: { dura: 600, chegar: 600, junto: 5, estrada: 3000, nome: 'Escolta', pvpNv: 42, conserto: 120 }, // conserto: s para consertar o carrinho quebrado do líder (André 2026-12-09: ficava parado sem fim; 2 min) // pvpNv (André 2026-12-07, opção C): abaixo dele a névoa deixa a rota do lado da Chama; dele em diante (o Nv em que a terra da Geada perto de Aurora, B3, abre) a rota pode ir ao PvP. Emboscadas de monstro removidas (André 2026-12-09, remoção aprovada): zona segura = missão garantida; no PvP o risco é a guerra
  cacada: { n: 20, dura: 1200, nome: 'Caçada' },
  dungeon: { dura: 2400, nome: 'Dungeon' }, // o líder dá o passe; falhou ou desistiu, o passe volta (se não foi usado)
  longe: 40, longeS: 60, morteS: 180,
};
export const CLAS_NPC_REGRAS = { entre: 6, primeiro: 0.5, reserva: 300, folga: 0.2, pocoesLider: 30 }; // pocoesLider: o líder nunca põe no cofre o ouro de 30 poções do nível dele (poção e conserto para grindar; 2026-12-01: sem isso ficava com 0 e não saía) // // folga: o cofre do clã bot guarda as contas da semana + 20% (André 2026-12-01) // h reais entre contratações (a 1ª: primeiro h); ouro que o líder nunca gasta
// O líder bot comanda pelo que o clã precisa (André 2026-11-23: "o líder vai liderar... se ele quer que os recrutas fiquem
// mais fortes, bota pra grindar; se quer farmar coisas pro clã, vai botar"). A cada `cada` s reais ele olha cada recruta:
// fraco (abaixo níveis abaixo do líder) e com cota = grind; falta material ou Fragmento de Alma para o próximo nível do
// clã = farmar o que mais falta; inimigo da outra raça a raioBase m da base = proteger; com terreno, um na fazenda.
// O vigor só conta para farmar (sem vigor ele grinda ou protege). sorte: ±20% em cada peso (os clãs não ficam iguais).
// horasDia: horas de caça por dia real de cada recruta de clã bot (André 2026-11-23: "é melhor horas do que nível,
// porque vai variar de acordo com o nível deles"; ele joga umas 2 h por dia). Troca os 30 min de NPC_VIDA.grind. O XP é o
// da caça de verdade (a curva do jogo: no Nv alto quase nada). Com o mundo vazio conta nas mesmas horas. Acabou: o
// líder manda farmar ou proteger.
// pesos: a personalidade do líder (Gael agressivo: grind e alma; Dario construtor: material e fazenda). Outro líder = 1.
export const CLAS_NPC_ORDENS = { ligado: true, cada: 900, horasDia: 2, abaixo: 5, sorte: 0.2, raioBase: 60,
  pesos: { gael: { grind: 1.5, alma: 1.5, recurso: 0.9, fazenda: 0.8, proteger: 1.2 }, dario: { grind: 0.9, alma: 1, recurso: 1.5, fazenda: 1.3, proteger: 1 }, kael: { grind: 1.2, alma: 1.3, recurso: 1, fazenda: 0.9, proteger: 1.3 }, varek: { grind: 1.1, alma: 1.2, recurso: 1.1, fazenda: 1, proteger: 1.1 }, ulric: { grind: 1.4, alma: 1.4, recurso: 0.8, fazenda: 0.7, proteger: 1.3 } }, // Kael: luta e protege a base
  // o material que o nível do clã pede -> o recurso que o recruta farma (a fornalha do líder faz as barras: fundirBauNpc)
  // mundo vazio (sem corpo): o grind conta como caça de verdade, pela curva do jogo (André 2026-11-23: "esse grind tem que
  // ser realista... nos mobs nível 100 eles praticamente não vão ganhar mais XP"): abatesHora monstros por hora de caça
  // (medido no servidor: 33 a 90 por hora de rotina, uns 2/3 dela caçando), cada um com o XP real do campo dele (xpDoInimigo)
  abatesHora: 60,
  mat: { lenha: 'lenha', pedra: 'pedra', barra_ferro: 'ferro', barra_aco: 'ferro', minerio_ferro: 'ferro', couro: 'couro', cristal: 'cristal' },
  // André 2026-11-24: o líder exige os recursos dos membros (nunca o ouro), guarda o que os próximos `niveis` níveis do clã
  // pedem e vende o resto para ter ouro (shared/cla.js exigirRecursosNpc). false volta como era.
  exigir: { ligado: true, niveis: 2, itens: ['lenha', 'pedra', 'minerio_ferro', 'barra_ferro', 'barra_aco', 'minerio_cobre', 'couro', 'cristal'] } }; // peixe é comida: fica com eles
// limite (André 2026-11-22: "todos os clãs iguais"): CLA.max membros além do líder, contando os fixos (Kira, Rufo e Lis)
// André 2026-11-22 (níveis): as vagas são o nível do clã (E.nv), contando os fixos
// André 2026-11-24 ("não quero um clã nível 1 com 3 membros fixos... quando eles estão nível 1, eles não aparecem; quando for
// pro nível 2 e 3..."; depois: "os bots seguem a mesma lógica do jogador comum... quando ele recrutar, ele pode escolher qual
// recruta ele quer. E é isso"): depois do "Resetar partida" os fixos ficam fora do clã (E.fora), sem corpo no mundo, e o
// líder bot monta o clã só recrutando, como um jogador (3 candidatos, escolhe um: passoClasNpc).
// fixosNpc: os fixos que estão no clã agora (sem E: todos, como antes)
export const fixosNpc = (C, E) => C.membros.filter((id) => id !== C.lider && !E?.fora?.includes(id));
// vagas de recruta pelo nível do clã (CLA.recrutas, André 2026-12-03): Nv 1 = 0, Nv 2 = 1, ... Nv 5 = 4
export const vagasCla = (nv) => Math.max(0, Math.min(CLA.recrutas, (Math.min(CLA.max, nv | 0) || 1) - 1));
export const vagasClaNpc = (C, nv = CLA.max, E = null) => Math.max(0, vagasCla(nv) - fixosNpc(C, E).length);
// a alma que um clã da raça r precisa para subir de nível (a da outra raça)
export const almaDe = (raca) => (raca === 'geada' ? 'alma_chama' : 'alma_geada');
export const CLAS_NPC = [
  { id: 'geada', n: 'Lobos da Geada', raca: 'geada', lider: 'gael', membros: ['kira', 'rufo', 'lis', 'gael'], falas: { f: 'kira', m: 'rufo' } },
  // André 2026-11-22 ("eles vão ser clã, mesmo esquema... não somos aliados ainda, somos neutros"): a Chama bot, líder Dario
  { id: 'chama', n: 'Guarda da Chama', raca: 'chama', lider: 'dario', membros: ['cecilia', 'dario', 'lia'], falas: { f: 'lia', m: 'dario' } },
  // André 2026-11-23 ("eu queria 2 clãs geadas"): o segundo clã da Geada, líder Kael; começa só com ele e contrata recrutas
  { id: 'geada2', n: 'Lâminas Cinzentas', raca: 'geada', lider: 'kael', membros: ['kael'], falas: { f: 'kira', m: 'rufo' } },
  // André 2026-11-25 ("coloca mais um bot do lado dos geadas... só o líder nível 1, normal, para ele desenvolver"): o terceiro
  // clã da Geada, líder Varek, nível 1 e sem recruta; sobe e recruta como qualquer clã (jogador ou bot)
  { id: 'geada3', n: 'Corvos do Gelo', raca: 'geada', lider: 'varek', membros: ['varek'], falas: { f: 'kira', m: 'rufo' } },
  // André 2026-11-30 ("coloca mais um clã geada... nível 4... 4 recrutas e o líder... todos na faixa de 60, 70"): o quarto
  // clã da Geada, líder Ulric, já nasce pronto. inicio (só quando o clã ainda não tem save nenhum): clã no Nv nv com
  // `recrutas` recrutas do tier, nível sorteado entre nivel[0] e nivel[1], peças reais na raridade r (2 = Épico, como o
  // líder: no Nv 60 sem Épico ninguém sai do lugar). Depois sobe, paga a semana e contrata como qualquer clã.
  { id: 'geada4', n: 'Presas do Inverno', raca: 'geada', lider: 'ulric', membros: ['ulric'], falas: { f: 'kira', m: 'rufo' },
    inicio: { nv: 4, recrutas: 4, tier: 'veterano', nivel: [60, 70], r: 2 } },
  // André 2026-12-03 ("pode fazer um 6 contra 6"): 6 clãs bot de cada lado. Todos nascem só com o líder, Nv 1, sem recruta.
  { id: 'geada5', n: 'Garras da Nevasca', raca: 'geada', lider: 'sigrun', membros: ['sigrun'], falas: { f: 'kira', m: 'rufo' } },
  { id: 'geada6', n: 'Martelos do Norte', raca: 'geada', lider: 'thorvald', membros: ['thorvald'], falas: { f: 'kira', m: 'rufo' } },
  { id: 'chama2', n: 'Filhos da Forja', raca: 'chama', lider: 'leandro', membros: ['leandro'], falas: { f: 'lia', m: 'dario' } },
  { id: 'chama3', n: 'Brasas Rubras', raca: 'chama', lider: 'renata', membros: ['renata'], falas: { f: 'lia', m: 'dario' } },
  { id: 'chama4', n: 'Asas da Fênix', raca: 'chama', lider: 'romulo', membros: ['romulo'], falas: { f: 'lia', m: 'dario' } },
  { id: 'chama5', n: 'Guardiões do Braseiro', raca: 'chama', lider: 'moana', membros: ['moana'], falas: { f: 'lia', m: 'dario' } },
  { id: 'chama6', n: 'Tochas do Vale', raca: 'chama', lider: 'caetano', membros: ['caetano'], falas: { f: 'lia', m: 'dario' } },
];
// Líderes dos clãs (André 2026-11-23: "esses nunca somem, só resetam se eu apertar o botão"): Dario, Gael e Kael não saem do
// jogo quando a IA acaba (iaForaAmiga) e só voltam ao nível 1 pelo botão "Resetar líderes" da conta do André (resetLideres).
// O botão leva o André e os líderes ao nível 1 (atributos de volta para 3); itens, ouro, clã e recrutas ficam.
// André 2026-12-03 (remoção aprovada): reset false tira o "Resetar partida"/"Resetar líderes" da conta dele (o reset total foi feito no servidor).
export const LIDERES_CLA = { ligado: true, reset: false, ids: () => CLAS_NPC.map((C) => C.lider) };
// Soldados, não amigos (André 2026-11-22: "remover esse esquema de amizade... eles parem de ficar mandando msg pra mim e só
// me respondam o que é necessário; se eu puxar assunto eles desenvolvem"). Ligado: os bots não puxam assunto, não chamam, não
// reagem sozinhos no chat; obedecem a quem é da raça deles (sem sorteio de vontade nem amizade); a IA responde curto.
// O código da amizade fica (nada some): false volta tudo como era.
export const NPC_SOLDADO = { ligado: true }; // os testes da amizade antiga desligam (ferramentas/testes/_amizade-antiga.mjs)
export function defRecrutaNpc(m, C) {
  const f = m.g !== 'm', h = [...m.id].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7), r = (k) => ((h >> k) % 100) / 100;
  return mesclarAmigo(f ? AMIGA : DARIO, {
    id: m.id, nome: m.nome, conta: 'r:' + m.id, papel: f ? `a soldada dos ${C.n}` : `o soldado dos ${C.n}`, genero: f ? 'f' : 'm',
    persona: `${f ? 'uma soldada' : 'um soldado'} do clã ${C.n}: ${m.jeito}`, visual: f ? 'ruiva' : 'cabelo_m', aparencia: { ...m.ap },
    raca: C.raca, rival: true, terreno: null, gosto: m.gosto, lar: RACAS[C.raca]?.casa, nivelInicial: m.nv0,
    puxaAssunto: false, naoInsiste: false, seguivel: false, convida: false, recomeco: null, recomecoJogo: null,
    recruta: true, clanpc: C.id, lider: 'npc:' + C.lider, cla: C.n, falas: C.falas[f ? 'f' : 'm'],
    ...(m.r ? { justa: { raridade: m.r } } : {}), // recruta que já nasce veterano (CLAS_NPC inicio): peças reais nessa raridade
    guerra: { coragem: 0.5 + r(1) * 0.45, honra: 0.2 + r(5) * 0.7, paciencia: 0.2 + r(9) * 0.7 },
    ...lutaDoRecruta(m),
  });
}
// Desculpas para sair quando a IA do dia acaba (André 2026-11-19: "50 desculpas para sair... engraçado e natural"; "algumas
// sérias... a Cecília, a mais brincalhona... o Dário mais sério"). cheio: de saco cheio (amizade baixa ou ela vem de recusa).
export const DESCULPAS_SAIR = {
  f: { normal: [
    "Ai, minha vó tá me chamando pra ir no curandeiro com ela. Fui! Até mais!",
    "Esqueci o pão no forno! Se queimar de novo, a vila inteira vai rir de mim. Tchau!",
    "Prometi ajudar a Rosa a contar as poções. Volto depois, tá?",
    "Minhas galinhas fugiram de novo! Preciso correr atrás delas. Até!",
    "Vou tirar um cochilo rapidinho... tipo umas oito horas. Até amanhã!",
    "A horta tá pedindo água e eu tô ouvindo ela reclamar daqui. Fui!",
    "Hoje é dia de lavar a capa. Ela tá com cheiro de lobo molhado. Até mais!",
    "Combinei de trançar o cabelo da minha prima. Se eu atrasar ela me mata. Tchau!",
    "Tenho aula de dança na taverna. Não ri! Até depois!",
    "Meu estômago tá roncando mais alto que golem. Vou comer. Até!",
    "O ferreiro disse que minha espada fica pronta agora. Vou buscar! Até mais!",
    "Preciso costurar o buraco da minha bota antes que entre mais pedra. Fui!",
    "Tem festa na vila vizinha e eu prometi que ia. Me deseja sorte na dança!",
    "Minha mãe mandou eu arrumar o quarto. Sim, até guerreira arruma quarto. Tchau!",
    "Vou ver o pôr do sol do alto da colina. É sagrado pra mim. Até amanhã!",
    "Ai, deu a hora de dar comida pro gato da vizinha. Ele morde se eu atrasar! Fui!",
    "Prometi pro bardo que ia ouvir a música nova dele. Coitado, ninguém vai. Até!",
    "Vou colher as cenouras antes que os coelhos colham por mim. Tchau!",
    "Tô com sono, meus olhos tão fechando sozinhos. Boa noite, aventureiro!",
    "Tenho que devolver o livro da biblioteca do templo. Tá atrasado faz um mês... Fui!",
    "A Rosa me chamou pra provar uma poção nova. Se eu ficar verde, a culpa é dela! Até!",
    "Esqueci que hoje era meu dia de vigiar o poço da vila. Até mais!",
    "Vou lavar o lobo. Ele odeia banho, deseja-me sorte. Tchau!",
    "Minha tia chegou de viagem e trouxe doce. Prioridades, né? Até!",
    "Preciso afiar a espada. Tá cortando menos que colher. Volto depois!",
    "Vou ajudar as crianças da vila a fazer uma pipa. Prometi! Até mais!",
    "Hoje tem ensaio do coral do templo. Eu desafino, mas vou. Tchau!",
    "Tô toda suja de lama. Banho urgente! Até amanhã!",
    "Vou visitar meu pai no moinho. Faz tempo que não apareço lá. Até mais!",
    "Ah, esqueci a roupa no varal e tá vindo chuva! Fui correndo!",
    "Preciso pensar na vida olhando pro lago. Coisa séria. Até!",
    "Uma amiga vai casar e eu sou a madrinha! Preciso escolher o vestido. Tchau!",
    "Vou dormir cedo hoje que amanhã eu acordo com o galo. Boa noite!",
    "O mercador prometeu fita nova pro meu cabelo. Se eu demorar, ele vende! Até!",
    "Minha vizinha vai ter neném e pediu ajuda. Fui! Torce por ela!",
    "Vou estudar uns feitiços de cura. Um dia eu te salvo com eles! Até!",
    "Tô com a cabeça doendo de tanto monstro. Vou deitar um pouco. Até mais!",
    "Prometi limpar a casa da minha avó. Ela tem trinta vasos! Tchau!",
    "Vou pescar com meu irmão mais novo. Ele nunca pegou nada, hoje vai! Até!",
    "O sino do templo tocou. Hora da janta lá em casa! Até amanhã!",
    "Esqueci de alimentar minhas abelhas. Elas ficam bravas! Fui!",
    "Vou ajudar a consertar o telhado da taverna. Até depois!",
    "Tenho encontro marcado com... um pastel de carne. Não posso faltar! Tchau!",
    "Preciso escrever uma carta pra minha amiga da outra vila. Até mais!",
    "Hoje é aniversário da minha mãe! Vou fazer um bolo. Me deseja sorte!",
    "Vou levar flores pro túmulo do meu avô. Volto amanhã.",
    "Minhas pernas pediram arrego. Vou descansar. Até, parceiro!",
    "O guarda da vila pediu pra eu cobrir o turno dele. Até mais!",
    "Vou treinar sozinha no boneco da vila. Quero te surpreender! Tchau!",
    "Ai, já é tarde! Se eu chegar depois do sino, minha mãe fecha a porta. Fui!",
  ],
  cheio: [
    "Vou ali ver a grama crescer. É mais emocionante. Tchau.",
    "Preciso enxugar o gelo da cozinha. Urgente. Até.",
    "Vou contar as pedras do rio. Uma por uma. Fui.",
    "Tenho que ensinar o lobo a miar. Vai demorar. Tchau.",
    "Vou pentear as ovelhas da vila. Todas. Até nunca... brincadeira. Até.",
    "Lembrei que preciso pintar a lua. Fui.",
    "Vou ali discutir com uma galinha. Ela tá ganhando. Tchau.",
    "Preciso organizar minhas meias por cor. Prioridade total. Até.",
    "Vou ensinar peixe a nadar. Sumi.",
    "Tô indo vigiar a parede da minha casa. Vai que ela foge. Tchau.",
    "Vou procurar agulha no palheiro. Por diversão. Até.",
    "Preciso dar bom dia pras nuvens. Uma por uma. Fui.",
    "Vou fazer um curso de como ficar parada. Tchau.",
    "Minha samambaia tá carente. Vou conversar com ela. Até.",
    "Vou ali assistir a tinta secar. Dizem que o final é ótimo. Tchau.",
  ] },
  m: { normal: [
    "Cara, preciso sair. Tô com um problema em casa pra resolver. Depois a gente se fala.",
    "O capitão da guarda me chamou. Turno da noite. Até amanhã.",
    "Tenho que levar minha mãe no curandeiro. Volto quando der.",
    "Prometi ajudar o ferreiro na forja hoje. Até mais.",
    "Preciso consertar a cerca antes que os lobos entrem no pasto. Fui.",
    "Chega por hoje. Amanhã eu acordo cedo pra trabalhar no moinho. Valeu.",
    "Meu irmão se meteu em encrenca na taverna. Vou lá tirar ele. Até.",
    "Tenho que buscar minha esposa na casa da irmã dela. Até amanhã.",
    "A espada precisa de manutenção. Lâmina boa não se cuida sozinha. Até.",
    "Vou descansar. Guerreiro cansado é guerreiro morto. Até mais.",
    "O telhado lá de casa tá pingando. Preciso resolver antes da chuva. Valeu.",
    "Fiquei de cobrir o turno de vigia de um amigo. Até depois.",
    "Meu pai precisa de ajuda com a colheita. Família primeiro. Até.",
    "Tenho reunião com o conselho da vila. Coisa chata, mas preciso ir.",
    "Preciso levar o lobo no tratador. Ele tá mancando. Até mais.",
    "Bateu o cansaço. Vou dormir e amanhã eu volto mais forte.",
    "Recebi um recado urgente da família. Tenho que ir. Até.",
    "Prometi treinar o filho do vizinho na espada. Ele tá esperando. Até mais.",
    "Tenho que entregar umas peças de couro pro mercador antes de fechar.",
    "Vou visitar um velho companheiro de batalha. Ele não anda bem. Até amanhã.",
    "A lenha acabou lá em casa e a noite vai ser fria. Vou cortar. Até.",
    "Hoje é dia de pagar o imposto da vila. Melhor não atrasar. Até mais.",
    "Minha avó caiu no quintal. Nada grave, mas vou ver ela. Até.",
    "Preciso pensar umas coisas sozinho. Amanhã a gente caça de novo.",
    "O sino tocou. Lá em casa a janta não espera ninguém. Até.",
    "Vou ajudar a guarda a procurar uma criança perdida na floresta. Até depois.",
    "Tô com o ombro doendo do último golem. Vou cuidar disso. Valeu.",
    "Tenho que acordar antes do sol pra escoltar uma caravana. Boa noite.",
    "Combinei de jantar com a família da minha noiva. Não posso faltar.",
    "A cabra fugiu de novo. Não ri. Vou atrás dela. Até.",
    "Preciso arrumar a armadura. Tá com mais buraco que queijo. Até mais.",
    "Fiquei de ajudar a reconstruir a ponte do rio. Até amanhã.",
    "O ferreiro me deve uma lâmina e hoje é o dia. Vou cobrar. Até.",
    "Já deu por hoje. Bom trabalho, parceiro.",
    "Minha esposa fez sopa e mandou eu não demorar. Ordem é ordem. Até.",
    "Tenho que ir ao templo. Promessa antiga. Até mais.",
    "Vou dar uma olhada nos portões da vila. Ouvi barulho estranho ontem. Até.",
    "Preciso dormir. Amanhã tenho treino com os guardas novos.",
    "Vou levar comida pro meu tio que tá doente. Até depois.",
    "Tenho uma dívida pra acertar com um mercador. Coisa de homem honrado. Até.",
    "O vento tá virando. Vou recolher os animais antes da tempestade.",
    "Vou consertar o carrinho. Roda quebrada não leva carga. Até.",
    "Preciso afiar as ferramentas da fazenda. Amanhã é dia de colheita.",
    "Chamaram todo mundo pra uma reunião na praça. Tenho que ir. Até.",
    "Vou ver meu sobrinho que nasceu ontem. Até amanhã.",
    "Tô sem poção e sem paciência. Vou repor as duas. Até.",
    "Meu turno na mina começa agora. Até mais.",
    "Vou escrever pra minha irmã. Ela mora longe e não tem notícia minha faz tempo.",
    "Fiquei de ajudar a enterrar um velho amigo da vila. Hoje não dá mais.",
    "Hora de ir. Cuida bem da espada até amanhã.",
  ],
  cheio: [
    "Vou ali ver a grama crescer. Pelo menos ela tem objetivo. Até.",
    "Preciso enxugar o gelo da cozinha. Coisa séria. Tchau.",
    "Vou contar formiga. Mais divertido. Fui.",
    "Tenho que vigiar uma pedra. Vai que ela foge. Até.",
    "Vou ensinar meu lobo a ler. Ele aprende mais rápido que certas pessoas. Tchau.",
    "Lembrei que preciso dobrar o vento. Até.",
    "Vou ali bater papo com uma árvore. Ela escuta melhor. Fui.",
    "Preciso polir a lua. Tá meio fosca. Tchau.",
    "Vou fazer fila no ferreiro. Sozinho. De propósito. Até.",
    "Tenho encontro marcado com o meu travesseiro. Ele não reclama. Tchau.",
    "Vou ver se a água do rio ainda é molhada. Fui.",
    "Preciso dar nome pra todas as galinhas da vila. São quarenta. Até.",
    "Vou assistir a tinta secar. Dizem que tem reviravolta. Tchau.",
    "Fui catar pulga em lobo. Até.",
    "Vou ali conversar com o espantalho. Ele concorda comigo. Tchau.",
  ] },
};
AMIGA.desculpas = DESCULPAS_SAIR.f;
DARIO.desculpas = DESCULPAS_SAIR.m;
// IA nas conversas dos NPCs (André 2026-11-18: "desliga a IA ... fica lá no fundo registrado ... se liberar a conta free
// para geral, a gente usa"; "todo mundo igual"). Desligada: todos respondem pelo repertório pronto (regras + falas), sem
// botão de ativar chave. O sistema de IA continua no código (server/ia-amiga.js): ligada: true volta tudo como era.
// André 2026-11-19 ("pode deixar aberta a chave pra todos"): ligada de novo, aberta a todo jogador, só na Cecília e no Dario
// (a Geada não tem IA: fala pelas regras e na língua dela). Gemini primeiro, depois Groq; acabou o do dia, as regras e os botões.
export const IA_CONVERSA = { ligada: true, quem: ['cecilia', 'dario', 'lia'] }; // Lia Brasa (André 2026-11-21): igual ao Dario
// ---------- repertório único de conversa (André 2026-11-18: "a única coisa que tem que diferenciar é masculino de
// feminino ... conversar com a Cecília, sempre ela respondendo em feminino; com o Dário, sempre masculino") ----------
// Um repertório só para todos os NPCs. {feminino|masculino} escolhe pelo gênero de quem fala (shared/amiga.js vozAmiga).
// Junta todas as falas que já eram da Cecília e do Dário (nada some) e as novas tiradas das conversas do André com eles.
// A ronda das 9h lê as conversas do dia (registro) e acrescenta aqui o que faltou.
export const REPERTORIO = {
  assuntos: {
    oi: ['oi', 'oii', 'ola', 'e ai', 'eai', 'opa', 'bom dia', 'boa tarde', 'boa noite', 'salve', 'fala', 'E aí! Bom ver mensagem sua, tava parado demais.', 'Opa! Fala, aventureiro.', 'E aí, parceiro! Sumido, hein.', 'Opa! Acabei de voltar do treino.'],
    comoVai: ['como vai', 'como voce ta', 'como vc ta', 'como ce ta', 'tudo bem', 'td bem', 'tudo bom', 'como esta', 'beleza?', 'suave', 'de boa', 'Tô {ótima|ótimo}! A horta tá linda e eu tô {cheia|cheio} de energia.', 'Tudo certo por aqui! E você, matou muito lobo hoje?', 'Tô bem, só com fome. E aí, como tá sua aventura?', 'Tô bem! Treinei cedo e a horta tá firme.', 'Tudo certo. E você, derrubou muito lobo hoje?', 'Suave! E você, como tá o nível?'],
    elogio: ['linda', 'lindo', 'bonita', 'bonito', 'legal', 'gosto de voce', 'te adoro', 'melhor amiga', 'melhor amigo', 'incrivel', 'top', 'forte', 'brabo', 'braba', 'fofa', 'fofo', 'sinistra', 'sinistro', 'gata', 'gato', 'monstra', 'monstro', 'mito', 'Para com isso, assim eu fico sem graça.', 'Eu sei. Mas valeu mesmo assim!'],
    obrigado: ['obrigado', 'obrigada', 'valeu', 'vlw', 'brigado', 'agradeco', 'tmj', 'De nada! Amigo é pra isso.', 'Imagina, você faria o mesmo.', 'Tamo junto!'],
    piada: ['piada', 'conta uma', 'me faz rir', 'algo engracado', 'Por que o esqueleto não luta? Porque não tem estômago pra isso.'],
    tchau: ['tchau', 'falou', 'flw', 'ate mais', 'ate logo', 'fui', 'boa noite cecilia', 'boa noite dario', 'vou dormir', 'vou sair', 'vou off', 'vou deslogar', 'Vai lá! Não morre pra lobo, hein?', 'Falou! Me chama quando quiser.', 'Tchau! Vou voltar pra minha horta.', 'Falou, parceiro. Até a próxima caçada.'],
    // novos (conversas de 2026-11-17 e 18)
    fazendo: ['fazendo o que', 'fazendo oq', 'fazendo o q', 'ta fazendo', 'tá fazendo', 'faz o que', 'que ce ta fazendo', 'oq ce ta fazendo', 'oq vc ta fazendo', 'ocupada', 'ocupado', 'ta ai', 'ta on'],
    desabafo: ['cansado', 'cansada', 'trabalho', 'trampo', 'trabalhando', 'dia ruim', 'dia pesado', 'triste', 'estressado', 'estressada', 'exausto', 'exausta', 'dor de cabeca', 'sono', 'com sono', 'chateado', 'chateada'],
    carinho: ['te amo', 'saudade', 'saudades', 'senti sua falta', 'gosto muito de voce', 'gosto mt de vc', 'minha amiga', 'meu amigo', 'casa comigo'],
    // André 2026-11-21 ("pedi pra eles fazerem o barquinho"): faz de verdade ou diz o que falta (shared/amiga.js barcoPedidoAmiga)
    barco: ['barco', 'barquinho', 'canoa', 'bote', 'jangada'],
    // André 2026-11-21: "me ajuda no grind, caçar ou matar mobs" é entrar na pt
    time: ['matar mob', 'matar mobs', 'matar uns mobs', 'farmar mob', 'farmar mobs', 'me ajuda no grind', 'ajuda no grind', 'bora grindar', 'grindar'],
  },
  falas: {
    oi: ['Oii! Tava pensando em você agora mesmo, sério.', 'Ei! Que bom que mandou mensagem, tava {entediada|parado demais}.', 'Opa! Fala, aventureiro!', 'Aeee, apareceu! Tudo certo por aí?', 'Oi oi! Tava aqui arrancando mato da horta.', 'Olha só quem lembrou de mim, hehe.', 'Fala! Tava afiando a espada aqui.', 'Salve! Tudo tranquilo por aí?', 'E aí! Sumido, hein.', 'Opa! Acabei de voltar do farm.', 'Eae! Bora upar hoje?'],
    comoVai: ['Tô {ótima|ótimo}! {Cheia|Cheio} de energia.', 'Tudo certo por aqui! E você, farmou muito mob hoje?', 'Bem! Meio {suja|sujo} de terra, mas {feliz|inteiro}.', 'De boa! Um lobo quase me pegou cedo, mas tô {inteira|inteiro}.', 'Tô bem, só com fome. E aí, como tá o grind?', 'Melhor agora que você apareceu, hehe.', 'Tranquilo. Só a espada que tá pedindo briga.', 'Suave! E você, upou quanto hoje?', 'Tô bem! Treinei cedo e tô no pique.'],
    elogio: ['Para, assim eu fico {vermelha|sem graça}!', 'Hehe, você também é {demais|brabo}!', 'Eu sei, eu sei. Mas {obrigada|valeu} mesmo assim!', 'Ai, para! Mas pode continuar, hehe.', 'Kkk só porque tô com a build no talo.', 'Lenda é você, que não para de upar.', 'Hehe, tô ficando {mal-acostumada|mal-acostumado} com tanto elogio.'],
    obrigado: ['De nada! {Amiga|Parceiro} é pra isso.', 'Imagina! Você faria o mesmo por mim.', 'Que nada! Tamo junto.', 'Disponha, sempre!', 'Tmj!'],
    piada: ['Sabe por que o lobo não joga cartas? Porque sempre tem um lobo na manga... tá, essa foi ruim.', 'Minha cenoura falou que me ama. Ela é bem raiz!', 'Por que o esqueleto não briga? Porque ele não tem estômago pra isso!', 'Sabe por que o lobo perdeu o duelo? Faltou dente pra tanta coragem... tá, essa foi fraca.', 'Minha batata me desafiou. Descasquei ela na hora.', 'Sabe qual o mob mais educado? O que dropa obrigado.'],
    naoEntendi: ['Hmm, não peguei. Fala de outro jeito?', 'Kkk boiei total. Explica de novo?', 'Haha, sério? Conta mais!', 'Hmm, saquei mais ou menos. Mas bora farmar que aí eu entendo, kkk', 'Kkk não peguei essa. Quer farmar, pescar ou só bater papo?', 'Tô meio {distraída|distraído} aqui, repete pra mim?', 'Isso foi charada? Explica aí.', 'Haha, entendi nada, mas tô contigo.', 'Repete aí, tava amolando a espada.', 'Hmm, não entendi direito. Fala de outro jeito?', 'Hã? Tô aqui regando a horta, me explica melhor!', 'Hehe, você tá falando enigma? Me explica!', 'Hmm, faz sentido... acho. Mas me chama pra caçar que eu entendo na hora!', 'Kkk não peguei essa. Quer caçar, pescar ou só bater papo?', 'Tô meio {distraída|distraído} com a horta, repete pra mim?', 'Hmm, não entendi. Fala de outro jeito?', 'Hã? Tava {concentrada|concentrado} na horta, me explica melhor.', 'Hmm, saquei mais ou menos. Bora caçar que eu entendo melhor!'],
    tchau: ['Tchau! Me chama quando quiser.', 'Até mais! Cuidado por aí.', 'Falou! Vou voltar pra minha horta.', 'Vai lá! Não morre pra mob, hein?', 'Beijo! Amanhã tem mais.', 'Vai firme! Qualquer coisa me chama.', 'Falou! Até a próxima DG.', 'Flw! Descansa aí.'],
    // {agora}: o que ela está fazendo de verdade agora (shared/amiga.js)
    fazendo: ['Tô {agora}. E você?', 'Agora? {Agora}, kkk. Por quê, bora fazer algo?', '{Agora}. Tava precisando de uma pausa, aliás.', 'Nada demais, {agora}. Tá precisando de algo?'],
    // André 2026-11-21 (bots sinceros): pediu algo do jogo que o chat não faz e a IA ia prometer; o jogo troca por isto
    naoConsigo: ['Isso eu não consigo fazer por aqui, foi mal. Pelo chat eu topo pt, ir até você, farmar, pescar, minerar, lenha ou fazer o barquinho.', 'Vou ser {sincera|sincero}: isso eu não sei fazer, não. Se quiser, bora farmar, pescar ou minerar junto.', 'Não rola, isso não dá pra eu fazer. Não vou te enrolar dizendo que tô fazendo.', 'Essa eu não consigo, mano. Me chama pra pt, pescar, minerar ou cortar lenha que aí eu vou de verdade.'],
    risada: ['Kkkkk', 'Kkk tô rindo aqui', 'Hahaha para', 'Kkkk você não existe', 'Kkk eu sabia que ia rir disso', 'Rsrs'],
    desabafo: ['Poxa... descansa um pouco, sério. O grind espera.', 'Eita, dia puxado? Respira, toma uma água.', 'Que chato isso. Quer falar sobre?', 'Aff, entendo. Se quiser, a gente só farma de boa pra relaxar.', 'Força aí! Amanhã é outro dia.', 'Vixe. Tira essa bunda da cadeira um pouco, kkk, e descansa.'],
    carinho: ['Ownt, também gosto muito de você!', 'Para, assim eu fico {boba|bobo}, kkk', 'Também senti sua falta! Sumiu, hein.', 'Hehe, você é {o meu duo favorito|meu parceiro favorito}.', 'Ai ai, você não presta, kkk. Mas também gosto de você.'],
  },
};
// Dá o repertório para todos os NPCs que conversam (a Cecília, o Dario e os aventureiros, que herdam deles).
for (const D of AMIGOS_VIRTUAIS) {
  for (const [k, l] of Object.entries(REPERTORIO.assuntos)) D.chat.assuntos[k] = [...new Set([...(D.chat.assuntos[k] || []), ...l])];
  for (const [k, l] of Object.entries(REPERTORIO.falas)) D.chat.falas[k] = l;
}

// ---------- Conversa por opções (André 2026-11-19: "sem IA... trabalhar com botões") ----------
// A janela de conversa com a Cecília, o Dario e os aventureiros mostra botões em vez de digitar. Abre de perto (botão de
// ação) ou, no time, tocando no nome dele no painel do time (de qualquer lugar). O servidor monta as opções que fazem
// sentido agora (shared/amiga.js opcoesAmiga) e responde com o repertório de sempre, no gênero de cada um ({f|m}).
// Cada opção: t = o que o jogador fala (vira mensagem dele no registro do dia), a = o assunto do repertório, acao = a
// ação da conversa de perto (conversaAmiga), ordem = ordem no time, menu = abre outro menu, app = o app faz sozinho.
// quando: noTime | foraTime | atividade | pedido | caçando (só aparece assim).
export const DIALOGO = {
  menus: {
    inicio: ['comoVai', 'fazendo', 'piada', 'desabafo', 'elogio', 'obrigado', 'comandos', 'timeMenu', 'equip', 'tchau'],
    comandos: ['time', 'vir', 'seguir', 'cacar', 'pescar', 'minerar', 'lenha', 'parar', 'voltar', 'ajuda', 'dar', 'troca', 'barco', 'ondeUpar', 'missao', 'inicio'],
    timeMenu: ['foco', 'atras', 'recua', 'vir', 'seguir', 'pescar', 'barco', 'parar', 'livre', 'sairTime', 'inicio'],
  },
  opcoes: {
    comoVai: { t: 'E aí, tudo bem?', a: 'comoVai' },
    fazendo: { t: 'O que tá fazendo?', a: 'fazendo' },
    piada: { t: 'Conta uma piada', a: 'piada' },
    desabafo: { t: 'Dia puxado hoje...', a: 'desabafo' },
    elogio: { t: 'Você é demais!', a: 'elogio' },
    obrigado: { t: 'Valeu pela ajuda!', a: 'obrigado' },
    comandos: { t: 'Bora fazer algo?', menu: 'comandos', quando: 'foraTime' },
    timeMenu: { t: 'Ordens pro time', menu: 'timeMenu', quando: 'noTime', calado: true },
    equip: { t: 'Ver equipamento', app: 'equip', calado: true },
    tchau: { t: 'Tchau!', acao: 'tchau', fecha: true },
    time: { t: 'Entra no meu time?', acao: 'time', quando: 'foraTime' },
    vir: { t: 'Vem cá!', a: 'vir' },
    seguir: { t: 'Me leva pra caçar', app: 'seguir' },
    cacar: { t: 'Vai caçar sozinh{a|o}', a: 'cacar', quando: 'foraTime' },
    pescar: { t: 'Bora pescar?', a: 'pescar' },
    minerar: { t: 'Bora minerar?', a: 'minerar' },
    lenha: { t: 'Bora cortar lenha?', a: 'lenha' },
    parar: { t: 'Para o que tá fazendo', a: 'pararAtividade', quando: 'atividade' },
    voltar: { t: 'Volta pra vila', a: 'voltar', quando: 'caçando' },
    ajuda: { t: 'Precisa de algo?', acao: 'ajuda', quando: 'semPedido' },
    dar: { t: 'Toma o que você pediu', acao: 'dar', quando: 'pedido' },
    troca: { t: 'Bora trocar itens?', acao: 'troca' },
    barco: { t: 'Faz um barquinho?', a: 'barco' }, // André 2026-11-21: faz de verdade ou diz o que falta
    ondeUpar: { t: 'Onde eu upo?', a: 'ondeUpar' },
    missao: { t: 'Qual minha missão?', a: 'missao' },
    foco: { t: 'Foca no meu alvo!', ordem: 'foco' },
    atras: { t: 'Fica atrás, só ataca comigo', ordem: 'atras' },
    recua: { t: 'Recua! Vem pra perto', ordem: 'recua' },
    livre: { t: 'Luta do seu jeito', ordem: 'livre' },
    sairTime: { t: 'Pode sair do time', acao: 'sair' },
    inicio: { t: '◂ Voltar', menu: 'inicio', calado: true },
  },
  // o que ele(a) responde ao abrir um menu e às ordens do time ({f|m}: feminino|masculino de quem fala)
  falas: {
    comandos: ['Bora! O que você quer fazer?', 'Partiu! Escolhe aí.', 'Tô {pronta|pronto}. Manda.', 'Fala, o que a gente faz?'],
    foco: ['Deixa comigo, vou no seu alvo!', 'Fechado, foco no mesmo bicho.', 'Tô vendo ele. Vou junto!'],
    atras: ['Beleza, fico atrás. Ataca que eu entro.', 'Fico na sua cola. Você puxa, eu bato.', 'Ok, só entro quando você entrar.'],
    recua: ['Recuando! Tô indo pra perto de você.', 'Tá, saindo da briga!', 'Voltando! Cuidado aí.'],
    livre: ['Do meu jeito? Adoro, kkk.', 'Pode deixar, eu me viro.', 'Solta a coleira, kkk. Bora!'],
    longe: ['Tô longe, mas tô ouvindo! Fala.', 'Oi! Tô do outro lado do mapa, mas manda.'],
  },
  ordemDura: 90, // s que a ordem do time vale (foco, atrás, recua); "livre" desfaz
};

// ---------- Fala sozinho (André 2026-11-19: "um lance quase que de NPC natural") ----------
// Sem IA, quem puxa assunto são estas falas prontas, reagindo ao que acontece de verdade (shared/amiga.js reagirAmiga).
// No time, a fala vai para o chat do time; fora dele, só os grandes momentos vão para o privado (subiu, caiu, voltou).
// cada: s mínimos entre duas falas do mesmo tipo; entre: s mínimos entre duas falas quaisquer; {nome} = o jogador,
// {nv} = nível, {lugar} = campo. Sem repetir as últimas (ULTIMA em amiga.js).
// Comandos rápidos do time (André 2026-11-19: "no combate vai ser praticamente impossível chegar perto ... eu clico ali no
// time rapidinho e aperto o botão"): tocar no nome de quem está no time abre estes 4 botões. Valem igual para jogador e
// NPC: o jogador recebe o aviso na tela e no chat do time; a Cecília e o Dario obedecem pelo código. Só 4 para começar
// ("Espera aqui" e "Me segue" o André pediu; os outros dois a gente filtra jogando).
export const COMANDOS_TIME = {
  lista: [
    { id: 'espera', t: 'Espera aqui', icone: 'barreira' },
    { id: 'segue', t: 'Me segue', icone: 'disparada' },
    { id: 'ataca', t: 'Ataca meu alvo', icone: 'it_espada' },
    { id: 'recua', t: 'Recua', icone: 'desfazer' },
  ],
  dura: { espera: 300, ataca: 60, recua: 20 }, // s que a ordem vale no NPC ("Me segue" desfaz as outras)
  entre: 1.5, // s entre dois comandos de quem manda
  alvo: 10, // s: "Ataca meu alvo" vale para o monstro que ele bateu até aqui
  pedido: { espera: '{nome}, espera aqui!', segue: '{nome}, me segue!', ataca: '{nome}, ataca meu alvo!', recua: '{nome}, recua!' }, // a fala de quem mandou, no chat do time
  falas: {
    espera: ['Tá, fico aqui.', 'Beleza, espero aqui.', 'Daqui eu não saio.', 'Fico de olho por aqui.'],
    segue: ['Tô indo!', 'Atrás de você!', 'Bora, tô colad{a|o}.', 'Já vou!'],
    ataca: ['Esse aí? Deixa comigo!', 'Pra cima dele!', 'Foco nele!', 'Vou nele!'],
    recua: ['Recuando!', 'Tá, saindo da briga!', 'Pulei fora!', 'Voltei pra trás!'],
    semAlvo: ['Qual? Bate num primeiro que eu vou junto.', 'Não vi seu alvo. Bate nele que eu vou.'],
    fora: ['Ué, eu nem tô no seu time!'],
  },
};
export const REACOES = {
  entre: 40,
  sozinha: { chanceVoltou: 0.2, global: 420 }, // André 2026-11-22: no login cada NPC amigo tem 20% de chance própria de cumprimentar (André: com 4, ~80% de receber 1 msg); e 7 min entre falas por conta própria (voltou, puxar assunto, chamar) de todos os NPCs juntos
  cada: { subiu: 5, caiu: 30, voltou: 3600, euSubi: 5, vidaBaixa: 60, curou: 90, geada: 180, noite: 1800, dia: 1800, chefe: 120, quieto: 600, venceu: 120 },
  falas: {
    subiu: ['Nível {nv}! Boa, {nome}! Tá ficando brabo, hein.', 'Upou! Nível {nv}, que orgulho, kkk.', 'Eita, {nv} já? Daqui a pouco você me carrega.', 'Parabéns pelo {nv}! Bora comemorar matando mais mob.'],
    caiu: ['{nome}! Levanta, levanta! Que mob safado.', 'Aff, caiu? Relaxa, acontece com todo mundo.', 'Ih, foi feio. Volta que eu te cubro.', 'Não acredito, kkk. Bora de novo, agora com calma.'],
    voltou: ['Olha quem apareceu! Saudade, {nome}.', 'Eee, {nome} on! Bora jogar?', 'Até que enfim! Tava {entediada|parado} aqui.', 'Voltou! Me conta, o que vamos fazer hoje?'],
    euSubi: ['Subi pro {nv}! Já tô sentindo a diferença.', 'Nível {nv}, finalmente! Valeu pela ajuda.', 'Upei! {nv}! Kkk, agora ninguém me segura.'],
    vidaBaixa: ['{nome}, sua vida tá baixa! Toma poção!', 'Cuidado, você tá quase caindo!', 'Recua um pouco, deixa comigo!'],
    curou: ['Ufa, essa foi por pouco.', 'Tô de volta! Me curei.', 'Poção na veia, kkk. Bora!'],
    geada: ['Geada por perto, {nome}. Olho aberto.', 'Tô vendo gente da Geada ali. Não vacila.', 'Cheiro de gelo... a Geada tá rondando.'],
    noite: ['Escureceu. De noite os mobs ficam mais chatos, hein.', 'Já é noite? Passou rápido hoje.', 'Noite chegando. Bora pra perto da fogueira depois.'],
    dia: ['Amanheceu! Bora aproveitar o dia.', 'Bom dia! Dormiu bem ou virou a noite farmando?'],
    chefe: ['Chefe! Fica junto que esse aí bate forte.', 'Esse é grandão. Bora com calma.', 'Opa, boss! Não sai de perto.'],
    quieto: ['Tá quieto, hein. Tudo certo aí?', 'Esse campo tá rendendo, ou bora trocar?', 'Kkk, a gente tá parecendo máquina de farmar.', 'Lembra de reparar o equipamento depois.'],
    venceu: ['Kkk, passamos o rodo!', 'Mais um pro saco! Boa, time.', 'Essa foi limpa. Gostei!'],
  },
};

// Quantos aventureiros andam no mundo agora (André 2026-11-11: o ping foi a 29 mil com os 20; "diminui pra 4 e vai
// aumentando aos poucos"). A lista inteira continua acima; para aumentar é só pôr mais ids aqui (null = todos os 20).
// André 2026-11-12: "reduz para 2 de volta, Dário e Cecília só... só deixa eles independentes quando eu estiver offline"
// (picos de atraso). Nenhum aventureiro no mundo com gente jogando; eles evoluem só no tempo em que a sala fica vazia
// (xpOfflineNpc em shared/amiga.js, chamado pelo servidor ao abrir a sala). Antes: ['lia', 'tome', 'ravi', 'bia'].
export const NPCS_NO_MUNDO = { aventureiros: [] };
export const npcNoMundo = (d) => !AVENTUREIROS.includes(d) || NPCS_NO_MUNDO.aventureiros == null || NPCS_NO_MUNDO.aventureiros.includes(d.id);

// ---------- Chama x Geada (André 2026-11-18, fase 1; plano: https://claude.ai/artifact/53pVbmJ3U39wpzRxQcXubf) ----------
// Duas raças rivais. A mesma raça não se ataca (só duelo); a outra raça está sempre em guerra fora da zona segura.
// Fase 1: todo jogador é da Chama (a escolha da raça no criador é a fase 3); a Geada são três NPCs (Kira, Rufo e Lis),
// sem IA paga: falas montadas por peças (FALAS_GUERRA), com memória de cada pessoa. A Cecília continua a única com IA.
// Ninguém luta até o Nv `tregua` (Trégua). Zona segura: toda vila, `totem` m em volta de cada totem e todo campo de caça
// até o Nv `campoAte` (André 2026-11-18: "todas as cidades, todos os totens com raio, e todos os spots até nível 30").
// Morrer na guerra só desgasta o equipamento (não perde XP). Matar não dá nada (Honra e Infâmia é a fase 2).
// cor: o nome em cima da cabeça; capa: as cores da capa (fora, dentro, friso). casa: onde mora quem é da raça (NPCs).
// lingua (André 2026-11-18, "igual no ArcheAge"): no chat Local e no balão, a fala da outra raça chega embaralhada nas
// sílabas da língua de quem falou; a mesma raça lê normal. A mesma palavra vira sempre a mesma (dá para "aprender").
export const RACAS = {
  chama: { nome: 'Chama', cor: 'ff9a3c', capa: { fora: 'b8321e', dentro: '5a140c', friso: 'f0a030' },
    lingua: ['ka', 'ra', 'sha', 'zul', 'ash', 'ir', 'tah', 'mar', 'khe', 'an', 'dur', 'sol', 'ru', 'hai', 'or', 'ves'] },
  // capa (André 2026-11-18: a azul-clara "parecia asa de anjo"): azul-marinho quase preto com borda azul-gelo
  geada: { nome: 'Geada', cor: '8fd0ff', capa: { fora: '1c2a4a', dentro: '0e1424', friso: '6fa8d8' }, casa: { nome: 'Juncal', x: 546, z: 43, r: 12 },
    lingua: ['skä', 'vyr', 'nö', 'fjel', 'kar', 'eld', 'rün', 'hel', 'vi', 'sar', 'ith', 'kja', 'ul', 'ys', 'dra', 'ost'] },
};
export const RACA_PADRAO = 'chama';
// recheca: s entre as conferências de quem pode lutar. ve: m que o NPC enxerga para decidir. persegue: m que ele corre
// atrás de quem fugiu (conta de onde a briga começou). poupa: s sem atacar de novo quem ele acabou de derrubar
// (nada de ficar matando na volta do totem). marca: s em que um golpe da outra raça faz a morte ser "de guerra".
// ouvir: m em volta de quem fala que ouve a fala. falaEntre: s entre duas falas do mesmo NPC. avistar: s antes de comentar
// de novo a mesma pessoa. desisteVida: vida (0 a 1) em que ele larga a briga e foge. foge: s correndo para casa.
// aviso: s mínimos entre dois avisos de "zona de guerra"/"zona segura" para o mesmo jogador.
// Entrada protegida (André 2026-12-05: "enquanto a tela estava carregando eu escutei os mobs me matando"): do momento que
// a conta entra na sala até o app avisar que a tela abriu ('entrei'), o herói fica fora da luta: monstro não persegue,
// ninguém fere, a guerra não pega. Acaba no aviso do app, em qualquer ação (golpe, andar, coletar...) ou em max segundos.
export const ENTRADA_SEGURA = { ligada: true, max: 90, andar: 0.15, longe: 4 };
export const GUERRA = { radar: { mostra: 300, recarga: 1800, presente: 3 }, // Pó de rastreio (ITENS.rastreio): 5 min no mapa, 30 min de recarga, 3 de presente para a conta de teste do André
  tregua: 30, totem: 5, campoAte: 0, campoFolga: 6, vilaFolga: 4, recheca: 0.5, ve: 40, persegue: 60, poupa: 0, marca: 15,
  ouvir: 26, falaEntre: 6, avistar: 120, desisteVida: 0.25, foge: 20, aviso: 20, lembrar: 30,
  // chat (André 2026-11-18): responder no Local (s de espera), conversa entre dois da mesma raça (a cada s, a até m, com
  // alguém de verdade perto), feito grande no Geral (no máximo um a cada s)
  resposta: [1.5, 3], dupla: [180, 360], duplaPerto: 10, feito: 600,
  semPontoQueda: 15, // voltou da queda longe de onde caiu: por s não fere a outra raça (Presidente 2026-11-19)
  // Regras novas do André (2026-11-21, "conflito no mapa"; mapa das zonas: /mnt/project-files/guerra-zonas/):
  // - André 2026-11-22 (tarde): totem 25 → 5 m e mercador 12 → 8 m (o carrinho cabe e carrega a até carrinho.carregar 8 m) ("25 metros é praticamente a vila toda"; o totem é só pra não
  //   renascer apanhando). Cais fica 30 m ("vai ter que ser um pouco maior porque o mercante é gigante")
  // - André 2026-11-22: vila deixou de ser zona segura (vilaFolga ficou sem uso). Seguro: nos totens (totem m), no terreno
  //   do próprio jogador, em volta
  //   de cada mercador de pack (mercador m: uns 3 ou 4 carrinhos abastecendo) e de cada cais de embarque (cais m: o navio
  //   mercante carrega e descarrega). Campo de caça não é mais seguro (campoAte 0); o mar aberto é combate.
  // - agro: m em que o bot ataca a outra raça; alerta: m em que o jogador é avisado (no máximo um aviso por pessoa a cada
  //   alertaEntre s). protecao: s protegido depois de levantar da queda (atacar alguém da outra raça acaba com ela).
  // - poupaFraco false: sem limite de diferença de nível (a honra não poupa mais ninguém); poupa 0: sem trégua depois de
  //   derrubar (quem fica ali é caçado; para escapar, foge).
  // - vidaFoge: com menos que isso de vida o bot olha o inimigo: com menos vida (proporção) que ele, tenta terminar; com
  //   mais que inimigoFoge, foge; entre os dois, continua.
  // - montaria: s sem poder montar depois de bater ou apanhar de alguém da outra raça; apanhar montado derruba do lobo.
  agro: 25, alerta: 25, alertaEntre: 30, protecao: 0, // protecao 0 (André 2026-11-22: "quero tirar a proteção de 2 minutos... renasce no totem ou vila, saiu já pode ser atacado")
  poupaFraco: false, vidaFoge: 0.3, inimigoFoge: 0.4, montaria: 10,
  mercador: 8, cais: 30,
  // emboscada (André 2026-11-21): viagem com pack (costas, carrinho ou navio) fora da zona segura tem chance de cair numa
  // emboscada da outra raça, no máximo uma a cada entre s por jogador, depois de atraso s de viagem. Vêm quantos bots
  // (de longe m; no navio sobem a bordo). Batem no carrinho/navio (golpe por golpeEntre s); quebrou, os packs caem e
  // eles pegam e fogem para casa. Matar o dono não basta: se ele recupera os packs e chega na zona segura, nada se perde.
  // saque: s para tirar um pack do porão do navio avariado. dura: s até eles desistirem. roubado: bônus de quem entrega
  // pack roubado da outra raça.
  // ligada false (André 2026-12-01, remoção aprovada: "remover as emboscadas"): ninguém aparece do nada perto de quem leva
  // pack; o roubo fica pelo mundo (encontro de verdade). O código fica (nada some): true volta como era.
  emboscada: { ligada: false, chance: 0.22, entre: 1800, atraso: [20, 90], quantos: [2, 3], longe: 35, golpe: 40, golpeEntre: 0.9, saque: 3, dura: 300 },
  roubado: 0.25,
  // ronda (André 2026-11-21: "eu tô lá grindando no mapa e encontrar eles"): a cada entre s (sorteado) um grupo de até
  // quantos bots de cada raça (os com jeito de guerra) sai de casa e passa pelos pontos da rota da raça, parando
  // parada s em cada um (é ali que dá para topar com eles). Continente norte por enquanto; ilha e sul quando tiver mais NPC.
  // ligada false (André 2026-12-01, remoção aprovada: "tira essa ronda, tira completamente... deve estar até atrapalhando eles
  // a farmarem"): nenhum grupo sai em ronda. As rotas ficam (a função "Farmar recurso: Fragmento de Alma" anda por elas).
  ronda: { ligada: false, entre: [1800, 3600], quantos: 3, parada: 45, dura: 1500,
    rotas: {
      geada: [[546, 43], [505, 175], [330, 300], [212, 292], [206, 134], [104, -30], [135, -255], [440, -215], [508, -126], [546, 43]],
      chama: [[-6, 1], [104, -30], [206, 134], [330, 300], [505, 175], [690, -60], [440, -215], [135, -255], [-6, 1]],
    } } };
// Zona segura da área inicial (André 2026-12-02: "toda essa área dentro do retângulo vai ser safe... no rio já é zona de
// combate, no rio do lado esquerdo e no rio do lado direito. E o mar também já começa o combate"): o miolo do Continente
// de Vael entre o Rio Claro (oeste) e o Rio dos Juncos (leste), da cordilheira do norte até a costa sul (Clareira, Pouso
// da Serra, Porto de Vael, Rio Claro e o Juncal ficam dentro). Ali ninguém ataca ninguém da outra raça: jogador, recruta,
// líder bot, todos iguais (GUERRA via zonaSeguraGuerra). O rio (margem m do meio do leito para cada lado) e o mar (fora
// da terra do continente) são combate. ligada false: volta como era (só totem, terreno, mercador e cais).
// borda: a linha do mapa (minimapa.gd) sai de zonaInicialBorda(), passo m por ponto.
export const ZONA_INICIAL = { ligada: true, nome: 'Área inicial', rios: ['rio_claro', 'rio_juncos'], margem: 9, terra: 'vael', passo: 8 };
// x do rio em cada z (de 1 em 1 m): o oeste guarda o ponto mais a leste da curva; o leste, o mais a oeste
let zonaIniTab = null;
function tabelaZonaInicial() {
  if (zonaIniTab) return zonaIniTab;
  const lado = (id, oeste) => {
    const R = RIOS_MUNDO.find((r) => r.id === id), C = R?.curva || [];
    if (C.length < 2) return null;
    let z0 = Infinity, z1 = -Infinity; for (const p of C) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    z0 = Math.floor(z0); z1 = Math.ceil(z1);
    const xs = new Float32Array(z1 - z0 + 1).fill(NaN);
    for (let i = 1; i < C.length; i++) {
      const [ax, az] = C[i - 1], [bx, bz] = C[i], lo = Math.ceil(Math.min(az, bz)), hi = Math.floor(Math.max(az, bz));
      for (let z = lo; z <= hi; z++) {
        const t = bz === az ? 0 : (z - az) / (bz - az), x = ax + (bx - ax) * t, k = z - z0;
        if (Number.isNaN(xs[k]) || (oeste ? x > xs[k] : x < xs[k])) xs[k] = x;
      }
    }
    for (let k = 1; k < xs.length; k++) if (Number.isNaN(xs[k])) xs[k] = xs[k - 1];
    return { z0, z1, xs, em: (z) => xs[Math.max(0, Math.min(xs.length - 1, Math.round(z) - z0))] };
  };
  const [o, l] = ZONA_INICIAL.rios;
  return (zonaIniTab = { oeste: lado(o, true), leste: lado(l, false) });
}
// (x, z) está na zona segura da área inicial?
export function naZonaInicial(x, z) {
  if (!ZONA_INICIAL.ligada) return false;
  const T = tabelaZonaInicial(); if (!T.oeste || !T.leste) return false;
  const m = ZONA_INICIAL.margem;
  if (x <= T.oeste.em(z) + m || x >= T.leste.em(z) - m) return false;
  const G = gradeDoMundo(), t = G ? terraEm(G, x, z) : null;
  return !!t && t.id === ZONA_INICIAL.terra && alturaMundo(G, x, z) > MUNDO_MAR_ZONA;
}
const MUNDO_MAR_ZONA = -0.9; // abaixo disso já é água do mar (mesmo corte do andavelMundo)
// a borda da zona para desenhar no mapa: lista de [x, z] (lado oeste descendo, costa, lado leste subindo)
export function zonaInicialBorda() {
  if (!ZONA_INICIAL.ligada) return [];
  const T = tabelaZonaInicial(); if (!T.oeste || !T.leste) return [];
  const P = ZONA_INICIAL.passo, m = ZONA_INICIAL.margem, G = gradeDoMundo(), z0 = Math.max(T.oeste.z0, T.leste.z0);
  const oe = [], le = [];
  let z1 = z0;
  for (let z = z0; ; z += P) {
    const xo = T.oeste.em(z) + m, xl = T.leste.em(z) - m;
    const terraO = G && terraEm(G, xo, z) && alturaMundo(G, xo, z) > MUNDO_MAR_ZONA, terraL = G && terraEm(G, xl, z) && alturaMundo(G, xl, z) > MUNDO_MAR_ZONA;
    if (!terraO && !terraL && z > z0 + 100) break;
    if (terraO) oe.push([+xo.toFixed(1), z]);
    if (terraL) le.push([+xl.toFixed(1), z]);
    z1 = z; if (z > z0 + 1200) break;
  }
  // a costa: de oeste a leste, o último ponto de terra de cada coluna
  const costa = [];
  const xa = oe.length ? oe[oe.length - 1][0] : T.oeste.em(z1), xb = le.length ? le[le.length - 1][0] : T.leste.em(z1);
  for (let x = xa; x <= xb; x += P) {
    let ult = null; for (let z = z1 - 200; z < z1 + 400; z += 2) { if (G && terraEm(G, x, z)?.id === ZONA_INICIAL.terra && alturaMundo(G, x, z) > MUNDO_MAR_ZONA) ult = z; else if (ult != null) break; }
    if (ult != null) costa.push([+x.toFixed(1), ult]);
  }
  return [...oe, ...costa, ...le.reverse()];
}
// Patente de Guerra (André 2026-11-26, "igual Call of Duty / Free Fire"; shared/patente.js): cada abate da outra raça
// no mundo (não na Arena) conta no mês. abates[i] = quantos no mês para chegar à patente i (0 = Recruta). O anel da tela
// enche de 0 a 100% até a próxima. No dia 1º (hora de Brasília) todo mundo volta a Recruta e ganha o prêmio da patente
// que alcançou; o título da MAIOR patente que já pegou fica para sempre (TITULOS pat1..pat7, sem bônus: patente não dá
// força). Contra farm: a mesma pessoa só conta de novo depois de repete s; quem é fraco+ níveis mais fraco não conta.
// O clã que mais abateu no mês ganha um Lendário (PATENTE.cla, sorteado) no Baú do Clã. Bots iguais: o prêmio deles vai para o baú do clã.
export const PATENTE = {
  nomes: ['Recruta', 'Soldado', 'Cabo', 'Sargento', 'Tenente', 'Capitão', 'Comandante', 'Lenda'],
  abates: [0, 5, 15, 30, 50, 80, 120, 180],
  // premio[i]: o que a patente i dá no fim do mês; k lista = sorteia um por unidade (runa para arma ou selo para armadura)
  premio: [null, [{ k: 'pocao', n: 5 }], [{ k: ['runa_rara', 'selo_raro'], n: 1 }], [{ k: ['runa_rara', 'selo_raro'], n: 2 }],
    [{ k: ['runa_epica', 'selo_epico'], n: 1 }], [{ k: ['runa_epica', 'selo_epico'], n: 2 }], [{ k: ['runa_lendaria', 'selo_lendario'], n: 1 }],
    [{ k: ['runa_mitica', 'selo_mitico'], n: 1 }]],
  cla: ['runa_lendaria', 'selo_lendario'],
  repete: 600, fraco: 10, guarda: 60, passo: 30,
  // morrer para a outra raça fora da Arena (André 2026-11-26): tira perde (5%) do anel da patente, mas nunca desce de
  // patente (para em 0%); a mesma pessoa só tira de novo depois de repete s. Na Lenda não tira (o anel já está cheio).
  perde: 0.05,
};
// patente pelos abates do mês e quanto falta para a próxima (0..1; 1 na última)
// a = pontos do mês (abates menos o que as mortes tiraram; pode ter fração, ver pontosGuerra)
export function patenteDe(a) {
  const L = PATENTE.abates, v = Math.max(0, +a || 0); let i = 0; while (i + 1 < L.length && v + 1e-9 >= L[i + 1]) i++;
  return { i, pct: i + 1 < L.length ? Math.max(0, Math.min(1, (v - L[i]) / (L[i + 1] - L[i]))) : 1 };
}
// pontos do mês de prog.gu: abates (a) menos o que as mortes tiraram (p)
export const pontosGuerra = (G) => Math.max(0, (G?.a | 0) - (+G?.p || 0));
// o mês da guerra na hora de Brasília: 'AAAA-MM'
export const mesGuerra = (ms = Date.now()) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 7);
// Os três da Geada (fase 1, aprovados pelo André 2026-11-18; fotos em /mnt/project-files/racas-rivais/). Iguais aos
// aventureiros por dentro (caçam, vendem, consertam, sobem de nível), moram no Juncal (casa da Geada) e caçam nos campos
// do leste. guerra: coragem (ataca mesmo em desvantagem), honra (poupa quem é muito mais fraco), paciencia (espera a hora
// certa em vez de pular na briga). Kael, o líder da Geada, é só da história por enquanto (não luta).
const rivalGeada = (base, id, nome, papel, extra) => mesclarAmigo(base, {
  id, nome, conta: 'a:' + id, papel, raca: 'geada', rival: true, terreno: null, gosto: 'cacar', lar: RACAS.geada.casa, // lar: onde mora ("casa" já é a lista de peças da casa da Cecília)
  puxaAssunto: false, naoInsiste: false, seguivel: false, convida: false, recomecoJogo: null, ...extra,
});
export const KIRA = rivalGeada(AMIGA, 'kira', 'Kira', 'a guerreira da Geada', {
  genero: 'f', visual: 'ruiva', nivelInicial: 45,
  persona: 'a guerreira mais forte da Geada: fria, honrada, de poucas palavras; respeita quem luta bem e despreza covarde',
  aparencia: { cabelo: 0xe9e4d8, olhos: 0xc02a2a, roupa: 0x7aa6d0, calca: 0x2a3a5a, altura: 1.04, penteado: 'shibu_sombrio' },
  equip: { corpo: { k: 'peitoral', r: 3 }, pernas: { k: 'calca', r: 3 }, pes: { k: 'botas', r: 3 }, capa: { k: 'capa', r: 3 }, espada: { k: 'espada', r: 1 } },
  guerra: { coragem: 0.75, honra: 0.9, paciencia: 0.7 },
});
export const RUFO = rivalGeada(DARIO, 'rufo', 'Rufo', 'o encrenqueiro da Geada', {
  genero: 'm', visual: 'cabelo_m', nivelInicial: 42,
  persona: 'o encrenqueiro da Geada: falastrão, provocador, adora emboscada e conta vantagem de tudo',
  aparencia: { cabelo: 0xa8401c, olhos: 0xe0b030, roupa: 0x24345c, calca: 0x3c3a52, altura: 1.0, penteado: 'fumiriya' },
  equip: { corpo: { k: 'peitoral', r: 2 }, pernas: { k: 'calca', r: 2 }, pes: { k: 'botas', r: 2 }, capa: { k: 'capa', r: 2 }, espada: { k: 'espada', r: 1 } },
  guerra: { coragem: 0.95, honra: 0.2, paciencia: 0.15 },
});
export const LIS = rivalGeada(AMIGA, 'lis', 'Lis', 'a estrategista da Geada', {
  genero: 'f', visual: 'ruiva', nivelInicial: 43,
  persona: 'a estrategista da Geada: maga do cajado, calculista, irônica e educada; só luta quando a conta fecha',
  aparencia: { cabelo: 0x2f4f9c, olhos: 0x7a4ac0, roupa: 0x7a7c80, calca: 0x2a3a5a, altura: 0.93, penteado: 'shino' },
  equip: { corpo: { k: 'peitoral', r: 1 }, pernas: { k: 'short', r: 1 }, pes: { k: 'botas', r: 1 }, capa: { k: 'capa', r: 2 }, cajado: { k: 'cajado', r: 1 } },
  guerra: { coragem: 0.45, honra: 0.6, paciencia: 0.9 },
});
// Gael Lobo (André 2026-11-21: "inclua mais 2 NPCs... igual igual o Dario... um pro Geada e um pro nosso lado"): o
// aventureiro pronto (linha 'gael' em AV: cara, jeito, rotina e cérebro dele) virou o quarto da Geada, igual ao Rufo
// por dentro (mesmo código de bot: cajado, barco, história, diárias, encomenda, packs, guerra).
const avGael = linhaAv('gael');
export const GAEL = rivalGeada(DARIO, 'gael', 'Gael', // André 2026-12-08: um nome só (era 'Gael Lobo')
   'o caçador da Geada', {
  genero: 'm', visual: 'cabelo_m', nivelInicial: 44,
  persona: 'o caçador da Geada: frio, eficiente e competitivo, fala pouco, não gosta de perder drop nem briga',
  aparencia: { cabelo: avGael[4], olhos: avGael[5], pele: avGael[6], roupa: avGael[7], calca: avGael[8], altura: avGael[9], penteado: avGael[3] },
  equip: { corpo: { k: 'peitoral', r: 2 }, pernas: { k: 'calca', r: 2 }, pes: { k: 'botas', r: 2 }, capa: { k: 'capa', r: 2 }, espada: { k: 'espada', r: 1 } },
  guerra: { coragem: 0.8, honra: 0.5, paciencia: 0.6 },
});
// Kael, a Lâmina Cinzenta, líder do segundo clã da Geada (André 2026-11-23: "eu queria 2 clãs geadas... pode Kael... melhor
// manter como líderes"): o mesmo Kael da história, agora também bot de clã (mesmo código do Gael; o chefe dele nas missões
// e o Kael de Aurora continuam). Cor da roupa do Kael de Aurora (v_kael); fala como o Gael (falas: 'gael' em FALAS_GUERRA).
export const KAEL = rivalGeada(DARIO, 'kael', 'Kael', 'a Lâmina Cinzenta, líder das Lâminas Cinzentas', {
  genero: 'm', visual: 'cabelo_m', nivelInicial: 44, falas: 'gael',
  persona: 'Kael, a Lâmina Cinzenta, líder do segundo clã da Geada: frio, sério, de poucas palavras; respeita quem luta bem',
  aparencia: { cabelo: 0x9a9aa4, olhos: 0x8a96a0, roupa: 0x6a6e78, calca: 0x2e2e34, altura: 1.04 },
  equip: { corpo: { k: 'peitoral', r: 2 }, pernas: { k: 'calca', r: 2 }, pes: { k: 'botas', r: 2 }, capa: { k: 'capa', r: 2 }, espada: { k: 'espada', r: 1 } },
  guerra: { coragem: 0.75, honra: 0.8, paciencia: 0.8 },
});
// Varek, o Corvo do Gelo, líder do terceiro clã da Geada (André 2026-11-25): nasce nível 1 e se desenvolve sozinho, igual
// aos outros líderes (mesmo código do Gael e do Kael; fala como o Gael).
export const VAREK = rivalGeada(DARIO, 'varek', 'Varek', 'o Corvo do Gelo, líder dos Corvos do Gelo', {
  genero: 'm', visual: 'cabelo_m', nivelInicial: 1, falas: 'gael',
  persona: 'Varek, o Corvo do Gelo, líder do terceiro clã da Geada: jovem, ambicioso e calado, ainda provando o seu valor; respeita quem luta bem',
  aparencia: { cabelo: 0x20263a, olhos: 0x6aa8d8, roupa: 0x3a5478, calca: 0x24283a, altura: 1.0 },
  equip: { corpo: { k: 'peitoral', r: 1 }, pernas: { k: 'calca', r: 1 }, pes: { k: 'botas', r: 1 }, capa: { k: 'capa', r: 1 }, espada: { k: 'espada', r: 1 } },
  guerra: { coragem: 0.7, honra: 0.6, paciencia: 0.5 },
});
// Ulric, o Urso do Inverno, líder das Presas do Inverno (André 2026-11-30: quarto clã da Geada, já no Nv 60-70): veterano
// grosso que odeia a Chama; fala como o Rufo (provocador) na guerra. Peças reais Épicas (justa), igual aos recrutas dele.
export const ULRIC = rivalGeada(DARIO, 'ulric', 'Ulric', 'o Urso do Inverno, líder das Presas do Inverno', {
  genero: 'm', visual: 'cabelo_m', nivelInicial: 68, falas: 'rufo', justa: { raridade: 2 },
  persona: 'Ulric, o Urso do Inverno, líder das Presas do Inverno: veterano brutal e grosso, odeia a Chama e não esconde; fala pouco e quando fala é para humilhar; só respeita quem aguenta apanhar',
  aparencia: { cabelo: 0xd8dce4, olhos: 0x4aa0e0, roupa: 0x2c3e5c, calca: 0x1e2230, altura: 1.08, penteado: 'fumiriya' },
  equip: { corpo: { k: 'peitoral', r: 2 }, pernas: { k: 'calca', r: 2 }, pes: { k: 'botas', r: 2 }, capa: { k: 'capa', r: 2 }, espada: { k: 'espada', r: 2 } },
  guerra: { coragem: 0.9, honra: 0.3, paciencia: 0.4 },
});
// 6 contra 6 (André 2026-12-03: "pode fazer um 6 contra 6... todos os clãs começando só com o líder e nível 0, sem recruta"):
// mais 2 clãs da Geada e 5 da Chama, com o MESMO cérebro dos outros líderes (rival: faz as tarefas do dia, recruta, caravana,
// base). Nascem no Nv 1 sem recruta e se desenvolvem sozinhos. Os da Chama moram pelo nível (sem lar fixo, como o Dario) e
// falam na guerra como o Dario (homem) ou a Lia (mulher) (FALAS_GUERRA, chaveGuerra).
const liderNovo = (base, id, nome, papel, raca, extra) => rivalGeada(base, id, nome, papel, { nivelInicial: 1, ...(raca === 'chama' ? { raca, lar: null } : {}), ...extra });
const pecasNovo = (arma) => ({ corpo: { k: 'peitoral', r: 1 }, pernas: { k: 'calca', r: 1 }, pes: { k: 'botas', r: 1 }, capa: { k: 'capa', r: 1 }, ...arma });
export const SIGRUN = liderNovo(AMIGA, 'sigrun', 'Sigrun', 'a Nevasca, líder das Garras da Nevasca', 'geada', {
  genero: 'f', visual: 'ruiva', falas: 'kira',
  persona: 'Sigrun, a Nevasca, líder das Garras da Nevasca: fria e paciente, caça em silêncio e só ataca quando a vitória é certa; despreza a Chama',
  aparencia: { cabelo: 0xe8eef6, olhos: 0x5ab0e8, roupa: 0x4a6a90, calca: 0x22283a, altura: 1.0, penteado: 'shibu_sombrio' },
  equip: pecasNovo({ espada: { k: 'espada', r: 1 } }), guerra: { coragem: 0.6, honra: 0.7, paciencia: 0.9 },
});
export const THORVALD = liderNovo(DARIO, 'thorvald', 'Thorvald', 'o Martelo do Norte, líder dos Martelos do Norte', 'geada', {
  genero: 'm', visual: 'cabelo_m', falas: 'rufo',
  persona: 'Thorvald, o Martelo do Norte, líder dos Martelos do Norte: grandalhão barulhento, adora briga e conta vantagem; odeia a Chama',
  aparencia: { cabelo: 0xb07a3a, olhos: 0x6aa8d8, roupa: 0x34465e, calca: 0x262a36, altura: 1.08, penteado: 'fumiriya' },
  equip: pecasNovo({ espada: { k: 'espada', r: 1 } }), guerra: { coragem: 0.95, honra: 0.4, paciencia: 0.3 },
});
export const LEANDRO = liderNovo(DARIO, 'leandro', 'Leandro', 'o Forjador, líder dos Filhos da Forja', 'chama', {
  genero: 'm', visual: 'cabelo_m', falas: 'dario',
  persona: 'Leandro, o Forjador, líder dos Filhos da Forja: trabalhador e teimoso, acredita em ferro bom e clã unido; defende a Chama',
  aparencia: { cabelo: 0x3a2418, olhos: 0xe0b030, roupa: 0x8a3a1e, calca: 0x2a2422, altura: 1.05 },
  equip: pecasNovo({ espada: { k: 'espada', r: 1 } }), guerra: { coragem: 0.75, honra: 0.8, paciencia: 0.6 },
});
export const RENATA = liderNovo(AMIGA, 'renata', 'Renata', 'a Brasa Rubra, líder das Brasas Rubras', 'chama', {
  genero: 'f', visual: 'ruiva', falas: 'lia',
  persona: 'Renata, a Brasa Rubra, líder das Brasas Rubras: esquentada e risonha, a primeira a pular na briga; defende a Chama',
  aparencia: { cabelo: 0xb8241a, olhos: 0xe08a30, roupa: 0xa8321e, calca: 0x2a1e1e, altura: 0.98, penteado: 'victoria' },
  equip: pecasNovo({ espada: { k: 'espada', r: 1 } }), guerra: { coragem: 0.9, honra: 0.6, paciencia: 0.25 },
});
export const ROMULO = liderNovo(DARIO, 'romulo', 'Rômulo', 'a Fênix, líder das Asas da Fênix', 'chama', {
  genero: 'm', visual: 'cabelo_m', falas: 'dario',
  persona: 'Rômulo, a Fênix, líder das Asas da Fênix: mago do cajado, orgulhoso e estrategista; sempre volta mais forte',
  aparencia: { cabelo: 0xd8a030, olhos: 0xf0c040, roupa: 0x9a4a1a, calca: 0x2e2420, altura: 1.02 },
  equip: pecasNovo({ cajado: { k: 'cajado', r: 1 } }), guerra: { coragem: 0.6, honra: 0.75, paciencia: 0.8 },
});
export const MOANA = liderNovo(AMIGA, 'moana', 'Moana', 'a Guardiã do Braseiro, líder dos Guardiões do Braseiro', 'chama', {
  genero: 'f', visual: 'ruiva', falas: 'lia',
  persona: 'Moana, a Guardiã do Braseiro, líder dos Guardiões do Braseiro: calma e protetora, cuida dos seus antes de tudo; defende a Chama',
  aparencia: { cabelo: 0x2a1a14, olhos: 0xc07a30, roupa: 0x7a2e24, calca: 0x2a2226, altura: 0.96, penteado: 'shino' },
  equip: pecasNovo({ espada: { k: 'espada', r: 1 } }), guerra: { coragem: 0.65, honra: 0.9, paciencia: 0.75 },
});
export const CAETANO = liderNovo(DARIO, 'caetano', 'Caetano', 'a Tocha do Vale, líder das Tochas do Vale', 'chama', {
  genero: 'm', visual: 'cabelo_m', falas: 'dario',
  persona: 'Caetano, a Tocha do Vale, líder das Tochas do Vale: andarilho falante e bem-humorado, conhece cada estrada; defende a Chama',
  aparencia: { cabelo: 0x6a3a1a, olhos: 0xd09040, roupa: 0xb05a24, calca: 0x302822, altura: 1.0, penteado: 'fumiriya' },
  equip: pecasNovo({ espada: { k: 'espada', r: 1 } }), guerra: { coragem: 0.7, honra: 0.65, paciencia: 0.55 },
});
export const LIDERES_NOVOS_6X6 = [SIGRUN, THORVALD, LEANDRO, RENATA, ROMULO, MOANA, CAETANO];
export const RIVAIS = [KIRA, RUFO, LIS, GAEL, KAEL, VAREK, ULRIC, ...LIDERES_NOVOS_6X6];
// O Dario é o líder da Chama (André 2026-11-18): defende os seus. Só o jeito na guerra (as falas estão em FALAS_GUERRA).
DARIO.guerra = { coragem: 0.7, honra: 0.85, paciencia: 0.5 };
// Lia Brasa (André 2026-11-21): a aventureira pronta (linha 'lia' em AV) virou bot completo da Chama, igual à Cecília e
// ao Dario: terreno com casa e horta, história do zero, diárias, sem teto e sem a trava da névoa (NPC_SEM_NEVOA), IA na
// conversa, botão Seguir, convite de time e o jeito de guerra (25 m etc. vêm do código de guerra, que vale para todos).
const avLia = linhaAv('lia');
export const LIA = mesclarAmigo(AMIGA, {
  id: 'lia', nome: 'Lia', conta: 'a:lia', // André 2026-12-08: um nome só (era 'Lia Brasa')
  papel: 'a guerreira da Chama', genero: 'f', visual: 'ruiva', nivelInicial: 40, // fora da Trégua, perto do Dario (a Geada entrou no 42 a 45)
  persona: 'uma guerreira de anime num RPG medieval de fantasia: impulsiva e risonha, a primeira a pular na briga, caça sem parar e defende a Chama',
  aparencia: { cabelo: avLia[4], olhos: avLia[5], pele: avLia[6], roupa: avLia[7], calca: avLia[8], altura: avLia[9], penteado: avLia[3] },
  guerra: { coragem: 0.9, honra: 0.6, paciencia: 0.2 },
});
AMIGOS_VIRTUAIS.splice(2, 0, LIA); // depois do Dario (o repertório e as desculpas ela herda da Cecília)

// Falas da guerra, montadas por peças (sem IA). Cada NPC: gatilho -> frases. Um gatilho com sufixo é mais específico e
// ganha quando a situação bate: _rev (ele já me derrubou mais vezes do que eu a ele), _fregues (eu já o derrubei mais),
// _tregua (quem fala com ele ainda está na Trégua). abre/fecho: pedacinhos que às vezes entram antes/depois (só nos
// gatilhos de conversa e de avistar). {nome} = a outra pessoa, {n} = quantas vezes já se viram, {eu}/{ele} = placar.
// Anti-repetição: as últimas GUERRA.lembrar frases ditas por ele não voltam.
// Gatilhos: avista, ataca, ajuda, foge, poupa, desiste, segura (o outro entrou na zona segura), mata, morre, conversa,
// recusa (pediu time, troca, amizade ou duelo).
export const FALAS_GUERRA = {
  kira: {
    abre: ['Hm.', '{nome}.', 'Você de novo.', 'Escuta.'],
    fecho: ['Não me faça perder tempo.', 'A Geada não esquece.', 'Fique esperto.', 'Kael manda lembranças.'],
    avista: ['Um da Chama. Longe de casa.', 'Mostra se você aguenta, {nome}.', 'Esse campo é da Geada.', 'Vejo você, {nome}.', 'Não corre. Seria feio.'],
    avista_rev: ['{nome}. Hoje a conta muda.', 'Você me deve uma, {nome}.', 'Aprendi com a última vez.'],
    avista_fregues: ['{nome}? Já te derrubei {eu} vezes.', 'Voltou pra apanhar, {nome}?', 'Não aprendeu ainda?'],
    ataca: ['Em guarda.', 'Sem truque. Só aço.', 'Pela Geada.', 'Agora.', 'Levanta essa espada.'],
    ajuda: ['Segura, estou chegando.', 'Ninguém encosta nos meus.', 'Dois contra um? Agora são dois contra dois.'],
    foge: ['Recuo. Não é derrota.', 'Outro dia, {nome}.', 'Isso não acabou.'],
    poupa: ['Fraco demais. Vai embora.', 'Não luto com quem não pode lutar.', 'Volta quando tiver nível, {nome}.'],
    desiste: ['Correu. Ótimo, corre mesmo.', 'Fugir também é escolha.', 'Pode ir. Eu lembro do seu rosto.'],
    segura: ['Escondido na vila. Esperto.', 'Lá dentro você está salvo. Por enquanto.', 'Vou esperar.'],
    mata: ['Lutou bem. Não o bastante.', 'Levanta e tenta de novo.', 'A Geada venceu hoje.', 'Sem rancor, {nome}.'],
    morre: ['Bom golpe... {nome}.', 'Não vai se repetir.', 'Você mereceu essa.'],
    conversa: ['Fale rápido, {nome}.', 'Chama e Geada não conversam. Mas fale.', 'O que quer?', 'Eu sou Kira, da Geada. E você está no meu caminho.'],
    conversa_tregua: ['Você ainda está na Trégua. Cresça primeiro.', 'Nível baixo não me interessa. Treine.'],
    conversa_rev: ['Você me venceu {ele} vezes. Eu conto cada uma.', 'Respeito. Mas a próxima é minha.'],
    conversa_fregues: ['{eu} a {ele}. Quer melhorar esse placar?', 'Treinou desde a última vez?'],
    recusa: ['Não. Você é da Chama.', 'Somos inimigos, {nome}.', 'Nem pense nisso.'],
    kael: ['Kael é o motivo de eu ainda lutar.', 'Fale o nome dele com respeito.', 'Kael vê mais longe que todos vocês.'],
    provoca: ['Palavras não cortam, {nome}.', 'Fala menos. Luta mais.', 'Grite à vontade. A neve não escuta.'],
    lingua: ['Não entendo essa língua de brasa.', 'Fale a língua da Geada, ou cale.', 'Sons de fogo. Não me dizem nada.'],
  },
  rufo: {
    abre: ['Ei, ei!', 'Olha só!', 'Ha!', 'Opa!', 'Psiu, {nome}!'],
    fecho: ['Vai chorar?', 'Hehe.', 'Fala que eu sou o melhor!', 'A Geada manda aqui!', 'Conta pros seus amigos!'],
    avista: ['Achei um Chaminha perdido!', 'Ô {nome}, cadê seus amigos?', 'Hoje tem caça grande!', 'Que cheiro de fumaça... é a Chama!', 'Bem na hora, tava entediado.'],
    avista_rev: ['Você de novo! Aquela foi sorte, tá?', '{nome}, revanche! Agora!', 'Ganhou {ele} vezes? Pura sorte!'],
    avista_fregues: ['{nome}, meu freguês favorito!', 'Já são {eu} pra mim! Quer a próxima?', 'Olha quem voltou pra apanhar!'],
    ataca: ['Surpresa!', 'Pega!', 'Agora é comigo!', 'Emboscada!', 'Aguenta essa!'],
    ajuda: ['Deixa que eu ajudo! Ou atrapalho, sei lá!', 'Briga sem mim? Nunca!', 'Chegou o reforço!'],
    foge: ['Recuo estratégico! Estratégico!', 'Volto já! Juro!', 'Não tô fugindo, tô... indo ali!'],
    poupa: ['Você é pequeno demais, nem vale.', 'Cresce primeiro, {nome}!', 'Bater em filhote não tem graça.'],
    desiste: ['Corre, Chaminha, corre!', 'Fugiu! Eu sabia!', 'Volta aqui! ...tá, deixa.'],
    segura: ['Ah, se escondendo na vila? Covarde!', 'Uma hora você sai, {nome}.', 'Vou ficar aqui. Não tenho pressa. Tenho sim.'],
    mata: ['Mais um pra conta!', 'Rufo, {eu}! {nome}, {ele}!', 'Fácil demais!', 'Conta pro Dario quem fez isso!'],
    morre: ['Ai! Foi sorte!', 'Não valeu, eu tropecei!', 'Isso não vai ficar assim, {nome}!'],
    conversa: ['Que foi, Chaminha?', 'Quer um autógrafo?', 'Sou o Rufo, o terror da estrada. Já ouviu falar?', 'Fala logo que eu tô ocupado sendo incrível.'],
    conversa_tregua: ['Nem chego perto de Trégua. Cresce aí!', 'Você ainda é filhote. Volta no Nv 31!'],
    conversa_rev: ['Tá, tá, você ganhou {ele} vezes. Ninguém tá contando. Eu tô.', 'Para de me olhar assim, vou ganhar a próxima!'],
    conversa_fregues: ['Placar: Rufo {eu}, você {ele}. Bonito, né?', 'Meu freguês! Trouxe presente?'],
    recusa: ['Ha! Time com a Chama? Nunca!', 'Nem a pau, {nome}!', 'Tá maluco? Você é da Chama!'],
    kael: ['O chefe? O Kael me deve três jantares!', 'Kael? Ele nem lembra meu nome. Mas vai lembrar!', 'Não fala do Kael, ele escuta tudo. Sério.'],
    provoca: ['Ah é? Vem aqui falar isso!', 'Minha avó bate mais forte que você!', 'Uuuh, que medo, {nome}!'],
    lingua: ['Hã? Fala direito, cabeça de fogo!', 'Não entendi nada. Mas não gostei!', 'Isso foi xingamento? Parece xingamento.'],
  },
  lis: {
    abre: ['Hmm.', 'Ora, ora.', 'Interessante.', 'Com licença, {nome}.'],
    fecho: ['Anotado.', 'Nada pessoal.', 'Eu sempre calculo.', 'A Geada agradece.'],
    avista: ['Um da Chama. Sozinho. Que conveniente.', 'Calculando suas chances, {nome}.', 'Você está no lugar errado.', 'Eu vi você primeiro.'],
    avista_rev: ['{nome}. Revisei aquela luta. Não vai repetir.', 'Você tem {ele} vitórias. Estatística muda.'],
    avista_fregues: ['{nome}, {eu} a {ele}. A tendência é clara.', 'Você de novo. Previsível.'],
    ataca: ['A conta fechou.', 'Gelo, por favor.', 'Agora é a hora certa.', 'Nada pessoal, {nome}.'],
    ajuda: ['Cobrindo você.', 'Vantagem numérica. Ótimo.', 'Eu cuido de longe.'],
    foge: ['Recuar é matemática.', 'Essa conta não fecha. Até logo.', 'Volto com reforço.'],
    poupa: ['Você é fraco demais pra valer a mana.', 'Desperdício. Pode ir.', 'Volte quando for um desafio.'],
    desiste: ['Fugiu. Era o mais lógico.', 'Não vale a corrida.', 'Te pego no próximo cálculo.'],
    segura: ['Zona segura. Bem pensado.', 'Inteligente. Irritante, mas inteligente.', 'Eu espero. Paciência é vantagem.'],
    mata: ['Previsto.', 'Conforme o plano.', 'Lição grátis, {nome}.', 'Obrigada pela aula prática.'],
    morre: ['Errei a conta...', 'Variável que eu não vi.', 'Impressionante, {nome}. Não se acostume.'],
    conversa: ['Lis, da Geada. Prazer é seu.', 'Pergunte. Talvez eu responda.', 'Sabe que somos inimigos, certo?', 'Curioso você vir falar comigo.'],
    conversa_tregua: ['Trégua ainda. Aproveite enquanto dura.', 'Nível baixo. Volte depois do 30.'],
    conversa_rev: ['{ele} vitórias suas. Estou estudando você.', 'Você é um problema interessante.'],
    conversa_fregues: ['{eu} a {ele}. Quer recalcular?', 'Os números não mentem, {nome}.'],
    recusa: ['Não. Conflito de interesses.', 'Chama com Geada? Não fecha a conta.', 'Recuso, educadamente.'],
    kael: ['Kael tem um plano. Eu só faço as contas.', 'Curioso sobre o Kael? Isso tem preço.', 'O Kael não perde tempo com a Chama. Eu perco.'],
    provoca: ['Provocação anotada. E ignorada.', 'Interessante. Previsível, mas interessante.', 'Você fala alto pra quem perde tanto.'],
    lingua: ['Língua da Chama. Curioso. Inútil, mas curioso.', 'Não traduzo de graça, {nome}.', 'Seus sons não me dizem nada.'],
  },
  dario: { // o líder da Chama (só falas de guerra; a conversa normal dele continua a de sempre)
    avista: ['Geada à vista. Fiquem perto.', 'É {nome}. Atenção.', 'Lá vem a Geada.'],
    ataca: ['Pela Chama!', 'Ninguém mexe com os meus.', 'Vem, {nome}.'],
    ajuda: ['Tô contigo!', 'Segura que eu chego!'],
    foge: ['Recua, recua!', 'Agora não. Pra vila!'],
    poupa: ['Não vale a briga, {nome}.'],
    desiste: ['Deixa ir. Não vale.'],
    segura: ['Na vila não. Regra é regra.'],
    mata: ['A Chama segue acesa.', 'Volta pro gelo, {nome}.'],
    morre: ['Boa, {nome}... Na próxima.'],
    recusa: ['Não dá, {nome}. Você é da Geada.'],
    lingua: ['Não entendo uma palavra da Geada.', 'Língua de gelo. Guarda pra você.', 'Fala de gente, {nome}.'],
  },
  lia: { // a Chama impulsiva (só falas de guerra; a conversa normal é a de todos)
    avista: ['Geada! Deixa comigo!', 'Olha lá, {nome}! Bora!', 'Achei gelo pra derreter!'],
    ataca: ['Pela Chama!', 'Toma, {nome}!', 'Esquenta aí!'],
    ajuda: ['Tô chegando!', 'Segura que eu chego!'],
    foge: ['Opa, essa não! Pra vila!', 'Volto já, {nome}!'],
    poupa: ['Você é pequeno demais, {nome}. Vai.'],
    desiste: ['Correu! Kkk.'],
    segura: ['Na vila não pode. Que pena.'],
    mata: ['Derreteu! Kkk.', 'A Chama segue acesa!'],
    morre: ['Ai! Essa doeu, {nome}...'],
    recusa: ['Nem vem, {nome}. Você é da Geada.'],
    lingua: ['Não entendi nada, mas parece xingamento.', 'Fala direito, picolé!'],
  },
  gael: {
    abre: ['Hm.', '{nome}.', 'Rastro novo.'],
    fecho: ['O lobo não erra duas vezes.', 'A Geada caça junta.', 'Fique longe do meu campo.'],
    avista: ['Rastro da Chama. Fresco.', 'Te vi, {nome}.', 'Presa à vista.', 'Esse campo é meu, {nome}.'],
    avista_rev: ['{nome}. Hoje o placar muda.', 'Você teve sorte {ele} vezes. Acabou.'],
    avista_fregues: ['{nome}, {eu} a {ele}. Quer mais?', 'Minha presa favorita voltou.'],
    ataca: ['Agora.', 'Peguei você, {nome}.', 'Sem fuga.'],
    ajuda: ['Cerco fechado.', 'Tô no flanco.'],
    foge: ['Recuo. Volto pela trilha.', 'Hoje não. Amanhã sim.'],
    poupa: ['Pequeno demais. Não vale o drop.', 'Cresce, {nome}. Depois eu volto.'],
    desiste: ['Fugiu. Eu sigo o rastro depois.', 'Corre. Eu lembro do cheiro.'],
    segura: ['Na vila você está seguro. Lá fora, não.', 'Eu espero na trilha.'],
    mata: ['Caça boa.', 'Mais um, {nome}.', 'O lobo come primeiro.'],
    morre: ['Boa mordida, {nome}...', 'Não vai acontecer de novo.'],
    conversa: ['Fala.', 'Gael, da Geada. O que quer?', 'Seja rápido, tô caçando.', 'Você está no meu campo, {nome}.'],
    conversa_tregua: ['Trégua ainda. Não caço filhote.', 'Volta no Nv 31.'],
    conversa_rev: ['{ele} vezes você me pegou. Eu não esqueço.', 'Você caça bem. Pena ser da Chama.'],
    conversa_fregues: ['{eu} a {ele}. O lobo está ganhando.', 'Trouxe drop pra mim?'],
    recusa: ['Não. Você é da Chama.', 'Lobo não caça com brasa.', 'Nem pensar, {nome}.'],
    kael: ['Kael aponta. Eu caço.', 'O Kael confia no meu faro.', 'Pergunte ao Kael. Eu só caço.'],
    provoca: ['Late menos, {nome}.', 'Cachorro que late não morde.', 'Fala. Eu só escuto o rastro.'],
    lingua: ['Língua de brasa. Não entendo.', 'Seus sons não me dizem nada.', 'Fala a língua da Geada.'],
  },
};
// O que alguém escreveu no chat Local e que muda a resposta (sem acento, minúsculas). Sem nenhuma: 'conversa'.
export const ASSUNTOS_GUERRA = [['kael', /\bkael\b|\bcaio\b/], ['provoca', /fraco|covarde|lixo|noob|medroso|perdedor|ruim|vem|vou te|bora lutar|duvido/]];
// Conversa entre dois da mesma raça (André 2026-11-18: "eles conversam entre eles"): sai no Local de quem está perto
export const DUPLAS_GUERRA = [
  [['rufo', 'Kira, hoje eu pego uns cinco da Chama!'], ['kira', 'Pega um primeiro. Depois conversamos.']],
  [['rufo', 'Lis, faz a conta: quantos eu derrubei essa semana?'], ['lis', 'Contando os espantalhos? Dois.']],
  [['lis', 'Kira, o Dario anda caçando perto do rio.'], ['kira', 'Deixa ele vir. O gelo espera.']],
  [['kira', 'Rufo, menos barulho. Assim eles ouvem.'], ['rufo', 'Essa é a ideia! Eles vêm, eu bato.']],
  [['lis', 'Rufo, sua estratégia é correr gritando?'], ['rufo', 'E funciona! ...às vezes.']],
  [['kira', 'Alguém viu o Kael hoje?'], ['lis', 'Na torre. Pediu silêncio. Olhou pro Rufo quando falou.']],
  [['rufo', 'Tô com fome. A Chama pelo menos tem fogueira.'], ['kira', 'Fale isso de novo e você dorme na neve.']],
  [['lis', 'Kira, minha mana acabou na última luta.'], ['kira', 'Fique atrás de mim na próxima.']],
  [['gael', 'Rufo, você espantou minha caça de novo.'], ['rufo', 'Não espantei, avisei que eu tava chegando!']],
  [['kira', 'Gael, achou rastro da Chama?'], ['gael', 'Perto do rio. Dois. Um é o Dario.']],
  [['lis', 'Gael, quantos lobos hoje?'], ['gael', 'Doze. E meio. O Rufo pisou no décimo terceiro.']],
];

// Vida própria dos NPCs (André 2026-11-11: "quero que eles andem sozinhos"; os 22 iguais). Fora do time cada um sai
// para caçar no campo do nível dele, volta para a vila para vender, consertar e comprar poção, e de noite fica na vila.
// moradia: a vila de cada faixa de nível (André: começam na vila inicial e mudam conforme evoluem: Porto de Vael no Nv 50
// e Aurora, a vila grande, no Nv 100); x, z = o ponto de encontro, r = espalhamento. aventura: chance (Cecília e Dario,
// que têm casa: quando a casa e a horta estão em dia), caçar (s no campo), campoAcima (campo até N níveis acima do NPC),
// mobAcima (só bate em monstro até N níveis acima), raio (m em volta do campo), mochilaLivre (vagas livres para voltar e
// vender), descanso (s na vila), sem chefe nem boss de mundo sozinho.
// offline (André 2026-11-11, "ganham XP devagar e nunca passam do nível do jogador mais alto do servidor"): ao voltar
// para o mundo, cada hora fora conta como horasPorDia/24 h jogadas; cada hora jogada dá porHora do XP do próximo nível,
// dividido por (1 + nível/meio). No máximo maxDias dias.
// André 2026-11-21: true = Cecília, Dario, Lia, Kira, Rufo, Lis e Gael caçam, coletam e andam sem a trava da névoa (zonaFechadaEm). Para voltar: false.
export const NPC_SEM_NEVOA = true;
// André 2026-11-23 ("quero que todos eles façam missões diárias... casa, baú, no lote do plano específico deles"): todo bot
// com lote na base do clã (líder, membros, recrutas do jogador e dos clãs bot) constrói a casa com cama e baú nele, e todo
// recruta faz as missões da história e as diárias no modo livre, como um jogador. false: só Cecília, Dario e Lia (como antes).
export const NPC_CASA_BASE = { ligado: true };
// obra da casa dos bots (shared/cla.js passoObraCasas, André 2026-11-26): a cada minuto todo bot com lote põe as peças
// que faltam; peça que não coube é tentada de novo depois de 'esquece' s (antes só quando o servidor reiniciava)
export const CASA_OBRA = { esquece: 600 };
// Encomenda pelo chat (André 2026-11-21: "minera um pouco de ferro pra mim, eu compro"; "isso pra árvore, ferro, qualquer
// recurso"; "depois eu peço vem aqui que vou trocar"). O bot vai ao lugar mais perto DELE daquele recurso (mesmo com você
// longe), coleta de verdade, guarda separado (não vende na vila) e avisa. "Vem aqui" com a encomenda pronta: ele vem sempre
// e, ao abrir a troca, a encomenda já vai pra mesa pelo preço dele. Sem ferramenta, nível, vigor, horário ou lugar: diz o
// porquê e não sai. palavras: como ele fala do recurso; no: tipo do nó em COLETA (pesca: spot); item: o que conta (peixe:
// qualquer peixe). padrao: quantos quando ele não diz número; max: teto; tempo: s até desistir e trazer o que tiver.
export const ENCOMENDA = {
  padrao: 10, max: 40, tempo: 1800, vir: 900,
  recursos: {
    ferro: { palavras: ['ferro', 'minerio de ferro'], coleta: 'minerar', no: 'ferro', item: 'minerio_ferro', nome: 'minério de ferro' },
    cobre: { palavras: ['cobre', 'minerio de cobre'], coleta: 'minerar', no: 'cobre', item: 'minerio_cobre', nome: 'minério de cobre' },
    cristal: { palavras: ['cristal', 'cristais'], coleta: 'minerar', no: 'cristal', item: 'cristal', nome: 'cristal' },
    pedra: { palavras: ['pedra', 'pedras'], coleta: 'minerar', no: 'pedra', item: 'pedra', nome: 'pedra' },
    lenha: { palavras: ['lenha', 'madeira', 'madeiras', 'tronco', 'troncos', 'arvore', 'arvores'], coleta: 'lenha', no: 'arvore', item: 'lenha', nome: 'lenha' },
    peixe: { palavras: ['peixe', 'peixes', 'pescado'], coleta: 'pescar', no: null, item: 'peixe', nome: 'peixe' },
  },
  // verbo de pegar o recurso; e o "pra mim" que separa encomenda de convite ("bora minerar" é junto, no time)
  verbos: ['minera', 'minerar', 'minere', 'mineira', 'corta', 'cortar', 'corte', 'pesca', 'pescar', 'pesque', 'pega', 'pegar', 'pegue', 'junta', 'juntar', 'coleta', 'coletar', 'tira', 'tirar', 'farma', 'farmar', 'arruma', 'arrumar', 'consegue', 'busca', 'buscar', 'traz', 'traga', 'quebra', 'quebrar'],
  junto: ['bora', 'vamos', 'vambora', 'simbora', 'partiu', 'junto', 'comigo', 'juntos', 'nos dois', 'a gente'],
  tantoFaz: ['tanto faz', 'qualquer', 'o que der', 'quanto der', 'quantos der', 'uns', 'umas', 'pouco', 'alguns', 'algumas'],
  pergunta: 120, // s que a pergunta "quantos?" fica valendo
  praMim: ['pra mim', 'para mim', 'pramim', 'eu compro', 'te compro', 'te pago', 'me vende', 'me vender', 'me arruma', 'me consegue', 'me traz', 'me traga', 'pra eu', 'para eu', 'encomenda'],
  falas: {
    aceita: ['Fechou! Vou {coleta} {n} de {item} {lugar}. Quando juntar, te aviso.', 'Beleza, tô indo pegar {n} de {item} pra você, {lugar}. Te aviso quando tiver.'],
    quantos: ['Pego sim! Quantos de {item}? (até {n})', 'Fechou, quantos de {item} você quer? (até {n})'],
    aceitaPt: ['Fechou! Vou {coleta} {n} de {item} {lugar} e volto pra pt. Te aviso.', 'Beleza, dou uma saída pra pegar {n} de {item} {lugar} e já volto.'],
    prontaPt: ['Peguei {tem} de {item}! Tô voltando pra você; quando eu chegar, abre a troca.'],
    parcialPt: ['Consegui só {tem} de {n} de {item} ({motivo}). Tô voltando pra você; abre a troca quando eu chegar.'],
    progresso: ['Tô pegando sua encomenda {lugar}: já tenho {tem} de {n} de {item}.', 'Ainda tô nisso: {tem} de {n} de {item}, {lugar}.'],
    pronta: ['Peguei {tem} de {item} da sua encomenda! Me chama ("vem aqui") que eu levo e a gente troca.', 'Encomenda pronta: {tem} de {item} separados pra você. Me chama que eu vou até você.'],
    parcial: ['Consegui só {tem} de {n} de {item} ({motivo}). Tá separado pra você: me chama que eu levo.'],
    nada: ['Não consegui pegar {item} nenhum ({motivo}). Foi mal, sem encomenda dessa vez.'],
    chegou: ['Trouxe {tem} de {item}! Abre a troca comigo que já vai pra mesa.', 'Cheguei com {tem} de {item} pra você. Abre a troca aí.'],
    naMesa: 'Sua encomenda ({tem} de {item}) já tá na mesa.',
    qual: 'Pego sim! Mas qual recurso: ferro, cobre, pedra, cristal, lenha ou peixe?',
    noTime: 'Tô na sua pt agora. Pra eu ir sozinh{a|o} pegar isso, me tira da pt; ou chama pra {coleta} junto.',
    semFerramenta: 'Não tenho {ferramenta} na mochila, então não dá pra {coleta} agora.',
    nivel: 'Ainda não tenho nível pra {item}: precisa de {prof} Nv {nivel} e eu tô no {meu}.',
    vigor: 'Tô sem vigor pra {coleta} agora. Quando recuperar, me pede de novo.',
    hora: 'Agora é fora do meu horário de sair. Me pede de novo de dia.',
    mochila: 'Minha mochila tá quase cheia, não cabe sua encomenda agora.',
    semLugar: 'Não achei lugar com {item} que eu consiga ir agora. Foi mal.',
    caiu: 'Acabei de cair, tô renascendo. Me pede de novo daqui a pouco.',
    motivos: { vigor: 'acabou meu vigor', hora: 'ficou tarde', mochila: 'a mochila encheu', acabou: 'acabou o recurso por lá', tempo: 'demorou demais', luta: 'tive que fugir de um mob' },
  },
};
// Pack com os bots (André 2026-11-21: "eu crafto um pack, ponho no chão e falo pega pack pra mim; posso pedir pra ajudar
// a abastecer o navio/carrinho ou levar nas costas"). Só na pt dele (o bot anda junto). O pack é dele: na entrega, o
// ouro, os pontos de Mercador e a missão vão pra ele. raio: m em volta dele onde o bot procura pack no chão; tempo: s
// até o bot desistir de chegar (e dizer). palavras: o que ele pede em cada caso.
export const PACK_BOT = {
  raio: 15, tempo: 90,
  palavras: {
    carrinho: ['carrinho', 'carroca', 'carroça', 'carreta'],
    navio: ['navio', 'porao', 'barco', 'nau'],
    entregar: ['entrega', 'entregar', 'entregue', 'vende', 'vender'],
    dar: ['me da', 'me de', 'me dar', 'me passa', 'me passar', 'passar o pack', 'dar o pack', 'passa o pack', 'me entrega', 'devolve', 'passa pra mim', 'me devolve'],
    fazer: ['faz', 'faca', 'fazer', 'crafta', 'craftar', 'cria', 'criar', 'monta', 'montar', 'fabrica'],
    largar: ['larga', 'largar', 'solta', 'soltar', 'poe no chao', 'deixa no chao', 'joga no chao'],
  },
  falas: {
    semPt: 'Pra eu carregar pack com você, me chama pra pt primeiro.',
    naoFaco: 'Fazer pack eu ainda não faço: você faz no mercador, larga no chão e me pede pra pegar que eu carrego.',
    semPack: 'Não tô com pack nenhum nas costas.',
    jaTenho: 'Já tô com um pack nas costas. Quer que eu ponha no carrinho, no navio, entregue ou te passe?',
    semChao: 'Não vejo pack no chão perto de você. Larga ele aí do lado que eu pego.',
    indoPegar: 'Beleza, vou pegar o pack.',
    pegou: 'Peguei o {pack}! Tá nas minhas costas. Me fala se é pra pôr no carrinho, no navio ou entregar.',
    sumiu: 'O pack não tá mais no chão, alguém pegou.',
    semCarrinho: 'Seu carrinho não tá no chão (nem com você dirigindo). Coloca ele no chão que eu carrego.',
    carrinhoCheio: 'Seu carrinho tá cheio ({n}/{cap}).',
    indoCarrinho: 'Fechou, vou pôr no seu carrinho.',
    noCarrinho: 'Pronto, pus o pack no seu carrinho ({n}/{cap}).',
    semNavio: 'Seu navio não tá na água. Coloca ele que eu levo o pack pro porão.',
    naviocheio: 'O porão do navio tá cheio.',
    indoNavio: 'Bora, vou levar pro porão do navio.',
    noNavio: 'Pronto, pack no porão do navio ({n}/{cap}).',
    semMercador: 'Chega perto de um mercador de pack que eu entrego pra você.',
    feitoAqui: 'Esse pack foi feito aqui. Tem que levar pra outro mercador, quanto mais longe, mais paga.',
    daMissao: 'Esse pack é da sua missão: tem que levar até {npc}.',
    indoEntregar: 'Vou entregar pro {npc}. O ouro é seu.',
    entregou: 'Entreguei! +{ouro} de ouro foi pra você.',
    costasCheias: 'Suas costas já tão com pack. Larga ou entrega o seu primeiro.',
    indoDar: 'Vou te passar o pack.',
    deu: 'Toma, o pack tá nas suas costas.',
    largou: 'Larguei o pack aqui no chão.',
    naoCheguei: 'Não consegui chegar lá ({onde}). Desisti, o pack continua nas minhas costas.',
    naoChegueiPegar: 'Não consegui chegar no pack. Desisti.',
    oQue: 'Tô com o {pack} nas costas. Quer que eu ponha no carrinho, no navio, entregue ou te passe?',
  },
};
// Ordens de pack pela barra do time (André 2026-11-23: "por toque ali na barra de time"; "Time todo" em cima, ou um por um
// tocando no nome). Dois toques, De e Pra: de = palete (palete do clã, senão pack solto no chão), carrinho ou mercante
// (o navio); pra = carrinho, mercante, palete (palete do clã com lugar, senão o chão do lado do dono) ou mercador (entrega,
// ouro no cofre do clã). O bot ANDA cada trecho, um pack por vez, até a origem esvaziar ou o destino encher ("eu não
// quero que ... o pack é como se fosse teleportado com eles parados"). Recruta obedece calado: só o status muda.
export const PACK_TIME = {
  de: ['palete', 'carrinho', 'mercante'],
  pra: ['carrinho', 'mercante', 'palete', 'mercador'],
  // metros de verdade (antes o bot punha no carrinho a 7 m e no navio a 17 m: parecia parado)
  perto: { carrinho: 2.2, mercante: 6, palete: 1.6, chao: 1.8, mercador: 3.5 },
  paleteRaio: 80, // m do dono: paletes do clã que contam
  chaoRaio: 15, // m do dono: packs soltos no chão que contam
  mercadorRaio: 80, // m do dono (ou do recruta): o mercador da entrega (16/12, cais em T: da ponta do 1º e do 5º dente até o mercador na raiz são ~55 m; 17/12: medido 57-68 m da vaga e mais o convés/leme, 60 deixava recruta parada com pack)
  trecho: 90, // s pra chegar num trecho; não chegou, para (preso)
  dura: 1800, // s que a ordem vale no máximo
  reserva: 30, // s que um pack fica separado pra um bot (dois bots não vão no mesmo)
  // mercante solto (fora do lugar de atracar do cais): sem prancha os recrutas não sobem com o pack (André 2026-12-07)
  atracar: 'Atraque o mercante numa vaga do cais (botão Atracar na frente da vaga, ou use o navio da mochila em cima do cais) pra eles carregarem pela prancha',
  atracarBot: 'Atraque o mercante numa vaga do cais (botão Atracar na frente da vaga, ou use o navio da mochila em cima do cais) pra eu carregar pela prancha',
};
export const NPC_VIDA = {
  moradia: [
    { nivel: 1, nome: 'a vila', x: -3.5, z: -7, r: 9 },
    { nivel: 50, nome: 'Porto de Vael', x: 92, z: 318, r: 16 },
    { nivel: 100, nome: 'Aurora', x: 200, z: 1085, r: 30 },
  ],
  aventura: { chance: 0.6, cacar: [150, 420], viagemMax: 900, campoAcima: 1, mobAcima: 3, raio: 16, mochilaLivre: 3, descanso: [40, 160] }, // cacar conta da chegada ao campo; viagemMax: s de ida até desistir (2026-11-26)
  offline: { horasPorDia: 1.5, porHora: 0.6, meio: 20, maxDias: 14 },
  // André 2026-11-16 ("senão esses caras vão pegar nível 150 em meio dia"): caça SOZINHO conta no máximo segPorDia s por dia
  // real (vira às 3h de Brasília). Depois disso ficam ativos sem grindar (coleta, vila, casa). Caçar no time com alguém
  // não conta. Cecília e Dario não têm mais o teto do jogador mais alto (podem passar de quem não joga há dias).
  grind: { segPorDia: 1800 }, // André 2026-11-16: 30 min por dia (era 2 h)
  // missões da história de Cecília e Dario (André 2026-11-16): até segPorDia s por dia real fazendo missão (fora o grind);
  // chance: de cada saída, quantas viram missão; porEtapa: s trabalhando no lugar de cada etapa (sorteia de 60% a 140%)
  missao: { segPorDia: 3600, chance: 0.5, porEtapa: 120, atrasado: { niveis: 10, x: 3 }, junto: 0.4, juntoSeg: 1800 }, // junto: com alguém ajudando, cada etapa leva 40% do tempo; juntoSeg: quanto dura a ajuda (André 2026-11-21) // atrasado: a missão pede 10+ níveis a menos que o dele = 3x o tempo do dia (André 2026-11-17)
  // diárias da Cecília e do Dario (André 2026-11-17: "até pra gente ter gente pra reflorestar esse mapa"): chance de ir fazer
  // uma que falta ao escolher o que fazer; árvores que eles plantam (a primeira é a que compram na Rosa); raio m da casa
  diaria: { chance: 0.6, arvores: ['carvalho', 'pinheiro', 'betula'], raio: 600 },
  // reforço sozinha (André 2026-11-17): na vila, com o próprio ouro, guardando reserva + o preço das poções do time;
  // até `tentativas` por volta e no máximo até +max (o resto fica para quando ela tiver mais ouro)
  reforco: { reserva: 150, tentativas: 6, max: 40, guardaTecido: 20 }, // guardaTecido: tentativas de tecido que guarda (não vende) para reforçar a armadura
  // diário de evolução (André 2026-11-17): guarda as últimas `max` coisas; etapa parada mais de `travou` s de missão = travou
  evolucao: { max: 120, travou: 1200 },
  // Rotina de cada um (André 2026-11-11: "todos fazendo a mesma coisa... onde eles passam trava tudo"). Cada NPC tem o
  // horário dele (sai/volta em hora do jogo; volta < sai = caça de noite), o campo que prefere (alto = o mais forte que
  // aguenta; medio; baixo = mais seguro; longe = qualquer um, de preferência longe), quanto dura a saída (caca) e a
  // folga na vila (pausa) em relação ao padrão, a chance de ir coletar o que gosta (pescar, minerar, lenha) em vez de
  // caçar, e onde fica na vila (perto de qual NPC: ferreiro, comerciante, curandeira, lider, alquimista, andarilho, reset).
  // Além disso cada um sai com um atraso só dele (até atraso h) e espera mais um tanto sorteado, para ninguém sair junto.
  atraso: 2, esperaManha: 150, // esperaManha: s de espera sorteada quando o horário abre (cada dia um)
  rotina: {
    padrao: { sai: 7, volta: 18, campo: 'medio', caca: 1, pausa: 1, coleta: 0, ponto: null },
    cecilia: { sai: 8, volta: 17, campo: 'medio', caca: 1, pausa: 1, coleta: 0, ponto: null },
    dario: { sai: 6, volta: 18, campo: 'alto', caca: 1.1, pausa: 1, coleta: 0, ponto: null },
    lia: { sai: 5, volta: 21, campo: 'alto', caca: 1.3, pausa: 0.5, coleta: 0, ponto: 'andarilho' },
    tome: { sai: 6, volta: 17, campo: 'baixo', caca: 1.2, pausa: 1, coleta: 0.8, ponto: 'ferreiro' },
    nara: { sai: 7, volta: 16, campo: 'baixo', caca: 0.9, pausa: 1.5, coleta: 0, ponto: 'curandeira' },
    ravi: { sai: 6, volta: 18, campo: 'medio', caca: 1.1, pausa: 1, coleta: 0.75, ponto: 'reset' },
    isolda: { sai: 9, volta: 18, campo: 'medio', caca: 1, pausa: 1.4, coleta: 0, ponto: 'alquimista' },
    bia: { sai: 5, volta: 19, campo: 'baixo', caca: 1.2, pausa: 0.8, coleta: 0.8, ponto: 'comerciante' },
    caio: { sai: 7, volta: 17, campo: 'baixo', caca: 0.8, pausa: 1.2, coleta: 0, ponto: 'lider' },
    maya: { sai: 18, volta: 3, campo: 'alto', caca: 1.2, pausa: 1, coleta: 0, ponto: 'alquimista' },
    jonas: { sai: 8, volta: 17, campo: 'medio', caca: 1, pausa: 1.6, coleta: 0.6, ponto: 'ferreiro' },
    lune: { sai: 8, volta: 15, campo: 'baixo', caca: 0.6, pausa: 1.5, coleta: 0, ponto: 'curandeira' },
    breno: { sai: 5, volta: 20, campo: 'longe', caca: 1.4, pausa: 0.6, coleta: 0, ponto: 'andarilho' },
    helena: { sai: 5, volta: 18, campo: 'alto', caca: 1.1, pausa: 1, coleta: 0, ponto: 'lider' },
    pipo: { sai: 10, volta: 16, campo: 'medio', caca: 0.7, pausa: 2, coleta: 0, ponto: 'comerciante' },
    sora: { sai: 6, volta: 20, campo: 'longe', caca: 0.6, pausa: 0.4, coleta: 0, ponto: 'reset' },
    ulisses: { sai: 9, volta: 16, campo: 'alto', caca: 1, pausa: 1.8, coleta: 0, ponto: 'lider' },
    mel: { sai: 9, volta: 15, campo: 'baixo', caca: 0.8, pausa: 2, coleta: 0.6, ponto: 'comerciante' },
    theo: { sai: 10, volta: 22, campo: 'medio', caca: 1, pausa: 1, coleta: 0, ponto: 'alquimista' },
    ayla: { sai: 7, volta: 19, campo: 'longe', caca: 1.2, pausa: 1, coleta: 0.7, ponto: 'reset' },
    gael: { sai: 16, volta: 2, campo: 'alto', caca: 1.3, pausa: 0.8, coleta: 0, ponto: 'andarilho' },
    rosamar: { sai: 5, volta: 20, campo: 'baixo', caca: 1.2, pausa: 0.8, coleta: 0.8, ponto: 'comerciante' },
  },
  coleta: { raio: 260, opcoes: 6, cada: 6 }, // até onde procura lugar de coleta a partir da vila; entre quantos sorteia; s entre buscas
};

// ---------- os bots no leilão (André 2026-11-21: "queria que eles participassem da Action House") ----------
// Código em shared/leilao-bots.js; o preço de mercado e a inflação em shared/leilao.js. Cada bot olha o leilão do Otávio
// olhadasDia vezes por dia do jogo, quando está na vila (de longe, como a venda na loja): retira o que vendeu, compra o que
// precisa e anuncia o que sobra. Só anúncio: nada de troca entre eles.
// Ouro em três partes (plano aprovado 2026-11-21): META = o preço de mercado da próxima grande melhoria (a peça mais fraca
// do corpo uma raridade acima). POUPANÇA: a fração "poupa" de tudo o que ele ganha vai para ela e só sai para peça de
// raridade maior. ESSENCIAL: essencial do ouro, para material de evoluir/reforçar e conserto. LIVRE: só o que passa de
// livre x a meta, para consumível e item genérico. Meta acima de metaCara x o ouro todo: espera (ou evolui a peça na forja).
// Comprar ou farmar: custo de farmar 1 unidade = (ouro que ganharia caçando por hora / unidades por hora) + vigor; compra se
// o anúncio sai mais barato que isso (x compra), ou se está sem vigor (até semVigorX mais caro).
// TABELA DE PERSONALIDADE (para o relatório de cada bot): poupa = parte da renda que vai para a poupança; ganancia = quanto
// acima do mercado ele anuncia; compra = vontade de comprar em vez de farmar; farma = o quanto acha farmar barato; texto =
// o jeito dele no comércio. O jeito de luta fica em CEREBRO.jeitos, o de guerra em AMIGA.guerra, o horário em NPC_VIDA.rotina.
export const LEILAO_BOT = {
  olhadasDia: [2, 3], horas: 24, maxAnuncios: 8, compraMax: 2,
  // André 2026-11-24 ("equipamento pra caramba na bag dele... cheio de tomo"): guarda para o leilão no máximo isso; o resto
  // vai para a loja na volta. Tomo: 1 de cada habilidade que ainda pode ler fica; os outros vão ao leilão (pelo menos 1 por olhada)
  guardaEquip: 8, guardaTomos: 4,
  acima: [0.05, 0.15], escasso: 1, // anuncia de 5% a 15% acima do mercado; com até "escasso" anúncio igual, vai no topo
  caroDemais: 1.3, // não paga mais que 30% acima do preço de mercado
  // PREÇO QUE SOBE COM A RIQUEZA (André 2026-12-02: "à medida que as pessoas vão entrando no dinheiro, eles vão aceitando um
  // preço mais caro pelas coisas"), para TODO bot: material do próprio reforço/evolução e, no líder de clã bot, o material do
  // clã (carrinho, galão e próximo nível, pago com o fundo do clã e guardado no Baú do Clã). riqueza = ouro sobrando / preço do
  // lote; até `de`x paga só até o custo de farmar; cada vez que a riqueza dobra acima disso aceita `passo` a mais, no máximo
  // `teto`. Por dia, gasta no máximo `dia` do ouro sobrando em compra acima do custo de farmar. Sem vigor vale o maior dos
  // dois limites (farmar.semVigorX), nunca a soma. shared/regra-bot.js sobrePrecoBot
  riqueza: { de: 2, passo: 0.1, teto: 0.5, dia: 0.2 },
  essencial: 0.1, livre: 1.5, metaMin: 300, metaCara: 3,
  reserva: { padrao: 20, pedra: 50, lenha: 50, minerio_ferro: 30, minerio_cobre: 30, carvao: 30, cristal: 20 }, // estoque que guarda de cada material
  // André 2026-11-24 (mais variedade no leilão, os 4 itens aprovados): das maxAnuncios vagas, `vagas.recurso` são só de
  // recurso e `vagas.consumivel` de poção/comida (o resto: peça, Tomo, outro material). Antes de vender recurso na loja,
  // o bot (e o líder com a sobra do baú) olha o leilão: com menos de `pouco` anúncios daquele item, anuncia; senão, loja.
  // Poção/comida só vai ao leilão o que passa de `guardaConsumivel`.
  vagas: { recurso: 3, consumivel: 1 }, pouco: 3,
  recursos: ['minerio_ferro', 'minerio_cobre', 'pedra', 'lenha', 'carvao', 'couro', 'tecido'],
  guardaConsumivel: { pocao: 30, pocao_mana: 30, comida: 10 },
  farmar: { ouroHoraNivel: 30, unidadesHora: 60, vigorUnidade: 1, semVigor: 5, semVigorX: 2 },
  jeitos: {
    padrao: { poupa: 0.7, ganancia: 1, compra: 1, farma: 1, texto: 'Equilibrado: poupa 70% e anuncia no meio da faixa.' },
    cecilia: { poupa: 0.6, ganancia: 0.9, compra: 1.3, farma: 0.8, texto: 'Compradora: poupa só 60%, prefere comprar a farmar e anuncia um pouco mais barato.' },
    dario: { poupa: 0.8, ganancia: 1.3, compra: 0.8, farma: 1.3, texto: 'Ganancioso: poupa 80%, anuncia caro e prefere farmar a pagar.' },
    lia: { poupa: 0.65, ganancia: 1.1, compra: 1.2, farma: 0.9, texto: 'Impaciente: compra na hora o que quer e não espera o preço cair.' },
    kira: { poupa: 0.7, ganancia: 1, compra: 1, farma: 1.1, texto: 'Prática: compra o que serve para lutar e farma o resto.' },
    rufo: { poupa: 0.6, ganancia: 1.25, compra: 1.1, farma: 0.9, texto: 'Encrenqueiro: gasta fácil e cobra caro de quem compra dele.' },
    lis: { poupa: 0.75, ganancia: 1.1, compra: 0.9, farma: 1, texto: 'Estrategista: guarda bem e só compra quando o preço compensa.' },
    gael: { poupa: 0.7, ganancia: 1.05, compra: 0.85, farma: 1.25, texto: 'Caçador: farma quase tudo sozinho e vende o que sobra da caça.' },
  },
};

// Cérebro por regras dos NPCs (André 2026-11-11, estilo bots do WoW; motor em shared/cerebro.js). Por enquanto só no
// combate da Cecília e do Dario no time. pensar: decisões por segundo. trocaMin: s entre trocas de arma. trocar/ficar:
// nota do cajado para pegar / continuar com ele. longe: m do alvo que puxa para o cajado. magia: distância que quem está
// de cajado mantém [min, ideal, max]. recuar: m que se afasta do golpe carregado. preparoPerto: m do monstro que
// prepara o golpe para contar como perigo. agrupados: raio em volta do alvo que conta monstros juntos.
// jeitos: coragem (0 a 1), cuidado com os outros (0 a 1) e gosto pelo cajado (0 a 1) de cada NPC.
// regras: { id, pri, quando: [[sentido, op, valor]], faca, por, texto } (o mesmo formato das dicas que vão virar regra).
export const CEREBRO = {
  pensar: 4, trocaMin: 6, trocar: 0.5, ficar: 0.4, longe: 6, magia: [4.5, 7, 8.5], basicoCd: 0.9, recuar: 0.9, preparoPerto: 3.2, agrupados: 3.5,
  jeitos: {
    cecilia: { coragem: 0.75, cuidado: 0.5, cajado: 0.25 }, // brincalhona e corajosa: espada na cara
    dario: { coragem: 0.6, cuidado: 0.85, cajado: 0.35 }, // calmo e leal: protege quem está apanhando
    // a Geada (Chama x Geada, André 2026-11-18): Kira na espada, Rufo pula na briga, Lis no cajado de longe
    kira: { coragem: 0.8, cuidado: 0.6, cajado: 0.15 },
    rufo: { coragem: 0.95, cuidado: 0.2, cajado: 0.1 },
    lis: { coragem: 0.45, cuidado: 0.9, cajado: 0.95 },
    // os 20 aventureiros (lista aprovada pelo André 2026-11-11)
    lia: { coragem: 0.9, cuidado: 0.3, cajado: 0.2 },
    tome: { coragem: 0.7, cuidado: 0.6, cajado: 0.1 },
    nara: { coragem: 0.4, cuidado: 1, cajado: 0.8 },
    ravi: { coragem: 0.8, cuidado: 0.5, cajado: 0.1 },
    isolda: { coragem: 0.5, cuidado: 0.4, cajado: 1 },
    bia: { coragem: 0.4, cuidado: 0.7, cajado: 0.4 },
    caio: { coragem: 0.3, cuidado: 0.8, cajado: 0.5 },
    maya: { coragem: 0.7, cuidado: 0.2, cajado: 0.7 },
    jonas: { coragem: 0.6, cuidado: 0.7, cajado: 0.1 },
    lune: { coragem: 0.2, cuidado: 0.8, cajado: 0.9 },
    breno: { coragem: 0.7, cuidado: 0.5, cajado: 0.3 },
    helena: { coragem: 0.9, cuidado: 0.7, cajado: 0.4 },
    pipo: { coragem: 0.3, cuidado: 0.3, cajado: 0.4 },
    sora: { coragem: 0.6, cuidado: 0.5, cajado: 0.6 },
    ulisses: { coragem: 0.8, cuidado: 0.6, cajado: 0.2 },
    mel: { coragem: 0.3, cuidado: 0.9, cajado: 0.5 },
    theo: { coragem: 0.6, cuidado: 0.3, cajado: 1 },
    ayla: { coragem: 0.6, cuidado: 0.5, cajado: 0.6 },
    gael: { coragem: 0.8, cuidado: 0.3, cajado: 0.2 },
    rosamar: { coragem: 0.5, cuidado: 0.6, cajado: 0.5 },
    padrao: { coragem: 0.5, cuidado: 0.5, cajado: 0.3 },
  },
  regras: [
    { id: 'pocao', pri: 100, quando: [['vida', '<', '$limPocao'], ['temPocao', '=', true], ['pocaoPronta', '=', true]], faca: 'pocao', texto: 'beber poção com pouca vida' },
    { id: 'curaSi', pri: 95, quando: [['vida', '<', '$limCuraSi'], ['curaPronta', '=', true], ['pocaoPronta', '=', false]], faca: 'curarSi', texto: 'usar Cura em si quando a poção está recarregando' },
    { id: 'curaAliado', pri: 90, quando: [['aliadoVida', '<', '$limCura'], ['aliadoPerto', '=', true], ['curaPronta', '=', true]], faca: 'curarAliado', texto: 'curar aliado que está mal' },
    { id: 'fugir', pri: 85, quando: [['vida', '<', '$limFugir'], ['temPocao', '=', false]], faca: 'fugir', texto: 'sem poção e quase caindo: correr para perto do dono' },
    { id: 'sairDaArea', pri: 82, quando: [['naAreaDePerigo', '=', true]], faca: 'sairDaArea', texto: 'sair da área marcada no chão (skill de boss, poça)' },
    { id: 'recuarChefe', pri: 80, quando: [['preparando', '=', true], ['preparoChefe', '=', true]], faca: 'recuar', texto: 'sair da frente do golpe carregado do chefe' },
    { id: 'recuarFraca', pri: 75, quando: [['preparando', '=', true], ['vida', '<', '$limRecuar']], faca: 'recuar', texto: 'sair da frente do golpe carregado com pouca vida' },
    { id: 'proteger', pri: 60, quando: [['aliadoApanhando', '=', true], ['apanhandoVida', '<', '$limProteger']], faca: 'proteger', texto: 'ir no monstro que bate no aliado' },
    { id: 'atacar', pri: 50, quando: [['temAlvo', '=', true]], faca: 'atacar', texto: 'atacar com a arma da situação' },
  ],
  // Dica vira regra (entrega 2, André 2026-11-11: "recua quando o chefe levantar o braço"): a IA é chamada UMA vez e só pode
  // montar a regra com estes sentidos e ações (o servidor confere tudo em cerebro.js validarRegra). A dica vale para todo
  // mundo que estiver com aquele NPC. tipo: n = número, b = sim/não, a = arma ('Espada' ou 'Magia').
  sentidos: {
    vida: { tipo: 'n', texto: 'minha vida, de 0 a 1 (0.3 = 30%)' },
    mana: { tipo: 'n', texto: 'minha mana, de 0 a 1' },
    aliadoVida: { tipo: 'n', texto: 'vida do aliado do time mais machucado, de 0 a 1' },
    apanhandoVida: { tipo: 'n', texto: 'vida do aliado que está apanhando, de 0 a 1' },
    distAlvo: { tipo: 'n', texto: 'metros até o monstro que eu ataco' },
    pertoDeMim: { tipo: 'n', texto: 'quantos monstros estão a até 3 m de mim' },
    agrupados: { tipo: 'n', texto: 'quantos monstros estão juntos em volta do alvo' },
    alvoAcima: { tipo: 'n', texto: 'quantos níveis o monstro está acima de mim (negativo = abaixo)' },
    temAlvo: { tipo: 'b', texto: 'tem monstro para atacar' },
    alvoChefe: { tipo: 'b', texto: 'o monstro que eu ataco é chefe' },
    temPocao: { tipo: 'b', texto: 'tenho poção na mochila' },
    preparando: { tipo: 'b', texto: 'um monstro está com o braço levantado (golpe carregado) vindo em mim' },
    preparoChefe: { tipo: 'b', texto: 'quem está com o braço levantado é chefe' },
    naAreaDePerigo: { tipo: 'b', texto: 'estou dentro da área marcada no chão (skill de boss, poça)' },
    aliadoApanhando: { tipo: 'b', texto: 'um aliado está apanhando de um monstro' },
    arma: { tipo: 'a', texto: 'a arma na mão agora: "Espada" ou "Magia" (cajado)' },
  },
  acoes: {
    pocao: 'beber poção', curarSi: 'usar Cura em mim', curarAliado: 'chegar perto e usar Cura no aliado mais machucado',
    fugir: 'correr para perto do dono', recuar: 'recuar para longe do monstro', proteger: 'atacar o monstro que bate no aliado',
    atacar: 'atacar normal', usarCajado: 'pegar o cajado e atacar de longe', usarEspada: 'pegar a espada e atacar de perto',
    naoAtacar: 'não atacar, ficar perto do dono',
  },
  // max: dicas por NPC (passou, sai a mais velha). pri: prioridade que a dica ganha (acima de atacar e de proteger, abaixo
  // da poção; o resto das regras fica no meio). por: segundos que dura a ação (recuar, trocar arma). texto: letras da frase.
  // skills: as mesmas do jogador (as do Quimera, HABS em shared/progresso.js, André 2026-11-11: "é pra deixar igual ao
  // que eu uso"). As barras do NPC: as da espada e do cajado do padrão, com a Cura da Floresta no lugar do Abraço do Vórtice
  // e do Salto Arcano (ele não usa joystick). Cada skill só sai a partir do nível dela (libera), como para o jogador.
  // basicoCd (acima): s entre dois ataques básicos do NPC (o jogador pode a cada 0,5 s; com 20 NPCs isso enchia a tela de
  // Faísca e pesava no celular).
  barras: {
    espada: ['corte_duplo', 'giro', 'golpe_esmagador', 'pisao_sismico', 'investida', 'cura_floresta'],
    cajado: ['bola_fogo', 'anel_chamas', 'cura_floresta', 'meteoro', 'nova_gelo', 'raio_cadeia'],
  },
  dicas: { max: 12, pri: 88, priMin: 55, priMax: 99, por: [0.3, 8], porPadrao: 1.2, texto: 90, condicoes: 4 },
  falas: {
    aprendeu: 'Beleza, anotado! Agora eu vou {regra}.',
    trocou: 'Ah, mudou? Fechou: agora eu vou {regra}.',
    naoEntendi: ['Hm, não entendi como fazer isso na luta. Fala de outro jeito?', 'Essa eu não peguei... explica de novo, tipo "quando X, faz Y"?'],
    lista: 'O que eu aprendi: {lista}.',
    nenhuma: 'Ainda não aprendi nenhuma dica. Me ensina alguma!',
    esqueci: 'Pronto, esqueci.',
  },
  // Aprender com a morte (entrega 4, André 2026-11-11; sem IA): quando o NPC cai, olha o que estava acontecendo e mexe
  // nos próprios limites. Vale para os 22, cada um aprende sozinho. passo: quanto cada queda mexe; max: até onde vai;
  // acima: o monstro que derrubou estava X níveis acima (caça mais baixo); cercado: X monstros em volta (foge mais cedo);
  // esquece: a cada nível que sobe, a lição perde essa parte (para ele não virar medroso para sempre).
  morte: {
    passo: { pocao: 0.06, fugir: 0.05, recuar: 0.08, acima: 1, pocoes: 1 },
    max: { pocao: 0.2, fugir: 0.15, recuar: 0.25, acima: 3, pocoes: 3 },
    acima: 2, cercado: 3, esquece: 0.25,
    falas: {
      pocao: 'Caí com poção na mochila... da próxima eu bebo mais cedo.',
      pocoes: 'Acabou a poção bem na hora. Vou levar mais da próxima vez.',
      acima: 'Esse era forte demais para mim. Vou caçar coisa do meu tamanho por um tempo.',
      fugir: 'Me cercaram... da próxima eu saio antes de ficar cercado.',
      recuar: 'Aquele golpe grande me pegou. Vou ficar mais esperto com o braço levantado e com a marca no chão.',
      nada: 'Da próxima eu presto mais atenção.',
    },
  },
};

// ---------- Progressão até o Nv 100 (André 2026-11-10: "o mapa vai começar não todo liberado... skills, craft, tudo
// com uma sequência de desbloqueio de acordo com o nível") ----------
// Plano aprovado: /mnt/project-files/progressao/plano-progressao-v1.md. Uma Névoa encantada cobre o mundo; cada missão
// principal (HISTORIA, em ordem) limpa um pedaço (ZONAS). Zona fechada = névoa visível no mundo e no mapa; quem tenta
// entrar recebe o aviso da missão e fica na borda (André escolheu "Névoa visível + aviso"; nada de parede invisível).
// Nada muda de lugar nem some: as zonas só ficam fechadas até a missão. Personagem que já existia (sem prog.hist) ganha
// as missões até o nível que já tem (shared/historia.js histPorNivel).
// ZONAS (André 2026-11-11: "tinham que ser regiões, não áreas tão pequenas e isoladas"; esboço aprovado:
// /mnt/project-files/progressao/regioes-v2.png): cada zona é uma REGIÃO inteira do mapa. O que não está em região
// nenhuma (a Vila da Clareira, R0) começa aberto. regiao = o contorno vem de shared/regioes.js, gerado por
// ferramentas/regioes/gerar.mjs (André 2026-11-11: "mais arredondada... como se fosse o raio"; desenho aprovado:
// /mnt/project-files/progressao/regioes-v3-arredondadas.png): as regiões crescem a partir da Vila, de bordas redondas.
// terra = a terra inteira (TERRAS, shared/mundo.js) mais `mar` m de mar em volta (a ilha). selo = a Caverna da Montanha.
// Antes eram círculos (2026-11-10) e depois retângulos (2026-11-11); o André pediu as trocas, por isso saíram.
export const ZONAS = [
  { id: '1b', nome: 'Campos do Leste', regiao: true },
  { id: '1c', nome: 'Bosque do Sul e Lago Grande', regiao: true },
  { id: '1d', nome: 'Fundo do Leste', regiao: true },
  { id: '1e', nome: 'Caverna da Montanha', selo: true },
  { id: '1f', nome: 'Terras dos Golens', regiao: true },
  { id: 'B1', nome: 'Oeste de Vael', regiao: true },
  { id: 'B2', nome: 'Norte de Vael', regiao: true },
  { id: 'B3', nome: 'Leste de Vael', regiao: true },
  { id: 'B4', nome: 'Sul de Vael e o Porto', regiao: true },
  { id: 'C', nome: 'Ilha do Meio', terra: 'ilha', mar: 25 },
  // a área da Mina Abandonada da Ilha (André 2026-12-05: "desbloqueada depois de 60"): um círculo de 23 m em volta dela (pega a entrada e o morro)
  // (MINAS_PVP.grandes mina_ferro_ilha), aberto pela missão c15 (Nv 60). Os bots não têm névoa (NPC_SEM_NEVOA).
  { id: 'C2', nome: 'Mina da Ilha', poligono: Array.from({ length: 40 }, (_, i) => [+(98 + Math.cos(i * Math.PI / 20) * 23).toFixed(1), +(584 + Math.sin(i * Math.PI / 20) * 23).toFixed(1)]) },
  { id: 'D1', nome: 'Aurora (oeste e a vila)', regiao: true },
  { id: 'D2', nome: 'Leste de Aurora', regiao: true },
  { id: 'D3', nome: 'Pico da Névoa', regiao: true },
];
// História principal v2 (André 2026-11-11: "Aethra: a Crônica da Névoa", plano aprovado, doc
// https://claude.ai/artifact/QT4yDTx9qNLTbL37XeZXJQ). A história vira capítulos (CAPITULOS) de missões com etapas
// (HISTORIA). A névoa, as regiões e os níveis em que elas abrem ficam iguais; cada região continua abrindo numa missão.
// Entrega 1: o Ato I inteiro (capítulos 1 a 5, Nv 1 a 12). Os capítulos 6 a 15 ainda são a missão de uma etapa de antes
// (h6 a h15) e viram capítulos completos nas próximas entregas. As missões h1 a h5 de antes viraram o Ato I (pedido do
// André: "elabore mais ainda... super atraente... todas as missões"), por isso saíram (remoção aprovada no plano).
//
// CAPITULOS: n, nome, nv (nível da primeira missão), ato, frase (cartão de abertura), diario (página do Diário na aba
// Missões, aparece depois do capítulo), rumores (recado de um personagem ao subir para o nível nv, depois do capítulo).
export const CAPITULOS = [
  { n: 1, nome: 'A manhã de névoa', nv: 1, ato: 'Ato I · Desperto na Névoa', frase: 'Ninguém lembra de onde você veio. Nem você.',
    diario: 'O Aldo me achou dormindo ao lado do poço, sem memória e com uma marca de estrela na mão. Uma parede de névoa lilás cerca a vila. Quem entra nela esquece tudo. No campo do leste, o Puglin Rei largou um fragmento rúnico que brilhou junto com a minha marca e sussurrou: "a estrela acordou".',
    rumores: [{ nv: 2, quem: 'Tomás', texto: 'A minha bigorna rachou sozinha esta noite. Passa aqui na forja quando chegar no Nv 3.' }] },
  { n: 2, nome: 'A bigorna rachada', nv: 3, ato: 'Ato I · Desperto na Névoa', frase: 'O ferro também guarda segredos.',
    diario: 'Remendei a bigorna do Tomás com cobre. Dentro da rachadura tinha uma lasca de cristal azul que "veio do sul, de muito longe". Aprendi a forja, a banca da Rosa e a montar o meu jeito de lutar. A carroça de mercadoria da Rosa está atrasada há três semanas.',
    rumores: [{ nv: 4, quem: 'Bento', texto: 'Os lobos uivaram a noite inteira. Nunca uivam assim. No Nv 5 a gente conversa.' }] },
  { n: 3, nome: 'Presa-de-Prata', nv: 5, ato: 'Ato I · Desperto na Névoa', frase: 'Na noite da Névoa, até os lobos têm dono.',
    diario: 'Com o Bento, fiz uma coleira de ferro e couro e cansei o lobo alfa numa noite de lua. Presa-de-Prata me aceitou. No pescoço dele havia uma coleira de runas pretas, quebrada: alguém tentou prender o lobo com magia da Névoa.',
    rumores: [{ nv: 6, quem: 'Irmã Lúcia', texto: 'Mais dois aldeões acordaram sem lembrar o próprio nome. Vou precisar de você no Nv 8.' },
      { nv: 7, quem: 'Aldo', texto: 'Tem terra boa nas Terras da Estrada. Quando chegar a hora, conversamos.' }] },
  { n: 4, nome: 'Os que esquecem', nv: 8, ato: 'Ato I · Desperto na Névoa', frase: 'A Névoa não mata. Ela apaga.',
    diario: 'Abri a estrada do sul vencendo Brasa, a Mãe-Imp. O Nico me ensinou a pescar no Lago Grande, comprei meu terreno ao lado da Cecília e do Dario e assei peixe para o remédio da Lúcia. O aldeão curado lembrou de encapuzados de olhos cinzentos levando a carroça da Rosa para o leste.',
    rumores: [{ nv: 9, quem: 'Nico', texto: 'Tem água borbulhando diferente no meio do Lago Grande. Só dá pra chegar de barco.' },
      { nv: 10, quem: 'Mestre Ivo', texto: 'Você já pode evoluir peças para Rara. Pergunte ao Tomás.' },
      { nv: 11, quem: 'Rosa', texto: 'Se achar a minha carroça, a casa te paga. Fale comigo no Nv 12.' }] },
  { n: 5, nome: 'A caravana perdida', nv: 12, ato: 'Ato I · Desperto na Névoa', frase: 'Encapuzados de olhos cinzentos. Quem são eles?',
    diario: 'Segui as rodas da carroça da Rosa pelo Bosque do Sul até Sombra, um lobo da Névoa que a guardava. Salvei a lenha num pack, aprendi a destruir, evoluir e reforçar, e de barquinho achei no meio do lago o diário do condutor: "Eles abriram caminho até a montanha. O selo de lá vai ser o primeiro a cair."',
    rumores: [{ nv: 14, quem: 'Gaspar', texto: 'A pedra do selo, aqui na montanha, está quente. Nunca esteve.' },
      { nv: 15, quem: 'Bráulio', texto: 'Pago bem por couro no sudeste, mas a pé ninguém chega.' },
      { nv: 16, quem: 'Cecília', texto: 'Bora testar a sua espada nos Puglins do Nv 15?' },
      { nv: 17, quem: 'Mestre Ivo', texto: 'Aquela lasca de cristal do Tomás... preciso falar com você. Venha quando chegar no Nv 18.' }] },
  { n: 6, nome: 'Debaixo da montanha', nv: 15, ato: 'Ato II · O primeiro selo', frase: 'O primeiro selo está cedendo.',
    diario: 'Levantei uma casa de verdade no meu terreno e dormi debaixo do meu próprio teto. Com a Dona Sálvia fiz horta e sopa para quem ia descer na montanha. Com o passe do Gaspar e alguém do time, desci na Caverna da Montanha: no Trono do Warrok o trono estava vazio e um encapuzado de máscara guardava o selo rachado. Quando toquei o selo, vi uma mulher de cabelo prateado segurando uma luz pequena. Ela chorava: "Me perdoa."',
    rumores: [{ nv: 20, quem: 'Malaquias', texto: 'Metal parado não dá dinheiro. Preciso de alguém com rodas. Passa aqui.' },
      { nv: 21, quem: 'Tomás', texto: 'A sua lasca de cristal está quente de novo. Igual àquela pedra do selo.' },
      { nv: 22, quem: 'Bráulio', texto: 'Uns encapuzados passaram pelo sudeste. Não pagaram nada e levaram couro.' },
      { nv: 23, quem: 'Dario', texto: 'Máscara cinza? Já vi uma dessas. Faz muito tempo. Deixa pra lá.' }] },
  { n: 7, nome: 'Rodas para o sudeste', nv: 20, ato: 'Ato II · O primeiro selo', frase: 'Além do leste, os golens acordaram.',
    diario: 'Montei o carrinho e levei metal do Malaquias até o Nico. Os batedores do Aldo foram atacados no sudeste por um Velado de capuz e espada: agora eles têm nome. Com lenha para o Bráulio, aprendi a cuidar das rodas, e derrubei Brasa-Antiga, um golem do tamanho de uma casa. Do alto do morro, alguém de capa cinza assistia.',
    rumores: [{ nv: 28, quem: 'Gaspar', texto: 'Um homem de capa cinza passou pela boca da caverna e perguntou por você. Pelo nome.' },
      { nv: 29, quem: 'Cecília', texto: 'Se esse tal de capa cinza aparecer, eu vou junto. Nem discute.' }] },
  { n: 8, nome: 'A Lâmina Cinzenta', nv: 28, ato: 'Ato II · O primeiro selo', frase: 'Quem segura a névoa do oeste?',
    diario: 'Fiz uma peça Épica com reforço, o meu Colar de Estrela e ensopado para a caçada. Com o time, derrubei o Warrok e o oeste abriu. Depois veio ele: Kael, a Lâmina Cinzenta. Lutou comigo até a metade e parou: "Você não lembra mesmo de mim... Ela vai gostar de saber." Na Chave do Oeste vi um salão de cristal onde vozes cantavam um nome: Aethra. O Mestre Ivo me chamou de Sentinela da Ordem.',
    rumores: [{ nv: 32, quem: 'Abel', texto: 'No Posto do Oeste todo mundo fala de você. E de um homem de capa cinza.' },
      { nv: 34, quem: 'Bento', texto: 'Andei pelo oeste. O rio está cinza de manhã. Nunca foi.' },
      { nv: 35, quem: 'Tomás', texto: 'Aprendiz da Ordem? O Ivo nunca contou isso pra ninguém.' },
      { nv: 36, quem: 'Dario', texto: 'Kael... Esse nome eu conheço. Me deixa pensar.' }] },
  { n: 9, nome: 'A trilha da serra', nv: 33, ato: 'Ato III · As estradas de Vael', frase: 'O norte guarda o caminho das grutas.',
    diario: 'Montei na Presa-de-Prata e segui a estrada do oeste até a Vila do Rio Claro. O totem acendeu sob a minha marca, o Capitão Heitor me recebeu e a Mirela agora vive lá. Na Casa do Comércio o Otávio me ensinou a vender e comprar. Levei Doce de Abóbora do Abel até o Pedrão, pesquei uma máscara de Velado no rio cinza e venci a Velada Tecelã. Pedra-Viva caiu e a trilha do norte abriu: lá do alto, uma luz roxa pisca dentro da serra, e alguém canta.',
    rumores: [{ nv: 39, quem: 'Dario', texto: 'Aquele canto da serra... o meu irmão ouvia igual. Me leva lá. Por favor.' }] },
  { n: 10, nome: 'O selo que caiu', nv: 40, ato: 'Ato III · As estradas de Vael', frase: 'Um selo caiu. Outros vão cair.',
    diario: 'No Pouso da Serra, a Úrsula me falou da gruta que canta. Achei um pingente quebrado: era do irmão do Dario. Dentro da gruta, o Kael quebrou o selo na minha frente. Nos pedaços vi muitas mãos de capa azul numa porta de pedra: "Dorme. Quando os selos caírem, você acorda." A Mestra Iara refez o meu jeito de lutar, o Malaquias reforçou a Ponte dos Juncos e a Mirela fez a tinta das runas. O Dario, na beira do rio: "Meu irmão não sabe quem eu sou."',
    rumores: [{ nv: 43, quem: 'Mirela', texto: 'Se a Névoa come memória, talvez dê para devolver. Preciso de tempo, e de coisas raras.' },
      { nv: 45, quem: 'Bento', texto: 'Na Ponte dos Juncos tem outra pedra que brilha. Igual à do Rio Claro.' },
      { nv: 46, quem: 'Aldo', texto: 'Preciso que uma carta chegue ao Porto de Vael. Ninguém volta de lá faz anos. Fale comigo no Nv 47.' }] },
  { n: 11, nome: 'A carta para o Porto', nv: 45, ato: 'Ato III · As estradas de Vael', frase: 'O mar espera do outro lado.',
    diario: 'No Juncal toquei o terceiro totem. Levei a carta do Aldo pela estrada, passei pela emboscada dos Velados e venci Maíra, a Velada da Maré. No Porto de Vael, a Capitã Odete e a Dona Marta tinham esquecido que o continente existia. Levei conservas do Porto até o Abel. Agora me chamam de Voz das Estradas. Toda noite, uma luz roxa sai da Gruta dos Juncos e vai para o mar.',
    rumores: [{ nv: 49, quem: 'Nico', texto: 'Barquinho no mar? Só louco. Eu iria.' },
      { nv: 50, quem: 'Tomás', texto: 'Mítico. Nunca forjei um Mítico na vida. Me traz um?' }] },
  { n: 12, nome: 'A luz roxa', nv: 50, ato: 'Ato IV · O mar esquecido', frase: 'No meio do mar, uma luz roxa.',
    diario: 'Entrei na Gruta dos Juncos de noite e derrubei Bocarra, o Maw da Gruta. Desta vez cheguei antes dos Velados: segurei o selo do mar com a marca até ele fechar. Vi uma moça de cabelo prateado ensinando uma luz pequena a acender uma vela: "Viu? Luz não precisa ter medo." A Ilha do Meio voltou ao horizonte. Atravessei de barquinho e a Maré, quando viu a minha mão, contou de um rapaz de capa cinza que passou de barco carregando alguém dormindo. Alguém com uma estrela na mão.',
    rumores: [{ nv: 54, quem: 'Cecília', texto: 'Sonhei com uma cidade de luz. Nunca vi uma cidade assim... mas eu sabia o caminho.' },
      { nv: 57, quem: 'Capitã Odete', texto: 'Navio de verdade, só com 40 mil de ouro. Vai juntando.' }] },
  { n: 13, nome: 'O cais de Aurora', nv: 54, ato: 'Ato IV · O mar esquecido', frase: 'Uma cidade inteira esquecida.',
    diario: 'Fiz o Pack de Pérolas com a Maré e o navio da Ordem com a Capitã Odete. Na Gruta da Ilha, o Kael quis a minha estrela. O Dario entrou na frente: "Kael, sou eu." O Kael fugiu e deixou cair uma insígnia de aprendiz da Ordem. No selo vi um rapaz de capa cinza me carregando por uma estrada de névoa: "Aguenta. Tem uma vila logo ali." O Mestre Ivo: "Kael foi meu aprendiz. O melhor que eu tive." Venci o Abissal e levei pérolas no porão até o Cais de Aurora. A Cecília conhece essa cidade sem nunca ter vindo.',
    rumores: [{ nv: 66, quem: 'Sálvio', texto: 'Só a praça de Aurora tem gente. Mas à noite as janelas das casas vazias acendem sozinhas.' }] },
  { n: 14, nome: 'As janelas acesas', nv: 68, ato: 'Ato V · Aurora', frase: 'Alguém acendeu as janelas de Aurora.',
    diario: 'Em Aurora, de noite, achei três ecos: um brinquedo, uma coroa partida e uma carta da Vesper: "Se eu acender o Coração mais uma vez, todos voltam." A Cecília achou a casa da avó dela, consertamos juntos e ela me deu o Colar de Estrela. A Mirela fez o Catalisador da Memória. Na Gruta da Serra de Aurora, o Dario chamou o irmão e o catalisador fez o resto. O Kael caiu de joelhos: "Dario?" Foi ele que me deixou no poço. Lembrou de tudo e mesmo assim escolheu a Geada. Fugiu, e eu e o time seguramos o selo. Na memória do selo, a Vesper jovem embalava uma luz pequena: "Vou te chamar de Aethra. Como a estrela."',
    rumores: [{ nv: 81, quem: 'Fagulha', texto: 'Quem anda acendendo as pedras do leste? Toda noite uma acende sozinha.' },
      { nv: 83, quem: 'Kael', texto: 'O último selo fica no Morro do Véu. A Geada chega lá antes da Chama.' }] },
  { n: 15, nome: 'O último selo', nv: 84, ato: 'Ato V · Aurora', frase: 'O Pico da Névoa chama.',
    diario: 'Levei Brasa Viva da Vila do Véu até a Clareira e o Tomás gravou a estrela na minha lâmina. No Morro do Véu, depois do Arauto, a Vesper apareceu: congelou todo mundo com um gesto e quebrou o último selo. O Mestre Ivo se pôs na minha frente e saiu ferido. A última memória contou a verdade: uma estrela caiu, uma lasca dela virou uma criança de luz, e a Vesper a achou. Eu sou o último fragmento vivo de Aethra. Com o elixir da Lúcia, o Mestre Ivo ficou de pé e abriu o caminho do Pico.',
    rumores: [{ nv: 96, quem: 'Cecília', texto: 'Se ela fizer todo mundo esquecer de você, eu vou lembrar. Prometo.' },
      { nv: 97, quem: 'Dario', texto: 'O Kael mandou recado pela Kira: na guerra, não vai me poupar. Nem eu a ele.' },
      { nv: 98, quem: 'Aldo', texto: 'Te achei no poço. Volta pra cá depois, tá? Fale comigo.' }] },
  { n: 16, nome: 'O Coração de Cristal', nv: 98, ato: 'Final · Estrela de Aethra', frase: 'A Névoa acaba onde começou.',
    diario: 'Me despedi de todos e subi com o time até o Último Pouso. O Kael e a Geada subiram antes, atrás do Coração. Na Gruta da Névoa derrubamos o Sentinela de Cristal e, no Coração, a Vesper: fogo, gelo e raio, depois a Névoa fazendo meus amigos esquecerem de mim. A Cecília lembrou primeiro, como prometeu. Caída, a Vesper me olhou: "Aethra... você cresceu." Encostei a marca no Coração e a rachadura fechou com a minha luz. A névoa sumiu do céu. Mas o Mestre Ivo olhou além da cordilheira: a estrela não caiu sozinha. Continua...',
    rumores: [] },
];
// Cenas da história (André 2026-11-11: "acrescenta cinemáticas em algumas missões"). Não é vídeo gravado: roda dentro
// do jogo, com a câmera andando em volta do herói de verdade (a cara, a roupa e a arma de agora) e dos NPCs, com faixas
// de cinema, legenda e o botão Pular (godot-prototipo/cinematica.gd). O servidor manda { t: 'cena', id } na hora certa.
// heroi: onde o herói fica (pos [x, z] no mundo, ry em radianos, deitado = começa caído e levanta na tomada 'levantar').
// npcs: quem vira para o herói. Tomadas: d = segundos; de/para = câmera { p: [x, y, z], o: [x, y, z] } (o = para onde
// olha; y conta da altura do herói; com rel: true, x e z contam a partir do herói); fala = [quem, texto] (quem vazio =
// narração; {nome} = o nome do herói); preto = a tomada começa saindo do preto; acao = 'levantar'.
const POCO_H = [-4.2, -15.6]; // ao lado do poço da praça, de frente para o Aldo
export const CENAS = {
  acordar: { nome: 'Acordar', heroi: { pos: POCO_H, ry: -2.6, deitado: true }, npcs: ['lider'], tomadas: [
    { d: 4.6, preto: 1.4, de: { p: [24, 24, 14], o: [-6, 0.5, -14] }, para: { p: [9, 10, -2], o: [-5.5, 0.4, -14.8] }, fala: ['', 'Ninguém lembra de onde você veio.'] },
    { d: 3.2, de: { p: [-2.5, 0.65, -14.6], o: [-4.2, 0.2, -15.6] }, para: { p: [-2.9, 0.55, -14.9], o: [-4.2, 0.2, -15.6] }, fala: ['', 'Nem você.'] },
    { d: 4.4, acao: 'levantar', de: { p: [-1.7, 1.0, -14.5], o: [-4.2, 0.8, -15.6] }, para: { p: [-1.9, 1.5, -14.4], o: [-4.2, 1.35, -15.6] } },
    { d: 4.0, de: { p: [-2.9, 1.75, -14.4], o: [-6, 1.45, -18.6] }, para: { p: [-3.15, 1.7, -14.65], o: [-6, 1.45, -18.6] }, fala: ['Aldo', 'Te achei aqui ao amanhecer, dormindo do lado do poço.'] },
    { d: 2.4, de: { p: [-6.0, 1.7, -17.55], o: [-4.2, 1.45, -15.6] }, para: { p: [-5.9, 1.68, -17.4], o: [-4.2, 1.45, -15.6] }, fala: ['Aldo', 'Lembra do seu nome?'] },
    { d: 2.2, de: { p: [-5.9, 1.68, -17.4], o: [-4.2, 1.45, -15.6] }, para: { p: [-5.8, 1.66, -17.25], o: [-4.2, 1.45, -15.6] }, fala: ['{nome}', '...{nome}.'] },
    { d: 3.6, de: { p: [-1.2, 1.6, -19.4], o: [-5.1, 1.2, -17.1] }, para: { p: [-0.9, 1.9, -18.5], o: [-5.1, 1.2, -17.1] }, fala: ['Aldo', 'Pelo menos isso. Venha, fale comigo: tem muita coisa que você precisa saber.'] },
  ] },
  // As outras cenas (André 2026-11-11: "faz as outras, depois eu vou corrigindo"): tocam no fim de uma etapa, onde o herói
  // estiver. rel: 'heroi' = câmera em volta do herói, girada com ele (z para a frente dele); branco: memória (a tela some
  // no branco e a legenda conta); fx: brilho na mão do herói.
  fragmento: { nome: 'O fragmento', tomadas: [
    { d: 3.0, rel: 'heroi', fx: 'brilho', de: { p: [0.9, 1.3, 1.8], o: [0, 0.9, 0] }, para: { p: [0.6, 1.45, 1.4], o: [0, 1.0, 0] }, fala: ['', 'O fragmento brilha junto com a marca da sua mão.'] },
    { d: 3.4, rel: 'heroi', de: { p: [0.18, 1.66, 0.95], o: [0, 1.6, 0] }, para: { p: [0.12, 1.66, 0.78], o: [0, 1.6, 0] }, fala: ['Uma voz', '"...a estrela acordou."'] },
    { d: 3.2, rel: 'heroi', de: { p: [-1.5, 2.0, 2.5], o: [0, 1.0, 0] }, para: { p: [-3, 6.5, 5], o: [0, 0.6, 0] }, fala: ['', 'Depois, apaga.'] },
  ] },
  presa: { nome: 'Presa-de-Prata', tomadas: [
    { d: 3.6, rel: 'heroi', de: { p: [2.2, 0.5, 1.6], o: [0, 0.6, 0] }, para: { p: [1.6, 0.6, 2.2], o: [0, 0.7, 0] }, fala: ['', 'Presa-de-Prata deita na grama, ofegante.'] },
    { d: 3.4, rel: 'heroi', de: { p: [0.4, 1.66, 1.3], o: [0, 1.6, 0] }, para: { p: [0.3, 1.66, 1.1], o: [0, 1.6, 0] }, fala: ['{nome}', 'Calma... ninguém vai te machucar.'] },
    { d: 3.4, rel: 'heroi', de: { p: [-3, 2.2, 3], o: [0, 0.8, 0] }, para: { p: [-4, 3, 0.5], o: [0, 0.8, 0] }, fala: ['', 'Ele deixa você pôr a coleira.'] },
  ] },
  diario: { nome: 'O diário do condutor', tomadas: [
    { d: 3.8, rel: 'heroi', de: { p: [6, 4, 6], o: [0, 0.8, 0] }, para: { p: [4, 3, 7], o: [0, 0.8, 0] }, fala: ['', 'Junto com o peixe, sobe uma caixa da carroça da Rosa.'] },
    { d: 3.4, rel: 'heroi', de: { p: [0.6, 1.3, 1.3], o: [0, 1.0, 0] }, para: { p: [0.5, 1.25, 1.1], o: [0, 1.0, 0] }, fala: ['', 'Dentro, um caderno encharcado: o diário do condutor.'] },
    { d: 4.8, rel: 'heroi', de: { p: [0.5, 1.55, 1.5], o: [0, 1.3, 0] }, para: { p: [0.4, 1.55, 1.3], o: [0, 1.3, 0] }, fala: ['{nome}', '"Eles abriram caminho até a montanha. O selo de lá vai ser o primeiro a cair."'] },
    { d: 3.0, rel: 'heroi', de: { p: [-2, 3, 4], o: [0, 0.6, 0] }, para: { p: [-3, 5, 6], o: [0, 0.5, 0] }, fala: ['{nome}', 'Selo...?'] },
  ] },
  memoria1: { nome: 'Memória: a mulher de cabelo prateado', tomadas: [
    { d: 2.6, rel: 'heroi', fx: 'brilho', de: { p: [0.7, 1.4, 1.0], o: [0, 1.1, 0] }, para: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'O selo racha debaixo da sua mão.'] },
    { d: 4.4, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Uma mulher de cabelo prateado segura uma luz pequena... e chora.'] },
    { d: 3.0, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['Mulher', '"Me perdoa."'] },
    { d: 2.8, rel: 'heroi', de: { p: [0.2, 1.66, 0.85], o: [0, 1.6, 0] }, para: { p: [0.16, 1.66, 0.75], o: [0, 1.6, 0] }, fala: ['{nome}', '...Quem é você?'] },
  ] },
  kael: { nome: 'Kael', tomadas: [
    { d: 3.4, rel: 'heroi', de: { p: [-0.5, 1.7, -1.4], o: [0, 1.3, 6] }, para: { p: [-0.6, 1.75, -1.8], o: [0, 1.3, 6] }, fala: ['', 'Onde ele estava, só sobrou a névoa.'] },
    { d: 3.6, rel: 'heroi', de: { p: [0.3, 1.66, 1.1], o: [0, 1.6, 0] }, para: { p: [0.22, 1.66, 0.95], o: [0, 1.6, 0] }, fala: ['Kael', '"Você não lembra mesmo de mim..."'] },
    { d: 3.2, rel: 'heroi', de: { p: [3, 2.5, 4], o: [0, 1.0, 0] }, para: { p: [2, 2.2, 5], o: [0, 1.0, 0] }, fala: ['Kael', '"Ela vai gostar de saber."'] },
    { d: 2.6, rel: 'heroi', de: { p: [0.22, 1.66, 0.9], o: [0, 1.6, 0] }, para: { p: [0.18, 1.66, 0.8], o: [0, 1.6, 0] }, fala: ['{nome}', 'Ela... quem?'] },
  ] },
  memoria2: { nome: 'Memória: Aethra', tomadas: [
    { d: 2.6, rel: 'heroi', fx: 'brilho', de: { p: [0.7, 1.4, 1.0], o: [0, 1.1, 0] }, para: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'A Chave do Oeste acende na sua mão.'] },
    { d: 4.0, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Um salão de cristal. Vozes cantando um nome.'] },
    { d: 3.0, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['Vozes', '"Aethra."'] },
    { d: 2.6, rel: 'heroi', de: { p: [0.2, 1.66, 0.85], o: [0, 1.6, 0] }, para: { p: [0.16, 1.66, 0.75], o: [0, 1.6, 0] }, fala: ['{nome}', 'Aethra...'] },
  ] },
  // Atos III e IV (Entrega 4)
  kael2: { nome: 'O selo da serra', tomadas: [
    { d: 3.2, rel: 'heroi', de: { p: [-0.5, 1.7, -1.4], o: [0, 1.2, 6] }, para: { p: [-0.6, 1.75, -1.8], o: [0, 1.2, 6] }, fala: ['Dario', '"KAEL!"'] },
    { d: 3.4, rel: 'heroi', de: { p: [3, 2.2, 4], o: [0, 1.0, 0] }, para: { p: [2.4, 2.0, 4.6], o: [0, 1.0, 0] }, fala: ['', 'Ele para por um segundo. Só um.'] },
    { d: 3.2, rel: 'heroi', de: { p: [0.6, 1.3, 1.3], o: [0, 0.6, 0] }, para: { p: [0.5, 1.1, 1.1], o: [0, 0.5, 0] }, fala: ['', 'E quebra o selo assim mesmo.'] },
    { d: 2.8, rel: 'heroi', de: { p: [0.22, 1.66, 0.9], o: [0, 1.6, 0] }, para: { p: [0.18, 1.66, 0.8], o: [0, 1.6, 0] }, fala: ['Dario', 'Ele nem olhou pra mim...'] },
  ] },
  memoria3: { nome: 'Memória: a porta de pedra', tomadas: [
    { d: 2.6, rel: 'heroi', fx: 'brilho', de: { p: [0.7, 1.4, 1.0], o: [0, 1.1, 0] }, para: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Os pedaços do selo ainda estão quentes.'] },
    { d: 4.2, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Muitas mãos de capa azul encostam numa porta de pedra.'] },
    { d: 3.6, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['Vozes', '"Dorme. Quando os selos caírem, você acorda."'] },
    { d: 2.6, rel: 'heroi', de: { p: [0.2, 1.66, 0.85], o: [0, 1.6, 0] }, para: { p: [0.16, 1.66, 0.75], o: [0, 1.6, 0] }, fala: ['{nome}', 'Eu... dormia?'] },
  ] },
  memoria4: { nome: 'Memória: a vela', tomadas: [
    { d: 2.6, rel: 'heroi', fx: 'brilho', de: { p: [0.7, 1.4, 1.0], o: [0, 1.1, 0] }, para: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'O selo do mar fecha debaixo da sua mão.'] },
    { d: 4.2, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Uma moça de cabelo prateado ensina uma luz pequena a acender uma vela.'] },
    { d: 3.4, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['Moça', '"Viu? Luz não precisa ter medo."'] },
    { d: 3.4, rel: 'heroi', de: { p: [-2, 3, 4], o: [0, 0.8, 0] }, para: { p: [-3, 5.5, 6], o: [0, 0.6, 0] }, fala: ['', 'Lá fora, a névoa do mar recua. A Ilha do Meio aparece no horizonte.'] },
  ] },
  kael3: { nome: 'Kael, sou eu', tomadas: [
    { d: 3.2, rel: 'heroi', de: { p: [0.3, 1.66, 1.1], o: [0, 1.6, 0] }, para: { p: [0.22, 1.66, 0.95], o: [0, 1.6, 0] }, fala: ['Kael', '"Me dá a estrela e ninguém mais se machuca."'] },
    { d: 3.2, rel: 'heroi', de: { p: [-0.5, 1.7, -1.4], o: [0, 1.2, 6] }, para: { p: [-0.6, 1.75, -1.8], o: [0, 1.2, 6] }, fala: ['Dario', '"Kael, sou eu. O Dario."'] },
    { d: 3.4, rel: 'heroi', de: { p: [3, 2.5, 4], o: [0, 1.0, 0] }, para: { p: [2, 2.2, 5], o: [0, 1.0, 0] }, fala: ['', 'Ele leva a mão à cabeça e some na névoa.'] },
    { d: 3.0, rel: 'heroi', de: { p: [0.6, 1.0, 1.2], o: [0, 0.2, 0] }, para: { p: [0.5, 0.8, 1.0], o: [0, 0.1, 0] }, fala: ['', 'No chão ficou uma insígnia de aprendiz da Ordem.'] },
  ] },
  memoria5: { nome: 'Memória: quem te carregou', tomadas: [
    { d: 2.6, rel: 'heroi', fx: 'brilho', de: { p: [0.7, 1.4, 1.0], o: [0, 1.1, 0] }, para: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'O selo da ilha fica de pé.'] },
    { d: 4.4, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Um rapaz de capa cinza, ferido, carrega você por uma estrada de névoa.'] },
    { d: 3.4, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['Rapaz', '"Aguenta. Tem uma vila logo ali."'] },
    { d: 2.6, rel: 'heroi', de: { p: [0.2, 1.66, 0.85], o: [0, 1.6, 0] }, para: { p: [0.16, 1.66, 0.75], o: [0, 1.6, 0] }, fala: ['{nome}', 'Kael...?'] },
  ] },
  // Ato V e o final (Entrega 5)
  kael4: { nome: 'Dario?', tomadas: [
    { d: 3.0, rel: 'heroi', fx: 'brilho', de: { p: [0.7, 1.3, 1.2], o: [0, 1.0, 0] }, para: { p: [0.55, 1.3, 1.0], o: [0, 1.0, 0] }, fala: ['', 'Você encosta o Catalisador da Memória no peito dele.'] },
    { d: 3.2, rel: 'heroi', de: { p: [3, 1.4, 4], o: [0, 0.6, 0] }, para: { p: [2.4, 1.2, 4.4], o: [0, 0.5, 0] }, fala: ['', 'O Kael cai de joelhos.'] },
    { d: 2.6, rel: 'heroi', de: { p: [0.3, 1.66, 1.1], o: [0, 1.6, 0] }, para: { p: [0.22, 1.66, 0.95], o: [0, 1.6, 0] }, fala: ['Kael', '"...Dario?"'] },
    { d: 3.8, rel: 'heroi', de: { p: [0.3, 1.66, 1.1], o: [0, 1.6, 0] }, para: { p: [0.22, 1.66, 0.95], o: [0, 1.6, 0] }, fala: ['Kael', '"Fui eu que te deixei no poço. Ela queria você."'] },
    { d: 3.4, rel: 'heroi', de: { p: [0.3, 1.66, 1.1], o: [0, 1.6, 0] }, para: { p: [0.22, 1.66, 0.95], o: [0, 1.6, 0] }, fala: ['Kael', '"Lembrar não muda nada. Eu sou a Geada."'] },
  ] },
  memoria6: { nome: 'Memória: Aethra', tomadas: [
    { d: 2.6, rel: 'heroi', fx: 'brilho', de: { p: [0.7, 1.4, 1.0], o: [0, 1.1, 0] }, para: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'O Kael some na névoa. Você e o time seguram o selo.'] },
    { d: 4.4, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'A Vesper, jovem, embala uma luz pequena no colo.'] },
    { d: 3.6, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['Vesper', '"Vou te chamar de Aethra. Como a estrela."'] },
    { d: 2.6, rel: 'heroi', de: { p: [0.2, 1.66, 0.85], o: [0, 1.6, 0] }, para: { p: [0.16, 1.66, 0.75], o: [0, 1.6, 0] }, fala: ['{nome}', 'Aethra... sou eu.'] },
  ] },
  vesper_veu: { nome: 'Vesper', tomadas: [
    { d: 3.6, rel: 'heroi', de: { p: [-0.5, 1.7, -1.4], o: [0, 1.6, 6] }, para: { p: [-0.7, 1.9, -2.0], o: [0, 1.8, 6] }, fala: ['', 'No alto do morro, uma mulher de cabelo prateado espera.'] },
    { d: 3.2, rel: 'heroi', de: { p: [0.3, 1.66, 1.1], o: [0, 1.6, 0] }, para: { p: [0.22, 1.66, 0.95], o: [0, 1.6, 0] }, fala: ['Vesper', '"Você cresceu."'] },
    { d: 3.4, rel: 'heroi', de: { p: [3, 2.5, 4], o: [0, 1.0, 0] }, para: { p: [4, 3.2, 5], o: [0, 1.0, 0] }, fala: ['', 'Um gesto, e todo mundo congela. O último selo se parte.'] },
    { d: 3.4, rel: 'heroi', de: { p: [-2, 2.0, 2.5], o: [0, 1.0, 0] }, para: { p: [-1.6, 1.8, 2.0], o: [0, 1.0, 0] }, fala: ['Mestre Ivo', '"Não. Ela não."'] },
    { d: 3.4, rel: 'heroi', de: { p: [-3, 3, 5], o: [0, 0.8, 0] }, para: { p: [-4, 5, 7], o: [0, 0.6, 0] }, fala: ['', 'O Mestre Ivo se põe na sua frente e cai ferido. A Vesper some na névoa.'] },
  ] },
  memoria7: { nome: 'Memória: a estrela que caiu', tomadas: [
    { d: 2.6, rel: 'heroi', fx: 'brilho', de: { p: [0.7, 1.4, 1.0], o: [0, 1.1, 0] }, para: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Os pedaços do último selo brilham sob a sua mão.'] },
    { d: 4.0, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Uma estrela cai do céu sobre Aurora.'] },
    { d: 4.0, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Uma lasca dela vira uma criança de luz. A Vesper a acha.'] },
    { d: 4.0, rel: 'heroi', branco: 0.7, de: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Você é o último fragmento vivo de Aethra.'] },
  ] },
  final: { nome: 'O Coração de Cristal', tomadas: [
    { d: 3.4, rel: 'heroi', de: { p: [0.3, 1.66, 1.1], o: [0, 1.6, 0] }, para: { p: [0.22, 1.66, 0.95], o: [0, 1.6, 0] }, fala: ['Vesper', '"Aethra... você cresceu."'] },
    { d: 3.4, rel: 'heroi', fx: 'brilho', de: { p: [0.7, 1.4, 1.0], o: [0, 1.1, 0] }, para: { p: [0.55, 1.4, 0.85], o: [0, 1.1, 0] }, fala: ['', 'Você encosta a marca no Coração. A rachadura fecha com a sua luz.'] },
    { d: 4.2, rel: 'heroi', branco: 0.5, de: { p: [-3, 4, 6], o: [0, 1.0, 0] }, para: { p: [-6, 12, 12], o: [0, 1.5, 0] }, fala: ['', 'A névoa some do céu no mundo inteiro. As janelas de Aurora acendem de verdade.'] },
    { d: 3.8, rel: 'heroi', de: { p: [-0.5, 1.7, -1.4], o: [0, 1.6, 6] }, para: { p: [-0.6, 1.8, -1.8], o: [0, 1.7, 6] }, fala: ['', 'A Vesper fica no Pico, como espírito, guardando o Coração.'] },
    { d: 3.6, rel: 'heroi', de: { p: [0.2, 1.66, 0.85], o: [0, 1.6, 0] }, para: { p: [0.16, 1.66, 0.75], o: [0, 1.6, 0] }, fala: ['{nome}', 'Acabou.'] },
  ] },
};
// Chefes com nome da história: um monstro do campo vira o chefe quando o herói da etapa chega perto (o mesmo modelo,
// maior e com outro brilho; sem modelo novo). vida e dano: vezes o do campo. noite: só aparece à noite (19h às 5h).
export const CHEFES_HISTORIA = {
  gorduncho: { nome: 'Gorduncho, o Puglin Rei', tipo: 'puglin', campo: 'caca1', vida: 6, dano: 1.4, escala: 1.7, cor: 0xb04dff },
  presa: { nome: 'Presa-de-Prata, o alfa', tipo: 'lobo', campo: 'caca3', vida: 6, dano: 1.4, escala: 1.45, cor: 0xe8f2ff, noite: true },
  brasa: { nome: 'Brasa, a Mãe-Imp', tipo: 'imp', campo: 'caca2', vida: 6, dano: 1.5, escala: 1.6, cor: 0xff5a1a },
  sombra: { nome: 'Sombra, o lobo da Névoa', tipo: 'lobo', campo: 'caca6', vida: 7, dano: 1.5, escala: 1.55, cor: 0x7a5ad8 },
  // Ato II. humano: o app troca o corpo do monstro pelo corpo do herói (modelo de NPC) com a roupa da armadura
  // (CLAUDE.md: humanos usam o corpo do herói); sala: monstro da sala da caverna em vez do campo; foge: com essa fração
  // da vida ele para a luta e some na névoa (conta como vencido na missão); fala: o que ele diz ao sumir.
  velado_montanha: { nome: 'Velado da Montanha', tipo: 'warrok', sala: 'sala3', vida: 1.2, dano: 1.1, escala: 1, cor: 0x8e96a8,
    humano: { modelo: 'shibu_sombrio', roupa: 'chapeu2,peitoral1,calca1,botas1,capa1' } },
  cacador: { nome: 'Velado Caçador', tipo: 'imp', campo: 'caca10', vida: 7, dano: 1.5, escala: 1, cor: 0x8e96a8,
    humano: { modelo: 'shibu_sombrio', roupa: 'chapeu1,peitoral1,calca1,botas1,capa1' } },
  brasa_antiga: { nome: 'Brasa-Antiga', tipo: 'golem_pedra', campo: 'caca11', vida: 8, dano: 1.6, escala: 2, cor: 0xff7a2a },
  kael: { nome: 'Kael, a Lâmina Cinzenta', tipo: 'golem_pedra', campo: 'caca11', vida: 9, dano: 1.7, escala: 1, cor: 0xb8c0cc, foge: 0.5,
    fala: 'Kael: "Você não lembra mesmo de mim... Ela vai gostar de saber." E some na névoa.',
    humano: { modelo: 'cabelo_m', roupa: 'peitoral2,calca2,botas2,capa2' } },
  // Atos III e IV (Entrega 4): os Velados com nome usam o corpo do herói; o Kael volta duas vezes e foge de novo.
  tecela: { nome: 'Velada Tecelã', tipo: 'lobo', campo: 'c_v2', vida: 7, dano: 1.5, escala: 1, cor: 0x9a8ec0,
    humano: { modelo: 'shibu_sombrio', roupa: 'chapeu2,peitoral1,calca1,botas1,capa1' } },
  pedra_viva: { nome: 'Pedra-Viva, o Golem da Serra', tipo: 'golem', campo: 'c_v3', vida: 8, dano: 1.6, escala: 2.1, cor: 0x9aa4b0 },
  kael2: { nome: 'Kael, a Lâmina Cinzenta', tipo: 'golem', campo: 'cav_serra_norte', vida: 9, dano: 1.7, escala: 1, cor: 0xb8c0cc, foge: 0.4,
    fala: 'Kael para por um segundo quando ouve o próprio nome... e quebra o selo assim mesmo. Some na névoa.',
    humano: { modelo: 'cabelo_m', roupa: 'peitoral2,calca2,botas2,capa2' } },
  maira: { nome: 'Maíra, a Velada da Maré', tipo: 'lobo', campo: 'c_v6', vida: 8, dano: 1.6, escala: 1, cor: 0x7ab8d8,
    humano: { modelo: 'shibu_sombrio', roupa: 'chapeu1,peitoral1,calca1,botas1,capa1' } },
  bocarra: { nome: 'Bocarra, o Maw da Gruta', tipo: 'maw', campo: 'cav_juncos', vida: 8, dano: 1.6, escala: 1.9, cor: 0x9a4dff, noite: true },
  kael3: { nome: 'Kael, a Lâmina Cinzenta', tipo: 'golem', campo: 'cav_ilha', vida: 9, dano: 1.7, escala: 1, cor: 0xb8c0cc, foge: 0.35,
    fala: 'Dario: "Kael, sou eu. O Dario." O Kael leva a mão à cabeça, foge e deixa cair uma insígnia de aprendiz da Ordem.',
    humano: { modelo: 'cabelo_m', roupa: 'peitoral2,calca2,botas2,capa2' } },
  abissal: { nome: 'Abissal, o Maw das Marés', tipo: 'maw', campo: 'c_i3', vida: 9, dano: 1.7, escala: 2.1, cor: 0x2a8ad8 },
  // Ato V e o final (Entrega 5). skills: golpes com aviso no chão, do mesmo jeito dos bosses de mundo (COMBATE_BOSS e
  // Simulacao.lancarSkillBoss); fases: com essa fração da vida o chefe muda (Simulacao.faseChefe): 'esquecer' = a Névoa
  // faz o time parar e esquecer do herói por uns segundos; 'fundir' = cresce (esc), bate mais forte e chama o covil.
  kael4: { nome: 'Kael, a Lâmina Cinzenta', tipo: 'golem', campo: 'cav_aurora', vida: 10, dano: 1.7, escala: 1, cor: 0xb8c0cc, foge: 0.25,
    fala: 'O Catalisador da Memória brilha no peito do Kael. Ele cai de joelhos: "...Dario?" Depois levanta: "Lembrar não muda nada. Eu sou a Geada." E some na névoa.',
    humano: { modelo: 'cabelo_m', roupa: 'peitoral2,calca2,botas2,capa2' } },
  arauto: { nome: 'Arauto do Véu', tipo: 'warrok', campo: 'c_a7', vida: 10, dano: 1.7, escala: 2.4, cor: 0x9ad8ff,
    skills: [{ k: 'salto', nome: 'Queda de cristal', cd: 11, aviso: 1.3, r: 6, dano: 1.8, ef: { atordoa: 1.2 } },
      { k: 'area', nome: 'Estilhaços', cd: 9, aviso: 1.0, r: 5, dano: 1.4, ef: { dot: { k: 'sangra', dps: 0.025, dur: 6, max: 3 } } }] },
  sentinela: { nome: 'Sentinela de Cristal', tipo: 'golem', campo: 'cav_nevoa', vida: 11, dano: 1.7, escala: 2.3, cor: 0xb89aff,
    skills: [{ k: 'area', nome: 'Pulso de cristal', cd: 9, aviso: 1.1, r: 5.5, dano: 1.5, ef: { atordoa: 1 } },
      { k: 'pedra', nome: 'Lança de cristal', cd: 7, aviso: 0.9, r: 2.6, dano: 1.6 }] },
  vesper: { nome: 'Vesper, a Rainha das Luzes', tipo: 'warrok', campo: 'cav_nevoa', vida: 14, dano: 1.8, escala: 1, cor: 0xc8b8ff,
    humano: { modelo: 'vivi', roupa: 'chapeu2,peitoral3,calca3,botas3,capa3' },
    skills: [{ k: 'pocas', nome: 'Chuva de fogo', cd: 12, aviso: 1.1, n: 3, r: 3, fica: 5, dano: 0.7, ef: { dot: { k: 'queima', dps: 0.05, dur: 5, max: 1 } } },
      { k: 'area', nome: 'Inverno', cd: 11, aviso: 1.2, r: 6, dano: 1.2, ef: { congela: 1.5 } },
      { k: 'pedra', nome: 'Raio', cd: 6, aviso: 0.8, r: 2.4, dano: 1.6, ef: { atordoa: 0.8 } }],
    fases: [{ vida: 0.6, k: 'esquecer', dur: 8, fala: 'Vesper: "Esqueçam." A Névoa toma o seu time: eles param e não lembram mais de você.',
      volta: 'Cecília: "Eu prometi que ia lembrar!" O time volta para o seu lado.' },
    { vida: 0.25, k: 'fundir', esc: 1.7, dano: 1.25, fala: 'A Vesper se funde ao Coração, cresce e chama os Maws e Golens da gruta!' }] },
};
// Missões principais, nesta ordem (uma de cada vez). nv = nível para o NPC dar a missão; npc = quem dá (id em
// MAPA_CLAREIRA.npcs); cap = capítulo; libera = zona (ZONAS) ou recurso ('forja', 'lobo', 'pesca'); liberaNaEtapa = o
// recurso já abre nessa etapa (para usar na própria missão: fundir na forja, montar no lobo, pescar).
// pedido = o que o NPC diz ao dar; pronto = o que diz na entrega (quem fala é o NPC da última etapa); recebe = itens ao
// aceitar; presente = itens na entrega. Depois da última etapa o herói volta ao NPC da missão, a não ser que a última
// etapa já seja falar com alguém (shared/historia.js etapasDe). Prêmio de XP e ouro: HISTORIA_PREMIO.
// Etapas (shared/historia.js casaEtapa; o servidor chama Simulacao.historia(j, ev, dados) em cada ação):
//   ev: 'falar' (npc; fala = o que ele diz; entregar = itens que ele pega) · 'treino' (golpe no espantalho; skill) ·
//   'item' (k, de: 'solto' | 'coleta' | 'pesca' | 'drop') · 'ter' (itens na mochila) · 'criar' (k: receita, ferramenta ou
//   obra) · 'construir' (k) · 'terreno' · 'vender' · 'comprar' (k) · 'barra' · 'atributo' · 'montar' · 'matar' (campos,
//   tipos, hc = chefe de CHEFES_HISTORIA) · 'destruir' · 'evoluir' (min = raridade) · 'reforcar' · 'pack_fez' (k) ·
//   'pack' (npc que recebe) · 'pesca' (k, barco) · 'pos' (pos: [x, z, raio, altura mínima], barco) · 'pistas' (pontos) ·
//   'noite'. kit: o NPC dá o que falta para fazer a etapa uma vez (só nas que ensinam; gratis = a ação não cobra) e
//   criar/construir/pack mostram o material que falta e o Ir leva à fonte (shared/kit.js). n = quantas vezes; txt = o que aparece no quadrinho; diz = recado ao terminar a etapa; ja = já vale se
//   ('lote', 'peca', 'tem', 'atributos'); alvo = para onde o "Ir" leva ('npc:id', 'caca:id', 'veio:tipo', 'pos', 'lote',
//   'spot', 'treino' ou { item: alvo } para cada item que falta).
const lobo = (n) => ({ ev: 'matar', campos: ['caca3'], tipos: ['lobo'], n, txt: 'Derrube lobos na Clareira dos Lobos' });
export const HISTORIA = [
  // ---------- Capítulo 1 · A manhã de névoa (Nv 1) ----------
  { id: 'a1', cap: 1, nv: 1, npc: 'lider', nome: 'Acordar', libera: [],
    pedido: 'Te achei ao amanhecer, dormindo do lado do poço, com essa marca de estrela na mão. Ninguém aqui sabe de onde você veio. Vá ao Mestre Ivo, perto da praça: ele vai ver se você sabe se defender.',
    lembra: 'Gente que chega do nada, com marca de estrela, deixa a vila com medo. Mostre ao Ivo e ao Bento quem você é.',
    etapas: [
      { ev: 'falar', npc: 'reset', txt: 'Fale com o Mestre Ivo', fala: 'Então é você que dormia no poço. Mostre o que essas mãos sabem: dez golpes no espantalho e, depois, uma habilidade.' },
      { ev: 'treino', n: 10, txt: 'Dê 10 golpes no espantalho de treino', alvo: 'treino' },
      { ev: 'treino', skill: true, txt: 'Use uma habilidade no espantalho', alvo: 'treino', diz: 'Mestre Ivo: Hm. O seu corpo lembra do que a cabeça esqueceu. Interessante...' },
      { ev: 'falar', npc: 'andarilho', txt: 'Fale com o Bento, o andarilho', fala: 'O Aldo me contou de você. Quer ver o tamanho do problema? Suba na rocha grande, aqui do lado, e olhe em volta. Escalando, que é mais bonito.' },
      { ev: 'pos', pos: [-12.6, 12.6, 6, 2.2], txt: 'Suba na rocha grande e olhe a Névoa', alvo: 'pos', diz: 'Lá de cima dá para ver: uma parede de névoa lilás em volta da vila inteira. Ela não se mexe com o vento.' },
    ],
    pronto: 'Viu a Névoa, né? Faz três luas que ela chegou, e ninguém que entrou nela voltou lembrando de nada. Fique com a gente. Mas antes, você vai precisar de ferramentas.' },
  { id: 'a2', cap: 1, nv: 1, npc: 'lider', nome: 'Ferramentas de pedra', libera: [],
    pedido: 'Desde que a Névoa chegou, a cerca da vila range a noite inteira, e eu já não tenho braço para tudo. Faça um machado e uma picareta com galhos e pedrinhas do chão. Depois me traga 5 lenhas e 3 pedras, por favor.',
    lembra: 'A cerca não aguenta outra noite daquelas. Preciso da lenha e da pedra.',
    etapas: [
      { ev: 'item', de: 'solto', n: 4, txt: 'Pegue galhos ou pedrinhas soltos no chão', alvo: 'solto' },
      { ev: 'criar', k: 'machado', ja: 'tem', txt: 'Crie o machado (Mochila > Criar > Ferramentas)' },
      { ev: 'criar', k: 'picareta', ja: 'tem', txt: 'Crie a picareta (Mochila > Criar > Ferramentas)' },
      { ev: 'item', k: 'lenha', de: 'coleta', n: 5, txt: 'Corte lenha nas árvores', alvo: 'veio:arvore' },
      { ev: 'item', k: 'pedra', de: 'coleta', n: 3, txt: 'Minere pedra nas rochas', alvo: 'veio:pedra' },
      { ev: 'falar', npc: 'lider', entregar: { lenha: 5, pedra: 3 }, txt: 'Leve 5 lenhas e 3 pedras para o Aldo' },
    ],
    pronto: 'Madeira boa, vai virar cerca. ...Escuta. Ontem à noite os Puglins saíram da Névoa e chegaram até o campo do leste. Isso nunca aconteceu.' },
  { id: 'a3', cap: 1, nv: 1, npc: 'lider', nome: 'O que veio com a Névoa', libera: ['1b'],
    pedido: 'Os Puglins da clareira do leste estão com os olhos acesos de roxo, e já chegaram às nossas plantações. Derrube seis antes que entrem na vila. E dizem que anda um grandão com eles...',
    lembra: 'Ouvi os Puglins de novo, perto das plantações. Aqueles olhos roxos não saem da minha cabeça.',
    etapas: [
      { ev: 'matar', campos: ['caca1'], tipos: ['puglin'], n: 6, txt: 'Derrube Puglins na Clareira dos Puglins' },
      { ev: 'matar', hc: 'gorduncho', txt: 'Derrote Gorduncho, o Puglin Rei', diz: 'Gorduncho caiu e deixou para trás uma pedra rúnica que brilha.' },
      { ev: 'pos', pos: [77, -8, 7], txt: 'Toque no fragmento rúnico que brilha na clareira', alvo: 'pos', marca: true, cena: 'fragmento',
        diz: 'O fragmento brilha junto com a marca da sua mão e sussurra: "...a estrela acordou." Depois apaga.' },
    ],
    pronto: 'Uma pedra que fala? Nunca vi isso em sessenta anos. ...Olha: a névoa do leste baixou, os Campos do Leste estão abertos. E o Mestre Ivo mandou isto para você.',
    presente: { pocao: 3, pocao_mana: 2 } },
  // ---------- Capítulo 2 · A bigorna rachada (Nv 3) ----------
  { id: 'a4', cap: 2, nv: 3, npc: 'ferreiro', nome: 'Cobre para a bigorna', libera: ['forja'], liberaNaEtapa: 1,
    pedido: 'Poxa, que bom que você passou! A minha bigorna rachou sozinha esta noite, e sem ela a vila fica sem ferramenta. Preciso de 6 minérios de cobre, do veio a leste da praça, para fundir e remendar.',
    lembra: 'Sem bigorna eu não faço nem um prego. E essa rachadura... ela brilha à noite.',
    etapas: [
      { ev: 'item', k: 'minerio_cobre', de: 'coleta', n: 6, txt: 'Minere minério de cobre', alvo: 'veio:cobre' },
      { ev: 'criar', k: 'barra_cobre', n: 2, txt: 'Funda 2 barras de cobre no forninho da ferraria do Tomás', alvo: 'estacao:pub_fornalha' },
      { ev: 'falar', npc: 'ferreiro', entregar: { barra_cobre: 2 }, txt: 'Entregue as 2 barras de cobre ao Tomás' },
    ],
    pronto: 'Remendada! E olha o que tinha dentro da rachadura: uma lasca de cristal azul. Isso não é daqui. Veio do sul, de muito longe... A bigorna e o forninho aqui da ferraria são seus também, e a bancada da Rosa.' },
  { id: 'a5', cap: 2, nv: 3, npc: 'comerciante', nome: 'A banca da Rosa', libera: [],
    // André 2026-11-11: "quando você fala com a Rosa na missão ela te dá o material, aí você crafta na mesa"
    pedido: 'O Tomás disse que você tem mão boa. A minha carroça de mercadoria anda atrasada e a banca está quase vazia. Tome 2 couros e 1 tecido: costure um short na bancada aqui do lado, e vamos fazer freguesia.',
    lembra: 'Banca vazia não paga as contas. Enquanto a carroça não chega, cada venda conta.',
    recebe: { couro: 2, tecido: 1 },
    etapas: [
      { ev: 'criar', k: 'short', txt: 'Costure um short na bancada ao lado da Rosa (Alfaiate)', alvo: 'estacao:pub_bancada' },
      { ev: 'vender', txt: 'Venda qualquer coisa para a Rosa', alvo: 'npc:comerciante' },
      { ev: 'comprar', k: 'pocao', n: 3, kit: true, txt: 'Compre 3 poções da Rosa', alvo: 'npc:comerciante' },
    ],
    pronto: 'Freguesia boa! Quem sabe vender anda com ouro no bolso. ...Minha carroça de mercadoria já devia ter chegado, sabe? Três semanas de atraso.' },
  { id: 'a6', cap: 2, nv: 3, npc: 'ferreiro', nome: 'Sua própria luta', libera: [],
    pedido: 'Aquela lasca de cristal que saiu da bigorna não me deixa dormir. Se vem coisa ruim por aí, quero você lutando do seu jeito. Monte a sua barra de habilidades e gaste os seus pontos de atributo.',
    lembra: 'Tenho uma espada quase pronta para você. Só falta você achar o seu jeito de lutar.',
    etapas: [
      // André 2026-11-14: quem já tem as skills na barra não precisa tirar uma e pôr de novo. ver: abrir a aba
      // Habilidades já conta (o app manda "barra_vista"); trocar uma skill também conta, como antes
      { ev: 'barra', ver: true, txt: 'Confira sua barra de habilidades (Menu > Habilidades)', alvo: 'npc:ferreiro' },
      { ev: 'atributo', ja: 'atributos', txt: 'Gaste seus pontos de atributo (Menu > Status)' },
    ],
    pronto: 'Agora sim. Toma: forjei pensando em você, uma espada Rara, do melhor ferro que eu tinha. ...Aquela lasca de cristal o Mestre Ivo pediu para ver. Ficou branco quando olhou.',
    presente: { espada: { r: 1 } } },
  // ---------- Capítulo 3 · Presa-de-Prata (Nv 5) ----------
  { id: 'a7', cap: 3, nv: 5, npc: 'andarilho', nome: 'Uivos na clareira', libera: [],
    pedido: 'Ouviu os lobos ontem? Uivaram a noite inteira, de um jeito que eu nunca ouvi. Tem alguma coisa deixando eles bravos. Derrube seis na Clareira dos Lobos e me traga 4 couros: tive uma ideia.',
    lembra: 'Se os lobos continuarem assim, ninguém mais anda na estrada. Preciso daqueles couros.',
    etapas: [
      lobo(6),
      { ev: 'ter', itens: { couro: 4 }, txt: 'Junte 4 couros', alvo: { couro: 'caca:caca3' } },
    ],
    pronto: 'Bom couro. Se a gente fizer uma coleira de verdade, talvez dê para amansar um deles. Um lobo na estrada vale mais que dez cavalos.' },
  { id: 'a8', cap: 3, nv: 5, npc: 'andarilho', nome: 'A coleira', libera: [],
    // ferro e cristal só na zona PvP (André 2026-12-03, MINAS_PVP; a zona abre no Nv 30): no Nv 5 a coleira leva cobre
    pedido: 'A ideia é uma coleira: com ela, talvez dê para amansar um lobo. Mas couro sozinho não segura bicho bravo. Funda uma barra de cobre no forninho do Tomás (3 minérios) e traga com os couros.',
    lembra: 'Sem metal a coleira arrebenta no primeiro puxão. Estou contando com você.',
    etapas: [
      { ev: 'item', k: 'minerio_cobre', de: 'coleta', n: 3, txt: 'Minere minério de cobre', alvo: 'veio:cobre' },
      { ev: 'criar', k: 'barra_cobre', ja: 'tem', txt: 'Funda 1 barra de cobre no forninho da ferraria', alvo: 'estacao:pub_fornalha' },
      { ev: 'falar', npc: 'andarilho', entregar: { barra_cobre: 1, couro: 4 }, txt: 'Leve a barra de cobre e 4 couros ao Bento' },
    ],
    pronto: 'Coleira pronta. Agora vem a parte difícil: o alfa da matilha. Ele só sai à noite.' },
  { id: 'a9', cap: 3, nv: 5, npc: 'andarilho', nome: 'O alfa da noite', libera: ['lobo'], liberaNaEtapa: 2,
    pedido: 'O alfa só aparece quando escurece, na Clareira dos Lobos. Não é para matar: é para cansar. Quando ele deitar, a coleira entra.',
    lembra: 'O alfa só aparece de noite. E tem alguma coisa estranha no pescoço dele, eu vi de longe.',
    etapas: [
      { ev: 'noite', txt: 'Espere a noite (das 19h às 5h)', alvo: 'caca:caca3' },
      { ev: 'matar', hc: 'presa', txt: 'Canse Presa-de-Prata, o lobo alfa', cena: 'presa', diz: 'Presa-de-Prata deita na grama, ofegante, e deixa você pôr a coleira.' },
      { ev: 'montar', txt: 'Monte no lobo (botão de montar)' },
      { ev: 'falar', npc: 'andarilho', txt: 'Corra montado até o Bento' },
    ],
    pronto: 'Olha só, ele te escolheu! Presa-de-Prata, que nome bom. Mas veja isto: no pescoço dele tinha uma coleira de runas pretas, já quebrada. Alguém tentou prender esse lobo com magia da Névoa. Não foi bicho.' },
  // ---------- Capítulo 4 · Os que esquecem (Nv 8) ----------
  { id: 'a10', cap: 4, nv: 8, npc: 'curandeira', nome: 'O caminho do lago', libera: ['1c'],
    pedido: 'Mais dois aldeões acordaram sem lembrar o próprio nome. O remédio vem do Lago Grande, mas os Imps fecharam a estrada do sul. Por favor, abra caminho: derrube oito Imps e a mãe deles, a Brasa.',
    lembra: 'Os dois ainda não lembram o próprio nome. Cada dia sem o remédio é pior.',
    etapas: [
      { ev: 'matar', campos: ['caca2'], tipos: ['imp'], n: 8, txt: 'Derrube Imps na Clareira dos Imps' },
      { ev: 'matar', hc: 'brasa', txt: 'Derrote Brasa, a Mãe-Imp' },
    ],
    pronto: 'A névoa do sul baixou! O Bosque do Sul e o Lago Grande estão abertos. O Nico, o pescador, mora na beira do lago. Peixe de lá é parte do remédio.' },
  { id: 'a11', cap: 4, nv: 8, npc: 'm_peixe', nome: 'A primeira vara', libera: ['pesca'], liberaNaEtapa: 0,
    pedido: 'A Irmã Lúcia mandou você? Peixe do lago é parte do remédio dela, e eu sozinho não dou conta. Faça uma vara com 3 lenhas e 1 couro e pesque 4 lambaris na água borbulhando.',
    lembra: 'Os aldeões esperam o caldo da Lúcia. Sem lambari não tem caldo.',
    etapas: [
      { ev: 'criar', k: 'vara', ja: 'tem', kit: true, txt: 'Crie a vara de pescar (Mochila > Criar > Ferramentas)' },
      { ev: 'pesca', k: 'lambari', n: 4, txt: 'Pesque lambaris num spot do Lago Grande', alvo: 'spot' },
    ],
    pronto: 'Tem jeito para a coisa! Guarde os lambaris: assados, a Irmã Lúcia faz o caldo do remédio.' },
  // André 2026-11-23 ("as missões da casa vai ter que mudar... pode ser pra escolher sua base do clã e construir, mas casa
  // não faz sentido"): no lugar de comprar terreno, fundar o clã e a base (o lote 1 é do líder). Quem já tem terreno
  // (ja: 'lote', vila ou base) passa direto. Mesmas 5 etapas de antes, para quem está no meio não pular nem travar.
  { id: 'a12', cap: 4, nv: 8, npc: 'lider', nome: 'A base do clã', libera: [],
    pedido: 'Você não pode morar no poço para sempre, e a Lúcia precisa dos peixes assados para o caldo. Aqui a Chama vive em clã: funde o seu, escolha um chão firme e erga a base. O lote 1 é seu. Monte bancada e fogão nele e asse dois peixes para ela.',
    lembra: 'A Lúcia espera os peixes assados. E clã sem base não aguenta a Geada.',
    etapas: [
      { ev: 'base', ja: 'lote', txt: 'Funde o seu clã e a base (ícone Clã > Escolher o lugar da base)' },
      { ev: 'construir', k: 'bancada', ja: 'peca', txt: 'Crie e coloque uma bancada no seu lote da base (martelo)', alvo: 'lote' },
      { ev: 'construir', k: 'fogao', ja: 'peca', txt: 'Crie e coloque um fogão (pede 1 barra de ferro)', alvo: 'lote' },
      { ev: 'criar', k: 'peixe_assado', n: 2, txt: 'Asse 2 peixes no fogão (2 lambaris cada)', alvo: 'lote' },
      { ev: 'falar', npc: 'curandeira', entregar: { peixe_assado: 2 }, txt: 'Leve 2 peixes assados para a Irmã Lúcia' },
    ],
    pronto: 'O caldo ficou pronto... e funcionou! O aldeão lembrou de uma coisa só: encapuzados de olhos cinzentos levaram a carroça da Rosa para o leste. Ah, a Cecília deixou sementes de cenoura para você: "base sem horta é triste".',
    presente: { pocao_mana: 2, semente_cenoura: 4 } },
  // ---------- Capítulo 5 · A caravana perdida (Nv 12) ----------
  { id: 'a13', cap: 5, nv: 12, npc: 'comerciante', nome: 'Rastros no bosque', libera: [],
    pedido: 'Encapuzados levaram a minha carroça? Tudo que eu tinha estava nela! Por favor, siga as marcas de roda pelo Bosque do Sul e me conte o que achar.',
    lembra: 'Não consigo pensar em outra coisa. Quem leva uma carroça inteira, e para quê?',
    etapas: [
      { ev: 'pistas', pontos: [[34, 79, 'a roda quebrada'], [41, 107, 'as caixas abertas'], [62, 112, 'as pegadas']], txt: 'Examine as pistas no Bosque do Sul',
        diz: 'As pegadas são de botas, muitas, e terminam na carroça tombada. Tem um lobo escuro em volta dela.' },
      { ev: 'matar', hc: 'sombra', txt: 'Derrote Sombra, o lobo da Névoa, perto da carroça' },
    ],
    pronto: 'A carroça tombada... e um lobo guardando? Lobo não guarda nada. Alguém mandou. Pelo menos a lenha da carga deu para salvar: o Seu Joca sabe o que fazer com ela.' },
  { id: 'a14', cap: 5, nv: 12, npc: 'm_lenha', nome: 'Mercadoria salva', libera: [],
    pedido: 'A Rosa me contou da carroça. A lenha da carga ainda dá para salvar: faça um pack aqui comigo e leve nas costas até a Ms. Sálvia, no bosque. É o dinheiro que a Rosa vai ter este mês.',
    lembra: 'A Rosa precisa desse dinheiro. Leve o pack com cuidado até a Sálvia.',
    etapas: [
      { ev: 'pack_fez', k: 'lenha', kit: true, txt: 'Faça um Pack de Lenha com o Seu Joca', alvo: 'npc:m_lenha' },
      { ev: 'pack', npc: 'm_horta', txt: 'Leve o pack nas costas até a Dona Sálvia', alvo: 'npc:m_horta' },
      { ev: 'falar', npc: 'comerciante', txt: 'Conte para a Rosa que a carga foi salva' },
    ],
    pronto: 'Você fez isso por mim? ...Fique com o ouro do pack, você mereceu. Quando eu tiver carroça de novo, a casa te paga.' },
  // Diárias (André 2026-11-16): a Rosa apresenta a aba Diárias; quem já passou daqui vê a aba do mesmo jeito (Nv 8)
  { id: 'd1', cap: 5, nv: 12, npc: 'comerciante', nome: 'Tarefas do dia', libera: [],
    pedido: 'A vila está se reerguendo, e todo dia falta mão em algum canto. Veja as Diárias no menu de Missões e termine uma. Tome estas sementes: plantar árvore também conta.',
    lembra: 'Tem tarefa nova no menu de Missões, aba Diárias. Ajuda que chega todo dia faz diferença.',
    recebe: { semente_betula: 4 },
    etapas: [
      { ev: 'diaria_vista', txt: 'Abra Missões > Diárias' },
      { ev: 'diaria', txt: 'Termine 1 diária' },
    ],
    pronto: 'Viu? Todo dia tem trabalho e prêmio. Volte amanhã: as Diárias se renovam à meia-noite.' },
  // ---------- Ato do Clã (André 2026-11-23: "Quero"): uma missão de clã em cada capítulo do Nv 12 ao 30, no meio da
  // história (nenhuma sai). Ensinam: contratar recruta, a Escolta do Clã, subir o clã e, no Nv 30, o fim da Trégua
  // (a guerra Chama x Geada). ja: quem já fez passa direto. Quem já passou do lugar delas (hist.u) não volta atrás.
  { id: 'k1', cap: 5, nv: 12, npc: 'recrutador', nome: 'Soldados da Chama', libera: [],
    pedido: 'Clã sem soldado é só um nome. Tenho gente boa querendo servir à Chama. Contrate um recruta, chame para o seu time e cacem juntos. E lembre: todo soldado cobra o soldo da semana no cofre.',
    lembra: 'O seu clã precisa de pelo menos um soldado. Os candidatos estão comigo.',
    etapas: [
      { ev: 'recrutar', ja: 'recrutas', txt: 'Contrate um recruta com o Sargento Bruno (Recrutar soldados)', alvo: 'npc:recrutador' },
      { ev: 'time', txt: 'Chame o recruta para o time' },
      { ev: 'matar', campos: ['caca5', 'caca6'], n: 8, txt: 'Derrube 8 monstros nas clareiras Nv 10 com o recruta no time' },
    ],
    pronto: 'Isso é um soldado da Chama! Ele obedece você e mais ninguém. Cuide do cofre: soldado sem soldo vai embora.',
    presente: { pocao: 3 } },
  { id: 'a15', cap: 5, nv: 12, npc: 'ferreiro', nome: 'Melhor que novo', libera: [],
    pedido: 'Depois do que fizeram com a carroça, quero as suas peças à altura do que vem por aí. Peça velha não se joga fora: se destrói, e sai catalisador para evoluir outra. Tome um Selo Raro e me mostre um reforço.',
    lembra: 'Os encapuzados não vão esperar você se equipar. Destrua, evolua e reforce.',
    recebe: { selo_raro: 1 },
    etapas: [
      { ev: 'destruir', kit: true, txt: 'Destrua uma peça velha (Mochila > peça > Destruir)' },
      { ev: 'evoluir', min: 1, kit: true, txt: 'Evolua uma peça para Rara na bigorna da ferraria (Criar > Evoluir)', alvo: 'estacao:pub_bigorna' },
      { ev: 'reforcar', n: 2, kit: true, gratis: true, txt: 'Reforce uma peça com sucesso (Mochila > peça > Reforçar)' },
    ],
    pronto: 'Agora sim, você aguenta o que vem por aí. Toma outro Selo Raro, de reserva.',
    presente: { selo_raro: 1 } },
  { id: 'a16', cap: 5, nv: 12, npc: 'm_peixe', nome: 'O barquinho do Nico', libera: ['1d'],
    pedido: 'No meio do lago tem uma água que borbulha diferente, e ontem vi caixas boiando lá. Caixas da carroça da Rosa, eu juro! A pé não chega: faça um barquinho perto de uma bancada e vá ver.',
    lembra: 'As caixas ainda estão boiando no meio do lago. Se afundarem, a gente nunca vai saber.',
    etapas: [
      { ev: 'criar', k: 'barquinho', ja: 'tem', txt: 'Crie o barquinho perto de uma bancada (30 lenhas e 4 couros)' },
      { ev: 'pos', pos: [-3, 198, 14], barco: true, txt: 'Reme de barquinho até o meio do Lago Grande', alvo: 'pos', marca: true },
      { ev: 'pesca', barco: true, pos: [-3, 198, 14], txt: 'Pesque um peixe de dentro do barquinho', alvo: 'pos', cena: 'diario',
        diz: 'Junto com o peixe sobe uma caixa da carroça da Rosa. Dentro, o diário do condutor.' },
    ],
    pronto: 'O diário do condutor? Deixa eu ler... "Eles abriram caminho até a montanha. Disseram que o selo de lá vai ser o primeiro a cair." Selo? Que selo?! ...A névoa do Fundo do Leste baixou. Leve o meu radar de pesca, você mereceu.',
    presente: { radar_pesca: 1 } },
  // ---------- Ato II · O primeiro selo (Nv 15 a 30) ----------
  // A última missão de cada capítulo herda o id da missão de uma etapa que abria a mesma zona (h6, h7, h8): quem já tinha
  // entregue a de antes não faz o capítulo de novo (shared/historia.js histValida).
  // ---------- Capítulo 6 · Debaixo da montanha (Nv 15) ----------
  // André 2026-11-23 ("casa não faz sentido"): firmar a base do clã no lugar da casa. 8 etapas como antes (quem está no
  // meio não trava); cofre: a taxa da semana do clã Nv 1 (base com taxa atrasada trava, CLA.base.taxaTrava).
  { id: 'b1', cap: 6, nv: 15, npc: 'lider', nome: 'Uma base que aguenta', libera: [],
    pedido: 'A Névoa engrossa à noite, e a Geada não dorme. Base sem defesa cai na primeira noite. Cerque o seu lote, acenda tochas, monte baú, cama, fornalha e bigorna. E deixe a taxa da semana no cofre do clã: base com taxa atrasada trava.',
    lembra: 'Cada noite com a base aberta é um risco. Termine antes que a Geada ache você.',
    etapas: [
      { ev: 'construir', k: 'cerca', n: 4, ja: 'peca', txt: 'Ponha 4 cercas no seu lote da base', alvo: 'lote' },
      { ev: 'construir', k: 'tocha', n: 2, ja: 'peca', txt: 'Acenda 2 tochas no lote', alvo: 'lote' },
      { ev: 'construir', k: 'bau', ja: 'peca', txt: 'Coloque um baú', alvo: 'lote' },
      { ev: 'construir', k: 'cama', ja: 'peca', txt: 'Coloque uma cama', alvo: 'lote' },
      { ev: 'construir', k: 'fornalha', ja: 'peca', txt: 'Monte uma fornalha', alvo: 'lote' },
      { ev: 'construir', k: 'bigorna', ja: 'peca', txt: 'Monte uma bigorna', alvo: 'lote' },
      { ev: 'cofre', min: CLA.base.niveis[1].taxa, ja: 'cofre', txt: `Deixe ${CLA.base.niveis[1].taxa} de ouro no cofre do clã (ícone Clã)` },
      { ev: 'dormir', txt: 'Durma uma noite na base (só à noite)', alvo: 'lote', diz: 'Você dormiu dentro da sua base. Acordou lembrando de tudo.' },
    ],
    pronto: 'Agora sim, isso é uma base! ...Escuta: o Gaspar mandou recado da montanha. A pedra do selo de lá está quente. A Dona Sálvia vai mandar comida para quem descer.' },
  { id: 'b2', cap: 6, nv: 15, npc: 'm_horta', nome: 'Provisões', libera: [],
    pedido: 'O Gaspar pediu comida para quem vai descer na montanha, e lá embaixo não tem horta. Faça a enxada e o regador, plante, colha e cozinhe 3 sopas. Leve com uma barra de aço para ele. Tome umas sementes.',
    lembra: 'Ninguém desce na montanha de barriga vazia. O Gaspar espera as sopas e o aço.',
    recebe: { semente_cenoura: 2, semente_batata: 2, semente_rabanete: 2 },
    etapas: [
      { ev: 'criar', k: 'enxada', ja: 'tem', txt: 'Crie a enxada (bancada, aba Fazenda)' },
      { ev: 'criar', k: 'regador', ja: 'tem', txt: 'Crie o regador (bancada, aba Fazenda)' },
      { ev: 'plantar', n: 6, txt: 'Plante 6 sementes na horta do terreno', alvo: 'lote' },
      { ev: 'regar', n: 3, txt: 'Regue a horta', alvo: 'lote' },
      { ev: 'colher', n: 6, txt: 'Colha o que plantou', alvo: 'lote' },
      { ev: 'criar', k: 'sopa_legumes', n: 3, txt: 'Cozinhe 3 Sopas de legumes no fogão', alvo: 'lote' },
      { ev: 'criar', k: 'barra_aco', ja: 'tem', txt: 'Funda 1 barra de aço na fornalha', alvo: 'lote' },
      { ev: 'falar', npc: 'guardiao', entregar: { sopa_legumes: 3, barra_aco: 1 }, txt: 'Leve as 3 sopas e a barra de aço ao Gaspar, na montanha' },
    ],
    pronto: 'Sopa da Sálvia e aço bom. Agora dá para pensar em descer. Fique, que eu explico o resto.' },
  { id: 'b3', cap: 6, nv: 18, npc: 'guardiao', nome: 'O passe', libera: [],
    pedido: 'Sou o último guardião desta caverna, e o selo lá no fundo está rachando. Eu, velho, não desço mais. Faça um passe comigo, com fragmentos dos monstros, e chame alguém para o time: lá embaixo ninguém vai sem companhia.',
    lembra: 'O selo racha mais a cada dia. Preciso do passe pronto e de alguém do seu lado.',
    etapas: [
      { ev: 'passe', k: 'fazer', ja: 'passe', txt: 'Faça o Passe da Caverna com o Gaspar (fragmentos, couro e tecido)', alvo: 'npc:guardiao' },
      { ev: 'time', txt: 'Chame alguém para o time (Cecília, Dario ou um amigo)' },
      { ev: 'falar', npc: 'guardiao', txt: 'Volte ao Gaspar com o time' },
    ],
    pronto: 'Bom. Lá embaixo tem a Galeria dos Golens, o Poço dos Maws e o Trono do Warrok. O selo fica atrás do trono. Quando estiver pronto, fale comigo de novo.' },
  { id: 'k2', cap: 6, nv: 18, npc: 'recrutador', nome: 'A primeira escolta', libera: [],
    pedido: 'Recruta novo não aprende caçando atrás de quem já é forte. Leve os seus numa escolta: do Baú do Clã até um totem longe da base, todos vivos. As emboscadas vão primeiro neles. Segure os monstros em você.',
    lembra: 'A escolta sai do Baú do Clã. Leve os recrutas vivos até o totem.',
    etapas: [
      { ev: 'escolta', ja: 'escolta', txt: 'Faça a Escolta do Clã (Baú do Clã > Começar a escolta)' },
    ],
    pronto: 'Chegaram todos de pé. Agora eles conhecem a estrada, e você sabe o peso de liderar. A Geada também treina os dela assim.',
    presente: { pocao: 3, pocao_mana: 2 } },
  { id: 'h6', cap: 6, nv: 20, npc: 'guardiao', nome: 'O Trono vazio', libera: ['1e'], liberaNaEtapa: 0,
    pedido: 'Vá. Use o passe no selo da boca e desça. Se o Warrok ainda estiver no trono, derrube. Se não estiver... aí é pior.',
    lembra: 'Lá embaixo o selo está rachando. Desça e me conte o que viu.',
    etapas: [
      { ev: 'passe', k: 'usar', txt: 'Use o passe no selo da boca da caverna', alvo: 'npc:guardiao' },
      { ev: 'matar', salas: ['sala1'], n: 4, txt: 'Atravesse a Galeria dos Golens', alvo: 'pos', pos: [171, -42.4] },
      { ev: 'matar', salas: ['sala2'], n: 3, txt: 'Atravesse o Poço dos Maws', alvo: 'pos', pos: [183.9, -56.4] },
      { ev: 'matar', hc: 'velado_montanha', txt: 'Derrote o Velado da Montanha no Trono', alvo: 'pos', pos: [198.5, -74.6],
        diz: 'O trono do Warrok está vazio. O mascarado cai, e atrás dele o selo está rachado.' },
      { ev: 'pos', pos: [200.8, -79.6, 2.5], caverna: true, txt: 'Toque no selo rachado atrás do trono', alvo: 'pos', marca: true, cena: 'memoria1',
        diz: 'Memória: uma mulher de cabelo prateado segura uma luz pequena e chora. "Me perdoa."' },
      { ev: 'falar', npc: 'guardiao', txt: 'Conte ao Gaspar o que viu' },
    ],
    pronto: 'Mascarados... Velados, é como os antigos chamavam. Gente que deixou a Névoa levar a memória e passou a servir quem a controla. Se o selo daqui rachou, os outros também vão. O caminho da caverna é seu agora.',
    presente: { pocao: 4, selo_raro: 1 } },
  // ---------- Capítulo 7 · Rodas para o sudeste (Nv 20) ----------
  { id: 'b5', cap: 7, nv: 20, npc: 'm_metal', nome: 'O carrinho', libera: [],
    pedido: 'Metal parado não dá dinheiro, e o Nico está sem ferro para os anzóis desde que a estrada fechou. Monte um carrinho de carga, abasteça e leve dois packs meus até ele. Depois, melhore o carrinho.',
    lembra: 'O Nico está sem ferro lá no lago. Os meus packs precisam rodar.',
    etapas: [
      { ev: 'criar', k: 'carrinho', ja: 'tem', txt: 'Crie o carrinho de carga (bancada)' },
      { ev: 'criar', k: 'galao', n: 4, txt: 'Crie 4 galões de combustível (bancada)' },
      { ev: 'veiculo', k: 'abastecer', txt: 'Abasteça o carrinho (perto dele, na janela do carrinho)' },
      { ev: 'pack_fez', k: 'metal', n: 2, txt: 'Faça 2 Packs de Metal com o Malaquias', alvo: 'npc:m_metal' },
      { ev: 'pack', k: 'metal', npc: 'm_peixe', de: 'carrinho', n: 2, txt: 'Leve os 2 packs de carrinho até o Nico, no Lago Grande', alvo: 'npc:m_peixe' },
      { ev: 'veiculo', k: 'melhorar', min: 2, ja: 'carrinho', txt: 'Melhore o carrinho para o Nv 2 (perto de uma bancada)', alvo: 'lote' },
    ],
    pronto: 'Rodando e ganhando! ...Ah, o Aldo mandou chamar: os batedores dele sumiram no sudeste.' },
  { id: 'b6', cap: 7, nv: 25, npc: 'lider', nome: 'Os batedores', libera: [],
    pedido: 'Mandei três batedores olhar o sudeste, depois da clareira dos Imps de lá. Já faz dois dias e nenhum voltou. Por favor, ache os três.',
    lembra: 'Dois dias sem notícia dos batedores. Não consigo dormir.',
    etapas: [
      { ev: 'pistas', pontos: [[198, 124, 'o batedor ferido'], [214, 142, 'a lança quebrada'], [222, 122, 'o batedor escondido no mato']], txt: 'Procure os batedores no sudeste',
        diz: 'O batedor escondido sussurra: "Capuz cinza, espada... chamam ele de Velado. E os Imps obedecem."' },
      { ev: 'matar', campos: ['caca10'], tipos: ['imp'], n: 8, txt: 'Derrube 8 Imps na clareira do sudeste' },
      { ev: 'matar', hc: 'cacador', txt: 'Derrote o Velado Caçador' },
    ],
    pronto: 'Os três vivos, graças a você. Capuz, olhos cinzentos... são os mesmos que levaram a carroça da Rosa. Velados. E os batedores viram mais uma coisa: um brilho no Ninho dos Golens, ao sul.' },
  { id: 'k3', cap: 7, nv: 25, npc: 'lider', nome: 'Um clã que cresce', libera: [],
    pedido: 'Uma vaga é pouco para o que vem por aí. Os batedores viram estandartes da Geada perto da divisa. Suba o seu clã de nível e contrate o segundo soldado.',
    lembra: 'O clã cresce no ícone Clã, com ouro do cofre e material. Depois, mais um soldado.',
    etapas: [
      { ev: 'cla_nivel', min: 2, ja: 'cla_nv', txt: 'Suba o clã para o Nv 2 (ícone Clã > Melhorar clã)' },
      { ev: 'recrutar', min: 2, ja: 'recrutas', txt: 'Contrate o segundo recruta', alvo: 'npc:recrutador' },
    ],
    pronto: 'Dois soldados e um clã de verdade. Quando você chegar ao Nv 30, a Trégua acaba. Venha falar comigo antes.' },
  { id: 'h7', cap: 7, nv: 27, npc: 'lider', nome: 'Brasa-Antiga', libera: ['1f'], liberaNaEtapa: 0,
    pedido: 'Um golem com brasa no peito, do tamanho de uma casa, no Ninho dos Golens. Dizem que é ele que segura a névoa do sul. Derrube Brasa-Antiga e depois veja se o Bráulio, que mora por lá, está bem.',
    lembra: 'Faz semanas que ninguém tem notícia do Bráulio. Enquanto a Brasa-Antiga estiver de pé, ninguém passa.',
    etapas: [
      { ev: 'matar', hc: 'brasa_antiga', txt: 'Derrote Brasa-Antiga na Clareira dos Golens',
        diz: 'Brasa-Antiga desmorona. No alto do morro, uma figura de capa cinza assiste. Quando você olha de novo, não tem ninguém.' },
      { ev: 'falar', npc: 'm_couro', txt: 'Procure o Bráulio, nas terras que abriram' },
    ],
    pronto: 'Você derrubou aquilo?! Faz semanas que ninguém passava. Leve esses galões, vai precisar de rodas por aqui. ...E quem era o de capa cinza no morro?',
    presente: { galao: 6 } },
  // ---------- Capítulo 8 · A Lâmina Cinzenta (Nv 28) ----------
  { id: 'b7', cap: 8, nv: 28, npc: 'm_couro', nome: 'Couro em troca de rodas', libera: [],
    pedido: 'Os Velados quebraram o meu carrinho, e sem lenha o curtume está parado. Me traga dois packs de lenha, de carrinho, que eu te ensino a cuidar das rodas.',
    lembra: 'O curtume está frio há dias. Preciso daquela lenha.',
    etapas: [
      { ev: 'pack_fez', k: 'lenha', n: 2, txt: 'Faça 2 Packs de Lenha com o Seu Joca', alvo: 'npc:m_lenha' },
      { ev: 'pack', k: 'lenha', npc: 'm_couro', de: 'carrinho', n: 2, txt: 'Leve os 2 packs de carrinho até o Bráulio', alvo: 'npc:m_couro' },
      { ev: 'veiculo', k: 'consertar', ja: 'carro_ok', txt: 'Deixe o carrinho inteiro (conserte se estiver batido)' },
    ],
    pronto: 'Roda boa e lenha boa. Escuta: o de capa cinza voltou ontem, rondando o Ninho. Perguntou de você pelo nome. Tome cuidado.' },
  { id: 'b9', cap: 8, nv: 28, npc: 'ferreiro', nome: 'Prontos para a caçada', libera: [],
    pedido: 'O Warrok desceu das Terras dos Golens, e com peça Rara ninguém volta de lá. Evolua uma peça para Épica, reforce até +3 e forje um Colar de Estrela. E leve três ensopados: caçada longa dá fome. Tome dois Selos Épicos.',
    lembra: 'O Aldo está montando a caçada ao Warrok. Você não vai lá de peça fraca.',
    recebe: { selo_epico: 2 }, // auditoria 2026-11-13: no Nv28 não havia de onde tirar catalisador Épico (evoluir falha 15%: vão dois)
    etapas: [
      // auditoria 2026-11-13: +6 pedia 60 de Força ou Inteligência (o máximo no Nv28 é 57); +3 pede 30, que dá com metade
      // dos pontos num atributo
      { ev: 'evoluir', min: 2, txt: 'Evolua uma peça para Épica na bigorna da ferraria (Criar > Evoluir)', alvo: 'estacao:pub_bigorna' },
      { ev: 'reforcar', min: 3, txt: 'Reforce uma peça até +3 (Mochila > peça > Reforçar)' },
      { ev: 'criar', k: 'colar', ja: 'tem', txt: 'Forje um Colar de Estrela na bigorna da ferraria', alvo: 'estacao:pub_bigorna' },
      { ev: 'ter', itens: { ensopado: 3 }, txt: 'Leve 3 Ensopados de carne na mochila (fogão)', alvo: 'lote' },
    ],
    pronto: 'Agora sim, isso é equipamento de caçada. O Aldo está montando a caçada ao Warrok. Vá com ele.' },
  { id: 'h8', cap: 8, nv: 30, npc: 'lider', nome: 'Warrok, o Carcereiro', libera: ['B1'],
    pedido: 'O Warrok segura a estrada do oeste como um carcereiro segura a chave. Do outro lado tem cidades que a gente nem lembra mais. Monte um time, limpe os Golens e os Maws dele e derrube o bicho.',
    lembra: 'Enquanto o Warrok estiver lá, a estrada do oeste fica presa. Monte o time.',
    etapas: [
      { ev: 'time', txt: 'Monte um time (Cecília, Dario ou um amigo)' },
      { ev: 'matar', campos: ['caca11', 'caca12'], tipos: ['golem', 'golem_pedra', 'maw'], n: 6, txt: 'Derrube 6 Golens ou Maws nas clareiras do Warrok' },
      { ev: 'matar', campos: ['caca11', 'caca12'], tipos: ['warrok', 'golem_lider'], txt: 'Derrube o Warrok' },
    ],
    pronto: 'O Carcereiro caiu! A estrada do oeste está livre até a Ponte do Rio Claro. ...O Mestre Ivo pediu para você passar lá. Disse que é urgente.' },
  { id: 'b11', cap: 8, nv: 30, npc: 'reset', nome: 'Você não lembra de mim', libera: [], titulo: 'Sentinela da Ordem',
    pedido: 'Um homem de capa cinza anda pelo Ninho dos Golens perguntando por alguém com uma marca de estrela. Se ele te achar antes de você achar ele... Vá. E volte.',
    lembra: 'O homem de capa cinza ainda procura você. Melhor ir até ele do que esperar.',
    etapas: [
      { ev: 'matar', hc: 'kael', txt: 'Enfrente o homem de capa cinza na Clareira dos Golens', cena: 'kael' },
      { ev: 'pos', pos: [196, 202, 5], txt: 'Toque na Chave do Oeste, a pedra que brilha perto dos Maws', alvo: 'pos', marca: true, cena: 'memoria2',
        diz: 'Memória: um salão de cristal, e vozes cantando um nome. "Aethra."' },
      { ev: 'falar', npc: 'reset', txt: 'Conte tudo ao Mestre Ivo' },
    ],
    pronto: 'Kael. A Lâmina Cinzenta... Então ele está vivo. Escute: eu e o Gaspar somos os últimos Guardiões da Ordem, que fechou a Névoa com sete selos. Essa marca na sua mão é da Ordem. Ou de algo mais velho que ela. A partir de hoje você é uma Sentinela da Ordem.',
    presente: { peitoral: { r: 1, e: 5 } } },
  { id: 'k4', cap: 8, nv: 30, npc: 'lider', nome: 'O fim da Trégua', libera: [],
    pedido: 'Nv 30: a Trégua acabou. Fora da vila, do totem e dos campos fracos, a Geada pode te atacar, e você a ela. O Kael, dos Lâminas Cinzentas, já sabe o seu nome. Quem cai da Geada deixa um Fragmento de Alma: com ele o clã sobe.',
    lembra: 'Fora da zona segura, derrube alguém da Geada e guarde o Fragmento de Alma.',
    etapas: [
      { ev: 'guerra', ja: 'guerra', txt: 'Saia da zona segura (fora de vila, totem e campos até Nv 30)' },
      { ev: 'guerra_matar', txt: 'Derrube alguém da Geada' }, // o Fragmento de Alma cai sozinho na mochila (fragmentoGuerra)
    ],
    pronto: 'Agora é guerra de verdade. Cada Fragmento de Alma da Geada sobe o seu clã. Leve os seus soldados junto: sozinho, ninguém aguenta a Geada.',
    presente: { pocao: 5, pocao_mana: 3 } },
  // ---------- Capítulo 9 · A trilha da serra (Nv 33 a 38; história v2, Entrega 4) ----------
  { id: 'c1', cap: 9, nv: 33, npc: 'andarilho', nome: 'A cidade da ponte', libera: [],
    pedido: 'Com o Warrok caído, a estrada do oeste abriu até o Rio Claro, uma cidade de madeira do lado da ponte. Ninguém de lá aparece faz anos, e eu quero saber por quê. Monte no Presa-de-Prata e vá ver o totem da praça.',
    lembra: 'Rio Claro, depois da ponte. Quero notícia de lá, e daquele totem.',
    etapas: [
      { ev: 'montar', txt: 'Monte no Presa-de-Prata (botão do lobo)' },
      { ev: 'totem', k: 'rio_claro', ja: 'totem', txt: 'Siga a estrada do oeste e toque o totem da Vila do Rio Claro', alvo: 'totem:rio_claro',
        diz: 'A pedra acende sob a sua marca. Bento, pelo cristal do totem: "Pra mim ele nunca brilhou assim."' },
      { ev: 'falar', npc: 'v_heitor', txt: 'Fale com o Capitão Heitor, o chefe do Rio Claro',
        fala: 'Faz anos que ninguém chega do leste. Então a estrada abriu mesmo... Esse totem leva você a qualquer outro que já tenha tocado. Experimente: vá até a Clareira e volte.' },
      { ev: 'viajar', k: 'clareira', txt: 'Use o totem para ir à Vila da Clareira', alvo: 'totem:rio_claro' },
      { ev: 'viajar', k: 'rio_claro', txt: 'E volte pelo totem para o Rio Claro', alvo: 'totem:clareira' },
      { ev: 'falar', npc: 'alquimista', txt: 'Na praça, uma cara conhecida: fale com a Mirela',
        fala: 'Surpresa! Mudei o caldeirão para cá. Tudo que é raro passa por esta ponte. E a Névoa também.' },
    ],
    pronto: 'Aqui eu acho tudo que preciso. E você também vai: o Otávio, da Casa do Comércio, quer te conhecer. Vá lá, do lado da minha porta.' },
  { id: 'c2', cap: 9, nv: 33, npc: 'v_otavio', nome: 'A Casa do Comércio', libera: [],
    pedido: 'Boas-vindas à Casa do Comércio! Desde a Névoa, é o leilão que mantém esta ponte viva. Venda algo seu e compre algo de outro: as suas três primeiras vendas não pagam taxa.',
    lembra: 'O leilão é de todos, até de quem está do outro lado do mar. Faça o seu primeiro negócio.',
    etapas: [
      { ev: 'leilao', de: 'anunciar', txt: 'Ponha um item seu à venda no leilão (Otávio > Leilão > Vender)', alvo: 'npc:v_otavio' },
      { ev: 'leilao', de: 'comprar', txt: 'Compre um item no leilão (de outro jogador ou da casa)', alvo: 'npc:v_otavio' },
      { ev: 'leilao', de: 'retirar', kit: true, txt: 'Quando vender (ou vencer o prazo), retire com o Otávio', alvo: 'npc:v_otavio' },
    ],
    pronto: 'Negócio fechado! Volte sempre: o leilão é de todos, até de quem está do outro lado do mar.', presente: { pocao: 5 } },
  // c3 está desligada (MISSOES_LIGA, André 2026-11-27). Desde 2026-12-09 o Abel faz Pack de Carne Defumada: se as missões
  // voltarem, a etapa pack_fez de abóbora daqui precisa virar a carne dele (ou outro mercador de doce)
  { id: 'c3', cap: 9, nv: 35, npc: 'm_abobora', nome: 'Doce para o norte', libera: [],
    pedido: 'Meu doce de abóbora vende até no norte, mas a serra está fechada e o Pedrão, lá na Clareira, paga bem. Plante, asse e faça o pack comigo. Depois leve de carrinho até ele. Tome as sementes.',
    lembra: 'Sem doce viajando, a minha conta não fecha. O Pedrão espera os packs.',
    recebe: { semente_abobora: 2, semente_milho: 2, semente_rabanete: 6 },
    etapas: [
      { ev: 'plantar', k: 'abobora', n: 4, txt: 'Plante 4 sementes de abóbora', alvo: 'lote' },
      { ev: 'plantar', k: 'milho', n: 4, txt: 'Plante 4 sementes de milho', alvo: 'lote' },
      { ev: 'plantar', k: 'rabanete', n: 6, txt: 'Plante 6 sementes de rabanete', alvo: 'lote' },
      { ev: 'criar', k: 'pao_milho', n: 2, txt: 'Asse 2 Pães de milho no fogão', alvo: 'lote' },
      { ev: 'pack_fez', k: 'abobora', n: 2, txt: 'Faça 2 Packs de Doce de Abóbora com o Seu Abel', alvo: 'npc:m_abobora' },
      { ev: 'veiculo', k: 'melhorar', min: 3, ja: 'carrinho', txt: 'Melhore o carrinho para o Nv 3 (perto de uma bancada)', alvo: 'lote' },
      { ev: 'pack', k: 'abobora', npc: 'm_pedra', de: 'carrinho', n: 2, txt: 'Leve os 2 packs de carrinho até o Mestre Pedrão, na Clareira', alvo: 'npc:m_pedra' },
    ],
    pronto: 'O Pedrão pagou bem, né? Eu disse. Agora, se a serra abrisse...' },
  { id: 'c4', cap: 9, nv: 36, npc: 'v_heitor', nome: 'O rio que esqueceu', libera: [],
    pedido: 'O Rio Claro amanheceu cinza hoje. Cinza! Os peixes sobem de barriga para cima, e a cidade vive deste rio. Pesque três tilápias e me diga o que tem lá embaixo.',
    lembra: 'O rio continua cinza. Se os peixes morrerem, o Rio Claro morre junto.',
    etapas: [
      { ev: 'pesca', k: 'tilapia', n: 3, txt: 'Pesque 3 tilápias no rio', alvo: 'spot',
        diz: 'Na terceira tilápia, presa no anzol, sobe uma máscara cinza. Máscara de Velado.' },
      { ev: 'matar', hc: 'tecela', txt: 'Derrote a Velada Tecelã no campo Nv 35',
        diz: 'A Tecelã cai, e as paredes de névoa dela se desfazem com o vento.' },
    ],
    pronto: 'Uma Velada tecendo névoa no nosso rio... Obrigado. O Seu Abel está pedindo ajuda com a serra. Fale com ele.' },
  { id: 'h9', cap: 9, nv: 38, npc: 'm_abobora', nome: 'A serra fechada', libera: ['B2'],
    pedido: 'A trilha do norte está fechada desde que a Névoa chegou, e os meus doces estragam no barracão. Um golem de pedra viva dorme no meio dela. Limpe o campo e derrube o bicho.',
    lembra: 'Cada dia de trilha fechada é doce jogado fora. E aquele golem não dorme para sempre.',
    etapas: [
      { ev: 'matar', campos: ['c_v3'], n: 8, txt: 'Derrube 8 monstros no campo Nv 38' },
      { ev: 'matar', hc: 'pedra_viva', txt: 'Derrote Pedra-Viva, o Golem da Serra',
        diz: 'Pedra-Viva desmorona. Do alto da trilha, uma luz roxa pisca dentro da Serra do Norte, e se ouve um canto.' },
    ],
    pronto: 'A trilha do norte abriu! Tome uns doces e essa runa. ...Ouviu o canto lá na serra? Os velhos dizem que quem segue aquele canto não volta.',
    presente: { torta_abobora: 4, runa_rara: 1 } },
  // ---------- Capítulo 10 · O selo que caiu (Nv 40 a 42) ----------
  { id: 'c5', cap: 10, nv: 40, npc: 'v_ursula', nome: 'A canção da serra', libera: [],
    pedido: 'Você ouviu o canto, não ouviu? Vem da gruta da serra, e quem entra ouvindo sai sem lembrar o caminho. Limpe antes os monstros do campo do norte, e leve o Dario: ele pediu para vir.',
    lembra: 'O canto ficou mais alto ontem. O Dario está estranho desde que ouviu.',
    etapas: [
      { ev: 'totem', k: 'pouso_serra', ja: 'totem', txt: 'Toque o totem do Pouso da Serra', alvo: 'totem:pouso_serra' },
      { ev: 'time', txt: 'Chame o Dario (ou um jogador) para o time' },
      { ev: 'matar', campos: ['c_v7'], n: 8, txt: 'Derrube 8 monstros no campo Nv 40' },
      { ev: 'pistas', pontos: [[128, -246, 'um pingente quebrado no chão']], txt: 'Procure o que brilha no campo Nv 40',
        diz: 'O Dario pega o pingente, baixinho: "É do meu irmão."' },
    ],
    pronto: 'Do irmão dele? Então o que canta na gruta é gente. Prepare o time: a entrada fica a oeste daqui.' },
  { id: 'c6', cap: 10, nv: 42, npc: 'v_ursula', nome: 'A gruta que canta', libera: [],
    pedido: 'A Gruta da Serra do Norte. Entre com o time e não pare de andar. Se ouvir o seu nome lá dentro, não responda.',
    lembra: 'O Dario quer saber quem canta lá dentro. Eu também.',
    etapas: [
      { ev: 'time', txt: 'Monte o time (o Dario, a Cecília ou um amigo)' },
      { ev: 'matar', campos: ['cav_serra_norte'], n: 4, txt: 'Entre na Gruta da Serra do Norte e abra caminho' },
      { ev: 'matar', hc: 'kael2', txt: 'Enfrente o homem que quebra o selo', cena: 'kael2' },
      { ev: 'pos', pos: [-182.4, -353.9, 4], ate: 22, txt: 'Toque nos pedaços do selo, no fundo da gruta', alvo: 'pos', marca: true, cena: 'memoria3',
        diz: 'Memória: muitas mãos de capa azul encostam numa porta de pedra. "Dorme. Quando os selos caírem, você acorda."' },
    ],
    pronto: 'O Kael... o irmão do Dario. E quebrou o selo assim mesmo. Vá ao Rio Claro: a Mestra Iara viu tudo de longe e quer falar com você.' },
  { id: 'c7', cap: 10, nv: 42, npc: 'v_iara', nome: 'Lutar diferente', libera: [],
    pedido: 'Eu vi o duelo do alto da torre. O Kael leu cada golpe seu, como se já tivesse visto antes. Vamos mudar isso. Desta vez eu reseto a sua build de graça.',
    lembra: 'Da próxima vez que vocês se cruzarem, o Kael não pode reconhecer o seu jeito de lutar.',
    etapas: [
      { ev: 'resetar', gratis: true, txt: 'Resete a build com a Mestra Iara (de graça desta vez)', alvo: 'npc:v_iara' },
      { ev: 'atributo', txt: 'Distribua os pontos de atributo de novo (menu do personagem)' },
      { ev: 'barra', txt: 'Troque pelo menos 1 skill da barra' },
      { ev: 'matar', campos: ['c_v7', 'c_v8'], n: 6, txt: 'Derrube 6 monstros com a build nova' },
    ],
    pronto: 'Melhor. Bem melhor. Da próxima vez eu cobro. Ouro de verdade.' },
  { id: 'h10', cap: 10, nv: 42, npc: 'm_metal', nome: 'A ponte dos Juncos', libera: ['B3'],
    pedido: 'Com o selo quebrado, os Velados descem para o Rio dos Juncos, e a ponte de lá não aguenta um empurrão. Preciso reforçar antes deles: 40 lenhas, 6 barras de ferro e 2 de aço.',
    lembra: 'Os Velados estão chegando ao rio. Se a ponte cair, o leste fica isolado.',
    etapas: [
      { ev: 'falar', npc: 'm_metal', entregar: { lenha: 40, barra_ferro: 6, barra_aco: 2 }, txt: 'Entregue 40 lenhas, 6 barras de ferro e 2 barras de aço ao Malaquias',
        fala: 'Isso aí. Com isso a ponte aguenta até um Warrok.' },
    ],
    pronto: 'A ponte dos Juncos está de pé, e o leste de Vael abriu! Tome galões para o carrinho. ...O Dario está sentado na beira do rio. Disse que o irmão olhou para ele e não reconheceu.',
    presente: { galao: 4, runa_rara: 1 } },
  { id: 'c8', cap: 10, nv: 43, npc: 'alquimista', nome: 'A tinta das runas', libera: [],
    pedido: 'A ponte nova precisa de runas, e runa precisa de tinta boa. Faça uma síntese de catalisador comigo e eu tiro a tinta do caldeirão. Se a Névoa come memória... talvez dê para devolver. Preciso de coisas raras.',
    lembra: 'Sem tinta, as runas da ponte não seguram Velado nenhum.',
    etapas: [
      { ev: 'sintetizar', txt: 'Faça 1 síntese de catalisador com a Mirela', alvo: 'npc:alquimista' },
    ],
    pronto: 'Pronto, a tinta das runas da ponte. E a sobra é sua: guarde, que catalisador bom não dá em árvore.', presente: { runa_epica: 1 } },
  // ---------- Capítulo 11 · A carta para o Porto (Nv 45 a 49) ----------
  { id: 'c9', cap: 11, nv: 45, npc: 'v_tiao', nome: 'Três pedras', libera: [],
    pedido: 'Boas-vindas ao Juncal, casa em cima d\'água! A pedra que brilha aqui leva longe: toque nela, vá a outra e volte. E já que está aqui, pesque duas traíras, que a despensa está vazia.',
    lembra: 'A janta não sai sem traíra! E aproveite a pedra para conhecer o caminho.',
    etapas: [
      { ev: 'totem', k: 'juncos', ja: 'totem', txt: 'Toque o totem do Juncal', alvo: 'totem:juncos' },
      { ev: 'viajar', n: 2, txt: 'Viaje de totem: vá a outro e volte ao Juncal', alvo: 'totem:juncos' },
      { ev: 'pesca', k: 'traira', n: 2, txt: 'Pesque 2 traíras', alvo: 'spot' },
    ],
    pronto: 'Traíra frita e três pedras acesas! O Aldo mandou recado: precisa de alguém que leve uma carta para o Porto de Vael.' },
  { id: 'c10', cap: 11, nv: 47, npc: 'lider', nome: 'A carta pela estrada', libera: [],
    pedido: 'Preciso que esta carta chegue ao Porto de Vael. Ninguém volta de lá faz anos, e eu preciso saber se ainda tem gente viva. Vá pela estrada, não pela pedra. E cuidado: os Velados vigiam o leste.',
    lembra: 'A carta é a única chance de saber do Porto. Cuidado com a emboscada no leste.',
    etapas: [
      { ev: 'matar', campos: ['c_v9', 'c_v6'], n: 6, txt: 'Emboscada no caminho: derrube 6 monstros nos campos Nv 47 e 48' },
    ],
    pronto: 'Você passou pela emboscada. Agora a última parte: a estrada do sul, até o Porto. Fale comigo quando estiver pronto.' },
  { id: 'h11', cap: 11, nv: 48, npc: 'lider', nome: 'O Porto esquecido', libera: ['B4'], liberaNaEtapa: 1,
    pedido: 'Uma Velada guarda a estrada do sul: a Maíra, a Velada da Maré. Derrube ela e leve a minha carta à Capitã Odete, no Porto de Vael.',
    lembra: 'A carta ainda está com você? O Porto precisa saber que não está esquecido.',
    etapas: [
      { ev: 'matar', hc: 'maira', txt: 'Derrote Maíra, a Velada da Maré, no campo Nv 48',
        diz: 'Maíra cai. A névoa da estrada do sul se abre até o mar.' },
      { ev: 'falar', npc: 'v_odete', txt: 'Entregue a carta à Capitã Odete, no Porto de Vael',
        fala: 'Uma carta? Da terra? Achei que o continente tinha acabado...' },
    ],
    pronto: 'A gente tinha esquecido o resto do mundo. Todo mundo aqui. Obrigada por vir pela estrada.', presente: { pocao: 6 } },
  { id: 'c11', cap: 11, nv: 49, npc: 'm_conserva', nome: 'Conservas para longe', libera: [], titulo: 'Voz das Estradas',
    pedido: 'Carta da terra! Agora que a estrada abriu, a minha conserva pode viajar de novo, e o Old Abel está sem comida no oeste. Plante batata e milho, faça 4 packs comigo e leve de carrinho até ele.',
    lembra: 'O Abel conta com as conservas. Lá no oeste a despensa já acabou.',
    recebe: { semente_batata: 3, semente_milho: 3 },
    etapas: [
      { ev: 'plantar', k: 'batata', n: 7, txt: 'Plante 7 sementes de batata', alvo: 'lote' },
      { ev: 'plantar', k: 'milho', n: 8, txt: 'Plante 8 sementes de milho', alvo: 'lote' },
      { ev: 'pack_fez', k: 'conserva', n: 4, txt: 'Faça 4 Packs de Conservas com a Dona Marta', alvo: 'npc:m_conserva' },
      { ev: 'pack', k: 'conserva', npc: 'm_abobora', de: 'carrinho', n: 4, txt: 'Leve os 4 packs de carrinho até o Seu Abel', alvo: 'npc:m_abobora' },
    ],
    pronto: 'Antes da névoa dava para ver a Ilha do Meio daqui. Agora, toda noite, uma luz roxa sai da Gruta dos Juncos e vai para o mar. Tome, você é a Voz das Estradas.',
    presente: { selo_epico: 1 } },
  // ---------- Capítulo 12 · A luz roxa (Nv 50 a 52) ----------
  { id: 'c12', cap: 12, nv: 50, npc: 'm_conserva', nome: 'A gruta dos Juncos', libera: [],
    pedido: 'Toda noite uma luz roxa sai da Gruta dos Juncos e vai para o mar. Vá lá à noite e veja o que é. Mas leve gente com você.',
    lembra: 'A luz roxa saiu de novo ontem. Ninguém aqui dorme direito.',
    etapas: [
      { ev: 'noite', txt: 'Espere a noite (19h às 5h)' },
      { ev: 'matar', campos: ['cav_juncos'], n: 8, txt: 'Derrube 8 monstros do covil da Gruta dos Juncos' },
      { ev: 'matar', hc: 'bocarra', txt: 'Derrote Bocarra, o Maw da Gruta',
        diz: 'No fundo da gruta, Velados cantam em volta de uma pedra rachada: o selo do mar.' },
    ],
    pronto: 'Um selo no fundo da gruta? Isso é coisa da Ordem. Corra ao Mestre Ivo.' },
  { id: 'h12', cap: 12, nv: 50, npc: 'reset', nome: 'Segurar o selo', libera: ['C'],
    pedido: 'O selo do mar. Desta vez você chega antes do Kael. Encoste a marca no selo e segure: ele vai se fechar, mas os Velados vão vir em ondas. Leve o time.',
    lembra: 'Se o selo do mar cair, a Névoa toma a costa. Segure firme.',
    etapas: [
      { ev: 'pos', pos: [665.3, -264, 5], ate: 32, txt: 'Vá ao selo, no fundo da Gruta dos Juncos', alvo: 'pos' },
      { ev: 'matar', campos: ['cav_juncos'], n: 10, txt: 'Segure o selo: aguente as ondas de Velados' },
      { ev: 'pos', pos: [665.3, -264, 3], ate: 32, txt: 'Encoste a marca no selo', alvo: 'pos', marca: true, cena: 'memoria4',
        diz: 'Memória: uma moça de cabelo prateado ensina uma luz pequena a acender uma vela. "Viu? Luz não precisa ter medo."' },
    ],
    pronto: 'O selo do mar está de pé. O primeiro que a gente salva! A névoa do mar voltou para dentro dele: olhe o horizonte, a Ilha do Meio apareceu.' },
  { id: 'c13', cap: 12, nv: 52, npc: 'v_odete', nome: 'A travessia', libera: [],
    pedido: 'A ilha apareceu! Faz anos que ninguém atravessa, e eu preciso saber se ainda tem gente lá. Ponha o seu barquinho no Cais de Vael e reme até o Cais Norte da Ilha. A Maré vai te receber.',
    lembra: 'A ilha está ali, depois de tantos anos. Reme até o Cais Norte.',
    etapas: [
      { ev: 'pos', pos: [101.3, 454, 12], barco: true, txt: 'Ponha o barquinho na água no Cais de Vael', alvo: 'pos' },
      { ev: 'pesca', k: 'sardinha', n: 2, txt: 'Pesque 2 sardinhas num spot do mar', alvo: 'spot' },
      { ev: 'pos', pos: [205.5, 549.9, 14], barco: true, txt: 'Reme até o Cais Norte da Ilha', alvo: 'pos' },
      { ev: 'falar', npc: 'm_perola', txt: 'Fale com a Maré, no cais da ilha',
        fala: 'Gente do continente! ...Me deixa ver a sua mão. Faz poucos meses, um rapaz de capa cinza passou por aqui de barco. Carregava alguém dormindo nos braços. Alguém com uma estrela na mão.' },
    ],
    pronto: 'Era você. Era você nos braços dele. Fique na Vila da Maré e descanse: a Avó Coral quer falar com você.', presente: { runa_epica: 2 } },
  // ---------- Capítulo 13 · O cais de Aurora (Nv 54 a 64) ----------
  { id: 'c14', cap: 13, nv: 54, npc: 'v_coral', nome: 'Pérolas da Maré', libera: [],
    pedido: 'A ilha vive da pérola, mas pérola boa precisa de cristal daqui e de peixe de água doce, que só tem no continente. Sem pérola, a vila passa fome. Volte pelo totem, que eu espero.',
    lembra: 'A vila espera essa pérola. Cristal daqui, traíra de lá.',
    etapas: [
      { ev: 'totem', k: 'ilha', ja: 'totem', txt: 'Toque o totem da Vila da Maré', alvo: 'totem:ilha' },
      { ev: 'item', k: 'cristal', n: 2, de: 'coleta', txt: 'Minere 2 cristais', alvo: 'veio:cristal' },
      { ev: 'pesca', k: 'traira', n: 3, txt: 'Pesque 3 traíras na água doce do continente', alvo: 'spot' },
      { ev: 'pack_fez', k: 'perola', txt: 'Faça 1 Pack de Pérolas com a Maré', alvo: 'npc:m_perola' },
    ],
    pronto: 'Pérola das boas. Essa vai longe... A Capitã Odete mandou dizer que o barquinho não basta para o que vem. Fale com ela.' },
  { id: 'c15', cap: 13, nv: 60, npc: 'v_odete', nome: 'O navio da Ordem', libera: ['C2'], // C2: a área da Mina Abandonada da Ilha (2026-12-05)
    pedido: 'Barquinho é para o lago. Para cruzar até Aurora você precisa de um navio de verdade, com porão. Custa caro, mas é seu para sempre. Construa, ponha na água e ancore na ilha.',
    lembra: 'Aurora fica longe demais para barquinho. Um navio da Ordem, é disso que precisamos.',
    etapas: [
      { ev: 'criar', k: 'navio', ja: 'tem', txt: 'Crie o navio mercante na bancada (Nv 60)', alvo: 'lote' },
      { ev: 'pos', pos: [101.3, 454, 14], navio: true, txt: 'Ponha o navio na água no Cais de Vael', alvo: 'pos' },
      { ev: 'pos', pos: [205.5, 549.9, 16], navio: true, txt: 'Navegue e ancore no Cais Norte da Ilha', alvo: 'pos' },
    ],
    pronto: 'Um navio da Ordem de novo no mar! Faz trezentos anos que este porto não vê isso.' },
  { id: 'c16', cap: 13, nv: 62, npc: 'm_perola', nome: 'Quem te carregou', libera: [],
    pedido: 'O rapaz de capa cinza saiu da Gruta da Ilha naquela noite, com você nos braços. Se ele voltou, está lá. Leve gente com você.',
    lembra: 'Você não quer saber por que ele te carregou? A resposta está na gruta.',
    etapas: [
      { ev: 'time', txt: 'Monte o time (o Dario, a Cecília ou um amigo)' },
      { ev: 'matar', campos: ['cav_ilha'], n: 4, txt: 'Entre na Gruta da Ilha e abra caminho' },
      { ev: 'matar', hc: 'kael3', txt: 'Enfrente o Kael no selo da ilha', cena: 'kael3' },
      { ev: 'pos', pos: [48.3, 642.7, 4], ate: 16, txt: 'Toque no selo da ilha', alvo: 'pos', marca: true, cena: 'memoria5',
        diz: 'Memória: um rapaz de capa cinza, ferido, carrega você por uma estrada de névoa. "Aguenta. Tem uma vila logo ali."' },
      { ev: 'falar', npc: 'reset', txt: 'Mostre a insígnia que o Kael deixou cair ao Mestre Ivo',
        fala: 'Essa insígnia... é de aprendiz da Ordem. Kael foi meu aprendiz. O melhor que eu tive. Foi ele que te deixou no poço, então. Te salvando.' },
    ],
    pronto: 'Volte para a Maré. O que a Ordem começou, você vai ter que terminar do outro lado do mar.' },
  { id: 'h13', cap: 13, nv: 64, npc: 'm_perola', nome: 'A outra margem', libera: ['D1'], liberaNaEtapa: 2, titulo: 'Vento do Mar',
    pedido: 'Aurora fica do outro lado, e a costa está fechada pela névoa e por um Maw do tamanho de um barco. Abra caminho e leve as minhas pérolas no porão do navio até o Velho Sálvio, no Cais de Aurora.',
    lembra: 'Aurora está logo ali. Só falta abrir o caminho e as pérolas chegarem.',
    etapas: [
      { ev: 'matar', campos: ['c_i3', 'c_i4'], n: 10, txt: 'Derrube 10 monstros nos campos Nv 60 e 64' },
      { ev: 'matar', hc: 'abissal', txt: 'Derrote Abissal, o Maw das Marés',
        diz: 'Abissal afunda. A névoa da costa de Aurora se abre.' },
      { ev: 'pack_fez', k: 'perola', n: 2, txt: 'Faça 2 Packs de Pérolas com a Maré', alvo: 'npc:m_perola' },
      { ev: 'pack', k: 'perola', npc: 'm_ervas', de: 'porao', n: 2, txt: 'Leve os 2 packs no porão do navio até o Velho Sálvio, no Cais de Aurora', alvo: 'npc:m_ervas' },
      { ev: 'falar', npc: 'm_ervas', txt: 'Fale com o Velho Sálvio',
        fala: 'Gente do mar! ...E essa moça de olhos vermelhos com você? Olhos de Aurora. Faz trezentos anos que não vejo esses olhos.' },
    ],
    pronto: 'Boas-vindas a Aurora. Só a praça ainda tem gente. Mas à noite as janelas das casas vazias acendem sozinhas. Você é o Vento do Mar que a gente esperava.',
    presente: { selo_lendario: 1 } },
  // ---------- Capítulo 14 · As janelas acesas (Nv 68 a 80; história v2, Entrega 5) ----------
  { id: 'e1', cap: 14, nv: 68, npc: 'm_ervas', nome: 'A cidade que esqueceu', libera: [],
    pedido: 'Aurora fica logo ali, na pedra branca. Só a praça ainda tem gente. Toque o totem e entre de noite: é quando as janelas acendem. Você vai ver coisas que ninguém mais vê.',
    lembra: 'Volte à cidade de noite. As janelas acendem sozinhas, e alguém deixou recados nas ruas.',
    etapas: [
      { ev: 'totem', k: 'aurora', ja: 'totem', txt: 'Toque o totem de Aurora', alvo: 'totem:aurora' },
      { ev: 'noite', txt: 'Espere a noite em Aurora (19h às 5h)' },
      { ev: 'pistas', pontos: [[176, 1056, 'um brinquedo de madeira'], [199, 1062, 'uma coroa partida'], [192, 1084, 'uma carta, com a letra da Vesper']], txt: 'Examine os 3 ecos que brilham nas ruas de Aurora',
        diz: 'A carta diz: "Se eu acender o Coração mais uma vez, todos voltam." Assinado: Vesper.' },
      { ev: 'falar', npc: 'v_elara', txt: 'Fale com a Guardiã Elara, na praça',
        fala: 'Você leu a carta dela. Vesper foi a rainha das luzes daqui. Quando o Coração de Cristal rachou, a cidade inteira esqueceu. Ela não. Ela nunca esqueceu.' },
      { ev: 'falar', npc: 'm_obsid', txt: 'Conheça o Ônix, que corta obsidiana na costa',
        fala: 'Gente nova em Aurora? Faz tempo. Se precisar de pedra preta, é comigo. Obsidiana não esquece nada: guarda até o calor do dia em que nasceu.' },
    ],
    pronto: 'A Guardiã já sabe de você. E a moça de olhos vermelhos que veio com você... ela anda pelos bairros como se conhecesse cada pedra.' },
  { id: 'e2', cap: 14, nv: 72, npc: 'v_elara', nome: 'A casa da avó', libera: [],
    pedido: 'A sua amiga Cecília achou uma casa na rua do oeste e jura que era da avó dela. Uma parede caiu e a janela quebrou. Faça 3 paredes e 1 janela na bancada e traga para mim.',
    lembra: 'A Cecília não sai da porta daquela casa. Vamos consertar para ela.',
    etapas: [
      { ev: 'pos', pos: [156, 1084.5, 5], txt: 'Ache a casa da avó da Cecília, na rua do oeste de Aurora', alvo: 'pos', // Aurora viva: a casa de pedra branca dela
        diz: 'Cecília, parada na porta: "Eu conheço essa casa. Eu conheço até o cheiro dela."' },
      { ev: 'criar', k: 'obra_parede', n: 3, txt: 'Crie 3 paredes na bancada', alvo: 'lote' },
      { ev: 'criar', k: 'obra_janela', txt: 'Crie 1 janela na bancada', alvo: 'lote' },
      { ev: 'falar', npc: 'v_elara', entregar: { obra_parede: 3, obra_janela: 1 }, txt: 'Leve as 3 paredes e a janela à Guardiã Elara',
        fala: 'A Cecília consertou rindo: "Ficou torta. Ficou perfeita." No baú da casa tinha um colar de estrela. Ela pôs no seu pescoço: "Sangue de Aurora lembra através da Névoa. Por isso eu sonhava. Agora é seu."' },
    ],
    pronto: 'O colar da avó dela. Guarde bem: quem usa a estrela de Aurora lembra mais do que devia.', presente: { colar: { r: 2 } } },
  { id: 'e3', cap: 14, nv: 76, npc: 'alquimista', nome: 'O Catalisador da Memória', libera: [],
    pedido: 'Achei um jeito de devolver a memória a quem a Névoa comeu! Preciso de obsidiana do Ônix e de ervas do pântano do Sálvio: traga de navio e carrinho até o Abel, no Posto do Oeste. Depois, 6 cristais e 2 barras de aço para mim.',
    lembra: 'Se der certo, o Kael pode voltar a ser quem era. Sem esses ingredientes eu não faço nada.',
    etapas: [
      { ev: 'pack_fez', k: 'obsid', txt: 'Faça 1 Pack de Obsidiana com o Ônix', alvo: 'npc:m_obsid' },
      { ev: 'pack_fez', k: 'ervas', txt: 'Faça 1 Pack de Ervas do Pântano com o Velho Sálvio', alvo: 'npc:m_ervas' },
      { ev: 'pack', k: 'obsid', npc: 'm_abobora', de: 'carrinho', txt: 'Leve o Pack de Obsidiana (navio e carrinho) até o Seu Abel', alvo: 'npc:m_abobora' },
      { ev: 'pack', k: 'ervas', npc: 'm_abobora', de: 'carrinho', txt: 'Leve o Pack de Ervas (navio e carrinho) até o Seu Abel', alvo: 'npc:m_abobora' },
      { ev: 'falar', npc: 'alquimista', entregar: { cristal: 6, barra_aco: 2 }, txt: 'Leve 6 cristais e 2 barras de aço à Mirela para a síntese',
        fala: 'Obsidiana para segurar, erva para soltar, cristal para lembrar... Pronto. O Catalisador da Memória. Só dá para usar uma vez. Use bem.' },
    ],
    pronto: 'Quando o Kael estiver fraco, encoste isso nele. Se ainda sobrar alguém lá dentro, ele volta.', presente: { catalisador_memoria: 1 } },
  { id: 'h14', cap: 14, nv: 80, npc: 'v_elara', nome: 'Kael', libera: ['D2'], liberaNaEtapa: 4,
    pedido: 'A Lâmina Cinzenta entrou na Gruta da Serra de Aurora para quebrar o último selo do oeste. Leve o Dario. E leve o que a Mirela fez.',
    lembra: 'É agora ou nunca: o Kael está quebrando o selo. O Dario não pode perder o irmão de novo.',
    etapas: [
      { ev: 'ter', itens: { catalisador_memoria: 1 }, kit: true, txt: 'Leve o Catalisador da Memória na mochila' },
      { ev: 'time', txt: 'Chame o Dario (ou um jogador) para o time' },
      { ev: 'matar', campos: ['cav_aurora'], n: 4, txt: 'Entre na Gruta da Serra de Aurora e abra caminho' },
      { ev: 'matar', hc: 'kael4', txt: 'O último duelo com o Kael: com pouca vida, use o Catalisador', cena: 'kael4' },
      { ev: 'pos', pos: [-383.8, 1299.7, 4], ate: 18, txt: 'O Kael fugiu: segure o selo do oeste com o seu time', alvo: 'pos', marca: true, cena: 'memoria6',
        diz: 'Memória: a Vesper, jovem, embala a luz pequena no colo. "Vou te chamar de Aethra. Como a estrela."' },
      { ev: 'falar', npc: 'v_kael', entregar: { catalisador_memoria: 1 }, txt: 'Encare o Kael na praça de Aurora',
        fala: 'Guarde a mão longe da espada: Aurora é terra livre, aqui ninguém luta. Lembro de tudo agora. Do Dario. De você. Fui eu que te deixei no poço: ela queria você. E lembrar não muda nada. Eu sou a Geada. Você é a Chama.' },
    ],
    pronto: 'O caminho do leste está aberto, e a Geada vai chegar lá primeiro. Fique com a minha espada velha: quero te vencer sabendo que você estava armado.',
    presente: { espada: { r: 1, e: 10 }, runa_lendaria: 1 } },
  // ---------- Capítulo 15 · O último selo (Nv 84 a 95) ----------
  { id: 'e4', cap: 15, nv: 84, npc: 'm_brasa', nome: 'Brasa viva', libera: [],
    pedido: 'Brasa viva é a pedra que não apaga. O Tomás, lá no continente, vai precisar dela para o que vem. Fale com o Brás, toque o totem e leve dois packs até o Mestre Pedrão, na Clareira.',
    lembra: 'Brasa viva não espera esfriar. O Pedrão leva até o Tomás.',
    etapas: [
      { ev: 'falar', npc: 'v_bras', txt: 'Fale com o Brás, o vigia da Vila do Véu',
        fala: 'Alguém anda acendendo as pedras do leste. Toda noite uma acende sozinha, mais perto do Morro do Véu. Fique de olho.' },
      { ev: 'totem', k: 'posto_leste', ja: 'totem', txt: 'Toque o totem da Vila do Véu', alvo: 'totem:posto_leste' },
      { ev: 'pack_fez', k: 'brasa', n: 2, txt: 'Faça 2 Packs de Brasa Viva com a Fagulha', alvo: 'npc:m_brasa' },
      { ev: 'pack', k: 'brasa', npc: 'm_pedra', de: 'carrinho', n: 2, txt: 'Leve os 2 packs (navio e carrinho) até o Mestre Pedrão, na Clareira', alvo: 'npc:m_pedra' },
    ],
    pronto: 'O Pedrão mandou a brasa direto para a forja do Tomás. Ele disse que quer te ver. Com a sua melhor arma.' },
  { id: 'e5', cap: 15, nv: 88, npc: 'ferreiro', nome: 'A estrela na lâmina', libera: [], gravar: true,
    pedido: 'Brasa de Aurora! Com ela eu gravo a sua estrela numa lâmina. Mas tem que ser uma lâmina à altura: Lendária ou melhor, equipada. E me traga 10 barras de aço e 10 cristais.',
    lembra: 'A forja está quente e a brasa esperando. Falta a lâmina e o material.',
    etapas: [
      { ev: 'arma', min: 3, ja: 'arma', txt: 'Equipe uma arma Lendária (ou melhor)' },
      { ev: 'falar', npc: 'ferreiro', entregar: { barra_aco: 10, cristal: 10 }, txt: 'Leve 10 barras de aço e 10 cristais ao Tomás',
        fala: 'Segura firme. ...Pronto. Olha a estrela brilhando no metal. Igual à da sua mão.' },
    ],
    pronto: 'A estrela está na lâmina, e ganhou um reforço de graça. Agora ela é sua de verdade: da Aurora.' },
  { id: 'e6', cap: 15, nv: 92, npc: 'v_elara', nome: 'O Véu', libera: [],
    pedido: 'O Kael passou rindo pela praça: diz que a Geada sobe o Morro do Véu antes da Chama. O último selo está lá, e a Vesper também vai estar. Um Warrok coberto de cristal guarda a subida: o Arauto do Véu. Limpe o campo e suba antes deles.',
    lembra: 'Se a Vesper chegar antes ao último selo, tudo que a gente fez foi à toa.',
    etapas: [
      { ev: 'matar', campos: ['c_a7'], n: 10, txt: 'Derrube 10 monstros no campo Nv 90' },
      { ev: 'matar', hc: 'arauto', txt: 'Derrote o Arauto do Véu' },
      { ev: 'pos', pos: [620, 1360, 12, 45], txt: 'Suba ao alto do Morro do Véu', alvo: 'pos', cena: 'vesper_veu',
        diz: 'A Vesper congela todo mundo com um gesto e quebra o último selo. O Mestre Ivo chega pelo totem e se põe na sua frente. Sai ferido.' },
      { ev: 'pos', pos: [620, 1360, 12, 45], txt: 'Encoste a marca nos pedaços do último selo', alvo: 'pos', marca: true, cena: 'memoria7',
        diz: 'Memória: uma estrela cai, uma lasca dela vira uma criança de luz, e a Vesper a acha. Você é o último fragmento vivo de Aethra.' },
      { ev: 'falar', npc: 'v_elara', txt: 'Volte à Elara, em Aurora',
        fala: 'Então é isso. Você é a estrela. Por isso ela te quer. E é por isso que o Kael também te quer: a Geada quer a estrela para ela.' },
    ],
    pronto: 'O Mestre Ivo foi levado para a Vila do Véu. Vá vê-lo. Ele quer falar com você antes de tudo.' },
  { id: 'h15', cap: 15, nv: 95, npc: 'reset', nome: 'A bênção da Ordem', libera: ['D3'], titulo: 'Luz de Aurora',
    pedido: 'Estou bem. Mais ou menos. A Lúcia quer me fazer um elixir com garoupa e atum, dos spots raros: use o radar. E limpe o campo do Nv 95, que o caminho do Pico tem que estar livre.',
    lembra: 'Sem o elixir eu não aguento a subida. E o caminho do Pico precisa estar limpo.',
    etapas: [
      { ev: 'pesca', k: 'garoupa', txt: 'Pesque 1 Garoupa num spot raro (use o radar)', alvo: 'spot' },
      { ev: 'pesca', k: 'atum', txt: 'Pesque 1 Atum num spot raro', alvo: 'spot' },
      { ev: 'falar', npc: 'curandeira', entregar: { garoupa: 1, atum: 1 }, txt: 'Leve a garoupa e o atum à Irmã Lúcia',
        fala: 'Peixe do mar fundo, para quem segurou a Névoa com o corpo. Leve o elixir ao Mestre Ivo. E diga que ele é teimoso.' },
      { ev: 'matar', campos: ['c_a8'], n: 12, txt: 'Derrube 12 monstros no campo Nv 95' },
    ],
    pronto: 'De pé de novo. A Ordem esperou trezentos anos por você. O caminho do Pico está aberto. Vai. ...Ouviu? É a voz dela, lá de cima: "Venha. Traga seus amigos, se quiser. Eles vão esquecer você de qualquer jeito."',
    presente: { runa_lendaria: 1 } },
  // ---------- Final · O Coração de Cristal (Nv 98 a 100) ----------
  { id: 'f1', cap: 16, nv: 98, npc: 'lider', nome: 'Todos juntos', libera: [],
    pedido: 'Te achei dormindo do lado do poço. Lembra? Antes de subir aquele Pico, passe em quem te ajudou. Ninguém vai deixar você ir sem uma lembrança.',
    lembra: 'Antes do Pico, passe em quem te ajudou. Ninguém vai deixar você ir sem uma lembrança.',
    etapas: [
      { ev: 'falar', npc: 'ferreiro', txt: 'Despeça-se do Tomás', fala: 'A bigorna rachada, lembra? Agora vai, e volta com saúde. A forja fica acesa.' },
      { ev: 'falar', npc: 'curandeira', txt: 'Despeça-se da Irmã Lúcia', fala: 'Leve as minhas poções. Todas. Não discuta.' },
      { ev: 'falar', npc: 'andarilho', txt: 'Despeça-se do Bento', fala: 'Do poço até o Pico. Quem diria. Cuida do Presa-de-Prata.' },
      { ev: 'falar', npc: 'comerciante', txt: 'Despeça-se da Rosa', fala: 'A carroça que você achou pagou a minha casa. Essa aqui é por conta da casa.' },
      { ev: 'falar', npc: 'guardiao', txt: 'Despeça-se do Gaspar', fala: 'Passe da caverna você não precisa mais. Precisa de coragem. Isso você tem.' },
      { ev: 'falar', npc: 'alquimista', txt: 'Despeça-se da Mirela', fala: 'Um catalisador dos bons. O melhor que já saiu do meu caldeirão.' },
      { ev: 'time', txt: 'Monte o time para a subida' },
      { ev: 'totem', k: 'ultimo_pouso', ja: 'totem', txt: 'Encontre todos no Último Pouso, ao pé do Pico', alvo: 'totem:ultimo_pouso' },
      { ev: 'falar', npc: 'v_celeste', txt: 'Peça a bênção da Irmã Celeste', fala: 'Que a luz que te trouxe até aqui te leve até o fim. As suas armas estão abençoadas.' },
    ],
    pronto: 'Está todo mundo aqui. O Kael e a Geada subiram antes: querem o Coração para eles. O caminho da Gruta da Névoa está aberto.',
    presente: { pocao: 10, pocao_mana: 10, selo_lendario: 1, runa_lendaria: 1 } },
  { id: 'f2', cap: 16, nv: 100, npc: 'v_rui', nome: 'A Gruta da Névoa', libera: [],
    pedido: 'A Gruta da Névoa leva à câmara do Coração. Quem a guarda é o Sentinela de Cristal, um golem do tamanho de uma torre. O Kael e a Geada entraram antes. Não deixe eles chegarem primeiro.',
    lembra: 'O Sentinela guarda a câmara do Coração. A Geada do Kael já está na gruta.',
    etapas: [
      { ev: 'matar', campos: ['cav_nevoa'], n: 6, txt: 'Atravesse a Gruta da Névoa' },
      { ev: 'matar', hc: 'sentinela', txt: 'Derrote o Sentinela de Cristal',
        diz: 'O Sentinela desmorona em mil pedaços de cristal. Atrás dele, a câmara do Coração pulsa, roxa.' },
    ],
    pronto: 'O caminho está livre. Ela está lá dentro. Fale comigo quando estiver pronto: não tem volta.' },
  { id: 'f3', cap: 16, nv: 100, npc: 'v_rui', nome: 'Vesper', libera: ['fim'], grande: true, titulo: 'Estrela de Aethra',
    pedido: 'A Vesper espera no Coração. Ela vai usar fogo, gelo e raio. Depois a Névoa, para seus amigos esquecerem de você. No fim, vai se fundir ao Coração. Não solte a sua luz.',
    lembra: 'Ela espera no Coração. Não solte a sua luz.',
    etapas: [
      { ev: 'matar', hc: 'vesper', txt: 'Vença a Vesper no Coração de Cristal' },
      { ev: 'pos', pos: [155.5, 1399.5, 5], ate: 18, txt: 'Encoste a marca no Coração de Cristal', alvo: 'pos', marca: true, cena: 'final',
        diz: 'A rachadura do Coração fecha com a sua luz. A névoa some do céu no mundo inteiro.' },
      { ev: 'falar', npc: 'reset', txt: 'Volte ao Mestre Ivo, na Clareira',
        fala: 'A Névoa acabou. Aurora tem gente de novo, e a Vesper guarda o Coração como espírito. ...Mas olhe além da cordilheira. A estrela não caiu sozinha. Tinha outras.' },
    ],
    pronto: 'Você é a Estrela de Aethra. Tome: a Ordem guardou isso trezentos anos para este dia. Continua...',
    presente: { runa_mitica: 1, selo_mitico: 1 } },
];
// Prêmio de cada missão: a que abre região ou recurso (libera) vale xp do XP do nível nv e ouro x nv; as outras, xpEtapa e ouroEtapa
export const HISTORIA_PREMIO = { xp: 0.3, ouro: 25, xpEtapa: 0.12, ouroEtapa: 10 };
// Desbloqueio por nível do herói (além do nível de cada profissão, que continua igual). As skills já abrem por nível
// (HABS[k].libera em shared/progresso.js, regra do Quimera) e não mudam aqui.
// receita: RECEITAS (aba Criar); obra: CONSTRUCOES e FERRAMENTAS_FAZENDA (o navio já pede Nv 60 no FERRAMENTAS_FAZENDA);
// evoluir[r]: nível para evoluir uma peça para a raridade r (1 Raro ... 4 Mítico); carrinho[n]: melhorar o carrinho
// para o nível n; o resto: comprar terreno, fazer pack, reforçar e a alquimista Mirela.
export const LIBERA_NIVEL = {
  receita: { barra_ferro: 3, barra_cobre: 3, carvao: 3, espada: 3, botas: 3, short: 3, calca: 3, chapeu: 5, capa: 5, cajado: 5, peitoral: 8, colar: 12, barra_aco: 15,
    carne_assada: 6, sopa_legumes: 6, pao_milho: 6, ensopado: 6, torta_abobora: 6, peixe_assado: 8 },
  obra: { bancada: 3, bigorna: 3, fornalha: 5, fogao: 6, regador: 6, vara: 8, radar_pesca: 8, barquinho: 10, galao: 15, carrinho: 15 },
  evoluir: [0, 10, 20, 35, 50],
  carrinho: [0, 0, 20, 30, 40],
  terreno: 8, pack: 12, reforcar: 12, alquimia: 40,
};
// o que é recurso de missão (libera de HISTORIA que não é zona): o que bloqueia e a frase do aviso
export const RECURSOS_HISTORIA = { forja: 'a forja e a banca', lobo: 'a montaria', pesca: 'a pescaria', fim: 'o céu sem Névoa' }; // fim: a última missão (o app limpa o céu)

// ---------- Títulos (André 2026-11-12: "títulos com funções" que dão bônus) ----------
// Cada título sai de um feito. Só um fica em uso por vez (troca a hora que quiser, no menu do personagem, aba Títulos)
// e o bônus só vale enquanto ele está em uso. O título em uso aparece em cima da cabeça, acima do nome e do nível.
// r = brilho (0 Comum ... 4 Mítico, as cores de RARIDADES): quanto mais difícil, mais bonito na cabeça.
// cond: { abates: n } monstros derrubados · { boss: id } venceu o boss de mundo · { hc: id } venceu o chefe da história ·
//   { hist: id } entregou a missão da história · { prof: k, nv } profissão k no nível nv.
// b (bônus): critico (+ chance) · dano, vida, defesa, xp (dos monstros), ouro (dos monstros): + fração ·
//   extra (coleta, pesca e colheita da profissão do título: chance de +1) · raridade (criar na profissão do título:
//   + chance de subir a raridade) · venda (Mercador: a Rosa e o Tomás pagam mais).
// Quem decide é o servidor (shared/progresso.js titulosNovos e bonusTitulo; Simulacao.conferirTitulos e acao 'titulo').
// Títulos por nível do herói ficam para depois (André).
export const TITULO_BONUS_NOME = { critico: 'crítico', dano: 'dano', vida: 'vida', defesa: 'defesa', xp: 'XP dos monstros', ouro: 'ouro dos monstros', venda: 'na venda' };
const TITULO_EXTRA = { min: 'minério extra', len: 'lenha extra', pes: 'peixe em dobro', faz: 'colheita extra', fer: 'raridade ao forjar', alf: 'raridade ao costurar' };
export const textoBonusTitulo = (t) => Object.entries(t.b).map(([k, v]) => k === 'vigor' ? `-${Math.round(v * 100)}% vigor no pack` : `+${Math.round(v * 1000) / 10}% ${(k === 'extra' || k === 'raridade') ? TITULO_EXTRA[t.cond.prof] : TITULO_BONUS_NOME[k]}`.replace('.', ',')).join(', ');
export const TITULOS = {
  // caça
  cacador_novato: { nome: 'Caçador Novato', r: 0, como: 'Derrubou 100 monstros', cond: { abates: 100 }, b: { dano: 0.02 } },
  cacador: { nome: 'Caçador', r: 1, como: 'Derrubou 1.000 monstros', cond: { abates: 1000 }, b: { dano: 0.04 } },
  flagelo: { nome: 'Flagelo das Feras', r: 3, como: 'Derrubou 5.000 monstros', cond: { abates: 5000 }, b: { dano: 0.06, critico: 0.03 } },
  // bosses de mundo (o da Garra do Abismo só aparece na aba quando o boss entrar no jogo)
  quebra_golem: { nome: 'Quebra-Golem', r: 2, como: 'Venceu o Brasaferro', cond: { boss: 'brasaferro' }, b: { defesa: 0.06 } },
  rei_matilha: { nome: 'Rei da Matilha', r: 2, como: 'Venceu o Uivo-Rei', cond: { boss: 'uivo_rei' }, b: { critico: 0.05 } },
  devorador: { nome: 'Devora-Devorador', r: 2, como: 'Venceu a Mandíbula Velha', cond: { boss: 'mandibula' }, b: { vida: 0.06 } },
  rompe_couraca: { nome: 'Rompe-Couraça', r: 3, como: 'Venceu o Chifre-de-Ferro', cond: { boss: 'chifre_ferro' }, b: { dano: 0.06 } },
  abismo: { nome: 'Caçador do Abismo', r: 3, como: 'Venceu a Garra do Abismo', cond: { boss: 'garra_abismo' }, b: { critico: 0.04, dano: 0.04 } },
  mata_tita: { nome: 'Matador de Titãs', r: 3, como: 'Venceu o Colosso Gélido', cond: { boss: 'colosso_gelido' }, b: { vida: 0.08, defesa: 0.04 } },
  mata_dragao: { nome: 'Mata-Dragões', r: 4, como: 'Venceu o Dragão de Cinzas', cond: { boss: 'dragao_cinzas' }, b: { critico: 0.08, dano: 0.05 } },
  // Guilda dos Aventureiros (André 2026-11-18): subir de rank dá o título do rank (shared/guilda.js)
  guilda_E: { nome: 'Aventureiro Rank E', r: 0, como: 'Chegou ao rank E da Guilda', cond: { guilda: 'E' }, b: { xp: 0.02 } },
  guilda_D: { nome: 'Aventureiro Rank D', r: 0, como: 'Chegou ao rank D da Guilda', cond: { guilda: 'D' }, b: { ouro: 0.03 } },
  guilda_C: { nome: 'Aventureiro Rank C', r: 1, como: 'Chegou ao rank C da Guilda', cond: { guilda: 'C' }, b: { dano: 0.03 } },
  guilda_B: { nome: 'Aventureiro Rank B', r: 1, como: 'Chegou ao rank B da Guilda', cond: { guilda: 'B' }, b: { defesa: 0.04 } },
  guilda_A: { nome: 'Aventureiro Rank A', r: 2, como: 'Chegou ao rank A da Guilda', cond: { guilda: 'A' }, b: { critico: 0.03 } },
  guilda_S: { nome: 'Aventureiro Rank S', r: 3, como: 'Chegou ao rank S da Guilda', cond: { guilda: 'S' }, b: { dano: 0.05 } },
  guilda_SS: { nome: 'Aventureiro Rank SS', r: 4, como: 'Chegou ao rank SS da Guilda', cond: { guilda: 'SS' }, b: { dano: 0.06, critico: 0.03 } },
  // Arena PvP (André 2026-11-21, shared/arena.js): os da loja só saem da Loja da Arena; o Gladiador vem das vitórias
  gladiador: { nome: 'Gladiador', r: 1, como: 'Venceu 10 partidas na Arena', cond: { pvpV: 10 }, b: { defesa: 0.02 } },
  arena_lamina: { nome: 'Lâmina da Arena', r: 2, como: 'Comprado na Loja da Arena', cond: { loja: 'pvp' }, b: { dano: 0.03 } },
  arena_muralha: { nome: 'Muralha da Arena', r: 2, como: 'Comprado na Loja da Arena', cond: { loja: 'pvp' }, b: { defesa: 0.03 } },
  arena_lenda: { nome: 'Lenda da Arena', r: 3, como: 'Comprado na Loja da Arena', cond: { loja: 'pvp' }, b: { dano: 0.03, critico: 0.03 } },
  // Patente de Guerra (André 2026-11-26, PATENTE): a maior patente que já pegou num mês fica para sempre; sem bônus
  pat1: { nome: 'Soldado', r: 0, como: 'Chegou a Soldado na guerra (5 abates no mês)', cond: { pat: 1 }, b: {} },
  pat2: { nome: 'Cabo', r: 0, como: 'Chegou a Cabo na guerra (15 abates no mês)', cond: { pat: 2 }, b: {} },
  pat3: { nome: 'Sargento', r: 1, como: 'Chegou a Sargento na guerra (30 abates no mês)', cond: { pat: 3 }, b: {} },
  pat4: { nome: 'Tenente', r: 1, como: 'Chegou a Tenente na guerra (50 abates no mês)', cond: { pat: 4 }, b: {} },
  pat5: { nome: 'Capitão', r: 2, como: 'Chegou a Capitão na guerra (80 abates no mês)', cond: { pat: 5 }, b: {} },
  pat6: { nome: 'Comandante', r: 3, como: 'Chegou a Comandante na guerra (120 abates no mês)', cond: { pat: 6 }, b: {} },
  pat7: { nome: 'Lenda da Guerra', r: 4, como: 'Chegou a Lenda na guerra (180 abates no mês)', cond: { pat: 7 }, b: {} },
};
// profissões: Nv 10 (Raro) e Nv 20 (Lendário) de cada uma
for (const [k, n10, n20, bk, v] of [
  ['min', 'Minerador Experiente', 'Mestre Minerador', 'extra', 0.05], ['len', 'Lenhador Experiente', 'Mestre Lenhador', 'extra', 0.05],
  ['pes', 'Pescador Experiente', 'Mestre Pescador', 'extra', 0.05], ['faz', 'Fazendeiro Experiente', 'Mestre da Colheita', 'extra', 0.05],
  ['fer', 'Ferreiro Experiente', 'Mestre Ferreiro', 'raridade', 0.03], ['alf', 'Alfaiate Experiente', 'Mestre Alfaiate', 'raridade', 0.03],
  ['coz', 'Cozinheiro Experiente', 'Mestre Cuca', 'vida', 0.03], ['mer', 'Mercador Experiente', 'Grande Mercador', 'venda', 0.05]]) {
  // Mercador também tira vigor do pack (André 2026-11-30, opção A): Experiente -5%, Grande Mercador -10% (transporte.js vigorPack)
  const vg = k === 'mer' ? { vigor: v } : {}, vg2 = k === 'mer' ? { vigor: v * 2 } : {};
  TITULOS[k + '10'] = { nome: n10, r: 1, como: `${PROFISSOES[k].nome} Nv 10`, cond: { prof: k, nv: 10 }, b: { [bk]: v, ...vg } };
  TITULOS[k + '20'] = { nome: n20, r: 3, como: `${PROFISSOES[k].nome} Nv 20`, cond: { prof: k, nv: 20 }, b: { [bk]: v * 2, ...vg2 } };
}
for (const t of Object.values(TITULOS)) t.txt = textoBonusTitulo(t) || (t.cond.pat ? 'Patente de Guerra' : ''); // patente não dá bônus (André 2026-11-26) // "+5% crítico" (a aba mostra "Venceu o Uivo-Rei · +5% crítico")
// título que ainda não dá para ganhar (boss esperando o modelo) não aparece na aba
export const tituloAtivo = (id) => { const c = TITULOS[id]?.cond; return !!c && !(c.boss && BOSSES_MUNDO[c.boss]?.ativo === false); };

// Mata nativa (André 2026-11-16, árvores plantadas, mapa v6 aprovado; "remoção aprovada" no PR): o mundo fica só com
// ~1.150 das 14.794 árvores. Perto das vilas e bairros (raio + 55 m) fica 1 em 40 ("senão ninguém planta"); no resto,
// 1 em 12. As que ficam renascem em 24 h (COLETA.arvore.volta); a madeira passa a vir do plantio (entrega 3) e, para
// quem está começando, dos galhos soltos no chão. O sorteio sai da posição (o mesmo do mapa v6), e cada árvore guarda o
// número de antes (n): o id m<n> continua o mesmo (o que já estava cortado e gravado no banco não muda de árvore).
export const NATIVAS = { pertoVila: 55, umEmPerto: 40, umEmLonge: 12 };
{
  const vilas = [{ x: 0, z: 0, r: 34 }, ...VILAS_TERRENO.map((V) => ({ x: V.area.x, z: V.area.z, r: Math.max(V.area.rx, V.area.rz) }))];
  const fica = (a) => {
    const x = Math.round(a.hx ?? a.x), z = Math.round(a.hz ?? a.z), h = ((Math.imul(x, 73856093) ^ Math.imul(z, 19349663)) >>> 0) >>> 7;
    return h % (vilas.some((v) => Math.hypot(x - v.x, z - v.z) < v.r + NATIVAS.pertoVila) ? NATIVAS.umEmPerto : NATIVAS.umEmLonge) === 0;
  };
  const nativas = [], vivas = new Set();
  // Rio Claro (2026-11-16): a vila nova é maior e empurra as árvores de perto para outro lugar; o sorteio acima sai da
  // posição, então estas 18 (as que ficavam antes) seguem no mapa, só um pouco mais para fora (nada some)
  const ficamRio = new Set([6538,6595,6599,6600,6602,6737,6738,6849,6852,6893,6988,6993,7213,7214,7292,7293,7537,7738]);
  MAPA_CLAREIRA.mata.forEach((a, n) => { if (fica(a) || ficamRio.has(n)) { nativas.push({ ...a, n }); vivas.add(a); } });
  NATIVAS.antes = MAPA_CLAREIRA.mata.length;
  MAPA_CLAREIRA.mata = nativas;
  // orelha-de-pau grudada em árvore que saiu ficava flutuando no ar (André 2026-11-16): sai junto com a árvore.
  // O resto do mato (cogumelo no pé, samambaia, arbusto) está no chão e fica.
  const C = MAPA_CLAREIRA.cenario, antes = C.enfeites.length;
  C.enfeites = C.enfeites.filter((e) => !ORELHA_DA_ARVORE.has(e) || vivas.has(ORELHA_DA_ARVORE.get(e)));
  NATIVAS.orelhasFora = antes - C.enfeites.length;
}
// Nativas novas (André 2026-11-17: "em volta de lagos, ruínas... coloca umas árvores permanentes", "poucas árvores nas
// áreas de plantio", "nos bosques pode dar uma caprichada"; total do mundo no máximo 8-9 mil contando as plantadas, ver
// PLANTIO.maxMundo). Esboço 18-20-nativas-*.png aprovado ("Prós 2"). Renascem em 24 h como as outras. "x,z,s,ry,v;..."
// (escala, giro, modelo); o chão (y) sai do relevo do mundo grande, igual à mata de antes; o número (n) continua depois
// das 14.794 de antes, então o id m<n> de nenhuma árvore muda.
export const NATIVAS_NOVAS = '-58.79,-46.26,0.95,3.95,0;-45.9,-41.68,0.91,5.7,0;-66.64,-37.62,1.11,1.37,0;-65.43,-30.41,0.94,3.73,0;-70.5,-21.71,1.15,4.58,0;-62.06,-21.56,1.07,2.34,0;-78.01,-5.86,0.89,4.36,0;-69.67,-5.7,1,4.99,0;-62.5,2.37,1.17,0.72,0;-70.74,18.52,1.14,0.74,0;30.35,-73.83,1.09,1.94,2;22.2,-66.1,1.03,0.75,1;5.68,-62.79,1.2,4.48,0;10.27,-62.61,0.87,3.78,0;42.68,-53.22,1.17,2.47,1;-77.55,50.7,1.1,3.79,0;-93.38,90.17,1.11,6.12,0;-101.55,94.61,0.88,0.22,0;-90.59,101.63,1.09,0.18,1;-86.57,106.1,1.09,1.39,0;-90.76,122.16,1,4.86,0;-97.73,126.71,1.09,0.15,2;-89.43,133.8,1.13,4.05,1;-74.76,137.65,1.14,2.23,0;-78.79,141.58,0.89,5.43,1;-86.21,145.34,1.17,1.14,2;-81.56,153.82,1.08,1.26,0;-69.32,153.64,1.05,3.33,2;90.37,242.57,0.88,5.17,1;65.52,245.4,1.17,6.1,1;73.25,250.05,1.01,3.5,1;114.29,249.38,1.05,5.63,1;98.16,253.29,0.92,5.5,2;105.72,253.54,1.19,6.26,0;126.02,258.3,0.96,0.16,2;54.64,261.2,1.19,5.49,1;113.92,262.52,0.91,2.04,1;53.43,270.01,0.98,0.82,1;121.81,1009.59,1.12,2.39,0;113.68,1022.63,1.15,3.11,2;102.45,1038.39,0.98,6.13,1;109.93,1050.65,0.95,5.2,1;105.47,1054.32,1.02,5.54,0;245.6,989.82,1.2,4.94,1;250.09,994.33,1.14,5.29,0;262.13,994.11,0.97,5.97,0;238.45,998.07,0.89,3.83,0;254.24,1001.56,1.19,6.21,0;266.38,1002.63,1.14,0.39,1;273.71,1006.32,1.18,2.77,2;290.67,1018.25,0.97,5.35,1;286.51,1045.44,1.19,5.05,1;118.74,1157.78,0.85,1.44,1;138.65,1165.2,1.13,5.12,0;198.11,1169.9,1.01,2.56,0;190.66,1173.45,1.1,3.84,0;162.8,1190.54,1.2,3.25,0;285.86,1146.73,0.94,4.4,0;297.6,1146.12,1.17,2.48,1;281.49,1150.22,0.93,1.92,1;290.45,1153.25,0.9,1.54,0;281.31,1157.41,0.93,3.82,0;229.69,1174.19,1.01,2.71,0;234.66,1174.25,1.01,4.13,1;609.73,1106.38,0.86,0.71,0;622.64,1114.56,1.12,5.41,2;557.54,1118.42,1.17,5.43,0;529.38,1121.71,0.97,2.24,2;549.61,1125.47,0.96,3.28,2;453.73,1054.39,1.07,3.26,1;429.44,1058.01,1.11,4.26,0;466.32,1061.79,0.85,3.95,0;490.44,1062.1,0.97,0.3,1;554.34,1061.79,1.1,4.42,0;498.56,1069.55,1.02,6.26,0;834.56,1118.64,1.02,5.11,1;853.45,1117.58,0.95,5.63,0;813.75,1121.85,0.95,2.06,0;818.73,1121.34,0.96,5.96,2;842.22,1122.56,0.91,4.75,2;786.32,1126.76,1.11,5.99,0;818.56,1134.54,0.91,0.98,0;846.42,1138.56,0.98,0.61,0;842.32,1058.55,1.17,1.96,1;854.33,1069.53,0.86,6.17,2;862.49,1069.8,1.02,0.58,0;853.92,1078.34,0.94,5.4,0;842.76,1081.72,1.01,5.79,0;810.12,1089.96,1.06,5.3,0;38.22,-281.97,1.09,0.3,2;37.65,-261.6,1.1,4.34,0;38.76,-238.32,1.05,4.91,2;10.3,-210.05,1.14,2.62,0;-21.62,-182.56,0.95,5.54,0;-21.84,-170.2,0.86,5.75,1;-54.52,-153.97,1.03,2.9,1;-61.87,-142.28,0.99,4.82,2;-65.9,-137.3,1.11,2.93,0;-70.26,-126.42,0.98,2.03,2;-62.7,-126.26,1.15,3.38,0;254.02,-381.36,0.89,3.64,1;261.81,-378.71,1.16,1.66,2;206.37,-370.55,0.88,1.77,2;217.61,-366.32,0.99,5.82,0;226.03,-365.68,1.1,3.36,1;238.32,-365.85,1.08,1.88,0;249.76,-365.34,1.16,3.35,2;174.63,-362.72,0.89,3.91,0;242.35,-362.39,1.12,0.07,0;257.57,-362.7,0.93,3.2,0;274.5,-361.3,0.85,2.62,0;193.87,-357.84,1.11,2.43,0;210.79,-357.33,1.05,5.8,0;301.43,-357.4,1.11,3.89,0;238.54,-353.44,1.07,2.83,0;305.43,-354.78,0.96,1.82,0;198.13,-350.72,1.03,4.17,0;229.61,-346.19,1.17,4.94,1;410.32,142.05,0.99,5.14,1;386.56,157.97,1.02,6.11,0;382.73,166.75,1.05,4.15,0;377.5,169.4,1.11,5.76,1;366.37,173.24,1.11,4.48,0;357.83,189.46,1.07,4.19,0;346.69,193.26,1,1.82,0;289.83,210.17,0.99,4.65,2;693.82,26.21,1.04,1.18,0;361.3,121.97,1,2.32,0;345.81,145.21,1.03,5.35,0;322.45,161.63,1.14,3.25,0;658.05,54.42,0.9,5.52,1;646.5,57.44,1.06,4.65,0;542.03,70.15,0.96,1.14,0;586.03,69.34,0.96,5.48,2;646.72,70.63,0.94,3.88,0;657.37,70.41,0.99,2.21,0;665.41,81.95,1.05,3.33,0;41.48,1093.81,1.08,2.11,0;41.9,1102.61,0.98,2.37,0;61.39,1106.77,1.19,0.92,0;46.73,1110.12,1.14,6.07,1;78.68,1110.49,1.09,4.2,0;50.74,1113.75,0.93,4.01,2;82.69,1113.57,1.15,4.18,1;74.28,1129.21,1.13,3.78,1;-193.31,1037.76,1.18,0.11,0;-186.5,1037.61,0.88,0.85,0;-269.26,1049.53,1.02,1.1,0;-137.69,1057.53,1.1,0.49,0;-286.3,1062.21,1.15,0.87,0;-277.36,1074.05,1.05,1.92,0;-270.45,1074.31,0.86,3.02,0;-273.61,1085.66,1.03,4.65,0;-121.76,-93.84,1.16,1.07,0;-106.54,-93.53,0.89,1.46,0;-97.28,-93.48,1.04,1.32,2;-82.35,-94.77,1.04,4.12,0;-117.71,-90.12,1.18,5.58,1;-133.29,-85.24,1.03,3.88,1;-105.57,-81.95,1.1,2.59,0;-121.91,-74.22,1,2.4,0;-106.79,-74.71,1.2,5.22,0;-113.76,-70.57,0.87,3.66,0;-102.22,-70.24,0.94,2.51,0;-182.43,-65.78,1.16,6.17,2;-177.65,-61.21,1.19,0.75,0;-149.81,-57.92,0.93,5.58,1;-174.34,-54.05,1.06,5.86,0;-186.8,-49.87,0.87,5.33,1;-169.92,-50.38,1.08,3.1,0;-413.69,-162.62,1.09,6.25,0;-406.01,-46.24,1.16,1.59,0;-414.68,-41.98,1.11,0.83,1;-406.66,-18.61,1.19,2.73,0;-246.74,-329.41,1.2,0.99,1;-230.49,-249.63,1.12,3.72,0;-214,-241.31,1.04,5.55,1;-210.78,-237.68,1.13,2.95,1;-221.28,-233.9,0.87,6.24,0;-230.67,-229.24,1.19,1.15,0;-230.44,-217.6,0.96,5.98,1;-158.35,-190.48,1.14,5.37,2;-134.14,-185.74,1.14,3.96,1;-141.98,-181.59,0.94,1.09,0;-173.75,-173.37,1.06,0.6,0;-166.69,-174.72,1.01,0.45,1;354.23,1169.66,1,3.8,0;338,1174.57,1.15,4.18,0;349.21,1177.58,1.05,0.51,0;337.78,1186.16,1.08,4.19,2;354.1,1189.24,1.12,4.37,0;349.26,1209.5,0.88,0.51,2;350.13,1225.53,0.96,1.9,1;361.76,1237.34,0.96,1.39,2;366.45,1249.38,1.17,5.01,0;358.71,1261.95,1.18,1.83,0;157.89,621.36,1.13,3.81,1;161.88,625.69,0.95,3.98,1;173.26,682.62,1.08,0.93,0;189.44,686.75,1.16,3.29,0;182.66,702.56,1.15,2.23,0;174.5,705.84,1.13,1.3,0;206.55,706.42,1.18,2.45,0;194.2,709.98,1.08,0.74,0;198.45,729.53,1.19,0.17,0;185.71,741.76,1.14,0.01,0;-309.46,1157.95,1.03,0.33,2;-349.88,1177.54,0.96,5.71,0;-326.71,1182.49,0.94,5.85,1;-342.64,1185.8,1.13,4.67,2;-354.25,1206.71,0.88,0.33,0;-370.76,1213.64,1,2.61,0;61.49,1170.63,1.14,3.82,2;61.66,1181.44,0.91,1.57,1;86.15,1181.98,0.93,1.28,0;73.71,1186.16,1.01,2.37,1;61.23,1190.26,1.08,3.38,0;46.1,1222.02,0.98,0.83,1;449.6,1093.21,1.14,5.17,1;442.56,1098.54,0.93,5.82,1;454.4,1102.35,0.89,2.92,0;413.24,1106.77,1.04,5.58,1;470.69,1105.23,0.88,4.88,1;489.59,1106.6,0.98,0.12,0;426.06,1110.42,1.09,4.41,1;445.75,1109.35,1.17,0.23,0;469.47,1114.02,1.16,0.88,0;506.1,1117.45,0.95,1.61,1;485.38,1122.52,1.03,6.17,1;502.01,1122.78,0.94,1.75,2;505.61,1126.27,1.11,4.82,0;513.63,1133.61,1.19,5.82,2;658.74,1022.54,0.98,1.83,0;697.75,1021.66,0.94,3.22,0;714.47,1022.34,1.08,3.38,0;694.56,1026.39,1.04,3.59,1;654.67,1038.75,1.1,2.42,1;661.48,1037.39,1.16,0.54,2;721.35,1041.9,1.14,2.65,2;694.42,1046.4,0.92,2.37,2;734.41,1050.08,0.88,3.9,0;670.72,1053.27,1.01,1.45,0;774.07,1062.59,0.92,5.84,0;626.17,1066.49,0.9,5.44,2;761.5,1065.95,1.04,2.38,0;401.38,1117.36,1.02,5.96,2;381.23,1125.6,0.9,4.12,2;382.24,1130.01,1.12,5.31,1;481.78,1134.63,0.85,2.65,1;693.87,1081.23,1.02,2.22,0;722.67,1093.55,1.06,1.86,1;702.8,1106.2,1.02,0.16,0;673.22,1110.31,0.94,5.04,0;741.59,1109.97,1.06,3.22,1;678.5,1113.98,1.12,1.38,1;642.45,1121.34,1.17,0.48,0;661.36,1122.52,0.87,2.08,0;109.47,-398.77,0.93,3.81,0;154.68,-390.76,1.06,5.33,0;109.29,-386.36,0.97,3.18,0;158.67,-385.64,1.1,0.29,1;145.93,-381.84,1.17,5.67,0;161.95,-378.54,0.89,5.29,0;94.44,-373.69,1.16,2.42,0;133.82,-374.44,0.97,5.09,0;154.72,-369.58,0.93,5.31,2;170,-369.89,0.85,0.43,1;33.53,-366.17,0.95,5.44,1;77.57,-365.37,0.93,3.84,2;161.73,-365.34,0.86,2.85,0;61.25,-362.26,0.98,0.19,0;66.27,-362.39,0.91,4.33,1;130.57,-361.92,0.89,4.7,1;110.54,-357.92,0.98,4.73,0;53.2,-353.39,0.93,1.6,0;22.01,-318.73,1.12,3.92,2;14.16,-309.88,0.89,4.5,0;17.76,-306.39,0.91,0.37,0;441.39,98.71,1.15,6.19,0;429.75,101.88,0.91,5.94,2;426.23,106.39,0.96,0.73,1;446.32,130.65,0.93,1.04,0;421.57,138.3,0.99,0.39,0;433.41,138.02,1.12,4.97,2;417.52,149.32,0.95,0.34,2;429.43,149.93,1.13,2.04,0;265.46,194.62,0.95,0.52,0;373.36,194.56,1.11,5.05,0;370.41,205.29,1.04,4.87,1;281.41,210.71,1.2,5.4,0;278.77,214.39,0.87,2.92,1;353.92,217.79,0.86,0,2;309.78,238.17,1.04,0.23,0;537.51,6.25,1.06,3.85,0;581.51,5.45,0.97,0.31,0;574.49,10.79,0.96,3.91,2;513.78,14.7,0.87,0.74,0;545.33,18.52,1.1,5.66,2;550.36,18.45,1.06,1.89,1;517.85,26.21,1.09,2.58,1;529.69,25.98,1.16,5.55,0;510.74,46.78,1.04,4.92,0;482.07,54.42,1.17,3.46,2;-17.87,1049.35,0.91,0.18,0;-21.93,1053.44,1.16,5.11,2;6.24,1057.75,0.96,4.45,0;77.39,1058.01,1.16,2.6,0;-201.31,1062.34,1.18,1.51,2;-206.54,1065.95,1.1,3.13,1;-197.39,1065.8,1.01,0.81,0;-201.72,1069.53,1.01,5.72,0;-166.13,1070.08,0.96,3.83,1;-165.71,1077.29,0.98,6.27,0;-214.48,1085.38,1.02,1.87,0;-185.62,1085.66,0.98,0.12,0;-162.47,1098.75,0.95,3.84,0;-130.52,1098.27,0.95,1.26,2;-86.52,1097.46,1.01,2.81,1;-162.05,1105.94,1.07,0.19,1;-269.36,1113.57,1.03,6.08,0;-137.38,1114.37,0.89,2.2,2;-138.8,1118.77,1.02,0.92,0;-261.31,1122.29,1.04,1.98,0;-109.3,-106.13,1.17,1.09,0;-181.41,-77.37,0.94,0.53,0;-222.57,-46.08,0.91,5.28,0;-409.97,-62.25,1,3.55,0;-402.2,-62.19,0.85,4.62,1;-394.59,-41.64,0.92,6.23,0;-389.72,-38.72,1.02,4.68,1;-390.71,-33.51,1.06,4.59,2;-382.55,-29.76,0.99,5.41,0;-374.4,-17.24,0.92,2.32,2;-401.92,-5.34,0.99,3.54,0;-385.6,17.87,0.88,1.38,0;-425.36,-270.75,1.2,3.17,0;-433.56,-258.18,1.17,3.32,1;-421.4,-258.36,1.14,5.39,2;-438.34,-253.44,0.91,0.31,2;-418.77,-249.41,1.08,2.69,2;-441.48,-246.29,1.02,0.13,0;-438.66,-241.83,1.08,3.11,0;-425.81,-238.76,1.17,3.67,0;-430.41,-229.68,1.16,4.6,0;-421.97,-229.93,0.95,2.86,0;-425.65,-226.39,1.01,0.42,0;-437.41,-218.62,0.98,5.83,0;-441.65,-209.87,1.08,4.02,1;-461.9,-202.17,1.06,5.99,2;-453.56,-202.71,1.02,1.62,0;-441.21,-202.53,0.92,2.43,0;10.38,233.68,0.99,3.55,1;21.93,237.41,0.92,4.6,0;34.28,242.05,0.88,5.17,1;-14.71,250.05,1.06,2.55,1;6.19,258.52,0.93,0.88,0;-129.42,-249.85,1.08,3.74,2;-109.73,-246.62,0.92,0.77,1;-182.25,-241.92,1.17,3.01,0;-174.64,-241.83,0.86,1.13,0;-150.51,-242.6,0.95,1.42,2;-118.76,-241.55,1.11,2.98,0;-150.14,-233.79,0.97,3.33,1;-142.66,-229.24,1.17,5.82,1;-122.35,-230.48,1.12,3.52,2;-137.49,-226.73,1.13,5.25,0;-125.24,-225.34,1.09,4.71,1;-118.59,-222,1.01,0.22,1;-86.44,-221.41,1.09,1.39,0;-146.25,-217.68,0.91,0.81,0;-113.8,-218.32,1.11,3.44,0;329.31,1186.72,1.18,4.01,1;321.85,1190.24,1.19,4.2,0;390.79,1281.71,1.11,5.66,2;373.55,1290.02,1.16,6.26,0;397.26,1289.55,1.03,4.6,1;365.52,1297.33,1.12,1.84,0;386.58,1297.87,1.13,0.64,2;406.08,1298.21,0.92,0.57,1;386.17,1306.66,1.08,1.03,2;394.61,1306.41,1.18,1.38,0;393.41,1313.6,0.96,0.91,2;397.21,1321.52,0.92,4.49,0;386.53,1329.88,1.16,0.67,2;393.66,1334.03,0.98,2.61,0;385.76,-354.54,0.89,0.21,0;405.25,-353.39,0.91,4.08,1;353.89,-341.66,1.19,1.68,0;434.27,-342.22,0.97,4.99,1;370.35,-334.64,1.19,3.11,1;397.42,-333.67,0.96,2.96,1;425.74,-333.36,1.02,1.11,1;433.7,-330.63,0.85,4.07,0;453.99,-329.49,1.13,5.98,0;434.08,-321.83,0.93,1.43,0;453.78,-318.68,0.98,2.49,0;434.52,-314.64,0.94,3.31,1;446.38,-313.23,0.99,5.98,1;430.72,-305.68,1.13,3.94,0;454.41,-302.72,1.14,2.58,0;433.54,-294.37,0.86,3.49,1;437.5,-289.84,0.95,5.32,0;458.42,-290.38,1.01,1.99,1;817.78,1150.45,0.96,3.2,1;826.26,1157.71,1.11,1.94,0;809.98,1162.64,0.98,3.6,0;809.59,1169.83,0.87,2.09,0;790.64,1190.72,0.96,4.07,0;814.26,1194.78,0.97,0.32,1;810.55,1198.25,1.16,1.26,1;782.02,1202.15,0.86,2.99,2;814.67,1202,1,3.36,1;798.35,1205.29,1,0.76,0;774.49,1218.04,1.16,3.38,1;794.01,1221.21,1.14,2.74,0;778.55,1229.7,1.01,3.67,0;317.34,1262.67,0.86,5.19,1;293.24,1274.67,1.16,1.4,0;302.39,1274.52,1.14,2.51,1;305.78,1281.68,1.17,1.16,0;322.51,1282.17,1.17,2.77,0;325.51,1285.74,1.18,3.69,1;301.22,1297.79,1.1,5.09,1;-281.8,90.35,1.05,1.9,1;-278.08,129.58,1.18,4.37,2;-257.98,130.65,0.87,0.68,2;-258.02,137.81,0.86,5.09,2;-94.31,234.32,0.97,4.32,0;-121.24,241.68,1.04,1.84,0;-114.48,241.93,0.88,2.89,0;-98.75,245.65,0.96,3.86,1;-73.23,246.35,0.98,5.3,0;-129.99,249.44,1.17,1.16,1;-85.58,257.44,1.16,3.4,0;682.11,-202.17,1.19,6.12,0;674.45,-186,1.13,4.62,1;678.46,-173.66,1.15,1.7,0;698.17,-173.28,0.97,1.03,0;670.61,-170.32,1.12,0.61,1;686.56,-154.62,0.87,4.7,0;49.65,21.55,1.12,0.01,1;46.24,30.37,0.87,1.32,0;57.65,62.13,1.15,5.97,2;77.34,65.47,0.9,4.8,1;66.11,126.14,1.02,3.28,0;110.74,157.38,0.89,2.7,0;118.3,157.94,1.1,4.4,2;125.97,157.7,0.91,1.75,1;150.32,-6.51,0.86,5.31,1;130.19,9.26,0.96,5.55,0;125.6,18.13,1.16,4.6,1;-38.74,177.9,0.89,2.78,0;-58.6,205.91,1.2,1.78,2;-58.16,214.49,0.97,4.47,1;-1.27,293.84,1.17,2.29,1;109.28,374.38,0.95,3.26,0;109.93,406.37,1.11,4.19,1;109.54,413.56,1.09,5.84,0;-45.33,-53.22,0.9,5.32,0;-146.55,-25.87,1.11,4.73,1;-254.15,-25.48,1.18,3.77,2;-261.98,-13.21,1.1,0.69,0;-370.57,53.92,1.05,2.92,1;-353.65,53.62,0.91,4.09,0;-33.76,-241.28,0.94,1.87,0;-34.39,-230.48,0.89,0.37,2;-38.16,-221.74,0.96,2.06,1;-81.66,-165.89,1.16,1.65,0;-97.66,-118.3,0.92,5.43,0;-105.71,-109.47,0.91,2.72,0;78.13,-330.51,1.01,0.06,2;134.09,-330.08,1.14,0.76,0;157.75,-330.46,0.89,5.25,0;90.68,-325.68,0.91,5.5,1;130.32,-325.56,0.9,2.15,1;102.23,-322.3,1.14,5.84,0;57.64,-317.88,1.11,0.66,0;78.35,-317.32,1.15,6.24,1;65.6,-314.33,1.18,2.06,0;297.54,-334.14,0.92,3.56,0;281.98,-325.82,1.12,3.82,0;306.09,-325.56,0.98,3.67,1;241.98,-321.55,1.19,3.76,1;249.55,-321.78,1.14,1.67,2;258.71,-321.83,1.01,0.15,1;249.86,-314.6,1.02,5.2,1;297.59,-366.17,1.06,6.17,0;330.51,-358.72,1.17,5.19,0;249.91,-346.56,1.1,4.65,1;241.48,129.74,1.03,5.96,2;282.73,153.64,0.9,3.94,2;470.74,50.26,1.07,2.56,1;433.49,53.8,0.96,0.85,0;438.07,53.62,1.1,2.78,1;442.64,54.35,0.96,2.49,0;425.5,58.24,1.06,5.98,1;421.93,62.72,0.95,6.18,1;454.4,77.34,1.08,1.22,0;525.76,78.4,1.13,5.87,1;465.49,86.75,1.16,5.08,0;429.93,90.3,1.18,5.32,1;209.9,597.59,0.95,2.03,0;-5.54,1094.79,0.95,3.29,1;6.52,1093.38,0.89,0.21,1;-9.55,1097.25,1.16,0.1,0;86.49,1106.2,1.02,5.42,2;117.42,1114.02,0.95,5.49,1;-218.43,1034.2,0.92,1.97,1;-29.39,1058.79,1.09,2.42,0;-61.75,1061.79,0.93,3.31,0;-42.45,1066.24,1.16,6.14,0;-66.76,1070.2,1.05,2.75,0;322.54,1133.51,1.14,0.59,0;325.26,1138.61,0.92,2.07,0;362.38,1226.54,1.06,1.73,0;366.63,1237.41,1.09,0.96,1;390.44,1173.81,1.11,1.93,1;386.51,1214.59,0.96,0.06,1;390.69,1217.47,1.02,0.45,0;394.74,1221.94,0.98,3.15,2;398.37,1234.4,1.14,5.52,0;421.81,1266.79,0.96,6.23,1;430.24,1305.85,0.86,4.46,1;-174.72,994.17,1.1,1.42,2;-170.14,993.89,0.88,5.28,0;-173.78,998.57,0.95,5.25,0;-102.47,1049.28,1.02,0.71,1;-110.38,1062.21,0.93,4.3,1;170.72,-321.83,1.17,3.81,0;449.33,1261.87,1.19,5.25,0;282.71,649.53,1.15,3.8,2;290.34,649.79,0.87,4.87,0;269.29,674.18,1.08,6.24,2;633.4,-21.71,1.13,0.33,0;634.62,-14.52,0.89,0.11,0;634.76,6.11,1.02,3.05,0;621.91,9.93,0.89,5.29,2;629.93,18.6,1.15,5.56,1;170.67,-289.97,0.86,4.41,0;177.37,-281.32,1.12,0.43,0;558.3,194.32,1.02,6.04,1;374.66,253.41,0.87,1.18,0;373.26,258.62,1.04,5.21,1;-246.52,-85.78,1.16,6.13,1;-230.42,-69.46,0.91,1.27,1;122.72,-210.42,1.09,2.24,1;126.75,-206.35,0.9,4.39,0;138.69,-205.73,1.14,3.32,0;142.63,-202.35,1.17,3.19,0;126.31,-197.25,1.05,2.19,0;150.02,-198.49,0.99,4.98,1;365.57,306.72,1.19,2.58,0;365.98,313.88,1.16,0.97,2;374.56,317.53,1,1.99,0;358.56,333.24,0.93,3.65,0;329.21,341.51,0.93,3.86,2;358.19,342,0.87,0.9,0;333.68,346.1,1.03,5.04,2;354.71,349.26,0.88,5.2,1;-185.71,-138.75,1.18,0.64,2;-181.53,-129.62,1.12,2.36,1;-186.7,-113.9,0.86,4.01,1;-201.36,-109.6,0.86,6.26,0;646.47,-89.8,1.09,1.74,2;646.3,-69.43,1.05,0.04,2;642.1,-57.92,0.99,5.9,0;642.49,-50.72,0.87,6.12,1;357.63,961.81,1.06,1.45,1;334.47,973.88,1.04,2.59,2;341.28,973.93,1.04,1.15,0;346.73,985.29,1.14,5.6,2;338.08,994.33,1.18,1.28,0;342.66,994.35,1.05,2.35,0;334,998.61,1.06,2.05,2;346.16,998.49,1.17,1.49,1;342.25,1001.56,1.2,3.8,1;-94.11,1129.55,0.87,3.3,0;-94.52,1138.25,0.91,5.31,1;-109.95,1170.71,1.1,5.52,0;-102,1225.3,0.92,6.09,0;-57.25,281.23,1.14,6.12,1;-110.12,289.86,1.15,1.15,1;-58.47,290.02,0.98,2.86,0;-82.75,294.16,0.9,3.64,0;-98.62,298.1,0.98,0.76,2;-78.54,301.24,0.91,4.71,0;-154.02,354.72,1.12,3.39,2;-142.37,354.13,1.14,5.73,1;-209.91,190.34,0.89,4.55,1;-217.46,194.19,0.87,4.32,0;-202.66,197.29,1.19,4.31,1;-242.08,237.41,1.14,3.26,2;362.27,1309.82,1.09,2.36,0;369.93,1309.76,0.89,6.25,0;314.03,1333.97,0.93,2.52,1;306.52,1350.17,0.86,3.22,0;790.74,1138.37,1.16,3.18,1;786.53,1154.24,1.07,4.67,0;773.53,1246.37,1.06,0.84,2;770.25,1253.65,1.13,2.35,1;773.37,1257.96,1.17,2.61,1;345.89,-317.44,1.17,3.32,1;370.02,-313.4,0.86,5.22,1;366.01,-309.88,1.11,3.4,2;381.28,-309.39,0.94,5.65,1;386.67,-293.29,0.87,6.11,1;409.64,-285.91,0.91,4.91,2;641.69,-181.44,1.03,4.68,0;657.69,-101.37,1.11,2.95,2;90.56,1130.51,0.89,5.86,1;90.4,1150.08,1.1,1.71,0;85.61,1154.36,0.94,3.86,0;114.16,1198.42,0.94,2.27,0;77.66,1229.78,1.04,5.17,1;73.25,1273.87,1.04,4.96,0;93.41,1306.39,1.16,3.51,0;-305.58,1134.7,1.08,2.69,0;-305.35,1153.51,0.9,3.19,1;-329.92,1202,1.03,2.94,1;-361.81,1222.6,1.12,2.33,1;-278.08,1154.18,1.19,3.37,1;-270.48,1158.63,0.96,3.19,2;-278.34,1186.16,1.17,4.6,1;-293.73,1197.43,1.07,5.48,0;-314.38,1226.26,1.06,4,0;-330.07,1230.37,1.08,0.61,0;-90.08,-218.66,1.11,2.93,1;-150.37,-213.37,1.11,6.07,0;-133.68,-210.67,0.93,1.25,0;-194.78,-189.44,1.11,2.82,0;-189.8,-189.52,0.96,0.21,1;-125.7,-186.26,1.09,0.27,0;-421.67,-37.75,0.85,6.03,2;-381.65,37.35,0.94,3.24,2;-426.61,9.78,1.04,5.09,0;-413.7,38.8,0.96,4.16,1;534.07,922.77,0.99,3.2,0;541.32,929.68,0.98,3.32,2;534.64,933.43,0.91,1.3,1;538.76,938.76,0.97,5.79,0;778.37,-385.71,0.95,1.94,1;785.73,-381.48,1.19,2.13,0;778.03,-378.54,1.01,4.43,0;786.27,-374.29,1.18,1.37,2;798.54,-373.69,1.17,1.07,1;785.26,-369.89,1.17,3.09,0;790.67,-362.72,1.2,4.5,1;790.3,10.07,1.19,3.12,0;793.52,13.59,0.87,2.36,0;806.56,13.38,1.01,2.72,0;797.55,18.74,1.14,2.44,0;802.53,18.67,1.09,5.38,2;801.31,25.87,0.99,0.78,0;150.58,1229.49,1.13,5.89,0;158.04,1229.63,0.98,2.87,2;149.58,1234.69,1.16,0.26,2;158.4,1238.44,1.07,4.53,1;138.51,1241.53,0.87,0.29,2;142.19,1246.66,1.03,3.71,1;302.77,-270.39,1.1,2.68,0;314.12,-269.79,1.2,3.32,0;301.78,-265.99,1.14,4.29,0;318.51,-266.01,0.99,0.38,0;293.43,-258.44,0.99,0.4,2;302.19,-258.8,0.91,0.48,1;337.43,-257.64,1,2.43,0;298.22,-254.03,1.19,3.17,1;325.48,-253.94,1.11,2.4,1;302.61,-249.9,0.99,5.4,0;321.89,-246.77,1.14,5.3,1;330.33,-246.62,0.87,4.88,0;313.67,-241.31,1.19,1.02,0;333.56,-241.8,1.06,2.24,1;338.16,-241.67,1.07,0.33,1;305.4,-238.29,0.91,0.78,0;-261.93,334.72,0.85,5.88,0;-273.58,337.34,1.15,2.25,0;-269.95,341.82,1.15,1.14,0;238,-61.75,1.04,4.5,0;250.14,-61.44,0.92,1.05,0;266.67,-62.74,1.11,3.24,0;226.75,-58.39,1.18,4.87,0;241.82,-58.08,0.99,0.97,0;261.51,-58.42,1.13,6.13,2;270.76,-57.58,0.88,2.67,2;237.41,-54.56,1.1,2.59,1;254.29,-54.27,1.08,4.99,0;266.33,-53.95,1,2.62,0;249.87,-49.84,1.19,1.5,1;261.9,-49.62,0.92,4.27,0;238.62,-45.74,1.03,5.81,0;253.9,-45.43,1.2,5.11,2;262.34,-42.49,0.88,3.17,0;253.46,-38.23,0.95,3.56,0;270.19,-37.92,1.1,3.05,1;257.46,-33.71,0.88,4.43,0;485.95,1358.69,0.86,0.23,0;493.41,1358.77,0.91,6.04,1;477.34,1361.63,1.15,1.32,0;501.63,1362.02,1.13,2.2,1;485.59,1365.88,1.15,2.41,1;477.71,1370.42,1.12,3.46,1;482.72,1370.6,1.07,2.99,0;494.44,1369.58,1.2,1.87,1;489.77,1374.61,1.09,4.37,1;474.16,1382.33,1.02,0.21,0;478.59,1386.41,1.08,1.19,2;485.32,1385.46,1.1,5.11,2;-262.49,1330.49,1.15,3.45,1;-241.38,1329.27,0.9,5.48,2;-249.51,1334.52,1.08,4.71,1;-246.75,1338.19,0.91,3.84,1;-262.34,1349.31,0.93,1.71,0;-253.9,1350.76,0.98,5.03,0;-257.31,1357.84,1.07,2.01,2;-249.9,1357.7,0.95,4.95,0;74.68,-150.36,0.96,1.29,0;86.23,-145.78,1.17,3.43,1;82.61,-141.21,0.86,3.9,2;90.39,-137.46,0.99,0.27,1;73.85,-134.37,1.05,0.46,0;438.45,-118.16,1.17,4.57,0;449.48,-110.76,0.95,4.15,0;433.24,-106.45,1.01,3.92,0;438.22,-106.57,0.96,3.44,2;457.71,-105.21,1.05,0.23,0;442.69,-94.71,1.19,5.29,1;445.23,-85.96,0.89,5.72,0;-53.26,402.18,1.19,1.7,0;-57.45,409.31,0.94,4.58,0;-61.75,418.77,1.16,2.47,0;-57.63,421.49,1.13,0.9,1;-50.1,421.34,1.01,2.63,0;-54.42,425.82,1.04,5.6,0;-362.5,-385.79,1.12,5.54,1;-357.9,-385.87,1,3.73,1;-345.77,-386.05,1.12,1.81,2;-353.53,-381.5,1.19,1.3,2;-345.83,-377.29,0.91,5.62,1;-350.47,-369.96,0.94,1.36,2;-349.47,-365.56,1.12,3.18,0;754.51,1294.78,0.86,6.22,1;778.65,1294.24,1.14,2.15,2;765.97,1310.57,0.99,2.41,0;-418.39,153.71,1.02,5.59,0;-421.76,162.46,1.1,0.55,1;-413.39,162.22,1.12,5.72,1;-418.11,173.39,1.01,3.44,2;-414.12,178.21,0.86,0.05,1;-409.59,178.34,1.14,4.63,1;729.2,137.49,1.03,3.86,0;734.44,141.97,0.95,2.33,0;726.19,146.52,0.94,2.91,2;725.77,153.71,0.94,5.04,0;738.61,157.97,0.95,0.38,0;746.27,157.72,0.92,2.5,0;734.22,162.34,1.09,3.81,2;741.61,166.49,0.91,6.01,0;753.57,165.48,0.87,3.44,0;750.76,170.64,1.13,1.59,0;745.44,173.71,1.19,2.93,0;390.51,-430.53,1.08,3.92,2;382.26,-421.9,1.06,0.4,0;394.3,-421.66,1.11,4.99,0;390.73,-417.34,1.14,5.86,0;382.67,-414.69,0.97,2.64,0;394.72,-414.47,1.2,5.18,1;398.71,-410,1.03,5.52,0;373.9,-405.97,0.92,5.99,2;386.24,-402.58,0.97,5.47,0;378.24,-393.65,1.19,5.54,0;190.19,333.49,0.97,5.01,0;193.78,338.64,1.1,0.18,1;186.58,345.78,1.18,2.14,0;182.71,354.42,1.06,6.04,2;186.71,358.2,0.87,3.69,1;-78.54,-341.78,1.02,2.91,0;-57.65,-338.57,1.07,5.95,1;-81.93,-334.4,0.85,5.33,0;-73.51,-334.66,0.87,3.09,1;-66.76,-334.71,1.05,5.29,0;-86.09,-330.72,1.07,1.62,1;-70.77,-329.41,1.03,1.61,2;-53.84,-329.71,0.96,1.14,1;-65.59,-325.95,1.13,2.33,0;-85.68,-321.92,0.95,6.24,1;-73.75,-322.3,0.96,2.94,2;-81.7,-313.23,1.07,2.16,2;-61.4,-313.67,1.19,2.79,1;-73.85,-309.88,0.88,4.23,0;-66.22,-309.93,1.01,0.73,0;-430.79,1134.05,0.99,5.04,1;-434.78,1137.63,0.91,0.59,0;-429.55,1141.36,0.93,4.99,0;-430.16,1146.56,0.99,3.2,0;-329.54,-62.48,0.96,2.79,0;-321.98,-62.25,1.03,1.06,0;-317.39,-62.27,1.12,0,2;-330.06,-57.28,1.03,2.94,0;-313.38,-57.79,1.01,1.94,2;-314.78,-53.39,0.92,1.89,1;-310.35,-50.42,1,6.08,0;-325.63,-46.39,1.02,3.37,1;-314.16,-41.71,0.97,0.14,0;-306.52,-41.64,1.16,4.08,0;746.41,-201.73,0.95,5.59,1;753.39,-202.27,0.99,3.86,0;765.5,-202.09,1.14,5.39,2;774.7,-198.24,0.86,4.81,0;766.72,-193.29,1.16,3.95,0;-58.18,-8.88,1.05,1.01,0;-58.44,-14.39,1.11,3.23,0;-32.67,-25.72,1.02,5.43,0;-48.56,-22.26,1.14,2.67,0;-44.56,-25.38,0.98,4.84,1;-45.96,-31.6,1.02,2.99,1;-65.37,-18.29,1.12,2.32,0;-59.83,-25.71,1.16,4.65,0;-59.07,-2.54,0.98,2.39,0;-50.57,-30.11,0.94,1.05,1;-38.67,6.62,0.88,1.54,1;-54.77,-19.89,0.87,4.45,1;-35.82,0.73,0.95,3.65,0;-65.34,-8.34,1.16,3.3,1;-56.65,-28.92,0.98,1.66,0;-26.61,-21.98,1.06,1.05,0;-52.45,-24.62,1.16,0.92,0;-66.36,-12.96,0.91,0.44,1;-64.53,-3.3,1.17,2.65,2;-56.91,3.47,1.06,2.55,0;10.28,59.28,0.9,0.77,2;3.33,56.66,1.04,1.58,0;6.97,62.41,1.08,5.19,2;20.93,34.11,1.03,3.27,0;-1.52,37.82,1.04,3.93,0;-1.58,53.25,1.12,5.65,0;3.72,34.41,1.13,1.36,1;16.07,35.94,0.96,2.98,1;29.11,34.88,1.07,6.27,0;-3.17,44.96,0.97,0.61,0;8.92,34.42,1.09,3.1,1;-0.9,59.62,1.17,2.76,1;7.96,54.82,0.91,4.96,2;0.73,42.65,1.06,0.94,2;2.66,51.56,0.96,1.96,0;-8.79,44.62,1.02,2.79,2;19.75,28.61,1.15,2.55,0;23.68,38.09,0.94,3.45,0;-6.36,35.84,0.99,5.82,1;-5.74,40.41,0.94,0.68,0;24.14,30.02,0.92,2.83,1;-6.96,51.31,0.94,0.72,0;85.08,95.21,0.97,5.59,0;117.63,61.32,1.03,4.08,0;105.27,64.91,0.95,3.28,2;82.21,67.36,1.05,5.71,2;74.48,72.15,0.93,5.68,2;95.39,91.1,0.85,3.13,0;110.32,67.2,0.93,0.54,1;81.63,91.14,1.02,4.98,1;91.08,93.73,0.93,4.75,1;98.43,55.89,0.9,0.83,1;86.32,63.94,1.12,2.79,0;117.48,94,0.89,3.55,1;90.24,88.35,0.9,5.56,0;102.48,99.46,1.09,3.51,0;111.82,62.76,0.94,5.83,0;103.28,55.27,1.01,2.17,0;124.07,81.99,1.04,2.83,0;111.34,-20.48,1.05,2.93,0;115.84,-33.36,1.07,3.11,1;105.24,-17.98,0.87,6.27,1;113.27,-27.93,0.92,3.13,0;123.91,-28.34,0.93,5.01,1;124.41,7.28,0.92,0.16,2;135.41,3.68,0.9,1.2,0;134.13,-16.56,0.9,1.65,0;109.11,-3.85,1.14,3.15,1;101.3,-25.1,0.89,5.7,0;117.33,-23.89,1.18,4.6,0;129.19,-26.57,0.94,3.36,1;103.23,-8.29,1.18,0.74,0;133.15,-29.57,0.95,2.95,1;98.53,-17.89,0.96,5.76,1;107.22,-29.73,1.04,5.25,2;103.4,-2.04,0.88,2.47,0;133.45,-24.86,1.2,1.5,2;123.5,-33.75,1.13,0.72,0;101.67,-13.77,0.99,4.42,2;108.02,-11.7,1.01,0.76,0;117.11,7.07,0.93,5.03,2;143.56,-8.38,1.04,4.21,1;106.62,-23.92,1.08,2.41,1;136.93,-21.55,0.94,2.22,0;138.26,-26.55,0.96,2.09,1;-23.51,227.53,1.15,5.83,1;-15.78,227.38,0.99,3.85,1;18.41,227.88,0.92,3.49,2;-41.57,190.15,1.01,4.72,0;11.64,226.33,0.92,3.76,2;-5.21,224.26,1.03,1.66,0;18.95,169.5,0.9,5.13,1;-35.88,182.6,0.95,2.45,1;-43.66,206.97,1,1.69,1;22.86,219.27,0.86,2.53,0;-47.49,198.21,0.94,4.17,0;25.27,171.6,0.98,2.23,1;7.17,171.97,0.9,2.43,1;6.8,230.16,0.91,4.57,2;2.31,222.87,1.2,2.48,1;12.05,175.56,1.02,6.22,0;34.73,214.27,0.93,3.36,0;-0.36,167.66,1.16,2.31,2;22.1,177.55,1.05,0.95,0;3.71,175.39,0.85,3.08,1;17.85,221.35,0.92,1.52,0;-36.69,189.1,0.89,2,0;-16.73,221.47,1.14,4.34,0;37.75,199.29,0.9,1.54,2;8.21,220.45,0.92,0.66,0;34.4,179.91,0.87,3.55,0;29.2,215.68,1.14,4.01,0;-1.07,228.02,1.05,2.45,2;-30.57,224.74,1.18,0.4,0;-19.85,169.07,0.88,5.92,2;27.9,221.84,0.97,1.49,1;-14.83,165.74,1.05,5.96,1;-37.82,194.03,0.98,2.77,0;-37.11,201.37,0.97,3.76,0;-9.48,227.93,1.12,0.86,0;40.29,193.93,0.99,3.61,2;-1.16,174.89,1.1,0.26,0;-25.25,170.42,0.99,4.35,1;23.55,224.32,1,6.13,1;5.76,165.43,0.96,6.02,0;-42.75,213.61,1.15,4.02,1;28.13,175.95,0.85,4.23,1;-41.92,200.76,0.96,1.02,2;12.31,167.45,1.17,0.33,1;-41.37,182.58,0.93,2.6,0;-21.51,222.96,1.15,4.39,2;10.09,81.47,1.01,0.29,0;31.88,81.32,1.18,4.32,1;19.39,86.13,0.9,6.01,1;27.56,83.15,0.91,4,1;25.04,90.65,1.17,5.74,2;15.3,80.56,1.03,1.04,1;16.86,91.15,0.95,3.28,0;119.5,11,0.91,0.19,1;120.77,15.69,1.01,5.22,1;124.56,13.1,1,4.4,1;154.91,0.13,1.07,5.71,0;142.72,5.93,1.2,1.23,1;150.89,2.89,1.02,5.56,2;160.78,1.94,1.14,3.53,1;150.39,-1.83,1.09,3.8,0;142.45,0.57,1.1,1.99,1;140.18,14.01,1.16,0.71,0;154.6,-4.68,0.91,5.17,1;197.16,88.06,0.89,4.11,0;214.93,80.24,0.9,4.82,1;212.06,84.8,0.87,4.52,1;205.61,84.41,0.93,2.56,0;215.47,70.21,1.06,0.41,0;201.92,89.69,0.95,5.9,0;213.66,65.83,1.16,5.02,0;58.05,125.69,0.99,2.37,2;43.98,120.78,1.04,3.47,0;45.42,126.9,1.12,3.46,1;38.19,124.5,1.12,3.9,1;36.22,118.39,1.12,5.95,0;42.08,130.15,1.09,5.38,1;103.98,138.22,0.88,2.31,1;120.89,140.24,1.13,2.93,0;98.43,135.81,1.14,6.16,2;77.68,161.58,0.97,5.37,1;71.8,139.43,1.18,3.99,2;80.9,144.6,0.98,5.58,0;77.68,140.41,1.09,3.76,2;72.3,158.56,0.88,6.2,0;86.58,158.15,1.02,2.74,0;72.86,164.41,1.17,1.7,2;81.16,157.11,0.9,5.64,0;86.68,149.68,1.17,6.19,1;138.6,135.03,1.16,5.01,0;144.95,133.6,1.16,0.25,0;135.84,129,1.11,0.56,1;149.66,134.67,0.91,0.72,0;154.19,133.94,0.86,0.8,1;148.65,139.68,1.11,3.01,0;207.92,109.17,1.1,5.35,2;215.53,111.37,0.95,6.1,0;203.69,103.68,1.05,6.07,0;202.47,110.36,1.12,3.72,0;211.61,105.32,1.13,4.99,0;198.83,107.03,0.97,5.82,1;188.92,117.68,0.99,0.07,2;138.23,186.82,0.95,3.02,1;139.18,178.03,1.13,1.62,2;132.19,196.26,0.95,1.69,0;139.04,200.02,1.06,5.02,0;132.29,191.45,1.01,2.16,0;137.85,204.4,1.11,0,1;143.61,205.36,0.88,2.12,2;133.77,184.43,1.01,1.62,0;229.05,173.06,1.04,0.58,2;237.34,186.41,1.2,1.09,0;233.57,191.05,1.07,5.3,2;227.3,197.88,1.06,5.5,0;231.84,195.88,1.11,4.92,1;230.83,186.4,0.98,4.26,0;228.74,178.15,0.95,5.68,0;233.37,174.85,0.88,4.51,1;55.82,34.02,1,1.94,1;52.25,15.98,0.9,1.52,2;50.6,38.47,1.16,6.21,1;45.51,24.64,0.96,4.86,1;58.18,21.31,1.19,5.39,1;41.59,29.97,0.86,2.48,2;45.94,35.81,1,4.59,1;72.14,41.22,1.09,6.08,2;91.34,52.54,1.07,4.92,1;80.96,38.43,1.08,0.05,0;72.48,58.15,1.01,1.88,0;76.19,61.1,1.17,3.46,0;75.82,45.98,1.15,4.18,1;96.21,51.68,1.15,2.66,2;76.76,40.11,0.95,0.62,0;134.08,63.61,1.08,6.04,0;144.93,56.86,0.88,4.09,0;139.86,39.05,0.94,5.45,1;128.5,55.77,0.94,4.42,0;125.55,61.53,1.12,2.05,0;143.57,41.77,1.14,3.7,0;137.99,58.15,0.99,2.36,1;141.1,61.49,1.09,6.04,1;147.78,66.2,1.18,5.09,1;144.25,77.02,0.98,5.51,0;131.06,79.57,0.94,3.42,0;145.71,72.15,0.91,2.49,1;149.41,60.53,1,5.14,2;129.28,66.66,1.11,1.42,2;133.22,58.71,0.92,3.89,1;72.02,122.71,0.95,1.01,2;86.7,113.9,0.99,0.67,0;80.51,104.68,1.18,3.73,0;76.47,100.11,1.12,2.17,0;75.92,125.25,1,2.86,0;74.88,119.14,1.11,3.43,0;69.17,107.92,0.9,2.65,0;133.68,148.45,1.06,1.23,1;126.11,149.52,1.11,5.64,0;184.66,181.6,0.89,4.51,1;200.61,160.12,1.16,5.11,1;205.51,163.96,0.96,4.1,0;204.95,158.67,0.97,3.48,2;210.9,162.51,1.07,2.2,1;-333.85,-426.63,1.18,0.57,1;-286.56,-421.12,0.95,4.05,2;-285.2,-400.31,0.95,6.02,2;-274.75,-376.44,0.87,4.9,2;-272.68,-356.68,1.19,4.52,1;-293.83,-338.85,1.08,3.79,0;-316.79,-321.98,0.96,3.51,1;-292.98,-318.23,0.97,2.65,0;-292.37,-298.56,0.9,3.75,2;-287.7,-257.68,0.87,2.53,1;-289.33,-243.8,0.98,3.1,1;-325.45,-198.35,1,2.91,0;-322.71,-158.78,1.15,4.93,0;-296,-162.41,1.17,0.75,0;-327.69,-108.53,1.08,2.94,0;-270.25,-111.45,1.03,4.13,2;-309.23,-9.33,1.09,2.87,1;-305.58,10.6,1.09,1.38,0;-292.47,162.26,0.93,1.95,1;-344.64,167.58,1.19,2.42,0;-299.48,171.5,0.96,2.99,0;-340.53,187.88,1.12,3.94,0;-307.09,191.02,1.15,5.8,0;-302.24,211.78,1.1,5,0;-344.73,248.03,1.19,0.52,2;-342.7,268.29,1,4.46,0;-306.37,271.49,0.93,5.9,1;-357.76,287.1,0.99,4.02,0;554.12,-378.28,1.1,3.49,0;552.3,-358.3,0.96,2.76,1;546.54,-338.6,1.08,3.61,0;532.75,-259.39,0.85,5.06,1;531.84,-253.07,0.92,2.52,0;499.63,-223.31,1.13,4.18,0;539.95,-234.68,1.03,4.26,2;510.58,-185.24,1.04,5.04,2;547.52,-95.38,0.95,6.02,2;541.76,-73.88,0.87,4.9,2;553.05,-54.81,1.19,4.52,1;570.7,-39.91,1.08,3.79,0;568.5,-18.33,0.98,2.7,0;568.18,2.13,1.16,2.23,1;613.5,10.67,0.93,1.53,2;622.12,18.23,0.99,5.16,0;623.62,58.55,0.92,1.15,1;621.54,78.6,1.02,5.9,2;620.03,118.72,1.15,4.93,0;618.06,138.83,1.02,4.09,0;585.93,161.26,0.92,6.22,0;637.84,157.86,1.02,4.18,0;603.26,202.39,0.87,1.75,1;608.59,221.27,1.1,4.94,0;639.14,215.02,1.09,2.87,1;644.72,234.68,1.09,1.38,0;620.57,311.48,1.15,1.2,0;622.86,351.4,1.02,4.59,1;658.1,348.73,0.86,1.41,1;625.34,371.24,0.96,4.61,0;-255.87,1362.86,1.2,3.76,1;-255.89,1343.07,1.16,0.2,0;-261.08,1325.82,1.15,0.67,1;-258.09,1306.52,1.08,0.6,1;-237.61,1288.84,1.15,5.86,1;-204.18,1213.14,1.14,3.16,2;-191.52,1197.76,1.14,5.24,0;-206.36,1178.97,0.95,1.51,1;-201.43,1158.68,0.88,6.18,1;-230.2,1161.46,1.08,1.79,0;-195.37,1117.86,0.97,5.42,0;-218.07,1039.23,0.85,5.06,1;-220.55,999.5,1.16,1.44,1;-249.76,1001.47,0.91,4.96,1;-207.4,997.86,1.03,2.49,1;-207.04,978.11,1.16,0.42,1;600.42,1426.56,0.95,4.02,1;558.82,1377.66,0.86,5.23,0;566.68,1359.04,0.85,2.06,0;575.38,1311.16,0.93,1.53,2;559.46,1292.02,0.99,5.16,0;612.72,1248.11,0.98,3.1,1;598.94,1208.95,1.18,5.65,0;602.14,1202.54,1.09,1.53,0;593.27,1181.45,1.17,0.75,0;605.64,1162.76,0.92,6.22,0;608.28,1142.79,0.92,4.95,2;603.64,1121.92,0.95,2.15,0;603.42,1109.25,0.9,0.27,1;609.69,1068.78,0.98,5.74,0;602.18,1049.14,1.18,1.34,0;601,1022.67,1.05,2.11,2;598.58,1002.55,0.86,2.92,1;616.27,984.95,0.97,1.48,0;573.12,956.71,0.93,1.95,1;580.66,938.25,1.03,2.19,2;617.27,943.05,1.06,4.24,1;576.26,936.5,1.15,0.69,1;625.82,904.03,1.1,5,0;594.85,898.74,0.92,3.24,0';
{
  const G = gradeDoMundo();
  NATIVAS_NOVAS.split(';').forEach((t, j) => {
    const [x, z, s, ry, v] = t.split(',').map(Number), y = G ? alturaMundo(G, x, z) : 0;
    MAPA_CLAREIRA.mata.push({ x, z, s, ry, v, ...(y !== 0 ? { y: +y.toFixed(2), mundo: true } : {}), n: NATIVAS.antes + j });
  });
  NATIVAS.novas = NATIVAS_NOVAS.split(';').length;
}

// Árvores das cidades (André 2026-11-29: Rio Claro e Aurora eram "um pano desértico de grama"): bosquezinhos beirando as
// duas cidades e as estradas que chegam nelas, sem tocar em rua, praça, casa, bairro dos terrenos, NPC nem estrada (7 m de
// folga). Permanentes como as nativas (renascem em 24 h), depois de todas as outras: os ids m<n> de antes não mudam.
// Gerado por ferramentas/cenario/arvores-cidades.mjs (semente fixa). "x,z,s,ry,v;..."
export const NATIVAS_CIDADES = '-196,126.45,0.84,1.45,2;-225.64,31.16,1.3,4.38,0;-246.05,56.63,0.87,3.07,2;-161.89,120.14,0.99,1.09,2;-152.4,96.83,0.98,6.14,1;-242.98,-5.23,0.81,4.73,2;-234.94,151.66,1.28,4.06,0;-277.46,98.13,1.04,5.61,0;-268.23,156.7,0.86,0.04,0;-230.04,164.85,0.93,1.65,1;-265.78,95.61,1.25,5.29,1;-251.75,-18.33,0.98,1.16,2;-152.96,109.1,1.07,4.44,0;-219.12,56.74,0.87,0.42,0;-352.62,59.55,1.28,5.92,1;-267.31,-1.08,1.28,0.64,1;-264.11,165.31,1.32,3.26,1;-175.75,69.14,1.28,2.08,0;-158.63,106.22,1.25,3.2,1;-269.23,149.93,1.13,5.62,0;-280.17,53.24,1.24,1.58,0;-245.53,1.53,1.26,3.03,0;-245.81,45.24,1.05,1.3,2;-144.05,67.2,1.25,6.18,2;-269.02,170.38,1,3.24,0;-284.26,104.77,0.86,4.07,1;-208.79,170.61,1.32,1.28,0;-229.71,42.94,1.32,3.27,2;-199.5,40.19,1.21,5.76,1;-280.79,114.31,1.08,4.2,1;-216.93,50.11,1.26,2.72,2;-262.5,125.16,0.97,2.41,0;-352.41,78.58,1.28,1.44,1;-190.31,117.95,0.81,5.25,1;-142.59,111.1,1.34,3.94,0;-204.37,41.84,0.91,4.96,0;-149.93,100.2,1.28,0.49,0;-292.13,192.88,0.98,2.76,0;-236.96,50.76,1.26,1.24,0;-161.25,60.11,1.31,0.54,0;-271.87,64.48,0.89,5.39,1;-207.36,45.09,1.16,0.93,0;-285.61,44.46,0.89,6.17,0;-184.4,129.56,1.09,1.91,0;-197.08,109.6,0.8,4.95,1;-153.87,61.56,0.97,4.9,2;-300.88,53.5,0.9,5.23,1;-209.29,156.57,1.34,4.72,1;-186.03,60.17,0.9,2.82,0;-261.14,140.35,1.19,0.91,2;-180.76,42.16,1.11,2.67,2;-234.38,56.19,1.01,5.08,1;-354.45,84.21,1.12,4.1,1;-230.58,-16.96,1.22,2.74,1;-259.09,-9.69,1.24,0.05,0;-340.45,48.56,1.17,6.05,0;-260.22,46.37,1.01,3.41,0;-136.92,106.46,1.06,4.4,2;-151.96,119.46,1.03,1.06,2;-207.75,38.01,0.98,3.99,1;-278.98,106.09,1.19,2.93,2;-191.82,48.8,0.84,5.57,2;-268.26,-11.09,1.19,0.64,2;-213.71,183.05,1.04,4.3,0;-149.1,109.49,0.99,1.14,1;-215.54,141.02,1.1,4.55,0;-130.42,69.28,0.85,6.27,1;-230.84,49.28,1.35,2.31,2;-203.61,126.37,0.88,5.87,1;-208.26,30.71,0.81,4.84,1;-145.58,56.8,1.04,1.05,2;-135.69,61.94,1.02,5.65,0;-216.99,200.24,0.98,1.54,1;-171.91,58.41,0.89,0.44,0;-223.73,41.73,1.06,4.03,2;-350.15,51.39,0.92,2.84,0;-135.88,85.61,0.95,0.29,0;-207.05,138.62,1.1,2.9,2;-195.8,-26.6,0.9,4.74,2;-139.32,99.49,1.33,0.96,2;-218.51,36.36,1.13,2.6,0;-259.28,103.95,0.89,4.41,1;-279.69,191.07,1.16,1.75,2;-272.5,-10.28,1.08,0.35,2;-262.74,98.11,0.85,5.36,2;-214.28,-23.19,1.02,2.66,1;-322.81,41.02,1.01,4.92,0;-154.3,54.17,1.02,4.45,0;-263.98,150.14,1.32,1.19,1;-250.76,54.6,0.9,3.87,1;-345.57,56.31,0.82,4.88,0;-279.3,84.26,1.21,1.92,1;-225.35,138.38,1.31,2.39,1;-282.13,78.71,1.08,5.34,1;-192.65,108.41,0.97,3.04,2;-184.67,120.69,1.02,4.82,1;-283.26,85.41,1.04,6.14,2;-253.83,112.2,1.34,2.28,2;-326.04,46.69,1.22,4.74,0;-273.78,150.23,1.2,6.27,2;-178.58,49.8,0.85,1.61,0;-280.71,174.37,0.84,2.39,1;-214.61,174.52,0.88,6.23,1;-297.91,47.79,1.02,5.87,2;-151.84,91.57,0.89,0.89,0;-257.44,155.42,1.06,3.84,0;-172.26,111,1.35,1.44,1;-134.7,79.1,0.92,0.55,0;-271.15,134.02,1.24,4.45,1;-233.09,-32.76,1.04,5.49,2;-176.99,119.36,1.27,6.03,0;-274.67,155.8,1,2.96,0;-275.09,59.58,1.06,4.29,2;-184.41,46.39,1.11,4.96,1;-236.84,209.46,1.2,3.82,1;-264.5,136.23,1.09,2.23,0;-250.91,40.22,0.89,5.49,1;-238.81,-35.26,0.99,1.18,0;-253.34,105.9,0.95,0.04,1;-158.36,113.59,1.33,4.68,1;-222.72,-14.17,1.03,4.4,2;-223.01,46.28,1,0.09,0;-277.57,78.12,0.85,0.37,0;-235.88,-10.48,1.04,3.66,1;-132.87,96.18,1.02,5.05,1;-288.43,40.33,0.96,1.96,2;-222.33,183.69,1.12,2.03,2;-143.72,79.53,0.83,2.61,0;-210.5,162.01,0.88,2.34,0;-285.01,73.47,1.34,2.65,1;-335.26,48.76,1.31,5.6,1;-188.22,47.05,0.99,0.57,2;-199.83,57.08,0.88,2.86,0;-273.53,94.1,0.87,2.64,1;-275.88,7.87,1.22,1.26,0;-247.75,166.79,0.98,0.33,2;-283.91,65.72,1.23,2.8,1;-266.01,41.05,1.08,4.97,1;-148.59,63.03,0.96,3.45,0;-256.12,126.55,0.85,1.7,0;-266.82,81.14,0.96,0.77,2;-274.86,113.3,1.33,0.71,0;-270.11,110.09,0.97,0.64,2;-239.25,-3.2,1.24,0.4,1;-158.67,55.2,0.97,3.94,2;-264.32,119.99,1.21,3.68,1;-247.27,158.42,1.14,2.06,1;-153.39,67.1,1.27,4.34,1;-230.4,-35.73,0.94,0.49,0;-235.24,40.99,1.29,6.16,0;-254.48,49.79,0.91,4.67,1;-250.23,123.24,1.04,5.66,1;-265.95,-8.01,0.88,1.61,1;-273.72,53.83,0.87,4.58,0;-210.83,50.08,1,2.78,0;-212.8,134.98,0.86,1.43,0;-238.99,0.6,1.18,0.77,1;-177.39,60.12,1.29,2.54,1;-274.22,29.55,1.21,0.3,1;-261.8,69.09,1.09,4.93,1;-272.39,118.61,1.21,3,2;-280.45,121.63,0.88,6.18,2;-267.41,61.2,0.81,3.71,0;-224.22,58.83,1.35,0.42,0;-251.87,163.94,1.07,0.12,0;-142.84,84.22,0.92,1.9,2;-260.2,144.16,1.18,2.06,1;-198.37,61.81,1.07,0.14,2;-141.81,58.74,1.26,6.15,1;-144.76,105.44,0.97,1.32,2;-254.64,101.42,1.27,1.59,1;-159.93,50.04,1.23,4.69,1;-272.39,190.59,1.13,4.36,2;-192.08,44.75,0.92,0.34,2;-289.2,196.16,1.04,4.94,2;-284.17,191.24,1.11,0.97,0;-232.63,155.98,0.98,5.67,2;-220.41,135.28,0.99,6.19,1;-178.31,111.62,0.86,2.02,2;-282.96,70.19,1.31,2.11,2;-267.36,176.31,1.04,5.41,2;-185.45,115.52,1.12,1.64,0;-167.28,120.83,0.94,5.01,1;-177.18,123.16,1.05,4.01,2;-279.08,196.65,1.28,2.58,1;-282.36,185.14,1.34,0.09,0;-239.3,-28.6,0.92,3.13,1;-203.51,141.03,1.19,2.82,2;-226.94,157.77,0.85,3.16,2;-253.28,156.61,1.34,0.8,2;-261.11,13.99,0.99,5.27,2;-257.95,-21.97,1.13,6.1,1;-277.05,168.38,0.87,4.87,2;-245.56,-34.91,0.87,1.39,1;-270.01,34.63,1.01,3.16,2;-287.35,80.51,0.96,5.72,1;-249.9,0.39,0.86,2.59,0;-142.04,89.67,1.06,1.59,0;-257.02,150.28,1.11,5.54,0;-257.97,-15.3,1.02,1.21,2;-178.86,54.34,1.22,0.3,1;-148.13,124.51,0.9,4.96,1;-193.7,40.33,0.85,0.39,2;-205.59,-23.42,1.21,4.16,0;-188.94,-21.22,1.32,4.7,1;-145.9,71.33,1.1,1.08,2;-293.07,45.75,0.88,2.3,0;-259.13,159.92,1.04,0.35,1;-134.83,71.42,1.28,3.24,2;-229.09,57.18,0.94,1.69,1;-241.25,43.23,1.22,1.01,0;-253.45,135.47,1.21,3.82,1;-224.09,-20.89,1.14,2.39,2;-132.11,91.82,1.15,4.65,0;-270.68,57.22,1.3,2.67,2;-187.11,51.01,1.22,2.98,2;-233.96,46.91,1.33,3.21,1;-272.85,195.16,1.06,5.62,0;-241.85,50.92,0.89,5.52,1;-284.01,100.96,1.05,5.65,0;132.28,1012.06,1.3,3.85,1;279.07,1008,0.87,2.31,2;235.6,985.14,1.29,1.85,1;135.81,1038.79,0.93,0.11,0;216.95,1174.49,1.02,2.9,1;282.23,1144.33,1.16,0.26,0;70.67,1097,1.16,1.79,0;76.2,1105.23,0.89,5.86,2;150.99,1007.88,1.15,3.64,2;287.44,1029.85,0.96,4.09,1;260.99,1161.87,0.95,4.26,2;111.11,1143.38,1.28,3.69,1;145.65,1157.52,1.13,2.71,2;291.16,1117.34,0.94,2.89,2;127.47,1133.65,1.27,3.21,1;115.44,1033.39,1.2,1.93,2;255.96,1163.96,1.1,1.07,1;192.64,999.03,0.86,3.76,1;222.82,1185.79,1.32,0.97,1;148.93,1166.19,0.86,2.75,1;279.51,1124.84,1.15,1.82,0;206.19,1180.04,1.05,1.56,1;286.2,1039.8,1.26,6.03,1;155.98,1169.74,0.84,4.5,0;116.59,1126.04,0.94,5.94,2;124.9,1169.06,0.93,0.4,0;281.35,1069.14,0.85,5.18,1;211.21,1183.73,0.81,3.56,0;249.2,1154.12,0.94,0.87,0;302.28,1090.77,1.28,3.66,0;107.16,1092.1,1.23,2.07,0;117.06,1146.43,1.09,2.76,1;282.14,1074.31,1.05,3.84,0;88.81,1115.83,1.25,3.41,2;80.93,1101.87,1.31,3.54,2;126.93,1164.73,0.81,5.43,0;288.19,1000.96,1.16,1.13,2;219.44,991.18,0.88,0.9,1;214.99,1167.21,1.07,5.5,2;206.66,1000.14,1.06,3.63,2;284.24,999.75,0.83,5.69,1;292.44,1013.04,1.04,2.92,0;137.06,1020.98,0.99,1.81,1;164.96,1162.43,1.28,3.01,1;289.48,1087.67,0.97,2.27,0;117.14,1169.56,1.31,2.34,0;285.18,1139.72,1.32,5.38,2;269,1043.59,1.03,2.18,2;102.23,1011.22,0.83,4.33,0;234.55,979.3,1.12,5.35,2;215.22,988.15,1.24,2.98,1;249.05,1017.3,0.84,0.15,0;250.51,1167.61,1.34,4.34,2;141.76,1008.84,0.99,5.97,2;222.9,1173.41,0.87,3.82,1;69.56,1076.11,1.22,0.75,0;91.62,1038.07,0.92,2.88,1;169.25,1172.7,1.35,2.81,1;221.91,1163.92,1.05,0.45,0;231.16,981.02,1.16,5.43,2;118.76,1139.38,1.02,2.95,1;262.46,999.51,0.91,5.44,0;292.98,1093.79,1.13,5.48,0;97.31,1088.83,0.94,2.05,0;120.17,1016.58,0.85,5.84,1;110.61,1014.62,1.27,0.13,2;277.17,1130.91,1.11,5.93,1;287.2,1084.35,1.29,4.56,2;244.83,1016.13,0.97,3.27,0;199.43,1177.94,0.84,2.28,2;285.65,1117.88,1.12,0.39,1;115.7,1076.24,1.21,1.6,2;216.66,1003.44,1,1.97,1;121.4,1154.68,1.29,0.85,2;100.59,1027.36,0.95,2.7,2;231.28,967.97,1.12,3.8,2;120.96,1116.61,0.91,5.73,2;140.44,1149.37,1.17,5.51,0;258.1,986.88,1.18,2.9,2;127.13,1046.46,1.29,2.89,2;92.9,1143.98,0.95,2.91,2;222.76,977.52,0.81,6.01,2;141.95,1145.21,1.03,2.72,2;211.13,993.53,1.11,1.91,2;109.64,1083.72,1.19,5,1;184.05,1173.47,1.01,3.84,1;112.4,1129.75,1,3.77,0;226.23,1159.53,0.87,3.75,0;186.56,981.66,0.91,5.2,2;140.44,1013.06,1.13,1.37,1;285.23,1024.19,1.24,0.57,0;95.99,1023.94,0.94,4.79,2;102.15,1092.13,1.09,0.32,1;100.01,1032.01,0.81,3.01,0;131.76,995.09,1.12,3.57,1;288.25,1076.88,1.3,3.26,2;279.96,1058.46,0.88,3.13,1;277.93,1002.89,0.91,5.36,2;224.39,971.51,0.96,0.77,1;247.86,1004.4,0.96,5.7,1;122.55,1047.96,1.17,4.23,1;230.25,974.65,1.15,2.98,1;236.92,1163,1.17,4.13,0;262.03,1152.09,0.9,2.17,0;150.89,1158.57,0.85,2.19,2;125.39,1016.54,1.23,1.7,0;193.76,1186.07,1.16,0.46,1;264.79,1038.25,1.1,1.63,0;136.59,1012.48,1.1,0.46,0;289.39,1022.24,1.19,3.8,1;111.02,1139.14,1.04,0.27,2;222.28,983.81,1.15,0.09,1;238.18,1004.71,1.1,1.05,1;107.49,1020,0.93,0.98,2;67.69,1093.46,1.08,0.36,1;289.4,1137.27,1.26,2.3,2;282.03,1012.3,0.86,2.35,0;62.25,1073.03,0.87,0.85,0;149.34,1154.22,0.93,3.8,2;107.46,1031.07,1.16,6.07,0;127.39,1177.95,0.96,1.03,0;112.14,1061.04,1.31,2.82,0;178.98,1184.97,1.08,4.88,1;185.91,999.9,1.16,0.69,1;150.46,1003.8,0.84,2.7,2;81.52,1075.17,0.89,4,2;134.32,1171.35,0.92,3.47,0;130.06,1007.21,1.06,2.76,0;268.06,982.06,1.16,2.07,2;104.03,1071.2,0.85,1.11,0;279.2,991.74,1.14,3.52,2;90.35,1137.78,0.95,2.65,2;274.28,1026.55,1.09,3.29,1;101.99,1079.93,1.19,5.16,1;104.98,1047.75,1.35,5.66,2;142.13,1030.84,0.86,2.96,2;118.19,1020.15,0.91,3.51,1;144.17,1162.5,1.13,4.24,1;96.08,1048.28,0.86,4.07,0;170.02,996.15,1.07,5.42,1;114.03,1089.55,0.88,3.06,2;277.07,1019.66,0.97,5.53,2;265.32,1031.23,0.87,0.9,0;106.49,1036.47,1.32,2.6,2;101.99,1018.59,1.34,1.14,1;291.08,1031.07,0.84,3.73,1;295.32,1123.35,0.93,2.24,1;121.12,1129.52,1.09,3.94,1;285.46,1122.36,0.88,2.64,0;129.37,1016.72,1.02,3.29,1;140.07,1160.15,1.3,1.25,2;250.25,1021.76,0.9,6.12,2;284.06,1060.15,1.26,0.99,2;287.11,1130.91,1.13,2.58,2;224.91,993.86,1.33,2.12,0;90.48,1013.33,1.31,1.06,1;142.69,1155.09,1.2,2.79,0;146.23,1014.78,1.22,2.25,2;215.95,981.74,1.34,3.5,2;193.95,1176.66,1.14,2.33,2;85.47,1127.09,1.35,4.48,1;261.06,983.04,0.9,3.24,1;102.01,1087.04,1.32,6.05,0;206.76,984.27,0.87,3.95,1;94.9,1151.82,1,2.82,2;131.04,1001.32,1.29,3.73,2;277.57,1139.8,1.22,4.48,1;118.2,1003.12,0.95,1.32,1;260.44,1026.41,1.21,2.78,0;119.4,1052.84,1.26,0.63,0;77.85,1078.33,0.96,4.43,0;85.55,1031.35,1.35,4.35,0;113.85,1070.9,0.91,4.91,1;90.58,1120.91,1.24,5.74,0;122.04,1107.29,1.14,1,2;113.13,1111.11,1.15,1.57,1;231.03,1182.96,1.25,1.29,1;217.44,1162.13,1.15,0.67,2;143.15,1168.03,1,5.92,2;297.57,1035.17,0.85,2.41,0;222.66,1002.44,1.22,1.6,2;176.13,1176.09,0.87,2.64,1;138.22,1142.71,0.93,2.01,2;261.76,1033.43,1.11,2.25,1;287.73,1012.34,1.14,5.86,0;233.17,1008.17,1.15,0.91,2;113,1151.99,1.16,5.29,1;287.07,1062.52,1.09,1.14,0;239.95,968.45,1.04,1.19,0;84.12,1082,1.27,4.78,0;201.31,1172.22,1.35,4.83,0;251.86,1157.61,1.01,3.1,0;106.81,1076.43,0.91,6.21,1;113.86,1123.34,1.31,3.41,0;122.95,1070.16,0.89,3.87,2;254.77,997.26,1.06,6.1,2;125.54,1057.99,1.25,4.65,1;99.51,1073.09,1.03,4.55,1;185.3,1186.61,0.84,2.23,2;291.45,1082.25,1.31,2.75,0;133.77,1162.02,1.03,0.31,2;178.01,1168.14,1.34,5.59,0;211.41,1178.16,1.27,0.08,2;138.14,1153.21,0.93,5.36,1;212.64,984.33,0.83,2.27,1;105.49,1024.08,1.08,2.8,1;259.4,1157.27,1.24,3.35,0;297.95,1093.6,1.01,2.94,2;253.88,1014.57,1.16,0.08,1;164.21,1002.61,1.1,1.03,2;110.78,1042.82,1.24,5.77,1;281.6,1025.78,0.86,6.05,1;239.27,1157.76,1.05,6.14,2;185.37,1007.14,0.96,4.36,2;279.47,1032.26,1.27,3.88,1;182.33,981.77,0.92,2.97,1;114.35,1156.21,1.16,2.1,0;116.62,1038.89,0.89,1.81,2;125.24,1052.45,1.01,2.23,1;117.8,1009.89,0.93,2.47,2';
{
  const G = gradeDoMundo();
  NATIVAS_CIDADES.split(';').forEach((t, j) => {
    const [x, z, s, ry, v] = t.split(',').map(Number), y = G ? alturaMundo(G, x, z) : 0;
    MAPA_CLAREIRA.mata.push({ x, z, s, ry, v, ...(y !== 0 ? { y: +y.toFixed(2), mundo: true } : {}), n: NATIVAS.antes + NATIVAS.novas + j });
  });
  NATIVAS.cidades = NATIVAS_CIDADES.split(';').length;
}

// Arena PvP 3x maior (André 2026-11-30, raio 20 -> 60): as nativas que ficaram dentro do disco novo vão para fora da
// borda (não somem: só mudam de lugar e guardam o número n, então o id m<n> é o mesmo)
{
  const G = gradeDoMundo();
  for (const A of [ARENA_PVP, ARENA_X1]) for (const t of MAPA_CLAREIRA.mata) { // + a arena do X1 (André 2026-12-15)
    const d = Math.hypot(t.x - A.x, t.z - A.z); if (d >= A.r + 4) continue;
    const k = (A.r + 4 + (d % 3)) / (d || 1);
    t.x = +(A.x + (t.x - A.x) * k + (d ? 0 : A.r + 4)).toFixed(2); t.z = +(A.z + (t.z - A.z) * k).toFixed(2);
    if (G) t.y = +alturaMundo(G, t.x, t.z).toFixed(2);
  }
}

// Juncal maior (André 2026-12-01): as árvores que ficaram numa peça nova da vila, na praça ou numa rua de pedra vão para
// o lado mais perto que estiver livre (não somem: guardam o número n, então o id m<n> é o mesmo e o sorteio das nativas,
// que sai do lugar de antes, não muda)
{
  const G = gradeDoMundo();
  for (const V of VILAS_MUNDO) if (V.cidade?.mataDepois) {
    const longe = V.raio + 20;
    const ocupado = (x, z) => V.casas.some((c) => { const M = MODELOS_VILA[c.m]; return M.w == null ? Math.hypot(x - c.x, z - c.z) < M.r + 2 : distRet({ x: c.x, z: c.z, ry: c.ry, w: M.w + 4, d: M.d + 4 }, x, z) === 0; })
      || V.enfeites.some((e) => Math.hypot(x - e.x, z - e.z) < (MODELOS_VILA[e.m].r || 0.5) + 1.2)
      || Math.hypot(x - V.praca.x, z - V.praca.z) < V.praca.r + 2 || distRuas(V.ruas, x, z) < (V.cidade.largura || CALCADA.largura) / 2 + 1.5
      || !terraEm(G, x, z) || alturaMundo(G, x, z) < 0.5;
    for (const t of MAPA_CLAREIRA.mata) {
      if (Math.abs(t.x - V.x) > longe || Math.abs(t.z - V.z) > longe || !ocupado(t.x, t.z)) continue;
      busca: for (let r = 2; r <= 40; r += 1.5) for (let a = 0; a < 12; a++) {
        const x = t.x + Math.sin(a * Math.PI / 6) * r, z = t.z + Math.cos(a * Math.PI / 6) * r;
        if (ocupado(x, z) || ESTRADAS_MUNDO.some((e) => e.curva.some(([a2, b2]) => Math.abs(a2 - x) < 5 && Math.abs(b2 - z) < 5 && Math.hypot(a2 - x, b2 - z) < 4))) continue;
        t.x = +x.toFixed(2); t.z = +z.toFixed(2); t.y = +alturaMundo(G, t.x, t.z).toFixed(2);
        break busca;
      }
    }
  }
}

// Casa do Comércio de Aurora (André 2026-12-08): os bosquezinhos da cidade (NATIVAS_CIDADES) entram depois da conta das
// cidades lá de cima, então as árvores que caíam na Casa (com 3,5 m de folga: a copa não encosta na parede), na rua de pedra ou nos lampiões vão para o
// lado mais perto que estiver livre (não somem: guardam o número n, o id m<n> é o mesmo)
{
  const G = gradeDoMundo(), V = VILAS_MUNDO.find((v) => v.id === 'aurora'), K = V.casas.find((c) => c.n === 'comercio');
  const M = MODELOS_VILA[K.m];
  const ocupado = (x, z) => distRet({ x: K.x, z: K.z, ry: K.ry, w: M.w + 7, d: M.d + 7 }, x, z) === 0
    || V.casas.some((c) => c !== K && MODELOS_VILA[c.m].w != null && distRet({ x: c.x, z: c.z, ry: c.ry, w: MODELOS_VILA[c.m].w + 3, d: MODELOS_VILA[c.m].d + 3 }, x, z) === 0)
    || V.enfeites.some((e) => Math.hypot(x - e.x, z - e.z) < (MODELOS_VILA[e.m].r || 0.5) + 1.2)
    || distRuas(V.ruas, x, z) < CALCADA.largura / 2 + 1.5 || !terraEm(G, x, z) || alturaMundo(G, x, z) < 0.5
    || VILAS_TERRENO.some((b) => b.bairro && Math.hypot(x - b.area.x, z - b.area.z) < b.area.rx + 1);
  for (const t of MAPA_CLAREIRA.mata) {
    if (Math.abs(t.x - K.x) > 20 || Math.abs(t.z - K.z) > 20 || !ocupado(t.x, t.z)) continue;
    busca: for (let r = 2; r <= 40; r += 1.5) for (let a = 0; a < 12; a++) {
      const x = t.x + Math.sin(a * Math.PI / 6) * r, z = t.z + Math.cos(a * Math.PI / 6) * r;
      if (ocupado(x, z) || MAPA_CLAREIRA.mata.some((o) => o !== t && Math.hypot(o.x - x, o.z - z) < 2.5)
        || ESTRADAS_MUNDO.some((e) => e.curva.some(([a2, b2]) => Math.abs(a2 - x) < 5 && Math.abs(b2 - z) < 5 && Math.hypot(a2 - x, b2 - z) < 4))) continue;
      t.x = +x.toFixed(2); t.z = +z.toFixed(2); t.y = +alturaMundo(G, t.x, t.z).toFixed(2);
      break busca;
    }
  }
}

// Árvores plantadas (André 2026-11-16, entrega 3; regras em shared/plantio.js). Semente só na loja da Rosa; sem regar,
// só o tempo (h = horas até ficar adulta). lenha = quanto dá a árvore inteira (as 3 machadadas dão 1 cada e a última
// dá o resto); da = o que sai junto; raro = chance de algo a mais. v e copa: modelo e cor da copa no celular (provisório:
// as 3 árvores da mata, até o André escolher os modelos novos na foto lado a lado). s = tamanho da adulta.
// Missões diárias (André 2026-11-16): as 4 valem uma vez por dia e viram à meia-noite de Brasília (fuso -3 h, sem
// horário de verão). Aparecem a partir do Nv nivel (a pesca já existe). Prêmio de cada uma: ouro (ouro + ouroNv x nível)
// e uma fração do XP do nível (xp). Fazendo as 4 no dia: bônus de ouro. ev: o que conta (Simulacao.historia);
// tipos: só esses coletáveis contam (corte e minério, sem galho nem pedra solta); ir: para onde o "Ir" leva.
export const DIARIAS = { nivel: 11, fuso: -3, ouro: 30, ouroNv: 3, xp: 0.08, bonus: 100, lista: [
  { id: 'arvores', ev: 'arvore', n: 4, txt: 'Plante 4 árvores', ir: 'plantio' },
  { id: 'monstros', ev: 'matar', n: 20, txt: 'Derrube 20 monstros', ir: 'caca' },
  { id: 'peixes', ev: 'pesca', n: 5, txt: 'Pesque 5 peixes', ir: 'pesca' },
  { id: 'coleta', ev: 'coleta', n: 15, tipos: ['arvore', 'pedra', 'cobre', 'ferro', 'cristal'], txt: 'Corte ou minere 15 vezes', ir: 'coleta' },
] };
// Guilda dos Aventureiros (André 2026-11-18: "contratos de caça... npc de guilda dos aventureiros... ranks de F a SS,
// missões fáceis subindo e melhorando o reward"; esboço aprovado: /mnt/project-files/guilda/). Regras em shared/guilda.js.
// Abre no Nv nivel (quando se chega ao Rio Claro). Todo dia (meia-noite de Brasília, como as diárias) o mural oferece
// porDia contratos do rank; pega até ativos de uma vez, no mural ou com a Brenda (perto metros); recebe em qualquer
// lugar (Missões > Guilda). Cada um paga ouro (ouro x nível), XP (fração do nível), pontos de guilda (pg) e, do C em
// diante, chance de catalisador (cat; no SS também mitico). Subir: pg cheio + nível do próximo rank + vencer a Prova
// (um elite forte do próximo rank). Elite e Prova: um monstro de um campo da sua faixa vira elite quando você chega
// perto (como os chefes da história). tipos: n = quanto pede em cada rank (0 = não sai nesse rank).
// vantagens fixas por rank (Presidente 2026-11-19, aprovado no lugar do André): valem sempre, sem equipar título, e somam
// subindo (v de cada rank vale dali para cima). extra: contratos a mais por dia (pagam ouro e pontos, sem XP: não
// aceleram a subida de nível); conserto: desconto no Tomás; ativos: contratos de uma vez; voltar: "Voltar à Guilda"
// grátis (recarga em s); troca: trocar contratos livres por dia; pack: ouro a mais na entrega de pack; marca: "SS" no
// nome para todos. vantagensDesde: dia (Brasília) em que o servidor liga (null = desligadas; adiar não apaga nada).
export const GUILDA = { nivel: 30, porDia: 5, ativos: 3, perto: 5.5, faixa: 6, vantagensDesde: '2026-11-19',
  voltar: { canal: 5, chegada: [-3.9, 0] }, // canalização (s) e onde aparece: [dx, dz] a partir do mural, de frente para o balcão
  ranks: [
    { r: 'F', nv: 30, pg: 60, ouro: 6, xp: 0.10, pg1: 10 },
    { r: 'E', nv: 36, pg: 70, ouro: 8, xp: 0.12, pg1: 12, v: { extra: 1 } },
    { r: 'D', nv: 42, pg: 84, ouro: 10, xp: 0.15, pg1: 14, v: { conserto: 0.10 } },
    { r: 'C', nv: 50, pg: 96, ouro: 14, xp: 0.18, pg1: 16, cat: 0.10, v: { ativos: 4 } },
    { r: 'B', nv: 60, pg: 108, ouro: 18, xp: 0.22, pg1: 18, cat: 0.15, v: { voltar: 3600 } },
    { r: 'A', nv: 72, pg: 120, ouro: 22, xp: 0.25, pg1: 20, cat: 0.20, v: { troca: 1 } },
    { r: 'S', nv: 85, pg: 150, ouro: 26, xp: 0.30, pg1: 25, cat: 0.25, v: { pack: 0.05 } },
    { r: 'SS', nv: 100, pg: 0, ouro: 30, xp: 0.35, pg1: 30, cat: 0.30, mitico: 0.02, v: { marca: 1 } },
  ],
  tipos: {
    caca: { ev: 'matar', txt: 'Derrube {n} monstros Nv {a}+', n: [15, 20, 25, 30, 30, 35, 40, 50] },
    coleta: { ev: 'coleta', txt: 'Corte ou minere {n} vezes', n: [10, 12, 15, 18, 20, 22, 25, 30], tipos: ['arvore', 'pedra', 'cobre', 'ferro', 'cristal'] },
    pesca: { ev: 'pesca', txt: 'Pesque {n} peixes', n: [5, 6, 8, 10, 10, 12, 12, 15] },
    pack: { ev: 'pack', txt: 'Entregue {n} pack', n: [0, 0, 1, 1, 1, 1, 1, 2] },
    elite: { ev: 'matar', txt: 'Vença {n} elite da Guilda', n: [0, 0, 0, 1, 1, 2, 2, 3] },
  },
  elite: { nome: 'Elite da Guilda', vida: 4, dano: 1.3, escala: 1.35, cor: 0xffb02e },
  prova: { nome: 'Prova do rank {r}', vida: 6, dano: 1.45, escala: 1.5, cor: 0xff4a3a },
};
export const ARVORES_PLANTIO = {
  betula: { nome: 'Bétula', h: 4, semente: 3, lenha: 5, v: 1, copa: '#c4dc7c', tronco: '#e6e0d2', s: 0.85, desc: 'Tronco branco. Cresce rápido.' },
  carvalho: { nome: 'Carvalho', h: 8, semente: 5, lenha: 8, v: 0, copa: '#6a9a40', s: 1.05, desc: 'A comum, de copa larga.' },
  pinheiro: { nome: 'Pinheiro', h: 8, semente: 5, lenha: 7, raro: { resina: 0.5 }, v: 2, copa: '#3f6e3a', s: 1, desc: 'Alto e fino. Pode dar resina.' },
  macieira: { nome: 'Macieira', h: 12, semente: 8, lenha: 4, da: { maca: 4 }, v: 0, copa: '#78a848', fruta: '#d8352a', s: 0.8, desc: 'Dá maçãs ao cortar.' },
  cerejeira: { nome: 'Cerejeira', h: 12, semente: 10, lenha: 6, v: 1, copa: '#f2a9c6', s: 0.9, desc: 'Flor rosa, bonita no terreno.' },
  antiga: { nome: 'Árvore antiga', h: 24, semente: 20, lenha: 16, raro: { cristal: 0.3 }, v: 0, copa: '#4c7a33', s: 1.7, grande: true, desc: 'Torta e enorme. Ocupa 2 x 2 quadrados. Pode dar cristal.' },
};
// quadrado: lado da grade fixa do mundo (m); solto: quanto o tronco sai do meio (m); perto: até onde a mira vale (m);
// maxMundo: árvores plantadas nas áreas de plantio no mundo inteiro (André 2026-11-17: no máximo 8-9 mil árvores no
// total, nativas + plantadas; cheio, só planta quando alguém cortar uma; o terreno fica fora da conta).
// folga: distância mínima do tronco até uma árvore nativa ou pedra (m); mudasMax: mudas crescendo ao mesmo tempo nas
// áreas de plantio (no terreno não tem limite além dos quadrados); xp e len: o que plantar paga na hora; fases: fração
// do tempo em que a muda vira jovem e a jovem vira adulta. areas: o mapa v6 (19 faixas na beira das estradas e os
// bosques perto das vilas e bairros), em quadrados de 4 m por linha: "k:i0~i1,i2;..." (k = z / 4, i = x / 4).
// mudasMax 15 -> 10 (André 2026-11-25: "quero que o limite seja igual pra todos, tanto pra mim quanto pra bot"; recruta também)
// Plantio do dia no Livre (André 2026-12-01: "a primeira iniciativa de qualquer recruta, quando está no modo livre, é
// plantar as 8, 10 árvores que eles têm direito por dia... sempre. Pra ver se a gente arboriza esse mapa"). Vale para
// todos os bots e recrutas de todos os clãs, no jogo e fora dele (shared/amiga.js plantioDiaAmiga). n: árvores por dia
// de Brasília, exatamente (sem teto de mudas; sem ouro dele, o clã paga a semente); arvores: as sementes que ele compra; falhou: s até
// tentar de novo quando não deu (sem vigor, sem ouro, sem lugar); olhar: s entre uma conferência e outra
export const PLANTIO_LIVRE = { n: 10, arvores: ['carvalho', 'pinheiro', 'betula'], falhou: 1800, olhar: 60 };
// 2026-12-01 (André: "não existe mais limite. Se eu quiser plantar 100 árvores num dia, eu posso"): mudasMax não trava
// mais ninguém ao plantar; fica só como medida para o líder bot escolher quem manda plantar (shared/cla.js ordensLiderNpc)
export const PLANTIO = { quadrado: 4, solto: 0.8, perto: 4, folga: 1.6, mudasMax: 10, maxMundo: 6000, xp: 3, len: 3, vigor: 1, fases: [0.4, 1], areas: [
  { id: 'v_clareira', nome: 'Bosque de Vila da Clareira', q: '-13:-15~-10;-12:-15~-11;-11:-16~-12;-10:-18~-13;-9:-19~-13;-8:-19~-14;-7:-19~-15;-6:-19~-15;-5:-18~-15;-4:-19~-16;-3:-20~-16;-2:-20~-16;-1:-21~-16;0:-21~-16;1:-20~-16;2:-19~-16;3:-19~-16;4:-18~-15;5:-17~-15;6:-16~-15' },
  { id: 'v_clareira_2', nome: 'Bosque de Vila da Clareira', q: '-20:0~1,5~6;-19:-1~8;-18:-1~8;-17:-2~9;-16:-1~13;-15:4~14;-14:7~14;-13:8~14;-12:10~14;-11:11~14;-10:12~14;-9:13~14;-8:13' },
  { id: 'v_terras', nome: 'Bosque de Terras da Estrada', q: '9:-19;10:-20~-19;11:-20;12:-24~-20;13:-25~-21;14:-25~-21;15:-25~-22;16:-25~-22;17:-25~-22;18:-26~-23;19:-27~-23;20:-28~-23;21:-28~-23;22:-28~-23;23:-27~-23;24:-26~-23;25:-26~-23;26:-25~-22;27:-26~-22;28:-26~-22;29:-27~-21;30:-26~-21;31:-26~-20;32:-25~-20;33:-23~-19;34:-22~-18;35:-22~-17;36:-22~-16;37:-22~-15;38:-21~-13;39:-20~-11;40:-16~-7;41:-15~-10,-8~-7;42:-14' },
  { id: 'v_vila_vael', nome: 'Bosque de Porto de Vael', q: '59:21~23;60:16,20~24,28~29;61:14~17,19~31;62:14~31;63:13~31;64:13~36;65:12~18,27~36;66:11~16,30~36;67:11~14,31~36;68:11~13,32~36;69:10~11,33~36;70:10,35~36;71:35~36;72:36~37' },
  { id: 'v_aurora_no', nome: 'Bosque de Aurora (Noroeste)', q: '248:33~37;249:29~39;250:28~38;251:28~35;252:28~33;253:28~32;254:25~31;255:25~28;256:24~27;257:25~27;258:25~27;259:25~28;260:25~28;261:24~28;262:23~28;263:23~28;264:25~28;265:25~28;266:25~28;267:25~29;268:25~29;269:29' },
  { id: 'v_aurora_ne', nome: 'Bosque de Aurora (Nordeste)', q: '245:58~59,64;246:57~60,62~65;247:56~66;248:56~66;249:53~70;250:54~55,61~71;251:64~71;252:68~71;253:69~71;254:69~74;255:69~74;256:70~74;257:70~74;258:70~73;259:71~74;260:71~74;261:71~74;262:71~73;263:71;264:71' },
  { id: 'v_aurora_so', nome: 'Bosque de Aurora (Sudoeste)', q: '283:28;284:28~29;285:28~29;286:28~29;287:28~29;288:28~29;289:28~30;290:28~34;291:28~36,46~49;292:28~49;293:32~48;294:32~48;295:33~48;296:34~35,38~42,45~47;297:39~41' },
  { id: 'v_aurora_se', nome: 'Bosque de Aurora (Sudeste)', q: '279:72;280:71~72;281:71~72;282:71~72;283:71~72;284:70~72;285:70~73;286:70~74;287:70~74;288:69~74;289:67~71;290:65~70;291:52~53,63~70;292:52~70;293:53~70;294:55~65;295:55~65;296:56~59,62~64;297:56~58' },
  { id: 'f1', nome: 'Bosque da estrada 1', q: '271:168;273:155;274:153~156;275:125~129,153~157;276:126~135,151~158;277:127~140,150~152,155~156;278:128~140,150~156;279:129~139,151~155;280:130~139,150~153;281:130~139,150~152;282:131~138,150~152;283:135~138,150~151' },
  { id: 'f2', nome: 'Bosque da estrada 2', q: '262:117~118;263:112~113,115~119,133;264:106~120,132~137;265:103~123,132~138;266:109,111~125,132~133,135~138;267:114~125;268:117~125;269:122~125' },
  { id: 'f3', nome: 'Bosque da estrada 3', q: '271:186~187;272:186~190;273:188~192;274:188~193;275:189~196,216~217;276:189~197,214~217;277:189~197,213~216;278:189~197,204,210~212,214~216;279:190~196,203~216;280:190~197,203~208,210~212,214~216;281:191~196,203~208,210~217;282:193~196,203~209,211,213~215;283:194,196,203~213;284:204~209,211~212' },
  { id: 'f4', nome: 'Bosque da estrada 4', q: '263:212~213,215;264:210~211,214~216;265:208~211,213~217;266:207~218;267:207,210~218;268:206~209,211~219;269:206~219;270:204~213;271:202~210;272:202~204,206~209;273:205~206' },
  { id: 'f5', nome: 'Bosque da estrada 5', q: '-73:9;-72:9;-71:9;-70:8~9;-69:8~9;-68:7~9;-67:7~9;-66:7~9;-65:6~9;-64:5~9;-63:5~9;-62:4~8,10;-61:3~8,10;-60:2~6,8~10;-59:1~10;-58:0~4,6,8;-57:-1~0,2~9;-56:-2~8;-55:-3~4,6~7;-54:-3~7;-53:-4~6;-52:-5~4;-51:-5~2;-50:-6~0;-49:-7~-1;-48:-8~-1;-47:-8~-2;-46:-9~-3;-45:-9~-5,-3;-44:-11~-4;-43:-11~-5;-42:-12~-7;-41:-13~-10;-40:-14~-10;-39:-15~-12;-38:-16~-13;-37:-16~-13;-36:-17~-13;-35:-17,-15~-14;-34:-18~-13;-33:-18~-13;-32:-18~-14;-31:-18~-15;-30:-18~-17;-29:-18~-17' },
  { id: 'f6', nome: 'Bosque da estrada 6', q: '-96:63~65;-95:61~68;-94:60~69;-93:50~55,58~72;-92:41,43~73;-91:37~75;-90:34~71,74~76;-89:44~67,76;-88:47~64,78;-87:51~61;-86:54,56,58' },
  { id: 'f7', nome: 'Bosque da estrada 7', q: '26:105;27:104~105;28:104~105;29:103~105;30:103~105;31:102~105;32:101,103~105;33:100~105;34:100~101,103;35:98~104;36:97~103;37:96~99,101~103;38:95~100,102;39:94~102;40:93~100;41:91~99;42:90~98;43:89~92,94~95;44:88~92;45:87~91;46:86~90;47:84~89;48:67,83~89;49:67~69,84~87;50:69~73,75,86~88;51:69~77,85~88;52:71~78,87;53:72~79;54:72~80;55:74~81;56:76,78~80;57:79' },
  { id: 'f8', nome: 'Bosque da estrada 8', q: '2:165,167~168;3:165~166,168,170;4:166,168~169;5:153,157~160,166~167,170,172~173;6:153~160,168,170~174;7:153~160,167~174;8:153~158,168~170,172~176;9:170~176;10:171~176;11:172~175;12:172~175;13:173~175;14:174~175' },
  { id: 'f9', nome: 'Bosque da estrada 9', q: '28:88~92,94~96;29:87~96;30:86~90,92~95;31:85~94;32:85~93;33:83~84,86~92;34:82~87,89~90;35:81~85,87~89;36:80~83,85~88;37:80~81,83~87;38:79~86;39:79~85;40:73~75,78~84;41:70~75,77~82;42:69~81;43:70~80;44:72~78' },
  { id: 'f10', nome: 'Bosque da estrada 10', q: '13:161~165;14:155~166;15:140~141,147,153~167;16:137,139~141,147,154~168;17:135~141,147,154~166,168;18:136,138~140,154~169;19:154~168,171~172;20:154~161,165~166,170~173;21:157' },
  { id: 'f11', nome: 'Bosque da estrada 11', q: '271:9;272:7~13;273:8~15;274:9~17;275:10~18;276:10~20;277:10~17,19~21;278:11~21;279:13~20;280:15~19;281:17~19,21;282:17~19,21' },
  { id: 'f12', nome: 'Bosque da estrada 12', q: '254:-55~-53;255:-54~-52,-50~-49;256:-54~-52,-50~-48;257:-54~-47,-45~-43;258:-54~-43;259:-65~-64,-54~-44;260:-66~-64,-53,-45~-43,-35~-34;261:-67,-65~-64,-36~-33;262:-68~-64,-37~-33;263:-70~-64,-37~-32;264:-71~-64,-36~-32;265:-73~-72,-70~-64,-35~-31;266:-73~-71,-69~-68,-66~-64,-33~-30;267:-73~-70,-68~-65,-30~-29;268:-72~-66;269:-73~-68;270:-72~-68;271:-72~-69;272:-72~-70;273:-72' },
  { id: 'f13', nome: 'Bosque da estrada 13', q: '-25:-24~-22;-24:-31~-25,-23~-21;-23:-32~-21;-22:-34~-21;-21:-34~-20,-12;-20:-36~-21;-19:-36~-23;-18:-38~-25;-17:-46~-43,-41~-29;-16:-47~-33;-15:-47~-37;-14:-48~-38;-13:-48~-42' },
  { id: 'f14', nome: 'Bosque da estrada 14', q: '-46:-103;-45:-104;-44:-104~-103;-43:-105~-103;-42:-105~-103;-41:-105~-103;-40:-106~-103;-39:-105~-102;-38:-105~-101;-37:-104~-101;-36:-104~-100;-35:-103~-100;-34:-102~-100;-33:-102~-100;-32:-102~-101;-31:-102;-20:-105;-19:-107~-105;-18:-108~-105;-17:-107~-105;-16:-107~-104;-15:-106~-104;-14:-106~-103;-13:-106~-101;-12:-105~-101;-11:-105~-101;-10:-104~-100;-9:-104~-101;-8:-104~-101;-7:-103~-101;-6:-103~-101;-5:-102;-4:-102~-101;-3:-101' },
  { id: 'f15', nome: 'Bosque da estrada 15', q: '-86:-63~-62;-85:-62;-84:-62~-61;-83:-62~-61;-82:-62~-61;-81:-62;-80:-62;-63:-58~-56;-62:-58~-54;-61:-58~-54;-60:-58~-53;-59:-58~-53;-58:-58~-53;-57:-59~-52;-56:-59~-51;-55:-58~-51;-54:-58~-50;-53:-58~-50;-52:-57~-49;-51:-56~-49;-50:-55~-51;-49:-54,-46~-40;-48:-46~-33;-47:-45~-34;-46:-45~-36;-45:-45~-37;-44:-45~-38;-43:-42~-40' },
  { id: 'f16', nome: 'Bosque da estrada 16', q: '283:84;284:84~85;285:84~85;286:85~86;287:85~86;288:85~87;289:85~87;290:85~88;291:85~88;292:85~88;293:84~89;294:83~89;295:83~89;296:83~89;297:83~89;298:83~89;299:83~89;300:83~89;301:84~89;302:83~89;303:84~90;304:86~90;305:84~90;306:84~89;307:85,89~91;308:86~91;309:85~90,92;310:85~87,90~92;311:88~92;312:86~91;313:86~90;314:86~88,90;315:88~90;316:88~89,96~97;317:89,96~98;318:97~98' },
  { id: 'f17', nome: 'Bosque da estrada 17', q: '155:39~43;156:38~42;157:39~40;162:43;163:38~39,41~44;164:38~40;165:38;167:39;168:39;169:40,46~47;170:42~47;171:41~48;172:41~49;173:42~50;174:42~50;175:43~51;176:43~51;177:44~51;178:46~51;179:48~51;180:47~51;181:47~51;182:47~50;183:48~49;184:49;185:46~47' },
  { id: 'f18', nome: 'Bosque da estrada 18', q: '287:-79~-78;288:-80~-78;289:-82~-78;290:-84~-78;291:-85~-79;292:-85~-79;293:-88~-79;294:-88~-79;295:-89~-79;296:-90~-80;297:-90~-81;298:-91~-82;299:-91~-83;300:-91~-85;301:-92~-86;302:-93~-88;303:-93~-89;304:-93~-91;305:-94~-92;306:-95~-93;307:-95' },
  { id: 'f19', nome: 'Bosque da estrada 19', q: '290:17~18;291:16~21;292:15~21;293:15~22;294:15,17~22;295:14~21;296:14,16~19;297:14~19;298:15~18;299:14~17;300:13~16;301:12~15;302:11~14;303:9~13;304:9~13;305:9~12;306:9~11;307:9~10;308:8~9' },
  // 2026-11-17 (André: "esses quadrados dentro da estrada mesmo? se for quero tirar sim"): saem de f15 e f31 os 24
  // quadrados que ficavam em cima do leito da estrada; os da lateral ficam
  // faixas novas (André 2026-11-16 14:04: "essas áreas vão ter que aumentar"); as de cima ficam iguais
  { id: 'f20', nome: 'Bosque da estrada 20', q: '271:104~106;272:101~111;273:99~115;274:97~120;275:98~124;276:98,101~125;277:102~126;278:103~127;279:104~128;280:105,107~111,113,115,118,120~129;281:122~129;282:124~130;283:125~129;284:127~128' },
  { id: 'f21', nome: 'Bosque da estrada 21', q: '252:174;253:171,173~177;254:166,169,171,173~179;255:164,166,169,171~180;256:162~164,167,169,171~180;257:162,167,169,171~180;258:162,164~165,167,169,171~180;259:159,161~165,167,169,171~181;260:158~162,164~166,168~169,171~182,193~194;261:158~161,163~164,166,168~183,192~195;262:157~161,163~166,168~184,192~196;263:157~184,190~196;264:156~162,164~165,167,174~184,190~197;265:154~165,182~183,191~197;266:152,155~164,190~196;267:151,153~161,163,192~196;268:150~153,195~196;269:150' },
  { id: 'f22', nome: 'Bosque da estrada 22', q: '275:96~97;276:94~97,99~100;277:93~101;278:80~81,90~91,93~102;279:80~81,89~90,92~95,97~103;280:82,89~102,112,116~117;281:90~91,94~97,99~100,108~121;282:92~96,98,109~123;283:91~92,95~96,110~124;284:92,113,115,119,122~125' },
  { id: 'f23', nome: 'Bosque da estrada 23', q: '269:170,172;270:168~180;271:169~170,172~185;272:168~185;273:156,168~187;274:169~184,186~187,194;275:152,170~188;276:159,169~188;277:157~159,168~188;278:157~159,167~176,181~188,203;279:156~160,166~167,169~174,185,197;280:157~167,169;281:159~161,164~165' },
  { id: 'f24', nome: 'Bosque da estrada 24', q: '-100:27~33;-99:26~37,39,42;-98:23~44;-97:23~45;-96:19~45;-95:16~46;-94:10,12~47;-93:12~47;-92:6~40,42;-91:6~8,10~36;-90:4~33;-89:4~16,18,43;-88:4~14;-87:4,6,8~11;-86:3~8,10;-85:3,5~9;-84:3~7;-83:3~7;-82:4~6;-81:3~6;-80:4~5;-79:4~5;-78:3~4;-77:3~4' },
  { id: 'f25', nome: 'Bosque da estrada 25', q: '20:110~111;21:109~111;22:108~110;23:107~110;24:106~111;25:106~111;26:106~111;27:106~112;28:106~113;29:106~113;30:106~113;31:106~111,113;32:106~112;33:106~110;34:102,104~109;35:105,107~108;36:104~107;37:100,104~107;38:101,103,105;39:104;40:101~105;41:100~102;42:99~102;43:93,96~101;44:62~63,93~96,98~99;45:62~64,92~95;46:62,64~65,91~93;47:63~64,66,91~93;48:64~66,90~93;49:64~65,88~92;50:64~67,74,76,84~85,89~92;51:65~68,89~90,92;52:65~68,70,88,90;53:65~71,87,89~91;54:67~71,87~90;55:68~73,87;56:70~75,77,87~88;57:69~78,80,87;58:71~80;59:73~80' },
  { id: 'f26', nome: 'Bosque da estrada 26', q: '-1:144;0:140,142~144;1:130~145;2:128~145;3:127~145,152;4:127~145,153;5:126~133,135~138,140~144,154;6:126~132,141~144;7:126~131,141~144;8:125~131,141~143;9:124~131,142~143;10:123~130;11:122~130;12:120~130;13:120~128' },
  { id: 'f27', nome: 'Bosque da estrada 27', q: '256:2~3;257:0~4,14~16;258:0~3,14~16;259:-2~4,12,14~16,18~20;260:-3~1,3~4,6~7,10,12,14~16,18~19,21;261:-4~7,10~15,17~19,21;262:-5~11,13~15,17~18,21;263:-6~11,13~18,20~21;264:-7~11,13~14,16~21;265:-8~14,16~17,19~21;266:-9~5,11,13~21;267:-11~-1,15~21;268:-11~-8,17~22;269:20~22;270:22;271:23' },
  { id: 'f28', nome: 'Bosque da estrada 28', q: '265:-51,-49~-47;266:-53~-44;267:-54~-42;268:-54~-41;269:-53~-39;270:-54~-37;271:-54~-36;272:-53~-49,-47~-34;273:-63,-53~-49,-46~-33,-26~-22;274:-63,-53~-49,-46~-39,-37~-35,-33,-27~-21;275:-65~-63,-53~-49,-45~-40,-38~-33,-27~-21;276:-66~-63,-53~-50,-43~-40,-38~-36,-34~-33,-26~-24;277:-67~-64,-53,-42~-41,-39~-36,-34~-33,-26~-25;278:-68~-67,-65~-64,-39~-37,-35~-33;279:-70~-64,-38~-37,-35~-33;280:-70~-69,-66,-35~-34' },
  { id: 'f29', nome: 'Bosque da estrada 29', q: '-28:-31,-28,-25;-27:-32~-24;-26:-34,-32~-26,-24~-23;-25:-35~-34,-32~-25;-24:-37~-34,-32,-24;-23:-37~-33;-22:-39~-35,-20,-12;-21:-39~-35,-11;-20:-48~-46,-40~-37,-12;-19:-49~-37;-18:-49~-39;-17:-49~-47,-42;-16:-49~-48;-15:-56,-49~-48,-36;-14:-57,-55,-49;-13:-58~-55;-12:-58~-54,-48;-11:-60,-58~-57,-55;-10:-60~-59' },
  { id: 'f30', nome: 'Bosque da estrada 30', q: '-26:-102;-25:-102~-101;-24:-102~-101;-23:-102~-101;-22:-102~-101;-21:-104~-101;-20:-104~-100;-19:-104~-101;-18:-104~-101;-17:-104~-101;-16:-103~-101;-15:-103~-101;-14:-102~-100;-13:-100;-12:-100~-99;-11:-100~-98;-10:-99~-97;-9:-100~-96;-8:-100~-95;-7:-100~-94;-6:-100~-93;-5:-101~-93;-4:-100~-92;-3:-102,-100~-93;-2:-101~-94;-1:-100~-94;0:-100~-95;1:-100~-96;2:-100~-96;3:-99~-97;4:-99~-97;5:-98~-97;6:-98' },
  { id: 'f31', nome: 'Bosque da estrada 31', q: '-69:-107;-68:-113~-106;-67:-113~-105;-66:-114~-104;-65:-113~-103;-64:-113~-103;-63:-113~-103;-62:-113~-104;-61:-113~-104;-60:-113~-104;-59:-113~-105;-58:-113~-105;-57:-113~-106;-56:-113~-106;-55:-113~-107;-54:-114~-107;-53:-115~-107;-52:-115~-108;-51:-116~-108;-50:-116~-109;-49:-116~-109;-48:-117~-110;-47:-117~-110;-46:-116~-111;-45:-115~-111;-44:-115~-112;-43:-114~-112;-42:-114~-112;-41:-114~-113;-40:-113' },
  { id: 'f32', nome: 'Bosque da estrada 32', q: '56:-6;57:-7~-6,1~4;58:-6~-4,-2~6;59:-6~6;60:-5~12;61:-5~10;62:-4~9;63:-3~8;64:-1~6;65:-1~5;66:0~5;67:2~4;68:3' },
  { id: 'f33', nome: 'Bosque da estrada 33', q: '-66:-43~-42;-65:-44~-37,-34~-27;-64:-46~-25;-63:-46~-24;-62:-46~-23;-61:-46~-22;-60:-46~-22;-59:-45~-21;-58:-45~-20;-57:-45~-17;-56:-44~-17;-55:-44~-24' },
  { id: 'f34', nome: 'Bosque da estrada 34', q: '294:82;295:81~82;296:80~82;297:80~82;298:80~82;299:80~82;300:81~82;301:83;302:81~82;303:83;318:95~96;319:94~99;320:94~100;321:93~100;322:92~101;323:92~101;324:91~101;325:92~101;326:92~101;327:93~100;328:94~100;329:96~100;330:99~100;331:95~100;332:96~101;333:98;334:99~101;335:100~101' },
  { id: 'f35', nome: 'Bosque da estrada 35', q: '-90:99~101;-89:94~101;-88:93~101;-87:92~101;-86:88~100,108~109;-85:88~100,107~111;-84:92~100,106~112;-83:97~100,104~113;-82:103~113;-81:103~114;-80:103~115;-79:104~115;-78:105~115;-77:105~117;-76:106~116;-75:107~116;-74:108~115;-73:109~115;-72:109~114;-71:110~114;-70:111~114;-69:111~114;-68:112~113' },
  { id: 'f36', nome: 'Bosque da estrada 36', q: '284:202~203;285:202~204;286:202~206;287:202~207;288:202~210;289:202~211;290:202~211;291:202~212;292:202~212;294:201;295:199~200;296:198~202;297:197~203;298:196~204;299:195~205;300:194~206;301:193~206;302:192~193,195~199,201~207;303:191~205;304:192~197,199~203;305:192~202;306:192~201;307:192~200;308:194~199;309:195~199' },
  { id: 'f37', nome: 'Bosque da estrada 37', q: '313:80;314:75~81;315:73~81;316:72~82;317:72~82;318:71~83;319:71~83;320:71~85;321:71~85;322:71~85;323:71~82;324:71~77;325:70~72' },
  { id: 'f38', nome: 'Bosque da estrada 38', q: '20:-67~-66;21:-72~-66;22:-73~-66;23:-73~-66;24:-73~-65;25:-73~-65;26:-73~-65;27:-72~-65;28:-72~-65;29:-71~-65;30:-71~-65;31:-70~-65;32:-70~-65;33:-70~-65;34:-68~-65;35:-66~-65' },
  { id: 'f39', nome: 'Bosque da estrada 39', q: '57:-26~-20;58:-32~-20;59:-33~-20;60:-34~-20;61:-36~-19;62:-35~-18;63:-33~-19;64:-28~-21;65:-24~-22' },
  { id: 'f40', nome: 'Bosque da estrada 40', q: '-51:170;-50:169~170;-49:169~171;-48:168~173;-47:168~174;-46:168~175;-45:168~176;-44:167~175;-43:167~174;-42:167~173;-41:167~172;-40:166~172;-39:166~172;-38:166~171;-37:166~171;-36:167~171;-35:167~169,171;-34:168' },
  // faixas em TODAS as estradas, 5 m livres da beira (carrinho passa, copa não cobre a estrada), e bosques soltos no campo
  // (André 2026-11-17: "toda área que tem estrada eu queria que tivesse árvore"; esboço aprovado "ficou perfeito")
  { id: 'f41', nome: 'Bosque da estrada 41', q: '5:12;6:12~13;7:11~13;8:10~12;14:14~16,34~36;15:14~17,31~36;16:14~19,32~36;17:13~19,33~35;18:16,18,33~34' },
  { id: 'f42', nome: 'Bosque da estrada 42', q: '21:17~18;22:18~20;23:19~20;24:20;30:17;31:15~17;36:19~20;37:19~21;38:21,31~33;39:27~32,40;40:27~29,39~41;41:39~41' },
  { id: 'f43', nome: 'Bosque da estrada 43', q: '-5:38~39;-4:37~38;-3:37~38;-2:36~38;-1:36~37;0:35~36;1:34~35;2:31~35;3:30~31,33;4:31' },
  { id: 'f44', nome: 'Bosque da estrada 44', q: '42:-11;43:-11~-9;44:-10;50:-14;51:-15~-12;52:-15~-13;53:-15~-13;54:-14~-13;55:-14~-13;56:-13;68:-7;69:-6;70:-5;73:-2~0;74:2;76:3' },
  { id: 'f45', nome: 'Bosque da estrada 45', q: '91:27~28;92:26~28;93:27~28;94:25~28;95:25~28;96:25,27~28;97:25~29;98:25~29;99:25~29;100:25~28;101:25~28;102:25~28;103:26~28;104:27' },
  { id: 'f46', nome: 'Bosque da estrada 46', q: '-14:-13~-10;-12:-25~-24,-10;-11:-30~-25,-11~-10;-10:-33~-29;-9:-36~-32;-8:-40~-34;-7:-47~-35;-6:-49~-36;-5:-49~-38;-4:-49~-40' },
  { id: 'f47', nome: 'Bosque da estrada 47', q: '-11:-59,-56;-10:-61,-58;-9:-63~-60;-8:-64~-62;-7:-65~-63;-6:-66~-64;-5:-67~-65;-4:-67~-66;-3:-67;-1:-68;11:-89;12:-93,-90~-89;13:-94~-88;14:-92~-89' },
  { id: 'f48', nome: 'Bosque da estrada 48', q: '-63:-9;-62:-9~-8;-61:-10~-7;-60:-10~-6;-59:-10~-7;-58:-11~-8;-57:-11~-9;-56:-11~-9;-55:-11~-10;-49:-16~-15;-48:-15;-43:-21~-20;-42:-22~-21;-41:-22~-21;-40:-23~-22;-39:-23;-38:-24~-23;-37:-24~-23;-36:-25~-24;-35:-25~-24;-34:-26~-24;-33:-26~-24;-32:-27~-24;-31:-27~-24;-30:-27~-24;-29:-27~-24;-28:-27~-26,-24;-26:-25;-21:-19' },
  { id: 'f49', nome: 'Bosque da estrada 49', q: '-84:20~32,38~41;-83:16~33,39~42;-82:14~33;-81:13~31;-80:12~20;-79:12~17;-78:11~13;-77:10~12;-76:10~11;-75:10~11;-74:9~10;-73:10' },
  { id: 'f50', nome: 'Bosque da estrada 50', q: '-84:69~74;-83:43~45,66~75;-82:43~46,63~77;-81:59~72,74~79;-80:54~70,75~81;-79:56~69,77~81;-78:63,65,80~81' },
  { id: 'f51', nome: 'Bosque da estrada 51', q: '-92:74~75;-91:76~77;-90:72~73,77~79,82~83;-89:68,77~83;-88:65,79~83;-87:50,62,79~83;-86:55,57,81~82' },
  { id: 'f52', nome: 'Bosque da estrada 52', q: '28:93;30:56~57,91;31:57~60;32:57~60;33:57~60,66;34:59~60,67,88,91;35:67~68;36:66~69;37:66~70;38:67~70;39:67~71;40:68~71;41:69' },
  { id: 'f53', nome: 'Bosque da estrada 53', q: '12:111~119;13:108~119;14:106~110;15:103~107;16:102~106;17:100~104;18:99~103;19:98~102;20:98~102;21:97~101;22:97~100;23:96~100;24:96~99;25:96~99;26:95~98;27:94~97;28:97' },
  { id: 'f54', nome: 'Bosque da estrada 54', q: '18:115~118;19:111~125,131;20:112~124,131~133;21:108,114~119,132~135;22:107;25:105;30:102;32:102' },
  { id: 'f55', nome: 'Bosque da estrada 55', q: '147:53~54;148:52~53;149:52;150:51;151:50;152:50;153:50;154:49;155:49;156:49;157:49;158:49~50;159:49~50;160:49~50;161:49~50;162:49~51;163:50~51;164:50~51;165:51;168:55;169:55;170:55~56;171:55;182:57;183:57~59;184:56~57;185:55' },
  { id: 'f56', nome: 'Bosque da estrada 56', q: '271:6~8,10;272:1~6;273:-3~4;274:-3~-1;275:19;276:21;277:18;278:22,27~29;279:21~22,27~29;280:21~22,27~30;281:22,28~30' },
  { id: 'f57', nome: 'Bosque da estrada 57', q: '265:-52,-50,-46;266:-54;268:-40;271:-35;272:-33;273:-27,-15~-12,-9~-4;274:-34,-32,-15~-4;275:-32,-15~-14,-9~-6;276:-23;277:-24~-23' },
  { id: 'f58', nome: 'Bosque da estrada 58', q: '256:-56;257:-57~-55;258:-57~-55;259:-57~-55,-43;260:-57~-54;261:-57~-56;264:-8;265:-20~-9;266:-29~-28,-25,-19~-10;267:-31,-28~-25,-19~-12;268:-13~-12,-7' },
  { id: 'f59', nome: 'Bosque da estrada 59', q: '280:80~81;281:80~81;282:80~82;283:80~83;284:80~82;285:81~82;286:82~84;287:83~84;288:83~84;289:83~84;292:89;306:90~91;309:91;310:93;311:93;312:92;318:99' },
  { id: 'f60', nome: 'Bosque da estrada 60', q: '285:93~95;286:92~95;287:93~96;288:93~97;289:94~97;290:94~97;291:94~98;292:95~97;293:95~98;294:95~98;295:95~98;296:95~97;297:95~97;298:95~97;299:95~98;300:95~98;301:95~98;302:95~99;303:96~99;304:96~99;305:96~99;306:97~100;307:97~100;308:98~100;309:99~100;310:99~101;311:100~102;312:101~102;313:102~103;314:103~104;315:104~105;316:104~106;317:105;322:108;323:107~108' },
  { id: 'f61', nome: 'Bosque da estrada 61', q: '324:107~108;325:107~108;326:107~108;327:107;328:106~107;329:106~107;330:106~107;331:106~109;332:107~110;333:107~109' },
  { id: 'f62', nome: 'Bosque da estrada 62', q: '248:-44~-42;249:-44~-43;250:-45~-43;251:-45~-43;252:-45~-42;253:-45~-42;254:-45~-43;255:-45~-44;256:-45~-44;258:-42;259:-42' },
  { id: 'f63', nome: 'Bosque da estrada 63', q: '259:-26;260:-27~-26;261:-27~-25;262:-28~-25;263:-28~-25;264:-29~-25;265:-29~-25;266:-27~-26' },
  { id: 'f64', nome: 'Bosque da estrada 64', q: '-82:39~42;-81:39~43;-80:39~42;-79:39~42;-78:39~42;-77:40~41;-76:40~41' },
  { id: 'f65', nome: 'Bosque da estrada 65', q: '312:111~114;313:107~113;314:105~113;315:106~112;316:107' },
  { id: 'f66', nome: 'Bosque da estrada 66', q: '161:71~73;162:70~73;163:69~73;164:68~72;165:69~70;166:65~67;167:64~68;168:64~68;169:65~67;170:66~67' },
  { id: 'f67', nome: 'Bosque da estrada 67', q: '-11:160;-10:159~160;-9:159;-8:159~160;-7:158~160;-6:158~160;-5:157~160;-4:156~159;-3:156~159;-2:156~159;-1:155~158;0:155~158;1:155~158;2:155~158;3:155~159;4:155~159;5:156' },
  { id: 'f68', nome: 'Bosque da estrada 68', q: '-77:42;-76:42~43;-75:41~44;-74:42~44;-73:42~44;-72:42~45;-71:42~45;-70:42~45;-69:41~45;-68:42~44;-67:43~44' },
  { id: 'f69', nome: 'Bosque da estrada 69', q: '46:138~139;47:137~139;48:137~139,141;49:137~139;50:138~140;51:138~141;52:139~140;53:139~140;54:139~140' },
  { id: 'f70', nome: 'Bosque da estrada 70', q: '60:89~90;61:89~91;62:90~92;63:91~93;64:92~94;65:92~94;66:93~94;67:93~94;68:93~94;69:92~94;70:92~93;71:91~93;72:90~92;73:90~91' },
  { id: 'f71', nome: 'Bosque da estrada 71', q: '-67:46;-66:45~47;-65:44~47;-64:45~47;-63:45~47;-62:45~47;-61:45~47;-60:45~47;-59:45~47;-58:45~47;-57:45~47;-56:46~47;-55:46~47;-54:46~47' },
  { id: 'f72', nome: 'Bosque da estrada 72', q: '-27:-63;-26:-63~-61;-25:-63~-61;-24:-63~-61;-23:-63~-60;-22:-63~-60;-21:-62~-59;-20:-62~-58;-19:-61~-57;-18:-60~-57;-17:-58~-57' },
  { id: 'f73', nome: 'Bosque da estrada 73', q: '-53:28~31;-52:29~36;-51:30~37;-50:31~38;-49:33~38' },
  { id: 'f74', nome: 'Bosque da estrada 74', q: '73:92;74:90~92;75:90~93;76:90~93;77:90~93;78:90~94;79:90~94;80:90~94;81:90~93;82:89~93;83:89~93;84:80,87~92;85:78~91;86:75~90;87:79~90;88:83~88' },
  { id: 'f75', nome: 'Bosque da estrada 75', q: '-44:-52~-51;-43:-52~-50;-42:-52~-51;-41:-51;-36:-47~-45;-35:-47~-45;-34:-47~-46;-33:-47~-45;-32:-47~-45;-31:-48~-46;-30:-49~-46;-29:-50~-47;-28:-51~-47;-27:-48' },
  { id: 'f76', nome: 'Bosque da estrada 76', q: '-26:165;-25:164~166;-24:162~165;-23:160~164;-22:160~162;-21:159~162;-20:159~161;-19:159~161;-18:159~161;-17:158~161;-16:159~161;-15:159~162;-14:159~163;-13:160~161;-12:160' },
  { id: 'f77', nome: 'Bosque da estrada 77', q: '239:87~89;240:86~92;241:85~91;242:84~89;243:83~88;244:84~87;245:83~87;246:83~87;247:85~87;248:83~87;249:83~87;250:83~88;251:84~89;252:87' },
  { id: 'f78', nome: 'Bosque da estrada 78', q: '276:-32;277:-32;278:-32~-31;279:-32~-31;280:-32~-31;281:-32~-31;282:-32~-31;283:-32~-31;284:-32~-31;285:-33~-32;286:-34~-32;287:-34~-33;288:-35~-34;289:-36~-35;290:-37~-35;291:-38~-36' },
  { id: 'f79', nome: 'Bosque da estrada 79', q: '276:-22;277:-22;278:-26~-22;279:-26~-22;280:-26~-22;281:-25~-23;282:-25~-23;283:-26~-23;284:-26~-23;285:-26~-24;286:-26~-24;287:-27~-24;288:-27~-25;289:-28~-25;290:-29~-26;291:-29~-27;292:-30~-27;293:-31~-28;294:-31~-29;295:-31~-30;296:-31' },
  { id: 'f80', nome: 'Bosque da estrada 80', q: '301:-29;302:-29~-28;303:-30~-27;304:-29~-26;305:-28~-26;306:-27~-25;307:-27~-26;309:-25~-24;310:-26~-24;313:-27~-23;314:-26~-23;315:-23' },
  { id: 'f81', nome: 'Bosque da estrada 81', q: '68:-15~-12;69:-17~-12;70:-28,-18~-15;71:-29~-17,-14;72:-29~-17,-15;73:-28~-17;74:-26~-17;75:-22~-20' },
  { id: 'f82', nome: 'Bosque da estrada 82', q: '87:-43~-40;88:-46~-35;89:-44~-34;90:-42~-34' },
  { id: 'f83', nome: 'Bosque da estrada 83', q: '46:-55,-52;47:-55~-52;48:-55~-51;49:-55~-51;50:-55~-51;51:-55~-51;52:-55~-51;53:-55~-51;54:-55~-52;55:-56~-52;56:-57~-56,-54;57:-66,-63~-59,-53;58:-66~-65,-63~-59,-56;59:-62~-59,-57~-55;60:-57' },
  { id: 'f84', nome: 'Bosque da estrada 84', q: '313:91~92;314:89,91;315:87,91;316:86~87,90;317:86~88,90;318:85~89;319:84~88;320:86~88;321:86~87;322:86;323:83~85;324:78~82;325:75~77' },
  { id: 'f85', nome: 'Bosque da estrada 85', q: '325:90~91;326:89~91;327:88~92;328:89~92;329:90~91;330:77~79;331:77~79;332:77~79;333:77~79;334:77~78' },
  { id: 'f86', nome: 'Bosque da estrada 86', q: '330:80;331:80;332:80;333:80;334:79~81;335:77~80;336:76~80;337:76~80;338:76~79;339:76~79;340:76~78;341:76~77;342:76' },
  { id: 'f87', nome: 'Bosque da estrada 87', q: '281:197;282:197~198;283:197;284:197;285:197;286:197;287:196~197;288:196~197;289:196~197;290:195~196;291:194~196;292:194~195;296:187;297:185~187;298:183~188;299:182~183' },
  { id: 'f88', nome: 'Bosque da estrada 88', q: '308:192~193;309:192~194;310:191~195;311:191~195;312:190~195;313:191~194;314:191~193;315:191~193;316:191' },
  { id: 'f89', nome: 'Bosque da estrada 89', q: '-80:82~90;-79:82~95;-78:84~98;-77:92~98;-76:94~98,100;-75:95~101;-74:96~102;-73:97~102;-72:99~103;-71:101~104;-70:102~104;-69:103~105;-68:104~105;-67:104~105' },
  { id: 'f90', nome: 'Bosque da estrada 90', q: '-48:161;-47:160;-46:160~161;-45:160~161;-44:160;-43:159~160;-42:159;-39:159~160;-38:159~160;-37:159;-36:159;-35:159~160;-34:160;-32:161;-31:160~162;-30:161~163;-29:162~163;-28:163~164;-27:163~165;-26:164' },
  { id: 'f91', nome: 'Bosque da estrada 91', q: '280:20;281:20;282:20,22;283:20~22;284:20~22;285:20~22;286:21~23;287:21~23;288:21~23;289:21~23;290:21~23;291:22~23;295:22;296:20~21;297:20~21;298:19~20;299:18~19;300:18;302:15~16;303:14~15;304:14;305:13' },
  { id: 'f92', nome: 'Bosque da estrada 92', q: '285:30;286:30;287:30;288:30;289:31~32;293:28~31;294:28~30;295:28~30;296:27~29;297:27~29;298:26~29;299:26~28;300:25~28;301:24~27;302:24~26;303:23~26;304:24~25;307:19;309:17~18;310:16~17' },
  { id: 'f93', nome: 'Bosque da estrada 93', q: '316:20;317:18~20;318:18~21;319:18;320:19,24;321:24;322:23~24;323:23~24;324:21~24;325:21~24;326:21~24;327:23~24;328:23;329:22~23;330:22~23;331:22' },
  { id: 'f94', nome: 'Bosque da estrada 94', q: '279:-78;280:-78~-77;281:-78~-76;282:-78~-76;283:-79~-76;284:-79~-76;285:-79~-76;286:-79~-77;287:-77;288:-77;289:-77;290:-77;291:-78~-77;292:-78~-77;293:-78;294:-78;295:-78;296:-79;297:-80;298:-81~-80;299:-82~-81;300:-84~-83;301:-85~-84;302:-87~-85;303:-88~-87;304:-90~-89;305:-91~-90' },
  { id: 'f95', nome: 'Bosque da estrada 95', q: '283:-70~-69;284:-70~-69;285:-71~-69;286:-71~-68;287:-71~-68;288:-71~-68;289:-71~-68;290:-71~-68;291:-72~-68;292:-72~-68;293:-72~-68;294:-72~-68;295:-73~-69;296:-73~-70;297:-73~-70;298:-74~-71;299:-74~-72;300:-75~-72;301:-76~-74;302:-77~-75;303:-78~-76;304:-79~-77;305:-81~-78;306:-82~-78;307:-84~-79;308:-85~-81;309:-87~-84;310:-88~-86;311:-88' },
  { id: 'f96', nome: 'Bosque da estrada 96', q: '-64:-51~-50;-63:-50~-49;-62:-50~-49;-61:-49~-48;-60:-49~-48;-59:-48~-47;-58:-48~-46;-57:-47~-46;-56:-46~-45,-16~-12;-55:-46~-45,-23~-12;-54:-44~-17;-53:-43~-23;-52:-37~-32' },
  { id: 'f97', nome: 'Bosque da estrada 97', q: '-65:-58~-57;-64:-58~-56;-50:-50~-48;-49:-52~-47,-18~-17;-48:-50~-47,-18~-16;-47:-50~-46,-33~-28;-46:-48~-46,-35~-28' },
  { id: 'f98', nome: 'Bosque da estrada 98', q: '-15:-109~-107;-14:-109~-107;-13:-108~-107;-12:-108~-107;-11:-108~-106;-10:-107~-105;-9:-107~-105;-8:-106~-105;-7:-106~-104;-6:-105~-104;-5:-105~-103;-4:-104~-103;-3:-104~-103;-2:-103~-102;-1:-103~-101;0:-102~-101;1:-102~-101;2:-101;9:-96;10:-97~-95;11:-94' },
  { id: 'f99', nome: 'Bosque da estrada 99', q: '-4:-110;-3:-110;-2:-110~-109;-1:-111~-109;0:-110~-108;1:-109~-108;2:-109~-107;3:-108~-107;4:-108~-106;5:-107~-106;6:-107~-105;7:-106~-105;8:-105~-104;9:-105~-104' },
  { id: 'f100', nome: 'Bosque da estrada 100', q: '-63:-97~-96;-62:-98~-96;-61:-98~-97;-60:-99~-98;-59:-99~-98;-58:-100~-99;-57:-101~-99;-56:-101~-100;-55:-102~-100;-54:-102~-101;-53:-103~-101;-52:-103~-101;-51:-104~-101;-50:-104~-101;-49:-105~-101;-48:-105~-101;-47:-106~-102;-46:-106~-104,-102;-45:-105,-103~-102' },
  { id: 'b1', nome: 'Bosque do campo 1', q: '228:135~138;229:134~137,139;230:133~137,139;231:133~138;232:133~138;233:133~137;234:133~136' },
  { id: 'b2', nome: 'Bosque do campo 2', q: '-98:195~196;-97:194~197;-96:194~198;-95:194~199;-94:195~199;-93:196~199;-92:196~198;-91:196~198' },
  { id: 'b3', nome: 'Bosque do campo 3', q: '1:198~200;2:197~202;3:197~203;4:197~201,203;5:197~201;6:198~201' },
  { id: 'b4', nome: 'Bosque do campo 4', q: '307:37~40;308:35~41;309:34~40;310:33~39;311:33~37;312:33~36' },
  { id: 'b5', nome: 'Bosque do campo 5', q: '-69:75~76;-68:74~78;-67:73~79;-66:73~82;-65:73~84;-64:73~84;-63:74~84;-62:75~84;-61:75~84;-60:76~83;-59:77~81' },
  { id: 'b6', nome: 'Bosque do campo 6', q: '83:-68~-65;84:-69~-64;85:-69~-64;86:-68~-64;87:-67~-64' },
  { id: 'b7', nome: 'Bosque do campo 7', q: '-17:59~66;-16:57~67;-15:56~67;-14:56~67;-13:56~68;-12:57~68;-11:58~67;-10:62~67;-9:64~66' },
  { id: 'b8', nome: 'Bosque do campo 8', q: '338:120~124;339:120~125;340:119~125;341:119~125;342:119~124;343:118~123;344:118~122;345:118~122;346:119~121' },
  { id: 'b9', nome: 'Bosque do campo 9', q: '330:-65~-63;331:-65~-62;332:-67~-61;333:-68~-61;334:-68~-62;335:-68~-62;336:-67~-62;337:-67~-62;338:-66~-62;339:-65~-62' },
  { id: 'b10', nome: 'Bosque do campo 10', q: '-38:18~20;-37:18~22;-36:18~22;-35:18~22;-34:18~21;-33:18~21;-32:18~20' },
  { id: 'b11', nome: 'Bosque do campo 11', q: '-30:109~110;-29:108~111;-28:107~113;-27:107~114;-26:107~114;-25:108~114;-24:108~114;-23:108~113;-22:109~112;-21:109~111' },
  { id: 'b12', nome: 'Bosque do campo 12', q: '100:-14~-11;101:-15~-10;102:-15~-9;103:-16~-14,-11;104:-16~-13,-11;105:-17~-12;106:-17~-13' },
  { id: 'b13', nome: 'Bosque do campo 13', q: '-97:-91~-86;-96:-91~-85;-95:-91~-85;-94:-91~-86;-93:-91~-87;-92:-89~-88' },
  { id: 'b14', nome: 'Bosque do campo 14', q: '322:189~193;323:188~194;324:189~194;325:189~194;326:191~194;327:191~193' },
  { id: 'b15', nome: 'Bosque do campo 15', q: '38:-105~-104;39:-106~-103;40:-106~-103;41:-107~-103;42:-107~-102;43:-106~-102;44:-105~-102' },
  { id: 'b16', nome: 'Bosque do campo 16', q: '34:182;35:181~184;36:181~184;37:181~185;38:181~186;39:182~187;40:182~188;41:182~189;42:183~189;43:184~188;44:186~187' },
  { id: 'b17', nome: 'Bosque do campo 17', q: '-109:97;-108:96~99;-107:95~99;-106:95~100;-105:94~100;-104:94~100;-103:93~100;-102:93~100;-101:92~99;-100:93~98;-99:94~96' },
  { id: 'b18', nome: 'Bosque do campo 18', q: '81:46~47;82:45~49;83:44~50;84:44~49;85:44~48;86:44~48;87:44~48;88:44~48;89:45~47;90:46' },
  { id: 'b19', nome: 'Bosque do campo 19', q: '-86:-22~-20;-85:-22~-15;-84:-21~-13;-83:-22~-13;-82:-23~-12;-81:-23~-12;-80:-23~-13;-79:-23~-14;-78:-22~-16;-77:-20~-19' },
  { id: 'b20', nome: 'Bosque do campo 20', q: '282:-108~-106;283:-110~-106;284:-111~-106;285:-111~-106;286:-111~-108;287:-110~-108' },
  { id: 'b21', nome: 'Bosque do campo 21', q: '-16:-83~-80;-15:-84~-78;-14:-84~-77;-13:-84~-76;-12:-84~-76;-11:-84~-76;-10:-84~-76;-9:-83~-82' },
  { id: 'b22', nome: 'Bosque do campo 22', q: '-53:187~190;-52:187~191;-51:186~193;-50:186~193;-49:187~193;-48:190~193' },
] };
ITENS.maca = { nome: 'Maçã', pilha: 50, usar: { vida: 0.06 }, venda: 2, cor: '#d8352a', desc: 'Da macieira. Recupera 6% da vida ou vende para a Rosa.' };
ITENS.resina = { nome: 'Resina', mat: true, pilha: 50, venda: 3, cor: '#d89a2a', desc: 'Do pinheiro. Vende para a Rosa.' };
for (const [k, T] of Object.entries(ARVORES_PLANTIO)) {
  ITENS['semente_' + k] = { nome: 'Semente de ' + T.nome.toLowerCase(), mat: true, pilha: 50, venda: Math.max(1, Math.floor(T.semente / 2)), cor: T.copa, arvore: k,
    desc: `${T.desc} Plante numa área de plantio ou no seu terreno. Fica adulta em ${T.h} h.` };
  LOJA.push({ k: 'semente_' + k, preco: Math.round(T.semente * ECONOMIA.semente) }); // André 2026-11-17: x2,5
}

// ---------- Nome de NPC não pode ser nome de jogador (André 2026-11-19: "Se tiver o nome dos NPCs, não pode. Nem parecido") ----------
// O nome do jogador vira um "esqueleto" (sem acento, letra larga ou de outro alfabeto que parece a nossa vira a nossa,
// número dentro de palavra vira letra, I maiúsculo = l minúsculo = 1, letra repetida conta uma vez) e é recusado se:
//   - uma palavra dele é o nome de um NPC ("Otávio", "Otavio x", "0tavi0", "Ottávio", "lvo", "Dario2"), ou o nome todo
//     sem espaços é ("O t a v i o", "Dragão de Cinzas");
//   - uma palavra contém o nome de um NPC de 6 letras ou mais ("xOtavio", "Cecílias"); nome curto só inteiro, senão
//     Luciano (Lúcia), Juliana (Lia) e Mateus (Teo) cairiam;
//   - tem letra que não é dos alfabetos comuns (latino, grego, cirílico, chinês, japonês, coreano) ou mistura a nossa com
//     outro alfabeto: o truque de copiar o nome com letras parecidas (Lisu, Cherokee...). Esse caso volta 'parecido'.
// Título do NPC (Mestre, Dona, Irmã...) não conta. Chefe entra pelo nome inteiro (Maíra, Gorduncho, Presa-de-Prata).
export const NOMES_RESERVADOS = { extra: ['Vesper', 'Aethra', 'Servidor', 'Sistema', 'Admin', 'Moderador', 'Suporte'], titulos: ['mestre', 'mestra', 'dona', 'seu', 'irma', 'irmao', 'velho', 'avo', 'capitao', 'capita', 'guardia', 'sentinela', 'pescador'], grudadoMin: 6, semSugestao: ['Kael'] }; // semSugestao: personagem da história sem BrunoSilva no aviso
const PARECIDAS = {
  а: 'a', в: 'b', е: 'e', ѕ: 's', і: 'i', ј: 'j', к: 'k', ҡ: 'k', м: 'm', н: 'h', һ: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', ԁ: 'd', ѵ: 'v', ԛ: 'q', ԝ: 'w', г: 'r', п: 'n', и: 'u', ь: 'b', з: '3', д: 'a', л: 'n',
  α: 'a', β: 'b', ε: 'e', η: 'n', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x', γ: 'y', ω: 'w', μ: 'u', ς: 's', σ: 'o',
  օ: 'o', ս: 'u', ց: 'g', հ: 'h', ո: 'n', ı: 'i', ł: 'l', ø: 'o', ð: 'd', đ: 'd', ħ: 'h', ŧ: 't', ß: 'b', æ: 'ae', œ: 'oe', þ: 'th', ŋ: 'n', ɡ: 'g', ɑ: 'a', ɪ: 'i', ʟ: 'l', ᴀ: 'a', ʙ: 'b', ᴄ: 'c', ᴅ: 'd', ᴇ: 'e', ꜰ: 'f', ɢ: 'g', ʜ: 'h', ᴊ: 'j', ᴋ: 'k', ᴍ: 'm', ɴ: 'n', ᴏ: 'o', ᴘ: 'p', ʀ: 'r', ꜱ: 's', ᴛ: 't', ᴜ: 'u', ᴠ: 'v', ᴡ: 'w', ʏ: 'y', ᴢ: 'z', ɵ: 'o', ǫ: 'o', ȷ: 'j', ʋ: 'v',
};
// maiúsculas de outro alfabeto que parecem as nossas (antes de virar minúscula: Η grega é H, mas η é n)
const MAIUSCULAS = { Α: 'a', Β: 'b', Ε: 'e', Ζ: 'z', Η: 'h', Κ: 'k', Μ: 'm', Ν: 'n', Ο: 'o', Ρ: 'p', Τ: 't', Υ: 'y', Χ: 'x', А: 'a', В: 'b', Е: 'e', К: 'k', М: 'm', Н: 'h', О: 'o', Р: 'p', С: 'c', Т: 't', Х: 'x', ẞ: 'b' };
const BARRA = new Set(['I', 'l', '1', 'Ι', 'І', 'Ӏ', 'ӏ', 'ǀ', '|']); // I maiúsculo, l minúsculo e 1 são o mesmo traço
const NUMEROS = { 0: 'o', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g' };
const ALFABETOS = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{N}\p{M} ]*$/u;
const INVISIVEIS = /[ᅟᅠㅤﾠ]/u; // preenchimento do coreano: letra que não aparece
const escrita = (c) => (/\p{Script=Latin}/u.test(c) ? 'lat' : /\p{L}/u.test(c) ? 'outra' : '');
function palavraEsq(bruta) {
  let w = '';
  for (const c of bruta) {
    if (BARRA.has(c)) { w += '|'; continue; }
    const m = MAIUSCULAS[c] ?? (() => { const l = c.toLowerCase(); return PARECIDAS[l] ?? NUMEROS[l] ?? l; })();
    w += /^[a-z]+$/.test(m) ? m : '?';
  }
  return w.replace(/(.)\1+/g, '$1'); // letra repetida conta uma vez
}
// palavras do esqueleto (cada uma com as variantes: como está e sem número no começo e no fim) e se é truque de alfabeto
function esqueleto(nome) {
  const base = String(nome).normalize('NFKC').normalize('NFD').replace(/\p{M}/gu, '');
  const letras = [...base].filter((c) => /\p{L}/u.test(c));
  const truque = !ALFABETOS.test(base) || INVISIVEIS.test(base) || (letras.some((c) => escrita(c) === 'lat') && letras.some((c) => escrita(c) === 'outra' && !MAIUSCULAS[c] && !PARECIDAS[c.toLowerCase()] && !BARRA.has(c)));
  const palavras = [];
  for (const bruta of base.split(/[^\p{L}\p{N}|]+/u)) {
    if (!bruta || !/\p{L}/u.test(bruta)) continue; // só número ("Ana 814"): não vira letra
    const v = [palavraEsq(bruta)], sem = bruta.replace(/^\p{N}+|\p{N}+$/gu, '');
    if (sem && sem !== bruta) v.push(palavraEsq(sem)); // "Dario2"
    v.latina = /\p{Script=Latin}/u.test(bruta); // palavra com letra nossa (Ελένη, toda em grego, não)
    palavras.push(v);
  }
  return { palavras, truque };
}
let reservados = null;
function listaReservados() {
  if (reservados) return reservados;
  const l = new Map(); // esqueleto -> { npc, n: letras do nome original }
  const por = (k, npc, n) => { if (k && k.replace(/\?/g, '').length >= 2 && !l.has(k)) l.set(k, { npc, n }); };
  // o nome escrito como o NPC e do jeito que o jogador pode digitar (tudo minúsculo, tudo maiúsculo): o I/l muda com a caixa
  const formas = (n) => [n, n.toLowerCase(), n.toUpperCase(), n.toLowerCase().replace(/(^|\s)\p{L}/gu, (x) => x.toUpperCase())];
  // gente (NPCs da vila, aventureiros, rivais): o primeiro nome que não é título
  for (const n of [...(MAPA_CLAREIRA.npcs || []).map((x) => String(x.nome || '').split(',')[0]), ...AMIGOS_VIRTUAIS.map((d) => d.nome), ...RIVAIS.map((d) => d.nome), ...NOMES_RESERVADOS.extra]) {
    if (!n || /mural/i.test(n)) continue;
    const nome = n.trim(), ps = nome.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const i = ps.findIndex((w) => !NOMES_RESERVADOS.titulos.includes(w.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')));
    if (i < 0) continue;
    for (const f of formas(ps[i])) por(palavraEsq(f.normalize('NFD').replace(/\p{M}/gu, '')), nome, [...ps[i]].length);
  }
  // chefes e bosses de mundo: o nome inteiro, junto (Presa-de-Prata, Dragão de Cinzas)
  for (const c of [...Object.values(CHEFES_HISTORIA), ...Object.values(BOSSES_MUNDO)]) {
    const n = String(c?.nome || '').split(',')[0].trim(); if (!n) continue;
    for (const f of formas(n)) por(esqueleto(f).palavras.map((v) => v[0]).join(''), n, [...n].filter((x) => /\p{L}/u.test(x)).length);
  }
  return (reservados = l);
}
// Bruno é de NPC: sugere Brunão ou BrunoSilva para o amigo não travar na primeira tela (Presidente 2026-11-19)
export function sugerirNome(nome) {
  const v = nomeValido(nome); if (!v || !/^[A-Za-zÀ-ÖØ-öø-ÿ]+$/.test(v)) return []; // espaço, número ou letra estranha: sem sugestão
  const s = v[0].toUpperCase() + v.slice(1).toLowerCase(); // bruno ou BRUNO -> Bruno
  // nome comprido (Otávio, Cecília) pega até grudado: variação dele seria "parecido", então nada de sugestão
  const opcoes = [];
  if (s.length < NOMES_RESERVADOS.grudadoMin && /[^aeiouáéíóú]o$/i.test(s)) opcoes.push(s.slice(0, -1) + 'ão'); // Bruno -> Brunão
  if (s.length < NOMES_RESERVADOS.grudadoMin) opcoes.push(s + 'Silva', s + 'Luz');
  return opcoes.filter((n) => nomeValido(n) === n && !nomeReservado(n)).slice(0, 2);
}

// texto do aviso quando o nome cai na regra (mesmo texto na criação e na troca de nome)
export function avisoNomeReservado(nome, r) {
  if (r === 'parecido') return 'Use só letras comuns no nome.';
  // Cecília, Dário, Kira, Rufo, Lis, Kael, o vilão e os chefes são os nomes que mais enganam: para eles nada de BrunoSilva, só "escolha outro"
  const destaque = [...AMIGOS_VIRTUAIS, ...RIVAIS].some((d) => d.nome === r) || NOMES_RESERVADOS.extra.includes(r) || NOMES_RESERVADOS.semSugestao.includes(r)
    || [...Object.values(CHEFES_HISTORIA), ...Object.values(BOSSES_MUNDO)].some((c) => String(c?.nome || '').split(',')[0].trim() === r);
  const [a, b] = destaque ? [] : sugerirNome(nome);
  if (a && b) return `${nome} é nome de personagem do jogo. Que tal ${a} ou ${b}?`;
  if (a) return `${nome} é nome de personagem do jogo. Que tal ${a}?`;
  return `${nome} é nome de personagem do jogo. Escolha outro.`;
}

// Devolve o nome do NPC que o nome do jogador usa, 'parecido' no truque de letras de outro alfabeto, ou null
export function nomeReservado(nome) {
  const { palavras, truque } = esqueleto(String(nome).slice(0, 64)); // nome de jogador tem até 16: corta lixo grande
  // letra que o esqueleto não conhece junto de letra nossa (ɾ, ꞃ, ɨ...): truque de letra parecida
  if (truque || palavras.some((v) => v.latina && v[0].includes('?'))) return 'parecido';
  const junto = palavras.map((v) => v[0]).join(''), sem = (x) => x.replace(/\|/g, 'i').replace(/(.)\1+/g, '$1');
  for (const [k, { npc, n }] of listaReservados()) {
    if (junto === k) return npc;
    const longo = n >= NOMES_RESERVADOS.grudadoMin, ks = longo && sem(k); // nome comprido: i e l também valem iguais (Heiena, Cecllia)
    for (const v of palavras) for (const w of v) if (w === k || (longo && (w.includes(k) || sem(w).includes(ks)))) return npc;
  }
  return null;
}
