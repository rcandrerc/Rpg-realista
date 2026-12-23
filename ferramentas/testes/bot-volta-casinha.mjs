// A volta depois das 5 quedas (André 2026-12-09): "Mas se ele tiver o recall, ele usa"; e depois, sobre o totem mais perto
// fora da área de risco (#1433, que saía mais caro): "Não, simplifica. Vamos voltar", com o Juncal (ponto de partida da Geada)
// custando 50 como a Clareira (ponto de partida da Chama), para todos. Agora: renasceu no totem de casa = já está em casa;
// casinha pronta = de graça até o Baú do Clã; sem ela, o totem de casa da raça (Geada: Juncal; Chama: Clareira), pagando 50;
// sem ouro = vai andando para casa.
// Caso real: o Thorvald (Geada Nv 81) morrendo na saída leste de Aurora (hoje 2017, 850 no mapa novo), a 100 m do totem de Aurora.
// Uso: node ferramentas/testes/bot-volta-casinha.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, HEROI } from '../../shared/index.js';
import { TOTENS, taxaTotem, VOLTA_VILA, CLA } from '../../shared/dados.js';
import { DESISTE_REGIAO, casaDaVoltaBot, totemDaVoltaBot } from '../../shared/regra-bot.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const tot = (id) => TOTENS.lista.find((t) => t.id === id);
const SAIDA = { x: 2017, z: 850 }; // onde o Thorvald morreu em 09/12 (mapa novo 2026-12-23: saída leste de Aurora, 100 m do totem)

const s = new Simulacao(MAPA_CLAREIRA);
s.passeioNpc = () => false; // o passeio do clã depende da hora do relógio
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
s.passoBasesNpc(); // as bases dos clãs bot (em volta da vila da raça)
const ctxDe = (j) => s.amigosIa.find((x) => x.amiga === j);
const C = CLAS_NPC.find((K) => K.lider === 'thorvald'), T = s.liderNpc(C), cT = ctxDe(T);
const D = s.liderNpc(CLAS_NPC.find((K) => K.id === 'chama')); // quem mata (Chama)
ok(T && cT && D, `bots achados (${T?.nome}, Geada; ${D?.nome}, Chama)`);
T.prog.nivel = 81; s.aplicarStatus(T);
T.prog.totens = ['juncos', 'aurora', 'ilha', 'ultimo_pouso', 'posto_leste'];
const BAU = casaDaVoltaBot(cT);
ok(BAU && d(BAU, tot('juncos')) < 400, `a casinha dele leva ao Baú do Clã, perto do Juncal (${BAU && Math.round(BAU.x) + ',' + Math.round(BAU.z)})`);

const cair = (j, de, x, z) => { // cai em (x, z) por um golpe da outra raça (guerra) e espera renascer
  Object.assign(j, { x, z, y: s.terreno.altura(x, z), morto: false });
  j.pvpDe = de.id; j.pvpT = s.tempo;
  s.morrer(j, de);
  for (let i = 0; i < 20 * (HEROI.renascer + 1) && j.morto; i++) s.passo(0.05);
};
const ateVoltar = (j, x, z) => { // cai até a volta disparar
  j.mortesSeg = { n: 0, t: -1e9 }; j.ia.voltaBase = null; j.desistiu = [];
  let n = 0; while (!j.ia.voltaBase && n < 8) { cair(j, D, x, z); n++; }
  return n;
};
const rodar = (j, seg, parar) => { for (let i = 0; i < seg * 20 && !parar(); i++) s.passo(0.05); };

