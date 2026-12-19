// Base do clã (André 2026-11-22: "já pode implantar o lance da base aí o aluguel n vai existir e sim as taxas do clã").
// Cada clã (jogador ou bot, Geada ou Chama: as mesmas regras) tem uma base no mapa. O líder funda onde está (painel do
// Clã). No meio, o centro: o salão do clã com o Baú do Clã na porta; cresce com o nível do clã (torre de vigia, paliçada,
// forja, salão grande, castelo). Em volta, os lotes de 10 x 10 m (CLA.base.lugares): o 1 é do líder. Sem aluguel: a taxa
// do clã sai do cofre toda semana; atrasada CLA.base.taxaTrava semanas, os lotes e o Baú do Clã travam até pagar.
// Onde não pode (motivoBase): perto de totem, vila, estrada, rio, cais, campo de caça, veio, arena, NPC, na água, em
// barranco, fora do território da raça (nas terras do começo) e perto de outra base (CLA.base.distMin, contando a base
// já no Nv 6).
// Estado (tabela mundo 'bases_cla'): { [k]: { k, x, z, raca, n (nome do clã), dono (conta do líder ou 'npc:' + id),
// nomeDono, nv, taxa (ms: semanas pagas até aqui), c (ms) } }. k = 'j' + conta (jogador) ou 'n' + id (clã bot).
import { claDoBot, baseDoClaBot } from './regra-bot.js';
import { BASE_NEVOA, CIDADE, CLA, TOTENS, VILAS_MUNDO, VILAS_TERRENO, VILA_LOTES, MAPA_CLAREIRA, AREAS_BASE, AREAS_SEGURAS_BASE, CLAS_NPC, fixosNpc, RACAS, AMIGOS_VIRTUAIS, RIVAIS, precoTerreno, BAU, bauLugares, PLANTIO, NPC_CASA_BASE, JANTAR, CONSTRUCOES, RESTAURAR_BASE, MUDAR_BASE_LIVRE, ITENS, INTERIORES } from './dados.js';
import { guardar, contar, tirar } from './progresso.js';
import { lerCidade, retPredio, ruina, velho, raioCidade } from './cidade.js';
import { zonaFechadaEm } from './historia.js';
import { areaPlantio } from './plantio.js';
import { MODELOS_VILA, naPeca } from './vilas.js';
import { LUGARES_MUNDO, ESTRADAS_MUNDO, RIOS_MUNDO, ARENAS_BOSS, ARENA_PVP, ARENA_X1, terraEm } from './mundo.js';
import { alturaMontanha, alturaMontanhaOrig, gradeOrigEm, noLago, gradeDoMundo, AGUA } from './relevo.js';
import { nivelDaBase, caminhoDaBase, chaoDasBases, meioDoPlato, TERRAPLENO } from './terrapleno.js';

const B_ = () => CLA.base;
// o tamanho que cada prédio do centro aparece no app (w em x, d em z; com beiral e varanda), maior que a parede sólida
export const VISUAL_BASE = { pedra_6x6: [8.3, 8.1], sobrado_6x6: [8.3, 8.1], aurora_pousada: [10, 14.2], aurora_paco: [10, 15.8], aurora_torre: [5.7, 5.5], forja: [7.8, 7.9] };
// Clã até o Nv 5 (André 2026-12-01: "limitar o clã; não quero perder o castelo nem as progressões do baú"): o nível do clã
// escolhe o nível da base pela tabela CLA.base.mapa (Nv 1-4 iguais; o Nv 5 já é o Castelo, que junta o Salão grande).
export const nvBase = (nv) => { const M = B_().mapa; return M[Math.max(1, Math.min(M.length, nv | 0)) - 1]; };
export const nivelBase = (nv) => B_().niveis[nvBase(nv)];
const chao = (x, z) => Math.max(0, alturaMontanha(x, z));
const r2 = (v) => +v.toFixed(2);

// de quem é o chão: 'chama' ou 'geada' nas terras do começo (Vael), 'livre' na Ilha do Meio e em Aurora, null no mar
export function territorioDe(x, z) {
  const G = gradeDoMundo(), T = G ? terraEm(G, x, z) : null;
  if (!T) return G ? null : (x < B_().divisa ? 'chama' : 'geada');
  if (T.id === 'vael') return x < B_().divisa ? 'chama' : 'geada';
  return 'livre';
}

// o que nenhuma base pode pegar: círculos (x, z, r = até onde a base não pode chegar) e linhas (estradas e rios)
let PROIBIDO = null;
function proibido() {
  if (PROIBIDO) return PROIBIDO;
  const P = B_(), circ = [];
  for (const t of TOTENS.lista) circ.push({ x: t.x, z: t.z, r: P.totem, nome: 'um totem' });
  for (const V of VILAS_MUNDO) circ.push({ x: V.x, z: V.z, r: (V.raio || 30) + P.vila, nome: V.nome || 'uma vila' });
  for (const V of VILAS_TERRENO) circ.push({ x: V.area.x, z: V.area.z, r: Math.max(V.area.rx, V.area.rz) + P.vila, nome: V.nome });
  const praca = MAPA_CLAREIRA.vila?.praca; if (praca) circ.push({ x: praca.x, z: praca.z, r: 45 + P.vila, nome: 'a Vila da Clareira' });
  for (const l of LUGARES_MUNDO) circ.push({ x: l.x, z: l.z, r: l.r + (l.tipo === 'vila' ? P.vila : P.lugar), nome: l.nome || (l.tipo === 'caca' ? 'um campo de caça' : 'um lugar do mapa') });
  for (const l of [...(MAPA_CLAREIRA.caca || []), ...(MAPA_CLAREIRA.mina || [])]) circ.push({ x: l.x, z: l.z, r: (l.r || 8) + P.lugar, nome: l.nome || 'um campo' });
  for (const l of MAPA_CLAREIRA.veios || []) circ.push({ x: l.x, z: l.z, r: 3, nome: 'um veio' });
  for (const a of [...ARENAS_BOSS, ARENA_PVP, ARENA_X1]) circ.push({ x: a.x, z: a.z, r: a.r + P.lugar, nome: 'uma arena' });
  for (const n of MAPA_CLAREIRA.npcs || []) circ.push({ x: n.x, z: n.z, r: P.npc, nome: n.nome || 'um NPC' });
  for (const c of MAPA_CLAREIRA.cais || []) circ.push({ x: c.x, z: c.z, r: c.d / 2 + P.lugar, nome: 'o cais' });
  const linhas = [
    ...ESTRADAS_MUNDO.map((e) => ({ l: e.curva || e.pontos, r: 2 + P.estrada, nome: 'a estrada' })),
    { l: MAPA_CLAREIRA.estrada || [], r: 1.5 + P.estrada, nome: 'a estrada' },
    { l: VILA_LOTES.estrada || [], r: 1.5 + P.estrada, nome: 'a estrada' },
    ...RIOS_MUNDO.map((r) => ({ l: r.curva || r.pontos, r: 8 + P.rio, nome: r.nome || 'o rio' })),
  ].filter((o) => o.l?.length);
  PROIBIDO = { circ, linhas };
  return PROIBIDO;
}
// "de um totem", "da estrada", "do Rio Claro"
const deLugar = (n) => (/^a /.test(n) ? 'da ' + n.slice(2) : /^o /.test(n) ? 'do ' + n.slice(2) : /^(Rio|Cais|Porto|Posto|Covil|Veio|Bairro) /.test(n) ? 'do ' + n : 'de ' + n);
const distSeg = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};

// os retângulos da base inteira (o centro no Nv 6 e os 6 lotes), a partir do centro
export function retangulosBase(x, z) { // (a área de fundar e de chão nivelado fica a mesma com a cidade: CIDADE.semBase)
  const P = B_(), hc = P.niveis[P.niveis.length - 1].centro / 2, h = P.lote / 2;
  return [{ x0: x - hc, z0: z - hc, x1: x + hc, z1: z + hc, centro: true }, ...P.lugares.map(([dx, dz]) => ({ x0: x + dx - h, z0: z + dz - h, x1: x + dx + h, z1: z + dz + h }))];
}

// por que a base não pode ficar em (x, z) ('' = pode). raca: a do líder; outras: as bases que já existem (menos a dele)
export function motivoBase(x, z, raca, outras = []) {
  const P = B_();
  const t = territorioDe(x, z);
  if (!t) return 'Aqui é água: procure terra firme';
  if (t !== 'livre' && raca && t !== raca) return `Aqui é território da ${RACAS[t]?.nome || t}. Nas terras do começo, só no território da sua raça (Ilha do Meio e Aurora são livres)`;
  for (const o of outras) { const d = Math.hypot(o.x - x, o.z - z); if (d < P.distMin) return `Muito perto da base ${o.n ? 'do clã ' + o.n : 'de outro clã'} (${Math.round(d)} m; o mínimo é ${P.distMin} m)`; }
  // a distância conta do desenho de verdade da base no Nv 6 (o centro e os 6 lotes), não de um círculo em volta dela
  // (André 2026-11-22: "n existe lugar nenhum possível"): o vão entre os lotes pode chegar perto de estrada, rio etc.
  const { circ, linhas } = proibido(), rets = retangulosBase(x, z);
  const ateRet = (px, pz) => Math.min(...rets.map((R) => Math.hypot(Math.max(R.x0 - px, 0, px - R.x1), Math.max(R.z0 - pz, 0, pz - R.z1))));
  for (const c of circ) if (Math.hypot(c.x - x, c.z - z) < c.r + P.pegada && ateRet(c.x, c.z) < c.r) return `Muito perto ${deLugar(c.nome)}`;
  for (const L of linhas) {
    for (let i = 1; i < L.l.length; i++) {
      const a = L.l[i - 1], b = L.l[i];
      if (distSeg(x, z, a, b) >= L.r + P.pegada) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
      for (let k = 0; k <= n; k++) if (ateRet(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) < L.r) return `Muito perto ${deLugar(L.nome)}`;
    }
  }
  // nada em cima: pedra grande, ruína ou área de plantio. As árvores nativas de dentro saem enquanto a base existir
  // (arvoresDaBase): a base é a clareira do clã
  const dentro = (px, pz, f) => rets.some((R) => px > R.x0 - f && px < R.x1 + f && pz > R.z0 - f && pz < R.z1 + f);
  for (const r of MAPA_CLAREIRA.rochas || []) if (dentro(r.x, r.z, 2 + 2 * (r.s || 1))) return 'Tem pedra grande no meio: procure outro lugar';
  for (const o of MAPA_CLAREIRA.cenario?.solidos || []) if (Math.abs(o.x - x) < P.pegada + 3 && Math.abs(o.z - z) < P.pegada + 3 && dentro(o.x, o.z, o.r + 0.5)) return 'Tem ruína ou pedra no meio: procure outro lugar';
  // área de plantio pode (André 2026-11-22: "n existe lugar nenhum possível"): a base fica com o chão e ninguém
  // planta dentro dela (shared/plantio.js)
  // chão: terra firme (sem lago nem mar) e sem barranco no centro e em cada lote
  const G = gradeDoMundo();
  // o chão da base é nivelado (shared/terrapleno.js), menos onde a grade do mundo não mexe (mapa de hoje, morro dele e
  // a areia da beira): aí vale o desnível de antes (desnivelFixo)
  let fixo = false;
  for (let a = -TERRAPLENO.meio; a <= TERRAPLENO.meio && !fixo; a += 4) for (let b = -TERRAPLENO.meio; b <= TERRAPLENO.meio; b += 4) if (gradeOrigEm(x + a, z + b) < 0.6) { fixo = true; break; }
  const lim = fixo ? P.desnivelFixo : P.desnivel;
  for (const R of retangulosBase(x, z)) {
    let lo = Infinity, hi = -Infinity;
    for (let a = R.x0; a <= R.x1 + 0.01; a += 2) for (let b = R.z0; b <= R.z1 + 0.01; b += 2) {
      if (noLago(a, b) || (G && !terraEm(G, a, b))) return 'Tem água no meio: procure outro lugar';
      const h = alturaMontanhaOrig(a, b); // o chão de antes (o das bases é nivelado: shared/terrapleno.js)
      if (h < AGUA.nivel + 0.6) return 'Muito perto da água: procure outro lugar';
      if (h < lo) lo = h; if (h > hi) hi = h;
    }
    if (hi - lo > (R.centro ? lim.centro : lim.lote)) return `Chão muito torto ${R.centro ? 'no centro' : 'num dos lotes'} (${(hi - lo).toFixed(1)} m de desnível): procure um lugar mais plano`;
  }
  return '';
}

// procura um lugar perto de (x0, z0) (clã bot: em volta da vila da raça). Anéis de 10 m até `ate` m
// ok(x, z): filtro a mais (a cidade do clã bot indo para a zona de risco, shared/cidade.js)
export function acharLugarBase(x0, z0, raca, outras, ate = 700, ok = null) {
  for (let r = 60; r <= ate; r += 10) {
    const n = Math.max(8, Math.round(2 * Math.PI * r / 14));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, x = Math.round(x0 + Math.cos(a) * r), z = Math.round(z0 + Math.sin(a) * r);
      if (!motivoBase(x, z, raca, outras) && (!ok || ok(x, z))) return { x, z };
    }
  }
  return null;
}

// o desenho da base no nível nv: as peças (modelos da vila, vilas.glb), os sólidos (como as casas das vilas), o Baú do
// Clã (ponto), a forja (ponto) e os lotes abertos. Mesma conta no servidor e no app (vai pronta no evento 'bases').
// as árvores nativas (mata) dentro da base (o centro no Nv 6 e os 6 lotes, com 1,5 m de folga): [id, x, z]
// pr: os prédios da cidade (shared/cidade.js): a árvore embaixo de um prédio também sai
export function arvoresDaBase(x, z, pr = []) {
  const P = B_(), rets = [...retangulosBase(x, z), ...pr.map((p) => retPredio(x, z, p)).filter(Boolean)], l = [], longe = Math.max(P.pegada, ...CIDADE.raio) + 3;
  (MAPA_CLAREIRA.mata || []).forEach((t, i) => {
    if (Math.abs(t.x - x) > longe || Math.abs(t.z - z) > longe) return;
    if (rets.some((R) => t.x > R.x0 - 1.5 && t.x < R.x1 + 1.5 && t.z > R.z0 - 1.5 && t.z < R.z1 + 1.5)) l.push(['m' + (t.n ?? i), t.x, t.z]);
  });
  return l;
}

