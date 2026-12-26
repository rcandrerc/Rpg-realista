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

ok(T && T.era === 4 && T.unico && CIDADE.eras[4].subir.predios.includes('totem'), 'o Totem é pedido do nível 4 para o 5 (André 2026-12-25), libera no 4 e é um por cidade');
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

// a partir da Era 4
const lugar = (sem = -1) => { for (let d = 14; d <= 40; d += 2) for (let k = 0; k < 24; k++) { const lx = Math.round(Math.cos(k / 24 * 6.283) * d), lz = Math.round(Math.sin(k / 24 * 6.283) * d); if (!motivoPredio(B, 'totem', lx, lz, 0, sem)) return [lx, lz]; } return null; };
B.nv = 3;
ok(/Cidade/.test(motivoPredio(B, 'totem', 20, 0, 0)), 'antes do nível 4 não dá');
B.nv = 4;
ok(s.requisitosEraCidade(B).some((q) => q[2] === 'totem' && !q[1]), 'o quadro do nível 4 pede o Totem');
const L = lugar();
ok(L, 'no nível 4 tem lugar para o Totem');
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
// o líder bot (André 2026-12-25: "nenhuma cidade colocou teleporte... mesmo no nível 5"): no 4 faz porque a Era pede, no 5 faz o
// que ficou faltando; em todo clã bot tem lugar para ele junto com os outros prédios
{
  const { CLAS_NPC } = await import('../../shared/index.js'), { nivelBonusCidade } = await import('../../shared/cidade.js');
  const s2 = new Simulacao(MAPA_CLAREIRA); s2.carregarClasNpc(null); s2.passoBasesNpc();
  for (const [q, CN] of CLAS_NPC.filter((K) => s2.baseDoClaNpc(K)).entries()) {
    const B2 = s2.baseDoClaNpc(CN), E2 = s2.clasNpc[CN.id], nv = q % 2 ? 5 : 4; B2.nv = nv; const Cd = s2.cidadeDe(B2); delete Cd.gov; Cd.pr = [{ t: 'armazem', lx: 0, lz: -14, r: 0 }];
    for (let i = 0; i < 40 && s2.obraBotCidade(B2, E2, CN); i++) for (const p of Cd.pr) { p.obra = 0; delete p.f; }
    ok(Cd.pr.filter((p) => p.t === 'totem').length === 1 && (nv < 5 || nivelBonusCidade(B2) === 5) && (nv > 4 || s2.requisitosEraCidade(B2).filter((r) => r[2]).every((r) => r[1])), `${CN.n} (nível ${nv}): o líder bot fez o Totem e tudo que falta (${Cd.pr.length} prédios)`);
    if (process.exitCode) console.log(Cd.pr.map((p) => p.t).join(' '), nivelBonusCidade(B2));
  }
}
// no nível 5 a obra do Totem abre na hora, mesmo sem material e com outra obra andando, e não para as outras; prédio guardado volta
// de graça (André 2026-12-25: "podia até não ter o material, mas por que elas não começaram?")
{
  const { CLAS_NPC } = await import('../../shared/index.js');
  const s3 = new Simulacao(MAPA_CLAREIRA); s3.carregarClasNpc(null); s3.passoBasesNpc();
  const CN = CLAS_NPC.find((K) => s3.baseDoClaNpc(K)), B3 = s3.baseDoClaNpc(CN), E3 = s3.clasNpc[CN.id], Cd = s3.cidadeDe(B3), t0 = Date.now();
  B3.nv = 5; delete Cd.gov; Cd.pr = [{ t: 'armazem', lx: 0, lz: -14, r: 0 }]; Cd.gd = [{ t: 'taverna' }, { t: 'casa' }];
  E3.bau = Array(40).fill(null); E3.cofre = 0;
  s3.obraBotCidade(B3, E3, CN, t0);
  const tem = (t) => Cd.pr.filter((p) => p.t === t), outras = () => Cd.pr.filter((p) => p.obra > 0 && p.t !== 'totem');
  ok(!Cd.gd && tem('taverna').length === 1 && !tem('taverna')[0].obra && tem('casa').length === 1 && !tem('casa')[0].obra, 'os prédios guardados voltaram prontos para o chão');
  ok(tem('totem')[0]?.obra > 0 && tem('totem')[0].f && outras().length === 1, 'nível 5: a obra do Totem abre sem material, junto com a do próximo prédio');
  const falta0 = JSON.stringify(tem('totem')[0].f), o1 = outras()[0], pede = Object.keys(s3.materialCidadeNpc(B3));
  ok(pede.length > 0 && pede.every((k) => Object.keys(o1.f).some((m) => (CIDADE.itemDe[m] || m) === k)), 'o clã junta primeiro o material da outra obra');
  for (const [i, k] of ['lenha', 'pedra', 'barra_ferro', 'tecido'].entries()) E3.bau[i] = { k, n: 99 };
  s3.obraBotCidade(B3, E3, CN, t0 + 1000);
  ok(!o1.f && JSON.stringify(tem('totem')[0].f) === falta0, 'o baú do clã vai para a outra obra, o Totem não tira dela');
  delete o1.obra; delete o1.f; s3.obraBotCidade(B3, E3, CN, t0 + 2000);
  ok(outras().length === 1 && tem('totem').length === 1, 'a obra seguinte abre com o Totem ainda em obra');
  E3.cofre = 1e6; s3.obraBotCidade(B3, E3, CN, t0 + (CIDADE.obraGov.botCompraH + 1) * 3600e3);
  ok(tem('totem')[0].obra > 0 && !tem('totem')[0].f, 'no prazo o líder compra o material do Totem');
}
// prédio grande que não acha lugar (André 2026-12-25: a Casa do Comércio que saiu de Winter Fangs e Brazier Keepers em 24/12 não
// voltava, e segurava os prédios de depois): a cidade cheia de prédio espalhado se ajeita, nada some e tudo que falta é feito
{
  const { CLAS_NPC } = await import('../../shared/index.js');
  const s4 = new Simulacao(MAPA_CLAREIRA); s4.carregarClasNpc(null); s4.passoBasesNpc();
  let sem = 7; const ac = () => ((sem = (sem * 16807) % 2147483647) / 2147483647); // sorteio fixo
  for (const [nome, x, z] of [['Winter Fangs', 936, 447], ['Brazier Keepers', 322, -465]]) {
    const CN = CLAS_NPC.find((K) => K.n === nome), B4 = s4.baseDoClaNpc(CN), E4 = s4.clasNpc[CN.id], Cd = s4.cidadeDe(B4);
    B4.x = x; B4.z = z; B4.nv = 4; s4.refazerBases(); delete Cd.gov; delete Cd.gd; Cd.pr = [{ t: 'armazem', lx: -16, lz: 2, r: 1 }];
    for (const t of ['casa', 'casa', 'casa', 'capela', 'casa', 'casa_grande', 'pescador', 'casa', 'lenhador', 'estabulo', 'casa', 'pedreira', 'praca', 'casa_grande', 'poco', 'forja', 'ferraria', 'venda', 'taverna'])
      for (let q = 0; q < 4000; q++) { const a = ac() * 6.283, d = 8 + ac() * 35, lx = Math.round(Math.cos(a) * d), lz = Math.round(Math.sin(a) * d); if (!motivoPredio(B4, t, lx, lz, q & 3)) { Cd.pr.push({ t, lx, lz, r: q & 3, mat: 1 }); break; } }
    const antes = Cd.pr.map((p) => p.t);
    for (let i = 0; i < 20 && s4.obraBotCidade(B4, E4, CN); i++) for (const p of Cd.pr) { delete p.obra; delete p.f; }
    const agora = Cd.pr.map((p) => p.t);
    ok(antes.every((t, i) => agora[i] === t) && s4.requisitosEraCidade(B4).filter((r) => r[2]).every((r) => r[1]), `${nome}: ${antes.length} prédios espalhados, agora ${agora.length}, nada sumiu e nada falta`);
    ok(Cd.pr.every((p, i) => !motivoPredio(B4, p.t, p.lx, p.lz, p.r | 0, i)), `${nome}: todo prédio num lugar que vale`);
  }
}
