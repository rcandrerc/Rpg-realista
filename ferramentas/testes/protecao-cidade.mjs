// O que é da cidade do clã é só do clã (André 2026-12-26: "packs dentro do palete, plantações e árvores só o líder e os
// recrutas, a mando do líder, pegam"). Árvores: plantio-cidade.mjs. Aqui: o palete e a horta, com a cidade em área segura
// e em área de PvP, e também com a cidade fria (sem lenha, a que deixa de ser área segura).
// Uso: node ferramentas/testes/protecao-cidade.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, PLANTAS, CLAS_NPC } from '../../shared/index.js';
import { BASES_FRIAS, CIDADE, naZonaInicial } from '../../shared/dados.js';
import { contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
for (const [onde, x, z, fria] of [['área segura', 60, -110], ['área PvP', 142, -283], ['área PvP, cidade fria', 142, -283, true]]) {
  const s = new Simulacao(MAPA_CLAREIRA), G = CLAS_NPC.find((C) => C.lider === 'gael');
  s.carregarBases({ ['n' + G.id]: { x: 922, z: 601, raca: 'geada', nv: 4, n: G.n, cidade: { pr: [] } }, jc1: { x, z, raca: 'chama', nv: 5, n: 'Arvoredo', dono: 'c1', cidade: { pr: [] } } });
  const novo = (id, nome, conta) => { const j = s.adicionarJogador(id, nome, undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = 40; j.prog.ouro = 90000; return j; };
  const a = novo('A', 'Ana', 1), b = novo('B', 'Bia', 2), i = novo('I', 'Ivo', 3); i.prog.raca = 'geada';
  s.carregarClasNpc(null); for (const q of s.amigosIa) q.amigaEntrar?.('A', false);
  const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); Object.assign(a, { x: r.x + 1, z: r.z });
  if (!a.prog.cla) s.cla('A', { acao: 'fundar', nome: 'Arvoredo' });
  a.prog.cla.nv = 2; s.cla('A', { acao: 'recrutar', tier: 'recruta' });
  const m1 = a.prog.cla.m[0], xr = s.recrutasNoMundo(a).find((q) => q.AMIGA.id === m1.id), rec = xr.amiga, gael = s.amigosIa.find((q) => q.AMIGA.id === 'gael').amiga;
  const B = s.basesCla.jc1; a.prog.cla.nv = B.nv = 5; s.refazerBases();
  ok(naZonaInicial(B.x, B.z) === (onde === 'área segura'), `${onde}: a cidade está onde o teste quer`);
  if (fria) BASES_FRIAS.add('jc1'); else BASES_FRIAS.delete('jc1');
  // o palete, um deles na beira da terra (a cidade Era 5 vai a 45 m; antes só guardava até 44)
  const px = B.x + CIDADE.raio[5] - 0.5, L = s.loteDe(a) || { def: { id: 'jc1_1', baseK: 'jc1', x0: B.x, x1: B.x, z0: B.z, z1: B.z }, dono: a.conta, pecas: [], horta: {} };
  s.lotes.set(L.def.id, L); L.pecas = [{ id: 'pb', k: 'palete', x: px, z: B.z, r: 0 }];
  Object.assign(a, { x: px - 1, z: B.z, ry: 0 }); a.prog.pack = { k: 'couro', ox: 0, oz: 0, ra: 'chama' }; s.pack('A', { acao: 'largar' });
  const g = s.packsNoPalete('pb')[0]; s.paleteT = 0; s.conferirPaletes(); ok(g?.fica && g.bk === 'jc1', `${onde}: o palete da beira da cidade guarda`);
  if (!g) continue;
  for (const [j, n] of [[b, 'jogador da mesma raça'], [i, 'jogador inimigo']]) { Object.assign(j, { x: px - 1, z: B.z }); s.pack(j.id, { acao: 'pegar', g: g.g }); ok(!j.prog.pack && s.packsChao.includes(g), `${onde}: ${n} não tira do palete`); }
  ok(!s.podePegarPack(gael, g), `${onde}: bot de outro clã não tira do palete`);
  Object.assign(gael, { x: px - 1, z: B.z, guerra: true }); s.rouboAmiga.call(s.amigosIa.find((q) => q.amiga === gael), gael, 0.05); ok(!gael.prog.pack, `${onde}: nem no roubo pelo mundo`);
  // o recruta: a mando de quem é de fora (no mesmo time) não; a mando do líder, sim
  Object.assign(rec, { x: px - 2, z: B.z }); const T = { id: 't', membros: [] }; for (const j of [a, b, rec]) { j.time = T; T.membros.push(j.id); }
  xr.packAmiga(rec, b, 'pega o pack'); ok(!rec.ia.packTarefa, `${onde}: o recruta não tira do palete a pedido de quem é de fora`);
  xr.packAmiga(rec, a, 'pega o pack'); ok(rec.ia.packTarefa?.g === g.g, `${onde}: a mando do líder, tira`);
  for (const j of [a, b, rec]) j.time = null; rec.ia.packTarefa = null;
  s.pack('A', { acao: 'pegar', g: g.g }); ok(a.prog.pack?.k === 'couro', `${onde}: o líder tira`);
  // fora do palete, no chão da cidade, qualquer um pega, até o clã inimigo (André 2026-12-26)
  a.prog.pack = null; s.packNoChao({ k: 'couro', ox: 0, oz: 0, ra: 'chama' }, B.x + 20, B.z); Object.assign(i, { x: B.x + 20, z: B.z });
  s.pack('I', { acao: 'pegar', g: s.packsChao.find((o) => !o.fica).g }); ok(i.prog.pack?.rb === 1, `${onde}: o inimigo pega o pack largado no chão`);
  // a horta madura
  const cx = Math.floor(B.x) + 12, cz = Math.floor(B.z) + 12, c = cx + ',' + cz, s0 = Object.keys(PLANTAS)[0], P = PLANTAS[s0];
  const madura = () => { L.horta = { [c]: { c: s0, g: P.G + 1, w: 0, u: Date.now() } }; }; madura();
  for (const [j, n] of [[b, 'jogador da mesma raça'], [i, 'jogador inimigo']]) { Object.assign(j, { x: cx + 1, z: cz }); s.horta(j.id, { acao: 'colher', c }); ok(L.horta[c].c === s0 && !contar(j.prog.mochila, s0), `${onde}: ${n} não colhe a horta`); }
  Object.assign(rec, { x: cx + 1, z: cz }); rec.ia.funcao = null; ok(!s.passoFazendaRecruta(xr, rec, 0.05) && L.horta[c].c === s0, `${onde}: recruta sem ordem não colhe`);
  rec.prog.vigor = { v: 100, t: Date.now(), m: 100 }; rec.ia.funcao = { k: 'fazenda', s: s0 }; for (let n = 0; n < 200 && L.horta[c].c && L.horta[c].g > 1; n++) { s.tempo += 0.5; s.passoFazendaRecruta(xr, rec, 0.05); }
  ok(L.horta[c].g < 1, `${onde}: com a ordem Fazenda, colhe`);
  madura(); Object.assign(a, { x: cx + 1, z: cz, y: 0 }); s.horta('A', { acao: 'colher', c }); ok(contar(a.prog.mochila, s0) > 0, `${onde}: o líder colhe`);
}
BASES_FRIAS.clear();
