// Robô jogador nas 3 missões do dia dos clãs aliados (André 2026-12-06: "corrige as 3 missões e faz um teste com as 3...
// cria um robô aí para fazer a missão e verificar se está tudo correto"). O robô aceita cada missão no Flame Guard
// (líder Dario) e faz do jeito do jogador, no servidor de verdade (s.passo), até a mensagem "Missão cumprida":
//  - Caçada: vai até a clareira e mata 20 do bicho pedido (ele, o líder do time e um que ele acertou e outro finalizou);
//  - Escolta: aceita de longe, corre até o ponto da missão (o mercador onde o líder faz os packs, parado) e depois segue o
//    líder até a entrega, em várias partes do mapa;
//  - Dungeon: entra na gruta (o Covil, antes do selo), o líder leva o time ao selo, e o time vence as ondas e o chefe.
// Uso: node ferramentas/testes/aliados-robo.mjs   (24/12: as 7 partes se dividem com aliados-robo-2.mjs, que rodam em
// paralelo na verificação do GitHub; ALIADOS_ROBO=todas roda as 7 aqui)
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, HEROI, DUNGEONS, CACA } from '../../shared/index.js';
import { noTunel } from '../../shared/caverna.js';
import { carrinhoNovo } from '../../shared/transporte.js';
import { DUNGEONS_GRADE, noDungeon, rotaNaDungeon } from '../../shared/dungeon.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const tipos0 = REPUTACAO.tipos;

function mundo() {
  const s = new Simulacao(MAPA_CLAREIRA);
  s.carregarClasNpc(null);
  const z = s.adicionarJogador('Z', 'Zé', undefined, { conta: 699 }); z.criando = false; z.ciente = true; // os bots nascem com alguém no mundo
  for (const x of s.amigosIa) x.amigaEntrar?.('Z', false);
  for (let i = 0; i < 20 * 30; i++) s.passo(0.05); // a rotina de todo mundo anda um pouco antes
  const C = CLAS_NPC.find((K) => K.id === 'chama'), L = s.amigosIa.find((y) => y.AMIGA.id === C.lider).amiga;
  const avs = []; const ev0 = s.evento.bind(s);
  s.evento = (e) => { if (e.para === 'R' && e.t === 'aviso') avs.push(e.texto); return ev0(e); };
  return { s, L, avs };
}
function robo(s, nv, x, z) {
  const j = s.adicionarJogador('R', 'Robô', undefined, { conta: 777 }); j.criando = false; j.ciente = true; j.prog.nivel = nv;
  j.vida = j.vidaMax = 1e9; for (const o of s.amigosIa) o.amigaEntrar?.('R', false);
  Object.assign(j, { x, z, y: s.terreno.altura(x, z), chao: true });
  return j;
}
// o robô corre (velocidade de herói) até o ponto; true = chegou
// (folga de 1 mm: chegando em linha reta, a conta de ponto flutuante pode parar a 3.0000000001 m e nunca "chegar")
const correr = (s, j, x, z, perto, dt) => { const d = Math.hypot(x - j.x, z - j.z); if (d <= perto + 1e-3) return true; const v = Math.min(HEROI.correr * dt, d - perto); j.x += (x - j.x) / d * v; j.z += (z - j.z) / d * v; j.y = s.terreno.altura(j.x, j.z); return false; };

const [PARTE_AR, DE_AR] = (process.env.ALIADOS_ROBO_PARTE || '1/2').split('/').map(Number);
let secao = -1; // 0 caçada, 1-5 as escoltas, 6 dungeon; a parte k roda as de número k-1, k-1+DE...
const minha = () => (++secao, process.env.ALIADOS_ROBO === 'todas' || secao % DE_AR === PARTE_AR - 1);

// 1) CAÇADA
if (minha()) {
  const { s, L, avs } = mundo();
  REPUTACAO.tipos = ['cacada'];
  const j = robo(s, 20, L.x + 3, L.z);
  const r = s.aceitarMissaoRep(j, 'chama'), A = j.prog.repA;
  ok(!r && A?.tipo === 'cacada' && L.time === j.time, `Caçada aceita: matar ${A?.meta} ${A?.b} em ${A?.lugar} (o Dario no time)`);
  let quem = 0, t = 0;
  for (; t < 20 * 60 * 20 && j.prog.repA; t++) {
    s.passo(0.05);
    if (!correr(s, j, A.x, A.z, 3, 0.05)) continue;
    if (t % 10) continue;
    const e = s.inimigos.find((o) => !o.morto && o.tipo === A.b && Math.hypot(o.x - A.x, o.z - A.z) < A.r);
    if (!e) continue;
    const k = quem++ % 3; // o robô mata; o Dario mata; o robô acerta e um estranho finaliza
    if (k === 0) s.ferir(e, 1e9, j);
    else if (k === 1) s.ferir(e, 1e9, L);
    else { s.ferir(e, 1, j); s.ferir(e, 1e9, { id: 'estranho', tipo: 'jogador', x: e.x, z: e.z, bot: true }); }
  }
  ok(!j.prog.repA && avs.some((a) => a.startsWith('Missão cumprida')), `Caçada cumprida em ${(t * 0.05 / 60).toFixed(1)} min de jogo (${quem} abates; ${avs.filter((a) => /Caçada:|Missão/.test(a)).slice(-3).join(' | ')})`);
}

