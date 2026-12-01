// O time espera quem caiu (André 2026-11-30: "toda vez que desconecta ou deslogo o time é desfeito... até 5 minutos de
// retorno, os bichos estão lá me esperando"; "depois disso o time é desfeito... a tarefa que foi determinada por último").
// Segue a ordem do servidor (server/index.js onLeave/onJoin): sairRecrutas, amigaSair, removerJogador; na volta
// adicionarJogador, voltarAoTime, entrarRecrutas. Uso: node ferramentas/testes/time-espera.mjs
import { Simulacao, MAPA_CLAREIRA, TIME } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

function montar() {
  const s = new Simulacao(MAPA_CLAREIRA);
  const L = s.adicionarJogador('L1', 'André', undefined, { conta: 71 }); L.criando = false; L.ciente = true; L.prog.nivel = 40; L.prog.ouro = 90000;
  const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); L.x = r.x + 1; L.z = r.z;
  s.cla('L1', { acao: 'fundar', nome: 'Teste Espera' }); L.prog.cla.nv = 6;
  s.cla('L1', { acao: 'recrutar', tier: 'recruta' }); s.cla('L1', { acao: 'recrutar', tier: 'recruta' });
  for (const m of L.prog.cla.m) s.cla('L1', { acao: 'funcao', id: m.id, fn: { k: 'seguir' } });
  const I = s.adicionarJogador('I1', 'Irmão', undefined, { conta: 72 }); I.criando = false; I.x = L.x + 2; I.z = L.z;
  for (let i = 0; i < 20; i++) s.passo(0.05);
  L.time.membros.push('I1'); I.time = L.time; // o convite pede amizade: atalho
  return { s, L, I };
}
const sair = (s, j) => { s.sairRecrutas(j); for (const ctx of s.amigosIa) ctx.amigaSair(j.id); s.removerJogador(j.id); };
const entrar = (s, id, conta, nome, salvos) => {
  const j = s.adicionarJogador(id, nome, undefined, { conta, progresso: undefined }); j.criando = false; j.ciente = true;
  return j;
};

