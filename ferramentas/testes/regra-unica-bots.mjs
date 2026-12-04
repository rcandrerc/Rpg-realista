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

// CAMPO DE CAÇA: acima do Nv 30 todo bot vai nos 3 campos mais fortes do nível, qualquer que seja o gosto dele (e desde
// 2026-12-03 só campo até 4 níveis abaixo dele, camposDoNivelBot: os 3 daqui são o 64, o 62 e o 61; o 56 e o 50 não entram)
{
  const cacas = [70, 66, 64, 62, 61, 56, 50].map((n, i) => ({ def: { id: 'c' + i, nivel: n, x: i * 50, z: 0 } }));
  const vistos = {};
  for (const [k, gosto] of [...Object.keys(tipos).map((k) => [k, 'baixo']), ['recruta do jogador', 'alto']]) {
    const c = Object.assign(ctx(k), { cacas, amigosIa: [], rotinaAmiga: () => ({ campo: gosto }), moradiaAmiga: () => ({ x: 0, z: 0 }) });
    const j = { prog: { nivel: 64 }, x: 0, z: 0 }, ids = new Set();
    for (let i = 0; i < 60; i++) ids.add(c.campoAmiga(j)?.id);
    vistos[gosto === 'alto' ? 'gosto alto' : k] = [...ids].sort().join(',');
  }
  ok(Object.values(vistos).every((v) => v === vistos['gosto alto'] && v.split(',').length === 3), `campo Nv 64 com gosto "baixo": os mesmos 3 mais fortes (os do gosto "alto") para os 4 tipos (${JSON.stringify(vistos)})`);
}

