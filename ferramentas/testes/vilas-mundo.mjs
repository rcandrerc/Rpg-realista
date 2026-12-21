// As mini vilas do mundo grande (história v2, Entrega 3; esboço aprovado pelo André 2026-11-11): casas em volta do
// totem, sólidas (parede que se escala, telhado de andar em cima), gente e estações fora das casas, árvore nenhuma
// dentro. Uso: node ferramentas/testes/vilas-mundo.mjs
import { Simulacao, MAPA_CLAREIRA, VILAS_MUNDO, TOTENS, ESTACOES_PUBLICAS, Terreno, motivoTerreno } from '../../shared/index.js';
import { MODELOS_VILA, distRuas, distRet, CALCADA } from '../../shared/vilas.js';
import { ESTRADAS_MUNDO } from '../../shared/mundo.js';
import { npcApareceu } from '../../shared/historia.js';
import { VILAS_TERRENO, HISTORIA } from '../../shared/dados.js';
import { alturaMundo } from '../../shared/mundo.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import { readFileSync } from 'node:fs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = gradeDoMundo(), T = new Terreno(MAPA_CLAREIRA), s = new Simulacao(MAPA_CLAREIRA);
const dentro = (c, x, z, f = 0) => { const M = MODELOS_VILA[c.m], dx = x - c.x, dz = z - c.z, cs = Math.cos(c.ry), sn = Math.sin(c.ry);
  const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; return Math.abs(lx) < M.w / 2 + f && Math.abs(lz) < M.d / 2 + f; };
