// Pedras no baú da dungeon em degraus (André 2026-12-22: "Dungeon um 100% de vir rara, 25 ou 50 de vir épica, DG 2 100%
// rara 60 ou 70 épica, DG 3 rara épica lendária"): `pedras` de cada dungeon (shared/dados.js), tiradas em bauCorrida.
// Confere as garantidas em toda abertura e a chance aproximada em 400 aberturas.
// Uso: node ferramentas/testes/dungeon-pedra-epica.mjs
import { Simulacao, MAPA_CLAREIRA, CATALISADOR as CAT } from '../../shared/index.js';
import { DUNGEONS } from '../../shared/dados.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.prog.nivel = 100;
ok(DUNGEONS.length >= 6 && DUNGEONS.every((D) => D.corrida.pedras?.length), `${DUNGEONS.length} dungeons, todas com pedras no baú`);
const conta = (c) => a.prog.mochila.reduce((t, o) => t + (o && (o.k === CAT.arma[c] || o.k === CAT.armadura[c]) ? o.n || 1 : 0), 0);
const N = 400;
for (const D of DUNGEONS) {
  const P = D.corrida.pedras, soma = [0, 0, 0], sempre = [true, true, true];
  for (let i = 0; i < N; i++) {
    a.prog.mochila.fill(null);
    s.bauCorrida({ def: D, dg: D.id }, a);
    for (let c = 0; c < 3; c++) { const q = conta(c); soma[c] += q; const g = P.filter((x) => x.c === c && x.ch == null).reduce((t, x) => t + x.n, 0); if (q < g) sempre[c] = false; }
  }
  const esperado = (c) => P.filter((x) => x.c === c).reduce((t, x) => t + x.n * (x.ch ?? 1), 0);
  for (let c = 0; c < 3; c++) {
    const m = soma[c] / N, e = esperado(c), nome = ['Rara', 'Épica', 'Lendária'][c];
    ok(sempre[c] && Math.abs(m - e) <= Math.max(0.08, e * 0.2), `${D.nome} (Nv ${D.corrida.nivel}): pedra ${nome} ${m.toFixed(2)} por baú (esperado ${e})`);
  }
}
