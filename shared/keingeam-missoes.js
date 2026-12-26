// KEINGEAM JOGADOR: MISSÕES (parte 6, André 2026-12-24 12:41 BRT: "quero que ele faça diárias, faça missão da guilda... e de
// reputação também"). Pelos botões do jogador, com as regras do jogo (shared/diarias.js, guilda.js, reputacao.js):
// - Diárias (Nv 11): planta, pesca, corta ou minera; os monstros saem da caça. Recebe cada uma
// - Guilda (Nv 30): pega no mural (Casa do Comércio) os contratos que sabe fazer, recebe, e faz a Prova quando os pontos enchem
// - Reputação: aceita a Caçada ou a Dungeon do dia de um clã aliado; o líder bot vai junto (a Dungeon: shared/keingeam-dungeon.js)
// Fora do cérebro único, como o resto dele: não importa amiga.js, regra-bot.js, cla.js nem revanche.js.
import { KEINGEAM, DUNGEONS, DIARIAS, GUILDA, CLAS_NPC, REPUTACAO, PESCA, LOJA, ITENS, FERRAMENTAS_FAZENDA, PLANTIO, ARVORES_PLANTIO, precoLoja } from './dados.js';
import { contar, vigorAgora } from './progresso.js';
import { noLago } from './relevo.js';

const K = KEINGEAM, O = () => K.jogo.missoes;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SABE = ['caca', 'coleta', 'pesca', 'elite']; // contratos da guilda que ele faz sozinho