// 1. casinha pronta: de graça até o Baú do Clã
T.prog.vilaAte = 0; T.prog.ouro = 5000;
const n1 = ateVoltar(T, SAIDA.x, SAIDA.z);
ok(T.ia.voltaBase && T.desistiu?.length === 1 && d(T, tot('aurora')) < 8, `${n1} quedas na saída de Aurora: renasceu no totem de Aurora e a volta disparou`);
const ouro1 = T.prog.ouro;
rodar(T, 2, () => !!T.vila);
ok(T.vila?.para && d(T.vila.para, BAU) < 4, 'usa a casinha (canaliza até o Baú do Clã), não o totem');
rodar(T, VOLTA_VILA.canal + 3, () => !T.ia.voltaBase);
ok(!T.ia.voltaBase && d(T, BAU) < 10, `chegou no Baú do Clã e voltou à vida normal (${Math.round(d(T, BAU))} m do baú)`);
ok(T.prog.ouro === ouro1, `não pagou nada (ouro ${ouro1} -> ${T.prog.ouro})`);
ok((T.prog.vilaAte || 0) > Date.now() + (VOLTA_VILA.cd - 30) * 1000, 'a casinha entra na recarga de 10 min, como a do jogador');

// 2. casinha em recarga: o totem de casa da raça (Geada: Juncal), pagando 50 como a Clareira
T.prog.ouro = 5000;
const n2 = ateVoltar(T, SAIDA.x, SAIDA.z);
ok(T.ia.voltaBase && d(T, tot('aurora')) < 8, `${n2} quedas de novo, com a casinha em recarga`);
const ouro2 = T.prog.ouro;
rodar(T, 1, () => !!T.ia.voltaBase?.para);
const JU = tot('juncos');
ok(T.ia.voltaBase?.para === 'juncos', `vai ao Juncal, o totem de casa da Geada (${T.ia.voltaBase?.para})`);
rodar(T, 20, () => !T.ia.voltaBase);
ok(!T.ia.voltaBase && d(T, JU) < TOTENS.toque, `teleportou e chegou no Juncal (${Math.round(d(T, JU))} m)`);
const custo2 = taxaTotem(tot('aurora'), JU); // preço por distância (André 2026-12-19): da Aurora ao Juncal
ok(ouro2 - T.prog.ouro === custo2, `pagou ${custo2} (pela distância) do próprio bolso (${ouro2 - T.prog.ouro})`);

// 3. a casinha começou e foi cancelada (levou dano): vai pelo totem de casa
T.prog.vilaAte = 0; T.prog.ouro = 5000;
ateVoltar(T, SAIDA.x, SAIDA.z);
rodar(T, 2, () => !!T.vila);
ok(!!T.vila?.para, 'começou a casinha');
s.cancelarVila(T);
rodar(T, 1, () => !!T.ia.voltaBase?.para);
ok(T.ia.voltaBase?.semCasa && T.ia.voltaBase.para === 'juncos', `cancelada: vai pelo totem de casa (${T.ia.voltaBase?.para})`);
T.ia.voltaBase = null;

// 4. sem ouro para a taxa: vai andando para casa (de Aurora ao Juncal são ~1.100 m, com barquinho no mar; perto do totem de
// Aurora ele às vezes enrosca uns 25 s antes de sair, por isso 80 s de olho)
T.prog.vilaAte = Date.now() + 600e3; T.prog.ouro = 5;
ateVoltar(T, SAIDA.x, SAIDA.z);
const d4 = d(T, JU), trilha = [];
let canalizou = false;
for (let k = 0; k < 16 && T.ia.voltaBase; k++) { rodar(T, 5, () => { canalizou ||= !!T.vila; return !T.ia.voltaBase; }); trilha.push(Math.round(d(T, JU))); }
console.log('  distância ao Juncal a cada 5 s:', Math.round(d4), '->', trilha.join(' -> '));
ok(!canalizou && (!T.ia.voltaBase || (T.ia.voltaBase.para === 'juncos' && T.ia.voltaBase.andar)), 'sem ouro: vai andando (nem tenta o totem)');
ok(d(T, JU) < d4 - 60, `andou para o Juncal (${Math.round(d4)} -> ${Math.round(d(T, JU))} m)`);
T.ia.voltaBase = null; T.ia.viagem = null;

