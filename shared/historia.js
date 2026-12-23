// Progressão até o Nv 100 (André 2026-11-10): zonas fechadas pela névoa (ZONAS) e o que abre por nível (HISTORIA e
// LIBERA_NIVEL). A história principal foi apagada (André 2026-12-22): só o nível abre. Os dados ficam em shared/dados.js;
// aqui só as contas, que o servidor (shared/simulacao.js) usa para decidir e o exportador manda para o app
// (habilidades.json, chave "historia").
import { NEVOA_ABERTA, MISSOES_LIGA, HISTORIA, ZONAS, LIBERA_NIVEL, RECURSOS_HISTORIA } from './dados.js';
import { LUGARES_MUNDO, TERRAS, dentroDaTerra } from './mundo.js';
import { REGIOES_POLIGONOS } from './regioes.js';

// as zonas como o servidor e o app usam: região (polígono), terra inteira ou o selo da caverna
export const ZONAS_GEO = ZONAS.map((Z) => {
  const T = Z.terra && TERRAS.find((t) => t.id === Z.terra);
  if (Z.terra && !T) throw new Error(`ZONAS ${Z.id}: terra ${Z.terra}?`);
  const pol = Z.poligono || (Z.regiao ? REGIOES_POLIGONOS[Z.id] : null);
  if (!Z.terra && !Z.selo && !(pol?.length >= 3)) throw new Error(`ZONAS ${Z.id}: sem polígono (rode ferramentas/regioes/gerar.mjs)`);
  return { id: Z.id, nome: Z.nome, poligono: pol || null, terra: Z.terra || null, mar: Z.mar || 0, selo: !!Z.selo };
});
// caixa e faixas de cada polígono (as regiões redondas têm centenas de pontos e o servidor pergunta a cada passo de cada
// herói e monstro): só olha as arestas da faixa de FAIXA m onde o ponto está. Mesma resposta do noPoligono.
const FAIXA = 8;
const CAIXA = new Map(ZONAS_GEO.filter((Z) => Z.poligono).map((Z) => {
  const P = Z.poligono, xs = P.map((q) => q[0]), zs = P.map((q) => q[1]), z0 = Math.min(...zs), faixas = [];
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = Math.floor((Math.min(P[i][1], P[j][1]) - z0) / FAIXA), b = Math.floor((Math.max(P[i][1], P[j][1]) - z0) / FAIXA);
    for (let k = a; k <= b; k++) (faixas[k] ||= []).push(P[i][0], P[i][1], P[j][0], P[j][1]);
  }
  return [Z, { x0: Math.min(...xs), x1: Math.max(...xs), z0, z1: Math.max(...zs), faixas }];
}));
function naFaixa(c, x, z) {
  const L = c.faixas[Math.floor((z - c.z0) / FAIXA)]; if (!L) return false;
  let d = false;
  for (let k = 0; k < L.length; k += 4) { const xi = L[k], zi = L[k + 1], xj = L[k + 2], zj = L[k + 3]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) d = !d; }
  return d;
}
const ZONA_POR_ID = Object.fromEntries(ZONAS_GEO.map((z) => [z.id, z]));

// ---------- o que abre por nível (André 2026-12-22: a história principal foi apagada; "é só nível que trava") ----------
// a linha da tabela HISTORIA (shared/dados.js) que abre cada zona ou recurso
export const QUEM_LIBERA = {};
HISTORIA.forEach((M, i) => { for (const k of M.libera) QUEM_LIBERA[k] = i; });

// p.hist = { v: 3, p }: quantas linhas da tabela já tinham aberto pelas missões da história de antes (conta antiga
// continua com tudo o que abriu, mesmo abaixo do nível; o "Resetar líderes" e o reset da filha voltam o nível a 1).
// O cérebro dos bots (shared/amiga.js, travado) grava { v: 2, p: HISTORIA.length } no bot sem tarefa: tudo aberto.
export const histNova = () => ({ v: 3, p: 0 });
// conta de antes da progressão (sem hist): o que abre até o nível dela conta como aberto
const porNivel = (nivel) => HISTORIA.filter((M) => M.nv <= nivel).length;
// save de antes de 22/12 (a história de 63 missões): p contava as entregues e u era a última. Só para converter: a ordem
// das missões de antes, a 1ª história (h1 a h15, sem v) e a lista da Entrega 1 (v: 2 sem u).
const ANTIGAS = ('a1 a2 a3 a4 a5 a6 a7 a8 a9 a10 a11 a12 a13 a14 d1 k1 a15 a16 b1 b2 b3 h6 b5 b6 k3 h7 b7 b9 h8 b11 k4 c1 c2 c3 '
  + 'c4 h9 c5 c6 c7 h10 c8 c9 c10 h11 c11 c12 h12 c13 c14 c15 c16 h13 e1 e2 e3 h14 e4 e5 e6 h15 f1 f2 f3').split(' ');
