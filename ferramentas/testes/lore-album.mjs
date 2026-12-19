// Álbum de Lore (André 2026-12-16): a primeira peça que cai vai direto para o álbum (não ocupa a mochila), a repetida vai
// para a mochila (vende pelo preço de peça Comum, troca, leilão) e registra no álbum de quem não tem; no álbum escolhe a
// peça de cada lugar, só do corpo de agora, e ela vai para a aparência (os outros veem).
import assert from 'node:assert/strict';
import { Simulacao, MAPA_CLAREIRA, ITENS, LORE, VENDA_EQUIP, loreServe, progressoValido, aparenciaValida } from '../../shared/index.js';
import { Leilao } from '../../shared/leilao.js';
import './_relogio-fixo.mjs';

const s = new Simulacao(MAPA_CLAREIRA);
s.adicionarJogador('a', 'Moca', 'ruiva', { aparencia: {} });
const j = s.jogadores.get('a');
const vazios = () => j.prog.mochila.filter((x) => x == null).length;
const antes = vazios();
// drop: a primeira de cada peça vai para o álbum; a repetida para a mochila
const ganhos = [];
const por = (it) => ganhos.push(it);
s.loreSorteada = () => ({ k: 'lore_shino' });
s.loreDrop(j, por);
assert.deepEqual(j.prog.loreAlbum, ['shino', 'p_shino_baixo', 'shino__pe', 'p_base_f_cima', 'p_shino_acessorio'], 'a roupa inteira traz a parte de baixo e o calçado dela (e o uniforme as peças separadas, LORE.trocaAlbum)');
assert.equal(ganhos.length, 0, 'a primeira não vai para a mochila');
s.loreDrop(j, por);
assert.equal(ganhos[0]?.k, 'lore_shino', 'repetida vai para a mochila');
assert.equal(vazios(), antes);
delete s.loreSorteada;
// registrar uma repetida (comprada ou trocada) de quem ainda não tem
j.prog.mochila[0] = { k: 'lore_p_e_pe' };
s.item('a', { acao: 'usar', i: 0 });
assert.ok(j.prog.loreAlbum.includes('p_e_pe'));
assert.equal(j.prog.mochila[0], null, 'a peça registrada sai da mochila');
j.prog.mochila[0] = { k: 'lore_p_e_pe' };
s.item('a', { acao: 'lore_registrar', i: 0 });
assert.equal(j.prog.mochila[0]?.k, 'lore_p_e_pe', 'já tem: fica na mochila para vender');
// escolher no álbum
s.item('a', { acao: 'lore_usar', lugar: 'peito', id: 'shino' });
s.item('a', { acao: 'lore_usar', lugar: 'pe', id: 'p_e_pe' });
assert.equal(j.aparencia.lore, 'shino+p_e_pe', 'a aparência leva o que foi escolhido');
s.item('a', { acao: 'lore_usar', lugar: 'peito', id: 'vivi' });
assert.equal(j.prog.lore.peito, 'shino', 'peça fora do álbum não veste');
s.item('a', { acao: 'lore_usar', lugar: 'baixo', id: 'shino' });
assert.equal(j.prog.lore.baixo, undefined, 'peça de outro lugar não veste');
j.prog.loreAlbum.push('moletom');
s.item('a', { acao: 'lore_usar', lugar: 'peito', id: 'moletom' });
assert.equal(j.prog.lore.peito, 'shino', 'peça de rapaz não veste na moça');
// a aparência mandada pelo app não escolhe Lore
s.mudarAparencia('a', { lore: 'vivi' });
assert.equal(j.aparencia.lore, 'shino+p_e_pe');
// troca de corpo: a peça da moça some do corpo do rapaz, volta na moça
s.mudarVisual('a', 'cabelo_m');
assert.equal(j.aparencia.lore, 'p_e_pe');
s.mudarVisual('a', 'ruiva');
assert.equal(j.aparencia.lore, 'shino+p_e_pe');
s.item('a', { acao: 'lore_usar', lugar: 'peito', id: null });
assert.equal(j.aparencia.lore, 'p_e_pe');
// gravar e ler de novo
const p2 = progressoValido(JSON.parse(JSON.stringify({ ...j.prog, loreAlbum: [...j.prog.loreAlbum, 'nada', 'shino'], lore: { ...j.prog.lore, peito: 'vivi' } })));
assert.deepEqual(p2.loreAlbum, ['shino', 'p_shino_baixo', 'shino__pe', 'p_base_f_cima', 'p_shino_acessorio', 'p_e_pe', 'moletom', 'p_moletom_baixo', 'moletom__pe']);
assert.equal(p2.lore.pe, 'p_e_pe');
assert.equal(p2.lore.peito, undefined, 'fora do álbum não fica escolhida');
assert.equal(aparenciaValida({ lore: 'shino+nada' }).lore, null);
// roupa em partes (André 2026-12-17): combina a parte de cima de uma com a de baixo de outra
assert.equal(aparenciaValida({ lore: 'vivi+gotico__baixo+vivi__pe' }).lore, 'vivi+gotico__baixo+vivi__pe');
s.item('a', { acao: 'lore_usar', lugar: 'baixo', id: 'p_shino_baixo' });
assert.equal(j.prog.lore.baixo, 'p_shino_baixo');
// quem já vestia a roupa inteira continua com ela toda (uma vez só) e quem já tinha a roupa ganha as partes
const p3 = progressoValido({ loreAlbum: ['vivi'], lore: { peito: 'vivi' } });
assert.deepEqual(p3.lore, { peito: 'vivi', baixo: 'vivi__baixo', pe: 'vivi__pe' });
assert.equal(progressoValido({ ...p3, lore: { peito: 'vivi' } }).lore.baixo, undefined, 'depois escolhe à vontade');
for (let k = 0; k < 300; k++) assert.ok(!s.loreSorteada(j).k.includes('__'), 'a parte não cai sozinha');
// número do conjunto (André 2026-12-17): fixo; peça nova entra no fim da lista com número novo
assert.deepEqual([LORE.numero.sombrio, LORE.numero.p_d_escuro_pe, LORE.numero.p_base_f_cima, LORE.numero.campones, LORE.numero.p_campones_pe, LORE.numero.colete__pe, LORE.numero.lolita_rosa, LORE.numero.preto_longo__pe, LORE.numero.moletom_azul, LORE.numero.camisa_azul__pe, LORE.numero.monge, LORE.numero.la_creme, LORE.numero.nobre__pe, LORE.numero.moletom_cinza__pe, LORE.numero.lutadora, LORE.numero.samurai_branca__pe], [13, 13, 20, 27, 27, 37, 38, 45, 46, 53, 54, 56, 55, 60, 61, 63]);
assert.equal(LORE.pecas.moletom_rosa__baixo[0], 'Short · Moletom rosa'); // LORE.tipoBaixo
// sorteio: só do corpo de agora
for (let k = 0; k < 500; k++) assert.ok(loreServe(s.loreSorteada(j).k.slice(5), 'ruiva'));
j.visual = 'cabelo_m';
for (let k = 0; k < 500; k++) assert.ok(loreServe(s.loreSorteada(j).k.slice(5), 'cabelo_m'));
j.visual = 'ruiva';
// repetida: preço de NPC = peça Comum, uma por lugar da mochila, vai ao leilão pelo preço que quiser
for (const id of Object.keys(LORE.pecas)) { assert.equal(ITENS['lore_' + id].venda, VENDA_EQUIP[0]); assert.equal(ITENS['lore_' + id].pilha, 1); }
const L = new Leilao();
const r = L.anunciar('c1', 'Moca', { k: 'lore_p_e_pe' }, 5000, 24);
assert.equal(typeof r, 'object', 'repetida vai ao leilão: ' + r);
assert.deepEqual(LORE.drop, { monstro: 0.01, dungeon: 0.2, boss: 0.3 });
// André 2026-12-18: o Uniforme escolar inteiro saiu do álbum e do drop; quem tinha fica com as peças separadas e veste elas
{
  assert.ok(LORE.foraDoAlbum.includes('shino'));
  const t = new Simulacao(MAPA_CLAREIRA);
  t.adicionarJogador('b', 'Moca', 'ruiva', { aparencia: {} });
  const jb = t.jogadores.get('b');
  for (let k = 0; k < 500; k++) assert.notEqual(t.loreSorteada(jb).k, 'lore_shino', 'não cai mais');
  const pv = progressoValido({ ...jb.prog, loreAlbum: ['shino'], lore: { peito: 'shino', baixo: 'p_shino_baixo' }, lorePartes: true });
  for (const id of ['shino', 'p_base_f_cima', 'p_shino_baixo', 'p_shino_acessorio', 'shino__pe']) assert.ok(pv.loreAlbum.includes(id), id);
  assert.deepEqual(pv.lore, { baixo: 'p_shino_baixo', peito: 'p_base_f_cima', acessorio: 'p_shino_acessorio' });
  console.log('ok o uniforme escolar inteiro vira as peças separadas');
}

console.log('ok álbum de Lore');
process.exit(0);
