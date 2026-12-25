// Base do clã segura (André 2026-11-24: "a área dentro da nossa base deve ser safe igual os totens, somente a área da
// base mesmo, sem raio de segurança"): a terra da cidade inteira (raio da Era) vale a regra do totem
// (monstro não persegue nem bate, vida volta mais rápido); 1 m para fora do círculo, não.
// Uso: node ferramentas/testes/base-segura.mjs
import { Simulacao, MAPA_CLAREIRA, TOTENS } from '../../shared/index.js';
import { naAreaSegura, naBaseSegura, AREAS_SEGURAS_BASE } from '../../shared/dados.js';
import { acharLugarBase } from '../../shared/base.js';
import { raioCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla || {}));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.prog.cla.nv = 2; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a);
ok(B, 'base fundada');
const r = raioCidade(B);
ok(AREAS_SEGURAS_BASE.filter((c) => c.k === B.k).length === 1, 'uma área segura por cidade');
for (const [dx, dz] of [[0, 0], [r - 0.5, 0], [-r + 0.5, 0], [0, r - 0.5], [0, -r + 0.5], [r * 0.7, r * 0.7]]) ok(naBaseSegura(B.x + dx, B.z + dz) && naAreaSegura(B.x + dx, B.z + dz), `dentro da cidade é seguro (${dx.toFixed(0)}, ${dz.toFixed(0)})`);
ok(!naBaseSegura(B.x + r + 1, B.z) && !naAreaSegura(B.x, B.z - r - 1), '1 m fora da cidade não é seguro (sem raio a mais)');
ok(TOTENS.lista.every((t) => naAreaSegura(t.x, t.z)), 'totens continuam seguros');
// veneno e sangramento não pegam dentro (feridaDot, a mesma regra do totem); fora pega
a.x = B.x; a.z = B.z; a.vida = 100;
s.feridaDot(a, { n: 10, k: 'veneno' });
ok(a.vida === 100, 'dentro da base o veneno não tira vida');
a.x = B.x + r + 2;
s.feridaDot(a, { n: 10, k: 'veneno' });
ok(a.vida === 90, 'fora da cidade (2 m da beirada) o veneno tira');
// a cidade cresce com o clã: a área segura também
s.basesCla[B.k].nv = 5; s.refazerBases();
const r5 = raioCidade(s.basesCla[B.k]);
ok(r5 > r && naBaseSegura(B.x + r5 - 0.5, B.z) && !naBaseSegura(B.x + r5 + 1, B.z), `no Nv 5 vale o raio maior (${r5} m)`);
// a cidade mudada de lugar leva a área segura junto
const de = B.x; s.basesCla[B.k].x = de + 500; s.refazerBases();
ok(naBaseSegura(de + 500, B.z) && !naBaseSegura(de, B.z), 'cidade mudada: a área segura vai junto');
