// Chão das bases dos clãs (André 2026-11-23: "quando você puder colocar essa base, nivelar-se um pouco o terreno. Pode
// até deixar um pouco irregular para ficar natural"; "sempre a gente botar a base e uma estrada criada automaticamente
// para a estrada mais próxima"; "se for uma montanha muito alta, ela deve suavizar até chegar a uma estrada").
// 1) Platô: o quadrado da base no Nv 6 (centro e os 6 lotes, TERRAPLENO.meio m para cada lado) fica na altura do meio
//    (mediana do chão de antes), com uma ondinha de até ~30 cm; em volta o chão desce (ou sobe) devagar até o de antes
//    (rampa de no máximo TERRAPLENO.rampa de inclinação média), sem passar dos lugares protegidos (vila, totem...).
// 2) Estrada: do portão da base (frente, +z) até a estrada mais perto, pelo caminho menos íngreme (Dijkstra na grade de
//    4 m do mundo, desviando dos lotes, da água e das outras bases), com o perfil alisado e o chão cortado/aterrado nos
//    dois lados.
// Tudo sai da grade de antes (relevo.js alturaOrigGrade), na mesma ordem (chave da base), então mudar a base de lugar
// devolve o chão velho como era. O app recebe o y do platô, o wmax e os pontos da estrada e faz a mesma conta
// (godot-prototipo/base_cla.gd _chao_das_bases).
import { CLA } from './dados.js';
import { gradeDoMundo, alturaOrigGrade, aplicarChaoBases, chaoAplicado } from './relevo.js';

// nucleo: raio (m) do miolo da cidade que é sempre plano; beira: até onde a estrada e a água mexem na terra dela (fatorMiolo)
export const TERRAPLENO = { meio: 33, nucleo: 40, nucleoViz: 30, beira: 32, rampa: 0.25, wMin: 6, wMax: 90, yMin: 1.8, portao: 19, larg: 5.6, borda: 11, busca: 420, subida: 0.12, aterro: 5 };

const sv = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
export const ruidoChao = (x, z) => 0.6 * Math.sin(x * 0.21 + z * 0.13) + 0.4 * Math.sin(z * 0.29 - x * 0.17);

// o meio-lado do platô de uma cidade (André 2026-12-19: "perto do final da cidade as coisas não estão podendo ser
// construídas", "O chão é torto demais aqui"): o platô cobre a terra da cidade inteira (raio da Era + 3 m), nunca menos
// que o de antes (TERRAPLENO.meio). Antes era sempre 33 m e entre 33 m e o limite da cidade ficava a rampa
export const meioDoPlato = (raio) => Math.max(TERRAPLENO.meio, Math.ceil((+raio || 0) + 3));
// o y do platô e até onde a rampa pode ir (wmax: não chega nos círculos protegidos). meio: o meio-lado do platô
// (a altura do meio é medida nos 33 m de sempre, então crescer a cidade não muda a altura dela)
export function nivelDaBase(B, protegidos = [], meio = TERRAPLENO.meio) {
  const G = gradeDoMundo(), T = TERRAPLENO; if (!G) return null;
  const hs = [];
  let tot = 0;
  const i0 = Math.ceil((B.x - T.meio - G.x0) / G.passo), i1 = Math.floor((B.x + T.meio - G.x0) / G.passo);
  const j0 = Math.ceil((B.z - T.meio - G.z0) / G.passo), j1 = Math.floor((B.z + T.meio - G.z0) / G.passo);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) continue;
    // André 2026-11-23 (base perto da praia, v2971: "a estrada continua sem aparecer"): antes qualquer ponto baixo
    // (areia da beira) cancelava o nivelamento e a estrada da base inteira. Agora só o mapa de hoje (grade 0) cancela;
    // areia e mar ficam fora da conta do meio (a areia sobe junto no platô; o mar não muda).
    const o = alturaOrigGrade(j * G.nx + i); if (Math.abs(o) < 0.02) return null; // mapa de hoje: não nivela (base.js desnivelFixo)
    tot++;
    if (o >= 0.6) hs.push(o);
  }
  if (!hs.length || hs.length < tot * 0.6) return null;
  hs.sort((a, b) => a - b);
  const y = Math.max(T.yMin, hs[hs.length >> 1]);
  let wmax = T.wMax;
  for (const c of protegidos) {
    const ex = Math.max(Math.abs(c.x - B.x) - meio, 0), ez = Math.max(Math.abs(c.z - B.z) - meio, 0);
    wmax = Math.min(wmax, Math.hypot(ex, ez) - c.r0); // a rampa vai até a borda de verdade do lugar (base.js proibido)
  }
  return { y: +y.toFixed(2), wmax: +Math.max(0, wmax).toFixed(1) };
}

