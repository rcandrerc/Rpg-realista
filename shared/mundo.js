// FASE 3 (André 2026-11-08): o mundo cresce umas 4 vezes. Dois continentes grandes separados por um mar central, com
// uma ilha média no meio. O mapa de hoje (a Vila da Clareira, a mata, a montanha, os lagos e os campos Nv 1-30) fica
// inteiro, do jeito que está, no sudoeste do Continente de Vael (o primeiro); em volta dele o chão novo sobe aos poucos.
//
// Esta é a Parte 2: só a grade de alturas do mundo (sorteio fixo, igual no servidor e no app). Quem desenha e quem anda
// ainda usam o mapa de hoje; as próximas partes ligam o chão por pedaços, estradas, rios e os campos novos.
//
// Alturas em metros; o nível do mar é o mesmo da água dos lagos (AGUA.nivel, quase 0). Dentro do mapa de hoje a grade
// vale 0 (o relevo de lá continua vindo de shared/relevo.js, somado por cima).
import { dentroDoMapa } from './mapa.js';
import { lerMundo, gravarMundo } from './mundo-cache.js';
import { DESENHO, NOMES_TERRA, CLASSE, campoDaTerra, campoDaClasse, amostrar, terraNoPonto } from './terra-nova.js';

// 2026-11-09 (André, com o mapa do Quimera de exemplo: "um continente norte, um continente sul, bem grande, e uma ilha no
// meio... um mar um pouco maior... os continentes maiores, mais como continente"): o norte (Vael, Nv 1-50, com o mapa de
// hoje dentro) e o sul (Aurora, Nv 60-100) são continentes que vão de uma ponta à outra do mundo; a costa de cada um é
// uma linha ondulada (baías e pontas) e, nas bordas do mundo, cordilheiras altas fecham a terra (expansão: aumentar a
// grade e abrir uma passagem na cordilheira). No meio do mar, a Ilha do Meio (Nv 50-65), elipse de borda ondulada.
// forma 'norte': terra onde z < costa(x); 'sul': terra onde z > costa(x); costa = base + soma de ondas [período, amplitude, fase].
// 2026-12-23 (André): as terras agora vêm do desenho dele (shared/terra-nova.js). O que ficou das costas onduladas de
// antes (forma/costa/ondas/lobos) não vale mais. niveis = faixa principal da terra (as faixas finas vêm das regiões).
export const TERRAS = [
  // x, z (rz 0): onde o nome vai no mapa do app (minimapa.gd e mapa3d.gd escrevem em z - rz * 0,97)
  { id: 'vael', nome: 'Continente de Vael', desenho: true, niveis: [1, 50], x: 1150, z: -330, rz: 0 },
  { id: 'ilha', nome: 'Ilha do Meio', desenho: true, niveis: [50, 60], x: 1823, z: 273, rx: 440, rz: 80 }, // x, z, rx, rz: também o miolo da névoa (historia.js contornoTerra)
  { id: 'aurora', nome: 'Continente de Aurora', desenho: true, niveis: [60, 100], x: 2100, z: 1300, rz: 0 },
  { id: 'leste', nome: 'Ilha Leste', desenho: true, niveis: [100, 150], x: 4100, z: 330, rz: 0 },
  { id: 'ilhotas', nome: '', desenho: true, niveis: [], x: 0, z: 0, rz: 0 },
];
// a grade cobre o mundo todo; nas bordas (oeste, leste, o norte de Vael e o sul de Aurora) a cordilheira
export const MUNDO = { x0: Math.round(DESENHO.x0), z0: Math.round(DESENHO.z0), w: Math.floor(DESENHO.w / 4) * 4, h: Math.floor(DESENHO.h / 4) * 4, passo: 4, mar: -0.05, fundoMar: -7, praia: 26, morros: 21, transicao: 40, cordilheira: { largura: 150, alt: 78 } };
const costaEm = (T, x) => T.costa + T.ondas.reduce((s, [p, a, f]) => s + a * Math.sin(x / p + f), 0);
// distância (m) até a borda do mundo
const ateBorda = (x, z) => Math.min(x - MUNDO.x0, MUNDO.x0 + MUNDO.w - x, z - MUNDO.z0, MUNDO.z0 + MUNDO.h - z);

// ruído de valor suave com tabela fixa (mesmo jeito da montanha em relevo.js)
function ruido(semente) {
  let sem = semente; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
  const P = new Float32Array(256 * 256); for (let i = 0; i < P.length; i++) P[i] = rnd();
  const val = (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const g = (a, b) => P[((iz + b) & 255) * 256 + ((ix + a) & 255)];
    return (g(0, 0) * (1 - ux) + g(1, 0) * ux) * (1 - uz) + (g(0, 1) * (1 - ux) + g(1, 1) * ux) * uz;
  };
  return (x, z, o = 4) => { let s = 0, a = 0.5, f = 1, t = 0; for (let i = 0; i < o; i++) { s += a * val(x * f, z * f); t += a; a *= 0.5; f *= 2.03; } return s / t; };
}

// quanto (x, z) está para dentro da terra T, em metros (negativo = no mar), contando a borda ondulada
export function dentroDaTerra(T, x, z) {
  if (T.desenho) return amostrar(campoDaTerra(T.id), x, z);
  // continente: até a costa, e o mar fechando nos últimos metros da borda do mundo (atrás da cordilheira)
  if (T.forma) return Math.min(T.forma === 'norte' ? costaEm(T, x) - z : z - costaEm(T, x), ateBorda(x, z) + 60);
  const dx = x - T.x, dz = z - T.z, ang = Math.atan2(dz, dx);
  let k = 1; for (const [n, amp, fase] of T.lobos) k *= 1 + amp * Math.sin(n * ang + fase);
  const e = Math.hypot(dx / T.rx, dz / T.rz); // 1 = na borda da elipse
  return (1 - e / k) * Math.min(T.rx, T.rz);
}

// Montanhas (André 2026-11-09: "cadê as montanhas, os rios cortando a ilha?"): serras altas de verdade, longe das
// estradas principais, dos campos e das vilas. Cada uma é um maciço (x, z, raio, altura, giro, achatamento) com cristas
// (ruído "ridged") e encosta íngreme; perto de estrada ou de lugar ela abaixa (vira passagem), nunca em cima deles.
export const MONTANHAS = [
  // Mapa novo (André 2026-12-23, ferramentas/mapa-novo/posicionar.mjs): mesmas montanhas, cada uma na sua região nova
  { id: 'serra_norte', nome: 'Serra do Norte', terra: 'vael', x: 1250, z: -330, r: 85, alt: 64, giro: 0.4, ach: 0.6 },
  { id: 'pico_oeste_vael', nome: 'Pico do Oeste', terra: 'vael', x: 620, z: -6, r: 55, alt: 50, giro: 1.3, ach: 0.7 },
  { id: 'pico_juncos', nome: 'Pico dos Juncos', terra: 'vael', x: 2011, z: -97, r: 70, alt: 62, giro: 1.1, ach: 0.7 },
  { id: 'morro_sul', nome: 'Morro do Sul', terra: 'vael', x: 790, z: 401, r: 55, alt: 44, giro: 0.2, ach: 0.7 },
  { id: 'morro_leste', nome: 'Morro do Leste', terra: 'vael', x: 2291, z: 18, r: 55, alt: 46, giro: 0.7, ach: 0.75 },
  { id: 'pico_ilha', nome: 'Pico da Ilha', terra: 'ilha', x: 1823, z: 270, r: 62, alt: 52, giro: 0, ach: 0.6 }, // no meio, comprido como a ilha
  { id: 'serra_aurora', nome: 'Serra de Aurora', terra: 'aurora', x: 1465, z: 1088, r: 80, alt: 70, giro: 0.1, ach: 0.6 },
  { id: 'pico_aurora_oeste', nome: 'Pico da Névoa', terra: 'aurora', x: 3263, z: 1793, r: 70, alt: 62, giro: 0.9, ach: 0.8 },
  { id: 'morro_veu', nome: 'Morro do Véu', terra: 'aurora', x: 2552, z: 1252, r: 60, alt: 55, giro: 0.6, ach: 0.75 },
  { id: 'morro_sudoeste', nome: 'Morro das Pedras', terra: 'aurora', x: 2443, z: 1957, r: 60, alt: 48, giro: 0.4, ach: 0.8 },
  { id: 'pico_leste', nome: 'Pico do Leste', terra: 'aurora', x: 1519, z: 1975, r: 60, alt: 60, giro: 1.4, ach: 0.8 },
  { id: 'serra_ilha_leste', nome: 'Serra da Ilha Leste', terra: 'leste', x: 3859, z: 43, r: 60, alt: 58, giro: 0.8, ach: 0.7 },
  { id: 'pico_ilha_leste', nome: 'Pico da Ilha Leste', terra: 'leste', x: 4558, z: 182, r: 60, alt: 60, giro: 0.3, ach: 0.75 },
];
// o que segura a montanha baixa: os pontos das estradas principais e os lugares (sem os veios, que vêm depois)
function pertoDeQuem() {
  const pts = [];
  for (const E of ESTRADAS_MUNDO.slice(0, PRINCIPAIS)) for (const p of curva(E.pontos)) pts.push([p[0], p[1], 6]);
  for (const L of LUGARES_MUNDO) if (L.tipo !== 'mina') pts.push([L.x, L.z, L.r + 4]);
  return pts;
}
// cordilheira da borda do mundo: sobe nos últimos "largura" m até a borda, com picos e grotas (e despenca no mar atrás)
function cordilheiraEm(x, z, ruidoA, ruidoB) {
  const { largura, alt } = MUNDO.cordilheira, lg = largura * (0.4 + 0.85 * ruidoB(x / 190 + 3, z / 190 + 8, 2)), d = ateBorda(x, z);
  if (d >= lg) return 0;
  const t = 1 - Math.max(0, d) / lg, f = Math.pow(t, 1.4) * (3 - 2 * t) * 0.5 + t * t * 0.5;
  const crista = 1 - Math.abs(ruidoB(x / 27 + 2, z / 27 + 9, 4) * 2 - 1);
  return alt * f * (0.55 + 0.6 * ruidoA(x / 70 + 5, z / 70 + 1, 3)) * (0.75 + 0.4 * crista);
}
function montanhaEm(x, z, ruidoM, perto) {
  let v = 0;
  for (const m of MONTANHAS) {
    const dx = x - m.x, dz = z - m.z;
    // longe demais para o ruído trazer para dentro (d >= |(u, w)| x 0,75 e |(u, w)| >= distância / r): pula sem conta
    if (dx * dx + dz * dz >= (1.34 * m.r) ** 2) continue;
    const c = Math.cos(m.giro), s = Math.sin(m.giro);
    const u = (dx * c + dz * s) / m.r, w = (-dx * s + dz * c) / (m.r * m.ach);
    const d = Math.hypot(u, w) * (1 + (ruidoM(x / 31 + 7, z / 31 + 3, 3) - 0.5) * 0.5);
    if (d >= 1) continue;
    const f = Math.pow(1 - d, 1.6) * (3 - 2 * (1 - d)) * 0.5 + Math.pow(1 - d, 2.2) * 0.5; // pé largo, cume pontudo
    const crista = 1 - Math.abs(ruidoM(x / 23 + 11, z / 23 + 5, 4) * 2 - 1); // cristas e grotas
    v += m.alt * f * (0.7 + 0.45 * crista);
  }
  if (v < 0.5) return 0;
  // perto de estrada ou lugar a montanha abaixa devagar (subida que o carrinho aguenta)
  let baixa = 1;
  for (const q of perto) {
    const px = q[0], pz = q[1], r = q[2], f = r + 32.1, ex = px - x, ez = pz - z;
    if (ex > f || ex < -f || ez > f || ez < -f) continue; // longe num eixo: não abaixa
    const d = Math.hypot(ex, ez) - r;
    if (d < 32) { const t = Math.max(0, d) / 32; baixa = Math.min(baixa, t * t * (3 - 2 * t)); }
  }
  return v * baixa;
}

// relevo pelo desenho (2026-12-23): serras onde o André pintou pedra, gelo bem alto, deserto quase plano com dunas
const CAMPO_MONTANHA = () => campoDaClasse(CLASSE.montanha), CAMPO_GELO = () => campoDaClasse(CLASSE.gelo), CAMPO_DESERTO = () => campoDaClasse(CLASSE.deserto);
function reliefDoDesenho(x, z, ruidoA, ruidoB) {
  const crista = 1 - Math.abs(ruidoB(x / 27 + 2, z / 27 + 9, 4) * 2 - 1);
  const dm = amostrar(CAMPO_MONTANHA(), x, z) + (ruidoA(x / 45, z / 45, 3) - 0.5) * 24;
  const dg = amostrar(CAMPO_GELO(), x, z) + (ruidoA(x / 60 + 4, z / 60, 3) - 0.5) * 30;
  let v = 0;
  if (dm > -30) { const t = Math.min(1, (dm + 30) / 90); v = Math.max(v, 46 * t * t * (3 - 2 * t) * (0.6 + 0.5 * crista)); }
  if (dg > -40) { const t = Math.min(1, (dg + 40) / 160); v = Math.max(v, 30 + 70 * t * t * (3 - 2 * t) * (0.6 + 0.5 * crista)); }
  if (dg > -40 && dg < 0) v *= (dg + 40) / 40;
  const dd = amostrar(CAMPO_DESERTO(), x, z);
  if (dd > 0) v -= Math.min(1, dd / 60) * 3 * (1 - ruidoB(x / 35, z / 35, 2));
  return v;
}

