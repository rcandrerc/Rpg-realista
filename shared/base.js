// Base do clã (André 2026-11-22: "já pode implantar o lance da base aí o aluguel n vai existir e sim as taxas do clã").
// Cada clã (jogador ou bot, Geada ou Chama: as mesmas regras) tem uma base no mapa. O líder funda onde está (painel do
// Clã). Desde 2026-12-18 a base é a cidade do clã (shared/cidade.js): no centro a Casa do Governador, com o Baú do Clã e a
// Mesa do Clã; a terra da cidade cresce com a Era (= nível do clã). A base antiga (salão, torre, paliçada, castelo e os
// lotes) saiu; limparBaseAntiga só migra o save velho. A taxa semanal do clã está desligada (CIDADE.semTaxa).
// Onde não pode (motivoBase): perto de totem, vila, estrada, rio, cais, campo de caça, veio, arena, NPC, na água, em
// barranco, fora do território da raça (nas terras do começo) e perto de outra base (CLA.base.distMin, contando a base
// já no Nv 6).
// Estado (tabela mundo 'bases_cla'): { [k]: { k, x, z, raca, n (nome do clã), dono (conta do líder ou 'npc:' + id),
// nomeDono, nv, taxa (ms: semanas pagas até aqui), c (ms) } }. k = 'j' + conta (jogador) ou 'n' + id (clã bot).
import { claDoBot, baseDoClaBot } from './regra-bot.js';
import { FAZENDAS_PLANTIO, BASE_NEVOA, CIDADE, CLA, TOTENS, VILAS_MUNDO, VILAS_TERRENO, VILA_LOTES, MAPA_CLAREIRA, AREAS_BASE, AREAS_SEGURAS_BASE, CLAS_NPC, fixosNpc, RACAS, AMIGOS_VIRTUAIS, RIVAIS, BOSSES_MUNDO, precoTerreno, BAU, bauLugares, PLANTIO, NPC_CASA_BASE, JANTAR, MUDAR_BASE_LIVRE, ITENS, INTERIORES } from './dados.js';
import { guardar } from './progresso.js';
import { lerCidade, retPredio, raioCidade, raioUsado, zonaCidade, migrarForja, limparChaoDePredios, motivoZonaCidade, lugarRisco } from './cidade.js';
import { zonaFechadaEm } from './historia.js';
import { areaPlantio } from './plantio.js';
import { MODELOS_VILA, naPeca } from './vilas.js';
import { LUGARES_MUNDO, ESTRADAS_MUNDO, RIOS_MUNDO, ARENAS_BOSS, ARENA_PVP, ARENA_X1, terraEm } from './mundo.js';
import { alturaMontanha, alturaMontanhaOrig, gradeOrigEm, noLago, gradeDoMundo, AGUA } from './relevo.js';
import { nivelDaBase, caminhoDaBase, chaoDasBases, meioDoPlato, rampaAteVizinhas, TERRAPLENO } from './terrapleno.js';

const B_ = () => CLA.base;
// o nível do clã escolhe o nível da base pela tabela CLA.base.mapa (Era da cidade, a forja no Nv 4+)
export const nvBase = (nv) => { const M = B_().mapa; return M[Math.max(1, Math.min(M.length, nv | 0)) - 1]; };
export const nivelBase = (nv) => B_().niveis[nvBase(nv)];
const chao = (x, z) => Math.max(0, alturaMontanha(x, z));
const r2 = (v) => +v.toFixed(2);

// de quem é o chão: 'chama' ou 'geada' nas terras do começo (Vael), 'livre' na Ilha do Meio e em Aurora, null no mar
export function territorioDe(x, z) {
  const G = gradeDoMundo(), T = G ? terraEm(G, x, z) : null;
  if (!T) return G ? null : (x < B_().divisa ? 'chama' : 'geada');
  // mapa novo (2026-12-23): a Clareira (Chama) fica no alto do lobo oeste e o Juncal (Geada) embaixo; no Continente de
  // Vael o chão é da raça da vila mais perto (a linha do meio entre os dois totens)
  if (T.id === 'vael') { const c = TOTENS.lista.find((t) => t.id === 'clareira'), g = TOTENS.lista.find((t) => t.id === 'juncos'); return Math.hypot(x - c.x, z - c.z) <= Math.hypot(x - g.x, z - g.z) ? 'chama' : 'geada'; }
  return 'livre';
}

// o que nenhuma cidade pode pegar: círculos (x, z, r0 = o raio de verdade da coisa) e linhas (estradas e rios; r0 = meia
// largura; r, só na estrada = meia largura + a folga dos prédios, estradaNoRet). A folga da terra da cidade é CLA.base.livre
let PROIBIDO = null;
function proibido() {
  if (PROIBIDO) return PROIBIDO;
  const P = B_(), circ = [];
  for (const t of TOTENS.lista) circ.push({ x: t.x, z: t.z, r0: 2, nome: 'um totem' });
  for (const V of VILAS_MUNDO) circ.push({ x: V.x, z: V.z, r0: V.raio || 30, nome: V.nome || 'uma vila' });
  for (const V of VILAS_TERRENO) circ.push({ x: V.area.x, z: V.area.z, r0: Math.max(V.area.rx, V.area.rz), nome: V.nome });
  const praca = MAPA_CLAREIRA.vila?.praca; if (praca) circ.push({ x: praca.x, z: praca.z, r0: 45, nome: 'a Vila da Clareira' });
  for (const l of LUGARES_MUNDO) circ.push({ x: l.x, z: l.z, r0: l.r, nome: l.nome || (l.tipo === 'caca' ? 'um campo de caça' : 'um lugar do mapa') });
  for (const l of [...(MAPA_CLAREIRA.caca || []), ...(MAPA_CLAREIRA.mina || [])]) circ.push({ x: l.x, z: l.z, r0: l.r || 8, nome: l.nome || 'um campo' });
  for (const l of MAPA_CLAREIRA.caca || []) for (const [x, z] of l.espalhado ? l.centros : []) circ.push({ x, z, r0: l.rg, nome: l.nome || 'um campo' }); // grupos espalhados (GRUPOS_CACA, 23/12)
  for (const l of MAPA_CLAREIRA.veios || []) circ.push({ x: l.x, z: l.z, r0: 1, nome: 'um veio' });
  for (const a of [...ARENAS_BOSS, ARENA_PVP, ARENA_X1]) circ.push({ x: a.x, z: a.z, r0: a.r, nome: 'uma arena' });
  for (const n of MAPA_CLAREIRA.npcs || []) circ.push({ x: n.x, z: n.z, r0: 1, nome: n.nome || 'um NPC' });
  for (const c of MAPA_CLAREIRA.cais || []) circ.push({ x: c.x, z: c.z, r0: c.d / 2, nome: 'o cais' });
  const linhas = [
    ...ESTRADAS_MUNDO.map((e) => ({ l: e.curva || e.pontos, r0: 2, r: 2 + P.estrada, nome: 'a estrada' })),
    { l: MAPA_CLAREIRA.estrada || [], r0: 1.5, r: 1.5 + P.estrada, nome: 'a estrada' },
    { l: VILA_LOTES.estrada || [], r0: 1.5, r: 1.5 + P.estrada, nome: 'a estrada' },
    ...RIOS_MUNDO.map((r) => ({ l: r.curva || r.pontos, r0: 8, nome: r.nome || 'o rio' })),
  ].filter((o) => o.l?.length);
  for (const L of linhas) L.cx = [Math.min(...L.l.map((p) => p[0])), Math.max(...L.l.map((p) => p[0])), Math.min(...L.l.map((p) => p[1])), Math.max(...L.l.map((p) => p[1]))]; // a caixa da linha inteira (motivoBase)
  PROIBIDO = { circ, linhas };
  return PROIBIDO;
}
// "de um totem", "da estrada", "do Rio Claro"
const deLugar = (n) => (/^a /.test(n) ? 'da ' + n.slice(2) : /^o /.test(n) ? 'do ' + n.slice(2) : /^(Rio|Cais|Porto|Posto|Covil|Veio|Bairro) /.test(n) ? 'do ' + n : 'de ' + n);
// longe do trecho a-b num eixo só (mais de r): a conta da distância não precisa ser feita (24/12, a mesma resposta)
const longeSeg = (x, z, a, b, r) => (a[0] - x > r && b[0] - x > r) || (x - a[0] > r && x - b[0] > r) || (a[1] - z > r && b[1] - z > r) || (z - a[1] > r && z - b[1] > r);
const distSeg = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0;
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};

// a estrada que passa a menos de L.r (a largura dela + a folga das bases) do retângulo R { x0, z0, x1, z1 }, ou ''
// (André 2026-12-23: "a gente não tinha colocado nenhuma restrição em construir clã em estrada?... daqui a pouco vão ter mil
// clãs cobrindo estrada"). A base olhava só o quadrado do Nv 6 (31 m do centro), e a cidade cresce além disso (CIDADE.raio):
// os prédios iam para cima da estrada (a Guarda da Chama em -300,40, e os bots presos em cima dela). Vale para todo prédio
// da cidade, do jogador e do líder bot (shared/cidade.js motivoPredio)
export function estradaNoRet(R) { return (linhaNoRet(R, 'estrada') ? 'a estrada' : ''); }
// uma linha do tipo t ('estrada' ou 'rio') passa a menos de folga m (na estrada, L.r) do retângulo R?
function linhaNoRet(R, t, folga = 0) {
  const ate = (px, pz) => Math.hypot(Math.max(R.x0 - px, 0, px - R.x1), Math.max(R.z0 - pz, 0, pz - R.z1));
  const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, meia = Math.hypot(R.x1 - R.x0, R.z1 - R.z0) / 2;
  for (const L of proibido().linhas) {
    if ((L.nome === 'a estrada' ? 'estrada' : 'rio') !== t) continue;
    const r = folga || L.r;
    for (let i = 1; i < L.l.length; i++) {
      const a = L.l[i - 1], b = L.l[i];
      if (longeSeg(cx, cz, a, b, r + meia + 0.01) || distSeg(cx, cz, a, b) >= r + meia) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1));
      for (let k = 0; k <= n; k++) if (ate(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) < r) return true;
    }
  }
  return false;
}

// os retângulos da base inteira (o centro no Nv 6 e os 6 lotes), a partir do centro
export function retangulosBase(x, z) { // a área de fundar e de chão nivelado da cidade
  const P = B_(), hc = P.niveis[P.niveis.length - 1].centro / 2, h = P.lote / 2;
  return [{ x0: x - hc, z0: z - hc, x1: x + hc, z1: z + hc, centro: true }, ...P.lugares.map(([dx, dz]) => ({ x0: x + dx - h, z0: z + dz - h, x1: x + dx + h, z1: z + dz + h }))];
}

// a cidade em (x, z) chegaria perto da arena de um boss de mundo? (André 2026-12-24: "não existe nenhuma restrição para
// construir vila próximo do boss... tem uma vila... praticamente em cima do boss que eu acabei de matar... não pode").
// A conta é pela cidade no tamanho máximo (a Capital, CIDADE.raio), para ela nunca crescer para cima da arena: centro a pelo
// menos arena + CLA.base.boss (50 m de vão) + o raio dela. Vale para fundar e mudar, jogador e líder bot (motivoBase), e as que
// já estavam perto mudam sozinhas uma vez (shared/cidade.js tirarDoBoss). '' = longe de todo boss
// a terra de uma cidade em (x, z) entraria numa fazenda de plantio? (André 2026-12-24: "a borda de qualquer cidade não pode
// ficar dentro da área de plantação... a árvore pode ser plantada até 2 metros de estabelecimento... deixa 2 metros").
// A terra é o quadrado de AREAS_BASE (meia largura max(pegada, raio da Era) + 2, onde ninguém planta), já no tamanho da
// última Era (a cidade cresce no lugar), e fica FAZENDA_FOLGA m fora do círculo da fazenda. As que já estavam em cima
// mudam sozinhas uma vez (shared/cidade.js tirarDaFazenda). '' = longe das fazendas
export const FAZENDA_FOLGA = 2;
export function fazendaPerto(x, z) {
  const R = Math.max(B_().pegada, raioReserva(x, z)) + 2;
  for (const f of FAZENDAS_PLANTIO) {
    const d = Math.hypot(Math.max(Math.abs(x - f.x) - R, 0), Math.max(Math.abs(z - f.z) - R, 0));
    if (d < f.r + FAZENDA_FOLGA) return `Muito perto da ${f.nome}: a terra da cidade não pode entrar na fazenda`;
  }
  return '';
}
export function bossPerto(x, z) {
  const rMax = Math.max(...CIDADE.raio);
  for (const A of ARENAS_BOSS) {
    if (A.vazia) continue;
    const min = A.r + B_().boss + rMax, d = Math.hypot(A.x - x, A.z - z);
    if (d < min) return `Muito perto do boss ${BOSSES_MUNDO[A.id]?.nome || ''} (${Math.round(d)} m; o mínimo é ${Math.round(min)} m)`.replace('boss  (', 'boss (');
  }
  return '';
}

