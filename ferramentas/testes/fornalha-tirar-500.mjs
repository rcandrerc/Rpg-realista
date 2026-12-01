// Fornalha guarda até 500 (André 2026-11-30, #1065), mas a pilha da barra é 50: tirar 120 barras dava 1 (o resto sumia).
// Agora sai em pilhas de 50; com a mochila cheia, o que não cabe fica na fornalha.
// Uso: node ferramentas/testes/fornalha-tirar-500.mjs
import { Simulacao, MAPA_CLAREIRA, ESTACOES_PUBLICAS } from '../../shared/index.js';
import { guardar, contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false;
const f = ESTACOES_PUBLICAS.find((o) => o.id === 'pub_fornalha');
a.x = f.x - 1.4; a.z = f.z + 0.5;
s.forno('A', { acao: 'abrir', p: f.id }); s.eventos = [];
const F = () => a.prog.fornosPub[f.id];
const M = { fill: (v) => a.prog.mochila.fill(v), get length() { return a.prog.mochila.length; } };

// guardar com pilha acima da do item
const m1 = Array(10).fill(null);
ok(guardar(m1, { k: 'barra_ferro', n: 120 }) && contar(m1, 'barra_ferro') === 120 && m1.filter(Boolean).every((o) => o.n <= 50), 'guardar 120 barras: 3 pilhas (50, 50, 20)');
const m2 = Array(2).fill(null);
ok(!guardar(m2, { k: 'barra_ferro', n: 120 }) && m2.every((o) => !o), 'guardar 120 em 2 lugares: não guarda nada (tudo ou nada)');

// tirar 137 barras da saída
M.fill(null); F().sai = { k: 'barra_ferro', n: 137 };
s.forno('A', { acao: 'tirar', p: f.id, lugar: 'sai' }); s.eventos = [];
ok(contar(a.prog.mochila, 'barra_ferro') === 137 && !F().sai, 'tirar 137 barras da fornalha: 137 na mochila');

// mochila quase cheia: só 2 lugares livres
M.fill(null); for (let i = 2; i < M.length; i++) a.prog.mochila[i] = { k: 'pedra', n: 1 };
F().sai = { k: 'barra_ferro', n: 130 };
s.forno('A', { acao: 'tirar', p: f.id, lugar: 'sai' });
const av = s.eventos.filter((x) => x.t === 'aviso').map((x) => x.texto).join(' | '); s.eventos = [];
ok(contar(a.prog.mochila, 'barra_ferro') === 100 && F().sai?.n === 30, `mochila com 2 lugares: 100 saem, 30 ficam na fornalha (${av})`);

// seletor de quantidade (André 2026-12-01): tirar com n tira só essa quantidade (50, 200...), em pilhas de 50
M.fill(null); F().sai = { k: 'barra_ferro', n: 300 };
s.forno('A', { acao: 'tirar', p: f.id, lugar: 'sai', n: 200 }); s.eventos = [];
ok(contar(a.prog.mochila, 'barra_ferro') === 200 && F().sai?.n === 100, 'tirar n=200 de 300: 200 na mochila, 100 ficam');
s.forno('A', { acao: 'tirar', p: f.id, lugar: 'sai', n: 999 }); s.eventos = [];
ok(contar(a.prog.mochila, 'barra_ferro') === 300 && !F().sai, 'tirar n maior que o que tem: leva o que tem');
