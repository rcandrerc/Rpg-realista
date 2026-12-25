// KEINGEAM JOGADOR: A GUERRA (André 2026-12-24: "ele tem que chegar no nível 5... tem os bots dele pra ajudar ele"). Do clã
// Nv 4 em diante o jogo pede Fragmento de Alma, que só cai de quem é da outra raça. Como um jogador:
// - na zona de guerra (acima da Trégua), luta com quem é da outra raça e está perto: qualquer um que chegue colado; mais
//   longe só quando o clã precisa de alma. Não mexe com quem é forte demais nem com quem é muito mais fraco
// - manda um recruta caçar alma (shared/keingeam-cidade.js ordensKeingeam)
// Os golpes são os do jogador, com o alvo escolhido no botão (usarHabQ com `j`, como o Trocar alvo do app).
// Fora do cérebro único, como o resto dele: não importa amiga.js, regra-bot.js, cla.js nem revanche.js.
import { KEINGEAM, CLA, almaDe } from './dados.js';
import { HABS, contar } from './progresso.js';

const K = KEINGEAM, O = () => K.jogo.guerra;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const KeingeamGuerra = {
  // quantos Fragmentos de Alma faltam para o próximo nível do clã (Baú do Clã e mochila dele contam)
  faltaAlmaKeingeam(j) {
    const c = j.prog.cla, N = c && CLA.niveis[(c.nv || 1) + 1]; if (!N?.alma) return 0;
    const alma = almaDe(this.racaDe(j));
    return Math.max(0, N.alma - contar(this.bauDoCla?.({ conta: j.conta })?.itens || [], alma) - contar(j.prog.mochila, alma));
  },
  rivalKeingeam(j) {
    const k = this.kein, S = O(), nv = j.prog.nivel | 0, ve = this.faltaAlmaKeingeam(j) > 0 ? S.ve : S.colado;
    let m = null, md = ve;
    for (const o of this.jogadores.values()) {
      if (!this.emGuerra(j, o, true) || o.morto || o.veiculo || (k.ignora?.[o.id] || 0) > this.tempo) continue;
      const n = o.prog?.nivel | 0; if (n > nv + S.acima || n < nv - S.abaixo) continue;
      const d = dist(o, j); if (d < md) { md = d; m = o; }
    }
    return m;
  },
  // true = está lutando com alguém da outra raça neste passo
  guerraKeingeam(j, t) {
    const k = this.kein, S = O(); if (!S?.ligado || !j.guerra || j.veiculo || j.prog.pack) { k.rival = null; return false; }
    const R = k.rival; let o = R && this.jogadores.get(R.id);
    if (R && (!o || o.morto || !this.emGuerra(j, o, true) || dist(o, j) > S.larga)) {
      if (o?.morto) { (k.ignora ||= {})[o.id] = this.tempo + S.deixa * 60; k.cab.anotar(t, 'guerra', `derrubou ${o.nome} da outra raça`); } // não fica esperando a mesma pessoa levantar para derrubar de novo
      o = null; k.rival = null;
    } else if (R) { // não acerta há um tempo (fugiu, muro no meio): larga
      if (o.vida < R.vida) R.t = this.tempo; R.vida = o.vida;
      if (this.tempo - R.t > S.semAcertar) { (k.ignora ||= {})[o.id] = this.tempo + 180; k.rival = null; if (j.leveRota) this.leveParar(K.id, null); return false; }
    }
    if (!o) {
      if (this.tempo < (k.rivalT || 0)) return false; k.rivalT = this.tempo + 1;
      if (j.vida < j.vidaMax * S.vida || !(o = this.rivalKeingeam(j))) return false;
      k.rival = { id: o.id, vida: o.vida, t: this.tempo }; k.alvo = null; k.cab.anotar(t, 'guerra', `foi pra cima de ${o.nome} (Nv ${o.prog?.nivel | 0})`);
    }
    this.baterRivalKeingeam(j, o);
    return true;
  },
  baterRivalKeingeam(j, o) {
    const k = this.kein, magia = j.modo === 'Magia', basico = magia ? 'cajado_basico' : 'espada_basico', H = HABS[basico], d = dist(o, j);
    const perto = magia ? K.jogo.distancia.magia + 1.5 : H.alcance;
    if (d > perto) { // vai até ele; só refaz o caminho se ele andou, e enxergando vai reto (refazer toda hora puxava ele de volta para a estrada)
      const fim = j.leveRota?.pontos?.at(-1);
      if (!fim || (dist(fim, o) > 2.5 && this.tempo - (k.irT ?? -9) > 0.6)) {
        k.irT = this.tempo; this.leveIrKein(j, o, { aPe: 1 });
        if (j.leveRota && d < 40 && this.visaoLivre(j, o)) { j.leveRota.pontos = [{ x: o.x, z: o.z }]; j.leveRota.i = 0; }
      }
      return;
    }
    if (j.leveRota) this.leveParar(K.id, null);
    const barra = j.prog.barras?.[magia ? 'cajado' : 'espada'] || [];
    const sk = this.tempo - (k.skillT ?? -9) > 2.5 ? barra.find((h) => HABS[h] && !HABS[h].basico && (HABS[h].libera || 1) <= j.prog.nivel && (j.cds[h] || 0) <= this.tempo && j.mana >= (HABS[h].mana || 0) + 5) : null;
    if (sk) k.skillT = this.tempo;
    this.usarHabQ(K.id, { id: sk || basico, dx: (o.x - j.x) / (d || 1), dz: (o.z - j.z) / (d || 1), j: o.id, b: true });
  },
};
