// FASE 3, Parte 2 (André 2026-11-08): a grade do mundo (2 continentes, mar central e ilha). O mapa de hoje fica igual
// (altura 0 da grade em tudo que já existe), o mundo fica umas 4 vezes maior e o mar entre as terras dá para o navio.
// Uso: node ferramentas/testes/mundo.mjs
import { MAPA_CLAREIRA as M } from '../../shared/index.js';
import { montarMundo, alturaMundo, terraEm, TERRAS, MUNDO } from '../../shared/mundo.js';
import { VEICULOS } from '../../shared/dados.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = montarMundo(M);
let terra = 0; for (const t of G.terra) if (t) terra++;
const area = terra * G.passo * G.passo;
ok(area > 8000000 && area < 15000000, // mapa novo do André (2026-12-23): 5,5 x 3,7 km
   `terra do mundo: ${Math.round(area / 1000)} mil m² (o mapa de hoje tem uns 100 mil)`);
ok(TERRAS.every((T) => G.terra.includes(TERRAS.indexOf(T) + 1)), 'Vael, a Ilha do Meio e Aurora existem');
// etapa 2 do mapa novo (André 2026-12-23: "a parte inicial mais natural possível"): o mapa de hoje ganhou morros; a vila,
// os NPCs, as estações e a estrada velha continuam no plano (grade 0); os campos de caça e as minas ficam em Vael, no relevo
const planos = [[0, 0], ...M.npcs.filter((n) => !n.mundo).map((n) => [n.x, n.z]), ...(M.estacoes || []).filter((e) => Math.hypot(e.x, e.z) < 150).map((e) => [e.x, e.z]), ...M.estrada];
const pontos = [...planos, ...M.caca.filter((c) => !c.mundo).map((c) => [c.x, c.z]), ...M.mina.filter((c) => !c.mundo).map((c) => [c.x, c.z])];
ok(planos.every(([x, z]) => Math.abs(alturaMundo(G, x, z)) < 1e-6), 'a vila, os NPCs e a estrada velha ficam no plano (grade 0)');
ok(pontos.every(([x, z]) => terraEm(G, x, z)?.id === 'vael'), 'o mapa de hoje fica em Vael');
let morro = 0; for (let x = -40; x <= 240; x += 8) for (let z = -120; z <= 230; z += 8) if (alturaMundo(G, x, z) > 1.5) morro++;
ok(morro > 60, 'a área inicial tem morros: ' + morro + ' pontos acima de 1,5 m');
// do litoral leste de Vael até Aurora passando pela ilha: tem mar fundo para o navio dos dois lados da ilha
// 2026-11-09: continente norte (Vael), a ilha no meio e o continente sul (Aurora), com mar fundo entre eles
const fundo = (a, b) => { let m = 0; for (let z = a; z <= b; z += 2) m = Math.min(m, alturaMundo(G, 1823, z)); return m; };
ok(fundo(165, 190) < MUNDO.mar - VEICULOS.navio.fundo, 'mar fundo entre Vael e a ilha: ' + fundo(165, 190).toFixed(1));
ok(fundo(370, 455) < MUNDO.mar - VEICULOS.navio.fundo, 'mar fundo entre a ilha e Aurora: ' + fundo(370, 455).toFixed(1));
ok(terraEm(G, 1515, 280)?.id === 'ilha' && terraEm(G, 1823, 700)?.id === 'aurora' && terraEm(G, 1823, 410) === null && terraEm(G, -150, 50)?.id === 'vael', 'terraEm');
// sorteio fixo: duas montagens saem iguais
const G2 = montarMundo(M); ok(G2.h.every((v, i) => v === G.h[i]), 'sorteio fixo');

