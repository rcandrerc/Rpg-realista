// Desiste da região (André 2026-12-09, opção B): o Thorvald (Geada Nv 81) morreu 25 vezes em 38 min na saída leste de
// Aurora (285, 1100), pelos recrutas do Dário e do Leandro. A volta para casa (BOT_MORTES) disparava, mas em casa ele voltava
// à vida normal, o campo do nível dele (Campo dos Maws e Golens, c_a1, a 149 m) ficava ali e ele morria de novo.
// Agora, quando a volta para casa dispara, todo bot desiste da região onde caiu (DESISTE_REGIAO: círculo de 220 m, 30 min):
// nem campo de caça (nem o do material pedido), nem lugar de coletar/pescar/plantar, nem totem de chegada lá dentro.
// E a desistência do campo da revanche do clã (E.evita) volta do save: antes todo reinício do servidor apagava.
// Uso: node ferramentas/testes/bot-desiste-regiao.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, HEROI } from '../../shared/index.js';
import { DESISTE_REGIAO, regiaoDesistidaBot, regioesValidasBot } from '../../shared/regra-bot.js';
import { REVANCHE } from '../../shared/revanche.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SAIDA = { x: 2017, z: 850 }; // onde o Thorvald morreu em 09/12 (no mapa novo, 2026-12-23: a saída leste de Aurora, 100 m do totem, perto do c_a1)

let relogio = Date.now();
const novaSim = () => {
  const s = new Simulacao(MAPA_CLAREIRA);
  s.relogioMs = () => relogio;
  s.passeioNpc = () => false; // o passeio do clã depende da hora do relógio
  const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
  return s;
};
const s = novaSim();
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const ctxDe = (j) => s.amigosIa.find((x) => x.amiga === j);
const C = CLAS_NPC.find((K) => K.lider === 'thorvald'), E = s.clasNpc[C.id], T = s.liderNpc(C), cT = ctxDe(T);
const D = s.liderNpc(CLAS_NPC.find((K) => K.id === 'chama')); // quem mata (Chama)
ok(T && cT && D, `bots achados (${T?.nome}, Geada; ${D?.nome}, Chama)`);
T.prog.nivel = 66; s.aplicarStatus(T);
const campo = (id) => s.cacas.map((c) => c.def).find((c) => c.id === id);
const A5 = campo('c_a1');
ok(A5 && d(A5, SAIDA) < DESISTE_REGIAO.raio, `o campo para onde ele ia fica dentro do círculo (${A5 && Math.round(d(A5, SAIDA))} m da saída)`);
const sorteios = (n) => { const l = []; for (let i = 0; i < n; i++) l.push(cT.campoAmiga(T)?.id); return l; };
const cair = (j, de, x, z) => { // cai em (x, z) por um golpe da outra raça (guerra) e espera renascer
  Object.assign(j, { x, z, y: s.terreno.altura(x, z), morto: false });
  j.pvpDe = de.id; j.pvpT = s.tempo;
  s.morrer(j, de);
  for (let i = 0; i < 20 * (HEROI.renascer + 1) && j.morto; i++) s.passo(0.05);
};

// 0. antes: o Campo dos Maws e Golens é um dos campos dele
T.x = 73; T.z = 559; // no Juncal
const antes = sorteios(60);
ok(antes.includes('c_a1'), `antes de desistir, o c_a1 sai em ${antes.filter((x) => x === 'c_a1').length} de 60 sorteios`);

// 1. morre na saída de Aurora até a volta para casa disparar (BOT_MORTES): desiste da região
E.rev = null; E.evita = {}; E.mortesCampo = {};
let quedas = 0;
while (!T.desistiu?.length && quedas < 8) { cair(T, D, SAIDA.x, SAIDA.z); quedas++; }
const R0 = T.desistiu?.[0];
ok(R0 && d(R0, SAIDA) < 2, `depois de ${quedas} quedas a volta para casa disparou e ele desistiu da região da saída (${R0 ? R0.x + ',' + R0.z : 'nada'})`);
ok(R0 && Math.abs(R0.ate - (relogio + DESISTE_REGIAO.dura)) < 5000, `por ${DESISTE_REGIAO.dura / 60000} min (até ${R0 && new Date(R0.ate).toISOString().slice(11, 19)})`);
ok(!!T.ia.voltaBase || d(T, { x: 73, z: 559 }) < 30, 'e a volta começa (casinha até o Baú do Clã ou o totem de casa da raça, bot-volta-casinha.mjs)');
ok(s.npcSalvos?.get('thorvald')?.desistiu?.length === 1, 'já foi para o save do bot');

// 2. campo de caça: nenhum dentro do círculo
T.ia.voltaBase = null; T.x = 73; T.z = 559;
const depois = sorteios(60);
ok(depois.every((id) => !id || d(campo(id), SAIDA) >= DESISTE_REGIAO.raio), `60 sorteios: nenhum campo a menos de ${DESISTE_REGIAO.raio} m (${[...new Set(depois)].join(', ')})`);
ok(depois.some((id) => id), 'e ele continua caçando nos outros campos do nível (o XP não cai)');