// a terra que uma cidade em (x, z) guarda para crescer (André 2026-12-24: a marcação "tem que mostrar sempre" o tamanho
// final; "como é PVE, a gente pode fazer o cálculo pro tamanho da cidade [até o nível 2], para dar mais novatos"): na zona
// segura a cidade para em CIDADE.seguraAteEra, então guarda só o raio dessa Era; fora dela, o da Capital
export const raioReserva = (x, z) => CIDADE.raio[zonaCidade(x, z) === 'segura' ? CIDADE.seguraAteEra : CIDADE.raio.length - 1];
// m entre os centros de uma cidade nova em (x, z) e a cidade o que já existe: as duas reservas (ou a terra que ela já tem,
// se for maior) mais CLA.base.entre (André 2026-12-24: "5 metros de uma cidade pra outra. Só pra cidade não se bater")
export const distCidades = (x, z, o) => raioReserva(x, z) + Math.max(raioReserva(o.x, o.z), o.nv ? raioUsado(o) : 0) + B_().entre;

// água onde nada se constrói (André 2026-12-24: "dentro da água não pode colocar nem nada"): mar, lago e o leito dos rios,
// que correm acima do nível do mar e o noLago não vê. godot-prototipo/construcao.gd _agua_no_ret repete a conta
export const LEITO_RIO = 3.5; // m do meio do rio até a beira da água (mundo.js LARG_RIO / 2)
const molhado = (x, z) => { const G = gradeDoMundo(); return !!noLago(x, z) || (!!G && !terraEm(G, x, z)); };
export function aguaNoRet(R) {
  for (let i = 0, n = Math.max(1, Math.ceil((R.x1 - R.x0) / 2)); i <= n; i++) for (let j = 0, m = Math.max(1, Math.ceil((R.z1 - R.z0) / 2)); j <= m; j++) if (molhado(R.x0 + (R.x1 - R.x0) * i / n, R.z0 + (R.z1 - R.z0) * j / m)) return true;
  return linhaNoRet(R, 'rio', LEITO_RIO);
}
// mar ou lago dentro do círculo (o rio é linha: motivoBase): a beira de 3 em 3 m, depois o miolo de 4 em 4
function aguaNoCirculo(x, z, R) {
  for (let i = 0, n = Math.ceil(2 * Math.PI * R / 3); i < n; i++) { const a = i / n * 2 * Math.PI; if (molhado(x + Math.cos(a) * R, z + Math.sin(a) * R)) return true; }
  for (let a = -R; a <= R; a += 4) for (let b = -R; b <= R; b += 4) if (a * a + b * b < R * R && molhado(x + a, z + b)) return true;
  return false;
}
// a cidade que já existe está em cima de mar ou lago? (o meio ou o quadrado da Casa do Governador; shared/cidade.js tirarDoMar).
// À parte do motivoBase: a regra de fundar mudou e a cidade que já estava no lugar não muda por causa dela
export function cidadeNaAgua(x, z) {
  const R = retangulosBase(x, z)[0];
  for (let a = R.x0; a <= R.x1 + 0.01; a += 2) for (let b = R.z0; b <= R.z1 + 0.01; b += 2) if (molhado(a, b)) return true;
  return false;
}

// por que a base não pode ficar em (x, z) ('' = pode). raca: a do líder; outras: as bases que já existem (menos a dele)
export function motivoBase(x, z, raca, outras = []) {
  const P = B_();
  const t = territorioDe(x, z);
  if (!t) return 'Aqui é água: procure terra firme';
  if (t !== 'livre' && raca && t !== raca) return `Aqui é território da ${RACAS[t]?.nome || t}. Nas terras do começo, só no território da sua raça (Ilha do Meio e Aurora são livres)`;
  const boss = bossPerto(x, z); if (boss) return boss;
  const reserva = raioReserva(x, z);
  for (const o of outras) { const d = Math.hypot(o.x - x, o.z - z), min = distCidades(x, z, o); if (d < min) return `Muito perto da base ${o.n ? 'do clã ' + o.n : 'de outro clã'} (${Math.round(d)} m; o mínimo é ${min} m)`; }
  // a terra inteira da cidade (o círculo da reserva) fica livre, a P.livre m da beira de cada coisa
  const { circ, linhas } = proibido(), R = reserva + P.livre, rets = retangulosBase(x, z);
  for (const c of circ) { const r = c.r0 + R, dx = c.x - x, dz = c.z - z; if (dx < r && dx > -r && dz < r && dz > -r && Math.hypot(dx, dz) < r) return `Muito perto ${deLugar(c.nome)}`; }
  for (const L of linhas) { const r = L.r0 + R, [ax, bx, az, bz] = L.cx; if (ax - x > r || x - bx > r || az - z > r || z - bz > r) continue; for (let i = 1; i < L.l.length; i++) {
    const a = L.l[i - 1], b = L.l[i];
    if (!longeSeg(x, z, a, b, L.r0 + R) && distSeg(x, z, a, b) < L.r0 + R) return `Muito perto ${deLugar(L.nome)}`;
  } }
  // a fazenda depois de totem, vila e estrada (o aviso mais perto do jogador vem antes)
  const faz = fazendaPerto(x, z); if (faz) return faz;
  // nada em cima: pedra grande, ruína ou área de plantio. As árvores nativas de dentro saem enquanto a base existir
  // (arvoresDaBase): a base é a clareira do clã
  const dentro = (px, pz, f) => rets.some((R) => px > R.x0 - f && px < R.x1 + f && pz > R.z0 - f && pz < R.z1 + f);
  for (const r of MAPA_CLAREIRA.rochas || []) if (dentro(r.x, r.z, 2 + 2 * (r.s || 1))) return 'Tem pedra grande no meio: procure outro lugar';
  for (const o of MAPA_CLAREIRA.cenario?.solidos || []) if (Math.abs(o.x - x) < P.pegada + 3 && Math.abs(o.z - z) < P.pegada + 3 && dentro(o.x, o.z, o.r + 0.5)) return 'Tem ruína ou pedra no meio: procure outro lugar';
  // área de plantio pode (André 2026-11-22: "n existe lugar nenhum possível"): a base fica com o chão e ninguém
  // planta dentro dela (shared/plantio.js)
  // chão: terra firme (sem lago nem mar) e sem barranco no centro e em cada lote
  const G = gradeDoMundo();
  // o chão da base é nivelado (shared/terrapleno.js), menos onde a grade do mundo não mexe (mapa de hoje, morro dele e
  // a areia da beira): aí vale o desnível de antes (desnivelFixo)
  let fixo = false;
  for (let a = -TERRAPLENO.meio; a <= TERRAPLENO.meio && !fixo; a += 4) for (let b = -TERRAPLENO.meio; b <= TERRAPLENO.meio; b += 4) if (gradeOrigEm(x + a, z + b) < 0.6) { fixo = true; break; }
  const lim = fixo ? P.desnivelFixo : P.desnivel;
  for (const R of retangulosBase(x, z)) {
    let lo = Infinity, hi = -Infinity;
    for (let a = R.x0; a <= R.x1 + 0.01; a += 2) for (let b = R.z0; b <= R.z1 + 0.01; b += 2) {
      if (noLago(a, b) || (G && !terraEm(G, a, b))) return 'Tem água no meio: procure outro lugar';
      const h = alturaMontanhaOrig(a, b); // o chão de antes (o das bases é nivelado: shared/terrapleno.js)
      if (h < AGUA.nivel + 0.6) return 'Muito perto da água: procure outro lugar';
      if (h < lo) lo = h; if (h > hi) hi = h;
    }
    if (hi - lo > (R.centro ? lim.centro : lim.lote)) return `Chão muito torto ${R.centro ? 'no centro' : 'num dos lotes'} (${(hi - lo).toFixed(1)} m de desnível): procure um lugar mais plano`;
  }
  if (aguaNoCirculo(x, z, R)) return 'Tem água no meio: procure outro lugar';
  return '';
}

// procura um lugar perto de (x0, z0) (clã bot: em volta da vila da raça). Anéis de 10 m até `ate` m
// ok(x, z): filtro a mais (a cidade do clã bot indo para a zona de risco, shared/cidade.js)
export function acharLugarBase(x0, z0, raca, outras, ate = 700, ok = null) {
  for (let r = 60; r <= ate; r += 10) {
    const n = Math.max(8, Math.round(2 * Math.PI * r / 14));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, x = Math.round(x0 + Math.cos(a) * r), z = Math.round(z0 + Math.sin(a) * r);
      // ok antes (2026-12-22): as duas contas não mexem em nada, a resposta é a mesma; ok (zona, veio) é barato e descarta
      // a maior parte dos pontos. A cidade bot na zona segura procurando a zona de risco (shared/cidade.js passoCidadesNpc)
      // levava 0,4 a 1,1 s por cidade, e o servidor parava 1,5 a 3 s de 6 em 6 horas (monstros pulando, André 22/12)
      if ((!ok || ok(x, z)) && !motivoBase(x, z, raca, outras)) return { x, z };
    }
  }
  return null;
}

// o desenho da base no nível nv: as peças (modelos da vila, vilas.glb), os sólidos (como as casas das vilas), o Baú do
// Clã (ponto), a forja (ponto) e os lotes abertos. Mesma conta no servidor e no app (vai pronta no evento 'bases').
// as árvores nativas (mata) dentro da base (o centro no Nv 6 e os 6 lotes, com 1,5 m de folga): [id, x, z]
// pr: os prédios da cidade (shared/cidade.js): a árvore embaixo de um prédio também sai
export function arvoresDaBase(x, z, pr = []) {
  const P = B_(), rets = [...retangulosBase(x, z), ...pr.map((p) => retPredio(x, z, p)).filter(Boolean)], l = [], longe = Math.max(P.pegada, ...CIDADE.raio) + 3;
  (MAPA_CLAREIRA.mata || []).forEach((t, i) => {
    if (Math.abs(t.x - x) > longe || Math.abs(t.z - z) > longe) return;
    if (rets.some((R) => t.x > R.x0 - 1.5 && t.x < R.x1 + 1.5 && t.z > R.z0 - 1.5 && t.z < R.z1 + 1.5)) l.push(['m' + (t.n ?? i), t.x, t.z]);
  });
  return l;
}

