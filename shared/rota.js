// Rede de estradas no servidor (André 2026-11-10: "quando eu chamo a Cecília ela não se teleporta: entra na montaria
// e vem até mim pela estrada, como um jogador normal"). É a mesma rede do "Ir para" do app (godot-prototipo/rota.gd):
// os caminhos de terra do mapa de hoje (mapa.vila.caminhos), a estrada e as ruas das Terras da Estrada (VILA_LOTES) e
// as estradas e trilhas do mundo grande (shared/mundo.js ESTRADAS_MUNDO, .curva), picadas a cada PASSO m e ligadas nas
// junções com as mesmas regras do app (pontas, cruzamentos no meio, emendas dos pedaços soltos na mesma terra sem
// passar no mar). Monta uma vez só, na primeira viagem. A rota é o caminho mais curto POR ELAS (A*).
import { VILA_LOTES, VILAS_MUNDO } from './dados.js';
import { ESTRADAS_MUNDO, PONTES_MUNDO, terraEm, alturaMundo } from './mundo.js';
import { gradeDoMundo, noLago, relevo, LAGOS } from './relevo.js';
import { pertoDaDungeon, rotaNaDungeon } from './dungeon.js';

const LAGOS_IDS = new Set(LAGOS.map((L) => L.id));
const PASSO = 2, JUNTA = 3.2, CRUZA = 1.6, EMENDA = 30, CELULA = 8;
export const ROTA = { perto: 8, absurda: 2 }; // perto: m, destino tão perto que não vale ir até a estrada (vai direto); absurda: chegar na estrada e sair dela dá tantas vezes a reta

// água de lago funda demais para o carrinho (transporte.js lugarDoVeiculo: fundo > 0,3); o mar já fica fora (noMar)
const lagoFundo = (x, z) => { const L = noLago(x, z); return !!L && L.d < 1 && (L.fundo || 0) > 0.3 && !!LAGOS_IDS.has(L.lago?.id); };
const cel = (x, z) => `${Math.floor(x / CELULA)},${Math.floor(z / CELULA)}`;
const GROSSA = 128, chaveGrossa = (gx, gz) => (gx + 1000) * 4096 + (gz + 1000);

// terra (TERRAS) em (x, z): 0 no mar; -1 sem o mundo grande
export function terraId(x, z) {
  const G = gradeDoMundo(); if (!G) return -1;
  const i = Math.round((x - G.x0) / G.passo), j = Math.round((z - G.z0) / G.passo);
  if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) return 0;
  return G.terra[j * G.nx + i] | 0;
}
const noMar = (x, z) => { const G = gradeDoMundo(); return !!G && !terraEm(G, x, z) && alturaMundo(G, x, z) <= -0.9; }; // chão que sobe na costa (morro da caverna) é terra (André 2026-12-07)

// Rio só pela ponte (André 2026-12-03: "não importa onde o jogador ou o bot estiver, no AutoPath ele nunca atravessa o rio
// pela água; mesmo longe, dá a volta, vai até a ponte e atravessa"). A água do rio é a grade "rio" do mundo (0-9, 9 no
// leito; RIO_AGUA para cima é água, o resto é barranco), fora do tablado das pontes (PONTES_MUNDO, a mesma conta do
// terreno.gd na_ponte). O mar e a outra terra continuam como antes (barco, nado, navio). = godot-prototipo/rota.gd
export const RIO_AGUA = 8;
export function naPonte(x, z) {
  for (const c of PONTES_MUNDO) {
    const ox = x - c.x, oz = z - c.z, s = Math.sin(c.ry), co = Math.cos(c.ry);
    if (Math.abs(ox * s + oz * co) <= c.d / 2 + 1 && Math.abs(ox * co - oz * s) <= c.w / 2 + 0.5) return true;
  }
  return false;
}
// a ponte embaixo de (x, z), ou null
function ponteEm(x, z) {
  for (const c of PONTES_MUNDO) {
    const ox = x - c.x, oz = z - c.z, s = Math.sin(c.ry), co = Math.cos(c.ry);
    if (Math.abs(ox * s + oz * co) <= c.d / 2 + 1 && Math.abs(ox * co - oz * s) <= c.w / 2 + 0.5) return c;
  }
  return null;
}
// ponto da rede no meio de uma ponte, alto em cima do leito (simulação 2026-12-03: a ponte do Rio Claro, 10 m acima da água; o
// bot do lado mirava o meio da ponte como entrada da estrada, descia o barranco e só subia no "destrava: degrau", 1.100 vezes
// em 4 dias): não serve de entrada na estrada, que se pega pela ponta da ponte
function meioDePonte(x, z) {
  const c = ponteEm(x, z), G = c && gradeDoMundo(); if (!G?.h) return false;
  return (c.y1 ?? c.ya ?? 0) - alturaMundo(G, x, z) > 2.5;
}
export function noRio(x, z) {
  const G = gradeDoMundo(); if (!G?.rio) return false;
  const i = Math.round((x - G.x0) / G.passo), j = Math.round((z - G.z0) / G.passo);
  if (i < 0 || j < 0 || i >= G.nx || j >= G.nz || G.rio[j * G.nx + i] < RIO_AGUA) return false;
  return !naPonte(x, z);
}
// a linha reta de a até b atravessa um rio pela água (fora da ponte)? Entra na água e sai do outro lado; amostra a cada
// 2 m (a grade tem 4 m; o rio, uns 10 m de água). Sair do rio (a dentro dele) ou entrar nele para chegar (b dentro) não conta
export function cruzaRio(a, b) {
  const G = gradeDoMundo(); if (!G?.rio) return false;
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / 2));
  let seco = !noRio(a.x, a.z), molhou = false;
  for (let s = 1; s <= n; s++) {
    const r = noRio(a.x + (b.x - a.x) * s / n, a.z + (b.z - a.z) * s / n);
    if (r) { if (seco) molhou = true; } else { if (molhou) return true; seco = true; }
  }
  return false;
}

