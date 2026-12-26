// 2ª missão de Dungeon e os seus recrutas não vieram (André 2026-12-25: "normalmente já faz time automático com meus recrutas.
// Dessa vez não fez... veio o líder e o recruta dele, mas o meu nem apareceu. A gente tá fazendo em 3").
// O time da missão é sempre você, o líder aliado e um recruta de cada, também quando: a missão foi aceita ainda dentro de
// outra dungeon ou caído, os recrutas ficaram presos num time velho, ou saíram do time antes do selo.
// Uso: node ferramentas/testes/missao-aliado-recrutas.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, VOLTA_VILA, DUNGEONS } from '../../shared/index.js';
import { pontoDoTunel } from '../../shared/caverna.js';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
console.warn = () => {};
REPUTACAO.tipos = ['dungeon'];
const CONTA = 801;
const seg = (s, t) => { for (let i = 0; i < Math.round(t * 20); i++) s.passo(0.05); };

function mundo(clas = null) {
  const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(clas);
  const z = s.adicionarJogador('Z', 'Zé', undefined, { conta: 699 }); z.criando = false; Object.assign(z, { x: -900, z: -900 }); // o mundo sempre ligado
  for (const x of s.amigosIa) x.amigaEntrar?.('Z', false);
  return s;
}
function entrar(s, id) {
  const j = s.adicionarJogador(id, 'Yukmei', undefined, { conta: CONTA }); j.criando = false; j.ciente = true;
  for (const x of s.amigosIa) x.amigaEntrar?.(id, false);
  s.cobrarCla(j); s.entrarRecrutas(j); j.vidaMax = j.vida = 1e9;
  return j;
}
function comeco() {
  const s = mundo(), j = entrar(s, 'A'); s.soltarEntrada('A');
  Object.assign(j.prog, { nivel: 50, ouro: 500000 });
  const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); j.x = r.x + 1; j.z = r.z;
  s.cla('A', { acao: 'fundar', nome: 'Brasil' }); j.prog.cla.nv = 6;
  for (let i = 0; i < 2; i++) s.cla('A', { acao: 'recrutar', tier: 'veterano' });
  seg(s, 5);
  // cada clã aliado com um recruta (depois do reset eles começam só com o líder)
  const livres = s.amigosIa.filter((x) => x.amiga && !x.AMIGA.recruta && !x.amiga.time && !CLAS_NPC.some((K) => K.lider === x.AMIGA.id));
  for (const cid of ['chama', 'chama2']) { const x = livres.shift(); if (!x) break; s.clasNpc[cid].m = [{ id: x.AMIGA.id }]; x.AMIGA = { ...x.AMIGA, clanpc: cid }; } // cópia: a ficha da Cecília e do Dario é o molde de todo recruta contratado nas partidas seguintes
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

const aceitar = (s, j, cid) => { const e = s.aceitarMissaoRep(j, cid); if (e) throw new Error(`missão de ${cid} recusada: ${e}`); };
const quatro = (s, j, m) => {
  const meus = new Set(s.recrutasNoMundo(j).map((x) => x.amiga?.nome)), n = nomes(s, j);
  ok(!!j.corrida && n.length === 3 && n.filter((o) => meus.has(o)).length === 1, `${m}: você, o líder aliado e um recruta de cada (${n.join(', ') || 'ninguém'})`);
};

{ const { s, j } = comeco(); aceitar(s, j, 'chama'); abrir(s, j); quatro(s, j, 'missão normal'); }
{ // a 1ª falhou com ele lá dentro, e ele aceita a 2ª antes de sair
  const { s, j } = comeco(); aceitar(s, j, 'chama'); imortais(s, abrir(s, j)); const dg = j.prog.repA.dg;
  s.fimMissaoRep(j, false, 'teste');
  const M = s.missaoRep.bind(s), outra = DUNGEONS.find((D) => D.id !== dg && !['montanha'].includes(D.id)); // a 2ª em outra dungeon
  s.missaoRep = (a, cid, t) => { const m = M(a, cid, t); return m && cid === 'chama2' ? { ...m, dg: outra.id, lugar: outra.nome, x: outra.T.amostras[0].x, z: outra.T.amostras[0].z } : m; };
  aceitar(s, j, 'chama2'); seg(s, VOLTA_VILA.canal + 2);
  ok(s.naDungeon(j), 'aceitou dentro de outra dungeon: a viagem espera ele sair');
  s.sairDungeonPedido('A'); if (j.corrida) { for (const e of [...s.inimigos]) if (Math.hypot(e.x - j.x, e.z - j.z) < 15) s.ferir(e, 1e12, j); s.sairDungeonPedido('A'); }
  ok(!j.corrida, 'saiu da primeira'); seg(s, 3);
  const A = j.prog.repA; seg(s, VOLTA_VILA.canal); ok(Math.hypot(j.x - A.x, j.z - A.z) < 20, 'e saiu: é levado para a missão nova');
  abrir(s, j); quatro(s, j, 'aceitou dentro de outra dungeon');
}
{ // aceitou caído
  const { s, j } = comeco(); j.morto = true; j.vida = 0; j.renasce = 1e9; aceitar(s, j, 'chama'); seg(s, VOLTA_VILA.canal + 2);
  Object.assign(j, { morto: false, vida: 1e9, renasce: 0 }); seg(s, 2); abrir(s, j); quatro(s, j, 'aceitou caído');
}
{ // os recrutas presos num time velho, sem ele
  const { s, j } = comeco(), bs = s.recrutasNoMundo(j).map((x) => x.amiga), T = { lider: bs[0].id, membros: bs.map((b) => b.id) };
  if (j.time) s.sairDoTime(j, 'teste'); (s.times ||= new Set()).add(T); for (const b of bs) b.time = T;
  aceitar(s, j, 'chama'); abrir(s, j); quatro(s, j, 'recrutas presos num time velho');
}
{ // saíram do time entre o aceite e o selo
  const { s, j } = comeco(); aceitar(s, j, 'chama'); seg(s, VOLTA_VILA.canal + 1);
  for (const x of s.recrutasNoMundo(j)) if (x.amiga.time) s.sairDoTime(x.amiga, 'teste');
  abrir(s, j); quatro(s, j, 'recrutas fora do time na hora do selo');
}
process.exit(process.exitCode || 0);
