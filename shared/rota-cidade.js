// Caminho que lê os prédios da cidade (André 2026-12-25: "provavelmente não tá bom o autopath dentro da vila... como é muita
// parede em volta"). A estrada do servidor (rota.js) não sabe dos prédios do clã: quem corria atrás de um bicho saindo de dentro
// da Casa do Governador era mandado de volta para dentro dela. É a mesma ideia do app (godot-prototipo/rota_cidade.gd): a cidade
// vira uma grade de CEL m lida dos sólidos que estão no chão AGORA (nada de planta guardada), e só o pedaço do caminho que
// passa por dentro dela é refeito. A grade fica guardada enquanto o desenho da base for o mesmo; prédio posto, tirado ou movido
// faz um desenho novo (refazerBases) e ela é lida de novo, só quando alguém precisa.
import { raioUsado, raioCidade } from './cidade.js';
import { SUBIDA } from './dados.js';
import { relevo } from './relevo.js';
import { terraId } from './rota.js';

export const ROTA_CIDADE = { cel: 0.5, borda: 8, folga: 0.25, folgaCarrinho: 0.95, beira: 0.65, pesoBeira: 4, ladrilho: 4, ladeira: 1.2, perto: 3, chega: 0.6 };
// folga: a porta mais estreita tem 1 m; beira: colado na parede dá para passar, mas prefere o meio da rua; ladrilho: a água e a
// ladeira são olhadas de 4 em 4 quadrados, só onde a busca chega; perto: m até onde procura chão livre se a ponta caiu num prédio
const R = ROTA_CIDADE, guardadas = new WeakMap();

