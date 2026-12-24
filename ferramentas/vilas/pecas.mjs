import { BALCOES_L, BALCAO_EMENDA } from '../../shared/vilas.js';
import { INTERIORES } from '../../shared/dados.js'; // as casas da cidade e a taverna por dentro (André 2026-12-19) // balcões em L dos corredores da Casa do Comércio
// As casas e os enfeites das mini vilas (ferramentas/vilas/montar.mjs junta tudo em godot-prototipo/vilas3d/vilas.glb).
// Cada entrada: nome -> [[peça do kit, [x, y, z], giro em radianos, escala], ...]. A casa fica com o meio do chão na
// origem e a porta virada para +z (o jogo gira a casa para a praça). Módulo de parede: 2 m de largura e 3 m de altura;
// o lado de fora da parede é o +z da peça.
const PI = Math.PI;
// alicerce de pedra: a mesma parede de pedra, enterrada (o topo no chão da casa). Casa em morro: aparece embaixo.
const ALICERCE = -2.4;
// casa W x D metros (W na frente, múltiplo de 2). frente/fundo/lados: lista do que vai em cada módulo, da esquerda
// para a direita olhando de fora: 'p' parede, 'j' janela, 'J' janela estreita, 'd' porta, 'g' enxaimel (grade)
// andares: quantos andares de 3 m (o de cima usa cima: { frente, fundo, esq, dir }, janela em tudo se faltar)
function casa(W, D, { estilo = 'reboco', frente, fundo, esq, dir, chamine = null, telhado = true, andares = 1, cima = {} } = {}) {
  const L = [], pedra = estilo === 'pedra';
  const parede = { p: pedra ? 'Wall_UnevenBrick_Straight' : 'Wall_Plaster_Straight', g: pedra ? 'Wall_UnevenBrick_Straight' : 'Wall_Plaster_WoodGrid',
    j: pedra ? 'Wall_UnevenBrick_Window_Wide_Round' : 'Wall_Plaster_Window_Wide_Round', J: pedra ? 'Wall_UnevenBrick_Window_Thin_Round' : 'Wall_Plaster_Window_Thin_Round',
    d: pedra ? 'Wall_UnevenBrick_Door_Round' : 'Wall_Plaster_Door_Round' };
  // um lado: centro do lado (cx, cz), giro ry, quantos módulos n e o que vai em cada um
  const lado = (cx, cz, ry, n, tipos, y = 0) => {
    const ux = Math.cos(ry), uz = -Math.sin(ry); // a direita de quem olha a parede de fora
    for (let i = 0; i < n; i++) {
      const o = -n + 1 + i * 2, x = cx + ux * o, z = cz + uz * o, t = (tipos || (y ? 'j'.repeat(n) : ''))[i] || 'p';
      L.push([parede[t] || parede.p, [x, y, z], ry]);
      if (!y) L.push(['Wall_UnevenBrick_Straight', [x, ALICERCE, z], ry]);
      const fx = Math.sin(ry) * 0.12, fz = Math.cos(ry) * 0.12; // um pouco para fora da parede
      if (t === 'j') { L.push(['Window_Wide_Round1', [x, y, z], ry]); L.push(['WindowShutters_Wide_Round_Open', [x + fx * 0.2, y, z + fz * 0.2], ry]); }
      if (t === 'J') L.push(['Window_Thin_Round1', [x, y, z], ry]);
      if (t === 'd') L.push(['Door_1_Round', [x - ux * 0.53, y, z - uz * 0.53], ry]);
    }
  };
  for (let a = 0; a < andares; a++) {
    const y = a * 3, T = a ? cima : { frente, fundo, esq, dir };
    lado(0, D / 2, 0, W / 2, T.frente, y);
    lado(0, -D / 2, PI, W / 2, T.fundo, y);
    lado(W / 2, 0, PI / 2, D / 2, T.dir, y);
    lado(-W / 2, 0, -PI / 2, D / 2, T.esq, y);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) L.push([pedra ? 'Corner_Exterior_Brick' : 'Corner_Exterior_Wood', [sx * W / 2, y, sz * D / 2], 0]);
  }
  const yt = 3 * andares;
  if (telhado) {
    L.push([`Roof_RoundTiles_${W}x${D}`, [0, yt, 0], 0]);
    L.push([`Roof_Front_Brick${W}`, [0, yt, D / 2], 0], [`Roof_Front_Brick${W}`, [0, yt, -D / 2], PI]);
  }
  if (chamine) L.push([pedra ? 'Prop_Chimney2' : 'Prop_Chimney', [chamine[0], (chamine[1] ?? 3.2) + yt - 3, chamine[2]], 0]);
  return L;
}
export const CASAS_VILA = {
  casa_4x4: casa(4, 4, { frente: 'dp', fundo: 'pj', esq: 'jp', dir: 'pj', chamine: [1, 3.4, -1.2] }),
  casa_4x6: casa(4, 6, { frente: 'jd', fundo: 'pp', esq: 'jgj', dir: 'jgj', chamine: [-1, 3.3, -2.2] }),
  casa_6x6: casa(6, 6, { frente: 'jdj', fundo: 'pJp', esq: 'jpj', dir: 'jpj', chamine: [1.8, 3.6, -1.6] }),
  pedra_4x6: casa(4, 6, { estilo: 'pedra', frente: 'Jd', fundo: 'pp', esq: 'pJp', dir: 'pJp', chamine: [1, 3.3, -2.2] }),
  pedra_6x6: casa(6, 6, { estilo: 'pedra', frente: 'JdJ', fundo: 'ppp', esq: 'pjp', dir: 'pjp', chamine: [-1.8, 3.6, -1.6] }),
  comercio: casa(6, 10, { frente: 'jdj', fundo: 'ppp', esq: 'jjgjj', dir: 'jjgjj', chamine: [1.8, 4.0, -3.5] }),
};
// ferraria aberta: quatro esteios, telhado, o muro do fundo de pedra com a chaminé (a bigorna, o forninho e a bancada
// são as estações públicas do jogo, postas por cima: shared/dados.js VILAS_MUNDO)
const forja = () => [
  ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => ['Corner_Exterior_Wood', [sx * 2, 0, sz * 2], 0]),
  ['Wall_UnevenBrick_Straight', [-1, 0, -2], PI], ['Wall_UnevenBrick_Straight', [1, 0, -2], PI],
  ['Wall_UnevenBrick_Straight', [-1, ALICERCE, -2], PI], ['Wall_UnevenBrick_Straight', [1, ALICERCE, -2], PI],
  ['Roof_RoundTiles_4x4', [0, 3, 0], 0], ['Roof_Front_Brick4', [0, 3, -2], PI], ['Prop_Chimney2', [1.3, 3.2, -1.6], 0],
  ['Floor_UnevenBrick', [-1, 0.02, -1], 0], ['Floor_UnevenBrick', [1, 0.02, -1], 0], ['Floor_UnevenBrick', [-1, 0.02, 1], 0], ['Floor_UnevenBrick', [1, 0.02, 1], 0],
];
// estandarte: um mastro (esteio de 3 m) com o pano pendurado
const estandarte = () => [['Corner_Exterior_Wood', [0, 0, 0], 0], ['Corner_Exterior_Wood', [0, 1.2, 0], 0], ['Banner_2_Cloth', [0, 4.1, 0.14], 0]];
export const ENFEITES_VILA = {
  forja: forja(),
  banca: [['Stall_Empty', [0, 0, 0], 0]],
  banca_carroca: [['Stall_Cart_Empty', [0, 0, 0], 0]],
  barril: [['Barrel', [0, 0, 0], 0]],
  barris: [['Barrel', [0, 0, 0], 0], ['Barrel', [0.75, 0, 0.2], 0.6], ['Barrel', [0.35, 0, -0.62], 1.3]],
  caixotes: [['Crate_Wooden', [0, 0, 0], 0], ['Crate_Wooden', [0.95, 0, 0.1], 0.3], ['Crate_Wooden', [0.4, 0.93, 0.05], 0.8]],
  banco: [['Bench', [0, 0, 0], 0]],
  mesa: [['Table_Large', [0, 0, 0], 0], ['Bench', [0, 0, 0.85], 0], ['Bench', [0, 0, -0.85], PI]],
  estandarte: estandarte(),
  carroca: [['Prop_Wagon', [0, 0, 0], 0]],
  cerca: [['Prop_WoodenFence_Single', [0, 0, 0], 0]],
  bigorna_enfeite: [['Anvil', [0, 0, 0], 0], ['Barrel', [1.0, 0, -0.3], 0]],
  armas: [['WeaponStand', [0, 0, 0], 0]],
  // dentro_casa, dentro_casa_grande, dentro_casa_pedra, dentro_casa_grande_pedra e dentro_taverna (shared/vilas.js interiorCasa)
  ...Object.fromEntries(Object.entries(INTERIORES).map(([k, I]) => [k, I.pecas])),
};

// Aurora viva (André 2026-11-12, esboço aprovado: /mnt/project-files/historia/aurora-viva-v1.jpg): a cidade de pedra
// branca em volta dos bairros. Tudo que começa com "aurora_" sai com a pedra clareada, o telhado de ardósia azul e o
// vidro das janelas próprio da cidade (montar.mjs troca o material): escuro antes do fim da história, aceso depois
// (vilas_mundo.gd). As peças com "@" são feitas aqui mesmo (montar.mjs): @cristal (cristal de seis faces),
// @agua (espelho d'água redondo) e @lanterna (lanterna de parede de vidro, com tampa de ferro).
// lanterna dos dois lados da porta: i = módulo da porta na frente (da esquerda para a direita), n = módulos da frente
const lanternas = (W, D, i, y = 0) => { const x = -W / 2 + 1 + i * 2; return [['@lanterna', [x - 1.15, y + 2.25, D / 2 + 0.16], 0], ['@lanterna', [x + 1.15, y + 2.25, D / 2 + 0.16], 0]]; };
// sacada no andar de cima, na frente (módulos de 2 m)
const sacada = (W, D, mods) => mods.map((i) => ['Balcony_Simple_Straight', [-W / 2 + 1 + i * 2, 3, D / 2 - 0.9], 0]);

