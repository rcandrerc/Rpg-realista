// FASE 1 (André 2026-11-08/09): packs e transportes, cópia do Quimera. Números em shared/dados.js (PACKS, PACK_REGRAS,
// VEICULOS, MERCADORES_PACK). Quem decide é o servidor: o celular só pede ("pack" e "veiculo") e mostra.
// Estas funções entram na Simulacao (Object.assign no fim de simulacao.js), então "this" é a Simulacao.
//
// Onde fica cada coisa:
// - j.prog.pack: o pack nas costas { k, ox, oz, mo, nav } (k = tipo, ox/oz = onde foi feito, mo = mercador, nav = metros
//   que andou no porão de um navio). Fica na conta: sai do jogo com pack, volta com ele.
// - j.prog.carrinho: { lv, comb, vida, quebrado, packs: [], chao: {x, z, ry} | null } (chao null = está na mochila).
// - j.prog.navio: { porao: [], chao: {x, z, ry} | null }. O barquinho não fica no mundo: desceu, volta para a mochila.
// - j.veiculo: 'carrinho' | 'barquinho' | 'navio' | null (dirigindo agora; não vai para a conta).
// - this.packsChao: packs largados no chão (qualquer um pega; somem depois de PACK_CHAO_DURA s). Os de cima de um palete
//   na base do clã (fica = 1, pal = id da peça, sl = lugar) não somem e passam pelo reinício: packsBaseParaSalvar.
import { PACKS, PACK_REGRAS as PR, VEICULOS as V, ITENS, CACA, PROF_MAX, tempoCriar, GUERRA, CLA, PALETE, CLAS_NPC, ATRACA, atracadouro, vagasDoPente, dentesDoCais, CAIS_PENTE, naZonaInicial, ESTAMINA, DESTRAVAR, naBaseSegura } from './dados.js';
import { contar, tirar, guardar, gastarVigor, vigorAgora, profNivel, bonusTitulo, profBonus, bonusTituloProf } from './progresso.js';
import { noLago, AGUA, chaoDoRelevo } from './relevo.js';
import { dentroDoMapa } from './mapa.js';
import { terraNoPonto } from './terra-nova.js';
import { foraDaGrade } from './simulacao.js'; // o navio destravado não sai da grade do mundo (o mar fica fora do mapa andável)
import { motivoLibera, zonaFechadaEm } from './historia.js'; // progressão (André 2026-11-10)
import { raioCidade } from './cidade.js'; // até onde vai a terra da cidade (o palete da beira)

const r2 = (n) => Math.round(n * 100) / 100;
const PIER_SEM_CARRINHO = 'Carrinho não entra no cais: deixe ele em terra, antes dos frades, e vá a pé até o navio.';
const PACK_CHAO_DURA = 1800; // s: pack esquecido no chão some depois de meia hora
const MAX_CHAO = 200; // packs no chão do mundo (os dos paletes não contam)

// ---------- carrinho sólido (André 2026-11-13: "não quero passar por dentro dele"; "pular em cima dele") ----------
// As caixas do carrinho de nível nv: { trator: [...], carreta: [...] }, cada uma [xmin, xmax, zmin, zmax, topo] (m).
// trator no espaço do carrinho, carreta no espaço do engate (ela gira na curva). Mesma conta no app (transporte.gd caixas).
export function caixasCarrinho(nv) {
  const S = V.carrinho.solido, K = S.cacamba, fileiras = nv <= 1 ? 1 : 2;
  const fundo = K.frente - fileiras * K.fileira - 2 * K.folga;
  const carreta = [S.lanca.slice(), [S.rodas[0], S.rodas[1], fundo, K.frente, S.rodas[2]]];
  for (let f = 0; f < fileiras; f++) {
    const andar2 = (nv >= 3 && f === 0) || (nv >= 4 && f === 1);
    carreta.push([-K.meia, K.meia, f === fileiras - 1 ? fundo : K.frente - K.folga - (f + 1) * K.fileira,
      f === 0 ? K.frente : K.frente - K.folga - f * K.fileira, K.topo + (andar2 ? K.andar2 : 0)]);
  }
  return { trator: S.trator, carreta };
}
// topo do carrinho mais alto embaixo de (x, z) (-Infinity = nenhum). O servidor não sabe o giro da carreta: conta ela
// reta atrás do trator, com 0,3 m de folga (só serve para saber se quem está em cima pisa no chão).
const _caixas = new Map();
export function topoCarrinho(carrinhos, x, z) {
  let h = -Infinity;
  for (const c of carrinhos) {
    const dx = x - c.x, dz = z - c.z;
    if (dx * dx + dz * dz > 16) continue;
    const co = Math.cos(c.ry), si = Math.sin(c.ry), lx = dx * co - dz * si, lz = dx * si + dz * co;
    let cx = _caixas.get(c.lv); if (!cx) _caixas.set(c.lv, cx = caixasCarrinho(c.lv));
    const ez = V.carrinho.solido.engate[2], ey = V.carrinho.solido.engate[1];
    for (const b of cx.trator) if (lx >= b[0] && lx <= b[1] && lz >= b[2] && lz <= b[3]) h = Math.max(h, c.y + b[4]);
    for (const b of cx.carreta) if (lx >= b[0] - 0.3 && lx <= b[1] + 0.3 && lz - ez >= b[2] - 0.3 && lz - ez <= b[3] + 0.3) h = Math.max(h, c.y + ey + b[4]);
  }
  return h;
}

// ---------- conta do preço (Quimera UK/VK) ----------
export function fatorDistancia(d) {
  const D = PR.dist;
  if (d <= D.curto) return Math.min(D.maxCurto, Math.max(D.a, D.a + d * D.porM));
  return Math.min(D.max, D.maxCurto + (d - D.curto) * D.porMLongo);
}
// fator da área: nível do campo de caça mais perto (até PR.areas.raio m); longe de todos = 1
// André 2026-11-16 (estudo da economia): com areas.forte, vale o campo mais forte a até forte m (Aurora pagava área 1)
const NV_TERRA = { ilha: 50, aurora: 60, leste: 100 };
export function fatorArea(x, z) {
  let melhor = null, dm = PR.areas.raio, forte = 0;
  for (const c of CACA) { const d = Math.hypot(c.x - x, c.z - z); if (d < dm) { dm = d; melhor = c; } if (PR.areas.forte && d < PR.areas.forte) forte = Math.max(forte, c.nivel || 1); }
  // mapa novo (2026-12-23): sem campo perto (os portos de Aurora e da Ilha Leste), vale o nível de entrada da terra
  if (PR.areas.forte && !forte) forte = NV_TERRA[terraNoPonto(x, z)] || 1;
  const nv = PR.areas.forte ? forte || 1 : melhor ? melhor.nivel || 1 : 1, A = PR.areas;
  let f = 1; for (let i = 0; i < A.niveis.length; i++) if (nv >= A.niveis[i]) f = A.fator[i];
  return f;
}
// Mercador (profissão): Nv 1 = nada, Nv 20 = -15% de material e +25% no preço
export const kMercador = (pts) => (profNivel(pts) - 1) / (PROF_MAX - 1);
export const custoPack = (k, pts = 0) => Object.fromEntries(Object.entries(PACKS[k].custo).map(([c, n]) => [c, Math.max(1, Math.round(n * (1 - PR.mercador.material * kMercador(pts))))]));
// vigor para fazer um pack (André 2026-11-30, opção A): Mercador segue as outras profissões (-4% a cada rank, -40% no
// Nv 20) e o título de Mercador em uso tira mais (Experiente -5%, Grande Mercador -10%). 12 no Nv 1, 7,2 no Nv 20, 6 com título.
export const vigorPack = (p) => Math.round(PR.vigor * Math.max(0, 1 - profBonus(p?.prof?.mer).menosVigor - bonusTituloProf(p, 'mer', 'vigor')) * 10) / 10;
// quanto o mercador "para" paga pelo pack (sem o mercado cheio, que depende de quem entrega)
// rota segura (André 2026-12-03: "só ficar um mercador na área segura... do lado chama, e um do lado juncal... o preço dele
// bem inferior... opção inicial para quem está começando"): pack feito E entregue dentro da área inicial (ZONA_INICIAL) paga
// PR.segura.preco fixo (mais o bônus de Mercador); entra na Regra F como qualquer pack (André 2026-12-03). Os de PvP seguem a conta.
export const packSeguro = (pack, para) => !!(PR.segura?.ligada && pack && para && naZonaInicial(pack.ox, pack.oz) && naZonaInicial(para.x, para.z));
// zona do pack (PR.zonas, André 2026-12-03): S zona segura, C PvP do continente, I Ilha do Meio, A Aurora
// mapa novo (2026-12-23): a zona vem da terra do desenho (antes, faixas de z do mapa velho); a Ilha Leste paga como Aurora
export function zonaPack(x, z) { const t = terraNoPonto(x, z); if (t === 'aurora' || t === 'leste') return 'A'; if (t === 'ilha') return 'I'; return naZonaInicial(x, z) ? 'S' : 'C'; }
const terraZona = (q) => (q === 'S' ? 'C' : q); // a zona segura fica no continente
export const precoZona = (a, b) => PR.zonas.tabela[a + b] ?? PR.zonas.tabela[b + a] ?? 0;
// a parte da tabela que a rota paga: 1 cruzando o mar para outra terra ou com curto m ou mais; senão d / curto
export function fatorCurto(a, b, d) { return a === 'S' && b === 'S' || terraZona(a) !== terraZona(b) ? 1 : Math.min(1, d / PR.zonas.curto); }
export function precoPack(pack, para, pts = 0, titulo = 0) { // titulo: bônus 'venda' do título em uso (Mercador), soma com o da profissão
  const P = PACKS[pack.k]; if (!P) return 0;
  if (packSeguro(pack, para)) return Math.round(PR.segura.preco * (1 + PR.mercador.preco * kMercador(pts) + titulo));
  const d = Math.hypot(para.x - pack.ox, para.z - pack.oz);
  if (PR.zonas?.ligada) { const a = zonaPack(pack.ox, pack.oz), b = zonaPack(para.x, para.z); return Math.round(precoZona(a, b) * fatorCurto(a, b, d) * (1 + PR.mercador.preco * kMercador(pts) + titulo)); }
  const area = Math.max(fatorArea(pack.ox, pack.oz), fatorArea(para.x, para.z));
  const navio = (pack.nav || 0) >= PR.navioMin ? PR.navio : 1;
  return Math.round(P.base * fatorDistancia(d) * PR.k * (1 + PR.mercador.preco * kMercador(pts) + titulo) * area * PR.extra * navio);
}
// mercado cheio (Quimera mgPkDm), guardado na conta (p.pkD = { '*': [n, ms] }). André 2026-12-02 (regra F): conta TODOS os
// packs que a pessoa entregou, em qualquer mercador (antes era por mercador e tipo, e trocar de mercador zerava a queda); só
// começa a cair depois de mais packs (livres), mas demora mais para recuperar (volta). Vale igual para jogador e bot.
const MERCADO_CHAVE = '*';
const mercadoN = (p, chave, agora) => { const e = p.pkD?.[chave]; if (!e) return 0; const s = e[0] - Math.max(0, agora - e[1]) / (PR.mercado.volta * 1000); return s > 0 ? s : 0; };
export const mercadoK = (p, npc, k, agora = Date.now()) => Math.max(PR.mercado.minimo, 1 - PR.mercado.cai * Math.max(0, mercadoN(p, MERCADO_CHAVE, agora) - PR.mercado.livres));
// a Regra F na entrega (pk, n: o pack e o mercador que recebe). André 2026-12-03 ("quero regra F nos packs da safe sim"):
// o pack da rota segura também conta e também cai (antes ficava de fora)
export const mercadoKPack = (p, n, pk, agora = Date.now()) => mercadoK(p, n.id, pk.k, agora);
export const mercadoContaPack = (p, n, pk, agora = Date.now()) => mercadoConta(p, n.id, pk.k, agora);
export function mercadoConta(p, npc, k, agora = Date.now()) {
  const D = p.pkD ||= {};
  for (const q of Object.keys(D)) if (mercadoN(p, q, agora) <= 0) delete D[q];
  D[MERCADO_CHAVE] = [mercadoN(p, MERCADO_CHAVE, agora) + 1, agora];
}
// valida o que vem da conta (progressoValido chama)
export function packValido(o) {
  if (!o || typeof o !== 'object' || !PACKS[o.k]) return null;
  const num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5;
  if (!num(o.ox) || !num(o.oz)) return null;
  const r = { k: o.k, ox: Math.round(o.ox), oz: Math.round(o.oz) };
  if (typeof o.mo === 'string' && o.mo.length < 24) r.mo = o.mo;
  if (num(o.nav) && o.nav > 0) r.nav = Math.round(o.nav);
  if (o.ra === 'chama' || o.ra === 'geada') r.ra = o.ra;
  if (o.rb === 1) r.rb = 1; // roubado da outra raça (GUERRA.roubado: paga mais)
  if (typeof o.cb === 'string' && o.cb.length < 48) r.cb = o.cb; // Carga da cidade: a cidade de onde saiu
  return r;
}
const lugarValido = (q) => (q && [q.x, q.z, q.ry].every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e4) ? { x: r2(q.x), z: r2(q.z), ry: r2(q.ry) } : null);
export const carrinhoNovo = () => ({ lv: 1, comb: 0, vida: V.carrinho.vida, vm: V.carrinho.vida, quebrado: false, packs: [], chao: null });
export function carrinhoValido(c) {
  if (!c || typeof c !== 'object') return null;
  const C = V.carrinho, n = carrinhoNovo();
  n.lv = Math.min(C.nivelMax, Math.max(1, c.lv | 0 || 1));
  n.comb = Math.min(C.galao * C.tanque, Math.max(0, +c.comb || 0));
  // vm: a vida máxima de quando gravou (André 2026-11-21: 400 -> 2500); mudou, a vida vai na mesma proporção
  const vm = +c.vm > 0 ? +c.vm : 400;
  n.vida = Math.min(C.vida, Math.max(0, Math.round((+c.vida || 0) * C.vida / vm)));
  n.quebrado = !!c.quebrado || n.vida <= 0;
  n.packs = (Array.isArray(c.packs) ? c.packs : []).map(packValido).filter(Boolean).slice(0, C.capacidade * C.nivelMax);
  n.chao = lugarValido(c.chao);
  return n;
}
export function navioValido(c) {
  if (!c || typeof c !== 'object') return null;
  const N = V.navio, vida = c.vida == null ? N.vida : Math.min(N.vida, Math.max(0, +c.vida || 0)); // casco (André 2026-11-21)
  return { porao: (Array.isArray(c.porao) ? c.porao : []).map(packValido).filter(Boolean).slice(0, N.porao), chao: lugarValido(c.chao), vida, quebrado: !!c.quebrado || vida <= 0 };
}
export const capacidadeCarrinho = (c) => V.carrinho.capacidade * Math.min(V.carrinho.nivelMax, Math.max(1, c?.lv | 0 || 1));
export const velCarrinho = (c) => V.carrinho.vel - V.carrinho.perdePorPack * Math.max(0, (c?.packs?.length || 0) - V.carrinho.packsLivres);
// água funda o bastante em (x, z)? (lago hoje; o mar entra na FASE 3)
export const fundoAgua = (x, z) => noLago(x, z)?.fundo || 0;
// o veículo k pode estar em (x, z)? carrinho fora da água; barquinho e navio só na água funda (a mesma conta do andouVeiculo)
export function lugarDoVeiculo(k, x, z) {
  const f = fundoAgua(x, z);
  if (k === 'carrinho') return f <= 0.3;
  if (k === 'barquinho') return f >= V.barquinho.fundo * 0.5;
  if (k === 'navio') return f >= V.navio.fundo * 0.5;
  return true;
}
// navio novo (André 2026-11-21, escuna de dois mastros de 12,8 m): quem pilota fica de pé atrás da roda do leme, a
// V.navio.leme m do meio do navio (o celular manda a posição do herói, não a do meio). O meio do navio é esta conta;
// ancorar, sair do jogo, morrer e a foto usam o meio (antes o navio ancorado pulava para onde o herói estava)
export function centroNavio(j) {
  const L = V.navio.leme || 0;
  return { x: r2(j.x - Math.sin(j.ry || 0) * L), z: r2(j.z - Math.cos(j.ry || 0) * L), ry: r2(j.ry || 0) };
}
// meia largura do convés do navio em z (local; -1 = fora dele, na frente da proa ou atrás da popa)
export function bocaNavio(lz) {
  const B = V.navio.solido.boca;
  if (lz < B[0][0] || lz > B[B.length - 1][0]) return -1;
  for (let i = 1; i < B.length; i++) if (lz <= B[i][0]) { const a = B[i - 1], b = B[i], t = (lz - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; }
  return -1;
}
// pontos do casco do navio [lx, lz] (do meio), de 1,5 em 1,5 m com os lados: os mesmos do app (andar.gd _NAV_CASCO)
const CASCO_PONTOS = [[0, 6.3], [0, 4.8], [0, 3.3], [0, 1.8], [0, 0.3], [0, -1.2], [0, -2.7], [0, -4.2], [0, -5.7],
  [0.9, 5], [-0.9, 5], [1.4, 3], [-1.4, 3], [1.6, 1], [-1.6, 1], [1.6, -1], [-1.6, -1], [1.5, -3], [-1.5, -3], [1.2, -5], [-1.2, -5], [0.9, -6.2], [-0.9, -6.2]];
// destravar (2026-12-17): os pontos do app (andar.gd _NAV_PONTOS [lx, lz, fundo]) com 0,3 m de sobra e um anel em volta
// do casco, para o navio não nascer encostado na margem de novo
const NAV_APP = [[0, 6, 0.35], [0, 3.5, 0.35], [1.4, 0, 0.3], [-1.4, 0, 0.3], [1.2, -3.5, 0.3], [-1.2, -3.5, 0.3], [0, -6, 0.3]]; // andar.gd _NAV_PONTOS
const NAV_DESTRAVA = [[0, 6, 0.65], [0, 3.5, 0.65], [1.4, 0, 0.6], [-1.4, 0, 0.6], [1.2, -3.5, 0.6], [-1.2, -3.5, 0.6], [0, -6, 0.6],
  [0, 7.3, 0.3], [0, -7.3, 0.3], [2.4, 0, 0.3], [-2.4, 0, 0.3], [2.1, 3, 0.3], [-2.1, 3, 0.3], [2.1, -3.5, 0.3], [-2.1, -3.5, 0.3]];
// navio bate em navio (André 2026-12-16: "os navios deveriam se colidir"): quantos pontos do casco do navio com o meio em
// (cx, cz), rumo r, caem dentro do casco de outro navio (lista {x, z, ry} = o meio), e os do outro dentro deste. Mesma conta
// do app (andar.gd _navio_em_navio). folga: m de casco a mais (a amurada)
export function cascoEmNavios(cx, cz, r, outros, folga = 0.15) {
  let n = 0;
  const dentro = (o, x, z) => { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz > 49) return false; const s = Math.sin(o.ry || 0), c = Math.cos(o.ry || 0), lz = dx * s + dz * c, w = bocaNavio(lz); return w >= 0 && Math.abs(dx * c - dz * s) <= w + folga; };
  const fx = Math.sin(r), fz = Math.cos(r), eu = { x: cx, z: cz, ry: r };
  for (const o of outros) {
    if (Math.abs(o.x - cx) > 14 || Math.abs(o.z - cz) > 14) continue;
    for (const [a, b] of CASCO_PONTOS) if (dentro(o, cx + fx * b + fz * a, cz + fz * b - fx * a)) n++;
    const ox = Math.sin(o.ry || 0), oz = Math.cos(o.ry || 0);
    for (const [a, b] of CASCO_PONTOS) if (dentro(eu, o.x + ox * b + oz * a, o.z + oz * b - ox * a)) n++;
  }
  return n;
}
// distância de (x, z) até o costado do navio ({x, z, ry} = o meio): 0 no convés; a amurada (0,28 m) conta como casco
export function distCasco(n, x, z) {
  if (!n) return Infinity;
  const B = V.navio.solido.boca, z0 = B[0][0], z1 = B[B.length - 1][0];
  const dx = x - n.x, dz = z - n.z, s = Math.sin(n.ry || 0), c = Math.cos(n.ry || 0), lx = dx * c - dz * s, lz = dx * s + dz * c;
  const w = bocaNavio(Math.min(z1, Math.max(z0, lz))) + 0.28;
  const ez = lz < z0 - 0.25 ? z0 - 0.25 - lz : lz > z1 + 0.6 ? lz - z1 - 0.6 : 0;
  return Math.hypot(Math.max(0, Math.abs(lx) - w), ez);
}
// o ponto do costado do navio ({x, z, ry} = o meio) mais perto de (x, z): onde o golpe e a magia de quem mira o navio
// acertam (André 2026-12-07, mirar o mercante); no convés, o próprio ponto
export function pontoCasco(n, x, z) {
  const B = V.navio.solido.boca, z0 = B[0][0], z1 = B[B.length - 1][0];
  const dx = x - n.x, dz = z - n.z, s = Math.sin(n.ry || 0), c = Math.cos(n.ry || 0);
  const lz = Math.min(z1, Math.max(z0, dx * s + dz * c)), w = bocaNavio(lz) + 0.28, lx = Math.min(w, Math.max(-w, dx * c - dz * s));
  return { x: n.x + lx * c + lz * s, z: n.z - lx * s + lz * c };
}
// (x, z) no convés de um destes navios ({x, z, ry} = o meio de cada um)? devolve { n, lx, lz } ou null
export function noConves(navios, x, z) {
  for (const n of navios) {
    const dx = x - n.x, dz = z - n.z; if (dx * dx + dz * dz > 49) continue;
    const s = Math.sin(n.ry || 0), c = Math.cos(n.ry || 0), lx = dx * c - dz * s, lz = dx * s + dz * c;
    const w = bocaNavio(lz); if (w >= 0 && Math.abs(lx) <= w + 0.15) return { n, lx, lz };
    // atracado (André 2026-11-30): a prancha do vão da escada até o cais também é do navio
    if (n.atr && Math.sign(lx) === n.atr && Math.abs(lz - V.navio.solido.escada) <= 0.45 && Math.abs(lx) <= bocaNavio(lz) + 1.1) return { n, lx, lz };
  }
  return null;
}
// André 2026-11-21 ("barcos e navios mercantes... surgem no meio do continente"): a água mais perto de (x, z) onde o
// veículo k cabe (anéis de 1 m até 20 m, depois de 3 m até raio). null = nenhuma
export function aguaMaisPerto(k, x, z, raio = 400) {
  if (lugarDoVeiculo(k, x, z)) return { x, z };
  for (let r = 1; r <= raio; r += r < 20 ? 1 : 3) {
    const n = Math.max(16, Math.min(96, Math.round(r * 2)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (lugarDoVeiculo(k, px, pz)) return { x: r2(px), z: r2(pz) };
    }
  }
  return null;
}
// barquinho de volta para a mochila; cheia, fica guardado à parte (prog.barcoFora) e volta quando abrir lugar
// cadeado (André 2026-11-15: "travei ele... e sumiu da bag"): o barquinho e o navio saem da mochila quando vão para a água e
// voltavam sem o cadeado; aí o Selecionar tudo / Vender vários pegava junto. prog.vcad lembra quem estava trancado.
export function tirarVeiculo(p, k) {
  for (let i = p.mochila.length - 1; i >= 0; i--) {
    const o = p.mochila[i]; if (!o || o.k !== k) continue;
    if (o.cad) (p.vcad ||= {})[k] = 1; else if (p.vcad) delete p.vcad[k];
    p.mochila[i] = null; return true;
  }
  return false;
}
export function guardarVeiculo(p, k) {
  if (!guardar(p.mochila, { k, n: 1, ...(p.vcad?.[k] ? { cad: 1 } : {}) })) return false;
  if (p.vcad) { delete p.vcad[k]; if (!Object.keys(p.vcad).length) delete p.vcad; }
  return true;
}
export function devolverBarquinho(p) { if (guardarVeiculo(p, 'barquinho')) delete p.barcoFora; else p.barcoFora = 1; } // voltou: a marca de fora (bot gravado remando, amiga.js guardarAmiga) sai junto
// o ponto mais perto do herói (anéis de 0,5 m, 24 direções, a da frente primeiro) que passa em ok(x, z)
export function acharPonto(j, ok, raio) {
  for (let r = 0.5; r <= raio + 0.01; r += 0.5) for (let i = 0; i < 24; i++) {
    const a = j.ry + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12), x = j.x + Math.sin(a) * r, z = j.z + Math.cos(a) * r;
    if (ok(x, z)) return { x: r2(x), z: r2(z) };
  }
  return null;
}