const V1 = { h1: 'a3', h2: 'a4', h3: 'a9', h4: 'a11', h5: 'a16' };
const ENTREGA1 = 'a1 a2 a3 a4 a5 a6 a7 a8 a9 a10 a11 a12 a13 a14 a15 a16 h6 h7 h8 h9 h10 h11 h12 h13 h14 h15'.split(' ');
const POS = new Map(HISTORIA.map((M) => [M, ANTIGAS.indexOf(M.id)]));
// quantas linhas abriram com as feitas primeiras missões de antes entregues
// (as linhas do mapa novo, 2026-12-23, não tinham missão: nunca contam como feitas)
const abertas = (feitas) => HISTORIA.filter((M) => POS.get(M) >= 0 && POS.get(M) < feitas).length;
export function histValida(h, nivel) {
  if (!h || typeof h !== 'object') return { v: 3, p: porNivel(nivel) };
  const p = Number.isInteger(h.p) ? Math.max(0, h.p) : 0;
  if (h.v === 3) return { v: 3, p: Math.min(HISTORIA.length, p) };
  if (h.v !== 2) { const id = p > 0 ? `h${Math.min(p, 15)}` : null; return { v: 3, p: abertas(id ? ANTIGAS.indexOf(V1[id] || id) + 1 : 0) }; } // a 1ª história
  if (typeof h.u !== 'string' && p === HISTORIA.length) return { v: 3, p }; // o "tudo aberto" do bot sem tarefa (amiga.js) salvo e lido de novo
  const id = typeof h.u === 'string' ? h.u : p > 0 ? ENTREGA1[Math.min(p, ENTREGA1.length) - 1] : null; // sem u: a Entrega 1
  const i = id ? ANTIGAS.indexOf(id) : -1;
  return { v: 3, p: abertas(i >= 0 ? i + 1 : Math.min(ANTIGAS.length, p)) };
}
// a zona ou o recurso k já está liberado para a conta p? Pelo nível; região até NEVOA_ABERTA.ate já começa aberta
// (2026-12-03); e o que a conta já tinha aberto antes (hist.p)
export const liberado = (p, k) => {
  const i = QUEM_LIBERA[k]; if (i == null) return true;
  if ((p?.hist?.p || 0) > i) return true;
  const M = HISTORIA[i];
  return (p?.nivel || 1) >= M.nv || (!!ZONA_POR_ID[k] && M.nv <= (NEVOA_ABERTA.ate | 0));
};
// O cérebro dos bots (shared/amiga.js, travado) ainda pergunta pela missão e pela etapa: ninguém tem missão
export const missaoAtual = () => null;
export const etapaAtual = () => null;

// (x, z) dentro do polígono P ([[x, z], ...])?
export function noPoligono(P, x, z) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
// (x, z) dentro da zona Z? (a região ou a terra inteira com um pouco de mar em volta)
export function naZona(Z, x, z) {
  if (Z.terra) return dentroDaTerra(TERRAS.find((t) => t.id === Z.terra), x, z) > -Z.mar;
  const c = CAIXA.get(Z); if (c) return x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && naFaixa(c, x, z);
  return !!Z.poligono && noPoligono(Z.poligono, x, z);
}
// a zona fechada (ainda na névoa) para a conta p em (x, z), ou null. A caverna (selo) o servidor confere à parte.
// André 2026-11-21: contas de NPC sem a trava da névoa (Cecília, Dario, Kira, Rufo, Lis), por prog; ligado por NPC_SEM_NEVOA
export const SEM_NEVOA = new WeakSet();
export function zonaFechadaEm(p, x, z) {
  if (p && SEM_NEVOA.has(p)) return null;
  for (const Z of ZONAS_GEO) if (!Z.selo && !liberado(p, Z.id) && naZona(Z, x, z)) return Z;
  return null;
}
export const zonaPorId = (id) => ZONA_POR_ID[id] || null;
// nome da região ou do recurso k (para o "Liberado: ...")
export const nomeLibera = (k) => ZONA_POR_ID[k]?.nome || RECURSOS_HISTORIA[k] || k;
// o aviso de quando chega na névoa (André 2026-11-28: "chegue no nível 80 pra liberar")
export function textoNevoa(p, k) {
  const M = HISTORIA[QUEM_LIBERA[k]]; if (!M) return '';
  return `${ZONA_POR_ID[k] ? 'Região fechada' : 'Ainda fechado'}: ${nomeLibera(k)}. Chegue no nível ${M.nv} para liberar`;
}

