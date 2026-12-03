// Primeira dungeon (pedido do André 2026-11-06): uma caverna que entra na montanha grande, perto da vila.
// "Eu queria que a dungeon não fosse uma recarrega... que a passagem fosse suave, como se ela fosse uma extensão do mapa."
//
// Como funciona sem tela de carregamento: a caverna é um túnel de verdade no mesmo mundo, por baixo da montanha
// (shared/relevo.js). O túnel é uma linha (CAVERNA.linha) com largura, altura do teto e altura do chão em cada ponto.
// Dentro do túnel (e abaixo do teto dele) o chão é o da caverna; fora dele, a montanha de sempre. Por isso as paredes
// saem de graça: um passo para fora do túnel bate na rocha da montanha (alta demais para subir).
// Servidor (shared/terreno.js altura), site e Godot (godot-prototipo/terreno.gd) fazem a mesma conta; o Godot recebe as
// amostras prontas pelo mundo.json e desenha a caverna aos poucos quando o herói chega perto (godot-prototipo/caverna.gd).
//
// O conteúdo da dungeon (NPC do passe, passe, monstros de cada sala) fica em shared/dados.js (CAVERNA_DUNGEON).

// pontos do meio do túnel (x, z), de fora para dentro. l = meia largura andável (m), teto = altura do teto acima do chão.
// Entra pelo pé do paredão sudoeste (onde a encosta fica íngreme de repente) e vai para nordeste, por baixo do maciço.
export const CAVERNA = {
  id: 'caverna_montanha',
  nome: 'Caverna da Montanha',
  // André 2026-12-03 (remoção aprovada: "modificar todas na parte interna, todas, sem exceção"): o túnel agora é só a
  // entrada até o selo e um pouco depois; dali para dentro começa a Fenda do Warrok (shared/dungeon.js, grade larga).
  // Antes: 12 pontos até (201, -80) com 3 salas (Galeria dos Golens, Poço dos Maws, Trono do Warrok).
  linha: [
    [148.75, -27.3], [153.4, -30.4], [158.6, -33.6], [164, -37], [167.5, -39.6],
  ],
  salas: [],
  corredor: { l: 2.1, teto: 4.2 }, // meia largura e teto do túnel entre as salas
  boca: { l: 2.6, teto: 4.6 }, // a boca é um pouco maior que o corredor
  porta: 5.5, // s da porta (portão com o selo): dali para dentro só com o passe
  // o chão: na boca (s = 0, pé do paredão) é a própria encosta, inclinada de lado como ela (incl some em 4 m); depois
  // desce devagar até o fundo. A rocha por cima da boca é BOCA_CAVERNA (shared/relevo.js).
  chao: { fundo: 1.6 },
  passo: 1, // metros entre amostras
  folga: 0.35, // a parede fica isso além da beira andável (o corpo não entra na rocha)
};

const suave = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

// curva suave (Catmull-Rom) pela linha, amostrada a cada CAVERNA.passo metros pelo comprimento
// def = a caverna (CAVERNA ou uma das cavernas do mundo grande, shared/mundo.js CAVERNAS_MUNDO)
function amostrar(alturaDoMonte, def = CAVERNA) {
  const P = def.linha, fino = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < 20; k++) {
      const t = k / 20, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      fino.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  fino.push(P[P.length - 1]);
  const acum = [0];
  for (let i = 1; i < fino.length; i++) acum.push(acum[i - 1] + Math.hypot(fino[i][0] - fino[i - 1][0], fino[i][1] - fino[i - 1][1]));
  const total = acum[acum.length - 1], n = Math.floor(total / def.passo) + 1, out = [];
  let j = 0;
  // chão na boca = a encosta ali (no meio), e quanto ela pende para o lado (incl: metros por metro, + sobe à esquerda)
  const d0 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), ex = -(P[1][1] - P[0][1]) / d0, ez = (P[1][0] - P[0][0]) / d0;
  // (as cavernas do mundo grande trazem y0: a boca fica no chão plano da frente, sem inclinação de lado)
  const y0 = def.y0 ?? alturaDoMonte(P[0][0], P[0][1]);
  const incl0 = def.y0 != null ? 0 : (alturaDoMonte(P[0][0] + ex * 2.4, P[0][1] + ez * 2.4) - alturaDoMonte(P[0][0] - ex * 2.4, P[0][1] - ez * 2.4)) / 4.8;
  for (let k = 0; k < n; k++) {
    const s = k * def.passo;
    while (j < acum.length - 2 && acum[j + 1] < s) j++;
    const u = (s - acum[j]) / ((acum[j + 1] - acum[j]) || 1);
    const x = fino[j][0] + (fino[j + 1][0] - fino[j][0]) * u, z = fino[j][1] + (fino[j + 1][1] - fino[j][1]) * u;
    // largura e teto: corredor, boca no começo e as salas (sobe e desce suave, sem degrau)
    let l = def.corredor.l, teto = def.corredor.teto;
    const b = 1 - suave(0, 3, s);
    l += (def.boca.l - l) * b; teto += (def.boca.teto - teto) * b;
    for (const S of def.salas) {
      const k2 = 1 - suave(S.r, S.r + 5, Math.abs(s - S.s));
      l = Math.max(l, def.corredor.l + (S.l - def.corredor.l) * k2);
      teto = Math.max(teto, def.corredor.teto + (S.teto - def.corredor.teto) * k2);
    }
    // chão: na boca acompanha a encosta (sem degrau na entrada); depois desce até o fundo (fundo = altura certa; ou
    // desce = metros abaixo da boca, nas cavernas do mundo grande)
    const fundo = def.chao.desce != null ? y0 - def.chao.desce : def.chao.fundo;
    const desce = suave(3, total, s), y = y0 + (fundo - y0) * desce;
    out.push({ s, x, z, y, l, teto, incl: +(incl0 * (1 - suave(0, 4, s))).toFixed(4) });
  }
  // direção (tangente) de cada amostra
  for (let k = 0; k < out.length; k++) {
    const a = out[Math.max(0, k - 1)], c = out[Math.min(out.length - 1, k + 1)], d = Math.hypot(c.x - a.x, c.z - a.z) || 1;
    out[k].dx = (c.x - a.x) / d; out[k].dz = (c.z - a.z) / d;
  }
  return out;
}

