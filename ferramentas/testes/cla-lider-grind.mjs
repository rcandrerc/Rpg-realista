// Líder de clã bot grinda 2 h por dia no nível dele (André 2026-12-01: "eles têm que grindar sim... 2 a 3 h"). No servidor
// os 4 líderes Geada estavam com 0 de ouro (punham tudo no cofre do clã), sem poção, e voltavam para a vila comprar poção
// sem ter com quê: descansavam o dia todo. Agora o líder guarda o ouro de CLAS_NPC_REGRAS.pocoesLider poções e tem
// CLAS_NPC_ORDENS.horasDia de grind por dia (o aventureiro sem clã continua com os 30 min).
// Uso: node ferramentas/testes/cla-lider-grind.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLAS_NPC_REGRAS, CLAS_NPC_ORDENS, NPC_VIDA, LOJA, precoLoja } from '../../shared/index.js';
import { naHoraDe } from '../../shared/amiga.js';
import { MORAL } from '../../shared/dados.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada4'), E = s.clasNpc.geada4, L = s.liderNpc(C), x = s.amigosIa.find((o) => o.amiga === L);
// 1) o cofre não leva o ouro das poções dele
const preco = precoLoja(LOJA.find((o) => o.k === 'pocao'), L.prog.nivel), fica = preco * CLAS_NPC_REGRAS.pocoesLider;
// a reserva do clã vem antes (André 2026-12-02): o cofre enche até o alvo, e o que passa fica na bolsa (as poções)
const alvo = s.alvoCofreNpc(C, E);
E.cofre = 0; L.prog.ouro = alvo + fica;
s.encherCofreNpc(C, E, L);
ok(L.prog.ouro === fica && E.cofre === alvo, `o cofre enche até o alvo e o resto fica para as poções (bolsa ${L.prog.ouro}, cofre ${E.cofre})`);
// 2) grind do dia: 2 h para o líder, 30 min para o aventureiro sem clã
L.grind = { dia: new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10), seg: NPC_VIDA.grind.segPorDia + 60 };
ok(!x.grindAcabouAmiga(L), 'líder com 31 min de grind hoje ainda pode grindar');
// moral do dia (André 2026-12-02): todo bot, líder e aventureiro também, vai até a moral zerar (MORAL.dia.horas h)
L.grind.seg = CLAS_NPC_ORDENS.horasDia * 3600 + 1;
ok(!x.grindAcabouAmiga(L), `com ${CLAS_NPC_ORDENS.horasDia} h ainda tem moral (cai até 0 em ${MORAL.dia.horas} h)`);
L.grind.seg = MORAL.dia.horas * 3600 + 1;
ok(x.grindAcabouAmiga(L), `com ${MORAL.dia.horas} h a moral do dia zerou: acabou`);
const ce = s.amigosIa.find((o) => o.amiga && !o.AMIGA.clanpc && !o.AMIGA.recruta && !s.fixoClaNpc(o) && !o.liderClaBotAmiga());
if (ce) { ce.amiga.grind = { dia: L.grind.dia, seg: MORAL.dia.horas * 3600 - 60 }; ok(!ce.grindAcabouAmiga(ce.amiga), `${ce.AMIGA.nome} (sem clã): a mesma moral do dia, sem os 30 min`); }
// 3) no horário dele, com o ouro das poções, sai e caça
L.grind.seg = 0; L.prog.ouro = fica; L.prog.mochila = L.prog.mochila.map((o) => (o?.k === 'pocao' ? null : o));
const R = x.rotinaAmiga(); let h = R.saiDe + 1; while (!naHoraDe(R, h % 24)) h += 0.5;
L.ia.av = { fase: 'escolher' }; E.ordensT = 9e15; x.plantioDiaFaltaAmiga = () => 0; NPC_VIDA.aventura.descanso = [1, 2];
let caçou = false;
let comprou = false;
for (let t = 0; t < 20 * 60 * 6 && !caçou; t++) { L.prog.dia = { h: h % 24, t: Date.now() }; s.passo(0.05); if (L.prog.mochila.some((o) => o?.k === 'pocao')) comprou = true; if (L.ia.av?.c && ['ir', 'cacar'].includes(L.ia.av.fase)) caçou = true; }
ok(!comprou, 'não compra poção: só a do drop (André 2026-12-02)');
ok(caçou, `sem poção mas com o ouro dela, o líder compra e sai para caçar (${JSON.stringify(L.ia.av)?.slice(0, 80)})`);
// 4) "Proteger o líder" só em situação específica (André 2026-12-01: "qd for fazer pack ou na guerra")
{ const pas = s.passeioNpc, am = s.ameacaClaNpc, gu = s.liderNaGuerraNpc; s.passeioNpc = () => false; s.ameacaClaNpc = () => false; s.liderNaGuerraNpc = () => false; // a guerra (o líder caçando fora da zona segura) chama: cla-grupo-guerra.mjs
  let prot = 0; for (let i = 0; i < 40; i++) { for (const m of E.m) m.fn = { k: 'grind' }; for (const o of s.amigosIa) if (o.amiga?.prog?.vigor) o.amiga.prog.vigor.v = 1; s.ordensLiderNpc(C, E, L, s.amigosIa.filter((o) => o.AMIGA.clanpc === C.id), false); prot += E.m.filter((m) => m.fn?.k === 'proteger').length; }
  ok(prot === 0, `sem inimigo perto e fora do passeio, ninguém fica protegendo o líder (${prot})`);
  s.ameacaClaNpc = () => true; let p2 = 0; for (let i = 0; i < 10; i++) { s.ordensLiderNpc(C, E, L, s.amigosIa.filter((o) => o.AMIGA.clanpc === C.id), false); p2 += E.m.filter((m) => m.fn?.k === 'proteger').length; }
  ok(p2 > 0, `com inimigo perto da base, alguém protege (${p2})`);
  s.passeioNpc = pas; s.ameacaClaNpc = am; s.liderNaGuerraNpc = gu; }
