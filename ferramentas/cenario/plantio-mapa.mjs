// Gera shared/plantio-mapa.js: onde dá para plantar árvore no mapa todo (André 2026-12-19: "acabar com as áreas de
// plantio... o mapa inteiro vai ser área de plantio. Lembrando de respeitar as obras e estradas"; "2 metros de qualquer
// construção e 1 metro de qualquer estrada, de terra ou de concreto"; "não quero que fique plantando dentro de cidade").
// Cada quadrado de 4 m da grade do plantio (PLANTIO.quadrado) é um bit: 1 = pode plantar. Fica de fora: água, praia e
// leito de rio, ladeira forte, fora do mapa andável, vila e cidade inteiras (com o bairro dos terrenos e o porto),
// campo de caça (o círculo do campo e o de cada grupo), mina, arena, boca de caverna, e tudo a menos de PLANTIO_FOLGA.obra m de construção (casa, totem,
// NPC, mercador, estação, ruína, cais) ou PLANTIO_FOLGA.estrada m da beira de estrada, trilha ou rua. A cidade do clã
// muda com o jogo: essa o servidor confere na hora (naBaseCla). Pedra e árvore também (pertoNaMata).
// Uso: node ferramentas/cenario/plantio-mapa.mjs [--png saida.png]   (sem --png, grava shared/plantio-mapa.js)
import fs from 'node:fs';
import * as D from '../../shared/index.js';
import { ESTRADAS_MUNDO, LUGARES_MUNDO, CAMPOS_GEADA, CAMPO_GEADA_R, ARENAS_BOSS, ARENA_PVP, ARENA_X1, CAVERNAS_MUNDO } from '../../shared/mundo.js';
import { gradeDoMundo, alturaMontanha, noLago, pertoDaAgua } from '../../shared/relevo.js';
import { dentroDoMapa } from '../../shared/mapa.js';
import { PLANTIO_FOLGA } from '../../shared/plantio-mapa.js';

const { MAPA_CLAREIRA: M, PLANTIO, VILAS_MUNDO, VILAS_TERRENO, TOTENS, MERCADORES_PACK, MINAS_PVP, vilaEm } = D;
const Q = PLANTIO.quadrado, G = gradeDoMundo(), s = new D.Simulacao(M);
const OBRA = PLANTIO_FOLGA.obra, ESTR = PLANTIO_FOLGA.estrada;

// ---- o que tira o quadrado: cada coisa vira { x0, z0, x1, z1 (caixa já com a folga), d(x, z): distância } ----
const coisas = []; let TIPO = 6; // 6 obra, 7 estrada, 8 lugar inteiro (vila, campo...)
const circulo = (x, z, r, folga) => coisas.push({ t: TIPO, x0: x - r - folga, x1: x + r + folga, z0: z - r - folga, z1: z + r + folga, d: (px, pz) => Math.hypot(px - x, pz - z) - r - folga });
const linha = (pts, larg, folga) => {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], m = larg / 2 + folga, vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
    coisas.push({ t: TIPO, x0: Math.min(ax, bx) - m, x1: Math.max(ax, bx) + m, z0: Math.min(az, bz) - m, z1: Math.max(az, bz) + m,
      d: (px, pz) => { const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L2)); return Math.hypot(px - ax - vx * t, pz - az - vz * t) - m; } });
  }
};
const caixaGirada = (x, z, cos, sin, hw, hd, folga) => { const r = Math.hypot(hw, hd) + folga;
  coisas.push({ t: TIPO, x0: x - r, x1: x + r, z0: z - r, z1: z + r, d: (px, pz) => { const dx = px - x, dz = pz - z, lx = Math.abs(dx * cos - dz * sin) - hw, lz = Math.abs(dx * sin + dz * cos) - hd;
    return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0) - folga; } }); };

