// Gera NATIVAS_CIDADES (shared/dados.js): árvores permanentes em volta de Rio Claro e Aurora, beirando a cidade e as
// estradas (André 2026-11-29: "um pano desértico de grama"). Uso: node ferramentas/cenario/arvores-cidades.mjs [--png saida.png]
// Sorteio fixo (semente), nada em cima de rua, praça, casa, bairro dos terrenos, NPC, estrada, água ou ladeira.
import * as D from '../../shared/dados.js';
import { alturaMundo, terraEm, ESTRADAS_MUNDO, LUGARES_MUNDO, RIOS_MUNDO } from '../../shared/mundo.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import fs from 'node:fs';

const G = gradeDoMundo();
let sem = 20261129; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
const P = new Float32Array(64 * 64); for (let i = 0; i < P.length; i++) P[i] = rnd();
const val = (x, z) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, g = (a, b) => P[((iz + b) & 63) * 64 + ((ix + a) & 63)];
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz); return (g(0, 0) * (1 - ux) + g(1, 0) * ux) * (1 - uz) + (g(0, 1) * (1 - ux) + g(1, 1) * ux) * uz; };

const CIDADES = [
  { id: 'rio_claro', cx: -234, cz: 85, alcance: 125 },
  { id: 'aurora', cx: 186, cz: 1068, alcance: 125 },
];
const vilas = D.VILAS_MUNDO;
const PORTE = { comercio_grande: 26 }; // casa grande: folga maior
const pontos = []; // [x, z, folga]: nada de árvore a menos de folga m
const segs = [];  // [x1, z1, x2, z2, folga]
const elipses = []; // [x, z, rx, rz, folga]
const naTudo = [];
for (const V of vilas) {
  if (V.id !== 'rio_claro' && V.id !== 'aurora') continue;
  const c = V.cidade;
  for (const p of [...(c.pecas || []), ...(c.enfeites || [])]) pontos.push([p.x, p.z, PORTE[p.m] || (/templo|paco|pousada|sobrado|forja/.test(p.m || '') ? 11 : 8)]);
  if (c.praca) pontos.push([c.praca.x, c.praca.z, c.praca.r + 4]);
  for (const r of c.ruas || []) if (Array.isArray(r[0]) && typeof r[0][0] === 'number') segs.push([r[0][0], r[0][1], r[1][0], r[1][1], 6]);
}
for (const n of D.MAPA_CLAREIRA.npcs) if (n.mundo) pontos.push([n.x, n.z, 6]);
for (const n of D.MERCADORES_PACK) pontos.push([n.x, n.z, 6]);
for (const e of D.MAPA_CLAREIRA.estacoes || []) if (e.mundo || Math.abs(e.x) > 60) pontos.push([e.x, e.z, 6]);
for (const l of LUGARES_MUNDO) pontos.push([l.x, l.z, l.r + 8]);
for (const t of D.VILAS_TERRENO) if (t.area) elipses.push([t.area.x, t.area.z, t.area.rx, t.area.rz, 7]);
for (const o of D.MAPA_CLAREIRA.casasMundo || []) pontos.push([o.x, o.z, Math.max(o.hw, o.hd) + 5]);
const estradas = ESTRADAS_MUNDO.map((E) => E.curva);

const distEstrada = (x, z) => { let m = 1e9; for (const C of estradas) for (let i = 0; i < C.length; i++) { const [px, pz] = C[i]; if (Math.abs(px - x) < 40 && Math.abs(pz - z) < 40) m = Math.min(m, Math.hypot(px - x, pz - z)); } return m; };
const distSeg = (x, z, [x1, z1, x2, z2]) => { const dx = x2 - x1, dz = z2 - z1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - x1 - t * dx, z - z1 - t * dz); };
const livre = (x, z) => {
  if (pontos.some(([px, pz, f]) => Math.hypot(px - x, pz - z) < f)) return false;
  if (segs.some((s) => distSeg(x, z, s) < s[4])) return false;
  if (elipses.some(([ex, ez, rx, rz, f]) => ((x - ex) / (rx + f)) ** 2 + ((z - ez) / (rz + f)) ** 2 < 1)) return false;
  if (RIOS_MUNDO.some((R) => R.curva.some(([px, pz]) => Math.hypot(px - x, pz - z) < 8))) return false;
  return true;
};
// distância até o "miolo" da cidade (peça, rua ou praça mais perto)
const distMiolo = (x, z) => { let m = 1e9; for (const [px, pz] of pontos) m = Math.min(m, Math.hypot(px - x, pz - z)); for (const s of segs) m = Math.min(m, distSeg(x, z, s)); return m; };