class Rede {
  constructor(mapa) {
    this.xs = []; this.zs = []; this.viz = []; this.grade = new Map();
    const linhas = [];
    for (const c of mapa?.vila?.caminhos || []) linhas.push(c.pontos);
    if (VILA_LOTES?.estrada) linhas.push(VILA_LOTES.estrada);
    for (const r of VILA_LOTES?.ruas || []) if (r.pontos) linhas.push(r.pontos);
    if (gradeDoMundo()) for (const E of ESTRADAS_MUNDO) if (E.curva) linhas.push(E.curva);
    // ruas de calçada das cidades do mundo grande (Rio Claro, Aurora), as mesmas do app (rota.gd, mundo.vilasMundo[].cidade.ruas)
    for (const V of VILAS_MUNDO || []) if (V.cidade) for (const r of V.ruas || []) { linhas.push(r); if (r.length) linhas.push([[(V.praca || V).x, (V.praca || V).z], r[0]]); }
    const porLinha = [];
    for (const pts of linhas) {
      const P = [];
      for (let k = 0; k < pts.length; k++) {
        const ax = +pts[k][0], az = +pts[k][1];
        if (k > 0) {
          const bx = +pts[k - 1][0], bz = +pts[k - 1][1], n = Math.max(1, Math.ceil(Math.hypot(ax - bx, az - bz) / PASSO));
          for (let s = 1; s < n; s++) P.push([bx + (ax - bx) * s / n, bz + (az - bz) * s / n]);
        }
        P.push([ax, az]);
      }
      // trecho dentro de lago fundo fica fora da rede: a linha se parte em pedaços na margem (2026-12-01: a Estrada do
      // Porto, e_sul, atravessa o Lago Grande, 5,5 m de fundo; a caravana do clã bot parava o carrinho na margem). A rota
      // vai pela estrada de terra que beira o lago (dados.js TRILHA_LAGO_OESTE). Mesma regra no app (godot-prototipo/rota.gd)
      let ids = [];
      const fecha = () => { for (let k = 1; k < ids.length; k++) this.ligar(ids[k - 1], ids[k]); if (ids.length) porLinha.push(ids); ids = []; };
      for (const [x, z] of P) { if (lagoFundo(x, z) || noRio(x, z)) fecha(); else ids.push(this.novo(x, z)); } // rio fora da ponte: idem
      fecha();
    }
    this.juntar(porLinha);
  }
  novo(x, z) { const id = this.xs.length; this.xs.push(x); this.zs.push(z); this.viz.push([]); return id; }
  ligar(a, b) { if (a === b || this.viz[a].includes(b)) return; this.viz[a].push(b); this.viz[b].push(a); }
  d(a, x, z) { return Math.hypot(this.xs[a] - x, this.zs[a] - z); }
  // pontos (com a linha de cada um) até raio m de (x, z)
  vizinhos(x, z, raio, G) {
    const r = Math.ceil(raio / CELULA), cx = Math.floor(x / CELULA), cz = Math.floor(z / CELULA), out = [];
    for (let gx = cx - r; gx <= cx + r; gx++) for (let gz = cz - r; gz <= cz + r; gz++)
      for (const e of G.get(`${gx},${gz}`) || []) if (this.d(e[0], x, z) < raio) out.push(e);
    return out;
  }
  juntar(porLinha) {
    const G = new Map();
    porLinha.forEach((ids, li) => { for (const id of ids) { const k = cel(this.xs[id], this.zs[id]); if (!G.has(k)) G.set(k, []); G.get(k).push([id, li]); } });
    const pai = new Map();
    const raiz = (a) => { while ((pai.get(a) ?? a) !== a) { const p = pai.get(a); pai.set(a, pai.get(p) ?? p); a = pai.get(a); } return a; };
    const unir = (a, b) => pai.set(raiz(a), raiz(b));
    for (const ids of porLinha) for (const id of ids) pai.set(id, ids[0]);
    const maisPerto = (x, z, raio, ok) => { let m = -1, md = raio; for (const e of this.vizinhos(x, z, raio, G)) { if (!ok(e)) continue; const d = this.d(e[0], x, z); if (d < md) { md = d; m = e[0]; } } return m; };
    // 1. pontas: liga no ponto mais perto de cada outro caminho até JUNTA m
    porLinha.forEach((ids, li) => {
      for (const p of [ids[0], ids[ids.length - 1]]) {
        const x = this.xs[p], z = this.zs[p], outras = new Set(this.vizinhos(x, z, JUNTA, G).map((e) => e[1]).filter((l) => l !== li));
        for (const lj of outras) { const m = maisPerto(x, z, JUNTA, (e) => e[1] === lj); if (m >= 0 && m !== p) { this.ligar(p, m); unir(p, m); } }
      }
    });
    // 2. cruzamentos no meio
    porLinha.forEach((ids, li) => {
      for (const id of ids) { const o = maisPerto(this.xs[id], this.zs[id], CRUZA, (e) => e[1] !== li); if (o >= 0) { this.ligar(id, o); unir(id, o); } }
    });
    // 3. emendas dos pedaços soltos, menor vão primeiro, na mesma terra e sem passar no mar
    const vaos = [];
    porLinha.forEach((ids, li) => {
      for (const p of [ids[0], ids[ids.length - 1]]) {
        const x = this.xs[p], z = this.zs[p], meu = raiz(p);
        const o = maisPerto(x, z, EMENDA, (e) => e[1] !== li && raiz(e[0]) !== meu);
        if (o >= 0) vaos.push([this.d(o, x, z), p, o]);
      }
    });
    vaos.sort((a, b) => a[0] - b[0]);
    for (const [, a, b] of vaos) if (raiz(a) !== raiz(b) && this.emendaOk(a, b)) { this.ligar(a, b); unir(a, b); }
    for (let id = 0; id < this.xs.length; id++) { const k = cel(this.xs[id], this.zs[id]); if (!this.grade.has(k)) this.grade.set(k, []); this.grade.get(k).push([id, 0]); }
    // grade grossa (128 m, chave número) para a busca de longe (mapa novo 2026-12-23: do gelo até a estrada mais perto
    // eram 260 mil consultas na grade de 8 m, 60 ms por rota)
    this.grossa = new Map();
    for (let id = 0; id < this.xs.length; id++) { const k = chaveGrossa(Math.floor(this.xs[id] / GROSSA), Math.floor(this.zs[id] / GROSSA)); if (!this.grossa.has(k)) this.grossa.set(k, []); this.grossa.get(k).push([id, 0]); }
  }
  terraDe(id) { const T = (this.terras ||= new Int8Array(this.xs.length).fill(-2)); if (T[id] === -2) T[id] = terraId(this.xs[id], this.zs[id]); return T[id]; }
  vizinhosGrossos(x, z, raio) {
    const r = Math.ceil(raio / GROSSA), cx = Math.floor(x / GROSSA), cz = Math.floor(z / GROSSA), out = [];
    for (let gx = cx - r; gx <= cx + r; gx++) for (let gz = cz - r; gz <= cz + r; gz++)
      for (const e of this.grossa.get(chaveGrossa(gx, gz)) || []) if (this.d(e[0], x, z) < raio) out.push(e);
    return out;
  }
  emendaOk(a, b) {
    const ax = this.xs[a], az = this.zs[a], bx = this.xs[b], bz = this.zs[b];
    { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2)); for (let s = 0; s <= n; s++) if (lagoFundo(ax + (bx - ax) * s / n, az + (bz - az) * s / n)) return false; } // nem por dentro de lago
    if (!gradeDoMundo()) return true;
    if (terraId(ax, az) !== terraId(bx, bz)) return false;
    if (cruzaRio({ x: ax, z: az }, { x: bx, z: bz })) return false; // emenda nunca pela água do rio
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
    for (let s = 0; s <= n; s++) if (noMar(ax + (bx - ax) * s / n, az + (bz - az) * s / n)) return false;
    return true;
  }
  // ponto da rede mais perto de (x, z): procura em anéis cada vez maiores. Com seco, só ponto que se alcança em linha reta
  // sem passar pela água de um rio (o do outro lado do rio fica de fora: a rota vai pela ponte). Não tem nenhum: o mais perto
  maisPerto(x, z, seco = false) {
    const k = seco ? `${Math.round(x / 2)},${Math.round(z / 2)}` : null; // a rede não muda: guarda a resposta por quadrado de 2 m
    if (k && this.secos?.has(k)) return this.secos.get(k);
    let qualquer = -1, conta = 0, achou = -1;
    const p = { x, z }, tq = gradeDoMundo() ? terraId(x, z) : 0;
    busca: for (let raio = 16, antes = -1; raio <= 2048; antes = raio, raio *= 2) {
      // só ponto da mesma terra (mapa novo 2026-12-23: do gelo do norte de Vael o ponto mais perto era da Ilha Leste e a rota
      // virava uma linha reta atravessando rio)
      const c = (raio > GROSSA && this.grossa ? this.vizinhosGrossos(x, z, raio) : this.vizinhos(x, z, raio, this.grade)).filter((e) => tq <= 0 || this.terraDe(e[0]) === tq).map((e) => [this.d(e[0], x, z), e[0]]);
      if (!c.length) continue;
      c.sort((a, b) => a[0] - b[0]);
      if (qualquer < 0) qualquer = c[0][1];
      if (!seco) return qualquer;
      for (const [d, id] of c) { // do mais perto para o mais longe; o anel de dentro já foi conferido
        if (d < antes) continue;
        if (!cruzaRio(p, { x: this.xs[id], z: this.zs[id] }) && !meioDePonte(this.xs[id], this.zs[id])) { achou = id; break busca; }
        if ((conta += d / 2) > 150000) break busca; // conta máxima: fica com o mais perto (como antes)
      }
    }
    const r = achou >= 0 ? achou : qualquer;
    if (k) { if (!this.secos || this.secos.size > 60000) this.secos = new Map(); this.secos.set(k, r); }
    return r;
  }
  // A* de a até b; lista de ids ou null
  caminho(a, b) {
    const n = this.xs.length, g = new Float64Array(n).fill(Infinity), de = new Int32Array(n).fill(-1), fechado = new Uint8Array(n);
    const h = (i) => this.d(i, this.xs[b], this.zs[b]), fila = [[h(a), a]];
    const sobe = (k) => { while (k > 0) { const p = (k - 1) >> 1; if (fila[p][0] <= fila[k][0]) break; [fila[p], fila[k]] = [fila[k], fila[p]]; k = p; } };
    const tira = () => {
      const top = fila[0], ult = fila.pop();
      if (fila.length) { fila[0] = ult; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < fila.length && fila[l][0] < fila[m][0]) m = l; if (r < fila.length && fila[r][0] < fila[m][0]) m = r; if (m === k) break; [fila[m], fila[k]] = [fila[k], fila[m]]; k = m; } }
      return top;
    };
    g[a] = 0;
    while (fila.length) {
      const [, u] = tira(); if (fechado[u]) continue; fechado[u] = 1;
      if (u === b) { const out = []; for (let k = b; k >= 0; k = de[k]) out.push(k); return out.reverse(); }
      for (const v of this.viz[u]) {
        if (fechado[v]) continue;
        const nv = g[u] + this.d(v, this.xs[u], this.zs[u]);
        if (nv < g[v]) { g[v] = nv; de[v] = u; fila.push([nv + h(v), v]); sobe(fila.length - 1); }
      }
    }
    return null;
  }
}