// André 2026-12-21 ("acabe com as cidades do jogo todas"): saíram Rio Claro, Pouso da Serra, Porto de Vael, Vila da Maré,
// Aurora, Vila do Véu e Último Pouso; fica o Juncal (onde a Geada começa). Os blocos do Rio Claro e de Aurora lá embaixo
// só rodam se a cidade existir
ok(VILAS_MUNDO.length === 1 && VILAS_MUNDO[0].id === 'juncal', `só o Juncal (${VILAS_MUNDO.map((V) => V.id).join(', ')})`);
for (const V of VILAS_MUNDO) {
  const T0 = TOTENS.lista.find((t) => t.id === V.totem);
  ok(T0 && T0.x === V.x && T0.z === V.z, `${V.id}: o totem no meio da praça`);
  ok(V.casas.length === (V.itens || []).length + (V.cidade?.pecas.length || 0), `${V.id}: todas as ${V.itens?.length || 0} casas couberam${V.cidade ? ` (e as ${V.cidade.pecas.length} peças da cidade)` : ''}`);
  ok(!V.banca === !V.banca && (!V.banca || V.banca.x != null), `${V.id}: banca no lugar`);
  // casa sólida: no meio dela o chão é o telhado (dá para andar em cima), e o alicerce cobre o desnível
  for (const c of V.casas) {
    const M = MODELOS_VILA[c.m];
    if (M.aberta) { ok(Math.abs(T.altura(c.x, c.z, c.y + 0.5) - (c.y + 0.03)) < 0.1, `${V.id}: piso da ferraria`); continue; }
    if (M.w == null || M.portao || M.entra) continue; // fonte e portão de Aurora e a Casa do Comércio grande: conferidos lá embaixo
    const h = T.altura(c.x, c.z, 50);
    ok(Math.abs(h - (c.y + M.alto + M.sobe)) < 0.05, `${V.id} ${c.m}: cumeeira sólida (${h.toFixed(2)})`);
    const baixo = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => alturaMundo(G, c.x + a * M.w / 2 * Math.cos(c.ry) + b * M.d / 2 * Math.sin(c.ry), c.z - a * M.w / 2 * Math.sin(c.ry) + b * M.d / 2 * Math.cos(c.ry))));
    ok(c.y - baixo <= 2.4, `${V.id} ${c.m}: alicerce chega no chão (${(c.y - baixo).toFixed(2)} m)`);
    ok(MAPA_CLAREIRA.mata.every((a) => !dentro(c, a.x, a.z, 0.8)), `${V.id} ${c.m}: nenhuma árvore dentro`);
  }
  // gente e estações fora das casas, perto da praça
  for (const n of MAPA_CLAREIRA.npcs.filter((o) => o.vila === V.id)) {
    const naCidade = V.cidade && V.casas.some((c) => c.n && Math.hypot(n.x - c.x, n.z - c.z) < 12);
    ok(V.casas.every((c) => MODELOS_VILA[c.m].aberta || MODELOS_VILA[c.m].entra || MODELOS_VILA[c.m].w == null || !dentro(c, n.x, n.z, 0.3)) && (Math.hypot(n.x - V.x, n.z - V.z) < V.raio + 3 || naCidade), `${V.id}: ${n.nome} fora das casas e na vila`);
    // dentro da Casa do Comércio grande o chão é o piso de tábua (em Aurora o alicerce sobe até 1,4 m do lado do mar)
    const casa = V.casas.find((c) => MODELOS_VILA[c.m].entra && dentro(c, n.x, n.z, 0));
    if (casa) ok(Math.abs(T.altura(n.x, n.z, casa.y + 1) - (casa.y + 0.03)) < 0.1, `${V.id}: ${n.nome} no piso da Casa do Comércio`);
    else ok(Math.abs(T.altura(n.x, n.z, 50) - alturaMundo(G, n.x, n.z)) < 0.6, `${V.id}: ${n.nome} no chão (não em cima de nada)`);
  }
  for (const E of ESTACOES_PUBLICAS.filter((e) => e.vila === V.id)) ok(V.casas.every((c) => MODELOS_VILA[c.m].aberta || !dentro(c, E.x, E.z, 0.5)), `${V.id}: ${E.nome} fora das casas`);
}
// cada vila nova tem chefe, ferreiro (bigorna e forninho públicos) e loja
for (const id of VILAS_MUNDO.filter((V) => !V.semCasas).map((V) => V.id)) {
  const N = MAPA_CLAREIRA.npcs.filter((o) => o.vila === id);
  ok(N.some((n) => n.funcao === 'loja') && N.some((n) => (n.acoes || []).includes('consertar')) && ESTACOES_PUBLICAS.some((e) => e.id === 'pub_bigorna_' + id), `${id}: loja, ferreiro e bigorna`);
}
ok(!MAPA_CLAREIRA.npcs.find((n) => n.id === 'alquimista').vila, 'a Mirela fica na Clareira (o Rio Claro saiu)');
// monstro não atravessa casa da vila
const C = VILAS_MUNDO[0].casas.find((c) => !MODELOS_VILA[c.m].aberta && !MODELOS_VILA[c.m].entra);
const bicho = { tipo: 'lobo', x: C.x, z: C.z, y: 0 };
s.colidir(bicho);
ok(!dentro(C, bicho.x, bicho.z, 0.2), 'monstro é empurrado para fora da casa');

