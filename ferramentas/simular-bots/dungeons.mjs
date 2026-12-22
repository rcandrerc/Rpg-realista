// Simulado só das dungeons dos clãs bot (André 2026-12-22: "antes de dar merge... faz um simulado só das dungeons, dos bots
// fazendo dungeons"). Roda o código de verdade (shared/) numa Simulacao desta máquina, sem tocar o servidor de produção.
// Cada clã bot com o líder no nível de sempre, completo (líder + 4: recrutas novos no nível do líder, com o equipamento de
// recruta), sem vida extra; no Baú do Clã o material de um passe de cada dungeon que o nível abre. Sem empurrão: o líder
// decide sozinho (DUNGEON_CLA), anda até a gruta pelo mapa, faz o passe, entra com o clã e tenta vencer.
// Uso: node ferramentas/simular-bots/dungeons.mjs [horas de jogo=3]   (CLAS=chama,geada: só esses; SAIDA=arquivo.json)
import '../testes/_relogio-fixo.mjs';
import { writeFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, DUNGEONS } from '../../shared/index.js';
import { DUNGEON_CLA } from '../../shared/regra-bot.js';
import { sortearRecruta } from '../../shared/cla.js';
import { guardar } from '../../shared/progresso.js';

console.warn = () => {};
const HORAS = Number(process.argv[2] || 3), SO = process.env.CLAS ? process.env.CLAS.split(',') : null;
DUNGEON_CLA.ligado = true;
DUNGEON_CLA.hora = [11, 14]; // o relógio começa às 12h de Brasília: cada clã sai entre 11h e 13h (o que passou das 12h espera a hora dele)
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Observador', undefined, { conta: 11 }); p.criando = false; p.x = -1500; p.z = -1500;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const clas = CLAS_NPC.filter((C) => !SO || SO.includes(C.id));
for (const C of CLAS_NPC) if (!clas.includes(C)) s.dgCla = { ...(s.dgCla || {}), clas: { ...(s.dgCla?.clas || {}), [C.id]: { fase: 'feita' } } };
const doCla = (C) => s.amigosIa.filter((x) => x.amiga && (x.AMIGA.id === C.lider || x.AMIGA.clanpc === C.id || (C.membros || []).includes(x.AMIGA.id)));
const R = {};
for (const C of clas) {
  const E = s.clasNpc[C.id], L = s.jogadores.get(C.lider); if (!L) continue;
  for (let i = 0; doCla(C).length < 1 + CLA.recrutas && i < 8; i++) { const m = sortearRecruta(Math.random, CLA.tiers[1] || CLA.tiers[0], L.prog.nivel | 0, Date.now()); E.m.push(m); s.criarRecrutaNpc(C, m, true); }
  E.bau ||= Array(CLA.bauCla || 60).fill(null);
  const nv = Math.min(...doCla(C).map((x) => x.amiga.prog.nivel | 0));
  const abre = DUNGEONS.filter((D) => D.corrida && D.passe?.usa && (D.corrida.nivel || 1) <= nv + DUNGEON_CLA.acima);
  for (const D of abre) for (const [k, n] of Object.entries(D.passe.usa)) guardar(E.bau, { k, n });
  R[C.id] = { cla: C.n, raca: C.raca, lider: L.nome, nvLider: L.prog.nivel | 0, grupoNv: doCla(C).map((x) => x.amiga.prog.nivel | 0), materialPara: abre.map((D) => D.nome), log: [] };
}
const t0 = s.tempo;
// o que acontece: o diário de cada líder (evolucaoAmiga 'dungeon') e as corridas
const evo = Simulacao.prototype.evolucaoAmiga;
Simulacao.prototype.evolucaoAmiga = function (j, k, txt, ...r) { if (k === 'dungeon') for (const C of clas) if (C.lider === j?.id && R[C.id]) R[C.id].log.push(`${Math.round((this.tempo - t0) / 60)} min: ${txt}`); return evo.call(this, j, k, txt, ...r); };
const corridas = new Map();
for (let i = 0; i < HORAS * 3600 * 20; i++) {
  s.passo(0.05);
  if (i % 20) continue;
  for (const C of clas) {
    const G = s.dgCla?.clas?.[C.id], r = R[C.id]; if (!G || !r) continue;
    if (G.fase !== r.fase) { r.log.push(`${Math.round((s.tempo - t0) / 60)} min: fase ${G.fase}`); r.fase = G.fase; }
    if (G.cr && !corridas.has(G.cr)) { const Cr = s.corridas.get(G.cr); if (Cr) corridas.set(G.cr, { C, Cr, ini: s.tempo }); }
  }
  for (const [id, o] of corridas) {
    if (o.fim) continue;
    const Cr = o.Cr, r = R[o.C.id];
    if (Cr.tFim != null && !o.venceu) { o.venceu = true; r.venceu = Math.round((Cr.tFim - o.ini) / 60); }
    if (Cr.acabou || !s.corridas.has(id)) {
      o.fim = true;
      Object.assign(r, { dungeon: Cr.def.nome, nvDungeon: Cr.def.corrida.nivel, grupo: Cr.membros.size, ondas: `${Cr.ondas.filter((w) => w.feita).length}/${Cr.ondas.length}`, mortos: Cr.mortos | 0, quedas: [...(Cr.mortes?.values() || [])].reduce((a, b) => a + b, 0), minutos: Math.round((s.tempo - o.ini) / 60), resultado: Cr.tFim != null ? 'vitória' : 'derrota/tempo' });
    }
  }
  if (clas.every((C) => s.dgCla?.clas?.[C.id]?.fase === 'feita')) break;
}
for (const C of clas) { const r = R[C.id]; if (!r) continue; r.fase = s.dgCla?.clas?.[C.id]?.fase || 'não decidiu'; }
const linhas = Object.values(R).map((r) => `${r.cla} (${r.lider} Nv ${r.nvLider}, grupo ${r.grupoNv.join('/')}): ${r.dungeon ? `${r.dungeon} Nv ${r.nvDungeon}, ${r.grupo} no grupo, ${r.ondas} ondas, ${r.mortos} monstros, ${r.quedas} quedas, ${r.minutos} min -> ${r.resultado}` : `sem dungeon (${r.fase})`} | ${r.log.join(' · ')}`);
console.log(linhas.join('\n'));
console.log(`teleportes de bot: ${s.teleportes | 0} · tempo de jogo ${Math.round((s.tempo - t0) / 60)} min`);
if (process.env.SAIDA) writeFileSync(process.env.SAIDA, JSON.stringify(R, null, 1));
