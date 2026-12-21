// A aba Clã do martelo saiu (André 2026-12-19: "queria apagar essa barra clã... e esses itens"): a forja do clã muda de lugar
// pelo Mover da aba Cidade, para qualquer lugar da cidade (antes só em volta do Governador), uma só; o fogo da fornalha dela
// acende só trabalhando; as peças velhas (torre, cerca, arco, salão, forja a mais) viram material no Baú do Clã; o Galpão
// vai para Móveis; a praça ganha chão de pedrinha e lampiões. Sem rede.
// Uso: node ferramentas/testes/cidade-forja-praca.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, CONSTRUCOES, contar, guardar } from '../../shared/index.js';
import { acharLugarBase, retForjaCidade } from '../../shared/base.js';
import { motivoForjaCidade, motivoPredio, raioCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a); a.prog.cla.nv = 5; B.nv = 5; delete s.cidadeDe(B).gov;
s.refazerBases();
let avisos = [];
const av = (t) => avisos.push(t);
ok(!!s.basesDesenho[B.k].forja, 'Nv 5: a cidade tem a forja');
ok(CONSTRUCOES.galpao.aba === 'moveis', 'o Galpão do Clã foi para a aba Móveis');

// 1) a forja vai para qualquer lugar da cidade (longe do Governador), não em cima de prédio nem fora da terra
const raio = raioCidade(B);
ok(/Fora da terra/.test(motivoForjaCidade(B, raio, 0)), 'fora da terra da cidade: não');
ok(/Governador/.test(motivoForjaCidade(B, 0, 0)), 'em cima da Casa do Governador: não');
let lugar = null;
for (let d = 24; d <= raio - 5 && !lugar; d++) for (let k = 0; k < 32 && !lugar; k++) { const lx = Math.round(Math.cos(k / 32 * 6.283) * d), lz = Math.round(Math.sin(k / 32 * 6.283) * d); if (!motivoForjaCidade(B, lx, lz) && !s.predioNasPecas(B, { x0: B.x + lx - 3.5, z0: B.z + lz - 3.5, x1: B.x + lx + 3.5, z1: B.z + lz + 3.5 })) lugar = [lx, lz]; }
ok(lugar, `achou um lugar longe do Governador (${lugar})`);
a.x = B.x; a.z = B.z;
s.cla('A', { acao: 'cidadeForja', x: B.x + lugar[0], z: B.z + lugar[1] });
ok(B.forjaP?.[0] === lugar[0] && B.forjaP?.[1] === lugar[1], 'a forja mudou (Mover da aba Cidade)');
const F = s.basesDesenho[B.k].forja, R = retForjaCidade(B);
ok(F && Math.abs(F.fx - (B.x + lugar[0])) < 0.01, 'o desenho da forja está no lugar novo');
ok(/forja/.test(motivoPredio(B, 'casa', lugar[0], lugar[1])), 'prédio não vai em cima da forja no lugar novo');
ok(R && R.x0 < B.x + lugar[0] && R.x1 > B.x + lugar[0], 'o chão ocupado pela forja foi junto');

// 2) o fogo da fornalha da forja: apagado parada, aceso trabalhando, apaga quando a carga acaba
ok(!F.fogo, 'parada: sem fogo');
a.x = F.fx; a.z = F.fz + 1;
a.prog.mochila[0] = { k: 'carvao', n: 10 }; a.prog.mochila[1] = { k: 'minerio_ferro', n: 6 }; // ferro só com carvão (FORNALHA)
s.forno('A', { acao: 'por', p: 'base_fornalha', lugar: 'comb', i: 0 });
s.forno('A', { acao: 'por', p: 'base_fornalha', lugar: 'ent', i: 1 });
const F2 = s.basesDesenho[B.k].forja;
ok(F2.fogo > Date.now(), `trabalhando: fogo aceso até ${F2.fogo ? Math.round((F2.fogo - Date.now()) / 1000) + ' s' : '-'}`);
s.refazerBases();
ok(s.basesDesenho[B.k].forja.fogo === F2.fogo, 'o fogo continua depois de refazer o desenho');
B.fogoForja = Date.now() - 1; s.refazerBases();
ok(!s.basesDesenho[B.k].forja.fogo, 'a carga acabou: o fogo apaga');

