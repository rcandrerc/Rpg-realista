// Bots evoluem o equipamento com os catalisadores que ganham (André 2026-12-21: "eles só estão fazendo reforço, mas eles não
// evoluem o equipamento... as pedras que eles ganham para fazer upgrade, não vi ninguém usando até hoje"). Confere:
// 1. com Selos e sem Runas, a peça da vez é uma armadura (antes esperava as Runas da arma para sempre);
// 2. a síntese em cadeia: para o Lendário sem 10 Épicos, faz primeiro o Épico com os Raros;
// 3. a meta do leilão não segura o ouro da síntese;
// 4. em casa, o material da evolução que falta sai do Baú do Clã;
// 5. com as pedras da síntese na mochila, o reforço guarda o ouro dela.
// Uso: node ferramentas/testes/bot-evoluir-equip.mjs
import { Simulacao, MAPA_CLAREIRA, HISTORIA, CATALISADOR as CAT, CLAS_NPC } from '../../shared/index.js';
import { catalisadorAlcancavelBot, degrauSinteseBot } from '../../shared/regra-bot.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc(); s.refazerBases?.();
const C = CLAS_NPC[0], x = s.amigosIa.find((o) => o.AMIGA.id === C.lider);
x.amigaEntrar('ninguem', false);
const a = x.amiga;
ok(a, `líder ${x.AMIGA.nome} no mundo`);
a.prog.hist = { v: 2, p: HISTORIA.length, ac: false, e: 0, n: 0, m: 0 }; a.prog.nivel = 80;
a.prog.atr = { ...(a.prog.atr || {}), for: 60, int: 20 }; a.prog.mochila.fill(null);
for (const l of Object.keys(a.prog.equip)) a.prog.equip[l] = null;
a.prog.equip.espada = { k: 'espada', r: 1 }; a.prog.equip.corpo = { k: 'peitoral', r: 1 };
a.prog.ouro = 20000;
// 1
a.prog.mochila[0] = { k: CAT.armadura[0], n: 30 }; // 30 Selos Raros, nenhuma Runa
ok(x.pecaEvoluirAmiga(a)?.l === 'corpo', 'sem Runas e com Selos: a peça da vez é o peitoral');
const sn = x.sinteseQualAmiga(a);
ok(sn?.k === CAT.armadura[1], 'vai sintetizar o Selo Épico');
// 3
a.leilaoBot = { poupado: 50000, meta: { preco: 40000 } };
ok(x.sinteseQualAmiga(a)?.k === CAT.armadura[1], 'a meta do leilão (40 mil) não segura os 8 mil da síntese');
a.leilaoBot = null;
// 5 (simulação 2026-12-22): com as pedras para a síntese, o reforço deixa guardado o ouro dela
{ const tent = (ouro) => { a.prog.ouro = ouro; a.prog.equip.corpo.e = 0; a.prog.equip.espada.e = 0; x.reforcoAmiga(a); return a.prog.ouro; };
  ok(tent(8600) >= 8000, 'com 30 Selos Raros e 8.600 de ouro: o reforço não gasta os 8 mil da síntese');
  a.prog.mochila[0] = { k: CAT.armadura[0], n: 3 };
  ok(tent(8600) < 8600, 'com só 3 Selos (sem síntese à vista): reforça com o ouro');
  a.prog.mochila[0] = { k: CAT.armadura[0], n: 30 }; a.prog.ouro = 20000; a.prog.equip.corpo.e = 0; a.prog.equip.espada.e = 0; }
// 2
ok(catalisadorAlcancavelBot([{ k: CAT.armadura[0], n: 100 }], CAT.armadura[2]) === 1, '100 Selos Raros alcançam 1 Selo Lendário');
ok(degrauSinteseBot([{ k: CAT.armadura[0], n: 100 }], 'armadura', 3) === 2, 'para o Lendário sem Épicos: faz o Épico primeiro');
ok(degrauSinteseBot([{ k: CAT.armadura[1], n: 10 }], 'armadura', 3) === 3, 'com 10 Épicos: faz o Lendário');
// 4
a.prog.mochila.fill(null); a.prog.mochila[0] = { k: CAT.armadura[1], n: 1 };
const R = s.receitaEvoluir(a.prog.equip.corpo), K = { bot: true, C, E: s.clasNpc[C.id] }, B = s.bauDoCla(K), casa = s.lugarBauCla(K);
if (casa) {
  for (const [k, n] of Object.entries(R.usa)) if (!CAT.armadura.includes(k)) B.itens[B.itens.indexOf(null)] = k === 'barra_ferro' ? { k: 'minerio_ferro', n: n * 3 } : { k, n: n + 5 }; // a barra de ferro só em minério
  B.itens[B.itens.indexOf(null)] = { k: 'carvao', n: 10 };
  { const B0 = JSON.stringify(B.itens); const n0 = s.faltaClaNpc(C, K.E, a); B.itens.fill(null); const f = s.faltaClaNpc(C, K.E, a);
    ok(f.couro > 0 && f.tecido > 0 && f.ferro > 0, `baú vazio: o líder pede o material da evolução (${JSON.stringify(f)})`); B.itens.splice(0, B.itens.length, ...JSON.parse(B0)); }
  a.x = casa.x + 1; a.z = casa.z;
  ok(x.materialEvoluirDoBauAmiga(a), 'em casa pegou do Baú do Clã o material da evolução (a barra de ferro fundida do minério)');
  for (const [k, n] of Object.entries(R.usa)) ok(a.prog.mochila.some((o) => o?.k === k && o.n >= n), `tem ${n} ${k}`);
  ok(x.evoluirQualAmiga(a)?.l === 'corpo', 'e vai evoluir o peitoral');
  a.x = casa.x + 200; a.prog.mochila.fill(null); a.prog.mochila[0] = { k: CAT.armadura[1], n: 1 };
  ok(!x.materialEvoluirDoBauAmiga(a), 'longe de casa não pega');
} else ok(false, 'cidade do clã bot sem Baú do Clã');
