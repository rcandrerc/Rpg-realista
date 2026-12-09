// "Editar árvores" (André 2026-12-09, opção B): transforma as marcas que o André pintou no jogo em árvores de verdade.
// Lê as marcas (GET /arvores-admin.json do servidor do jogo, ou um arquivo .json salvo) e escreve em shared/dados.js
// ARVORES_ADMIN.por (árvores novas, no fim da mata: os ids m<n> de antes não mudam), .tirar (números n que saem) e .ate
// (hora da última marca aplicada: o servidor apaga essas marcas ao ligar). Depois roda client/exportar-godot/mundo.mjs
// para o app (mundo.json). Abre-se o PR com o relatório que este arquivo imprime.
// Uso: node ferramentas/arvores-admin/aplicar.mjs --de <url-ou-arquivo.json> [--so-ver]
//   --so-ver: só o relatório, sem gravar nada.
// Sorteio por quadrado igual ao do app (godot-prototipo/arvores_admin.gd arvore_do_quadrado): o André vê na prévia o que
// entra. Aqui ainda se confere o que o app não sabe: estrada, rio, água, ladeira, vila (casa, praça, rua), terreno dos
// jogadores, campo de caça e arena de boss, arena PvP, NPC, mercador, estação, totem, mina, boca de caverna, pedra e
// outros sólidos, e 3,4 m até outra árvore (as que ficam e as novas).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import * as D from '../../shared/dados.js';
import { Simulacao } from '../../shared/simulacao.js';
import { ESTRADAS_MUNDO, LUGARES_MUNDO, RIOS_MUNDO, ARENA_PVP } from '../../shared/mundo.js';
import { noLago, pertoDaAgua } from '../../shared/relevo.js';
import { MODELOS_VILA, distRuas, CALCADA } from '../../shared/vilas.js';
import { QUADRADOS_PLANTIO } from '../../shared/plantio.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const de = arg('--de');
if (!de) { console.error('Uso: node ferramentas/arvores-admin/aplicar.mjs --de <url-ou-arquivo.json> [--so-ver]'); process.exit(1); }
const soVer = process.argv.includes('--so-ver');
const J = /^https?:\/\//.test(de) ? await (await fetch(de)).json() : JSON.parse(fs.readFileSync(de, 'utf8'));
const A = D.ARVORES_ADMIN, Q = A.quadrado;
const marcas = (J.marcas || []).filter((v) => Array.isArray(v) && Number(v[3]) > A.ate && [1, 2, 3, 9].includes(Number(v[2])));
if (!marcas.length) { console.log('Nenhuma marca nova (todas até ate =', A.ate, 'já foram aplicadas).'); process.exit(0); }

// o mesmo sorteio do app (arvores_admin.gd): chance, lugar, giro, tamanho e modelo saem do quadrado
export function arvoreDoQuadrado(i, k, cod) {
  const h = (Math.imul(i, 73856093) ^ Math.imul(k, 19349663)) >>> 0;
  if ((h & 1023) / 1023 >= (A.dens[cod] || 0)) return null;
  return { x: i * Q + Q / 2 + (((h >>> 10) & 255) / 255 * 2 - 1) * 1.3, z: k * Q + Q / 2 + (((h >>> 18) & 255) / 255 * 2 - 1) * 1.3,
    ry: ((h >>> 26) & 63) / 63 * 6.28, s: 0.85 + ((h >>> 3) & 127) / 127 * 0.4, v: (h >>> 7) % 3 };
}

const s = new Simulacao(D.MAPA_CLAREIRA); // os sólidos de verdade: casas, pedras, ruínas e o que se coleta
const quad = (x, z) => Math.floor(x / Q) + ',' + Math.floor(z / Q);
const tirarQ = new Set(marcas.filter((v) => +v[2] === 9).map((v) => v[0] + ',' + v[1]));
const fora = new Set(A.tirar ? A.tirar.split(',').map(Number) : []);
let tiradas = 0;
for (const t of D.MAPA_CLAREIRA.mata) if (tirarQ.has(quad(t.x, t.z)) && !fora.has(t.n)) { fora.add(t.n); tiradas++; }
const ficam = D.MAPA_CLAREIRA.mata.filter((t) => !fora.has(t.n));

