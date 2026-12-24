// Ferramenta (chamada pelo mundo.mjs): grava godot-prototipo/relevo/mapa_mundo.png, o desenho de cima do mundo inteiro
// para o minimapa e o mapa completo. Antes o app fazia este desenho na entrada (godot-prototipo/mapa_mundo.gd, ponto a
// ponto da grade); no mapa novo (2026-12-23) a grade tem 1,26 milhão de pontos, 6,5 vezes a de antes, e no celular
// levaria segundos. Mesma conta do mapa_mundo.gd (relevo com sombra do noroeste, pedra nas encostas, areia na praia, mar
// raso claro e fundo escuro, as copas da mata, as estradas e o chão batido dos lugares), feita uma vez aqui.
import { png } from './longe.mjs';

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cl = (v, a, b) => Math.min(b, Math.max(a, v));

export function gerarMapaMundo(G, mata, estradas, lugares) {
  const { nx, nz, passo, h, terra } = G;
  // px por ponto da grade: 3 na grade pequena de antes; 1 na grande (4 m por px, ~1374 x 915)
  const PX = nx * nz > 400000 ? 1 : 3;
  const W = nx * PX, H = nz * PX;
  // cor de cada ponto da grade
  const base = new Float32Array(nx * nz * 3);
  const pertoDoMar = (i, j) => { for (let b = Math.max(0, j - 3); b < Math.min(nz, j + 4); b++) for (let a = Math.max(0, i - 3); a < Math.min(nx, i + 4); a++) if (h[b * nx + a] < 0) return true; return false; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, v = h[k];
    let cor;
    if (v < 0 || (terra[k] === 0 && v < 0.3)) cor = lerp([92, 172, 190], [26, 62, 102], cl(-v / 6, 0, 1));
    else {
      const gx = (h[i < nx - 1 ? k + 1 : k] - h[i > 0 ? k - 1 : k]) / (2 * passo), gz = (h[j < nz - 1 ? k + nx : k] - h[j > 0 ? k - nx : k]) / (2 * passo);
      const incl = Math.hypot(gx, gz), luz = cl(0.92 - (gx + gz) * 0.55, 0.55, 1.25);
      cor = lerp([96, 138, 72], [150, 156, 108], cl(v / 60, 0, 1));
      if (incl > 0.45) cor = lerp(cor, [128, 120, 106], cl((incl - 0.45) * 3, 0, 1));
      if (v < 1.2 && pertoDoMar(i, j)) cor = lerp([212, 194, 148], cor, cl(v / 1.2, 0, 1) * 0.4);
      cor = cor.map((c) => c * luz);
    }
    base[k * 3] = cor[0]; base[k * 3 + 1] = cor[1]; base[k * 3 + 2] = cor[2];
  }
  // aumenta (bilinear) para PX por ponto
  const img = new Uint8ClampedArray(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = Math.min(nx - 1.001, Math.max(0, (x + 0.5) / PX - 0.5)), fy = Math.min(nz - 1.001, Math.max(0, (y + 0.5) / PX - 0.5));
    const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, o = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) img[o + c] = (base[(j * nx + i) * 3 + c] * (1 - a) + base[(j * nx + i + 1) * 3 + c] * a) * (1 - b) + (base[((j + 1) * nx + i) * 3 + c] * (1 - a) + base[((j + 1) * nx + i + 1) * 3 + c] * a) * b;
  }
  const bola = (cx, cy, r, cor, al = 1) => {
    for (let y = cy - r; y <= cy + r; y++) { if (y < 0 || y >= H) continue;
      for (let x = cx - r; x <= cx + r; x++) { if (x < 0 || x >= W || (x - cx) ** 2 + (y - cy) ** 2 > r * r + r) continue;
        const o = (y * W + x) * 3; for (let c = 0; c < 3; c++) img[o + c] = al >= 1 ? cor[c] : img[o + c] + (cor[c] - img[o + c]) * al; } }
  };
  const kpx = PX / passo, P = (x, z) => [Math.floor((x - G.x0) * kpx), Math.floor((z - G.z0) * kpx)];
  for (const a of mata) { if (!a.mundo) continue; const [x, y] = P(a.x, a.z); if (PX > 1) { bola(x, y, 2, [34, 66, 38]); bola(x - 1, y - 1, 0, [70, 112, 60]); } else bola(x, y, 0, [44, 80, 46], 0.7); }
  // todas as estradas aparecem (André 2026-12-24: "todas as estradas têm que aparecer no mapa"): além das do mundo, os
  // caminhos da área inicial e as ruas das vilas com terreno. Antes esses só vinham no desenho de hoje (minimapa.png),
  // que o minimapa só mostra onde o chão tem altura 0; com os morros da área inicial (#1766) quase tudo ali subiu e os
  // caminhos da Clareira sumiram do mapa. Cada trecho é preenchido de pixel em pixel (os pontos dos caminhos ficam longe
  // um do outro; carimbar só nos pontos deixava a linha pontilhada).
  const denso = (pts) => {
    const out = [];
    for (let s = 0; s < pts.length; s++) {
      const [ax, az] = pts[s];
      if (s === 0) { out.push([ax, az]); continue; }
      const [bx, bz] = pts[s - 1], n = Math.max(1, Math.ceil(Math.hypot(ax - bx, az - bz) / (passo / PX / 2)));
      for (let k = 1; k <= n; k++) out.push([bx + (ax - bx) * k / n, bz + (az - bz) * k / n]);
    }
    return out;
  };
  for (const e of estradas) {
    const trilha = String(e.id || '').startsWith('t_');
    const pts = denso(e.curva || []);
    for (let camada = 0; camada < 2; camada++) for (const p of pts) {
      const [x, y] = P(p[0], p[1]);
      const r = PX > 1 ? (trilha ? (camada === 0 ? 2 : 1) : (camada === 0 ? 3 : 2)) : (trilha ? (camada === 0 ? 0 : -1) : (camada === 0 ? 1 : 0));
      if (r >= 0) bola(x, y, r, camada === 0 ? [92, 70, 42] : [214, 184, 126]);
    }
  }
  for (const l of lugares) {
    if ((l.tipo === 'vila' || l.tipo === 'porto' || l.tipo === 'posto') && (l.plano ?? 1) > 0) { const [x, y] = P(l.x, l.z); bola(x, y, Math.floor(l.r * kpx * 0.8), [176, 160, 118], 0.55); }
  }
  const linhas = Buffer.alloc(H * (W * 4 + 1));
  for (let y = 0; y < H; y++) { linhas[y * (W * 4 + 1)] = 0; for (let x = 0; x < W; x++) { const o = y * (W * 4 + 1) + 1 + x * 4, q = (y * W + x) * 3; linhas[o] = img[q]; linhas[o + 1] = img[q + 1]; linhas[o + 2] = img[q + 2]; linhas[o + 3] = 255; } }
  return { png: png(W, H, linhas), w: W, h: H };
}