const AREIA = 0.1; // m: grade acima disso é terra (a areia da praia fica entre 0,1 e 0,6)

// Estrada intocável (André 2026-12-24: "criar regra para nenhuma cidade pode modificar estrada... a cidade não precisa ser
// 100% plana. Ela vai acompanhando, vai caindo o nível"): medido no mapa novo, 24% dos lugares de cidade subiam ou
// desciam uma estrada (até 29 m) com o platô e a rampa. Agora a casa da grade de estrada (G.estrada >= 1: o leito e a
// beira) nunca muda, e perto dela o chão da cidade (platô ou rampa) volta devagar para o chão de antes, numa rampa de no
// máximo TERRAPLENO.rampa de média; na beira do mar e do rio também (a terra subia e a água não: paredão). A distância até a estrada mais perto vem de uma conta de chanfro 3-4 na grade
// (inteiros: o app lê o mesmo número do mundo_grade.json, dEstrada, e dá a mesma altura)
export const DIST_ESTRADA = { teto: 120 }; // unidades de chanfro (3 = um passo da grade, 120 = 160 m); acima disso, "longe"
let DE_G = null, DE = null;
export function distEstrada(G) {
  if (DE_G === G && DE) return DE;
  const { nx, nz } = G, N = nx * nz, T = DIST_ESTRADA.teto, d = new Uint8Array(N).fill(T);
  // também o mar e o rio (que a cidade não mexe): a terra desce até a beira em vez de virar paredão na praia
  for (let k = 0; k < N; k++) if (G.estrada[k] >= 1 || alturaOrigGrade(k) < AREIA || (G.rio && G.rio[k] > 0)) d[k] = 0;
  const rel = (k, k2, c) => { const v = d[k2] + c; if (v < d[k]) d[k] = v; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; if (!d[k]) continue;
    if (i > 0) rel(k, k - 1, 3);
    if (j > 0) { rel(k, k - nx, 3); if (i > 0) rel(k, k - nx - 1, 4); if (i < nx - 1) rel(k, k - nx + 1, 4); }
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i; if (!d[k]) continue;
    if (i < nx - 1) rel(k, k + 1, 3);
    if (j < nz - 1) { rel(k, k + nx, 3); if (i < nx - 1) rel(k, k + nx + 1, 4); if (i > 0) rel(k, k + nx - 1, 4); }
  }
  DE_G = G; DE = d;
  return d;
}
// o fator (0 na estrada, 1 longe) com que o chão novo da cidade vale numa casa a dc (chanfro) da estrada, mudando dif m
export function fatorEstrada(G, dc, dif) {
  const T = DIST_ESTRADA.teto;
  if (dc >= T) return 1;
  // a primeira casa depois da estrada (ou da água) fica como era; depois a rampa (TERRAPLENO.rampa de média), que chega
  // ao chão novo antes do teto da conta (sem degrau ali)
  const dm = (dc * G.passo) / 3 - G.passo; if (dm <= 0) return 0;
  const W = Math.min((T * G.passo) / 3 - G.passo, Math.max(TERRAPLENO.wMin, Math.abs(dif) / TERRAPLENO.rampa));
  return dm >= W ? 1 : sv(dm / W);
}

// o miolo da cidade é sempre plano (André 2026-12-24: "o meio subiu uns calombos do nada... um monte de prédio dentro da
// terra"): as rampas de perto da estrada, da água e da cidade vizinha chegavam até o meio da cidade. Agora elas cabem no
// vão entre o miolo (TERRAPLENO.nucleo) e a estrada ou o platô vizinho, em linha reta (a menor
// inclinação que cabe). d: distância até lá; c: distância até o miolo
// p: distância até o platô (0 dentro dele). No resto da terra da cidade a rampa acaba em TERRAPLENO.beira m: a largura dela
// vinha da altura do morro de antes em cada ponto, e sobrava morrinho e buraquinho solto longe da estrada e do lago
export const fatorMiolo = (d, c, p) => (d <= 0 ? 0 : c <= 0 ? 1 : Math.max(d / (d + c), sv(d / (TERRAPLENO.beira + 4 * p))));

