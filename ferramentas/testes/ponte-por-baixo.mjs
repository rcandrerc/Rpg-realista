// Ponte alta não é parede embaixo (simulado de 2026-12-26: a Renata ficou 10 min presa no leito do Rio da Aurora, com o tablado
// 10 m acima dela; o bloco da ponte ia até o chão). Quem anda no leito passa por baixo; quem anda na ponte segue em cima dela.
// Uso: node ferramentas/testes/ponte-por-baixo.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { PONTES_MUNDO } from '../../shared/mundo.js';
import { chaoDoRelevo } from '../../shared/relevo.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.inimigos = [];
const j = s.adicionarJogador('t', 'Teste', 'ruiva', {}); j.criando = false; j.prog.nivel = 300; j.vida = j.vidaMax = 1e9;
const anda = (x, z, y, dx, dz, seg) => { Object.assign(j, { x, z, y, vy: 0, chao: true, montado: null }); for (let i = 0; i < seg / 0.05; i++) { j.vida = j.vidaMax; j.entrada = { mx: dx, mz: dz, correr: false }; s.passo(0.05); } };
let altas = 0;
for (const P of PONTES_MUNDO) {
  const sen = Math.sin(P.ry), cos = Math.cos(P.ry), y = s.terreno.altura(P.x, P.z), vao = y - chaoDoRelevo(P.x, P.z);
  ok(Math.abs(y - (P.ya + P.yb) / 2) < 0.4, `${P.id}: sem dizer a altura, o chão do meio é o tablado (${y.toFixed(1)})`);
  anda(P.x - sen * P.d * 0.3, P.z - cos * P.d * 0.3, s.terreno.altura(P.x - sen * P.d * 0.3, P.z - cos * P.d * 0.3), sen, cos, 2); // ao longo da ponte
  ok(j.y > chaoDoRelevo(j.x, j.z) + Math.min(1, vao / 2) && Math.abs(j.y - s.terreno.altura(j.x, j.z)) < 0.3, `${P.id}: quem anda na ponte segue em cima dela`);
  if (vao < 5) continue; altas++;
  const lado = (k) => ({ x: P.x + cos * k, z: P.z - sen * k }), a = lado(-(P.w / 2 + 1.5));
  anda(a.x, a.z, chaoDoRelevo(a.x, a.z), cos, -sen, 6); // atravessa por baixo, de um lado ao outro
  const andou = (j.x - a.x) * cos - (j.z - a.z) * sen;
  ok(andou > P.w + 2 && j.y < y - 2, `${P.id}: passa por baixo do tablado (vão de ${vao.toFixed(1)} m, andou ${andou.toFixed(1)} m)`);
}
ok(altas >= 2, `${altas} pontes altas conferidas`);
process.exit(process.exitCode || 0);
