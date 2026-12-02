// TRAVA DA REGRA ÚNICA DOS BOTS (André 2026-12-02: "cria uma trava aí para não conseguir alterar um lado sem o outro...
// meus recrutas, os recrutas do Dário, os recrutas dos Geadas, são todos o mesmo cérebro. Todos os líderes têm o mesmo
// cérebro dos recrutas, com a diferença do adicional de cuidar do clã"). Regras em shared/regra-bot.js.
// 1) Comportamento: o recruta do jogador, o recruta de clã bot (Geada/Dário), o membro antigo e o líder recebem a mesma
//    resposta nas regras de vigor (e, nos próximos PRs, moral e campo de caça).
// 2) Catraca: o número de "se for tal tipo de bot" (AMIGA.clanpc, fixoClaNpc, ...) em cada arquivo só pode CAIR. Regra nova
//    que separa um tipo do outro faz este teste falhar: ponha a regra em shared/regra-bot.js, valendo para todos. Quando a
//    unificação tirar uma separação, baixe o número aqui (o teste avisa).
// Uso: node ferramentas/testes/regra-unica-bots.mjs
import { readFileSync, readdirSync } from 'node:fs';
import '../../shared/index.js'; // ordem dos módulos (simulacao antes do amiga)
import { Amiga } from '../../shared/amiga.js';
import { papelBot, membroDeCla, pisoVigorOrdem, xpDaMoral, moralDoDia, grindDoDia } from '../../shared/regra-bot.js';
import { moralAgora } from '../../shared/cla.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

// os 4 tipos de bot, só com o que diferencia um do outro no código
const tipos = {
  'recruta do jogador': { AMIGA: { id: 'r1', recruta: true, lider: 'c5' } },
  'recruta Geada/Dário': { AMIGA: { id: 'r2', recruta: true, clanpc: 'lobos' } },
  'membro antigo': { AMIGA: { id: 'kira' }, fixoClaNpc: () => true },
  'líder bot': { AMIGA: { id: 'gael' }, liderClaBotAmiga: () => true },
};
const real = { id: 'P', bot: false }, outroBot = { id: 'B', bot: true };
const ctx = (k) => Object.assign(Object.create(Amiga), { jogadores: new Map([['P', real], ['B', outroBot]]), fixoClaNpc: () => false, liderClaBotAmiga: () => false, claDoRecruta: () => null }, tipos[k]);

ok(papelBot(ctx('líder bot')) === 'lider' && ['recruta do jogador', 'recruta Geada/Dário', 'membro antigo'].every((k) => papelBot(ctx(k)) === 'recruta'), 'papel: líder é líder, o resto é o mesmo recruta');
for (const k of ['recruta do jogador', 'recruta Geada/Dário', 'membro antigo']) ok(membroDeCla(ctx(k)), `${k}: membro de clã`);

// VIGOR: com ordem de farmar, todo membro de clã para nos 20%
{
  const j = { prog: { vigor: { v: 150, m: 160, t: Date.now() }, nivel: 50 }, ia: { levar: { r: 'ferro', item: 'minerio_ferro' } } };
  const r = ['recruta do jogador', 'recruta Geada/Dário', 'membro antigo'].map((k) => ctx(k).vigorLivreAmiga(j));
  ok(r.every((v) => Math.abs(v - (150 - pisoVigorOrdem(160))) < 0.01), `vigor com ordem: todos param nos 20% (${r.map((v) => v.toFixed(0)).join(', ')})`);
}

// MORAL DO DIA: todo bot (líder também) cai até 0 com 3 h de grind sozinho; no time com jogador real, XP normal
{
  const TODOS = Object.keys(tipos), corpo = (seg) => ({ prog: { nivel: 50 }, ia: {}, grind: { ...grindDoDia({}), seg } });
  for (const [seg, quer, acabou] of [[0, 1, false], [1.5 * 3600, null, false], [3 * 3600, 0, true]]) {
    const r = TODOS.map((k) => xpDaMoral(ctx(k), corpo(seg))), f = TODOS.map((k) => ctx(k).grindAcabouAmiga(corpo(seg)));
    ok(r.every((v) => v === r[0]) && (quer == null || r[0] === quer) && f.every((v) => v === acabou), `moral com ${seg / 3600} h de grind sozinho: XP x${r[0]} e parou=${f[0]} para os 4 tipos`);
  }
  const noTime = (m) => ({ ...corpo(3 * 3600), time: { membros: m } });
  ok(TODOS.every((k) => xpDaMoral(ctx(k), noTime(['P', 'x'])) === 1), 'moral 0 no time com jogador real: XP normal para os 4 tipos');
  ok(TODOS.every((k) => xpDaMoral(ctx(k), noTime(['B', 'x'])) === 0), 'moral 0 no time só de bots: XP 0 para os 4 tipos');
  ok(moralAgora({ mo: 10, md: '2000-01-01' }) === 100, 'membro com a moral de outro dia: zerou (100) à meia-noite');
  ok(Math.abs(moralDoDia(corpo(1.5 * 3600)) - 65.6) < 1, 'curva: 1,5 h de grind sozinho deixa a moral em ~66');
}

