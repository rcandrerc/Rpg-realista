// 25/12: a main só deixa de repetir os testes quando o conteúdo é idêntico ao que o PR já testou e passou. Em qualquer
// dúvida, roda. Usa o ja-testado.sh de verdade com um gh de mentira.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pasta = mkdtempSync(join(tmpdir(), 'repetido-'));
const S = 'a'.repeat(40), P = 'b'.repeat(40), T1 = '1'.repeat(40), T2 = '2'.repeat(40);
writeFileSync(join(pasta, 'gh'), `#!/bin/bash
case "$2" in
  */pulls) [ "$F" = pr ] && exit 1; echo "$PR" ;;
  */git/commits/${S}) echo "$TS" ;;
  */git/commits/${P}) echo "$TP" ;;
  *check-runs*) [ "$F" = check ] && exit 1; echo "$C" ;;
  *) exit 1 ;;
esac
`);
chmodSync(join(pasta, 'gh'), 0o755);
const roda = (env) => spawnSync('bash', ['ferramentas/ci/ja-testado.sh', 'dono/repo', S], {
  encoding: 'utf8', env: { ...process.env, PATH: `${pasta}:${process.env.PATH}`, PR: P, TS: T1, TP: T1, C: 'success', F: '', ...env },
}).stdout.trim();
let falhas = 0;
const ok = (certo, nome) => { console.log(`${certo ? 'ok' : 'FALHOU'}: ${nome}`); if (!certo) falhas++; };
ok(roda({}) === 'sim', 'igual e verde: não repete');
ok(roda({ TP: T2 }) === 'nao', 'um arquivo diferente: roda');
ok(roda({ PR: '' }) === 'nao', 'push sem PR: roda');
ok(roda({ C: 'failure' }) === 'nao' && roda({ C: '' }) === 'nao' && roda({ C: 'failure,success' }) === 'nao', 'PR vermelho ou sem verificação: roda');
ok(roda({ F: 'pr' }) === 'nao' && roda({ F: 'check' }) === 'nao' && roda({ TS: '', TP: '' }) === 'nao', 'GitHub fora do ar: roda');
const yml = readFileSync('.github/workflows/testes.yml', 'utf8');
ok(/repetido:\n    if: github\.event_name == 'push'/.test(yml) && yml.includes("if: always() && needs.repetido.outputs.sim != 'sim'"), 'em PR os testes sempre rodam');
rmSync(pasta, { recursive: true, force: true });
process.exit(falhas ? 1 : 0);
