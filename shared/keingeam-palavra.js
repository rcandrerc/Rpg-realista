// KEINGEAM CUMPRE O QUE FALA (André 2026-12-25: "se ele fala que vem, ele vai vir... se ele não entender, ele sempre responde
// que não, ou pergunta: o que você quer? E se entender e for conveniente pra ele, ele faz"). Três partes:
// - shared/keingeam-pedido.js: o que a pessoa pediu. O que o corpo dele não sabe fazer vira "não vai dar agora"; sem dizer o quê, ele pergunta
// - podeIrKeingeam: antes de dizer que vai, o corpo confere se dá para chegar (missão, mar, outra terra, área fechada, caminho)
// - caminhoKeingeam: disse que vai = vai até a pessoa, de qualquer nível, avisa quando chega e avisa se não conseguiu
// Fora do cérebro único, como o resto dele: não importa amiga.js, regra-bot.js, cla.js nem revanche.js.
import { KEINGEAM, TOTENS, LAGOS, PONTES_MUNDO, MERCADORES_MUNDO, CACA, DUNGEONS } from './dados.js';
import { planejarRota, terraId, naPonte } from './rota.js';
import { fundoAgua } from './transporte.js';
import { zonaFechadaEm } from './historia.js';

const K = KEINGEAM, O = () => K.jogo.palavra;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// a terra de um ponto; na ponte e no chão seco que o mapa não numera (a passagem para o Juncal, z 280 a 330) vale a mais perto:
// ele desistia ali no meio achando que a pessoa estava noutra ilha (ensaio 25/12)
export function terraPe(x, z) {
  const T = terraId(x, z); if (T || (!naPonte(x, z) && fundoAgua(x, z) > 0.05)) return T;
  for (let r = 4; r <= 120; r += 4) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, v = terraId(x + Math.sin(a) * r, z + Math.cos(a) * r); if (v > 0) return v; }
  return 0;
}
const SEGUE = ['seguir', 'dungeon']; // fica colado na pessoa, em vez de só por perto
const simples = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ');
const MUDAS = new Set(['vila', 'lago', 'ponte', 'campo', 'clareira dos', 'dona', 'seu', 'velho', 'costa', 'ilha', 'para', 'aqui', 'perto']);
let LUGARES_KEIN = null; // nomes que um jogador conhece do mapa
const lugares = () => (LUGARES_KEIN ||= [...TOTENS.lista, ...LAGOS, ...PONTES_MUNDO, ...MERCADORES_MUNDO, ...CACA, ...DUNGEONS.map((G) => ({ nome: G.nome, ...G.T?.amostras?.[0] }))]
  .filter((l) => l.nome && Number.isFinite(l.x)).map((l) => ({ nome: l.nome, x: l.x, z: l.z, w: simples(l.nome).split(/ +/).filter((w) => w.length > 3) })));