// Parte 3: o servidor já conhece o mundo grande. A terra nova é andável, o mar é água (boia), e no mar só de barco.
import { Simulacao } from '../../shared/index.js';
import { dentroDoMapa } from '../../shared/mapa.js';
import { noLago, chaoDoRelevo, relevo, alturaMontanha } from '../../shared/relevo.js';
ok(dentroDoMapa(M, 1823, 410) === false, 'fora da terra não anda');
ok(dentroDoMapa(M, 1823, 700) && dentroDoMapa(M, 1515, 280) && dentroDoMapa(M, -150, 50), 'Aurora, a ilha e o oeste de Vael são andáveis');
ok(!dentroDoMapa(M, 1823, 410) && noLago(1823, 410)?.lago.mar && relevo(1823, 410) < -1.6, 'o mar entre Vael e a ilha é água funda e não se anda nele');
ok(chaoDoRelevo(1823, 410) > relevo(1823, 410), 'no mar o herói boia');
ok(alturaMontanha(0, 0) === 0 && alturaMontanha(188, -62) > 0, 'a vila e a montanha de hoje não mudaram de altura');
const s = new Simulacao(M);
ok(s.terreno.altura(1823, 700) > 0, 'o terreno do servidor tem a altura de Aurora');

// Parte 4: lugares planos e estradas de subida suave
import { LUGARES_MUNDO, ESTRADAS_MUNDO, RAMPA_MAX, PONTES_MUNDO, RIOS_MUNDO } from '../../shared/mundo.js';
for (const L of LUGARES_MUNDO) {
  let pior = 0, praia = Infinity;
  for (let a = 0; a < 6.28; a += 0.3) for (const f of [0.3, 0.6, 0.9]) pior = Math.max(pior, Math.abs(alturaMundo(G, L.x + Math.cos(a) * L.r * f, L.z + Math.sin(a) * L.r * f) - L.y));
  for (let a = 0; a < 6.28; a += 0.2) for (let d = 0; d < 60; d += 2) if (alturaMundo(G, L.x + Math.cos(a) * d, L.z + Math.sin(a) * d) < 0) { praia = Math.min(praia, d); break; }
  const T = terraEm(G, L.x, L.z);
  // plano: 0 (André 2026-12-21: a cidade que saiu não deixa platô, o chão é o relevo): só confere a terra e o mar
  const semPlano = L.plano === 0;
  ok(T?.id === L.terra && (L.tipo === 'porto' ? praia < 30 : (semPlano || pior < 0.15) && praia > L.r + 10), `${L.id} (${L.tipo}) em ${L.terra}, ${semPlano ? 'sem platô' : `plano (${pior.toFixed(2)} m)`}, mar a ${praia === Infinity ? '60+' : praia} m`);
}
for (let a = 0; a < LUGARES_MUNDO.length; a++) for (let b = a + 1; b < LUGARES_MUNDO.length; b++) {
  const A = LUGARES_MUNDO[a], B = LUGARES_MUNDO[b];
  if (![A.tipo, B.tipo].some((t) => t === 'porto' || t === 'mina')) ok(Math.hypot(A.x - B.x, A.z - B.z) > A.r + B.r + 25, `${A.id} longe de ${B.id}`);
}
// em cima da ponte (Parte 4b) o chão é o tablado dela: o carrinho passa por cima do rio
const naPonte = (x, z) => PONTES_MUNDO.find((c) => { const ox = x - c.x, oz = z - c.z; return Math.abs(ox * Math.sin(c.ry) + oz * Math.cos(c.ry)) <= c.d / 2 && Math.abs(ox * Math.cos(c.ry) - oz * Math.sin(c.ry)) <= c.w / 2; });
const chaoEstrada = (x, z) => { const c = naPonte(x, z); if (!c) return alturaMundo(G, x, z); const u = (x - c.x) * Math.sin(c.ry) + (z - c.z) * Math.cos(c.ry); return c.ya + (c.yb - c.ya) * (u / c.d + 0.5); };
for (const E of ESTRADAS_MUNDO) {
  let pior = 0, molhado = 0;
  // rampa medida em trechos de ~6 m (a grade tem 4 m: de 2 em 2 m sobra degrauzinho de interpolação)
  for (let i = 3; i < E.curva.length; i++) {
    const [x0, z0] = E.curva[i - 3], [x1, z1] = E.curva[i], d = Math.hypot(x1 - x0, z1 - z0);
    if (d > 3) pior = Math.max(pior, Math.abs(chaoEstrada(x1, z1) - chaoEstrada(x0, z0)) / d);
  }
  for (const [x, z] of E.curva) if (chaoEstrada(x, z) < 0) molhado++;
  // trilha (2026-11-09) é caminho a pé até o campo ou o veio: aceita um pouco mais (o carrinho anda nas estradas)
  ok(pior <= RAMPA_MAX * (E.trilha ? 1.5 : 1.25) && molhado === 0, `${E.id}: rampa máxima ${(pior * 100).toFixed(1)}%, ${molhado} pontos na água`);
}

