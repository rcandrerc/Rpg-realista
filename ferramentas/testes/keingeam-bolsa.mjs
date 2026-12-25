// Keingeam jogador, a mochila (André 24/12 14:24-14:26 BRT: Tomo sem ler, cajado raro na mochila sem usar, tudo quebrado, sem
// ouro; 15:11: mochila cheia, "comprar mais bags, vender o que não é útil no leilão ou no NPC, e o que é útil ele guardar").
// Uso: node ferramentas/testes/keingeam-bolsa.mjs
import { ok, K, mundo, cidadePronta } from './_keingeam-mundo-base.mjs';
import { Leilao } from '../../shared/leilao.js';
import { MOCHILA_PAGINAS } from '../../shared/index.js';

const mago = (W) => { const k = W.k, p = k.j.prog; p.nivel = 20; k.cab.s.arma = 'Magia'; k.modo = 'Magia'; W.s.trocarModo(K.id, 'Magia'); return p; };
const caca = () => { const W = mundo(); const x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar(); return W; };
const diz = (W, r) => W.k.cab.s.log.some((l) => r.test(l.texto));

// 1) lê o Tomo pronto, veste o que deixa mais forte, vende a tralha e conserta no ferreiro, pelos botões do jogador
{
  const W = caca(), p = mago(W), mo = p.mochila, livre = () => mo.findIndex((o) => !o);
  p.equip.cajado = { k: 'cajado', r: 0, d: 0 }; p.equip.corpo = { k: 'peitoral', r: 0, d: 5 }; p.equip.capa = { k: 'capa', r: 0, d: 5 }; // a capa não tem outra: conserta
  mo[livre()] = { k: 'cajado', r: 2 }; mo[livre()] = { k: 'peitoral', r: 1 };
  for (const q of [...Array(9).fill('chapeu'), 'botas', 'chapeu', 'chapeu', 'espada', 'calca']) /* junta uma leva antes de ir vender */ mo[livre()] = { k: q, r: 0 };
  p.habs.bola_fogo = { nv: 5, uso: 99 }; mo[livre()] = { k: 'tomo', h: 'bola_fogo', nv: 6, n: 1 }; mo[livre()] = { k: 'tomo', h: 'bola_fogo', nv: 4, n: 1 };
  // Tomos que só prendem espaço (simulado 24/12: 34 espaços): da espada (ele é mago) e de nível longe demais; o anel VII ele guarda
  W.k.cab.s.arma = 'Magia'; mo[livre()] = { k: 'tomo', h: 'giro', nv: 6, n: 1 }; mo[livre()] = { k: 'tomo', h: 'meteoro', nv: 10, n: 1 }; mo[livre()] = { k: 'tomo', h: 'anel_chamas', nv: 7, n: 1 };
  p.ouro = 5000;
  for (let m = 0; m < 10; m++) W.segundos(60);
  ok(p.equip.cajado?.r === 2 && p.equip.corpo?.r === 1, `vestiu o cajado raro e o peitoral incomum (${JSON.stringify(p.equip.cajado)})`);
  ok(p.habs.bola_fogo.nv === 6, 'leu o Tomo pronto e subiu a Bola de Fogo');
  ok(!mo.some((o) => o?.k === 'tomo' && o.nv === 4) && diz(W, /vendeu/), 'vendeu a tralha no ferreiro (o Tomo velho junto)');
  ok(!mo.some((o) => o?.k === 'tomo' && (o.h === 'giro' || o.nv === 10)) && mo.some((o) => o?.k === 'tomo' && o.h === 'anel_chamas'), 'vendeu os Tomos que não vai ler e guardou o que ainda vai');
  if (process.exitCode) console.log(W.k.cab.s.log.slice(-20).map((l) => l.texto).join(' | '), JSON.stringify(mo.filter(Boolean)));
  ok(diz(W, /consertou/), 'consertou o equipamento gasto');
  ok(p.paginas === 2 && p.ouro >= K.jogo.bolsa.reserva, `comprou a 2ª página da mochila com o ouro dele (sobrou ${p.ouro})`);
}

