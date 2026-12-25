// Caiu na dungeon e voltou sozinho (André 2026-12-25: "fui fazer a missão da dungeon... na hora que eu entrei, tive um
// desconect. Quando eu voltei, só tava eu. Não veio meus bots, não veio o bot do Dário também").
// Missão de Dungeon do Dário com 2 recrutas seus e o recruta dele. A internet cai na entrada ou no meio da corrida, e ele
// volta: na hora (sessão nova), depois de 2 min (fora do mundo) ou depois de um reinício do servidor. Sempre: o time inteiro
// lá dentro com ele, a mesma corrida (ondas feitas e contador), e a missão ainda conta na vitória. Também: caiu na contagem
// do teleporte, religou na mesma sessão sem saber que entrou, e não voltou no prazo.
// Segue a ordem do servidor (server/index.js onJoin/onLeave). Uso: node ferramentas/testes/dungeon-queda.mjs
import { relogio } from './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, TIME, VOLTA_VILA, DUNGEONS, progressoValido } from '../../shared/index.js';
import { pontoDoTunel } from '../../shared/caverna.js';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
console.warn = () => {};
REPUTACAO.tipos = ['dungeon'];
const CONTA = 801, copia = (o) => JSON.parse(JSON.stringify(o));
const seg = (s, t) => { for (let i = 0; i < Math.round(t * 20); i++) s.passo(0.05); };
const lider = (s) => s.amigosIa.find((x) => x.AMIGA.id === CLAS_NPC.find((K) => K.id === 'chama').lider)?.amiga;

function mundo(clas = null) {
  const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(clas);
  const z = s.adicionarJogador('Z', 'Zé', undefined, { conta: 699 }); z.criando = false; Object.assign(z, { x: -900, z: -900 }); // o mundo sempre ligado
  for (const x of s.amigosIa) x.amigaEntrar?.('Z', false);
  return s;
}
// o onJoin do servidor; velho = a sessão que ainda estava no mundo
function entrar(s, id, prog, { velho = null, times = null, corridas = null } = {}) {
  const j = s.adicionarJogador(id, 'Yukmei', undefined, { conta: CONTA, progresso: prog }); j.criando = false; j.ciente = true;
  if (!velho) s.voltarAoTime(j, times);
  if (velho) { s.passarTime?.(velho, id); s.ausentarDaCorrida?.(s.jogadores.get(velho)); }
  s.voltarACorrida?.(j, corridas);
  s.protegerEntrada(id);
  for (const x of s.amigosIa) x.amigaEntrar?.(id, false);
  s.cobrarCla(j); s.entrarRecrutas(j);
  if (velho) { s.trocarSessao(velho, id); s.removerJogador(velho); }
  j.vidaMax = j.vida = 1e9;
  return j;
}
function sair(s, id) { // o onLeave, depois dos 20 s de espera
  const j = s.jogadores.get(id); s.guardarPosicao(j);
  s.sairRecrutas(j); for (const x of s.amigosIa) x.amigaSair(id); s.removerJogador(id);
  return progressoValido(copia(j.prog));
}
function comeco() {
  const s = mundo(), j = entrar(s, 'A', null); s.soltarEntrada('A');
  Object.assign(j.prog, { nivel: 50, ouro: 500000 });
  const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); j.x = r.x + 1; j.z = r.z;
  s.cla('A', { acao: 'fundar', nome: 'Brasil' }); j.prog.cla.nv = 6;
  for (let i = 0; i < 2; i++) s.cla('A', { acao: 'recrutar', tier: 'veterano' });
  seg(s, 5);
  const err = s.aceitarMissaoRep(j, 'chama');
  if (err) throw new Error('missão recusada: ' + err);
  return { s, j };
}
// pisa no túnel: o líder aliado leva o time ao selo e a corrida abre
function abrir(s, j) {
  seg(s, VOLTA_VILA.canal + 1);
  const D = DUNGEONS.find((o) => o.id === j.prog.repA.dg), p = pontoDoTunel(Math.min(2, D.porta - 1), 0, D.T);
  Object.assign(j, { x: p.x, y: p.y, z: p.z, vy: 0, chao: true, cliente: null });
  for (let i = 0; i < 200 && !j.corrida; i++) s.passo(0.05);
  return s.corridas?.get(j.corrida);
}
const imortais = (s, C) => { for (const id of C.membros) { const b = s.jogadores.get(id); if (b) b.vida = b.vidaMax = 1e9; } };
const nomes = (s, j) => [...s.jogadores.values()].filter((b) => b !== j && b.corrida && b.corrida === j.corrida && s.naDungeon(b)).map((b) => b.nome);

