// O miolo da cidade é sempre plano (André 2026-12-24: "o meio subiu uns calombos do nada... um monte de prédio dentro da
// terra"): as rampas de perto da estrada, da água e da cidade vizinha (estrada-intocavel.mjs, cidade-vizinha-chao.mjs)
// entravam até o meio da cidade. O chão a até TERRAPLENO.nucleo m do centro fica na altura da cidade, menos na própria
// estrada e na casa da grade colada nela. Confere em lugares de cidade do mapa todo, no tamanho de Capital, e com uma
// cidade vizinha que já estava e com outra altura.
// Uso: node ferramentas/testes/miolo-plano.mjs
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { motivoBase } from '../../shared/base.js';
import { gradeDoMundo, alturaOrigGrade } from '../../shared/relevo.js';
import { aplainar, nivelDaBase, meioDoPlato, distEstrada, TERRAPLENO } from '../../shared/terrapleno.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
new Simulacao(MAPA_CLAREIRA);
const G = gradeDoMundo(), DE = distEstrada(G), R = TERRAPLENO.nucleo, m = meioDoPlato(60);
let longe = 0, lugares = 0, casas = 0, torta = 0, vizinha = 0, estrada = 0;
// o maior desvio da altura y no miolo (sem a estrada, a água e a casa colada nelas)
const miolo = (ed, x, z, y) => {
  let n = 0, ruim = 0;
  for (let j = Math.ceil((z - R - G.z0) / G.passo); j <= (z + R - G.z0) / G.passo; j++) for (let i = Math.ceil((x - R - G.x0) / G.passo); i <= (x + R - G.x0) / G.passo; i++) {
    const k = j * G.nx + i; if (DE[k] <= 3 || Math.hypot(G.x0 + i * G.passo - x, G.z0 + j * G.passo - z) > R) continue;
    n++; if (Math.abs((ed.has(k) ? ed.get(k) : alturaOrigGrade(k)) - y) > 0.01) ruim++;
  }
  return [n, ruim];
};
for (let x = G.x0 + 100; x < G.x0 + G.nx * G.passo - 100; x += 120) for (let z = G.z0 + 100; z < G.z0 + G.nz * G.passo - 100; z += 120) {
  if (motivoBase(x, z, 'chama', [])) continue;
  const n = nivelDaBase({ x, z }, [], m); if (!n) continue;
  lugares++;
  const ed = new Map(); aplainar(G, ed, x, z, n.y, n.wmax, m, []);
  const [c, r] = miolo(ed, x, z, n.y); casas += c; torta += r;
  // no resto da terra da cidade, longe da estrada e da água, também não sobra morrinho nem buraquinho
  for (const [k, h] of ed) { const px = G.x0 + (k % G.nx) * G.passo, pz = G.z0 + Math.floor(k / G.nx) * G.passo; if (Math.abs(px - x) <= m && Math.abs(pz - z) <= m && (DE[k] / 3 - 1) * G.passo >= TERRAPLENO.beira && Math.abs(h - n.y) > 0.01) longe++; }
  for (const [k, h] of ed) if (DE[k] === 0 && h !== alturaOrigGrade(k)) estrada++;
  // vizinha que já estava, 14 m mais alta, com 20 m de vão entre os platôs
  const e2 = new Map(), X = x + 2 * m + 20; aplainar(G, e2, x, z, n.y, n.wmax, m, [[X, z, m, n.y + 14]]);
  vizinha += miolo(e2, x, z, n.y)[1];
}
ok(lugares > 100, `${lugares} lugares de cidade no mapa`);
ok(torta === 0, `o miolo (${R} m) fica plano em todos (${torta} casas tortas de ${casas})`);
ok(longe === 0, `e o resto da terra da cidade a mais de ${TERRAPLENO.beira} m da estrada e da água também (${longe} casas tortas)`);
ok(vizinha === 0, `e com uma cidade vizinha mais alta que já estava lá (${vizinha} casas tortas)`);
ok(estrada === 0, `a estrada e a água continuam sem mudar (${estrada})`);
const gd = fs.readFileSync(new URL('../../godot-prototipo/base_cla.gd', import.meta.url), 'utf8');
ok(new RegExp(`"nucleo": ${R}\\.0`).test(gd) && (gd.match(/_fator_miolo\(/g) || []).length === 3, 'o app faz a mesma conta (base_cla.gd _aplainar)');
