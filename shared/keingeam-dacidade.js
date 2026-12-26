// KEINGEAM: "cidade", "vila", "base" e "casa" numa conversa são DO JOGO, e a resposta sai da cidade dele de verdade (André
// 2026-12-25: "perguntei sobre a cidade, estava precisando de alguma coisa, ele entendeu como se fosse da vida real... dá pra
// fazer um filtro. Falei, não, a vila, a cidade do jogo").
// 1) da vida real só quando a frase deixa claro (casa nova, lago, onde mora, Aracaju, "de verdade", família...).
// 2) corrigiu ("não, a cidade do jogo")? Troca o assunto na hora e responde o que a pessoa tinha perguntado.
// 3) o que falta, o nível e as obras vêm do corpo (this.corpo.cidade = cidadeParaConversa, shared/keingeam-cidade.js).
// Sem importar nada do mundo: aqui é só texto. Vale com a IA ligada: a chave 'cidade' não é fala livre (keingeam-jogo.js).
import { limpa, conserta } from './keingeam-entende.js';

const LUGAR = /\b(cidade|cidadezinha|vila|vilazinha|base|aldeia|acampamento)\b/, CASA = /\bcasa\b/;
// deixa claro que é a vida real
const REAL = /\b(vida real|de verdade|da realidade|fora do jogo|casa nova|lago|laguinho|quintal|jardim|varanda|plantas?|peixes?|aracaju|sergipe|nordeste|mora|moram|morar|morando|nasceu|esposa|mulher|sandra|familia|filhos?|cachorro|aquiles|mae|pai|reforma|pintar|pintou|mudou|mudanca|aluguel|parcela|visita|churrasco|almoco|janta|chuva|chovendo|calor|frio|clima|praia|transito|violenta|clinica|consultorio|em casa|pra casa|de casa|da casa)\b/;
// a cidade não é a dele: a de quem fala, a dos outros, as prontas do mapa, um prédio, ou pergunta geral de como se faz
const OUTRA = /\b(minha|nossa|meu|(cidade|vila|base) (inicial|da clareira|do juncal|de aurora|aurora|de vael|do inimigo|inimiga|d[oa] (geada|dario))|casas? (do|de) (comercio|madeira|governador)|(posso(?! (te |ti )?(ajud|lev|dar))|consigo|como (que )?(eu|se|a gente|faz|faco)|pra virar|quanto custa|serve))\b/;
const DELE = /\b(sua|seu|tua|teu|voce|tu|vc|ce|de voces|do keingeam|do nando)\b/;
const FALTA = /\b(precis\w+|falt\w+|necessit\w+|carec\w+)\b/, OFERTA = /\b((quer|aceita) .*(material|ferro|barras?|lenha|madeira|pedra|ouro|couro|ajuda|algo|alguma coisa)|(tenho|trouxe|levo|arrumei|consegui|sobrou) .*(pra|para) (a |tua |sua |essa )*(cidade|vila|base)|(sobrando|ajud\w+|dar|levar) .*(cidade|vila|base)|(cidade|vila|base) (ta )?quer(endo)?)\b/;
const COMO = /\b(como (que )?(ta|esta|tao|anda|vai|ficou|e)|(ta|esta) (indo|crescendo|boa|bonita|grande|evoluindo|pronta|andando)|que (nivel|era)|qual (e )?(o |a )?(nivel|era|sua|tua|nome)|(evoluiu|subiu|cresceu|melhorou)|^(e )?(a |ai )?(tua |sua )?(cidade|vila|base|casa)( ai)?$|me (conta|fala) d|fala d)/;
const NEGA = /^(nao|n|nada|oxe|mano|cara|eita|calma|ei|pera|perai|to falando|tava falando|eu |falei|digo|quis dizer|me referi|referindo)\b|\b(to|tava|estou|estava|eu) falando\b|\bquis dizer\b|\bperguntei\b/;
const DO_JOGO = /\b(do|no|aqui no|pelo|dentro do) (jogo|game|rpg)\b/;
// o que a pessoa pode citar pelo nome -> material
const COISAS = [['barra_ferro', /\b(ferros?|barras?)\b/], ['barra_aco', /\baco\b/], ['lenha', /\b(lenha|madeira)\b/], ['pedra', /\bpedras?\b/], ['couro', /\bcouros?\b/], ['cristal', /\bcrista(l|is)\b/], ['ouro', /\b(ouro|gold|dinheiro|grana)\b/]];
const FAMILIA = /^(casaNova|plantas|cachorro|esposa|familia|filhos|mora|clima)/, MIN = 60e3;

