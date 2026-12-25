// Rota na dungeon de quem está encostado na parede (relatório 9h 25/12: 25 alarmes de "dungeon parada" e uns 640
// teleportes no dia na entrada da Fenda do Warrok: o guia do grupo ficava em 182,16, dentro da célula de rocha da beira da
// sala 1, a rota dava null e ele ia reto contra a parede até o teleporte, 30 min sem sair). Agora a rota começa na célula
// de chão mais perto (até 2 m) e o primeiro ponto tira ele da parede. Uso: node ferramentas/testes/dungeon-rota-parede.mjs
import '../../shared/index.js';
import { GRADE_MONTANHA_DG } from '../../shared/dados.js';
import { rotaNaDungeon } from '../../shared/dungeon.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const D = GRADE_MONTANHA_DG, N = D.nos;
const de = { x: 182, z: 16 };
for (const k of [2, 5, 14]) {
  const r = rotaNaDungeon(D, de, N[k]);
  ok(r && r.pontos.length > 1, `de 182,16 (encostado na rocha) até a sala ${k}: ${r ? r.pontos.length + ' pontos' : 'sem rota'}`);
  if (r) ok(Math.hypot(r.pontos[0].x - de.x, r.pontos[0].z - de.z) < 2.1, `o primeiro ponto tira ele da parede (${r.pontos[0].x},${r.pontos[0].z})`);
}
const r = rotaNaDungeon(D, { x: 182, z: 15 }, N[5]);
ok(r && Math.hypot(r.pontos[0].x - 182, r.pontos[0].z - 15) > 3, 'no chão de verdade a rota é a mesma de antes (o primeiro ponto é a virada)');
