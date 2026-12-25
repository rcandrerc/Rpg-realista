import { CIDADE } from '../shared/dados.js';
import { motivoZonaCidade, raioCidade, retPredio } from '../shared/cidade.js';
// Recolhe, uma vez só, todas as cidades de clã bot, no PVE e no PVP (André 2026-12-24, com o raio menor: "remove todas as vilas
// do bot e os bots voltam no chão. Só não remove a minha"), e as de jogador Nv 3+ que estão na zona segura ("só tira a base de
// todo mundo que tiver na área PVE... se tiver alguém já na base PVP, você deixa lá"). A cidade espera inteira (shared/base.js
// recolherBases) e volta montada: o jogador escolhe no mapa, o líder bot já aqui. Para voltar atrás: a cópia do banco de antes
// em dados/copias/antes-<CHAVE>.db (fora do rodízio), ou só o estado das bases, em 'bases_cla_antes_recolher' da tabela mundo
export const CHAVE = 'recolher_cidades_bot_2026_12_24';
// ligado em 24/12 depois da conferência na cópia do save de hoje (robôs de cenário,
// cenário 'recolher', ferramentas/robo-cenarios/recolher.mjs). ligado: os testes e a conferência passam true
export const RECOLHER_LIGADO = true;
export const saiDoChao = (B) => B.k[0] === 'n' || !!motivoZonaCidade(B.nv, B.x, B.z);
// o prédio (e a rua) da cidade bot além do limite dela não volta: o líder constrói outro dentro
export const foraDoLimite = (B, p) => { const R = retPredio(0, 0, p); return !!R && Math.hypot(Math.max(-R.x0, R.x1), Math.max(-R.z0, R.z1)) > raioCidade(B); };
function tirarForaDoLimite(B) {
  const C = B.cidade, raio = raioCidade(B); if (!C?.pr) return 0;
  const n = C.pr.length; C.pr = C.pr.filter((p) => !foraDoLimite(B, p));
  for (const [k, passo] of [['chao', CIDADE.chao.grade], ['pin', 1]]) if (C[k]) { C[k] = C[k].filter((o) => Math.hypot(o[0], o[1]) * passo <= raio); if (!C[k].length) delete C[k]; }
  return n - C.pr.length;
}
export function recolherCidades(contas, sim, ligado = RECOLHER_LIGADO) {
  if (!ligado || contas.lerMundo(CHAVE)) return 0;
  const antes = contas.lerMundo('bases_cla');
  if (!antes || !Object.keys(antes).length) { contas.gravarMundo(CHAVE, { t: Date.now(), n: 0 }); return 0; }
  const copia = contas.copiaAntes(CHAVE);
  contas.gravarMundo('bases_cla_antes_recolher', antes);
  const n = sim.recolherBases(saiDoChao);
  let fora = 0; for (const B of Object.values(sim.basesGuardadas || {})) if (B.k[0] === 'n') fora += tirarForaDoLimite(B);
  sim.passoBasesNpc(); // os líderes bot escolhem o lugar deles agora, antes de alguém entrar
  for (const l of sim.lotesParaSalvar()) contas.salvarLote(l);
  { const v = sim.packsBaseParaSalvar(); if (v) contas.gravarMundo('packs_base', v); }
  sim.salvarBases();
  const bots = Object.keys(antes).filter((k) => k[0] === 'n' && sim.basesCla[k] && (sim.basesCla[k].x !== antes[k].x || sim.basesCla[k].z !== antes[k].z)).length, ficou = Object.keys(sim.basesGuardadas || {}).length;
  contas.gravarMundo(CHAVE, { t: Date.now(), n, bots, ficou, fora, copia });
  console.log(`cidades: ${n} recolhidas, ${bots} de clã bot já recolocadas, ${ficou} esperando o dono, ${fora} prédios fora do limite saíram (cópia: ${copia})`);
  return n;
}
