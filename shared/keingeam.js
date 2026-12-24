// KEINGEAM, o amigo bot de verdade (André 2026-12-23). Cérebro PRÓPRIO, fora do cérebro único dos bots: exceção dada pelo
// André só para ele ("esse vai ser meu... totalmente diferenciado"). Sem IA: jeito, humor, memória, dia próprio e decisões
// em código; as falas vêm de shared/keingeam-falas.js; os números de KEINGEAM (shared/dados.js).
// Este arquivo é só a cabeça: não anda, não luta e não conhece o servidor. Quem o põe no mundo conta o que aconteceu
// (evento, ouvir, pedidoAmizade) e faz o que ele decidir (a resposta traz a fala, o atraso de digitar e a ação).
// Tudo sorteado sai de um gerador com semente guardado no estado: o mesmo começo dá o mesmo dia (simulado e testes).
// Uso: const k = new Keingeam(); k.acordar(t); k.ouvir('conta', 'Ana', 'oi', t) -> { fala, atraso } | null
import { HISTORIA_KEINGEAM } from './keingeam-historia.js';
import { KEINGEAM, LORE } from './dados.js';
import { FALAS, ATIVIDADES } from './keingeam-falas.js';

const K = KEINGEAM;
const H = 3600e3, DIA = 24 * H;
export const diaBR = (t) => new Date(t - 3 * H).toISOString().slice(0, 10);
const horaBR = (t) => ((t - 3 * H) % DIA + DIA) % DIA / H; // 0..24
const meiaNoiteBR = (t) => t - horaBR(t) * H;
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const sem = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

// gerador com semente (mulberry32): o estado é um número só, cabe no save
function proximo(st) { st.r = (st.r + 0x6D2B79F5) | 0; let x = Math.imul(st.r ^ (st.r >>> 15), 1 | st.r); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }

