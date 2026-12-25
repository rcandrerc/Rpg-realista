// Keingeam: por que ele gosta ou não de cada um e que relação é (André 2026-12-25, pontos 1 e 2): shared/keingeam-relacao.js.
// Uso: node ferramentas/testes/keingeam-relacao.mjs
import { ok, K, T0, mundo, prontos } from './_keingeam-mundo-base.mjs';
import { Keingeam } from '../../shared/keingeam.js';

const T = T0 + 40 * 60e3, DIA = 864e5;
const novo = (nome = 'Bruno', semente = 5) => { const k = new Keingeam(null, semente); k.acordar(T); k.s.online = true; k.s.humor = 0; k.s.dia.sessoes = [{ de: T - 6e5, ate: T + 3 * 3600e3, o: 'cacar' }]; const P = k.pessoa('b', nome); P.conhece = true; return { k, P, diz: (q, t = T) => k.ouvir('b', nome, q, t, {}) }; };
// 1) o motivo
{ const { k, P, diz } = novo(); k.evento('b', 'Bruno', 'salvou', T, { lugar: 'Fenda' }); P.amigo = true; P.apreco = 40; const f = diz('por que tu gosta de mim?', T + 60e3); ok(/me salvou em Fenda/i.test(f.fala), `gosta e diz por quê: ${f.fala}`); }
{ const { k, diz } = novo(); k.evento('b', 'Bruno', 'xingou', T); const f = diz('tá chateado comigo?', T + 60e3); ok(/me xingou hoje/i.test(f.fala), `chateado e diz por quê: ${f.fala}`); }
{ const { k, P, diz } = novo(); for (let i = 0; i < 20; i++) k.evento('b', 'Bruno', 'xingou', T); for (let i = 0; i < 15; i++) k.evento('b', 'Bruno', 'presente', T); ok(P.mem.length === 12 && P.por.xingou.n === 20, 'o motivo não some quando a memória curta enche');
  const s = JSON.parse(JSON.stringify(k.s)); ok(new Keingeam(s).s.pessoas.b.por.xingou.n === 20, 'e volta igual do save'); ok(/xingou 20 vezes/i.test(diz('o que eu te fiz?', T + 60e3).fala), 'conta quantas vezes foi'); }
{ const { P, k } = novo(); P.mem = [{ t: T - DIA, tipo: 'salvou', lugar: 'Vael' }]; delete P.por; ok(/me salvou em Vael/.test(k.motivo(P, 'bom', T)), 'save antigo: tira o motivo da memória que já tinha'); }
{ const { diz } = novo(); ok(!/\{|undefined|nem sei/.test(diz('a gente é amigo?').fala), 'mal conhece: não inventa motivo'); }
// 2) a relação
{ const { k, P } = novo(); ok(k.relacao(P) === 'conhecido', 'só conhecido'); for (let i = 0; i < 8; i++) k.evento('b', 'Bruno', 'lutaramJuntos', T); ok(k.relacao(P) === 'parceiro', 'caçou 8 vezes junto: parceiro de caça');
  P.amigo = true; P.apreco = 35; ok(k.relacao(P) === 'amigo', 'amigo de verdade'); for (let i = 0; i < 3; i++) k.evento('b', 'Bruno', 'matou', T); ok(k.relacao(P) === 'rival', 'se mataram 3 vezes: rival'); P.apreco = -20; ok(k.relacao(P) === 'evita', 'não gosta: evita'); }
{ const sim = (faz) => { let n = 0; for (let s = 1; s <= 200; s++) { const { k, P, diz } = novo('Bruno', s); faz(k, P); P.apreco = 5; P.magoa = 0; P.amigo = false; if (diz('bora caçar').acao) n++; } return n; };
  const c = sim(() => {}), p = sim((k) => { for (let i = 0; i < 8; i++) k.evento('b', 'Bruno', 'lutaramJuntos', T); }); ok(p > c + 10, `com o mesmo apreço, aceita mais o parceiro de caça (${p} de 200) que o conhecido (${c} de 200)`); }
{ const { k, P, diz } = novo(); k.evento('b', 'Bruno', 'xingou', T); P.apreco = -30; let viu = null; for (let i = 0; i < 12 && !viu; i++) { const f = diz('bora caçar', T + 60e3 + i * 6 * 60e3); if (/xingou/i.test(f?.fala || '')) viu = f.fala; } ok(viu, `recusa quem ele evita e diz por quê: ${viu}`); }
// 3) o irmão: nada muda
{ const { k, P, diz } = novo('Yukmei'); for (let i = 0; i < 30; i++) for (const e of ['xingou', 'matou', 'removeu', 'abandonou']) k.evento('b', 'Yukmei', e, T); ok(k.relacao(P) === 'amigo' && P.magoa === 0 && P.apreco === K.apreco.teto, 'Yukmei: amigo de verdade sempre');
  ok(P.disse !== null && !/xingou|matou/.test(diz('tá com raiva de mim?', T + 60e3).fala) && /^relIrmao(Ruim|Bico)$/.test(P.disse), 'e nunca guarda raiva'); ok(diz('bora caçar', T + 120e3).acao?.tipo === 'cacarJunto', 'e vai caçar do mesmo jeito'); }
// 4) no mundo: morte entre ele e um jogador da outra raça fica guardada; bot não conta
{ const W = mundo(); W.entrar(); const S = W.s, j = W.k.j, o = prontos(S, S.adicionarJogador('g', 'Gelo', {}, { progresso: { nivel: 30, raca: 'geada' } })); o.conta = 'g'; o.prog.raca = 'geada'; S.morrer(j, o); ok(W.k.cab.s.pessoas.g?.por?.matou?.n === 1, 'lembra quem matou ele'); }
