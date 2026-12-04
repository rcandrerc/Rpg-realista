// O time volta depois de um reinício do servidor (André 2026-12-01: "saí só para falar rapidamente... o time já tinha
// sido quebrado"). Ele saiu com os recrutas e o Dario no time, o servidor reiniciou (merge) e ele voltou: os recrutas
// voltam pela marca do save do clã (m.time, que o save perdia) e o Dario pelo time gravado (timesParaSalvar, bots).
// Uso: node ferramentas/testes/time-espera-reinicio.mjs
import { Simulacao, MAPA_CLAREIRA, progressoValido } from '../../shared/index.js';
import './_relogio-fixo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const nomes = (s, T) => T ? T.membros.map((k) => s.jogadores.get(k)?.nome || k).join(', ') : 'sem time';

const s = new Simulacao(MAPA_CLAREIRA);
const rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador');
const A = s.adicionarJogador('A', 'Yukmei', undefined, { conta: 501 }); A.criando = false; A.ciente = true; A.prog.nivel = 20; A.prog.ouro = 90000; A.x = rec.x + 1; A.z = rec.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); A.prog.cla.nv = 6;
for (let i = 0; i < 2; i++) s.cla('A', { acao: 'recrutar', tier: 'veterano' });
const R = s.adicionarJogador('R', 'Robô', undefined, { conta: 900 }); R.criando = false; R.x = A.x + 200; // alguém online (o robô de testes)
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar?.('A', false);
const meus = s.recrutasNoMundo(A).filter((x) => x.amiga);
for (const x of meus) { x.amiga.x = A.x + 1; x.amiga.z = A.z; s.time('A', { acao: 'convidar', com: x.amiga.id }); }
const d = s.amigosIa.find((x) => x.AMIGA.id === 'dario').amiga;
A.x = d.x + 1; A.z = d.z; for (const x of meus) { x.amiga.x = d.x + 2; x.amiga.z = d.z; }
s.ganharRep(A, 'chama', Math.round(100 * s.multCla('chama'))); // líder de outro clã: reputação Conhecido (André 2026-12-04, shared/reputacao.js)
s.time('A', { acao: 'convidar', com: d.id });
const T = A.time;
ok(T && T.membros.length === 4 && d.time === T, `time: ${nomes(s, T)}`);
for (let i = 0; i < 40; i++) s.passo(0.05);
s.sairRecrutas(A); for (const ctx of s.amigosIa) ctx.amigaSair('A'); s.removerJogador('A'); // a ordem do servidor (onLeave)
for (let i = 0; i < 20 * 60; i++) s.passo(0.05);
ok(s.times.has(T) && T.membros.length === 4 && T.membros.includes('aus:c501'), `1 min fora: o time espera (${nomes(s, T)})`);

// o servidor reinicia: grava o progresso (passa pelo banco: progressoValido) e os times
const prog = progressoValido(JSON.parse(JSON.stringify(A.prog)));
ok(prog.cla.m.every((m) => m.time > 0), 'o save guarda a marca de quem estava no time (m.time)');
const salvos = JSON.parse(JSON.stringify(s.timesParaSalvar()));
ok(salvos.length === 1 && salvos[0].membros.join() === 'c501' && salvos[0].bots?.includes('dario'), `time gravado com o Dario: ${JSON.stringify(salvos)}`);

const s2 = new Simulacao(MAPA_CLAREIRA);
const R2 = s2.adicionarJogador('R2', 'Robô', undefined, { conta: 900 }); R2.criando = false;
s2.carregarClasNpc(null);
s2.entrarRecrutasSemLider([{ conta: 'c501', cla: prog.cla, raca: 'chama' }], 'R2'); // o robô entrou primeiro
for (let i = 0; i < 20; i++) s2.passo(0.05);
const A2 = s2.adicionarJogador('A2', 'Yukmei', undefined, { conta: 501, progresso: prog }); A2.criando = false;
s2.voltarAoTime(A2, salvos); // server/index.js onJoin
for (const ctx of s2.amigosIa) ctx.amigaEntrar?.('A2', false);
s2.cobrarCla(A2); s2.entrarRecrutas(A2);
ok(A2.time && s2.recrutasNoMundo(A2).every((x) => x.amiga?.time === A2.time), `voltou: os recrutas no time (${nomes(s2, A2.time)})`);
for (let i = 0; i < 30; i++) s2.passo(0.05);
const d2 = s2.amigosIa.find((x) => x.AMIGA.id === 'dario').amiga;
ok(d2.time === A2.time && A2.time.membros.length === 4 && A2.time.lider === 'A2', `e o Dario também (${nomes(s2, A2.time)})`);
