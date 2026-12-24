// Recolhe as cidades evoluídas (Nv 3+) que estão na zona segura, uma vez só (André 2026-12-24: "só tira a base de todo mundo
// que tiver na área PVE... se tiver alguém já na base PVP, você deixa lá"): o mapa novo jogou elas lá. A cidade espera inteira (shared/base.js
// recolherBases) e volta montada: o jogador escolhe no mapa, o líder bot já aqui. Para voltar atrás: a cópia do banco de antes
// em dados/copias/antes-<CHAVE>.db (fora do rodízio), ou só o estado das bases, em 'bases_cla_antes_recolher' da tabela mundo
export const CHAVE = 'recolher_cidades_2026_12_24';
// false = ainda não recolhe no servidor de verdade: liga depois que a conferência na cópia do save de hoje passar (robôs de
// cenário com o cenário 'recolher', ferramentas/robo-cenarios/recolher.mjs). ligado: os testes e a conferência passam true
export const RECOLHER_LIGADO = false;
export function recolherCidades(contas, sim, ligado = RECOLHER_LIGADO) {
  if (!ligado || contas.lerMundo(CHAVE)) return 0;
  const antes = contas.lerMundo('bases_cla');
  if (!antes || !Object.keys(antes).length) { contas.gravarMundo(CHAVE, { t: Date.now(), n: 0 }); return 0; }
  const copia = contas.copiaAntes(CHAVE);
  contas.gravarMundo('bases_cla_antes_recolher', antes);
  const n = sim.recolherBases();
  sim.passoBasesNpc(); // os líderes bot escolhem o lugar deles agora, antes de alguém entrar
  for (const l of sim.lotesParaSalvar()) contas.salvarLote(l);
  { const v = sim.packsBaseParaSalvar(); if (v) contas.gravarMundo('packs_base', v); }
  sim.salvarBases();
  const bots = Object.keys(antes).filter((k) => k[0] === 'n' && sim.basesCla[k] && (sim.basesCla[k].x !== antes[k].x || sim.basesCla[k].z !== antes[k].z)).length, ficou = Object.keys(sim.basesGuardadas || {}).length;
  contas.gravarMundo(CHAVE, { t: Date.now(), n, bots, ficou, copia });
  console.log(`cidades: ${n} recolhidas, ${bots} de clã bot já recolocadas, ${ficou} esperando o dono (cópia: ${copia})`);
  return n;
}