// a Taverna da cidade do clã (André 2026-12-19: "a taverna tá horrível... o prédio da taverna é igual a uma casa grande,
// tinha que ser diferente"): sobrado de 6 x 8 m. Térreo de pedra com janelas largas e a porta aberta no meio (sem folha:
// entra-se direto no salão), andar de cima de reboco e enxaimel com a sacada na frente, telhado de telha, chaminé de pedra,
// a tabuleta com a caneca pendurada num braço de viga do lado da porta e as lanternas. O assoalho do térreo e o do andar de
// cima (o forro do salão) são de tábua. Três nós: cid_taverna (inteiro: a construção livre mostra este), cid_taverna_terreo
// e cid_taverna_cima (o app põe os dois, como os prédios do predios_cidade.glb: vilas_mundo.gd _de_entrar) e a obra
// (cid_taverna_obra: o muro baixo de pedra, os esteios e o assoalho). Porta sem folha e sem alicerce no vão (André 19/12 gostou dela aberta)
const tavernaTerreo = () => [
  // o alicerce embaixo da porta desce até abaixo do assoalho (André 2026-12-19: "tem uma barra embaixo no pé e não deveria ter":
  // o topo do alicerce, 0,6 m acima do chão, cruzava o vão da porta e ela parecia uma janela)
  ...casa(6, 8, { estilo: 'pedra', frente: 'jdj', fundo: 'pJp', esq: 'jpjp', dir: 'jpjp', telhado: false }).filter(([n]) => n !== 'Door_1_Round')
    .map(([n, p, r, e]) => (n === 'Wall_UnevenBrick_Straight' && p[1] === ALICERCE && p[0] === 0 && p[2] === 4 ? [n, [p[0], -2.85, p[2]], r, e] : [n, p, r, e])),
  ...[-2, 0, 2].flatMap((x) => [-3, -1, 1, 3].map((z) => ['Floor_WoodLight', [x, 0.19, z], 0])),
  ...lanternas(6, 8, 1),
  ['@viga', [2.45, 2.75, 4.55], 0, [0.12, 0.12, 1.1]], ['@viga', [2.45, 2.25, 4.15], 0, [0.08, 0.5, 0.08]], // o braço da tabuleta
  ['@viga', [2.45, 2.45, 4.75], 0, [0.02, 0.3, 0.02]], ['@viga', [2.45, 2.45, 4.95], 0, [0.02, 0.3, 0.02]],
  ['@placa_taverna', [2.45, 2.47, 4.85], 0, [0.06, 0.72, 0.72]],
];
const tavernaCima = () => [
  ...casa(6, 8, { frente: 'jdj', fundo: 'gjg', esq: 'jggj', dir: 'jggj', chamine: [-1.6, 3.4, -2.6] }).filter(([, p]) => p[1] >= 0).map(([n, p, r, e]) => [n, [p[0], p[1] + 3, p[2]], r, e]),
  ...sacada(6, 8, [1]),
  ...[-2, 0, 2].flatMap((x) => [-3, -1, 1, 3].map((z) => ['Floor_WoodDark', [x, 3.0, z], 0])),
];
const tavernaObra = () => {
  const L = [];
  for (const [cx, cz, ry, n] of [[0, 4, 0, 3], [0, -4, PI, 3], [3, 0, PI / 2, 4], [-3, 0, -PI / 2, 4]]) for (let i = 0; i < n; i++) {
    const o = -n + 1 + i * 2, x = cx + Math.cos(ry) * o, z = cz - Math.sin(ry) * o;
    if (!(cz === 4 && i === 1)) L.push(['Wall_UnevenBrick_Straight', [x, 0, z], ry, [1, 0.35, 1]]); // a porta fica aberta
    L.push(['Wall_UnevenBrick_Straight', [x, ALICERCE, z], ry]);
  }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) L.push(['Prop_Support', [sx * 3, 0, sz * 4], 0]);
  L.push(...[-2, 0, 2].flatMap((x) => [-3, -1, 1, 3].map((z) => ['Floor_WoodLight', [x, 0.19, z], 0])));
  return L;
};
// a Ferraria da cidade do clã (André 2026-12-19: "um ferreiro... com um NPC do lado e a bigorna"): 6 x 4 m, aberta na frente
// e no lado direito. Muro de pedra no fundo e no lado esquerdo, esteios, telhado de telha, chão de pedra, o forno de pedra
// com a brasa e a chaminé, a bigorna no meio (o ferreiro fica do lado dela: CIDADE.predios.ferraria.npc), a bancada, o
// suporte de armas, o balde de têmpera e a tabuleta com a bigorna pendurada no esteio da frente
const ferrariaChao = () => [-2, 0, 2].flatMap((x) => [-1, 1].map((z) => ['Floor_UnevenBrick', [x, 0.02, z], 0]));
const ferraria = () => [
  ...ferrariaChao(),
  ...[-2, 0, 2].flatMap((x) => [['Wall_UnevenBrick_Straight', [x, 0, -2], PI], ['Wall_UnevenBrick_Straight', [x, ALICERCE, -2], PI]]),
  ...[-1, 1].flatMap((z) => [['Wall_UnevenBrick_Straight', [-3, 0, z], -PI / 2], ['Wall_UnevenBrick_Straight', [-3, ALICERCE, z], -PI / 2]]),
  ['Wall_UnevenBrick_Straight', [3, 0, -1], PI / 2, [1, 0.38, 1]], ['Wall_UnevenBrick_Straight', [3, ALICERCE, -1], PI / 2],
  // o alicerce da frente e do lado aberto (morro): o topo rente ao chão, sem degrau na entrada
  ['Wall_UnevenBrick_Straight', [-2, -3, 2], 0], ['Wall_UnevenBrick_Straight', [0, -3, 2], 0], ['Wall_UnevenBrick_Straight', [2, -3, 2], 0], ['Wall_UnevenBrick_Straight', [3, -3, 1], PI / 2],
  ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => ['Corner_Exterior_Wood', [sx * 3, 0, sz * 2], 0]),
  ['Roof_RoundTiles_4x6', [0, 3, 0], PI / 2], ['Roof_Front_Brick4', [3, 3, 0], PI / 2], ['Roof_Front_Brick4', [-3, 3, 0], -PI / 2], // a cumeeira de lado a lado: telhado baixo, o beiral na frente aberta
  ['@bloco', [-2.05, 0, -1.2], 0, [1.6, 0.85, 1.2]], ['@bloco', [-2.05, 0.85, -1.55], 0, [1.6, 0.55, 0.5]], ['@brasa', [-2.05, 0.85, -1.0], 0, [1.2, 0.07, 0.6]],
  ['Prop_Chimney2', [-2.05, 3.2, -1.5], 0],
  ['Anvil', [0.1, 0.02, 0.35], 0.35], ['Bucket_Metal', [-0.95, 0.02, 0.75], 0], ['Workbench', [1.7, 0.02, -1.45], 0],
  ['WeaponStand', [-0.2, 0.02, -1.5], 0], ['Barrel', [2.45, 0.02, -0.2], 0], ['Crate_Metal', [2.4, 0.02, 1.35], 0.3, 0.8],
  ['Lantern_Wall', [3.0, 2.15, 2.12], 0, 0.8], ['Lantern_Wall', [-3.0, 2.15, 2.12], 0, 0.8],
  ['@viga', [3.0, 2.75, 2.15], 0, [0.12, 0.12, 0.9]], ['@viga', [3.0, 2.45, 2.55], 0, [0.02, 0.3, 0.02]], // o braço da tabuleta
  ['@placa_ferraria', [3.0, 2.47, 2.55], 0, [0.06, 0.72, 0.72]],
];
const ferrariaObra = () => [
  ...ferrariaChao(),
  ...[-2, 0, 2].flatMap((x) => [['Wall_UnevenBrick_Straight', [x, 0, -2], PI, [1, 0.35, 1]], ['Wall_UnevenBrick_Straight', [x, ALICERCE, -2], PI]]),
  ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => ['Prop_Support', [sx * 3, 0, sz * 2], 0]),
  ['@bloco', [-2.05, 0, -1.2], 0, [1.6, 0.5, 1.2]],
];
// a Casa do Comércio da cidade do clã (André 2026-12-21: "acabe com as cidades do jogo todas... o problema é a casa do
// comércio, de repente teremos que fazer uma versão menor dessa casa e colocar em cada cidade de clã"): a mesma casa do
// Rio Claro em ponto menor. Salão de 8 x 12 m de pé-direito alto (6 m, sem andar no meio), térreo de pedra com as duas
// portas em arco abertas na frente, andar de cima de reboco e enxaimel com as janelas altas, telhado de telha, duas torres
// de pedra de 4 x 4 m (três andares) nas pontas da frente, sacada com a placa da casa, estandartes e lanternas. Dentro:
// o balcão do leiloeiro no fundo, o instrutor (resetar build) com o boneco de treino à esquerda, a alquimista com o
// caldeirão à direita e o quadro de contratos da Guilda do lado da porta (shared/dados.js CIDADE.predios.comercio.npcs).
// Nós: cid_comercio (inteiro), cid_comercio_terreo (térreo, chão e móveis), cid_comercio_cima (andar de cima, telhados,
// alto das torres) e cid_comercio_obra (muro baixo, esteios e o assoalho)
function comercioCidade() {
  const base = [], cima = [];
  const P = { p: 'Wall_UnevenBrick_Straight', j: 'Wall_UnevenBrick_Window_Wide_Round', J: 'Wall_UnevenBrick_Window_Thin_Round', a: 'Wall_Plaster_Door_RoundInset',
    g: 'Wall_Plaster_WoodGrid', W: 'Wall_Plaster_Window_Wide_Round' };
  const lado = (L, cx, cz, ry, n, tipos, y = 0) => {
    const ux = Math.cos(ry), uz = -Math.sin(ry), fx = Math.sin(ry) * 0.024, fz = Math.cos(ry) * 0.024;
    for (let i = 0; i < n; i++) {
      const o = -n + 1 + i * 2, x = cx + ux * o, z = cz + uz * o, k = tipos[i] || 'p';
      L.push([P[k], [x, y, z], ry]);
      if (!y && k !== 'a') L.push(['Wall_UnevenBrick_Straight', [x, ALICERCE, z], ry]);
      if (k === 'j' || k === 'W') { L.push([y ? 'Window_Wide_Flat1' : 'Window_Wide_Round1', [x, y, z], ry]); if (!y) L.push(['WindowShutters_Wide_Round_Open', [x + fx, y, z + fz], ry]); }
      if (k === 'J') L.push(['Window_Thin_Round1', [x, y, z], ry]);
    }
  };
  // térreo do salão (8 x 12): a frente com as duas portas em arco, o fundo e os lados (os 2 módulos da frente encostam na torre)
  lado(base, 0, 6, 0, 4, 'paap');
  for (const x of [-1, 1]) base.push(['Wall_Plaster_Door_Round', [x, 0, 5.07], PI]); // a porta vista de dentro (como no Rio Claro)
  for (const sx of [-1, 1]) base.push(['Wall_Plaster_Straight', [sx * 2, 0, 5.5], sx * PI / 2, [0.2, 1, 1]]);
  lado(base, 0, -6, PI, 4, 'pJJp');
  lado(base, 4, 0, PI / 2, 6, 'ppjpjp');
  lado(base, -4, 0, -PI / 2, 6, 'pjpjpp');
  for (const sz of [1, -1]) for (const sx of [1, -1]) base.push(['Corner_Exterior_Brick', [sx * 4, 0, sz * 6], 0]);
  // andar de cima do salão: reboco com enxaimel e as janelas altas que iluminam o salão
  lado(cima, 0, 6, 0, 4, 'WggW', 3);
  lado(cima, 0, -6, PI, 4, 'gWWg', 3);
  lado(cima, 4, 0, PI / 2, 6, 'ggWgWg', 3);
  lado(cima, -4, 0, -PI / 2, 6, 'gWgWgg', 3);
  for (const sz of [1, -1]) for (const sx of [1, -1]) cima.push(['Corner_Exterior_Wood', [sx * 4, 3, sz * 6], 0]);
  // as duas torres (4 x 4 m, três andares) encostadas nos lados da frente, com telhado de torre e estandarte
  for (const sx of [-6, 6]) {
    const s = Math.sign(sx);
    for (const y of [0, 3, 6]) {
      const L = y ? cima : base;
      lado(L, sx, 6, 0, 2, y === 6 ? 'JJ' : y ? 'pJ' : 'pp', y);
      lado(L, sx, 2, PI, 2, y === 6 ? 'JJ' : 'pp', y);
      lado(L, sx + s * 2, 4, s * PI / 2, 2, y ? 'Jp' : 'pp', y);
      if (y === 6) lado(L, sx - s * 2, 4, -s * PI / 2, 2, 'pp', y); // embaixo a parede de dentro é a do salão
      // o canto de dentro da torre (na parede do salão) só no último andar: embaixo ele aparecia como uma faixa de pedra no salão
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (y === 6 || a !== -s) L.push(['Corner_Exterior_Brick', [sx + a * 2, y, 4 + b * 2], 0]);
    }
    cima.push(['Roof_Tower_RoundTiles', [sx, 9, 4], 0], ['Banner_2_Cloth', [sx, 8.4, 6.2], 0, 1.4]);
  }
  // sacada de madeira na frente, com a placa da casa no meio; estandartes e lanternas na fachada
  for (let i = 0; i < 4; i++) cima.push(['Balcony_Simple_Straight', [-3 + i * 2, 3, 5.1], 0]);
  cima.push(['@placa', [0, 3.55, 6.35], 0, [3.6, 0.9, 0.08]]);
  cima.push(['Banner_1_Cloth', [-2.6, 5.7, 6.2], 0], ['Banner_1_Cloth', [2.6, 5.7, 6.2], 0]);
  base.push(['Lantern_Wall', [-2.6, 1.9, 6.1], 0], ['Lantern_Wall', [2.6, 1.9, 6.1], 0]);
  // telhado do salão (8 x 12) com as empenas de pedra, a chaminé e o lustre
  cima.push(['Roof_RoundTiles_8x12', [0, 6, 0], 0], ['Roof_Front_Brick8', [0, 6, 6], 0], ['Roof_Front_Brick8', [0, 6, -6], PI],
    ['Prop_Chimney2', [2.6, 7.6, -4.6], 0], ['Chandelier', [0, 5.4, -0.5], 0, 1.4]);
  // chão de tábua escura no salão e o patamar de pedra com degrau na porta (desce até dentro da terra)
  for (let x = -3; x <= 3; x += 2) for (let z = -5; z <= 5; z += 2) base.push(['Floor_WoodDark', [x, 0.02, z], 0]);
  for (const x of [-1, 1]) base.push(['Floor_UnevenBrick', [x, 0.03, 7], 0]);
  base.push(['@patamar', [0, 0, 7], 0], ['@degrau', [0, 0, 8.4], 0]);
  for (const x of [-1, 1]) base.push(['Floor_UnevenBrick', [x, -0.2, 8.4], 0, [1, 1, 0.4]]);
  // DENTRO, no fundo: o balcão do leiloeiro, moedas e o livro em cima; atrás dele as estantes, o cofre e o estandarte
  base.push(['@balcao', [0, 0, -3.3], 0, [4.4, 1.1, 0.9]], ['Coin_Pile', [-1.2, 1.12, -3.2], 0, 2.0], ['Coin_Pile_2', [1.3, 1.12, -3.3], 0.6, 1.8],
    ['Scroll_1', [0.3, 1.12, -3.2], 0.3, 1.3], ['CandleStick_Triple', [-2.0, 1.12, -3.4], 0], ['CandleStick_Triple', [2.0, 1.12, -3.4], 0]);
  base.push(['Bookcase_2', [-2.2, 0, -5.6], 0], ['Bookcase_2', [2.2, 0, -5.6], 0], ['Chest_Wood', [0, 0, -5.2], 0], ['Coin_Pile', [-0.3, 0.7, -5.2], 0, 2.2],
    ['Banner_1_Cloth', [0, 5.0, -5.75], 0, 1.4]);
  // lado esquerdo: o instrutor (resetar build), com o boneco de treino, o suporte de armas e o livro no tapete vinho
  base.push(['Dummy', [-3.0, 0, 1.4], 0.4], ['WeaponStand', [-3.4, 0, -2.1], PI / 2], ['BookStand', [-2.9, 0, 0.5], 0.9],
    ['Banner_2_Cloth', [-3.85, 2.7, -0.6], PI / 2], ['@tapete_vinho', [-2.5, 0.04, -0.6], 0, [2.0, 1, 3.6]]);
  // lado direito: a alquimista, com o caldeirão, as prateleiras de frascos e a bancada no tapete roxo
  base.push(['Cauldron', [2.9, 0, 1.3], 0], ['Shelf_Small_Bottles', [3.7, 1.2, -0.6], -PI / 2], ['Shelf_Small_Bottles', [3.7, 1.9, -0.6], -PI / 2],
    ['Workbench', [3.3, 0, -2.1], -PI / 2], ['Potion_1', [3.2, 0.9, -2.3], 0], ['Potion_2', [3.4, 0.9, -1.8], 0], ['SmallBottles_1', [3.2, 0.9, -2.6], 0],
    ['Banner_2_Cloth', [3.85, 2.7, 0.4], -PI / 2], ['@tapete_roxo', [2.5, 0.04, -0.6], 0, [2.0, 1, 3.6]]);
  // do lado da porta: o quadro de contratos da Guilda na parede da esquerda; o tapete vermelho da porta até o balcão
  base.push(['@quadro', [-3.72, 0, 3.6], PI / 2, [0.9, 1, 1]], ['Bench', [3.3, 0, 4.0], -PI / 2], ['@tapete_vermelho', [0, 0.04, 1.4], 0, [2.0, 1, 7.4]]);
  // mais leve para o celular (como os sobrados do Rio Claro): canto de pedra vira pilar simples, sem postigo, telhado,
  // grade, janela e enfeites simplificados (montar.mjs: "@leve" e "@meio")
  const leve = (L) => L.filter(([n]) => !n.startsWith('WindowShutters')).map(([n, p, ry, s]) => {
    if (n === 'Corner_Exterior_Brick') n = '@canto_rio';
    else if (n === 'Balcony_Simple_Straight') n = 'Balcony_Cross_Straight@meio';
    else if (/^Roof_(RoundTiles|Tower)/.test(n)) n += '@leve';
    else if (!n.startsWith('@') && !/^(Wall_|Floor_|Roof_Front|Corner_Exterior_Wood|Banner_)/.test(n)) n += '@meio';
    return [n, p, ry, s];
  });
  const b = leve(base), c = leve(cima);
  return { cid_comercio: [...b, ...c], cid_comercio_terreo: b, cid_comercio_cima: c };
}
// a obra da Casa do Comércio: o muro baixo de pedra do salão e das torres (a porta aberta), os esteios e o assoalho
const comercioObra = () => {
  const L = [];
  const muro = (cx, cz, ry, n, porta = []) => { for (let i = 0; i < n; i++) {
    const o = -n + 1 + i * 2, x = cx + Math.cos(ry) * o, z = cz - Math.sin(ry) * o;
    if (!porta.includes(i)) L.push(['Wall_UnevenBrick_Straight', [x, 0, z], ry, [1, 0.35, 1]]);
    L.push(['Wall_UnevenBrick_Straight', [x, ALICERCE, z], ry]);
  } };
  muro(0, 6, 0, 4, [1, 2]); muro(0, -6, PI, 4); muro(4, 0, PI / 2, 6); muro(-4, 0, -PI / 2, 6);
  for (const sx of [-6, 6]) { const s = Math.sign(sx); muro(sx, 6, 0, 2); muro(sx, 2, PI, 2); muro(sx + s * 2, 4, s * PI / 2, 2); }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) L.push(['Prop_Support', [sx * 4, 0, sz * 6], 0]);
  for (let x = -3; x <= 3; x += 2) for (let z = -5; z <= 5; z += 2) L.push(['Floor_WoodDark', [x, 0.02, z], 0]);
  return L;
};
export const CIDADE_PREDIOS = {
  cid_taverna: [...tavernaTerreo(), ...tavernaCima()], cid_taverna_terreo: tavernaTerreo(), cid_taverna_cima: tavernaCima(), cid_taverna_obra: tavernaObra(),
  cid_ferraria: ferraria(), cid_ferraria_obra: ferrariaObra(),
  ...comercioCidade(), cid_comercio_obra: comercioObra(),
  cid_chafariz: [['@chafariz', [0, 0, 0], 0]], // o chafariz da Praça (André 2026-12-21: "o chafariz da praça está feio"; montar.mjs chafariz)
};
// torre de cristal: 4 x 4, três andares de pedra branca, telhado de torre e o cristal flutuando em cima
const torre = () => [
  ...casa(4, 4, { estilo: 'pedra', frente: 'dp', fundo: 'pp', esq: 'pp', dir: 'pp', andares: 3, cima: { frente: 'pJ', fundo: 'Jp', esq: 'pp', dir: 'pp' }, telhado: false }),
  ['Roof_Tower_RoundTiles', [0, 9, 0], 0],
  ['@cristal', [0, 16.4, 0], 0, 1.4], ['@lanterna', [1.15, 2.25, 2.16], 0],
];
// Portão do Mar: dois pilares de 2 x 2 (6 m) e a ponte de pedra por cima da estrada (vão de 6 m), estandartes e cristal
function portao() {
  const L = [];
  for (const sx of [-4, 4]) for (const y of [0, 3]) {
    L.push(['Wall_UnevenBrick_Straight', [sx, y, 1], 0], ['Wall_UnevenBrick_Straight', [sx, y, -1], PI],
      ['Wall_UnevenBrick_Straight', [sx + 1, y, 0], PI / 2], ['Wall_UnevenBrick_Straight', [sx - 1, y, 0], -PI / 2]);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) L.push(['Corner_Exterior_Brick', [sx + a, y, b], 0]);
    if (!y) L.push(['Wall_UnevenBrick_Straight', [sx, ALICERCE, 1], 0], ['Wall_UnevenBrick_Straight', [sx, ALICERCE, -1], PI]);
  }
  for (const x of [-2, 0, 2]) L.push(['Wall_UnevenBrick_Straight', [x, 3, 1], 0], ['Wall_UnevenBrick_Straight', [x, 3, -1], PI], ['Floor_UnevenBrick', [x, 3.02, 0], 0]);
  for (const x of [-4, -2, 0, 2, 4]) L.push(['Floor_UnevenBrick', [x, 6.02, 0], 0]);
  L.push(['Banner_2_Cloth', [-4, 5.7, 1.2], 0], ['Banner_2_Cloth', [4, 5.7, 1.2], 0], ['Banner_2_Cloth', [-4, 5.7, -1.2], PI], ['Banner_2_Cloth', [4, 5.7, -1.2], PI]);
  L.push(['@cristal', [0, 6.1, 0], 0, 1.1], ['@lanterna', [-2.85, 2.4, 1.16], 0], ['@lanterna', [2.85, 2.4, 1.16], 0]);
  return L;
}
// Fonte da Praça das Luzes: bacia de oito lados de pedra branca, espelho d'água e a Chama de Aethra no pedestal
function fonte() {
  const L = [];
  for (let k = 0; k < 8; k++) {
    const a = k * PI / 4, r = 2.414;
    L.push(['Wall_UnevenBrick_Straight', [Math.sin(a) * r, 0, Math.cos(a) * r], a, [1.0, 0.26, 1.0]]);
    L.push(['Prop_ExteriorBorder_Straight1', [Math.sin(a) * 1.95, 0.8, Math.cos(a) * 1.95], a, [1.0, 1.0, 1.0]]);
  }
  for (const [x, z, ry] of [[0, 0.4, 0], [0, -0.4, PI], [0.4, 0, PI / 2], [-0.4, 0, -PI / 2]]) L.push(['Wall_UnevenBrick_Straight', [x, 0, z], ry, [0.4, 0.45, 1.0]]);
  L.push(['Floor_UnevenBrick', [0, 1.41, 0], 0, [0.45, 1, 0.45]]);
  L.push(['@agua', [0, 0.62, 0], 0, [2.25, 1, 2.25]]);
  L.push(['@cristal', [0, 1.45, 0], 0, 1.25], ['@cristal', [0.32, 1.42, 0.2], 0.6, 0.45], ['@cristal', [-0.3, 1.42, -0.22], 2.1, 0.38]);
  return L;
}
// mais leve para o celular (a cidade tem ~20 prédios): sem postigo, janela reta no andar de cima, sacada de grade,
// canto de pedra e telhado simplificados (montar.mjs: peça com "@leve" sai com menos triângulos)
const leve = (L) => L.filter(([n]) => !n.startsWith('WindowShutters')).map(([n, p, ry, s]) => {
  if (/^Roof_(RoundTiles|Tower)/.test(n)) n += '@leve';
  if (n === 'Corner_Exterior_Brick') n = '@canto'; // o canto do kit tem 3 mil triângulos: aqui é um pilar de pedra branca
  if (n === 'Window_Thin_Round1') n = 'Window_Wide_Round1';
  if (n === 'Wall_UnevenBrick_Window_Thin_Round') n = 'Wall_UnevenBrick_Window_Wide_Round';
  if (p[1] >= 3 && n === 'Window_Wide_Round1') n = 'Window_Wide_Flat1';
  if (p[1] >= 3 && n === 'Wall_UnevenBrick_Window_Wide_Round') n = 'Wall_UnevenBrick_Window_Wide_Flat';
  if (n === 'Balcony_Simple_Straight') n = 'Balcony_Cross_Straight';
  return [n, p, ry, s];
});
export const CIDADE_AURORA = {
  aurora_casa: [...casa(4, 6, { estilo: 'pedra', frente: 'Jd', fundo: 'pp', esq: 'pjp', dir: 'pjp', chamine: [1, 3.3, -2.2] }), ...lanternas(4, 6, 1)],
  aurora_sobrado: [...casa(4, 4, { estilo: 'pedra', frente: 'jd', fundo: 'pJ', esq: 'jp', dir: 'pj', andares: 2, cima: { frente: 'jj', fundo: 'pJ', esq: 'Jp', dir: 'pJ' }, chamine: [1, 3.4, -1.2] }), ...lanternas(4, 4, 1)],
  aurora_sobrado2: [...casa(4, 4, { estilo: 'pedra', frente: 'dj', fundo: 'Jp', esq: 'pj', dir: 'jp', andares: 2, cima: { frente: 'jj', fundo: 'Jp', esq: 'pJ', dir: 'Jp' } }), ...sacada(4, 4, [0, 1]), ...lanternas(4, 4, 0)],
  aurora_pousada: [...casa(8, 12, { estilo: 'pedra', frente: 'jdjj', fundo: 'pJJp', esq: 'pjppjp', dir: 'pjppjp', andares: 2, cima: { frente: 'jjjj', fundo: 'pjjp', esq: 'jppjpp', dir: 'ppjppj' }, chamine: [2.5, 3.6, -4] }),
    ...sacada(8, 12, [0, 1, 2, 3]), ...lanternas(8, 12, 1)],
  aurora_templo: [...casa(8, 12, { estilo: 'pedra', frente: 'JddJ', fundo: 'pppp', esq: 'pJppJp', dir: 'pJppJp', andares: 2, cima: { frente: 'pjjp', fundo: 'pppp', esq: 'pjppjp', dir: 'pjppjp' } }),
    ...lanternas(8, 12, 1), ...lanternas(8, 12, 2), ['@cristal', [0, 12.15, 6.3], 0, 1.2]],
  aurora_paco: [...casa(8, 14, { estilo: 'pedra', frente: 'jddj', fundo: 'pppp', esq: 'pjppjpp', dir: 'ppjppjp', andares: 2, cima: { frente: 'jjjj', fundo: 'pjjp', esq: 'pjppjpp', dir: 'ppjppjp' }, chamine: [-2.5, 3.6, -5] }),
    ...sacada(8, 14, [1, 2]), ...lanternas(8, 14, 1), ...lanternas(8, 14, 2), ['Banner_2_Cloth', [-3.2, 5.6, 7.2], 0], ['Banner_2_Cloth', [3.2, 5.6, 7.2], 0], ['@cristal', [0, 12.15, 7.3], 0, 1.3]],
  aurora_torre: torre(),
  aurora_portao: portao(),
  aurora_fonte: fonte(),
  // só para o jogo pegar o material do calçamento (vilas_mundo.gd faz a praça e as ruas com ele)
  aurora_chao: [['Floor_Brick', [0, 0, 0], 0]],
};
for (const k of Object.keys(CIDADE_AURORA)) CIDADE_AURORA[k] = leve(CIDADE_AURORA[k]);

