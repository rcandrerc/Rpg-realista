// Os lugares onde dá para fundar a base do clã, para o jogo leve (2026-12-01): copia o claBase do mundo.json do jogo
// (godot-prototipo/dados/mundo.json, feito por client/exportar-godot/mundo.mjs lugaresDeBase) para
// client/public/painel-base.json. O leve usa as medidas do contorno; a lista ficou para o teste leve-cla (a mancha verde saiu em 24/12/2026).
// Contar de novo no servidor leva ~18 s: por isso vai pronto. Rode de novo quando o mundo.json mudar.
// Uso: node ferramentas/painel/base-celulas.mjs
import fs from 'node:fs';
const m = JSON.parse(fs.readFileSync(new URL('../../godot-prototipo/dados/mundo.json', import.meta.url), 'utf8'));
const { passo, ok, distMin, pegada, centroMax, lote, lugares, raioMax, raioSegura } = m.claBase;
fs.writeFileSync(new URL('../../client/public/painel-base.json', import.meta.url), JSON.stringify({ passo, ok, distMin, pegada, centroMax, lote, lugares, raioMax, raioSegura }));
console.log(`painel-base.json: ${ok.length / 3} lugares`);