// 2) ESCOLTA, saindo de vários lugares do mapa (o líder começa perto de um mercador; o robô aceita a até 500 m dele)
for (const [mx, dx] of [[null, 3], ['m_horta', 400], ['m_pedra', -500], ['m_conserva', 350], ['m_brasa', 80]]) {
  if (!minha()) continue;
  const { s, L, avs } = mundo();
  if (mx) { const m = s.mercadoresPack().find((o) => o.id === mx); Object.assign(L, { x: m.x + 8, z: m.z + 8, esc: null, chao: true, vy: 0, trava: 0, acao: null }); L.y = s.terreno.altura(L.x, L.z); L.ia.av = null; L.ia.viagem = null; for (let i = 0; i < 20 * 30; i++) s.passo(0.05); }
  REPUTACAO.tipos = ['escolta'];
  const j = robo(s, 40, L.x + dx, L.z), nome = mx || 'Clareira';
  L.prog.carrinho = { ...carrinhoNovo(), vida: 1 }; if (!L.prog.mochila.some((o) => o?.k === 'carrinho')) L.prog.mochila[L.prog.mochila.indexOf(null)] = { k: 'carrinho', n: 1 }; // o carrinho do clã já vinha quase quebrado (André 2026-12-06)
  const r = s.aceitarMissaoRep(j, 'chama'), A = j.prog.repA, K = s.clasNpc.chama.car;
  const cv = L.prog.carrinho;
  ok(!r && A?.tipo === 'escolta' && K?.missao && cv && !cv.quebrado && cv.vida === cv.vm, `Escolta (${nome}, robô a ${Math.abs(dx)} m): aceita, carrinho consertado (${cv?.vida}/${cv?.vm})`);
  let alvo0 = null, mexeu = 0, maxD = 0, t = 0;
  for (; t < 20 * 3600 && j.prog.repA; t++) {
    s.passo(0.05);
    if (!A.perto) { // vai ao ponto da missão (o que a tela mostra)
      const I = s.missaoInfoRep(j, 'chama'); if (alvo0 && Math.hypot(I.x - alvo0.x, I.z - alvo0.z) > 1) mexeu++; alvo0 = { x: I.x, z: I.z };
      if (correr(s, j, I.x, I.z, 3, 0.05)) correr(s, j, L.x, L.z, 3, 0.05);
    } else { correr(s, j, L.x, L.z, 4, 0.05); maxD = Math.max(maxD, Math.hypot(L.x - j.x, L.z - j.z)); }
  }
  ok(!j.prog.repA && avs.some((a) => a.startsWith('Missão cumprida')), `Escolta (${nome}): cumprida em ${(t * 0.05 / 60).toFixed(1)} min (${avs.filter((a) => /saiu|chegou|Emboscada|Missão/.test(a)).join(' | ')})`);
  ok(mexeu <= 2 && maxD < REPUTACAO.longe, `Escolta (${nome}): o ponto até o líder ficou parado (${mexeu} trocas) e o robô acompanhou a pé (até ${maxD.toFixed(0)} m)`);
}

