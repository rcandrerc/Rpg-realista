// A base antiga sai (André 2026-12-18 09:34: "pode apagar tudo... só queria que mantivesse o baú do clã com as coisas
// dentro"; 09:39: "faz desse jeito, pra ninguém perder nada"): no centro só a Casa do Governador, com o Baú do Clã na frente;
// castelo, torre, cerca, muro e lotes dos recrutas somem; o que tinha nos baús e fornalhas dos lotes vai para o Baú do Clã;
// o lote 1 do líder fica sem área (André 2026-12-18 11:51: "não vai existir mais lote de ninguém"): só guarda o Baú do Clã;
// os baús, as peças e o que tinha dentro vão para ele. Sem rede.
// Uso: node ferramentas/testes/cidade-sem-base.mjs
import { Simulacao, MAPA_CLAREIRA, CLA, contar } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

// 1) uma base salva do jeito antigo (castelo, lotes com área, recrutas com lote): o código da base antiga saiu
// (André 2026-12-19, "apaga sem deixar rastro"), então o save velho é montado à mão, como ele vem do banco
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
const c = a.prog.cla, rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador');
c.nv = 4; a.x = rec.x + 1; a.z = rec.z;
s.cla('A', { acao: 'recrutar', tier: 'recruta' }); s.cla('A', { acao: 'recrutar', tier: 'recruta' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a);
const L1 = s.loteDe(a);
const lote = (id, x0, z0, dono) => { const L = { def: { id, nome: 'Lote', x0, z0, x1: x0 + 16, z1: z0 + 16, baseK: B.k }, dono, nomeDono: dono, pecas: [], horta: {}, prox: 1 }; s.lotes.set(id, L); return L; };
Object.assign(L1.def, { x1: L1.def.x0 + 16, z1: L1.def.z0 + 16 });
L1.pecas.push({ id: 'p90', k: 'parede', x: L1.def.x0 + 2, z: L1.def.z0 + 2, r: 0, lote: L1.def.id }, { id: 'p91', k: 'bau', x: L1.def.x0 + 4, z: L1.def.z0 + 4, r: 0, lote: L1.def.id });
L1.baus = { p91: { nv: 0, it: [{ k: 'pedra', n: 7 }] } };
L1.bauCla = Array(CLA.bauCla).fill(null); L1.bauCla[0] = { k: 'lenha', n: 33 };
const rc = c.m.find((m) => m.id);
Object.assign(B, { muro: 1, bauSolto: 1, salaoP: [2, -4], vaos: ['1,2'], donos: { 2: { id: rc?.id || 'r1', nome: rc?.nome || 'Rec' } } });
delete B.cidBase; delete B.cidade.gov; // a Casa do Governador já pronta
// o lote de um recruta, com um baú e uma fornalha com coisa dentro
const L2 = lote('q' + B.k.slice(0, 20) + '_2', B.x + 20, B.z + 20, 'r:teste');
L2.pecas.push({ id: 'p5', k: 'bau', x: L2.def.x0 + 3, z: L2.def.z0 + 3, r: 0, lote: L2.def.id });
L2.baus = { p5: { nv: 0, it: [{ k: 'couro', n: 4 }] } }; L2.fornos = { p6: { comb: { k: 'carvao', n: 2 } } };
// o clã bot: o lote 1 do líder com um baú
const Bn = s.baseDoClaNpc({ id: 'geada' }), En = s.clasNpc.geada;
const Ln = { def: { id: 'q' + Bn.k.slice(0, 20) + '_1', nome: 'Lote', x0: Bn.x + 20, z0: Bn.z + 20, x1: Bn.x + 36, z1: Bn.z + 36, baseK: Bn.k }, dono: 'a:geada', pecas: [], horta: {}, prox: 1 };
s.lotes.set(Ln.def.id, Ln);
Ln.baus = { q1: { nv: 0, it: [{ k: 'ferro', n: 3 }] } }; Ln.pecas.push({ id: 'q1', k: 'bau', x: Ln.def.x0 + 2, z: Ln.def.z0 + 2, r: 0, lote: Ln.def.id });
const bauNpc0 = contar(En.bau || [], 'ferro');

// 2) a cidade tira a base antiga (uma vez, na carga)
s.refazerBases();
const D = s.basesDesenho[B.k];
ok(D.pecas.some((p) => p.m === 'cid_governador' && Math.abs(p.x - B.x) < 0.01 && Math.abs(p.z - B.z) < 0.01), 'no centro: a Casa do Governador');
ok(!D.pecas.some((p) => /^(salao_|aurora_torre|cerca|muro|arco_muro|aurora_portao|estandarte)/.test(p.m)), 'sem castelo, torre, cerca, muro e estandarte');
ok(D.bau && D.mesa && D.forja, 'o Baú do Clã, a Mesa do Clã e a forja (Nv 4) ficam');
ok(!B.muro && !B.bauSolto && !B.salaoP && !B.vaos && !Object.keys(B.donos).length, 'muro, salão, vãos, baú solto e donos dos lotes saíram');
ok(!s.lotes.has(L2.def.id), 'o lote do recruta saiu');
ok(L1.bauCla[0]?.k === 'lenha' && L1.bauCla[0].n === 33, 'o Baú do Clã ficou com tudo dentro');
ok(contar(L1.bauCla, 'couro') === 4 && contar(L1.bauCla, 'carvao') === 2, 'o baú e a fornalha do recruta foram para o Baú do Clã');
ok(L1.def.x1 === L1.def.x0 && L1.def.z1 === L1.def.z0 && !L1.pecas.length, 'o lote 1 do líder ficou sem área e sem peça');
ok(contar(L1.bauCla, 'pedra') === 7 && contar(L1.bauCla, 'obra_bau') === 1 && contar(L1.bauCla, 'obra_parede') === 1, 'o baú pessoal (com o que tinha dentro) e a parede foram para o Baú do Clã');
ok(!s.dadosBase(B).lotes.length && s.bauDoCla({ conta: a.conta })?.itens === L1.bauCla, 'o app não vê lote nenhum e o Baú do Clã continua');
ok(s.areaBase(L1)?.cidade === 1, 'o líder constrói na terra da cidade inteira (cidade-construir-livre.mjs)');
ok(!s.lotes.has(Ln.def.id) && contar(En.bau || [], 'ferro') === bauNpc0 + 3, 'clã bot: o lote do líder saiu e o baú dele foi para o Baú do Clã');
ok(!s.basesDesenho[Bn.k].lotes.length, 'clã bot: sem lote nenhum');
ok(/Governador/.test(motivoPredio(B, 'casa', 0, 0)) && /forja/.test(motivoPredio(B, 'casa', -12, -1)) && !/Governador|forja|lote/.test(motivoPredio(B, 'casa', 0, -14)), 'a cidade não ocupa a casa nem a forja; atrás da casa pode');
// uma vez só: rodar de novo não mexe
const n1 = L1.pecas.length; s.refazerBases();
ok(L1.pecas.length === n1 && contar(L1.bauCla, 'pedra') === 7, 'rodar de novo não muda nada');
// recruta novo não ganha lote
a.x = rec.x + 1; a.z = rec.z; s.cla('A', { acao: 'recrutar', tier: 'recruta' }); s.baseDoClaMudou(a);
ok(!Object.keys(B.donos).length, 'recruta novo não ganha lote');
// o save guarda que já limpou
ok(s.basesCla[B.k].cidBase === 1, 'a base guarda que já foi limpa');
// o Baú do Clã e a Mesa do Clã ficam no lugar (não dá mais para recolher)
ok(!s.recolherBauBase && s.basesDesenho[B.k].bau, 'o Baú do Clã não sai da frente da casa');
// a Mesa do Clã sai do lado da casa e vai para onde o líder quiser na cidade (André 2026-12-18), e o jantar acha a mesa nova
{
  let av = ''; const D = s.basesDesenho[B.k]; a.x = D.mesa.x + 1; a.z = D.mesa.z;
  s.recolherMesaBase(a, (t) => { av = t; });
  ok(!s.basesDesenho[B.k].mesa && contar(a.prog.mochila, 'obra_mesa_cla') === 1, `a mesa foi para a mochila (${av})`);
  ok(!s.mesaBase(B), 'sem mesa no lugar velho');
  let pos = null;
  for (let d = 16; d < 40 && !pos; d += 2) for (let k = 0; k < 16 && !pos; k++) {
    const x = Math.round(B.x + Math.cos(k / 16 * 6.283) * d), z = Math.round(B.z + Math.sin(k / 16 * 6.283) * d);
    a.x = x; a.z = z + 3; av = ''; s.construir('A', { k: 'mesa_cla', x, z, r: 0 }); if (s.mesaBase(B)) pos = [x, z];
  }
  ok(pos && Math.hypot(s.mesaBase(B).x - pos[0], s.mesaBase(B).z - pos[1]) < 1.5, `a mesa ficou no lugar novo da cidade (${pos})`);
}
