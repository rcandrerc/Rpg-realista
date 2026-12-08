// Coração de Cristal v3 (André 2026-12-08: "refaz do zero essa dungeon... esquece esse negócio de parkour... uma dungeon
// com calma, decente, não bugada... iluminada"). Confere a planta: nada de abismo, paredão, degrau ou beco; o chão sobe e
// desce devagar em todo lugar; teto alto; todo salão se alcança andando do salão do poço; rocha por cima; as fogueiras
// ficam em salões calmos (quem cai renasce em paz) e cada onda num salão do caminho.
// Uso: node ferramentas/testes/coracao-cristal.mjs
import { DUNGEONS } from '../../shared/dados.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import { alturaMundo } from '../../shared/mundo.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = DUNGEONS.find((d) => d.id === 'cristal'), D = DUNGEONS_GRADE.find((d) => d.id === 'cristal');
const R = -32768, cr = G.corrida;
ok(D.arestas.every((e) => !e.obs && !e.ramo && !e.laco), 'sem obstáculo (abismo, paredão, degrau) e sem beco: um caminho só');
ok(D.nos.every((n, i) => i === 0 || n.tipo === 'sala' || n.tipo === 'chefe'), 'só salões (sem beco)');
ok(D.arestas.every((e) => e.larg >= 9), `galerias largas (menor ${Math.min(...D.arestas.map((e) => e.larg)).toFixed(1)} m)`);
// declive: entre duas células vizinhas (0,5 m) no máximo 0,25 m (~27°), em todo o chão
{
  let pior = 0, onde = '';
  for (let j = 0; j < D.nz - 1; j++) for (let i = 0; i < D.nx - 1; i++) {
    const k = j * D.nx + i; if (D.chao[k] === R) continue;
    for (const k2 of [k + 1, k + D.nx]) { if (D.chao[k2] === R) continue; const d = Math.abs(D.chao[k2] - D.chao[k]) / 100; if (d > pior) { pior = d; onde = `${(D.x0 + i * D.passo).toFixed(0)}, ${(D.z0 + j * D.passo).toFixed(0)}`; } }
  }
  ok(pior <= 0.25, `chão sem degrau nem buraco (maior diferença entre vizinhas ${pior.toFixed(2)} m em ${onde})`);
}
// teto: 4 m ou mais em todo o chão fora da boca (a boca é o fim do túnel, como antes)
{
  const B = D.nos[0]; let baixo = 0, menor = 99;
  for (let j = 0; j < D.nz; j++) for (let i = 0; i < D.nx; i++) {
    const k = j * D.nx + i; if (D.chao[k] === R) continue;
    const x = D.x0 + i * D.passo, z = D.z0 + j * D.passo; if (Math.hypot(x - B.x, z - B.z) < B.r * 1.4) continue;
    const t = (D.teto[k] - D.chao[k]) / 100; menor = Math.min(menor, t); if (t < 4) baixo++;
  }
  ok(baixo === 0, `teto alto em todo canto (menor ${menor.toFixed(1)} m)`);
}
// tudo ligado andando (sem passar de 0,3 m de uma célula para a outra) a partir do salão do poço
{
  const vis = new Uint8Array(D.nx * D.nz), cel = (x, z) => Math.round((z - D.z0) / D.passo) * D.nx + Math.round((x - D.x0) / D.passo);
  const q = [cel(D.nos[1].x, D.nos[1].z)]; vis[q[0]] = 1;
  while (q.length) {
    const k = q.pop(), i = k % D.nx, j = (k / D.nx) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i2 = i + di, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= D.nx || j2 >= D.nz) continue;
      const k2 = j2 * D.nx + i2; if (vis[k2] || D.chao[k2] === R || Math.abs(D.chao[k2] - D.chao[k]) > 30) continue;
      vis[k2] = 1; q.push(k2);
    }
  }
  const fora = D.nos.filter((n, i) => i > 0 && !vis[cel(n.x, n.z)]).map((n) => n.i);
  const B = D.nos[0]; let ilha = 0;
  for (let j = 0; j < D.nz; j++) for (let i = 0; i < D.nx; i++) { const k = j * D.nx + i; if (D.chao[k] === R || vis[k]) continue; if (Math.hypot(D.x0 + i * D.passo - B.x, D.z0 + j * D.passo - B.z) > B.r * 1.4) ilha++; }
  ok(!fora.length && ilha === 0, `todo salão se alcança andando, sem canto solto (${fora.join(',') || 'nenhum'} / ${ilha})`);
}
// rocha por cima: 6 m ou mais
{
  const M = gradeDoMundo(), f = G.T.amostras[G.T.amostras.length - 1]; let pior = Infinity;
  for (let j = 0; j < D.nz; j++) for (let i = 0; i < D.nx; i++) {
    const k = j * D.nx + i; if (D.teto[k] === R) continue;
    const x = D.x0 + i * D.passo, z = D.z0 + j * D.passo; if (Math.hypot(x - f.x, z - f.z) < 9) continue;
    pior = Math.min(pior, alturaMundo(M, x, z) - D.teto[k] / 100);
  }
  ok(pior >= 6, `rocha por cima (pior ${pior.toFixed(1)} m)`);
}
// poço: a chegada e a corda no chão do salão 1
{
  const P = D.poco, c = noDungeon(D, P.chega.x, P.chega.z), s = noDungeon(D, P.sobe.x, P.sobe.z);
  ok(c && s && Math.abs(c.y - D.nos[1].y) < 0.6 && Math.abs(s.y - D.nos[1].y) < 0.8, 'o poço chega no salão 1 e a corda fica no chão dele');
}
// ondas e fogueiras
{
  const comOnda = new Set(cr.ondas.map((w) => w.no));
  ok(cr.fogueiras.every((f) => !comOnda.has(f)), `fogueiras em salões calmos (${cr.fogueiras.join(', ')})`);
  ok(cr.ondas.every((w) => w.no > 1 && D.nos[w.no].r >= 12), 'ondas só nos salões grandes, nenhuma na chegada');
  const chefe = cr.ondas.find((w) => w.chefe); ok(chefe && D.nos[chefe.no].tipo === 'chefe' && D.nos[chefe.no].r >= 16, 'o Titã na câmara grande do fim');
}
