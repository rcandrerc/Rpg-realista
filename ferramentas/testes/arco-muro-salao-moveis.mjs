// André 2026-12-01: (1) o Arco do Muro: criado na aba Clã, posto num pedaço do muro, aquele pedaço vira passagem; desmontar
// devolve o item e fecha o muro. (2) "Móveis vão junto com o castelo": desmontar o salão e pôr em outro lugar leva os móveis
// de dentro na mesma posição; pôr de volta no mesmo lugar também funciona.
// Uso: node ferramentas/testes/arco-muro-salao-moveis.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase, MURO, ARCO_MURO } from '../../shared/base.js';
import { RESTAURAR_BASE } from '../../shared/dados.js'; RESTAURAR_BASE.v = '2026-12-01'; // desligada no jogo (André 2026-12-03); o código continua testado
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = () => ev().filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ');
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); a.prog.cla.nv = 5; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' }); ev();
let B = s.baseDe(a); const D = () => s.basesDesenho[B.k];
const n = (k) => a.prog.mochila.reduce((t, o) => t + (o && o.k === k ? o.n : 0), 0);
// ---------- arco ----------
a.prog.mochila[7] = { k: 'obra_arco_cla', n: 2 };
const muro0 = () => D().pecas.find((q) => q.m === 'muro' && q.ch);
s.construir('A', { k: 'arco_cla', x: B.x, z: B.z }); ok(/muro de pedra/.test(avisos()) && n('obra_arco_cla') === 2, 'sem muro de pedra o arco não vai');
B.muro = 1; s.refazerBases();
const m0 = muro0(); ok(!!m0, 'tem muro de pedra');
const solidosEm = (x, z) => D().sol.filter((c) => { const dx = x - c.x, dz = z - c.z, lx = dx * c.cos + dz * c.sen, lz = -dx * c.sen + dz * c.cos; return Math.abs(lx) < c.hw + 0.25 && Math.abs(lz) < c.hd + 0.25; }).length;
ok(solidosEm(m0.x, m0.z) > 0, 'o muro é sólido no meio do pedaço');
ok(D().sol.some((c) => Math.abs(c.x - m0.x) < 0.01 && Math.abs(c.z - m0.z) < 0.01 && Math.abs(c.hd - MURO.grosso / 2) < 0.01), `o muro tem ${MURO.grosso} m de grosso`);
s.construir('A', { k: 'arco_cla', x: m0.x + 0.5, z: m0.z }); const av1 = avisos();
const arco = D().pecas.find((q) => q.m === 'arco_muro');
ok(!!arco && arco.ch === m0.ch && n('obra_arco_cla') === 1 && B.arcos?.length === 1, 'o arco foi para o pedaço de muro: ' + av1);
ok(solidosEm(arco.x, arco.z) === 0, 'no meio do arco dá para passar');
ok(solidosEm(arco.x + Math.cos(arco.ry) * 0.95, arco.z - Math.sin(arco.ry) * 0.95) > 0, 'os pilares do arco são sólidos');
const salvo = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo); B = s.baseDe(a);
ok(D().pecas.some((q) => q.m === 'arco_muro' && q.ch === m0.ch), 'o arco sobrevive a salvar e carregar');
s.desmontar('A', { arco: 1, x: arco.x, z: arco.z }); const av2 = avisos();
ok(!D().pecas.some((q) => q.m === 'arco_muro') && n('obra_arco_cla') === 2 && !B.arcos, 'desmontou o arco: o muro fechou e o item voltou: ' + av2);
ok(D().pecas.some((q) => q.m === 'muro' && q.ch === m0.ch), 'o pedaço de muro voltou');
// ---------- móveis vão junto com o salão ----------
const sal = () => D().pecas.find((q) => q.m.startsWith('salao_'));
const S = D().salao, L = s.lotes.get('q' + B.k.slice(0, 20) + '_1');
a.prog.mochila[8] = { k: 'obra_palete', n: 2 }; a.prog.mochila[9] = { k: 'obra_bau', n: 1 };
a.x = S.x; a.z = S.z;
s.construir('A', { k: 'palete', x: S.x - 3, z: S.z - 3, r: 0 });
s.construir('A', { k: 'bau', x: S.x + 3, z: S.z - 2, r: 0 }); ev();
const dentro = L.pecas.filter((o) => Math.abs(o.x - S.x) < S.w / 2 && Math.abs(o.z - S.z) < S.d / 2).map((o) => ({ id: o.id, dx: o.x - S.x, dz: o.z - S.z }));
ok(dentro.length >= 2, 'dois móveis dentro do salão: ' + dentro.map((o) => o.id));
// volta no mesmo lugar, com os móveis lá dentro (antes dava "Tem um móvel seu aí")
s.desmontar('A', { salao: 1 }); ev();
s.construir('A', { k: 'salao_cla', x: S.x, z: S.z }); const av3 = avisos();
ok(!!sal() && Math.abs(sal().x - S.x) < 0.6, 'o salão volta para o mesmo lugar com os móveis dentro: ' + av3);
// em outro lugar: os móveis vão junto
s.desmontar('A', { salao: 1 }); ev();
const h = D().centro / 2; let pos = null;
for (let lx = -h + 6; lx <= h - 6 && !pos; lx += 1) for (let lz = -h + 6; lz <= h - 6 && !pos; lz += 1) if (Math.hypot(B.x + lx - S.x, B.z + lz - S.z) > 3 && !s.motivoSalao(B, lx, lz, new Set(dentro.map((o) => o.id)))) pos = [lx, lz];
ok(!!pos, 'tem outro lugar livre: ' + pos);
if (pos) {
  s.construir('A', { k: 'salao_cla', x: B.x + pos[0], z: B.z + pos[1] }); const av4 = avisos(), N = sal();
  ok(!!N && Math.abs(N.x - (B.x + pos[0])) < 0.6, 'pôs o salão no lugar novo: ' + av4);
  for (const o of dentro) { const p = L.pecas.find((q) => q.id === o.id); ok(p && Math.abs(p.x - N.x - o.dx) < 0.6 && Math.abs(p.z - N.z - o.dz) < 0.6, `${o.id} foi junto, na mesma posição lá dentro`); }
}
// ---------- sem a lista (salão desmontado antes da atualização): usa o lugar onde ele estava ----------
{
  const S1 = D().salao, ant = L.pecas.filter((o) => s.moveComSalao(o, S1.x, S1.z, S1.w, S1.d)).map((o) => ({ id: o.id, dx: o.x - S1.x, dz: o.z - S1.z }));
  s.desmontar('A', { salao: 1 }); ev(); delete B.salaoMov;
  const [lx0, lz0] = B.salaoP;
  s.construir('A', { k: 'salao_cla', x: B.x + lx0, z: B.z + lz0 }); const av5 = avisos();
  ok(!!sal() && !/móvel seu/.test(av5), 'sem a lista, volta para o mesmo lugar com os móveis dentro: ' + av5);
  s.desmontar('A', { salao: 1 }); ev(); delete B.salaoMov;
  let p2 = null;
  for (let lx = -h + 6; lx <= h - 6 && !p2; lx += 1) for (let lz = -h + 6; lz <= h - 6 && !p2; lz += 1) if (Math.hypot(lx - lx0, lz - lz0) > 3 && !s.motivoSalao(B, lx, lz, new Set(ant.map((o) => o.id)))) p2 = [lx, lz];
  if (p2) {
    s.construir('A', { k: 'salao_cla', x: B.x + p2[0], z: B.z + p2[1] }); avisos(); const N = sal();
    for (const o of ant) { const p = L.pecas.find((q) => q.id === o.id); ok(p && Math.abs(p.x - N.x - o.dx) < 0.6 && Math.abs(p.z - N.z - o.dz) < 0.6, `sem a lista, ${o.id} foi junto`); }
  }
}
// ---------- RESTAURAR_BASE: castelo e forja de volta no lugar, saindo da mochila (André 2026-12-01) ----------
{
  const S2 = D().salao, P0 = L.pecas.map((o) => o.id + ':' + o.x + ',' + o.z).join(' ');
  s.desmontar('A', { salao: 1 }); const temForja = !!D().forja; if (temForja) s.desmontar('A', { forja: 1 }); ev();
  ok(B.salaoFora && n('obra_salao_cla') === 1, 'castelo na mochila');
  delete a.prog.devBase; s.restaurarBase(a); const av6 = avisos();
  ok(!B.salaoFora && n('obra_salao_cla') === 0 && Math.abs(D().salao.x - S2.x) < 0.01 && Math.abs(D().salao.z - S2.z) < 0.01, 'castelo de volta no mesmo lugar e fora da mochila: ' + av6);
  if (temForja) ok(!B.forjaFora && n('obra_forja_cla') === 0 && !!D().forja, 'forja de volta e fora da mochila');
  ok(L.pecas.map((o) => o.id + ':' + o.x + ',' + o.z).join(' ') === P0, 'os móveis não mexeram');
  s.desmontar('A', { salao: 1 }); ev(); s.restaurarBase(a);
  ok(B.salaoFora && n('obra_salao_cla') === 1, 'só uma vez por marca: depois disso desmontar fica desmontado');
}