// 1b) caçando com a vida baixa e poção na mochila, ele bebe (simulado 24/12: 80 poções na mochila e 33 mortes no 1º dia)
{
  const W = caca(), p = mago(W), j = W.k.j; p.mochila[p.mochila.findIndex((o) => !o)] = { k: 'pocao', n: 10 };
  const tem = () => p.mochila.reduce((n, o) => n + (o?.k === 'pocao' ? o.n : 0), 0), antes = tem();
  W.s.emCombate = () => true; j.vida = Math.round(j.vidaMax * 0.35);
  for (let i = 0; i < 5 && tem() === antes; i++) { j.vida = Math.min(j.vida, Math.round(j.vidaMax * 0.35)); W.segundos(1); }
  ok(tem() < antes, `bebeu poção no meio da caça (${antes} -> ${tem()})`);
}

// 2) mochila cheia de material e com cidade: compra página, guarda o útil no Baú do Clã e sobra lugar para presente; peça rara
// que ele não usa vai para o leiloeiro da Casa do Comércio, e o ouro da venda ele retira
{
  const W = caca(), p = mago(W), j = W.k.j; W.s.leilao = new Leilao();
  cidadePronta(W, [['armazem', 20, 0, 3], ['comercio', -16, 0, 1]], 20);
  const mo = p.mochila; p.ouro = 1500; p.equip.espada = null;
  p.equip.cajado = { k: 'cajado', r: 3 };
  mo.fill(null); mo[0] = { k: 'picareta', n: 1 }; mo[1] = { k: 'cajado', r: 2 };
  const mats = ['couro', 'tecido', 'fragmento', 'minerio_cobre']; for (let i = 2; i < mo.length; i++) mo[i] = { k: mats[i % 4], n: 99 };
  for (let m = 0; m < 12 && !(diz(W, /anunciou/) && diz(W, /guarda o que é útil/)); m++) W.segundos(60);
  const bau = W.s.bauDoCla({ conta: j.conta }).itens.filter(Boolean);
  ok(p.paginas >= 2 && p.paginas <= MOCHILA_PAGINAS, `mochila cheia: comprou espaço (${p.paginas} páginas)`);
  ok(bau.some((o) => o.k === 'couro') && bau.some((o) => o.k === 'fragmento'), `guardou o material útil no Baú do Clã (${bau.length} pilhas)`);
  ok(p.mochila.filter((o) => !o).length >= 10, `sobrou lugar para presente (${p.mochila.filter((o) => !o).length} espaços)`);
  const meus = W.s.leilao?.meus(j.conta) || [];
  ok(meus.length === 1 && meus[0].item.k === 'cajado', `anunciou o cajado raro no leilão (${meus.map((a) => a.preco)})`);
  if (!meus.length) console.log(W.k.cab.s.log.slice(-15).map((l) => l.texto).join(' | '), j.x, j.z, JSON.stringify(mo.filter(Boolean)));
  W.s.leilao?.caixaDe(j.conta) && (W.s.leilao.caixaDe(j.conta).ouro = 700); W.k.leilaoT = 0;
  for (let m = 0; m < 6 && !diz(W, /retirou 700/); m++) W.segundos(60);
  if (!diz(W, /retirou 700/)) console.log(W.k.cab.s.log.slice(-25).map((l) => l.texto).join(' | '), j.x, j.z, W.k.noAlvo, W.k.vila, W.k.leilaoPorta, JSON.stringify(W.s.leilao.caixa[j.conta]), W.k.leilaoT, W.k.leilaoDesde, W.s.agoraKein());
  ok(diz(W, /retirou 700/), 'voltou ao leiloeiro e retirou o ouro da venda');
}