export const KeingeamMissoes = {
  // true = cuidou de uma missão neste passo (a caça espera)
  missoesKeingeam(j, t) {
    const k = this.kein, S = O(); if (!S?.ligado || (this.emCombate(j) && !k.missao && this.perigoKeingeam(j, 6))) return false; // no campo cheio o combate nunca acaba: começa a tarefa entre um bicho e outro
    if (j.prog.repA) { k.missao = null; return false; } // na Caçada do clã aliado: quem manda é a caça (centroRepKeingeam)
    if (j.coleta) return true;
    if (j.pesca) { this.pescandoKeingeam(j); return true; }
    if (this.aceitarRepKeingeam(j, t)) return true;
    const passo = this.guildaKeingeam(j, t) || this.tarefaKeingeam(j, t);
    if (!passo) { k.missao = null; return false; }
    if (k.missao !== passo.o) { k.missao = passo.o; k.cab.anotar(t, 'missao', passo.texto); }
    return true;
  },
  // no meio de uma tarefa (pesca, corte, plantio, obra da cidade) um monstro veio atrás e bate nele: mata ali mesmo e volta ao que
  // fazia. Antes a tarefa era largada e ele ia para o campo de caça, a 100 m ou mais, com o monstro nas costas, e voltava: na
  // noite de 26/12 levou 28 min para pescar 5 peixes. Não acerta esse (muro no meio): ignora por um tempo. true = está lutando
  defendeTarefaKeingeam(j, t) {
    const k = this.kein; if (!this.emCombate(j) || this.tempo < (k.sai || 0) || !(k.missao || k.obra || j.pesca || j.coleta)) { k.defende = null; return false; }
    let e = null, md = O().defende;
    for (const o of this.inimigos) { if (o.morto || o.sub || o.cr || (k.ignora?.[o.id] || 0) > this.tempo || Math.abs((o.y || 0) - (j.y || 0)) > 4) continue; const d = dist(o, j); if (d < md) { md = d; e = o; } }
    if (!e) { k.defende = null; return false; }
    const D = k.defende; if (!D || D.id !== e.id || D.vida !== e.vida) k.defende = { id: e.id, vida: e.vida, t: this.tempo };
    else if (this.tempo - D.t > K.jogo.semAcertar) { (k.ignora ||= {})[e.id] = this.tempo + 180; k.defende = null; if (j.leveRota) this.leveParar(K.id, null); return false; }
    // não param de vir (spot de pesca ou árvore no meio de um campo de caça): por 20 min não usa esse lugar, e sai dali andando
    const L = k.cerco; if (!L || dist(L, j) > 30 || this.tempo - L.v > 30) k.cerco = { x: j.x, z: j.z, t: this.tempo, v: this.tempo };
    else { L.v = this.tempo; if (this.tempo - L.t > O().cerco) { (k.cercos ||= []).push({ x: L.x, z: L.z, ate: this.tempo + 1200 }); if (k.cercos.length > 10) k.cercos.shift(); k.cerco = null; k.defende = null; k.noAlvo = null; k.sai = this.tempo + 25; return false; } }
    k.noAlvo = null; // depois da luta refaz o caminho da tarefa
    this.baterKeingeam(j, e, t);
    return true;
  },
  cercadoKeingeam(p) { return (this.kein.cercos || []).some((L) => L.ate > this.tempo && dist(L, p) < 30); },
  // recebe o que está pronto (diárias e contratos)
  receberKeingeam(j, t) {
    const k = this.kein;
    if (!O()?.ligado || t - (k.recebeT || -1e12) < O().cada * 1000) return; k.recebeT = t;
    for (const D of this.diariasInfo(j)?.l || []) if (D.n >= D.t && !D.r) { this.diaria(K.id, { acao: 'receber', id: D.id }); this.contaMissaoKeingeam(t, 'diaria', `diária feita: ${DIARIAS.lista.find((o) => o.id === D.id)?.txt || D.id}`); }
    for (const C of this.guildaInfo(j)?.l || []) if (C.e === 'feito') { this.guilda(K.id, { acao: 'receber', id: C.id }); this.contaMissaoKeingeam(t, 'guilda', `contrato da Guilda feito: ${C.txt}`); }
    const r = j.prog.guilda?.r | 0; if (k.rankG !== undefined && r > k.rankG) this.contaMissaoKeingeam(t, 'prova', `venceu a Prova da Guilda: agora é rank ${GUILDA.ranks[r].r}`); k.rankG = r;
    // a missão do clã aliado: a que aceitou acabou (prog.repM.f = { clã: 'ok' ou outro motivo })
    if (k.repDe && !j.prog.repA) { const f = this.feitasHojeRep(j).f?.[k.repDe.c]; this.contaMissaoKeingeam(t, f === 'ok' ? 'reputacao' : 'reputacaoFalhou', `missão de reputação ${f === 'ok' ? 'cumprida' : `não cumprida (${this.feitasHojeRep(j).m?.[k.repDe.c] || 'sem motivo'})`}: ${k.repDe.txt}`); k.repDe = null; }
  },
  // quantas de cada tipo ele já fez (vai no save da cabeça: s.fez), e a linha no registro
  contaMissaoKeingeam(t, tipo, texto) { const F = (this.kein.cab.s.fez ||= {}); F[tipo] = (F[tipo] | 0) + 1; this.kein.cab.anotar(t, 'missao', texto); },
  // no mural: pega contratos (até o máximo de uma vez) e a Prova do rank
  guildaKeingeam(j, t) {
    const k = this.kein, I = this.guildaInfo(j); if (!I || t < (k.muralT || 0)) return null;
    const of = j.prog.guilda.of, sabe = (id) => SABE.includes(of.find((o) => o.id === id)?.k);
    const ativos = I.l.filter((c) => c.e === 'ativo' || c.e === 'feito').length, quer = I.l.filter((c) => c.e === 'livre' && sabe(c.id)).slice(0, Math.max(0, I.ativos - ativos));
    if (!(quer.length && !ativos) && !(I.prova && !I.pv)) return null; // vai ao mural quando não tem nenhum, ou para a Prova
    const M = this.oficioKeingeam(j, ['mural'], O().muralLonge); if (!M) { // o quadro da Casa do Comércio da raça dele mais perto, de qualquer clã (André 24/12: "ele pode usar a minha guilda")
      k.muralT = t + 3600e3; return null; }
    if (!this.pertoDaGuilda(j)) {
      if (!k.muralDesde) k.muralDesde = t;
      if (t - k.muralDesde > O().desiste * 60e3) { k.muralT = t + 3600e3; k.muralDesde = 0; return null; } // não achou o caminho: mais tarde
      if (!j.leveRota || k.noAlvo !== 'mural') { k.noAlvo = 'mural'; this.leveIrKein(j, M); }
      this.teimaKeingeam(j, M, (x, z) => dist({ x, z }, M) < 4);
      return { o: 'irMural', texto: 'vai ao mural da Guilda' };
    }
    if (j.leveRota) this.leveParar(K.id, null);
    k.muralDesde = 0; k.muralT = t + 60e3;
    for (const c of quer) this.guilda(K.id, { acao: 'aceitar', id: c.id });
    if (I.prova && !I.pv) this.guilda(K.id, { acao: 'prova' });
    return { o: 'mural', texto: `pegou ${quer.length} contratos na Guilda (rank ${I.rank})` };
  },
  // as tarefas que pedem mais que caçar: { tipo, falta } das diárias e dos contratos pegos
  faltasKeingeam(j) {
    const l = [];
    for (const D of this.diariasInfo(j)?.l || []) if (D.n < D.t && ['arvores', 'peixes', 'coleta'].includes(D.id)) l.push({ id: 'd:' + D.id, tipo: D.id });
    for (const C of this.guildaInfo(j)?.l || []) { const T = C.e === 'ativo' && j.prog.guilda.of.find((o) => o.id === C.id)?.k; if (T === 'pesca' || T === 'coleta') l.push({ id: 'g:' + C.id, tipo: T === 'pesca' ? 'peixes' : 'coleta' }); }
    return l;
  },
  tarefaKeingeam(j, t) {
    const k = this.kein, S = O(), hoje = j.prog.diarias?.d; if (!k.missT || k.missDia !== hoje) { k.missDia = hoje; k.missFora = {}; k.missT = {}; }
    if (!(vigorAgora(j.prog.vigor) > S.vigor)) return null; // o vigor é dele: volta sozinho
    for (const M of this.faltasKeingeam(j)) {
      if (k.missFora[M.tipo] > t) continue;
      if (k.missDe !== M.tipo) { k.missDe = M.tipo; k.missUlt = t; }
      if (t - k.missUlt < 30e3) k.missT[M.tipo] = (k.missT[M.tipo] || 0) + (t - k.missUlt); // só o tempo nela
      k.missUlt = t;
      const r = k.missT[M.tipo] < S.max * 60e3 || !k.missT[M.tipo] ? this[{ arvores: 'plantarKeingeam', peixes: 'pescarKeingeam', coleta: 'coletaKeingeam' }[M.tipo]](j, t) : null;
      if (r) { k.missNao = 0; return r; }
      // não deu agora (a isca não saiu, o spot acabou de sumir): insiste uns segundos antes de deixar para depois. Antes um
      // lance que falhava já jogava a pesca para 30 min depois
      if (k.missT[M.tipo] < S.max * 60e3 && t - (k.missNao ||= t) < S.insiste * 1000) return { o: k.missao || 'espera:' + M.tipo, texto: 'procura onde fazer a missão' };
      k.missNao = 0;
      k.missFora[M.tipo] = t + (k.missT[M.tipo] >= S.max * 60e3 ? 864e5 : S.volta * 60e3); k.cab.anotar(t, 'missao', `deixou a missão para depois (${{ arvores: 'plantar', peixes: 'pescar', coleta: 'cortar e minerar' }[M.tipo]})`);
    }
    return null;
  },
  coletaKeingeam(j) {
    const falta = ['machado', 'picareta'].find((f) => contar(j.prog.mochila, f) < 1); if (falta) return this.ferramentaKeingeam(j, falta);
    return this.juntarKeingeam(j, 'lenha', 999, 'corta árvore para a missão') || this.juntarKeingeam(j, 'pedra', 999, 'quebra pedra para a missão');
  },
  // cria a ferramenta de mão na mochila (junta o material do chão)
  ferramentaKeingeam(j, f) {
    const falta = Object.entries(FERRAMENTAS_FAZENDA[f].custo).find(([m, n]) => contar(j.prog.mochila, m) < n);
    if (falta) return ['lenha', 'pedra'].includes(falta[0]) ? this.juntarKeingeam(j, falta[0], falta[1], `junta ${falta[0]} para fazer ${f}`, true) : null; // couro: vem da caça
    if (!j.fabrica) this.fabricar(K.id, { k: f });
    return j.fabrica ? { o: 'fabricar:' + f, texto: `faz ${f}` } : null;
  },
  // planta: semente da Rosa (ou do Zeca) e o quadrado livre mais perto da fazenda pública (André 2026-12-26: a diária é na
  // fazenda para todos; na cidade só com a ordem do líder)
  plantarKeingeam(j, t) {
    const p = j.prog, k = this.kein, D = DIARIAS.lista.find((o) => o.id === 'arvores');
    const tem = p.mochila.find((o) => o && PLANTAVEIS.includes(o.k));
    if (!tem) {
      const i = LOJA.map((o, n) => [o, n]).filter(([o]) => PLANTAVEIS.includes(o.k)).sort((a, b) => precoLoja(a[0], p.nivel) - precoLoja(b[0], p.nivel))[0]; if (!i) return null;
      if ((p.ouro | 0) < precoLoja(i[0], p.nivel) * D.n + O().reserva) return null;
      const N = this.pertoFuncaoKeingeam(j, 'loja'); if (!N) return null;
      if (!this.pertoDaLoja(j)) { if (!j.leveRota || k.noAlvo !== 'loja') { k.noAlvo = 'loja'; this.leveIrKein(j, N); } this.teimaKeingeam(j, N, (x, z) => dist({ x, z }, N) < 3); return { o: 'irLoja', texto: `vai comprar semente com ${N.nome.split(',')[0]}` }; }
      if (j.leveRota) this.leveParar(K.id, null);
      this.item(K.id, { acao: 'comprar', i: i[1], n: D.n - (this.diariasDe(j).n.arvores | 0) });
      return p.mochila.some((o) => o && PLANTAVEIS.includes(o.k)) ? { o: 'comprou', texto: `comprou ${ITENS[i[0].k].nome.toLowerCase()}` } : null;
    }
    if (!k.plantaEm || k.plantaEm.t < t - 120e3) { const a = this.alvoDiaria(j, D); if (!a) return null; k.plantaEm = { ...a, t }; }
    const a = k.plantaEm;
    if (dist(a, j) > Math.max(1.5, PLANTIO.perto - 1)) { if (!j.leveRota || k.noAlvo !== 'planta' + a.x) { k.noAlvo = 'planta' + a.x; this.leveIrKein(j, a); } return { o: 'irPlantar', texto: 'vai plantar uma árvore' }; }
    if (j.leveRota) this.leveParar(K.id, null);
    const antes = contar(p.mochila, tem.k); this.plantarArvore(K.id, { s: tem.k.slice(8), x: a.x, z: a.z }); k.plantaEm = null;
    return contar(p.mochila, tem.k) < antes || antes < 1 ? { o: 'plantou' + antes, texto: 'plantou uma árvore' } : null;
  },
  pertoFuncaoKeingeam(j, funcao) {
    return this.oficioKeingeam(j, [funcao], O().longe); // a Rosa ou a Vendinha de uma cidade da raça dele
  },
  // pesca: vara (3 lenha e 1 couro), o spot borbulhando mais perto e a boia; puxa quando o peixe fisga
  pescarKeingeam(j) {
    const p = j.prog, k = this.kein; if (contar(p.mochila, 'vara') < 1) return this.ferramentaKeingeam(j, 'vara');
    if (p.mochila.indexOf(null) < 0) return null;
    let S = null; for (const v of this.spots || []) if (v.ativo && v.agua !== 'mar' && !this.cercadoKeingeam(v) && dist(v, j) < O().longe && (!S || dist(v, j) < dist(S, j))) S = v;
    if (!S) return null;
    const m = this.margemKeingeam(S, j); if (!m) return null;
    if (dist(S, j) > 5 || dist(S, j) < 1.6 || (noLago(j.x, j.z)?.fundo || 0) > 0.5) { if (!j.leveRota || k.noAlvo !== 'pesca' + S.x) { k.noAlvo = 'pesca' + S.x; this.leveIrKein(j, m); } return { o: 'irPescar', texto: 'vai pescar' }; }
    if (j.leveRota) this.leveParar(K.id, null);
    this.pescar(K.id, { acao: 'lancar', x: S.x, z: S.z });
    return j.pesca ? { o: 'pesca', texto: 'pesca' } : null;
  },
  // o lugar de ficar em volta do spot: a uns 3,4 m dele (ele para até 1 m antes), em pé (raso ou seco), o mais perto dele
  margemKeingeam(S, j) {
    let m = null, md = Infinity;
    for (const r of [3.4, 3, 3.8, 4.4]) { if (m) break; for (let a = 0; a < 24; a++) {
      const x = S.x + Math.cos(a / 24 * Math.PI * 2) * r, z = S.z + Math.sin(a / 24 * Math.PI * 2) * r;
      if ((noLago(x, z)?.fundo || 0) > 0.3) continue;
      const d = Math.hypot(x - j.x, z - j.z); if (d < md) { md = d; m = { x, z }; }
    } }
    return m;
  },
  // a boia: espera, puxa no "!" com o tempo de reação de gente, e na briga toca sem parar
  pescandoKeingeam(j) {
    const f = j.pesca, k = this.kein;
    if (f.st === 'fisgou' && f.t > O().reacao) this.pescar(K.id, { acao: 'puxar' });
    else if (f.st === 'briga' && this.tempo - (k.puxouT ?? -9) > 1 / Math.min(PESCA.briga.toquesSeg, 6)) { k.puxouT = this.tempo; this.pescar(K.id, { acao: 'puxar' }); }
  },
  // Caçada ou Dungeon do dia de um clã aliado: uma por dia, na ordem da lista, só se o líder está livre. O jogo leva os dois ao lugar
  aceitarRepKeingeam(j, t) {
    const k = this.kein, S = O(); if (!REPUTACAO.ligado || j.prog.nivel < S.repNv || j.time || t < (k.repT || 0) || this.racaDe(j) !== REPUTACAO.raca || j.vida < j.vidaMax * 0.8) return false;
    const M = this.feitasHojeRep(j); if (Object.keys(M.f || {}).length >= S.repDia) return false;
    k.repT = t + S.repCada * 60e3; let tinha = false;
    for (const C of CLAS_NPC) {
      const Q = C.raca === REPUTACAO.raca && !M.f[C.id] && this.missaoRep(j, C.id); if (!Q || !S.repTipos.includes(Q.tipo)) continue;
      if (Q.tipo === 'dungeon' && j.prog.nivel < (DUNGEONS.find((G) => G.id === Q.dg)?.corrida.nivel || 0) + S.repDg + (this.diaDgKeingeam(t).margem[Q.dg] || 0)) continue; // forte demais para ele
      tinha = true;
      this.aliados(K.id, { acao: 'aceitar', cla: C.id });
      if (j.prog.repA) { k.repDe = { c: C.id, txt: `${C.n}, ${this.textoMissaoRep(j.prog.repA)}` }; k.cab.anotar(t, 'missao', `aceitou a missão de reputação de ${k.repDe.txt}`); return true; }
    }
    // hoje só tem Escolta (ou Dungeon forte demais): usa o botão Trocar de um clã (uma vez por dia) e tenta de novo depois
    const C = !tinha && CLAS_NPC.find((c) => c.raca === REPUTACAO.raca && !M.f[c.id] && !this.esperaTrocaRep(j, c.id)); if (C) this.aliados(K.id, { acao: 'trocar', cla: C.id });
    return false;
  },
  // na Caçada: o centro da caça é a clareira da missão, e a presa é o bicho dela
  centroRepKeingeam(j) { const A = j.prog.repA; return A?.tipo === 'cacada' ? { x: A.x, z: A.z, r: A.r, bicho: A.b } : null; },
};
const PLANTAVEIS = ['semente_betula', 'semente_carvalho', 'semente_pinheiro'];
