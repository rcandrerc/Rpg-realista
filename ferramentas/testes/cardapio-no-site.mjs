// O site nunca é publicado sem o cardápio do app (24/12: o arquivo foi trocado no release durante o download e o site
// saiu sem ele). Roda o baixar-cardapio.sh de verdade com um gh de mentira que falha as primeiras vezes.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pasta = mkdtempSync(join(tmpdir(), 'cardapio-'));
const conta = join(pasta, 'conta.txt');
writeFileSync(join(pasta, 'gh'), `#!/bin/bash
[ "$3" = conteudo ] || exit 0
n=$(($(cat "${conta}") + 1)); echo $n > "${conta}"
echo '{}' > "$5/conteudo.json"
[ $n -gt "$FALHAS" ] || { echo "HTTP 404: Not Found" >&2; exit 1; }
echo '{"versao":"5935","completo":{"id":"5930"},"deltas":[]}' > "$5/conteudo-4.7.json"
`);
chmodSync(join(pasta, 'gh'), 0o755);

const baixar = (nome, vezes) => {
  writeFileSync(conta, '0');
  const site = join(pasta, nome);
  const r = spawnSync('bash', ['ferramentas/atualizacao/baixar-cardapio.sh', site], {
    encoding: 'utf8', env: { ...process.env, PATH: `${pasta}:${process.env.PATH}`, FALHAS: String(vezes), ESPERA: '0' },
  });
  const arq = join(site, 'atualizacao/conteudo-4.7.json');
  return { status: r.status, versao: existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')).versao : null };
};
let falhas = 0;
const ok = (certo, nome) => { console.log(`${certo ? 'ok' : 'FALHOU'}: ${nome}`); if (!certo) falhas++; };

const troca = baixar('troca', 2);
ok(troca.status === 0 && troca.versao === '5935', 'arquivo trocado durante o download: tenta de novo e vem');
ok(baixar('fora', 99).status !== 0, 'cardápio que não vem: falha antes de publicar o site');
ok(readFileSync('.github/workflows/pages.yml', 'utf8').includes('baixar-cardapio.sh client/dist'), 'o pages.yml usa o script');

rmSync(pasta, { recursive: true, force: true });
process.exit(falhas ? 1 : 0);
