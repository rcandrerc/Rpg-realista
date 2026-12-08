// Coração de Cristal: 4 corridas inteiras do jeito que o André joga (André 2026-12-08: "testa a dungeon aí umas 3, 4 vezes,
// simulando o jogador entrando, saindo, tudo"; "tô aqui na sala preso, sem botão de sair da dungeon").
// Cada corrida: missão de clã aliado (o líder aliado e os recrutas dele no time), o herói usa o passe, desce o poço com o
// time e anda pelo app (posicaoCliente, 0,45 m por pacote) de sala em sala. Em toda sala com onda os monstros batem no
// time e os bots do time batem nos monstros. Depois:
//  1) mata o Titã e sai pelo botão Sair da dungeon: ele e o time saem pelo selo, no túnel, sem caverna nem corrida;
//  2) mata o Titã e espera: em 60 s o selo leva todos para fora;
//  3) cai uma vez numa sala (renasce na fogueira, lá dentro), tenta sair em luta (recusado), sai no meio da corrida pelo
//     botão, volta pelo selo de graça (mesma corrida), desce o poço de novo e termina;
//  4) a corrida perdida (todo mundo sem renascimento) tira o herói pelo selo; o botão fora da dungeon não faz nada.
// Uso: node ferramentas/testes/coracao-cristal-corridas.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, DUNGEONS, CORRIDA } from '../../shared/index.js';
import { noDungeon } from '../../shared/dungeon.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const def = DUNGEONS.find((o) => o.id === 'cristal');
const seg = (s, t) => { for (let i = 0; i < Math.round(t * 20); i++) s.passo(0.05); };
const fora = (s, b) => !s.naDungeon(b) && !b.caverna && !b.corrida;
// bot do time saiu: sem caverna nem corrida, junto do herói (ele segue o líder; colado na boca ainda conta como grade)
const botFora = (s, b, j) => !b.caverna && !b.corrida && Math.hypot(b.x - j.x, b.z - j.z) < 15 && (b.y || 0) > (j.y || 0) - 2;

