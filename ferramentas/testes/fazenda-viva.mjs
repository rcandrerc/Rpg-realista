// Fazendas públicas com cara de fértil (André 2026-12-26: "deveria ser a área mais rica, bonita e fértil"): as duas
// chegam ao app, o chão as pinta e as faixas de terra arada são as mesmas no chão (terreno_mundo.gdshader) e no mato
// (mato.gd terra_arada), senão nasce capim em cima da terra ou sobra faixa pelada na grama.
import fs from 'node:fs';
import { FAZENDAS_PLANTIO } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const le = (f) => fs.readFileSync(new URL('../../godot-prototipo/' + f, import.meta.url), 'utf8');
const app = JSON.parse(le('dados/habilidades.json')).fazendas;
ok(JSON.stringify(app) === JSON.stringify(FAZENDAS_PLANTIO), 'habilidades.json tem as fazendas de shared/dados.js');
const sh = le('terreno_mundo.gdshader'), mt = le('mato.gd'), so = (s) => s.replace(/\s/g, '');
const a = sh.match(/float faixa = (.+);/)?.[1], b = mt.match(/func terra_arada[^\n]*\n\treturn (.+)/)?.[1];
ok(a && b && so(a).replaceAll('mundo.', '') === so(b), 'a terra arada é a mesma no chão e no mato');
const vagas = (sh.match(/^uniform vec3 fazenda_\w/gm) || []).length;
ok(vagas >= FAZENDAS_PLANTIO.length, `o chão tem lugar para todas as fazendas (${vagas})`);
