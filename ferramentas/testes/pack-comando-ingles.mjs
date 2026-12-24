// Comandos de pack pelo chat do time em inglês (André 2026-12-24: "esses comandos funcionam em inglês também?"): as mesmas
// palavras de PACK_BOT.palavras, na mesma ordem que shared/amiga.js packAmiga confere. O português continua valendo.
import assert from 'node:assert/strict';
import { PACK_BOT } from '../../shared/dados.js';

const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const tipo = (texto) => {
  const t = ' ' + norm(texto) + ' ', tem = (k) => PACK_BOT.palavras[k].some((w) => t.includes(' ' + norm(w) + ' '));
  if (tem('fazer') && !tem('carrinho') && !tem('navio')) return 'fazer';
  for (const k of ['largar', 'dar', 'carrinho', 'navio', 'entregar']) if (tem(k)) return k;
  return 'pegar';
};
const casos = {
  'me dá o pack': 'dar', 'passa o pack': 'dar', 'larga o pack': 'largar', 'põe o pack no carrinho': 'carrinho', 'pega o pack': 'pegar',
  'give me the pack': 'dar', 'Give me the pack!': 'dar', 'hand me the pack': 'dar', 'pass the pack': 'dar', 'bring me the pack': 'dar',
  'drop the pack': 'largar', 'put the pack down': 'largar', 'put the pack in the cart': 'carrinho', 'load the pack on the ship': 'navio',
  'deliver the pack': 'entregar', 'sell the pack': 'entregar', 'make a pack': 'fazer', 'pick up the pack': 'pegar', 'carry the pack': 'pegar',
};
for (const [frase, esperado] of Object.entries(casos)) assert.equal(tipo(frase), esperado, `"${frase}"`);
console.log(`pack-comando-ingles: ${Object.keys(casos).length} frases ok`);
