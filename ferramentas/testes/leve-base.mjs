// Jogo leve: sair e entrar na base do clã pelo portão (André 2026-11-26: "o personagem não está conseguindo sair da base...
// preso tentando sair pela cerca"). A rota usa a mesma linha que o app põe na rede do "Ir" (base_cla.gd _rede_rota):
// frente do Baú do Clã -> portão -> estrada da base. Nenhum trecho pode atravessar parede.
// Uso: node ferramentas/testes/leve-base.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.leve = true;
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' }); 
s.cla('A', { acao: 'base' }); // Nv 3+ não funda na zona segura (André 2026-12-24): evolui depois, só no teste
const B = s.baseDe(a); a.prog.cla.nv = B.nv = 3; s.refazerBases(); s.refazerChaoBases?.();
ok(B && B.nv >= 3 && s.chaoBases?.[B.k]?.estrada?.length > 0, `base Nv ${B?.nv} com paliçada e estrada`);
const D = s.basesDesenho[B.k], hc = D.centro / 2;
// a paliçada saiu do jogo (18/12, base.js) e desde 25/12 a rota lê as paredes que existem (shared/rota-cidade.js): nenhum trecho
// pode passar por dentro de uma parede de verdade, em vez de só não cruzar a linha da cerca antiga
const paredes = D.sol.filter((q) => !q.piso && q.y1 > s.terreno.altura(B.x, B.z + hc, 0) + 0.45);
ok(paredes.length > 0, `a base tem paredes de verdade (${paredes.length})`);
const cruzaCerca = (pts, de) => {
  let q = de;
  for (const p of pts) {
    const n = Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / 0.1);
    for (let i = 0; i <= n; i++) {
      const x = q.x + (p.x - q.x) * (i / (n || 1)), z = q.z + (p.z - q.z) * (i / (n || 1));
      if (paredes.some((w) => { const dx = x - w.x, dz = z - w.z; return Math.abs(dx * w.cos - dz * w.sen) < w.hw && Math.abs(dx * w.sen + dz * w.cos) < w.hd; })) return true;
    }
    q = p;
  }
  return false;
};
// lá dentro, perto do baú; destino longe, do lado de trás da base
a.x = D.frente.x - 3; a.z = D.frente.z + 1; s.eventos = [];
// atrás da base, em terra: a base pode cair perto do mar (2026-12-24: cidade longe das fazendas, PR #1816); o primeiro ponto
// em terra de 80 m para dentro, de 10 em 10. 60 m para o lado: a reta da estrada até lá não corta o quadrado da base
let longe = null;
for (let m = 80; m >= 20 && !a.leveRota; m -= 10) { longe = { x: B.x - 60, z: B.z - hc - m }; a.x = D.frente.x - 3; a.z = D.frente.z + 1; a.leveIrT = -9; s.eventos = []; s.leveIr('A', longe); }
const R = a.leveRota;
ok(R && R.pontos.length > 2, `saiu com rota (${R?.pontos.length} pontos)`);
ok(R && !cruzaCerca(R.pontos, a), 'a rota de saída não passa por dentro de parede');
// de fora para dentro: entra pelo portão
a.x = longe.x; a.z = longe.z; a.leveIrT = -9; s.tempo += 5;
s.leveIr('A', { x: D.frente.x - 3, z: D.frente.z + 1 });
ok(a.leveRota && !cruzaCerca(a.leveRota.pontos, a), 'a rota de entrada não passa por dentro de parede');
