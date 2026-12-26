// Os testes que um update precisa rodar ANTES de ir para o ar: os do que mudou e os do que depende dele (André 26/12:
// "aplique a regra de só testar o que vai ser mudado e depois testar no fundo o resto"). O resto roda no fundo.
// Como escolhe: cada função mudada leva os testes que a rodam de verdade (a cobertura que o teste completo do fundo grava,
// cobertura.mjs); cada valor de topo mudado (dados.js) leva os testes cujas funções citam o nome dele; teste ou ajudante
// mudado leva ele mesmo; teste que lê arquivo do repositório ou abre outro processo, e teste sem cobertura, roda sempre.
// Na dúvida (arquivo que não dá para ler, sem cobertura nenhuma) devolve todos.
// Uso: node ferramentas/ci/relacionados.mjs <base> <novo> [--cobertura pasta] [--max segundos] [--fundo]
//   --max: teste mais longo que isso (tempos-testes.json) fica para o fundo, primeiro da fila. --fundo: imprime o resto.
//   --cada n: função que muitos testes rodam (o passo, o time...) leva só n antes do update, primeiro os que citam o nome dela,
//   depois os que rodam menos coisa além dela; os outros também vão para o começo do fundo.
//   --orcamento s: soma de tempos-testes.json que cabe antes do update (André 26/12: 5 a 7 updates seguidos sem fila). Entram os de
//   sempre e os testes mudados; depois, em rodadas, o melhor teste de cada função mudada, o 2º de cada uma... até encher.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'rollup/parseAst'; // já vem com o vite (npm ci)

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), TESTES = join(RAIZ, 'ferramentas', 'testes');
const SEMPRE = ['regra-unica-bots', 'trava-cerebro-unico'];
const DE_TODOS = new Set(['index.js', 'dados.js', 'simulacao.js']); // todo teste cita: aqui vale a função, não o nome do arquivo
const git = (...a) => execFileSync('git', ['-C', RAIZ, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const LE_REPO = /readdirSync|execFile|spawn/;

// funções (nome e linhas) e declarações de topo de um arquivo; null = não deu para ler
function partes(fonte) {
  let arvore;
  try { arvore = parseAst(fonte); } catch { return null; }
  const quebras = [-1]; for (let i = fonte.indexOf('\n'); i >= 0; i = fonte.indexOf('\n', i + 1)) quebras.push(i);
  const linha = (p) => { let a = 0, b = quebras.length; while (b - a > 1) { const m = (a + b) >> 1; if (quebras[m] < p) a = m; else b = m; } return a + 1; }; // a linha (de 1) da posição p
  const funcoes = [], topo = [];
  const nomeDe = (n, k) => {
    if (n.type === 'VariableDeclarator' && k === 'init') return n.id.name;
    if ((n.type === 'MethodDefinition' || n.type === 'Property' || n.type === 'PropertyDefinition') && k === 'value') return n.key.name ?? String(n.key.value ?? '');
    if (n.type === 'AssignmentExpression' && k === 'right') return n.left.name || n.left.property?.name;
    return null;
  };
  const ver = (n, nome) => {
    if (Array.isArray(n)) { for (const x of n) ver(x, nome); return; }
    if (!n?.type) return;
    if (/Function/.test(n.type)) {
      const q = n.id?.name || nome || '';
      if (q) funcoes.push({ nome: q, a: linha(n.start), b: linha(n.end - 1), fonte: fonte.slice(n.start, n.end) });
      nome = null;
    }
    for (const k in n) if (n[k] && typeof n[k] === 'object') ver(n[k], nomeDe(n, k));
  };
  ver(arvore.body, null);
  for (const n of arvore.body) {
    const d = n.declaration || n, exporta = !!n.declaration;
    if (n.type === 'ImportDeclaration') { topo.push({ importa: true, a: linha(n.start), b: linha(n.end - 1) }); continue; }
    if (d.type === 'VariableDeclaration') for (const x of d.declarations) topo.push({ nome: x.id.name, exporta, a: x === d.declarations[0] ? linha(n.start) : linha(x.start), b: linha(x.end - 1) });
    else if (n.type === 'ExpressionStatement') topo.push({ nome: fonte.slice(n.start, n.end).match(/^(?:Object\.assign\()?([A-Za-z_$][\w$]*)/)?.[1], exporta: true, a: linha(n.start), b: linha(n.end - 1) });
    else topo.push({ nome: d.id?.name, exporta, a: linha(n.start), b: linha(n.end - 1) });
  }
  return { funcoes, topo };
}

/** Os testes que o que mudou de `base` para `novo` pede. Devolve { nomes: Set, porque: { motivo: quantos }, todos: [nomes] } */
export function escolher(base, novo, pastaCobertura, cada = Infinity) {
  const arquivos = readdirSync(TESTES).filter((f) => f.endsWith('.mjs')), texto = {}, ajudante = {}, cobre = {};
  for (const f of arquivos) (f[0] === '_' ? ajudante : texto)[f.slice(0, -4)] = readFileSync(join(TESTES, f), 'utf8');
  const todos = Object.keys(texto), nomes = new Set(), depois = new Set(), porque = {}, filas = new Map();
  const poe = (lista, motivo) => { let n = 0; for (const t of lista) if (texto[t]) { if (!filas.has(motivo)) filas.set(motivo, []); if (!filas.get(motivo).includes(t)) filas.get(motivo).push(t); if (!nomes.has(t)) { nomes.add(t); n++; } } if (n) porque[motivo] = (porque[motivo] || 0) + n; };
  for (const t of todos) { const a = join(pastaCobertura || '', t + '.json'); if (pastaCobertura && existsSync(a)) try { cobre[t] = JSON.parse(readFileSync(a, 'utf8')); } catch { /* sem cobertura: roda sempre */ } }
  if (!Object.keys(cobre).length) { poe(todos, 'sem cobertura guardada'); return { nomes, depois, porque, todos, filas }; }
  poe(SEMPRE, 'sempre');
  poe(todos.filter((t) => LE_REPO.test(texto[t])), 'lê o repositório');
  poe(todos.filter((t) => !cobre[t]), 'teste sem cobertura');

  const quemRoda = new Map(); // "arquivo#função" -> testes
  for (const [t, c] of Object.entries(cobre)) for (const [a, fs] of Object.entries(c)) for (const f of fs) { const k = a + '#' + f; if (!quemRoda.has(k)) quemRoda.set(k, new Set()); quemRoda.get(k).add(t); }
  // os testes de uma função ou valor mudado: até `cada`, os mais do assunto primeiro (o resto em `depois`)
  const tamanho = (t) => cobre[t] ? (cobre[t].n ??= Object.values(cobre[t]).reduce((q, l) => q + l.length, 0)) : 0;
  const poeCada = (lista, nome, motivo) => {
    const l = [...lista].filter((t) => texto[t]);
    const cita = (t) => (nome && texto[t].includes(nome) ? 0 : 1); l.sort((x, y) => cita(x) - cita(y) || tamanho(x) - tamanho(y));
    for (const t of l.splice(cada)) depois.add(t);
    poe(l, motivo);
  };
  const roda = (a, f) => quemRoda.get(a + '#' + f) || [];
  let corpos = null; const citados = new Map();
  const citam = (nome, so) => { // os testes que rodam alguma função que cita `nome` (só no arquivo `so`, se ele não é exportado)
    const ch = nome + '@' + so; if (citados.has(ch)) return citados.get(ch);
    corpos ??= ['shared', 'server'].flatMap((d) => readdirSync(join(RAIZ, d)).filter((f) => f.endsWith('.js')).flatMap((f) => (partes(readFileSync(join(RAIZ, d, f), 'utf8'))?.funcoes || []).map((q) => [`${d}/${f}`, q.nome, q.fonte])));
    const re = new RegExp('(?<![\\w$])' + nome.replace(/\$/g, '\\$') + '(?![\\w$])'), s = new Set();
    for (const [a, f, fonte] of corpos) if ((!so || a === so) && re.test(fonte)) for (const t of roda(a, f)) s.add(t);
    if (!so) for (const t of todos) if (re.test(texto[t])) s.add(t);
    citados.set(ch, s); return s;
  };

  const mudou = {}; let arq = null;
  for (const l of git('diff', '-U0', '--no-renames', base, novo).split('\n')) {
    if (l.startsWith('diff --git')) mudou[arq = l.match(/ b\/(.*)$/)[1]] = [];
    const m = l.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/); if (m) mudou[arq].push([+m[1], +(m[2] ?? 1), +m[3], +(m[4] ?? 1)]);
  }
  for (const [a, trechos] of Object.entries(mudou)) {
    const nome = a.split('/').pop();
    if (/\.md$/.test(a)) { poe(todos.filter((t) => texto[t].includes(nome)), a); continue; }
    if (a.startsWith('ferramentas/testes/')) { const t = nome.replace(/\.mjs$/, ''); poe(texto[t] ? [t] : todos.filter((x) => texto[x].includes(nome)), a); continue; }
    if (!DE_TODOS.has(nome)) poe(todos.filter((t) => texto[t].includes(nome)), a + ' (citado)');
    if (a.startsWith('godot-prototipo/')) { poe(todos.filter((t) => texto[t].includes('godot-prototipo')), 'app'); continue; }
    if (!/^(shared|server)\/[^/]+\.js$/.test(a)) { if (/^(shared|server)\/|package(-lock)?\.json$/.test(a)) poe(todos, a); continue; }
    for (const [i, rev] of [[0, base], [2, novo]]) {
      let fonte; try { fonte = git('show', `${rev}:${a}`); } catch { continue; } // arquivo novo ou apagado: só um lado
      const P = partes(fonte); if (!P) { poe(todos, a + ' (não li)'); continue; }
      const linhas = fonte.split('\n');
      for (const q of trechos) for (let n = q[i]; n < q[i] + q[i + 1]; n++) {
        const l = (linhas[n - 1] || '').trim(); if (!l || l.startsWith('//') || l.startsWith('*') || l.startsWith('/*')) continue;
        const f = P.funcoes.filter((x) => x.a <= n && x.b >= n).sort((x, y) => (x.b - x.a) - (y.b - y.a))[0];
        if (f) { poeCada(roda(a, f.nome), f.nome, `${a} ${f.nome}`); continue; }
        const d = P.topo.find((x) => x.a <= n && x.b >= n); if (!d || d.importa) continue;
        if (d.nome) poeCada(citam(d.nome, d.exporta ? '' : a), d.nome, `${a} ${d.nome}`); else poeCada(roda(a, ''), '', a + ' (topo)');
      }
    }
  }
  for (const t of nomes) depois.delete(t);
  return { nomes, depois, porque, todos, filas };
}

/** Os que cabem em `total` segundos (peso de cada um): os de sempre e os testes mudados, depois um de cada motivo por rodada. */
export function caber({ nomes, filas, todos }, peso, max, total) {
  if ([...filas.values()].some((f) => f.length >= todos.length)) total = Infinity; // na dúvida, todos
  const cabe = new Set(), l = [...filas].map(([m, f]) => [m, f.filter((t) => nomes.has(t) && (SEMPRE.includes(t) || peso(t) <= max))]); let s = 0;
  const poe = (t) => { if (!cabe.has(t)) { cabe.add(t); s += peso(t); } };
  for (const [m, f] of l) if (m === 'sempre' || m.startsWith('ferramentas/testes/')) f.forEach(poe);
  for (let k = 0; l.some(([, f]) => k < f.length); k++) for (const [, f] of l) if (k < f.length && s + peso(f[k]) <= total) poe(f[k]);
  return cabe;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), op = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
  const pasta = op('--cobertura'), max = Number(op('--max') || Infinity), cada = Number(op('--cada') || Infinity), total = Number(op('--orcamento') || Infinity), fundo = args.includes('--fundo');
  const [base, novo] = args.filter((x) => !x.startsWith('--'));
  if (!base || !novo) { console.error('uso: node ferramentas/ci/relacionados.mjs <base> <novo> [--cobertura pasta] [--max s] [--cada n] [--orcamento s] [--fundo]'); process.exit(2); }
  const tempos = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'tempos-testes.json'), 'utf8')), peso = (t) => tempos[t] ?? 20;
  const R = escolher(base, novo, pasta, cada), agora = caber(R, peso, max, total);
  // no fundo, primeiro os relacionados que ficaram de fora por serem longos; em cada grupo, o mais longo primeiro
  const rel = (t) => R.nomes.has(t) || R.depois.has(t);
  const lista = (fundo ? R.todos.filter((t) => !agora.has(t)) : [...agora]).sort((a, b) => (rel(b) - rel(a)) || peso(b) - peso(a) || (a < b ? -1 : 1));
  console.error(`${agora.size} testes agora (${R.nomes.size + R.depois.size} relacionados de ${R.todos.length}); motivos: ${Object.entries(R.porque).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} ${n}`).join(', ')}`);
  process.stdout.write(lista.map((t) => `ferramentas/testes/${t}.mjs\n`).join(''));
}
