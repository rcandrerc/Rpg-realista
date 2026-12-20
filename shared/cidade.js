// Cidade do clã (André 2026-12-17): a base do clã vira uma cidade com moradores que comem, se aquecem, trabalham e enchem
// o armazém. Parte 1: só o servidor (números em CIDADE, shared/dados.js). A Era é o nível do clã (B.nv); aqui ficam as
// necessidades, o crescimento, a produção, a especialização e o que falta para a próxima Era. Vale igual para a cidade
// do clã do jogador ('j' + conta) e do clã bot ('n' + id): nenhuma regra olha o tipo de dono.
// Pensado para as partes seguintes: o armazém (B.cidade.arm) é o estoque que os prédios públicos (ferreiro, loja,
// mercado) vão vender a quem passar, até ao inimigo, com o lucro para o dono.
import { CIDADE, CLA, CLAS_NPC, MAPA_CLAREIRA, ITENS, CONSTRUCOES, PACKS, CONTA_TESTE, naZonaInicial, taxaTotem, PLANTIO, PLANTAS, LOJA_DISTANCIA } from './dados.js';
import { liberado, motivoLibera } from './historia.js';
import { chaoDePlantar } from './plantio-mapa.js';
import { acharLugarBase, retangulosBase, retGovernador, retForjaCidade, territorioDe, nivelBase } from './base.js';
import { MODELOS_VILA, naPeca } from './vilas.js';
import { contar, tirar, guardar } from './progresso.js';
import { lugaresMesa } from './jantar.js';
import { alturaMontanha } from './relevo.js';
import { terraEm } from './mundo.js';
import { gradeDoMundo } from './relevo.js';

const HORA = 3600e3, DIA = 24 * HORA;
const PACKS_CIDADE = Object.fromEntries(Object.entries(PACKS).filter(([, P]) => P.cidade)); // as Cargas da cidade
const num = (v, min, max, d = 0) => (Number.isFinite(+v) ? Math.max(min, Math.min(max, +v)) : d);
const r2 = (v) => Math.round(v * 1000) / 1000;

// a Era (1 a 5) da cidade da base B
export const eraCidade = (B) => Math.max(1, Math.min(CIDADE.eras.length - 1, B?.nv | 0 || 1));
export const tetoCidade = (B) => CIDADE.eras[eraCidade(B)].teto;
// pontos de especialização que a Era dá (somados desde a 1)
export const pontosEra = (era) => CIDADE.especializacao.pontos.slice(0, era + 1).reduce((s, n) => s + n, 0);

// a zona da cidade: 'segura' (zona do começo), 'ilha' (Ilha do Meio e Aurora) ou 'pvp' (Vael fora da zona segura)
export function zonaCidade(x, z) {
  if (naZonaInicial(x, z)) return 'segura';
  const G = gradeDoMundo(), t = G ? terraEm(G, x, z) : null;
  return t && t.id !== 'vael' ? 'ilha' : 'pvp';
}

// o que fica salvo de uma cidade (carregarBases em shared/base.js chama isto; o resto se refaz)
// a Fazenda (CIDADE.fazenda): cul = o cultivo (sem o campo: o padrão), sb = as sementes que os fazendeiros já pegaram no Baú do
// Clã (a conta é em semente: a fração é a que está na terra), ss = parada por falta de semente
const fazendaLida = (o) => (o.t !== 'fazenda' ? {} : { ...(CIDADE.fazenda.cultivos.includes(o.cul) && o.cul !== CIDADE.fazenda.padrao ? { cul: o.cul } : {}),
  ...(+o.sb > 0 ? { sb: r2(num(o.sb, 0, 1e4)) } : {}), ...(o.ss ? { ss: 1 } : {}), ...(o.es ? { es: 1 } : {}) }); // es: o jogador escolheu o cultivo
// o grão que uma semente do cultivo k dá na fazenda da cidade: a média da colheita da horta (PLANTAS[k].y) vezes CIDADE.fazenda.colhe
export const graoPorSemente = (k) => { const y = PLANTAS[k]?.y || PLANTAS[CIDADE.fazenda.padrao].y; return ((y[0] + y[1]) / 2) * CIDADE.fazenda.colhe; };
export const cultivoDe = (p) => p?.cul || CIDADE.fazenda.padrao;
export function lerCidade(c) {
  if (!c || typeof c !== 'object') return null;
  const arm = {};
  for (const k of [...CIDADE.comidas, ...CIDADE.recursos.filter((r) => r !== 'comida'), 'lenha']) { const v = num(c.arm?.[k], 0, 1e6); if (v) arm[k] = r2(v); }
  const esp = {};
  for (const k of CIDADE.recursos) { const v = num(c.esp?.[k], 0, CIDADE.especializacao.max) | 0; if (v) esp[k] = v; }
  const pr = [];
  for (const o of Array.isArray(c.pr) ? c.pr.slice(0, CIDADE.predioMax) : []) {
    if (!o || !CIDADE.predios[o.t] || !Number.isFinite(+o.lx) || !Number.isFinite(+o.lz)) continue;
    pr.push({ t: o.t, lx: Math.round(num(o.lx, -80, 80)), lz: Math.round(num(o.lz, -80, 80)), r: (o.r | 0) & 3, ...(o.obra > 0 ? { obra: r2(num(o.obra, 0, 999)) } : {}), ...(o.v != null && +o.v < 100 ? { v: r2(num(o.v, 0, 100)) } : {}), ...(o.f && typeof o.f === 'object' ? faltaLida(o.f) : {}), ...(o.mv && o.obra > 0 ? { mv: 1 } : {}), ...(Number.isInteger(o.q) && o.q >= 0 && o.q < (CIDADE.predios[o.t]?.vagas || 0) ? { q: o.q } : {}), ...fazendaLida(o) });
  }
  // o chão pintado: [i, j, t] (quadrado de CIDADE.chao.grade m em volta do centro, t 1 terra / 2 pedrinha), sem repetir
  const chao = [], visto = new Set();
  for (const o of Array.isArray(c.chao) ? c.chao : []) {
    if (chao.length >= CIDADE.chao.max) break;
    if (!Array.isArray(o)) continue;
    const i = Math.round(+o[0]), j = Math.round(+o[1]), t = o[2] | 0;
    if (!Number.isFinite(i) || !Number.isFinite(j) || Math.abs(i) > 40 || Math.abs(j) > 40 || !(t >= 1 && t < CIDADE.chao.tipos.length) || visto.has(i + ',' + j)) continue;
    visto.add(i + ',' + j); chao.push([i, j, t]);
  }
  // o pincel (André 2026-12-19): [x, z, t] de metro em metro em volta do centro, t 1 terra / 2 pedrinha / 3 grama
  const pin = [], vistoP = new Set(), P = CIDADE.chao.pincel;
  for (const o of Array.isArray(c.pin) ? c.pin : []) {
    if (pin.length >= P.max) break;
    if (!Array.isArray(o)) continue;
    const i = Math.round(+o[0]), j = Math.round(+o[1]), t = o[2] | 0;
    if (!Number.isFinite(i) || !Number.isFinite(j) || Math.abs(i) > 80 || Math.abs(j) > 80 || !(t >= 1 && t < P.tipos.length) || vistoP.has(i + ',' + j)) continue;
    vistoP.add(i + ',' + j); pin.push([i, j, t]);
  }
  const mor = num(c.mor, 0, 1000, CIDADE.inicio) | 0;
  // abrigo0: quanta gente a Casa do Governador abriga sem casa nenhuma (no máximo CIDADE.inicio). André 2026-12-18 ("tô com
  // 120/120 habitantes sem casa nenhuma... é para ser uma cidade orgânica"): a cidade migrada abrigava todo o povo que
  // tinha; agora o povo vem das casas, e quem não tem teto vai embora aos poucos (horaCidade)
  return { mor, abrigo0: Math.min(CIDADE.inicio, num(c.abrigo0, 0, 1000, mor) | 0), pr, ...(chao.length ? { chao } : {}), ...(pin.length ? { pin } : {}), ale: r2(num(c.ale, 0, 100, CIDADE.alegria.base)), arm, esp, ...(lerPrio(c.prio).length ? { prio: lerPrio(c.prio) } : {}), t: num(c.t, 0, 9e15, Date.now()), on: num(c.on, 0, 9e15, Date.now()),
    ...(pedidoValido(c.ped) ? { ped: { k: c.ped.k, t: c.ped.t, n: num(c.ped.n, 0, 1e5) | 0, ate: num(c.ped.ate, 0, 9e15) } } : {}), agrado: num(c.agrado, 0, 9e15), pedProx: num(c.pedProx, 0, 9e15),
    ...(c.gov && typeof c.gov === 'object' ? { gov: { m: Object.fromEntries(Object.keys(CIDADE.obraGov.custo).map((k) => [k, num(c.gov.m?.[k], 0, CIDADE.obraGov.custo[k]) | 0])), fim: num(c.gov.fim, 0, 9e15), c: num(c.gov.c, 0, 9e15, Date.now()) } } : {}),
    cresce: r2(num(c.cresce, 0, 10)), fome: r2(num(c.fome, 0, 1e4)), ...(+c.ouro > 0 ? { ouro: num(c.ouro, 0, 1e9) | 0 } : {}), foge: r2(num(c.foge, 0, 10)), ...(c.rc === 'geada' ? { rc: 'geada' } : {}), ...(+c.sold > 0 ? { sold: num(c.sold, 0, 50) | 0 } : {}), ...(+c.sm > 0 ? { sm: num(c.sm, 0, 1e4) | 0 } : {}),
    // o mercado (CIDADE.mercado): bolsa dos moradores (começa vazia), nível de salário e de preço, horas de salário atrasado,
    // o povo sem dinheiro para o básico (pob) e a conta do ouro do líder com ele fora do jogo (od: o ouro que ele tinha ao
    // sair, pend: o que a cidade já pagou (-) ou vendeu (+) desde então, fr: a fração de ouro que ainda não virou moeda)
    ...(+c.pou > 0 ? { pou: r2(num(c.pou, 0, 1e9)) } : {}), ...(Number.isFinite(+c.pend) && +c.pend ? { pend: r2(num(c.pend, -1e9, 1e9)) } : {}),
    ...(+c.od > 0 ? { od: num(c.od, 0, 1e12) | 0 } : {}), ...(Number.isFinite(+c.fr) && +c.fr ? { fr: r2(num(c.fr, -1, 1)) } : {}),
    ...(Number.isFinite(+c.ns) && +c.ns !== CIDADE.mercado.nivel ? { ns: num(c.ns, 0, CIDADE.mercado.niveis.length - 1) | 0 } : {}),
    ...(Number.isFinite(+c.np) && +c.np !== CIDADE.mercado.nivel ? { np: num(c.np, 0, CIDADE.mercado.niveis.length - 1) | 0 } : {}),
    ...(+c.atr > 0 ? { atr: num(c.atr, 0, 1e4) | 0 } : {}), ...(c.pob ? { pob: 1 } : {}), ...(+c.gm > 0 ? { gm: num(c.gm, 0, 9e15) } : {}), ...(Number.isFinite(c.alvo) ? { alvo: num(c.alvo, 0, 100) } : {}), troca: num(c.troca, 0, 9e15) };
}

