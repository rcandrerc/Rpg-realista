// Cópia em disco do mundo grande, SÓ PARA OS TESTES (24/12, André: "quero esse teste do GitHub rodando em 5 minutos no
// máximo"). montarMundo (shared/mundo.js) leva 12-30 s e roda ao importar shared/dados.js: cada um dos ~380 testes do
// GitHub pagava isso de novo, mais da metade do tempo todo da verificação. Com a variável MUNDO_CACHE=<pasta>, a primeira
// vez monta e grava a grade + o que a montagem mexeu fora dela; as outras leem do disco (~0,3 s).
// Sem a variável (servidor, app, navegador) nada muda: monta sempre. A chave é o conteúdo de TODOS os arquivos de shared/:
// mudou qualquer um, monta de novo. O teste ferramentas/testes/mundo-cache.mjs confere que lido do disco = montado.
// Sem import do node aqui em cima (o navegador também carrega shared/): fs e crypto só quando a variável existe.

const ok = () => typeof process !== 'undefined' && !!process.env?.MUNDO_CACHE && typeof process.getBuiltinModule === 'function';

let conteudo = null; // o que está em shared/, lido uma vez só por processo (não muda no meio)
function chave(fs, path, crypto, hoje) {
  return crypto.createHash('sha1').update(String(hoje)).update(conteudo ??= lerPasta(fs, path, crypto)).digest('hex').slice(0, 16);
}
function lerPasta(fs, path, crypto) {
  const pasta = path.dirname(new URL(import.meta.url).pathname);
  const h = crypto.createHash('sha1');
  for (const f of fs.readdirSync(pasta).filter((n) => n.endsWith('.js') || n.endsWith('.json')).sort()) {
    h.update(f); h.update(fs.readFileSync(path.join(pasta, f)));
  }
  return h.digest('hex');
}

// estado = { nome: objeto } que a montagem mexe (arrays e objetos simples); grade = G
const TIPOS = { Float32Array, Uint8Array, Int8Array, Int32Array, Uint16Array, Int16Array, Float64Array };

/** Lê do disco: devolve G (e já pôs de volta o estado de fora) ou null. */
export function lerMundo(estado, hoje) {
  if (!ok()) return null;
  try {
    const fs = process.getBuiltinModule('node:fs'), path = process.getBuiltinModule('node:path'), crypto = process.getBuiltinModule('node:crypto');
    const base = path.join(process.env.MUNDO_CACHE, 'mundo-' + chave(fs, path, crypto, hoje));
    if (!fs.existsSync(base + '.json')) return null;
    const meta = JSON.parse(fs.readFileSync(base + '.json', 'utf8'));
    const bin = fs.readFileSync(base + '.bin');
    const G = { ...meta.simples };
    for (const [k, t] of Object.entries(meta.arrays)) {
      const c = new TIPOS[t.tipo](t.n);
      new Uint8Array(c.buffer).set(bin.subarray(t.de, t.de + c.byteLength));
      if (t.oculto) Object.defineProperty(G, k, { enumerable: false, value: c }); else G[k] = c;
    }
    // a ordem das chaves de G igual à de quem monta
    const G2 = {};
    for (const k of meta.ordem) { const d = Object.getOwnPropertyDescriptor(G, k); Object.defineProperty(G2, k, d); }
    for (const [nome, valor] of Object.entries(meta.estado)) repor(estado[nome], valor);
    return G2;
  } catch (e) {
    console.warn('mundo-cache: não leu, monta de novo:', e.message);
    return null;
  }
}

/** Grava G e o estado de fora como ficaram depois de montar. */
export function gravarMundo(G, estado, hoje) {
  if (!ok()) return;
  try {
    const fs = process.getBuiltinModule('node:fs'), path = process.getBuiltinModule('node:path'), crypto = process.getBuiltinModule('node:crypto');
    fs.mkdirSync(process.env.MUNDO_CACHE, { recursive: true });
    const base = path.join(process.env.MUNDO_CACHE, 'mundo-' + chave(fs, path, crypto, hoje));
    const simples = {}, arrays = {}, partes = [];
    let de = 0;
    for (const k of Reflect.ownKeys(G)) {
      const v = G[k], d = Object.getOwnPropertyDescriptor(G, k);
      if (ArrayBuffer.isView(v)) {
        arrays[k] = { tipo: v.constructor.name, n: v.length, de, oculto: !d.enumerable };
        partes.push(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); de += v.byteLength;
      } else if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') simples[k] = v;
      else throw new Error(`G.${String(k)} de tipo que a cópia não guarda`);
    }
    const meta = { ordem: Reflect.ownKeys(G), simples, arrays, estado: Object.fromEntries(Object.entries(estado).map(([k, v]) => [k, copiar(v)])) };
    const tmp = base + '.' + process.pid;
    fs.writeFileSync(tmp + '.bin', Buffer.concat(partes));
    fs.writeFileSync(tmp + '.json', JSON.stringify(meta));
    fs.renameSync(tmp + '.bin', base + '.bin'); // o .json por último: quem lê só confia nele
    fs.renameSync(tmp + '.json', base + '.json');
  } catch (e) {
    console.warn('mundo-cache: não gravou:', e.message);
  }
}

