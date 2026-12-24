// A aba Clã do martelo saiu (André 2026-12-19: "queria apagar essa barra clã... e esses itens"): a forja do clã é um prédio da
// aba Cidade (23/12: construída com obra e material, uma só); o fogo da fornalha dela
// acende só trabalhando; as peças velhas (torre, cerca, arco, salão, forja a mais) viram material no Baú do Clã; o Galpão
// vai para Móveis; a praça ganha chão de pedrinha e lampiões. Sem rede.
// Uso: node ferramentas/testes/cidade-forja-praca.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, CONSTRUCOES, contar, guardar } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio, raioCidade, retPredio, faltaObra, migrarForja } from '../../shared/cidade.js';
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
ok(!s.basesDesenho[B.k].forja, 'Nv 5 novo: a forja não vem pronta, se constrói (André 2026-12-23)');
ok(CONSTRUCOES.galpao.aba === 'moveis', 'o Galpão do Clã foi para a aba Móveis');

// 1) a Forja do Clã é um prédio da aba Cidade: obra com tempo e material, um só, sem giro, e depois de pronta vale a bigorna
const raio = raioCidade(B), T = CIDADE.predios.forja;
ok(T && T.era === 4 && T.unico && !T.semGiro, 'a forja é prédio da cidade (Era Cidade, um só, gira como os outros)');
ok(/Fora da terra/.test(motivoPredio(B, 'forja', raio, 0)), 'fora da terra da cidade: não');
ok(/Governador/.test(motivoPredio(B, 'forja', 0, 0)), 'em cima da Casa do Governador: não');
let lugar = null;
for (let d = 24; d <= raio - 5 && !lugar; d++) for (let k = 0; k < 32 && !lugar; k++) { const lx = Math.round(Math.cos(k / 32 * 6.283) * d), lz = Math.round(Math.sin(k / 32 * 6.283) * d); if (!motivoPredio(B, 'forja', lx, lz) && !s.predioNasPecas(B, retPredio(B.x, B.z, { t: 'forja', lx, lz, r: 0 }))) lugar = [lx, lz]; }
ok(lugar, `achou um lugar longe do Governador (${lugar})`);
a.x = B.x; a.z = B.z;
for (const k of ['lenha', 'pedra', 'barra_ferro']) guardar(a.prog.mochila, { k, n: 200 });
s.cla('A', { acao: 'cidadePor', t: 'forja', x: B.x + lugar[0], z: B.z + lugar[1], r: 3 });
const Cf = s.cidadeDe(B), pf = Cf.pr.find((o) => o.t === 'forja');
ok(pf && pf.obra === T.obraH && pf.r === 3, `a obra da forja começou (${T.obraH} h, girada)`);
ok(!s.basesDesenho[B.k].forja, 'em obra: ainda sem bigorna nem fornalha');
ok(/já tem um/i.test(motivoPredio(B, 'forja', -lugar[0], -lugar[1])), 'só uma forja por cidade');
s.entregarObra(a, B, Cf.pr.indexOf(pf), av);
ok(!faltaObra(pf), 'material entregue da mochila');
for (let h = 0; h < T.obraH + 1; h++) s.horaCidade(B);
ok(!(pf.obra > 0), 'obra pronta depois das horas');
s.refazerBases();
const F = s.basesDesenho[B.k].forja, R = retPredio(B.x, B.z, pf);
const fcx = B.x + lugar[0], fcz = B.z + lugar[1];
ok(F && Math.abs(Math.hypot(F.fx - fcx, F.fz - fcz) - 1.4) < 0.02, 'pronta: o desenho da forja está no lugar (a fornalha a 1,4 m do centro)');
ok(F && Math.abs(F.ry - 3 * Math.PI / 2) < 0.01 && F.fx > fcx + 1.3, 'girada (r 3): a fornalha foi para o lado junto com o telheiro');
ok(/outro prédio/.test(motivoPredio(B, 'casa', lugar[0], lugar[1])), 'prédio não vai em cima da forja');
ok(R && R.x0 < B.x + lugar[0] && R.x1 > B.x + lugar[0], 'o chão ocupado pela forja');
// quem já tinha a forja no Nv 4 segue com ela pronta (migração, uma vez)
{
  const B2 = { x: 0, z: 0, nv: 5, forjaP: [-12, 3], cidade: { pr: [], t: 1 } };
  ok(migrarForja(B2) && B2.cidade.pr.some((o) => o.t === 'forja' && !o.obra && o.lx === -12 && o.lz === 3) && B2.cidade.fj === 1 && !B2.forjaP, 'migração: a forja de antes vira prédio pronto no mesmo lugar');
  ok(!migrarForja(B2) && B2.cidade.pr.length === 1, 'e só uma vez');
  const B3 = { x: 0, z: 0, nv: 2, cidade: { pr: [], t: 1 } };
  ok(!migrarForja(B3) && !B3.cidade.pr.length, 'clã abaixo do Nv 4 não ganha forja');
}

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