// desgaste do prédio p (100 = novo; sem o campo = 100), velho abaixo de CIDADE.desgaste.velho, ruína em 0
export const vidaPredio = (p) => (p?.v != null ? +p.v : 100);
export const ruina = (p) => !(p?.obra > 0) && vidaPredio(p) <= 0;
export const velho = (p) => !(p?.obra > 0) && vidaPredio(p) < CIDADE.desgaste.velho;
// o material para levar o prédio p de volta a 100% (custo da obra x CIDADE.desgaste.custo x o que falta)
export function custoConserto(p) {
  const T = CIDADE.predios[p?.t], f = (100 - vidaPredio(p)) / 100 * CIDADE.desgaste.custo, c = {};
  if (T) for (const [k, n] of Object.entries(T.custo)) { const q = Math.ceil(n * f); if (q > 0) c[k] = q; }
  return c;
}
// uma hora de desgaste e de conserto (os moradores consertam o mais gasto abaixo de CIDADE.desgaste.conserta, se o armazém
// paga); devolve true se algum prédio mudou de cara (ficou velho, virou ruína ou voltou)
export function desgasteHora(C, era = 1) {
  const G = CIDADE.desgaste, porHora = G.porHora * (temConselheiro(era, 'mestre') ? CIDADE.mestre.conserto : 1), cara = (p) => (ruina(p) ? 2 : velho(p) ? 1 : 0);
  let mudou = false;
  for (const p of C.pr || []) {
    const T = CIDADE.predios[p.t]; if (!T || p.obra > 0 || !T.dias) continue;
    const c0 = cara(p);
    p.v = Math.max(0, vidaPredio(p) - 100 / (T.dias * 24)); if (p.v < 1e-6) p.v = 0;
    if (cara(p) !== c0) mudou = true;
  }
  if ((C.mor | 0) >= 3) {
    const alvo = (C.pr || []).filter((p) => !(p.obra > 0) && vidaPredio(p) < G.conserta).sort((a, b) => vidaPredio(a) - vidaPredio(b))[0];
    const T = alvo && CIDADE.predios[alvo.t];
    if (T) {
      const sobe = Math.min(porHora, 100 - vidaPredio(alvo)), gasto = Object.entries(T.custo).map(([k, n]) => [k, n * G.custo * sobe / 100]);
      if (gasto.every(([k, q]) => (C.arm[k] || 0) >= q)) {
        const c0 = cara(alvo);
        for (const [k, q] of gasto) C.arm[k] = r2(C.arm[k] - q);
        alvo.v = r2(vidaPredio(alvo) + sobe);
        if (cara(alvo) !== c0) mudou = true;
      }
    }
  }
  for (const p of C.pr || []) if (p.v >= 100) delete p.v;
  return mudou;
}
// os conselheiros da Era era (CIDADE.conselheiros: cada Era traz um) e se a cidade já tem o conselheiro k
export const conselheirosCidade = (era) => Object.keys(CIDADE.conselheiros).filter((k) => CIDADE.conselheiros[k].era <= era);
export const temConselheiro = (era, k) => (CIDADE.conselheiros[k]?.era || 99) <= era;
// os GASTOS da cidade (CIDADE.gastos, André 2026-12-20): tudo sai da quantidade de moradores, prédios e soldados, nunca da Era
// a lenha de um morador por dia: CIDADE.lenha, vezes lenhaRaca na cidade da Geada (C.rc, o aquecimento no frio)
export const lenhaMorador = (C) => CIDADE.lenha * (CIDADE.gastos.lenhaRaca[C?.rc] || 1);
// as barras de ferro dos soldados por dia: cada recruta do clã dono (C.sold) gasta soldado.ferro, da Era soldado.era em
// diante. A barra de ferro fica no armazém na chave `metal` (CIDADE.itemDe.metal = barra_ferro)
export const ferroSoldados = (C, era = 1) => (era >= CIDADE.gastos.soldado.era ? (C?.sold | 0) * CIDADE.gastos.soldado.ferro : 0);
// o conserto de um prédio pronto por dia (o desgaste e o conserto de sempre, CIDADE.desgaste): custo x obra / dias de cada
// recurso; ciclo = a cada quantos dias ele cai os (100 - conserta)% que os moradores repõem e quanto isso custa
export function consertoDia(t) {
  const T = CIDADE.predios[t], G = CIDADE.desgaste; if (!T?.dias) return null;
  const dia = {}, ciclo = {}, parte = (100 - G.conserta) / 100;
  for (const [k, n] of Object.entries(T.custo)) { const d = (n * G.custo) / T.dias; if (d > 0) { dia[k] = d; ciclo[k] = n * G.custo * parte; } }
  return { dia, cicloDias: T.dias * parte, ciclo };
}
// quanto a cidade C gasta por dia e com o quê: { povo: { comida, lenha }, predios: { tipo: { n, madeira, pedra... } },
// soldados: { n, metal (barras de ferro) }, total: { recurso: n } }. Prédio em obra não gasta (ainda não existe); a ruína conta (os moradores
// consertam ela também). Sem 3 moradores ninguém conserta (desgasteHora): os prédios só estragam
export function gastosCidade(C, era = 1) {
  const mor = C.mor | 0, total = {}, soma = (k, n) => { if (n > 0) total[k] = (total[k] || 0) + n; };
  const povo = { comida: mor * CIDADE.comida, lenha: mor * lenhaMorador(C) };
  soma('comida', povo.comida); soma('lenha', povo.lenha);
  const predios = {};
  if (mor >= 3) for (const p of C.pr || []) {
    if (p.obra > 0) continue;
    const c = consertoDia(p.t); if (!c) continue;
    const g = (predios[p.t] ||= { n: 0 }); g.n++;
    for (const [k, n] of Object.entries(c.dia)) { g[k] = (g[k] || 0) + n; soma(k, n); }
  }
  const soldados = { n: C.sold | 0, metal: ferroSoldados(C, era) };
  soma('metal', soldados.metal);
  return { povo, predios, soldados, total };
}
// o Bônus da cidade (CIDADE.bonus): [dano/defesa/vida, crítico] pela Era e pela faixa da Satisfação; negativo = moral baixa
export function bonusCidade(C, era = 1) {
  const B = CIDADE.bonus, f = (B.faixas.find(([n]) => (C?.ale ?? 0) >= n) || [0, B.baixa])[1], r3 = (n) => Math.round(n * 1000) / 1000 || 0;
  return [r3((B.teto[era] || 0) * f), r3((B.critico[era] || 0) * f)];
}
// ---------- o MERCADO da cidade (CIDADE.mercado, André 2026-12-20) ----------
export const nivelSalario = (C) => C?.ns ?? CIDADE.mercado.nivel;
export const nivelPreco = (C) => C?.np ?? CIDADE.mercado.nivel;
// o salário de um trabalhador do prédio t por dia, já com o nível que o governador escolheu
export const salarioDe = (C, t) => { const M = CIDADE.mercado; return (M.salario[t] ?? M.salario.base) * M.niveis[nivelSalario(C)]; };
// quanto do item k (comida, lenha, tecido) o povo usa por dia e quanto tem no armazém
const usoDia = (C, k) => (C.mor | 0) * (k === 'comida' ? CIDADE.comida : k === 'lenha' ? lenhaMorador(C) : CIDADE.mercado.tecido);
const estoqueItem = (C, k) => (k === 'comida' ? CIDADE.comidas.reduce((s, q) => s + (C.arm?.[q] || 0), 0) : C.arm?.[k] || 0);
// a demanda do item k: 'alta' (o estoque dá para menos de demanda.alta dias), 'baixa' (mais de demanda.baixa) ou 'normal'
export function demandaItem(C, k) {
  const D = CIDADE.mercado.demanda, uso = usoDia(C, k); if (!(uso > 0)) return 'normal';
  const dias = estoqueItem(C, k) / uso;
  return dias < D.alta ? 'alta' : dias > D.baixa ? 'baixa' : 'normal';
}
// o preço do item k no mercado: preço de base x nível de preço x demanda (alta = caro, baixa = barato)
export function precoItem(C, k) {
  const M = CIDADE.mercado, d = demandaItem(C, k);
  return M.preco[k] * M.niveis[nivelPreco(C)] * (d === 'alta' ? M.demanda.caro : d === 'baixa' ? M.demanda.barato : 1);
}
// os salários por dia: { t: [trabalhadores, salário de cada, total] } e o total (a mesma gente da conta da hora)
export function salariosCidade(C, Em = empregosCidade(C)) {
  const por = {}; let total = 0;
  for (const [i, p] of (C.pr || []).entries()) {
    const n = Em.n[i] | 0; if (!n) continue;
    const s = salarioDe(C, p.t), o = (por[p.t] ||= [0, s, 0]); o[0] += n; o[2] += n * s; total += n * s;
  }
  return { por, total };
}
// a conta de um dia do mercado, com a gente, o salário e os preços de agora (o que o painel mostra; o passo de hora faz o
// mesmo de hora em hora): o povo recebe os salários, compra a comida e a lenha (até onde o dinheiro dá, povo = fração) e
// com a sobra o tecido. fat = o que entra no caixa (vendas), gas = o que sai (salários)
export function financasCidade(C, Em = empregosCidade(C)) {
  const S = salariosCidade(C, Em), itens = [], r1 = (n) => Math.round(n * 10) / 10;
  const pc = precoItem(C, 'comida'), pl = precoItem(C, 'lenha'), pt = precoItem(C, 'tecido');
  // o que quem está sem vaga cata é de graça (rendaHora): cobre a comida, a sobra a lenha
  const cata = (Em.sem | 0) * CIDADE.empregos.cata, gC = Math.min(usoDia(C, 'comida'), cata);
  const uc = usoDia(C, 'comida') - gC, ul = Math.max(0, usoDia(C, 'lenha') - (cata - gC)), custo = uc * pc + ul * pl;
  const povo = custo > 0 ? Math.min(1, S.total / custo) : 1;
  const sobra = Math.max(0, S.total - custo), temTecido = estoqueItem(C, 'tecido') >= 1;
  const qt = temTecido ? Math.min(usoDia(C, 'tecido'), sobra / pt) : 0;
  for (const [k, q, p] of [['comida', uc * povo, pc], ['lenha', ul * povo, pl], ['tecido', qt, pt]]) itens.push([k, r1(p), demandaItem(C, k), r1(q), r1(q * p)]);
  const fat = itens.reduce((a, it) => a + it[4], 0);
  return { sal: S.por, salTotal: S.total, itens, fat, gas: S.total, saldo: fat - S.total, povo };
}
// para o app (painel da Cidade): o ouro do líder (ouro), bolsa do povo, níveis, salário por tipo, itens do mercado,
// faturamento, gastos
export function financasApp(C, Em, ouro = 0) {
  const F = financasCidade(C, Em), r1 = (n) => Math.round(n * 10) / 10, M = CIDADE.mercado;
  return { cx: Math.floor(ouro), pou: Math.floor(C.pou || 0), ns: nivelSalario(C), np: nivelPreco(C), nv: M.niveis,
    sal: Object.entries(F.sal).map(([t, [n, s, tot]]) => [t, n, r1(s), r1(tot)]), it: F.itens, fat: r1(F.fat), gas: r1(F.gas), povo: Math.round(F.povo * 100),
    ...(C.atr > 0 ? { atr: C.atr } : {}), ...(C.pob ? { pob: 1 } : {}) };
}
// uma hora do mercado (horaCidade chama antes do consumo): paga os salários da hora com o ouro do líder (C.cx: passoCidades
// põe o ouro dele aqui antes das horas e acerta a diferença depois; o que não dá atrasa)
// devolve a parte do salário que foi paga (0 a 1)
function salariosHora(C, Em) {
  const devido = salariosCidade(C, Em).total / 24, paga = Math.max(0, Math.min(devido, C.cx || 0));
  C.cx = r2((C.cx || 0) - paga); C.pou = r2((C.pou || 0) + paga);
  if (paga + 1e-6 < devido) C.atr = (C.atr | 0) + 1; else delete C.atr;
  return devido > 0 ? paga / devido : 1;
}
// o povo paga q do item k pelo preço de agora: sai da bolsa, entra no caixa
function venderPovo(C, k, q) { const v = q * precoItem(C, k); if (v > 0) { C.pou = r2(Math.max(0, (C.pou || 0) - v)); C.cx = r2((C.cx || 0) + v); } }
// por que a Satisfação está baixa (a dica do ícone do Bônus da cidade, André 2026-12-20: "o buff tá vermelho mas nem sei o
// que tá me dando"): a parte da Satisfação mais longe do máximo (CIDADE.satisfacao, C.sp), como a dica dos conselheiros.
// 'fome', 'frio', 'casa', 'emprego' ou 'diversao'
export function motivoSatisfacao(C) {
  if (!C) return '';
  if (C.atr > 0) return 'salario'; // o caixa não pagou os salários (CIDADE.mercado)
  if (C.pob) return 'dinheiro'; // o povo sem dinheiro para comprar o básico no mercado
  if (C.fome > 0) return 'fome';
  const S = CIDADE.satisfacao, sp = C.sp || [], max = [S.comida.comeu + S.comida.guardada + S.comida.variedade, S.moradia.casa + S.moradia.lenha, S.emprego[0][1], S.diversaoMax];
  let k = 0, falta = -1;
  for (let i = 0; i < 4; i++) if (max[i] - (sp[i] || 0) > falta) { falta = max[i] - (sp[i] || 0); k = i; }
  return ['fome', (C.mor | 0) > efeitosPredios(C).abrigo ? 'casa' : 'frio', 'emprego', 'diversao'][k];
}
// o gasto por dia para o app (painel da Cidade e janelinha do Armazém): ícones, sem lista de texto. g = [[recurso, total/dia,
// [[de onde, quanto/dia, quantos]]]]; de onde: 'povo' (moradores), um tipo de prédio (conserto) ou 'soldado'. Só o que gasta;
// fl = os recursos que faltam agora (fome, frio, conserto parado, soldado sem barra de ferro)
export function gastoApp(C, era = 1) {
  const G = gastosCidade(C, era), r1 = (n) => Math.round(n * 10) / 10, g = [], fl = [];
  for (const k of ['comida', 'lenha', 'madeira', 'pedra', 'metal', 'tecido']) {
    if (!(G.total[k] > 0)) continue;
    const de = [];
    if (k === 'comida' || k === 'lenha') de.push(['povo', r1(G.povo[k]), C.mor | 0]);
    for (const [t, q] of Object.entries(G.predios)) if (q[k] > 0) de.push([t, r1(q[k]), q.n]);
    if (k === 'metal' && G.soldados.metal > 0) de.push(['soldado', r1(G.soldados.metal), G.soldados.n]);
    de.sort((a, b) => b[1] - a[1]);
    g.push([k, r1(G.total[k]), de]);
  }
  const comida = CIDADE.comidas.reduce((s, k) => s + (C.arm?.[k] || 0), 0);
  if (C.fome > 0 || (G.total.comida > 0 && comida < G.total.comida / 24)) fl.push('comida');
  if (G.total.lenha > 0 && (C.arm?.lenha || 0) < G.total.lenha / 24) fl.push('lenha');
  const parado = (C.pr || []).filter((p) => !(p.obra > 0) && vidaPredio(p) < CIDADE.desgaste.conserta).sort((a, b) => vidaPredio(a) - vidaPredio(b))[0];
  // o conserto parado: o prédio mais gasto abaixo de `conserta` e o armazém sem o material do próximo passo (desgasteHora)
  if (parado && (C.mor | 0) >= 3) { const D = CIDADE.desgaste, sobe = Math.min(D.porHora, 100 - vidaPredio(parado)); for (const [k, n] of Object.entries(CIDADE.predios[parado.t]?.custo || {})) if ((C.arm?.[k] || 0) < (n * D.custo * sobe) / 100 && !fl.includes(k)) fl.push(k); }
  if (C.sm > 0 && !fl.includes('metal')) fl.push('metal');
  return { g, ...(fl.length ? { fl } : {}) };
}
// o aviso mais urgente dos conselheiros ('' = tudo em ordem): o Intendente avisa a fome, a comida ou a lenha acabando
// (antes de CIDADE.intendente.avisoDias); o Mestre de obras (da Aldeia em diante) avisa a ruína e o prédio caindo
export function alertaCidade(C, era) {
  const mor = C.mor | 0, nome = (p) => CIDADE.predios[p.t]?.nome || p.t;
  // o dinheiro (CIDADE.mercado): o Tesoureiro (o Intendente antes dele) avisa o salário atrasado e o povo sem dinheiro
  { const tes = CIDADE.conselheiros[temConselheiro(era, 'tesoureiro') ? 'tesoureiro' : 'intendente'].nome;
    if (C.atr > 0) return `${tes}: falta ouro para os salários, eles estão atrasados`;
    if (C.pob && mor > 0) return `${tes}: o povo não tem dinheiro para comprar comida e lenha`; }
  if (mor > 0) {
    if (C.fome > 0) return 'Intendente: o povo está com fome!';
    const comida = CIDADE.comidas.reduce((s, k) => s + (C.arm[k] || 0), 0), dias = CIDADE.intendente.avisoDias;
    const hc = (comida / (mor * CIDADE.comida)) * 24, hl = ((C.arm.lenha || 0) / (mor * lenhaMorador(C))) * 24;
    if (hc < dias * 24) return `Intendente: a comida acaba em ${Math.max(1, Math.floor(hc))} h`;
    if (hl < dias * 24) return `Intendente: a lenha acaba em ${Math.max(1, Math.floor(hl))} h`;
    const fz = (C.pr || []).find((p) => p.t === 'fazenda' && p.ss && !(p.obra > 0) && !ruina(p));
    if (fz) return `Intendente: a Fazenda parou, falta semente de ${PLANTAS[cultivoDe(fz)].nome.toLowerCase()} no Armazém`;
  }
  // os soldados sem a barra de ferro do dia (CIDADE.gastos.soldado): o Capitão (o Intendente antes dele) avisa
  if (C.sm > 0) return `${CIDADE.conselheiros[temConselheiro(era, 'capitao') ? 'capitao' : 'intendente'].nome}: os soldados estão sem barra de ferro para as armas`;
  if (temConselheiro(era, 'mestre')) {
    const ru = (C.pr || []).find(ruina); if (ru) return `Mestre de obras: ${nome(ru)} virou ruína`;
    const cai = (C.pr || []).filter((p) => !(p.obra > 0) && vidaPredio(p) < CIDADE.mestre.caindo).sort((a, b) => vidaPredio(a) - vidaPredio(b))[0];
    if (cai) return `Mestre de obras: ${nome(cai)} está caindo (${Math.round(vidaPredio(cai))}%)`;
  }
  return '';
}
// a dica dos conselheiros (André 2026-12-19, "quero sim, pode fazer"): uma por vez, indireta, sem número. O Mestre de obras
// (o Intendente antes da Aldeia) avisa quando não tem casa para gente nova e a cidade podia crescer; senão o Intendente
// fala da parte da Satisfação que está mais longe do máximo (CIDADE.satisfacao, C.sp: comida, moradia, emprego, diversão)
export function dicaCidade(C, era) {
  const S = CIDADE.satisfacao, D = CIDADE.dicas, mor = C.mor | 0, sp = C.sp; if (!mor) return '';
  const quem = (k) => CIDADE.conselheiros[temConselheiro(era, k) ? k : 'intendente'].nome;
  const abrigo = efeitosPredios(C).abrigo, teto = CIDADE.eras[era]?.teto || 0;
  if (mor >= abrigo && mor < teto && (C.alvo ?? C.ale) >= D.cresce) return `${quem('mestre')}: ${D.casa}`;
  if (!sp || (C.alvo ?? 0) >= 100) return '';
  const max = [S.comida.comeu + S.comida.guardada + S.comida.variedade, S.moradia.casa + S.moradia.lenha, S.emprego[0][1], S.diversaoMax];
  let k = -1, falta = D.minimo - 1e-9; // empate: a parte que vem primeiro
  for (let i = 0; i < 4; i++) if (max[i] - (sp[i] || 0) > falta) { falta = max[i] - (sp[i] || 0); k = i; }
  if (k < 0) return '';
  const tipos = CIDADE.comidas.filter((t) => (C.arm[t] || 0) >= 1).length, comida = CIDADE.comidas.reduce((a, t) => a + (C.arm[t] || 0), 0);
  const frase = [
    C.fome > 0 ? D.fome : comida < mor * CIDADE.comida * S.guardadaDias ? D.guardar : tipos < CIDADE.comidas.length ? D.variar : D.fome,
    mor > abrigo ? D.casa : D.frio,
    D.emprego,
    D.diversao,
  ][k];
  return `${CIDADE.conselheiros.intendente.nome}: ${frase}`;
}
// pedidos do povo: { k: 'predio' (t = tipo, n = quantos prontos), 'comida' (t = peixe/grao/carne, n guardados) ou
// 'conserto' (nenhum prédio velho), ate = hora em que o povo desiste }
const pedidoValido = (q) => !!q && typeof q === 'object' && (q.k === 'conserto' || (q.k === 'predio' && !!CIDADE.predios[q.t]) || (q.k === 'comida' && CIDADE.comidas.includes(q.t)));
const prontos = (C, t) => (C.pr || []).filter((p) => p.t === t && !(p.obra > 0) && !ruina(p)).length;
export function pedidoFeito(C, q = C.ped) {
  if (!q) return false;
  if (q.k === 'predio') return prontos(C, q.t) >= q.n;
  if (q.k === 'comida') return (C.arm[q.t] || 0) >= q.n;
  if (q.k === 'conserto') return !(C.pr || []).some(velho);
  return false;
}
// o texto do pedido (o app mostra; o nome do prédio ou "30 peixe")
export function pedidoTxt(q) {
  if (!q) return '';
  if (q.k === 'predio') return CIDADE.predios[q.t]?.nome || q.t;
  if (q.k === 'comida') return `${q.n} ${q.t}`;
  return 'consertar os prédios velhos';
}
// um pedido novo para a cidade C na Era era: o que falta (prédio de alegria, casa se está cheia, a comida mais curta,
// conserto se tem prédio velho)
export function novoPedido(C, era, agora) {
  const Ef = efeitosPredios(C), op = [];
  for (const t of ['poco', 'praca', 'taverna', 'capela']) { const T = CIDADE.predios[t]; if (T && (T.era || 1) <= era && !prontos(C, t)) op.push({ k: 'predio', t, n: 1 }); }
  if (C.mor >= Ef.abrigo - 2) op.push({ k: 'predio', t: 'casa', n: prontos(C, 'casa') + 1 });
  const curta = [...CIDADE.comidas].sort((a, b) => (C.arm[a] || 0) - (C.arm[b] || 0))[0];
  op.push({ k: 'comida', t: curta, n: Math.max(10, Math.ceil(((C.mor | 0) * CIDADE.comida * CIDADE.pedidos.comidaDias) / 5) * 5) });
  if ((C.pr || []).some(velho)) op.push({ k: 'conserto' });
  const q = op.filter((o) => !pedidoFeito(C, o));
  if (!q.length) return null;
  return { ...q[Math.floor(Math.random() * q.length)], ate: agora + CIDADE.pedidos.horas * HORA };
}
// uma hora do pedido: atendido = agrado; sem pedido e já é hora = pedido novo; o povo desiste no fim do dia
export function pedidoHora(C, era, agora) {
  const P = CIDADE.pedidos;
  if (C.ped && pedidoFeito(C)) { delete C.ped; C.agrado = agora + P.agradoH * HORA; C.pedProx = agora + P.horas * HORA; C.atendido = 1; return true; }
  if (C.ped && agora >= C.ped.ate) { delete C.ped; C.pedProx = agora; }
  if (!C.ped && agora >= (C.pedProx || 0)) { const q = novoPedido(C, era, agora); if (q) { C.ped = q; return true; } C.pedProx = agora + P.horas * HORA; }
  return false;
}
// os empregos da cidade (André 2026-12-19, CIDADE.empregos): quem trabalha (80% dos moradores) entra nas vagas dos prédios
// prontos e inteiros. O Intendente enche primeiro o pescador e o lenhador com o que a comida e a lenha precisam (folgaDias
// como antes), depois o Armazém, depois o resto em E.ordem e, sobrando gente, mais pescador. Devolve { trab, vagas, com,
// sem, n: [trabalhadores por prédio, na ordem de C.pr], tipo: { t: trabalhadores } }
// a prioridade de emprego (André 2026-12-19, proposta aprovada "estrela de prioridade"): os tipos de prédio com estrela
// (no máximo CIDADE.empregos.estrelas) que o Intendente enche logo depois do mínimo de comida e lenha
const lerPrio = (l) => [...new Set((Array.isArray(l) ? l : []).filter((t) => typeof t === 'string' && CIDADE.predios[t]?.vagas))].slice(0, CIDADE.empregos.estrelas);
export function empregosCidade(C, porDia = null) {
  const E = CIDADE.empregos, pr = C.pr || [], trab = Math.floor((C.mor | 0) * CIDADE.trabalha), n = pr.map(() => 0);
  const vaga = (p) => (!(p.obra > 0) && !ruina(p) && !p.ss && vagasAbertas(p)) || 0; // q: o jogador fechou vagas no prédio; ss: a fazenda parou sem semente
  let livres = trab, vagas = 0;
  for (const p of pr) vagas += vaga(p);
  const encher = (t, quer = Infinity) => {
    for (const [i, p] of pr.entries()) {
      if (p.t !== t || livres <= 0 || quer <= 0) continue;
      const k = Math.min(vaga(p) - n[i], livres, quer); if (k <= 0) continue;
      n[i] += k; livres -= k; quer -= k;
    }
  };
  // quantos o Intendente quer na comida e na lenha (porDia: quanto um trabalhador rende por dia em cada uma)
  const quer = (precisa, guardado, rende) => (rende > 0 ? Math.ceil((guardado < precisa * CIDADE.folgaDias ? precisa * 1.5 : precisa) / rende - 1e-9) : Infinity);
  const mor = C.mor | 0, comida = CIDADE.comidas.reduce((s, k) => s + (C.arm?.[k] || 0), 0);
  encher('pescador', quer(mor * CIDADE.comida, comida, porDia?.comida ?? CIDADE.trabalho));
  encher('lenhador', quer(mor * lenhaMorador(C), C.arm?.lenha || 0, porDia?.madeira ?? CIDADE.trabalho));
  for (const t of C.prio || []) encher(t); // com estrela: logo depois do mínimo de comida e lenha
  encher('armazem');
  for (const t of E.ordem) encher(t);
  const tipo = {};
  for (const [i, p] of pr.entries()) if (n[i]) tipo[p.t] = (tipo[p.t] || 0) + n[i];
  return { trab, vagas, com: trab - livres, sem: livres, n, tipo };
}
// a cidade C tem o prédio t pronto, inteiro e com gente trabalhando (a taverna serve, a capela alegra, o Totem abre)
export const comGente = (C, t, Em = empregosCidade(C)) => (Em.tipo[t] || 0) > 0;
// as vagas abertas de um prédio (André 2026-12-19: "eu tiro o trabalhador de um prédio... deixo só um... escolho quantos
// vão trabalhar lá com um slotzinho"): p.q = quantas o jogador deixou abertas (sem q: todas)
export const vagasAbertas = (p) => { const v = CIDADE.predios[p.t]?.vagas || 0; return p.q != null ? Math.min(v, p.q) : v; };
// os bonequinhos em cima dos prédios com vaga (no desenho da cidade): em [i, gente, vagas] e os tipos com estrela
export function gentePredios(C, Em = empregosCidade(C)) {
  const em = [];
  for (const [i, p] of (C.pr || []).entries()) { const vg = CIDADE.predios[p.t]?.vagas; if (vg && !(p.obra > 0)) em.push([i, Em.n[i] | 0, vg, vagasAbertas(p)]); }
  return { em, ...(C.prio?.length ? { prio: [...C.prio] } : {}) };
}
// o que os prédios prontos dão: abrigo (casas), produção (+x por recurso), armazém (celeiros), alegria
export function efeitosPredios(C) {
  const E = { abrigo: C.abrigo0 | 0, prod: {}, armazem: 0, alegria: 0, obras: 0, ruinas: 0 }, vistos = new Set(), Em = empregosCidade(C);
  for (const p of C.pr || []) {
    const T = CIDADE.predios[p.t]; if (!T) continue;
    if (p.obra > 0) { E.obras++; if (p.mv) E.abrigo += T.abriga || 0; continue; } // mudando de lugar: a casa segue abrigando quem mora nela
    if (ruina(p)) { E.ruinas++; continue; } // ruína (desgaste 0%): não abriga nem produz
    E.abrigo += T.abriga || 0; E.armazem += T.armazem || 0;
    // cada tipo de prédio de alegria conta uma vez; com vaga, só alegra com gente trabalhando (a capela sem padre não alegra)
    if (T.alegria && !vistos.has(p.t) && (!T.vagas || comGente(C, p.t, Em))) {
      vistos.add(p.t); E.alegria += T.alegria;
      if (T.alegriaMais) E.alegria += T.alegriaMais * Math.max(0, Math.min(T.vagas, Em.tipo[p.t] || 0) - 1); // cada cozinheiro a mais na taverna (André 2026-12-19)
    }
  }
  E.alegria = Math.min(CIDADE.alegriaMax, E.alegria);
  return E;
}
// o giro (0 a 3) que vira a porta (+z do modelo) para o centro da cidade (André 2026-12-18: "as portas estão contra")
export const portaParaCentro = (lx, lz) => ((Math.round(Math.atan2(-lx, -lz) / (Math.PI / 2)) % 4) + 4) % 4;
// o retângulo (x0, z0, x1, z1) do prédio p da cidade de centro (x, z); null se o tipo não existe
export function retPredio(x, z, p) {
  const T = CIDADE.predios[p?.t], M = T && MODELOS_VILA[T.m]; if (!M) return null;
  const w = M.lw || M.w || 2 * (M.r || 1), d = M.ld || M.d || 2 * (M.r || 1), vira = (p.r | 0) & 1, hw = (vira ? d : w) / 2, hd = (vira ? w : d) / 2;
  return { x0: x + p.lx - hw, z0: z + p.lz - hd, x1: x + p.lx + hw, z1: z + p.lz + hd };
}
// o material que ainda falta numa obra (p.f { madeira: n, pedra: n }); obra com falta não anda (André 2026-12-18)
function faltaLida(f) {
  const o = {};
  for (const k of Object.keys(CIDADE.itemDe)) { const v = Math.ceil(num(f[k], 0, 1e4)); if (v > 0) o[k] = v; }
  return Object.keys(o).length ? { f: o } : {};
}
export const faltaObra = (p) => !!(p?.f && Object.keys(p.f).length);
// quando cada obra fica pronta (ms; 0 = esperando material ou gente): toda obra com material anda 1 h por passo de
// hora (horaCidade), todas juntas; a placa em cima da obra mostra "Fica pronta às HH:MM" (André 2026-12-18)
export function fimObras(C) {
  const fim = new Map(); if ((C.mor | 0) < 3) return fim;
  for (const [i, p] of (C.pr || []).entries()) { if (!(p.obra > 0) || faltaObra(p)) continue; fim.set(i, (C.t || Date.now()) + Math.ceil(p.obra) * HORA); }
  return fim;
}
// o armazém da cidade completa as obras que esperam material (a mais antiga primeiro)
export function armazemNasObras(C) {
  let mudou = false;
  for (const p of C.pr || []) {
    if (!faltaObra(p)) continue;
    for (const k of Object.keys(p.f)) { const t = Math.min(p.f[k], Math.floor(C.arm[k] || 0)); if (t > 0) { C.arm[k] = r2(C.arm[k] - t); p.f[k] -= t; mudou = true; } if (!(p.f[k] > 0)) delete p.f[k]; }
    if (!Object.keys(p.f).length) delete p.f;
  }
  return mudou;
}
// quanto um trabalhador rende por hora do recurso r na cidade C (zona, Satisfação, especialização)
export function porTrabHora(C, zona, r) {
  const A = CIDADE.alegria; let fator = 1 + (CIDADE.zonas[zona] || 0);
  if (C.ale < A.ruim) fator *= 1 + A.prodRuim; else if (C.ale > A.boa) fator *= 1 + A.prodBoa;
  return (CIDADE.trabalho * fator * (1 + CIDADE.especializacao.porPonto * (C.esp?.[r] || 0))) / 24;
}
// o que cada prédio com vaga faz agora com a gente dele (André 2026-12-19: "quando eu abri qualquer estabelecimento de
// emprego, eu queria que dissesse a produção por hora"): { i: [[o que, quanto]] }. Recurso = por hora; 'diversao' = pontos
// de Satisfação (Taverna); 'obras' = % da velocidade das obras (Armazém); os que só abrem: 'aberto' 1/0
export function producaoPredios(C, zona) {
  const R = rendaHora(C, zona), Em = R.Em, EM = CIDADE.empregos, ph = {}, r2 = (n) => Math.round(n * 10) / 10; // a mesma gente da conta da hora
  for (const [i, p] of (C.pr || []).entries()) {
    const T = CIDADE.predios[p.t]; if (!T?.vagas || p.obra > 0) continue;
    const n = Em.n[i] | 0, h = (r) => r2(n * porTrabHora(C, zona, r));
    if (p.t === 'pedreira') { const pp = EM.pedra + 2 * (C.esp?.pedra || 0), pm = EM.metal + 2 * (C.esp?.metal || 0); ph[i] = [['pedra', r2(h('pedra') * pp / (pp + pm))], ['metal', r2(h('metal') * pm / (pp + pm))]]; }
    else if (p.t === 'fazenda') ph[i] = [['grao', r2(R.fz.find((f) => f[0] === i)?.[1] || 0)]]; // o grão da colheita: o dobro por fazendeiro, até onde a semente dá (rendaHora)
    else if (T.prod) ph[i] = Object.keys(T.prod).map((r) => [r === 'madeira' ? 'madeira' : r, h(r)]); // o lenhador: madeira (a lenha do povo sai dela)
    else if (T.alegria) ph[i] = [['diversao', n ? T.alegria + (T.alegriaMais || 0) * Math.max(0, Math.min(T.vagas, n) - 1) : 0]];
    else if (p.t === 'armazem') ph[i] = [['obras', Math.round(100 * (EM.obraSem + (1 - EM.obraSem) * Math.min(1, n / EM.obraCheio) + EM.obraMais * Math.max(0, n - EM.obraCheio)))]];
    else ph[i] = [['aberto', n ? 1 : 0]];
  }
  return ph;
}
// quem mora em cada casa (André 2026-12-19: "nas casas eu queria saber quantos moradores tinha em cada casa... a satisfação
// deles... onde eles trabalham"). O servidor não guarda morador por casa: a conta é fixa e sempre igual. Os moradores enchem
// as casas na ordem de C.pr (a Casa do Governador fica com o resto); os trabalhadores (CIDADE.trabalha) se espalham por igual
// entre os moradores e pegam os empregos na ordem de C.pr. Devolve { sat, sp, c: { i: [moram, cabem, { t: n }, sem, casa] } }:
// t = tipo do prédio onde trabalham, sem = sem emprego, casa = os que não trabalham (crianças e velhos)
export function casasPredios(C, Em = empregosCidade(C)) {
  const mor = C.mor | 0, pr = C.pr || [], jobs = [], c = {};
  for (const [i, p] of pr.entries()) for (let k = 0; k < (Em.n[i] | 0); k++) jobs.push(p.t);
  const trab = Math.min(mor, Em.trab | 0); let g = 0, sobra = mor;
  for (const [i, p] of pr.entries()) {
    const T = CIDADE.predios[p.t]; if (!T?.abriga) continue;
    const abriga = (p.obra > 0 && !p.mv) || ruina(p) ? 0 : T.abriga, moram = Math.min(abriga, sobra), em = {}; let sem = 0, casa = 0;
    for (let k = 0; k < moram; k++, g++) {
      if (Math.floor(((g + 1) * trab) / mor) > Math.floor((g * trab) / mor)) { const w = Math.floor((g * trab) / mor); if (w < jobs.length) em[jobs[w]] = (em[jobs[w]] || 0) + 1; else sem++; }
      else casa++;
    }
    sobra -= moram; c[i] = [moram, T.abriga, em, sem, casa];
  }
  return { sat: Math.round(C.ale || 0), ...(C.sp ? { sp: C.sp.map((v) => Math.round(v)) } : {}), c };
}
// quanto a cidade C produz por hora agora (empregos, CIDADE.empregos): { comida, lenha, madeira, pedra, metal, tecido, Em }.
// A mesma conta do passo de hora (horaCidade) e do painel (André 2026-12-19: "pedra, 50 por hora... e o consumo por hora")
export function rendaHora(C, zona) {
  const A = CIDADE.alegria, EM = CIDADE.empregos, mor = C.mor | 0, precisaComida = mor * CIDADE.comida, precisaLenha = mor * lenhaMorador(C);
  const porTrab = (r) => porTrabHora(C, zona, r);
  const Em = empregosCidade(C, { comida: porTrab('comida') * 24, madeira: porTrab('madeira') * 24 }), tem = (t) => Em.tipo[t] || 0;
  const R = { comida: tem('pescador') * porTrab('comida'), lenha: 0, madeira: 0, pedra: 0, metal: 0, tecido: tem('celeiro') * porTrab('tecido'), grao: 0, fz: [], Em };
  // a fazenda (CIDADE.fazenda): grão, até onde a semente que os fazendeiros pegaram no Baú do Clã dá
  for (const [i, p] of (C.pr || []).entries()) {
    if (p.t !== 'fazenda' || !Em.n[i]) continue;
    const g = Math.min(Em.n[i] * porTrab('comida') * CIDADE.fazenda.rende, (p.sb || 0) * graoPorSemente(cultivoDe(p)));
    if (g > 0) { R.fz.push([i, g]); R.grao += g; }
  }
  R.comida += R.grao;
  // o lenhador: a lenha que o povo queima primeiro (com folga se está pouca), o resto vira madeira de obra
  { const corte = tem('lenhador') * porTrab('madeira'), quer = ((C.arm.lenha || 0) < precisaLenha * CIDADE.folgaDias ? precisaLenha * 1.5 : precisaLenha) / 24;
    R.lenha = Math.min(corte, quer); R.madeira = corte - R.lenha; }
  // a pedreira: pedra e metal pelos pesos (+2 por ponto de especialização)
  { const pp = EM.pedra + 2 * (C.esp?.pedra || 0), pm = EM.metal + 2 * (C.esp?.metal || 0), n = tem('pedreira');
    R.pedra = (n * pp) / (pp + pm) * porTrab('pedra'); R.metal = (n * pm) / (pp + pm) * porTrab('metal'); }
  // sem vaga: cata comida e lenha devagar (o que estiver mais curto em dias)
  if (Em.sem > 0) {
    const cata = (Em.sem * EM.cata) / 24, comida = CIDADE.comidas.reduce((s, k) => s + (C.arm[k] || 0), 0);
    const k = comida / Math.max(1e-6, precisaComida) <= (C.arm.lenha || 0) / Math.max(1e-6, precisaLenha) ? 'comida' : 'lenha';
    R[k] += cata; R.cata = [k, cata]; // o que quem está sem vaga cata é deles: não passa pelo mercado (CIDADE.mercado)
  }
  return R;
}
// uma hora da cidade C (Era era, zona zona); devolve true se mudou o número de moradores
export function horaCidade(C, era, zona) {
  const teto = CIDADE.eras[era].teto, Ef = efeitosPredios(C), cap = CIDADE.armazem * era * (1 + Ef.armazem), mor = C.mor;
  // as obras com material andam uma hora, todas juntas (os moradores constroem; precisa de gente)
  if (armazemNasObras(C)) C.pronto = 1;
  const Em0 = empregosCidade(C), Ar = (C.pr || []).find((o) => o.t === 'armazem'), EO = CIDADE.empregos, nAr = Em0.tipo.armazem || 0;
  // o Armazém sem gente carregando as caixas: as obras andam na metade; com EO.obraCheio, a hora inteira; cada um a mais
  // acelera EO.obraMais (André 2026-12-19: "ter 1 ou 4 funcionários vai influenciar em quê?")
  const anda = Ar ? EO.obraSem + (1 - EO.obraSem) * Math.min(1, nAr / EO.obraCheio) + EO.obraMais * Math.max(0, nAr - EO.obraCheio) : 1;
  if (mor >= 3) for (const o of C.pr || []) { if (!(o.obra > 0) || faltaObra(o)) continue; o.obra = r2(o.obra - anda); if (o.obra <= 0) { delete o.obra; delete o.mv; C.pronto = 1; } } // todas as obras com material andam juntas (André 2026-12-18: "não é pra ser em fila")
  if (desgasteHora(C, era)) C.pronto = 1; // o prédio ficou velho, virou ruína ou foi consertado: o desenho da base muda
  const comidaTotal = () => CIDADE.comidas.reduce((s, k) => s + (C.arm[k] || 0), 0);
  // --- trabalho (empregos, CIDADE.empregos): cada um rende no prédio dele; quem está sem vaga só cata comida e lenha
  const precisaComida = mor * CIDADE.comida, precisaLenha = mor * lenhaMorador(C), EM = CIDADE.empregos;
  const R = rendaHora(C, zona), Em = R.Em;
  // o mercado (CIDADE.mercado): o cofre do clã (C.cx, que passoCidades põe aqui) paga os salários da hora. Quem não recebeu
  // não trabalha: a produção dos prédios cai na mesma parte e essa gente volta a catar a própria comida e lenha (ninguém
  // passa fome por falta de salário; a cidade só para). Sem C.cx (a conta pura, sem cofre) a cidade roda sem dinheiro
  const mercado = C.cx !== undefined;
  if (mercado) {
    const pago = salariosHora(C, Em);
    if (pago < 1) {
      const cata = R.cata?.[1] || 0, extra = ((1 - pago) * (Em.com | 0) * CIDADE.empregos.cata) / 24, k = R.cata?.[0] || 'comida';
      R.comida -= k === 'comida' ? cata : 0; R.lenha -= k === 'lenha' ? cata : 0;
      for (const q of ['comida', 'lenha', 'madeira', 'pedra', 'metal', 'tecido', 'grao']) R[q] *= pago;
      for (const f of R.fz) f[1] *= pago;
      R.cata = [k, cata + extra]; R[k] += cata + extra;
    }
  }
  const guardar = (k, v) => { if (v > 0) C.arm[k] = r2(Math.min(cap, (C.arm[k] || 0) + v)); };
  // a comida sai repartida nos tipos (variedade): vai para o tipo que tem menos
  { const passo = (R.comida - R.grao) / 3; for (let i = 0; i < 3; i++) guardar([...CIDADE.comidas].sort((a, b) => (C.arm[a] || 0) - (C.arm[b] || 0))[0], passo); }
  guardar('grao', R.grao); // a colheita da fazenda
  for (const [i, g] of R.fz) { const p = C.pr[i]; p.sb = r2(Math.max(0, (p.sb || 0) - g / graoPorSemente(cultivoDe(p)))); if (!p.sb) delete p.sb; }
  for (const k of ['lenha', 'madeira', 'pedra', 'metal', 'tecido']) guardar(k, R[k]);
  // --- o mercado: o povo compra a comida e a lenha da hora até onde a bolsa dá (paga = a fração); com a sobra (acima de um
  // dia do básico), o tecido
  // o que quem está sem vaga catou (rendaHora R.cata) é de graça: cobre a comida, a sobra a lenha; só o resto passa pelo mercado
  const cataH = R.cata?.[1] || 0, gC = Math.min(precisaComida / 24, cataH), compraC = precisaComida / 24 - gC, compraL = Math.max(0, precisaLenha / 24 - (cataH - gC));
  const pcH = precoItem(C, 'comida'), plH = precoItem(C, 'lenha'), custoH = compraC * pcH + compraL * plH;
  const paga = !mercado || !(custoH > 0) ? 1 : Math.min(1, (C.pou || 0) / custoH);
  if (paga < 0.95) C.pob = 1; else delete C.pob;
  // --- consumo
  let falta = precisaComida / 24 - compraC * (1 - paga);
  const pagaComida = compraC * paga; // o que o povo compra (o resto do que come é o catado)
  const comer = (k, q) => { q = Math.min(q, C.arm[k] || 0); C.arm[k] = (C.arm[k] || 0) - q; falta -= q; };
  const parte = falta / CIDADE.comidas.length;
  for (const k of CIDADE.comidas) comer(k, parte); // um pouco de cada tipo
  for (const k of CIDADE.comidas) if (falta > 1e-9) comer(k, falta); // o que faltou, de onde tiver
  for (const k of CIDADE.comidas) C.arm[k] = r2(C.arm[k] || 0);
  const comeu = falta <= 1e-6 && paga >= 0.95; // sem dinheiro para o básico também é fome
  const lenhaH = precisaLenha / 24 - compraL * (1 - paga), frio = (C.arm.lenha || 0) < lenhaH || paga < 0.95;
  const queimou = Math.min(C.arm.lenha || 0, lenhaH);
  C.arm.lenha = r2(Math.max(0, (C.arm.lenha || 0) - lenhaH));
  // o povo paga o que comeu e queimou; com a bolsa acima de um dia do básico compra tecido (roupa)
  if (mercado) { venderPovo(C, 'comida', Math.min(pagaComida, Math.max(0, precisaComida / 24 - falta))); venderPovo(C, 'lenha', Math.min(queimou, compraL * paga)); }
  if (mercado) { const pt = precoItem(C, 'tecido'), livre = (C.pou || 0) - custoH * 24, q = Math.min(((C.mor | 0) * CIDADE.mercado.tecido) / 24, C.arm.tecido || 0, livre > 0 ? livre / pt : 0);
    if (q > 0) { C.arm.tecido = r2(C.arm.tecido - q); venderPovo(C, 'tecido', q); } }
  // os soldados (CIDADE.gastos.soldado): as barras de ferro da hora saem do armazém (chave metal); sem elas, C.sm conta as
  // horas e o Capitão avisa
  { const metalH = ferroSoldados(C, era) / 24, tem = C.arm.metal || 0;
    if (metalH > 0) { if (tem + 1e-9 < metalH) C.sm = (C.sm | 0) + 1; else delete C.sm; C.arm.metal = r2(Math.max(0, tem - metalH)); } else delete C.sm; }
  for (const k of Object.keys(C.arm)) if (!C.arm[k]) delete C.arm[k];
  // --- Satisfação (CIDADE.satisfacao; no código, C.ale): as 4 partes, depois anda até a soma
  const Sf = CIDADE.satisfacao, tipos = CIDADE.comidas.filter((k) => (C.arm[k] || 0) >= 1).length;
  const desemp = Em.trab > 0 ? Em.sem / Em.trab : 0; // a parte de quem trabalha que está sem vaga (CIDADE.empregos)
  const sp = [
    (comeu ? Sf.comida.comeu : 0) + (comidaTotal() >= precisaComida * Sf.guardadaDias ? Sf.comida.guardada : 0) + (tipos >= CIDADE.comidas.length ? Sf.comida.variedade : 0),
    (C.mor <= Ef.abrigo ? Sf.moradia.casa : 0) + (frio ? 0 : Sf.moradia.lenha),
    C.atr > 0 ? 0 : (Sf.emprego.find(([d]) => desemp <= d) || [0, 0])[1], // salário atrasado: a parte do emprego zera
    Math.min(Sf.diversaoMax, Ef.alegria + (C.agrado > C.t ? CIDADE.pedidos.agrado : 0)),
  ];
  let alvo = sp.reduce((a, n) => a + n, 0);
  if (!comeu) alvo = Math.min(alvo, Sf.fomeMax);
  if (frio) alvo = Math.min(alvo, Sf.frioMax);
  alvo = Math.max(0, Math.min(100, alvo));
  C.sp = sp; C.alvo = alvo;
  C.ale = r2(C.ale < alvo ? Math.min(alvo, C.ale + Sf.passoH) : Math.max(alvo, C.ale - Sf.passoH));
  // --- moradores: a Satisfação faz a população andar devagar (cresce / perde por hora); entre as faixas fica parada
  let antes = C.mor;
  C.fome = comeu ? 0 : C.fome + 1; // horas com fome (o Intendente avisa)
  const ganha = (Sf.cresce.find(([n]) => C.ale >= n) || [0, 0])[1], perde = (Sf.perde.find(([n]) => C.ale < n) || [0, 0])[1];
  const cabe = Math.min(teto, Ef.abrigo);
  if (ganha > 0 && C.mor < cabe) {
    C.foge = 0; C.cresce += ganha;
    while (C.cresce >= 1 && C.mor < cabe) { C.cresce -= 1; C.mor++; }
    if (C.mor >= cabe) C.cresce = 0;
  } else if (perde > 0) {
    C.cresce = 0; C.foge += perde;
    while (C.foge >= 1) { C.foge -= 1; if (C.mor > Sf.minimo) C.mor--; }
  } else { C.cresce = 0; C.foge = 0; }
  if (C.mor > Ef.abrigo && C.mor > 0) C.mor--; // sem teto (casa em ruína, casa derrubada, povo migrado sem casa): um vai embora por hora
  if (C.mor > teto) C.mor = teto; // a Era caiu (não acontece hoje) ou o teto mudou
  return C.mor !== antes;
}

