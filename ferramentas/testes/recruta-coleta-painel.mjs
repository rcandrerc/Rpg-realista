// Farmar recurso com o líder só no painel (André 2026-11-26: "todos estão zero mineração/hora"): o recruta vai ao veio DO
// RECURSO PEDIDO, leva ao Baú do Clã e, quando o vigor acaba e ele cai no Livre (caçando), volta à ordem quando o vigor
// volta. Peixe: só spot de lago e só com a pesca liberada na história. O painel mostra a quantidade exata (pt). Livre:
// membro de clã só gasta 20% do vigor (CLA.livreVigor).
// Uso: node ferramentas/testes/recruta-coleta-painel.mjs
import './_relogio-fixo.mjs'; // 26/12: sorte com semente (o peixe saiu 0 numa rodada em umas 100)
import { Simulacao, MAPA_CLAREIRA, contar, CLA } from '../../shared/index.js';
import './_com-mata.mjs'; // 2026-12-19: as nativas saíram do jogo (só plantadas); a rotina de lenha segue testada com árvore no mapa
import { sortearRecruta } from '../../shared/cla.js';
import './_tudo-aberto.mjs';
import { MORAL as MORAL_REGRA } from '../../shared/dados.js'; MORAL_REGRA.nova = false; MORAL_REGRA.dia.ligado = false; // a regra antiga da moral (faixas, Livre, cota de horas) continua atrás de MORAL.nova; a nova: moral-nova.mjs
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
let fake = Date.now(); const agoraReal = Date.now; Date.now = () => fake;

function montar(rec, aberto = true) {
  const s = new Simulacao(MAPA_CLAREIRA);
  const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 'c5' });
  a.criando = false; a.ciente = true; a.x = -24; a.z = 59; a.prog.ouro = 990000; a.prog.nivel = 60;
  s.comprarLote('A', { x0: -28, z0: 55, x1: -20, z1: 63 });
  const L = s.loteDe(a); a.prog.mochila.fill(null); a.prog.mochila[0] = { k: 'obra_bau_cla', n: 1 };
  s.cla('A', { acao: 'fundar', nome: 'Brasa' });
  s.construir('A', { k: 'bau_cla', x: -21.5, z: 61, r: 0 });
  const cla = a.prog.cla; cla.nv = 3; cla.sem = Date.now() + 9e9;
  const m = sortearRecruta(Math.random, CLA.tiers[0], 60, Date.now()); m.nv = 60; m.fn = { k: 'recurso', r: rec }; cla.m.push(m);
  s.removerJogador('A'); if (!s.loteDaConta('c5')) { s.lotes.set(L.def.id, L); L.dono = 'c5'; } // o terreno com o Baú fica
  s.paineis.set('PN', 'c5');
  s.entrarRecrutasSemLider([{ conta: 'c5', cla, raca: 'chama' }], 'PN');
  const x = s.recrutasNoMundo({ conta: 'c5' })[0], b = x.amiga;
  b.prog.prof = { ...b.prog.prof, min: 5000, len: 5000, pes: 5000 }; b.prog.vigor = { v: 92, m: 160, t: Date.now() }; // 2026-12-02: a ordem para nos 20% (32): sobram os mesmos 60 de antes
  b.prog.mochila[3] = { k: 'vara', n: 1 }; b.prog.mochila[4] = { k: 'picareta', n: 1 }; b.prog.mochila[5] = { k: 'machado', n: 1 };
  if (aberto) b.prog.hist = { ...(b.prog.hist || {}), p: 99 };
  s.painelFuncao('c5', cla, 'chama', m.id, { k: 'recurso', r: rec });
  const rodar = (min) => { for (let i = 0; i < min * 240; i++) { s.passo(0.25); fake += 250; } };
  return { s, cla, L, x, b, m, rodar };
}

