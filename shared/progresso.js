// Progressão do herói (ideia do Quimera): nível e XP, atributos, habilidades que sobem de nível com o uso e 6 botões
// escolhidos no menu do personagem. Quem guarda e decide é o servidor (Simulacao + conta); o app só mostra.
import { fichaJogadorValida, JANTAR, LOJA_PVP_REGRAS } from './dados.js';
import { LORE, lorePartes, A, HORTA, ITENS, RARIDADES, LUGARES, MOCHILA, MOCHILA_PAGINAS, CONJUNTO, CONJUNTO_CRITICO, VENDA_EQUIP, VENDA_TOMO, ROMANO, ESTAMINA, VIGOR, PROFISSOES, PROF_MAX, MERCADOR, RARIDADE_CRIAR, VOLTA_VILA, REGEN, MORTE, DIA, CAMA, REFORCO, DANO_ARMA, ORGANIZAR, TOTENS, ESTACOES_PUBLICAS, TITULOS, PATENTE, COMBATE_TESTE } from './dados.js';
import { packValido, carrinhoValido, navioValido } from './transporte.js';
import { histNova, histValida } from './historia.js';
import { diariasValidas } from './diarias.js'; // missões diárias (André 2026-11-16)
import { guildaValida } from './guilda.js';
import { claValido } from './cla.js'; // clã e recrutas (André 2026-11-22) // Guilda dos Aventureiros (André 2026-11-18)

// Atributos: começam em 3; cada nível dá PONTOS_POR_NIVEL para distribuir
export const ATRIBUTOS = {
  for: { nome: 'Força', desc: 'Dano físico (espada) · +4 vida · +1 defesa' },
  des: { nome: 'Destreza', desc: '+5 estamina · +0,15% crítico · -1,3% recarga' },
  int: { nome: 'Inteligência', desc: 'Dano mágico (cajado) · +6 mana' },
  vit: { nome: 'Vitalidade', desc: '+8 vida · regeneração' },
};
export const PONTOS_POR_NIVEL = 2;
// André 2026-11-06: nível máximo 200 (era 30). Até o Nv 30 a curva é a mesma de antes; depois aperta aos poucos
// (x2,4 no Nv 100, x4,4 no Nv 200: uns 100 monstros por nível perto do 100 e 250 perto do 200).
// André 2026-11-09: o personagem não tem limite de nível ("o jogo não tem cap"). Os monstros vão até o Nv 100 e pouco;
// quem passar disso continua subindo, mas o XP cai cada vez mais quanto mais acima do bicho estiver (xpNivel abaixo).
// 9999 é só uma trava técnica contra save quebrado, ninguém chega lá.
export const NIVEL_MAX = 9999;
// Curva de XP (André 2026-11-11: "no começo é rápido, mas à medida que vou evoluindo vai ficando mais difícil e mais
// lento"). Até o Nv10 fica igual; dali em diante cada nível pede (1 + (nível - 10) / XP_ESCALA.passo) vezes o de antes,
// então a quantidade de bichos por nível cresce de verdade (antes ficava quase a mesma do Nv20 ao Nv30).
// Fórmula de antes: Math.round(16 * nivel ** 1.45 * (1 + Math.max(0, nivel - 30) / 50)).
// André 2026-11-24 (Opção 2, "quem chega no nível 100 tem que ter sofrido"): até o Nv50 nada muda; dali em diante cada
// nível pede mais um tanto, sem degrau: vezes (1 + a·d + b·d²), d = nível - 50 (x2 no 60, x4 no 75, x9 no 100).
export const XP_ESCALA = { desde: 10, passo: 50, endgame: 50, a: 0.08, b: 0.0016 };
export const xpProximo = (nivel) => {
  const d = Math.max(0, nivel - XP_ESCALA.endgame);
  return Math.round(16 * nivel ** 1.45 * (1 + Math.max(0, nivel - 30) / 50)
    * (1 + Math.max(0, nivel - XP_ESCALA.desde) / XP_ESCALA.passo) * (1 + XP_ESCALA.a * d + XP_ESCALA.b * d * d));
};
// XP por inimigo derrubado (vai para quem bateu nele ou estava perto)
export const XP_INIMIGO = { puglin: 6, imp: 8, chefe: 25, sombrio: 6, lider: 20, lobo: 7, golem: 9, maw: 10, warrok: 30, golem_pedra: 9, golem_lider: 30 };
// XP de um monstro de nível nv (campos de caça) para um herói de nível nh: sobe com o nível do bicho e cai quando o
// herói passou muito dele (NIVEL_INIMIGO em shared/dados.js)
export const xpDoInimigo = (tipo, nv, nh, N) => {
  const base = (XP_INIMIGO[tipo] || 5) * (1 + N.xp * Math.max(0, (nv || 1) - 1));
  return Math.max(1, Math.round(base * xpNivel(nv, nh, N)));
};
// Diferença de nível como no Quimera (números em NIVEL_INIMIGO de shared/dados.js). d = nível do monstro - nível do herói.
// André 2026-11-09: o corte não para no piso xpMin. Passando xpAlemDe níveis acima do bicho, cada nível a mais
// multiplica o XP por xpAlem de novo (o castigo só aumenta, sem fim). xpDoInimigo ainda garante 1 XP por bicho.
export const xpNivel = (nv, nh, N) => {
  const d = (nv || 1) - (nh || 1);
  if (d >= 2) return Math.min(N.xpMax, 1 + N.xpSobe * (d - 1));
  const f = Math.min(1, Math.max(N.xpMin, 1 - N.xpCai * (-d - 2)));
  return N.xpAlem ? f * N.xpAlem ** Math.max(0, -d - N.xpAlemDe) : f;
};
// fração da chance de drop de um bicho de nível nv para um herói de nível nh (DROP_NIVEL em shared/dados.js, André 2026-11-24)
export const fatorDropNivel = (nv, nh, valioso, D) => {
  const d = (nh || 1) - (nv || 1);
  if (d <= D.livre) return 1;
  if (valioso && d > D.valiosoAte) return 0;
  return D.chances[Math.min(D.chances.length - 1, Math.ceil((d - D.livre) / D.degrau))];
};
// monstro batendo no herói: mais forte acima, mais fraco abaixo
export const danoMonstroNivel = (nv, nh, N) => {
  const d = (nv || 1) - (nh || 1);
  return (1 + N.danoAcima * Math.max(0, d)) * (d < 0 ? Math.max(N.danoAbaixoMin, 1 - N.danoAbaixo * -d) : 1);
};
// maior pedaço da vida máxima que um golpe de monstro pode tirar
export const tetoMonstroNivel = (nv, nh, chefe, N) => {
  const d = (nv || 1) - (nh || 1);
  return (chefe ? N.tetoChefe : N.teto) * (d < 0 ? Math.max(N.danoAbaixoMin, 1 - N.danoAbaixo * -d) : 1);
};
// fração do golpe de um monstro de nível nv que a defesa do herói segura (bicho de nível alto atravessa a armadura)
export const reducaoContra = (def, nv, N) => Math.min(N.defesaMax ?? 0.8, Math.max(0, def) / (Math.max(0, def) + (N.defesaBase ?? 24) + (N.defesaNivel ?? 0) * (nv || 1)));
// herói batendo no monstro: fraco em quem está muito acima, mais forte em quem está abaixo
export const golpeHeroiNivel = (nv, nh, N) => {
  const d = (nv || 1) - (nh || 1);
  if (d > N.golpeFolga) return Math.max(N.golpeMin, 1 - N.golpeCai * (d - N.golpeFolga));
  if (d < 0) return Math.min(N.golpeMax, 1 + N.golpeSobe * -d);
  return 1;
};

// Dano da arma em % (DANO_ARMA em shared/dados.js, André 2026-11-28): bônus do atributo (3 = nada) e % da arma vestida
// (quebrada ou reforçada além do atributo: 0, igual aos outros bônus da peça)
export const bonusAtrDano = (x, D = DANO_ARMA) => D.atr * Math.max(0, Math.min(x, D.atrAte) - 3) + D.atrDepois * Math.max(0, x - D.atrAte);
export const pctArmaItem = (it, D = DANO_ARMA) => (it ? (D.pct[it.r] || 0) + D.reforco * (it.e | 0) : 0);
export function pctArma(equip, lugar, atr) {
  const it = equip?.[lugar];
  if (!it || !ITENS[it.k] || quebrado(it) || (atr && !reforcoOk(it, atr))) return 0;
  return pctArmaItem(it);
}
// Números do herói a partir do nível, dos atributos e do equipamento (nível 1 com tudo em 3 e sem nada = vida 120, mana 100, dano 10)
export function calcularStatus(p, passivas = {}) {
  const a = p.atr, n = p.nivel, eq = bonusEquip(p.equip, a, p.ct ? COMBATE_TESTE.armadura : null), ti = bonusTitulo(p); // ti: título em uso (TITULOS)
  const co = bonusComida(p); // co: buff da comida (André 2026-11-24)
  const bq = p.banq?.ate > Date.now() ? JANTAR.buff.dano : 0; // Banquete do clã: o líder que sentou no jantar (André 2026-11-25); soma com a comida
  const nivelK = 1 + (p.ct ? COMBATE_TESTE.nivel : 0.08) * (n - 1);
  // combate de teste (COMBATE_TESTE, só a conta do André com o botão ligado): arma multiplica, armadura x2
  const CT = p.ct ? COMBATE_TESTE : null;
  const multCT = (armaDano) => (CT.base + CT.arma * armaDano) / CT.ref;
  const def = (a.for + (passivas.pele_pedra ? 3 : 0) + eq.defesa) * (1 + (ti.defesa || 0) + (co.defesa || 0));
  return {
    vidaMax: Math.round((84 + (CT ? CT.vit : 8) * a.vit + (CT ? CT.forVida : 4) * a.for + (CT ? CT.nivelVida : 6) * (n - 1) + eq.vida) * (1 + (ti.vida || 0))),
    manaMax: Math.round((82 + (CT ? CT.mana : 6) * a.int + 2 * (n - 1) + eq.mana) * (passivas.mente_arcana ? 1.1 : 1)),
    // fora de combate (REGEN em shared/dados.js, números do Quimera); em luta a Simulacao aplica vidaCombate/manaCombate
    regenMana: (REGEN.mana + REGEN.manaNivel * n + REGEN.manaInt * a.int + (passivas.mente_arcana ? REGEN.manaMente : 0)) * (1 + eq.regenManaK + (co.regenMana || 0)),
    regenVida: REGEN.vida + REGEN.vidaNivel * n + REGEN.vidaVit * a.vit,
    defesa: def,
    reducao: def / (def + 24), // fração do dano que a defesa segura
    danoFisico: (CT ? 10 * nivelK * (1 + CT.atr * (a.for - 3)) * multCT(eq.danoFisico) : 10 * nivelK * (1 + bonusAtrDano(a.for) * (1 + pctArma(p.equip, 'espada', a)))) * (1 + eq.danoK + (ti.dano || 0) + (co.dano || 0) + bq),
    danoMagico: (CT ? 10 * nivelK * (1 + CT.atr * (a.int - 3)) * multCT(eq.danoMagico) : 10 * nivelK * (1 + bonusAtrDano(a.int) * (1 + pctArma(p.equip, 'cajado', a)))) * (1 + eq.danoK + (ti.dano || 0) + (co.dano || 0) + bq),
    critico: Math.min(1, 0.0455 + 0.0015 * a.des + (passivas.sorte_arcana ? 0.02 : 0) + eq.critico + (ti.critico || 0) + (co.critico || 0)),
    danoCritico: eq.danoCritico, // somado no golpe crítico (o dobro + este número), André 2026-11-17
    recarga: Math.min(0.4, 0.0133 * a.des), // fração a menos no tempo de recarga
    areaK: eq.areaK, // área das skills a mais (conjunto de 6 peças)
    estaminaMax: Math.round(ESTAMINA.base + ESTAMINA.porNivel * n + ESTAMINA.porDes * a.des),
  };
}