// construções e gente (2 m)
for (const o of s.obstaculos) circulo(o.x, o.z, o.r || 0.3, OBRA);
for (const c of s.casas) caixaGirada(c.x, c.z, c.cos, c.sin, c.hw, c.hd, OBRA);
for (const t of TOTENS.lista) circulo(t.x, t.z, TOTENS.raio, OBRA);
for (const n of [...M.npcs, ...MERCADORES_PACK, ...(M.estacoes || [])]) if (Number.isFinite(n.x)) circulo(n.x, n.z, 0.5, OBRA);
for (const o of M.cenario.marcos) circulo(o.x, o.z, o.r || 0.5, OBRA); // ruína e rochedo (pedra solta e tronco caído o servidor confere na hora: pertoNaMata)
for (const c of M.cais || []) caixaGirada(c.x, c.z, Math.cos(c.ry), Math.sin(c.ry), c.w / 2, c.d / 2, OBRA);
// estradas, trilhas e ruas (1 m da beira)
TIPO = 7;
for (const c of M.vila.caminhos || []) linha(c.pontos, c.largura, ESTR);
for (const V of VILAS_TERRENO) for (const e of V.estradas || []) linha(e.pontos, e.largura, ESTR);
for (const E of ESTRADAS_MUNDO) linha(E.curva, E.largura || 4, ESTR);
if (M.estrada?.length) linha(M.estrada, 3, ESTR); // a estrada principal da Clareira
for (const V of VILAS_MUNDO) for (const r of V.cidade?.ruas || V.ruas || []) if (Array.isArray(r?.[0]) && typeof r[0][0] === 'number') linha(r, V.cidade?.largura || D.CALCADA?.largura || 4.4, ESTR);
// lugares inteiros: vila, cidade, porto, posto, campo de caça, mina, arena, caverna
TIPO = 8;
circulo(0, 0, 34, OBRA); // a Vila da Clareira
for (const V of VILAS_MUNDO) circulo(V.x, V.z, V.raio || 30, OBRA);
for (const L of LUGARES_MUNDO) circulo(L.x, L.z, L.r, OBRA);
for (const c of M.caca || []) circulo(c.x, c.z, c.r, OBRA);
// os grupos de cada campo de caça (André 2026-12-23: "a área de caçada... 2 metros desse raio"): os grupos espalhados
// (GRUPOS_CACA) ficam fora do círculo do campo; cada um é um círculo de rg m (onde os monstros nascem) e nenhuma árvore
// nova nasce a menos de 2 m da borda dele (7 m do meio). As que já estão lá ficam até alguém cortar
for (const c of M.caca || []) for (const [x, z] of c.centros || []) circulo(x, z, c.rg, OBRA);
for (const c of CAMPOS_GEADA) circulo(c.x, c.z, CAMPO_GEADA_R, OBRA);
for (const m of [...(M.mina || []), ...MINAS_PVP.grandes]) circulo(m.x, m.z, m.r, OBRA);
for (const A of [...ARENAS_BOSS, ARENA_PVP, ARENA_X1]) circulo(A.x, A.z, A.r, OBRA);
for (const C of CAVERNAS_MUNDO) linha(C.linha, 8, OBRA);
if (D.CAVERNA?.linha) linha(D.CAVERNA.linha, 8, OBRA);

// grade de 16 m com as coisas que encostam em cada bloco
const B = 16, blocos = new Map(), chave = (a, b) => a * 100003 + b;
for (const c of coisas) for (let a = Math.floor(c.x0 / B); a <= Math.floor(c.x1 / B); a++) for (let b = Math.floor(c.z0 / B); b <= Math.floor(c.z1 / B); b++) {
  const k = chave(a, b); let l = blocos.get(k); if (!l) blocos.set(k, (l = [])); l.push(c);
}

