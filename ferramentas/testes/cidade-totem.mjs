// O Totem da cidade (André 2026-12-19: "poder colocar um totem... muito recurso, muito difícil, parada endgame... quem
// quiser do seu lado pode teleportar para ela para comprar suas coisas"): prédio da Capital, um por cidade; pronto, quem
// é da mesma raça viaja de qualquer totem até ele sem precisar conhecer, pagando a taxa ao cofre do clã dono (o próprio
// clã vai de graça). A outra raça não vai nem sai por ele, e ele não vira lugar de renascer. Sem rede.
// Uso: node ferramentas/testes/cidade-totem.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, TOTENS, taxaTotem } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); return !!c; };
const T = CIDADE.predios.totem;

ok(T && T.era === CIDADE.eras.length - 1 && T.unico, 'o Totem é da última Era (Capital) e um por cidade');
const soma = Object.values(T.custo).reduce((s, n) => s + n, 0), maisCaro = Math.max(...Object.entries(CIDADE.predios).filter(([k]) => k !== 'totem').map(([, P]) => Object.values(P.custo).reduce((s, n) => s + n, 0)));
ok(soma >= maisCaro * 5 && T.custo.metal > 0 && T.custo.tecido > 0, `muito caro: ${soma} de material (o prédio mais caro depois dele: ${maisCaro}), com metal e tecido`);

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), C = B.cidade;
delete C.gov; C.pr = [];
let av = ''; const ev0 = s.evento.bind(s); s.evento = (e) => { if (e?.t === 'aviso') av = e.texto; return ev0(e); };

// só na Capital
const lugar = (sem = -1) => { for (let d = 14; d <= 40; d += 2) for (let k = 0; k < 24; k++) { const lx = Math.round(Math.cos(k / 24 * 6.283) * d), lz = Math.round(Math.sin(k / 24 * 6.283) * d); if (!motivoPredio(B, 'totem', lx, lz, 0, sem)) return [lx, lz]; } return null; };
B.nv = 4;
ok(/Capital/.test(motivoPredio(B, 'totem', 20, 0, 0)), 'antes da Capital não dá');
B.nv = 5;
const L = lugar();
ok(L, 'na Capital tem lugar para o Totem');
ok(s.porPredio(B, { t: 'totem', x: B.x + L[0], z: B.z + L[1], r: 0 }), 'Totem posto (obra)');
const p = C.pr.find((q) => q.t === 'totem');
ok(p && p.obra === T.obraH, `obra de ${T.obraH} h`);
ok(!s.totensCidade().length, 'em obra não é destino');
ok(!lugar() || /já tem/.test(motivoPredio(B, 'totem', ...lugar(0), 0)), 'um por cidade');
{ const L2 = (() => { for (let d = 14; d <= 40; d += 2) for (let k = 0; k < 24; k++) { const lx = Math.round(Math.cos(k / 24 * 6.283) * d), lz = Math.round(Math.sin(k / 24 * 6.283) * d); const m = motivoPredio(B, 'totem', lx, lz, 0); if (/já tem/.test(m)) return m; } return ''; })(); ok(L2, 'o segundo Totem é recusado: ' + L2); }
delete p.obra; delete p.f;
s.refazerBases();
const TC = s.totensCidade();
ok(TC.length === 1 && TC[0].id === 'c:' + B.k && TC[0].raca === B.raca, 'pronto: vira destino da raça da cidade');
const D = s.basesDesenho[B.k];
ok(D.pecas.some((q) => q.m === 'totem_cidade' && Math.abs(q.x - TC[0].x) < 0.01) && D.sol.some((o) => Math.abs(o.x - TC[0].x) < 0.01 && Math.abs(o.z - TC[0].z) < 0.01), 'a pedra do totem no desenho e o sólido no servidor');
ok(s.dadosBase(B).cid.pr.some((q) => q[0] === 'totem' && !(q[4] > 0)), 'o app recebe o Totem pronto (cid.pr)');

// alguém da mesma raça, no totem da Clareira, sem nunca ter ido à cidade
const clr = TOTENS.lista.find((t) => t.id === 'clareira');
const b = s.adicionarJogador('Bb', 'Bia', undefined, { conta: 2 });
b.criando = false; b.ciente = true; b.prog.ouro = 1000; b.prog.nivel = 40; b.prog.raca = B.raca; b.prog.totens = ['clareira']; b.prog.totem = 'clareira';
b.x = clr.x + 2.5; b.z = clr.z; b.chao = true;
const cofre0 = a.prog.cla.cofre | 0;
s.irTotem('Bb', 'c:' + B.k);
ok(b.vila?.totem === 'c:' + B.k, 'canaliza para o Totem da cidade sem conhecer: ' + av);
s.chegarNoTotem(b, TC[0]);
ok(Math.hypot(b.x - TC[0].x, b.z - TC[0].z) < TOTENS.raio + 1.6, 'chegou do lado da pedra');
{ const t = taxaTotem(clr, TC[0]); ok(t > 0 && b.prog.ouro === 1000 - t && (a.prog.cla.cofre | 0) === cofre0 + t, `pagou ${t} (o preço pela distância), que foi para o cofre do clã dono`); }
ok(b.prog.totem === 'clareira' && !b.prog.totens.includes('c:' + B.k), 'não vira lugar de renascer nem totem conhecido');
// do Totem da cidade de volta para um totem conhecido
s.irTotem('Bb', 'clareira');
ok(b.vila?.totem === 'clareira', 'do Totem da cidade dá para ir a um totem conhecido');
b.vila = null;

// o próprio clã vai de graça
a.x = clr.x + 2.5; a.z = clr.z; a.chao = true; a.prog.raca = B.raca;
const ouroA = a.prog.ouro;
s.chegarNoTotem(a, TC[0]);
ok(a.prog.ouro === ouroA, 'o clã dono vai de graça');

// a outra raça não vai nem sai por ele
const g = s.adicionarJogador('G', 'Gelo', undefined, { conta: 3 });
const outra = B.raca === 'geada' ? 'chama' : 'geada';
g.criando = false; g.ciente = true; g.prog.ouro = 1000; g.prog.nivel = 40; g.prog.raca = outra; g.prog.totens = ['clareira'];
g.x = clr.x + 2.5; g.z = clr.z; g.chao = true;
s.irTotem('G', 'c:' + B.k);
ok(!g.vila && /sua raça/.test(av), 'a outra raça não vai: ' + av);
g.x = TC[0].x + 2.8; g.z = TC[0].z;
s.irTotem('G', 'clareira');
ok(!g.vila && /outra raça/.test(av), 'nem sai pelo Totem da outra raça: ' + av);

// voltou a ser obra (mudando de lugar com custo): deixa de ser destino
p.obra = 1;
ok(!s.totensCidade().length, 'em obra não é destino');
// todo recurso de custo de prédio tem o item que se entrega (André 2026-12-19: o metal do Totem sem ícone e sem como entregar)
{
  const { CIDADE: C2, ITENS: I2 } = await import('../../shared/dados.js');
  const faltam = [...new Set(Object.values(C2.predios).flatMap((T) => Object.keys(T.custo || {})))].filter((k) => !I2[C2.itemDe[k]]);
  if (faltam.length) { console.error('FALHOU recurso de obra sem item para entregar:', faltam.join(', ')); process.exitCode = 1; } else console.log('ok todo recurso de obra tem item para entregar (metal = barra de ferro, tecido)');
}
