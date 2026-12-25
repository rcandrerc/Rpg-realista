// Escolta de clã aliado de ponta a ponta em TODAS as rotas (André 2026-12-09: "ficou todo mundo parado... falhou do nada"):
// para cada mercador de pack, a escolta até o mercador mais perto (mesma terra, por terra) tem de cumprir. Achou: em Aurora
// o carrinho empacava a 10 m do Ônix (a vaga dele fica atrás da parede) e a caravana contava como perdida.
// Uso: node ferramentas/testes/escolta-todas-rotas.mjs [id do mercador]   (ROTAS=todas: as duas metades)
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, CLA, PACK_REGRAS } from '../../shared/index.js';
import { terraId, planejarRota } from '../../shared/rota.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const novo = (id, nv, conta) => { const j = s.adicionarJogador(id, 'H' + id, undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = nv; j.vida = j.vidaMax = 1e9; for (const x of s.amigosIa) x.amigaEntrar?.(id, false); return j; };
novo('Z', 1, 699);
const C = CLAS_NPC.find((K) => K.id === 'chama'), L = s.amigosIa.find((y) => y.AMIGA.id === C.lider).amiga, E = s.clasNpc.chama;
REPUTACAO.tipos = ['escolta'];
const ms = s.mercadoresPack(); let conta = 800;
const pares = []; for (const A of ms) for (const B of ms) if (A !== B && Math.hypot(A.x-B.x,A.z-B.z) >= PACK_REGRAS.perto && terraId(A.x,A.z)===terraId(B.x,B.z) && !planejarRota(s.mapa,A,B).bloqueio) pares.push([A,B]);
const so = process.argv[2];
// 24/12 (verificação do GitHub em 5 min): as rotas se dividem em 2 arquivos que rodam em paralelo (este = 1/2,
// escolta-todas-rotas-2.mjs = 2/2); juntos, todas. Tudo num processo só: ROTAS=todas (ou o id de um mercador)
const [PARTE, DE] = (process.env.ESCOLTA_ROTAS_PARTE || '1/2').split('/').map(Number);
let nRota = -1;
for (const [A, B] of pares) {
  if (so && A.id !== so) continue;
  // melhor B: o mais perto
  if (pares.some(([a, b]) => a === A && Math.hypot(b.x-A.x,b.z-A.z) < Math.hypot(B.x-A.x,B.z-A.z))) continue;
  nRota++;
  if (!so && process.env.ROTAS !== 'todas' && nRota % DE !== PARTE - 1) continue;
  if (L.time) s.time(L.time.lider, { acao: 'expulsar', com: L.id });
  Object.assign(L, { morto: false, vida: L.vidaMax, corrida: null, caverna: null, veiculo: null, x: A.x + 3, z: A.z + 3 });
  E.car = null; E.carT = s.tempo + 1e6; L.prog.pack = null; if (L.prog.carrinho) { L.prog.carrinho.packs = []; L.prog.carrinho.chao = null; L.prog.carrinho.quebrado = false; }
  s.rotaCaravana = () => ({ A, B, k: A.merch, n: 3 });
  const id = 'J' + conta, j = novo(id, 60, conta++); j.x = A.x + 4; j.z = A.z; j.y = s.terreno.altura(j.x, j.z);
  const r = s.aliados(id, { acao: 'aceitar', cla: 'chama' }); const K = E.car;
  let tFeito = 0, tIr = 0; const t0 = s.tempo; let fase = {};
  for (let t = 0; t < 20 * 1500 && j.prog.repA; t++) {
    const d = Math.hypot(L.x - j.x, L.z - j.z); if (d > 4) { const k = Math.min(d - 4, 9 * 0.05) / d; j.x += (L.x - j.x) * k; j.z += (L.z - j.z) * k; j.y = s.terreno.altura(j.x, j.z, 60); }
    if (K) fase[K.fase] = (fase[K.fase] || 0) + 0.05;
    if (K && !tFeito && K.feitos > 0) tFeito = s.tempo - t0; if (K && !tIr && K.fase === 'ir') tIr = s.tempo - t0;
    s.passo(0.05);
  }
  const res = j.prog.repM?.f?.chama, mot = j.prog.repM?.m?.chama || '';
  if (res !== 'ok') process.exitCode = 1;
  console.log(`${res === 'ok' ? 'ok' : 'FALHOU'} ${A.id}>${B.id} ${A.merch}: ${res || 'andando'} ${mot} | 1º pack ${Math.round(tFeito)} s, estrada ${Math.round(tIr)} s, total ${Math.round(s.tempo - t0)} s | fases ${Object.entries(fase).map(([k,v])=>k+':'+Math.round(v)).join(' ')} feitos ${K?.feitos} travou ${K?.travou||0} ${r}`);
  if (j.prog.repA) s.aliados(id, { acao: 'desistir' }); s.jogadores.delete(id); delete j.prog.repM;
}
