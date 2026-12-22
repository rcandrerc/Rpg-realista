// Bot no túnel da Fenda (simulado de 10 dias, 2026-12-22): bot indo plantar ou caçar do outro lado do morro da Fenda entrava
// no túnel da gruta (sem saída, só o selo), passava do selo, era tirado ("dungeon: saiu sozinho") e voltava, até 3.700 vezes
// por dia. Agora (simulacao.js moverJogador) bot sem corrida não passa da boca do túnel nem do selo: dá a volta no morro.
// Uso: node ferramentas/testes/bot-tunel-fenda.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { TUNEL, dentroDaCaverna } from '../../shared/caverna.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
console.warn = () => {};
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'x', undefined, { conta: 1 }); p.criando = false; p.x = -1500; p.z = -1500;
s.carregarClasNpc(null);
const ctx = s.amigosIa.find((x) => x.amiga && !x.amiga.morto) || s.amigosIa[0]; ctx.amigaEntrar?.('P', false);
const j = ctx.amiga; ctx.cabecaAmiga = function () {};
const motivos = [];
const t0 = Object.getPrototypeOf(s).teleRegAmiga;
Object.getPrototypeOf(s).teleRegAmiga = function (a, b, m) { motivos.push(m); return t0.call(this, a, b, m); };
for (const [sx, sz, tx, tz] of [[100, -40, 200, -45], [130, -30, 210, -60], [140, -28, 190, -45]]) {
  motivos.length = 0; Object.assign(j, { x: sx, z: sz, y: s.terreno.altura(sx, sz, 50), vy: 0, chao: true, montado: null, veiculo: null });
  j.ia.fase = 'teste'; let fundo = 0, chegou = false;
  for (let i = 0; i < 240 * 4 && !chegou; i++) {
    ctx.chegouMissaoAmiga(j, tx, tz, 0.25); s.passo(0.25);
    const c = dentroDaCaverna(TUNEL, j.x, j.z, j.y + 0.3); if (c) fundo = Math.max(fundo, c.s);
    chegou = Math.hypot(j.x - tx, j.z - tz) < 2;
  }
  ok(chegou, `(${sx},${sz}) -> (${tx},${tz}): chegou do outro lado do morro`);
  ok(fundo < 3, `(${sx},${sz}): não entrou no túnel (fundo ${fundo.toFixed(1)} m)`);
  ok(!motivos.some((m) => /^dungeon/.test(m)), `(${sx},${sz}): nenhum "dungeon: saiu sozinho"`);
}
