// Galões da caravana do clã bot (servidor real 2026-12-02 20:31: Lobos, Corvos e Presas com carrinho parados em "sem
// combustível"). O líder escolhia só pelo preço a rota mais longa, que pedia mais galão do que o tecido e a lenha das
// ordens (fixos: 10 tecido, 40 lenha = 10 galões) davam. Agora: a rota que cabe no combustível vem antes, e a que não cabe
// anota quanto pede (E.galQuer) para as ordens e o leilão buscarem o material.
// Desde 25/12 (André) o galão é 3 milho + 1 carvão: o clã usa o milho que sobra da comida e compra o que falta se a carga paga.
// Uso: node ferramentas/testes/caravana-galoes.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, CARAVANA, VEICULOS, DESPENSA } from '../../shared/index.js';
import { racoesDia } from '../../shared/cla.js';
import { guardar, contar } from '../../shared/progresso.js';
import { milhoGalaoBot, lenhaGalaoBot, galoesQuerBot } from '../../shared/regra-bot.js';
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
// sem galQuer: o mínimo de antes (10 galões, 40 lenha)
E.galQuer = 0;
ok(milhoGalaoBot(E) === CARAVANA.galoesMin * 3 && lenhaGalaoBot(E) === 40, `sem rota anotada, o mínimo de antes (${milhoGalaoBot(E)} milho, ${lenhaGalaoBot(E)} lenha)`);
// rota longa sem milho: galoesNpc falha e anota quanto pede
bau({ couro: 200, carne: 60, lenha: 0, milho: 0 });
ok(!s.galoesNpc(E, L, 3000), 'sem milho não tem galão para 3 km');
ok(E.galQuer > 10 && E.galQuer <= VEICULOS.carrinho.tanque, `anotou os galões que a rota pede (${E.galQuer})`);
ok(milhoGalaoBot(E) === galoesQuerBot(E) * 3 && milhoGalaoBot(E) > CARAVANA.galoesMin * 3, `as ordens pedem o milho disso (${milhoGalaoBot(E)})`);
ok(lenhaGalaoBot(E) > 40, `e a lenha do carvão disso (${lenhaGalaoBot(E)})`);
{ const f = s.faltaMilhoNpc(E, L); ok(f > 0.9, `falta milho para o combustível (${f.toFixed(2)})`); }
const q = s.materialClaLeilaoNpc(L)?.falta; ok(q && (q.milho | 0) > CARAVANA.galoesMin * 3, `o líder procura esse milho no leilão (${q?.milho})`);
// alcance: o que dá para fazer agora com o baú
const guardaMilho = Math.ceil(DESPENSA.bots.dias * racoesDia(s.moradoresNpc(C, E)));
E.cofre = 0; L.prog.ouro = 0; bau({ couro: 200, carne: 60, carvao: 5, milho: 15 }); // 5 galões = 800 m
ok(Math.round(s.alcanceCarroNpc(E, L)) === 5 * VEICULOS.carrinho.galao, `alcance com 5 carvão e 15 milho: ${Math.round(s.alcanceCarroNpc(E, L))} m`);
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
  E.galQuer = 10; bau({ couro: 200, lenha: Math.max(g, 1), milho: 30 });
  if (g > 0) { ok(s.faltaPackNpc(C, E, L).lenha > 0, `lenha na reserva da base (${g}) não conta como lenha dos galões: as ordens pedem mais`);
    ok(s.guardaPackNpc(C, E, L).lenha >= g + lenhaGalaoBot(E), 'a venda guarda a lenha da base mais a dos galões'); }
  else console.log('(clã sem base no teste: reserva 0)'); }

// ---------- milho (André 2026-12-25) ----------
{ const G = VEICULOS.carrinho.galao, folga = CARAVANA.folgaComb, preco = s.precoMilhoNpc();
  const zera = (o, cofre = 0) => { L.prog.mochila.fill(null); L.prog.carrinho = { lv: 4, comb: 0 }; L.prog.ouro = 0; E.cofre = cofre; E.fundo = 0; bau(o); };
  const gal = () => contar(L.prog.mochila, 'galao'), comida = guardaMilho, metros = 5 * G / folga; // 5 galões
  zera({ carvao: 20, milho: comida });
  ok(!s.galoesNpc(E, L, metros) && gal() === 0 && contar(E.bau, 'milho') === comida, `o milho da comida do clã (${comida}) não vira combustível`);
  zera({ carvao: 20, milho: comida + 15 });
  ok(s.galoesNpc(E, L, metros) && gal() === 5 && contar(E.bau, 'milho') === comida && contar(E.bau, 'carvao') === 15, `o que sobra vira: ${gal()} galões com 15 milho e 5 carvão`);
  zera({ carvao: 20 }, 10000);
  ok(!s.galoesNpc(E, L, metros) && E.cofre === 10000, 'sem valor de carga (escolta da missão) não compra milho');
  zera({ carvao: 20, milho: comida + 6 }, 10000);
  ok(s.galoesNpc(E, L, metros, 5000) && gal() === 5 && E.cofre === 10000 - 9 * preco && contar(E.bau, 'milho') === comida, `falta milho: compra só os 9 que faltam (${9 * preco} de ouro)`);
  zera({ carvao: 20 }, 10000);
  ok(!s.galoesNpc(E, L, metros, 15 * preco) && E.cofre === 10000 && gal() === 0, 'carga que paga pouco: não compra');
  zera({ carvao: 2 }, 10000);
  ok(!s.galoesNpc(E, L, metros, 5000) && E.cofre === 10000, 'sem carvão para a viagem: não gasta ouro com milho');
  zera({ carvao: 20 }, 0);
  ok(!s.galoesNpc(E, L, metros, 5000) && gal() === 0, 'sem ouro: não faz de graça');
  zera({}); guardar(L.prog.mochila, { k: 'galao', n: 5 });
  ok(s.galoesNpc(E, L, metros) && gal() === 5, 'galões guardados de antes continuam valendo');
}
