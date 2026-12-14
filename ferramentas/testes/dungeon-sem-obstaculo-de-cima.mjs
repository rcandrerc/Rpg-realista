// Dentro da dungeon o mundo de cima não segura ninguém (André 2026-12-14: "o chão tá como se tivesse obstáculo
// invisível", recrutas presos). A dungeon é outro mundo debaixo da terra, mas o colidir do servidor e do app ainda
// empurrava herói e bot pela pedra, casa, árvore e beira do mapa LÁ DE CIMA (no Coração de Cristal o herói empacava no
// salão 6). Este teste põe um herói e um recruta da corrida em cada célula aberta das 6 dungeons e confere que o
// colidir não mexe neles. O app faz a mesma conta (godot-prototipo/andar.gd colidir).
// Uso: node ferramentas/testes/dungeon-sem-obstaculo-de-cima.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
console.warn = () => {};
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('J', 'Herói', undefined, { conta: 901 }); j.criando = false;
for (const D of DUNGEONS_GRADE) {
  let n = 0, mexeu = 0; const ex = [];
  for (let k = 0; k < D.nz; k += 2) for (let i = 0; i < D.nx; i += 2) {
    const x = D.x0 + i * D.passo, z = D.z0 + k * D.passo, c = noDungeon(D, x, z); if (!c || c.teto < 2) continue;
    // longe da parede (a parede é a grade, não o colidir)
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !noDungeon(D, x + a, z + b))) continue;
    n++;
    for (const bot of [false, true]) {
      const q = { id: 'q', tipo: 'jogador', bot, x, y: c.y, z, corrida: 'cr-teste' };
      s.colidir(q);
      if (Math.hypot(q.x - x, q.z - z) > 0.01) { mexeu++; if (ex.length < 3) ex.push(`${x.toFixed(1)},${z.toFixed(1)}->${q.x.toFixed(1)},${q.z.toFixed(1)}`); }
    }
  }
  ok(n > 200 && mexeu === 0, `${D.id}: nada lá de cima empurra herói ou bot em ${n} pontos da dungeon (empurrados ${mexeu}) ${ex.join(' ')}`);
}
