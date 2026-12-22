// A chave do cache dos modelos (ferramentas/apk/chave-modelos.mjs) só muda com o que a exportação dos modelos usa
// (André 2026-12-22: "240 MB de atualização"): uma regra do servidor (cidade, base, bots) exportava os modelos de novo,
// eles saem com outros bytes e cada atualização levava 70 a 95 MB de modelos iguais. Confere a lista de shared/ da chave.
// Uso: node ferramentas/testes/chave-modelos.mjs
import { spawnSync } from 'node:child_process';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const r = spawnSync(process.execPath, ['ferramentas/apk/chave-modelos.mjs', '--lista'], { encoding: 'utf8' });
ok(r.status === 0 && /^[0-9a-f]{64}$/m.test(r.stdout), 'a chave sai');
const linha = (r.stderr.match(/^shared: (.*)$/m) || [])[1] || '';
ok(linha && !linha.startsWith('('), `shared/ pelos import, não inteiro: ${linha}`);
for (const f of ['terreno.js', 'mapa.js', 'relevo.js']) ok(linha.includes('shared/' + f), `entra ${f} (a exportação usa)`);
for (const f of ['cidade.js', 'base.js', 'amiga.js', 'cla.js', 'simulacao.js', 'regra-bot.js']) ok(!linha.includes('shared/' + f), `não entra ${f} (regra do servidor)`);
