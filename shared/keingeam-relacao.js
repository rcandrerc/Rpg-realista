// KEINGEAM: POR QUE ELE GOSTA OU NÃO DE CADA UM, E QUE RELAÇÃO É (André 2026-12-25: "pode acrescentar os 5 motivos", pontos 1 e
// 2). O apreço (número escondido) diz quanto; aqui fica o porquê, guardado para sempre em P.por = { evento: { n, t, lugar } }.
// Relação: conhecido, parceiro de caça, amigo de verdade, rival ou quem ele evita. O irmão (Yukmei) é sempre amigo de
// verdade e nada disso muda time, ajuda, convite ou troca com ele (André 25/12: "nada abala a nossa amizade").
import { KEINGEAM } from './dados.js';

const K = KEINGEAM, O = () => K.relacao;
const DIA = 864e5, LADO = { bom: ['salvou', 'ajudou', 'presente', 'lutaramJuntos', 'cumpriu', 'elogio', 'conversa'], ruim: ['furou', 'removeu', 'abandonou', 'xingou', 'deixouMorrer', 'matou', 'roubouKill', 'recusouSempre'] };
// o que ele diz de cada motivo: [uma vez, várias vezes]; {quando} e {lugar} são de quando aconteceu por último
export const MOTIVOS = {
  salvou: ['tu me salvou em {lugar}', 'tu já me salvou {n} vezes'], ajudou: ['tu foi me ajudar em {lugar} quando eu precisei', 'tu sempre vem quando eu preciso'],
  presente: ['tu me deu presente {quando}', 'tu já me deu presente {n} vezes'], lutaramJuntos: ['a gente caçou junto em {lugar}', 'a gente já caçou junto um monte de vez'],
  elogio: ['tu me tratou bem', 'tu sempre me trata bem'], conversa: ['tu é bom de papo', 'tu é bom de papo'],
  cumpriu: ['tu apareceu na hora que a gente marcou', 'tu sempre aparece na hora marcada'], furou: ['tu marcou comigo e não apareceu', 'tu já furou comigo {n} vezes'],
  removeu: ['tu me tirou dos amigos {quando}', 'tu já me tirou dos amigos {n} vezes'], abandonou: ['tu me largou sozinho em {lugar}', 'tu vive me largando no meio da luta'],
  xingou: ['tu me xingou {quando}', 'tu já me xingou {n} vezes'], deixouMorrer: ['tu me viu morrer em {lugar} e não fez nada', 'tu já me deixou morrer {n} vezes'],
  matou: ['tu me matou em {lugar}', 'tu já me matou {n} vezes'], roubouKill: ['tu roubou meu kill em {lugar}', 'tu vive roubando meu kill'], recusouSempre: ['tu me deu um fora {quando}', 'tu sempre diz não quando eu chamo'],
};
export const RELACOES = { conhecido: 'conhecido', parceiro: 'parceiro de caça', amigo: 'amigo de verdade', rival: 'rival', evita: 'alguém que eu prefiro evitar' };

const VC = '(voce |tu )?';
export const PERGUNTA_RUIM = new RegExp(`\\b(por que|porque) ${VC}(ta|esta|ficou|anda) (com raiva|chateado|bravo|puto|bolado|magoado|irritado|de mal)\\b|\\b(ta|esta|ficou) (com raiva|chateado|bravo|puto|bolado|magoado|irritado|de mal) comigo\\b|\\bque (foi que )?(eu )?(te |lhe )?fiz( (pra|para|com) (voce|tu))?$|\\b(por que|porque) ${VC}(nao gosta|tem raiva|me odeia|me evita)\\b|\\b(tem|com) raiva de mim\\b|\\bnao gosta de mim\\b`);
export const PERGUNTA_BOA = new RegExp(`\\b(por que|porque) ${VC}(gosta|curte|e (meu )?amigo)( de mim| meu)?$|\\b(gosta|curte) de mim\\b|\\bque ${VC}(acha|pensa) de mim\\b|\\b(a gente|nos) (e|eh|somos|ja e|virou) (amigos?|parceiros?|rivais|rival)\\b|\\b(eu )?sou (o )?(seu|teu) (amigo|parceiro|rival)\\b|\\b(voce|tu) (e|eh) meu (amigo|rival)( mesmo| de verdade)?$|\\bque (eu )?sou (pra|para) (voce|tu)\\b`);

