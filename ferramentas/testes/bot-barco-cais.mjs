// Bot de barquinho com o cais em T no caminho (simulado de guerra 26/12: bots parados até 3 h no canto entre a barra e um
// dente do cais de Vael, indo do mar para casa). De qualquer ponto em volta do cais ele tem de chegar ao outro lado.
// Uso: node ferramentas/testes/bot-barco-cais.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { fundoAgua } from '../../shared/transporte.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), ctx = s.amigosIa.find((c) => c.irDireto), DT = 0.1;
for (const B of MAPA_CLAREIRA.cais.filter((c) => c.parte === 'barra')) {
  const C = MAPA_CLAREIRA.cais.find((c) => c.id === B.de), dx = Math.sin(C.ry), dz = Math.cos(C.ry);
  const P = (u, v) => ({ x: C.x + dx * u + dz * v, z: C.z + dz * u - dx * v });
  // de cada ponto do mar (entre os dentes, na frente deles) até a terra atrás do cais, e do lado da praia até o mar
  const casos = [];
  for (const v of [-49, -40, -36, -23, -10, 4, 17, 29, 42, 49]) { casos.push([P(16, v), P(-300, -120)], [P(40, v), P(-300, 90)], [P(18, v), P(-240, -400)], [P(18, v), P(-240, 400)]); }
  for (const v of [-30, 30]) casos.push([P(5, v), P(150, 0)]);
  let foi = 0, n = 0; const ruim = [];
  for (const [de, alvo] of casos) {
    if (fundoAgua(de.x, de.z) < 1) continue;
    n++;
    const j = { id: 't', x: de.x, z: de.z, y: 0, vy: 0, chao: true, veiculo: 'barquinho', ia: {}, bot: true };
    const u0 = (j.x - C.x) * dx + (j.z - C.z) * dz > 11.5; let passou = false;
    for (let t = 0; t < 120 && !passou; t += DT) {
      ctx.irDireto(j, alvo.x, alvo.z, true); j.y = -0.08;
      s.moverJogador(j, j.entrada.mx * 5 * DT, j.entrada.mz * 5 * DT);
      const u = (j.x - C.x) * dx + (j.z - C.z) * dz; passou = (u0 ? u < 8 : u > 22) || fundoAgua(j.x + j.entrada.mx * 3, j.z + j.entrada.mz * 3) < 0.35; // passou, ou chegou na margem (ali ele desce e vai a pé)
    }
    if (passou) foi++; else ruim.push(`${de.x.toFixed(0)},${de.z.toFixed(0)} parou em ${j.x.toFixed(0)},${j.z.toFixed(0)}`);
  }
  ok(n > 0 && foi === n, `${C.id}: contorna o cais de barquinho (${foi} de ${n}) ${ruim.join(' | ')}`);
}