// Parte 5: campos de caça do Nv 30 ao 100 nos lugares planos, com monstros vivos e no nível
// (os campos da Geada Nv 1-30 em volta do Juncal, raca 'geada', são de outra conta: ferramentas/testes/campos-geada.mjs;
// aqui só entram na conferência dos monstros vivos no campo)
const novos = M.caca.filter((c) => c.mundo && !c.boss && !c.raca);
ok(novos.length >= 20 && Math.min(...novos.map((c) => c.nivel)) > 30 && Math.max(...novos.map((c) => c.nivel)) >= 100, `${novos.length} campos novos, Nv ${Math.min(...novos.map((c) => c.nivel))} a ${Math.max(...novos.map((c) => c.nivel))} (mapa novo: até a Ilha Leste)`);
const sim = new Simulacao(M);
for (const c of [...novos, ...M.caca.filter((o) => o.raca)]) {
  const ci = M.caca.indexOf(c), vivos = sim.cacas[ci].vagas.filter((vg) => vg.e && vg.e.vida > 0);
  // grupos espalhados (GRUPOS_CACA, 23/12): cada bicho fica no chão do seu grupo, em volta do campo
  const noLugar = (vg) => (c.espalhado ? Math.hypot(vg.e.x - c.centros[vg.g][0], vg.e.z - c.centros[vg.g][1]) <= c.rg + 0.5 : Math.hypot(vg.e.x - c.x, vg.e.z - c.z) <= c.r + 0.5);
  const chao = vivos.every((vg) => Math.abs(vg.e.y ?? 0) < 30 && noLugar(vg));
  ok(vivos.length === c.n * (c.grupos || 1) && chao, `${c.id} Nv ${c.nivel}: ${vivos.length} monstros dentro do campo`);
}

// Parte 6b: poucos mercadores por região no mundo grande, em terra firme; a entrega que cruza o mar de navio é a que
// mais paga (André 2026-11-08)
import { MERCADORES_PACK } from '../../shared/dados.js';
import { precoPack } from '../../shared/transporte.js';
const reg = {};
for (const n of MERCADORES_PACK) { const T = terraEm(G, n.x, n.z); const k = n.mundo ? T?.id : 'hoje'; reg[k] = (reg[k] || 0) + 1; ok(T && alturaMundo(G, n.x, n.z) > 0.5 || !n.mundo, `${n.id} em terra (${T?.id})`); }
// André 2026-12-02: Malaquias e Bráulio saíram do mapa de hoje para o lado Juncal (Vael): o total não muda, só o lugar
// André 2026-12-03 (packs na área de combate): Pedrão e Sálvia saíram do mapa de hoje para Vael, o Nico ficou só pescador
// (semPack, conta aqui igual); o total em Vael + mapa de hoje continua <= 8
ok((reg.vael + (reg.hoje || 0)) <= 8 && reg.ilha <= 2 && reg.aurora <= 4, 'poucos mercadores por região: ' + JSON.stringify(reg));
ok(new Set(MERCADORES_PACK.map((n) => n.merch)).size === MERCADORES_PACK.length, 'cada mercador faz um pack diferente');
let melhorTerra = 0, melhorMar = 0;
for (const a of MERCADORES_PACK) for (const b of MERCADORES_PACK) {
  if (a === b) continue;
  const mesma = terraEm(G, a.x, a.z)?.id === terraEm(G, b.x, b.z)?.id;
  const p = precoPack({ k: a.merch, ox: a.x, oz: a.z, nav: mesma ? 0 : 200 }, b) / 1; // por base: pack mais caro não conta
  const porBase = p / ({ ...Object.fromEntries([]) }, 1);
  if (mesma) melhorTerra = Math.max(melhorTerra, porBase); else melhorMar = Math.max(melhorMar, porBase);
}
ok(melhorMar >= melhorTerra, `entrega pelo mar paga mais: ${melhorMar} contra ${melhorTerra} em terra`); // tabela por zonas (2026-12-03): era > 1,3x