// ---------- buff da comida (André 2026-11-24, ITENS[k].buff em shared/dados.js) ----------
// p.buff = { k: item comido, ate: ms do relógio do servidor }. Vale só até "ate"; a Simulacao tira quando acaba.
export function bonusComida(p, agora = Date.now()) {
  const B = p?.buff, b = B && ITENS[B.k]?.buff;
  return b && B.ate > agora ? b.b : {};
}
// ---------- títulos (André 2026-11-12, TITULOS em shared/dados.js) ----------
// p.tit = { tem: [ids ganhos], uso: id em uso ('' = nenhum) } · p.abates = monstros derrubados (conta para os de caça)
// bônus do título em uso (só vale se ele foi ganho de verdade)
export function bonusTitulo(p) {
  const id = p?.tit?.uso, t = id && TITULOS[id];
  return t && p.tit.tem.includes(id) ? t.b : {};
}
// bônus que só vale na profissão do título (extra, raridade, venda): 0 se o título em uso é de outra coisa
export const bonusTituloProf = (p, k, campo) => { const t = TITULOS[p?.tit?.uso]; return t && t.cond.prof === k && p.tit.tem.includes(p.tit.uso) ? t.b[campo] || 0 : 0; };
// títulos que o progresso já merece e ainda não estão na lista (os de boss e chefe entram na hora da vitória)
export function titulosNovos(p) {
  const tem = new Set(p.tit?.tem || []), r = [];
  for (const [id, t] of Object.entries(TITULOS)) {
    if (tem.has(id)) continue;
    const c = t.cond;
    if ((c.abates && (p.abates | 0) >= c.abates) || (c.prof && profNivel(p.prof?.[c.prof]) >= c.nv)
      || (c.pat && (p.gu?.x | 0) >= c.pat) // Patente de Guerra (shared/patente.js): a maior que já pegou
      || (c.pvpV && (p.pvp?.v | 0) >= c.pvpV)) r.push(id); // Arena PvP (André 2026-11-21): vitórias na arena
  }
  return r;
}
export function titValido(t) {
  const tem = Array.isArray(t?.tem) ? [...new Set(t.tem.filter((id) => typeof id === 'string' && TITULOS[id]))] : [];
  return { tem, uso: typeof t?.uso === 'string' && tem.includes(t.uso) ? t.uso : '' };
}

// ---------- profissões e vigor (Parte 3 do Quimera; dados em shared/dados.js: PROFISSOES, COLETA, RECEITAS) ----------
export const profNivel = (pts) => Math.min(PROF_MAX, Math.floor(Math.sqrt((pts || 0) / 8)) + 1);
export const profPontos = (nv) => 8 * (nv - 1) ** 2; // pontos para chegar no nível nv
export const profRank = (nv) => (nv >= 20 ? 10 : nv >= 19 ? 9 : Math.floor((nv - 1) / 2));
// o que o rank dá: vigor a menos, rapidez, chance de +1 na coleta
export const profBonus = (pts) => { const r = profRank(profNivel(pts)); return { rank: r, menosVigor: 0.04 * r, rapidez: 1 + 0.035 * r, extra: 0.02 * r }; };
// Fazendeiro, uma conta só para o jogador e para todo bot (André 2026-12-26: "o mesmo esquema": títulos e vigor caindo aos
// poucos): o vigor de cada trabalho na horta e quantos saem na colheita (a chance de +1 é do rank e do título em uso)
export const vigorHorta = (p) => HORTA.vigor * (1 - profBonus(p.prof?.faz).menosVigor);
export const colheitaHorta = (p, P) => P.y[0] + Math.floor(Math.random() * (P.y[1] - P.y[0] + 1)) + (Math.random() < profBonus(p.prof?.faz).extra + bonusTituloProf(p, 'faz', 'extra') ? 1 : 0);
// o bônus de venda na loja (Mercador + título em uso), o mesmo para o jogador e para todo bot
export const bonusVenda = (p) => mercador(p.prof?.mer).venda + (bonusTitulo(p).venda || 0);
// Mercador: quanto a Rosa paga a mais e cobra a menos (0 no Nv 1 até o máximo no Nv 20)
export const mercador = (pts) => { const k = (profNivel(pts) - 1) / (PROF_MAX - 1); return { venda: MERCADOR.venda * k, compra: MERCADOR.compra * k }; };
// chance de a peça criada subir de raridade (cada degrau)
export const chanceRaridade = (pts) => RARIDADE_CRIAR.base + (RARIDADE_CRIAR.max - RARIDADE_CRIAR.base) * (profNivel(pts) - 1) / (PROF_MAX - 1);
// Vigor máximo da conta (André 2026-11-24): VIGOR.max + VIGOR.porNivel por nível acima do 1, sem teto
export const vigorMax = (p) => VIGOR.max + Math.max(0, ((p?.nivel | 0) || 1) - 1) * (VIGOR.porNivel || 0);
// Vigor de agora: { v, t } guarda quanto tinha no instante t (ms); enche VIGOR.max a cada VIGOR.enche segundos
export function vigorAgora(vg, agora = Date.now()) {
  if (!vg) return VIGOR.max;
  const mx = vg.m || VIGOR.max; // m: o máximo da conta (vigorMax), gravado junto
  const s = Math.max(0, agora - vg.t) / 1000;
  return Math.min(mx, vg.v + (s / VIGOR.enche) * VIGOR.max);
}
// Ganha vigor (a cama): nunca passa do máximo nem baixa o que já tinha (igual ao mgVgAdd do Quimera)
export function ganharVigor(p, n, agora = Date.now()) {
  const mx = vigorMax(p); if (p.vigor) p.vigor.m = mx;
  const v = vigorAgora(p.vigor, agora), novo = Math.max(v, Math.min(mx, v + n));
  p.vigor = { v: Math.round(novo * 1000) / 1000, t: agora, m: mx };
  return novo - v;
}
// Hora do jogo (0 a 24) no relógio da conta: dia = { h, t } (hora h no instante t, ms); sem ele, o relógio do mundo
export function horaDoJogo(dia, agora = Date.now()) {
  const h0 = dia ? dia.h : DIA.comeco, t0 = dia ? dia.t : 0;
  return (((h0 + (agora - t0) / 1000 / DIA.horaSeg) % 24) + 24) % 24;
}
export const ehNoite = (h) => h >= DIA.noite || h < DIA.manha;
// segundos até a cama dar vigor de novo (0 = pronta)
export const camaVigorEm = (p, agora = Date.now()) => Math.max(0, ((p.camaT || 0) + CAMA.cada * 1000 - agora) / 1000);
// Gasta vigor (devolve false se não tem) e grava o valor de agora
export function gastarVigor(p, n, agora = Date.now()) {
  const v = vigorAgora(p.vigor, agora);
  if (v + 1e-9 < n) return false;
  p.vigor = { v: Math.round((v - n) * 1000) / 1000, t: agora, m: vigorMax(p) };
  return true;
}