// VARREDURA 2026-12-02 (André: "faz uma varredura entre os meus e os bots do jogo e vamos unificar tudo"): os 4 tipos e o
// aventureiro sem clã (Cecília, os da Chama) recebem a mesma resposta em sair caçar, reforçar o equipamento e o vigor do Livre
{
  const CINCO = { ...tipos, 'aventureiro sem clã': { AMIGA: { id: 'av1' } } };
  const ctx5 = (k) => Object.assign(Object.create(Amiga), { jogadores: new Map([['P', real], ['B', outroBot]]), fixoClaNpc: () => false, liderClaBotAmiga: () => false, claDoRecruta: () => null }, CINCO[k]);
  const nomes = Object.keys(CINCO);
  // de noite (hora do jogo 2h), sem poção e sem ouro, com moral: todos saem; moral acabou: ninguém sai
  const corpo = (seg) => ({ morto: false, time: null, ia: {}, prog: { dia: 2 / 24, mochila: Array(20).fill(null), ouro: 0, nivel: 50 }, grind: { ...grindDoDia({}), seg } });
  const sai = nomes.map((k) => ctx5(k).podeSairAmiga(corpo(0), { id: 'P', time: null }).ok);
  ok(sai.every((v) => v === true), `de noite, sem poção e sem ouro: os 5 tipos saem caçar (${sai.join(', ')})`);
  const cansou = nomes.map((k) => ctx5(k).podeSairAmiga(corpo(3 * 3600), { id: 'P', time: null }).ok);
  ok(cansou.every((v) => v === true), `moral do dia acabou e o dono pediu: os 5 tipos saem caçar, sem trava (${cansou.join(', ')})`);
  // moral baixa (MORAL.dia.troca, André 2026-12-02: "tô com a moral baixa, vou fazer outra coisa"): na escolha dele, os 5
  // tipos acham que o grind acabou na mesma hora; com a moral alta, nenhum
  const baixa = nomes.map((k) => ctx5(k).grindAcabouAmiga(corpo(2.9 * 3600))), alta = nomes.map((k) => ctx5(k).grindAcabouAmiga(corpo(600)));
  ok(baixa.every((v) => v === true) && alta.every((v) => v === false), `moral baixa troca de atividade igual nos 5 tipos (${baixa.join(', ')} / ${alta.join(', ')})`);
  ok(nomes.every((k) => ctx5(k).melhoraEquipAmiga({ semTeto: false }) === true), 'reforço, evolução e síntese: os 5 tipos');
  const j = { prog: { vigor: { v: 150, m: 160, t: Date.now() }, nivel: 50 }, ia: {} };
  const vl = nomes.map((k) => ctx5(k).vigorLivreAmiga(j).toFixed(1));
  ok(vl.every((v) => v === vl[0]), `vigor do Livre (sem ordem): a mesma reserva para os 5 tipos (${vl.join(', ')})`);
}
// interruptores que separavam um tipo do outro e saíram na varredura: não podem voltar
{
  const PROIBIDO = /ordemSemHoraAmiga|ordemBotAmiga|passeioLiderAmiga|naHoraDe\(this\.rotinaAmiga|j\.bot && x\.AMIGA\.atividades|!j\.bot && \['minerar'|j\.semTeto = (?!true)|AMIGA\.rival \? Infinity/g;
  const arqs = ['shared', 'server'].flatMap((d) => readdirSync(new URL(`../../${d}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
  const achou = arqs.flatMap((f) => (readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').match(PROIBIDO) || []).map((m) => `${f}: ${m}`));
  ok(!achou.length, `nenhum interruptor antigo de tipo voltou (horário só de alguns, ordem sem hora, ferramenta de graça, vigor só do jogador)${achou.length ? ': ' + achou.join(' | ') : ''}`);
}

// STATUS (André 2026-12-02: "Força, defesa, mana, HP, tudo... eles são a mesma coisa, só mudam o nome"): os números de
// luta saem de calcularStatus(prog) para todo mundo, sem olhar o tipo; e a ficha de cada bot (Cecília, Dario, aventureiros,
// Geada, recruta do jogador, recruta de clã bot) tem os mesmos parâmetros de jogo. Só mudam nome, aparência, falas, jeito
// (sorteado pela mesma regra), a raridade do equipamento que ganhou e quem manda nele.
{
  const S = await import('../../shared/index.js');
  const { sortearRecruta } = await import('../../shared/cla.js');
  const fonte = readFileSync(new URL('../../shared/simulacao.js', import.meta.url), 'utf8');
  const corpoDe = (nome) => { const i = fonte.indexOf(`  ${nome}(`); return fonte.slice(i, fonte.indexOf('\n  }\n', i)).replace(/\/\/.*$/gm, ''); }; // sem os comentários
  for (const f of ['aplicarStatus']) ok(!/\.bot\b|AMIGA|clanpc|recruta/.test(corpoDe(f)), `${f}: a mesma conta de vida, mana, defesa e dano para todos (não olha o tipo)`);
  const prog = await import('../../shared/progresso.js');
  ok(typeof prog.calcularStatus === 'function' && !/\.bot\b|AMIGA|clanpc/.test(prog.calcularStatus.toString()), 'calcularStatus não olha o tipo de quem é');
  const m = sortearRecruta(() => 0.5, S.CLA.tiers[0], 10, Date.now());
  const fichas = { ...Object.fromEntries(S.AMIGOS_VIRTUAIS.map((d) => [d.id, d])), 'recruta do jogador': S.defRecruta(m, 'c1', 'Brasa', 'chama'), 'recruta de clã bot': S.defRecrutaNpc(m, S.CLAS_NPC[0]) };
  for (const k of ['time', 'passo', 'mochila', 'troca', 'atividades']) {
    const v = new Set(Object.values(fichas).map((d) => JSON.stringify(d[k])));
    ok(v.size === 1, `ficha "${k}" igual para os ${Object.keys(fichas).length} bots`);
  }
  const vj = new Set(Object.values(fichas).map((d) => JSON.stringify({ ...d.justa, raridade: 0 })));
  ok(vj.size === 1, 'ficha "justa" (cura e vida para beber) igual para todos; só a raridade do equipamento muda');
}

// CATRACA: separações por tipo de bot fora de shared/regra-bot.js (2026-12-02, main @40cffc2 + PR da regra única)
// Varredura 2026-12-02: a catraca conta também soldadoAmiga, semTeto e o "clã é de bot?" (K.bot, L.bot). O que sobrou é
// só quem manda (dono), onde guarda (baú, cofre, base), a identidade (nome do clã, lista de membros) e a conversa por IA.
// 2026-12-04 (André: "moral, vigor, campo e comportamento também"): a catraca pega TODO o comportamento, não só essas 3
// regras. Conta qualquer menção ao tipo (clanpc em qualquer objeto, liderClaBot*, papelBot( fora da regra única) e o
// "se for o bot fulano" pelo id (=== 'gael', 'dario' !== ...). Amizade, reputação ou qualquer sistema novo de bot entra
// em shared/regra-bot.js, igual para todos. Subir um número aqui exige OK do André (trava-cerebro-unico.mjs confere).
// 2026-12-04 (revisão do PR #1264): conta também o nome curto (A.recruta), o "sou o líder do clã?" (C.lider === A.id,
// claBotAmiga, claBotDe, motivoSoldadoAmiga) e, na catraca do nome, qualquer nome de bot entre aspas ou como chave.
const TETO = { 'shared/amiga.js': 78, 'shared/base.js': 1, 'shared/caravana.js': 1, 'shared/cla.js': 60, 'shared/dados.js': 1, 'shared/diarias.js': 3, 'shared/guerra.js': 2, 'shared/jantar.js': 2, 'shared/missao-cla.js': 5, 'shared/patente.js': 6, 'shared/revanche.js': 2, 'shared/simulacao.js': 21, 'shared/time-clas.js': 7, 'shared/transporte.js': 3, 'server/index.js': 2 };
const RE = /\bclanpc\b|\bfixoClaNpc\b|\bliderClaBot\w*|\b(?:AMIGA|A)\.recruta\b|AMIGA\.lar\b|AMIGA\.rival\b|\bsoldadoAmiga\b|\bmotivoSoldadoAmiga\b|\bclaBot(?:Amiga|De)\b|\.lider\s*[!=]==?\s*(?:this\.)?(?:AMIGA|A)\.id\b|\b(?:AMIGA|A)\.id\s*[!=]==?\s*\w+\.lider\b|\bsemTeto\b|\bK\.bot\b|\bL\.bot\b|\bpapelBot\(/g;
// arquivo novo (ou fora da lista) não pode separar tipo de bot nenhum
const todos = ['shared', 'server'].flatMap((d) => readdirSync(new URL(`../../${d}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`)).filter((f) => f !== 'shared/regra-bot.js');
for (const f of todos) TETO[f] ??= 0;
for (const [f, max] of Object.entries(TETO)) {
  const n = (readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').match(RE) || []).length;
  if (n || max) ok(n <= max, `${f}: ${n} separações por tipo de bot (máx ${max})${n > max ? ' -> regra de bot nova vai em shared/regra-bot.js, igual para todos (André 2026-12-02)' : ''}`);
  if (n < max) console.log(`   ${f} caiu de ${max} para ${n}: baixe o TETO neste teste`);
}

// CATRACA DO NOME (2026-12-04): "se for o Gael / o Dário / a Kira faz diferente" também é cérebro separado. Só a fala
// do Kael na guerra (guerra.js, conversa) existe hoje; nenhum arquivo pode ganhar outra.
{
  const N = 'cecilia|dario|lia|kira|rufo|lis|gael|kael|varek|ulric|sigrun|thorvald|leandro|renata|romulo|moana|caetano';
  // nome entre aspas ('dario', "gael", `kira`: pega includes, Set, ===, switch) ou como chave ({ dario: ... }); dados.js fica de fora
  const RE_ID = new RegExp(`['"\`](?:${N})['"\`]|(?<![\\p{L}\\d_.'"])(?:${N})\\s*:(?!:)`, 'gu');
  const TETO_ID = { 'shared/guerra.js': 2 };
  for (const f of todos.filter((f) => f !== 'shared/dados.js')) {
    const n = (readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').match(RE_ID) || []).length, max = TETO_ID[f] ?? 0;
    if (n || max) ok(n <= max, `${f}: ${n} regras "se for o bot fulano" (máx ${max})${n > max ? ' -> o mesmo cérebro para todos: regra vai em shared/regra-bot.js' : ''}`);
  }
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

// LADO (André 2026-12-02: "Isso é para tudo, para todos, em todas as situações. Eles podem farmar em qualquer lado, a
// qualquer momento, qualquer bot, qualquer líder"): nenhum bot filtra coleta, pesca, mineração, caça de material ou pack
// por lado. Falha se algum tipo de bot voltar a ter "lado inimigo" ou se aparecer um filtro de lado novo no código.
{
  const { ladoInimigoBot } = await import('../../shared/regra-bot.js');
  const pontos = [[560, 74], [703, 64], [20, 10], [-402, 67], [637, 1087]]; // Juncal (Geada), Clareira, Vael, Aurora
  for (const k of Object.keys(tipos)) for (const raca of ['chama', 'geada']) {
    const c = ctx(k); c.racaDe = () => raca;
    ok(pontos.every(([x, z]) => !ladoInimigoBot(c, {}, x, z) && !c.ladoInimigoAmiga({}, x, z)), `${k} (${raca}): farma em qualquer lado`);
  }
  const fontes = ['amiga.js', 'cla.js', 'caravana.js', 'regra-bot.js', 'leilao-bots.js'].map((f) => readFileSync(new URL('../../shared/' + f, import.meta.url), 'utf8'));
  const filtro = /\(\w+\.raca \|\| 'chama'\) === raca|\.raca === raca\)|territorioDe\(/;
  ok(!fontes.some((t) => t.split('\n').some((l) => filtro.test(l) && !/^\s*\/\//.test(l) && !/campoAmiga|ladoSo/.test(l))), 'nenhum filtro de lado novo na coleta, pesca, pack ou caça de material');
}
