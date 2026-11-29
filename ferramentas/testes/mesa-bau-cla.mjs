// Mesas do clã usam o Baú do Clã como mochila (André 2026-11-29); baús particulares não entram.
// Uso: node ferramentas/testes/mesa-bau-cla.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const ev = (s) => { const e = s.eventos; s.eventos = []; return e; };
const avisos = (e) => e.filter((x) => x.t === 'aviso').map((x) => x.texto).join(' | ');
const contar = (l, k) => (l || []).reduce((s, o) => s + (o?.k === k ? o.n || 1 : 0), 0);

const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.x = -19; a.z = 60; a.prog.ouro = 50000;
s.comprarLote('A', { x0: -28, z0: 55, x1: -20, z1: 63 }); ev(s);
s.cla('A', { acao: 'fundar', nome: 'Ruivas' }); ev(s);
const L = s.loteDe(a);
a.prog.mochila = a.prog.mochila.map(() => null);
a.prog.mochila[0] = { k: 'obra_fornalha', n: 1 }; a.prog.mochila[1] = { k: 'obra_bau_cla', n: 1 }; a.prog.mochila[2] = { k: 'obra_bau', n: 1 };
a.prog.nivel = 60; s.construir('A', { k: 'fornalha', x: -25, z: 58.5, r: 0 }); ev(s);
s.construir('A', { k: 'bau_cla', x: -25, z: 61, r: 0 }); ev(s);
s.construir('A', { k: 'bau', x: -23, z: 61, r: 0 }); ev(s);
const forn = L.pecas.find((o) => o.k === 'fornalha');
ok(!!forn && !!L.pecas.find((o) => o.k === 'bau_cla'), 'fornalha e Baú do Clã postos');
// longe da mesa: não vale
a.x = -22; a.z = 40; ok(s.bauNaMesa(a) === null, 'longe das mesas não usa o Baú do Clã');
a.x = forn.x + 0.9; a.z = forn.z;
const B = s.bauNaMesa(a); ok(!!B, 'perto da fornalha usa o Baú do Clã');
B.itens[0] = { k: 'carvao', n: 20 }; B.itens[1] = { k: 'minerio_ferro', n: 5 };
const part = L.pecas.find((o) => o.k === 'bau'); L.baus[part.id].it[0] = { k: 'carvao', n: 99 };
ok(s.matContar(a, 'carvao') === 20, 'conta só o Baú do Clã, não o particular');
// pôr carvão do Baú do Clã no combustível da fornalha
s.forno('A', { acao: 'por', p: forn.id, lugar: 'comb', cla: true, c: 0, i: -1, n: 8 }); let e = ev(s);
ok(L.fornos[forn.id].comb?.n === 8 && B.itens[0].n === 12, 'carvão saiu do Baú do Clã para a fornalha ' + avisos(e));
const ef = e.find((x) => x.t === 'forno'); ok(ef?.mc?.carvao === 12 && ef.bm.some((b) => b[1] === 'minerio_ferro'), 'a janela recebe mc e bm');
s.forno('A', { acao: 'por', p: forn.id, lugar: 'ent', cla: true, c: 1, i: -1 }); ev(s);
ok(L.fornos[forn.id].ent?.k === 'minerio_ferro' && B.itens[1] === null, 'minério do Baú do Clã na entrada');
// baú particular não entra por m.cla (índice do baú do clã vazio)
s.forno('A', { acao: 'por', p: forn.id, lugar: 'comb', cla: true, c: 30, i: -1 }); ev(s);
ok(L.fornos[forn.id].comb?.n <= 8, 'índice vazio não põe nada ' + JSON.stringify(L.fornos[forn.id].comb));
// criar peça com material no Baú do Clã e a mochila só com parte: bancada pede lenha 6 + pedra 3
B.itens[2] = { k: 'pedra', n: 3 }; B.itens[3] = { k: 'lenha', n: 4 }; a.prog.mochila[5] = { k: 'lenha', n: 2 };
a.prog.nivel = 30; s.fabricarUm('A', 'bancada'); e = ev(s);
ok(contar(a.prog.mochila, 'obra_bancada') === 1 && contar(B.itens, 'pedra') === 0 && contar(a.prog.mochila, 'lenha') === 0 && contar(B.itens, 'lenha') === 0, 'criou bancada gastando mochila e depois o Baú do Clã ' + avisos(e));
ok(e.some((x) => x.t === 'matcla'), 'avisa o app do novo saldo');
// longe: Falta
a.x = -22; a.z = 40; B.itens[2] = { k: 'pedra', n: 3 }; B.itens[3] = { k: 'lenha', n: 6 };
s.fabricarUm('A', 'bancada'); e = ev(s); ok(avisos(e).includes('Falta') && contar(B.itens, 'pedra') === 3, 'longe da mesa não gasta o Baú do Clã: ' + avisos(e));
