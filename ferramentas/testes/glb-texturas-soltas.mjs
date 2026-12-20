// As texturas que o Godot tira de dentro de um .glb (vilas_T_*.jpg, predios_cidade_T_*.jpg...) precisam estar no
// repositório ao lado dele. Sem elas o pacote do app sai sem as imagens, o .glb não abre no celular e o modelo some,
// mas a parede sólida do servidor continua lá: foi o "objeto invisível gigante" no centro da cidade do André
// (app 5172, 2026-12-18: a Casa do Governador e todos os prédios da cidade sumiram, predios_cidade.glb não carregava).
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, basename, join } from 'node:path';

const raiz = new URL('../../', import.meta.url).pathname;
const glbs = execSync('git ls-files "godot-prototipo/vilas3d/*.glb"', { cwd: raiz }).toString().split('\n').filter(Boolean);
const MIME = { 'image/jpeg': 'jpg', 'image/png': 'png' };
const faltam = [];
for (const g of glbs) {
  const b = readFileSync(join(raiz, g));
  if (b.toString('ascii', 0, 4) !== 'glTF') continue;
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  for (const im of j.images || []) {
    if (im.bufferView == null || !im.name) continue; // só as que vêm dentro do .glb
    const arq = join(dirname(g), `${basename(g, '.glb')}_${im.name}.${MIME[im.mimeType] || 'png'}`);
    if (!existsSync(join(raiz, arq))) faltam.push(arq);
  }
}
if (faltam.length) {
  console.error('FALHOU: texturas de .glb fora do repositório (o modelo some no app):\n  ' + faltam.join('\n  '));
  process.exit(1);
}
console.log(`ok: ${glbs.length} .glb de vilas3d com as texturas soltas no repositório`);
