// Revanche do líder de clã bot (André 2026-12-02): "ele morrendo 2 vezes, ele chama todos os recrutas dele para ajudar...
// só vai quando estiver junto... vai junto e tenta matar, por 2 vezes também. Se ele não conseguir matar, ele muda de campo".
// Vale para todo líder de clã bot (o mesmo cérebro). Estado no clã (E.rev, E.evita), salvo com os clãs bot:
//  1) o líder morre 2x na guerra (golpe final de alguém da outra raça) no mesmo campo de caça, dentro de REVANCHE.janela
//     -> E.rev = { campo, fase: 'juntar' }: todos os recrutas recebem "Proteger o líder" e vêm até ele; ele espera parado
//  2) todos os recrutas vivos a até REVANCHE.perto m -> fase 'ir': o grupo volta junto para o mesmo campo e grinda lá
//  3) mais REVANCHE.mortes mortes dele ali -> desiste: o campo fica de fora por REVANCHE.evitaH horas (E.evita)
//     REVANCHE.calma min no campo sem morrer -> venceu: fica grindando lá e os recrutas voltam às ordens de sempre
//  Sem juntar todos em REVANCHE.espera min: desiste do mesmo jeito (nunca vai um de cada vez)
import { CLAS_NPC } from './dados.js';

export const REVANCHE = { ligado: true, mortes: 2, janela: 3600, perto: 25, espera: 600, calma: 1200, evitaH: 3 };

export const Revanche = {
  // o clã bot de que este ctx é líder (null = não é líder de clã bot)
  claRevancheDe(ctx) { const C = CLAS_NPC.find((o) => o.lider === ctx?.AMIGA?.id); const E = C && this.clasNpc?.[C.id]; return C && E ? { C, E } : null; },
  // o líder caiu (cabecaAmiga, antes de textoMorteAmiga): q = j.quedaDe, campo = o campo onde estava
  revancheMorteNpc(ctx, j, q, campo) {
    if (!REVANCHE.ligado || !q?.guerra || !campo?.id) return;
    const K = this.claRevancheDe(ctx); if (!K) return;
    const { E } = K, t = this.tempo, R = E.rev;
    if (R && R.campo === campo.id && R.fase !== 'juntar') { // morreu de novo na revanche
      if (++R.n >= REVANCHE.mortes) this.desistirRevancheNpc(E, R.campo);
      this.salvarClasNpc?.(); return;
    }
    if (R) return;
    const M = (E.mortesCampo ||= {}), m = M[campo.id] && t - M[campo.id].t < REVANCHE.janela ? M[campo.id] : (M[campo.id] = { n: 0, t });
    m.n++; m.t = t;
    if (m.n >= REVANCHE.mortes) { delete M[campo.id]; E.rev = { campo: campo.id, nome: campo.nome || '', fase: 'juntar', n: 0, t0: t }; this.logCar?.(E, `O líder chamou o clã todo para a revanche em ${campo.nome || 'um campo'}`); }
    this.salvarClasNpc?.();
  },
  desistirRevancheNpc(E, campo) {
    (E.evita ||= {})[campo] = Date.now() + REVANCHE.evitaH * 3600e3; E.rev = null;
    this.logCar?.(E, 'O líder desistiu da revanche e mudou de campo');
  },
  // os campos que o clã evita agora (campoAmiga): Set de ids, ou null
  camposEvitaNpc(ctx) {
    const C = CLAS_NPC.find((o) => o.lider === ctx?.AMIGA?.id) || this.claBotDe?.(ctx), E = C && this.clasNpc?.[C.id]; if (!E?.evita) return null;
    const agora = Date.now(), s = new Set(); for (const [k, ate] of Object.entries(E.evita)) if (ate > agora) s.add(k); else delete E.evita[k];
    return s.size ? s : null;
  },
  // na hora de escolher o campo (escolher do líder): null = segue normal; { parar: true } = espera o grupo; { c } = vai neste campo
  revancheEscolhaNpc(ctx, j) {
    const K = this.claRevancheDe(ctx), R = K?.E.rev; if (!R) return null;
    const { C, E } = K, t = this.tempo, c = this.cacas?.find((o) => o.def.id === R.campo)?.def;
    if (!c) { E.rev = null; return null; }
    if (R.fase === 'juntar') {
      const vivos = this.amigosIa.filter((x) => x.amiga && !x.amiga.morto && x.AMIGA.id !== C.lider && (E.m || []).some((m) => m.id === x.AMIGA.id));
      const juntos = vivos.length > 0 && vivos.every((x) => Math.hypot(x.amiga.x - j.x, x.amiga.z - j.z) <= REVANCHE.perto);
      if (juntos) { R.fase = 'ir'; R.t1 = t; this.salvarClasNpc?.(); return { c }; }
      if (t - R.t0 > REVANCHE.espera) { this.desistirRevancheNpc(E, R.campo); this.salvarClasNpc?.(); return null; } // nunca vai um de cada vez
      return { parar: true };
    }
    if (t - (R.t1 ?? t) > REVANCHE.calma) { E.rev = null; this.salvarClasNpc?.(); return null; } // ficou lá sem morrer: venceu, grinda normal
    return { c };
  },
  revancheAtivaNpc(E) { return !!E?.rev; },
};
