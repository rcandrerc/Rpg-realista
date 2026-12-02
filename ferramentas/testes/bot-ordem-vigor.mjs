// Ordens do líder bot e o vigor (regra única, André 2026-12-02: "ele ainda vai ter os 20% de vigor dele... coletar as coisas
// que ele precisa para ele, construir a casa"). A simulação de 1 semana (ferramentas/simular-bots) achou: abaixo dos 20% o
// líder mandava "Fazenda" (gasta vigor e semente do cofre), o recruta passava o dia com 0 de vigor e o cofre zerava.
// Uso: node ferramentas/testes/bot-ordem-vigor.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CARAVANA, VIGOR } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada4'), E = s.clasNpc.geada4, L = s.liderNpc(C);
const ctxs = s.amigosIa.filter((o) => o.AMIGA.clanpc === C.id);
s.passeioNpc = () => false; s.ameacaClaNpc = () => false;
const vigor = (f) => { for (const x of ctxs) { const vm = x.amiga.prog.vigor?.m || VIGOR.max; x.amiga.prog.vigor = { v: vm * f, m: vm, t: Date.now() }; } };
const grindFeito = () => { for (const x of ctxs) x.amiga.grind = { dia: new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), seg: 99999 }; };
// 1) vigor abaixo do piso: nem fazenda nem árvores (gastam vigor)
vigor(CARAVANA.vigorPiso / 2); grindFeito();
let gasta = 0, livre = 0;
const fc = s.faltaClaNpc; s.faltaClaNpc = () => ({}); // nada de caça pedido (couro, alma): só sobra o Livre
for (let i = 0; i < 30; i++) { for (const m of E.m) m.fn = { k: 'fazenda', s: 'cenoura' }; s.ordensLiderNpc(C, E, L, ctxs, true); gasta += E.m.filter((m) => ['fazenda', 'arvores'].includes(m.fn?.k)).length; livre += E.m.filter((m) => m.fn?.k === 'livre').length; }
ok(gasta === 0, `com ${CARAVANA.vigorPiso * 50}% de vigor ninguém fica na fazenda nem nas árvores (${gasta})`);
s.faltaClaNpc = fc;
ok(livre > 0, `sem grind sobrando e sem vigor, vai para o Livre (${livre} vezes)`);
// 2) despensa cheia: o líder não manda fazenda (comida não vende e a semente sai do cofre)
vigor(1); E.bau = Array(60).fill(null); E.bau[0] = { k: 'cenoura', n: 5000 };
let faz = 0; for (let i = 0; i < 30; i++) { s.ordensLiderNpc(C, E, L, ctxs, true); faz += E.m.filter((m) => m.fn?.k === 'fazenda').length; }
ok(faz === 0, `com a despensa cheia, ninguém vai para a fazenda (${faz})`);
// 3) despensa vazia e vigor cheio: a fazenda volta a valer, se tiver canteiro para cuidar (Rita Corvo, 2026-12-02)
E.bau = Array(60).fill(null);
const ldc = s.loteDaConta, cdf = s.canteiroDaFazenda;
s.loteDaConta = () => ({ horta: { '0,0': {} } });
s.canteiroDaFazenda = () => null; // fazenda em dia: nada a fazer nela
let emDia = 0; for (let i = 0; i < 60; i++) { for (const m of E.m) m.fn = null; s.ordensLiderNpc(C, E, L, ctxs, true); emDia += E.m.filter((m) => m.fn?.k === 'fazenda').length; }
ok(emDia === 0, `fazenda em dia: ninguém fica parado nela com o vigor cheio (${emDia})`);
s.canteiroDaFazenda = () => '0,0'; // canteiro vazio, sem água ou maduro
let faz2 = 0; for (let i = 0; i < 60; i++) { for (const m of E.m) m.fn = null; s.ordensLiderNpc(C, E, L, ctxs, true); faz2 += E.m.filter((m) => m.fn?.k === 'fazenda').length; }
ok(faz2 > 0, `com a despensa vazia, alguém vai para a fazenda (${faz2})`);
s.loteDaConta = ldc; s.canteiroDaFazenda = cdf;
