// Jogo leve (2026-12-02): o desenho das cavernas para o mapa do painel. Cada túnel (a Caverna da Montanha e as grutas do
// mundo grande, shared/caverna.js) vira a lista [x, z, meia-largura] das amostras, de 1 em 1 m. Lá dentro o leve desenha
// o corredor escuro com a lanterna em vez da encosta da montanha (como o 3D mostra a caverna por dentro).
// Uso: node ferramentas/painel/tuneis-celulas.mjs (escreve client/public/painel-tuneis.json)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../../shared/dados.js';
import { TUNEIS } from '../../shared/caverna.js';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const r1 = (v) => Math.round(v * 10) / 10;
const out = {};
for (const C of TUNEIS) out[C.id] = C.amostras.map((a) => [r1(a.x), r1(a.z), r1(a.l)]);
fs.writeFileSync(path.join(raiz, 'client/public/painel-tuneis.json'), JSON.stringify(out));
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.length}`).join(' · '));