// ---------- equipamento e mochila (dados em shared/dados.js: ITENS, RARIDADES, CONJUNTO) ----------
const ehEquip = (k) => !!ITENS[k]?.lugar;
// Quantas peças de cada raridade (ou melhor) estão no corpo: 6 lugares, a Arma conta pela melhor entre espada e cajado
export function pecasDoConjunto(equip = {}) {
  const r = (l) => (equip[l] && !quebrado(equip[l]) ? equip[l].r : -1); // peça quebrada não conta (MORTE)
  const lugares = [r('cabeca'), r('corpo'), r('pernas'), r('capa'), r('pes'), r('acessorio'), Math.max(r('espada'), r('cajado'))];
  return RARIDADES.map((_, i) => lugares.filter((x) => x >= i).length);
}
// Soma das peças e do bônus de conjunto (o melhor de 2, 3 e 6 peças)
// armaduraK (combate de teste, COMBATE_TESTE.armadura): vida e defesa de cada peça vezes armaduraK[raridade]
export function bonusEquip(equip = {}, atr = null, armaduraK = null) {
  const b = { vida: 0, mana: 0, defesa: 0, critico: 0, danoCritico: 0, danoFisico: 0, danoMagico: 0, danoK: 0, areaK: 0, regenManaK: 0 };
  for (const l of LUGARES) {
    const it = equip?.[l]; if (!it || !ITENS[it.k] || quebrado(it)) continue; // quebrada: sem bônus até consertar
    if (atr && !reforcoOk(it, atr)) continue; // como no Quimera: reforçada além do seu atributo não dá bônus
    const rk = reforcoK(it);
    const ak = armaduraK ? armaduraK[it.r] ?? 1 : 1; // combate de teste: vida, defesa e dano da arma pela raridade
    for (const [c, v] of Object.entries(ITENS[it.k].st)) b[c] += v[it.r] * (c === 'critico' || c === 'danoCritico' ? rk.critico : rk.st) * (c === 'vida' || c === 'defesa' || c === 'danoFisico' || c === 'danoMagico' ? ak : 1);
  }
  const n = pecasDoConjunto(equip || {});
  // o CONJUNTO antigo (vida/mana, dano, área...) não vale mais (André 2026-11-17, remoção aprovada: "remove os bônus
  // antigos... tá dando muita coisa"): só o conjunto de crítico. Para voltar: somar CONJUNTO[r][2|3|6] aqui.
  for (const { bon } of conjuntoAtivo(n)) for (const [c, v] of Object.entries(bon)) b[c] += v; // conjunto (André 2026-11-17)
  return b;
}
// conjunto (CONJUNTO_CRITICO): para 2, 4 e 6 peças, a melhor raridade que tem as peças; os níveis somam
export function conjuntoAtivo(n) {
  const out = [];
  for (const t of [2, 4, 6]) {
    let melhor = 0;
    for (let r = 1; r < CONJUNTO_CRITICO.length; r++) if (n[r] >= t) melhor = r;
    if (melhor) out.push({ t, r: melhor, bon: CONJUNTO_CRITICO[melhor][t] });
  }
  return out;
}
// Item na mochila: { k, r } peça (r = raridade 0..4) · { k, n } poção · { k: 'tomo', h, nv, n } Tomo da skill h
const ANTIGOS = { manto: 'peitoral', oculos: 'colar' }; // André 2026-11-03: sem Óculos (era do Quimera); quem tinha ganha um Colar da mesma raridade
export function itemValido(it) {
  // conta antiga: o Manto virou Peitoral (uma linha só de armadura)
  if (it && typeof it === 'object' && ANTIGOS[it.k]) it = { ...it, k: ANTIGOS[it.k] };
  if (!it || typeof it !== 'object' || !ITENS[it.k]) return null;
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (ehEquip(it.k)) {
    if (!int(it.r, 0, RARIDADES.length - 1)) return null;
    const v = int(it.d, 0, MORTE.durMax - 1) ? { k: it.k, r: it.r, d: it.d } : { k: it.k, r: it.r }; // d: durabilidade gasta (sem d = inteira)
    if (int(it.e, 1, REFORCO.max[it.r] || 0)) v.e = it.e; // e: reforço (+1, +2...; sem e = +0)
    if (it.cad) v.cad = 1; // cad: cadeado (André 2026-11-07): não vende, não joga fora, não vai para troca
    return v;
  }
  const n = int(it.n, 1, ITENS[it.k].pilha) ? it.n : 1;
  const cad = it.cad ? { cad: 1 } : {};
  if (it.k === 'tomo') return HABS[it.h]?.tomo && int(it.nv, 6, SKILL_MAX) ? { k: 'tomo', h: it.h, nv: it.nv, n, ...cad } : null;
  return { k: it.k, n, ...cad };
}
// pilha com cadeado só junta com pilha com cadeado (o que chega solto não entra no cadeado e o trancado não perde o cadeado)
const mesmo = (a, b) => a && b && a.k === b.k && a.h === b.h && a.nv === b.nv && !a.cad === !b.cad;
// Põe na mochila (junta na pilha igual ou no primeiro lugar vazio). Devolve false se não coube.
// Tudo ou nada (revisão 2026-11-19): se a pilha não cabe inteira, a mochila fica como estava. Antes juntava um pedaço e
// devolvia false, e quem chamou ficava com o item inteiro (duplicava no Otávio, na síntese e na horta).
export function guardar(mochila, item) {
  // pilha maior que a do item (a fornalha guarda até 500, André 2026-11-30): o itemValido virava n = 1 e o resto sumia
  // (Yukmei perdeu barras de ferro). Agora vai em pilhas do tamanho certo, tudo ou nada.
  const P = item && ITENS[item.k] && !ehEquip(item.k) ? ITENS[item.k].pilha : 0;
  if (P && Number.isInteger(item.n) && item.n > P) {
    const prova = mochila.map((o) => (o ? { ...o } : null));
    for (let resta = item.n; resta > 0; resta -= P) if (!guardar(prova, { ...item, n: Math.min(P, resta) })) return false;
    mochila.splice(0, mochila.length, ...prova);
    return true;
  }
  const it = itemValido(item); if (!it) return false;
  if (it.n) {
    let livre = 0;
    for (const o of mochila) if (o && mesmo(o, it)) livre += Math.max(0, ITENS[it.k].pilha - o.n);
    if (livre < it.n && mochila.indexOf(null) < 0) return false;
    for (const o of mochila) if (o && mesmo(o, it) && o.n < ITENS[it.k].pilha) {
      const cabe = Math.min(it.n, ITENS[it.k].pilha - o.n); o.n += cabe; it.n -= cabe;
      if (it.n <= 0) return true;
    }
  }
  const i = mochila.indexOf(null); if (i < 0) return false;
  mochila[i] = it; return true;
}
// Para o que se perde se não couber (presente, drop, colheita, coleta): guarda a pilha inteira ou, se não der, o que couber
// nas pilhas iguais. Devolve quantos guardou (0 = nada). Não mexe no item recebido. Nunca usar onde o item volta para outro
// lugar (caixa do Otávio, baú, troca): lá vale guardar(), tudo ou nada.
export function guardarQueCabe(mochila, item) {
  const it = itemValido(item); if (!it) return 0;
  if (guardar(mochila, it)) return it.n || 1;
  if (!it.n) return 0;
  let n = 0;
  for (const o of mochila) if (o && mesmo(o, it) && o.n < ITENS[it.k].pilha && n < it.n) {
    const cabe = Math.min(it.n - n, ITENS[it.k].pilha - o.n); o.n += cabe; n += cabe;
  }
  return n;
}
// ---------- mover por quantidade (André 2026-11-25: "colocar um número menor, igual ou maior que o stack") ----------
// Mochila, venda, Baú e troca usam o mesmo jeito: número maior que a pilha puxa das outras pilhas iguais (mesmo item,
// mesmo cadeado; a que está no lugar rápido fica de fora). Peça de equipamento é sempre uma só.
export function pilhasIguais(lista, i) {
  const o = lista[i]; if (!o) return [];
  if (!o.n || ehEquip(o.k)) return [i];
  const r = [i];
  for (let x = 0; x < lista.length; x++) if (x !== i && lista[x] && mesmo(lista[x], o)) r.push(x);
  return r;
}
// Passa n do item do lugar i de `de` para `para` (sem n: a pilha inteira; n maior que a pilha: das pilhas iguais).
// Não mexe nas listas: devolve { de, para, n } novas (n = quantos couberam) ou null se nada passou.
export function moverQtd(de, para, i, n) {
  const src = de.map((q) => (q ? { ...q } : null)), dst = para.map((q) => (q ? { ...q } : null));
  const o = src[i]; if (!o) return null;
  let quer = o.n ? (Number.isInteger(n) && n > 0 ? n : o.n) : 1, foi = 0;
  for (const x of pilhasIguais(src, i)) {
    if (quer <= 0) break;
    const v = src[x], t = v.n || 1, q = v.n ? Math.min(quer, t) : 1;
    const c = guardarQueCabe(dst, v.n ? { ...v, n: q } : { ...v }); if (!c) break;
    foi += c; quer -= c;
    if (c >= t) src[x] = null; else v.n = t - c;
    if (c < q) break; // destino cheio
  }
  return foi ? { de: src, para: dst, n: foi } : null;
}
// ---------- filtro de coleta (André 2026-11-07: "a bag enche muito rápido") ----------
// prog.filtro = { r: [raridades desmarcadas], k: [recursos desmarcados] }. O que está desmarcado não entra na mochila:
// peça de equipamento dessa raridade ou recurso (item com mat) que cai do monstro ou sai de bônus na coleta fica no chão.
// Poção, Tomo, ouro e o recurso principal do veio ou da árvore que você está coletando sempre entram.
export function filtroValido(f) {
  if (!f || typeof f !== 'object') return null;
  const r = Array.isArray(f.r) ? [...new Set(f.r.filter((v) => Number.isInteger(v) && v >= 0 && v < RARIDADES.length))].sort() : [];
  const k = Array.isArray(f.k) ? [...new Set(f.k.filter((v) => typeof v === 'string' && ITENS[v]?.mat))].sort() : [];
  return r.length || k.length ? { r, k } : null;
}
export function filtrado(p, it) {
  const f = p?.filtro; if (!f || !it || !ITENS[it.k]) return false;
  if (ehEquip(it.k)) return f.r.includes(it.r ?? 0);
  return !!ITENS[it.k].mat && f.k.includes(it.k);
}
// ---------- organizar a mochila ou o baú (André 2026-11-07, ORGANIZAR em shared/dados.js) ----------
export function grupoItem(it) {
  const d = ITENS[it.k] || {};
  if (d.lugar) return 'equip';
  if (it.k === 'tomo') return 'tomo';
  if (d.usar) return 'consumivel';
  if (d.ferramenta) return 'ferramenta';
  if (d.obra) return 'obra';
  if (it.k.startsWith('semente_')) return 'semente';
  if (d.mat) return 'material';
  return 'outro';
}
// Devolve a lista organizada, do mesmo tamanho (vazios no fim): pilhas iguais pela metade se juntam (nenhum item some
// nem duplica), depois trancados primeiro, tipo, raridade (a melhor primeiro), reforço, nome. Não mexe na lista recebida.
export function organizar(lista) {
  const pilhas = new Map(), soltos = [];
  for (const o of lista) {
    if (!o || !ITENS[o.k]) { if (o) soltos.push(o); continue; }
    if (ehEquip(o.k) || !o.n) { soltos.push({ ...o }); continue; }
    const chave = `${o.k}|${o.h || ''}|${o.nv || ''}|${o.cad ? 1 : ''}`; // pilha com cadeado fica à parte
    const p = pilhas.get(chave);
    if (p) p.n += o.n; else pilhas.set(chave, { ...o });
  }
  const itens = [...soltos];
  for (const o of pilhas.values()) {
    const max = Math.max(1, ITENS[o.k].pilha || 1);
    for (let n = o.n; n > 0; n -= max) itens.push({ ...o, n: Math.min(n, max) });
  }
  const ordem = (it) => { const g = ORGANIZAR.indexOf(grupoItem(it)); return g < 0 ? ORGANIZAR.length : g; };
  const nome = (it) => { try { return nomeItem(it); } catch { return it.k; } };
  const lugar = (it) => { const l = LUGARES.indexOf(ITENS[it.k]?.lugar); return l < 0 ? LUGARES.length : l; };
  itens.sort((a, b) => (b.cad ? 1 : 0) - (a.cad ? 1 : 0) || ordem(a) - ordem(b) || // trancados no começo (André 2026-11-09)
    lugar(a) - lugar(b) || (b.r | 0) - (a.r | 0) || (b.e | 0) - (a.e | 0)
    || nome(a).localeCompare(nome(b), 'pt-BR') || (b.nv | 0) - (a.nv | 0) || (b.n | 0) - (a.n | 0));
  const r = Array(lista.length).fill(null);
  if (itens.length > r.length) return lista.map((o) => (o ? { ...o } : null)); // não cabe (nunca deve acontecer): não mexe
  itens.forEach((o, i) => { r[i] = o; });
  return r;
}
export function nomeItem(it) {
  if (!it || !ITENS[it.k]) return '';
  if (ehEquip(it.k)) return `${ITENS[it.k].nome} ${RARIDADES[it.r].nome}${it.e ? ` +${it.e}` : ''}`;
  if (it.k === 'tomo') return `${HABS[it.h].tomo} ${ROMANO[it.nv]}`;
  return ITENS[it.k].nome;
}
// combate de teste (COMBATE_TESTE, André 2026-11-27): conta um golpe de monstro; a cada desgasteGolpes, cada peça do corpo
// perde 1 de durabilidade. Devolve null (ainda não gastou) ou os nomes das peças que quebraram agora (chegaram a 0).
export function desgasteGolpe(p) {
  if (!p?.ct) return null;
  p.ctg = (p.ctg | 0) + 1;
  if (p.ctg < COMBATE_TESTE.desgasteGolpes) return null;
  p.ctg = 0;
  const quebrou = [];
  for (const l of LUGARES) {
    const it = p.equip?.[l]; if (!it || !ehEquip(it.k)) continue;
    const antes = durab(it); if (antes <= 0) continue;
    it.d = antes - 1; if (it.d <= 0) { it.d = 0; quebrou.push(ITENS[it.k].nome); }
  }
  return quebrou;
}
// ---------- durabilidade e penalidade de morte (MORTE em shared/dados.js, André 2026-11-05) ----------
export const durab = (it) => (it && Number.isInteger(it.d) ? it.d : MORTE.durMax);
export const quebrado = (it) => !!it && ehEquip(it.k) && durab(it) <= 0;
// ouro para deixar a peça inteira de novo
export const custoConserto = (it) => (it && ehEquip(it.k) && durab(it) < MORTE.durMax
  ? Math.max(1, Math.ceil((MORTE.durMax - durab(it)) / MORTE.durMax * (MORTE.consertoTabela ? MORTE.consertoTabela[it.r] : VENDA_EQUIP[it.r] * MORTE.conserto))) : 0);
