// Confere se o grupo da Juncal (vila, campos e veios da Geada) cabe em terra depois de mudar para o lugar novo.
import { classeEm, CLASSE } from '../../shared/terra-nova.js';
import { CAMPOS_GEADA, VEIOS_GEADA } from '../../shared/mundo.js';
const D = [Number(process.argv[2] ?? -473), Number(process.argv[3] ?? 516)], ESP = process.argv[4] === 'espelho';
const mx = (x) => ESP ? 546 + D[0] - (x - 546) : x + D[0];
const nome = ['mar', 'grama', 'mata', 'montanha', 'gelo', 'deserto'];
for (const c of CAMPOS_GEADA) { const x = mx(c.x), z = c.z + D[1]; const ks = [[0,0],[12,0],[-12,0],[0,12],[0,-12]].map(([a,b]) => nome[classeEm(x+a, z+b)]); console.log(c.id, Math.round(x), Math.round(z), ks.join(',')); }
for (const v of VEIOS_GEADA) console.log(v[0], v[3], Math.round(mx(v[1])), Math.round(v[2] + D[1]), nome[classeEm(mx(v[1]), v[2] + D[1])]);
console.log('juncal', 546 + D[0], 43 + D[1], nome[classeEm(546 + D[0], 43 + D[1])]);
