// Fazendeiro igual para o jogador e para o recruta (André 2026-12-26: "o mesmo esquema": títulos e vigor caindo aos poucos).
// Antes a ordem Fazenda gastava o vigor cheio, não dava pontos nem colheita extra, e o título da colheita não valia nem para
// o jogador. Uso: node ferramentas/testes/fazendeiro.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, PLANTAS, HORTA, VIGOR } from '../../shared/index.js';
import { vigorHorta, colheitaHorta, profPontos, profNivel, progressoValido } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const perto = (a, b) => Math.abs(a - b) < 0.01;
const prog = (nv, uso = '') => { const p = progressoValido(null); p.prof.faz = profPontos(nv); if (uso) p.tit = { tem: [uso], uso }; return p; };

// o vigor cai aos poucos, rank a rank
const custos = [1, 5, 10, 15, 20].map((nv) => Math.round(vigorHorta(prog(nv)) * 100) / 100);
ok(JSON.stringify(custos) === '[1,0.92,0.84,0.72,0.6]', `vigor por trabalho no Nv 1, 5, 10, 15 e 20: ${custos}`);
// a colheita: chance de +1 do rank e do título (sorteio preso, sem acaso)
const P = PLANTAS.tomate, acaso = Math.random;
const colhe = (p, sorte) => { let i = 0; Math.random = () => (i++ ? sorte : 0); const n = colheitaHorta(p, P); Math.random = acaso; return n; };
ok(colhe(prog(1), 0) === P.y[0], 'Nv 1: sem chance de +1');
ok(colhe(prog(20), 0.19) === P.y[0] + 1 && colhe(prog(20), 0.21) === P.y[0], 'Nv 20: 20% de chance de +1');
ok(colhe(prog(20, 'faz20'), 0.29) === P.y[0] + 1 && colhe(prog(20, 'faz20'), 0.31) === P.y[0], 'com o título Mestre da Colheita: 30%');
ok(colhe(prog(20, 'pes20'), 0.21) === P.y[0], 'título de outra profissão não conta na horta');

// o recruta de verdade cuidando dos canteiros
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const g = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); g.criando = false;
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const x = s.amigosIa.find((o) => o.amiga), a = x.amiga, bau = { itens: Array(60).fill(null) };
s.bauDoCla = () => bau; s.mexeuBau = () => {}; s.avisarLote = () => {}; s.sementeFazenda = () => '';
const L = { def: { id: 'teste' }, horta: { '0,0': { c: '', g: 0, w: 0, u: Date.now() } } };
const cuida = () => { a.prog.vigor = { v: 50, t: Date.now(), m: VIGOR.max }; s.cuidarCanteiroCla(x, a, L, '0,0', 'tomate', {}, Date.now()); return 50 - a.prog.vigor.v; };
const madura = () => Object.assign(L.horta['0,0'], { g: P.G, u: Date.now(), w: Date.now() });
a.prog.prof.faz = 0;
ok(perto(cuida(), HORTA.vigor) && a.prog.prof.faz === 1, `recruta Nv 1 planta: 1 de vigor e 1 ponto (${a.prog.prof.faz})`);
madura(); cuida();
ok(a.prog.prof.faz === 2 + P.semente / 2, `recruta colhe: soma os pontos da planta, como o jogador (${a.prog.prof.faz})`);
a.prog.prof.faz = profPontos(10) - 1; a.prog.tit = { tem: [], uso: '' };
cuida();
ok(profNivel(a.prog.prof.faz) === 10 && a.prog.tit.tem.includes('faz10'), 'recruta chega ao Nv 10 e ganha o título Fazendeiro Experiente');
a.ia.funcao = { k: 'fazenda', s: 'tomate' }; x.tituloAmiga(a);
ok(a.prog.tit.uso === 'faz10', 'na ordem Fazenda ele usa o título de Fazendeiro');
a.prog.prof.faz = profPontos(20); madura();
ok(perto(cuida(), 0.6), 'recruta Nv 20 gasta 40% menos vigor');
