// Revanche do líder de clã bot (André 2026-12-02): morreu 2x na guerra no mesmo campo -> chama todos os recrutas (Proteger
// o líder), só vai quando estão todos juntos, volta ao campo; morreu mais 2x ali -> desiste e muda de campo por umas horas.
// Uso: node ferramentas/testes/cla-revanche.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { REVANCHE } from '../../shared/revanche.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
s.passeioNpc = () => false; // a hora do passeio (MORAL.passeio) também chama "proteger o líder": o teste não pode depender do relógio
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'chama'), E = s.clasNpc.chama, L = s.liderNpc(C), x = s.amigosIa.find((o) => o.amiga === L);
E.m.length = 0; E.prox = Date.now() + 1e9; E.rev = null; E.evita = {};
s.passeioNpc = () => false; // o passeio do clã (MORAL.passeio) depende da hora do relógio e também põe todos em Proteger o líder
for (let i = 0; i < 3; i++) { const m = sortearRecruta(Math.random, CLA.tiers[0], 58, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
const recs = () => s.amigosIa.filter((o) => o.amiga && E.m.some((m) => m.id === o.AMIGA.id));
L.prog.nivel = 58;
const campo = s.cacas.map((c) => c.def).find((c) => !c.boss && !c.tunel && (c.nivel || 1) >= 40) || s.cacas[0].def;
const morre = (guerra = true) => s.revancheMorteNpc(x, L, { tipo: 'jogador', guerra, nome: 'Ulric' }, campo);
morre(false); morre(false);
ok(!E.rev, 'morrer para monstro não conta');
morre();
ok(!E.rev, '1 morte na guerra: ainda não');
morre();
ok(E.rev?.fase === 'juntar' && E.rev.campo === campo.id, `2 mortes na guerra no mesmo campo: chama o clã (${E.rev?.fase})`);
const ctxs = [x, ...recs()];
s.ordensLiderNpc(C, E, L, ctxs, false, () => 0.5);
ok(E.m.every((m) => m.fn?.k === 'proteger' && m.fn.p === 'lider'), `todos os recrutas: Proteger o líder (${E.m.map((m) => m.fn?.k).join(', ')})`);
// longe: ele espera parado
L.x = 0; L.z = 0; recs().forEach((r, i) => { r.amiga.x = 200 + i; r.amiga.z = 0; r.amiga.morto = false; });
ok(s.revancheEscolhaNpc(x, L)?.parar, 'recrutas longe: o líder espera, não vai sozinho');
recs()[0].amiga.x = 3; recs()[0].amiga.z = 1;
ok(s.revancheEscolhaNpc(x, L)?.parar, 'só um chegou: ainda espera (nunca um de cada vez)');
recs().forEach((r, i) => { r.amiga.x = 3 + i; r.amiga.z = 2; });
const v = s.revancheEscolhaNpc(x, L);
ok(v?.c?.id === campo.id && E.rev.fase === 'ir', `todos juntos: vão para o mesmo campo (${v?.c?.nome})`);
// morre mais 2x lá: desiste e o campo sai da lista
morre(); ok(!!E.rev, '1 morte na revanche: continua');
morre();
ok(!E.rev && E.evita?.[campo.id] > Date.now(), 'mais 2 mortes ali: desiste');
const ev = s.camposEvitaNpc(x);
ok(ev?.has(campo.id), 'o campo fica de fora');
for (let i = 0; i < 30; i++) { const c = x.campoAmiga(L); if (c?.id === campo.id) { ok(false, 'escolheu o campo evitado'); break; } }
ok(true, 'campoAmiga não escolhe o campo evitado (30 sorteios)');
s.ordensLiderNpc(C, E, L, ctxs, false, () => 0.5);
ok(E.m.every((m) => !(m.fn?.k === 'proteger' && m.fn.p === 'lider')), `sem revanche, os recrutas voltam às ordens (${E.m.map((m) => m.fn?.k).join(', ')})`);
// venceu: ficou lá REVANCHE.calma sem morrer
E.evita = {}; morre(); morre(); recs().forEach((r, i) => { r.amiga.x = 3 + i; r.amiga.z = 2; }); s.revancheEscolhaNpc(x, L);
s.tempo += REVANCHE.calma + 1;
ok(s.revancheEscolhaNpc(x, L) === null && !E.rev, 'ficou lá sem morrer: venceu, segue normal');
// ninguém junta no tempo: desiste
morre(); morre(); recs().forEach((r) => { r.amiga.x = 500; });
s.tempo += REVANCHE.espera + 1;
ok(s.revancheEscolhaNpc(x, L) === null && !E.rev && E.evita[campo.id] > Date.now(), 'o clã não juntou a tempo: desiste e muda de campo');
// servidor 2026-12-02: ~20 mortes em 1 h na Ilha do Meio (Dário), alternando os 2 campos de lá e morrendo no caminho
const viz = s.cacas.map((c) => c.def).find((c) => c.id !== campo.id && !c.boss && Math.hypot(c.x - campo.x, c.z - campo.z) <= REVANCHE.evitaRaio);
// morte fora de campo (renasceu e voltou) perto do campo conta para ele
E.rev = null; E.evita = {}; E.mortesCampo = {}; s.tempo += REVANCHE.janela + 1;
L.x = campo.x + 30; L.z = campo.z; s.revancheMorteNpc(x, L, { tipo: 'jogador', guerra: true, nome: 'Ulric' }, null); morre();
ok(E.rev?.campo === campo.id, 'morte fora de campo, perto dele, conta para a revanche');
// morrer esperando o clã juntar também conta: 2 -> desiste
morre(); morre();
ok(!E.rev && E.evita[campo.id] > Date.now(), 'morreu esperando o clã juntar: conta e desiste');
if (viz) {
  ok(E.evita[viz.id] > Date.now(), `desistir evita também o campo vizinho (${viz.nome}, ${Math.round(Math.hypot(viz.x - campo.x, viz.z - campo.z))} m)`);
  E.rev = null; E.evita = {}; E.mortesCampo = {}; s.tempo += REVANCHE.janela + 1;
  morre(); s.revancheMorteNpc(x, L, { tipo: 'jogador', guerra: true, nome: 'Ulric' }, viz);
  ok(!!E.rev, '1 morte num campo e 1 no vizinho: soma na mesma conta (a região)');
} else console.log('(sem campo vizinho a até', REVANCHE.evitaRaio, 'm deste campo: pulei os casos de vizinho)');
// time com jogador LONGE não segura a volta para casa depois de 5 quedas (BOT_MORTES)
const { timeJuntoDeJogador } = await import('../../shared/regra-bot.js');
const T = { membros: [p.id, L.id] }; L.time = T; p.x = L.x + 500; p.z = L.z;
ok(!timeJuntoDeJogador(s, L), 'no time do jogador, mas ele está a 500 m: não conta como junto');
p.x = L.x + 10; ok(timeJuntoDeJogador(s, L), 'jogador do time a 10 m: junto');
L.time = null;
