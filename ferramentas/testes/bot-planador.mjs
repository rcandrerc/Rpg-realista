// Bot usa o planador quando compensa (PLANADOR_BOT, shared/regra-bot.js; André 2026-12-26: "quero que os bots usem gliders
// quando acharem conveniente"). Na viagem: de um alto (ou pela corrente de vento) pula, abre as asas e chega antes do que
// sem planador. No time: o líder saiu planando do alto, o bot vai até onde ele pulou e plana atrás. Mesmas regras do
// jogador: golpe fecha e ele cai; com pack nas costas nunca. Os outros veem a asa (pl na foto).
// Uso: node ferramentas/testes/bot-planador.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, NPC_VIDA, PLANADOR } from '../../shared/index.js';
import { NPCS_NO_MUNDO } from '../../shared/dados.js'; NPCS_NO_MUNDO.aventureiros = null;
import { PLANADOR_BOT, planoVooBot, podePlanarBot, ensaioVoo } from '../../shared/regra-bot.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
console.warn = () => {};
const DT = 0.05;
function mundo(x, z) {
  const s = new Simulacao(MAPA_CLAREIRA); s.nivelTetoNpc = 99;
  const jog = s.adicionarJogador('andre', 'André', 'ruiva', {}); jog.criando = false; jog.ciente = true;
  for (const k of s.amigosIa) k.amigaEntrar('andre', false);
  const ctx = s.amigosIa.find((k) => k.AMIGA.id === 'maya'), b = ctx.amiga;
  b.prog.nivel = 60; jog.prog.nivel = 60; s.aplicarStatus(b); s.aplicarStatus(jog); b.vida = b.vidaMax; b.prog.totens = []; b.prog.ouro = 0; ctx.grindAcabouAmiga = () => false;
  s.inimigos.length = 0; s.cacas.length = 0; // só a viagem, sem luta
  Object.assign(b, { x, z, y: s.terreno.altura(x, z, 1000), chao: true, vy: 0 });
  NPC_VIDA.aventura.cacar = [9999, 9999];
  return { s, ctx, b, jog };
}
// leva o bot até (x, z) pela rotina de sempre (av 'ir'); devolve o tempo, os voos e o que aconteceu
function viaja(x0, z0, x, z, op = {}) {
  const M = mundo(x0, z0), { s, ctx, b } = M, R = ctx.rotinaAmiga();
  const c = { id: 'teste', nome: 'teste', x, z, r: 12 }, r = { t: 0, voos: 0, alto: 0, salto: 0, pousou: true, foto: 0, fotoFecha: null, dentro: 0 };
  if (op.pack) b.prog.pack = op.pack;
  let asas = false;
  for (let i = 0; i < 20 * 400; i++) {
    b.prog.dia = { h: (R.saiDe + 1) % 24, t: Date.now() }; b.prog.vigor && (b.vida = b.vidaMax);
    if (b.ia.av?.fase !== 'ir') b.ia.av = { fase: 'ir', c, coleta: null, ate: s.tempo + 9999 };
    const xa = b.x, za = b.z, ya = b.y; s.passo(DT); r.t += DT;
    r.salto = Math.max(r.salto, Math.hypot(b.x - xa, b.z - za));
    const chao = s.terreno.altura(b.x, b.z, b.y); if (b.y < chao - 0.05) r.dentro++;
    if (b.plano) {
      if (!asas) { r.voos++; r.de = { x: b.x, y: b.y, z: b.z }; }
      asas = true; r.alto = Math.max(r.alto, b.y - chao);
      if (s.foto().jogadores.find((o) => o.id === b.id).pl === 1) r.foto++;
      if (op.golpe && r.voos === 1 && !r.golpe && b.y - chao > 5) { r.golpe = { y: b.y }; s.ferir(b, 5, { tipo: 'lobo', id: 'x', x: b.x, z: b.z, nivel: 1, vida: 9 }); }
    } else if (asas) { asas = false; r.fotoFecha = s.foto().jogadores.find((o) => o.id === b.id).pl; r.fechouAlto = b.y - chao; if (op.golpe) r.golpe.yFechou = b.y; r.fim = { x: b.x, z: b.z }; }
    if (Math.hypot(b.x - x, b.z - z) < 14 && b.chao) { r.chegou = true; break; }
  }
  return Object.assign(r, M);
}
const rotas = [
  { nome: 'corrente de vento da Clareira', de: [-12, 36], para: [50, 96] },
  { nome: 'morro abaixo', de: [701, 257], para: [640, 120] },
];
for (const R of rotas) {
  const a = viaja(...R.de, ...R.para);
  PLANADOR_BOT.ligado = false; const semAsa = viaja(...R.de, ...R.para); PLANADOR_BOT.ligado = true;
  ok(a.chegou && a.voos >= 1, `${R.nome}: planou (${a.voos} voo, até ${a.alto.toFixed(1)} m do chão) e chegou`);
  ok(semAsa.chegou && semAsa.voos === 0 && a.t < semAsa.t, `${R.nome}: chegou antes do que sem planador (${a.t.toFixed(1)} s contra ${semAsa.t.toFixed(1)} s)`);
  ok(a.salto < PLANADOR.mergulho.vel * DT + 0.4 && a.dentro === 0, `${R.nome}: sem pulo de lugar (maior passo ${a.salto.toFixed(2)} m) nem dentro do chão`);
  ok(a.foto > 10 && a.fotoFecha === 0, `${R.nome}: a foto diz aos outros quando a asa abre e fecha`);
}
{
  const R = rotas[0], a = viaja(...R.de, ...R.para, { golpe: true });
  ok(a.golpe && a.golpe.y - a.golpe.yFechou < 1 && a.chegou, 'levou golpe no ar: a asa fecha, cai e segue a viagem');
}
{
  const { s, b } = mundo(...rotas[0].de), naDg = s.naDungeon;
  ok(podePlanarBot(s, b), 'de mãos livres, no campo, pode planar');
  b.prog.pack = { k: 'pack_teste' }; ok(!podePlanarBot(s, b), 'com pack nas costas não plana');
  b.prog.pack = null; s.naDungeon = () => true; ok(!podePlanarBot(s, b), 'na dungeon não plana'); s.naDungeon = naDg;
  ok(planoVooBot(s, b, [{ x: 50, z: 96 }]) === null, 'perto e reto pelo chão: não compensa, vai a cavalo');
  ok(ensaioVoo(() => 0, { x: 0, z: 0, y: 10, v: 5.4 }, { x: 0, z: 200 }) === null && ensaioVoo(() => 0, { x: 0, z: 0, y: 20, v: 5.4 }, { x: 0, z: 80 }) > 5, 'ensaio: longe demais não vai, perto chega');
  ok(ensaioVoo((x, z) => (z > 30 && z < 36 ? 30 : 0), { x: 0, z: 0, y: 20, v: 5.4 }, { x: 0, z: 80 }) === null, 'ensaio: muro no caminho não vai');
}
// no time: o jogador sobe na corrente e sai planando; o bot do lado vai atrás
{
  const c = PLANADOR.correntes[0], x0 = c.x - 3, z0 = c.z, { s, ctx, b, jog } = mundo(x0 - 4, z0);
  Object.assign(jog, { x: x0, z: z0, y: s.terreno.altura(x0, z0, 100), chao: true });
  ctx.amigaDono = 'andre'; ctx.entrarTimeAmiga(b, jog); ok(b.time && b.time === jog.time, 'o bot está no time');
  const p = { x: x0, y: jog.y, z: z0, ry: Math.PI / 2 };
  let voou = false, perto = Infinity, alto = 0, t = 0;
  const topo = s.terreno.altura(c.x, c.z, 0) + c.alto;
  for (; t < 40; t += DT) {
    const chao = s.terreno.altura(p.x, p.z, 1000);
    if (t > 2) {
      if (Math.hypot(p.x - c.x, p.z - c.z) < c.r - 0.3 && p.y < topo - 1) { p.y += 0.45; p.x += 0.02; } else if (p.y > chao + 0.05) { p.x += PLANADOR.vel * DT; p.y = Math.max(chao, p.y - PLANADOR.desce * DT); }
    }
    s.posicaoCliente('andre', { ...p, pl: t > 2 && p.y > chao + 0.05 ? 1 : 0 }); p.x = jog.x; p.y = jog.y; p.z = jog.z;
    s.passo(DT); b.vida = b.vidaMax;
    if (b.plano) { voou = true; alto = Math.max(alto, b.y - s.terreno.altura(b.x, b.z, b.y)); }
    if (t > 20) perto = Math.min(perto, Math.hypot(b.x - jog.x, b.z - jog.z));
  }
  ok(p.x - x0 > 60, `o jogador planou ${Math.round(p.x - x0)} m`);
  ok(voou && alto > 10, `o bot do time planou atrás (até ${alto.toFixed(1)} m do chão)`);
  ok(perto < 8 && b.chao, `e pousou junto (${perto.toFixed(1)} m dele)`);
}