const existentes = D.MAPA_CLAREIRA.mata.filter((a) => a.n < D.NATIVAS.antes + D.NATIVAS.novas); // sem as próprias árvores das cidades: dá para gerar de novo
const novas = [];
const longe = (x, z, d) => !existentes.some((a) => Math.abs(a.x - x) < d && Math.abs(a.z - z) < d && Math.hypot(a.x - x, a.z - z) < d) && !novas.some((a) => Math.abs(a.x - x) < d && Math.abs(a.z - z) < d && Math.hypot(a.x - x, a.z - z) < d);
const LIM = +(process.env.LIM || 380);
for (const C of CIDADES) {
  const cand = [];
  const PASSO = 5;
  for (let z = C.cz - C.alcance; z <= C.cz + C.alcance; z += PASSO) for (let x = C.cx - C.alcance; x <= C.cx + C.alcance; x += PASSO) {
    const ax = x + (rnd() - 0.5) * PASSO * 0.9, az = z + (rnd() - 0.5) * PASSO * 0.9;
    const dc = Math.hypot(ax - C.cx, az - C.cz); if (dc > C.alcance) continue;
    const de = distEstrada(ax, az), dm = distMiolo(ax, az);
    if (de < 6.5) continue;
    const bosque = val(ax / 22, az / 22) * 0.6 + val(ax / 7, az / 7) * 0.4; // manchas, para não ficar em grade
    // beirando a estrada (7-15 m dela) e beirando a cidade (10-32 m do miolo); some aos poucos com a distância
    let p = 0;
    if (de < 18) p = Math.max(p, 0.8 * (1 - Math.max(0, de - 9) / 9));
    if (dm > 9 && dm < 40) p = Math.max(p, 0.7 * (1 - Math.max(0, dm - 24) / 16));
    p *= 0.6 + bosque * 0.9;
    if (rnd() > p) continue;
    if (!livre(ax, az) || !terraEm(G, ax, az)) continue;
    const y = alturaMundo(G, ax, az);
    if (y < 0.9) continue; // areia e beira d'água
    let inc = 0; for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) inc = Math.max(inc, Math.abs(alturaMundo(G, ax + dx, az + dz) - y) / 1.5);
    if (inc > 0.5) continue;
    if ([[8, 0], [-8, 0], [0, 8], [0, -8]].some(([dx, dz]) => alturaMundo(G, ax + dx, az + dz) < 0.3)) continue;
    cand.push({ x: ax, z: az, y, de, dm });
  }
  // embaralha com a semente e fica com os que cabem (3,6 m entre árvores)
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  let n = 0;
  for (const t of cand) {
    if (n >= LIM / CIDADES.length) break;
    if (!longe(t.x, t.z, 3.8)) continue;
    novas.push({ x: +t.x.toFixed(2), z: +t.z.toFixed(2), s: +(0.8 + rnd() * 0.55).toFixed(2), ry: +(rnd() * 6.28).toFixed(2), v: Math.floor(rnd() * 3), y: +t.y.toFixed(2), cid: C.id });
    n++;
  }
  console.error(C.id, 'candidatas', cand.length, 'árvores', n);
}
const texto = novas.map((a) => `${a.x},${a.z},${a.s},${a.ry},${a.v}`).join(';');
const i = process.argv.indexOf('--png');
if (i > 0) { // mapa para conferir: python3 lê o JSON
  fs.writeFileSync(process.argv[i + 1], JSON.stringify({ novas, pontos, segs, elipses, estradas: estradas.map((c) => c.filter(([x, z]) => CIDADES.some((C) => Math.hypot(x - C.cx, z - C.cz) < C.alcance + 20))), existentes: existentes.filter((a) => CIDADES.some((C) => Math.hypot(a.x - C.cx, a.z - C.cz) < C.alcance)).map((a) => [a.x, a.z]) }));
} else console.log(texto);
