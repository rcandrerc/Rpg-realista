// A forja da base do clã é um objeto (André 2026-12-01): fornalha, bigorna e bancada num só; desmonta e põe onde quiser no centro.
// Uso: node ferramentas/testes/forja-objeto.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = () => ev().filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ');
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.prog.cla.nv = 4; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' }); ev();
let B = s.baseDe(a); const D = () => s.basesDesenho[B.k];
const nObra = () => a.prog.mochila.reduce((n, o) => n + (o && o.k === 'obra_forja_cla' ? o.n : 0), 0);
ok(!!D().forja && D().forja.bx != null, 'o Nv 4 tem a forja com fornalha, bigorna e bancada');
const f0 = { ...D().forja };
a.x = f0.bx; a.z = f0.bz;
ok(s.bancadaBasePerto(a)?.k === 'bancada' && !!s.bancadaPerto(a), 'a bancada da forja serve de bancada');
a.x = f0.fx; a.z = f0.fz; ok(s.forjaBasePerto(a)?.k === 'bigorna' && s.fornalhaBasePerto(a)?.k === 'fornalha', 'e a bigorna e a fornalha também');
s.construir('A', { k: 'forja_cla', x: B.x, z: B.z + 2 }); ok(/já está na base/.test(avisos()), 'forja na base não põe outra');
s.desmontar('A', { forja: 1 }); ok(!D().forja && B.forjaFora && nObra() === 1, 'desmontou: a forja foi para a mochila (1 objeto): ' + avisos());
ok(!s.bancadaBasePerto(a) && !s.forjaBasePerto(a), 'sem forja não tem estação');
const salvo = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo); B = s.baseDe(a);
ok(!D().forja && nObra() === 1, 'a forja desmontada sobrevive a salvar e carregar');
// fora da área do clã não
s.construir('A', { k: 'forja_cla', x: B.x + 40, z: B.z }); ok(!D().forja && nObra() === 1 && /dentro da área/.test(avisos()), 'fora da cerca não põe');
// em cima do salão não
const sal = D().pecas.find((q) => q.m.startsWith('salao_'));
s.construir('A', { k: 'forja_cla', x: sal.x, z: sal.z }); ok(!D().forja && /ocupado/.test(avisos()), 'em cima do salão não põe');
// em lugar livre: tenta pontos do centro até achar um que cabe
const h = D().centro / 2; let pos = null;
for (let lx = -h + 4; lx <= h - 4 && !pos; lx += 1) for (let lz = -h + 4; lz <= h - 5 && !pos; lz += 1) if (!s.motivoForja(B, lx, lz)) pos = [lx, lz];
ok(!!pos, 'existe lugar livre no centro: ' + pos);
s.construir('A', { k: 'forja_cla', x: B.x + pos[0], z: B.z + pos[1] });
ok(!!D().forja && nObra() === 0 && Math.abs(D().forja.fx - (B.x + pos[0])) < 0.6, 'pôs a forja no lugar escolhido: ' + avisos());
a.x = D().forja.bx; a.z = D().forja.bz; ok(!!s.bancadaBasePerto(a), 'a bancada foi junto');
const salvo2 = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo2); B = s.baseDe(a);
ok(D().forja && Math.abs(D().forja.fx - (B.x + pos[0])) < 0.6, 'o novo lugar sobrevive a salvar e carregar');
const b = s.adicionarJogador('B', 'Bia', undefined, { conta: 2 }); b.criando = false;
s.desmontar('B', { forja: 1 }); ok(!!D().forja, 'quem não é líder da base não desmonta');
