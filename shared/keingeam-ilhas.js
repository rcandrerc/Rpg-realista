// KEINGEAM JOGADOR: CAÇAR NAS ILHAS DO NÍVEL DELE (André 2026-12-25: "ele conseguiu fazer missão da guilda?"). Em Vael os
// bichos vão até o Nv 48; ele chegava ao Nv 76 sem sair de lá, e o contrato e a Prova da Guilda pedem bicho da faixa dele. Como
// um jogador: na sessão de caça, com a mochila livre, vai à terra que tem campo do nível dele (Ilha do Meio, Aurora) pelo
// totem que já visitou, se o ouro dá, ou a nado pelo estreito, no joystick; lá toca o totem e caça. Mochila cheia, arma
// gasta, muita queda, hora da cidade ou fim do passeio: volta pela casinha (casaKeingeam).
// Fora do cérebro único, como o resto dele: não importa amiga.js, regra-bot.js, cla.js nem revanche.js.
import { KEINGEAM, CACA, GUILDA, TOTENS, MORTE, taxaTotem } from './dados.js';
import { planejarRota, terraId } from './rota.js';
import { fundoAgua } from './transporte.js';
import { zonaFechadaEm } from './historia.js';
import { durab } from './progresso.js';

const K = KEINGEAM, O = () => K.jogo.ilhas;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const TRAVESSIAS = {}; // 'de>para' -> [{ x, z, z2, m }]: de terra seca a terra seca, reto pelo mar (as terras ficam uma ao sul da outra)
function travessias(de, para) {
  const S = O().passos[`${de}>${para}`]; if (!S) return [];
  const l = TRAVESSIAS[`${de}>${para}`]; if (l) return l;
  const r = [], [x0, x1, z0, z1] = S;
  for (let x = x0; x <= x1; x += 20) {
    let ini = null;
    for (let z = z0; z <= z1; z += 2) {
      const T = terraId(x, z); if (fundoAgua(x, z) > 0.05) continue;
      if (T === de) ini = z; else if (T === para && ini != null) { r.push({ x, z: ini, z2: z, m: z - ini }); break; }
    }
  }
  return (TRAVESSIAS[`${de}>${para}`] = r.sort((a, b) => a.m - b.m).slice(0, 8));
}