// ---- o chão ----
const gk = (x, z) => { const i = Math.round((x - G.x0) / G.passo), j = Math.round((z - G.z0) / G.passo); return i < 0 || j < 0 || i >= G.nx || j >= G.nz ? -1 : j * G.nx + i; };
const mar = (x, z) => { const k = gk(x, z); return k < 0 || !G.terra[k] || G.h[k] < 0; };
const AMOSTRA = [[0, 0], [2, 0], [4, 0], [0, 2], [2, 2], [4, 2], [0, 4], [2, 4], [4, 4]];
let motivo = 0; const por = (m) => { motivo = m; return false; };
function serve(i, k) {
  const x0 = i * Q, z0 = k * Q;
  for (const [a, b] of [[0, 0], [Q, 0], [0, Q], [Q, Q]]) {
    const x = x0 + a, z = z0 + b, g = gk(x, z);
    if (g < 0 || !G.terra[g]) return por(1); // mar
    if (G.estrada[g] > 0) return por(2); // estrada do mundo (a faixa dela já vem com ~1,5 m)
    if (G.rio[g] > 0 || noLago(x, z) || pertoDaAgua(x, z, 1)) return por(1); // rio e lago
    if (!dentroDoMapa(M, x, z, 0.5)) return por(3); // fora do mapa andável
  }
  // praia: perto do mar (6 m) e baixinho
  const cx = x0 + Q / 2, cz = z0 + Q / 2, h = alturaMontanha(cx, cz);
  if (h < 0.9 && [[6, 0], [-6, 0], [0, 6], [0, -6]].some(([a, b]) => mar(cx + a, cz + b))) return por(1);
  // ladeira: mais de 0,6 m por metro dentro do quadrado
  const hs = [[0, 0], [Q, 0], [0, Q], [Q, Q]].map(([a, b]) => alturaMontanha(x0 + a, z0 + b));
  if (Math.max(...hs) - Math.min(...hs) > 0.6 * Q) return por(4); // ladeira
  if (vilaEm(cx, cz)) return por(5); // bairro dos terrenos e Terras da Estrada
  const l = blocos.get(chave(Math.floor(cx / B), Math.floor(cz / B)));
  if (l) for (const c of l) for (const [a, b] of AMOSTRA) if (c.d(x0 + a, z0 + b) < 0) return por(c.t);
  return true;
}

const i0 = Math.ceil(G.x0 / Q), k0 = Math.ceil(G.z0 / Q), ni = Math.floor((G.x0 + (G.nx - 1) * G.passo) / Q) - i0, nk = Math.floor((G.z0 + (G.nz - 1) * G.passo) / Q) - k0;
const bits = new Uint8Array(Math.ceil(ni * nk / 8));
let n = 0;
const t0 = Date.now();
const ok = new Uint8Array(ni * nk), porQue = new Uint8Array(ni * nk);
for (let b = 0; b < nk; b++) for (let a = 0; a < ni; a++) { motivo = 0; if (serve(i0 + a, k0 + b)) ok[b * ni + a] = 1; else porQue[b * ni + a] = motivo; }
// quadradinho solto (encosta da serra, entre pedras): fica de fora se tiver menos de 4 vizinhos de plantar
for (let b = 0; b < nk; b++) for (let a = 0; a < ni; a++) {
  if (!ok[b * ni + a]) continue;
  let v = 0; for (let db = -1; db <= 1; db++) for (let da = -1; da <= 1; da++) { const A = a + da, Bb = b + db; if ((da || db) && A >= 0 && Bb >= 0 && A < ni && Bb < nk && ok[Bb * ni + A]) v++; }
  if (v >= 4) { const p = b * ni + a; bits[p >> 3] |= 1 << (p & 7); n++; }
}
console.error(`quadrados de 4 m bons: ${n} de ${ni * nk} (${(n * Q * Q / 1e6).toFixed(2)} km²) em ${Date.now() - t0} ms`);

// ---- 2026-12-24: plantar só nas fazendas (FAZENDAS_PLANTIO, uma ao lado de cada vila do começo); o resto do chão bom
// ganha as árvores de enfeite fixas (shared/arvores-enfeite.js), que ninguém corta ----
const bom = bits.slice(), FAZ = D.FAZENDAS_PLANTIO, naFazenda = (x, z, folga = 0) => FAZ.some((f) => Math.hypot(x - f.x, z - f.z) < f.r + folga);
bits.fill(0); n = 0;
const ehBom = (p) => (bom[p >> 3] >> (p & 7)) & 1;
for (let b = 0; b < nk; b++) for (let a = 0; a < ni; a++) {
  const p = b * ni + a; if (!ehBom(p)) continue;
  if (naFazenda((i0 + a) * Q + Q / 2, (k0 + b) * Q + Q / 2)) { bits[p >> 3] |= 1 << (p & 7); n++; }
}
console.error(`quadrados de plantar (fazendas): ${n}`, FAZ.map((f) => f.nome).join(', '));

