// Reinício curto (André 2026-12-26, server/mundo-pronto.js): numa pasta igual à da máquina, o servidor velho acha o pacote
// novo, monta o mundo dele antes de sair, e o novo liga lendo pronto. Se a cópia não ligou da última vez, monta na hora.
// Uso: node ferramentas/testes/mundo-pronto.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const P = fs.mkdtempSync(path.join(os.tmpdir(), 'mundo-pronto-')), site = path.join(P, 'site'), app = path.join(P, 'rpg');
fs.mkdirSync(site); fs.mkdirSync(app); fs.symlinkSync(path.join(raiz, 'node_modules'), path.join(P, 'node_modules'));
const arq = path.join(app, 'servidor.mjs'), pkg = path.join(app, 'package.json');
execFileSync(path.join(raiz, 'node_modules/.bin/esbuild'), [path.join(raiz, 'server/index.js'), '--bundle', '--platform=node', '--format=esm', '--target=node20', `--outfile=${arq}`, ...['colyseus', '@colyseus/ws-transport', 'express', 'jose'].map((m) => `--external:${m}`)], { stdio: 'ignore' });
fs.copyFileSync(path.join(raiz, 'ferramentas/servidor/package.json'), pkg); fs.writeFileSync(path.join(app, 'versao.txt'), 'velha\n');
const web = http.createServer((q, r) => { const f = path.join(site, path.basename(q.url)); fs.existsSync(f) ? r.end(fs.readFileSync(f)) : (r.statusCode = 404, r.end()); });
await new Promise((r) => web.listen(0, '127.0.0.1', r));
const PORTA = 4000 + Math.floor(Math.random() * 900);
const env = { ...process.env, NODE_ENV: 'production', DADOS: path.join(P, 'dados'), PORT: String(PORTA), SEM_RESERVA_CADDY: '1', BALDE_SERVIDOR: '', PAGINA_SERVIDOR: `http://127.0.0.1:${web.address().port}` };
delete env.MUNDO_CACHE;
let saida = '';
async function ligar(espera) {
  const f = spawn(process.execPath, [arq], { cwd: app, env: { ...env, ESPERA_ATUALIZAR_MS: String(espera) } });
  f.stdout.on('data', (b) => { saida += b; }); f.stderr.on('data', (b) => { saida += b; });
  f.fim = new Promise((r) => f.on('exit', r));
  const t0 = Date.now();
  for (let u = ''; !u && Date.now() - t0 < 90000 && f.exitCode == null;) { for (const h of ['127.0.0.1', '[::1]']) try { if ((await fetch(`http://${h}:${PORTA}/saude`)).ok) { u = f.url = `http://${h}:${PORTA}`; break; } } catch { await esperar(30); } }
  f.ms = Date.now() - t0; return f;
}
const pastas = () => (fs.existsSync(path.join(app, 'mundo-pronto')) ? fs.readdirSync(path.join(app, 'mundo-pronto')) : []);
let f;
try {
  f = await ligar(4000); const frio = f.ms;
  fs.writeFileSync(path.join(P, 'chave.pem'), await (await fetch(f.url + '/chave-do-servidor')).text());
  fs.copyFileSync(arq, path.join(P, 'servidor.mjs')); fs.appendFileSync(path.join(P, 'servidor.mjs'), '\n// versão nova\n');
  execFileSync(process.execPath, [path.join(raiz, 'ferramentas/servidor/trancar.mjs'), path.join(P, 'chave.pem'), 'nova', path.join(P, 'servidor.mjs'), pkg, path.join(site, 'pacote.json')], { stdio: 'ignore' });
  fs.writeFileSync(path.join(site, 'pacote-versao.txt'), 'nova\n');
  const cod = await Promise.race([f.fim, esperar(90000).then(() => 'não saiu')]);
  ok(cod === 0 && fs.readFileSync(path.join(app, 'versao.txt'), 'utf8').trim() === 'nova', `instalou a versão nova e saiu (${cod})`);
  ok(pastas().length === 1 && fs.existsSync(path.join(app, 'mundo-pronto', pastas()[0], 'pronto')), 'o mundo da versão nova ficou pronto antes de sair');
  f = await ligar(1e8);
  ok(f.url && f.ms < frio * 0.6, `a versão nova liga lendo pronto: ${frio} ms -> ${f.ms} ms`);
  ok(!fs.existsSync(path.join(app, 'mundo-pronto', pastas()[0], 'tentando')), 'ligou: a marca de tentativa saiu');
  f.kill('SIGKILL'); await f.fim;
  fs.writeFileSync(path.join(app, 'mundo-pronto', pastas()[0], 'tentando'), '');
  f = await ligar(1e8);
  ok(f.url && !pastas().length, `a cópia que não ligou da última vez é jogada fora e o mundo monta na hora (${f.ms} ms)`);
} catch (e) { console.error('FALHOU', e); process.exitCode = 1; }
if (process.exitCode) console.error(saida.slice(-3000));
f?.kill('SIGKILL'); web.close(); fs.rmSync(P, { recursive: true, force: true });
process.exit();
