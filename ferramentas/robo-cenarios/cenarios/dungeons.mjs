// Cenário das dungeons (André 2026-12-09, o foco do projeto: "fazer dungeons... funcionar 100%"). Para cada uma das 6,
// da mais fácil à mais funda: o robô (no nível de cima da dungeon, pelo atalho da cópia) leva o time do clã dele (3
// recrutas no mesmo nível) até o selo, usa o passe (o time todo vai junto para o salão 1: mundo separado, #1441), anda o
// caminho principal sala por sala, limpa cada onda, mata o chefe, abre o baú e sai pelo botão Sair. Confere em cada sala
// se os bots do time estão lá e batendo, e no fim se ganharam o baú e saíram junto. Travou = onde, por quê e de quem.
import { DUNGEONS, CORRIDA } from '../../../shared/dados.js';
import { DUNGEONS_GRADE, noDungeon } from '../../../shared/dungeon.js';
import { pontoDoTunel } from '../../../shared/caverna.js';
import { dormir, d2 } from '../cliente.mjs';
import { botsDe, errosDesde } from '../relatorio.mjs';


// caminho principal: salão 1 até o chefe, sem ramo nem laço
function caminho(D, def, chefe) {
  const viz = {}; for (const e of def.arestas || D.arestas) { if (e.ramo || e.laco) continue; (viz[e.a] ||= []).push(e.b); (viz[e.b] ||= []).push(e.a); }
  const ini = 1, pai = { [ini]: -1 }, fila = [ini];
  while (fila.length) { const a = fila.shift(); for (const b of viz[a] || []) if (!(b in pai)) { pai[b] = a; fila.push(b); } }
  if (!(chefe in pai)) return null;
  const c = []; for (let k = chefe; k !== -1; k = pai[k]) c.unshift(k);
  return c;
}

export async function cenarioDungeons(robo, rel, { conta, fim, so = null }) {
  const P = rel.passo, eu = robo.eu, minhaConta = 'c' + conta;
  const meus = () => botsDe(robo, (b) => b.recruta && b.lider === minhaConta);
  const resumo = [];
  if (!robo.prog?.cla) { P('dungeons: o robô precisa do clã (cenário cla antes)', false, { culpa: 'robô' }); return null; }
  const lista = DUNGEONS.filter((G) => !so || so.includes(G.id));
  for (const G of lista) {
    if (Date.now() > fim - 10 * 60e3) { P(`${G.nome}: sem tempo para jogar`, false, { culpa: 'robô', motivo: 'o tempo do turno acabou' }); break; }
    const r = await umaDungeon(robo, P, G, meus).catch((e) => { P(`${G.nome}: o robô parou`, false, { culpa: 'robô', motivo: e.message }); return { ok: false }; });
    resumo.push({ id: G.id, ...r });
    // volta para a superfície de qualquer jeito antes da próxima
    if (robo.dungeon) { robo.mandar('sair_dg'); await robo.esperarEvento((e) => e.t === 'vila' && e.id === robo.sala.sessionId, 15000); robo.dungeon = null; }
    robo.dungeon = null;
  }
  return resumo;
}

