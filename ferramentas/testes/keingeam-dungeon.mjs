// Keingeam jogador, dungeon e boss (parte 7): faz o passe, abre o selo, vence a dungeon, abre o baú e sai; e derrota um boss de
// mundo que ele aguenta. Pelos botões do jogador.
// Uso: node ferramentas/testes/keingeam-dungeon.mjs
import { ok, K, mundo } from './_keingeam-mundo-base.mjs';
import { REPUTACAO } from '../../shared/index.js';

const forte = (nivel) => {
  const W = mundo(); const x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar();
  const j = W.k.j, p = j.prog; p.nivel = nivel; p.paginas = 4; Object.assign(p.atr, { for: 200, int: 200, vit: 150 });
  W.k.repT = Infinity; W.s.bolsaKeingeam = W.s.tarefaKeingeam = W.s.guildaKeingeam = () => null;
  return W;
};
const diz = (W, r) => W.k.cab.s.log.some((l) => r.test(l.texto));
const conta = (W, extra = '') => console.log(W.k.cab.s.log.slice(-25).map((l) => l.texto).join(' | '), W.k.j.x, W.k.j.y, W.k.j.z, JSON.stringify(W.k.dg), extra);

// 1) dungeon: do material do passe até o baú
{
  const W = forte(40), j = W.k.j, p = j.prog; W.s.bossKeingeam = () => false;
  for (const [k, n] of [['fragmento', 24], ['couro', 9], ['tecido', 9], ['pocao', 20]]) p.mochila[p.mochila.findIndex((q) => !q)] = { k, n };
  let C = null, bau = 0; const abre = W.s.abrirBauDungeon.bind(W.s); W.s.abrirBauDungeon = (id) => { const r = abre(id); if (r) bau++; return r; };
  for (let m = 0; m < 120 && !(C && !j.corrida); m++) { W.segundos(15); C = W.s.corridaDe(j) || C; }
  ok(diz(W, /fez o passe/), 'fez o passe na bancada com o material da mochila');
  ok(diz(W, /entrou na Fenda/), 'abriu o selo e entrou');
  ok(diz(W, /venceu a Fenda/) && bau === 1, `venceu e abriu o baú (${C?.mortos | 0} monstros)`);
  W.segundos(5);
  ok(!j.corrida && !j.caverna && !W.k.dg, 'saiu da dungeon e voltou à rotina');
  ok(W.k.cab.s.dg.foi === 1, 'uma por dia');
  if (process.exitCode) conta(W, JSON.stringify({ mortos: C?.mortos, fim: C?.tFim, vida: j.vida, max: j.vidaMax, ondas: C?.ondas.map((o) => o.no + (o.feita ? 'x' : '')) }));
}
// 2) boss de mundo: vai até ele, derrota e conta na diária
{
  const W = forte(45), j = W.k.j, p = j.prog; W.s.dungeonKeingeam = () => false; p.mochila[p.mochila.findIndex((q) => !q)] = { k: 'pocao', n: 40 };
  const B = W.s.inimigos.find((e) => e.bm === 'brasaferro'); j.x = B.x - 60; j.z = B.z; j.y = W.s.terreno.altura(j.x, j.z); W.s.inimigos = W.s.inimigos.filter((e) => e.bm === 'brasaferro' || !e.bm);
  for (let m = 0; m < 60 && !W.k.cab.s.dg?.boss; m++) W.segundos(15);
  ok(diz(W, /derrotou Brasaferro/), 'derrotou o Brasaferro');
  ok((p.diarias?.n?.boss | 0) >= 1, 'contou na diária do boss');
  if (process.exitCode) conta(W, B.vida + '/' + B.vidaMax);
}
// 3) reputação: a Dungeon do dia de um clã aliado. O líder bot abre o selo sem passe, entra junto, e a vitória cumpre a missão
{
  REPUTACAO.tipos = ['dungeon'];
  const W = forte(38), j = W.k.j, p = j.prog; W.s.bossKeingeam = () => false; W.k.repT = 0;
  W.s.carregarClasNpc(null); for (const x of W.s.amigosIa) x.amigaEntrar?.(K.id, false);
  p.mochila[p.mochila.findIndex((q) => !q)] = { k: 'pocao', n: 20 };
  let A = null, junto = false;
  for (let m = 0; m < 100 && !Object.keys(p.repM?.f || {}).length; m++) { W.segundos(15); A = p.repA || A; if (j.corrida && j.time?.membros.length > 1) junto = true; }
  ok(A?.tipo === 'dungeon' && junto, `aceitou a Dungeon (${A?.lugar}) e entrou com o líder aliado, sem passe`);
  ok(Object.values(p.repM?.f || {})[0] === 'ok', `cumpriu a Dungeon da missão (${JSON.stringify(p.repM)})`);
  if (process.exitCode) conta(W, JSON.stringify(p.repA));
}
