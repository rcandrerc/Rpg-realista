// A mensagem 'desmontar' do servidor (server/index.js) repassa à simulação só a peça { p }. Castelo, forja, torre e cerca
// da base antiga não existem mais (a base virou cidade, André 2026-12-18/19): o resto não passa.
// Uso: node ferramentas/testes/desmontar-base-rede.mjs
import fs from 'node:fs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const src = fs.readFileSync(new URL('../../server/index.js', import.meta.url), 'utf8');
const i = src.indexOf("this.ouvir('desmontar'");
ok(i > 0, 'achou a mensagem desmontar no servidor');
const corpo = src.slice(i, src.indexOf('// construção completa', i)); // até o comentário da mensagem seguinte
const fn = new Function('chamadas', `const self = { sim: { desmontar: (id, m) => chamadas.push(m) }, ouvir(t, f) { this.f = f; } };
  (function () { ${corpo} }).call(self); return self.f;`);
for (const [m, esperado] of [[{ p: 'p1' }, { p: 'p1' }], [{ p: 'x'.repeat(20) }, null], [{ salao: 1 }, null], [{ forja: 1 }, null], [{ nada: 1 }, null], [null, null]]) {
  const ch = []; const f = fn(ch); f.call({ sim: { desmontar: (id, x) => ch.push(x) } }, { sessionId: 'A' }, m);
  ok(JSON.stringify(ch[0] ?? null) === JSON.stringify(esperado), `desmontar ${JSON.stringify(m)} -> ${JSON.stringify(ch[0] ?? null)}`);
}
