// Keingeam não fica parado para sempre quando o caminho é recusado (simulado de guerra 26/12: 8 dias no mesmo lugar, pedindo 10 vezes
// por segundo o caminho até um bicho a 430 m que o jogo negava). Uso: node ferramentas/testes/keingeam-preso.mjs
import { ok, mundo } from './_keingeam-mundo-base.mjs';
import { KEINGEAM } from '../../shared/dados.js';

const J = KEINGEAM.jogo, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const cena = () => {
  const W = mundo(), x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar(); const S = W.s, k = W.k, j = k.j;
  for (const f of ['bolsaKeingeam', 'dungeonKeingeam', 'bossKeingeam', 'cidadeKeingeam', 'missoesKeingeam', 'ilhaKeingeam', 'casaKeingeam']) S[f] = () => null; // só a caça
  let pediu = 0; S.leveIr = () => { pediu++; }; S.leveIrKein = function (q, p, e = {}) { this.leveIr(q.id, { ...p, ...e }); }; // o jogo recusa todo caminho
  j.leveRota = null;
  return { W, S, k, j, pedidos: () => pediu };
};
// 1) bicho longe e sem caminho: esquece o bicho e o campo, não insiste
{ const { W, S, k, j, pedidos } = cena(); const e = S.inimigos.find((q) => !q.morto && !q.bm && dist(q, j) > J.alvoLonge * 3);
  k.campo = { id: 'longe', x: e.x, z: e.z, r: 20, nivel: 1 }; k.campoNv = j.prog.nivel; k.alvo = null; S.presaKeingeam = () => e; S.jogarKeingeam(j, 0.1, S.agoraKein()); delete S.presaKeingeam;
  ok(k.alvo !== e.id && k.ignora?.[e.id] > S.tempo, 'sem caminho até o bicho longe: esquece ele'); ok(!k.campo && k.campoVazio?.longe > S.tempo, 'e troca de campo');
  const n = pedidos(); W.segundos(60); ok(pedidos() - n < 200, `não fica pedindo o mesmo caminho sem parar (${pedidos() - n} em 1 min)`); }
// 2) mesmo assim continuou no lugar: na segunda vez volta para casa pela casinha
{ const { S, j, k } = cena(); let casinha = 0; S.voltarVila = () => { casinha++; j.vila = { t: 1 }; }; j.prog.vilaAte = 0; const t0 = S.agoraKein();
  const parado = (de) => { for (let t = 0; t <= J.quieto * 60e3 + 4000; t += 2000) S.quietoKeingeam(j, de + t); };
  parado(t0); ok(!casinha && k.soltou > t0, '5 min parado: solta tudo e vai caçar'); parado(t0 + (J.quieto + J.solta) * 60e3 + 5000); ok(casinha === 1, 'parado no mesmo lugar de novo: volta para casa'); }
