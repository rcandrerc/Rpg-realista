// Dungeon do clã bot, uma vez por dia (André 2026-12-22, shared/regra-bot.js DUNGEON_CLA): o líder escolhe a dungeon pela
// pedra que o grupo precisa, faz o passe com o material do clã, abre o selo para o clã inteiro (líder + 4, CORRIDA.grupoMax 5),
// limpa as ondas, mata o chefe, todos ganham o baú e saem; no mesmo dia não vai de novo. Os monstros da corrida brigam com
// os bots sem time (ehAlvo) e os bots não saem sozinhos da dungeon (jogadorDaCorridaBot conta a corrida do clã bot).
// Uso: node ferramentas/testes/dungeon-cla-bots.mjs [clã]   (padrão: chama)
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, DUNGEONS, CORRIDA, CLAS_NPC, CLA } from '../../shared/index.js';
import { DUNGEON_CLA, guardaPasseBot, diaBrasilia } from '../../shared/regra-bot.js';
import { contar, guardar } from '../../shared/progresso.js';
import { sortearRecruta } from '../../shared/cla.js';

console.warn = () => {};
let falhas = 0;
const ok = (c, msg) => { console.log((c ? 'ok    ' : 'FALHOU') + ' ' + msg); if (!c) falhas++; };
const seg = (s, t, fim) => { for (let i = 0; i < Math.round(t * 20); i++) { s.passo(0.05); if (fim?.()) return true; } return !!fim?.(); };

DUNGEON_CLA.ligado = true;
DUNGEON_CLA.hora = [11, 13]; // o relógio dos testes é 12h de Brasília: todo clã já está na hora dele
const ID = process.argv[2] || 'chama';
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((o) => o.id === ID), E = s.clasNpc[C.id];
// o clã completo: líder + 4 (recrutas novos até fechar)
const doCla = () => s.amigosIa.filter((x) => x.amiga && (x.AMIGA.id === C.lider || x.AMIGA.clanpc === C.id || (C.membros || []).includes(x.AMIGA.id)));
for (let i = 0; doCla().length < 1 + CLA.recrutas && i < 6; i++) { const m = sortearRecruta(Math.random, CLA.tiers[0], 30, Date.now()); E.m.push(m); s.criarRecrutaNpc(C, m, true); }
seg(s, 2);
const ctxs = doCla();
const L = s.jogadores.get(C.lider);
ok(!!L && ctxs.length >= 2, `clã ${C.n}: líder ${L?.nome} e ${ctxs.length - 1} membros no mundo`);
// só este clã vai hoje (os outros já "foram")
s.dgCla = { dia: diaBrasilia(Date.now()), clas: Object.fromEntries(CLAS_NPC.filter((o) => o.id !== ID).map((o) => [o.id, { fase: 'feita' }])) };
// o grupo: Nv 30 (a Fenda do Warrok, Nv 20, é a que o nível abre com folga) e vida de sobra (o teste é do caminho, não do equilíbrio)
for (const x of ctxs) { const a = x.amiga; a.prog.nivel = 30; a.vida = a.vidaMax = 4e6; a.time = null; x.AMIGA && (a.ia.caravana = null); a.ia.raid = null; a.ia.voltaBase = null; }
const G0 = DUNGEONS.find((D) => D.id === 'montanha');
// o material do passe da Fenda no Baú do Clã (nada na mochila do líder)
for (const k of Object.keys(G0.passe.usa)) for (const x of ctxs) { const m = x.amiga.prog.mochila; for (let i = 0; i < m.length; i++) if (m[i]?.k === k) m[i] = null; }
E.bau ||= Array(60).fill(null);
for (const [k, n] of Object.entries(G0.passe.usa)) guardar(E.bau, { k, n });
ok(Object.keys(guardaPasseBot(s, ctxs[0], ctxs[0].amiga)).includes('fragmento'), 'bot do clã guarda o material dos passes (não vende)');
// o líder já perto da boca da gruta (a viagem pelo mapa é a de sempre)
const b = G0.T.amostras[0]; Object.assign(L, { x: b.x + 8, z: b.z + 3, y: s.terreno.altura(b.x + 8, b.z + 3) });
L.ia.dgClaT = 0; // no começo (Nv 1, sem material) ele já olhou: olha de novo agora
let Cr = null;
seg(s, 300, () => (Cr = L.corrida ? s.corridas.get(L.corrida) : null));
ok(!!Cr && Cr.dg === 'montanha' && Cr.cla === C.id, `o líder abriu a ${Cr?.def?.nome || '?'} para o clã`);
if (!Cr) { console.log(`${falhas} falha(s)`); process.exit(1); }
ok(Cr.membros.size >= 2 && Cr.membros.size <= CORRIDA.grupoMax, `grupo de ${Cr.membros.size} (máximo ${CORRIDA.grupoMax}): ${[...Cr.membros].map((id) => s.jogadores.get(id)?.nome).join(', ')}`);
ok(Object.keys(G0.passe.usa).every((k) => contar(E.bau, k) === 0), 'o passe gastou o material do Baú do Clã');
const grupo = [...Cr.membros].map((id) => s.jogadores.get(id));
ok(grupo.every((o) => s.naDungeon(o)), 'o clã inteiro apareceu lá dentro');
const ondas = Cr.ondas.length, t0 = s.tempo;
let maxLonge = 0;
const venceu = seg(s, DUNGEON_CLA.dentro, () => { for (const o of grupo) if (!o.morto && o.corrida === Cr.id) maxLonge = Math.max(maxLonge, Math.hypot(o.x - L.x, o.z - L.z)); return Cr.tFim != null || Cr.acabou; });
ok(venceu && Cr.tFim != null, `venceu: ${Cr.ondas.filter((w) => w.feita).length} de ${ondas} ondas, chefe morto em ${Math.round(s.tempo - t0)} s (${Cr.mortos | 0} monstros)`);
ok(maxLonge < 60, `o grupo andou junto (o mais longe do líder: ${Math.round(maxLonge)} m)`);
const pedras = grupo.map((o) => o.prog.mochila.filter((it) => it && /^(runa|selo)_/.test(it.k)).length);
ok(pedras.every((n) => n >= 1), `cada um ganhou o baú (pedras: ${pedras.join(', ')})`);
seg(s, CORRIDA.sair + 30, () => !s.corridas.has(Cr.id));
ok(!s.corridas.has(Cr.id) && grupo.every((o) => !o.corrida && !s.naDungeon(o)), 'acabou e todos saíram pelo selo');
seg(s, 5);
ok(s.dgCla.clas[C.id]?.fase === 'feita', 'a dungeon do clã de hoje está feita');
for (const [k, n] of Object.entries(G0.passe.usa)) guardar(E.bau, { k, n });
seg(s, 120);
ok(!L.corrida && s.dgCla.clas[C.id]?.fase === 'feita', 'no mesmo dia não vai de novo, mesmo com material');
console.log(falhas ? `${falhas} falha(s)` : 'tudo ok');
process.exit(falhas ? 1 : 0);
