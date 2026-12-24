// Cidade que caiu na água com o mapa novo (André 2026-12-23, app 5673: "as bases ficaram todas no oceano... ou programa
// pra esses desgraçados trocarem as bases de lugar ou vc mesmo muda"): no início do servidor, a cidade em cima de mar ou
// lago muda inteira para terra firme (lotes, peças e prédios juntos), de graça e sem contar como mudança; a de terra
// firme fica onde está; e ninguém funda cidade na água. Sem rede.
// Uso: node ferramentas/testes/cidade-fora-do-mar.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase, motivoBase } from '../../shared/base.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import { terraEm } from '../../shared/mundo.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.prog.vigor = 999;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), L = s.loteDe(a);
ok(B && L, 'cidade fundada em terra firme');

// fundar na água: recusado
const G = gradeDoMundo();
let mar = null; for (let x = -400; x > -1500 && !mar; x -= 20) if (!terraEm(G, x, 0)) mar = { x, z: 0 };
ok(mar && /água/i.test(motivoBase(mar.x, mar.z, 'chama', [])), `fundar no mar (${mar?.x}, ${mar?.z}) é recusado: ${motivoBase(mar.x, mar.z, 'chama', [])}`);

// a cidade de terra firme fica onde está
const x0 = B.x, z0 = B.z;
ok(!s.tirarDoMar(B) && B.x === x0 && B.z === z0, 'cidade em terra firme não muda');

// a mesma cidade levada para o mar (como o save de antes do mapa novo): muda inteira, de graça, uma vez
s.semMarVistas = new Set();
const dx = mar.x - B.x, dz = mar.z - B.z;
s.deslocarBase(B, mar.x, mar.z);
const l0 = { x: L.def.x0 - B.x, z: L.def.z0 - B.z }, mud = B.mudou | 0;
ok(B.x === mar.x && Math.abs(dx) > 0, 'cidade no mar (como ficou com o mapa novo)');
ok(s.tirarDoMar(B), 'no início do servidor a cidade sai da água');
ok(terraEm(G, B.x, B.z) && !/Aqui é água|Tem água no meio/.test(motivoBase(B.x, B.z, null, [])), `foi para terra firme (${B.x}, ${B.z}), a ${Math.round(Math.hypot(B.x - mar.x, B.z - mar.z))} m de onde estava`);
ok(Math.abs(L.def.x0 - B.x - l0.x) < 1e-6 && Math.abs(L.def.z0 - B.z - l0.z) < 1e-6, 'o lote do dono foi junto');
ok((B.mudou | 0) === mud, 'não conta como mudança (a próxima mudança do dono continua como estava)');
ok(!s.tirarDoMar(B), 'só uma vez por início do servidor');

// clã bot no mar: volta para o lugar de fundar em volta da vila da raça
s.passoBasesNpc?.();
const Bn = Object.values(s.basesCla).find((o) => o.k[0] === 'n');
if (Bn) {
  s.semMarVistas.delete(Bn.k);
  s.deslocarBase(Bn, mar.x, mar.z - 200);
  ok(s.tirarDoMar(Bn) && terraEm(G, Bn.x, Bn.z), `cidade do clã bot ${Bn.n} saiu da água para ${Bn.x}, ${Bn.z}`);
} else ok(true, 'sem clã bot neste mundo de teste');
