// Para os testes da base antiga do clã (castelo, salão, torre, cerca, muro, forja e lotes dos recrutas): a cidade tirou a
// base antiga (André 2026-12-18, CIDADE.semBase), mas o código dela segue no lugar, desligado; estes testes ligam de novo
// para conferir que ele continua certo. A base nova (só a Casa do Governador) é testada em cidade-sem-base.mjs.
// Uso: import './_base-antiga.mjs'; (antes de criar a Simulacao)
import { CIDADE } from '../../shared/index.js';
CIDADE.semBase = false;
