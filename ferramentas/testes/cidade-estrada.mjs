// Prédio da cidade nunca em cima da estrada (André 2026-12-23: "a gente não tinha colocado nenhuma restrição em construir
// clã em estrada?... daqui a pouco vão ter mil clãs cobrindo estrada"). A base olhava só o quadrado do Nv 6 (31 m do
// centro) e a cidade cresce até 60 m: a Guarda da Chama pôs prédio em cima da estrada do oeste (-300,40) e os bots ficavam
// presos ali. A mesma conta vale para o jogador (sombra vermelha no app) e para o líder bot (shared/cidade.js motivoPredio).
// Uso: node ferramentas/testes/cidade-estrada.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { motivoPredio, retPredio } from '../../shared/cidade.js';
import { estradaNoRet } from '../../shared/base.js';
import { ESTRADAS_MUNDO } from '../../shared/mundo.js';
import { CIDADE } from '../../shared/dados.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
// um ponto de uma estrada que corre de norte a sul (mapa novo, 2026-12-23: a estrada do sul de Aurora)
const E = ESTRADAS_MUNDO.find((e) => e.id === 'e_aurora_s'), L = E.curva || E.pontos;
let p = L[0]; for (const q of L) if (Math.hypot(q[0] - 1850, q[1] - 1000) < Math.hypot(p[0] - 1850, p[1] - 1000)) p = q;
ok(Math.hypot(p[0] - 1850, p[1] - 1000) < 30, `a estrada do sul de Aurora passa perto de 1850,1000 (${p.map(Math.round)})`);
// a cidade na Era 4, com o centro a 40 m da estrada (o que a base de antes deixava)
const B = { x: p[0] - 40, z: p[1], nv: 4, cidade: { pr: [], gd: [] } };
const em = motivoPredio(B, 'casa', p[0] - B.x, p[1] - B.z, 0);
ok(/estrada/.test(em), `casa em cima da estrada: não pode ("${em}")`);
ok(!!estradaNoRet(retPredio(B.x, B.z, { t: 'casa', lx: p[0] - B.x, lz: p[1] - B.z, r: 0 })), 'estradaNoRet acha a estrada embaixo');
// longe da estrada (para dentro da cidade): a estrada não atrapalha
const dentro = motivoPredio(B, 'casa', -25, 0, 0);
ok(!/estrada/.test(dentro), `casa 25 m para dentro: a estrada não conta ("${dentro || 'pode'}")`);
ok(!estradaNoRet({ x0: p[0] - 30, z0: p[1] - 2, x1: p[0] - 26, z1: p[1] + 2 }), 'retângulo a 26 m da estrada: livre');
ok(CIDADE.raio[CIDADE.raio.length - 1] > 31, `a cidade passa do quadrado da base de antes (${CIDADE.raio.at(-1)} m > 31 m): por isso a conta é por prédio`);

// o prédio que já estava em cima da estrada (antes da regra) muda sozinho, de graça, para o lugar livre mais perto
// (André 2026-12-23 escolheu "Mudar de lugar sozinho"); vale igual para cidade de jogador e de bot
const s = new Simulacao(MAPA_CLAREIRA);
s.basesCla = { nteste: { k: 'nteste', x: Math.round(B.x), z: Math.round(B.z), raca: 'chama', n: 'Teste', dono: '', nv: 4, taxa: Date.now(), c: Date.now(), donos: {} } };
const B2 = s.basesCla.nteste, C2 = s.cidadeDe(B2);
const naEstrada = { t: 'casa', lx: Math.round(p[0]) - B2.x, lz: Math.round(p[1]) - B2.z, r: 1 }, fora = { t: 'casa', lx: -25, lz: 0, r: 0 };
C2.pr.push(naEstrada, fora); const total = C2.pr.length, de = { ...naEstrada };
ok(!!estradaNoRet(retPredio(B2.x, B2.z, naEstrada)), 'antes: a primeira casa está em cima da estrada');
const n = s.tirarDaEstrada(B2), q = naEstrada;
ok(n === 1 && C2.pr.length === total && C2.pr.includes(naEstrada), `mudou ${n} prédio e a cidade segue com os ${total}`);
ok(q && !estradaNoRet(retPredio(B2.x, B2.z, q)), `a casa saiu da estrada (agora em ${q && [q.lx, q.lz]})`);
ok(q && Math.hypot(q.lx - de.lx, q.lz - de.lz) < 15, 'foi para perto de onde estava');
ok(fora.lx === -25 && fora.lz === 0, 'a casa que estava fora da estrada ficou onde estava');
ok(s.tirarDaEstrada(B2) === 0, 'uma vez por cidade a cada início');
