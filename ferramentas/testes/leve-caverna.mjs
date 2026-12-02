// Jogo leve: dentro de uma caverna o leve sabe (cv) e desenha o túnel de painel-tuneis.json (2026-12-02)
// Uso: node ferramentas/testes/leve-caverna.mjs
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { TUNEL, TUNEIS } from '../../shared/caverna.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.leve = true;
const fora = s.fotoLeve(a); ok(!fora.cv, 'no mundo: sem cv');
const am = TUNEL.amostras[20]; a.x = am.x; a.z = am.z; a.y = am.y;
ok(s.fotoLeve(a).cv === TUNEL.id, 'no túnel da Caverna da Montanha: cv = ' + TUNEL.id);
a.y = am.y + 40; ok(!s.fotoLeve(a).cv, 'em cima da montanha (mesmo x, z): sem cv');
const J = JSON.parse(fs.readFileSync(new URL('../../client/public/painel-tuneis.json', import.meta.url)));
ok(TUNEIS.every((C) => J[C.id]?.length === C.amostras.length), 'painel-tuneis.json tem todas as cavernas (rode ferramentas/painel/tuneis-celulas.mjs)');
