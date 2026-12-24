// Raid: boss que o lado atacou e não derrubou fica de fora por RAID_BOSS.perdeuDias dias (simulado do zero, 2026-12-23:
// a Geada escolhia o Dragão de Cinzas todo dia e perdia todo dia). No dia seguinte o lado vai no mais forte que sobrou.
// Uso: node ferramentas/testes/raid-boss-perdeu.mjs
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { RAID_BOSS, raidDoLado } from '../../shared/regra-bot.js';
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
