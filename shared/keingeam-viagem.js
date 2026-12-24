// KEINGEAM JOGADOR: LOJAS ALIADAS E TOTENS (André 2026-12-24: "que os bots e o Keingeam usem os teleportes e as lojas do outro...
// tem que ser do meu clã, Chama"; "ele pode usar a minha guilda dos aventureiros"). Como um jogador:
// - o ferreiro, a loja, o leilão, a alquimista e o quadro da Guilda mais perto: das vilas do começo ou de qualquer cidade de
//   clã da raça dele (shared/cidade.js oficiosDaRaca), contando o caminho pelo totem e o preço dele
// - em viagem longa vai até um totem que já visitou (ou o de uma cidade da raça dele), paga e sai no mais perto do destino
// Fora do cérebro único, como o resto dele: não importa amiga.js, regra-bot.js, cla.js nem revanche.js.
import { KEINGEAM, TOTENS, taxaTotem } from './dados.js';
import { planejarRota, terraId } from './rota.js';
import { zonaFechadaEm } from './historia.js';

const K = KEINGEAM, O = () => K.jogo.viagem;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const KeingeamViagem = {
  // o par de totens que serve para ir até p, em linha reta: { de, para, taxa, m (metros com a taxa pesada) } ou null
  parTotemKeingeam(j, p) {
    const q = j.prog, S = O(), tj = terraId(j.x, j.z), tp = terraId(p.x, p.z);
    if (j.veiculo || q.pack || this.motivoCarga(j) || tj === 0 || tj !== tp) return null;
    const l = [...TOTENS.lista.filter((t) => (q.totens || []).includes(t.id)), ...this.totensCidadeDe(this.racaDe(j))];
    let de = null, para = null;
    for (const t of l) if (terraId(t.x, t.z) === tj && (!de || dist(t, j) < dist(de, j))) de = t;
    if (!de) return null;
    const taxa = (t) => (t.cidade ? this.taxaTotemCidade(j, de, t) : taxaTotem(de, t));
    for (const t of l) if (t !== de && terraId(t.x, t.z) === tp && taxa(t) <= (q.ouro | 0) * S.bolso && !zonaFechadaEm(q, t.x, t.z) && (!para || dist(t, p) < dist(para, p))) para = t;
    return para && { de, para, taxa: taxa(para), m: dist(j, de) + dist(para, p) + taxa(para) * S.ouroM };
  },
  // o NPC da função mais perto do lado dele, na mesma terra, até `longe` m; null = nenhum
  oficioKeingeam(j, funcoes, longe = Infinity) {
    let m = null, md = longe; const tj = terraId(j.x, j.z);
    for (const o of this.oficiosDaRaca(this.racaDe(j), funcoes)) {
      if (terraId(o.x, o.z) !== tj || this.semRotaKeingeam(o) || zonaFechadaEm(j.prog, o.x, o.z)) continue;
      let d = dist(o, j); if (d > O().longe) d = Math.min(d, this.parTotemKeingeam(j, o)?.m ?? Infinity);
      if (d < md) { md = d; m = o; }
    }
    return m;
  },
  // indo até p: compensa o totem? Anda até a pedra e, do lado dela, pede a viagem (irTotem, o botão do jogador).
  // true = cuidou da ida (quem chamou não anda até p agora)
  totemKeingeam(j, p, extra = {}) {
    const k = this.kein, S = O(), d = dist(p, j);
    if (j.vila?.totem) return true;
    if (extra.aPe || extra.alvo || d < S.longe || this.tempo < (k.semTotem || 0) || this.emCombate(j)) return false;
    const T = this.parTotemKeingeam(j, p); if (!T || T.m + S.ganho >= d * 1.6) return false; // a estrada nunca passa muito disso: nem planeja
    const r = planejarRota(this.mapa, j, p), a = planejarRota(this.mapa, j, T.de), b = planejarRota(this.mapa, T.para, p);
    if (a.bloqueio || b.bloqueio || (!r.bloqueio && a.metros + b.metros + T.taxa * S.ouroM + S.ganho >= r.metros)) return false;
    if (dist(T.de, j) >= TOTENS.usar) {
      j.leveIrT = -9; this.leveIr(K.id, { x: T.de.x, z: T.de.z, nome: '' });
      if (j.leveRota) return true;
      k.semTotem = this.tempo + S.espera; return false;
    }
    if (j.leveRota) this.leveParar(K.id, null);
    this.irTotem(K.id, T.para.id);
    if (!j.vila) { k.semTotem = this.tempo + S.espera; return false; } // não deixou: vai pela estrada
    k.cab.anotar(this.agoraKein(), 'totem', `foi de totem para ${T.para.nome} (${T.taxa} de ouro)`);
    return true;
  },
};
