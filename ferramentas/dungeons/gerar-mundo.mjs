// Uso: node ferramentas/dungeons/gerar-mundo.mjs layouts.json <n da dungeon> <id do túnel> <flip 1|-1> <giro em graus>
// (layouts.json sai de: python3 ferramentas/dungeons/layouts.py layouts.json)
// gera a def de uma dungeon do mundo: layout aprovado (mapas.py) + posição (flip, rot) + base que deixa >= 6 m de rocha
import fs from 'node:fs';
import { TUNEIS_MUNDO } from '../../shared/dados.js';
import { TUNEL } from '../../shared/caverna.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import { alturaMundo } from '../../shared/mundo.js';
import { montarDungeon, rampaDaBoca } from '../../shared/dungeon.js';
const [arq, n, tid, flip, rot] = [process.argv[2], process.argv[3], process.argv[4], +process.argv[5], +process.argv[6]];
const L = JSON.parse(fs.readFileSync(arq))[n];
const G = gradeDoMundo(), h = (x, z) => alturaMundo(G, x, z);
const T = tid === 'montanha' ? TUNEL : TUNEIS_MUNDO.find((t) => t.id === tid), f = T.amostras[T.amostras.length - 1];
const POCO = !!process.env.POCO;
const ca = Math.cos(rot * Math.PI / 180), sa = Math.sin(rot * Math.PI / 180);
const nos = L.nos.map((q, i) => { const x = q.x * flip; const o = { x: +(x * ca - q.y * sa).toFixed(2), y: +(x * sa + q.y * ca).toFixed(2), r: q.r, h: q.h, tipo: q.tipo }; if (i === 0) { o.x = 0; o.y = POCO ? 2 : 5; o.h = 0; if (POCO) o.r = 4; } return o; });
// POCO=1 (D4, ilha pequena): a boca não desce por rampa; o poço leva o time lá para baixo (def.poco, shared/corrida.js)
const arestas = POCO ? L.arestas.filter((e) => !(e.a === 0 && e.b === 1)) : L.arestas;
const folga = (base) => {
  const D = montarDungeon({ id: 't', nome: 't', base, semente: 1, rampaAuto: !POCO, origem: { x: f.x, z: f.z, y: f.y, dx: f.dx, dz: f.dz }, nos, arestas });
  let pior = Infinity, agua = 0, onde = null;
  for (let j = 0; j < D.nz; j++) for (let i = 0; i < D.nx; i++) {
    const k = j * D.nx + i; if (D.teto[k] === -32768) continue;
    const x = D.x0 + i * D.passo, z = D.z0 + j * D.passo, hh = h(x, z);
    // perto da boca o túnel está por cima: não conta (a boca encosta no fim do túnel)
    if (Math.hypot(x - f.x, z - f.z) < (tid === 'montanha' ? 30 : 9)) continue; // D1: a boca da Fenda fica rente ao fim do túnel curto (como na v1)
    if (hh < 0) agua++;
    const fol = hh - D.teto[k] / 100; if (fol < pior) { pior = fol; onde = [x.toFixed(0), z.toFixed(0)]; }
  }
  return { pior, agua, D, onde };
};
let base = -8, r;
for (; base > -60; base -= 0.5) { r = folga(base); if (r.pior >= 6) break; }
const def = POCO ? { nos } : rampaDaBoca({ base, nos, arestas });
console.error(`D${n} ${L.nome} base ${base} folga ${r.pior.toFixed(1)} em ${r.onde} água ${r.agua} nós ${def.nos.length} (rampa +${def.nos.length - nos.length})`);
const lit = (o) => '{ ' + Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v}'` : v}`).join(', ') + ' }';
console.log(`  base: ${base},\n  nos: [\n${nos.map((q) => '    ' + lit(q) + ',').join('\n')}\n  ],\n  arestas: [\n${arestas.map((e) => '    ' + lit(e) + ',').join('\n')}\n  ],`);