{ // caiu e voltou em 1 min: tudo como estava
  const { s, L, I } = montar();
  const T = L.time, as = s.recrutasNoMundo(L).map((x) => x.amiga);
  ok(as.length === 2 && as.every((a) => a.time === T) && I.time === T && T.membros.length === 4, `time montado: ${T.membros.join(', ')}`);
  const prog = L.prog, onde = { x: L.x, z: L.z };
  const antes = as.map((a) => ({ x: a.x, z: a.z }));
  s.eventos = [];
  sair(s, L);
  ok(I.time === T && T.membros.includes('aus:c71') && T.lider === 'aus:c71', `saiu: o time continua com a vaga dele (${T.membros.join(', ')})`);
  ok(as.every((a) => a.time === T && s.jogadores.has(a.id)), 'os recrutas continuam no time e no mundo');
  ok(s.eventos.some((e) => e.t === 'aviso' && e.para === 'I1' && /espera 10 min/.test(e.texto)), 'o irmão é avisado que o time espera');
  ok(!s.eventos.some((e) => e.t === 'time' && e.fase === 'fim' && e.para === 'I1'), 'o time do irmão não acaba');
  for (let i = 0; i < 20 * 60; i++) s.passo(0.05);
  ok(as.every((a, k) => a.time === T && Math.hypot(a.x - antes[k].x, a.z - antes[k].z) < 3), `1 min depois: esperando no mesmo lugar (${as.map((a, k) => Math.hypot(a.x - antes[k].x, a.z - antes[k].z).toFixed(1)).join(', ')} m)`);
  s.eventos = [];
  const N = s.adicionarJogador('L2', 'André', undefined, { conta: 71, progresso: prog }); N.criando = false; N.ciente = true; N.x = onde.x; N.z = onde.z;
  s.voltarAoTime(N); s.cobrarCla(N); s.entrarRecrutas(N);
  ok(N.time === T && T.lider === 'L2' && !T.membros.some((k) => k.startsWith('aus:')) && !T.aus, `voltou: de novo no time e líder (${T.membros.join(', ')})`);
  ok(as.every((a) => a.time === T && s.jogadores.has(a.id)), 'os recrutas são os mesmos, no time');
  ok(s.eventos.some((e) => e.t === 'aviso' && e.para === 'I1' && /voltou/.test(e.texto)), 'o irmão vê que ele voltou');
  N.x += 15;
  for (let i = 0; i < 20 * 15; i++) s.passo(0.05);
  ok(as.every((a) => Math.hypot(a.x - N.x, a.z - N.z) < 6), `e voltam a seguir ele (${as.map((a) => Math.hypot(a.x - N.x, a.z - N.z).toFixed(1)).join(', ')} m)`);
}
{ // não voltou em 10 min: sai do time e cada recruta vai para a última ordem
  const { s, L, I } = montar();
  const T = L.time, xs = s.recrutasNoMundo(L);
  L.prog.cla.m[0].fn = { k: 'grind' }; L.prog.cla.m[1].fn = { k: 'livre' }; // a última ordem do painel
  sair(s, L);
  for (let i = 0; i < 20 * 5; i++) s.passo(0.05);
  ok(I.time === T && xs.every((x) => x.amiga.time === T), 'antes do prazo: ainda no time');
  for (const e of Object.values(T.aus)) e.ate = Date.now() - 1;
  s.eventos = [];
  s.passoTimes(1.1); // o passo de 1 s das vagas (s.passo limpa os eventos a cada quadro)
  ok(!s.times?.has(T) && !I.time, 'o prazo acabou: o time desfez (sobrou só o irmão)');
  ok(s.eventos.some((e) => e.t === 'aviso' && e.para === 'I1' && /não voltou|acabou/.test(e.texto)), 'o irmão é avisado');
  for (let i = 0; i < 30; i++) s.passo(0.05);
  ok(xs.every((x) => x.amiga && !x.amiga.time && s.jogadores.has(x.amiga.id)), 'recrutas fora do time, no mundo');
  ok(xs[0].amiga.ia.fase !== 'seguir' && !xs[0].amiga.ia.noTime, `o do Grind segue a ordem (av=${JSON.stringify(xs[0].amiga.ia.av?.fase)})`);
  const N = s.adicionarJogador('L3', 'André', undefined, { conta: 71, progresso: L.prog }); N.criando = false;
  ok(!s.voltarAoTime(N) && !N.time, 'voltando depois do prazo: sem time');
}
{ // servidor reiniciou: o time gravado volta quando eles entram
  const { s, L, I } = montar();
  const salvos = s.timesParaSalvar();
  ok(salvos.length === 1 && salvos[0].membros.join() === 'c71,c72' && salvos[0].lider === 'c71', `gravado: ${JSON.stringify(salvos)}`);
  const s2 = new Simulacao(MAPA_CLAREIRA);
  const I2 = s2.adicionarJogador('I9', 'Irmão', undefined, { conta: 72 }); I2.criando = false;
  ok(s2.voltarAoTime(I2, salvos) && I2.time && I2.time.membros.includes('aus:c71') && I2.time.lider === 'aus:c71', 'o irmão entrou primeiro: time com a vaga do André');
  ok(salvos.length === 0, 'o gravado foi usado');
  const L2 = s2.adicionarJogador('L9', 'André', undefined, { conta: 71 }); L2.criando = false;
  ok(s2.voltarAoTime(L2, salvos) && L2.time === I2.time && I2.time.lider === 'L9' && I2.time.membros.length === 2, 'o André entrou: o mesmo time, ele líder');
  const velho = [{ lider: 'c71', membros: ['c71', 'c72'], t: Date.now() - (TIME.ausencia + 5) * 1000 }];
  const s3 = new Simulacao(MAPA_CLAREIRA);
  const L3 = s3.adicionarJogador('L8', 'André', undefined, { conta: 71 }); L3.criando = false;
  ok(!s3.voltarAoTime(L3, velho) && !L3.time, 'gravado há mais de 10 min: não volta');
}
{ // saiu do time do irmão de propósito antes de sair do jogo: o irmão não fica esperando
  const { s, L, I } = montar();
  s.time('L1', { acao: 'sair' });
  sair(s, L);
  ok(!I.time, 'o irmão sem time, sem vaga guardada');
}
