// Continuar um simulado de onde parou (2026-12-26: a rodada com 6 clãs cheios passa das 6 h de uma máquina do GitHub). Guarda no
// fim do dia o mesmo que o servidor guarda no banco (server/index.js salvarProgressos e os ao... da sala) e abre de novo na mesma
// ordem dele: para os bots é um reinício do servidor à meia-noite, como os que acontecem de verdade.
import { gzipSync, gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

export const lerSalvo = (arq) => JSON.parse(gunzipSync(readFileSync(arq)).toString());

// ouve o que a simulação manda gravar; w começa com o que foi lido
export function gravador(s, w = {}) {
  w.lotes ||= {}; w.npc ||= {};
  const cop = (v) => JSON.parse(JSON.stringify(v));
  s.aoBosses = (e) => { w.bosses = cop(e); }; s.aoGuerraMes = (e) => { w.guerraMes = cop(e); };
  return {
    w,
    grava(arq, agora, extra) {
      for (const ctx of s.amigosIa) ctx.guardarAmiga();
      for (const l of s.lotesParaSalvar()) w.lotes[l.id] = l;
      for (const n of s.npcsParaSalvar()) w.npc[n.id] = n.dados;
      for (const id of s.npcsParaApagar()) delete w.npc[id];
      for (const [k, f] of [['veios', 'veiosParaSalvar'], ['plantio', 'plantioParaSalvar'], ['packs', 'packsBaseParaSalvar']]) { const v = s[f](); if (v) w[k] = v; }
      const kein = s.keingeamParaSalvar?.(true); if (kein) w.kein = kein;
      w.clasNpc = s.clasNpc; w.bases = { ...s.basesCla, ...s.basesGuardadas }; w.leilao = s.leilao?.estado?.() || null;
      writeFileSync(arq + '.tmp', gzipSync(JSON.stringify({ ...w, agora, extra }))); renameSync(arq + '.tmp', arq);
    },
  };
}

// antes de os bots entrarem no mundo, na ordem do servidor
export function abrir(s, w, Leilao) {
  s.carregarLotes(Object.values(w.lotes).filter((l) => l.dono).map((l) => ({ ...l })));
  if (w.bosses) s.carregarBosses(w.bosses);
  if (w.guerraMes) s.carregarGuerraMes(w.guerraMes);
  s.carregarClasNpc(w.clasNpc); s.carregarBases(w.bases);
  s.carregarPlantio(w.plantio); s.carregarPacksBase(w.packs); s.carregarVeios(w.veios);
  if (w.leilao) s.leilao = new Leilao(w.leilao);
  s.lerNpc = (id) => w.npc[id];
  for (const [id, d] of Object.entries(w.npc)) s.carregarNpc(id, d);
}