// 3) as peças velhas viram material no Baú do Clã (a forja a mais também)
const bau = s.bauDoCla({ conta: a.conta });
ok(Array.isArray(bau?.itens), 'o Baú do Clã existe');
a.prog.mochila = a.prog.mochila.map(() => null);
for (const k of Object.keys(CIDADE.pecasVelhas)) guardar(a.prog.mochila, { k: 'obra_' + k, n: 1 });
guardar(bau.itens, { k: 'obra_torre_cla', n: 1 });
const antes = (k) => contar(bau.itens, k) + contar(a.prog.mochila, k);
const pedra0 = antes('pedra'), lenha0 = antes('lenha');
const n = s.pecasVelhasCidade(a);
ok(n === 6, `6 peças viraram material (${n})`);
ok(Object.keys(CIDADE.pecasVelhas).every((k) => !contar(a.prog.mochila, 'obra_' + k) && !contar(bau.itens, 'obra_' + k)), 'nenhuma peça velha ficou');
const pedra = ['torre_cla', 'torre_cla', 'arco_cla', 'salao_cla', 'forja_cla'].reduce((t, k) => t + (CIDADE.pecasVelhas[k].custo.pedra || 0), 0);
ok(antes('pedra') - pedra0 === pedra, `a pedra voltou (${antes('pedra') - pedra0} de ${pedra})`);
ok(contar(bau.itens, 'pedra') > 0, 'o material foi para o Baú do Clã');
ok(antes('lenha') > lenha0, 'a lenha voltou');
ok(s.pecasVelhasCidade(a) === 0, 'na próxima entrada não acha mais nada');

// 4) a praça: lampiões em volta e chão de pedrinha
const C = s.cidadeDe(B);
let lp = null;
for (let d = 15; d <= raio - 6 && !lp; d++) for (let k = 0; k < 32 && !lp; k++) { const lx = Math.round(Math.cos(k / 32 * 6.283) * d), lz = Math.round(Math.sin(k / 32 * 6.283) * d); if (!motivoPredio(B, 'praca', lx, lz) && !s.predioNasPecas(B, { x0: B.x + lx - 5, z0: B.z + lz - 5, x1: B.x + lx + 5, z1: B.z + lz + 5 })) lp = [lx, lz]; }
ok(lp, `lugar para a praça (${lp})`);
const chao0 = (C.chao || []).length;
ok(s.porPredio(B, { t: 'praca', x: B.x + lp[0], z: B.z + lp[1], r: 0 }, av), 'pôs a praça');
ok((C.chao || []).length - chao0 >= 20 && C.chao.every((c) => c[2] === 2), `chão de pedrinha em volta (${(C.chao || []).length - chao0} quadrados de 2 m)`);
const p = C.pr.find((o) => o.t === 'praca'); delete p.obra; delete p.f; s.refazerBases();
const lamp = s.basesDesenho[B.k].pecas.filter((o) => o.m === 'lampiao' && Math.hypot(o.x - B.x - lp[0], o.z - B.z - lp[1]) < 6);
ok(lamp.length === 4, `pronta: 4 lampiões nos cantos (${lamp.length})`);
ok(s.basesDesenho[B.k].pecas.filter((o) => o.m === 'banco' && Math.hypot(o.x - B.x - lp[0], o.z - B.z - lp[1]) < 6).length === 4, 'e os 4 bancos');

// 5) construção na hora só para a conta de teste do André (CONTA_TESTE.cidadeJa): obra com material pronta na hora
{
  const { CONTA_TESTE } = await import('../../shared/index.js');
  const C5 = s.cidadeDe(B); a.prog.mochila[a.prog.mochila.indexOf(null)] = { k: "lenha", n: 50 }; // a casa leva a lenha da mochila
  let lc = null;
  for (let d = 15; d <= raio - 4 && !lc; d++) for (let k = 0; k < 32 && !lc; k++) { const lx = Math.round(Math.cos(k / 32 * 6.283) * d), lz = Math.round(Math.sin(k / 32 * 6.283) * d); if (!motivoPredio(B, 'casa', lx, lz) && !s.predioNasPecas(B, { x0: B.x + lx - 4, z0: B.z + lz - 4, x1: B.x + lx + 4, z1: B.z + lz + 4 })) lc = [lx, lz]; }
  a.x = B.x; a.z = B.z; a.testador = false;
  s.cla('A', { acao: 'cidadePor', t: 'casa', x: B.x + lc[0], z: B.z + lc[1], r: 0 });
  const p1 = C5.pr[C5.pr.length - 1];
  ok(p1.t === 'casa' && p1.obra > 0, 'jogador normal: a casa fica em obra');
  const arr0 = CONTA_TESTE.arrumarCidade; CONTA_TESTE.arrumarCidade = null; // a arrumação da cidade dele (cidade-guardar.mjs) fica de fora daqui
  a.testador = true; CONTA_TESTE.cidadeJa = true;
  s.passoCidades();
  ok(!p1.obra, 'conta de teste do André: a obra com material ficou pronta na hora');
  CONTA_TESTE.cidadeJa = false; CONTA_TESTE.arrumarCidade = arr0;
}
