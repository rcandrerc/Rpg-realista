// Dungeons de verdade (André 2026-12-03, proposta aprovada: /mnt/project-files/dungeons/ e o documento "Dungeons de
// Aethra"): "as cavernas são muito apertadas... queria uma coisa mais aberta... um labirinto longo, buracos, parkour,
// escalada, descer... parkour natural".
//
// O túnel antigo (shared/caverna.js) é uma linha só, com largura e teto: não dá labirinto. Aqui a dungeon é uma GRADE de
// chão e teto (célula de PASSO m) feita de salões (círculos tortos) ligados por corredores largos. Fica funda, por baixo
// do terreno: o lado de fora do mapa não muda. Como no túnel, as paredes saem de graça: fora das células andáveis o
// chão é o terreno lá de cima (alto demais para subir), e quem anda por cima continua lá em cima (só vale o chão da
// dungeon para quem está abaixo do teto dela).
//
// Obstáculos naturais (o herói já sabe fazer tudo isso): 'deg' degraus de rocha (mini subida), 'esc' paredão de pedra
// (escalada), 'bur' buraco (cai na galeria de baixo), 'pul' abismo com pedras para pular (cair = sobe de novo pela
// parede), 'ram' rampa.
//
// Servidor (shared/terreno.js, pelo shared/caverna.js chaoDosTuneis), app (godot-prototipo/terreno.gd) e o desenho
// (godot-prototipo/dungeon.gd) usam a MESMA grade: o exportador (client/exportar-godot/mundo.mjs) manda ela pronta.

export const PASSO = 0.5; // m por célula
const ROCHA = -32768; // célula sem chão (rocha)

const suave = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
// ruído fixo (sem Math.random: servidor e app precisam da mesma grade)
function hash(i, j, s) { let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function ruido(x, z, s) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz; // 0..1
}

// def: { id, nome, origem: { x, z, y, dx, dz } (onde o túnel da boca termina e para onde olha), base (m: o chão do
// labirinto em relação ao fim do túnel), nos: [{ x (lado), y (frente), r, h }], arestas: [{ a, b, obs }], semente }
// Devolve a dungeon pronta: os nós e arestas em coordenadas do mundo e a grade.
// Rampa da boca em zigue-zague (2026-12-03): a boca fica no chão do túnel e o labirinto lá embaixo (def.base); numa reta
// só a descida passa de 25° (na Fenda do Warrok dava 57°). Troca a aresta 0-1 por pernas que vão e voltam de lado, com
// nós 'rampa' de 5 m, até a inclinação caber. Só onde não esbarra em outro salão. def.nos: x = lado, y = frente.
const RAMPA_LONGE = 20; // m
const distSeg = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); };
export function rampaDaBoca(def, grau = 25) {
  const iE = def.arestas.findIndex((e) => e.a === 0 && e.b === 1); if (iE < 0) return def;
  const B = def.nos[0], N = def.nos[1], tg = Math.tan((grau * Math.PI) / 180);
  const drop = -(def.base + N.h); if (drop <= 0) return def;
  const util = (a, b) => { const L = Math.hypot(b.x - a.x, b.y - a.y); return Math.max(1, L - Math.min(a.r * 0.9, L * 0.35) - Math.min(b.r * 0.9, L * 0.35)); };
  if (util(B, N) * tg >= drop) return def;
  const L = Math.hypot(N.x - B.x, N.y - B.y), ux = (N.x - B.x) / L, uy = (N.y - B.y) / L, vx = -uy, vy = ux;
  const outros = def.nos.slice(2);
  for (const k of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) for (const w of [14, 18, 11, 22, 26, 30, 34, 40, 46]) for (const sg of [1, -1]) {
    const pts = [B];
    for (let i = 1; i < k; i++) { const t = i / k, lado = (i % 2 ? 1 : -1) * sg * w; pts.push({ x: B.x + (N.x - B.x) * t + vx * lado, y: B.y + (N.y - B.y) * t + vy * lado, r: 5, tipo: 'rampa' }); }
    pts.push(N);
    let tot = 0; const u = []; for (let i = 0; i < pts.length - 1; i++) { u.push(util(pts[i], pts[i + 1])); tot += u[i]; }
    if (tot * tg < drop) continue;
    const novos = pts.slice(1, -1);
    // atrás da boca fica o túnel: def.rampaLado (D1 v2, o salão 1 fica de lado/atrás) só barra o que passa por cima dele
    const atras = (q) => def.rampaLado ? (q.y < 3 && Math.abs(q.x) < 14) : q.y < 3;
    if (novos.some((q) => atras(q) || outros.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < o.r + q.r + 6))) continue;
    // as pernas do zigue-zague (menos a última, que entra no salão 1) passam longe dele (André 2026-12-09, Montanha: a perna
    // de cima corria 2 m de rocha acima do salão 1; o time, a 13 m do herói lá embaixo, andava reto até ele e empacava na
    // parede): a mais de RAMPA_LONGE m da beira do salão, quem ficou na perna está "longe" e o time o traz (BOT_DUNGEON)
    if (pts.slice(0, -2).some((q, i) => distSeg(N, q, pts[i + 1]) < N.r * 1.25 + RAMPA_LONGE)) continue;
    // altura: a boca no chão do túnel (y da origem), o nó 1 na base + h dele; os do meio pela parte que já desceu
    let acc = 0;
    novos.forEach((q, i) => { acc += u[i]; q.h = +(-drop * (acc / tot) - def.base).toFixed(2); q.x = +q.x.toFixed(2); q.y = +q.y.toFixed(2); });
    const i0 = def.nos.length, nos = [...def.nos, ...novos], cad = [0, ...novos.map((_, i) => i0 + i), 1];
    const arestas = def.arestas.filter((_, i) => i !== iE);
    for (let i = 0; i < cad.length - 1; i++) arestas.push({ a: cad[i], b: cad[i + 1], obs: 'ram' });
    return { ...def, nos, arestas };
  }
  return def;
}

