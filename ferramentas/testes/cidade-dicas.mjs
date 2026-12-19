// Dicas dos conselheiros (André 2026-12-19: "Quero sim, pode fazer"): uma por vez, indireta, sobre a parte da Satisfação
// mais longe do máximo; o Mestre de obras avisa quando não tem casa para gente nova. Uso: node ferramentas/testes/cidade-dicas.mjs
import { CIDADE } from '../../shared/index.js';
import { dicaCidade, lerCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const D = CIDADE.dicas;
const casas = (n) => Array.from({ length: n }, (_, i) => ({ t: 'casa', lx: 10 + i * 8, lz: 20 }));
const cid = (o) => Object.assign(lerCidade({ mor: 10, pr: casas(6), arm: { peixe: 50, grao: 50, carne: 50, lenha: 50 } }), o);
// tudo bem: sem dica
ok(dicaCidade(cid({ sp: [30, 20, 20, 30], alvo: 100, ale: 100, mor: 10 }), 2) === '', 'Satisfação cheia: sem dica');
// a diversão é a parte mais fraca
ok(dicaCidade(cid({ sp: [30, 20, 20, 5], alvo: 75, ale: 75 }), 2).endsWith(D.diversao), 'diversão mais fraca -> dica de diversão');
// emprego
ok(dicaCidade(cid({ sp: [30, 20, 0, 25], alvo: 75, ale: 75 }), 2).endsWith(D.emprego), 'emprego mais fraco -> gente à toa');
// comida: variedade (só peixe)
ok(dicaCidade(cid({ sp: [20, 20, 20, 25], alvo: 85, ale: 85, arm: { peixe: 200, lenha: 50 } }), 2).endsWith(D.variar), 'só peixe -> enjoou da mesma coisa');
// comida: pouca guardada
ok(dicaCidade(cid({ sp: [20, 20, 20, 25], alvo: 85, ale: 85, arm: { peixe: 1, grao: 1, carne: 1, lenha: 50 } }), 2).endsWith(D.guardar), 'pouca comida -> medo de faltar');
// frio
ok(dicaCidade(cid({ sp: [30, 15, 20, 25], alvo: 90, ale: 90 }), 2).endsWith(D.frio), 'sem lenha -> frio');
// casa cheia e Satisfação boa: o Mestre de obras (Aldeia) ou o Intendente (Acampamento)
const cheia = lerCidade({ mor: 5, pr: [], arm: { peixe: 50 } }); Object.assign(cheia, { sp: [30, 20, 20, 30], alvo: 100, ale: 100 });
ok(dicaCidade(cheia, 2) === `Mestre de obras: ${D.casa}`, `casas cheias na Aldeia: ${dicaCidade(cheia, 2)}`);
ok(dicaCidade(cheia, 1) === `Intendente: ${D.casa}`, 'casas cheias no Acampamento: o Intendente avisa');
// as frases vão para o app
ok(typeof D.casa === 'string' && D.minimo > 0, 'CIDADE.dicas existe');
