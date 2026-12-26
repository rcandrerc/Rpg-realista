// Dungeon do clã bot: monstro do outro lado da quina do corredor (simulado de guerra 26/12, Forja Afundada perdida por tempo
// com o guia 40 min contra a parede em 1539,1016 e 1277,1055). Ele tem de dar a volta e chegar no monstro.
// Uso: node ferramentas/testes/dungeon-cla-quina.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, DUNGEONS, CLAS_NPC } from '../../shared/index.js';
import { noDungeon } from '../../shared/dungeon.js';
import { DUNGEON_CLA, diaBrasilia } from '../../shared/regra-bot.js';
console.warn = () => {};
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALHOU') + ' ' + m); if (!c) falhas++; };
DUNGEON_CLA.ligado = true;
const s = new Simulacao(MAPA_CLAREIRA), p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 });
Object.assign(p, { criando: false, x: -900, z: -900 });
s.carregarClasNpc(null);
const C = CLAS_NPC.find((o) => o.id === 'chama');
const ctx = s.amigosIa.find((x) => x.AMIGA.id === C.lider); ctx.amigaEntrar('P', false);
const L = ctx.amiga; for (let i = 0; i < 20; i++) s.passo(0.05);
L.prog.nivel = 80; L.time = null; L.ia.caravana = null;
const def = DUNGEONS.find((D) => D.id === 'forja'), Cr = s.abrirCorrida(L, def); Cr.cla = C.id;
s.entrarNaDungeon(Cr, L);
s.dgCla = { dia: diaBrasilia(Date.now()), clas: Object.fromEntries(CLAS_NPC.map((o) => [o.id, { fase: 'feita' }])) };
const DT = 0.25; // o passo do simulado (com 0,05 o desvio de parede às vezes salva)
s.dgCla.clas[C.id] = { fase: 'dentro', dg: 'forja', cr: Cr.id, t1: s.tempo, grupo: [L.id] };
const por = (o, x, z) => Object.assign(o, { x, z, y: noDungeon(Cr.D, x, z)?.y ?? o.y, vy: 0, chao: true });
for (const [de, alvo] of [[[1539.15, 1016.2], [1559.78, 1025.32]], [[1276.9, 1055.3], [1274.1, 1052.78]]]) {
  let mob = [...Cr.mobs].find((e) => !e.morto);
  for (let t = 0; t < 120 && !mob; t += 0.05) { L.vida = L.vidaMax = 4e6; s.passo(0.05); mob = [...Cr.mobs].find((e) => !e.morto); }
  if (!mob) { ok(false, 'a primeira onda nasceu'); break; }
  L.ia.dgRota = null; mob.vida = mob.vidaMax = 1e7;
  let bateu = 0;
  for (let t = 0; t < 40 && !bateu; t += DT) {
    L.vida = L.vidaMax = 4e6; for (const e of Cr.mobs) if (e !== mob) e.morto = true; por(mob, ...alvo); mob.trava = 1;
    if (t < 4) { por(L, ...de); mob.vida = mob.vidaMax; } // já lutando com ele quando começa a contar
    s.passo(DT); if (t >= 4 && mob.vida < mob.vidaMax) bateu = t;
  }
  ok(bateu, `da quina ${de} o guia dá a volta e acerta o monstro em ${alvo} (${bateu ? `aos ${bateu.toFixed(0)} s` : 'nunca'}; parou em ${L.x.toFixed(0)},${L.z.toFixed(0)})`);
}
console.log(falhas ? `${falhas} falha(s)` : 'tudo certo'); process.exit(falhas ? 1 : 0);
