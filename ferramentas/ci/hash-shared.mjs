// Impressão digital de TUDO que shared/ exporta depois de abrir (o mundo grande incluído, byte a byte), para conferir que
// o mundo lido da cópia em disco (shared/mundo-cache.js, MUNDO_CACHE) sai igual ao montado. Usado por
// ferramentas/testes/mundo-cache.mjs. Imprime uma linha JSON { import_ms, total, per }.
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
const t0 = performance.now();
const dir = new URL("../../shared/", import.meta.url).pathname;
await import(dir + 'index.js');
const t1 = performance.now();
const mods = {};
for (const f of readdirSync(dir).filter((n) => n.endsWith('.js')).sort()) mods[f] = await import(dir + f);
mods.__grade = { G: mods['relevo.js'].gradeDoMundo() };
const h = createHash('sha1'); const vistos = new Map(); let id = 0;
const per = {};
function hv(v, H) {
  const t = typeof v;
  if (v === null || t !== 'object' && t !== 'function') { H.update(t + ':' + (Object.is(v, -0) ? '-0' : String(v)) + ';'); return; }
  if (t === 'function') { H.update('fn:' + v.name + ';'); return; } // código igual nos dois lados
  if (vistos.has(v)) { H.update('ref' + vistos.get(v) + ';'); return; }
  vistos.set(v, id++);
  if (ArrayBuffer.isView(v)) { H.update(v.constructor.name + v.length); H.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); return; }
  if (v instanceof Map) { H.update('Map{'); for (const [k, x] of v) { hv(k, H); hv(x, H); } H.update('}'); return; }
  if (v instanceof Set) { H.update('Set{'); for (const x of v) hv(x, H); H.update('}'); return; }
  H.update((Array.isArray(v) ? '[' : '{'));
  for (const k of Reflect.ownKeys(v)) { const d = Object.getOwnPropertyDescriptor(v, k); H.update(String(k) + (d.enumerable ? ':' : '~:')); if ('value' in d) hv(d.value, H); else H.update('acc'); }
  H.update(']');
}
for (const [m, ns] of Object.entries(mods)) { const H = createHash('sha1'); for (const k of Object.keys(ns).sort()) { H.update(k); hv(ns[k], H); } per[m] = H.digest('hex').slice(0, 10); h.update(per[m]); }
console.log(JSON.stringify({ import_ms: Math.round(t1 - t0), total: h.digest('hex').slice(0, 12), per }));
