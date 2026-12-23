// André 2026-12-02: ao morrer o jogador renascia fora da área segura do totem (cama longe, na área de combate; cama não é mais ponto de renascimento).
// Regra única: em TODOS os totens, jogador e bot renascem dentro da área segura (TOTENS.seguro), a cama não vale.
// Uso: node ferramentas/testes/renascer-area-segura.mjs
import { Simulacao, MAPA_CLAREIRA, HEROI, TOTENS, naAreaSegura } from '../../shared/index.js';
import './_tudo-aberto.mjs'; // mapa novo (2026-12-23): totens no gelo e na Ilha Leste só abrem com a história toda
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana');
j.prog.nivel = 300; // mapa novo (2026-12-23): o gelo abre até o Nv 300
// cama de um terreno longe do totem da Clareira (fora da área segura)
const L = { pecas: [{ k: 'cama', x: 60, z: 40, r: 0 }] };
s.loteDe = (c) => (c === j ? L : null);
ok(!naAreaSegura(60, 40), 'cama de teste fica fora da área segura');
for (const t of TOTENS.lista) {
  for (const dx of [8, 40]) {
    j.x = t.x + dx; j.z = t.z; j.vida = 1; j.morto = false;
    s.morrer(j);
    for (let i = 0; i < (HEROI.renascer + 0.5) / 0.05; i++) s.passo(0.05);
    ok(!j.morto && Math.hypot(j.x - t.x, j.z - t.z) < TOTENS.seguro && naAreaSegura(j.x, j.z), `${t.id}: caiu a ${dx} m, renasceu dentro da área segura (${Math.hypot(j.x - t.x, j.z - t.z).toFixed(1)} m)`);
  }
}
