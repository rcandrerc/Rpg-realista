// Salário dos soldados: a fórmula de antes (André 2026-12-20: "o salário volte ao que era antes mas continue indo pros
// recrutas"; Nv 20 = 106, Nv 50 = 322, Nv 80 = 646, Nv 100 = 922 por semana), vai para a BOLSA do soldado; a taxa semanal
// da base acabou.
// Vale igual para o clã do jogador e o clã bot. Sem rede. Uso: node ferramentas/testes/cidade-salario.mjs
import { Simulacao, MAPA_CLAREIRA, CLA, CLAS_NPC } from '../../shared/index.js';
import { semanaDe } from '../../shared/cla.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const T = null; // a semana não depende do tipo (semanaDe ignora T)
ok([[20, 106], [50, 322], [80, 646], [100, 922]].every(([n, v]) => semanaDe(T, n) === v), `a semana de antes (sem o x3): ${[20, 50, 80, 100].map((n) => semanaDe(T, n)).join(', ')}`);

// clã do jogador: o cofre paga, a bolsa do recruta recebe
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana', undefined, { conta: 9 });
j.criando = false; j.ciente = true; j.prog.nivel = 40; j.prog.ouro = 20000;
s.cla('A', { acao: 'fundar', nome: 'Lobos do Norte' }); j.prog.cla.nv = CLA.max;
const rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); j.x = rec.x + 1; j.z = rec.z;
s.cla('A', { acao: 'recrutar', tier: 'recruta' });
const c = j.prog.cla, m = c.m[0], x = s.recrutasNoMundo(j)[0];
ok(!!x, 'contratou um recruta');
const v = semanaDe(null, m.nv), o0 = x.amiga.prog.ouro | 0;
c.cofre = v + 50; c.sem = Date.now() - 1; s.cobrarCla(j);
ok(c.cofre === 50, `o cofre pagou a semana (${v})`);
ok((x.amiga.prog.ouro | 0) === o0 + v, `a semana foi para a bolsa do recruta (${o0} -> ${x.amiga.prog.ouro})`);
ok(c.log.some((l) => /Semana de/.test(l.txt)) && !c.log.some((l) => /Taxa da base/.test(l.txt)), 'sem taxa da base no registro');

// clã bot: a mesma regra (passoClasNpc paga do cofre para a bolsa)
const s2 = new Simulacao(MAPA_CLAREIRA);
s2.carregarClasNpc(null); s2.passoBasesNpc();
const C = CLAS_NPC.find((k) => k.id === 'geada'), E = s2.clasNpc.geada;
ok(s2.contasSemanaNpc(C, E) === E.m.reduce((t, o) => t + Math.round(semanaDe(null, o.nv) * (1 + Math.max(0, E.m.length - CLA.extra.de) * CLA.extra.por)), 0), 'as contas do clã bot: só os salários (sem taxa)');
const ids = new Set(E.m.map((o) => o.id)), bolsa = () => s2.amigosIa.filter((y) => ids.has(y.AMIGA.id) && y.amiga).reduce((t, y) => t + (y.amiga.prog.ouro | 0), 0);
if (E.m.length && s2.amigosIa.some((y) => ids.has(y.AMIGA.id) && y.amiga)) {
  E.cofre = 1e6; const b0 = bolsa(); E.sem = Date.now() - 1;
  s2.passoClasNpc();
  ok(bolsa() > b0, `os recrutas do clã bot receberam na bolsa (${b0} -> ${bolsa()})`);
} else ok(s2.pagarSoldado('nada', 10) === false, 'clã bot sem recruta no mundo neste teste: pagarSoldado sem corpo não paga');