for (const onde of ['entrada', 'meio']) for (const volta of ['na hora', 'em 2 min', 'reinício']) {
  const T = `${onde}, volta ${volta}`;
  let { s, j } = comeco(), C = abrir(s, j);
  const quantos = C ? C.membros.size : 0;
  if (!C || quantos < 3) { ok(false, `${T}: a corrida abriu com o time (${quantos})`); continue; }
  imortais(s, C);
  if (onde === 'meio') { // a 1ª onda morre
    seg(s, 8); const w = C.ondas[0], n = C.D.nos[w.no]; Object.assign(j, { x: n.x, z: n.z, y: n.y });
    for (let i = 0; i < 1200 && (!w.feita || w.vivos?.size || w.fila?.length); i++) { for (const e of [...C.mobs]) if (!e.morto) s.ferir(e, 1e12, j); s.passo(0.05); }
  } else seg(s, 0.5);
  const antes = { mortos: C.mortos | 0, feitas: C.ondas.filter((w) => w.feita).length, x: j.x, z: j.z, cr: C.id };
  let prog;
  if (volta === 'na hora') { s.guardarPosicao(j); prog = progressoValido(copia(j.prog)); seg(s, 5); j = entrar(s, 'B', prog, { velho: 'A' }); }
  if (volta === 'em 2 min') {
    seg(s, 20); prog = sair(s, 'A'); seg(s, 120);
    ok(s.corridas.has(C.id), `${T}: a corrida esperou`);
    j = entrar(s, 'B', prog);
  }
  if (volta === 'reinício') {
    s.guardarPosicao(j); s.marcarTimeRecrutas(j);
    prog = progressoValido(copia(j.prog)); const times = copia(s.timesParaSalvar()), corridas = copia(s.corridasParaSalvar?.() || []);
    const clas = copia(s.clasNpcParaSalvar?.() ?? s.clasNpc);
    relogio.andar(60e3); s = mundo(clas);
    seg(s, 3); j = entrar(s, 'B', prog, { times, corridas });
  }
  seg(s, 20); s.soltarEntrada('B'); // a tela de carregamento
  seg(s, 10);
  const C2 = s.corridas?.get(j.corrida);
  ok(!!C2 && s.naDungeon(j) && (volta === 'reinício' || C2.id === antes.cr), `${T}: voltou para dentro da mesma corrida`);
  ok(nomes(s, j).length === quantos - 1, `${T}: o time inteiro com ele (${nomes(s, j).length} de ${quantos - 1}: ${nomes(s, j).join(', ')})`);
  const L = lider(s); ok(!!j.time && L.time === j.time, `${T}: o Dário segue no time`);
  if (!C2) continue;
  imortais(s, C2);
  ok((C2.mortos | 0) >= antes.mortos && C2.ondas.filter((w) => w.feita).length >= antes.feitas, `${T}: ondas e contador guardados (${C2.mortos | 0} mortos, antes ${antes.mortos})`);
  if (volta !== 'reinício') ok(Math.hypot(j.x - antes.x, j.z - antes.z) < 3, `${T}: no mesmo lugar`);
  const w = C2.ondas.find((o) => o.chefe); C2.mortos = 9999; if (!w.feita) s.nascerOnda(C2, w); s.ferir(C2.chefe, 1e15, j); seg(s, 1);
  ok(!j.prog.repA && s.feitasHojeRep(j).f.chama === 'ok', `${T}: venceu e a missão contou`);
}