// Vila do Rio Claro, o centro comercial (André 2026-11-16): a Casa do Comércio grande se entra a pé, o Otávio fica atrás
// do balcão e a Iara e a Mirela nos corredores; Rua do Mercado com sobrados, bancas e vendedores; nada de antes sumiu
if (VILAS_MUNDO.some((v) => v.id === 'rio_claro')) {
  const V = VILAS_MUNDO.find((v) => v.id === 'rio_claro'), K = V.casas.find((c) => c.m === 'comercio_grande');
  const em = (lx, lz) => [K.x + lx * Math.cos(K.ry) + lz * Math.sin(K.ry), K.z - lx * Math.sin(K.ry) + lz * Math.cos(K.ry)];
  ok(K && K.n === 'comercio', 'Rio Claro: a Casa do Comércio grande está na vila');
  for (const m of ['forja', 'casa_4x6', 'casa_4x4', 'casa_6x6']) ok(V.casas.some((c) => c.m === m), `Rio Claro: ${m} continua`);
  ok(V.casas.filter((c) => c.m === 'casa_4x4').length === 2, 'Rio Claro: as duas casas 4 x 4 continuam');
  ok(V.casas.filter((c) => c.m.startsWith('sobrado_')).length === 8, 'Rio Claro: 8 sobrados na Rua do Mercado');
  ok(V.enfeites.filter((e) => e.m.startsWith('banca_')).length === 5 && V.enfeites.filter((e) => e.m === 'carroca_carga').length === 4, 'Rio Claro: 5 bancas e 4 carroças com cavalo');
  for (const m of ['barris', 'caixotes', 'carroca', 'mesa', 'banco']) ok(V.enfeites.some((e) => e.m === m), `Rio Claro: o enfeite ${m} continua`);
  ok(V.enfeites.filter((e) => e.m === 'estandarte').length === 2, 'Rio Claro: os dois estandartes continuam');
  ok(V.banca && Math.hypot(V.banca.x - V.x, V.banca.z - V.z) < 13, 'Rio Claro: a banca da Dália na praça');
  // entra a pé: da praça, pela porta, até o balcão, o chão sobe no máximo um degrau
  // (2026-12-08: pelos dois arcos, x = -1 e +1; no meio, x = 0, agora tem o pilar entre os arcos)
  let passou = true;
  for (const ax of [-1, 1]) {
    let y = T.altura(...em(ax, 13), 50);
    for (let lz = 12.5; lz >= -4.6; lz -= 0.25) { const h = T.altura(...em(ax, lz), y + 0.5); if (h - y > 0.45) passou = false; y = h; }
  }
  { const h = T.altura(...em(0, 9.5), 50); ok(h > K.y + 2, 'Rio Claro: o pilar entre os dois arcos da porta é sólido'); }
  ok(passou, 'Rio Claro: dá para entrar andando na Casa do Comércio');
  ok(Math.abs(T.altura(...em(0, 0), K.y + 1) - (K.y + 0.03)) < 0.05, 'Rio Claro: dentro o chão é o piso de tábua');
  ok(T.altura(...em(-6, 10), K.y + 1) > K.y + 5, 'Rio Claro: a parede da frente é sólida');
  ok(T.altura(...em(0, -5.5), K.y + 1) > K.y + 1, 'Rio Claro: o balcão é sólido');
  ok(T.altura(...em(10, 8), 50) > K.y + 8.5, 'Rio Claro: as torres são sólidas');
  const N = (id) => MAPA_CLAREIRA.npcs.find((n) => n.id === id), lc = (n) => { const dx = n.x - K.x, dz = n.z - K.z; return [dx * Math.cos(K.ry) - dz * Math.sin(K.ry), dx * Math.sin(K.ry) + dz * Math.cos(K.ry)]; };
  const [ox, oz] = lc(N('v_otavio'));
  ok(Math.abs(ox) < 1 && oz < -6, 'Rio Claro: o Otávio está atrás do balcão');
  ok(Math.hypot(...em(0, -4.6).map((v, i) => v - [N('v_otavio').x, N('v_otavio').z][i])) < 4, 'Rio Claro: do lado de cá do balcão dá para falar com o Otávio');
  ok(lc(N('v_iara'))[0] < -4 && lc(N('alquimista'))[0] > 4, 'Rio Claro: a Iara e a Mirela nos corredores, uma de cada lado');
  ok(['v_rosalina', 'v_benedito', 'v_marisa', 'v_anibal', 'v_jurema'].every((id) => N(id)?.vila === 'rio_claro' && N(id).funcao === 'dica'), 'Rio Claro: os 5 vendedores da Rua do Mercado');
  ok(MAPA_CLAREIRA.mata.every((a) => distRet({ x: K.x, z: K.z, ry: K.ry, w: 26, d: 22 }, a.x, a.z) > 0 && distRuas(V.ruas, a.x, a.z) > 4 && Math.hypot(a.x - V.praca.x, a.z - V.praca.z) > V.praca.r + 1), 'Rio Claro: nenhuma árvore na casa, na praça ou na rua');
  ok(ESTRADAS_MUNDO.every((e) => e.curva.every(([x, z]) => distRet({ x: K.x, z: K.z, ry: K.ry, w: 24, d: 20 }, x, z) > 2.6)), 'Rio Claro: a Casa do Comércio fora da estrada');
}