export const KeingeamIlhas = {
  // o nível de bicho que o contrato de caça ou a Prova da Guilda pede agora (0 = nenhum)
  faixaGuildaKeingeam(j) {
    const g = j.prog.guilda; if (!g || !Array.isArray(g.of)) return 0;
    let a = g.pv === 1 ? j.prog.nivel - GUILDA.faixa : 0;
    for (const o of g.of) if (o.id in (g.at || {}) && g.at[o.id] < o.n) a = Math.max(a, o.k === 'caca' ? o.a : o.k === 'elite' ? j.prog.nivel - GUILDA.faixa : 0);
    return Math.max(0, a);
  },
  // o campo de uma das terras de O().terras: `pede` > 0 = o mais fraco que serve para a Guilda; senão o mais alto com folga de
  // `abaixo` níveis, onde ele caça sozinho sem cair (sem nenhum assim, o mais fraco)
  campoIlhaKeingeam(j, pede = 0) {
    const k = this.kein, nv = j.prog.nivel, bom = nv - O().abaixo; let m = null;
    for (const c of CACA) {
      if (c.boss || c.tunel || c.raca || c.nivel > nv || c.nivel < pede || !O().terras.includes(terraId(c.x, c.z)) || zonaFechadaEm(j.prog, c.x, c.z) || (k.campoVazio?.[c.id] || 0) > this.tempo) continue;
      if (!m || (m.nivel > bom || pede ? c.nivel < m.nivel : c.nivel <= bom && c.nivel > m.nivel)) m = c;
    }
    return m;
  },
  // escolhe para onde: o que a Guilda pede, se não caiu demais lá há pouco; senão o campo com folga
  destinoIlhaKeingeam(j, t) {
    const k = this.kein, pede = t < (k.faixaT || 0) ? 0 : this.faixaGuildaKeingeam(j), g = pede && this.campoIlhaKeingeam(j, pede), c = g || this.campoIlhaKeingeam(j);
    return c && { c, id: c.id, terra: terraId(c.x, c.z), nv: c.nivel, x: c.x, z: c.z, guilda: g ? 1 : 0 };
  },
  livresKeingeam(j) { return j.prog.mochila.filter((o) => !o).length; },
  // hora de sair? Só na sessão de caça, com o campo de casa fraco demais. true = saiu neste passo
  sairIlhaKeingeam(j, t) {
    const k = this.kein, S = O(); if (!S?.ligado || k.ilha || t < (k.ilhaT || 0) || j.time || this.emCombate(j) || K.jogo.cidade.sessoes.includes(k.cab.s.atividade)) return false;
    k.ilhaT = t + 60e3;
    if (S.terras.includes(terraId(j.x, j.z)) || this.livresKeingeam(j) < S.livres || this.gastoKeingeam(j)) return false;
    const D = this.destinoIlhaKeingeam(j, t), casa = this.campoKeingeam(j);
    if (!D || D.nv < (casa?.nivel || 0) + S.melhor) return false;
    const { c, ...I } = D; k.ilha = { ...I, t };
    k.alvo = null; if (j.leveRota) this.leveParar(K.id, null);
    k.cab.anotar(t, 'ilha', `vai caçar em ${c.nome || S.nomes[k.ilha.terra]}, campo Nv ${c.nivel}${I.guilda ? ', o que a Guilda pede' : ''} (o de casa é Nv ${casa?.nivel || 0})`);
    return true;
  },
  gastoKeingeam(j) { return Object.values(j.prog.equip || {}).some((it) => it?.k && durab(it) <= MORTE.durMax * K.jogo.bolsa.gasta); },
  // 'viaja' = a caminho (nada mais neste passo); 'la' = está caçando na ilha; null = sem passeio
  ilhaKeingeam(j, t) {
    const k = this.kein, I = k.ilha, S = O(); if (!I) return null;
    const T = terraId(j.x, j.z), fim = (por) => {
      k.cab.anotar(t, 'ilha', por); k.ilha = null; k.campo = null; k.alvo = null; j.leveJoy = null; k.ilhaT = t + S.descansa * 60e3; if (j.leveRota) this.leveParar(K.id, null);
      return null;
    };
    if (I.nado) return this.nadaKeingeam(j, t) ? 'viaja' : fim('não conseguiu atravessar a nado');
    if (T === I.terra) {
      if (!I.chegou) { I.chegou = t; k.campo = null; k.cab.anotar(t, 'ilha', `chegou em ${S.nomes[T]}`); }
      if (K.jogo.cidade.sessoes.includes(k.cab.s.atividade)) return fim('volta da ilha: hora de cuidar da cidade');
      if (this.livresKeingeam(j) <= S.cheia) return fim('volta da ilha: mochila cheia');
      if (this.gastoKeingeam(j)) return fim('volta da ilha: equipamento gasto');
      const caiu = (k.mortesT || []).filter((x) => x > (I.campoT || I.chegou)).length >= S.mortes;
      if (caiu && !I.guilda) { fim('volta da ilha: morreu demais'); k.ilhaT = t + S.medo * 60e3; return null; }
      if (caiu) k.faixaT = t + S.medo * 60e3;
      if (I.guilda && (caiu || !this.faixaGuildaKeingeam(j))) { // já fez o que a Guilda pedia, ou lá é forte demais: vai para o campo com folga
        const D = this.destinoIlhaKeingeam(j, t); if (!D) return fim('volta da ilha');
        const { c, ...N } = D; k.cab.anotar(t, 'ilha', `${caiu ? 'forte demais aqui' : 'fez o que a Guilda pedia'}: muda para o campo Nv ${c.nivel}`);
        k.campo = null; k.alvo = null; if (N.terra !== T) { k.ilha = { ...N, t }; return 'viaja'; } Object.assign(I, N, { campoT: t });
      }
      if (t - I.chegou > S.fica * 60e3) return fim('volta da ilha: já caçou bastante');
      return this.totemDaIlhaKeingeam(j, t) ? 'viaja' : 'la';
    }
    if (t - I.t > S.desiste * 60e3) return fim('desistiu de ir à ilha: não chegou');
    if (j.vila) return 'viaja'; // canalizando no totem
    if (this.emCombate(j)) { const e = this.perigoKeingeam(j, 8); if (e) { this.baterKeingeam(j, e, t); return 'viaja'; } }
    if (T === 0) return j.leveRota ? 'viaja' : fim('caiu na água no caminho da ilha');
    return this.totemIlhaKeingeam(j, t, T) || this.estreitoKeingeam(j, T) ? 'viaja' : fim('não achou caminho para a ilha');
  },
  // o totem da ilha onde está, ainda não tocado: passa nele (é onde ele levanta se cair, e a próxima ida é direta)
  totemDaIlhaKeingeam(j, t) {
    const I = this.kein.ilha, T = terraId(j.x, j.z); if (I.tocou === T || this.emCombate(j)) return false;
    const l = TOTENS.lista.filter((o) => terraId(o.x, o.z) === T).sort((a, b) => dist(a, j) - dist(b, j)), o = l[0];
    if (!o || l.some((q) => (j.prog.totens || []).includes(q.id)) || t - (I.totemT ??= t) > 5 * 60e3) { I.tocou = T; return false; }
    if (!j.leveRota) this.leveIrKein(j, o, { aPe: 1 });
    if (!j.leveRota) { I.tocou = T; return false; }
    return true;
  },
  // o par de totens da terra onde está (T) para a terra I.terra: { de, para, pago }, ou null se não conhece ou não cabe no bolso
  parIlhaKeingeam(j, T, I) {
    const q = j.prog; if (this.motivoCarga(j)) return null;
    const l = [...TOTENS.lista.filter((o) => (q.totens || []).includes(o.id)), ...this.totensCidadeDe(this.racaDe(j))];
    let de = null, para = null;
    for (const o of l) if (terraId(o.x, o.z) === T && (!de || dist(o, j) < dist(de, j))) de = o;
    const taxa = (o) => (o.cidade ? this.taxaTotemCidade(j, de, o) : taxaTotem(de, o));
    if (de) for (const o of l) if (terraId(o.x, o.z) === I.terra && !zonaFechadaEm(q, o.x, o.z) && taxa(o) <= (q.ouro | 0) * O().bolso && (!para || dist(o, I) < dist(para, I))) para = o;
    return para && { de, para, pago: taxa(para) };
  },
  // pelo totem: do mais perto que ele conhece na terra onde está para o da ilha, se a taxa cabe no bolso
  totemIlhaKeingeam(j, t, T) {
    const k = this.kein, I = k.ilha; if (I.semTotem) return false;
    const par = this.parIlhaKeingeam(j, T, I); if (!par) { I.semTotem = 1; return false; }
    const { de, para, pago } = par;
    if (dist(de, j) >= TOTENS.usar) {
      if (!j.leveRota || k.noAlvo !== 'totemIlha') { k.noAlvo = 'totemIlha'; this.leveIrKein(j, de, { aPe: 1 }); }
      if (!j.leveRota) I.semTotem = 1;
      return !!j.leveRota;
    }
    if (j.leveRota) this.leveParar(K.id, null);
    this.irTotem(K.id, para.id);
    if (!j.vila) { if ((I.tenta = (I.tenta || 0) + 1) > 40) I.semTotem = 1; return !I.semTotem; }
    k.cab.anotar(t, 'totem', `foi de totem para ${para.nome} (${pago} de ouro)`);
    return true;
  },
  // a nado: anda até a beira do estreito mais curto que tem caminho dos dois lados e entra na água
  estreitoKeingeam(j, T) {
    const k = this.kein, I = k.ilha;
    if (this.totemDaIlhaKeingeam(j, this.agoraKein())) return true; // no meio do caminho: toca o totem da Ilha do Meio
    if (I.de !== T) {
      I.de = T; I.passo = null; const vai = T < I.terra ? T + 1 : 0; let m = null;
      for (const p of travessias(T, vai)) {
        const a = planejarRota(this.mapa, j, { x: p.x, z: p.z }); if (a.bloqueio) continue;
        const alvo = vai === I.terra ? I : TOTENS.lista.find((o) => terraId(o.x, o.z) === vai), b = planejarRota(this.mapa, { x: p.x, z: p.z2 }, alvo); if (b.bloqueio) continue;
        const n = a.metros + b.metros + p.m * O().nadoM; if (!m || n < m.n) m = { ...p, n, vai };
      }
      I.passo = m;
    }
    const p = I.passo; if (!p) return false;
    if (dist(p, j) > 3) {
      if (!j.leveRota || k.noAlvo !== 'estreito') { k.noAlvo = 'estreito'; this.leveIrKein(j, p, { aPe: 1 }); }
      return !!j.leveRota;
    }
    if (j.leveRota) this.leveParar(K.id, null);
    I.nado = { x: p.x, z: p.z2 + 3, vai: p.vai, t: this.tempo, m: p.m }; k.cab.anotar(this.agoraKein(), 'ilha', `atravessa a nado para ${O().nomes[p.vai]} (${p.m} m)`);
    return true;
  },
  nadaKeingeam(j) {
    const I = this.kein.ilha, N = I.nado;
    if (dist(N, j) < 2.5 || (terraId(j.x, j.z) === N.vai && fundoAgua(j.x, j.z) <= 0.05)) { I.nado = null; this.leveMover(K.id, { mx: 0, mz: 0 }); return true; }
    if (this.tempo - N.t > 60 + N.m * 5) { I.nado = null; return false; }
    const d = dist(N, j); this.leveMover(K.id, { mx: (N.x - j.x) / d, mz: (N.z - j.z) / d });
    return true;
  },
};
