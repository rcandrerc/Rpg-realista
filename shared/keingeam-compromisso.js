// KEINGEAM: COMPROMISSO, AFINIDADE E FAZER AS PAZES (André 2026-12-25: "pode acrescentar os 5 motivos", pontos 3, 4 e 5).
// 3) marca dia e hora ("domingo 2h você loga?"): P.comp = { t, viu }. Ele entra na hora (sessão extra em sessaoExtra) e chama a
//    pessoa no chat; só vai até ela se estiver em time, se a vir ou se ela disser onde está. Quem não aparece "furou"; se quem faltou foi ele (servidor parado), pede desculpa. Fora do horário dele, recusa.
// 4) afinidade: gostos em comum (P.afim) e dias que jogaram juntos. A amizade cresce mais rápido com quem combina com ele.
// 5) pazes: ajudar, salvar e aparecer na hora marcada perdoam mais que pedir desculpa (E.perdoa em KEINGEAM.eventos).
// Com o irmão (Yukmei) nada disso muda time, ajuda, convite ou troca: no máximo uma brincadeira no dia.
import { KEINGEAM } from './dados.js';

const K = KEINGEAM, O = () => K.compromisso, H = 3600e3, DIA = 24 * H, MIN = 60e3;
const dia0 = (t) => Math.floor((t - 3 * H) / DIA) * DIA + 3 * H; // meia-noite de Brasília daquele dia
const SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'], NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const diaSemana = (t) => new Date(dia0(t) - 3 * H).getUTCDay();
const NUM = { uma: 1, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, meio: 12 };
const NUMS = `\\d{1,2}|${Object.keys(NUM).filter((x) => x !== 'meio').join('|')}`;
const CHAMA = /\b(bora|vamos|vem|vamo|joga|jogar|jogamos|caca|cacar|cacamos|entra|entrar|loga|logar|aparece|aparecer|combina|combinar|combinado|marca|marcar|marcado|encontra|encontrar|a gente|fechado|upa|upar|dungeon|dg|grindar|farmar|te espero|remarca|remarcar)\b/;
// o que não é convite: passado, duração, a rotina da própria pessoa, pergunta sobre o horário dele
const NAO_E = /\b(ontem|anteontem|joguei|jogou|dormi|dormiu|acordei|cheguei|entrei|entrou|loguei|foi|fui|fomos|cacou|matou|marcou|fez|durante|por dia|que horas|ate (as|umas|que))\b|\b(eu )?(vou (dormir|trabalhar|sair|almocar|jantar|viajar)|tenho (que|aula|prova|consulta)|trabalho|estudo|durmo|acordo|acordar)\b/;
const HORA = new RegExp(`\\b(?:(as|pras|pra|umas|la pelas|la pras|pelas|de|a) )?(${NUMS})( ?h(?:oras?|rs?|s)?| ?hrs?)?(?: ?(?:e )?(meia|\\d{2}))?(?: ?(?:da|de) (manha|madrugada|tarde|noite))?\\b`, 'g');
const DEPOIS_DA_HORA = /^ ?($|(em ponto|hoje|amanha|depois|domingo|segunda|terca|quarta|quinta|sexta|sabado|bora|vamos|vamo|pra|pode|ok|blz|beleza|a gente|eu|tu|voce|vc|no|na|e|entao|ta|topa)\b)/;
const DESMARCA = /\b(desmarca|desmarcar|cancela|cancelar|remarca|remarcar|nao vou (poder|conseguir|dar|mais)|nao (vai|vou) dar( mais)?|nao (posso|consigo) mais|deixa pra outro dia|surgiu um imprevisto|deu ruim (pra|aqui))\b/;
const PERGUNTA = /\b(que horas|quando|que dia)\b.*\b(marcou|marcamos|combinou|combinamos|marcado|combinado)\b|\b(ta|esta|continua) (de pe|marcado|combinado)\b|\blembra do (nosso )?(combinado|compromisso)\b|\b(a gente|nos) (marcou|combinou)\b/;