// André 2026-11-30: o líder abre e fecha vãos na paliçada (máximo de vãos além do portão da frente)
export const CERCA_VAOS_MAX = 8;
// André 2026-11-30 (fase 2): o líder troca a cerca por muro de pedra (um pedido, a paliçada inteira; os vãos ficam). Paga do cofre do clã + pedra da mochila.
// o muro de pedra (André 2026-12-01: "aumenta um pouco a altura do muro e deixa ele um pouco mais grosso, pra ficar com cara mais de
// castelo"): 3,4 m de alto (era 2,6) e 0,8 m de grosso (era 0,5), na pedra do castelo e com ameias no alto (base_cla.gd _muro_da_base)
export const MURO = { ouro: 4000, pedra: 80, alto: 3.4, grosso: 0.8 };
// o Arco do Muro (André 2026-12-01: "craftar uma porta, tipo um arco... coloque no muro e transforme essa parte... uma porta sem porta"):
// item da aba Clã; posto num pedaço do muro, aquele pedaço vira um arco de pedra de passar. Desmontar o arco devolve o item e o muro volta
export const ARCO_MURO = { max: 8, vao: 1.5, perto: 3.5 };
// André 2026-11-30 (fase 5): o líder muda o salão de lugar dentro do centro, em saltos de 2 m para o lado (0 = o lugar de antes).
// Não pode bater na forja (canto de trás à esquerda, Nv 4+) nem nas torres do castelo (Nv 6).
// O salão é um salão de pedra de ENTRAR (André 2026-12-01: "castelo gigantesco que eu não podia entrar... pode ser sem porta"): paredes de
// pedra com a frente aberta (vão sem porta) e o dentro livre para baús e móveis. Tamanho por nível da base; o castelo (Nv 6) é o maior.
export const SALAO_BASE = { 1: { m: 'salao_pedra', w: 8, d: 8, vao: 3.4, alto: 3.6 }, 2: { m: 'salao_pedra', w: 8, d: 9, vao: 3.4, alto: 3.6 }, 3: { m: 'salao_pedra', w: 10, d: 10, vao: 4, alto: 4 },
  4: { m: 'salao_pedra', w: 9, d: 11, vao: 4, alto: 4 }, 6: { m: 'salao_castelo', w: 16, d: 16, vao: 5, alto: 6.5 } };
