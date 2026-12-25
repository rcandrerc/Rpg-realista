// Keingeam cumpre o que fala (André 2026-12-25: "se ele fala que vem, ele vai vir... se ele não entender, ele sempre responde
// que não, ou pergunta"): shared/keingeam-pedido.js (o que pediram) e shared/keingeam-palavra.js (a ida).
// Uso: node ferramentas/testes/keingeam-palavra.mjs
import { ok, K, T0, mundo, prontos, cidadePronta } from './_keingeam-mundo-base.mjs';
import { Keingeam } from '../../shared/keingeam.js';
import { FALAS } from '../../shared/keingeam-falas.js';
import { limpa } from '../../shared/keingeam-entende.js';
import { PROMETE } from '../../shared/keingeam-pedido.js';
import { fundoAgua } from '../../shared/transporte.js';
import { terraId } from '../../shared/rota.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), promete = (f) => PROMETE.test(limpa(f || '').n);
const cabeca = (semente = 5) => {
  const k = new Keingeam(null, semente), t = T0 + 40 * 60e3; k.acordar(t); k.s.online = true; k.s.dia.sessoes = [{ de: t - 6e5, ate: t + 3 * 3600e3, o: 'cacar' }];
  const P = k.pessoa('y', 'Yukmei'); Object.assign(P, { amigo: true, apreco: 120, conhece: true }); return { k, P, t };
};
// 1) o que ele entende vira ação; o que não faz vira "não vai dar agora"; sem dizer o quê, pergunta
for (const [q, chave, tarefa] of [
  ['me ajuda a descarregar os packs', /^ajudaPacks$/, 'packs'], ['vem aqui me ajudar com os packs', /^ajudaPacks$/, 'packs'], ['tô apanhando aqui, vem', /^ajudaSim$/, 'luta'],
  ['me escolta até Aurora', /^ajudaSim$/, 'vir'], ['vem aqui', /Sim$/, 'vir'], ['tu falou que vinha', /^ajudaSim$/, 'vir'], ['bora caçar', /^cacaSim$/, 'luta'],
  ['me ajuda a construir a casa', /NaoSei$/], ['pega lenha pra mim', /NaoSei$/], ['bora cavar ferro', /NaoSei$/], ['fica parado aí', /NaoSei$/], ['vai pra vila da clareira', /NaoSei$/], ['me ajuda', /^ajudaComQue$/],
]) {
  const { k, P, t } = cabeca(), f = k.ouvir('y', 'Yukmei', q, t, {});
  ok(chave.test(P.disse) && f?.acao?.tarefa === tarefa && (tarefa || !promete(f.fala)), `"${q}": ${P.disse}${tarefa ? ' (' + f?.acao?.tarefa + ')' : ''}: ${f?.fala}`);
}
{ const { k, P, t } = cabeca(); k.ouvir('y', 'Yukmei', 'me ajuda', t, {}); const f = k.ouvir('y', 'Yukmei', 'descarregar os packs', t + 20e3, {}); ok(f?.acao?.tarefa === 'packs', `perguntou com o quê e, com a resposta, foi: ${f?.fala}`); }
// 2) nenhuma fala promete ir sem ele ter decidido ir
{ const decidiu = /^(caca|time|ajuda)(Sim|Talvez)$|^ajuda(Packs|Seguir|ACaminho|Cheguei)$|^talvez|^puxaAceito$|^favorSim$|^compChegou$|^cacaNao$|^passado|NaoDa|^(contaNivel|faltaNivel|respNivelMais|quandoAlcanca|parabens|fome|morriEu)$/; // nas últimas ele fala do nível dele ("tô chegando, me espera"), da geladeira, ou pergunta se a pessoa quer
  const solta = Object.entries(FALAS).filter(([c]) => !decidiu.test(c)).flatMap(([c, l]) => l.filter((f) => promete(f.t)).map((f) => `${c}: ${f.t}`));
  ok(!solta.length, `nenhuma fala solta promete ir (${solta.length}) ${solta.join(' | ')}`); }