function lerCidade(sim, B, D, folga) {
  let G = guardadas.get(D); if (!G) guardadas.set(D, G = {});
  if (G[folga]) return G[folga];
  const raio = Math.max(raioCidade(B), raioUsado(B)) + R.borda, n = Math.ceil(2 * raio / R.cel / R.ladrilho) * R.ladrilho;
  const x0 = B.x - n * R.cel / 2, z0 = B.z - n * R.cel / 2, q = new Uint8Array(n * n); // 0 livre, 1 beira, 2 parede
  const tapa = (x, z, meio, fundo, cos, sen) => { // caixa girada, como o terreno bate nela (terreno.js alturaNa)
    const m = R.beira + folga, ax = Math.abs(cos) * (meio + m) + Math.abs(sen) * (fundo + m), az = Math.abs(sen) * (meio + m) + Math.abs(cos) * (fundo + m);
    const i0 = Math.max(0, Math.floor((x - ax - x0) / R.cel)), i1 = Math.min(n - 1, Math.floor((x + ax - x0) / R.cel)), k0 = Math.max(0, Math.floor((z - az - z0) / R.cel)), k1 = Math.min(n - 1, Math.floor((z + az - z0) / R.cel));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const c = k * n + i; if (q[c] === 2) continue;
      const dx = x0 + (i + 0.5) * R.cel - x, dz = z0 + (k + 0.5) * R.cel - z, f = Math.max(Math.abs(dx * cos - dz * sen) - meio, Math.abs(dx * sen + dz * cos) - fundo);
      if (f < folga) q[c] = 2; else if (f < m) q[c] = 1;
    }
  };
  for (const s of D.sol) if (!s.piso && s.y1 > relevo(s.x, s.z) + SUBIDA.degrau) tapa(s.x, s.z, s.hw, s.hd, s.cos, s.sen);
  for (const o of sim.obstaculos) if (o.r && Math.hypot(o.x - B.x, o.z - B.z) < raio) tapa(o.x, o.z, o.r + 0.1, o.r + 0.1, 1, 0);
  const nt = n / R.ladrilho;
  return (G[folga] = { n, x0, z0, q, nt, ladr: new Uint8Array(nt * nt) });
}
function bloqueado(G, i, k) {
  if (i < 0 || k < 0 || i >= G.n || k >= G.n || G.q[k * G.n + i] === 2) return true;
  const a = (i / R.ladrilho) | 0, b = (k / R.ladrilho) | 0, t = b * G.nt + a;
  if (!G.ladr[t]) {
    const L = R.ladrilho * R.cel, x = G.x0 + (a + 0.5) * L, z = G.z0 + (b + 0.5) * L, h = relevo(x, z);
    G.ladr[t] = terraId(x, z) !== 0 && h > -0.8 && Math.abs(relevo(x + L, z) - h) < R.ladeira * L && Math.abs(relevo(x, z + L) - h) < R.ladeira * L ? 1 : 2;
  }
  return G.ladr[t] === 2;
}
const cel = (G, p) => [Math.floor((p.x - G.x0) / R.cel), Math.floor((p.z - G.z0) / R.cel)];
function livrePerto(G, p) {
  const [i, k] = cel(G, p); if (!bloqueado(G, i, k)) return [i, k];
  const m = Math.round(R.perto / R.cel); let r = null, md = Infinity;
  for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) { const d = a * a + b * b; if (d < md && d <= m * m && !bloqueado(G, i + a, k + b)) { md = d; r = [i + a, k + b]; } }
  return r;
}
// a reta de a até b passa só por chão livre? (rente: a beira também não vale)
function reta(G, a, b, rente = false) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / (R.cel / 2));
  for (let s = 0; s <= n; s++) { const t = n ? s / n : 0, [i, k] = cel(G, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); if (bloqueado(G, i, k) || (rente && G.q[k * G.n + i] === 1)) return false; }
  return true;
}
// o caminho mais curto na grade, de a até b (A*); null = não tem
function buscar(G, a, b) {
  const I = livrePerto(G, a), F = livrePerto(G, b); if (!I || !F) return null;
  const n = G.n, ini = I[1] * n + I[0], fim = F[1] * n + F[0], g = new Float32Array(n * n).fill(Infinity), pai = new Int32Array(n * n).fill(-1), visto = new Uint8Array(n * n), nota = [], fila = [];
  const resta = (i, k) => { const x = Math.abs(i - F[0]), z = Math.abs(k - F[1]); return x > z ? x + z * 0.4142 : z + x * 0.4142; };
  const por = (f, c) => { let i = fila.length; fila.push(c); nota.push(f); while (i > 0) { const p = (i - 1) >> 1; if (nota[p] <= f) break; nota[i] = nota[p]; fila[i] = fila[p]; i = p; } nota[i] = f; fila[i] = c; };
  const tirar = () => {
    const t = fila[0], f = nota.pop(), c = fila.pop(), l = fila.length; if (!l) return t;
    let i = 0; for (;;) { let m = 2 * i + 1; if (m >= l) break; if (m + 1 < l && nota[m + 1] < nota[m]) m++; if (nota[m] >= f) break; nota[i] = nota[m]; fila[i] = fila[m]; i = m; }
    nota[i] = f; fila[i] = c; return t;
  };
  g[ini] = 0; por(resta(I[0], I[1]), ini);
  while (fila.length) {
    const c = tirar(); if (visto[c]) continue; visto[c] = 1; if (c === fim) break;
    const ci = c % n, ck = (c / n) | 0;
    for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
      if (!di && !dk) continue; const i = ci + di, k = ck + dk, v = k * n + i;
      if (bloqueado(G, i, k) || visto[v]) continue;
      if (di && dk && (bloqueado(G, i, ck) || bloqueado(G, ci, k))) continue; // sem cortar a quina
      const ng = g[c] + (di && dk ? 1.4142 : 1) * (G.q[v] === 1 ? R.pesoBeira : 1); if (ng >= g[v]) continue;
      g[v] = ng; pai[v] = c; por(ng + resta(i, k), v);
    }
  }
  if (!visto[fim]) return null;
  const l = []; for (let c = fim; c >= 0; c = pai[c]) l.push({ x: G.x0 + (c % n + 0.5) * R.cel, z: G.z0 + (((c / n) | 0) + 0.5) * R.cel });
  l.reverse();
  // puxa o fio: anda reto de quina em quina, longe da parede quando dá
  const r = [l[0]]; let i = 0;
  while (i < l.length - 1) { let k = i + 1; for (let t = Math.min(l.length - 1, i + 40); t > i + 1; t--) if (reta(G, l[i], l[t], true)) { k = t; break; } r.push(l[k]); i = k; }
  return r;
}
// pontos: o caminho de rota.js; devolve o caminho com o trecho de dentro das cidades refeito (ou o mesmo, se nada atrapalha).
// Os pontos novos levam c: 1 (quem anda chega bem perto deles antes de virar: senão corta a quina e bate na parede)
export function desviarPredios(sim, de, pontos, carrinho = false) {
  for (const B of Object.values(sim.basesCla || {})) {
    const D = sim.basesDesenho?.[B.k]; if (!D?.sol?.length) continue;
    const raio = Math.max(raioCidade(B), raioUsado(B)) + R.borda - 1.5;
    // o primeiro e o último lugar do caminho dentro do círculo da cidade
    let a = de, ent = null, sai = null;
    for (let i = 0; i < pontos.length; i++) {
      const b = pontos[i], dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz, fx = a.x - B.x, fz = a.z - B.z;
      const m = fx * dx + fz * dz, c = fx * fx + fz * fz - raio * raio, disc = m * m - L * c;
      if (L > 1e-9 ? disc > 0 : c < 0) {
        const s = L > 1e-9 ? Math.sqrt(disc) : 0, t0 = L > 1e-9 ? Math.max(0, (-m - s) / L) : 0, t1 = L > 1e-9 ? Math.min(1, (-m + s) / L) : 1;
        if (t0 < t1) { const em = (t) => ({ x: a.x + dx * t, z: a.z + dz * t }); ent ||= { i, p: em(t0) }; sai = { i, p: em(t1), fim: t1 >= 1 }; }
      }
      a = b;
    }
    if (!ent) continue;
    const G = lerCidade(sim, B, D, carrinho ? R.folgaCarrinho : R.folga);
    let bate = false; a = ent.p;
    for (let i = ent.i; i <= sai.i && !bate; i++) { const b = i === sai.i ? sai.p : pontos[i]; bate = !reta(G, a, b); a = b; }
    if (!bate) continue;
    const meio = buscar(G, ent.p, sai.p); if (!meio) continue;
    const ult = sai.i === pontos.length - 1 && sai.fim; // o destino é dentro da cidade: o último ponto é ele mesmo
    pontos = [...pontos.slice(0, ent.i), ...meio.slice(1).map((p) => ({ ...p, c: 1 })), ...(ult ? [pontos[sai.i]] : pontos.slice(sai.fim ? sai.i + 1 : sai.i))];
  }
  return pontos;
}
