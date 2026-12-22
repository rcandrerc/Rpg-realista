// O app lê as chaves das missões de godot-prototipo/dados/habilidades.json (historia.liga*), gerado por
// client/exportar-godot/mundo.mjs. André 2026-12-07: o #1330 ligou Diárias e Guilda no servidor, mas o json não foi
// gerado de novo e o ícone Missões continuou sumido no app. Este teste pega o json velho. Uso: node ferramentas/testes/app-missoes-liga.mjs
import fs from 'node:fs';
import { MISSOES_LIGA } from '../../shared/dados.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const H = JSON.parse(fs.readFileSync(new URL('../../godot-prototipo/dados/habilidades.json', import.meta.url), 'utf8')).historia;
for (const [k, app] of [['diarias', 'ligaDiarias'], ['guilda', 'ligaGuilda'], ['aldo', 'ligaAldo']])
  ok(H[app] === MISSOES_LIGA[k], `app ${app} = servidor ${k} (${H[app]} x ${MISSOES_LIGA[k]}); senão rode node client/exportar-godot/mundo.mjs`);
// a história foi apagada (André 2026-12-22): o app recebe só a tabela do que abre por nível (nevoa.gd), sem missões
ok(!('liga' in H) && !('missoes' in H) && !('capitulos' in H) && !('cenas' in H) && !('chefes' in H) && Array.isArray(H.abre), 'sem a história no json do app');
