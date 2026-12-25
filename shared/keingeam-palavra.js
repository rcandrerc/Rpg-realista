// KEINGEAM CUMPRE O QUE FALA (André 2026-12-25: "se ele fala que vem, ele vai vir... se ele não entender, ele sempre responde
// que não, ou pergunta: o que você quer? E se entender e for conveniente pra ele, ele faz"). Três partes:
// - shared/keingeam-pedido.js: o que a pessoa pediu. O que o corpo dele não sabe fazer vira "não vai dar agora"; sem dizer o quê, ele pergunta
// - podeIrKeingeam: antes de dizer que vai, o corpo confere se dá para chegar (missão, mar, outra terra, área fechada, caminho)
// - caminhoKeingeam: disse que vai = vai até a pessoa, de qualquer nível, avisa quando chega e avisa se não conseguiu
// Fora do cérebro único, como o resto dele: não importa amiga.js, regra-bot.js, cla.js nem revanche.js.
import { KEINGEAM } from './dados.js';
import { planejarRota, terraId } from './rota.js';
import { fundoAgua } from './transporte.js';
import { zonaFechadaEm } from './historia.js';

const K = KEINGEAM, O = () => K.jogo.palavra;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const KeingeamPalavra = {
  // onde ficar para ajudar essa pessoa: ela mesma ou, no convés e na água, a terra firme mais perto (o cais). null = no mar
  lugarDeKeingeam(o) {
    const seco = (x, z) => terraId(x, z) > 0 && fundoAgua(x, z) <= 0.05;
    if (seco(o.x, o.z)) return { x: o.x, z: o.z };
    for (let r = 3; r <= O().cais; r += 3) for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r; if (seco(x, z)) return { x, z };
    }
    return null;
  },
  // dá para ir até essa pessoa agora? null = dá; senão o motivo, que escolhe a fala (keingeam-falas.js NAO_DA)
  podeIrKeingeam(conta) {
    const j = this.kein.j, o = this.porConta(conta); if (!j || !o || o.criando || this.outraRaca?.(o, j)) return 'Longe';
    if (j.prog.repA || this.corridaDe(j) || this.kein.boss?.bateu) return 'Ocupado';
    if (this.corridaDe(o)) return 'Longe'; // ela está dentro de uma dungeon
    const L = this.lugarDeKeingeam(o); if (!L) return 'Mar';
    if (zonaFechadaEm(j.prog, L.x, L.z)) return 'Longe';
    const T = terraId(j.x, j.z), I = { terra: terraId(L.x, L.z), ...L };
    if (T !== I.terra) return this.parIlhaKeingeam(j, T, I) ? null : 'Longe'; // outra terra: só pelo totem; a nado levaria minutos
    const r = dist(L, j) > K.jogo.reto.ate ? planejarRota(this.mapa, j, L) : null;
    return r?.bloqueio ? 'Caminho' : null;
  },
  // disse que vai: larga o que fazia. tarefa: 'packs' e 'vir' = fica por perto; 'luta' = caça perto dela
  prometeKeingeam(ac, t) {
    const k = this.kein, j = k.j, S = O(); if (!j) return;
    k.junto = { conta: ac.conta, tarefa: ac.tarefa || 'luta', t, ate: t + S.chega * 60e3, mortes: 0 };
    k.ilha = null; k.missao = null; k.noAlvo = null; k.alvo = null; k.dg = null; k.boss = null; k.soltou = 0; k.quieto = null; j.leveJoy = null;
    if (j.leveRota && !this.emCombate(j)) this.leveParar(K.id, null);
  },
  // onde ele está nisso, para a conversa ("cadê você?"): null = não está indo a ninguém
  indoKeingeam(conta) {
    const k = this.kein, J = k.junto, o = J?.conta === conta && k.j && this.porConta(conta); if (!o) return null;
    return { chegou: !!J.chegou, m: Math.max(10, Math.round(dist(o, k.j) / 10) * 10) };
  },
  largaKeingeam(por, chave = null) {
    const k = this.kein, t = this.agoraKein(), P = k.junto && k.cab.pessoa(k.junto.conta); if (!P) return;
    k.cab.anotar(t, 'palavra', `${por} (${P.nome})`); k.cab.s.junto = null;
    if (chave) { const f = k.cab.falar(chave, P, t); this.dizerKeingeam(k.junto.conta, f.fala, 2, 'pm'); }
    k.junto = null; k.alvo = null; if (k.j?.leveRota) this.leveParar(K.id, null);
  },
  // a caminho de quem ele disse que ia. true = cuidou deste passo
  caminhoKeingeam(j, t) {
    const k = this.kein, J = k.junto, S = O(); if (!J?.tarefa) return false;
    const o = this.porConta(J.conta); if (!o) { this.largaKeingeam('a pessoa saiu do jogo'); return false; }
    if (t > J.ate) { this.largaKeingeam(J.chegou ? 'terminou de ajudar' : 'não conseguiu chegar a tempo', J.chegou ? 'ajudaTerminou' : 'ajudaNaoConsegui'); return false; }
    if (J.chegou && dist(o, j) <= S.volta) return false;
    const L = this.lugarDeKeingeam(o); if (!L) { this.largaKeingeam('a pessoa foi para o mar', 'ajudaNaoConsegui'); return false; }
    if (!J.chegou && dist(L, j) <= S.perto) {
      J.chegou = t; J.ate = t + (J.tarefa === 'luta' || J.tarefa === 'dungeon' ? S.luta : S.fica) * 60e3; J.anda = null; if (j.leveRota) this.leveParar(K.id, null);
      const P = k.cab.pessoa(J.conta); k.cab.anotar(t, 'palavra', `chegou em ${P.nome}, como disse (${Math.round((t - J.t) / 1000)} s)`);
      const f = k.cab.falar('ajudaCheguei', P, t); this.dizerKeingeam(J.conta, f.fala, 1, 'local');
      return true;
    }
    if (J.chegou && dist(L, j) <= S.perto) return false;
    // outra terra: o totem
    const T = terraId(j.x, j.z), I = { terra: terraId(L.x, L.z), ...L };
    if (T !== I.terra) {
      k.ilha = J.I = { ...(J.I?.terra === I.terra ? J.I : {}), ...I, t }; const vai = this.totemIlhaKeingeam(j, t, T); k.ilha = null;
      if (!vai) this.largaKeingeam('sem totem para a terra da pessoa', 'ajudaNaoConsegui');
      return vai;
    }
    // sem sair do lugar por S.preso s, fora de luta: avisa em vez de sumir
    if (!J.anda || dist(J.anda, j) > 6 || this.emCombate(j)) J.anda = { x: j.x, z: j.z, t };
    else if (t - J.anda.t > S.preso * 1000) { this.largaKeingeam('ficou preso no caminho', 'ajudaNaoConsegui'); return false; }
    if (!j.leveRota || dist(j.leveRota.pontos.at(-1), L) > 8) this.leveIrKein(j, L);
    return true;
  },
};