function abrir(conta, recrutas = 0) {
  const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
  const j = s.adicionarJogador('J', 'Herói', undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = 77;
  for (const x of s.amigosIa) x.amigaEntrar?.('J', false);
  if (recrutas) { // como o André: o clã dele e os recrutas no time ("eu vim com meus dois")
    j.prog.ouro = 500000; const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); j.x = r.x + 1; j.z = r.z;
    s.cla('J', { acao: 'fundar', nome: 'Brasil' }); j.prog.cla.nv = 6;
    for (let i = 0; i < recrutas; i++) s.cla('J', { acao: 'recrutar', tier: 'veterano' });
    for (const x of s.recrutasNoMundo(j)) { x.amiga.x = j.x + 1; x.amiga.z = j.z; x.amiga.prog && (x.amiga.prog.nivel = 70); s.time('J', { acao: 'convidar', com: x.amiga.id }); }
  }
  seg(s, 20);
  REPUTACAO.tipos = ['dungeon'];
  s.aceitarMissaoRep(j, 'chama'); const A = j.prog.repA;
  if (A.dg !== 'cristal') { A.dg = 'cristal'; A.lugar = def.nome; }
  seg(s, 15);
  s.levarAoSeloMissaoRep(j, def, A); seg(s, 2);
  s.item?.('J', { acao: 'usar_passe' });
  const D = s.gradeDungeon('cristal');
  const c0 = s.pontoNoSalao(D, D.nos[0], 0, 0.3); Object.assign(j, { x: c0.x, y: c0.y, z: c0.z });
  seg(s, 20);
  const C = s.corridas?.get(j.corrida);
  const time = () => [...C.membros].map((id) => s.jogadores.get(id)).filter((b) => b && b !== j);
  return { s, j, D, C, time };
}
function descer({ s, j, D, time }) {
  const P = D.poco; Object.assign(j, { x: P.desce.x, y: P.desce.y, z: P.desce.z }); seg(s, 3);
  return { heroi: Math.hypot(j.x - P.chega.x, j.z - P.chega.z) < 3, bots: time().filter((b) => s.naDungeon(b)).length, de: time().length };
}
// anda pelo app até o nó `ate` (índice em D.nos); em cada sala com onda espera a luta e confere quem bateu em quem
function andar(R, de, ate, st) {
  const { s, j, D, C, time } = R;
  let x = j.x, z = j.z;
  for (let k = de; k <= ate; k++) {
    const n = D.nos[k], L = Math.hypot(n.x - x, n.z - z), passos = Math.ceil(L / 0.45), x0 = x, z0 = z;
    for (let p = 1; p <= passos; p++) {
      x = x0 + (n.x - x0) * p / passos; z = z0 + (n.z - z0) * p / passos;
      const c = noDungeon(D, x, z); if (!c) { st.recusas++; continue; }
      s.tempo += 0.1; s.posicaoCliente('J', { x, y: c.y, z, ry: 0, c: j.corrSeq || 0 });
      s.passo(0.05); s.passo(0.05);
      if (Math.hypot(j.x - x, j.z - z) > 1.5) st.recusas++;
      if (!s.naDungeon(j) || !j.caverna) st.saiu++;
    }
    const onda = C.ondas.find((w) => w.no === k && !w.chefe);
    if (onda && !st.feitas.has(k)) { st.feitas.add(k);
      const vida0 = [j, ...time()].reduce((a, b) => a + b.vida, 0), dano0 = time().reduce((a, b) => a + (C.dano.get(b.id) || 0), 0);
      seg(s, 20);
      const levou = vida0 - [j, ...time()].reduce((a, b) => a + b.vida, 0), deu = time().reduce((a, b) => a + (C.dano.get(b.id) || 0), 0) - dano0;
      if (levou <= 0) st.mobsParados.push(k); if (deu <= 0) st.botsParados.push(k);
      st.salas++;
      for (const e of [...C.mobs]) if (!e.morto && e !== C.chefe) s.ferir(e, 1e9, j);
      for (const b of [j, ...time()]) if (!b.morto) b.vida = b.vidaMax; // cura para a próxima sala
    }
    seg(s, 4);
  }
}
function rodada(nome, conta, fim, recrutas = 0) {
  console.log(`--- corrida ${nome}`);
  const R = abrir(conta, recrutas), { s, j, C, time } = R;
  ok(!!C && time().length >= 1, `${nome}: a corrida abriu com o time (${time().map((b) => b.nome).join(', ')})`);
  const d = descer(R);
  ok(d.heroi && d.bots === d.de, `${nome}: o poço levou o herói e o time (${d.bots} de ${d.de})`);
  j.vida = j.vidaMax = 4e6; for (const b of time()) b.vida = b.vidaMax = 4e6;
  const st = { feitas: new Set(), recusas: 0, saiu: 0, salas: 0, mobsParados: [], botsParados: [] };
  fim(R, st);
  return R;
}
const conferirSalas = (nome, st, n) => {
  ok(st.recusas === 0 && st.saiu === 0, `${nome}: andou sem passo recusado e sem sair da dungeon`);
  ok(st.salas === n && !st.mobsParados.length, `${nome}: os monstros atacaram em todas as ${st.salas} salas com onda (parados em ${st.mobsParados.join(', ') || 'nenhuma'})`);
  ok(!st.botsParados.length, `${nome}: os bots do time lutaram em todas (parados em ${st.botsParados.join(', ') || 'nenhuma'})`);
};
const ultimo = (D) => D.nos.length - 1;
const ondasNormais = (C) => C.ondas.filter((w) => !w.chefe).length;