export const salaoDe = (nvBaseNum) => SALAO_BASE[nvBaseNum] || SALAO_BASE[nvBaseNum >= 5 ? 6 : 4];
export function lugaresSalao(nvClan) {
  const nv = nvBase(nvClan), N = nivelBase(nvClan), h = N.centro / 2, S = salaoDe(nv);
  const s = Math.floor((h - 1 - S.w / 2 - (nv >= 6 ? 4 : 0)) / 2) * 2, out = [0];
  if (s >= 2) { out.push(s); if (nv < 4) out.push(-s); }
  return out;
}
// os lugares das torres de vigia da base (André 2026-12-01: a torre é um objeto: desmonta e põe de novo nestes lugares)
export function lugaresTorres(nvClan) {
  const nv = nvBase(nvClan), h = nivelBase(nvClan).centro / 2, out = [];
  if (nvClan >= 2) out.push([h - 3, h - 3]);
  if (nv >= 6) out.push([-(h - 3), h - 3], [h - 3, -(h - 3)]);
  return out;
}
// o lugar da forja no centro (lx, lz a partir do centro da base): o de sempre (canto de trás à esquerda) ou onde o líder pôs
// o lugar do salão no centro (lx, lz a partir do centro da base): onde o líder pôs, o jeito antigo (salaoX) ou o fundo, no meio
export const salaoPos = (B, h, S) => (Array.isArray(B.salaoP) ? B.salaoP : [lugaresSalao(B.nv).includes(B.salaoX | 0) ? (B.salaoX | 0) : 0, -h + 1 + S.d / 2]);
export const forjaPos = (B, h) => (Array.isArray(B.forjaP) ? B.forjaP : [-h + 4, -h + 4]);
// o centro da cidade (CIDADE.semBase, André 2026-12-18): a Casa do Governador, o Baú do Clã na frente, a Mesa do Clã do lado,
// a forja (Nv 4+) e os prédios da cidade; nenhum lote com área (o do líder só guarda o Baú do Clã)
function montarCentroCidade(B, { pecas, sol, casa, caixa, baixo, nv, N, h }) {
  const G = CIDADE.governador, x0 = B.x, z0 = B.z;
  if (B.cidade?.gov || !G.dentro) casa(G.m + (B.cidade?.gov ? '_obra' : ''), 0, 0, 0); // em obra: a meia parede (CIDADE.obraGov)
  else { // pronta: de entrar (o piso, as paredes com o vão da porta e os móveis lá dentro; CIDADE.governador.dentro)
    const c = casa(G.m, 0, 0, 0, 1, false), D = G.dentro;
    for (const [lx, lz, hw, hd, a] of D.pisos) caixa(x0 + lx, z0 + lz, 0, hw, hd, c.y + a, 0, true);
    for (const [lx, lz, hw, hd, a] of D.paredes) caixa(x0 + lx, z0 + lz, 0, hw, hd, c.y + a);
    for (const [m, lx, lz, ry] of D.moveis) { const M = MODELOS_VILA[m], r = M.r || 0.5, e = { m, x: r2(x0 + lx), z: r2(z0 + lz), ry, y: r2(c.y + 0.3) }; pecas.push(e); caixa(e.x, e.z, 0, Math.max(0.15, r * 0.75), Math.max(0.15, r * 0.75), e.y + (M.alto || 2.2)); }
  }
  // o Baú do Clã e a Mesa do Clã ficam no lugar (recolher foi desligado); B.bauSolto/B.mesaSolta de antes ainda valem
  const frente = { x: r2(x0 + G.bau[0]), z: r2(z0 + G.bau[1]), y: r2(chao(x0 + G.bau[0], z0 + G.bau[1])) }, bau = B.bauSolto ? null : frente;
  if (bau) caixa(bau.x, bau.z, 0, 0.65, 0.4, bau.y + 0.69);
  const mesa = B.mesaSolta ? null : { x: r2(x0 + G.mesa[0]), z: r2(z0 + G.mesa[1]), ry: 0, y: baixo(G.mesa[0], G.mesa[1], 2.4) };
  if (mesa) caixa(mesa.x, mesa.z, 0, 1.8, 0.55, mesa.y + 0.78);
  let forja = null;
  if (nv >= 4 && !B.forjaFora) {
    const [fl, fz] = Array.isArray(B.forjaP) ? B.forjaP : G.forja, c = casa('forja', fl, fz, 0, 1.4);
    forja = { x: r2(c.x - 1.6), z: r2(c.z + 0.3), fx: c.x, fz: r2(c.z - 1.4), bx: r2(c.x + 1.2), bz: r2(c.z + 0.5), ...(B.fogoForja > Date.now() ? { fogo: B.fogoForja } : {}) };
    caixa(forja.x, forja.z, 0, 0.45, 0.3, chao(forja.x, forja.z) + 0.8);
    caixa(forja.fx, forja.fz, 0, 0.7, 0.6, chao(forja.fx, forja.fz) + 1.6);
    caixa(forja.bx, forja.bz, 0, 1.0, 0.5, chao(forja.bx, forja.bz) + 0.89);
  }
  // casa de entrar (cidade viva parte 3, CIDADE.dentro): o desenho do prédio, o piso do térreo e as quatro paredes com o vão da porta
  // T: o de dentro do tipo de prédio (CIDADE.predios[t].dentro: os móveis lá dentro e os enfeites da frente, a taverna)
  const entrar = (m, lx, lz, ry, gasto, T) => {
    // as paredes: no meio do modelo (casas) ou na caixa da casa (D.caixa: as oficinas têm varanda e monte do lado)
    const D = CIDADE.dentro[m], M = MODELOS_VILA[m], c = casa(m, lx, lz, ry, 1, false), [ox, oz, hw, hd] = D.caixa || [0, 0, M.w / 2, M.d / 2], t = 0.25, a = c.y + M.alto, [p0, p1] = D.porta;
    if (gasto) c.m = m + '_velho';
    const parte = (qx, qz, w2, d2, y1, piso = false) => { const [x, z] = naPeca(c, qx, qz); caixa(x, z, ry, w2, d2, y1, 0, piso); };
    parte(ox, oz, hw - t, hd - t, c.y + D.piso, true);
    parte(ox, oz - hd + t / 2, hw, t / 2, a); parte(ox - hw + t / 2, oz, t / 2, hd, a); parte(ox + hw - t / 2, oz, t / 2, hd, a);
    const e0 = ox - hw, e1 = ox + hw; // a parede da frente, dos dois lados do vão da porta (p0..p1)
    parte((e0 + p0) / 2, oz + hd - t / 2, (p0 - e0) / 2, t / 2, a); parte((p1 + e1) / 2, oz + hd - t / 2, (e1 - p1) / 2, t / 2, a);
    for (const [qx, qz, w2, d2, al] of D.sol || []) parte(qx, qz, w2, d2, c.y + al);
    const movel = (mm, qx, qz, qry, y) => { const M2 = MODELOS_VILA[mm] || {}, r = M2.r || 0.5, [x, z] = naPeca(c, qx, qz), e = { m: mm, x: r2(x), z: r2(z), ry: r2(ry + qry), y: r2(y ?? chao(x, z)) }; pecas.push(e);
      // a casa por dentro (INTERIORES: parede de tábuas, cama, mesa, balcão...): as caixas dela, no espaço da casa (o enfeite fica no meio)
      if (INTERIORES[mm]) { for (const [ix, iz, w2, d2, al] of INTERIORES[mm].sol) { const [x2, z2] = naPeca(c, qx + ix, qz + iz); caixa(x2, z2, ry, w2, d2, e.y + al); } return; }
      // banco sem sólido e mesa só o tampo (os bancos dela também): senta-se neles (cidadeSentar)
      if (mm === 'mesa') caixa(e.x, e.z, e.ry, 1.42, 0.55, e.y + M2.alto); else if (mm !== 'banco') caixa(e.x, e.z, 0, Math.max(0.15, r * 0.75), Math.max(0.15, r * 0.75), e.y + (M2.alto || 2.2));
    };
    for (const [mm, qx, qz, qry] of T?.moveis || []) movel(mm, qx, qz, qry, c.y + D.piso);
    for (const [mm, qx, qz, qry] of T?.fora || []) movel(mm, qx, qz, qry);
    return c;
  };
  predios(B, casa, (m, lx, lz, ry) => { const M = MODELOS_VILA[m], r = M?.r || 0.5, y = baixo(lx, lz, r), c = { m, x: r2(x0 + lx), z: r2(z0 + lz), ry: r2(ry), y }; pecas.push(c); if (m !== 'banco') caixa(c.x, c.z, 0, Math.max(0.15, r * 0.75), Math.max(0.15, r * 0.75), y + (M?.alto || 2.2)); return c; }, entrar);
  // André 2026-12-18 ("não vai existir mais lote de ninguém, só existe o lote da cidade"): sem quintal. O lote 1 do líder
  // (jogador) fica sem área nenhuma, no centro: só guarda o Baú do Clã (L.bauCla) e não aparece no app (cofre)
  const lotes = B.k[0] === 'n' ? [] : [{ i: 1, x0, z0, x1: x0, z1: z0, cofre: 1 }];
  return { nv, centro: N.centro, raio: N.raio, pecas, sol, bau, frente, forja, lotes, mesa, torresFora: [], salao: { m: 'cid_governador', w: 0, d: 0, vao: 0, alto: 0, x: x0, z: z0, fora: 1 } };
}
// os prédios da cidade (construção livre, shared/cidade.js): pronto = o modelo; em obra = a meia parede (ou caixotes)
function predios(B, casa, enfeite, entrar) {
  for (const p of B.cidade?.pr || []) {
    const T = CIDADE.predios[p.t]; if (!T) continue;
    if (p.obra > 0 && MODELOS_VILA[T.m + '_obra']) { casa(T.m + '_obra', p.lx, p.lz, (p.r | 0) * Math.PI / 2); continue; } // em obra: meia parede e andaime (o modelo da obra)
    // desgaste (shared/cidade.js): ruína = a meia parede da obra, escurecida; velho = o modelo escurecido (o app tem as
    // duas cores: peça "_velho"). O sólido é o mesmo do prédio
    if (ruina(p) && MODELOS_VILA[T.m + '_obra']) { casa(T.m + '_obra', p.lx, p.lz, (p.r | 0) * Math.PI / 2).m = T.m + '_obra_velho'; continue; }
    if (entrar && CIDADE.dentro?.[T.m] && !(p.obra > 0)) { entrar(T.m, p.lx, p.lz, (p.r | 0) * Math.PI / 2, velho(p), T.dentro); continue; } // de entrar (cidade viva)
    if (velho(p) && T.m.startsWith('cid_') && MODELOS_VILA[T.m]?.w) { casa(T.m, p.lx, p.lz, (p.r | 0) * Math.PI / 2).m = T.m + '_velho'; continue; }
    if (p.obra > 0) { enfeite('caixotes', p.lx - 0.8, p.lz, 0); enfeite('carga', p.lx + 1, p.lz + 0.4, 0.4); continue; }
    const M = MODELOS_VILA[T.m]; if (!M) continue;
    if (M.w) casa(T.m, p.lx, p.lz, (p.r | 0) * Math.PI / 2); else enfeite(T.m, p.lx, p.lz, (p.r | 0) * Math.PI / 2);
    const R = (p.r | 0) * Math.PI / 2;
    for (const [mm, qx, qz, qry] of [...(T.bancos || []), ...(T.enfeites || [])]) { const [x, z] = naPeca({ x: p.lx, z: p.lz, ry: R }, qx, qz); enfeite(mm, x, z, R + qry); } // os bancos e os lampiões da praça
  }
}
// o retângulo da Casa do Governador (CIDADE.semBase): onde a cidade não constrói
// R menos o miolo M (M dentro de R): as até 4 faixas em volta (esquerda, direita, fundo e frente)
const retsMenos = (R, M) => [{ x0: R.x0, z0: R.z0, x1: M.x0, z1: R.z1 }, { x0: M.x1, z0: R.z0, x1: R.x1, z1: R.z1 }, { x0: M.x0, z0: R.z0, x1: M.x1, z1: M.z0 }, { x0: M.x0, z0: M.z1, x1: M.x1, z1: R.z1 }].filter((q) => q.x1 - q.x0 > 0.01 && q.z1 - q.z0 > 0.01);
export const retGovernador = (x, z) => { const [a, b, c, d] = CIDADE.governador.centro; return { x0: x + a, z0: z + b, x1: x + c, z1: z + d, centro: true }; };
// a forja do clã (Nv 4+, montada) também ocupa o chão da cidade
export const retForjaCidade = (B) => { if (nvBase(B.nv) < 4 || B.forjaFora) return null; const [fl, fz] = Array.isArray(B.forjaP) ? B.forjaP : CIDADE.governador.forja; return { x0: B.x + fl - 3.5, z0: B.z + fz - 3.5, x1: B.x + fl + 3.5, z1: B.z + fz + 3.5 }; };
export function montarBase(B) {
  const P = B_(), nv = nvBase(B.nv), N = P.niveis[nv], h = N.centro / 2, x0 = B.x, z0 = B.z;
  const pecas = [], sol = [];
  const alto = (lx, lz, w, d) => r2(Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => chao(x0 + lx + a * (w / 2 + 0.3), z0 + lz + b * (d / 2 + 0.3)))));
  const baixo = (lx, lz, r) => r2(Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => chao(x0 + lx + a * r, z0 + lz + b * r))));
  const caixa = (x, z, ry, hw, hd, y1, sobe = 0, piso = false) => sol.push({ casa: true, x: r2(x), z: r2(z), cos: Math.cos(ry), sen: Math.sin(ry), hw, hd, sobe, y1: r2(y1), base: 0, R: r2(Math.hypot(hw, hd)), ...(piso ? { piso: true } : {}) });
  // casa (modelo da vila): o retângulo das paredes vira peça sólida, girada 90 graus como nas vilas (dados.js)
  const casa = (m, lx, lz, ry = 0, esc = 1, solido = true) => { // esc: o modelo aumentado (a forja, 1,4x); solido false = só o desenho
    const M0 = MODELOS_VILA[m], M = esc === 1 ? M0 : { ...M0, w: M0.w * esc, d: M0.d * esc }, y = alto(lx, lz, M.w, M.d), c = { m, x: r2(x0 + lx), z: r2(z0 + lz), ry, y, ...(esc !== 1 ? { esc } : {}) };
    pecas.push(c);
    if (!solido) return c;
    if (M.aberta) { // forja aberta: piso de pedra e muro do fundo
      const [px, pz] = naPeca(c, 0, 0), [mx, mz] = naPeca(c, 0, -M.d / 2 + 0.15);
      caixa(px, pz, ry, M.w / 2 + 0.1, M.d / 2 + 0.1, y + 0.03); caixa(mx, mz, ry, M.w / 2, 0.2, y + 3.1);
    } else if (M.portao) for (const sx of [-4, 4]) { const [px, pz] = naPeca(c, sx, 0); caixa(px, pz, ry, 1, 1, y + 6); }
    else caixa(c.x, c.z, ry + Math.PI / 2, M.d / 2, M.w / 2, y + M.alto, M.sobe || 0);
    return c;
  };
  // enfeite (barris, estandarte, fogueira...): no chão mais baixo, sólido pequeno
  const enfeite = (m, lx, lz, ry = 0, solido = true) => {
    const M = MODELOS_VILA[m], r = M.r || 0.5, y = baixo(lx, lz, r), c = { m, x: r2(x0 + lx), z: r2(z0 + lz), ry: r2(ry), y };
    pecas.push(c);
    if (solido) caixa(c.x, c.z, 0, Math.max(0.15, r * 0.75), Math.max(0.15, r * 0.75), y + (M.alto || 2.2));
    return c;
  };
  if (CIDADE.semBase) return montarCentroCidade(B, { pecas, sol, casa, caixa, baixo, nv, N, h });
  // o salão de pedra de entrar (SALAO_BASE): paredes sólidas (fundo, lados e dois pedaços da frente) e o vão da frente livre
  // André 2026-12-01: o salão (o castelo no Nv 6) é um objeto como a bancada: desmonta (B.salaoFora, item obra_salao_cla) e põe onde quiser
  // dentro do centro (B.salaoP = [lx, lz]). salaoX é o jeito antigo (saltos de 2 m), só para quem já tinha salvo assim
  const S = salaoDe(nv), [sx, sz] = salaoPos(B, h, S);
  if (!B.salaoFora) {
    const cx = x0 + sx, cz = z0 + sz, e = 0.45, y = alto(sx, sz, S.w, S.d), seg = (S.w - S.vao) / 2;
    pecas.push({ m: S.m, x: r2(cx), z: r2(cz), ry: 0, y, w: S.w, d: S.d, vao: S.vao, alto: S.alto });
    caixa(cx, cz - S.d / 2 + e / 2, 0, S.w / 2, e / 2, y + S.alto);
    for (const sg of [-1, 1]) {
      caixa(cx + sg * (S.w / 2 - e / 2), cz, 0, e / 2, S.d / 2, y + S.alto);
      caixa(cx + sg * (S.vao / 2 + seg / 2), cz + S.d / 2 - e / 2, 0, seg / 2, e / 2, y + S.alto);
    }
  }
  // o Baú do Clã na frente da porta (o app desenha o baú do clã de construcao.gd), estandartes dos lados
  // o Baú do Clã nasce na porta do salão; o líder pode recolher e pôr onde quiser (B.bauSolto: vira a peça bau_cla do
  // lote 1, André 2026-11-23: "seja possível editar o local do baú do clã"). frente = o lugar de antes (casinha, rota)
  const bz = sz + S.d / 2 + 1.4, frente = { x: r2(x0 + sx), z: r2(z0 + bz), y: r2(chao(x0 + sx, z0 + bz)) }, bau = B.bauSolto ? null : frente;
  if (bau) caixa(bau.x, bau.z, 0, 0.65, 0.4, bau.y + 0.69);
  if (!B.salaoFora) { // os estandartes e os barris são do salão: vão e vêm com ele
    for (const s of [-1, 1]) enfeite('estandarte', sx + s * (S.w / 2 + 0.8), sz + S.d / 2 + 0.4);
    // a fogueira do meio saiu (André 2026-11-23: "tira essa fogueira... impede eu de construir em volta")
    enfeite('barris', sx + S.w / 2 + 1.6, sz - S.d / 4);
    if (nv >= 4) enfeite('caixotes', sx + S.w / 2 + 1.6, sz + S.d / 4); else enfeite('caixotes', sx - (S.w / 2 + 1.7), sz - S.d / 4); // Nv 4+: o canto de trás à esquerda é da forja
  }
  const semTorre = (lx, lz) => B.fora?.includes(`t${lx},${lz}`); // torre que o líder tirou (torreBase)
  if (nv >= 2 && !semTorre(h - 3, h - 3)) casa('aurora_torre', h - 3, h - 3).ch = `t${h - 3},${h - 3}`; // torre de vigia no canto da frente (atrás não cabe com o salão)
  // a Mesa do Clã (André 2026-11-25: "aumentar aquela mesa ali do clã... bastante, pra que dê um clã inteiro"): no lugar
  // da mesinha de antes (Nv 2+), agora desde o Nv 1, à esquerda da frente do salão, com 8 lugares (JANTAR.lugares). O app
  // desenha (godot-prototipo/construcao.gd mesa_cla); só o tampo é sólido. Recolhida (Mudar de lugar, B.mesaSolta), vira a
  // peça mesa_cla do lote 1, como o Baú do Clã
  let mesa = null;
  if (!B.mesaSolta) {
    const mx = -(h - 3.3), mz = Math.min(h - 1.6, bz + 2.8);
    mesa = { x: r2(x0 + mx), z: r2(z0 + mz), ry: 0, y: baixo(mx, mz, 2.4) };
    caixa(mesa.x, mesa.z, 0, 1.8, 0.55, mesa.y + 0.78);
  }
  let forja = null;
  if (nv >= 4 && !B.forjaFora) {
    // André 2026-11-23 ("a bigorna está dentro da casinha"; "o fogão sumiu de novo"): a fornalha fica no fundo do galpão
    // e a bigorna na frente dele, do lado de fora (o galpão abre para +z). André 2026-12-01: a forja é UM objeto (fornalha, bigorna
    // e bancada juntas): desmonta e põe onde quiser dentro do centro (B.forjaP = [lx, lz]; B.forjaFora = desmontada)
    const [fl, fz] = forjaPos(B, h);
    const c = casa('forja', fl, fz, 0, 1.4); // o telheiro aumentado: cabe tudo dentro
    // a bigorna e a bancada ficam DENTRO do telheiro (André 2026-12-01: "como se fosse uma área de trabalho"), junto da fornalha
    forja = { x: r2(c.x - 1.6), z: r2(c.z + 0.3), fx: c.x, fz: r2(c.z - 1.4), bx: r2(c.x + 1.2), bz: r2(c.z + 0.5), ...(B.fogoForja > Date.now() ? { fogo: B.fogoForja } : {}) };
    caixa(forja.x, forja.z, 0, 0.45, 0.3, chao(forja.x, forja.z) + 0.8);
    caixa(forja.fx, forja.fz, 0, 0.7, 0.6, chao(forja.fx, forja.fz) + 1.6); // a fornalha também é sólida (André 2026-11-23: "a fornalha não")
    caixa(forja.bx, forja.bz, 0, 1.0, 0.5, chao(forja.bx, forja.bz) + 0.89); // a bancada de trabalho da forja
    enfeite('armas', fl + 3.9, fz - 1.0);
  }
  if (nv >= 6) { if (!semTorre(-(h - 3), h - 3)) casa('aurora_torre', -(h - 3), h - 3).ch = `t${-(h - 3)},${h - 3}`; if (!semTorre(h - 3, -(h - 3))) casa('aurora_torre', h - 3, -(h - 3)).ch = `t${h - 3},${-(h - 3)}`; } // castelo: mais duas torres (o canto de trás à esquerda é da forja)
  // paliçada (Nv 3+): cerca na borda do centro, com o portão na frente (Nv 6: o portão de pedra)
  if (nv >= 3) {
    const vao = nv >= 6 ? 5 : 3;
    if (nv >= 6) casa('aurora_portao', 0, h);
    for (let u = -h + 1; u <= h - 1 + 0.01; u += 2) {
      for (const [lx, lz, ry] of [[u, -h, 0], [-h, u, Math.PI / 2], [h, u, Math.PI / 2], ...(Math.abs(u) > vao ? [[u, h, 0]] : [])]) {
        if (B.vaos?.includes(`${lx},${lz}`)) continue; // vão aberto pelo líder (cercaBase)
        const y = baixo(lx, lz, 1), arco = B.muro && B.arcos?.includes(`${lx},${lz}`), c = { m: arco ? 'arco_muro' : B.muro ? 'muro' : 'cerca', x: r2(x0 + lx), z: r2(z0 + lz), ry: r2(ry), y, ch: `${lx},${lz}` };
        pecas.push(c);
        if (arco) { // o arco: só os dois pilares são sólidos, o meio (ARCO_MURO.vao) fica livre para passar
          const pl = (2.06 - ARCO_MURO.vao) / 4, off = ARCO_MURO.vao / 2 + pl;
          for (const sg of [-1, 1]) caixa(c.x + sg * off * Math.cos(ry), c.z - sg * off * Math.sin(ry), ry, pl, MURO.grosso / 2, y + MURO.alto);
        } else if (B.muro) caixa(c.x, c.z, ry, 1.03, MURO.grosso / 2, y + MURO.alto); // muro de pedra: mais grosso e alto
        else caixa(c.x, c.z, ry, 1.03, 0.12, y + 0.9); // a cerca do vilas.glb tem 2,06 m e 0,84 m de alto
      }
    }
    for (const s of [-1, 1]) enfeite('estandarte', s * (vao + 0.8), h + 0.6);
  }
  // os lotes abertos (1 a N.lotes): retângulo inteiro (o lote do jogo usa o mesmo); os fechados não aparecem
  const lotes = P.lugares.slice(0, N.lotes).map(([dx, dz], i) => ({ i: i + 1, x0: x0 + dx - P.lote / 2, z0: z0 + dz - P.lote / 2, x1: x0 + dx + P.lote / 2, z1: z0 + dz + P.lote / 2 }));
  // os prédios da cidade (construção livre, shared/cidade.js)
  predios(B, casa, enfeite);
  const torresFora = lugaresTorres(B.nv).filter(([lx, lz]) => semTorre(lx, lz)).map(([lx, lz]) => ({ ch: `t${lx},${lz}`, x: r2(x0 + lx), z: r2(z0 + lz) })); // lugares vazios: ali a torre desmontada pode voltar
  return { nv, centro: N.centro, raio: N.raio, pecas, sol, bau, frente, forja, lotes, mesa, torresFora, salao: { m: S.m, w: S.w, d: S.d, vao: S.vao, alto: S.alto, x: r2(x0 + sx), z: r2(z0 + sz), fora: B.salaoFora ? 1 : 0 } };
}

