// Despedida encerra o chamado, e quebrar o time sem falar nada vira uma pergunta só (André 2026-12-25: "falei, pô, valeu, vai lá
// fazer suas coisas, tchau... ele ficou tentando ainda ir atrás de mim"; "qual foi, por que tu quebrou o time?").
// Uso: node ferramentas/testes/keingeam-despedida.mjs
import { ok, K, mundo, prontos } from './_keingeam-mundo-base.mjs';
import { ehDespedida, VOLTA } from '../../shared/keingeam-pedido.js';
import { limpa } from '../../shared/keingeam-entende.js';

const cena = () => {
  const W = mundo(), x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar(); const S = W.s, k = W.k, j = k.j; j.prog.nivel = 40; S.aplicarStatus(j); k.repT = Infinity; k.nivel = k.cab.s.nivel = 40; k.cab.s.dia.contou = {}; // sem as novidades do dia (nível, clã) no meio
 
  const o = prontos(S, S.adicionarJogador('y', 'Yukmei', {}, { progresso: { nivel: 45, raca: K.raca } })); o.conta = 'y'; o.prog.raca = K.raca; o.prog.nivel = 45; o.x = j.x + 30; o.z = j.z; o.y = S.terreno.altura(o.x, o.z, 60);
  const P = k.cab.pessoa('y', 'Yukmei'); Object.assign(P, { amigo: true, apreco: 120, conhece: true }); j.amigos.set('y', 'Yukmei'); o.amigos.set(K.conta, K.nome);
  const junta = () => { j.time = o.time = { lider: o.id, membros: [o.id, j.id] }; (S.times ||= new Set()).add(o.time); }; junta();
  for (const e of S.inimigos) { e.morto = true; e.renasce = Infinity; }
  const ouviu = [], convites = []; S.receberChat = (m) => { if (m.c === K.conta) ouviu.push(m.texto); }; S.aoChatAmiga = null; const time = S.time.bind(S); S.time = (id, m) => { if (id === K.id && m.acao === 'convidar') convites.push(m); return time(id, m); };
  const fala = (texto) => S.ouvirKeingeam({ c: 'y', nome: 'Yukmei', canal: 'pm', alvo: K.conta, texto }), longe = () => { o.x += 600; o.y = S.terreno.altura(o.x, o.z, 60); };
  return { W, S, k, j, o, P, ouviu, convites, fala, junta, longe };
};
const PERGUNTA = /time/i;
// 1) o caso do André: chamou, se despediu, quebrou o time e teleportou
for (const adeus of ['pô, valeu, vai lá fazer suas coisas, tchau', 'vou nessa, tchau', 'tchau', 'valeu, vai lá', 'pode ir embora', 'vou lá fazer minhas coisas']) for (const pedido of ['vem aqui', 'me segue aqui']) {
  const c = cena(); c.fala(pedido); c.W.segundos(25); const ia = !!c.k.junto; c.fala(adeus); const parou = !c.k.junto && c.P.disse === 'ajudaLiberado'; c.S.time('y', { acao: 'sair' }); c.longe(); const n = c.ouviu.length; c.W.segundos(45); const m = c.ouviu.length; c.W.segundos(400);
  ok(ia && parou && m - n <= 1 && c.ouviu.length === m && !c.convites.length && !c.k.junto && !c.ouviu.slice(n).some((x) => /onde/i.test(x)), `${pedido} / ${adeus}: parou, "${c.ouviu.at(-1)}", sem time nem pergunta depois`);
}
// 2) quebrou o time sem falar nada: para e pergunta uma vez; sem resposta, não insiste
{ const c = cena(); c.fala('vem aqui'); c.W.segundos(25); c.S.time('y', { acao: 'sair' }); c.longe(); const n = c.ouviu.length; c.W.segundos(30); ok(!c.k.junto && c.P.disse === 'quebrou' && c.ouviu.length === n + 1 && PERGUNTA.test(c.ouviu.at(-1)), `quebrou o time calado: ${c.ouviu.at(-1)}`); c.W.segundos(800); ok(c.ouviu.length === n + 1 && !c.convites.length, 'sem resposta: não insiste'); }
for (const r of ['foi mal, vou fazer minhas coisas', 'vou dormir', 'nada não, vou sair', 'preciso resolver um negócio aqui']) { const c = cena(); c.fala('me segue'); c.W.segundos(8); c.S.time('y', { acao: 'desfazer' }); c.longe(); c.W.segundos(20); c.fala(r); const d = c.P.disse; c.W.segundos(300); ok(d === 'quebrouTchau' && !c.convites.length && !c.k.junto, `${r} -> ${c.ouviu.at(-1)}`); }
for (const r of ['foi sem querer, volta', 'apertei errado, manda time', 'foi mal, foi sem querer']) { const c = cena(); c.fala('me segue'); c.W.segundos(8); c.S.time('y', { acao: 'sair' }); c.longe(); c.W.segundos(20); c.fala(r); c.W.segundos(15); const mandou = c.convites.length === 1; c.S.time('y', { acao: 'aceitar', com: c.j.id }); c.W.segundos(5); ok(mandou && c.k.junto?.tarefa === 'seguir', `${r} -> ${c.P.disse}, mandou o time e voltou a seguir`); }
// 3) já perto dela, volta sem perguntar onde
{ const c = cena(); c.fala('vem aqui'); c.W.segundos(8); c.S.time('y', { acao: 'sair' }); c.W.segundos(20); c.fala('foi sem querer'); ok(c.P.disse === 'quebrouVoltaSim' && c.k.junto, 'à vista: volta na hora'); }
// 4) queda de conexão não é despedida: nem pergunta, nem larga; voltou, continua
{ const c = cena(); c.fala('me segue'); c.W.segundos(8); const n = c.ouviu.length; c.S.jogadores.delete('y'); c.S.ausentarDoTime(c.o); c.W.segundos(60); ok(c.k.junto && c.ouviu.length === n, 'caiu: espera, sem perguntar'); c.S.jogadores.set('y', c.o); c.junta(); c.W.segundos(5); ok(c.k.junto?.tarefa === 'seguir' && c.ouviu.length === n, 'voltou: continua seguindo'); c.S.jogadores.delete('y'); c.S.ausentarDoTime(c.o); c.W.segundos(330); ok(!c.k.junto, 'não voltou em 5 min: cuida das coisas dele'); }
// 5) depois da despedida, um pedido novo vale
{ const c = cena(); c.fala('vem aqui'); c.W.segundos(8); c.fala('valeu, vai lá fazer tuas coisas'); c.W.segundos(20); c.fala('me segue aqui'); ok(c.k.junto?.tarefa === 'seguir' && !c.P.livre, 'pedido novo: vai de novo'); c.fala('valeu'); ok(c.k.junto, 'só "valeu" não dispensa'); }
// 6) o que não é despedida e o que não é "volta"
for (const f of ['já volto', 'me espera aí', 'vou nessa dungeon, vem', 'valeu', 'valeu pela cura', 'não vai embora', 'vai lá na mina', 'vou lá na loja e volto já', 'bora']) ok(!ehDespedida(limpa(f).nu, 'outro'), `não é despedida: ${f}`);
for (const f of ['não foi sem querer', 'vou fazer minhas coisas', 'quero jogar sozinho']) ok(!VOLTA.test(limpa(f).nu), `não é volta: ${f}`);
console.log('keingeam-despedida: fim');
