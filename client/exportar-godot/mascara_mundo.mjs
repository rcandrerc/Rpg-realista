// Ferramenta (chamada pelo mundo.mjs): grava godot-prototipo/relevo/mundo_mascara.png, ESC m por pixel do mundo grande.
// Mapa novo (2026-12-23): o mundo ficou 5,5 x 3,7 km; a 1 m por pixel eram 20 milhões de pixels (60 MB na placa do
// celular). Com 2 m por pixel ficam 5 milhões; os shaders leem pela área (mascara_area), então nada muda neles.
// 2026-11-09 (André: "do lado direito a transição certinha, terra, grama; do lado esquerdo uma brutalidade reta" e "um
// quadrado perfeito que era o mapa antigo"):
// R = estradas e trilhas do mundo, com a borda macia dos dois lados (antes era a cor do vértice da grade de 4 m: a borda
//     caía conforme a grade, macia de um lado e reta do outro). terreno_mundo.gdshader e chao.gdshader leem daqui.
// G = o mapa andável de hoje (borda macia de 4 m): o minimapa só desenha o minimapa.png de hoje aí dentro.
// B = onde a grade do mundo é o mapa de hoje (altura 0): o chão plano (chao.gdshader) só existe aí; fora, o chão do
//     mundo (sem o quadrado do chão antigo).
// A = onde a beira baixa é praia de areia (255) e onde é terra de grama (128 = longe do mar). Nunca 0: o importador do
//     Godot mexe na cor do ponto transparente. André 2026-12-26 (fazenda da Clareira): "deveria ser a área mais rica,
//     bonita e fértil e é um terreno arenoso esquisito": o chão do mundo pintava areia em toda altura até 1,3 m, e o
//     terreno baixo em volta do mapa de hoje (3 hectares, sem mar perto) virava um anel de areia.
import { dentroDoMapa } from '../../shared/mapa.js';
import { png } from './longe.mjs';