// Vila do Rio Claro, o centro comercial de Aethra (André 2026-11-16: "uma casa grande que a gente pudesse entrar, com
// um balcão e o leiloeiro atrás; nos corredores o NPC de resetar build e a alquimista"; esboço:
// /mnt/project-files/vila-comercio/). A Casa do Comércio grande: nave de 8 x 20 m com dois andares (6 m) e os arcos
// abertos para os dois corredores de 4 x 20 m (3 m), duas torres de pedra de 9 m na frente, sacada e placa. Entra-se a pé
// pelos dois arcos do meio da frente. Porta virada para +z, como as outras casas. Sai em dois modelos: comercio_grande
// (térreo e chão), comercio_grande_dentro (balcão, móveis e tapetes: só aparece de perto e não faz sombra) e
// comercio_grande_cima (andar de cima, galeria, lustres, telhados e o alto das torres): com o herói lá dentro e a câmera
// lá no alto (visão do alto), o de cima some (vilas_mundo.gd), como o telhado da casa do jogador.
// colunas da arcada (z no espaço da casa; shared/vilas.js COMERCIO_GRANDE.pilares usa as mesmas)
const ARCADA = [-10, -6, -2, 2, 6];
// balcões em L dos corredores: x, z de começo e fim da perna comprida, z da perna curta (até a parede), lado (shared/vilas.js usa o mesmo)
function casaDoComercio() {
  const base = [], cima = [], dentro = [];
  const P = { p: 'Wall_UnevenBrick_Straight', j: 'Wall_UnevenBrick_Window_Wide_Round', J: 'Wall_UnevenBrick_Window_Thin_Round', a: 'Wall_Plaster_Door_RoundInset',
    g: 'Wall_Plaster_WoodGrid', W: 'Wall_Plaster_Window_Wide_Round' };
  // um lado: centro (cx, cz), giro ry, n módulos de 2 m, tipos da esquerda para a direita (de fora), altura y
  const lado = (L, cx, cz, ry, n, tipos, y = 0) => {
    const ux = Math.cos(ry), uz = -Math.sin(ry), fx = Math.sin(ry) * 0.024, fz = Math.cos(ry) * 0.024;
    for (let i = 0; i < n; i++) {
      const o = -n + 1 + i * 2, x = cx + ux * o, z = cz + uz * o, k = tipos[i] || 'p';
      L.push([P[k], [x, y, z], ry]);
      if (!y && k !== 'a') L.push(['Wall_UnevenBrick_Straight', [x, ALICERCE, z], ry]);
      if (k === 'j' || k === 'W') { L.push([y ? 'Window_Wide_Flat1' : 'Window_Wide_Round1', [x, y, z], ry]); if (!y) L.push(['WindowShutters_Wide_Round_Open', [x + fx, y, z + fz], ry]); }
      if (k === 'J') L.push(['Window_Thin_Round1', [x, y, z], ry]);
    }
  };
  // térreo: nave (frente com os dois arcos abertos no meio), arcos para os corredores e as paredes de fora
  lado(base, 0, 10, 0, 4, 'paap');
  // a porta vista de dentro (André 2026-12-08: "quando você olha depois de entrar, a porta sai uma coisa"): o arco com
  // recuo (RoundInset) tem as laterais de 1 m em folha fina, que de dentro pareciam abas soltas. Uma parede de reboco
  // com os dois arcos fecha o recuo por dentro (vira um portal grosso, como o de fora) e dois pedaços tampam as frestas
  for (const x of [-1, 1]) base.push(['Wall_Plaster_Door_Round', [x, 0, 9.07], PI]);
  for (const sx of [-1, 1]) base.push(['Wall_Plaster_Straight', [sx * 2, 0, 9.5], sx * PI / 2, [0.2, 1, 1]]);
  lado(base, 0, -10, PI, 4, 'pppp');
  // arcada entre o salão e os corredores (André 2026-11-18: as portinhas de arco deixavam tudo apertado): vãos largos
  // de 4 m entre colunas de pedra, com uma viga de madeira por cima segurando o andar de cima
  for (const sx of [-4, 4]) {
    for (const z of ARCADA) base.push(['@coluna', [sx, 0, z], 0]);
    for (let z = -8; z <= 8; z += 4) base.push(['@viga', [sx, 2.72, z], 0, [0.36, 0.34, 4.0]]);
  }
  for (const sx of [-6, 6]) { lado(base, sx, 10, 0, 2, 'jj'); lado(base, sx, -10, PI, 2, 'pp'); }
  lado(base, 8, 0, PI / 2, 10, 'pjpjppjpjp');
  lado(base, -8, 0, -PI / 2, 10, 'pjpjppjpjp');
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) base.push(['Corner_Exterior_Brick', [sx * 8, 0, sz * 10], 0]);
  for (const sx of [-1, 1]) base.push(['Corner_Exterior_Brick', [sx * 4, 0, 10], 0]);
  // andar de cima da nave: reboco com enxaimel e as janelas altas que iluminam o salão
  lado(cima, 0, 10, 0, 4, 'WggW', 3);
  lado(cima, 0, -10, PI, 4, 'gWWg', 3);
  lado(cima, 4, 0, PI / 2, 10, 'gWgWgWgWgW', 3);
  lado(cima, -4, 0, -PI / 2, 10, 'WgWgWgWgWg', 3);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cima.push(['Corner_Exterior_Wood', [sx * 4, 3, sz * 10], 0]);
  // as duas torres (4 x 4 m, três andares) nas pontas da frente, com telhado de torre e estandarte
  for (const sx of [-10, 10]) {
    const s = Math.sign(sx);
    for (const y of [0, 3, 6]) {
      const L = y ? cima : base;
      lado(L, sx, 10, 0, 2, y === 6 ? 'JJ' : y ? 'pJ' : 'pp', y);
      lado(L, sx, 6, PI, 2, y === 6 ? 'JJ' : 'pp', y);
      lado(L, sx + s * 2, 8, s * PI / 2, 2, y ? 'Jp' : 'pp', y);
      if (y) lado(L, sx - s * 2, 8, -s * PI / 2, 2, 'pp', y);
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) L.push(['Corner_Exterior_Brick', [sx + a * 2, y, 8 + b * 2], 0]);
    }
    cima.push(['Roof_Tower_RoundTiles', [sx, 9, 8], 0], ['Banner_2_Cloth', [sx, 8.4, 10.2], 0, 1.4]);
  }
  // sacada de madeira na frente, com a placa da casa no meio; estandartes e lanternas na fachada
  for (let i = 0; i < 4; i++) cima.push(['Balcony_Simple_Straight', [-3 + i * 2, 3, 9.1], 0]);
  cima.push(['@placa', [0, 3.55, 10.35], 0, [3.6, 0.9, 0.08]]);
  cima.push(['Banner_1_Cloth', [-2.6, 5.7, 10.2], 0], ['Banner_1_Cloth', [2.6, 5.7, 10.2], 0]);
  base.push(['Banner_2_Cloth', [-6, 2.8, 10.2], 0], ['Banner_2_Cloth', [6, 2.8, 10.2], 0], ['Lantern_Wall', [-2.6, 1.9, 10.1], 0], ['Lantern_Wall', [2.6, 1.9, 10.1], 0]);
  // galeria de madeira em volta do salão, na altura do andar de cima, com grade
  for (const sx of [-3, 3]) for (let z = -9; z <= 9; z += 2) cima.push(['Floor_WoodDark', [sx, 3.0, z], 0], ['Balcony_Simple_Straight', [sx - Math.sign(sx) * 1.9, 3.0, z], Math.sign(sx) * PI / 2]);
  // telhados: a nave (8 x 20, duas peças de 8 x 10) e os corredores um pouco para fora e mais estreitos (a beira de
  // dentro não entra no salão)
  cima.push(['Roof_RoundTiles_8x10', [0, 6, 5], 0], ['Roof_RoundTiles_8x10', [0, 6, -5], 0], ['Roof_Front_Brick8', [0, 6, 10], 0], ['Roof_Front_Brick8', [0, 6, -10], PI]);
  for (const sx of [-6.6, 6.6]) {
    const e = [0.82, 1, 1];
    cima.push(['Roof_RoundTiles_4x8', [sx, 3, 6], 0, e], ['Roof_RoundTiles_4x6', [sx, 3, -1], 0, e], ['Roof_RoundTiles_4x6', [sx, 3, -7], 0, e],
      ['Roof_Front_Brick4', [sx, 3, 10], 0, e], ['Roof_Front_Brick4', [sx, 3, -10], PI, e]);
  }
  cima.push(['Prop_Chimney2', [6.6, 4.6, -8], 0], ['Chandelier', [0, 5.6, -2], 0, 1.6], ['Chandelier', [0, 5.6, 5], 0, 1.6]);
  // chão de tábua escura no salão todo e pedra na soleira
  for (let x = -7; x <= 7; x += 2) for (let z = -9; z <= 9; z += 2) base.push(['Floor_WoodDark', [x, 0.02, z], 0]);
  for (const x of [-1, 1]) base.push(['Floor_UnevenBrick', [x, 0.03, 11], 0]);
  // a soleira de pedra ficava solta no ar (André 2026-12-08: "tapete de pedra voando"): a casa assenta no ponto mais
  // alto do terreno e na frente o chão fica ~0,45 m abaixo. Agora é um patamar de pedra maciço que desce até dentro da
  // terra, com um degrau na frente (shared/vilas.js COMERCIO_GRANDE.soleira tem o mesmo chão de andar)
  base.push(['@patamar', [0, 0, 11], 0], ['@degrau', [0, 0, 12.4], 0]);
  for (const x of [-1, 1]) base.push(['Floor_UnevenBrick', [x, -0.2, 12.4], 0, [1, 1, 0.4]]);
  // DENTRO: o balcão do Otávio atravessa a nave no fundo (shared/vilas.js COMERCIO_GRANDE.balcao tem o mesmo tamanho)
  dentro.push(['@balcao', [0, 0, -5.5], 0, [6.4, 1.1, 0.9]]);
  dentro.push(['Coin_Pile', [-1.6, 1.12, -5.4], 0, 2.2], ['Coin_Pile_2', [1.8, 1.12, -5.5], 0.6, 2], ['Scroll_1', [0.4, 1.12, -5.4], 0.3, 1.4],
    ['CandleStick_Triple', [-2.8, 1.12, -5.6], 0], ['CandleStick_Triple', [2.8, 1.12, -5.6], 0]);
  // atrás do Otávio: estantes, cofre com moedas, caixotes e o estandarte da casa
  dentro.push(['Bookcase_2', [-2.2, 0, -9.6], 0], ['Bookcase_2', [2.2, 0, -9.6], 0], ['Chest_Wood', [0, 0, -9.1], 0], ['Coin_Pile', [-0.3, 0.7, -9.1], 0, 2.5],
    ['Chest_Wood', [-3.3, 0, -8.2], PI / 2], ['Crate_Wooden', [3.3, 0, -8.6], 0.2], ['Crate_Wooden', [3.2, 0.93, -8.6], 0.6], ['Banner_1_Cloth', [0, 5.3, -9.75], 0, 1.6]);
  // corredor oeste: a Mestra Iara (resetar build), com bonecos de treino, armas e o livro
  // 2026-11-18: cada NPC dos corredores atende atrás de um balcão lateral, virado para o salão (vão largo da arcada)
  dentro.push(['Dummy', [-6.2, 0, -7.5], 0.3], ['Dummy', [-7.2, 0, -6.0], -0.2], ['WeaponStand', [-7.4, 0, -2.4], PI / 2], ['BookStand', [-7.0, 0, -1.0], 0.6],
    ['Banner_2_Cloth', [-7.85, 2.7, -4.5], PI / 2], ['@tapete_vinho', [-6, 0.04, -4.5], 0, [2.8, 1, 4.2]]);
  // corredor leste: a Mirela (alquimia), com o caldeirão, estantes de frascos e a bancada
  dentro.push(['Cauldron', [6, 0, -6.5], 0], ['Shelf_Small_Bottles', [7.7, 1.2, -5.0], -PI / 2], ['Shelf_Small_Bottles', [7.7, 1.9, -5.0], -PI / 2], ['Shelf_Small_Bottles', [7.7, 1.2, -7.6], -PI / 2],
    ['Workbench', [7.2, 0, -3.2], -PI / 2], ['Potion_1', [7.1, 0.9, -3.4], 0], ['Potion_2', [7.3, 0.9, -2.9], 0], ['SmallBottles_1', [7.1, 0.9, -3.8], 0],
    ['Potion_1', [5.2, 1.12, -4.6], 0], ['SmallBottles_1', [5.25, 1.12, -3.4], 0],
    ['CandleStick_Stand', [5.4, 0, -9.3], 0], ['Banner_2_Cloth', [7.85, 2.7, -6], -PI / 2], ['@tapete_roxo', [6, 0.04, -5], 0, [2.8, 1, 4.6]]);
  // o salão: tapete vermelho da entrada até o balcão, bancos e mercadoria nos corredores da frente
  dentro.push(['@tapete_vermelho', [0, 0.04, 2.5], 0, [2.6, 1, 14]]);
  // Guilda dos Aventureiros (2026-11-18, provisório até o OK do André): balcão, a Brenda atrás e o quadro de contratos
  // na parede de fora; os bancos de espera foram para as pontas do corredor
  dentro.push(['@quadro', [-7.72, 0, 5], PI / 2, [0.9, 1, 1]], ['Scroll_1', [-5.2, 1.12, 4.0], 0.3, 1.4],
    ['Banner_2_Cloth', [-7.85, 2.9, 1.6], PI / 2]);
  // balcões contínuos em L (André 2026-11-18): um em cada corredor, com os NPCs atrás (BALCOES_L, em pedaços de 2,5 m
  // para a textura não esticar)
  for (const [x, z0, z1, zc, sx] of BALCOES_L) {
    const n = Math.round((z1 - z0) / 2.5);
    for (let i = 0; i < n; i++) dentro.push(['@balcao', [x, 0, z0 + (i + 0.5) * (z1 - z0) / n], PI / 2, [(z1 - z0) / n, 1.1, 0.8]]);
    dentro.push(['@balcao', [x + sx * 1.3, 0, zc], 0, [1.8, 1.1, 0.8]]);
  }
  // a emenda: o balcão do Otávio atravessa a arcada até os balcões dos corredores (mesma altura e fundo do dele)
  { const { z, x0, x1 } = BALCAO_EMENDA; for (const sx of [-1, 1]) dentro.push(['@balcao', [sx * (x0 + x1) / 2, 0, z], 0, [x1 - x0, 1.1, 0.9]]); }
  dentro.push(['Bench', [-7.2, 0, 7.8], PI / 2], ['Bench', [-5.6, 0, 8.8], 0], ['Barrel', [7.2, 0, 8.8], 0], ['Barrel_Apples', [6.4, 0, 9], 0], ['FarmCrate_Apple', [7.3, 0, 6.6], 1.2],
    ['Crate_Wooden', [7.2, 0, 3.4], 0.3], ['Chest_Wood', [6.0, 0, 1.2], 0.1]);
  return { comercio_grande: base, comercio_grande_cima: cima, comercio_grande_dentro: dentro };
}
// sobrados de enfeite (dois andares, sacada): ninguém mora, só deixam a rua com cara de cidade
// mais leve para o celular (a vila tem ~15 prédios e o salão grande): canto de pedra vira pilar simples, sem postigo,
// telhado, janela, grade e enfeites simplificados (montar.mjs: "@leve" e "@meio" saem com menos triângulos)
const leveRio = (L) => L.filter(([n]) => !n.startsWith('WindowShutters')).map(([n, p, ry, s]) => {
  if (n === 'Corner_Exterior_Brick') n = '@canto_rio';
  else if (n === 'Balcony_Simple_Straight') n = 'Balcony_Cross_Straight@meio';
  else if (/^Roof_(RoundTiles|Tower)/.test(n)) n += '@leve';
  else if (!n.startsWith('@') && !/^(Wall_|Floor_|Roof_Front|Corner_Exterior_Wood|Banner_)/.test(n)) n += '@meio';
  return [n, p, ry, s];
});
export const RIO_CLARO = {
  ...casaDoComercio(),
  sobrado_4x6: [...casa(4, 6, { frente: 'jd', fundo: 'pp', esq: 'jgj', dir: 'jgj', andares: 2, cima: { frente: 'jj', fundo: 'gg', esq: 'jgj', dir: 'jgj' }, chamine: [-1, 3.3, -2.2] }), ...sacada(4, 6, [0, 1])],
  sobrado_6x6: [...casa(6, 6, { estilo: 'pedra', frente: 'jdj', fundo: 'pJp', esq: 'jpj', dir: 'jpj', andares: 2, cima: { frente: 'jjj', fundo: 'pjp', esq: 'jpj', dir: 'jpj' }, chamine: [1.8, 3.6, -1.6] }), ...sacada(6, 6, [1])],
  sobrado_4x4: casa(4, 4, { frente: 'dj', fundo: 'pJ', esq: 'jp', dir: 'pj', andares: 2, cima: { frente: 'gj', fundo: 'Jg', esq: 'gj', dir: 'jg' } }),
  // bancas da Rua do Mercado com a mercadoria (os vendedores são NPCs de enfeite: shared/dados.js)
  banca_frutas: [['Stall_Empty', [0, 0, 0], 0], ['FarmCrate_Apple', [-0.4, 0.98, 0.15], 0.3], ['Barrel_Apples', [0.9, 0, 0.9], 0]],
  banca_tecidos: [['Stall_Cart_Empty', [0, 0, 0], 0], ['Bag', [-0.4, 0.98, 0.15], 0.3], ['Bag', [0.9, 0, 0.9], 0]],
  banca_peixe: [['Stall_Empty', [0, 0, 0], 0], ['Bucket_Wooden_1', [-0.4, 0.98, 0.15], 0.3], ['Barrel', [0.9, 0, 0.9], 0]],
  banca_ceramica: [['Stall_Cart_Empty', [0, 0, 0], 0], ['Vase_2', [-0.4, 0.98, 0.15], 0.3], ['Pot_1', [0.9, 0, 0.9], 0]],
  banca_temperos: [['Stall_Empty', [0, 0, 0], 0], ['FarmCrate_Carrot', [-0.4, 0.98, 0.15], 0.3], ['Bag', [0.9, 0, 0.9], 0]],
  // carroça de carga parada (o cavalo é o modelo animado res://animais/cavalo.glb, posto pelo jogo na frente dela)
  carroca_carga: [['Prop_Wagon', [0, 0, 0], 0], ['Crate_Wooden', [-0.1, 0.62, -2.75], 0.3], ['Barrel', [0.3, 0.62, -2.05], 0]], // a carga em cima da caçamba
  // poste de lanterna e a pilha de carga do pátio das caravanas
  poste: [['Corner_Exterior_Wood', [0, 0, 0], 0], ['Lantern_Wall', [0, 2.4, 0.18], 0]],
  // lampião de rua (André 2026-11-17: "postes luminários bonitinhos" para a cidade à noite), todo feito no montar.mjs
  lampiao: [['@lampiao', [0, 0, 0], 0]],
  carga: [['Crate_Wooden', [0, 0, 0], 0], ['Crate_Wooden', [1, 0, 0.2], 0.4], ['Crate_Wooden', [0.5, 0.93, 0.1], 0.2], ['Barrel', [-1.2, 0, 0.6], 0], ['Barrel', [-1.4, 0, -0.4], 0]],
  // só para o jogo pegar o material da calçada de pedra (vilas_mundo.gd faz a praça e a Rua do Mercado com ele)
  rio_chao: [['Floor_Brick', [0, 0, 0], 0]],
};
for (const k of Object.keys(RIO_CLARO)) RIO_CLARO[k] = leveRio(RIO_CLARO[k]);