// lê a frase: { tipo: 'falta'|'oferta'|'como'|'onde'|'real', coisa, casa, corrige } ou null (não é da cidade dele)
// ant = { nu, t }: a frase de antes; falando = ainda está no assunto cidade; deCasa = o assunto era a vida real dele
export function lerCidade(texto, { ant = null, falando = false, deCasa = false } = {}) {
  const L = limpa(texto), n = L.nu, curta = n.split(' ').length, lugar = LUGAR.test(n), jogo = DO_JOGO.test(n), coisa = COISAS.find(([, re]) => re.test(n))?.[0] || null;
  const tipo = (x) => (/\b(onde|cade)\b/.test(x) ? 'onde' : OFERTA.test(x) ? 'oferta' : FALTA.test(x) || /\bdo que\b/.test(x) ? 'falta' : 'como');
  // "não, a cidade do jogo", "a do jogo", "tô falando da vila": responde de novo o que foi perguntado antes
  const corrige = curta <= 14 && ((lugar && (jogo || (NEGA.test(n) && (falando || ant))) && !/\bda vida real\b.*\?/.test(n)) || (jogo && ant && (curta <= 4 || /\bvida real\b/.test(n) || (NEGA.test(n) && CASA.test(n)))));
  if (corrige && !(REAL.test(n) && !jogo) && !/\b(minha|nossa)\b/.test(n)) return { tipo: FALTA.test(n) || OFERTA.test(n) || !ant ? tipo(n) : tipo(ant.nu), coisa: coisa || (ant && COISAS.find(([, re]) => re.test(ant.nu))?.[0]) || null, corrige: true };
  if (falando && curta <= 9 && /\b(de verdade|vida real|fora do jogo|aracaju|onde (voce |tu |vc )?mora)\b/.test(n)) return { tipo: 'real', casa: CASA.test(n) };
  if (REAL.test(n) || OUTRA.test(n)) return null;
  const casa = !lugar && CASA.test(n) && !deCasa && (DELE.test(n) || /^(e )?(como (ta|esta|vai|anda) )?a casa\b/.test(n));
  if (lugar || casa) {
    if (/\b(onde|aonde|cade|qual lugar|que lugar)\b/.test(n) && !/\b(voce|tu|vc) (ta|esta)\b/.test(n) && DELE.test(n)) return { tipo: 'onde', casa };
    if (OFERTA.test(n)) return { tipo: 'oferta', coisa, casa };
    if (FALTA.test(n) && (DELE.test(n) || !/\bo que precisa\b/.test(n))) return { tipo: 'falta', coisa, casa };
    if (COMO.test(n)) return { tipo: 'como', coisa: null, casa };
    return null;
  }
  // no assunto cidade: "falta ferro ainda?", "e pedra?", "quanto falta?", "precisa de quê?"
  if (falando && curta <= 7 && (coisa || L.n.includes('?')) && (FALTA.test(n) || /^falta\w*\b/.test(n) || (coisa && /^e /.test(n)))) return { tipo: 'falta', coisa };
  return null;
}
export const PRECISA_DE_ALGO = /\b(precis\w+ de (algo|alguma coisa|material|nada|que|item|itens)|(ta|esta) precisando|(ta )?faltando (algo|alguma coisa|o que)|precisando de)\b/;

