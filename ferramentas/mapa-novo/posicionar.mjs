// Sorteia (fixo, sem acaso) os lugares do mundo novo dentro das faixas de nível aprovadas (mapa-4x/proposta-v5.png,
// André 2026-12-23) e imprime as coordenadas. Os contornos estão em pixels da proposta (3x o desenho aparado).
// Uso: node ferramentas/mapa-novo/posicionar.mjs
import { classeEm, CLASSE, terraNoPonto, campoDaTerra, campoDaClasse, amostrar } from '../../shared/terra-nova.js';
const P = 12.1537, W = (px, py) => [(px - 32) * P, (py - 114) * P];
const dentroPoli = (pol, x, y) => { let c = false; for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [xi, yi] = pol[i], [xj, yj] = pol[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
export const ZONAS_PROPOSTA = {
  inicio_c: [[25, 285], [215, 280], [205, 380], [25, 380]],
  inicio_j: [[25, 445], [205, 445], [240, 615], [120, 630], [25, 530]],
  meio: [[215, 280], [290, 280], [330, 330], [325, 480], [305, 615], [240, 615], [205, 445], [205, 380]],
  pvp: [[290, 280], [695, 275], [695, 360], [500, 365], [330, 400], [320, 330]],
  aurora_n: [[330, 480], [730, 475], [900, 610], [800, 745], [360, 745], [310, 600]],
  aurora_s: [[360, 745], [800, 745], [900, 615], [1140, 645], [1120, 900], [300, 900]],
  ilha: [[400, 360], [700, 360], [700, 450], [400, 450]],
  leste_n: [[935, 255], [1356, 240], [1356, 420], [935, 420]],
  leste_s: [[935, 420], [1356, 420], [1356, 645], [975, 645]],
};
export const ocupados = [];
export function sortear(zona, n, { costa = 35, sep = 120, r = 14, terra = null, longe = null, serra = false } = {}) {
  const pol = ZONAS_PROPOSTA[zona].map(([a, b]) => [a / 3, b / 3]);
  const MO = campoDaClasse(CLASSE.montanha), GE = campoDaClasse(CLASSE.gelo);
  const cand = [];
  for (let py = 0; py < 301; py += 0.5) for (let px = 0; px < 452; px += 0.5) {
    if (!dentroPoli(pol, px, py)) continue;
    const [x, z] = W(px, py), k = classeEm(x, z), t = terraNoPonto(x, z);
    if (!t || t === 'ilhotas' || (terra && t !== terra)) continue;
    if (serra) { if (amostrar(MO, x, z) < r * 0.5 || amostrar(campoDaTerra(t), x, z) < costa + r) continue; } else {
    if (k !== CLASSE.grama && k !== CLASSE.mata && k !== CLASSE.deserto) continue;
    if (amostrar(campoDaTerra(t), x, z) < costa + r || amostrar(MO, x, z) > -(r + 8) || amostrar(GE, x, z) > -(r + 25)) continue; }
    if (ocupados.some(([ox, oz, or]) => Math.hypot(ox - x, oz - z) < or + r + 20)) continue;
    cand.push([x, z]);
  }
  const out = [];
  // o primeiro é o mais perto de "longe" (ou o canto), os outros o mais longe possível dos já escolhidos
  while (out.length < n && cand.length) {
    let best = null, bd = -Infinity;
    for (const c of cand) {
      const d = out.length ? Math.min(...out.map((o) => Math.hypot(o[0] - c[0], o[1] - c[1]))) : -Math.hypot(c[0] - (longe?.[0] ?? 0), c[1] - (longe?.[1] ?? 0));
      if (d > bd) { bd = d; best = c; }
    }
    if (out.length && bd < sep) break;
    out.push([...best]);
  }
  // espalha por igual (k-médias sobre os candidatos, começando dos escolhidos) e encaixa no candidato mais perto
  for (let it = 0; it < 25 && out.length > 1; it++) {
    const soma = out.map(() => [0, 0, 0]);
    for (const c of cand) { let m = 0, md = Infinity; out.forEach((o, i) => { const d = (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2; if (d < md) { md = d; m = i; } }); soma[m][0] += c[0]; soma[m][1] += c[1]; soma[m][2]++; }
    out.forEach((o, i) => { if (soma[i][2]) { o[0] = soma[i][0] / soma[i][2]; o[1] = soma[i][1] / soma[i][2]; } });
  }
  for (const o of out) { let b = o, bd = Infinity; for (const c of cand) { const d = (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2; if (d < bd) { bd = d; b = c; } } o[0] = b[0]; o[1] = b[1]; }
  for (const [x, z] of out) ocupados.push([x, z, r]);
  return out.map(([x, z]) => [Math.round(x), Math.round(z)]);
}
if (import.meta.url === `file://${process.argv[1]}`) {
  // o que já está no lugar: mapa de hoje (Clareira), Juncal e os campos da Geada, portos, vila de Aurora
  ocupados.push([0, 50, 330], [73, 559, 120], [190, 600, 190], [1738, 70, 60], [1892, 520, 120]);
  const res = {
    vael: sortear('pvp', 9, { sep: 150 }),
    ilha: sortear('ilha', 4, { costa: 12, sep: 110, r: 11, terra: 'ilha' }),
    aurora_n: sortear('aurora_n', 5, { sep: 230, longe: [1892, 425] }),
    aurora_s: sortear('aurora_s', 4, { sep: 300, longe: [1892, 1600] }),
    leste_s: sortear('leste_s', 3, { sep: 180, terra: 'leste', longe: [3424, 750] }),
    leste_n: sortear('leste_n', 3, { sep: 180, terra: 'leste', longe: [3804, 400] }),
  };
  // ilha: a mina e a arena do boss nas pontas livres
  res.ilha_mina = sortear('ilha', 1, { costa: 8, r: 9, terra: 'ilha', longe: [1690, 260] });
  res.ilha_arena = sortear('ilha', 1, { costa: 8, r: 14, terra: 'ilha', longe: [2240, 275] });
  // montanhas (as das grutas primeiro), arenas dos bosses de mundo, minas de Aurora, postos (mercadores de pack)
  res.serra_pvp = sortear('pvp', 2, { sep: 600, r: 70, costa: 20, longe: [1100, -300] });
  res.serra_meio = sortear('meio', 2, { sep: 200, r: 55, costa: 20, longe: [560, 150] });
  res.morro_pvp = sortear('pvp', 1, { r: 55, costa: 20, longe: [2400, 40] });
  res.serra_aurora_n = sortear('aurora_n', 2, { sep: 500, r: 70, costa: 20, longe: [1200, 1200] });
  res.serra_aurora_s = sortear('aurora_s', 3, { sep: 500, r: 70, costa: 20, longe: [2000, 2000] });
  res.serra_leste = sortear('leste_n', 2, { sep: 300, r: 60, costa: 20, terra: 'leste', longe: [4200, -200] });
  res.arena_meio = sortear('meio', 1, { r: 18, costa: 25, longe: [700, 300] });
  res.arena_pvp = sortear('pvp', 3, { sep: 350, r: 18, costa: 25 });
  res.arena_aurora_n = sortear('aurora_n', 2, { sep: 400, r: 18, costa: 25 });
  res.arena_aurora_s = sortear('aurora_s', 1, { r: 19, costa: 25, longe: [2400, 2100] });
  res.mina_aurora = sortear('aurora_n', 2, { sep: 400, r: 12, costa: 25, longe: [1700, 1000] });
  res.posto = [...sortear('pvp', 1, { r: 9, costa: 25, longe: [2300, -100] }), ...sortear('aurora_s', 1, { r: 9, costa: 25, longe: [3000, 1800] }),
    ...sortear('leste_s', 1, { r: 9, costa: 25, terra: 'leste', longe: [3900, 650] }), ...sortear('aurora_n', 1, { r: 9, costa: 25, longe: [1300, 900] })];
  console.log(JSON.stringify(res));
}