// "amanhã 1h bora caçar" -> { t } | { dia: 1 } (disse o dia, falta a hora) | null. n = texto sem acento, sem pontuação
export function lerCompromisso(txt, t) {
  const n = txt.replace(/-/g, ' ').replace(/\b(\d{1,2}):(\d{2})\b/g, '$1h$2');
  if (!CHAMA.test(n) || NAO_E.test(n)) return null;
  const agora = t - dia0(t), sem = SEMANA.findIndex((d) => new RegExp(`\\b${d}(s| feira)?\\b`).test(n)), amanha = /\bamanha\b/.test(n) && !/\bdepois de amanha\b/.test(n), hoje = /\bhoje\b/.test(n), depois = /\bdepois de amanha\b/.test(n);
  let h = null;
  if (/\bmeia ?noite\b/.test(n)) h = 24; else if (/\bmeio ?dia\b/.test(n)) h = 12;
  else for (const m of n.matchAll(HORA)) {
    const num = NUM[m[2]] ?? +m[2], daqui = n.slice(0, m.index).trim().match(/\bdaqui( a)?$/);
    if (daqui && m[3]) return num >= 1 && num <= 24 ? { t: t + num * H } : null;
    if (num > 24 || !(m[3] || m[5] || /^(as|pras|umas|la pelas|la pras|pelas)$/.test(m[1] || ''))) continue; // "2 packs" não é hora
    if (!m[3] && !m[5] && !DEPOIS_DA_HORA.test(n.slice(m.index + m[0].length))) continue; // "bora matar as 3 aranhas" também não
    if (!m[3] && !m[5] && NUM[m[2]] && !(hoje || amanha || depois || sem >= 0)) continue; // "bora fazer as duas"
    h = num + (m[4] === 'meia' ? 0.5 : m[4] && +m[4] < 60 ? +m[4] / 60 : 0); if (/tarde|noite/.test(m[5] || '') && num < 12) h += 12; break;
  }
  if (h == null) return sem >= 0 || amanha || depois ? { dia: amanha ? 1 : depois ? 2 : (sem - diaSemana(t) + 7) % 7 || 7 } : null;
  let d = amanha ? 1 : depois ? 2 : sem >= 0 ? (sem - diaSemana(t) + 7) % 7 : 0;
  if (h === 24 && amanha && agora < 5 * H) d = 0; // de madrugada, "amanhã meia-noite" é a noite que vem
  let q = dia0(t) + d * DIA + h * H;
  while (q <= t + MIN) q += sem >= 0 ? 7 * DIA : DIA;
  return { t: q };
}
// "hoje 1h", "amanhã 9h30", "sábado 2h": sempre diz o dia e a hora, para a pessoa corrigir se ele entendeu errado
export function quandoE(q, t) {
  const d = Math.round((dia0(q) - dia0(t)) / DIA), x = Math.round((q - dia0(q)) / MIN), h = Math.floor(x / 60), m = x % 60;
  return `${d <= 0 ? 'hoje' : d === 1 ? 'amanhã' : NOME[diaSemana(q)]}${h === 0 && !m ? ' à meia-noite' : ` às ${h}h${m ? String(m).padStart(2, '0') : ''}`}`;
}

// o que ele curte de verdade (shared/keingeam-historia.js) e que alguém pode curtir também
export const GOSTOS = { plantas: /\b(planta|plantas|jardim|jardinagem|horta|orquidea|orquideas|muda|mudas)\b/, surf: /\b(surf|surfar|surfo|surfava|prancha)\b/, cachorro: /\b(cachorro|cachorros|cachorra|dog|doguinho)\b/, pescar: /\b(pescar|pesco|pescaria|peixe|peixes)\b/, dungeon: /\b(dungeon|dungeons|dg)\b/, duelo: /\b(pvp|duelo|x1|arena)\b/ };
const CURTE = /\b(eu )?(tambem )?(gosto|amo|adoro|curto|tenho (um|uma|dois|duas|tres)|crio|surfo|pesco|planto|sou (viciado|fa|louco))\b/, DETESTA = /\b(odeio|detesto|nao (gosto|curto|suporto|aguento))\b/;
const COMBINA = /\b(a gente|nos) (combina|se parece|tem (algo|alguma coisa|coisa) em comum)\b|\bque (a gente|nos) tem(os)? em comum\b/;

