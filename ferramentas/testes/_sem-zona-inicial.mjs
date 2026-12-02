// Testes da guerra que lutam na Clareira e nos campos de Vael (feitos antes de 2026-12-02): desliga a zona segura da área
// inicial (shared/dados.js ZONA_INICIAL) para o código da guerra seguir testado do jeito de sempre. O jogo tem a zona
// ligada; ferramentas/testes/zona-inicial.mjs testa a zona.
import { ZONA_INICIAL } from '../../shared/dados.js';
ZONA_INICIAL.ligada = false;
