// Construção livre da cidade (André 2026-12-17/18): prédio pronto posto onde o líder quiser dentro da terra da cidade
// (nada em cima do centro, dos lotes, de outro prédio ou de veio); o material se entrega da mochila ou do Baú do Clã e a
// obra anda 1 h por hora; derrubar devolve metade no Baú do Clã; o líder bot constrói o que a próxima Era pede.
// Uso: node ferramentas/testes/cidade-construir.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE } from '../../shared/index.js';
import { motivoPredio, raioCidade } from '../../shared/cidade.js';
import { contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const H = 3600e3;
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const C0 = CLAS_NPC.find((C) => C.id === 'geada'), B = s.baseDoClaNpc(C0);
B.nv = 1; s.clasNpc.geada.nv = 1; delete B.cidade; // cidade nova, no Acampamento
const Cd = s.cidadeDe(B), E = s.clasNpc.geada; E.bau = Array(60).fill(null); // o Baú do Clã do clã bot (o que derrubar devolve)
const noBau = (k) => contar(E.bau, k);
const jog = { conta: 'ninguem', prog: { mochila: Array(30).fill(null) } }; s.avisarProg = () => {};
const encher = (k, n) => { jog.prog.mochila.fill(null); if (n) jog.prog.mochila[0] = { k, n }; };
s.obraBotCidade = () => false; // primeiro o jogador; o bot no fim
s.garantirArmazem = () => false; // o Armazém (cidade-armazem.mjs) mudaria os índices dos prédios
ok(/Fora da terra/.test(motivoPredio(B, 'casa', raioCidade(B) + 5, 0)), 'fora do raio: não');
ok(/Governador/.test(motivoPredio(B, 'casa', 0, 0)), 'em cima da Casa do Governador: não');
ok(!/lote/.test(motivoPredio(B, 'casa', 26, 0)), 'onde era o lote de recruta: pode (a base antiga saiu)');
ok(/Era/.test(motivoPredio(B, 'casa_grande', 20, 0)), 'casa grande só na Aldeia');
// acha um lugar livre
let lugar = null;
for (let d = 10; d <= raioCidade(B) && !lugar; d++) for (let a = 0; a < 32 && !lugar; a++) { const lx = Math.round(Math.cos(a / 32 * 6.283) * d), lz = Math.round(Math.sin(a / 32 * 6.283) * d); if (!motivoPredio(B, 'casa', lx, lz)) lugar = [lx, lz]; }
ok(lugar, `achou lugar para uma casa (${lugar})`);
let msg = ''; const av = (t) => { msg = t; };
ok(s.porPredio(B, { t: 'casa', x: B.x + lugar[0], z: B.z + lugar[1], r: 0 }, av) && Cd.pr[0].f?.madeira === CIDADE.predios.casa.custo.madeira, `pôs a casa, esperando o material: ${msg}`);
encher('lenha', 50);
ok(s.entregarObra(jog, B, 0, av) && !Cd.pr[0].f && jog.prog.mochila[0].n === 30, `entregou a lenha da mochila (${msg})`);
{ const e = s.cidadeDesenho(B).pr[0]; ok(e[5] === 0 && e[7] === CIDADE.predios.casa.obraH && e[6] > Date.now() - 3600e3, `a placa da obra recebe o tempo: ${JSON.stringify(e)}`); }
ok(/outro prédio/.test(motivoPredio(B, 'casa', lugar[0] + 1, lugar[1])), 'em cima de outro prédio: não');
ok(s.basesDesenho[B.k].pecas.some((p) => p.m === CIDADE.predios.casa.m + '_obra' && Math.abs(p.x - B.x - lugar[0]) < 0.01), 'em obra: o modelo da obra (andaime) no lugar');
const t0 = Date.now(); Cd.t = t0; Cd.on = t0;
s.passoCidades(t0 + 1 * H);
ok(Cd.pr[0].obra === 1, 'a obra anda 1 h por hora');
s.passoCidades(t0 + 2 * H);
ok(!Cd.pr[0].obra, 'pronta em 2 h');
ok(s.basesDesenho[B.k].pecas.some((p) => p.m === CIDADE.predios.casa.m && Math.abs(p.x - B.x - lugar[0]) < 0.01), 'pronta: a casa aparece no desenho da base');
// sem material
msg = '';
let lugar2 = null;
for (let d = 10; d <= raioCidade(B) && !lugar2; d++) for (let a = 0; a < 32 && !lugar2; a++) { const lx = Math.round(Math.cos(a / 32 * 6.283) * d), lz = Math.round(Math.sin(a / 32 * 6.283) * d); if (!motivoPredio(B, 'casa', lx, lz)) lugar2 = [lx, lz]; }
// sem material (André 2026-12-18): a obra vai para o chão do mesmo jeito; o material se entrega
ok(s.porPredio(B, { t: 'casa', x: B.x + lugar2[0], z: B.z + lugar2[1], r: 0 }, av) && /Falta 20 lenha/.test(msg), `sem material: a obra vai pro chão (${msg})`);
const ob = Cd.pr[1];
encher('lenha', 1); s.entregarObra(jog, B, 1, av);
ok(ob && ob.f?.madeira === 19, 'entregou 1, falta 19 madeira');
ok(s.cidadeDesenho(B).pr[1][5]?.madeira === 19 && s.cidadeInfo(B).pr[1].f?.madeira === 19, 'o app recebe o que falta');
s.passoCidades(t0 + 5 * H);
ok(ob.obra === CIDADE.predios.casa.obraH, 'sem material a obra não anda');
encher('lenha', 7);
ok(s.entregarObra(jog, B, 1, av) && ob.f?.madeira === 12 && !jog.prog.mochila[0], `entregou 7 lenha da mochila (${msg})`);
ok(!s.entregarObra(jog, B, 1, av) && /Falta 12 lenha/.test(msg), `sem nada na mochila: diz o que falta (${msg})`);
encher('lenha', 5); s.entregarObra(jog, B, 1, av);
ok(ob.f?.madeira === 7, 'entregou mais 5: falta 7');
// derrubar a obra que nem terminou devolve no Baú do Clã o que foi entregue; a casa pronta devolve metade
ok(s.tirarPredio(B, 1, av) && noBau('lenha') === 13, `derrubar a obra devolve o que foi entregue (${noBau('lenha')} lenha)`);
ok(s.tirarPredio(B, 0, av) && noBau('lenha') === 13 + CIDADE.predios.casa.custo.madeira / 2 && !Cd.pr.length, 'derrubar devolve metade');
// casa de pedra (André 2026-12-18): o mesmo abrigo, mais pedra; desenha a casa de pedra
msg = '';
let lp = null;
for (let d = 10; d <= raioCidade(B) && !lp; d++) for (let a = 0; a < 32 && !lp; a++) { const lx = Math.round(Math.cos(a / 32 * 6.283) * d), lz = Math.round(Math.sin(a / 32 * 6.283) * d); if (!motivoPredio(B, 'casa_pedra', lx, lz, 1)) lp = [lx, lz]; }
ok(s.porPredio(B, { t: 'casa_pedra', x: B.x + lp[0], z: B.z + lp[1], r: 1 }, av) && Cd.pr[0].f?.pedra === 20 && Cd.pr[0].f?.madeira === 5, `casa de pedra: ${msg}`);
delete Cd.pr[0].obra; delete Cd.pr[0].f; s.refazerBases?.();
ok(s.basesDesenho[B.k].pecas.some((p) => p.m === CIDADE.predios.casa_pedra.m), 'a casa de pedra aparece de pedra');
s.tirarPredio(B, 0, av);
// mover prédio pronto (André 2026-12-18 "remodelar a cidade com algum custo")
{
  const livre = (sem) => { for (let d = 10; d <= raioCidade(B); d++) for (let a = 0; a < 32; a++) { const lx = Math.round(Math.cos(a / 32 * 6.283) * d), lz = Math.round(Math.sin(a / 32 * 6.283) * d); if (!motivoPredio(B, 'casa', lx, lz, 0, sem) && (sem < 0 || Math.hypot(lx - Cd.pr[sem].lx, lz - Cd.pr[sem].lz) > 12)) return [lx, lz]; } };
  const a = livre(-1); s.porPredio(B, { t: 'casa', x: B.x + a[0], z: B.z + a[1], r: 0 }, av); const pm = Cd.pr[Cd.pr.length - 1]; const im = Cd.pr.length - 1;
  ok(!s.moverPredio(B, { i: im, x: B.x + 30, z: B.z, r: 0 }, av) && /em obra/.test(msg), 'em obra não muda de lugar');
  delete pm.obra; delete pm.f;
  ok(!s.moverPredio(B, { i: im, x: B.x + a[0], z: B.z + a[1], r: 0 }, av), 'mesmo lugar: não');
  const b = livre(im);
  ok(s.moverPredio(B, { i: im, x: B.x + b[0], z: B.z + b[1], r: 0 }, av) && pm.lx === b[0] && pm.lz === b[1] && !pm.obra && !pm.mv, `mudou de lugar na hora (André 2026-12-19, modo 2D): ${msg}`);
  ok(!pm.f, 'mudar é de graça');
  ok(s.basesDesenho[B.k].pecas.some((q) => q.m?.startsWith('cid_') && Math.abs(q.x - (B.x + b[0])) < 0.6 && Math.abs(q.z - (B.z + b[1])) < 0.6), 'o desenho já mostra a casa no lugar novo');
  // com custo (o jeito antigo ainda funciona se CIDADE.mover tiver parte/horas)
  const M0 = { ...CIDADE.mover }; Object.assign(CIDADE.mover, { parte: 0.25, horas: 0.5 });
  const c = livre(im);
  ok(s.moverPredio(B, { i: im, x: B.x + c[0], z: B.z + c[1], r: 0 }, av) && pm.obra > 0 && pm.mv && pm.f?.madeira === Math.ceil(CIDADE.predios.casa.custo.madeira * 0.25), 'com custo: obra curta, com material para entregar');
  delete pm.f; const T1 = Date.now() + 100 * H; Cd.t = T1 - H; Cd.on = T1; s.passoCidades(T1);
  ok(!pm.obra && !pm.mv, 'a mudança termina');
  Object.assign(CIDADE.mover, M0);
  s.tirarPredio(B, im, av);
}
// obras sem fila (André 2026-12-18 "não é pra ser em fila"): duas obras com material andam juntas
{
  const n0 = Cd.pr.length;
  for (let d = 10, k = 0; d <= raioCidade(B) && k < 2; d += 3) for (let a = 0; a < 32 && k < 2; a++) { const lx = Math.round(Math.cos(a / 32 * 6.283) * d), lz = Math.round(Math.sin(a / 32 * 6.283) * d); if (!motivoPredio(B, 'casa', lx, lz)) { s.porPredio(B, { t: 'casa', x: B.x + lx, z: B.z + lz, r: 0 }, av); k++; } }
  for (const o of Cd.pr.slice(n0)) delete o.f;
  const [o1, o2] = Cd.pr.slice(n0), T2 = Date.now() + 300 * H; Cd.t = T2 - H; Cd.on = T2; s.passoCidades(T2);
  ok(o1 && o2 && o1.obra === CIDADE.predios.casa.obraH - 1 && o2.obra === CIDADE.predios.casa.obraH - 1, `duas obras andam juntas (${o1?.obra}, ${o2?.obra})`);
  const e = s.cidadeDesenho(B).pr; ok(e[n0][6] === e[n0 + 1][6], 'as duas ficam prontas na mesma hora');
  s.tirarPredio(B, n0 + 1, av); s.tirarPredio(B, n0, av);
}
// pintar o chão (estradinha de terra ou de pedrinha, de graça, só dentro da terra da cidade)
const G = CIDADE.chao.grade, dentro = Math.floor(raioCidade(B) / G);
ok(s.pintarChaoCidade(B, { t: 1, c: [[3, -8], [4, -8], [5, -8], [dentro + 3, -8]] }, av) && Cd.chao.length === 3, 'pinta terra (o de fora não)');
ok(s.pintarChaoCidade(B, { t: 2, c: [[4, -8]] }, av) && Cd.chao.find((o) => o[0] === 4)[2] === 2, 'troca para pedrinha');
ok(!s.pintarChaoCidade(B, { t: 2, c: [[4, -8]] }, av), 'pintar igual não muda nada');
ok(s.pintarChaoCidade(B, { t: 0, c: [[5, -8]] }, av) && Cd.chao.length === 2, 'borracha apaga');
ok(s.cidadeDesenho(B).chao.join() === Cd.chao.flat().join(), 'o chão vai no desenho da cidade');
{ const s2 = new Simulacao(MAPA_CLAREIRA); s2.carregarBases(JSON.parse(JSON.stringify(s.basesCla))); ok(s2.basesCla[B.k].cidade.chao?.length === 2, 'o chão volta do banco'); }
ok(!s.pintarChaoCidade(B, { t: 9, c: [[1, 1]] }, av) && !s.pintarChaoCidade(B, { t: 1, c: 'x' }, av), 'pedido torto não pinta');
s.pintarChaoCidade(B, { t: 0, c: [[3, -8], [4, -8]] }, av);
ok(!Cd.chao, 'apagou tudo: some do banco');
// o pincel (André 2026-12-19): t 3 terra, 4 pedrinha, 5 grama, de metro em metro; o apagar leva os pontos da casa de 2 m
ok(s.pintarChaoCidade(B, { t: 3, c: [[7, -20], [8, -20], [9, -20], [dentro * G + 9, 0]] }, av) && Cd.pin.length === 3 && Cd.pin[0][2] === 1, 'pincel de terra (o de fora não)');
ok(s.pintarChaoCidade(B, { t: 5, c: [[8, -20]] }, av) && Cd.pin.find((o) => o[0] === 8)[2] === 3, 'pincel de grama por cima');
ok(s.pintarChaoCidade(B, { t: 4, c: [[20, 20]] }, av) && Cd.pin.find((o) => o[0] === 20)[2] === 2, 'pincel de pedrinha');
ok(s.cidadeDesenho(B).pin.join() === Cd.pin.flat().join(), 'o pincel vai no desenho da cidade');
{ const s2 = new Simulacao(MAPA_CLAREIRA); s2.carregarBases(JSON.parse(JSON.stringify(s.basesCla))); ok(s2.basesCla[B.k].cidade.pin?.length === 4, 'o pincel volta do banco'); }
ok(s.pintarChaoCidade(B, { t: 0, c: [[4, -10]] }, av) && Cd.pin.length === 2 && !Cd.pin.some((o) => o[0] === 7 || o[0] === 8), 'o apagar leva o pincel da casa de 2 m');
ok(!s.pintarChaoCidade(B, { t: 6, c: [[1, 1]] }, av), 'tipo que não existe não pinta');
s.pintarChaoCidade(B, { t: 0, c: [[5, -10], [10, 10]] }, av);
ok(!Cd.pin, 'apagou o pincel todo: some do banco');
// o chão de dentro do prédio não se pinta (André 2026-12-24): a rua só vai na terra do mundo
{ const { retPredio } = await import('../../shared/cidade.js');
  const q = { t: 'taverna', lx: lugar[0], lz: lugar[1], r: 0 }; Cd.pr.push(q); const R = retPredio(B.x, B.z, q);
  const cx = (R.x0 + R.x1) / 2 - B.x, cz = (R.z0 + R.z1) / 2 - B.z, fora = [Math.round(R.x1 - B.x + 2), Math.round(cz)];
  ok(!s.pintarChaoCidade(B, { t: 2, c: [[Math.round(cx / G), Math.round(cz / G)]] }, av) && !Cd.chao, 'rua de quadrado não pinta dentro do prédio');
  ok(!s.pintarChaoCidade(B, { t: 4, c: [[Math.round(cx), Math.round(cz)]] }, av) && !Cd.pin, 'pincel não pinta dentro do prédio');
  ok(s.pintarChaoCidade(B, { t: 4, c: [fora] }, av) && Cd.pin.length === 1, 'pincel pinta fora do prédio');
  s.pintarChaoCidade(B, { t: 0, c: [[Math.round(fora[0] / G), Math.round(fora[1] / G)]] }, av); Cd.pr.pop(); }
// a rua que já estava dentro de prédio sai uma vez (C.lp), a de fora fica
{ const { retPredio, limparChaoDePredios } = await import('../../shared/cidade.js');
  const q = { t: 'taverna', lx: lugar[0], lz: lugar[1], r: 0 }; Cd.pr.push(q); const R = retPredio(B.x, B.z, q);
  const dx = Math.round((R.x0 + R.x1) / 2 - B.x), dz = Math.round((R.z0 + R.z1) / 2 - B.z), fx = Math.round(R.x1 - B.x + 2);
  Cd.pin = [[dx, dz, 2], [fx, dz, 2]]; Cd.chao = [[Math.round(dx / G), Math.round(dz / G), 2]]; delete Cd.lp;
  ok(limparChaoDePredios(B) && Cd.pin.length === 1 && Cd.pin[0][0] === fx && !Cd.chao, 'a rua de dentro do prédio saiu e a de fora ficou');
  ok(!limparChaoDePredios(B) && Cd.lp === 1, 'a limpeza roda uma vez só');
  delete Cd.pin; Cd.pr.pop(); }
// banco: vai e volta
Cd.pr.push({ t: 'poco', lx: lugar[0], lz: lugar[1], r: 2, obra: 1.5 });
{ const s2 = new Simulacao(MAPA_CLAREIRA); s2.carregarBases(JSON.parse(JSON.stringify(s.basesCla))); const p = s2.basesCla[B.k].cidade.pr[0]; ok(p && p.t === 'poco' && p.r === 2 && p.obra === 1.5, 'os prédios voltam do banco'); }
// a porta (+z do modelo) virada para o centro (André 2026-12-18: "as portas estão contra")
{ const { portaParaCentro } = await import('../../shared/cidade.js');
  ok([[10, 0, 3], [-10, 0, 1], [0, 10, 2], [0, -10, 0]].every(([x, z, r]) => portaParaCentro(x, z) === r), 'porta para o centro nos 4 lados'); }
// o líder bot constrói sozinho os prédios que a próxima Era pede (entrega do baú; o que falta, compra com o cofre depois de um dia)
{
  const s3 = new Simulacao(MAPA_CLAREIRA); s3.carregarClasNpc(null); s3.passoBasesNpc();
  const B3 = s3.baseDoClaNpc(C0); B3.nv = 1; s3.clasNpc.geada.nv = 1; delete B3.cidade; s3.clasNpc.geada.cofre = 1e6;
  const C3 = s3.cidadeDe(B3), t = Date.now(); C3.t = t; C3.on = t;
  for (let h = 1; h <= 24 * 6; h++) s3.passoCidades(t + h * H);
  const pede = CIDADE.eras[1].subir, casas = C3.pr.filter((p) => p.t.startsWith('casa') && !p.obra).length;
  ok(casas >= pede.casas && pede.predios.every((q) => C3.pr.some((p) => p.t === q && !p.obra)) && !s3.faltaEraCidade(B3), `em 6 dias o bot fez o que a Aldeia pede (${C3.pr.map((p) => p.t).join(', ')})`);
  ok(C3.pr.every((p, i) => !motivoPredio(B3, p.t, p.lx, p.lz, p.r, i)), 'todos os prédios do bot em lugar válido');
  const { portaParaCentro } = await import('../../shared/cidade.js');
  ok(C3.pr.every((p) => p.r === portaParaCentro(p.lx, p.lz)), 'o bot põe a porta virada para o centro');
}