// 3) no mundo: Nv 90 chama Nv 20 e ele vem de verdade, avisa que chegou e fica por perto
// no time dele (fora do time ele não sabe onde a pessoa está: keingeam-segue.mjs)
const cena = (dx = 300, mais = {}) => {
  const W = mundo(), x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar(); const S = W.s, j = W.k.j; j.prog.nivel = 20; S.aplicarStatus(j); j.vida = j.vidaMax;
  const o = prontos(S, S.adicionarJogador('y', 'Yukmei', {}, { progresso: { nivel: 90, raca: 'chama' } })); o.conta = 'y'; o.prog.raca = 'chama'; o.prog.nivel = 90; S.aplicarStatus(o); o.vida = o.vidaMax;
  o.x = j.x + dx; o.z = j.z; Object.assign(o, mais); const P = W.k.cab.pessoa('y', 'Yukmei'); Object.assign(P, { amigo: true, apreco: 120, conhece: true });
  j.time = o.time = { lider: o.id, membros: [o.id, j.id] }; (S.times ||= new Set()).add(o.time);
  const ouviu = []; S.receberChat = (m) => { if (m.c === K.conta) ouviu.push(m.texto); }; S.aoChatAmiga = null; for (const e of S.inimigos) { e.x += 5000; e.morto = true; e.renasce = Infinity; }
  const fala = (texto) => S.ouvirKeingeam({ c: 'y', nome: 'Yukmei', canal: 'pm', alvo: K.conta, texto });
  return { W, S, j, o, P, ouviu, fala };
};
{ const { W, j, o, ouviu, fala, P } = cena(); const d0 = dist(o, j); fala('me ajuda a descarregar os packs'); const disse = P.disse; let m = 0; for (; m < 60 && !W.k.junto?.chegou; m++) W.segundos(5);
  ok(disse === 'ajudaPacks' && dist(o, j) <= 12 && W.k.cab.s.log.some((l) => /como disse/.test(l.texto)), `disse que ia e foi, de ${d0 | 0} m, em ${m * 5} s, com 70 níveis de diferença: ${ouviu.join(' | ')}`);
  o.x -= 60; for (let i = 0; i < 12; i++) W.segundos(5); ok(dist(o, j) <= 27, `andou, ele acompanhou (${dist(o, j) | 0} m)`);
  fala('valeu, pode ir'); ok(!W.k.junto && P.disse === 'ajudaLiberado', 'dispensado: volta para as coisas dele'); }
{ const { W, fala, P, ouviu } = cena(); fala('me ajuda a descarregar os packs'); W.segundos(6); fala('cadê você?'); W.segundos(12); ok(P.disse === 'ajudaACaminho' || W.k.junto?.chegou, `perguntou no caminho: ${ouviu.at(-1)}`); }
{ const { W, fala, P, S, j } = cena(); let mar = null; for (let r = 100; r < 4000 && !mar; r += 50) for (let a = 0; a < 24; a++) { const x = j.x + Math.sin(a) * r, z = j.z + Math.cos(a) * r; if (terraId(x, z) === 0 && fundoAgua(x, z) > 1 && !S.lugarDeKeingeam({ x, z })) { mar = { x, z }; break; } }
  Object.assign(S.jogadores.get('y'), mar); fala('tô apanhando aqui, vem'); ok(P.disse === 'ajudaNaoDaMar' && !W.k.junto, `no mar ele não chega, e diz: ${P.disse}`); }
{ const { W, fala, P, j } = cena(); j.prog.repA = { tipo: 'cacada' }; fala('tô apanhando aqui, vem'); ok(P.disse === 'ajudaNaoDaOcupado' && !W.k.junto, `no meio de uma missão, diz que não dá: ${P.disse}`); }
{ const { W, S, fala, ouviu } = cena(); fala('vem aqui'); S.leveIrKein = () => {}; for (let i = 0; i < 30 && W.k.junto; i++) W.segundos(5); W.segundos(8); ok(!W.k.junto && /não consegui|não achei/i.test(ouviu.at(-1)), `não achou caminho: avisa em vez de sumir (${ouviu.at(-1)})`); }
// 4) dentro do Armazém e chamado para longe: sai pela porta (simulado 25/12: ficou 25 min andando contra a parede)
{ const { W, S, j, o, fala } = cena(); cidadePronta(W, [['armazem', 20, 0, 3]]); j.x = 274; j.z = 228; j.y = S.terreno.altura(j.x, j.z, 60); o.x = 274; o.z = 128;
  ok(S.portaDeSaidaKeingeam(j, o).length === 2, 'sabe que está dentro do Armazém'); fala('vem aqui'); let m = 0; for (; m < 40 && !W.k.junto?.chegou; m++) W.segundos(2);
  ok(W.k.junto?.chegou && !W.k.cab.s.log.some((l) => /travado/.test(l.texto)), `saiu pela porta e chegou em ${m * 2} s sem travar`); }