const NOME = { barra_ferro: 'ferro', barra_aco: 'aço', cristal: 'cristal' }, num = (x) => Number(x).toLocaleString('pt-BR');
export const quanto = (f) => (f.k === 'ouro' ? `${num(f.n)} de ouro` : /^barra_/.test(f.k) ? `${num(f.n)} ${f.n === 1 ? 'barra' : 'barras'} de ${NOME[f.k]}` : `${num(f.n)} de ${NOME[f.k] || f.nome}`), so = (f) => NOME[f.k] || (f.k === 'ouro' ? 'ouro' : f.nome);
export const e2 = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`), maiu = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// as falas, com a cidade de agora. C = { cla, nv, era, prox, falta: [{ k, nome, n }], predios: [nome], lider, nivel, obras: [nome], base }
export function falasDaCidade(C, { tipo, coisa = null }, amigo) {
  const F = C.falta || [], pr = C.predios || [], sobe = C.prox ? `subir pro nível ${C.prox}` : '', manda = amigo ? [' Se tiver sobrando, eu aceito.', ' Se tu tiver aí, abre a troca.'] : ['', ''];
  if (!C.base) return ['Cidade eu ainda não levantei, tô juntando material pra isso.', 'Ainda nem fundei a minha cidade. Tô juntando as coisas.'];
  if (tipo === 'onde') return C.lugar ? [`Fica perto de ${C.lugar}.`, `Minha cidade é ali perto de ${C.lugar}. Aparece lá!`] : ['Olha no mapa que ela aparece lá.'];
  if (coisa && tipo !== 'como') {
    const f = F.find((x) => x.k === coisa), nome = NOME[coisa] || (coisa === 'ouro' ? 'ouro' : coisa === 'lenha' ? 'madeira' : coisa);
    if (f) return [`Preciso sim! São ${quanto(f)} pra ${sobe}.${manda[0]}`, `${maiu(nome)} tá faltando mesmo, ${quanto(f)}.${manda[1]}`];
    return F.length ? [`${maiu(nome)} já tenho o que precisa. O que falta é ${e2(F.map(quanto))}.`, `De ${nome} a cidade tá tranquila. Falta é ${e2(F.map(so))}.`] : [`${maiu(nome)} já tenho o que precisa, valeu.`, `De ${nome} a cidade tá tranquila.`];
  }
  if (tipo === 'oferta' && F.length) return [`Quero! A cidade tá precisando de ${e2(F.map(quanto))}.${manda[1]}`, `Opa, ajuda demais! Falta ${e2(F.map(quanto))} pra ${sobe}.`];
  const obra = C.obras?.length ? ` Tem ${e2(C.obras.slice(0, 2))} em obra.` : '';
  if (tipo === 'como') {
    const cab = [`A cidade tá no nível ${C.nv}.`, `Tá andando! ${C.cla} no nível ${C.nv}.`], fim = F.length ? [` Pra subir falta ${e2(F.map(quanto))}.`, ` Falta ${e2(F.map(so))} pra ${sobe}.`] : pr.length ? [` Falta construir ${e2(pr.slice(0, 2))}.`, ` Falta ${e2(pr.slice(0, 2))} pra ${sobe}.`] : C.prox ? [' Já tenho tudo, é só subir.', ' Material tem, logo ela sobe.'] : [' É o máximo já!', ' Não tem mais pra onde subir.'];
    return cab.map((c, i) => c + fim[i] + (i ? '' : obra));
  }
  const casas = pr.length ? ` Fora isso, falta construir ${e2(pr.slice(0, 2))}.` : ''; // o que falta além do material: não diz que sobe só com ele
  if (F.length) return [`Precisa de ${e2(F.map(quanto))} pra ${sobe}.${manda[0]}`, `O que falta na cidade é ${e2(F.map(quanto))}.${casas}`, `Tá faltando ${e2(F.map(quanto))}, viu. ${pr.length ? 'O resto eu tô correndo atrás.' : 'Com isso ela sobe.'}${manda[1]}`];
  if (pr.length) return [`Material tá tranquilo. Falta construir ${e2(pr.slice(0, 3))} pra ${sobe}.`, `Falta ${e2(pr.slice(0, 3))} na cidade, já tô vendo isso.`];
  if (C.lider > C.nivel) return [`A cidade tem tudo. Falta eu chegar no nível ${C.lider} pra ela subir.`, `De material nada. Preciso é upar até o ${C.lider}.`];
  return C.prox ? ['A cidade não tá precisando de nada agora, já tenho tudo pra subir.', 'Agora não, a cidade tá com tudo.'] : ['De nada, a cidade já tá no máximo!', 'Nada, já tá no nível mais alto.'];
}
const numeros = (s) => String(s).replace(/(\d)\.(\d{3})/g, '$1$2').match(/\d+/g) || [];
export const iaInventouNumero = (v, fala) => { const certos = new Set(numeros(fala)); return numeros(v).some((x) => !certos.has(x)); };
// a IA voltou para a vida real, ou pôs um número que a cabeça não disse: vale a fala das regras (keingeam-jogo.js)
export function iaFugiuDaCidade(v, fala) {
  return REAL.test(limpa(v).n) || iaInventouNumero(v, fala);
}

// mistura no Keingeam (shared/keingeam.js), logo depois das brigas e antes das lembranças e dos assuntos da vida real
export const DaCidade = {
  daCidade(P, texto, it, t) {
    const antes = P.fraseAnt && t - P.fraseAnt.t < 6 * MIN ? P.fraseAnt : null, C = this.corpo?.cidade; P.fraseAnt = { nu: limpa(texto).nu, t };
    if (['xingamento', 'zoeira', 'desculpa', 'passe'].includes(it)) return null;
    const ctx = { ant: antes, falando: !!P.cidadeT && t - P.cidadeT < 6 * MIN, deCasa: t - (P.ultimaItT || 0) < 6 * MIN && FAMILIA.test(P.ultimaIt || '') };
    let r = lerCidade(texto, ctx) || lerCidade(conserta(limpa(texto).n) + (/\?/.test(texto) ? '?' : ''), ctx);
    if (r?.tipo === 'real') { P.cidadeT = 0; it = r.casa ? 'casaNova' : 'mora'; P.ultimaIt = it; P.ultimaItT = t; return this.falar(it, P, t); }
    if (!r && it === 'precisaQ' && !this.s.faltas && C?.falta?.length && PRECISA_DE_ALGO.test(limpa(texto).nu) && !REAL.test(limpa(texto).nu)) r = { tipo: 'falta' }; // "tá precisando de alguma coisa?": do jogo (com a lista de faltas, quem responde é keingeam-recente.js)
    if (!r || (r.casa && !C)) return null; // sem clã não tem casa no jogo: é a de verdade
    P.conhece = true; P.passado = null; P.ultimaIt = 'cidade'; P.ultimaItT = P.cidadeT = t;
    if (!C) return this.falar(this.s.cla ? 'claQ' : 'semCla', P, t);
    const amigo = P.irmao || P.amigo, ini = r.corrige ? ['Ah, a do jogo! ', 'Ah tá, no jogo kk '] : r.casa ? ['A do jogo? '] : [''];
    if (r.tipo === 'falta' && C.falta?.length && this.s.faltas) this.pediuFaltas(P, C.falta, t); // "o que tu tava precisando mesmo?"
    const falas = falasDaCidade(C, r, amigo).flatMap((x, i) => { const a = ini[i % ini.length]; return [{ id: `cidade.${r.tipo}.${i}`, h: '*', r: '*', t: a + x }]; });
    this.deFora = falas; const chave = 'cidade', f = this.falar(chave, P, t); this.deFora = null; return f;
  },
};