// o barranco do rio (a grade marca de 1 a 9 do alto do barranco até o leito): não é água, então o que passa da altura da
// cidade é cortado; nunca sobe, e nunca desce até a água (RIO_BORDA m acima do leito). O leito (9) e a ponte não mudam
export const RIO_LEITO = 9, RIO_BORDA = 2;
export const barrancoDoRio = (G, k) => !!G.rio && G.rio[k] > 0 && G.rio[k] < RIO_LEITO && !(G.estrada[k] >= 1);

// até onde a estrada e a água pedem que a terra da cidade suba ou desça (André 2026-12-24: "um morro alto no meio... tem um lago
// perto, mas no máximo deveria deformar para baixo"): perto delas o chão voltava para o de ANTES, então o morro que
// existia ali ficava em pé dentro da cidade. Agora ele só sai da altura da cidade o que falta para encostar nelas, numa rampa
// de TERRAPLENO.rampa: sobe até a estrada ou o rio mais alto que ela (cima) e desce até os mais baixos (baixo). Conta de chanfro (como distEstrada) só na janela da cidade; o app faz igual (base_cla.gd _apoios)
export function apoios(G, i0, i1, j0, j1) {
  const w = i1 - i0 + 1, n = w * (j1 - j0 + 1), cima = new Float64Array(n).fill(-1e9), baixo = new Float64Array(n).fill(1e9), DE = distEstrada(G);
  const a = TERRAPLENO.rampa * G.passo, b = (a * 4) / 3;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * G.nx + i; if (DE[k] !== 0 || barrancoDoRio(G, k)) continue;
    const q = (j - j0) * w + i - i0, o = alturaOrigGrade(k);
    baixo[q] = o; cima[q] = o + (G.rio && G.rio[k] > 0 && !(G.estrada[k] >= 1) ? RIO_BORDA : 0);
  }
  const rel = (q, r, c) => { if (cima[r] - c > cima[q]) cima[q] = cima[r] - c; if (baixo[r] + c < baixo[q]) baixo[q] = baixo[r] + c; };
  for (let q = 0; q < n; q++) {
    const i = q % w, l = i > 0, d = i < w - 1;
    if (l) rel(q, q - 1, a);
    if (q >= w) { rel(q, q - w, a); if (l) rel(q, q - w - 1, b); if (d) rel(q, q - w + 1, b); }
  }
  for (let q = n - 1; q >= 0; q--) {
    const i = q % w, l = i > 0, d = i < w - 1;
    if (d) rel(q, q + 1, a);
    if (q + w < n) { rel(q, q + w, a); if (d) rel(q, q + w + 1, b); if (l) rel(q, q + w - 1, b); }
  }
  return { w, cima, baixo };
}