const VEIC_ALVO = 6; // s que o veículo mirado segue alvo depois do último golpe (travarVeiculo)
const VEIC_NOMES = 40; // de quantos em quantos passos a foto leva os nomes dos donos dos veículos
const vidaPct = (v, max) => (v.vida == null ? 100 : Math.max(0, Math.min(100, Math.round(v.vida / max * 100))));

export const Transporte = {
  // ---------- packs ----------
  mercadorPack(j, npcId) {
    const n = (this.mapa.npcs || []).find((o) => o.id === npcId && o.funcao === 'pack');
    return n && Math.hypot(n.x - j.x, n.z - j.z) <= PR.falar + 0.5 ? n : null;
  },
  // pode pôr no carrinho (parado, perto, com lugar)?
  carrinhoPerto(j, metros) {
    const c = j.prog.carrinho;
    if (!c || c.quebrado) return null;
    const pos = j.veiculo === 'carrinho' ? { x: j.x, z: j.z } : c.chao;
    return pos && Math.hypot(pos.x - j.x, pos.z - j.z) <= metros ? c : null;
  },
  // o navio dele ao alcance do porão: no leme, ou a até metros m do costado (distCasco)
  navioAoAlcance(j, metros = V.navio.casco) {
    const n = j.prog.navio;
    if (!n) return null;
    if (j.veiculo === 'navio') return n;
    return n.chao && distCasco(n.chao, j.x, j.z) <= metros + 0.5 ? n : null;
  },
  navioPerto(j, metros = V.navio.perto) {
    const n = j.prog.navio;
    if (!n) return null;
    const pos = j.veiculo === 'navio' ? { x: j.x, z: j.z } : n.chao;
    return pos && Math.hypot(pos.x - j.x, pos.z - j.z) <= metros ? n : null;
  },
  // pode fazer o pack nesse mercador agora? { motivo } ou { n, custo, cart }
  conferirPack(j, npcId) {
    const p = j.prog;
    const n = this.mercadorPack(j, npcId); if (!n) return { motivo: 'Chegue perto do mercador' };
    { const lib = motivoLibera(p, 'pack'); if (lib) return { motivo: `Packs: ${lib.toLowerCase()}` }; } // progressão (André 2026-11-10)
    const custo = custoPack(n.merch, p.prof.mer);
    const falta = Object.entries(custo).filter(([k, q]) => contar(p.mochila, k) < q);
    if (falta.length) return { motivo: 'Falta material: ' + falta.map(([k, q]) => `${ITENS[k].nome} ${contar(p.mochila, k)}/${q}`).join(', ') };
    // com pack nas costas: o carrinho parado a até PR.carrinho.npc m do mercador, com lugar. O herói anda até ele durante a
    // barrinha, põe o pack (msg 'por_carrinho', como na mão) e volta; nada vai sozinho das costas pro carrinho (André 2026-11-30)
    const c0 = p.carrinho, cart = p.pack && c0 && !c0.quebrado && c0.chao && j.veiculo !== 'carrinho' && Math.hypot(c0.chao.x - n.x, c0.chao.z - n.z) <= PR.carrinho.npc + 0.5 ? c0 : null;
    if (p.pack && !(cart && cart.packs.length < capacidadeCarrinho(cart))) return { motivo: `Suas costas já têm um pack. Deixe o carrinho a até ${PR.carrinho.npc} m do mercador (com lugar) ou entregue primeiro.` };
    if (vigorAgora(p.vigor) < vigorPack(p)) return { motivo: `Sem vigor: fazer um pack gasta ${String(vigorPack(p)).replace('.', ',')}` };
    return { n, custo, cart };
  },
  // a barrinha encheu: confere de novo, gasta e põe o pack nas costas (ou no carrinho). Devolve o motivo se não deu.
  fazerPackUm(j, npcId) {
    const id = j.id, p = j.prog, aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    const r = this.conferirPack(j, npcId); if (r.motivo) return r.motivo;
    if (p.pack) return 'Ponha o pack das costas no carrinho primeiro'; // passoFabrica espera ele pôr e voltar (packIda)
    const { n, custo } = r, P = PACKS[n.merch];
    const novo = { k: n.merch, ox: Math.round(n.x), oz: Math.round(n.z), mo: n.id, ra: this.racaDe?.(j) || 'chama' }; // ra: a raça de quem fez (pack roubado, André 2026-11-21)
    gastarVigor(p, vigorPack(p));
    for (const [k, q] of Object.entries(custo)) tirar(p.mochila, k, q);
    p.pack = novo; j.montado = null; aviso(`${P.nome} nas costas! Leve pra outro mercador.`);
    this.pontosProf(j, 'mer', PR.vigor / 2); // pontos pelo vigor cheio (o desconto não atrasa a profissão)
    this.evento({ t: 'pack', para: id, acao: 'fez', k: n.merch }); this.anotaPack(id, { fez: 1 });
    this.historia(j, 'pack_fez', { k: n.merch });
    j.progSujo = true; this.avisarProg(j);
    return '';
  },
  // só para o relatório das 9h (André 2026-12-26: "quantos pack fez e quantos falhou"): soma por quem fez ou entregou; o
  // server/diario-bots.js lê e zera a cada minuto. Não muda nada no jogo
  anotaPack(id, o) { const V = ((this.packVoltas ||= {})[id] ||= {}); for (const k in o) V[k] = (V[k] || 0) + (o[k] || 0); },
  // o pack era de uma etapa da história (apagada em 2026-12-22): o cérebro dos bots (shared/amiga.js, travado) ainda pergunta
  packDaMissao() { return ''; },
  // m = { acao, npc, de, i, g }
  pack(id, m) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.criando || !m) return;
    const p = j.prog, aviso = (texto) => this.evento({ t: 'aviso', para: id, texto }), agora = Date.now();
    const pronto = () => { j.progSujo = true; this.avisarProg(j); };
    // planando (ou caindo do planador) não põe pack nas costas: com pack não se plana (André 2026-12-26)
    if (['fazer', 'pegar', 'tirar_carrinho', 'tirar_porao'].includes(m.acao) && this.tempo - (j.planoT ?? -1e9) < 0.5) return aviso('Pouse primeiro');
    // fazer: a barrinha de criar (j.fabrica, igual a qualquer criação, André 2026-11-12) carrega e o pack sai no fim
    // (passoFabrica chama fazerPackUm, que confere tudo de novo). "Parar" na barrinha cancela sem gastar nada.
    if (m.acao === 'fazer') {
      if (j.fabrica) return aviso('Já está criando: espere terminar ou pare');
      const r = this.conferirPack(j, m.npc); if (r.motivo) return aviso(r.motivo);
      const nome = PACKS[r.n.merch].nome;
      let dur = tempoCriar({ custo: r.custo }), ida = null;
      if (r.cart) { // pack nas costas: a barrinha dura a ida até o carrinho e a volta (o app anda; o modo leve anda aqui)
        const c = r.cart.chao, d = Math.hypot(c.x - j.x, c.z - j.z), k = Math.max(0, d - PR.carrinho.encosta) / (d || 1);
        ida = { x: r2(j.x + (c.x - j.x) * k), z: r2(j.z + (c.z - j.z) * k), vx: r2(j.x), vz: r2(j.z), cx: c.x, cz: c.z };
        dur = Math.max(dur, (2 * Math.max(0, d - PR.carrinho.encosta)) / PR.carrinho.anda + 1.5);
      }
      j.fabrica = { pk: true, npc: r.n.id, k: 'pack', nome, n: 1, feito: 0, dur, fim: this.tempo + dur, ...(ida ? { ida } : {}) };
      this.evento({ t: 'fabricando', para: id, k: 'pack', nome, v: ida ? 'Guardando no carrinho e fazendo' : 'Fazendo', n: 1, feito: 0, dur, ...(ida ? { ida } : {}) });
      if (ida && j.leve) this.packIdaLeve?.(j, ida);
      return;
    }
    // a cidade do clã (shared/cidade.js): sentar nos bancos e comprar o cavalo do Estábulo
    if (m.acao === 'cidadeSentar') return this.sentarCidade?.(j, String(m.r || ''), aviso); // banco da praça e da taverna
    if (m.acao === 'cidadeCavalo') return this.comprarCavalo?.(j, aviso); // o cavalo do Estábulo da cidade (André 2026-12-19)
    if (m.acao === 'entregar') {
      const n = this.mercadorPack(j, m.npc); if (!n) return aviso('Chegue perto do mercador');
      // André 2026-11-28: a entrega é em terra, do lado do mercador (do convés ou do leme não vale)
      if (j.veiculo === 'navio' || this.aBordo(j.x, j.z, j.y)) return aviso('Desça do navio e entregue em terra, do lado do mercador');
      let lista = null, i = m.i | 0;
      if (m.de === 'costas') { if (!p.pack) return aviso('Você não está com pack nas costas'); }
      else if (m.de === 'carrinho') { const c = this.carrinhoPerto(j, V.carrinho.entregar); if (!c) return aviso('O carrinho precisa estar perto do mercador'); lista = c.packs; }
      else if (m.de === 'porao') { const nv = this.navioAoAlcance(j, V.navio.entregarCasco); if (!nv) return aviso('O navio precisa estar encostado perto do mercador. Ou traga o pack nas costas'); lista = nv.porao; }
      else return;
      const pk = lista ? lista[i] : p.pack; if (!pk) return;
      if (Math.hypot(n.x - pk.ox, n.z - pk.oz) < PR.perto) return aviso('Esse pack foi feito aqui. Leve pra outro mercador: quanto mais longe, mais paga!');
      const k = mercadoKPack(p, n, pk, agora), preco = Math.max(1, Math.round(precoPack(pk, n, p.prof.mer, bonusTitulo(p).venda || 0) * k * (1 + (this.vantagensDe?.(j).pack || 0)) * (pk.rb ? 1 + GUERRA.roubado : 1))); // vantagem S da Guilda: +5%; roubado: +25%
      if (lista) lista.splice(i, 1); else p.pack = null;
      mercadoContaPack(p, n, pk, agora);
      p.ouro = (p.ouro || 0) + preco; this.caixa?.(j, 'pack', preco);
      this.pontosProf(j, 'mer', preco / 10);
      this.anotaPack(id, { ent: 1, ouro: preco, roubado: pk.rb ? 1 : 0 });
      this.evento({ t: 'pack', para: id, acao: 'entregou', k: pk.k, ouro: preco, navio: (pk.nav || 0) >= PR.navioMin });
      this.historia(j, 'pack', { k: pk.k, npc: n.id, de: m.de });
      aviso(`Pack entregue! +${preco} de ouro` + (pk.rb ? ' (roubado: +25%)' : '') + ((pk.nav || 0) >= PR.navioMin ? ' (veio de navio!)' : '') + (k < 0.995 ? ` · mercado cheio: ${Math.round(k * 100)}%` : ''));
      return pronto();
    }
    if (m.acao === 'largar') {
      if (!p.pack) return;
      // perto de um palete com lugar (na base do clã): o pack vai pra cima dele e não some (André 2026-11-23)
      const A = this.paletePerto(j);
      if (A?.P) { this.packNoPalete(p.pack, A); p.pack = null; aviso('Pack guardado no palete (não some)'); return pronto(); }
      if (A?.cheio) return aviso(A.cheio === 'base' ? `A base do clã já guarda ${PALETE.porBase} packs nos paletes` : `Palete cheio (${PALETE.lugar.length} packs)`);
      this.packNoChao(p.pack, j.x - Math.sin(j.ry) * 0.7, j.z - Math.cos(j.ry) * 0.7);
      p.pack = null; aviso('Pack largado no chão: some em 30 min (só no palete ele fica)');
      return pronto();
    }
    // janela do palete (André 2026-11-23: "igualzinho do carrinho"): põe o pack das costas no lugar sl do palete p
    if (m.acao === 'palete_por') {
      if (!p.pack) return aviso('Traga um pack nas costas pra pôr no palete');
      let P = null; for (const L of this.lotes?.values?.() || []) { P = (L.pecas || []).find((o) => o.k === 'palete' && o.id === String(m.p)); if (P) break; }
      if (!P || Math.hypot(P.x - j.x, P.z - j.z) > PALETE.janela) return aviso('Chegue perto do palete');
      const bk = this.naTerraCla(P.x, P.z); if (!bk) return aviso('O palete só guarda dentro da base do clã');
      const sl = m.sl | 0; if (sl < 0 || sl >= PALETE.lugar.length) return;
      if (this.packsNoPalete(P.id).some((o) => o.sl === sl)) return aviso('Esse lugar já tem pack');
      this.packNoPalete(p.pack, { P, bk, sl }); p.pack = null; aviso('Pack guardado no palete (não some)');
      return pronto();
    }
    if (m.acao === 'pegar') {
      if (p.pack) return aviso('Suas costas já estão ocupadas');
      if (j.veiculo === 'carrinho') return aviso('Desça do carrinho primeiro');
      const g = this.packsChao.find((o) => o.g === m.g); if (!g || Math.hypot(g.x - j.x, g.z - j.z) > (g.fica ? PALETE.janela : PR.pegar + 0.5)) return; // palete: pela janela dele, de perto do grupo
      if (!this.podePegarPack(j, g)) return aviso('Esse pack está no palete de outro clã: só o clã dono pega');
      // largado fora do palete qualquer um pega, até dentro da cidade (André 2026-12-26: "pode pegar até outro clã inimigo")
      this.packsChao.splice(this.packsChao.indexOf(g), 1);
      p.pack = packValido(g); j.montado = null;
      // pack da outra raça (caiu de um bot da emboscada ou de um inimigo): roubado, paga mais; o seu de volta não é
      if (p.pack) { if ((g.ra || 'chama') !== (this.racaDe?.(j) || 'chama')) p.pack.rb = 1; else delete p.pack.rb; }
      aviso('Pegou: ' + PACKS[g.k].nome + (p.pack?.rb ? ' (roubado: vale mais!)' : ''));
      return pronto();
    }
    // costas <-> carrinho <-> porão do navio
    if (m.acao === 'por_carrinho' || m.acao === 'tirar_carrinho') {
      const c = this.carrinhoPerto(j, V.carrinho.carregar); if (!c) return aviso('Chegue perto do carrinho');
      if (m.acao === 'por_carrinho') {
        if (!p.pack) return; if (c.packs.length >= capacidadeCarrinho(c)) return aviso(`Carrinho cheio (${c.packs.length}/${capacidadeCarrinho(c)})`);
        c.packs.push(p.pack); p.pack = null;
      } else {
        if (p.pack) return aviso('Suas costas já estão ocupadas'); const pk = c.packs[m.i | 0]; if (!pk) return;
        c.packs.splice(m.i | 0, 1); p.pack = pk;
      }
      return pronto();
    }
    if (m.acao === 'por_porao' || m.acao === 'tirar_porao' || m.acao === 'carrinho_porao' || m.acao === 'porao_carrinho') {
      const nv = this.navioAoAlcance(j); if (!nv || !nv.chao && j.veiculo !== 'navio') return aviso('Chegue perto do navio (do lado dele ou no convés)');
      // André 2026-11-30 (remoção aprovada: "carregar e descarregar o mercante só por cima, não ter como tá agora, que eu
      // chego só perto dele, clico nele e eu já consigo carregar"): o porão só a bordo (subindo pela prancha ou pela
      // escada); Carregar/Descarregar o carrinho inteiro de uma vez saiu do jogo. O modo leve (sem corpo na tela) segue
      // como era: lá o servidor anda o herói.
      if (!j.leve) {
        if (m.acao === 'carrinho_porao' || m.acao === 'porao_carrinho') return aviso('O mercante agora carrega só a bordo: leve os packs pela prancha, ou mande os recrutas (De Carrinho, Pra Mercante)');
        const q = j.veiculo === 'navio' ? { n: { dono: j.id } } : this.aBordo(j.x, j.z, j.y);
        if (!q || q.n.dono !== j.id) return aviso('Suba no navio pra mexer no porão (pela prancha do cais ou pela escada)');
      }
      const cap = V.navio.porao;
      if (m.acao === 'por_porao') { if (!p.pack) return; if (nv.porao.length >= cap) return aviso('Porão cheio'); nv.porao.push(p.pack); p.pack = null; }
      else if (m.acao === 'tirar_porao') { if (p.pack) return aviso('Suas costas já estão ocupadas'); const pk = nv.porao[m.i | 0]; if (!pk) return; nv.porao.splice(m.i | 0, 1); p.pack = pk; }
      else {
        const c = this.carrinhoPerto(j, V.navio.perto + 7), q = c && (j.veiculo === 'carrinho' ? j : c.chao), meio = nv.chao || centroNavio(j);
        if (!c || !q || distCasco(meio, q.x, q.z) > V.navio.carrinhoCasco + 0.5) return aviso('Traga o carrinho pra perto do navio');
        if (m.acao === 'carrinho_porao') while (c.packs.length && nv.porao.length < cap) nv.porao.push(c.packs.shift());
        else while (nv.porao.length && c.packs.length < capacidadeCarrinho(c)) c.packs.push(nv.porao.shift());
      }
      return pronto();
    }
  },
  // pack no chão (em qualquer lugar): some em PACK_CHAO_DURA s; no máximo MAX_CHAO no mundo (os dos paletes não contam)
  packNoChao(pk, x, z) {
    this.packsChao ||= [];
    if (this.packsChao.filter((o) => !o.fica).length >= MAX_CHAO) { const i = this.packsChao.findIndex((o) => !o.fica); if (i >= 0) this.packsChao.splice(i, 1); }
    this.packsChao.push({ ...pk, g: 'g' + (this.proxPack = (this.proxPack || 0) + 1), x: r2(x), z: r2(z), fim: this.tempo + PACK_CHAO_DURA });
  },
  // ---------- palete de packs (André 2026-11-23: "uma área que você marca como se fosse um armazém ... como se fosse
  // pallets para botar os packs em cima"; "O único lugar onde o pack fica valendo de não sumir é dentro dos pallets") ----------
  // O palete (CONSTRUCOES.palete) é peça de construção; só vale dentro da base de um clã (CLA.base.pegada m do centro).
  // Cada um guarda PALETE.lugar.length (5) packs em cima; sem teto por base (PALETE.porBase 0: o limite é o espaço de
  // construir), fora do limite MAX_CHAO. Pack no palete não some (nem pelo tempo, nem no reinício: tabela mundo 'packs_base'); qualquer um
  // que chegar pega (a base não é zona segura). Palete desmontado: o que estava em cima vira pack comum (30 min).
  naTerraCla(x, z) {
    // a terra da cidade grande passa da pegada antiga (44 m): o palete da beira também guarda (2026-12-26)
    for (const B of Object.values(this.basesCla || {})) { const R = Math.max(CLA.base.pegada, B.cidade ? raioCidade(B) : 0); if (Math.abs(B.x - x) < R && Math.abs(B.z - z) < R && Math.hypot(B.x - x, B.z - z) < R) return B.k; }
    return null;
  },
  // a chave da base do clã de j ('j' + conta do líder ou 'n' + id do clã bot): o líder (jogador ou bot) e os recrutas
  chaveClaDe(j) {
    if (!j) return null;
    if (!j.bot) return this.chaveBase?.(j) || null;
    const x = (this.amigosIa || []).find((o) => o.amiga === j); if (!x) return null;
    const A = x.AMIGA, C = CLAS_NPC.find((o) => o.lider === A.id || o.id === A.clanpc);
    if (C) return 'n' + C.id;
    if (A.recruta && A.lider != null) return 'j' + String(A.lider).replace(/[^\w]/g, '').slice(0, 30);
    return null;
  },
  // André 2026-11-23: "só quem pode pegar os packs dentro da base são as pessoas do clã ... meus NPCs e eu"
  podePegarPack(j, o) { return !o?.fica || (!!o.bk && this.chaveClaDe(j) === o.bk); },
  packsNaBase(bk) { let n = 0; for (const o of this.packsChao || []) if (o.fica && o.bk === bk) n++; return n; },
  packsNoPalete(id) { return (this.packsChao || []).filter((o) => o.fica && o.pal === id); },
  // os lugares de cima do palete P (girado por P.r), em coordenadas do mundo
  lugaresPalete(P) {
    const PL = PALETE, gira = (P.r | 0) & 1;
    return PL.lugar.map(([a, b]) => (gira ? { x: P.x + b, z: P.z + a } : { x: P.x + a, z: P.z + b }));
  },
  // o palete com lugar livre mais perto de j (até PALETE.perto m), dentro de uma base: { P, bk, sl } ou { cheio } ou null
  paletePerto(j) {
    let best = null, bd = PALETE.perto, cheio = null;
    for (const L of this.lotes?.values?.() || []) for (const P of L.pecas || []) {
      if (P.k !== 'palete') continue;
      const d = Math.hypot(P.x - j.x, P.z - j.z); if (d > bd) continue;
      const bk = this.naTerraCla(P.x, P.z); if (!bk) continue;
      const ocup = new Set(this.packsNoPalete(P.id).map((o) => o.sl));
      const sl = PALETE.lugar.findIndex((_, i) => !ocup.has(i));
      if (sl < 0) { cheio = 'palete'; continue; }
      if (PALETE.porBase > 0 && this.packsNaBase(bk) >= PALETE.porBase) { cheio = 'base'; continue; }
      bd = d; best = { P, bk, sl };
    }
    return best || (cheio ? { cheio } : null);
  },
  packNoPalete(pk, A) {
    const q = this.lugaresPalete(A.P)[A.sl];
    this.packsChao ||= [];
    this.packsChao.push({ ...pk, g: 'g' + (this.proxPack = (this.proxPack || 0) + 1), x: r2(q.x), z: r2(q.z), fim: Infinity, fica: 1, bk: A.bk, pal: A.P.id, sl: A.sl });
  },
  // a cada 2 s: pack em palete que sumiu (desmontado, lote devolvido) ou saiu da base vira pack comum
  conferirPaletes() {
    if (this.tempo < (this.paleteT || 0)) return; this.paleteT = this.tempo + 2;
    let ids = null;
    for (const o of this.packsChao || []) {
      if (!o.fica) continue;
      if (!ids) { ids = new Map(); for (const L of this.lotes?.values?.() || []) for (const P of L.pecas || []) if (P.k === 'palete') ids.set(P.id, P); }
      const P = ids.get(o.pal);
      if (!P || !this.naTerraCla(P.x, P.z)) { o.fica = 0; o.fim = this.tempo + PACK_CHAO_DURA; delete o.pal; delete o.sl; delete o.bk; }
    }
  },
  // os packs dos paletes, para a tabela mundo 'packs_base' (só quando mudou; null = igual ao último)
  packsBaseParaSalvar() {
    const l = [...(this.packsChao || []), ...(this.packsGuardados || [])].filter((o) => o.fica).map(({ g, fim, fica, ...pk }) => pk);
    const chave = JSON.stringify(l);
    if (chave === this.packsBaseSalvos) return null;
    this.packsBaseSalvos = chave;
    return l;
  },
  carregarPacksBase(lista) {
    if (!Array.isArray(lista)) return;
    for (const o of lista) {
      const pk = packValido(o); if (!pk || !Number.isFinite(+o.x) || !Number.isFinite(+o.z) || typeof o.pal !== 'string') continue; // só os de palete (o do #808, solto no chão, não volta)
      this.packsChao ||= [];
      this.packsChao.push({ ...pk, g: 'g' + (this.proxPack = (this.proxPack || 0) + 1), x: r2(+o.x), z: r2(+o.z), fim: Infinity, fica: 1, bk: String(o.bk || ''), pal: o.pal, sl: o.sl | 0 });
    }
    this.packsBaseSalvos = JSON.stringify((this.packsChao || []).filter((o) => o.fica).map(({ g, fim, fica, ...pk }) => pk));
    this.guardarPacksBase();
  },
  // os packs dos paletes de uma cidade recolhida (shared/base.js recolherBases) esperam fora do mundo e voltam com ela
  guardarPacksBase() {
    const G = this.basesGuardadas; if (!G || !this.packsChao?.some((o) => o.fica && G[o.bk])) return;
    (this.packsGuardados ||= []).push(...this.packsChao.filter((o) => o.fica && G[o.bk]));
    this.packsChao = this.packsChao.filter((o) => !(o.fica && G[o.bk]));
  },
  soltarPacksBase(k) {
    const l = (this.packsGuardados || []).filter((o) => o.bk === k); if (!l.length) return;
    this.packsGuardados = this.packsGuardados.filter((o) => o.bk !== k); (this.packsChao ||= []).push(...l);
  },
  // ---------- veículos ----------
  // o carrinho está no mundo (no chão ou dirigindo): na mochila ele fica travado (não vende, não joga fora, não troca)
  // André 2026-11-21: o navio também ("igual ao carrinho na bag"): na água ou no leme, fica travado na mochila
  carrinhoFora(j, it) {
    if (it?.k === 'navio') return this.navioFora(j);
    if (it && it.k !== 'carrinho') return false;
    return !!(j.prog.carrinho?.chao || j.veiculo === 'carrinho');
  },
  navioFora(j) { return !!(j.prog.navio?.chao || j.veiculo === 'navio'); },
  // m = { acao: 'colocar'|'subir'|'descer'|'guardar'|'abastecer'|'consertar'|'melhorar', k, x, z, ry }
  veiculo(id, m) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.criando || !m) return;
    const p = j.prog, aviso = (texto) => this.evento({ t: 'aviso', para: id, texto }), C = V.carrinho;
    const pronto = () => { j.progSujo = true; this.avisarProg(j); };
    const num = (v) => typeof v === 'number' && Number.isFinite(v);
    if (m.acao === 'destravar') return this.destravarVeiculo(j, m.k); // André 2026-12-17: botão Destravar (navio mercante e carrinho)
    if (m.acao === 'colocar') {
      const k = m.k; if (!V[k] || contar(p.mochila, k) < 1) return;
      if (k === 'carrinho' && this.carrinhoFora(j)) return this.veiculo(id, { acao: 'recolher' }); // o travado na mochila: volta
      if (k === 'navio' && this.navioFora(j)) return this.veiculo(id, { acao: 'recolher_navio' });
      if (j.veiculo) return aviso('Desça primeiro');
      if (this.naDungeon(j)) return aviso(this.motivoSemMontaria(j)); // André 2026-12-26
      // sem lugar escolhido: o carrinho vai na frente do herói; barco e navio na água funda mais perto (até 6 m)
      const precisa = k === 'carrinho' ? null : V[k].fundo, q = num(m.x) && num(m.z) ? { x: m.x, z: m.z }
        : precisa == null ? { x: j.x + Math.sin(j.ry) * 1.6, z: j.z + Math.cos(j.ry) * 1.6 }
        // o navio não nasce em cima do cais (André 2026-11-28: passava por dentro dele); sem lugar livre, como antes
          : (k === 'navio' && acharPonto(j, (a, b) => fundoAgua(a, b) >= precisa && !this.cascoNoCais(a, b, num(m.ry) ? m.ry : j.ry) && !cascoEmNavios(a, b, num(m.ry) ? m.ry : j.ry, this.naviosNoMundo().filter((o) => o.dono !== j.id)), 6)) || acharPonto(j, (a, b) => fundoAgua(a, b) >= precisa && (k !== 'navio' || !cascoEmNavios(a, b, num(m.ry) ? m.ry : j.ry, this.naviosNoMundo().filter((o) => o.dono !== j.id))), 6); // nem dentro de outro navio (16/12)
      // André 2026-12-07 ("tô em cima do cais, sempre ele vai summonar no sentido de saída"): em cima do cais (ou a até
      // ATRACA.invocar m dele) o navio já nasce atracado no lugar do cais, com a proa para o mar; nunca de bico para dentro
      // nem cruzando o tablado. Lugar ocupado por outro navio: como antes.
      const noCais = k === 'navio' && !p.navio?.chao && this.atracaInvocar(j);
      if (noCais) {
        p.navio ||= { porao: [], chao: null, vida: V.navio.vida, quebrado: false }; p.navio.chao = { x: noCais.x, z: noCais.z, ry: noCais.ry };
        aviso(ATRACA.ponta ? 'Navio atracado na ponta do cais! Suba pela prancha ou toque nele pra zarpar.' : 'Navio atracado no cais, com a proa para a saída! Suba pela prancha ou toque nele pra zarpar.');
        return pronto();
      }
      if (!q) return aviso(k === 'navio' ? 'Chegue na beira de água funda pra colocar o navio' : 'Chegue na beira da água pra usar o barquinho');
      const x = q.x, z = q.z, ry = num(m.ry) ? m.ry : j.ry;
      if (Math.hypot(x - j.x, z - j.z) > 6.5) return;
      if (k === 'carrinho') {
        // Quimera (André 2026-11-09): o carrinho fica na mochila, travado e com outro ícone, enquanto está no mundo
        // píer em pente (André 2026-12-16): o carrinho não entra no cais; fica em terra, antes dos frades
        if (ATRACA.pente && this.cantosForaDoCais(x, z, ry, 0.1)) return aviso(PIER_SEM_CARRINHO);
        if (fundoAgua(x, z) > 0.05 && !(this.caisEm(x, z, 0.3) && !ATRACA.pente)) return aviso('O carrinho não entra na água.');
        p.carrinho ||= carrinhoNovo(); p.carrinho.chao = this.vagaCarrinho(x, z) || { x: r2(x), z: r2(z), ry: r2(ry) };
        aviso('Carrinho no chão! Toque nele pra dirigir, abastecer e carregar. Pra guardar, toque nele na mochila (de qualquer distância).');
      } else if (k === 'barquinho') {
        // André 2026-12-03: em cima do cais/deck não se invoca o barquinho (o herói ficava dentro dele sobre o tablado); vale pra bots
        if (this.caisEm(j.x, j.z, 0.3) || this.caisEm(x, z, 0.3)) return aviso('Desça do cais pra usar o barquinho: chame da água ou da margem');
        if (fundoAgua(x, z) < V.barquinho.fundo) return aviso('Chegue na beira da água pra usar o barquinho');
        tirarVeiculo(p, 'barquinho'); j.veiculo = 'barquinho'; j.montado = null; j.x = x; j.z = z; j.y = AGUA.nivel;
        this.evento({ t: 'veiculo', para: id, acao: 'subiu', k, x: r2(x), z: r2(z), ry: r2(ry) });
        aviso('No barquinho! Pra descer, toque no botão do barco (longe da margem você sai nadando).');
      } else if (k === 'navio') {
        if (p.navio?.chao) return aviso('Você já tem um navio na água');
        if (fundoAgua(x, z) < V.navio.fundo) return aviso('Chegue na beira de água funda pra colocar o navio');
        p.navio ||= { porao: [], chao: null, vida: V.navio.vida, quebrado: false }; p.navio.chao = { x: r2(x), z: r2(z), ry: r2(ry) };
        aviso('Navio na água! Toque nele pra carregar, descarregar e zarpar. Pra guardar, toque nele na mochila (de qualquer distância).');
      }
      return pronto();
    }
    if (m.acao === 'subir') {
      if (j.veiculo) return;
      if (this.naDungeon(j)) return aviso(this.motivoSemMontaria(j)); // o carrinho parado lá em cima também não (a distância é só no plano)
      if (m.k === 'carrinho') {
        const c = p.carrinho; if (!c?.chao || Math.hypot(c.chao.x - j.x, c.chao.z - j.z) > C.perto + 0.5) return aviso('Chegue perto do carrinho');
        if (c.quebrado) return aviso('O carrinho está quebrado. Toque nele pra consertar.');
        j.veiculo = 'carrinho'; j.montado = null; j.x = c.chao.x; j.z = c.chao.z; j.ry = c.chao.ry; c.chao = null;
        if (c.comb <= 0) aviso('Sem combustível! Abasteça (toque no carrinho).');
      } else if (m.k === 'navio') {
        const n = p.navio; if (!n?.chao || Math.hypot(n.chao.x - j.x, n.chao.z - j.z) > V.navio.perto + 0.5) return aviso('Chegue perto do navio e toque de novo');
        if (n.quebrado) return aviso('O navio está avariado. Conserte antes de zarpar (toque no navio).');
        // André 2026-11-30 (remoção aprovada): o carrinho não precisa mais ser esvaziado nem desmontado pra pegar o leme. Ele fica
        // onde está (no cais, até com packs), por sua conta e risco (a Geada pode quebrar); recrutas podem proteger (Proteger >
        // Carrinho). Pra levar junto, guarde na mochila antes (Guardar) ou toque nele na mochila de qualquer distância.
        if (p.carrinho?.chao && Math.hypot(p.carrinho.chao.x - j.x, p.carrinho.chao.z - j.z) < 25) aviso(p.carrinho.packs.length ? `O carrinho ficou no cais com ${p.carrinho.packs.length} pack(s). Cuidado com a Geada!` : 'O carrinho ficou no cais.');
        j.veiculo = 'navio'; j.montado = null; j.x = n.chao.x; j.z = n.chao.z; j.ry = n.chao.ry; j.y = AGUA.nivel; j.navioAndou = 0; n.chao = null;
        aviso('Você está no leme! Pra descer, chegue devagar perto da margem e toque no botão do barco.');
      } else return;
      this.evento({ t: 'veiculo', para: id, acao: 'subiu', k: m.k, x: r2(j.x), z: r2(j.z), ry: r2(j.ry) });
      return pronto();
    }
    // largar o leme no meio da água (André 2026-11-21, navio sólido): o navio fica ancorado ali e o herói fica de pé no
    // convés, atrás da roda do leme (anda pelo navio, pula na água ou pega o leme de novo pela janela do navio)
    if (m.acao === 'largar_leme') {
      if (j.veiculo !== 'navio') return;
      // André 2026-12-07: perto do lugar do cais o navio não pula mais para ele: desliza até lá (o mesmo do botão Atracar) e
      // só então larga o leme (o app manda de novo com ja = 1 no fim do deslize). suave: o app que sabe deslizar (o jogo; o
      // painel e o modo leve seguem com o encaixe de antes)
      if (m.suave && !m.ja) { const A = this.atracaBotao(j), q = centroNavio(j); if (A && Math.hypot(A.x - q.x, A.z - q.z) <= ATRACA.raio) return this.mandarAtracar(j, A); }
      const atr = this.pararNavio(j, true); j.veiculo = null; j.y = AGUA.nivel + V.navio.solido.conves;
      aviso(atr ? 'Navio atracado no cais! Desça pela prancha da escada do lado. Os recrutas carregam e descarregam por ela.' : 'Navio parado aqui. Ande pelo convés; pra navegar de novo, toque no navio.');
      this.evento({ t: 'veiculo', para: id, acao: 'desceu', k: 'navio', x: r2(j.x), z: r2(j.z), leme: 1 });
      return pronto();
    }
    // botão Atracar (André 2026-12-07): o servidor escolhe o lugar livre e o app leva o navio deslizando até ele
    if (m.acao === 'atracar') {
      if (j.veiculo !== 'navio') return;
      const A = this.atracaBotao(j); if (!A) return aviso(ATRACA.pente ? 'Chegue perto da ponta de um dente livre do cais, pelo mar, pra atracar' : ATRACA.ponta ? 'Chegue perto da ponta do cais pra atracar' : 'Chegue perto do cais, do lado do guindaste, pra atracar');
      return this.mandarAtracar(j, A);
    }
    if (m.acao === 'descer') {
      const k = j.veiculo; if (!k) return;
      // onde o herói pisa depois (o celular acha a margem; aqui só conferimos que é terra perto)
      let sx = num(m.x) ? m.x : j.x, sz = num(m.z) ? m.z : j.z, nado = false;
      if (k !== 'carrinho') {
        let q = null; // a margem mais perto (terra firme)
        if (!(num(m.x) && num(m.z)) && (q = acharPonto(j, (a, b) => fundoAgua(a, b) <= 0.05, k === 'navio' ? V.navio.cabe + 3 : 4))) { sx = q.x; sz = q.z; }
        const longe = (!(num(m.x) && num(m.z)) && !q) || Math.hypot(sx - j.x, sz - j.z) > (k === 'navio' ? V.navio.cabe + 3 : 4) || fundoAgua(sx, sz) > AGUA.peito - 0.3;
        if (longe) {
          if (k !== 'barquinho') return aviso('Chegue mais perto da margem pra descer');
          sx = j.x; sz = j.z; nado = true; // André 2026-12-26: o barquinho se desmonta no meio da água, e o herói sai nadando
        }
      }
      if (k === 'barquinho' && p.mochila.indexOf(null) < 0) return aviso('Mochila cheia: libere um lugar pra guardar o barquinho');
      if (k === 'carrinho') p.carrinho.chao = this.vagaCarrinho(j.x, j.z) || { x: r2(j.x), z: r2(j.z), ry: r2(j.ry) }; // a vaga do cais: encaixa
      else if (k === 'navio') aviso(this.pararNavio(j, false) ? 'Navio atracado no cais. Ele fica aqui até você pegar o leme de novo.' : 'Navio ancorado. Ele fica aqui até você voltar.');
      else if (k === 'barquinho') guardarVeiculo(p, 'barquinho');
      j.veiculo = null;
      if (k !== 'carrinho') { j.x = sx; j.z = sz; }
      this.evento({ t: 'veiculo', para: id, acao: 'desceu', k, x: r2(j.x), z: r2(j.z), ...(nado ? { nado: 1 } : {}) });
      return pronto();
    }
    // recolher (Quimera, André 2026-11-09): tocar no carrinho travado na mochila traz ele de volta de qualquer distância;
    // dirigindo, você desce. Os packs que estavam nele ficam no chão onde ele estava.
    if (['recolher', 'recolher_navio', 'guardar'].includes(m.acao) && j.embAte > this.tempo && this.emboscadaAtiva?.(j)) return aviso('Em emboscada! Não dá pra guardar agora: defenda a carga ou fuja.');
    if (m.acao === 'consertar_navio') return this.consertarNavio(j);
    if (m.acao === 'recolher') {
      const c = p.carrinho; if (!this.carrinhoFora(j)) return;
      if (contar(p.mochila, 'carrinho') < 1 && !guardar(p.mochila, { k: 'carrinho', n: 1 })) return aviso('Mochila cheia');
      if (j.veiculo === 'carrinho') {
        c.chao = { x: r2(j.x), z: r2(j.z), ry: r2(j.ry) }; j.veiculo = null;
        this.evento({ t: 'veiculo', para: id, acao: 'desceu', k: 'carrinho', x: r2(j.x), z: r2(j.z) });
      }
      c.packs.forEach((pk, i) => this.packNoChao(pk, c.chao.x + (i % 2 ? 1 : -1) * 1.2, c.chao.z + 0.8 + Math.floor(i / 2) * 0.7));
      aviso(c.packs.length ? 'Carrinho de volta na mochila. Os packs ficaram no chão onde ele estava.' : 'Carrinho de volta na mochila');
      c.packs = []; c.chao = null;
      return pronto();
    }
    // o navio travado na mochila (André 2026-11-21): tocar nele guarda de qualquer distância. No leme, o herói fica na
    // água onde o navio estava. Os packs do porão vão para a margem mais perto do navio (como o carrinho deixa no chão).
    if (m.acao === 'recolher_navio') {
      const n = p.navio; if (!this.navioFora(j)) return;
      if (contar(p.mochila, 'navio') < 1 && !guardarVeiculo(p, 'navio')) return aviso('Mochila cheia');
      const meio = j.veiculo === 'navio' ? centroNavio(j) : n.chao;
      if (j.veiculo === 'navio') {
        j.veiculo = null; j.y = AGUA.nivel;
        this.evento({ t: 'veiculo', para: id, acao: 'desceu', k: 'navio', x: r2(j.x), z: r2(j.z), nado: 1 });
      }
      if (n.porao.length) {
        const q = acharPonto({ x: meio.x, z: meio.z, ry: 0 }, (a, b) => fundoAgua(a, b) <= 0.05, 40) || meio;
        n.porao.forEach((pk, i) => this.packNoChao(pk, q.x + (i % 4 - 1.5) * 1.1, q.z + Math.floor(i / 4) * 0.9));
      }
      aviso(n.porao.length ? 'Navio de volta na mochila. Os packs do porão ficaram na margem mais perto dele.' : 'Navio de volta na mochila');
      n.porao = []; n.chao = null;
      return pronto();
    }
    if (m.acao === 'guardar') {
      if (m.k === 'carrinho') {
        const c = p.carrinho; if (!c?.chao || Math.hypot(c.chao.x - j.x, c.chao.z - j.z) > C.perto + 0.5) return aviso('Chegue perto do carrinho');
        if (contar(p.mochila, 'carrinho') < 1 && !guardar(p.mochila, { k: 'carrinho', n: 1 })) return aviso('Mochila cheia');
        c.packs.forEach((pk, i) => this.packNoChao(pk, c.chao.x + (i % 2 ? 1 : -1) * 1.2, c.chao.z + 0.8 + Math.floor(i / 2) * 0.7));
        if (c.packs.length) aviso('Os packs do carrinho ficaram no chão');
        c.packs = []; c.chao = null;
      } else if (m.k === 'navio') {
        const n = p.navio; if (!n?.chao || Math.hypot(n.chao.x - j.x, n.chao.z - j.z) > V.navio.perto + 0.5) return aviso('Chegue perto do navio e toque de novo');
        if (contar(p.mochila, 'navio') < 1 && !guardarVeiculo(p, 'navio')) return aviso('Mochila cheia');
        n.porao.forEach((pk, i) => this.packNoChao(pk, j.x + (i % 4 - 1.5) * 1.1, j.z + Math.floor(i / 4) * 0.9));
        aviso(n.porao.length ? 'Navio de volta na mochila. Os packs ficaram na margem.' : 'Navio guardado na mochila');
        n.porao = []; n.chao = null;
      } else return;
      return pronto();
    }
    // o resto é no carrinho (parado, perto)
    const c = p.carrinho;
    if (!c || (!c.chao && j.veiculo !== 'carrinho')) return aviso('Seu carrinho está na mochila');
    const pos = c.chao || j; if (Math.hypot(pos.x - j.x, pos.z - j.z) > C.perto + 0.5) return aviso('Chegue perto do carrinho');
    if (m.acao === 'abastecer') {
      const max = C.galao * C.tanque; if (c.comb >= max - 1) return aviso('Tanque cheio');
      if (contar(p.mochila, 'galao') < 1) return aviso('Sem combustível na mochila (crie na bancada: 3 milho + 1 carvão)');
      // n = quantos galões pôr de uma vez (o lugar do combustível na janela do carrinho: "Encher" põe até lotar)
      let n = Math.max(1, Math.min(C.tanque, Math.floor(+m.n) || 1));
      n = Math.min(n, contar(p.mochila, 'galao'), Math.ceil((max - c.comb) / C.galao));
      tirar(p.mochila, 'galao', n); c.comb = Math.min(max, c.comb + C.galao * n);
      this.evento({ t: 'veiculo', para: id, acao: 'abasteceu' });
      this.historia(j, 'veiculo', { k: 'abastecer' });
      return pronto();
    }
    if (m.acao === 'consertar') {
      if (c.vida >= C.vida && !c.quebrado) return;
      if (this.emCombateGuerra?.(j, c)) return aviso('Em combate não dá pra consertar. Afaste os inimigos primeiro.');
      const custo = c.quebrado ? C.consertoQuebrado : C.consertoParcial;
      const falta = Object.entries(custo).filter(([k, q]) => contar(p.mochila, k) < q);
      if (falta.length) return aviso('Pra consertar: ' + Object.entries(custo).map(([k, q]) => `${q} ${ITENS[k].nome}`).join(' + '));
      for (const [k, q] of Object.entries(custo)) tirar(p.mochila, k, q);
      c.quebrado = false; c.vida = C.vida; aviso('Carrinho consertado!');
      this.historia(j, 'veiculo', { k: 'consertar' });
      return pronto();
    }
    if (m.acao === 'melhorar') {
      if (c.quebrado) return;
      const n = c.lv + 1, custo = C.melhorar[n]; if (!custo) return aviso('O carrinho já está no nível máximo');
      { const lib = motivoLibera(p, 'carrinho', n); if (lib) return aviso(`Carrinho nível ${n}: ${lib.toLowerCase()}`); } // progressão (André 2026-11-10)
      if (!this.bancadaPerto(j)) return aviso('Melhore perto de uma bancada de trabalho');
      const tem = (k) => (k === 'ouro' ? p.ouro || 0 : contar(p.mochila, k));
      const falta = Object.entries(custo).filter(([k, q]) => tem(k) < q);
      if (falta.length) return aviso('Falta: ' + falta.map(([k, q]) => `${k === 'ouro' ? 'ouro' : ITENS[k].nome} ${tem(k)}/${q}`).join(', '));
      for (const [k, q] of Object.entries(custo)) if (k === 'ouro') { p.ouro -= q; this.caixa?.(j, 'carrinho', -q); } else tirar(p.mochila, k, q);
      c.lv = n; aviso(`Carrinho Nv ${n}! Agora leva ${capacidadeCarrinho(c)} packs.`);
      this.historia(j, 'veiculo', { k: 'melhorar', v: n });
      return pronto();
    }
  },
  // velocidade máxima (m/s) para conferir a posição que o celular manda; null = a de sempre
  velVeiculo(j) {
    if (j.veiculo === 'carrinho') return (j.prog.carrinho?.comb > 0 ? velCarrinho(j.prog.carrinho) : 0.4);
    if (j.veiculo === 'barquinho') return V.barquinho.vel;
    if (j.veiculo === 'navio') return V.navio.vel;
    return null;
  },
  // o celular mandou a posição nova (já conferida a velocidade): água/terra, combustível e o porão andando
  andouVeiculo(j, x, z, d) {
    const k = j.veiculo; if (!k) return true;
    // carrinho não entra na água (mas sobe no cais de madeira, André 2026-11-30); barquinho e navio não saem dela
    if (!lugarDoVeiculo(k, x, z) && !(k === 'carrinho' && !ATRACA.pente && this.caisEm(x, z, 0.3))) return false;
    if (k === 'carrinho') { const n = this.cantosForaDoCais(x, z, j.ry || 0, 0.45); if (n && n >= this.cantosForaDoCais(j.x, j.z, j.ry || 0, 0.45)) return false; } // não cai do cais (André 2026-11-30)
    if (k === 'carrinho') {
      const c = j.prog.carrinho; c.comb = Math.max(0, c.comb - d);
    } else if (k === 'navio') {
      for (const pk of j.prog.navio.porao) pk.nav = (pk.nav || 0) + d;
      if (j.prog.pack) j.prog.pack.nav = (j.prog.pack.nav || 0) + d; // o pack das costas também atravessou de navio
    }
    j.progSujo = true;
    return true;
  },
  // apanhou dentro do carrinho (Quimera): o carrinho leva 110% e o herói 20%
  golpeNoCarrinho(j, n) {
    if (j.veiculo !== 'carrinho') return n;
    const c = j.prog.carrinho, C = V.carrinho;
    c.vida = Math.max(0, c.vida - Math.round(n * C.golpe));
    this.evento({ t: 'veiculo', para: j.id, acao: 'dano', n: Math.round(n * C.golpe), vida: Math.round(c.vida) });
    if (c.vida <= 0) this.quebrarCarrinho(j);
    return Math.max(1, Math.round(n * C.heroi));
  },
  quebrarCarrinho(j) {
    const c = j.prog.carrinho, q = j.veiculo === 'carrinho' || !c.chao ? j : c.chao; // parado (emboscada): quebra onde está
    c.quebrado = true; c.vida = 0; c.chao = { x: r2(q.x), z: r2(q.z), ry: r2(q.ry || 0) };
    c.packs.forEach((pk, i) => this.packNoChao(pk, q.x + (i % 2 ? 1 : -1) * 1.2, q.z + 0.8 + Math.floor(i / 2) * 0.7));
    c.packs = []; if (j.veiculo === 'carrinho') j.veiculo = null;
    this.evento({ t: 'veiculo', para: j.id, acao: 'quebrou', x: r2(q.x), z: r2(q.z) });
    this.evento({ t: 'aviso', para: j.id, texto: 'O carrinho quebrou! Os packs caíram no chão. Toque nele pra consertar (8 lenha + 1 barra de ferro).' });
    j.progSujo = true; this.avisarProg(j);
  },
  // ---------- emboscada (André 2026-11-21, shared/guerra.js): bots batem no carrinho ou no navio ----------
  // n de dano no veículo k de j (parado ou com ele dirigindo); zerou, quebra (carrinho) ou fica avariado (navio)
  danoVeiculo(j, k, n, de = null) {
    const v = k === 'navio' ? j.prog.navio : j.prog.carrinho; if (!v || v.quebrado) return;
    // veículo dentro de uma cidade de clã não apanha, venha de onde vier o golpe (André 2026-12-24: um bot quebrou o
    // carrinho dele dentro da cidade e levou o pack). As outras zonas seguras já barram quem mira (veiculoAtacavel,
    // rouboAmiga, passoEmboscadaAmiga)
    const q = j.veiculo === k ? (k === 'navio' ? centroNavio(j) : j) : v.chao;
    if (q && naBaseSegura(q.x, q.z)) return;
    const max = k === 'navio' ? V.navio.vida : V.carrinho.vida;
    v.vida = Math.max(0, Math.min(max, v.vida ?? max) - Math.round(n)); v.danoT = this.tempo; j.progSujo = true;
    this.evento({ t: 'veiculo', para: j.id, acao: 'dano', k, n: Math.round(n), vida: Math.round(v.vida), max });
    if (v.vida > 0) { if (((this._avisoVeic ||= new Map()).get(j.id) || 0) < this.tempo) { this._avisoVeic.set(j.id, this.tempo + 8); this.avisarProg(j); } return; }
    if (k === 'carrinho') return this.quebrarCarrinho(j);
    // navio avariado: fica parado onde está (quem estava no leme fica no convés) até consertar
    v.quebrado = true;
    if (j.veiculo === 'navio') {
      v.chao = centroNavio(j); j.veiculo = null; j.y = AGUA.nivel + V.navio.solido.conves;
      this.evento({ t: 'veiculo', para: j.id, acao: 'desceu', k: 'navio', x: r2(j.x), z: r2(j.z), leme: 1 });
    }
    this.evento({ t: 'aviso', para: j.id, texto: `O navio foi avariado${de ? ' por ' + de.nome : ''}! Eles vão saquear o porão. Conserte (toque no navio) pra navegar de novo.` });
    this.avisarProg(j);
  },
  // conserto do casco (perto do navio, fora de combate): avariado = consertoQuebrado; só arranhado = consertoParcial
  consertarNavio(j) {
    const p = j.prog, n = p.navio, N = V.navio, aviso = (texto) => this.evento({ t: 'aviso', para: j.id, texto });
    const q = n && (n.chao || (j.veiculo === 'navio' ? centroNavio(j) : null)); if (!q || Math.hypot(q.x - j.x, q.z - j.z) > N.perto + 0.5) return aviso('Chegue perto do navio');
    if ((n.vida ?? N.vida) >= N.vida && !n.quebrado) return;
    if (this.emCombateGuerra?.(j, n)) return aviso('Em combate não dá pra consertar. Afaste os inimigos primeiro.');
    const custo = n.quebrado ? N.consertoQuebrado : N.consertoParcial;
    if (Object.entries(custo).some(([k, x]) => contar(p.mochila, k) < x)) return aviso('Pra consertar o navio: ' + Object.entries(custo).map(([k, x]) => `${x} ${ITENS[k].nome}`).join(' + '));
    for (const [k, x] of Object.entries(custo)) tirar(p.mochila, k, x);
    n.quebrado = false; n.vida = N.vida; aviso('Navio consertado!');
    j.progSujo = true; this.avisarProg(j);
  },
  // morreu: o pack das costas cai; o veículo fica onde estava (o barquinho volta para a mochila)
  morreuComCarga(j) {
    const p = j.prog;
    if (p.pack) { this.packNoChao(p.pack, j.x, j.z); p.pack = null; }
    if (j.veiculo === 'carrinho') p.carrinho.chao = { x: r2(j.x), z: r2(j.z), ry: r2(j.ry) };
    else if (j.veiculo === 'navio') p.navio.chao = centroNavio(j);
    else if (j.veiculo === 'barquinho') devolverBarquinho(p);
    j.veiculo = null;
  },
  // saiu do jogo dirigindo: o veículo fica onde ele está
  saiuComVeiculo(j) {
    if (!j?.veiculo) return;
    const p = j.prog;
    if (j.veiculo === 'carrinho') p.carrinho.chao = { x: r2(j.x), z: r2(j.z), ry: r2(j.ry) };
    else if (j.veiculo === 'navio') p.navio.chao = centroNavio(j);
    else if (j.veiculo === 'barquinho') devolverBarquinho(p);
    j.veiculo = null; j.progSujo = true;
  },
  // o que vai para a conta enquanto ele dirige (auditoria 2026-11-13): o veículo entra estacionado onde ele está, como se
  // tivesse saído agora. Sem isso, um reinício do servidor (todo merge) ou uma sessão nova no leme gravava o navio com
  // chao = null e fora da mochila: o navio sumia. O herói continua dirigindo; só a cópia gravada muda.
  progParaSalvar(j) {
    const p = j.prog; if (!j.veiculo) return p;
    const s = { ...p }, aqui = { x: r2(j.x), z: r2(j.z), ry: r2(j.ry) };
    if (j.veiculo === 'navio') s.navio = { ...(p.navio || { porao: [] }), chao: centroNavio(j) };
    else if (j.veiculo === 'carrinho') s.carrinho = { ...p.carrinho, chao: aqui };
    else if (j.veiculo === 'barquinho') { s.mochila = p.mochila.slice(); if (p.vcad) s.vcad = { ...p.vcad }; devolverBarquinho(s); } // cópia: o cadeado volta só na gravada
    return s;
  },
  // barquinho que ficou fora da mochila cheia: volta assim que abrir um lugar (chamado a cada gravação)
  voltarBarquinho(j) {
    const p = j.prog;
    // navio que foi para a água antes de ficar travado na mochila (André 2026-11-21): volta para ela, travado
    if (this.navioFora(j) && contar(p.mochila, 'navio') < 1 && guardarVeiculo(p, 'navio')) { j.progSujo = true; this.avisarProg(j); }
    if (p.barcoFora !== 1 || j.veiculo) return;
    if (guardarVeiculo(p, 'barquinho')) { delete p.barcoFora; j.progSujo = true; this.avisarProg(j); this.evento({ t: 'aviso', para: j.id, texto: 'O barquinho voltou para a mochila' }); }
  },
  // por que não pode montar nem planar agora ('' = pode), igual para jogador e bot (André 2026-12-26): na dungeon nada de
  // montaria, planador nem carrinho; com pack nas costas nada de montaria nem planador (o carrinho pode)
  motivoSemMontaria(j) {
    if (this.naDungeon(j)) return 'Na dungeon não dá pra usar montaria, planador nem veículo';
    if (j.prog?.pack) return 'Com pack nas costas não dá pra montar nem planar. Use o carrinho!';
    return '';
  },
  // vai entrar na dungeon dirigindo: o carrinho fica estacionado lá fora, onde ele está, com os packs
  estacionarNaEntrada(j) {
    const k = j.veiculo; if (!k) return;
    this.saiuComVeiculo(j);
    if (j.bot) return;
    this.evento({ t: 'veiculo', para: j.id, acao: 'desceu', k, x: r2(j.x), z: r2(j.z) });
    if (k === 'carrinho') this.evento({ t: 'aviso', para: j.id, texto: 'O carrinho ficou estacionado do lado de fora da dungeon' });
    this.avisarProg(j);
  },
  // por que não pode teleportar / montar agora ('' = pode)
  motivoCarga(j) {
    if (j.prog.pack) return 'Com pack nas costas não dá. Leve ele andando (ou no carrinho).';
    if (j.veiculo) return 'Desça primeiro';
    return '';
  },
  // barco ou navio em terra (André 2026-11-21: "barcos e navios mercantes... surgem no meio do continente"). Antes do
  // conserto do moverJogador, quando o servidor recusava a posição do celular (barco batendo na margem) ele mesmo andava
  // o herói pelo joystick, a pé, sem olhar o veículo: o barco subia na terra e ia continente adentro (e ficava ancorado
  // lá). Uma vez por segundo: quem está no barco em terra volta para a água mais perto; navio ancorado em terra também.
  passoVeiculos() {
    if ((this.tempo || 0) < (this._veicT || 0)) return;
    this._veicT = (this.tempo || 0) + 1;
    for (const j of this.jogadores.values()) {
      if (j.criando || !j.prog) continue;
      if (j.destrava) { const mot = this.destravaCancelada(j); if (mot) this.cancelarDestrava(j, mot); }
      const k = j.veiculo;
      if ((k === 'barquinho' || k === 'navio') && !j.morto && !lugarDoVeiculo(k, j.x, j.z)) {
        const q = aguaMaisPerto(k, j.x, j.z);
        if (q) { j.x = q.x; j.z = q.z; j.y = AGUA.nivel; j.cliente = null; this.corrigir(j); j.progSujo = true; if (j.ia) j.ia.barcoVolta = (j.ia.barcoVolta || 0) + 1; } // bot: ver barcoEmTerraAmiga
      }
      const n = j.prog.navio;
      if (ATRACA.pente) this.soltarVagaParada(j);
      if (n?.chao && !(this._semAgua ||= new WeakSet()).has(n.chao) && !lugarDoVeiculo('navio', n.chao.x, n.chao.z)) {
        const q = aguaMaisPerto('navio', n.chao.x, n.chao.z);
        if (q) { n.chao = { x: q.x, z: q.z, ry: n.chao.ry }; j.progSujo = true; } else this._semAgua.add(n.chao); // sem mar por perto: não procura de novo
      }
    }
  },
  // ---------- Destravar (André 2026-12-17: "um botão pra meio que resumonar o navio ou carrinho quando estiver travado... sem
  // ter que remover todos os packs... um cooldown razoável pra ninguém se aproveitar"; "reaparece o mais próximo possível
  // destravado, no máximo 10 metros") ----------
  // Qual veículo: o que ele dirige; a pé, o pedido (k) ou o mais perto dos dois, parado a até DESTRAVAR.perto m
  destravarQual(j, k) {
    if (j.veiculo === 'carrinho' || j.veiculo === 'navio') return { k: j.veiculo, dirigindo: true };
    const P = DESTRAVAR.perto, d = (kk) => { const v = j.prog[kk]?.chao; return v ? Math.hypot(v.x - j.x, v.z - j.z) : Infinity; };
    const l = ['carrinho', 'navio'].filter((kk) => (!k || kk === k) && d(kk) <= P[kk] + 0.5).sort((a, b) => d(a) - d(b));
    return l.length ? { k: l[0], dirigindo: false } : null;
  },
  // por que não dá agora ('' = dá): sem fuga de ataque (André aprovou: sem combate, sem inimigo perto, sem emboscada)
  motivoDestravar(j, k) {
    if (j.morto) return 'Morto não destrava';
    if (j.embAte > this.tempo && this.emboscadaAtiva?.(j)) return 'Em emboscada! Não dá pra destravar: defenda a carga ou fuja.';
    if ((j.combateAte || 0) > this.tempo || this.emCombateGuerra?.(j, j.prog[k])) return 'Em combate não dá pra destravar. Saia da luta primeiro.';
    if (this.inimigoPerto?.(j, j, DESTRAVAR.inimigo)) return 'Inimigo por perto: não dá pra destravar agora.';
    return '';
  },
  // tocou no botão: confere tudo e começa a barra de DESTRAVAR.barra s (tocar de novo desiste)
  destravarVeiculo(j, kPedido) {
    const aviso = (texto) => this.evento({ t: 'aviso', para: j.id, texto });
    if (j.destrava) return this.cancelarDestrava(j, 'Destravar cancelado');
    const q = this.destravarQual(j, kPedido === 'carrinho' || kPedido === 'navio' ? kPedido : null);
    if (!q) return aviso('Chegue perto do seu carrinho ou do seu navio pra destravar');
    const falta = (j.prog.destravaAte?.[q.k] || 0) - Date.now();
    if (falta > 0) { const s = Math.ceil(falta / 1000), mm = Math.floor(s / 60), ss = String(s % 60).padStart(2, '0'); return aviso(q.k === 'navio' ? `Destravar o navio de novo em ${mm}:${ss}` : `Destravar o carrinho de novo em ${mm}:${ss}`); }
    const mot = this.motivoDestravar(j, q.k); if (mot) return aviso(mot);
    const d = j.destrava = { k: q.k, dirigindo: q.dirigindo, t0: this.tempo, vida: j.vida, ca: j.combateAte || 0 };
    this.evento({ t: 'veiculo', para: j.id, acao: 'destrava', fase: 'comeca', k: q.k, dur: DESTRAVAR.barra });
    this.depois(DESTRAVAR.barra, () => { if (j.destrava === d && this.jogadores.get(j.id) === j) { const m = this.destravaCancelada(j); if (m) this.cancelarDestrava(j, m); else this.concluirDestrava(j); } });
  },
  // durante a barra: dano (no herói ou no veículo), luta, morte, desceu/subiu ou se afastou cancela
  destravaCancelada(j) {
    const d = j.destrava, v = j.prog[d.k];
    if (j.morto || !v) return 'Destravar cancelado';
    if (j.vida < d.vida - 0.5 || (j.combateAte || 0) > d.ca || (v.danoT != null && v.danoT >= d.t0)) return 'Atacado! Destravar cancelado';
    if (d.dirigindo ? j.veiculo !== d.k : (j.veiculo || !v.chao || Math.hypot(v.chao.x - j.x, v.chao.z - j.z) > DESTRAVAR.perto[d.k] + 2)) return 'Destravar cancelado';
    return '';
  },
  cancelarDestrava(j, motivo) {
    if (!j.destrava) return;
    j.destrava = null;
    this.evento({ t: 'veiculo', para: j.id, acao: 'destrava', fase: 'cancela' });
    if (motivo) this.evento({ t: 'aviso', para: j.id, texto: motivo });
  },
  // fim da barra: o veículo aparece no lugar livre mais perto (packs e porão juntos, nada cai no chão)
  concluirDestrava(j) {
    const d = j.destrava; j.destrava = null;
    const p = j.prog, k = d.k, v = p[k];
    const agora = d.dirigindo ? (k === 'navio' ? centroNavio(j) : { x: j.x, z: j.z, ry: j.ry || 0 }) : v.chao;
    const q = k === 'navio' ? this.livreNavio(j, agora) : this.livreCarrinho(j, agora);
    if (!q) {
      this.evento({ t: 'veiculo', para: j.id, acao: 'destrava', fase: 'cancela' });
      return this.evento({ t: 'aviso', para: j.id, texto: `Nenhum lugar livre a até ${DESTRAVAR.raio} m. A recarga não foi gasta.` });
    }
    (p.destravaAte ||= {})[k] = Date.now() + DESTRAVAR.recarga * 1000;
    if (d.dirigindo) {
      j.ry = q.ry; j.cliente = null;
      if (k === 'navio') { const L = V.navio.leme || 0; j.x = r2(q.x + Math.sin(q.ry) * L); j.z = r2(q.z + Math.cos(q.ry) * L); j.y = AGUA.nivel; }
      else { j.x = q.x; j.z = q.z; j.y = this.terreno.altura(q.x, q.z, chaoDoRelevo(q.x, q.z) + 0.5); }
      this.evento({ t: 'veiculo', para: j.id, acao: 'destrava', fase: 'feito', k, x: r2(j.x), y: r2(j.y), z: r2(j.z), ry: r2(j.ry) });
    } else {
      const ant = v.chao; v.chao = { x: q.x, z: q.z, ry: q.ry };
      if (k === 'navio') this.levarQuemEstaNoConves(ant, v.chao, j.id);
      this.evento({ t: 'veiculo', para: j.id, acao: 'destrava', fase: 'feito', k });
    }
    const min = Math.round(DESTRAVAR.recarga / 60);
    this.evento({ t: 'aviso', para: j.id, texto: k === 'navio' ? `Navio destravado, com a carga dentro! Próximo em ${min} min.` : `Carrinho destravado, com a carga dentro! Próximo em ${min} min.` });
    this.historia?.(j, 'veiculo', { k: 'destravar' });
    j.progSujo = true; this.avisarProg(j);
  },
  // quem está de pé no convés do navio parado vai junto (não fica boiando onde ele estava)
  levarQuemEstaNoConves(ant, novo, dono) {
    const navio = [{ ...ant, dono }], fx = Math.sin(novo.ry), fz = Math.cos(novo.ry), conves = AGUA.nivel + V.navio.solido.conves;
    for (const o of this.jogadores.values()) {
      if (o.morto || o.veiculo || Math.abs((o.y ?? conves) - conves) > 2.6) continue;
      const c = noConves(navio, o.x, o.z); if (!c) continue;
      o.x = r2(novo.x + fx * c.lz + fz * c.lx); o.z = r2(novo.z + fz * c.lz - fx * c.lx); o.ry = (o.ry || 0) + (novo.ry - (ant.ry || 0));
      if (o.tipo === 'jogador' && !o.bot) { o.cliente = null; this.corrigir(o); }
    }
  },
  // lugares em volta de c: do mais perto (DESTRAVAR.min) ao mais longe (DESTRAVAR.raio), de meio em meio metro em volta;
  // em cada lugar o rumo de agora primeiro, depois girando aos poucos. O primeiro livre ganha.
  lugarDestrava(c, ok) {
    const D = DESTRAVAR, giros = [0];
    for (let g = 1; g <= 6; g++) giros.push(g * Math.PI / 6, -g * Math.PI / 6);
    for (let r = D.min; r <= D.raio + 1e-6; r += D.passo) {
      const n = Math.max(12, Math.ceil(2 * Math.PI * r / 0.5));
      for (let i = 0; i < n; i++) {
        const a = (c.ry || 0) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (2 * Math.PI / n), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
        for (const g of giros) { const ry = (c.ry || 0) + g; if (ok(x, z, ry)) return { x: r2(x), z: r2(z), ry: r2(Math.atan2(Math.sin(ry), Math.cos(ry))) }; }
      }
    }
    return null;
  },
  // navio: o casco todo na água funda (os pontos do app andar.gd _navio_em_terra, com sobra), fora do cais e de outro navio
  // O mar fica FORA do mapa andável (dentroDoMapa é a terra): o navio só não sai da grade do mundo (foraDaGrade), como
  // quando navega (André 2026-12-17: "só fica dizendo que não há lugar pra destravar" com o mercante na costa, perto do cais).
  // Primeiro com sobra (o navio não nasce encostado de novo); sem lugar assim, com a mesma conta do app (andar.gd
  // _navio_em_terra: os 7 pontos, cais e outros navios), que já basta para o leme andar.
  livreNavio(j, c) {
    const outros = this.naviosNoMundo().filter((o) => o.dono !== j.id);
    const ok = (sobra) => (x, z, ry) => {
      if (fundoAgua(x, z) < (sobra ? V.navio.fundo * 0.5 : 0.3) || foraDaGrade(x, z)) return false;
      const fx = Math.sin(ry), fz = Math.cos(ry);
      for (const [a, b, f] of sobra ? NAV_DESTRAVA : NAV_APP) if (fundoAgua(x + fx * b + fz * a, z + fz * b - fx * a) < f) return false;
      if (sobra) for (const [a, b] of CASCO_PONTOS) if (fundoAgua(x + fx * b + fz * a, z + fz * b - fx * a) < 0.35) return false;
      return !this.cascoNoCais(x, z, ry) && !cascoEmNavios(x, z, ry, outros, sobra ? 0.6 : 0.15);
    };
    return this.lugarDestrava(c, ok(true)) || this.lugarDestrava(c, ok(false));
  },
  // carrinho: os cantos e o meio em terra firme, sem pedra, casa, árvore ou outro carrinho, sem ladeira forte, fora do cais
  livreCarrinho(j, c) {
    const T = this.terreno, R = DESTRAVAR.raio + 4;
    const obs = [...this.obstaculosNaCaixa(c.x - R, c.z - R, c.x + R, c.z + R)];
    for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) obs.push(...this.pertoNaMata(c.x + gx * 6, c.z + gz * 6));
    const carros = this.carrinhosNoMundo(j);
    const pts = [[0, 0], ...V.carrinho.cantos, [-0.8, -0.65], [0.8, -0.65], [0, -2.6], [0, 1.3]];
    const ok = (x, z, ry) => {
      if (!dentroDoMapa(this.mapa, x, z, 2.2) || zonaFechadaEm(j.prog, x, z)) return false;
      if (carros.some((o) => Math.hypot(o.x - x, o.z - z) < 4)) return false;
      const co = Math.cos(ry), si = Math.sin(ry);
      let hmin = Infinity, hmax = -Infinity;
      for (const [lx, lz] of pts) {
        const px = x + lx * co + lz * si, pz = z - lx * si + lz * co;
        if (fundoAgua(px, pz) > 0.05 || this.caisEm(px, pz, 0.2)) return false;
        const g = chaoDoRelevo(px, pz);
        if (T.altura(px, pz, g) > g + 0.3 || T.teto(px, pz, g) < g + 2.5) return false; // pedra, casa, peça ou telhado em cima
        if (g < hmin) hmin = g; if (g > hmax) hmax = g;
        for (const o of obs) if (Math.abs(o.x - px) < o.r + 0.5 && Math.abs(o.z - pz) < o.r + 0.5 && Math.hypot(o.x - px, o.z - pz) < o.r + 0.45 && !(o.veio && this.veioVazio?.(o.veio, j))) return false;
      }
      return hmax - hmin <= 1.0;
    };
    return this.lugarDestrava(c, ok);
  },
  passoPacks() {
    if (!this.packsChao?.length) return;
    this.conferirPaletes();
    for (let i = this.packsChao.length - 1; i >= 0; i--) if (this.packsChao[i].fim <= this.tempo) this.packsChao.splice(i, 1);
  },
  // carrinhos no mundo (parados ou com alguém dirigindo) para o topoCarrinho: { x, z, ry, y, lv }. sem: quem não conta
  // (o motorista não pisa no próprio carrinho; ele vai sentado)
  carrinhosNoMundo(sem) {
    const l = [];
    for (const j of this.jogadores.values()) {
      const c = j.prog?.carrinho; if (j === sem || j.criando || !c) continue;
      const q = c.chao || (j.veiculo === 'carrinho' ? j : null); if (!q) continue;
      l.push({ x: q.x, z: q.z, ry: q.ry || 0, y: this.terreno.altura(q.x, q.z), lv: c.lv || 1 });
    }
    return l;
  },
  // navios no mundo (ancorados ou com alguém no leme): { x, z, ry, dono } com o meio do navio
  naviosNoMundo() {
    const l = [];
    for (const j of this.jogadores.values()) {
      const n = j.prog?.navio; if (j.criando || !n) continue;
      if (n.chao) l.push({ ...n.chao, dono: j.id, atr: this.atracado(n.chao)?.lado || 0 }); else if (j.veiculo === 'navio') l.push({ ...centroNavio(j), dono: j.id });
    }
    return l;
  },
  // bot a bordo de um navio (time, Proteger mercante, emboscada): o lugar dele NO navio vai na foto ([dono do navio, lx,
  // lz, giro em relação ao navio]). André 2026-11-23 ("meus parças ficam trêmulos no mercante andando no mar"): o app
  // desenhava o recruta pela posição do mundo (atrasada e entre fotos) e o navio pela do herói (na hora): com o navio
  // andando, os dois não batiam e o recruta tremia. Com o lugar no navio, o app põe ele no navio que está na tela.
  fotoBordo(j) {
    const b = j.bordo; if (!b || b.dono == null || j.morto) return null;
    const d = this.jogadores.get(b.dono), n = d?.prog?.navio; if (!n || !(n.chao || d.veiculo === 'navio')) return null;
    const ry = n.chao ? n.chao.ry || 0 : d.ry || 0;
    return [b.dono, r2(b.lx), r2(b.lz), r2((j.ry || 0) - ry)];
  },
  // em pé no convés de algum navio (André 2026-11-21: "outras pessoas podem subir e ir comigo"): { n, lx, lz } ou null.
  // O navio é chão (o celular manda o herói na altura do convés, longe do fundo) e fica no mapa até no mar aberto.
  aBordo(x, z, y = null) {
    const q = noConves(this.naviosNoMundo(), x, z);
    if (!q || (y != null && Math.abs(y - (AGUA.nivel + V.navio.solido.conves)) > 2.6)) return null;
    return q;
  },
  // desce do navio (André 2026-11-28: a Flora ficava parada debaixo do mercante; recruta entregava sem sair dele): o bot
  // no convés pula para o cais ou a margem mais perto (até raio m, de 0,5 em 0,5 m). false = navio longe de terra.
  // o casco do navio com o meio em (x, z) e rumo ry encosta em algum cais? (os mesmos pontos do app, andar.gd _NAV_CASCO)
  cascoNoCais(x, z, ry) {
    if (!(this.mapa.cais || []).some((c) => Math.abs(c.x - x) < 25 && Math.abs(c.z - z) < 25)) return false;
    const fx = Math.sin(ry || 0), fz = Math.cos(ry || 0);
    for (const [lx, lz] of CASCO_PONTOS) if (this.caisEm(x + fx * lz + fz * lx, z + fz * lz - fx * lx, 0.3)) return true;
    return false;
  },
  // ---------- atracar no cais (André 2026-11-30) ----------
  // os lugares de atracar de todos os cais (shared/dados.js atracadouro)
  // cais em T (CAIS_PENTE): 5 vagas por cais (cada uma com a proa para um lado); as partes do cais (c.de) não têm vaga própria
  atracas() { return (this._atracas ||= (this.mapa.cais || []).filter((c) => !c.de).flatMap((c) => (ATRACA.pente ? vagasDoPente(c) : ATRACA.ponta ? [atracadouro(c)] : [atracadouro(c), atracadouro(c, true)]))); },
  // o navio parado em chao está amarrado em algum lugar de atracar? (devolve o lugar ou null)
  atracado(chao) { return chao ? this.atracas().find((A) => Math.abs(A.x - chao.x) < 0.1 && Math.abs(A.z - chao.z) < 0.1) || null : null; },
  // o lugar de atracar livre mais perto de (x, z), até raio m (outro navio amarrado ali: ocupado)
  // (André 2026-11-30: atraca do jeito que chegou, sem girar: proa para o mar ou para a terra, o rumo mais perto de ry)
  atracaPerto(x, z, raio, dono, ry = 0) {
    const giro = (A) => Math.abs(Math.atan2(Math.sin(A.ry - ry), Math.cos(A.ry - ry)));
    let best = null, bd = Infinity;
    for (const A of this.atracas()) {
      const d = Math.hypot(A.x - x, A.z - z); if (d > raio) continue;
      if (!this.atracaLivre(A, dono)) continue;
      const nota = giro(A) * 6 + d; // o rumo pesa mais que a distância
      if (nota < bd) { bd = nota; best = A; }
    }
    return best;
  },
  // largou o leme ou desceu do navio: perto de um cais, o navio amarra no lugar dele (e o herói, se ficou no convés, vai junto)
  pararNavio(j, noConves) {
    // no pente o navio só amarra já em cima da vaga (até ATRACA.raioPente m): mais longe ele pularia por cima do braço
    const q = centroNavio(j), A = this.atracaPerto(q.x, q.z, ATRACA.pente ? ATRACA.raioPente : ATRACA.raio, j.id, q.ry);
    if (!A) { j.prog.navio.chao = q; return false; }
    j.prog.navio.chao = { x: A.x, z: A.z, ry: A.ry };
    if (noConves) { // de pé atrás do leme, no lugar novo do navio
      const L = V.navio.leme || 0; j.x = r2(A.x + Math.sin(A.ry) * L); j.z = r2(A.z + Math.cos(A.ry) * L); j.ry = A.ry;
    }
    return true;
  },
  // botão Atracar (André 2026-12-07): no leme, o lugar livre até ATRACA.botao m do meio do navio, com o navio do lado do
  // lugar (fora do tablado; do outro lado do cais ele dá a volta antes). Já amarrado nele: null (não precisa).
  atracaBotao(j) {
    if (j.veiculo !== 'navio') return null;
    if (ATRACA.pente) return this.atracaBotaoPente(j);
    const q = centroNavio(j), A = this.atracaPerto(q.x, q.z, ATRACA.botao, j.id, q.ry); if (!A) return null;
    const c = (this.mapa.cais || []).find((k) => k.id === A.cais); if (!c) return null;
    const F = A.fora, fq = (q.x - c.x) * F.x + (q.z - c.z) * F.z, fA = (A.x - c.x) * F.x + (A.z - c.z) * F.z;
    if (fq < fA - ATRACA.folga - ATRACA.meiaBoca + 1) return null; // ainda do lado do tablado (na ponta: antes dela)
    if (Math.hypot(A.x - q.x, A.z - q.z) < 0.3 && Math.abs(Math.atan2(Math.sin(A.ry - q.ry), Math.cos(A.ry - q.ry))) < 0.05) return null;
    return A;
  },
  // botão Atracar no cais em T (André 2026-12-16): a vaga livre mais perto (o meio do navio até ATRACA.botaoPente m dela),
  // com o navio na água de fora da ponta dos dentes. Das duas proas da vaga, a que deixa o navio chegar de proa: a vaga
  // à frente dele (o navio atrás dela no rumo dela) e o rumo mais parecido. Já amarrado nela: null.
  atracaBotaoPente(j) {
    const q = centroNavio(j); let best = null, bd = Infinity;
    for (const A of this.atracas()) {
      const d = Math.hypot(A.x - q.x, A.z - q.z); if (d > ATRACA.botaoPente || !this.atracaLivre(A, j.id)) continue;
      if (d < 0.3 && Math.abs(Math.atan2(Math.sin(A.ry - q.ry), Math.cos(A.ry - q.ry))) < 0.05) return null;
      const F = A.fora; if ((q.x - A.pe.x) * F.x + (q.z - A.pe.z) * F.z < ATRACA.folga + ATRACA.meiaBoca - 1) continue; // em cima do tablado
      const atras = (q.x - A.x) * Math.sin(A.ry) + (q.z - A.z) * Math.cos(A.ry); // > 0: já passou da vaga nesse rumo
      const nota = d + (atras > 2 ? 30 : 0) + 3 * Math.abs(Math.atan2(Math.sin(A.ry - q.ry), Math.cos(A.ry - q.ry)));
      if (nota < bd) { bd = nota; best = A; }
    }
    return best;
  },
  // manda o app deslizar o navio até o lugar A: x, z, ry = o leme no lugar; ax, az = o leme no ponto de aproximação
  // (ATRACA.aproxima m para fora do lugar, no rumo dele): de lá o navio encosta de lado no cais, sem raspar no tablado
  mandarAtracar(j, A) {
    const c = (this.mapa.cais || []).find((k) => k.id === A.cais), q = centroNavio(j);
    const nx = A.fora.x, nz = A.fora.z; // para fora do cais (do lado do guindaste; na ponta, para o mar)
    const vA = (A.x - c.x) * nx + (A.z - c.z) * nz, vq = (q.x - c.x) * nx + (q.z - c.z) * nz;
    // cais em T: o app leva o navio de proa até a vaga (proa: 1, andar.gd _plano_atracar); ax/az ficam 2 m para fora, para o
    // deslize de antes quando não há caminho de proa livre
    const sai = A.pente ? 2 : Math.max(1.2, Math.min(ATRACA.aproxima, vq - vA)); // o quanto para fora o navio chega antes de encostar
    const L = V.navio.leme || 0, fx = Math.sin(A.ry) * L, fz = Math.cos(A.ry) * L;
    this.evento({ t: 'veiculo', para: j.id, acao: 'atracar', x: r2(A.x + fx), z: r2(A.z + fz), ry: A.ry, ax: r2(A.x + nx * sai + fx), az: r2(A.z + nz * sai + fz), vel: ATRACA.vel, ...(A.pente ? { proa: 1 } : {}) });
  },
  // invocar o navio em cima do cais (ou a até ATRACA.invocar m dele): o lugar livre desse cais (com ATRACA.ponta, o da
  // ponta; sem, o do lado com a proa para o mar)
  atracaInvocar(j) {
    const c = this.caisEm(j.x, j.z, ATRACA.invocar); if (!c) return null;
    if (ATRACA.pente) { // a vaga livre do cais mais perto do herói (em cima de um braço: a do lado dele)
      let best = null, bd = Infinity;
      for (const A of this.atracas()) if (A.cais === (c.de || c.id) && this.atracaLivre(A, j.id)) { const d = Math.hypot(A.pe.x - j.x, A.pe.z - j.z); if (d < bd) { bd = d; best = A; } }
      return best;
    }
    const A = atracadouro(c);
    return this.atracaLivre(A, j.id) ? A : null;
  },
  // ninguém mais tem navio amarrado neste cais
  atracaLivre(A, dono) {
    if (ATRACA.pente) return ![...this.jogadores.values()].some((o) => { // cada vaga é uma (as duas proas dela contam juntas)
      const n = o.id !== dono && o.prog?.navio?.chao; if (!n) return false;
      const B = this.atracado(n); return B ? B.cais === A.cais && B.n === A.n : Math.hypot(n.x - A.x, n.z - A.z) < 6;
    });
    return ![...this.jogadores.values()].some((o) => o.id !== dono && o.prog?.navio?.chao && this.atracas().some((B) => B.cais === A.cais && Math.hypot(o.prog.navio.chao.x - B.x, o.prog.navio.chao.z - B.z) < 3));
  },
  // píer em pente (André 2026-12-16), ao entrar no jogo (e o servidor reinicia em todo merge): o carrinho que ficou no cais
  // (as vagas de antes, no tablado) vai para a terra do lado, antes dos frades; o navio que ficou onde agora é tablado (a
  // vaga da ponta de antes caiu em cima da praça nova) ou numa vaga que outro navio pegou vai para uma vaga livre desse
  // cais, ou fica ancorado na água livre mais perto. Nada vai para a mochila.
  arrumarNoCais(j) {
    if (!ATRACA.pente || !this.mapa.cais?.length) return;
    const p = j.prog, c = p.carrinho?.chao, n = p.navio?.chao;
    if (c && this.cantosForaDoCais(c.x, c.z, c.ry || 0, 0)) {
      const obst = (this.mapa.obstaculos || []).filter((o) => Math.abs(o.x - c.x) < 40 && Math.abs(o.z - c.z) < 40);
      const q = acharPonto({ x: c.x, z: c.z, ry: c.ry || 0 }, (x, z) => fundoAgua(x, z) <= 0.05 && !this.cantosForaDoCais(x, z, c.ry || 0, -0.5) && !obst.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r || 0.5) + 2.2), 40);
      if (q) { p.carrinho.chao = { x: q.x, z: q.z, ry: r2(c.ry || 0) }; j.progSujo = true; }
    }
    if (!n) return;
    const A = this.atracado(n), ruim = A ? !this.atracaLivre(A, j.id) : this.cascoNoCais(n.x, n.z, n.ry || 0);
    if (!ruim) return;
    const porto = (this.mapa.cais || []).filter((k) => !k.de).sort((a, b) => Math.hypot(a.x - n.x, a.z - n.z) - Math.hypot(b.x - n.x, b.z - n.z))[0];
    const V2 = porto && Math.hypot(porto.x - n.x, porto.z - n.z) < 40 ? this.atracas().find((B) => B.cais === porto.id && this.atracaLivre(B, j.id)) : null;
    if (V2) { p.navio.chao = { x: V2.x, z: V2.z, ry: V2.ry }; j.progSujo = true; return; }
    this.ancorarFora(j);
  },
  // o navio de j vai para a água livre mais perto, fora do cais, das vagas e dos outros navios (ancorado, não atracado)
  ancorarFora(j) {
    const n = j.prog.navio?.chao; if (!n) return false;
    const outros = this.naviosNoMundo().filter((o) => o.dono !== j.id);
    const q = acharPonto({ x: n.x, z: n.z, ry: n.ry || 0 }, (x, z) => fundoAgua(x, z) >= V.navio.fundo && !this.cascoNoCais(x, z, n.ry || 0) && !outros.some((o) => Math.hypot(o.x - x, o.z - z) < 13) && !this.atracas().some((B) => Math.hypot(B.x - x, B.z - z) < 13), 60);
    if (!q) return false;
    j.prog.navio.chao = { x: q.x, z: q.z, ry: r2(n.ry || 0) }; j.progSujo = true; return true;
  },
  // vaga solta (André 2026-12-16, regra B: "ninguém prende vaga para sempre"): navio atracado com o dono longe (mais de
  // ATRACA.solta.longe m) e sem recruta com ordem de pack para ele há ATRACA.solta.min minutos, com o cais cheio (nenhuma
  // outra vaga livre), sai da vaga e fica ancorado na água do lado. Nunca vai para a mochila. Uma vez por segundo.
  soltarVagaParada(j) {
    const n = j.prog.navio, A = n?.chao && this.atracado(n.chao); if (!A || !A.pente) { j.vagaParadaT = undefined; return; }
    const q = n.chao, perto = !j.morto && Math.hypot(j.x - q.x, j.z - q.z) <= ATRACA.solta.longe;
    const ordem = (this.amigosIa || []).some((x) => x.amiga?.ia?.packOrdem?.para === j.id);
    if (perto || ordem) { j.vagaParadaT = undefined; return; }
    j.vagaParadaT ??= this.tempo; // no corpo, não no progresso (o tempo do servidor recomeça a cada reinício)
    if (this.tempo - j.vagaParadaT < ATRACA.solta.min * 60) return;
    if (this.atracas().some((B) => B.cais === A.cais && B !== A && this.atracaLivre(B, null))) return; // tem vaga livre: não precisa
    if (this.ancorarFora(j)) { j.vagaParadaT = undefined; this.evento({ t: 'aviso', para: j.id, texto: `Seu mercante ficou ${ATRACA.solta.min} min parado sem ninguém na vaga ${A.n} do cais cheio: saiu da vaga e ficou ancorado do lado.` }); }
  },
  // carrinho parado perto da vaga de algum cais: encaixa nela
  vagaCarrinho(x, z) {
    if (ATRACA.pente) return null; // píer em pente: carrinho não entra no cais (sem vaga)
    for (const A of this.atracas()) if (Math.hypot(A.carrinho.x - x, A.carrinho.z - z) <= ATRACA.vaga) return A.carrinho;
    return null;
  },
  // André 2026-11-30 ("no deck quero que o carrinho não caia, coloca um limite travando"): em cima do cais, os 4 cantos do
  // carrinho (frente do trator e fundo da carreta, VEICULOS.carrinho.cantos) ficam no tablado ou em terra firme; senão
  // ele trava na beirada. Longe de cais vale só a regra de sempre (o centro fora da água). O app usa a mesma conta com
  // folga 0 (andar.gd); o servidor aceita até folga m a mais para o celular não ser puxado de volta.
  // Devolve quanto (m, somando os cantos) o carrinho passa da beirada por cima da água; anda se 0 ou se passa menos do
  // que agora (girou na beirada e está voltando).
  cantosForaDoCais(x, z, ry, folga = 0) {
    // píer em pente (André 2026-12-16: "não poder entrar de carrinho no píer... vai engarrafar tudo"): nenhum canto do
    // carrinho entra no tablado (nem na raiz, em terra: lá ficam os frades). Devolve quantos cantos estão no cais (folga m
    // a menos de cais: o servidor aceita um tiquinho de sobra do celular); anda se 0 ou se tem menos que agora (saindo)
    if (ATRACA.pente) { const co = Math.cos(ry), si = Math.sin(ry); let n = 0; for (const [lx, lz] of V.carrinho.cantos) if (this.caisEm(x + lx * co + lz * si, z - lx * si + lz * co, -folga)) n++; return n; }
    const c = this.caisEm(x, z, 0.3 + folga); if (!c) return 0;
    const co = Math.cos(ry), si = Math.sin(ry), cs = Math.sin(c.ry), cc = Math.cos(c.ry);
    let fora = 0;
    for (const [lx, lz] of V.carrinho.cantos) {
      const px = x + lx * co + lz * si, pz = z - lx * si + lz * co;
      if (this.caisEm(px, pz, folga) || fundoAgua(px, pz) <= 0.3) continue;
      const ox = px - c.x, oz = pz - c.z, u = ox * cs + oz * cc, v = ox * cc - oz * cs;
      fora += Math.max(0, Math.abs(u) - c.d / 2 - folga) + Math.max(0, Math.abs(v) - c.w / 2 - folga) + 0.01;
    }
    return fora;
  },
  // o cais em que (x, z) está (ou null)
  caisEm(x, z, folga = 0) {
    return (this.mapa.cais || []).find((c) => { const ox = x - c.x, oz = z - c.z, R = (c.d + c.w) / 2 + 2 * folga + 1; if (Math.abs(ox) > R || Math.abs(oz) > R) return false; // longe: sem a conta do giro
      const u = ox * Math.sin(c.ry) + oz * Math.cos(c.ry), v = ox * Math.cos(c.ry) - oz * Math.sin(c.ry); return Math.abs(u) <= c.d / 2 + folga && Math.abs(v) <= c.w / 2 + folga; }) || null;
  },
  // por onde o bot rema quando o cais em T fica no caminho (simulado de guerra 26/12: 3 h parado de barquinho no canto entre a
  // barra e um dente do cais de Vael; o contornarCais desliza na barra, mas o dente fecha). No espaço do cais (u para o mar, v
  // para o lado): sai de entre os dentes, vai pela ponta da barra e só então segue. null = caminho livre, vai reto
  rumoBarco(j, x, z) {
    const B = CAIS_PENTE.barra, meio = B.u + B.larg / 2, dentes = B.u + B.larg + CAIS_PENTE.dente.comp, F = 3, lado = B.meia + F * 1.5;
    for (const b of this.mapa.cais || []) {
      if (b.parte !== 'barra' || Math.hypot(j.x - b.x, j.z - b.z) > B.meia + 40) continue;
      const c = this.mapa.cais.find((k) => k.id === b.de); if (!c) continue;
      const dx = Math.sin(c.ry), dz = Math.cos(c.ry), ponto = (u, v) => ({ x: c.x + dx * u + dz * v, z: c.z + dz * u - dx * v });
      const U = (px, pz) => (px - c.x) * dx + (pz - c.z) * dz, W = (px, pz) => (px - c.x) * dz - (pz - c.z) * dx;
      const u = U(j.x, j.z), v = W(j.x, j.z), p = U(x, z), q = W(x, z);
      if (this.caisEm(x, z, 0.5)?.de === c.id || (u > meio) === (p > meio)) continue; // o alvo é o próprio cais, ou é do mesmo lado
      const naFace = (f) => v + (q - v) * Math.max(0, Math.min(1, (f - u) / (p - u))), v1 = naFace(B.u - 1), v2 = naFace(dentes + 1);
      if (Math.min(Math.abs(v1), Math.abs(v2)) > B.meia + F / 2 && v1 * v2 > 0) continue; // a linha passa por fora da ponta (olha a barra inteira, com os dentes)
      const s = (u > meio && p < meio ? v + q : v) >= 0 ? 1 : -1; // do lado da praia o tronco do cais fecha o meio: fica no lado em que está
      const fora = Math.abs(v) > B.meia + F, doMar = u > meio;
      if (fora) return ponto(doMar ? B.u - F : dentes + F, Math.sign(v) * lado);
      if (doMar && u < dentes + F / 2) return ponto(dentes + F, v);
      if (doMar) return ponto(dentes + F, s * lado);
      // do lado da praia a ponta pode dar em terra (Vael, leste: só 3 m de água entre a margem e a barra; guerra4 26/12, horas parado
      // em 1346, 100): mira mais perto da barra, onde ainda é água
      const k = [B.u - F, B.u - 1.5, B.u - 0.5].find((k) => { const o = ponto(k, s * lado); return fundoAgua(o.x, o.z) > 0.5; }) ?? B.u;
      return ponto(k, k < B.u - F + 0.1 ? s * lado : v + s * Math.min(6, Math.abs(s * lado - v))); // canal estreito: rente à barra desde já, não em diagonal pela areia
    }
    return null;
  },
  // por onde o bot anda entre o cais e a terra (André 2026-11-28): reto ele cortava pela água do lado do cais e ficava
  // nadando. No cais indo para a terra: até a raiz. Em terra indo para o navio (ou outro ponto na água) perto de um cais:
  // até a raiz, depois pelo meio do tablado até o ponto mais perto do alvo. Devolve o próximo ponto, ou null (vai reto).
  rumoCais(j, x, z) {
    if (ATRACA.pente) { const r = this.rumoPente(j, x, z); if (r !== undefined) return r; }
    const ax = (c, px, pz) => (px - c.x) * Math.sin(c.ry) + (pz - c.z) * Math.cos(c.ry);
    const ponto = (c, u) => ({ x: c.x + Math.sin(c.ry) * u, z: c.z + Math.cos(c.ry) * u });
    const meu = this.caisEm(j.x, j.z, 0.2), naAgua = fundoAgua(x, z) > 0.3 && !this.caisEm(x, z, 0.2);
    if (!naAgua) { // o alvo é em terra (ou no cais)
      if (!meu || this.caisEm(x, z, 0.4) === meu) return null;
      const t = ponto(meu, -meu.d / 2 - 1.2); return Math.hypot(t.x - j.x, t.z - j.z) > 0.6 ? t : null;
    }
    let c = null, cd = 25; for (const k of this.mapa.cais || []) { const dd = Math.hypot(k.x - x, k.z - z); if (dd < cd) { cd = dd; c = k; } }
    if (!c || fundoAgua(j.x, j.z) > 0.3 && !meu) return null; // sem cais perto, ou já nadando: vai reto
    if (meu !== c) { const t = ponto(c, -c.d / 2 + 0.6); return Math.hypot(t.x - j.x, t.z - j.z) > 0.8 ? t : null; }
    const t = ponto(c, Math.max(-c.d / 2 + 0.6, Math.min(c.d / 2 - 0.6, ax(c, x, z))));
    return Math.hypot(t.x - j.x, t.z - j.z) > 0.8 ? t : null;
  },
  // cais em T (CAIS_PENTE, André 2026-12-16): o caminho pelo tablado vai pelo eixo do tronco (da raiz até a barra), pelo
  // meio da barra e pelo meio de cada dente (sem cortar pela água entre um dente e outro). Devolve o próximo ponto, null
  // (vai reto) ou undefined (não é caso do T: a conta de sempre)
  rumoPente(j, x, z) {
    const K = CAIS_PENTE, B = K.barra, D = K.dente, cj = this.caisEm(j.x, j.z, 0.2), naAgua = fundoAgua(x, z) > 0.3 && !this.caisEm(x, z, 0.2);
    // o porto: o do tablado onde o bot está, senão o do alvo (no tablado ou na água até 6 m dele: o navio na vaga; o dente
    // da ponta fica a ~50 m do meio do cais de antes)
    const doAlvo = cj || this.caisEm(x, z, 0.4) || this.caisEm(x, z, 6);
    const c = doAlvo ? (this.mapa.cais || []).find((k) => k.id === (doAlvo.de || doAlvo.id)) : null;
    if (!c) return undefined;
    const sn = Math.sin(c.ry), cs = Math.cos(c.ry), loc = (px, pz) => ({ u: (px - c.x) * sn + (pz - c.z) * cs, v: (px - c.x) * cs - (pz - c.z) * sn });
    const mundo = (u, v) => ({ x: c.x + sn * u + cs * v, z: c.z + cs * u - sn * v });
    const pj = loc(j.x, j.z), pt = loc(x, z), alvoCais = this.caisEm(x, z, 0.4), doPorto = (k) => k && (k.de || k.id) === c.id;
    if (!cj && (!naAgua && !doPorto(alvoCais))) return undefined; // em terra indo para terra: a conta de sempre (não é com o cais)
    if (!cj && fundoAgua(j.x, j.z) > 0.3) return null; // já nadando: vai reto
    const ub = B.u + B.larg / 2, d0 = B.u + B.larg, dentes = dentesDoCais();
    const dente = (v) => dentes.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
    const regiao = (p) => (p.u < B.u ? 't' : p.u < d0 ? 'b' : 'd');
    const emTerra = !naAgua && !doPorto(alvoCais);
    const rj = cj ? regiao(pj) : 't', rt = emTerra ? 't' : regiao(pt);
    const pts = [];
    if (!cj) pts.push({ u: -c.d / 2 + 0.6, v: 0 }); // de terra: entra pela raiz
    const mesmoDente = rj === 'd' && rt === 'd' && dente(pj.v) === dente(pt.v);
    if (rj === 'd' && !mesmoDente) pts.push({ u: ub, v: dente(pj.v) }); // sai do dente pela raiz dele
    if (rj === 't' && rt !== 't') pts.push({ u: ub, v: 0 }); // do tronco para a barra
    if (rt === 'd') { // na barra já na frente do dente (o corredor dele): segue reto (senão o time se embola no ponto da barra)
      if (!mesmoDente && !(rj === 'b' && Math.abs(pj.v - dente(pt.v)) < D.larg / 2 - 0.5)) pts.push({ u: ub, v: dente(pt.v) });
      pts.push({ u: Math.max(d0 + 0.5, Math.min(d0 + D.comp - 0.6, pt.u)), v: dente(pt.v) });
    } else if (rt === 'b') pts.push({ u: ub, v: Math.max(-B.meia + 0.6, Math.min(B.meia - 0.6, pt.v)) });
    else {
      if (rj === 'd' || (rj === 'b' && Math.abs(pj.v) > 2.5 - 0.5)) pts.push({ u: ub, v: 0 }); // na barra já na frente do tronco: segue reto
      pts.push({ u: emTerra ? -c.d / 2 - 1.2 : Math.max(-c.d / 2 + 0.6, Math.min(B.u - 0.4, pt.u)), v: 0 });
    }
    // os pontos do meio valem a 1,2 m (o time inteiro passa junto e se empurra); o último, a 0,7
    for (let i = 0; i < pts.length; i++) { const w = mundo(pts[i].u, pts[i].v); if (Math.hypot(w.x - j.x, w.z - j.z) > (i < pts.length - 1 ? 1.2 : 0.7)) return { x: +w.x.toFixed(2), z: +w.z.toFixed(2) }; }
    return null;
  },
  desembarcarBot(j, raio = 8) {
    // André 2026-12-17 ("o primeiro eles caíram na água"): descia na beirada do dente do cais em T, o time se empurrava e
    // ele caía do lado, ia nadando por baixo do tablado e não chegava no mercador. Primeiro procura 0,7 m pra dentro da
    // beirada; sem lugar assim, a conta de antes
    const navios = this.naviosNoMundo();
    for (const folga of [-0.7, 0]) {
      const ok = (x, z) => !noConves(navios, x, z) && !navios.some((n) => distCasco(n, x, z) < 0.6) && (!!this.caisEm(x, z, folga) || fundoAgua(x, z) <= 0.05);
      if (this.desembarcarBotEm(j, raio, ok)) return true;
    }
    return false;
  },
  desembarcarBotEm(j, raio, ok) {
    for (let r = 0.5; r <= raio + 0.01; r += 0.5) for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, x = j.x + Math.sin(a) * r, z = j.z + Math.cos(a) * r;
      if (!ok(x, z)) continue;
      j.bordo = null; j.x = r2(x); j.z = r2(z); j.y = this.terreno.altura(j.x, j.z); j.vy = 0; j.chao = true; j.esc = null;
      return true;
    }
    return false;
  },
  // Bots do time a bordo (André 2026-11-21: "se eu quiser ir com os bots podem ficar em cima passeando"): o dono no leme
  // ou no convés de um navio e o bot do time a até solido.perto m: ele sobe e fica passeando pelo convés (de um lugar
  // de "bordo" para outro, andando), indo junto com o navio. O dono saiu do navio: ele desce do lado dele.
  // true = o bot está a bordo (a amiga não faz mais nada neste passo).
  bordoBot(j, dono, dt) {
    const S = V.navio.solido;
    let nav = null;
    if (dono && !dono.morto) {
      if (dono.veiculo === 'navio') nav = { ...centroNavio(dono), dono: dono.id };
      else { const q = this.aBordo(dono.x, dono.z, dono.y); if (q) nav = q.n; }
    }
    const B = j.bordo;
    if (!nav) {
      if (B) { // desce junto: do lado do dono (em terra ou no cais)
        j.bordo = null;
        const a = [...String(j.id)].reduce((q, ch) => q + ch.charCodeAt(0), 0) * 1.7;
        j.x = dono ? dono.x + Math.sin(a) * 1.2 : j.x; j.z = dono ? dono.z + Math.cos(a) * 1.2 : j.z;
        j.y = this.terreno.altura(j.x, j.z); j.vy = 0; j.chao = true;
      }
      return false;
    }
    if (!B) {
      // André 2026-11-21 ("quando eu estiver no leme do navio em time com eles, eles sobem no navio"): o bot do time que
      // vinha atrás (no cais, nadando ou no barquinho dele) sobe até S.pertoTime m; o barquinho volta para a mochila
      if (j.morto || j.esc || Math.hypot(nav.x - j.x, nav.z - j.z) > (S.pertoTime || S.perto)) return false;
      if (j.veiculo === 'barquinho') { j.veiculo = null; devolverBarquinho(j.prog); j.progSujo = true; }
      const i = [...String(j.id)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % S.bordo.length; // cada bot num lugar
      j.bordo = { dono: nav.dono, lx: S.bordo[i][0], lz: S.bordo[i][1], i, troca: this.tempo + 4 + Math.random() * 6 };
      if (j.coleta) this.pararColeta(j, null); if (j.pesca) this.pararPesca(j, null);
    }
    const b = j.bordo;
    if (b.dono !== nav.dono) { b.dono = nav.dono; }
    if (this.tempo > b.troca) { b.i = (b.i + 1 + Math.floor(Math.random() * (S.bordo.length - 1))) % S.bordo.length; b.troca = this.tempo + 6 + Math.random() * 8; }
    const alvo = S.bordo[b.i], dx = alvo[0] - b.lx, dz = alvo[1] - b.lz, d = Math.hypot(dx, dz), passo = Math.min(d, 1.3 * dt);
    if (d > 0.05) { b.lx += dx / d * passo; b.lz += dz / d * passo; }
    const s = Math.sin(nav.ry || 0), c = Math.cos(nav.ry || 0);
    j.x = nav.x + b.lx * c + b.lz * s; j.z = nav.z - b.lx * s + b.lz * c;
    j.y = AGUA.nivel + S.conves; j.vy = 0; j.chao = true;
    j.ry = d > 0.05 ? (nav.ry || 0) + Math.atan2(dx, dz) : (nav.ry || 0) + (b.i % 2 ? 1.2 : -1.2); // parado: olha o mar
    j.anim = d > 0.05 ? 'Walk' : 'Idle';
    j.montado = null; j.entrada = { mx: 0, mz: 0, correr: false }; j.bordoT = this.tempo;
    return true;
  },
  // ---------- mirar carrinho e mercante (André 2026-12-07: "tem que acrescentar target ao carrinho e ao mercante para a
  // gente poder mirar. Pelo menos eles miram, mas eu não consigo") ----------
  // A MESMA regra dos bots (shared/caravana.js rouboAmiga): quem pode lutar agora (j.guerra: fora da zona segura, passou da
  // Trégua, fora da caverna) bate no carrinho PARADO da outra raça fora da zona segura (quem dirige é gente: a briga normal
  // já bate nele e o carrinho apanha por ele, golpeNoCarrinho) e no navio mercante da outra raça, não avariado, fora da zona
  // segura (cais é seguro). Com ou sem pack (André 2026-12-07: "n precisa ter Pack veículo de outra raça fora de área segura
  // com ou sem pack"; vale para os bots também). k: 'c' carrinho, 'n' navio. null = não pode
  veiculoAtacavel(j, dono, k) {
    if (!j || !dono || j === dono || !j.guerra || j.robo || j.morto || dono.criando || this.racaDe(j) === this.racaDe(dono)) return null;
    let q = null;
    if (k === 'c') { const c = dono.prog?.carrinho; if (c?.chao && !c.quebrado) q = c.chao; }
    else if (k === 'n') { const n = dono.prog?.navio; if (n && !n.quebrado) q = n.chao || (dono.veiculo === 'navio' ? centroNavio(dono) : null); }
    return q && !this.zonaSeguraGuerra(q.x, q.z) ? q : null;
  },
  // o celular mirou um veículo (habQ com j = 'veic:c:<dono>' ou 'veic:n:<dono>'): ele vira alvo de quem mirou por
  // VEIC_ALVO s (cada golpe renova). Só de quem mirou: área, tiro e cadeia dele pegam o veículo (inimigosDe); os bots
  // nunca mandam isso, então nada muda para eles
  travarVeiculo(j, id) {
    if (typeof id !== 'string' || !/^veic:[cn]:./.test(id)) return null;
    if (j.alvoVeic?.id !== id) {
      if (j.alvoVeic) j.alvoVeic.o.morto = true;
      j.alvoVeic = { id, t: -1, o: { tipo: 'veiculo', veicAlvo: true, id, k: id[5], dono: id.slice(7), x: 0, y: 0, z: 0, morto: false } };
    }
    j.alvoVeic.ate = this.tempo + VEIC_ALVO; j.alvoVeic.t = -1; // confere de novo agora (o golpe pede)
    return this.alvoVeiculo(j);
  },
  // o veículo que j mirou, se ainda pode bater nele (a conta sai uma vez por passo); o ponto é o do veículo mais perto de j
  alvoVeiculo(j) {
    const A = j.alvoVeic; if (!A) return null;
    const o = A.o;
    if (A.t === this.tempo) return o.morto ? null : o;
    A.t = this.tempo;
    const q = A.ate >= this.tempo ? this.veiculoAtacavel(j, this.jogadores.get(o.dono), o.k) : null;
    if (!q) { o.morto = true; j.alvoVeic = null; return null; }
    if (o.k === 'n') { const p = pontoCasco(q, j.x, j.z); o.x = p.x; o.z = p.z; o.y = Math.min(AGUA.nivel + V.navio.solido.conves + 1, Math.max(AGUA.nivel, j.y || 0)); }
    else { o.x = q.x; o.z = q.z; o.y = this.terreno.altura(q.x, q.z, (j.y || 0) + 1); }
    return o;
  },
  // golpe de jogador num veículo mirado (Simulacao.ferir manda para cá): ±15% e crítico como no herói; o carrinho leva o
  // mesmo que leva quando batem em quem dirige (V.carrinho.golpe); o resto é danoVeiculo, o mesmo dos bots
  ferirVeiculo(o, n, de, h) {
    if (de?.tipo !== 'jogador' || de.alvoVeic?.o !== o) return;
    const dono = this.jogadores.get(o.dono);
    if (!this.veiculoAtacavel(de, dono, o.k)) { o.morto = true; return; }
    let crit = false;
    if (h?.q && de.st) { n *= 0.85 + Math.random() * 0.3; if (Math.random() < de.st.critico) { n = n * 2 + (de.st.danoCritico || 0); crit = true; } }
    if (o.k === 'c') n *= V.carrinho.golpe;
    n = Math.max(1, Math.round(n));
    de.combateAte = this.tempo + ESTAMINA.combate; de.lutouT = this.tempo;
    this.evento(crit ? { t: 'dano', alvo: o.id, n, crit: true, de: de.id, x: r2(o.x), z: r2(o.z) } : { t: 'dano', alvo: o.id, n, de: de.id, x: r2(o.x), z: r2(o.z) });
    this.danoVeiculo(dono, o.k === 'n' ? 'navio' : 'carrinho', n, de);
    if ((o.k === 'n' ? dono.prog.navio : dono.prog.carrinho)?.quebrado) o.morto = true;
  },
  // seguro de zona da foto (zonaSeguraGuerra passa por totens, mercadores, cais e campos): refeito só quando o veículo anda
  zonaVeiculo(v, x, z) {
    const M = (this._zonaVeic ||= new WeakMap()), c = M.get(v);
    if (c && Math.abs(c.x - x) < 2 && Math.abs(c.z - z) < 2) return c.s;
    const s = this.zonaSeguraGuerra(x, z) ? 1 : 0; M.set(v, { x, z, s }); return s;
  },
  // o que vai na foto: packs no chão, carrinhos e navios no mundo (de quem está no jogo)
  fotoCarga() {
    const veic = [];
    for (const j of this.jogadores.values()) {
      if (j.criando) continue;
      const c = j.prog.carrinho, n = j.prog.navio, eu = j.veiculo;
      // 11: vida em % (a barra em cima e o quadro do alvo); 12: 1 = na zona segura (ninguém mira; André 2026-12-07)
      if (c && (c.chao || eu === 'carrinho')) { const q = c.chao || j; veic.push(['c', j.id, r2(q.x), r2(q.z), r2(q.ry), c.lv, c.packs.map((o) => o.k), c.quebrado ? 1 : 0, eu === 'carrinho' ? 1 : 0, 0, 0, vidaPct(c, V.carrinho.vida), this.zonaVeiculo(c, q.x, q.z)]); }
      if (n && (n.chao || eu === 'navio')) { const q = n.chao || centroNavio(j); veic.push(['n', j.id, r2(q.x), r2(q.z), r2(q.ry), 1, n.porao.map((o) => o.k), 0, eu === 'navio' ? 1 : 0, (n.chao && this.atracado(n.chao)?.lado) || 0, eu === 'navio' && this.atracaBotao(j) ? 1 : 0, vidaPct(n, V.navio.vida), this.zonaVeiculo(n, q.x, q.z)]); } // 9: atracado (o lado da prancha); 10: no leme perto de um lugar do cais (botão Atracar)
      if (eu === 'barquinho') veic.push(['b', j.id, r2(j.x), r2(j.z), r2(j.ry), 1, [], 0, 1]);
    }
    const carga = { packs: (this.packsChao || []).map((o) => (o.pal ? [o.g, o.k, o.x, o.z, 1] : [o.g, o.k, o.x, o.z])), veic }; // 1: em cima do palete
    // nome e raça do dono de cada veículo (a placa em cima dele, André 2026-12-07): de VEIC_NOMES em VEIC_NOMES passos
    // (nome não muda; o celular guarda), para não pesar na foto de todo passo
    if (((this._cargaN = (this._cargaN | 0) + 1) % VEIC_NOMES) === 1) { const d = {}; for (const e of veic) if (!d[e[1]]) { const o = this.jogadores.get(e[1]); d[e[1]] = [o?.nome || '', this.racaDe(o)]; } carga.nomes = d; }
    return carga;
  },
};
