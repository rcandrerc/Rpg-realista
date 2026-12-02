// Líder de clã bot compra material do clã no leilão (André 2026-12-02): paga com o fundo do clã (o que faltar, da bolsa),
// o item vai direto ao Baú do Clã; até o custo de farmar compra livre, acima só com ouro sobrando ou sem vigor, com
// teto de sobrepreço e limite por dia; com o cofre baixo não compra nada. Uso: node ferramentas/testes/bot-leilao-cla.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, Leilao, LEILAO_BOT, ENCOMENDA, contar } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { sobrePrecoBot, freioDiaBot, claRicoBot, CLA_RICO } from '../../shared/regra-bot.js';
import { guardar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C), ctx = s.amigosIa.find((x) => x.amiga === L);
ok(L && ctx, 'líder do clã Geada no mundo');
const mat = Object.keys(CLA.niveis[(E.nv || 1) + 1]?.mat || {}).find((k) => k !== 'ouro');
ok(mat, `o próximo nível do clã pede material (${mat})`);
const prep = () => {
  s.leilao = new Leilao(); s.leilao.casa = []; E.bau = Array(CLA.bauCla).fill(null); E.cofre = 1e6; E.fundo = 5000; E.leiDia = null; L.prog.ouro = 0;
  L.prog.mochila.fill(null); L.prog.mochila[0] = { k: 'tecido', n: 10 }; L.prog.carrinho = true; L.leilaoBot = null; ctx.ia && (ctx.ia.leilaoT = 0);
  L.prog.vigor = { v: L.prog.vigor?.m || 100, m: L.prog.vigor?.m || 100, t: Date.now() };
};
const J = LEILAO_BOT.jeitos[ctx.AMIGA.id] || LEILAO_BOT.jeitos.gael || Object.values(LEILAO_BOT.jeitos)[0];
const custo = () => (Object.values(ENCOMENDA.recursos).some((r) => r.item === mat) ? ctx.custoFarmarAmiga(L, J) * J.compra : s.leilao.precoMercado({ k: mat, n: 1 }));
const lb = () => (L.leilaoBot ||= { poupado: 0, visto: 0, log: [] });
// 1) barato: compra com o fundo e guarda no baú
prep();
const K = s.materialClaLeilaoNpc(L);
ok(K && K.falta[mat] > 0, `falta ${K?.falta[mat]} de ${mat} para o próximo nível`);
const nb = Math.min(10, K.falta[mat]), barato = Math.max(1, Math.floor(custo() * nb * 0.5));
const a1 = s.leilao.anunciar('c90', 'Zé', { k: mat, n: nb }, barato, 24);
ctx.comprarLeilaoAmiga(L, s.leilao, J, lb(), Date.now());
ok(!s.leilao.achar(a1.id), `comprou ${nb} ${mat} abaixo do custo de farmar (${barato})`);
ok(contar(E.bau, mat) === nb && contar(L.prog.mochila, mat) === 0, 'o material foi para o Baú do Clã, não para a mochila');
ok(E.fundo === 5000 - barato && L.prog.ouro === 0, `pagou com o fundo do clã (fundo ${E.fundo})`);
// 2) muito caro (acima do teto de sobrepreço): não compra
prep();
const caro = Math.ceil(custo() * nb * (1 + LEILAO_BOT.riqueza.teto) * 1.05) + 5;
const a2 = s.leilao.anunciar('c90', 'Zé', { k: mat, n: nb }, caro, 24);
ctx.comprarLeilaoAmiga(L, s.leilao, J, lb(), Date.now());
ok(s.leilao.achar(a2.id) && E.fundo === 5000, `acima do teto de sobrepreço não compra (${caro})`);
// 3) cofre baixo: não compra nada
prep(); E.cofre = 0;
if (!s.cofreBaixoNpc(C, E)) { const m = sortearRecruta(Math.random, CLA.tiers[0], 30, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
ok(s.cofreBaixoNpc(C, E), 'cofre abaixo do alvo');
const a3 = s.leilao.anunciar('c90', 'Zé', { k: mat, n: nb }, barato, 24);
ctx.comprarLeilaoAmiga(L, s.leilao, J, lb(), Date.now());
ok(s.leilao.achar(a3.id) && contar(E.bau, mat) === 0, 'cofre abaixo das contas + 20%: não compra material');
// 4) sem fundo nem bolsa e o clã não está rico (cofre só um pouco acima da reserva): não compra
prep(); E.fundo = 0; E.cofre = s.alvoCofreNpc(C, E) + 100;
ok(!claRicoBot(100, E.nv || 1), 'cofre 100 acima da reserva: o clã não está rico');
const a4 = s.leilao.anunciar('c90', 'Zé', { k: mat, n: nb }, barato, 24);
ctx.comprarLeilaoAmiga(L, s.leilao, J, lb(), Date.now());
ok(s.leilao.achar(a4.id) && E.cofre === s.alvoCofreNpc(C, E) + 100, 'sem ouro no fundo nem na bolsa: não compra (nem mexe no cofre)');
// 4b) CLÃ RICO (André 2026-12-02, regra-bot.js CLA_RICO): sem fundo nem bolsa, paga com a sobra do cofre
prep(); E.fundo = 0;
const nvOuro = CLA.niveis[(E.nv || 1) + 1].ouro | 0, limiar = Math.max(CLA_RICO.min, CLA_RICO.x * nvOuro);
ok(!claRicoBot(limiar - 1, E.nv || 1) && claRicoBot(limiar, E.nv || 1), `rico a partir de ${limiar} de sobra no cofre (${CLA_RICO.x}x o ouro do próximo nível, mínimo ${CLA_RICO.min})`);
ok(!claRicoBot(1e9, Math.max(...Object.keys(CLA.niveis).map(Number))), 'clã no nível máximo nunca fica "rico" (nada a priorizar)');
const cofre0 = E.cofre, a4b = s.leilao.anunciar('c90', 'Zé', { k: mat, n: nb }, barato, 24);
ctx.comprarLeilaoAmiga(L, s.leilao, J, lb(), Date.now());
ok(!s.leilao.achar(a4b.id) && E.cofre === cofre0 - barato && L.prog.ouro === 0 && contar(E.bau, mat) === nb, `clã rico: pagou ${barato} com a sobra do cofre e guardou no Baú do Clã`);
// 4c) clã rico: o pack não come o material do próximo nível (fica no baú para subir o clã)
prep(); guardar(E.bau, { k: mat, n: 300 });
const q = CLA.niveis[(E.nv || 1) + 1].mat[mat];
ok(s.temMatCaravana(E, L, mat) === 300 - q, `clã rico: o pack só usa o que passa do nível (${s.temMatCaravana(E, L, mat)} de 300, guarda ${q})`);
E.cofre = s.alvoCofreNpc(C, E);
ok(s.temMatCaravana(E, L, mat) === 300, 'cofre na reserva: o pack usa tudo, como antes');
// 5) acima do custo de farmar com ouro sobrando: compra, mas respeita o limite do dia
prep(); E.fundo = 100000;
const acima = Math.ceil(custo() * nb * 1.1) + 1;
const a5 = s.leilao.anunciar('c90', 'Zé', { k: mat, n: nb }, acima, 24);
ctx.comprarLeilaoAmiga(L, s.leilao, J, lb(), Date.now());
ok(!s.leilao.achar(a5.id) && E.leiDia.g === acima, `com ouro sobrando paga um pouco acima do farmar (${acima}) e conta no limite do dia`);
E.leiDia.g = E.leiDia.max;
const a6 = s.leilao.anunciar('c90', 'Zé', { k: mat, n: 1 }, Math.ceil(custo() * 1.1) + 1, 24);
ctx.comprarLeilaoAmiga(L, s.leilao, J, lb(), Date.now());
ok(s.leilao.achar(a6.id), 'limite do dia de sobrepreço gasto: não paga acima do farmar de novo');
// 6) recruta comum não usa o fundo do clã
const R = s.amigosIa.find((x) => x.amiga && x.AMIGA.clanpc === C.id);
ok(!R || s.materialClaLeilaoNpc(R.amiga) === null, 'só o líder compra material do clã');
// 7) a fórmula aprovada (André 2026-12-02): lote de 100
const tab = [[150, 0], [200, 0], [400, 0.1], [800, 0.2], [1600, 0.3], [3200, 0.4], [6400, 0.5], [1e6, 0.5]];
for (const [o, x] of tab) ok(Math.abs(sobrePrecoBot(o, 100) - x) < 1e-9, `ouro sobrando ${o}, lote 100: aceita +${Math.round(sobrePrecoBot(o, 100) * 100)}% (esperado +${x * 100}%)`);
const fd = freioDiaBot({}, 1600); ok(fd.max === 320 && fd.g === 0, 'freio do dia: 20% do ouro sobrando (1600 -> 320)');
// 8) a fornalha não vira aço a barra de ferro do próximo nível (simulação de 40 dias, 2026-12-02: parava em 30)
{ prep(); E.nv = 2; const q = CLA.niveis[3].mat.barra_ferro | 0; guardar(E.bau, { k: 'barra_ferro', n: q + 5 }); guardar(E.bau, { k: 'carvao', n: 200 });
  s.fundirBauNpc(E, C);
  ok(contar(E.bau, 'barra_ferro') >= q, `fornalha guarda as ${q} barras do Nv 3 (ficou ${contar(E.bau, 'barra_ferro')}, aço ${contar(E.bau, 'barra_aco')})`);
  ok(s.ferroGuardaNpc(C, E) >= Math.max(30, q), `guarda de ferro ${s.ferroGuardaNpc(C, E)} (nível ${q} + upgrade do carrinho)`); }
// 9) clã rico: o galão não queima a lenha do nível; e o líder procura carvão no leilão
{ prep(); E.nv = 2; const ql = CLA.niveis[3].mat.lenha | 0; guardar(E.bau, { k: 'lenha', n: ql - 10 }); guardar(E.bau, { k: 'tecido', n: 10 });
  L.prog.carrinho = { lv: 1, comb: 0 }; s.galoesNpc(E, L, 5000);
  ok(contar(E.bau, 'lenha') === ql - 10, `clã rico: a lenha do nível não vira carvão de galão (${contar(E.bau, 'lenha')} de ${ql - 10})`);
  ok((s.materialClaLeilaoNpc(L)?.falta.carvao | 0) > 0, 'com carrinho o líder procura carvão no leilão (poupa a lenha)'); }
// 10) o próximo nível pede aço: o líder procura o carvão da fornalha (2 de material + combustível por aço)
{ prep(); E.nv = 3; const qa = CLA.niveis[4].mat.barra_aco | 0; guardar(E.bau, { k: 'barra_ferro', n: qa });
  const K = s.materialClaLeilaoNpc(L); ok(qa > 0 && (K?.falta.carvao | 0) >= qa * 2, `Nv 3 -> 4 pede ${qa} aço: procura ${K?.falta.carvao} carvão no leilão`); }