// peças que o Tomás conserta: as do corpo e as da mochila. Devolve [{ onde: 'equip' | 'mochila', l | i, custo }]
export function pecasGastas(p) {
  const r = [];
  for (const l of LUGARES) { const c = custoConserto(p.equip?.[l]); if (c) r.push({ onde: 'equip', l, custo: c }); }
  (p.mochila || []).forEach((it, i) => { const c = custoConserto(it); if (c) r.push({ onde: 'mochila', i, custo: c }); });
  return r;
}
// consertar tudo: paga e volta a durabilidade cheia. Devolve { custo, n } ou { falta } (ouro que falta) ou null (nada gasto)
// desconto: 0..1 no total (vantagem D da Guilda, shared/guilda.js vantagensGuilda)
export const comDesconto = (custo, desconto = 0) => (custo > 0 && desconto > 0 ? Math.max(1, Math.ceil(custo * (1 - desconto))) : custo);
// o robô de testes conserta de graça (COMBATE_TESTE.consertoGratis, André 2026-11-27); o resto paga o preço de sempre
export const consertoGratis = (p) => !!(p?.ct && COMBATE_TESTE.consertoGratis);
export function consertarTudo(p, desconto = 0) {
  const lista = pecasGastas(p); if (!lista.length) return null;
  const custo = consertoGratis(p) ? 0 : comDesconto(lista.reduce((s, x) => s + x.custo, 0), desconto);
  if ((p.ouro || 0) < custo) return { falta: custo - (p.ouro || 0), custo };
  p.ouro -= custo;
  for (const x of lista) delete (x.onde === 'equip' ? p.equip[x.l] : p.mochila[x.i]).d;
  return { custo, n: lista.length };
}
// consertar as peças marcadas (André 2026-11-18: "reparo por peça mas não parcial: ou repara a peça toda ou não
// consegue"; na tela do equipamento a pessoa marca as peças ou toca em Consertar tudo). lista = [{ lugar } (no corpo) ou
// { i } (mochila)]: todas inteiras ou nenhuma. Devolve { custo, n } ou { falta, custo } ou null (nenhuma gasta)
export function consertarPecas(p, lista, desconto = 0) {
  const pecas = new Set();
  for (const o of Array.isArray(lista) ? lista.slice(0, 60) : []) {
    const it = typeof o?.lugar === 'string' ? (LUGARES.includes(o.lugar) ? p.equip?.[o.lugar] : null)
      : Number.isInteger(o?.i) && o.i >= 0 ? p.mochila?.[o.i] : null;
    if (custoConserto(it)) pecas.add(it);
  }
  if (!pecas.size) return null;
  const custo = consertoGratis(p) ? 0 : comDesconto([...pecas].reduce((s, it) => s + custoConserto(it), 0), desconto);
  if ((p.ouro || 0) < custo) return { falta: custo - (p.ouro || 0), custo };
  p.ouro -= custo;
  for (const it of pecas) delete it.d;
  return { custo, n: pecas.size };
}
// caiu: perde XP (ouro só se MORTE.ouro > 0; 0 desde André 2026-11-18) e cada peça do corpo desgasta. Devolve { ouro, quebrou: [nomes das que chegaram a 0] }
// semXp: morte na guerra Chama x Geada (André 2026-11-18): só o desgaste, o XP fica
// semDesgaste: morte na guerra também não desgasta (André 2026-11-22: "no PvP o equipamento não deveria quebrar, senão
// vai sair muito caro"); morte para monstro segue igual
export function penalidadeMorte(p, { semXp = false, semDesgaste = false } = {}) {
  const ouro = semXp ? 0 : Math.floor((p.ouro || 0) * MORTE.ouro);
  p.ouro = (p.ouro || 0) - ouro;
  // André 2026-11-11: "5% da XP atual, do nível atual": só do que já juntou neste nível, então nunca desce de nível
  const xp = semXp ? 0 : Math.floor(Math.max(0, p.xp || 0) * (MORTE.xp || 0));
  p.xp = Math.max(0, (p.xp || 0) - xp);
  const quebrou = [];
  if (semDesgaste) return { ouro, xp, quebrou, semDesgaste: true };
  for (const l of LUGARES) {
    const it = p.equip?.[l]; if (!it || !ehEquip(it.k)) continue;
    const antes = durab(it);
    if (antes <= 0) continue;
    it.d = Math.max(0, antes - MORTE.desgaste);
    if (it.d === 0) quebrou.push(nomeItem(it));
  }
  return { ouro, xp, quebrou };
}
// ---------- reforço de equipamento (igual ao Quimera; REFORCO em shared/dados.js, André 2026-11-07) ----------
// multiplicador dos números da peça pelo reforço (+0 = 1)
export const reforcoK = (it) => { const e = it?.e | 0; return { st: 1 + REFORCO.bonus * e, critico: 1 + REFORCO.bonusCritico * e }; };
export const reforcoMax = (it) => (it && ehEquip(it.k) ? REFORCO.max[it.r] || 0 : 0);
export const chanceReforco = (e) => REFORCO.chance[Math.min(e | 0, REFORCO.chance.length - 1)];
export const custoReforco = (it) => Math.round((REFORCO.custo.base + REFORCO.custo.porRaridade * it.r) * REFORCO.custo.sobe ** (it.e | 0));
// Tecido que a tentativa gasta (André 2026-11-09): arma não gasta; armadura 1 até +10, 2 até +20... ({ k, n } ou null)
export function materialReforco(it) {
  const M = REFORCO.material, l = ITENS[it?.k]?.lugar;
  if (!M || l === 'espada' || l === 'cajado') return null;
  return { k: M.k, n: Math.floor((it.e | 0) / M.porFaixa) + 1 };
}
// para onde volta quando falha (nunca abaixo do último +5, +10...)
export const reforcoFalhou = (e) => Math.max(Math.floor(e / REFORCO.seguro) * REFORCO.seguro, e - 1);
// atributo que a peça pede para chegar no reforço e: { k: 'for' | 'int' | 'maior', n } (n = 0: não pede)
export function reforcoPrecisa(it, e) {
  const n = e <= REFORCO.atributo.livre ? 0 : REFORCO.atributo.porNivel * e;
  const l = ITENS[it.k]?.lugar;
  return { k: l === 'espada' ? 'for' : l === 'cajado' ? 'int' : 'maior', n };
}
// pode usar a peça com o reforço que ela tem? (Quimera: sem o atributo não equipa e, se já está no corpo, não dá bônus)
export const reforcoOk = (it, atr) => !(it?.e > 0) || atributoDoReforco(atr, reforcoPrecisa(it, it.e).k) >= reforcoPrecisa(it, it.e).n;
export const textoReforcoPrecisa = (it, atr, e = it.e | 0) => { const pr = reforcoPrecisa(it, e); return `Precisa ${pr.n} de ${nomeAtributoReforco(pr.k)} (você tem ${atributoDoReforco(atr, pr.k)})`; };
export const atributoDoReforco = (atr, k) => (k === 'maior' ? Math.max(atr?.for | 0, atr?.int | 0) : atr?.[k] | 0);
export const nomeAtributoReforco = (k) => (k === 'for' ? 'Força' : k === 'int' ? 'Inteligência' : 'Força ou Inteligência');
// Uma tentativa (o servidor sorteia). Devolve { ok, de, e, custo } ou { erro: texto }
// gratis: não cobra ouro nem tecido (era da etapa da história que ensinava a reforçar, apagada em 2026-12-22; o cérebro
// dos bots, shared/amiga.js, travado, ainda passa o valor)
// protege (André 2026-11-30, Loja da Arena): com o Pergaminho de proteção na mochila, a falha que faria a peça voltar um +
// gasta 1 pergaminho e a peça fica onde estava (salvo). Falha que não perde nada (no +5, +10...) não gasta.
export function reforcar(p, it, sorte = Math.random(), gratis = false, protege = false) {
  if (!it || !ehEquip(it.k)) return { erro: 'Só equipamento se reforça' };
  const max = reforcoMax(it), de = it.e | 0;
  if (!max) return { erro: 'Peça Comum não dá pra reforçar' };
  if (de >= max) return { erro: 'Reforço no máximo!' };
  const pr = reforcoPrecisa(it, de + 1), tem = atributoDoReforco(p.atr, pr.k);
  if (tem < pr.n) return { erro: `Você não pode reforçar mais: não tem atributo suficiente (precisa ${pr.n} de ${nomeAtributoReforco(pr.k)}, você tem ${tem})` };
  const custo = gratis ? 0 : custoReforco(it);
  if ((p.ouro || 0) < custo) return { erro: `Ouro insuficiente (${p.ouro || 0}/${custo})` };
  const mat = gratis ? null : materialReforco(it), temMat = mat ? contar(p.mochila || [], mat.k) : 0;
  if (mat && temMat < mat.n) return { erro: `${ITENS[mat.k].nome} insuficiente (${temMat}/${mat.n})` };
  p.ouro -= custo;
  if (mat) tirar(p.mochila, mat.k, mat.n);
  const ok = sorte * 100 < chanceReforco(de);
  let e = ok ? de + 1 : reforcoFalhou(de), salvo = false;
  if (!ok && e < de && protege && contar(p.mochila || [], 'protecao_reforco') > 0) { tirar(p.mochila, 'protecao_reforco', 1); e = de; salvo = true; }
  if (e > 0) it.e = e; else delete it.e;
  return { ok, de, e, custo, ...(mat ? { mat: mat.n } : {}), ...(salvo ? { salvo: 1 } : {}) };
}
// Quanto a loja paga por uma unidade
export const precoVenda = (it, merc = 0) => Math.round((ehEquip(it.k) ? VENDA_EQUIP[it.r] : it.k === 'tomo' ? VENDA_TOMO * it.nv : ITENS[it.k].venda || 1) * (1 + merc));
// Quantos de um material (ou consumível) tem na mochila, e tirar n deles
export const contar = (mochila, k) => mochila.reduce((s, o) => s + (o && o.k === k && !o.h ? o.n || 1 : 0), 0);
export function tirar(mochila, k, n) {
  for (let i = mochila.length - 1; i >= 0 && n > 0; i--) {
    const o = mochila[i]; if (!o || o.k !== k || o.h) continue;
    const t = Math.min(n, o.n || 1); n -= t;
    if ((o.n || 1) - t <= 0) mochila[i] = null; else o.n -= t;
  }
}
export const mochilaNova = (paginas = 1) => Array(MOCHILA * paginas).fill(null);
// Libera páginas da mochila até n (compra com ouro ou conta de teste): cada página são MOCHILA lugares vazios no fim
export function liberarPaginas(p, n) {
  n = Math.min(MOCHILA_PAGINAS, Math.max(1, n));
  if ((p.paginas || 1) >= n && p.mochila.length >= MOCHILA * n) return false;
  p.paginas = Math.max(p.paginas || 1, n);
  while (p.mochila.length < MOCHILA * p.paginas) p.mochila.push(null);
  return true;
}
// Volta a mochila para as páginas que os itens precisam (conta de teste que tinha as 4 de graça). Nada some: os itens
// das páginas de trás vão para os lugares vazios da frente, na ordem; sobra página só se não couber. Devolve quantas ficou.
export function devolverPaginas(p) {
  const itens = p.mochila.filter((it) => it);
  const precisa = Math.min(MOCHILA_PAGINAS, Math.max(1, Math.ceil(itens.length / MOCHILA)));
  if ((p.paginas || 1) <= precisa) return p.paginas || 1;
  const nova = p.mochila.slice(0, MOCHILA * precisa);
  for (const it of p.mochila.slice(MOCHILA * precisa)) if (it) nova[nova.indexOf(null)] = it;
  p.mochila = nova; p.paginas = precisa;
  return precisa;
}
export const equipNovo = () => Object.fromEntries(LUGARES.map((l) => [l, null]));
// Herói novo já começa vestido com o set Comum +0 (André 2026-11-27: "todos os jogadores começarem com 7 comum... fica
// feio o jogador começando pelado lá na vila"): as 6 peças de roupa e as duas armas (todo herói tem espada E cajado).
// Só conta nova (progressoNovo); conta que já existe fica com o que tem.
export const EQUIP_INICIAL = { cabeca: 'chapeu', corpo: 'peitoral', pernas: 'calca', capa: 'capa', pes: 'botas', acessorio: 'colar', espada: 'espada', cajado: 'cajado' };
export const equipInicial = () => Object.fromEntries(LUGARES.map((l) => [l, EQUIP_INICIAL[l] ? { k: EQUIP_INICIAL[l], r: 0 } : null]));
export { ehEquip };