let pasta0 = null; // a chave desta rodada (o conteúdo de shared/ não muda no meio)
/** Uma conta pesada da abertura que só depende do que está em shared/ (as árvores sorteadas das matas, ~3 s): com
 *  MUNDO_CACHE lê do disco o resultado gravado; sem ela (servidor, app, navegador) só faz a conta. O resultado tem que ser
 *  dado simples (listas, listas de números do JS e objetos de números e textos), e a conta não pode mexer em nada fora dela. */
export function emDisco(nome, conta) {
  if (!ok()) return conta();
  let arq = null;
  try {
    const fs = process.getBuiltinModule('node:fs'), path = process.getBuiltinModule('node:path');
    pasta0 ??= chave(fs, path, process.getBuiltinModule('node:crypto'), '');
    arq = path.join(process.env.MUNDO_CACHE, `${nome}-${pasta0}.v8`);
    if (fs.existsSync(arq)) return process.getBuiltinModule('node:v8').deserialize(fs.readFileSync(arq)); // o formato do próprio V8 (26/12): guarda -0, NaN e undefined, e lê em ~1/4 do tempo do JSON
  } catch (e) { console.warn(`mundo-cache: não leu ${nome}, faz a conta de novo:`, e.message); }
  const r = conta();
  try {
    const fs = process.getBuiltinModule('node:fs');
    fs.mkdirSync(process.env.MUNDO_CACHE, { recursive: true });
    fs.writeFileSync(`${arq}.${process.pid}`, (copiar(r), process.getBuiltinModule('node:v8').serialize(r))); // copiar: só confere (função, Map e Set param aqui)
    fs.renameSync(`${arq}.${process.pid}`, arq);
  } catch (e) { console.warn(`mundo-cache: não gravou ${nome}:`, e.message); }
  return r;
}

// cópia em JSON que guarda -0, NaN, Infinity e undefined (o JSON puro perdia e o mundo lido sairia diferente)
function copiar(v) {
  if (v === undefined) return { $u: 1 };
  if (typeof v === 'number') return Object.is(v, -0) ? { $n: '-0' } : Number.isFinite(v) ? v : { $n: String(v) };
  if (typeof v === 'function') throw new Error('função no estado do mundo');
  if (Array.isArray(v)) return v.map(copiar);
  if (v && typeof v === 'object') {
    if (ArrayBuffer.isView(v) && TIPOS[v.constructor.name]) return { $t: v.constructor.name, b: Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('base64') };
    if (ArrayBuffer.isView(v) || v instanceof Map || v instanceof Set) throw new Error('tipo que a cópia não guarda no estado');
    return { $o: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copiar(x)])) };
  }
  return v;
}
function volta(v) {
  if (Array.isArray(v)) return v.map(volta);
  if (v && typeof v === 'object') {
    if (v.$u) return undefined;
    if ('$n' in v) return Number(v.$n);
    if (v.$t) { const b = Buffer.from(v.b, 'base64'), T = TIPOS[v.$t], c = new T(b.length / T.BYTES_PER_ELEMENT); new Uint8Array(c.buffer).set(b); return c; }
    return Object.fromEntries(Object.entries(v.$o).map(([k, x]) => [k, volta(x)]));
  }
  return v;
}
// põe o valor gravado DENTRO do objeto que já existe (outros módulos guardam a referência dele)
function repor(alvo, gravado) {
  if (Array.isArray(gravado)) {
    const novo = gravado;
    for (let i = 0; i < novo.length; i++) {
      const g = novo[i];
      if (i < alvo.length && alvo[i] && typeof alvo[i] === 'object' && g && typeof g === 'object' && ('$o' in g || Array.isArray(g))) repor(alvo[i], g);
      else alvo[i] = volta(g);
    }
    alvo.length = novo.length;
    return;
  }
  const o = gravado.$o;
  for (const k of Object.keys(alvo)) if (!(k in o)) delete alvo[k];
  for (const [k, g] of Object.entries(o)) {
    if (alvo[k] && typeof alvo[k] === 'object' && !ArrayBuffer.isView(alvo[k]) && g && typeof g === 'object' && ('$o' in g || Array.isArray(g))) repor(alvo[k], g);
    else alvo[k] = volta(g);
  }
}