// (5 e 6 olham só o grind: no piso do vigor ele fica no Livre, sem a ordem de recurso que ele se dá, item 7)
const vigor0 = L.prog.vigor; L.prog.vigor = { v: 0, m: vigor0?.m || 100, t: Date.now() + 9e9 }; L.ia.fazFer = null;
// 5) líder com 0 de ouro e sem poção: sai caçar mesmo assim (no servidor ficavam com 0 o dia todo, sem como ganhar ouro)
{ L.prog.ouro = 0; L.prog.mochila = L.prog.mochila.map((o) => (o?.k === 'pocao' ? null : o)); L.grind.seg = 0; L.ia.av = { fase: 'escolher' };
  let foi = false; for (let t = 0; t < 20 * 60 && !foi; t++) { L.prog.dia = { h: h % 24, t: Date.now() }; s.passo(0.05); if (L.ia.av?.c && ['ir', 'cacar'].includes(L.ia.av.fase)) foi = true; }
  ok(foi, `líder sem ouro e sem poção sai caçar (${JSON.stringify(L.ia.av)?.slice(0, 60)})`); }
// 6) fora do horário dele (hora do jogo; o dia inteiro em 12 min), com grind do dia sobrando, o líder sai e não volta no meio da
// ida (01/12: o Ulric voltava do barco antes de chegar nas ilhas e grindou 2 min no dia). Com o grind do dia feito, o horário vale
{ const R2 = x.rotinaAmiga(); let hf = R2.saiDe + 0.1; while (naHoraDe(R2, hf % 24)) hf += 0.5;
  L.prog.ouro = 0; L.grind.seg = 0; L.ia.av = { fase: 'escolher' };
  let foi = false; for (let t = 0; t < 20 * 60 && !foi; t++) { L.prog.dia = { h: hf % 24, t: Date.now() }; s.passo(0.05); if (L.ia.av?.c && ['ir', 'cacar'].includes(L.ia.av.fase)) foi = true; }
  ok(foi, `fora do horário (${(hf % 24).toFixed(1)} h), com grind sobrando, o líder sai caçar (${JSON.stringify(L.ia.av)?.slice(0, 60)})`);
  let voltou = false; for (let t = 0; t < 20 * 60 && !voltou; t++) { L.prog.dia = { h: hf % 24, t: Date.now() }; s.passo(0.05); if (L.ia.av?.fase === 'voltar') voltou = true; }
  ok(!voltou || L.prog.mochila.filter((o) => !o).length < NPC_VIDA.aventura.mochilaLivre, 'e não volta no meio por causa do horário');
  L.grind.seg = CLAS_NPC_ORDENS.horasDia * 3600 + 1; L.ia.av = { fase: 'escolher' }; L.prog.dia = { h: hf % 24, t: Date.now() }; s.passo(0.05);
  // regra única (André 2026-12-02): ninguém tem horário de bot; quem para o grind é a moral do dia (grindAcabouAmiga), não as horas
  ok(['ir', 'cacar'].includes(L.ia.av?.fase) === !x.grindAcabouAmiga(L), `com as horas do dia feitas, quem decide é a moral (${L.ia.av?.fase})`); }
L.prog.vigor = vigor0;
// 7) líder sem recruta (clã Nv 1 = 0 vagas, simulação 2026-12-03: os 12 clãs parados no Nv 1 por 120 lenha e 80 pedra): com vigor,
//    ele se dá a ordem de recurso do material da vez, a mesma dos recrutas (regra única, André 2026-12-03)
{ E.nv = 1; E.bau = []; L.prog.vigor = { v: 200, m: 200, t: Date.now() }; const pas = s.passeioNpc, am = s.ameacaClaNpc, gu = s.liderNaGuerraNpc; s.passeioNpc = () => false; s.ameacaClaNpc = () => false; s.liderNaGuerraNpc = () => false; E.car = null; E.carChama = 0; E.rev = null; L.time = null;
  s.ordensLiderNpc(C, E, L, s.amigosIa.filter((o) => o.AMIGA.clanpc === C.id), false);
  ok(E.eu?.fn?.k === 'recurso', `com vigor: o líder vai buscar material do clã como os recrutas (${JSON.stringify(E.eu?.fn)})`);
  s.passeioNpc = pas; s.ameacaClaNpc = am; s.liderNaGuerraNpc = gu; }
