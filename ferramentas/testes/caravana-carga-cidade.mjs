// A caravana do líder bot leva a Carga da cidade (André 2026-12-19: "os bots ainda não usam... para fazer transação de uma
// cidade"): sem material de pack, com madeira sobrando no armazém, o líder faz a Carga na porta da Casa do Governador dele, leva
// de carrinho até outra cidade da mesma raça e da mesma terra que precisa de madeira, e a cidade de lá paga para o cofre do clã.
// Uso: node ferramentas/testes/caravana-carga-cidade.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, FERRAMENTAS_FAZENDA, CIDADE } from '../../shared/index.js';
import { guardar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null); s.passoBasesNpc();
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada2'), E = s.clasNpc.geada2, L = s.liderNpc(C);
const B0 = s.baseDoClaNpc(C), C0 = s.cidadeDe(B0);
const Ct = CLAS_NPC.find((K) => K.id === 'geada3'), Et = s.clasNpc.geada3, Bt = s.baseDoClaNpc(Ct), CT = s.cidadeDe(Bt);
for (const K of CLAS_NPC) { const B = s.baseDoClaNpc(K); if (B?.cidade && B !== B0 && B !== Bt) B.cidade.gov = { m: {}, fim: 0 }; } // só as duas cidades contam
delete C0.gov; delete CT.gov;
C0.arm = { madeira: 300, peixe: 200, grao: 200, carne: 200, lenha: 100 }; CT.arm = { peixe: 50, grao: 50, carne: 50, lenha: 50 };
Et.cofre = 1e6; E.m.length = 0; E.fora = C.membros.filter((id) => id !== C.lider); E.nv = 1; E.cofre = 1000; E.prox = Date.now() + 1e9;
L.x = B0.x + 2; L.z = B0.z + 12; L.prog.nivel = 60; L.morto = false; L.ia.av = null; L.prog.vigor = { v: 100, t: Date.now() };
const b = (E.bau = Array(CLA.bauCla).fill(null)); // carrinho e combustível, nenhum material de pack
for (const [k, q] of Object.entries(FERRAMENTAS_FAZENDA.carrinho.custo)) guardar(b, { k, n: q });
guardar(b, { k: 'lenha', n: 400 }); guardar(b, { k: 'tecido', n: 20 });
// a Carga vai uma caravana de cada: depois de uma de pack, a próxima é a da cidade
E.ultCar = 'pack';
const rotas = s.rotasCargaCidade(C, E, L, 60, 3);
ok(rotas.some((R) => R.k === 'cid_madeira' && R.B.cidade === Bt.k), `rota de Carga de madeira para a cidade que precisa (${rotas.map((R) => R.k + '>' + R.B.cidade).join(', ')})`);
ok(!rotas.some((R) => R.k === 'cid_comida'), 'a comida guardada para o povo não sai (pouca sobra)');
E.carT = 0;
ok(s.caravanaClaNpc(C, E, L, s.amigosIa) === true && E.car?.A === 'c:' + B0.k && E.car.B === 'c:' + Bt.k, `a caravana sai de cidade para cidade (${E.carNao || E.car?.k})`);
const K = E.car, mad0 = C0.arm.madeira, cofreT0 = Et.cofre;
let passos = 0;
while (E.car && passos < 20 * 60 * 30) { s.passo(1 / 20); passos++; if (passos % 1200 === 0) s.caravanaClaNpc(C, E, L, s.amigosIa); }
console.log('feitos', K.feitos, 'entregues', K.entregues, 'ouro', K.ouro, 'empacou', !!K.empacou, 'min', Math.round(passos / 1200));
ok(K.feitos > 0 && C0.arm.madeira <= mad0 - K.feitos * CIDADE.comercio.carga + 1e-6, `fez ${K.feitos} Carga(s) com a madeira do armazém`);
ok(K.entregues === K.feitos && K.ouro > 0, `entregou tudo na outra cidade (+${K.ouro} de ouro)`);
ok((CT.arm.madeira || 0) >= K.entregues * CIDADE.comercio.carga && Et.cofre === cofreT0 - K.ouro, `a outra cidade recebeu a madeira e pagou (${CT.arm.madeira})`);
// Geada x Chama: nunca
ok(!s.rotasCargaCidade(C, E, L, 60, 3).some((R) => R.B.raca !== 'geada'), 'só cidade da mesma raça');
// alterna: depois da Carga, a próxima com pack possível é a de pack
{ C0.arm.madeira = 300; CT.arm.madeira = 0; E.ultCar = 'cid'; const R = s.rotaCaravana(C, E, L, 60, 3, false, 1e9);
  ok(R && !R.cid, `depois da Carga, a próxima é de pack (${R?.k})`); E.ultCar = 'pack'; const R2 = s.rotaCaravana(C, E, L, 60, 3, false, 1e9);
  ok(R2?.cid, `depois do pack, a próxima é a Carga (${R2?.k})`); }