// o que o jogador quis dizer, na ordem: a primeira que bate ganha
const INTENCOES = [
  ['xingamento', /\b(idiota|burro|lixo|noob|merda|otario|imbecil|inutil|fdp|vsf|vtnc|cala a boca|babaca|corno|retardado|bosta)\b/],
  ['desculpa', /\b(desculpa|desculpe|foi mal|perdao|perdoa|sorry|mals)\b/],
  ['ajuda', /\b(me ajuda|ajuda aqui|socorro|help|to morrendo|me salva|cola aqui|vem me ajudar)\b/],
  // "tem passe?" (André 24/12: perguntou se ele tinha passe da dungeon e ouviu "haha, faz sentido"): responde pelo que ele
  // tem de verdade na mochila (ctx.passes, contado pelo corpo em keingeam-jogo.js)
  ['passe', /\b(passe|passes|pass|ticket|tiquete)\b/],
  // "lembra do X?" / "lembra que eu falei de X?": responde pela memória da semana e pelo background (K.memoria)
  ['lembraQ', /\b(lembra|lembras|lembrou|lembrando|recorda|esqueceu)\b/],
  ['conviteTime', /\b(entra|vem|bora|vamo|vamos)\b.*\b(time|grupo|party|pt)\b|\btime\s*\?/],
  ['conviteCaca', /\b(bora|vamo|vamos|partiu|quer)\b.*\b(caca|cacar|upar|up|farm|farmar|grind|matar|dungeon|boss|raid|pvp|duelo)\b|\b(caca|upar|farmar|dungeon)\s*\?/],
  // vida real (HISTORIA_KEINGEAM em keingeam-historia.js): ele é gente que joga, então responde idade, nome, trabalho e cidade dele
  ['idade', /\b(quantos anos|qual (a )?(sua|tua) idade|(vc|voce|tu) tem quantos|idade (sua|tua|de (vc|voce)))\b/],
  ['nomeReal', /\b(nome (de )?verdade|nome real|chama como (de verdade|na vida real)|seu nome (de verdade|real))\b/],
  ['trabalho', /\b(trabalha (com|de|em) (que|oq|o que)|(vc|voce|tu) trabalha|qual (sua|tua) profissao|faz o que da vida|(vc|voce) e o que da vida|trabalha\s*\?)\b/],
  ['esposa', /\b(casado|casada|esposa|mulher (sua|tua|de (vc|voce))|sua mulher|tua mulher|namorada|sandra|solteiro)\b/],
  ['cachorro', /\b(cachorro|cachorrinho|cao|dog|pet|bicho de estimacao|aquiles|animal de estimacao)\b/],
  ['plantas', /\b(planta|plantas|jardim|horta|vaso|samambaia|orquidea|suculenta|cacto)\b/],
  // a casa nova e o lago que ele planeja (André 24/12 14:41 BRT; perguntou "e a casa?" e ouviu "nunca pensei nisso")
  ['casaNova', /\b(casa|casa nova|obra|reforma|mudanca|lago|lagoa|laguinho|tanque de peixe)\b/],
  ['mora', /\b(mora onde|onde (vc|voce|tu) mora|de onde (vc|voce|tu) e|qual (sua|tua) cidade|(vc|voce|tu) e de onde|mora em que)\b/],
  ['quem', /\b(quem e (vc|voce)|seu nome|teu nome|como (vc|voce|tu) se chama|como te chamo|me fala de (vc|voce)|quem (vc|voce) e)\b/],
  // "você gosta de banana?", "curte pizza?", "do u like banana" (André 24/12: respondeu "Verdade kk" para isso): opinião
  // sobre a coisa (gostaDe pega a coisa e ele diz se gosta, pela HISTORIA ou pelo jeito dele)
  ['gostaDe', /\b(vc|voce|ce|tu|u|you|ya)\s+(gosta|curte|ama|odeia|like|likes|love|hate)\b|\b(o que|oq|que|q)\s+(vc|voce|ce|tu)\s+acha\s+(de|do|da|dos|das)\b|^(gosta|curte|like|likes|love)\s+(de|do|da|dos|das)?\s*\w+/],
  ['gosta', /\b(do que (vc|voce) gosta|gosta de que|arma favorita|curte o que|o que (vc|voce) curte)\b/],
  ['humorQ', /\b(ta bravo|ta chateado|ta triste|ta feliz|ta de mal|qual foi|ta puto|ta irritado|ta bolado|ta com raiva)\b/],
  ['oqueFaz', /\b(fazendo o que|o que (vc|voce) ta fazendo|q (vc|voce) ta fazendo|ta onde|onde (vc|voce) ta|ta fazendo o que|fazendo oq)\b/],
  ['comoVai', /\b(tudo bem|td bem|tudo certo|como (vc|voce) ta|como vai|beleza\s*\?|blz\s*\?|suave\s*\?|de boa\s*\?|como ta)\b/],
  ['nivel', /\b(nivel|level|lvl|nv)\b/],
  ['elogio', /\b(mandou bem|mandou muito|gg|mito)\b|\b(vc|voce|tu)\b.*\b(bom|brabo|monstro|foda|craque|fera|top)\b|^(brabo|monstro|top|foda|craque|fera|boa)\b/],
  ['obrigado', /\b(obrigad\w*|valeu|vlw|tmj|agradeco)\b/],
  // "fui" e "falou" só são tchau sozinhos ("fui nessa"): "fui pescar com meu sogro" é assunto (memória da semana, 24/12)
  ['tchau', /\b(tchau|flw|ate mais|ate amanha|vou dormir|vou sair|vou off|xau|inte)\b|^(fui|falou)( nessa| ai| la| galera| mano| pessoal)?[ !.]*$/],
  ['oi', /\b(oi|ola|eae|eai|e ai|salve|fala|opa|bom dia|boa tarde|boa noite|iae)\b/],
  ['risada', /(kk|haha|rsrs|hehe|kkk|ksks)/],
  ['sim', /^(sim|s|claro|bora|pode|ok|beleza|blz|fechou|isso|show|demorou|vamo|vamos)\b/],
  ['nao', /^(nao|n|agora nao|depois|deixa|nem|negativo)\b/],
];
// zoeira entre amigos (André 24/12: "e aí, viado, beleza?", "ô monstro, qual é a boa?" é sem maldade): palavrão só conta
// quando é dirigido a ele (nome, "seu/você é", ou chamando no começo/fim da frase); "aquele jogador é viado" ou "aquele
// monstro é forte" fala de outra coisa e não ofende. Dirigido + tom amigo + já são amigos = brincadeira, e ele zoa de volta.
const PALAVRAO = /\b(idiota|burro|lixo|noob|merda|otario|imbecil|inutil|fdp|vsf|vtnc|babaca|corno|retardado|bosta|viado|viadao|vagabundo|safado|arrombado|desgracado|cuzao|puto|filho da puta|filha da puta)\b/;
const APELIDO = /\b(fernando|nando|keingeam|kein|monstro|animal|mito|brabo|fera|maluco|doido|parca|parceiro|mano|irmao|veio|vei|cara)\b/;
const AMISTOSO = /(kk|haha|rsrs|hehe|\b(eae|eai|e ai|fala|salve|oi|ola|opa|iae|beleza|blz|suave|tranquilo|de boa|qual e a boa|como (e que )?(ta|tao|estao|vai|anda)|bora|tmj|saudade)\b)/;
const OUTRO_ALVO = /\b(aquel\w*|ess[ea]s?|est[ea]s?|ele|ela|eles|elas|dele|dela)\b|\b(o|a|os|as|um|uma) \w+ (e|eh|ta|sao|foi|era)\b/;
const PARA_ELE = /\b(seu|sua|tu e|tu eh|voce e|vc e|ce e|keingeam|kein|fernando|nando)\b/;
// devolve { alvo: palavrão dirigido a ele?, resto: o texto sem os palavrões/apelidos de chamar }
export function lerXingo(texto) {
  const t = sem(texto), P1 = PALAVRAO.source.slice(3, -3), A1 = APELIDO.source.slice(3, -3);
  const voc = new RegExp(`^(o|oh|ow|e ai|eae|eai|fala|salve|opa|oi|iae)?[\\s,]*(${P1}|${A1})\\b|,\\s*(${P1}|${A1})\\s*[!?.,]*$|,\\s*(${P1}|${A1})\\s*,`);
  const tem = PALAVRAO.test(t), chama = voc.test(t);
  // no privado ele assume que é com ele; só não é quando a frase fala de outra pessoa ("aquele jogador é viado")
  const alvo = tem && (PARA_ELE.test(t) || chama && PALAVRAO.test(t.match(voc)[0]) || !OUTRO_ALVO.test(t));
  const resto = t.replace(new RegExp(PALAVRAO.source, 'g'), ' ').replace(chama ? new RegExp(APELIDO.source, 'g') : /$^/, ' ').replace(/[\s,]+/g, ' ').trim();
  return { tem, alvo, chama, amistoso: AMISTOSO.test(t), resto };
}
export function intencao(texto) { const t = sem(texto); for (const [nome, re] of INTENCOES) if (re.test(t)) return nome; return ingles(t) ? 'ingles' : pergunta(t) || curtoSemSentido(t) ? 'naoSei' : 'outro'; }
// "fa ak" (André 24/12, digitou errado) levou "Falou tudo.": texto curto que não bate em nada é erro de digitação, não opinião
function curtoSemSentido(t) { return t.replace(/[^a-z]/g, '').length <= 5 && !/(kk|haha|rs)/.test(t); }
// pergunta que ele não sabe responder: não concorda ("Verdade kk"), responde como quem não sabe ou pede pra explicar
const PERGUNTA = /\?|^(o que|oq|q |que |qual|quais|quando|onde|aonde|por que|porque|pq|como|quem|quanto|quantos|quantas|sera|vc |voce |tu |ce |sabe|conhece|ja |tem |pode)/;
export function pergunta(t) { return PERGUNTA.test(sem(t)); }
// inglês: ele é brasileiro, de Aracaju; entende o básico e zoa de volta em português
const INGLES = /\b(do|does|you|u|what|why|how|where|who|are|is|the|like|love|hello|hi|hey|please|thanks|thank|yes|my|your|ur|wanna|lets|play|good|bad|friend)\b/g;
export function ingles(t) { const m = sem(t).match(INGLES) || []; return m.length >= 2 && !/\b(voce|vc|que|nao|sim|tu|eu|ta|de|pra|com)\b/.test(sem(t)); }
// a coisa de "você gosta de X" / "do u like X"
const COISA = /\b(?:gosta|curte|ama|odeia|like|likes|love|hate|acha)\s+(?:de |do |da |dos |das |of |the |a |an )?([\w\s]{2,30}?)\s*[?!.]*$/;
export function coisaDe(texto) { const m = sem(texto).match(COISA); return m ? m[1].trim() : null; }
// assuntos de uma frase, para a memória da semana: palavras de 4 letras ou mais que não são de ligação, de chat ou de jogo
// comum (essas aparecem em toda conversa e não dizem nada). Vão no máximo 3 por frase.
const COMUNS = new Set(('porque porem quando quanto quantos agora antes depois entao tambem ainda sempre nunca muito muita muitos muitas '
  + 'mesmo mesma aquele aquela aquilo esses essas estes estas desse dessa deste desta nesse nessa neste nesta naquele naquela '
  + 'voces vamos estou estava estamos estao tenho tinha temos fazer fazendo feito fiz falar falando falei falou falou disse '
  + 'sabe sabia saber acho achei pensa pensei queria quero quer gosta gosto gostei poder posso pode podia vai vou fala '
  + 'coisa coisas negocio parada lance tipo assim certo beleza blz valeu obrigado obrigada tranquilo verdade mesmo pouco '
  + 'hoje ontem amanha semana tarde noite manha horas minutos agorinha depois cedo bastante demais nenhum nenhuma outro outra '
  + 'outros outras todos todas tudo nada alguem ninguem algum alguma qualquer porra caralho kkkkk hahaha haha rsrs '
  + 'lembra lembras lembrou lembrando recorda esqueceu falamos conversa conversamos aquilo sobre dessas desses '
  + 'keingeam fernando nando perobo irmao mano parceiro amigo amiga cara brother jogar jogando jogo jogos online upar '
  + 'nivel level cacar cacando dungeon passe time grupo ajuda bora vamo entra entrar sair saindo logar logado '
  + 'isso esse essa este esta para pela pelo pros mais menos como onde aqui tudo nada cara acho sabe quer sera seja fica '
  + 'tava teve tive minha minhas meus suas seus dele dela eles elas nois nossa nosso numa pois pode deve veio olha olhe pera '
  + 'velho legal show massa otimo otima ruim hora vezes anos qual quem cade hein kkkk tamo voce dias porq oque entao').split(' '));
