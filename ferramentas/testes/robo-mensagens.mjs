// Robô de teste só manda recado que o servidor conhece: recado desconhecido faz o servidor expulsar o robô (código 4002)
// e o cenário nem começa (25/12: os robôs ainda mandavam 'idioma', que o servidor não escuta mais).
import fs from 'fs';
import path from 'path';
const R = path.resolve(import.meta.dirname, '../..');
const ler = (a) => fs.readFileSync(path.join(R, a), 'utf8');
const conhece = new Set();
for (const f of fs.readdirSync(path.join(R, 'server')).filter((f) => f.endsWith('.js')))
  for (const m of ler('server/' + f).matchAll(/(?:onMessage|ouvir)\(\s*['"]([^'"]+)['"]/g)) conhece.add(m[1]);
let falhas = 0, vistos = 0;
for (const f of ['ferramentas/robo-cenarios/cliente.mjs', 'ferramentas/robo/robo.mjs', 'ferramentas/robo-leve/gemeos.mjs'])
  for (const m of ler(f).matchAll(/(?:\bmandar|\bsala\.send)\(\s*['"]([^'"]+)['"]/g)) {
    vistos++;
    if (!conhece.has(m[1])) { falhas++; console.log(`FALHOU ${f}: o servidor não escuta '${m[1]}'`); }
  }
if (conhece.size < 20 || vistos < 5) { falhas++; console.log(`FALHOU leitura: ${conhece.size} recados no servidor, ${vistos} nos robôs`); }
console.log(falhas ? `${falhas} falha(s)` : `ok: ${vistos} recados dos robôs, todos conhecidos (${conhece.size} no servidor)`);
process.exit(falhas ? 1 : 0);
