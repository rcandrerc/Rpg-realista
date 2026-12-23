// Mostra o que tem em pontos do desenho (coluna, linha do mini-mapa) ou do mundo: node ponto.mjs px,py ... | w:x,z ...
import { classeEm, terraNoPonto, campoDaTerra, campoDaClasse, amostrar, CLASSE } from '../../shared/terra-nova.js';
const P = 12.1537, NOME = Object.fromEntries(Object.entries(CLASSE).map(([k, v]) => [v, k]));
for (const a of process.argv.slice(2)) {
  let [x, z] = a.replace('w:', '').split(',').map(Number);
  if (!a.startsWith('w:')) { x = (x - 32) * P; z = (z - 114) * P; }
  const t = terraNoPonto(x, z) || 'mar';
  const costa = t === 'mar' ? -1 : amostrar(campoDaTerra(t), x, z);
  console.log(a, '->', Math.round(x), Math.round(z), NOME[classeEm(x, z)], t, 'costa', Math.round(costa), 'montanha', Math.round(amostrar(campoDaClasse(CLASSE.montanha), x, z)));
}