// Habilidades: as do Quimera (armas/armas.js e index.html), com os mesmos números e o mesmo jeito de funcionar.
// arvore: espada (escala com Força), cajado (Inteligência) ou geral (serve com as duas). libera = nível do herói.
// tipo = como a skill funciona (cada tipo tem o seu código na Simulacao e no Godot, igual a uma função do Quimera).
// pct = dano em % do dano base (+18% por nível da skill, o Lm do Quimera); nv = quanto cada campo cresce por nível;
// dur = segundos da animação; hits = segundos em que o golpe acerta; canal = segundos concentrando antes de soltar
// (andar cancela e devolve 70% da mana); at = em que parte da animação a magia sai; empurra = metros que o inimigo voa.
export const HABS = {
  // ----- espada -----
  espada_basico: { nome: 'Ataque de espada', arvore: 'espada', tipo: 'basicoEspada', basico: true, max: 5, libera: 1, pct: 0.95, alcance: 3.2, arco: 2.2, persegue: 12,
    cd: 0.5, comboZera: 0.8, empurra: 0.55, vulneravel: { k: 0.06, dur: 4 },
    combo: [{ anim: 'combo1', dur: 0.48, hit: 0.24 }, { anim: 'combo2', dur: 0.48, hit: 0.26 }, { anim: 'combo3', dur: 0.48, hit: 0.28 }, { anim: 'combo4', dur: 0.75, hit: 0.31 }], // o 4º (o golpe forte) com tempo de terminar
    desc: 'Combo de 4 cortes. Longe do alvo (até 12 m), corre até ele. Quem leva fica Quebrado (+6% de dano recebido por 4 s).' },
  corte_duplo: { tomo: 'Manual da Lâmina Gêmea', nome: 'Corte Duplo', arvore: 'espada', tipo: 'corte', libera: 1, anim: A.cruzado, dur: 0.85, hits: [0.24, 0.66], lunge: { r: 7, para: 1.6 },
    ponto: 1.7, area: 2.2, nv: { area: 0.15 }, pct: 1.1, empurra: 0.55, mana: 10, cd: 1.1, icone: 'corte',
    desc: 'Avança até o inimigo mais perto e dá dois cortes na frente.' },
  giro: { tomo: 'Livro do Redemoinho de Aço', nome: 'Giro da Lâmina', arvore: 'espada', tipo: 'giro', libera: 1, anim: A.giro, dur: 1.2, hits: [0.52, 0.74], area: 4, nv: { area: 0.24 }, pct: 0.85, empurra: 1.1,
    mana: 22, cd: 6, icone: 'giro', desc: 'Gira a espada e corta tudo em volta, duas vezes. Dá para andar girando.' },
  golpe_esmagador: { tomo: 'Tomo do Martelo da Terra', nome: 'Golpe Esmagador', arvore: 'espada', tipo: 'esmagar', libera: 5, anim: A.jump, dur: 1.25, hits: [0.71], lunge: { r: 7, para: 1.4 },
    ponto: 1.6, area: 2.8, nv: { area: 0.15 }, pct: 3.2, empurra: 0.75, atordoa: 1.5, mana: 32, cd: 10, icone: 'salto',
    desc: 'Avança e crava a espada no chão na frente. Atordoa (chefes não).' },
  pisao_sismico: { tomo: 'Crônica do Tremor', nome: 'Pisão Sísmico', arvore: 'espada', tipo: 'pisao', libera: 8, anim: A.descendente, dur: 0.8, hits: [0.42], area: 5.1, pct: 1.1, empurra: 0.35,
    atordoa: 3.8, nv: { area: 0.26, atordoa: 0.3 }, mana: 28, cd: 12, icone: 'pisao', desc: 'A espada racha o chão em volta e atordoa todo mundo perto.' },
  investida: { tomo: 'Diário do Cavaleiro Veloz', nome: 'Investida', arvore: 'espada', tipo: 'investida', libera: 14, anim: 'investida', dur: 1.1, hits: [0.48], alcance: 9, dashT: 0.36, largura: 1.6,
    alvos: 3, nv: { alvos: 1 }, pct: 1.3, cai: 0.85, empurra: 1.45, mana: 26, cd: 7, icone: 'investida',
    desc: 'Dash atravessando os inimigos em linha até o alvo (precisa de alvo a até 9 m).' },
  // ----- cajado -----
  cajado_basico: { nome: 'Faísca', arvore: 'cajado', tipo: 'basicoMagia', basico: true, max: 5, libera: 1, pct: 0.9, alcance: 9, cd: 0.5,
    lento: { k: 0.15, dur: 2 }, nv: { alcance: 0.5, lentoK: 0.025 },
    proj: { vel: 18, cor: 0xff8a3a, tam: 0.22, estilo: 'fogo', largura: 0.8, vida: 0.9 },
    // André (2026-11-03, skills de mago novas): disparo de uma mão, alternando direita e esquerda (antes: magia1/magia2)
    combo: [{ anim: 'magiaD', dur: 0.52, hit: 0.39 }, { anim: 'magiaE', dur: 0.52, hit: 0.39 }],
    desc: 'Faísca de fogo que mira sozinha no inimigo mais perto (até 9 m) e deixa lento. Não gasta mana.' },
  // André (2026-11-03): Bola de Fogo, Meteoro e Nova de Gelo com animações novas (antes A.bolt at 0.43 canal 0.55,
  // A.rain at 0.6, A.onda at 0.45 canal 0.75)
  bola_fogo: { tomo: 'Grimório das Chamas', nome: 'Bola de Fogo', arvore: 'cajado', tipo: 'bola', libera: 1, anim: A.bolaForte, at: 0.54, canal: 0.75, alcance: 11, pct: 2.2,
    proj: { vel: 16, cor: 0xff7a2a, tam: 0.26, explosao: 2.2, estilo: 'fogo' }, nv: { explosao: 0.15 }, mana: 10, cd: 1.1, icone: 'bola',
    desc: 'Cometa de fogo no alvo (até 11 m) que explode na área.' },
  anel_chamas: { tomo: 'Livro do Círculo de Fogo', nome: 'Anel de Chamas', arvore: 'cajado', tipo: 'anel', libera: 1, anim: A.ground, at: 0.6, canal: 0.6, area: 5, nv: { area: 0.3 }, pct: 1.7, empurra: 1.45,
    mana: 22, cd: 6, icone: 'explosao', desc: 'Um pulinho e o fogo explode no chão em volta de você.' },
  meteoro: { tomo: 'Códice da Estrela Cadente', nome: 'Meteoro', arvore: 'cajado', tipo: 'meteoro', libera: 5, anim: A.meteoroCeu, at: 0.76, canal: 1.4, alcance: 12, area: 6, nv: { area: 0.15 }, queda: 1.1, pct: 2.4,
    // André (2026-11-02): bola gigante do Quimera que bate no chão, explode e pega todo mundo na área (6 m, +0,15 por nível)
    // André 2026-11-28 (opção A'): Meteoro estava muito acima do Giro (dano x área 433 contra 192). Dano 3,2 -> 2,4 e área
    // +0,3 -> +0,15 por nível (7,35 m na skill 10): fica ~20% acima do Giro, porque conjura 1,4 s parado e cai 1,1 s depois.
    empurra: 1.5, mana: 32, cd: 30, icone: 'meteoros', desc: 'Marca o chão do alvo e uma rocha gigante em chamas cai ali e explode, pegando todo mundo em volta.' },
  nova_gelo: { tomo: 'Tomo do Inverno Eterno', nome: 'Nova de Gelo', arvore: 'cajado', tipo: 'gelo', libera: 8, anim: A.novaGelo, at: 0.58, canal: 0.8, area: 6, congela: 3.8, nv: { area: 0.3, congela: 0.3 },
    pct: 1.1, empurra: 0.55, mana: 28, cd: 24, icone: 'gelo', desc: 'Onda de gelo em volta que congela os inimigos.' },
  raio_cadeia: { tomo: 'Pergaminho da Tempestade', nome: 'Raio em Cadeia', arvore: 'cajado', tipo: 'cadeia', libera: 14, anim: A.ceu, at: 0.3, canal: 0.35, alcance: 11, pula: 5.5, alvos: 3, nv: { alvos: 1 },
    pct: 1.3, cai: 0.85, mana: 26, cd: 7, icone: 'raio', desc: 'Raio da mão no alvo que pula de inimigo em inimigo.' },
  // ----- gerais (servem com espada e cajado) -----
  salto_arcano: { tomo: 'Atlas dos Passos Arcanos', nome: 'Salto Arcano', arvore: 'geral', tipo: 'teleporte', libera: 1, distancia: 5.5, nv: { distancia: 0.6 }, mana: 14, cd: 4, icone: 'salto_arcano',
    desc: 'Some e reaparece mais à frente, para onde o joystick aponta (para na parede).' },
  cura_floresta: { tomo: 'Herbário da Floresta', nome: 'Cura da Floresta', arvore: 'geral', tipo: 'cura', libera: 6, anim: A.heal, at: 0.55, canal: 0.8, curaPct: 0.22, nv: { curaPct: 0.06 }, grupo: 8,
    mana: 30, cd: 18, icone: 'cura', desc: 'Recupera vida sua; quem estiver perto (8 m) recebe metade.' },
  escudo_arcano: { tomo: 'Tratado da Égide', nome: 'Escudo Arcano', arvore: 'geral', tipo: 'escudo', libera: 10, anim: A.block, dur: 0.6, absorve: 37, nv: { absorve: 12 }, defK: 1.5, duracao: 10,
    mana: 25, cd: 20, icone: 'escudo', desc: 'Uma bolha de luz que segura o dano por 10 s (mais forte com a Defesa).' },
  vortice: { tomo: 'Livro do Vórtice', nome: 'Abraço do Vórtice', arvore: 'geral', tipo: 'puxar', libera: 1, anim: A.vortice, at: 0.3, canal: 0.4, area: 8, nv: { area: 0.4 }, atordoa: 0.32,
    mana: 24, cd: 16, icone: 'vortice', desc: 'Puxa os inimigos em volta para perto de você (não puxa chefes). Não tira vida.' },
};
// Passivas: valem sozinhas a partir do nível do herói
export const PASSIVAS = {
  pele_pedra: { nome: 'Pele de Pedra', libera: 3, desc: 'Defesa +3' },
  mente_arcana: { nome: 'Mente Arcana', libera: 4, desc: 'Mana máx. +10% · regeneração de mana +0,3/s' },
  sorte_arcana: { nome: 'Sorte Arcana', libera: 7, desc: 'Crítico +2%' },
};
export const SKILL_MAX = 10;
export const NIVEL_SEM_TOMO = 5; // até aqui a skill sobe só usando; do 6 ao 10 precisa do Tomo (Quimera)
// Duas barras, como no Quimera: a da espada e a do cajado (Trocar mostra a outra). As gerais servem nas duas.
// Padrão: as skills de espada numa e as de magia na outra, na ordem do Quimera; dá para mudar no menu.
export const N_BOTOES = 6;
// O tiro básico do cajado sai andando, a esta fração da velocidade normal (corrida 5,4 m/s -> 3,2 m/s). André 2026-11-03: mais lento e fluido (era 0,7).
// Golpe de espada e skills plantam o pé: mexer o joystick depois do golpe corta o resto (escolha do André, 2026-11-01).
export const ANDAR_ATIRANDO = 0.6;
export const BARRAS = ['espada', 'cajado'];
export const BOTOES_PADRAO = {
  espada: ['corte_duplo', 'giro', 'golpe_esmagador', 'pisao_sismico', 'investida', 'vortice'],
  cajado: ['bola_fogo', 'anel_chamas', 'salto_arcano', 'meteoro', 'nova_gelo', 'raio_cadeia'],
};
// a skill serve nessa barra? (espada só na da espada, cajado só na do cajado, geral nas duas)
export const cabeNaBarra = (id, barra) => !!HABS[id] && !HABS[id].basico && (HABS[id].arvore === 'geral' || HABS[id].arvore === barra);

