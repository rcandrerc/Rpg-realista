// Cenário do clã (André 2026-12-09: "eu crio um clã pra ele, aí mando ele dar ordem, tudo, para o clã, identificar
// qualquer erro que aconteça"). O robô funda o clã dele no mundo de hoje, contrata 4 recrutas no Recrutador (os
// candidatos de verdade), funda a base e dá cada ordem do menu do clã e cada comando do time, conferindo se o recruta
// obedece de verdade (o contador da ordem sobe, ele fica perto, ele espera, ele vem). Recruta que não obedece = culpa do
// bot, com o que ele estava fazendo (o olho do servidor de teste).
import { MAPA_CLAREIRA } from '../../../shared/index.js';
import { dormir, d2 } from '../cliente.mjs';
import { botsDe, errosDesde } from '../relatorio.mjs';

const ESPERA = Number(process.env.CENARIO_ESPERA_S || 240) * 1000; // quanto tempo cada ordem tem para mostrar serviço

export async function cenarioCla(robo, rel, { conta, nomeCla }) {
  const P = rel.passo, eu = robo.eu, minhaConta = 'c' + conta;
  const meus = () => botsDe(robo, (b) => b.recruta && b.lider === minhaConta);
  const onde = () => ({ x: Math.round(eu.x), z: Math.round(eu.z) });
  const t0 = Date.now();

  // 1. o nível e o ouro do cenário (atalho só da cópia)
  robo.mandar('atalhoTeste', { acao: { atalho: { nivel: 60, ouro: 400000, raridade: 2, reforco: 5, abrirTudo: true, totens: true, curar: true } } });
  const at = await robo.esperarEvento((e) => e.t === 'atalho', 8000);
  if (!P('atalho de teste: Nv 60, ouro, equipamento Épico', !!at, { culpa: 'robô', motivo: 'o servidor de teste não respondeu ao atalho' })) return null;

  // 2. o Recrutador mais perto
  const recs = MAPA_CLAREIRA.npcs.filter((n) => n.funcao === 'recrutador');
  const rec = recs.sort((a, b) => d2(eu, a) - d2(eu, b))[0];
  if (!P('achar o Recrutador no mapa', !!rec, { culpa: 'robô' })) return null;
  let r = await robo.ir(rec.x + 1.5, rec.z, { perto: 2 });
  if (!P(`ir até o Recrutador (${rec.nome || 'Recrutador'})`, r.ok, { culpa: 'robô', motivo: r.motivo, onde: onde() })) return null;

  // 3. fundar o clã (no mundo copiado a conta do robô já pode ter clã de ontem: o preparar tira)
  if (!robo.prog?.cla) {
    const txt = await robo.pedir('cla', { acao: 'fundar', nome: nomeCla });
    await robo.esperar(() => robo.prog?.cla, 5000);
    if (!P(`fundar o clã "${nomeCla}"`, !!robo.prog?.cla, { culpa: 'jogo', motivo: txt })) return null;
  }
  robo.mandar('atalhoTeste', { acao: { atalho: { claNv: 5, claCofre: 200000 } } });
  await robo.esperarEvento((e) => e.t === 'atalho', 5000);
  await robo.esperar(() => (robo.prog?.cla?.nv | 0) >= 5, 4000);

  // 4. contratar 4 recrutas (candidatos de verdade, escolhe o primeiro)
  const tiers = ['veterano', 'veterano', 'elite', 'recruta'];
  for (let i = 0; (robo.prog?.cla?.m?.length | 0) < 4 && i < 6; i++) {
    const tier = tiers[i % tiers.length], antes = robo.prog.cla.m.length, tt = Date.now();
    robo.mandar('cla', { acao: 'candidatos', tier });
    const ev = await robo.esperarEvento((e) => e.t === 'claCandidatos', 5000);
    if (!ev) { P(`pedir candidatos (${tier})`, false, { culpa: 'jogo', motivo: robo.avisosDesde(tt).join(' | ') || 'sem resposta' }); continue; }
    robo.mandar('cla', { acao: 'recrutar', tier, esc: 0 });
    const ok = await robo.esperar(() => (robo.prog?.cla?.m?.length | 0) > antes, 6000);
    P(`contratar ${ev.l?.[0]?.nome || '?'} (${tier})`, !!ok, { culpa: 'jogo', motivo: robo.avisosDesde(tt).join(' | ') });
  }
  const M = robo.prog?.cla?.m || [];
  if (!P(`clã com 4 recrutas (tem ${M.length})`, M.length >= 4, { culpa: 'jogo' }) && !M.length) return null;
  let apareceram = [];
  for (let k = 0; k < 40; k++) { apareceram = await meus(); if (apareceram.length >= M.length) break; await dormir(500); }
  P(`os ${M.length} recrutas aparecem no mundo do lado do líder`, apareceram.length >= M.length, { culpa: 'bot', motivo: `${apareceram.length} no mundo`, bots: apareceram });

  // 5. a base do clã: procura um lugar que o servidor aceita (a mesma prévia do app) em volta da vila
  let base = null;
  for (let k = 0; k < 48 && !base; k++) {
    const a = k * 0.9, d = 140 + 25 * (k % 8), x = Math.round(rec.x + Math.cos(a) * d), z = Math.round(rec.z + Math.sin(a) * d);
    robo.mandar('cla', { acao: 'baseVer', x, z });
    const v = await robo.esperarEvento((e) => e.t === 'baseVer', 3000);
    if (v?.ok) base = { x: v.x, z: v.z };
  }
  if (P('achar lugar para a base do clã', !!base, { culpa: 'robô', motivo: 'nenhum dos 48 lugares em volta da vila serviu' })) {
    const txt = await robo.pedir('cla', { acao: 'base', x: base.x, z: base.z });
    P(`fundar a base do clã em (${base.x}, ${base.z})`, /fundada/i.test(txt), { culpa: 'jogo', motivo: txt });
  }

  // 6. as ordens do menu do clã, uma por recruta, todas ao mesmo tempo
  const ordem = async (rid, fn) => { const tt = Date.now(); robo.mandar('cla', { acao: 'funcao', id: rid, fn }); await dormir(600); return robo.avisosDesde(tt).join(' | '); };
  const rodada = async (titulo, plano, andarJunto = false) => {
    const te = Date.now();
    for (const [i, fn] of plano.entries()) if (M[i]) { const txt = await ordem(M[i].id, fn); if (fn && /primeiro|Escolha|não/i.test(txt)) P(`dar a ordem ${fn.k}${fn.r ? ' ' + fn.r : ''} a ${M[i].nome}`, false, { culpa: 'jogo', motivo: txt }); }
    // seguir/proteger: o líder anda e para (40 m e volta), o resto trabalha
    const fim = Date.now() + ESPERA, casa = { x: eu.x, z: eu.z }, andou = new Map(), ult = new Map();
    const medir = async () => { for (const b of await meus()) { const u = ult.get(b.id); if (u) andou.set(b.id, (andou.get(b.id) || 0) + Math.hypot(b.x - u.x, b.z - u.z)); ult.set(b.id, { x: b.x, z: b.z }); } };
    const vigia = setInterval(medir, 5000);
    while (Date.now() < fim) {
      if (andarJunto) { await robo.ir(casa.x + 35, casa.z + 5, { perto: 2, ms: 40000 }); await dormir(15000); await robo.ir(casa.x, casa.z, { perto: 2, ms: 40000 }); }
      await dormir(15000);
    }
    clearInterval(vigia);
    const bots = await meus(), erros = await errosDesde(robo, te);
    for (const [i, fn] of plano.entries()) {
      const m = M[i]; if (!m) continue;
      const b = bots.find((o) => o.id === m.id || o.nome === m.nome);
      const k = fn?.k || 'livre';
      if (!b) { P(`${titulo}: ${m.nome} (${k})`, false, { culpa: 'bot', motivo: 'o recruta sumiu do mundo' }); continue; }
      let ok, mot;
      const m2 = Math.round(andou.get(b.id) || 0);
      if (k === 'recurso' || k === 'fazenda' || k === 'arvores') { ok = (b.oc?.n | 0) > 0 || (b.oc?.x | 0) > 0; mot = `contador da ordem ${b.oc ? `${b.oc.n} coletados` : 'nenhum'} em ${Math.round(ESPERA / 60e3)} min (andou ${m2} m)`; }
      else if (k === 'grind') { ok = (b.oc?.xp | 0) > 0; mot = `XP da ordem ${b.oc?.xp | 0} em ${Math.round(ESPERA / 60e3)} min (andou ${m2} m)`; }
      else if (k === 'seguir' || k === 'proteger') { ok = b.dist <= 15; mot = `a ${b.dist} m do líder parado`; }
      else { ok = true; mot = ''; }
      P(`${titulo}: ${m.nome} obedece "${k}${fn?.r ? ' ' + fn.r : ''}${fn?.p ? ' ' + fn.p : ''}"`, ok, { culpa: erros.length ? 'servidor' : 'bot', motivo: mot, bots: [b] });
    }
    if (erros.length) P(`${titulo}: servidor sem erro`, false, { culpa: 'servidor', motivo: erros.slice(-3).map((e) => e.txt.split('\n')[0]).join(' | ') });
  };
  await rodada('ordens 1', [{ k: 'recurso', r: 'pedra' }, { k: 'recurso', r: 'lenha' }, { k: 'seguir' }, { k: 'proteger', p: 'lider' }], true);
  await rodada('ordens 2', [{ k: 'grind' }, { k: 'recurso', r: 'couro' }, base ? { k: 'fazenda' } : { k: 'recurso', r: 'cobre' }, base ? { k: 'arvores', s: 'betula' } : { k: 'recurso', r: 'ferro' }]);

  // 7. o time: convida os 4 e dá cada comando rápido para o "Time todo"
  for (const m of M) await ordem(m.id, null); // livres, para os comandos do time valerem
  const bots0 = await meus();
  for (const b of bots0) { robo.mandar('time', { acao: 'convidar', com: b.id }); await dormir(700); }
  await dormir(3000);
  const noTime = (await meus()).filter((b) => b.time);
  P(`os ${bots0.length} recrutas entram no time do líder`, noTime.length >= bots0.length, { culpa: 'bot', motivo: `${noTime.length} no time`, bots: await meus() });
  const comando = async (c) => { robo.mandar('comando', { c, para: '*' }); await dormir(1500); };
  const casa = { x: eu.x, z: eu.z };
  // "Me segue": todos a até 12 m do líder parado (quem estava longe trabalhando tem até 90 s para chegar)
  const juntos = async (s) => { let bs = []; for (let k = 0; k < s / 3; k++) { bs = await meus(); if (bs.length && bs.every((b) => b.dist <= 12)) break; await dormir(3000); } return bs; };
  await comando('segue'); await robo.ir(casa.x + 40, casa.z, { perto: 2, ms: 40000 });
  let bs = await juntos(90); P('comando "Me segue": o time vem junto (até 90 s)', bs.every((b) => b.dist <= 12), { culpa: 'bot', motivo: bs.map((b) => `${b.nome} ${b.dist} m`).join(', '), bots: bs.filter((b) => b.dist > 12) });
  await comando('espera'); await dormir(2000); const parados = (await meus()).map((b) => ({ id: b.id, x: b.x, z: b.z }));
  await robo.ir(casa.x, casa.z, { perto: 2, ms: 40000 }); await dormir(8000);
  bs = await meus(); const andaram = bs.filter((b) => { const p = parados.find((o) => o.id === b.id); return p && Math.hypot(p.x - b.x, p.z - b.z) > 6; });
  P('comando "Espera aqui": o time fica onde estava', !andaram.length, { culpa: 'bot', motivo: andaram.map((b) => `${b.nome} andou`).join(', '), bots: andaram });
  await comando('segue');
  bs = await juntos(60); P('comando "Me segue" depois do "Espera": o time volta (até 60 s)', bs.every((b) => b.dist <= 12), { culpa: 'bot', motivo: bs.map((b) => `${b.nome} ${b.dist} m`).join(', '), bots: bs.filter((b) => b.dist > 12) });

  // 8. Entregar no Baú e Esvaziar bags (precisa da base)
  if (base) {
    let txt = await robo.pedir('cla', { acao: 'entregar', id: '*' }, 6000); P('Entregar no Baú (todos)', !!txt && !/erro|não deu/i.test(txt), { culpa: 'jogo', motivo: txt, nota: txt });
    txt = await robo.pedir('cla', { acao: 'esvaziar', id: '*' }, 6000); P('Esvaziar bags (todos)', !!txt && !/erro|não deu/i.test(txt), { culpa: 'jogo', motivo: txt, nota: txt });
  }
  // 9. dispensar um e chamar de volta (10 min com taxa)
  const ult = M[M.length - 1];
  if (ult) {
    let txt = await robo.pedir('cla', { acao: 'dispensar', id: ult.id });
    const saiu = await robo.esperar(() => !robo.prog?.cla?.m?.some((o) => o.id === ult.id), 4000);
    P(`dispensar ${ult.nome}`, !!saiu, { culpa: 'jogo', motivo: txt });
    txt = await robo.pedir('cla', { acao: 'chamarVolta', id: ult.id });
    const voltou = await robo.esperar(() => robo.prog?.cla?.m?.some((o) => o.id === ult.id), 4000);
    P(`chamar ${ult.nome} de volta`, !!voltou, { culpa: 'jogo', motivo: txt });
    await dormir(5000);
    const b = (await meus()).find((o) => o.id === ult.id || o.nome === ult.nome);
    P(`${ult.nome} volta ao mundo depois de chamado`, !!b, { culpa: 'bot', motivo: b ? '' : 'não apareceu' });
  }
  const erros = await errosDesde(robo, t0); if (erros.length) rel.log(`erros do servidor no cenário: ${erros.length}`);
  return { base, recrutas: (await meus()).map((b) => ({ id: b.id, nome: b.nome })) };
}
