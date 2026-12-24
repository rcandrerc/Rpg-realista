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
import { aplainar, nivelDaBase, meioDoPlato, distEstrada, TERRAPLENO, barrancoDoRio, RIO_LEITO, RIO_BORDA } from '../../shared/terrapleno.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
new Simulacao(MAPA_CLAREIRA);
const G = gradeDoMundo(), DE = distEstrada(G), R = TERRAPLENO.nucleo, m = meioDoPlato(60);
let margem = 0, cortes = 0, morro = 0, pior = null, longe = 0, lugares = 0, casas = 0, torta = 0, vizinha = 0, estrada = 0;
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
  for (const [k, h] of ed) if (DE[k] === 0 && h !== alturaOrigGrade(k)) {
    if (!barrancoDoRio(G, k)) { estrada++; continue; }
    // o barranco do rio só desce, e fica acima da água do leito vizinho
    cortes++; if (h > alturaOrigGrade(k)) margem++;
    for (const v of [k - 1, k + 1, k - G.nx, k + G.nx]) if (G.rio[v] >= RIO_LEITO && h < alturaOrigGrade(k) && h < alturaOrigGrade(v) + RIO_BORDA - TERRAPLENO.rampa * G.passo - 0.01) margem++;
  }
  // morro nenhum em pé por causa da água, nem na casa colada nela (André 2026-12-24: "um morro alto no meio... tem um lago
  // perto, mas no máximo deveria deformar para baixo"); acima da cidade só o que uma estrada ou o leito de um rio mais alto pede, em rampa
  const ruas = [];
  for (let j = Math.floor((z - 110 - G.z0) / G.passo); j <= (z + 110 - G.z0) / G.passo; j++) for (let i = Math.floor((x - 110 - G.x0) / G.passo); i <= (x + 110 - G.x0) / G.passo; i++) { const k = j * G.nx + i; if (i >= 0 && j >= 0 && i < G.nx && j < G.nz && (G.estrada[k] >= 1 || G.rio[k] >= RIO_LEITO)) { const a = alturaOrigGrade(k) + (G.estrada[k] >= 1 ? 0 : RIO_BORDA); if (a > n.y) ruas.push([G.x0 + i * G.passo, G.z0 + j * G.passo, a]); } }
  for (let j = Math.ceil((z - 60 - G.z0) / G.passo); j <= (z + 60 - G.z0) / G.passo; j++) for (let i = Math.ceil((x - 60 - G.x0) / G.passo); i <= (x + 60 - G.x0) / G.passo; i++) {
    const k = j * G.nx + i, px = G.x0 + i * G.passo, pz = G.z0 + j * G.passo, sobe = (ed.has(k) ? ed.get(k) : alturaOrigGrade(k)) - n.y;
    if ((DE[k] === 0 && !barrancoDoRio(G, k)) || sobe < 0.3 || Math.hypot(px - x, pz - z) > 60) continue;
    if (!ruas.some((q) => n.y + sobe <= q[2] - 0.2 * Math.hypot(px - q[0], pz - q[1]) + 0.05)) { morro++; if (!pior || sobe > pior[0]) pior = [+sobe.toFixed(1), px, pz]; }
  }
  // vizinha que já estava, 14 m mais alta, com 20 m de vão entre os platôs
  const e2 = new Map(), X = x + 2 * m + 20; aplainar(G, e2, x, z, n.y, n.wmax, m, [[X, z, m, n.y + 14]]);
  vizinha += miolo(e2, x, z, n.y)[1];
}
ok(lugares > 100, `${lugares} lugares de cidade no mapa`);
ok(torta === 0, `o miolo (${R} m) fica plano em todos (${torta} casas tortas de ${casas})`);
ok(longe === 0, `e o resto da terra da cidade a mais de ${TERRAPLENO.beira} m da estrada e da água também (${longe} casas tortas)`);
ok(morro === 0, `nenhum morro em pé dentro da cidade perto da água (${morro} casas, a pior ${JSON.stringify(pior)})`);
ok(vizinha === 0, `e com uma cidade vizinha mais alta que já estava lá (${vizinha} casas tortas)`);
ok(cortes > 0 && margem === 0, `o barranco do rio mais alto que a cidade desce, sem sair água do rio (${cortes} casas cortadas, ${margem} erradas)`);
ok(estrada === 0, `a estrada e a água continuam sem mudar (${estrada})`);
const gd = fs.readFileSync(new URL('../../godot-prototipo/base_cla.gd', import.meta.url), 'utf8');
ok(new RegExp(`"nucleo": ${R}\\.0`).test(gd) && (gd.match(/_fator_miolo\(/g) || []).length === 3 && /func _apoios\(/.test(gd), 'o app faz a mesma conta (base_cla.gd _aplainar)');
