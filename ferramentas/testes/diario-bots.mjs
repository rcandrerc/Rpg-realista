// Diário das 24 h dos bots (server/diario-bots.js; André 2026-12-22: o relatório das 9h tem que fechar as 24 h, não só a
// última hora). No mundo de verdade (Simulacao com os 12 clãs bot): o diário de evolução de cada bot vira eventos com
// hora (mortes somadas por hora, com guerra, lugar e quem matou), nada repete na leitura seguinte, a corrida de dungeon
// de bot vira UMA linha por clã, a raid do lado fica anotada, a foto de hora em hora traz os clãs e o material de passe,
// o que passa de 48 h sai, o que fica salvo volta igual, e os ganchos estão no servidor (só lê: nada muda no jogo).
// Uso: node ferramentas/testes/diario-bots.mjs
import { readFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC } from '../../shared/index.js';
import { DiarioBots, DIARIO_BOTS } from '../../server/diario-bots.js';
import './_relogio-fixo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const z = s.adicionarJogador('Z', 'Zé', undefined, { conta: 699 }); z.criando = false; z.ciente = true;
for (const x of s.amigosIa) x.amigaEntrar?.('Z', false);
for (let i = 0; i < 20 * 10; i++) s.passo(0.05);

const C = CLAS_NPC[0], L = s.amigosIa.find((x) => x.AMIGA.id === C.lider);
ok(!!L?.amiga, `líder ${C.lider} do clã ${C.id} no mundo`);
const D = new DiarioBots();
let T = Date.UTC(2026, 11, 22, 12, 0, 0); // 9h de Brasília
const j = L.amiga; j.evolucao = [];
const ev = (dt, o, txt) => j.evolucao.push({ t: T + dt, nv: j.prog.nivel | 0, o, txt });
ev(1000, 'morreu', 'Campo dos Golens (Aurora) · ir · por guerra, Ulric · em 559,1096');
ev(2000, 'morreu', 'Campo dos Golens (Aurora) · cacar · por Golem de Magma · em 560,1090');
ev(3000, 'nivel', '90 -> 91');
ev(4000, 'leilao', 'anunciou: algo');
ev(5000, 'dungeon', 'dungeon do clã: perdemos na Fenda; nos próximos dias, uma mais fraca');
T += 10e3; D.ler([s], null, T);
const R = D.relatorio(T), h = Math.floor((T - 9e3) / 3600e3), M = R.mortes[h]?.[C.lider];
ok(M?.m === 2 && M.g === 1 && M.l['Campo dos Golens (Aurora)'] === 2 && M.por.Ulric === 1 && M.por['Golem de Magma'] === 1 && M.c === C.id, `mortes somadas na hora, com guerra, lugar e quem (${JSON.stringify(M)})`);
ok(R.eventos.filter((e) => e.id === C.lider).map((e) => e.o).join() === 'nivel,dungeon', 'nível e dungeon viram evento; leilão fica de fora');
ok(R.eventos.find((e) => e.o === 'nivel')?.c === C.id, 'evento leva o clã do bot');
T += 60e3; D.ler([s], null, T);
ok(D.relatorio(T).eventos.filter((e) => e.id === C.lider).length === 2 && D.relatorio(T).mortes[h][C.lider].m === 2, 'a leitura seguinte não repete o que já viu');

// loja aliada e totem: as paradas viram evento e as escolhas da volta somam por hora, sem repetir
s.lojaVoltas = { [C.lider]: { loja: 2, casa: 3 } }; ev(66e3, 'loja', 'Vendinha: vendeu 5 por 300'); ev(67e3, 'totem', 'Clareira -> Aurora');
T += 10e3; D.ler([s], null, T); D.ler([s], null, T);
const lj = D.relatorio(T).lojas[Math.floor(T / 3600e3)]?.[C.lider];
ok(lj?.loja === 2 && lj.casa === 3 && D.relatorio(T).eventos.filter((e) => e.id === C.lider && ['loja', 'totem'].includes(e.o)).length === 2, `loja aliada e totem anotados (${JSON.stringify(lj)})`);

// corrida de bot: o aoCorrida vem uma vez por membro; vira uma linha por clã
const membros = s.amigosIa.filter((x) => x.amiga && (s.clasNpc?.[C.id]?.m || []).some((m) => m.id === x.AMIGA.id)).slice(0, 2).map((x) => x.amiga);
for (const o of [j, ...membros, j]) D.corrida(s, o, { dg: 'fenda', seg: 900, ok: true, itens: [{ k: 'pedra_rara', n: 1, r: 1 }] }, T);
const cr = D.relatorio(T).corridas;
ok(cr.length === 1 && cr[0].cla === C.id && cr[0].ok && cr[0].grupo === 1 + membros.length && cr[0].nvs.length === 1 + membros.length, `uma corrida por clã, com o grupo (${JSON.stringify(cr[0])?.slice(0, 160)})`);

