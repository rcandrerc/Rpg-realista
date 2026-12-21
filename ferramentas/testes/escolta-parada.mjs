// André 2026-12-09, duas escoltas que "ficaram paradas": (1) "ficou todo mundo parado em frente ao mercador... daqui a pouco
// falhou": o clã já estava numa caravana comum quando ele aceitou, e a missão pegava essa caravana (o líder seguia longe para
// outro mercador, sem esperar ninguém); agora ele larga a comum (packs viram material no baú) e monta a da missão.
// (2) "o carrinho parece estar quebrado, sem pack, tô parado": com o carrinho quebrado a caravana para; antes não avisava nada
// e ficava até o tempo da missão acabar. Agora avisa como consertar e, sem conserto em REPUTACAO.escolta.conserto s, falha
// com o motivo; consertando, segue e cumpre.
// Uso: node ferramentas/testes/escolta-parada.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, CLA, VEICULOS } from '../../shared/index.js';
import { guardar } from '../../shared/progresso.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const novo = (id, nv, conta) => { const j = s.adicionarJogador(id, 'H' + id, undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = nv; j.vida = j.vidaMax = 1e9; for (const x of s.amigosIa) x.amigaEntrar?.(id, false); return j; };
novo('Z', 1, 699);
const C = CLAS_NPC.find((K) => K.id === 'chama'), L = s.amigosIa.find((y) => y.AMIGA.id === C.lider).amiga, E = s.clasNpc.chama;
const avisos = []; const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para) avisos.push(e.para + ': ' + e.texto); return ev0(e); };
REPUTACAO.tipos = ['escolta'];
const seguir = (j, f) => { for (let t = 0; t < 20 * 1500 && j.prog.repA; t++) { const d = Math.hypot(L.x - j.x, L.z - j.z); if (d > 4) { const k = Math.min(d - 4, 9 * 0.05) / d; j.x += (L.x - j.x) * k; j.z += (L.z - j.z) * k; j.y = s.terreno.altura(j.x, j.z, 60); } f?.(t); s.passo(0.05); } };
const limpar = () => { if (L.time) s.time(L.time.lider, { acao: 'expulsar', com: L.id }); Object.assign(L, { morto: false, vida: L.vidaMax, veiculo: null }); L.prog.pack = null; E.car = null; E.carT = s.tempo + 1e6; };

// 1) caravana comum do clã na estrada (dirigindo, longe) quando o jogador aceita a escolta
{
  limpar(); E.bau = Array(CLA.bauCla).fill(null);
  s.caravanaMissaoNpc(C, E, L, [], null); const K0 = E.car; K0.missao = 0; K0.fase = 'ir'; K0.feitos = 2;
  const c = L.prog.carrinho || (L.prog.carrinho = { lv: 1, comb: 300, vida: VEICULOS.carrinho.vida, vm: VEICULOS.carrinho.vida, quebrado: false, packs: [], chao: null });
  c.packs = [{ k: K0.k, ox: 0, oz: 0 }, { k: K0.k, ox: 0, oz: 0 }]; c.chao = null; c.comb = 300; L.veiculo = 'carrinho';
  const j = novo('N1', 30, 801); j.x = L.x + 4; j.z = L.z; j.y = s.terreno.altura(j.x, j.z);
  s.aliados('N1', { acao: 'aceitar', cla: 'chama' }); const K = E.car;
  ok(j.prog.repA?.tipo === 'escolta' && K && K !== K0 && K.missao === 1, `a escolta monta a caravana DA MISSÃO (antes usava a comum que estava na estrada: ${K === K0 ? 'a mesma' : 'nova'})`);
  ok(L.veiculo !== 'carrinho' && !(c.packs || []).length, 'o líder largou a caravana comum (desceu do carrinho; os packs voltaram ao baú)');
  seguir(j, () => { if (L.vida < L.vidaMax) L.vida = L.vidaMax; const c = L.prog.carrinho; if (c && !c.quebrado) c.vida = c.vm; }); // este item é da caravana, não da luta: com 3 grupos por campo (20/12) a estrada sorteada passa por mais bicho
  ok(j.prog.repM?.f?.chama === 'ok', `escolta cumprida (${j.prog.repM?.f?.chama} ${j.prog.repM?.m?.chama || ''})`);
  s.jogadores.delete('N1');
}
// 2) o carrinho quebra na estrada: avisa como consertar; sem conserto, falha com o motivo (antes ficava parado 50 min)
for (const conserta of [false, true]) {
  limpar();
  const id = conserta ? 'Q2' : 'Q1', j = novo(id, 30, conserta ? 803 : 802); j.x = L.x + 4; j.z = L.z; j.y = s.terreno.altura(j.x, j.z);
  for (const [k, q] of Object.entries(VEICULOS.carrinho.consertoQuebrado)) guardar(j.prog.mochila, { k, n: q });
  s.aliados(id, { acao: 'aceitar', cla: 'chama' }); const K = E.car;
  let quebrou = 0, t0 = 0, tFim = 0, card = '';
  seguir(j, () => {
    // este teste é do conserto, não da luta: o líder não cai no caminho (sem a taxa da base, 18/12, o cofre muda o que o
    // líder compra e a estrada sorteada passou por um bicho que o derrubava aos 170 s; com taxa ele nem lutava)
    if (L.vida < L.vidaMax) L.vida = L.vidaMax;
    // e nenhum bicho cerca o líder: com ele sem cair, um bando colado nele (3 grupos por campo, 20/12) prendia o corpo dele
    // no lugar para sempre e a escolta não andava (20/12, o ritmo das lutas mudou com o Bônus do clã)
    for (const e of s.inimigos) if (!e.morto && Math.hypot(e.x - L.x, e.z - L.z) < 6) s.ferir(e, 1e12, j);
    const c = L.prog.carrinho;
    if (c && !c.quebrado && (!quebrou || (conserta && quebrou === 2))) c.vida = c.vm; // o carrinho só quebra quando o teste quebra (3 grupos por campo, 20/12)
    if (!quebrou && K.fase === 'ir' && c && !c.quebrado) { quebrou = 1; t0 = s.tempo; s.danoVeiculo(L, 'carrinho', 1e9, null); }
    if (quebrou === 1 && s.tempo - t0 > 5) { quebrou = 2; card = s.missaoInfoRep(j, 'chama')?.txt || ''; if (conserta) { Object.assign(j, { x: c.chao.x + 2, z: c.chao.z, y: s.terreno.altura(c.chao.x + 2, c.chao.z) }); const r = s.aliados(id, { acao: 'consertar' }); if (r) console.log('conserto:', r); } }
    tFim = s.tempo;
  });
  ok(quebrou && /quebrou: chegue perto e conserte/.test(card) && avisos.some((t) => t.startsWith(id + ': O carrinho de') && /Consertar/.test(t)), `${id}: quebrou e o cartão/aviso dizem o que fazer ("${card.split(' · ').pop()}")`);
  if (!conserta) ok(j.prog.repM?.f?.chama === 'falhou' && /não foi consertado/.test(j.prog.repM?.m?.chama || '') && tFim - t0 <= (REPUTACAO.escolta.conserto + 10), `${id}: sem conserto falha em ${Math.round(tFim - t0)} s com o motivo (${j.prog.repM?.m?.chama})`);
  else ok(j.prog.repM?.f?.chama === 'ok', `${id}: consertou e a escolta seguiu até cumprir (${j.prog.repM?.f?.chama} ${j.prog.repM?.m?.chama || ''})`);
  s.jogadores.delete(id);
}
REPUTACAO.tipos = ['cacada', 'dungeon', 'escolta'];
