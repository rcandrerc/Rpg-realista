// Estrada intocável (André 2026-12-24: "criar regra para nenhuma cidade pode modificar estrada... a cidade não precisa
// ser 100% plana. Ela vai acompanhando, vai caindo o nível"): a cidade aplaina o chão em volta (platô e rampa de até
// 90 m), e isso subia ou descia a estrada vizinha (até 29 m; virava paredão na praia). Agora a casa de estrada da grade
// (G.estrada >= 1) nunca muda, e perto dela o chão da cidade volta devagar para o de antes (shared/terrapleno.js
// aplainar, fatorEstrada). Confere em lugares de cidade espalhados pelo mapa, no tamanho de Capital, e numa cidade de
// verdade (fundar + refazerChaoBases, com a estrada da base).
// Uso: node ferramentas/testes/estrada-intocavel.mjs
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { motivoBase, acharLugarBase } from '../../shared/base.js';
import { gradeDoMundo, alturaOrigGrade } from '../../shared/relevo.js';
import { aplainar, nivelDaBase, meioDoPlato, distEstrada, barrancoDoRio } from '../../shared/terrapleno.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const G = gradeDoMundo(), DE = distEstrada(G);
let lugares = 0, perto = 0, mexeu = 0, inc = 0, pior = null;
const alt = (ed, k) => (ed.has(k) ? ed.get(k) : alturaOrigGrade(k));
for (let x = G.x0 + 100; x < G.x0 + G.nx * G.passo - 100; x += 120) for (let z = G.z0 + 100; z < G.z0 + G.nz * G.passo - 100; z += 120) {
  if (motivoBase(x, z, 'chama', [])) continue;
  const m = meioDoPlato(60), n = nivelDaBase({ x, z }, [], m); if (!n) continue;
  lugares++;
  const ed = new Map(); aplainar(G, ed, x, z, n.y, n.wmax, m, []);
  let toca = false;
  for (const [k, h] of ed) {
    if (G.estrada[k] >= 1 && Math.abs(h - alturaOrigGrade(k)) > 1e-6) mexeu++;
    if (DE[k] < 70) {
      toca = true;
      const i = k % G.nx; // a rampa até a estrada: no máximo 60% (ENCOSTA), olhando as casas vizinhas
      // na beira da estrada e da água (casa vizinha que não muda): só o que a cidade piorou (a encosta de antes, morro ou
      // barranco do mapa, fica como era)
      for (const k2 of [k + 1, k - 1, k + G.nx, k - G.nx]) if (Math.abs((k2 % G.nx) - i) <= 1 && k2 >= 0 && k2 < G.h.length && DE[k2] === 0) {
        const novo = Math.abs(alt(ed, k2) - h) / G.passo, velho = Math.abs(alturaOrigGrade(k2) - alturaOrigGrade(k)) / G.passo;
        // o barranco do rio agora desce junto com o morro (miolo-plano.mjs): numa encosta que já era íngreme a conta varia um pouco
        const folga = barrancoDoRio(G, k2) ? 0.2 : 0.02;
        if (novo > Math.max(0.6, velho) + folga && novo - Math.max(0.6, velho) > inc) { inc = novo - Math.max(0.6, velho); pior = [x, z, k, +novo.toFixed(2), +velho.toFixed(2)]; }
      }
    }
  }
  if (toca) perto++;
}
console.log(`  ${lugares} lugares de cidade, ${perto} com estrada a menos de ~90 m`);
ok(lugares > 100 && perto > 20, 'o mapa tem lugares de cidade perto de estrada');
ok(mexeu === 0, `nenhuma casa de estrada muda (${mexeu})`);
ok(inc === 0, `o chão da cidade desce até a estrada e a água sem paredão (perto delas nada passa de 60% nem do que já era: ${JSON.stringify(pior)})`);

// uma cidade de verdade perto de estrada: o chão aplicado na grade, com a estrada da base
const g = s.adicionarJogador('E', 'Edu', undefined, { conta: 7 }); g.criando = false; g.ciente = true; g.prog.nivel = 40;
s.cla('E', { acao: 'fundar', nome: 'Beira' });
const p = acharLugarBase(1700, -150, 'chama', []);
s.cla('E', { acao: 'base', x: p.x, z: p.z });
const B = s.baseDe(g), C = s.chaoBases[B.k];
ok(C?.y != null, 'a cidade fica nivelada');
let difE = 0, cont = 0;
for (let k = 0; k < G.h.length; k++) if (G.estrada[k] >= 1) { const px = G.x0 + (k % G.nx) * G.passo, pz = G.z0 + Math.floor(k / G.nx) * G.passo; if (Math.hypot(px - p.x, pz - p.z) < 250) { cont++; difE = Math.max(difE, Math.abs(G.h[k] - alturaOrigGrade(k))); } }
ok(cont > 0 && difE < 1e-6, `as ${cont} casas de estrada em volta da cidade ficam na altura de antes (${difE.toFixed(3)} m)`);

// o app lê a mesma distância (mundo_grade.json dEstrada) e faz a mesma conta (base_cla.gd _aplainar)
const mg = JSON.parse(fs.readFileSync(new URL('../../godot-prototipo/dados/mundo_grade.json', import.meta.url), 'utf8'));
ok(typeof mg.dEstrada === 'string' && mg.dEstrada.length === DE.length && [...DE].every((v, k) => mg.dEstrada.charCodeAt(k) - 48 === v), 'o mundo_grade.json leva a distância até a estrada (rode node client/exportar-godot/mundo.mjs)');
const gd = fs.readFileSync(new URL('../../godot-prototipo/base_cla.gd', import.meta.url), 'utf8');
ok(/func _fator_estrada\(/.test(gd) && /_fator_estrada\(/.test(gd.slice(gd.indexOf('func _aplainar('))), 'o app desce o chão da cidade até a estrada (base_cla.gd)');
s.basesCla = {}; s.refazerBases();