// Lojas no lugar das barraquinhas (André 2026-11-27: "as lojas das cidades n serem mais barraquinhas... os mercadores
// tb... algo mais imponente"). Mesmo lugar e mesmo jeito de virar (frente +z, o vendedor em z = -1,1), só o modelo muda.
// O jogo troca o modelo pelo nome (vilas_mundo.gd TROCA_LOJA); a banca antiga continua no vilas.glb.
// Modelo 1, loja_venda: a venda da comerciante de cada vila. Sobrado estreito de 3,6 x 2,4 m, loja aberta embaixo com
// balcão, toldo de madeira, prateleiras e mercadoria; o andar de cima avança 0,4 m sobre a rua com mãos-francesas,
// janelas, telhado de telha e a tabuleta da loja (bolsa e moedas, sem letra: vale nas duas línguas).
function lojaVenda() {
  const W = 3.6, D = 2.4, s = W / 4; // dois módulos de 2 m encolhidos para 1,8 m
  const L = [];
  const parede = (n, x, y, z, ry, w = s) => L.push([n, [x, y, z], ry, [w, 1, 1]]);
  // térreo: fundo de enxaimel, lados de reboco (janela num deles), a frente aberta
  for (const x of [-W / 4, W / 4]) { parede('Wall_Plaster_WoodGrid', x, 0, -D, PI); parede('Wall_UnevenBrick_Straight', x, ALICERCE, -D, PI); }
  parede('Wall_Plaster_Window_Wide_Round', -W / 2, 0, -D / 2, -PI / 2, D / 2); parede('Wall_Plaster_Straight', W / 2, 0, -D / 2, PI / 2, D / 2);
  for (const sx of [-1, 1]) { parede('Wall_UnevenBrick_Straight', sx * W / 2, ALICERCE, -D / 2, sx * PI / 2, D / 2); L.push(['Wall_UnevenBrick_Straight', [sx * W / 2 - sx * 0.1, ALICERCE, 0.05], 0, [0.12, 1, 1]]); }
  L.push(['Wall_UnevenBrick_Straight', [0, ALICERCE - 0.05, 0.05], 0, [W / 2, 1, 1]]); // a soleira da frente (morro)
  for (const [sx, z] of [[-1, 0], [1, 0], [-1, -D], [1, -D]]) L.push(['Corner_ExteriorWide_Wood', [sx * W / 2, 0, z], 0]);
  for (const x of [-W / 4, W / 4]) for (const z of [-D / 4, -3 * D / 4]) L.push(['Floor_WoodDark', [x, 0.03, z], 0, [s, 1, D / 4]]);
  // andar de cima, avançado 0,4 m
  const F = 0.4, y = 3, D2 = D + F;
  parede('Wall_Plaster_Window_Wide_Round', -W / 4, y, F, 0); parede('Wall_Plaster_Window_Wide_Round', W / 4, y, F, 0);
  L.push(['Window_Wide_Round1', [-W / 4, y, F], 0, [s, 1, 1]], ['Window_Wide_Round1', [W / 4, y, F], 0, [s, 1, 1]]);
  L.push(['WindowShutters_Wide_Round_Open', [-W / 4, y, F + 0.02], 0, [s, 1, 1]], ['WindowShutters_Wide_Round_Open', [W / 4, y, F + 0.02], 0, [s, 1, 1]]);
  parede('Wall_Plaster_WoodGrid', -W / 4, y, -D, PI); parede('Wall_Plaster_Window_Wide_Round', W / 4, y, -D, PI);
  parede('Wall_Plaster_WoodGrid', -W / 2, y, F - D2 / 2, -PI / 2, D2 / 2); parede('Wall_Plaster_WoodGrid', W / 2, y, F - D2 / 2, PI / 2, D2 / 2);
  for (const [sx, z] of [[-1, F], [1, F], [-1, -D], [1, -D]]) L.push(['Corner_ExteriorWide_Wood', [sx * W / 2, y, z], 0]);
  for (const x of [-W / 4, W / 4]) for (const z of [F - D2 / 4, F - 3 * D2 / 4]) L.push(['Floor_WoodDark', [x, y + 0.01, z], 0, [s, 1, D2 / 4]]);
  for (const sx of [-1, 1]) L.push(['Roof_Support2', [sx * (W / 2 - 0.05), y, 0], 0, [1, 1, 0.6]]); // mãos-francesas da sacada
  L.push(['@viga', [0, y - 0.14, F - 0.06], 0, [W + 0.1, 0.16, 0.16]]);
  // telhado com as empenas para a rua e para o fundo
  L.push(['Roof_RoundTiles_4x4', [0, 6, F - D2 / 2], 0, [s, 1, D2 / 4]]);
  L.push(['Roof_Front_Brick4', [0, 6, F], 0, [s, 1, 1]], ['Roof_Front_Brick4', [0, 6, -D], PI, [s, 1, 1]]);
  L.push(['Prop_Chimney', [1.0, 5.6, -1.6], 0]);
  // a loja: balcão, toldo, prateleiras, mercadoria, lanternas e a placa
  L.push(['@balcao', [0, 0, 0.05], 0, [3.0, 1.0, 0.55]]);
  // toldo alto e curto (André 2026-11-27: o de 1,95 m tapava o nome e o rosto da vendedora): embaixo do andar de cima
  L.push(['Roof_Wooden_2x1', [-W / 4, 2.55, 0.4], 0, [s, 0.3, 0.45]], ['Roof_Wooden_2x1', [W / 4, 2.55, 0.4], 0, [s, 0.3, 0.45]]);
  L.push(['Shelf_Simple', [-0.85, 1.55, -D + 0.05], 0], ['Shelf_Simple', [0.85, 1.55, -D + 0.05], 0], ['Shelf_Small_Bottles', [-0.85, 1.05, -D + 0.05], 0], ['Shelf_Small_Bottles', [0.85, 1.05, -D + 0.05], 0]);
  L.push(['FarmCrate_Apple', [-1.05, 0.99, 0.05], 0.15, 0.8], ['Bag', [-0.25, 0.99, 0.08], 0.5], ['Potion_1', [0.35, 0.99, 0.12], 0], ['Potion_2', [0.55, 0.99, 0.02], 0.4], ['Coin_Pile', [1.05, 0.99, 0.05], 0.3]);
  L.push(['Barrel', [-1.35, 0, -1.9], 0], ['Crate_Wooden', [1.25, 0, -1.85], 0.2, 0.8]);
  L.push(['Barrel_Apples', [-W / 2 - 0.55, 0, 0.55], 0], ['FarmCrate_Carrot', [-W / 2 - 0.5, 0, -0.5], 0.4, 0.9], ['Bag', [-W / 2 - 0.45, 0, 0.0], 1.2]);
  L.push(['Lantern_Wall', [-W / 2 + 0.05, 2.05, 0.15], 0, 0.8], ['Lantern_Wall', [W / 2 - 0.05, 2.05, 0.15], 0, 0.8]);
  L.push(['@placa_loja', [0, 3.95, F + 0.1], 0, [W - 0.1, 1.1, 0.08]]); // a tabuleta comprida na frente do andar de cima
  return L;
}
// Modelo 2, banca_mercado: a barraca do mercador vira uma loja pequena de telhado de telha: quatro esteios grossos,
// fundo e lados de enxaimel até o meio, viga com estandarte, balcão com a mercadoria de cada um e a lanterna.
function bancaMercado(merc) {
  const W = 3.2, D = 2.4, z0 = -1.8; // da frente (z0 + D = 0,6) até o fundo
  const L = [];
  for (const [x, z] of [[-W / 2, z0 + D], [W / 2, z0 + D], [-W / 2, z0], [W / 2, z0]]) L.push(['Corner_ExteriorWide_Wood', [x, 0, z], 0]);
  L.push(['Wall_Plaster_WoodGrid', [-W / 4, 0, z0], PI, [W / 4, 1, 1]], ['Wall_Plaster_WoodGrid', [W / 4, 0, z0], PI, [W / 4, 1, 1]]);
  for (const sx of [-1, 1]) L.push(['Wall_Plaster_WoodGrid', [sx * W / 2, 0, z0 + D / 2], sx * PI / 2, [D / 2, 0.42, 1]]);
  for (const x of [-W / 4, W / 4]) L.push(['Wall_UnevenBrick_Straight', [x, ALICERCE, z0], PI, [W / 4, 1, 1]]);
  L.push(['@viga', [0, 2.75, z0 + D], 0, [W + 0.2, 0.22, 0.22]], ['@viga', [0, 2.75, z0], 0, [W + 0.2, 0.22, 0.22]]);
  for (const sx of [-1, 1]) L.push(['@viga', [sx * W / 2, 2.75, z0 + D / 2], 0, [0.22, 0.22, D + 0.2]]);
  L.push(['Roof_2x4_RoundTile', [0, 2.95, z0 + D / 2], PI / 2, [1.0, 0.8, 1.0]]);
  L.push(['@balcao', [0, 0, z0 + D - 0.25], 0, [W - 0.5, 0.95, 0.6]]);
  // estandartes curtos nos cantos (André 2026-11-27: nada na frente do nome e do rosto do vendedor)
  L.push(['Banner_1_Cloth', [-W / 2 + 0.35, 2.65, z0 + D + 0.14], 0, [0.6, 0.28, 1]], ['Banner_1_Cloth', [W / 2 - 0.35, 2.65, z0 + D + 0.14], 0, [0.6, 0.28, 1]]);
  L.push(['Lantern_Wall', [W / 2 + 0.06, 2.0, z0 + D], PI / 2, 0.75]);
  L.push(['Shelf_Simple', [0, 1.6, z0 + 0.05], 0, [1.6, 1, 1]]);
  L.push(...merc);
  return L;
}
const yb = 0.95; // tampo do balcão da banca
export const LOJAS = {
  loja_venda: lojaVenda(),
  mercado_frutas: bancaMercado([['FarmCrate_Apple', [-0.6, yb, 0.4], 0.2], ['FarmCrate_Carrot', [0.5, yb, 0.4], -0.2], ['Barrel_Apples', [1.15, 0, -1.3], 0], ['Barrel_Apples', [-1.15, 0, -1.3], 0], ['Barrel_Apples', [W0(), 0, 0.9], 0]]),
  mercado_tecidos: bancaMercado([['Bag', [-0.6, yb, 0.4], 0.3], ['Rope_1', [0.5, yb, 0.4], 0], ['Banner_2_Cloth', [-0.6, 2.6, -1.6], 0, [1, 0.5, 1]], ['Banner_2_Cloth', [0.6, 2.6, -1.6], 0, [1, 0.5, 1]], ['Bag', [W0(), 0, 0.9], 1]]),
  mercado_peixe: bancaMercado([['Bucket_Wooden_1', [-0.6, yb, 0.4], 0.3], ['Bucket_Wooden_1', [0.4, yb, 0.4], 1], ['Barrel', [1.15, 0, -1.3], 0], ['Barrel', [W0(), 0, 0.9], 0]]),
  mercado_ceramica: bancaMercado([['Vase_2', [-0.6, yb, 0.4], 0.3], ['Pot_1', [0.1, yb, 0.4], 0], ['Vase_4', [0.6, yb, 0.35], 0], ['Pot_1', [W0(), 0, 0.9], 0], ['Vase_2', [1.15, 0, -1.3], 0]]),
  mercado_temperos: bancaMercado([['FarmCrate_Carrot', [-0.6, yb, 0.4], 0.3], ['Pouch_Large', [0.5, yb, 0.4], 0], ['Bag', [1.15, 0, -1.3], 0], ['Bag', [W0(), 0, 0.9], 1]]),
};
function W0() { return 2.05; } // do lado de fora, na frente do esteio da direita
// leve: telhado "@leve" e todo enfeite "@loja" (montar.mjs: ~160 triângulos cada), sem postigo
for (const k of Object.keys(LOJAS)) LOJAS[k] = leveRio(LOJAS[k]).map(([n, p, ry, s]) => [n.replace('@meio', '@loja'), p, ry, s]);
// a Vendinha da cidade do clã (André 2026-12-19: "um vendedor de sementes... tipo uma vendinha"): a venda das vilas
// (loja_venda, 3,6 x 2,4 m) com o meio no centro do prédio (z + 1,2) e mais mercadoria do lado de fora: sacos de semente,
// caixas de cenoura e de maçã. O vendedor fica atrás do balcão (CIDADE.predios.venda.npc). A obra: os esteios, o assoalho
// e o muro baixo do fundo
CIDADE_PREDIOS.cid_venda = [...LOJAS.loja_venda, ['Bag', [W0() + 0.15, 0, -0.55], 0.4], ['Bag', [W0() + 0.45, 0, -0.2], 1.6], ['FarmCrate_Apple', [W0() + 0.3, 0, 0.45], 0.1, 0.9]]
  .map(([n, p, ry, e]) => [n, [p[0], p[1], p[2] + 1.2], ry, e]);