export function montarDungeon(def0) {
  const def = def0.rampaAuto ? rampaDaBoca(def0) : def0;
  const O = def.origem, fx = O.dx, fz = O.dz, lx = -fz, lz = fx; // frente e lado (esquerda) no mundo
  const W = (px, py) => [O.x + fx * py + lx * px, O.z + fz * py + lz * px];
  const nos = def.nos.map((n, i) => {
    const [x, z] = W(n.x, n.y);
    // o primeiro nó é a boca: fica no chão do túnel; os outros, na base do labirinto + a altura deles
    const y = i === 0 ? O.y : O.y + def.base + n.h;
    const teto = i === 0 ? 5 : Math.min(11, 4.5 + n.r * 0.55);
    if (def.semParkour && n.tipo === 'beco') return { i, x: +x.toFixed(2), z: +z.toFixed(2), y: +y.toFixed(2), r: 0, teto, tipo: 'fora' }; // beco que saiu (semBeco): fica na rocha, o número dos outros nós não muda
    return { i, x: +x.toFixed(2), z: +z.toFixed(2), y: +y.toFixed(2), r: n.r, teto, tipo: n.tipo };
  });
  // def.largCorr / def.tetoCorr (Coração de Cristal v3, 2026-12-08): corredores mais largos e altos que o padrão (6,5-8 m e 6 m)
  // def.semParkour (André 2026-12-09, Forja: "tem um buraco e foi uma doidera; teve gente que sumiu"): os obstáculos de
  // parkour (degrau, paredão, abismo, queda) viram rampa suave; as salas e as ondas ficam iguais. André 2026-12-09 ("todas
  // as dungeons iguais", como a Coração: um caminho só): os becos sem saída (ramo/laço, vazios: sem onda nem baú) saem. Na
  // Forja o corredor do beco 32-33 cruzava a rampa da boca 6 m mais embaixo e abria uma vala no meio dela (o buraco)
  const semBeco = (e) => !(def.semParkour && (e.ramo || e.laco));
  const arestas = def.arestas.filter(semBeco).map((e) => ({ ...e, obs: def.semParkour && e.obs !== 'ram' ? undefined : e.obs, larg: e.larg ?? (e.ramo || e.laco ? 5 : def.largCorr ? def.largCorr + hash(e.a, e.b, 3) * 1.5 : 6.5 + hash(e.a, e.b, 3) * 1.5), teto: e.teto ?? def.tetoCorr ?? 6 }));
  // caixa da grade
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const n of nos) { x0 = Math.min(x0, n.x - n.r * 1.25 - 2); x1 = Math.max(x1, n.x + n.r * 1.25 + 2); z0 = Math.min(z0, n.z - n.r * 1.25 - 2); z1 = Math.max(z1, n.z + n.r * 1.25 + 2); }
  x0 = Math.floor(x0); z0 = Math.floor(z0);
  const nx = Math.ceil((x1 - x0) / PASSO) + 1, nz = Math.ceil((z1 - z0) / PASSO) + 1;
  const chao = new Int16Array(nx * nz).fill(ROCHA), teto = new Int16Array(nx * nz).fill(ROCHA), marg = new Float32Array(nx * nz).fill(-1);
  const S = def.semente || 1;
  const por = (i, j, y, t, m) => { // grava: o chão da forma mais "por dentro"; o teto mais alto de todas
    const k = j * nx + i;
    if (m > marg[k]) { marg[k] = m; chao[k] = Math.round(y * 100); }
    const tc = Math.round(t * 100); if (teto[k] === ROCHA || tc > teto[k]) teto[k] = tc;
  };
  // salões: círculo torto (raio muda com o ângulo), chão com calombos leves, teto em cúpula
  for (const n of nos) {
    if (n.tipo === 'fora') continue; // beco sem saída que saiu: fica na rocha (semBeco)
    const R = n.r * 1.25;
    for (let j = Math.max(0, Math.floor((n.z - R - z0) / PASSO)); j <= Math.min(nz - 1, Math.ceil((n.z + R - z0) / PASSO)); j++)
      for (let i = Math.max(0, Math.floor((n.x - R - x0) / PASSO)); i <= Math.min(nx - 1, Math.ceil((n.x + R - x0) / PASSO)); i++) {
        const x = x0 + i * PASSO, z = z0 + j * PASSO, ang = Math.atan2(z - n.z, x - n.x);
        const rr = n.r * (0.82 + 0.32 * ruido(Math.cos(ang) * 1.6 + n.i * 7, Math.sin(ang) * 1.6, S));
        const d = Math.hypot(x - n.x, z - n.z) / rr; if (d > 1) continue;
        const y = n.y + (ruido(x * 0.35, z * 0.35, S + 1) - 0.5) * 0.35 * d;
        por(i, j, y, n.y + n.teto * (1 - 0.35 * d * d), 1 - d);
      }
  }
  // corredores: cápsula larga com a borda torta; o chão depende do obstáculo
  for (const e of arestas) {
    const a = nos[e.a], b = nos[e.b], vx = b.x - a.x, vz = b.z - a.z, L = Math.hypot(vx, vz) || 1, ux = vx / L, uz = vz / L;
    const meia = e.larg / 2, R = meia * 1.3 + 1;
    const alto = Math.max(a.y, b.y), baixo = Math.min(a.y, b.y);
    const pedras = e.obs === 'pul' ? [[0.4, 1.2], [0.5, -1.1], [0.6, 1]] : []; // pedras do abismo: [t, lado]
    for (let j = Math.max(0, Math.floor((Math.min(a.z, b.z) - R - z0) / PASSO)); j <= Math.min(nz - 1, Math.ceil((Math.max(a.z, b.z) + R - z0) / PASSO)); j++)
      for (let i = Math.max(0, Math.floor((Math.min(a.x, b.x) - R - x0) / PASSO)); i <= Math.min(nx - 1, Math.ceil((Math.max(a.x, b.x) + R - x0) / PASSO)); i++) {
        const x = x0 + i * PASSO, z = z0 + j * PASSO;
        const s = (x - a.x) * ux + (z - a.z) * uz; if (s < 0 || s > L) continue;
        const lado = -(x - a.x) * uz + (z - a.z) * ux;
        const w = meia * (0.8 + 0.4 * ruido(s * 0.25, e.a * 3 + e.b, S + 2));
        const d = Math.abs(lado) / w; if (d > 1) continue;
        // a subida/descida só começa fora dos salões (na beira deles o corredor fica na altura do salão: sem degrau)
        const ra = Math.min(a.r * 0.9, L * 0.35), rb = Math.min(b.r * 0.9, L * 0.35);
        const t = Math.max(0, Math.min(1, (s - ra) / Math.max(1, L - ra - rb)));
        let y;
        if (e.obs === 'esc' || e.obs === 'bur') y = t < 0.5 ? a.y : b.y; // paredão no meio (sobe escalando / cai)
        else if (e.obs === 'deg') { const n = Math.max(2, Math.ceil(Math.abs(b.y - a.y) / 1.2)); y = a.y + (b.y - a.y) * Math.min(1, Math.max(0, Math.floor((t - 0.3) / 0.4 * (n + 1)) / n)); }
        else if (e.obs === 'pul' && t > 0.33 && t < 0.67) {
          const base = a.y + (b.y - a.y) * t;
          y = pedras.some(([tp, lp]) => Math.hypot((t - tp) * L, lado - lp) < 1.15) ? base : baixo - 5; // fora das pedras: o fundo do abismo
        } else if (e.obs === 'ram') y = a.y + (b.y - a.y) * t; // rampa reta (a descida da boca: subir de volta sem degrau)
        else y = a.y + (b.y - a.y) * suave(t);
        y += (ruido(x * 0.4, z * 0.4, S + 3) - 0.5) * 0.2 * d;
        // teto: segue o chão da linha (rampa longa não fura o terreno lá em cima); no paredão e no abismo, acima do lado alto
        const ref = e.obs === 'esc' || e.obs === 'bur' || e.obs === 'deg' ? alto : Math.max(a.y + (b.y - a.y) * t, baixo);
        por(i, j, y, ref + e.teto * (1 - 0.25 * d * d), (1 - d) * 0.9);
      }
  }
  // poço (D4, André 2026-12-03: a ilha é pequena demais para rampa): a boca e o salão 1 não se ligam por corredor; no
  // fundo da boca um poço desce (o servidor leva o time) e na beira do salão 1 a corda sobe. desce/sobe = onde pisar,
  // chega/volta = onde aparece (longe do outro ponto, para não voltar na hora)
  let poco = null;
  if (def.poco) {
    const B = nos[0], N = nos[1], fr = [O.dx, O.dz];
    const ch = (x, z) => { const i = Math.round((x - x0) / PASSO), j = Math.round((z - z0) / PASSO); const v = chao[j * nx + i]; return v === ROCHA ? null : v / 100; };
    const p = (x, z, y0) => ({ x: +x.toFixed(2), z: +z.toFixed(2), y: +(ch(x, z) ?? y0).toFixed(2) });
    const ang = Math.atan2(B.z - N.z, B.x - N.x); // a corda fica no lado do salão virado para a boca
    poco = { desce: p(B.x + fr[0] * B.r * 0.45, B.z + fr[1] * B.r * 0.45, B.y), volta: p(B.x - fr[0] * B.r * 0.35, B.z - fr[1] * B.r * 0.35, B.y),
      sobe: p(N.x + Math.cos(ang) * N.r * 0.6, N.z + Math.sin(ang) * N.r * 0.6, N.y), chega: p(N.x, N.z, N.y), r: 1.6 };
  }
  return { id: def.id, nome: def.nome, nos, arestas, x0, z0, nx, nz, passo: PASSO, chao, teto, caixa: [x0, z0, x0 + (nx - 1) * PASSO, z0 + (nz - 1) * PASSO], fogueiras: def.corrida?.fogueiras || [], poco };
}

