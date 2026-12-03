// Caravana do líder bot sem recruta (André 2026-12-03: "assim que tiver o carrinho já poderia fazer... se não tiver, ele vai
// sozinho"; "a partir do momento que tem o recruta, ele sempre vai chamar todos"): sem recruta o líder sai sozinho, põe os
// packs no carrinho, dirige, tira e entrega um por um; o ouro vai para o cofre. Com recruta, chama todos e não sai sozinho.
// Uso: node ferramentas/testes/caravana-sozinho.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, FERRAMENTAS_FAZENDA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { guardar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
E.m.length = 0; E.fora = C.membros.filter((id) => id !== C.lider); E.nv = 1; E.cofre = 1e6; E.prox = Date.now() + 1e9;
const A0 = s.mercadoresPack().find((n) => n.id === 'm_metal');
L.x = A0.x + 3; L.z = A0.z + 6; L.prog.nivel = 60; L.morto = false; L.ia.av = null;
L.prog.vigor = { v: 100, t: Date.now() };
const b = (E.bau = Array(CLA.bauCla).fill(null));
for (const [k, q] of Object.entries(FERRAMENTAS_FAZENDA.carrinho.custo)) guardar(b, { k, n: q });
guardar(b, { k: 'lenha', n: 400 }); guardar(b, { k: 'tecido', n: 20 }); guardar(b, { k: 'carvao', n: 20 }); guardar(b, { k: 'couro', n: 80 }); guardar(b, { k: 'carne', n: 20 });
E.carT = 0;
ok(s.caravanaClaNpc(C, E, L, s.amigosIa) === true && E.car && E.car.membros.length === 0, `clã Nv 1 sem recruta: o líder sai sozinho (${E.carNao || 'saiu'})`);
const K = E.car, cofre0 = E.cofre; let passos = 0, gasto = 0;
{ const pg = s.pagarCofreNpc.bind(s); s.pagarCofreNpc = (E2, L2, v) => { const c0 = E2.cofre | 0, r = pg(E2, L2, v); if (E2 === E) gasto += c0 - (E2.cofre | 0); return r; }; }
while (E.car && passos < 20 * 60 * 30) { s.passo(1 / 20); passos++; if (passos % 1200 === 0) s.caravanaClaNpc(C, E, L, s.amigosIa); }
console.log('feitos', K.feitos, 'entregues', K.entregues, 'ouro', K.ouro, 'empacou', !!K.empacou, 'passos', passos);
ok(K.feitos > 0, `fez packs sozinho (${K.feitos})`);
if (!K.empacou) {
  ok(K.entregues === K.feitos, `entregou tudo sozinho (${K.entregues}/${K.feitos})`);
  s.caravanaClaNpc(C, E, L, s.amigosIa);
  ok(!E.car && E.cofre === cofre0 + K.ouro - gasto && K.ouro > 0, `ouro no cofre do clã (+${K.ouro})`);
}
// com recruta: chama todos e não sai sozinho enquanto ninguém chegou
{
  const s2 = new Simulacao(MAPA_CLAREIRA); const p2 = s2.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p2.criando = false; p2.x = -900; p2.z = -900;
  s2.carregarClasNpc(null); for (const ctx of s2.amigosIa) ctx.amigaEntrar('P', false);
  const E2 = s2.clasNpc.geada, L2 = s2.liderNpc(C);
  E2.m.length = 0; E2.fora = C.membros.filter((id) => id !== C.lider); E2.nv = 2; E2.cofre = 1e6; E2.prox = Date.now() + 1e9;
  const m = sortearRecruta(Math.random, CLA.tiers[0], 60, Date.now()); m.fn = { k: 'grind' }; E2.m.push(m); s2.criarRecrutaNpc(C, m, true);
  const r = s2.amigosIa.find((x) => x.AMIGA.id === m.id)?.amiga; r.x = A0.x + 400; r.z = A0.z + 400; r.morto = false;
  L2.x = A0.x + 3; L2.z = A0.z + 6; L2.prog.nivel = 60; L2.prog.vigor = { v: 100, t: Date.now() };
  const b2 = (E2.bau = Array(CLA.bauCla).fill(null));
  for (const [k, q] of Object.entries(FERRAMENTAS_FAZENDA.carrinho.custo)) guardar(b2, { k, n: q });
  guardar(b2, { k: 'lenha', n: 400 }); guardar(b2, { k: 'tecido', n: 20 }); guardar(b2, { k: 'carvao', n: 20 }); guardar(b2, { k: 'couro', n: 80 }); guardar(b2, { k: 'carne', n: 20 });
  E2.carT = 0; s2.caravanaClaNpc(C, E2, L2, s2.amigosIa);
  ok(!E2.car && /chamando 1/.test(E2.carNao || ''), `com 1 recruta longe: chama e espera (${E2.carNao})`);
  E2.carChama = s2.tempo - 1; E2.carT = 0; s2.caravanaClaNpc(C, E2, L2, s2.amigosIa);
  ok(!E2.car, 'a chamada venceu e o recruta não chegou: não sai sozinho');
  r.x = L2.x + 2; r.z = L2.z + 1; E2.carT = 0; s2.caravanaClaNpc(C, E2, L2, s2.amigosIa);
  ok(E2.car && E2.car.membros.includes(m.id), 'o recruta chegou: sai com ele');
}