// o que tem em volta da cidade (até VIZINHO m): o peso de cada recurso para o líder bot escolher a especialização
const VIZINHO = 150;
export function vizinhancaCidade(x, z) {
  const perto = (o, r = VIZINHO) => Math.abs(o.x - x) < r && Math.abs(o.z - z) < r && Math.hypot(o.x - x, o.z - z) < r;
  const P = { comida: 1, madeira: 0, pedra: 0, metal: 0, tecido: 0.5 };
  // madeira: o chão de plantar em volta (2026-12-19: sem árvore nativa, a lenha vem do plantio); 2 mil quadrados = 1
  { const Q = PLANTIO.quadrado, N = Math.ceil(VIZINHO / Q), ci = Math.floor(x / Q), ck = Math.floor(z / Q);
    for (let a = -N; a <= N; a++) for (let b = -N; b <= N; b++) if (a * a + b * b <= N * N && chaoDePlantar(ci + a, ck + b)) P.madeira += 1 / 2000; }
  for (const v of MAPA_CLAREIRA.veios || []) if (perto(v)) { if (v.tipo === 'pedra') P.pedra += 1; else P.metal += 1.5; }
  for (const c of MAPA_CLAREIRA.caca || []) if (perto(c)) P.comida += 3;
  for (const L of MAPA_CLAREIRA.lagos || []) if (perto(L, VIZINHO + (L.r || 0))) P.comida += 3;
  return P;
}
// a cidade não fica em cima de veio (André 2026-12-17: "nunca em cima de ferro, cobre ou pedra"; árvore pode)
const semVeio = (x, z, r = CLA.base.pegada) => !(MAPA_CLAREIRA.veios || []).some((v) => Math.abs(v.x - x) < r && Math.abs(v.z - z) < r);

