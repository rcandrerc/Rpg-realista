// A cópia do mundo em disco só dos testes (shared/mundo-cache.js, MUNDO_CACHE; 24/12, André: verificação do GitHub em
// 5 min): o mundo lido da cópia tem que sair IGUAL ao montado de verdade. Compara a impressão digital de tudo que shared/
// exporta (ferramentas/ci/hash-shared.mjs: a grade byte a byte, estradas, lugares, pontes, cavernas, mata, cenário...) de
// um processo que monta (sem MUNDO_CACHE) com a de um que lê do disco.
// Uso: node ferramentas/testes/mundo-cache.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const roda = (env) => JSON.parse(execFileSync(process.execPath, ['ferramentas/ci/hash-shared.mjs'], { env, encoding: 'utf8', maxBuffer: 1 << 24 }).trim().split('\n').pop());
const semCopia = { ...process.env }; delete semCopia.MUNDO_CACHE;
const montado = roda(semCopia);
// no CI a pasta da cópia já está quente (o passo de aquecer do testes.yml); fora dele, grava numa pasta nova e lê
const pasta = process.env.MUNDO_CACHE || mkdtempSync(join(tmpdir(), 'mundo-cache-'));
if (!process.env.MUNDO_CACHE) roda({ ...semCopia, MUNDO_CACHE: pasta });
ok(existsSync(pasta) && readdirSync(pasta).some((f) => f.endsWith('.bin')), `a cópia existe em ${pasta}`);
for (const m of ['mata-', 'mata-monte-', 'mata-lago-', 'mata-frestas-', 'mata-mundo-', 'montanha-', 'dungeon-cristal-', 'cenario-solto-', 'grupos-caca-', 'soltos-', 'terras-', 'arvores-vilas-', 'arvores-cidades-']) ok(readdirSync(pasta).some((f) => f.startsWith(m) && f.endsWith('.v8')), `conta pesada da abertura guardada: ${m.slice(0, -1)}`); // emDisco
const lido = roda({ ...semCopia, MUNDO_CACHE: pasta });
const dif = Object.keys(montado.per).filter((k) => montado.per[k] !== lido.per[k]);
ok(montado.total === lido.total && !dif.length, `lido do disco = montado (${lido.total}${dif.length ? '; diferente em ' + dif.join(', ') : ''})`);
ok(lido.import_ms < montado.import_ms, `abrir com a cópia é mais rápido (${montado.import_ms} ms -> ${lido.import_ms} ms)`);