// Usos para subir a skill do nível nv para nv+1
export const usosParaSubir = (nv) => 6 + 4 * nv;
// cor do Tomo, como no jogo (progresso.gd estado_tomo): 0 cinza = não precisa mais, 1 verde = usa agora, 2 laranja = vai precisar
export const COR_TOMO = ['#8a8a8a', '#5fd35a', '#ff9a3c'];
export function estadoTomo(prog, it) {
  const h = HABS[it?.h]; if (!h || !it.nv) return 0;
  const s = prog?.habs?.[it.h] || {}, nv = s.nv || 1;
  if (nv >= it.nv || nv >= (h.max || SKILL_MAX)) return 0;
  return (prog?.nivel || 1) >= (h.libera || 0) && nv === it.nv - 1 && (s.uso || 0) >= usosParaSubir(nv) ? 1 : 2;
}

// Números da skill no nível dela, como no Quimera: dano +18% (Lm), recarga -6% e cada campo de nv somado por nível
export function habNoNivel(id, nv) {
  const h = HABS[id]; if (!h) return null;
  const k = nv - 1;
  const r = { ...h, nv, pct: (h.pct || 0) * (1 + 0.18 * k) };
  if (h.cd && !h.basico) r.cd = +(h.cd * (1 - 0.06 * k)).toFixed(3);
  for (const [c, v] of Object.entries(h.nv || {})) {
    if (c === 'explosao') r.proj = { ...h.proj, explosao: +(h.proj.explosao + v * k).toFixed(3) };
    else if (c === 'lentoK') r.lento = { ...h.lento, k: +(h.lento.k + v * k).toFixed(3) };
    else r[c] = +(h[c] + v * k).toFixed(3);
  }
  return r;
}