const redes = new WeakMap();
export function redeDeEstradas(mapa) {
  let R = redes.get(mapa || redes); if (!R) { R = new Rede(mapa); redes.set(mapa || redes, R); }
  return R;
}

// casas das vilas em cima da estrada (simulação 2026-12-03: a estrada do Juncal até a ponte do Rio dos Juncos passa por dentro
// de uma casa 6 x 6 de 4,8 m: "pedra/peça alta" 3.500 teleportes em 4 dias, todo mundo indo vender pack no leste). O mapa não
// muda: o trecho da rota que cruza uma casa (parede sólida, mapa.casasMundo sem o piso) dá a volta pelos cantos dela
const CASA_ROTA = { folga: 0.9, canto: 1.4 };
const casasRota = new Map();
function casasDaRota(mapa) {
  let L = casasRota.get(mapa); if (L) return L;
  L = (mapa?.casasMundo || []).filter((c) => !c.piso).map((c) => ({ x: c.x, z: c.z, cos: Math.cos(c.ry || 0), sen: Math.sin(c.ry || 0), hw: c.hw, hd: c.hd, R: Math.hypot(c.hw, c.hd) + CASA_ROTA.canto }));
  casasRota.set(mapa, L); return L;
}
const naCasa = (H, x, z, f) => { const dx = x - H.x, dz = z - H.z; if (dx * dx + dz * dz > H.R * H.R) return false; const lx = dx * H.cos - dz * H.sen, lz = dx * H.sen + dz * H.cos; return Math.abs(lx) < H.hw + f && Math.abs(lz) < H.hd + f; };
function desviaCasas(mapa, de, pontos) {
  const C = casasDaRota(mapa); if (!C.length) return pontos;
  // ponto da estrada dentro de uma casa (o do Juncal fica no meio dela): sai da lista e o trecho em volta desvia; o destino fica
  pontos = pontos.filter((p, i) => i === pontos.length - 1 || !C.some((H) => naCasa(H, p.x, p.z, CASA_ROTA.folga)));
  const out = []; let q = de;
  for (const p of pontos) {
    for (let volta = 0; volta < 6; volta++) {
      const d = Math.hypot(p.x - q.x, p.z - q.z), n = Math.max(1, Math.ceil(d / 0.5)), x0 = Math.min(q.x, p.x), x1 = Math.max(q.x, p.x), z0 = Math.min(q.z, p.z), z1 = Math.max(q.z, p.z);
      // a casa que o trecho atravessa (destino ou saída dentro dela, como o balcão de uma loja: não desvia)
      const H = C.find((H) => H.x > x0 - H.R && H.x < x1 + H.R && H.z > z0 - H.R && H.z < z1 + H.R && !naCasa(H, q.x, q.z, CASA_ROTA.folga) && !naCasa(H, p.x, p.z, CASA_ROTA.folga)
        && Array.from({ length: n - 1 }, (_, i) => (i + 1) / n).some((t) => naCasa(H, q.x + (p.x - q.x) * t, q.z + (p.z - q.z) * t, CASA_ROTA.folga)));
      if (!H) break;
      const a = H.hw + CASA_ROTA.canto, b = H.hd + CASA_ROTA.canto; // local -> mundo: dx = lx cos + lz sen, dz = -lx sen + lz cos
      const cantos = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([lx, lz]) => ({ x: H.x + lx * H.cos + lz * H.sen, z: H.z - lx * H.sen + lz * H.cos }));
      const lado = (c) => Math.sign((p.x - q.x) * (c.z - q.z) - (p.z - q.z) * (c.x - q.x));
      let melhor = null;
      for (const sg of [-1, 1]) {
        const cs = cantos.filter((c) => lado(c) === sg).sort((u, v) => Math.hypot(u.x - q.x, u.z - q.z) - Math.hypot(v.x - q.x, v.z - q.z));
        if (!cs.length) continue;
        let m = Math.hypot(cs[0].x - q.x, cs[0].z - q.z); for (let i = 1; i < cs.length; i++) m += Math.hypot(cs[i].x - cs[i - 1].x, cs[i].z - cs[i - 1].z);
        m += Math.hypot(p.x - cs[cs.length - 1].x, p.z - cs[cs.length - 1].z);
        if (!melhor || m < melhor.m) melhor = { m, cs };
      }
      if (!melhor) break;
      out.push(...melhor.cs); q = melhor.cs[melhor.cs.length - 1];
    }
    out.push(p); q = p;
  }
  return out;
}

