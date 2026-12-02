// Travas achadas na simulação do mundo sem jogador (2026-12-02): (1) o líder não manda buscar recurso que não tem lugar do
// lado do clã (todo lago de pesca fica do lado da Chama; a Geada passava o dia na ordem "peixe" sem achar onde pescar);
// (2) sem combustível a caravana não chama os recrutas (eles ficavam o dia em "Proteger o líder" esperando);
// (3) o galão usa o tecido da mochila do líder quando o Baú do Clã não tem. Uso: node ferramentas/testes/cla-bot-sem-lugar.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, contar } from '../../shared/index.js';
import { sortearRecruta, RECURSOS_CLA } from '../../shared/cla.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
ok(!s.lugarRecursoAmiga(L, RECURSOS_CLA.peixe), 'do lado da Geada não há lago de pesca');
E.m.length = 0; E.cofre = 1e6;
for (let i = 0; i < 3; i++) { const m = sortearRecruta(Math.random, CLA.tiers[0], 30, Date.now()); E.m.push(m); s.criarRecrutaNpc(C, m, true); }
const ctxs = s.amigosIa.filter((x) => x.amiga);
let peixe = 0;
for (let i = 0; i < 40; i++) {
  E.bau = Array(CLA.bauCla).fill(null); E.dsp = { ...(E.dsp || {}), fome: 1 }; // fome: a despensa pede comida (peixe) com força total
  for (const m of E.m) m.fn = null;
  s.ordensLiderNpc(C, E, L, ctxs, false, Math.random);
  peixe += E.m.filter((m) => m.fn?.k === 'recurso' && m.fn.r === 'peixe').length;
}
ok(peixe === 0, `com fome e sem lago do lado dela, a Geada não manda buscar peixe (${peixe} ordens)`);
// galão com o tecido da mochila do líder
E.bau = Array(CLA.bauCla).fill(null); E.bau[0] = { k: 'carvao', n: 40 };
L.prog.mochila.fill(null); L.prog.mochila[0] = { k: 'tecido', n: 20 }; L.prog.carrinho = { comb: 0 };
ok(s.galoesNpc(E, L, 800), 'fez os galões com o carvão do baú e o tecido da mochila do líder');
ok(contar(L.prog.mochila, 'galao') > 0 && contar(L.prog.mochila, 'tecido') < 20, `galões ${contar(L.prog.mochila, 'galao')}, tecido ${contar(L.prog.mochila, 'tecido')}`);
// sem tecido nenhum: sem combustível, e a caravana não chama ninguém
L.prog.mochila.fill(null); E.bau = Array(CLA.bauCla).fill(null);
ok(!s.galoesNpc(E, L, 800), 'sem tecido: sem combustível');
// farm de tecido e de todo material de bicho (André 2026-12-02)
ok(['couro', 'carne', 'tecido', 'fragmento'].every((k) => RECURSOS_CLA[k]?.coleta === 'cacar') && RECURSOS_CLA.cristal?.coleta === 'minerar', 'ordens de caça: couro, carne, tecido e fragmento; cristal segue de mineração');
L.prog.carrinho = { lv: 1, comb: 0 }; L.prog.mochila.fill(null); E.bau = Array(CLA.bauCla).fill(null);
ok(s.faltaCarroNpc(C, E, L).tecido === 1, 'com carrinho e sem tecido: o líder pede tecido (galões)');
L.prog.mochila[0] = { k: 'tecido', n: 10 };
ok(!s.faltaCarroNpc(C, E, L).tecido, 'com 10 tecidos: não pede mais');
