// REGRA ÚNICA DOS BOTS (André 2026-12-02: "meus recrutas, os recrutas do Dário, os recrutas dos Geadas, são todos o mesmo
// cérebro. Todos os líderes têm o mesmo cérebro dos recrutas, com a diferença do adicional de cuidar do clã").
// Todo bot que não é jogador real segue as regras daqui, sem exceção: recruta do jogador, recruta de clã bot (Geada e Dário),
// membro antigo (Kira, Lis, Cecília...) e líder. O líder só soma as tarefas de líder (ordens, carrinho, pack, base, caravana).
// - VIGOR limita o farm: com ordem de farmar, todos param em CARAVANA.vigorPiso (20%).
// - MORAL limita o grind (próximos PRs): diária, zera à meia-noite, cai até 0 com 3 h de grind sozinho; no time com
//   jogador real a XP é normal. Online ou offline tanto faz.
// TRAVA (ferramentas/testes/regra-unica-bots.mjs, roda em todo PR): falha se aparecer regra nova separando um tipo de bot
// do outro fora deste arquivo. Regra de bot nova entra AQUI, valendo para todos.
import { CARAVANA } from './dados.js';

// o papel do bot: 'lider' (líder de clã bot) ou 'recruta' (todos os outros: o cérebro é o mesmo)
export function papelBot(ctx) { return ctx?.AMIGA ? (ctx.liderClaBotAmiga?.() ? 'lider' : 'recruta') : null; }
// é membro de algum clã (do jogador ou bot), com ordem dada por um líder?
export function membroDeCla(ctx) { const A = ctx?.AMIGA; return !!A && !!(A.recruta || A.clanpc || ctx.fixoClaNpc?.(ctx)); }
// o vigor que fica guardado quando a ordem é farmar (vMax: o vigor máximo dele)
export function pisoVigorOrdem(vMax) { return CARAVANA.vigorPiso * vMax; }
