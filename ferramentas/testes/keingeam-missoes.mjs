// Keingeam jogador, missões (parte 6): diárias, contratos da Guilda e a Caçada de um clã aliado, pelos botões do jogador.
// Uso: node ferramentas/testes/keingeam-missoes.mjs
import { ok, K, mundo, cidadePronta } from './_keingeam-mundo-base.mjs';
import { REPUTACAO } from '../../shared/index.js';
import { DIARIAS, FAZENDAS_PLANTIO } from '../../shared/dados.js';
import { terraId } from '../../shared/rota.js';

const caca = () => { const W = mundo(); const x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar(); return W; };
const diz = (W, r) => W.k.cab.s.log.some((l) => r.test(l.texto));
const conta = (W, extra = '') => console.log(W.k.cab.s.log.slice(-25).map((l) => l.texto).join(' | '), W.k.j.x, W.k.j.z, JSON.stringify(W.k.j.prog.diarias), JSON.stringify(W.k.j.prog.guilda), extra);

// 1) diárias: planta 4, pesca 5, coleta 15, mata 20 e recebe tudo com o bônus
{
  const W = caca(), j = W.k.j, p = j.prog; p.nivel = 15; p.paginas = 4; p.ouro = 1500; W.k.repT = Infinity; W.s.bolsaKeingeam = () => false; Object.assign(p.atr, { for: 40, int: 40, vit: 40 });
  for (const [i, o] of [['machado', 1], ['picareta', 1], ['lenha', 5], ['couro', 2]].entries()) p.mochila[p.mochila.findIndex((q) => !q)] = { k: o[0], n: o[1] };
  for (let m = 0; m < 60 && p.diarias?.b !== 1; m++) W.segundos(30);
  const n = p.diarias?.n || {};
  ok(n.arvores >= 4 && diz(W, /plantou/), `plantou as árvores da diária (${n.arvores}/4)`);
  ok(n.peixes >= 5, `pescou os peixes da diária (${n.peixes}/5)`);
  ok(n.coleta >= 15, `cortou e minerou (${n.coleta}/15)`);
  ok(p.diarias?.b === 1 && diz(W, /diária feita: Plante/), `recebeu as diárias e o bônus (${p.diarias?.r})`);
  if (process.exitCode) conta(W);
}
// 2) guilda: pega contratos no mural da Casa do Comércio da cidade e recebe o que terminou
{
  const W = caca(), j = W.k.j, p = j.prog; W.k.repT = Infinity; W.s.bolsaKeingeam = () => false;
  cidadePronta(W, [['armazem', 20, 0, 3], ['comercio', -16, 0, 1]], 32); W.s.tarefaKeingeam = () => null;
  for (let m = 0; m < 20 && !Object.keys(p.guilda?.at || {}).length; m++) W.segundos(10);
  const at = Object.keys(p.guilda?.at || {});
  ok(at.length >= 1, `pegou ${at.length} contratos no mural da Guilda`);
  for (const id of at) p.guilda.at[id] = p.guilda.of.find((o) => o.id === id).n;
  W.segundos(25);
  ok(p.guilda.f.length >= at.length && p.guilda.pg > 0, `recebeu os contratos (${p.guilda.f.length}) e ganhou ${p.guilda.pg} pontos`);
  if (process.exitCode) conta(W);
}
// 3) reputação: aceita a Caçada do dia de um clã aliado, o líder bot entra no time dele, ele mata os 20 e ganha reputação
{
  REPUTACAO.tipos = ['cacada'];
  const W = caca(), j = W.k.j, p = j.prog; W.s.carregarClasNpc(null); for (const x of W.s.amigosIa) x.amigaEntrar?.(K.id, false); W.s.bolsaKeingeam = () => false; p.nivel = 30; Object.assign(p.atr, { for: 120, int: 120, vit: 80 }); W.s.aplicarStatus(j); j.vida = j.vidaMax;
  let A = null, time = false; const soma = () => Object.values(p.rep || {}).reduce((a, r) => a + (r.r || 0), 0);
  for (let m = 0; m < 40 && !Object.keys(p.repM?.f || {}).length; m++) { W.segundos(15); A = p.repA || A; if (p.repA && j.time) time = true; }
  ok(A?.tipo === 'cacada' && time, `aceitou a Caçada (${A?.lugar}) e o líder aliado entrou no time`);
  ok(Object.values(p.repM?.f || {})[0] === 'ok' && !p.repA && !j.time, `cumpriu a Caçada (${JSON.stringify(p.repM)}) e o time desfez`);
  ok(soma() > 0, `ganhou ${soma()} de reputação`);
  if (process.exitCode) conta(W, JSON.stringify(p.repA));
}
// 4) ilhas do nível dele (25/12: ia do Nv 48 ao 76 caçando em Vael, e o contrato e a Prova da Guilda pedem bicho da faixa dele)
{
  const W = caca(), j = W.k.j, p = j.prog, S = W.s; W.k.repT = Infinity; for (const m of ['bolsaKeingeam', 'missoesKeingeam', 'dungeonKeingeam', 'bossKeingeam']) S[m] = () => false;
  p.nivel = 76; S.aplicarStatus(j); j.vida = j.vidaMax; p.paginas = 4; while (p.mochila.length < 120) p.mochila.push(null);
  ok(S.campoIlhaKeingeam(j)?.nivel === 66, `sem contrato, o campo com folga (Nv ${S.campoIlhaKeingeam(j)?.nivel})`);
  p.guilda = { r: 0, pg: 60, pv: 1 }; S.guildaDe(j);
  const D = S.destinoIlhaKeingeam(j, W.k.relogio());
  ok(D.guilda && D.nv >= 70 && D.nv <= 76, `com a Prova aceita, um campo da faixa dele (Nv ${D.nv})`);
  W.k.faixaT = W.k.relogio() + 1e6; ok(S.destinoIlhaKeingeam(j, W.k.relogio()).nv === 66, 'caiu demais lá: volta ao campo com folga por um tempo'); W.k.faixaT = 0;
  j.x = 1700; j.z = 100; j.y = S.terreno.altura(j.x, j.z); j.leveRota = null; j.vidaMax = j.vida = 1e9; W.k.ilhaT = 0;
  const terra = () => terraId(j.x, j.z);
  let ilha2 = false, chegou = false;
  for (let m = 0; m < 200 && !chegou; m++) { W.k.cab.s.atividade = 'cacar'; j.vida = 1e9; W.segundos(5); if (terra() === 2) ilha2 = true; chegou = !!W.k.ilha?.chegou; }
  ok(ilha2 && chegou && terra() === 3, 'atravessou os dois estreitos a nado e chegou em Aurora');
  ok((p.totens || []).includes('ilha'), 'tocou o totem da Ilha do Meio no caminho');
  W.k.cab.s.atividade = 'cidade'; for (let m = 0; m < 60 && terra() !== 1; m++) { j.vida = 1e9; W.segundos(5); }
  ok(!W.k.ilha && terra() === 1, 'na hora da cidade volta para casa');
  if (process.exitCode) conta(W, JSON.stringify(W.k.ilha));
}
// 5) a diária das árvores é na fazenda pública, mesmo com cidade (André 2026-12-26), por mais longe que a cidade fique dela
{
  const W = caca(), j = W.k.j, { B } = cidadePronta(W, [['armazem', 20, 0, 3]], 32); j.x = B.x; j.z = B.z;
  const q = W.s.alvoDiaria(j, DIARIAS.lista.find((o) => o.id === 'arvores')), F = q && FAZENDAS_PLANTIO.find((f) => Math.hypot(f.x - q.x, f.z - q.z) <= f.r + 4);
  ok(F, `planta a diária na fazenda pública (${F?.nome})`);
}