// 3. campo do material pedido (encomenda): também fica de fora
const cDrop = cT.campoDoDrop(T, 'couro', cT);
ok(!cDrop || d(cDrop, SAIDA) >= DESISTE_REGIAO.raio, `couro encomendado: vai a ${cDrop?.id || 'nenhum'} (${cDrop ? Math.round(d(cDrop, SAIDA)) + ' m' : '-'}), fora do círculo`);

// 4. totem: não chega por um totem dentro do círculo (o de Aurora fica a 100 m da saída)
T.prog.totens = ['juncos', 'aurora', 'ilha', 'ultimo_pouso', 'posto_leste']; T.prog.ouro = 1e6;
const A2 = campo('c_a2'); // Nv 70, fora do círculo; o totem mais perto dele é o de Aurora
const plano = cT.planoTotemAmiga(T, A2, { bloqueio: true });
ok(!plano || plano.para.id !== 'aurora', `indo para o ${A2.id}: chega por ${plano?.para?.id || 'estrada'}, não pelo totem de Aurora`);
const salvo = T.desistiu; T.desistiu = [];
const planoSem = cT.planoTotemAmiga(T, A2, { bloqueio: true });
ok(planoSem?.para?.id === 'aurora', `(sem a desistência ele chegaria por ${planoSem?.para?.id || 'estrada'})`);
T.desistiu = salvo;

// 5. revanche do clã num campo de dentro do círculo: acaba (sem as horas do clã) e os recrutas voltam às ordens
E.rev = { campo: 'c_a1', nome: A5.nome, fase: 'juntar', n: 0, t0: s.tempo }; E.evita = {};
ok(s.revancheEscolhaNpc(cT, T) === null && !E.rev && !E.evita.c_a1, 'revanche no campo da região: acaba, sem pôr o campo nas horas do clã');

// 6. o clã desistiu de um campo (revanche): a encomenda de material também respeita (antes ia direto)
T.desistiu = [];
const semNada = cT.campoDoDrop(T, 'couro', cT);
E.evita = { [semNada.id]: Date.now() + REVANCHE.evitaH * 3600e3 };
const comEvita = cT.campoDoDrop(T, 'couro', cT);
ok(semNada && comEvita?.id !== semNada.id, `campo da revanche largado (${semNada?.id}): a encomenda de couro vai a ${comEvita?.id || 'nenhum'}`);
// e a ida para caçar o material pelo jeito do clã (cacarDrop, sem o ctx na mão) também
const v = s.cacarDrop?.(cT, T, T, 'couro');
ok(!v?.ok || T.ia.av?.c?.id !== semNada.id, `cacarDrop: não volta ao campo largado (${T.ia.av?.c?.id || 'não saiu'})`);
T.desistiu = salvo;

// 7. reinício do servidor: a desistência do clã (E.evita) e a região do bot voltam do save
E.evita = { c_a1: Date.now() + 3600e3, c_velho: Date.now() - 1000 };
const est = JSON.parse(JSON.stringify(s.clasNpc));
cT.guardarAmiga();
const save = JSON.parse(JSON.stringify(s.npcSalvos.get('thorvald')));
const s2 = novaSim();
s2.lerNpc = (id) => (id === 'thorvald' ? save : null);
s2.carregarClasNpc(est);
ok(s2.clasNpc[C.id].evita?.c_a1 > Date.now() && !('c_velho' in (s2.clasNpc[C.id].evita || {})), 'reinício: o campo largado pelo clã continua largado (o que já venceu não volta)');
s2.carregarNpc('thorvald', save);
const cT2 = s2.amigosIa.find((x) => x.AMIGA.id === 'thorvald');
cT2.amigaEntrar('P', false);
const T2 = cT2.amiga;
ok(T2?.desistiu?.length === 1 && d(T2.desistiu[0], SAIDA) < 2, 'reinício: a região de que ele desistiu continua valendo');
ok(regioesValidasBot([{ x: 1, z: 2, ate: 'x' }, null, { x: 3, z: 4, ate: relogio - 1 }, { x: 5, z: 6, ate: relogio + 1000, lixo: 1 }], relogio).length === 1, 'save estragado ou vencido: só o que vale');

// 8. passou o tempo: a região volta a valer
E.evita = {}; // (a desistência do clã do passo 7 conta no relógio de verdade)
relogio += DESISTE_REGIAO.dura + 1000;
ok(!regiaoDesistidaBot(cT, T, SAIDA.x, SAIDA.z), `depois de ${DESISTE_REGIAO.dura / 60000} min a região volta a valer`);
const fim = sorteios(80);
ok(fim.includes('c_a1'), `e o c_a1 volta aos sorteios (${fim.filter((x) => x === 'c_a1').length} de 80)`);

// 9. a mesma regra para todo bot: recruta (ou outro bot) da Geada caindo para a Chama
const r = s.amigosIa.find((x) => x.amiga && x.amiga !== T && x.AMIGA.recruta && s.racaDe(x.amiga) === 'geada') || s.amigosIa.find((x) => x.amiga && x.amiga !== T && s.racaDe(x.amiga) === 'geada');
if (r) {
  let n = 0; while (!r.amiga.desistiu?.length && n < 8) { cair(r.amiga, D, 300, 1090); n++; }
  ok(r.amiga.desistiu?.length === 1, `${r.AMIGA.nome} (Geada) também desiste da região depois de ${n} quedas`);
} else console.log('(sem outro bot da Geada nesta simulação)');