export const Relacao = {
  // guarda o motivo (chamado por evento). Save de antes desta regra: começa pelo que a memória curta ainda tem
  guardarMotivo(P, tipo, t, lugar) {
    const M = this.motivosDe(P), m = (M[tipo] ||= { n: 0 }); m.n++; m.t = t; m.lugar = lugar;
  },
  motivosDe(P) {
    if (P.por) return P.por; P.por = {};
    for (const x of P.mem || []) { const m = (P.por[x.tipo] ||= { n: 0 }); m.n++; m.t = x.t; m.lugar = x.lugar; }
    return P.por;
  },
  vezes(P, tipo) { return this.motivosDe(P)[tipo]?.n || 0; },
  // que relação é, agora
  relacao(P) {
    const S = O(); if (P.irmao) return 'amigo';
    if (P.apreco <= S.evita.apreco || P.magoa >= S.evita.magoa) return 'evita';
    if (this.vezes(P, 'matou') + this.vezes(P, 'derrubei') >= S.rival.mortes || (this.vezes(P, 'provocou') >= S.rival.provoca && P.apreco < S.amigo)) return 'rival';
    if (P.amigo && P.apreco >= S.amigo) return 'amigo';
    return this.vezes(P, 'lutaramJuntos') >= S.parceiro ? 'parceiro' : 'conhecido';
  },
  // o motivo que mais pesa de um lado ('bom' ou 'ruim'), já em frase; null = nenhum. O que é antigo pesa menos
  motivo(P, lado, t) {
    const M = this.motivosDe(P); let b = null;
    for (const tipo of LADO[lado]) {
      const m = M[tipo]; if (!m?.n || (tipo === 'conversa' && m.n < 3)) continue;
      const p = (Math.abs(K.eventos[tipo]?.a || 0) + 0.5) * Math.sqrt(m.n) / (1 + (t - m.t) / DIA / O().esquece); if (!b || p > b.p) b = { p, tipo, m };
    }
    if (!b) return null;
    const dias = Math.floor((t - 3 * 36e5) / DIA) - Math.floor((b.m.t - 3 * 36e5) / DIA);
    return MOTIVOS[b.tipo][b.m.n > 1 ? 1 : 0].replace('{n}', b.m.n).replace('{lugar}', b.m.lugar || 'uma luta').replace('{quando}', dias < 1 ? 'hoje' : dias === 1 ? 'ontem' : 'outro dia');
  },
  comMotivo(P, lado, chave, t, senao) {
    const m = this.motivo(P, lado, t); if (!m) return this.falar(senao, P, t);
    this.porque = m; const f = this.falar(chave, P, t); this.porque = null; return f;
  },
  // "por que tu gosta de mim?", "tá com raiva de mim?", "a gente é amigo?": responde com a relação e o motivo de verdade
  daRelacao(P, n, t) {
    const ruim = PERGUNTA_RUIM.test(n); if (!ruim && !PERGUNTA_BOA.test(n)) return null;
    P.ultimaIt = 'relacao'; P.ultimaItT = t; P.conhece = true;
    if (P.irmao) return this.falar(ruim ? (P.bico === new Date(t - 3 * 36e5).toISOString().slice(0, 10) ? 'relIrmaoBico' : 'relIrmaoRuim') : 'relIrmao', P, t);
    const r = this.relacao(P);
    if (r === 'evita' || (ruim && P.magoa > 0.15)) return this.comMotivo(P, 'ruim', 'relRuim', t, 'relRuimSeco');
    if (ruim) return this.falar('relSemRaiva', P, t);
    if (r === 'rival') return this.falar('relRival', P, t);
    return this.comMotivo(P, 'bom', { amigo: 'relAmigo', parceiro: 'relParceiro', conhecido: 'relConhecido' }[r], t, 'relPouco');
  },
};
