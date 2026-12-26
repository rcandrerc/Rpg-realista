// Raid: boss que o lado atacou e não derrubou fica de fora por RAID_BOSS.perdeuDias dias (simulado do zero, 2026-12-23:
// a Geada escolhia o Dragão de Cinzas todo dia e perdia todo dia). No dia seguinte o lado vai no mais forte que sobrou.
// Uso: node ferramentas/testes/raid-boss-perdeu.mjs
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { RAID_BOSS, raidDoLado, passoRaidBot, querRaidBot } from '../../shared/regra-bot.js';
RAID_BOSS.ligado = true;
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
let agora = Date.UTC(2026, 11, 22, 23, 30); // 20:30 de Brasília
s.relogioMs = () => agora;
const correr = (seg) => { for (let t = 0; t < seg / 0.1; t++) { s.passo(0.1); agora += 100; } };
s.adicionarJogador('andre', 'André', 'ruiva', {});
for (const x of s.amigosIa) x.amigaEntrar?.('andre', false);
correr(1.5);
const bots = s.amigosIa.map((x) => x.amiga).filter(Boolean);
for (const o of bots) { o.prog.nivel = 100; s.aplicarStatus(o); o.vida = o.vidaMax; }
s.raidBoss = null;
const L1 = raidDoLado(s, 'geada'), forte = L1.alvo;
ok(forte?.bm, `dia 1: a Geada escolhe ${forte?.nome} (Nv ${forte?.nivel})`);
L1.ataca = true; // atacou e o boss não caiu até o fim da janela
agora += 24 * 3600e3; s.tempo += RAID_BOSS.pensa + 1;
const L2 = raidDoLado(s, 'geada');
ok(s.raidPerdeu?.geada?.[forte.bm], 'a derrota ficou anotada');
ok(L2.alvo && L2.alvo.bm !== forte.bm, `dia 2: vai em outro boss (${L2.alvo?.nome}, Nv ${L2.alvo?.nivel})`);
agora += RAID_BOSS.perdeuDias * 24 * 3600e3; s.tempo += RAID_BOSS.pensa + 1;
const L3 = raidDoLado(s, 'geada');
ok(L3.alvo?.bm === forte.bm, `depois de ${RAID_BOSS.perdeuDias} dias volta a tentar o ${forte.nome}`);
// quem cai RAID_BOSS.quedas vezes no ataque larga a raid de hoje (simulado de 2026-12-26: 3 líderes caíam ~28 vezes cada um das
// 20h às 22h); os outros seguem, e no dia seguinte ele volta
const x = s.amigosIa.find((c) => c.amiga && s.racaDe(c.amiga) === 'geada' && querRaidBot(s, c.amiga)), j = x.amiga;
const cair = () => { j.mortesSeg = { n: 1, t: (s.tempo += 1) }; };
L3.ataca = false; passoRaidBot(x, j, 0.1); cair(); passoRaidBot(x, j, 0.1);
ok(!L3.quedas?.[j.id], 'cair a caminho, antes do ataque, não conta');
L3.ataca = true;
for (let n = 1; n < RAID_BOSS.quedas; n++) { cair(); L3.t = Infinity; passoRaidBot(x, j, 0.1); }
ok(querRaidBot(s, j), `com ${RAID_BOSS.quedas - 1} quedas ainda volta ao boss`);
cair(); ok(passoRaidBot(x, j, 0.1) === false && !querRaidBot(s, j), `na ${RAID_BOSS.quedas}ª queda larga a raid de hoje`);
ok(s.amigosIa.some((c) => c.amiga && c.amiga !== j && s.racaDe(c.amiga) === 'geada' && querRaidBot(s, c.amiga)), 'os outros do lado seguem na raid');
agora += 24 * 3600e3; ok(querRaidBot(s, j), 'no dia seguinte ele volta para a raid');
