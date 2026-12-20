// Para os testes das regras de coletar e de enviar que valem para qualquer árvore (cair, voltar, foto, lugar): põe de
// volta no mapa as árvores permanentes que saíram do jogo em 2026-12-19 (André: "tirar as árvores permanentes todas";
// shared/dados.js ARVORES_PERMANENTES, MATA_TIRADA). O jogo não usa isto. Uso: import './_com-mata.mjs'; (antes de criar
// a Simulacao)
import { MAPA_CLAREIRA, MATA_TIRADA } from '../../shared/index.js';
MAPA_CLAREIRA.mata = MATA_TIRADA.mata;
MAPA_CLAREIRA.vila.arvores = MATA_TIRADA.vila;
