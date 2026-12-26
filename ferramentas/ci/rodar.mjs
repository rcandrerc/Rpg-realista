// Roda uma lista de testes (uma linha por arquivo, na entrada padrão) e sai com erro se algum falhar duas vezes.
// Quem falha no meio dos outros roda de novo sozinho no fim (menos as travas do cérebro), como no testes.yml.
// Uso: node ferramentas/ci/relacionados.mjs A B --cobertura pasta --max 30 | node ferramentas/ci/rodar.mjs [--paralelo n]
//   [--cobertura pasta]: grava o que cada teste roda (cobertura.mjs). [--resultado arq.json]: { s, testes, falhas, tempos }
// Teste que liga o servidor de verdade e fica olhando o relógio (quase não usa a CPU) roda à parte, um por vez, sem ocupar as n vagas.
//   [--raiz pasta]: outra cópia do repositório (quem-quebrou.mjs). [--nice n]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, resolve } from 'node:path';

const args = process.argv.slice(2), op = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; };
const raiz = resolve(op('--raiz', '.')), paralelo = Number(op('--paralelo', availableParallelism())), cobertura = op('--cobertura', ''), nice = Number(op('--nice', 0));
const lista = readFileSync(0, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean), TRAVAS = new Set(['regra-unica-bots', 'trava-cerebro-unico']);
const nome = (f) => basename(f, '.mjs'), t0 = Date.now(), tempos = {}, falhou1 = [], falhas = [];

const rodar = (f) => new Promise((fim) => {
  const no = [...(cobertura ? ['--import', new URL('./cobertura.mjs', import.meta.url).href] : []), f], a = Date.now();
  const p = spawn('nice', ['-n', String(nice), 'timeout', '900', process.execPath, ...no], { cwd: raiz, env: { ...process.env, ...(cobertura ? { COBERTURA: resolve(cobertura) } : {}) } });
  let log = ''; const junta = (b) => { log = (log + b).slice(-20000); };
  p.stdout.on('data', junta); p.stderr.on('data', junta);
  p.on('close', (c) => { tempos[nome(f)] = Math.round((Date.now() - a) / 1000); fim({ certo: c === 0, log }); });
});

// 26/12 (máquina da Oracle, 2 núcleos): uma dúzia deles somava 7,5 min parados numa vaga que podia estar rodando outro teste
const olhaRelogio = (f) => { try { return /joinOrCreate|\/saude/.test(readFileSync(resolve(raiz, f), 'utf8')); } catch { return false; } };
const parados = lista.filter(olhaRelogio), contas = lista.filter((f) => !parados.includes(f));
const vaga = async (fila) => { for (let f; (f = fila.shift());) { const r = await rodar(f); if (!r.certo) falhou1.push([f, r.log]); } };
await Promise.all([vaga(parados), ...Array.from({ length: Math.min(paralelo, contas.length) }, () => vaga(contas))]);
for (const [f, log] of falhou1) {
  const r = TRAVAS.has(nome(f)) ? { certo: false, log } : await rodar(f);
  if (r.certo) console.log(`::warning title=Teste instável (passou na 2ª, sozinho)::${nome(f)}: ${(log.match(/.*(?:FALHOU|Error).*/) || [''])[0].slice(0, 200)}`);
  else { falhas.push(nome(f)); console.log(`::error title=Teste falhou::${nome(f)}\n----- ${nome(f)} -----\n${r.log.split('\n').slice(-30).join('\n')}`); }
}
const s = Math.round((Date.now() - t0) / 1000);
for (const [t, n] of Object.entries(tempos).sort((a, b) => b[1] - a[1])) console.log(`TEMPO ${n} ${t}`);
console.log(`${lista.length} testes em ${Math.floor(s / 60)} min ${s % 60} s, ${falhas.length} com falha${falhas.length ? ': ' + falhas.join(', ') : ''}`);
if (op('--resultado')) writeFileSync(op('--resultado'), JSON.stringify({ s, testes: lista.length, falhas, tempos }));
process.exit(falhas.length ? 1 : 0);
