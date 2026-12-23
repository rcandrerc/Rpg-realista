// Líder bot que cai no meio da caravana (André 2026-12-23: o Varek ia de carrinho vazio até o Posto do Oeste, caía, levantava
// no totem em 3,5 s e voltava para o mesmo carrinho; o passo dos clãs roda a cada 60 s e nunca o via morto). Agora a caravana
// acaba quando ele levanta, ele vai a pé até o mercador (o carrinho só sai da mochila lá), a queda conta contra a rota mesmo sem pack feito e, com CARAVANA.quente quedas, a rota esfria.
// Uso: node ferramentas/testes/caravana-lider-caiu.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, CARAVANA, FERRAMENTAS_FAZENDA } from '../../shared/index.js';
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
const encher = () => { guardar(b, { k: 'lenha', n: 400 }); guardar(b, { k: 'tecido', n: 20 }); guardar(b, { k: 'carvao', n: 20 }); guardar(b, { k: 'couro', n: 80 }); guardar(b, { k: 'carne', n: 20 }); };
const rotas = new Set();
for (let i = 0; i < CARAVANA.quente; i++) {
  encher();
  L.x = A0.x + 40; L.z = A0.z + 40; L.prog.nivel = 60; L.morto = false; L.ia.av = null; L.ia.voltaBase = null; L.mortesSeg = null;
  L.prog.vigor = { v: 100, t: Date.now() }; E.carT = 0;
  ok(s.caravanaClaNpc(C, E, L, s.amigosIa) === true && E.car, `caravana ${i + 1} saiu (${E.carNao || 'saiu'})`);
  const K = E.car; rotas.add(K.A + '>' + K.B);
  for (let n = 0; n < 20 * 5; n++) s.passo(1 / 20); // a caminho de fazer os packs (carrinho vazio)
  ok(K.fase === 'carro' && K.feitos === 0, `ainda indo fazer os packs (${K.fase}, ${K.feitos})`);
  ok(L.veiculo !== 'carrinho' && !L.prog.carrinho?.chao, 'vai a pé, com o carrinho na mochila (André 2026-12-23: só põe o carrinho no mercador)');
  s.morrer(L, null);
  for (let n = 0; n < 20 * 5; n++) s.passo(1 / 20); // levanta em 3,5 s
  ok(!L.morto, 'o líder já levantou antes do passo dos clãs');
  s.caravanaClaNpc(C, E, L, s.amigosIa);
  ok(!E.car && !L.ia.caravana, 'a caravana acabou: ele não volta para o carrinho');
  const R = E.rotas[K.A + '>' + K.B];
  ok(R && (R.quente > Date.now() || R.r.includes(0)), `a queda contou contra a rota ${K.A}>${K.B}`);
}
const [r0] = rotas;
ok(rotas.size > 1 || E.rotas[r0].quente > Date.now(), `com ${CARAVANA.quente} quedas a rota ${r0} esfria`);
