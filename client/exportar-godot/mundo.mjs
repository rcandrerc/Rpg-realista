// Ferramenta: grava em godot-prototipo/dados/mundo.json os sólidos do mapa (pedras com a grade de alturas, casas,
// esteios, poço...) e as regras de escalada, para o Godot andar, colidir e escalar igual ao servidor (shared/terreno.js).
// Uso: node client/exportar-godot/mundo.mjs
import fs from 'node:fs';
import { MATA_DO_MAPA, Simulacao, MAPA_CLAREIRA, ESCALADA, SUBIDA, PARADO_PAREDE, DURACAO, HEROI, MOVIMENTO, A, HABS, PASSIVAS, ATRIBUTOS, PONTOS_POR_NIVEL, NIVEL_MAX, SKILL_MAX, BOTOES_PADRAO, N_BOTOES, XP_INIMIGO, ANDAR_ATIRANDO, NIVEL_SEM_TOMO, ITENS, RARIDADES, LUGARES, MOCHILA, MOCHILA_PAGINAS, PAGINA_PRECO, CONJUNTO, CONJUNTO_CRITICO, DANO_ARMA, VENDA_EQUIP, VENDA_TOMO, ROMANO, LOJA, LOJA_DISTANCIA, LOJA_MAX, TROCA, ESTAMINA, VIGOR, PROFISSOES, RANKS, PROF_MAX, MERCADOR, COLETA, COLETA_DISTANCIA, RECEITAS, OFICINA, OFICINA_DISTANCIA, RARIDADE_CRIAR, CRIADOR, NOME, RESET_BUILD, MISSOES, TIPOS_INIMIGO, TREINO, NIVEL_INIMIGO, statusInimigo, VILA_LOTES, VILAS_TERRENO, LOTE, CONSTRUCOES, PLANTAS, VOLTA_VILA, TOTENS, HORTA, REGEN, FERRAMENTAS_FAZENDA, CASA, BAU, ORGANIZAR, FORNALHA, FOGAO, CRIAR_OBRA, MORTE, REFORCO, CATALISADOR, PESCA, PACKS, PACK_REGRAS, VEICULOS, DESTRAVAR, PALETE, AMIGOS, TIME, DIA, CAMA, POCAO_RECARGA, ARVORES_PLANTIO, PLANTIO, CLA } from '@rpg/shared';
import { GRADES } from '../../shared/rochas.js';
import { historiaParaApp } from '../../shared/historia.js';
import { LAGOS, AGUA, BEIRA, GRADE_MONTANHA, INGREME, beiraDosLagos, gradeDoMundo, relevo } from '../../shared/relevo.js';
import { ARVORES_ENFEITE } from '../../shared/arvores-enfeite.js';
import { CAVERNA, TUNEL } from '../../shared/caverna.js';
import { DUNGEONS_GRADE, dungeonParaApp } from '../../shared/dungeon.js';
import { CIDADE, FAZENDAS_PLANTIO, PLANADOR } from '../../shared/dados.js';
import { MODELOS_VILA as MODELOS_VILA_CID } from '../../shared/vilas.js';
import { distEstrada } from '../../shared/terrapleno.js';
import { CORRIDA, DROPS, DUNGEONS, TUNEIS_MUNDO, VILAS_MUNDO, cargoNpc, iconeNpc, TITULOS, tituloAtivo, RACAS, MESA_PASSES, SELO_JANELA, LORE, ATRACA, CAIS_PENTE, dentesDoCais } from '../../shared/dados.js';
import { CALCADA } from '../../shared/vilas.js';
import { packRegrasApp } from './pack-regras.mjs';
import zlib from 'node:zlib';
import { gerarLonge, copasDeFora, LONGE } from './longe.mjs';
import { motivoBase, territorioDe } from '../../shared/base.js';
// onde dá para fundar a base do clã (André 2026-11-22: "qd clicar criar base abre o mapa áreas q da pra por ficam meio
// verdinha"): cada ponto de 8 em 8 m que passa em todas as regras de shared/base.js motivoBase, menos a distância das
// bases que já existem (o app tira na hora) e a névoa (o app tira). ok = [x, z, t, ...], t: 0 Chama, 1 Geada, 2 livre.
// Mudou uma regra em CLA.base: rode este arquivo de novo (o servidor confere de verdade ao fundar).
function lugaresDeBase() {
  const passo = 8, ok = [], T = { chama: 0, geada: 1, livre: 2 };
  for (let x = -560; x <= 960; x += passo) for (let z = -520; z <= 1520; z += passo) {
    const t = territorioDe(x, z); if (!t) continue;
    if (!motivoBase(x, z, null, [])) ok.push(x, z, T[t]);
  }
  return { passo, ok };
}
import { gerarMascaraMundo } from './mascara_mundo.mjs';
import { gerarMapaMundo } from './mapa_mundo_png.mjs';
import { RAIZ } from '@rpg/shared';
import { montarMundo, MUNDO, TERRAS, LUGARES_MUNDO, ESTRADAS_MUNDO, RIOS_MUNDO, PONTES_MUNDO, CAVERNAS_MUNDO } from '../../shared/mundo.js';

