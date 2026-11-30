// Recruta do clã do JOGADOR também reforça e evolui o equipamento com o ouro dele (André 2026-11-30: "meus recrutas todos
// têm 50k+ e vejo um ou outro com uma parte +5 e nada de épico"). Antes só quem não tinha teto de nível (Cecília, Dario,
// Geada, clãs bot) melhorava; o recruta do jogador nunca. Mesmas regras do herói, e ele continua com o teto de nível.
// Uso: node ferramentas/testes/recruta-reforco.mjs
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
ok(a && x.AMIGA.recruta && !x.AMIGA.clanpc && !a.semTeto, 'recruta do jogador no mundo, com teto de nível');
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
ok(!a.semTeto, 'continua com o teto de nível (só o equipamento mudou)');
