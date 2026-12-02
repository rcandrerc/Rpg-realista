// Jogo leve: a janela do reforço (2026-12-01) mostra o mesmo que o servidor cobra e recusa (reforco.gd / reforcar()).
// Uso: node ferramentas/testes/leve-reforco.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.leve = true;
const p = a.prog; p.ouro = 5000; p.nivel = 40; p.atr = { for: 60, des: 60, int: 60, vit: 60 };
p.mochila = Array(40).fill(null); p.mochila[0] = { k: 'espada', r: 2 }; p.mochila[1] = { k: 'peitoral', r: 2 }; p.mochila[2] = { k: 'tecido', n: 1 };
const linha = (i) => s.mochilaLeve(a).it.find((o) => o[0] === i)?.[12];
let R = linha(0);
ok(R && R[0] === 0 && R[1] === 20 && R[2] === 100 && R[3] > 0 && R[4] === '' && R[5] === '', `espada +0: máx 20, chance 100%, custo ${R?.[3]}, sem material (arma)`);
s.eventos = []; const ouro = p.ouro;
s.item('A', { acao: 'reforcar', i: 0 });
const ev = s.eventos.find((e) => e.t === 'reforco');
ok(ev && ev.ok && ev.e === 1 && ouro - p.ouro === R[3], 'o servidor cobrou o custo mostrado e subiu para +1');
R = linha(0); ok(R[0] === 1 && R[2] === 80, '+1: chance 80% como no jogo');
const A = linha(1); ok(A && A[4].startsWith('1 de ') && A[5] === '', `armadura gasta material: "${A?.[4]}"`);
p.mochila[2] = null; ok(linha(1)[5].includes('insuficiente'), 'sem tecido: a janela já mostra o motivo');
s.eventos = []; s.item('A', { acao: 'reforcar', i: 1 }); ok(s.eventos.find((e) => e.t === 'reforco')?.erro, 'e o servidor recusa igual');
p.ouro = 1; ok(linha(0)[5].startsWith('Ouro insuficiente'), 'sem ouro: Ouro insuficiente');
p.ouro = 5000; p.atr.for = 1; p.atr.des = 1; p.atr.int = 1; p.atr.vit = 1; p.mochila[0].e = 15;
const E = linha(0); ok(E[5].includes('atributo'), 'atributo baixo: não pode (reforcoPrecisa)');
s.eventos = []; s.item('A', { acao: 'reforcar', i: 0 }); ok(s.eventos.find((e) => e.t === 'reforco')?.erro, 'servidor também recusa');
p.mochila[3] = { k: 'espada', r: 0 }; ok(linha(3)?.[1] === 0, 'peça Comum: máx 0 (sem botão Reforçar)');
p.equip = { ...(p.equip || {}), espada: { k: 'espada', r: 3 } }; p.atr.for = 60;
const Q = s.mochilaLeve(a).eq.find((o) => o[0] === 'espada')?.[10]; ok(Q && Q[1] === 30, 'peça vestida também tem o reforço ([10])');
// catalisador (menu.gd): Evoluir e Destruir na janela da peça, com o que o servidor confere
{ p.mochila = Array(40).fill(null); p.mochila[0] = { k: 'peitoral', r: 1 }; p.mochila[1] = { k: 'peitoral', r: 1 }; p.mochila[2] = { k: 'espada', r: 4 };
  const L = s.mochilaLeve(a).it, V = L.find((o) => o[0] === 0);
  ok(V[13] && V[13][0] === 2 && V[13][2].length >= 3 && V[13][5] !== '', `evoluir Rara → ${V[13]?.[1]}: materiais e o motivo (${V[13]?.[5]})`);
  ok(L.find((o) => o[0] === 2)[13] === null, 'peça Mítica: sem Evoluir');
  ok(V[14] && V[14][1] === 2 && V[14][0].includes('Selo'), `destruir: "${V[14]?.[0]}", 2 raras na mochila`);
  s.eventos = []; s.item('A', { acao: 'destruir', i: 0 }); ok(a.fabrica?.des, 'Destruir começa a barrinha (fabricando)');
}
// aba Profissões (menu.gd montar_profissoes): todas, com rank, nível e o bônus do rank
{ p.prof = { min: 400 }; const F = s.personagemLeve(a).pf, M = F.find((o) => o[0] === 'Minerador');
  ok(F.length >= 7 && M[3] === 8 && M[4] === 'Mestre' && M[8].includes('vigor'), `profissões no leve: ${F.length}, Minerador Nv ${M[3]} ${M[4]} (${M[8]})`); }
