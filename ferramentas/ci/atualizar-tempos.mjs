// Refaz ferramentas/ci/tempos-testes.json com os tempos de verdade do GitHub (24/12, André: "vê se melhora esses testes
// do GitHub, que tá horrível"). Com 140 testes fora do json (contavam 20 s cada) as 6 fatias ficaram tortas: uma levava
// 14 min e outra 24 min. Cada fatia do workflow Testes imprime "TEMPO <segundos> <teste>" de todos os seus testes.
// Uso: node ferramentas/ci/atualizar-tempos.mjs <id do run do Testes> [outro id...]
//   (precisa do gh logado). Vale o MAIOR tempo visto de cada teste entre os runs (a fatia não pode estourar).
//   Teste que não aparece em nenhum run fica com o tempo que já tinha.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const arq = join(dirname(fileURLToPath(import.meta.url)), 'tempos-testes.json');
const runs = process.argv.slice(2);
if (!runs.length) { console.error('uso: node ferramentas/ci/atualizar-tempos.mjs <run id> [...]'); process.exit(2); }
const repo = process.env.REPO || 'rcandrerc/rpg-realista';
const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', maxBuffer: 64 << 20 });
const novo = {};
for (const r of runs) {
  const jobs = JSON.parse(gh('api', `repos/${repo}/actions/runs/${r}/jobs?per_page=50`)).jobs.filter((j) => j.name.startsWith('testes ('));
  for (const j of jobs) {
    const log = gh('api', `repos/${repo}/actions/jobs/${j.id}/logs`);
    for (const m of log.matchAll(/TEMPO (\d+) ([\w.-]+)\s*$/gm)) novo[m[2]] = Math.max(novo[m[2]] ?? 0, Number(m[1]));
  }
}
const velho = JSON.parse(readFileSync(arq, 'utf8'));
const junto = { ...velho, ...novo };
const ordem = Object.fromEntries(Object.keys(junto).sort().map((k) => [k, junto[k]]));
writeFileSync(arq, JSON.stringify(ordem, null, 2) + '\n');
console.log(`${Object.keys(novo).length} testes com tempo novo; ${Object.keys(ordem).length} no json`);