// Monta as amostras e a grade de busca (4 m). alturaDoMonte(x, z) = a montanha (shared/relevo.js alturaMontanha).
export function montarCaverna(alturaDoMonte, def = CAVERNA) {
  const A = amostrar(alturaDoMonte, def), G = 4, grade = new Map();
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let k = 0; k < A.length - 1; k++) {
    const a = A[k], b = A[k + 1], m = Math.max(a.l, b.l) + def.folga + 1;
    const ax = Math.min(a.x, b.x) - m, bx = Math.max(a.x, b.x) + m, az = Math.min(a.z, b.z) - m, bz = Math.max(a.z, b.z) + m;
    x0 = Math.min(x0, ax); z0 = Math.min(z0, az); x1 = Math.max(x1, bx); z1 = Math.max(z1, bz);
    for (let i = Math.floor(ax / G); i <= Math.floor(bx / G); i++) for (let j = Math.floor(az / G); j <= Math.floor(bz / G); j++) {
      const key = i * 10007 + j; if (!grade.has(key)) grade.set(key, []); grade.get(key).push(k);
    }
  }
  return { id: def.id, def, amostras: A, grade, G, caixa: [x0, z0, x1, z1], total: A[A.length - 1].s };
}

// Onde (x, z) cai no túnel: { s, y (chão), l, teto, lado (distância ao meio, com sinal), d } do trecho mais perto que
// cobre o ponto, ou null fora da caverna. extra = metros além da beira andável (0 = só onde se anda).
export function noTunel(C, x, z, extra = 0) {
  if (x < C.caixa[0] || x > C.caixa[2] || z < C.caixa[1] || z > C.caixa[3]) return null;
  const l = C.grade.get(Math.floor(x / C.G) * 10007 + Math.floor(z / C.G)); if (!l) return null;
  const A = C.amostras;
  let melhor = null, md = Infinity;
  for (const k of l) {
    const a = A[k], b = A[k + 1], vx = b.x - a.x, vz = b.z - a.z, l2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / l2));
    const px = a.x + vx * t, pz = a.z + vz * t, d = Math.hypot(x - px, z - pz);
    if (d < md) { md = d; melhor = { k, t, px, pz, d }; }
  }
  if (!melhor) return null;
  const a = A[melhor.k], b = A[melhor.k + 1], t = melhor.t, lm = a.l + (b.l - a.l) * t;
  // pontas do túnel: antes da primeira amostra e depois da última não tem caverna (o fundo é parede)
  if (melhor.d > lm + extra) return null;
  if ((melhor.k === 0 && t <= 0) || (melhor.k === A.length - 2 && t >= 1)) {
    const fim = melhor.k === 0 ? a : b, ux = (x - fim.x), uz = (z - fim.z);
    if (melhor.k === 0 ? ux * fim.dx + uz * fim.dz < 0 : ux * fim.dx + uz * fim.dz > 0) return null;
  }
  const lado = (x - melhor.px) * -(b.z - a.z) + (z - melhor.pz) * (b.x - a.x); // + à esquerda
  const ld = Math.sign(lado) * melhor.d, incl = a.incl + (b.incl - a.incl) * t;
  return { s: a.s + (b.s - a.s) * t, y: a.y + (b.y - a.y) * t + incl * ld, l: lm, teto: a.teto + (b.teto - a.teto) * t, d: melhor.d, lado: ld };
}