// ---------- o que não pode ter árvore ----------
const pontos = []; // [x, z, folga, motivo]
for (const V of D.VILAS_MUNDO) {
  for (const c of V.casas || []) { const M = MODELOS_VILA[c.m] || {}; pontos.push([c.x, c.z, (M.w != null ? Math.hypot(M.w, M.d) / 2 : (M.r || 3)) + 3, 'vila']); }
  for (const e of V.enfeites || []) pontos.push([e.x, e.z, (MODELOS_VILA[e.m]?.r || 0.5) + 1.2, 'vila']);
  if (V.praca) pontos.push([V.praca.x, V.praca.z, V.praca.r + 2, 'vila']);
}
for (const n of D.MAPA_CLAREIRA.npcs) pontos.push([n.x, n.z, 5, 'NPC']);
for (const n of D.MERCADORES_PACK) pontos.push([n.x, n.z, 6, 'mercador']);
for (const e of D.MAPA_CLAREIRA.estacoes || []) pontos.push([e.x, e.z, 5, 'estação']);
for (const t of D.TOTENS.lista) pontos.push([t.x, t.z, 6, 'totem']);
for (const c of D.CACA) pontos.push([c.x, c.z, c.r + 3, c.boss ? 'arena de boss' : 'campo de caça']);
for (const l of LUGARES_MUNDO) pontos.push([l.x, l.z, l.r + 6, 'lugar do mapa']);
for (const M of D.MINAS_PVP.grandes || []) pontos.push([M.x, M.z, M.r + 4, 'mina']);
for (const [, , x, z] of D.MINAS_PVP.avulsos || []) pontos.push([x, z, 3, 'mina']);
pontos.push([ARENA_PVP.x, ARENA_PVP.z, ARENA_PVP.r + 4, 'arena PvP']);
for (const o of s.coletaveis.values()) if (o.tipo !== 'arvore') pontos.push([o.x, o.z, 2.5, 'pedra ou veio']);
for (const r of s.obstaculosRocha || []) pontos.push([r.x, r.z, r.r + 1.5, 'pedra']);
const estradas = ESTRADAS_MUNDO.map((E) => E.curva);
const perto = (C, x, z, d) => C.some(([px, pz]) => Math.abs(px - x) < d && Math.abs(pz - z) < d && Math.hypot(px - x, pz - z) < d);
function motivo(x, z) {
  // água: mar (o chão do mundo grande abaixo de -0,9, com 8 m de folga) e lagos (o mapa de antes é plano no 0)
  if (!D.MAPA_CLAREIRA.andavelMundo(x, z, 8) || noLago(x, z) || pertoDaAgua(x, z, 3)) return 'água';
  const alt = (a, b) => s.terreno.altura(a, b), y = alt(x, z);
  let inc = 0; for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) inc = Math.max(inc, Math.abs(alt(x + dx, z + dz) - y) / 1.5);
  if (inc > 0.6) return 'ladeira';
  if (estradas.some((C) => perto(C, x, z, 6.5))) return 'estrada';
  if (RIOS_MUNDO.some((R) => perto(R.curva, x, z, 8))) return 'rio';
  for (const V of D.VILAS_MUNDO) if (V.ruas && Math.abs(V.x - x) < V.raio + 40 && Math.abs(V.z - z) < V.raio + 40 && distRuas(V.ruas, x, z) < (V.cidade?.largura || CALCADA.largura) / 2 + 1.5) return 'vila';
  for (const T of D.VILAS_TERRENO) if (T.area && ((x - T.area.x) / (T.area.rx + 4)) ** 2 + ((z - T.area.z) / (T.area.rz + 4)) ** 2 < 1) return 'terreno de jogador';
  if (QUADRADOS_PLANTIO.has(quad(x, z))) return 'área de plantio';
  for (const c of s.casas || []) { const dx = x - c.x, dz = z - c.z, lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos; if (Math.abs(lx) < c.hw + 2 && Math.abs(lz) < c.hd + 2) return 'casa'; }
  for (const [px, pz, f, m] of pontos) if (Math.abs(px - x) < f && Math.abs(pz - z) < f && Math.hypot(px - x, pz - z) < f) return m;
  // ruínas, rochedos e troncos caídos (sólidos)
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of s.mata.get((Math.floor(x / 6) + a) * 10007 + Math.floor(z / 6) + b) || []) if (o.r > 0.6 && Math.hypot(o.x - x, o.z - z) < o.r + 1.5) return 'pedra ou ruína';
  return '';
}

