// Líder desfaz o time de uma vez (André 2026-12-04: "clicando sobre o meu nome ... desfazer time").
// Uso: node ferramentas/testes/time-desfazer.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_relogio-fixo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const mk = (id, nome, conta) => { const j = s.adicionarJogador(id, nome, undefined, { conta }); j.criando = false; j.ciente = true; return j; };
const A = mk('A', 'Lider', 1), B = mk('B', 'Um', 2), C = mk('C', 'Dois', 3);
for (const j of [B, C]) { A.amigos.set(j.conta, j.nome); j.amigos.set(A.conta, A.nome); }
for (const j of [B, C]) { s.time('A', { acao: 'convidar', com: j.id }); A.timeConviteT = -99; s.time(j.id, { acao: 'aceitar', com: 'A' }); }
ok(A.time && A.time.membros.length === 3, 'time de 3');
s.time('B', { acao: 'desfazer' });
ok(A.time && B.time === A.time, 'membro comum não desfaz');
s.time('A', { acao: 'desfazer' });
ok(!A.time && !B.time && !C.time, 'líder desfez: ninguém mais no time');
ok(!s.times || s.times.size === 0, 'time apagado');
