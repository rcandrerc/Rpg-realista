// Em qual update um teste começou a falhar (André 26/12: vários updates seguidos, o teste completo do fundo pula os do meio
// e só roda no mais novo). Entre o último commit em que tudo passou e o que falhou, procura pela metade, num checkout à parte.
// Uso: node ferramentas/ci/quem-quebrou.mjs <commit verde> <commit que falhou> <teste> [teste...]
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [verde, ruim, ...testes] = process.argv.slice(2);
if (!testes.length) { console.error('uso: node ferramentas/ci/quem-quebrou.mjs <verde> <ruim> <teste>...'); process.exit(2); }
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const commits = git('rev-list', '--first-parent', '--reverse', `${verde}..${ruim}`).split('\n').filter(Boolean);
const pasta = join(mkdtempSync(join(tmpdir(), 'quem-quebrou-')), 'copia');
git('worktree', 'add', '--detach', pasta, ruim);
try {
  for (const m of ['node_modules', 'server/node_modules', 'client/node_modules', 'shared/node_modules']) if (existsSync(m) && !existsSync(join(pasta, m))) symlinkSync(join(process.cwd(), m), join(pasta, m));
  for (const t of testes) {
    const passa = (c) => { // teste que ainda não existia nesse commit conta como passando
      execFileSync('git', ['checkout', '-q', '--detach', c], { cwd: pasta });
      const f = `ferramentas/testes/${t}.mjs`; if (!existsSync(join(pasta, f))) return true;
      return spawnSync('timeout', ['900', process.execPath, f], { cwd: pasta, stdio: 'ignore' }).status === 0;
    };
    if (passa(ruim)) { console.log(`::warning title=${t} passou sozinho em ${ruim.slice(0, 8)}::teste instável, não foi um update`); continue; }
    let a = -1, b = commits.length - 1; // commits[a] passa (o verde), commits[b] falha
    while (b - a > 1) { const m = (a + b) >> 1; if (passa(commits[m])) a = m; else b = m; }
    console.log(`::error title=${t} quebrou neste update::${git('log', '-1', '--format=%h %s', commits[b])}`);
  }
} finally { try { git('worktree', 'remove', '--force', pasta); } catch { /* a pasta temporária sai abaixo */ } rmSync(pasta, { recursive: true, force: true }); }
