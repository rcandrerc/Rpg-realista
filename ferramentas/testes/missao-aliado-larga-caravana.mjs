// André 2026-12-09 ("quando eu chamei o clã pra fazer dungeon na missão, ele tava fazendo pack, porque ele saiu da caverna da
// missão de carrinho"): o líder aliado estava no meio da caravana de pack do clã quando o jogador aceitou a Dungeon (ou a
// Caçada). O teleporte da missão levava ele AINDA no carrinho até a boca da gruta, e a caravana seguia mandando nele: saía
// da caverna dirigindo para o mercador. Agora, ao aceitar, ele larga a caravana: desce do carrinho, o carrinho volta para a
// mochila, os packs que já tinha feito viram material de novo no Baú do Clã (nada se perde) e ele fica só com a missão.
// Uso: node ferramentas/testes/missao-aliado-larga-caravana.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, CLA } from '../../shared/index.js';
import { contar } from '../../shared/progresso.js';
import { custoPack } from '../../shared/transporte.js';
import { sortearRecruta } from '../../shared/cla.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const novo = (id, nv, conta) => { const j = s.adicionarJogador(id, 'Herói ' + id, undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = nv; j.vida = j.vidaMax = 1e9; for (const x of s.amigosIa) x.amigaEntrar?.(id, false); return j; };
novo('Z', 1, 699);
const C = CLAS_NPC.find((K) => K.id === 'chama'), L = s.amigosIa.find((y) => y.AMIGA.id === C.lider).amiga, E = s.clasNpc.chama;
// um recruta do Dário (vai na caravana com ele): na Dungeon ele é o ajudante que entra no time
{ const m = sortearRecruta(Math.random, CLA.tiers[0], 40, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
const rec = () => s.amigosIa.find((y) => y.AMIGA.clanpc === 'chama' && E.m.some((m) => m.id === y.AMIGA.id) && y.amiga)?.amiga;

for (const [tipo, id, conta] of [['dungeon', 'D1', 701], ['cacada', 'C1', 702]]) {
  if (L.time) s.time(L.time.lider, { acao: 'expulsar', com: L.id });
  Object.assign(L, { morto: false, corrida: null, caverna: null }); L.prog.pack = null; L.prog.nivel = 40;
  // a caravana do clã na estrada: o líder dirigindo o carrinho com 2 packs, um nas costas
  E.car = null; E.bau = Array(CLA.bauCla).fill(null); E.carT = s.tempo + 1e6;
  const R0 = rec(); if (R0) { Object.assign(R0, { x: L.x + 2, z: L.z + 2, morto: false, corrida: null, caverna: null }); if (R0.time) s.time(R0.time.lider, { acao: 'expulsar', com: R0.id }); }
  s.caravanaMissaoNpc(C, E, L, s.amigosIa, null); const K = E.car; K.missao = 0; K.fase = 'ir'; // uma caravana comum do clã
  const c = L.prog.carrinho || (L.prog.carrinho = { lv: 1, packs: [], comb: 100, vida: 2500 });
  c.packs = [{ k: K.k, ox: 0, oz: 0 }, { k: K.k, ox: 0, oz: 0 }]; L.prog.pack = { k: K.k, ox: 0, oz: 0 }; c.chao = null; L.veiculo = 'carrinho';
  const mat = Object.entries(custoPack(K.k, L.prog.prof?.mer)), bau0 = Object.fromEntries(mat.map(([k]) => [k, contar(E.bau, k)]));
  REPUTACAO.tipos = [tipo];
  const j = novo(id, 40, conta); j.x = L.x + 3; j.z = L.z; j.y = s.terreno.altura(j.x, j.z);
  const r = s.aliados(id, { acao: 'aceitar', cla: 'chama' });
  ok(j.prog.repA?.tipo === tipo && L.time === j.time, `${tipo}: aceitou com o líder no meio da caravana (${r || 'ok'})`);
  ok(L.veiculo !== 'carrinho', `${tipo}: o líder desceu do carrinho antes do teleporte (veículo: ${L.veiculo || 'nenhum'})`);
  ok(!E.car && !L.ia?.caravana, `${tipo}: largou a caravana do clã (fica só com a missão)`);
  ok(contar(L.prog.mochila, 'carrinho') >= 1 && !L.prog.carrinho?.chao, `${tipo}: o carrinho voltou para a mochila dele`);
  ok(mat.every(([k, q]) => contar(E.bau, k) - bau0[k] >= q * 3) && !L.prog.pack && !(L.prog.carrinho?.packs || []).length, `${tipo}: os 3 packs viraram material de novo no Baú do Clã (${mat.map(([k]) => `${k} +${contar(E.bau, k) - bau0[k]}`).join(', ')})`);
  if (tipo === 'dungeon') { const R = rec(); ok(R && j.prog.repA.ra === R.id && R.time === j.time && !R.ia?.caravana, `dungeon: o ajudante do Dário entrou no time e saiu da caravana (${R ? (R.time === j.time ? 'no time' : 'fora do time') : 'sem recruta'}, caravana: ${R?.ia?.caravana ? 'sim' : 'não'})`); }
  // o Dário luta: um monstro do lado do jogador, e o jogador em combate com ele
  { const P = { x: 30, z: 20 }; for (const [b, dx] of [[j, 0], [L, -2]]) Object.assign(b, { x: P.x + dx, z: P.z, y: s.terreno.altura(P.x + dx, P.z) }); // num chão plano (a boca da gruta tem pedra: o lobo subia nela)
    const e = s.criarInimigo({ tipo: 'lobo', nivel: 30, x: j.x + 2, z: j.z + 1 }); if (e) { e.vida = e.vidaMax = 1e7; Object.assign(e, { x: j.x + 1.5, z: j.z + 1, y: s.terreno.altura(j.x + 1.5, j.z + 1) }); }
    let bateu = 0; const v0 = e?.vida; const f0 = s.ferir; s.ferir = function (alvo, dano, de, ...r) { if (alvo === e && de === L) bateu++; return f0.call(this, alvo, dano, de, ...r); };
    for (let t = 0; t < 20 * 40; t++) { if (e && t % 10 === 0) { j.combateAte = s.tempo + 5; s.ferir(e, 1, j); } s.passo(0.05); }
    s.ferir = f0;
    ok(bateu > 0, `${tipo}: o Dário ataca o monstro que você está batendo (${bateu} golpes; fase ${L.ia?.fase}, a ${e ? Math.round(Math.hypot(L.x - e.x, L.z - e.z)) : '?'} m, vida ${e ? Math.round(v0 - e.vida) : '?'} tirada)`); if (e) s.inimigos.splice(s.inimigos.indexOf(e), 1); }
  let dirigiu = 0; for (let t = 0; t < 20 * 60; t++) { s.passo(0.05); if (L.veiculo === 'carrinho') dirigiu++; }
  ok(!dirigiu && !E.car, `${tipo}: 1 min depois, ele não subiu no carrinho nem voltou à caravana`);
  s.aliados(id, { acao: 'desistir' }); s.jogadores.delete(id);
}
REPUTACAO.tipos = ['cacada', 'dungeon', 'escolta'];