export const KeingeamPalavra = {
  // ---------------- onde a pessoa está, só como um jogador saberia ----------------
  // ele a enxerga no mapa (mesmo time) ou na frente dele
  veKeingeam(o) { const j = this.kein.j; return !!(j && o && ((j.time && j.time === o.time) || (dist(o, j) <= O().vista && Math.abs((o.y || 0) - (j.y || 0)) < 20 && !o.caverna === !j.caverna))); },
  // vendo: ela mesma. Senão, o lugar que ela disse. null = não sabe
  ondeKeingeam(o) {
    if (this.veKeingeam(o)) return o;
    const D = this.kein.disse?.[o.conta]; return D && this.agoraKein() - D.t < O().disse * 60e3 ? D : null;
  },
  // "tô no Juncal": guarda o lugar dito. false = não conhece. Nome repetido (dois campos dos lobos): o mais perto dele
  lugarDitoKeingeam(conta, n) {
    const k = this.kein, j = k.j, o = this.porConta(conta); if (!j || !o) return false;
    let m = null;
    if (/\b(minha|na nossa) (base|cidade|casa)\b/.test(n)) { const B = this.baseDe?.(o); if (B) m = { nome: 'cidade dele', x: B.x, z: B.z }; }
    else { const W = new Set(simples(n).split(/ +/)); let q = 0;
      for (const l of lugares()) {
        const c = l.w.filter((w) => W.has(w)); if (!c.some((w) => !MUDAS.has(w))) continue;
        const v = c.length + c.length / l.w.length; if (v > q || (v === q && dist(l, j) < dist(m, j))) { q = v; m = l; }
      } }
    if (!m) return false;
    (k.disse ||= {})[conta] = { x: m.x, z: m.z, nome: m.nome, t: this.agoraKein() }; return true;
  },
  // pode chamar a pessoa para o time agora? (é amigo, e nenhum dos dois está em time com outra gente)
  podeTimeKeingeam(conta) {
    const j = this.kein.j, o = this.porConta(conta); if (!j || !o || !j.amigos?.has(conta) || j.time === o.time && j.time) return false;
    return (!o.time || this.timeSoDoCla(o)) && (!j.time || this.timeSoDoCla(j));
  },
  // onde ficar para ajudar essa pessoa: ela mesma ou, no convés e na água, a terra firme mais perto (o cais). null = no mar
  lugarDeKeingeam(o) {
    const seco = (x, z) => naPonte(x, z) || fundoAgua(x, z) <= 0.05 && terraPe(x, z) > 0;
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
    const S = this.ondeKeingeam(o); if (!S) return 'Onde'; // não está em time, não vê e ela não disse: pergunta
    if (S === o && this.corridaDe(o)) return 'Longe'; // ela está dentro de uma dungeon
    const L = S === o ? this.lugarDeKeingeam(o) : { x: S.x, z: S.z }; if (!L) return 'Mar';
    if (zonaFechadaEm(j.prog, L.x, L.z)) return 'Longe';
    const T = terraPe(j.x, j.z), I = { terra: terraPe(L.x, L.z), ...L };
    if (T !== I.terra) return this.parIlhaKeingeam(j, T, I) ? null : 'Longe'; // outra terra: só pelo totem; a nado levaria minutos
    const r = dist(L, j) > K.jogo.reto.ate ? planejarRota(this.mapa, j, L) : null;
    return r?.bloqueio ? 'Caminho' : null;
  },
  // disse que vai: larga o que fazia. tarefa: 'packs' e 'vir' = fica por perto; 'luta' = caça perto dela
  prometeKeingeam(ac, t) {
    const k = this.kein, j = k.j, S = O(); if (!j) return;
    k.junto = { conta: ac.conta, tarefa: ac.tarefa || 'luta', t, ate: t + S.chega * 60e3, mortes: 0, time: !!(j.time && j.time === this.porConta(ac.conta)?.time) };
    k.ilha = null; k.missao = null; k.noAlvo = null; k.alvo = null; k.dg = null; k.boss = null; k.soltou = 0; k.quieto = null; j.leveJoy = null;
    if (j.leveRota && !this.emCombate(j)) this.leveParar(K.id, null);
  },
  // onde ele está nisso, para a conversa ("cadê você?"): null = não está indo a ninguém
  indoKeingeam(conta) {
    const k = this.kein, J = k.junto, o = J?.conta === conta && k.j && this.porConta(conta); if (!o) return null;
    return { chegou: !!J.chegou, m: Math.max(10, Math.round(dist(this.veKeingeam(o) ? o : J.alvo || this.ondeKeingeam(o) || k.j, k.j) / 10) * 10), segue: SEGUE.includes(J.tarefa) };
  },
  largaKeingeam(por, chave = null) {
    const k = this.kein, t = this.agoraKein(), P = k.junto && k.cab.pessoa(k.junto.conta); if (!P) return;
    k.cab.anotar(t, 'palavra', `${por} (${P.nome})`); k.cab.s.junto = null;
    if (chave) { const f = k.cab.falar(chave, P, t); this.dizerKeingeam(k.junto.conta, f.fala, 2, 'pm'); }
    k.junto = null; k.alvo = null; if (k.j?.leveRota) this.leveParar(K.id, null);
  },
  // a pessoa saiu do time (ou o desfez): larga o chamado na hora e, se ela não se despediu, pergunta uma vez por quê. Queda de
  // conexão não é despedida: a vaga dela fica no time (ausentarDoTime) e ela não está no jogo
  fimDoTimeKeingeam(j, t) {
    const k = this.kein, eles = new Set((j.time?.membros || []).map((id) => this.jogadores.get(id)).filter((o) => o && o !== j && !o.bot && o.conta).map((o) => o.conta)), antes = k.comTime || new Set(); k.comTime = eles;
    for (const c of eles) if (!antes.has(c) && k.cab.s.pessoas[c]) k.cab.s.pessoas[c].livre = null; // time novo: de volta
    for (const c of antes) {
      const o = !eles.has(c) && this.porConta(c); if (!o) continue;
      const com = k.junto?.conta === c, tarefa = com ? k.junto.tarefa : null, P = k.cab.pessoa(c); if (com) this.largaKeingeam('saíram do time'); else if (antes.size > 1) continue; // um terceiro saiu: não é com ele
      if (this.corridaDe(o) || o.prog?.repA) { P.esperando = null; continue; } // foi o jogo que tirou (dungeon cheia, missão de clã aliado)
      const f = k.cab.quebrouTime(P, tarefa, t); if (f) k.fila = k.fila.filter((x) => x.conta !== c); // o "tô indo" que ainda ia sair não sai depois da pergunta
      if (f) this.dizerKeingeam(c, f.fala, f.atraso, 'pm');
    }
  },
  // a caminho de quem ele disse que ia. true = cuidou deste passo
  caminhoKeingeam(j, t) {
    const k = this.kein, J = k.junto, S = O(); if (!J?.tarefa) return false;
    const o = this.porConta(J.conta); if (!o) { J.time = false; if (t - (J.caiu ||= t) > S.queda * 60e3) this.largaKeingeam('a pessoa saiu do jogo'); return false; } // caiu: caça ali por perto (juntoKeingeam) e espera ela voltar
    J.caiu = 0;
    if (t > J.ate) { this.largaKeingeam(J.chegou ? 'terminou de ajudar' : 'não conseguiu chegar a tempo', J.chegou ? 'ajudaTerminou' : 'ajudaNaoConsegui'); return false; }
    const segue = SEGUE.includes(J.tarefa), ve = this.veKeingeam(o), junto = !!(j.time && j.time === o.time);
    if (segue && J.time && !junto) { this.largaKeingeam('saíram do time'); return false; } // o time acabou: volta para as coisas dele
    J.time = junto;
    if (ve) { J.alvo = { x: o.x, z: o.z }; if (k.disse) delete k.disse[J.conta]; } else J.alvo = this.ondeKeingeam(o) || J.alvo;
    if (!J.alvo || (!ve && dist(J.alvo, j) <= (j.leveRota ? 4 : S.perto + 4))) return this.perdeuKeingeam(J, t); // ainda andando (descendo a encosta ao lado, 26/12): termina o caminho antes. Chegou onde ela disse (ou onde a viu por último) e não a vê
    if (ve && J.chegou && dist(o, j) <= (segue && !this.emCombate(j) ? S.colado : S.volta)) { J.sumiu = 0; return false; }
    if (segue && (ve && this.corridaDe(o))) { if (t - (J.sumiu ||= t) > S.espera * 60e3) { this.largaKeingeam('a pessoa entrou na dungeon sem ele'); return false; } if (j.leveRota) this.leveParar(K.id, null); return true; }
    const L = ve ? this.lugarDeKeingeam(o) : J.alvo;
    if (!L && segue && t - (J.sumiu ||= t) < S.espera * 60e3) { if (j.leveRota) this.leveParar(K.id, null); return true; } // foi nadar um pouco: espera na beira
    if (L) J.sumiu = 0;
    if (!L) { this.largaKeingeam('a pessoa foi para o mar', 'ajudaNaoConsegui'); return false; }
    if (!J.chegou && ve && dist(L, j) <= S.perto) {
      J.chegou = t; J.ate = t + (segue ? S.segue : J.tarefa === 'luta' ? S.luta : S.fica) * 60e3; J.anda = null; if (j.leveRota) this.leveParar(K.id, null);
      const P = k.cab.pessoa(J.conta); k.cab.anotar(t, 'palavra', `chegou em ${P.nome}, como disse (${Math.round((t - J.t) / 1000)} s)`);
      const f = k.cab.falar(segue ? 'ajudaSigo' : 'ajudaCheguei', P, t); this.dizerKeingeam(J.conta, f.fala, 1, 'local');
      return true;
    }
    if (J.chegou && ve && dist(L, j) <= S.perto) return false;
    // outra terra: o totem
    const T = terraPe(j.x, j.z), I = { terra: terraPe(L.x, L.z), ...L };
    if (T !== I.terra) {
      k.ilha = J.I = { ...(J.I?.terra === I.terra ? J.I : {}), ...I, t }; const vai = this.totemIlhaKeingeam(j, t, T); k.ilha = null;
      if (!vai) this.largaKeingeam('sem totem para a terra da pessoa', 'ajudaNaoConsegui');
      return vai;
    }
    // sem sair do lugar por S.preso s, fora de luta: avisa em vez de sumir
    if (!J.anda || dist(J.anda, j) > 6 || this.emCombate(j)) J.anda = { x: j.x, z: j.z, t };
    else if (t - J.anda.t > S.preso * 1000) { this.largaKeingeam('ficou preso no caminho', 'ajudaNaoConsegui'); return false; }
    if (!j.leveRota || dist(j.leveRota.pontos.at(-1), L) > (segue && ve ? 4 : 8)) { if (segue && J.chegou && this.tempo - (J.irT ?? -9) < 0.7) return true; J.irT = this.tempo; this.leveIrKein(j, L, segue && dist(L, j) < 25 ? { aPe: 1 } : {}); }
    return true;
  },
  // não sabe mais onde ela está: pergunta, em vez de adivinhar
  perdeuKeingeam(J, t) {
    const k = this.kein, P = k.cab.pessoa(J.conta); if (k.disse) delete k.disse[J.conta];
    this.largaKeingeam('chegou e não viu a pessoa'); const f = k.cab.pedirOnde(P, 'ajuda', J.tarefa, t, 'ondeNaoTeVi');
    this.fazerKeingeam({ ...f, conta: J.conta, canal: 'pm' }, t); return false;
  },
  // seguindo: ajuda no bicho em que a pessoa está batendo (mesmo acima do nível dele). Só puxa bicho novo quando ela para no
  // spot; andando, vai atrás sem puxar nada. undefined = não está seguindo ninguém
  presaSeguindoKeingeam(j) {
    const J = this.kein.junto, o = J && SEGUE.includes(J.tarefa) && J.chegou && this.porConta(J.conta); if (!o) return undefined;
    if (!J.o || dist(J.o, o) > 1.5) J.o = { x: o.x, z: o.z, t: this.tempo };
    let m = null, md = Infinity;
    for (const e of this.inimigos) {
      if (e.morto || e.sub || e.cr || dist(e, o) > 22 || (this.kein.ignora?.[e.id] || 0) > this.tempo) continue;
      if (!(e.vida < e.vidaMax || e.alvo === o.id || e.alvo === K.id)) continue; const d = dist(e, o) + (o.leveMira === e.id ? -30 : 0); if (d < md) { md = d; m = e; }
    }
    return m || (this.tempo - J.o.t > 2 ? undefined : null);
  },
};