// ---------- pôr ----------
const novas = [], recusas = {};
const longe = (x, z) => !ficam.some((t) => Math.abs(t.x - x) < A.folga && Math.abs(t.z - z) < A.folga && Math.hypot(t.x - x, t.z - z) < A.folga)
  && !novas.some((t) => Math.abs(t.x - x) < A.folga && Math.abs(t.z - z) < A.folga && Math.hypot(t.x - x, t.z - z) < A.folga);
const porQ = marcas.filter((v) => +v[2] >= 1 && +v[2] <= 3).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
let sorteio = 0;
for (const [i, k, cod] of porQ) {
  const t = arvoreDoQuadrado(+i, +k, +cod); if (!t) { sorteio++; continue; }
  const m = motivo(t.x, t.z) || (longe(t.x, t.z) ? '' : 'outra árvore perto');
  if (m) { recusas[m] = (recusas[m] || 0) + 1; continue; }
  novas.push({ x: +t.x.toFixed(2), z: +t.z.toFixed(2), s: +t.s.toFixed(2), ry: +t.ry.toFixed(2), v: t.v });
}

const ate = Math.max(...marcas.map((v) => +v[3]));
console.log(`Marcas novas: ${porQ.length} quadrados de pôr, ${tirarQ.size} de tirar (até ${new Date(ate).toISOString()})`);
console.log(`Tirar: ${tiradas} árvores saem`);
console.log(`Pôr: ${novas.length} árvores entram (${sorteio} quadrados sem árvore pelo sorteio da densidade)`);
for (const [m, n] of Object.entries(recusas).sort((a, b) => b[1] - a[1])) console.log(`  ${n} não entraram: ${m}`);
if (soVer) process.exit(0);

// ---------- grava em dados.js ----------
const arq = path.join(RAIZ, 'shared/dados.js');
let txt = fs.readFileSync(arq, 'utf8');
const ini = txt.indexOf('export const ARVORES_ADMIN = {'), fim = txt.indexOf(' };', ini) + 3;
if (ini < 0 || fim < 3) throw new Error('ARVORES_ADMIN não achado em dados.js');
const por = [A.por, novas.map((a) => `${a.x},${a.z},${a.s},${a.ry},${a.v}`).join(';')].filter(Boolean).join(';');
const tirar = [...fora].sort((a, b) => a - b).join(',');
const bloco = txt.slice(ini, fim)
  .replace(/ate: \d+,/, `ate: ${ate},`)
  .replace(/\n {2}por: '[^']*',/, `\n  por: '${por}',`)
  .replace(/\n {2}tirar: '[^']*' \};/, `\n  tirar: '${tirar}' };`);
txt = txt.slice(0, ini) + bloco + txt.slice(fim);
fs.writeFileSync(arq, txt);
console.log('gravado em shared/dados.js; exportando o mundo do app (mundo.json)...');
execFileSync('node', [path.join(RAIZ, 'client/exportar-godot/mundo.mjs')], { stdio: 'inherit', cwd: RAIZ });
