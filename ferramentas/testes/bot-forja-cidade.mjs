// A forja da cidade do clã vale para o bot (simulado de guerra 2026-12-26: recruta Nv 97 com selo, material e ouro para o Épico
// passava dias de Raro; ele só conhecia as bigornas das 2 vilas, a 850 m da cidade da Geada, e desistia em 2 min de caminhada).
// Uso: node ferramentas/testes/bot-forja-cidade.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { estacaoEvoluirBot, evoluirNaCidadeBot } from '../../shared/regra-bot.js';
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
// com ordem do líder (proteger, atacar, farmar): passa pela cidade com o que precisa, vai à forja, evolui e volta à ordem
s.basesDesenho[B.k].forja = forja;
Object.assign(g, { x: B.x, z: B.z });
let foi = 0; const peca = { l: 'cabeca', k: 'chapeu', r: 1, x: forja.x, z: forja.z };
const ctx = Object.assign(Object.create(gael), { lugarBauCla: () => ({ x: B.x, z: B.z }), materialEvoluirDoBauAmiga: () => false, evoluirQualAmiga: () => peca, evoluirSozinhoAmiga: () => ++foi >= 3 });
const passos = [1, 2, 3].map(() => evoluirNaCidadeBot(ctx, g, 0.1));
ok(passos.every(Boolean) && foi === 3 && !g.ia.evoCidade, 'na cidade com material: evolui na forja e volta para a ordem');
g.ia.evoCidadeT = 0; Object.assign(g, { x: B.x + 300, z: B.z });
ok(!evoluirNaCidadeBot(ctx, g, 0.1) && foi === 3, 'longe da cidade: segue na ordem, não larga para evoluir');
process.exit(falhas ? 1 : 0);
