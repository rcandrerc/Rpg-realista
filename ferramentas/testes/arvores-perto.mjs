// Árvores plantadas só perto (André 2026-12-23: "quero tirar o limite mas sem afetar performance"): com 60 mil árvores no
// mundo, o herói anda pelo mapa e o app (simulado aqui) recebe as de até VISAO.veio m e solta as de mais de
// VISAO.plantaSai m ([id, 0]); a que é cortada perto some ([id]). Confere:
// (1) toda árvore a menos de veio m está no app (depois da primeira olhada) e nenhuma a mais de plantaSai m;
// (2) o app nunca guarda mais que as de perto (o máximo fica longe do total do mundo);
// (3) a cortada perto some do app; a que volta para perto vem de novo;
// (4) o tempo do servidor por jogador não cresce com o total: 12 mil x 60 mil árvores.
// Uso: node ferramentas/testes/arvores-perto.mjs
import { Simulacao, MAPA_CLAREIRA, ARVORES_PLANTIO } from '../../shared/index.js';
import { Visao, VISAO } from '../../server/visao.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const s = new Simulacao(MAPA_CLAREIRA);
for (const e of s.inimigos) { e.x += 1e5; e.z += 1e5; }
const h = s.adicionarJogador('H', 'Herói'); h.ciente = true;
const warn = console.warn; console.warn = () => {};
const plantar = (n, x0, x1, z0, z1, pref) => {
  for (let i = 0; i < n; i++) {
    const P = { id: pref + i, s: 'carvalho', x: Math.round((x0 + rnd() * (x1 - x0)) * 100) / 100, z: Math.round((z0 + rnd() * (z1 - z0)) * 100) / 100, ry: 0, sc: 1, dono: 't', nome: 'T', quando: s.agoraMs() - ARVORES_PLANTIO.carvalho.h * 3600e3 };
    s.botarPlantada(P);
  }
};
plantar(12000, -1500, 1500, -1500, 1500, 'a');
// 24/12: mediana dos 400 passos e o melhor de 3 voltas (antes: média de uma volta só). No CI, com 4 testes juntos na mesma
// máquina, uma pausa da fila ou do lixo de memória caía numa das duas medidas e dava "cresce" (370 x 798 µs) sem nada mudar
const medir = (rotulo) => {
  let melhor = Infinity;
  for (let volta = 0; volta < 3; volta++) {
    const v = new Visao((id) => s.coletaveis.get(id));
    const us = [];
    for (let t = 0; t < 400; t++) {
      h.x = -1200 + t * 6; h.z = -800 + t * 4;
      const ctx = v.preparar(s.foto(), []);
      const t0 = process.hrtime.bigint();
      v.paraJogador(ctx, 'H');
      us.push(Number(process.hrtime.bigint() - t0) / 1000);
    }
    us.sort((a, b) => a - b);
    melhor = Math.min(melhor, us[us.length >> 1]);
  }
  return melhor;
};
const t12 = medir('12 mil');
plantar(48000, -1500, 1500, -1500, 1500, 'b');
ok(s.plantadas.size === 60000, `60 mil árvores no mundo (${s.plantadas.size})`);
const t60 = medir('60 mil');
console.log(`  servidor por jogador e foto: 12 mil ${t12.toFixed(1)} µs, 60 mil ${t60.toFixed(1)} µs`);

// o herói anda; o app aplica o que chega
const v = new Visao((id) => s.coletaveis.get(id));
const app = new Map();
let maxApp = 0, faltou = 0, sobrou = 0, olhadas = 0;
const lista = [...s.plantadas.values()];
const aplicar = () => {
  const f = JSON.parse(v.paraJogador(v.preparar(s.foto(), []), 'H')).foto.plantadas;
  for (const x of f) {
    if (x.length >= 7) app.set(x[0], { x: x[2], z: x[3] });
    else app.delete(x[0]); // [id] cortada ou [id, 0] longe
  }
  maxApp = Math.max(maxApp, app.size);
};
for (let t = 0; t < 1200; t++) {
  const a = t * 0.004; h.x = Math.cos(a) * 900 + Math.sin(t * 0.03) * 40; h.z = Math.sin(a) * 700;
  aplicar();
  if (v.plantasOlhou.get('H') === v.passos) { // logo depois de uma olhada: confere tudo
    olhadas++;
    for (const P of lista) {
      const d = Math.hypot(P.x - h.x, P.z - h.z);
      if (d <= VISAO.veio - 1 && !app.has(P.id)) faltou++;
    }
    for (const [, p] of app) if (Math.hypot(p.x - h.x, p.z - h.z) > VISAO.plantaSai + 1) sobrou++;
  }
}
ok(olhadas > 50 && faltou === 0, `toda árvore a menos de ${VISAO.veio} m está no app (${olhadas} conferências, faltou ${faltou})`);
ok(sobrou === 0, `nenhuma a mais de ${VISAO.plantaSai} m fica no app (sobrou ${sobrou})`);
ok(maxApp < 3000, `o app guarda no máximo ${maxApp} das 60 mil (só as de perto)`);

// cortada perto: some; quem sai e volta recebe de novo
const perto = [...app.keys()][0];
s.tirarPlantada(perto);
for (let i = 0; i < 25; i++) aplicar();
ok(!app.has(perto), 'a cortada perto some do app');
const x0 = h.x, z0 = h.z, alguma = [...app].find(([, p]) => Math.hypot(p.x - h.x, p.z - h.z) < 100)?.[0];
h.x += 2000; for (let i = 0; i < 25; i++) aplicar();
ok(app.size === 0, `longe de tudo: o app soltou todas (${app.size})`);
h.x = x0; h.z = z0; for (let i = 0; i < 25; i++) aplicar();
ok(alguma && app.has(alguma), 'de volta: as de perto vêm de novo');
// posição estranha (sem número, infinita, 1e200): não trava e não manda nada novo
for (const [x, z] of [[NaN, 0], [Infinity, 0], [0, -Infinity], [1e200, 5], [-1e200, -1e200]]) {
  h.x = x; h.z = z;
  const t0 = Date.now();
  for (let i = 0; i < 12; i++) aplicar();
  ok(Date.now() - t0 < 2000 && ![...app.values()].some((p) => !Number.isFinite(p.x)), `posição ${x},${z}: não trava`);
}
console.warn = warn;
ok(t60 < Math.max(t12 * 2, t12 + 30), `servidor não cresce com o total (12 mil ${t12.toFixed(1)} µs x 60 mil ${t60.toFixed(1)} µs por jogador e foto)`);