export const Compromisso = {
  // tudo que a pessoa pode dizer sobre um encontro marcado; null = não era isso
  doCompromisso(P, n, t) {
    const L = lerCompromisso(n, t), C = P.comp;
    if (P.marcando && t > P.marcando.fim) P.marcando = null;
    // ele perguntou a hora e veio só "1h"
    if (P.marcando && !L?.t) { const x = lerCompromisso(`bora ${/\d$/.test(n) ? `as ${n.match(/\d+$/)[0]}` : n}`, t); if (x?.t) { const q = dia0(t) + P.marcando.dia * DIA + (x.t - dia0(x.t)); P.marcando = null; return this.marcar(P, q > t ? q : x.t, t); } }
    if (L?.t) return this.marcar(P, L.t, t);
    if (C && DESMARCA.test(n)) { P.comp = null; this.anotar(t, 'compromisso', `${P.nome} desmarcou`); return this.falar('compDesmarcou', P, t); } // avisou antes: sem mágoa
    if (PERGUNTA.test(n)) return C ? this.comAssunto('', quandoE(C.t, t), () => this.falar('compLembra', P, t)) : this.falar('compNada', P, t);
    if (L?.dia) { P.marcando = { dia: L.dia, fim: t + 10 * MIN }; return this.falar('compQueHoras', P, t); }
    return null;
  },
  marcar(P, q, t) {
    const S = O(), h = (q - dia0(q)) / H, diz = (chave) => this.comAssunto('', quandoE(q, t), () => this.falar(chave, P, t)), r = this.relacao(P);
    P.marcando = null; P.conhece = true;
    if (r === 'evita') return diz('compNao');
    if (!P.irmao && !P.amigo && P.apreco < K.amizade.aceita) return diz('compEstranho');
    if (h >= K.dia.manha.ate) return diz('compForaHora'); // das 14h à meia-noite ele não joga (André 25/12)
    if (q - t > S.dias * DIA) return diz('compLonge');
    if (Object.values(this.s.pessoas).some((o) => o !== P && o.comp && Math.abs(o.comp.t - q) < S.dura * MIN)) return diz('compOcupado');
    if (!P.irmao && this.sorte() > S.topa + (K.relacao.convite[r] || 0) + this.afinidade(P) * S.afinidade + this.s.humor * 0.1) return diz('compNaoDa');
    P.comp = { t: q }; this.anotar(t, 'compromisso', `marcou com ${P.nome} ${quandoE(q, t)}`, { conta: P.conta });
    return diz('compFechado');
  },
  // sessão extra para estar online na hora marcada
  sessaoMarcada(t) {
    const S = O(), J = this.s.encontro; if (J && t >= J.de && t < J.ate) return J; // já se encontraram: fica com a pessoa
    for (const P of Object.values(this.s.pessoas)) if (P.comp && t >= P.comp.t - 2 * MIN && t < P.comp.t + S.dura * MIN) return { de: P.comp.t - 2 * MIN, ate: P.comp.t + S.dura * MIN, o: 'cacar' };
    return null;
  },
  // na hora marcada: chama quem apareceu; quem não veio em S.espera minutos furou
  passoCompromisso(t, contas, saida) {
    const S = O();
    for (const P of Object.values(this.s.pessoas)) {
      const C = P.comp; if (!C || t < C.t) continue;
      const atraso = (t - C.t) / MIN;
      if (this.s.online && atraso <= S.espera) {
        C.viu = 1; if (!contas.some((c) => c.conta === P.conta && c.online)) continue;
        P.comp = null; this.s.encontro = { de: t, ate: C.t + S.dura * MIN, o: 'cacar' }; this.evento(P.conta, P.nome, 'cumpriu', t); P.viuHoje = this.s.dia.data; P.ultimaPuxada = t;
        const m = this.podeIr?.(P.conta); if (m === 'Onde') { this.juntar('cacar', t); saida.push({ tipo: 'fala', conta: P.conta, ...this.pedirOnde(P, 'caca', 'luta', t, 'compCade') }); continue; } // não sabe onde a pessoa está: chama no chat (André 25/12: "ele não é ninja")
        if (!m) this.juntar('cacar', t);
        const f = this.falarCom(m ? 'compChegouLonge' : 'compChegou', P, t); if (f) saida.push(m ? f : { ...f, acao: { tipo: 'cacarJunto', conta: P.conta, tarefa: 'luta' } });
      } else if (atraso > S.espera) {
        P.comp = null; P.furo = { eu: !C.viu, t };
        if (C.viu) this.evento(P.conta, P.nome, 'furou', t); // evento guarda o motivo; com o irmão não mexe em nada
        this.anotar(t, 'compromisso', C.viu ? `${P.nome} não apareceu` : `ele não estava online na hora marcada com ${P.nome}`);
      }
    }
  },
  // na primeira conversa depois do furo ele toca no assunto (uma vez, e só se ainda faz sentido)
  cobrarFuro(P, t) {
    const f = P.furo; if (!f) return null; P.furo = null; if (t - f.t > 3 * DIA) return null;
    P.ultimaPuxada = t; P.viuHoje = this.s.dia.data; return this.falarCom(f.eu ? 'compFalhei' : P.irmao ? 'compFurouIrmao' : 'compFurou', P, t);
  },

  // ---------------- afinidade ----------------
  afinidade(P) { const A = P.afim || {}; let n = Math.min(2, (P.diasJogo || 0) / 3); for (const v of Object.values(A)) n += v; return Math.max(-3, Math.min(5, n)); },
  // "eu também adoro surfar": guarda, e na primeira vez comenta. "a gente combina?" responde com o que têm em comum
  daAfinidade(P, n, it, t) {
    if (COMBINA.test(n)) { const g = Object.keys(P.afim || {}).find((k) => P.afim[k] > 0); return g ? this.comAssunto(g, null, () => this.falar('afimSim', P, t)) : this.falar((P.diasJogo || 0) >= 3 ? 'afimJogo' : 'afimPouco', P, t); }
    if (P.irmao || /^(eu |mas |pois |cara |mano )?(tu|voce|vc)\b/.test(n)) return null;
    const mal = DETESTA.test(n); if (!mal && !CURTE.test(n)) return null;
    const g = Object.keys(GOSTOS).find((k) => GOSTOS[k].test(n)); if (!g || P.afim?.[g]) return null;
    (P.afim ||= {})[g] = mal ? -1 : 1; this.anotar(t, 'afinidade', `${P.nome} ${mal ? 'não curte' : 'também curte'} ${g}`);
    return ['conta', 'contaBom', 'outro', 'naoSei', 'planoEu'].includes(it) && !/\?/.test(this.ouviu || '') ? this.comAssunto(g, null, () => this.falar(mal ? 'afimNao' : 'afimAchou', P, t)) : null;
  },

  // ---------------- pazes ----------------
  brigado(P) { return !P.irmao && (P.magoa >= O().briga || P.apreco <= K.relacao.evita.apreco); },
  // depois do que a pessoa fez: se ele estava brigado e deixou de estar, diz que passou
  fezAsPazes(P, antes, tipo, t) {
    if (!antes || this.brigado(P) || !K.eventos[tipo]?.perdoa) return null;
    P.bloqueado = 0; P.paz = t; this.anotar(t, 'pazes', `fez as pazes com ${P.nome} (${tipo})`);
    return this.s.online ? this.falar(tipo === 'desculpa' ? 'pazDesculpa' : 'paz', P, t) : null;
  },
};