export const raioCidade = (B) => CIDADE.raio[eraCidade(B)];
const chaoEm = (x, z) => Math.max(0, alturaMontanha(x, z));
// por que o prédio t não pode ficar em (lx, lz) girado r (lx, lz a partir do centro da cidade B) ('' = pode). Mesma conta
// para o jogador (o app mostra a sombra verde ou vermelha com ela) e para o líder bot
// auto: o servidor pondo sozinho o prédio fixo (o Armazém, garantirArmazem): vale até com a Casa do Governador em obra
export function motivoPredio(B, t, lx, lz, r = 0, sem = -1, auto = false) {
  const T = CIDADE.predios[t]; if (!T) return 'Prédio desconhecido';
  const C = B.cidade, era = eraCidade(B);
  if (T.fixo && sem < 0 && !auto) return `${T.nome}: já vem com a cidade (mude de lugar com Mover)`;
  if (C?.gov && !auto) return 'Termine a Casa do Governador primeiro';
  if ((T.era || 1) > era) return `${T.nome}: só a partir da Era ${CIDADE.eras[T.era].nome}`;
  if ((C?.pr?.length || 0) >= CIDADE.predioMax && sem < 0) return 'A cidade já tem prédios demais';
  if (T.unico && (C?.pr || []).some((o, i) => o.t === t && i !== sem)) return `A cidade já tem um ${T.nome}`; // o Totem: um por cidade
  const R = retPredio(B.x, B.z, { t, lx, lz, r }), raio = raioCidade(B);
  for (const [px, pz] of [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1]]) if (Math.hypot(px - B.x, pz - B.z) > raio) return `Fora da terra da cidade (${raio} m do centro)`;
  const cruza = (A, o, f = 0) => A.x0 < o.x1 + f && A.x1 > o.x0 - f && A.z0 < o.z1 + f && A.z1 > o.z0 - f;
  if (cruza(R, retGovernador(B.x, B.z))) return 'Em cima da Casa do Governador';
  { const F = retForjaCidade(B); if (F && cruza(R, F)) return 'Em cima da forja do clã'; }
  for (const [i, o] of (C?.pr || []).entries()) if (i !== sem && cruza(R, retPredio(B.x, B.z, o), 1)) return 'Em cima de outro prédio';
  for (const v of MAPA_CLAREIRA.veios || []) if (v.x > R.x0 - 1.5 && v.x < R.x1 + 1.5 && v.z > R.z0 - 1.5 && v.z < R.z1 + 1.5) return 'Em cima de um veio de minério';
  for (const o of MAPA_CLAREIRA.rochas || []) if (o.x > R.x0 - 2 && o.x < R.x1 + 2 && o.z > R.z0 - 2 && o.z < R.z1 + 2) return 'Tem pedra grande no meio';
  const alt = [];
  for (const [px, pz] of [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1], [(R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2]]) {
    if (!territorioDe(px, pz)) return 'Aqui é água';
    alt.push(chaoEm(px, pz));
  }
  if (Math.max(...alt) - Math.min(...alt) > CIDADE.inclina) return 'O chão é torto demais aqui';
  return '';
}
// por que a forja do clã não pode ficar em (lx, lz) (André 2026-12-19: "deveria poder colocar em qualquer lugar da cidade"):
// as mesmas contas do prédio (terra da cidade, Casa do Governador, outros prédios, veio, pedra grande, água, chão torto), com o
// telheiro de 7 x 7 m (retForjaCidade). O Baú e a Mesa do Clã no lugar de sempre também contam
export function motivoForjaCidade(B, lx, lz) {
  const R = { x0: B.x + lx - 3.5, z0: B.z + lz - 3.5, x1: B.x + lx + 3.5, z1: B.z + lz + 3.5 }, raio = raioCidade(B), G = CIDADE.governador;
  for (const [px, pz] of [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1]]) if (Math.hypot(px - B.x, pz - B.z) > raio) return `Fora da terra da cidade (${raio} m do centro)`;
  const cruza = (A, o, f = 0) => A.x0 < o.x1 + f && A.x1 > o.x0 - f && A.z0 < o.z1 + f && A.z1 > o.z0 - f;
  if (cruza(R, retGovernador(B.x, B.z))) return 'Em cima da Casa do Governador';
  for (const o of (B.cidade?.pr || [])) if (cruza(R, retPredio(B.x, B.z, o), 1)) return 'Em cima de um prédio da cidade';
  const ponto = (q, w, d) => ({ x0: B.x + q[0] - w, z0: B.z + q[1] - d, x1: B.x + q[0] + w, z1: B.z + q[1] + d });
  if (!B.bauSolto && cruza(R, ponto(G.bau, 1, 0.7), 0.5)) return 'Em cima do Baú do Clã';
  if (!B.mesaSolta && !CIDADE.mesaNaTaverna && cruza(R, ponto(G.mesa, 1.9, 0.7), 0.5)) return 'Em cima da Mesa do Clã';
  for (const v of MAPA_CLAREIRA.veios || []) if (v.x > R.x0 - 1.5 && v.x < R.x1 + 1.5 && v.z > R.z0 - 1.5 && v.z < R.z1 + 1.5) return 'Em cima de um veio de minério';
  for (const o of MAPA_CLAREIRA.rochas || []) if (o.x > R.x0 - 2 && o.x < R.x1 + 2 && o.z > R.z0 - 2 && o.z < R.z1 + 2) return 'Tem pedra grande no meio';
  const alt = [];
  for (const [px, pz] of [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1], [(R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2]]) {
    if (!territorioDe(px, pz)) return 'Aqui é água';
    alt.push(chaoEm(px, pz));
  }
  if (Math.max(...alt) - Math.min(...alt) > CIDADE.inclina) return 'O chão é torto demais aqui';
  return '';
}
const custoTxt = (c) => Object.entries(c).map(([k, n]) => `${n} ${k}`).join(', ');

// ---------- comércio entre cidades (parte 9) ----------
// o que a cidade tem de um recurso do comércio: comida = os tipos do celeiro somados (em dias de comida do povo)
export function estoqueCidade(C, r) {
  if (r === 'comida') return CIDADE.comidas.reduce((s, k) => s + (C.arm[k] || 0), 0);
  return C.arm[r] || 0;
}
// o fator do preço dessa cidade para o recurso r: caro (falta) até barato (sobra, no cheio ou mais)
export function fatorPrecoCidade(C, r) {
  const M = CIDADE.comercio, e = estoqueCidade(C, r);
  const cheio = r === 'comida' ? Math.max(1, M.cheio.comida * Math.max(1, C.mor) * CIDADE.comida) : M.cheio.outros;
  return Math.round((M.caro - (M.caro - M.barato) * Math.min(1, e / cheio)) * 100) / 100;
}
// quanto a cidade paga por uma Carga do recurso r
export const precoCargaCidade = (C, r) => Math.round(CIDADE.comercio.preco[r] * CIDADE.comercio.carga * fatorPrecoCidade(C, r));
// a carga sai do armazém (comida: do tipo que mais tem primeiro); false se não tem
function tirarDoArmazem(C, r, n) {
  if (estoqueCidade(C, r) < n) return false;
  if (r !== 'comida') { C.arm[r] -= n; return true; }
  while (n > 0) { const k = CIDADE.comidas.slice().sort((a, b) => (C.arm[b] || 0) - (C.arm[a] || 0))[0], q = Math.min(n, Math.ceil(n / CIDADE.comidas.length), C.arm[k] || 0); if (q <= 0) return false; C.arm[k] -= q; n -= q; }
  return true;
}
// lugar no armazém para receber n de r (comida: repartida entre os tipos)
function porNoArmazem(C, r, n, cap) {
  if (r !== 'comida') { if ((C.arm[r] || 0) + n > cap) return false; C.arm[r] = (C.arm[r] || 0) + n; return true; }
  const ks = CIDADE.comidas, livre = ks.reduce((s, k) => s + Math.max(0, cap - (C.arm[k] || 0)), 0); if (livre < n) return false;
  while (n > 0) { const k = ks.slice().sort((a, b) => (C.arm[a] || 0) - (C.arm[b] || 0))[0], q = Math.min(n, Math.max(1, Math.ceil(n / ks.length)), cap - (C.arm[k] || 0)); C.arm[k] = (C.arm[k] || 0) + q; n -= q; }
  return true;
}

