// Keingeam não é ninja e aprende a seguir (André 2026-12-25: "ele não deveria saber onde eu tô... só se ele desse time" e "me
// segue aqui... eu vou lá para o spot de monstro, ele vai me seguir e vai me ajudar... eu quero fazer uma dungeon").
// Uso: node ferramentas/testes/keingeam-segue.mjs
import { ok, K, mundo, prontos } from './_keingeam-mundo-base.mjs';
import { DUNGEONS, TOTENS } from '../../shared/dados.js';
import { terraPe } from '../../shared/keingeam-palavra.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const cena = (dx = 300, time = false, nivel = 40) => {
  const W = mundo(), x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar(); const S = W.s, j = W.k.j; j.prog.nivel = nivel; Object.assign(j.prog.atr, { for: 200, int: 200, vit: 150 }); S.aplicarStatus(j); j.vida = j.vidaMax; W.k.repT = Infinity;
  const o = prontos(S, S.adicionarJogador('y', 'Yukmei', {}, { progresso: { nivel: 90, raca: K.raca } })); o.conta = 'y'; o.prog.raca = K.raca; o.prog.nivel = 90; Object.assign(o.prog.atr, { for: 200, int: 200, vit: 400 }); S.aplicarStatus(o); o.vida = o.vidaMax;
  o.x = j.x + dx; o.z = j.z; o.y = S.terreno.altura(o.x, o.z, 60); const P = W.k.cab.pessoa('y', 'Yukmei'); Object.assign(P, { amigo: true, apreco: 120, conhece: true }); j.amigos.set('y', 'Yukmei'); o.amigos.set(K.conta, K.nome);
  const junta = () => { j.time = o.time = { lider: o.id, membros: [o.id, j.id] }; (S.times ||= new Set()).add(o.time); }; if (time) junta();
  const ouviu = []; S.receberChat = (m) => { if (m.c === K.conta) ouviu.push(m.texto); }; S.aoChatAmiga = null; const mobs = S.inimigos.filter((e) => !e.morto); for (const e of mobs) { e._x = e.x; e.x += 9000; e.morto = true; e.renasce = Infinity; }
  const fala = (texto) => S.ouvirKeingeam({ c: 'y', nome: 'Yukmei', canal: 'pm', alvo: K.conta, texto });
  const poe = (x1, z1) => { o.x = x1; o.z = z1; o.y = S.terreno.altura(x1, z1, 60); };
  return { W, S, j, o, P, ouviu, fala, junta, poe, mobs, k: W.k };
};
// 1) fora do time e longe: pergunta ou manda time, e não sai do lugar por causa disso
{ const { W, k, o, P, fala, ouviu, junta, j } = cena(); fala('me ajuda a descarregar os packs'); for (let i = 0; i < 40 && !o.conviteTime; i++) W.segundos(1); ok(P.disse === 'ondeTime' && !k.junto && o.conviteTime?.de === j.id, `longe e sem time: ${ouviu.at(-1)}, e mandou o convite`);
  junta(); W.segundos(3); ok(k.junto?.tarefa === 'packs' && P.disse === 'ajudaPacks', 'entrou no time: agora sabe onde é, e vai'); }
{ const { W, k, P, fala, S, j, poe } = cena(); j.amigos.clear(); fala('vem aqui'); ok(P.disse === 'onde' && !k.junto, 'sem poder mandar time: pergunta onde'); const T = TOTENS.lista.find((t) => t.id === 'pouso_serra'); poe(T.x + 5, T.z); fala('tô no lugar das pedras tortas'); ok(P.disse === 'ondeNaoSei' && !k.junto, 'lugar que ele não conhece: diz que não sabe');
  j.x = T.x - 150; j.z = T.z; j.y = S.terreno.altura(j.x, j.z, 60); fala('tô no Pé da Serra'); ok(k.junto && k.disse.y?.nome === 'Pé da Serra', 'disse o lugar: vai para lá'); let m = 0; for (; m < 60 && !k.junto?.chegou; m++) W.segundos(3); ok(k.junto?.chegou && dist(S.jogadores.get('y'), j) < 14, `chegou lá e achou (${m * 3} s)`); }
{ const { W, k, P, fala, S, j, poe } = cena(); j.amigos.clear(); const T = TOTENS.lista.find((t) => t.id === 'pouso_serra'); poe(T.x + 400, T.z); j.x = T.x - 100; j.z = T.z; j.y = S.terreno.altura(j.x, j.z, 60); fala('vem aqui'); fala('tô no Pé da Serra'); let m = 0; for (; m < 60 && k.junto; m++) W.segundos(3); ok(!k.junto && P.disse === 'ondeNaoTeVi', 'mentiu o lugar: chega, não vê ninguém e pergunta (não adivinha)'); }
{ const { k, P, fala } = cena(30); fala('vem aqui'); ok(k.junto && /Sim$/.test(P.disse), 'à vista: vai sem perguntar'); }
// 2) me segue: vai atrás, luta no spot e para quando a pessoa manda
{ const { W, S, k, j, o, P, fala, ouviu, poe, mobs } = cena(120, true); fala('me segue aqui'); ok(P.disse === 'ajudaSeguir' && k.junto?.tarefa === 'seguir', `me segue: ${P.disse}`); let m = 0; for (; m < 40 && !k.junto?.chegou; m++) W.segundos(2); ok(k.junto?.chegou && dist(o, j) <= 12, `colou nele em ${m * 2} s`);
  let pior = 0; const x0 = o.x, z0 = o.z; for (let i = 1; i <= 60; i++) { poe(x0 - i * 3, z0); W.segundos(0.6); if (i > 8) pior = Math.max(pior, dist(o, j)); } W.segundos(5); ok(pior < 35 && dist(o, j) <= 12, `andou 180 m a 5 m/s: ele foi atrás (no máximo ${pior | 0} m, terminou a ${dist(o, j) | 0} m)`);
  const e = mobs.find((x) => !x.bm && !x.cr && !x.hc && x.tipo === 'puglin') || mobs[0]; Object.assign(e, { x: o.x + 8, z: o.z, y: o.y, morto: false, nivel: 60, vida: e.vidaMax - 1 }); if (e.casa) Object.assign(e.casa, { x: e.x, z: e.z }); e.ox = e.x; e.oz = e.z; const v = e.vida; W.segundos(15); ok(e.morto || e.vida < v, `ajudou no bicho 20 níveis acima dele em que a pessoa batia (${v | 0} para ${e.morto ? 0 : e.vida | 0})`);
  e.morto = true; fala('valeu'); ok(k.junto, 'só "valeu" não dispensa'); fala('pode parar'); ok(!k.junto && P.disse === 'ajudaLiberado', 'pode parar: volta para as coisas dele'); }
{ const { W, S, k, fala } = cena(30, true); fala('vem comigo'); W.segundos(8); ok(k.junto?.tarefa === 'seguir', 'vem comigo também vale'); S.time('y', { acao: 'desfazer' }); W.segundos(4); ok(!k.junto, 'o time acabou: para de seguir'); }
{ const { W, k, j } = cena(30, true); W.segundos(20); ok(!k.junto, 'sem pedir, ninguém é seguido'); j.prog.repA = null; }
{ const { j, k, P, fala } = cena(30, true); j.prog.repA = { tipo: 'cacada' }; fala('me segue'); ok(!k.junto && P.disse === 'ajudaNaoDaOcupado', 'no meio de uma missão: diz que está ocupado'); }
// 3) dungeon: a pessoa abre o selo, ele entra junto, fica com ela, luta e sai seguindo
{ const { W, S, k, j, o, fala } = cena(10, true, 60); S.bossKeingeam = () => false; fala('me segue, vamos fazer uma dungeon'); W.segundos(6); ok(k.junto?.tarefa === 'seguir', 'pediu para seguir até a dungeon');
  const G = DUNGEONS.find((d) => d.id === 'montanha'); const C = S.abrirCorrida(o, G); S.entrarNaDungeon(C, o); ok(j.corrida === C.id && j.caverna, 'entrou junto quando a pessoa abriu o selo'); let max = 0, dano = 0;
  for (let i = 0; i < 40; i++) { W.segundos(1); max = Math.max(max, dist(o, j)); } ok(max < 30, `a pessoa parada na entrada: ele fica com ela (até ${max | 0} m)`);
  // a pessoa anda sala por sala; o Keingeam vai atrás e luta com ela
  const ordem = S.ordemOndasKeingeam(C); for (const w of ordem) { const n = C.D.nos[w.no]; Object.assign(o, { x: n.x, z: n.z, y: n.y, vy: 0 }); for (let i = 0; i < 90 && !w.feita && !C.acabou; i++) { o.vida = o.vidaMax; o.morto = false; j.vida = Math.max(j.vida, j.vidaMax * 0.5); o.combateT = S.tempo; W.segundos(2); } }
  dano = Math.round(C.dano.get(K.id) || 0); ok(dano > 0, `lutou lá dentro (dano ${dano}, ${ordem.filter((w) => w.feita).length} de ${ordem.length} salas)`); ok(ordem.every((w) => w.feita), 'as salas foram vencidas com ele no time');
  for (let i = 0; i < 90 && j.corrida; i++) W.segundos(2); ok(!j.corrida && !j.caverna, 'abriu o baú e saiu'); ok(k.junto?.tarefa === 'seguir', 'lá fora continua seguindo'); }
// 4) a passagem para o Juncal (z 280 a 330) é chão que o mapa não numera: não é outra ilha, ele segue andando (ensaio 25/12)
{ const { W, S, k, j, o, fala, poe } = cena(20, true); poe(20, 328); S.leveParar(K.id, null); W.segundos(1); Object.assign(j, { x: 8, z: 290, y: S.terreno.altura(8, 290, 60) }); ok(terraPe(8, 292) === terraPe(319, 556), 'a passagem conta como a mesma terra'); fala('me segue'); for (let i = 0; i < 30 && !k.junto?.chegou; i++) W.segundos(1); ok(k.junto?.chegou && dist(o, j) < 15, `na passagem: chegou em mim (${dist(o, j) | 0} m)`); }
console.log('keingeam-segue: fim');
