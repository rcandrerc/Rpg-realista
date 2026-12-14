// Dungeons de Aethra, fase 2 (André 2026-12-03): TODA dungeon de gruta (DUNGEONS menos a Fenda) passa pelo mesmo
// roteiro: debaixo da terra (rocha por cima, nada no mar), chão em todo salão e corredor, rampa da boca andável, o selo
// pega o passe (feito na bancada), a corrida anda salão a salão pelo caminho principal até o chefe e o baú sai.
// Uso: node ferramentas/testes/dungeon-grutas.mjs
import { Simulacao, MAPA_CLAREIRA, CORRIDA, DUNGEONS, ITENS, BOSSES_MUNDO } from '../../shared/index.js';
import { noTunel } from '../../shared/caverna.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import { alturaMundo } from '../../shared/mundo.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const M = gradeDoMundo();

// nenhuma dungeon por baixo de outra (2026-12-03: a D6 girada -105° caía por cima da D5; noDungeon/dungeonEm olham só x, z)
{
  let junto = '';
  for (const A of DUNGEONS_GRADE) for (let j = 0; j < A.nz; j += 2) for (let i = 0; i < A.nx; i += 2) {
    if (A.teto[j * A.nx + i] === -32768) continue;
    const x = A.x0 + i * A.passo, z = A.z0 + j * A.passo, B = DUNGEONS_GRADE.find((g) => g !== A && noDungeon(g, x, z));
    if (B && !junto) junto = `${A.id} e ${B.id} em ${x.toFixed(0)}, ${z.toFixed(0)}`;
  }
  ok(!junto, 'nenhuma dungeon encavalada em outra' + (junto ? ` (${junto})` : ''));
}
for (const G of DUNGEONS.slice(1)) {
  const D = DUNGEONS_GRADE.find((g) => g.id === G.id), T = G.T, nome = G.nome, cr = G.corrida;
  const chefe = cr.ondas.find((w) => w.chefe);
  ok(D && T && G.porta < T.total && ITENS[G.passe.k] && BOSSES_MUNDO[chefe?.chefe]?.dg === G.id, `${nome}: grade, túnel, selo, passe e chefe`);
  ok(cr.ondas.every((w) => w.no > 0 && w.no < D.nos.length && D.nos[w.no].tipo !== 'beco' && D.nos[w.no].tipo !== 'rampa'), `${nome}: ondas em salões do caminho`);
  ok(D.nos[chefe.no].tipo === 'chefe', `${nome}: o chefe no salão do fim`);
  // debaixo da terra
  {
    let pior = Infinity, mar = 0; const f = T.amostras[T.amostras.length - 1];
    for (let j = 0; j < D.nz; j++) for (let i = 0; i < D.nx; i++) {
      const k = j * D.nx + i; if (D.teto[k] === -32768) continue;
      const x = D.x0 + i * D.passo, z = D.z0 + j * D.passo; if (Math.hypot(x - f.x, z - f.z) < 9) continue;
      const h = alturaMundo(M, x, z); if (h < 0) mar++; pior = Math.min(pior, h - D.teto[k] / 100);
    }
    ok(pior >= 5 && (G.mar || mar === 0), `${nome}: rocha por cima (pior ${pior.toFixed(1)} m)` + (G.mar ? ' (fundo, debaixo do mar)' : ` e nada no mar (${mar})`));
  }
  // chão
  {
    let buraco = 0;
    for (const e of D.arestas) {
      const A = D.nos[e.a], B = D.nos[e.b], n = Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / 0.5);
      for (let k = 0; k <= n; k++) if (!noDungeon(D, A.x + (B.x - A.x) * k / n, A.z + (B.z - A.z) * k / n)) buraco++;
    }
    ok(buraco === 0, `${nome}: chão em todos os salões e corredores`);
    const rampa = D.arestas.filter((e) => e.obs === 'ram' && (D.nos[e.a].tipo === 'boca' || D.nos[e.a].tipo === 'rampa'));
    ok(rampa.every((e) => { const A = D.nos[e.a], B = D.nos[e.b]; return Math.atan2(Math.abs(B.y - A.y), Math.hypot(B.x - A.x, B.z - A.z)) * 180 / Math.PI <= 26; }), `${nome}: a descida da boca é rampa andável`);
  }
  // a corrida
  const s = new Simulacao(MAPA_CLAREIRA);
  const a = s.adicionarJogador('A', 'Ana', null, { conta: 1 }), b = s.adicionarJogador('B', 'Beto', null, { conta: 2 });
  for (const j of [a, b]) { j.vida = j.vidaMax = 1e9; j.prog.nivel = cr.nivel; }
  const Tm = { lider: 'A', membros: ['A', 'B'] }; a.time = b.time = Tm; (s.times ||= new Set()).add(Tm);
  const p = T.amostras.reduce((m, q) => Math.abs(q.s - (G.porta - 1)) < Math.abs(m.s - (G.porta - 1)) ? q : m);
  for (const j of [a, b]) Object.assign(j, { x: p.x, z: p.z, y: p.y, chao: true });
  for (const [k, n] of Object.entries(G.passe.usa)) a.prog.mochila[a.prog.mochila.indexOf(null)] = { k, n };
  s.item('A', { acao: 'usar_passe' });
  ok(!s.corridaDe(a) && !a.caverna, `${nome}: só com o material o selo não abre (passe sai na bancada, André 2026-12-14)`);
  for (const [k] of Object.entries(G.passe.usa)) { const i = a.prog.mochila.findIndex((o) => o?.k === k); if (i >= 0) a.prog.mochila[i] = null; }
  a.prog.mochila[a.prog.mochila.indexOf(null)] = { k: G.passe.k, n: 1 };
  s.item('A', { acao: 'usar_passe' }); s.item('B', { acao: 'usar_passe' });
  const C = s.corridaDe(a);
  ok(C?.def === G && !!b.caverna && !a.prog.mochila.some((o) => o?.k === G.passe.k), `${nome}: o selo pegou o passe e o time entrou`);
  for (let t = 0; t < 40; t++) s.passo(0.05);
  ok(!!a.caverna, `${nome}: na frente do selo a entrada vale`);
  if (D.poco) { // D4: o poço leva o time (e volta pela corda)
    const P = D.poco; Object.assign(a, { x: P.desce.x, z: P.desce.z, y: P.desce.y, chao: true }); a.pocoT = 0;
    for (let t = 0; t < 12; t++) s.passo(0.05);
    ok(Math.hypot(a.x - P.chega.x, a.z - P.chega.z) < 0.5 && s.naDungeon(a) && !!a.caverna, `${nome}: o poço desceu para o salão 1`);
    a.pocoT = 0; Object.assign(a, { x: P.sobe.x, z: P.sobe.z, y: P.sobe.y });
    for (let t = 0; t < 12; t++) s.passo(0.05);
    ok(Math.hypot(a.x - P.volta.x, a.z - P.volta.z) < 0.5 && !!a.caverna, `${nome}: a corda subiu para a boca`);
  }
  const no = (j, i, d = 0) => { const n = D.nos[i], c = noDungeon(D, n.x + d, n.z); Object.assign(j, { x: n.x + d, z: n.z, y: c.y, chao: true }); };
  let nasceram = 0;
  for (const w of cr.ondas) {
    if (w.chefe) continue;
    no(a, w.no); no(b, w.no, 1.5);
    for (let t = 0; t < 6; t++) s.passo(0.05);
    nasceram += C.mobs.size;
    for (const e of [...C.mobs]) { if (Math.abs(noDungeon(D, e.x, e.z)?.y - e.y) > 0.05) nasceram = -1e9; s.ferir(e, 1e9, a); }
    for (let t = 0; t < 60; t++) s.passo(0.05); // os corpos somem e a vaga volta
  }
  ok(nasceram > 0 && cr.ondas.every((w) => w.feita !== false), `${nome}: ${nasceram} monstros nas ondas, todos no chão da grade`);
  no(a, chefe.no); no(b, chefe.no, 2);
  for (let t = 0; t < 6; t++) s.passo(0.05);
  const h = C.chefe;
  ok(h && h.bm === chefe.chefe, `${nome}: o chefe ${BOSSES_MUNDO[chefe.chefe].nome} nasceu`);
  if (!h) continue;
  s.eventos = [];
  s.ferir(h, h.vida + 10, a);
  for (const p of [a, b]) { const B = s.bauDaCorrida(C); Object.assign(p, { x: B.x + 0.5, z: B.z, y: B.y }); s.abrirBauDungeon(p.id); } // baú de verdade na sala do chefe (André 2026-12-09): cada um abre o seu
  ok(s.eventos.some((e) => e.t === 'dg_bau' && e.para === 'A') && a.prog.dg?.[G.id]?.v === 1, `${nome}: baú e vitória contada`);
  for (let t = 0; t < (CORRIDA.sair + 1) / 0.05; t++) s.passo(0.05);
  ok(!a.caverna && !s.alemDoSelo(a.x, a.z, a.y) && noTunel(T, a.x, a.z, 1), `${nome}: no fim volta para o túnel da gruta`);
}