export const Base = {
  // ---------- estado ----------
  carregarBases(est) {
    this.basesCla = {};
    for (const [k, b] of Object.entries(est && typeof est === 'object' ? est : {})) {
      if (!b || !/^[jn][\w:.-]{1,40}$/.test(k) || !Number.isFinite(+b.x) || !Number.isFinite(+b.z)) continue;
      this.basesCla[k] = { k, x: Math.round(+b.x), z: Math.round(+b.z), raca: RACAS[b.raca] ? b.raca : 'chama', n: String(b.n || '').slice(0, 24), dono: String(b.dono || ''), nomeDono: String(b.nomeDono || '').slice(0, 24),
        nv: Math.max(1, Math.min(CLA.max, b.nv | 0)), taxa: Number.isFinite(+b.taxa) ? +b.taxa : Date.now(), c: +b.c || Date.now(), donos: {}, ...(b.sorteou ? { sorteou: 1 } : {}), ...(b.bauSolto ? { bauSolto: 1 } : {}), ...(b.mesaSolta ? { mesaSolta: 1 } : {}), ...(b.muro ? { muro: 1 } : {}), ...(Array.isArray(b.arcos) && b.arcos.length ? { arcos: b.arcos.filter((v) => /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(String(v))).slice(0, ARCO_MURO.max).map(String) } : {}), ...(Number.isFinite(+b.salaoX) && (+b.salaoX | 0) !== 0 ? { salaoX: +b.salaoX | 0 } : {}), ...(Array.isArray(b.fora) && b.fora.length ? { fora: b.fora.filter((v) => /^t-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(String(v))).slice(0, 4).map(String) } : {}), ...(b.forjaFora ? { forjaFora: 1 } : {}), ...(b.salaoFora ? { salaoFora: 1 } : {}), ...(b.salaoMov && Number.isFinite(+b.salaoMov.x) && Number.isFinite(+b.salaoMov.z) && Array.isArray(b.salaoMov.ids) ? { salaoMov: { x: +b.salaoMov.x, z: +b.salaoMov.z, ids: b.salaoMov.ids.slice(0, 200).map(String) } } : {}), ...(Array.isArray(b.salaoP) && b.salaoP.length === 2 && b.salaoP.every((v) => Number.isFinite(+v) && Math.abs(+v) < 60) ? { salaoP: b.salaoP.map(Number) } : {}), ...(Array.isArray(b.forjaP) && b.forjaP.length === 2 && b.forjaP.every((v) => Number.isFinite(+v) && Math.abs(+v) < 60) ? { forjaP: b.forjaP.map(Number) } : {}), ...(Array.isArray(b.vaos) && b.vaos.length ? { vaos: b.vaos.filter((v) => /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(String(v))).slice(0, CERCA_VAOS_MAX).map(String) } : {}), ...(b.mudou > 0 ? { mudou: b.mudou | 0, mudouEm: +b.mudouEm || 0 } : {}), ...(b.livres > 0 ? { livres: Math.min(20, b.livres | 0) } : {}), ...(b.missaoEm > 0 ? { missaoEm: +b.missaoEm } : {}), ...(b.missaoOk > 0 ? { missaoOk: +b.missaoOk } : {}), ...(b.cidade ? { cidade: lerCidade(b.cidade) } : {}), ...(b.cidBase ? { cidBase: 1 } : {}) };
      for (const [i, o] of Object.entries(b.donos && typeof b.donos === 'object' ? b.donos : {})) if (/^[2-9]$/.test(i) && o && typeof o.id === 'string') this.basesCla[k].donos[i] = { id: o.id.slice(0, 24), nome: String(o.nome || '').slice(0, 24) };
    }
    this.refazerBases();
    if (this.terreno) this.refazerSolidosLotes();
  },
  salvarBases() { if (this.aoBases) this.aoBases(this.basesCla); },
  // a base antiga saiu (CIDADE.semBase, André 2026-12-18 09:34: "pode apagar tudo"): o castelo, a torre, a cerca, o muro e
  // os lugares que o líder escolheu para eles somem; o Baú do Clã e a mesa voltam para a frente da Casa do Governador. Uma vez
  limparBaseAntiga(B) {
    if (B.cidBase) return false;
    for (const k of ['salaoFora', 'salaoP', 'salaoX', 'salaoMov', 'fora', 'vaos', 'muro', 'arcos', 'bauSolto', 'mesaSolta', 'forjaP', 'forjaFora', 'sorteou']) delete B[k];
    B.donos = {}; B.cidBase = 1;
    return true;
  },
  // o lote da base depois da base antiga: o lote 1 do líder (jogador) fica sem área, só com o Baú do Clã (o que tinha nos baús
  // e as peças vão para ele); lote de recruta e de clã bot sai (a casa dele some). true = mudou
  ajustarLoteBase(L) {
    if (!CIDADE.semBase || !L?.def?.baseK) return false;
    const B = this.basesCla?.[L.def.baseK]; if (!B) return false;
    const l1 = this.basesDesenho?.[B.k]?.lotes?.find((o) => o.i === 1), i = +String(L.def.id).split('_').pop();
    // André 2026-12-18 09:39: "pra ninguém perder nada": o que tem nos baús e nas fornalhas do lote que sai vai para o Baú do Clã
    const levar = (destino, sem = null) => {
      if (!destino) return;
      const itens = [...(L.bau || []), ...Object.entries(L.baus || {}).filter(([pid]) => pid !== sem?.(pid)).flatMap(([, b]) => b?.it || []), ...Object.values(L.fornos || {}).flatMap((F) => [F?.comb, F?.ent, F?.sai])];
      for (const o of itens) if (o?.k && o.n > 0 && !guardar(destino, { ...o })) destino.push({ ...o });
    };
    if (i !== 1 || !l1) {
      const E = B.k[0] === 'n' ? this.clasNpc?.[B.k.slice(1)] : null, L1 = E ? null : this.lotes?.get('q' + B.k.slice(0, 20) + '_1');
      if (E && !Array.isArray(E.bau)) E.bau = Array(CLA.bauCla).fill(null);
      if (L1 && !Array.isArray(L1.bauCla)) L1.bauCla = Array(CLA.bauCla).fill(null);
      const dest = E ? E.bau : L1?.bauCla;
      if (dest) { levar(dest); if (L.bauCla?.some(Boolean)) for (const o of L.bauCla) if (o?.k && !guardar(dest, { ...o })) dest.push({ ...o }); }
      if (L1) this.lotesMudados.add(L1.def.id); else if (E) this.salvarClasNpc?.();
      this.soltarLoteBot(L); return true;
    }
    if (L.def.x0 === l1.x0 && L.def.z0 === l1.z0 && L.def.x1 === l1.x1 && L.def.z1 === l1.z1) return false;
    // o lote do líder some (fica só o Baú do Clã): o que tem nos baús e nas fornalhas e as próprias peças (baú, móveis,
    // paredes: o item da obra) vão para o Baú do Clã
    if (!Array.isArray(L.bauCla)) L.bauCla = Array(CLA.bauCla).fill(null);
    levar(L.bauCla);
    for (const p of L.pecas) { const it = { k: 'obra_' + p.k, n: 1 }; if (ITENS[it.k] && !guardar(L.bauCla, it)) L.bauCla.push(it); }
    L.pecas = []; L.bau = []; L.baus = {}; L.horta = {}; L.fornos = {};
    Object.assign(L.def, { x0: l1.x0, z0: l1.z0, x1: l1.x1, z1: l1.z1 });
    this.lotesMudados.add(L.def.id);
    this.evento?.({ t: 'lote', lote: L.def.id, dono: null }); // o app tira do lugar velho e monta no novo
    this.avisarLote?.(L);
    return true;
  },
  // as áreas (chão de verdade nos lotes), os sólidos e o desenho de cada base
  refazerBases() {
    this.basesCla ||= {};
    AREAS_BASE.length = 0;
    AREAS_SEGURAS_BASE.length = 0;
    this.basesDesenho = {};
    this.refazerChaoBases();
    if (CIDADE.semBase) for (const B of Object.values(this.basesCla)) this.limparBaseAntiga(B);
    for (const B of Object.values(this.basesCla)) {
      const D = montarBase(B);
      this.basesDesenho[B.k] = D;
      // a terra da cidade inteira tem o chão de verdade (as peças do dono vão em qualquer lugar dela: André 2026-12-18)
      AREAS_BASE.push({ x: B.x, z: B.z, r: Math.max(B_().pegada, CIDADE.semBase ? raioCidade(B) : 0) + 2 });
      // área segura (igual ao totem): só o centro do nível de agora e os lotes abertos, sem raio a mais
      const hc = D.centro / 2;
      AREAS_SEGURAS_BASE.push({ k: B.k, x0: B.x - hc, z0: B.z - hc, x1: B.x + hc, z1: B.z + hc }, ...D.lotes.map((L) => ({ k: B.k, x0: L.x0, z0: L.z0, x1: L.x1, z1: L.z1 })));
    }
    this.solidosBase = Object.values(this.basesDesenho).flatMap((D) => D.sol);
    if (CIDADE.semBase) { let m = false; for (const L of [...(this.lotes?.values() || [])]) if (L.def.baseK && this.ajustarLoteBase(L)) m = true; if (m && this.terreno) this.refazerSolidosLotes?.(); }
    // as árvores de dentro saem (coleta e batida); volta tudo antes, para refazer do zero
    const fora = this.arvoresFora ||= new Map();
    for (const [id, o] of fora) { if (o.no) this.coletaveis?.set(id, o.no); if (o.mata && this.mata) { if (!this.mata.has(o.k)) this.mata.set(o.k, []); this.mata.get(o.k).push(o.mata); } }
    fora.clear();
    for (const B of Object.values(this.basesCla)) for (const [id, x, z] of (this.basesDesenho[B.k].arvores = arvoresDaBase(B.x, B.z, B.cidade?.pr))) {
      const o = { no: this.coletaveis?.get(id) || null, k: Math.floor(x / 6) * 10007 + Math.floor(z / 6), mata: null };
      if (o.no) this.coletaveis.delete(id);
      const g = this.mata?.get(o.k), i = g ? g.findIndex((a) => a.x === x && a.z === z) : -1;
      if (i >= 0) o.mata = g.splice(i, 1)[0];
      fora.set(id, o);
    }
    // o salão cresceu com o nível do clã (André 2026-11-29): móvel do líder que ficou dentro das paredes novas sai para o
    // lugar livre mais perto, com o que tem dentro (shared/simulacao.js arrumarPecasBase)
    for (const B of Object.values(this.basesCla)) {
      const L = this.lotes?.get('q' + B.k.slice(0, 20) + '_1'); if (!L) continue;
      const n = this.arrumarPecasBase?.(L) || 0; if (!n) continue;
      const j = [...(this.jogadores?.values() || [])].find((o) => !o.bot && o.conta === L.dono);
      if (j) this.evento({ t: 'aviso', para: j.id, texto: `O salão do clã cresceu: ${n === 1 ? '1 móvel saiu' : n + ' móveis saíram'} de dentro das paredes novas e ${n === 1 ? 'foi' : 'foram'} para o lugar livre mais perto (nada se perdeu)` });
    }
  },
  // o chão nivelado e a estrada de cada base (shared/terrapleno.js): guardado por lugar (a estrada só é procurada de novo
  // quando a base nasce ou muda de lugar)
  refazerChaoBases() {
    const C = this.chaoBases ||= {}, lista = Object.values(this.basesCla);
    for (const k of Object.keys(C)) if (!this.basesCla[k]) delete C[k];
    for (const B of lista) {
      // o platô cobre a terra da cidade do jogador (cresce com a Era). A cidade do clã bot fica no platô de sempre: o líder bot
      // só constrói onde o chão deixa, e o chão do mundo em volta dela (estradas, rotas de pack) não muda
      const m = B.k[0] === 'n' ? TERRAPLENO.meio : meioDoPlato(raioCidade(B));
      const c = C[B.k]; if (c && c.x === B.x && c.z === B.z && c.m === m) continue;
      const n = nivelDaBase(B, proibido().circ, m);
      C[B.k] = { k: B.k, x: B.x, z: B.z, m, y: n ? n.y : null, wmax: n ? n.wmax : 0, estrada: null };
    }
    const todos = Object.values(C);
    chaoDasBases(todos);
    let novo = false;
    for (const c of todos) if (c.estrada === null) { c.estrada = c.y == null ? [] : caminhoDaBase(c, c.y, todos.filter((o) => o.k !== c.k)); novo = true; }
    if (novo) chaoDasBases(todos);
  },
  chaveBase(j) { return j && !j.bot && j.conta ? 'j' + String(j.conta).replace(/[^\w]/g, '').slice(0, 30) : null; },
  baseDe(j) { const k = this.chaveBase(j); return (k && this.basesCla?.[k]) || null; },
  baseDoClaNpc(C) { return this.basesCla?.['n' + C.id] || null; },
  // o que o app recebe: todas as bases (o desenho pronto) e qual é a minha
  dadosBase(B) {
    const D = this.basesDesenho?.[B.k] || montarBase(B), N = nivelBase(B.nv);
    return { k: B.k, n: B.n, raca: B.raca, x: B.x, z: B.z, nv: B.nv, lider: B.nomeDono, centro: D.centro, raio: D.raio, pecas: D.pecas, sol: D.sol, bau: D.bau, frente: D.frente, forja: D.forja, mesa: this.mesaBase(B), torresFora: D.torresFora || [], salao: D.salao, muro: B.muro ? 1 : 0, vaosFora: (B.vaos || []).map((k) => { const [lx, lz] = k.split(',').map(Number); return { ch: k, x: B.x + lx, z: B.z + lz }; }),
      lotes: D.lotes.filter((l) => !l.cofre).map((l) => [l.i, l.x0, l.z0, l.x1, l.z1, l.i === 1 ? B.nomeDono : B.donos?.[l.i]?.nome || '']), arvores: D.arvores || [], taxa: N.taxa, atraso: this.semanasBase(B),
      chao: this.chaoBase(B), cid: this.cidadeDesenho?.(B) || null };
  },
  // o chão da base para o app (a mesma conta: base_cla.gd _chao_das_bases): y do platô, wmax e a estrada [x, z, y, ...]
  chaoBase(B) {
    const c = this.chaoBases?.[B.k]; if (!c || c.y == null) return null;
    return { y: c.y, wmax: c.wmax, m: c.m, estrada: (c.estrada || []).flat() };
  },
  enviarBases(id) {
    const j = this.jogadores.get(id); if (!j) return;
    this.evento({ t: 'bases', para: id, meu: this.baseDe(j)?.k || '', amigas: Object.values(this.basesCla || {}).filter((B) => B.raca === this.racaDe(j)).map((B) => B.k), lista: Object.values(this.basesCla || {}).map((B) => this.dadosBase(B)) });
    this.enviarJantares?.(id); // os jantares do clã que estão acontecendo (shared/jantar.js)
  },
  // sair e entrar na base pelo portão (André 2026-11-26, jogo leve: "o personagem não está conseguindo sair da base... preso
  // tentando sair pela cerca"; "tudo tem que ser idêntico"): a MESMA linha que o app põe na rede do "Ir" (base_cla.gd
  // _rede_rota -> rota.gd por_bases): da frente do Baú do Clã (ou da porta do salão), um pouco de lado, até o portão e daí
  // pela estrada da base até a estrada do mundo. Para p dentro do quadrado da base: { k, pontos } (da ponta de dentro até a
  // de fora); null = fora de qualquer base ou base sem estrada.
  saidaDaBase(p) {
    for (const B of Object.values(this.basesCla || {})) {
      const D = this.basesDesenho?.[B.k], c = this.chaoBases?.[B.k]; if (!D || !c?.estrada?.length) continue;
      const hc = (D.centro || 14) / 2; if (Math.abs(p.x - B.x) > hc + 0.5 || Math.abs(p.z - B.z) > hc + 0.5) continue;
      const fr = D.bau || D.frente; if (!fr) continue;
      const L = [{ x: fr.x + 1.6, z: fr.z + 1.3 }, { x: B.x + 1.6, z: B.z + hc - 1 }, { x: B.x + 1, z: B.z + hc + 1.5 }, ...c.estrada.map((e) => ({ x: e[0], z: e[1] }))];
      // como o A* do app: entra na linha pelo ponto mais perto e segue até a ponta de fora
      let i0 = 0; for (let i = 1; i < L.length; i++) if (Math.hypot(L[i].x - p.x, L[i].z - p.z) < Math.hypot(L[i0].x - p.x, L[i0].z - p.z)) i0 = i;
      return { k: B.k, pontos: L.slice(i0) };
    }
    return null;
  },
  // a área da base onde o lote 1 (do líder) também constrói (shared/simulacao.js naAreaBase): dentro da paliçada (1 m de
  // folga), sem o salão, as torres e os enfeites (sol) e sem o corredor do portão (só a faixa de lado por onde o "Ir" passa, x+0,9 a x+2,5: André 2026-11-24 não conseguia pôr o baú na frente da casa, no meio)
  areaBase(L) {
    const B = L?.def?.baseK && /_1$/.test(L.def.id) && this.basesCla?.[L.def.baseK]; if (!B) return null;
    const D = this.basesDesenho?.[B.k]; if (!D) return null;
    // a base virou cidade (André 2026-12-18: "a cidade é meu lote... posso fazer o que eu quiser na cidade"): o dono
    // constrói casa, móveis, horta, cerca e torre em qualquer ponto da terra da cidade (o círculo do raio da Era), menos em
    // cima da Casa do Governador, da forja, do Baú e da Mesa do Clã e dos prédios da cidade (prontos ou em obra)
    if (CIDADE.semBase) {
      const raio = raioCidade(B), caixaRet = (R, f = 0.3) => ({ x: (R.x0 + R.x1) / 2, z: (R.z0 + R.z1) / 2, cos: 1, sen: 0, hw: (R.x1 - R.x0) / 2 + f, hd: (R.z1 - R.z0) / 2 + f });
      const F = retForjaCidade(B), pr = (B.cidade?.pr || []).map((p) => retPredio(B.x, B.z, p)).filter(Boolean);
      // a Casa do Governador pronta (de entrar) tem o salão de baixo livre para decorar (CIDADE.governador.dentro.decorar):
      // bloqueia só o resto do retângulo dela (as 4 faixas em volta do salão), a porta e o canto do Intendente; o piso de
      // tábuas (sol piso) não bloqueia, e as paredes e os móveis da casa já estão em D.sol
      const G = CIDADE.governador, dec = !B.cidade?.gov && G.dentro?.decorar, gv = retGovernador(B.x, B.z);
      const rets = dec ? [...retsMenos(gv, { x0: B.x + dec.ret[0], z0: B.z + dec.ret[1], x1: B.x + dec.ret[2], z1: B.z + dec.ret[3] }), ...dec.fora.map(([a, b, c, d]) => ({ x0: B.x + a, z0: B.z + b, x1: B.x + c, z1: B.z + d }))] : [gv];
      const sol = [...(D.sol || []).filter((o) => !o.piso), ...rets.map((R) => caixaRet(R, 0)), ...(F ? [caixaRet(F, 0)] : []), ...pr.map((R) => caixaRet(R))];
      return { x0: B.x - raio, z0: B.z - raio, x1: B.x + raio, z1: B.z + raio, livre: null, sol, cx: B.x, cz: B.z, raio, cidade: 1 };
    }
    const hc = nivelBase(B.nv).centro / 2 - 1, bz = D.frente ? D.frente.z : B.z;
    return { x0: B.x - hc, z0: B.z - hc, x1: B.x + hc, z1: B.z + hc, livre: [B.x + 0.9, bz - 1, B.x + 2.5, B.z + hc + 1], sol: D.sol || [] };
  },
  // a mesma área para o app (godot-prototipo/construcao.gd): [x0, z0, x1, z1], o corredor e as caixas [x, z, cos, sen, hw, hd]
  areaBaseApp(L) {
    const A = this.areaBase(L); if (!A) return null;
    const r = (v) => Math.round(v * 100) / 100;
    return { ret: [A.x0, A.z0, A.x1, A.z1], livre: A.livre, sol: A.sol.map((o) => [o.x, o.z, r(o.cos), r(o.sen), r(o.hw), r(o.hd)]), ...(A.raio ? { c: [A.cx, A.cz], raio: A.raio } : {}) };
  },
  avisarBases() {
    this.refazerBases();
    this.refazerSolidosLotes();
    for (const L of this.lotes.values()) if (L.def.baseK && /_1$/.test(L.def.id)) this.avisarLote(L); // a área da base muda com o nível e o lugar
    for (const j of this.jogadores.values()) if (!j.bot) this.enviarBases(j.id);
    this.salvarBases();
  },
  // ---------- taxa ----------
  taxaBaseNpc(B) { return CIDADE.semTaxa ? 0 : nivelBase(B.nv).taxa | 0; }, // a taxa da semana (contas do cofre do clã bot, shared/cla.js)
  semanasBase(B) { if (CIDADE.semTaxa) return 0; return Math.max(0, Math.floor((Date.now() - (B.taxa || Date.now())) / CLA.semana)); },
  baseTravada(B) { return !!B && this.semanasBase(B) >= B_().taxaTrava; },
  // paga as semanas que venceram com o ouro que tiver (cofre do clã do jogador, ouro do líder bot)
  pagarBase(B, pegar) {
    let n = 0;
    while (this.semanasBase(B) > 0 && pegar(nivelBase(B.nv).taxa)) { B.taxa += CLA.semana; n++; }
    if (n) this.salvarBases();
    return n;
  },
  // o lote (da base) do líder está travado pela taxa atrasada
  loteBaseTravado(L, aviso) {
    const B = L?.def?.baseK && this.basesCla?.[L.def.baseK]; if (!B || !this.baseTravada(B)) return false;
    aviso(`Taxa do clã atrasada (${this.semanasBase(B) * nivelBase(B.nv).taxa} de ouro): deposite no cofre do clã para construir e plantar`);
    return true;
  },
  // ---------- fundar (pedido do painel do Clã: { acao: 'base' }) ----------
  // onde: { x, z } escolhido no mapa (André 2026-11-22: "qd clicar criar base abre o mapa... a gente só move a marca e
  // escolhe"; longe também, mas só onde a névoa já abriu); sem: onde o líder está
  fundarBase(j, aviso, onde = null) {
    const c = j.prog.cla; if (!c) return aviso('Funde o seu clã primeiro');
    if (j.morto || j.criando) return;
    const k = this.chaveBase(j); if (!k) return;
    if (this.basesCla[k]) { const B = this.basesCla[k]; return aviso(`A base do clã ${c.n} já fica em ${B.x}, ${B.z}`); }
    const { x, z } = this.lugarPedidoBase(j, onde), raca = this.racaDe(j);
    const motivo = this.motivoLugarBase(j, x, z, raca, Object.values(this.basesCla)); if (motivo) return aviso(motivo);
    const B = { k, x, z, raca, n: c.n, dono: j.conta, nomeDono: j.nome, nv: c.nv || 1, taxa: Date.now(), c: Date.now(), donos: {} };
    this.basesCla[k] = B;
    if (CIDADE.semBase) this.novaCidadeObra?.(B); // a Casa do Governador nasce em obra (shared/cidade.js)
    this.distribuirLotes(B, c.m.map((m) => ({ id: m.id, nome: m.nome })));
    this.logCla(c, `Base fundada em ${x}, ${z}`);
    this.refazerBases();
    const lote = this.loteDaBase(B, 1, j.conta, j.nome);
    aviso(CIDADE.semBase ? `Cidade do clã ${c.n} fundada! Entregue o material na obra da Casa do Governador (toque nela)` : `Base do clã ${c.n} fundada! ${nivelBase(B.nv).tem}. ` + (lote ? 'O lote 1 é seu: toque no martelo para construir.' : 'O lote 1 fica seu quando a casa antiga for devolvida.'));
    if (lote) { this.evento({ t: 'meuLote', para: j.id, lote: lote.def.id }); this.avisarLote(lote); }
    this.avisarBases();
    this.historia?.(j, 'base'); // missão "A base do clã" (André 2026-11-23)
    this.avisarProg(j);
  },
  // a prévia (modo de escolher o lugar no app): pode fundar onde o líder está agora? (o mesmo motivoBase de fundarBase)
  verLugarBase(j, onde = null) {
    if (!j.prog.cla) return;
    const { x, z } = this.lugarPedidoBase(j, onde), k = this.chaveBase(j);
    const motivo = this.basesCla[k] && !onde?.mudar ? 'O clã já tem base' : this.motivoLugarBase(j, x, z, this.racaDe(j), Object.values(this.basesCla).filter((B) => B.k !== k));
    this.evento({ t: 'baseVer', para: j.id, x, z, ok: !motivo, motivo: motivo || '' });
  },
  // realocar a base (André 2026-11-22: "uma realocação free e as próximas uma boa quantia e cooldown pra ninguém ficar
  // explorando"): a 1ª é grátis; depois CLA.base.mudar.ouro do cofre do clã e só a cada CLA.base.mudar.dias. Tudo vai
  // junto: o salão, os lotes com as peças, a horta e os baús (só desloca; nada sai).
  moverBase(j, aviso, onde) {
    const c = j.prog.cla, B = this.baseDe(j); if (!c || !B) return aviso('O clã ainda não tem base');
    if (j.morto || j.criando) return;
    const M = B_().mudar, dia = 86400000, n = B.mudou | 0, livre = (B.livres | 0) > 0, hoje = this.mudarLivreHoje(j); // livres: mudanças grátis dadas à mão (André 2026-11-23, para testes: "só dessa vez")
    if (n > 0 && !livre && !hoje && B.mudouEm && Date.now() - B.mudouEm < M.dias * dia) {
      const falta = M.dias * dia - (Date.now() - B.mudouEm), d = Math.floor(falta / dia), h = Math.ceil((falta % dia) / 3600000);
      return aviso(`A base só pode mudar de novo em ${d ? d + ' d ' : ''}${h} h`);
    }
    const { x, z } = this.lugarPedidoBase(j, onde);
    if (x === B.x && z === B.z) return;
    const motivo = this.motivoLugarBase(j, x, z, B.raca, Object.values(this.basesCla).filter((o) => o.k !== B.k)); if (motivo) return aviso(motivo);
    const custo = n > 0 && !livre && !hoje ? M.ouro : 0;
    if (custo && (c.cofre | 0) < custo) return aviso(`Mudar a base custa ${custo} de ouro do cofre do clã (tem ${c.cofre | 0})`);
    c.cofre = (c.cofre | 0) - custo;
    this.deslocarBase(B, x, z);
    if (hoje) { /* hoje: não gasta grátis nem põe espera */ } else if (n > 0 && livre) B.livres = (B.livres | 0) - 1; else { B.mudou = n + 1; B.mudouEm = Date.now(); }
    if (!B.livres) delete B.livres;
    this.logCla(c, `Base mudou para ${x}, ${z}` + (custo ? ` (${custo} de ouro)` : ' (grátis)'), custo ? -custo : 0);
    this.refazerSolidosLotes?.();
    this.avisarBases();
    aviso(`Base do clã mudou para ${x}, ${z}` + (custo ? `: ${custo} de ouro do cofre` : ': esta foi grátis') + (B.livres > 0 ? `. Ainda tem ${B.livres} grátis` : `. A próxima custa ${M.ouro} de ouro e só depois de ${M.dias} dias`));
    j.progSujo = true; this.avisarProg(j);
  },
  // leva a base inteira para (x, z): os lotes com as peças e a horta (só desloca; nada sai). Jogador (moverBase) e clã bot
  // (a cidade indo para a zona de risco, shared/cidade.js) usam a mesma conta
  deslocarBase(B, x, z) {
    const dx = x - B.x, dz = z - B.z;
    for (const L of [...this.lotes.values()]) {
      if (L.def.baseK !== B.k) continue;
      L.def.x0 += dx; L.def.x1 += dx; L.def.z0 += dz; L.def.z1 += dz;
      for (const p of L.pecas) { p.x += dx; p.z += dz; }
      const h = {}; for (const [k, t] of Object.entries(L.horta || {})) { const [i, kk] = k.split(',').map(Number); h[`${i + dx},${kk + dz}`] = t; }
      L.horta = h;
      this.evento({ t: 'lote', lote: L.def.id, dono: null }); // o app tira do lugar velho e monta no novo
      this.avisarLote(L);
    }
    B.x = x; B.z = z;
  },
  lugarPedidoBase(j, onde) {
    const ok = onde && Number.isFinite(+onde.x) && Number.isFinite(+onde.z) && Math.abs(+onde.x) < 5000 && Math.abs(+onde.z) < 5000;
    return ok ? { x: Math.round(+onde.x), z: Math.round(+onde.z) } : { x: Math.round(j.x), z: Math.round(j.z) };
  },
  motivoLugarBase(j, x, z, raca, outras) {
    // a base do jogador só onde a névoa já abriu para ele (BASE_NEVOA.trava; André 2026-12-03: "mesmo que tenha névoa aí, não
    // vou poder ir pra base"). No Nv 1 a área até o Nv 30 já está aberta (NEVOA_ABERTA)
    if (BASE_NEVOA.trava && zonaFechadaEm(j.prog, x, z)) return 'Essa região ainda está na névoa: abra ela pela história primeiro';
    return motivoBase(x, z, raca, outras);
  },
  // cria o lote i da base para a conta (só se ela ainda não tem terreno: um terreno por pessoa)
  loteDaBase(B, i, conta, nome) {
    if (this.loteDaConta(conta)) return null;
    const D = this.basesDesenho[B.k], l = D?.lotes.find((o) => o.i === i); if (!l) return null;
    const lid = 'q' + B.k.slice(0, 20) + '_' + i, R = { x0: l.x0, z0: l.z0, x1: l.x1, z1: l.z1 };
    if (this.aoComprarLote && !this.aoComprarLote(lid, conta, nome, R)) return null;
    const L = { def: { id: lid, nome: `Lote ${i} da base`, ...R, baseK: B.k }, dono: conta, nomeDono: nome, pecas: [], horta: {}, prox: 1, taxa: null };
    this.lotesSoltos?.delete(lid);
    this.lotes.set(lid, L);
    this.lotesMudados.add(lid);
    const j = [...this.jogadores.values()].find((o) => !o.bot && o.conta === conta);
    if (j && this.devolucoes?.[conta]) this.entregarDevolucao(j); // os baús da casa antiga vêm para cá
    return L;
  },
  // os lotes 2 em diante são dos membros (André 2026-11-22: "os lotes vão ser sempre tipo lote particular dos bots...
  // nível 2, o lote do primeiro bot que entrar"; "sorteia os terrenos lá para cada um"): quem saiu perde o lote; na
  // primeira vez os que já estavam no clã são sorteados; depois, quem entra pega o próximo lote livre, na ordem.
  // membros: [{ id, nome }] na ordem em que entraram. Devolve true se mudou.
  distribuirLotes(B, membros) {
    const N = CIDADE.semBase ? { lotes: 1 } : nivelBase(B.nv), donos = B.donos ||= {}, ids = new Set(membros.map((o) => o.id));
    let mudou = false;
    for (const [i, o] of Object.entries(donos)) if (!ids.has(o.id) || +i > N.lotes) { delete donos[i]; this.soltarLoteBase?.(B, i); mudou = true; }
    const tem = new Set(Object.values(donos).map((o) => o.id));
    let fila = membros.filter((o) => !tem.has(o.id));
    if (!B.sorteou && fila.length) { fila = [...fila].sort(() => Math.random() - 0.5); B.sorteou = 1; mudou = true; }
    for (let i = 2; i <= N.lotes && fila.length; i++) if (!donos[i]) { const o = fila.shift(); donos[i] = { id: o.id, nome: o.nome }; mudou = true; }
    for (const [i, o] of Object.entries(donos)) { const m = membros.find((q) => q.id === o.id); if (m && m.nome !== o.nome) { o.nome = m.nome; mudou = true; } }
    return mudou;
  },
  // o lote i da base perdeu o dono bot (recruta dispensado, foi embora ou a base desceu de nível): a casa dele sai e o lote
  // fica livre para o próximo (André 2026-11-23: todo bot constrói a casa no lote dele, NPC_CASA_BASE)
  soltarLoteBase(B, i) {
    const L = this.lotes?.get('q' + B.k.slice(0, 20) + '_' + i);
    if (L && /^[ar]:/.test(String(L.dono))) { this.soltarLoteBot(L); this.refazerSolidosLotes?.(); }
  },
  // o clã do jogador mudou (nível, recruta entrou ou saiu): a base acompanha
  baseDoClaMudou(j) {
    const B = this.baseDe(j), c = j?.prog?.cla; if (!B || !c) return;
    let mudou = false;
    if (B.nv !== (c.nv || 1)) { B.nv = c.nv || 1; mudou = true; /* a terra da cidade cresceu: o platô (chão nivelado) cresce junto (refazerChaoBases) */ this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); if (Array.isArray(B.salaoP) && this.motivoSalao(B, B.salaoP[0], B.salaoP[1])) { delete B.salaoP; if (!B.salaoFora) this.refazerBases?.(); } } // o salão cresceu e não cabe mais onde estava: volta ao lugar de antes
    if (B.n !== c.n) { B.n = c.n; mudou = true; }
    if (B.nomeDono !== j.nome) { B.nomeDono = j.nome; mudou = true; }
    if (this.distribuirLotes(B, c.m.map((m) => ({ id: m.id, nome: m.nome })))) mudou = true;
    if (mudou) this.avisarBases();
  },
  // o que o painel do Clã mostra da base (null: ainda não fundou)
  baseInfo(j) { const I = this.baseInfoDe(this.baseDe(j), j.nome); if (I && this.mudarLivreHoje(j)) { I.mudar = 0; I.mudarEm = 0; } return I; },
  mudarLivreHoje(j) { return !!j?.testador && Date.now() < MUDAR_BASE_LIVRE.ate; }, // grátis e sem espera só hoje, só a conta do André (MUDAR_BASE_LIVRE)
  // a base B no formato da aba Clã (o jogador; e o líder bot no "Ver clãs" do André, shared/cla.js claInfoBot)
  baseInfoDe(B, nomeLider) {
    if (!B) return null;
    const N = nivelBase(B.nv), D = this.basesDesenho?.[B.k], sem = this.semanasBase(B);
    return { x: B.x, z: B.z, nv: B.nv, tem: N.tem, taxa: CIDADE.semTaxa ? 0 : N.taxa, atraso: sem, devendo: sem * N.taxa, trava: this.baseTravada(B) ? 1 : 0, muro: B.muro ? 1 : 0,
      prox: Math.max(0, B.taxa + CLA.semana - Date.now()), centro: N.centro, raio: N.raio, mudar: (B.mudou | 0) && !(B.livres > 0) ? B_().mudar.ouro : 0, livres: B.livres | 0, mudarEm: (B.mudou | 0) && !(B.livres > 0) && B.mudouEm ? Math.max(0, B.mudouEm + B_().mudar.dias * 86400000 - Date.now()) : 0,
      lotes: (D?.lotes || []).map((l) => ({ i: l.i, dono: l.i === 1 ? nomeLider : B.donos?.[l.i]?.nome || '' })), missao: this.missaoInfo?.(B) || null, cidade: this.cidadeInfo?.(B) || null };
  },
  // ---------- o Baú do Clã do salão e a forja ----------
  pertoBauBase(j) {
    const b = this.bauBase(this.baseDe(j));
    return !!b && Math.hypot(b.x - j.x, b.z - j.z) <= B_().bauPerto;
  },
  // onde está o Baú do Clã da base: o da porta do salão ou, depois de recolhido, a peça bau_cla que o líder pôs no lote 1
  bauBase(B) {
    const D = B && this.basesDesenho?.[B.k]; if (!D) return null;
    if (D.bau) return D.bau;
    const p = this.lotes?.get('q' + B.k.slice(0, 20) + '_1')?.pecas.find((o) => o.k === 'bau_cla');
    return p ? { x: p.x, z: p.z } : null;
  },
  // o líder recolhe o baú da porta do salão: vira a peça bau_cla na mochila (o que tem dentro fica guardado no Baú do Clã)
  // desmontar = true: pelo modo Desmontar do martelo (de longe, como o salão e a forja; André 2026-12-03)
  recolherBauBase(j, aviso, desmontar = false) {
    if (CIDADE.semBase) return aviso('O Baú do Clã fica na frente da Casa do Governador');
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!D?.bau) return aviso('Esse baú já foi recolhido');
    if (!desmontar && Math.hypot(D.bau.x - j.x, D.bau.z - j.z) > B_().bauPerto) return aviso('Chegue perto do Baú do Clã');
    const prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
    if (!guardar(prova, { k: 'obra_bau_cla', n: 1 })) return aviso('Mochila cheia: o baú não cabe');
    j.prog.mochila = prova;
    B.bauSolto = 1;
    this.refazerBases();
    if (this.terreno) this.refazerSolidosLotes();
    this.salvarBases();
    this.avisarBases();
    this.avisarProg(j);
    aviso('Baú do Clã recolhido: está na mochila. Ponha onde quiser na base (martelo, Móveis). Nada de dentro se perdeu');
  },
  // o líder troca a cerca da paliçada por muro de pedra (Nv 3+): ouro do cofre do clã e pedra da mochila (MURO)
  muroBase(j, aviso) {
    const B = this.baseDe(j), c = j.prog.cla; if (!B || !c) return aviso('O clã ainda não tem base');
    if (B.nv < 3) return aviso('A paliçada só existe a partir da base Nv 3');
    if (B.muro) return aviso('A paliçada já é de muro de pedra');
    if (this.baseTravada?.(B)) return aviso('A taxa da base está atrasada: pague para mexer na cerca');
    if ((c.cofre | 0) < MURO.ouro) return aviso(`O muro custa ${MURO.ouro} de ouro do cofre do clã (tem ${c.cofre | 0})`);
    if (contar(j.prog.mochila, 'pedra') < MURO.pedra) return aviso(`O muro precisa de ${MURO.pedra} de pedra na mochila (tem ${contar(j.prog.mochila, 'pedra')})`);
    c.cofre = (c.cofre | 0) - MURO.ouro;
    tirar(j.prog.mochila, 'pedra', MURO.pedra);
    B.muro = 1;
    this.refazerBases();
    if (this.terreno) this.refazerSolidosLotes();
    this.salvarBases();
    this.avisarBases();
    this.avisarProg(j);
    aviso(`Muro de pedra levantado em volta da base (${MURO.ouro} de ouro do cofre e ${MURO.pedra} de pedra)`);
    return true;
  },
  // A torre de vigia é um objeto (André 2026-12-01): "clico na torre, desmonto, fica no meu inventário; ponho de volta como uma
  // bancada". desmontarTorre (modo Desmontar, ch = a chave da torre na base) tira a torre e dá o item obra_torre_cla; porTorre
  // (Colocar, x/z da mira) devolve no lugar vazio mais perto e gasta o item. A torre é só desenho e parede sólida: tirar libera o
  // chão (a cerca e o muro ficam). Chave = "t" + lx,lz a partir do centro da base.
  mudarTorre(j, aviso, acao, escolha) {
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!B || !D) { aviso('Só o líder mexe na torre da base do clã'); return false; }
    if (this.baseTravada?.(B)) { aviso('A taxa da base está atrasada: pague para mexer na torre'); return false; }
    const fora = B.fora || [], todas = lugaresTorres(B.nv), chave = ([lx, lz]) => `t${lx},${lz}`;
    const alvos = todas.filter((t) => (acao === 'por') === fora.includes(chave(t)));
    const melhor = escolha(alvos.map((t) => ({ t, x: B.x + t[0], z: B.z + t[1], ch: chave(t) })));
    if (!melhor) { aviso(acao === 'por' ? 'Chegue perto do lugar da torre que tirou' : 'Não achei essa torre'); return false; }
    B.fora = acao === 'por' ? fora.filter((k) => k !== melhor.ch) : [...fora, melhor.ch];
    if (!B.fora.length) delete B.fora;
    this.refazerBases();
    if (this.terreno) this.refazerSolidosLotes();
    this.salvarBases();
    this.avisarBases();
    return true;
  },
  desmontarTorre(j, ch, aviso) {
    const prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
    if (!guardar(prova, { k: 'obra_torre_cla', n: 1 })) return aviso('Mochila cheia: a torre não cabe');
    if (!this.mudarTorre(j, aviso, 'tirar', (l) => l.find((o) => o.ch === String(ch)))) return;
    j.prog.mochila = prova;
    aviso('Torre de vigia: voltou para a mochila (ponha de volta pelo menu Construir, aba Clã)');
    this.avisarProg(j);
  },
  porTorre(j, x, z, aviso) {
    if (CIDADE.semBase) return aviso('A base virou cidade: construa pela aba Cidade');
    if (contar(j.prog.mochila, 'obra_torre_cla') < 1) return aviso('Você não tem a torre na mochila: desmonte uma da base primeiro');
    const ok = this.mudarTorre(j, aviso, 'por', (l) => { let m = null, dm = 9; for (const o of l) { const d = Math.hypot(o.x - x, o.z - z); if (d < dm) { dm = d; m = o; } } return m; });
    if (!ok) return;
    tirar(j.prog.mochila, 'obra_torre_cla', 1);
    aviso('Torre de vigia de volta no lugar');
    this.avisarProg(j);
  },
  // A forja da base (telheiro com fornalha, bigorna e bancada) é UM objeto (André 2026-12-01): desmonta (item obra_forja_cla), e põe de
  // novo em qualquer lugar do centro da base, nunca fora dele. A carga da fornalha de cada um fica guardada (id base_fornalha).
  desmontarForja(j, aviso) {
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!B || !D) return aviso('Só o líder mexe na forja da base do clã');
    if (!D.forja) return aviso('A forja não está na base');
    if (this.baseTravada?.(B)) return aviso('A taxa da base está atrasada: pague para mexer na forja');
    const prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
    if (!guardar(prova, { k: 'obra_forja_cla', n: 1 })) return aviso('Mochila cheia: a forja não cabe');
    j.prog.mochila = prova;
    B.forjaFora = 1;
    this.refazerBases(); if (this.terreno) this.refazerSolidosLotes(); this.salvarBases(); this.avisarBases(); this.avisarProg(j);
    aviso('Forja do clã: voltou para a mochila (ponha de volta pelo menu Construir, aba Clã)');
  },
  porForja(j, x, z, aviso) {
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!B || !D) return aviso('Só o líder mexe na forja da base do clã');
    if (nvBase(B.nv) < 4) return aviso('A forja chega no Nv 4 do clã');
    if (!B.forjaFora) return aviso('A forja já está na base: desmonte-a antes para mudar de lugar');
    if (contar(j.prog.mochila, 'obra_forja_cla') < 1) return aviso('Você não tem a forja na mochila');
    const h = nivelBase(B.nv).centro / 2, lx = Math.round((Number(x) - B.x) * 2) / 2, lz = Math.round((Number(z) - B.z) * 2) / 2;
    if (!Number.isFinite(lx) || !Number.isFinite(lz)) return;
    const motivo = this.motivoForja(B, lx, lz); if (motivo) return aviso(motivo);
    B.forjaP = [lx, lz]; delete B.forjaFora;
    tirar(j.prog.mochila, 'obra_forja_cla', 1);
    this.refazerBases(); if (this.terreno) this.refazerSolidosLotes(); this.salvarBases(); this.avisarBases(); this.avisarProg(j);
    aviso('Forja do clã de volta na base');
  },
  // por que a forja não cabe em (lx, lz) ('' = cabe): dentro do centro, sem bater no salão, nas torres, na mesa nem nos móveis do lote 1
  motivoForja(B, lx, lz) {
    const h = nivelBase(B.nv).centro / 2, g = 0.5;
    const R = [B.x + lx - 3.2 - g, B.z + lz - 3.2 - g, B.x + lx + 3.2 + g, B.z + lz + 3.2 + g]; // o telheiro com a fornalha, a bigorna e a bancada dentro
    if (R[0] < B.x - h + 1 || R[2] > B.x + h - 1 || R[1] < B.z - h + 1 || R[3] > B.z + h - 1) return 'A forja só vai dentro da área do clã (a cerca): chegue mais para o meio';
    const D = montarBase({ ...B, forjaFora: 1 }), bate = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    for (const o of D.pecas) {
      let b = null;
      if (o.m.startsWith('salao_')) b = [o.x - o.w / 2 - g, o.z - o.d / 2 - g, o.x + o.w / 2 + g, o.z + o.d / 2 + g];
      else if (VISUAL_BASE[o.m] && o.m !== 'forja') { const [w, d] = VISUAL_BASE[o.m]; b = [o.x - w / 2 - g, o.z - d / 2 - g, o.x + w / 2 + g, o.z + d / 2 + g]; }
      if (b && bate(R, b)) return 'Lugar ocupado pelo salão ou pela torre: escolha outro';
    }
    if (D.mesa && bate(R, [D.mesa.x - 1.9 - g, D.mesa.z - 0.7 - g, D.mesa.x + 1.9 + g, D.mesa.z + 0.7 + g])) return 'Lugar ocupado pela Mesa do Clã';
    if (D.bau && bate(R, [D.bau.x - 1 - g, D.bau.z - 0.7 - g, D.bau.x + 1 + g, D.bau.z + 0.7 + g])) return 'Lugar ocupado pelo Baú do Clã';
    const L = this.lotes?.get('q' + B.k.slice(0, 20) + '_1');
    for (const p of L?.pecas || []) if (p.k !== 'galpao' && bate(R, [p.x - 0.6, p.z - 0.6, p.x + 0.6, p.z + 0.6])) return 'Tem um móvel seu aí: tire-o antes';
    return '';
  },
  // O salão (castelo no Nv 6) é UM objeto como a bancada (André 2026-12-01: "pego, coloco, tiro, sem botão"): desmonta (item obra_salao_cla) e
  // põe de novo em qualquer lugar do centro da base. O Baú do Clã e a Mesa do Clã ficam na frente dele; os estandartes e barris vão junto.
  desmontarSalao(j, aviso) {
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!B || !D) return aviso('Só o líder mexe no salão da base do clã');
    if (B.salaoFora) return aviso('O salão já está na mochila');
    if (this.baseTravada?.(B)) return aviso('A taxa da base está atrasada: pague para mexer no salão');
    if (this.jantares?.has(B.k)) return aviso('Termine o jantar antes de desmontar o salão');
    const prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
    if (!guardar(prova, { k: 'obra_salao_cla', n: 1 })) return aviso('Mochila cheia: o salão não cabe');
    j.prog.mochila = prova;
    // os móveis de dentro do salão vão junto quando ele for posto de novo (André 2026-12-01, "Móveis vão junto com o castelo"):
    // guarda onde ele estava e quais móveis do lote 1 estavam lá dentro (porSalao muda os dois de lugar juntos)
    const Lm = this.lotes?.get('q' + B.k.slice(0, 20) + '_1'), Sd = D.salao;
    const dentro = (Lm?.pecas || []).filter((o) => this.moveComSalao(o, Sd.x, Sd.z, Sd.w, Sd.d)).map((o) => o.id);
    if (dentro.length) B.salaoMov = { x: Sd.x, z: Sd.z, ids: dentro.slice(0, 200) }; else delete B.salaoMov;
    B.salaoFora = 1;
    this.refazerBases(); if (this.terreno) this.refazerSolidosLotes(); this.salvarBases(); this.avisarBases(); this.avisarProg(j);
    aviso('Salão do clã: voltou para a mochila (ponha de volta pelo menu Construir, aba Clã)');
  },
  porSalao(j, x, z, aviso) {
    if (CIDADE.semBase) return aviso('A base virou cidade: construa pela aba Cidade');
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!B || !D) return aviso('Só o líder mexe no salão da base do clã');
    if (!B.salaoFora) return aviso('O salão já está na base: desmonte-o antes para mudar de lugar');
    if (contar(j.prog.mochila, 'obra_salao_cla') < 1) return aviso('Você não tem o salão na mochila');
    const lx = Math.round((Number(x) - B.x) * 2) / 2, lz = Math.round((Number(z) - B.z) * 2) / 2;
    if (!Number.isFinite(lx) || !Number.isFinite(lz)) return;
    const Lm = this.lotes?.get('q' + B.k.slice(0, 20) + '_1'), S0 = salaoDe(nvBase(B.nv));
    // sem a lista (salão desmontado antes da atualização que a guarda): usa o lugar onde ele estava (salaoP ou o de sempre) e leva o que está lá dentro
    const M = B.salaoMov || (() => { const [sx, sz] = salaoPos(B, nivelBase(B.nv).centro / 2, S0); return { x: B.x + sx, z: B.z + sz, ids: null }; })();
    // os móveis que estavam dentro (e ainda estão lá, no mesmo lugar) vão junto: não contam como "móvel no caminho"
    const vao = Lm ? Lm.pecas.filter((o) => (!M.ids || M.ids.includes(o.id)) && this.moveComSalao(o, M.x, M.z, S0.w, S0.d)) : [];
    const motivo = this.motivoSalao(B, lx, lz, new Set(vao.map((o) => o.id))); if (motivo) return aviso(motivo);
    B.salaoP = [lx, lz]; delete B.salaoFora; delete B.salaoX; delete B.salaoMov;
    tirar(j.prog.mochila, 'obra_salao_cla', 1);
    if (vao.length) { // a mesma posição lá dentro, no salão novo
      const dx = B.x + lx - M.x, dz = B.z + lz - M.z;
      for (const o of vao) { o.x = r2(o.x + dx); o.z = r2(o.z + dz); }
      this.avisarLote?.(Lm);
    }
    this.refazerBases(); if (this.terreno) this.refazerSolidosLotes(); this.salvarBases(); this.avisarBases(); this.avisarProg(j);
    aviso('Salão do clã de volta na base');
  },
  // Castelo e forja de volta (RESTAURAR_BASE, André 2026-12-01): na entrada da conta dele, uma vez por marca. Se o salão ou a forja
  // estão na mochila, voltam para o lugar guardado (salaoP/forjaP, que desmontar não apaga) e o item sai da mochila: nada duplica.
  restaurarBase(j) {
    const R = RESTAURAR_BASE, p = j.prog; if (!R?.v || p.devBase === R.v) return;
    const B = this.baseDe(j); if (!B || !this.basesDesenho?.[B.k]) return; // base ainda não carregou: tenta na próxima entrada
    const feito = [];
    if (B.salaoFora && contar(p.mochila, 'obra_salao_cla') >= 1) { tirar(p.mochila, 'obra_salao_cla', 1); delete B.salaoFora; delete B.salaoMov; feito.push('o castelo'); }
    if (B.forjaFora && contar(p.mochila, 'obra_forja_cla') >= 1) { tirar(p.mochila, 'obra_forja_cla', 1); delete B.forjaFora; feito.push('a forja'); }
    p.devBase = R.v; j.progSujo = true;
    if (!feito.length) return;
    this.refazerBases(); if (this.terreno) this.refazerSolidosLotes(); this.salvarBases(); this.avisarBases(); this.avisarProg?.(j);
    this.evento?.({ t: 'aviso', para: j.id, texto: `Base do clã: ${feito.join(' e ')} de volta no lugar de antes, com os móveis` });
  },
  // por que o salão não cabe em (lx, lz) ('' = cabe): dentro do centro, com o Baú e a Mesa do Clã na frente, sem bater na forja, nas torres nem nos móveis do lote 1
  // o móvel do lote 1 que está dentro do salão (centro x, z; w x d) e muda de lugar com ele: móvel (não fundação, parede nem galpão)
  moveComSalao(o, x, z, w, d) {
    return CONSTRUCOES[o.k]?.tipo === 'movel' && o.k !== 'galpao' && !String(o.k).endsWith('_cla') && Math.abs(o.x - x) < w / 2 && Math.abs(o.z - z) < d / 2;
  },
  motivoSalao(B, lx, lz, levando = null) {
    const h = nivelBase(B.nv).centro / 2, g = 0.5, S = salaoDe(nvBase(B.nv));
    const R = [B.x + lx - S.w / 2 - g, B.z + lz - S.d / 2 - g, B.x + lx + S.w / 2 + g, B.z + lz + S.d / 2 + g];
    // a borda sem a folga g (a folga é só para não encostar em outras coisas): o lugar de sempre, no fundo, encosta em -h + 1 e tem que valer
    // (André 2026-12-01: desmontou e não conseguia pôr de volta no mesmo lugar)
    if (R[0] + g < B.x - h + 1 - 0.01 || R[2] - g > B.x + h - 1 + 0.01 || R[1] + g < B.z - h + 1 - 0.01 || R[3] - g > B.z + h - 1 - 2.2 + 0.01) return 'O salão só vai dentro da área do clã (a cerca), com espaço para o Baú na frente: chegue mais para o meio';
    const D = montarBase({ ...B, salaoP: [lx, lz], salaoFora: 0 }), bate = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    for (const o of D.pecas) {
      if (o.m.startsWith('salao_') || o.m === 'cerca' || o.m === 'muro' || o.m === 'arco_muro' || o.m === 'aurora_portao') continue;
      const V = o.m === 'forja' ? [6.4, 6.4] : VISUAL_BASE[o.m];
      if (V && bate(R, [o.x - V[0] / 2 - g, o.z - V[1] / 2 - g, o.x + V[0] / 2 + g, o.z + V[1] / 2 + g])) return 'Lugar ocupado pela forja ou pela torre: escolha outro';
    }
    if (D.mesa && bate(R, [D.mesa.x - 1.9 - g, D.mesa.z - 0.7 - g, D.mesa.x + 1.9 + g, D.mesa.z + 0.7 + g])) return 'Lugar ocupado pela Mesa do Clã';
    const L = this.lotes?.get('q' + B.k.slice(0, 20) + '_1');
    for (const p of L?.pecas || []) if (p.k !== 'galpao' && !levando?.has(p.id) && bate(R, [p.x - 0.6, p.z - 0.6, p.x + 0.6, p.z + 0.6])) return 'Tem um móvel seu aí: tire-o antes';
    return '';
  },
  // o líder abre (acao 'abrir') ou fecha (acao 'fechar') o pedaço de cerca mais perto dele na paliçada da base
  // (André 2026-11-30: "poder botar mais aberturas de cerca"). Chave do pedaço = "lx,lz" a partir do centro da base.
  cercaBase(j, acao, aviso, ref = j) {
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!B || !D) return aviso('O clã ainda não tem base');
    if (this.baseTravada?.(B)) return aviso('A taxa da base está atrasada: pague para mexer na cerca');
    const aberta = B.vaos || [];
    const alvos = acao === 'fechar' ? aberta.map((k) => { const [lx, lz] = k.split(',').map(Number); return { k, x: B.x + lx, z: B.z + lz }; })
      : (D.pecas || []).filter((q) => (q.m === 'cerca' || q.m === 'muro') && q.ch).map((q) => ({ k: q.ch, x: q.x, z: q.z }));
    let melhor = null, dm = 3.5;
    for (const q of alvos) { const d = Math.hypot(q.x - ref.x, q.z - ref.z); if (d < dm) { dm = d; melhor = q; } }
    if (!melhor) return aviso(acao === 'fechar' ? 'Chegue perto do vão que quer fechar' : 'Chegue perto do pedaço de cerca que quer abrir');
    if (acao === 'fechar') B.vaos = aberta.filter((k) => k !== melhor.k);
    else { if (aberta.length >= CERCA_VAOS_MAX) return aviso(`Limite de ${CERCA_VAOS_MAX} vãos na cerca: feche um para abrir outro`); B.vaos = [...aberta, melhor.k]; }
    if (!B.vaos.length) delete B.vaos;
    this.refazerBases();
    if (this.terreno) this.refazerSolidosLotes();
    this.salvarBases();
    this.avisarBases();
    aviso(acao === 'fechar' ? 'Vão fechado: a cerca voltou' : `Vão aberto na cerca (${B.vaos.length}/${CERCA_VAOS_MAX})`);
    return true;
  },
  // A cerca (e o muro) é objeto como a bancada (André 2026-12-01, "sim"): o pedaço desmontado (modo Desmontar) vira o item obra_cerca_cla e
  // deixa um vão; o item fecha um vão (aba Clã). O muro de pedra: perto da paliçada, o botão Melhorar a cerca (cerca_base.gd) manda a ação 'muro' (4000 de ouro do cofre + 80 de pedra).
  desmontarCerca(j, x, z, aviso) {
    const prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
    if (!guardar(prova, { k: 'obra_cerca_cla', n: 1 })) return aviso('Mochila cheia: o pedaço de cerca não cabe');
    if (!this.cercaBase(j, 'abrir', aviso, { x: Number(x), z: Number(z) })) return;
    j.prog.mochila = prova;
    this.avisarProg(j);
  },
  porCerca(j, x, z, aviso) {
    if (CIDADE.semBase) return aviso('A base virou cidade: construa pela aba Cidade');
    if (contar(j.prog.mochila, 'obra_cerca_cla') < 1) return aviso('Você não tem pedaço de cerca na mochila: desmonte um da paliçada');
    if (!this.cercaBase(j, 'fechar', aviso, { x: Number(x), z: Number(z) })) return;
    tirar(j.prog.mochila, 'obra_cerca_cla', 1);
    this.avisarProg(j);
  },
  // o Arco do Muro (ARCO_MURO): põe no pedaço de muro mais perto de (x, z); desmontar o arco devolve o item e o muro volta inteiro
  porArco(j, x, z, aviso) {
    if (CIDADE.semBase) return aviso('A base virou cidade: construa pela aba Cidade');
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!B || !D) return aviso('O Arco do Muro vai no muro da base do seu clã');
    if (this.baseTravada?.(B)) return aviso('A taxa da base está atrasada: pague para mexer no muro');
    if (!B.muro) return aviso('O arco vai no muro de pedra: melhore a cerca para muro primeiro');
    if (contar(j.prog.mochila, 'obra_arco_cla') < 1) return aviso('Você não tem Arco do Muro na mochila: crie um no menu Construir, aba Clã');
    const arcos = B.arcos || [];
    if (arcos.length >= ARCO_MURO.max) return aviso(`Limite de ${ARCO_MURO.max} arcos no muro: desmonte um para pôr outro`);
    let melhor = null, dm = ARCO_MURO.perto;
    for (const q of D.pecas || []) if (q.m === 'muro' && q.ch) { const d = Math.hypot(q.x - Number(x), q.z - Number(z)); if (d < dm) { dm = d; melhor = q; } }
    if (!melhor) return aviso('Mire num pedaço do muro (a até 3 m) para pôr o arco');
    B.arcos = [...arcos, melhor.ch];
    tirar(j.prog.mochila, 'obra_arco_cla', 1);
    this.refazerBases(); if (this.terreno) this.refazerSolidosLotes(); this.salvarBases(); this.avisarBases(); this.avisarProg(j);
    aviso(`Arco no muro: agora dá para passar por ali (${B.arcos.length}/${ARCO_MURO.max})`);
  },
  desmontarArco(j, x, z, aviso) {
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!B || !D || !B.arcos?.length) return aviso('Mire num arco do muro da base do seu clã');
    if (this.baseTravada?.(B)) return aviso('A taxa da base está atrasada: pague para mexer no muro');
    let melhor = null, dm = ARCO_MURO.perto;
    for (const q of D.pecas || []) if (q.m === 'arco_muro') { const d = Math.hypot(q.x - Number(x), q.z - Number(z)); if (d < dm) { dm = d; melhor = q; } }
    if (!melhor) return aviso('Mire num arco do muro (a até 3 m)');
    const prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
    if (!guardar(prova, { k: 'obra_arco_cla', n: 1 })) return aviso('Mochila cheia: o arco não cabe');
    j.prog.mochila = prova;
    B.arcos = B.arcos.filter((k) => k !== melhor.ch); if (!B.arcos.length) delete B.arcos;
    this.refazerBases(); if (this.terreno) this.refazerSolidosLotes(); this.salvarBases(); this.avisarBases(); this.avisarProg(j);
    aviso('Arco do Muro: voltou para a mochila, o muro fechou de novo');
  },

  // onde está a Mesa do Clã da base: a da frente do salão ou, recolhida, a peça mesa_cla do lote 1 ({ x, z, ry, y })
  mesaBase(B) {
    const D = B && this.basesDesenho?.[B.k]; if (!D) return null;
    if (D.mesa) return D.mesa;
    const p = this.lotes?.get('q' + B.k.slice(0, 20) + '_1')?.pecas.find((o) => o.k === 'mesa_cla');
    if (!p) return null;
    // y: o chão onde a mesa está, com a fundação embaixo (André 2026-11-25: "vou poder pôr a fundação por baixo da mesa"):
    // a altura do lugar da cabeceira (fora do tampo, que é sólido); o app põe a comida e os pratos em cima daí
    const ry = r2(((p.r | 0) & 3) * Math.PI / 2), cx = p.x + Math.cos(ry) * JANTAR.lugares[0][0], cz = p.z - Math.sin(ry) * JANTAR.lugares[0][0];
    return { x: p.x, z: p.z, ry, y: r2(this.terreno ? this.terreno.altura(cx, cz) : 0), peca: p.id };
  },
  // o líder recolhe a mesa da frente do salão: vira a peça mesa_cla na mochila (põe onde quiser na base, como o baú)
  recolherMesaBase(j, aviso) {
    // na cidade também (André 2026-12-18: "preciso poder remover ou mudar de lugar a mesa de jantar do clã")
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!D?.mesa) return aviso('Essa mesa já foi recolhida');
    if (this.jantares?.has(B.k)) return aviso('Termine o jantar antes de mudar a mesa de lugar');
    if (Math.hypot(D.mesa.x - j.x, D.mesa.z - j.z) > JANTAR.perto) return aviso('Chegue perto da Mesa do Clã');
    const prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
    if (!guardar(prova, { k: 'obra_mesa_cla', n: 1 })) return aviso('Mochila cheia: a mesa não cabe');
    j.prog.mochila = prova;
    B.mesaSolta = 1;
    this.avisarBases();
    this.avisarProg(j);
    aviso(CIDADE.semBase ? 'Mesa do Clã recolhida: está na mochila. Ponha onde quiser na cidade (martelo, Móveis)' : 'Mesa do Clã recolhida: está na mochila. Ponha onde quiser na base (martelo, Móveis)');
  },
  // ---------- dentro da área do próprio clã (André 2026-12-03) ----------
  // "Quando eu tô dentro do clã, tudo que tiver no Baú do Clã eu consigo craftar, mexer nos fornos... e a opção Criar também,
  // mesmo que não seja na bancada; mas tem que estar dentro do clã." Área = o centro do nível de agora + os lotes abertos
  // (a mesma da área segura, AREAS_SEGURAS_BASE). Vale igual para jogador e bot (recruta, membro e líder de clã bot).
  // André 2026-12-03 (depois): o Criar que não pede estação vale em qualquer lugar da base; o que é feito NA bancada/bigorna/
  // fogão continua só colado nela (estacaoPerto de sempre). Só o Baú do Clã é que vale na base toda.
  // Devolve { B: a base, K: o clã para bauDoCla } ou null.
  dentroDaBaseCla(j) {
    if (!j || j.robo || j.morto) return null;
    let B = null, K = null;
    if (!j.bot) { if (j.conta == null) return null; B = this.baseDe(j); K = { conta: j.conta }; }
    else {
      K = claDoBot(this, this.amigoIaDe?.(j)); if (!K) return null; // todo bot igual (shared/regra-bot.js)
      B = baseDoClaBot(this, K);
    }
    const D = B && this.basesDesenho?.[B.k]; if (!D) return null;
    const hc = D.centro / 2, x = j.x, z = j.z;
    const dentro = (Math.abs(x - B.x) <= hc && Math.abs(z - B.z) <= hc) || (D.lotes || []).some((L) => x >= L.x0 && x <= L.x1 && z >= L.z0 && z <= L.z1);
    return dentro ? { B, K } : null;
  },
  fornalhaBasePerto(j) {
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k];
    return D?.forja && Math.hypot(D.forja.fx - j.x, D.forja.fz - j.z) <= B_().forjaPerto ? { id: 'base_fornalha', k: 'fornalha', nome: 'Fornalha do clã', x: D.forja.fx, z: D.forja.fz, base: B.k } : null;
  },
  bancadaBasePerto(j) { // a bancada da forja da base do clã (André 2026-12-01: fornalha, bigorna e bancada num objeto só)
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k];
    return D?.forja?.bx != null && Math.hypot(D.forja.bx - j.x, D.forja.bz - j.z) <= B_().forjaPerto + 0.6 ? { x: D.forja.bx, z: D.forja.bz, k: 'bancada', base: B.k } : null;
  },
  forjaBasePerto(j) {
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k];
    return D?.forja && Math.hypot(D.forja.x - j.x, D.forja.z - j.z) <= B_().forjaPerto ? { x: D.forja.x, z: D.forja.z, k: 'bigorna', base: B.k } : null;
  },
  // ---------- as casas de antes voltam para o dono (André 2026-11-22: "Tudo pode remover as casas") ----------
  // Cada terreno de jogador fora da base sai do mapa. O dono recebe o preço do terreno em ouro e as peças na mochila
  // (obra_ de cada uma) e o que estava na fornalha; o baú particular, o Baú do Clã e o nível do baú passam para o lote 1
  // da base dele quando ela existir (até lá ficam guardados). Quem está fora do jogo recebe ao entrar (tabela mundo
  // 'devolucoes'). Os terrenos dos bots (Cecília, Dario) também saem (André 2026-11-22: "Não vai existir mais casa de bot
  // nenhum... todo mundo vai ter uma base"): o progresso deles (L.amiga) vai para a tabela mundo e a casa nasce de novo
  // no lote deles na base do clã bot.
  resetTerrenos() {
    const bots = new Set([...AMIGOS_VIRTUAIS, ...RIVAIS].map((d) => d.conta).filter(Boolean));
    let n = 0;
    for (const L of [...this.lotes.values()]) {
      if (!L.dono || L.def.baseK) continue;
      if (bots.has(L.dono) || /^[ar]:/.test(String(L.dono))) { this.soltarLoteBot(L); n++; continue; }
      this.devolverTerreno(L); n++;
    }
    if (n) this.refazerSolidosLotes();
    return n;
  },
  soltarLoteBot(L) {
    const d = [...AMIGOS_VIRTUAIS, ...RIVAIS].find((o) => o.conta === L.dono);
    if (d && L.amiga?.prog) { (this.npcSalvos ||= new Map()).set(d.id, L.amiga); (this.npcsMudados ||= new Set()).add(d.id); }
    this.lotes.delete(L.def.id); this.lotesMudados.delete(L.def.id); this.lotesSoltos.add(L.def.id);
    this.evento({ t: 'lote', lote: L.def.id, dono: null });
  },
  devolverTerreno(L) {
    const conta = L.dono, D = (this.devolucoes ||= {})[conta] ||= { ouro: 0, itens: [] };
    D.ouro += precoTerreno(L.def.x1 - L.def.x0, L.def.z1 - L.def.z0);
    for (const p of L.pecas) D.itens.push({ k: 'obra_' + p.k, n: 1 });
    for (const F of Object.values(L.fornos || {})) for (const o of [F?.comb, F?.ent, F?.sai]) if (o?.k && o.n > 0) D.itens.push({ k: o.k, n: o.n });
    const junta = (a, b) => [...(a || []), ...(b || []).filter(Boolean)];
    if (L.bau?.some(Boolean)) D.bau = junta(D.bau, L.bau);
    if (L.bauCla?.some(Boolean)) D.bauCla = junta(D.bauCla, L.bauCla);
    if (L.bauNv) D.bauNv = Math.max(D.bauNv | 0, L.bauNv);
    for (const B of Object.values(L.baus || {})) { // baús independentes (2026-11-27): tudo vai junto, o maior tamanho também
      if (B.it?.some(Boolean)) D.bau = junta(D.bau, B.it);
      if (B.nv) D.bauNv = Math.max(D.bauNv | 0, B.nv);
    }
    D.texto = 'A sua casa antiga foi devolvida (agora a casa fica na base do clã)';
    this.lotes.delete(L.def.id); this.lotesMudados.delete(L.def.id); this.lotesSoltos.add(L.def.id);
    this.evento({ t: 'lote', lote: L.def.id, dono: null });
    const j = [...this.jogadores.values()].find((o) => !o.bot && o.conta === conta);
    if (j) { this.evento({ t: 'meuLote', para: j.id, lote: '' }); this.entregarDevolucao(j); }
    this.salvarDevolucoes();
  },
  salvarDevolucoes() { if (this.aoDevolucoes) this.aoDevolucoes(this.devolucoes || {}); },
  carregarDevolucoes(est) { this.devolucoes = est && typeof est === 'object' ? est : {}; },
  // entrega o que dá: ouro e itens na mochila (o resto espera espaço); baús vão para o lote da base
  entregarDevolucao(j) {
    const D = this.devolucoes?.[j?.conta]; if (!D || j.bot) return;
    const p = j.prog, msg = [];
    if (D.ouro > 0) { p.ouro = (p.ouro | 0) + D.ouro; this.caixa?.(j, 'terrenoVolta', D.ouro); msg.push(`${D.ouro} de ouro`); D.ouro = 0; }
    const sobra = [];
    for (const o of D.itens || []) if (!guardar(p.mochila, { ...o })) sobra.push(o);
    if ((D.itens || []).length > sobra.length) msg.push('as peças na mochila');
    D.itens = sobra;
    const L = this.loteDaConta(j.conta);
    if (L?.def.baseK && (D.bau || D.bauCla || D.bauNv)) {
      if (D.bauNv) L.bauNv = Math.max(L.bauNv | 0, Math.min(BAU.niveis.length - 1, D.bauNv));
      const encher = (lista, n) => { const b = Array.from({ length: n }, (_, i) => (lista?.[i] ? { ...lista[i] } : null)); return b; };
      if (D.bau) { const b = encher(L.bau, bauLugares(L.bauNv | 0)), resto = []; for (const o of D.bau) if (!guardar(b, { ...o })) resto.push(o); L.bau = b; D.bau = resto.length ? resto : null; }
      this.arrumarBausLote?.(L); // vai para o baú mais antigo do lote (shared/simulacao.js arrumarBaus)
      if (D.bauCla) { const b = encher(L.bauCla, Math.max(CLA.bauCla, L.bauCla?.length | 0)), resto = []; for (const o of D.bauCla) if (!guardar(b, { ...o })) resto.push(o); L.bauCla = b; D.bauCla = resto.length ? resto : null; }
      D.bauNv = 0; this.lotesMudados.add(L.def.id);
      msg.push('os baús no lote da base');
    }
    if (msg.length) this.evento({ t: 'aviso', para: j.id, texto: `${D.texto || 'Devolução'}: ${msg.join(', ')}` + (sobra.length ? `. Mochila cheia: ${sobra.length} peças esperam espaço` : '') + (D.bau || D.bauCla ? '. Os baús esperam o lote 1 da sua base' : '') });
    if (!D.ouro && !D.itens.length && !D.bau && !D.bauCla && !D.bauNv) delete this.devolucoes[j.conta];
    this.avisarProg(j);
    this.salvarDevolucoes();
  },
  // ---------- clãs bot: o líder funda a base em volta da vila da raça e paga a taxa ----------
  passoBasesNpc() {
    this.basesCla ||= {};
    let mudou = false, era = false;
    for (const C of CLAS_NPC) {
      const k = 'n' + C.id, E = this.clasNpc?.[C.id]; if (!E) continue;
      let B = this.basesCla[k];
      if (!B) {
        const casa = RACAS[C.raca]?.casa || (C.raca === 'chama' ? { x: -6, z: 1 } : { x: 546, z: 43 });
        const p = acharLugarBase(casa.x, casa.z, C.raca, Object.values(this.basesCla)); if (!p) continue;
        const nomeL = this.amigosIa?.find((x) => x.AMIGA.id === C.lider)?.AMIGA.nome || C.lider;
        B = this.basesCla[k] = { k, x: p.x, z: p.z, raca: C.raca, n: C.n, dono: 'npc:' + C.lider, nomeDono: nomeL, nv: E.nv || 1, taxa: Date.now(), c: Date.now(), donos: {} };
        if (CIDADE.semBase) this.novaCidadeObra?.(B); // a Casa do Governador nasce em obra (o líder bot entrega do baú)
        mudou = true;
      }
      if (B.nv !== (E.nv || 1)) { B.nv = E.nv || 1; mudou = true; era = true; }
      const nome = (id) => this.amigosIa?.find((x) => x.AMIGA.id === id)?.AMIGA.nome || id;
      if (this.distribuirLotes(B, [...fixosNpc(C, E).map((id) => ({ id, nome: nome(id) })), ...E.m.map((m) => ({ id: m.id, nome: m.nome }))])) mudou = true;
      const L = this.liderNpc?.(C);
      if (L && this.pagarBase(B, (v) => (this.pagarCofreNpc ? this.pagarCofreNpc(E, L, v) : (L.prog.ouro | 0) >= v && !!(L.prog.ouro -= v, 1)))) mudou = true; // do cofre do clã primeiro (André 2026-12-01)
    }
    if (era) { this.refazerBases(); if (this.terreno) this.refazerSolidosLotes?.(); } // a terra da cidade cresceu: o platô cresce junto
    // a casa da Cecília e do Dario no lote deles da base (cria o lote quando a base e o lugar dele existem)
    if (mudou) this.avisarBases();
    for (const a of this.amigosIa || []) if ((a.AMIGA.terreno || (NPC_CASA_BASE.ligado && a.amiga && a.fazTarefasDef?.())) && !a.loteDaAmiga()) a.loteDaAmiga(true); // e todo bot de clã no mundo (NPC_CASA_BASE)
  },
};
