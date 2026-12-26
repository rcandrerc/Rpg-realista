// Bot que sobe a encosta agarrado e chega onde queria: fica em pé e segue a vida (simulado de guerra 26/12: bots horas parados,
// pendurados na encosta do totem Pé da Serra, a 3 m da pedra, sem conseguir usar o totem).
// Uso: node ferramentas/testes/bot-encosta-totem.mjs
import { Simulacao, MAPA_CLAREIRA, TOTENS } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), T = TOTENS.lista.find((t) => t.id === 'pouso_serra'), DT = 0.1;
const bot = (x, z, y, bot = true) => ({ ...s.novoCorpo({ id: 't', x, z }), y, bot, ry: 0, entrada: { mx: 0, mz: 0, correr: false }, prog: { mochila: [] } });
for (const [x, z] of [[522.6, 297.7], [522.9, 301.7], [523.1, 297.9]]) {
  const h = s.terreno.altura(x, z), j = bot(x, z, h - 0.2); j.ry = Math.atan2(T.x - x, T.z - z); s.agarrar(j);
  let t = 0; for (; t < 5 && j.esc; t += DT) s.passoEscalada(j, DT);
  ok(!j.esc && j.chao && Math.hypot(j.x - T.x, j.z - T.z) < TOTENS.usar, `encosta ${x},${z}: ficou em pé em ${t.toFixed(1)} s, ainda ao alcance do totem`);
}
{ // o jogador continua pendurado o tempo que quiser
  const j = bot(522.6, 297.7, s.terreno.altura(522.6, 297.7) - 0.2, false); s.agarrar(j);
  for (let t = 0; t < 10; t += DT) s.passoEscalada(j, DT);
  ok(!!j.esc, 'jogador agarrado continua agarrado');
}
