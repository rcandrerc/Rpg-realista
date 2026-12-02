// Líder de clã bot sem carrinho (2026-12-02, servidor: o Dário gastou 10 mil em tecido de reforço e nada no carrinho, cobre 0/4):
// 1) compra o material do carrinho ANTES do reforço, com a bolsa dele (o fundo de subir o clã fica intacto), direto ao Baú do Clã;
// 2) a barra que falta vale em minério (3 para 1): a Casa do Comércio vende minério de cobre, não barra;
// 3) o reforço tem teto: nunca acima do preço da Casa nem acima de LEILAO_BOT.caroDemais do mercado.
// 4) o menu do clã bot mostra o fundo de subir o clã (André: "to vendo só 4000 no cofre").
// Uso: node ferramentas/testes/bot-leilao-carrinho.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, Leilao, LEILAO_BOT, FERRAMENTAS_FAZENDA, contar } from '../../shared/index.js';
import { tetoReforco } from '../../shared/leilao-bots.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'chama'), E = s.clasNpc.chama, L = s.liderNpc(C), ctx = s.amigosIa.find((x) => x.amiga === L);
ok(L && ctx, 'líder do clã Chama (Dário) no mundo');
const J = LEILAO_BOT.jeitos[ctx.AMIGA.id] || Object.values(LEILAO_BOT.jeitos)[0];
const lb = () => (L.leilaoBot ||= { poupado: 0, visto: 0, log: [] });
const prep = () => {
  s.leilao = new Leilao(); E.bau = Array(CLA.bauCla).fill(null); E.cofre = 1e6; E.fundo = 40000; E.leiDia = null; L.prog.ouro = 30000;
  L.prog.mochila.fill(null); L.prog.mochila[0] = { k: 'couro', n: 4 }; L.prog.mochila[1] = { k: 'barra_ferro', n: 6 }; L.prog.nivel = 60; L.prog.carrinho = null; L.leilaoBot = null; // como o Dário: ferro e couro de sobra
  L.prog.vigor = { v: L.prog.vigor?.m || 100, m: L.prog.vigor?.m || 100, t: Date.now() };
};
prep();
const K = s.materialClaLeilaoNpc(L);
ok(K && K.falta.barra_cobre === FERRAMENTAS_FAZENDA.carrinho.custo.barra_cobre, `falta barra de cobre do carrinho (${K?.falta.barra_cobre})`);
ok(!K.carro.barra_ferro && !K.carro.couro && K.carro.lenha === 30, 'carrinho: só o que falta dele (lenha 30 e cobre; ferro e couro já tem)');
ok(K.falta.minerio_cobre === FERRAMENTAS_FAZENDA.carrinho.custo.barra_cobre * 3 && K.carro.minerio_cobre, `e vale em minério de cobre (${K.falta.minerio_cobre}, 3 para 1)`);
// a Casa vende minério de cobre: compra da bolsa, guarda no baú, fundo intacto
const casa = s.leilao.casaPara(L.conta).find((a) => a.item.k === 'minerio_cobre');
ok(casa, `a Casa do Comércio vende minério de cobre (${casa?.item.n} por ${casa?.preco})`);
const ouro0 = L.prog.ouro;
ctx.comprarLeilaoAmiga(L, s.leilao, J, lb(), Date.now());
ok(contar(E.bau, 'minerio_cobre') > 0, `comprou minério de cobre para o carrinho (${contar(E.bau, 'minerio_cobre')} no Baú do Clã)`);
ok(ouro0 - L.prog.ouro >= casa.preco, `o cobre do carrinho saiu da bolsa (${ouro0 - L.prog.ouro}); o fundo de subir o clã só paga o material do nível (${40000 - E.fundo})`);
ok((lb().log || []).some((g) => /carrinho/.test(g.txt)), 'o registro diz "carrinho"');
ok(contar(E.bau, 'minerio_ferro') === 0 || !(lb().log || []).some((g) => /ferro.*\(carrinho/.test(g.txt)), 'ferro do carrinho já completo: não compra ferro como "carrinho"');
// com carrinho: não compra minério para ele
prep(); L.prog.carrinho = { lv: 1 };
const K2 = s.materialClaLeilaoNpc(L);
ok(!K2.falta.minerio_cobre && !K2.falta.barra_cobre && !Object.keys(K2.carro).length, 'com carrinho: nada do carrinho na lista');
// teto do reforço
const m = s.leilao.precoMercado({ k: 'tecido', n: 1 });
const tc = s.leilao.casa.find((a) => a.item.k === 'tecido');
const t = tetoReforco(s.leilao, 'tecido', m);
ok(tc ? t === tc.preco / tc.item.n : t === m * LEILAO_BOT.caroDemais, `teto do tecido: ${t.toFixed(1)} a unidade (mercado ${m}, Casa ${tc ? (tc.preco / tc.item.n).toFixed(1) : '-'})`);
ok(tetoReforco({ casa: [] }, 'x', 100) === 100 * LEILAO_BOT.caroDemais, 'sem Casa: o teto é caroDemais do mercado');
// menu do clã bot: o fundo aparece
prep(); E.fundo = 39000;
const info = s.claInfoBot(C, L, L.prog, 'Dário');
ok(info.fundo === 39000 && info.fundoSobe >= 39000, `menu do clã bot mostra o fundo (${info.fundo}, para o nível ${info.fundoSobe})`);
