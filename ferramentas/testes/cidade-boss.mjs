// Cidade nunca perto da arena de um boss de mundo (André 2026-12-24: "não existe nenhuma restrição para construir vila
// próximo do boss... tem uma vila... praticamente em cima do boss que eu acabei de matar... não pode"). Vão de 50 m
// (CLA.base.boss) entre a borda da arena e a terra da cidade no tamanho máximo (CIDADE.raio da Capital). Vale para fundar e
// mudar (motivoBase: jogador e líder bot) e a cidade que já estava perto muda sozinha uma vez (tirarDoBoss).
// Uso: node ferramentas/testes/cidade-boss.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { motivoBase, bossPerto, acharLugarBase } from '../../shared/base.js';
import { ARENAS_BOSS } from '../../shared/mundo.js';
import { CIDADE, CLA } from '../../shared/dados.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const rMax = Math.max(...CIDADE.raio);
ok(CLA.base.boss === 50 && rMax === 45, `vão de ${CLA.base.boss} m da arena até a terra da Capital (${rMax} m)`);
for (const A of ARENAS_BOSS.filter((a) => !a.vazia)) {
  const min = A.r + CLA.base.boss + rMax;
  ok(/boss/.test(bossPerto(A.x + 20, A.z)), `${A.id}: cidade a 20 m da arena não pode ("${bossPerto(A.x + 20, A.z)}")`);
  ok(/boss/.test(bossPerto(A.x, A.z + min - 1)), `${A.id}: a ${min - 1} m do centro ainda é perto`);
  ok(!bossPerto(A.x, A.z + min + 1), `${A.id}: a ${min + 1} m o boss não atrapalha`);
}
{ const A = ARENAS_BOSS[0], m = motivoBase(A.x + 20, A.z, null, []); ok(/boss/.test(m), `fundar/mudar (motivoBase) recusa pelo boss ("${m}")`); }
const V = ARENAS_BOSS.find((a) => a.vazia);
ok(!V || !bossPerto(V.x, V.z), 'arena vazia (sem boss) não conta');

// a cidade que já estava em cima do boss muda inteira, uma vez, para longe dele (jogador e bot do mesmo jeito)
const s = new Simulacao(MAPA_CLAREIRA);
const A = ARENAS_BOSS.find((a) => a.id === 'brasaferro');
s.basesCla = {
  nperto: { k: 'nperto', x: A.x + 40, z: A.z, raca: 'chama', n: 'Perto', dono: '', nv: 2, taxa: Date.now(), c: Date.now(), donos: {} },
  jperto: { k: 'jperto', x: A.x - 40, z: A.z, raca: 'chama', n: 'Jogador', dono: 'conta1', nv: 2, taxa: Date.now(), c: Date.now(), donos: {} },
};
for (const B of Object.values(s.basesCla)) {
  ok(!!bossPerto(B.x, B.z), `${B.n}: antes está a ${Math.round(Math.hypot(B.x - A.x, B.z - A.z))} m do boss`);
  const mudou = s.tirarDoBoss(B);
  ok(mudou && !bossPerto(B.x, B.z), `${B.n}: saiu de perto do boss (agora ${B.x},${B.z})`);
  ok(!s.tirarDoBoss(B), `${B.n}: uma vez por cidade a cada início`);
}
ok(!!acharLugarBase(A.x, A.z, 'chama', [], 1500), 'em volta do boss ainda acha lugar (longe dele)');