// Chão da caverna em (x, z) para quem está na altura y (pés), ou null: fora do túnel, ou bem acima do teto dele (quem
// anda por cima, na encosta da montanha, continua lá em cima). y = Infinity (sem altura) = de fora.
export function chaoDaCaverna(C, x, z, y = Infinity) {
  const c = noTunel(C, x, z); if (!c) return null;
  if (!(y < c.y + c.teto - 0.2)) return null;
  return c.y;
}
// (x, z, y) está dentro da caverna (no túnel e abaixo do teto)? Com s maior que CAVERNA.porta = passou da porta.
export function dentroDaCaverna(C, x, z, y) {
  const c = noTunel(C, x, z); if (!c || !(y < c.y + c.teto - 0.2)) return null;
  return c;
}

import { alturaMontanha } from './relevo.js';
import { DUNGEONS_GRADE, noDungeon, dentroDeDungeon } from './dungeon.js';
// o túnel de verdade (amostras e grade), igual no servidor, no site e no mundo.json do Godot
export const TUNEL = montarCaverna(alturaMontanha);
// o túnel de antes (até 2026-12-03, 12 pontos e 3 salas): só para o lado de FORA continuar igual (as árvores e o mato
// que o sorteio tirava de cima dele continuam fora). Ninguém anda nele.
export const TUNEL_ANTIGO = montarCaverna(alturaMontanha, { ...CAVERNA, linha: [
  [148.75, -27.3], [153.4, -30.4], [158.6, -33.6], [164, -37], [170, -41.5], [175.5, -46.5],
  [180, -52], [185.5, -58], [191, -63.5], [195.5, -69.5], [199.5, -76.5], [201, -80],
], salas: [{ id: 'sala1', s: 26.5, r: 7, l: 6, teto: 6.6 }, { id: 'sala2', s: 46.5, r: 6, l: 6.5, teto: 7 }, { id: 'sala3', s: 68, r: 4.5, l: 7.5, teto: 8.4 }] });

// Todas as cavernas (2026-11-09, André: "cavernas nas montanhas"): a da dungeon (TUNEL) e as do mundo grande, que
// shared/dados.js monta depois da grade do mundo (registrarTunel). O chão e o teto de quem está em qualquer uma.
export const TUNEIS = [TUNEL];
export function registrarTunel(C) { TUNEIS.push(C); return C; }
// o trecho do túnel em (x, z), em qualquer caverna (com C = a caverna), ou null
export function noTuneis(x, z, extra = 0) {
  for (const C of TUNEIS) { const c = noTunel(C, x, z, extra); if (c) { c.C = C; return c; } }
  return null;
}
export function chaoDosTuneis(x, z, y = Infinity) {
  let h = null;
  for (const C of TUNEIS) { const v = chaoDaCaverna(C, x, z, y); if (v != null && (h == null || v < h)) h = v; }
  // dungeons de grade (shared/dungeon.js, André 2026-12-03): o chão delas vale para quem está abaixo do teto
  for (const D of DUNGEONS_GRADE) { const c = noDungeon(D, x, z); if (c && y < c.topo - 0.2 && (h == null || c.y < h)) h = c.y; }
  return h;
}
export function dentroDosTuneis(x, z, y) {
  for (const C of TUNEIS) { const c = dentroDaCaverna(C, x, z, y); if (c) { c.C = C; return c; } }
  const d = dentroDeDungeon(x, z, y); if (d) return d; // { y, teto, topo, D }
  return null;
}
// ponto do túnel a "s" metros da entrada, "lado" metros para a esquerda (+) ou direita (-) do meio, com o chão ali
export function pontoDoTunel(s, lado = 0, C = TUNEL) {
  const A = C.amostras, k = Math.max(0, Math.min(A.length - 2, Math.floor(s / C.def.passo))), a = A[k], b = A[k + 1];
  const t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
  const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, dx = a.dx + (b.dx - a.dx) * t, dz = a.dz + (b.dz - a.dz) * t, d = Math.hypot(dx, dz) || 1;
  return { x: x - (dz / d) * lado, z: z + (dx / d) * lado, y: a.y + (b.y - a.y) * t + (a.incl + (b.incl - a.incl) * t) * lado, dx: dx / d, dz: dz / d, l: a.l + (b.l - a.l) * t };
}
