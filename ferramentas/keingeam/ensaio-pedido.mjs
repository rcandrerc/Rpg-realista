// Ensaio do PEDIDO DELE (André 26/12: "ele me pediu algo, eu falei que ia ver depois, perguntei o que era e ele não lembrava"):
// ele pede, a pessoa diz que vê depois, o assunto muda de 0 a 12 falas (às vezes horas ou dias), e ela pergunta o que era.
// Cada frase dita de vários jeitos. Mostra os erros e a conta de cada grupo. Uso: node ferramentas/keingeam/ensaio-pedido.mjs [vezes=6]
import { fileURLToPath } from 'node:url';
import { Keingeam } from '../../shared/keingeam.js';
import { aprender } from '../../shared/keingeam-exemplos.js';
import { limpa } from '../../shared/keingeam-entende.js';
import { variar } from './conversas.mjs';

const MIN = 60e3, H = 60 * MIN, T = Date.parse('2026-12-29T05:00:00Z');
const PEDIDO = { ajuda: 'Campo dos Lobos', dungeon: 'Coração de Cristal', equip: 'bota' };
export const DEPOIS = ['depois eu vejo', 'vou ver', 'vou ver aqui', 'já vejo isso', 'depois te falo', 'calma, tô ocupado', 'peraí', 'depois', 'ok vou ver depois', 'agora não dá, mais tarde', 'deixa eu ver aqui', 'quando eu terminar te aviso', 'tô no meio de uma luta', 'já já eu vejo'];
const MEIO = ['tô farmando aqui', 'hoje tá quente', 'subi de nível', 'kkkk', 'morri pro golem', 'comi pizza hoje', 'tá chovendo aí?', 'gosta de sushi?', 'e o cachorro?', 'trabalhei muito hoje', 'boa', 'onde dropa tecido?'];
export const PERGUNTA = ['o que você queria mesmo?', 'oq era q tu queria?', 'o que tu tava querendo?', 'tu tinha me pedido o quê?', 'esqueci o que vc pediu', 'o que era mesmo?', 'do que você precisava?', 'qual era o pedido?', 'oq vc me pediu', 'tu queria o que comigo aquela hora?', 'lembra o que tu me pediu?', 'mano o que era que tu tava precisando?', 'era o que mesmo?', 'que que tu tinha pedido?', 'tu me pediu alguma coisa?', 'o que foi que você me pediu antes?', 'não lembro o que tu queria', 'qual foi o favor que tu pediu?', 'você precisava de quê?', 'fala de novo o que tu queria', 'o que vc disse que queria?', 'me lembra o que tu pediu',
  'ei, o que era que tu tava querendo? esqueci', 'qual era aquela coisa que tu queria?', 'tu queria alguma coisa de mim né?', 'fala aí o que tu precisava', 'mano esqueci o que tu tinha falado que queria', 'o que tu queria que eu fizesse?', 'e aquele pedido teu, era o quê?', 'tinha me pedido o que mesmo?', 'pode falar agora o que tu queria', 'tu falou que precisava de que?', 'voltei, o que você queria?', 'que tu queria comigo?', 'ah sobre aquilo que tu pediu, o que era?', 'não lembro mais do teu pedido', 'qual foi teu pedido mesmo', 'o que você tava me pedindo?', 'agora posso ver, o que era?', 'repete o que tu me pediu', 'tô livre agora, tu queria o quê?', 'o que era aquilo que tu falou?',
  'pronto, terminei. o que tu queria?', 'qual era a tua dúvida aquela hora, o que tu queria?', 'tu pediu um negócio e eu esqueci', 'diz de novo o que tu tava precisando', 'o que foi que tu me pediu, Nando?', 'me fala o teu pedido de novo', 'o que era que você ia querer?', 'tu precisava de alguma coisa né, o que era?', 'eu fiquei de ver um negócio pra tu, o que era?', 'eu disse que ia ver depois, o que era?', 'que negócio era aquele que tu pediu?', 'tava precisando de quê tu?', 'qual a ajuda que tu queria?', 'o que tu tinha me perguntado e pedido?', 'esqueci o que era', 'e o que tu queria?', 'tu ainda quer aquilo que pediu?', 'o que tu me pediu mais cedo?',
  'e aí, resolvi aqui. o que tu queria de mim?', 'que coisa tu queria mesmo?', 'qual foi a parada que tu me pediu?', 'tu tava querendo um negócio meu, qual era?', 'desculpa, esqueci teu pedido', 'tu me chamou pra quê mesmo?', 'tu falou um negócio antes, o que era?', 'me lembra aí o que tu tava querendo', 'eu não vi direito o que tu pediu', 'fala o que tu tinha pedido', 'ainda tá precisando daquilo?', 'o que era pra eu ver?', 'o que eu fiquei de ver pra tu?', 'qual era a parada?', 'tu queria que eu fizesse o quê?', 'voltando, o que tu precisava?'];
