// Campos da Geada Nv 1 a 30 em volta do Juncal (André 2026-11-27): 12 campos com a mesma escada da Chama, em chão que
// já existe (nada de árvore, estrada, trilha, rio, veio nem totem dentro, 50 m+ um do outro); bot da Geada de nível
// baixo caça neles, bot da Chama nunca vai lá. Sem rede. Uso: node ferramentas/testes/campos-geada.mjs
import { Simulacao, MAPA_CLAREIRA, RIVAIS, AMIGOS_VIRTUAIS } from '../../shared/index.js';
import { CACA, TOTENS, RACAS } from '../../shared/dados.js';
import { gradeDoMundo } from '../../shared/relevo.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = CACA.filter((c) => c.raca === 'geada'), J = RACAS.geada.casa;
ok(G.length === 12, `12 campos da Geada (${G.length})`);
ok(JSON.stringify(G.map((c) => c.nivel).sort((a, b) => a - b)) === JSON.stringify([1, 3, 5, 5, 10, 10, 15, 15, 20, 25, 28, 30]), 'mesma escada de níveis da Chama (1 a 30)');
ok(G.every((c) => c.z > 300 && Math.hypot(c.x - J.x, c.z - J.z) < 300), 'todos no território da Geada, perto do Juncal (mapa novo: ao sul da Clareira)');
ok(G.every((c) => CACA.every((o) => o === c || Math.hypot(o.x - c.x, o.z - c.z) >= 50)), 'cada um a 50 m ou mais de qualquer outro campo');
const Gr = gradeDoMundo(); // (grade do mundo: o teste antigo de estrada dentro do campo lia ela; agora a trilha entra de propósito)
// (2026-11-30) estrada principal nunca passa dentro do campo; cada campo tem a SUA trilha fina (2,6 m, a mesma rotina da
// Chama, shared/mundo.js ramificar) que entra nele
import { ESTRADAS_MUNDO } from '../../shared/mundo.js';
const principais = ESTRADAS_MUNDO.filter((E) => !E.trilha).map((E) => E.curva);
ok(G.every((c) => principais.every((C) => C.every(([x, z]) => Math.hypot(x - c.x, z - c.z) > c.r + 2))), 'nenhuma estrada principal passa dentro');
ok(G.every((c) => { const T = ESTRADAS_MUNDO.find((E) => E.id === `t_${c.id}`); if (!T) return false; const f = T.curva[T.curva.length - 1]; return T.trilha && T.geada && T.larg === 2.6 && Math.hypot(f[0] - c.x, f[1] - c.z) < c.r; }), 'cada campo tem a sua trilha fina de 2,6 m entrando nele');
ok(ESTRADAS_MUNDO.filter((E) => E.geada).every((E) => E.curva.every(([x, z]) => G.every((c) => c.id === E.id.slice(2) || Math.hypot(x - c.x, z - c.z) > c.r + 1))), 'a trilha de um campo não passa dentro de outro');
ok(G.every((c) => MAPA_CLAREIRA.mata.every((t) => Math.hypot(t.x - c.x, t.z - c.z) > c.r + 1)), 'nenhuma árvore dentro');
ok(G.every((c) => TOTENS.lista.every((t) => Math.hypot(t.x - c.x, t.z - c.z) > 40) && (MAPA_CLAREIRA.veios || []).every((v) => Math.hypot(v.x - c.x, v.z - c.z) > c.r + 5)), 'longe de totem e de veio');
// bots: Geada Nv 6 escolhe campo da Geada; Chama Nv 6 nunca
const s = new Simulacao(MAPA_CLAREIRA); s.adicionarJogador('p', 'P', 'ruiva', { conta: 9 });
for (const x of s.amigosIa) x.amigaEntrar('p', false);
const geada = s.amigosIa.find((x) => RIVAIS.some((d) => d.id === x.AMIGA.id) && x.amiga);
const chama = s.amigosIa.find((x) => AMIGOS_VIRTUAIS.some((d) => d.id === x.AMIGA.id) && x.amiga && (x.AMIGA.raca || 'chama') === 'chama');
for (const g of [geada, chama]) { g.amiga.prog.nivel = 6; g.amiga.ia.licoes = null; }
geada.amiga.x = J.x; geada.amiga.z = J.z;
const escolhas = (g) => { const v = new Set(); for (let i = 0; i < 60; i++) { const c = g.campoAmiga(g.amiga); if (c) v.add(c); } return [...v]; };
const eg = escolhas(geada), ec = escolhas(chama);
ok(eg.length && eg.every((c) => c.raca === 'geada'), `Geada Nv 6 caça perto do Juncal (${eg.map((c) => c.id).join(', ')})`);
ok(ec.length && ec.every((c) => !c.raca), `Chama Nv 6 não vai aos campos da Geada (${ec.map((c) => c.id).join(', ')})`);
const cd = s.campoDoDrop(geada.amiga, 'couro');
ok(!cd || cd.raca === 'geada' || cd.nivel > 30, `material da ordem: Geada vai ao campo da Geada (${cd?.id})`);
// sem trilha: a rota do Juncal entra pela porta do campo (antes o ponto da rede mais perto era de outro ramo e dava a volta
// pela Estrada do Norte, quase 2 km); e bot Nv 40+ da Geada não desce para eles
{
  const { planejarRota } = await import('../../shared/rota.js');
  const longe = G.filter((c) => { const r = planejarRota(MAPA_CLAREIRA, J, c); return !(r.metros < Math.hypot(c.x - J.x, c.z - J.z) * 2.2 + 60); });
  ok(!longe.length, `rota do Juncal a cada campo (pela estrada e pela trilha dele) sem volta grande (${longe.map((c) => c.id).join(', ') || 'todos'})`);
  geada.amiga.prog.nivel = 45;
  const alto = escolhas(geada);
  ok(alto.every((c) => !c.raca), `Geada Nv 45 continua nos campos de sempre (${alto.map((c) => c.id).join(', ')})`);
}
