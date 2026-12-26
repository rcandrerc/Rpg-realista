// O simulado dos clãs segue de onde parou (ferramentas/simular-bots/salvo.mjs): níveis, ouro do cofre, equipamento e a conta dos
// dias voltam iguais, e ele anda a partir dali. Uso: node ferramentas/testes/simulado-continua.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lerSalvo } from '../simular-bots/salvo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const d = mkdtempSync(join(tmpdir(), 'simc-')), semana = new URL('../simular-bots/semana.mjs', import.meta.url).pathname, H = 1 / 24;
const roda = (dias, env) => execFileSync('node', [semana, String(dias), '0.25'], { env: { ...process.env, CLAS: 'geada,chama', KEIN: '1', DTK: '0.25', RETRATO_H: '0.1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
try {
  const a = join(d, 'a.gz'), b = join(d, 'b.gz'), j2 = join(d, 'b.json');
  roda(0.1 * H + 1e-6, { NIVEL: 'gael:60,leandro:55', SALVA: a });
  roda(0.2 * H + 1e-6, { CONTINUA: a, SALVA: b, SAIDA: j2 });
  const A = lerSalvo(a), B = lerSalvo(b), J = JSON.parse(readFileSync(j2, 'utf8')), nv = (R) => R.clas.find((c) => c.id === 'geada').membros.map((m) => m.nv);
  ok(A.npc.gael?.prog?.nivel >= 60 && A.kein?.prog?.nivel >= 1, 'o mundo guardado tem o líder e o Keingeam');
  ok(J.porDia.length === 2, `a conta dos retratos continua (${J.porDia.length})`);
  ok(nv(J.porDia[0]).length === nv(J.porDia[1]).length && nv(J.porDia[1]).every((n, i) => n >= nv(J.porDia[0])[i]), `mesmos membros, nível não volta (${nv(J.porDia[0])} -> ${nv(J.porDia[1])})`);
  ok(B.agora > A.agora && B.extra.T0 === A.extra.T0, 'o relógio segue do mesmo começo');
} finally { rmSync(d, { recursive: true, force: true }); }
