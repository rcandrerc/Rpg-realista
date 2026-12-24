// Simulado só das dungeons dos clãs bot (André 2026-12-22: "antes de dar merge... faz um simulado só das dungeons, dos bots
// fazendo dungeons"). Roda o código de verdade (shared/) numa Simulacao desta máquina, sem tocar o servidor de produção.
// Cada clã bot com o líder no nível de sempre, completo (líder + 4: recrutas novos no nível do líder, com o equipamento de
// recruta), sem vida extra; no Baú do Clã o material de um passe de cada dungeon que o nível abre. Sem empurrão: o líder
// decide sozinho (DUNGEON_CLA), anda até a gruta pelo mapa, faz o passe, entra com o clã e tenta vencer.
// Uso: node ferramentas/simular-bots/dungeons.mjs [horas de jogo=3]   (CLAS=chama,geada: só esses; SAIDA=arquivo.json;
// NIVEL=46,50,62: o grupo todo de cada clã nesse nível, na ordem dos clãs; EPICO=1: todo o equipamento Épico, então a
// pedra que falta é a Lendária e o líder vai na mais forte que dá; SEM_MATERIAL=1: começa sem nenhum material de passe, para
// ver o clã farmar, guardar e fazer o passe sozinho; a cada 2 h de jogo o log mostra o material do clã)
import '../testes/_relogio-fixo.mjs';
import { writeFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, DUNGEONS } from '../../shared/index.js';
import { DUNGEON_CLA } from '../../shared/regra-bot.js';
import { sortearRecruta } from '../../shared/cla.js';
import { guardar, contar } from '../../shared/progresso.js';

console.warn = () => {};
const HORAS = Number(process.argv[2] || 3), DT = Number(process.env.DT || 0.05), SO = process.env.CLAS ? process.env.CLAS.split(',') : null;
DUNGEON_CLA.ligado = true;
if (!process.env.SEM_MATERIAL) DUNGEON_CLA.hora = [11, 14]; // o relógio começa às 12h de Brasília: cada clã sai entre 11h e 13h (o que passou das 12h espera a hora dele)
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
  const iC = clas.indexOf(C), NV = process.env.NIVEL?.split(',').map(Number);
  if (NV) for (const x of doCla(C)) { const P = x.amiga.prog, n = NV[iC % NV.length]; if (n > (P.nivel | 0)) P.pontos = (P.pontos | 0) + (n - (P.nivel | 0)) * 2; P.nivel = n; x.pontosAmiga?.(x.amiga); } // os pontos de atributo do nível, como quem subiu jogando (PONTOS_POR_NIVEL)
  if (process.env.EPICO) for (const x of doCla(C)) for (const it of Object.values(x.amiga.prog.equip || {})) if (it && typeof it === 'object' && it.r != null) it.r = 2;
  for (const x of doCla(C)) { s.aplicarStatus?.(x.amiga); x.amiga.vida = x.amiga.vidaMax; }
  E.bau ||= Array(CLA.bauCla || 60).fill(null);
  const nv = Math.min(...doCla(C).map((x) => x.amiga.prog.nivel | 0));
  const abre = DUNGEONS.filter((D) => D.corrida && D.passe?.usa && (D.corrida.nivel || 1) <= nv + DUNGEON_CLA.acima);
  if (process.env.SEM_MATERIAL) { const ks = new Set(DUNGEONS.flatMap((D) => [D.passe?.k, ...Object.keys(D.passe?.usa || {})]).filter(Boolean)); for (const m of [E.bau, ...doCla(C).map((x) => x.amiga.prog.mochila)]) for (let i = 0; i < m.length; i++) if (m[i] && ks.has(m[i].k)) m[i] = null; }
  else for (const D of abre) for (const [k, n] of Object.entries(D.passe.usa)) guardar(E.bau, { k, n });
  R[C.id] = { cla: C.n, raca: C.raca, lider: L.nome, nvLider: L.prog.nivel | 0, grupoNv: doCla(C).map((x) => x.amiga.prog.nivel | 0), materialPara: abre.map((D) => D.nome), log: [] };
}
const t0 = s.tempo;
// o que acontece: o diário de cada líder (evolucaoAmiga 'dungeon') e as corridas
const evo = Simulacao.prototype.evolucaoAmiga;
Simulacao.prototype.evolucaoAmiga = function (j, k, txt, ...r) { if (k === 'dungeon') for (const C of clas) if (C.lider === j?.id && R[C.id]) R[C.id].log.push(`${Math.round((this.tempo - t0) / 60)} min: ${txt}`); return evo.call(this, j, k, txt, ...r); };
const corridas = new Map();
for (let i = 0; i < HORAS * 3600 / DT; i++) {
  s.passo(DT);
  if (i % Math.round(1 / DT)) continue;
  if (process.env.SEM_MATERIAL && i % Math.round(7200 / DT) === 0) for (const C of clas) {
    const E = s.clasNpc[C.id], ms = [E.bau || [], ...doCla(C).map((x) => x.amiga.prog.mochila)], D = DUNGEONS.find((o) => o.id === 'montanha');
    const tem = Object.keys(D.passe.usa).map((k) => `${k} ${ms.reduce((t, m) => t + contar(m, k), 0)}/${D.passe.usa[k]}`).join(', ');
    const fn = doCla(C).map((x) => x.amiga.ia?.funcao?.k || x.amiga.ia?.av?.fase || '-').join('/');
    R[C.id]?.log.push(`${Math.round((s.tempo - t0) / 60)} min: material ${tem} · tarefas ${fn}`);
    console.error(`[${C.id} ${Math.round((s.tempo - t0) / 60)} min] ${tem}`);
  }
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
