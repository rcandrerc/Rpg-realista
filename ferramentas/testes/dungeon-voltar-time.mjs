// Líder volta pelo selo e traz o time (André 2026-12-14: "usei o passe, entrei... saí da dungeon sem concluir... chamei o
// jogador que tava faltando e botei pra entrar de novo na dungeon. Quando eu botei de novo pra entrar, só entrou eu
// sozinho, em vez de chamar todos"). A corrida abandonada segue aberta CORRIDA.esvazia s para o time voltar de graça; o
// selo levava de volta só quem usou, e o time (os bots saem junto com o último jogador) ficava lá fora.
// Aqui, em todas as 6 dungeons: o herói abre o selo com o passe e o time (2 recrutas) entra; ele sai no meio pelo botão
// Sair (os recrutas vêm junto), recruta mais um, chama para o time e usa o selo de novo: os 3 recrutas aparecem com ele na
// fogueira, na mesma corrida, sem gastar passe. Depois, deixando a corrida esvaziar, o selo abre uma corrida nova com todos.
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, DUNGEONS, CORRIDA } from '../../shared/index.js';
import { pontoDoTunel } from '../../shared/caverna.js';
import { guardar, contar } from '../../shared/progresso.js';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const seg = (s, t) => { for (let i = 0; i < Math.round(t * 20); i++) s.passo(0.05); };
console.warn = () => {};

for (const def of DUNGEONS) {
  const ID = def.id;
  const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
  const j = s.adicionarJogador('J', 'Yukmei', undefined, { conta: 900 }); j.criando = false; j.ciente = true; j.prog.nivel = 100;
  for (const x of s.amigosIa) x.amigaEntrar?.('J', false);
  j.prog.ouro = 500000; const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); j.x = r.x + 1; j.z = r.z;
  s.cla('J', { acao: 'fundar', nome: 'Brasil' }); j.prog.cla.nv = 6;
  for (let i = 0; i < 3; i++) s.cla('J', { acao: 'recrutar', tier: 'veterano' });
  const recs = s.recrutasNoMundo(j).map((x) => x.amiga), novo = recs[2]; // o 3º fica fora do time: é o que "tava faltando"
  for (const b of recs.slice(0, 2)) { b.x = j.x + 1; b.z = j.z; s.time('J', { acao: 'convidar', com: b.id }); }
  seg(s, 10);
  ok(j.time?.membros.length === 3, `${ID}: time do herói com 2 recrutas`);
  const pk = def.passe.k; guardar(j.prog.mochila, { k: pk, n: 3 });
  const noSelo = () => {
    const o = pontoDoTunel(def.porta - 1.5, 0, def.T);
    for (const id of j.time.membros) { const b = s.jogadores.get(id); Object.assign(b, { x: o.x + (b === j ? 0 : 1), y: o.y, z: o.z, vy: 0, chao: true }); }
    j.cliente = null; seg(s, 0.5);
  };
  const passes = () => contar(j.prog.mochila, pk);
  const todosNa = (C) => j.time.membros.every((id) => { const b = s.jogadores.get(id); return b.corrida === C.id && !!b.caverna && s.naDungeon(b); });

  noSelo();
  s.item('J', { acao: 'usar_passe' }); seg(s, 1);
  const C = s.corridas?.get(j.corrida);
  ok(!!C && todosNa(C) && passes() === 2, `${ID}: o passe levou o time inteiro (${j.time.membros.length}) para dentro`);
  if (!C) continue;
  for (const e of [...C.mobs]) if (!e.morto) s.ferir(e, 1e12, j);
  s.sairDungeonPedido('J'); seg(s, 1);
  const fora = j.time.membros.map((id) => s.jogadores.get(id)).filter((b) => !s.naDungeon(b));
  ok(fora.length === 3 && s.corridas.has(C.id), `${ID}: saiu no meio pelo botão, o time veio junto (${fora.length} fora) e a corrida segue aberta`);
  // chama quem estava faltando
  novo.x = j.x + 1; novo.z = j.z; s.time('J', { acao: 'convidar', com: novo.id }); seg(s, 2);
  ok(j.time.membros.length === 4, `${ID}: chamou o recruta que faltava (time de ${j.time.membros.length})`);
  noSelo();
  s.item('J', { acao: 'usar_passe' }); seg(s, 1);
  ok(j.corrida === C.id && todosNa(C), `${ID}: voltou pelo selo e o time inteiro (com o novo) entrou junto na mesma corrida (${j.time.membros.filter((id) => s.naDungeon(s.jogadores.get(id))).length} de ${j.time.membros.length} lá dentro)`);
  ok(passes() === 2, `${ID}: voltar para a corrida do time não gastou passe`);
  ok(C.membros.has(novo.id), `${ID}: o novo entrou no grupo da corrida`);
  // abandona de vez: sai, espera esvaziar e abre outra com o passe
  for (const e of [...C.mobs]) if (!e.morto) s.ferir(e, 1e12, j);
  s.sairDungeonPedido('J'); seg(s, CORRIDA.esvazia + 2);
  ok(!s.corridas.has(C.id), `${ID}: abandonada (ninguém lá dentro por ${CORRIDA.esvazia} s), a corrida reinicia`);
  noSelo();
  s.item('J', { acao: 'usar_passe' }); seg(s, 1);
  const C2 = s.corridas?.get(j.corrida);
  ok(!!C2 && C2 !== C && todosNa(C2) && passes() === 1, `${ID}: o passe seguinte abriu uma corrida nova e levou o time inteiro`);
}
