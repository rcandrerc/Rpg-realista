// Recruta de clã bot obedece a ordem do líder a qualquer hora do jogo (André 2026-12-01: o clã Presas do Inverno passava a
// noite do jogo recusando "farmar"/"caçar" por estar "fora do horário de sair" e ia passear pelas vilas, até a Clareira).
// O aventureiro sem clã (rotina) continua com o horário dele. E o retrato dos clãs bot (/npcs.json com crachá) sai certo.
// Uso: node ferramentas/testes/cla-bot-horario.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, DIA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { naHoraDe } from '../../shared/amiga.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
const m = sortearRecruta(Math.random, CLA.tiers[0], 40, Date.now()); m.fn = { k: 'grind' }; E.m.push(m);
const x = s.criarRecrutaNpc(C, m, true), a = x.amiga;
// uma hora do jogo fora da rotina dele
const R = x.rotinaAmiga(); let h = 0; while (h < 24 && naHoraDe(R, h)) h += 0.5;
ok(!naHoraDe(R, h), `achou uma hora fora da rotina dele (${h}h)`);
a.prog.dia = { h, t: Date.now() };
const v = x.podeSairAmiga(a, L);
ok(v.ok || !/horário/.test(v.motivo || ''), `recruta de clã bot sai na ordem fora do horário (${JSON.stringify(v)})`);
ok(!/horário de sair/.test(x.encomendaAmiga(a, L, 'minera 20 pedra pra mim') || ''), 'e aceita a ordem de farmar fora do horário');
// regra única (André 2026-12-02, varredura): nenhum bot tem horário, nem o aventureiro sem clã
const ce = s.amigosIa.find((o) => o.amiga && !o.AMIGA.clanpc && !o.AMIGA.recruta && !s.fixoClaNpc(o));
if (ce) { const Rc = ce.rotinaAmiga(); let hc = 0; while (hc < 24 && naHoraDe(Rc, hc)) hc += 0.5; ce.amiga.prog.dia = { h: hc, t: Date.now() };
  const vc = ce.podeSairAmiga(ce.amiga, L); ok(vc.ok || !/horário/.test(vc.motivo || ''), `${ce.AMIGA.nome} (sem clã) também sai fora do horário dele (${JSON.stringify(vc)})`); }
// retrato dos clãs bot
for (let i = 0; i < 20; i++) s.passo(0.05);
const r = s.retratoClasNpc(), g = r.find((o) => o.id === 'geada');
ok(r.length === CLAS_NPC.length && g.membros.some((o) => o.papel === 'lider') && g.membros.some((o) => o.id === m.id && o.papel === 'recruta' && Number.isFinite(o.dClareira)), 'retrato: cada clã com o líder e os recrutas, onde estão e o que fazem');
ok(DIA && true, 'fim');
