// Galpão do Clã (André 2026-11-30, fase 5b): peça oca com paredes sólidas; baús e mesas cabem dentro; um por terreno.
// Uso: node ferramentas/testes/galpao-cla.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { CONSTRUCOES } from '../../shared/dados.js';
import { solidosPeca } from '../../shared/simulacao.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const ev = (s) => { const e = s.eventos; s.eventos = []; return e; };
const avisos = (s) => ev(s).filter((x) => x.t === 'aviso').map((x) => x.texto).join(' | ');
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }); a.criando = false; a.x = -23; a.z = 70; a.prog.ouro = 90000;
s.comprarLote('A', { x0: -28, z0: 63, x1: -18, z1: 77 }); ev(s);
const L = s.loteDe(a);
ok(!!CONSTRUCOES.galpao && CONSTRUCOES.galpao.circulos.length > 20, 'o galpão existe e tem paredes sólidas');
const cs = solidosPeca({ id: 'g', k: 'galpao', x: 0, z: 0, r: 0 });
ok(!cs.some((c) => Math.hypot(c.x, c.z) < 1.5), 'o meio do galpão é livre');
ok(!cs.some((c) => Math.abs(c.x) < 1.0 && c.z > 6), 'a porta da frente (+z) é um vão de passar');
ok(cs.some((c) => c.z < -6), 'a parede do fundo é sólida');
// vão da frente (André 2026-12-01: "ainda não consigo entrar"): simétrico e com folga para o herói (raio ~0,5) passar
const frente = cs.filter((c) => c.z > 6);
const livreE = Math.max(...frente.filter((c) => c.x < 0).map((c) => c.x + c.r)), livreD = Math.min(...frente.filter((c) => c.x > 0).map((c) => c.x - c.r));
ok(Math.abs(livreE + livreD) < 0.01 && livreD - livreE >= 3.4, `vão da porta centrado e com ${(livreD - livreE).toFixed(2)} m livres`);
a.prog.mochila.fill(null); a.prog.mochila[0] = { k: 'obra_galpao', n: 2 }; a.prog.mochila[1] = { k: 'obra_bau', n: 4 }; a.prog.mochila[2] = { k: 'obra_cama', n: 1 };
const cx = (L.def.x0 + L.def.x1) / 2, cz = (L.def.z0 + L.def.z1) / 2;
s.construir('A', { k: 'galpao', x: cx, z: cz, r: 0 });
ok(L.pecas.filter((o) => o.k === 'galpao').length === 1, 'construiu o galpão: ' + avisos(s));
s.construir('A', { k: 'galpao', x: cx, z: cz, r: 0 }); ok(/Já tem um Galpão/.test(avisos(s)), 'só um galpão por terreno');
a.x = cx + 2.4; a.z = cz - 3; // baú e cama dentro (o herói fora do lugar delas)
const n0 = L.pecas.length;
s.construir('A', { k: 'bau', x: cx - 1.5, z: cz - 2, r: 0 }); ok(L.pecas.length === n0 + 1, 'baú dentro do galpão: ' + avisos(s));
s.construir('A', { k: 'bau', x: cx + 1.5, z: cz - 2, r: 0 }); ok(L.pecas.length === n0 + 2, 'segundo baú dentro: ' + avisos(s));
s.construir('A', { k: 'cama', x: cx, z: cz + 0.5, r: 0 }); ok(L.pecas.length === n0 + 3, 'cama dentro: ' + avisos(s));
// em cima da parede não
s.construir('A', { k: 'bau', x: cx - 4.2, z: cz - 3, r: 0 }); { const av = avisos(s); ok(/ocupado/i.test(av), 'peça na parede do galpão recusada: ' + av); }
// o limite de peças conta o galpão como 1
ok(L.pecas.length === n0 + 3, 'o galpão e o que tem dentro contam por peça (galpão = 1)');
