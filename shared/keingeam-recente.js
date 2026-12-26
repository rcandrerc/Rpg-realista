// KEINGEAM: MEMÓRIA RECENTE (André 2026-12-26: "ele me pediu algo, eu falei que ia ver depois, perguntei o que era... ele não
// lembrava mais"; "ler as 10 linhas anteriores de conversa ou jogar na memória recente"). As duas coisas:
// 1) P.quis = o que ELE pediu à pessoa ({ tipo, coisa, t, fim? }): lembra por `lembra` dias. Perguntou o que era: se já conseguiu
//    (this.aindaQuer, do corpo) diz que se virou; senão, o que ainda falta de verdade naquela hora. "Depois eu vejo" não é
//    recusa. Um lembrete no máximo. Fica no save, com a pessoa.
// 2) as últimas `linhas` falas com ela (this.s.chat): "o que tu perguntou?" acha a pergunta dele, seja qual for.
// 3) this.s.faltas = o que falta a ele, com a hora em que cada falta começou (o corpo manda, atualizarFaltas). "Precisa de algo?" só
//    cita o que falta há mais de `falta` dia (e o que ele já tinha pedido); senão está tranquilo ("pra não virar um pedinte").
import { KEINGEAM } from './dados.js';
import { conserta } from './keingeam-entende.js';
import { quanto, e2 } from './keingeam-dacidade.js';

