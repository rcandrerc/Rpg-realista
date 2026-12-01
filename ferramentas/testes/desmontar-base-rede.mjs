// André 2026-12-01: "não tô conseguindo remover nada da área do clã" (castelo, forja, torre, cerca). O app manda
// { salao: 1 }, { forja: 1 }, { torre }, { cerca, x, z } e o servidor (server/index.js) só deixava passar { p }.
// Confere que a mensagem 'desmontar' do servidor repassa cada um à simulação.
// Uso: node ferramentas/testes/desmontar-base-rede.mjs
import fs from 'node:fs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const src = fs.readFileSync(new URL('../../server/index.js', import.meta.url), 'utf8');
const i = src.indexOf("this.ouvir('desmontar'");
ok(i > 0, 'achou a mensagem desmontar no servidor');
const corpo = src.slice(i, src.indexOf('// construção completa', i)); // até o comentário da mensagem seguinte
const fn = new Function('chamadas', `const self = { sim: { desmontar: (id, m) => chamadas.push(m) }, ouvir(t, f) { this.f = f; } };
  (function () { ${corpo} }).call(self); return self.f;`);
for (const [m, esperado] of [[{ p: 'p1' }, { p: 'p1' }], [{ salao: 1 }, { salao: 1 }], [{ forja: 1 }, { forja: 1 }], [{ torre: 't9,9' }, { torre: 't9,9' }], [{ cerca: 1, x: 3.5, z: -2 }, { cerca: 1, x: 3.5, z: -2 }], [{ nada: 1 }, null], [null, null]]) {
  const ch = []; const f = fn(ch); f.call({ sim: { desmontar: (id, x) => ch.push(x) } }, { sessionId: 'A' }, m);
  ok(JSON.stringify(ch[0] ?? null) === JSON.stringify(esperado), `desmontar ${JSON.stringify(m)} -> ${JSON.stringify(ch[0] ?? null)}`);
}
