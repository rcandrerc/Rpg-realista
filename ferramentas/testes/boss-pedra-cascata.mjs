// Boss de mundo: 1 pedra em cascata (André 2026-12-22: "cascatinha, degrau nos world bosses também"): Mítica > Lendária >
// Épica, senão Rara (BOSSES_MUNDO[].drop.pedras), vezes a penalidade de nível mais leve (DROP_NIVEL_BOSS, piso 35%).
// Uso: node ferramentas/testes/boss-pedra-cascata.mjs
import { Simulacao, MAPA_CLAREIRA, CATALISADOR as CAT, BOSSES_MUNDO } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
j.criando = false;
const conta = (c) => j.prog.mochila.reduce((t, o) => t + (o && (o.k === CAT.arma[c] || o.k === CAT.armadura[c]) ? o.n || 1 : 0), 0);
const N = 800;
const rodar = (id, nh) => { const B = BOSSES_MUNDO[id], soma = [0, 0, 0, 0]; let umaSo = true; j.prog.nivel = nh;
  for (let i = 0; i < N; i++) { j.prog.mochila.fill(null); s.dropBoss({ bm: id, nivel: B.nivel, x: 0, z: 0 }, j); const q = [0, 1, 2, 3].map(conta); q.forEach((v, c) => { soma[c] += v; }); if (q.reduce((a, b) => a + b, 0) > 1) umaSo = false; }
  return { soma: soma.map((v) => v / N), umaSo }; };
for (const [id, B] of Object.entries(BOSSES_MUNDO).filter(([, B]) => B.drop?.pedras && !B.dg)) {
  const P = B.drop.pedras, r = rodar(id, B.nivel);
  const esp = [1 - (P.mitica || 0) - (P.lendaria || 0) - (P.epica || 0), P.epica || 0, P.lendaria || 0, P.mitica || 0];
  ok(r.umaSo && esp.every((e, c) => Math.abs(r.soma[c] - e) <= 0.06), `${B.nome} (Nv ${B.nivel}): 1 pedra; Rara/Épica/Lendária/Mítica ${r.soma.map((v) => (v * 100).toFixed(0) + '%').join('/')} (esperado ${esp.map((v) => (v * 100).toFixed(0) + '%').join('/')})`);
}
const v = rodar('brasaferro', 100), tot = v.soma.reduce((a, b) => a + b, 0);
ok(Math.abs(tot - 0.35) <= 0.06, `Nv 100 no Brasaferro (Nv 28): ainda vem pedra em ${(tot * 100).toFixed(0)}% (piso 35%)`);
