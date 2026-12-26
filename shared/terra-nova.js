// Mapa novo (André 2026-12-23): a forma das terras vem do desenho dele (shared/mapa-novo.js, quadrados de ~12 m).
// Aqui: decodificar a máscara, separar as terras (Vael, Ilha do Meio, Aurora, Ilha Leste, ilhotas) e medir, para cada
// terra, quantos metros um ponto está para dentro dela (positivo) ou fora (negativo, no mar) — a mesma conta que
// dentroDaTerra fazia com as costas onduladas de antes. Tudo calculado uma vez, igual no servidor e no app.
import { MAPA_NOVO } from './mapa-novo.js';
import { emDisco } from './mundo-cache.js';

export const CLASSE = { mar: 0, grama: 1, mata: 2, montanha: 3, gelo: 4, deserto: 5 };
const M = MAPA_NOVO, NX = M.nx, NZ = M.nz, P = M.passo;

function decodificar() {
  const c = new Uint8Array(NX * NZ);
  M.linhas.forEach((l, j) => {
    let i = 0;
    for (const [, n, t] of l.matchAll(/(\d+)([a-f])/g)) { c.fill(t.charCodeAt(0) - 97, j * NX + i, j * NX + i + +n); i += +n; }
  });
  return c;
}
export const CLASSES = decodificar();

// classe no ponto (x, z) do mundo; fora do desenho é mar
export function classeEm(x, z) {
  const i = Math.floor((x - M.x0) / P), j = Math.floor((z - M.z0) / P);
  if (i < 0 || j < 0 || i >= NX || j >= NZ) return CLASSE.mar;
  return CLASSES[j * NX + i];
}

// terras: cada pedaço de chão ligado (8 vizinhos). As grandes pelo ponto do desenho que cai nelas; o resto = ilhotas.
// Os pontos são (coluna, linha) no desenho aparado.
const SEMENTES = [['vael', 32, 114], ['ilha', 181, 137], ['aurora', 150, 225], ['leste', 380, 150]];
// Vael e Aurora são o MESMO chão no desenho (a ponta do oeste, onde ficam as vilas, liga as duas). A costa é a do
// pedaço inteiro; só o nome muda: do desenho (110, 147) para baixo e para a direita é Aurora.
const AURORA_DE = (i, j) => (i >= 110 && j >= 147) || (i >= 128 && j >= 135); // do 128 para a direita o mar já separa (a costa norte de Aurora fica abaixo da linha 135)
function separar() {
  const id = new Int16Array(NX * NZ).fill(-1), fila = new Int32Array(NX * NZ);
  let n = 0;
  for (let s = 0; s < NX * NZ; s++) {
    if (id[s] >= 0 || CLASSES[s] === CLASSE.mar) continue;
    let a = 0, b = 0; fila[b++] = s; id[s] = n;
    while (a < b) {
      const k = fila[a++], i = k % NX, j = (k / NX) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) continue;
        const q = jj * NX + ii; if (id[q] < 0 && CLASSES[q] !== CLASSE.mar) { id[q] = n; fila[b++] = q; }
      }
    }
    n++;
  }
  // pedaço -> terra (índice em SEMENTES; o que sobra é 'ilhotas')
  const deQual = new Int16Array(n).fill(SEMENTES.length);
  SEMENTES.forEach(([, i, j], t) => { const c = id[j * NX + i]; if (c >= 0 && deQual[c] === SEMENTES.length) deQual[c] = t; });
  const terra = new Int8Array(NX * NZ).fill(-1);
  for (let k = 0; k < NX * NZ; k++) if (id[k] >= 0) terra[k] = deQual[id[k]];
  const vael = SEMENTES.findIndex((s) => s[0] === 'vael'), aurora = SEMENTES.findIndex((s) => s[0] === 'aurora');
  for (let k = 0; k < NX * NZ; k++) if (terra[k] === vael && AURORA_DE(k % NX, (k / NX) | 0)) terra[k] = aurora;
  return { id, terra };
}
const { id: PEDACO, terra: TERRAS } = emDisco('terras', separar); // emDisco: só nos testes lê a conta pronta
export const NOMES_TERRA = [...SEMENTES.map((s) => s[0]), 'ilhotas'];
export const TERRA_DO_QUADRADO = TERRAS;

