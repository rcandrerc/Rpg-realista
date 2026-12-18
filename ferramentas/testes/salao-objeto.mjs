// O salão (castelo no Nv 5 do clã) é um objeto como a bancada (André 2026-12-01): desmonta, vai para a mochila e põe onde quiser no centro.
// Uso: node ferramentas/testes/salao-objeto.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
for (const nvCla of [2, 4, 5]) {
  const s = new Simulacao(MAPA_CLAREIRA);
  const ev = () => { const e = s.eventos; s.eventos = []; return e; };
  const avisos = () => ev().filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ');
  const pc = acharLugarBase(-6, 1, 'chama', []);
  const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
  a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
  s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
  a.prog.cla.nv = nvCla; a.prog.cla.cofre = 99999;
  s.cla('A', { acao: 'base' }); ev();
  let B = s.baseDe(a); const D = () => s.basesDesenho[B.k];
  const nObra = () => a.prog.mochila.reduce((n, o) => n + (o && o.k === 'obra_salao_cla' ? o.n : 0), 0);
  const sal = () => D().pecas.find((q) => q.m.startsWith('salao_'));
  const T = `Nv ${nvCla}: `;
  ok(!!sal() && D().salao && !D().salao.fora, T + 'tem o salão');
  const p0 = { x: sal().x, z: sal().z };
  s.construir('A', { k: 'salao_cla', x: B.x, z: B.z }); ok(/já está na base/.test(avisos()), T + 'salão na base não põe outro');
  s.desmontar('A', { salao: 1 }); ok(!sal() && B.salaoFora && nObra() === 1 && D().salao.fora === 1, T + 'desmontou: foi para a mochila (1 objeto): ' + avisos());
  ok(!D().pecas.some((q) => q.m === 'estandarte' && Math.abs(q.z - (p0.z + D().salao.d / 2)) < 2), T + 'os estandartes do salão foram junto');
  const salvo = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo); B = s.baseDe(a);
  ok(!sal() && nObra() === 1, T + 'o salão desmontado sobrevive a salvar e carregar');
  s.construir('A', { k: 'salao_cla', x: B.x + 60, z: B.z }); ok(!sal() && nObra() === 1 && /dentro da área/.test(avisos()), T + 'fora da cerca não põe');
  const h = D().centro / 2; let pos = null;
  for (let lx = -h + 6; lx <= h - 6 && !pos; lx += 1) for (let lz = -h + 6; lz <= h - 6 && !pos; lz += 1) if (!s.motivoSalao(B, lx, lz) && Math.hypot(lx - (p0.x - B.x), lz - (p0.z - B.z)) > 2) pos = [lx, lz];
  ok(!!pos, T + 'existe outro lugar livre no centro: ' + pos);
  if (!pos) continue;
  s.construir('A', { k: 'salao_cla', x: B.x + pos[0], z: B.z + pos[1] });
  ok(!!sal() && nObra() === 0 && Math.abs(sal().x - (B.x + pos[0])) < 0.6 && Math.abs(sal().z - (B.z + pos[1])) < 0.6, T + 'pôs o salão no lugar escolhido: ' + avisos());
  const vao = D().sol.some((c) => c.casa && Math.abs(c.x - sal().x) < 0.1 && Math.abs(c.z - (sal().z + sal().d / 2)) < 1);
  ok(!!D().bau && D().bau.z > sal().z + sal().d / 2, T + 'o Baú do Clã vai na frente do salão novo');
  const salvo2 = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo2); B = s.baseDe(a);
  ok(!!sal() && Math.abs(sal().x - (B.x + pos[0])) < 0.6, T + 'o lugar novo sobrevive a salvar e carregar');
  // o herói passa pelo vão da frente do salão novo (a parede da frente tem 2 pedaços e o vão no meio)
  const S = D().salao, fz = sal().z + S.d / 2 - 0.2;
  const bate = (x, z) => D().sol.some((c) => { const dx = x - c.x, dz = z - c.z, lx = dx * c.cos + dz * c.sen, lz = -dx * c.sen + dz * c.cos; return Math.abs(lx) < c.hw + 0.3 && Math.abs(lz) < c.hd + 0.3; });
  ok(!bate(sal().x, fz) && !bate(sal().x, sal().z), T + 'passa pelo vão e o meio é livre');
  ok(bate(sal().x - S.w / 2, sal().z), T + 'a parede do lado é sólida');
  // em cima do que já tem não
  s.desmontar('A', { salao: 1 }); ev();
  s.construir('A', { k: 'salao_cla', x: D().forja ? D().forja.fx : B.x + h - 4, z: D().forja ? D().forja.fz : B.z + h - 4 }); ok(!sal() && /ocupado|dentro da área|móvel/.test(avisos()), T + 'em cima da forja/torre não põe');
}