const sim = new Simulacao(MAPA_CLAREIRA), T = sim.terreno;
// árvores de enfeite: a altura do chão sai do relevo do mundo; o mapa mundi e o minimapa desenham 1 em cada 8
const ENFEITE = [], ENFEITE_MAPA = [];
ARVORES_ENFEITE.split(';').forEach((t, j) => {
  const [x, z, sc, ry, v] = t.split(',').map(Number), y = relevo(x, z);
  const r1 = (n) => Math.round(n * 10) / 10;
  ENFEITE.push(r1(x), r1(z), sc, r1(ry), v, r1(y));
  if (j % 8 === 0) ENFEITE_MAPA.push({ x: Math.round(x), z: Math.round(z) });
});
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const nomesGrade = Object.keys(GRADES);
const solidos = T.solidos.map((r) => r.casa
  ? { casa: true, x: r4(r.x), z: r4(r.z), cos: r4(r.cos), sen: r4(r.sen), hw: r4(r.hw), hd: r4(r.hd), sobe: r4(r.sobe), y1: r4(r.y1), base: r4(r.base), R: r4(r.R), ...(r.incl ? { incl: +r.incl.toFixed(5) } : {}) }
  : { casa: false, x: r.x, z: r.z, cos: r4(r.cos), sen: r4(r.sen), s: r.s, y0: r.y0, R: r4(r.R), base: 0, grade: nomesGrade.indexOf(r.modelo) });