async function umaDungeon(robo, P, G, meus) {
  const eu = robo.eu, D = DUNGEONS_GRADE.find((x) => x.id === G.id), nv = G.corrida.nv?.[1] || G.corrida.nivel, t0 = Date.now();
  const onde = () => ({ x: Math.round(eu.x), z: Math.round(eu.z) });
  const nome = G.nome;
  // 1. nível, equipamento, passe, poções (atalho da cópia) e os recrutas no mesmo nível
  // o robô joga pior que gente (sem esquiva nem posição): vai 10 níveis acima, Lendário e com os pontos de atributo gastos, porque o teste aqui é se a
  // dungeon FUNCIONA (entrar, salas, chefe, baú, sair, o time junto), não o equilíbrio
  const nvR = nv + 10;
  robo.mandar('atalhoTeste', { acao: { atalho: { nivel: nvR, raridade: 3, reforco: 5, recrutasNivel: nvR, itens: [{ k: G.passe.k, n: 1 }, { k: 'pocao', n: 40 }], curar: true, abrirTudo: true, totens: true } } });
  if (!await robo.esperarEvento((e) => e.t === 'atalho', 8000)) return { ok: P(`${nome}: atalho de teste`, false, { culpa: 'robô' }) };

  // 2. o time: o líder + até grupoMax-1 recrutas (os de nível mais alto); os outros saem do time
  let bots = await meus();
  // (ordem nova tira o recruta do time: só 'proteger' fica; aqui eles já estão livres do cenário do clã)
  const vao = bots.slice(0, CORRIDA.grupoMax - 1), ficam = bots.slice(CORRIDA.grupoMax - 1);
  for (const b of ficam) if (b.time) { robo.mandar('time', { acao: 'expulsar', com: b.id }); await dormir(500); }
  for (const b of vao) if (!b.time) { robo.mandar('time', { acao: 'convidar', com: b.id }); await dormir(700); }
  robo.mandar('comando', { c: 'segue', para: '*' });
  await dormir(2500);
  bots = (await meus()).filter((b) => vao.some((v) => v.id === b.id));
  P(`${nome}: time com ${bots.filter((b) => b.time).length + 1} (líder + robô e recrutas Nv ${nvR}, a dungeon é Nv ${nv})`, bots.filter((b) => b.time).length >= Math.min(1, vao.length), { culpa: 'bot', bots });

  // 3. até a frente do selo: a boca do túnel pela superfície e depois o túnel a pé
  const boca = pontoDoTunel(0, 0, G.T), selo = pontoDoTunel(G.porta - 1.5, 0, G.T);
  // boca a mais de 300 m: o atalho da cópia leva o time para 25 m da boca (o teste é a dungeon; a ida a pé fica para as perto)
  const dB = Math.hypot(boca.x - eu.x, boca.z - eu.z);
  if (dB > 300) {
    const t1 = { x: boca.x - boca.dx * 25, z: boca.z - boca.dz * 25 }; // 25 m para fora da boca, na direção do túnel
    robo.mandar('atalhoTeste', { acao: { atalho: { levar: { x: t1.x, z: t1.z } } } });
    const ev = await robo.esperarEvento((e) => e.t === 'atalho', 8000);
    await dormir(1500);
    const st1 = await robo.olhar(); const e1 = st1?.jogadores.find((o) => o.id === robo.sala.sessionId);
    if (e1) Object.assign(eu, { x: e1.x, y: e1.y, z: e1.z });
    robo.log('atalho até a boca:', ev?.feito?.join(', ') || 'sem resposta', `(boca a ${Math.round(dB)} m)`);
  }
  let r = await robo.ir(boca.x, boca.z, { perto: 3, ms: 8 * 60e3 });
  if (!r.ok) {
    // travou no caminho: tenta mais uma vez (a rota muda com o desvio)
    r = await robo.ir(boca.x, boca.z, { perto: 3, ms: 8 * 60e3 });
    if (!P(`${nome}: chegar na boca do túnel (${Math.round(boca.x)}, ${Math.round(boca.z)})`, r.ok, { culpa: 'robô', motivo: r.motivo, onde: onde() })) return { ok: false, etapa: 'boca' };
  }
  const trilha = []; for (let s = 0; s < G.porta - 1.5; s += 2) trilha.push(pontoDoTunel(s, 0, G.T)); trilha.push(selo);
  robo.destino = { x: selo.x, z: selo.z, perto: 1 }; robo.rota = trilha.map((p) => ({ x: p.x, z: p.z, y: p.y }));
  await robo.esperar(() => !robo.rota?.length || eu.morto, 60000);
  if (!P(`${nome}: andar o túnel até o selo`, d2(eu, selo) < 4, { culpa: 'robô', motivo: `parou a ${d2(eu, selo).toFixed(0)} m do selo`, onde: onde() })) return { ok: false, etapa: 'tunel' };
  await dormir(3000); // o time chega perto (quem não vier é expulso na entrada, #1441)

  // 4. o passe: o time todo vai para o salão 1
  const tt = Date.now();
  robo.mandar('item', { acao: 'usar_passe' });
  const ent = await robo.esperarEvento((e) => e.t === 'vila' && e.id === robo.sala.sessionId && e.dg, 10000);
  if (!P(`${nome}: usar o passe no selo e entrar`, !!ent, { culpa: 'jogo', motivo: robo.avisosDesde(tt).join(' | ') || 'sem resposta do selo', onde: onde() })) return { ok: false, etapa: 'passe' };
  robo.dungeon = D; Object.assign(eu, { x: ent.x, y: ent.y, z: ent.z }); robo.parar();
  await dormir(2500);
  let st = await robo.olhar();
  let C = st?.corridas.find((c) => c.membros.includes(robo.sala.sessionId) && !c.acabou);
  const dentro = (st?.jogadores || []).filter((j) => j.bot && C?.membros.includes(j.id));
  const foraDoTime = vao.filter((v) => !dentro.some((d) => d.id === v.id));
  P(`${nome}: o time inteiro entrou junto (${dentro.length} de ${vao.length} recrutas)`, !foraDoTime.length, { culpa: 'bot', motivo: foraDoTime.map((b) => `${b.nome} ficou fora`).join(', '), bots: (st?.jogadores || []).filter((j) => foraDoTime.some((f) => f.id === j.id)), avisos: robo.avisosDesde(tt) });
  if (!C) return { ok: P(`${nome}: a corrida abriu`, false, { culpa: 'jogo' }) };

  // 5. sala por sala pelo caminho principal
  const chefeNo = G.corrida.ondas.find((o) => o.chefe)?.no ?? D.nos.length - 1;
  const cam = caminho(D, G, chefeNo);
  if (!P(`${nome}: caminho do salão 1 ao chefe (${cam?.length || 0} salas)`, !!cam, { culpa: 'robô' })) return { ok: false, etapa: 'caminho' };
  const ondaNo = new Map(G.corrida.ondas.map((o) => [o.no, o]));
  let mortes0 = robo.mortes | 0, sala = 0;
  for (let ci = 0, tentativas = 0; ci < cam.length; ci++) {
    const k = cam[ci]; sala++;
    const n = D.nos[k], te = Date.now(), m0 = robo.mortes | 0;
    const caiu = () => robo.eu.morto || (robo.mortes | 0) > m0; // renasce rápido: o contador de mortes não perde a queda
    r = await robo.ir(n.x, n.z, { perto: Math.min(3, n.r * 0.4), ms: 90000 });
    if (!r.ok && !caiu()) { P(`${nome}: chegar na sala ${k}`, false, { culpa: 'robô', motivo: r.motivo, onde: onde() }); }
    if (caiu()) { const v = await voltarDaMorte(robo, P, nome, k, te); if (!v || ++tentativas > CORRIDA.vidas + 1) return { ok: false, etapa: `sala ${k}`, min: Math.round((Date.now() - t0) / 60e3) }; ci = Math.max(-1, ci - 2); continue; } // volta da fogueira: anda de novo até esta sala
    const w = ondaNo.get(k);
    if (!w) continue;
    // a onda nasce quando alguém do time chega (a do salão 1 espera uns segundos): espera ela aparecer (até 15 s)
    const feitas0 = Number(String(C.ondas || '0/0').split('/')[0]);
    for (let q = 0; q < 30; q++) { st = await robo.olhar(); C = st?.corridas.find((c) => c.id === C.id) || C; if (Number(String(C.ondas).split('/')[0]) > feitas0 && (C.vivos > 0 || C.chefe)) break; await dormir(500); }
    const fora0 = robo.foraDeAlcance?.length | 0;
    const danoAntes = { ...(C.dano || {}) };
    const tl = Date.now();
    const lim = await robo.limpar(n.r + 10, w.chefe ? 6 * 60e3 : 3 * 60e3, (e) => !!noDungeon(D, e.x, e.z));
    // o chefe ainda de pé (saiu do raio, voltou para o meio da sala): vai até ele e luta de novo
    for (let q = 0; w.chefe && lim.ok && !caiu() && q < 4; q++) {
      st = await robo.olhar(); C = st?.corridas.find((c) => c.id === C.id) || C;
      if (!C.chefe || C.chefe.morto || C.acabou) break;
      robo.log('chefe ainda vivo', C.chefe.vida, 'em', C.chefe.x, C.chefe.z);
      await robo.ir(C.chefe.x, C.chefe.z, { perto: 2, ms: 60000 });
      const l2 = await robo.limpar(n.r + 30, 4 * 60e3, (e) => !!noDungeon(D, e.x, e.z));
      lim.n += l2.n; if (!l2.ok) Object.assign(lim, { ok: false, motivo: l2.motivo });
    }
    st = await robo.olhar(); C = st?.corridas.find((c) => c.id === C.id) || C;
    const time = (st?.jogadores || []).filter((j) => j.bot && C.membros.includes(j.id));
    const parados = time.filter((b) => !b.morto && (C.dano?.[b.id] || 0) <= (danoAntes[b.id] || 0));
    const longe = time.filter((b) => !b.morto && Math.hypot(b.x - eu.x, b.z - eu.z) > 30);
    if (caiu()) { const v = await voltarDaMorte(robo, P, nome, k, te); if (!v || ++tentativas > CORRIDA.vidas + 1) return { ok: false, etapa: `onda da sala ${k}`, min: Math.round((Date.now() - t0) / 60e3) }; ci = Math.max(-1, ci - 2); continue; }
    P(`${nome}: ${w.chefe ? 'chefe' : `onda da sala ${k}`} limpa`, lim.ok, { culpa: 'robô', motivo: lim.motivo, onde: onde() });
    // luta curta (o robô matou tudo antes do time chegar) não conta: só cobra o time numa luta de 10 s ou mais
    if (lim.n > 0 && Date.now() - tl >= 10000 && (parados.length || longe.length)) P(`${nome}: ${w.chefe ? 'chefe' : `sala ${k}`}: o time luta junto`, false, { culpa: 'bot', motivo: [...parados.map((b) => `${b.nome} não bateu`), ...longe.map((b) => `${b.nome} a ${Math.round(Math.hypot(b.x - eu.x, b.z - eu.z))} m`)].join(', '), bots: [...new Set([...parados, ...longe])] });
    const fa = (robo.foraDeAlcance || []).slice(fora0);
    if (fa.length) P(`${nome}: sala ${k}: todo monstro dá para bater`, false, { culpa: 'jogo', motivo: fa.map((o) => `${o.nome} Nv ${o.nv} em (${o.x}, ${o.y}, ${o.z}), robô na altura ${o.euY}: "${o.aviso}"`).join('; '), onde: onde() });
    const er = await errosDesde(robo, te); if (er.length) P(`${nome}: sala ${k} sem erro no servidor`, false, { culpa: 'servidor', motivo: er.slice(-2).map((e) => e.txt.split('\n')[0]).join(' | ') });
    if (!lim.ok && w.chefe) return { ok: false, etapa: 'chefe', min: Math.round((Date.now() - t0) / 60e3) };
  }

  // 6. o baú na sala do chefe
  const bauEv = robo.eventos.slice().reverse().find((e) => e.t === 'dg_bau_pronto' && e._t >= t0) || await robo.esperarEvento((e) => e.t === 'dg_bau_pronto', 20000);
  if (!P(`${nome}: vitória e baú pronto na sala do chefe`, !!bauEv, { culpa: 'jogo', motivo: 'não veio o aviso do baú', avisos: robo.avisosDesde(t0).slice(-4) })) return { ok: false, etapa: 'baú' };
  r = await robo.ir(bauEv.x, bauEv.z, { perto: 2, ms: 60000 });
  const tb = Date.now(), mochila0 = (robo.prog?.mochila || []).filter(Boolean).length;
  robo.mandar('bau_dg');
  await robo.esperar(() => (robo.prog?.mochila || []).filter(Boolean).length !== mochila0 || robo.eventos.some((e) => e._t >= tb && /^dg_bau$/.test(e.t)), 8000);
  st = await robo.olhar(); C = st?.corridas.find((c) => c.id === C.id) || C;
  P(`${nome}: abrir o baú`, !(C.bauFalta || []).includes(robo.sala.sessionId), { culpa: 'jogo', motivo: robo.avisosDesde(tb).join(' | '), onde: onde() });

  // 7. sair pelo botão Sair: o time sai junto
  const ts = Date.now();
  robo.mandar('sair_dg');
  const saiu = await robo.esperarEvento((e) => e.t === 'vila' && e.id === robo.sala.sessionId && e.fase === 'chegou', 15000);
  robo.dungeon = null;
  if (saiu) Object.assign(eu, { x: saiu.x, y: saiu.y, z: saiu.z });
  P(`${nome}: sair pelo botão Sair`, !!saiu, { culpa: 'jogo', motivo: robo.avisosDesde(ts).join(' | ') });
  await dormir(4000);
  st = await robo.olhar();
  const presos = (st?.jogadores || []).filter((j) => j.bot && vao.some((v) => v.id === j.id) && (j.caverna || j.corrida));
  P(`${nome}: o time sai da dungeon junto`, !presos.length, { culpa: 'bot', motivo: presos.map((b) => `${b.nome} ficou lá dentro`).join(', '), bots: presos });
  return { ok: true, min: Math.round((Date.now() - t0) / 60e3), mortes: (robo.mortes | 0) - mortes0 };
}

// o robô caiu: renasce na fogueira (se o time está de pé) ou lá fora (corrida acabou)
async function voltarDaMorte(robo, P, nome, sala, desde = 0) {
  const ev = robo.eventos.slice().reverse().find((e) => e.t === 'vila' && e.id === robo.sala.sessionId && e.fase === 'chegou' && e._t >= desde) || await robo.esperarEvento((e) => e.t === 'vila' && e.id === robo.sala.sessionId && e.fase === 'chegou', 5000);
  await robo.esperar(() => !robo.eu.morto, 20000);
  const st = await robo.olhar(); const eu = st?.jogadores.find((j) => j.id === robo.sala.sessionId);
  if (eu?.corrida) { P(`${nome}: morreu na sala ${sala} e renasceu na fogueira`, true, { nota: 'morreu' }); Object.assign(robo.eu, ev ? { x: ev.x, y: ev.y, z: ev.z } : { x: eu.x, y: eu.y, z: eu.z }); return true; }
  robo.dungeon = null;
  P(`${nome}: morreu na sala ${sala} e a corrida acabou`, false, { culpa: 'robô', motivo: 'o time todo caiu (nível/equipamento do atalho fraco para esta dungeon?)' });
  return false;
}
