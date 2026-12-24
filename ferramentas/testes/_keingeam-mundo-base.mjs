// O mundo de teste do Keingeam, usado pelos testes keingeam-mundo, keingeam-cidade, keingeam-ferro e keingeam-bolsa (cada um
// num arquivo: rodam ao mesmo tempo no GitHub). Não é teste: só exporta as peças.
import './_relogio-fixo.mjs'; // 24/12: sorte com semente e relógio que só anda com a simulação: o mesmo resultado em toda máquina (falhava às vezes no CI)
import { Simulacao, MAPA_CLAREIRA, KEINGEAM } from '../../shared/index.js';
import './_tudo-aberto.mjs';
export const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
export const K = KEINGEAM, T0 = Date.parse('2026-12-24T03:00:00Z'); // meia-noite de Brasília
K.dia.extras = []; // sessões extras do André não entram no teste

// o mundo de teste: relógio de verdade = base + tempo da simulação
export function mundo(salvo = null, semente = 11) {
  const s = new Simulacao(MAPA_CLAREIRA);
  const w = { s, base: 0 };
  const k = s.ligarKeingeam(salvo, () => w.base + s.tempo * 1000);
  if (!salvo) k.cab.s.r = semente;
  w.k = k;
  w.sessao = () => { const D = k.cab.acordar(T0 + 6 * 3600e3 + (w.dias || 0) * 86400e3); return D.sessoes[0]; };
  w.entrar = () => { const x = w.sessao(); w.base = x.de + 500 - s.tempo * 1000; w.passos(25); return x; };
  w.passos = (n) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...s.passo(1 / 20)); return ev; };
  w.segundos = (seg) => w.passos(Math.round(seg * 20));
  return w;
}
export const prontos = (s, j) => { j.criando = false; j.ciente = true; return j; };
// a cidade já fundada em (254, 228), com a Casa do Governador e os `predios` prontos: testa um pedaço sem jogar as horas de antes
export function cidadePronta(W, predios, nivel = 39) {
  const k = W.k, j = k.j, mo = j.prog.mochila; j.prog.nivel = nivel; W.s.cla(K.id, { acao: 'fundar', nome: 'Teste Kein' });
  for (const [q, n] of [['machado', 1], ['picareta', 1], ['lenha', 60], ['pedra', 40]]) mo[mo.findIndex((o) => !o)] = { k: q, n };
  j.x = 254; j.z = 236; j.leveRota = null; W.s.cla(K.id, { acao: 'base', x: 254, z: 228 });
  const B = W.s.baseDe(j), C = W.s.cidadeDe(B); W.s.govPronta(B);
  C.pr = predios.map(([t, lx, lz, r]) => ({ t, lx, lz, r, obra: 0, c: 1 }));
  W.s.refazerBases();
  mo.forEach((o, i) => { if (o?.k === 'lenha' || o?.k === 'pedra') mo[i] = null; });
  return { B, C };
}