// Etapa 2 do mapa novo (André 2026-12-23: "É para refazer a parte inicial... Eu quero a parte inicial mais natural
// possível"): o chão do mapa de hoje deixa de ser plano. Morros baixos e compridos (subida de carrinho, até ~8%) com
// calombos pequenos por cima. Fica exatamente plano (0) onde tem coisa assentada no chão de antes: a vila, o campo de
// fora, as Terras da Estrada, os lagos (a água fica no nível 0), os campos de caça, as minas e a montanha (que tem chão
// e caverna próprios); em volta deles o morro nasce devagar. Onde vale 0 o app segue com o chão plano de antes
// (mascara_mundo.mjs B); no resto desenha o chão do mundo.
export const MORROS_HOJE = { alto: 13, onda: 220, calombo: 0.9, ondaCalombo: 70, rampa: 0.14 };
export function morrosDoComeco(hoje) {
  if (!hoje) return () => 0;
  const A = ruido(31337), B = ruido(27183), planos = [], linhas = [];
  const plano = (x, z, rx, rz, giro, fade) => planos.push({ x, z, rx, rz, c: Math.cos(giro || 0), s: Math.sin(giro || 0), fade });
  const linha = (pts, meia, fade) => { for (let i = 1; i < (pts || []).length; i++) linhas.push({ a: pts[i - 1], b: pts[i], meia, fade }); };
  // o que pede chão plano: a vila, o campo de fora e as Terras da Estrada, os lagos, a montanha (chão e caverna
  // próprios) e cada coisa assentada a 0 m no mapa de hoje (rochas, escada, caixotes, NPCs, estações, espantalho, veios,
  // galhos, ruínas e marcos do cenário). A estrada velha e os caminhos da vila correm num vale plano entre os morros (a
  // pintura deles só existe no chão plano)
  for (const a of hoje.areas || []) if (!a.mata) plano(a.x, a.z, (a.r || a.rx) + 4, (a.r || a.rz) + 4, 0, 30);
  for (const L of hoje.lagos || []) plano(L.x, L.z, L.rx * 1.3 + 4, L.rz * 1.3 + 4, L.giro, 26);
  const Mt = hoje.montanha; if (Mt) plano(Mt.x, Mt.z, Mt.tam * 0.45, Mt.tam * 0.45, 0, 30);
  const coisa = (o, r, fade) => { if (o && Number.isFinite(o.x) && Number.isFinite(o.z)) plano(o.x, o.z, r, r, 0, fade); };
  for (const o of hoje.rochas || []) coisa(o, 1.6 * (o.s || 1) + 1, 10);
  for (const o of [...(hoje.escadas || []), ...(hoje.props || []), ...(hoje.npcs || []), ...(hoje.estacoes || []), ...(hoje.treino || []), ...(hoje.soltos || [])]) coisa(o, 2, 8);
  for (const o of hoje.cenario?.marcos || []) coisa(o, (o.r || 3) + 1, 12);
  for (const m of hoje.mina || []) coisa(m, (m.r || 3) + 6, 14); // veio pequeno em chão plano (André 2026-11-08; teste veios.mjs)
  linha(hoje.estrada, 3.5, 22);
  for (const c of hoje.vila?.caminhos || []) linha(c.pontos || c, (c.largura || 2.5) / 2 + 1, 14);
  const capsula = (x, z, L) => {
    const [ax, az] = L.a, [bx, bz] = L.b, vx = bx - ax, vz = bz - az, q = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / q));
    return Math.hypot(x - ax - vx * t, z - az - vz * t) - L.meia;
  };
  return (x, z) => {
    let mk = 1;
    const perto = (d, fade) => { if (d <= 0) return true; if (d < fade) { const t = d / fade; mk = Math.min(mk, t * t * (3 - 2 * t)); } return false; };
    for (const P of planos) {
      const dx = x - P.x, dz = z - P.z; if (Math.abs(dx) > P.rx + P.rz + P.fade || Math.abs(dz) > P.rx + P.rz + P.fade) continue;
      const u = dx * P.c + dz * P.s, w = -dx * P.s + dz * P.c, e = Math.hypot(u / P.rx, w / P.rz);
      if (perto((e - 1) * (P.rx + P.rz) / 2, P.fade)) return 0; // m depois da borda
    }
    for (const L of linhas) if (perto(capsula(x, z, L), L.fade)) return 0;
    const M = MORROS_HOJE, n = A(x / M.onda, z / M.onda, 2), t = Math.min(1, Math.max(0, (n - 0.34) / 0.4));
    const v = M.alto * t * t * (3 - 2 * t) + M.calombo * B(x / M.ondaCalombo, z / M.ondaCalombo, 1) * (0.3 + 0.7 * t);
    const r = +(v * mk).toFixed(3);
    return r < 0.02 ? 0 : r;
  };
}

// os morros do mapa de hoje nunca sobem mais que `rampa` por metro: perto do que ficou plano o morro abaixa (o pé fica
// comprido) em vez de virar barranco. Só baixa (os morros, antes de somar o relevo do mundo na volta do mapa de hoje)
function limitarRampa(h, nx, nz, passo, rampa) {
  const a = rampa * passo, b = rampa * passo * Math.SQRT2;
  for (let volta = 0; volta < 2; volta++) {
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i; if (h[k] <= 0) continue;
      h[k] = Math.min(h[k], h[k - 1] + a, h[k - nx] + a, h[k - nx - 1] + b, h[k - nx + 1] + b);
    }
    for (let j = nz - 2; j >= 1; j--) for (let i = nx - 2; i >= 1; i--) {
      const k = j * nx + i; if (h[k] <= 0) continue;
      h[k] = Math.min(h[k], h[k + 1] + a, h[k + nx] + a, h[k + nx + 1] + b, h[k + nx - 1] + b);
    }
  }
  for (let k = 0; k < h.length; k++) if (h[k] < 0.02) h[k] = 0;
}

// Monta a grade. mapaHoje = o MAPA_CLAREIRA (áreas e corredores andáveis de hoje): ali a grade fica 0.
// Nos testes (MUNDO_CACHE=<pasta>, 24/12) a grade e o que a montagem mexe fora dela vêm de uma cópia em disco
// (shared/mundo-cache.js); fora dos testes monta sempre.
export function montarMundo(mapaHoje) {
  const estado = () => ({ TERRAS, MUNDO, MONTANHAS, LUGARES_MUNDO, ESTRADAS_MUNDO, VILAS_BLOCO, CAMPOS_GEADA, VEIOS_GEADA, ARENAS_BOSS,
    ARENA_PVP, ARENA_X1, AVULSOS_PVP, RIOS_MUNDO, PONTES_MUNDO, CAVERNAS_MUNDO, TRILHAS_FEITAS, CAIS_FEITOS, MINAS_FEITAS, SERPENTE,
    CAVERNAS_FEITAS, mapaHoje: mapaHoje || {} });
  // só a 1ª montagem do processo (a de shared/dados.js) usa a cópia: quem monta de novo (ferramentas/testes/mundo.mjs
  // confere o sorteio fixo) monta de verdade; a chave leva também as áreas do mapa de hoje
  const primeira = !MUNDO_CACHE_USADO.ok; MUNDO_CACHE_USADO.ok = true;
  const hoje = JSON.stringify([mapaHoje?.areas, mapaHoje?.corredores, mapaHoje?.raio]);
  const lido = primeira ? lerMundo(estado(), hoje) : null;
  if (lido) return lido;
  if (!primeira || typeof process === 'undefined' || !process.env?.MUNDO_CACHE) return montarMundoAgora(mapaHoje);
  // só vai para a cópia o que a montagem mudou (o resto é constante do código, igual em quem lê)
  const marca = (v) => JSON.stringify(v, (k, x) => (typeof x === 'function' ? 'f:' + x : x));
  const antes = Object.fromEntries(Object.entries(estado()).map(([k, v]) => [k, marca(v)]));
  const G = montarMundoAgora(mapaHoje);
  gravarMundo(G, Object.fromEntries(Object.entries(estado()).filter(([k, v]) => marca(v) !== antes[k])), hoje);
  return G;
}
const MUNDO_CACHE_USADO = { ok: false };
function montarMundoAgora(mapaHoje) {
  const M = MUNDO, nx = Math.round(M.w / M.passo) + 1, nz = Math.round(M.h / M.passo) + 1;
  const h = new Float32Array(nx * nz), terra = new Uint8Array(nx * nz);
  const fbm = ruido(424242), fbm2 = ruido(171717), costa = ruido(9091);
  // distância (m) até o mapa de hoje: 0 dentro dele; espalha pela grade (chanfro 3-4)
  const INF = 1e9, dist = new Float32Array(nx * nz).fill(INF);
  // só as áreas e corredores de hoje (sem a terra do mundo) e só dentro da caixa deles (rápido)
  const hoje = mapaHoje ? { areas: mapaHoje.areas, corredores: mapaHoje.corredores, raio: mapaHoje.raio } : null;
  let cx0 = Infinity, cx1 = -Infinity, cz0 = Infinity, cz1 = -Infinity;
  for (const a of hoje?.areas || []) { const r = Math.max(a.r || 0, a.rx || 0, a.rz || 0) * 1.3 + 14; cx0 = Math.min(cx0, a.x - r); cx1 = Math.max(cx1, a.x + r); cz0 = Math.min(cz0, a.z - r); cz1 = Math.max(cz1, a.z + r); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = M.x0 + i * M.passo, z = M.z0 + j * M.passo;
    if (hoje && x >= cx0 && x <= cx1 && z >= cz0 && z <= cz1 && dentroDoMapa(hoje, x, z, -12)) dist[j * nx + i] = 0; // 12 m a mais: a mata fechada da borda
  }
  const p = M.passo, d2 = p * Math.SQRT2;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; let v = dist[k];
    if (i > 0) v = Math.min(v, dist[k - 1] + p); if (j > 0) v = Math.min(v, dist[k - nx] + p);
    if (i > 0 && j > 0) v = Math.min(v, dist[k - nx - 1] + d2); if (i < nx - 1 && j > 0) v = Math.min(v, dist[k - nx + 1] + d2);
    dist[k] = v;
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i; let v = dist[k];
    if (i < nx - 1) v = Math.min(v, dist[k + 1] + p); if (j < nz - 1) v = Math.min(v, dist[k + nx] + p);
    if (i < nx - 1 && j < nz - 1) v = Math.min(v, dist[k + nx + 1] + d2); if (i > 0 && j < nz - 1) v = Math.min(v, dist[k + nx - 1] + d2);
    dist[k] = v;
  }
  serpentear();
  const perto = pertoDeQuem(), morroHoje = morrosDoComeco(hoje && mapaHoje), m0 = new Float32Array(nx * nz);
  if (hoje) {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (dist[k] < M.transicao) m0[k] = morroHoje(M.x0 + i * M.passo, M.z0 + j * M.passo); }
    // a rampa limitada vira cone (aresta reta no topo e no pé): duas passadas de média 3x3 arredondam, e o que tinha que
    // ser plano volta a 0 antes de limitar de novo
    const plano0 = m0.map((v) => (v === 0 ? 1 : 0)), tmp = new Float32Array(nx * nz);
    for (let volta = 0; volta < 3; volta++) {
      limitarRampa(m0, nx, nz, M.passo, MORROS_HOJE.rampa);
      if (volta === 2) break;
      tmp.set(m0);
      for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i; if (plano0[k] || dist[k] >= M.transicao) continue;
        let t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) t += tmp[k + b * nx + a];
        m0[k] = t / 9;
      }
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = M.x0 + i * M.passo, z = M.z0 + j * M.passo;
    // quanto para dentro da terra mais perto (com a costa um pouco irregular)
    let s = -Infinity, qual = 0;
    TERRAS.forEach((T, t) => { const v = dentroDaTerra(T, x, z) + (costa(x / 38, z / 38, 3) - 0.5) * 18; if (v > s) { s = v; qual = t + 1; } });
    if (dist[k] < M.transicao) s = Math.max(s, M.praia * 2); // o mapa de hoje e a volta dele nunca viram mar
    if (s <= 0) { h[k] = Math.max(M.fundoMar, M.mar - 1 + s * 0.2); continue; }
    if (TERRAS[qual - 1].desenho) { const nome = terraPerto(x, z), q = TERRAS.findIndex((T) => T.id === nome); if (q >= 0) qual = q + 1; }
    terra[k] = qual;
    const praia = Math.min(1, s / M.praia); // de 0 na água a 1 depois da praia
    // morros: ruído suave; onde o "montanhoso" é alto, viram serras (Parte 4 abre as estradas com subida suave)
    const serra = Math.max(0, fbm2(x / 260, z / 260, 2) - 0.48) * 3.2;
    let alto = 1.5 + (fbm(x / 110, z / 110, 5) - 0.35) * M.morros * (1 + serra * 4);
    alto = Math.max(0.6, alto);
    let v = M.mar + 0.25 + praia * praia * (3 - 2 * praia) * alto;
    // o continente sobe devagar para dentro (até ~10 m a 350 m da costa): os rios descem da serra até o mar sem chegar
    // no nível do mar no meio do caminho
    v += Math.min(s, 350) * 0.028 * Math.min(1, s / 60);
    v += (montanhaEm(x, z, fbm2, perto) + reliefDoDesenho(x, z, fbm, fbm2)) * Math.min(1, s / 12);
    // perto do mapa de hoje o chão novo desce até 0 (fica no mesmo plano da mata que já existe)
    const tr = Math.min(1, dist[k] / M.transicao), sm = tr * tr * (3 - 2 * tr);
    h[k] = dist[k] === 0 ? m0[k] : m0[k] * (1 - sm) + v * sm;
  }
  const G = { x0: M.x0, z0: M.z0, passo: M.passo, nx, nz, h, terra, estrada: new Uint8Array(nx * nz) };
  Object.defineProperty(G, 'distHoje', { enumerable: false, value: dist }); // 0 = mapa de hoje (testes, mascara)
  cavernasNasMontanhas(G, dist);
  caisNaCosta(G);
  lugaresDeMina(G);
  ramificar(G, dist);
  aplainarLugares(G, dist);
  aplainarVilasBloco(G, dist);
  abrirEstradas(G, dist);
  suavizarBeiras(G, dist);
  abrirRios(G, dist);
  cobrirCavernas(G, dist);
  // por último: o chão de antes fica guardado para as árvores do mundo (shared/dados.js) sortearem igual (nenhuma muda de índice)
  G.hAntesArenas = Float32Array.from(h);
  morroNasBocas(G, dist);
  aplainarArenas(G, dist);
  aplainarSoltos(G, dist);
  // trilhas dos campos da Geada (André 2026-11-30): aplainadas (rampa de 10%) por ÚLTIMO, depois de todo o resto. O chão de
  // antes fica guardado (G.hSemGeada): as árvores sorteiam nele, então nenhuma árvore muda de índice nem de id
  G.hSemGeada = Float32Array.from(h);
  abrirEstradas(G, dist, true);
  limitarEncostas(G, dist);
  return G;
}