// chão e teto da dungeon em (x, z), ou null fora (rocha). O chão é bilinear entre as 4 células em volta (rampa lisa),
// menos na beira de um paredão (diferença grande): aí vale a célula mais perto (o degrau fica seco).
export function noDungeon(D, x, z) {
  if (x < D.caixa[0] || x > D.caixa[2] || z < D.caixa[1] || z > D.caixa[3]) return null;
  const fx = (x - D.x0) / D.passo, fz = (z - D.z0) / D.passo, i = Math.round(fx), j = Math.round(fz);
  if (i < 0 || j < 0 || i >= D.nx || j >= D.nz) return null;
  const k = j * D.nx + i; if (D.chao[k] === ROCHA) return null;
  let y = D.chao[k] / 100;
  const i0 = Math.min(D.nx - 2, Math.floor(fx)), j0 = Math.min(D.nz - 2, Math.floor(fz)), k0 = j0 * D.nx + i0;
  const c = [D.chao[k0], D.chao[k0 + 1], D.chao[k0 + D.nx], D.chao[k0 + D.nx + 1]];
  if (c.every((v) => v !== ROCHA) && Math.max(...c) - Math.min(...c) < 60) {
    const ax = fx - i0, az = fz - j0;
    y = ((c[0] * (1 - ax) + c[1] * ax) * (1 - az) + (c[2] * (1 - ax) + c[3] * ax) * az) / 100;
  }
  return { y, teto: D.teto[k] / 100 - y, topo: D.teto[k] / 100, D };
}