// o mesmo assunto em formas diferentes (pescar, pescaria, pescando; surf, surfar) conta como um só: as 4 primeiras letras
export const raiz = (w) => w.slice(0, 4);
export function assuntosDe(texto) {
  const v = [];
  for (const w of sem(texto).replace(/[^a-z ]/g, ' ').split(' ')) if (w.length >= 4 && !COMUNS.has(w) && !/(.)\1\1/.test(w) && !v.includes(w)) v.push(w);
  return v.slice(0, 3);
}

// faixas que escolhem a fala: humor (r ruim, n normal, b bom) e relação (e estranho, c conhecido, a amigo, p próximo)
const faixaHumor = (h) => (h < -0.25 ? 'r' : h > 0.3 ? 'b' : 'n');
const faixaRelacao = (P) => (!P || !P.conhece ? 'e' : P.apreco >= 55 ? 'p' : P.apreco >= 20 && P.amigo ? 'a' : 'c');

export class Keingeam {
  constructor(estado = null, semente = 7) {
    this.s = estado || {
      r: semente | 0, nivel: K.nivel, xp: 0, humor: 0, dia: null, pessoas: {}, usadas: [], online: false, sessao: null,
      log: [], atividade: 'descansar', lugar: 'Clareira', pendente: null,
    };
  }
  toJSON() { return this.s; }
  sorte() { return proximo(this.s); }
  entre(a, b) { return a + (b - a) * this.sorte(); }
  pega(lista) { return lista[Math.floor(this.sorte() * lista.length)]; }
  anotar(t, o, texto, extra = {}) { this.s.log.push({ t, o, texto, ...extra }); if (this.s.log.length > 400) this.s.log.splice(0, this.s.log.length - 400); }
  // conversa inteira à parte (André 24/12: "mapeamento das nossas conversas"): o que ouviu (com a regra que bateu) e o que
  // respondeu, para o Claude ler e melhorar as falas; não some no meio dos outros eventos do diário
  anotarConversa(t, e) { const c = (this.s.chat ||= []); c.push({ t, ...e }); if (c.length > K.conversa.registro) c.splice(0, c.length - K.conversa.registro); }
  pessoa(conta, nome) {
    let P = this.s.pessoas[conta];
    if (!P) P = this.s.pessoas[conta] = { conta, nome: nome || conta, apreco: 0, magoa: 0, conhece: false, amigo: false, desde: 0, ultima: 0, ganho: { dia: '', soma: 0 }, mem: [], pedidoT: 0, recusas: 0, bloqueado: 0 };
    if (nome) P.nome = nome;
    // irmão na vida real (André 24/12: "a amizade vai ser máxima fixa... mesmo que eu xingue ele, mate... sempre vai ser meu
    // melhor amigo"): apreço no máximo SEMPRE, sem mágoa, sem bloqueio; nada do que o irmão faz baixa isso
    if (P.irmao || this.ehIrmao(P)) this.irmaoFixo(P);
    return P;
  }
  irmaoFixo(P) { P.irmao = 1; P.apreco = K.apreco.teto; P.magoa = 0; P.bloqueado = 0; P.conhece = true; }
  ehIrmao(P) { const n = String(P?.nome || '').trim().toLowerCase(); return !!n && (HISTORIA_KEINGEAM.irmao?.herois || []).includes(n); }

  // ---------------- o dia dele ----------------
  // vira o dia: humor novo (parte sorte, parte o que aconteceu ontem), roupa do humor, sessões de jogo do dia, mágoa e apreço esfriam
  acordar(t) {
    const hoje = diaBR(t);
    if (this.s.dia?.data === hoje) return this.s.dia;
    const ontem = this.s.dia, saldo = ontem ? lim(ontem.saldo || 0, -1, 1) : 0;
    const base = lim((this.sorte() + this.sorte() + this.sorte() - 1.5) * K.humor.sorteio * 1.4 + saldo * K.humor.ontem + 0.1, -0.9, 0.9);
    const zero = meiaNoiteBR(t), sessoes = [];
    let h = this.entre(...K.dia.acorda);
    const n = Math.round(this.entre(K.dia.sessoes[0], K.dia.sessoes[1] + 0.49)) + (base < -0.4 ? -1 : 0);
    for (let i = 0; i < Math.max(1, n) && h < K.dia.ultimaAte; i++) {
      const dur = this.entre(...K.dia.sessao) / 60 * (base > 0.3 ? 1.15 : 1), fim = Math.min(h + dur, K.dia.ultimaAte);
      sessoes.push({ de: zero + h * H, ate: zero + fim * H, o: this.escolherAtividade(base) });
      h = fim + this.entre(0.7, 4.5);
    }
    // de noite é quando todo mundo joga: quase todo dia ele tem uma sessão entre 19h e 23h (é quando os amigos aparecem)
    const noite = (x) => horaBR(x.ate) > 19.5 || horaBR(x.ate) < 3;
    if (!sessoes.some(noite) && this.sorte() < 0.75) {
      const de = this.entre(19, 21), ate = Math.min(de + this.entre(...K.dia.sessao) / 60, K.dia.ultimaAte);
      for (let i = sessoes.length - 1; i >= 0; i--) if ((sessoes[i].ate - zero) / H > de - 0.5) sessoes.splice(i, 1);
      sessoes.push({ de: zero + de * H, ate: zero + ate * H, o: this.escolherAtividade(base) });
    }
    // tem clã: todo dia passa na cidade pelo menos uma vez (simulado 24/12: 2 dias seguidos só caçando e a cidade parada)
    if (this.s.cla && sessoes.length && !sessoes.some((x) => K.jogo.cidade.sessoes.includes(x.o))) sessoes[Math.floor(this.sorte() * sessoes.length)].o = 'cidade';
    for (const P of Object.values(this.s.pessoas)) {
      P.magoa = Math.max(0, P.magoa * (1 - K.apreco.magoaDia)); P.recusas = Math.floor((P.recusas || 0) / 2);
      const dias = P.ultima ? (t - P.ultima) / DIA : 0;
      if (P.amigo && dias > K.apreco.esfriaDepois && P.apreco > 0) P.apreco = Math.max(0, P.apreco - K.apreco.esfria * Math.min(5, dias - K.apreco.esfriaDepois));
      if (P.irmao) this.irmaoFixo(P);
    }
    this.s.dia = { data: hoje, base, saldo: 0, sessoes, roupa: this.escolherRoupa(base), contou: {} };
    this.s.humor = base;
    this.anotar(t, 'dia', `acordou ${faixaHumor(base) === 'b' ? 'de bom humor' : faixaHumor(base) === 'r' ? 'de mau humor' : 'normal'} (${base.toFixed(2)}), roupa ${LORE.pecas[this.s.dia.roupa]?.[0] || this.s.dia.roupa}, ${sessoes.length} sessões: ${sessoes.map((x) => `${horaBR(x.de).toFixed(1)}h-${horaBR(x.ate).toFixed(1)}h ${x.o}`).join(', ')}`);
    return this.s.dia;
  }
  // sessão extra pedida pelo André (KEINGEAM.dia.extras, datas ISO): entra mesmo fora da agenda sorteada
  sessaoExtra(t) {
    for (const x of K.dia.extras || []) {
      const de = Date.parse(x.de), ate = Date.parse(x.ate);
      if (t >= de && t < ate) return { de, ate, o: x.o || 'cacar' };
    }
    return null;
  }

