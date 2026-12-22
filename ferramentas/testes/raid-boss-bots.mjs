// Raid diária do boss de mundo (André 2026-12-22: "todos os bots de cada lado se reúnem para fazer o world boss";
// "isso vai entrar na diária... não quero esse bicho farmando boss o dia inteiro"). Das 20h às 22h de Brasília os bots
// de cada lado (Nv 28+, diária do boss por fazer, fora do time de jogador real) vão ao mesmo boss, esperam o grupo no
// ponto de encontro, atacam juntos, a diária conta e é recebida, e aquele lado não faz outra raid no dia.
// Uso: node ferramentas/testes/raid-boss-bots.mjs
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, BOSSES_MUNDO } from '../../shared/index.js';
import { RAID_BOSS, raidDoLado, querRaidBot } from '../../shared/regra-bot.js';
RAID_BOSS.ligado = true; // o CI desliga a raid nos outros testes (RAID_BOSS=desligada)
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
let agora = Date.UTC(2026, 11, 22, 22, 0); // 19:00 de Brasília
s.relogioMs = () => agora;
const correr = (seg, f) => { for (let t = 0; t < seg / 0.1; t++) { s.passo(0.1); agora += 100; if (f?.()) return true; } return false; };
s.adicionarJogador('andre', 'André', 'ruiva', {});
for (const x of s.amigosIa) x.amigaEntrar?.('andre', false);
correr(1.5); // os bosses nascem
ok(s.inimigos.some((e) => e.bm === 'brasaferro' && !e.morto), 'Brasaferro vivo');
const bots = s.amigosIa.map((x) => x.amiga).filter(Boolean);
const lado = (o) => s.racaDe(o) || 'chama';
// todo bot Nv 40 (um fica Nv 20 e não vai), vida cheia
const baixo = bots.find((o) => lado(o) === 'chama');
for (const o of bots) { o.prog.nivel = o === baixo ? 20 : 40; s.aplicarStatus(o); o.vida = o.vidaMax; }
ok(bots.filter((o) => lado(o) === 'chama').length >= 3 && bots.filter((o) => lado(o) === 'geada').length >= 2, `bots dos dois lados (${bots.length})`);
ok(!bots.some((o) => querRaidBot(s, o)), '19h: ninguém quer raid (fora da hora)');

agora = Date.UTC(2026, 11, 22, 23, 30); // 20:30 de Brasília
const quer = bots.filter((o) => querRaidBot(s, o));
ok(!quer.includes(baixo) && quer.length === bots.length - 1, `20h30: ${quer.length} bots querem a raid; o Nv 20 não`);
const Lc = raidDoLado(s, 'chama'), Lg = raidDoLado(s, 'geada');
ok(Lc.alvo && Lg.alvo, `alvos: Chama ${Lc.alvo?.nome} (Nv ${Lc.alvo?.nivel}), Geada ${Lg.alvo?.nome} (Nv ${Lg.alvo?.nivel})`);
ok(Lc.alvo.nivel <= 45 && Lg.alvo.nivel <= 45, 'boss até 5 níveis acima do mais fraco do grupo');
ok(Lc.alvo !== Lg.alvo, 'cada lado num boss diferente');
for (const L of [Lc, Lg]) { const A = L.alvo.arena; ok(Math.hypot(L.ponto.x - A.x, L.ponto.z - A.z) > A.r, `${L.alvo.nome}: ponto de encontro fora da arena`); }

// o grupo da Chama vai, espera e ataca; perto do ponto para não levar a tarde toda andando
const chama = quer.filter((o) => lado(o) === 'chama');
for (const o of chama) { const p = Lc.ponto; Object.assign(o, { x: p.x + 30 + Math.random() * 10, z: p.z + Math.random() * 10 }); o.y = s.terreno.altura(o.x, o.z); o.ia.av = null; o.ia.viagem = null; }
const geada = quer.filter((o) => lado(o) === 'geada');
for (const o of geada) { const p = Lg.ponto; Object.assign(o, { x: p.x + 30 + Math.random() * 10, z: p.z + Math.random() * 10 }); o.y = s.terreno.altura(o.x, o.z); o.ia.av = null; o.ia.viagem = null; }
const bc = Lc.alvo;
let viuEsperando = false;
correr(240, () => { if (!Lc.ataca && Lc.chegaram.size) viuEsperando = true; return Lc.ataca; });
ok(viuEsperando && Lc.ataca, `esperou o grupo no ponto e atacou (${Lc.chegaram.size} de ${Lc.membros.size} chegaram)`);
ok(chama.every((o) => o.ia.raid?.bm === bc.bm), 'todos da Chama no mesmo boss');
for (const o of [...chama, ...geada]) o.vidaMax = o.vida = 1e6; // o teste é a raid, não a força deles
const caiu = correr(900, () => bc.morto && (Lg.alvo?.morto || !Lg.alvo));
ok(caiu && bc.morto, `a Chama derrubou ${bc.nome}`);
correr(10);
const st = (o) => s.diariasDe(o);
const fez = chama.filter((o) => (st(o).n.boss || 0) >= 1);
ok(fez.length >= chama.length - 1, `diária do boss contou para ${fez.length} de ${chama.length}`);
ok(fez.every((o) => st(o).r.includes('boss')), 'e eles receberam a diária');
ok(raidDoLado(s, 'chama').feita && !chama.some((o) => o.ia.raid), 'raid do dia feita: ninguém da Chama segue na raid');
const outro = s.inimigos.find((e) => e.bm && !e.morto && !BOSSES_MUNDO[e.bm].dg && e !== Lg.alvo);
for (const o of chama) if (!fez.includes(o)) ok(!o.ia.raid, `${o.nome} não fez, mas o lado já fez a raid do dia: não puxa outro boss`);
ok(!!outro, 'sobra boss para o jogador');
ok(!baixo.ia.raid, 'o Nv 20 não foi');

// fora da hora a raid acaba (22h)
agora = Date.UTC(2026, 11, 23, 1, 5);
ok(!bots.some((o) => querRaidBot(s, o)), '22h: a raid acaba');
console.log('RAID_BOSS', JSON.stringify(RAID_BOSS));