{ // o servidor reiniciou com o chefe de pé (André 2026-12-25: "eu tava no boss já, veio o reset... a quantidade caiu de 60 para 46"):
  // volta com o caminho feito, o chefe nasce de novo e o contador não muda, mesmo voltando antes dos bots
  let { s, j } = comeco(); const C = abrir(s, j); imortais(s, C);
  for (const w of C.ondas) if (!w.chefe) w.feita = true;
  C.mortos = s.minMobsCorrida(C) + 2; const chefe = C.ondas.find((o) => o.chefe), n = C.D.nos[chefe.no], tot = s.totalMobsCorrida(C), min = s.minMobsCorrida(C);
  Object.assign(j, { x: n.x + n.r * 0.6, z: n.z, y: n.y }); seg(s, 12); ok(!!C.chefe, 'o chefe nasceu');
  s.guardarPosicao(j); s.marcarTimeRecrutas(j);
  const prog = progressoValido(copia(j.prog)), times = copia(s.timesParaSalvar()), corridas = copia(s.corridasParaSalvar()), clas = copia(s.clasNpcParaSalvar?.() ?? s.clasNpc);
  relogio.andar(60e3); s = mundo(clas); seg(s, 3); j = entrar(s, 'B', prog, { times, corridas });
  const C2 = s.corridas?.get(j.corrida); ok(!!C2 && s.totalMobsCorrida(C2) === tot && s.minMobsCorrida(C2) === min && C2.mortos >= min, `reinício no chefe: contador igual (${C2?.mortos} mortos, ${min} de ${tot})`);
  seg(s, 20); ok(!C2.chefe, 'com a tela carregando o chefe não nasce'); s.soltarEntrada('B'); seg(s, 3); ok(!C2.chefe, 'uns segundos de calma ao aparecer');
  seg(s, 12); ok(!!C2.chefe && Math.hypot(j.x - n.x, j.z - n.z) < n.r + 4, 'e o chefe volta, com ele na sala do chefe');
}
{ // caiu na contagem "Viajando para...": antes ninguém era levado
  const { s, j } = comeco(); seg(s, 3); s.guardarPosicao(j);
  const n = entrar(s, 'B', progressoValido(copia(j.prog)), { velho: 'A' }); seg(s, 20); s.soltarEntrada('B'); seg(s, VOLTA_VILA.canal + 3);
  const A = n.prog.repA; ok(Math.hypot(n.x - A.x, n.z - A.z) < 20 && Math.hypot(lider(s).x - A.x, lider(s).z - A.z) < 40, 'caiu na contagem: ela recomeça e leva você e o Dário');
  const C = abrir(s, n); ok(!!C && nomes(s, n).length >= 2, `e a dungeon abre com o time (${nomes(s, n).join(', ')})`);
}
{ // a entrada aconteceu com a internet caída e ele religou na mesma sessão: o app recebe a entrada de novo
  const { s, j } = comeco(), C = abrir(s, j); j.vivoT = s.tempo - 5; seg(s, 5); s.eventos = [];
  s.religouNaCorrida?.(j);
  ok(s.eventos.some((e) => e.t === 'vila' && e.id === 'A' && e.dg === C.dg) && s.naDungeon(j), 'religou sem saber que entrou: o app é levado para dentro');
  j.vivoT = s.tempo; seg(s, 10); s.eventos = []; j.vivoT = s.tempo - 3; s.religouNaCorrida?.(j);
  ok(!s.eventos.some((e) => e.t === 'vila'), 'engasgo no meio da corrida: não tira ele do lugar');
}
{ // não voltou no prazo: a corrida acaba e os bots saem, ninguém fica preso lá embaixo
  const { s, j } = comeco(), C = abrir(s, j); imortais(s, C); const bots = [...C.membros].filter((id) => id !== 'A');
  const prog = sair(s, 'A'); seg(s, TIME.ausencia + 90);
  ok(!s.corridas.has(C.id) && bots.every((id) => !s.naDungeon(s.jogadores.get(id))), 'não voltou no prazo: a corrida acaba e os bots saem da dungeon');
  const n = entrar(s, 'B', prog); s.soltarEntrada('B'); seg(s, 3); ok(!s.naDungeon(n) || nomes(s, n).length >= 2, 'voltou depois: nunca entra sozinho');
}
