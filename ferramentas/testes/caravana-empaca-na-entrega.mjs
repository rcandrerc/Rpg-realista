// Caravana que empaca dirigindo do lado do mercador de entrega (robôs de cenário na cópia do mundo real, 2026-12-14: Renata a
// 10 m do Ônix, a vaga atrás da parede, empacou 4 vezes = 3 min parada antes de descarregar a pé). Agora na 1ª vez que empaca a
// menos de 25 m do mercador já desce e entrega.
// Uso: node ferramentas/testes/caravana-empaca-na-entrega.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, FERRAMENTAS_FAZENDA } from '../../shared/index.js';
import { guardar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
E.m.length = 0; E.fora = C.membros.filter((id) => id !== C.lider); E.nv = 1; E.cofre = 1e6; E.prox = Date.now() + 1e9;
const A0 = s.mercadoresPack().find((n) => n.id === 'm_metal');
const b = (E.bau = Array(CLA.bauCla).fill(null));
for (const [k, q] of Object.entries(FERRAMENTAS_FAZENDA.carrinho.custo)) guardar(b, { k, n: q });
guardar(b, { k: 'lenha', n: 400 }); guardar(b, { k: 'tecido', n: 20 }); guardar(b, { k: 'carvao', n: 20 }); guardar(b, { k: 'couro', n: 80 }); guardar(b, { k: 'carne', n: 20 });
L.x = A0.x + 3; L.z = A0.z + 6; L.prog.nivel = 60; L.morto = false; L.ia.av = null; L.prog.vigor = { v: 100, t: Date.now() };
E.carT = 0;
ok(s.caravanaClaNpc(C, E, L, s.amigosIa) === true && E.car, `caravana sai (${E.carNao || 'saiu'})`);
const K = E.car;
{ let n = 0; while (E.car && !(K.fase === 'ir' && L.veiculo === 'carrinho') && n < 20 * 60 * 20) { s.passo(1 / 20); n++; } }
ok(K.fase === 'ir' && L.veiculo === 'carrinho' && (L.prog.carrinho?.packs || []).length > 0, `dirigindo para a entrega com ${(L.prog.carrinho?.packs || []).length} packs`);
// leva o carrinho para 10 m do mercador de entrega e diz que empacou uma vez ali (a vaga atrás da parede)
const B = s.mercadoresPack().find((n) => n.id === K.B);
L.x = B.x + 10; L.z = B.z; L.y = s.terreno.altura(L.x, L.z); K.anda = { d: 10, t: s.tempo, n: 1, x: L.x, z: L.z };
s.caravanaClaNpc(C, E, L, s.amigosIa);
ok(K.fase === 'entregar' && L.veiculo !== 'carrinho' && L.prog.carrinho?.chao, `empacou a 10 m do ${B.nome.split(',')[0]}: desce e descarrega a pé (fase ${K.fase}, veículo ${L.veiculo || 'nenhum'})`);
{ let n = 0; while (E.car && n < 20 * 60 * 10) { s.passo(1 / 20); n++; if (n % 1200 === 0) s.caravanaClaNpc(C, E, L, s.amigosIa); } }
console.log('feitos', K.feitos, 'entregues', K.entregues, 'fase', K.fase, 'ok', K.ok);
ok(K.entregues === K.feitos && K.feitos > 0, `entregou tudo a pé (${K.entregues}/${K.feitos})`);
// longe do mercador (60 m) empacar uma vez não muda nada: segue dirigindo e tenta de novo
{
  const s2 = new Simulacao(MAPA_CLAREIRA); const p2 = s2.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p2.criando = false; p2.x = -900; p2.z = -900;
  s2.carregarClasNpc(null); for (const ctx of s2.amigosIa) ctx.amigaEntrar('P', false);
  const E2 = s2.clasNpc.geada, L2 = s2.liderNpc(C);
  E2.m.length = 0; E2.fora = C.membros.filter((id) => id !== C.lider); E2.nv = 1; E2.cofre = 1e6; E2.prox = Date.now() + 1e9;
  E2.bau = b.map((o) => (o ? { ...o } : null)); for (const [k, q] of Object.entries(FERRAMENTAS_FAZENDA.carrinho.custo)) guardar(E2.bau, { k, n: q });
  guardar(E2.bau, { k: 'lenha', n: 400 }); guardar(E2.bau, { k: 'couro', n: 80 }); guardar(E2.bau, { k: 'carne', n: 20 }); guardar(E2.bau, { k: 'tecido', n: 20 }); guardar(E2.bau, { k: 'carvao', n: 20 });
  L2.x = A0.x + 3; L2.z = A0.z + 6; L2.prog.nivel = 60; L2.morto = false; L2.ia.av = null; L2.prog.vigor = { v: 100, t: Date.now() };
  E2.carT = 0; s2.caravanaClaNpc(C, E2, L2, s2.amigosIa); const K2 = E2.car;
  { let n = 0; while (E2.car && !(K2.fase === 'ir' && L2.veiculo === 'carrinho') && n < 20 * 60 * 20) { s2.passo(1 / 20); n++; } }
  const B2 = s2.mercadoresPack().find((n) => n.id === K2.B);
  L2.x = B2.x + 60; L2.z = B2.z; L2.y = s2.terreno.altura(L2.x, L2.z); K2.anda = { d: 60, t: s2.tempo, n: 1, x: L2.x, z: L2.z };
  s2.caravanaClaNpc(C, E2, L2, s2.amigosIa);
  ok(K2.fase === 'ir' && L2.veiculo === 'carrinho', `empacou a 60 m: continua dirigindo (fase ${K2.fase})`);
}
