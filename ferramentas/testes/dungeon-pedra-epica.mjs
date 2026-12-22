// Pedra no baú da dungeon em degraus (André 2026-12-22: "Dungeon um 100% de vir rara, 25 ou 50 de vir épica... DG 3 rara
// épica lendária"; "degrau, mas quando ganha uma deixa de ganhar outra"): 1 pedra só por baú, Lendária ou Épica pela
// chance de `pedras` (shared/dados.js), senão Rara. Confere em 600 aberturas de cada dungeon.
// Uso: node ferramentas/testes/dungeon-pedra-epica.mjs
import { Simulacao, MAPA_CLAREIRA, CATALISADOR as CAT } from '../../shared/index.js';
import { DUNGEONS } from '../../shared/dados.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.prog.nivel = 100;
ok(DUNGEONS.length >= 6 && DUNGEONS.every((D) => D.corrida.pedras), `${DUNGEONS.length} dungeons, todas com pedras no baú`);
const conta = (c) => a.prog.mochila.reduce((t, o) => t + (o && (o.k === CAT.arma[c] || o.k === CAT.armadura[c]) ? o.n || 1 : 0), 0);
const N = 600;
for (const D of DUNGEONS) {
  const P = D.corrida.pedras, soma = [0, 0, 0]; let umaSo = true;
  for (let i = 0; i < N; i++) {
    a.prog.mochila.fill(null);
    s.bauCorrida({ def: D, dg: D.id }, a);
    const q = [0, 1, 2].map(conta); q.forEach((v, c) => { soma[c] += v; }); if (q[0] + q[1] + q[2] !== 1) umaSo = false;
  }
  ok(umaSo, `${D.nome} (Nv ${D.corrida.nivel}): sempre 1 pedra só por baú`);
  const esp = [1 - (P.epica || 0) - (P.lendaria || 0), P.epica || 0, P.lendaria || 0];
  for (let c = 0; c < 3; c++) {
    const m = soma[c] / N, nome = ['Rara', 'Épica', 'Lendária'][c];
    ok(Math.abs(m - esp[c]) <= 0.07, `${D.nome}: pedra ${nome} em ${(m * 100).toFixed(0)}% dos baús (esperado ${(esp[c] * 100).toFixed(0)}%)`);
  }
}
