// Clã sobe de nível e o salão cresce (André 2026-11-29: "upei o nível do clã... os baús sumiram"; os baús ficavam na
// frente do salão e no Nv 5 a pousada de 12 m engoliu eles): os móveis do líder na área da base que ficariam dentro das
// paredes novas saem para a frente do salão novo (ou o lugar livre mais perto), com o que tem dentro. Nada some.
// Uso: node ferramentas/testes/base-subir-nivel.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { naAreaBase, retPeca } from '../../shared/simulacao.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.prog.cla.nv = 4;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), L = s.loteDe(a), A4 = s.areaBase(L);
ok(B && B.nv === 4 && L, 'base no Nv 4 (sobrado)');
// a frente do salão no Nv 4 fica em z-1 (salão 9x11, de z-12 a z-1); os baús logo na frente, fora do corredor do portão
const pos = [[-7.8, -3, 'bau', 'p90'], [-7.8, -4.8, 'bau', 'p91'], [-6.5, -0.2, 'bau', 'p93'], [B.x > 0 ? 0 : 0, 0, null, null]].filter((o) => o[2]);
for (const [dx, dz, k, id] of pos) L.pecas.push({ id, k, x: B.x + dx, z: B.z + dz, r: 0, lote: L.def.id });
ok(L.pecas.filter((p) => /^p9/.test(p.id)).every((p) => naAreaBase(retPeca(p), A4)), 'no Nv 4 os baús estão em lugar livre');
L.baus = { p90: { nv: 0, it: [{ k: 'barra_ferro', n: 7 }, null] }, p91: { nv: 0, it: [{ k: 'lenha', n: 30 }] } };
s.eventos = [];
a.prog.cla.nv = 5; s.baseDoClaMudou(a);
const A5 = s.areaBase(L), b = ['p90', 'p91', 'p93'].map((id) => L.pecas.find((p) => p.id === id));
ok(b.every(Boolean), 'nenhum baú sumiu');
ok(b.every((p) => naAreaBase(retPeca(p), A5)), 'nenhum ficou dentro da pousada nova');
ok(b.every((p) => p.z > B.z + 10), 'foram para longe, perto da cerca da frente (André: "move bem pra longe, pode na cerca")');
ok(b[2].x !== -6.5 + B.x || b[2].z !== B.z - 0.2, 'o baú embaixo do beiral da pousada (fora da parede, dentro do desenho) também sai');
ok(L.baus.p90?.it[0]?.n === 7 && L.baus.p91?.it[0]?.n === 30, 'o que tinha dentro continua');
ok(s.eventos.some((e) => e.t === 'aviso' && /salão do clã cresceu/.test(e.texto)), 'o líder recebe o aviso');
ok(s.eventos.some((e) => e.t === 'lote' && e.lote === L.def.id && e.pecas.some((p) => p[0] === 'p90' && p[3] > B.z - 2)), 'o app recebe o lote com os baús no lugar novo');
const antes = JSON.stringify(L.pecas);
s.refazerBases();
ok(JSON.stringify(L.pecas) === antes, 'carregar de novo não mexe em nada');
// o baú preso de um save antigo (reiniciar o servidor): sai também
const p90 = L.pecas.find((p) => p.id === 'p90'); p90.z = B.z - 4.5;
s.refazerBases();
ok(naAreaBase(retPeca(p90), s.areaBase(L)), 'save com baú dentro do salão: sai ao carregar');