// Aurora viva (André 2026-11-12, esboço aprovado): a cidade de pedra branca nos corredores entre os bairros
if (VILAS_MUNDO.some((v) => v.id === 'aurora')) {
  const V = VILAS_MUNDO.find((v) => v.id === 'aurora'), P = V.casas.filter((c) => c.n), peca = (n) => P.find((c) => c.n === n);
  ok(P.length === 21 && ['comercio', 'portao', 'fonte', 'padaria', 'velas', 'tecidos', 'cristais', 'comida', 'avo', 'kael', 'pousada', 'templo', 'paco', 'torre_no', 'torre_ne', 'torre_so', 'torre_se'].every(peca), 'Aurora viva: as 20 peças do esboço e a Casa do Comércio no lugar');
  const bairros = VILAS_TERRENO.filter((b) => b.bairro);
  for (const c of P) {
    const M = MODELOS_VILA[c.m], R = M.w == null ? null : { x: c.x, z: c.z, ry: c.ry, w: M.w, d: M.d }, dist = (x, z) => R ? distRet(R, x, z) : Math.max(0, Math.hypot(x - c.x, z - c.z) - M.r);
    ok(c.desnivel <= 2.3, `Aurora ${c.n}: alicerce cobre o desnível (${c.desnivel} m)`);
    // nada em cima dos bairros (terrenos dos jogadores): nem um canto dentro da área de nenhum
    const cs = R ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c.x + a * M.w / 2 * Math.cos(c.ry) + b * M.d / 2 * Math.sin(c.ry), c.z - a * M.w / 2 * Math.sin(c.ry) + b * M.d / 2 * Math.cos(c.ry)]) : [[c.x, c.z]];
    // (a Casa do Comércio fica no canto da rua do Bairro do Noroeste, pedido do André 2026-12-08: conferida lá embaixo)
    if (c.n !== 'comercio') ok(bairros.every((b) => cs.every(([x, z]) => Math.hypot(x - b.area.x, z - b.area.z) > b.area.rx + (R ? 1 : M.r + 1))), `Aurora ${c.n}: fora dos bairros dos terrenos`);
    if (!M.portao) ok(ESTRADAS_MUNDO.every((e) => e.curva.every(([x, z]) => dist(x, z) > 2.6)), `Aurora ${c.n}: fora da estrada`);
    ok(MAPA_CLAREIRA.mata.every((a) => dist(a.x, a.z) > 1), `Aurora ${c.n}: nenhuma árvore dentro`);
  }
  ok(MAPA_CLAREIRA.mata.every((a) => distRuas(V.ruas, a.x, a.z) > CALCADA.largura / 2 + 1 && Math.hypot(a.x - V.praca.x, a.z - V.praca.z) > V.praca.r + 1), 'Aurora: nenhuma árvore na praça nem nas ruas de pedra');
  // calçamento é chão de andar (servidor e app): a rua um tiquinho acima do chão, a praça um pouco mais
  ok(Math.abs(T.altura(V.praca.x + 3, V.praca.z - 4, 50) - (V.praca.y + CALCADA.sobePraca)) < 0.02, 'Aurora: a Praça das Luzes é chão de pedra');
  const r0 = V.ruas[3][10];
  ok(Math.abs(T.altura(r0[0], r0[1], 50) - (r0[2] + CALCADA.sobe)) < 0.02, 'Aurora: a rua do Paço é chão de pedra');
  const tor = peca('torre_ne');
  ok(Math.abs(T.altura(tor.x, tor.z, 50) - (tor.y + 9)) < 0.05, 'Aurora: a torre de cristal é sólida (topo a 9 m)');
  const po = peca('portao');
  ok(Math.abs(T.altura(po.x, po.z, 50) - alturaMundo(G, po.x, po.z)) < 0.1 && MAPA_CLAREIRA.obstaculos.filter((o) => Math.hypot(o.x - po.x, o.z - po.z) < 5 && o.r === 1.3).length === 2, 'Aurora: passa por baixo do Portão do Mar; os dois pilares bloqueiam');
  // a gente da cidade: só depois da Vesper (f3); a Elara muda para o Paço; o Kael mora na casa dele
  const N = MAPA_CLAREIRA.npcs.filter((n) => n.vila === 'aurora'), f3 = HISTORIA.findIndex((M) => M.id === 'f3');
  ok(N.filter((n) => n.depois === 'f3').length === 10, 'Aurora: 9 moradores e a Elara do Paço chegam depois da Vesper');
  ok(N.filter((n) => n.depois === 'f3' && n.funcao === 'loja').length === 3, 'Aurora: o mercado abre (3 lojas)');
  const ve = (n, p) => (!n.depois || npcApareceu(p, n.depois)) && (!n.ate || !npcApareceu(p, n.ate));
  const antes = { hist: { p: f3, ac: true, e: 0 } }, depois = { hist: { p: f3 + 1 } };
  const el = N.find((n) => n.id === 'v_elara'), elp = N.find((n) => n.id === 'v_elara_paco');
  ok(ve(el, antes) && !ve(elp, antes) && !ve(el, depois) && ve(elp, depois), 'Aurora: a Elara fica na praça até a Vesper e depois mora no Paço');
  ok(Math.hypot(elp.x - peca('paco').x, elp.z - peca('paco').z) < 10, 'Aurora: a Elara do Paço na porta do Paço');
  const k = N.find((n) => n.id === 'v_kael');
  ok(Math.hypot(k.x - peca('kael').x, k.z - peca('kael').z) < 6, 'Aurora: o Kael na porta da casa dele');
  const e2 = HISTORIA.find((M) => M.id === 'e2').etapas[0].pos, avo = peca('avo');
  ok(Math.hypot(e2[0] - avo.x, e2[1] - avo.z) < 6, 'Aurora: a missão da casa da avó leva à casa dela');
}
// Casa do Comércio de Aurora (André 2026-12-08: "no mesmo esquema... outros NPCs... com mais capricho"): a mesma Casa do
// Rio Claro, ao lado do Portão do Mar; tudo no chão, porta virada para a estrada, nada atravessando
if (VILAS_MUNDO.some((v) => v.id === 'aurora')) {
  const V = VILAS_MUNDO.find((v) => v.id === 'aurora'), K = V.casas.find((c) => c.n === 'comercio');
  const em = (lx, lz) => [K.x + lx * Math.cos(K.ry) + lz * Math.sin(K.ry), K.z - lx * Math.sin(K.ry) + lz * Math.cos(K.ry)];
  ok(K && K.m === 'comercio_grande', 'Aurora: a Casa do Comércio grande está na cidade');
  // a porta olha para a estrada do cais e a rua de pedra chega nela
  const [px, pz] = em(0, 13);
  ok(ESTRADAS_MUNDO.find((e) => e.id === 'e_aurora').curva.some(([x, z]) => Math.hypot(x - px, z - pz) < 4.5), 'Aurora: a porta da Casa do Comércio dá para a estrada');
  ok(distRuas(V.ruas, ...em(0, 10.8)) < 1, 'Aurora: a rua de pedra vai até a porta');
  // entra a pé: da estrada, pela porta, até o balcão, o chão sobe no máximo um degrau
  // (pelos dois arcos, x = -1 e +1: no meio fica o pilar entre eles, #1355)
  let passou = true;
  for (const ax of [-1, 1]) {
    let y = T.altura(...em(ax, 16), 50);
    for (let lz = 15.5; lz >= -4.6; lz -= 0.25) { const h = T.altura(...em(ax, lz), y + 0.5); if (h - y > 0.45) passou = false; y = h; }
  }
  ok(passou, 'Aurora: dá para entrar andando na Casa do Comércio');
  ok(Math.abs(T.altura(...em(0, 0), K.y + 1) - (K.y + 0.03)) < 0.05, 'Aurora: dentro o chão é o piso de tábua');
  ok(Math.abs(alturaMundo(G, ...em(0, 11)) - K.y) < 0.15, 'Aurora: a soleira no nível da rua (sem degrau nem buraco na porta)');
  ok(T.altura(...em(-6, 10), K.y + 1) > K.y + 5 && T.altura(...em(0, -10), K.y + 1) > K.y + 5, 'Aurora: as paredes são sólidas');
  ok(T.altura(...em(0, -5.5), K.y + 1) > K.y + 1, 'Aurora: o balcão é sólido');
  ok(T.altura(...em(10, 8), 50) > K.y + 8.5 && T.altura(...em(-10, 8), 50) > K.y + 8.5, 'Aurora: as torres são sólidas');
  // o alicerce chega no chão em toda a volta (nada flutuando)
  let baixo = Infinity; for (let a = -12; a <= 12; a += 1) for (let b = -10; b <= 10; b += 1) baixo = Math.min(baixo, alturaMundo(G, ...em(a, b)));
  ok(K.y - baixo < 2.3, `Aurora: o alicerce da Casa do Comércio chega no chão (${(K.y - baixo).toFixed(2)} m)`);
  // a gente nova nos mesmos lugares e com as mesmas funções da do Rio Claro
  const N = (id) => MAPA_CLAREIRA.npcs.find((n) => n.id === id), lc = (n) => { const dx = n.x - K.x, dz = n.z - K.z; return [dx * Math.cos(K.ry) - dz * Math.sin(K.ry), dx * Math.sin(K.ry) + dz * Math.cos(K.ry)]; };
  const par = [['v_aurelio', 'v_otavio', 'leilao'], ['v_caetano', 'v_iara', 'resetar'], ['v_selene', 'alquimista', 'alquimia'], ['v_valquiria', 'v_brenda', 'guilda'], ['v_mural_guilda_aurora', 'v_mural_guilda', 'mural']];
  for (const [a, b, f] of par) {
    const n = N(a), o = N(b), R = VILAS_MUNDO.find((v) => v.id === 'rio_claro').casas.find((c) => c.n === 'comercio');
    const lo = [(o.x - R.x) * Math.cos(R.ry) - (o.z - R.z) * Math.sin(R.ry), (o.x - R.x) * Math.sin(R.ry) + (o.z - R.z) * Math.cos(R.ry)];
    ok(n?.vila === 'aurora' && n.funcao === f && !n.depois && Math.hypot(lc(n)[0] - lo[0], lc(n)[1] - lo[1]) < 0.05 && (f === 'mural' || n.nome !== o.nome), `Aurora: ${n?.nome} no lugar de ${o.nome.split(',')[0]} (${f})`);
    ok(Math.abs(((n.ry - K.ry) - (o.ry - R.ry) + 9 * Math.PI) % (2 * Math.PI) - Math.PI) < 0.01, `Aurora: ${n.nome.split(',')[0]} virado para o mesmo lado que no Rio Claro`);
  }
  ok(Math.hypot(...em(0, -4.6).map((v, i) => v - [N('v_aurelio').x, N('v_aurelio').z][i])) < 4, 'Aurora: do lado de cá do balcão dá para falar com o Aurélio');
  // as funções valem perto deles (o servidor decide pela função, e a síntese pela alquimista mais perto)
  ok(s.pertoDoLeiloeiro({ x: em(0, -4.6)[0], z: em(0, -4.6)[1] }), 'Aurora: o leilão abre na frente do balcão do Aurélio');
  ok(s.pertoDaGuilda({ x: N('v_valquiria').x + 1, z: N('v_valquiria').z }), 'Aurora: a Guilda abre perto da Valquíria');
  ok(MAPA_CLAREIRA.mata.every((a) => distRet({ x: K.x, z: K.z, ry: K.ry, w: 26, d: 22 }, a.x, a.z) > 0 && distRuas(V.ruas, a.x, a.z) > CALCADA.largura / 2 + 1), 'Aurora: nenhuma árvore na Casa do Comércio nem na rua dela');
  // André 2026-12-08 ("ficou fora da cidade... logo entrando na cidade, à direita tem uma área gigante vazia. Transfere pra
  // lá"): entrando pelo Portão do Mar, à direita da estrada, no canto da rua do Bairro do Noroeste; o bairro guarda a Casa
  // como praça (terreno nenhum em cima dela) e o resto dele continua para os terrenos
  const po = V.casas.find((c) => c.n === 'portao'), no = VILAS_TERRENO.find((b) => b.id === 'aurora_no');
  ok(Math.hypot(K.x - no.area.x, K.z - no.area.z) < no.area.rx + 6 && K.z > po.z && K.x < po.x, 'Aurora: a Casa do Comércio logo depois do Portão do Mar, à direita de quem entra');
  ok([[0, 0], [-10, -8], [10, -8], [-10, 8], [10, 8], [0, 10.5]].every(([a, c]) => { const [x, z] = em(a, c); return !!motivoTerreno({ x0: x - 2, z0: z - 2, x1: x + 2, z1: z + 2 }, []); }), 'Aurora: o Bairro do Noroeste não deixa terreno em cima da Casa do Comércio');
  // as faixas que tiram o lote da Casa não são rua (2026-12-08: viravam estrada do "Ir" atravessando a parede e o herói
  // parava a 7 m do Aurélio); o rota.gd e o mapa pulam o bloqueio
  { const no = VILAS_TERRENO.find((V) => V.id === 'aurora_no'), ruas = no.estradas.filter((e) => !e.bloqueio);
    ok(no.estradas.some((e) => e.bloqueio) && ruas.every((e) => e.pontos.every(([x, z]) => distRet({ x: K.x, z: K.z, ry: K.ry, w: 24, d: 20 }, x, z) > 1)), 'Aurora: nenhuma rua do bairro passa por dentro da Casa do Comércio');
    const gd = readFileSync(new URL('../../godot-prototipo/rota.gd', import.meta.url), 'utf8'), mj = readFileSync(new URL('../../client/exportar-godot/mundo.mjs', import.meta.url), 'utf8');
    ok(/if e\.get\("bloqueio", false\)/.test(gd) && mj.includes('e.bloqueio ? { bloqueio: true }'), 'Aurora: o "Ir" (rota.gd) não anda pelas faixas de bloqueio'); }
  ok(VILAS_TERRENO.filter((b) => b.bairro && b !== no).every((b) => [[-12, -10], [12, -10], [12, 10], [-12, 10]].every(([a, c]) => Math.hypot(em(a, c)[0] - b.area.x, em(a, c)[1] - b.area.z) > b.area.rx + 2)), 'Aurora: a Casa do Comércio longe dos outros bairros');
  const bc = V.banca, rua = ESTRADAS_MUNDO.find((e) => e.id === 'e_aurora').curva.reduce((m, p) => Math.hypot(p[0] - bc.x, p[1] - bc.z) < Math.hypot(m[0] - bc.x, m[1] - bc.z) ? p : m);
  ok(Math.cos(Math.atan2(rua[0] - bc.x, rua[1] - bc.z) - bc.ry) > 0.9, 'Aurora: a banca da Lume de frente para a estrada (não para o mato)');
  const lamp = V.enfeites.filter((e) => e.m === 'lampiao' && Math.hypot(e.x - em(0, 11.5)[0], e.z - em(0, 11.5)[1]) < 4);
  ok(lamp.length === 2 && lamp.every((e) => Math.abs(e.y - alturaMundo(G, e.x, e.z)) < 0.1), 'Aurora: os dois lampiões da entrada no chão');
}
