// 25/12: a atualização do app chega ao balde assim que o pacote fica pronto, sem esperar o site. Roda o
// publicar-conteudo.sh e o espelhar-balde.sh de verdade, com um balde e um Pages de mentira nesta máquina, e gh e Godot
// de mentira. Confere: cardápio direto, só o que falta sobe de novo, cardápio velho nunca passa por cima do novo e a
// limpeza não perde nem apaga arquivo em uso.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import zlib from 'node:zlib';

let falhas = 0;
const ok = (certo, nome) => { console.log(`${certo ? 'ok' : 'FALHOU'}: ${nome}`); if (!certo) falhas++; };
const pasta = mkdtempSync(join(tmpdir(), 'balde-'));
const release = join(pasta, 'release'); mkdirSync(release);
const balde = new Map(); // nome -> { corpo, gzip }
const pedidos = [];
let pages = null;
const srv = http.createServer((q, r) => {
  const nome = decodeURIComponent(q.url.split('?')[0]).replace(/^\/(balde|pages)\//, '');
  if (q.url.startsWith('/pages/')) { r.writeHead(pages ? 200 : 404); return r.end(pages || ''); }
  pedidos.push(`${q.method} ${nome}`);
  if (q.method === 'PUT') {
    const p = []; q.on('data', (d) => p.push(d));
    q.on('end', () => { balde.set(nome, { corpo: Buffer.concat(p), gzip: q.headers['content-encoding'] === 'gzip', cru: q.headers['opc-meta-cru'] }); r.end(); });
    return undefined;
  }
  if (q.method === 'DELETE') { balde.delete(nome); return r.end(); }
  const a = balde.get(nome);
  if (!a) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { ...(a.gzip && { 'content-encoding': 'gzip' }), ...(a.cru && { 'opc-meta-cru': 'sim' }), 'content-length': a.corpo.length });
  return r.end(q.method === 'HEAD' ? undefined : a.corpo);
});
await new Promise((v) => srv.listen(0, '127.0.0.1', v));
const base = `http://127.0.0.1:${srv.address().port}`;
const URL_BALDE = `${base}/balde/`;

const programa = (nome, corpo) => { const p = join(pasta, nome); writeFileSync(p, `#!/bin/bash\n${corpo}\n`); chmodSync(p, 0o755); return p; };
programa('gh', `cd "${release}"
case "$1 $2" in
  "release view") [[ "$*" == *assets* ]] && ls; exit 0 ;;
  "release download") shift 3; ps=(); while [ $# -gt 0 ]; do case "$1" in -p) ps+=("$2"); shift 2 ;; -D) d="$2"; shift 2 ;; *) shift ;; esac; done
    for p in "\${ps[@]}"; do cp "$p" "$d/" || exit 1; done ;;
  "release upload") shift 3; for f in "$@"; do [ "$f" = --clobber ] || cp "$f" .; done ;;
  "release delete-asset") rm -f "$4" ;;
  *) exit 1 ;;
esac`);
const godot = programa('godot', `case "$*" in --version) echo 4.7.1.stable ;; *--export-patch*) head -c 5000 /dev/zero > "$4" ;; esac`);
const env = { ...process.env, PATH: `${pasta}:${process.env.PATH}`, GODOT_BIN: godot, GITHUB_SHA: 'abcdef0', SITE_AQUI: '1', ORACLE_PAR: URL_BALDE, ORACLE_URL: URL_BALDE, PAGES_URL: `${base}/pages/`, no_proxy: '127.0.0.1', NO_PROXY: '127.0.0.1' };
const roda = (args) => new Promise((v) => {
  const p = spawn('bash', args, { env }); let saida = '';
  p.stdout.on('data', (d) => { saida += d; }); p.stderr.on('data', (d) => { saida += d; });
  p.on('close', (status) => v({ status, saida }));
});

