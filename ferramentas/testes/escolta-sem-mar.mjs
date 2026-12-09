// André 2026-12-09 ("tô fazendo missão de escolta e o bot parece que tá tentando atravessar o oceano de carrinho"): a caravana
// da missão de escolta (shared/caravana.js caravanaMissaoNpc) escolhia, quando o líder não tinha material nem 2 mercadores
// abertos na terra dele (ou estava na água), o mercador mais perto de TODOS os abertos para a entrega, mesmo do outro lado
// do mar (Maré, na Ilha, para Dona Marta, no continente: 170 m de mar). O carrinho não atravessa o mar.
// Confere: todo clã da Chama, líder em vários pontos (continente, Ilha, Aurora, na água), jogador Nv 5-120 (névoa de verdade):
// os packs e a entrega ficam sempre na MESMA terra, com caminho por terra (planejarRota sem bloqueio), ou não sai caravana.
// Uso: node ferramentas/testes/escolta-sem-mar.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC } from '../../shared/index.js';
import { terraId, planejarRota } from '../../shared/rota.js';
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const z = s.adicionarJogador('Z', 'Zé', undefined, { conta: 699 }); z.criando = false; z.ciente = true; Object.assign(z, { x: -900, z: -900 });
for (const x of s.amigosIa) x.amigaEntrar?.('Z', false);
for (let i = 0; i < 20 * 30; i++) s.passo(0.05);
const ms = s.mercadoresPack(), nm = (id) => ms.find((m) => m.id === id);
s.rotaCaravana = () => null; // sem material no clã (como depois do reset): o clã banca, rota mais perto do líder
const lugares = { continente: { x: 20, z: 30 }, ilha: { x: 200, z: 600 }, perola: { x: 205, z: 550 }, aurora: { x: 300, z: 1050 }, agua: { x: 180, z: 500 }, aguaAurora: { x: 200, z: 880 } };
let ruim = 0, n = 0, sem = 0; const vistos = new Set();
for (const C of CLAS_NPC.filter((c) => c.raca === 'chama')) for (const [nomeL, P] of Object.entries(lugares)) for (const nv of [5, 12, 20, 30, 42, 60, 90, 120]) {
  const E = s.clasNpc[C.id], L = s.amigosIa.find((y) => y.AMIGA.id === C.lider)?.amiga; if (!E || !L) continue;
  Object.assign(L, { x: P.x, z: P.z, morto: false, corrida: null, caverna: null }); E.car = null;
  const pj = { nivel: nv, hist: { v: 2, p: 999 } };
  s.caravanaMissaoNpc(C, E, L, s.amigosIa, pj); const K = E.car; n++;
  if (!K) { sem++; continue; }
  const A = nm(K.A), B = nm(K.B), r = planejarRota(s.mapa, A, B);
  vistos.add(`${A.id}>${B.id}`);
  if (terraId(A.x, A.z) !== terraId(B.x, B.z) || r.bloqueio) { ruim++; console.error(`FALHOU ${C.id} líder ${nomeL} Nv ${nv}: ${A.nome.split(',')[0]} (terra ${terraId(A.x, A.z)}) -> ${B.nome.split(',')[0]} (terra ${terraId(B.x, B.z)}) ${r.bloqueio || ''}`); }
  E.car = null; L.ia.caravana = null;
}
console.log(`rotas vistas: ${[...vistos].join(', ')}`);
console.log(ruim ? `FALHOU ${ruim} de ${n} caravanas da escolta pelo mar` : `ok ${n - sem} caravanas da escolta, todas com packs e entrega na mesma terra (${sem} sem caravana: sem par aberto)`);
const ok2 = sem < n / 2; if (!ok2) console.error(`FALHOU sem caravana demais (${sem} de ${n})`);
process.exit(ruim || !ok2 ? 1 : 0);