// Encostas perto dos caminhos (André 2026-12-24, prints na beira do Rio Claro e na praia da estrada sul: "inclinação quase
// de 90 graus... eu mal passo de cavalo, imagina de carrinho"): por último, o chão até ENCOSTA.perto m de qualquer
// estrada ou trilha fica com no máximo ENCOSTA.rampa de inclinação (o morro, o barranco do rio e o da praia viram encosta
// que a montaria e o carrinho sobem); de ENCOSTA.perto até ENCOSTA.longe o limite vai afrouxando até sumir. Fica como
// está: o leito das pistas, o miolo do rio, mar e lago, os lugares planos, as vilas, as cavernas, o mapa de hoje e o que
// foi aplainado depois (arenas, bocas, trilhas da Geada). Não acha o chão: só corta o alto e aterra o baixo em volta.
export const ENCOSTA = { rampa: 0.6, perto: 50, longe: 90, rio: 9, caverna: 50, pista: 8 }; // pista: o chão até 8 m do meio do caminho fica (é o que a pista usa)
function limitarEncostas(G, dist) {
  const { nx, nz, h, passo } = G, N = nx * nz, E = ENCOSTA;
  // distância (m) até o caminho mais perto, pela grade
  const dc = new Float32Array(N).fill(1e9);
  for (const R of ESTRADAS_MUNDO) for (const [x, z] of R.curva || []) {
    const i = Math.round((x - G.x0) / passo), j = Math.round((z - G.z0) / passo);
    if (i >= 0 && j >= 0 && i < nx && j < nz) dc[j * nx + i] = 0;
  }
  const d1 = passo, d2 = passo * Math.SQRT2;
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; dc[k] = Math.min(dc[k], dc[k - 1] + d1, dc[k - nx] + d1, dc[k - nx - 1] + d2, dc[k - nx + 1] + d2); }
  for (let j = nz - 2; j >= 1; j--) for (let i = nx - 2; i >= 1; i--) { const k = j * nx + i; dc[k] = Math.min(dc[k], dc[k + 1] + d1, dc[k + nx] + d1, dc[k + nx + 1] + d2, dc[k + nx - 1] + d2); }
  // o que não mexe
  const fixo = new Uint8Array(N), lim = new Float32Array(N);
  const carimbo = (x, z, r) => {
    for (let j = Math.max(0, Math.floor((z - r - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((z + r - G.z0) / passo)); j++)
      for (let i = Math.max(0, Math.floor((x - r - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((x + r - G.x0) / passo)); i++)
        if (Math.hypot(G.x0 + i * passo - x, G.z0 + j * passo - z) <= r) fixo[j * nx + i] = 1;
  };
  for (const L of LUGARES_MUNDO) if (raioPlano(L) > 0) carimbo(L.x, L.z, raioPlano(L) + 6);
  for (const V of VILAS_BLOCO) carimbo(V.x, V.z, V.r + 6);
  for (const A of [...ARENAS_BOSS, ARENA_PVP, ARENA_X1]) carimbo(A.x, A.z, A.r + 6);
  for (const c of CAMPOS_GEADA) carimbo(c.x, c.z, CAMPO_GEADA_R + 6);
  for (const [, x, z] of VEIOS_GEADA) carimbo(x, z, 11);
  for (const [, , x, z] of AVULSOS_PVP) carimbo(x, z, 10);
  // a caverna: a rocha por cima do túnel fica; em volta dela o limite afrouxa aos poucos (sem degrau na borda)
  const dcv = new Float32Array(N).fill(1e9);
  for (const D of CAVERNAS_MUNDO) for (const [x, z] of D.linha ? curva(D.linha) : []) {
    carimbo(x, z, 16);
    const i = Math.round((x - G.x0) / passo), j = Math.round((z - G.z0) / passo);
    if (i >= 0 && j >= 0 && i < nx && j < nz) dcv[j * nx + i] = 0;
  }
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; dcv[k] = Math.min(dcv[k], dcv[k - 1] + d1, dcv[k - nx] + d1, dcv[k - nx - 1] + d2, dcv[k - nx + 1] + d2); }
  for (let j = nz - 2; j >= 1; j--) for (let i = nx - 2; i >= 1; i--) { const k = j * nx + i; dcv[k] = Math.min(dcv[k], dcv[k + 1] + d1, dcv[k + nx] + d1, dcv[k + nx + 1] + d2, dcv[k + nx - 1] + d2); }
  for (let k = 0; k < N; k++) {
    if (dc[k] >= E.longe || dist[k] === 0 || G.terra[k] === 0 || h[k] < MUNDO.mar || G.estrada[k] >= 1 || dc[k] <= E.pista || (G.rio && G.rio[k] >= E.rio)
) fixo[k] = 1;
    const t = Math.max(0, Math.min(1, Math.max((dc[k] - E.perto) / (E.longe - E.perto), 1 - (dcv[k] - 16) / E.caverna)));
    lim[k] = E.rampa + t * t * 20; // por metro
  }
  // água conta como chão no nível do mar (a beira nunca desce para virar mar)
  const alt = (k) => Math.max(h[k], MUNDO.mar);
  const viz = [[-1, 0, d1], [0, -1, d1], [-1, -1, d2], [1, -1, d2]];
  const varrer = (f) => {
    for (const tras of [false, true]) {
      const sg = tras ? -1 : 1;
      for (let jj = 1; jj < nz - 1; jj++) {
        const j = tras ? nz - 1 - jj : jj;
        for (let ii = 1; ii < nx - 1; ii++) { const i = tras ? nx - 1 - ii : ii, k = j * nx + i; if (!fixo[k]) for (const [a, b, d] of viz) f(k, k + sg * (b * nx + a), lim[k] * d); }
      }
    }
  };
  // 1) o alto que passa do limite em relação ao vizinho mais baixo é cortado (o morro e o barranco viram encosta)
  for (let volta = 0; volta < 3; volta++) varrer((k, q, m) => { if (h[k] > alt(q) + m) h[k] = alt(q) + m; });
  // 2) a pista que ficou no alto (aterro, cabeceira de ponte) ganha saia: o chão em volta sobe até o limite a partir dela
  const sobe = new Float32Array(N).fill(-1e9);
  for (let k = 0; k < N; k++) if ((G.estrada[k] >= 1 || dc[k] <= E.pista) && dist[k] !== 0 && G.terra[k] !== 0 && h[k] >= MUNDO.mar) sobe[k] = h[k];
  for (let volta = 0; volta < 2; volta++) varrer((k, q, m) => { if (sobe[q] - m > sobe[k]) sobe[k] = sobe[q] - m; });
  // (o barranco do rio não: ali a pista passa na ponte, e o rio segue com a margem que dá para subir)
  for (let k = 0; k < N; k++) if (!fixo[k] && !(G.rio && G.rio[k]) && sobe[k] > h[k]) h[k] = sobe[k];
}

// ---------- Parte 4: lugares planos e estradas de subida suave ----------
// Lugares do mundo novo (André 2026-11-08): campos de caça (Parte 5) e vilas e portos (Partes 6 e 7) ficam em chão
// estritamente plano. Cada um é um disco de raio r aplainado na altura média dele, com uma rampa de "rampa" m em volta.
// Vael (anel em volta do mapa de hoje): Nv 30-50 e o Porto de Vael (mini vila Nv 50) na costa leste. Ilha do Meio: Nv
// 50-65 e um porto de cada lado. Aurora: Nv 60-100, o porto oeste e a vila grande Nv 100 no meio (bairros, Parte 7).
// plano (André 2026-12-21: "onde você limpou a cidade ficou cratera... não quero que fique a impressão de que já existiu
// uma cidade"): raio do disco aplainado quando ele não é o r. O Porto de Vael e Aurora não têm mais cidade, então o chão
// fica como o relevo é (plano: 0; um disco menor ficava num buraco, porque a altura do lugar desce junto com o cais); o r
// continua sendo a área do lugar (nome no mapa, mercador, estrada que passa).
export const raioPlano = (L) => L.plano ?? L.r;
export const LUGARES_MUNDO = [
  // Mapa novo (André 2026-12-23, proposta-v5): os campos de caça de cada faixa de nível foram sorteados (fixo) dentro da
  // faixa por ferramentas/mapa-novo/posicionar.mjs, longe da costa, da montanha e do gelo. O nível sobe para longe das vilas.
  // Costa de Vael (PvP Nv 30-50): a faixa ao norte do Mar de Aethra, entre o gelo e o mar; o Porto de Vael no meio da costa
  { id: 'c_v1', tipo: 'caca', terra: 'vael', nivel: 32, x: 991, z: -176, r: 14 },
  { id: 'c_v2', tipo: 'caca', terra: 'vael', nivel: 35, x: 1050, z: -15, r: 14 },
  { id: 'c_v3', tipo: 'caca', terra: 'vael', nivel: 38, x: 1179, z: -36, r: 14 },
  { id: 'c_v4', tipo: 'caca', terra: 'vael', nivel: 42, x: 1574, z: -67, r: 14 },
  { id: 'c_v5', tipo: 'caca', terra: 'vael', nivel: 45, x: 1932, z: -170, r: 14 },
  { id: 'c_v6', tipo: 'caca', terra: 'vael', nivel: 48, x: 2188, z: -55, r: 14 },
  { id: 'c_v7', tipo: 'caca', terra: 'vael', nivel: 40, x: 1379, z: -103, r: 14 },
  { id: 'c_v8', tipo: 'caca', terra: 'vael', nivel: 44, x: 1714, z: -158, r: 14 },
  { id: 'c_v9', tipo: 'caca', terra: 'vael', nivel: 47, x: 1957, z: 0, r: 14 },
  { id: 'vila_vael', tipo: 'vila', terra: 'vael', nivel: 50, nome: 'Costa de Vael', x: 1290, z: 15, r: 35, plano: 0 },
  // o cais grande pede mar aberto na frente: aqui o mar vai uns 200 m até a outra margem (a ilha começa mais a leste)
  { id: 'porto_vael', tipo: 'porto', terra: 'vael', nome: 'Cais de Vael', x: 1290, z: 70, r: 9, dir: 1 },
  // Ilha do Meio (Nv 50-60): comprida de oeste a leste; um cais em cada ponta (os estreitos dos lados são estreitos
  // demais para o cais grande), a estrada de ponta a ponta
  { id: 'porto_ilha_o', tipo: 'porto', terra: 'ilha', nome: 'Cais Oeste da Ilha', x: 1440, z: 273, r: 9, ang: -Math.PI / 2 },
  { id: 'porto_ilha_l', tipo: 'porto', terra: 'ilha', nome: 'Cais Leste da Ilha', x: 2200, z: 273, r: 9, ang: Math.PI / 2 },
  { id: 'c_i1', tipo: 'caca', terra: 'ilha', nivel: 52, x: 1520, z: 252, r: 11 },
  { id: 'c_i2', tipo: 'caca', terra: 'ilha', nivel: 56, x: 1690, z: 250, r: 11 },
  { id: 'c_i3', tipo: 'caca', terra: 'ilha', nivel: 60, x: 2050, z: 252, r: 11 },
  { id: 'c_i4', tipo: 'caca', terra: 'ilha', nivel: 64, x: 2140, z: 262, r: 11 },
  // Aurora: o cais na costa norte, de frente para a ilha; Aurora Norte Nv 60-80 e Aurora Sul + deserto Nv 80-100
  { id: 'porto_aurora', tipo: 'porto', terra: 'aurora', nome: 'Cais de Aurora', x: 2350, z: 470, r: 9, dir: -1 },
  { id: 'vila_aurora', tipo: 'vila', terra: 'aurora', nivel: 100, nome: 'Aurora', x: 2350, z: 590, r: 70, plano: 0 },
  { id: 'c_a1', tipo: 'caca', terra: 'aurora', nivel: 66, x: 2115, z: 839, r: 14 },
  { id: 'c_a2', tipo: 'caca', terra: 'aurora', nivel: 70, x: 1337, z: 814, r: 14 },
  { id: 'c_a3', tipo: 'caca', terra: 'aurora', nivel: 74, x: 2145, z: 1392, r: 14 },
  { id: 'c_a4', tipo: 'caca', terra: 'aurora', nivel: 78, x: 1465, z: 1404, r: 14 },
  { id: 'c_a5', tipo: 'caca', terra: 'aurora', nivel: 82, x: 2800, z: 1180, r: 14 },
  { id: 'c_a6', tipo: 'caca', terra: 'aurora', nivel: 86, x: 2054, z: 1951, r: 14 },
  { id: 'c_a7', tipo: 'caca', terra: 'aurora', nivel: 90, x: 1367, z: 1951, r: 14 },
  { id: 'c_a8', tipo: 'caca', terra: 'aurora', nivel: 95, x: 2710, z: 1963, r: 14 },
  { id: 'c_a9', tipo: 'caca', terra: 'aurora', nivel: 100, x: 3348, z: 1732, r: 15 },
  // Ilha Leste: o cais na costa sudoeste; Sul Nv 100-120 e Norte Nv 120-150 (monstros mais fortes chegam aos poucos)
  { id: 'porto_leste', tipo: 'porto', terra: 'leste', nome: 'Cais Leste', x: 3500, z: 780, r: 9, dir: 1 },
  { id: 'c_l1', tipo: 'caca', terra: 'leste', nivel: 105, x: 3689, z: 553, r: 15 },
  { id: 'c_l2', tipo: 'caca', terra: 'leste', nivel: 110, x: 4053, z: 559, r: 15 },
  { id: 'c_l3', tipo: 'caca', terra: 'leste', nivel: 115, x: 4381, z: 431, r: 15 },
  { id: 'c_l4', tipo: 'caca', terra: 'leste', nivel: 125, x: 3664, z: 44, r: 15 },
  { id: 'c_l5', tipo: 'caca', terra: 'leste', nivel: 135, x: 4035, z: 6, r: 15 },
  { id: 'c_l6', tipo: 'caca', terra: 'leste', nivel: 145, x: 4594, z: 85, r: 15 },
  // postos de troca na beira da estrada (mercador de pack longe da vila): um na Costa de Vael e um na Ilha Leste
  { id: 'posto_oeste', tipo: 'posto', terra: 'vael', nome: 'Posto da Costa', x: 2297, z: -97, r: 8 },
  { id: 'posto_leste', tipo: 'posto', terra: 'leste', nome: 'Posto do Leste', x: 3907, z: 650, r: 8 },
];
// Estradas (largura 4 m, rampa máxima de 10%: o carrinho carregado sobe sem bugar). Em Vael saem do mapa de hoje
// (das trilhas que já existem) e dão a volta pelo anel até o Porto de Vael; na ilha e em Aurora ligam o cais aos campos
// e à vila. Os pontos são o caminho grosso: a estrada faz curvas suaves entre eles.
// 2026-11-09 (André: "era só seguir o estilo do início... uma estrada principal com vários pontos ligando aos pontos de
// caça e de mineração"; "remoção aprovada" do anel em volta das ilhas): as estradas principais (4 m) não passam por campo
// nenhum e não fecham anel; delas saem as trilhas (ramificar), que levam a cada campo de caça e a cada veio.
export const ESTRADAS_MUNDO = [
  // Mapa novo (André 2026-12-23: "as estradas pode refazer do zero, com lógica e ligação"). Vael: da Clareira para o
  // leste, pela ponte do Rio Claro, até o Porto de Vael; da Clareira para o sul até o Juncal; do Porto de Vael pela costa
  // até o Posto da Costa
  { id: 'e_leste', nome: 'Estrada da Costa', pontos: [[214, 140], [420, 160], [640, 190], [860, 120], [1100, 40], [1290, 15], [1290, 70]] },
  { id: 'e_sul', nome: 'Estrada do Juncal', pontos: [[-16, 175], [-22, 228], [10, 330], [45, 440], [73, 540]] },
  { id: 'e_oeste', nome: 'Estrada do Posto', pontos: [[1290, 15], [1550, 30], [1800, 50], [1950, 55], [2150, 30], [2297, -80]] },
  // Ilha do Meio: de um cais ao outro
  { id: 'e_ilha', nome: 'Estrada da Ilha', pontos: [[1440, 273], [1530, 318], [1650, 326], [1823, 335], [2000, 326], [2120, 312], [2200, 273]] },
  // Aurora: do cais à vila e ao Vale do Véu e ao sul; para o oeste e para o deserto saem as outras duas
  { id: 'e_aurora', nome: 'Estrada de Aurora', pontos: [[2350, 470], [2350, 590], [2250, 740], [2300, 1050], [2646, 1228], [3000, 1500], [3008, 1780]] },
  { id: 'e_aurora_n', nome: 'Estrada do Oeste de Aurora', pontos: [[2250, 740], [1917, 863], [1600, 880], [1300, 899]] },
  { id: 'e_aurora_s', nome: 'Estrada do Deserto', pontos: [[1917, 863], [1820, 1150], [1700, 1500], [1613, 1774]] },
  // Ilha Leste: do cais ao posto e para o norte
  { id: 'e_leste_ilha', nome: 'Estrada da Ilha Leste', pontos: [[3500, 780], [3600, 700], [3804, 741], [3907, 650], [4000, 500], [4300, 180], [4469, -49]] },
];
// Campos de caça da Geada Nv 1-30 e os veios deles (André 2026-11-27; movidos de shared/dados.js em 2026-11-30 para a trilha
// fina deles sair na mesma rotina das da Chama, ramificar). Coordenadas e níveis iguais.
// Vilas iniciais em bloco (o mesmo molde nas duas; casas num anel de 16 m em volta do totem): as trilhas passam por fora
export const VILAS_BLOCO = [{ id: 'clareira', x: -6, z: 1, r: 25 }, { id: 'juncal', x: 73, z: 559, r: 25 }];
export const CAMPO_GEADA_R = 12; // = CLAREIRA_R de dados.js
export const CAMPOS_GEADA = [
  { id: 'gcaca1', tipo: 'puglin', nivel: 1, x: 83, z: 480, porta: [69, 570] },
  { id: 'gcaca2', tipo: 'imp', nivel: 3, x: 63, z: 640, porta: [69, 570] },
  { id: 'gcaca3', tipo: 'lobo', nivel: 5, x: 147, z: 460, porta: [69, 570] },
  { id: 'gcaca4', tipo: 'puglin', nivel: 5, x: 243, z: 736, porta: [239, 656] },
  { id: 'gcaca5', tipo: 'imp', nivel: 10, x: 195, z: 512, porta: [142, 580] },
  { id: 'gcaca6', tipo: 'lobo', nivel: 10, x: 235, z: 616, porta: [205, 610] },
  { id: 'gcaca7', tipo: 'puglin', nivel: 15, x: 235, z: 412, porta: [90, 577] },
  { id: 'gcaca8', tipo: 'imp', nivel: 15, x: 291, z: 660, porta: [252, 666] },
  { id: 'gcaca9', tipo: 'lobo', nivel: 20, x: 271, z: 496, porta: [163, 581] },
  { id: 'gcaca10', tipo: 'imp', nivel: 25, x: 287, z: 608, porta: [199, 602] },
  { id: 'gcaca11', tipo: 'golem_pedra', nivel: 28, x: 287, z: 428, chefe: 'golem_lider', porta: [152, 580] }, // golens de pedra + líder de magma (André 2026-12-14)
  { id: 'gcaca12', tipo: 'maw', nivel: 30, x: 319, z: 556, chefe: 'warrok', porta: [186, 589] },
];
export const VEIOS_GEADA = [
  ['pedra', 295, 590, 'gcaca6'], ['pedra', 239, 456, 'gcaca5'], ['pedra', 99, 438, 'gcaca1'], ['pedra', 73, 596, 'gcaca2'], ['pedra', 268, 714, 'gcaca4'],
  ['cobre', 262, 632, 'gcaca6'], ['cobre', 211, 470, 'gcaca3'], ['cobre', 87, 506, 'gcaca1'], ['cobre', 279, 458, 'gcaca11'],
  // mapa novo (2026-12-23): todo campo com cobre a menos de 75 m
  ['cobre', 30, 660, 'gcaca2'], ['cobre', 215, 700, 'gcaca4'], ['cobre', 335, 600, 'gcaca12'],
];
const PRINCIPAIS = ESTRADAS_MUNDO.length;
// trilhas (2,6 m): da rede (estradas e trilhas já feitas) até cada campo de caça e cada veio, a mais perto primeiro,
// com uma curva para o lado (nada de reta de régua) e sem passar por cima de outro lugar
const TRILHAS_FEITAS = { ok: false };
// (x, z) em cima da rocha de alguma caverna (o túnel e a volta dele): trilha não passa ali
const porCimaDeCaverna = (x, z) => CAVERNAS_MUNDO.some((D) => D.linha && curvaDaCaverna(D.linha).some((q, i) => { const ex = q[0] - x, ez = q[1] - z; return ex < 16.1 && ex > -16.1 && ez < 16.1 && ez > -16.1 && i > 0 && Math.hypot(ex, ez) < 16; }));
const CURVA_CAVERNA = new WeakMap(); // a curva de cada linha, feita uma vez (a trilha pergunta milhares de vezes); linha mudou de tamanho ou de ponta, refaz
function curvaDaCaverna(L) {
  const k = L.length + ':' + L[0] + ':' + L[L.length - 1], g = CURVA_CAVERNA.get(L);
  if (g && g.k === k) return g.c;
  const c = curva(L); CURVA_CAVERNA.set(L, { k, c }); return c;
}
function ramificar(G, dist) {
  if (TRILHAS_FEITAS.ok) return;
  TRILHAS_FEITAS.ok = true;
  const rede = []; // [x, z, peso]: a trilha nova sai de preferência da estrada principal
  const hoje = (x, z) => { const i = Math.round((x - G.x0) / G.passo), j = Math.round((z - G.z0) / G.passo); return dist[j * G.nx + i] < 6; };
  // trilha não sai de dentro do mapa de hoje (o chão dele fica preso no nível 0) nem atravessa rio (sem ponte na trilha)
  const leitos = RIOS_MUNDO.map((R) => meandro(curva(R.pontos)));
  const longe = LARG_RIO / 2 + BARRANCO + 3; // m até o meio do rio (longe num eixo já é longe, sem a raiz)
  const longeDoRio = (x, z) => leitos.every((C) => C.every((q) => { const ex = q[0] - x, ez = q[1] - z; return ex > longe + 0.1 || ex < -longe - 0.1 || ez > longe + 0.1 || ez < -longe - 0.1 || Math.hypot(ex, ez) > longe; }));
  const grossos = leitos.map((C) => C.filter((_, i) => i % 3 === 0));
  const cruzaRio = (p, L) => { // só o ponto do rio na caixa do trecho p-L (com os 10 m e folga) pode estar a menos de 10 m dele
    const x0 = Math.min(p[0], L.x) - 10.1, x1 = Math.max(p[0], L.x) + 10.1, z0 = Math.min(p[1], L.z) - 10.1, z1 = Math.max(p[1], L.z) + 10.1;
    return grossos.some((C) => C.some(([px, pz]) => { if (px < x0 || px > x1 || pz < z0 || pz > z1) return false; const t = Math.max(0, Math.min(1, ((px - p[0]) * (L.x - p[0]) + (pz - p[1]) * (L.z - p[1])) / ((L.x - p[0]) ** 2 + (L.z - p[1]) ** 2 || 1))); return Math.hypot(p[0] + (L.x - p[0]) * t - px, p[1] + (L.z - p[1]) * t - pz) < 10; }));
  };
  for (const E of ESTRADAS_MUNDO) for (const p of curva(E.pontos)) if (!hoje(p[0], p[1]) && longeDoRio(p[0], p[1])) rede.push([p[0], p[1], 1]);
  const alvos = LUGARES_MUNDO.filter((l) => l.tipo === 'caca' || l.tipo === 'mina' || l.tipo === 'caverna');
  // o bloco da vila inicial (BLOCO_VILA_INICIAL em dados.js, André 2026-12-23): trilha não corta o anel de casas; sai
  // da estrada fora dele (a estrada entra pela abertura do anel)
  const foraDoBlocoVila = (x, z) => VILAS_BLOCO.every((V) => Math.hypot(x - V.x, z - V.z) > V.r);
  let todos = LUGARES_MUNDO; // o que a trilha desvia e o que não vira ponta de outra trilha
  const feitos = new Set();
  // segunda rodada (André 2026-11-30): os campos da Geada Nv 1-30 ganham a mesma trilha fina dos da Chama. Vem DEPOIS de
  // tudo, então nenhuma trilha que já existia muda; a trilha deles desvia dos veios, dos outros campos e dos lugares de sempre
  let rodada2 = false;
  while (true) {
    if (feitos.size >= alvos.length) {
      if (rodada2) break;
      rodada2 = true;
      const extras = [...CAMPOS_GEADA.map((c) => ({ id: c.id, tipo: 'caca', x: c.x, z: c.z, r: CAMPO_GEADA_R })),
        ...VEIOS_GEADA.map(([tipo, x, z, perto]) => ({ id: `m_${perto}_${tipo}`, tipo: 'mina', x, z, r: (tipo === 'pedra' ? 4.2 : 3.4) + 5, so_obstaculo: true }))];
      todos = [...LUGARES_MUNDO, ...extras];
      alvos.push(...extras.filter((l) => !l.so_obstaculo));
      continue;
    }
    let melhor = null;
    for (const L of alvos) {
      if (feitos.has(L.id)) continue;
      const T = terraEm(G, L.x, L.z);
      for (const p of rede) {
        if (terraEm(G, p[0], p[1]) !== T) continue;
        let d = Math.hypot(p[0] - L.x, p[1] - L.z) * p[2];
        if (melhor && d >= melhor.d) continue;
        if (cruzaRio(p, L)) d *= 4; // atravessar rio só sem outro jeito
        if (!melhor || d < melhor.d) melhor = { L, p, d };
      }
    }
    if (!melhor) { if (rodada2) break; alvos.forEach((l) => feitos.add(l.id)); continue; }
    const { L } = melhor; feitos.add(L.id);
    const passaLonge = (C) => C.every(([x, z]) => !hoje(x, z) && foraDoBlocoVila(x, z) && longeDoRio(x, z) && !porCimaDeCaverna(x, z) && todos.every((o) => o === L || o.tipo === 'porto' || o.tipo === 'vila' || o.tipo === 'posto' || Math.hypot(x - o.x, z - o.z) > o.r + 8));
    // de onde sai: o ponto da rede mais perto; se toda curva dali esbarra em alguma coisa (mapa novo, 2026-12-23: a trilha
    // de um campo da Geada cortava o meio de outro), tenta os próximos pontos da rede, do mais perto para o mais longe
    const T = terraEm(G, L.x, L.z), cands = [melhor.p];
    if (rodada2) {
      const outros = rede.filter((q) => q !== melhor.p && terraEm(G, q[0], q[1]) === T).map((q) => [Math.hypot(q[0] - L.x, q[1] - L.z) * q[2] * (cruzaRio(q, L) ? 4 : 1), q]);
      outros.sort((a, b) => a[0] - b[0]); for (const [, q] of outros.slice(0, 60)) if (cands.every((c) => Math.hypot(c[0] - q[0], c[1] - q[1]) > 6)) cands.push(q);
    }
    let escolha = null, menos = Infinity;
    for (const c of cands.slice(0, 12)) {
      const p = [c[0], c[1]];
      const dx = L.x - p[0], dz = L.z - p[1], d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d;
      const fim = [L.x - ux * L.r * 0.4, L.z - uz * L.r * 0.4]; // entra na clareira
      // a curva para um lado ou para o outro (cada vez mais aberta) até passar longe de tudo; sem nenhuma que passe, a
      // que esbarra em menos pontos
      const sg = L.id.length % 2 ? 1 : -1;
      for (const lado of [0.2, -0.2, 0.08, -0.08, 0, 0.35, -0.35, 0.5, -0.5].map((v) => v * sg)) {
        const meio = [(p[0] + fim[0]) / 2 - uz * d * lado, (p[1] + fim[1]) / 2 + ux * d * lado];
        const pts = [p, meio, fim], C = curva(pts), ruins = C.filter((q) => !passaLonge([q])).length;
        if (ruins < menos) { menos = ruins; escolha = pts; }
        if (!ruins) break;
      }
      if (!menos) break;
    }
    ESTRADAS_MUNDO.push({ id: `t_${L.id}`, nome: 'Trilha', trilha: true, larg: 2.6, ...(rodada2 ? { geada: true } : {}), pontos: escolha.map(([x, z]) => [+x.toFixed(1), +z.toFixed(1)]) });
    // a trilha nova também vira rede, menos o pedaço perto do campo (trilha não sai de dentro de clareira: nada de
    // campo emendado em campo, que vira anel de novo)
    for (const q of curva(escolha)) if (longeDoRio(q[0], q[1]) && todos.every((o) => (o.tipo !== 'caca' && o.tipo !== 'mina' && o.tipo !== 'caverna') || Math.hypot(q[0] - o.x, q[1] - o.z) > o.r + 10)) rede.push([q[0], q[1], 1.35]);
  }
}
export const RAMPA_MAX = 0.1;
const LARG_ESTRADA = 4, OMBRO = 7;

// Parte 6 (André 2026-11-08: "pequenos spots de minério bem diluídos... o jogador não pode precisar atravessar o mundo
// para coletar um recurso básico"): perto de cada campo novo, um veio pequeno de pedra e um de cobre (a 20-40 m) e, em
// campo sim, campo não, um de ferro (Vael) ou de cristal (ilha e Aurora). Cada um é um lugar plano pequeno (tipo mina),
// em terra firme, longe do mar, das estradas e dos outros lugares. Sorteio fixo pela ordem dos campos.
// cada cais vai para a beira da água de verdade (a costa é ondulada): anda da terra para o mar até a água e para ali;
// a estrada que chegava no cais vai junto
// a praia passa um pouco do quadrado de terra do desenho (12 m): ali vale a terra do quadrado vizinho (sem isso a beira de
// Aurora virava Vael, a primeira da lista, e a rota dizia "outra terra")
function terraPerto(x, z) {
  const t = terraNoPonto(x, z); if (t) return t;
  for (const r of [12, 24, 36]) { // a que mais aparece na volta (na ponta de duas terras, a do lado certo)
    const conta = {}; for (let a = 0; a < 8; a++) { const u = terraNoPonto(x + Math.cos(a * Math.PI / 4) * r, z + Math.sin(a * Math.PI / 4) * r); if (u) conta[u] = (conta[u] || 0) + 1; }
    const melhor = Object.keys(conta).sort((p, q) => conta[q] - conta[p])[0]; if (melhor) return melhor;
  }
  return null;
}
const CAIS_FEITOS = { ok: false };
function caisNaCosta(G) {
  if (CAIS_FEITOS.ok) return;
  CAIS_FEITOS.ok = true;
  for (const L of LUGARES_MUNDO.filter((l) => l.tipo === 'porto')) {
    // ang (mapa novo): para onde o cais aponta (dx = sen, dz = cos); sem ang, para o sul (dir 1) ou para o norte (-1)
    const T = TERRAS.find((t) => t.id === L.terra), dir = L.dir || (T.forma === 'norte' ? 1 : T.forma === 'sul' ? -1 : L.z < T.z ? -1 : 1);
    const ang = L.ang ?? (dir === 1 ? 0 : Math.PI), dx = +Math.sin(ang).toFixed(6), dz = +Math.cos(ang).toFixed(6);
    let t = -80;
    while (t < 120 && alturaMundo(G, L.x + dx * t, L.z + dz * t) > 0.4) t += 1;
    const nx = +(L.x + dx * (t - 2)).toFixed(1), nz = +(L.z + dz * (t - 2)).toFixed(1);
    for (const E of ESTRADAS_MUNDO) {
      if (!E.pontos.some((p) => p[0] === L.x && p[1] === L.z)) continue;
      for (const p of E.pontos) if (p[0] === L.x && p[1] === L.z) { p[0] = nx; p[1] = nz; }
      // os pontos da estrada que ficaram entre o cais novo e o mar (ou rente a ele) saem: nada de vai e volta
      // (só os de perto: a estrada pode vir de longe pelo lado do mar, como a da Costa até o Porto de Vael no mapa novo)
      E.pontos = E.pontos.filter((p) => { const d = Math.hypot(p[0] - nx, p[1] - nz); return (p[0] === nx && p[1] === nz) || (d > 12 && ((p[0] - nx) * dx + (p[1] - nz) * dz < 0 || d > 60)); });
    }
    L.x = nx; L.z = nz;
  }
}
const MINAS_FEITAS = { ok: false };
function lugaresDeMina(G) {
  if (MINAS_FEITAS.ok) return;
  MINAS_FEITAS.ok = true;
  const rotas = ESTRADAS_MUNDO.map((E) => curva(E.pontos));
  const livre = (x, z, r) => {
    if (!terraEm(G, x, z)) return false;
    for (let a = 0; a < 6.28; a += 0.5) for (const d of [0, r + 12, r + 22]) if (alturaMundo(G, x + Math.cos(a) * d, z + Math.sin(a) * d) < 0.3) return false;
    if (LUGARES_MUNDO.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + r + 14)) return false;
    if (CAVERNAS_MUNDO.some((D) => D.linha && D.linha.some(([px, pz]) => Math.hypot(px - x, pz - z) < r + 36))) return false; // a rocha por cima do túnel
    if (RIOS_MUNDO.some((R) => meandro(curva(R.pontos)).some(([px, pz]) => Math.hypot(px - x, pz - z) < r + 34))) return false;
    return !rotas.some((C) => C.some(([px, pz]) => Math.hypot(px - x, pz - z) < r + 9));
  };
  const campos = LUGARES_MUNDO.filter((l) => l.tipo === 'caca');
  campos.forEach((L, n) => {
    const tipos = ['pedra', 'cobre', ...(n % 2 ? [] : [L.terra === 'vael' ? 'ferro' : 'cristal'])];
    let k = 0;
    for (const tipo of tipos) {
      const r = tipo === 'pedra' ? 4.2 : 3.4;
      for (let t = 0; t < 120; t++, k++) {
        const a = (k * 2.399) % 6.283, d = L.r + 18 + (k % 8) * 6, x = +(L.x + Math.cos(a) * d).toFixed(1), z = +(L.z + Math.sin(a) * d).toFixed(1);
        if (!livre(x, z, r)) continue;
        // sem rio entre o campo e o veio (a trilha não precisa de ponte)
        if (RIOS_MUNDO.some((R) => meandro(curva(R.pontos)).some(([px, pz]) => { const t = Math.max(0, Math.min(1, ((px - L.x) * (x - L.x) + (pz - L.z) * (z - L.z)) / ((x - L.x) ** 2 + (z - L.z) ** 2))); return Math.hypot(L.x + (x - L.x) * t - px, L.z + (z - L.z) * t - pz) < 12; }))) continue;
        LUGARES_MUNDO.push({ id: `m_${L.id}_${tipo}`, tipo: 'mina', minerio: tipo, terra: L.terra, perto: L.id, x, z, r });
        break;
      }
    }
  });
}

// altura de cada lugar: a média do chão dele (nunca na areia; o cais fica rente, a 0,8 m da água). Depois as alturas
// de lugares ligados pela mesma estrada se aproximam até a rampa entre eles caber nos 10% (morro alto vira platô
// mais baixo, sem paredão na estrada).
function alturasDosLugares(G) {
  for (const L of LUGARES_MUNDO) {
    let soma = 0, n = 0; const r = Math.max(8, raioPlano(L));
    for (let a = 0; a < 6.28; a += 0.5) for (const f of [0, 0.5, 1]) { soma += alturaMundo(G, L.x + Math.cos(a) * r * f, L.z + Math.sin(a) * r * f); n++; }
    L.y = L.tipo === 'porto' ? 0.8 : Math.max(1.6, soma / n);
  }
  const ligados = [];
  for (const E of ESTRADAS_MUNDO) {
    const C = curva(E.pontos); let d = 0, ant = null;
    C.forEach((p, i) => {
      if (i) d += Math.hypot(p[0] - C[i - 1][0], p[1] - C[i - 1][1]);
      const L = LUGARES_MUNDO.find((l) => Math.hypot(p[0] - l.x, p[1] - l.z) <= l.r);
      if (L && L !== ant?.L) { if (ant) ligados.push([ant.L, L, d - ant.d]); ant = { L, d }; } else if (L) ant.d = d;
    });
  }
  for (let r = 0; r < 60; r++) for (const [A, B, d] of ligados) {
    const max = RAMPA_MAX * 0.6 * d, dif = B.y - A.y;
    if (Math.abs(dif) <= max) continue;
    const corr = (Math.abs(dif) - max) / 2 * Math.sign(dif);
    if (A.tipo !== 'porto') A.y += corr; else B.y -= corr;
    if (B.tipo !== 'porto') B.y -= corr; else A.y += corr;
  }
  for (const L of LUGARES_MUNDO) L.y = +Math.max(L.tipo === 'porto' ? 0.8 : 1.6, L.y).toFixed(2);
}

function aplainarLugares(G, dist) {
  alturasDosLugares(G);
  const { nx, nz, h, passo } = G, RAMPA = 16;
  const alvo = new Map(); // quadrado -> [peso, altura] do lugar que mais manda nele
  for (const L of LUGARES_MUNDO) {
    const rp = raioPlano(L); // a cidade que saiu fica só com um chãozinho plano (mercador), o resto é o relevo
    if (!rp) continue;
    const R = rp + RAMPA;
    for (let j = Math.max(0, Math.floor((L.z - R - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((L.z + R - G.z0) / passo)); j++)
      for (let i = Math.max(0, Math.floor((L.x - R - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((L.x + R - G.x0) / passo)); i++) {
        const k = j * nx + i, d = Math.hypot(G.x0 + i * passo - L.x, G.z0 + j * passo - L.z);
        if (d > R || dist[k] === 0) continue;
        if (L.tipo === 'porto' && h[k] < 0) continue; // o cais não aterra o mar
        const nucleo = L.tipo === 'mina' ? 6 : 3; // o veio pequeno ganha mais chão plano em volta (as pedras ficam inteiras no plano)
        const t = Math.min(1, Math.max(0, (d - rp - nucleo) / (RAMPA - nucleo))), w = 1 - t * t * (3 - 2 * t);
        if (!alvo.has(k) || alvo.get(k)[0] < w) alvo.set(k, [w, L.y]);
      }
  }
  for (const [k, [w, y]] of alvo) h[k] += (y - h[k]) * w;
}
// Bloco da vila inicial (VILAS_BLOCO, André 2026-12-24: "o chão tá bugadaço... a vendinha tá embaixo da terra"): a vila
// inteira (praça, anel de casas, forja, banca e poço) num disco plano na altura média do chão dela, com rampa suave em volta.
// A Clareira fica no chão plano do mapa de hoje (dist 0) e não muda.
function aplainarVilasBloco(G, dist) {
  const { nx, nz, h, passo } = G, RAMPA = 18;
  for (const V of VILAS_BLOCO) {
    const R = V.r + 2 + RAMPA, quad = [];
    for (let j = Math.max(0, Math.floor((V.z - R - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((V.z + R - G.z0) / passo)); j++)
      for (let i = Math.max(0, Math.floor((V.x - R - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((V.x + R - G.x0) / passo)); i++) {
        const k = j * nx + i, d = Math.hypot(G.x0 + i * passo - V.x, G.z0 + j * passo - V.z);
        if (d <= R && dist[k] !== 0) quad.push([k, d]);
      }
    const dentro = quad.filter(([, d]) => d <= V.r + 2);
    if (!dentro.length) continue;
    const y = dentro.reduce((s, [k]) => s + h[k], 0) / dentro.length;
    for (const [k, d] of quad) { const t = Math.min(1, Math.max(0, (d - V.r - 2) / RAMPA)), w = 1 - t * t * (3 - 2 * t); h[k] += (y - h[k]) * w; }
  }
}
// Arenas dos bosses de mundo (André 2026-11-11: "a área tá limpa... não tem muita árvore, não tem muito acidente", para
// o boss não travar em árvore nem em morro). Cada uma é um disco de raio r aplainado na altura média do chão de antes,
// com rampa suave. Ficam FORA de LUGARES_MUNDO de propósito: assim trilhas, veios e o resto do mundo não mudam de lugar.
// O conteúdo (boss, skills, drop) fica em shared/dados.js BOSSES_MUNDO. Esboço aprovado: /mnt/project-files/bosses-mundo/esboco-bosses-v1.jpg
export const ARENAS_BOSS = [
  // Mapa novo (André 2026-12-23): cada arena na região do nível do boss (ferramentas/mapa-novo/posicionar.mjs)
  { id: 'brasaferro', x: 699, z: 298, r: 16 },
  { id: 'uivo_rei', x: 1063, z: -115, r: 16 },
  { id: 'mandibula', x: 1507, z: -103, r: 16 },
  { id: 'chifre_ferro', x: 1902, z: -91, r: 16 },
  { id: 'clareira_aurora', x: 1562, z: 1039, r: 15, vazia: true },
  { id: 'garra_abismo', x: 1605, z: 255, r: 14 },
  { id: 'colosso_gelido', x: 2440, z: 1300, r: 17 },
  { id: 'dragao_cinzas', x: 2400, z: 2103, r: 18 },
];
// Arena PvP 3x3 Geada x Chama (André 2026-11-21: "no mapa aberto é muito grande... se quiser só isolamos uma área pra
// testar"): um disco plano no alto da cordilheira do nordeste, longe de vila, estrada e campo, dentro da névoa (ninguém
// chega andando; só a partida leva e traz, shared/arena.js). Fica fora de ARENAS_BOSS (não tem boss) e de LUGARES_MUNDO
// (trilhas e veios não mudam de lugar). As regras e a loja ficam em shared/dados.js (PVP, LOJA_PVP).
// André 2026-11-30 ("tá muito apertado... aumentar 3 vezes o mapa", "não esqueça de colocar os obstáculos sólidos"):
// raio 20 -> 60 (3x a largura), com mais ruínas para dar estratégia (shared/dados.js, enfeite da Arena PvP).
export const ARENA_PVP = { id: 'arena_pvp', x: 1450, z: -1100, r: 60 }; // mapa novo: no gelo dos Picos
// Arena do X1 (André 2026-12-15: "tipo duelo... um espaço sem obstáculos, mas um espaço razoável para poder se movimentar"):
// disco plano e limpo no alto da serra, a leste da Arena PvP (sem vila, campo, veio nem estrada; ninguém chega andando).
// Separada da arena 5x5: as duas partidas rolam ao mesmo tempo. Regras em shared/dados.js PVP.modos.x1.
export const ARENA_X1 = { id: 'arena_x1', x: 1560, z: -1105, r: 22 };
function aplainarArenas(G, dist) {
  const { nx, nz, h, passo } = G, RAMPA = 16;
  for (const A of [...ARENAS_BOSS, ARENA_PVP, ARENA_X1]) {
    let soma = 0, n = 0;
    for (let a = 0; a < 6.28; a += 0.5) for (const f of [0, 0.5, 1]) { soma += alturaMundo(G, A.x + Math.cos(a) * A.r * f, A.z + Math.sin(a) * A.r * f); n++; }
    A.y = +Math.max(1.6, soma / n).toFixed(2);
    const R = A.r + RAMPA;
    for (let j = Math.max(0, Math.floor((A.z - R - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((A.z + R - G.z0) / passo)); j++)
      for (let i = Math.max(0, Math.floor((A.x - R - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((A.x + R - G.x0) / passo)); i++) {
        const k = j * nx + i, d = Math.hypot(G.x0 + i * passo - A.x, G.z0 + j * passo - A.z);
        if (d > R || dist[k] === 0 || G.terra[k] === 0 || G.estrada[k] >= 5 || (G.rio && G.rio[k] > 0)) continue; // estrada e rio ficam como estão
        const t = Math.min(1, Math.max(0, (d - A.r - 3) / (RAMPA - 3))), w = 1 - t * t * (3 - 2 * t);
        h[k] += (A.y - h[k]) * w;
      }
  }
}
// mapa novo (2026-12-23): os veios e campos da Geada e os veios avulsos da zona PvP caíram no relevo do mundo (no mapa
// velho ficavam no plano): cada um ganha um chão plano do tamanho dele, com rampa curta em volta
export const AVULSOS_PVP = [['cristal4', 'cristal', 1100, -250], ['ferro5', 'ferro', 1180, -150], ['ferro6', 'ferro', 1820, -90], ['ferro7', 'ferro', 2100, -190]];
function aplainarSoltos(G, dist) {
  const { nx, nz, h, passo } = G, RAMPA = 10;
  const soltos = [...CAMPOS_GEADA.map((c) => ({ x: c.x, z: c.z, r: CAMPO_GEADA_R + 2 })), ...VEIOS_GEADA.map(([, x, z]) => ({ x, z, r: 7 })), ...AVULSOS_PVP.map(([, , x, z]) => ({ x, z, r: 6 }))];
  for (const A of soltos) {
    let soma = 0, n = 0;
    for (let a = 0; a < 6.28; a += 0.5) for (const f of [0, 0.5, 1]) { soma += alturaMundo(G, A.x + Math.cos(a) * A.r * f, A.z + Math.sin(a) * A.r * f); n++; }
    const y = Math.max(1.6, soma / n), R = A.r + RAMPA;
    for (let j = Math.max(0, Math.floor((A.z - R - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((A.z + R - G.z0) / passo)); j++)
      for (let i = Math.max(0, Math.floor((A.x - R - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((A.x + R - G.x0) / passo)); i++) {
        const k = j * nx + i, d = Math.hypot(G.x0 + i * passo - A.x, G.z0 + j * passo - A.z);
        if (d > R || dist[k] === 0 || G.terra[k] === 0 || G.estrada[k] >= 5 || (G.rio && G.rio[k] > 0)) continue;
        const t = Math.min(1, Math.max(0, (d - A.r) / RAMPA)), w = 1 - t * t * (3 - 2 * t);
        h[k] += (y - h[k]) * w;
      }
  }
}
// refaz o chão plano de um lugar na altura L.y (sem mexer no mapa de hoje nem nas estradas já abertas)
function aplainarUm(G, dist, L) {
  const rp = raioPlano(L); if (!rp) return;
  const { nx, nz, h, passo } = G, RAMPA = 16, R = rp + RAMPA, nucleo = L.tipo === 'mina' ? 6 : 3;
  for (let j = Math.max(0, Math.floor((L.z - R - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((L.z + R - G.z0) / passo)); j++)
    for (let i = Math.max(0, Math.floor((L.x - R - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((L.x + R - G.x0) / passo)); i++) {
      const k = j * nx + i, d = Math.hypot(G.x0 + i * passo - L.x, G.z0 + j * passo - L.z);
      if (d > R || dist[k] === 0 || G.estrada[k] >= 5) continue;
      const t = Math.min(1, Math.max(0, (d - rp - nucleo) / (RAMPA - nucleo))), w = 1 - t * t * (3 - 2 * t);
      h[k] += (L.y - h[k]) * w;
    }
}
// (x, z) no miolo plano de algum lugar (até r + 3 m)
// (25/12: longe num eixo já é longe; a raiz só para o lugar de perto. A abertura faz milhões destas perguntas)
const noLugar = (x, z, folga = 3) => {
  for (const l of LUGARES_MUNDO) {
    const R = l.plano ?? l.r, f = R + folga + 0.1, dx = x - l.x, dz = z - l.z; // R = raioPlano(l)
    if (dx > f || dx < -f || dz > f || dz < -f) continue;
    if (R > 0 && Math.hypot(dx, dz) <= R + folga) return l;
  }
  return undefined;
};

// 2026-11-09 (André: "um pouco mais sinuosas, com mais curvas, respeitando que teremos que andar de carrinho"): a
// estrada principal serpenteia entre os pontos (curvas abertas, raio de uns 50 m ou mais), reta só perto das pontas, dos
// cruzamentos e dos lugares por onde passa (vila, posto, cais)
const SERPENTE = { ok: false };
function serpentear() {
  if (SERPENTE.ok) return;
  SERPENTE.ok = true;
  const pontas = ESTRADAS_MUNDO.flatMap((E) => [E.pontos[0], E.pontos[E.pontos.length - 1]]);
  ESTRADAS_MUNDO.forEach((E, n) => {
    if (E.trilha) return;
    const C = curva(E.pontos), ds = C.map((p, i) => (i ? Math.hypot(p[0] - C[i - 1][0], p[1] - C[i - 1][1]) : 0));
    const S = []; ds.reduce((a, d, i) => (S[i] = a + d), 0);
    const total = S[S.length - 1], out = [];
    for (let i = 0; i < C.length; i += 5) {
      const [x, z] = C[i], a = C[Math.max(0, i - 2)], b = C[Math.min(C.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let w = Math.min(1, Math.min(S[i], total - S[i]) / 45);
      for (const q of pontas) w = Math.min(w, Math.max(0, Math.hypot(q[0] - x, q[1] - z) - 6) / 40);
      for (const L of LUGARES_MUNDO) if (L.tipo !== 'caca' && L.tipo !== 'mina') w = Math.min(w, Math.max(0, Math.hypot(L.x - x, L.z - z) - L.r - 4) / 30);
      const k = w * w * (3 - 2 * w) * (Math.sin(S[i] / 42 + n * 1.7) * 15 + Math.sin(S[i] / 19 + n) * 4);
      out.push([+(x - (b[1] - a[1]) / l * k).toFixed(1), +(z + (b[0] - a[0]) / l * k).toFixed(1)]);
    }
    const ult = E.pontos[E.pontos.length - 1];
    if (Math.hypot(out[out.length - 1][0] - ult[0], out[out.length - 1][1] - ult[1]) > 0.01) out.push(ult);
    out[0] = E.pontos[0];
    // os pontos originais por onde ela passa (cruzamentos, vila, posto) continuam sendo os mesmos objetos
    E.pontos = out.map((p) => E.pontos.find((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01) || p);
  });
}

// caminho suave (Catmull-Rom) pelos pontos, de 2 em 2 m
function curva(P) {
  const out = [];
  for (let s = 0; s < P.length - 1; s++) {
    const p0 = P[Math.max(0, s - 1)], p1 = P[s], p2 = P[s + 1], p3 = P[Math.min(P.length - 1, s + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(P[P.length - 1]);
  return out;
}

const fimDe = (E) => { const f = E.pontos[E.pontos.length - 1]; return LUGARES_MUNDO.find((l) => Math.hypot(f[0] - l.x, f[1] - l.z) <= l.r); };
function abrirEstradas(G, dist, soGeada = false) {
  const { nx, nz, h, passo } = G;
  for (const E of ESTRADAS_MUNDO) {
    if (!!E.geada !== soGeada) continue; // as trilhas dos campos da Geada abrem por último (montarMundo)
    const C = curva(E.pontos);
    // trilha (2026-11-09): o campo ou o veio no fim dela desce ou sobe para perto da altura de onde ela sai (a estrada
    // ou trilha já aberta), para a subida caber; o chão plano dele é refeito na altura nova
    if (E.trilha) {
      const [fx, fz] = C[C.length - 1], L = LUGARES_MUNDO.find((l) => Math.hypot(fx - l.x, fz - l.z) <= l.r);
      if (L) {
        let len = 0; for (let i = 1; i < C.length; i++) len += Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]);
        const y0 = alturaMundo(G, C[0][0], C[0][1]), max = RAMPA_MAX * 0.7 * Math.max(0, len - L.r - 2);
        const y = +Math.max(1.6, Math.min(Math.max(L.y, y0 - max), y0 + max)).toFixed(2);
        if (Math.abs(y - L.y) > 0.05) { L.y = y; aplainarUm(G, dist, L); }
      }
    }
    // perfil: a altura do chão por baixo, com a rampa limitada (vai e volta) e alisada
    let y = C.map(([x, z]) => Math.max(0.9, alturaMundo(G, x, z)));
    // pontos presos: dentro de um lugar plano fica na altura dele; em cima de uma estrada já aberta (cruzamento), na dela;
    // no mapa de hoje, no chão dele
    const preso = C.map(([x, z], c) => {
      const L = noLugar(x, z);
      // a trilha só se prende no lugar onde ela termina (passando rente a outro, segue a rampa dela)
      if (L && (!E.trilha || L === fimDe(E) || L.tipo === 'porto' || L.tipo === 'vila' || L.tipo === 'posto')) return L.y;
      const i = Math.round((x - G.x0) / passo), j = Math.round((z - G.z0) / passo), k = j * nx + i;
      // a trilha só se prende na estrada de onde sai (no começo); cruzando outra trilha no meio, segue a rampa dela
      if (k >= 0 && k < h.length && ((G.estrada[k] >= 6 && (!E.trilha || c < 3)) || dist[k] === 0)) return h[k];
      return null;
    });
    preso.forEach((v, i) => { if (v != null) y[i] = v; });
    const ds = C.map((p, i) => (i ? Math.hypot(p[0] - C[i - 1][0], p[1] - C[i - 1][1]) : 0));
    const g = RAMPA_MAX * 0.8;
    for (let r = 0; r < 4; r++) {
      const s = y.slice(); for (let i = 1; i < y.length - 1; i++) if (preso[i] == null) y[i] = (s[i - 1] + 2 * s[i] + s[i + 1]) / 4;
      for (let i = 1; i < y.length; i++) if (preso[i] == null) y[i] = Math.min(Math.max(y[i], y[i - 1] - g * ds[i]), y[i - 1] + g * ds[i]);
      for (let i = y.length - 2; i >= 0; i--) if (preso[i] == null) y[i] = Math.min(Math.max(y[i], y[i + 1] - g * ds[i + 1]), y[i + 1] + g * ds[i + 1]);
    }
    E.curva = C.map((p, i) => [+p[0].toFixed(2), +p[1].toFixed(2), +y[i].toFixed(2)]);
    // cada quadrado da grade perto da estrada vai para a altura do ponto mais perto dela
    const LE = E.larg || LARG_ESTRADA, OM = E.trilha ? 4 : OMBRO, R = Math.max(LE / 2, 3.2) + OM, melhor = new Map();
    C.forEach(([x, z], c) => {
      for (let j = Math.max(0, Math.floor((z - R - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((z + R - G.z0) / passo)); j++)
        for (let i = Math.max(0, Math.floor((x - R - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((x + R - G.x0) / passo)); i++) {
          const k = j * nx + i, d = Math.hypot(G.x0 + i * passo - x, G.z0 + j * passo - z);
          if (d <= R && (!melhor.has(k) || melhor.get(k)[0] > d)) melhor.set(k, [d, y[c]]);
        }
    });
    const marcas = [];
    for (const [k, [d, yy]] of melhor) {
      // o miolo cortado é de pelo menos 3,2 m para cada lado: a grade tem 4 m e a trilha (2,6 m) ficaria pela metade
      const t = Math.min(1, Math.max(0, (d - Math.max(LE / 2, 3.2)) / OM)), w = 1 - t * t * (3 - 2 * t);
      const cx = G.x0 + (k % nx) * passo, cz = G.z0 + Math.floor(k / nx) * passo;
      // o leito de uma estrada já aberta não muda (no cruzamento a nova chega na altura dela)
      // a trilha não mexe no chão de estrada nenhuma (nem na beira dela): a estrada principal fica como estava
      if (dist[k] !== 0 && !noLugar(cx, cz) && !(noLugar(cx, cz, 6) && noLugar(cx, cz, 6) !== fimDe(E)) && G.estrada[k] < (E.trilha ? 1 : 3)) h[k] = h[k] + (yy - h[k]) * w;
      marcas.push([k, Math.round(9 * Math.max(0, 1 - Math.max(0, d - LE / 2 + 1) / 2.5))]);
    }
    for (const [k, v] of marcas) G.estrada[k] = Math.max(G.estrada[k], v);
  }
}

// ---------- Parte 4b: rios e cachoeiras (André 2026-11-08: "montanhas, rios, cachoeiras") ----------
// Cada rio desce do morro até o mar pelos pontos (nascente -> foz), num leito de LARG_RIO m com a água pela coxa (dá
// para atravessar a pé). O nível da água só desce. Na cachoeira (fração "cai" do caminho) a água despenca "altura" m e
// segue num cânion que vai se abrindo até o mar. Onde cruza uma estrada fica uma ponte de madeira (PONTES_MUNDO, o
// tablado é chão de verdade: o carrinho passa por cima). G.rio marca o leito (0-9) para o chão (pedra) e a mata.
export const RIOS_MUNDO = [
  // Mapa novo (André 2026-12-23): o Rio Claro desce do gelo e corta o meio de Vael entre as vilas e a costa de PvP; o
  // dos Juncos desce da serra até o Mar de Aethra; em Aurora descem das serras até a costa norte
  { id: 'rio_claro', nome: 'Rio Claro', pontos: [[530, -300], [500, -200], [470, 0], [520, 200], [640, 420], [760, 650], [800, 790]], cai: 0.1, altura: 6 },
  { id: 'rio_juncos', nome: 'Rio dos Juncos', pontos: [[1405, -320], [1420, -250], [1440, -50], [1430, 80], [1420, 150]], cai: 0.12, altura: 6 },
  { id: 'rio_aurora', nome: 'Rio da Aurora', pontos: [[1465, 1000], [1500, 800], [1530, 600], [1550, 450], [1560, 385]], cai: 0.15, altura: 6 },
  { id: 'rio_veu', nome: 'Rio do Véu', pontos: [[2552, 1180], [2580, 1000], [2600, 900], [2615, 850], [2625, 815]], cai: 0.14, altura: 7 },
];
export const PONTES_MUNDO = [];
const LARG_RIO = 7, BARRANCO = 5, FUNDO_RIO = 0.8, VALE_RIO = 30;

// o rio não corre reto: serpenteia uns 25 m para cada lado entre os pontos
function meandro(C) {
  let S = 0;
  return C.map((p, i) => {
    const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (i) S += Math.hypot(p[0] - C[i - 1][0], p[1] - C[i - 1][1]);
    const k = Math.min(1, S / 60) * (Math.sin(S / 75) * 24 + Math.sin(S / 29 + 1) * 7);
    return [p[0] - (b[1] - a[1]) / l * k, p[1] + (b[0] - a[0]) / l * k];
  });
}
// algum quadrado de estrada a até n quadrados de k (o vale do rio não come a beira da estrada)
// Beira das estradas e trilhas (André 2026-12-24: "todo esse trecho tá muito acidentado... não quero retão... tem que
// ser um acidentado que as montarias consigam"): a pista já sobe no máximo RAMPA_MAX, mas cortava o morro com paredões
// de 8 a 15 m logo ao lado. Aqui o chão em volta de cada pista sobe (ou desce) no máximo BEIRA.rampa por metro a partir
// da beira dela: o morro continua, só vira encosta que dá para subir. Mar, lago, rio, lugar plano e o mapa de hoje ficam.
export const BEIRA = { rampa: 0.45, alcance: 40, folga: 3 };
function suavizarBeiras(G, dist) {
  const { nx, nz, h, passo } = G, R = BEIRA.alcance, a = BEIRA.rampa;
  for (const E of ESTRADAS_MUNDO) {
    if (!E.curva || E.geada) continue;
    const meio = (E.larg || LARG_ESTRADA) / 2 + BEIRA.folga;
    for (let c = 0; c < E.curva.length; c += 2) {
      const [x, z, y] = E.curva[c];
      for (let j = Math.max(0, Math.floor((z - R - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((z + R - G.z0) / passo)); j++)
        for (let i = Math.max(0, Math.floor((x - R - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((x + R - G.x0) / passo)); i++) {
          const k = j * nx + i; if (dist[k] === 0 || G.terra[k] === 0 || G.estrada[k] >= 3) continue;
          const cx = G.x0 + i * passo, cz = G.z0 + j * passo, d = Math.hypot(cx - x, cz - z);
          if (d > R || d <= meio) continue;
          const lim0 = a * (d - meio); if (h[k] <= y + lim0 && (h[k] >= y - lim0 || h[k] <= 0.3)) continue; // já está na encosta: nada a mudar
          if (noLugar(cx, cz, 6) || VILAS_BLOCO.some((V) => Math.hypot(cx - V.x, cz - V.z) <= V.r + 2)) continue;
          const lim = a * (d - meio);
          if (h[k] > y + lim) h[k] = y + lim; // corte: o paredão vira encosta
          else if (h[k] < y - lim && h[k] > 0.3) h[k] = y - lim; // aterro (nunca enche mar nem lago)
        }
    }
  }
}
function pertoDeEstrada(G, k, n) {
  const i0 = k % G.nx, j0 = (k - i0) / G.nx;
  for (let j = Math.max(0, j0 - n); j <= Math.min(G.nz - 1, j0 + n); j++) for (let i = Math.max(0, i0 - n); i <= Math.min(G.nx - 1, i0 + n); i++) if (G.estrada[j * G.nx + i]) return true;
  return false;
}
function abrirRios(G, dist) {
  const { nx, nz, h, passo } = G;
  G.rio = new Uint8Array(nx * nz);
  PONTES_MUNDO.length = 0;
  for (const R of RIOS_MUNDO) {
    // o rio acaba onde chega no mar (a foz): o resto da curva fica de fora
    const C0 = meandro(curva(R.pontos)), foz = C0.findIndex(([x, z]) => alturaMundo(G, x, z) < MUNDO.mar);
    const C = foz > 0 ? C0.slice(0, foz + 1) : C0, n = C.length;
    const ds = C.map((p, i) => (i ? Math.hypot(p[0] - C[i - 1][0], p[1] - C[i - 1][1]) : 0));
    const S = []; ds.reduce((a, d, i) => (S[i] = a + d), 0);
    const total = S[n - 1], ic = R.cai ? C.findIndex((_, i) => S[i] >= total * R.cai) : n; // sem "cai": rio sem cachoeira
    // nível da água: o chão (menos meio metro) e só desce; depois da cachoeira, reta até o mar no cânion
    const nivel = new Array(n);
    let run = Infinity;
    for (let i = 0; i < n; i++) {
      // o chão mais baixo do corte (meio e as duas beiras): a água nunca fica acima do barranco
      const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, px = -(b[1] - a[1]) / l * (LARG_RIO / 2 + 1.5), pz = (b[0] - a[0]) / l * (LARG_RIO / 2 + 1.5);
      run = Math.min(run, Math.min(alturaMundo(G, C[i][0], C[i][1]), alturaMundo(G, C[i][0] + px, C[i][1] + pz), alturaMundo(G, C[i][0] - px, C[i][1] - pz)) - 0.5);
      if (i < ic) nivel[i] = Math.max(MUNDO.mar, run);
      else { const t = (S[i] - S[ic]) / (total - S[ic]); nivel[i] = Math.max(MUNDO.mar, Math.min(run, (nivel[ic - 1] - R.altura) * (1 - t) + MUNDO.mar * t)); run = Math.min(run, nivel[i] + 0.5); }
    }
    // pontes: onde o rio cruza uma estrada, na altura da estrada antes de abrir o leito
    for (const E of ESTRADAS_MUNDO) {
      if (!E.curva) continue; // trilha da Geada ainda sem curva (abre por último; nunca cruza rio)
      let melhor = null;
      for (const q of E.curva) for (let i = 0; i < n; i++) { const ex = q[0] - C[i][0]; if (ex > 3.1 || ex < -3.1) continue; const d = Math.hypot(ex, q[1] - C[i][1]); if (d < 3 && (!melhor || d < melhor.d)) melhor = { d, q, i }; }
      if (!melhor) continue;
      // trilha que cruza o rio rente à ponte da estrada usa a mesma ponte
      if (PONTES_MUNDO.some((p) => p.rio === R.id && Math.hypot(p.x - melhor.q[0], p.z - melhor.q[1]) < 25)) continue;
      const k = E.curva.indexOf(melhor.q), a = E.curva[Math.max(0, k - 3)], b = E.curva[Math.min(E.curva.length - 1, k + 3)];
      const ry = Math.atan2(b[0] - a[0], b[1] - a[1]);
      // o rio cruza torto: a ponte vai de um barranco ao outro medidos ao longo da estrada
      const ra = C[Math.max(0, melhor.i - 2)], rb = C[Math.min(n - 1, melhor.i + 2)], rr = Math.atan2(rb[0] - ra[0], rb[1] - ra[1]);
      const vao = Math.min(48, (LARG_RIO + 2 * BARRANCO) / Math.max(0.35, Math.abs(Math.sin(ry - rr))) + 9);
      // a ponte acompanha a rampa da estrada: a altura de cada ponta é a da estrada ali
      const yEm = (u) => { const px = melhor.q[0] + Math.sin(ry) * u, pz = melhor.q[1] + Math.cos(ry) * u; let m = null; for (const q of E.curva) { const d = Math.hypot(q[0] - px, q[1] - pz); if (!m || d < m[0]) m = [d, q[2]]; } return m[1]; };
      // a água passa por baixo da ponte com folga: o rio desce até 1,2 m abaixo do tablado (rio acima, uma corredeira
      // de 15% até lá; rio abaixo, nunca mais alto que isso)
      const yp = Math.min(yEm(-vao / 2), yEm(vao / 2), melhor.q[2]) + 0.1 - 1.2;
      for (let i = 0; i < n; i++) nivel[i] = Math.max(MUNDO.mar, Math.min(nivel[i], yp + Math.max(0, S[melhor.i] - S[i]) * 0.15));
      PONTES_MUNDO.push({ id: `ponte_${R.id}_${E.id}`, nome: `Ponte do ${R.nome}`, rio: R.id, x: melhor.q[0], z: melhor.q[1], ry: +ry.toFixed(4), w: 5, d: +vao.toFixed(2), y1: +(melhor.q[2] + 0.1).toFixed(2), ya: +(yEm(-vao / 2) + 0.1).toFixed(2), yb: +(yEm(vao / 2) + 0.1).toFixed(2), nivel: +nivel[melhor.i].toFixed(2) });
    }
    // leito: cada quadrado perto do rio desce até o fundo do ponto mais perto, com o barranco liso em volta
    // mapa novo (2026-12-23): rio que corta um planalto abre um vale (barranco largo, até VALE_RIO m), não um corte de paredão
    const RR = LARG_RIO / 2 + VALE_RIO, melhor = new Map();
    C.forEach(([x, z], c) => {
      for (let j = Math.max(0, Math.floor((z - RR - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((z + RR - G.z0) / passo)); j++)
        for (let i = Math.max(0, Math.floor((x - RR - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((x + RR - G.x0) / passo)); i++) {
          const k = j * nx + i, d = Math.hypot(G.x0 + i * passo - x, G.z0 + j * passo - z);
          if (d <= RR && (!melhor.has(k) || melhor.get(k)[0] > d)) melhor.set(k, [d, nivel[c] - FUNDO_RIO]);
        }
    });
    for (const [k, [d, fundo]] of melhor) {
      if (dist[k] === 0 || h[k] < MUNDO.mar) continue;
      let bw = Math.min(VALE_RIO, Math.max(BARRANCO, (h[k] - fundo) * 1.4));
      if (bw > BARRANCO && pertoDeEstrada(G, k, 2)) bw = BARRANCO; // a estrada passa por cima (aterro até a ponte)
      if (d > LARG_RIO / 2 + bw) continue;
      const t = Math.min(1, Math.max(0, (d - LARG_RIO / 2) / bw)), w = 1 - t * t * (3 - 2 * t);
      h[k] = Math.min(h[k], fundo + (h[k] - fundo) * (1 - w));
      G.rio[k] = Math.max(G.rio[k], Math.round(9 * w));
    }
    R.curva = C.map((p, i) => [+p[0].toFixed(2), +p[1].toFixed(2), +nivel[i].toFixed(2)]);
    R.cachoeira = ic >= n - 1 || nivel[ic - 1] - nivel[ic] < 1 ? null : { i: ic, x: +C[ic][0].toFixed(2), z: +C[ic][1].toFixed(2), topo: +nivel[ic - 1].toFixed(2), pe: +nivel[ic].toFixed(2), ry: +Math.atan2(C[ic + 1][0] - C[ic - 1][0], C[ic + 1][1] - C[ic - 1][1]).toFixed(4) };
  }
}

// ---------- Parte 8: cavernas nas montanhas (André 2026-11-09: "cadê as cavernas?") ----------
// Cada caverna entra numa montanha grande (MONTANHAS) pelo pé dela: um túnel com duas salas (shared/caverna.js faz
// o chão e o teto; o resto do mundo é a montanha, então a parede sai de graça). Na frente da boca fica um lugar plano
// (tipo "caverna") com trilha da rede, igual aos campos. A boca é escolhida sozinha: o lado da montanha que sobe forte
// logo atrás dela, com rocha bastante por cima do túnel inteiro e perto do campo "perto". Depois das estradas e dos
// rios, cobrirCavernas levanta a rocha por cima do túnel (a boca vira um paredão, sem cano de túnel para fora).
export const CAVERNAS_MUNDO = [
  // Mapa novo (André 2026-12-23: "as dungeons, distribui do jeito que você achar melhor"): cada gruta (e a dungeon dela)
  // na montanha da região do seu nível
  { id: 'cav_serra_norte', nome: 'Gruta da Serra do Norte', montanha: 'serra_norte', terra: 'vael', perto: 'c_v7', nivel: 46 },
  { id: 'cav_juncos', nome: 'Gruta dos Juncos', montanha: 'pico_juncos', terra: 'vael', perto: 'c_v9', nivel: 50 },
  { id: 'cav_ilha', nome: 'Gruta da Ilha', montanha: 'pico_ilha', terra: 'ilha', perto: 'c_i2', nivel: 62 },
  { id: 'cav_aurora', nome: 'Gruta da Serra de Aurora', montanha: 'serra_aurora', terra: 'aurora', perto: 'c_a4', nivel: 80 },
  { id: 'cav_nevoa', nome: 'Gruta da Névoa', montanha: 'pico_aurora_oeste', terra: 'aurora', perto: 'c_a9', nivel: 100 },
];
export const CAVERNA_MUNDO_FORMA = { comprimento: 58, frente: 7, desce: 2, cobre: 4,
  salas: [{ id: 'sala1', s: 22, r: 5, l: 6, teto: 6.6 }, { id: 'sala2', s: 46, r: 6, l: 7, teto: 8 }],
  corredor: { l: 2.4, teto: 4.4 }, boca: { l: 3, teto: 5 }, porta: 0, passo: 1, folga: 0.35 };
const CAVERNAS_FEITAS = { ok: false };
function cavernasNasMontanhas(G, dist) {
  if (CAVERNAS_FEITAS.ok) return;
  CAVERNAS_FEITAS.ok = true;
  const F = CAVERNA_MUNDO_FORMA, h = (x, z) => alturaMundo(G, x, z);
  const leitos = RIOS_MUNDO.map((R) => meandro(curva(R.pontos)));
  const rotas = ESTRADAS_MUNDO.map((E) => curva(E.pontos));
  const hoje = (x, z) => { const i = Math.round((x - G.x0) / G.passo), j = Math.round((z - G.z0) / G.passo); return !(dist[j * G.nx + i] > 50); };
  for (const D of CAVERNAS_MUNDO) {
    const m = MONTANHAS.find((o) => o.id === D.montanha), alvo = LUGARES_MUNDO.find((l) => l.id === D.perto);
    let melhor = null;
    for (let a = 0; a < 72; a++) {
      const ang = (a / 72) * Math.PI * 2, ux = Math.cos(ang), uz = Math.sin(ang);
      for (let d = m.r * 1.1; d > m.r * 0.3; d -= 2) {
        const px = m.x + ux * d, pz = m.z + uz * d, qx = px + ux * (F.frente + 4), qz = pz + uz * (F.frente + 4);
        if (h(px, pz) - h(qx, qz) < 6) continue; // a encosta logo atrás da boca precisa subir forte
        // a frente: terra firme, longe do mar, do mapa de hoje, dos rios, das estradas e dos outros lugares
        const yq = h(qx, qz);
        if (!terraEm(G, qx, qz) || yq < 1.5 || hoje(qx, qz)) break;
        let mar = false; for (let b = 0; b < 6.28; b += 0.2) for (let d2 = 4; d2 < F.frente + 13; d2 += 2) if (h(qx + Math.cos(b) * d2, qz + Math.sin(b) * d2) < 0) mar = true;
        if (mar) break;
        if (leitos.some((C) => C.some(([x, z]) => Math.hypot(x - qx, z - qz) < 30))) break;
        if (rotas.some((C) => C.some(([x, z]) => Math.hypot(x - qx, z - qz) < F.frente + 12))) break;
        if (LUGARES_MUNDO.some((l) => Math.hypot(l.x - qx, l.z - qz) < l.r + F.frente + 27)) break;
        let plano = 0; for (let b = 0; b < 6.28; b += 0.8) plano = Math.max(plano, Math.abs(h(qx + Math.cos(b) * F.frente, qz + Math.sin(b) * F.frente) - yq));
        // rocha por cima do túnel (e nada de rio cortando por cima)
        let falta = 0;
        for (let s = 6; s <= F.comprimento; s += 4) {
          const tx = px - ux * s, tz = pz - uz * s, cobre = h(tx, tz) - (yq - F.desce) - 13;
          if (cobre < 0) falta -= cobre;
          if (leitos.some((C) => C.some(([x, z]) => Math.hypot(x - tx, z - tz) < 14))) falta += 100;
        }
        // a boca olha para o campo (a trilha chega pela frente, nunca por cima do túnel)
        const ax = alvo.x - qx, az = alvo.z - qz, frenteAlvo = (ax * ux + az * uz) / (Math.hypot(ax, az) || 1);
        const nota = falta * 4 + plano * 3 + Math.hypot(qx - alvo.x, qz - alvo.z) * 0.15 + Math.max(0, 0.3 - frenteAlvo) * 200;
        if (!melhor || nota < melhor.nota) melhor = { nota, px, pz, qx, qz, ux, uz };
        break;
      }
    }
    if (!melhor) continue;
    const { px, pz, qx, qz, ux, uz } = melhor;
    // a linha do túnel: da boca para dentro da montanha, com uma curva leve para um lado (nada de régua)
    const sg = D.id.length % 2 ? 1 : -1, linha = [];
    for (let k = 0; k <= 6; k++) {
      const s = (k / 6) * F.comprimento, lado = Math.sin((s / F.comprimento) * Math.PI) * 6 * sg;
      linha.push([+(px - ux * s - uz * lado).toFixed(2), +(pz - uz * s + ux * lado).toFixed(2)]);
    }
    D.linha = linha; D.boca = [+px.toFixed(2), +pz.toFixed(2)]; D.dir = [+(-ux).toFixed(4), +(-uz).toFixed(4)];
    LUGARES_MUNDO.push({ id: D.id, tipo: 'caverna', terra: D.terra, nome: D.nome, nivel: D.nivel, x: +qx.toFixed(1), z: +qz.toFixed(1), r: F.frente });
  }
}
// definição do túnel de cada caverna para shared/caverna.js (montarCaverna): y0 = o chão plano da frente
export function defsDasCavernas() {
  const F = CAVERNA_MUNDO_FORMA;
  return CAVERNAS_MUNDO.filter((D) => D.linha).map((D) => ({ id: D.id, nome: D.nome, linha: D.linha, salas: F.salas, corredor: F.corredor,
    boca: F.boca, porta: F.porta, chao: { desce: F.desce }, passo: F.passo, folga: F.folga, y0: LUGARES_MUNDO.find((l) => l.id === D.id).y }));
}
function cobrirCavernas(G, dist) {
  const F = CAVERNA_MUNDO_FORMA, { nx, nz, h, passo } = G;
  for (const D of CAVERNAS_MUNDO) {
    if (!D.linha) continue;
    const L = LUGARES_MUNDO.find((l) => l.id === D.id), C = curva(D.linha), S = [0];
    for (let i = 1; i < C.length; i++) S.push(S[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
    const total = S[S.length - 1], LARG = 9 + 14;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of C) { x0 = Math.min(x0, x - LARG); x1 = Math.max(x1, x + LARG); z0 = Math.min(z0, z - LARG); z1 = Math.max(z1, z + LARG); }
    for (let j = Math.max(0, Math.floor((z0 - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((z1 - G.z0) / passo)); j++)
      for (let i = Math.max(0, Math.floor((x0 - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((x1 - G.x0) / passo)); i++) {
        const k = j * nx + i, x = G.x0 + i * passo, z = G.z0 + j * passo;
        if (dist[k] === 0 || G.estrada[k]) continue;
        // ponto mais perto da linha: s pelo túnel e d de lado (passando do fim, d conta até a ponta: fundo arredondado)
        let md = Infinity, ms = 0;
        for (let q = 0; q < C.length - 1; q++) {
          const ax = C[q][0], az = C[q][1], vx = C[q + 1][0] - ax, vz = C[q + 1][1] - az, l2 = vx * vx + vz * vz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2)), d = Math.hypot(x - ax - vx * t, z - az - vz * t);
          if (d < md) { md = d; ms = S[q] + (S[q + 1] - S[q]) * t; }
        }
        // s antes da boca: conta para trás (a frente da boca fica no chão plano)
        const bx = x - C[0][0], bz = z - C[0][1], frente = bx * (C[1][0] - C[0][0]) + bz * (C[1][1] - C[0][1]);
        // na frente da boca e nos primeiros metros dela: o chão desce até o plano da frente (entra-se andando, sem
        // degrau; a cara de rocha em volta da boca é o paredão que o app desenha)
        if (frente < 0 || ms < 3.5) {
          // (dos lados da boca, para dentro da linha dela, a encosta fica como está: a boca entra na montanha)
          const db = Math.hypot(bx, bz), t2 = Math.min(1, Math.max(0, frente < 0 ? (db - 6) / 6 : (md - 5) / 3)), w2 = 1 - t2 * t2 * (3 - 2 * t2);
          if (w2 > 0 && h[k] > L.y) h[k] += (L.y - h[k]) * w2;
          continue;
        }
        let larg = F.corredor.l, teto = F.corredor.teto;
        for (const Sa of F.salas) { const k2 = Math.abs(ms - Sa.s) < Sa.r + 5 ? 1 : 0; larg = Math.max(larg, k2 ? Sa.l : larg); teto = Math.max(teto, k2 ? Sa.teto : teto); }
        const chao = L.y - F.desce * Math.min(1, Math.max(0, (ms - 3) / (total - 3)));
        const alvo = chao + teto + F.cobre + Math.min(ms, 20) * 0.25;
        const lw = larg + F.folga + 2, t = Math.min(1, Math.max(0, (md - lw) / 14)), w = (1 - t * t * (3 - 2 * t)) * Math.min(1, Math.max(0, (ms - 3.5) / 2));
        if (w > 0 && h[k] < alvo) h[k] += (alvo - h[k]) * w;
      }
  }
}

// Morro suave em volta da boca de cada caverna (André 2026-11-17, Cap. 10 "A gruta que canta": "a entrada da caverna é
// muito alta, quando você entra quase que por debaixo da terra e depois aparece por cima... pode fazer uma montanha,
// mas suavizando, para eu conseguir subir"). Antes, dos lados e logo atrás da boca o chão ficava baixo (1 a 3 m acima
// da frente) enquanto o paredão da boca (godot-prototipo/caverna.gd _paredao) tem uns 8 a 10 m: quem andava ali subia
// por dentro da pedra e depois saía em cima dela. Agora o chão em volta do túnel vira um morro: em cima do túnel fica a
// rocha dele (teto + ~2 m), e dali desce em rampa reta de MORRO_BOCA.rampa m por m para os lados e para a frente, até
// encontrar o chão de antes (só sobe, nunca rebaixa). A frente da boca (o lugar plano) não muda; dentro da largura do
// paredão o morro só começa uns metros atrás da cara dele (a rocha do paredão cobre a frente). Feito depois de
// hAntesArenas: as árvores do mundo sorteiam igual (shared/dados.js só ajusta a altura das que ficam no morro).
export const MORRO_BOCA = { rampa: 0.5, cobre: 2.2, paredao: 3.8, atras: 4, largo: [8, 16], alcance: 36 };
function morroNasBocas(G, dist) {
  const F = CAVERNA_MUNDO_FORMA, M = MORRO_BOCA, { nx, nz, h, passo } = G, subiu = new Map();
  const suave = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (const D of CAVERNAS_MUNDO) {
    if (!D.linha) continue;
    const L = LUGARES_MUNDO.find((l) => l.id === D.id), C = curva(D.linha), S = [0];
    for (let i = 1; i < C.length; i++) S.push(S[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
    const total = S[S.length - 1];
    const u0 = Math.hypot(C[1][0] - C[0][0], C[1][1] - C[0][1]) || 1, fx = (C[1][0] - C[0][0]) / u0, fz = (C[1][1] - C[0][1]) / u0;
    const Wf = F.boca.l + F.folga + M.paredao; // meia largura do paredão da boca (caverna.gd: W + 3.8)
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of C) { x0 = Math.min(x0, x - M.alcance); x1 = Math.max(x1, x + M.alcance); z0 = Math.min(z0, z - M.alcance); z1 = Math.max(z1, z + M.alcance); }
    for (let j = Math.max(0, Math.floor((z0 - G.z0) / passo)); j <= Math.min(nz - 1, Math.ceil((z1 - G.z0) / passo)); j++)
      for (let i = Math.max(0, Math.floor((x0 - G.x0) / passo)); i <= Math.min(nx - 1, Math.ceil((x1 - G.x0) / passo)); i++) {
        const k = j * nx + i, x = G.x0 + i * passo, z = G.z0 + j * passo;
        if (dist[k] === 0 || G.estrada[k] || (G.rio && G.rio[k] > 0) || !G.terra[k]) continue;
        const f = (x - C[0][0]) * fx + (z - C[0][1]) * fz; // metros para dentro da linha da boca
        if (f < 0) continue; // a frente da boca fica como está (o lugar plano)
        let md = Infinity, ms = 0;
        for (let q = 0; q < C.length - 1; q++) {
          const ax = C[q][0], az = C[q][1], vx = C[q + 1][0] - ax, vz = C[q + 1][1] - az, l2 = vx * vx + vz * vz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2)), d = Math.hypot(x - ax - vx * t, z - az - vz * t);
          if (d < md) { md = d; ms = S[q] + (S[q + 1] - S[q]) * t; }
        }
        // largura e teto do túnel ali (como shared/caverna.js amostrar), e o chão dele
        let larg = F.corredor.l, teto = F.corredor.teto;
        const b = 1 - suave(0, 3, ms);
        larg += (F.boca.l - larg) * b; teto += (F.boca.teto - teto) * b;
        for (const Sa of F.salas) { const k2 = 1 - suave(Sa.r, Sa.r + 5, Math.abs(ms - Sa.s)); larg = Math.max(larg, F.corredor.l + (Sa.l - F.corredor.l) * k2); teto = Math.max(teto, F.corredor.teto + (Sa.teto - F.corredor.teto) * k2); }
        const chao = L.y - F.desce * suave(3, total, ms);
        const topo = chao + teto + M.cobre + F.folga, lw = larg + F.folga + 1.5;
        const morro = topo - M.rampa * Math.max(0, md - lw);
        // de frente: rampa a partir da linha da boca; atrás da cara do paredão (dentro da largura dele) a rocha sobe logo
        // (no meio, na frente do vão do arco, a rocha só sobe uns metros para dentro: a grade é de 4 m e o chão da frente
        // da boca não pode subir junto, senão tapa a entrada)
        const lado = suave(F.boca.l + F.folga - 1, F.boca.l + F.folga + 0.5, md);
        const sobe = M.rampa * f + Math.max(0, Wf + 1 - md) * 4 * (lado * suave(1.5, M.atras, f) + (1 - lado) * suave(3, M.atras + 1.5, f));
        const frente = L.y + sobe * (lado + (1 - lado) * suave(2, M.atras + 1, f));
        // o morro só vai até uns 20 m do túnel (perto do mar ou de um vale ele não vira um aterro largo): o quanto ele
        // levanta some aos poucos de lw + 8 a lw + 16 m
        const alvo = Math.min(morro, frente);
        if (alvo > h[k]) {
          if (!subiu.has(k)) subiu.set(k, { antes: h[k], livre: md > Wf + 1.5 });
          h[k] += (alvo - h[k]) * (1 - suave(lw + M.largo[0], lw + M.largo[1], md));
        }
      }
  }
  // a beira do morro nunca fica mais íngreme que a rampa (perto do mar ou de um vale, onde o chão de antes já desce):
  // cada ponto levantado (menos a rocha logo em volta da boca) fica no máximo rampa x distância acima do vizinho mais
  // baixo, e nunca abaixo do chão de antes
  const viz = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  for (let volta = 0; volta < 16; volta++) {
    let mexeu = false;
    for (const [k, q] of subiu) {
      if (!q.livre) continue;
      const i = k % nx, j = (k - i) / nx;
      let lim = Infinity;
      for (const [di, dj, d] of viz) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < nx && jj < nz) lim = Math.min(lim, h[jj * nx + ii] + M.rampa * 1.2 * d * passo); }
      const v = Math.max(q.antes, lim);
      if (h[k] > v + 1e-4) { h[k] = v; mexeu = true; }
    }
    if (!mexeu) break;
  }
}

// altura da grade em (x, z), bilinear; fora da grade é mar fundo
export function alturaMundo(G, x, z) {
  const fx = (x - G.x0) / G.passo, fz = (z - G.z0) / G.passo;
  if (fx < 0 || fz < 0 || fx >= G.nx - 1 || fz >= G.nz - 1) return MUNDO.fundoMar;
  const ix = Math.floor(fx), iz = Math.floor(fz), ax = fx - ix, az = fz - iz, k = iz * G.nx + ix, h = G.h;
  return (h[k] * (1 - ax) + h[k + 1] * ax) * (1 - az) + (h[k + G.nx] * (1 - ax) + h[k + G.nx + 1] * ax) * az;
}
// qual terra (TERRAS) fica em (x, z), ou null no mar
// (x, z) dentro da grade do mundo (fora dela o mar não acaba)
export function dentroDaGrade(G, x, z) {
  const i = Math.round((x - G.x0) / G.passo), j = Math.round((z - G.z0) / G.passo);
  return i >= 0 && j >= 0 && i < G.nx && j < G.nz;
}
export function terraEm(G, x, z) {
  const i = Math.round((x - G.x0) / G.passo), j = Math.round((z - G.z0) / G.passo);
  if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) return null;
  const t = G.terra[j * G.nx + i]; return t ? TERRAS[t - 1] : null;
}