const arquivo = (arq, versao) => {
  const c = Buffer.alloc(4000, arq); writeFileSync(join(release, arq), c);
  return { arq, tamanho: c.length, sha256: crypto.createHash('sha256').update(c).digest('hex'), ...(versao && { versao }) };
};
const menu = (versao, completo, deltas) => ({ versao, commit: 'x', completo: { id: completo, tamanho: 8000, partes: [arquivo(`completo-${completo}.parte00`), arquivo(`completo-${completo}.parte01`)] }, deltas: deltas.map((v) => arquivo(`delta-${v}.pck`, v)), url_base: URL_BALDE });
const antigo = menu('102', '100', ['101', '102']);
const poe = (nome, corpo) => balde.set(nome, { corpo: zlib.gzipSync(corpo), gzip: true });
for (const a of [...antigo.completo.partes, ...antigo.deltas]) if (a.arq !== 'delta-101.pck') poe(a.arq, readFileSync(join(release, a.arq)));
balde.set('delta-102.pck', { corpo: readFileSync(join(release, 'delta-102.pck')) }); // subiu cru um dia: tem que compactar
writeFileSync(join(release, 'conteudo-4.7.json'), JSON.stringify(antigo));
balde.set('conteudo-4.7.json', { corpo: Buffer.from(JSON.stringify(antigo)) });
pages = JSON.stringify(antigo);
const noBalde = () => JSON.parse(balde.get('conteudo-4.7.json').corpo.toString());

const r = await roda(['ferramentas/atualizacao/publicar-conteudo.sh', '103']);
ok(r.status === 0, 'o pacote publica sem erro'); if (r.status) console.log(r.saida.slice(-2000));
ok(noBalde().versao === '103' && noBalde().deltas.length === 3, 'o cardápio novo já está no balde, sem o site');
const ordem = pedidos.filter((p) => p.startsWith('PUT'));
ok(ordem.indexOf('PUT delta-103.pck') >= 0 && ordem.at(-1) === 'PUT conteudo-4.7.json', 'o cardápio só vai depois de todos os pedaços');
ok(balde.has('delta-101.pck') && balde.get('delta-102.pck').gzip, 'o que faltava ou estava cru subiu compactado');
ok(!ordem.some((p) => p.includes('completo-')), 'o que já estava certo não sobe de novo');
ok(!balde.has('publicado.txt'), 'publicado.txt continua sendo do site');

// um site que começou antes (cardápio 102) termina depois: não volta a versão
const site = (m) => { const d = join(pasta, 'dist'); rmSync(d, { recursive: true, force: true }); mkdirSync(join(d, 'atualizacao'), { recursive: true }); writeFileSync(join(d, 'atualizacao', 'conteudo-4.7.json'), JSON.stringify(m)); return d; };
const v = await roda(['ferramentas/atualizacao/espelhar-balde.sh', site(antigo)]);
ok(v.status === 0 && noBalde().versao === '103', 'cardápio velho não passa por cima do novo');
ok(balde.has('delta-103.pck') && balde.has('completo-100.parte00'), 'e nada em uso é apagado');

// completo novo direto no balde: o velho só sai quando o site novo passa
const novo = menu('200', '200', []); novo.deltas = ['201', '202', '203'].map((x) => arquivo(`delta-${x}.pck`, x));
for (const a of [...novo.completo.partes, ...novo.deltas]) poe(a.arq, 'x');
env.SO_CARDAPIO = '1';
await roda(['ferramentas/atualizacao/espelhar-balde.sh', site(novo)]);
ok(noBalde().versao === '200' && balde.has('completo-100.parte00'), 'o pacote não apaga o que o Pages ainda cita');
delete env.SO_CARDAPIO;
await roda(['ferramentas/atualizacao/espelhar-balde.sh', site(novo)]);
ok(!balde.has('completo-100.parte00') && !balde.has('delta-101.pck'), 'o site apaga os velhos depois');
ok(balde.has('completo-200.parte00') && balde.has('delta-203.pck') && balde.has('publicado.txt'), 'e deixa os novos');

srv.close(); srv.closeAllConnections?.();
if (existsSync(pasta)) rmSync(pasta, { recursive: true, force: true });
process.exit(falhas ? 1 : 0);
