// Simulador das missões de reputação dos clãs aliados (André 2026-12-07: "crie um ambiente simulado como fez com os bots e
// refaça as 3 missões repetidas vezes, conserte as falhas e melhore o que puder... até não haver mais furos").
// Roda o servidor de verdade (shared/) numa Simulacao só desta máquina, com o relógio falso andando junto com o passo.
// Cada rodada sorteia (semente) o clã da Chama, o tipo, o nível do jogador, de onde ele aceita e o que dá errado no meio
// (morre, a internet cai, o servidor reinicia, ele para um tempo, o líder morre). Um robô jogador faz a missão do jeito
// do jogador (vai ao Ir, briga, acompanha) e no fim confere as regras que nunca podem quebrar.
// Uso: node ferramentas/simular-missoes/rodar.mjs [rodadas=6] [semente=1] [tipo=todos]   (SAIDA=arquivo.jsonl grava cada rodada)
import '../testes/_relogio-fixo.mjs';
import '../testes/_tudo-aberto.mjs';
import '../testes/_com-mata.mjs'; // 2026-12-19: as nativas saíram do jogo; as missões simuladas seguem no mapa de antes (com árvore)
import { appendFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, HEROI, DUNGEONS } from '../../shared/index.js';
import { noTunel } from '../../shared/caverna.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
import { progressoValido } from '../../shared/progresso.js';
import { zonaFechadaEm } from '../../shared/historia.js';
import { PACKS } from '../../shared/dados.js';
import { custoPack } from '../../shared/transporte.js';
import { guardar } from '../../shared/progresso.js';
import { fundoAgua } from '../../shared/transporte.js';