export function progressoNovo() {
  // começa com umas poções e um pouco de ouro (conta antiga ganha o mesmo na primeira vez)
  const mochila = mochilaNova(); mochila[0] = { k: 'pocao', n: 3 }; mochila[1] = { k: 'pocao_mana', n: 2 };
  return { nivel: 1, xp: 0, pontos: 0, atr: { for: 3, des: 3, int: 3, vit: 3 }, habs: {}, barras: barrasPadrao(), ouro: 20, mochila, paginas: 1, equip: equipInicial(),
    vigor: { v: VIGOR.max, t: Date.now() }, prof: profNovo(), semCapacete: false, semCapa: false, semLore: false, lore: {}, loreAlbum: [], hist: histNova(), tit: { tem: [], uso: '' }, abates: 0 };
}
export const profNovo = () => Object.fromEntries(Object.keys(PROFISSOES).map((k) => [k, 0]));
// Confere o que veio da conta (ou de um cliente) e devolve um progresso válido
export function progressoValido(p) {
  const n = progressoNovo();
  if (!p || typeof p !== 'object') return n;
  const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
  n.nivel = int(p.nivel, 1, NIVEL_MAX, 1);
  n.xp = int(p.xp, 0, 1e9, 0);
  for (const k of Object.keys(n.atr)) n.atr[k] = int(p.atr?.[k], 3, 3 + PONTOS_POR_NIVEL * NIVEL_MAX, 3);
  const gastos = Object.values(n.atr).reduce((s, v) => s + v - 3, 0);
  n.pontos = Math.max(0, PONTOS_POR_NIVEL * (n.nivel - 1) - gastos);
  for (const [id, s] of Object.entries(p.habs || {})) if (HABS[id]) n.habs[id] = { nv: int(s?.nv, 1, HABS[id].max || SKILL_MAX, 1), uso: int(s?.uso, 0, 1e6, 0) };
  // conta antiga (uma barra só, campo botoes): começa com as barras padrão
  for (const b of BARRAS) n.barras[b] = barraValida(p.barras?.[b], b) || n.barras[b];
  // mochila e equipamento (conta de antes da mochila: fica com o começo de progressoNovo)
  if (Array.isArray(p.mochila)) {
    n.ouro = int(p.ouro, 0, 1e9, 0);
    // páginas compradas (conta de antes das páginas: 1). Nada some: item que estava num lugar que não existe mais
    // (mochila antiga maior que a de agora) vai para o primeiro lugar vazio; se não couber, a conta ganha a página.
    n.paginas = int(p.paginas, 1, MOCHILA_PAGINAS, 1);
    n.mochila = mochilaNova(n.paginas);
    const sobra = [];
    p.mochila.forEach((it, i) => { const v = itemValido(it); if (!v) return; if (i < n.mochila.length) n.mochila[i] = v; else sobra.push(v); });
    for (const v of sobra) {
      let i = n.mochila.indexOf(null);
      if (i < 0 && n.paginas < MOCHILA_PAGINAS) { liberarPaginas(n, n.paginas + 1); i = n.mochila.indexOf(null); }
      if (i < 0) { n.mochila.push(v); continue; } // última garantia: nunca joga item fora
      n.mochila[i] = v;
    }
    for (const l of LUGARES) { const it = itemValido(p.equip?.[l]); n.equip[l] = it && ITENS[it.k].lugar === l ? it : null; }
  }
  // vigor e profissões (conta de antes: vigor cheio e tudo no Nv 1)
  const agora = Date.now(), num = (v) => typeof v === 'number' && Number.isFinite(v);
  const mxv = vigorMax(n); // André 2026-11-24: o máximo sobe com o nível
  if (p.vigor && num(p.vigor.v) && num(p.vigor.t)) n.vigor = { v: Math.min(mxv, Math.max(0, p.vigor.v)), t: Math.min(agora, p.vigor.t) };
  n.vigor.m = mxv;
  for (const k of Object.keys(n.prof)) n.prof[k] = num(p.prof?.[k]) ? Math.min(1e7, Math.max(0, p.prof[k])) : 0;
  // capacete escondido (André 2026-11-03: opção na tela de equipamento); continua equipado e dando o bônus
  n.semCapacete = p.semCapacete === true;
  n.semCapa = p.semCapa === true; // capa escondida (André 2026-12-18, igual ao capacete)
  n.semLore = p.semLore === true; // roupa de Lore escondida (André 2026-12-16, caixinha como a do capacete)
  // álbum de Lore (André 2026-12-16, colecionável, dados.js LORE): as peças desbloqueadas; e a escolhida de cada lugar
  n.loreAlbum = Array.isArray(p.loreAlbum) ? [...new Set(p.loreAlbum.filter((id) => typeof id === 'string' && Object.hasOwn(LORE.pecas, id)))] : [];
  // roupa inteira em partes (André 2026-12-17): quem já tem a roupa ganha a calça/saia e o calçado dela
  for (const id of [...n.loreAlbum]) for (const pt of lorePartes(id)) if (!n.loreAlbum.includes(pt)) n.loreAlbum.push(pt);
  n.lore = {};
  for (const l of LORE.lugares) { const id = p.lore?.[l]; if (typeof id === 'string' && n.loreAlbum.includes(id) && LORE.pecas[id][1] === l) n.lore[l] = id; }
  const vestia = LORE.trocaAlbum[n.lore.peito]; // vestia a que saiu do álbum: veste as peças separadas no lugar
  if (vestia) { delete n.lore.peito; for (const [l, pt] of Object.entries(vestia)) n.lore[l] ||= pt; }
  // uma vez só: quem vestia a roupa inteira no peito continua com ela toda (a parte de baixo e o calçado nos lugares vazios)
  if (!p.lorePartes && n.lore.peito) for (const [l, pt] of Object.entries(LORE.partes[n.lore.peito] || {})) n.lore[l] ||= pt;
  n.lorePartes = true;
  // arma na mão ao sair (André 2026-11-24): quem saiu de mago entra de mago; sem o campo = espada
  if (p.modo === 'Magia' || p.modo === 'Espada') n.modo = p.modo;
  // onde o herói estava ao sair (André 2026-11-03: entra de volta no mesmo lugar; só a morte leva para a vila).
  // A Simulacao confere se o lugar ainda está dentro do mapa. Sem pos = nasce na vila.
  const q = p.pos;
  if (q && [q.x, q.y, q.z, q.ry].every((v) => num(v) && Math.abs(v) < 1e4)) n.pos = { x: q.x, y: q.y, z: q.z, ry: q.ry };
  // relógio do dia da conta (depois de dormir) e quando a cama deu vigor pela última vez (ms, relógio do servidor)
  if (p.dia && num(p.dia.h) && num(p.dia.t) && p.dia.h >= 0 && p.dia.h < 24) n.dia = { h: p.dia.h, t: Math.min(agora, p.dia.t) };
  if (num(p.camaT) && p.camaT > 0) n.camaT = Math.min(agora, p.camaT);
  // buff da comida (André 2026-11-24): só item que tem buff e no máximo a duração dele a partir de agora
  if (p.banq && num(p.banq.ate) && p.banq.ate > agora) n.banq = { ate: Math.min(p.banq.ate, agora + JANTAR.buff.dur * 1000) }; // Banquete do clã (shared/jantar.js)
  if (p.xp2 && num(p.xp2.ate) && p.xp2.ate > agora) n.xp2 = { ate: Math.min(p.xp2.ate, agora + LOJA_PVP_REGRAS.xp2Max * 1000) }; // Poção de XP (Loja da Arena, André 2026-11-30)
  if (p.buff && typeof p.buff.k === 'string' && ITENS[p.buff.k]?.buff && num(p.buff.ate) && p.buff.ate > agora) n.buff = { k: p.buff.k, ate: Math.min(p.buff.ate, agora + ITENS[p.buff.k].buff.dur * 1000) };
  // forninho público da ferraria (André 2026-11-11): o que cada um deixou dentro (a Simulacao confere com fornoValido)
  if (p.fornosPub && typeof p.fornosPub === 'object') {
    const F = {};
    for (const id of [...ESTACOES_PUBLICAS.filter((E) => E.k === 'fornalha').map((E) => E.id), 'base_fornalha']) if (p.fornosPub[id] && typeof p.fornosPub[id] === 'object') F[id] = p.fornosPub[id]; // base_fornalha: a da forja da base do clã
    if (Object.keys(F).length) n.fornosPub = F;
  }
  const filtro = filtroValido(p.filtro); if (filtro) n.filtro = filtro; // filtro de coleta da mochila
  if (num(p.agua) && p.agua >= 0) n.agua = Math.min(Math.floor(p.agua), HORTA.agua); // água do regador (sem o campo = cheio)
  // FASE 1 (André 2026-11-09): pack nas costas, carrinho, navio e o "mercado cheio" de cada mercador (shared/transporte.js)
  { const pk = packValido(p.pack); if (pk) n.pack = pk; }
  { const c = carrinhoValido(p.carrinho); if (c) n.carrinho = c; }
  { const nv = navioValido(p.navio); if (nv) n.navio = nv; }
  if (p.pkD && typeof p.pkD === 'object') { const D = {}; for (const [k, e] of Object.entries(p.pkD).slice(0, 200)) if (typeof k === 'string' && k.length < 40 && Array.isArray(e) && num(e[0]) && num(e[1])) D[k] = [Math.min(1e4, Math.max(0, e[0])), Math.min(agora, e[1])]; n.pkD = D; }
  { const V = {}; if (p.vcad && typeof p.vcad === 'object') for (const k of ['barquinho', 'navio']) if (p.vcad[k] === 1) V[k] = 1; if (Object.keys(V).length) n.vcad = V; } // barquinho/navio na água que estava trancado: volta com cadeado
  if (p.barcoFora === 1) n.barcoFora = 1; // barquinho que não coube na mochila (morreu, saiu ou o servidor reiniciou no barco): volta quando abrir lugar
  if (num(p.vara) && p.vara > 0) n.vara = Math.min(Math.floor(p.vara), 1000); // peixes que a vara de pescar já tirou (PESCA.durabilidade)
  // recarga do Voltar para a vila (relógio do servidor, ms): não zera saindo e entrando
  if (num(p.vilaAte) && p.vilaAte > agora) n.vilaAte = Math.min(p.vilaAte, agora + VOLTA_VILA.cd * 1000);
  // totens de teleporte (André 2026-11-10): os já descobertos a pé e o último tocado (onde renasce)
  if (Array.isArray(p.totens)) n.totens = [...new Set(p.totens.filter((id) => TOTENS.lista.some((t) => t.id === id)))];
  if (TOTENS.lista.some((t) => t.id === p.totem)) n.totem = p.totem;
  // o que a conta já abriu (shared/historia.js histValida; a história de antes vira quantas linhas da tabela já abriram)
  n.hist = histValida(p.hist, n.nivel);
  { const d = diariasValidas(p.diarias); if (d) n.diarias = d; } // missões diárias de hoje (shared/diarias.js)
  { const c = claValido(p.cla); if (c) n.cla = c; } // clã: nome, cofre, recrutas e gastos (shared/cla.js)
  { const g = guildaValida(p.guilda); if (g) n.guilda = g; } // Guilda: rank, pontos e contratos de hoje (shared/guilda.js)
  // títulos (André 2026-11-12): os ganhos e o em uso; e quantos monstros já derrubou (títulos de caça)
  n.tit = titValido(p.tit);
  n.abates = int(p.abates, 0, 1e9, 0);
  { const d = placarDueloValido(p.duelos); if (d) n.duelos = d; } // placar de duelos (André 2026-11-17, shared/duelo.js)
  { const f = fichaJogadorValida(p.fic); if (f) n.fic = f; } // ficha do jogador, opcional (André 2026-11-23, FICHA_RECRUTA)
  { const g = patenteValida(p.gu); if (g) n.gu = g; }
  { const r = repValida(p.rep); if (r) n.rep = r; } // reputação com outros clãs (André 2026-12-04, shared/reputacao.js)
  if (p.repM && typeof p.repM.dia === 'string' && p.repM.f && typeof p.repM.f === 'object') { const f = {}; for (const [k, v] of Object.entries(p.repM.f).slice(0, 40)) if (k.length <= 20 && (v === 'ok' || v === 'falhou')) f[k] = v; const mo = {}; if (p.repM.m && typeof p.repM.m === 'object') for (const [k, v] of Object.entries(p.repM.m).slice(0, 40)) if (k.length <= 20 && typeof v === 'string') mo[k] = v.slice(0, 140); const sr = {}; if (p.repM.s && typeof p.repM.s === 'object') for (const [k, v] of Object.entries(p.repM.s).slice(0, 40)) if (k.length <= 20 && ['cacada', 'dungeon', 'escolta'].includes(v)) sr[k] = v; n.repM = { dia: p.repM.dia.slice(0, 10), f, ...(Object.keys(mo).length ? { m: mo } : {}), ...(Object.keys(sr).length ? { s: sr } : {}) }; }
  if (p.repTroca && typeof p.repTroca === 'object') { const rt = {}; for (const [k, v] of Object.entries(p.repTroca).slice(0, 40)) if (k.length <= 20 && Number.isFinite(v) && v > 0) rt[k] = Math.floor(v); if (Object.keys(rt).length) n.repTroca = rt; } // (um número antigo, de todos os clãs, é descartado) // Trocar missão de reputação: quando foi a última troca de CADA clã (1 a cada 24 h por missão, André 2026-12-18) // missão do dia já feita, por clã
  if (p.repA && typeof p.repA.cid === 'string' && typeof p.repA.tipo === 'string') { const A = p.repA, num = (v) => (Number.isFinite(v) ? v : 0); n.repA = { cid: A.cid.slice(0, 20), tipo: A.tipo.slice(0, 12), c: String(A.c || '').slice(0, 30), b: String(A.b || '').slice(0, 20), x: num(A.x), z: num(A.z), r: num(A.r), meta: num(A.meta) | 0, dura: num(A.dura), lugar: String(A.lugar || '').slice(0, 40), n: num(A.n) | 0, ate: num(A.ate), lg: 0, mt: num(A.mt), ...(A.dg ? { dg: String(A.dg).slice(0, 20) } : {}), ...(A.ra ? { ra: String(A.ra).slice(0, 40) } : {}), ...(A.vai ? { vai: 1 } : {}), ...(A.pk ? { pk: String(A.pk).slice(0, 30) } : {}), ...(A.car ? { car: String(A.car).slice(0, 20) } : {}), ...(A.perto ? { perto: num(A.perto), emb: num(A.emb) | 0 } : {}), ...(A.ir ? { ir: num(A.ir) } : {}), ...(A.chegou ? { chegou: num(A.chegou) } : {}) }; } // a missão do dia em andamento (chegou: chegou na clareira; ir: a caravana pegou a estrada com ele junto)
  if (typeof p.ctz === 'string' && p.ctz.length <= 40) n.ctz = p.ctz;
  if (typeof p.ctu === 'string' && p.ctu.length <= 40) n.ctu = p.ctu; // último upgrade manual do robô (COMBATE_TESTE.upgrade)
  if (p.ct === 1) { n.ct = 1; if (Number.isInteger(p.ctg) && p.ctg > 0) n.ctg = Math.min(p.ctg, 100000); } // combate de teste (COMBATE_TESTE): ligado e golpes contados para o desgaste // Patente de Guerra (André 2026-11-26, shared/patente.js)
  { const a = pvpValido(p.pvp); if (a) n.pvp = a; } // Arena PvP (André 2026-11-21, shared/arena.js): Insígnias e placar
  if (Number.isFinite(p.rgCd) && p.rgCd > 0) n.rgCd = Math.round(p.rgCd); // Pó de rastreio: quando a recarga acaba (ms, hora de verdade)
  if (p.cavalo === 1) n.cavalo = 1; // tem cavalo (comprou no Estábulo ou já montava antes dele; CIDADE.estabulo)
  if (p.cavMig === 1) n.cavMig = 1; // a conta já passou pela regra do Estábulo (Simulacao.adicionarJogador)
  if (p.rgDado === 1) n.rgDado = 1; // Pó de rastreio de presente já entregue (conta de teste do André)
  if (typeof p.devPag === 'string' && p.devPag.length < 20) n.devPag = p.devPag; // páginas de teste já devolvidas (CONTA_TESTE)
  if (p.devForno && typeof p.devForno.v === 'string' && p.devForno.v.length < 20) { // devolução do bug da fornalha (DEVOLVER_FORNALHA): a marca e o que falta entregar
    const falta = {}; for (const [k, q] of Object.entries(p.devForno.falta || {})) if (ITENS[k] && Number.isInteger(q) && q > 0 && q <= 9999) falta[k] = q;
    n.devForno = { v: p.devForno.v, falta };
  }
  if (p.presPasses && typeof p.presPasses.v === 'string' && p.presPasses.v.length < 20) { // passes de presente (PRESENTE_PASSES): a marca e o que falta
    const falta = {}; for (const [k, q] of Object.entries(p.presPasses.falta || {})) if (ITENS[k] && Number.isInteger(q) && q > 0 && q <= 9999) falta[k] = q;
    n.presPasses = { v: p.presPasses.v, falta }; // sem isto a marca sumia ao salvar e o presente vinha de novo a cada entrada (bug 14/12)
  }
  // Dungeons de Aethra (André 2026-12-03, shared/corrida.js): relíquias presas ao herói (raridade -> quantas) e, por
  // dungeon, vitórias e o pity da relíquia mais alta
  if (p.rel && typeof p.rel === 'object') { const r = {}; for (const k of ['2', '3', '4']) if (Number.isInteger(p.rel[k]) && p.rel[k] > 0) r[k] = Math.min(p.rel[k], 999); if (Object.keys(r).length) n.rel = r; }
  if (p.dg && typeof p.dg === 'object') { const d = {}; for (const [k, v] of Object.entries(p.dg)) if (/^[a-z_]{1,20}$/.test(k) && v && typeof v === 'object') d[k] = { v: int(v.v, 0, 1e7, 0), pity: Math.min(1, Math.max(0, Number.isFinite(v.pity) ? +v.pity.toFixed(3) : 0)) }; if (Object.keys(d).length) n.dg = d; }
  return n;
}
export const barrasPadrao = () => Object.fromEntries(BARRAS.map((b) => [b, [...BOTOES_PADRAO[b]]]));
// 6 botões: só skill que serve nessa barra, sem repetir (null = vazio). Devolve null se não for uma lista de 6.
export function barraValida(lista, barra) {
  if (!Array.isArray(lista) || lista.length !== N_BOTOES) return null;
  const vistos = new Set();
  return lista.map((k) => { if (typeof k !== 'string' || !cabeNaBarra(k, barra) || vistos.has(k)) return null; vistos.add(k); return k; });
}
export const passivasDe = (p) => Object.fromEntries(Object.entries(PASSIVAS).map(([k, v]) => [k, p.nivel >= v.libera]));