// não é pergunta sobre o pedido dele
export const OUTRA = ['o que você quer fazer hoje?', 'o que tu tá fazendo?', 'eu te pedi ajuda ontem', 'o que você faz da vida?', 'qual teu nível?', 'o que o Aquiles queria?', 'onde você tá?', 'como foi teu dia?', 'o que você comeu?', 'eu queria uma pizza', 'esqueci de almoçar', 'qual tua arma?', 'o que é fenda?', 'tu gosta de que?', 'bora caçar?', 'o que você acha do cajado?', 'preciso dormir', 'tudo bem?',
  'o que você queria ser quando criança?', 'tu precisa dormir', 'o que eu queria era férias', 'que horas são?', 'queria te contar uma coisa', 'qual foi o melhor boss?', 'era uma vez', 'o que era aquele barulho?', 'você quer pizza?', 'já pediu pizza hoje?', 'minha mãe pediu um bolo', 'o que você falou pra Sandra?', 'esqueci minha senha', 'lembra de mim?', 'o que é um passe?',
  'o que tu queria ter de carro?', 'esqueci o que ia falar', 'esqueci o que comprar', 'o que era pra ser', 'pediu comida?', 'quem pediu isso?', 'queria tanto uma folga', 'o que eu precisava era dormir', 'terminei a missão', 'voltei', 'tu quer o que de natal?', 'o que tu achou do jogo?',
  'qual foi a melhor viagem que tu fez?', 'me faz um favor, vende esse item', 'o que tu pediu no restaurante?', 'esqueci de te falar, comprei um carro', 'o cliente pediu desconto', 'quem era aquele cara?', 'tu falou com a Patrícia?', 'qual a parada da fenda?', 'eu disse que ia dormir', 'que dia é hoje?', 'o que tu faz no consultório?', 'tu quer jogar amanhã?'];

export function ensaiar(vezes = 6, semente = 5) {
  aprender((f) => limpa(f).nu);
  let s = semente; const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const tot = {}, erros = []; let n = 0;
  const cena = (tipo, meio, pulo, ultima, respondeu) => {
    const k = new Keingeam(null, 100 + n++); k.acordar(T); let t = T;
    const liga = () => { k.acordar(t); k.s.dia.sessoes = [{ de: t - H, ate: t + 3 * H, o: 'cacar' }]; Object.assign(k.s, { online: true, mundo: true, nivel: 42 }); }; liga();
    const nome = n % 2 ? 'Yukmei' : 'Bruno', P = k.pessoa('a', nome); Object.assign(P, { conhece: true, amigo: true }); if (nome === 'Bruno') P.apreco = 40;
    k.precisa = { tipo, coisa: PEDIDO[tipo] }; const L = [`(ele) ${k.pedirFavor(P, t)?.fala}`]; k.precisa = null;
    const diz = (q) => { t += 40e3; const f = k.ouvir('a', nome, q, t, {}); L.push(`${q} -> ${f?.fala} [${f ? P.disse : ''}]`); return f; };
    diz(respondeu); for (let i = 0; i < meio; i++) diz(MEIO[Math.floor(r() * MEIO.length)]);
    if (pulo) { t += pulo; liga(); } const f = diz(ultima); return { P, f, L, k, t };
  };
  const conta = (g, bom, L) => { (tot[g] ??= [0, 0])[bom ? 0 : 1]++; if (!bom) erros.push(`${g}\n  ${L.join('\n  ')}`); };
  for (const tipo of Object.keys(PEDIDO)) for (let v = 0; v < vezes; v++) {
    for (const q of PERGUNTA) {
      const d = DEPOIS[Math.floor(r() * DEPOIS.length)], pulo = [0, 0, 0, 5 * H, 30 * H, 100 * H][v % 6];
      const c = cena(tipo, Math.floor(r() * 13), pulo, v ? variar(q, r) : q, v ? variar(d, r) : d), ch = c.P.disse;
      const velho = pulo > 72 * H, passou = tipo === 'ajuda' && pulo > 0; // 3 dias: esqueceu; ajuda na hora: passa em 1 h
      conta('lembra do pedido', velho ? ch === 'pediuEsqueci' : new RegExp(PEDIDO[tipo], 'i').test(c.f?.fala || ''), c.L);
      conta('ainda quer ou já passou', velho || (/^pediu/.test(ch) && /Ja$/.test(ch) === passou), c.L);
    }
    for (const q of OUTRA) { const c = cena(tipo, 2, 0, v ? variar(q, r) : q, 'depois eu vejo'); conta('outra pergunta', !/^(pediu|tinha|naoPedi)/.test(c.P.disse), c.L); }
    for (const q of ['não', 'não posso', 'hoje não', 'não quero', 'não tenho']) { const c = cena(tipo, 1, 0, 'o que você queria mesmo?', q); conta('recusou', /(Ja|Larga)$/.test(c.P.disse), c.L); }
  }
  return { tot, erros };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const { tot, erros } = ensaiar(+process.argv[2] || 6); console.log(erros.slice(0, +(process.env.RUINS || 40)).join('\n')); console.log('[certas, erradas]', tot); }