// 3) DUNGEON: entra na gruta pelo Covil; o líder leva ao selo; ondas e chefe com o Dario junto
if (minha()) {
  const { s, L, avs } = mundo();
  REPUTACAO.tipos = ['dungeon'];
  const j = robo(s, 48, L.x + 3, L.z);
  const r = s.aceitarMissaoRep(j, 'chama'), A = j.prog.repA;
  const G = DUNGEONS.find((o) => o.id === A?.dg), T = G?.T, D = DUNGEONS_GRADE.find((g) => g.id === A?.dg);
  ok(!r && A?.tipo === 'dungeon' && G && L.time === j.time, `Dungeon aceita: ${A?.lugar} (o Dario no time)`);
  // o robô vai até a boca da gruta (o Ir; o Dario no time vem atrás sozinho) e desce o túnel
  { const p0 = T.amostras[0]; for (let k = 0; k < 20 * 600 && !correr(s, j, p0.x, p0.z, 1, 0.05); k++) s.passo(0.05); for (let k = 0; k < 20 * 5; k++) s.passo(0.05); }
  let s0 = 0, t = 0;
  for (; t < 20 * 120 && !j.caverna; t++) {
    const p = T.amostras[Math.min(T.amostras.length - 1, Math.floor(s0 / (T.def.passo || 1)))]; s0 += HEROI.correr * 0.05;
    Object.assign(j, { x: p.x, z: p.z, y: p.y, chao: true });
    s.passo(0.05);
  }
  // mundo separado (André 2026-12-09): no selo o passe da missão leva o time direto para o salão 1 da dungeon
  const n1 = D.nos[1];
  ok(j.caverna && j.corrida && A.cr === j.corrida && s.naDungeon(j) && Math.hypot(j.x - n1.x, j.z - n1.z) < n1.r + 1 && s0 < G.porta, `entrou no túnel, foi levado ao selo e para dentro da dungeon (andou ${s0.toFixed(0)} de ${G.porta} m; ${avs.filter((a) => /selo|Covil/.test(a)).join(' | ')})`);
  const Cr = s.corridas.get(j.corrida);
  // o Dario vem atrás sozinho (ele segue o time; no labirinto, aparece atrás de quem ele segue)
  // o robô anda pelo labirinto (de salão em salão pelos corredores, correndo, pela rota de célula em célula que os bots usam:
  // em linha reta ele raspava a parede, entrava na rocha e voltava para dentro sem sair do lugar; passo que cai na rocha vai
  // direto ao ponto da rota, que é célula livre) e mata o que aparece perto
  const viz = new Map(); for (const e of D.arestas) { (viz.get(e.a) || viz.set(e.a, []).get(e.a)).push(e.b); (viz.get(e.b) || viz.set(e.b, []).get(e.b)).push(e.a); }
  const caminho = (a, b) => { const de = new Map([[a, null]]), f = [a]; while (f.length) { const u = f.shift(); if (u === b) break; for (const v of viz.get(u) || []) if (!de.has(v)) { de.set(v, u); f.push(v); } } const r = []; for (let u = b; u != null; u = de.get(u)) r.unshift(u); return r; };
  let aqui = 1, passos = 0;
  const andarAte = (alvo) => { for (const i of caminho(aqui, alvo).slice(1)) { const n0 = D.nos[i], R = rotaNaDungeon(D, j, n0), pts = R ? R.pontos : [n0]; let ip = 0; for (let k = 0; k < 20 * 60; k++) { let n = pts[ip], d = Math.hypot(n.x - j.x, n.z - j.z); if (d < 1 && ip < pts.length - 1) { n = pts[++ip]; d = Math.hypot(n.x - j.x, n.z - j.z); } if (d < 1) break; const v = Math.min(HEROI.correr * 0.05, d); let x = j.x + (n.x - j.x) / d * v, z = j.z + (n.z - j.z) / d * v, q = noDungeon(D, x, z); if (!q && noDungeon(D, n.x, n.z)) { x = n.x; z = n.z; q = noDungeon(D, x, z); } Object.assign(j, { x, z, y: q ? q.y : j.y, chao: true }); s.passo(0.05); passos++; if (passos % 20 === 0) for (const e of [...Cr.mobs]) if (e !== Cr.chefe && Math.hypot(e.x - j.x, e.z - j.z) < 25) s.ferir(e, 1e9, j); } aqui = i; } };
  for (const w of G.corrida.ondas.filter((w) => !w.chefe)) { andarAte(w.no); for (let k = 0; k < 20 * 3; k++) { s.passo(0.05); if (k % 20 === 0) for (const e of [...Cr.mobs]) if (e !== Cr.chefe) s.ferir(e, 1e9, j); } }
  const CH = G.corrida.ondas.find((w) => w.chefe).no; andarAte(CH); for (let k = 0; k < 20 * 3; k++) s.passo(0.05);
  ok(L.corrida === j.corrida && Math.hypot(L.x - j.x, L.z - j.z) < 15, `o Dario entrou sozinho atrás e veio junto até o chefe (a ${Math.hypot(L.x - j.x, L.z - j.z).toFixed(0)} m; ${(passos * 0.05 / 60).toFixed(1)} min andando)`);
  ok(!!Cr.chefe, `o chefe da ${A.lugar} nasceu`);
  if (Cr.chefe) s.ferir(Cr.chefe, Cr.chefe.vida + 10, j);
  for (let k = 0; k < 20 * 3 && j.prog.repA; k++) s.passo(0.05);
  ok(!j.prog.repA && avs.some((a) => a.startsWith('Missão cumprida')), `Dungeon cumprida: ${avs.filter((a) => /Missão/.test(a)).join(' | ')}`);
}
REPUTACAO.tipos = tipos0;
