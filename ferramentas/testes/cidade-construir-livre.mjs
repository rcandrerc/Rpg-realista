// A terra da cidade é o lote do dono (André 2026-12-18 16:37: "a cidade é meu lote... Se eu quiser construir uma torre no
// meio do nada dentro da cidade, eu posso... uma parede do jeito que eu quiser, uma cerca onde eu quiser. É tudo, é meu
// terreno"; 16:37: "não consigo fazer nem fazenda, nem móveis, nem pôr minha bigorna"). Casa, móveis e horta vão em
// qualquer ponto livre da terra da cidade (o círculo da Era), menos em cima da Casa do Governador, da forja e dos prédios;
// fora do círculo, não; prédio novo da cidade não cai em cima da casa, dos móveis e da horta do dono. Sem rede.
// Uso: node ferramentas/testes/cidade-construir-livre.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, contar } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { raioCidade } from '../../shared/cidade.js';
import { AREAS_BASE } from '../../shared/dados.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.prog.vigor = 999;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), L = s.loteDe(a);
ok(B && L, 'cidade fundada, o lote do dono existe');
const A = s.areaBase(L), raio = raioCidade(B);
ok(A?.cidade === 1 && A.raio === raio && A.x1 - A.x0 === 2 * raio, `a área do dono é a terra da cidade (raio ${raio} m)`);
ok(s.dadosLote(L).area?.raio === raio, 'o app recebe a terra da cidade com o raio');
ok(AREAS_BASE.some((o) => o.x === B.x && o.z === B.z && o.r >= raio + 2), 'o chão de verdade cobre a terra da cidade');
let avisos = [];
s.evento = ((ev0) => (ev) => { if (ev.t === 'aviso' && ev.para === 'A') avisos.push(ev.texto); return ev0.call(s, ev); })(s.evento);
const por = (k, x, z, r = 0) => { avisos = []; a.prog.mochila[0] = null; a.prog.mochila[0] = { k: 'obra_' + k, n: 1 }; const n = L.pecas.length; a.x = x; a.z = z + 3; s.construir('A', { k, x, z, r }); return L.pecas.length > n; };
// longe do centro, atrás e dos lados, dentro do círculo: pode
const lx = B.x + raio * 0.6, lz = B.z - raio * 0.5;
ok(por('bigorna', Math.round(lx * 4) / 4, Math.round(lz * 4) / 4), 'bigorna no meio da terra da cidade: ' + avisos.join(' | '));
ok(por('fornalha', Math.round((B.x - raio * 0.6) * 4) / 4, Math.round((B.z + raio * 0.3) * 4) / 4), 'fornalha do outro lado: ' + avisos.join(' | '));
ok(por('cerca', Math.round((B.x + 2) * 4) / 4, Math.round((B.z - raio + 3) * 4) / 4), 'cerca perto da beira: ' + avisos.join(' | '));
const meio = (v) => Math.floor(v / 2) * 2 + 1; // centro do quadrado da grade (2 m), em qualquer lugar onde a cidade caia
const fx = meio(B.x - raio * 0.4), fz = meio(B.z - raio * 0.6);
ok(por('fundacao', fx, fz), 'fundação (casa livre) na terra da cidade: ' + avisos.join(' | '));
// em cima da Casa do Governador, não
ok(!por('bigorna', B.x, B.z) && /prédio da cidade/.test(avisos.join()), 'em cima da Casa do Governador não: ' + avisos.join(' | '));
// fora do círculo (no canto do quadrado), não
ok(!por('bigorna', Math.round(B.x + raio * 0.9), Math.round(B.z + raio * 0.9)) && /Fora da terra da cidade/.test(avisos.join()), 'fora do círculo não: ' + avisos.join(' | '));
// horta: arar na terra da cidade
a.prog.mochila[1] = { k: 'enxada', n: 1 };
const ci = Math.floor(B.x + raio * 0.3), cj = Math.floor(B.z - raio * 0.7);
a.x = ci + 0.5; a.z = cj + 2;
avisos = []; s.horta('A', { acao: 'arar', c: `${ci},${cj}` });
ok(!!L.horta[`${ci},${cj}`], 'arar na terra da cidade: ' + avisos.join(' | '));
avisos = []; s.horta('A', { acao: 'arar', c: `${Math.floor(B.x)},${Math.floor(B.z)}` });
ok(!L.horta[`${Math.floor(B.x)},${Math.floor(B.z)}`], 'arar dentro da Casa do Governador não: ' + avisos.join(' | '));
// prédio da cidade não cai em cima da bigorna
const big = L.pecas.find((p) => p.k === 'bigorna');
ok(/sua casa ou dos seus móveis/.test(s.predioNasPecas(B, { x0: big.x - 2, z0: big.z - 2, x1: big.x + 2, z1: big.z + 2 })), 'prédio novo não cai em cima dos móveis');
ok(/horta/.test(s.predioNasPecas(B, { x0: ci - 1, z0: cj - 1, x1: ci + 2, z1: cj + 2 })), 'nem em cima da horta');
ok(!s.predioNasPecas(B, { x0: B.x + 1, z0: B.z + 20, x1: B.x + 3, z1: B.z + 22 }), 'longe das peças: pode');
