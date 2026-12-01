// A cerca e o muro da base do clã são objetos como a bancada (André 2026-12-01): desmontar um pedaço vira item e deixa um vão;
// o item fecha o vão; o muro de pedra é um item que troca a paliçada toda.
// Uso: node ferramentas/testes/cerca-objeto.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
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
let B = s.baseDe(a); const pecas = () => s.basesDesenho[B.k].pecas.filter((q) => q.m === 'cerca' || q.m === 'muro');
const nItem = (k) => a.prog.mochila.reduce((n, o) => n + (o && o.k === k ? o.n : 0), 0);
const n0 = pecas().length, alvo = pecas().find((q) => q.x < B.x - 5 && Math.abs(q.z - B.z) < 1) || pecas()[0];
s.desmontar('A', { cerca: 1, x: alvo.x, z: alvo.z });
ok(pecas().length === n0 - 1 && B.vaos?.length === 1 && nItem('obra_cerca_cla') === 1, 'desmontar o pedaço: vira item e deixa um vão: ' + avisos());
ok(s.dadosBase(B).vaosFora?.length === 1, 'o app recebe onde está o vão');
s.desmontar('A', { cerca: 1, x: B.x, z: B.z }); ok(pecas().length === n0 - 1 && nItem('obra_cerca_cla') === 1 && /perto/.test(avisos()), 'longe da paliçada não desmonta nem dá item');
s.construir('A', { k: 'cerca_cla', x: alvo.x + 40, z: alvo.z }); ok(pecas().length === n0 - 1 && nItem('obra_cerca_cla') === 1, 'longe do vão não põe');
s.construir('A', { k: 'cerca_cla', x: alvo.x + 0.5, z: alvo.z }); ok(pecas().length === n0 && !B.vaos && nItem('obra_cerca_cla') === 0, 'pôs o item no vão: fechou e gastou: ' + avisos());
s.construir('A', { k: 'cerca_cla', x: alvo.x, z: alvo.z }); ok(pecas().length === n0 && /não tem/.test(avisos()), 'sem item não põe');
a.prog.mochila.fill(null); s.desmontar('A', { cerca: 1, x: alvo.x, z: alvo.z }); a.prog.mochila.fill({ k: 'pedra', n: 1 }); ev();
s.desmontar('A', { cerca: 1, x: pecas()[3].x, z: pecas()[3].z }); ok(pecas().length === n0 - 1 && /cheia/.test(avisos()), 'mochila cheia: não abre outro vão');
a.prog.mochila.fill(null);
// o muro: item (80 de pedra) e 4000 de ouro do cofre
a.prog.cla.cofre = 100; a.prog.mochila[0] = { k: 'obra_muro_cla', n: 1 };
s.construir('A', { k: 'muro_cla', x: B.x, z: B.z }); ok(!B.muro && nItem('obra_muro_cla') === 1 && /custa/.test(avisos()), 'sem ouro no cofre não levanta o muro e guarda o item');
a.prog.cla.cofre = 99999;
s.construir('A', { k: 'muro_cla', x: B.x, z: B.z });
ok(B.muro === 1 && a.prog.cla.cofre === 99999 - 4000 && nItem('obra_muro_cla') === 0, 'muro levantado: gasta o item e cobra o cofre (sem cobrar pedra de novo): ' + avisos());
ok(pecas().every((q) => q.m === 'muro'), 'toda a paliçada virou muro');
a.prog.mochila[0] = { k: 'obra_muro_cla', n: 1 }; s.construir('A', { k: 'muro_cla', x: B.x, z: B.z }); ok(nItem('obra_muro_cla') === 1 && /já é/.test(avisos()), 'não levanta duas vezes e guarda o item');
const salvo = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo); B = s.baseDe(a);
ok(B.muro === 1 && B.vaos?.length === 1, 'tudo sobrevive a salvar e carregar');
