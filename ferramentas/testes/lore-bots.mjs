// Lore dos bots (André 2026-12-19): todo bot sorteia uma roupa de Lore uma vez, do corpo dele, igual ao jogador;
// fica salva no prog e vai na aparência que os outros veem. Vale para qualquer bot (sem separar por tipo).
import assert from 'node:assert/strict';
import { Simulacao, MAPA_CLAREIRA, LORE, loreServe } from '../../shared/index.js';
import './_relogio-fixo.mjs';

const s = new Simulacao(MAPA_CLAREIRA);
const corpos = ['ruiva', 'cabelo_m'];
for (let i = 0; i < 40; i++) {
  const v = corpos[i % 2];
  s.adicionarJogador('b' + i, 'Bot' + i, v, { aparencia: {} });
  s.jogadores.get('b' + i).bot = true;
}
s.passo(0.05);
const f = s.foto();
const vistas = new Set();
for (const o of f.jogadores) {
  const j = s.jogadores.get(o.id);
  assert.ok(j.prog.lore.peito, 'todo bot veste uma peça de peito');
  assert.ok(loreServe(j.prog.lore.peito, j.visual), 'peça do corpo dele');
  for (const [l, id] of Object.entries(j.prog.lore)) { assert.equal(LORE.pecas[id][1], l); assert.ok(j.prog.loreAlbum.includes(id)); }
  assert.ok(o.aparencia?.lore?.includes(j.prog.lore.peito), 'os outros veem a Lore');
  vistas.add(j.prog.lore.peito);
  const pt = LORE.partes[j.prog.lore.peito]; // sempre conjunto (André 2026-12-21)
  for (const l of ['baixo', 'pe']) assert.equal(j.prog.lore[l], pt ? pt[l] : undefined, 'conjunto: ' + j.prog.lore.peito + ' ' + l);
}
assert.ok(vistas.size > 5, 'variedade: ' + vistas.size);
// não muda a cada foto (fica a mesma)
const antes = JSON.stringify(s.jogadores.get('b0').prog.lore); s.passo(0.05);
assert.equal(JSON.stringify(s.jogadores.get('b0').prog.lore), antes);
// bot antigo com mistura volta ao conjunto
{ const j = s.jogadores.get('b1'); const pt = LORE.partes[j.prog.lore.peito];
  if (pt) { j.prog.lore.baixo = 'p_patrulheiro_baixo'; j.loreBot = false; s.passo(0.05); assert.equal(j.prog.lore.baixo, pt.baixo); } }
// jogador de verdade não ganha Lore sozinho
s.adicionarJogador('h', 'Heroi', 'ruiva', { aparencia: {} }); s.passo(0.05);
assert.ok(!Object.keys(s.jogadores.get('h').prog.lore || {}).length);
console.log('lore-bots ok, variedade', vistas.size);
