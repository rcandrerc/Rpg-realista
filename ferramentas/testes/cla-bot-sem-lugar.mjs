// Travas achadas na simulação do mundo sem jogador (2026-12-02): (1) o líder não manda buscar recurso que não tem lugar do
// lado do clã (todo lago de pesca fica do lado da Chama; a Geada passava o dia na ordem "peixe" sem achar onde pescar);
// (2) sem combustível a caravana não chama os recrutas (eles ficavam o dia em "Proteger o líder" esperando);
// (3) o galão usa o milho da mochila do líder quando o Baú do Clã não tem. Uso: node ferramentas/testes/cla-bot-sem-lugar.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, contar } from '../../shared/index.js';
import { sortearRecruta, RECURSOS_CLA } from '../../shared/cla.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
ok(!s.lugarRecursoAmiga(L, RECURSOS_CLA.peixe), 'do lado da Geada não há lago de pesca');
E.m.length = 0; E.cofre = 1e6;
for (let i = 0; i < 3; i++) { const m = sortearRecruta(Math.random, CLA.tiers[0], 30, Date.now()); E.m.push(m); s.criarRecrutaNpc(C, m, true); }
const ctxs = s.amigosIa.filter((x) => x.amiga);
let peixe = 0;
for (let i = 0; i < 40; i++) {
  E.bau = Array(CLA.bauCla).fill(null); E.dsp = { ...(E.dsp || {}), fome: 1 }; // fome: a despensa pede comida (peixe) com força total
  for (const m of E.m) m.fn = null;
  s.ordensLiderNpc(C, E, L, ctxs, false, Math.random);
  peixe += E.m.filter((m) => m.fn?.k === 'recurso' && m.fn.r === 'peixe').length;
}
ok(peixe === 0, `com fome e sem lago do lado dela, a Geada não manda buscar peixe (${peixe} ordens)`);
// galão com o milho da mochila do líder
E.bau = Array(CLA.bauCla).fill(null); E.bau[0] = { k: 'carvao', n: 40 };
L.prog.mochila.fill(null); L.prog.mochila[0] = { k: 'milho', n: 60 }; L.prog.carrinho = { comb: 0 };
ok(s.galoesNpc(E, L, 800), 'fez os galões com o carvão do baú e o milho da mochila do líder');
ok(contar(L.prog.mochila, 'galao') > 0 && contar(L.prog.mochila, 'milho') === 60 - 3 * contar(L.prog.mochila, 'galao'), `galões ${contar(L.prog.mochila, 'galao')}, milho ${contar(L.prog.mochila, 'milho')}`);
// sem milho nenhum: sem combustível, e a caravana não chama ninguém
L.prog.mochila.fill(null); E.bau = Array(CLA.bauCla).fill(null);
ok(!s.galoesNpc(E, L, 800), 'sem milho: sem combustível');
// farm de tecido e de todo material de bicho (André 2026-12-02)
ok(['couro', 'carne', 'tecido', 'fragmento'].every((k) => RECURSOS_CLA[k]?.coleta === 'cacar') && RECURSOS_CLA.cristal?.coleta === 'minerar', 'ordens de caça: couro, carne, tecido e fragmento; cristal segue de mineração');
L.prog.carrinho = { lv: 1, comb: 0 }; L.prog.mochila.fill(null); E.bau = Array(CLA.bauCla).fill(null);
ok(s.faltaMilhoNpc(E, L) === 1 && !s.faltaCarroNpc(C, E, L).tecido, 'com carrinho e sem milho: falta milho para os galões (e não pede mais tecido)');
L.prog.mochila[0] = { k: 'milho', n: 30 };
ok(s.faltaMilhoNpc(E, L) === 0, 'com 30 milhos (10 galões): não falta mais');
// pack genérico (André 2026-12-02: "se tiver com a taxa muito baixa, ele faça o pack em outro lugar"): o líder escolhe o
// pack do lado dele que paga mais AGORA por material; vendendo muito num, troca para outro sozinho
{
  const { mercadoConta, mercadoK } = await import('../../shared/transporte.js');
  L.prog.carrinho = { lv: 1, comb: 0 }; L.prog.pkD = {};
  const k1 = s.packAlvoNpc(L);
  ok(['metal', 'couro', 'carne', 'cobre'].includes(k1), `Geada: escolhe entre os packs do lado dela (${k1})`);
  const ms = s.mercadoresPack().filter((m) => m.raca === 'geada');
  for (let i = 0; i < 40; i++) for (const m of ms) mercadoConta(L.prog, m.id, k1); // o preço do pack dele cai até o mínimo
  // regra F (André 2026-12-02): a queda é de todos os packs juntos; o líder segue no que paga mais por trabalho
  const k2 = s.packAlvoNpc(L);
  ok(k2 === k1 && mercadoK(L.prog, ms[0].id, 'metal') === mercadoK(L.prog, ms[1].id, 'couro') && mercadoK(L.prog, ms[0].id, 'metal') < 1, `vendeu muito ${k1}: o preço cai em todo pack, segue no que rende mais por trabalho (${k2})`);
  const g = s.guardaPackNpc(C, E, L);
  ok(Object.keys(g).length > 3, `o baú guarda o material do pack novo e uma carga do antigo (${Object.keys(g).join(', ')})`);
}
// a área do mercador é o campo onde ele fica (André 2026-12-02: "essa área não é mais 42... é uma área de 1 a 30"): a Geada
// faz pack no Juncal desde o começo; e se do lado dela não dá, tenta os mercadores do outro lado
{
  const { nivelArea } = await import('../../shared/caravana.js');
  const ms = s.mercadoresPack().filter((m) => m.raca === 'geada');
  ok(ms.every((m) => nivelArea(m.x, m.z) <= 30), `mercadores de pack da Geada em área baixa (${ms.map((m) => nivelArea(m.x, m.z)).join(', ')})`);
  L.prog.mochila.fill(null); E.bau = Array(CLA.bauCla).fill(null); E.rotas = {}; L.prog.pkD = {};
  E.cofre = s.alvoCofreNpc(C, E); // cofre na reserva: o clã não está rico (com o clã rico o couro do próximo nível não vira pack, regra-bot.js CLA_RICO)
  E.bau[0] = { k: 'couro', n: 16 }; E.bau[1] = { k: 'carne', n: 4 };
  const R = s.rotaCaravana(C, E, L, 8, 2);
  ok(R && R.k === 'couro' && R.A.raca === 'geada', `Geada Nv 8 com couro e carne: tem rota (${R && R.A.id + '>' + R.B.id})`);
  E.bau.fill(null); E.bau[0] = { k: 'lenha', n: 80 };
  const R2 = s.rotaCaravana(C, E, L, 8, 2);
  ok(R2 && R2.A.raca !== 'geada', `sem material dos packs da Geada mas com lenha: faz pack do outro lado (${R2 && R2.k})`);
}
