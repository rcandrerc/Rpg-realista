// Simulador das missões de reputação dos clãs aliados (André 2026-12-07: "crie um ambiente simulado como fez com os bots e
// refaça as 3 missões repetidas vezes, conserte as falhas e melhore o que puder... até não haver mais furos").
// Roda o servidor de verdade (shared/) numa Simulacao só desta máquina, com o relógio falso andando junto com o passo.
// Cada rodada sorteia (semente) o clã da Chama, o tipo, o nível do jogador, de onde ele aceita e o que dá errado no meio
// (morre, a internet cai, o servidor reinicia, ele para um tempo, o líder morre). Um robô jogador faz a missão do jeito
// do jogador (vai ao Ir, briga, acompanha) e no fim confere as regras que nunca podem quebrar.
// Uso: node ferramentas/simular-missoes/rodar.mjs [rodadas=6] [semente=1] [tipo=todos]   (SAIDA=arquivo.jsonl grava cada rodada)
import '../testes/_relogio-fixo.mjs';
import '../testes/_tudo-aberto.mjs';
import { appendFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, HEROI, DUNGEONS } from '../../shared/index.js';
import { noTunel } from '../../shared/caverna.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
import { progressoValido } from '../../shared/progresso.js';
import { zonaFechadaEm } from '../../shared/historia.js';
import { PACKS } from '../../shared/dados.js';
import { custoPack } from '../../shared/transporte.js';
import { guardar } from '../../shared/progresso.js';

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
  const longe = pick([5, 40, 150, 400]);
  const prob = (p) => rnd() < p;
  const mal = { morre: prob(0.25), queda: prob(0.2), reinicio: prob(0.15), parado: prob(0.25), liderMorre: prob(0.15) };
  const R = { sem, tipo, cla: cid, nv, longe, mal, fim: '', motivo: '', min: 0, furos: [], avisos: [], teleL: 0 };
  const furo = (m) => { if (!R.furos.includes(m)) R.furos.push(m); };
  let s = mundo(null);
  // o clã com material no baú (como no servidor de verdade): aí ele escolhe a rota que rende mais, não a mais perto
  if (rnd() < 0.6) for (const E of Object.values(s.clasNpc || {})) for (const k of Object.keys(PACKS)) for (const [m, q] of Object.entries(custoPack(k, 0))) guardar((E.bau ||= []), { k: m, n: q * 12 });
  for (let i = 0; i < 20 * (30 + rnd() * 120); i++) s.passo(DT); // a rotina dos bots anda um pouco (cada um no que estava fazendo)
  REPUTACAO.tipos = [tipo];
  let L = lider(s, cid);
  if (!L) { R.fim = 'sem-lider'; furo('o líder do clã não existe no mundo'); return R; }
  const avs = R.avisos, liga = (sim) => { const ev0 = sim.evento.bind(sim); sim.evento = (e) => { if (e.para === 'R' && e.t === 'aviso') avs.push(Math.round(sim.tempo) + ' ' + e.texto); return ev0(e); }; const tr = sim.teleRegAmiga?.bind?.(sim); };
  liga(s);
  // o jogador: corpo de verdade, a vida de quem tem equipamento do nível (x3 a base), dano do nível
  const a = rnd() * Math.PI * 2;
  const novoJ = (sim, prog) => {
    const j = sim.adicionarJogador('R', 'Robô', undefined, { conta: 777, progresso: prog }); j.criando = false; j.ciente = true;
    if (!prog) { j.prog.nivel = nv; if (!process.env.ABERTO) delete j.prog.hist; } // a névoa de verdade do nível (o _tudo-aberto abre tudo; André 2026-12-07 ficou preso na névoa)
    sim.aplicarStatus(j, true); j.vidaMax *= 3; j.vida = j.vidaMax;
    for (const o of sim.amigosIa) o.amigaEntrar?.('R', false);
    return j;
  };
  let j = novoJ(s, null);
  { const x = L.x + Math.cos(a) * longe, z = L.z + Math.sin(a) * longe; Object.assign(j, { x, z, y: s.terreno.altura(x, z), chao: true }); }
  const rep0 = s.repCom(j, cid).r;
  const err = s.aceitarMissaoRep(j, cid);
  if (err) { R.fim = 'recusou'; R.motivo = err; if (!/não está no mundo|ocupado em outro time/.test(err)) furo('aceitar recusou: ' + err); return R; }
  const A0 = { ...j.prog.repA }; R.tipo = tipo = A0.tipo;
  const dura = tipo === 'escolta' ? REPUTACAO.escolta.chegar + REPUTACAO.escolta.estrada : A0.dura;
  const tMax = (dura + 120) / DT;
  // quando cada coisa ruim acontece (em passos)
  const quando = (fr) => Math.floor((fr * 0.7 + 0.05) * Math.min(tMax, 20 * 900));
  const em = { morre: mal.morre ? quando(rnd()) : -1, queda: mal.queda ? quando(rnd()) : -1, reinicio: mal.reinicio ? quando(rnd()) : -1, parado: mal.parado ? quando(rnd()) : -1, liderMorre: mal.liderMorre ? quando(rnd()) : -1 };
  let nFim = 0, paradoAte = -1, foraAte = -1, guardado = null, t = 0, viuInfo = 0, preso = 0, ant = null;
  const ferirPerto = (raio, filtro) => { for (const e of s.inimigos) if (!e.morto && Math.hypot(e.x - j.x, e.z - j.z) < raio && filtro(e)) { s.ferir(e, Math.max(1, e.vidaMax / 6), j); return true; } return false; };
  const andar = (x, z, perto) => { const d = Math.hypot(x - j.x, z - j.z); if (d <= perto + 0.01) return true; const v = Math.min(HEROI.correr * DT, d - perto); j.x += (x - j.x) / d * v; j.z += (z - j.z) / d * v; if (!j.caverna) j.y = s.terreno.altura(j.x, j.z); j.chao = true; return false; };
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
    s.passo(DT);
    if (foraAte >= 0) continue;
    const A = j.prog.repA; if (!A) break; nFim = A.n | 0;
    if (j.morto || t < paradoAte) continue;
    // o que a tela mostra (o Ir) tem de ser número
    const I = s.missaoInfoRep(j, cid);
    if (!I || !Number.isFinite(I.x) || !Number.isFinite(I.z) || !Number.isFinite(I.sobra)) furo('o Ir/tempo da missão veio sem número');
    viuInfo++;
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
  return R;
}

let n = 0, ruins = 0;
for (let i = 0; i < N; i++) {
  const sem = SEM0 + i;
  let R;
  try { R = rodada(sem); } catch (e) { R = { sem, fim: 'erro', furos: ['exceção: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | ')], avisos: [] }; }
  n++; if (R.furos.length) ruins++;
  const lin = `${R.furos.length ? 'FURO' : 'ok  '} sem=${sem} ${R.tipo}/${R.cla} nv${R.nv} ${R.longe}m ${Object.entries(R.mal || {}).filter(([, v]) => v).map(([k]) => k).join('+') || 'limpa'} -> ${R.fim} ${R.min}min ${R.tipo === 'cacada' ? (R.n + ' ' + R.lugar) : R.lugar || ''} ${R.motivo}${R.furos.length ? '\n     ' + R.furos.join('\n     ') : ''}`;
  console.log(lin);
  if (R.furos.length) console.log('     avisos: ' + R.avisos.slice(-12).join(' | '));
  if (process.env.SAIDA) appendFileSync(process.env.SAIDA, JSON.stringify(R) + '\n');
}
console.log(`FIM ${n} rodadas, ${ruins} com furo`);
