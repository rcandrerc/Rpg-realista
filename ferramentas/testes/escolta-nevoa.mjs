// André 2026-12-07: na escolta o clã foi fazer pack numa área ainda na névoa para ele ("tô preso na névoa"). Os packs, a entrega
// e o caminho entre eles ficam só onde a névoa já abriu para o jogador (shared/caravana.js caravanaMissaoNpc, pj).
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC } from '../../shared/index.js';
import { zonaFechadaEm } from '../../shared/historia.js';
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const z = s.adicionarJogador('Z', 'Zé', undefined, { conta: 699 }); z.criando = false; z.ciente = true; Object.assign(z, { x: -900, z: -900 });
for (const x of s.amigosIa) x.amigaEntrar?.('Z', false);
for (let i = 0; i < 20 * 30; i++) s.passo(0.05);
const ms = s.mercadoresPack(), nm = (id) => ms.find((m) => m.id === id);
// o clã de nível alto escolhe a rota que rende mais: Pedrão > Malaquias (B3, na névoa até o Nv 40)
s.rotaCaravana = () => ({ A: nm('m_pedra'), B: nm('m_metal'), k: nm('m_pedra').merch, n: 3 }); // o merch exato não importa aqui
let ruim = 0;
for (const C of CLAS_NPC.filter((c) => c.raca === 'chama')) for (const nv of [10, 20, 35, 55]) {
  const E = s.clasNpc[C.id], L = s.amigosIa.find((y) => y.AMIGA.id === C.lider)?.amiga; if (!E || !L) continue;
  E.car = null; const pj = { nivel: nv }, ok = s.caravanaMissaoNpc(C, E, L, s.amigosIa, pj), K = E.car;
  const f = K ? [nm(K.A), nm(K.B)].map((m) => zonaFechadaEm(pj, m.x, m.z)?.id || '-') : [];
  if (f.some((x) => x !== '-')) ruim++;
  if (!ok) ruim++;
  if (K) { E.car = null; L.ia.caravana = null; }
}
console.log(ruim ? `FALHOU escolta: ${ruim} caravanas da missão na névoa do jogador (ou sem caravana)` : 'ok escolta: packs e entrega só onde a névoa já abriu para o jogador (e o Nv 55 mantém a rota que rende mais)');
const K55 = (() => { const C = CLAS_NPC.find((c) => c.raca === 'chama'), E = s.clasNpc[C.id], L = s.amigosIa.find((y) => y.AMIGA.id === C.lider)?.amiga; E.car = null; s.caravanaMissaoNpc(C, E, L, s.amigosIa, { nivel: 55 }); return E.car; })();
const ok55 = K55?.A === 'm_pedra'; console.log(ok55 ? 'ok quem já abriu a névoa segue com a rota do clã' : 'FALHOU Nv 55 perdeu a rota do clã');
process.exit(ruim || !ok55 ? 1 : 0);
