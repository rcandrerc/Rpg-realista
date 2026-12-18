// O salão da base é de entrar (André 2026-12-01): vão da frente sem porta, dentro livre. Uso: node ferramentas/testes/salao-entrar.mjs
import './_base-antiga.mjs';
import '../../shared/simulacao.js';
import { montarBase, salaoDe, nvBase } from '../../shared/base.js';
let falhou = 0;
const ok = (c, t) => { console.log((c ? 'ok ' : 'FALHOU ') + t); if (!c) falhou++; };
const dentroCaixa = (c, x, z, r = 0.45) => Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r; // herói de raio 0,45
for (const nv of [1, 2, 3, 4, 5]) {
  const D = montarBase({ x: 0, z: 0, nv }), S = D.pecas.find((o) => o.m.startsWith('salao_'));
  ok(!!S && S.m === (nv >= 5 ? 'salao_castelo' : 'salao_pedra'), `Nv ${nv}: tem o salão de entrar (${S?.m} ${S?.w}x${S?.d})`);
  const paredes = D.sol.filter((c) => c.casa && Math.abs(c.x - S.x) <= S.w / 2 + 0.01 && Math.abs(c.z - S.z) <= S.d / 2 + 0.01);
  ok(paredes.length === 4 + 1 && !paredes.some((c) => dentroCaixa(c, S.x, S.z)), `Nv ${nv}: o meio do salão é livre`);
  const fz = S.z + S.d / 2 - 0.2;
  ok(!paredes.some((c) => dentroCaixa(c, S.x, fz)) && !paredes.some((c) => dentroCaixa(c, S.x + (S.vao / 2 - 0.5), fz)), `Nv ${nv}: o herói passa pelo vão da frente (${S.vao} m, sem porta)`);
  ok(paredes.some((c) => dentroCaixa(c, S.x, S.z - S.d / 2 + 0.2)), `Nv ${nv}: a parede do fundo é sólida`);
  ok(paredes.some((c) => dentroCaixa(c, S.x + S.w / 2 - 0.2, S.z)) && paredes.some((c) => dentroCaixa(c, S.x - S.w / 2 + 0.2, S.z)), `Nv ${nv}: as paredes dos lados são sólidas`);
  ok(Math.abs(S.x - (S.x)) < 1e-9 && S.z - S.d / 2 >= -D.centro / 2 && S.z + S.d / 2 <= D.centro / 2, `Nv ${nv}: cabe no centro`);
}
if (falhou) { console.log(`\n${falhou} falha(s)`); process.exit(1); }
