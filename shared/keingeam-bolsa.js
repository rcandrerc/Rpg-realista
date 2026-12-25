// KEINGEAM JOGADOR: A MOCHILA E O OURO (André 2026-12-24 14:24 BRT, vendo ele no jogo: "ele tem livro pra aprender e não
// aprende... tem um cajado pra usar melhor do que o que ele tem e não usa... gold ele tá fudido, tem 20 gold"; 14:26: "é
// mago, mas continua usando equipamento comum, todo quebrado, tendo equipamento raro na bag"). Como jogador, pelos botões:
// - Tomo: lê (item 'usar') quando a barra de usos da habilidade enche; o que não serve mais vai para a venda
// - equipamento: veste a peça da mochila que deixa ele mais forte (a conta do status do jogo, calcularStatus)
// - mochila cheia (André 24/12 15:11 BRT: "não adianta nele catar mais recurso... ter a iniciativa de comprar mais bags, vender
//   o que não é útil no leilão ou no NPC, e o que é útil ele guardar"): compra página da mochila, anuncia o que tem valor no
//   leiloeiro (Casa do Comércio de uma cidade da raça dele) e guarda material no Baú do Clã
// - cidade: mochila quase cheia ou peça gasta, vai à vila: vende a tralha (equipamento pior e Tomo inútil) e conserta
// Como o resto do Keingeam, fica FORA do cérebro único: nada aqui usa shared/amiga.js, cla.js nem regra-bot.js.
import { KEINGEAM, ITENS, LUGARES, MORTE, MOCHILA_PAGINAS, PAGINA_PRECO } from './dados.js';
import { contar, HABS, calcularStatus, passivasDe, quebrado, durab, custoConserto, reforcoOk, usosParaSubir, NIVEL_SEM_TOMO } from './progresso.js';
import { LEILAO } from './leilao.js';

const K = KEINGEAM, O = () => K.jogo.bolsa;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ARMA = { espada: 'Espada', cajado: 'Magia' };
const ehEquip = (k) => !!ITENS[k]?.lugar; // a mesma conta de shared/progresso.js