// 5. renasceu longe da área de risco (o totem da Vila do Véu fica a 238 m de onde caiu): volta para casa do mesmo jeito
const LONGE = { x: 2890, z: 1230 }; // mapa novo (2026-12-23)
const V5 = tot('posto_leste');
T.prog.vilaAte = Date.now() + 600e3; T.prog.ouro = 5000;
ateVoltar(T, LONGE.x, LONGE.z);
ok(d(T, V5) < 8 && d(V5, LONGE) > DESISTE_REGIAO.raio, `renasceu na Vila do Véu, ${Math.round(d(V5, LONGE))} m de onde caiu`);
rodar(T, 1, () => !!T.ia.voltaBase?.para);
ok(T.ia.voltaBase?.para === 'juncos', `e vai para o Juncal (regra única, sem "totem mais perto"): ${T.ia.voltaBase?.para}`);
T.ia.voltaBase = null; T.ia.viagem = null;

// 6. renasceu no totem de casa da raça (caiu perto do Juncal): já está em casa; não gasta a casinha nem paga
const PERTO_JU = { x: JU.x + 30, z: JU.z + 30 };
T.prog.vilaAte = 0; T.prog.ouro = 5000;
ateVoltar(T, PERTO_JU.x, PERTO_JU.z);
const ouro6 = T.prog.ouro;
ok(d(T, JU) < 8, `renasceu no Juncal (${Math.round(d(T, JU))} m)`);
rodar(T, 2, () => !T.ia.voltaBase);
ok(!T.ia.voltaBase && !T.vila && !T.prog.vilaAte && T.prog.ouro === ouro6 && d(T, JU) < 12, 'já em casa: não usa a casinha, não paga e volta à vida normal');

// 7. renasceu do lado do Baú do Clã: já está em casa
T.prog.vilaAte = 0; T.x = BAU.x + 30; T.z = BAU.z; T.y = s.terreno.altura(T.x, T.z);
T.desistiu = [{ x: Math.round(T.x), z: Math.round(T.z), ate: Date.now() + 60e3 }]; T.ia.voltaBase = { de: null, t: s.tempo };
rodar(T, 1, () => !T.ia.voltaBase);
ok(!T.ia.voltaBase && !T.vila && d(T, BAU) < 40 && !T.prog.vilaAte, `a ${CLA.recall.min} m do baú ou menos: não gasta a casinha`);

// 8. a mesma regra para todo bot (totemDaVoltaBot): cada um vai ao totem de casa da raça, não ao mais perto
const PS = tot('pouso_serra'), morte = { x: PS.x, z: PS.z - 20 };
const comoBot = (j) => { Object.assign(j, { x: PS.x + 3, z: PS.z }); j.prog.totens = ['clareira', 'rio_claro', 'pouso_serra', 'juncos']; j.desistiu = [{ ...morte, ate: Date.now() + 60e3 }]; return totemDaVoltaBot(ctxDe(j), j)?.id; };
const g = s.amigosIa.find((x) => x.amiga && x.amiga !== T && s.racaDe(x.amiga) === 'geada')?.amiga;
const c = s.amigosIa.find((x) => x.amiga && x.amiga !== D && s.racaDe(x.amiga) === 'chama')?.amiga;
ok(g && comoBot(g) === 'juncos', `Geada caindo no Pouso da Serra: vai ao Juncal (${g && comoBot(g)})`);
ok(c && comoBot(c) === 'clareira', `Chama no mesmo lugar: vai à Clareira (${c && comoBot(c)})`);
// e o membro do clã (recruta ou fixo) vai ao mesmo Baú do Clã que o líder
const r = s.amigosIa.find((x) => x.amiga && !CLAS_NPC.some((K) => K.lider === x.AMIGA.id) && s.claDoRecruta?.(x)?.C);
if (r) {
  const K = s.claDoRecruta(r).C, L = ctxDe(s.liderNpc(K));
  ok(casaDaVoltaBot(r) && d(casaDaVoltaBot(r), casaDaVoltaBot(L)) < 1, `${r.AMIGA.nome} (do clã ${K.n}): a casinha leva ao mesmo baú do líder`);
} else console.log('(sem membro de clã bot nesta simulação)');
