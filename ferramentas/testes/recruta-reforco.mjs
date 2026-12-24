// Recruta do clã do JOGADOR também reforça e evolui o equipamento com o ouro dele (André 2026-11-30: "meus recrutas todos
// têm 50k+ e vejo um ou outro com uma parte +5 e nada de épico"). Antes só quem não tinha teto de nível (Cecília, Dario,
// Geada, clãs bot) melhorava; o recruta do jogador nunca. Mesmas regras do herói, e ele continua com o teto de nível.
// Uso: node ferramentas/testes/recruta-reforco.mjs
import './_relogio-fixo.mjs'; // 24/12: sorte com semente e relógio que só anda com a simulação: o mesmo resultado em toda máquina (falhava às vezes no CI)
import { Simulacao, MAPA_CLAREIRA, HISTORIA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const L = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }); L.criando = false; L.ciente = true; L.prog.ouro = 90000; L.prog.nivel = 70;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('A', false);
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); L.prog.cla.nv = 3;
const rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); L.x = rec.x + 1; L.z = rec.z;
s.cla('A', { acao: 'recrutar', tier: 'recruta' });
const x = s.recrutasNoMundo(L)[0], a = x?.amiga;
ok(a && x.AMIGA.recruta && !x.AMIGA.clanpc && a.semTeto, 'recruta do jogador no mundo, sem teto de nível (como todo bot, 2026-12-02)');
a.prog.hist = { v: 2, p: HISTORIA.length, ac: false, e: 0, n: 0, m: 0 }; a.prog.nivel = 70;
a.prog.atr = { ...(a.prog.atr || {}), for: 60, int: 20 }; a.prog.mochila.fill(null);
for (const l of Object.keys(a.prog.equip)) a.prog.equip[l] = null;
a.prog.equip.espada = { k: 'espada', r: 1 }; a.prog.ouro = 50000;
{
  const rr = Math.random; Math.random = () => 0; const n = x.reforcoAmiga(a); Math.random = rr;
  ok(n > 0 && (a.prog.equip.espada.e | 0) === n, `reforçou a espada Rara com o ouro dele: +${a.prog.equip.espada.e}`);
  ok(a.prog.ouro < 50000 && a.prog.ouro >= x.reservaAmiga(a), `pagou com o ouro dele e guardou a reserva (${a.prog.ouro})`);
}
{
  a.prog.equip.espada = { k: 'espada', r: 1, e: 2 };
  ok(!x.evoluirQualAmiga(a), 'sem runa: não evolui');
  const R = s.receitaEvoluir(a.prog.equip.espada);
  let i = 0; for (const [k, n] of Object.entries(R.usa)) a.prog.mochila[i++] = { k, n };
  const evo = x.evoluirQualAmiga(a);
  ok(evo && evo.l === 'espada', 'com runa Épica e material: vai evoluir a espada');
}
ok(a.semTeto, 'continua sem teto de nível (só o equipamento mudou)');
// opção A (André 2026-11-30): Rara que sobra vira catalisador, a Mirela faz o Épico e ele guarda catalisador e material
import { CATALISADOR as CAT, ITENS as IT } from '../../shared/index.js';
import { guardar } from '../../shared/progresso.js';
{
  for (const l of Object.keys(a.prog.equip)) a.prog.equip[l] = null;
  a.prog.equip.espada = { k: 'espada', r: 1, e: 3 }; a.prog.equip.corpo = { k: 'peitoral', r: 2 };
  a.prog.mochila.fill(null); a.prog.ouro = 50000;
  for (let i = 0; i < 5; i++) a.prog.mochila[i] = { k: 'calca', r: 1 }; // 5 calças Raras sobrando (a calça do corpo fica vazia: veste 1)
  a.prog.mochila[5] = { k: 'calca', r: 1, cad: 1 }; // trancada: nunca mexe
  const rr = Math.random; Math.random = () => 0.5; x.arrumarMochilaAmiga(a); Math.random = rr;
  ok(a.prog.equip.pernas?.k === 'calca', 'vestiu uma calça Rara');
  ok(!a.prog.mochila.some((o) => o?.k === 'calca' && !o.cad), 'as outras 4 viraram catalisador (não foram para a loja)');
  ok(a.prog.mochila.filter((o) => o?.k === CAT.armadura[0]).reduce((s2, o) => s2 + o.n, 0) >= 4, 'ganhou Selos Raros e guardou');
  ok(a.prog.mochila.some((o) => o?.k === 'calca' && o.cad), 'peça trancada ficou');
  ok(a.evolucao.some((e) => e.o === 'destruir'), 'destruir entra no diário');
}
{
  ok(x.pecaEvoluirAmiga(a)?.l === 'espada', 'a arma Rara vem antes (o peitoral já é Épico)');
  ok(!x.sinteseQualAmiga(a), 'sem 10 Runas Raras: não vai à Mirela');
  a.prog.mochila[10] = { k: CAT.arma[0], n: 10 };
  const sn = x.sinteseQualAmiga(a);
  ok(sn && sn.k === CAT.arma[1], `com 10 Runas Raras e ouro: vai sintetizar ${IT[sn?.k]?.nome}`);
  const ouro0 = a.prog.ouro, antes = new Set(a.evolucao);
  a.ia.av = { fase: 'sintese', sin: sn, ate: s.tempo + 900 }; a.morto = false;
  let t = 0; for (; t < 20 * 900 && a.ia.av.fase === 'sintese'; t++) { x.passoSozinhoAmiga(a, 0.05); s.passo(0.05); }
  ok(a.prog.mochila.some((o) => o?.k === CAT.arma[1]), `a Mirela fez a Runa Épica (${(t * 0.05).toFixed(0)} s)`);
  // no caminho até a Mirela ele pode reforçar a espada com o ouro dele (o diário anota "N de ouro"): esse ouro não é da síntese
  const reforco = a.evolucao.filter((e) => !antes.has(e) && e.o === 'reforco').reduce((t, e) => t + (Number(/(\d+) de ouro/.exec(e.txt)?.[1]) || 0), 0);
  ok(a.prog.ouro === ouro0 - CAT.sintese.custo[2].ouro - reforco, `pagou o preço da síntese (${ouro0 - a.prog.ouro} de ouro, ${reforco} no reforço do caminho)`);
  a.prog.mochila[11] = { k: 'barra_ferro', n: 4 }; a.prog.mochila[12] = { k: 'lenha', n: 12 };
  const rr = Math.random; Math.random = () => 0.5; x.arrumarMochilaAmiga(a); Math.random = rr;
  ok(a.prog.mochila.some((o) => o?.k === CAT.arma[1]) && a.prog.mochila.some((o) => o?.k === 'barra_ferro'), 'não vendeu a runa nem o material da evolução');
  guardar(a.prog.mochila, { k: 'lenha', n: 6 }); // a lenha da base do clã pode ter levado um pouco
  ok(x.evoluirQualAmiga(a)?.l === 'espada', 'agora quer evoluir a espada para Épica');
}
// poupança do leilão trava só o preço da meta (André 2026-12-01: "50 mil e o equipamento +1")
{
  a.prog.ouro = 50000; a.leilaoBot = { poupado: 49000, visto: 50000, log: [], meta: { preco: 3000 } };
  ok(x.reservaAmiga(a) < 5000, `com 49 mil poupados e meta de 3 mil, a reserva do reforço é ${x.reservaAmiga(a)}`);
  a.prog.equip.espada = { k: 'espada', r: 1, e: 1 };
  const rr = Math.random; Math.random = () => 0; const n = x.reforcoAmiga(a); Math.random = rr;
  ok(n > 0, `reforçou mesmo com a poupança grande (+${a.prog.equip.espada.e})`);
  delete a.leilaoBot;
}