export const Cidade = {
  // o cofre de um clã pela chave da base: { tem, pagar(n), receber(n), log(txt, v) } ou null (líder de jogador fora do jogo)
  cofreDaCidade(B) {
    if (!B) return null;
    if (String(B.k).startsWith('n')) {
      const E = this.clasNpc?.[String(B.k).slice(1)]; if (!E) return null;
      return { tem: E.cofre | 0, pagar: (n) => ((E.cofre | 0) >= n ? ((E.cofre -= n), true) : false), receber: (n) => { E.cofre = (E.cofre | 0) + n; }, log: (t, v) => E.log && this.logCla?.(E, t, v) };
    }
    const j = [...(this.jogadores?.values?.() || [])].find((o) => !o.bot && o.conta === B.dono && o.prog?.cla), c = j?.prog?.cla; if (!c) return null;
    return { tem: c.cofre | 0, pagar: (n) => ((c.cofre | 0) >= n ? ((c.cofre -= n), (j.progSujo = true), true) : false), receber: (n) => { c.cofre = (c.cofre | 0) + n; j.progSujo = true; }, log: (t, v) => Array.isArray(c.log) && this.logCla?.(c, t, v) };
  },
  // os Totens das cidades prontos e inteiros (CIDADE.predios.totem; André 2026-12-19): destinos de teleporte para a raça da
  // cidade (Simulacao.irTotem). id 'c:' + chave da base
  totensCidade() {
    const l = [];
    for (const B of Object.values(this.basesCla || {})) {
      const C = B.cidade; if (!C || C.gov) continue;
      const p = (C.pr || []).find((o) => o.t === 'totem' && !(o.obra > 0) && !ruina(o)); if (!p || !comGente(C, 'totem')) continue; // sem guarda o Totem fica fechado
      l.push({ id: 'c:' + B.k, nome: `Cidade ${B.n}`, x: B.x + p.lx, z: B.z + p.lz, raca: B.raca || 'chama', k: B.k, cidade: 1 });
    }
    return l;
  },
  // os que recebem quem é da raça `raca` (a mesma regra do irTotem: só a mesma raça vai até um Totem da cidade)
  totensCidadeDe(raca) { return this.totensCidade().filter((t) => t.raca === raca); },
  // a taxa para ir de `de` ao totem da cidade t: o preço pela distância dos totens (taxaTotem), que vai para o cofre do clã
  // dono; o próprio clã vai de graça
  taxaTotemCidade(j, de, t) { return this.baseDe?.(j)?.k === t.k ? 0 : taxaTotem(de, t); },
  // a base cuja Casa do Governador está a até perto m de (x, z)
  cidadePerto(x, z) {
    const P = CIDADE.comercio.perto;
    return Object.values(this.basesCla || {}).find((B) => B.cidade && Math.hypot(B.x - x, B.z - z) <= P) || null;
  },
  // Fazer uma Carga da cidade (pack acao 'cidadeCarga', { r }): o líder, na Casa do Governador da cidade dele, com as costas livres
  fazerCargaCidade(j, r, aviso) {
    const p = j.prog, B = this.baseDe?.(j), C = B && this.cidadeDe(B), M = CIDADE.comercio;
    if (!C) return aviso('Só o líder faz carga, na Casa do Governador da cidade dele');
    if (!CIDADE.recursos.includes(r)) return;
    if (Math.hypot(B.x - j.x, B.z - j.z) > M.perto) return aviso('Chegue perto da Casa do Governador');
    if (C.gov) return aviso('Termine a Casa do Governador primeiro');
    if (p.pack) return aviso('Suas costas já têm um pack');
    if (j.veiculo) return aviso('Desça do veículo primeiro');
    if (!tirarDoArmazem(C, r, M.carga)) return aviso(`O armazém não tem ${M.carga} de ${r}`);
    p.pack = { k: 'cid_' + r, ox: Math.round(B.x), oz: Math.round(B.z), ra: this.racaDe?.(j) || 'chama', cb: B.k };
    j.montado = null; j.progSujo = true; this.salvarBases?.(); this.avisarBases?.();
    aviso(`Carga de ${r} nas costas (${M.carga}). Venda na Casa do Governador de outra cidade da sua raça`);
    this.evento?.({ t: 'pack', para: j.id, acao: 'fez', k: 'cid_' + r });
    return this.avisarProg?.(j);
  },
  // a taverna pronta (cidade viva parte 4) com o taverneiro a até CIDADE.taverna.perto m de (x, z): { B, C, p } ou null
  tavernaPerto(x, z) {
    const T = CIDADE.predios.taverna, [tx, tz] = T?.dentro?.taverneiro || [0, 0];
    for (const B of Object.values(this.basesCla || {})) {
      const C = B.cidade; if (!C || Math.hypot(B.x - x, B.z - z) > 80) continue;
      if (!comGente(C, 'taverna')) continue; // sem cozinheiro a taverna não serve (CIDADE.empregos)
      for (const p of C.pr || []) {
        if (p.t !== 'taverna' || p.obra > 0 || ruina(p)) continue;
        const [qx, qz] = naPeca({ x: B.x + p.lx, z: B.z + p.lz, ry: (p.r | 0) * Math.PI / 2 }, tx, tz);
        if (Math.hypot(qx - x, qz - z) <= CIDADE.taverna.perto) return { B, C, p };
      }
    }
    return null;
  },
  // o NPC de ofício de um prédio da cidade (CIDADE.predios[].funcao/npc: a Ferraria e a Vendinha, André 2026-12-19) a até m
  // metros de (x, z), pronto, inteiro e com gente: { B, C, p } ou null. Vale para qualquer um, de qualquer clã
  oficioCidadePerto(x, z, funcao, m) {
    for (const B of Object.values(this.basesCla || {})) {
      const C = B.cidade; if (!C || Math.hypot(B.x - x, B.z - z) > 80) continue;
      let Em = null;
      for (const p of C.pr || []) {
        const T = CIDADE.predios[p.t]; if (T?.funcao !== funcao || p.obra > 0 || ruina(p)) continue;
        const [qx, qz] = naPeca({ x: B.x + p.lx, z: B.z + p.lz, ry: (p.r | 0) * Math.PI / 2 }, T.npc[0], T.npc[1]);
        if (Math.hypot(qx - x, qz - z) > m) continue;
        if (comGente(C, p.t, Em ||= empregosCidade(C))) return { B, C, p };
      }
    }
    return null;
  },
  // os bancos da cidade (praça e taverna prontas, cidade viva parte 4): [{ x, z, ry }] no mundo; quem senta olha para ry
  bancosCidade(B) {
    const l = [];
    for (const p of B.cidade?.pr || []) {
      const T = CIDADE.predios[p.t]; if (!T || p.obra > 0 || ruina(p)) continue;
      const P = { x: B.x + p.lx, z: B.z + p.lz, ry: (p.r | 0) * Math.PI / 2 };
      for (const [mm, qx, qz, qry] of [...(T.bancos || []), ...(T.dentro?.moveis || [])]) {
        if (mm === 'banco') { const [x, z] = naPeca(P, qx, qz); l.push({ x, z, ry: P.ry + qry }); }
        if (mm === 'mesa') { const [mx, mz] = naPeca(P, qx, qz), M = { x: mx, z: mz, ry: P.ry + qry }; for (const [a, b, f] of CIDADE.sentar.mesa) { const [x, z] = naPeca(M, a, b); l.push({ x, z, ry: M.ry + f, mesa: 1 }); } } // os bancos da mesa, de frente para o tampo
        if (mm === 'mesa_cla') { const [mx, mz] = naPeca(P, qx, qz); for (const L of lugaresMesa({ x: mx, z: mz, ry: P.ry + qry })) l.push({ x: L.x, z: L.z, ry: L.ry, mesa: 1 }); } // a Mesa do Clã na Taverna: os 8 lugares do jantar
      }
    }
    return l;
  },
  // Sentar no banco mais perto (pack acao 'cidadeSentar'; r 'sai' = levantar): o app põe o herói sentado (jantar.gd, o mesmo
  // jeito da Mesa do Clã) e os outros veem kk_banco. Andar para longe levanta (passoBanco)
  sentarCidade(j, r, aviso) {
    if (r === 'sai') { if (j.banco) { j.banco = null; this.evento?.({ t: 'jantarSentar', para: j.id, sai: 1 }); } return; }
    if (j.veiculo || j.montado || j.mesaSent) return aviso('Desça primeiro');
    let melhor = null, d0 = CIDADE.sentar.perto;
    for (const B of Object.values(this.basesCla || {})) {
      if (!B.cidade || Math.hypot(B.x - j.x, B.z - j.z) > 80) continue;
      for (const b of this.bancosCidade(B)) {
        const d = Math.hypot(b.x - j.x, b.z - j.z);
        if (d < d0 && ![...(this.jogadores?.values?.() || [])].some((o) => o !== j && o.banco && Math.hypot(o.banco.x - b.x, o.banco.z - b.z) < 0.3)) { melhor = b; d0 = d; }
      }
    }
    if (!melhor) return aviso('Chegue perto de um banco livre');
    j.banco = { x: melhor.x, z: melhor.z, ry: +melhor.ry.toFixed(3), ...(melhor.mesa ? { mesa: 1 } : {}) };
    this.evento?.({ t: 'jantarSentar', para: j.id, x: j.banco.x, z: j.banco.z, ry: j.banco.ry, banco: melhor.mesa ? 2 : 1 });
  },
  // sentado no banco: levanta se morreu ou saiu de perto (a cada passo do jogador, simulacao.js)
  passoBanco(j) {
    if (j.banco && (j.morto || Math.hypot(j.banco.x - j.x, j.banco.z - j.z) > CIDADE.sentar.solta)) { j.banco = null; this.evento?.({ t: 'jantarSentar', para: j.id, sai: 1 }); }
    if (j.banco) j.anim = j.banco.mesa ? 'kk_sentado' : 'kk_banco'; // na mesa: as mãos no tampo, como na Mesa do Clã
  },
  // Comer na taverna (pack acao 'cidadeTaverna', { r: prato }): o taverneiro faz o prato com a comida do armazém da cidade.
  // Quem é do clã dono não paga; quem é de fora paga o ouro para o cofre da cidade. A reserva dos moradores não se vende
  comerTaverna(j, k, aviso) {
    const V = CIDADE.taverna, R = V.pratos[k]; if (!R || !ITENS[k]) return;
    const t = this.tavernaPerto(j.x, j.z); if (!t) return aviso('Chegue perto do taverneiro');
    const { B, C } = t, p = j.prog;
    for (const [r, n] of Object.entries(R)) if ((C.arm[r] | 0) < n) return aviso(`A taverna está sem ${r}: o armazém da cidade não tem`);
    const reserva = Math.ceil(C.mor * CIDADE.comida * V.reserva), usa = Object.values(R).reduce((a, n) => a + n, 0);
    if (estoqueCidade(C, 'comida') - usa < reserva) return aviso('A comida que sobra é dos moradores: a cidade precisa encher o armazém');
    const dono = this.baseDe?.(j) === B, preco = dono ? 0 : Math.ceil(ITENS[k].venda * V.paga);
    const cofre = preco ? this.cofreDaCidade(B) : null;
    if (preco && !cofre) return aviso('O dono da taverna não está no jogo: ela só serve o clã dele agora');
    if (preco && (p.ouro | 0) < preco) return aviso(`O prato custa ${preco} de ouro`);
    if (!guardar(p.mochila, { k, n: 1 })) return aviso('Mochila cheia');
    for (const [r, n] of Object.entries(R)) C.arm[r] -= n;
    if (preco) { p.ouro -= preco; cofre.receber(preco); }
    j.progSujo = true; this.salvarBases?.(); this.avisarBases?.();
    aviso(preco ? `${ITENS[k].nome} (${preco} de ouro para a cidade)` : `${ITENS[k].nome}: a cidade serve o clã de graça`);
    return this.avisarProg?.(j);
  },
  // Vender a Carga das costas na Casa do Governador de outra cidade (pack acao 'cidadeVender'): o cofre dela paga o preço
  // dela; o ouro vai para o cofre da cidade de origem (se quem leva é o líder dela) ou para a bolsa de quem leva
  venderCargaCidade(j, aviso) {
    const p = j.prog, pk = p.pack, PK = pk && PACKS_CIDADE[pk.k];
    if (!PK) return aviso('Traga uma Carga da cidade nas costas');
    const T = this.cidadePerto(j.x, j.z); if (!T) return aviso('Chegue perto da Casa do Governador de outra cidade');
    if (T.k === pk.cb) return aviso('Essa carga saiu daqui: venda em outra cidade');
    if ((T.raca || 'chama') !== (pk.ra || 'chama')) return aviso('Geada e Chama não comerciam');
    const CT = this.cidadeDe(T); if (!CT || CT.gov) return aviso('Essa cidade ainda está construindo a Casa do Governador');
    const pagador = this.cofreDaCidade(T); if (!pagador) return aviso('O líder dessa cidade não está no jogo: ela não pode comprar agora');
    const r = PK.cidade, preco = precoCargaCidade(CT, r), M = CIDADE.comercio;
    if (pagador.tem < preco) return aviso(`O cofre dessa cidade não tem ${preco} de ouro`);
    const cap = CIDADE.armazem * eraCidade(T) * (1 + efeitosPredios(CT).armazem);
    if (!porNoArmazem(CT, r, M.carga, cap)) return aviso('O armazém dessa cidade está cheio');
    pagador.pagar(preco);
    const origem = this.basesCla?.[pk.cb], minha = this.baseDe?.(j), cofreO = origem && minha === origem ? this.cofreDaCidade(origem) : null;
    if (cofreO) cofreO.receber(preco); else p.ouro = (p.ouro || 0) + preco;
    p.pack = null; j.progSujo = true;
    pagador.log(`Comprou ${M.carga} de ${r} (${j.nome || 'carga'})`, -preco);
    cofreO?.log(`Vendeu ${M.carga} de ${r} para ${T.n || 'outra cidade'}`, preco);
    this.salvarBases?.(); this.avisarBases?.();
    this.evento?.({ t: 'pack', para: j.id, acao: 'entregou', k: pk.k, ouro: preco });
    aviso(cofreO ? `Carga vendida para ${T.n || 'a cidade'}: +${preco} de ouro no cofre do clã` : `Carga vendida para ${T.n || 'a cidade'}: +${preco} de ouro`);
    return this.avisarProg?.(j);
  },
  // a caravana do líder (shared/caravana.js): faz uma Carga do recurso de pk ('cid_' + r) com o armazém da cidade da
  // ponta A, nas costas dele. '' = feito; senão o motivo
  fazerCargaCaravana(j, A, k) {
    const B = this.basesCla?.[A.cidade], C = B?.cidade, r = String(k).slice(4), M = CIDADE.comercio;
    if (!C || C.gov || !CIDADE.recursos.includes(r)) return 'sem cidade';
    if (j.prog.pack) return 'costas cheias';
    if (!tirarDoArmazem(C, r, M.carga)) return 'armazém sem ' + r;
    j.prog.pack = { k, ox: Math.round(B.x), oz: Math.round(B.z), ra: B.raca || 'chama', cb: B.k };
    j.montado = null; j.progSujo = true; this.salvarBases?.();
    return '';
  },
  // a caravana entrega a Carga na cidade da ponta P: o cofre dela paga, o ouro vai para o cofre do clã (E), como o pack
  venderCargaCaravana(j, L, E, K, P) {
    const p = j.prog, pk = p.pack, PK = pk && PACKS_CIDADE[pk.k], T = this.basesCla?.[P.cidade], CT = T?.cidade;
    const solta = () => { this.packNoChao?.(pk, j.x + 0.8, j.z + 0.8); p.pack = null; j.progSujo = true; }; // não deu: larga do lado
    if (!PK || !CT || CT.gov || T.k === pk.cb || (T.raca || 'chama') !== (pk.ra || 'chama')) return solta();
    const pagador = this.cofreDaCidade(T), r = PK.cidade, preco = precoCargaCidade(CT, r), M = CIDADE.comercio;
    const cap = CIDADE.armazem * eraCidade(T) * (1 + efeitosPredios(CT).armazem);
    if (!pagador || pagador.tem < preco || !porNoArmazem(CT, r, M.carga, cap)) return solta();
    pagador.pagar(preco); pagador.log(`Comprou ${M.carga} de ${r} (${L.nome || 'caravana'})`, -preco);
    E.cofre = (E.cofre | 0) + preco; K.entregues++; K.ouro = (K.ouro | 0) + preco;
    p.pack = null; if (j.ia) j.ia.packDe = null; j.progSujo = true; L.progSujo = true;
    this.salvarBases?.(); this.avisarBases?.();
  },
  // a cidade da base B (cria na hora para a base antiga: Clã Nv X vira Era X, começa com o teto da Era anterior)
  cidadeDe(B) {
    if (!B) return null;
    if (!B.cidade) {
      const era = eraCidade(B);
      B.cidade = lerCidade({ mor: era > 1 ? CIDADE.eras[era - 1].teto : CIDADE.inicio, arm: { ...CIDADE.comeco } });
    }
    const C = B.cidade;
    if (B.raca === 'geada') C.rc = 'geada'; else delete C.rc; // a raça (a Geada queima mais lenha, CIDADE.gastos.lenhaRaca)
    const n = this.soldadosDaCidade?.(B); if (n != null) { if (n > 0) C.sold = n; else delete C.sold; } // dono fora do jogo: fica o último
    return C;
  },
  // a cidade do clã de um corpo (jogador ou bot, a mesma regra): o jogador, a dele; o recruta de jogador, a do líder; o membro
  // ou líder de clã bot, a do clã. null = sem clã ou sem cidade
  cidadeDoCorpo(j) {
    if (!j) return null;
    if (!j.bot) return this.baseDe?.(j) || null;
    const x = this.amigoIaDe?.(j), K = x && this.claDoRecruta?.(x); if (!K) return null; // o clã de qualquer bot (shared/cla.js), sem olhar o tipo
    if (K.C) return this.baseDoClaNpc?.(K.C) || null;
    const k = K.conta != null && this.chaveBase?.({ conta: K.conta }); return (k && this.basesCla?.[k]) || null;
  },
  // o Bônus da cidade de cada corpo (CIDADE.bonus): de minuto em minuto, igual para jogador e bot. Mudou: refaz os números
  // (aplicarStatus soma j.cidB) e avisa o jogador
  bonusCidadesPasso() {
    for (const j of [...(this.jogadores?.values?.() || [])]) {
      const B = this.cidadeDoCorpo(j), C = B?.cidade, b = C && !C.gov ? bonusCidade(C, eraCidade(B)) : [0, 0];
      const novo = b[0] || b[1] ? [b[0], b[1], b[0] < 0 ? motivoSatisfacao(C) : ''] : null; // [dano/defesa/vida, crítico, por que a moral está baixa]
      if (String(novo) === String(j.cidB || null)) continue;
      if (novo) j.cidB = novo; else delete j.cidB;
      this.aplicarStatus?.(j);
      if (!j.bot) this.avisarProg?.(j);
    }
  },
  // os soldados que a cidade sustenta (CIDADE.gastos.soldado): os recrutas do clã dono (prog.cla.m do jogador no jogo; E.m do
  // clã bot). null = não dá para saber agora (o jogador saiu)
  soldadosDaCidade(B) {
    if (!B?.k) return null;
    if (String(B.k)[0] === 'n') { const E = this.clasNpc?.[String(B.k).slice(1)]; return E ? (E.m || []).length : null; }
    for (const j of this.jogadores?.values?.() || []) if (!j.bot && j.conta === B.dono && j.prog?.cla) return (j.prog.cla.m || []).length;
    return null;
  },
  // o líder entrou agora? (a base do clã bot nunca dorme: o líder bot está sempre no mundo)
  donoCidadeOn(B) {
    if (B.k[0] === 'n') return true;
    for (const j of this.jogadores.values()) if (!j.bot && j.conta === B.dono) return true;
    return false;
  },
  // construção na hora da conta de teste do André (CONTA_TESTE.cidadeJa, André 2026-12-19: "tudo que for da cidade deixa
  // Instant... quando eu quiser jogar normal eu desfaço"): com ele no jogo, a Casa do Governador com o material entregue e
  // toda obra (e mudança de lugar) sem material faltando ficam prontas na hora. Os outros jogadores e os bots: tempo normal
  // toda cidade tem o Armazém (CIDADE.predios.armazem, André 2026-12-19): a que ainda não tem ganha um no primeiro lugar livre em
  // volta da Casa do Governador (do lado, de frente para o centro). Pronto na hora e de graça; true = pôs agora
  garantirArmazem(B) {
    const C = B?.cidade; if (!C || !CIDADE.predios.armazem || C.pr.some((p) => p.t === 'armazem')) return false;
    const raio = raioCidade(B), sem = (lx, lz, r) => !motivoPredio(B, 'armazem', lx, lz, r, -1, true) && !this.predioNasPecas?.(B, retPredio(B.x, B.z, { t: 'armazem', lx, lz, r }));
    for (let d = 20; d <= raio; d += 2) { // a 20 m: sobra uma rua entre a Casa do Governador e as caixas da frente
      const n = Math.max(12, Math.round(2 * Math.PI * d / 3));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI, lx = Math.round(Math.cos(a) * d), lz = Math.round(Math.sin(a) * d), r = portaParaCentro(lx, lz);
        if (!sem(lx, lz, r)) continue;
        C.pr.push({ t: 'armazem', lx, lz, r });
        this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.avisarBases?.();
        return true;
      }
    }
    return false;
  },
  obrasJa(B) {
    if (!CONTA_TESTE.cidadeJa || B.k[0] === 'n' || !B.cidade) return false;
    if (![...(this.jogadores?.values?.() || [])].some((j) => !j.bot && j.testador && j.conta === B.dono)) return false;
    const C = B.cidade; let feito = false;
    if (C.gov?.fim) { this.govPronta(B); feito = true; }
    for (const p of C.pr || []) if (p.obra > 0 && !faltaObra(p)) { delete p.obra; delete p.mv; delete p.f; feito = true; }
    if (feito) { this.salvarBases?.(); this.avisarBases?.(); }
    return feito;
  },
  // de minuto em minuto (o passo do clã em simulacao.js): as horas que passaram, até CIDADE.offlineH depois do líder sair
  passoCidades(agora = Date.now()) {
    let salvar = false;
    for (const B of Object.values(this.basesCla || {})) {
      const C = this.cidadeDe(B);
      if (this.garantirArmazem(B)) salvar = true;
      this.obrasJa(B);
      if (this.donoCidadeOn(B)) C.on = agora;
      if (C.ouro > 0) { const cf = this.cofreDaCidade(B); if (cf) { cf.receber(C.ouro); delete C.ouro; salvar = true; } } // os cavalos vendidos com o dono fora
      const ate = Math.min(agora, C.on + CIDADE.offlineH * HORA);
      if (C.gov) { // a Casa do Governador em obra: a cidade ainda não tem gente (a obra termina mesmo com o líder fora)
        C.t = Math.max(C.t, ate);
        if (C.gov.fim && C.gov.fim <= agora) { this.govPronta(B); salvar = true; }
        continue;
      }
      if (this.sementesFazendas(B)) { salvar = true; this.avisarBases?.(); } // a semente deixada no Armazém vale já (não espera a hora)
      if (ate - C.t < HORA) { if (ate < C.t) C.t = ate; continue; } // de hora em hora; dormindo: o relógio para
      const era = eraCidade(B), zona = zonaCidade(B.x, B.z);
      let n = Math.floor((ate - C.t) / HORA);
      if (n > CIDADE.offlineH) { C.t = ate - CIDADE.offlineH * HORA; n = CIDADE.offlineH; } // servidor parado muito tempo: só as últimas 48 h
      const gente0 = JSON.stringify(gentePredios(C));
      const ouro0 = this.carteiraCidade(B).tem(); C.cx = ouro0; // o ouro do líder entra nas horas da cidade (salários e vendas)
      for (let i = 0; i < n; i++) {
        this.sementesFazendas(B); // os fazendeiros pegam a semente da hora no Baú do Clã
        horaCidade(C, era, zona); C.t += HORA;
        if (pedidoHora(C, era, C.t)) C.pronto = 1; // o pedido mudou: o app mostra o novo
      }
      this.acertarCarteira(B, (C.cx || 0) - ouro0); delete C.cx; // a diferença (vendas - salários) vai para o ouro do líder
      if (JSON.stringify(gentePredios(C)) !== gente0) C.pronto = 1; // mudou quem trabalha onde: os bonequinhos em cima dos prédios mudam
      if (String(B.k)[0] === 'n') this.governarMercado(B, agora); // a cidade do clã bot: o líder cuida do salário e do preço
      this.alertarCidade(B, era);
      if (C.pronto) { delete C.pronto; this.avisarBases?.(); } // obra pronta: o desenho da base muda
      salvar = true;
    }
    if (this.passoCidadesNpc(agora)) salvar = true;
    if (salvar) this.salvarBases?.();
    this.bonusCidadesPasso(); // o Bônus da cidade (ou a moral baixa) de quem é do clã de cada cidade
  },
  // o aviso novo dos conselheiros vai para o líder (se está no jogo) e para o registro do clã; o mesmo aviso não repete
  alertarCidade(B, era) {
    const txt = alertaCidade(B.cidade, era), chave = txt.replace(/\d+/g, '#'), A = (this._alertaCidade ||= new Map());
    if (A.get(B.k) === chave) return; // as horas que faltam mudam, o aviso é o mesmo
    const antes = A.get(B.k); A.set(B.k, chave);
    if (antes !== undefined) B.cidade.pronto = 1; // o aviso mudou: o app mostra o novo
    if (!txt) return;
    for (const j of this.jogadores?.values?.() || []) {
      if (j.bot || j.conta !== B.dono) continue;
      this.evento?.({ t: 'aviso', para: j.id, texto: txt });
      if (Array.isArray(j.prog?.cla?.log)) this.logCla(j.prog.cla, txt);
    }
  },
  // o líder bot cuidando da cidade (parte do "cuidar do clã"; nenhuma regra nova para os outros bots): põe os pontos de
  // especialização no que tem em volta e, quando a cidade parou na Aldeia por estar na zona segura, muda para a zona de
  // risco mais perto (a mesma mudança do jogador: a 1ª grátis, depois CLA.base.mudar.ouro do cofre e só a cada N dias)
  passoCidadesNpc(agora = Date.now()) {
    let mudou = false;
    for (const C of CLAS_NPC) {
      const E = this.clasNpc?.[C.id], B = this.baseDoClaNpc?.(C); if (!E || !B?.cidade) continue;
      const Cd = B.cidade, era = eraCidade(B), Es = CIDADE.especializacao;
      if (Cd.gov) { if (this.govBotEntrega(B, E, C, agora)) mudou = true; continue; } // primeiro a Casa do Governador
      // especialização: o recurso com mais coisa em volta (que ainda não está no máximo)
      let livres = pontosEra(era) - Object.values(Cd.esp).reduce((s, n) => s + n, 0);
      if (livres > 0) {
        const V = (this.vizCidade ||= {})[B.k]?.x === B.x && this.vizCidade[B.k]?.z === B.z ? this.vizCidade[B.k].P : (this.vizCidade[B.k] = { x: B.x, z: B.z, P: vizinhancaCidade(B.x, B.z) }).P;
        while (livres > 0) {
          const r = CIDADE.recursos.filter((k) => (Cd.esp[k] || 0) < Es.max).sort((a, b) => V[b] / (1 + (Cd.esp[b] || 0)) - V[a] / (1 + (Cd.esp[a] || 0)))[0];
          if (!r) break;
          Cd.esp[r] = (Cd.esp[r] || 0) + 1; livres--; mudou = true;
        }
      }
      if (this.obraBotCidade(B)) mudou = true;
      // mudar para a zona de risco: só quando a cidade já estaria pronta para subir e só a zona segura segura ela
      const S = CIDADE.eras[era].subir, M = CLA.base.mudar;
      if (!S || era < CIDADE.seguraAteEra || zonaCidade(B.x, B.z) !== 'segura' || Cd.mor < S.moradores) continue;
      if ((B.mudou | 0) && B.mudouEm && agora - B.mudouEm < M.dias * DIA) continue;
      if ((B.tentouRisco | 0) > agora) continue; // não achou lugar: tenta de novo mais tarde
      const p = acharLugarBase(B.x, B.z, B.raca, Object.values(this.basesCla).filter((o) => o.k !== B.k), 900, (x, z) => zonaCidade(x, z) !== 'segura' && semVeio(x, z));
      if (!p) { B.tentouRisco = agora + 6 * HORA; continue; }
      const custo = (B.mudou | 0) ? M.ouro : 0, L = this.liderNpc?.(C);
      if (custo && !this.pagarCofreNpc?.(E, L, custo)) continue;
      delete B.tentouRisco;
      this.deslocarBase(B, p.x, p.z);
      B.mudou = (B.mudou | 0) + 1; B.mudouEm = agora;
      if (E.log) this.logCla(E, `A cidade mudou para a zona de risco (${p.x}, ${p.z})` + (custo ? ` (${custo} de ouro)` : ''), -custo);
      this.refazerSolidosLotes?.(); this.avisarBases?.();
      mudou = true;
    }
    return mudou;
  },
  // o que falta na cidade para a Era seguinte (null: nada; o resto do custo é o de hoje, em subirCla)
  faltaEraCidade(B, agora = Date.now()) {
    if (!B) return null;
    const C = this.cidadeDe(B), era = eraCidade(B), S = CIDADE.eras[era].subir; if (!S) return null;
    if (era >= CIDADE.seguraAteEra && zonaCidade(B.x, B.z) === 'segura') return `Na zona segura a cidade só chega até ${CIDADE.eras[CIDADE.seguraAteEra].nome}: mude a cidade para uma zona de risco para crescer`;
    const falta = [];
    if (C.mor < S.moradores) falta.push(`${S.moradores - C.mor} moradores`);
    if (S.comidas && CIDADE.comidas.filter((k) => (C.arm[k] || 0) >= 1).length < S.comidas) falta.push(`${S.comidas} tipos de comida no celeiro`);
    for (const t of S.predios || []) if (!comGente(C, t)) falta.push(`${CIDADE.predios[t].nome.toLowerCase()} pronta e com gente`); // Ferraria e Vendinha (André 2026-12-19)
    return falta.length ? `Para a Era ${CIDADE.eras[era + 1].nome} falta: ${falta.join(', ')}` : null;
  },
  // o quadro da Era no painel da cidade (André 2026-12-19: "o que está faltando, o verdinho o que foi completo e vermelho o
  // que ainda falta... quando ficar tudo verde, apertar um botãozinho"): cada pedido da próxima Era [texto, 1 feito / 0 falta],
  // na ordem e com as mesmas contas de faltaEraCidade. null = última Era
  requisitosEraCidade(B, agora = Date.now()) {
    const C = B && this.cidadeDe(B), era = C ? eraCidade(B) : 0, S = CIDADE.eras[era]?.subir; if (!S) return null;
    const l = [], E = empregosCidade(C);
    l.push([`Moradores ${C.mor}/${S.moradores}`, C.mor >= S.moradores ? 1 : 0]);
    if (S.comidas) { const n = CIDADE.comidas.filter((k) => (C.arm[k] || 0) >= 1).length; l.push([`${S.comidas} tipos de comida no armazém (${Math.min(n, S.comidas)}/${S.comidas})`, n >= S.comidas ? 1 : 0]); }
    for (const t of S.predios || []) l.push([`${CIDADE.predios[t].nome} pronta e com gente`, comGente(C, t, E) ? 1 : 0]);
    if (era >= CIDADE.seguraAteEra) l.push(['Fora da zona segura do começo', zonaCidade(B.x, B.z) === 'segura' ? 0 : 1]);
    return l;
  },
  // quantas vagas ficam abertas no prédio i (acao 'cidadeVagas', { i, t: n }): o resto fica fechado e a gente vai para
  // outro prédio ou fica sem vaga; a produção do prédio é proporcional a quem trabalha
  vagasPredio(B, i, n, aviso) {
    const C = this.cidadeDe(B), p = C?.pr?.[i]; if (!p) return aviso('Esse prédio não existe mais');
    const v = CIDADE.predios[p.t]?.vagas || 0; if (!v) return aviso('Esse prédio não tem vaga de trabalho');
    n = Math.max(0, Math.min(v, n | 0));
    if (n >= v) delete p.q; else p.q = n;
    this.salvarBases?.(); this.avisarBases?.();
    aviso(`${CIDADE.predios[p.t].nome}: ${n} de ${v} vagas abertas`);
  },
  // o governador escolhe o nível de salário (acao 'cidadeSalario', { n }) e o de preço do mercado (acao 'cidadePreco', { n }):
  // índice em CIDADE.mercado.niveis (60% a 150%)
  nivelMercadoCidade(B, campo, n, aviso) {
    const C = this.cidadeDe(B); if (!C) return aviso('O clã ainda não tem cidade');
    const M = CIDADE.mercado, i = Math.round(+n);
    if (!Number.isFinite(i) || i < 0 || i >= M.niveis.length) return aviso('Nível inválido');
    if (i === M.nivel) delete C[campo]; else C[campo] = i;
    this.salvarBases?.(); this.avisarBases?.();
    aviso(`${campo === 'ns' ? 'Salário' : 'Preço do mercado'}: ${Math.round(M.niveis[i] * 100)}%`);
  },
  // o ouro que paga os salários e recebe as vendas do mercado (André 2026-12-20: "o único dinheiro que é descontado é o que
  // tá no baú do Armazém do clã"): o ouro do cofre do clã (o do Baú do Clã, no Armazém); o que o líder saca e leva com ele
  // não entra. No clã bot, o cofre do clã bot. Dono fora do jogo: a conta anda em C.pend (o cofre de quando ele saiu, C.od,
  // é o limite) e acerta no cofre quando ele entra
  carteiraCidade(B) {
    const C = B?.cidade;
    if (String(B?.k)[0] === 'n') { const E = this.clasNpc?.[String(B.k).slice(1)]; return { tem: () => (E?.cofre | 0), mexe: (d) => { if (E) E.cofre = Math.max(0, (E.cofre | 0) + d); } }; }
    const j = [...(this.jogadores?.values?.() || [])].find((o) => !o.bot && o.conta === B?.dono && o.prog?.cla), c = j?.prog?.cla;
    if (c) return { tem: () => Math.max(0, c.cofre | 0), mexe: (d) => { if (d) { c.cofre = Math.max(0, (c.cofre | 0) + d); j.progSujo = true; } } };
    return { tem: () => Math.max(0, (C?.od || 0) + (C?.pend || 0)), mexe: (d) => { if (C && d) C.pend = r2((C.pend || 0) + d); } };
  },
  // passa a conta do mercado para o cofre de verdade: só moeda inteira (a fração fica em C.fr); com o dono no jogo, a conta
  // de quando ele estava fora (C.pend) entra no cofre e C.od guarda o cofre de agora (o limite da próxima saída)
  acertarCarteira(B, d = 0) {
    const C = B.cidade, W = this.carteiraCidade(B), t = (C.fr || 0) + d, n = Math.trunc(t);
    C.fr = r2(t - n); if (!C.fr) delete C.fr;
    if (n) W.mexe(n);
    const j = String(B.k)[0] === 'j' && [...(this.jogadores?.values?.() || [])].find((o) => !o.bot && o.conta === B.dono && o.prog?.cla), c = j?.prog?.cla;
    if (c) {
      if (C.pend) { c.cofre = Math.max(0, (c.cofre | 0) + Math.trunc(C.pend)); j.progSujo = true; delete C.pend; }
      C.od = Math.max(0, c.cofre | 0); if (!C.od) delete C.od;
    }
  },
  // o líder bot como governador (igual a um jogador que cuida, André 2026-12-20: "o líder bot é um jogador normal"): de
  // CIDADE.mercado.bot.de em .de horas olha a conta do dia. Salário atrasado ou no vermelho com o povo comprando tudo:
  // baixa o salário (ou, no mínimo, sobe o preço). Povo sem dinheiro para o básico: sobe o salário se o caixa aguenta,
  // senão baixa o preço
  governarMercado(B, agora = Date.now()) {
    const C = B?.cidade, M = CIDADE.mercado; if (!C || C.gov || agora - (C.gm || 0) < M.bot.de * HORA) return false;
    C.gm = agora;
    const F = financasCidade(C), ns = nivelSalario(C), np = nivelPreco(C), max = M.niveis.length - 1, por = (campo, v) => { if (v === M.nivel) delete C[campo]; else C[campo] = v; };
    if (F.povo < 0.95) { if (F.saldo >= 0 && this.carteiraCidade(B).tem() > 0 && ns < max) por('ns', ns + 1); else if (np > 0) por('np', np - 1); }
    else if (C.atr > 0 || F.saldo < 0) { if (ns > 0) por('ns', ns - 1); else if (np < max) por('np', np + 1); }
    return true;
  },
  // estrela de prioridade num tipo de prédio com vaga (acao 'cidadePrio', { t }): marca ou desmarca
  prioridadeCidade(B, t, aviso) {
    const C = this.cidadeDe(B); if (!C) return aviso('O clã ainda não tem cidade');
    const T = CIDADE.predios[t]; if (!T?.vagas) return aviso('Esse prédio não tem vaga de trabalho');
    const l = C.prio || [];
    if (l.includes(t)) C.prio = l.filter((q) => q !== t);
    else { if (l.length >= CIDADE.empregos.estrelas) return aviso(`No máximo ${CIDADE.empregos.estrelas} estrelas: tire uma antes`); C.prio = [...l, t]; }
    if (!C.prio.length) delete C.prio;
    this.salvarBases?.(); this.avisarBases?.();
    aviso(C.prio?.includes(t) ? `${T.nome}: o Intendente põe gente aqui primeiro` : `${T.nome}: sem prioridade`);
  },
  // ---------- a Fazenda (CIDADE.fazenda, André 2026-12-19) ----------
  // o Baú do Clã da cidade B (no Armazém): onde o jogador deixa as sementes que comprou; null = cidade de bot ou sem baú
  bauDaCidade(B) { return B && String(B.k)[0] === 'j' ? this.bauDoCla?.({ conta: B.dono }) || null : null; },
  // de hora em hora: os fazendeiros pegam no Baú do Clã as sementes do cultivo para CIDADE.fazenda.pega horas de trabalho. Sem
  // semente nenhuma, a fazenda para (ss: o povo dela vai para outra vaga e o Intendente avisa). true = algo mudou no desenho
  sementesFazendas(B) {
    const C = B?.cidade, F = CIDADE.fazenda; let mudou = false;
    const fz = (C?.pr || []).filter((p) => p.t === 'fazenda' && !(p.obra > 0) && !ruina(p)); if (!fz.length) return false;
    const bau = this.bauDaCidade(B), porH = (CIDADE.trabalho / 24) * F.rende * 1.5; // 1,5: folga para os bônus (zona, alegria, especialização)
    for (const p of fz) {
      // sem semente do cultivo dela no Armazém, mas com semente de outro cultivo (André 2026-12-20: "deixei lá uma porrada de
      // semente no armazém... a área de plantio não está reconhecendo"): a fazenda passa a plantar o que tem mais semente (a não
      // ser que o jogador tenha escolhido o cultivo dela: es)
      if (!p.es && !((p.sb || 0) > 1e-3) && bau && Array.isArray(bau.itens) && !contar(bau.itens, 'semente_' + cultivoDe(p))) {
        const outro = F.cultivos.map((q) => [q, contar(bau.itens, 'semente_' + q)]).sort((a, b) => b[1] - a[1])[0];
        if (outro && outro[1] > 0) { if (outro[0] === F.padrao) delete p.cul; else p.cul = outro[0]; mudou = true; }
      }
      const k = cultivoDe(p), it = 'semente_' + k, quer = (vagasAbertas(p) * porH * F.pega) / graoPorSemente(k);
      if ((p.sb || 0) < quer && bau && Array.isArray(bau.itens)) {
        const t = Math.min(Math.ceil(quer - (p.sb || 0)), contar(bau.itens, it));
        if (t > 0) { tirar(bau.itens, it, t); p.sb = r2((p.sb || 0) + t); this.mexeuBau?.(bau); }
      }
      const parada = vagasAbertas(p) > 0 && !((p.sb || 0) > 1e-3);
      if (parada !== !!p.ss) { if (parada) p.ss = 1; else delete p.ss; mudou = true; }
    }
    if (mudou) C.pronto = 1;
    return mudou;
  },
  // o cultivo da fazenda i (acao 'cidadeCultivo', { i, k }): a semente do cultivo de antes que sobrou volta para o Baú do Clã
  cultivoFazenda(B, i, k, aviso) {
    const C = this.cidadeDe(B), p = C?.pr?.[i | 0], F = CIDADE.fazenda;
    if (p?.t !== 'fazenda') return aviso('Essa fazenda não existe mais');
    if (!F.cultivos.includes(k)) return aviso('Esse cultivo não existe');
    const antes = cultivoDe(p); if (antes === k) return aviso(`A fazenda já planta ${PLANTAS[k].nome.toLowerCase()}`);
    const bau = this.bauDaCidade(B), volta = Math.floor(p.sb || 0);
    if (volta > 0 && bau && guardar(bau.itens, { k: 'semente_' + antes, n: volta })) this.mexeuBau?.(bau);
    delete p.sb; delete p.ss;
    if (k === F.padrao) delete p.cul; else p.cul = k;
    p.es = 1; // escolhido: não troca sozinho pela semente que tiver
    this.sementesFazendas(B);
    this.salvarBases?.(); this.avisarBases?.();
    aviso(p.ss ? `Fazenda: agora planta ${PLANTAS[k].nome.toLowerCase()}. Deixe sementes de ${PLANTAS[k].nome.toLowerCase()} no Armazém` : `Fazenda: agora planta ${PLANTAS[k].nome.toLowerCase()}`);
  },
  // ---------- o Estábulo (CIDADE.estabulo, André 2026-12-19: "vamos comprar cavalo e não mais ganhar do nada") ----------
  // tem cavalo para montar? Quem já montava antes do Estábulo segue com o dele (prog.cavalo, Simulacao.adicionarJogador); os
  // bots montam como sempre (nenhuma regra nova de bot)
  temCavalo(j) { return !!j?.bot || j?.prog?.cavalo === 1; },
  // comprar o cavalo (pack acao 'cidadeCavalo') com o tratador do Estábulo pronto e com gente, de uma cidade da sua raça: o ouro
  // vai para o cofre do clã dono da cidade (com o dono fora do jogo, fica guardado na cidade até ele entrar: C.ouro)
  comprarCavalo(j, aviso) {
    const E = CIDADE.estabulo, p = j?.prog; if (!p) return;
    if (p.cavalo === 1) return aviso('Você já tem cavalo');
    const t = this.oficioCidadePerto(j.x, j.z, 'cavalo', LOJA_DISTANCIA); if (!t) return aviso('Chegue perto do tratador do Estábulo');
    const { B, C } = t;
    if ((B.raca || 'chama') !== (this.racaDe?.(j) || 'chama')) return aviso('O tratador só vende cavalo para a raça da cidade');
    if (!liberado(p, 'lobo')) return aviso(motivoLibera(p, 'lobo'));
    if ((p.ouro | 0) < E.preco) return aviso(`O cavalo custa ${E.preco} de ouro`);
    p.ouro -= E.preco; p.cavalo = 1;
    const cofre = this.cofreDaCidade(B);
    if (cofre) cofre.receber(E.preco); else C.ouro = (C.ouro | 0) + E.preco;
    j.progSujo = true; this.salvarBases?.();
    aviso('Cavalo comprado! Toque no botão do cavalo para montar');
    return this.avisarProg?.(j);
  },
  // especialização: +1 ponto num recurso (acao 'cidadeEsp', { r }) ou trocar tudo ({ zerar: true }, ouro do cofre)
  especializarCidade(B, m, cofre, aviso) {
    const C = this.cidadeDe(B), E = CIDADE.especializacao; if (!C) return aviso('O clã ainda não tem cidade');
    if (m.zerar) {
      if (C.troca && Date.now() - C.troca < E.trocaDias * DIA) return aviso(`Só dá para trocar a especialização de novo em ${Math.ceil((C.troca + E.trocaDias * DIA - Date.now()) / HORA)} h`);
      if (!Object.keys(C.esp).length) return aviso('Nenhum ponto para trocar');
      if (!cofre.pagar(E.trocaOuro)) return aviso(`Trocar a especialização custa ${E.trocaOuro} de ouro do cofre`);
      C.esp = {}; C.troca = Date.now(); this.salvarBases?.();
      return aviso('Pontos devolvidos: escolha de novo');
    }
    const r = m.r; if (!CIDADE.recursos.includes(r)) return;
    const usados = Object.values(C.esp).reduce((s, n) => s + n, 0), tem = pontosEra(eraCidade(B));
    if (usados >= tem) return aviso('Sem pontos: a próxima Era dá mais');
    if ((C.esp[r] || 0) >= E.max) return aviso('Esse recurso já está no máximo');
    C.esp[r] = (C.esp[r] || 0) + 1; this.salvarBases?.();
    aviso(`${r[0].toUpperCase() + r.slice(1)} +${Math.round(C.esp[r] * E.porPonto * 100)}%`);
  },
  // o prédio R cruza a casa, os móveis ou a horta que o dono pôs na terra da cidade (shared/base.js areaBase)? ('' = não).
  // godot-prototipo/construcao.gd motivo_cidade repete a conta
  predioNasPecas(B, R) {
    if (!R) return '';
    const L = [...(this.lotes?.values() || [])].find((o) => o.def?.baseK === B.k && /_1$/.test(o.def.id)); if (!L) return '';
    const cruza = (a0, b0, a1, b1) => R.x0 < a1 - 0.01 && a0 < R.x1 - 0.01 && R.z0 < b1 - 0.01 && b0 < R.z1 - 0.01;
    for (const p of L.pecas || []) {
      const C = CONSTRUCOES[p.k]; if (!C) continue;
      const g = p.r & 1, hw = (g ? C.d : C.w) / 2, hd = (g ? C.w : C.d) / 2;
      if (cruza(p.x - hw, p.z - hd, p.x + hw, p.z + hd)) return 'Em cima da sua casa ou dos seus móveis';
    }
    for (const c of Object.keys(L.horta || {})) { const [i, k] = c.split(',').map(Number); if (cruza(i, k, i + 1, k + 1)) return 'Em cima da sua horta'; }
    return '';
  },
  // pôr um prédio (acao 'cidadePor' { t, x, z, r }: x, z no mundo): paga do armazém e entra na fila de obras
  porPredio(B, m, aviso = () => {}) {
    const C = this.cidadeDe(B), T = CIDADE.predios[m?.t]; if (!C || !T) return false;
    const lx = Math.round(+m.x - B.x), lz = Math.round(+m.z - B.z), r = (m.r | 0) & 3;
    if (!Number.isFinite(lx) || !Number.isFinite(lz)) return false;
    const motivo = motivoPredio(B, m.t, lx, lz, r) || this.predioNasPecas(B, retPredio(B.x, B.z, { t: m.t, lx, lz, r })); if (motivo) { aviso(motivo); return false; }
    // sem material a obra vai para o chão do mesmo jeito (André 2026-12-18): o armazém paga o que tem e o resto o
    // jogador entrega da mochila ou do Baú do Clã (acao 'cidadeEntregar'); a obra só anda com tudo entregue
    const p = { t: m.t, lx, lz, r, obra: T.obraH, f: { ...T.custo } };
    C.pr.push(p);
    if (T.chao) this.calcadaPredio(B, lx, lz, T.chao); // a praça já vem com o chão de pedrinha em volta
    armazemNasObras(C);
    if (this.cidadeEntregarDe && m.j) this.cidadeEntregarDe(m.j, B, p);
    this.avisarBases?.();
    aviso(faltaObra(p) ? `${T.nome}: obra marcada. Falta ${this.faltaTxt(p)}: traga na mochila ou ponha no Armazém e toque em Entregar` : `${T.nome}: os moradores começam a obra (${T.obraH} h)`);
    return true;
  },
  // derrubar o prédio i (acao 'cidadeTirar' { i }): devolve metade do custo ao armazém
  tirarPredio(B, i, aviso = () => {}) {
    const C = this.cidadeDe(B), p = C?.pr?.[i | 0], T = p && CIDADE.predios[p.t]; if (!T) return false;
    if (T.fixo) { aviso(`${T.nome} não se derruba: mude de lugar com Mover`); return false; }
    C.pr.splice(i | 0, 1);
    const cap = CIDADE.armazem * eraCidade(B) * (1 + efeitosPredios(C).armazem);
    for (const [k, n] of Object.entries(T.custo)) { const pago = n - (p.f?.[k] || 0); const pago2 = p.mv ? n : pago; if (pago2 > 0) C.arm[k] = r2(Math.min(cap, (C.arm[k] || 0) + (p.obra > 0 && !p.mv ? pago2 : pago2 * CIDADE.devolve))); } // mudando de lugar: conta como pronto (metade) // obra que nem começou devolve tudo o que foi pago
    if (!p.obra && T.abriga && C.mor > efeitosPredios(C).abrigo) C.mor = Math.max(efeitosPredios(C).abrigo, 0); // quem morava ali vai embora
    this.avisarBases?.();
    aviso(`${T.nome} derrubado: metade do material voltou ao armazém`);
    return true;
  },
  // consertar o prédio i com o martelo (acao 'cidadeConsertar' { i }): na hora, pagando do armazém o mesmo que os moradores
  consertarPredio(B, i, aviso = () => {}) {
    const C = this.cidadeDe(B), p = C?.pr?.[i | 0], T = p && CIDADE.predios[p.t]; if (!T) return false;
    if (p.obra > 0) { aviso(`${T.nome} ainda está em obra`); return false; }
    if (vidaPredio(p) >= 100) { aviso(`${T.nome}: nada para consertar`); return false; }
    const custo = custoConserto(p), falta = Object.entries(custo).filter(([k, n]) => (C.arm[k] || 0) < n);
    if (falta.length) { aviso(`Consertar ${T.nome} custa ${custoTxt(custo)} do armazém (falta ${falta.map(([k, n]) => `${Math.ceil(n - (C.arm[k] || 0))} ${k}`).join(', ')})`); return false; }
    for (const [k, n] of Object.entries(custo)) C.arm[k] = r2(C.arm[k] - n);
    delete p.v;
    this.avisarBases?.();
    aviso(`Conserto pronto: ${T.nome} (${custoTxt(custo)})`);
    return true;
  },
  // mover um prédio pronto (acao 'cidadeMover' { i, x, z, r }; André 2026-12-18 "remodelar a cidade com algum custo"):
  // vai para o lugar novo como obra curta (CIDADE.mover), pagando uma parte do material como uma obra nova
  moverPredio(B, m, aviso = () => {}) {
    const C = this.cidadeDe(B), i = m?.i | 0, p = C?.pr?.[i], T = p && CIDADE.predios[p.t]; if (!T) return false;
    if (p.obra > 0) { aviso(`${T.nome} ainda está em obra: mova depois de pronto`); return false; }
    const lx = Math.round(+m.x - B.x), lz = Math.round(+m.z - B.z), r = (m.r | 0) & 3;
    if (!Number.isFinite(lx) || !Number.isFinite(lz)) return false;
    if (lx === p.lx && lz === p.lz && r === (p.r | 0)) { aviso('Escolha outro lugar'); return false; }
    const motivo = motivoPredio(B, p.t, lx, lz, r, i) || this.predioNasPecas(B, retPredio(B.x, B.z, { t: p.t, lx, lz, r })); if (motivo) { aviso(motivo); return false; }
    const M = CIDADE.mover, f = {};
    if (!(M.horas > 0) && !(M.parte > 0)) { // de graça e na hora (André 2026-12-19, modo 2D: "mover... sem cobrança")
      Object.assign(p, { lx, lz, r });
      if (T.chao) this.calcadaPredio(B, lx, lz, T.chao);
      this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.salvarBases?.(); this.avisarBases?.();
      aviso(`${T.nome} no lugar novo`);
      return true;
    }
    for (const [k, n] of Object.entries(T.custo)) { const v = Math.ceil(n * M.parte); if (v > 0) f[k] = v; }
    Object.assign(p, { lx, lz, r, obra: Math.max(1, Math.ceil(T.obraH * M.horas)), mv: 1, ...(Object.keys(f).length ? { f } : {}) });
    if (T.chao) this.calcadaPredio(B, lx, lz, T.chao);
    armazemNasObras(C);
    if (m.j) this.cidadeEntregarDe(m.j, B, p);
    this.avisarBases?.();
    aviso(faltaObra(p) ? `${T.nome} vai mudar de lugar. Falta ${this.faltaTxt(p)}: traga na mochila ou ponha no Armazém e toque em Entregar` : `${T.nome} muda de lugar: os moradores levam ${p.obra} h`);
    return true;
  },
  // a forja do clã muda de lugar (acao 'cidadeForja' { x, z }, o Mover da aba Cidade): de graça, como um móvel; a carga da
  // fornalha de cada um fica (id base_fornalha). Uma por cidade: ela pesa mais que bigorna, bancada e fornalha soltas
  moverForjaCidade(j, B, m, aviso = () => {}) {
    if (nivelBase(B.nv) < 4 || B.forjaFora) { aviso('A cidade ainda não tem forja (chega no Nv 4 do clã)'); return false; }
    const lx = Math.round((+m.x - B.x) * 2) / 2, lz = Math.round((+m.z - B.z) * 2) / 2;
    if (!Number.isFinite(lx) || !Number.isFinite(lz)) return false;
    const [ax, az] = Array.isArray(B.forjaP) ? B.forjaP : CIDADE.governador.forja;
    if (lx === ax && lz === az) { aviso('Escolha outro lugar'); return false; }
    const R = { x0: B.x + lx - 3.5, z0: B.z + lz - 3.5, x1: B.x + lx + 3.5, z1: B.z + lz + 3.5 };
    const motivo = motivoForjaCidade(B, lx, lz) || this.predioNasPecas(B, R); if (motivo) { aviso(motivo); return false; }
    B.forjaP = [lx, lz];
    this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.salvarBases?.(); this.avisarBases?.();
    aviso('Forja do clã no lugar novo');
    return true;
  },
  // as peças da base antiga (André 2026-12-19: "apagar essa aba Clã... e esses itens"): torre, cerca, arco e salão não têm
  // mais lugar na cidade, e a forja é uma só (muda de lugar pelo Mover). Na entrada, cada uma que está na mochila ou no Baú do
  // Clã vira o material dela de volta, no Baú do Clã (sem lugar: na mochila; sem lugar nenhum, a peça fica para a próxima)
  pecasVelhasCidade(j) {
    if (!j?.prog?.mochila) return 0;
    const B = this.baseDe?.(j), bau = this.bauDoCla?.({ conta: j.conta }), fontes = [j.prog.mochila, bau?.itens].filter(Array.isArray);
    let n = 0;
    for (const [k, P] of Object.entries(CIDADE.pecasVelhas)) {
      for (const L of fontes) {
        while (contar(L, 'obra_' + k) > 0) {
          if (k === 'forja_cla' && B?.forjaFora) { tirar(L, 'obra_forja_cla', 1); delete B.forjaFora; this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.salvarBases?.(); this.avisarBases?.(); n++; continue; }
          const volta = Object.entries(P.custo).map(([i, q]) => ({ k: i, n: q }));
          const copia = new Map(fontes.map((D) => [D, D.map((o) => (o ? { ...o } : null))]));
          tirar(copia.get(L), 'obra_' + k, 1);
          const ordem = [bau?.itens, j.prog.mochila].filter(Array.isArray).map((D) => copia.get(D));
          if (!volta.every((it) => ordem.some((D) => guardar(D, it)))) break; // sem lugar: fica para a próxima entrada
          for (const [D, c] of copia) D.splice(0, D.length, ...c);
          n++;
        }
      }
    }
    if (n) { if (bau?.L) this.lotesMudados?.add(bau.L.def.id); j.progSujo = true; this.evento?.({ t: 'aviso', para: j.id, texto: 'As peças da base antiga (torre, cerca, arco, salão e forja a mais) viraram material no Baú do Clã' }); }
    return n;
  },
  // o que falta numa obra, em texto ("12 lenha e 30 pedra")
  faltaTxt(p) { return Object.entries(p.f || {}).map(([k, n]) => `${n} ${ITENS[CIDADE.itemDe[k]]?.nome?.toLowerCase() || k}`).join(' e '); },
  // entrega da mochila, depois do Baú do Clã do jogador j, na obra p; devolve quanto entrou
  cidadeEntregarDe(j, B, p) {
    if (!faltaObra(p)) return 0;
    const bau = this.bauDoCla?.({ conta: j.conta }), fontes = [j.prog?.mochila, bau?.itens];
    let n = 0;
    for (const k of Object.keys(p.f)) {
      const it = CIDADE.itemDe[k];
      for (const L of fontes) { if (!(p.f[k] > 0)) break; if (!Array.isArray(L)) continue; const t = Math.min(p.f[k], contar(L, it)); if (t > 0) { tirar(L, it, t); p.f[k] -= t; n += t; } }
      if (!(p.f[k] > 0)) delete p.f[k];
    }
    if (!Object.keys(p.f).length) delete p.f;
    if (n) { if (bau?.L) this.lotesMudados?.add(bau.L.def.id); j.progSujo = true; this.avisarProg?.(j); }
    return n;
  },
  // acao 'cidadeEntregar' { i }: o líder entrega o material da obra i
  entregarObra(j, B, i, aviso = () => {}) {
    const C = this.cidadeDe(B), p = C?.pr?.[i | 0], T = p && CIDADE.predios[p.t]; if (!T) return false;
    if (!faltaObra(p)) { aviso(p.obra > 0 ? `${T.nome}: material todo entregue, os moradores estão construindo` : `${T.nome} já está pronto`); return false; }
    armazemNasObras(C);
    const n = faltaObra(p) ? this.cidadeEntregarDe(j, B, p) : 1;
    if (!n) { aviso(`Falta ${this.faltaTxt(p)}: traga na mochila ou ponha no Armazém`); return false; }
    this.avisarBases?.();
    aviso(faltaObra(p) ? `Entregue. ${T.nome}: falta ${this.faltaTxt(p)}` : `Tudo entregue! Os moradores começam ${T.nome.toLowerCase()} (${T.obraH} h)`);
    return true;
  },
  // pintar o chão (acao 'cidadeChao' { t, c: [[i, j], ...] }): t 1 terra, 2 pedrinha, 0 apaga. De graça, só dentro da terra da cidade
  // o chão de pedrinha num círculo de raio rc m em volta de (lx, lz) (a praça): o mesmo pincel da aba Ruas, de graça
  calcadaPredio(B, lx, lz, rc) {
    const g = CIDADE.chao.grade, c = [];
    for (let i = Math.floor((lx - rc) / g); i <= Math.ceil((lx + rc) / g); i++) for (let k = Math.floor((lz - rc) / g); k <= Math.ceil((lz + rc) / g); k++) if (Math.hypot(i * g - lx, k * g - lz) <= rc) c.push([i, k]);
    return this.pintarChaoCidade(B, { t: 2, c });
  },
  // t 3/4/5 (André 2026-12-19, "rua curva, rua em diagonal... como se fosse um pincel"): o pincel de terra, de pedrinha e de
  // grama, de metro em metro (C.pin [x, z, t-2]); o app desenha cada ponto como uma mancha redonda com a borda em degradê.
  // t 0 apaga os quadrados de 2 m e os pontos do pincel que caem neles
  pintarChaoCidade(B, m, aviso = () => {}) {
    const C = this.cidadeDe(B), G = CIDADE.chao, P = G.pincel; if (!C || !Array.isArray(m?.c)) return false;
    const t = m.t | 0; if (t < 0 || t >= G.tipos.length + P.tipos.length - 1) return false;
    const pinc = t >= G.tipos.length, tp = pinc ? t - G.tipos.length + 1 : t;
    const raio = raioCidade(B), mapa = new Map((C.chao || []).map((o) => [o[0] + ',' + o[1], o])), mapaP = new Map((C.pin || []).map((o) => [o[0] + ',' + o[1], o]));
    const porCasa = new Map(); // casa de 2 m -> pontos do pincel nela (para o apagar)
    if (!t) for (const o of mapaP.values()) { const k = Math.round(o[0] / G.grade) + ',' + Math.round(o[1] / G.grade); (porCasa.get(k) || porCasa.set(k, []).get(k)).push(o[0] + ',' + o[1]); }
    let fora = 0, mudou = 0;
    for (const q of m.c.slice(0, G.porVez)) {
      if (!Array.isArray(q)) continue;
      const i = Math.round(+q[0]), j = Math.round(+q[1]); if (!Number.isFinite(i) || !Number.isFinite(j)) continue;
      const g = pinc ? P.grade : G.grade;
      if (Math.hypot(i * g, j * g) > raio) { fora++; continue; }
      const k = i + ',' + j;
      if (!t) { if (mapa.delete(k)) mudou++; for (const kp of porCasa.get(k) || []) if (mapaP.delete(kp)) mudou++; continue; }
      const M = pinc ? mapaP : mapa, max = pinc ? P.max : G.max;
      if (M.get(k)?.[2] === tp) continue;
      if (!M.has(k) && M.size >= max) { aviso('A cidade já tem chão pintado demais: apague um pouco antes'); break; }
      M.set(k, [i, j, tp]); mudou++;
    }
    if (fora && !mudou) aviso('Fora da terra da cidade');
    if (!mudou) return false;
    C.chao = [...mapa.values()];
    if (!C.chao.length) delete C.chao;
    C.pin = [...mapaP.values()];
    if (!C.pin.length) delete C.pin;
    this.avisarBases?.();
    return true;
  },
  // o líder bot constrói: uma obra por vez, a que a cidade mais precisa e que o armazém paga, no primeiro lugar livre
  obraBotCidade(B) {
    const C = B.cidade, Ef = efeitosPredios(C), era = eraCidade(B), teto = CIDADE.eras[era].teto;
    if (Ef.obras) return false;
    const conta = (t) => C.pr.filter((p) => p.t === t).length, cap = CIDADE.armazem * era * (1 + Ef.armazem);
    let t = null;
    const paga = (q) => Object.entries(CIDADE.predios[q].custo).every(([k, n]) => (C.arm[k] || 0) >= n);
    // empregos (André 2026-12-19: "o líder bot constrói o prédio que tem mais falta de vaga"): a oficina que dá trabalho a
    // quem está sem vaga. Comida curta = pescador, senão a da especialização, senão o tipo que a cidade tem menos
    const Em = empregosCidade(C), P = { madeira: 'lenhador', pedra: 'pedreira', metal: 'pedreira', comida: 'pescador', tecido: 'celeiro' };
    const pouca = () => (C.arm.madeira || 0) < 40 && conta('lenhador') < 2 * era; // a madeira trava as obras: mais um lenhador
    const oficinaVaga = () => {
      const falta = ['lenhador', 'pescador', 'pedreira'].find((q) => !conta(q)); if (falta) return falta;
      const dC = CIDADE.comidas.reduce((s, k) => s + (C.arm[k] || 0), 0) / Math.max(1, C.mor * CIDADE.comida);
      const melhor = Object.entries(C.esp).sort((a, b) => b[1] - a[1]).find(([, v]) => v > 0)?.[0];
      if (dC < CIDADE.folgaDias) return 'pescador';
      if (pouca()) return 'lenhador';
      if (melhor && conta(P[melhor]) <= Math.min(conta('lenhador'), conta('pedreira'))) return P[melhor];
      return ['lenhador', 'pedreira', 'pescador'].sort((a, b) => conta(a) - conta(b))[0];
    };
    // sem oficina nenhuma de um tipo, ou desemprego acima de 25%: a oficina vem antes de tudo, até do pedido do povo e
    // das casas (sem ela a cidade não tem madeira, comida ou pedra para crescer)
    if (Em.sem >= 2 && (['lenhador', 'pescador', 'pedreira'].some((q) => !conta(q)) || Em.sem > Em.trab * CIDADE.empregos.muito[0] || pouca())) t = oficinaVaga();
    else if (C.ped?.k === 'predio' && (CIDADE.predios[C.ped.t].era || 1) <= era && paga(C.ped.t)) t = C.ped.t; // o pedido do povo (se o armazém paga; senão segue a fila)
    else if ((CIDADE.eras[era].subir?.predios || []).some((q) => !conta(q) && paga(q))) t = CIDADE.eras[era].subir.predios.find((q) => !conta(q) && paga(q)); // a Ferraria e a Vendinha que a próxima Era pede
    else if ((C.alvo ?? C.ale) < CIDADE.satisfacao.cresce.at(-1)[0] && ['poco', 'praca', 'taverna', 'capela'].some((q) => !conta(q) && (CIDADE.predios[q].era || 1) <= era && paga(q))) t = ['poco', 'praca', 'taverna', 'capela'].find((q) => !conta(q) && (CIDADE.predios[q].era || 1) <= era && paga(q)); // Satisfação baixa demais para crescer: diversão
    else if (Ef.abrigo < teto && C.mor >= Ef.abrigo - 1) t = era >= 2 ? 'casa_grande' : 'casa';
    else if (!conta('poco')) t = 'poco';
    else if (Object.values(C.arm).some((v) => v >= cap * 0.9) && conta('celeiro') < era) t = 'celeiro';
    else if (Em.sem >= 2) t = oficinaVaga();
    else {
      const melhor = Object.entries(C.esp).sort((a, b) => b[1] - a[1])[0]?.[0] || 'madeira';
      const q = P[melhor] || 'lenhador'; if (conta(q) < era) t = q;
    }
    if (!t || Object.entries(CIDADE.predios[t].custo).some(([k, n]) => (C.arm[k] || 0) < n)) return false;
    const raio = raioCidade(B);
    for (let d = 8; d <= raio; d += 2) {
      const n = Math.max(8, Math.round(2 * Math.PI * d / 4));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI, lx = Math.round(Math.cos(a) * d), lz = Math.round(Math.sin(a) * d), r = portaParaCentro(lx, lz);
        if (!motivoPredio(B, t, lx, lz, r)) return this.porPredio(B, { t, x: B.x + lx, z: B.z + lz, r });
      }
    }
    return false;
  },
  // ---------- a obra da Casa do Governador (CIDADE.obraGov) ----------
  // cidade nova: em obra, sem morador
  novaCidadeObra(B, agora = Date.now()) {
    B.cidade = lerCidade({ mor: 0, abrigo0: 0, arm: { ...CIDADE.comeco }, gov: { m: {}, fim: 0, c: agora }, t: agora, on: agora });
    return B.cidade;
  },
  govFalta(C) { return Object.entries(CIDADE.obraGov.custo).map(([k, n]) => [k, Math.max(0, n - (C.gov.m[k] | 0))]).filter(([, f]) => f > 0); },
  // entrega de uma lista de lugares (a mochila e o Baú do Clã do jogador, o baú do clã bot): devolve quanto entrou
  govEntregar(B, fontes, agora = Date.now()) {
    const C = B.cidade; if (!C?.gov || C.gov.fim) return 0;
    let n = 0;
    for (const [k, f] of this.govFalta(C)) {
      let falta = f;
      for (const it of fontes) { if (!falta) break; if (!Array.isArray(it)) continue; const t = Math.min(falta, contar(it, k)); if (t > 0) { tirar(it, k, t); falta -= t; n += t; C.gov.m[k] = (C.gov.m[k] | 0) + t; } }
    }
    if (!this.govFalta(C).length) C.gov.fim = agora + CIDADE.obraGov.horas * HORA;
    if (n) this.avisarBases?.();
    return n;
  },
  govPronta(B) {
    const C = B.cidade; delete C.gov;
    C.mor = Math.max(C.mor, CIDADE.inicio); C.abrigo0 = Math.max(C.abrigo0, CIDADE.inicio);
    for (const j of this.jogadores?.values?.() || []) if (!j.bot && j.conta === B.dono) { this.evento?.({ t: 'aviso', para: j.id, texto: `Casa do Governador pronta! Chegaram ${CIDADE.inicio} moradores: construa a cidade (martelo, aba Cidade)` }); if (Array.isArray(j.prog?.cla?.log)) this.logCla(j.prog.cla, 'Casa do Governador pronta'); }
    this.avisarBases?.();
  },
  // acao 'cidadeGov' do líder perto da obra: entrega da mochila, depois do Baú do Clã
  entregarGov(j, B, aviso) {
    const C = B.cidade; if (!C?.gov) return aviso('A Casa do Governador já está pronta');
    if (C.gov.fim) return aviso('Material todo entregue: a obra termina sozinha');
    if (Math.hypot(j.x - B.x, j.z - B.z) > CIDADE.obraGov.perto + 8) return aviso('Chegue perto da obra da Casa do Governador');
    const bau = this.bauDoCla?.({ conta: j.conta }), n = this.govEntregar(B, [j.prog.mochila, bau?.itens]);
    if (!n) return aviso('Falta ' + this.govFalta(C).map(([k, f]) => `${f} ${ITENS[k]?.nome?.toLowerCase() || k}`).join(' e ') + ': traga na mochila ou ponha no Armazém');
    if (bau?.L) this.lotesMudados?.add(bau.L.def.id);
    j.progSujo = true; this.avisarProg?.(j);
    aviso(C.gov.fim ? `Tudo entregue! A Casa do Governador fica pronta em ${CIDADE.obraGov.horas} h` : 'Entregue. Falta ' + this.govFalta(C).map(([k, f]) => `${f} ${ITENS[k]?.nome?.toLowerCase() || k}`).join(' e '));
  },
  // o líder bot entrega do baú do clã; o que faltar depois de botCompraH h ele compra com o cofre
  govBotEntrega(B, E, CN, agora) {
    const C = B.cidade, O = CIDADE.obraGov; if (C.gov.fim) return false;
    let mudou = this.govEntregar(B, [E.bau], agora) > 0;
    if (!C.gov.fim && agora - C.gov.c >= O.botCompraH * HORA) {
      const falta = this.govFalta(C), preco = falta.reduce((s, [, f]) => s + f * O.ouro, 0), L = this.liderNpc?.(CN);
      if (this.pagarCofreNpc?.(E, L, preco)) { for (const [k, f] of falta) C.gov.m[k] = (C.gov.m[k] | 0) + f; C.gov.fim = agora + O.horas * HORA; if (E.log) this.logCla(E, `Material da Casa do Governador comprado`, -preco); this.avisarBases?.(); mudou = true; }
    }
    return mudou;
  },
  // a cidade no evento 'bases' (o app desenha e confere a sombra verde/vermelha da construção livre com isto)
  cidadeDesenho(B) {
    const C = this.cidadeDe(B); if (!C) return null;
    const zona = zonaCidade(B.x, B.z), Em = rendaHora(C, zona).Em; // a mesma gente da conta da hora (bonequinhos, produção, casas)
    // as fazendas (CIDADE.fazenda): [i, cultivo, parada sem semente (1/0), sementes do cultivo (no Baú do Clã + as que os
    // fazendeiros já pegaram)]: o app planta o cultivo nos canteiros e a janela das vagas mostra
    const bau = this.bauDaCidade(B), fz = [];
    for (const [i, p] of (C.pr || []).entries()) if (p.t === 'fazenda') { const k = cultivoDe(p); fz.push([i, k, p.ss ? 1 : 0, Math.floor(p.sb || 0) + (Array.isArray(bau?.itens) ? contar(bau.itens, 'semente_' + k) : 0)]); }
    return { ...(fz.length ? { fz } : {}), ...gentePredios(C, Em), ph: producaoPredios(C, zona), gd: gastoApp(C, eraCidade(B)), mk: ((F) => ({ sb: Object.fromEntries((C.pr || []).filter((p) => CIDADE.predios[p.t]?.vagas).map((p) => [p.t, Math.round(salarioDe(C, p.t) * 10) / 10])), it: F.itens }))(financasCidade(C, Em)), ca: casasPredios(C, Em), era: eraCidade(B), raio: raioCidade(B), mor: C.mor, abrigo: efeitosPredios(C).abrigo, arm: Object.fromEntries(['madeira', 'pedra'].map((k) => [k, Math.floor(C.arm[k] || 0)])), pr: ((fim) => C.pr.map((p, i) => [p.t, B.x + p.lx, B.z + p.lz, p.r | 0, p.obra || 0, Math.round(vidaPredio(p)), ...(p.obra > 0 ? [faltaObra(p) ? { ...p.f } : 0, fim.get(i) || 0, p.mv ? Math.max(1, Math.ceil(CIDADE.predios[p.t].obraH * CIDADE.mover.horas)) : CIDADE.predios[p.t].obraH] : [])]))(fimObras(C)), ...(C.chao ? { chao: C.chao.flat() } : {}), ...(C.pin ? { pin: C.pin.flat() } : {}), ...(C.ped ? { ped: pedidoTxt(C.ped) } : {}), ...(C.agrado > C.t ? { agrado: 1 } : {}), ...(this._alertaCidade?.get(B.k) ? { al: alertaCidade(C, eraCidade(B)) } : {}), ...(C.gov ? { gov: { c: CIDADE.obraGov.custo, m: C.gov.m, fim: C.gov.fim } } : {}), pc: Object.fromEntries(CIDADE.recursos.map((r) => [r, precoCargaCidade(C, r)])), es: Object.fromEntries(CIDADE.recursos.map((r) => [r, Math.floor(estoqueCidade(C, r))])) };
  },
  // o que o app recebe da cidade (na baseInfoDe)
  cidadeInfo(B) {
    if (!B) return null;
    const C = this.cidadeDe(B), era = eraCidade(B), zona = zonaCidade(B.x, B.z), Em = rendaHora(C, zona).Em; // a mesma gente da conta da hora e do desenho
    return { era, nome: CIDADE.eras[era].nome, mor: C.mor, teto: CIDADE.eras[era].teto, ale: Math.round(C.ale), alvo: Math.round(C.alvo ?? C.ale), ...(C.sp ? { sp: C.sp.map(Math.round) } : {}), arm: { ...C.arm }, esp: { ...C.esp },
      pontos: pontosEra(era) - Object.values(C.esp).reduce((s, n) => s + n, 0), zona, raio: raioCidade(B), abrigo: efeitosPredios(C).abrigo,
      pr: C.pr.map((p, i) => ({ t: p.t, x: B.x + p.lx, z: B.z + p.lz, r: p.r, obra: p.obra || 0, v: Math.round(vidaPredio(p)), ...(faltaObra(p) ? { f: { ...p.f } } : {}), ...(CIDADE.predios[p.t]?.vagas ? { tb: Em.n[i], vg: CIDADE.predios[p.t].vagas, ab: vagasAbertas(p) } : {}) })), bonus: CIDADE.zonas[zona] || 0, fome: C.fome > 0 ? 1 : 0, ped: pedidoTxt(C.ped), agrado: C.agrado > C.t ? 1 : 0, al: alertaCidade(C, eraCidade(B)), dica: dicaCidade(C, eraCidade(B)), cons: conselheirosCidade(eraCidade(B)), prio: C.prio || [], estrelas: CIDADE.empregos.estrelas, falta: this.faltaEraCidade(B) || '', req: this.requisitosEraCidade(B),
      // o painel da cidade (André 2026-12-18 "aparecesse o consumo de comida, a população, tudo"): quanto o povo gasta por dia e quanto cabe no armazém
      comeDia: r2(C.mor * CIDADE.comida), lenhaDia: r2(C.mor * lenhaMorador(C)), cap: Math.round(CIDADE.armazem * era * (1 + efeitosPredios(C).armazem)),
      // empregos (CIDADE.empregos): quantos trabalham com vaga, quantos estão sem e as vagas abertas; por prédio em pr[].tb
      emp: { com: Em.com, sem: Em.sem, trab: Em.trab, vagas: Em.vagas },
      // por hora (André 2026-12-19): o que entra e o que sai de cada recurso [entra, sai]
      hora: ((R) => Object.fromEntries(['comida', 'lenha', 'madeira', 'pedra', 'metal', 'tecido'].map((k) => [k, [r2(R[k]), r2(k === 'comida' ? (C.mor * CIDADE.comida) / 24 : k === 'lenha' ? (C.mor * lenhaMorador(C)) / 24 : 0)]])))(rendaHora(C, zona)),
      // os gastos por dia (CIDADE.gastos, André 2026-12-20): de cada recurso, quanto e com o quê (povo, cada tipo de prédio, soldados)
      gd: gastoApp(C, era),
      // o Bônus da cidade (CIDADE.bonus): [dano/defesa/vida, crítico] de agora e o teto da Era
      bn: [...bonusCidade(C, era), CIDADE.bonus.teto[era] || 0, CIDADE.bonus.critico[era] || 0],
      // o mercado (CIDADE.mercado, André 2026-12-20): caixa, salários, itens com preço e demanda, faturamento e gastos do dia
      fin: financasApp(C, Em, this.carteiraCidade(B).tem()) };
  },
};
