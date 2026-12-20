// A janelinha de cada construção (André 2026-12-19): no prédio de emprego, a produção por hora que ele está dando
// (producaoPredios, desenho ph); na casa, quantos moram, a Satisfação e onde trabalham (casasPredios, desenho ca).
// Uso: node ferramentas/testes/cidade-janelinha.mjs
import { CIDADE } from '../../shared/index.js';
import { lerCidade, empregosCidade, rendaHora, producaoPredios, casasPredios } from '../../shared/cidade.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const P = (t, i) => ({ t, lx: -30 + i * 9, lz: 20, r: 0 });
const cheio = { peixe: 100, grao: 100, carne: 100, lenha: 100 };
const C = lerCidade({ mor: 26, abrigo0: 5, ale: 70, arm: { ...cheio }, pr: ['casa', 'casa_grande', 'lenhador', 'pescador', 'pedreira', 'taverna', 'armazem', 'casa', 'capela'].map(P) });
const Em = rendaHora(C, 'pvp').Em, ph = producaoPredios(C, 'pvp'), R = rendaHora(C, 'pvp'), soma = (k) => Object.values(ph).flat().filter((o) => o[0] === k).reduce((s, o) => s + o[1], 0);
// a produção por hora: soma dos prédios = a do painel (o lenhador mostra lenha + madeira juntas)
ok(Math.abs(soma('madeira') - (R.lenha + R.madeira)) < 0.15, `lenhador ${soma('madeira')} = lenha + madeira ${(R.lenha + R.madeira).toFixed(2)}`);
ok(Math.abs(soma('comida') - R.comida) < 0.15, `pescador ${soma('comida')} = comida ${R.comida.toFixed(2)}`);
ok(Math.abs(soma('pedra') - R.pedra) < 0.15 && Math.abs(soma('metal') - R.metal) < 0.15, `pedreira pedra ${soma('pedra')} metal ${soma('metal')}`);
ok(ph[5]?.[0]?.[0] === 'diversao' && (Em.n[5] ? ph[5][0][1] > 0 : ph[5][0][1] === 0), `taverna dá diversão: ${JSON.stringify(ph[5])}`);
ok(ph[6]?.[0]?.[0] === 'obras', `armazém dá velocidade de obra: ${JSON.stringify(ph[6])}`);
ok(!ph[0] && !ph[1], 'casa não tem produção');
// as casas: cada uma com quem mora, ninguém em duas, o resto na Casa do Governador
const ca = casasPredios(C, R.Em), cs = Object.values(ca.c);
ok(Object.keys(ca.c).join() === '0,1,7', `só casas: ${Object.keys(ca.c)}`);
ok(cs.every((c) => c[0] <= c[1] && c[0] === Object.values(c[2]).reduce((s, n) => s + n, 0) + c[3] + c[4]), `cada morador tem um lugar: ${JSON.stringify(ca.c)}`);
const moram = cs.reduce((s, c) => s + c[0], 0);
ok(moram === Math.min(C.mor, 16), `casas cheias na ordem: ${moram} moram nas casas`);
ok(ca.sat === 70, 'Satisfação vai junto');
// todos os trabalhadores da cidade em um prédio que existe; os empregos das casas não passam dos do prédio
const porTipo = {};
for (const c of cs) for (const [t, n] of Object.entries(c[2])) porTipo[t] = (porTipo[t] || 0) + n;
ok(Object.entries(porTipo).every(([t, n]) => n <= (Em.tipo[t] || 0)), `empregos das casas cabem nos prédios: ${JSON.stringify(porTipo)} de ${JSON.stringify(Em.tipo)}`);
// casa em obra (nova) não tem morador; casa mudando de lugar segue com o povo
const C2 = lerCidade({ mor: 10, arm: { ...cheio }, pr: [{ ...P('casa', 0), obra: 2 }, { ...P('casa', 1), obra: 1, mv: 1 }] });
const c2 = casasPredios(C2).c;
ok(c2[0][0] === 0 && c2[1][0] === 4, `obra nova vazia, casa mudando segue cheia: ${JSON.stringify(c2)}`);
void CIDADE;
