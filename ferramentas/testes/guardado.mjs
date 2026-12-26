// 25/12: na Oracle a pasta de modelos e a importação do Godot voltam do disco só quando a chave é a mesma do cache do GitHub,
// e dois builds ao mesmo tempo nunca pegam a mesma pasta (ferramentas/ci/guardado.sh).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve('ferramentas/ci/guardado.sh');
const casa = mkdtempSync(join(tmpdir(), 'guardado-'));
const obra = (n) => { const d = join(casa, n); mkdirSync(join(d, 'godot-prototipo', 'ui'), { recursive: true }); return d; };
const roda = (d, ...a) => { const env = join(d, 'env'); writeFileSync(env, ''); const r = spawnSync('bash', [script, ...a], { cwd: d, encoding: 'utf8', env: { ...process.env, GUARDADO: join(casa, 'cofre'), GITHUB_ENV: env, LIVRE_GB: livre } }); if (r.status) console.log(r.stderr); return readFileSync(env, 'utf8').trim(); };
let falhas = 0, livre = '10';
const ok = (certo, nome) => { console.log(`${certo ? 'ok' : 'FALHOU'}: ${nome}`); if (!certo) falhas++; };

const a = obra('a'), J = 'godot-prototipo';
mkdirSync(join(a, J, 'modelos')); mkdirSync(join(a, J, '.godot', 'imported'), { recursive: true });
writeFileSync(join(a, J, 'modelos', 'x.glb'), 'glb'); writeFileSync(join(a, J, '.godot', 'imported', 'x.ctex'), 'ctex'); writeFileSync(join(a, J, 'ui', 'capa com espaço.png.import'), 'imp');
roda(a, 'guardar', 'importacao', 'k1'); roda(a, 'guardar', 'modelos', 'm1');
const b = obra('b');
ok(roda(b, 'buscar', 'modelos', 'm2') === '' && !existsSync(join(b, J, 'modelos')), 'chave diferente: não usa a cópia do disco');
ok(roda(b, 'buscar', 'modelos', '') === '', 'sem chave: não usa');
ok(roda(b, 'buscar', 'modelos', 'm1') === 'GUARDADO_MODELOS=1' && existsSync(join(b, J, 'modelos', 'x.glb')), 'mesma chave: modelos do disco');
ok(roda(b, 'buscar', 'importacao', 'k1') === 'GUARDADO_IMPORTACAO=1' && existsSync(join(b, J, '.godot', 'imported', 'x.ctex')) && readFileSync(join(b, J, 'ui', 'capa com espaço.png.import'), 'utf8') === 'imp', 'mesma chave: importação e os .import do disco');
const c = obra('c');
ok(roda(c, 'buscar', 'modelos', 'm1') === '' && !existsSync(join(c, J, 'modelos')), 'outro build ao mesmo tempo baixa do GitHub, como antes');
roda(b, 'guardar', 'modelos', 'm3');
ok(roda(c, 'buscar', 'modelos', 'm3') === 'GUARDADO_MODELOS=1', 'devolvida com a chave nova');
livre = '2'; roda(c, 'guardar', 'modelos', 'm4');
ok(existsSync(join(c, J, 'modelos')) && !existsSync(join(casa, 'cofre', 'modelos')), 'disco quase cheio: não guarda nada');
rmSync(casa, { recursive: true, force: true });
process.exit(falhas ? 1 : 0);