const grades = nomesGrade.map((k) => { const g = GRADES[k]; return { x0: g.x0, z0: g.z0, passo: g.passo, nx: g.nx, nz: g.nz, h: Array.from(g.h) }; });
// nomes das animações: Godot -> servidor/site (o que vai no 'pos' e chega em anim/acao); o contrário é montado no Godot
const anims = {
  parada: 'Idle', andar: 'Walk', corrida: 'Run', espada_parada: A.swordIdle, queda: 'queda', pulo: 'pulo', mortal: 'mortal', pouso: 'pouso',
  combo1: 'combo1', combo2: 'combo2', combo3: 'combo3', combo4: 'combo4', magia1: 'magia1', magia2: 'magia2', magia3: 'magia3',
  investida: 'investida', giro: A.giro, salto: A.jump, relampago: A.raio, bola: A.bolt, raio: A.ceu, explosao: A.ground, meteoros: A.rain,
  magia_d: 'magiaD', magia_e: 'magiaE', bola_forte: A.bolaForte, nova_gelo: A.novaGelo, meteoro_ceu: A.meteoroCeu,
  cura: A.heal, cruzado: A.cruzado, descendente: A.descendente, onda: A.onda, vortice: A.vortice, bloqueio: A.block, rolar: A.roll, apanhar: A.hit, morrer: A.death, golpe1: A.slash, golpe2: A.slash2,
  ...Object.fromEntries(Object.entries(ESCALADA).map(([k, e]) => ['esc_' + k, e.anim])),
  ...Object.fromEntries(Object.entries(PARADO_PAREDE).map(([k, n]) => ['parede_' + k, n])),
};
// caminho do quadril das animações RAIZ (freada, meia-volta): o Godot anda e vira o herói por ele.
// x/z em alturas de quadril (o Godot multiplica pela altura do quadril do herói), giro em radianos, a 30 quadros por segundo.
const cru = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/assets/personagens/anims.json.gz', import.meta.url))));
const raiz = {};
for (const nome of RAIZ) {
  const a = cru[nome]; if (!a) continue;
  const tp = a.t.find(([n]) => /Hips\.position$/.test(n)), tq = a.t.find(([n]) => /Hips\.quaternion$/.test(n));
  const amostra = (tr, t, k) => { // interpolação linear na trilha [nome, tempos, valores] (k valores por chave)
    const [, ts, vs] = tr; let i = 0; while (i < ts.length - 2 && ts[i + 1] < t) i++;
    const u = ts.length < 2 ? 0 : Math.min(1, Math.max(0, (t - ts[i]) / (ts[i + 1] - ts[i] || 1)));
    return Array.from({ length: k }, (_, j) => vs[i * k + j] * (1 - u) + (vs[Math.min(ts.length - 1, i + 1) * k + j] ?? vs[i * k + j]) * u);
  };
  const h = cru._rest.alturaQuadril, n = Math.round(a.d * 30) + 1, x = [], z = [], giro = [];
  const p0 = amostra(tp, 0, 3);
  let g0 = null, gAnt = 0, volta = 0;
  for (let k = 0; k < n; k++) {
    const t = Math.min(a.d, k / 30), p = amostra(tp, t, 3), q = amostra(tq, t, 4);
    x.push(r4((p[0] - p0[0]) / h)); z.push(r4((p[2] - p0[2]) / h));
    let g = 2 * Math.atan2(q[1], q[3]); if (g0 == null) g0 = g;
    g -= g0; while (g - gAnt > Math.PI) g -= 2 * Math.PI; while (g - gAnt < -Math.PI) g += 2 * Math.PI; gAnt = g;
    giro.push(r4(g));
  }
  raiz[nome] = { d: a.d, x, z, giro };
}
const mundo = {
  anims,
  raiz,
  raio: MAPA_CLAREIRA.raio, nascimento: MAPA_CLAREIRA.nascimento,
  // mapa andável (shared/mapa.js): vila, passagem da estradinha e a clareira de fora; máscara do chão que cobre tudo
  areas: MAPA_CLAREIRA.areas, corredores: MAPA_CLAREIRA.corredores, mascara: MAPA_CLAREIRA.mascara,
  // campo de caça (regra do Quimera) e zona de mineração; o v de cada vaga é o mesmo do servidor
  // status: vida e dano de cada bicho no nível do campo (o mesmo que o servidor calcula em statusInimigo)
  caca: (MAPA_CLAREIRA.caca || []).map((c, i, L) => ({ ...c, v0: MAPA_CLAREIRA.inimigos.length + L.slice(0, i).reduce((s, o) => s + o.tipos.length, 0),
    status: Object.fromEntries([...new Set(c.tipos)].map((t) => [t, statusInimigo(t, c.nivel)])) })),
  // árvores da mata (enfeite sólido: o Godot desenha em MultiMesh e colide por uma grade) e a estrada principal (minimapa)
  mata: MAPA_CLAREIRA.mata || [], estrada: MAPA_CLAREIRA.estrada || [], minimapa: MAPA_CLAREIRA.minimapa,
  // as arvorezinhas de enfeite do mapa mundi e do minimapa (André 2026-12-19: a mata nativa saiu do mundo, o desenho fica)
  mataMapa: [...MATA_DO_MAPA, ...ENFEITE_MAPA],
  // árvores de enfeite fixas (André 2026-12-23/24; shared/arvores-enfeite.js): ninguém corta, o servidor não simula.
  // Lista corrida [x, z, escala, giro, modelo, y, ...] (6 números por árvore): main.gd monta só perto do herói, andar.gd bate
  enfeite: ENFEITE,
  // ruínas, rochedos, troncos caídos e mato da mata (godot-prototipo/cenario.gd desenha; os sólidos entram na grade da mata)
  cenario: MAPA_CLAREIRA.cenario || { marcos: [], pecas: [], enfeites: [], solidos: [] },
  // todos os caminhos de terra (vila, saída do leste, estrada principal e as trilhas das clareiras): o "Ir para" do mapa
  // anda só por eles (godot-prototipo/rota.gd)
  caminhos: (MAPA_CLAREIRA.vila?.caminhos || []).map((c) => ({ largura: c.largura, pontos: c.pontos.map(([x, z]) => [r4(x), r4(z)]) })),
  mina: MAPA_CLAREIRA.mina || [], resetBuild: RESET_BUILD,
  // espantalhos de treino: o v vem depois das vagas dos campos de caça (igual ao servidor)
  treino: (MAPA_CLAREIRA.treino || []).map((t, k) => ({ ...t, nome: TIPOS_INIMIGO[t.tipo].nome, vida: TIPOS_INIMIGO[t.tipo].vida, volta: TREINO.volta,
    v: MAPA_CLAREIRA.inimigos.length + (MAPA_CLAREIRA.caca || []).reduce((s, c) => s + c.tipos.length, 0) + k })),
  // Dungeons de Aethra (2026-12-03, shared/corrida.js): os lugares v dos monstros das corridas, logo depois do espantalho (main.gd montar_vagas_dungeon)
  dungeon_vagas: { v: sim.vCorrida, n: CORRIDA.vagas },
  solidos, grades,
  // relevo (2026-11-05): lagos rasos e fundos e a grade de alturas da montanha (shared/relevo.js; terreno.gd repete a conta)
  longe: LONGE, copas_fora: copasDeFora(), // máscara do chão visto de longe (longe.mjs grava relevo/longe.png)
  lagos: LAGOS, agua: AGUA, beira: BEIRA, ingreme: INGREME, juncos: beiraDosLagos().filter((b) => b.tipo !== 'pedra'),
  montanha_grade: { x0: GRADE_MONTANHA.x0, z0: GRADE_MONTANHA.z0, passo: GRADE_MONTANHA.passo, n: GRADE_MONTANHA.n, h: Array.from(GRADE_MONTANHA.h, (v) => Math.round(v * 1000) / 1000) },
  // Caverna da Montanha (2026-11-06, shared/caverna.js): o túnel amostrado a cada metro (terreno.gd faz a mesma conta
  // do chão; caverna.gd desenha aos poucos quando o herói chega perto) e a dungeon (passe, salas e o v de cada monstro)
  caverna: { nome: CAVERNA.nome, porta: CAVERNA.porta, folga: CAVERNA.folga, salas: CAVERNA.salas,
    amostras: TUNEL.amostras.map((a) => ({ s: a.s, x: r4(a.x), z: r4(a.z), y: r4(a.y), l: r4(a.l), teto: r4(a.teto), dx: r4(a.dx), dz: r4(a.dz), incl: a.incl })) },
  // Parte 8 (2026-11-09): as cavernas do mundo grande, o mesmo túnel do servidor (terreno.gd chão e teto; caverna.gd
  // desenha cada uma, sem selo nem passe)
  cavernas_mundo: TUNEIS_MUNDO.map((C) => ({ id: C.id, nome: C.def.nome, folga: C.def.folga, salas: C.def.salas,
    amostras: C.amostras.map((a) => ({ s: a.s, x: r4(a.x), z: r4(a.z), y: r4(a.y), l: r4(a.l), teto: r4(a.teto), dx: r4(a.dx), dz: r4(a.dz), incl: a.incl })) })),
  dungeon: MAPA_CLAREIRA.dungeon ? { ...MAPA_CLAREIRA.dungeon, salas: sim.dungeon.salas.map((S) => ({ id: S.def.id, nome: S.def.nome, nivel: S.def.nivel,
    monstros: S.vagas.map((vg) => ({ ...vg.pt, v: vg.v, status: statusInimigo(vg.pt.tipo, S.def.nivel) })) })) } : null,
  casas: T.casas.map((_, i) => i), // índices em solidos que são casa (teto)
  obstaculos: sim.obstaculos.map((k) => ({ x: r4(k.x), z: r4(k.z), r: r4(k.r), ...(k.alto != null ? { alto: r4(k.alto) } : {}), ...(k.semTopo ? { semTopo: 1 } : {}), ...(k.veio ? { veio: k.veio } : {}), ...(k.gente ? { gente: 1 } : {}) })), // gente: NPC parado (não tapa a magia: visao_livre)
  casasInimigo: sim.casas.map((k) => ({ x: r4(k.x), z: r4(k.z), cos: r4(k.cos), sin: r4(k.sin), hw: r4(k.hw), hd: r4(k.hd) })),
  rochasInimigo: sim.obstaculosRocha.map((k) => ({ x: r4(k.x), z: r4(k.z), r: r4(k.r) })),
  escadas: sim.escadas.map((e) => ({ x: e.x, z: e.z, ry: e.ry, topo: e.topo, alt: r4(e.alt) })),
  escalada: Object.fromEntries(Object.entries(ESCALADA).map(([k, e]) => [k, { dur: r4(DURACAO[e.anim] / e.ts), traj: e.traj }])),
  subida: SUBIDA, parado: PARADO_PAREDE, alturaHeroi: HEROI.altura, movimento: MOVIMENTO, planador: PLANADOR,
  // NPCs da vila no mesmo lugar do servidor (a loja só vende perto da Rosa)
  npcs: (MAPA_CLAREIRA.npcs || []).map((n) => ({ id: n.id, nome: n.nome, cargo: cargoNpc(n), icone: iconeNpc(n), x: n.x, z: n.z, ry: n.ry, funcao: n.funcao, tinta: n.tinta, escala: n.escala, roupa: n.roupa, arma: n.arma, anciao: n.anciao, veste: n.veste, esconder: n.esconder, limpar_rosto: n.limpar_rosto, friso: n.friso, visual: n.visual, vila: n.vila, oficio: n.oficio, depois: n.depois, ate: n.ate, acoes: n.acoes || [], merch: n.merch, missao: n.missao ? MISSOES[n.missao]?.nome : undefined, falas: n.falas })),
  // onde se coleta (Parte 3): veios (v0...) com o giro do desenho e as árvores (a0...), com os mesmos ids do servidor
  coletaveis: [...sim.coletaveis.values()].map((c, i) => ({ ...c, r: r4(c.r), ry: c.ry ?? MAPA_CLAREIRA.veios[i]?.ry ?? 0 })),
  // Vila dos Lotes (construção e fazenda): os lotes com a placa e a área (godot-prototipo/construcao.gd)
  // Terras da Estrada (2026-11-04): a área (elipse de borda ondulada), a estrada central e a de chegada, para o app
  // conferir o terreno marcado antes de mandar (a mesma conta de motivoTerreno no servidor)
  lotes: MAPA_CLAREIRA.lotes || [], vilaLotes: { nome: VILA_LOTES.nome, x: VILA_LOTES.area.x, z: VILA_LOTES.area.z,
    area: VILA_LOTES.area, estradas: [{ largura: 2.4, pontos: VILA_LOTES.estrada }, ...VILA_LOTES.ruas] },
  estacoes: MAPA_CLAREIRA.estacoes || [], // estações públicas da vila (bigorna e forninho da ferraria, bancada da Rosa; 2026-11-11)
  // história v2, Entrega 3: as mini vilas do mundo grande (shared/vilas.js): casas, banca e enfeites que vilas_mundo.gd desenha
  // Aurora viva: a cidade de pedra branca (as peças vão junto com as casas; ruas e praça de calçada; acende: a missão
  // que acende as janelas, as torres e a Chama de Aethra). Rio Claro (2026-11-16): chão de tijolo (rio_chao) e rua mais larga
  claBase: { pegada: CLA.base.pegada, bauPerto: CLA.base.bauPerto, lote: CLA.base.lote, lugares: CLA.base.lugares, centroMax: CLA.base.niveis[CLA.base.niveis.length - 1].centro, distMin: CLA.base.distMin, raioMax: Math.max(...CIDADE.raio), raioSegura: CIDADE.raio[CIDADE.seguraAteEra], ...lugaresDeBase() }, // base do clã (shared/base.js): o app só precisa disto
  vilasMundo: VILAS_MUNDO.map((V) => ({ id: V.id, nome: V.nome, nivel: V.nivel, x: V.x, z: V.z, raio: V.raio, casas: V.casas, banca: V.banca, enfeites: V.enfeites,
    ...(V.cidade ? { cidade: { acende: V.cidade.acende, chao: V.cidade.chao || 'aurora_chao', ...(V.cidade.terra ? { terra: true } : {}), ...(V.cidade.pisado ? { pisado: V.cidade.pisado } : {}), praca: V.praca, ruas: V.ruas, largura: V.cidade.largura || CALCADA.largura, sobe: CALCADA.sobe, sobePraca: CALCADA.sobePraca } } : {}) })),
  // cais em T (André 2026-12-16, shared/dados.js CAIS_PENTE): a fileira dos frades (m da raiz) e o v do meio de cada dente
  // (na barra, o lado do mar não tem pilar onde o dente encosta)
  pente: ATRACA.pente ? { frades: CAIS_PENTE.frades, dentes: dentesDoCais(), dente_larg: CAIS_PENTE.dente.larg } : {},
  cais: MAPA_CLAREIRA.cais || [], // FASE 3, Parte 7b: cais de madeira dos portos (andar.gd anda por cima; mundo_terreno.gd desenha)
  // FASE 3, Parte 7b: todas as vilas de terreno (a primeira é a de cima), com as estradas que o terreno não pode pegar
  vilasTerreno: VILAS_TERRENO.map((V) => ({ id: V.id, nome: V.nome, x: V.area.x, z: V.area.z, area: V.area, max: V.max, mundo: !!V.mundo, bairro: !!V.bairro,
    estradas: V.estradas.map((e) => ({ largura: e.largura, pontos: e.pontos.map((p) => [r4(p[0]), r4(p[1])]), ...(e.bloqueio ? { bloqueio: true } : {}) })) })),
};
fs.writeFileSync(new URL('../../godot-prototipo/dados/mundo.json', import.meta.url), JSON.stringify(mundo));
// janela do selo (André 2026-12-14, SELO_JANELA): nível, texto e o que o baú pode dar, na ordem de bauCorrida
// (shared/corrida.js): ouro, peça Rara, poções, tomo, catalisadores e relíquias. ch = chance (sem ch = sempre vem)
function infoDoSelo(G) {
  const c = G.corrida, nv = c.nv || [c.nivel, c.nivel], bau = [];
  bau.push({ k: 'ouro', n: [Math.round(nv[1] * 25), Math.round(nv[1] * 40)] });
  bau.push({ k: SELO_JANELA.peca, r: 1 });
  bau.push({ k: 'pocao', n: CORRIDA.pocao });
  bau.push({ k: 'tomo', ch: CORRIDA.tomo });
  if (c.catEpico) bau.push({ k: CATALISADOR.arma[1], r: 2 });
  if (c.pedras) { // 1 pedra em degraus: a chance de cada uma (a Rara é o que sobra)
    const L = c.pedras.lendaria || 0, E = c.pedras.epica || 0, R = +(1 - L - E).toFixed(3);
    if (R > 0) bau.push({ k: CATALISADOR.arma[0], r: 1, ch: R });
    if (E) bau.push({ k: CATALISADOR.arma[1], r: 2, ch: E });
    if (L) bau.push({ k: CATALISADOR.arma[2], r: 3, ch: L });
  }
  if (c.mitico) bau.push({ k: CATALISADOR.arma[3], r: 4, ch: c.mitico });
  const REL = { epica: ['reliquia_epica', 2], lendaria: ['reliquia_lendaria', 3], mitica: ['reliquia_mitica', 4] };
  for (const [q, ch] of Object.entries(c.reliquias || {}).sort((a, b) => REL[b[0]][1] - REL[a[0]][1])) bau.push({ k: REL[q][0], r: REL[q][1], ch });
  return { nivel: c.nivel, nv, grupo: CORRIDA.grupoMax, desc: G.desc || '', bau };
}
// Dungeons de grade (André 2026-12-03, shared/dungeon.js): chão e teto em centímetros (Int16), gzip + base64.
// terreno.gd lê (no_dungeon) e dungeon.gd desenha.
{
  const gz = (a) => zlib.gzipSync(Buffer.from(a.buffer, a.byteOffset, a.byteLength), { level: 9 }).toString('base64');
  fs.writeFileSync(new URL('../../godot-prototipo/dados/dungeons.json', import.meta.url), JSON.stringify(DUNGEONS_GRADE.map((D) => {
    const o = dungeonParaApp(D);
    // fase 2: o túnel de cada uma, o s do selo e o passe (k e o material que o selo das grutas aceita no lugar)
    const G = DUNGEONS.find((g) => g.id === D.id);
    const sel = G ? { tunel: G.tunel === CAVERNA.id ? '' : G.tunel, porta: G.porta, passe: G.passe.k, usa: G.passe.usa, gaspar: !!G.passe.gaspar, chefe: G.corrida.ondas.find((o) => o.chefe)?.no ?? D.nos.length - 1 } : {}; // chefe: a sala do baú (shared/corrida.js bauDaCorrida)
    if (G && SELO_JANELA.ligada) sel.info = infoDoSelo(G);
    return { ...o, ...sel, chao: gz(o.chao), teto: gz(o.teto), bytes: o.chao.byteLength };
  })));
}
fs.writeFileSync(new URL('../../godot-prototipo/relevo/longe.png', import.meta.url), gerarLonge());
// FASE 3, Parte 2: a grade do mundo (2 continentes, mar central e ilha; shared/mundo.js). Altura em decímetros e a
// terra de cada ponto (0 = mar, 1 = Vael, 2 = ilha, 3 = Aurora) num texto de dígitos.
// 2026-11-17 (André, Cap. 10: "a entrada da caverna é muito alta"): a grade é a mesma que o servidor usa (a que
// shared/dados.js montou). Montar de novo aqui dava outro chão em volta das cavernas: na segunda vez as cavernas já
// estão em LUGARES_MUNDO e a montanha abaixava perto delas (pertoDeQuem), então no app a frente da boca ficava até 3,5 m
// abaixo do chão da caverna (e do chão do servidor).
{
  const G = gradeDoMundo();
  fs.writeFileSync(new URL('../../godot-prototipo/dados/mundo_grade.json', import.meta.url), JSON.stringify({ x0: G.x0, z0: G.z0, passo: G.passo, nx: G.nx, nz: G.nz,
    mar: MUNDO.mar, terras: TERRAS,
    // altura quase zero nunca vira 0 no arredondamento (André 2026-12-26: "falhas na textura, buracos invisíveis"): 0 quer
    // dizer "mapa de hoje, quem desenha é o chão plano", e a máscara B (que usa a altura exata) dizia que ali não era
    h: Array.from(G.h, (v) => Math.round(v * 10) || (v ? Math.sign(v) * 0.4 : 0)), terra: Array.from(G.terra).join(''), estrada: Array.from(G.estrada).join(''),
    // a distância até a estrada, o mar e o rio (chanfro 3-4, um caractere: 48 + valor; shared/terrapleno.js distEstrada)
    dEstrada: Array.from(distEstrada(G), (v) => String.fromCharCode(48 + v)).join(''),
    lugares: LUGARES_MUNDO, estradas: ESTRADAS_MUNDO.map((e) => ({ id: e.id, curva: e.curva, ...(e.larg ? { larg: e.larg } : {}) })),
    // Parte 4b: o leito dos rios (0-9) e cada rio com o nível da água ponto a ponto e a cachoeira
    rio: Array.from(G.rio).join(''), rios: RIOS_MUNDO.map((r) => ({ id: r.id, nome: r.nome, curva: r.curva, cachoeira: r.cachoeira })), pontes: PONTES_MUNDO }));
  console.log('mundo_grade.json:', G.nx, 'x', G.nz);
  const mk = gerarMascaraMundo(G, ESTRADAS_MUNDO, MAPA_CLAREIRA, CAVERNAS_MUNDO);
  fs.writeFileSync(new URL('../../godot-prototipo/relevo/mundo_mascara.png', import.meta.url), mk.png);
  console.log('mundo_mascara.png:', mk.w + 1, 'x', mk.h + 1);
  // o desenho de cima do mundo (minimapa e mapa completo), pronto: o app só carrega (godot-prototipo/mapa_mundo.gd)
  // todas as estradas no desenho: as do mundo, os caminhos da área inicial (trilha se for fina) e as ruas das vilas
  const outras = [
    ...(MAPA_CLAREIRA.vila?.caminhos || []).map((c, n) => ({ id: c.largura < 2 ? `t_cam${n}` : `cam${n}`, curva: c.pontos })),
    ...VILAS_TERRENO.flatMap((V) => (V.estradas || []).filter((e) => !e.bloqueio && e.pontos?.length >= 2)
      .map((e, n) => ({ id: (e.largura ?? 2.4) < 2 ? `t_${V.id}${n}` : `${V.id}${n}`, curva: e.pontos }))),
  ];
  // ponta de estrada do mundo a menos de 20 m de um caminho: o chão já leva a terra pintada até lá (mascara_mundo.mjs,
  // 2026-12-08); no desenho também, sem buraco entre os dois
  const pontosOutras = outras.flatMap((e) => e.curva);
  for (const E of ESTRADAS_MUNDO) for (const q of [E.pontos[0], E.pontos[E.pontos.length - 1]]) {
    let perto = null, d = 20;
    for (const p of pontosOutras) { const dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd < d) { d = dd; perto = p; } }
    if (perto && d > 1) outras.push({ id: `liga_${E.id}`, curva: [q, perto] });
  }
  const mm = gerarMapaMundo(G, MATA_DO_MAPA, [...ESTRADAS_MUNDO, ...outras], LUGARES_MUNDO);
  fs.writeFileSync(new URL('../../godot-prototipo/relevo/mapa_mundo.png', import.meta.url), mm.png);
  console.log('mapa_mundo.png:', mm.w, 'x', mm.h);
}
console.log('mundo.json:', solidos.length, 'sólidos,', mundo.obstaculos.length, 'obstáculos,', grades.length, 'grades');