// Rota de (de) até (ate) pela estrada: { pontos: [{x, z}...], metros } (o último ponto é o destino) ou
// { bloqueio: 'terra' | 'mar' } quando só de barco ou navio (outro continente, ou o caminho cruza o mar)
// a linha reta de a até b passa pelo mar? (amostra a cada 3 m)
function cruzaMar(a, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3));
  for (let s = 1; s <= n; s++) if (noMar(a.x + (b.x - a.x) * s / n, a.z + (b.z - a.z) * s / n)) return true;
  return false;
}
// paredes, bancas e pedras do mapa em casas de 4 m: a volta pelo chão passa ao lado delas (26/12: a volta entrava na banca da vila Vael)
const paredesDoMapa = new Map();
function paredes(mapa) {
  let H = paredesDoMapa.get(mapa); if (H) return H;
  H = new Map();
  for (const o of mapa?.obstaculos || []) for (let i = Math.floor((o.x - o.r - 0.5) / 4); i <= Math.floor((o.x + o.r + 0.5) / 4); i++) for (let k = Math.floor((o.z - o.r - 0.5) / 4); k <= Math.floor((o.z + o.r + 0.5) / 4); k++) {
    const c = i * 10007 + k; if (H.has(c)) H.get(c).push(o); else H.set(c, [o]);
  }
  paredesDoMapa.set(mapa, H); return H;
}
function bateNaParede(H, ax, az, bx, bz) { // o passo de (ax, az) a (bx, bz) encosta em alguma?
  for (let s = 0; s <= 8; s++) { const x = ax + (bx - ax) * s / 8, z = az + (bz - az) * s / 8, L = H.get(Math.floor(x / 4) * 10007 + Math.floor(z / 4)); if (L) for (const o of L) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + 0.5) ** 2) return true; }
  return false;
}
// o caminho a pé de a até b sem atravessar rio nem subir barranco, na grade do mundo (4 m), até MARGEM.ate m de distância; null =
// não tem. Quem já está no leito sai para a margem que der; de fora, a água é parede. As pontes ficam para as estradas
const MARGEM = { ate: 260, sobra: 60, sobe: 1.1, leito: 3, parede: 40 }; // parede: m a mais por passo que bate numa; sobe: m por m de chão; leito: quanto pesa andar no leito
function pelaMargem(mapa, a, b, sobra = MARGEM.sobra, morro = false) { // morro: contorna um morro; olha também o meio de cada passo e prefere o chão mais plano
  const G = gradeDoMundo(); if (!G?.rio || noRio(b.x, b.z)) return null;
  const P = G.passo, i0 = Math.floor((Math.min(a.x, b.x) - sobra - G.x0) / P), k0 = Math.floor((Math.min(a.z, b.z) - sobra - G.z0) / P);
  const nx = Math.ceil((Math.abs(a.x - b.x) + 2 * sobra) / P) + 1, nz = Math.ceil((Math.abs(a.z - b.z) + 2 * sobra) / P) + 1;
  const X = (u) => G.x0 + (i0 + u % nx) * P, Z = (u) => G.z0 + (k0 + ((u / nx) | 0)) * P, cel = (p) => Math.round((p.z - G.z0) / P - k0) * nx + Math.round((p.x - G.x0) / P - i0);
  const doLeito = noRio(a.x, a.z), ini = cel(a), alvo = cel(b), custo = new Float64Array(nx * nz).fill(Infinity), pai = new Int32Array(nx * nz).fill(-1), feito = new Uint8Array(nx * nz);
  const alt = new Float64Array(nx * nz).fill(NaN), h = (u) => (Number.isNaN(alt[u]) ? (alt[u] = morro ? relevo(X(u), Z(u)) : alturaMundo(G, X(u), Z(u))) : alt[u]);
  // sobe demais no passo todo ou, no contorno do morro, em metade dele (parede no meio da casa da grade)
  const ladeira = (u, v, m) => { if (!morro) return Math.abs(h(v) - h(u)) > MARGEM.sobe * m; const q = relevo((X(u) + X(v)) / 2, (Z(u) + Z(v)) / 2), L = MARGEM.sobe * m; return Math.abs(h(v) - h(u)) > L || Math.abs(q - h(u)) > L / 2 || Math.abs(h(v) - q) > L / 2; };
  // quanto o chão da casa inclina, também para os lados: andar de lado numa encosta íngreme escorrega e agarra igual a subir
  const inc = new Float64Array(morro ? nx * nz : 0).fill(NaN);
  const inclina = (u) => (Number.isNaN(inc[u]) ? (inc[u] = Math.hypot(relevo(X(u) + 2, Z(u)) - relevo(X(u) - 2, Z(u)), relevo(X(u), Z(u) + 2) - relevo(X(u), Z(u) - 2)) / 4) : inc[u]);
  const H = paredes(mapa), livre = (p, q) => !bateNaParede(H, p.x, p.z, q.x, q.z) && !bateNaParede(H, (p.x + q.x) / 2, (p.z + q.z) / 2, q.x, q.z);
  const fila = [[]]; fila[0].push(ini); custo[ini] = 0; // fila por balde de 1 m
  for (let f = 0; f < fila.length; f++) for (const u of fila[f] || []) {
    if (feito[u]) continue; feito[u] = 1;
    if (u === alvo) { const l = []; for (let q = pai[u]; q >= 0 && q !== ini; q = pai[q]) l.push({ x: X(q), z: Z(q) }); l.reverse(); return [...l.filter((_, i) => i % 2 === 1 || !livre(l[i - 1] || a, l[i + 1] || b)), { x: b.x, z: b.z }]; } // metade dos pontos basta; ao lado de parede ficam todos
    const i = u % nx, k = (u / nx) | 0;
    for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) {
      if ((!di && !dk) || i + di < 0 || k + dk < 0 || i + di >= nx || k + dk >= nz) continue;
      const v = u + di + dk * nx, m = Math.hypot(di, dk) * P; if (feito[v]) continue;
      const x = X(v), z = Z(v), rio = noRio(x, z);
      if ((rio && !doLeito) || meioDePonte(x, z) || (v !== alvo && ladeira(u, v, m)) || noMar(x, z)) continue;
      const c = custo[u] + (H.size && bateNaParede(H, X(u), Z(u), x, z) ? MARGEM.parede : 0) + m * (rio ? MARGEM.leito : 1) * (morro ? 1 + 6 * Math.max(0, inclina(v) - 0.7) : 1);
      if (c < custo[v]) { custo[v] = c; pai[v] = u; (fila[Math.floor(c)] ||= []).push(v); }
    }
  }
  return null;
}
// chegar na estrada e sair dela também é a pé pelo chão que dá para andar (relatório das 9h de 26/12: da cidade da Moana até a
// estrada são 450 m, e a linha reta batia num morro de 30 m; o clã inteiro ficava preso no pé dele, 98 pulos em 2 h). Só mexe no
// trecho que sobe barranco ou passa por uma ponta de mar (perto da cidade em 189, -255 todo "Ir" era recusado e o Keingeam ficou 8
// dias parado); sem caminho a pé até `ate` m, fica a linha reta de antes
const MORRO = { de: 30, ate: 700, sobe: 1.5, volta: 0.35, guarda: 3000 }; // de: m, daí para cima olha o relevo fino; volta: quanto a busca abre para os lados
function sobeBarranco(a, b) {
  const G = gradeDoMundo(), d = Math.hypot(b.x - a.x, b.z - a.z); if (!G || d < G.passo * 2) return false;
  const n = Math.ceil(d / G.passo); let y0 = alturaMundo(G, a.x, a.z);
  for (let s = 1; s <= n; s++) { const y = alturaMundo(G, a.x + (b.x - a.x) * s / n, a.z + (b.z - a.z) * s / n); if (y - y0 > MORRO.sobe * G.passo) return true; y0 = y; }
  return false;
}
// a linha de a até b sobe ou desce barranco? (mesma medida da pelaMargem, de 1,5 em 1,5 m: a parede da boca da Fenda sobe 6 m em 3)
function temBarranco(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 1.5); if (!gradeDoMundo()) return false;
  for (let i = 1, h = relevo(a.x, a.z); i <= n; i++) { const q = relevo(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n); if (Math.abs(q - h) > MARGEM.sobe * d / n) return true; h = q; }
  return false;
}
// até MARGEM.ate m olha o relevo fino (morro); mais longe, só a grade do mundo (o fino custa 10 vezes mais)
const trechos = new Map(); // o chão não muda: guarda o trecho por quadrado de 4 m (o bot refaz a rota a cada poucos segundos)
function peloMorro(mapa, a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > MORRO.ate) return null;
  const q = (v) => Math.round(v / 4), k = `${q(a.x)},${q(a.z)},${q(b.x)},${q(b.z)}`;
  if (!trechos.has(k)) {
    const sobra = Math.max(MARGEM.sobra, d * MORRO.volta), mar = cruzaMar(a, b), fino = d <= MARGEM.ate && (mar || (d >= MORRO.de && !cruzaRio(a, b) && temBarranco(a, b)));
    if (trechos.size >= MORRO.guarda) trechos.delete(trechos.keys().next().value);
    trechos.set(k, (fino && pelaMargem(mapa, a, b, sobra, true)) || (mar || sobeBarranco(a, b) ? pelaMargem(mapa, a, b, sobra) : null));
  }
  return trechos.get(k)?.map((p) => ({ ...p })) || null; // cópia: quem recebe a rota pode mexer nela
}
function foraDaEstrada(mapa, de, pontos) {
  const ult = pontos.length - 1, fim = pontos[ult];
  if (!ult) { const m = peloMorro(mapa, de, fim); return m ? [...m.slice(0, -1), fim] : pontos; }
  const ida = peloMorro(mapa, de, pontos[0]), volta = peloMorro(mapa, pontos[ult - 1], fim);
  return [...(ida ? ida.slice(0, -1) : []), ...pontos.slice(0, -1), ...(volta ? volta.slice(0, -1) : []), fim];
}
export function planejarRota(mapa, de, ate) {
  // os dois na mesma dungeon (lá embaixo): pelo chão dela, não pelas estradas de cima (shared/dungeon.js rotaNaDungeon)
  if (de.y != null && ate.y != null) {
    const a = pertoDaDungeon(de.x, de.z, de.y + 0.3), b = a && pertoDaDungeon(ate.x, ate.z, ate.y + 0.3);
    if (a && b && a.D === b.D) { const r = rotaNaDungeon(a.D, de, ate); if (r) return r; }
  }
  const td = terraId(de.x, de.z), ta = terraId(ate.x, ate.z);
  if (td > 0 && ta > 0 && td !== ta) return { bloqueio: 'terra' };
  const fim = { x: ate.x, z: ate.z };
  let pontos = [fim];
  if (Math.hypot(ate.x - de.x, ate.z - de.z) >= ROTA.perto || cruzaRio(de, ate)) { // perto, mas com rio no meio: pela ponte
    // campo de caça sem trilha (os da Geada Nv 1-30, shared/dados.js CAMPOS_GEADA): sai e entra pela porta dele (o ponto
    // da estrada de onde se vai a pé), não pelo ponto da rede mais perto, que pode ser de outro ramo
    const porta = (p) => { const q = (mapa?.caca || []).find((c) => c.porta && Math.hypot(p.x - c.x, p.z - c.z) < c.r + 25)?.porta; return q && !cruzaRio(p, q) ? q : p; };
    const pa = porta(de), pb = porta(ate);
    const R = redeDeEstradas(mapa), a = R.maisPerto(pa.x, pa.z, true), b = R.maisPerto(pb.x, pb.z, true);
    const ids = a >= 0 && b >= 0 ? R.caminho(a, b) : null;
    if (ids) {
      const p = ids.map((i) => ({ x: R.xs[i], z: R.zs[i] })), dd = (q, r) => Math.hypot(q.x - r.x, q.z - r.z);
      // já está na estrada um pouco à frente: não volta; o destino fica antes do último ponto: sai da estrada antes
      if (p.length >= 2 && dd(de, p[1]) < dd(p[0], p[1]) && !cruzaRio(de, p[1])) p.shift();
      if (p.length >= 2 && dd(fim, p[p.length - 2]) < dd(p[p.length - 1], p[p.length - 2]) && !cruzaRio(p[p.length - 2], fim)) p.pop();
      pontos = [...p, fim];
      // rio na linha, mas só chegar na estrada e sair dela já dá mais chão do que ir reto: se o destino está na mesma margem, vai
      // por ela (simulado de guerra 26/12: a 70 m do totem Pé da Serra a linha raspava numa curva do rio, e a cada rota nova o
      // recruta voltava para a ponte alta, por horas)
      const direto = dd(de, fim), fora = dd(de, p[0]) + dd(p[p.length - 1], fim);
      // a estrada mais perto fica longe demais para essa viagem (26/12: 48 m dentro da cidade da Geada viravam 1 km até a estrada, e o
      // recruta nunca chegava à forja): vai reto, se não tem rio nem mar no meio
      if (fora >= direto * ROTA.absurda && !cruzaRio(de, fim) && !cruzaMar(de, fim)) pontos = [fim];
      else if (direto < MARGEM.ate && fora >= direto && cruzaRio(de, fim)) {
        const metros = (l) => l.reduce(([t, q], r) => [t + dd(q, r), r], [0, de])[0], m = pelaMargem(mapa, de, fim);
        if (m && metros(m) < metros(pontos)) pontos = m;
      }
    }
  }
  // o pedaço fora da estrada (até ela, ou dela até o destino) com morro no meio: dá a volta pelo chão. Reto, o bot ficava o dia
  // escalando a mesma parede (simulado de guerra 26/12: da boca da Fenda até a cidade em 189, -255, a montanha no meio)
  pontos = foraDaEstrada(mapa, de, pontos);
  pontos = desviaCasas(mapa, de, pontos);
  // o caminho não pode cruzar o mar (amostra a cada 3 m)
  let q = de, metros = 0;
  for (const p of pontos) {
    if (cruzaMar(q, p)) return { bloqueio: 'mar' };
    metros += Math.hypot(p.x - q.x, p.z - q.z); q = p;
  }
  return { pontos, metros };
}
