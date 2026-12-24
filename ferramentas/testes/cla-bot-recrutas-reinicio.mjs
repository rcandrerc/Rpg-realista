// Os recrutas de TODO clã bot sobrevivem ao reinício do servidor (18/12, André: "a Moana está sem recruta nenhum, com mais
// de 100 mil de gold"). O nome "Brazier Keepers" tem 21 letras; a regra do nome do clã do jogador (CLA.nome, até 20)
// fazia o claValido devolver null no carregarClasNpc e o clã voltava sem ninguém a cada reinício.
// Uso: node ferramentas/testes/cla-bot-recrutas-reinicio.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
let salvo = null; s.aoClasNpc = (c) => { salvo = JSON.parse(JSON.stringify(c)); };
for (const C of CLAS_NPC) {
  const E = s.clasNpc[C.id]; E.nv = 5; E.m.length = 0; delete E.fora;
  const m = sortearRecruta(Math.random, CLA.tiers[0], 30, Date.now()); m.fn = { k: 'grind' }; E.m.push(m);
}
s.salvarClasNpc();
const s2 = new Simulacao(MAPA_CLAREIRA); s2.carregarClasNpc(salvo);
for (const C of CLAS_NPC) ok(s2.clasNpc[C.id].m.length === 1 && s2.clasNpc[C.id].m[0].id === salvo[C.id].m[0].id, `${C.n} (${C.n.length} letras): o recruta continua depois do reinício`);
// nomes em inglês (André 2026-12-24): nenhum passa mais do limite do jogador; o reinício de todos segue coberto acima
ok(CLAS_NPC.every((C) => C.n.length >= CLA.nome.min), 'todo clã bot tem nome (o de nome comprido, caso da Moana até 24/12, segue coberto pelo laço acima)');