// o centro da cidade (André 2026-12-18): a Casa do Governador, o Baú do Clã na frente, a Mesa do Clã do lado,
// a forja (Nv 4+) e os prédios da cidade; nenhum lote com área (o do líder só guarda o Baú do Clã)
function montarCentroCidade(B, { pecas, sol, casa, caixa, enfeite, baixo, nv, N }) {
  const G = CIDADE.governador, x0 = B.x, z0 = B.z;
  migrarForja(B); // a forja de antes vira o prédio dela, pronto (uma vez)
  limparChaoDePredios(B); // a rua pintada dentro de prédio sai (uma vez)
  if (B.cidade?.gov || !G.dentro) casa(G.m + (B.cidade?.gov ? '_obra' : ''), 0, 0, 0); // em obra: a meia parede (CIDADE.obraGov)
  else { // pronta: de entrar (o piso, as paredes com o vão da porta e os móveis lá dentro; CIDADE.governador.dentro)
    const c = casa(G.m, 0, 0, 0, 1, false), D = G.dentro;
    for (const [lx, lz, hw, hd, a] of D.pisos) caixa(x0 + lx, z0 + lz, 0, hw, hd, c.y + a, 0, true);
    for (const [lx, lz, hw, hd, a] of D.paredes) caixa(x0 + lx, z0 + lz, 0, hw, hd, c.y + a);
    for (const [m, lx, lz, ry] of D.moveis) { const M = MODELOS_VILA[m], r = M.r || 0.5, e = { m, x: r2(x0 + lx), z: r2(z0 + lz), ry, y: r2(c.y + 0.3) }; pecas.push(e); caixa(e.x, e.z, 0, Math.max(0.15, r * 0.75), Math.max(0.15, r * 0.75), e.y + (M.alto || 2.2)); }
  }
  // o Baú do Clã e a Mesa do Clã ficam no lugar (recolher foi desligado); B.bauSolto/B.mesaSolta de antes ainda valem
  const frente = { x: r2(x0 + G.bau[0]), z: r2(z0 + G.bau[1]), y: r2(chao(x0 + G.bau[0], z0 + G.bau[1])) };
  // o Armazém pronto (CIDADE.predios.armazem, André 2026-12-19 "o baú do clã morreu"): o Baú do Clã abre lá dentro (arm: 1, o
  // app não desenha o baú); sem Armazém (cidade cheia), o baú de sempre na frente da casa
  const A = (B.cidade?.pr || []).find((p) => p.t === 'armazem' && !(p.obra > 0)), TA = CIDADE.predios.armazem;
  let bau = B.bauSolto ? null : { ...frente, arm: (B.cidade?.pr || []).some((p) => p.t === 'armazem') ? 1 : 0 }; // arm: 1 também sem Armazém pronto: o baú nunca é desenhado (André 2026-12-19: nem aparecer e sumir)
  if (A && TA?.bau) { const [bx, bz] = naPeca({ x: x0 + A.lx, z: z0 + A.lz, ry: (A.r | 0) * Math.PI / 2 }, TA.bau[0], TA.bau[1]); bau = { x: r2(bx), z: r2(bz), y: r2(chao(x0 + A.lx, z0 + A.lz) + CIDADE.dentro[TA.m].piso), arm: 1 }; }
  const mesa = B.mesaSolta || CIDADE.mesaNaTaverna ? null : { x: r2(x0 + G.mesa[0]), z: r2(z0 + G.mesa[1]), ry: 0, y: baixo(G.mesa[0], G.mesa[1], 2.4) };
  if (mesa) caixa(mesa.x, mesa.z, 0, 1.8, 0.55, mesa.y + 0.78);
  // casa de entrar (cidade viva parte 3, CIDADE.dentro): o desenho do prédio, o piso do térreo e as quatro paredes com o vão da porta
  // T: o de dentro do tipo de prédio (CIDADE.predios[t].dentro: os móveis lá dentro e os enfeites da frente, a taverna)
  const entrar = (m, lx, lz, ry, T) => {
    // as paredes: no meio do modelo (casas) ou na caixa da casa (D.caixa: as oficinas têm varanda e monte do lado)
    const D = CIDADE.dentro[m], M = MODELOS_VILA[m], c = casa(m, lx, lz, ry, 1, false), [ox, oz, hw, hd] = D.caixa || [0, 0, M.w / 2, M.d / 2], t = 0.25, a = c.y + M.alto, [p0, p1] = D.porta;
    const parte = (qx, qz, w2, d2, y1, piso = false) => { const [x, z] = naPeca(c, qx, qz); caixa(x, z, ry, w2, d2, y1, 0, piso); };
    parte(ox, oz, hw - t, hd - t, c.y + D.piso, true);
    parte(ox, oz - hd + t / 2, hw, t / 2, a); parte(ox - hw + t / 2, oz, t / 2, hd, a); parte(ox + hw - t / 2, oz, t / 2, hd, a);
    const e0 = ox - hw, e1 = ox + hw; // a parede da frente, dos dois lados do vão da porta (p0..p1)
    parte((e0 + p0) / 2, oz + hd - t / 2, (p0 - e0) / 2, t / 2, a); parte((p1 + e1) / 2, oz + hd - t / 2, (e1 - p1) / 2, t / 2, a);
    for (const [qx, qz, w2, d2, al] of D.sol || []) parte(qx, qz, w2, d2, c.y + al);
    const movel = (mm, qx, qz, qry, y) => { const M2 = MODELOS_VILA[mm] || {}, r = M2.r || 0.5, [x, z] = naPeca(c, qx, qz), e = { m: mm, x: r2(x), z: r2(z), ry: r2(ry + qry), y: r2(y ?? chao(x, z)) }; pecas.push(e);
      // a casa por dentro (INTERIORES: parede de tábuas, cama, mesa, balcão...): as caixas dela, no espaço da casa (o enfeite fica no meio)
      if (INTERIORES[mm]) { for (const [ix, iz, w2, d2, al] of INTERIORES[mm].sol) { const [x2, z2] = naPeca(c, qx + ix, qz + iz); caixa(x2, z2, ry, w2, d2, e.y + al); } return; }
      // banco sem sólido e mesa só o tampo (os bancos dela também): senta-se neles (cidadeSentar)
      if (mm === 'mesa') caixa(e.x, e.z, e.ry, 1.42, 0.55, e.y + M2.alto); else if (mm === 'mesa_cla') caixa(e.x, e.z, e.ry, 1.8, 0.55, e.y + 0.78);
      else if (mm === 'mesas_bar') for (const [bx, bz] of JANTAR.bar.mesas) { const [x2, z2] = naPeca(c, qx + bx, qz + bz); caixa(x2, z2, ry, JANTAR.bar.raio * 0.9, JANTAR.bar.raio * 0.9, e.y + 0.78); } // as mesinhas de bar: só os tampos (os banquinhos ficam livres para sentar)
      else if (mm !== 'banco') caixa(e.x, e.z, 0, Math.max(0.15, r * 0.75), Math.max(0.15, r * 0.75), e.y + (M2.alto || 2.2));
    };
    for (const [mm, qx, qz, qry] of T?.moveis || []) movel(mm, qx, qz, qry, c.y + D.piso);
    for (const [mm, qx, qz, qry] of T?.fora || []) movel(mm, qx, qz, qry);
    return c;
  };
  // a forja do clã (prédio da cidade, André 2026-12-23): pronta, vale a bigorna (na frente), a fornalha (no fundo do telheiro) e a
  // bancada (do lado); o telheiro gira 360 graus como os outros prédios e leva as três peças junto. Em obra, só a obra
  const { forjaC: c } = predios(B, casa, enfeite, entrar);
  let forja = null;
  if (c) {
    const [ax, az] = naPeca(c, -1.6, 0.3), [fx, fz] = naPeca(c, 0, -1.4), [bx, bz] = naPeca(c, 1.2, 0.5); // gira junto com o telheiro (o botão de girar, André 2026-12-24)
    forja = { x: ax, z: az, fx, fz, bx, bz, ry: r2(c.ry), ...(B.fogoForja > Date.now() ? { fogo: B.fogoForja } : {}) };
    caixa(forja.x, forja.z, c.ry, 0.45, 0.3, chao(forja.x, forja.z) + 0.8);
    caixa(forja.fx, forja.fz, c.ry, 0.7, 0.6, chao(forja.fx, forja.fz) + 1.6);
    caixa(forja.bx, forja.bz, c.ry, 1.0, 0.5, chao(forja.bx, forja.bz) + 0.89);
  }
  // André 2026-12-18 ("não vai existir mais lote de ninguém, só existe o lote da cidade"): sem quintal. O lote 1 do líder
  // (jogador) fica sem área nenhuma, no centro: só guarda o Baú do Clã (L.bauCla) e não aparece no app (cofre)
  const lotes = B.k[0] === 'n' ? [] : [{ i: 1, x0, z0, x1: x0, z1: z0, cofre: 1 }];
  return { nv, centro: N.centro, raio: N.raio, pecas, sol, bau, frente, forja, lotes, mesa, salao: { m: 'cid_governador', w: 0, d: 0, vao: 0, alto: 0, x: x0, z: z0, fora: 1 } };
}
// os prédios da cidade (construção livre, shared/cidade.js): pronto = o modelo; em obra = a meia parede (ou caixotes)
function predios(B, casa, enfeite, entrar) {
  let forjaC = null; // o desenho da forja pronta (a primeira): de onde saem a bigorna, a fornalha e a bancada
  for (const p of B.cidade?.pr || []) {
    const T = CIDADE.predios[p.t]; if (!T) continue;
    if (p.obra > 0 && MODELOS_VILA[T.m + '_obra']) { casa(T.m + '_obra', p.lx, p.lz, (p.r | 0) * Math.PI / 2); continue; } // em obra: meia parede e andaime (o modelo da obra)
    if (entrar && CIDADE.dentro?.[T.m] && !(p.obra > 0)) { entrar(T.m, p.lx, p.lz, (p.r | 0) * Math.PI / 2, T.dentro); continue; } // de entrar (cidade viva)
    if (p.obra > 0) { enfeite('caixotes', p.lx - 0.8, p.lz, 0); enfeite('carga', p.lx + 1, p.lz + 0.4, 0.4); continue; }
    const M = MODELOS_VILA[T.m]; if (!M) continue;
    if (M.w) { const c = casa(T.m, p.lx, p.lz, (p.r | 0) * Math.PI / 2, T.esc || 1); if (p.t === 'forja' && !forjaC) forjaC = c; } else enfeite(T.m, p.lx, p.lz, (p.r | 0) * Math.PI / 2);
    const R = (p.r | 0) * Math.PI / 2;
    for (const [mm, qx, qz, qry] of [...(T.bancos || []), ...(T.enfeites || [])]) { const [x, z] = naPeca({ x: p.lx, z: p.lz, ry: R }, qx, qz); enfeite(mm, x, z, R + qry); } // os bancos e os lampiões da praça
  }
  return { forjaC };
}
// R menos o miolo M (M dentro de R): as até 4 faixas em volta (esquerda, direita, fundo e frente)
const retsMenos = (R, M) => [{ x0: R.x0, z0: R.z0, x1: M.x0, z1: R.z1 }, { x0: M.x1, z0: R.z0, x1: R.x1, z1: R.z1 }, { x0: M.x0, z0: R.z0, x1: M.x1, z1: M.z0 }, { x0: M.x0, z0: M.z1, x1: M.x1, z1: R.z1 }].filter((q) => q.x1 - q.x0 > 0.01 && q.z1 - q.z0 > 0.01);
// o retângulo da Casa do Governador: onde a cidade não constrói
export const retGovernador = (x, z) => { const [a, b, c, d] = CIDADE.governador.centro; return { x0: x + a, z0: z + b, x1: x + c, z1: z + d, centro: true }; };
export function montarBase(B) {
  const nv = nvBase(B.nv), N = B_().niveis[nv], x0 = B.x, z0 = B.z;
  const pecas = [], sol = [];
  const alto = (lx, lz, w, d) => r2(Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => chao(x0 + lx + a * (w / 2 + 0.3), z0 + lz + b * (d / 2 + 0.3)))));
  const baixo = (lx, lz, r) => r2(Math.min(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => chao(x0 + lx + a * r, z0 + lz + b * r))));
  // a Fazenda (14 x 10 m, quase sem altura): na média do chão (no canto mais alto a cerca flutuava nas ondinhas do platô)
  const meio = (lx, lz, w, d) => r2([[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].reduce((s, [a, b]) => s + chao(x0 + lx + a * w / 2, z0 + lz + b * d / 2), 0) / 5);
  const caixa = (x, z, ry, hw, hd, y1, sobe = 0, piso = false) => sol.push({ casa: true, x: r2(x), z: r2(z), cos: Math.cos(ry), sen: Math.sin(ry), hw, hd, sobe, y1: r2(y1), base: 0, R: r2(Math.hypot(hw, hd)), ...(piso ? { piso: true } : {}) });
  // casa (modelo da vila): o retângulo das paredes vira peça sólida, girada 90 graus como nas vilas (dados.js)
  const casa = (m, lx, lz, ry = 0, esc = 1, solido = true) => { // esc: o modelo aumentado (a forja, 1,4x); solido false = só o desenho
    const M0 = MODELOS_VILA[m], M = esc === 1 ? M0 : { ...M0, w: M0.w * esc, d: M0.d * esc }, y = M.fazenda ? meio(lx, lz, M.w, M.d) : alto(lx, lz, M.w, M.d), c = { m, x: r2(x0 + lx), z: r2(z0 + lz), ry, y, ...(esc !== 1 ? { esc } : {}) };
    pecas.push(c);
    if (!solido) return c;
    if (M.fazenda) { // a Fazenda (CIDADE.fazenda): a casinha e a cerca em volta, com a porteira aberta na frente; os canteiros se pisa
      const F = CIDADE.fazenda, H = MODELOS_VILA.cid_casa_madeira, [hx, hz] = naPeca(c, F.casa[0], F.casa[1]), [cw, cd] = F.cerca, [p0, p1] = F.porteira, e = 0.08, ya = y + 0.85;
      caixa(hx, hz, ry + Math.PI / 2, H.d / 2, H.w / 2, y + H.alto, H.sobe || 0);
      const lado = (ax, az, bx, bz) => { const [qx, qz] = naPeca(c, (ax + bx) / 2, (az + bz) / 2); caixa(qx, qz, ry, Math.max(e, Math.abs(bx - ax) / 2), Math.max(e, Math.abs(bz - az) / 2), ya); };
      lado(-cw, -cd, cw, -cd); lado(-cw, -cd, -cw, cd); lado(cw, -cd, cw, cd); lado(-cw, cd, p0, cd); lado(p1, cd, cw, cd);
      return c;
    }
    if (M.aberta) { // forja aberta: piso de pedra e muro do fundo
      const [px, pz] = naPeca(c, 0, 0), [mx, mz] = naPeca(c, 0, -M.d / 2 + 0.15);
      caixa(px, pz, ry, M.w / 2 + 0.1, M.d / 2 + 0.1, y + 0.03); caixa(mx, mz, ry, M.w / 2, 0.2, y + 3.1);
    } else caixa(c.x, c.z, ry + Math.PI / 2, M.d / 2, M.w / 2, y + M.alto, M.sobe || 0);
    return c;
  };
  // enfeite (caixotes, lampião, banco...): no chão mais baixo, sólido pequeno (o banco sem sólido: senta-se nele, cidadeSentar)
  const enfeite = (m, lx, lz, ry = 0, solido = m !== 'banco') => {
    const M = MODELOS_VILA[m], r = M.r || 0.5, y = baixo(lx, lz, r), c = { m, x: r2(x0 + lx), z: r2(z0 + lz), ry: r2(ry), y };
    pecas.push(c);
    if (solido) caixa(c.x, c.z, 0, Math.max(0.15, r * 0.75), Math.max(0.15, r * 0.75), y + (M.alto || 2.2));
    return c;
  };
  return montarCentroCidade(B, { pecas, sol, casa, caixa, enfeite, baixo, nv, N });
}

