// Vãos na cerca da base do clã (André 2026-11-30, fase 1 da base editável): o líder abre e fecha pedaços da paliçada.
// Uso: node ferramentas/testes/cerca-vaos.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase, CERCA_VAOS_MAX } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = () => ev().filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ');
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.prog.cla.nv = 3; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' }); ev();
const B = s.baseDe(a), cercas = () => s.basesDesenho[B.k].pecas.filter((q) => q.m === 'cerca');
const n0 = cercas().length;
ok(n0 > 10, 'a paliçada existe no Nv 3: ' + n0);
const alvo = cercas().find((q) => q.x < B.x - 5 && Math.abs(q.z - B.z) < 1) || cercas()[0];
a.x = alvo.x; a.z = alvo.z;
s.cla('A', { acao: 'cercaabre' });
ok(cercas().length === n0 - 1 && B.vaos?.length === 1, 'abriu 1 vão: ' + avisos());
const solid0 = s.terreno.solidos.length;
s.cla('A', { acao: 'cercafecha' });
ok(cercas().length === n0 && !B.vaos, 'fechou o vão: ' + avisos());
// limite
const todos = cercas(); let abertos = 0;
for (const q of todos) { a.x = q.x; a.z = q.z; s.cla('A', { acao: 'cercaabre' }); ev(); abertos = B.vaos?.length || 0; }
ok(abertos === CERCA_VAOS_MAX, 'respeita o limite de vãos: ' + abertos);
// longe não abre
a.x = B.x + 3; a.z = B.z; const antes = B.vaos.length; s.cla('A', { acao: 'cercaabre' });
ok(B.vaos.length === antes && /perto/.test(avisos()), 'longe da cerca não abre');
// outra pessoa sem base não mexe
const b = s.adicionarJogador('B', 'Bia', undefined, { conta: 2 }); b.criando = false; b.x = alvo.x; b.z = alvo.z;
s.cla('B', { acao: 'cercaabre' });
ok(B.vaos.length === antes, 'quem não é líder da base não mexe');
// salva e carrega
const salvo = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo);
ok(s.basesCla[B.k].vaos?.length === antes, 'os vãos sobrevivem a salvar e carregar');
