// Na dungeon não entra planador, carrinho nem montaria; com pack nas costas não tem planador nem montaria, mas o carrinho
// pode (André 2026-12-26). O servidor é quem decide (shared/transporte.js motivoSemMontaria); o app faz a mesma conta
// (godot-prototipo/andar.gd motivo_sem_montaria, conferida em planador.gd).
// Uso: node ferramentas/testes/sem-montaria-dungeon.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, DUNGEONS, PLANADOR, ORCAMENTO, PACKS } from '../../shared/index.js';
import { carrinhoNovo, packValido } from '../../shared/transporte.js';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
console.warn = () => {};
function novo() {
  const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
  const j = s.adicionarJogador('J', 'Herói', undefined, { conta: 77 }); j.criando = false; j.ciente = true; j.prog.nivel = 100; j.prog.cavalo = 1;
  const evs = [], ev0 = s.evento.bind(s); s.evento = (e) => { evs.push(e); return ev0(e); };
  const avisou = (t) => evs.some((e) => e.t === 'aviso' && e.para === 'J' && e.texto.includes(t));
  return { s, j, evs, avisou };
}
const pack = () => packValido({ k: Object.keys(PACKS)[0], ox: 0, oz: 0, mo: 'x', ra: 'chama' });
// tenta planar bem alto: só passa quem está planando de verdade (a pé a altura é recusada)
function plana(s, j) {
  const c = PLANADOR.correntes[0], x = c.x + 30, z = c.z, y = s.terreno.altura(x, z, 200) + ORCAMENTO.altura + 12;
  Object.assign(j, { x, z, y: y + 0.1 }); j.cliente = null; j.orcT = null; s.tempo += 1;
  return !!s.posicaoCliente('J', { x, y, z, ry: 0, pl: 1 });
}

// 1) em toda dungeon: entra montado ou dirigindo e chega a pé; lá dentro nada disso liga
for (const def of DUNGEONS.filter((d) => d.corrida)) {
  const { s, j, evs, avisou } = novo();
  j.prog.carrinho = carrinhoNovo(); j.prog.carrinho.packs = [pack()]; j.veiculo = 'carrinho';
  const px = j.x, pz = j.z, C = s.abrirCorrida(j, def);
  s.entrarNaDungeon(C, j);
  const c = j.prog.carrinho;
  ok(s.naDungeon(j) && !j.veiculo && c.chao && Math.hypot(c.chao.x - px, c.chao.z - pz) < 0.1 && c.packs.length === 1, `${def.id}: entrou dirigindo, o carrinho ficou lá fora com o pack`);
  const iD = evs.findIndex((e) => e.t === 'veiculo' && e.acao === 'desceu'), iV = evs.findIndex((e) => e.t === 'vila' && e.fase === 'chegou');
  ok(iD >= 0 && iD < iV, `${def.id}: o app desce do carrinho antes de aparecer lá dentro`);
  s.montar('J'); ok(!j.montado && avisou('Na dungeon'), `${def.id}: não monta e diz por quê`);
  const y = j.y; ok(!s.posicaoCliente('J', { x: j.x, y: y + ORCAMENTO.altura + 2, z: j.z, ry: 0, pl: 1 }) && j.planoT == null, `${def.id}: não plana`);
  Object.assign(c.chao, { x: j.x, z: j.z }); // parado bem em cima, no mundo de fora
  s.veiculo('J', { acao: 'subir', k: 'carrinho' }); ok(!j.veiculo, `${def.id}: não sobe no carrinho`);
  c.chao = null; c.packs = []; j.prog.mochila[0] = { k: 'carrinho', n: 1 };
  s.veiculo('J', { acao: 'colocar', k: 'carrinho' }); ok(!c.chao, `${def.id}: não põe o carrinho no chão`);
  s.sairDaDungeon(j, def); s.montar('J'); ok(j.montado, `${def.id}: saiu, monta de novo`);
}
// 2) entrou montado: chega a pé
{ const { s, j } = novo(), def = DUNGEONS.find((d) => d.corrida); j.montado = 'lobo'; s.entrarNaDungeon(s.abrirCorrida(j, def), j); ok(!j.montado, 'entrou montado: chega a pé'); }
// 3) pack nas costas: sem montaria e sem planador; o carrinho pode
{
  const { s, j, avisou } = novo();
  ok(plana(s, j), 'sem pack: plana');
  s.packsChao = [{ ...pack(), g: 'g1', x: j.x, z: j.z }];
  s.pack('J', { acao: 'pegar', g: 'g1' }); ok(!j.prog.pack && avisou('Pouse primeiro'), 'planando não pega pack');
  s.tempo += 1; s.pack('J', { acao: 'pegar', g: 'g1' }); ok(j.prog.pack, 'pousou: pega');
  ok(!plana(s, j), 'com pack nas costas: não plana');
  s.montar('J'); ok(!j.montado && avisou('Com pack nas costas'), 'com pack nas costas: não monta e diz por quê');
  j.prog.carrinho = carrinhoNovo(); j.prog.carrinho.chao = { x: j.x, z: j.z, ry: 0 };
  s.veiculo('J', { acao: 'subir', k: 'carrinho' }); ok(j.veiculo === 'carrinho', 'com pack nas costas: o carrinho pode');
}
