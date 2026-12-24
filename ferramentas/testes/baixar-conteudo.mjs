// O site nunca sai sem o cardápio do app (2026-12-24, publicação 3298): ferramentas/atualizacao/baixar-conteudo.sh tenta de
// novo e sai com erro se o release "conteudo" continuar incompleto. Usa um gh de mentira que falha como o de verdade.
// Uso: node ferramentas/testes/baixar-conteudo.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'conteudo-'));
const cardapio = (v, deltas) => JSON.stringify({ versao: v, completo: { id: '1', partes: [{ arq: 'completo-1.parte00', tamanho: 4 }] }, deltas });

// gh release download conteudo -D PASTA --skip-existing: copia a pasta da rodada N (a última se repete); "falha" nela = erro
fs.mkdirSync(path.join(dir, 'bin'));
fs.writeFileSync(path.join(dir, 'bin/gh'), `#!/bin/bash
n=$(( $(cat "$CASO/n" 2>/dev/null || echo 0) + 1 )); echo $n > "$CASO/n"
r="$CASO/$n"; [ -d "$r" ] || r="$CASO/$(ls "$CASO" | grep -E '^[0-9]+$' | sort -n | tail -1)"
for f in "$r"/*; do b=$(basename "$f"); [ "$b" = falha ] || [ -e "$5/$b" ] || cp "$f" "$5/$b"; done
[ ! -e "$r/falha" ]
`, { mode: 0o755 });

function roda(nome, rodadas) {
  const caso = path.join(dir, nome), saida = path.join(caso, 'saida');
  rodadas.forEach((arqs, i) => {
    const p = path.join(caso, String(i + 1)); fs.mkdirSync(p, { recursive: true });
    for (const [k, v] of Object.entries(arqs)) fs.writeFileSync(path.join(p, k), v);
  });
  const r = spawnSync('bash', [path.join(raiz, 'ferramentas/atualizacao/baixar-conteudo.sh'), saida], {
    encoding: 'utf8', env: { ...process.env, PATH: `${dir}/bin:${process.env.PATH}`, CASO: caso, TENTATIVAS: '3', ESPERA: '0' },
  });
  const ler = (f) => { try { return fs.readFileSync(path.join(saida, f), 'utf8'); } catch { return null; } };
  return { status: r.status, texto: r.stdout + r.stderr, vezes: Number(fs.readFileSync(path.join(caso, 'n'), 'utf8')), ler };
}
const parte = { 'completo-1.parte00': 'abcd' }, d2 = { arq: 'delta-2.pck', tamanho: 3 }, d3 = { arq: 'delta-3.pck', tamanho: 3 };
const v2 = { ...parte, 'conteudo-4.7.json': cardapio('2', [d2]), 'delta-2.pck': 'xyz' };
const v3 = { ...v2, 'conteudo-4.7.json': cardapio('3', [d2, d3]), 'delta-3.pck': 'xyz' };

let r = roda('normal', [v2]);
ok(r.status === 0 && r.vezes === 1, 'tudo certo: baixa uma vez');
r = roda('troca', [{ ...parte, 'delta-2.pck': 'xyz', falha: '' }, v3]);
ok(r.status === 0 && r.vezes === 2 && JSON.parse(r.ler('conteudo-4.7.json')).versao === '3' && r.ler('delta-3.pck') === 'xyz', 'o cardápio foi trocado no meio (24/12): tenta de novo e leva a versão nova');
r = roda('adiantado', [{ ...v2, 'conteudo-4.7.json': cardapio('3', [d2, d3]) }, v3]);
ok(r.status === 0 && r.vezes === 2, 'cardápio cita um delta que ainda não veio: tenta de novo');
r = roda('cortado', [{ ...v2, 'delta-2.pck': 'x', falha: '' }, v2]);
ok(r.status === 0 && r.ler('delta-2.pck') === 'xyz', 'arquivo que veio cortado é baixado de novo');
r = roda('sumiu', [{ ...parte, falha: '' }]);
ok(r.status === 1 && r.vezes === 3 && /::error::/.test(r.texto), 'continua faltando: sai com erro, não publica');
r = roda('vazio', [{ falha: '' }]);
ok(r.status === 1, 'release fora do ar: não publica');

// quem foi barrado é coberto pela publicação seguinte: a chamada do pages.yml vem DEPOIS de trocar os arquivos
const pub = fs.readFileSync(path.join(raiz, 'ferramentas/atualizacao/publicar-conteudo.sh'), 'utf8');
const chama = pub.lastIndexOf('gh workflow run pages.yml');
ok(chama > pub.lastIndexOf('gh release upload conteudo') && chama > pub.lastIndexOf('gh release delete-asset'), 'publicar-conteudo.sh chama a publicação depois de trocar os arquivos');
// junto com "build velho não publica por cima do novo": quem desiste sai ANTES de trocar qualquer arquivo (não barra
// ninguém), e o publicar.sh, que roda antes, já chamou a publicação
const desiste = pub.indexOf('nada a publicar');
ok(desiste < 0 || desiste < pub.indexOf('gh release upload conteudo'), 'build velho desiste sem mexer no release');
const antes = fs.readFileSync(path.join(raiz, 'ferramentas/atualizacao/publicar.sh'), 'utf8');
ok(/gh workflow run pages\.yml/.test(antes), 'publicar.sh também chama a publicação');
const pg = fs.readFileSync(path.join(raiz, '.github/workflows/pages.yml'), 'utf8');
const i = pg.indexOf('baixar-conteudo.sh client/dist/atualizacao');
ok(i > 0 && !/baixar-conteudo\.sh[^\n#]*\|\|/.test(pg) && i < pg.indexOf('espelhar-balde.sh client/dist') && i < pg.indexOf('upload-pages-artifact'), 'pages.yml confere antes do balde e do site, sem ignorar o erro');
ok(/cancel-in-progress: false/.test(pg), 'a publicação seguinte espera na fila em vez de cancelar');
fs.rmSync(dir, { recursive: true, force: true });
