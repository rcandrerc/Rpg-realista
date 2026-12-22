// Para os testes das missões (André 2026-11-27 desligou as missões: MISSOES_LIGA em shared/dados.js). O que segue
// desligado (as missões do Aldo) continua no jogo para voltar depois, então estes testes rodam com tudo ligado. A história
// saiu do jogo em 2026-12-22 e não tem mais chave aqui. Uso: import './_missoes-ligadas.mjs'; (antes de criar a
// Simulacao). O teste missoes-desligadas.mjs confere o jogo como está.
import { MISSOES_LIGA } from '../../shared/dados.js';
for (const k of Object.keys(MISSOES_LIGA)) MISSOES_LIGA[k] = true;