  escolherAtividade(humor) {
    const J = K.jeito, p = { cacar: 0.42 + J.competitivo * 0.1 + (humor < -0.25 ? 0.15 : 0), coletar: 0.12, pescar: 0.08 + (humor < 0 ? 0.06 : 0), duelo: 0.08 * J.competitivo * (humor >= 0 ? 1.3 : 0.6), explorar: 0.1, cidade: this.s.cla ? K.jogo.cidade.vontade : 0.1 }; // com clã, a cidade puxa mais (simulado 24/12: 3 dias sem cuidar dela)
    let r = this.sorte() * Object.values(p).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(p)) { r -= v; if (r <= 0) return k; }
    return 'cacar';
  }
  // roupa (Lore) do dia pelo humor: ele mesmo escolhe (André 2026-12-23: "os lores, ele pode alterar... dependendo do dia")
  escolherRoupa(humor) {
    const dele = Object.entries(LORE.pecas).filter(([, v]) => v[1] === 'peito' && v[2].includes('cabelo_m')).map(([k]) => k);
    const alegre = ['havaiana', 'camiseta_sol', 'jaqueta_vermelha', 'moletom_azul', 'moletom2', 'chines'].filter((k) => dele.includes(k));
    const fechado = ['jaqueta', 'tatico', 'casaco_longo', 'vampiro', 'sobretudo', 'cacador'].filter((k) => dele.includes(k));
    const lista = humor > 0.3 && alegre.length ? alegre : humor < -0.25 && fechado.length ? fechado : dele;
    const ontem = this.s.dia?.roupa;
    const opcoes = lista.length > 1 ? lista.filter((k) => k !== ontem) : lista;
    return this.pega(opcoes.length ? opcoes : ['patrulheiro']);
  }

  // passo do relógio: entra e sai do jogo como gente, o humor volta devagar ao do dia, e às vezes ele puxa assunto
  // devolve a lista do que fazer: [{ tipo: 'entrou'|'saiu'|'fala', conta?, fala?, atraso? }]
  passo(t, contas = []) {
    const D = this.acordar(t), saida = [], dt = this.s.tPasso ? Math.min(t - this.s.tPasso, H) : 0;
    this.s.tPasso = t;
    this.s.humor += (D.base - this.s.humor) * Math.min(1, K.humor.volta * dt / H);
    const agora = D.sessoes.find((x) => t >= x.de && t < x.ate) || this.sessaoExtra(t);
    if (agora && !this.s.online) {
      this.s.online = true; this.s.atividade = agora.o; this.s.sessao = agora.de;
      this.anotar(t, 'entrou', `entrou no jogo (${ATIVIDADES[agora.o]})`);
      saida.push({ tipo: 'entrou', atividade: agora.o });
      for (const P of Object.values(this.s.pessoas)) if (P.pendente) { P.pendente = 0; saida.push({ tipo: 'pedido', conta: P.conta, ...this.pedidoAmizade(P.conta, P.nome, t) }); } // pedido que chegou com ele fora
    } else if (!agora && this.s.online) {
      this.s.online = false; this.anotar(t, 'saiu', 'saiu do jogo');
      saida.push({ tipo: 'saiu' });
    }
    if (this.s.junto && (t > this.s.junto.ate || !agora)) this.s.junto = null;
    if (agora) { this.s.atividade = this.s.junto ? this.s.junto.o : agora.o; this.subirDeNivel(t, dt, saida); }
    if (this.s.online) for (const c of contas) { const f = this.puxarAssunto(c, t); if (f) saida.push(f); }
    return saida;
  }
  subirDeNivel(t, dt, saida) {
    if (this.s.mundo) return; // no mundo o nível é o do jogo de verdade (shared/keingeam-jogo.js chama subiuNivel)
    if (this.s.atividade !== 'cacar' && this.s.atividade !== 'duelo') return;
    this.s.xp += dt / H * (1 + this.sorte() * 0.5);
    const precisa = 1 + this.s.nivel * 0.3; // horas de caça por nível (devagar, como gente)
    if (this.s.xp >= precisa) { this.s.xp -= precisa; this.s.nivel++; this.s.dia.saldo += 0.15; this.s.humor = lim(this.s.humor + 0.2, -1, 1); this.anotar(t, 'nivel', `subiu para o Nv ${this.s.nivel}`); this.s.dia.contou.nivel = false; saida.push({ tipo: 'nivel', nivel: this.s.nivel }); }
  }

  // fundou o clã jogando de verdade (parte 4): fica contente e conta para os amigos, como conta um nível
  fundouCla(nome, t) {
    this.acordar(t);
    this.s.cla = nome; this.s.dia.saldo += 0.3; this.s.humor = lim(this.s.humor + 0.3, -1, 1); this.s.dia.contou.cla = false;
    this.anotar(t, 'cla', `fundou o clã ${nome}`);
  }
  // subiu de nível jogando de verdade: fica contente e vai contar para os amigos
  subiuNivel(n, t) {
    this.acordar(t);
    this.s.nivel = n; this.s.dia.saldo += 0.15; this.s.humor = lim(this.s.humor + 0.2, -1, 1); this.s.dia.contou.nivel = false;
    this.anotar(t, 'nivel', `subiu para o Nv ${n}`);
  }

  // ---------------- apreço (escondido) ----------------
  // o que aconteceu com ele e alguém: mexe no apreço, no humor e na mágoa, e fica na memória (as fortes ele lembra em conversa)
  evento(conta, nome, tipo, t, dados = {}) {
    const E = K.eventos[tipo]; if (!E) return null;
    this.acordar(t);
    const P = this.pessoa(conta, nome), A = K.apreco;
    P.conhece = true; P.ultima = t;
    let a = E.a || 0;
    if (a > 0) {
      if (P.ganho.dia !== diaBR(t)) P.ganho = { dia: diaBR(t), soma: 0 };
      a *= (1 - Math.max(0, P.apreco) / A.teto) * (P.magoa > 0.2 ? 0.5 : 1);
      a = Math.max(0, Math.min(a, A.ganhoDia - P.ganho.soma)); P.ganho.soma += a;
    } else {
      a *= A.malPesa * (tipo === 'xingou' ? 1 + K.jeito.orgulhoso * 0.5 : 1);
    }
    P.apreco = lim(P.apreco + a, -100, 100);
    P.magoa = lim(P.magoa + (E.m || 0) - (E.perdoa ? E.perdoa * (1 - K.jeito.orgulhoso * 0.4) : 0), 0, 1);
    if (P.irmao) this.irmaoFixo(P);
    this.s.humor = lim(this.s.humor + (E.h || 0), -1, 1);
    this.s.dia.saldo += (E.h || 0);
    if (Math.abs(E.a || 0) >= 3 || E.m >= 0.2) { P.mem.push({ t, tipo, lugar: dados.lugar || this.s.lugar }); if (P.mem.length > 12) P.mem.shift(); }
    this.anotar(t, 'evento', `${P.nome}: ${tipo}`, { conta, apreco: +P.apreco.toFixed(1), magoa: +P.magoa.toFixed(2) });
    const desfez = this.avaliarAmizade(conta, t);
    const fala = desfez || (this.s.online && FALAS['ev_' + tipo] ? this.falar('ev_' + tipo, P, t) : null);
    return fala;
  }
  // desfaz a amizade quando o apreço cai demais ou a mágoa estoura (André: "se eu fizer merda, ele pode me excluir")
  avaliarAmizade(conta, t) {
    const P = this.s.pessoas[conta], A = K.amizade;
    if (!P?.amigo || P.irmao) return null; // o irmão ele nunca tira dos amigos
    if (P.apreco > A.desfaz && P.magoa < A.desfazMagoa) return null;
    P.amigo = false; P.bloqueado = t + A.bloqueioDias * DIA; this.s.dia.saldo -= 0.3;
    this.anotar(t, 'desfez', `tirou ${P.nome} dos amigos`, { conta, apreco: +P.apreco.toFixed(1) });
    return { ...this.falar('desfazer', P, t), acao: { tipo: 'desfazer', conta } };
  }
  // pedido de amizade: ele decide como gente (conhece? gosta? está de bom humor? já recusou agora há pouco?)
  pedidoAmizade(conta, nome, t) {
    this.acordar(t);
    const P = this.pessoa(conta, nome), A = K.amizade;
    if (P.amigo) return { aceita: true, ...this.falar('pedidoJaAmigo', P, t) };
    if (!this.s.online) { P.pendente = t; return { aceita: null, fala: null, atraso: 0 }; } // vê quando entrar (passo -> responderPendentes)
    const motivo = P.bloqueado > t ? 'pedidoMagoa' : !P.conhece ? 'pedidoEstranho' : P.pedidoT && t - P.pedidoT < A.entrePedidos * 1000 ? 'pedidoInsiste' : null;
    P.pedidoT = t;
    const nota = P.apreco + this.s.humor * A.humorPesa - P.magoa * 30 - P.recusas * A.recusaPesa;
    if (motivo || nota < A.aceita) {
      P.recusas++; P.conhece = true;
      const r = motivo || (P.magoa > 0.15 ? 'pedidoMagoa' : P.apreco < 0 ? 'pedidoNaoGosta' : this.s.humor < -0.25 ? 'pedidoHumor' : 'pedidoCedo');
      this.anotar(t, 'pedido', `recusou o pedido de ${P.nome} (${r})`, { conta, apreco: +P.apreco.toFixed(1) });
      return { aceita: false, ...this.falar(r, P, t) };
    }
    P.amigo = true; P.desde = t; P.recusas = 0; this.s.humor = lim(this.s.humor + 0.1, -1, 1);
    this.anotar(t, 'pedido', `aceitou o pedido de ${P.nome}`, { conta, apreco: +P.apreco.toFixed(1) });
    return { aceita: true, ...this.falar('pedidoAceito', P, t) };
  }
  // resposta ao pedido que ELE mandou
  respostaMeuPedido(conta, aceitou, t) {
    const P = this.s.pessoas[conta]; if (!P) return null;
    if (aceitou) { P.amigo = true; P.desde = t; this.s.humor = lim(this.s.humor + 0.1, -1, 1); this.anotar(t, 'pedido', `${P.nome} aceitou o pedido dele`, { conta }); return this.s.online ? this.falar('meuPedidoAceito', P, t) : null; }
    this.evento(conta, P.nome, 'recusouSempre', t); this.anotar(t, 'pedido', `${P.nome} recusou o pedido dele`, { conta });
    return this.s.online ? this.falar('meuPedidoRecusado', P, t) : null;
  }
  // o jogador tirou ele da lista
  removido(conta, nome, t) { const P = this.pessoa(conta, nome); const era = P.amigo; P.amigo = false; if (era) this.evento(conta, nome, 'removeu', t); return null; }
  // para o André perguntar ao Claude: nunca vai para o jogo
  apreco(conta) {
    const P = this.s.pessoas[conta]; if (!P) return { numero: 0, texto: 'nem te conhece ainda' };
    const a = P.apreco, txt = a <= -40 ? 'não vai com a sua cara' : a <= -10 ? 'está desconfiado de você' : a < 12 ? 'te vê como mais um por aí' : a < 30 ? 'gosta de você, colega de caça' : a < 55 ? 'é seu amigo' : a < 80 ? 'é amigo de verdade, confia em você' : 'é seu irmão de armas';
    return { numero: +a.toFixed(1), magoa: +P.magoa.toFixed(2), amigo: P.amigo, texto: txt + (P.magoa > 0.3 ? ', mas ainda está magoado' : '') };
  }

  // ---------------- conversa ----------------
  // a fala que ele manda para alguém: devolve { fala, atraso, acao? } ou null (offline, ou não quis responder)
  ouvir(conta, nome, texto, t, ctx = {}) {
    this.acordar(t);
    if (!this.s.online) { this.anotarConversa(t, { de: nome || conta, ouviu: String(texto).slice(0, 200), it: intencao(texto), off: 1 }); return null; } // fora do jogo: não responde, mas fica no registro
    const P = this.pessoa(conta, nome);
    let it = intencao(texto);
    { const X = lerXingo(texto);
      if (X.tem && !X.alvo) it = intencao(X.resto); // palavrão sobre outra coisa: não é com ele
      else if (X.tem && X.alvo && X.amistoso && (P.amigo || P.apreco >= K.amizade.zoeira)) { const r = intencao(X.resto); it = ['oi', 'comoVai', 'outro', 'risada', 'xingamento'].includes(r) ? 'zoeira' : r; }
      else if (X.tem && X.alvo) it = 'xingamento';
      else if (X.chama) { const r = intencao(X.resto); it = r === 'outro' ? 'oi' : r; } // "ô monstro, qual é a boa?": é chamar, não elogio solto
    }
    this.anotarConversa(t, { de: nome || conta, ouviu: String(texto).slice(0, 200), it });
    P.ultima = t;
    if (P.esperando && t > P.esperando.fim) P.esperando = null;
    P.viuHoje = this.s.dia.data; P.ultimaPuxada = Math.max(P.ultimaPuxada || 0, t - 20 * 60e3); // já conversaram hoje: não chega dando oi de novo
    if (P.bloqueado > t && it !== 'desculpa') return P.magoa > 0.5 && this.sorte() < 0.6 ? null : this.falar('seco', P, t);
    if (it === 'sim' || it === 'nao') { if (P.esperando) return this.respostaPendente(P, it === 'sim', t, ctx); it = 'outro'; }
    // memória da semana: "lembra do X?" responde pelo que guardou; o resto da conversa entra na memória
    if (it === 'lembraQ') return this.lembrar(P, texto, t);
    const deNovo = this.guardarAssuntos(P, texto, it, t);
    const evs = { xingamento: 'xingou', desculpa: 'desculpa', elogio: 'elogio', obrigado: 'obrigado', risada: 'risada' };
    if (evs[it]) { this.evento(conta, nome, evs[it], t); if (it === 'risada' && this.sorte() < 0.5) return null; }
    else if (!P.conversouDia || P.conversouDia !== diaBR(t)) { P.conversouDia = diaBR(t); this.evento(conta, nome, 'conversa', t); }
    P.conhece = true;
    // a mesma pergunta de novo em poucos minutos: gente responde "já falei"
    const mesma = P.ultimaIt === it && t - (P.ultimaItT || 0) < 4 * 60e3 && !['outro', 'risada', 'oi', 'tchau', 'naoSei', 'gostaDe', 'ingles', 'passe'].includes(it);
    P.repete = mesma ? (P.repete || 0) + 1 : 0; P.ultimaIt = it; P.ultimaItT = t;
    if (P.repete >= 1) return P.repete >= 3 ? null : this.falar('repetiu', P, t);
    if (it === 'conviteCaca' || it === 'conviteTime' || it === 'ajuda') return this.decidirConvite(P, it, t, ctx);
    if (it === 'humorQ') return this.falar(P.magoa > 0.3 ? 'humorMagoado' : 'humorQ', P, t);
    if (it === 'desculpa') return this.falar(P.magoa > 0.4 ? 'desculpaNao' : 'desculpa', P, t);
    if (it === 'xingamento' && !P.amigo && P.apreco < -20) return this.sorte() < 0.5 ? null : this.falar('xingamento', P, t);
    if (it === 'gostaDe') return this.opiniao(coisaDe(texto), P, t, ingles(texto));
    if (it === 'passe') { this.passes = ctx.passes | 0; const f = this.falar(this.passes > 0 ? 'temPasse' : 'semPasse', P, t); this.passes = null; return f; }
    // ele acabou de chamar pra algo e a pessoa respondeu com pergunta ou coisa que ele não entendeu: segue no assunto
    // (André 24/12: "ele não lembra nem a pergunta anterior"), em vez de mudar de assunto ou concordar à toa
    if ((it === 'naoSei' || it === 'outro') && P.esperando && t <= P.esperando.fim) return P.esperando.chave === 'favor' ? this.comAssunto(P.esperando.coisa, null, () => this.falar('assuntoFavor', P, t)) : this.falar('assuntoConvite', P, t);
    // voltou num assunto que já é do background dele com essa pessoa: comenta, como amigo que conhece a mania do outro
    if ((it === 'naoSei' || it === 'outro') && deNovo && this.sorte() < K.memoria.deNovo) return this.comAssunto(deNovo, null, () => this.falar('temaDeNovo', P, t));
    return this.falar(it, P, t);
  }
  // convite para caçar / time / ajuda: aceita, recusa ou deixa para depois, pelo que está fazendo, humor e apreço
  decidirConvite(P, it, t, ctx = {}) {
    const ocupadoCom = this.s.atividade, gosta = it === 'conviteCaca' ? 0.15 : 0;
    const quer = 0.35 + P.apreco / 80 + this.s.humor * 0.3 - P.magoa * 0.8 + gosta + (it === 'ajuda' ? 0.25 * K.jeito.leal : 0) + (ocupadoCom === 'cacar' ? 0.05 : -0.05) + (this.sorte() - 0.5) * 0.4;
    const D = this.s.dia, sessao = D.sessoes.find((x) => t >= x.de && t < x.ate) || this.sessaoExtra(t), resta = sessao ? (sessao.ate - t) / 60e3 : 0;
    let r = quer > 0.55 ? 'sim' : quer > 0.3 ? 'talvez' : 'nao';
    if (r !== 'nao' && resta < 12) {
      // ia sair, mas é um amigo de quem gosta e o humor deixa: fica mais um pouco (uma vez por sessão)
      if (sessao && !sessao.esticou && P.apreco >= 10 && this.s.humor > -0.2 && this.sorte() < 0.6) { sessao.esticou = true; sessao.ate = t + this.entre(30, 60) * 60e3; this.anotar(t, 'ficou', `ficou mais um pouco por causa de ${P.nome}`); r = 'sim'; }
      else r = 'semTempo';
    }
    const chave = { conviteCaca: 'caca', conviteTime: 'time', ajuda: 'ajuda' }[it];
    this.anotar(t, 'convite', `${P.nome} chamou para ${chave}: ${r}`, { conta: P.conta, apreco: +P.apreco.toFixed(1) });
    if (r === 'talvez') { P.esperando = { chave, t, fim: t + this.entre(5, 15) * 60e3 }; return this.falar(chave + 'Talvez', P, t); }
    if (r === 'sim') { this.juntar(chave === 'ajuda' ? 'ajudar' : 'cacar', t); return { ...this.falar(chave + 'Sim', P, t), acao: { tipo: chave === 'time' ? 'time' : chave === 'ajuda' ? 'ajudar' : 'cacarJunto', conta: P.conta } }; }
    if (r === 'nao' && P.apreco > 0) P.recusadas = (P.recusadas || 0) + 1;
    return this.falar(chave + (r === 'semTempo' ? 'SemTempo' : P.apreco < -5 || P.magoa > 0.25 ? 'Frio' : 'Nao'), P, t);
  }
  // ele perguntou algo ("bora caçar?") e a pessoa respondeu sim ou não
  respostaPendente(P, sim, t) {
    const q = P.esperando; P.esperando = null;
    if (q.chave === 'favor') {
      if (!sim) return this.comAssunto(q.coisa, null, () => this.falar('favorNao', P, t));
      this.evento(P.conta, P.nome, 'obrigado', t);
      if (q.tipo === 'equip') return this.comAssunto(q.coisa, null, () => this.falar('favorEquipSim', P, t));
      this.juntar('cacar', t);
      return { ...this.comAssunto(q.coisa, null, () => this.falar('favorSim', P, t)), acao: { tipo: 'time', conta: P.conta } };
    }
    if (q.chave === 'puxa') {
      if (!sim) { this.evento(P.conta, P.nome, 'recusouSempre', t); return this.falar('puxaRecusado', P, t); }
      this.juntar('cacar', t);
      return { ...this.falar('puxaAceito', P, t), acao: { tipo: 'cacarJunto', conta: P.conta } };
    }
    if (!sim) return this.falar('tranquilo', P, t);
    this.juntar('cacar', t);
    return { ...this.falar(q.chave + 'Sim', P, t), acao: { tipo: q.chave === 'time' ? 'time' : 'cacarJunto', conta: P.conta } };
  }
  // pede favor a um amigo (this.precisa vem do corpo, keingeam-jogo.js precisaKeingeam): uma vez por tipo e pessoa por dia,
  // no máximo um pedido a cada K.jogo.favor.espaco min, só com humor que deixa pedir e sem mágoa
  pedirFavor(P, t) {
    const n = this.precisa, F = K.jogo?.favor; if (!n || !F || P.magoa > 0.3 || P.esperando) return null;
    const D = this.s.dia, ch = `${n.tipo}:${P.conta}`;
    if ((D.pediu ||= {})[ch] || t - (this.s.favorT || 0) < F.espaco * 60e3) return null;
    D.pediu[ch] = 1; this.s.favorT = t; P.ultimaPuxada = t;
    P.esperando = { chave: 'favor', tipo: n.tipo, coisa: n.coisa, t, fim: t + 10 * 60e3 };
    this.anotar(t, 'favor', `pediu ${n.tipo} (${n.coisa}) para ${P.nome}`);
    return this.comAssunto(n.coisa, null, () => this.falarCom({ ajuda: 'pedeAjuda', dungeon: 'pedeDungeon', equip: 'pedeEquip' }[n.tipo], P, t));
  }
  // ele mesmo puxa conversa com um amigo online, de vez em quando (não spama: espera um tempo que depende do jeito e do humor)
  puxarAssunto(c, t) {
    const P = this.s.pessoas[c.conta]; if (!P || !c.online) return null;
    const D = this.s.dia, C0 = K.conversa;
    // encontrou a pessoa online agora (ela logou, ou ele logou): decide uma vez se vai chamar e quando (C0.chegada / C0.chama)
    if (!P.visto || t - P.visto > 3 * 60e3) P.encontro = { de: t, fala: t + this.entre(...C0.chegada) * 60e3, quer: this.sorte() < C0.chama[0] + (C0.chama[1] - C0.chama[0]) * lim((this.s.humor + 1) / 2, 0, 1) };
    P.visto = t;
    // disse "daqui a pouco" e o tempo passou: ele volta e chama (gente de verdade lembra)
    if (P.esperando && P.esperando.chave !== 'puxa' && t >= P.esperando.fim) {
      const q = P.esperando; P.esperando = null; P.ultimaPuxada = t;
      if (this.sorte() < 0.8 + K.jeito.leal * 0.2) { this.juntar('cacar', t); const f = this.falarCom(q.chave === 'time' ? 'talvezTime' : 'talvezPronto', P, t); return f && { ...f, acao: { tipo: q.chave === 'time' ? 'time' : 'cacarJunto', conta: P.conta } }; }
      return null;
    }
    // gosta da pessoa e ainda não são amigos: ele mesmo manda o pedido (uma vez a cada 3 dias)
    if (!P.amigo && P.conhece && P.apreco >= K.amizade.aceita + 6 && P.magoa < 0.2 && this.s.humor > -0.2 && t - (P.pediuT || 0) > 3 * DIA && t - (P.ultima || 0) < 30 * 60e3) {
      P.pediuT = t; this.anotar(t, 'pedido', `mandou pedido de amizade para ${P.nome}`, { conta: P.conta, apreco: +P.apreco.toFixed(1) });
      const f = this.falarCom('mandaPedido', P, t); return f && { ...f, acao: { tipo: 'pedirAmizade', conta: P.conta } };
    }
    if (!P.amigo) return null;
    // nada de chegar falando: espera uns minutos e, se decidiu ficar na dele, só conversa quando a pessoa puxar
    const E = P.encontro;
    if (t < E.fala) return null;
    { const f = this.pedirFavor(P, t); if (f) return f; } // precisa de algo: pede, mesmo quando decidiu ficar na dele
    if (!E.quer && t - (P.ultima || 0) > 30 * 60e3) return null;
    if (!P.viuHoje || P.viuHoje !== D.data) { P.viuHoje = D.data; P.ultimaPuxada = t; const dias = P.ultima ? (t - P.ultima) / DIA : 0; P.ultima = t; return this.falarCom(dias > 2 ? 'saudade' : 'oiLogin', P, t); }
    if (D.contou.nivel === false) { D.contou.nivel = true; P.ultimaPuxada = t; return this.falarCom('contaNivel', P, t); }
    if (D.contou.cla === false) { D.contou.cla = true; P.ultimaPuxada = t; return this.falarCom('contaCla', P, t); }
    const C = K.conversa, espera = (C.puxaMin + (C.puxaMax - C.puxaMin) * (1 - K.jeito.falante * (0.6 + this.s.humor * 0.4))) * 1000;
    if (t - (P.ultimaPuxada || 0) < espera || t - (P.ultima || 0) < 5 * 60e3) return null;
    P.ultimaPuxada = t;
    if (this.sorte() > 0.35 + this.s.humor * 0.2) return null;
    // memória da semana: às vezes volta num assunto que a pessoa trouxe outro dia
    if (this.s.humor > -0.3 && this.sorte() < K.memoria.puxa) { const v = this.assuntoAntigo(P, t); if (v) return this.comAssunto(v[0], this.quandoFoi(v[1], t), () => this.falarCom('puxaAssunto', P, t)); }
    const assunto = this.s.humor < -0.3 ? 'reclama' : this.s.atividade === 'cacar' && !c.ocupado && this.sorte() < 0.5 ? 'chamaCaca' : this.pega(['comenta', 'comenta', 'pergunta']);
    if (assunto === 'chamaCaca') P.esperando = { chave: 'puxa', t, fim: t + 10 * 60e3 };
    return this.falarCom(assunto, P, t);
  }
  // começou a fazer algo junto com alguém: até 90 min ou até a sessão acabar
  juntar(o, t) { this.s.junto = { o, ate: t + 90 * 60e3 }; this.s.atividade = o; }
  falarCom(chave, P, t) { const f = this.falar(chave, P, t); return f ? { tipo: 'fala', conta: P.conta || Object.keys(this.s.pessoas).find((k) => this.s.pessoas[k] === P), ...f } : null; }

  // opinião sobre uma coisa: o que está na história dele (plantas, cachorro, surf) ele gosta; o resto é o gosto dele, sorteado
  // uma vez por coisa e guardado (pergunta de novo, mesma resposta: gente não muda de gosto a cada mensagem)
  opiniao(coisa, P, t, emIngles = false) {
    if (!coisa) return this.falar(emIngles ? 'ingles' : 'naoSei', P, t);
    const c = coisa.toLowerCase(), G = (this.s.gostos ||= {});
    if (G[c] === undefined) {
      const H = HISTORIA_KEINGEAM, ama = /planta|jardim|lago|peixe|natureza|cachorro|cao|dog|aquiles|surf|mar|praia|onda|jogo|rpg|caca|cacar|espada|cajado|magia|upar|pvp|dungeon/.test(c) || (H.gostaVidaReal || []).some((g) => c.includes(g));
      const odeia = /dentista|motor|broca|segunda|chuva|lag|bug|lagado/.test(c);
      G[c] = ama ? 2 : odeia ? -1 : [1, 1, 0, -1][Math.floor(this.sorte() * 4)];
      const ks = Object.keys(G); if (ks.length > 200) delete G[ks[0]];
    }
    this.coisa = coisa;
    const v = G[c], chave = v >= 2 ? 'gostaMuito' : v === 1 ? 'gostaSim' : v === 0 ? 'gostaMeio' : 'gostaNao';
    const f = this.falar(chave, P, t);
    if (f && emIngles) f.fala = this.pega(FALAS.inglesAntes).t + ' ' + f.fala;
    this.coisa = null;
    return f;
  }
  // escolhe a fala da biblioteca pela situação, humor e relação, sem repetir as últimas; preenche {nome}, {atividade}...
  falar(chave, P, t) {
    const lista = FALAS[chave] || FALAS.outro, h = faixaHumor(this.s.humor), r = faixaRelacao(P);
    const serve = (f) => (f.h === '*' || f.h.includes(h)) && (f.r === '*' || f.r.includes(r));
    let opc = lista.filter(serve);
    if (!opc.length) opc = lista;
    const livres = opc.filter((f) => !this.s.usadas.includes(f.id));
    const f = livres.length ? this.pega(livres) : opc.reduce((m, x) => (this.s.usadas.lastIndexOf(x.id) < this.s.usadas.lastIndexOf(m.id) ? x : m)); // todas usadas: a mais antiga
    this.s.usadas.push(f.id); if (this.s.usadas.length > K.conversa.semRepetir) this.s.usadas.shift();
    let texto = this.preencher(f.t, P);
    texto = texto.charAt(0).toUpperCase() + texto.slice(1);
    if (P?.mem?.length && this.sorte() < K.conversa.lembra && FALAS.lembra && ['oiLogin', 'comoVai', 'comenta', 'saudade', 'humorQ'].includes(chave)) {
      const m = P.mem[P.mem.length - 1], l = FALAS.lembra.filter((x) => x.tipo === m.tipo);
      if (l.length) texto += ' ' + this.preencher(this.pega(l).t, P, m);
    }
    const C = K.conversa, atraso = this.entre(...C.reage) + texto.length / this.entre(...C.digita) + (this.s.atividade === 'cacar' ? this.sorte() * C.ocupado : 0);
    this.anotar(t, 'fala', texto, { para: P?.nome, chave });
    this.anotarConversa(t, { para: P?.nome, disse: texto, chave });
    return { fala: texto, atraso: Math.round(atraso * 10) / 10 };
  }
  // ---------------- memória da semana ----------------
  // guarda os assuntos da frase na pessoa (dias distintos em que falou cada um, por 7 dias); o que bater K.memoria.fundo
  // dias diferentes na mesma semana vira background para sempre (s.fundo). Devolve um assunto da frase que já é background.
  guardarAssuntos(P, texto, it, t) {
    if (['xingamento', 'oi', 'tchau', 'risada', 'sim', 'nao', 'obrigado', 'desculpa', 'ingles'].includes(it)) return null;
    const M = K.memoria, hoje = diaBR(t), A = this.limparAssuntos(P, t), F = (this.s.fundo ||= []);
    let deNovo = null;
    for (const w of assuntosDe(texto)) {
      const k = raiz(w), f0 = F.find((f) => f.k === k && f.conta === P.conta);
      if (!deNovo && f0) deNovo = f0.tema;
      const a = (A[k] ||= { d: [], t, w }); if (!a.d.includes(hoje)) a.d.push(hoje); a.t = t;
      if (a.d.length >= M.fundo && !f0) {
        F.push({ k, tema: a.w, conta: P.conta, nome: P.nome, t }); if (F.length > M.fundoMax) F.shift();
        this.anotar(t, 'fundo', `${P.nome} falou de "${a.w}" em ${a.d.length} dias da semana: virou background`);
      }
    }
    const ks = Object.keys(A); if (ks.length > M.porPessoa) ks.sort((x, y) => A[x].t - A[y].t).slice(0, ks.length - M.porPessoa).forEach((k) => delete A[k]);
    return deNovo;
  }
  // tira da memória da semana os dias que já passaram de K.memoria.dias
  limparAssuntos(P, t) {
    const corte = diaBR(t - (K.memoria.dias - 1) * DIA), A = (P.assuntos ||= {});
    for (const [w, a] of Object.entries(A)) { a.d = a.d.filter((d) => d >= corte); if (!a.d.length) delete A[w]; }
    return A;
  }
  // "hoje", "ontem", "anteontem", "uns dias atrás" para o último dia (antes de hoje) em que falaram do assunto
  quandoFoi(a, t) {
    const hoje = diaBR(t), antes = a.d.filter((d) => d < hoje).sort().pop();
    if (!antes) return 'hoje';
    const n = Math.round((Date.parse(hoje) - Date.parse(antes)) / DIA);
    return n <= 1 ? 'ontem' : n === 2 ? 'anteontem' : 'uns dias atrás';
  }
  comAssunto(coisa, quando, f) { this.coisa = coisa; this.quando = quando; const r = f(); this.coisa = null; this.quando = null; return r; }
  // "lembra do X?": background (sempre), semana (com quando) ou não lembra; sem assunto na frase, é "lembra de mim?"
  lembrar(P, texto, t) {
    const ws = assuntosDe(texto), A = this.limparAssuntos(P, t);
    if (!ws.length) return this.falar(P.conhece && P.mem?.length ? 'lembraVoce' : 'naoSei', P, t);
    const f = (this.s.fundo || []).find((x) => x.conta === P.conta && ws.some((w) => raiz(w) === x.k));
    if (f) return this.comAssunto(f.tema, null, () => this.falar('lembraFundo', P, t));
    const w = ws.find((x) => A[raiz(x)]);
    if (w) return this.comAssunto(A[raiz(w)].w, this.quandoFoi(A[raiz(w)], t), () => this.falar('lembraSim', P, t));
    return this.comAssunto(ws[0], null, () => this.falar('lembraNao', P, t));
  }
  // assunto de outro dia da semana com essa pessoa, para ele mesmo puxar
  assuntoAntigo(P, t) {
    const hoje = diaBR(t), v = Object.entries(this.limparAssuntos(P, t)).filter(([, a]) => a.d.some((d) => d < hoje));
    if (!v.length) return null; const [, a] = this.pega(v); return [a.w, a];
  }
  preencher(txt, P, m = null) {
    const V = HISTORIA_KEINGEAM, roupa = LORE.pecas[this.s.dia?.roupa]?.[0]?.toLowerCase() || 'roupa nova';
    return txt.replace(/\{idade\}/g, String(V.idade)).replace(/\{nomeReal\}/g, V.nomeReal).replace(/\{profissao\}/g, V.profissao).replace(/\{cidade\}/g, V.cidade).replace(/\{cachorro\}/g, V.cachorro?.nome || '').replace(/\{esposa\}/g, V.esposa || '').replace(/\{apelido\}/g, V.apelido || V.nomeReal)
      .replace(/\{nome\}/g, () => (P?.irmao && this.sorte() < (HISTORIA_KEINGEAM.irmao?.chance ?? 0)) ? HISTORIA_KEINGEAM.irmao.apelido : (P?.nome || 'você')).replace(/\{atividade\}/g, ATIVIDADES[this.s.atividade] || 'andando por aí')
      .replace(/\{lugar\}/g, m?.lugar || this.s.lugar || 'Clareira').replace(/\{coisa\}/g, this.coisa || 'isso').replace(/\{passes\}/g, String(this.passes ?? 0)).replace(/\{quando\}/g, this.quando || 'outro dia').replace(/\{nivel\}/g, String(this.s.nivel)).replace(/\{cla\}/g, this.s.cla || 'o clã').replace(/\{roupa\}/g, roupa)
      .replace(/\{arma\}/g, this.s.arma === 'Magia' ? 'cajado' : this.s.arma === 'Espada' ? 'espada' : 'caçar')
      .replace(/\{armaGosto\}/g, this.s.arma === 'Magia' ? 'Cajado. Bater de perto é pra quem não sabe mirar kk' : this.s.arma === 'Espada' ? 'Espada. Nada de cajado, isso é pra quem tem medo de chegar perto.' : 'Ainda tô testando espada e cajado. O que render mais eu fico.');
  }
}