// CAMPO DE CAÇA: acima do Nv 30 todo bot vai nos 3 campos mais fortes do nível, qualquer que seja o gosto dele
{
  const cacas = [70, 66, 62, 58, 54, 50, 46].map((n, i) => ({ def: { id: 'c' + i, nivel: n, x: i * 50, z: 0 } }));
  const vistos = {};
  for (const [k, gosto] of [...Object.keys(tipos).map((k) => [k, 'baixo']), ['recruta do jogador', 'alto']]) {
    const c = Object.assign(ctx(k), { cacas, amigosIa: [], rotinaAmiga: () => ({ campo: gosto }), moradiaAmiga: () => ({ x: 0, z: 0 }) });
    const j = { prog: { nivel: 64 }, x: 0, z: 0 }, ids = new Set();
    for (let i = 0; i < 60; i++) ids.add(c.campoAmiga(j)?.id);
    vistos[gosto === 'alto' ? 'gosto alto' : k] = [...ids].sort().join(',');
  }
  ok(Object.values(vistos).every((v) => v === vistos['gosto alto'] && v.split(',').length === 3), `campo Nv 64 com gosto "baixo": os mesmos 3 mais fortes (os do gosto "alto") para os 4 tipos (${JSON.stringify(vistos)})`);
}

// CATRACA: separações por tipo de bot fora de shared/regra-bot.js (2026-12-02, main @40cffc2 + PR da regra única)
const TETO = { 'shared/amiga.js': 69, 'shared/cla.js': 24, 'shared/guerra.js': 2, 'shared/patente.js': 4, 'shared/simulacao.js': 14, 'shared/time-clas.js': 1, 'server/index.js': 2 };
const RE = /AMIGA\.clanpc|fixoClaNpc|liderClaBotAmiga|AMIGA\.recruta|AMIGA\.lar\b|AMIGA\.rival/g;
// arquivo novo (ou fora da lista) não pode separar tipo de bot nenhum
const todos = ['shared', 'server'].flatMap((d) => readdirSync(new URL(`../../${d}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`)).filter((f) => f !== 'shared/regra-bot.js');
for (const f of todos) TETO[f] ??= 0;
for (const [f, max] of Object.entries(TETO)) {
  const n = (readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').match(RE) || []).length;
  if (n || max) ok(n <= max, `${f}: ${n} separações por tipo de bot (máx ${max})${n > max ? ' -> regra de bot nova vai em shared/regra-bot.js, igual para todos (André 2026-12-02)' : ''}`);
  if (n < max) console.log(`   ${f} caiu de ${max} para ${n}: baixe o TETO neste teste`);
}

// OURO DO LÍDER (André 2026-12-02, todos os líderes bot): reserva primeiro, depois o ouro novo metade para subir o clã
{ const { repartirOuroLider, FUNDO_CLA_PARTE } = await import('../../shared/regra-bot.js');
  const E = {}, L = { prog: { ouro: 1000 } };
  repartirOuroLider(E, L); L.prog.ouro += 400; repartirOuroLider(E, L);
  ok(E.fundo === 400 * FUNDO_CLA_PARTE && L.prog.ouro === 1000 + 400 * (1 - FUNDO_CLA_PARTE), `ouro novo: metade para o clã (fundo ${E.fundo}, bolsa ${L.prog.ouro})`);
  L.prog.ouro += 400; repartirOuroLider(E, L, { baixo: true });
  ok(E.fundo === 200, 'cofre abaixo da reserva: não reparte');
  repartirOuroLider(E, L, { claMax: true });
  ok(!E.fundo && L.prog.ouro === 1800, 'clã no nível máximo: o fundo volta para o equipamento'); }