// árvores de enfeite: florestas onde o ruído é alto (mais na classe "mata" do desenho do André), árvore solta no campo,
// pinheiro no gelo e na serra, nada no deserto. Sorteio fixo (semente própria): rodar de novo dá as mesmas
const { classeEm, CLASSE } = await import('../../shared/terra-nova.js');
const hash = (a, b, c = 0) => { let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791) ^ 0x2026; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = (t) => t * t * (3 - 2 * t);
const ruido1 = (x, z, L, s) => { const fx = x / L, fz = z / L, ix = Math.floor(fx), iz = Math.floor(fz), ax = sm(fx - ix), az = sm(fz - iz);
  const v = (i, k) => hash(i, k, s); return (v(ix, iz) * (1 - ax) + v(ix + 1, iz) * ax) * (1 - az) + (v(ix, iz + 1) * (1 - ax) + v(ix + 1, iz + 1) * ax) * az; };
const ruido = (x, z) => ruido1(x, z, 170, 1) * 0.65 + ruido1(x, z, 55, 2) * 0.35;
const solidos = new Map(); // pedras, troncos caídos, rochedos: nenhuma árvore a menos de 2 m
for (const o of [...M.cenario.solidos, ...M.cenario.marcos]) { const k = chave(Math.floor(o.x / B), Math.floor(o.z / B)); let l = solidos.get(k); if (!l) solidos.set(k, (l = [])); l.push(o); }
const longeDePedra = (x, z) => { for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const o of solidos.get(chave(Math.floor(x / B) + a, Math.floor(z / B) + c)) || []) if (Math.hypot(o.x - x, o.z - z) < (o.r || 0.5) + 2) return false; return true; };
// nenhuma árvore de enfeite em estrada (André 2026-12-24, app 5754: "elas estão em alguns lugares que tem estrada... eu pedi
// para não ter árvore em estrada"): o quadrado de 4 m só olhava 1 m da beira, mas o tronco sai até 1,2 m do meio e a copa
// abre uns 3 m. Agora o tronco fica a ESTR_ENFEITE m da beira de toda estrada, trilha e rua (as linhas e a faixa da grade)
const ESTR_ENFEITE = 4.5;
const estradas = coisas.filter((c) => c.t === 7);
const blocosE = new Map();
for (const c of estradas) for (let a = Math.floor((c.x0 - ESTR_ENFEITE) / B); a <= Math.floor((c.x1 + ESTR_ENFEITE) / B); a++) for (let b = Math.floor((c.z0 - ESTR_ENFEITE) / B); b <= Math.floor((c.z1 + ESTR_ENFEITE) / B); b++) {
  const k = chave(a, b); let l = blocosE.get(k); if (!l) blocosE.set(k, (l = [])); l.push(c);
}
const RODA = [[0, 0], ...[1.5, ESTR_ENFEITE].flatMap((r) => Array.from({ length: 8 }, (_, j) => [Math.cos(j * Math.PI / 4) * r, Math.sin(j * Math.PI / 4) * r]))];
const longeDaEstrada = (x, z) => {
  // d() já desconta ESTR (1 m): falta o resto até ESTR_ENFEITE
  for (const c of blocosE.get(chave(Math.floor(x / B), Math.floor(z / B))) || []) if (c.d(x, z) < ESTR_ENFEITE - ESTR) return false;
  for (const [a, b] of RODA) { const g = gk(x + a, z + b); if (g >= 0 && G.estrada[g] > 0) return false; }
  return true;
};
let naEstrada = 0;
const enfeite = []; const porClasse = {};
for (let b = 0; b < nk; b++) for (let a = 0; a < ni; a++) {
  const p = b * ni + a; if (!ehBom(p)) continue;
  const i = i0 + a, k = k0 + b, h1 = hash(i, k, 7), h2 = hash(i, k, 8), h3 = hash(i, k, 9);
  const x = i * Q + Q / 2 + (h2 - 0.5) * 2.4, z = k * Q + Q / 2 + (h3 - 0.5) * 2.4;
  if (naFazenda(x, z, 8)) continue;
  const c = classeEm(x, z), r = ruido(x, z);
  let pr = 0, v;
  // 2026-12-24 (André no app 5715: "muito pouca mesmo"): 22,8 mil ficavam uma a cada ~30 m; agora cerca de 2,5x mais,
  // com bosques fechados na mata e no campo
  if (c === CLASSE.mata) pr = r > 0.45 ? 0.55 : 0.16;
  else if (c === CLASSE.grama) pr = r > 0.55 ? 0.42 : 0.06;
  else if (c === CLASSE.montanha) pr = r > 0.55 ? 0.16 : 0.03;
  else if (c === CLASSE.gelo) pr = r > 0.58 ? 0.2 : 0.015;
  if (!(h1 < pr) || !longeDePedra(x, z)) continue;
  if (!longeDaEstrada(x, z)) { naEstrada++; continue; }
  const h4 = hash(i, k, 10);
  v = c === CLASSE.gelo || c === CLASSE.montanha ? 2 : h4 < 0.65 ? 0 : 2; // sem a bétula (modelo 1, tronco branco): André 2026-12-24 não gosta
  const sc = (v === 2 ? 0.9 : 0.85) + hash(i, k, 11) * 0.4;
  enfeite.push(`${+x.toFixed(2)},${+z.toFixed(2)},${+sc.toFixed(2)},${+(hash(i, k, 12) * 6.28).toFixed(2)},${v}`);
  porClasse[c] = (porClasse[c] || 0) + 1;
}
console.error(`árvores de enfeite fora da estrada: ${naEstrada} tiradas`);
console.error(`árvores de enfeite: ${enfeite.length} (por classe do desenho: ${JSON.stringify(porClasse)})`);