// o platô de uma base nas alturas de trabalho (ed: Map k -> h)
// antes: [[x, z, meio, y], ...] os platôs das bases que vieram antes na conta: a casa da grade dentro de um deles não muda
// (André 2026-12-23: o auto plan da cidade vizinha "deformou toda minha Villa": nenhuma cidade mexe no chão de outra), e
// perto dele o chão desta cidade vai, numa rampa, até a altura dele (André 2026-12-24: "a mesma coisa... uma cidade perto
// da outra": a que chega se ajusta à que já está, sem degrau entre as duas)
export function aplainar(G, ed, x, z, y, wmax, meio = TERRAPLENO.meio, antes = []) {
  const T = TERRAPLENO, R = meio + wmax, DE = distEstrada(G);
  const i0 = Math.max(0, Math.ceil((x - R - G.x0) / G.passo)), i1 = Math.min(G.nx - 1, Math.floor((x + R - G.x0) / G.passo));
  const j0 = Math.max(0, Math.ceil((z - R - G.z0) / G.passo)), j1 = Math.min(G.nz - 1, Math.floor((z + R - G.z0) / G.passo));
  const A = apoios(G, i0, i1, j0, j1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * G.nx + i, o = alturaOrigGrade(k);
    const barranco = barrancoDoRio(G, k);
    if (o < AREIA) continue; // o mar não muda (a areia da beira sobe junto)
    if (DE[k] === 0 && !barranco) continue; // a estrada e o leito do rio ficam como estão
    const px = G.x0 + i * G.passo, pz = G.z0 + j * G.passo, dx = Math.abs(px - x), dz = Math.abs(pz - z);
    if (antes.some((b) => Math.abs(px - b[0]) <= b[2] && Math.abs(pz - b[1]) <= b[2])) continue; // o platô de outra cidade fica como está
    const d = Math.hypot(Math.max(dx - meio, 0), Math.max(dz - meio, 0)), n = ruidoChao(px, pz);
    const cur = ed.has(k) ? ed.get(k) : o, c = Math.hypot(px - x, pz - z) - Math.min(T.nucleo, meio);
    let v;
    if (d <= 0) v = y; // dentro: plano de verdade (André 2026-11-23: a grama furava a terra arada); a ondinha fica na rampa
    else {
      const diff = cur - y, W = Math.min(wmax, Math.max(T.wMin, Math.min(T.wMax, Math.abs(diff) / T.rampa)));
      if (d >= W) continue;
      const s = sv(d / W);
      v = y + n * 0.3 * s * (1 - s) * 4 + diff * s; // ondinha só no meio da rampa (zero na beira do platô)
    }
    // perto do platô de uma cidade que veio antes: vai até a altura dele
    let dn = Infinity, yn = 0;
    for (const b of antes) {
      if (b[3] == null) continue;
      const e = Math.hypot(Math.max(Math.abs(px - b[0]) - b[2], 0), Math.max(Math.abs(pz - b[1]) - b[2], 0));
      if (e < dn) { dn = e; yn = b[3]; }
    }
    if (dn < Infinity) {
      const Wn = Math.min(T.wMax, Math.max(T.wMin, Math.abs(v - yn) / T.rampa));
      if (dn < Wn) v = yn + (v - yn) * Math.max(sv(dn / Wn), fatorMiolo(dn, c + T.nucleo - T.nucleoViz, d));
    }
    const f = Math.max(fatorEstrada(G, DE[k], v - cur), fatorMiolo((DE[k] * G.passo) / 3 - G.passo, c, d));
    const q = (j - j0) * A.w + i - i0;
    if (barranco) { if (cur > v) ed.set(k, Math.min(cur, Math.max(v, A.cima[q]))); continue; }
    if (f >= 1) { ed.set(k, v); continue; }
    const u = cur + (v - cur) * f; // u: o chão de antes voltando; só vale o que a estrada ou a água pede
    ed.set(k, u > v ? Math.min(u, Math.max(v, A.cima[q])) : Math.max(u, Math.min(v, A.baixo[q])));
  }
}

