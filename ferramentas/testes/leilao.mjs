// A Casa do Comércio (história v2, Entrega 3): o leilão entre jogadores com o leiloeiro, na Casa do Comércio das cidades
// (André 2026-12-21; antes o Otávio, no Rio Claro) (shared/leilao.js).
// Uso: node ferramentas/testes/leilao.mjs
import { Simulacao, MAPA_CLAREIRA, Leilao, LEILAO, contar } from '../../shared/index.js';
import { nomeItem } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
import { casaDoComercio } from './_casa-comercio.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = (e) => e.filter((x) => x.t === 'aviso').map((x) => x.texto).join(' | ');
const ultimo = (e, id) => e.filter((x) => x.t === 'leilao' && x.para === id).pop();
// as cidades fixas saíram (André 2026-12-21): o leiloeiro e o instrutor moram na Casa do Comércio das cidades
const CC = casaDoComercio(s), O = CC.em('leilao'), iara = CC.em('resetar');
ok(Math.hypot(iara.x - O.x, iara.z - O.z) < 8, 'o instrutor (reset) do lado do leiloeiro, na Casa do Comércio');
const A = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }), B = s.adicionarJogador('B', 'Beto', undefined, { conta: 2 });
for (const j of [A, B]) { j.criando = false; j.prog.ouro = 1000; }
// longe do Otávio não dá
s.leilaoMsg('A', { acao: 'ver' });
ok(/leiloeiro/.test(avisos(ev())), 'longe do leiloeiro: avisa onde fica');
for (const j of [A, B]) { j.x = O.x + 1; j.z = O.z + 1; }
// anunciar
A.prog.mochila[0] = { k: 'barra_ferro', n: 10 };
A.prog.mochila[1] = { k: 'couro', n: 5, cad: 1 };
s.leilaoMsg('A', { acao: 'anunciar', i: 1, preco: 50, horas: 24 });
ok(/trancado/.test(avisos(ev())) && A.prog.mochila[1], 'item com cadeado não vai à venda');
s.leilaoMsg('A', { acao: 'anunciar', i: 0, preco: 50, horas: 12 });
ok(/24 ou 48/.test(avisos(ev())) && A.prog.mochila[0], 'prazo só 24 ou 48 h');
s.leilaoMsg('A', { acao: 'anunciar', i: 0, preco: 200, horas: 48 });
let e = ev(), L = ultimo(e, 'A');
ok(A.prog.mochila[0] === null && L.meus.length === 1 && L.meus[0].preco === 200, 'anunciou: saiu da mochila e está em Meus anúncios');
ok(L.lista.every((a) => a.id !== L.meus[0].id) && L.lista.some((a) => a.casa), 'na busca dele aparecem os da casa, não os dele');
// comprar (o outro jogador)
s.leilaoMsg('B', { acao: 'ver', busca: { tipo: 'mat', ordem: 'barato' } });
L = ultimo(ev(), 'B');
const meu = L.lista.find((a) => !a.casa);
ok(meu && meu.item.k === 'barra_ferro' && L.lista.every((a, i) => !i || L.lista[i - 1].preco <= a.preco), 'Beto acha a barra no filtro Materiais, do mais barato');
s.leilaoMsg('B', { acao: 'comprar', id: meu.id });
e = ev();
ok(B.prog.ouro === 800 && contar(B.prog.mochila, 'barra_ferro') === 10, 'Beto comprou: pagou 200 e levou as 10 barras');
ok(e.some((x) => x.t === 'aviso' && x.para === 'A' && /Vendeu/.test(x.texto)), 'Ana recebe o aviso da venda');
ok(s.leilao.caixa.c1.ouro === 200, 'primeira venda sem taxa: 200 de ouro guardados com o Otávio');
s.leilaoMsg('A', { acao: 'retirar' });
ok(A.prog.ouro === 1196 && s.leilao.caixa.c1.ouro === 0, 'Ana retirou o ouro (pagou 4 de taxa de anúncio: 2% de 200)');
// a 4a venda paga 5%
for (let k = 0; k < 3; k++) { A.prog.mochila[0] = { k: 'pedra', n: 1 }; s.leilaoMsg('A', { acao: 'anunciar', i: 0, preco: 100, horas: 24 }); }
ev();
for (const a of [...s.leilao.anuncios]) s.leilaoMsg('B', { acao: 'comprar', id: a.id });
ok(s.leilao.caixa.c1.ouro === 200 + 95, 'vendas 2 e 3 sem taxa, a 4a com 5% (100 -> 95)');
// sem ouro e anúncio da casa
B.prog.ouro = 1;
s.leilaoMsg('B', { acao: 'comprar', id: 'casa0' });
ok(/Faltam/.test(avisos(ev())), 'sem ouro não compra');
B.prog.ouro = 10000; const antes = contar(B.prog.mochila, 'minerio_cobre');
s.leilaoMsg('B', { acao: 'comprar', id: 'casa0' }); const avCasa = avisos(ev());
ok(contar(B.prog.mochila, 'minerio_cobre') === antes + 20 && s.leilao.casa.length === LEILAO.casa.length, 'anúncio da casa: compra e ele continua lá');
// a casa DOBRA a cada compra, por conta, e volta com o tempo (André 2026-11-24)
{
  const L2 = s.leilao, p0 = L2.casa[0].preco, t0 = Date.now();
  ok(L2.achar('casa0', 'c2').preco === p0 * 2, `depois de 1 compra, o próximo lote sai 2x (${p0} -> ${L2.achar('casa0', 'c2').preco})`);
  ok(L2.achar('casa0', 'c1').preco === p0, 'para outra conta o preço continua normal');
  { const [, x, y] = avCasa.match(/por (\d+) de ouro\. O próximo sai por (\d+)/) || []; ok(x && +y === 2 * +x, `aviso diz o próximo preço, o dobro (${avCasa})`); }
  for (let k = 0; k < 4; k++) L2.comprouCasa('c2', 'casa0', t0);
  ok(Math.abs(L2.fatorCasa('c2', 'casa0', t0) - 32) < 0.01, '5 compras = 32x');
  ok(Math.abs(L2.fatorCasa('c2', 'casa0', t0 + 2 * 3600e3) - 16) < 0.05, '2 h depois cai uma compra (16x)');
  ok(L2.fatorCasa('c2', 'casa0', t0 + 10 * 3600e3 + 1) === 1, '10 h depois de 5 compras: preço normal');
  const l = L2.buscar({}, 'c2').find((a) => a.id === 'casa0');
  ok(l.preco === Math.round(p0 * L2.fatorCasa('c2', 'casa0')) && l.base === p0 && l.volta > 0, 'a busca mostra o preço dele, o normal e quando volta');
  ok(JSON.stringify(L2.estado()).includes('casaCompras') && new (L2.constructor)(JSON.parse(JSON.stringify(L2.estado()))).comprasCasa('c2', 'casa0') > 0, 'as compras ficam gravadas');
  // busca por parte do nome, sem acento
  ok(L2.buscar({ texto: 'MINERIO' }, 'c9').every((a) => /Min[eé]rio/i.test(nomeItem(a.item))) && L2.buscar({ texto: 'minério' }, 'c9').length >= 2, 'busca sem acento e sem maiúscula');
  ok(L2.buscar({ texto: 'ferr' }, 'c9').some((a) => a.item.k === 'minerio_ferro'), 'parte do nome acha o item');
  ok(L2.buscar({ texto: 'iron', ks: ['minerio_ferro'] }, 'c9').some((a) => a.item.k === 'minerio_ferro'), 'nome no idioma do app (chaves que o app manda)');
  ok(L2.buscar({ texto: 'zzzz' }, 'c9').length === 0, 'texto que não existe: nada');
}
// limite de 10 e cancelar
for (let k = 0; k < 11; k++) { A.prog.mochila[k] = { k: 'lenha', n: 1 }; s.leilaoMsg('A', { acao: 'anunciar', i: k, preco: 5, horas: 24 }); }
ok(/já tem 10/.test(avisos(ev())) && s.leilao.meus('c1').length === 10, 'até 10 anúncios por vez');
const id = s.leilao.meus('c1')[0].id;
s.leilaoMsg('B', { acao: 'cancelar', id }); ok(/não é seu/.test(avisos(ev())), 'não cancela o anúncio dos outros');
s.leilaoMsg('A', { acao: 'cancelar', id }); ev();
ok(s.leilao.meus('c1').length === 9, 'cancelou: o item voltou');
// vencer: o item fica com o Otávio
for (const a of s.leilao.anuncios) a.ate = Date.now() - 1;
s.leilaoMsg('A', { acao: 'ver' }); L = ultimo(ev(), 'A');
ok(L.meus.length === 0 && L.caixa.itens.length === 9, 'vencidos ficam guardados com o Otávio');
// guardado no banco: o estado volta igual
const L2 = new Leilao(JSON.parse(JSON.stringify(s.leilao.estado())));
ok(L2.caixa.c1.itens.length === 9 && L2.vendas.c1 === 4 && L2.seq === s.leilao.seq, 'estado guardado volta igual (reiniciar o servidor)');
// conversa com o Otávio abre a janela do leilão
s.falar('A', { npc: CC.id('leilao') });
e = ev();
ok(e.some((x) => x.t === 'fala' && x.abrir === 'leilao') && ultimo(e, 'A'), 'falar com o Otávio abre o leilão');
// a casa some enquanto houver anúncio do item e volta 24 h depois do último (André 2026-11-24)
{
  const L3 = new Leilao(), t0 = Date.now(), H = 3600e3, k = L3.casa[0].item.k;
  ok(L3.buscar({}, 'z').some((a) => a.id === 'casa0'), 'sem anúncio do item, a casa vende');
  const an = L3.anunciar('bot1', 'Bot', { k, n: 5 }, 100, 24, t0);
  ok(!L3.buscar({}, 'z').some((a) => a.id === 'casa0') && L3.achar('casa0', 'z') === null, 'com anúncio do item, a casa esconde o dela');
  L3.comprar(an.id, 'z');
  ok(L3.casaEscondida(k, t0 + 23 * H), '23 h sem anúncio: ainda escondida');
  ok(!L3.casaEscondida(k, t0 + 25 * H), '24 h sem anúncio: a casa volta');
  ok(L3.anunciosDe('minerio_ferro') === 0, 'conta os anúncios do item');
}
// comprar parte da pilha (André 2026-12-23: "abre menu pra eu escrever a qtd de 1 ao max disponível")
{
  const s2 = new Simulacao(MAPA_CLAREIRA), C2 = casaDoComercio(s2), O2 = C2.em('leilao');
  const V = s2.adicionarJogador('V', 'Vera', undefined, { conta: 7 }), Cp = s2.adicionarJogador('C', 'Caio', undefined, { conta: 8 });
  for (const j of [V, Cp]) { j.criando = false; j.prog.ouro = 1000; j.x = O2.x + 1; j.z = O2.z + 1; }
  V.prog.mochila[0] = { k: 'barra_ferro', n: 100 };
  s2.leilaoMsg('V', { acao: 'anunciar', i: 0, preco: 250, horas: 24 });
  const an = s2.leilao.meus('c7')[0]; s2.eventos = [];
  s2.leilaoMsg('C', { acao: 'comprar', id: an.id, n: 3 });
  ok(contar(Cp.prog.mochila, 'barra_ferro') === 3 && Cp.prog.ouro === 1000 - 8, 'comprou 3 de 100 por 8 (250 x 3/100, para cima)');
  ok(an.item.n === 97 && an.preco === 242 && s2.leilao.anuncios.includes(an), 'o resto (97) continua à venda pelo resto do preço');
  ok(s2.leilao.caixa.c7.ouro === 8, 'a vendedora recebe o que pagaram pela parte');
  s2.leilaoMsg('C', { acao: 'comprar', id: an.id, n: 500 });
  ok(contar(Cp.prog.mochila, 'barra_ferro') === 100 && Cp.prog.ouro === 1000 - 250 && !s2.leilao.anuncios.includes(an), 'pedir mais que o resto leva o resto; no total pagou os 250 anunciados');
  Cp.prog.ouro = 100000; const cobre = contar(Cp.prog.mochila, 'minerio_cobre'), p0 = s2.leilao.achar('casa0', 'c8').preco;
  s2.leilaoMsg('C', { acao: 'comprar', id: 'casa0', n: 5 });
  ok(contar(Cp.prog.mochila, 'minerio_cobre') === cobre + 5 && Cp.prog.ouro === 100000 - Math.ceil(p0 * 5 / 20), 'casa: 5 de um lote de 20 pagam 1/4');
  ok(Math.abs(s2.leilao.comprasCasa('c8', 'casa0') - 0.25) < 0.01, 'casa: 1/4 do lote conta 1/4 de compra no preço que sobe');
}