const F = () => KEINGEAM.jogo.favor, MIN = 60e3, DIA = 864e5;
const TU = '(voce|tu|te|ti|c)', QUIS = '(queria|quis|pediu|pedindo|pedira|pedido|precisava|precisando|precisou|querendo|querer)';
// "o que era que tu queria?", "tu me pediu o quê?", "qual era o pedido?", "esqueci o que tu pediu"
const DO_PEDIDO = new RegExp([
  `\\b(o que|que|qual|quais|do que|de que)\\b.*\\b${TU} (\\w+ ){0,3}${QUIS}\\b`, `^(e |mas |ei |mano |cara )*(o que|que|qual)( e| era)?( que)? ${QUIS}\\b`,
  `\\b${TU} (\\w+ ){0,3}${QUIS}\\b.*\\b(que|qual|algo|alguma coisa|um negocio)( mesmo| aquela hora| antes| comigo| de mim)*$`, `^(\\w+ ){0,2}${QUIS} (o que|que|qual)\\b`,
  '\\b(aquele|teu|seu|tal) (teu |seu )?(pedido|favor)\\b.*\\b(que|qual)\\b', '\\bqual (era|e|foi) (mesmo )?(o|aquele|teu|seu|o teu|o seu) (pedido|favor)\\b', `\\b(esqueci|lembra|lembrar|lembro)\\b.*\\b(teu|seu|aquele|do|o) (pedido|favor)\\b`,
  `\\b(esqueci|lembra|nao lembro|me lembra)\\b.*\\b(o|do) que ${TU} (\\w+ ){0,3}(${QUIS.slice(1, -1)}|falou|disse)\\b`,
].join('|'));
// "o que era mesmo?", "era o que aquilo?": do pedido, se tem um; senão, da última pergunta dele
const ERA_O_QUE = /\b(ver|olhar|falar|livre|voltei|esqueci|pronto|terminei) (o )?que (era|foi)$|^(e |mas |ei |ah |mano |cara )*((o )?que (era|e|foi)( que era)?( mesmo| aquilo| aquele negocio| aquela hora)+|era o que( mesmo| aquilo)*|((o )?que|qual) era|era sobre o que|aquilo (la )?era o que)( mano| cara| k+)*$/;
// com um pedido dele guardado, qualquer frase com esses sinais é sobre o pedido: "tu pediu um negócio e eu esqueci", "eu fiquei de
// ver, o que era?", "tu ainda quer aquilo?"
const DA_MEMORIA = [
  /\b(tu|voce|te|c|teu|seu|aquele|ainda)\b.*\b(pediu|pedindo|pedido|favor)\b|\b(pediu|pedindo|pedido|favor)\b.*\b(tu|voce|teu|seu|ti|mim)\b/, /\b(que|qual|quem) (era|foi)( mesmo| isso| aquilo)*$/,
  /\bprecis\w+ (daquilo|disso)\b/, /\bainda (ta )?(precisa|precisando|quer|querendo)$/, /\bque era pra eu\b/, /\bqual (era|foi) (mesmo )?(a |aquela )?(parada|coisa|historia)( mesmo)?$/, /\b(tu|voce|c) (tinha |tava )?me (chamou|chamado|chamando) p(ra|ara|ro) (o )?que\b/, /\b(tava|estava) prec\w*ando\b.*\bque\b/,
  /\b(eu )?(fiquei|disse|falei|prometi) (de|que|q)( eu)? (ia )?(ver|olhar|procurar|pensar)\b/, /\baquilo\b.*\b(quer|queria|precisa|falou|disse)\b|\b(quer|queria|precisa|falou|disse)\b.*\baquilo\b/,
];
const DISSE = new RegExp(`\\b(o que|que|qual)\\b.*\\b${TU} (\\w+ ){0,2}(perguntou|tinha perguntado|falou|disse|tinha (falado|dito)|tava (falando|dizendo|perguntando)|escreveu|mandou)\\b|\\b${TU} (\\w+ ){0,2}(perguntou|falou|disse|tava falando) (o que|que)\\b|\\bqual (foi|era) (a )?(tua|sua) pergunta\\b`);
const DE_OUTRO = /\b(eu (te )?(pedi|queria|perguntei|(falei|disse)(?! que ia))|(restaurante|lanchonete|cliente)|me faz(er)? um favor|ele|ela|eles|(tua|sua) (mae|filha|esposa|mulher)|sandra|aquiles)\b|\bqueria (ser|dizer|estar|morar|ter)\b/;
export const DEPOIS = /\b(depois|mais tarde|daqui a pouco|ja ja|ja vejo|(vou|deixa eu|deixe eu) (ver|olhar|procurar|conferir|pensar)|vejo (isso|ai|aqui|ja|se)|te (falo|aviso|digo)|agora nao|pera|perai|pere|espera|calma|um (minuto|segundo|pouco)|(to|tou|estou) (ocupad\w|no meio|fazendo|resolvendo)|outra hora|quando (der|eu (puder|terminar|acabar|voltar)))\b/;
const NEM_DEPOIS = /\b(nem depois|nunca|nao (quero|tenho|vou)|tchau|flw|falou|fui|vou sair|boa noite)\b/;
const AGORA = /\b(agora (da|posso|eu posso|pode|sim|vamos|bora|to livre)|aquele (pedido|passe|favor)|aquela (dungeon|parada|ajuda|forca))\b/;
const DEI = /\b(achei|arrumei|consegui|separei|peguei|comprei|fiz|trouxe|toma|pega|tenho|te (dou|passo|mando|arrumo|trouxe))\b/, NEGA = /\b(nao|nem|nunca|sem)\b/;
const DO_LUGAR = /\b(cidade|vila|base|cla|casa|clinica|obras?)\b/;
const semAcento = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NAO_CURTO = /^(hoje |agora |mano )?(nao|nem)( da| posso| quero| tenho| consigo| vai dar| rola)?$/;
const FALA = { ajuda: 'pediuAjuda', dungeon: 'pediuDungeon', equip: 'pediuEquip', caca: 'pediuCaca' };

export const umDe = (nome) => `${/a$/.test(nome) ? 'uma' : 'um'} ${nome}`;
const nomeDo = (q) => (q.tipo === 'equip' ? umDe(q.coisa) : q.coisa);
const texto = (f) => f.um || quanto(f); // "uma bota", "15 barras de ferro"
const PEDIU = (e) => ['favor', 'puxa'].includes(e?.chave) && (!e.leve || e.tipo === 'falta'); // ele pediu e espera a resposta

