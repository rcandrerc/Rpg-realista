// A escolha dos testes de antes do update (ferramentas/ci/relacionados.mjs, André 26/12: "por que testa tudo e não só o que
// foi mudado?") num repositório de mentira: função mudada leva quem a roda; valor mudado, quem o lê; teste mudado, ele mesmo;
// o que não dá para saber, todos. E quem-quebrou.mjs acha o update do meio que quebrou (os do meio são pulados no fundo).
// Uso: node ferramentas/testes/relacionados.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const R = mkdtempSync(join(tmpdir(), 'relacionados-')), poe = (f, t) => { mkdirSync(join(R, f, '..'), { recursive: true }); writeFileSync(join(R, f), t); };
const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: R, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const commit = (m) => { git('add', '-A'); git('commit', '-qm', m); return git('rev-parse', 'HEAD'); };
const escolhe = (a, b, ...op) => execFileSync(process.execPath, ['ferramentas/ci/relacionados.mjs', a, b, '--cobertura', 'cob', ...op], { cwd: R, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').map((l) => l.replace(/^.*\/|\.mjs$/g, '')).sort().join(' ');
try {
  git('init', '-q');
  for (const f of ['relacionados', 'cobertura', 'rodar', 'quem-quebrou']) cpSync(`ferramentas/ci/${f}.mjs`, join(R, `ferramentas/ci/${f}.mjs`));
  symlinkSync(resolve('node_modules'), join(R, 'node_modules')); poe('.gitignore', 'node_modules\ncob\n');
  poe('package.json', '{"type":"module"}'); mkdirSync(join(R, 'server')); poe('server/x.js', 'export const x = 1;\n');
  poe('ferramentas/ci/tempos-testes.json', '{"soma":5,"dobro":50,"ambos":5}');
  const conta = (s, k) => `export const TAXA = ${k};\nexport function soma(a, b) {\n  return ${s};\n}\nexport function dobro(a) {\n  return a * TAXA;\n}\n`;
  poe('shared/conta.js', conta('a + b', 2));
  poe('ferramentas/testes/soma.mjs', "import * as C from '../../shared/todos.js';\nif (C.soma(1, 2) !== 3) process.exit(1);\n");
  poe('ferramentas/testes/dobro.mjs', "import * as C from '../../shared/todos.js';\nif (!(C.dobro(2) > 0)) process.exit(1);\n");
  poe('ferramentas/testes/ambos.mjs', "import * as C from '../../shared/todos.js';\nif (C.soma(1, 1) !== 2 || !C.dobro(1)) process.exit(1);\n");
  poe('shared/todos.js', "export * from './conta.js';\n");
  const c0 = commit('começo');
  const lista = ['soma', 'dobro', 'ambos'].map((t) => `ferramentas/testes/${t}.mjs`).join('\n');
  const r = execFileSync(process.execPath, ['ferramentas/ci/rodar.mjs', '--paralelo', '2', '--cobertura', 'cob'], { cwd: R, encoding: 'utf8', input: lista });
  ok(/3 testes em .* 0 com falha/.test(r), 'rodar.mjs roda a lista e grava a cobertura');
  poe('shared/conta.js', conta('b + a', 2)); const c1 = commit('mexe na soma');
  ok(escolhe(c0, c1) === 'ambos soma', `função mudada: só quem a roda (${escolhe(c0, c1)})`);
  poe('shared/conta.js', conta('b + a', 3)); const c2 = commit('mexe na taxa');
  ok(escolhe(c1, c2) === 'ambos dobro', `valor mudado: quem roda uma função que o lê (${escolhe(c1, c2)})`);
  ok(escolhe(c1, c2, '--max', '30') === 'ambos', 'teste longo fica para o fundo');
  ok(escolhe(c1, c2, '--max', '30', '--fundo') === 'dobro soma', 'o fundo leva todo o resto');
  ok(escolhe(c1, c2, '--cada', '1').split(' ').length === 1, '--cada limita os testes de cada mudança');
  ok(escolhe(c1, c2, '--orcamento', '1000') === escolhe(c1, c2), '--orcamento com folga: os mesmos testes');
  ok(escolhe(c1, c2, '--orcamento', '6').split(' ').filter(Boolean).length < escolhe(c1, c2).split(' ').length, '--orcamento corta o que não cabe');
  ok(escolhe(c1, c2, '--orcamento', '6', '--fundo') !== escolhe(c1, c2, '--fundo'), 'o que não coube vai para o fundo');
  poe('ferramentas/testes/soma.mjs', "import * as C from '../../shared/todos.js';\nif (C.soma(2, 2) !== 4) process.exit(1);\n"); const c3 = commit('mexe no teste');
  ok(escolhe(c2, c3) === 'soma', `teste mudado: ele mesmo (${escolhe(c2, c3)})`);
  poe('shared/dado.json', '{}'); const c4 = commit('arquivo que não dá para saber');
  ok(escolhe(c3, c4) === 'ambos dobro soma' && escolhe(c3, c4, '--orcamento', '6') === 'ambos dobro soma', 'na dúvida, todos (com ou sem orçamento)');
  poe('shared/conta.js', conta('b - a', 3)); const c5 = commit('ERRO na soma');
  poe('LEIA.md', 'a'); commit('outro'); poe('LEIA.md', 'b'); const c7 = commit('mais outro');
  const q = execFileSync(process.execPath, ['ferramentas/ci/quem-quebrou.mjs', c4, c7, 'soma'], { cwd: R, encoding: 'utf8' });
  ok(q.includes(c5.slice(0, 7)) && q.includes('ERRO na soma'), `quem-quebrou acha o update do meio (${q.trim()})`);
} finally { rmSync(R, { recursive: true, force: true }); }
