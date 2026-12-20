// Cidade viva parte 2 (André 2026-12-18: "todos os prédios de entrar"): a Casa do Governador pronta é de entrar. O vão da
// porta da frente fica livre, as paredes seguram, o piso do térreo é chão (o herói anda lá dentro na altura do piso, não
// no telhado), a torre da frente e os móveis são sólidos; em obra continua o bloco da meia parede. Sem rede.
// Uso: node ferramentas/testes/cidade-governador-dentro.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const C = CLAS_NPC.find((c) => c.id === 'chama'), B = s.baseDoClaNpc(C);
const Cd = s.cidadeDe(B); delete Cd.gov;
s.refazerBases();
const D = s.basesDesenho[B.k], G = CIDADE.governador;
const gov = D.pecas.find((p) => p.m === G.m);
ok(!!gov, 'a Casa do Governador está no centro');
const y0 = gov.y, piso = y0 + G.dentro.pisos[0][4];
// sólido que bloqueia o corpo em (x, z): parede (topo bem acima do piso)
const parede = (x, z) => D.sol.some((o) => !o.piso && o.y1 > piso + 1 && Math.abs((x - o.x) * o.cos - (z - o.z) * o.sen) <= o.hw + 0.3 && Math.abs((x - o.x) * o.sen + (z - o.z) * o.cos) <= o.hd + 0.3);
ok(!D.sol.some((o) => o.hw >= 6 && o.hd >= 4.5 && o.y1 > piso + 3), 'não é mais um bloco fechado do tamanho da casa');
for (const dz of [6.5, 5, 3.85, 2, 0, -2, -3]) ok(!parede(B.x, B.z + dz), `da varanda até o fundo, pelo meio da porta, livre (z ${dz})`);
for (const [dx, dz, o] of [[3, 3.85, 'a parede da frente, à direita da porta'], [-3.5, 3.85, 'a parede da frente, à esquerda'], [0, -3.85, 'a parede do fundo'], [6.4, 0, 'a parede da direita'], [-6.4, 0, 'a parede da esquerda'], [-4.6, 2.7, 'a torre da frente (fechada)'], [3.4, -0.9, 'a mesa do Intendente']])
  ok(parede(B.x + dx, B.z + dz) || D.sol.some((q) => Math.hypot(q.x - (B.x + dx), q.z - (B.z + dz)) < 0.6), o);
s.terreno.porCasasDosJogadores?.(s.solidosBase);
const h = s.terreno.altura(B.x, B.z, piso + 0.2);
ok(Math.abs(h - piso) < 0.05, `lá dentro o chão é o piso do térreo (${h.toFixed(2)} = ${piso.toFixed(2)}), não o telhado`);
for (const m of G.dentro.moveis) ok(D.pecas.some((p) => p.m === m[0] && Math.abs(p.x - (B.x + m[1])) < 0.01 && Math.abs(p.z - (B.z + m[2])) < 0.01), `móvel lá dentro: ${m[0]}`);
// em obra: o bloco da meia parede de antes
Cd.gov = { m: {}, fim: 0, c: Date.now() };
s.refazerBases();
const Do = s.basesDesenho[B.k];
ok(Do.pecas.some((p) => p.m === G.m + '_obra') && !Do.pecas.some((p) => p.m === 'mesa' && Math.abs(p.z - (B.z - 0.9)) < 0.01), 'em obra: a meia parede, sem móveis lá dentro');