// placar de duelos vindo da conta (prog.duelos, shared/duelo.js): só números inteiros
export function placarDueloValido(o) {
  if (!o || typeof o !== 'object') return null;
  const n = (v) => (Number.isInteger(v) && v >= 0 && v <= 1e7 ? v : 0);
  const r = { v: n(o.v), d: n(o.d) };
  return r.v || r.d ? r : null;
}

// Arena PvP vinda da conta (prog.pvp, shared/arena.js): Insígnias (pts), vitórias, derrotas, empates, abates e quedas
// Reputação com outros clãs (shared/reputacao.js): prog.rep = { [id do clã]: { r, u, q, sem, us } }
function repValida(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const n = {}; let k = 0;
  for (const [cid, R] of Object.entries(o)) {
    if (++k > 40 || typeof cid !== 'string' || cid.length > 20 || !R || typeof R !== 'object') continue;
    const num = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0);
    n[cid] = { r: Math.round(num(R.r, 1e5)), u: num(R.u, 1e15), q: Math.round(num(R.q, 1e5)), sem: typeof R.sem === 'string' ? R.sem.slice(0, 10) : '', us: num(R.us, 1e7), ...(R.m > 0 ? { m: num(R.m, 10) } : {}) }; // m: o multiplicador do clã dos pontos (shared/reputacao.js repCom)
  }
  return Object.keys(n).length ? n : null;
}
// Patente de Guerra (shared/patente.js): prog.gu = { m, a, x, l, u, p, v }
export function patenteValida(g) {
  if (!g || typeof g !== 'object') return null;
  const n = (v, hi) => (Number.isInteger(v) && v >= 0 && v <= hi ? v : 0);
  const u = {};
  if (g.u && typeof g.u === 'object') for (const [k, v] of Object.entries(g.u).slice(-PATENTE.guarda)) if (typeof k === 'string' && k.length <= 64 && Number.isFinite(v)) u[k] = Math.round(v);
  const v = {};
  if (g.v && typeof g.v === 'object') for (const [k, t] of Object.entries(g.v).slice(-PATENTE.guarda)) if (typeof k === 'string' && k.length <= 64 && Number.isFinite(t)) v[k] = Math.round(t);
  const r = { m: typeof g.m === 'string' && /^\d{4}-\d{2}$/.test(g.m) ? g.m : '', a: n(g.a, 1e6), x: n(g.x, PATENTE.nomes.length - 1), l: n(g.l, 1e4), u };
  if (Number.isFinite(g.p) && g.p > 0) r.p = Math.min(r.a, Math.round(g.p * 100) / 100); // pontos que as mortes tiraram
  if (Object.keys(v).length) r.v = v;
  return r.m || r.x || r.l ? r : null;
}

export function pvpValido(o) {
  if (!o || typeof o !== 'object') return null;
  const n = (v) => (Number.isInteger(v) && v >= 0 && v <= 1e9 ? v : 0);
  const r = { pts: n(o.pts), v: n(o.v), d: n(o.d), e: n(o.e), k: n(o.k), m: n(o.m) };
  // hj: compras de hoje na Loja da Arena com limite por dia (André 2026-11-30): { d: 'AAAA-MM-DD', c: { id da oferta: n } }
  if (o.hj && typeof o.hj.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.hj.d) && o.hj.c && typeof o.hj.c === 'object') {
    const c = {}; for (const [k, v] of Object.entries(o.hj.c).slice(0, 40)) if (/^[a-z0-9_]{1,40}$/.test(k) && Number.isInteger(v) && v > 0 && v < 1000) c[k] = v;
    if (Object.keys(c).length) r.hj = { d: o.hj.d, c };
  }
  return Object.values(r).some((v) => v) ? r : null;
}
