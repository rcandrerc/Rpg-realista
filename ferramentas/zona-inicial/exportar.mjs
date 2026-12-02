// Zona segura da área inicial (André 2026-12-02): grava a borda (shared/dados.js zonaInicialBorda) para o app desenhar
// no mapa 2D, no minimapa e no mapa 3D (godot-prototipo/zona_inicial.gd). Rode de novo quando o rio ou a costa mudarem;
// ferramentas/testes/zona-inicial.mjs falha se o arquivo ficar diferente da conta do servidor.
// Uso: node ferramentas/zona-inicial/exportar.mjs
import { writeFileSync } from 'node:fs';
import { ZONA_INICIAL, zonaInicialBorda } from '../../shared/dados.js';
export const montarZonaInicial = () => ({ ligada: ZONA_INICIAL.ligada, nome: ZONA_INICIAL.nome, borda: zonaInicialBorda() });
if (import.meta.url === `file://${process.argv[1]}`) {
  const Z = montarZonaInicial();
  writeFileSync(new URL('../../godot-prototipo/dados/zona_inicial.json', import.meta.url), JSON.stringify(Z));
  console.log('zona_inicial.json:', Z.borda.length, 'pontos');
}
