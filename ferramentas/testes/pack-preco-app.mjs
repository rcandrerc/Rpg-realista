// O app mostra o preço do pack pela mesma terra que o servidor usa para pagar (André 2026-12-25: o mapa mostrava ~800 e
// entregava 1.700, porque o app ainda usava as faixas do mapa velho). Confere o habilidades.json exportado.
import '../../shared/simulacao.js';
import fs from 'node:fs';
import { zonaPack } from '../../shared/transporte.js';
import { naZonaInicial } from '../../shared/dados.js';
import { packRegrasApp } from '../../client/exportar-godot/pack-regras.mjs';

const app = JSON.parse(fs.readFileSync(new URL('../../godot-prototipo/dados/habilidades.json', import.meta.url))).packRegras;
const erra = (m) => { console.error('FALHOU: ' + m); process.exit(1); };
if (JSON.stringify(app) !== JSON.stringify(packRegrasApp())) erra('habilidades.json velho: rode node client/exportar-godot/mundo.mjs');
const G = app.zonas.terra;
const zonaApp = (x, z) => { // a conta de godot-prototipo/transporte.gd _zona_pack (a borda da área inicial: zona-inicial.mjs)
  const i = Math.floor((x - G.x0) / G.passo), j = Math.floor((z - G.z0) / G.passo);
  for (const t of (G.linhas[j] || '').split(';')) { const [a, b, c] = t.split(','); if (c && i >= +a && i <= +b) return c; }
  return naZonaInicial(x, z) ? 'S' : 'C';
};
let n = 0;
for (let x = -1000; x <= 5000; x += 17) for (let z = -1000; z <= 2600; z += 17, n++)
  if (zonaApp(x, z) !== zonaPack(x, z)) erra(`(${x}, ${z}): app ${zonaApp(x, z)}, servidor ${zonaPack(x, z)}`);
console.log(`preço do pack no app = servidor em ${n} pontos`);