const iPng = process.argv.indexOf('--png');
if (iPng > 0) { // foto para conferir (python lê o JSON: verde = planta, cinza = terra sem plantio, azul = água)
  const terra = []; for (let b = 0; b < nk; b++) for (let a = 0; a < ni; a++) { const g = gk((i0 + a) * Q + 2, (k0 + b) * Q + 2); terra.push(g >= 0 && G.terra[g] && G.h[g] >= 0 ? 1 : 0); }
  fs.writeFileSync(process.argv[iPng + 1], JSON.stringify({ i0, k0, ni, nk, bits: Array.from(bits), terra, porQue: Array.from(porQue) }));
} else {
  const b64 = Buffer.from(bits).toString('base64');
  const arq = new URL('../../shared/plantio-mapa.js', import.meta.url);
  const antes = fs.readFileSync(arq, 'utf8');
  const novo = antes.replace(/export const PLANTIO_MAPA = \{[^\n]*\};/, `export const PLANTIO_MAPA = { i0: ${i0}, k0: ${k0}, ni: ${ni}, nk: ${nk}, n: ${n}, b64: '${b64}' };`);
  fs.writeFileSync(arq, novo);
  console.error('gravado shared/plantio-mapa.js', b64.length, 'letras');
  fs.writeFileSync(new URL('../../shared/arvores-enfeite.js', import.meta.url), `// Árvores de enfeite fixas (André 2026-12-23/24): ninguém corta, não renascem, o servidor não simula; só o celular desenha
// (perto do herói: main.gd montar_mata + mata_perto.gd) e o herói bate nelas (andar.gd). Gerado por
// ferramentas/cenario/plantio-mapa.mjs (junto com o mapa de plantar das fazendas): não edite à mão.
// "x,z,escala,giro,modelo;..." (modelo 0 copa larga, 1 bétula, 2 pinheiro, os mata_* do vila.glb)
export const ARVORES_ENFEITE = '${enfeite.join(';')}';
`);
  console.error('gravado shared/arvores-enfeite.js', enfeite.length, 'árvores');
}
