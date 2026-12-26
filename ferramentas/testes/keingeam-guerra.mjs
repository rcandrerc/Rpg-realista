// Keingeam jogador, a guerra (André 24/12: "ele tem que chegar no nível 5"; do clã Nv 4 em diante pede Fragmento de Alma da
// outra raça): luta com quem é da Geada perto dele, ganha o fragmento, e manda um recruta caçar alma.
// Uso: node ferramentas/testes/keingeam-guerra.mjs
import { ok, K, mundo, prontos } from './_keingeam-mundo-base.mjs';
import { CLA } from '../../shared/index.js';
import { contar } from '../../shared/progresso.js';

const W = mundo(), s = W.s, x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar();
const j = W.k.j, p = j.prog; p.nivel = 62; p.atr = { for: 90, int: 5, vit: 60 }; p.pontos = 0; p.equip.espada = { k: 'espada', r: 1 }; W.k.cab.s.arma = 'Espada'; W.k.modo = 'Espada'; s.trocarModo(K.id, 'Espada'); s.aplicarStatus(j); j.vida = j.vidaMax;
s.cla(K.id, { acao: 'fundar', nome: 'Teste Kein' }); p.cla.nv = 3; p.cla.m = [{ id: 'rcaaaa1', nome: 'Um', nv: 45, tier: 'novato', fn: { k: 'recurso', r: 'ferro' } }, { id: 'rcaaaa2', nome: 'Dois', nv: 12, tier: 'novato', fn: { k: 'proteger', p: 'lider' } }];
ok(s.faltaAlmaKeingeam(j) === CLA.niveis[4].alma, `sabe que faltam ${s.faltaAlmaKeingeam(j)} Fragmentos de Alma para o Nv 4`);

// ordens: um caça alma, o outro busca o que falta
const N = CLA.niveis[4]; for (let i = 0; i < 4; i++) s.ordensKeingeam(j, N, null);
const fns = p.cla.m.map((r) => r.fn?.k + (r.fn?.r ? ':' + r.fn.r : ''));
ok(fns[0] === 'recurso:alma' && fns.includes('recurso:ferro'), `o recruta mais forte na alma e outro no recurso (${fns})`);
const denovo = s.ordensKeingeam(j, N, null); ok(!denovo, `ordens certas: não fica mandando de novo ${JSON.stringify(denovo || '')} ${JSON.stringify(p.cla.m.map((r) => r.fn))}`);

ok(s.ordensKeingeam(j, N, { itens: [{ k: 'minerio_ferro', n: 99 }, { k: 'minerio_ferro', n: 99 }, { k: 'minerio_ferro', n: 99 }] })?.texto.includes('lenha'), 'com minério de sobra no baú, o recruta vai buscar a lenha do carvão');

// na zona de guerra: vai para cima de quem é da Geada, derruba e fica com o fragmento; o muito mais fraco ele deixa
const g = prontos(s, s.adicionarJogador('gelo', 'Gelo', 'ruiva', {})), LUGAR = s.cacas.find((c) => c.def.id === 'c_v5').def; g.conta = 'c-gelo';
g.prog.raca = 'geada'; g.prog.nivel = 58; s.aplicarStatus(g); g.vida = g.vidaMax;
const por = () => { j.x = LUGAR.x; j.z = LUGAR.z; j.leveRota = null; g.x = LUGAR.x + 18; g.z = LUGAR.z; for (const o of [j, g]) o.y = s.terreno.altura(o.x, o.z); for (const e of s.inimigos) if (Math.hypot(e.x - j.x, e.z - j.z) < 80) e.morto = true; };
por(); g.prog.nivel = 35; W.segundos(3);
ok(j.guerra && g.guerra && !W.k.rival, `na zona de guerra, deixou em paz o Nv 35 (guerra ${j.guerra}/${g.guerra})`);
por(); g.prog.nivel = 58; g.protGuerraAte = 0;
for (let i = 0; i < 90 && !g.morto; i++) W.segundos(1);
const caiu = g.morto; W.segundos(3); // o caído pode já ter levantado depois destes 3 s: vale o que se viu na hora
ok(caiu, `derrubou o Geada (vida ${Math.round(g.vida)}/${g.vidaMax})`);
ok(contar(p.mochila, 'alma_geada') >= 1, 'ficou com o Fragmento de Alma');
// quem ele acabou de derrubar fica em paz um tempo, mesmo voltando do lado dele
g.morto = false; g.vida = g.vidaMax; g.protGuerraAte = 0; j.vida = j.vidaMax; por(); W.segundos(8);
ok(g.vida === g.vidaMax && !W.k.rival, 'não fica derrubando a mesma pessoa de novo');
if (process.exitCode) console.log(W.k.cab.s.log.slice(-15).map((l) => l.texto).join(' | '), j.x, j.z, g.x, g.z, j.morto);
process.exit(process.exitCode || 0);
