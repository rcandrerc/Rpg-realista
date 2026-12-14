// Packs que sobraram no carrinho do líder bot (robôs de cenário na cópia do mundo real, 2026-12-14): a caravana seguinte via o
// carrinho "cheio" com eles, não fazia pack nenhum e acabava na hora ("A caravana se perdeu", Renata/Moana). Agora os packs
// velhos contam como feitos: o líder leva e entrega.
// Uso: node ferramentas/testes/caravana-packs-velhos.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, FERRAMENTAS_FAZENDA } from '../../shared/index.js';
import { guardar } from '../../shared/progresso.js';
import { vigorPack } from '../../shared/transporte.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
E.m.length = 0; E.fora = C.membros.filter((id) => id !== C.lider); E.nv = 1; E.cofre = 1e6; E.prox = Date.now() + 1e9;
const A0 = s.mercadoresPack().find((n) => n.id === 'm_metal');
const encher = () => { const b = (E.bau = Array(CLA.bauCla).fill(null));
  for (const [k, q] of Object.entries(FERRAMENTAS_FAZENDA.carrinho.custo)) guardar(b, { k, n: q });
  guardar(b, { k: 'lenha', n: 400 }); guardar(b, { k: 'tecido', n: 20 }); guardar(b, { k: 'carvao', n: 20 }); guardar(b, { k: 'couro', n: 80 }); guardar(b, { k: 'carne', n: 20 }); };
const rodar = () => { let n = 0; while (E.car && n < 20 * 60 * 30) { s.passo(1 / 20); n++; if (n % 1200 === 0) s.caravanaClaNpc(C, E, L, s.amigosIa); } s.caravanaClaNpc(C, E, L, s.amigosIa); };
L.x = A0.x + 3; L.z = A0.z + 6; L.prog.nivel = 60; L.morto = false; L.ia.av = null; L.prog.vigor = { v: 100, t: Date.now() };
encher(); E.carT = 0;
ok(s.caravanaClaNpc(C, E, L, s.amigosIa) === true && E.car, `1ª caravana sai (${E.carNao || 'saiu'})`);
const K1 = E.car; rodar();
ok(!E.car && L.prog.carrinho, `1ª caravana acabou (${K1.feitos} feitos, ${K1.entregues} entregues) e o líder tem carrinho`);
// sobraram 3 packs no carrinho guardado na mochila; vigor para 1 pack só (a caravana nova pede 1)
const Aq = s.mercadoresPack().find((n) => n.id === K1.A);
L.prog.carrinho.packs = [0, 1, 2].map(() => ({ k: Aq.merch, ox: Math.round(Aq.x), oz: Math.round(Aq.z), mo: Aq.id, ra: 'geada' }));
L.prog.carrinho.quebrado = false; L.prog.carrinho.chao = null;
L.x = A0.x + 3; L.z = A0.z + 6; L.morto = false; L.prog.vigor = { v: vigorPack(L.prog), t: Date.now() };
encher(); E.carT = 0; E.rotas = {};
ok(s.caravanaClaNpc(C, E, L, s.amigosIa) === true && E.car, `2ª caravana sai com 3 packs velhos no carrinho (${E.carNao || 'saiu'})`);
const K2 = E.car;
ok(K2.feitos === 3, `os packs velhos contam como feitos (${K2.feitos})`);
let fimCedo = false;
{ let n = 0; while (E.car && n < 20 * 60 * 30) { s.passo(1 / 20); n++; if (K2.fase === 'fim' && !K2.entregues && !K2.empacou) fimCedo = true; if (n % 1200 === 0) s.caravanaClaNpc(C, E, L, s.amigosIa); } }
console.log('2ª caravana: feitos', K2.feitos, 'entregues', K2.entregues, 'empacou', !!K2.empacou, 'ok', K2.ok);
ok(!fimCedo, 'não acaba na hora sem entregar');
if (!K2.empacou) ok(K2.entregues >= 3, `entregou os packs velhos (${K2.entregues})`);