export const Recente = {
  // o pedido dele ainda lembrado: em aberto ou não (passou o prazo, a pessoa recusou, ou já não precisa)
  pedidoDele(P, t) {
    const q = P.quis; if (!q) return null; this.verFaltas(t); // guarda só QUE pediu; se ainda precisa, vê agora
    if (t - q.t > 14 * DIA) { P.quis = null; return null; }
    if (t - q.t > F().lembra * DIA) q.fim = 'velho';
    else if (['ajuda', 'caca'].includes(q.tipo)) { if (!q.fim && t - q.t > 60 * MIN) q.fim = 'passou'; }
    else if (q.tipo === 'falta') { if (!q.fim && !this.aindaFalta(q).length) q.fim = 'conseguiu'; }
    else if (this.aindaQuer?.(q) === false) q.fim = 'conseguiu';
    return q;
  },
  guardarPedido(P, tipo, coisa, t) { P.quis = { tipo, coisa, t }; },
  // do que ele contou que faltava, o que ainda falta (o que conseguiu e voltou a faltar depois é outra falta)
  aindaFalta(q) { const A = this.s.faltas || {}; return q.ks.map((x) => A[x]).filter((f) => f && f.t0 <= q.t); },
  // "te pedi X": o que era e como está agora
  dizerPedido(P, q, t) {
    if (q.fim === 'velho') return this.falar('pediuEsqueci', P, t);
    if (q.tipo === 'falta') {
      const l = q.fim ? [] : this.aindaFalta(q);
      return this.comAssunto(l.length ? e2(l.slice(0, 3).map(texto)) : q.coisa, null, () => this.falar(l.length ? 'pediuFalta' : 'pediuFaltaJa', P, t));
    }
    if (!q.fim) this.reabrir(P, q, t);
    return this.comAssunto(nomeDo(q), null, () => this.falar(FALA[q.tipo] + (!q.fim ? '' : q.fim === 'nao' && ['dungeon', 'equip'].includes(q.tipo) ? 'Larga' : 'Ja'), P, t));
  },
  // ---- o que falta a ele: lista = [{ k, nome, n?, um? }] (oQueFaltaKeingeam); null = não dá para saber agora
  atualizarFaltas(lista, t) {
    if (!lista) return; const A = this.s.faltas || {}, N = {};
    for (const f of lista) N[f.k] = { ...f, t0: A[f.k]?.t0 ?? t };
    this.s.faltas = N;
  },
  verFaltas(t) { this.atualizarFaltas(this.faltasAgora?.(), t); },
  // "precisa de alguma coisa?"
  precisaDe(P, t) {
    this.verFaltas(t); const F0 = this.s.faltas; if (!F0) return null;
    const q = this.pedidoDele(P, t), pediu = (f) => q && !q.fim && (q.tipo === 'falta' ? q.ks.includes(f.k) : f.nome === q.coisa);
    const l = Object.values(F0).filter((f) => pediu(f) || t - f.t0 >= F().falta * DIA).sort((a, b) => a.t0 - b.t0).slice(0, 3);
    if (!l.length) return q && !q.fim && q.tipo === 'ajuda' ? this.dizerPedido(P, q, t) : this.falar('precisaNada', P, t);
    this.pediuFaltas(P, l, t);
    return this.comAssunto(e2(l.map(texto)), null, () => this.falar(P.amigo || P.irmao ? 'precisaLista' : 'precisaListaFrio', P, t));
  },
  // contou o que falta: vira o pedido lembrado, e "vou ver", "tenho aqui" e "não tenho" respondem a ele
  pediuFaltas(P, l, t) {
    this.verFaltas(t);
    P.quis = { tipo: 'falta', ks: l.map((f) => f.k), coisa: e2(l.map((f) => (f.um ? f.um : f.nome))), t };
    P.esperando = { chave: 'favor', tipo: 'falta', leve: 1, coisa: P.quis.coisa, t, fim: t + 10 * MIN };
  },
  // volta a esperar o sim ou não daquele pedido
  reabrir(P, q, t) { P.esperando = q.tipo === 'caca' ? { chave: 'puxa', t, fim: t + 10 * MIN } : { chave: 'favor', tipo: q.tipo, coisa: q.coisa, t, fim: t + 10 * MIN }; },
  // as últimas falas entre os dois, da mais nova para a mais velha
  ultimasFalas(P) { return this.s.chat.filter((e) => !e.off && (e.ouviu ? e.de : e.para) === P.nome).slice(-1 - F().linhas, -1).reverse(); },

  daRecente(P, L, it, t, ctx) {
    const q = this.pedidoDele(P, t), n = L.nu, c = conserta(n), bate = (re) => re.test(n) || re.test(c), perg = L.n.includes('?');
    const responde = (f) => { P.conhece = true; P.ultimaIt = 'pedidoDele'; P.ultimaItT = t; P.fraseAnt = { nu: n, t }; return f; };
    // pediu, e a pessoa vai ver depois: continua em aberto
    if (PEDIU(P.esperando) && !perg && bate(DEPOIS) && !bate(NEM_DEPOIS) && !['xingamento', 'conviteCaca', 'conviteTime', 'ajuda'].includes(it)) {
      P.esperando = null; if (q) q.depois = t; return responde(this.falar('favorDepois', P, t));
    }
    if (PEDIU(P.esperando) && !perg && NAO_CURTO.test(n)) return responde(this.respostaPendente(P, false, t, ctx)); // "hoje não" é resposta, não desabafo
    if (!bate(DE_OUTRO)) {
      const pedido = bate(DO_PEDIDO) || (q && DA_MEMORIA.some(bate)), era = bate(ERA_O_QUE), disse = bate(DISSE);
      if (q && (pedido || era || (disse && (/\baquilo\b/.test(n) || !this.perguntaDele(P))))) {
        return responde(this.dizerPedido(P, q, t));
      }
      if (pedido || era || disse) {
        const x = this.perguntaDele(P) || (disse ? this.ultimasFalas(P).find((e) => e.disse) : null);
        if (x) return responde(this.comAssunto((x.ia || x.disse).replace(/["“”]/g, ''), null, () => this.falar(/\?/.test(x.ia || x.disse) ? 'tinhaPerguntado' : 'tinhaDito', P, t)));
        if (pedido && /\b(pediu|pedido|pedindo|favor)\b/.test(c)) return responde(this.falar('naoPedi', P, t));
      }
    }
    if (it === 'precisaQ' && !bate(DO_LUGAR) && !(P.cidadeT && t - P.cidadeT < 6 * MIN)) { const f = this.precisaDe(P, t); if (f) return responde(f); }
    // voltou ao pedido sozinha: "achei uma bota pra tu", "agora dá, bora naquela dungeon"
    if (q && !q.fim && !P.esperando && !perg && !NEGA.test(n)) {
      const ps = semAcento(q.coisa).split(/\W+/).filter((w) => w.length > 3), cita = ps.some((w) => n.includes(w));
      if (q.tipo === 'equip' || q.tipo === 'falta' ? cita && bate(DEI) : q.tipo === 'dungeon' ? bate(AGORA) || (cita && /\b(bora|vamos|partiu|vou contigo|topo)\b/.test(n)) : q.tipo === 'ajuda' && bate(AGORA)) { this.reabrir(P, q, t); return responde(this.respostaPendente(P, true, t, ctx)); }
    }
    return null;
  },
  // a última pergunta que ele fez, nas últimas falas (a versão da IA, se foi ela que saiu)
  perguntaDele(P) {
    const u = this.ultimasFalas(P);
    for (let i = 0; i < u.length; i++) if (/\?[^.!?]{0,12}$/.test(u[i].ia || u[i].disse || '') && !/^(tinhaPerguntado|pediu|naoSei|repetiu|passado)/.test(u[i].chave || '') && !/lembrança dele/.test(u[i].ia || u[i].disse)) return u[i];
    return null;
  },
  // lembra a pessoa uma vez só, se ela ficou de ver e ele ainda precisa
  cobrarPedido(P, t) {
    const q = this.pedidoDele(P, t); if (!q || q.fim || !q.depois || q.lembrou || P.esperando || !['dungeon', 'equip'].includes(q.tipo) || (this.aindaQuer && this.aindaQuer(q) !== true)) return null; // só cobra o que falta agora
    if (t - q.depois < F().cobra * MIN || t - (P.ultima || 0) < 5 * MIN || P.magoa > 0.3) return null;
    q.lembrou = 1; P.ultimaPuxada = t; this.reabrir(P, q, t);
    return this.comAssunto(nomeDo(q), null, () => this.falarCom(q.tipo === 'equip' ? 'lembreteEquip' : 'lembreteDungeon', P, t));
  },
};