export function gerarMascaraMundo(G, estradas, M, cavernas = []) {
  const hoje = { areas: M.areas, corredores: M.corredores, raio: M.raio };
  const ESC = (G.nx - 1) * (G.nz - 1) * G.passo * G.passo > 8e6 ? 2 : 1;
  const W = Math.floor((G.nx - 1) * G.passo / ESC) + 1, H = Math.floor((G.nz - 1) * G.passo / ESC) + 1;
  const R = new Float32Array(W * H), Gc = new Float32Array(W * H), B = new Float32Array(W * H);
  // B: altura 0 da grade, bilinear (o limiar 0,5 no shader cai entre o ponto 0 e o vizinho)
  const zero = (i, j) => (G.h[Math.min(G.nz - 1, j) * G.nx + Math.min(G.nx - 1, i)] === 0 ? 1 : 0);
  let x0 = W, x1 = 0, z0 = H, z1 = 0;
  for (let pz = 0; pz < H; pz++) for (let px = 0; px < W; px++) {
    const fx = px * ESC / G.passo, fz = pz * ESC / G.passo, i = Math.floor(fx), j = Math.floor(fz), ax = fx - i, az = fz - j;
    const v = (zero(i, j) * (1 - ax) + zero(i + 1, j) * ax) * (1 - az) + (zero(i, j + 1) * (1 - ax) + zero(i + 1, j + 1) * ax) * az;
    B[pz * W + px] = v;
    if (v > 0) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); }
  }
  // G: dentro do mapa andável de hoje, com 4 m de passagem macia
  for (let pz = z0; pz <= z1; pz++) for (let px = x0; px <= x1; px++) {
    if (B[pz * W + px] <= 0) continue;
    const x = G.x0 + px * ESC, z = G.z0 + pz * ESC;
    Gc[pz * W + px] = dentroDoMapa(hoje, x, z, 2) ? 1 : dentroDoMapa(hoje, x, z, 0) ? 0.66 : dentroDoMapa(hoje, x, z, -2) ? 0.33 : 0;
  }
  // R: cada estrada (4 m) e trilha (2,6 m) pela curva, com 1,6 m de borda macia dos dois lados
  const pintar = (cx, cz, meia) => {
    const borda = 1.6, alc = (meia + borda) / ESC, ci = (cx - G.x0) / ESC, cj = (cz - G.z0) / ESC;
    for (let pz = Math.max(0, Math.floor(cj - alc)); pz <= Math.min(H - 1, Math.ceil(cj + alc)); pz++)
      for (let px = Math.max(0, Math.floor(ci - alc)); px <= Math.min(W - 1, Math.ceil(ci + alc)); px++) {
        const d = Math.hypot(px - ci, pz - cj) * ESC, t = Math.min(1, Math.max(0, (d - meia + borda * 0.5) / borda)), v = 1 - t * t * (3 - 2 * t);
        const k = pz * W + px; if (v > R[k]) R[k] = v;
      }
  };
  // 2026-12-24 (print do André na chegada da estradinha da cidade): com 2 m por pixel a trilha de 2,6 m caía entre os
  // pixels e virava uma fila de manchas; com 3,4 m ela sai contínua (só a pintura; o chão e o andar não mudam)
  const minimo = ESC > 1 ? 1.7 : 0;
  for (const E of estradas) for (const [cx, cz] of E.curva) pintar(cx, cz, Math.max((E.larg || 4) / 2, minimo));
  // 2026-12-08 (revisão do mapa): estrada do mundo que termina dentro do mapa de hoje a poucos metros de uma trilha dele
  // (e_leste parava na grama, 13 m antes da trilha): uma ponta de terra curva, afinando da largura da estrada até a da
  // trilha, liga as duas. Só a pintura do chão: a altura e o andar não mudam (o trecho já é andável).
  for (const E of estradas) {
    const c = E.curva; if (!c || c.length < 2) continue;
    for (const [p, q] of [[c[c.length - 1], c[c.length - 2]], [c[0], c[1]]]) {
      const alvo = trilhaPerto(M, p[0], p[1]);
      if (!alvo || alvo.d < 2.5 || alvo.d > 20) continue;
      if (!dentroDoMapa(hoje, (p[0] + alvo.x) / 2, (p[1] + alvo.z) / 2, 0)) continue;
      const tl = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, kx = p[0] + (p[0] - q[0]) / tl * alvo.d * 0.5, kz = p[1] + (p[1] - q[1]) / tl * alvo.d * 0.5;
      const n = Math.ceil(alvo.d * 2);
      for (let s = 0; s <= n; s++) {
        const t = s / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
        const cx = a * p[0] + b * kx + d * alvo.x, cz = a * p[1] + b * kz + d * alvo.z;
        pintar(cx, cz, ((E.larg || 4) * (1 - t) + Math.max(1.6, alvo.larg) * t) / 2);
      }
    }
  }
  // 2026-12-08 (revisão do mapa): a trilha de cada caverna do mundo parava no meio da frente plana, ~9 m antes da boca
  // (grama até a rocha, sem chão batido de quem entra e sai). Continua a terra da ponta da trilha até 1,5 m para dentro
  // da boca, alargando até a largura dela. Só a pintura do chão.
  for (const D of cavernas) {
    const E = estradas.find((e) => e.id === 't_' + D.id), b = D.boca, dir = D.dir;
    if (!E || !b || !dir) continue;
    const c = E.curva, p = [c[0], c[c.length - 1]].sort((u, v) => Math.hypot(u[0] - b[0], u[1] - b[1]) - Math.hypot(v[0] - b[0], v[1] - b[1]))[0];
    const fx = b[0] + dir[0] * 1.5, fz = b[1] + dir[1] * 1.5, d = Math.hypot(fx - p[0], fz - p[1]), n = Math.ceil(d * 2);
    // curva (Bézier) que chega reta na boca, vinda de frente: sem o "V" onde a trilha chegava de lado (Gruta da Ilha)
    const kx = b[0] - dir[0] * d * 0.6, kz = b[1] - dir[1] * d * 0.6;
    for (let s = 0; s <= n; s++) {
      const t = s / n, a = (1 - t) * (1 - t), m = 2 * (1 - t) * t, q = t * t;
      pintar(a * p[0] + m * kx + q * fx, a * p[1] + m * kz + q * fz, ((E.larg || 2.6) * (1 - t) + 2.8 * t) / 2);
    }
  }
  const A = longeDoMar(G);
  const linhas = Buffer.alloc(H * (W * 4 + 1));
  for (let j = 0; j < H; j++) {
    linhas[j * (W * 4 + 1)] = 0;
    for (let i = 0; i < W; i++) { const o = j * (W * 4 + 1) + 1 + i * 4, k = j * W + i; linhas[o] = Math.round(R[k] * 255); linhas[o + 1] = Math.round(Gc[k] * 255); linhas[o + 2] = Math.round(B[k] * 255); linhas[o + 3] = Math.round(255 - 127 * bilinear(A, G, i * ESC / G.passo, j * ESC / G.passo)); }
  }
  return { png: png(W, H, linhas), x0: G.x0, z0: G.z0, w: (W - 1) * ESC, h: (H - 1) * ESC };
}

