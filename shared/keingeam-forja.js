// KEINGEAM JOGADOR: FORÇA DO EQUIPAMENTO (parte 5, André 2026-12-24 12:41 BRT: "fazer upgrade de equipamento, fazer reforço de
// equipamento... como se ele fosse um jogador"). Pelos botões do jogador e com o sorteio do jogo:
// - Reforçar (item 'reforcar', em qualquer lugar): a arma que ele usa primeiro, depois a peça menos reforçada
// - Destruir (item 'destruir'): peça que sobra e dá o catalisador que ele precisa (Runa ou Selo) ou o cobre da evolução
// - Evoluir (item 'evoluir', na bigorna ou na bancada da vila): a peça do corpo sobe uma raridade
// Fora do cérebro único, como o resto dele: não importa amiga.js, regra-bot.js, cla.js nem revanche.js.
import { KEINGEAM, ITENS, LUGARES, CATALISADOR, RECEITAS } from './dados.js';
import { contar, custoReforco, materialReforco, reforcoMax, reforcoPrecisa, profBonus } from './progresso.js';
import { motivoLibera } from './historia.js';
import { vigorAgora } from './progresso.js';

const K = KEINGEAM, O = () => K.jogo.forja;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ehArma = (k) => ITENS[k]?.lugar === 'espada' || ITENS[k]?.lugar === 'cajado';
const ehPeca = (k) => !!ITENS[k]?.lugar;

