// Galões da caravana do clã bot (servidor real 2026-12-02 20:31: Lobos, Corvos e Presas com carrinho parados em "sem
// combustível"). O líder escolhia só pelo preço a rota mais longa, que pedia mais galão do que o tecido e a lenha das
// ordens (fixos: 10 tecido, 40 lenha = 10 galões) davam. Agora: a rota que cabe no combustível vem antes, e a que não cabe
// anota quanto pede (E.galQuer) para as ordens e o leilão buscarem esse tecido e essa lenha.
// Uso: node ferramentas/testes/caravana-galoes.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, CARAVANA, VEICULOS } from '../../shared/index.js';
import { guardar, contar } from '../../shared/progresso.js';
import { tecidoGalaoBot, lenhaGalaoBot, galoesQuerBot } from '../../shared/regra-bot.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
E.nv = 6; E.cofre = 1e6;
const mer = s.mercadoresPack(), A0 = mer.find((n) => n.id === 'm_couro');
L.x = A0.x + 3; L.z = A0.z + 6; L.prog.nivel = 60; L.prog.carrinho = { lv: 4, comb: 0 };
const bau = (o) => { E.bau = Array(CLA.bauCla).fill(null); for (const [k, n] of Object.entries(o)) guardar(E.bau, { k, n }); };
// sem galQuer: o mínimo de antes (10 tecido, 40 lenha)
E.galQuer = 0;
ok(tecidoGalaoBot(E) === CARAVANA.tecidoGalao && lenhaGalaoBot(E) === 40, `sem rota anotada, o mínimo de antes (${tecidoGalaoBot(E)} tecido, ${lenhaGalaoBot(E)} lenha)`);
// rota longa sem tecido: galoesNpc falha e anota quanto pede
bau({ couro: 200, carne: 60, lenha: 0, tecido: 0 });
ok(!s.galoesNpc(E, L, 3000), 'sem tecido não tem galão para 3 km');
ok(E.galQuer > 10 && E.galQuer <= VEICULOS.carrinho.tanque, `anotou os galões que a rota pede (${E.galQuer})`);
ok(tecidoGalaoBot(E) === galoesQuerBot(E) && tecidoGalaoBot(E) > CARAVANA.tecidoGalao, `as ordens pedem o tecido disso (${tecidoGalaoBot(E)})`);
ok(lenhaGalaoBot(E) > 40, `e a lenha do carvão disso (${lenhaGalaoBot(E)})`);
const f = s.faltaCarroNpc(C, E, L); ok(f.tecido > 0, `falta tecido nas ordens (${JSON.stringify(f)})`);
const q = s.materialClaLeilaoNpc(L)?.falta; ok(q && (q.tecido | 0) > CARAVANA.tecidoGalao, `o líder procura esse tecido no leilão (${q?.tecido})`);
// alcance: o que dá para fazer agora com o baú
bau({ couro: 200, carne: 60, carvao: 10, tecido: 5 }); // 5 galões = 800 m
ok(Math.round(s.alcanceCarroNpc(E, L)) === 5 * VEICULOS.carrinho.galao, `alcance com 10 carvão e 5 tecido: ${Math.round(s.alcanceCarroNpc(E, L))} m`);
// rota: a que cabe no combustível vem antes da que paga mais
const longe = s.rotaCaravana(C, E, L, 60, 4), curta = s.rotaCaravana(C, E, L, 60, 4, false, 1);
const m = (R) => R && Math.round((Math.hypot(L.x - R.A.x, L.z - R.A.z) + Math.hypot(R.A.x - R.B.x, R.A.z - R.B.z)) * 1.4);
console.log('melhor', longe?.A.id, '>', longe?.B.id, m(longe), 'm');
ok(!!longe, 'tem rota');
const alc = m(longe) - 1, R2 = s.rotaCaravana(C, E, L, 60, 4, false, alc);
ok(R2 && (m(R2) <= alc || m(R2) === m(longe)), `com combustível para ${alc} m escolhe uma que cabe (${R2?.A.id} > ${R2?.B.id}, ${m(R2)} m) ou, sem nenhuma, a melhor`);
ok(!!curta, 'sem combustível nenhum ainda devolve a melhor (para anotar o que ela pede)');

// lenha parada na reserva da base (servidor 2026-12-09): 220 de lenha, 0 de carvão. As ordens pedem lenha e a venda não leva a dos galões
{ s.baseDoClaNpc = () => ({ nv: 4 }); const g = s.lenhaGuardaNpc(C, E);
  E.galQuer = 10; bau({ couro: 200, lenha: Math.max(g, 1), tecido: 10 });
  if (g > 0) { ok(s.faltaPackNpc(C, E, L).lenha > 0, `lenha na reserva da base (${g}) não conta como lenha dos galões: as ordens pedem mais`);
    ok(s.guardaPackNpc(C, E, L).lenha >= g + lenhaGalaoBot(E), 'a venda guarda a lenha da base mais a dos galões'); }
  else console.log('(clã sem base no teste: reserva 0)'); }

// bolsa cheia (servidor 2026-12-14): o galão não cabe na mochila, vai para o tanque do carrinho e a rota sai
{ E.galQuer = 0; L.prog.carrinho = { lv: 4, comb: 100 }; bau({ couro: 200, carvao: 40, tecido: 14 });
  const mo = L.prog.mochila; for (let i = 0; i < mo.length; i++) if (!mo[i]) mo[i] = { k: 'batata', n: 99 };
  ok(contar(mo, 'galao') === 0 && mo.every(Boolean), 'bolsa cheia, sem galão nela');
  ok(s.galoesNpc(E, L, 1500), 'bolsa cheia: faz os galões e põe no tanque');
  ok(L.prog.carrinho.comb >= 1500 && contar(E.bau, 'carvao') < 40, `tanque ${L.prog.carrinho.comb} m, carvão do baú gasto`); }