const bilinear = (A, G, fx, fz) => {
  const i = Math.min(G.nx - 2, Math.floor(fx)), j = Math.min(G.nz - 2, Math.floor(fz)), ax = fx - i, az = fz - j, k = j * G.nx + i;
  return (A[k] * (1 - ax) + A[k + 1] * ax) * (1 - az) + (A[k + G.nx] * (1 - ax) + A[k + G.nx + 1] * ax) * az;
};

// 0 até PRAIA_MAR[0] m do mar (água ligada à borda do mundo; rio e lago não contam), 1 de PRAIA_MAR[1] m em diante
const PRAIA_MAR = [14, 28];
export function longeDoMar(G) {
  const { nx, nz, h, passo } = G, N = nx * nz, d = new Float32Array(N).fill(1e9), fila = [];
  const entra = (i, j) => { const k = j * nx + i; if (i >= 0 && j >= 0 && i < nx && j < nz && d[k] && h[k] < -0.05) { d[k] = 0; fila.push(k); } };
  for (let i = 0; i < nx; i++) { entra(i, 0); entra(i, nz - 1); }
  for (let j = 0; j < nz; j++) { entra(0, j); entra(nx - 1, j); }
  while (fila.length) { const k = fila.pop(), i = k % nx, j = (k - i) / nx; entra(i + 1, j); entra(i - 1, j); entra(i, j + 1); entra(i, j - 1); }
  for (const s of [1, -1]) for (let a = 0; a < N; a++) { // distância pela grade, uma ida e uma volta
    const k = s > 0 ? a : N - 1 - a, i = k % nx, j = (k - i) / nx;
    for (const [x, z, c] of [[i - s, j, 1], [i, j - s, 1], [i - s, j - s, Math.SQRT2], [i + s, j - s, Math.SQRT2]])
      if (x >= 0 && z >= 0 && x < nx && z < nz) d[k] = Math.min(d[k], d[z * nx + x] + c * passo);
  }
  return d.map((v) => { const t = Math.min(1, Math.max(0, (v - PRAIA_MAR[0]) / (PRAIA_MAR[1] - PRAIA_MAR[0]))); return t * t * (3 - 2 * t); });
}

// ponto mais perto (x, z) das trilhas do mapa de hoje (MAPA_CLAREIRA.vila.caminhos), com a largura dela
function trilhaPerto(M, x, z) {
  let r = null;
  for (const c of M.vila?.caminhos || []) {
    const P = c.pontos;
    for (let i = 0; i + 1 < P.length; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (!r || d < r.d) r = { d, x: px, z: pz, larg: c.largura };
    }
  }
  return r;
}