// Skills do Quimera (shared/progresso.js) para o menu do personagem e o modo sem internet do Godot.
// A animação já vai com o nome do Godot; as cores vão em texto (#rrggbb).
const godot = Object.fromEntries(Object.entries(anims).map(([g, n]) => [n, g]));
const cor = (v) => (typeof v === 'number' ? '#' + v.toString(16).padStart(6, '0') : v);
const limpar = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'cor' ? cor(v) : k === 'anim' ? godot[v] || v : v)));
const habs = {
  habs: limpar(HABS), passivas: PASSIVAS, atributos: ATRIBUTOS, pontosPorNivel: PONTOS_POR_NIVEL, nivelMax: NIVEL_MAX,
  skillMax: SKILL_MAX, botoesPadrao: BOTOES_PADRAO, nBotoes: N_BOTOES, xpInimigo: XP_INIMIGO, andarAtirando: ANDAR_ATIRANDO,
  // mochila, equipamento e loja (shared/dados.js)
  nivelSemTomo: NIVEL_SEM_TOMO, itens: ITENS, raridades: RARIDADES.map((r) => ({ nome: r.nome, cor: cor(r.cor) })), lugares: LUGARES, mochila: MOCHILA, mochilaPaginas: MOCHILA_PAGINAS, paginaPreco: PAGINA_PRECO,
  conjunto: CONJUNTO, conjuntoCritico: CONJUNTO_CRITICO, danoArma: DANO_ARMA, vendaEquip: VENDA_EQUIP, vendaTomo: VENDA_TOMO, romano: ROMANO, loja: LOJA, lojaDistancia: LOJA_DISTANCIA, lojaMax: LOJA_MAX, troca: TROCA, amigos: AMIGOS, time: TIME,
  // criador de personagem: cores (número 0xRRGGBB, null = original), altura e formato do rosto; nome de 3 a 16 letras
  criador: CRIADOR, nome: NOME, lore: LORE, // roupa de Lore: peças, lugares e corpos (equipamento só de visual)
  // Chama x Geada (André 2026-11-18): a cor do nome e da capa de cada raça (online.gd)
  racas: RACAS,
  // estamina, vigor e profissões (Parte 3)
  estamina: ESTAMINA, regen: REGEN, vigor: VIGOR, dia: DIA, cama: CAMA, profissoes: PROFISSOES, ranks: RANKS, profMax: PROF_MAX, mercador: MERCADOR, coleta: COLETA, arvoresPlantio: ARVORES_PLANTIO, plantio: PLANTIO, // árvores plantadas (2026-11-16); as áreas vão junto (filtro do mapa e modo plantio)
  fazendas: FAZENDAS_PLANTIO, // o visual das fazendas de plantio (mato.gd, terreno_mundo.gdshader; André 2026-12-26)
  coletaDistancia: COLETA_DISTANCIA, receitas: RECEITAS, oficina: OFICINA, oficinaDistancia: OFICINA_DISTANCIA, raridadeCriar: RARIDADE_CRIAR,
  heroiCorrer: HEROI.correr,
  // nível dos monstros dos campos de caça (XP sobe com o nível do bicho e cai se o herói passou muito dele)
  nivelInimigo: NIVEL_INIMIGO,
  // recarga da poção de vida e da de mana (os dois botões de poção da HUD mostram a contagem)
  pocaoRecarga: POCAO_RECARGA,
  // voltar para a vila (botão da casinha no menu do topo): canalização, recarga e raio da vila
  voltaVila: VOLTA_VILA,
  // totens de teleporte (André 2026-11-10): lugares, taxa, canalização e área segura (godot-prototipo/totem.gd)
  totens: TOTENS,
  // Vila dos Lotes: preço e regras do lote, peças que se constroem, plantas da horta (construcao.gd)
  lote: LOTE, construcoes: CONSTRUCOES, plantas: PLANTAS, horta: HORTA,
  // cidade do clã (André 2026-12-17): os prédios da construção livre, a terra da cidade por Era (construcao.gd aba Cidade)
  cidade: { predios: Object.fromEntries(Object.entries(CIDADE.predios).map(([k, T]) => [k, { ...T, w: (MODELOS_VILA_CID[T.m]?.lw || MODELOS_VILA_CID[T.m]?.w || 2 * (MODELOS_VILA_CID[T.m]?.r || 1)) * (T.esc || 1), d: (MODELOS_VILA_CID[T.m]?.ld || MODELOS_VILA_CID[T.m]?.d || 2 * (MODELOS_VILA_CID[T.m]?.r || 1)) * (T.esc || 1) }])), raio: CIDADE.raio, chao: CIDADE.chao, inclina: CIDADE.inclina, itemDe: CIDADE.itemDe, mover: CIDADE.mover, dentro: CIDADE.dentro, sentar: CIDADE.sentar, governador: CIDADE.governador, fazenda: CIDADE.fazenda, estabulo: CIDADE.estabulo, mesaNaTaverna: !!CIDADE.mesaNaTaverna, farm: CIDADE.farm, eras: CIDADE.eras.map((E) => E?.nome || '') },
  // casa do Quimera (2026-11-04): grade da casa, ferramentas da fazenda (enxada, regador) e o baú
  ferramentas: FERRAMENTAS_FAZENDA, casa: CASA, bau: BAU, organizar: ORGANIZAR, fornalha: FORNALHA, fogao: FOGAO, criarObra: CRIAR_OBRA,
  // penalidade de morte e durabilidade do equipamento (André 2026-11-05)
  morte: MORTE,
  // reforço de equipamento (igual ao Quimera, André 2026-11-07)
  reforco: REFORCO,
  catalisador: CATALISADOR, // destruir peça e evoluir raridade (André 2026-11-07)
  // passes das dungeons na bancada (André 2026-12-14, MESA_PASSES): k do passe, material, dungeon e nível (menu.gd grupo "passes")
  mesaPasses: MESA_PASSES.ligada ? DUNGEONS.map((G) => ({ k: G.passe.k, usa: G.passe.usa, dg: G.nome, nivel: G.corrida?.nivel ?? 0 })) : [],
  // o que cada monstro solta de material (mapa, aba Recursos: "ir ao monstro mais perto que solta couro/carne", André 2026-11-23)
  dropsMat: Object.fromEntries(Object.entries(DROPS).map(([t, d]) => [t, Object.keys(d.mat || {})])),
  pesca: PESCA, // pescaria igual à do Quimera (André 2026-11-08): águas, peixes, tempos da boia e da briga
  packs: PACKS, packRegras: packRegrasApp(), veiculos: VEICULOS, destravar: DESTRAVAR, palete: PALETE, // FASE 1: packs e transportes do Quimera (transporte.gd)
  historia: historiaParaApp(), // progressão (André 2026-11-10): zonas da névoa e o nível que abre cada uma (nevoa.gd)
  // títulos com bônus (André 2026-11-12): a aba Títulos do menu e o título em cima da cabeça (titulos.gd)
  titulos: Object.fromEntries(Object.entries(TITULOS).filter(([id]) => tituloAtivo(id)).map(([id, t]) => [id, { nome: t.nome, r: t.r, como: t.como, txt: t.txt, b: t.b, cond: t.cond }])),
};
const faltam = Object.entries(habs.habs).flatMap(([k, h]) => [h.anim, ...(h.combo || []).map((c) => c.anim)].filter((a) => a && !anims[a]).map((a) => k + ':' + a));
if (faltam.length) console.log('ATENÇÃO, animação sem nome no Godot:', faltam.join(', '));
fs.writeFileSync(new URL('../../godot-prototipo/dados/habilidades.json', import.meta.url), JSON.stringify(habs, null, 1));
console.log('habilidades.json:', Object.keys(HABS).length, 'skills');