// distância com sinal (m) até a costa de cada terra, por chanfro (3-4) nas duas direções
function distancia(dentro) {
  const INF = 1e9, a = new Float32Array(NX * NZ), b = new Float32Array(NX * NZ);
  for (let k = 0; k < NX * NZ; k++) { a[k] = dentro(k) ? INF : 0; b[k] = dentro(k) ? 0 : INF; }
  const d2 = P * Math.SQRT2;
  for (const g of [a, b]) {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i; let v = g[k];
      if (i > 0) v = Math.min(v, g[k - 1] + P); if (j > 0) v = Math.min(v, g[k - NX] + P);
      if (i > 0 && j > 0) v = Math.min(v, g[k - NX - 1] + d2); if (i < NX - 1 && j > 0) v = Math.min(v, g[k - NX + 1] + d2);
      g[k] = v;
    }
    for (let j = NZ - 1; j >= 0; j--) for (let i = NX - 1; i >= 0; i--) {
      const k = j * NX + i; let v = g[k];
      if (i < NX - 1) v = Math.min(v, g[k + 1] + P); if (j < NZ - 1) v = Math.min(v, g[k + NX] + P);
      if (i < NX - 1 && j < NZ - 1) v = Math.min(v, g[k + NX + 1] + d2); if (i > 0 && j < NZ - 1) v = Math.min(v, g[k + NX - 1] + d2);
      g[k] = v;
    }
  }
  // meio quadrado: a costa passa entre o último quadrado de terra e o primeiro de mar
  const s = new Float32Array(NX * NZ);
  for (let k = 0; k < NX * NZ; k++) s[k] = a[k] > 0 ? a[k] - P / 2 : -(b[k] - P / 2);
  return s;
}
const CAMPOS = new Map();
export function campoDaTerra(nome) {
  if (!CAMPOS.has(nome)) {
    // o pedaço de chão inteiro em que a terra está (Vael e Aurora dividem a costa)
    const t = NOMES_TERRA.indexOf(nome), pedacos = new Set();
    for (let k = 0; k < NX * NZ; k++) if (TERRA_DO_QUADRADO[k] === t) pedacos.add(PEDACO[k]);
    CAMPOS.set(nome, distancia((k) => (t === NOMES_TERRA.length - 1 ? TERRA_DO_QUADRADO[k] === t : pedacos.has(PEDACO[k]))));
  }
  return CAMPOS.get(nome);
}
let CAMPO_CLASSE = new Map();
export function campoDaClasse(c) {
  if (!CAMPO_CLASSE.has(c)) CAMPO_CLASSE.set(c, distancia((k) => CLASSES[k] === c));
  return CAMPO_CLASSE.get(c);
}
// amostra bilinear de um campo (centro dos quadrados); fora do desenho, o valor da borda menos a distância
export function amostrar(campo, x, z) {
  const fx = (x - M.x0) / P - 0.5, fz = (z - M.z0) / P - 0.5;
  const cx = Math.min(NX - 1.001, Math.max(0, fx)), cz = Math.min(NZ - 1.001, Math.max(0, fz));
  const i = Math.floor(cx), j = Math.floor(cz), ax = cx - i, az = cz - j, k = j * NX + i;
  const v = (campo[k] * (1 - ax) + campo[k + 1] * ax) * (1 - az) + (campo[k + NX] * (1 - ax) + campo[k + NX + 1] * ax) * az;
  return v - Math.hypot(fx - cx, fz - cz) * P;
}
export const DESENHO = { x0: M.x0, z0: M.z0, w: NX * P, h: NZ * P };

// nome da terra no ponto (x, z) do mundo, ou null no mar
export function terraNoPonto(x, z) {
  const i = Math.floor((x - M.x0) / P), j = Math.floor((z - M.z0) / P);
  if (i < 0 || j < 0 || i >= NX || j >= NZ) return null;
  const t = TERRA_DO_QUADRADO[j * NX + i]; return t >= 0 ? NOMES_TERRA[t] : null;
}
