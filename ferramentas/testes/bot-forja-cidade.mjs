// A forja da cidade do clã vale para o bot (simulado de guerra 2026-12-26: recruta Nv 97 com selo, material e ouro para o Épico
// passava dias de Raro; ele só conhecia as bigornas das 2 vilas, a 850 m da cidade da Geada, e desistia em 2 min de caminhada).
// Uso: node ferramentas/testes/bot-forja-cidade.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { estacaoEvoluirBot } from '../../shared/regra-bot.js';
let falhas = 0;
const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'ok' : 'FALHOU', m); };
const s = new Simulacao(MAPA_CLAREIRA), B = { k: 'ngeada', x: 900, z: 750, raca: 'geada' };
s.basesCla ||= {}; s.basesDesenho ||= {}; s.basesCla.ngeada = B;
const forja = { x: B.x + 10, z: B.z + 4, fx: B.x + 12, fz: B.z + 4, bx: B.x + 14, bz: B.z + 4 };
s.basesDesenho[B.k] = { forja };
const gael = s.amigosIa.find((o) => o.AMIGA.id === 'gael'), dario = s.amigosIa.find((o) => o.AMIGA.id === 'dario');
const noLugar = (ctx, x, z) => { ctx.amigaEntrar('x', false); const j = ctx.amiga; Object.assign(j, { x, z }); return j; };
const g = noLugar(gael, B.x, B.z), d = noLugar(dario, B.x, B.z);
const E = estacaoEvoluirBot(gael, g, 'bigorna'), Q = estacaoEvoluirBot(gael, g, 'bancada');
ok(E?.x === forja.x && E?.z === forja.z, 'bigorna: a da cidade do clã dele, não a da vila longe');
ok(Q?.x === forja.bx && Q?.z === forja.bz, 'bancada: a da cidade do clã dele');
Object.assign(g, { x: forja.x + 1, z: forja.z });
ok(s.forjaBasePerto(g)?.k === 'bigorna', 'ao lado dela, a evolução vale (mesma conta do jogador)');
Object.assign(d, { x: forja.x + 1, z: forja.z });
ok(!s.forjaBasePerto(d), 'bot de outro clã não usa a forja dele');
delete s.basesDesenho[B.k].forja;
ok(estacaoEvoluirBot(gael, g, 'bigorna'), 'cidade sem forja: segue valendo a bigorna da vila');
process.exit(falhas ? 1 : 0);
