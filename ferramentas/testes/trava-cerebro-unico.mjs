// TRAVA DA TRAVA (André 2026-12-04): "não dá pra ninguém criar regra, espalhar o cérebro diferente de um bot pro outro
// e começar a dar confusão de novo". Confere que a trava regra-unica-bots.mjs continua inteira e ligada:
// - o arquivo existe e tem todas as partes (moral, vigor, campo, catraca, catraca do nome, lado, status);
// - a catraca não subiu: nenhum número do TETO acima da foto abaixo, nenhum arquivo novo na lista, nenhum token a menos
//   no que ela conta;
// - nada que desligue o teste (process.exit(0), exitCode = 0, "if (false)", ok que não falha);
// - o workflow Testes e o fatiar.mjs continuam rodando a trava e falhando quando ela falha.
// Para subir um número ou mexer aqui: só com OK do André, citado no PR (regra no CLAUDE.md e no MEMORIA.md).
// Quando a unificação BAIXAR um número no regra-unica-bots.mjs, baixe também aqui (o teste avisa).
// Uso: node ferramentas/testes/trava-cerebro-unico.mjs
import { readFileSync, existsSync } from 'node:fs';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const ler = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const TRAVA = 'ferramentas/testes/regra-unica-bots.mjs';

// foto da catraca em 2026-12-04 (só pode cair)
// 2026-12-04 (revisão do #1264): RE pega A.recruta e o "sou o líder?"; os números subiram por contar mais, não por ramo novo
const FOTO = { 'shared/amiga.js': 78, 'shared/base.js': 1, 'shared/caravana.js': 1, 'shared/cla.js': 60, 'shared/dados.js': 1, 'shared/diarias.js': 3, 'shared/guerra.js': 2, 'shared/jantar.js': 2, 'shared/missao-cla.js': 5, 'shared/patente.js': 6, 'shared/revanche.js': 2, 'shared/simulacao.js': 21, 'shared/time-clas.js': 7, 'shared/transporte.js': 3, 'server/index.js': 2 };
const FOTO_ID = { 'shared/guerra.js': 2 };
const TOKENS = ['(?:AMIGA|A)\\.recruta', 'motivoSoldadoAmiga', 'claBot(?:Amiga|De)', '\\.lider\\s*[!=]==?', 'clanpc', 'fixoClaNpc', 'liderClaBot', 'AMIGA\\.lar', 'AMIGA\\.rival', 'soldadoAmiga', 'semTeto', 'K\\.bot', 'L\\.bot', 'papelBot'];
const NOMES = ['cecilia', 'dario', 'lia', 'kira', 'rufo', 'lis', 'gael', 'kael', 'varek', 'ulric', 'sigrun', 'thorvald', 'leandro', 'renata', 'romulo', 'moana', 'caetano'];
const PARTES = ['// VIGOR', '// MORAL DO DIA', '// CAMPO DE CAÇA', '// VARREDURA', '// STATUS', '// CATRACA:', '// CATRACA DO NOME', '// LADO', 'interruptores que separavam'];

ok(existsSync(new URL(`../../${TRAVA}`, import.meta.url)), `${TRAVA} existe`);
const t = existsSync(new URL(`../../${TRAVA}`, import.meta.url)) ? ler(TRAVA) : '';
const sem = t.replace(/^\s*\/\/.*$/gm, ''); // sem os comentários

for (const p of PARTES) ok(t.includes(p), `trava tem a parte "${p}"`);
ok(/const ok = \(c, m\) => \{ if \(!c\) \{ console\.error\('FALHOU', m\); process\.exitCode = 1; \}/.test(sem), 'o "ok" da trava ainda falha o teste');
ok(!/process\.exit\(\s*0?\s*\)|exitCode\s*=\s*0|if\s*\(\s*(false|0)\s*\)|^\s*return\b/m.test(sem), 'nada que desligue a trava (exit(0), exitCode = 0, if (false), return solto)');

// catraca do tipo
const m = sem.match(/const TETO = (\{[^}]*\});/);
ok(!!m, 'TETO da catraca encontrado');
const TETO = m ? JSON.parse(m[1].replace(/'/g, '"')) : {};
for (const [f, n] of Object.entries(TETO)) {
  const foto = FOTO[f] ?? 0;
  ok(n <= foto, `${f}: TETO ${n} não passou da foto (${foto})${n > foto ? ' -> subir a catraca só com OK do André' : ''}`);
  if (n < foto) console.log(`   ${f} caiu de ${foto} para ${n}: baixe a FOTO neste teste`);
}
ok(/for \(const f of todos\) TETO\[f\] \?\?= 0;/.test(sem), 'arquivo novo começa com 0 separações');
const re = sem.match(/const RE = \/(.+)\/g;/)?.[1] || '';
for (const k of TOKENS) ok(re.includes(k), `catraca ainda conta "${k.replace(/\\/g, '')}"`);

// catraca do nome
const mi = sem.match(/const TETO_ID = (\{[^}]*\});/);
ok(!!mi, 'TETO_ID da catraca do nome encontrado');
const TETO_ID = mi ? JSON.parse(mi[1].replace(/'/g, '"')) : {};
for (const [f, n] of Object.entries(TETO_ID)) ok(n <= (FOTO_ID[f] ?? 0), `${f}: nome de bot ${n} (foto ${FOTO_ID[f] ?? 0})`);
const nomes = sem.match(/const N = '([^']*)'/)?.[1].split('|') || [];
ok(NOMES.every((n) => nomes.includes(n)), 'catraca do nome ainda vigia todos os bots fixos e líderes');
ok(/RE_ID = new RegExp\(`\['"\\`\]/.test(sem) && /'gu'\)/.test(sem), 'catraca do nome pega o nome entre aspas (includes, Set) e como chave');

// o CI continua rodando e reprovando
const fat = ler('ferramentas/ci/fatiar.mjs');
ok(/readdirSync\(pasta\)\.filter\(\(f\) => f\.endsWith\('\.mjs'\)\)/.test(fat) && /OBRIGATORIOS/.test(fat), 'fatiar.mjs pega todos os testes e exige as travas');
const wf = ler('.github/workflows/testes.yml');
ok(/node ferramentas\/ci\/fatiar\.mjs/.test(wf) && /_falhou[\s\S]*exit 1/.test(wf), 'workflow Testes roda as fatias e falha quando um teste falha');
const inst = wf.match(/INSTAVEIS="([^"]*)"/)?.[1] || '';
ok(!/regra-unica-bots|trava-cerebro-unico/.test(inst), 'as travas não estão na lista de instáveis');
ok(!/continue-on-error:\s*true/.test(wf), 'workflow Testes sem continue-on-error');
