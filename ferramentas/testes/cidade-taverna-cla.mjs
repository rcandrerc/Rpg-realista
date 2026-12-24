// A reunião do clã na Taverna (André 2026-12-19: "tirar a mesa de jantar do clã... as reuniões do clã vão ser na
// taverna... caneca de cerveja na mão... uma bebida viking, hidromel"): a Mesa do Clã não fica mais na frente da Casa
// do Governador; a Taverna pronta tem a Mesa do Clã de 8 lugares lá dentro, o jantar acontece nela (os recrutas entram
// e sentam), quem é de fora também senta, e o hidromel sai do fogão e da taverna. Sem rede.
// Uso: node ferramentas/testes/cidade-taverna-cla.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, ITENS, FOGAO, RECEITAS } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio } from '../../shared/cidade.js';
import { contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); return !!c; };

const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = (l) => l.filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ');
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
const p = a.prog, c = p.cla;
const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador');
c.nv = 5; a.x = r.x + 1; a.z = r.z;
for (let i = 0; i < 3; i++) s.cla('A', { acao: 'recrutar', tier: 'recruta' });
const pc = acharLugarBase(-6, 1, 'chama', []);
a.x = pc.x; a.z = pc.z;
c.nv = 2; s.cla('A', { acao: 'base' }); c.nv = 5; // Nv 3+ não funda na zona segura (André 2026-12-24): evolui depois, só no teste
const B = s.baseDe(a), C = B.cidade; B.nv = 5; s.refazerBases();
delete C.gov; C.pr = [];
s.refazerBases();
ok(!s.basesDesenho[B.k].mesa && !s.mesaBase(B), 'sem Taverna: nada de Mesa do Clã na frente da Casa do Governador');

// a Taverna pronta
let pt = null;
for (let d = 14; d <= 30 && !pt; d += 2) for (let k = 0; k < 24 && !pt; k++) {
  const lx = Math.round(Math.cos(k / 24 * 6.283) * d), lz = Math.round(Math.sin(k / 24 * 6.283) * d);
  if (!motivoPredio(B, 'taverna', lx, lz, 2)) { s.porPredio(B, { t: 'taverna', x: B.x + lx, z: B.z + lz, r: 2 }); pt = C.pr.find((q) => q.t === 'taverna'); if (pt) delete pt.obra; }
}
s.refazerBases();
const M = s.mesaBase(B), tv = { x: B.x + pt.lx, z: B.z + pt.lz };
ok(M?.tav && Math.hypot(M.x - tv.x, M.z - tv.z) < 2, `a Mesa do Clã fica dentro da Taverna (${M && Math.hypot(M.x - tv.x, M.z - tv.z).toFixed(2)} m do meio)`);
const D0 = s.basesDesenho[B.k];
const piso = s.basesDesenho[B.k].pecas.find((q) => q.m === CIDADE.predios.taverna.m);
ok(M && M.y > (piso?.y ?? 0), 'a mesa fica no assoalho da Taverna');
// as mesinhas de bar (André 2026-12-21: no lugar da mesa de palácio): 4 tampos sólidos, 8 banquinhos
ok(M?.bar && D0.sol.filter((o) => o.casa && Math.abs(o.hw - 0.378) < 0.01 && Math.hypot(o.x - M.x, o.z - M.z) < 2.2).length === 4, 'as 4 mesinhas de bar têm tampo sólido');
ok(!D0.pecas.some((q) => q.m === 'mesa_cla'), 'a mesa de palácio saiu da Taverna');
// cada lugar da mesa fica dentro da Taverna e fora de qualquer sólido
const D = s.basesDesenho[B.k];
const preso = (x, z) => D.sol.some((o) => !o.piso && Math.abs((x - o.x) * o.cos - (z - o.z) * o.sen) <= o.hw && Math.abs((x - o.x) * o.sen + (z - o.z) * o.cos) <= o.hd);
const L = s.bancosCidade(B).filter((q) => q.mesa);
ok(L.length === 14 && L.every((q) => !preso(q.x, q.z) && Math.hypot(q.x - tv.x, q.z - tv.z) < 3.6), 'os 14 banquinhos (6 no balcão, 8 nas mesinhas) ficam dentro da Taverna, livres');

// o jantar do clã na Taverna
const ctxs = s.recrutasNoMundo(a);
ctxs.forEach((x, i) => { x.amiga.x = tv.x + 12 + i; x.amiga.z = tv.z + 12; });
a.x = M.x + 1; a.z = M.z + 1.5; ev();
s.cla('A', { acao: 'jantar', sub: 'chamar', ids: ctxs.map((x) => x.AMIGA.id) });
ok(/estão vindo/.test(avisos(ev())), 'chamou os recrutas para a Taverna');
for (let i = 0; i < 2000 && !ctxs.every((x) => x.amiga.mesaSent); i++) s.passo(0.1);
ok(ctxs.every((x) => x.amiga.mesaSent && Math.hypot(x.amiga.x - M.x, x.amiga.z - M.z) < 3), `os ${ctxs.length} entraram e sentaram à mesa`);
// André 2026-12-23: "a gente sentasse todo mundo junto... no balcão da taverna": o clã inteiro janta lado a lado no balcão
ok(s.jantares.get(B.k).lugares.slice(0, 5).every((q) => q.balcao) && ctxs.every((x) => s.jantares.get(B.k).lugares.some((q) => q.balcao && Math.hypot(q.x - x.amiga.x, q.z - x.amiga.z) < 0.3)), 'o clã inteiro (líder + 4) senta junto nos banquinhos do balcão');
p.mochila.fill(null); p.mochila[0] = { k: 'hidromel', n: 4 };
s.cla('A', { acao: 'jantar', sub: 'comida', i: 0 });
ok(s.jantares.get(B.k).comida[0]?.k === 'hidromel', 'o hidromel vai para a mesa');
s.cla('A', { acao: 'jantar', sub: 'sentar' });
s.cla('A', { acao: 'jantar', sub: 'servir' });
ok(s.jantares.get(B.k).fase === 'comendo', `servido (${avisos(ev())})`);

// o hidromel: no fogão
ok(ITENS.hidromel?.comida && FOGAO.receitas.hidromel && RECEITAS.hidromel.prof === 'coz', 'o hidromel se faz no fogão (cozinheiro)');