// raid do lado
s.raidBoss = { dia: '2026-12-22', lados: { chama: { alvo: { nome: 'Cinzaréu', nivel: 30 }, membros: new Set(['a', 'b', 'c']), chegaram: new Set(['a', 'b']), ataca: true, feita: false } } };
D.ler([s], null, T += 60e3);
s.raidBoss.lados.chama.feita = true; s.raidBoss.lados.chama.alvo = null; D.ler([s], null, T += 60e3);
const rd = D.relatorio(T).raids['2026-12-22']?.chama;
ok(rd?.alvos[0] === 'Cinzaréu' && rd.membrosMax === 3 && rd.chegaramMax === 2 && rd.atacou && rd.feita, `raid anotada (${JSON.stringify(rd)})`);

// foto de hora em hora: os clãs, os níveis e o material de passe
const F = D.relatorio(T).fotos;
ok(F.length === 1 && F[0].clas.length === CLAS_NPC.length && F[0].clas.find((K) => K.id === C.id)?.m.some((m) => m.id === C.lider && m.nv > 0), `foto com os ${CLAS_NPC.length} clãs e os níveis`);
(s.clasNpc[C.id].bau ||= []).push({ k: 'fragmento', n: 7 });
D.ler([s], null, T += 30 * 60e3);
ok(D.relatorio(T).fotos.length === 1, 'meia hora depois: ainda uma foto');
D.ler([s], null, T += 31 * 60e3);
ok(D.relatorio(T).fotos.length === 2 && (D.relatorio(T).fotos[1].clas.find((K) => K.id === C.id).mat.fragmento | 0) >= 7, 'uma hora depois: foto nova com o material de passe do baú');

// packs (André 2026-12-26): o que cada um fez e entregou soma no clã dele, sem repetir; e o Keingeam entra como um dos clãs
s.anotaPack(j.id, { fez: 1 }); s.anotaPack(j.id, { fez: 1 }); s.anotaPack(j.id, { ent: 1, ouro: 200, roubado: 0 }); s.anotaPack('Z', { fez: 5 });
s.kein = { j: null, prog: { nivel: 40, ouro: 77, equip: { espada: { k: 'espada', r: 2 }, corpo: { k: 'x', r: 1 } }, cla: { n: 'Clã dele', nv: 2, cofre: 991, m: [{ id: 'rcteste', nome: 'Lorena', nv: 26 }] } } }; s.anotaPack('rcteste', { fez: 1 });
D.ficha = (id) => (id === 'rcteste' ? { prog: { nivel: 27, ouro: 5, equip: { corpo: { k: 'x', r: 0 } } } } : null);
D.ler([s], null, T += 10e3); D.ler([s], null, T);
const pk = D.relatorio(T).packs[Math.floor(T / 3600e3)];
ok(pk[C.id]?.fez === 2 && pk[C.id].ent === 1 && pk[C.id].ouro === 200 && pk.keingeam?.fez === 1 && Object.keys(pk).length === 2, `packs por clã, sem o jogador (${JSON.stringify(pk)})`);
const ag = D.relatorio(T, [s]).clas, kg = ag?.find((K) => K.id === 'keingeam'), c0 = ag?.find((K) => K.id === C.id);
ok(ag?.length === CLAS_NPC.length + 1 && kg.nv === 2 && kg.cofre === 991 && kg.m.length === 2 && kg.m[0].ouro === 77 && kg.m[0].eq.join() === '0,1,1,0,0' && kg.m[1].nv === 27, `Keingeam como um dos clãs (${JSON.stringify(kg)})`);
ok(c0.m.find((m) => m.id === C.lider)?.eq.reduce((a, b) => a + b, 0) > 0, 'peças por raridade de cada bot');
s.kein = null;

// salvar e carregar
const est = D.paraSalvar(T, true), D2 = new DiarioBots(); D2.carregar(JSON.parse(JSON.stringify(est)));
ok(JSON.stringify(D2.relatorio(T)) === JSON.stringify(D.relatorio(T)), 'o que fica salvo volta igual');
ok(D.paraSalvar(T + 1000) === null, 'sem mudança, não grava de novo');
D2.carregar({ eventos: 'x', mortes: { __proto__: 1, abc: 2 }, fotos: [{ t: 'a' }] }); ok(true, 'save estragado não derruba');

// 48 h: o velho sai
D.ler([s], null, T + (DIARIO_BOTS.guardaH + 2) * 3600e3);
const V = D.relatorio(T + (DIARIO_BOTS.guardaH + 2) * 3600e3);
ok(!V.eventos.length && !Object.keys(V.mortes).length && !V.corridas.length && V.fotos.every((f) => f.t > T), 'depois de 48 h o velho sai');

// barato: uma leitura com o mundo todo
const t0 = performance.now(); for (let i = 0; i < 20; i++) D.ler([s], null, T + (DIARIO_BOTS.guardaH + 3) * 3600e3 + i * 60e3); const ms = (performance.now() - t0) / 20;
ok(ms < 20, `leitura de 1 min custa ${ms.toFixed(2)} ms`);

// ganchos no servidor
const idx = readFileSync(new URL('../../server/index.js', import.meta.url), 'utf8');
ok(/diarioBots\.ler\(/.test(idx) && /diarioBots\.corrida\(/.test(idx) && /diario24h/.test(idx) && /gravarMundo\('diario_bots'/.test(idx) && /lerMundo\('diario_bots'\)/.test(idx), 'servidor lê, grava, carrega e mostra no /npcs.json com crachá');
