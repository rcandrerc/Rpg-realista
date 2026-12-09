// Escolta de pack (missão de clã aliado) conclui NA HORA da entrega (André 2026-12-09: "depois da escolta do pack às vezes
// demora muito tempo até a missão finalizar... fico uns 2 a 3 minutos lá esperando sem saber se bugou").
// A causa: a missão só acabava quando a caravana do clã inteira acabava (fimCaravanaNpc), e isso só roda no passo do clã
// bot, uma vez por minuto (passoClasNpc). Antes disso ainda esperava descarregar TODOS os packs do carrinho: sem recruta, o
// líder leva um por vez nas costas; com recruta, eles vêm andando de trás para descarregar. Agora: o primeiro pack entregue
// no mercador (a mesma regra de antes: K.entregues > 0) já cumpre a missão; o clã termina de descarregar sozinho.
// Roda as duas formas (clã sem recruta, como depois do reset, e clã com 2 recrutas) de ponta a ponta.
// Uso: node ferramentas/testes/escolta-fim-na-hora.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, CLA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const novo = (id, nv, conta) => { const j = s.adicionarJogador(id, 'Herói ' + id, undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = nv; j.vida = j.vidaMax = 1e9; for (const x of s.amigosIa) x.amigaEntrar?.(id, false); return j; };
novo('Z', 1, 699);
const C = CLAS_NPC.find((K) => K.id === 'chama'), L = s.amigosIa.find((y) => y.AMIGA.id === C.lider).amiga;
const L0 = { x: L.x, z: L.z };
const avisos = [];
const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para) avisos.push(e.para + ': ' + e.texto); return ev0(e); };
REPUTACAO.tipos = ['escolta'];

function rodada(id, conta, comRecrutas) {
  if (L.time) s.time(L.time.lider, { acao: 'expulsar', com: L.id });
  if (L.morto) Object.assign(L, { morto: false, vida: L.vidaMax });
  Object.assign(L, { x: L0.x, z: L0.z, y: s.terreno.altura(L0.x, L0.z), caverna: null, corrida: null, veiculo: null });
  const E = s.clasNpc.chama; E.car = null; E.nv = 1; E.bau = Array(CLA.bauCla).fill(null); E.carT = s.tempo + 1e6;
  if (!comRecrutas) E.m.length = 0;
  L.prog.carrinho = null; L.prog.pack = null; L.prog.mochila = L.prog.mochila.map((o) => (o?.k === 'carrinho' || o?.k === 'galao' ? null : o)); L.prog.nivel = 40;
  const j = novo(id, 40, conta); j.x = L.x + 3; j.z = L.z; j.y = s.terreno.altura(j.x, j.z);
  s.aliados(id, { acao: 'aceitar', cla: 'chama' });
  const K = E.car;
  ok(j.prog.repA?.tipo === 'escolta' && K?.missao === 1 && (!comRecrutas || K.membros.length >= 2), `${id}: aceitou a escolta (${K?.membros?.length | 0} recruta(s) na caravana)`);
  let tEntrega = 0, tFim = 0, tChegou = 0;
  for (let t = 0; t < 20 * 3700 && j.prog.repA; t++) {
    const d = Math.hypot(L.x - j.x, L.z - j.z); if (d > 6) { const k = Math.min(d - 6, 9 * 0.05) / d; j.x += (L.x - j.x) * k; j.z += (L.z - j.z) * k; j.y = s.terreno.altura(j.x, j.z, 60); }
    if (!tChegou && K.fase === 'entregar') tChegou = s.tempo;
    if (!tEntrega && (K.entregues | 0) > 0) tEntrega = s.tempo;
    for (const e of s.inimigos) if (!e.morto && e.sp?.missao === 'rep:' + id) s.ferir(e, 1e9, j); // o jogador defende o carrinho
    s.passo(0.05);
  }
  tFim = s.tempo;
  const espera = tEntrega ? tFim - tEntrega : Infinity;
  ok(!j.prog.repA && j.prog.repM.f.chama === 'ok', `${id}: missão cumprida (${avisos.filter((a) => a.startsWith(id + ': Missão')).join(' | ')})`);
  ok(tEntrega > 0 && espera <= 2, `${id}: conclui na hora da 1ª entrega (chegou no mercador ${tChegou ? Math.round(tEntrega - tChegou) + ' s antes da entrega' : '?'}, missão acabou ${Math.round(espera * 10) / 10} s depois da entrega; antes esperava a caravana inteira e o passo de 1 min do clã)`);
  ok(!L.time, `${id}: o líder saiu do seu time`);
  // o clã termina a caravana sozinho (descarrega o resto e volta às ordens): nada fica preso
  const ouro0 = K.ouro | 0, ent0 = K.entregues | 0;
  for (let t = 0; t < 20 * 400 && s.clasNpc.chama.car === K; t++) s.passo(0.05);
  ok(s.clasNpc.chama.car !== K && !L.ia?.caravana, `${id}: depois, a caravana do clã termina sozinha (${K.entregues}/${K.feitos} packs entregues, +${(K.ouro | 0) - ouro0} de ouro depois da missão; ${ent0} na hora)`);
  ok(!s.jogadores.get(id).prog.repA && s.jogadores.get(id).prog.repM.f.chama === 'ok', `${id}: e a missão continua cumprida (não falha depois)`);
  s.jogadores.delete(id);
  s.clasNpc.chama.car = null; delete (s.jogadores.get('Z')?.prog || {}).repM;
}

rodada('E1', 701, false);
// segundo dia: outro jogador, clã com recrutas (eles descarregam o carrinho)
{
  const E = s.clasNpc.chama;
  for (let i = 0; i < 2; i++) { const m = sortearRecruta(Math.random, CLA.tiers[0], 40, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
  rodada('E2', 702, true);
}
