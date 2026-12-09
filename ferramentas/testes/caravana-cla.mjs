// Caravana de pack do clã bot (André 2026-12-01): só o LÍDER faz pack; ele faz o carrinho com o material do Baú do Clã,
// dirige até o mercador, faz os packs e larga do lado; os recrutas carregam, escoltam e entregam; o ouro vai para o cofre.
// E o roubo pelo mundo: bot de guerra pega pack da outra raça no chão e bate no carrinho parado com pack.
// Uso: node ferramentas/testes/caravana-cla.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, CARAVANA, FERRAMENTAS_FAZENDA, VEICULOS } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { guardar, contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
E.m.length = 0; E.nv = 6; E.cofre = 1e6; E.prox = Date.now() + 1e9;
for (let i = 0; i < 3; i++) { const m = sortearRecruta(Math.random, CLA.tiers[0], 60, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
const mer = s.mercadoresPack(), A0 = mer.find((n) => n.id === 'm_metal'); // a Geada faz pack do lado dela (Juncal, André 2026-12-02)
const membros = () => s.amigosIa.filter((x) => x.amiga && x.AMIGA.id !== C.lider && E.m.some((m) => m.id === x.AMIGA.id));
const todos = [L, ...membros().map((x) => x.amiga)];
for (const [i, a] of todos.entries()) { a.x = A0.x + 3 + i; a.z = A0.z + 6; a.prog.nivel = 60; a.morto = false; a.ia.av = null; }
L.prog.vigor = { v: 100, t: Date.now() };
// material no baú: o carrinho (receita do jogador) + lenha para packs e galões + tecido
const b = (E.bau = Array(CLA.bauCla).fill(null));
for (const [k, q] of Object.entries(FERRAMENTAS_FAZENDA.carrinho.custo)) guardar(b, { k, n: q });
guardar(b, { k: 'lenha', n: 400 }); guardar(b, { k: 'tecido', n: 20 }); guardar(b, { k: 'carvao', n: 20 });
// as ordens dos recrutas priorizam o material do pack
ok(s.packAlvoNpc(L) && Object.keys(s.faltaPackNpc(C, E, L)).length > 0, `o líder sabe o pack que quer (${s.packAlvoNpc(L)}) e o que falta para ele`);
const guarda = s.guardaPackNpc(C, E, L);
ok(Object.keys(guarda).length > 2, `o baú guarda o material de ${CARAVANA.viagensMat} viagens (${JSON.stringify(guarda)})`);
// recruta do clã bot com ordem de farmar gasta o vigor até os 20%
{ const x = membros()[0], a = x.amiga; a.ia.levar = { r: 'lenha', item: 'lenha', nome: 'Lenha' }; a.prog.vigor = { v: 100, m: 100, t: Date.now() };
  ok(Math.round(x.vigorLivreAmiga(a)) === 80, `com ordem, o recruta usa o vigor até os 20% (${Math.round(x.vigorLivreAmiga(a))} livres)`); a.ia.levar = null; }
// começa (com o material do pack do Bráulio: os mercadores da Geada são o Malaquias e o Bráulio, André 2026-12-02)
guardar(b, { k: 'couro', n: 80 }); guardar(b, { k: 'carne', n: 20 });
E.carT = 0;
ok(s.caravanaClaNpc(C, E, L, s.amigosIa) === true && E.car, 'a caravana começou');
ok(contar(L.prog.mochila, 'carrinho') === 1 && contar(b, 'carrinho') === 0, 'o líder fez o carrinho com o material do baú');
let K = E.car; console.log('rota', K.A, '>', K.B, K.k, 'x', K.n, 'membros', K.membros.length);
ok(K.membros.length >= CARAVANA.min, 'recrutas na caravana');
// o que o clã gasta do cofre no meio (semente da fazenda e do plantio, pagarCofreNpc) não é da caravana
let gastoCofre = 0; { const pg = s.pagarCofreNpc.bind(s); s.pagarCofreNpc = (E2, L2, v) => { const c0 = E2.cofre | 0, r = pg(E2, L2, v); if (E2 === E) gastoCofre += c0 - (E2.cofre | 0); return r; }; }
const cofre0 = E.cofre; let fases = new Set(), passos = 0;
const t0 = performance.now();
while (E.car && passos < 20 * 60 * 30) { s.passo(1 / 20); passos++; fases.add(E.car?.fase); if (passos % 1200 === 0) s.caravanaClaNpc(C, E, L, s.amigosIa); }
// rota que empacou (o carrinho preso no relevo, ex.: m_lenha > m_conserva com só recrutas Nv 60, desde 2026-12-01 a
// caravana leva só os recrutas do clã): fica "quente" e a próxima caravana vai por outra; os packs feitos ficam no chão
if (K.empacou) {
  const k1 = K.A + '>' + K.B; console.log('empacou em', k1, '- tentando outra rota');
  ok(E.rotas?.[k1]?.quente > Date.now(), 'a rota que empacou ficou evitada');
  for (const [i, a] of todos.entries()) { a.x = A0.x + 3 + i; a.z = A0.z + 6; a.morto = false; a.ia.av = null; a.ia.caravana = null; }
  L.prog.vigor = { v: 100, t: Date.now() }; E.carT = 0; E.carChama = 0;
  ok(s.caravanaClaNpc(C, E, L, s.amigosIa) === true && E.car && E.car.A + '>' + E.car.B !== k1, `a 2ª caravana vai por outra rota (${E.carNao || (E.car && E.car.A + '>' + E.car.B)})`);
  K = E.car || K; passos = 0;
  while (E.car && passos < 20 * 60 * 30) { s.passo(1 / 20); passos++; fases.add(E.car?.fase); if (passos % 1200 === 0) s.caravanaClaNpc(C, E, L, s.amigosIa); }
}
const ms = performance.now() - t0;
console.log('fases', [...fases].join(','), 'passos', passos, 'feitos', K.feitos, 'entregues', K.entregues, 'ouro', K.ouro, `(${(ms / passos).toFixed(2)} ms/passo)`);
if (K.entregues < K.feitos) console.log('detalhe: empacou', !!K.empacou, 'ok', K.ok, 'líder', Math.round(L.x), Math.round(L.z), 'comb', Math.round(L.prog.carrinho?.comb || 0), 'packs no carrinho', L.prog.carrinho?.packs?.length, 'no chão', s.packsCaravana(K.id).length, 'galões', contar(L.prog.mochila, 'galao'), 'mortes', JSON.stringify(L.mortesSeg || null), 'perto', [...s.jogadores.values()].filter((o) => o.bot && s.racaDe(o) === 'chama' && Math.hypot(o.x - L.x, o.z - L.z) < 60).length);
if (E.car) { console.log('ficou em', E.car.fase, 'líder', Math.round(L.x), Math.round(L.z), L.veiculo, L.prog.carrinho); }
ok(K.feitos > 0, `o líder fez packs (${K.feitos})`);
{ const { capacidadeCarrinho } = await import('../../shared/transporte.js'), cap = capacidadeCarrinho(L.prog.carrinho);
  ok(K.feitos === cap + 1, `encheu o carrinho e as costas do líder (${K.feitos} packs, carrinho ${cap}, André 2026-12-02)`); }
ok(K.entregues === K.feitos && K.entregues > 0, `os recrutas entregaram tudo (${K.entregues}/${K.feitos})`);
s.caravanaClaNpc(C, E, L, s.amigosIa);
ok(!E.car && E.cofre === cofre0 + K.ouro - gastoCofre && K.ouro > 0, `ouro no cofre do clã (+${K.ouro}, sementes -${gastoCofre})`);
ok(E.rotas?.[K.A + '>' + K.B]?.r?.at(-1) === 1, 'a rota ficou na memória como boa');
{ const S = s.statsRotasNpc(E).find((r) => r.rota === K.A + '>' + K.B); // contador por rota (André 2026-12-09, só medir)
  ok(S && S.ini >= 1 && S.feitos === K.feitos && S.ent === K.entregues && S.ouro === K.ouro && S.rou === 0 && S.mortes === 0 && /^[SCIA]{2}$/.test(S.zona), `contador da rota: ${JSON.stringify(S)}`);
  const rt = s.retratoClasNpc().find((o) => o.id === C.id); ok(rt.rotasStats.length >= 1 && rt.comb && 'alcance' in rt.comb, 'o diagnóstico mostra o contador e o combustível'); }
ok(contar(L.prog.mochila, 'carrinho') === 1, 'o carrinho voltou para a mochila do líder');
ok(membros().every((x) => !x.amiga.ia.caravana), 'os recrutas saíram da caravana');

// ---------- roubo ----------
const chama = s.amigosIa.find((x) => x.amiga && x.amiga.bot && s.racaDe(x.amiga) === 'chama' && x.amiga.guerra);
if (!chama) console.log('(sem bot de guerra Chama para o teste de roubo)');
else {
  const r = chama.amiga; r.x = 500; r.z = -300; r.prog.pack = null; r.ia.caravana = null; r.time = null;
  s.packsChao = s.packsChao || []; r.morto = false; r.trava = 0; s.packNoChao({ k: 'lenha', ox: 20, oz: 10, ra: 'geada' }, r.x + 0.5, r.z);
  for (let i = 0; i < 200 && !r.prog.pack; i++) chama.rouboAmiga(r, 0.05); // só o roubo (sem o resto da cabeça dele, que pode ir brigar)
  ok(r.prog.pack?.k === 'lenha', 'o bot Chama pegou o pack Geada do chão');
  r.prog.pack = null;
  // carrinho parado da Geada com pack: o bot Chama bate até quebrar
  const Lc = L.prog.carrinho; L.veiculo = null; Lc.chao = { x: r.x + 1.5, z: r.z + 1, ry: 0 }; Lc.packs = [{ k: 'lenha', ox: 20, oz: 10, ra: 'geada' }]; Lc.quebrado = false; Lc.vida = VEICULOS.carrinho.vida;
  L.x = 9999; L.z = 9999; r.ia.rouboT = 0;
  let bateu = 0; for (let i = 0; i < 20 * 120 && !Lc.quebrado; i++) { if (chama.rouboAmiga(r, 0.05)) bateu++; s.tempo += 0.05; r.trava = 0; }
  ok(Lc.quebrado || Lc.vida < VEICULOS.carrinho.vida, `o bot Chama bateu no carrinho parado da Geada (vida ${Math.round(Lc.vida)}, quebrado ${!!Lc.quebrado})`);
  // vazio também (André 2026-12-07: "com ou sem pack"), a mesma regra do jogador (transporte.js veiculoAtacavel)
  Lc.packs = []; Lc.quebrado = false; Lc.vida = VEICULOS.carrinho.vida; r.ia.rouboT = 0; r.prog.pack = null; (s.packsChao ||= []).length = 0;
  for (let i = 0; i < 20 * 30 && Lc.vida >= VEICULOS.carrinho.vida; i++) { chama.rouboAmiga(r, 0.05); s.tempo += 0.05; r.trava = 0; }
  ok(Lc.vida < VEICULOS.carrinho.vida, `o bot Chama bate também no carrinho vazio da Geada (vida ${Math.round(Lc.vida)})`);
}