// 1) vitória e botão Sair da dungeon
rodada('1 (vitória + botão Sair)', 811, (R, st) => {
  const { s, j, D, C, time } = R;
  andar(R, 1, ultimo(D), st); conferirSalas('1', st, ondasNormais(C));
  ok(!!C.chefe, '1: o Titã acordou');
  s.ferir(C.chefe, 1e12, j); seg(s, 2);
  ok(C.sairEm != null, '1: vitória contada');
  seg(s, 8); // a luta acaba (fora de combate)
  s.sairDungeonPedido('J'); seg(s, 1);
  ok(fora(s, j), `1: o botão tirou o herói (no túnel, y ${j.y.toFixed(1)})`);
  ok(time().every((b) => botFora(s, b, j)), '1: o time saiu junto');
  ok(!s.corridas.has(C.id) || C.sairEm != null, '1: a corrida terminou');
  seg(s, 60); ok(!s.corridas.has(C.id), '1: a corrida foi fechada');
}, 2);
// 2) vitória e espera: o selo leva todos para fora em CORRIDA.sair s
rodada('2 (vitória + espera)', 812, (R, st) => {
  const { s, j, D, C, time } = R;
  andar(R, 1, ultimo(D), st); conferirSalas('2', st, ondasNormais(C));
  s.ferir(C.chefe, 1e12, j);
  seg(s, CORRIDA.sair + 2);
  ok(fora(s, j) && time().every((b) => botFora(s, b, j)) && !s.corridas.has(C.id), `2: em ${CORRIDA.sair} s o selo levou todos para fora`);
}, 2);
// 3) queda, sair no meio, voltar de graça e terminar
rodada('3 (queda + sair no meio + voltar)', 813, (R, st) => {
  const { s, j, D, C, time } = R;
  andar(R, 1, 6, st);
  ok(C.fog != null, `3: fogueira acesa (nó ${D.fogueiras?.[C.fog] ?? C.fog})`);
  j.vida = 0; s.morrer(j); seg(s, 15);
  ok(!j.morto && j.corrida === C.id && s.naDungeon(j), '3: caiu e renasceu lá dentro, na fogueira');
  j.vida = j.vidaMax;
  // em luta: monstro vivo do lado (a mesma regra do app para mostrar o botão)
  const e = s.inimigos.find((x) => !x.morto); const guard = { x: e.x, y: e.y, z: e.z };
  Object.assign(e, { x: j.x + 3, y: j.y, z: j.z }); s.sairDungeonPedido('J');
  ok(s.naDungeon(j) && j.corrida === C.id, '3: com monstro vivo do lado o botão não tira (avisa para sair quando a luta acabar)');
  Object.assign(e, guard); seg(s, 1); s.sairDungeonPedido('J'); seg(s, 1);
  ok(fora(s, j), '3: fora de luta o botão tirou o herói no meio da corrida');
  seg(s, 5);
  ok(s.corridas.has(C.id), '3: a corrida segue aberta (ele pode voltar)');
  s.levarAoSeloMissaoRep(j, def, j.prog.repA); seg(s, 2);
  const passes = JSON.stringify(j.prog.mochila);
  s.item?.('J', { acao: 'usar_passe' }); seg(s, 1);
  ok(!!j.caverna, '3: voltou pelo selo');
  ok(JSON.stringify(j.prog.mochila) === passes, '3: sem gastar outro passe');
  const c0 = s.pontoNoSalao(D, D.nos[0], 0, 0.3); Object.assign(j, { x: c0.x, y: c0.y, z: c0.z }); seg(s, 3);
  ok(j.corrida === C.id, '3: de volta na mesma corrida');
  const d = descer(R); ok(d.heroi, '3: desceu o poço de novo');
  j.vida = j.vidaMax = 4e6; for (const b of time()) b.vida = b.vidaMax = 4e6;
  andar(R, 1, ultimo(D), st);
  ok(st.recusas === 0 && st.saiu === 0, '3: andou até o Coração sem passo recusado');
  ok(st.salas === ondasNormais(C) && !st.mobsParados.length && !st.botsParados.length, `3: monstros e bots lutaram em todas as salas, antes e depois de voltar (${st.salas} salas; parados ${[...st.mobsParados, ...st.botsParados].join(', ') || 'nenhuma'})`);
  s.ferir(C.chefe, 1e12, j); seg(s, 10); s.sairDungeonPedido('J'); seg(s, 1);
  ok(fora(s, j), '3: venceu e saiu pelo botão');
}, 2);
// 4) corrida perdida: todo mundo sem renascimento, o herói sai pelo selo; o botão lá fora não faz nada
rodada('4 (corrida perdida)', 814, (R, st) => {
  const { s, j, D, C, time } = R;
  andar(R, 1, 3, st);
  C.mortes ||= new Map();
  for (const b of time()) C.mortes.set(b.id, CORRIDA.vidas + 1);
  for (const b of time()) { b.vida = 0; s.morrer(b); }
  C.mortes.set('J', CORRIDA.vidas); j.vida = 0; s.morrer(j); seg(s, 20);
  ok(!s.corridas.has(C.id), '4: a corrida acabou sem vitória');
  ok(!j.caverna && !s.naDungeon(j), '4: o herói ficou fora da dungeon');
  const x = j.x, z = j.z; s.sairDungeonPedido('J'); seg(s, 0.5);
  ok(Math.hypot(j.x - x, j.z - z) < 3, '4: fora da dungeon o botão não teleporta');
});