const SO_MAL = process.env.MAL ? process.env.MAL.split(',') : null; // MAL=quebra,geada: só essas coisas ruins
const N = Number(process.argv[2] || 6), SEM0 = Number(process.argv[3] || 1), SO = process.argv[4] && process.argv[4] !== 'todos' ? process.argv[4] : null;
const DT = 0.05, CHAMA = CLAS_NPC.filter((C) => C.raca === 'chama');
let sorte = 1; const rnd = () => { sorte = (sorte + 0x6d2b79f5) | 0; let t = Math.imul(sorte ^ (sorte >>> 15), 1 | sorte); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
Math.random = rnd; // a sorte do mundo inteiro sai da semente: rodada repetível
const pick = (a) => a[Math.floor(rnd() * a.length)];

function mundo(est) {
  const s = new Simulacao(MAPA_CLAREIRA);
  s.carregarClasNpc(est ?? null);
  const z = s.adicionarJogador('Z', 'Zé', undefined, { conta: 699 }); z.criando = false; z.ciente = true; // os bots nascem com alguém no mundo
  Object.assign(z, { x: -900, z: -900 }); // longe de tudo
  for (const x of s.amigosIa) x.amigaEntrar?.('Z', false);
  return s;
}
const lider = (s, cid) => s.amigosIa.find((y) => y.AMIGA.id === CLAS_NPC.find((C) => C.id === cid).lider)?.amiga;

function rodada(sem) {
  sorte = sem * 7919;
  let tipo = SO || pick(['cacada', 'dungeon', 'escolta']); const C = pick(CHAMA), cid = C.id;
  const nv = tipo === 'dungeon' ? 15 + Math.floor(rnd() * 50) : 5 + Math.floor(rnd() * 60);
  if (process.env.PVP && tipo === 'escolta') { /* rota fora da zona segura (Nv 42+: a névoa da Geada abre) */ } const nvPvp = process.env.PVP && tipo === 'escolta' ? 42 + Math.floor(rnd() * 40) : 0;
  const longe = pick([5, 40, 150, 400, 1200]);
  const prob = (p) => rnd() < p;
  const mal = { morre: prob(0.25), queda: prob(0.2), reinicio: prob(0.15), parado: prob(0.25), liderMorre: prob(0.15),
    // 2026-12-09 (André: "bota várias situações diferentes"): mais coisas ruins
    quebra: prob(0.3), geada: prob(0.3), semMaterial: prob(0.2), semConserto: prob(0.3), dois: prob(0.35), timeMisto: prob(0.35), wipe: prob(0.3), emCaravana: prob(0.4) };
  if (SO_MAL) for (const k of Object.keys(mal)) mal[k] = SO_MAL.includes(k);
  const R = { sem, tipo, cla: cid, nv: nvPvp || nv, longe, mal, fim: '', motivo: '', min: 0, furos: [], avisos: [], teleL: 0 };
  const furo = (m) => { if (!R.furos.includes(m)) R.furos.push(m); };
  let s = mundo(null);
  // o clã com material no baú (como no servidor de verdade): aí ele escolhe a rota que rende mais, não a mais perto
  if (rnd() < 0.6) for (const E of Object.values(s.clasNpc || {})) for (const k of Object.keys(PACKS)) for (const [m, q] of Object.entries(custoPack(k, 0))) guardar((E.bau ||= []), { k: m, n: q * 12 });
  if (mal.semMaterial) { const E = s.clasNpc[cid]; if (E) { E.bau = (E.bau || []).map(() => null); E.cofre = 0; } const L0 = lider(s, cid); if (L0) { L0.prog.ouro = 0; L0.prog.mochila = L0.prog.mochila.map(() => null); L0.prog.carrinho = null; } }
  for (let i = 0; i < 20 * (30 + rnd() * 120); i++) s.passo(DT); // a rotina dos bots anda um pouco (cada um no que estava fazendo)
  // 2026-12-09: o clã no meio de uma caravana NORMAL dele (packs no carrinho, recrutas carregando), como no servidor de verdade
  if (mal.emCaravana) { const E = s.clasNpc[cid]; if (E) E.carT = 0; for (let i = 0; i < 20 * 60 * 20 && !(E?.car && ['ir', 'entregar'].includes(E.car.fase)); i++) s.passo(DT); R.car0 = E?.car ? E.car.fase + ' ' + (E.car.feitos | 0) + ' packs' : 'nenhuma'; }
  REPUTACAO.tipos = [tipo];
  let L = lider(s, cid);
  if (!L) { R.fim = 'sem-lider'; furo('o líder do clã não existe no mundo'); return R; }
  const avs = R.avisos, liga = (sim) => { const ev0 = sim.evento.bind(sim); sim.evento = (e) => { if (e.para === 'R' && e.t === 'aviso') avs.push(Math.round(sim.tempo) + ' ' + e.texto); return ev0(e); }; const dv = sim.danoVeiculo.bind(sim); sim.danoVeiculo = (o, k, n, de) => { if (de && !de.sim && o?.id === lider(sim, cid)?.id) { R.reais = (R.reais | 0) + 1; R.quem = de.nome; } return dv(o, k, n, de); }; };
  liga(s);
  // o jogador: corpo de verdade, a vida de quem tem equipamento do nível (x3 a base), dano do nível
  const a = rnd() * Math.PI * 2;
  const novoJ = (sim, prog) => {
    const j = sim.adicionarJogador('R', 'Robô', undefined, { conta: 777, progresso: prog }); j.criando = false; j.ciente = true;
    if (!prog) { j.prog.nivel = nvPvp || nv; if (!process.env.ABERTO) delete j.prog.hist; } // a névoa de verdade do nível (o _tudo-aberto abre tudo; André 2026-12-07 ficou preso na névoa)
    sim.aplicarStatus(j, true); j.vidaMax *= 3; j.vida = j.vidaMax;
    for (const o of sim.amigosIa) o.amigaEntrar?.('R', false);
    return j;
  };
  // 2026-12-09: o líder em lugares diferentes (Aurora, Pedrão, Malaquias, ilhas...): a rota sai de onde ele está, como no jogo
  if (tipo === 'escolta' && rnd() < 0.8) { const m = pick(s.mercadoresPack()), x = m.x + 8, z = m.z + 8; Object.assign(L, { x, z, y: s.terreno.altura(x, z), veiculo: null }); R.de = m.nome.split(',')[0]; }
  let j = novoJ(s, null);
  { const x = L.x + Math.cos(a) * longe, z = L.z + Math.sin(a) * longe; Object.assign(j, { x, z, y: s.terreno.altura(x, z), chao: true }); }
  const rep0 = s.repCom(j, cid).r;
  // o irmão (outro jogador) e outro líder bot da Chama no time de R antes de aceitar: os dois têm de sair (André 2026-12-09)
  let J2 = null, Lo = null;
  if (mal.dois || mal.timeMisto) { J2 = s.adicionarJogador('R2', 'Irmão', undefined, { conta: 778 }); J2.criando = false; J2.ciente = true; J2.prog.nivel = nv; Object.assign(J2, { x: j.x + 2, z: j.z, y: s.terreno.altura(j.x + 2, j.z) }); for (const o of s.amigosIa) o.amigaEntrar?.('R2', false); }
  if (mal.timeMisto) {
    const T = { lider: j.id, membros: [j.id, J2.id] }; j.time = J2.time = T; (s.times ||= new Set()).add(T); s.mudouTime?.(T);
    const xo = s.amigosIa.find((y) => { const C2 = CHAMA.find((K) => K.lider === y.AMIGA.id); return C2 && C2.id !== cid && y.amiga && !y.amiga.morto && !y.amiga.time && !y.amiga.caverna && !y.amiga.corrida; });
    if (xo && xo.trocarDonoAmiga?.(j.id) && xo.entrarTimeAmiga(xo.amiga, j)) Lo = xo.amiga;
  }
  const err = s.aceitarMissaoRep(j, cid);
  if (!err && mal.timeMisto) {
    if (J2.time && J2.time === j.time) furo('o outro jogador ficou no time da missão');
    if (Lo && Lo.time && Lo.time === j.time) furo('o líder bot de outro clã ficou no time da missão');
    if (!(L.time && L.time === j.time)) furo('o líder aliado não entrou no time');
  }
  if (!err && mal.dois) {
    const e2 = s.aceitarMissaoRep(J2, cid);
    if (!e2) furo('o 2º jogador aceitou missão com o mesmo clã ao mesmo tempo');
    else R.avisos.push('R2: ' + e2);
    if (J2.prog.repA) s.fimMissaoRep(J2, false, 'sim');
  }
  if (err) { R.fim = 'recusou'; R.motivo = err; if (!/não está no mundo|ocupado em outro time/.test(err)) furo('aceitar recusou: ' + err); return R; }
  const A0 = { ...j.prog.repA }; R.tipo = tipo = A0.tipo;
  R.pvp = s.clasNpc[cid]?.car?.pvp ? 1 : 0;
  { const K = s.clasNpc[cid]?.car, ms = s.mercadoresPack(), PA = ms.find((m) => m.id === K?.A), PB = ms.find((m) => m.id === K?.B); R.rota = PA && PB ? `${PA.nome.split(',')[0]}>${PB.nome.split(',')[0]} ${Math.round(Math.hypot(PA.x - PB.x, PA.z - PB.z))}m` : '-'; }
  const dura = tipo === 'escolta' ? REPUTACAO.escolta.chegar + REPUTACAO.escolta.estrada : A0.dura;
  const tMax = (dura + 120) / DT;
  // quando cada coisa ruim acontece (em passos)
  const quando = (fr) => Math.floor((fr * 0.7 + 0.05) * Math.min(tMax, 20 * 900));
  const em = { morre: mal.morre ? quando(rnd()) : -1, queda: mal.queda ? quando(rnd()) : -1, reinicio: mal.reinicio ? quando(rnd()) : -1, parado: mal.parado ? quando(rnd()) : -1, liderMorre: mal.liderMorre ? quando(rnd()) : -1 };
  const em2 = { fase: pick(['fazer', 'ir', 'entregar', 'carro']), quebra: (20 + rnd() * 120) / DT, geada: quando(rnd()) * 0.3, wipe: quando(rnd()) * 0.2 };
  let nFim = 0, paradoAte = -1, foraAte = -1, guardado = null, t = 0, viuInfo = 0, preso = 0, ant = null;
  const ferirPerto = (raio, filtro) => { for (const e of s.inimigos) if (!e.morto && Math.hypot(e.x - j.x, e.z - j.z) < raio && filtro(e)) { s.ferir(e, Math.max(1, e.vidaMax / 6), j); return true; } return false; };
  // 2026-12-09 (André: "no jogo sempre dá B.O."): o robô anda como o jogador, batendo em casa, pedra, cerca e beira de rio
  // (moverJogador, o mesmo do servidor); travou, tenta de lado (como quem contorna no joystick). ATRAVESSA=1: o jeito antigo
  let desvio = 0;
  const andar = (x, z, perto) => {
    const d = Math.hypot(x - j.x, z - j.z); if (d <= perto + 0.01) return true; const v = Math.min(HEROI.correr * DT, d - perto);
    if (process.env.ATRAVESSA || j.caverna) { j.x += (x - j.x) / d * v; j.z += (z - j.z) / d * v; if (!j.caverna) j.y = s.terreno.altura(j.x, j.z); j.chao = true; return false; }
    const a0 = Math.atan2(x - j.x, z - j.z);
    for (const g of desvio ? [desvio, 0, -desvio] : [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5]) {
      const x0 = j.x, z0 = j.z; s.moverJogador(j, Math.sin(a0 + g) * v, Math.cos(a0 + g) * v);
      if (Math.hypot(j.x - x0, j.z - z0) > v * 0.5) { if (g) desvio = g; else if (desvio && rnd() < 0.05) desvio = 0; R.passos = (R.passos | 0) + 1; return false; }
    }
    desvio = 0; R.batidas = (R.batidas | 0) + 1; return false;
  };
  // dungeon: o caminho pelo labirinto
  let D = null, viz = null, aqui = 0, plano = null;
  const G = tipo === 'dungeon' ? DUNGEONS.find((o) => o.id === A0.dg) : null;
  if (G) { D = DUNGEONS_GRADE.find((g) => g.id === A0.dg); viz = new Map(); for (const e of D.arestas) { (viz.get(e.a) || viz.set(e.a, []).get(e.a)).push(e.b); (viz.get(e.b) || viz.set(e.b, []).get(e.b)).push(e.a); } }
  const caminho = (a0, b) => { const de = new Map([[a0, null]]), f = [a0]; while (f.length) { const u = f.shift(); if (u === b) break; for (const v of viz.get(u) || []) if (!de.has(v)) { de.set(v, u); f.push(v); } } const r = []; for (let u = b; u != null; u = de.get(u)) r.unshift(u); return r; };
  let tunelS = 0, pocoOk = false, ultimo = null;
  for (; t < tMax; t++) {
    // coisas ruins
    if (t === em.morre && !j.morto) { s.ferir(j, j.vida + 1e6, { id: 'lobo', tipo: 'inimigo', x: j.x, z: j.z }); }
    if (t === em.liderMorre && L && !L.morto && !L.caverna) { s.ferir(L, L.vida + 1e6, { id: 'lobo', tipo: 'inimigo', x: L.x, z: L.z }); }
    if (t === em.parado) paradoAte = t + Math.floor((30 + rnd() * 60) / DT);
    if (t === em.queda && !j.caverna) { guardado = JSON.parse(JSON.stringify(j.prog)); const p = { x: j.x, z: j.z }; s.removerJogador('R'); foraAte = t + Math.floor(20 / DT); guardado._p = p; }
    if (t === foraAte) { const p = guardado._p; delete guardado._p; j = novoJ(s, progressoValido(guardado)); Object.assign(j, { x: p.x, z: p.z, y: s.terreno.altura(p.x, p.z) }); foraAte = -1; }
    if (t === em.reinicio && foraAte < 0 && !j.caverna) { // o servidor reinicia: o mundo novo, o clã salvo, o jogador entra de novo
      const prog = progressoValido(JSON.parse(JSON.stringify(j.prog))), est = JSON.parse(JSON.stringify(s.clasNpc)), p = { x: j.x, z: j.z };
      s = mundo(est); liga(s); for (let i = 0; i < 20 * 10; i++) s.passo(DT);
      L = lider(s, cid); j = novoJ(s, prog); Object.assign(j, { x: p.x, z: p.z, y: s.terreno.altura(p.x, p.z) });
    }
    if (tipo === 'escolta' && L && foraAte < 0) {
      const K = s.clasNpc[cid]?.car, c = L.prog?.carrinho;
      // André 2026-12-09 ("o que mais dá problema são os carrinhos quebrados no PvP"): quebra em qualquer fase (fazendo pack,
      // indo, entregando), antes ou depois de você chegar, até 3 vezes na mesma missão
      if (mal.quebra && (R.quebras | 0) < 3 && K && K.fase !== 'fim' && (t > em2.quebra || K.fase === em2.fase) && c && !c.quebrado && !(K.fase === 'entregar' && (K.entregues | 0) > 0)) { s.danoVeiculo(L, 'carrinho', 1e6, { nome: 'Geada', sim: 1 }); R.quebrou = 1; R.quebras = (R.quebras | 0) + 1; R.fasesQ = (R.fasesQ || []).concat(K.fase + (j.prog.repA?.perto ? '' : '(antes de chegar)')); em2.fase = null; em2.quebra = t + (40 + rnd() * 120) / DT; if (rnd() < 0.4) em2.quebra = 1e12; }
      // nunca parado calado: quebrado há mais que o prazo de conserto (+15 s) e a missão ainda ativa = furo
      if (c?.quebrado && c.chao && j.prog.repA) { R.qT ??= t; if ((t - R.qT) * DT > (REPUTACAO.escolta.conserto || 120) + 15) furo('carrinho quebrado e a missão parada sem fim nem aviso'); } else R.qT = null;
      if (mal.geada && K?.fase === 'ir' && t > em2.geada && t < em2.geada + 90 / DT && t % 40 === 0 && c && !c.quebrado && L.veiculo === 'carrinho') { s.danoVeiculo(L, 'carrinho', 60 + rnd() * 80, { nome: 'Varek', sim: 1 }); R.golpes = (R.golpes | 0) + 1; if (c.quebrado) R.quebrou = 1; } // golpes de bots Geada a cada 2 s por 90 s
      // o robô conserta (se tem material) quando o carrinho quebrou
      if (c?.quebrado && c.chao && j.prog.repA && !j.morto && t >= paradoAte) {
        if (!mal.semConserto && !R.matDado) { guardar(j.prog.mochila, { k: 'lenha', n: 8 }); guardar(j.prog.mochila, { k: 'barra_ferro', n: 1 }); R.matDado = 1; }
        if (Math.hypot(c.chao.x - j.x, c.chao.z - j.z) <= 6) { R.qViu ??= t; if (t - R.qViu > 3 / DT && t % 20 === 0) { /* 3 s: o tempo de ver o aviso e tocar */ const e = s.consertarCarrinhoRep(j); if (!e) { R.consertou = (R.consertou | 0) + 1; R.qViu = null; } else if (!/Pra consertar/.test(e)) R.avisos.push('conserto: ' + e); } }
        else { andar(c.chao.x, c.chao.z, 5); s.passo(DT); continue; }
      }
    }
    // a dungeon inteira morre (wipe): todo mundo da corrida cai até acabar as vidas
    if (tipo === 'dungeon' && mal.wipe && j.corrida && t > em2.wipe && t % 20 === 0) { const Cr = s.corridas.get(j.corrida); for (const id of Cr?.membros || []) { const b = s.jogadores.get(id); if (b && !b.morto) s.ferir(b, b.vida + 1e7, { id: 'chefe', tipo: 'inimigo', x: b.x, z: b.z }); } R.wipe = (R.wipe | 0) + 1; }
    if (process.env.LOGK && t % 20 === 0) { const K = s.clasNpc[cid]?.car, c = L?.prog?.carrinho; const k = K ? `${K.fase} feitos=${K.feitos} ent=${K.entregues} ok=${K.ok} emp=${K.empacou} cart=${c?.packs?.length}${c?.quebrado ? 'Q' : ''}${c?.chao ? 'chao' : ''} costas=${L.prog.pack?.k || '-'} veic=${L.veiculo} chaoPacks=${(s.packsCaravana?.(K.id) || []).length} dL=${Math.round(Math.hypot(j.x - L.x, j.z - L.z))}` : 'sem K'; if (k !== R.ultK) { console.log('K', Math.round(s.tempo), k); R.ultK = k; } }
    s.passo(DT);
    if (foraAte >= 0) continue;
    const A = j.prog.repA; if (!A) break; nFim = A.n | 0;
    if (j.morto || t < paradoAte) continue;
    // o que a tela mostra (o Ir) tem de ser número
    const I = s.missaoInfoRep(j, cid);
    if (!I || !Number.isFinite(I.x) || !Number.isFinite(I.z) || !Number.isFinite(I.sobra)) furo('o Ir/tempo da missão veio sem número');
    viuInfo++;
    if (tipo === 'escolta' && L?.veiculo === 'carrinho' && fundoAgua(L.x, L.z) > 1.2) furo(`o carrinho entrou no mar (${Math.round(L.x)}, ${Math.round(L.z)})`);
    if (tipo === 'cacada') {
      if (andar(A.x, A.z, 3)) { if (t % 4 === 0) ferirPerto(A.r + 8, (e) => e.tipo === A.b); }
      else if (t % 10 === 0) ferirPerto(6, (e) => e.alvo === j.id); // briga no caminho com quem ataca
    } else if (tipo === 'escolta') {
      // André 2026-12-07: o clã fez pack numa área ainda na névoa para ele. Os packs, a entrega e o Ir só onde a névoa já abriu
      const K = s.clasNpc[cid]?.car, ms = s.mercadoresPack();
      for (const P of [ms.find((m) => m.id === K?.A), ms.find((m) => m.id === K?.B), I]) if (P && zonaFechadaEm(j.prog, P.x, P.z)) furo(`escolta na névoa do jogador (Nv ${j.prog.nivel}): ${zonaFechadaEm(j.prog, P.x, P.z).id}`);
      if (!A.perto) { if (andar(I.x, I.z, 3)) andar(L.x, L.z, 3); }
      else { andar(L.x, L.z, 4); if (t % 4 === 0) ferirPerto(14, (e) => e.sp?.missao === 'rep:R' || e.alvo === j.id); }
    } else if (tipo === 'dungeon') {
      const T = G.T;
      if (!j.caverna && !j.corrida) { // vai até a boca e desce o túnel
        const p0 = T.amostras[0];
        { const pa = T.amostras[Math.min(T.amostras.length - 1, Math.floor(tunelS / (T.def.passo || 1)))]; if (tunelS > 0 && Math.hypot(pa.x - j.x, pa.z - j.z) > 30) tunelS = 0; } // caiu e renasceu longe: desce de novo
        if (tunelS > 0 || andar(p0.x, p0.z, 2.5)) { const p = T.amostras[Math.min(T.amostras.length - 1, Math.floor(tunelS / (T.def.passo || 1)))]; tunelS = Math.min(tunelS + HEROI.correr * DT, G.porta - 0.6); /* o selo é parede: para na frente dele */ Object.assign(j, { x: p.x, z: p.z, y: p.y, chao: true }); }
      } else if (j.corrida) {
        if (ultimo && Math.hypot(ultimo.x - j.x, ultimo.z - j.z) > 8) plano = null;
        const Cr = s.corridas.get(j.corrida);
        // o poço (Coração de Cristal): da frente do selo desce pela boca do poço até o salão 1
        const Pc = D.poco;
        if (Pc && !pocoOk && (j.pocoT || 0) > s.tempo) { pocoOk = true; plano = null; ultimo = null; }
        if (Pc && !pocoOk) { const q = Pc.desce; if (!pocoOk) { const d = Math.hypot(q.x - j.x, q.z - j.z); if (d > 0.3) { const v = Math.min(HEROI.correr * DT, d); j.x += (q.x - j.x) / d * v; j.z += (q.z - j.z) / d * v; j.y = q.y; } continue; } }
        const perto0 = () => { let b = 0, bd = Infinity; D.nos.forEach((n, i) => { const d = Math.hypot(n.x - j.x, n.z - j.z) + Math.abs((n.y ?? j.y) - j.y) * 3; if (d < bd) { bd = d; b = i; } }); return b; };
        if (plano && ultimo && Math.hypot(ultimo.x - j.x, ultimo.z - j.z) > 8) plano = null; // caiu e renasceu na fogueira: refaz o caminho dali
        if (!plano) { const ini = perto0(); plano = []; let de = ini; for (const w of G.corrida.ondas) { const c = caminho(de, w.no); plano.push(...(plano.length ? c.slice(1) : c)); de = w.no; } aqui = 0; }
        if (t % 4 === 0) for (const e of [...(Cr?.mobs || [])]) if (!e.morto && Math.hypot(e.x - j.x, e.z - j.z) < 14) { s.ferir(e, e === Cr.chefe ? e.vidaMax / 40 : 1e9, j); break; }
        const vivos = [...(Cr?.mobs || [])].some((e) => !e.morto && Math.hypot(e.x - j.x, e.z - j.z) < 14);
        ultimo = { x: j.x, z: j.z };
        if (!vivos && aqui < plano.length) { const n = D.nos[plano[aqui]], d = Math.hypot(n.x - j.x, n.z - j.z); if (d < 1) aqui++; else { const v = Math.min(HEROI.correr * DT, d), x = j.x + (n.x - j.x) / d * v, z = j.z + (n.z - j.z) / d * v, q = noDungeon(D, x, z); Object.assign(j, { x, z, y: q ? q.y : j.y, chao: true }); } }
      }
    }
    // preso: 3 min parado sem a missão andar (o robô não consegue fazer nada)
    const k = `${Math.round(j.x)},${Math.round(j.z)},${A.n | 0},${A.perto ? 1 : 0},${A.emb | 0},${j.corrida || ''}`;
    if (k === ant) preso++; else { preso = 0; ant = k; }
    if (preso > 20 * 180 && process.env.DEP) { /* DEP=1: onde o robô travou */ const Cr = s.corridas?.get(j.corrida); console.log('DEP', JSON.stringify({ nev: zonaFechadaEm(j.prog, j.x, j.z)?.id, nevN: (() => { const n = D.nos[plano?.[aqui]]; return n ? [zonaFechadaEm(j.prog, n.x, n.z)?.id, n.x | 0, n.z | 0] : null; })(), x: j.x, y: j.y, z: j.z, cav: !!j.caverna, cr: j.corrida, aqui, plano: plano?.length, onda: Cr?.onda, mobs: [...(Cr?.mobs || [])].filter((e) => !e.morto).map((e) => [e.tipo, Math.round(e.x), Math.round(e.y), Math.round(e.z), e.vida | 0]).slice(0, 6), L: [L.x | 0, L.y | 0, L.z | 0, L.corrida] })); }
    if (preso > 20 * 180) { furo(`travou: 3 min sem nada andar (${tipo}, ${A.perto ? 'perto' : 'indo'}, fase ${s.clasNpc[cid]?.car?.fase || '-'})`); break; }
  }
  R.min = +(t * DT / 60).toFixed(1);
  R.n = `${nFim}/${A0.meta}`; R.lugar = A0.lugar;
  const A = j.prog.repA, cumpriu = avs.some((x) => /Missão cumprida/.test(x)), falhou = avs.filter((x) => /Missão falhou/.test(x));
  R.fim = A ? 'nao-acabou' : cumpriu ? 'cumpriu' : falhou.length ? 'falhou' : 'sumiu';
  R.motivo = falhou[0]?.replace(/^\d+ /, '') || '';
  if (A) furo('a missão não acabou no tempo dela');
  if (!A && !cumpriu && !falhou.length) furo('acabou sem a janela de Missão concluída/falhou');
  if (falhou.length + (cumpriu ? 1 : 0) > 1) furo('mais de uma janela de fim');
  const ganho = s.repCom(j, cid).r - rep0;
  if (cumpriu && ganho !== (REPUTACAO.missao[tipo] | 0)) furo(`cumpriu e ganhou ${ganho} (devia ${REPUTACAO.missao[tipo]})`);
  if (!cumpriu && ganho !== 0) furo(`não cumpriu e ganhou ${ganho}`);
  for (let i = 0; i < 20 * 5; i++) s.passo(DT);
  L = lider(s, cid);
  if (!A && L?.time && L.time === j.time) furo('o líder ficou no time depois do fim');
  if (!A && s.inimigos.some((e) => e.sp?.missao === 'rep:R')) furo('sobrou monstro da emboscada no mundo');
  if (!A && s.clasNpc[cid]?.car?.missao && !s.clasNpc[cid].car.solta) furo('a caravana da missão ficou esperando para sempre');
  // rodada limpa (nada deu errado) tem de cumprir
  const limpa = !Object.values(mal).some(Boolean);
  if (limpa && !cumpriu) furo('rodada limpa não cumpriu: ' + (R.motivo || R.fim));
  R.limpa = limpa;
  if (R.quebrou && !avs.some((x) => /quebrou/i.test(x))) furo('o carrinho quebrou e o jogador não recebeu aviso');
  if (R.quebrou && !mal.semConserto && !R.consertou && !cumpriu && /consertado/.test(R.motivo)) furo('tinha material e não conseguiu consertar');
  if (R.quebrou && mal.semConserto && cumpriu) R.avisos.push('cumpriu mesmo sem consertar');
  R.extra = [R.quebrou ? 'quebrou ' + (R.quebras | 0) + 'x em ' + (R.fasesQ || []).join('/') : '', R.golpes ? R.golpes + ' golpes' : '', R.consertou ? 'consertou' : '', R.wipe ? 'wipe' : '', R.batidas > 400 ? 'robô bateu ' + Math.round(R.batidas / 20) + ' s' : '', R.car0 ? 'clã em caravana: ' + R.car0 : '', R.pvp ? 'PvP' : '', R.de ? 'líder em ' + R.de : '', R.rota, R.reais ? R.reais + ' golpes reais de ' + R.quem : ''].filter(Boolean).join(',');
  if (J2) s.removerJogador?.('R2');
  return R;
}

let n = 0, ruins = 0;
for (let i = 0; i < N; i++) {
  const sem = SEM0 + i;
  let R;
  try { R = rodada(sem); } catch (e) { R = { sem, fim: 'erro', furos: ['exceção: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | ')], avisos: [] }; }
  n++; if (R.furos.length) ruins++;
  const lin = `${R.furos.length ? 'FURO' : 'ok  '} sem=${sem} ${R.tipo}/${R.cla} nv${R.nv} ${R.longe}m ${Object.entries(R.mal || {}).filter(([, v]) => v).map(([k]) => k).join('+') || 'limpa'} -> ${R.fim} ${R.min}min${R.extra ? ' [' + R.extra + ']' : ''} ${R.tipo === 'cacada' ? (R.n + ' ' + R.lugar) : R.lugar || ''} ${R.motivo}${R.furos.length ? '\n     ' + R.furos.join('\n     ') : ''}`;
  console.log(lin);
  if (R.furos.length) console.log('     avisos: ' + R.avisos.slice(-12).join(' | '));
  if (process.env.SAIDA) appendFileSync(process.env.SAIDA, JSON.stringify(R) + '\n');
}
console.log(`FIM ${n} rodadas, ${ruins} com furo`);