export const Base = {
  // ---------- estado ----------
  carregarBases(est) {
    this.basesCla = {}; this.basesGuardadas = {};
    for (const [k, b] of Object.entries(est && typeof est === 'object' ? est : {})) {
      if (!b || !/^[jn][\w:.-]{1,40}$/.test(k) || !Number.isFinite(+b.x) || !Number.isFinite(+b.z)) continue;
      const onde = b.rec ? this.basesGuardadas : this.basesCla; // rec: recolhida (recolherBases), fora do mundo
      onde[k] = { k, ...(b.rec ? { rec: 1 } : {}), x: Math.round(+b.x), z: Math.round(+b.z), raca: RACAS[b.raca] ? b.raca : 'chama', n: String(b.n || '').slice(0, 24), dono: String(b.dono || ''), nomeDono: String(b.nomeDono || '').slice(0, 24),
        nv: Math.max(1, Math.min(CLA.max, b.nv | 0)), taxa: Number.isFinite(+b.taxa) ? +b.taxa : Date.now(), c: +b.c || Date.now(), donos: {}, ...(b.sorteou ? { sorteou: 1 } : {}), ...(b.bauSolto ? { bauSolto: 1 } : {}), ...(b.mesaSolta ? { mesaSolta: 1 } : {}), ...(b.forjaFora ? { forjaFora: 1 } : {}), ...(Array.isArray(b.forjaP) && b.forjaP.length === 2 && b.forjaP.every((v) => Number.isFinite(+v) && Math.abs(+v) < 60) ? { forjaP: b.forjaP.map(Number) } : {}), ...(b.mudou > 0 ? { mudou: b.mudou | 0, mudouEm: +b.mudouEm || 0 } : {}), ...(b.livres > 0 ? { livres: Math.min(20, b.livres | 0) } : {}), ...(b.missaoEm > 0 ? { missaoEm: +b.missaoEm } : {}), ...(b.missaoOk > 0 ? { missaoOk: +b.missaoOk } : {}), ...(b.cidade ? { cidade: lerCidade(b.cidade) } : {}), ...(b.cidBase ? { cidBase: 1 } : {}) };
      for (const [i, o] of Object.entries(b.donos && typeof b.donos === 'object' ? b.donos : {})) if (/^[2-9]$/.test(i) && o && typeof o.id === 'string') onde[k].donos[i] = { id: o.id.slice(0, 24), nome: String(o.nome || '').slice(0, 24) };
    }
    this.guardarLotesBase();
    this.refazerBases();
    if (this.terreno) this.refazerSolidosLotes();
  },
  salvarBases() { if (this.aoBases) this.aoBases(Object.keys(this.basesGuardadas || {}).length ? { ...this.basesCla, ...this.basesGuardadas } : this.basesCla); },
  // ---------- cidades recolhidas (André 2026-12-24: "você vai tirar todas as bases do mundo e cada um escolhe onde quer
  // colocar, de graça essa vez"; depois: "só tira a base de todo mundo que tiver na área PVE... se tiver alguém já na base
  // PVP, você deixa lá") ----------
  // a cidade recolhida sai de basesCla (para o jogo o clã fica como quem ainda não fundou) e espera inteira em
  // basesGuardadas: prédios, ruas, obras, e o lote do líder com as peças e o Baú do Clã (lotesGuardados) e os packs dos
  // paletes (packsGuardados). Volta em recolocarBase. No banco continua em 'bases_cla' (rec: 1), 'lotes' e 'packs_base'
  // quais: sem dizer, só as evoluídas que estão na zona segura (motivoZonaCidade)
  recolherBases(quais = (B) => motivoZonaCidade(B.nv, B.x, B.z)) {
    const l = Object.values(this.basesCla || {}).filter(quais); if (!l.length) return 0;
    this.basesGuardadas ||= {};
    for (const B of l) { B.rec = 1; this.basesGuardadas[B.k] = B; delete this.basesCla[B.k]; }
    this.guardarLotesBase(); this.guardarPacksBase?.();
    this.avisarBases();
    return l.length;
  },
  // o lote de uma cidade recolhida sai do mundo junto (também o que chega do banco quando o dono entra: carregarLotes)
  guardarLotesBase() {
    const G = this.basesGuardadas; if (!G || !Object.keys(G).length) return;
    for (const [id, L] of [...(this.lotes || [])]) {
      if (!G[L.def.baseK]) continue;
      (this.lotesGuardados ||= new Map()).set(id, L); this.lotes.delete(id);
      this.evento?.({ t: 'lote', lote: id, dono: null });
    }
  },
  // a cidade recolhida k volta montada, com o centro em (x, z) (quem chama já conferiu o lugar e avisa as bases no fim)
  recolocarBase(k, x, z) {
    const B = this.basesGuardadas?.[k]; if (!B) return null;
    delete this.basesGuardadas[k]; delete B.rec;
    this.basesCla[k] = B;
    for (const [id, L] of [...(this.lotesGuardados || [])]) if (L.def.baseK === k) { this.lotesGuardados.delete(id); this.lotes.set(id, L); this.lotesMudados.add(id); }
    this.soltarPacksBase?.(k);
    B.c = Date.now(); // chegou agora: o chão dela se ajusta ao das vizinhas que já estavam (terrapleno.js ordemChao)
    if (B.cidade) B.cidade.t = Date.now(); // o tempo guardada não conta para o farm nem para as obras
    this.deslocarBase(B, x, z);
    return B;
  },
  // a base antiga saiu (André 2026-12-18 09:34: "pode apagar tudo"): o castelo, a torre, a cerca, o muro e
  // os lugares que o líder escolheu para eles somem; o Baú do Clã e a mesa voltam para a frente da Casa do Governador. Uma vez
  limparBaseAntiga(B) {
    if (B.cidBase) return false;
    for (const k of ['salaoFora', 'salaoP', 'salaoX', 'salaoMov', 'fora', 'vaos', 'muro', 'arcos', 'bauSolto', 'mesaSolta', 'forjaP', 'forjaFora', 'sorteou']) delete B[k];
    B.donos = {}; B.cidBase = 1;
    return true;
  },
  // o lote da base depois da base antiga: o lote 1 do líder (jogador) fica sem área, só com o Baú do Clã (o que tinha nos baús
  // e as peças vão para ele); lote de recruta e de clã bot sai (a casa dele some). true = mudou
  ajustarLoteBase(L) {
    if (!L?.def?.baseK) return false;
    const B = this.basesCla?.[L.def.baseK]; if (!B) return false;
    const l1 = this.basesDesenho?.[B.k]?.lotes?.find((o) => o.i === 1), i = +String(L.def.id).split('_').pop();
    // André 2026-12-18 09:39: "pra ninguém perder nada": o que tem nos baús e nas fornalhas do lote que sai vai para o Baú do Clã
    const levar = (destino, sem = null) => {
      if (!destino) return;
      const itens = [...(L.bau || []), ...Object.entries(L.baus || {}).filter(([pid]) => pid !== sem?.(pid)).flatMap(([, b]) => b?.it || []), ...Object.values(L.fornos || {}).flatMap((F) => [F?.comb, F?.ent, F?.sai])];
      for (const o of itens) if (o?.k && o.n > 0 && !guardar(destino, { ...o })) destino.push({ ...o });
    };
    if (i !== 1 || !l1) {
      const E = B.k[0] === 'n' ? this.clasNpc?.[B.k.slice(1)] : null, L1 = E ? null : this.lotes?.get('q' + B.k.slice(0, 20) + '_1');
      if (E && !Array.isArray(E.bau)) E.bau = Array(CLA.bauCla).fill(null);
      if (L1 && !Array.isArray(L1.bauCla)) L1.bauCla = Array(CLA.bauCla).fill(null);
      const dest = E ? E.bau : L1?.bauCla;
      if (dest) { levar(dest); if (L.bauCla?.some(Boolean)) for (const o of L.bauCla) if (o?.k && !guardar(dest, { ...o })) dest.push({ ...o }); }
      if (L1) this.lotesMudados.add(L1.def.id); else if (E) this.salvarClasNpc?.();
      this.soltarLoteBot(L); return true;
    }
    if (L.def.x0 === l1.x0 && L.def.z0 === l1.z0 && L.def.x1 === l1.x1 && L.def.z1 === l1.z1) return false;
    // o lote do líder some (fica só o Baú do Clã): o que tem nos baús e nas fornalhas e as próprias peças (baú, móveis,
    // paredes: o item da obra) vão para o Baú do Clã
    if (!Array.isArray(L.bauCla)) L.bauCla = Array(CLA.bauCla).fill(null);
    levar(L.bauCla);
    for (const p of L.pecas) { const it = { k: 'obra_' + p.k, n: 1 }; if (ITENS[it.k] && !guardar(L.bauCla, it)) L.bauCla.push(it); }
    L.pecas = []; L.bau = []; L.baus = {}; L.horta = {}; L.fornos = {};
    Object.assign(L.def, { x0: l1.x0, z0: l1.z0, x1: l1.x1, z1: l1.z1 });
    this.lotesMudados.add(L.def.id);
    this.evento?.({ t: 'lote', lote: L.def.id, dono: null }); // o app tira do lugar velho e monta no novo
    this.avisarLote?.(L);
    return true;
  },
  // as áreas (chão de verdade nos lotes), os sólidos e o desenho de cada base
  refazerBases() {
    this.basesCla ||= {};
    AREAS_BASE.length = 0;
    AREAS_SEGURAS_BASE.length = 0;
    this.basesDesenho = {};
    this.refazerChaoBases();
    for (const B of Object.values(this.basesCla)) this.limparBaseAntiga(B);
    for (const B of Object.values(this.basesCla)) {
      const D = montarBase(B);
      this.basesDesenho[B.k] = D;
      // a terra da cidade inteira tem o chão de verdade (as peças do dono vão em qualquer lugar dela: André 2026-12-18)
      AREAS_BASE.push({ x: B.x, z: B.z, r: Math.max(B_().pegada, raioUsado(B)) + 2 });
      // área segura (igual ao totem): a terra da cidade inteira, o mesmo raio que o app desenha no chão (André 2026-12-24)
      AREAS_SEGURAS_BASE.push({ k: B.k, x: B.x, z: B.z, r: raioCidade(B) });
    }
    this.solidosBase = Object.values(this.basesDesenho).flatMap((D) => D.sol);
    { let m = false; for (const L of [...(this.lotes?.values() || [])]) if (L.def.baseK && this.ajustarLoteBase(L)) m = true; if (m && this.terreno) this.refazerSolidosLotes?.(); }
    // as árvores de dentro saem (coleta e batida); volta tudo antes, para refazer do zero
    const fora = this.arvoresFora ||= new Map();
    for (const [id, o] of fora) { if (o.no) this.coletaveis?.set(id, o.no); if (o.mata && this.mata) { if (!this.mata.has(o.k)) this.mata.set(o.k, []); this.mata.get(o.k).push(o.mata); } }
    fora.clear();
    for (const B of Object.values(this.basesCla)) for (const [id, x, z] of (this.basesDesenho[B.k].arvores = arvoresDaBase(B.x, B.z, B.cidade?.pr))) {
      const o = { no: this.coletaveis?.get(id) || null, k: Math.floor(x / 6) * 10007 + Math.floor(z / 6), mata: null };
      if (o.no) this.coletaveis.delete(id);
      const g = this.mata?.get(o.k), i = g ? g.findIndex((a) => a.x === x && a.z === z) : -1;
      if (i >= 0) o.mata = g.splice(i, 1)[0];
      fora.set(id, o);
    }
    this.tirarArvoresDosPredios?.(); // árvore plantada na cidade que ficou embaixo de prédio (plantio.js)
    // o salão cresceu com o nível do clã (André 2026-11-29): móvel do líder que ficou dentro das paredes novas sai para o
    // lugar livre mais perto, com o que tem dentro (shared/simulacao.js arrumarPecasBase)
    for (const B of Object.values(this.basesCla)) {
      const L = this.lotes?.get('q' + B.k.slice(0, 20) + '_1'); if (!L) continue;
      const n = this.arrumarPecasBase?.(L) || 0; if (!n) continue;
      const j = [...(this.jogadores?.values() || [])].find((o) => !o.bot && o.conta === L.dono);
      if (j) this.evento({ t: 'aviso', para: j.id, texto: `O salão do clã cresceu: ${n === 1 ? '1 móvel saiu' : n + ' móveis saíram'} de dentro das paredes novas e ${n === 1 ? 'foi' : 'foram'} para o lugar livre mais perto (nada se perdeu)` });
    }
  },
  // o chão nivelado e a estrada de cada base (shared/terrapleno.js): guardado por lugar (a estrada só é procurada de novo
  // quando a base nasce ou muda de lugar)
  refazerChaoBases() {
    const C = this.chaoBases ||= {}, lista = Object.values(this.basesCla);
    for (const k of Object.keys(C)) if (!this.basesCla[k]) delete C[k];
    for (const B of lista) {
      // o platô cobre a terra da cidade do jogador (cresce com a Era). A cidade do clã bot fica no platô de sempre: o líder bot
      // só constrói onde o chão deixa, e o chão do mundo em volta dela (estradas, rotas de pack) não muda
      const m = B.k[0] === 'n' ? TERRAPLENO.meio : meioDoPlato(raioUsado(B));
      // t: quando a cidade chegou ali (fundou ou mudou): a que chega depois se ajusta ao chão da que já estava (terrapleno.js ordemChao)
      const t = Math.max(+B.c || 0, +B.mudouEm || 0);
      const c = C[B.k]; if (c && c.x === B.x && c.z === B.z && c.m === m) { c.t = t; continue; }
      const n = nivelDaBase(B, proibido().circ, m);
      C[B.k] = { k: B.k, t, x: B.x, z: B.z, m, y: n ? n.y : null, wp: n ? n.wmax : 0, wmax: n ? n.wmax : 0, estrada: null };
    }
    const todos = Object.values(C);
    // nenhuma cidade mexe no chão de outra (André 2026-12-23): a rampa para na metade do vão até a vizinha que chegou
    // depois (refeito a cada vez: uma cidade nova ou mudada perto encurta a rampa das que já estavam); a que chegou depois
    // desce ou sobe até o platô da que já estava (André 2026-12-24)
    for (const c of todos) c.wmax = c.y == null ? 0 : +Math.max(0, Math.min(c.wp ?? c.wmax, rampaAteVizinhas(c, todos))).toFixed(1);
    chaoDasBases(todos);
    let novo = false;
    for (const c of todos) if (c.estrada === null) { c.estrada = c.y == null ? [] : caminhoDaBase(c, c.y, todos.filter((o) => o.k !== c.k)); novo = true; }
    if (novo) chaoDasBases(todos);
  },
  chaveBase(j) { return j && !j.bot && j.conta ? 'j' + String(j.conta).replace(/[^\w]/g, '').slice(0, 30) : null; },
  baseDe(j) { const k = this.chaveBase(j); return (k && this.basesCla?.[k]) || null; },
  baseDoClaNpc(C) { return this.basesCla?.['n' + C.id] || null; },
  // o que o app recebe: todas as bases (o desenho pronto) e qual é a minha
  dadosBase(B) {
    const D = this.basesDesenho?.[B.k] || montarBase(B), N = nivelBase(B.nv);
    return { k: B.k, n: B.n, raca: B.raca, x: B.x, z: B.z, nv: B.nv, lider: B.nomeDono, centro: D.centro, raio: D.raio, pecas: D.pecas, sol: D.sol, bau: D.bau, frente: D.frente, forja: D.forja, mesa: this.mesaBase(B), salao: D.salao,
      lotes: D.lotes.filter((l) => !l.cofre).map((l) => [l.i, l.x0, l.z0, l.x1, l.z1, l.i === 1 ? B.nomeDono : B.donos?.[l.i]?.nome || '']), arvores: D.arvores || [], taxa: N.taxa, atraso: this.semanasBase(B),
      chao: this.chaoBase(B), cid: this.cidadeDesenho?.(B) || null };
  },
  // o chão da base para o app (a mesma conta: base_cla.gd _chao_das_bases): y do platô, wmax e a estrada [x, z, y, ...]
  chaoBase(B) {
    const c = this.chaoBases?.[B.k]; if (!c || c.y == null) return null;
    return { y: c.y, wmax: c.wmax, m: c.m, t: c.t || 0, estrada: (c.estrada || []).flat() };
  },
  enviarBases(id) {
    const j = this.jogadores.get(id); if (!j) return;
    const meu = this.baseDe(j)?.k || '', amigas = Object.values(this.basesCla || {}).filter((B) => B.raca === this.racaDe(j)).map((B) => B.k);
    j.basesMeu = meu + '|' + amigas.join(',');
    this.evento({ t: 'bases', para: id, meu, amigas, lista: Object.values(this.basesCla || {}).map((B) => this.dadosBase(B)) });
    this.enviarJantares?.(id); // os jantares do clã que estão acontecendo (shared/jantar.js)
    if (this.basesGuardadas?.[this.chaveBase(j)]) this.evento({ t: 'aviso', para: id, texto: 'Sua cidade está guardada: abra Clã e escolha onde colocar. Ela volta montada, de graça' });
  },
  // só as bases que mudaram desde o último aviso (André 2026-12-19: "o ping lag spike continua muito alto ali na cidade";
  // /lentidao do Poco: cada aviso mandava TODAS as bases, o app lia o texto inteiro em ~0,5-1 s e remontava tudo). Quem
  // entrou recebe tudo (enviarBases); o app que sabe juntar (j.basesD, server/index.js) recebe a lista das que mudaram e
  // as chaves de todas (so), e junta com as que já tem. App antigo: tudo, como antes
  enviarBasesMudadas() {
    const lista = Object.values(this.basesCla || {}), dados = {}, txt = {};
    for (const B of lista) { dados[B.k] = this.dadosBase(B); txt[B.k] = JSON.stringify(dados[B.k]); }
    const ant = this.basesEnviadas || {}, mudou = lista.filter((B) => ant[B.k] !== txt[B.k]).map((B) => B.k);
    const saiu = Object.keys(ant).some((k) => !(k in txt));
    this.basesEnviadas = txt;
    const so = lista.map((B) => B.k);
    for (const j of this.jogadores.values()) {
      if (j.bot) continue;
      if (!j.basesD) { this.evento({ t: 'bases', para: j.id, meu: this.baseDe(j)?.k || '', amigas: lista.filter((B) => B.raca === this.racaDe(j)).map((B) => B.k), lista: so.map((k) => dados[k]) }); this.enviarJantares?.(j.id); continue; }
      const meu = this.baseDe(j)?.k || '', amigas = lista.filter((B) => B.raca === this.racaDe(j)).map((B) => B.k), chave = meu + '|' + amigas.join(',');
      if (!mudou.length && !saiu && j.basesMeu === chave) continue; // nada novo para ele
      j.basesMeu = chave;
      this.evento({ t: 'bases', para: j.id, meu, amigas, delta: 1, so, lista: mudou.map((k) => dados[k]) });
      this.enviarJantares?.(j.id);
    }
  },
  // sair e entrar na base pelo portão (André 2026-11-26, jogo leve: "o personagem não está conseguindo sair da base... preso
  // tentando sair pela cerca"; "tudo tem que ser idêntico"): a MESMA linha que o app põe na rede do "Ir" (base_cla.gd
  // _rede_rota -> rota.gd por_bases): da frente do Baú do Clã (ou da porta do salão), um pouco de lado, até o portão e daí
  // pela estrada da base até a estrada do mundo. Para p dentro do quadrado da base: { k, pontos } (da ponta de dentro até a
  // de fora); null = fora de qualquer base ou base sem estrada.
  saidaDaBase(p) {
    for (const B of Object.values(this.basesCla || {})) {
      const D = this.basesDesenho?.[B.k], c = this.chaoBases?.[B.k]; if (!D || !c?.estrada?.length) continue;
      const hc = (D.centro || 14) / 2; if (Math.abs(p.x - B.x) > hc + 0.5 || Math.abs(p.z - B.z) > hc + 0.5) continue;
      const fr = D.bau || D.frente; if (!fr) continue;
      const L = [{ x: fr.x + 1.6, z: fr.z + 1.3 }, { x: B.x + 1.6, z: B.z + hc - 1 }, { x: B.x + 1, z: B.z + hc + 1.5 }, ...c.estrada.map((e) => ({ x: e[0], z: e[1] }))];
      // como o A* do app: entra na linha pelo ponto mais perto e segue até a ponta de fora
      let i0 = 0; for (let i = 1; i < L.length; i++) if (Math.hypot(L[i].x - p.x, L[i].z - p.z) < Math.hypot(L[i0].x - p.x, L[i0].z - p.z)) i0 = i;
      return { k: B.k, pontos: L.slice(i0) };
    }
    return null;
  },
  // a área da base onde o lote 1 (do líder) também constrói (shared/simulacao.js naAreaBase): dentro da paliçada (1 m de
  // folga), sem o salão, as torres e os enfeites (sol) e sem o corredor do portão (só a faixa de lado por onde o "Ir" passa, x+0,9 a x+2,5: André 2026-11-24 não conseguia pôr o baú na frente da casa, no meio)
  areaBase(L) {
    const B = L?.def?.baseK && /_1$/.test(L.def.id) && this.basesCla?.[L.def.baseK]; if (!B) return null;
    const D = this.basesDesenho?.[B.k]; if (!D) return null;
    // a base virou cidade (André 2026-12-18: "a cidade é meu lote... posso fazer o que eu quiser na cidade"): o dono
    // constrói casa, móveis, horta, cerca e torre em qualquer ponto da terra da cidade (o círculo do raio da Era), menos em
    // cima da Casa do Governador, do Baú e da Mesa do Clã e dos prédios da cidade (prontos ou em obra)
    const raio = raioCidade(B), caixaRet = (R, f = 0.3) => ({ x: (R.x0 + R.x1) / 2, z: (R.z0 + R.z1) / 2, cos: 1, sen: 0, hw: (R.x1 - R.x0) / 2 + f, hd: (R.z1 - R.z0) / 2 + f });
    const F = null, pr = (B.cidade?.pr || []).map((p) => retPredio(B.x, B.z, p)).filter(Boolean);
    // a Casa do Governador pronta (de entrar) tem o salão de baixo livre para decorar (CIDADE.governador.dentro.decorar):
    // bloqueia só o resto do retângulo dela (as 4 faixas em volta do salão), a porta e o canto do Intendente; o piso de
    // tábuas (sol piso) não bloqueia, e as paredes e os móveis da casa já estão em D.sol
    const G = CIDADE.governador, dec = !B.cidade?.gov && G.dentro?.decorar, gv = retGovernador(B.x, B.z);
    const rets = dec ? [...retsMenos(gv, { x0: B.x + dec.ret[0], z0: B.z + dec.ret[1], x1: B.x + dec.ret[2], z1: B.z + dec.ret[3] }), ...dec.fora.map(([a, b, c, d]) => ({ x0: B.x + a, z0: B.z + b, x1: B.x + c, z1: B.z + d }))] : [gv];
    const sol = [...(D.sol || []).filter((o) => !o.piso), ...rets.map((R) => caixaRet(R, 0)), ...(F ? [caixaRet(F, 0)] : []), ...pr.map((R) => caixaRet(R))];
    return { x0: B.x - raio, z0: B.z - raio, x1: B.x + raio, z1: B.z + raio, livre: null, sol, cx: B.x, cz: B.z, raio, cidade: 1 };
  },
  // a mesma área para o app (godot-prototipo/construcao.gd): [x0, z0, x1, z1], o corredor e as caixas [x, z, cos, sen, hw, hd]
  areaBaseApp(L) {
    const A = this.areaBase(L); if (!A) return null;
    const r = (v) => Math.round(v * 100) / 100;
    return { ret: [A.x0, A.z0, A.x1, A.z1], livre: A.livre, sol: A.sol.map((o) => [o.x, o.z, r(o.cos), r(o.sen), r(o.hw), r(o.hd)]), ...(A.raio ? { c: [A.cx, A.cz], raio: A.raio } : {}) };
  },
  avisarBases() {
    if (this._basesAdiadas) { this._basesAdiadas.n++; return; } // dentro de juntarAvisosBases: um aviso só no fim
    this.refazerBases();
    this.refazerSolidosLotes();
    for (const L of this.lotes.values()) if (L.def.baseK && /_1$/.test(L.def.id)) this.avisarLote(L); // a área da base muda com o nível e o lugar
    this.enviarBasesMudadas();
    this.salvarBases();
  },
  // junta os avisos de bases de um bloco num só (André 2026-12-22, boss: passo de 783 ms no servidor e 1,6 s no app; na
  // virada da hora cada cidade com farm chamava avisarBases, e cada chamada refazia e gravava TODAS as bases e mandava o
  // aviso para todo app). O que muda é só quando: o mesmo aviso, uma vez, no fim do bloco
  juntarAvisosBases(fn) {
    if (this._basesAdiadas) return fn();
    this._basesAdiadas = { n: 0, d: 0 };
    let n = 0, d = 0;
    try { return fn(); } finally { ({ n, d } = this._basesAdiadas); this._basesAdiadas = null; if (n) this.avisarBases(); else if (d) this.avisarBasesDado(); }
  },
  // só um número do desenho mudou (o farm guardado num prédio da cidade, cid.fm): manda as bases que mudaram e grava, sem
  // refazer o desenho, os sólidos e os lotes de todas as bases nem avisar o lote 1 de cada uma (André 2026-12-23: "coletar os
  // itens da Farm pedreira e madeireira da vila tá dando uma lagg absurdo"; o Poco remontava a cidade a cada colheita)
  avisarBasesDado() {
    if (this._basesAdiadas) { this._basesAdiadas.d++; return; }
    this.enviarBasesMudadas();
    this.salvarBases();
  },
  // ---------- taxa ----------
  taxaBaseNpc(B) { return CIDADE.semTaxa ? 0 : nivelBase(B.nv).taxa | 0; }, // a taxa da semana (contas do cofre do clã bot, shared/cla.js)
  semanasBase(B) { if (CIDADE.semTaxa) return 0; return Math.max(0, Math.floor((Date.now() - (B.taxa || Date.now())) / CLA.semana)); },
  baseTravada(B) { return !!B && this.semanasBase(B) >= B_().taxaTrava; },
  // paga as semanas que venceram com o ouro que tiver (cofre do clã do jogador, ouro do líder bot)
  pagarBase(B, pegar) {
    let n = 0;
    while (this.semanasBase(B) > 0 && pegar(nivelBase(B.nv).taxa)) { B.taxa += CLA.semana; n++; }
    if (n) this.salvarBases();
    return n;
  },
  // o lote (da base) do líder está travado pela taxa atrasada
  loteBaseTravado(L, aviso) {
    const B = L?.def?.baseK && this.basesCla?.[L.def.baseK]; if (!B || !this.baseTravada(B)) return false;
    aviso(`Taxa do clã atrasada (${this.semanasBase(B) * nivelBase(B.nv).taxa} de ouro): deposite no cofre do clã para construir e plantar`);
    return true;
  },
  // ---------- fundar (pedido do painel do Clã: { acao: 'base' }) ----------
  // onde: { x, z } escolhido no mapa (André 2026-11-22: "qd clicar criar base abre o mapa... a gente só move a marca e
  // escolhe"; longe também, mas só onde a névoa já abriu); sem: onde o líder está
  fundarBase(j, aviso, onde = null) {
    const c = j.prog.cla; if (!c) return aviso('Funde o seu clã primeiro');
    if (j.morto || j.criando) return;
    const k = this.chaveBase(j); if (!k) return;
    if (this.basesCla[k]) { const B = this.basesCla[k]; return aviso(`A base do clã ${c.n} já fica em ${B.x}, ${B.z}`); }
    const { x, z } = this.lugarPedidoBase(j, onde), raca = this.racaDe(j);
    const motivo = this.motivoLugarBase(j, x, z, raca, Object.values(this.basesCla)); if (motivo) return aviso(motivo);
    if (this.basesGuardadas?.[k]) { // a cidade recolhida volta inteira, de graça
      const G = this.recolocarBase(k, x, z); G.nv = c.nv || 1; G.n = c.n;
      this.logCla(c, `Cidade recolocada em ${x}, ${z}`);
      this.avisarBases();
      aviso(`Sua cidade voltou montada em ${x}, ${z}, de graça`);
      const L = this.loteDaConta(j.conta) || this.loteDaBase(G, 1, j.conta, j.nome);
      if (L) { this.evento({ t: 'meuLote', para: j.id, lote: L.def.id }); this.avisarLote(L); }
      return this.avisarProg(j);
    }
    const B = { k, x, z, raca, n: c.n, dono: j.conta, nomeDono: j.nome, nv: c.nv || 1, taxa: Date.now(), c: Date.now(), donos: {} };
    this.basesCla[k] = B;
    this.novaCidadeObra?.(B); // a Casa do Governador nasce em obra (shared/cidade.js)
    this.distribuirLotes(B, c.m.map((m) => ({ id: m.id, nome: m.nome })));
    this.logCla(c, `Base fundada em ${x}, ${z}`);
    this.refazerBases();
    const lote = this.loteDaBase(B, 1, j.conta, j.nome);
    aviso(`Cidade do clã ${c.n} fundada! Entregue o material na obra da Casa do Governador (toque nela)`);
    if (lote) { this.evento({ t: 'meuLote', para: j.id, lote: lote.def.id }); this.avisarLote(lote); }
    this.avisarBases();
    this.historia?.(j, 'base'); // missão "A base do clã" (André 2026-11-23)
    this.avisarProg(j);
  },
  // a prévia (modo de escolher o lugar no app): pode fundar onde o líder está agora? (o mesmo motivoBase de fundarBase)
  verLugarBase(j, onde = null) {
    if (!j.prog.cla) return;
    const { x, z } = this.lugarPedidoBase(j, onde), k = this.chaveBase(j);
    const motivo = this.basesCla[k] && !onde?.mudar ? 'O clã já tem base' : this.motivoLugarBase(j, x, z, this.racaDe(j), Object.values(this.basesCla).filter((B) => B.k !== k));
    this.evento({ t: 'baseVer', para: j.id, x, z, raio: raioReserva(x, z), ok: !motivo, motivo: motivo || '', ...(this.basesGuardadas?.[k] ? { rec: 1 } : {}) });
  },
  // realocar a base (André 2026-11-22: "uma realocação free e as próximas uma boa quantia e cooldown pra ninguém ficar
  // explorando"): a 1ª é grátis; depois CLA.base.mudar.ouro do cofre do clã e só a cada CLA.base.mudar.dias. Tudo vai
  // junto: o salão, os lotes com as peças, a horta e os baús (só desloca; nada sai).
  moverBase(j, aviso, onde) {
    const c = j.prog.cla, B = this.baseDe(j); if (!c || !B) return aviso('O clã ainda não tem base');
    if (j.morto || j.criando) return;
    const M = B_().mudar, dia = 86400000, n = B.mudou | 0, livre = (B.livres | 0) > 0, hoje = this.mudarLivreHoje(j); // livres: mudanças grátis dadas à mão (André 2026-11-23, para testes: "só dessa vez")
    if (n > 0 && !livre && !hoje && B.mudouEm && Date.now() - B.mudouEm < M.dias * dia) {
      const falta = M.dias * dia - (Date.now() - B.mudouEm), d = Math.floor(falta / dia), h = Math.ceil((falta % dia) / 3600000);
      return aviso(`A base só pode mudar de novo em ${d ? d + ' d ' : ''}${h} h`);
    }
    const { x, z } = this.lugarPedidoBase(j, onde);
    if (x === B.x && z === B.z) return;
    const motivo = this.motivoLugarBase(j, x, z, B.raca, Object.values(this.basesCla).filter((o) => o.k !== B.k)); if (motivo) return aviso(motivo);
    const custo = n > 0 && !livre && !hoje ? M.ouro : 0;
    if (custo && (c.cofre | 0) < custo) return aviso(`Mudar a base custa ${custo} de ouro do cofre do clã (tem ${c.cofre | 0})`);
    c.cofre = (c.cofre | 0) - custo;
    this.deslocarBase(B, x, z);
    if (hoje) { /* hoje: não gasta grátis nem põe espera */ } else if (n > 0 && livre) B.livres = (B.livres | 0) - 1; else { B.mudou = n + 1; B.mudouEm = Date.now(); }
    if (!B.livres) delete B.livres;
    this.logCla(c, `Base mudou para ${x}, ${z}` + (custo ? ` (${custo} de ouro)` : ' (grátis)'), custo ? -custo : 0);
    this.refazerSolidosLotes?.();
    this.avisarBases();
    aviso(`Base do clã mudou para ${x}, ${z}` + (custo ? `: ${custo} de ouro do cofre` : ': esta foi grátis') + (B.livres > 0 ? `. Ainda tem ${B.livres} grátis` : `. A próxima custa ${M.ouro} de ouro e só depois de ${M.dias} dias`));
    j.progSujo = true; this.avisarProg(j);
  },
  // leva a base inteira para (x, z): os lotes com as peças e a horta (só desloca; nada sai). Jogador (moverBase) e clã bot
  // (a cidade indo para a zona de risco, shared/cidade.js) usam a mesma conta
  deslocarBase(B, x, z) {
    const dx = x - B.x, dz = z - B.z;
    for (const L of [...this.lotes.values()]) {
      if (L.def.baseK !== B.k) continue;
      L.def.x0 += dx; L.def.x1 += dx; L.def.z0 += dz; L.def.z1 += dz;
      for (const p of L.pecas) { p.x += dx; p.z += dz; }
      const h = {}; for (const [k, t] of Object.entries(L.horta || {})) { const [i, kk] = k.split(',').map(Number); h[`${i + dx},${kk + dz}`] = t; }
      L.horta = h;
      this.evento({ t: 'lote', lote: L.def.id, dono: null }); // o app tira do lugar velho e monta no novo
      this.avisarLote(L);
    }
    for (const o of this.packsChao || []) if (o.fica && o.bk === B.k) { o.x += dx; o.z += dz; } // os packs em cima dos paletes vão junto
    B.x = x; B.z = z;
    this.refazerChaoBases(); // o chão já nivelado no lugar novo, antes de conferir os prédios
    this.tirarDaEstrada?.(B, true); // o prédio que não cabe no terreno novo (estrada, água, pedra, veio, chão torto) se ajeita
    this.mudarArvoresDaCidade?.(B, dx, dz); // as árvores plantadas na terra dela também vão (André 2026-12-26)
  },
  lugarPedidoBase(j, onde) {
    const ok = onde && Number.isFinite(+onde.x) && Number.isFinite(+onde.z) && Math.abs(+onde.x) < 5000 && Math.abs(+onde.z) < 5000;
    return ok ? { x: Math.round(+onde.x), z: Math.round(+onde.z) } : { x: Math.round(j.x), z: Math.round(j.z) };
  },
  motivoLugarBase(j, x, z, raca, outras) {
    // a base do jogador só onde a névoa já abriu para ele (BASE_NEVOA.trava; André 2026-12-03: "mesmo que tenha névoa aí, não
    // vou poder ir pra base"). No Nv 1 a área até o Nv 30 já está aberta (NEVOA_ABERTA)
    if (BASE_NEVOA.trava && zonaFechadaEm(j.prog, x, z)) return 'Essa região ainda está na névoa: abra ela pela história primeiro';
    const zona = motivoZonaCidade(j.prog?.cla?.nv, x, z); if (zona) return zona; // cidade evoluída só em área PvP (shared/cidade.js)
    return motivoBase(x, z, raca, outras);
  },
  // cria o lote i da base para a conta (só se ela ainda não tem terreno: um terreno por pessoa)
  loteDaBase(B, i, conta, nome) {
    if (this.loteDaConta(conta)) return null;
    const D = this.basesDesenho[B.k], l = D?.lotes.find((o) => o.i === i); if (!l) return null;
    const lid = 'q' + B.k.slice(0, 20) + '_' + i, R = { x0: l.x0, z0: l.z0, x1: l.x1, z1: l.z1 };
    if (this.aoComprarLote && !this.aoComprarLote(lid, conta, nome, R)) return null;
    const L = { def: { id: lid, nome: `Lote ${i} da base`, ...R, baseK: B.k }, dono: conta, nomeDono: nome, pecas: [], horta: {}, prox: 1, taxa: null };
    this.lotesSoltos?.delete(lid);
    this.lotes.set(lid, L);
    this.lotesMudados.add(lid);
    const j = [...this.jogadores.values()].find((o) => !o.bot && o.conta === conta);
    if (j && this.devolucoes?.[conta]) this.entregarDevolucao(j); // os baús da casa antiga vêm para cá
    return L;
  },
  // os lotes 2 em diante são dos membros (André 2026-11-22: "os lotes vão ser sempre tipo lote particular dos bots...
  // nível 2, o lote do primeiro bot que entrar"; "sorteia os terrenos lá para cada um"): quem saiu perde o lote; na
  // primeira vez os que já estavam no clã são sorteados; depois, quem entra pega o próximo lote livre, na ordem.
  // membros: [{ id, nome }] na ordem em que entraram. Devolve true se mudou.
  distribuirLotes(B, membros) {
    const N = { lotes: 1 }, donos = B.donos ||= {}, ids = new Set(membros.map((o) => o.id));
    let mudou = false;
    for (const [i, o] of Object.entries(donos)) if (!ids.has(o.id) || +i > N.lotes) { delete donos[i]; this.soltarLoteBase?.(B, i); mudou = true; }
    const tem = new Set(Object.values(donos).map((o) => o.id));
    let fila = membros.filter((o) => !tem.has(o.id));
    if (!B.sorteou && fila.length) { fila = [...fila].sort(() => Math.random() - 0.5); B.sorteou = 1; mudou = true; }
    for (let i = 2; i <= N.lotes && fila.length; i++) if (!donos[i]) { const o = fila.shift(); donos[i] = { id: o.id, nome: o.nome }; mudou = true; }
    for (const [i, o] of Object.entries(donos)) { const m = membros.find((q) => q.id === o.id); if (m && m.nome !== o.nome) { o.nome = m.nome; mudou = true; } }
    return mudou;
  },
  // o lote i da base perdeu o dono bot (recruta dispensado, foi embora ou a base desceu de nível): a casa dele sai e o lote
  // fica livre para o próximo (André 2026-11-23: todo bot constrói a casa no lote dele, NPC_CASA_BASE)
  soltarLoteBase(B, i) {
    const L = this.lotes?.get('q' + B.k.slice(0, 20) + '_' + i);
    if (L && /^[ar]:/.test(String(L.dono))) { this.soltarLoteBot(L); this.refazerSolidosLotes?.(); }
  },
  // o clã do jogador mudou (nível, recruta entrou ou saiu): a base acompanha
  baseDoClaMudou(j) {
    const B = this.baseDe(j), c = j?.prog?.cla; if (!B || !c) return;
    let mudou = false;
    if (B.nv !== (c.nv || 1)) { B.nv = c.nv || 1; mudou = true; /* a terra da cidade cresceu: o platô (chão nivelado) cresce junto (refazerChaoBases) */ this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); }
    if (B.n !== c.n) { B.n = c.n; mudou = true; }
    if (B.nomeDono !== j.nome) { B.nomeDono = j.nome; mudou = true; }
    if (this.distribuirLotes(B, c.m.map((m) => ({ id: m.id, nome: m.nome })))) mudou = true;
    if (mudou) this.avisarBases();
  },
  // o que o painel do Clã mostra da base (null: ainda não fundou)
  baseInfo(j) { const I = this.baseInfoDe(this.baseDe(j), j.nome); if (I && this.mudarLivreHoje(j)) { I.mudar = 0; I.mudarEm = 0; } return I; },
  mudarLivreHoje(j) { return !!j?.testador && Date.now() < MUDAR_BASE_LIVRE.ate; }, // grátis e sem espera só hoje, só a conta do André (MUDAR_BASE_LIVRE)
  // a base B no formato da aba Clã (o jogador; e o líder bot no "Ver clãs" do André, shared/cla.js claInfoBot)
  baseInfoDe(B, nomeLider) {
    if (!B) return null;
    const N = nivelBase(B.nv), D = this.basesDesenho?.[B.k], sem = this.semanasBase(B);
    return { x: B.x, z: B.z, nv: B.nv, taxa: CIDADE.semTaxa ? 0 : N.taxa, atraso: sem, devendo: sem * N.taxa, trava: this.baseTravada(B) ? 1 : 0,
      prox: Math.max(0, B.taxa + CLA.semana - Date.now()), centro: N.centro, raio: N.raio, mudar: (B.mudou | 0) && !(B.livres > 0) ? B_().mudar.ouro : 0, livres: B.livres | 0, mudarEm: (B.mudou | 0) && !(B.livres > 0) && B.mudouEm ? Math.max(0, B.mudouEm + B_().mudar.dias * 86400000 - Date.now()) : 0,
      lotes: (D?.lotes || []).map((l) => ({ i: l.i, dono: l.i === 1 ? nomeLider : B.donos?.[l.i]?.nome || '' })), cidade: this.cidadeInfo?.(B) || null };
  },
  // ---------- o Baú do Clã do salão e a forja ----------
  pertoBauBase(j) {
    const b = this.bauBase(this.baseDe(j));
    return !!b && Math.hypot(b.x - j.x, b.z - j.z) <= B_().bauPerto;
  },
  // onde está o Baú do Clã da base: o da porta do salão ou, depois de recolhido, a peça bau_cla que o líder pôs no lote 1
  bauBase(B) {
    const D = B && this.basesDesenho?.[B.k]; if (!D) return null;
    if (D.bau) return D.bau;
    const p = this.lotes?.get('q' + B.k.slice(0, 20) + '_1')?.pecas.find((o) => o.k === 'bau_cla');
    return p ? { x: p.x, z: p.z } : null;
  },
  // onde está a Mesa do Clã da base: a da frente do salão ou, recolhida, a peça mesa_cla do lote 1 ({ x, z, ry, y })
  mesaBase(B) {
    const D = B && this.basesDesenho?.[B.k]; if (!D) return null;
    if (D.mesa) return D.mesa;
    // na cidade, a mesa da Taverna pronta (CIDADE.mesaNaTaverna; a peça mesa_cla de CIDADE.predios.taverna.dentro, y = o piso)
    if (B.cidade && CIDADE.mesaNaTaverna) { const t = D.pecas?.find((o) => o.m === 'mesas_bar' || o.m === 'mesa_cla'); return t ? { x: t.x, z: t.z, ry: t.ry, y: t.y, tav: 1, ...(t.m === 'mesas_bar' ? { bar: 1 } : {}) } : null; }
    const p = this.lotes?.get('q' + B.k.slice(0, 20) + '_1')?.pecas.find((o) => o.k === 'mesa_cla');
    if (!p) return null;
    // y: o chão onde a mesa está, com a fundação embaixo (André 2026-11-25: "vou poder pôr a fundação por baixo da mesa"):
    // a altura do lugar da cabeceira (fora do tampo, que é sólido); o app põe a comida e os pratos em cima daí
    const ry = r2(((p.r | 0) & 3) * Math.PI / 2), cx = p.x + Math.cos(ry) * JANTAR.lugares[0][0], cz = p.z - Math.sin(ry) * JANTAR.lugares[0][0];
    return { x: p.x, z: p.z, ry, y: r2(this.terreno ? this.terreno.altura(cx, cz) : 0), peca: p.id };
  },
  // o líder recolhe a mesa da frente do salão: vira a peça mesa_cla na mochila (põe onde quiser na base, como o baú)
  recolherMesaBase(j, aviso) {
    // na cidade também (André 2026-12-18: "preciso poder remover ou mudar de lugar a mesa de jantar do clã")
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k]; if (!D?.mesa) return aviso(B?.cidade && CIDADE.mesaNaTaverna ? 'A Mesa do Clã fica na Taverna' : 'Essa mesa já foi recolhida');
    if (this.jantares?.has(B.k)) return aviso('Termine o jantar antes de mudar a mesa de lugar');
    if (Math.hypot(D.mesa.x - j.x, D.mesa.z - j.z) > JANTAR.perto) return aviso('Chegue perto da Mesa do Clã');
    const prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
    if (!guardar(prova, { k: 'obra_mesa_cla', n: 1 })) return aviso('Mochila cheia: a mesa não cabe');
    j.prog.mochila = prova;
    B.mesaSolta = 1;
    this.avisarBases();
    this.avisarProg(j);
    aviso('Mesa do Clã recolhida: está na mochila. Ponha onde quiser na cidade (martelo, Móveis)');
  },
  // ---------- dentro da área do próprio clã (André 2026-12-03) ----------
  // "Quando eu tô dentro do clã, tudo que tiver no Baú do Clã eu consigo craftar, mexer nos fornos... e a opção Criar também,
  // mesmo que não seja na bancada; mas tem que estar dentro do clã." Área = o centro do nível de agora + os lotes abertos.
  // Vale igual para jogador e bot (recruta, membro e líder de clã bot).
  // André 2026-12-03 (depois): o Criar que não pede estação vale em qualquer lugar da base; o que é feito NA bancada/bigorna/
  // fogão continua só colado nela (estacaoPerto de sempre). Só o Baú do Clã é que vale na base toda.
  // Devolve { B: a base, K: o clã para bauDoCla } ou null.
  dentroDaBaseCla(j) {
    if (!j || j.robo || j.morto) return null;
    let B = null, K = null;
    if (!j.bot) { if (j.conta == null) return null; B = this.baseDe(j); K = { conta: j.conta }; }
    else {
      K = claDoBot(this, this.amigoIaDe?.(j)); if (!K) return null; // todo bot igual (shared/regra-bot.js)
      B = baseDoClaBot(this, K);
    }
    const D = B && this.basesDesenho?.[B.k]; if (!D) return null;
    const hc = D.centro / 2, x = j.x, z = j.z;
    const dentro = (Math.abs(x - B.x) <= hc && Math.abs(z - B.z) <= hc) || (D.lotes || []).some((L) => x >= L.x0 && x <= L.x1 && z >= L.z0 && z <= L.z1);
    return dentro ? { B, K } : null;
  },
  fornalhaBasePerto(j) {
    const B = this.baseDe(j), D = B && this.basesDesenho?.[B.k];
    return D?.forja && Math.hypot(D.forja.fx - j.x, D.forja.fz - j.z) <= B_().forjaPerto ? { id: 'base_fornalha', k: 'fornalha', nome: 'Fornalha do clã', x: D.forja.fx, z: D.forja.fz, base: B.k } : null;
  },
  // a base cuja forja vale para ele: a do clã dele. Bot não tem baseDe (simulado de guerra 26/12: a bigorna e a bancada da
  // cidade nunca valiam para bot, e só sobravam as 2 bigornas das vilas, a 850 m da cidade da Geada)
  baseDaForja(j) { return j.bot ? baseDoClaBot(this, claDoBot(this, this.amigoIaDe?.(j))) : this.baseDe(j); },
  bancadaBasePerto(j) { // a bancada da forja da base do clã (André 2026-12-01: fornalha, bigorna e bancada num objeto só)
    const B = this.baseDaForja(j), D = B && this.basesDesenho?.[B.k];
    return D?.forja?.bx != null && Math.hypot(D.forja.bx - j.x, D.forja.bz - j.z) <= B_().forjaPerto + 0.6 ? { x: D.forja.bx, z: D.forja.bz, k: 'bancada', base: B.k } : null;
  },
  forjaBasePerto(j) {
    const B = this.baseDaForja(j), D = B && this.basesDesenho?.[B.k];
    return D?.forja && Math.hypot(D.forja.x - j.x, D.forja.z - j.z) <= B_().forjaPerto ? { x: D.forja.x, z: D.forja.z, k: 'bigorna', base: B.k } : null;
  },
  // ---------- as casas de antes voltam para o dono (André 2026-11-22: "Tudo pode remover as casas") ----------
  // Cada terreno de jogador fora da base sai do mapa. O dono recebe o preço do terreno em ouro e as peças na mochila
  // (obra_ de cada uma) e o que estava na fornalha; o baú particular, o Baú do Clã e o nível do baú passam para o lote 1
  // da base dele quando ela existir (até lá ficam guardados). Quem está fora do jogo recebe ao entrar (tabela mundo
  // 'devolucoes'). Os terrenos dos bots (Cecília, Dario) também saem (André 2026-11-22: "Não vai existir mais casa de bot
  // nenhum... todo mundo vai ter uma base"): o progresso deles (L.amiga) vai para a tabela mundo e a casa nasce de novo
  // no lote deles na base do clã bot.
  resetTerrenos() {
    const bots = new Set([...AMIGOS_VIRTUAIS, ...RIVAIS].map((d) => d.conta).filter(Boolean));
    let n = 0;
    for (const L of [...this.lotes.values()]) {
      if (!L.dono || L.def.baseK) continue;
      if (bots.has(L.dono) || /^[ar]:/.test(String(L.dono))) { this.soltarLoteBot(L); n++; continue; }
      this.devolverTerreno(L); n++;
    }
    if (n) this.refazerSolidosLotes();
    return n;
  },
  soltarLoteBot(L) {
    const d = [...AMIGOS_VIRTUAIS, ...RIVAIS].find((o) => o.conta === L.dono);
    if (d && L.amiga?.prog) { (this.npcSalvos ||= new Map()).set(d.id, L.amiga); (this.npcsMudados ||= new Set()).add(d.id); }
    this.lotes.delete(L.def.id); this.lotesMudados.delete(L.def.id); this.lotesSoltos.add(L.def.id);
    this.evento({ t: 'lote', lote: L.def.id, dono: null });
  },
  devolverTerreno(L) {
    const conta = L.dono, D = (this.devolucoes ||= {})[conta] ||= { ouro: 0, itens: [] };
    D.ouro += precoTerreno(L.def.x1 - L.def.x0, L.def.z1 - L.def.z0);
    for (const p of L.pecas) D.itens.push({ k: 'obra_' + p.k, n: 1 });
    for (const F of Object.values(L.fornos || {})) for (const o of [F?.comb, F?.ent, F?.sai]) if (o?.k && o.n > 0) D.itens.push({ k: o.k, n: o.n });
    const junta = (a, b) => [...(a || []), ...(b || []).filter(Boolean)];
    if (L.bau?.some(Boolean)) D.bau = junta(D.bau, L.bau);
    if (L.bauCla?.some(Boolean)) D.bauCla = junta(D.bauCla, L.bauCla);
    if (L.bauNv) D.bauNv = Math.max(D.bauNv | 0, L.bauNv);
    for (const B of Object.values(L.baus || {})) { // baús independentes (2026-11-27): tudo vai junto, o maior tamanho também
      if (B.it?.some(Boolean)) D.bau = junta(D.bau, B.it);
      if (B.nv) D.bauNv = Math.max(D.bauNv | 0, B.nv);
    }
    D.texto = 'A sua casa antiga foi devolvida (agora a casa fica na base do clã)';
    this.lotes.delete(L.def.id); this.lotesMudados.delete(L.def.id); this.lotesSoltos.add(L.def.id);
    this.evento({ t: 'lote', lote: L.def.id, dono: null });
    const j = [...this.jogadores.values()].find((o) => !o.bot && o.conta === conta);
    if (j) { this.evento({ t: 'meuLote', para: j.id, lote: '' }); this.entregarDevolucao(j); }
    this.salvarDevolucoes();
  },
  salvarDevolucoes() { if (this.aoDevolucoes) this.aoDevolucoes(this.devolucoes || {}); },
  carregarDevolucoes(est) { this.devolucoes = est && typeof est === 'object' ? est : {}; },
  // entrega o que dá: ouro e itens na mochila (o resto espera espaço); baús vão para o lote da base
  entregarDevolucao(j) {
    const D = this.devolucoes?.[j?.conta]; if (!D || j.bot) return;
    const p = j.prog, msg = [];
    if (D.ouro > 0) { p.ouro = (p.ouro | 0) + D.ouro; this.caixa?.(j, 'terrenoVolta', D.ouro); msg.push(`${D.ouro} de ouro`); D.ouro = 0; }
    const sobra = [];
    for (const o of D.itens || []) if (!guardar(p.mochila, { ...o })) sobra.push(o);
    if ((D.itens || []).length > sobra.length) msg.push('as peças na mochila');
    D.itens = sobra;
    const L = this.loteDaConta(j.conta);
    if (L?.def.baseK && (D.bau || D.bauCla || D.bauNv)) {
      if (D.bauNv) L.bauNv = Math.max(L.bauNv | 0, Math.min(BAU.niveis.length - 1, D.bauNv));
      const encher = (lista, n) => { const b = Array.from({ length: n }, (_, i) => (lista?.[i] ? { ...lista[i] } : null)); return b; };
      if (D.bau) { const b = encher(L.bau, bauLugares(L.bauNv | 0)), resto = []; for (const o of D.bau) if (!guardar(b, { ...o })) resto.push(o); L.bau = b; D.bau = resto.length ? resto : null; }
      this.arrumarBausLote?.(L); // vai para o baú mais antigo do lote (shared/simulacao.js arrumarBaus)
      if (D.bauCla) { const b = encher(L.bauCla, Math.max(CLA.bauCla, L.bauCla?.length | 0)), resto = []; for (const o of D.bauCla) if (!guardar(b, { ...o })) resto.push(o); L.bauCla = b; D.bauCla = resto.length ? resto : null; }
      D.bauNv = 0; this.lotesMudados.add(L.def.id);
      msg.push('os baús no lote da base');
    }
    if (msg.length) this.evento({ t: 'aviso', para: j.id, texto: `${D.texto || 'Devolução'}: ${msg.join(', ')}` + (sobra.length ? `. Mochila cheia: ${sobra.length} peças esperam espaço` : '') + (D.bau || D.bauCla ? '. Os baús esperam o lote 1 da sua base' : '') });
    if (!D.ouro && !D.itens.length && !D.bau && !D.bauCla && !D.bauNv) delete this.devolucoes[j.conta];
    this.avisarProg(j);
    this.salvarDevolucoes();
  },
  // ---------- clãs bot: o líder funda a base em volta da vila da raça e paga a taxa ----------
  passoBasesNpc() {
    this.basesCla ||= {};
    let mudou = false, era = false;
    for (const C of CLAS_NPC) {
      const k = 'n' + C.id, E = this.clasNpc?.[C.id]; if (!E) continue;
      let B = this.basesCla[k];
      if (!B) {
        // acima da Aldeia só na zona de risco (motivoZonaCidade); a cidade recolhida volta inteira. Sem lugar: tenta de hora em hora
        const G = this.basesGuardadas?.[k], casa = RACAS[C.raca]?.casa || (C.raca === 'chama' ? { x: -6, z: 1 } : { x: 73, z: 559 }), outras = Object.values(this.basesCla);
        if ((this._semLugarNpc ||= {})[k] > Date.now()) continue;
        const p = (E.nv | 0) > CIDADE.seguraAteEra ? lugarRisco(casa.x, casa.z, C.raca, outras) : acharLugarBase(casa.x, casa.z, C.raca, outras);
        if (!p) { this._semLugarNpc[k] = Date.now() + 3600e3; continue; }
        if (G) { this.recolocarBase(k, p.x, p.z).nv = E.nv || 1; if (E.log) this.logCla(E, `A cidade voltou para o chão (${p.x}, ${p.z})`, 0); mudou = true; continue; }
        const nomeL = this.amigosIa?.find((x) => x.AMIGA.id === C.lider)?.AMIGA.nome || C.lider;
        B = this.basesCla[k] = { k, x: p.x, z: p.z, raca: C.raca, n: C.n, dono: 'npc:' + C.lider, nomeDono: nomeL, nv: E.nv || 1, taxa: Date.now(), c: Date.now(), donos: {} };
        this.novaCidadeObra?.(B); // a Casa do Governador nasce em obra (o líder bot entrega do baú)
        mudou = true;
      }
      if (B.nv !== (E.nv || 1)) { B.nv = E.nv || 1; mudou = true; era = true; }
      const nome = (id) => this.amigosIa?.find((x) => x.AMIGA.id === id)?.AMIGA.nome || id;
      if (this.distribuirLotes(B, [...fixosNpc(C, E).map((id) => ({ id, nome: nome(id) })), ...E.m.map((m) => ({ id: m.id, nome: m.nome }))])) mudou = true;
      const L = this.liderNpc?.(C);
      if (L && this.pagarBase(B, (v) => (this.pagarCofreNpc ? this.pagarCofreNpc(E, L, v) : (L.prog.ouro | 0) >= v && !!(L.prog.ouro -= v, 1)))) mudou = true; // do cofre do clã primeiro (André 2026-12-01)
    }
    if (era) { this.refazerBases(); if (this.terreno) this.refazerSolidosLotes?.(); } // a terra da cidade cresceu: o platô cresce junto
    // a casa da Cecília e do Dario no lote deles da base (cria o lote quando a base e o lugar dele existem)
    if (mudou) this.avisarBases();
    for (const a of this.amigosIa || []) if ((a.AMIGA.terreno || (NPC_CASA_BASE.ligado && a.amiga && a.fazTarefasDef?.())) && !a.loteDaAmiga()) a.loteDaAmiga(true); // e todo bot de clã no mundo (NPC_CASA_BASE)
  },
};