export const DUNGEONS_GRADE = []; // as dungeons montadas (shared/dados.js registra)
export function registrarDungeon(D) { DUNGEONS_GRADE.push(D); return D; }
// a dungeon em que (x, y, z) está (na grade e abaixo do teto), ou null
export function dentroDeDungeon(x, z, y) {
  for (const D of DUNGEONS_GRADE) { const c = noDungeon(D, x, z); if (c && y < c.topo - 0.2) return c; }
  return null;
}

// na dungeon com uma folga de f m em volta (André 2026-12-08: "andei, bati numa parede e caí lá fora"): encostado na
// parede, o corpo fica uns centímetros dentro da célula de rocha (grade de 0,5 m). Sem a folga o servidor achava que ele
// tinha saído da caverna, tirava a entrada e a próxima correção punha o herói em cima do morro
const FOLGA_OFF = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]];
export function pertoDaDungeon(x, z, y, f = 0.6) {
  for (const D of DUNGEONS_GRADE) for (const [ox, oz] of FOLGA_OFF) {
    const c = noDungeon(D, x + ox * f, z + oz * f); if (c && y < c.topo - 0.2) return c; // como dentroDeDungeon
  }
  return null;
}

// caminho a pé dentro da dungeon, pelas células da grade (André 2026-12-09, Toca dos Velados: "teve gente que ficou
// brigada sem atacar"): a rota dos bots (shared/rota.js planejarRota) era a das estradas lá de cima; lá embaixo ela mandava
// o recruta para dentro da rocha, ele empacava na parede ao lado de um monstro e não saía mais. BFS de célula em célula
// (degrau de até 0,6 m, longe 1 célula da parede), depois só os pontos de virada (reta livre entre eles). null = sem caminho
const DEGRAU_ROTA = 60; // cm
export function rotaNaDungeon(D, de, ate) {
  const nx = D.nx, nz = D.nz, ch = D.chao, P = D.passo;
  const cel = (x, z) => { const i = Math.round((x - D.x0) / P), k = Math.round((z - D.z0) / P); return i < 0 || k < 0 || i >= nx || k >= nz || ch[k * nx + i] === ROCHA ? -1 : k * nx + i; };
  const livre = (u) => { const i = u % nx, k = (u / nx) | 0; return i > 0 && k > 0 && i < nx - 1 && k < nz - 1 && ch[u - 1] !== ROCHA && ch[u + 1] !== ROCHA && ch[u - nx] !== ROCHA && ch[u + nx] !== ROCHA; };
  const a = cel(de.x, de.z), b = cel(ate.x, ate.z);
  if (a < 0 || b < 0) return null;
  const pai = new Int32Array(nx * nz).fill(-2); pai[a] = -1;
  const fila = new Int32Array(nx * nz); let h = 0, t = 0; fila[t++] = a;
  while (h < t && pai[b] === -2) {
    const u = fila[h++], i = u % nx, yu = ch[u];
    for (const v of [i < nx - 1 ? u + 1 : -1, i > 0 ? u - 1 : -1, u + nx < nx * nz ? u + nx : -1, u - nx]) {
      if (v < 0 || pai[v] !== -2 || ch[v] === ROCHA || Math.abs(ch[v] - yu) > DEGRAU_ROTA) continue;
      if (v !== b && !livre(v) && livre(u)) continue; // corredor: anda pelo meio, não raspando a parede
      pai[v] = u; fila[t++] = v;
    }
  }
  if (pai[b] === -2) return null;
  const cel2 = []; for (let u = b; u !== -1; u = pai[u]) cel2.push(u); cel2.reverse();
  const xz = (u) => ({ x: D.x0 + (u % nx) * P, z: D.z0 + ((u / nx) | 0) * P });
  const reta = (p, q) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / (P * 0.5)); let y0 = null; for (let s = 0; s <= n; s++) { const u = cel(p.x + (q.x - p.x) * s / n, p.z + (q.z - p.z) * s / n); if (u < 0) return false; if (y0 != null && Math.abs(ch[u] - y0) > DEGRAU_ROTA) return false; y0 = ch[u]; } return true; };
  const pontos = []; let q = { x: de.x, z: de.z }, ult = null;
  for (const u of cel2) { const p = xz(u); if (ult && !reta(q, p)) { pontos.push(ult); q = ult; } ult = p; }
  pontos.push({ x: ate.x, z: ate.z });
  let metros = 0, r = de; for (const p of pontos) { metros += Math.hypot(p.x - r.x, p.z - r.z); r = p; }
  return { pontos, metros };
}

// o que o app precisa (o exportador comprime as grades): client/exportar-godot/mundo.mjs grava dados/dungeons.json
export function dungeonParaApp(D) {
  return { id: D.id, nome: D.nome, x0: D.x0, z0: D.z0, nx: D.nx, nz: D.nz, passo: D.passo, chao: D.chao, teto: D.teto,
    fogueiras: D.fogueiras || [], poco: D.poco || null, nos: D.nos, arestas: D.arestas.map(({ a, b, obs, larg }) => ({ a, b, obs: obs || '', larg: +larg.toFixed(2) })) };
}
