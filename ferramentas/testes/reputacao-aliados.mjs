// Reputação com os outros clãs (André 2026-12-04, shared/reputacao.js): o líder de outro clã só entra no time com
// reputação Conhecido ou mais, pelo tempo da semana do nível; no time só luta (sem pack, encomenda nem ordem); a
// reputação cai só com o tempo sem missão. Seus recrutas seguem obedecendo como sempre.
// Uso: node ferramentas/testes/reputacao-aliados.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO } from '../../shared/index.js';
import { nivelRep, multRep, semanaBrasilia, saldoSemana } from '../../shared/reputacao.js';
import { relogio } from './_relogio-fixo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador');
const F = s.adicionarJogador('F', 'Fogo', undefined, { conta: 601 }); F.criando = false; F.ciente = true;
F.prog.nivel = 20; F.prog.ouro = 90000; F.x = rec.x + 1; F.z = rec.z;
s.cla('F', { acao: 'fundar', nome: 'Brasil' }); F.prog.cla.nv = 3;
s.cla('F', { acao: 'recrutar', tier: 'veterano' });
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar?.('F', false);
const dario = s.amigosIa.find((x) => x.AMIGA.id === 'dario'), d = dario.amiga;
F.x = d.x + 1; F.z = d.z;
const avisos = (f) => { s.eventos = []; f(); return s.eventos.filter((e) => e.t === 'aviso').map((e) => e.texto); };

// 1) Neutro: não vem, e diz o que fazer
const a1 = avisos(() => s.time('F', { acao: 'convidar', com: d.id }));
ok(!d.time && a1.some((t) => t.includes('ainda é Neutro')), `Neutro: recusa (${a1.join(' | ')})`);
// 2) Conhecido: vem, com o tempo da semana
ok(nivelRep(99) === 0 && nivelRep(100) === 1 && nivelRep(900) === 4, 'níveis da reputação');
const M = s.multCla('chama'); s.ganharRep(F, 'chama', Math.round(100 * M));
const a2 = avisos(() => s.time('F', { acao: 'convidar', com: d.id }));
ok(d.time && d.time === F.time && a2.some((t) => t.startsWith('Guarda da Chama veio ajudar: sobram 60 min')), `Conhecido: entra (${a2.join(' | ')})`);
// 3) clã mais alto pede mais pontos: Nv 5 = 2x
ok(nivelRep(150, multRep(5)) === 0 && nivelRep(200, multRep(5)) === 1 && nivelRep(1799, multRep(5)) === 3 && nivelRep(1800, multRep(5)) === 4, 'clã Nv 5: Conhecido 200 ... Irmão 1800');
// 4) o relógio corre só com ele no time: 1 h e ele sai
const t0 = Date.now(); s.repT = 0; s.passoReputacao(t0 + 1800e3);
ok(d.time === F.time && Math.round(saldoSemana(F.prog.rep.chama) / 60) === 30, 'meia hora no time: sobram 30 min');
s.repT = 0; const a4 = avisos(() => s.passoReputacao(t0 + 3700e3));
ok(!d.time && a4.some((t) => t.startsWith('Acabou seu tempo com Guarda da Chama')), `tempo acabou: ele sai (${a4.join(' | ')})`);
const a5 = avisos(() => s.time('F', { acao: 'convidar', com: d.id }));
ok(!d.time && a5.some((t) => t.includes('nesta semana')), `sem tempo na semana: recusa (${a5.join(' | ')})`);
// 5) segunda-feira: o tempo volta cheio (sem acumular)
ok(semanaBrasilia(Date.UTC(2026, 11, 7, 3, 0)) === '2026-12-07' && semanaBrasilia(Date.UTC(2026, 11, 7, 2, 59)) === '2026-11-30', 'a semana vira na segunda 00h de Brasília');
relogio.andar(7 * 86400e3); F.prog.rep.chama.u = Date.now() - 86400e3; // fez missão ontem (sem a queda)
ok(s.podeChamarCla(F, 'chama') === '' && saldoSemana(s.repCom(F, 'chama')) === REPUTACAO.semana[1], 'semana nova: 1 h de novo');
// 6) a reputação cai só com o tempo sem missão (3 dias livres, depois 5 por dia)
const R = s.repCom(F, 'chama'); R.r = Math.round(300 * M); R.u = Date.now() - 5 * 86400e3; R.q = 0;
ok(s.repCom(F, 'chama').r === Math.round(300 * M) - 10, `5 dias sem missão: -10 (${R.r})`);
s.ganharRep(F, 'chama', 30);
ok(R.r === Math.round(300 * M) + 20 && R.q === 0, 'missão: sobe e zera a queda');
// 7) a lista da aba Aliados: os clãs da Chama
const L = s.aliadosInfo(F);
ok(L.length >= 2 && L.every((c) => c.id.startsWith('chama')) && L.find((c) => c.id === 'chama')?.nivel === 'Amigo' && L.find((c) => c.id === 'chama')?.sobra === 7200, `aba Aliados: ${L.map((c) => `${c.n} ${c.nivel} ${c.sobra}s`).join(', ')}`);
// 8) o save guarda a reputação (progressoValido)
{ const { progressoValido } = await import('../../shared/progresso.js'); const p = progressoValido(JSON.parse(JSON.stringify(F.prog)));
  ok(p.rep?.chama?.r === F.prog.rep.chama.r && p.rep.chama.sem === F.prog.rep.chama.sem, 'o save guarda a reputação'); }