export const KeingeamBolsa = {
  // true quando cuidou da mochila neste passo (andando para a vila): o resto do jogo espera
  bolsaKeingeam(j, t) {
    const k = this.kein, S = O(); if (!S?.ligado || this.emCombate(j)) return false;
    this.depoisDeEvoluirKeingeam(j, t);
    if (!j.fabrica && t - (k.bolsaT || -1e12) >= S.cada * 1000) { // no meio da evolução não mexe: vestir de volta a peça cancelava
      k.bolsaT = t; this.tomosKeingeam(j, t); this.equiparKeingeam(j, t); this.paginaKeingeam(j, t);
    }
    const v = this.forjaKeingeam(j, t) || this.leilaoKeingeam(j, t) || this.vilaKeingeam(j, t) || this.guardarUtilKeingeam(j, t);
    if (!v) { k.vila = null; return false; }
    if (k.vila !== v.o) { k.vila = v.o; k.cab.anotar(t, 'bolsa', v.texto); }
    return true;
  },
  // lê o Tomo que está pronto para ler (Nv certo e barra de usos cheia)
  tomosKeingeam(j, t) {
    const p = j.prog;
    p.mochila.forEach((it, i) => {
      if (it?.k !== 'tomo' || !HABS[it.h]) return;
      const s = p.habs?.[it.h] || { nv: 1, uso: 0 };
      if (s.nv === it.nv - 1 && s.uso >= usosParaSubir(s.nv)) {
        this.item(K.id, { acao: 'usar', i });
        if ((p.habs?.[it.h]?.nv | 0) === it.nv) this.kein.cab.anotar(t, 'bolsa', `leu o Tomo e subiu ${HABS[it.h].nome} para o Nv ${it.nv}`);
      }
    });
  },
  // a força dele com esse equipamento no jeito de lutar (espada: dano físico; cajado: dano mágico), com a vida que aguenta
  poderKeingeam(p, equip, modo) {
    let st; try { st = calcularStatus({ ...p, equip }, passivasDe(p)); } catch { return 0; }
    const dano = modo === 'Magia' ? st.danoMagico : st.danoFisico;
    return dano * (1 + st.critico) * Math.sqrt(st.vidaMax / Math.max(0.05, 1 - st.reducao));
  },
  // veste o que deixa ele mais forte: a arma pelo jeito dela (espada e cajado têm lugar próprio), o resto pelo jeito que ele luta
  equiparKeingeam(j, t) {
    const p = j.prog, modo = this.kein.modo || this.kein.cab.s.arma || 'Espada';
    for (let volta = 0; volta < LUGARES.length; volta++) {
      let melhor = null;
      p.mochila.forEach((it, i) => {
        if (!it || !ehEquip(it.k) || quebrado(it) || !reforcoOk(it, p.atr)) return;
        const l = ITENS[it.k].lugar, m = ARMA[l] || modo;
        const agora = this.poderKeingeam(p, p.equip, m), com = this.poderKeingeam(p, { ...p.equip, [l]: it }, m);
        const ganho = com / Math.max(1e-6, agora) - 1;
        if (ganho > O().ganho && (!melhor || ganho > melhor.ganho)) melhor = { i, l, ganho, it };
      });
      if (!melhor) return;
      const antes = p.equip[melhor.l];
      this.item(K.id, { acao: 'equipar', i: melhor.i });
      if (p.equip[melhor.l] !== melhor.it) return; // o jogo não deixou
      this.kein.cab.anotar(t, 'bolsa', `vestiu ${ITENS[melhor.it.k].nome} (${['comum', 'incomum', 'raro', 'épico', 'lendário'][melhor.it.r] || melhor.it.r}) no lugar de ${antes ? ITENS[antes.k].nome : 'nada'} (+${Math.round(melhor.ganho * 100)}%)`);
    }
  },
  // compra a página seguinte da mochila (o botão do menu, em qualquer lugar): a primeira assim que tem o ouro; as outras
  // quando a mochila está enchendo
  paginaKeingeam(j, t) {
    const p = j.prog, tem = p.paginas || 1; if (tem >= MOCHILA_PAGINAS) return;
    if ((p.ouro | 0) < PAGINA_PRECO[tem] + O().reserva || (tem > 1 && p.mochila.filter((o) => !o).length > O().livres * 2)) return;
    this.item(K.id, { acao: 'pagina' });
    if ((p.paginas || 1) > tem) this.kein.cab.anotar(t, 'bolsa', `comprou mais espaço na mochila (página ${p.paginas}, ${PAGINA_PRECO[tem]} de ouro)`);
  },
  // o que ele não usa: equipamento que não veste (o melhor já está no corpo), Tomo que não serve mais, o que está em `vende`
  // e, sem Baú do Clã, o material além de `sobra`
  tralhaKeingeam(j) {
    const p = j.prog, l = [], temBau = !!this.baseDe?.(j), visto = {};
    p.mochila.forEach((it, i) => {
      if (!it || it.cad) return;
      if (it.k === 'tomo') { if (!this.guardaTomoKeingeam(p, it)) l.push(i); return; }
      if (ehEquip(it.k) || O().vende.includes(it.k) || /^semente_/.test(it.k)) { l.push(i); return; }
      if (it.k === 'pocao' || it.k === 'pocao_mana') { visto[it.k] = (visto[it.k] || 0) + 1; if (visto[it.k] > O().pocoes) l.push(i); return; } // o que sobra de poção vira ouro (simulado 24/12: 22 pilhas e a mochila cheia)
      if (temBau && (this.sobraNoBauKeingeam(j, it.k) || (this.agoraKein() < (this.kein.bauCheioT || 0) && O().guarda.includes(it.k)))) { visto[it.k] = (visto[it.k] || 0) + 1; if (visto[it.k] > 1) l.push(i); return; } // o baú já tem de sobra: fica 1 pilha e vende o resto
      if (!temBau && O().guarda.includes(it.k)) { visto[it.k] = (visto[it.k] || 0) + (it.n || 1); if (visto[it.k] > O().sobra) l.push(i); }
    });
    return l;
  },
  // o Tomo que ele ainda vai ler: de habilidade da arma dele (ou geral) e até `tomoAFrente` níveis além do próximo que pede
  // Tomo. O resto vai para a venda (simulado 24/12: 34 espaços da mochila presos com Tomos que ele levaria semanas para ler)
  guardaTomoKeingeam(p, it) {
    const h = HABS[it.h], nv = p.habs?.[it.h]?.nv || 1, arma = this.kein.cab.s.arma;
    if (!h || nv >= it.nv) return false;
    if (arma && h.arvore !== 'geral' && ARMA[h.arvore] !== arma) return false;
    return it.nv <= Math.max(NIVEL_SEM_TOMO, nv) + 1 + O().tomoAFrente;
  },
  // da tralha, o que vale a pena no leilão: equipamento raro para cima e inteiro, e Tomo
  valiosoKeingeam: (it) => it?.k === 'tomo' || (ehEquip(it?.k) && (it.r | 0) >= O().leilao.raro && !quebrado(it)),
  // o leiloeiro mais perto: a Casa do Comércio pronta de uma cidade da raça dele (a dele também), na mesma terra
  leiloeiroKeingeam(j) {
    return this.oficioKeingeam(j, ['leilao'], O().leilao.longe);
  },
  // leilão: anuncia o que tem valor pelo preço de mercado e retira o ouro das vendas. Não chegou lá em `desiste` min (muro,
  // caminho fechado): deixa o leilão para depois e o NPC compra
  leilaoKeingeam(j, t) {
    const k = this.kein, p = j.prog, S = O().leilao; if (!S.ligado || !this.leilao || t < (k.leilaoT || 0)) return null;
    const itens = this.tralhaKeingeam(j).filter((i) => this.valiosoKeingeam(p.mochila[i])), cx = this.leilao.caixa[j.conta], vagas = LEILAO.max - this.leilao.meus(j.conta).length;
    if (!((itens.length && vagas > 0) || cx?.ouro > 0)) return null;
    const N = this.leiloeiroKeingeam(j); if (!N) return null;
    if (!k.leilaoDesde) k.leilaoDesde = t;
    if (t - k.leilaoDesde > S.desiste * 60e3) { k.leilaoT = t + S.cada * 60e3; k.leilaoDesde = 0; return null; }
    if (!this.pertoDoLeiloeiro(j)) {
      if (!k.leilaoPorta && dist(N.porta, j) < 2.5) k.leilaoPorta = 1; // o jogo considera chegado a uns 2 m
      if (dist(N, j) > 20) k.leilaoPorta = 0;
      const nome = k.leilaoPorta ? 'leiloeiro' : 'portaLeilao';
      if (!j.leveRota || k.noAlvo !== nome) { k.noAlvo = nome; this.leveIrKein(j, k.leilaoPorta ? N : N.porta); }
      this.teimaKeingeam(j, N, (x, z) => dist({ x, z }, N) < 3);
      return { o: 'irLeilao', texto: 'vai à Casa do Comércio' };
    }
    if (j.leveRota) this.leveParar(K.id, null);
    if (cx?.ouro > 0) { const antes = p.ouro | 0; this.leilaoMsg(K.id, { acao: 'retirar' }); k.cab.anotar(t, 'bolsa', `retirou ${(p.ouro | 0) - antes} de ouro das vendas no leilão`); }
    let n = 0;
    for (const i of itens.slice(0, vagas)) {
      const it = p.mochila[i]; if (!it) continue;
      this.leilaoMsg(K.id, { acao: 'anunciar', i, preco: this.leilao.precoMercado(it) * (it.n || 1), horas: S.horas });
      if (!p.mochila[i]) n++;
    }
    if (n) k.cab.anotar(t, 'bolsa', `anunciou ${n} ${n === 1 ? 'item' : 'itens'} no leilão`);
    k.leilaoT = t + S.cada * 60e3; k.leilaoDesde = 0; k.leilaoPorta = 0;
    return { o: 'leilao', texto: 'na Casa do Comércio' };
  },
  // mochila enchendo e Baú do Clã na base: guarda o material útil (na sessão de cidade, o que ele está usando na obra fica)
  // o Baú do Clã já tem bastante desse material? (simulado 24/12: 28 pilhas de couro enchiam a mochila dele)
  sobraNoBauKeingeam(j, k) {
    const S = O(); if (!S.guarda.includes(k)) return false;
    return contar(this.bauDoCla?.({ conta: j.conta })?.itens || [], k) >= (S.obra.includes(k) ? S.tetoObra : S.teto);
  },
  guardarUtilKeingeam(j, t) {
    const p = j.prog, S = O(), B = this.baseDe?.(j); if (!B || t < (this.kein.bauCheioT || 0)) return null;
    const usa = K.jogo.cidade.sessoes.includes(this.kein.cab.s.atividade) ? S.obra : [];
    const lista = p.mochila.map((it, i) => (it && !it.cad && !it.h && S.guarda.includes(it.k) && !usa.includes(it.k) && t - (this.kein.pegou?.[it.k] || -1e12) > 45 * 60e3 /* tirou há pouco para usar: não devolve (simulado 25/12: 600 vezes) */ && !this.sobraNoBauKeingeam(j, it.k) ? i : -1)).filter((i) => i >= 0);
    const livres = p.mochila.filter((o) => !o).length;
    if (lista.length < Math.min(S.leva, livres + 1) || (lista.length < S.pilhas && livres > S.livres)) return null; // enchendo, ou já com muita pilha
    return this.noBauKeingeam(j, B, 'guardaUtil', 'guarda o que é útil no Baú do Clã', () => {
      const antes = p.mochila.filter(Boolean).length; this.bau(K.id, { cla: 1, acao: 'guardar', lista });
      const q = p.cla && this.ouroCofreKeingeam(j); if (q) { this.bau(K.id, { cla: 1, acao: 'depositar', ouro: q }); this.kein.cab.anotar(t, 'bolsa', `põe ${q} de ouro no cofre do clã`); } // já está no baú
      if (p.mochila.filter(Boolean).length >= antes && !this.aliviaBauKeingeam(j)) this.kein.bauCheioT = t + 60 * 60e3; // baú cheio: tenta daqui a 1 h
    });
  },
  // ir à vila: mochila quase cheia com tralha para vender, ou peça do corpo gasta e ouro para o conserto
  vilaKeingeam(j, t) {
    const p = j.prog, S = O(), livres = p.mochila.filter((o) => !o).length, tralha = this.tralhaKeingeam(j);
    // conserta o que o ouro dá, a arma primeiro (simulado 24/12: pedia o conserto de tudo, faltava ouro e ele ficava plantado no ferreiro)
    const arma = this.kein.modo === 'Magia' ? 'cajado' : 'espada', lista = []; let resta = p.ouro | 0, gastas = 0;
    for (const l of [arma, ...LUGARES.filter((x) => x !== arma)]) {
      const it = p.equip[l]; if (!it || !ehEquip(it.k) || durab(it) >= MORTE.durMax) continue;
      if (durab(it) <= MORTE.durMax * S.gasta) gastas++;
      const c = custoConserto(it); if (c > 0 && c <= resta) { resta -= c; lista.push({ lugar: l, ruim: durab(it) <= MORTE.durMax * S.gasta }); }
    }
    const vender = tralha.length >= ((p.ouro | 0) < S.reserva ? S.minimo : S.tralha) || (livres <= S.livres && tralha.length >= Math.min(S.minimo, livres + 1));
    const consertar = gastas > 0 && lista.some((o) => o.ruim);
    if (!vender && !consertar) return null;
    const N = this.ferreiroKeingeam(j); if (!N) return null; // o ferreiro compra e conserta
    if (!this.pertoDeQuemConserta(j)) { if (!j.leveRota || this.kein.noAlvo !== 'ferreiro') { this.kein.noAlvo = 'ferreiro'; this.leveIrKein(j, N); } this.teimaKeingeam(j, N, (x, z) => dist({ x, z }, N) < 3); /* parede da Ferraria no meio */ return { o: 'irVila', texto: `vai à vila ${vender ? 'vender a tralha' : ''}${vender && consertar ? ' e ' : ''}${consertar ? 'consertar o equipamento' : ''}` }; }
    if (j.leveRota) this.leveParar(K.id, null);
    if (vender || tralha.length) { // já está no ferreiro: vende o que tiver
      this.tomosKeingeam(j, t); this.equiparKeingeam(j, t); // antes de vender: o que serve vai para o corpo
      const antes = p.ouro | 0;
      let n = 0;
      for (const i of this.tralhaKeingeam(j).sort((a, b) => b - a)) { const it = p.mochila[i]; if (it) { this.item(K.id, { acao: 'vender', i, n: it.n || 1 }); n++; } }
      this.kein.cab.anotar(t, 'bolsa', `vendeu ${n} itens${N.k ? ` na ${N.nome}` : ''} por ${(p.ouro | 0) - antes} de ouro`);
    }
    if (consertar) { const antes = p.ouro | 0; this.item(K.id, { acao: 'consertar', lista: lista.map((o) => ({ lugar: o.lugar })) }); if ((p.ouro | 0) < antes) this.kein.cab.anotar(t, 'bolsa', `consertou o equipamento por ${antes - (p.ouro | 0)} de ouro`); }
    return { o: 'vila', texto: 'na vila' };
  },
  // o ferreiro (compra e conserta) mais perto, na terra dele
  ferreiroKeingeam(j) {
    return this.oficioKeingeam(j, ['ferreiro']); // o da vila ou a Ferraria de uma cidade da raça dele (shared/keingeam-viagem.js)
  },
};
