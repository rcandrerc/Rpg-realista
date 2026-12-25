// Build velho que chega depois na fila não publica por cima do novo (24/12: o 5924 saiu depois do 5925, desfez a vila
// e o build seguinte mandou tudo de novo). Roda o publicar-conteudo.sh de verdade com gh e Godot de mentira.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pasta = mkdtempSync(join(tmpdir(), 'ordem-'));
const diario = join(pasta, 'gh.txt');
const cardapio = join(pasta, 'cardapio.json');
writeFileSync(cardapio, JSON.stringify({ versao: '5925', completo: { id: '5886', partes: [{ arq: 'completo-5886.parte00' }] }, deltas: [] }));
const programa = (nome, corpo) => { const p = join(pasta, nome); writeFileSync(p, `#!/bin/bash\n${corpo}\n`); chmodSync(p, 0o755); return p; };
// gh: anota a chamada; entrega o cardápio; qualquer outro download falha (o teste para ali, sem rede)
programa('gh', `echo "$*" >> "${diario}"
case "$*" in
  "release view conteudo") exit 0 ;;
  "release download conteudo -p conteudo-4.7.json -D "*) cp "${cardapio}" "$7/conteudo-4.7.json" ;;
  *) exit 1 ;;
esac`);
const godot = programa('godot', 'echo 4.7.1.stable');

const publicar = (codigo) => {
  writeFileSync(diario, '');
  const r = spawnSync('bash', ['ferramentas/atualizacao/publicar-conteudo.sh', codigo], {
    encoding: 'utf8', env: { ...process.env, PATH: `${pasta}:${process.env.PATH}`, GODOT_BIN: godot, GITHUB_SHA: 'abcdef0', ORACLE_PAR: '', SITE_AQUI: '1' },
  });
  return { ...r, gh: readFileSync(diario, 'utf8') };
};
let falhas = 0;
const ok = (certo, nome) => { console.log(`${certo ? 'ok' : 'FALHOU'}: ${nome}`); if (!certo) falhas++; };

const velho = publicar('5924');
ok(velho.status === 0 && velho.stdout.includes('nada a publicar'), 'build velho termina sem erro e sem publicar');
ok(!/upload|delete-asset|parte00/.test(velho.gh), 'build velho não sobe nem apaga nada');
const novo = publicar('5930');
ok(novo.gh.includes('completo-5886.parte00') && !novo.stdout.includes('nada a publicar'), 'build novo segue o caminho normal');

rmSync(pasta, { recursive: true, force: true });
process.exit(falhas ? 1 : 0);
