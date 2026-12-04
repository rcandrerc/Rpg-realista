// O time segura o lugar onde o jogador caiu por 3 min (André 2026-12-04: "sempre que eu morrer, ele fica por 3 minutos ali
// na região e depois vai e me segue"; recruta e líder igual), shared/regra-bot.js SEGURA_MORTE.
// Uso: node ferramentas/testes/segura-morte.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { SEGURA_MORTE, segurarLugarNaMorte } from '../../shared/regra-bot.js';
import './_relogio-fixo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador');
const A = s.adicionarJogador('A', 'Fogo', undefined, { conta: 701 }); A.criando = false; A.ciente = true;
A.prog.nivel = 20; A.prog.ouro = 90000; A.x = rec.x + 1; A.z = rec.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); A.prog.cla.nv = 3;
s.cla('A', { acao: 'recrutar', tier: 'veterano' });
const r = s.recrutasNoMundo(A).find((x) => x.amiga).amiga;
r.x = A.x + 1; r.z = A.z; s.time('A', { acao: 'convidar', com: r.id });
ok(r.time && r.time === A.time, 'recruta no time');
ok(SEGURA_MORTE.s === 180, '3 minutos');

// caiu: o recruta fica onde ele caiu
const x0 = A.x, z0 = A.z;
A.vida = 0; s.morrer(A, null);
ok(r.ia.ordem?.tipo === 'espera' && r.ia.ordem.morte && Math.hypot(r.ia.ordem.x - x0, r.ia.ordem.z - z0) < 0.01 && Math.abs(r.ia.ordem.ate - s.tempo - 180) < 0.01, 'morreu: o recruta segura onde ele caiu');
for (let i = 0; i < 100; i++) s.passo(0.05); // renasceu no totem
ok(!A.morto && Math.hypot(A.x - x0, A.z - z0) > 5, `levantou longe (${Math.round(Math.hypot(A.x - x0, A.z - z0))} m)`);
for (let i = 0; i < 20 * 60; i++) s.passo(0.05);
ok(Math.hypot(r.x - x0, r.z - z0) < 3 && r.ia.ordem?.tipo === 'espera', `1 min depois: continua lá (${Math.hypot(r.x - x0, r.z - z0).toFixed(1)} m)`);
for (let i = 0; i < 20 * 125; i++) s.passo(0.05);
ok(!(r.ia.ordem && r.ia.ordem.ate > s.tempo), 'passou dos 3 min: a ordem acabou, vai atrás dele');
// sem time ou bot: nada
ok(segurarLugarNaMorte(s, r) === 0, 'bot que cai não segura ninguém');
