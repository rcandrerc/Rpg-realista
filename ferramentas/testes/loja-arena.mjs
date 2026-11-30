// Loja da Arena nova (André 2026-11-30): Poção de XP (1/dia, soma o tempo), vigor e moral (2/dia), Runa e Selo Raros,
// Tecido, Pergaminho de proteção do reforço e os Tomos do dia (sorteio igual para todos). shared/arena.js e LOJA_PVP.
// Uso: node ferramentas/testes/loja-arena.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { LOJA_PVP, LOJA_PVP_REGRAS, ITENS } from '../../shared/dados.js';
import { tomosDoDia, diaLojaPvp } from '../../shared/arena.js';
import { contar, progressoValido, reforcar, vigorAgora, vigorMax } from '../../shared/progresso.js';
import { relogio } from './_relogio-fixo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('a', 'Yukmei', 'ruiva', { conta: 1 });
s.passo(0.05);
const p = a.prog, compra = (id) => s.arenaPvp('a', { acao: 'comprar', id });
const ultimoAviso = () => s.eventos.filter((e) => e.t === 'aviso' && e.para === 'a').pop()?.texto || '';

// Tomos do dia: o mesmo sorteio no mesmo dia, outro no dia seguinte, VI a X, skills diferentes
const T = tomosDoDia('2026-11-30');
ok(T.length === LOJA_PVP_REGRAS.tomos && JSON.stringify(T) === JSON.stringify(tomosDoDia('2026-11-30')), `${T.length} Tomos do dia, iguais para todos`);
ok(T.every((o) => o.nv >= 6 && o.nv <= 10 && o.preco === LOJA_PVP_REGRAS.porNivel * o.nv) && new Set(T.map((o) => o.h)).size === T.length, 'Tomos VI a X, skills sem repetir, preço por nível');
ok(JSON.stringify(T) !== JSON.stringify(tomosDoDia('2026-12-01')), 'no outro dia o sorteio muda');

// Poção de XP: 1 por dia, guarda para usar depois
p.pvp = { pts: 5000, v: 0, d: 0, e: 0, k: 0, m: 0 };
compra('xp2'); compra('xp2');
ok(contar(p.mochila, 'pocao_xp') === 1 && p.pvp.pts === 4700 && /Limite/.test(ultimoAviso()), 'Poção de XP: só 1 por dia');
relogio.andar(24 * 3600e3); compra('xp2');
ok(contar(p.mochila, 'pocao_xp') === 2, 'no dia seguinte compra de novo e acumula');
ok(progressoValido(JSON.parse(JSON.stringify(p))).pvp?.hj?.c?.xp2 === 1, 'o limite do dia fica gravado na conta');
// usar as duas de uma vez soma 2 h; XP em dobro
const usar = (k) => s.item('a', { acao: 'usar', i: p.mochila.findIndex((o) => o?.k === k) });
usar('pocao_xp'); usar('pocao_xp');
ok(contar(p.mochila, 'pocao_xp') === 0 && Math.abs(p.xp2.ate - Date.now() - 2 * 3600e3) < 2000, `duas Poções de XP seguidas: 2 h (${ultimoAviso()})`);
const xp0 = p.xp; s.ganharXP(a, 10); ok(p.xp - xp0 === 20 || p.nivel > 1, 'XP em dobro');
ok(s.bfJogador(a).some((b) => b[0] === 'xp2'), 'ícone do buff perto da vida');
ok(progressoValido(JSON.parse(JSON.stringify(p))).xp2?.ate === p.xp2.ate, 'o buff fica gravado');

// vigor: 2 por dia, recupera metade
compra('vigor'); compra('vigor'); compra('vigor');
ok(contar(p.mochila, 'pocao_vigor') === 2, 'Poção de vigor: 2 por dia');
p.vigor = { v: 0, t: Date.now(), m: vigorMax(p) };
usar('pocao_vigor');
ok(Math.abs(vigorAgora(p.vigor) - vigorMax(p) * 0.5) < 1, `Poção de vigor: +50% (${ultimoAviso()})`);
// moral: 2 por dia; usar na mochila só avisa
compra('moral'); compra('moral'); compra('moral');
ok(contar(p.mochila, 'pocao_moral') === 2, 'Poção de moral: 2 por dia');
usar('pocao_moral'); ok(contar(p.mochila, 'pocao_moral') === 2 && /recruta/.test(ultimoAviso()), 'na mochila manda dar a um recruta');
p.cla = p.cla || { nome: 'Teste', m: [], log: [] };
p.cla.m.push({ id: 'rx', nome: 'Teste', fn: { k: 'grind' }, mo: 40, mt: Date.now() });
s.pocaoMoralRecruta(a, 'rx');
ok(contar(p.mochila, 'pocao_moral') === 1 && Math.round(p.cla.m.at(-1).mo) === 40 + ITENS.pocao_moral.moral, `recruta tomou: ${ultimoAviso()}`);
p.cla.m.pop();

// Raros, Tecido, proteção (sem limite)
compra('runa_rara'); compra('selo_raro'); compra('tecido10'); compra('protecao'); compra('protecao');
ok(contar(p.mochila, 'runa_rara') === 1 && contar(p.mochila, 'selo_raro') === 1 && contar(p.mochila, 'tecido') >= 10 && contar(p.mochila, 'protecao_reforco') === 2, 'Runa, Selo Raros, Tecido e Pergaminhos');
// Tomo do dia
const td = tomosDoDia(diaLojaPvp())[0];
compra(td.id); compra(td.id);
ok(p.mochila.filter((o) => o?.k === 'tomo' && o.h === td.h && o.nv === td.nv).length === 1, 'Tomo do dia: 1 de cada por dia');
compra('tomo_inventado_9'); ok(!p.mochila.some((o) => o?.k === 'tomo' && o.h === 'inventado'), 'Tomo fora do sorteio não compra');

// Pergaminho de proteção no reforço
const peca = { k: 'espada', r: 1, e: 7 }; p.ouro = 1e6; p.atr = { ...p.atr, for: 999, int: 999 };
let r = reforcar(p, peca, 0.999, false, true);
ok(!r.ok && r.salvo && peca.e === 7 && contar(p.mochila, 'protecao_reforco') === 1, 'falhou com proteção: continua +7 e gasta 1');
r = reforcar(p, peca, 0.999, false, false);
ok(!r.ok && !r.salvo && peca.e === 6, 'sem marcar: volta para +6');
peca.e = 5; r = reforcar(p, peca, 0.999, false, true);
ok(!r.ok && !r.salvo && peca.e === 5 && contar(p.mochila, 'protecao_reforco') === 1, 'no +5 a falha não perde: não gasta o pergaminho');
// o que já existia continua
ok(LOJA_PVP.some((o) => o.id === 'pocao5') && LOJA_PVP.some((o) => o.id === 'tit_lenda'), 'poções e títulos de antes seguem na loja');