// a estrada (pontos [x, z, y]) corta e aterra o chão em volta (bases: [x, z, meio do platô])
export function cortarEstrada(G, ed, pts, bases = []) {
  const T = TERRAPLENO;
  if (!pts || pts.length < 2) return;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const i0 = Math.max(0, Math.ceil((x0 - T.borda - G.x0) / G.passo)), i1 = Math.min(G.nx - 1, Math.floor((x1 + T.borda - G.x0) / G.passo));
  const j0 = Math.max(0, Math.ceil((z0 - T.borda - G.z0) / G.passo)), j1 = Math.min(G.nz - 1, Math.floor((z1 + T.borda - G.z0) / G.passo));
  // os pedaços da estrada em números, com a caixa de cada um mais a borda: ponto fora da caixa está a borda m ou mais dele e não
  // entra na conta (26/12: eram ~60 pedaços por ponto da grade, a maior parte da abertura das bases)
  const n = pts.length - 1, S = new Float64Array(n * 9);
  for (let s = 0; s < n; s++) {
    const a = pts[s], b = pts[s + 1], vx = b[0] - a[0], vz = b[1] - a[1], M = T.borda + 0.001;
    S.set([a[0], a[1], vx, vz, vx * vx + vz * vz, Math.min(a[0], b[0]) - M, Math.max(a[0], b[0]) + M, Math.min(a[1], b[1]) - M, Math.max(a[1], b[1]) + M], s * 9);
  }
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * G.nx + i, o = alturaOrigGrade(k);
    if (o < AREIA || (G.rio && G.rio[k] > 0) || G.estrada[k] >= 1) continue; // a estrada do mundo fica como está (a da base chega na altura dela)
    const px = G.x0 + i * G.passo, pz = G.z0 + j * G.passo;
    if (bases.some((b) => Math.abs(px - b[0]) <= (b[2] || T.meio) && Math.abs(pz - b[1]) <= (b[2] || T.meio))) continue; // dentro do platô
    let best = Infinity, by = 0;
    for (let s = 0, q = 0; s < n; s++, q += 9) {
      if (px < S[q + 5] || px > S[q + 6] || pz < S[q + 7] || pz > S[q + 8]) continue;
      const ax = S[q], az = S[q + 1], vx = S[q + 2], vz = S[q + 3], L = S[q + 4];
      const t = L ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L)) : 0;
      const d = Math.hypot(px - ax - t * vx, pz - az - t * vz);
      if (d < best) { best = d; by = pts[s][2] + (pts[s + 1][2] - pts[s][2]) * t; }
    }
    if (best >= T.borda) continue;
    const w = best <= T.larg ? 1 : 1 - sv((best - T.larg) / (T.borda - T.larg)), cur = ed.has(k) ? ed.get(k) : o;
    ed.set(k, cur + (by - 0.05 - cur) * w);
  }
}

// a rampa de uma base para na metade do vão até o platô de qualquer base que vem DEPOIS dela na conta (André 2026-12-23:
// uma cidade de clã bot nasceu perto da dele, "a distância achei ótima", mas a rampa dela, de até TERRAPLENO.wMax m,
// entrava na vila dele e deformava tudo). A que vem depois (a que chegou por último, ordemChao) tem a rampa inteira e,
// perto do platô da que já estava, vai até a altura dele (aplainar antes; André 2026-12-24: "elas têm que se equilibrar"):
// a que chega se ajusta, a que já estava nunca muda.
// lista: [{ k, x, z, m, t }]; devolve o maior wmax que a base b pode ter
export const ordemChao = (a, b) => ((a.t || 0) - (b.t || 0)) || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0);
export function rampaAteVizinhas(b, lista) {
  let w = Infinity;
  const mb = b.m || TERRAPLENO.meio;
  for (const o of lista) {
    if (o === b || o.k === b.k || ordemChao(o, b) < 0) continue;
    const mo = o.m || TERRAPLENO.meio, vao = Math.hypot(Math.max(Math.abs(o.x - b.x) - mb - mo, 0), Math.max(Math.abs(o.z - b.z) - mb - mo, 0));
    w = Math.min(w, vao / 2);
  }
  return w;
}

