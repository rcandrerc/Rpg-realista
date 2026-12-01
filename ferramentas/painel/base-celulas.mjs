// Os lugares onde dá para fundar a base do clã, para o jogo leve (2026-12-01): copia o claBase do mundo.json do jogo
// (godot-prototipo/dados/mundo.json, feito por client/exportar-godot/mundo.mjs lugaresDeBase) para
// client/public/painel-base.json. Assim o leve pinta de verde exatamente o que o jogo 3D pinta (minimapa.gd _celulas_base).
// Contar de novo no servidor leva ~18 s: por isso vai pronto. Rode de novo quando o mundo.json mudar.
// Uso: node ferramentas/painel/base-celulas.mjs
import fs from 'node:fs';
const m = JSON.parse(fs.readFileSync(new URL('../../godot-prototipo/dados/mundo.json', import.meta.url), 'utf8'));
const { passo, ok, distMin, pegada, centroMax, lote, lugares } = m.claBase;
fs.writeFileSync(new URL('../../client/public/painel-base.json', import.meta.url), JSON.stringify({ passo, ok, distMin, pegada, centroMax, lote, lugares }));
console.log(`painel-base.json: ${ok.length / 3} lugares`);