export const KeingeamForja = {
  // null = nada a fazer agora; senão { o, texto } (o jogo de caça espera)
  forjaKeingeam(j, t) {
    const k = this.kein; if (!O()?.ligado) return null;
    if (j.fabrica?.des || j.fabrica?.ev) return { o: 'forjando', texto: j.fabrica.ev ? 'evolui uma peça' : 'destrói uma peça que sobra' };
    if (t - (k.reforcoT || -1e12) >= O().cada * 1000) { k.reforcoT = t; this.reforcarKeingeam(j, t); }
    return this.destruirKeingeam(j) || this.sinteseKeingeam(j, t) || this.evoluirKeingeam(j, t) || this.buscarEvolucaoKeingeam(j, t);
  },
  // as peças do corpo na ordem em que ele melhora: a arma do jeito de lutar, depois as outras (a outra arma fica de fora)
  pecasKeingeam(p) {
    const usa = (this.kein.modo || this.kein.cab.s.arma) === 'Magia' ? 'cajado' : 'espada', outra = usa === 'cajado' ? 'espada' : 'cajado';
    return [usa, ...LUGARES.filter((l) => l !== usa && l !== outra)].map((l) => [l, p.equip[l]]).filter(([, it]) => it && ehPeca(it.k));
  },
  // uma tentativa por vez, até o alvo da raridade, gastando só uma parte do ouro (o resto é da mochila, da cidade e do conserto)
  reforcarKeingeam(j, t) {
    const p = j.prog, S = O(); if (motivoLibera(p, 'reforcar') || (p.paginas || 1) < 2) return; // antes, a 2ª página da mochila
    const livre = (p.ouro | 0) - S.reserva;
    const alvo = this.pecasKeingeam(p).filter(([, it]) => {
      const e = it.e | 0, m = materialReforco(it), pr = reforcoPrecisa(it, e + 1), a = p.atr || {}; if (e >= Math.min(reforcoMax(it), S.ate[it.r] || 0)) return false;
      if ((pr.k === 'maior' ? Math.max(a.for | 0, a.int | 0) : a[pr.k] | 0) < pr.n) return false;
      return custoReforco(it) <= livre * S.parte && (!m || contar(p.mochila, m.k) >= m.n);
    }).sort((x, y) => (ehArma(y[1].k) - ehArma(x[1].k)) * 3 + ((x[1].e | 0) - (y[1].e | 0)))[0]; // a arma anda até 3 na frente
    if (!alvo) return;
    const [l, it] = alvo, antes = it.e | 0; this.item(K.id, { acao: 'reforcar', lugar: l });
    const e = it.e | 0; if (e !== antes) this.kein.cab.anotar(t, 'forja', e > antes ? `reforçou ${ITENS[it.k].nome} para +${e}` : `falhou o reforço: ${ITENS[it.k].nome} caiu para +${e}`);
  },
  // a próxima evolução: a peça do corpo de menor raridade (arma primeiro) que o nível dele já deixa evoluir
  // { l, it, r, cat, usa, falta: [[material, quanto falta]] }
  proximaEvolucao(j, doBau = false) { // doBau: conta também o que está no Baú do Clã
    const p = j.prog, tem = (q) => contar(p.mochila, q) + (doBau ? this.noBauDoClaKeingeam(j, q) : 0); let m = null;
    for (const [l, it] of this.pecasKeingeam(p)) {
      const r = (it.r | 0) + 1, tipo = ehArma(it.k) ? 'arma' : 'armadura', cat = CATALISADOR[tipo][r - 1]; if (!cat || motivoLibera(p, 'evoluir', r)) continue;
      const usa = { [cat]: 1, ...CATALISADOR.usa[tipo][r - 1] }, falta = Object.entries(usa).map(([q, n]) => [q, n - tem(q)]).filter(([, n]) => n > 0);
      if (!m || falta.length < m.falta.length || (falta.length === m.falta.length && r < m.r)) m = { l, it, r, cat, usa, falta };
    }
    return m;
  },
  noBauDoClaKeingeam(j, q) { return contar(this.bauDoCla?.({ conta: j.conta })?.itens || [], q); },
  // tem no Baú do Clã o que falta para evoluir uma peça: vai buscar, um material por vez (simulado 25/12: espada comum no Nv 73
  // com Runa e Selo guardados no baú)
  buscarEvolucaoKeingeam(j, t) {
    const p = j.prog, ev = t >= (this.kein.evoluiT || 0) && this.proximaEvolucao(j, true);
    if (!ev || ev.falta.length || vigorAgora(p.vigor) < CATALISADOR.vigor) return null;
    for (const [q, n] of Object.entries(ev.usa)) if (contar(p.mochila, q) < n) return this.pegaDoBauKeingeam(j, q, n);
    return null;
  },
  // o que esta peça que sobra dá ao ser destruída, se ele precisa disso: Comum dá cobre; Rara em diante dá o catalisador
  serveDestruir(j, it) {
    const p = j.prog;
    if (!it || it.cad || !ehPeca(it.k)) return false;
    const r = it.r | 0; if (!r) return this.kein.precisaCobre === true;
    const tipo = ehArma(it.k) ? 'arma' : 'armadura', cr = Math.max(1, r - 1);
    if (r > O().destroiAte || contar(p.mochila, CATALISADOR[tipo][cr - 1]) + this.noBauDoClaKeingeam(j, CATALISADOR[tipo][cr - 1]) >= 1) return false;
    return this.pecasKeingeam(p).some(([, q]) => (ehArma(q.k) ? 'arma' : 'armadura') === tipo && (q.r | 0) + 1 === cr && !motivoLibera(p, 'evoluir', cr));
  },
  destruirKeingeam(j) {
    const p = j.prog, ev = this.proximaEvolucao(j, true);
    this.kein.precisaCobre = !!ev && !ev.falta.some(([q]) => q === ev.cat) && ev.falta.some(([q]) => q === CATALISADOR.comum);
    const acha = () => p.mochila.findIndex((it) => this.serveDestruir(j, it)); if (j.fabrica || acha() < 0) return null;
    this.equiparKeingeam(j, this.agoraKein()); // antes de destruir: o que serve vai para o corpo
    const i = acha(); if (i < 0) return null;
    if (j.leveRota) this.leveParar(K.id, null);
    const nome = ITENS[p.mochila[i].k].nome; this.item(K.id, { acao: 'destruir', i });
    return j.fabrica ? { o: 'destruir', texto: `destrói ${nome} para o catalisador` } : null;
  },
  // falta o catalisador e ele tem os de baixo e o ouro: junta na alquimista mais perto do lado dele (a Mirela ou a da Casa do
  // Comércio de uma cidade aliada; André 24/12: "o alquimista também, o que fica mais fácil pra ele")
  sinteseKeingeam(j, t) {
    const k = this.kein, p = j.prog, S = CATALISADOR.sintese; if (t < (k.sinteseT || 0)) return null;
    let alvo = null;
    for (const [, it] of this.pecasKeingeam(p)) {
      const r = (it.r | 0) + 1, L = CATALISADOR[ehArma(it.k) ? 'arma' : 'armadura'], c = S.custo[r];
      if (!L[r - 1] || !c || r > S.ate || motivoLibera(p, 'evoluir', r) || contar(p.mochila, L[r - 1]) > 0) continue;
      if (contar(p.mochila, L[r - 2]) >= c.n && (p.ouro | 0) - c.ouro >= O().reserva) { alvo = L[r - 1]; break; }
    }
    if (!alvo) return null;
    const N = this.oficioKeingeam(j, ['alquimia']); if (!N) return null;
    if (!k.sinteseDesde) k.sinteseDesde = t;
    if (t - k.sinteseDesde > 15 * 60e3) { k.sinteseT = t + 3600e3; k.sinteseDesde = 0; return null; } // não alcançou: mais tarde
    if (dist(N, j) > 2.4) {
      if (N.porta && dist(N.porta, j) < 2.5) k.sintesePorta = 1;
      if (dist(N, j) > 20) k.sintesePorta = 0;
      const porta = N.porta && !k.sintesePorta, nome = porta ? 'portaAlquimista' : 'alquimista';
      if (!j.leveRota || k.noAlvo !== nome) { k.noAlvo = nome; this.leveIrKein(j, porta ? N.porta : N); }
      return { o: 'irAlquimista', texto: `vai à alquimista (${N.nome.split(',')[0]})` };
    }
    if (j.leveRota) this.leveParar(K.id, null);
    k.sinteseDesde = 0; k.sinteseT = t + 60e3;
    const n0 = contar(p.mochila, alvo); this.item(K.id, { acao: 'sintetizar', k: alvo, n: 1 });
    k.cab.anotar(t, 'forja', contar(p.mochila, alvo) > n0 ? `juntou ${ITENS[alvo].nome} na alquimista` : `a alquimista não conseguiu juntar ${ITENS[alvo].nome}`);
    return { o: 'sintese', texto: 'na alquimista' };
  },
  // com o catalisador e o material na mochila: vai à bigorna (ou bancada) da vila, tira a peça, evolui e veste de novo
  evoluirKeingeam(j, t) {
    const k = this.kein, p = j.prog, ev = this.proximaEvolucao(j); if (!ev || ev.falta.length || t < (k.evoluiT || 0)) return null;
    const prof = RECEITAS[ev.it.k]?.prof || (ehArma(ev.it.k) ? 'fer' : 'alf');
    if (vigorAgora(p.vigor) < CATALISADOR.vigor * (1 - profBonus(p.prof?.[prof]).menosVigor) || p.mochila.indexOf(null) < 0) return null;
    const lugar = prof === 'fer' ? 'bigorna' : 'bancada'; let E = null;
    for (const e of this.mapa.estacoes || []) if (e.k === lugar && e !== k.evoluiFora && (!E || dist(e, j) < dist(E, j))) E = e;
    if (!E || dist(E, j) > O().longe) return null;
    // chegou do lado e a estação não serve (parede no meio; simulado de guerra 26/12: meia hora mandando ir à mesma bigorna): depois
    // de 5 min tentando, passa para a segunda mais perto e volta a tentar em 10 min
    if (k.evoluiLugar !== E) { k.evoluiLugar = E; k.evoluiDesde = t; }
    else if (t - k.evoluiDesde > 5 * 60e3 && dist(E, j) < 12) { k.evoluiFora = E; k.evoluiLugar = null; k.evoluiT = t + 600e3; return null; }
    if (!this.estacaoPerto(j, { prof, faz: ev.it.k })) { if (!j.leveRota || k.noAlvo !== lugar) { k.noAlvo = lugar; this.leveIrKein(j, E); } return { o: 'irForja', texto: `vai à ${lugar} da vila evoluir ${ITENS[ev.it.k].nome}` }; }
    if (j.leveRota) this.leveParar(K.id, null);
    k.evoluiT = t + 60e3; // uma tentativa por minuto; não deixou (material, vigor): volta a caçar
    this.item(K.id, { acao: 'tirar', lugar: ev.l });
    const i = p.mochila.indexOf(ev.it); if (i < 0) return null;
    this.item(K.id, { acao: 'evoluir', i });
    if (!j.fabrica) { this.item(K.id, { acao: 'equipar', i }); return null; }
    k.evoluindo = { l: ev.l, k: ev.it.k, r: ev.it.r | 0 };
    return { o: 'evoluir', texto: `evolui ${ITENS[ev.it.k].nome}` };
  },
  // acabou a barrinha da evolução: veste de novo (evoluída ou não) e anota
  depoisDeEvoluirKeingeam(j, t) {
    const k = this.kein, E = k.evoluindo; if (!E || j.fabrica) return; k.evoluindo = null;
    const mo = j.prog.mochila; let i = -1; mo.forEach((o, n) => { if (o?.k === E.k && (o.r | 0) >= E.r && (i < 0 || (o.r | 0) > (mo[i].r | 0))) i = n; });
    if (i < 0) return;
    const r = mo[i].r | 0; if (!j.prog.equip[E.l]) this.item(K.id, { acao: 'equipar', i });
    k.cab.anotar(t, 'forja', r > E.r ? `evoluiu ${ITENS[E.k].nome}: ${K.jogo.forja.nomes[r]}` : `a evolução de ${ITENS[E.k].nome} falhou`);
  },
};
