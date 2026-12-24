// O Armazém da cidade (André 2026-12-19: "em vez de ser baú, um prédio chamado armazém... entrável... movível na cidade... o
// baú do clã morreu, então tira"): toda cidade ganha um sozinha, o Baú do Clã abre lá dentro, não se constrói outro nem se
// derruba, muda de lugar com Mover e o baú vai junto; o Baú do Clã solto não se cria nem se põe mais.
// Uso: node ferramentas/testes/cidade-armazem.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE, CONSTRUCOES } from '../../shared/index.js';
import { motivoPredio, retPredio, raioCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const C0 = CLAS_NPC.find((C) => C.id === 'geada'), B = s.baseDoClaNpc(C0);
delete B.cidade;
const Cd = s.cidadeDe(B);
s.obraBotCidade = () => false;
Cd.pr = Cd.pr.filter((p) => p.t !== 'armazem');
ok(s.garantirArmazem(B), 'a cidade sem Armazém ganha um');
const A = Cd.pr.find((p) => p.t === 'armazem');
ok(A && !A.obra && !A.f, `pronto e de graça (${A?.lx}, ${A?.lz}, giro ${A?.r})`);
ok(!s.garantirArmazem(B) && Cd.pr.filter((p) => p.t === 'armazem').length === 1, 'só um');
const R = retPredio(B.x, B.z, A);
ok([[R.x0, R.z0], [R.x1, R.z1]].every(([x, z]) => Math.hypot(x - B.x, z - B.z) <= raioCidade(B)), 'dentro da terra da cidade');
s.refazerBases();
const D = s.basesDesenho[B.k];
ok(D.bau?.arm === 1 && D.bau.x > R.x0 && D.bau.x < R.x1 && D.bau.z > R.z0 && D.bau.z < R.z1, `o Baú do Clã abre dentro do Armazém (${D.bau?.x}, ${D.bau?.z})`);
ok(D.pecas.some((p) => p.m === 'cid_armazem'), 'o desenho do Armazém vai para o app');
ok(D.pecas.filter((p) => p.m === 'caixotes' || p.m === 'barris' || p.m === 'barril').length >= 12, 'bastante caixa e barril dentro e fora');
const bb = s.bauBase(B); ok(bb && Math.hypot(bb.x - D.bau.x, bb.z - D.bau.z) < 0.01, 'bauBase: lá dentro');
ok(/já tem um/.test(motivoPredio(B, 'armazem', 0, 25)), 'não se constrói outro');
let msg = ''; const av = (t) => { msg = t; };
ok(!s.porPredio(B, { t: 'armazem', x: B.x, z: B.z + 25 }, av) && /já tem/.test(msg), `pôr: não (${msg})`);
const i = Cd.pr.indexOf(A);
ok(!s.tirarPredio(B, i, av) && Cd.pr.includes(A) && /Guardar/.test(msg), `derrubar: não (${msg})`);
// mover (de graça e na hora, CIDADE.mover): o baú vai junto
let novo = null;
for (let d = 12; d <= raioCidade(B) && !novo; d++) for (let a = 0; a < 24 && !novo; a++) { const lx = Math.round(Math.cos(a / 24 * 6.283) * d), lz = Math.round(Math.sin(a / 24 * 6.283) * d); if ((lx !== A.lx || lz !== A.lz) && !motivoPredio(B, 'armazem', lx, lz, 0, i)) novo = [lx, lz]; }
ok(novo, `achou outro lugar (${novo})`);
const antes = { ...D.bau };
ok(s.moverPredio(B, { i, x: B.x + novo[0], z: B.z + novo[1], r: 0 }, av), `Mover: ${msg}`);
const D2 = s.basesDesenho[B.k];
ok(D2.bau.arm === 1 && Math.hypot(D2.bau.x - antes.x, D2.bau.z - antes.z) > 3, 'o baú foi junto com o Armazém');
// o Baú do Clã solto acabou
const j = { prog: { mochila: [], nivel: 50, cla: { nv: 5 } } };
{ const bd = s.baseDe; s.baseDe = () => B; // clã com cidade (sem cidade, a base antiga dos testes velhos ainda usa o baú solto)
  ok(/Armazém/.test(s.motivoFabricar(j, 'bau_cla')), 'não se cria mais o Baú do Clã'); s.baseDe = bd; }
ok(CONSTRUCOES.bau_cla.aba === 'fora', 'o Baú do Clã saiu dos Móveis');
// Guardar e repor (André 2026-12-23: o Resetar também recolhe o Armazém): sai da cidade, o servidor não põe outro, o baú aparece solto,
// e pôr de novo é de graça e na hora
{
  const Ci = s.cidadeDe(B), ia = Ci.pr.findIndex((p) => p.t === 'armazem');
  ok(s.guardarPredio(B, ia, av) && !Ci.pr.some((p) => p.t === 'armazem') && Ci.gd.some((p) => p.t === 'armazem'), 'guardar o Armazém');
  ok(!s.garantirArmazem(B) && !Ci.pr.some((p) => p.t === 'armazem'), 'o servidor não põe outro (Ci.am)');
  s.refazerBases();
  ok(s.basesDesenho[B.k].bau?.arm === 0, 'sem Armazém o Baú do Clã aparece solto na frente da Casa do Governador');
  ok(s.porPredio(B, { t: 'armazem', x: B.x + 25, z: B.z }, av) && Ci.pr.some((p) => p.t === 'armazem' && !(p.obra > 0)), 'repor: de graça e pronto');
}
