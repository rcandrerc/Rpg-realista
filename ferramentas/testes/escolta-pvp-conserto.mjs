// Escolta de clã aliado (André 2026-12-07): opção C (abaixo do REPUTACAO.escolta.pvpNv a névoa do jogador já deixa a rota do
// lado de cá e a caravana tem as emboscadas; dali em diante a rota que sai da área inicial passa pela zona de guerra e não tem
// emboscada) e o conserto do carrinho quebrado do líder com o material do jogador (os packs caídos voltam e a caravana segue).
// Uso: node ferramentas/testes/escolta-pvp-conserto.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, REPUTACAO, VEICULOS, naZonaInicial } from '../../shared/index.js';
import { zonaFechadaEm } from '../../shared/historia.js';
import { guardar, contar } from '../../shared/progresso.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const z = s.adicionarJogador('Z', 'Zé', undefined, { conta: 699 }); z.criando = false; z.ciente = true; Object.assign(z, { x: -900, z: -900 });
for (const x of s.amigosIa) x.amigaEntrar?.('Z', false);
for (let i = 0; i < 20 * 20; i++) s.passo(0.05);
const ms = s.mercadoresPack(), nm = (id) => ms.find((m) => m.id === id);
const C = CLAS_NPC.find((c) => c.id === 'chama'), E = s.clasNpc.chama, L = s.amigosIa.find((y) => y.AMIGA.id === C.lider).amiga;
const inicial = (a, b) => { for (let i = 0; i <= 12; i++) if (!naZonaInicial(a.x + (b.x - a.x) * i / 12, a.z + (b.z - a.z) * i / 12)) return false; return true; };
// o clã escolhe a rota que rende mais e ela sai da área inicial (Mestre Pedrão > Malaquias, do lado da Geada)
s.rotaCaravana = () => ({ A: nm('m_pedra'), B: nm('m_metal'), k: nm('m_pedra').merch, n: 3 });
ok(!inicial(nm('m_pedra'), nm('m_metal')), 'a rota Pedrão > Malaquias sai da área inicial');
for (const nv of [20, 40, REPUTACAO.escolta.pvpNv - 1]) {
  E.car = null; L.ia.caravana = null;
  const pj = { nivel: nv }; s.caravanaMissaoNpc(C, E, L, s.amigosIa, pj); const K = E.car, A = nm(K?.A), B = nm(K?.B);
  ok(K && !zonaFechadaEm(pj, A.x, A.z) && !zonaFechadaEm(pj, B.x, B.z) && !K.pvp, `Nv ${nv}: rota onde a névoa já abriu (${A?.nome.split(',')[0]} > ${B?.nome.split(',')[0]}), com emboscadas`);
}
E.car = null; L.ia.caravana = null;
s.caravanaMissaoNpc(C, E, L, s.amigosIa, { nivel: 60 });
ok(E.car?.A === 'm_pedra' && E.car.pvp === 1, 'Nv 60: segue a rota do clã pela zona de guerra, sem emboscadas (pvp)');
// conserto: o carrinho do líder quebrou no caminho, com 2 packs caídos do lado
const j = s.adicionarJogador('J', 'Herói', undefined, { conta: 802 }); j.criando = false; j.ciente = true; j.prog.nivel = 60;
const c = L.prog.carrinho || (L.prog.carrinho = { lv: 1, vida: 0, packs: [], comb: 0 });
const ch = { x: L.x + 2, z: L.z, ry: 0 };
Object.assign(c, { quebrado: true, vida: 0, chao: ch, packs: [] });
s.packNoChao({ k: 'p1', ox: 0, oz: 0 }, ch.x + 1, ch.z + 0.8); s.packNoChao({ k: 'p2', ox: 0, oz: 0 }, ch.x - 1, ch.z + 0.8);
j.prog.repA = { cid: 'chama', tipo: 'escolta', ate: Date.now() + 1e6 };
Object.assign(j, { x: ch.x + 20, z: ch.z });
s.aliados('J', { acao: 'consertar' });
ok(c.quebrado, 'longe do carrinho não conserta');
Object.assign(j, { x: ch.x + 3, z: ch.z });
s.aliados('J', { acao: 'consertar' });
ok(c.quebrado, 'sem material não conserta');
for (const [k, q] of Object.entries(VEICULOS.carrinho.consertoQuebrado)) guardar(j.prog.mochila, { k, n: q });
s.aliados('J', { acao: 'consertar' });
ok(!c.quebrado && c.vida > 0 && c.packs.length === 2, `perto e com material: consertado (vida ${c.vida}) e os ${c.packs.length} packs caídos voltaram`);
ok(Object.entries(VEICULOS.carrinho.consertoQuebrado).every(([k]) => contar(j.prog.mochila, k) === 0), 'o material saiu da sua bolsa');
E.car = E.car || { id: 'x', fase: 'ir', A: 'm_pedra', B: 'm_metal' }; c.quebrado = true;
ok(Array.isArray(s.missaoInfoRep(j, 'chama')?.cons), 'o app recebe onde está o carrinho quebrado (botão Consertar)');
