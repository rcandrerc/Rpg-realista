// PROVISÓRIO: o botão de teste "Chamar o Keingeam" (André 2026-12-25). Sai junto com o botão.
// Uso: node ferramentas/testes/keingeam-chamar.mjs
import { ok, K, mundo } from './_keingeam-mundo-base.mjs';
const W = mundo(), S = W.s, k = W.k, c = k.cab, H = 3600e3; K.dia.extras = [];
let t = S.agoraKein(); c.passo(t); c.s.dia.sessoes = [{ de: t - 5 * H, ate: t - 4 * H, o: 'cacar' }]; c.passo(t + 1000); const agenda = JSON.stringify(c.s.dia.sessoes);
ok(!c.s.online, 'fora do horário: offline');
c.chamar(t + 2000); c.passo(t + 3000); ok(c.s.online, 'chamado: entra na hora');
c.passo(t + (K.dia.chama - 1) * 60e3); ok(c.s.online, `fica ${K.dia.chama} min`); c.passo(t + (K.dia.chama + 1) * 60e3); ok(!c.s.online, 'depois sai sozinho');
ok(JSON.stringify(c.s.dia.sessoes) === agenda, 'a agenda do dia não muda');
t += 3 * H; c.passo(t); c.s.dia.sessoes = [{ de: t - 2 * H, ate: t - H, o: 'cacar' }]; c.passo(t + 100); c.chamar(t + 200); c.passo(t + 1000); c.chamar(t + 2000, false); c.passo(t + 3000); ok(!c.s.online, 'liberado: sai');
c.s.dia.sessoes = [{ de: t, ate: t + H, o: 'cacar' }]; c.passo(t + 4000); c.chamar(t + 5000); c.passo(t + 1.5 * H); ok(c.s.online, 'chamado no fim da sessão normal: continua online');
