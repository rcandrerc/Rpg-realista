// A escolha dos testes do app no motor pelo que mudou (ferramentas/ci/testes-godot.mjs --mudou, André 26/12: "só testar o que
// vai ser mudado e depois testar no fundo o resto") e a lista deles: todo teste existe e está nos paths do scripts-godot.yml.
// Uso: node ferramentas/testes/testes-godot-mudou.mjs
import { existsSync, readFileSync } from 'node:fs';
import { TESTES, dosMudados } from '../ci/testes-godot.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const raiz = new URL('../../', import.meta.url), yml = readFileSync(new URL('.github/workflows/scripts-godot.yml', raiz), 'utf8');
const faltam = TESTES.filter((t) => !existsSync(new URL('ferramentas/' + t.gd, raiz)));
ok(!faltam.length, `todo teste da lista existe (${TESTES.length}) ${faltam.map((t) => t.gd)}`);
const caminhos = yml.match(/paths: \[.*\]/g), cobre = (l, f) => l.includes(`'${f}'`) || l.includes(`'${f.replace(/[^/]+$/, '')}**'`) || l.includes(`'${f.replace(/[^/]+$/, '')}*.gd'`), fora = TESTES.filter((t) => !caminhos.every((l) => cobre(l, 'ferramentas/' + t.gd)));
ok(caminhos.length === 2 && !fora.length, `todo teste da lista está nos paths do scripts-godot.yml ${fora.map((t) => t.gd)}`);
const nomes = (...f) => dosMudados(f).map((t) => t.gd.split('/').pop().replace('.gd', ''));
ok(nomes('godot-prototipo/mundo_terreno.gd').includes('chao_perto'), 'o chão mudou: roda o teste do chão de perto');
ok(nomes('godot-prototipo/armadura.gd').includes('casca_conta') && !nomes('godot-prototipo/armadura.gd').includes('chao_perto'), 'a armadura mudou: roda o da casca, não o do chão');
ok(nomes('godot-prototipo/malhas.gd').includes('casca_conta'), 'arquivo que o teste usa por dentro de outro também conta');
ok(nomes('godot-prototipo/dados/mundo.json').includes('mata_perto'), 'dado do mundo mudou: roda quem lê o mundo');
ok(nomes('ferramentas/testes/planador.gd').join() === 'planador', 'o próprio teste mudou: roda ele');
ok(!nomes('README.md').length, 'nada do app mudou: nenhum');
ok(nomes('ferramentas/ci/testes-godot.mjs').length === TESTES.length, 'mudou quem escolhe: todos');