// Por que a conta p ainda não pode (texto) ou '' se pode. tipo: 'receita' | 'obra' | 'evoluir' | 'carrinho' | 'terreno' |
// 'pack' | 'reforcar' | 'alquimia' | 'forja' | 'lobo' | 'pesca'; k: a receita, a obra ou o nível (evoluir, carrinho).
export function motivoLibera(p, tipo, k) {
  if (RECURSOS_HISTORIA[tipo]) return liberado(p, tipo) ? '' : textoNevoa(p, tipo);
  const L = LIBERA_NIVEL[tipo];
  const nv = typeof L === 'number' ? L : Array.isArray(L) ? L[k] : L?.[k];
  return nv && p.nivel < nv ? `Libera no nível ${nv}` : '';
}
// o que abre ao chegar no nível nv (para a festa de subir de nível): lista de textos
export function liberaNoNivel(nv, nomes = {}) {
  const out = [], L = LIBERA_NIVEL, nome = (k) => nomes[k] || k;
  for (const [k, n] of Object.entries(L.receita)) if (n === nv) out.push(nome(k));
  for (const [k, n] of Object.entries(L.obra)) if (n === nv) out.push(nome(k));
  const RAR = ['', 'Raro', 'Épico', 'Lendário', 'Mítico'];
  L.evoluir.forEach((n, r) => { if (r && n === nv) out.push(`evoluir para ${RAR[r]}`); });
  L.carrinho.forEach((n, r) => { if (r > 1 && n === nv) out.push(`carrinho nível ${r}`); });
  for (const [k, txt] of [['terreno', 'comprar terreno'], ['pack', 'fazer packs'], ['reforcar', 'reforçar equipamento'], ['alquimia', 'a alquimista Mirela']]) if (L[k] === nv) out.push(txt);
  return out;
}
// contorno da névoa de uma zona de terra inteira (onde dentroDaTerra = -mar), para o app desenhar a parede de névoa e
// a mancha no mapa: a ilha fecha em volta; o continente é uma linha de ponta a ponta do mundo
export function contornoTerra(Z) {
  const T = TERRAS.find((t) => t.id === Z.terra), pts = [];
  if (T.forma) { for (let x = -560; x <= 960; x += 8) { let z = T.forma === 'sul' ? 700 : 600; for (let k = 0; k < 60; k++) { const d = dentroDaTerra(T, x, z) + Z.mar; z += (T.forma === 'sul' ? -d : d) * 0.9; } pts.push([x, +z.toFixed(1)]); } return pts; }
  for (let i = 0; i < 160; i++) { // raio em cada direção pela busca binária (a borda ondulada não é elipse certa)
    const a = (i / 160) * Math.PI * 2; let lo = 0, hi = Math.max(T.rx, T.rz) * 2;
    for (let k = 0; k < 30; k++) { const r = (lo + hi) / 2; if (dentroDaTerra(T, T.x + Math.cos(a) * r, T.z + Math.sin(a) * r) > -Z.mar) lo = r; else hi = r; }
    pts.push([+(T.x + Math.cos(a) * lo).toFixed(1), +(T.z + Math.sin(a) * lo).toFixed(1)]);
  }
  return pts;
}
// o app recebe toda zona como polígono (a ilha vira o contorno da névoa no mar em volta dela) e a tabela do que abre
// por nível (godot-prototipo/nevoa.gd: o hist.p da conta conta as linhas já abertas, como em liberado)
export const historiaParaApp = () => ({
  zonas: ZONAS_GEO.map((Z) => (Z.terra ? { ...Z, poligono: contornoTerra(Z) } : Z)),
  abre: HISTORIA.map((M) => ({ nv: M.nv, libera: M.libera })),
  libera: LIBERA_NIVEL, recursos: RECURSOS_HISTORIA,
  abertaAte: NEVOA_ABERTA.ate | 0, ligaDiarias: MISSOES_LIGA.diarias, ligaGuilda: MISSOES_LIGA.guilda, ligaAldo: MISSOES_LIGA.aldo, // abas e o botão da missão do Aldo (conversa.gd)
});