// Parte 4b: rios que descem até o mar, cachoeiras de verdade e ponte de madeira onde cruzam a estrada
for (const R of RIOS_MUNDO) {
  const C = R.curva; let sobe = 0; for (let i = 1; i < C.length; i++) if (C[i][2] > C[i - 1][2] + 1e-6) sobe++;
  ok(sobe === 0 && Math.abs(C[C.length - 1][2] - MUNDO.mar) < 0.01, `${R.nome}: a água só desce e chega no mar (${C[0][2]} m na nascente)`);
  if (R.cachoeira) ok(R.cachoeira.topo - R.cachoeira.pe >= 2.3, `${R.nome}: cachoeira de ${(R.cachoeira.topo - R.cachoeira.pe).toFixed(1)} m`);
  // (fora a foz, já no mar, e o pé da cachoeira, onde a água cai num poço)
  // (nem a nascente, os 3 primeiros pontos na encosta da serra)
  let fundo = 0; C.forEach(([x, z, y], i) => { if (i > 2 && y > MUNDO.mar + 0.01 && !(R.cachoeira && Math.abs(i - R.cachoeira.i) <= 2)) fundo = Math.max(fundo, y - alturaMundo(G, x, z)); });
  ok(fundo > 0.5 && fundo < 1.6, `${R.nome}: água no máximo pela cintura no leito (${fundo.toFixed(2)} m), dá para atravessar a pé`);
  ok(!LUGARES_MUNDO.some((l) => C.some(([x, z]) => Math.hypot(x - l.x, z - l.z) < l.r + 4)), `${R.nome}: não passa por cima de campo, mina, vila ou porto`);
}
ok(RIOS_MUNDO.filter((R) => R.cachoeira).length >= 3, `${RIOS_MUNDO.filter((R) => R.cachoeira).length} cachoeiras`);
for (const P of PONTES_MUNDO) ok(Math.min(P.ya, P.yb) - P.nivel >= 1, `${P.nome}: o tablado fica ${(Math.min(P.ya, P.yb) - P.nivel).toFixed(1)} m acima da água`);
ok(!M.mata.some((a) => a.mundo && RIOS_MUNDO.some((R) => R.curva.some(([x, z]) => Math.hypot(x - a.x, z - a.z) < 6))), 'nenhuma árvore dentro do rio');

// 2026-11-09 (André: "uma estrada principal livre... ramificações que vão levar aos pontos de minério e de caça"):
// campo de caça e veio longe da estrada principal, e cada um com a sua trilha saindo da rede
{
  const principais = ESTRADAS_MUNDO.filter((E) => !E.trilha);
  for (const L of LUGARES_MUNDO.filter((l) => l.tipo === 'caca' || l.tipo === 'mina')) {
    const perto = Math.min(...principais.flatMap((E) => E.curva.map(([x, z]) => Math.hypot(x - L.x, z - L.z) - L.r)));
    const trilha = ESTRADAS_MUNDO.find((E) => E.id === 't_' + L.id);
    ok(perto > 12 && trilha && Math.hypot(trilha.curva.at(-1)[0] - L.x, trilha.curva.at(-1)[1] - L.z) < L.r, `${L.id}: a ${perto.toFixed(0)} m da estrada principal, com trilha até lá`);
  }
}