CIDADE_PREDIOS.cid_venda_obra = [
  ...[[-1.8, 1.2], [1.8, 1.2], [-1.8, -1.2], [1.8, -1.2]].map(([x, z]) => ['Prop_Support', [x, 0, z], 0]),
  ...[-0.9, 0.9].flatMap((x) => [-0.6, 0.6].map((z) => ['Floor_WoodDark', [x, 0.03, z], 0, [0.9, 1, 0.6]])),
  ['Wall_Plaster_WoodGrid', [-0.9, 0, -1.2], PI, [0.9, 0.35, 1]], ['Wall_Plaster_WoodGrid', [0.9, 0, -1.2], PI, [0.9, 0.35, 1]],
  ['Wall_UnevenBrick_Straight', [0, ALICERCE, -1.2], PI, [1.8, 1, 1]],
];

// ---------- Vila inicial rústica (André 2026-12-24: "parece uma cidade super desenvolvida, pequenininha... tá
// artificial. De repente, casas de palha"; a vendinha "uma coisa rústica trabalhadinha... de uma vila", nunca "uma mesa
// com telhado") ----------
// Casas de reboco e enxaimel com telhado de sapê grosso (montar.mjs palha: a palha é feita lá, sem asset de fora), a
// empena de reboco e a viga de madeira na beira; um salão comprido de palha; a venda de palha com varanda; fardo de
// feno, canteiro de flor e a cerejeira da praça (o modelo do cenário, cenario3d/arv_cerejeira.glb, CC0).
export const PALHA = { inclina: 1.05, grosso: 0.32, beiral: 0.55 }; // altura por metro de meia largura, grossura e beiral (m)
// floreira embaixo de cada janela da frente (caixinha de madeira com a moita de flor pequena)
function floreiras(W, D, frente) {
  const L = [];
  for (let i = 0; i < (frente || '').length; i++) if (frente[i] === 'j') {
    const x = -W / 2 + 1 + i * 2;
    L.push(['@viga', [x, 0.86, D / 2 + 0.16], 0, [1.1, 0.2, 0.26]], ['#arbusto_flor', [x - 0.25, 1.02, D / 2 + 0.16], 0.5, 0.26], ['#arbusto_flor', [x + 0.25, 1.02, D / 2 + 0.16], 2.1, 0.24]);
  }
  return L;
}
function casaPalha(W, D, lados, extra = []) {
  const L = [...casa(W, D, { ...lados, telhado: false }), ...floreiras(W, D, lados.frente)];
  L.push([`@palha:${W}:${D}:${PALHA.beiral}`, [0, 0, 0], 0]);
  for (const s of [1, -1]) {
    L.push([`@empena:${W}`, [0, 3, s * D / 2 + s * 0.06], s > 0 ? 0 : PI]);
    L.push(['@viga', [0, 2.86, s * (D / 2 + 0.08)], 0, [W + 0.35, 0.18, 0.16]]); // a viga da beira (frente e fundo)
    L.push(['@viga', [0, 3, s * (D / 2 + 0.08)], 0, [0.16, W / 2 * PALHA.inclina - 0.1, 0.12]]); // o pau do meio da empena (a viga cresce de y para cima)
  }
  return [...L, ...extra];
}
// a venda rústica: o mesmo lugar da loja_venda (3,6 x 2,4 m, frente em z = 0, o vendedor em z = -1,05 atrás do balcão),
// térreo só: fundo e lados de enxaimel, a frente aberta com o balcão cheio, o sapê avança 1,4 m na frente e vira a
// varanda (dois esteios; o lugar da loja_venda, sem mudar: LOJA_SOLIDOS.banca e o vendedor servem igual), prateleiras no fundo, mercadoria na porta, a tabuleta pendurada na empena e flor do lado
function vendaRustica() {
  const W = 3.6, D = 2.4, s = W / 4, L = [];
  const parede = (n, x, y, z, ry, w = s, h = 1) => L.push([n, [x, y, z], ry, [w, h, 1]]);
  for (const x of [-W / 4, W / 4]) { parede('Wall_Plaster_WoodGrid', x, 0, -D, PI); parede('Wall_UnevenBrick_Straight', x, ALICERCE, -D, PI); }
  parede('Wall_Plaster_Window_Wide_Round', -W / 2, 0, -D / 2, -PI / 2, D / 2); parede('Wall_Plaster_WoodGrid', W / 2, 0, -D / 2, PI / 2, D / 2);
  L.push(['Window_Wide_Round1', [-W / 2, 0, -D / 2], -PI / 2, [D / 2, 1, 1]], ['WindowShutters_Wide_Round_Open', [-W / 2 - 0.03, 0, -D / 2], -PI / 2, [D / 2, 1, 1]]);
  for (const sx of [-1, 1]) parede('Wall_UnevenBrick_Straight', sx * W / 2, ALICERCE, -D / 2, sx * PI / 2, D / 2);
  L.push(['Wall_UnevenBrick_Straight', [0, ALICERCE - 0.05, 0.05], 0, [W / 2, 1, 1]]); // a soleira da frente (morro)
  for (const [sx, z] of [[-1, 0], [1, 0], [-1, -D], [1, -D]]) L.push(['Corner_ExteriorWide_Wood', [sx * W / 2, 0, z], 0]);
  for (const x of [-W / 4, W / 4]) for (const z of [-D / 4, -3 * D / 4]) L.push(['Floor_WoodDark', [x, 0.03, z], 0, [s, 1, D / 4]]);
  // a frente: a verga de madeira em cima da abertura e o reboco até o sapê
  L.push(['@viga', [0, 2.3, 0.02], 0, [W + 0.1, 0.2, 0.2]]);
  for (const x of [-W / 4, W / 4]) parede('Wall_Plaster_Straight', x, 2.4, 0, 0, s, 0.2);
  // o sapê (frente 1,4 m: a varanda), a empena e os esteios da varanda
  L.push([`@palha:${W}:${D}:1.4`, [0, 0, -D / 2], 0]);
  L.push([`@empena:${W}`, [0, 3, 0.06], 0], [`@empena:${W}`, [0, 3, -D - 0.06], PI]);
  L.push(['@viga', [0, 2.86, 0.08], 0, [W + 0.35, 0.18, 0.16]], ['@viga', [0, 2.86, -D - 0.08], 0, [W + 0.35, 0.18, 0.16]]);
  for (const sx of [-1, 1]) L.push(['Corner_Exterior_Wood', [sx * (W / 2 + 0.15), 0, 1.0], 0, [1, 0.9, 1]]);
  L.push(['@viga', [0, 2.62, 1.0], 0, [W + 0.6, 0.16, 0.16]]); // a travessa dos esteios, embaixo do sapê
  // o balcão cheio, as prateleiras do fundo e o que fica na porta
  L.push(['@balcao', [0, 0, 0.05], 0, [3.0, 1.0, 0.55]]);
  L.push(['Shelf_Simple', [-0.85, 1.55, -D + 0.05], 0], ['Shelf_Simple', [0.85, 1.55, -D + 0.05], 0], ['Shelf_Small_Bottles', [-0.85, 1.05, -D + 0.05], 0], ['Shelf_Small_Bottles', [0.85, 1.05, -D + 0.05], 0]);
  L.push(['FarmCrate_Apple', [-1.05, 0.99, 0.05], 0.15, 0.8], ['Bag', [-0.25, 0.99, 0.08], 0.5], ['Potion_1', [0.35, 0.99, 0.12], 0], ['Potion_2', [0.55, 0.99, 0.02], 0.4], ['Coin_Pile', [1.05, 0.99, 0.05], 0.3]);
  L.push(['Barrel', [-1.35, 0, -1.9], 0], ['Crate_Wooden', [1.25, 0, -1.85], 0.2, 0.8]);
  L.push(['Barrel_Apples', [-W / 2 - 0.55, 0, 0.55], 0], ['FarmCrate_Carrot', [-W / 2 - 0.5, 0, -0.5], 0.4, 0.9], ['Bag', [-W / 2 - 0.45, 0, 0.0], 1.2]);
  L.push(['Bag', [W / 2 + 0.5, 0, 0.6], 0.4], ['Bag', [W / 2 + 0.75, 0, 0.25], 1.6], ['FarmCrate_Apple', [W / 2 + 0.55, 0, -0.35], 0.1, 0.9]);
  L.push(['Lantern_Wall', [-W / 2 - 0.15, 2.1, 1.12], 0, 0.8], ['Lantern_Wall', [W / 2 + 0.15, 2.1, 1.12], 0, 0.8]);
  L.push(['@placa_loja', [0, 2.58, 1.06], 0, [1.6, 0.42, 0.06]]); // a tabuleta pendurada na travessa da varanda
  L.push(['#arbusto_flor', [W / 2 + 0.7, 0, -1.6], 0.6, 0.55], ['Prop_Vine2', [W / 2 + 0.02, 0, -1.4], PI / 2, 0.8]);
  // leve como as lojas (montar.mjs "@loja": enfeite com menos triângulos), sem postigo
  return L.filter(([n]) => !n.startsWith('WindowShutters')).map(([n, p, ry, e]) => [/^(@|#|Wall_|Floor_|Corner_)/.test(n) ? n : n + '@loja', p, ry, e]);
}
// a venda de barraca (André 2026-12-24, foto de referência: "um toldo com... as mercadorias do lado, uma carrocinha do
// outro, uma loja parecendo uma loja improvisada, mas que fosse grandezinha já... ela não tem estrutura"): o lugar da
// loja_venda (balcão em z = 0, o vendedor em z = -1,05), quatro esteios, toldo de pano caído para a frente com a
// barra, balcão comprido cheio, caixotes e prateleira atrás, barris, sacos e caixas de um lado, a carrocinha do outro
function vendaBarraca() {
  const L = [], X = 2.9; // meia largura entre os esteios (3ª rodada, André 2026-12-24: a venda maior)
  for (const [x, z, h] of [[-X, 0.95, 2.45], [X, 0.95, 2.45], [-X, -2.05, 2.95], [X, -2.05, 2.95]]) L.push(['@viga', [x, 0, z], 0, [0.15, h, 0.15]]);
  L.push(['@viga', [0, 2.38, 0.95], 0, [2 * X + 0.2, 0.1, 0.1]], ['@viga', [0, 2.88, -2.05], 0, [2 * X + 0.2, 0.1, 0.1]]);
  L.push([`@toldo:${2 * X + 0.6}`, [0, 0, 0], 0]);
  L.push(['@balcao', [0, 0, 0.05], 0, [5.0, 1.0, 0.6]]);
  L.push(['FarmCrate_Apple', [-2.1, 0.99, 0.05], 0.15, 0.8], ['FarmCrate_Carrot', [-1.35, 0.99, 0.1], -0.2, 0.8], ['Bag', [-0.6, 0.99, 0.08], 0.5],
    ['Pot_1', [0.0, 0.99, 0.1], 0], ['Vase_2', [0.45, 0.99, 0.0], 0.4, 0.8], ['Bucket_Wooden_1', [0.95, 0.99, 0.05], 0.2, 0.8], ['Potion_1', [1.45, 0.99, 0.12], 0],
    ['Bag', [1.85, 0.99, 0.0], 2.0, 0.8], ['Coin_Pile', [2.25, 0.99, 0.05], 0.3]);
  L.push(['Crate_Wooden', [-2.0, 0, -1.85], 0.2, 0.85], ['Crate_Wooden', [-2.0, 0.85, -1.85], -0.1, 0.7], ['Shelf_Simple', [0.0, 1.2, -2.0], 0], ['Shelf_Small_Bottles', [0.0, 0.7, -2.0], 0],
    ['Shelf_Simple', [-1.0, 1.2, -2.0], 0], ['Barrel', [1.6, 0, -1.85], 0], ['Barrel_Apples', [2.35, 0, -1.6], 0.4]);
  // um lado: barris, sacos e caixas no chão; o outro: a carrocinha cheia
  L.push(['Barrel_Apples', [-3.7, 0, 0.6], 0], ['Barrel', [-3.9, 0, -0.4], 0.5], ['Bag', [-3.35, 0, 1.45], 1.1], ['Bag', [-3.9, 0, 1.35], 0.3],
    ['FarmCrate_Carrot', [-4.0, 0, -1.4], 0.3, 0.9], ['FarmCrate_Apple', [-3.55, 0, -1.25], -0.2, 0.9], ['FarmCrate_Empty', [-3.8, 0.5, -1.3], 0.1, 0.8]);
  L.push(['Stall_Cart_Empty', [4.4, 0, -0.3], PI / 2 + 0.35], ['FarmCrate_Apple', [4.35, 0.72, -0.5], 0.4, 0.8], ['Bag', [4.5, 0.72, 0.25], 1.0, 0.9], ['Barrel', [3.6, 0, 1.35], 0]);
  L.push(['@lanterna', [-X, 2.1, 1.08], 0], ['@placa_loja', [X, 2.15, 1.05], 0, [0.75, 0.42, 0.06]]);
  return L.filter(([n]) => !n.startsWith('WindowShutters')).map(([n, p, ry, e]) => [/^(@|#|Wall_|Floor_|Corner_)/.test(n) ? n : n + '@loja', p, ry, e]);
}
// o poço de pedra com telhadinho de telha de verdade (André 2026-12-24: o do cid_poco "é muito pintado, parece de
// mentira"): bocal de pedra torneado, a água, dois esteios, a travessa com o balde e o telhado de telha do kit
function pocoTelha() {
  return [['@bocal', [0, 0, 0], 0], ['@viga', [-0.95, 0, 0], 0, [0.16, 2.05, 0.16]], ['@viga', [0.95, 0, 0], 0, [0.16, 2.05, 0.16]],
    ['@viga', [0, 1.62, 0], 0, [2.1, 0.12, 0.12]], ['Bucket_Wooden_1@loja', [0.1, 0.95, 0], 0, 0.9], ['Rope_1@loja', [0.1, 1.35, 0], 0, 0.6],
    ['Roof_RoundTiles_4x4', [0, 1.98, 0], PI / 2, [0.4, 0.34, 0.42]]];
}
export const VILA_RUSTICA = {
  venda_barraca: vendaBarraca(),
  poco_telha: pocoTelha(),
  palha_4x4: casaPalha(4, 4, { frente: 'dj', fundo: 'gp', esq: 'jg', dir: 'gj' }, [['Prop_Vine1', [-2.02, 0, 1.0], -PI / 2, 0.8]]),
  palha_4x6: casaPalha(4, 6, { frente: 'jd', fundo: 'pp', esq: 'jgj', dir: 'jgj' }),
  palha_6x6: casaPalha(6, 6, { frente: 'jdj', fundo: 'gpg', esq: 'jgj', dir: 'jgj' }, [['Prop_Vine4', [3.02, 0, -1.0], PI / 2, 0.9]]),
  // o Salão (o recrutador na porta): o comprido de palha, estandarte e lanterna dos dois lados da porta e o banco
  salao_palha: casaPalha(6, 10, { frente: 'jdj', fundo: 'pgp', esq: 'jgjgj', dir: 'jgjgj' }, [
    ['Banner_1_Cloth', [-1.95, 2.2, 5.14], 0, [0.6, 0.45, 1]], ['Banner_1_Cloth', [1.95, 2.2, 5.14], 0, [0.6, 0.45, 1]],
    ['Lantern_Wall', [-1.2, 2.2, 5.1], 0, 0.8], ['Lantern_Wall', [1.2, 2.2, 5.1], 0, 0.8], ['Bench', [-2.1, 0, 5.75], PI], ['Barrel', [2.4, 0, 5.6], 0]]),
  venda_rustica: vendaRustica(),
  feno: [['@feno', [0, 0, 0], 0, [1.15, 0.55, 0.75]], ['@feno', [0.05, 0.55, 0.05], 0.12, [1.1, 0.55, 0.72]], ['@feno', [0.2, 0, 0.85], -0.1, [1.15, 0.55, 0.75]]],
  canteiro: [['#arbusto_flor', [0, 0, 0], 0, 0.8], ['#arbusto_flor', [0.9, 0, 0.25], 1.3, 0.6], ['#arbusto_flor', [-0.85, 0, 0.2], 2.6, 0.65]],
  // a ferraria aberta de palha (o mesmo telheiro da 'forja': esteios, muro de pedra com chaminé, piso de pedra)
  forja_palha: [...forja().filter(([n]) => !/^Roof_/.test(n)), [`@palha:4:4:${PALHA.beiral}`, [0, 0, 0], 0],
    ['@empena:4', [0, 3, -2.06], PI], ['@viga', [0, 2.86, 2.08], 0, [4.35, 0.18, 0.16]], ['@viga', [0, 2.86, -2.08], 0, [4.35, 0.18, 0.16]]],
  // as duas casas de telha velha (a de pedra e a de enxaimel; montar.mjs troca telha, reboco e madeira pelos velhos)
  telha_pedra_4x6: [...casa(4, 6, { estilo: 'pedra', frente: 'Jd', fundo: 'pp', esq: 'pJp', dir: 'pJp', chamine: [1, 3.3, -2.2] }), ['Prop_Vine5', [-2.02, 0, -0.5], -PI / 2, 0.9]],
  telha_casa_4x6: [...casa(4, 6, { frente: 'jd', fundo: 'pp', esq: 'jgj', dir: 'jgj', chamine: [-1, 3.3, -2.2] }), ...floreiras(4, 6, 'jd')],
  // poste de madeira torta com o braço e a lanterna pendurada (no lugar do poste de ferro)
  poste_madeira: [['@viga', [0, 0, 0], 0.1, [0.16, 2.7, 0.16]], ['@viga', [0, 2.45, 0.3], 0, [0.1, 0.1, 0.7]], ['@lanterna', [0, 2.05, 0.58], 0]],
  // lenha empilhada (encosta na parede da casa), o varal com roupa, o cocho de água e a placa do cruzamento
  lenha: [['@lenha', [0, 0, 0], 0]],
  varal: [['@viga', [-1.6, 0, 0], 0.2, [0.1, 1.9, 0.1]], ['@viga', [1.6, 0, 0], -0.1, [0.1, 1.9, 0.1]], ['@viga', [0, 1.82, 0], 0, [3.2, 0.02, 0.02]],
    ['@roupa:pano', [-0.9, 1.82, 0], 0.05], ['@roupa:pano3', [-0.1, 1.82, 0], -0.04], ['@roupa:pano2', [0.75, 1.82, 0], 0.03]],
  cocho: [['@viga', [0, 0, 0], 0, [1.5, 0.5, 0.6]], ['@agua', [0, 0.46, 0], 0, [0.62, 1, 0.22]], ['Bucket_Wooden_1@loja', [1.0, 0, 0.2], 0.4, 0.9]],
  placa_cruz: [['@viga', [0, 0, 0], 0, [0.16, 2.3, 0.16]], ['@viga', [0.35, 1.85, 0.1], 0.25, [0.9, 0.2, 0.05]], ['@viga', [-0.3, 1.5, 0.1], -0.35, [0.8, 0.2, 0.05]],
    ['@viga', [0.1, 1.2, -0.1], 1.4, [0.7, 0.18, 0.05]]],
  carvalho: [['#arv_carvalho', [0, 0, 0], 0, 1.1]],
  macieira: [['#arv_macieira', [0, 0, 0], 0, 1.0]],
  cerejeira: [['#arv_cerejeira', [0, 0, 0], 0, 1.25]],
};