// o caminho do portão até a estrada mais perto: [[x, z, y], ...] (vazio se não achou)
export function caminhoDaBase(B, y, outras = []) {
  const G = gradeDoMundo(), T = TERRAPLENO, P = CLA.base; if (!G || !G.estrada) return [];
  const M = B.m || T.meio; // o meio-lado do platô desta base (meioDoPlato); outras[].m o das outras
  const nx = G.nx, ci = Math.round((B.x - G.x0) / G.passo), cj = Math.round((B.z - G.z0) / G.passo), r = Math.round(T.busca / G.passo);
  const ia = Math.max(0, ci - r), ib = Math.min(nx - 1, ci + r), ja = Math.max(0, cj - r), jb = Math.min(G.nz - 1, cj + r), w = ib - ia + 1, hgt = jb - ja + 1;
  const hc = P.niveis[P.niveis.length - 1].centro / 2, hl = P.lote / 2;
  const rets = [[B.x - hc, B.z - hc, B.x + hc, B.z + hc], ...P.lugares.map(([dx, dz]) => [B.x + dx - hl, B.z + dz - hl, B.x + dx + hl, B.z + dz + hl])];
  const altura = (k, px, pz) => (Math.abs(px - B.x) <= M && Math.abs(pz - B.z) <= M ? y : G.h[k]);
  const pode = (k, px, pz) => {
    if (!G.terra[k] || G.h[k] < 0.8 || (G.rio && G.rio[k] > 0 && G.estrada[k] < 5)) return false;
    if (rets.some((R) => px > R[0] && px < R[2] && pz > R[1] && pz < R[3])) return false;
    return !outras.some((o) => Math.abs(px - o.x) <= (o.m || T.meio) + 2 && Math.abs(pz - o.z) <= (o.m || T.meio) + 2);
  };
  const gi = Math.round((B.x - G.x0) / G.passo), gj = Math.round((B.z + T.portao - G.z0) / G.passo);
  if (gi < ia || gi > ib || gj < ja || gj > jb) return [];
  const dist = new Float64Array(w * hgt).fill(Infinity), de = new Int32Array(w * hgt).fill(-1), feito = new Uint8Array(w * hgt);
  const heap = []; // [custo, n]
  const push = (c, n) => { heap.push([c, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
  const s0 = (gj - ja) * w + (gi - ia); dist[s0] = 0; push(0, s0);
  const viz = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  let fim = -1;
  while (heap.length) {
    const [c, n] = pop(); if (feito[n]) continue; feito[n] = 1;
    const li = n % w, lj = (n / w) | 0, i = li + ia, j = lj + ja, k = j * nx + i, px = G.x0 + i * G.passo, pz = G.z0 + j * G.passo;
    if (G.estrada[k] >= 5 && !(Math.abs(px - B.x) <= M && Math.abs(pz - B.z) <= M)) { fim = n; break; }
    const h0 = altura(k, px, pz);
    for (const [a, b] of viz) {
      const ni = li + a, nj = lj + b; if (ni < 0 || nj < 0 || ni >= w || nj >= hgt) continue;
      const m = nj * w + ni; if (feito[m]) continue;
      const kk = (nj + ja) * nx + ni + ia, qx = G.x0 + (ni + ia) * G.passo, qz = G.z0 + (nj + ja) * G.passo;
      if (!pode(kk, qx, qz)) continue;
      const L = G.passo * (a && b ? Math.SQRT2 : 1), sl = Math.abs(altura(kk, qx, qz) - h0) / L;
      const nc = c + L * (1 + 4 * sl + 60 * Math.max(0, sl - 0.1));
      if (nc < dist[m]) { dist[m] = nc; de[m] = n; push(nc, m); }
    }
  }
  if (fim < 0) return [];
  let cam = [];
  for (let n = fim; n >= 0; n = de[n]) { const i = n % w + ia, j = ((n / w) | 0) + ja; cam.push([G.x0 + i * G.passo, G.z0 + j * G.passo]); }
  cam.reverse();
  cam[0] = [B.x, B.z + T.portao - 2]; // começa no portão
  // curva macia (Chaikin, 2 vezes; as pontas ficam)
  for (let v = 0; v < 2; v++) {
    const n = [cam[0]];
    for (let s = 0; s < cam.length - 1; s++) { const a = cam[s], b = cam[s + 1]; n.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    n.push(cam[cam.length - 1]); cam = n;
  }
  // perfil: a altura do chão (com o platô), alisada (as pontas ficam)
  const hAt = (x, z) => {
    if (Math.abs(x - B.x) <= M + 2 && Math.abs(z - B.z) <= M + 2) return y;
    const fx = (x - G.x0) / G.passo, fz = (z - G.z0) / G.passo, ix = Math.floor(fx), iz = Math.floor(fz), ax = fx - ix, az = fz - iz, k = iz * nx + ix, h = G.h;
    return (h[k] * (1 - ax) + h[k + 1] * ax) * (1 - az) + (h[k + nx] * (1 - ax) + h[k + nx + 1] * ax) * az;
  };
  let ys = cam.map(([x, z]) => hAt(x, z));
  // dentro do platô a estrada fica na altura dele (a rampa começa na beira)
  const fixo = cam.map(([x, z], i) => i === 0 || i === cam.length - 1 || (Math.abs(x - B.x) <= M + 2 && Math.abs(z - B.z) <= M + 2));
  const alisar = (l) => l.map((q, i) => (fixo[i] ? q : (l[i - 1] + 2 * q + l[i + 1]) / 4));
  for (let v = 0; v < 40; v++) ys = alisar(ys);
  // rampa de no máximo TERRAPLENO.subida (ou o mínimo que dá para chegar lá): o chão é cortado ou aterrado embaixo
  const ds = [0]; for (let i = 1; i < cam.length; i++) ds.push(ds[i - 1] + Math.hypot(cam[i][0] - cam[i - 1][0], cam[i][1] - cam[i - 1][1]));
  let Lt = 0; for (let i = 1; i < cam.length; i++) if (!(fixo[i] && fixo[i - 1])) Lt += ds[i] - ds[i - 1];
  const n1 = ys.length - 1, sub = Math.max(T.subida, (1.2 * Math.abs(ys[n1] - ys[0])) / Math.max(1, Lt));
  for (let v = 0; v < 12; v++) {
    for (let i = 1; i < n1; i++) if (!fixo[i]) { const d = (ds[i] - ds[i - 1]) * sub; ys[i] = Math.max(ys[i - 1] - d, Math.min(ys[i - 1] + d, ys[i])); }
    for (let i = n1 - 1; i > 0; i--) if (!fixo[i]) { const d = (ds[i + 1] - ds[i]) * sub; ys[i] = Math.max(ys[i + 1] - d, Math.min(ys[i + 1] + d, ys[i])); }
  }
  // sem aterro nem corte de mais de TERRAPLENO.aterro m (morro muito alto: a estrada fica mais inclinada, sem virar muralha)
  const h0s = cam.map(([x, z]) => hAt(x, z));
  ys = ys.map((q, i) => (fixo[i] ? q : Math.max(h0s[i] - T.aterro, Math.min(h0s[i] + T.aterro, q))));
  for (let v = 0; v < 6; v++) ys = alisar(ys);
  return cam.map(([x, z], i) => [+x.toFixed(1), +z.toFixed(1), +Math.max(0.6, ys[i]).toFixed(2)]).filter((_, i, l) => i % 2 === 0 || i === l.length - 1); // um ponto a cada ~2 m
}

// o chão de todas as bases: lista [{ k, x, z, y, wmax, estrada }] na ordem da chave. Aplica na grade e devolve as edições
// (2026-12-07, desempenho do servidor: refazerBases refaz o chão de todas as bases a cada mudança de qualquer base, ~70% do
// tempo dele, mesmo sem nenhuma base mudar de lugar). A conta lê só a lista, TERRAPLENO e a grade de antes
// (alturaOrigGrade): com tudo igual à última vez e as edições dela ainda na grade (ninguém aplicou outras), ela daria as
// mesmas edições na mesma grade; então não refaz e devolve as mesmas
let CHAO_ULTIMO = null; // { G, rio, ed, foto }
const fotoChao = (ord) => [Object.values(TERRAPLENO), ...ord.map((b) => [b.k, b.t || 0, b.x, b.z, b.y, b.wmax, b.m || 0, Array.isArray(b.estrada) ? b.estrada.map((p) => (Array.isArray(p) ? [...p] : p)) : b.estrada])];
const mesmo = (a, b) => {
  if (Array.isArray(a)) { if (!Array.isArray(b) || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!mesmo(a[i], b[i])) return false; return true; }
  return !Array.isArray(b) && Object.is(a, b);
};
export function chaoDasBases(lista) {
  const G = gradeDoMundo(); if (!G) return null;
  const ed = new Map(), ord = [...lista].sort(ordemChao), centros = ord.map((b) => [b.x, b.z, b.m || TERRAPLENO.meio]);
  const foto = fotoChao(ord), U = CHAO_ULTIMO;
  if (U && U.G === G && U.rio === G.rio && chaoAplicado() === U.ed && mesmo(U.foto, foto)) return U.ed;
  const feitos = [];
  for (const b of ord) if (b.y != null) { aplainar(G, ed, b.x, b.z, b.y, b.wmax, b.m || TERRAPLENO.meio, feitos); feitos.push([b.x, b.z, b.m || TERRAPLENO.meio, b.y]); }
  for (const b of ord) if (b.estrada?.length) cortarEstrada(G, ed, b.estrada, centros);
  aplicarChaoBases(ed);
  CHAO_ULTIMO = { G, rio: G.rio, ed, foto };
  return ed;
}