// ferro: minera o ferro (não pedra nem cobre), leva ao Baú e o painel conta
{
  const T = montar('ferro');
  T.rodar(25);
  // 2026-12-03 (MINAS_PVP): o ferro de Vael ficou escasso (pontinhos longe, que voltam em 1 h): em 25 min ele corre os
  // pontinhos e ainda carrega o que pegou; conta o Baú mais a mochila
  const bau = contar(T.L.bauCla || [], 'minerio_ferro') + contar(T.b.prog.mochila, 'minerio_ferro');
  const outro = contar(T.L.bauCla || [], 'pedra') + contar(T.L.bauCla || [], 'minerio_cobre'); // a pedra que sai junto do ferro (COLETA.raro) fica na mochila
  ok(bau > 30 && outro === 0, `ferro: ${bau} no Baú do Clã e na mochila em 25 min (antes ia caçar), nada de pedra/cobre`);
  const pi = T.s.painelInfo('c5', T.cla, 'chama').m[0];
  ok(pi.pt?.i === 'minerio_ferro' && pi.pt.t > 30 && pi.ph?.n > 0, `painel: pegou ${pi.pt?.t} (~${pi.ph?.n}/h)`);
  // vigor acabou: Livre (caça); com o vigor de volta (acima dos 20% do piso + 10%) volta ao ferro
  T.b.prog.vigor = { v: 0, m: 160, t: Date.now() }; T.b.ia.av = { fase: 'escolher' };
  T.s.passoRecrutasSemLider();
  ok(T.b.ia.av?.fase === 'escolher', 'sem vigor: fica no Livre');
  // o vigor leva horas para voltar: os pontinhos de ferro de Vael (volta em 1 h) já nasceram de novo. Sem isso, com todos
  // vazios, não sobra ferro alcançável a pé (a Mina da Ilha e as de Aurora ficam do outro lado do mar)
  for (const v of T.s.veiosComuns.values()) v.volta = 0;
  T.b.prog.vigor = { v: 60, m: 160, t: Date.now() };
  T.s.passoRecrutasSemLider();
  ok(T.b.ia.av?.coleta === 'minerar' && T.b.ia.av.noTipo === 'ferro', 'vigor de volta: larga a caçada e volta ao veio de ferro');
}
// lenha e cristal também
for (const [rec, item] of [['lenha', 'lenha'], ['cristal', 'cristal']]) {
  const T = montar(rec);
  T.rodar(20);
  const n = contar(T.L.bauCla || [], item) + contar(T.b.prog.mochila, item);
  ok(n > 5, `${rec}: juntou ${n}`);
}
// peixe: spot de lago, pesca de verdade
{
  const T = montar('peixe');
  T.rodar(20);
  const n = (T.L.bauCla || []).concat(T.b.prog.mochila).reduce((s, o) => s + (o && ['lambari', 'tilapia', 'traira'].includes(o.k) ? o.n || 1 : 0), 0);
  ok(n > 5, `peixe: pescou ${n} no lago (antes rodava entre spots do mar)`);
}
// peixe sem a pesca liberada: diz o motivo em vez de rodar
{
  const T = montar('peixe', false);
  T.rodar(2);
  ok(!T.b.pesca && !(T.b.ia.av?.coleta === 'pescar'), 'pesca fechada: não fica indo de spot em spot');
  ok(/vara|Nico|pescaria/i.test(T.s.fazendoRecruta(T.b, { conta: 'c5' }) + JSON.stringify(T.b.ia.funcaoSt || '')), 'pesca fechada: diz o porquê');
}
// Livre: guarda 80% do vigor para o clã
{
  const T = montar('ferro');
  T.m.fn = undefined; T.s.painelFuncao('c5', T.cla, 'chama', T.m.id, { k: 'livre' });
  T.b.prog.vigor = { v: 100, m: 160, t: Date.now() };
  ok(T.x.vigorLivreAmiga(T.b) < 1, 'Livre com 100/160: não gasta (reserva 128)');
  T.b.prog.vigor = { v: 150, m: 160, t: Date.now() };
  ok(Math.abs(T.x.vigorLivreAmiga(T.b) - 22) < 0.5, 'Livre com 150/160: só 22 para gastar');
  T.b.ia.levar = { r: 'ferro', item: 'minerio_ferro', nome: 'x' };
  ok(Math.abs(T.x.vigorLivreAmiga(T.b) - 118) < 0.5, 'com ordem: gasta até os 20% (150 - 32 = 118), como no clã bot (André 2026-12-02)');
}

// rende (moral x comida): mais ou menos recurso por batida, mesmo vigor e mesma velocidade (André 2026-11-26)
// As três medidas saem da mesma hora e da mesma sorte, então só a moral muda entre elas (ronda 2026-11-30). Antes cada uma
// tinha a sua sorte e a sua hora, e em 25 min (~100 minérios) só o sorteio já mexia uns 10%: o teste caiu 3 vezes em 25
// rodadas da main (no GitHub, 75% chegou a dar 96; aqui dá de 80 a 86). Com a mesma sorte: 75% 85 · 100% 105 · 110% 111.
{
  const sorte = (s) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // mulberry32, como em _relogio-fixo.mjs
  const HORA = Date.UTC(2026, 10, 14, 15, 0, 0), aleatorio = Math.random; // 12h de Brasília: dia claro
  // 26/12: com uma sorte só, qualquer mudança no caminho do bot mudava o sorteio e a conta (100% dava 77 contra 72): soma três
  const medir = (mo) => [1, 2, 3].map((k) => umaVez(mo, k)).reduce((a, b) => ({ ...a, n: a.n + b.n }));
  const umaVez = (mo, k) => { // a moral dá o rende (faixaMoral): 70 = 100%, 95 = 110%, 40 = 75%
    fake = HORA; Math.random = sorte(k);
    const T = montar('ferro'); T.m.mo = mo; T.m.mt = Date.now(); T.b.prog.vigor = { v: 160, m: 160, t: Date.now() };
    T.rodar(25);
    const pi = T.s.painelInfo('c5', T.cla, 'chama').m[0];
    Math.random = aleatorio;
    return { n: contar(T.L.bauCla || [], 'minerio_ferro') + contar(T.b.prog.mochila, 'minerio_ferro'), pi, v: T.b.prog.vigor };
  };
  const A = medir(70), B = medir(95), C = medir(40);
  ok(B.n > C.n * 1.2 && A.n > C.n * 1.1, `rende muda a quantidade com o mesmo vigor: 75% ${C.n} · 100% ${A.n} · 110% ${B.n}`); // 110 x 100 fica no sorteio
  ok(B.pi.pt?.x > 0 && C.pi.pt?.x < 0 && !A.pi.pt?.x, `painel: a mais/menos pela moral (110%: +${B.pi.pt?.x}, 75%: ${C.pi.pt?.x})`);
}
Date.now = agoraReal;
