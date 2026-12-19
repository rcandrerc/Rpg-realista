// Vagas por prédio (André 2026-12-19: "3 vagas por estabelecimento... vai ficar muito prédio"): produção 8, celeiro 6,
// armazém 4, taverna 3 (cada cozinheiro a mais +3 de diversão), os que só abrem 1
import assert from 'node:assert/strict';
import { CIDADE } from '../../shared/index.js';
import { efeitosPredios } from '../../shared/cidade.js';
const v = (t) => CIDADE.predios[t].vagas;
for (const t of ['lenhador', 'pedreira', 'pescador']) assert.equal(v(t), 8, t);
assert.equal(v('celeiro'), 6); assert.equal(v('armazem'), 4); assert.equal(v('taverna'), 3);
for (const t of ['ferraria', 'venda', 'capela', 'totem']) assert.equal(v(t), 1, t);
// a taverna: 1 cozinheiro = 8, 2 = 11, 3 = 14 (só a taverna com vaga na cidade; comida e lenha de sobra)
const ale = (q) => {
  const C = { mor: 40, abrigo0: 40, arm: { peixe: 999, grao: 999, carne: 999, lenha: 999 }, pr: [{ t: 'taverna', x: 0, z: 0, ...(q != null ? { q } : {}) }] };
  return efeitosPredios(C).alegria;
};
assert.equal(ale(0), 0); assert.equal(ale(1), 8); assert.equal(ale(2), 11); assert.equal(ale(), 14);
console.log('ok: vagas novas por prédio + cozinheiros da taverna');
