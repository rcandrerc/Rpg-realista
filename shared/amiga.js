// Cecília, a amiga (André 2026-11-07 e 2026-11-09): uma "jogadora" que vive no servidor, sem celular por trás.
// Estas funções entram na Simulacao (Object.assign no fim de simulacao.js), então "this" é a Simulacao.
//
// Fase 1: ela tem um terreno nas Terras da Estrada, levanta a casa peça por peça (AMIGA.casa), cuida da horta
// (arar, plantar, regar, colher) e passeia pela vila. Só o dono (a conta de teste do André) conversa com ela; os outros
// jogadores veem o corpo, as animações e a casa, mas tocar nela não abre nada (o servidor só responde ao dono).
// Ela é amiga de igual para igual: às vezes pede coisas, e quem ajuda ganha a amizade dela (e um presente de volta).
//
// Onde fica cada coisa:
// - this.amiga: o corpo dela (um jogador com bot: true) ou null quando o dono não está na sala.
// - this.amigaDono: id da sessão de quem ela acompanha agora (time, coleta, troca, "vem cá").
// - this.amigaFalam: quem pode conversar com ela (André 2026-11-10: quem colou a chave Groq no jogo e as contas de teste).
//   Ela não é de ninguém: livre, passa a acompanhar quem falar com ela; ocupada, diz que está com outro amigo.
//   A amizade é de cada um (j.amizades[conta]); j.amizade é a de quem ela acompanha agora.
// - L.amiga (o terreno dela): { prog, amizade, pedido } guardado junto com o terreno no banco (server/contas.js).
// - j.ia: o que ela está fazendo agora { fase, alvo, rota, ate, ... } (não vai para o banco).
import { MISSOES_LIGA, DIARIAS, DUELO, PVP, IA_CONVERSA, DIALOGO, REACOES, COMANDOS_TIME, NPC_SOLDADO, CLA, CLAS_NPC_ORDENS, LIDERES_CLA, MORAL } from './dados.js';
import { CLAS_NPC, AMIGA as CECILIA_DEF, DARIO as DARIO_DEF } from './dados.js'; // recusa do soldado com o clã (André 2026-11-25)
import { CEREBRO, NPC_VIDA, NPC_SEM_NEVOA, NPC_CASA_BASE, HEROI, HABILIDADES, CURA, CONSTRUCOES, PLANTAS, HORTA, VILA_LOTES, CASA, ITENS, TIME, MONTARIAS, fasePlanta, COLETA, PESCA, FERRAMENTAS_FAZENDA, TIPOS_INIMIGO, VEICULOS, DROPS, SUBIDA } from './dados.js';
import { noLago, AGUA, chaoDoRelevo } from './relevo.js';
import { dentroDoMapa } from './mapa.js';
import { planejarRota, terraId, cruzaRio } from './rota.js';
import { lugarDoVeiculo, fundoAgua, devolverBarquinho, centroNavio, bocaNavio, packValido, precoPack, mercadoK, mercadoConta, mercadoKPack, mercadoContaPack, capacidadeCarrinho } from './transporte.js';
import { decidir, ordenarRegras, limites, escolherArma, validarRegra, juntarDica } from './cerebro.js';
import { HISTORIA, TOTENS, TOTEM_BOT, taxaTotem, BOT_MORTES, CARAVANA, SEGUE_VEICULO, frenteDoMercador } from './dados.js';
import { BOT_COMPRA_POCAO, passoRaidBot, passoDungeonClaBot, guardaPasseBot, comidaGuardaBot, seguirNaDungeonBot, entrouTimeAliado, membroDeCla, pisoVigorOrdem, faixaCampoBot, camposDoNivelBot, moralDoDiaLigada, xpDaMoral, grindDoDia, grindQueSobra, contarGrind, ladoInimigoBot, guardaLiderSemCarrinho, guardaLiderPack, veioPerigosoBot, moralBaixa, timeJuntoDeJogador, BOT_DESTRAVA, pontoDestrava, BOT_CONTORNO, contornoBot, registrarTeleporte, lembrarQuedaBot, lugarQueMataBot, regiaoDesistidaBot, regioesValidasBot, casaDaVoltaBot, totemDaVoltaBot, casaCidadeBot, claDoBot, catalisadorAlcancavelBot, degrauSinteseBot, EVOLUIR_BOT } from './regra-bot.js'; // REGRA ÚNICA dos bots (André 2026-12-02)
import { LOJA, precoLoja, PLANTIO, PLANTIO_LIVRE, RECEITA_ESTACAO, CATALISADOR, LUGARES, LEILAO_BOT, naBaseCla } from './dados.js';
import { QUADRADOS_PLANTIO, lugarNoQuadrado, tempoArvore } from './plantio.js';
import { diaDiarias, premioDiaria } from './diarias.js';
import { ARVORES_PLANTIO, ENCOMENDA, TITULOS, PROFISSOES, MINA, PACK_BOT, PACKS, PACK_REGRAS, GUERRA, PACK_TIME, PALETE } from './dados.js'; // poção da Cecília e do Dario pelo preço da Rosa (André 2026-11-16)
import { etapaAtual, missaoAtual, zonaFechadaEm, motivoLibera, QUEM_LIBERA, SEM_NEVOA } from './historia.js';
import { HABS, barraValida, PONTOS_POR_NIVEL, xpProximo, guardar, guardarQueCabe, contar, tirar, horaDoJogo, ehNoite, liberarPaginas, vigorAgora, vigorMax, profNivel, bonusTitulo, precoVenda, ehEquip, itemValido, reforcoOk, nomeItem as nomeDoItem, pecasGastas, durab as durabilidade, reforcar, reforcoMax, custoReforco, materialReforco, reforcoPrecisa, atributoDoReforco } from './progresso.js';
import { motivoPeca, motivoTerreno, crescerPlanta, retPeca } from './simulacao.js';

// sorteia sem repetir a última da mesma lista (André 2026-11-15: as respostas prontas pareciam de robô)
const ULTIMA = new WeakMap();
const FALOU_SOZINHA = new Map(); // jogador -> tempo da última fala por conta própria de qualquer NPC (vezDeFalarSozinha)
const REAGIU = new Map(); // `${jogador}:${fato}` -> tempo: o primeiro NPC que reagiu a esse fato (reagirAmiga)
// a única recusa do soldado (André 2026-11-22)
const SEM_VIGOR = 'Estou sem vigor, no momento não posso.';
const sorteia = (l) => {
  if (!Array.isArray(l) || l.length < 2) return Array.isArray(l) ? l[0] : l;
  const u = ULTIMA.get(l);
  let i = Math.floor(Math.random() * (u == null ? l.length : l.length - 1));
  if (u != null && i >= u) i++;
  ULTIMA.set(l, i);
  return l[i];
};
const normAmiga = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
// André 2026-11-21 ("não fala que tá fazendo do nada e fico esperando uma hora e nada acontece"): pedido de coisa do jogo
// que o chat não faz (carrinho, construir, forjar, buscar item, a missão dele...) e a IA respondeu prometendo. Se a ação
// que o jogo fez de verdade não é a prometida, a fala vira um "não consigo" sincero (respostaAmiga).
const PEDIDO_FAZER = /\b(faz|faca|fazer|faria|cria|criar|crie|constroi|construir|construa|monta|montar|monte|forja|forjar|crafta|craftar|fabrica|fabricar|pega|pegar|busca|buscar|traz|trazer|traga|me da|me de|me manda|me envia|entrega|entregar|termina|terminar|completa|completar|conclui|concluir|junta|juntar|coleta|coletar|compra|comprar|vende|vender|planta|plantar|colhe|colher|ergue|levanta|forma|formar|prepara|preparar|cozinha|cozinhar|consegue|conseguiria|pode|poderia|da pra|tem como)\b/;
const PROMESSA = /\b((to|tou|estou|ja to|ja estou) (fazendo|criando|construindo|montando|forjando|craftando|fabricando|terminando|juntando|coletando|buscando|pegando|preparando|cozinhando|formando|erguendo|plantando|colhendo|trabalhando nisso|indo fazer|indo buscar|indo pegar|providenciando|resolvendo)|(vou|ja vou|vou ja|eu vou|deixa que eu|ja ja eu|daqui a pouco eu|depois eu) (fazer|criar|construir|montar|forjar|craftar|fabricar|terminar|juntar|coletar|buscar|pegar|preparar|cozinhar|formar|erguer|plantar|colher|providenciar|resolver|te mandar|te dar|te entregar|mandar|entregar|comecar|começar|ja)|(ja )?(fiz|criei|construi|montei|forjei|crafte|crafitei|fabriquei|terminei|juntei|coletei|peguei|preparei|cozinhei|formei|ergui|plantei|colhi|te mandei|te dei|te entreguei|mandei pra voce|comecei)|deixa comigo|pode deixar|ja ta saindo|ta saindo|em andamento|ja ja fica pronto|ja ja ta pronto|fica pronto em|daqui a pouco fica)\b/;
export function promessaSemAcaoAmiga(pedido, fala) { return PEDIDO_FAZER.test(normAmiga(pedido)) && PROMESSA.test(normAmiga(fala)); }
// encomenda (André 2026-11-21): quantos do recurso ela tem (peixe: qualquer peixe)
const contarRec = (mochila, item) => (item === 'peixe' ? mochila.reduce((s, o) => s + (o && ITENS[o.k]?.peixe && !o.cad ? o.n || 1 : 0), 0) : contar(mochila, item));
// "minera 20 de ferro pra mim", "corta lenha pra mim que eu compro": { rec, n } ou null (convite "bora minerar" não é)
// André 2026-11-21 (2ª parte): "pega umas madeiras", "coleta um ferro" também é encomenda (sem "pra mim"), até na pt;
// "bora minerar" / "minera comigo" continua sendo junto. n = 0: ele não disse quantos (ela pergunta).
export function encomendaDoTexto(texto) {
  const t = ' ' + normAmiga(texto) + ' ', E = ENCOMENDA, tem = (l) => l.some((w) => t.includes(' ' + w + ' '));
  const rec = Object.keys(E.recursos).find((k) => tem(E.recursos[k].palavras)), pra = tem(E.praMim);
  if (!pra && (!rec || tem(E.junto))) return null;
  if (!tem(E.verbos) && !(rec && /\b(quero|preciso|vende|compro)\b/.test(t))) return null;
  const n = Number((t.match(/ (\d{1,3}) /) || [])[1]) || 0;
  return { rec: rec || '', n: n ? Math.min(E.max, n) : 0 };
}
// resposta à pergunta dela ("quantos?" / "qual recurso?"): "20", "uns 15", "tanto faz", "ferro"
export function respostaEncomenda(texto) {
  const t = ' ' + normAmiga(texto) + ' ', E = ENCOMENDA, n = Number((t.match(/ (\d{1,3}) /) || [])[1]) || 0;
  const rec = Object.keys(E.recursos).find((k) => E.recursos[k].palavras.some((w) => t.includes(' ' + w + ' '))) || '';
  const qualquer = E.tantoFaz.some((w) => t.includes(' ' + w + ' '));
  return n || rec || qualquer ? { rec, n: n ? Math.min(E.max, n) : qualquer ? E.padrao : 0 } : null;
}
// ações em que o jogo faz de verdade o que ele pediu (a fala pode dizer que está indo/fazendo)
const ACOES_DE_VERDADE = new Set(['time', 'vir', 'cacar', 'voltar', 'pescar', 'minerar', 'lenha', 'pararAtividade', 'sairTime', 'barco', 'ajudarMissao', 'liderar', 'troca', 'amigo', 'encomenda', 'pack']);
const PASSEIOS = [[-6, -10.5], [-8.6, -9.4], [-2.5, -6], [1, 0.5], [-4, 2], [-1, 12]]; // praça, Rosa, ferraria, entrada
const PASSEIO_LONGE = 150; // m da praça: Geada com a casa mais longe que isso passeia em volta dela
const REGA_MS = HORTA.rega * 3600000;

// peça da casa da lista AMIGA.casa no mundo (o terreno começa em x0, z0)
// o canto da casa no lote, na grade da casa (CASA.grade): os lotes da base do clã nem sempre começam num número par e aí
// fundação e parede não cabiam ("Fora da grade da casa"; André 2026-11-23: só saíam cama, baú e tocha). Arredonda para
// baixo (até 2 m): a casa (2 a 8 m do canto) continua dentro do lote; lote que já começa na grade fica igual.
export const casaX0 = (def) => Math.floor(def.x0 / CASA.grade + 1e-9) * CASA.grade;
export const casaZ0 = (def) => Math.floor(def.z0 / CASA.grade + 1e-9) * CASA.grade;
export function pecaDaCasa(def, c) {
  const [k, dx, dz, lado] = c, T = CONSTRUCOES[k]?.tipo;
  let x = casaX0(def) + dx, z = casaZ0(def) + dz, r = 0;
  if (T === 'borda') {
    const g = CASA.grade / 2;
    if (lado === 'n') z -= g; else if (lado === 's') z += g; else if (lado === 'o') { x -= g; r = 1; } else { x += g; r = 1; }
  } else r = (lado | 0) & 3;
  return { k, x, z, r };
}
const chavePeca = (p) => `${p.k}:${p.x},${p.z}`;
// os quadrados das áreas de plantio ('i,k') já separados em números, na ordem do mapa (quadradoPlantioAmiga). O mapa só se
// monta quando o jogo carrega (shared/plantio.js); se o tamanho mudar, separa de novo
let QP_SEP = null;
const quadradosPlantioSeparados = () => {
  if (QP_SEP && QP_SEP.n === QUADRADOS_PLANTIO.size) return QP_SEP;
  const chaves = [], i = [], k = [];
  for (const key of QUADRADOS_PLANTIO.keys()) { const [a, b] = key.split(',').map(Number); chaves.push(key); i.push(a); k.push(b); }
  return (QP_SEP = { n: QUADRADOS_PLANTIO.size, chaves, i, k });
};
export const mesmaPeca = (a, b) => a.k === b.k && Math.abs(a.x - b.x) < 0.01 && Math.abs(a.z - b.z) < 0.01 && (a.r & 1) === (b.r & 1);

// número fixo de cada NPC (do id): o atraso, o lugar na vila e o sorteio do campo saem dele, sempre iguais para o mesmo NPC
export function hashNpc(id) { let h = 2166136261; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }
// a rotina dele (NPC_VIDA.rotina) com o atraso só dele (até NPC_VIDA.atraso h depois do horário)
export function rotinaDe(id) {
  const R = { ...NPC_VIDA.rotina.padrao, ...(NPC_VIDA.rotina[id] || {}) }, h = hashNpc(id);
  R.saiDe = (R.sai + ((h % 1000) / 1000) * NPC_VIDA.atraso) % 24;
  R.voltaDe = (R.volta + (((h >> 10) % 1000) / 1000) * NPC_VIDA.atraso * 0.6) % 24;
  return R;
}
// a hora do jogo está dentro do horário dele? (volta antes de sai = caça de noite, vira a meia-noite)
export function naHoraDe(R, hora) { return R.saiDe < R.voltaDe ? hora >= R.saiDe && hora < R.voltaDe : hora >= R.saiDe || hora < R.voltaDe; }

// Progresso do aventureiro que não está no mundo (André 2026-11-12: "só deixa eles independentes quando eu estiver
// offline"): o mesmo XP lento do offlineAmiga (NPC_VIDA.offline), direto no save, sem corpo no servidor. Nunca passa do
// teto (o jogador mais alto). Devolve quantos níveis subiu.
export function xpOfflineNpc(prog, desde, teto = null, agora = Date.now()) {
  const O = NPC_VIDA.offline; if (!prog || !Number.isFinite(desde)) return 0;
  const cap = teto ?? Infinity, n0 = prog.nivel | 0;
  prog.nivel = Math.max(1, prog.nivel | 0); prog.xp = Math.max(0, +prog.xp || 0); prog.pontos = prog.pontos | 0;
  const horas = Math.min(O.maxDias * 24, Math.max(0, (agora - desde) / 3600000)) * O.horasPorDia / 24;
  for (let h = horas; h > 0 && prog.nivel < cap; h -= 1) {
    prog.xp += Math.round(xpProximo(prog.nivel) * O.porHora * Math.min(1, h) / (1 + prog.nivel / O.meio));
    while (prog.nivel < cap && prog.xp >= xpProximo(prog.nivel)) { prog.xp -= xpProximo(prog.nivel); prog.nivel++; prog.pontos += PONTOS_POR_NIVEL; }
  }
  if (prog.nivel >= cap) prog.xp = Math.min(prog.xp, xpProximo(prog.nivel) - 1);
  return prog.nivel - n0;
}

// lições da morte vindas do banco: só números dentro do máximo (CEREBRO.morte.max)
export function licoesValidas(o) {
  const M = CEREBRO.morte, L = {};
  if (!o || typeof o !== 'object') return L;
  for (const q of Object.keys(M.max)) if (Number.isFinite(o[q]) && o[q] > 0) L[q] = Math.min(M.max[q], o[q]);
  if (Number.isFinite(o.mortes) && o.mortes > 0) L.mortes = o.mortes | 0;
  if (o.ultima && typeof o.ultima === 'object') L.ultima = { de: String(o.ultima.de || '').slice(0, 40), nivel: +o.ultima.nivel || 0, t: +o.ultima.t || 0 };
  return L;
}

// as lições em frases curtas (vão na ficha da conversa: o NPC sabe dizer o que aprendeu caindo)
export function textoLicoes(L) {
  if (!L) return [];
  const t = [];
  if (L.pocao) t.push('aprendi caindo: beber poção mais cedo');
  if (L.pocoes) t.push(`aprendi caindo: levar ${L.pocoes} poção a mais`);
  if (L.acima) t.push(`aprendi caindo: caçar monstro até ${L.acima} nível mais baixo que antes`);
  if (L.fugir) t.push('aprendi caindo: sair antes de ficar cercado');
  if (L.recuar) t.push('aprendi caindo: recuar mais cedo do golpe carregado e da marca no chão');
  return t;
}

// André 2026-11-17 (print): "Destino: Campo dos Lobos e Golens (Vael)" soava robô: o nome sai sem a região entre parênteses
export function nomeLugarAmiga(nome) { return String(nome || '').replace(/\s*\([^)]*\)\s*$/, ''); }
// André 2026-11-18 ("parece que está travada com informações antigas"): o diário guardava estado do jogo como lembrança
// ("preciso de 2 couros e um capacete melhor", "estou na porta da casa cuidando da horta", "combinamos caçar amanhã cedo")
// e ela repetia isso dias depois, contra a ficha (bota era a peça pior; ela usa cajado). Estado do jogo vem da ficha, na hora:
// lembrança assim não vai para a IA nem entra no diário (o que está guardado fica no banco, só não é lido).
const ESTADO_DO_JOGO = /capacete|casco|bota|luva|couro|pe[cç]a|equip|cajado|espada|\barma\b|n[ií]vel|level|\blvl\b|\bup(ar|ei|ou)?\b|miss[aã]o|quest|horta|milho|planta|colh|boost|upgrade|reset|preciso|precis(o|ando)|estou (na|no|em)|t[oô] (na|no|em)|vindo|amanh[aã]/i;
export function lembrancaBoa(t) { return typeof t === 'string' && !!t.trim() && !ESTADO_DO_JOGO.test(t); }
// a fala da IA no gênero de quem fala (ela: "tô pronta"; ele: "tô pronto"), só nos jeitos de falar de si mesmo
const ADJ_GENERO = ['pronto', 'cansado', 'sozinho', 'ocupado', 'animado', 'preparado', 'acostumado', 'cansadão', 'atrasado', 'perdido', 'preocupado', 'empolgado', 'ligado', 'focado', 'liberado', 'parado', 'quebrado', 'morto', 'feliz'];
export function generoFala(fala, genero = 'f') {
  const de = genero === 'm' ? 'a' : 'o', para = genero === 'm' ? 'o' : 'a';
  const adj = ADJ_GENERO.filter((w) => w.endsWith('o') || w.endsWith('ão')).map((w) => (w.endsWith('ão') ? w.slice(0, -2) + (de === 'o' ? 'ão' : 'ona') : w.slice(0, -1) + de));
  const re = new RegExp(`\\b((?:t[oô]|estou|fiquei|fico|ando|sou)\\s+(?:meio\\s+|muito\\s+|bem\\s+|super\\s+)?)(${adj.join('|')})\\b`, 'gi');
  return String(fala).replace(re, (m, a, w) => a + (w.endsWith('ona') ? w.slice(0, -3) + 'ão' : w.endsWith('ão') ? w.slice(0, -2) + 'ona' : w.slice(0, -1) + para));
}
// repertório único (André 2026-11-18): {feminino|masculino} pelo gênero de quem fala
export function vozAmiga(texto, genero = 'f') { return String(texto).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (m, f, mm) => (genero === 'm' ? mm : f)); }
export const Amiga = {
  // ---------- entra e sai junto com o dono ----------
  // o servidor chama quando o dono entra na sala (contas de teste do André; sem contas, o primeiro que entra)
  // fala: quem entrou pode conversar com ele (chave de IA ou conta de teste). André 2026-11-11 ("quero que eles andem
  // sozinhos"): o NPC fica no mundo para todo mundo da sala; só quem pode conversar vira o "dono" que ele acompanha.
  amigaEntrar(donoId, fala = true) {
    if (this.AMIGA.recruta && !this.AMIGA.clanpc && !this.semLider && this.jogadores.get(donoId)?.conta !== this.AMIGA.lider) return; // recruta do clã (shared/cla.js): só com o líder (ou entrando sem ele: entrarRecrutasSemLider)
    if (!this.amiga && this.fixoForaNpc?.(this.AMIGA.id)) return; // membro fixo fora do clã depois do reset: só volta recrutado (shared/cla.js)
    if (fala) (this.amigaFalam ||= new Set()).add(donoId); else this.amigaFalam ||= new Set();
    if (!this.amiga && this.iaForaAmiga()) { this.amigaFora ||= { t: this.tempo }; return; } // deslogado até a IA voltar
    if (!this.amiga) {
      const L = this.loteDaAmiga(true);
      let salvo = this.npcSalvos?.get(this.AMIGA.id) || L?.amiga || {}; // André 2026-11-22: sem casa na vila; o save de todos fica na tabela mundo
      // recomeço (André 2026-11-11): tudo o que ela jogou volta ao zero (nível, peças, ouro, bolsa, amizades, diário);
      // o jeito dela (código) fica. O save antigo fica guardado em 'antes' para dar para voltar se ele pedir.
      let antes = salvo.antes || null;
      if (this.AMIGA.recomeco && salvo.recomeco !== this.AMIGA.recomeco) {
        if (salvo.prog) { const { antes: _velho, ...resto } = salvo; antes = { ...resto, guardado: this.AMIGA.recomeco }; }
        salvo = {};
      }
      // recomeço só do jogo (André 2026-11-17: "reseta tudo, reseta nível... quero ver como eles vão sair e acompanhar a
      // evolução"): nível, peças, ouro, bolsa, história, grind e lições voltam ao zero; o que ela sabe de cada pessoa
      // (amizade, lista de amigos, lembranças, fatos, conversa) fica. O jogo antigo fica em 'antesJogo'.
      let antesJogo = salvo.antesJogo || null;
      if (this.AMIGA.recomecoJogo && salvo.prog && salvo.recomecoJogo !== this.AMIGA.recomecoJogo) {
        const { prog, grind, missaoDia, licoes, pedido, t } = salvo;
        antesJogo = { prog, grind, missaoDia, licoes, pedido, t, guardado: this.AMIGA.recomecoJogo };
        salvo = { ...salvo, prog: null, grind: null, missaoDia: null, licoes: {}, pedido: null, evolucao: null, t: Date.now(), histReal: 1 };
      }
      const j = this.adicionarJogador(this.AMIGA.id, this.AMIGA.nome, this.AMIGA.visual, { aparencia: this.AMIGA.aparencia, progresso: salvo.prog || null });
      j.conta = this.AMIGA.conta; j.bot = true;
      // progressão (André 2026-11-10): quem mora no mundo sem casa (aventureiros) já tem tudo aberto. Cecília e Dario (com
      // terreno) fazem a história de verdade (André 2026-11-16, #569); até 2026-11-17 esta linha marcava a história deles
      // como toda feita a cada entrada (bug: "como fizeram todas as missões?"). Save sem histReal: começa do zero uma vez.
      // André 2026-11-21 ("quero que eles façam... as missões de história principais"): a Geada (Kira, Rufo, Lis) também
      // faz a história de verdade, como a Cecília e o Dario; antes ela entrava com tudo feito. Começa do zero uma vez.
      // André 2026-11-23 ("quero que todos eles façam missões diárias... casa, baú, no lote"): os recrutas (dele e dos clãs bot)
      // também fazem a história de verdade (fazTarefasDef); começa do zero uma vez (histReal)
      if (!this.fazTarefasDef()) j.prog.hist = { v: 2, p: HISTORIA.length, ac: false, e: 0, n: 0, m: 0 };
      else if (!salvo.histReal || !j.prog.hist) j.prog.hist = { v: 2, p: 0, ac: false, e: 0, n: 0, m: 0 };
      delete j.prog.pos;
      // a roupa dela (look B) na primeira vez; depois ela veste o que achar melhor (fase 3) e isso fica salvo
      // a roupa do look B é só aparência (roupaFixa); as peças de verdade começam Comuns, como um jogador novo (André 2026-11-09)
      j.roupaFixa = Object.fromEntries(Object.entries(this.AMIGA.equip).map(([l, it]) => [l, { ...it }]));
      for (const [l, it] of Object.entries(this.AMIGA.equip)) {
        const atual = j.prog.equip[l], doLook = atual && atual.k === it.k && atual.r === it.r && !atual.e;
        if (!salvo.prog || !atual || (!salvo.justa && doLook)) j.prog.equip[l] = { k: it.k, r: this.AMIGA.justa.raridade };
      }
      liberarPaginas(j.prog, this.AMIGA.mochila.paginas); // fase 3: 4 páginas, como a mochila do André
      // aventureiro novo (André 2026-11-11): começa no nível da lista, mas nunca acima do jogador mais alto do servidor
      if (!salvo.prog && this.AMIGA.nivelInicial > 1) {
        const n = Math.max(1, this.AMIGA.nivelInicial); // sem teto para todo bot (André 2026-12-02): começa no nível da lista, Chama ou Geada
        j.prog.pontos += (n - j.prog.nivel) * PONTOS_POR_NIVEL; j.prog.nivel = n; j.prog.xp = 0; j.prog.ouro += 25 * n;
      }
      // a Geada (rival) nunca fica abaixo do nível com que foi criada (André 2026-11-22: o Gael veio do save de aventureiro no
      // Nv 20, preso ao teto do servidor; o nível dele é o 44 da lista)
      // menos depois do "Resetar partida" (salvo.zerado, André 2026-11-24: "pro zero mesmo"): aí ele começa do Nv 1
      if (salvo.zerado) j.zerado = 1;
      if (this.AMIGA.rival && !salvo.zerado && (j.prog.nivel | 0) < this.AMIGA.nivelInicial) { const n = this.AMIGA.nivelInicial; j.prog.pontos += (n - j.prog.nivel) * PONTOS_POR_NIVEL; j.prog.nivel = n; j.prog.xp = 0; }
      if (!j.prog.equip.cajado) j.prog.equip.cajado = { k: 'cajado', r: this.AMIGA.justa.raridade }; // espada E cajado, como todo herói
      for (const b of ['espada', 'cajado']) j.prog.barras[b] = barraValida(CEREBRO.barras[b], b) || j.prog.barras[b]; // as skills novas, como o jogador
      const ferr = this.AMIGA.atividades?.[this.AMIGA.gosto]?.ferramenta; // quem gosta de pescar/minerar/lenha já tem a ferramenta
      if (!this.AMIGA.terreno && ferr && rotinaDe(this.AMIGA.id).coleta > 0 && contar(j.prog.mochila, ferr) < 1) guardar(j.prog.mochila, { k: ferr, n: 1 });
      this.offlineAmiga(j, salvo.t); // o tempo em que ninguém estava no jogo (devagar, sem passar do jogador mais alto)
      this.aplicarStatus(j, true);
      j.amizade = salvo.amizade | 0;
      { const dz = regioesValidasBot(salvo.desistiu); if (dz.length) j.desistiu = dz; } // a região de que desistiu depois de 5 quedas (regra-bot.js DESISTE_REGIAO): o reinício não apaga
      j.amizades = salvo.amizades && typeof salvo.amizades === 'object' ? { ...salvo.amizades } : {};
      j.donoConta = null;
      j.amizadeDia = salvo.amizadeDia && typeof salvo.amizadeDia === 'object' ? { ...salvo.amizadeDia } : {}; // conta -> [dia, quanto subiu hoje]
      // quem a adicionou na lista de amigos e ela aceitou (André 2026-11-16: "eu queria ter que adicionar ele"): conta -> 1
      j.missaoDia = salvo.missaoDia && typeof salvo.missaoDia.dia === 'string' ? { dia: salvo.missaoDia.dia, seg: Math.max(0, +salvo.missaoDia.seg || 0) } : null;
      j.evolucao = Array.isArray(salvo.evolucao) ? salvo.evolucao.slice(-NPC_VIDA.evolucao.max) : []; // diário de evolução (/npcs.json)
      j.grind = salvo.grind && typeof salvo.grind.dia === 'string' ? { dia: salvo.grind.dia, seg: Math.max(0, +salvo.grind.seg || 0) } : null;
      j.amigosDe = salvo.amigosDe && typeof salvo.amigosDe === 'object' ? Object.fromEntries(Object.keys(salvo.amigosDe).slice(0, 500).map((k) => [k, 1])) : {};
      // memória de cada pessoa (conta -> lista), dicas que viraram regra (conta -> { curaCedo: true }) e o que fazem juntos
      const porConta = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
      j.memorias = porConta(salvo.memorias); j.regras = porConta(salvo.regras); j.gostos = porConta(salvo.gostos);
      j.fatos = porConta(salvo.fatos); j.semIa = porConta(salvo.semIa); j.conversasSalvas = porConta(salvo.conversas); // André 2026-11-17: fatos e a conversa recente
      j.registro = porConta(salvo.registro); // André 2026-11-18: a conversa do dia inteiro (hoje e ontem) para a ronda
      // dicas que viraram regra do cérebro (entrega 2, André 2026-11-11): valem para todo mundo; o banco é conferido de novo
      j.dicas = Array.isArray(salvo.dicas) ? salvo.dicas.map((d) => validarRegra(d, CEREBRO)).filter(Boolean).slice(-CEREBRO.dicas.max) : [];
      j.licoes = licoesValidas(salvo.licoes); // o que aprendeu caindo (entrega 4)
      j.amizadeAntiga = salvo.amizades ? salvo.antiga ?? null : salvo.amizade | 0; // save de antes de 2026-11-10: a amizade era do André (conta de teste)
      j.pedido = salvo.pedido && ITENS[salvo.pedido.k] ? { k: salvo.pedido.k, n: salvo.pedido.n | 0 } : null;
      j.amigaAntes = antes; j.amigaAntesJogo = antesJogo;
      j.ia = { fase: 'pensar', ate: 0 };
      j.semTeto = true; // sem teto de nível para nenhum bot (André 2026-12-02, varredura: "Sem teto para todo bot"); antes só Cecília, Dario e a Geada
      // André 2026-11-21: enquanto eles grindam, sem a trava da névoa (nada de missão para abrir); desligue em NPC_SEM_NEVOA (shared/dados.js)
      j.tarefas = this.fazTarefasDef(); // missões da história e diárias (os recrutas também, André 2026-11-23); o teto de nível segue o semTeto
      if (NPC_SEM_NEVOA && j.tarefas) SEM_NEVOA.add(j.prog); else SEM_NEVOA.delete(j.prog);
      if (j.semTeto) this.diariasOfflineAmiga(j, salvo.t); // os dias em que ninguém jogou: as diárias dele também (André 2026-11-21)
      if (this.AMIGA.raca) j.raca = this.AMIGA.raca; // Chama x Geada (shared/guerra.js): sem raça = Chama
      j.guerraMem = salvo.guerra && typeof salvo.guerra === 'object' && !Array.isArray(salvo.guerra) ? Object.fromEntries(Object.entries(salvo.guerra).slice(-300)) : {}; // quem ele já viu e o placar
      this.pocoesAmiga(j);
      // o leilão (André 2026-11-21): poupança para a meta, o ouro visto na última olhada e os últimos negócios
      const lbS = salvo.leilao && typeof salvo.leilao === 'object' && !Array.isArray(salvo.leilao) ? salvo.leilao : null;
      j.leilaoBot = lbS ? { poupado: Math.max(0, +lbS.poupado || 0), visto: Number.isFinite(+lbS.visto) ? +lbS.visto : j.prog.ouro | 0, log: Array.isArray(lbS.log) ? lbS.log.slice(-12) : [], meta: lbS.meta || null, t: lbS.t || 0 } : null;
      // aparece na porta de casa (ou no canto do terreno, se a casa ainda não existe); sem casa, na vila do nível dele
      const def = L?.def, M = !def && this.moradiaAmiga(j), x = def ? casaX0(def) + this.AMIGA.porta[0] : M ? M.x : this.mapa.nascimento.x + 2, z = def ? casaZ0(def) + this.AMIGA.porta[1] : M ? M.z : this.mapa.nascimento.z + 2;
      Object.assign(j, { x, z, y: this.terreno.altura(x, z), ry: Math.PI, chao: true });
      this.amiga = j;
      this.amigaDono = null;
    }
    if (this.semLider) { this.semLider = false; return; } // recruta com o líder fora: só ganha corpo (ninguém acompanha)
    // André 2026-11-15: com ou sem chave, todo mundo toca nele e vê Mensagem/Time (a chave só troca a resposta pela IA).
    // Acompanhar quem chegou na hora de entrar: só quem tem a chave (sem chave, passa a acompanhar quando falar com ele)
    const outra = this.outraRaca(this.jogadores.get(donoId), this.amiga); // Chama x Geada (André 2026-11-18): da outra raça é "monstro", da mesma é igual ao Dario
    if (outra) fala = false;
    if (fala && !this.jogadores.has(this.amigaDono)) this.mudarDonoAmiga(donoId); // ninguém com ela: acompanha quem chegou
    if (outra) return; // da outra raça não vira amigo virtual de quem entrou
    this.evento({ t: 'amiga', para: donoId, id: this.AMIGA.id, nome: this.AMIGA.nome, papel: this.AMIGA.papel, lote: this.loteDaAmiga()?.def.id || null, segue: !!this.AMIGA.seguivel, ...(this.semTimeAmiga() ? { semTime: true } : {}) });
    this.avisarVirtuaisAmiga(); // ela aparece em "Amigos virtuais" (para todos; quem não tem chave vê o botão de ativar)
  },
  // ---------- vários amigos (André 2026-11-10: irmão e irmã com a chave de cada um) ----------
  // André 2026-11-14 ("qualquer um pode interagir, só que o único que tem resposta de IA sou eu"): todo jogador da sala
  // conversa (respostas prontas, das regras), chama para o time e troca. A resposta da IA é só de quem tem a chave
  // (amigaFalam: quem colou a chave Groq e as contas de teste), ver iaAmiga e server/index.js falarComAmigoIa.
  // recruta de jogador com o modo soldado: obedece sempre ao líder (André 2026-11-22)
  // (o horário de sair e a desculpa de poção eram só de alguns tipos: saíram na varredura de 2026-12-02, regra única)
  soldadoAmiga() { return NPC_SOLDADO.ligado && !!this.AMIGA.recruta && !this.AMIGA.clanpc; },
  // André 2026-11-25 (o Dario topou depois de um "por favor": "não no mesmo time"): com o soldado, quem não é recruta de
  // quem chama nunca entra no time dele. Nem com "por favor" (apelo), combinado, chamado, "posso ir com você?" ou a etapa
  // de time da história (essa se faz com um recruta, um amigo ou sozinho: timeSozinho). Vale para quem é de clã bot (o
  // líder, os membros fixos e os recrutas dele); quem não é de clã nenhum segue como antes. Devolve o motivo da recusa
  // ('lider' ou 'cla') ou '' (segue o caminho de sempre: vontadeAmiga, que só dá p 1 ao líder do recruta).
  foraDoTimeAmiga(j) {
    const A = this.AMIGA;
    if (!NPC_SOLDADO.ligado || (A.recruta && !A.clanpc && j?.conta === A.lider)) return '';
    // ele se ofereceu para a missão dela (André 2026-11-21, "eu poder me oferecer pra ajudar"): ela chama ele para o time
    // dela durante a ajuda, como era antes desta regra
    const MJ = this.amiga?.ia?.missaoJunto; if (j && MJ?.id === j.id && !(this.tempo > MJ.ate)) return '';
    const m = this.motivoSoldadoAmiga(); if (m === 'ocupada') return '';
    // André 2026-11-27 ("dar time pros líderes de clã da mesma raça ... o Dário, se ele tiver afim"): o líder de clã bot
    // topa pela regra de liderTopaTimeAmiga (shared/time-clas.js); os membros dele seguem fora (vêm com ele, escolta)
    if (m === 'lider') return this.liderTopaTimeAmiga(j);
    return m;
  },
  // André 2026-11-25 ("era mais fácil só remover o botão de convite do Dario"; a aliança da Chama vem depois): líder de
  // clã bot não mostra convite para o time (botão no cartão, Time na lista de amigos, "Entra no meu time?"). Quem pedir
  // pelo chat ouve a recusa de foraDoTimeAmiga
  // André 2026-11-27: com TIME.liderBot o botão volta (o líder decide pela regra; a recusa diz o motivo)
  semTimeAmiga() { return !!NPC_SOLDADO.ligado && !TIME.liderBot && this.motivoSoldadoAmiga() === 'lider'; },
  // líder de clã bot (Dario, Gael, Kael, Varek), membro de clã bot (recruta dele ou membro fixo) ou outro
  motivoSoldadoAmiga() { const C = this.claBotAmiga(); return !C ? 'ocupada' : C.lider === this.AMIGA.id ? 'lider' : 'cla'; },
  // o clã bot de quem fala: o que ele lidera, o do recruta (clanpc) ou o dos membros fixos (fora do clã depois do reset: nenhum)
  claBotAmiga() {
    const A = this.AMIGA;
    return CLAS_NPC.find((C) => C.lider === A.id) || (A.clanpc && CLAS_NPC.find((C) => C.id === A.clanpc))
      || CLAS_NPC.find((C) => C.membros.includes(A.id) && !this.fixoForaNpc?.(A.id)) || null;
  },
  // a fala de recusa com o nome do clã no lugar de {cla}. Recruta de clã bot, Kael e Varek guardam em AMIGA.falas só o nome
  // de quem copiam as falas da guerra (FALAS_GUERRA): aí valem as da Cecília ou do Dario, pelo gênero, como na criação deles
  falaRecusaAmiga(motivo) {
    if (String(motivo).startsWith('aj:')) return `Sem acordo ainda. ${String(motivo).slice(3)}.`; // diplomacia (André 2026-12-04)
    const F = this.AMIGA.falas?.recusa ? this.AMIGA.falas : (this.AMIGA.genero === 'm' ? DARIO_DEF : CECILIA_DEF).falas;
    return (F.recusa[motivo] || F.recusa.vontade).replace(/\{cla\}/g, this.claBotAmiga()?.n || 'meu clã');
  },
  // o aviso do botão Time (o botão não fala no chat, André 2026-11-13) com o motivo; na etapa de time da história, diz o que fazer
  avisoForaDoTimeAmiga(motivo, j) {
    if (String(motivo).startsWith('aj:')) return String(motivo).slice(3); // diplomacia: o aviso da reputação/Favor
    const n = this.AMIGA.nome, C = this.claBotAmiga();
    const t = motivo === 'semCla' && C ? `${n} só faz time com líder de clã. Funda o seu clã primeiro`
      : motivo === 'base' && C ? `${n} está defendendo a base do clã ${C.n} agora. Chame daqui a pouco`
      : motivo === 'outraRaca' ? `${n} não faz time com a outra raça`
      : motivo === 'lider' && C ? `${n} é líder do clã ${C.n} e não entra no time de ninguém`
      : motivo === 'cla' && C ? `${n} é do clã ${C.n} e só anda com o clã ${this.AMIGA.genero === 'm' ? 'dele' : 'dela'}` : `${n} recusou o convite para o time`;
    return j && !j.bot && j.prog && etapaAtual(j.prog)?.ev === 'time' ? `${t}. Para a missão, chame um recruta seu ou um amigo` : t;
  },
  podeAmiga(id) { const j = id != null && this.jogadores.get(id); return !!this.amiga && !!j && !j.bot && (!this.AMIGA.recruta || !!this.AMIGA.clanpc || j.conta === this.AMIGA.lider); }, // recruta: só o líder
  // André 2026-11-19: a IA vale para todo jogador (sem precisar de chave própria), só nos da Chama (a Geada é só código)
  iaAmiga(id) { return IA_CONVERSA.ligada && !!this.amiga && (IA_CONVERSA.quem.includes(this.AMIGA.id) || (!!this.AMIGA.recruta && !this.AMIGA.clanpc)) && id != null && this.podeAmiga(id); },
  // ocupada com quem ela acompanha agora: no time dele, coletando junto, trocando ou indo até ele
  ocupadaAmiga() {
    const a = this.amiga, dono = this.jogadores.get(this.amigaDono); if (!a || !dono) return false;
    return !!((a.time && a.time.membros.includes(dono.id)) || a.ia.atividade || a.troca || (a.ia.vir && a.ia.vir.ate > this.tempo));
  },
  // quem fala com ela passa a ser acompanhado, se ela estiver livre. false = está com outro amigo
  trocarDonoAmiga(id) {
    if (!this.podeAmiga(id) || !this.jogadores.has(id)) return false;
    if (id === this.amigaDono) return true;
    if (this.ocupadaAmiga()) return false;
    this.mudarDonoAmiga(id);
    return true;
  },
  // ---------- amizade conquistada (André 2026-11-16) ----------
  // "Eu queria ter que adicionar ele na lista de amigos, não que ele aparecesse na minha lista como já aparece... se eles
  // não quiserem, eles vivem a vida deles e eu chamo quando precisa". Ela só entra na lista (Amigos virtuais, com o ♥ da
  // amizade) depois que a pessoa pede (tocando nela ou pela busca do nome) e ela aceita. Pode recusar: ocupada (caçando
  // longe, lutando, com outra pessoa) diz para pedir depois; sem conhecer a pessoa, às vezes quer conversar antes.
  // soldado (André 2026-11-22): recruta do jogador só com o líder dele; os outros, todo mundo da raça (conversar)
  ehAmigoAmiga(j) { if (NPC_SOLDADO.ligado && j && !j.bot && this.amiga) return this.AMIGA.recruta && !this.AMIGA.clanpc ? j.conta === this.AMIGA.lider : !this.outraRaca(j, this.amiga); return !!(j && this.amiga?.amigosDe?.[j.conta]); }, // soldado: todo mundo da raça dele
  pedidoAmizadeAmiga(id, viaChat = false) {
    const a = this.amiga, j = this.jogadores.get(id), P = this.AMIGA.amigoLista; if (!a || !j || j.bot || !j.conta) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto }), nome = this.AMIGA.nome;
    if (!this.amigoBotOk(this, j)) return aviso(`${nome} não é líder de clã: só dá para adicionar líder de clã`); // AMIGOS.soLideres (André 2026-11-23)
    if (this.ehAmigoAmiga(j)) return aviso(`${nome} já é seu amigo`);
    if ((a.ia.amigoNao?.[j.conta] || 0) > this.tempo) return aviso(`${nome} pediu para você esperar um pouco`);
    const fala = (t) => (viaChat ? this.dizerAmiga(t, false, id) : this.evento({ t: 'fala', para: id, npc: this.AMIGA.id, texto: `${nome}: ${t}` }));
    const nao = (t, s) => { (a.ia.amigoNao ||= {})[j.conta] = this.tempo + s; fala(t); };
    // ocupada: caçando sozinha, lutando, no time de outra pessoa ou caída
    const lutando = a.ia.cer?.alvo || (a.ia.av && a.ia.av.fase === 'cacar'), outro = a.time && a.time !== j.time;
    if (a.morto || lutando || outro) return nao(sorteia(P.ocupada).replace('{o}', this.AMIGA.genero === 'm' ? 'o' : 'a'), P.esperaOcupada);
    const amz = this.amizadeAmiga(j), chance = Math.min(1, P.base + amz * P.porAmizade);
    if (Math.random() >= chance) return nao(sorteia(P.antes), P.esperaRecusa);
    (a.amigosDe ||= {})[j.conta] = 1;
    this.guardarAmiga();
    fala(sorteia(P.aceita));
    aviso(`${nome} agora é seu amigo!`);
    this.enviarAmigos(j);
  },
  desfazerAmizadeAmiga(j) {
    const a = this.amiga; if (!a || !this.ehAmigoAmiga(j)) return false;
    delete a.amigosDe[j.conta]; this.guardarAmiga(); return true;
  },
  // a amizade de cada conta (a de quem ela acompanha fica em a.amizade, que o resto do código já usa)
  amizadeAmiga(j) {
    const a = this.amiga; if (!a || !j) return 0;
    if (j.conta === a.donoConta) return a.amizade | 0;
    if (a.amizades?.[j.conta] != null) return a.amizades[j.conta] | 0;
    return a.amizadeAntiga != null && j.testador ? a.amizadeAntiga | 0 : 0;
  },
  // (André 2026-12-14: o ganho de amizade e o aviso '+1' foram removidos; só existe reputação com líderes de clãs aliados)
  mudarDonoAmiga(id) {
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j) return;
    const amizade = this.amizadeAmiga(j);
    if (a.donoConta) a.amizades[a.donoConta] = a.amizade | 0;
    if (j.testador) a.amizadeAntiga = null; // a amizade antiga (do André) agora é dele, por conta
    a.donoConta = j.conta; a.amizade = amizade;
    this.amigaDono = id;
    Object.assign(a.ia, { chamado: null, vir: null, combinado: 0, recusaAte: 0, reserva: null, chamaEm: null }); // o combinado era com o outro
  },
  avisarVirtuaisAmiga() { for (const o of this.jogadores.values()) if (!o.bot && o.amigos) this.enviarAmigos(o); },
  // o dono saiu: ela guarda o que tem e sai junto (parada, sem gastar servidor)
  amigaSair(donoId, forcar = false) {
    if (!this.amiga) return;
    if (this.AMIGA.recruta && !this.AMIGA.clanpc) { // recruta do clã (shared/cla.js): sai junto com o líder (ou dispensado), nunca fica sem ele
      // fica no mundo enquanto tiver jogador online, com ou sem o líder (André 2026-11-23: "todos iguais"); sai com o último
      if (!forcar && this.genteOnline(donoId)) return; // painel do clã aberto também segura (André 2026-11-24)
      if (!forcar) this.foraDesde = Date.now(); // ficou sem o líder e saiu com o servidor vazio: o tempo fora (shared/cla.js foraRecrutas) conta daqui
      this.amigaFalam?.clear();
      if (this.amiga.ia?.atividade) this.fimAtividadeAmiga(this.amiga, false);
      if (this.amiga.time) this.sairDoTime(this.amiga, `${this.AMIGA.nome} saiu do jogo`);
      this.guardarAmiga();
      this.jogadores.delete(this.amiga.id);
      this.amiga = null; this.amigaDono = null;
      return;
    }
    { const sai = this.jogadores.get(donoId); if (sai) this.diarioAmiga(sai.conta); } // quem saiu: o diário da conversa de hoje
    if (donoId != null) this.amigaFalam?.delete(donoId);
    // André 2026-11-11: ele vive no mundo enquanto tiver gente na sala (com ou sem chave); só sai com o último jogador
    const fica = this.genteOnline(donoId); // jogador ou painel do clã aberto (André 2026-11-24)
    if (fica && donoId != null && donoId !== this.amigaDono) return this.avisarVirtuaisAmiga(); // saiu outro: ela fica com quem está
    const prox = [...(this.amigaFalam || [])].find((k) => k !== donoId && this.jogadores.has(k));
    if (prox) { // quem ela acompanhava saiu, mas tem outro amigo com chave aqui: ela fica e passa a acompanhar ele
      const a = this.amiga;
      if (a.ia.atividade) this.fimAtividadeAmiga(a, true);
      if (a.time) this.sairDoTime(a, `${this.AMIGA.nome} saiu do time`);
      a.ia.fase = 'pensar'; a.ia.chatFila = (a.ia.chatFila || []).filter((e) => e.para !== donoId);
      this.mudarDonoAmiga(prox);
      this.guardarAmiga();
      return this.avisarVirtuaisAmiga();
    }
    // saiu do jogo com ela no time e não tem outro amigo para ela acompanhar: fica no time esperando a volta dele
    // (TIME.ausencia, André 2026-11-30); o prazo acabando, expirarAusente chama este amigaSair de novo
    { const sai = this.jogadores.get(donoId); if (fica && this.amiga.time && sai && this.amiga.time === sai.time && this.vaiEsperarNoTime?.(sai)) return this.avisarVirtuaisAmiga(); }
    if (fica) { // ninguém com chave por aqui: segue a vida dele sozinho (caça, vila), sem dono
      const a = this.amiga;
      if (a.ia.atividade) this.fimAtividadeAmiga(a, true);
      if (a.time) this.sairDoTime(a, `${this.AMIGA.nome} saiu do time`);
      if (a.donoConta) a.amizades[a.donoConta] = a.amizade | 0;
      a.donoConta = null; a.amizade = 0; this.amigaDono = null;
      Object.assign(a.ia, { chamado: null, vir: null, combinado: 0, reserva: null, chamaEm: null, fase: 'pensar' });
      a.ia.chatFila = (a.ia.chatFila || []).filter((e) => e.para !== donoId);
      this.guardarAmiga();
      return this.avisarVirtuaisAmiga();
    }
    this.amigaFalam?.clear();
    if (this.amiga.time) this.sairDoTime(this.amiga, `${this.AMIGA.nome} saiu do jogo`);
    this.guardarAmiga();
    this.jogadores.delete(this.amiga.id);
    this.amiga = null; this.amigaDono = null;
  },
  ehAmiga(o) { return !!o?.bot; },
  // ---------- o terreno dela ----------
  // o terreno da Cecília; com criar, procura um lugar livre nas Terras da Estrada perto da entrada e reserva no banco
  // André 2026-11-22 ("Não vai existir mais casa de bot nenhum... todo mundo vai ter uma base"): a casa da Cecília e do
  // Dario fica no lote deles na base do clã (shared/base.js); sem base ainda, ficam sem casa (moram na vila).
  loteDaAmiga(criar = false) {
    // André 2026-11-23 ("quero que todos sejam"): todo bot com lote na base do clã (líder, membros, recrutas dele e dos
    // clãs bot) constrói a casa e o baú lá, como a Cecília; o aventureiro sem clã continua sem casa (NPC_CASA_BASE)
    if (!this.AMIGA.terreno && !(NPC_CASA_BASE.ligado && this.fazTarefasDef())) return null; // aventureiro sem casa (André 2026-11-11): mora na vila do nível dele
    const conta = this.AMIGA.conta; // uma vez: no bot cada this.AMIGA passa pela janela dele (amiga.js contextoDeAmigo)
    for (const L of this.lotes.values()) if (L.dono === conta && L.def.baseK) return L;
    if (!criar) return null;
    const id = this.AMIGA.id;
    for (const B of Object.values(this.basesCla || {})) {
      const i = B.dono === 'npc:' + id ? 1 : +(Object.keys(B.donos || {}).find((k) => B.donos[k].id === id) || 0);
      if (!i) continue;
      const L = this.loteDaBase?.(B, i, this.AMIGA.conta, this.AMIGA.nome);
      if (L) this.avisarLote(L);
      return L || null;
    }
    return null;
  },
  // faz missão da história e diária (André 2026-11-16/21/23): quem tem casa (Cecília, Dario, Lia), a Geada e todo recruta
  fazTarefasDef() { return !!(this.AMIGA.terreno || this.AMIGA.rival || (NPC_CASA_BASE.ligado && this.AMIGA.recruta)); },
  // guarda o progresso dela dentro do terreno (vai para o banco em lotesParaSalvar)
  guardarAmiga() {
    const j = this.amiga; if (!j) return;
    // remando: o barquinho está fora da mochila (tirarVeiculo). Gravado assim, quem saía do mundo no barco (o líder deslogou,
    // o servidor reiniciou no merge) voltava SEM o barquinho (André 2026-12-09: "eles tinham um barquinho sim"). Marca que ele
    // está fora (prog.barcoFora, o mesmo do jogador com a mochila cheia): volta para a mochila quando ele estiver fora do barco
    if (j.veiculo === 'barquinho' && contar(j.prog.mochila, 'barquinho') < 1) j.prog.barcoFora = 1;
    const amizades = { ...(j.amizades || {}) }; if (j.donoConta) amizades[j.donoConta] = j.amizade | 0;
    const dados = { t: Date.now(), prog: j.prog, amizade: j.amizade | 0, amizades, amizadeDia: j.amizadeDia || {}, amigosDe: j.amigosDe || {}, grind: j.grind || null, missaoDia: j.missaoDia || null, evolucao: j.evolucao || [], ...(this.fazTarefasDef() ? { histReal: 1 } : {}), ...(j.amizadeAntiga != null ? { antiga: j.amizadeAntiga } : {}), guerra: j.guerraMem || {}, leilao: j.leilaoBot || null, ...(j.desistiu?.length ? { desistiu: regioesValidasBot(j.desistiu) } : {}), memorias: j.memorias || {}, fatos: j.fatos || {}, semIa: j.semIa || {}, conversas: this.conversasParaSalvarAmiga(j), registro: j.registro || {}, regras: j.regras || {}, dicas: j.dicas || [], licoes: j.licoes || {}, gostos: j.gostos || {}, pedido: j.pedido || null, justa: 1, ...(j.zerado ? { zerado: 1 } : {}), ...(this.AMIGA.recomeco ? { recomeco: this.AMIGA.recomeco } : {}), ...(this.AMIGA.recomecoJogo ? { recomecoJogo: this.AMIGA.recomecoJogo } : {}), ...(j.amigaAntesJogo ? { antesJogo: j.amigaAntesJogo } : {}), ...(j.amigaAntes ? { antes: j.amigaAntes } : {}) };
    (this.npcSalvos ||= new Map()).set(this.AMIGA.id, dados); (this.npcsMudados ||= new Set()).add(this.AMIGA.id); // tabela mundo do banco (todos, desde 2026-11-22)
  },
  // ---------- a cabeça dela (a cada passo da simulação) ----------
  // Em volta da cabeça: confere se o passo anterior saiu do lugar (André 2026-11-12: "ficam caminhando sem sair do lugar
  // o tempo todo, batendo na parede lá da casa deles... ou ficam parados, ou ficam andando de verdade"). AMIGA.parede.
  passoAmiga(dt) {
    this.dtAmiga = dt;
    if (this.passoLogAmiga()) return; // a IA do dia acabou: despede, desloga e volta depois (André 2026-11-19)
    const j = this.amiga; if (!j) return;
    this.paredeAmiga(j, dt);
    this.barcoEmTerraAmiga(j, dt);
    this.destravaAmiga(j);
    j.ia.mira = null; j.ia.naEstrada = false;
    this.cabecaAmiga(dt);
    const ia = j.ia, e = j.entrada, dv = ia.desvioParede;
    if (!ia.portao) this.portaCasaAmiga(j); // dentro da casa dele, indo para fora: pela porta
    if (!ia.portao) this.muroBaseAmiga(j);
    if (ia.portao && this.portaoBaseAmiga(j)) return; // saindo ou entrando na base do clã pelo portão (muroBaseAmiga)
    if (ia.contorno && e && Math.hypot(e.mx, e.mz) > 0.15 && this.seguirContornoAmiga(j)) return; // contornando o obstáculo (BOT_CONTORNO)
    if (dv && this.tempo < dv.ate && e && Math.hypot(e.mx, e.mz) > 0.15) { // desviando: anda de lado (um pouco para a frente)
      let mx = e.mx * 0.3 + e.mz * dv.lado, mz = e.mz * 0.3 - e.mx * dv.lado; const n = Math.hypot(mx, mz) || 1;
      j.entrada = { mx: mx / n, mz: mz / n, correr: e.correr };
    }
  },
  // DESTRAVA (regra única, shared/regra-bot.js BOT_DESTRAVA): querendo andar e sem sair de um círculo de 2,5 m por 15 s,
  // aparece até 5 m adiante num ponto livre e segue o que estava fazendo
  destravaAmiga(j) {
    const ia = j.ia, e = j.entrada, Q = BOT_DESTRAVA;
    const quer = e && Math.hypot(e.mx, e.mz) > 0.15 && !j.morto && !j.veiculo && !j.esc && !j.troca && !j.pvp && !j.duelo && !(j.trava > 0) && !j.arrancada && !j.criando;
    const A = ia.destrava;
    if (!quer) { if (A && this.tempo - A.t > 2) ia.destrava = null; return; } // parado de propósito (conversando, plantando): zera
    // a conta é do saldo: onde estava há 15 s e onde está agora (indo e voltando na cerca montado também é estar preso)
    if (!A) { ia.destrava = { x: j.x, z: j.z, t: this.tempo }; return; }
    if (this.tempo - A.t < Q.seg) return;
    ia.destrava = { x: j.x, z: j.z, t: this.tempo };
    // indo e voltando num trecho maior que o círculo (simulação 2026-12-03: Thorvald 13 h entre 537 e 548, ao pé de um barranco):
    // numa viagem, em BOT_DESTRAVA.semAvanco s sem chegar BOT_DESTRAVA.avanco m mais perto do fim, também conta como preso
    const vv = ia.viagem, dFim = vv?.rota ? Math.hypot(vv.fx - j.x, vv.fz - j.z) : null;
    let semAvanco = false;
    if (dFim == null) ia.avanco = null;
    else if (!ia.avanco || ia.avanco.fx !== vv.fx || ia.avanco.fz !== vv.fz || dFim < ia.avanco.d - Q.avanco) ia.avanco = { d: dFim, t: this.tempo, fx: vv.fx, fz: vv.fz };
    else if (this.tempo - ia.avanco.t >= Q.semAvanco) { semAvanco = true; ia.avanco = { d: dFim, t: this.tempo, fx: vv.fx, fz: vv.fz }; }
    if (!semAvanco && Math.hypot(j.x - A.x, j.z - A.z) > Q.raio) return; // andou: segue
    if (this.inimigosDe?.(j)?.some((o) => !o.morto && Math.hypot(o.x - j.x, o.z - j.z) < Q.luta)) return; // lutando
    // o ponto da rota é um barranco mais alto que o degrau (o ponto livre abaixo só aceita até 3 m de descida e nada de subida
    // alta): sobe com o degrauAmiga, que olha o lugar na altura de lá
    // debaixo da terra (gruta, dungeon) não tem barranco para subir: o chão "30 m acima" é a superfície, e o pulo jogava o bot
    // lá em cima (2026-12-05, simulação: o Dario na Toca dos Velados com a missão de Dungeon saiu da corrida pela rocha)
    { const w = vv?.rota?.[vv.i]; if (w && !this.naCaverna?.(j) && this.terreno.altura(w.x, w.z, j.y + 30) - j.y > Q.degrauAlto) {
      // o "barranco" é um prédio em cima da estrada: dá a volta andando até o ponto da rota no chão; morro de verdade: sobe
      const q = this.pontoNoChaoViagemAmiga(j, vv);
      if (q && this.contornoAmiga(j, q.w)) { vv.i = q.k; ia.destrava = { x: j.x, z: j.z, t: this.tempo }; return; }
      if (this.degrauAmiga(j, w)) { ia.destrava = { x: j.x, z: j.z, t: this.tempo }; return; } } }
    // para o lado do destino: o ponto do portão, da rota, da mira, da viagem; sem nenhum, para onde ele está tentando andar
    const v = ia.viagem, vw = v?.rota?.[v.i];
    const alvo = ia.portao?.[0] || (ia.fase === 'andar' && !v && !ia.av && ia.rota?.[0]) || ia.mira || (vw && Number.isFinite(vw.x) ? vw : null); // "andar" pela estrada: o ponto da viagem (muroBaseAmiga)
    if (alvo && Math.hypot(alvo.x - j.x, alvo.z - j.z) < Q.raio + 0.5) return; // já está no ponto (encostado no carrinho, no baú, no dono)
    if (this.todos?.().some((o) => o !== j && !o.morto && Math.hypot(o.x - j.x, o.z - j.z) < 1.5)) return; // gente colada nele: não é parede
    const dx = alvo ? alvo.x - j.x : e.mx, dz = alvo ? alvo.z - j.z : e.mz;
    const naAgua = fundoAgua(j.x, j.z) > AGUA.peito - 0.3;
    // nunca atravessa a paliçada ou o muro de uma base: do lado de fora fica fora, de dentro fica dentro (para sair, o portão)
    const bases = Object.values(this.basesCla || {}).map((B) => { const D = this.cercadaAmiga(B) && this.basesDesenho?.[B.k]; return D && { x: B.x, z: B.z, h: D.centro / 2 }; }).filter(Boolean);
    const lado = (x, z) => bases.map((b) => Math.abs(x - b.x) < b.h && Math.abs(z - b.z) < b.h ? 1 : 0).join('');
    const ladoJ = lado(j.x, j.z);
    const livre = (x, z) => this.livreParaHeroi(j, x, z) && (naAgua || fundoAgua(x, z) < AGUA.peito - 0.3) && this.terreno.altura(x, z, j.y) > j.y - 3 && lado(x, z) === ladoJ;
    if (this.contornoAmiga(j, alvo || { x: j.x + dx / (Math.hypot(dx, dz) || 1) * 15, z: j.z + dz / (Math.hypot(dx, dz) || 1) * 15 })) return; // antes de pular: dá a volta andando (BOT_CONTORNO)
    const p = pontoDestrava(livre, j.x, j.z, dx, dz); if (!p) return;
    this.teleRegAmiga(j, p, 'destrava 15 s'); this.teleportes = (this.teleportes | 0) + 1; this.destravas = (this.destravas | 0) + 1;
    j.montado = null; // desce do lobo: montado ele não pula a cerca nem sobe o degrau
    Object.assign(j, { x: p.x, z: p.z, y: this.terreno.altura(p.x, p.z, j.y + 1) });
    ia.destrava = { x: j.x, z: j.z, t: this.tempo }; ia.desvioParede = null; ia.parede = 0; ia.tentaParede = 0; ia.portaoPreso = 0; ia.portaoLonge = Infinity; ia.muroT = 0;
  },
  // DESTRAVA do degrau (regra única, BOT_DESTRAVA.degrau): a rota chegou ao último ponto e ele não sobe; aparece no ponto,
  // ou no lugar livre mais perto dele, se estiver a até BOT_DESTRAVA.degrau m e do mesmo lado do muro de qualquer base
  degrauAmiga(j, alvo) {
    if (!alvo || j.morto || j.veiculo || this.naCaverna?.(j)) return false; // debaixo da terra: nada de degrau (o chão de cima é a superfície)
    // longe (simulação 2026-12-03: Gael ao pé de um barranco de 9 m, a casa 80 m adiante no alto): sobe só o barranco que está
    // logo à frente, na linha até o alvo, nunca o caminho todo; sem degrau nos próximos 20 m, não pula
    const dd = Math.hypot(alvo.x - j.x, alvo.z - j.z);
    if (dd > BOT_DESTRAVA.degrau) {
      const ux = (alvo.x - j.x) / dd, uz = (alvo.z - j.z) / dd; let y0 = this.terreno.altura(j.x, j.z, j.y + 30), k = 0;
      for (let m = 1; m <= 20 && !k; m++) { const y = this.terreno.altura(j.x + ux * m, j.z + uz * m, j.y + 30); if (y - y0 > 1.2) k = m + 3; y0 = y; }
      if (!k) return false;
      alvo = { x: j.x + ux * k, z: j.z + uz * k };
    }
    const bases = Object.values(this.basesCla || {}).map((B) => { const D = this.cercadaAmiga(B) && this.basesDesenho?.[B.k]; return D && { x: B.x, z: B.z, h: D.centro / 2 }; }).filter(Boolean);
    const lado = (x, z) => bases.map((b) => Math.abs(x - b.x) < b.h && Math.abs(z - b.z) < b.h ? 1 : 0).join(''), ladoJ = lado(j.x, j.z);
    const livre = (x, z) => this.livreParaHeroi({ prog: j.prog, y: this.terreno.altura(x, z, j.y + 30) }, x, z) && lado(x, z) === ladoJ && fundoAgua(x, z) < AGUA.peito - 0.3;
    const q = livre(alvo.x, alvo.z) ? alvo : pontoDestrava(livre, alvo.x, alvo.z, j.x - alvo.x, j.z - alvo.z); if (!q) return false;
    this.teleRegAmiga(j, q, 'destrava: degrau'); this.teleportes = (this.teleportes | 0) + 1; this.destravas = (this.destravas | 0) + 1;
    j.montado = null; Object.assign(j, { x: q.x, z: q.z, y: this.terreno.altura(q.x, q.z, j.y + 30) });
    j.ia.destrava = { x: j.x, z: j.z, t: this.tempo };
    return true;
  },
  // barquinho em cima da terra (André 2026-12-03: o Bento Lobo "chegou de barco e entrou dentro do terreno e não sai"): no
  // barquinho o corpo fica na altura da água, e na margem que sobe ele afunda no barranco. 3 s encalhado (terra ou água rasa
  // embaixo, menos que o fundo do barquinho): guarda o barquinho e fica em pé no chão. Vale para todo bot (regra única)
  barcoEmTerraAmiga(j, dt) {
    const ia = j.ia;
    if (j.veiculo !== 'barquinho' || j.morto || fundoAgua(j.x, j.z) > (VEICULOS.barquinho.fundo || 0.35)) { ia.barcoTerra = 0; return; } // encalhado: água rasa demais para o barquinho
    if ((ia.barcoTerra = (ia.barcoTerra || 0) + (dt || 0)) < 3) return;
    ia.barcoTerra = 0; j.veiculo = null; devolverBarquinho(j.prog); j.progSujo = true;
    Object.assign(j, { y: this.terreno.altura(j.x, j.z, j.y + 3), vy: 0, chao: true });
  },
  // CONTORNO (regra única, shared/regra-bot.js BOT_CONTORNO; André 2026-12-23): olha o chão de agora em volta dele e acha
  // o caminho andando até o alvo. Não repete do mesmo lugar (2,5 m) em `espera`x10 s: aí vale o desvio e o destrava de antes
  contornoAmiga(j, alvo) {
    const ia = j.ia, R = BOT_CONTORNO, Q = BOT_DESTRAVA;
    if (!alvo || !Number.isFinite(alvo.x) || j.morto || j.veiculo || j.esc) return false;
    if (Math.hypot(alvo.x - j.x, alvo.z - j.z) < 1) return false;
    const U = ia.contornoDe; if (U && this.tempo - U.t < R.espera * 10 && Math.hypot(U.x - j.x, U.z - j.z) < Q.raio) return false;
    ia.contornoDe = { x: j.x, z: j.z, t: this.tempo };
    // o que tem de sólido em volta (círculos: paredes de peça, árvores, pedras, totens; o resto é chão alto no terreno)
    const raio = R.raio + 2, perto = new Set();
    for (const k of this.obstaculos) if (Math.abs(k.x - j.x) < raio && Math.abs(k.z - j.z) < raio) perto.add(k);
    for (let x = -raio; x <= raio; x += 12) for (let z = -raio; z <= raio; z += 12) for (const k of this.pertoNaMata(j.x + x, j.z + z)) perto.add(k);
    const sol = [...perto].filter((k) => !k.gente && !(k.veio && this.veioVazio(k.veio, j)));
    const naAgua = fundoAgua(j.x, j.z) > AGUA.peito - 0.3, T = this.terreno, y0 = j.y;
    const livre = (x, z) => {
      if (!dentroDoMapa(this.mapa, x, z, 2.2)) return null;
      if (j.prog && zonaFechadaEm(j.prog, x, z)) return null;
      if (!j.caverna && !j.corrida && this.alemDoSelo?.(x, z, y0)) return null;
      if (!naAgua && fundoAgua(x, z) > AGUA.peito - 0.3) return null;
      const h = T.altura(x, z, y0 + SUBIDA.degrau);
      for (const k of sol) if ((k.alto == null || h < k.alto - 0.05) && Math.hypot(x - k.x, z - k.z) < k.r + 0.4) return null;
      return h;
    };
    const sobe = (ha, hb) => hb - ha <= SUBIDA.degrau && ha - hb <= 3;
    // parede FINA (André 2026-12-23: bots presos no Armazém de uma cidade inimiga): as paredes dos prédios de entrar têm
    // 0,25 m e a grade do contorno anda de 1 m em 1 m, então a parede caía entre dois pontos e o caminho passava por dentro
    // dela (o bot empurrava a parede até o teleporte). Cada passo confere se cruza a caixa de alguma parede (conta exata,
    // no espaço da caixa) e o ponto colado numa parede custa mais (o caminho passa pelo meio da porta). Vale para toda
    // construção (prédio de entrar, casa, muro, peça de casa), seja qual for o tipo
    const cx = [];
    for (const r of T.solidos) {
      if (!r.casa || r.cel || r.piso || !(r.hw > 0) || Math.abs(r.x - j.x) > raio + r.R || Math.abs(r.z - j.z) > raio + r.R) continue;
      if (r.y1 + (r.sobe || 0) <= y0 + SUBIDA.degrau || r.base > y0 + 2) continue; // baixa (passa por cima) ou suspensa (passa por baixo)
      cx.push(r);
    }
    const finas = cx.filter((r) => Math.min(r.hw, r.hd) < R.passo); // só parede mais fina que o passo cabe entre dois pontos da grade
    const local = (r, x, z) => { const dx = x - r.x, dz = z - r.z; return [dx * r.cos - dz * r.sen, dx * r.sen + dz * r.cos]; };
    const parede = (xa, za, ha, xb, zb) => { // o segmento a-b cruza a caixa (Liang-Barsky no espaço dela)
      for (const r of finas) {
        if (r.y1 + (r.sobe || 0) - ha <= SUBIDA.degrau) continue;
        const [ax, az] = local(r, xa, za), [bx, bz] = local(r, xb, zb), dx = bx - ax, dz = bz - az;
        let t0 = 0, t1 = 1, fora = false;
        for (const [p, q] of [[-dx, ax + r.hw], [dx, r.hw - ax], [-dz, az + r.hd], [dz, r.hd - az]]) {
          if (p === 0) { if (q < 0) { fora = true; break; } continue; }
          const t = q / p; if (p < 0) { if (t > t1) { fora = true; break; } if (t > t0) t0 = t; } else { if (t < t0) { fora = true; break; } if (t < t1) t1 = t; }
        }
        if (!fora && t0 <= t1) return true;
      }
      return false;
    };
    const rente = (x, z, h) => {
      for (const r of cx) {
        if (r.y1 + (r.sobe || 0) - h <= SUBIDA.degrau) continue;
        const [lx, lz] = local(r, x, z); if (Math.abs(lx) < r.hw + R.folga && Math.abs(lz) < r.hd + R.folga) return true;
      }
      return false;
    };
    const pts = contornoBot({ x: j.x, z: j.z, y: j.y }, alvo, livre, sobe, R, parede, rente);
    if (!pts) return false;
    j.montado = null; // a pé: passo curto, cabe na volta da quina
    ia.contorno = { pts, i: 0, ate: this.tempo + pts.length * R.porPonto * 3 + 3, ax: alvo.x, az: alvo.z };
    this.contornos = (this.contornos | 0) + 1;
    return true;
  },
  // o primeiro ponto da rota (a partir do da vez) a 3 m ou mais dele, ainda dentro da grade do contorno, que fica no chão:
  // nem em cima de prédio, muro, peça ou pedra (o chão ali é o relevo). null: nenhum (morro de verdade ou longe demais)
  pontoNoChaoViagemAmiga(j, v) {
    const P = v?.rota, T = this.terreno; if (!P) return null;
    for (let k = v.i; k < P.length; k++) {
      const w = P[k]; if (!w || !Number.isFinite(w.x)) return null;
      const d = Math.hypot(w.x - j.x, w.z - j.z); if (d > BOT_CONTORNO.raio - 2) return null;
      if (d >= 3 && T.altura(w.x, w.z, j.y + 30) - chaoDoRelevo(w.x, w.z) <= SUBIDA.degrau) return { k, w };
    }
    return null;
  },
  // anda pelos pontos do contorno (por cima da direção que a cabeça escolheu); acabou, venceu o tempo ou o alvo mudou: larga
  seguirContornoAmiga(j) {
    const ia = j.ia, C = ia.contorno, e = j.entrada;
    if (this.tempo > C.ate || j.morto || j.veiculo) { ia.contorno = null; return false; }
    let p = C.pts[C.i];
    while (p && Math.hypot(p.x - j.x, p.z - j.z) < BOT_CONTORNO.chega) p = C.pts[++C.i];
    if (!p) { ia.contorno = null; return false; }
    // a cabeça mudou de ideia (outro alvo, bem para outro lado): larga o contorno
    const n = Math.hypot(e.mx, e.mz) || 1, ax = C.ax - j.x, az = C.az - j.z, an = Math.hypot(ax, az) || 1;
    if ((e.mx * ax + e.mz * az) / n / an < -0.2) { ia.contorno = null; return false; }
    const dx = p.x - j.x, dz = p.z - j.z, d = Math.hypot(dx, dz) || 1;
    j.entrada = { mx: dx / d, mz: dz / d, correr: e.correr };
    return true;
  },
  // registra o teleporte (relatório das 9h, regra-bot.js registrarTeleporte): quem, de onde, para onde, por quê e o que travou
  teleRegAmiga(j, para, motivo) {
    try { registrarTeleporte({ bot: this.AMIGA.nome || this.AMIGA.id, x: j.x, z: j.z, para, motivo, obst: this.obstaculoAmiga(j, para) }); } catch { /* o registro nunca para o bot */ }
  },
  // o que tem ali: a cerca/muro de uma base de clã, uma peça sólida (pedra, casa, castelo), morro, água ou nada visível
  obstaculoAmiga(j, para) {
    for (const B of Object.values(this.basesCla || {})) {
      const D = this.basesDesenho?.[B.k]; if (!D) continue; const hc = D.centro / 2;
      if (Math.abs(j.x - B.x) < hc + 3 && Math.abs(j.z - B.z) < hc + 3) {
        const dentro = Math.abs(j.x - B.x) < hc - 1.5 && Math.abs(j.z - B.z) < hc - 1.5;
        return `base ${B.n || B.k} (${dentro ? 'dentro' : B.muro ? 'muro' : this.cercadaAmiga(B) ? 'cerca' : 'borda'})`;
      }
    }
    if (fundoAgua(j.x, j.z) > AGUA.peito - 0.3) return 'água';
    const e = j.entrada, dx = para ? para.x - j.x : e?.mx || 0, dz = para ? para.z - j.z : e?.mz || 0, n = Math.hypot(dx, dz);
    if (!n) return 'parado';
    const ax = j.x + dx / n * 1.2, az = j.z + dz / n * 1.2, T = this.terreno, h = T.altura(ax, az, j.y);
    if (h > j.y + SUBIDA.degrau) return T.rochaEm?.(ax, az, j.y) ? 'pedra/peça alta' : 'morro/barranco';
    if (!this.livreParaHeroi(j, ax, az)) return 'árvore/casa/obstáculo';
    return 'sem obstáculo à vista';
  },
  // quer andar e não sai do lugar (parede, cerca, pedra): larga o passeio, desvia ou, no último caso, aparece no ponto
  paredeAmiga(j, dt) {
    const ia = j.ia, P = this.AMIGA.parede, e = j.entrada, u = ia.passoAntes;
    ia.passoAntes = { x: j.x, z: j.z };
    const m = e ? Math.hypot(e.mx, e.mz) : 0;
    // na estrada o longeAmiga já desvia sozinho
    if (!P || !u || m <= 0.15 || ia.naEstrada || j.morto || j.esc || j.trava > 0 || j.arrancada || j.troca || !(dt > 0)) { ia.parede = 0; return; }
    const v = MONTARIAS[j.montado]?.correr || (e.correr ? HEROI.correr : HEROI.andar), andou = Math.hypot(j.x - u.x, j.z - u.z);
    if (andou >= v * Math.min(1, m) * dt * P.minimo) { ia.parede = Math.max(0, (ia.parede || 0) - dt); if (!ia.parede && this.tempo >= (ia.desvioParede?.ate || 0) + P.preso * 2) ia.tentaParede = 0; return; }
    if ((ia.parede = (ia.parede || 0) + dt) < P.preso) return;
    ia.parede = 0;
    const av = ia.av;
    if (av?.passeio) { av.passeio = null; this.pararAmiga(j); return; } // passeio à toa: fica parado e depois escolhe outro canto
    const alvo = ia.fase === 'andar' && !av && !ia.noTime ? ia.rota?.[0] : ia.mira;
    { const v = ia.viagem, vw = v?.rota?.[v.i], a = ia.portao?.[0] || alvo || (vw && Number.isFinite(vw.x) ? vw : null), n = Math.hypot(e.mx, e.mz) || 1;
      if (!j.veiculo && this.contornoAmiga(j, a || { x: j.x + e.mx / n * 15, z: j.z + e.mz / n * 15 })) { ia.desvioParede = null; return; } } // dá a volta no que tapa (prédio, muro, cerca, pedra), seja onde for
    if ((ia.tentaParede = (ia.tentaParede || 0) + 1) > P.desvios && !j.time && alvo && Math.hypot(alvo.x - j.x, alvo.z - j.z) < P.salto && !j.montado) {
      this.teleRegAmiga(j, alvo, 'parede'); this.teleportes = (this.teleportes | 0) + 1; ia.tentaParede = 0; ia.desvioParede = null;
      Object.assign(j, { x: alvo.x, z: alvo.z, y: this.terreno.altura(alvo.x, alvo.z) });
      if (ia.fase === 'andar' && !av && ia.rota?.[0] === alvo) { ia.rota.shift(); ia.preso = 0; ia.longe = Infinity; }
      return;
    }
    ia.desvioParede = { ate: this.tempo + P.desvio, lado: ia.desvioParede?.lado === 1 ? -1 : 1 };
  },
  // SAI DA CASA PELA PORTA (regra única; relatório das 9h de 2026-12-03, o ponto (700,180) com 31 teleportes: o Ulric, dentro
  // da casa da base dele depois de pôr a parede do fundo, saía direto para a caça, o Baú do Clã ou a estrada, empurrava a parede
  // e o destrava de 15 s o passava por ela; Thorvald, Sigrun e Moana iguais, cada um na casa dele). Dentro da casa e indo para
  // fora dela, por qualquer caminho (a rotina da casa, irPara, já usava a porta), sai primeiro pela porta e, com o destino atrás
  // da casa, dá a volta pelos cantos. Os pontos andam como os do portão da base (portaoBaseAmiga). Confere 2x por segundo
  portaCasaAmiga(j) {
    const ia = j.ia, e = j.entrada;
    if (this.tempo < (ia.casaT || 0) || !e || Math.hypot(e.mx, e.mz) < 0.15 || j.veiculo || (ia.fase === 'andar' && !ia.av)) return;
    ia.casaT = this.tempo + 0.5;
    const L = this.loteDaAmiga(); if (!L || !this.dentroDaCasa(L, j) || !L.pecas.some((p) => p.k === 'porta')) return;
    const v = ia.viagem, vw = v?.rota?.[v.i];
    const alvo = ia.mira || (vw && Number.isFinite(vw.x) ? vw : v && Number.isFinite(v.fx) ? { x: v.fx, z: v.fz } : { x: j.x + e.mx * 4, z: j.z + e.mz * 4 });
    if (this.dentroDaCasa(L, alvo)) return; // andando dentro de casa
    const [a0, b0, a1, b1] = this.AMIGA.dentro, x0 = casaX0(L.def), z0 = casaZ0(L.def), M = 0.9;
    // por dentro até a porta, a porta e 1,6 m para fora dela: só ali vira para o lado (rente à frente ficam o batente e a tocha)
    const [px, pz] = this.AMIGA.porta, fora = { x: x0 + px, z: z0 + pz + 1.6 }, pontos = [{ x: fora.x, z: z0 + pz - 1.8 }, { x: fora.x, z: z0 + pz }, fora];
    // a linha até o destino (os primeiros 20 m) passa rente à casa: vai pelo canto da frente do lado do destino (na linha do
    // ponto de fora) e, se ainda passa, pelo canto de trás do mesmo lado
    const corta = (de) => {
      const d = Math.hypot(alvo.x - de.x, alvo.z - de.z), n = Math.ceil(Math.min(d, 20) / 0.5), ux = (alvo.x - de.x) / (d || 1), uz = (alvo.z - de.z) / (d || 1);
      for (let k = 1; k < n; k++) { const x = de.x + ux * k * 0.5, z = de.z + uz * k * 0.5; if (x > x0 + a0 - 0.5 && x < x0 + a1 + 0.5 && z > z0 + b0 - 0.5 && z < z0 + b1 + 0.5) return true; }
      return false;
    };
    if (corta(fora)) {
      const lx = alvo.x < x0 + (a0 + a1) / 2 ? x0 + a0 - M : x0 + a1 + M, frente = { x: lx, z: fora.z };
      pontos.push(frente); if (corta(frente)) pontos.push({ x: lx, z: z0 + b0 - M });
    }
    j.montado = null; ia.portao = pontos; ia.portaoAte = this.tempo + 60; ia.portaoLonge = Infinity; ia.portaoPreso = 0; ia.desvioParede = null;
  },
  // a base do clã com muro (André 2026-12-01: "o Dário tá preso na minha muralha... pela cerca eles passavam, pela muralha não"; "é
  // melhor se eles sempre saírem pela porta principal, que é fixa"): indo para fora da base (ou de fora para dentro), passa
  // pelo portão principal (o meio do portão, de dentro para fora). Confere 1x por segundo
  muroBaseAmiga(j) {
    const ia = j.ia; if (this.tempo < (ia.muroT || 0) || j.veiculo) return; ia.muroT = this.tempo + 1;
    const e = j.entrada; if (!e || Math.hypot(e.mx, e.mz) < 0.15) return;
    // só perto de uma base fechada (até 30 m do muro/paliçada): de longe a viagem normal traz até aqui, e o portão nunca
    // vira um pulo de centenas de metros (André 2026-12-02: "não quero que eles saiam voando pelo mapa")
    if (!Object.values(this.basesCla || {}).some((B) => { const D = this.cercadaAmiga(B) && this.basesDesenho?.[B.k]; return D && Math.abs(j.x - B.x) < D.centro / 2 + 30 && Math.abs(j.z - B.z) < D.centro / 2 + 30; })) return;
    // o destino: a rota do "andar", o ponto do irDireto ou, indo longe pela estrada (longeAmiga, montado ou não), o ponto da
    // viagem (André 2026-12-02: "meus recrutas tentando entrar no meu clã para pegar os packs e não conseguem... esse muro"):
    // com o pack nas costas, carrinho a mais de 30 m, ele ia pela estrada sem mira e empacava no canto de dentro do muro
    const v = ia.viagem, vw = v?.rota?.[v.i];
    // no "andar" longe do ponto da rota (mais de AMIGA.viagem.estrada), o andarAmiga vai pela estrada (irLongeAmiga) e o passo
    // segue o ponto da viagem: o alvo é esse ponto, não o da rota (simulação de 2 h, 2026-12-04: o Ulric na estrada ao sul da
    // base dele, o portão mandava contornar a base rumo ao ponto da rota e a estrada o puxava de volta; "muro: rodando" 13 vezes)
    // com uma saída em andamento (ia.av: caça, coleta), quem anda é o passoSozinhoAmiga rumo à mira, e a rota do "andar" é a
    // velha (simulação 2026-12-04: o Pedro Rocha ao norte da base da Guarda da Chama indo caçar no norte, o portão mandava contornar
    // a base rumo ao ponto antigo da rota, ao sul; ele voltava para o norte e "muro: rodando" 99 vezes): o alvo é a mira
    const alvo = (ia.fase === 'andar' && !v && !ia.av && ia.rota?.[0]) || ia.mira || (vw && Number.isFinite(vw.x) ? vw : v && Number.isFinite(v.fx) ? { x: v.fx, z: v.fz } : null); if (!alvo) return;
    // só conta quem está mesmo dentro do muro (o portão de fora e a estrada colada nele ficam fora)
    // o alvo vale pela linha da paliçada (simulação 2026-12-03: a Olga Orvalho, dentro dos Corvos, indo a um ponto colado na
    // cerca por dentro, contava como "fora": saía pelo portão, voltava e aparecia no portão de novo, 527 vezes num dia)
    const dentro = (p, folga = 0.4) => { const b = this.saidaDaBase?.(p), B = b && this.basesCla?.[b.k], D = B && this.basesDesenho?.[B.k]; return B && D && Math.abs(p.x - B.x) < D.centro / 2 - folga && Math.abs(p.z - B.z) < D.centro / 2 - folga ? b : null; };
    const sai = dentro(j), entra = dentro(alvo, 0), murada = (b) => b && this.cercadaAmiga(this.basesCla?.[b.k]);
    // o salão (o castelo no Nv 6) é de entrar: paredes no fundo e dos lados, a porta (o vão) na frente, +z (shared/base.js)
    const noSalao = (S, p) => S && !S.fora && Math.abs(p.x - S.x) < S.w / 2 && Math.abs(p.z - S.z) < S.d / 2;
    // DENTRO do salão (relatório das 9h de 2026-12-04, teste parede-amigos: a Lia no canto de trás do castelo da Guarda da Chama,
    // 6,5 s empurrando a parede do lado rumo ao portão): sai primeiro pela porta do salão, um ponto 1,2 m para dentro e outro
    // 1,2 m para fora, do lado mais perto dele
    const portaSalao = (S, p) => {
      const zi = S.z + S.d / 2 - 1.2, zf = S.z + S.d / 2 + 1.2, a = Math.min(1.6, S.vao / 2 - 0.8), sg = p.x >= S.x ? 1 : -1;
      const fx = [sg, -sg, 0].map((k) => S.x + k * a).find((x) => this.livreParaHeroi(j, x, zi) && this.livreParaHeroi(j, x, zf)) ?? S.x + sg * a;
      return [{ x: fx, z: zi }, { x: fx, z: zf }];
    };
    // pelo portão principal (fixo, na frente: +z), um ponto 2,5 m para dentro e outro 2,5 m para fora; o salão (castelo) no
    // caminho até o portão: dá a volta por um dos lados dele primeiro (ou sai pela porta dele, se está lá dentro)
    const porta = (b, p) => {
      const B = this.basesCla[b.k], D = this.basesDesenho[B.k], hc = D.centro / 2, out = [];
      // o ponto de dentro do portão livre (simulação 2026-12-03: baú, forja ou bancada do clã bot em cima dele = "portão: ponto
      // tapado" 2.840 vezes em 4 dias): procura do lado e um pouco mais para dentro, nunca do outro lado da paliçada
      let dentro = { x: B.x + 0.8, z: B.z + hc - 2.5 };
      if (!this.livreParaHeroi(j, dentro.x, dentro.z)) for (const [ox, oz] of [[1, 0], [-1, 0], [0, -1], [2, 0], [-2, 0], [1, -1], [-1, -1], [0, -2], [2, -2], [-2, -2], [0, -3]]) { const q = { x: B.x + 0.8 + ox, z: B.z + hc - 2.5 + oz }; if (this.livreParaHeroi(j, q.x, q.z)) { dentro = q; break; } }
      const S = D.salao;
      if (noSalao(S, p)) { out.push(...portaSalao(S, p)); p = out[1]; }
      const cruza = S && !S.fora && Array.from({ length: 21 }, (_, i) => i / 20).some((t) => Math.abs(p.x + (dentro.x - p.x) * t - S.x) < S.w / 2 + 0.8 && Math.abs(p.z + (dentro.z - p.z) * t - S.z) < S.d / 2 + 0.8);
      // a volta pelo lado do salão passava em cima dos barris e dos caixotes dele (ficam a S.w/2 + 1,6 m do meio: a Lia 3,5 s
      // empurrando os caixotes do castelo, mesma simulação): passa 3 m para fora do salão, do mesmo lado, se ali está livre
      if (cruza) {
        const z0 = Math.min(p.z, S.z + S.d / 2), z1 = S.z + S.d / 2 + 2, sg = p.x >= S.x ? 1 : -1;
        const livre = (lx) => { if (Math.abs(lx - B.x) > hc - 1) return false; for (let z = z0; z <= z1 + 0.01; z += 1) for (const o of [-0.4, 0.4]) if (!this.livreParaHeroi(j, lx + o, z)) return false; return true; };
        const lx = [3, 2.4].map((m) => S.x + sg * (S.w / 2 + m)).find(livre) ?? S.x + sg * (S.w / 2 + 1.6);
        out.push({ x: lx, z: z0 }, { x: lx, z: z1 });
      }
      return [...out, dentro, { x: B.x + 0.8, z: B.z + hc + 2.5 }];
    };
    let pontos = murada(sai) && sai.k !== entra?.k ? porta(sai, j) : murada(entra) && entra.k !== sai?.k ? porta(entra, alvo).reverse() : null;
    // dentro do salão indo a um ponto fora dele, na mesma base (ou com o 1º ponto da estrada ainda dentro dela; mesma simulação:
    // a Lia montada no canto do castelo empurrando o fundo dele): só sai pela porta do salão, e daí segue como antes
    let soSalao = false;
    if (!pontos && sai) { const S = this.basesDesenho?.[this.basesCla?.[sai.k]?.k]?.salao; if (noSalao(S, j) && !noSalao(S, alvo)) { pontos = portaSalao(S, j); soSalao = true; } }
    // de fora: a base murada no meio do caminho (até o portão dela ou até o destino) contorna pelos cantos do muro
    const contorno = (de, para) => {
      for (const B of Object.values(this.basesCla || {})) {
        const D = this.cercadaAmiga(B) && this.basesDesenho?.[B.k]; if (!D) continue;
        const hc = D.centro / 2 + 2;
        // alvo (ou ponto de saída) colado no muro por fora, na faixa até 2 m dele (estrada, baú, waypoint): toda linha até ele
        // "cruzava" a base e o bot ficava dando volta nos cantos sem nunca chegar (André 2026-12-02: "eles não estão encostando no
        // muro, estão próximos... rodando"). Empurra o ponto para fora da faixa, no lado mais perto; o último pedaço é a pé
        const fora = (p) => { const dx = p.x - B.x, dz = p.z - B.z; if (Math.abs(dx) >= hc - 0.5 || Math.abs(dz) >= hc - 0.5) return p; return Math.abs(dx) >= Math.abs(dz) ? { x: B.x + Math.sign(dx || 1) * hc, z: p.z } : { x: p.x, z: B.z + Math.sign(dz || 1) * hc }; };
        if (!(Math.abs(para.x - B.x) < D.centro / 2 - 0.4 && Math.abs(para.z - B.z) < D.centro / 2 - 0.4)) para = fora(para);
        if (!(Math.abs(de.x - B.x) < D.centro / 2 - 0.4 && Math.abs(de.z - B.z) < D.centro / 2 - 0.4)) de = fora(de);
        const cruza = Array.from({ length: 31 }, (_, i) => i / 30).some((t) => Math.abs(de.x + (para.x - de.x) * t - B.x) < hc - 0.5 && Math.abs(de.z + (para.z - de.z) * t - B.z) < hc - 0.5);
        if (!cruza) continue;
        const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: B.x + a * hc, z: B.z + b * hc }));
        const lado = (q) => Math.sign((para.x - de.x) * (q.z - de.z) - (para.z - de.z) * (q.x - de.x));
        let melhor = null;
        for (const sg of [-1, 1]) { // o lado da linha com o menor caminho pelos cantos
          const cs = cantos.filter((q) => lado(q) === sg).sort((a, b) => Math.hypot(a.x - de.x, a.z - de.z) - Math.hypot(b.x - de.x, b.z - de.z));
          if (!cs.length) continue;
          let m = Math.hypot(cs[0].x - de.x, cs[0].z - de.z); for (let i = 1; i < cs.length; i++) m += Math.hypot(cs[i].x - cs[i - 1].x, cs[i].z - cs[i - 1].z);
          m += Math.hypot(para.x - cs[cs.length - 1].x, para.z - cs[cs.length - 1].z);
          if (!melhor || m < melhor.m) melhor = { m, cs };
        }
        return melhor ? melhor.cs : [];
      }
      return [];
    };
    if (soSalao) { /* só a porta do salão: o resto do caminho é dentro da base, sem contorno por fora */ }
    else if (pontos && !sai) pontos = [...contorno(j, pontos[0]), ...pontos]; // entrando: chega no portão por fora, sem cortar a base
    else if (pontos) pontos = [...pontos, ...contorno(pontos[pontos.length - 1], alvo)]; // saindo: do portão até o destino, por fora
    else if (!sai && !entra) { const c = contorno(j, alvo); if (c.length) pontos = c; }
    if (!pontos) return;
    // rodando em volta do muro (André 2026-12-02: "o Dário fica circulando o meu muro... como se tivesse travado"): o mesmo
    // contorno de novo e de novo sem chegar. Na 4ª volta em 3 min aparece no último ponto, como no fim dos 60 s do portão
    // conta só volta SEM avanço (simulação 2026-12-03: "muro: rodando" 8.645 vezes em 4 dias; sair pelo portão e contornar a base
    // já chamava isto 3 a 4 vezes num caminho bom): chegou 3 m mais perto do fim (ou trocou de destino) zera a conta
    const fim = pontos[pontos.length - 1], dFim = Math.hypot(alvo.x - j.x, alvo.z - j.z);
    if (!(this.tempo - (ia.muroV0 || -1e9) < 180) || !ia.muroA || Math.hypot(ia.muroA.x - alvo.x, ia.muroA.z - alvo.z) > 10 || dFim < ia.muroA.d - 3) { ia.muroV0 = this.tempo; ia.muroV = 0; ia.muroA = { x: alvo.x, z: alvo.z, d: dFim }; }
    if (fim && ++ia.muroV >= 4) { const f = pontos[pontos.length - 1];
      // já está no fim do caminho do portão (até 3 m): não é volta no muro, e aparecer 1 m adiante não resolve nada; larga o
      // portão por 10 s e deixa o passo normal (e a rede de 15 s) levar até o destino
      if (Math.hypot(f.x - j.x, f.z - j.z) < 3) { ia.muroV = 0; ia.muroV0 = this.tempo; ia.portao = null; ia.muroT = this.tempo + 10; return; }
      if (Math.hypot(f.x - j.x, f.z - j.z) > 15) { ia.muroV = 0; ia.muroV0 = this.tempo; ia.portao = null; ia.muroT = this.tempo + 20; return; } this.teleRegAmiga(j, f, 'muro: rodando'); this.teleportes = (this.teleportes | 0) + 1; Object.assign(j, { x: f.x, z: f.z, y: this.terreno.altura(f.x, f.z) }); ia.muroV = 0; ia.muroV0 = this.tempo; ia.portao = null; return; }
    j.montado = null; // pelo portão e em volta do muro, a pé (montado ele não passava por aqui e dava a volta pela estrada)
    ia.portao = pontos; ia.portaoAte = this.tempo + 60; ia.portaoLonge = Infinity; ia.portaoPreso = 0; ia.desvioParede = null;
  },
  // base fechada em volta: muro de pedra OU a paliçada de cerca (Nv 3+). André 2026-12-02: "o Igor Cinza tá preso na muralha
  // do clã dele": as bases dos clãs bot nunca têm muro, só a paliçada, e o portão valia só para muro. Montado no lobo (indo
  // longe pela estrada) ele não pula a cerca e ficava empacado dentro dela; agora toda base com paliçada sai e entra pelo portão
  cercadaAmiga(B) {
    if (!B) return false; if (B.muro) return true;
    const D = this.basesDesenho?.[B.k]; return !!D?.pecas?.some((q) => q.m === 'cerca');
  },
  // anda pelos pontos do portão da base (ia.portao, de muroBaseAmiga) por cima do que a cabeça mandou; no fim volta ao normal.
  // Não chegou em 40 s: aparece no último ponto (do lado de fora ou de dentro do portão)
  portaoBaseAmiga(j) {
    const ia = j.ia; let q = ia.portao[0];
    // chegou no ponto: 1,5 m basta (o 0,9 m antigo nunca chegava quando um móvel, outro bot ou a quina do portão o empurrava de
    // volta: simulação 2026-12-03, dia 4, Caio Bravo a 1 m do ponto de dentro do portão das Tochas, "muro: rodando" 6.926
    // vezes); e já passou do ponto quando está mais perto do seguinte do que o ponto está dele
    const passou = (a, b) => b && Math.hypot(b.x - j.x, b.z - j.z) < Math.hypot(b.x - a.x, b.z - a.z) - 0.5;
    while (q && (Math.hypot(q.x - j.x, q.z - j.z) < (ia.portao.length > 1 ? 1.5 : 1.2) || passou(q, ia.portao[1]))) { ia.portao.shift(); q = ia.portao[0]; ia.portaoLonge = Infinity; ia.portaoPreso = 0; }
    if (!q) { ia.portao = null; return false; }
    // algo no caminho até o ponto (baú, torre, móvel): sem chegar mais perto em 4 s, aparece nele e segue
    const dq = Math.hypot(q.x - j.x, q.z - j.z);
    if (dq < ia.portaoLonge - 0.05) { ia.portaoLonge = dq; ia.portaoPreso = 0; }
    else if ((ia.portaoPreso = (ia.portaoPreso || 0) + (this.dtAmiga || 0.05)) > 4) {
      if (dq > 20) { ia.portao = null; return false; } // longe do ponto: larga o portão (a rede de 15 s cuida), nunca um pulo grande
      this.teleRegAmiga(j, q, 'portão: ponto tapado'); this.teleportes = (this.teleportes | 0) + 1; Object.assign(j, { x: q.x, z: q.z, y: this.terreno.altura(q.x, q.z) });
      ia.portao.shift(); ia.portaoLonge = Infinity; ia.portaoPreso = 0; if (!ia.portao.length) { ia.portao = null; return false; }
    }
    if (this.tempo > (ia.portaoAte || 0)) {
      const f = ia.portao[ia.portao.length - 1];
      if (Math.hypot(f.x - j.x, f.z - j.z) > 20) { ia.portao = null; return false; } // longe: larga, sem pulo grande
      this.teleRegAmiga(j, f, 'portão: 60 s'); this.teleportes = (this.teleportes | 0) + 1; // (estava dentro do comentário: o relatório das 9h não via)
      Object.assign(j, { x: f.x, z: f.z, y: this.terreno.altura(f.x, f.z) }); ia.portao = null; return false;
    }
    const dx = q.x - j.x, dz = q.z - j.z, d = Math.hypot(dx, dz) || 1;
    j.entrada = { mx: dx / d, mz: dz / d, correr: !!j.entrada?.correr };
    ia.preso = 0; ia.longe = Infinity; ia.parede = 0; // dando a volta pelo portão o destino fica mais longe: não é estar preso
    return true;
  },
  cabecaAmiga(dt) {
    const j = this.amiga; if (!j) return;
    const ia = j.ia, L = this.loteDaAmiga();
    // moral do dia (regra única, shared/regra-bot.js): a XP, o ouro e o drop de TODO bot valem a moral dele; no time com jogador real, 1
    if (moralDoDiaLigada()) { const mx = xpDaMoral(this, j); if (mx !== 1) j.moXp = mx; else delete j.moXp; }
    if (this.tempo >= (ia.diarioT || 0)) { ia.diarioT = this.tempo + 5; this.diarioAmiga(); this.vigiarEvolucaoAmiga(j); } // memória: conversas que terminaram
    this.passoChatAmiga(j); // mensagens dela no chat (respostas "digitando" e quando ela chama o André)
    if (j.pvp) return this.passoArenaAmiga(j); // Arena PvP (shared/arena.js): luta pelo time dela até a partida acabar
    if (j.troca) return this.passoTrocaAmiga(j); // trocando (fase 3): fica parada olhando para ele e negocia
    // caiu lutando: renasce em casa (a cama dela), como qualquer jogador, e CONTINUA no time (André 2026-11-11: "quando o bot
    // morre, ele sai do meu time. Eu não quero"). Uma vez por queda: avisa, conserta no Tomás e repõe as poções na Rosa com o
    // ouro dela; ao levantar, o passoTimeAmiga a traz de volta até o dono pela estrada (montada).
    if (j.morto) { if (!ia.caiu) { ia.caiu = true; ia.caiuT = this.tempo; lembrarQuedaBot(this, j); this.revancheMorteNpc?.(this, j, j.quedaDe, ia.av?.c); this.evolucaoAmiga(j, 'morreu', this.textoMorteAmiga(j)); const f = this.aprenderMorteAmiga(j); if (j.time) this.falarAmiga(`${this.AMIGA.falas.caiu} ${f}`); this.pocoesAmiga(j); if (ia.encomenda && !ia.encomenda.pronta) this.fimEncomendaAmiga(j, 'luta'); } ia.fase = 'pensar'; ia.av = null; ia.viagem = null; return; }
    ia.caiu = false;
    if (ia.voltaBase && this.voltaBaseAmiga(j, dt)) return; // morreu 5 vezes seguidas: casinha até o Baú do Clã, senão o totem de casa da raça (BOT_MORTES)
    if (j.duelo) return this.passoDueloAmiga(j); // duelando (shared/duelo.js): só luta contra quem chamou
    if (ia.esvaziar && this.esvaziarPassoRecruta?.(this, j, dt)) return; // botão Esvaziar bags: anda ao Baú do Clã, guarda o que o clã usa e vende o resto (cla.js)
    if (ia.jantar && !ia.caravana && this.jantarAmiga?.(j, dt)) return; // chamado para o jantar do clã: anda até a Mesa do Clã e senta (shared/jantar.js)
    if (ia.packOrdem && this.passoOrdemPackAmiga(j, dt)) return; // ordem de pack da barra do time (De → Pra, andando)
    if (this.protegerVeiculoAmiga(j, dt)) return; // "Proteger carrinho / mercante" (painel do clã): antes da guerra, para não perseguir
    if (ia.caravana?.lider && this.caravanaAmiga(j, dt)) return; // líder do clã bot na caravana de pack: dirige, faz o pack e espera (shared/caravana.js)
    if (this.guerraAmiga(j, dt)) return; // Chama x Geada (shared/guerra.js): atacar, ajudar, fugir ou poupar a outra raça
    if (ia.caravana && this.caravanaAmiga(j, dt)) return; // recruta na caravana do líder: carrega, escolta e entrega (shared/caravana.js)
    if (passoDungeonClaBot(this, j, dt)) return; // dungeon do clã bot, uma vez por dia, líder + 4 (shared/regra-bot.js, André 2026-12-22)
    if (passoRaidBot(this, j, dt)) return; // raid diária do boss de mundo, com o lado todo (shared/regra-bot.js, André 2026-12-22)
    if (this.protegerAmiga(j, dt)) return; // função "Proteger" do painel do clã (shared/cla.js)
    if (this.almaAmiga(j, dt)) return; // função "Farmar recurso: Fragmento de Alma": caça a outra raça
    // sem a ferramenta (a ordem de recurso, do recruta ou do líder): até 10 min tentando; sem
    // conseguir, larga e só tenta de novo em 30 min (nunca fica parado esperando pedra e galho que não aparecem). Todo bot igual
    if (ia.fazFer && this.tempo > (ia.fazFer.ate ||= this.tempo + 600)) { ia.fazFer = null; ia.semFerAte = this.tempo + 1800; }
    if (this.ferramentaRecruta?.(this, j, dt)) return; // a ordem pede ferramenta que ele não tem: pega no Baú do Clã ou faz (cla.js)
    if ((this.AMIGA.recruta || this.fixoClaNpc?.(this)) && this.passoFazendaRecruta(this, j, dt)) return; // função "Fazenda": canteiros da base do clã
    // subiu de nível: os pontos vão pelo jeito dele (André 2026-11-11): quem gosta de cajado põe em Inteligência, o resto
    // em Força, e todos em Vitalidade (antes era só metade Força e metade Vitalidade)
    if (j.prog.pontos > 0) this.pontosAmiga(j);
    if ((j.prog.nivel | 0) > (ia.nivelVisto ??= j.prog.nivel | 0)) { this.esquecerMorteAmiga(j, (j.prog.nivel | 0) - ia.nivelVisto); ia.nivelVisto = j.prog.nivel | 0; }
    // conversando: fica parada olhando para o dono
    const dono = this.jogadores.get(this.amigaDono);
    if (ia.conversaAte > this.tempo && dono) {
      this.pararAmiga(j);
      j.ry = Math.atan2(dono.x - j.x, dono.z - j.z);
      return;
    }
    // o André chamou pelo chat ("vem cá"): ela vai até ele (fora do time; no time ela já segue)
    if (ia.vir && dono && !j.time) { if (this.virAmiga(j, dono, dt)) return; }
    // o amigo chegou perto enquanto ela andava: para e espera um pouco (uma vez por chegada; ele saiu para longe, vale de novo)
    if (dono) {
      const d = Math.hypot(dono.x - j.x, dono.z - j.z);
      if (d > 6) ia.viu = false;
      else if (d < 3 && !ia.viu && ia.fase === 'andar') { ia.viu = true; ia.conversaAte = this.tempo + 4; return; }
    }
    if (ia.atividade && !(j.time && dono && j.time.membros.includes(dono.id))) this.fimAtividadeAmiga(j); // saiu do time: a coleta junto acaba (divide o que pegou)
    // no time do dono: segue, luta e cuida da vida (fase 2); saiu do time: volta para a vida dela
    if (ia.packTarefa && this.passoPackAmiga(j, dt)) return; // levando o pack dele (André 2026-11-21)
    // encomenda na pt (André 2026-11-21: "mesmo em time, vai no spot mais próximo"): coleta sozinh@ e depois volta pro time
    if (j.time && ia.av?.encomenda && ia.encomenda && !ia.encomenda.pronta) { ia.noTime = true; return this.passoSozinhoAmiga(j, dt); }
    if (j.time && ia.av?.encomenda) ia.av = null; // terminou: o time traz de volta
    if (j.time && dono && j.time.membros.includes(dono.id)) { ia.noTime = true; ia.esperaPos = null; return this.passoTimeAmiga(j, dono, dt); }
    if (j.time && this.esperaNoTimeAmiga(j, dt)) return; // o dono caiu ou deslogou: espera por ele (TIME.ausencia)
    if (j.time) this.sairDoTime(j, `${this.AMIGA.nome} saiu do time`); // o dono saiu da sala ou do time: ela não fica com outros
    if (ia.noTime) { ia.noTime = false; ia.viagem = null; j.montado = null; this.pararAmiga(j); ia.fase = 'pensar'; ia.ate = this.tempo + 1; if (dono) this.falarAmiga(this.AMIGA.falas.voltou); this.pocoesAmiga(j); }
    // vida própria (André 2026-11-11): saiu para caçar ou mora sem casa: caça, volta para a vila, descansa
    if (ia.av || !L) return this.passoSozinhoAmiga(j, dt);
    if (ia.fase === 'andar') return this.andarAmiga(j, dt);
    if (ia.fase === 'trabalhar') {
      if (this.tempo >= ia.golpe) { ia.golpe = this.tempo + ia.ritmo; j.acao = { nome: ia.anim, ts: 1 }; j.acaoSeq++; }
      if (this.tempo >= ia.ate) { const fim = ia.fim; ia.fase = 'pensar'; ia.ate = this.tempo + 0.5; j.acao = null; fim?.(); }
      return;
    }
    if (ia.fase === 'parada') { if (this.tempo >= ia.ate) ia.fase = 'pensar'; return; }
    if (this.tempo < ia.ate || !L) return;
    if (this.tempo >= (ia.arrumaT || 0)) { ia.arrumaT = this.tempo + this.AMIGA.mochila.arrumar; this.arrumarMochilaAmiga(j); }
    // plantio do dia (PLANTIO_LIVRE): quem mora no lote também sai primeiro para plantar a cota do dia, depois volta à casa
    if (this.plantioDiaFaltaAmiga(j) > 0) { ia.av = { fase: 'plantarDia', alvo: null, n: 0, tentou: 0, doLote: true }; ia.viagem = null; return; }
    // recruta do jogador com função no painel (farmar, grind...): casa, horta e passeio só no modo Livre (André 2026-11-24:
    // "mandei farmar madeira e ele foi construir a casa dele"). Sem dar a função (ex.: sem machado) ele espera na porta do
    // lote; o aplicarFuncoes tenta a função de novo a cada minuto
    if (!this.modoLivreAmiga()) return this.irPara(j, L, { x: casaX0(L.def) + this.AMIGA.porta[0] + Math.random() * 2 - 1, z: casaZ0(L.def) + this.AMIGA.porta[1] }, () => { ia.fase = 'parada'; ia.ate = this.tempo + this.AMIGA.passo.passeio; j.ry = 0; });
    // 0) móvel da casa que ficou fora do lugar (a casa andou para a grade, casaX0): leva para o lugar dele antes de
    // construir, senão ele tranca a fundação e a parede. Nada some: a mesma peça (e o que tem no baú) só muda de lugar.
    const mov = this.movelForaAmiga(L);
    if (mov) return this.irTrabalhar(j, L, { x: mov.velho.x, z: mov.velho.z + 1.1 }, this.AMIGA.passo.obra, 'golpe1', 1.1, () => this.moverMovelAmiga(L, mov));
    // 1) a casa: a próxima peça que falta
    const falta = this.AMIGA.casa.map((c) => pecaDaCasa(L.def, c)).find((p) => !L.pecas.some((o) => mesmaPeca(o, p)) && !ia.pulas?.has(chavePeca(p)));
    if (falta) return this.irTrabalhar(j, L, this.ondeFicar(L, falta), this.AMIGA.passo.obra, 'golpe1', 1.1, () => this.colocarPeca(L, falta));
    // 2) a horta: o canteiro que precisa de alguma coisa
    const H = this.AMIGA.horta, agora = Date.now();
    for (let dz = 0; dz < H.d; dz++) for (let dx = 0; dx < H.w; dx++) {
      const ci = L.def.x0 + H.x + dx, cj = L.def.z0 + H.z + dz, c = ci + ',' + cj, t = L.horta[c];
      if (t) crescerPlanta(t, agora);
      const madura = t?.c && fasePlanta(t.g / PLANTAS[t.c].G) >= 4;
      const seca = t?.c && !(t.w && agora < t.w + REGA_MS);
      if (t && t.c && !madura && !seca) continue;
      return this.irTrabalhar(j, L, { x: ci + 0.5, z: cj + 1.1 }, this.AMIGA.passo.canteiro, 'pouso', 1.6, () => this.cuidarCanteiro(L, c));
    }
    // 3) tudo em ordem: sai para caçar (vida própria, André 2026-11-11), passeia pela vila ou descansa na porta de casa
    // André 2026-11-21 ("quero que eles façam as diárias e as missões da história"): os 30 min de caça do dia acabaram,
    // mas ainda tem missão ou diária para fazer: sai do mesmo jeito (o escolher não deixa caçar além do limite)
    if (Math.random() < NPC_VIDA.aventura.chance && (!this.grindAcabouAmiga(j) || this.temTarefaAmiga(j) || this.coletaLivreAmiga(j))) { ia.av = { fase: 'escolher' }; return; } // moral baixa: sai para coletar
    // a Geada não passeia na praça da Clareira, a base da Chama (2026-12-01: o líder Geada, com a casa na base dele a
    // 660 m, sorteava um ponto da praça, atravessava o mapa e ficava lá brigando com o Dario; André: "eles parecem que
    // vão pra lá de propósito"). Passeia em volta da própria casa; a Chama continua passeando na praça
    const px = casaX0(L.def) + this.AMIGA.porta[0], pz = casaZ0(L.def) + this.AMIGA.porta[1];
    if (Math.random() < 0.5) {
      const perto = (a, r) => [px + Math.cos(a) * r, pz + Math.sin(a) * r];
      const [x, z] = this.racaDe?.(j) === 'geada' && Math.hypot(px, pz) > PASSEIO_LONGE ? perto(Math.random() * Math.PI * 2, 6 + Math.random() * 8) : sorteia(PASSEIOS);
      this.irPara(j, L, { x: x + Math.random() - 0.5, z: z + Math.random() - 0.5 }, () => { ia.fase = 'parada'; ia.ate = this.tempo + this.AMIGA.passo.passeio * (0.5 + Math.random()); });
    } else this.irPara(j, L, { x: casaX0(L.def) + this.AMIGA.porta[0] + Math.random() * 2 - 1, z: casaZ0(L.def) + this.AMIGA.porta[1] }, () => { ia.fase = 'parada'; ia.ate = this.tempo + this.AMIGA.passo.passeio; j.ry = 0; });
  },
  // ---------- vida própria (André 2026-11-11: "quero que eles andem sozinhos"; os 22 iguais) ----------
  // a vila onde ele mora agora (muda com o nível: NPC_VIDA.moradia); o ponto é espalhado por NPC para não juntar todos
  moradiaAmiga(j) {
    { const C = casaCidadeBot(this); if (C) { const a = (hashNpc(this.AMIGA.id) % 360) * Math.PI / 180, r = C.r * (0.35 + ((hashNpc(this.AMIGA.id) >> 9) % 60) / 100); return { ...C, x: C.x + Math.cos(a) * r, z: C.z + Math.sin(a) * r }; } } // a cidade do clã (regra-bot.js CASA_BOT)
    if (this.AMIGA.lar) { const C = this.AMIGA.lar, h = hashNpc(this.AMIGA.id), a = (h % 360) * Math.PI / 180; return { ...C, x: C.x + Math.cos(a) * C.r * 0.6, z: C.z + Math.sin(a) * C.r * 0.6 }; } // a Geada mora no Juncal
    let M = NPC_VIDA.moradia[0];
    for (const m of NPC_VIDA.moradia) if ((j.prog.nivel | 0) >= m.nivel) M = m;
    let h = 0; for (const c of this.AMIGA.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const a = (h % 360) * Math.PI / 180, r = M.r * (0.35 + ((h >> 9) % 60) / 100);
    return { ...M, x: M.x + Math.cos(a) * r, z: M.z + Math.sin(a) * r };
  },
  // pontos de atributo pelo jeito (gosto pelo cajado): Força, Inteligência e Vitalidade na proporção dele
  pontosAmiga(j) {
    const J = CEREBRO.jeitos[this.AMIGA.id] || this.AMIGA.luta || CEREBRO.jeitos.padrao, peso = { for: Math.max(0.05, 1 - J.cajado), int: Math.max(0.05, J.cajado), vit: 0.8 };
    for (let n = 0; j.prog.pontos > 0 && n < 400; n++) {
      const k = Object.keys(peso).reduce((m, k) => (j.prog.atr[k] / peso[k] < j.prog.atr[m] / peso[m] ? k : m), 'vit');
      const antes = j.prog.pontos; this.distribuirAtributo(j.id, k); if (j.prog.pontos === antes) break;
    }
  },
  // o tempo em que ninguém jogou: ganha XP devagar (NPC_VIDA.offline), nunca acima do jogador mais alto do servidor
  offlineAmiga(j, desde) {
    const O = NPC_VIDA.offline; if (!Number.isFinite(desde)) return 0;
    const horas = Math.min(O.maxDias * 24, Math.max(0, (Date.now() - desde) / 3600000)) * O.horasPorDia / 24;
    const n0 = j.prog.nivel;
    for (let h = horas; h > 0; h -= 1) this.ganharXP(j, Math.round(xpProximo(j.prog.nivel) * O.porHora * Math.min(1, h) / (1 + j.prog.nivel / O.meio)));
    return j.prog.nivel - n0;
  },
  // o campo de caça para o nível dele: entre os que não passam de campoAcima níveis acima, um dos 3 mais altos (sem
  // boss, sem covil de caverna); sorteado para os NPCs se espalharem
  campoAmiga(j, fora = null) {
    const A = NPC_VIDA.aventura, n = j.prog.nivel | 0;
    // André 2026-11-16: Cecília e Dario só caçam onde a história deles já abriu (como o jogador)
    // campo de uma raça (os da Geada Nv 1-30 em volta do Juncal, raca 'geada'): bot da outra raça não vai caçar lá
    // e só para quem ainda é do nível dele (até 10 acima do campo): Nv 40+ da Geada continua nos campos de sempre
    const raca = this.AMIGA.raca || 'chama';
    // André 2026-12-01: "quem é da Geada até o nível 30 grinda do lado da Geada, quem é da Chama grinda do lado da Chama.
    // Depois disso eles grindam de acordo com o nível deles". Até GUERRA.tregua: só o lado da raça dele (campo sem raca =
    // lado da Chama). Acima: qualquer campo do nível (o da outra raça também, até 10 acima do campo, como já era o dele)
    const evita = this.camposEvitaNpc?.(this); // o clã desistiu da revanche ali (shared/revanche.js)
    const ladoSo = n <= GUERRA.tregua, lado = (c) => (ladoSo ? (c.raca || 'chama') === raca : !c.raca || (c.nivel || 1) >= n - 10);
    const ok = this.cacas.map((c) => c.def).filter((c) => !c.boss && !c.tunel && lado(c) && (c.nivel || 1) <= n + A.campoAcima - (j.licoes?.acima || 0) && !(fora && fora.has(c.id)) && !(evita && evita.has(c.id)) && !regiaoDesistidaBot(this, j, c.x, c.z) && !(j.tarefas && zonaFechadaEm(j.prog, c.x, c.z))); // regiaoDesistidaBot: desistiu da região depois de 5 quedas (regra-bot.js)
    ok.sort((a, b) => (b.nivel || 1) - (a.nivel || 1) || Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z));
    // a Geada caça perto de casa (os campos do leste, em volta do Juncal); sem campo do nível por lá, vale o de sempre
    // André 2026-12-01 (acima do Nv 30 grinda pelo nível): perto de casa só vale campo do nível dele (até 10 abaixo do
    // melhor que ele aguenta); antes o Kael Nv 38 ia nos Imps Nv 25 do lado da Chama só por ser perto do Juncal
    // André 2026-12-02 ("ficar no lado Geada somente até o nível 30... depois que ela puder, ela vai pros bichos nível 60";
    // vale para o Dário e os recrutas dele também): a preferência por perto de casa só até GUERRA.tregua. Antes valia em
    // qualquer nível com piso de 10 abaixo do melhor: a Íris (Nv 62) grindava Nv 48 do lado do Juncal em vez das ilhas
    if (this.AMIGA.lar && ladoSo && ok.length) { const C = this.AMIGA.lar, l = ok.filter((c) => Math.hypot(c.x - C.x, c.z - C.z) < 360); if (l.length) ok.splice(0, ok.length, ...l); }
    // a faixa que ele prefere (rotina.campo): alto = os 3 mais fortes; medio = do 2º ao 4º; baixo = do 3º ao 6º (mais
    // seguro); longe = qualquer um, de preferência longe da vila. Dentro da faixa, o que tem menos NPC (cada NPC lá pesa 2).
    // Membro de clã bot (Geada ou Chama do Dário) acima do Nv 30: os 3 mais fortes, como o recruta do jogador (o melhor XP dos sorteados)
    // regra única (André 2026-12-02, shared/regra-bot.js): acima do Nv 30 TODO bot (recruta do jogador também) vai nos 3 mais fortes
    // André 2026-12-03 (camposDoNivelBot): a faixa só pega campo até 4 níveis abaixo dele; antes o "medio" pulava o campo do
    // nível e, com a faixa vazia, sobravam os 3 mais FRACOS (ok.slice(-3))
    const R = this.rotinaAmiga(), lista = camposDoNivelBot(ok, n, faixaCampoBot(ladoSo, R.campo));
    const n0 = (c) => this.amigosIa.filter((x) => x.amiga && x.amiga !== j && x.amiga.ia?.av?.c?.id === c.id).length;
    const M = this.moradiaAmiga(j), longe = (c) => (R.campo === 'longe' ? -Math.hypot(c.x - M.x, c.z - M.z) / 150 : 0);
    const top = lista.map((c) => [c, n0(c) * 2 + longe(c) + Math.random() * 0.9]).sort((a, b) => a[1] - b[1]);
    return top.length ? top[0][0] : null;
  },
  // o monstro que ele ataca sozinho no campo: o mais perto dele, sem chefe nem boss, até mobAcima níveis acima.
  // max: só os que estão a menos disso dele (indo para o campo só importa o monstro a menos de 10 m: passoSozinhoAmiga)
  alvoSozinhoAmiga(j, c, max = Infinity) {
    const A = NPC_VIDA.aventura; // o mais perto dele entre os que servem (inimigoPerto: sem montar a lista dos ~540 monstros)
    // quem serve está a até (c.r || 12) + A.raio do centro do campo; então está a menos disso + a distância dele ao centro + 1 m
    // dele, e a busca não precisa olhar mais longe (2026-12-07, desempenho do servidor: na caçada a busca era sem limite e
    // passava o filtro em ~400 dos ~540 monstros a cada passo de cada bot caçando). O 1 m cobre o arredondamento: o mesmo achado
    const teto = c ? (c.area || c.r || 12) + A.raio + Math.hypot(c.x - j.x, c.z - j.z) + 1 : Infinity;
    return this.inimigoPerto(j, j, teto < max ? teto : max, (e) => !(e.tipo === 'jogador' || e.treino || e.bm || e.hc || e.tipo === 'chefe' || TIPOS_INIMIGO[e.tipo]?.chefe) // a outra raça: quem decide é o cérebro de guerra (shared/guerra.js)
      && !((e.nivel || 1) > (j.prog.nivel | 0) + A.mobAcima - (j.licoes?.acima || 0) || Math.hypot(e.x - c.x, e.z - c.z) > (c.area || c.r || 12) + A.raio)); // area: grupos espalhados (GRUPOS_CACA)
  },
  // vai até o ponto (estrada e lobo de longe, como quando vem até o dono); true = chegou
  // dentro ou a até 6 m de fora do muro de uma base de clã murada
  pertoMuroAmiga(p) {
    for (const B of Object.values(this.basesCla || {})) { const D = this.cercadaAmiga(B) && this.basesDesenho?.[B.k]; if (D && Math.abs(p.x - B.x) < D.centro / 2 + 6 && Math.abs(p.z - B.z) < D.centro / 2 + 6) return true; }
    return false;
  },
  irLongeAmiga(j, x, z, dt) {
    const d = Math.hypot(x - j.x, z - j.z), ia = j.ia;
    // outra terra e sem barquinho (André 2026-11-26: "qualquer um que precisasse atravessar o oceano já faria o barquinho
    // automático"): faz um com o material da mochila (30 lenha e 4 couro), igual a pedir "faz o barquinho" no chat.
    // Sem material, vai a nado como antes. Olha no máximo a cada 60 s.
    if (j.veiculo !== 'barquinho' && this.tempo >= (j.ia.barcoFazT || 0)) {
      const tx = terraId(x, z);
      if (tx > 0 && terraId(j.x, j.z) !== tx && contar(j.prog.mochila, 'barquinho') < 1) { j.ia.barcoFazT = this.tempo + 60; this.barcoPedidoAmiga(j); }
    }
    if (this.marAmiga(j, x, z, dt)) return false;
    // saindo ou entrando numa base com muro, perto (André 2026-12-02: os recrutas não entravam na base para pegar os packs): a
    // rota das estradas dava uma volta de 300 m em torno da base e empacava no muro; reto, o muroBaseAmiga leva pelo portão
    if (d < 80 && (this.pertoMuroAmiga(j) || this.pertoMuroAmiga({ x, z }))) { ia.viagem = null; j.montado = null; this.irDireto(j, x, z, d > 5); return false; }
    if (this.longeAmiga(j, { x, z, solo: true, montado: null }, d, dt)) return false;
    if (d > 2) { j.montado = null; this.irDireto(j, x, z, d > 5); return false; }
    this.pararAmiga(j); j.montado = null; return true;
  },
  // outra terra sozinho (André 2026-11-22: "quando chegar a hora eles vão pra ilha do meio e outro continente?"): o campo
  // do nível (ou a vila, na volta) fica do outro lado do mar e ele tem o barquinho: vai reto até lá, entra no barco na
  // beira (barcoAmiga), rema e desce na margem. true = cuidou do passo
  marAmiga(j, x, z, dt) {
    // nadando um trecho de água (rio, braço de mar dentro da ilha): conta a última terra em que pisou. Antes, na água era
    // "outra terra" e ele subia no barquinho, descia na margem, andava, caía na água de novo... (2026-11-26, ilha do meio)
    const t0 = terraId(j.x, j.z); if (t0 > 0) j.ia.terraUlt = t0;
    const tj = t0 || (j.veiculo === 'barquinho' ? 0 : j.ia.terraUlt || 0), tx = terraId(x, z);
    const remando = j.veiculo === 'barquinho';
    if (!remando && !(tx > 0 && tj !== tx && contar(j.prog.mochila, 'barquinho') > 0)) return false;
    if (remando && tx > 0 && tj === tx && Math.hypot(x - j.x, z - j.z) < 2) return false;
    const ia = j.ia; ia.viagem = null; j.montado = null;
    ia.outraTerra = !remando; // na terra: procura a água; remando: desce na primeira margem que der (a do outro lado)
    this.barcoAmiga(j, { x, z, y: this.terreno.altura(x, z) }, dt);
    this.irDireto(j, x, z, true);
    return true;
  },
  // A rotina sozinho: escolher -> ir ao campo -> caçar -> voltar para a vila -> vender/consertar/poção -> descansar.
  // De noite fica na vila. Mochila cheia, sem poção ou fugindo: volta. Quem tem casa (Cecília, Dario) volta para ela.
  passoSozinhoAmiga(j, dt) {
    const ia = j.ia, A = NPC_VIDA.aventura, t = this.tempo, R = this.rotinaAmiga(), sorte = ([a, b], k = 1) => (a + Math.random() * (b - a)) * k;
    // primeira vez na sala: cada um espera um pouco antes de sair (ninguém sai junto)
    if (!ia.av) { ia.av = ia.jaSaiu ? { fase: 'escolher' } : { fase: 'descansar', ate: t + ((hashNpc(this.AMIGA.id) >> 4) % 1000) / 1000 * 240 }; ia.jaSaiu = true; }
    const av = ia.av;
    if (j.trava > 0) return this.pararAmiga(j);
    // regra única (André 2026-12-02, varredura): ninguém tem horário de bot. Recruta do jogador, recruta Geada/Dário, membro
    // fixo, líder e aventureiro saem a qualquer hora; quem para o grind é a moral do dia (grindAcabouAmiga), para todos
    const noite = false;
    const livres = j.prog.mochila.filter((o) => !o).length, temPocao = j.prog.mochila.some((o) => o?.k === 'pocao');
    const voltar = () => { if (j.coleta) this.pararColeta(j, null); if (j.pesca) this.pararPesca(j, null); Object.assign(av, { fase: 'voltar', c: null, coleta: null }); ia.viagem = null; };
    if (av.fase === 'escolher') {
      av.barcoK = null; av.volta = null; // juntando para o barquinho e saiu (lugar acabou, voltou): escolhe de novo
      // plantio do dia (PLANTIO_LIVRE): no Livre, a primeira coisa do dia é plantar a cota de árvores, antes de tudo
      // revanche do líder de clã bot (shared/revanche.js): espera o clã todo chegar e vai junto para o campo onde morreu
      { const rv = this.revancheEscolhaNpc?.(this, j);
        if (rv?.parar) { this.pararAmiga(j); return; }
        if (rv?.c) { const D = sorte(A.cacar, R.caca); Object.assign(av, { fase: 'ir', c: rv.c, coleta: null, ate: t + D, dur: D }); ia.viagem = null; return; } }
      if (this.plantioDiaFaltaAmiga(j) > 0) { Object.assign(av, { fase: 'plantarDia', c: null, coleta: null, alvo: null, n: 0, tentou: 0 }); ia.viagem = null; return; }
      if (noite || livres < A.mochilaLivre) return voltar();
      // a casa no lote da base ainda não está pronta (André 2026-11-23, NPC_CASA_BASE): primeiro vai construir, como um
      // jogador; quem obedece o líder do clã quase nunca fica em casa à toa, então a casa vem antes da próxima saída
      { const Lc = this.modoLivreAmiga() && this.loteDaAmiga(); if (Lc && this.casaFaltaAmiga(j, Lc)) { ia.av = null; ia.fase = 'pensar'; ia.ate = 0; return; } }
      // André 2026-11-16: grind sozinho limitado por dia real; soldado do clã não tem limite (André 2026-11-22, como no 'ir'
      // logo abaixo). Antes ele passava dos 30 min, escolhia, voltava para a vila e ficava em volta dela o dia todo (23/11).
      const cansouGrind = this.grindAcabouAmiga(j);
      // missão da história (André 2026-11-16: "pra liberar o mapa ele tem que fazer missão, igual a gente")
      if (this.querMissaoAmiga(j)) { Object.assign(av, { fase: 'missao', c: null, coleta: null, alvo: null }); ia.viagem = null; return; }
      // diárias (André 2026-11-17: "tanto ela quanto o Dario façam as missões diárias... até pra gente ter gente pra
      // reflorestar esse mapa"): plantar árvore numa área de plantio, pescar ou cortar/minerar quando faltar a diária
      const dia = this.diariaQueFaltaAmiga(j);
      if (dia === 'plantar') { Object.assign(av, { fase: 'plantar', c: null, coleta: null, alvo: null, n: 0, tentou: 0 }); ia.viagem = null; return; }
      if (dia) {
        const c = this.lugarColetaAmiga(j, dia);
        if (c) { Object.assign(av, { fase: 'ir', c, coleta: dia, ate: t + sorte(A.cacar, R.caca) }); ia.viagem = null; ia.alvoColeta = null; return; }
      }
      // quem gosta de pescar, minerar ou cortar lenha vai fazer isso (com vigor); senão, caça
      const gosto = this.AMIGA.gosto, Ativ = this.AMIGA.atividades?.[gosto];
      if (Ativ && !av.semColeta && Math.random() < R.coleta && this.vigorLivreAmiga(j) >= 1 && contar(j.prog.mochila, Ativ.ferramenta) > 0) {
        const c = this.lugarColetaAmiga(j, gosto);
        if (c) { Object.assign(av, { fase: 'ir', c, coleta: gosto, ate: t + sorte(A.cacar, R.caca) }); ia.viagem = null; ia.alvoColeta = null; return; }
      }
      av.semColeta = false;
      // moral baixa (MORAL.dia.troca, André 2026-12-02: "tô com a moral baixa, vou fazer outra coisa"): antes de voltar, tenta
      // qualquer coleta que ele saiba fazer (ferramenta na mochila e vigor acima do piso); sem nenhuma, descansa na vila
      if (cansouGrind && this.vigorLivreAmiga(j) >= 1) for (const k of Object.keys(this.AMIGA.atividades || {})) {
        if (contar(j.prog.mochila, this.AMIGA.atividades[k].ferramenta) < 1) continue;
        const c = this.lugarColetaAmiga(j, k);
        if (c) { Object.assign(av, { fase: 'ir', c, coleta: k, ate: t + sorte(A.cacar, R.caca) }); ia.viagem = null; ia.alvoColeta = null; return; }
      }
      const compraPocao = BOT_COMPRA_POCAO && !temPocao && j.prog.ouro >= (precoLoja(LOJA.find((o) => o.k === 'pocao'), j.prog.nivel) || 15); // bot não compra poção (só drop, André 2026-12-02)
      if (cansouGrind || compraPocao) return voltar(); // sem poção: com ouro passa na Rosa antes; sem ouro qualquer bot sai assim mesmo (André 2026-12-01: "poções dropam no mundo"; com 0 de ouro ficava o dia na vila)
      // recruta com a ordem de caçar um material (carne, couro, tecido...): o campo que solta ele, também nas voltas
      // seguintes (antes só a 1ª saída ia ao campo do material; depois do descanso caía no campo comum do nível)
      const cDrop = ia.levar && !ENCOMENDA.recursos[ia.levar.r] && this.campoDoDrop?.(j, ia.levar.item);
      const c = cDrop && !av.fora?.has(cDrop.id) ? cDrop : this.campoAmiga(j, av.fora);
      if (!c) return voltar();
      { const D = sorte(A.cacar, R.caca); Object.assign(av, { fase: 'ir', c, coleta: null, ate: t + D, dur: D }); }
      ia.viagem = null;
      return;
    }
    if (av.fase === 'missao') return this.missaoSozinhoAmiga(j, av, noite, voltar, dt);
    if (av.fase === 'plantar') return this.plantarSozinhoAmiga(j, av, noite, voltar, dt);
    if (av.fase === 'plantarDia') return this.plantarDiaAmiga(j, av, dt);
    // barquinho antes da outra terra (André 2026-11-26: "se ele não tiver os itens para fazer o barquinho, ele vai e coleta
    // os itens... e depois vai para a ilha. Enquanto não tiver o barquinho, não vai mais para a ilha nadando")
    if (av.barcoK && (av.fase === 'ir' || av.fase === 'cacar') && this.barcoJuntouAmiga(j, av)) return;
    // recurso em outra terra (lugarRecursoAmiga, André 2026-12-09: "todos eles têm barquinho, é obrigatório ter barquinho"):
    // o barquinho do clã vem pronto, igual para todo bot. Antes ele ia caçar couro para fazer um e, com a volta à ordem a cada
    // minuto, ficava parado no campo sem nunca juntar. Caçada em outra terra segue como antes (junta lenha e couro)
    if (av.fase === 'ir' && !av.barcoK && av.c && av.coleta && this.semBarcoAmiga(j, av.c)) { if (j.prog.barcoFora === 1) devolverBarquinho(j.prog); else guardar(j.prog.mochila, { k: 'barquinho', n: 1 }); j.progSujo = true; this.avisarProg?.(j); } // o dele que ficou fora (barcoFora) volta antes de vir um do clã
    if (av.fase === 'ir' && !av.barcoK && av.c && this.semBarcoAmiga(j, av.c) && this.prepararBarcoAmiga(j, av, voltar)) return;
    if (av.coleta && (av.fase === 'ir' || av.fase === 'cacar')) return this.coletaSozinhoAmiga(j, av, noite, livres, voltar, dt);
    if (av.fase === 'ir' || av.fase === 'cacar') {
      const c = av.c;
      // outra terra: sem barquinho, faz um se tiver o material (e vai de barco); senão, outro campo
      if (ia.viagem?.bloqueio) { if (!av.coleta && contar(j.prog.mochila, 'barquinho') < 1) this.barcoPedidoAmiga(j); if (contar(j.prog.mochila, 'barquinho') < 1) (av.fora ||= new Set()).add(c.id); ia.viagem = null; if (!contar(j.prog.mochila, 'barquinho')) av.fase = 'escolher'; return; }
      // o tempo da caçada (ate) conta da chegada ao campo (André 2026-11-26: "atravessou o mar inteiro nadando, deu 2 hits
      // no monstro e voltou"): antes contava da saída e a viagem longa gastava quase tudo. Na ida o teto é a viagem (A.viagemMax)
      if (av.fase === 'cacar' && av.dur) { av.ate = t + av.dur; av.dur = 0; } // chegou: começa a contar
      const fimIda = av.fase === 'ir' && av.dur ? av.ate + (A.viagemMax ?? 900) : av.ate;
      if (noite || livres < A.mochilaLivre || t >= fimIda || this.grindAcabouAmiga(j)) return voltar();
      if (av.fase === 'cacar' && dt > 0) { this.grindHojeAmiga(j); const m0 = Math.floor(j.grind.seg / 60); if (moralDoDiaLigada()) contarGrind(this, j, dt); else j.grind.seg += dt; if (Math.floor(j.grind.seg / 60) !== m0) this.guardarAmiga(); } // conta o grind sozinho (grava a cada minuto)
      // indo para o campo, só o monstro a menos de 10 m dele importa (no caminho: briga); o mais perto abaixo de 10 m é o mesmo
      // da busca sem limite (2026-12-07, desempenho do servidor: a busca sem limite, a ~1 km do campo, passava o filtro em
      // ~400 dos ~540 monstros a cada passo de cada bot indo caçar)
      const alvo = this.alvoSozinhoAmiga(j, c, av.fase === 'ir' ? 10 : Infinity);
      if (av.fase === 'ir') {
        if (alvo && Math.hypot(alvo.x - j.x, alvo.z - j.z) < 10) av.fase = 'cacar'; // monstro no caminho do campo: briga
        else { if (this.irLongeAmiga(j, c.x, c.z, dt)) av.fase = 'cacar'; return; }
      }
      if (!alvo) { // campo vazio: anda um pouco pelo campo esperando os monstros voltarem
        if (!av.passeio || Math.hypot(av.passeio.x - j.x, av.passeio.z - j.z) < 1.5) { const a = Math.random() * Math.PI * 2, r = Math.random() * (c.r || 10); av.passeio = { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r }; }
        return this.irDireto(j, av.passeio.x, av.passeio.z, false);
      }
      j.montado = null;
      if (this.cerebroAmiga(j, j, alvo)) return;
      if (ia.cer?.faca === 'fugir') return voltar(); // quase caindo e sem poção: volta para a vila
      return this.pararAmiga(j);
    }
    if (av.fase === 'voltar') {
      if (ia.levar && this.levarBauRecruta?.(this, j, dt)) return; // recruta com recurso pedido: leva ao Baú do Clã (cla.js)
      const M = this.pontoVilaAmiga(j), L = this.loteDaAmiga();
      const casa = L ? { x: casaX0(L.def) + this.AMIGA.porta[0], z: casaZ0(L.def) + this.AMIGA.porta[1] } : M;
      const canto = L && Math.hypot(casa.x - j.x, casa.z - j.z) < 15 && this.contornoCasa(L, j, casa);
      if (canto) { j.montado = null; this.irDireto(j, canto.x, canto.z, false); return; } // atrás da casa: dá a volta
      if (!this.irLongeAmiga(j, casa.x, casa.z, dt)) return;
      // na vila: vende o que não usa, conserta no Tomás e compra poção na Rosa (com o ouro dele)
      this.arrumarMochilaAmiga(j); this.pocoesAmiga(j); this.diariasAmiga(j);
      this.materialEvoluirDoBauAmiga(j); // material da evolução que falta: do Baú do Clã (EVOLUIR_BOT)
      // André 2026-11-17: "se ela tiver o material e o dinheiro e o equipamento, ela vai lá e faz upgrade" e reforça sozinha.
      // Primeiro evolui (evoluir zera o reforço da peça), depois reforça com o ouro que sobra.
      const evo = !noite && this.evoluirQualAmiga(j);
      if (evo) { Object.assign(av, { fase: 'evoluir', evo, ate: t + 120 }); return; }
      // André 2026-11-30 (opção A): falta só o catalisador de cima e ele tem 10 do de baixo e o ouro: vai à Mirela
      const sin = !noite && this.sinteseQualAmiga(j);
      if (sin) { Object.assign(av, { fase: 'sintese', sin, ate: t + (A.viagemMax ?? 900) }); return; }
      this.reforcoAmiga(j);
      Object.assign(av, { fase: 'descansar', ate: t + sorte(A.descanso, R.pausa) });
      return;
    }
    if (av.fase === 'sintese') {
      if (this.sinteseSozinhoAmiga(j, av, dt)) Object.assign(av, { fase: 'voltar' }); // na volta pra vila já evolui com o catalisador novo
      return;
    }
    if (av.fase === 'evoluir') {
      if (this.evoluirSozinhoAmiga(j, av, dt)) { this.reforcoAmiga(j); Object.assign(av, { fase: 'descansar', ate: t + sorte(A.descanso, R.pausa) }); }
      return;
    }
    if (av.fase === 'descansar') {
      this.leilaoTalvezAmiga?.(j); // descansando na vila: olha o leilão se já deu a hora (André 2026-11-21)
      if (noite) av.ate = t + (av.espera ??= Math.random() * NPC_VIDA.esperaManha); // abriu o horário: ainda espera um tanto só dele
      if (t < av.ate || noite) { // passeia devagar pela vila, no canto dele (fora do horário fica por ali)
        // quem tem casa (Cecília, Dario) voltou para ela: passeia na frente da porta, não vai em linha reta até a vila
        // atravessando a própria casa (era o "andando sem sair do lugar" atrás da casa)
        const Lc = this.loteDaAmiga(), M = Lc ? { x: casaX0(Lc.def) + this.AMIGA.porta[0], z: casaZ0(Lc.def) + this.AMIGA.porta[1] + 1.6, r: 2.5 } : this.pontoVilaAmiga(j);
        if (!av.passeio || Math.hypot(av.passeio.x - j.x, av.passeio.z - j.z) < 1) {
          if (Math.random() < 0.02) { const a = Math.random() * Math.PI * 2, r = Math.random() * M.r * 0.6; av.passeio = { x: M.x + Math.cos(a) * r, z: M.z + Math.sin(a) * r }; }
          return this.pararAmiga(j);
        }
        const canto = Lc && this.contornoCasa(Lc, j, av.passeio); // atrás da casa: dá a volta até a frente
        return canto ? this.irDireto(j, canto.x, canto.z, false) : this.irDireto(j, av.passeio.x, av.passeio.z, false);
      }
      if (this.loteDaAmiga()) { ia.av = null; ia.fase = 'pensar'; return; } // quem tem casa volta para a rotina dela
      ia.av = { fase: 'escolher', fora: av.fora, semColeta: av.semColeta };
    }
  },
  rotinaAmiga() { return (this._rotina ||= new Map()).get(this.AMIGA.id) || this._rotina.set(this.AMIGA.id, rotinaDe(this.AMIGA.id)).get(this.AMIGA.id); },
  // o canto dele na vila: perto do NPC que ele gosta (rotina.ponto) na vila inicial; nas outras, o ponto espalhado
  pontoVilaAmiga(j) {
    const M = this.moradiaAmiga(j), R = this.rotinaAmiga();
    const n = R.ponto && M.nivel === NPC_VIDA.moradia[0].nivel && (this.mapa.npcs || []).find((o) => o.id === R.ponto && !o.mundo); // quem mudou para uma vila do mundo grande (a Mirela) não conta
    if (!n) return M;
    const a = (hashNpc(this.AMIGA.id) % 628) / 100, r = 2.5 + (hashNpc(this.AMIGA.id + 'r') % 150) / 100;
    return { ...M, x: n.x + Math.cos(a) * r, z: n.z + Math.sin(a) * r, r: 4 };
  },
  // onde vai coletar sozinho: entre os NPC_VIDA.coleta.opcoes lugares mais perto da vila dele (até raio m), o que tem
  // menos NPC coletando por perto. { id, x, z, y } ou null
  lugarColetaAmiga(j, tipo, so = null) { // so: Set de tipos de nó (COLETA) aceitos; null = qualquer um da atividade
    const NC = NPC_VIDA.coleta, M = this.moradiaAmiga(j), cand = [];
    if (tipo === 'pescar') { for (const v of this.spots || []) if (v.ativo && v.lago && !this.ladoInimigoAmiga(j, v.x, v.z) && !lugarQueMataBot(this, j, v.x, v.z) && !regiaoDesistidaBot(this, j, v.x, v.z) && !naBaseCla(v.x, v.z) && Math.hypot(v.x - M.x, v.z - M.z) <= NC.raio) cand.push({ id: v.id, x: v.x, z: v.z, y: 0 }); }
    else for (const no of this.coletaveis.values()) {
      const K = COLETA[no.tipo]; if (!K || K.mao) continue;
      if (tipo === 'lenha' ? no.tipo !== 'arvore' : K.prof !== 'min') continue;
      if (so && !so.has(no.tipo)) continue;
      if (profNivel(j.prog.prof[K.prof]) < (K.nivel || 1) || this.cargas(j, no) <= 0) continue;
      if (j.tarefas && zonaFechadaEm(j.prog, no.x, no.z)) continue; // região que a história dele ainda não abriu
      if (this.ladoInimigoAmiga(j, no.x, no.z) || naBaseCla(no.x, no.z) || veioPerigosoBot(this, j, no) || lugarQueMataBot(this, j, no.x, no.z) || regiaoDesistidaBot(this, j, no.x, no.z)) continue; // base de clã: nem chega perto (André 2026-12-02, bot rodando a base); caverna acima do nível: não (regra-bot.js)
      if (Math.hypot(no.x - M.x, no.z - M.z) <= NC.raio) cand.push({ id: no.id, x: no.x, z: no.z, y: no.y ?? null });
    }
    if (!cand.length) return null;
    cand.sort((a, b) => Math.hypot(a.x - M.x, a.z - M.z) - Math.hypot(b.x - M.x, b.z - M.z));
    const perto = (c) => this.amigosIa.filter((x) => x.amiga && x.amiga !== j && x.amiga.ia?.av?.c && Math.hypot(x.amiga.ia.av.c.x - c.x, x.amiga.ia.av.c.z - c.z) < 20).length;
    const l = cand.slice(0, NC.opcoes * 3).filter((_, i) => i % 3 === 0 || cand.length < NC.opcoes * 2).slice(0, NC.opcoes); // espalhados, não 6 árvores vizinhas
    return l.map((c) => [c, perto(c) * 2 + Math.random()]).sort((a, b) => a[1] - b[1])[0][0];
  },
  // coletando sozinho (pesca, minério, lenha): vai até o lugar, coleta o que der (fica com tudo, vende na vila), briga se
  // um monstro vier nele. Sem lugar ou sem vigor: volta (e da próxima vez caça).
  coletaSozinhoAmiga(j, av, foraDeHora, livres, voltar0, dt) {
    const ia = j.ia, t = this.tempo, c = av.c, A = NPC_VIDA.aventura;
    // encomenda (André 2026-11-21): ao parar por qualquer motivo, avisa ele de verdade do que conseguiu
    const enc = av.encomenda ? ia.encomenda : null, voltar = (m) => { if (enc && !enc.pronta) this.fimEncomendaAmiga(j, m); voltar0(); };
    if (enc && !enc.pronta && contarRec(j.prog.mochila, enc.item) - enc.base >= enc.n) return voltar(); // juntou tudo
    if (foraDeHora || livres < A.mochilaLivre || t >= av.ate) return voltar(foraDeHora ? 'hora' : livres < A.mochilaLivre ? 'mochila' : 'tempo');
    if (!enc && this.vigorLivreAmiga(j) < 1) { av.semColeta = true; return voltar('vigor'); } // Livre: os 80% ficam para o clã
    const bate = this.primeiroInimigo(j, (e) => !e.morto && !e.treino && e.vez === j.id && Math.hypot(e.x - j.x, e.z - j.z) < 6); // = inimigosDe(j).find, sem montar a lista
    if (bate) { if (j.coleta) this.pararColeta(j, null); if (j.pesca) this.pararPesca(j, null); if (!this.cerebroAmiga(j, j, bate)) this.pararAmiga(j); if (ia.cer?.faca === 'fugir') voltar('luta'); return; }
    if (j.pesca) return this.pescandoAmiga(j);
    if (j.coleta || j.fabrica) return this.pararAmiga(j);
    if (av.fase === 'ir') { if (this.irLongeAmiga(j, c.x, c.z, dt)) av.fase = 'cacar'; return; }
    ia.ruins ||= new Map();
    if (!ia.alvoColeta || t > ia.alvoColetaT) { ia.alvoColeta = this.acharColetaAmiga(j, { x: c.x, z: c.z, y: c.y ?? j.y }, av.coleta, av.noTipo); ia.alvoColetaT = t + NPC_VIDA.coleta.cada; }
    const al = ia.alvoColeta;
    if (!al && enc) { // acabou o veio dela: tenta o próximo lugar com o recurso; senão traz o que tem
      const outro = this.lugarRecursoAmiga(j, ENCOMENDA.recursos[enc.rec], c);
      if (outro) { Object.assign(av, { fase: 'ir', c: outro }); ia.viagem = null; return; }
      return voltar('acabou');
    }
    // recruta com a ordem Farmar recurso (ia.levar) sem o líder no jogo: acabou o veio, vai ao próximo DO RECURSO PEDIDO
    // (André 2026-11-26: "todos estão zero mineração/hora"; antes ia caçar e a ordem não voltava mais)
    const Rl = !al && !enc && ia.levar && ENCOMENDA.recursos[ia.levar.r];
    if (Rl && Rl.coleta === av.coleta) {
      const outro = this.lugarRecursoAmiga(j, Rl, c);
      if (outro) { Object.assign(av, { fase: 'ir', c: outro, noTipo: Rl.no }); ia.viagem = null; ia.alvoColeta = null; return; }
      return voltar('acabou');
    }
    if (!al) { av.semColeta = true; av.fase = 'escolher'; av.coleta = null; return; } // acabou o lugar: vai caçar
    const d = Math.hypot(al.x - j.x, al.z - j.z);
    if (d > al.perto) return this.irDireto(j, al.x, al.z, d > 6);
    this.pararAmiga(j);
    if (av.coleta === 'pescar') { j.ry = Math.atan2(al.sx - j.x, al.sz - j.z); this.pescar(j.id, { acao: 'lancar', x: al.sx, z: al.sz }); }
    else this.coletar(j.id, { no: al.no });
    if (j.coleta || j.pesca) return;
    if (vigorAgora(j.prog.vigor) < 1) { av.semColeta = true; return voltar('vigor'); } // cansou: volta, e na próxima caça
    ia.ruins.set(al.id, t + 60); ia.alvoColeta = null;
  },
  pararAmiga(j) { j.entrada = { mx: 0, mz: 0, correr: false }; },
  // onde ela fica em pé para pôr a peça: do lado de dentro da casa (a parede da frente, pelo lado de fora)
  ondeFicar(L, p) {
    const T = CONSTRUCOES[p.k].tipo, [a0, b0, a1, b1] = this.AMIGA.dentro, cx = casaX0(L.def) + (a0 + a1) / 2, cz = casaZ0(L.def) + (b0 + b1) / 2;
    if (T === 'fundacao' || T === 'telhado') return { x: p.x, z: casaZ0(L.def) + this.AMIGA.porta[1] };
    if (T === 'borda') {
      if (p.r & 1) return { x: p.x + Math.sign(cx - p.x) * 1.1, z: p.z };
      return p.z > cz ? { x: p.x, z: p.z + 1.2 } : { x: p.x, z: p.z + 1.1 };
    }
    const R = retPeca(p);
    return { x: p.x, z: Math.min(L.def.z1 - 0.4, R[3] + 0.7) };
  },
  colocarPeca(L, falta) {
    if (L.pecas.some((o) => mesmaPeca(o, falta))) return; // a obra do minuto (cla.js passoObraCasas) já pôs esta
    const p = { id: 'p' + L.prox, ...falta, lote: L.def.id };
    const motivo = motivoPeca(L, p, null, this.areaBase?.(L));
    if (motivo) { // não cabe (alguém mudou o mapa): pula esta peça para sempre nesta sala
      (this.amiga.ia.pulas ||= new Set()).add(chavePeca(falta));
      console.warn(`${this.AMIGA.nome}: ${falta.k} em ${falta.x}, ${falta.z} não coube (${motivo})`);
      return;
    }
    L.prox++;
    L.pecas.push(p);
    this.refazerSolidosLotes();
    this.avisarLote(L);
    // ficou presa dentro de uma parede? sai para o lado de fora da porta
    // (só quem está no lote: a obra do minuto põe peça com o bot longe, num barco ou na água, e ele não pode ir parar em casa)
    const a = this.amiga, D = L.def;
    if (a.x > D.x0 - 1 && a.x < D.x1 + 1 && a.z > D.z0 - 1 && a.z < D.z1 + 1 && !this.livreParaHeroi(a, a.x, a.z)) Object.assign(this.amiga, { x: casaX0(L.def) + this.AMIGA.porta[0], z: casaZ0(L.def) + this.AMIGA.porta[1] });
  },
  // recruta do jogador com função no painel (grind, farmar, fazenda...): missão e diária só no modo livre (André 2026-11-23:
  // "se ele tiver em alguma função específica, ele só vai fazer a missão quando tiver em modo livre"). Os clãs bot seguem
  // como estão (o líder bot reparte as ordens)
  // o vigor que ele pode gastar por conta própria (CLA.livreVigor): membro de clã sem ordem guarda 80% do máximo para o clã;
  // com a ordem Farmar recurso (ia.levar) ou encomenda andando, usa tudo. Quem não é de clã: o vigor todo
  vigorLivreAmiga(j) {
    const v = vigorAgora(j.prog.vigor), ia = j.ia;
    const mx = j.prog.vigor?.m || vigorMax(j.prog);
    // ordem de farmar para nos 20% para TODO recruta, do jogador e de clã bot (André 2026-12-01 nos clãs bot; 2026-12-02: "os meus
    // recrutas param em 20% também, com ordem, que era o certo"); regra única, ver teste regra-unica-bots.mjs
    if (membroDeCla(this) && ia?.levar) return v - pisoVigorOrdem(mx);
    if (ia?.levar || (ia?.encomenda && !ia.encomenda.pronta)) return v; // no Livre todo bot guarda a reserva (regra única 2026-12-02; antes líder e aventureiro gastavam tudo)
    return v - CLA.livreVigor.reserva * (j.prog.vigor?.m || vigorMax(j.prog));
  },
  modoLivreAmiga() {
    // regra única (varredura 2026-12-02): todo membro de clã, do jogador ou de clã bot, recruta ou fixo, igual. Antes o recruta
    // Geada/Dário estava sempre "no Livre" (fazia casa e diária no meio da ordem) e nunca caía no Livre pelos 20% de vigor
    if (!membroDeCla(this)) return true;
    const K = this.claDoRecruta?.(this), m = K?.m?.find((o) => o.id === this.AMIGA.id) || K?.E?.fx?.[this.AMIGA.id]; // fixo (Kira, Lis...): E.fx
    if (!m?.fn || m.fn.k === 'livre') return true;
    // acabou o vigor no farm pedido: fica no modo livre até o vigor voltar (André 2026-11-24: "se eu colocar ele para fazer
    // alguma tarefa e acabar o vigor, ele entra em modo livre... vai fazer o que ele quiser"); o aplicarFuncoes o chama de novo
    const R = m.fn.k === 'recurso' && ENCOMENDA.recursos[m.fn.r];
    // 2026-12-02 (André, regra única): o Livre começa nos 20% (CARAVANA.vigorPiso), como no clã bot; antes só no zero
    const vg = this.amiga?.prog.vigor;
    return !!(R && ['minerar', 'lenha', 'pescar'].includes(R.coleta) && this.amiga && vigorAgora(vg) < pisoVigorOrdem(vg?.m || vigorMax(this.amiga.prog)) + 1);
  },
  // falta alguma peça da casa (que ainda dá para pôr nesta sala) ou um móvel fora do lugar?
  casaFaltaAmiga(j, L) {
    return !!this.movelForaAmiga(L) || this.AMIGA.casa.some((c) => { const p = pecaDaCasa(L.def, c); return !L.pecas.some((o) => mesmaPeca(o, p)) && !j.ia.pulas?.has(chavePeca(p)); });
  },
  // o primeiro móvel da casa (cama, baú, tocha) sem peça no lugar dele, mas com uma igual fora de qualquer lugar da casa
  movelForaAmiga(L) {
    const alvos = this.AMIGA.casa.filter((c) => CONSTRUCOES[c[0]]?.tipo === 'movel').map((c) => pecaDaCasa(L.def, c));
    for (const p of alvos) {
      if (L.pecas.some((o) => mesmaPeca(o, p))) continue;
      const velho = L.pecas.find((o) => o.k === p.k && !alvos.some((q) => mesmaPeca(o, q)));
      if (velho) return { velho, p };
    }
    return null;
  },
  moverMovelAmiga(L, { velho, p }) {
    if (!L.pecas.includes(velho)) return;
    Object.assign(velho, { x: p.x, z: p.z, r: p.r });
    this.refazerSolidosLotes(); this.avisarLote(L); this.lotesMudados?.add(L.def.id);
  },
  // arar, plantar, regar ou colher o canteiro c (sem enxada, regador nem vigor: ela é da casa)
  cuidarCanteiro(L, c) {
    const j = this.amiga, agora = Date.now(), t = L.horta[c];
    if (!t) L.horta[c] = { c: '', g: 0, w: 0, u: agora };
    else if (!t.c) {
      const s = this.AMIGA.plantas.find((s) => contar(j.prog.mochila, 'semente_' + s) > 0) || sorteia(this.AMIGA.plantas);
      if (contar(j.prog.mochila, 'semente_' + s) > 0) tirar(j.prog.mochila, 'semente_' + s, 1);
      Object.assign(t, { c: s, g: 0, u: agora, w: agora });
    } else if (fasePlanta(t.g / PLANTAS[t.c].G) >= 4) {
      const P = PLANTAS[t.c], n = P.y[0] + Math.floor(Math.random() * (P.y[1] - P.y[0] + 1));
      guardarQueCabe(j.prog.mochila, { k: t.c, n }); // o que couber (antes da revisão de 2026-11-19 entrava meia pilha)
      Object.assign(t, { c: '', g: 0, u: agora, w: 0 });
      this.guardarAmiga();
    } else { t.w = agora; t.u = agora; }
    this.avisarLote(L);
  },
  // ---------- andar ----------
  irTrabalhar(j, L, onde, dur, anim, ritmo, fim) {
    this.irPara(j, L, onde, () => {
      Object.assign(j.ia, { fase: 'trabalhar', ate: this.tempo + dur, golpe: this.tempo, anim, ritmo, fim });
      if (onde.olhar) j.ry = onde.olhar;
    });
  },
  // anda até o ponto; entre o terreno dela e a vila vai pela estrada (VILA_LOTES.estrada)
  irPara(j, L, alvo, chegou) {
    const rota = [], dentroTerras = (p) => p.z > VILA_LOTES.estrada[VILA_LOTES.estrada.length - 1][1] - 2;
    const estrada = VILA_LOTES.estrada.map(([x, z]) => ({ x, z })), fim = estrada[estrada.length - 1];
    const ruaX = VILA_LOTES.ruas[0].pontos[0][0];
    if (dentroTerras(j) && !dentroTerras(alvo)) { rota.push({ x: ruaX, z: j.z }, fim, ...estrada.slice().reverse()); }
    else if (!dentroTerras(j) && dentroTerras(alvo)) { rota.push(...estrada, { x: ruaX, z: alvo.z }); }
    // casa com parede na frente: entra e sai pela porta
    if (L && this.dentroDaCasa(L, j) !== this.dentroDaCasa(L, alvo) && L.pecas.some((p) => p.k === 'porta')) {
      const [px, pz] = this.AMIGA.porta, porta = [{ x: casaX0(L.def) + px, z: casaZ0(L.def) + pz }, { x: casaX0(L.def) + px, z: casaZ0(L.def) + pz - 1.8 }];
      if (this.dentroDaCasa(L, j)) rota.unshift(...porta.slice().reverse()); else rota.push(...porta);
    }
    rota.push(alvo);
    Object.assign(j.ia, { fase: 'andar', rota, chegou, preso: 0, longe: Infinity });
  },
  dentroDaCasa(L, p) { const [a0, b0, a1, b1] = this.AMIGA.dentro; return p.x > casaX0(L.def) + a0 + 0.2 && p.x < casaX0(L.def) + a1 - 0.2 && p.z > casaZ0(L.def) + b0 + 0.2 && p.z < casaZ0(L.def) + b1 - 0.2; },
  // De fora para fora, a linha reta passa pela casa (ela está atrás ou do lado): o canto por onde dá a volta, ou null.
  // Atrás: primeiro o canto de trás do lado mais perto, depois o da frente; dali a porta fica à vista (André 2026-11-12,
  // "ficam caminhando sem sair do lugar... batendo na parede lá da casa deles").
  contornoCasa(L, de, ate) {
    if (!L?.pecas.some((p) => p.k === 'parede')) return null;
    const [a0, b0, a1, b1] = this.AMIGA.dentro, M = 0.9, f = 0.3;
    const X0 = casaX0(L.def) + a0, X1 = casaX0(L.def) + a1, Z0 = casaZ0(L.def) + b0, Z1 = casaZ0(L.def) + b1;
    const naCasa = (x, z) => x > X0 - f && x < X1 + f && z > Z0 - f && z < Z1 + f;
    if (naCasa(de.x, de.z) || naCasa(ate.x, ate.z)) return null; // entrar e sair é pela porta (irPara)
    let corta = false;
    for (let k = 1; k < 24 && !corta; k++) corta = naCasa(de.x + (ate.x - de.x) * k / 24, de.z + (ate.z - de.z) * k / 24);
    if (!corta) return null;
    const lado = de.x < (X0 + X1) / 2 ? X0 - M : X1 + M;
    if (de.z < Z0 && Math.abs(de.x - lado) > 0.4) return { x: lado, z: Z0 - M }; // atrás da casa: o canto de trás
    if (de.z > Z1) return { x: lado, z: Z1 + M }; // na frente (indo para trás): o canto da frente
    return ate.z > Z1 ? { x: lado, z: Z1 + M } : { x: lado, z: Z0 - M }; // do lado: o canto do lado de onde quer chegar
  },
  andarAmiga(j, dt) {
    const ia = j.ia;
    // a casa no caminho: dá a volta. Ping-pong entre os cantos (achado no teste npc-diarias-ajuda, 2026-11-24: o Dario ia e
    // voltava entre dois cantos sem fim): mais de 6 cantos em 20 s, larga o contorno por 10 s (anda reto; preso, o de sempre)
    { const c = ia.rota[0] && this.tempo >= (ia.semContorno || 0) && this.contornoCasa(this.loteDaAmiga(), j, ia.rota[0]);
      if (c) {
        const K = ia.contornos && this.tempo - ia.contornos.t0 < 20 ? ia.contornos : (ia.contornos = { t0: this.tempo, n: 0 });
        if (++K.n > 6) { ia.semContorno = this.tempo + 10; ia.contornos = null; } else { ia.rota.unshift(c); ia.preso = 0; ia.longe = Infinity; }
      } }
    const alvo = ia.rota[0];
    if (!alvo) { this.pararAmiga(j); ia.fase = 'pensar'; ia.ate = this.tempo + 0.3; const f = ia.chegou; ia.chegou = null; f?.(); return; }
    const dx = alvo.x - j.x, dz = alvo.z - j.z, d = Math.hypot(dx, dz);
    if (d < (ia.rota.length > 1 ? 1.2 : 0.35)) { ia.rota.shift(); ia.preso = 0; ia.longe = Infinity; return; }
    // a um passo do ponto e sem chegar mais perto (tocha, banco, gente em cima dele): já chegou, não fica rodando em volta
    if (ia.rota.length === 1 && d < 1 && ia.preso > 0.8) { ia.rota.shift(); ia.preso = 0; ia.longe = Infinity; return; }
    // LONGE (relatório das 9h de 2026-12-04: a Moana pulou 190 m da praça até a casa dela, na base do clã; numa simulação de 2 h
    // sem jogador, pulos de 138 a 540 m): o caminho da casa ia reto e, 3 s sem avançar (morro, pedra, rio), o "andar: 3 s" o
    // punha no ponto seguinte, a centenas de metros (André 2026-12-02: "não quero que eles saiam voando pelo mapa"). Longe do
    // ponto, vai como nas viagens (pela estrada e pela ponte, de lobo); perto, anda reto como antes
    if (d > this.AMIGA.viagem.estrada) { this.irLongeAmiga(j, alvo.x, alvo.z, dt); ia.preso = 0; ia.longe = Infinity; return; }
    if (ia.viagem) { ia.viagem = null; j.montado = null; } // chegou perto pela estrada: desce do lobo e anda
    // não chega mais perto (algo no caminho): depois de 3 s aparece no ponto (melhor que ficar empurrando a parede), só com o
    // ponto a até BOT_DESTRAVA.pulo m (a tocha, o banco, a quina da casa); mais longe, o destrava de 15 s (pulo de até 5 m)
    if (d < ia.longe - 0.05) { ia.longe = d; ia.preso = 0; } else if ((ia.preso += dt) > 3) {
      if (d > BOT_DESTRAVA.pulo) { ia.preso = 0; ia.longe = d; }
      else { this.teleRegAmiga(j, alvo, 'andar: 3 s'); this.teleportes = (this.teleportes | 0) + 1; Object.assign(j, { x: alvo.x, z: alvo.z, y: this.terreno.altura(alvo.x, alvo.z, this.naCaverna?.(j) ? j.y + 1.5 : undefined) }); /* debaixo da terra: o chão de lá de baixo */ ia.rota.shift(); ia.preso = 0; ia.longe = Infinity; return; }
    }
    const corre = d + ia.rota.length * 8 > 14;
    j.entrada = { mx: dx / d * (d < 1 ? Math.max(0.4, d) : 1), mz: dz / d * (d < 1 ? Math.max(0.4, d) : 1), correr: corre };
  },
  // ---------- conversa (só o dono) ----------
  // m = { acao: 'oi' | 'casa' | 'ajuda' | 'dar' | 'time' | 'dungeon' | 'troca' | 'tchau' }
  conversaAmiga(id, m) {
    const j = this.jogadores.get(id), a = this.amiga;
    if (j && a && m && !j.bot && this.outraRaca(j, a)) return this.recusaGuerra(j, a); // Chama x Geada: da outra raça é guerra (time, troca, duelo e amizade não)
    if (!j || !a || !this.podeAmiga(id) || !m || typeof m.acao !== 'string') return;
    if (m.acao === 'seguir' || m.acao === 'naoSegue') return this.seguirAmiga(id, m.acao === 'seguir');
    if (m.acao === 'menu' || m.acao === 'op') return this.opcaoAmiga(id, m); // conversa por opções (André 2026-11-19)
    if (!m.deLonge && Math.hypot(a.x - j.x, a.z - j.z) > 4.5) return this.evento({ t: 'aviso', para: id, texto: `Chegue mais perto de ${this.AMIGA.nome}` });
    const F = this.AMIGA.falas, diga = (texto, extra = {}) => a.ia.capturaFala ? void a.ia.capturaFala.push(texto) : this.evento({ t: 'fala', para: id, npc: this.AMIGA.id, texto, pedido: a.pedido ? { k: a.pedido.k, n: a.pedido.n, nome: ITENS[a.pedido.k].nome } : null, amizade: this.amizadeAmiga(j), noTime: !!(a.time && a.time === j.time), ...extra });
    if (!this.trocarDonoAmiga(id) && !['oi', 'casa', 'horta', 'dungeon', 'tchau', 'ajuda'].includes(m.acao)) return diga(this.comOutroAmiga());
    const nomeItem = (p) => `${p.n} ${ITENS[p.k].nome.toLowerCase()}`;
    a.ia.conversaAte = m.acao === 'tchau' ? 0 : this.tempo + this.AMIGA.conversa;
    if (a.ia.fase === 'trabalhar') { a.ia.ate = Math.max(a.ia.ate, this.tempo); } // larga o trabalho na hora e volta depois
    const L = this.loteDaAmiga(), pronta = L && this.AMIGA.casa.every((c) => L.pecas.some((o) => mesmaPeca(o, pecaDaCasa(L.def, c))));
    switch (m.acao) {
      case 'oi': return diga(sorteia(F.oi));
      case 'casa': return diga(pronta ? sorteia(F.pronta) : sorteia(F.obra));
      case 'horta': return diga(sorteia(F.horta));
      case 'time': {
        if (a.time && a.time === j.time) return diga(sorteia(F.jaNoTime));
        const fora = this.foraDoTimeAmiga(j); // soldado de outro líder: nunca entra, e diz o motivo certo (André 2026-11-25)
        if (fora) { this.recusarTimeAmiga(a, j, fora); return diga(this.falaRecusaAmiga(fora)); }
        const topou = this.combinouAmiga(a) || (a.ia.chamado?.quer === 'time' && a.ia.chamado.ate > this.tempo);
        if (!topou && (a.ia.recusaAte || 0) > this.tempo) return diga(F.recusa.jaFalei);
        const v = this.decisaoTimeAmiga(a, j);
        if (!topou && !v.aceita) { this.recusarTimeAmiga(a, j, v.motivo); return diga(F.recusa[v.motivo] || F.recusa.vontade); }
        if (!this.entrarTimeAmiga(a, j)) { a.ia.recusaAte = this.tempo + 5; return diga(F.recusa.cheio); }
        a.ia.conversaAte = this.tempo + 2;
        return diga(sorteia(F.time), { time: true });
      }
      case 'dungeon': return diga(sorteia(F.dungeon));
      case 'troca': { const r = this.abrirTrocaAmiga(j); return diga(r === true ? sorteia(this.AMIGA.falasTroca.abre) : r); }
      case 'tchau': return diga(sorteia(F.tchau));
      case 'sair': { // o dono tira ela do time pela conversa
        if (a.time && a.time === j.time) { a.ia.noTime = false; this.sairDoTime(a, `${this.AMIGA.nome} saiu do time`); a.ia.fase = 'pensar'; this.pocoesAmiga(a); }
        return diga(F.voltou);
      }
      case 'ajuda': {
        if (!a.pedido && Math.random() < this.AMIGA.equipInteresse.pedir && this.pecaFracaAmiga()) return diga(this.pedeEquipAmiga());
        if (!a.pedido && Math.random() < 0.7) { const p = sorteia(this.AMIGA.pedidos); a.pedido = { k: p.k, n: p.n }; this.guardarAmiga(); }
        return diga(a.pedido ? sorteia(F.pedido).replace('{item}', nomeItem(a.pedido)) : sorteia(F.semPedido));
      }
      case 'dar': {
        const p = a.pedido; if (!p) return diga(sorteia(F.semPedido));
        if (contar(j.prog.mochila, p.k) < p.n) return diga(sorteia(F.falta).replace('{item}', nomeItem(p)));
        tirar(j.prog.mochila, p.k, p.n);
        guardarQueCabe(a.prog.mochila, { k: p.k, n: p.n });
        // paga com o que colheu (o que tiver mais) ou em ouro
        let paga = '';
        const colheita = this.AMIGA.plantas.map((k) => [k, contar(a.prog.mochila, k)]).sort((x, y) => y[1] - x[1])[0];
        if (colheita && colheita[1] > 0) {
          const n = Math.min(colheita[1], 4), prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
          if (guardar(prova, { k: colheita[0], n })) { j.prog.mochila = prova; tirar(a.prog.mochila, colheita[0], n); paga = `${n} ${ITENS[colheita[0]].nome.toLowerCase()}`; }
        }
        if (!paga) { const ouro = Math.max(5, (ITENS[p.k].venda || 2) * p.n * 2); j.prog.ouro += ouro; paga = `${ouro} de ouro`; }
        a.pedido = null;
        this.guardarAmiga();
        this.avisarProg(j);
        return diga(sorteia(F.obrigada).replace('{paga}', paga));
      }
    }
  },
  // ---------- Seguir (André 2026-11-17: "um botão seguir quando eu estiver perto dela... ela escolhe pra onde vai, eu aperto
  // Seguir e meu personagem segue ela automaticamente") ----------
  // O herói anda sozinho atrás dela no app (godot-prototipo/seguir.gd). Aqui ela só decide para onde vai: no time, escolhe
  // um campo de caça e vai na frente (passoTimeAmiga), esperando quando ele fica para trás; fora do time segue a rotina
  // dela (o campo, a coleta ou a casa) e só diz para onde está indo. liga = false: ele parou de seguir.
  seguirAmiga(id, liga, op = {}) { // op.c: o campo já escolhido; op.longe: pediu pelo chat ("te sigo"), vale de longe
    const j = this.jogadores.get(id), a = this.amiga; if (!j || !a) return;
    const ia = a.ia, LA = this.AMIGA.lidera;
    if (!liga) { if (ia.seguido?.id === id) { ia.seguido = null; ia.viagemSeguida = null; } return; }
    if (!this.AMIGA.seguivel || !LA) return;
    if (a.morto || j.morto) return;
    if (!op.longe && Math.hypot(a.x - j.x, a.z - j.z) > LA.perto) return this.evento({ t: 'aviso', para: id, texto: `Chegue mais perto de ${this.AMIGA.nome}` });
    if (!this.trocarDonoAmiga(id)) return this.evento({ t: 'aviso', para: id, texto: this.comOutroAmiga() });
    const F = this.AMIGA.falasLeva, noTime = !!(a.time && a.time === j.time), av = ia.av;
    let c = null, fala;
    if (noTime) {
      c = op.c || (ia.seguido?.id === id && ia.seguido.c ? ia.seguido.c : ia.atividade ? null : this.campoAmiga(a));
      if (c && this.fechadoParaAmiga(j, c)) c = this.campoJuntoAmiga(a, j); // ela não leva ele para onde a névoa barra
      // ronda 2026-11-18: tocando Seguir três vezes, ela disse "Vem comigo, sei onde tem bicho bom" duas vezes: outra frase
      const ult = this.ultimaFalaAmiga(j), opc = F.campo.filter((f) => f.replace('{lugar}', nomeLugarAmiga(c?.nome || '')) !== ult);
      fala = c ? sorteia(opc.length ? opc : F.campo).replace('{lugar}', nomeLugarAmiga(c.nome)) : sorteia(F.junto);
    } else if (av && ['ir', 'cacar', 'missao'].includes(av.fase) && av.c?.nome) fala = sorteia(F.solo).replace('{lugar}', nomeLugarAmiga(av.c.nome));
    else if (av && ['voltar', 'descansar'].includes(av.fase) && this.AMIGA.terreno) fala = sorteia(F.casa);
    else fala = sorteia(F.junto);
    ia.seguido = { id, c, chegou: false, ate: this.tempo + LA.ate };
    ia.viagemSeguida = null;
    this.dizerAmiga(fala, true, id);
    this.evento({ t: 'seguir', para: id, npc: a.id, nome: this.AMIGA.nome, lugar: c ? nomeLugarAmiga(c.nome) : '' }); // o app começa a seguir
  },
  // no time e com ele seguindo: vai na frente até o campo. true = cuidou do passo
  levarAmiga(j, dono, S, d, dt) {
    if (d > this.AMIGA.lidera.espera) { // ficou para trás: espera olhando para ele
      this.pararAmiga(j); j.montado = null; j.ry = Math.atan2(dono.x - j.x, dono.z - j.z); return true;
    }
    const c = S.c, dc = Math.hypot(c.x - j.x, c.z - j.z);
    if (dc <= Math.max(3, (c.r || 12) * 0.5)) { S.chegou = true; this.pararAmiga(j); j.montado = null; return true; }
    // a viagem até o campo fica separada da de vir até ele (ia.viagem): as duas usam longeAmiga
    const ia = j.ia, vg = ia.viagem; ia.viagem = ia.viagemSeguida || null;
    if (this.irLongeAmiga(j, c.x, c.z, dt)) S.chegou = true;
    ia.viagemSeguida = ia.viagem; ia.viagem = vg;
    return true;
  },
  // ---------- fase 2: time e combate (André 2026-11-09) ----------
  // fala dela que aparece para o dono mesmo sem a janela aberta (aviso no topo)
  comOutroAmiga() { return sorteia(this.AMIGA.chat.falas.comOutro).replace('{nome}', this.jogadores.get(this.amigaDono)?.nome || 'outro amigo'); },
  falarAmiga(texto) { if (this.amigaDono) this.evento({ t: 'fala', para: this.amigaDono, npc: this.AMIGA.id, texto: `${this.AMIGA.nome}: ${texto}` }); },
  // completa as poções dela até this.AMIGA.time.pocoes (ela passa na Rosa quando volta para casa)
  pocoesAmiga(j) { // compra na Rosa com o ouro dela, pelo preço da loja (André 2026-11-09: nada de poção de graça)
    this.consertoAmiga(j); // antes da poção: equipamento gasto passa no Tomás
    // poção: só a que cai dos monstros (André 2026-12-02: "eu não compro poção, eu uso os que dropam dos monstros... tira essa
    // regra"). Simulação de 2 dias: o líder ganhou 149 poções de drop e bebeu 0, o recruta ganhou 116 e bebeu 19; ninguém
    // precisou comprar. Antes comprava na Rosa até AMIGA.time.pocoes
    if (!BOT_COMPRA_POCAO) return;
    const preco = precoLoja(LOJA.find((o) => o.k === 'pocao'), j.prog.nivel) || ITENS.pocao.preco || 15; // mesmo preço da Rosa (sobe com o nível)
    const falta = Math.min(this.AMIGA.time.pocoes + (j.licoes?.pocoes || 0) - contar(j.prog.mochila, 'pocao'), Math.floor(j.prog.ouro / preco));
    if (falta > 0 && guardar(j.prog.mochila, { k: 'pocao', n: falta })) j.prog.ouro -= falta * preco;
  },
  // conserto (André 2026-11-11: "reparar sozinho com gold deles"): quando volta para casa ou cai, leva o que está gasto ao
  // Tomás e paga o preço normal do conserto (custoConserto) com o próprio ouro. Primeiro as peças do corpo, a mais gasta
  // antes; sem ouro para tudo, conserta só o que dá. Devolve quantas consertou.
  consertoAmiga(j) {
    const p = j.prog, gastas = pecasGastas(p).filter((x) => x.onde === 'equip')
      .sort((a, b) => durabilidade(p.equip[a.l]) - durabilidade(p.equip[b.l]));
    let n = 0;
    for (const x of gastas) {
      if ((p.ouro || 0) < x.custo) continue;
      p.ouro -= x.custo; delete p.equip[x.l].d; n++;
    }
    if (n) { this.aplicarStatus(j); j.progSujo = true; }
    return n;
  },
  // ---------- diário de evolução (André 2026-11-17: "ir me passando, se eles tiverem facilidade, se morrer... Cada nível,
  // se eles bugarem alguma missão") ----------
  // Só números do jogo, nada de conversa: { t, nv, o: 'nivel'|'missao'|'morreu'|'travou'|'reforco'|'evoluir', txt }.
  // Sai em /npcs.json (server/index.js) para a ronda diária contar ao André.
  // a queda no diário (ronda de 26/11: o Gael caiu 37 vezes perto do Juncal e o diário não dizia de quê): o campo ou "no
  // time", o que fazia, quem deu o golpe final (j.quedaDe, anotado no morrer de shared/simulacao.js) e onde caiu. De jogador
  // de verdade não sai o nome, só "um jogador"; bot e recruta saem pelo nome. Só para a ronda (/npcs.json, com crachá).
  textoMorteAmiga(j) {
    const ia = j.ia || {}, q = j.quedaDe; j.quedaDe = null;
    const de = !q ? 'sem golpe' : q.tipo === 'jogador' ? `${q.guerra ? 'guerra, ' : ''}${q.nome || 'um jogador'}` : `${TIPOS_INIMIGO[q.tipo]?.nome || q.tipo} Nv ${q.nivel}`;
    return [ia.av?.c?.nome || (j.time ? 'no time' : ''), ia.av?.fase || '', `por ${de}`, `em ${Math.round(j.x)},${Math.round(j.z)}`].filter(Boolean).join(' · ');
  },
  evolucaoAmiga(j, o, txt = '') {
    (j.evolucao ||= []).push({ t: Date.now(), nv: j.prog.nivel | 0, o, txt: String(txt).slice(0, 120) });
    if (j.evolucao.length > NPC_VIDA.evolucao.max) j.evolucao.splice(0, j.evolucao.length - NPC_VIDA.evolucao.max);
  },
  // a cada 5 s: subiu de nível? entregou missão? ficou tempo demais na mesma etapa (travou)?
  vigiarEvolucaoAmiga(j) {
    if (!j.semTeto) return;
    const ia = j.ia, p = j.prog, h = p.hist || {};
    if (ia.nvVisto == null) { ia.nvVisto = p.nivel | 0; ia.missaoVista = h.p | 0; }
    if ((p.nivel | 0) > ia.nvVisto) { this.evolucaoAmiga(j, 'nivel', `${ia.nvVisto} -> ${p.nivel | 0}`); ia.nvVisto = p.nivel | 0; }
    if ((h.p | 0) > ia.missaoVista) {
      for (let i = ia.missaoVista; i < (h.p | 0); i++) this.evolucaoAmiga(j, 'missao', `${i + 1}. ${HISTORIA[i]?.nome || ''}`);
      ia.missaoVista = h.p | 0;
    }
    // travou: a mesma etapa aceita há mais de NPC_VIDA.evolucao.travou s de missão (conta só o tempo em que estava nela)
    const chave = h.ac ? `${h.p}.${h.e}` : '', seg = j.missaoDia?.seg || 0;
    if (ia.etapaVista?.chave !== chave || seg < ia.etapaVista.seg0) ia.etapaVista = { chave, seg0: seg, avisou: false };
    else if (chave && !ia.etapaVista.avisou && seg - ia.etapaVista.seg0 > NPC_VIDA.evolucao.travou) {
      ia.etapaVista.avisou = true;
      const E = etapaAtual(p);
      this.evolucaoAmiga(j, 'travou', `missão ${(h.p | 0) + 1}, etapa ${(h.e | 0) + 1}: ${E?.txt || E?.ev || ''}`);
    }
  },
  // ---------- reforço e evolução sozinha (André 2026-11-17) ----------
  // "quero que ela tenha autonomia para fazer reforço de equipamento e fazer upgrade de equipamento... Se ela tiver o
  // material e o dinheiro e o equipamento, ela vai lá e faz upgrade". Mesmas regras e preços do herói (reforcar em
  // shared/progresso.js, evoluir em comecarCatalisador): paga com o próprio ouro e guarda uma reserva para poção e conserto.
  reservaAmiga(j, semLeilao = false) { // semLeilao: para evoluir a peça a meta do leilão não segura (EVOLUIR_BOT.semLeilao)
    const preco = precoLoja(LOJA.find((o) => o.k === 'pocao'), j.prog.nivel) || 15;
    // a poupança da meta (leilão, André 2026-11-21) não vai para reforço, mas só até o preço da meta: o mesmo "presa" do
    // leilão (comprarLeilaoAmiga). Antes travava a poupança inteira, que vai crescendo até quase todo o ouro: o recruta com
    // 80 mil ficava com o equipamento +1 por falta de 30 de ouro "livre" (André 2026-12-01)
    if (this.liderCofreBaixo?.(j)) return Infinity; // líder de clã bot com o cofre abaixo das contas + 20%: não gasta (André 2026-12-01)
    const lb = !semLeilao && j.leilaoBot, presa = lb ? Math.min(lb.poupado | 0, lb.meta ? lb.meta.preco | 0 : lb.poupado | 0) : 0;
    return NPC_VIDA.reforco.reserva + preco * this.AMIGA.time.pocoes + presa;
  },
  // tenta reforçar as peças do corpo (a de reforço mais baixo antes), até NPC_VIDA.reforco.tentativas por volta na vila.
  // Devolve quantas tentativas fez.
  // quem pode: Cecília, Dario, a Geada e os clãs bot (semTeto) e também os recrutas dos clãs dos jogadores (André
  // 2026-11-30: "meus recrutas todos têm 50k+ e nada de épico"; o semTeto é o teto de NÍVEL e deixava o recruta do
  // jogador sem reforço nem evolução, mesmo com o menu do clã mostrando "Melhorando o equipamento").
  melhoraEquipAmiga() { return true; }, // reforço, evolução e síntese: todo bot (regra única, 2026-12-02; antes só os sem teto e os recrutas)
  reforcoAmiga(j) {
    const p = j.prog, C = NPC_VIDA.reforco;
    if (!this.melhoraEquipAmiga(j) || motivoLibera(p, 'reforcar')) return 0;
    let n = 0, mudou = false;
    while (n < C.tentativas) {
      const Eh = p.hist?.ac ? etapaAtual(p) : null, gratis = !!(Eh?.ev === 'reforcar' && Eh.gratis);
      const pode = LUGARES.map((l) => p.equip[l]).filter((it) => {
        if (!it || !ehEquip(it.k) || (it.e | 0) >= Math.min(reforcoMax(it), C.max)) return false;
        const pr = reforcoPrecisa(it, (it.e | 0) + 1); if (atributoDoReforco(p.atr, pr.k) < pr.n) return false;
        if (gratis) return true;
        const m = materialReforco(it);
        return (p.ouro || 0) - custoReforco(it) >= this.reservaAmiga(j) && (!m || contar(p.mochila, m.k) >= m.n);
      }).sort((a, b) => (a.e | 0) - (b.e | 0));
      if (!pode.length) break;
      const r = reforcar(p, pode[0], Math.random(), gratis); n++;
      if (r.erro) break;
      mudou = true;
      if (r.custo) this.caixa(j, 'reforco', -r.custo);
      if (r.ok) this.historia(j, 'reforcar', { v: r.e });
      this.evolucaoAmiga(j, 'reforco', `${nomeDoItem(pode[0])} ${r.ok ? 'subiu' : 'falhou'} (${r.de} -> ${r.e}, ${r.custo} de ouro)`);
    }
    if (mudou) { this.aplicarStatus(j); j.progSujo = true; this.guardarAmiga(); }
    return n;
  },
  // receita de evoluir (receitaEvoluir) que ela já pode pagar, sem contar a estação: material, vigor e o que a
  // história libera. Mesmo que motivoReceita, menos o "perto da bigorna".
  motivoEvoluirAmiga(j, R) {
    const p = j.prog;
    if (profNivel(p.prof?.[R.prof]) < R.nivel) return 'nivel';
    if (motivoLibera(p, 'forja') || motivoLibera(p, 'evoluir', R.r)) return 'libera';
    for (const [k, n] of Object.entries(R.usa)) if (contar(p.mochila, k) < n) return 'material';
    if (vigorAgora(p.vigor) < R.vigor) return 'vigor'; // evoluir a peça fica fora da reserva do Livre (CLA.livreVigor): custa mais que os 20% e nunca sairia
    return '';
  },
  // qual peça do corpo dá para evoluir agora e em qual estação pública: { l, x, z, k } ou null
  evoluirQualAmiga(j) {
    const p = j.prog;
    if (!this.melhoraEquipAmiga(j) || (j.ia.evoFalhou || 0) > this.tempo || p.mochila.indexOf(null) < 0) return null;
    for (const l of LUGARES) {
      const it = p.equip[l]; if (!it || !ehEquip(it.k)) continue;
      const R = this.receitaEvoluir(it); if (!R || this.motivoEvoluirAmiga(j, R)) continue;
      const k = RECEITA_ESTACAO(R);
      let E = null, md = Infinity;
      for (const o of this.mapa.estacoes || []) if (o.k === k && !zonaFechadaEm(p, o.x, o.z)) { const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < md) { md = d; E = o; } }
      if (E) return { l, k: it.k, r: it.r, x: E.x, z: E.z }; // vai até ela como o "Ir" do herói
    }
    return null;
  },
  // anda até a estação, tira a peça do corpo, evolui e veste de novo. true = terminou (deu certo ou não)
  evoluirSozinhoAmiga(j, av, dt) {
    const p = j.prog, ev = av.evo, fim = (ok) => {
      if (!ok) j.ia.evoFalhou = this.tempo + 1800; // não deu: tenta de novo daqui a meia hora
      this.evolucaoAmiga(j, 'evoluir', ok ? `${nomeDoItem(p.mochila[ev.i] || p.equip[ev.l] || ev)}` : 'não deu');
      if (ev.i != null) { // veste de volta o que estiver no lugar (evoluída ou igual, se falhou)
        const it = p.mochila[ev.i];
        if (it && it.k === ev.k && !p.equip[ev.l]) { p.equip[ev.l] = it; p.mochila[ev.i] = null; }
        ev.i = null;
      }
      this.aplicarStatus(j); j.progSujo = true; this.guardarAmiga();
      return true;
    };
    if (ev.i != null) { // esperando a barrinha de evoluir (passoEvoluir)
      if (j.fabrica && this.tempo < av.ate) return false;
      return fim(!j.fabrica);
    }
    if (this.tempo > av.ate) return fim(false);
    const it = p.equip[ev.l], R = it && this.receitaEvoluir(it);
    if (!R) return fim(false);
    if (!this.estacaoPerto(j, R) && !this.chegouMissaoAmiga(j, ev.x, ev.z, dt)) return false;
    this.pararAmiga(j);
    const i = p.mochila.indexOf(null);
    if (!it || it.k !== ev.k || it.r !== ev.r || i < 0 || j.fabrica) return fim(false);
    p.equip[ev.l] = null; p.mochila[i] = it; ev.i = i;
    let erro = '';
    this.comecarCatalisador(j, { acao: 'evoluir' }, i, it, (texto) => { erro = texto; });
    if (erro || !j.fabrica) return fim(false);
    av.ate = this.tempo + CATALISADOR.tempoEvoluir + 5;
    return false;
  },
  // ---------- caminho até o Épico (André 2026-11-30, opção A: "pode fazer a A") ----------
  // Recruta e bot destroem as peças Raras que sobram (em vez de vender) e viram Runa/Selo Raro; com 10 Raros e o ouro
  // (CATALISADOR.sintese) a Mirela faz o Épico (Lendário: 10 Épicos); com o catalisador e o material, evoluem na bigorna
  // (evoluirQualAmiga). A arma do jeito dele vem primeiro, depois o resto do corpo. Mesmas regras e preços do herói.
  // André 2026-12-21 ("eles só estão fazendo reforço... as pedras que eles ganham para fazer upgrade, não vi ninguém usando"):
  // entre as peças de raridade mais baixa, a primeira cujo catalisador ele tem ou consegue fazer na alquimista com o que tem
  // (regra-bot.js catalisadorAlcancavelBot). Antes era sempre a arma: a Runa quase não cai (só de arma Rara destruída) e ele
  // esperava as 10 Runas para sempre com 60 Selos parados na mochila
  pecaEvoluirAmiga(j) {
    const p = j.prog, arma = (p.atr?.int | 0) > (p.atr?.for | 0) ? ['cajado', 'espada'] : ['espada', 'cajado'];
    const ordem = [...arma, ...LUGARES.filter((l) => !arma.includes(l))];
    const l0 = [];
    for (const l of ordem) {
      const it = p.equip[l]; if (!it || !ehEquip(it.k)) continue;
      const R = this.receitaEvoluir(it); if (!R) continue;
      l0.push({ l, it, R });
    }
    if (!l0.length) return null;
    const rMin = Math.min(...l0.map((o) => o.it.r | 0)), baixas = l0.filter((o) => (o.it.r | 0) === rMin); // empate: a arma antes
    return baixas.find((o) => { const k = Object.keys(o.R.usa).find((x) => ITENS[x]?.catalisador); return !k || catalisadorAlcancavelBot(p.mochila, k); }) || baixas[0];
  },
  // o catalisador que a peça da vez pede: { k, cr, tipo } ou null
  catalisadorDaVezAmiga(j) {
    const P = this.pecaEvoluirAmiga(j); if (!P) return null;
    const k = Object.keys(P.R.usa).find((x) => ITENS[x]?.catalisador);
    return k ? { k, cr: ITENS[k].cr, tipo: ITENS[k].catalisador, P } : null;
  },
  // material da evolução da peça da vez (sem o catalisador), para a loja não levar: { item: quantos }
  guardaEvoluirAmiga(j) {
    const P = this.pecaEvoluirAmiga(j); if (!P) return {};
    return Object.fromEntries(Object.entries(P.R.usa).filter(([k]) => !ITENS[k]?.catalisador));
  },
  // destrói as peças Raras da mochila que ele não veste (o arrumar já vestiu as melhores). Devolve quantas destruiu
  destruirSobraAmiga(j) {
    const p = j.prog, enc = j.ia?.encomenda; let n = 0; const ganhou = {};
    for (let i = 0; i < p.mochila.length; i++) {
      const it = itemValido(p.mochila[i]);
      if (!it || !ehEquip(it.k) || (it.r | 0) !== 1 || it.cad || (enc && enc.item === it.k)) continue;
      const ganho = this.sortearDestruir(it), prova = p.mochila.map((o) => (o ? { ...o } : null));
      prova[i] = null;
      if (!ganho.every(([k, q]) => guardar(prova, { k, n: q }))) continue; // não cabe o catalisador: fica para a loja/leilão
      p.mochila.splice(0, p.mochila.length, ...prova);
      for (const [k, q] of ganho) ganhou[k] = (ganhou[k] || 0) + q;
      this.historia(j, 'destruir', { k: it.k }); n++;
    }
    if (n) { this.evolucaoAmiga(j, 'destruir', `${n} peça(s) Rara(s): ${Object.entries(ganhou).map(([k, q]) => `+${q} ${ITENS[k].nome}`).join(', ') || 'nada'}`); j.progSujo = true; }
    return n;
  },
  // dá para a Mirela fazer o catalisador da vez? { k, x, z } ou null
  sinteseQualAmiga(j) {
    const p = j.prog, S = CATALISADOR.sintese;
    if (!this.melhoraEquipAmiga(j) || (j.ia.sinFalhou || 0) > this.tempo) return null;
    const C = this.catalisadorDaVezAmiga(j); if (!C || contar(p.mochila, C.k) > 0) return null;
    if (motivoLibera(p, 'forja') || motivoLibera(p, 'evoluir', C.P.R.r)) return null;
    // em cadeia (André 2026-12-21): o Lendário pede 10 Épicos; sem eles, faz primeiro o Épico com os Raros (regra-bot.js)
    const cr = degrauSinteseBot(p.mochila, C.tipo, C.cr), k = CATALISADOR[C.tipo][cr - 1];
    const cu = S.custo[cr]; if (!cu || cr > S.ate) return null;
    const de = CATALISADOR[C.tipo][cr - 2];
    if (contar(p.mochila, de) < cu.n || (p.ouro || 0) - cu.ouro < this.reservaAmiga(j, EVOLUIR_BOT.semLeilao)) return null;
    const npc = (this.mapa.npcs || []).find((o) => o.id === S.npc);
    if (!npc || zonaFechadaEm(p, npc.x, npc.z)) return null;
    return { k, x: npc.x, z: npc.z };
  },
  // em casa (no Baú do Clã), com o catalisador da peça da vez na mochila: pega do Baú do Clã o material da evolução que falta
  // (André 2026-12-21: "ensine eles a fazerem upgrade de equipamento"). Antes ele só tinha o que juntava sozinho no Livre
  // (barra de ferro, couro e tecido iam todos para o clã) e a evolução nunca saía. Vale para todo bot de clã. true = pegou
  materialEvoluirDoBauAmiga(j) {
    const P = this.pecaEvoluirAmiga(j); if (!P || !EVOLUIR_BOT.bau) return false;
    const kc = Object.keys(P.R.usa).find((x) => ITENS[x]?.catalisador); if (kc && contar(j.prog.mochila, kc) < 1) return false;
    const K = claDoBot(this, this), B = K && this.bauDoCla?.(K), casa = K && this.lugarBauCla?.(K);
    if (!B || !casa || Math.hypot(casa.x - j.x, casa.z - j.z) > EVOLUIR_BOT.perto) return false;
    let pegou = false;
    for (const [k, n] of Object.entries(P.R.usa)) {
      if (k === kc) continue;
      let q = Math.min(n - contar(j.prog.mochila, k), contar(B.itens, k));
      if (q > 0) { if (!guardar(j.prog.mochila, { k, n: q })) break; tirar(B.itens, k, q); pegou = true; }
      // a barra que falta sai do minério do Baú do Clã, como na fornalha do Armazém (EVOLUIR_BOT.fundir: 3 minérios + o fogo)
      const F = EVOLUIR_BOT.fundir[k]; q = n - contar(j.prog.mochila, k); if (!F || q <= 0) continue;
      q = Math.min(q, Math.floor(contar(B.itens, F.min) / F.n), contar(B.itens, F.fogo)); if (q <= 0) continue;
      if (!guardar(j.prog.mochila, { k, n: q })) break;
      tirar(B.itens, F.min, q * F.n); tirar(B.itens, F.fogo, q); pegou = true;
    }
    if (pegou) { this.mexeuBau?.(B); j.progSujo = true; }
    return pegou;
  },
  // anda até a Mirela e sintetiza 1. true = terminou (deu certo ou não)
  sinteseSozinhoAmiga(j, av, dt) {
    const sn = av.sin, S = CATALISADOR.sintese, fim = (ok, txt) => {
      if (!ok) j.ia.sinFalhou = this.tempo + 1800;
      this.evolucaoAmiga(j, 'sintese', ok ? ITENS[sn.k].nome : `não deu${txt ? ': ' + txt : ''}`);
      j.progSujo = true; this.guardarAmiga();
      return true;
    };
    if (!sn || this.tempo > av.ate) return fim(false, 'longe');
    if (Math.hypot(sn.x - j.x, sn.z - j.z) > S.perto - 0.5 && !this.chegouMissaoAmiga(j, sn.x, sn.z, dt)) return false;
    this.pararAmiga(j);
    let erro = '';
    const ok = this.sintetizar(j, { k: sn.k, n: 1 }, (t) => { erro = t; });
    return fim(ok, erro);
  },
  // vontade de entrar no time (0 a 1) e o motivo mais forte contra. Regras com sorteio, sem IA paga.
  vontadeAmiga(a, dono) {
    // soldado obedece só ao líder do clã dele (André 2026-11-22). Clã bot (Guarda da Chama, Lobos da Geada) é neutro ou
    // inimigo: não entra no time de jogador nenhum. O motivo é o de verdade (André 2026-11-25): líder de clã, membro de clã
    if (NPC_SOLDADO.ligado) { const ms = this.motivoSoldadoAmiga(); if (ms === 'lider' && !this.liderTopaTimeAmiga(dono)) return { p: 1, motivo: 'vontade' }; return this.AMIGA.recruta && !this.AMIGA.clanpc && dono?.conta === this.AMIGA.lider ? { p: 1, motivo: 'vontade' } : { p: 0, motivo: ms }; } // líder de clã bot que topa (André 2026-11-27)
    const R = this.AMIGA.time, A = this.AMIGA, contra = [];
    // André 2026-11-16: amizade até 4 = base (60%), de 4 a 10 sobe até 100%; cada 5 níveis ACIMA de quem chama tira 5%
    const amz = this.amizadeAmiga(dono), b = A.amizadeBase ?? 4, topo = A.amizade?.max || 10;
    let p = A.amizadeBase != null ? R.base + Math.max(0, Math.min(topo, amz) - b) * (1 - R.base) / Math.max(1, topo - b) : R.base + Math.min(R.amizadeMax, (a.amizade | 0) * R.porAmizade);
    const acima = (a.prog.nivel | 0) - (dono.prog.nivel | 0);
    if (A.acimaCada && acima >= A.acimaCada) contra.push(['fraco', Math.floor(acima / A.acimaCada) * A.acimaTira]);
    if (a.vida < a.vidaMax * 0.5) contra.push(['cansada', R.cansada]);
    const L = this.loteDaAmiga(), agora = Date.now();
    if (L && Object.values(L.horta).some((t) => { if (!t.c) return false; crescerPlanta(t, agora); return fasePlanta(t.g / PLANTAS[t.c].G) >= 4 || !(t.w && agora < t.w + REGA_MS); })) contra.push(['horta', R.horta]);
    // de noite não pesa mais contra (regra única, André 2026-12-02: "tá tudo liberado"; nenhum bot tem horário)
    const dif = (dono.prog.nivel | 0) - (a.prog.nivel | 0) - R.nivelLivre;
    if (dif > 0 && R.perigoMax > 0) contra.push(['perigo', Math.min(R.perigoMax, dif * R.porNivel)]);
    for (const [, n] of contra) p -= n;
    contra.sort((x, y) => y[1] - x[1]);
    return { p: Math.max(R.min, Math.min(R.max, p)), motivo: contra[0]?.[0] || 'vontade' };
  },
  // André 2026-11-13 ("acabou de me negar e duas falas depois me chama pra caçar"): a vontade de caçar é sorteada UMA vez e
  // vale por um tempo (AMIGA.time.humor s). A IA fica sabendo antes de falar (contextoAmiga.humor) e o jogo usa o mesmo
  // sorteio quando ele chama: o que ela fala e o que ela faz batem, e ela não muda de ideia a cada mensagem.
  decisaoTimeAmiga(a, j, guardar = false) {
    const ia = a.ia, h = ia.humor;
    if (this.semIaAmiga(a, j) && !this.soldadoAmiga()) return { ate: this.tempo + 300, conta: j.conta, aceita: false, motivo: 'ocupada' }; // a IA dela acabou hoje: "tô meio ocupada"
    // um não dado vale enquanto durar a recusa; o sorteio contado à IA (guardar, de contextoAmiga) vale 'humor' s
    if (h && h.conta === j.conta && (h.recusa ? (ia.recusaAte || 0) > this.tempo : h.ate > this.tempo)) return h;
    const v = this.vontadeAmiga(a, j), novo = { ate: this.tempo + (this.AMIGA.time.humor ?? 90), conta: j.conta, aceita: Math.random() < v.p, motivo: v.motivo };
    if (guardar) ia.humor = novo;
    return novo;
  },
  // recusou: fica recusando por uns minutos (AMIGA.time.humorRecusa), como gente que disse não e não muda a cada fala
  recusarTimeAmiga(a, j, motivo) {
    const T = this.AMIGA.time; a.ia.recusaAte = this.tempo + Math.max(T.esperaRecusa, T.humorRecusa ?? 180);
    a.ia.humor = { ate: a.ia.recusaAte, conta: j.conta, aceita: false, motivo: motivo || a.ia.humor?.motivo || 'vontade', recusa: true };
  },
  // entrou no time com alguém bem mais fraco: comenta de leve, como amigo (André 2026-11-16)
  falaNivelBaixoAmiga(a, j) {
    const n = (a.prog.nivel | 0) - (j.prog.nivel | 0), F = this.AMIGA.falas.nivelBaixo;
    if (!F || n < (this.AMIGA.acimaFala ?? 5)) return false;
    this.dizerAmiga(sorteia(F).replace('{n}', n), false, j.id); return true;
  },
  // cheio para o grupo de quem entra (André 2026-11-27: TIME.max por clã): recruta conta no grupo do líder dele
  timeCheioAmiga(j) { return !!(j.time && this.cabeNoTime(j.time, this.amiga ? this.grupoTime(this.amiga) : this.grupoTime(j))); },
  // o campo c ainda está fechado na história de j? texto curto com a missão que abre, ou '' (aberto)
  fechadoParaAmiga(j, c) {
    const Z = c && !j.bot && zonaFechadaEm(j.prog, c.x, c.z); if (!Z) return '';
    const M = HISTORIA[QUEM_LIBERA[Z.id]];
    return `a ${nomeLugarAmiga(c.nome)} nível ${c.nivel || 1} você ainda não liberou${M ? ` (falta a missão "${M.nome}")` : ''}`;
  },
  // campo para caçar junto: aberto para os dois e no nível do mais fraco (o mais forte que cabe), ou null
  campoJuntoAmiga(a, j) {
    const n = Math.min(a.prog.nivel | 0, j.prog.nivel | 0) + NPC_VIDA.aventura.campoAcima;
    const l = this.cacas.map((x) => x.def).filter((c) => !c.boss && !c.tunel && !zonaFechadaEm(a.prog, c.x, c.z) && !zonaFechadaEm(j.prog, c.x, c.z))
      .sort((x, y) => (x.nivel || 1) - (y.nivel || 1) || Math.hypot(x.x - j.x, x.z - j.z) - Math.hypot(y.x - j.x, y.z - j.z));
    return l.filter((c) => (c.nivel || 1) <= n).at(-1) || l[0] || null;
  },
  // ela está esperando resposta de um chamado dela para isso (time, pescar...)? (o "bora" dele é aceitar)
  chamouAmiga(quer) { const c = this.amiga?.ia.chamado; return !!(c && c.ate > this.tempo && c.quer === quer); },
  // campo de caça pelo nome que ela ou ele disse (o mais forte do nome que cabe no nível dela) ou null
  campoPorNomeAmiga(a, lugar) {
    const n = normAmiga(lugar || '').replace(/^(a|o|na|no|da|do|para|pra|em) /, ''); if (n.length < 4) return null;
    const l = this.cacas.map((x) => x.def).filter((x) => !x.boss && !x.tunel && (!x.raca || x.raca === (this.AMIGA.raca || 'chama')) && normAmiga(x.nome).includes(n) && !zonaFechadaEm(a.prog, x.x, x.z)).sort((x, y) => (x.nivel || 1) - (y.nivel || 1));
    const cabe = l.filter((x) => (x.nivel || 1) <= (a.prog.nivel | 0) + NPC_VIDA.aventura.campoAcima);
    return cabe.at(-1) || l[0] || null;
  },
  // André 2026-11-17 ("posso ir com você? Ela: claro, vem. Me dá time. Aí eu aceito"): topou pelo chat, ela manda o convite
  // do time como um jogador (cartão Entrar/Recusar, simulacao.time). c: o campo para onde ela vai levar (o dela, se está
  // caçando). true = mandou.
  convidarTimeAmiga(a, j, c) {
    if (!this.AMIGA.convida || j.bot || a.morto || (a.time && a.time === j.time) || this.timeCheioAmiga(j)) return false;
    const av = a.ia.av;
    c ||= av && ['ir', 'cacar'].includes(av.fase) && !av.coleta ? av.c : null;
    // André 2026-11-17: campo que ele ainda não liberou: avisa e leva num que os dois podem ir
    const fechado = this.fechadoParaAmiga(j, c);
    // André 2026-11-17 ("não precisa explicar tanto, dá aspecto de bot"): curto e natural, sem citar missão
    if (fechado) {
      const outro = this.campoJuntoAmiga(a, j); const mesmo = outro && c && nomeLugarAmiga(outro.nome) === nomeLugarAmiga(c.nome); // dois campos com o mesmo nome: diz o nível
      a.ia.avisoFechado = outro ? `Lá ainda não dá pra você, bora na ${nomeLugarAmiga(outro.nome)}${mesmo ? ` de nível ${outro.nivel || 1}` : ''}? Te mandei o time.` : 'Lá ainda não dá pra você. Te mandei o time.'; c = outro; }
    j.conviteTime = { de: a.id, ate: this.tempo + TIME.convite };
    a.ia.convidou = { id: j.id, c: c || null, ate: this.tempo + TIME.convite };
    this.evento({ t: 'time', para: j.id, fase: 'convite', de: a.id, nome: this.AMIGA.nome, dur: TIME.convite });
    return true;
  },
  // ele tocou Entrar no convite dela: entra no time e, se ela ia para um campo, ela vai na frente e ele vai atrás (Seguir)
  aceitouConviteAmiga(id) {
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto }), C = a.ia.convidou;
    const p = j.conviteTime; if (!p || p.de !== a.id || p.ate < this.tempo || !C || C.id !== id) return aviso('O convite para o time já expirou');
    j.conviteTime = null; a.ia.convidou = null;
    if (a.time && a.time !== j.time) return aviso(`${this.AMIGA.nome} já está em outro time`);
    const fora = !(a.time && a.time === j.time) && this.foraDoTimeAmiga(j); if (fora) return aviso(this.avisoForaDoTimeAmiga(fora, j)); // convite de antes da regra (André 2026-11-25)
    if (!(a.time && a.time === j.time)) {
      if (!this.trocarDonoAmiga(id)) return aviso(this.comOutroAmiga());
      if (!this.entrarTimeAmiga(a, j)) return aviso(this.cabeNoTime(j.time, this.grupoTime(a)) || `O time já tem ${TIME.max} pessoas`);
    }
    const ia = a.ia, plano = this.AMIGA.atividades[ia.plano] ? ia.plano : null;
    ia.chamado = null; ia.vir = null; ia.plano = null;
    this.gostoAmiga(j, plano || 'time');
    if (plano) { if (ia.atividade && ia.atividade !== plano) this.fimAtividadeAmiga(a, true); this.comecarAtividadeAmiga(a, plano); return; }
    if (ia.missaoJunto?.id === id) { ia.missaoJunto.ate = this.tempo + NPC_VIDA.missao.juntoSeg; this.alvoMissaoJuntoAmiga(a, j, true); return; } // ele se ofereceu para a missão dela: vai na frente até a etapa
    let c = C.c || this.campoAmiga(a);
    if (this.fechadoParaAmiga(j, c)) c = this.campoJuntoAmiga(a, j); // ela não leva ele para onde a névoa barra
    if (c && this.AMIGA.seguivel && this.AMIGA.lidera) { // ela vai na frente até o campo e o app dele segue ela
      ia.seguido = { id, c, chegou: false, ate: this.tempo + this.AMIGA.lidera.ate }; ia.viagemSeguida = null;
      this.evento({ t: 'seguir', para: id, npc: a.id, nome: this.AMIGA.nome, lugar: nomeLugarAmiga(c.nome) });
    }
  },
  recusouConviteAmiga(id) { const a = this.amiga, j = this.jogadores.get(id); if (!a || !j) return; if (j.conviteTime?.de === a.id) j.conviteTime = null; if (a.ia.convidou?.id === id) a.ia.convidou = null; },
  // André 2026-11-13 ("como se fosse um jogador real"): o botão de time só convida, sem fala nenhuma no chat.
  // Combinou pelo chat (ou ela chamou para o time): entra. Sem combinar: decide como sempre (pode recusar).
  // André 2026-11-14 ("só na missão ela não nega"): na etapa da história que pede time, ela sempre aceita, e quem não
  // jogador também. Fora dessa etapa, tudo igual: pode recusar.
  // André 2026-11-25: soldado de outro líder (o Dario, os clãs bot) nunca entra, nem na etapa da história; o aviso diz por quê.
  conviteTimeAmiga(id) {
    const a = this.amiga, j = this.jogadores.get(id), nome = this.AMIGA.nome; if (!a || !j) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    const missao = !j.bot && etapaAtual(j.prog)?.ev === 'time';
    if (!this.podeAmiga(id)) return aviso(`${nome} não pode entrar no seu time agora`);
    if (a.time && a.time === j.time) return aviso(`${nome} já está no seu time`);
    if (a.time) return aviso(`${nome} já está em outro time`);
    if (this.timeCheioAmiga(j)) return aviso(this.cabeNoTime(j.time, this.grupoTime(a)) || `O time já tem ${TIME.max} pessoas`);
    const fora = this.foraDoTimeAmiga(j); if (fora) return aviso(this.avisoForaDoTimeAmiga(fora, j));
    if (!this.trocarDonoAmiga(id)) return aviso(`${nome} está com outra pessoa agora`);
    const ia = a.ia, recusa = () => aviso(`${nome} recusou o convite para o time`);
    if (a.morto) return recusa();
    if (this.semIaAmiga(a, j)) { this.dizerAmiga(this.falaRecusaAmiga('ocupada'), false, id); return recusa(); } // a IA dela acabou hoje (André 2026-11-17)
    const topou = missao || this.combinouAmiga(a) || (ia.chamado?.quer === 'time' && ia.chamado.ate > this.tempo);
    if (!topou && (ia.recusaAte || 0) > this.tempo) return recusa();
    const dv = this.decisaoTimeAmiga(a, j);
    if (!topou && !dv.aceita) { this.recusarTimeAmiga(a, j, dv.motivo); return recusa(); }
    if (!this.entrarTimeAmiga(a, j)) return aviso(this.cabeNoTime(j.time, this.grupoTime(a)) || `O time já tem ${TIME.max} pessoas`);
    this.falaNivelBaixoAmiga(a, j);
    const plano = this.AMIGA.atividades[ia.plano] ? ia.plano : null;
    ia.chamado = null; ia.vir = null; ia.plano = null;
    this.gostoAmiga(j, plano || 'time');
    if (plano) { if (ia.atividade && ia.atividade !== plano) this.fimAtividadeAmiga(a, true); this.comecarAtividadeAmiga(a, plano); }
  },
  // ---------- duelo (André 2026-11-17: "chamar duelo tanto contra Dario e Cecília qt contra jogadores") ----------
  // Chamou pelo botão "Duelo": aceita ou recusa na hora, como um jogador (André: "o botão de aceitar e recusar, sem chat
  // pronto"). Decide pelo humor (sorteio que vale DUELO.npc.humor s para essa pessoa), pela vida, pela noite e pela IA
  // do dia (acabou = recusa). true = aceitou (a Simulacao começa o duelo).
  pedidoDueloAmiga(j) {
    const a = this.amiga, N = DUELO.npc; if (!a || !j) return false;
    const nao = () => { this.evento({ t: 'aviso', para: j.id, texto: `${this.AMIGA.nome} recusou o duelo` }); return false; };
    if (this.semIaAmiga(a, j) || a.troca || (a.time && !a.time.membros.includes(j.id) && this.emCombate(a))) return nao();
    const ia = a.ia, h = ia.dueloHumor;
    if (h && h.conta === j.conta && h.ate > this.tempo && !h.aceita) return nao();
    let p = N.base + Math.min(10, this.amizadeAmiga(j) || 0) * N.porAmizade;
    if (a.vida < a.vidaMax * 0.5) p -= N.cansada;
    if (ehNoite(horaDoJogo(j.prog.dia))) p -= N.noite;
    const aceita = Math.random() < Math.max(N.min, Math.min(N.max, p));
    ia.dueloHumor = aceita ? null : { ate: this.tempo + N.humor, conta: j.conta, aceita: false };
    if (!aceita) return nao();
    ia.cer = null; ia.viagem = null;
    return true;
  },
  // no duelo: para na contagem olhando para ele; depois luta com a arma e as skills dela (atacarAmiga), cura com pouca
  // vida e não sai do círculo
  passoDueloAmiga(j) {
    const o = this.oponenteDuelo(j), D = j.duelo; if (!o || !D) return this.pararAmiga(j);
    j.montado = null;
    j.ry = Math.atan2(o.x - j.x, o.z - j.z);
    if (!D.luta || j.trava > 0) return this.pararAmiga(j);
    if (j.vida < j.vidaMax * 0.45 && this.habOkAmiga(j, 'cura_floresta')) { this.pararAmiga(j); return this.usarHabQ(j.id, 'cura_floresta'); }
    if (Math.hypot(j.x - D.x, j.z - D.z) > DUELO.raio - 3) return this.irDireto(j, D.x, D.z, true); // perto da borda: volta pro meio
    const c = { s: { pertoDeMim: 1, agrupados: 0 }, jeito: CEREBRO.jeitos[this.AMIGA.id] || this.AMIGA.luta || CEREBRO.jeitos.padrao };
    this.atacarAmiga(j, o, c);
  },
  // Arena PvP 3x3 (André 2026-11-21, shared/arena.js): caída, espera levantar; na contagem, parada olhando para o meio;
  // na luta vai no inimigo mais perto (o que bateu nela por último, se ainda estiver de pé), cura com pouca vida e não sai
  // da arena
  passoArenaAmiga(j) {
    const P = j.pvp, A = P.M.A || PVP.arena; j.montado = null; // a arena da partida (X1 tem a sua, André 2026-12-15)
    if (j.morto || P.M.fase !== 'luta' || j.trava > 0) { if (!j.morto) j.ry = Math.atan2(A.x - j.x, A.z - j.z); return this.pararAmiga(j); }
    const l = this.inimigosArena(j); if (!l.length) return this.irDireto(j, A.x, A.z, true);
    let o = l.find((x) => x.id === j.ia.pvpAlvo && Math.hypot(x.x - j.x, x.z - j.z) < 12);
    if (!o) { o = l[0]; for (const x of l) if (Math.hypot(x.x - j.x, x.z - j.z) < Math.hypot(o.x - j.x, o.z - j.z)) o = x; }
    j.ia.pvpAlvo = o.id;
    if (j.vida < j.vidaMax * 0.4 && this.habOkAmiga(j, 'cura_floresta')) { this.pararAmiga(j); return this.usarHabQ(j.id, 'cura_floresta'); }
    if (Math.hypot(j.x - A.x, j.z - A.z) > A.r - 1.5) return this.irDireto(j, A.x, A.z, true); // na borda: volta pro meio
    // muro, pilar ou rocha entre ela e o alvo (os obstáculos da arena são sólidos): contorna pelo lado, sempre o mesmo
    // até a linha abrir (troca de lado se ficar presa uns segundos); flecha e magia também param no obstáculo
    const k = this.bloqueioArena(j, o);
    if (k) return this.contornarAmiga(j, o, k);
    j.ia.pvpLado = 0;
    const c = { s: { pertoDeMim: l.filter((x) => Math.hypot(x.x - j.x, x.z - j.z) < 6).length, agrupados: 0 }, jeito: CEREBRO.jeitos[this.AMIGA.id] || this.AMIGA.luta || CEREBRO.jeitos.padrao };
    this.atacarAmiga(j, o, c);
  },
  // anda de lado do obstáculo k que tapa o alvo o, sempre pelo mesmo lado até a linha abrir (troca se ficar presa 4 s)
  contornarAmiga(j, o, k) {
    const dx = o.x - j.x, dz = o.z - j.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    if (!j.ia.pvpLado) { j.ia.pvpLado = (k.x - j.x) * uz - (k.z - j.z) * ux > 0 ? 1 : -1; j.ia.pvpLadoT = this.tempo; }
    if (this.tempo - j.ia.pvpLadoT > 4) { j.ia.pvpLado *= -1; j.ia.pvpLadoT = this.tempo; }
    const lado = j.ia.pvpLado;
    return this.irDireto(j, j.x - uz * lado * 3 + ux * 0.6, j.z + ux * lado * 3 + uz * 0.6, true);
  },
  // o primeiro sólido (círculo) do mundo na linha dela até o alvo, ou null (a magia não passa: visaoLivre)
  bloqueioVisao(j, o) {
    const dx = o.x - j.x, dz = o.z - j.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    let achou = null, ate = d;
    const l = new Set(this.obstaculos); for (let s = 0; s <= d + 6; s += 6) for (const k of this.pertoNaMata(j.x + ux * Math.min(s, d), j.z + uz * Math.min(s, d))) l.add(k);
    for (const k of l) {
      if (k.gente || k.semTopo || (k.alto != null && (j.y || 0) + 1.2 > k.alto)) continue;
      const t = (k.x - j.x) * ux + (k.z - j.z) * uz;
      if (t < 0 || t > ate) continue;
      if (Math.hypot(j.x + ux * t - k.x, j.z + uz * t - k.z) < k.r + 0.45) { ate = t; achou = k; }
    }
    return achou;
  },
  // o primeiro obstáculo sólido da arena PvP na linha dela até o alvo (até 10 m), ou null
  bloqueioArena(j, o) {
    const dx = o.x - j.x, dz = o.z - j.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    let achou = null, ate = Math.min(d, 10);
    for (const k of this.pertoNaMata(j.x, j.z)) {
      if (!k.arena || (j.y || 0) > k.alto - 0.05) continue;
      const t = (k.x - j.x) * ux + (k.z - j.z) * uz;
      if (t < 0 || t > ate) continue;
      if (Math.hypot(j.x + ux * t - k.x, j.z + uz * t - k.z) < k.r + 0.45) { ate = t; achou = k; }
    }
    return achou;
  },
  // "Farmar recurso: Fragmento de Alma" (André 2026-11-23: "eles vão caçar geadas para matar"): o recruta caça quem é da
  // outra raça (as regras da guerra: acima da Trégua, fora da zona segura); o fragmento vai direto ao Baú do Clã
  // (fragmentoGuerra). Ninguém perto: anda pela rota da ronda da outra raça (onde ela costuma passar). No time, manda o time.
  almaAmiga(j, dt) {
    const fn = j.ia.funcao; if (!fn || fn.k !== 'alma' || !(this.AMIGA.recruta || this.fixoClaNpc?.(this)) || (j.time && j.time.membros.length > 1)) return false;
    const g = (j.ia.alma ||= { alvo: null, t: 0, i: 0 });
    // recruta de clã bot sem a outra raça por perto: vai caçar no campo do nível dele (a ordem vale a qualquer hora)
    const cacar = () => { if ((!j.ia.av || j.ia.av.fase === 'descansar') && this.tempo >= (g.sai || 0)) { g.sai = this.tempo + 30; this.sairCacarAmiga(j, this.corpoLiderDe?.(this) || j); } return false; };
    if (!j.guerra) return cacar(); // na Trégua (Nv 30) ou na zona segura: segue a vida
    let alvo = g.alvo && this.jogadores.get(g.alvo);
    if (alvo && (alvo.morto || !this.emGuerra(j, alvo, true))) { alvo = null; g.alvo = null; }
    if (!alvo && this.tempo >= g.t) {
      g.t = this.tempo + 2;
      let md = 140;
      for (const o of this.jogadores.values()) { if (!this.emGuerra(j, o, true)) continue; const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < md) { md = d; alvo = o; } }
      g.alvo = alvo?.id || null;
    }
    if (alvo) { j.montado = null; if (this.cerebroAmiga(j, j, alvo)) return true; this.irDireto(j, alvo.x, alvo.z, true); return true; }
    // recruta de clã bot (2026-12-01): ninguém perto, não sai andando a rota da ronda da outra raça (a ronda foi desligada no
    // #1127; era isso que levava os Geada para a Clareira, morrendo e matando): segue a caçada dele no campo do nível e
    // pega quem aparecer (guerraAmiga)
    return cacar(); // todo membro de clã (regra única 2026-12-02; antes só o recruta Geada/Dário caçava, os outros andavam a rota da ronda)
  },
  // função "Proteger" (painel do clã, André 2026-11-22): fica perto de quem protege (o líder ou outro recruta) e ataca o
  // que chegar perto dele. No time, quem manda é o time.
  protegerAmiga(j, dt, fn = j.ia.funcao) {
    if (!fn || fn.k !== 'proteger' || !(this.AMIGA.recruta || this.fixoClaNpc?.(this)) || (j.time && j.time.membros.length > 1)) return false;
    const lider = this.corpoLiderDe(this); // jogador ou líder bot (todos os clãs iguais)
    // líder fora do jogo (André 2026-11-23: "a função que prevalece é a função que tiver marcada lá no clã"): quem protege
    // ou segue o líder espera ele onde está (se defende se atacarem); quem protege outro recruta continua protegendo
    if (!lider && fn.p === 'lider') {
      const e0 = this.inimigoPerto(j, j, CLA.protegeRaio, (e) => !e.morto && !e.treino); // o mais perto dele no raio
      if (e0 && j.trava <= 0 && this.cerebroAmiga(j, j, e0)) return true;
      this.pararAmiga(j); return true;
    }
    const P = fn.p === 'lider' ? lider : this.amigosIa.find((x) => x.AMIGA.id === fn.p)?.amiga;
    if (!P || P === j || P.morto) return false;
    if (j.trava > 0) { this.pararAmiga(j); return true; }
    const raio = CLA.protegeRaio, d = Math.hypot(P.x - j.x, P.z - j.z);
    const alvo = this.inimigoPerto(j, P, raio, (e) => !e.morto && !e.treino); // o mais perto de quem ele protege, no raio
    if (alvo) { j.montado = null; if (this.cerebroAmiga(j, lider || P, alvo)) return true; }
    // atrás do líder no mar ou em outra terra (escolta do Dário no time de um jogador, André 2026-12-01: "quando eu chamar
    // ele, chamar os recrutas dele"): vai de barquinho como o time, nunca nadando com o barco na mochila
    if (fn.p === 'lider' && this.barcoEscoltaAmiga(j, P, d, dt)) return true;
    if (d > 40 || cruzaRio(j, P)) { this.irLongeAmiga(j, P.x, P.z, dt); return true; } // rio no meio: pela ponte
    const ang = (P.ry || 0) + Math.PI - 0.7, px = P.x + Math.sin(ang) * 2.2, pz = P.z + Math.cos(ang) * 2.2, dp = Math.hypot(px - j.x, pz - j.z);
    if (dp < 0.7) { this.pararAmiga(j); return true; }
    this.irDireto(j, px, pz, dp > this.AMIGA.time.correr);
    return true;
  },
  // recruta protegendo o líder com água no meio: pega/faz o barquinho, entra nele (barcoAmiga) e rema reto até o líder.
  // true = cuidou do passo (remando)
  barcoEscoltaAmiga(j, P, d, dt) {
    const ia = j.ia, tj = terraId(j.x, j.z), tp = terraId(P.x, P.z);
    ia.outraTerra = !j.veiculo && tj > 0 && tp > 0 && tj !== tp;
    const precisa = ia.outraTerra || tj === 0 || P.veiculo === 'barquinho' || fundoAgua(P.x, P.z) > AGUA.peito - 0.3;
    if (precisa && !j.veiculo && contar(j.prog.mochila, 'barquinho') < 1 && this.tempo >= (ia.barcoFazT || 0)) { ia.barcoFazT = this.tempo + 30; this.barcoPedidoAmiga(j); }
    if (P.veiculo === 'navio' || P.bordo) return false;
    this.barcoAmiga(j, P, dt);
    if (j.veiculo !== 'barquinho') return false;
    ia.viagem = null; j.montado = null;
    if (d < 3) this.pararAmiga(j); else this.irDireto(j, P.x, P.z, true);
    return true;
  },
  // "Proteger carrinho" / "Proteger mercante" (painel do clã, André 2026-11-23: "proteger meu carrinho... quando eu
  // estiver fazendo viagem de mercante, ou quando eu estiver abastecendo mercante, proteger meu mercante"; "se esse bicho
  // se afastando, ele não correr atrás. A função dele é só defender o mercante"). Acha sozinho o carrinho ou o navio do
  // líder (no chão/água ou com ele dirigindo). Inimigo a até CLA.protegeVeiculo.raio m dele: ataca sem esperar apanhar;
  // o inimigo passou da coleira: larga e volta (nunca persegue). Sem nada para bater, fica numa roda em volta do
  // carrinho. No mercante ("ele não sai do mercante enquanto estiver protegendo"): sobe no convés e fica lá (o navio leva
  // ele), batendo só no que alcança de lá. Carrinho ou navio fora do mundo: protege o líder até ele voltar.
  protegerVeiculoAmiga(j, dt) {
    const ia = j.ia, fn = ia.funcao, PV = CLA.protegeVeiculo;
    const ehVeic = fn?.k === 'proteger' && (fn.p === 'carrinho' || fn.p === 'mercante') && (this.AMIGA.recruta || this.fixoClaNpc?.(this));
    const lider = ehVeic ? this.corpoLiderDe(this) : null, p = lider?.prog;
    // no time do próprio líder continua protegendo (André 2026-11-23: "larguei eles no mercante, eles já saíram do meu
    // time"): o time fica e a função vale; time com outra pessoa não
    const veic = ehVeic && !(j.time && j.time.membros.length > 1 && j.time !== lider?.time) && !j.duelo;
    if (!veic) { if (ia.pv) { ia.pv = null; this.descerConvesAmiga(j); } return false; }
    ia.pv ||= { alvo: null, sem: false };
    let V = null;
    if (p && fn.p === 'carrinho' && p.carrinho) V = lider.veiculo === 'carrinho' ? { x: lider.x, z: lider.z, ry: lider.ry || 0 } : p.carrinho.chao;
    if (p && fn.p === 'mercante' && p.navio) V = lider.veiculo === 'navio' ? centroNavio(lider) : p.navio.chao;
    if (!V) { ia.pv.sem = true; ia.pv.alvo = null; this.descerConvesAmiga(j, lider); return this.protegerAmiga(j, dt, { k: 'proteger', p: 'lider' }); }
    ia.pv.sem = false;
    // o alvo: o que já estava, enquanto não passar da coleira; senão o mais perto do carrinho dentro do raio
    const doV = (e) => Math.hypot(e.x - V.x, e.z - V.z);
    let alvo = ia.pv.alvo != null ? this.inimigosDe(j).find((e) => e.id === ia.pv.alvo && !e.morto) : null;
    if (alvo && doV(alvo) > PV.coleira) alvo = null; // fugiu: larga, não corre atrás
    if (!alvo) { let md = Infinity; for (const e of this.inimigosDe(j)) { if (e.morto || e.treino) continue; const de = doV(e); if (de < PV.raio && de < md) { md = de; alvo = e; } } }
    if (ia.pv.alvo !== (alvo?.id ?? null)) ia.cer = null; // trocou (ou largou): pensa de novo
    ia.pv.alvo = alvo?.id ?? null;
    const h = [...String(j.id)].reduce((q, ch) => q + ch.charCodeAt(0), 0);
    if (fn.p === 'mercante') return this.convesProtegerAmiga(j, V, lider, alvo, h, dt);
    if (j.bordo?.pv) this.descerConvesAmiga(j, lider);
    const dj = Math.hypot(V.x - j.x, V.z - j.z);
    if (dj > 40) { ia.cer = null; this.irLongeAmiga(j, V.x, V.z, dt); return true; }
    if (j.trava > 0) { this.pararAmiga(j); return true; }
    // bate no alvo sem se afastar demais do carrinho (a coleira + o alcance da magia)
    if (alvo && dj <= PV.coleira + CEREBRO.magia[2]) { j.montado = null; if (this.cerebroAmiga(j, lider || j, alvo)) return true; }
    else if (alvo) ia.cer = null;
    // a roda: cada recruta num lugar em volta do carrinho (gira junto com ele), olhando para fora
    const ang = (V.ry || 0) + h * 2.39996, px = V.x + Math.sin(ang) * PV.roda, pz = V.z + Math.cos(ang) * PV.roda, dp = Math.hypot(px - j.x, pz - j.z);
    j.montado = null;
    if (dp < 0.7) { this.pararAmiga(j); j.ry = ang; return true; }
    this.irDireto(j, px, pz, dp > this.AMIGA.time.correr * 0.5);
    return true;
  },
  // no convés do mercante (protegendo): sobe (de até solido.pertoTime m, como o bot do time) e fica num lugar do convés;
  // o navio leva ele. De lá, ataca o alvo se alcança; nunca desce para correr atrás.
  convesProtegerAmiga(j, N, lider, alvo, h, dt) {
    const ia = j.ia, S = VEICULOS.navio.solido;
    if (!j.bordo?.pv) {
      if (j.esc) return false;
      if (Math.hypot(N.x - j.x, N.z - j.z) > (S.pertoTime || S.perto)) { ia.cer = null; this.irLongeAmiga(j, N.x, N.z, dt); return true; }
      if (j.veiculo === 'barquinho') { j.veiculo = null; devolverBarquinho(j.prog); j.progSujo = true; }
      if (j.coleta) this.pararColeta(j, null); if (j.pesca) this.pararPesca(j, null);
      const i = h % S.bordo.length;
      j.bordo = { pv: 1, dono: lider?.id ?? null, lx: S.bordo[i][0], lz: S.bordo[i][1], i, troca: Infinity };
    }
    const b = j.bordo, s = Math.sin(N.ry || 0), c = Math.cos(N.ry || 0);
    const noLugar = () => {
      j.x = N.x + b.lx * c + b.lz * s; j.z = N.z - b.lx * s + b.lz * c; j.y = AGUA.nivel + S.conves; j.vy = 0; j.chao = true;
      j.montado = null; j.entrada = { mx: 0, mz: 0, correr: false }; j.bordoT = this.tempo; // a física deixa o navio levar ele (simulacao.js)
    };
    noLugar();
    if (alvo && !(j.trava > 0)) this.cerebroAmiga(j, lider || j, alvo); // bate no que alcança; andar não anda (fica no lugar)
    noLugar();
    j.anim = 'Idle';
    if (!alvo) j.ry = (N.ry || 0) + (b.i % 2 ? 1.2 : -1.2); // olha o mar
    return true;
  },
  // saiu da função (ou o navio voltou para a mochila) com ele no convés: desce do lado do líder; sem líder, a física
  // solta ele ali (nadando, como quem pula do navio)
  descerConvesAmiga(j, lider = this.corpoLiderDe(this)) {
    if (!j.bordo?.pv) return;
    j.bordo = null;
    if (lider && !lider.morto && !lider.veiculo) {
      const a = [...String(j.id)].reduce((q, ch) => q + ch.charCodeAt(0), 0) * 1.7;
      j.x = lider.x + Math.sin(a) * 1.2; j.z = lider.z + Math.cos(a) * 1.2; j.y = this.terreno.altura(j.x, j.z); j.vy = 0; j.chao = true;
    }
  },
  // o duelo acabou: para e volta para o que fazia (sem fala pronta)
  fimDueloAmiga(j) { this.pararAmiga(j); j.ia.cer = null; },
  sairTimeAmiga(id) { // tirar do time pelo botão (sem fala)
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j || !(a.time && a.time === j.time)) return;
    a.ia.noTime = false; this.sairDoTime(a, `${this.AMIGA.nome} saiu do time`); a.ia.fase = 'pensar'; this.pocoesAmiga(a);
  },
  // entra no time do dono (o mesmo time de jogadores: XP dividido, barras e pontos no minimapa). false = não coube
  entrarTimeAmiga(a, dono) {
    let T = dono.time;
    if (!T) { T = { lider: dono.id, membros: [dono.id] }; dono.time = T; (this.times ||= new Set()).add(T); }
    if (this.cabeNoTime(T, this.grupoTime(a))) return false; // TIME.max por clã (André 2026-11-27)
    T.membros.push(a.id); a.time = T;
    entrouTimeAliado(this, this, dono); // líder de outro clã: começa o bloco pago com Favor (shared/reputacao.js)
    for (const k of T.membros) if (k !== a.id) this.evento({ t: 'aviso', para: k, texto: `${this.AMIGA.nome} entrou no time` });
    Object.assign(a.ia, { fase: 'seguir', chegou: null, preso: 0, noTime: true, av: null, viagem: null });
    this.mudouTime(T);
    return true;
  },
  // o monstro que ela vai bater: o mais perto dela entre os que estão perto do dono, quando alguém do time está lutando
  alvoAmiga(j, dono) {
    // ordem do time pela conversa por opções (André 2026-11-19): recua, fica atrás (só entra quando ele ataca), foco no alvo dele
    const O = j.ia.ordem && j.ia.ordem.ate > this.tempo ? j.ia.ordem.tipo : null;
    if (O === 'recua') return null;
    if (O === 'atras' && !this.emCombate(dono)) return null;
    if (O === 'foco' && dono.bateuEm && this.tempo - dono.bateuEm.t < 8) { const e = this.inimigosDe(j).find((x) => x.id === dono.bateuEm.id); if (e) return e; }
    if (O === 'foco' && j.ia.ordem.alvo) { const e = this.inimigosDe(j).find((x) => x.id === j.ia.ordem.alvo && !x.morto); if (e) return e; } // "Ataca meu alvo" (comando do time)
    if (!this.emCombate(dono) && !this.emCombate(j)) return null;
    let melhor = null, md = Infinity;
    for (const e of this.inimigosDe(j)) {
      if (e.treino || Math.hypot(e.x - dono.x, e.z - dono.z) > this.AMIGA.time.ajudar) continue;
      if (this.regraAmiga('naoChefe') && (e.tipo === 'chefe' || TIPOS_INIMIGO[e.tipo]?.chefe) && !(e.alvo === j.id)) continue; // ele ensinou: chefe só se vier nela
      const d = Math.hypot(e.x - j.x, e.z - j.z); if (d < md) { md = d; melhor = e; }
    }
    return melhor;
  },
  // o dono (ou o líder do clã, para o recruta) saiu do jogo e a vaga dele ficou guardada no time (T.aus, André
  // 2026-11-30: "os bichos estão lá me esperando"): fica onde estava quando ele saiu e só luta com o que chegar perto,
  // como no "Espera aqui". false = não há por quem esperar (segue a vida como antes)
  esperaNoTimeAmiga(j, dt) {
    const A = j.time?.aus; if (!A) return false;
    const conta = this.AMIGA.recruta && !this.AMIGA.clanpc ? this.AMIGA.lider : j.donoConta;
    const e = conta != null && A['aus:' + conta]; if (!e) return false;
    const ia = j.ia; ia.noTime = true;
    const P = (ia.esperaPos ||= { x: j.x, z: j.z });
    if (j.trava > 0 || j.bordo) { this.pararAmiga(j); return true; }
    j.montado = null;
    const perto = this.inimigosDe(j).find((o) => !o.morto && !o.treino && Math.hypot(o.x - j.x, o.z - j.z) < 7) || null;
    if (this.cerebroAmiga(j, { id: 'aus:' + conta, x: P.x, z: P.z, ry: 0 }, perto)) return true;
    const dp = Math.hypot(P.x - j.x, P.z - j.z);
    if (dp < 0.8) this.pararAmiga(j); else this.irDireto(j, P.x, P.z, dp > this.AMIGA.time.correr);
    return true;
  },
  passoTimeAmiga(j, dono, dt) {
    const R = this.AMIGA.time, ia = j.ia, d = Math.hypot(dono.x - j.x, dono.z - j.z);
    // ele está seguindo ela (botão Seguir): ela vai na frente até o campo (levarAmiga)
    if (ia.seguido && (ia.seguido.id !== dono.id || this.tempo > ia.seguido.ate)) { ia.seguido = null; ia.viagemSeguida = null; }
    const S = ia.seguido?.c ? ia.seguido : null, leva = S && !S.chegou && d <= this.AMIGA.viagem.estrada;
    // navio (André 2026-11-21: "se eu quiser ir com os bots podem ficar em cima passeando"): o dono no leme ou no convés
    // e ela perto: sobe e passeia no convés até ele descer (shared/transporte.js bordoBot)
    if (this.bordoBot(j, dono, dt)) return;
    // líder de clã bot no time (voltou da morte sem barquinho, André 2026-12-01): pega um com o clã antes de precisar
    if (!j.veiculo && this.tempo >= (ia.barcoLiderT || 0) && this.liderClaBotAmiga() && contar(j.prog.mochila, 'barquinho') < 1) { ia.barcoLiderT = this.tempo + 30; this.barcoPedidoAmiga(j); }
    this.barcoAmiga(j, dono, dt); // água: entra no barquinho dela (se tiver) e desce na margem
    // ficou muito para trás (o dono voltou para a vila, disparou no lobo...): monta no lobo e vem pela estrada até ele
    // (André 2026-11-10: nada de aparecer do lado; antes, de R.longe m para lá, ela surgia atrás dele)
    this.cavernaAmiga(j, dono, dt);
    // "Espera aqui" (comando do time, André 2026-11-19): fica onde estava e só luta com o que chegar perto dela
    const E = ia.ordem && ia.ordem.ate > this.tempo && ia.ordem.tipo === 'espera' ? ia.ordem : null;
    if (E) {
      if (j.trava > 0) return this.pararAmiga(j);
      j.montado = null;
      const perto = this.inimigosDe(j).find((e) => !e.morto && !e.treino && Math.hypot(e.x - j.x, e.z - j.z) < 7) || null;
      if (this.cerebroAmiga(j, dono, perto)) return;
      const dp = Math.hypot(E.x - j.x, E.z - j.z);
      return dp < 0.8 ? this.pararAmiga(j) : this.irDireto(j, E.x, E.z, dp > R.correr);
    }
    if (!leva && this.travessiaAmiga(j, dono, d)) return; // navio, barquinho, cais e outra terra (André 2026-11-21)
    if (leva) ia.viagem = null; // levando: a viagem até o campo é outra (ia.viagemSeguida)
    else if (this.longeAmiga(j, dono, d, dt)) return;
    if (j.trava > 0) return this.pararAmiga(j);
    let alvo = this.alvoAmiga(j, dono);
    if (alvo && moralDoDiaLigada()) contarGrind(this, j, dt); // time só de bots também gasta a moral (com jogador real, não: regra-bot.js)
    if (!alvo && S?.chegou && d <= this.AMIGA.lidera.espera) alvo = this.alvoSozinhoAmiga(j, S.c); // no campo: ela puxa os monstros
    // montaria: monta quando o dono monta (e desce para lutar); levando, quem decide é a viagem dela
    const monta = !!dono.montado && !alvo && !ia.atividade && !j.prog.pack; // coletando ou com pack nas costas: a pé
    if (!leva && !j.veiculo && monta !== !!j.montado) j.montado = monta ? (MONTARIAS[dono.montado] ? dono.montado : 'lobo') : null;
    // combate pelo cérebro por regras (André 2026-11-11, shared/cerebro.js + CEREBRO em dados.js): poção, Cura (nela e
    // em quem do time está mal), fugir sem poção, recuar do golpe carregado, proteger aliado, atacar de espada ou cajado
    if (this.cerebroAmiga(j, dono, alvo)) return;
    if (!alvo && ia.missaoJunto && this.passoMissaoJuntoAmiga(j, dono, d, dt)) return; // ajudando na missão dela (André 2026-11-21)
    if (leva && !alvo && this.levarAmiga(j, dono, S, d, dt)) return;
    if (alvo && (j.coleta || j.pesca)) { this.pararColeta(j, null); if (j.pesca) this.pararPesca(j, null); } // monstro: larga a coleta
    if (!alvo && ia.atividade && this.passoAtividadeAmiga(j, dono)) return; // coletando junto (pesca, minério, lenha)
    // seguindo: fica um pouco atrás e do lado dele
    const seguir = this.regraAmiga('seguir') ?? R.seguir; // "anda mais perto de mim" (memória)
    let ang = dono.ry + Math.PI + 0.7, px = dono.x + Math.sin(ang) * seguir, pz = dono.z + Math.cos(ang) * seguir;
    // formação em V (André 2026-11-29): dono montado no lobo, fora de combate e com o time: ele na ponta, os recrutas
    // alternam esquerda/direita e cada par fica mais atrás. Em combate segue como sempre (bagunçados).
    // De carrinho (André 2026-12-02: "eles ficam andando como se fossem travando"): fila atrás da caçamba, em pares, longe
    // da lateral (o carrinho é sólido e nas curvas empurrava quem ia do lado).
    const carro = dono.veiculo === 'carrinho' && !j.veiculo && !alvo;
    if ((dono.montado || carro) && !alvo && !this.emCombate(dono) && !(ia.ordem && ia.ordem.ate > this.tempo)) {
      const fila = (j.time?.membros || []).filter((k) => k !== dono.id).map((k) => this.jogadores.get(k)).filter((o) => o?.ia?.noTime && !o.morto && !(o.ia.ordem && o.ia.ordem.ate > this.tempo)).map((o) => o.id).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      const i = Math.max(fila.indexOf(j.id), carro ? 0 : -1); // de carrinho, sempre atrás da caçamba (nunca do lado)
      if (i >= 0) {
        const fila_ = Math.floor(i / 2) + 1, lado = i % 2 ? 1 : -1, fx = Math.sin(dono.ry), fz = Math.cos(dono.ry);
        const atras = carro ? SEGUE_VEICULO.atras + (fila_ - 1) * SEGUE_VEICULO.fila : fila_ * 3, ladoM = carro ? SEGUE_VEICULO.lado : fila_ * 2.2;
        px = dono.x - fx * atras + Math.cos(dono.ry) * lado * ladoM; pz = dono.z - fz * atras - Math.sin(dono.ry) * lado * ladoM;
      }
    }
    // dono de carrinho: anda no passo do carrinho (velocidade casada), sem o para-anda-corre de antes
    if (carro) return this.acompanharAmiga(j, dono, px, pz, dt);
    const dp = Math.hypot(px - j.x, pz - j.z);
    if (dp < 0.6 || (d < seguir + 0.8 && !dono.montado)) return this.pararAmiga(j);
    const pc = this.tabladoAmiga(j, px, pz); // no cais: pelo tablado (André 2026-12-17)
    this.irDireto(j, pc ? pc.x : px, pc ? pc.z : pz, dp > R.correr || !!dono.montado);
  },
  // André 2026-12-17 ("o primeiro eles caíram na água"): seguindo o dono, em cima do cais (o dente do T) ia reto até ele e
  // caía na água. Anda pelo tablado (rumoCais) quando o alvo é nesse cais ou na terra da raiz dele; dono no mar ou em
  // outra terra: vai reto, como antes (nada até ele). O próximo ponto, ou null
  tabladoAmiga(j, x, z) {
    const cj = this.caisEm?.(j.x, j.z, 0.2); if (!cj) return null;
    const porto = (k) => k.de || k.id, ca = this.caisEm(x, z, 0.4);
    if (ca) return porto(ca) === porto(cj) ? this.rumoCais(j, x, z) : null;
    const c = (this.mapa.cais || []).find((k) => k.id === porto(cj)); if (!c || fundoAgua(x, z) > 0.3) return null;
    const rx = c.x - Math.sin(c.ry) * (c.d / 2 + 3), rz = c.z - Math.cos(c.ry) * (c.d / 2 + 3); // a terra da raiz
    return terraId(rx, rz) === terraId(x, z) ? this.rumoCais(j, x, z) : null;
  },
  // ---------- cérebro por regras (André 2026-11-11: "eles agem muito robozão"; estilo bots do WoW) ----------
  // ---------- aprender com a morte (entrega 4, André 2026-11-11; sem IA) ----------
  // Caiu: olha o que viu na última decisão (ia.cer.s) e quem deu o último golpe (j.golpeDe) e mexe nos próprios limites
  // (CEREBRO.morte). Devolve a frase do que aprendeu (ela fala se estiver no time).
  aprenderMorteAmiga(j) {
    const M = CEREBRO.morte, L = (j.licoes ||= {}), s = j.ia.ultS || {}, k = j.golpeDe, n = j.prog.nivel | 0;
    const soma = (q) => { const v = Math.min(M.max[q], (L[q] || 0) + M.passo[q]); const mudou = v > (L[q] || 0); L[q] = Math.round(v * 100) / 100; return mudou; };
    const chefe = !!k && !!(k.tipo === 'chefe' || TIPOS_INIMIGO[k.tipo]?.chefe || k.hc || k.bm);
    const aprendeu = [];
    if (contar(j.prog.mochila, 'pocao') > 0) { if (soma('pocao')) aprendeu.push('pocao'); } // morreu com poção sobrando
    else if (soma('pocoes')) aprendeu.push('pocoes'); // acabou a poção: leva mais
    if (k && !chefe && (k.nivel || 1) - n >= M.acima && soma('acima')) aprendeu.push('acima');
    if ((s.pertoDeMim || 0) >= M.cercado && soma('fugir')) aprendeu.push('fugir');
    if ((chefe || s.preparoChefe || s.naAreaDePerigo) && soma('recuar')) aprendeu.push('recuar');
    L.mortes = (L.mortes | 0) + 1;
    L.ultima = { de: k ? String(TIPOS_INIMIGO[k.tipo]?.nome || k.tipo || '') : '', nivel: k?.nivel || 0, t: Date.now() };
    j.golpeDe = null; j.ia.regrasOrd = null;
    // a lição que mais pesou primeiro (o golpe de chefe e o monstro forte explicam mais que a poção)
    const ordem = ['acima', 'recuar', 'fugir', 'pocoes', 'pocao'], f = ordem.find((q) => aprendeu.includes(q));
    return M.falas[f || 'nada'];
  },
  // subiu de nível: a lição perde um pedaço (CEREBRO.morte.esquece por nível); o 'acima' volta um nível por vez
  esquecerMorteAmiga(j, niveis = 1) {
    const M = CEREBRO.morte, L = j.licoes; if (!L) return;
    for (let i = 0; i < niveis; i++) for (const q of Object.keys(M.max)) {
      if (!L[q]) continue;
      L[q] = q === 'acima' || q === 'pocoes' ? Math.max(0, L[q] - 1) : Math.floor(L[q] * (1 - M.esquece) * 100) / 100;
      if (L[q] < 0.01) delete L[q];
    }
  },
  // O que ela enxerga agora (os sentidos que as regras de CEREBRO.regras leem). alvo = o monstro do alvoAmiga.
  sentidosAmiga(j, dono, alvo) {
    const C = CEREBRO, R = this.AMIGA.time, J = this.AMIGA.justa, ia = j.ia, t = this.tempo;
    const jeito = C.jeitos[this.AMIGA.id] || this.AMIGA.luta || C.jeitos.padrao // recruta: a ficha dele (FICHA_RECRUTA);
    const Li = j.licoes || {}; // o que aprendeu caindo: bebe, foge e recua mais cedo
    const s = limites(jeito, { pocao: Math.min(0.95, (this.regraAmiga('pocao') ?? R.pocao) + (Li.pocao || 0)), curaDono: this.regraAmiga('curaDono') ?? J.curaDono, curaVida: J.curaVida, fugir: Math.min(0.9, R.fugir + (Li.fugir || 0)) });
    s.limRecuar = Math.min(0.95, s.limRecuar + (Li.recuar || 0));
    s.vida = j.vida / j.vidaMax; s.mana = j.mana / (j.manaMax || 1);
    s.temPocao = j.prog.mochila.some((o) => o?.k === 'pocao');
    s.pocaoPronta = (ia.pocaoT || 0) <= t && (j.pocaoAte?.pocao || 0) <= t;
    s.curaPronta = this.habOkAmiga(j, 'cura_floresta') && !(j.trava > 0); // Cura da Floresta (a do jogador, libera no Nv 6)
    const aj2 = R.ajudar * R.ajudar, pp2 = C.preparoPerto * C.preparoPerto, ag2 = C.agrupados * C.agrupados;
    // só os monstros que podem contar abaixo (a menos de 3 m, de ajudar ou de preparoPerto dela; de agrupados do alvo; ou com
    // área de perigo), na ordem de inimigosDe (2026-12-07, desempenho do servidor: antes a lista dos ~530 a cada pensamento)
    const inimigos = this.inimigosDePerto(j, j, Math.max(9, aj2 || 0, pp2 || 0), alvo || null, ag2);
    // aliados do time (o dono e os outros amigos): o mais machucado e quem está apanhando
    const aliados = (j.time?.membros || [dono.id]).filter((k) => k !== j.id).map((k) => this.jogadores.get(k)).filter((o) => o && !o.morto);
    // Uma volta só pelos monstros, com a distância ao quadrado (sem Math.hypot). Antes era uma volta por aliado e mais três,
    // e todo campo novo do mapa encarecia a decisão de todos os bots (405 monstros em 25/11, 537 em 29/11; o cerebro.mjs
    // passou de 0,2 ms no GitHub). Pega os mesmos monstros de antes: o 1º da lista que serve, e as mesmas contas.
    const batendo = aliados.map(() => null); // o 1º monstro batendo em cada aliado, perto dela
    let prep, area = null, pertoDeMim = 0, agrupados = 0; // prep fica undefined sem monstro, como o find de antes
    for (const e of inimigos) {
      const dx = e.x - j.x, dz = e.z - j.z, d2 = dx * dx + dz * dz;
      if (!e.treino) {
        if (d2 < 9) pertoDeMim++;
        if (alvo) { const ax = e.x - alvo.x, az = e.z - alvo.z; if (ax * ax + az * az < ag2) agrupados++; }
        if (d2 < aj2) for (let k = 0; k < aliados.length; k++) if (!batendo[k] && e.vez === aliados[k].id) batendo[k] = e;
      }
      // monstro com o braço levantado (preparo do golpe) vindo nela
      if (!prep && e.preparoAte > t && e.vez === j.id && d2 < pp2) prep = e;
      // área marcada no chão (skill de boss de mundo com aviso, ou poça que fica): sai dela como um jogador atento
      if (!area && e.perigo?.ate > t) { const F = e.perigo.formas.find((F) => this.dentroDaForma(F, j)); if (F) area = { F, bx: e.x, bz: e.z }; }
    }
    let mal = null, bate = null, bateEm = null;
    for (let k = 0; k < aliados.length; k++) {
      const o = aliados[k], e = batendo[k];
      if (!mal || o.vida / o.vidaMax < mal.vida / mal.vidaMax) mal = o;
      if (e && (!bateEm || o.vida / o.vidaMax < bateEm.vida / bateEm.vidaMax)) { bate = e; bateEm = o; }
    }
    s.aliadoVida = mal ? mal.vida / mal.vidaMax : 1; s.aliadoPerto = !!mal && Math.hypot(mal.x - j.x, mal.z - j.z) < R.ajudar;
    s.aliadoApanhando = !!bate; s.apanhandoVida = bateEm ? bateEm.vida / bateEm.vidaMax : 1;
    s.preparando = !!prep; s.preparoChefe = !!prep && !!(prep.tipo === 'chefe' || TIPOS_INIMIGO[prep.tipo]?.chefe || prep.hc || prep.bm);
    if (!area) for (const f of this.camposBoss || []) if (Math.hypot(f.x - j.x, f.z - j.z) <= f.r + 0.3) { area = { F: { f: 'c', x: f.x, z: f.z, r: f.r } }; break; }
    s.naAreaDePerigo = !!area;
    s.alvoChefe = !!alvo && !!(alvo.tipo === 'chefe' || TIPOS_INIMIGO[alvo.tipo]?.chefe || alvo.hc || alvo.bm);
    s.alvoAcima = alvo ? (alvo.nivel || alvo.prog?.nivel || 1) - (j.prog.nivel | 0) : 0; // alvo jogador (guerra): o nível dele
    s.arma = j.modo === 'Magia' ? 'Magia' : 'Espada';
    s.temAlvo = !!alvo; s.distAlvo = alvo ? Math.hypot(alvo.x - j.x, alvo.z - j.z) : 99;
    s.pertoDeMim = pertoDeMim; s.agrupados = agrupados;
    return { s, jeito, mal, bate, prep, area };
  },
  // Decide (CEREBRO.pensar vezes por segundo) e executa. true = já cuidou do passo; false = segue o resto (coleta, seguir).
  cerebroAmiga(j, dono, alvo) {
    const C = CEREBRO, ia = j.ia, t = this.tempo;
    if (ia.cerT == null) ia.cerT = t + Math.random() / C.pensar; // cada NPC pensa num tick diferente
    let c = ia.cer;
    if (t >= ia.cerT && !(c && c.ate > t)) {
      ia.cerT = t + 1 / C.pensar;
      const v = this.sentidosAmiga(j, dono, alvo); ia.ultS = v.s; const r = decidir(v.s, ia.regrasOrd ||= ordenarRegras([...C.regras, ...(j.dicas || [])]));
      c = ia.cer = r ? { faca: r.faca, id: r.id, ate: 0, s: v.s, jeito: v.jeito, aliado: v.mal?.id, alvo: (r.faca === 'proteger' ? v.bate : alvo)?.id, de: v.prep?.id, area: v.area } : null;
      if (c?.faca === 'recuar') { c.ate = t + (r.pri === undefined || !r.id.startsWith('dica') ? C.recuar : r.por); if (!c.de && alvo) c.de = alvo.id; } // dica: recua do alvo pelo tempo dela
      if (c?.faca === 'usarCajado' || c?.faca === 'usarEspada') { ia.armaForcada = { modo: c.faca === 'usarCajado' ? 'Magia' : 'Espada', ate: t + Math.max(r.por || 0, C.trocaMin) }; c.faca = 'atacar'; }
      if (c?.faca === 'pocao') { // uma vez: bebe e pensa de novo no próximo tick
        const i = j.prog.mochila.findIndex((o) => o?.k === 'pocao');
        if (i >= 0) { ia.pocaoT = t + 2; this.item(j.id, { acao: 'usar', i }); }
        ia.cer = null; ia.cerT = t; return false;
      }
      if (c?.faca === 'curarSi') { ia.cer = null; this.pararAmiga(j); this.usarHabQ(j.id, 'cura_floresta'); return true; }
    }
    if (!c) return false;
    const achar = (id) => this.inimigos.find((e) => e.id === id && !e.morto);
    if (c.faca === 'curarAliado') {
      const o = this.jogadores.get(c.aliado);
      if (!o || o.morto || !this.habOkAmiga(j, 'cura_floresta')) { ia.cer = null; return false; }
      const d = Math.hypot(o.x - j.x, o.z - j.z);
      if (d > (HABS.cura_floresta.grupo || 8) - 1) return this.irDireto(j, o.x, o.z, true), true;
      this.pararAmiga(j); ia.cer = null; this.usarHabQ(j.id, 'cura_floresta'); return true;
    }
    if (c.faca === 'fugir' || c.faca === 'naoAtacar') return false; // o seguir leva para perto do dono
    if (c.faca === 'recuar') {
      const e = achar(c.de); if (!e || c.ate <= t) { ia.cer = null; return !!e; }
      const dx = j.x - e.x, dz = j.z - e.z, d = Math.hypot(dx, dz) || 1;
      j.entrada = { mx: dx / d, mz: dz / d, correr: true }; return true;
    }
    if (c.faca === 'sairDaArea') { // corre para fora: círculo = para longe do meio; linha = para o lado; cone = para longe do boss
      const { F, bx, bz } = c.area;
      if (!this.dentroDaForma(F, j)) { c.fora = (c.fora || 0) + 1; if (c.fora > 6) { ia.cer = null; return false; } } // um passinho a mais e pensa de novo
      let mx, mz;
      if (F.f === 'l') { const fx = Math.sin(F.ry), fz = Math.cos(F.ry), lado = (j.x - F.x) * fz - (j.z - F.z) * fx >= 0 ? 1 : -1; mx = fz * lado; mz = -fx * lado; }
      else { const cx = F.f === 'v' ? bx ?? F.x : F.x, cz = F.f === 'v' ? bz ?? F.z : F.z, dx = j.x - cx, dz = j.z - cz, d = Math.hypot(dx, dz); if (d < 0.1) { mx = Math.sin(j.ry + Math.PI / 2); mz = Math.cos(j.ry + Math.PI / 2); } else { mx = dx / d; mz = dz / d; } }
      c.ate = t + 0.5; j.entrada = { mx, mz, correr: true }; return true;
    }
    const e = c.faca === 'proteger' ? achar(c.alvo) || alvo : alvo;
    if (!e) { ia.cer = null; return false; }
    return this.atacarAmiga(j, e, c);
  },
  // ---------- dica vira regra (entrega 2, André 2026-11-11) ----------
  // O que a mensagem é: 'dica' (vira regra pela IA, uma chamada), 'esquecer' / 'listar' (pelas regras) ou null (conversa).
  tipoDicaAmiga(texto) {
    const t = ' ' + normAmiga(texto) + ' ';
    if (/ (esquece|esqueca|apaga|desaprende)\w* (a |as |essa |essas |aquela |todas as |tudo |a ultima |as suas )?(dica|dicas|regra|regras|tudo|ultima)/.test(t)) return 'esquecer';
    if (/ (o que|quais|que) (voce |vc )?(aprendeu|sabe fazer|dicas)| suas dicas | lista de dicas /.test(t)) return 'listar';
    const quando = / (quando|se|sempre|nunca|toda vez|cuidado|evita|evite|prefere|prefira|antes de|depois de|com pouca|com menos|contra) /.test(t);
    const faz = / (recu|fug|foge|cur|poc|bebe|beba|troc|cajad|espad|magia|proteg|ajud|ataca|ataque|bate|sai |sair|afast|chega|longe|perto|distanc)/.test(t);
    return quando && faz ? 'dica' : null;
  },
  // a IA devolveu a regra (ou null, se não deu): confere, guarda no NPC (vale para todos) e responde
  aprenderDicaAmiga(id, regra, texto) {
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j) return false;
    const r = regra && validarRegra({ ...regra, id: 'dica' + Date.now().toString(36), autor: j.conta || j.nome, t: Date.now() }, CEREBRO);
    if (!r) return false; // o servidor responde como conversa normal (CEREBRO.falas.naoEntendi fica para quem chamar sem IA)
    const { lista, trocou } = juntarDica(a.dicas || [], r, CEREBRO.dicas.max);
    a.dicas = lista; a.ia.regrasOrd = null; // o cérebro pega a lista nova na próxima decisão
    this.guardarAmiga();
    this.dizerAmiga((trocou ? CEREBRO.falas.trocou : CEREBRO.falas.aprendeu).replace('{regra}', r.texto), false, id);
    return true;
  },
  comandoDicaAmiga(id, tipo, texto) {
    const a = this.amiga; if (!a) return;
    const l = a.dicas || [];
    if (tipo === 'listar') return this.dizerAmiga(l.length ? CEREBRO.falas.lista.replace('{lista}', l.map((d, i) => `${i + 1}) ${d.texto}`).join('; ')) : CEREBRO.falas.nenhuma, false, id);
    if (!l.length) return this.dizerAmiga(CEREBRO.falas.nenhuma, false, id);
    const t = normAmiga(texto), num = t.match(/\b(\d{1,2})\b/);
    if (/todas|tudo/.test(t)) a.dicas = [];
    else if (num && +num[1] >= 1 && +num[1] <= l.length) a.dicas = l.filter((_, i) => i !== +num[1] - 1);
    else a.dicas = l.slice(0, -1); // "esquece a última dica" (ou sem dizer qual)
    a.ia.regrasOrd = null; this.guardarAmiga();
    this.dizerAmiga(CEREBRO.falas.esqueci, false, id);
  },
  // a skill nova (HABS) dá para usar agora? nível, barra, recarga e mana, igual ao botão do jogador
  habOkAmiga(j, hid) {
    const B = HABS[hid]; if (!B || B.libera > (j.prog.nivel | 0) || j.canal) return false;
    if (!B.basico && !['espada', 'cajado'].some((b) => j.prog.barras?.[b]?.includes(hid))) return false;
    if ((j.cds[hid] || 0) > this.tempo) return false;
    const h = this.habPronta(j, hid); return !(h.mana && j.mana < h.mana);
  },
  // a skill da barra da arma na mão que combina com a situação (área quando tem vários perto; avanço quando está longe)
  escolherSkillAmiga(j, alvo, da, c) {
    const barra = j.modo === 'Magia' ? 'cajado' : 'espada', perto = c?.s?.pertoDeMim || 0, juntos = c?.s?.agrupados || 0;
    const peso = { corte_duplo: 2, giro: perto >= 2 ? 4 : 0.5, golpe_esmagador: 2, pisao_sismico: perto >= 2 ? 4 : 0.5, investida: da > 3 && da < 9 ? 4 : 0.3,
      bola_fogo: 3, anel_chamas: da < 4.5 || perto >= 2 ? 4 : 0, meteoro: juntos >= 2 ? 4 : 1.5, nova_gelo: da < 5.5 ? (perto >= 2 ? 4 : 1) : 0, raio_cadeia: juntos >= 2 ? 4 : 1 };
    const l = (j.prog.barras?.[barra] || []).filter((k) => k && peso[k] > 0 && this.habOkAmiga(j, k));
    let soma = l.reduce((a, k) => a + peso[k], 0), r = Math.random() * soma;
    for (const k of l) { r -= peso[k]; if (r <= 0) return k; }
    return null;
  },
  // ataque com a arma da situação (sem classe: o estilo é a arma). Usa as skills novas do jogador (HABS: Ataque de espada,
  // Faísca, Bola de Fogo, Meteoro...), com o mesmo efeito e o mesmo som. Espada: colada no monstro. Cajado: fica a
  // CEREBRO.magia m, se afasta quando ele chega perto, Faísca e as skills da barra do cajado quando tem mana.
  atacarAmiga(j, alvo, c) {
    const C = CEREBRO, R = this.AMIGA.time, ia = j.ia, t = this.tempo;
    if (j.canal) return this.pararAmiga(j), true; // concentrando a magia: fica parado até sair
    const da = Math.hypot(alvo.x - j.x, alvo.z - j.z);
    const forcada = ia.armaForcada?.ate > t ? ia.armaForcada.modo : null; // dica: "usa o cajado no chefe"
    if (forcada) { if (j.modo !== forcada) { this.trocarModo(j.id, forcada); ia.armaT = t + C.trocaMin; } }
    else if (t >= (ia.armaT || 0)) {
      const s = { ...c.s, distAlvo: da, vida: j.vida / j.vidaMax, mana: j.mana / (j.manaMax || 1) };
      const quer = escolherArma(s, c.jeito, j.modo, C);
      if (quer !== j.modo) { this.trocarModo(j.id, quer); ia.armaT = t + C.trocaMin; }
    }
    const skill = () => { // de vez em quando uma skill da barra da arma; false = nenhuma pronta agora
      if (t < (ia.skillT || 0)) return false;
      ia.skillT = t + R.skill * (0.7 + Math.random() * 0.6);
      const k = this.escolherSkillAmiga(j, alvo, Math.hypot(alvo.x - j.x, alvo.z - j.z), c);
      if (!k) return false;
      this.usarHabQ(j.id, k); return true;
    };
    if (j.modo === 'Magia') {
      const [min, , max] = C.magia;
      j.ry = Math.atan2(alvo.x - j.x, alvo.z - j.z);
      if (da < min && !(j.trava > 0)) { const d = da || 1; j.entrada = { mx: (j.x - alvo.x) / d, mz: (j.z - alvo.z) / d, correr: true }; return true; }
      if (da > max) return this.irDireto(j, alvo.x, alvo.z, true), true;
      // pedra, muro, árvore ou casa no meio (André 2026-11-21: magia não passa; a regra é a mesma do jogador): contorna
      // pelo lado até enxergar; o que não é círculo (relevo, casa) ela vai chegando perto
      if (!this.visaoLivre(j, alvo)) { const k = this.bloqueioVisao(j, alvo); return (k ? this.contornarAmiga(j, alvo, k) : this.irDireto(j, alvo.x, alvo.z, true)), true; }
      j.ia.pvpLado = 0;
      this.pararAmiga(j);
      if (!skill() && t >= (ia.basicoT || 0)) { ia.basicoT = t + C.basicoCd; this.usarHabQ(j.id, 'cajado_basico'); }
      return true;
    }
    if (da > 1.9) return this.irDireto(j, alvo.x, alvo.z, da > 4), true;
    this.pararAmiga(j);
    j.ry = Math.atan2(alvo.x - j.x, alvo.z - j.z);
    if (!skill() && t >= (ia.basicoT || 0)) { ia.basicoT = t + C.basicoCd; this.usarHabQ(j.id, 'espada_basico'); }
    return true;
  },
  // ---------- viagem até o dono (André 2026-11-10: "ela entra na montaria e vem até mim, não se teleporta; eu vejo ela
  // no mapa vindo na minha direção, como um jogador normal"; "vai pelas estradas para não travar") ----------
  // true = está viajando (já cuidou do passo). Longe do dono: monta no lobo e segue a rota pela estrada (shared/rota.js);
  // água no caminho desce do lobo e atravessa (sobe de novo no seco); preso desvia de lado. Perto (V.chega m): larga a
  // estrada e o resto (seguir, chegar, lutar) é o de sempre. Em outra terra (só de barco): avisa uma vez e espera.
  // o caminho a nado até (alvo) em outra terra: pela estrada até a última terra antes do mar na reta até ele, e de lá
  // reto (o trecho na água é nadando). Já na água: reto. null: não achou o mar no meio (fica o aviso de outra terra)
  nadoRumoAmiga(j, alvo) {
    const naAgua = (x, z) => terraId(x, z) === 0 || fundoAgua(x, z) > AGUA.peito;
    const fim = { x: alvo.x, z: alvo.z };
    if (naAgua(j.x, j.z)) return [fim];
    const d = Math.hypot(alvo.x - j.x, alvo.z - j.z), n = Math.max(1, Math.ceil(d / 3));
    let praia = null;
    for (let s = 1; s <= n; s++) {
      const x = j.x + (alvo.x - j.x) * s / n, z = j.z + (alvo.z - j.z) * s / n;
      if (naAgua(x, z)) { const k = Math.max(0, s - 2); praia = { x: j.x + (alvo.x - j.x) * k / n, z: j.z + (alvo.z - j.z) * k / n }; break; }
    }
    // a linha reta até o alvo é toda terra, mas a estrada cruzava o mar (André 2026-12-03: o Bento Lobo desceu do barquinho
    // na margem e ficou parado ali para sempre, "bloqueio: mar", sem querer andar, então nem a destrava de 15 s agia): vai reto
    // só quando é a MESMA terra (ilha ou outro continente nunca é a pé: lá vai barquinho ou nado, como antes)
    if (!praia) { const t = terraId(j.x, j.z); return t > 0 && t === terraId(alvo.x, alvo.z) ? [fim] : null; }
    const r = planejarRota(this.mapa, j, praia);
    return r.bloqueio ? [praia, fim] : [...r.pontos, fim];
  },
  // ---------- totens (André 2026-11-24, TOTEM_BOT em shared/dados.js): a viagem pelo totem, ou null se a estrada é melhor.
  // r = a rota direta (planejarRota). { de, para, rota (até o lado da pedra de `de`), metros (com a canalização) }
  planoTotemAmiga(j, dono, r) {
    const ia = j.ia, B = TOTEM_BOT, p = j.prog;
    if (!dono || ia?.caravana || this.tempo < (ia.semTotemAte || 0) || j.veiculo || j.bordo || p.pack || this.motivoCarga(j)) return null;
    // + os Totens das cidades da raça dele (André 2026-12-19: "Eu quero que eles usem os totens da cidade"): como para o
    // jogador, não precisa descobrir; o do próprio clã é de graça, o dos outros paga pela distância ao cofre do dono
    const vistos = [...TOTENS.lista.filter((t) => (p.totens || []).includes(t.id)), ...(this.totensCidadeDe?.(this.racaDe?.(j)) || [])];
    if (vistos.length < 2) return null;
    const tj = terraId(j.x, j.z), td = terraId(dono.x, dono.z);
    if (tj === 0 || td === 0) return null; // no mar: o barco/nado resolve
    const dd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    let de = null, para = null;
    for (const t of vistos) if (terraId(t.x, t.z) === tj && (!de || dd(t, j) < dd(de, j))) de = t;
    if (!de) return null;
    // a Geada nunca vai de totem para a Clareira, a vila dos novatos e base da Chama (2026-12-01: o Gael e o Kael iam juncos ->
    // clareira e caíam no meio da Chama; renascer lá continua valendo, é regra do André). A Chama segue usando o do Juncal
    // (vila Nv 42-48, bot-totem.mjs)
    const proibido = this.racaDe?.(j) === 'geada' ? BOT_MORTES.base.chama : null;
    for (const t of vistos) {
      if (t === de || t.id === proibido || terraId(t.x, t.z) !== td || (p.ouro || 0) * (B.bolso ?? 1) < (t.cidade ? this.taxaTotemCidade(j, de, t) : taxaTotem(de, t)) || zonaFechadaEm(p, t.x, t.z) || regiaoDesistidaBot(this, j, t.x, t.z)) continue; // regiaoDesistidaBot: não teleporta para dentro da região de que desistiu (regra-bot.js)
      if (!para || dd(t, dono) < dd(para, dono)) para = t;
    }
    if (!para) return null;
    const direto = r.bloqueio ? Infinity : r.metros, parado = (TOTENS.canal + B.folga) * MONTARIAS.lobo.correr, ganho = B.ganho;
    // conta rápida em linha reta (sempre menor que pela estrada): se nem assim compensa, nem planeja
    if (dd(j, de) + dd(para, dono) + parado + ganho >= direto) return null;
    const rA = planejarRota(this.mapa, j, de), rB = planejarRota(this.mapa, para, dono);
    if (rA.bloqueio || rB.bloqueio) return null;
    const metros = rA.metros + rB.metros + parado;
    if (metros + ganho >= direto) return null;
    // o fim da rota fica do lado da pedra (ela bloqueia a passagem), virado para quem chega
    const rota = rA.pontos.slice(0, -1), q = rota.length ? rota[rota.length - 1] : j, dq = dd(q, de) || 1, l = TOTENS.raio + 1.2;
    rota.push({ x: de.x + (q.x - de.x) / dq * l, z: de.z + (q.z - de.z) / dq * l });
    return { de, para, rota, metros };
  },
  // em outra terra com barquinho (travessiaAmiga): o totem serve? (olha de `olhaOutra` em `olhaOutra` s)
  totemOutraTerraAmiga(j, dono) {
    const ia = j.ia, c = ia.totemOutra;
    if (ia.viagem?.totem) return true;
    if (c && this.tempo < c.t && Math.hypot(c.x - dono.x, c.z - dono.z) < 20) return c.ok;
    const ok = !!this.planoTotemAmiga(j, dono, { bloqueio: 'terra' });
    ia.totemOutra = { t: this.tempo + TOTEM_BOT.olhaOutra, x: dono.x, z: dono.z, ok };
    return ok;
  },
  // perto da pedra do totem de partida: desce do lobo, para e pede a viagem (o mesmo irTotem do jogador: canaliza
  // parado, paga a taxa). true = cuidou do passo
  // ---------- a volta depois de 5 quedas seguidas (BOT_MORTES, André 2026-12-01; casinha primeiro, André 2026-12-09) ----------
  // Renasceu no totem mais perto de onde caiu; se esse já é o totem de casa da raça, já está em casa. Com a casinha pronta, vai
  // de graça até o Baú do Clã, como um jogador (8 s parado, recarga de 10 min). Sem ela (em recarga, sem clã ou sem baú no
  // mapa): anda até a pedra, paga a taxa e canaliza até o totem de casa da raça (regra-bot.js totemDaVoltaBot: Geada no Juncal,
  // Chama na Clareira, 50 de ouro cada). Sem ouro (ou o totem não deixa): vai andando para casa. Chegou: volta à vida normal
  // (a região continua desistida, DESISTE_REGIAO). true = cuidou do passo
  voltaBaseAmiga(j, dt) {
    const ia = j.ia, V = ia.voltaBase, t = this.tempo;
    const fim = () => { ia.voltaBase = null; ia.viagem = null; return false; };
    if (timeJuntoDeJogador(this, j) || t - V.t > BOT_MORTES.dura) return fim();
    if (j.vila) { j.montado = null; this.pararAmiga(j); return true; } // canalizando (a casinha ou o totem)
    if (V.casa) { // a casinha acabou: chegou no Baú do Clã ou foi cancelada (levou dano): aí vai pelo totem
      if (Math.hypot(V.casa.x - j.x, V.casa.z - j.z) < 10) { ia.av = null; return fim(); }
      V.casa = null; V.semCasa = true;
    }
    if (!V.para) {
      const D = totemDaVoltaBot(this, j);
      if (!D || Math.hypot(D.x - j.x, D.z - j.z) < TOTENS.toque) { ia.av = null; return fim(); } // renasceu no totem de casa: já está em casa
      const P = V.semCasa ? null : casaDaVoltaBot(this), dP = P ? Math.hypot(P.x - j.x, P.z - j.z) : 0;
      if (P && dP < CLA.recall.min) { ia.av = null; return fim(); } // renasceu do lado do Baú do Clã: já está em casa
      if (P && this.recallRecruta(this, j, P, dP)) { V.casa = { x: P.x, z: P.z + 2.5 }; return true; } // a casinha, de graça
      V.para = D.id;
    }
    const D = this.totemIdAmiga(V.para);
    if (!D) return fim();
    if (Math.hypot(D.x - j.x, D.z - j.z) < TOTENS.toque) { ia.av = null; return fim(); } // chegou: volta à vida normal
    if (!V.andar && V.pediu) V.andar = true; // a canalização acabou e ele não chegou (cancelou): vai andando
    if (!V.andar) {
      const de = V.de && this.totemIdAmiga(V.de);
      if (!de || (j.prog.ouro | 0) < (D.cidade ? this.taxaTotemCidade(j, de, D) : taxaTotem(de, D))) V.andar = true;
      else if (Math.hypot(de.x - j.x, de.z - j.z) > TOTENS.usar - 0.6) { j.montado = null; this.irDireto(j, de.x, de.z, false); return true; }
      else {
        if (!j.chao || j.esc || j.trava > 0) { this.pararAmiga(j); return true; }
        j.montado = null; this.pararAmiga(j);
        if (j.coleta) this.pararColeta(j, null); if (j.pesca) this.pararPesca(j, null);
        const tot = (j.prog.totens ||= []); if (!D.cidade && !tot.includes(D.id)) tot.push(D.id); // a casa da raça dele: conhece o totem (o da cidade não se descobre)
        this.irTotem(j.id, D.id);
        if (j.vila) { V.pediu = true; return true; }
        V.andar = true;
      }
    }
    this.irLongeAmiga(j, D.x, D.z, dt);
    return true;
  },
  // o totem do mundo ou o Totem de uma cidade (id 'c:' + chave da base) com esse id, ou null
  totemIdAmiga(id) { return TOTENS.lista.find((t) => t.id === id) || (this.totensCidade?.() || []).find((t) => t.id === id) || null; },
  usarTotemAmiga(j, v) {
    const T = v.totem, de = this.totemIdAmiga(T.de);
    if (!de || Math.hypot(de.x - j.x, de.z - j.z) >= TOTENS.usar) return false;
    j.montado = null; this.pararAmiga(j);
    if (T.pediu || !j.chao || j.esc || j.trava > 0) return true;
    if (j.coleta) this.pararColeta(j, null);
    if (j.pesca) this.pararPesca(j, null);
    this.irTotem(j.id, T.para);
    if (j.vila) T.pediu = true;
    else { j.ia.semTotemAte = this.tempo + TOTEM_BOT.espera; j.ia.viagem = null; } // não deu (ouro, carga): vai pela estrada
    return true;
  },
  longeAmiga(j, dono, d, dt) {
    const V = this.AMIGA.viagem, ia = j.ia;
    // canalizando no totem: fica parado até chegar no outro (chegarNoTotem) ou cancelar
    if (j.vila && ia.viagem?.totem) { j.montado = null; this.pararAmiga(j); return true; }
    // já pediu a viagem e a canalização acabou: chegou (planeja de novo de lá) ou foi cancelada (espera para tentar de novo)
    if (ia.viagem?.totem?.pediu) {
      const P = this.totemIdAmiga(ia.viagem.totem.para);
      if (!P || Math.hypot(P.x - j.x, P.z - j.z) > TOTENS.toque) ia.semTotemAte = this.tempo + TOTEM_BOT.espera;
      ia.viagem = null;
    }
    // perto, mas com um rio no meio (André 2026-12-03: "nunca atravessa o rio pela água, vai até a ponte"): vai pela estrada
    // e pela ponte como de longe (shared/rota.js cruzaRio; a pé, nadando reto, só sem ponte nenhuma do lado de lá)
    const rio = d <= V.estrada && cruzaRio(j, dono);
    if (!rio && !(ia.viagem ? d > V.chega : d > V.estrada)) { ia.viagem = null; return false; }
    let v = ia.viagem;
    if (!v || (this.tempo >= v.novaEm && Math.hypot(v.fx - dono.x, v.fz - dono.z) > (v.bloqueio ? 2 : V.replanejar))) {
      const r = planejarRota(this.mapa, j, dono), aviso = !v && !!dono && this.tempo >= (ia.avisoViagem || 0);
      const T = this.planoTotemAmiga(j, dono, r);
      if (T) {
        if (aviso && !dono.solo && !ia.vir && d > V.estrada * 3) { ia.avisoViagem = this.tempo + 120; if (this.tempo - (ia.aCaminhoT ?? -1e9) > 600) { ia.aCaminhoT = this.tempo; const L = this.AMIGA.chat.falas.aCaminho, t = sorteia(L.length > 1 ? L.filter((x) => x !== ia.aCaminhoUlt) : L); ia.aCaminhoUlt = t; this.dizerAmiga(t); } }
        v = ia.viagem = { rota: T.rota, i: 0, fx: dono.x, fz: dono.z, novaEm: this.tempo + V.novaEm, seco: v?.seco ?? V.seco, t: 0, x0: j.x, z0: j.z, desvio: 0, lado: 1, falhas: 0, iFalha: -1, totem: { de: T.de.id, para: T.para.id } };
        if (ia.vir) ia.vir.ate = Math.max(ia.vir.ate, this.tempo + T.metros / MONTARIAS.lobo.correr * V.folga + V.extra);
      } else {
      // outra terra sem barco (André 2026-11-23: "eles precisam ir pro mar... nadando, de barco, de navio"): pela estrada
      // até a praia do lado dele e de lá nadando reto até ele (no mar, travessiaAmiga leva até o fim)
      // (bot sozinho na rotina dele continua como antes: sem barquinho, faz um ou escolhe outro campo; recruta nada)
      const nado = r.bloqueio ? this.nadoRumoAmiga(j, dono) : null; // todo bot nada até a outra terra (regra única 2026-12-02; antes só recruta e membro fixo)
      if (nado) {
        if (!v?.nado && !dono.solo && this.tempo >= (ia.avisoNado || 0)) { ia.avisoNado = this.tempo + 120; const F = this.AMIGA.chat.falas; this.dizerAmiga(sorteia(F.nado || F.outraTerra)); }
        v = ia.viagem = { rota: nado, i: 0, fx: dono.x, fz: dono.z, novaEm: this.tempo + V.novaEm, seco: v?.seco ?? V.seco, t: 0, x0: j.x, z0: j.z, desvio: 0, lado: 1, falhas: 0, iFalha: -1, nado: true };
      } else if (r.bloqueio) {
        if (!v?.bloqueio && !dono.solo) this.dizerAmiga(sorteia(this.AMIGA.chat.falas.outraTerra));
        ia.viagem = { bloqueio: r.bloqueio, fx: dono.x, fz: dono.z, novaEm: this.tempo + 5 };
        j.montado = null; this.pararAmiga(j); return true;
      } else {
      if (aviso && !dono.solo && !ia.vir && d > V.estrada * 3) { ia.avisoViagem = this.tempo + 120; if (this.tempo - (ia.aCaminhoT ?? -1e9) > 600) { ia.aCaminhoT = this.tempo; const L = this.AMIGA.chat.falas.aCaminho, t = sorteia(L.length > 1 ? L.filter((x) => x !== ia.aCaminhoUlt) : L); ia.aCaminhoUlt = t; this.dizerAmiga(t); } } // André 2026-11-17 (ronda): "Tô montando no lobo" 3x: no máximo 1 vez a cada 10 min e nunca a mesma seguida
      v = ia.viagem = { rota: r.pontos, i: 0, fx: dono.x, fz: dono.z, novaEm: this.tempo + V.novaEm, seco: v?.seco ?? V.seco, t: 0, x0: j.x, z0: j.z, desvio: 0, lado: 1, falhas: 0, iFalha: -1 };
      // a chamada pelo chat espera o tempo da viagem (lobo no galope + folga)
      if (ia.vir) ia.vir.ate = Math.max(ia.vir.ate, this.tempo + r.metros / MONTARIAS.lobo.correr * V.folga + V.extra);
      }
      }
    }
    if (v.bloqueio) { j.montado = null; this.pararAmiga(j); return true; }
    if (v.totem && this.usarTotemAmiga(j, v)) return true;
    if (j.trava > 0) return this.pararAmiga(j), true;
    if (j.coleta) this.pararColeta(j, null);
    if (j.pesca) this.pararPesca(j, null);
    const P = v.rota, ult = P.length - 1;
    while (v.i < ult && Math.hypot(P[v.i].x - j.x, P[v.i].z - j.z) < V.olha) v.i++;
    const alvo = P[v.i], dx = alvo.x - j.x, dz = alvo.z - j.z, da = Math.hypot(dx, dz) || 1;
    // montaria: água logo à frente desce do lobo; no seco de novo, sobe (como o "Ir para" do app)
    const funda = (x, z) => (noLago(x, z)?.fundo || 0) > V.agua, f = Math.min(V.frente, da);
    const agua = funda(j.x, j.z) || funda(j.x + dx / da * f, j.z + dz / da * f) || (v.nado && fundoAgua(j.x + dx / da * f, j.z + dz / da * f) > 0.3);
    if (agua) { v.seco = 0; if (j.montado) j.montado = null; }
    // degrau baixo logo à frente (a beirada da praça do Juncal, 0,8 m, na frente da ponte do Rio dos Juncos: simulação 2026-12-03),
    // montado não sobe: desce do lobo, passa na mini escalada a pé e monta de novo no seco, como o jogador faria
    else if (j.montado && j.bloqueado && j.chao) { const t = this.terreno.frente?.(j.x, j.z, Math.atan2(dx, dz), 1.6, null, j.y)?.topo; if (t > j.y + SUBIDA.degrau && t <= j.y + SUBIDA.mini) { j.montado = null; v.seco = 0; } }
    else if (!j.montado && !j.veiculo && !j.prog.pack) { v.seco += dt; if (v.seco >= V.seco && j.chao && !j.esc) j.montado = MONTARIAS[dono.montado] ? dono.montado : 'lobo'; }
    // preso (árvore, pedra, gente): desvia de lado um pouco; no mesmo ponto 3 vezes, pula para o próximo
    v.t += dt;
    if (v.desvio > 0) v.desvio -= dt;
    else if (v.t >= V.preso) {
      // a estrada passa por baixo de um prédio, muro ou peça (cidade construída por cima dela; relatório das 9h de 23/12:
      // -300,40 e -310,0, a cidade da Guarda da Chama): dá a volta andando até o primeiro ponto da rota no chão (BOT_CONTORNO)
      const emCima = this.terreno.altura(alvo.x, alvo.z, j.y + 30) - chaoDoRelevo(alvo.x, alvo.z) > SUBIDA.degrau; // o ponto da vez está em cima de um prédio/peça
      const q = emCima && Math.hypot(j.x - v.x0, j.z - v.z0) < 0.8 && !this.naCaverna?.(j) ? this.pontoNoChaoViagemAmiga(j, v) : null;
      if (q && this.contornoAmiga(j, q.w)) { v.i = q.k; v.falhas = 0; v.iFalha = -1; v.desvio = 0; }
      else if (Math.hypot(j.x - v.x0, j.z - v.z0) < 0.8) {
        v.desvio = V.desvio; v.lado = -v.lado;
        if (v.iFalha === v.i) {
          if (++v.falhas >= 3 && v.i < ult) {
            // o ponto do meio da rota está num barranco acima dele (simulação 2026-12-03: Thorvald 13 h ao pé do barranco de 9 m
            // na saída da própria base; pular para o próximo ponto não adianta, todos estão lá em cima): sobe (degrauAmiga)
            if (this.terreno.altura(alvo.x, alvo.z, j.y + 30) - j.y > BOT_DESTRAVA.degrauAlto && this.degrauAmiga(j, alvo)) { v.falhas = 0; return true; }
            v.i++; v.falhas = 0;
          }
        } else { v.iFalha = v.i; v.falhas = 1; }
        // no último ponto e sem sair do lugar (barranco ou degrau que ele não sobe; simulação 2026-12-03: os líderes novos
        // ficavam ao pé do morro da própria base, a casa 7 a 20 m acima, 24 h "voltando"): aparece lá (BOT_DESTRAVA.degrau)
        if (v.i === ult && v.falhas >= BOT_DESTRAVA.degrauFalhas && this.degrauAmiga(j, alvo)) { v.falhas = 0; return true; }
      }
      v.t = 0; v.x0 = j.x; v.z0 = j.z;
    }
    let mx = dx / da, mz = dz / da;
    if (v.desvio > 0) { const l = v.lado; [mx, mz] = [mx * 0.3 + mz * l, mz * 0.3 - mx * l]; const n = Math.hypot(mx, mz); mx /= n; mz /= n; }
    j.entrada = { mx, mz, correr: true }; ia.naEstrada = true;
    return true;
  },
  // ---------- barquinho (André 2026-11-21: "pedi pra fazerem o barquinho... fui pro lago, ele nadou atrás de mim e não
  // usou; quando perguntei ele disse que estava de barco") ----------
  // Com o barquinho na mochila, o bot do time entra nele (a mesma ação do jogador: veiculo 'colocar') quando o dono está
  // na água (nadando ou de barco) e a água ali ou logo à frente dá para o barco. Desce na margem (veiculo 'descer')
  // quando o dono sai da água; preso na beira sem conseguir descer, guarda o barco e sai a pé.
  barcoAmiga(j, dono, dt) {
    const ia = j.ia, B = this.AMIGA.barco || { olha: 1.8, perto: 2.5, preso: 4 };
    if (j.morto || j.esc || j.trava > 0 || this.tempo < (ia.barcoT || 0)) return;
    // debaixo da terra nada de barquinho (2026-12-07, simulador das missões): o Coração de Cristal fica sob o mar, o fundoAgua
    // de cima dizia "mar fundo", ele punha o barquinho e boiava para a superfície, saindo da dungeon. Já no barquinho: guarda
    if (j.caverna || this.naCaverna?.(j)) { if (j.veiculo === 'barquinho') { devolverBarquinho(j.prog); j.veiculo = null; j.progSujo = true; } return; }
    // outra terra (ia.outraTerra, travessiaAmiga): também vai de barquinho, mesmo com o dono já em terra do outro lado
    // no navio (leme ou convés) não: o bot vem a pé ou nadando e sobe no navio (André 2026-11-21: "no leme do navio quero
    // que eles venham comigo dentro do navio"; de barquinho, cada um no seu)
    const noNavio = dono.veiculo === 'navio' || !!this.aBordo(dono.x, dono.z, dono.y);
    const donoNaAgua = !noNavio && (dono.veiculo === 'barquinho' || fundoAgua(dono.x, dono.z) > AGUA.peito - 0.3 || !!ia.outraTerra);
    const dx = dono.x - j.x, dz = dono.z - j.z, d = Math.hypot(dx, dz) || 1;
    if (j.veiculo === 'barquinho') {
      ia.barcoPreso = j.bloqueado ? (ia.barcoPreso || 0) + dt : 0;
      const frente = lugarDoVeiculo('barquinho', j.x + dx / d * B.olha, j.z + dz / d * B.olha);
      if ((!donoNaAgua && (!frente || d < B.perto)) || ia.barcoPreso > B.preso) {
        ia.barcoT = this.tempo + 1;
        this.veiculo(j.id, { acao: 'descer' });
        if (j.veiculo === 'barquinho' && (ia.barcoPreso > B.preso * 2 || (!donoNaAgua && ia.barcoPreso > B.preso))) { // margem longe ou mochila cheia: guarda e sai nadando
          j.veiculo = null; devolverBarquinho(j.prog); j.progSujo = true; ia.barcoPreso = 0;
        }
      }
      return;
    }
    ia.barcoPreso = 0;
    // ele mesmo já nadando no mar fundo e o dono longe (em terra do outro lado): entra no barquinho que tem na mochila
    // (André 2026-12-01: "tinha gente que tinha barquinho na bag e veio nadando"; antes só entrava com o dono na água)
    const euNoMar = !ia.atividade && d > (B.marLonge || 12) && (terraId(j.x, j.z) === 0 || fundoAgua(j.x, j.z) > AGUA.peito - 0.3);
    if (j.veiculo || !(donoNaAgua || euNoMar) || d < B.perto || contar(j.prog.mochila, 'barquinho') < 1) return;
    if (Math.max(fundoAgua(j.x, j.z), fundoAgua(j.x + dx / d * B.olha, j.z + dz / d * B.olha)) < VEICULOS.barquinho.fundo) return;
    ia.barcoT = this.tempo + 2; // não tenta de novo a cada passo
    if (j.coleta) this.pararColeta(j, null);
    if (j.pesca) this.pararPesca(j, null);
    this.veiculo(j.id, { acao: 'colocar', k: 'barquinho' });
  },
  // ---------- travessia (André 2026-11-21: "estavam me seguindo; quando cheguei no cais pra pôr o navio, voltaram pra
  // cidade"; "podem ir pra ilha e pro outro continente... de barquinho, claro"; "no leme do navio, eles sobem") ----------
  // Com o dono no cais, na água, no navio ou em outra terra, a rota pelas estradas levava o bot de volta pela cidade ou
  // travava ("só de barco"). Aqui ele vai reto até o dono: a pé até a beira, nadando até o navio (sobe a 60 m, bordoBot)
  // ou de barquinho (barcoAmiga entra na água e desce na margem do outro lado). true = já cuidou do passo.
  travessiaAmiga(j, dono, d) {
    const ia = j.ia, T = this.AMIGA.travessia || { agua: 90, navio: 200 };
    if (j.veiculo === 'barquinho') { // remando: reto até o dono (na margem, o barcoAmiga desce)
      ia.viagem = null; j.montado = null; ia.outraTerra = false; // já no mar: desce na margem onde o dono está
      if (d < (this.regraAmiga('seguir') ?? this.AMIGA.time.seguir) + 1) return this.pararAmiga(j), true;
      return this.irDireto(j, dono.x, dono.z, true), true;
    }
    const nav = dono.veiculo === 'navio' || this.aBordo(dono.x, dono.z, dono.y);
    // na água: nadando, de barquinho ou no mar (o cais fica sobre o mar); a beira do lago (pescando) não conta
    const naAgua = !ia.atividade && (dono.veiculo === 'barquinho' || fundoAgua(dono.x, dono.z) > AGUA.peito - 0.3 || terraId(dono.x, dono.z) === 0);
    const tj = terraId(j.x, j.z), td = terraId(dono.x, dono.z);
    const outra = !nav && !naAgua && tj > 0 && td > 0 && tj !== td && contar(j.prog.mochila, 'barquinho') > 0 && !this.totemOutraTerraAmiga(j, dono); // totem até a outra terra: vai por ele (longeAmiga)
    ia.outraTerra = outra;
    // ele mesmo no mar (nadando, com ou sem pack nas costas) e o dono longe: nada reto até ele (a estrada não sai do mar)
    const euNaAgua = !ia.atividade && (fundoAgua(j.x, j.z) > AGUA.peito - 0.3 || tj === 0);
    if (!(nav && d < T.navio) && !(naAgua && d < T.agua) && !outra && !euNaAgua) return false;
    ia.viagem = null;
    if (j.trava > 0) return this.pararAmiga(j), true;
    if (j.coleta) this.pararColeta(j, null);
    if (j.pesca) this.pararPesca(j, null);
    if (fundoAgua(j.x, j.z) > 0.3) j.montado = null;
    if (d < (this.regraAmiga('seguir') ?? this.AMIGA.time.seguir) + 0.8 && !nav) return this.pararAmiga(j), true;
    // André 2026-12-17 ("o primeiro eles caíram na água"): em cima do cais (o dente do T), ia reto até o dono na raiz e
    // caía na água; anda pelo tablado (rumoCais) até sair dele. Dono no mar (nadando, de barco): vai reto, como antes
    const pc = this.tabladoAmiga(j, dono.x, dono.z);
    return this.irDireto(j, pc ? pc.x : dono.x, pc ? pc.z : dono.z, true), true;
  },
  // pediu o barquinho pelo chat: faz de verdade (com o material da mochila) ou diz o que falta; a fala é sempre o que
  // aconteceu no jogo (a IA dizia "já fiz" e "tô de barco" sem ter feito)
  // o lugar (c) fica em outra terra e ele não tem barquinho? Tenta fazer agora com o que tem na mochila
  semBarcoAmiga(j, c) {
    if (j.veiculo === 'barquinho' || contar(j.prog.mochila, 'barquinho') > 0) return false;
    const tc = terraId(c.x, c.z), t0 = terraId(j.x, j.z) || j.ia.terraUlt || 0;
    if (!(tc > 0 && t0 > 0 && tc !== t0)) return false;
    this.barcoPedidoAmiga(j);
    return contar(j.prog.mochila, 'barquinho') < 1;
  },
  // falta material para o barquinho: vai juntar na terra onde está (couro: caça no campo que solta; lenha: corta) e depois
  // segue para o lugar de antes (barcoJuntouAmiga). true = cuidou (mudou o av)
  prepararBarcoAmiga(j, av, voltar) {
    const custo = FERRAMENTAS_FAZENDA.barquinho.custo, t0 = terraId(j.x, j.z) || j.ia.terraUlt || 0, A = NPC_VIDA.aventura;
    const falta = (k) => (custo[k] || 0) - contar(j.prog.mochila, k);
    const guarda = { c: av.c, coleta: av.coleta, noTipo: av.noTipo, dur: av.dur || Math.max(0, (av.ate || 0) - this.tempo) };
    if (falta('couro') > 0) {
      const teto = (j.prog.nivel | 0) + A.campoAcima - (j.licoes?.acima || 0);
      const l = this.cacas.map((x) => x.def).filter((c) => !c.boss && !c.tunel && (!c.raca || c.raca === (this.AMIGA.raca || 'chama')) && terraId(c.x, c.z) === t0 && (c.nivel || 1) <= teto && (c.tipos || [c.bicho]).some((t) => DROPS[t]?.mat?.couro)).sort((x, y) => (y.nivel || 1) - (x.nivel || 1));
      if (l[0]) { const D = (A.cacar[1]) * 2; Object.assign(av, { barcoK: 'couro', volta: guarda, c: l[0], coleta: null, noTipo: null, fase: 'ir', ate: this.tempo + D, dur: D }); j.ia.viagem = null; return true; }
    } else if (falta('lenha') > 0 && vigorAgora(j.prog.vigor) < 1) { // cortar lenha gasta vigor: sem vigor, pede ao líder no privado
      const L = (this.AMIGA.recruta || this.fixoClaNpc?.(this)) && this.corpoLiderDe?.(this);
      if (L && !L.bot) this.avisarLiderRecruta?.(this, L, 'barco', `Preciso ir pra outra terra e tô sem barquinho e sem vigor pra cortar lenha. Me falta ${falta('lenha')} lenha${falta('couro') > 0 ? ` e ${falta('couro')} couro` : ''} pro barquinho (pode pôr no Baú do Clã).`);
    } else if (falta('lenha') > 0) {
      // a árvore com carga mais perto DELE na mesma terra (a da vila dele podia ficar longe ou sem caminho)
      let c = null, md = Infinity;
      if (contar(j.prog.mochila, 'machado') > 0) for (const no of this.coletaveis.values()) {
        if (no.tipo !== 'arvore' || this.cargas(j, no) <= 0 || terraId(no.x, no.z) !== t0 || j.ia.ruins?.get(no.id) > this.tempo || naBaseCla(no.x, no.z)) continue;
        const d = Math.hypot(no.x - j.x, no.z - j.z); if (d < md) { md = d; c = { id: no.id, x: no.x, z: no.z, y: no.y ?? null }; }
      }
      if (contar(j.prog.mochila, 'machado') > 0 && !c) c = this.lugarColetaAmiga(j, 'lenha');
      if (c && terraId(c.x, c.z) === t0) { Object.assign(av, { barcoK: 'lenha', volta: guarda, c, coleta: 'lenha', noTipo: null, fase: 'ir', ate: this.tempo + 1800, dur: 0 }); j.ia.viagem = null; j.ia.alvoColeta = null; return true; }
      if (!c && (this.AMIGA.recruta || this.fixoClaNpc?.(this)) && !j.ia.fazFer && contar(j.prog.mochila, 'machado') < 1) { j.ia.fazFer = { k: 'machado' }; voltar(); return true; } // sem machado: pega no Baú do Clã ou faz (cla.js ferramentaRecruta)
    }
    // não dá para juntar aqui: não vai nadando; deixa este lugar e escolhe outro (como o bot sozinho fazia)
    (av.fora ||= new Set()).add(av.c.id); av.fase = 'escolher'; av.c = null; av.coleta = null; j.ia.viagem = null;
    if (j.ia.funcaoSt?.txt !== 'Sem barquinho') j.ia.funcaoSt = { txt: 'Sem barquinho', ate: this.tempo + 60 };
    return true;
  },
  // juntando para o barquinho: tem o material? faz o barquinho e volta para o lugar de antes. true = cuidou do passo
  barcoJuntouAmiga(j, av) {
    const custo = FERRAMENTAS_FAZENDA.barquinho.custo;
    if (contar(j.prog.mochila, av.barcoK) < (custo[av.barcoK] || 0)) return false;
    if (j.coleta) this.pararColeta(j, null);
    this.barcoPedidoAmiga(j);
    const g = av.volta || {}; av.barcoK = null; av.volta = null;
    Object.assign(av, { c: g.c || null, coleta: g.coleta || null, noTipo: g.noTipo || null, fase: g.c ? 'ir' : 'escolher', ate: this.tempo + (g.dur || 300), dur: g.dur || 0 });
    j.ia.viagem = null; j.ia.alvoColeta = null;
    return true;
  },
  // líder fixo de um clã bot (CLAS_NPC[].lider)
  ladoInimigoAmiga(j, x, z) { return ladoInimigoBot(this, j, x, z); }, // regra única (shared/regra-bot.js)
  liderClaBotAmiga() { const id = this.AMIGA?.id; return !!id && !this.AMIGA.recruta && CLAS_NPC.some((C) => C.lider === id); },
  barcoPedidoAmiga(a) {
    const P = this.AMIGA.barcoFalas || {};
    if (a.veiculo === 'barquinho') return P.nele || 'Tô no barquinho agora, remando atrás de você!';
    if (contar(a.prog.mochila, 'barquinho') > 0) return P.tem || 'Já tenho um barquinho na mochila. Quando você entrar na água, eu vou de barco atrás.';
    const custo = FERRAMENTAS_FAZENDA.barquinho.custo, nome = (k) => ITENS[k].nome.toLowerCase();
    const faltam = Object.entries(custo).filter(([k, n]) => contar(a.prog.mochila, k) < n).map(([k, n]) => `${n - contar(a.prog.mochila, k)} ${nome(k)}`);
    // líder de clã bot (Dário, Gael, Kael, Varek, Ulric) sempre dá um jeito: o clã dele manda o barquinho pronto (André
    // 2026-12-01: "o cara é líder de clã e não tem madeira para fazer barco")
    if (faltam.length && (this.liderClaBotAmiga() || (this.AMIGA.clanpc && a.ia?.funcao?.k === 'proteger' && a.ia.funcao.p === 'lider'))) { // e a escolta dele (recruta protegendo o líder)
      if (!guardar(a.prog.mochila, { k: 'barquinho', n: 1 })) return 'Minha mochila tá cheia: não cabe o barquinho. Vou abrir espaço.';
      a.progSujo = true; this.avisarProg(a);
      return 'Pedi pro meu clã: já mandaram um barquinho pronto. Quando você entrar na água, eu vou de barco junto.';
    }
    if (faltam.length) return `Ainda não dá pra fazer o barquinho: falta ${faltam.join(' e ')} (precisa de ${Object.entries(custo).map(([k, n]) => `${n} ${nome(k)}`).join(' e ')}).`;
    const prova = a.prog.mochila.map((o) => (o ? { ...o } : null));
    for (const [k, n] of Object.entries(custo)) tirar(prova, k, n);
    if (!guardar(prova, { k: 'barquinho', n: 1 })) return 'Tenho o material, mas a mochila tá cheia: não deu pra fazer agora. Se abrir espaço, me pede de novo.';
    a.prog.mochila = prova; a.progSujo = true; this.avisarProg(a);
    return P.fez || 'Pronto, fiz o barquinho! Quando você entrar na água, eu vou de barco junto.';
  },
  // o dono entrou na caverna (já com o selo aberto): chegando lá dentro andando, ela entra junto (passe do time)
  cavernaAmiga(j, dono, dt = 0.05) {
    if (dono.caverna && !j.caverna && this.naCaverna(j)) j.caverna = { desde: this.tempo };
    seguirNaDungeonBot(this, this, j, dono, dt); // regra única: no labirinto, ficou para trás, aparece atrás do dono
  },
  // Seguir quem anda de carrinho (André 2026-12-02: recrutas atrás do carrinho dele e os do Kael "tremendo", andando aos
  // trancos). Antes era só andar (1,8 m/s), correr (5,4) ou parar: o carrinho vai a 2,8, então ficava para trás andando,
  // corria, passava do ponto, parava... Agora mede a velocidade de quem ele segue e anda nela, mais uma correção suave até
  // o lugar dele na fila (SEGUE_VEICULO). Serve para todo bot (regra única): recruta do jogador e escolta do clã bot.
  acompanharAmiga(j, L, px, pz, dt) {
    const S = SEGUE_VEICULO, ia = j.ia;
    let k = ia.acomp;
    if (!k || k.id !== L.id || this.tempo - k.t > 1) k = ia.acomp = { id: L.id, x: L.x, z: L.z, vx: 0, vz: 0, t: this.tempo, anda: false, h: [], cx: 0, cz: 0, ex: L.x, ez: L.z };
    const dtv = this.tempo - k.t;
    if (dtv > 0) {
      // velocidade do líder numa janela de ~0,8 s (André 2026-12-04: os recrutas seguiam o carrinho "tremendo"). A posição dele
      // chega do celular a 20 por segundo e o servidor também passa a 20: de um passo para o outro entra 0, 1 ou 2 fotos, e a
      // velocidade medida a cada passo oscilava entre 0 e o dobro, fazendo o seguidor acelerar e frear o tempo todo
      if (Math.hypot(L.x - k.x, L.z - k.z) >= S.pulo) { k.h.length = 0; k.vx = 0; k.vz = 0; k.ex = L.x; k.ez = L.z; } // renasceu, entrou no barco: zera a janela (pela distância, não pela velocidade de um passo: foto atrasada que chega junto parece correr)
      k.h.push([this.tempo, L.x, L.z]);
      while (k.h.length > 2 && this.tempo - k.h[1][0] >= S.janela) k.h.shift();
      const o = k.h[0], span = this.tempo - o[0];
      if (span >= 0.2) {
        const a = Math.min(1, dtv * S.suave);
        k.vx += ((L.x - o[1]) / span - k.vx) * a; k.vz += ((L.z - o[2]) / span - k.vz) * a;
      }
      // posição estimada do líder: anda na velocidade dele entre as fotos e só se aproxima da foto aos poucos (a foto que atrasa
      // ou chega junto não empurra o lugar na fila de um lado para o outro)
      k.ex += k.vx * dtv; k.ez += k.vz * dtv;
      const e = Math.min(1, dtv * S.posSuave); k.ex += (L.x - k.ex) * e; k.ez += (L.z - k.ez) * e;
      k.x = L.x; k.z = L.z; k.t = this.tempo;
    }
    px += k.ex - L.x; pz += k.ez - L.z; // o lugar na fila segue o líder estimado
    const dx = px - j.x, dz = pz - j.z, dp = Math.hypot(dx, dz);
    const rx = k.vx + dx * S.ganho, rz = k.vz + dz * S.ganho;
    // o comando também é suavizado (direção e velocidade) enquanto anda: cada oscilação do alvo virava virada de corpo e passo curto
    const b = k.anda ? Math.min(1, dt * S.comando) : 1;
    k.cx += (rx - k.cx) * b; k.cz += (rz - k.cz) * b;
    const wx = k.cx, wz = k.cz;
    let w = Math.hypot(wx, wz);
    // parado só com folga (histerese): sem isso ele liga e desliga no limite e treme do mesmo jeito
    if (w < (k.anda ? S.parar : S.sair) && dp < S.perto) { k.anda = false; return this.pararAmiga(j); }
    k.anda = true;
    w = Math.min(w, HEROI.correr);
    ia.mira = { x: px, z: pz };
    j.entrada = { mx: wx / (Math.hypot(wx, wz) || 1), mz: wz / (Math.hypot(wx, wz) || 1), correr: w > S.correr, vel: w };
  },
  irDireto(j, x, z, correr) {
    j.ia.mira = { x, z }; // para onde está indo (paredeAmiga: aparece aqui se não conseguir passar)
    const dx = x - j.x, dz = z - j.z, d = Math.hypot(dx, dz) || 1;
    j.entrada = { mx: dx / d, mz: dz / d, correr };
  },
  // ---------- chat de longe (André 2026-11-09): mensagem privada como uma pessoa, ela chama o André também ----------
  // O servidor (server/index.js) entrega a mensagem do André e escolhe quem pensa a resposta: a IA grátis (server/ia-amiga.js,
  // quando tem chave) ou as regras daqui (assuntoAmiga). Os dois caminhos acabam em respostaAmiga, que faz a ação e manda
  // a fala depois de um tempinho "digitando". Ela só fala com o dono.
  assuntoAmiga(texto) {
    const t = ' ' + String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[,.!?;:]+/g, ' . ').replace(/[^a-z0-9. ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '; // a pontuação vira " . ": "não, vamos caçar" não é negação
    const A = this.AMIGA.chat.assuntos, tem = (k) => A[k].some((w) => t.includes(' ' + w.trim() + ' ') || (w.includes(' ') && t.includes(w.trim())));
    // André 2026-11-11: "não vamos caçar" não é convite. Um "não/nem/nunca" até 3 palavras antes do pedido cancela a ação
    // (com IA ou sem IA: a ação sempre sai das regras). negado(k): só achou a palavra com negação antes
    const NEG = /(^| )(nao|nem|nunca)( [a-z0-9]+){0,3} $/;
    const achaSemNao = (k) => A[k].some((w) => { const p = ' ' + w.trim() + ' '; let i = t.indexOf(p); while (i >= 0) { if (!NEG.test(t.slice(0, i + 1))) return true; i = t.indexOf(p, i + 1); } return false; });
    const negado = (k) => tem(k) && !achaSemNao(k);
    const ia = this.amiga?.ia;
    if (this.amiga?.troca) { if (tem('presente')) return 'presente'; if (tem('pedirItem')) return 'pedirItem'; } // janela de troca aberta (fase 3)
    else if (this.amiga && tem('pedirItem') && this.itensNoTextoAmiga(t).length) return 'pedirItem'; // "tem cenoura?" e ela tem: oferece
    if (ia?.atividade && tem('pararAtividade')) return 'pararAtividade';
    if (this.amiga && / packs? /.test(t)) return 'pack'; // "pega o pack pra mim", "põe no carrinho" (André 2026-11-21)
    if (this.amiga && encomendaDoTexto(texto)) return 'encomenda'; // "minera ferro pra mim, eu compro" (André 2026-11-21)
    const pq = ia?.encPergunta; // ela perguntou "quantos?" e ele respondeu "20"
    if (pq && pq.ate > this.tempo && respostaEncomenda(texto)) return 'encomenda';
    let negou = false;
    for (const k of ['pescar', 'minerar', 'lenha']) if (tem(k)) { if (!negado(k)) return k; negou = true; } // "vamos pescar" é pescar, não caçar
    if (tem('equip')) return 'equip';
    if (A.barco && tem('barco') && !negado('barco')) return 'barco'; // "faz o barquinho" (antes de "vamos" = time) // "o que você tá usando?" (André 2026-11-10)
    // André 2026-11-21: "te ajudo na sua missão" (vem antes de "ajuda" e de "missão" = time) e "qual missão você tá fazendo?"
    if (A.ajudarMissao && tem('ajudarMissao') && !negado('ajudarMissao') && !/ minha missao | me ajud/.test(t)) return 'ajudarMissao';
    if (A.missaoDela && tem('missaoDela') && !/ minha missao /.test(t)) return 'missaoDela';
    for (const k of ['ondeUpar', 'nivel', 'missao']) if (A[k] && tem(k)) return k; // perguntas com resposta de verdade (André 2026-11-16), antes de "upar/missão" = time
    // André 2026-11-19 ("vamos, eu te sigo... aí ele escolhe o que quer fazer"): ela escolhe e vai na frente, sem "pra onde?"
    if (A.liderar && tem('liderar') && !negado('liderar')) return 'liderar';
    for (const k of ['sairTime', 'vir', 'time']) if (tem(k)) { if (!negado(k)) return k; negou = true; }
    if (negou) return 'naoAcao'; // "não vamos caçar", "nem vem": não faz nada
    if (ia?.chamado && ia.chamado.ate > this.tempo) { if (tem('nao')) return 'nao'; if (tem('sim')) return 'sim'; } // resposta ao chamado dela
    if (A.fazendo && tem('fazendo')) return 'fazendo'; // "tá fazendo o quê?" (repertório 2026-11-18)
    if (t.trim().split(' ').every((w) => /^(k{2,}|(ha){2,}h?|(rs){2,}|\.)$/.test(w))) return 'risada'; // só risada ("kkkk"); "te amo kkk" é carinho
    for (const k of ['tchau', 'comoVai', 'ajuda', 'dungeon', 'piada', 'obrigado', 'carinho', 'elogio', 'desabafo', 'casa', 'horta', 'troca', 'oi']) if (A[k] && tem(k)) return k;
    return 'naoEntendi';
  },
  // André 2026-11-12 ("tá respondendo coisa sem sentido"): a ação das regras só passa por cima da fala da IA quando é um
  // pedido de verdade. Não vale quando não muda nada (chamar para o time quem já está no time, mandar sair quem nem está)
  // nem quando a IA leu como conversa uma frase comprida ("como foi a missão de ontem lá na caverna?" tem "missao" mas
  // não é convite). Pedido curto e direto ("bora caçar", "vem cá") continua valendo pelas regras.
  acaoSemEfeitoAmiga(id, assunto) {
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j) return false;
    const noTime = !!(a.time && a.time === j.time);
    return (assunto === 'time' && noTime) || (assunto === 'sairTime' && !noTime);
  },
  // "me chama de fofinha" é apelido (André 2026-11-13, print: a Cecília respondeu "Bora, já vou aí!" e foi até ele)
  apelidoAmiga(texto) { return /\b(cham\w*|cahm\w*|caham\w*)\s+(de|d)\s+\S/.test(normAmiga(texto)); },
  regraValeSobreIaAmiga(id, assunto, texto, assuntoIa) {
    if (this.acaoSemEfeitoAmiga(id, assunto)) return false;
    if (assunto === 'liderar') return true; // "eu te sigo": ela escolhe e vai, nunca "pra onde?" (André 2026-11-19)
    // André 2026-11-16: "vai lá caçar sozinha" tem "caçar" (regra = time), mas a IA entendeu que é para ir sem ele
    if (['cacar', 'voltar'].includes(assuntoIa) && ['time', 'vir', 'sairTime'].includes(assunto)) return false;
    if (assuntoIa === 'conversa' && ['time', 'vir', 'sairTime', 'pescar', 'minerar', 'lenha'].includes(assunto)) {
      const palavras = normAmiga(texto).split(' ').filter(Boolean).length;
      if (palavras > this.AMIGA.chat.pedidoCurto) return false;
      // André 2026-11-13: pergunta que a IA leu como conversa ("onde você vai caçar hoje?", "você gosta de pescar?") não é pedido:
      // antes ela ia até ele ou sorteava "hoje não tô no clima" no lugar da resposta. "bora caçar?" a IA já marca como time.
      if (/\?\s*$/.test(String(texto)) && !/^\s*(bora|vamos|vem|partiu|simbora)\b/i.test(normAmiga(texto))) return false;
    }
    return true;
  },
  // o que a IA precisa saber dela agora (vai no pedido para a IA, junto com as últimas mensagens)
  contextoAmiga(id) {
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j || !this.podeAmiga(id)) return null;
    const L = this.loteDaAmiga(), pronta = L && this.AMIGA.casa.every((c) => L.pecas.some((o) => mesmaPeca(o, pecaDaCasa(L.def, c))));
    // ficha curta (entrega 5): o que ele está fazendo sozinho e onde mora (os aventureiros não têm casa)
    const av = a.ia.av, bicho = av?.c ? `${TIPOS_INIMIGO[av.c.tipo]?.nome || 'monstros'} nível ${av.c.nivel || 1} em ${nomeLugarAmiga(av.c.nome)}` : ''; // André 2026-11-17: "tô indo fazer os imps nível 36"
    const so = this.AMIGA.genero === 'm' ? 'sozinho' : 'sozinha';
    const col = av?.coleta && { pescar: 'pescar', minerar: 'minerar', lenha: 'cortar lenha' }[av.coleta], colG = av?.coleta && { pescar: 'pescando', minerar: 'minerando', lenha: 'cortando lenha' }[av.coleta];
    const encR = av?.encomenda && a.ia.encomenda && !a.ia.encomenda.pronta ? ENCOMENDA.recursos[a.ia.encomenda.rec] : null; // André 2026-11-21: a encomenda dele
    const sozinho = av && encR && ['ir', 'cacar'].includes(av.fase) ? `${av.fase === 'ir' ? 'indo pegar' : 'pegando'} ${encR.nome} da encomenda que ${j.nome} pediu (${Math.max(0, contarRec(a.prog.mochila, a.ia.encomenda.item) - a.ia.encomenda.base)} de ${a.ia.encomenda.n}), ${a.ia.encomenda.lugar}` : av && { escolher: 'escolhendo onde caçar', ir: col ? `indo ${col} ${so}` : `indo caçar ${bicho} ${so}`, cacar: col ? `${colG} ${so}` : `caçando ${bicho} ${so}`, voltar: 'voltando para a vila vender, consertar e comprar poção', descansar: 'descansando na vila depois da caçada', missao: `fazendo a missão da história ${so}`, plantar: `plantando árvores da diária ${so}`, evoluir: 'evoluindo um equipamento na vila' }[av.fase];
    return {
      semCasa: !this.AMIGA.terreno, mora: !this.AMIGA.terreno ? this.moradiaAmiga(a)?.nome || 'a vila' : null,
      nome: this.AMIGA.nome, persona: this.AMIGA.persona || null, genero: this.AMIGA.genero || 'f', amigo: j.nome, amizade: this.amizadeAmiga(j),
      comOutro: id !== this.amigaDono && this.ocupadaAmiga() ? this.jogadores.get(this.amigaDono)?.nome || null : null, nivel: a.prog.nivel, nivelAmigo: j.prog.nivel,
      noTime: !!(a.time && a.time === j.time), distancia: Math.round(Math.hypot(a.x - j.x, a.z - j.z)),
      fazendo: sozinho ? sozinho : a.ia.atividade ? `${this.AMIGA.atividades[a.ia.atividade].nome} junto com ele` : a.time ? 'caçando no time com ele' : a.ia.fase === 'trabalhar' ? (a.ia.anim === 'construir' ? 'construindo a casa' : 'cuidando da horta') : a.ia.fase === 'andar' ? 'passeando pela vila' : (this.AMIGA.terreno ? 'descansando na porta de casa' : 'passeando pela vila'),
      // André 2026-11-17 (ronda): "morreu também?" e ela "não, ainda tô de pé" (a ficha não dizia que ela tinha caído)
      encomenda: (() => { const e = this.encomendaProntaAmiga(a, j); return e ? `${e.tem} de ${ENCOMENDA.recursos[e.rec].nome} separados pra ${j.nome} (encomenda dele); se ele pedir pra você vir, você leva e põe na troca` : null; })(),
      morta: !!a.morto, caiuHa: a.ia.caiuT != null && this.tempo - a.ia.caiuT < 1800 ? Math.round((this.tempo - a.ia.caiuT) / 60) : null,
      // "o barquinho você pode fazer" e ela disse 3 vezes que não conseguia: ela sabe a receita e o que tem
      // André 2026-11-21: ele disse "tô de barco" nadando. Agora a ficha diz onde ele está de verdade
      barco: a.veiculo === 'barquinho' ? 'você está NO barquinho agora, remando' : contar(a.prog.mochila, 'barquinho') ? `você tem um na mochila, mas NÃO está nele agora${fundoAgua(a.x, a.z) > AGUA.peito - 0.3 ? ' (está nadando)' : ''}; entra nele sozinh${this.AMIGA.genero === 'm' ? 'o' : 'a'} quando ${j.nome} estiver na água e você no time` : `você não tem; dá para fazer com ${Object.entries(FERRAMENTAS_FAZENDA.barquinho.custo).map(([k, n]) => `${n} ${ITENS[k].nome.toLowerCase()}`).join(' e ')} (você tem ${Object.keys(FERRAMENTAS_FAZENDA.barquinho.custo).map((k) => `${contar(a.prog.mochila, k)} ${ITENS[k].nome.toLowerCase()}`).join(' e ')})`,
      casaPronta: !!pronta, noite: ehNoite(horaDoJogo(j.prog.dia)), pedido: a.pedido ? `${a.pedido.n} ${ITENS[a.pedido.k].nome}` : null,
      chamou: id === this.amigaDono && a.ia.chamado && a.ia.chamado.ate > this.tempo ? a.ia.chamado.quer : null,
      humor: (() => { // o que ela decidiu sobre caçar/time agora (decisaoTimeAmiga); o mesmo sorteio vale quando ele chamar
        if (a.time && a.time === j.time) return null;
        const fora = this.foraDoTimeAmiga(j); // soldado de outro líder: a IA sabe que nunca entra e o motivo (André 2026-11-25)
        if (fora) return { aceita: false, motivo: fora, sempre: fora !== 'base', min: 5, cla: this.claBotAmiga()?.n || null }; // base atacada: só agora (André 2026-11-27)
        const topou = this.combinouAmiga(a) || (a.ia.chamado?.quer === 'time' && a.ia.chamado.ate > this.tempo);
        if (topou) return { aceita: true, combinado: true };
        const h = this.decisaoTimeAmiga(a, j, true);
        return { aceita: h.aceita, motivo: h.motivo, recusou: (a.ia.recusaAte || 0) > this.tempo, min: Math.max(1, Math.ceil((Math.max(a.ia.recusaAte || 0, h.ate) - this.tempo) / 60)) };
      })(),
      ouro: a.prog.ouro | 0, leilao: this.fichaLeilaoAmiga?.(a) || null,
      mochila: Object.entries(a.prog.mochila.reduce((m, o) => { if (o) m[ITENS[o.k]?.nome || o.k] = (m[ITENS[o.k]?.nome || o.k] || 0) + (o.n || 1); return m; }, {})).slice(0, 8).map(([k, n]) => `${n} ${k}`).join(', '),
      conversa: this.chatDeAmiga(j).slice(-this.histAmiga()), // André 2026-11-13: com menos ela perdia o fio; 2026-11-17: 40 e salvas no banco
      memoria: (a.memorias?.[j.conta] || []).filter(lembrancaBoa).slice(0, this.AMIGA.memoria.max),
      fatos: (a.fatos?.[j.conta] || []).filter((f) => !/miss[aã]o|quest/i.test(f) || HISTORIA.some((M) => f.toLowerCase().includes(M.nome.toLowerCase()))).slice(-this.AMIGA.fatos.max), esforco: this.AMIGA.puxaAssunto ? this.AMIGA.chat.esforco || null : null, // só a Cecília pensa mais (André 2026-11-17)
      // ela puxou conversa e ele demorou para responder (naoInsiste): retoma numa boa, sem cobrar (André 2026-11-17)
      ignorada: this.esperandoAmiga(a, j) && this.tempo - a.ia.espera[j.conta].t > 90,
      temas: this.AMIGA.puxaAssunto ? (a.ia.temas ||= []) : null, // os últimos assuntos que ela puxou (server/ia-amiga.js puxarAssunto não repete)
      convida: !!this.AMIGA.convida, // ela manda o convite do time (André 2026-11-17)
      seguindo: !!(a.ia.seguido && a.ia.seguido.id === id && this.tempo < a.ia.seguido.ate), // ele aperta Seguir e vai atrás dela
      seguindoPara: a.ia.seguido?.id === id && a.ia.seguido.c ? nomeLugarAmiga(a.ia.seguido.c.nome) : null,
      equip: this.listaEquipAmiga(), pecaFraca: this.pecaFracaAmiga() ? nomeDoItem(this.pecaFracaAmiga().it) : null,
      ...this.saberAmiga(a, j), acima: (a.prog.nivel | 0) - (j.prog.nivel | 0), grindAcabou: this.grindAcabouAmiga(a), // André 2026-11-16 ("eles são muito burros"): o que ela sabe do jogo de verdade, para não inventar
      regras: [...Object.keys(a.regras?.[j.conta] || {}).filter((k) => a.regras[j.conta][k] && this.AMIGA.memoria.regras[k]).map((k) => this.AMIGA.memoria.regras[k].texto), ...(a.dicas || []).map((d) => d.texto), ...textoLicoes(a.licoes)],
    };
  },
  // ---------- o que ela sabe (André 2026-11-16: "eles estão muito limitados para um NPC que usa IA") ----------
  // Ao vivo ela inventava ("campo de treinos perto da floresta", "poção a 12") e não sabia a missão dele. Agora a ficha leva
  // dados reais do jogo: campos de caça bons para o nível dela e o dele, preço da loja, a missão dele, a vida e as poções
  // dela, e se ela pode sair para caçar sozinha agora (o mesmo que o passoSozinhoAmiga confere).
  saberAmiga(a, j) {
    // André 2026-11-17 ("e se o lugar não tiver sido destravado por mim?"): só entra campo aberto na história de quem vai
    const aberto = (c, ...ps) => ps.every((p) => !zonaFechadaEm(p, c.x, c.z));
    const campos = (n, ...ps) => this.cacas.map((c) => c.def).filter((c) => !c.boss && !c.tunel && (!c.raca || c.raca === (this.AMIGA.raca || 'chama')) && (c.nivel || 1) <= n + 2 && aberto(c, ...ps))
      .sort((x, y) => (y.nivel || 1) - (x.nivel || 1)).slice(0, 3)
      .map((c) => `${c.nome} (nível ${c.nivel || 1}, ${Math.round(Math.hypot(c.x - a.x, c.z - a.z))} m de você)`).join('; ');
    const preco = (k, nv = j.prog.nivel) => precoLoja(LOJA.find((o) => o.k === k && !o.r), nv) || ITENS[k]?.preco; // sobe com o nível de quem compra (economia 2026-11-16)
    const E = !j.bot && etapaAtual(j.prog), M = !j.bot && missaoAtual(j.prog);
    const vida = Math.round(100 * (a.vida || 0) / Math.max(1, a.vidaMax || 1));
    return {
      camposDela: campos(a.prog.nivel | 0, a.prog), camposDele: campos(j.prog.nivel | 0, j.prog), mapa: this.mapaAmiga(),
      camposJuntos: j.bot ? null : campos(Math.min(a.prog.nivel | 0, j.prog.nivel | 0), a.prog, j.prog),
      // o campo onde ela está caçando ainda fechado para ele (a missão que abre)
      fechadoDele: !j.bot && a.ia.av?.c && ['ir', 'cacar'].includes(a.ia.av.fase) && this.fechadoParaAmiga(j, a.ia.av.c) ? nomeLugarAmiga(a.ia.av.c.nome) : null, // só o nome: ela não explica (André 2026-11-17)
      loja: `para ${j.nome} (nível ${j.prog.nivel}): poção de vida ${preco('pocao')} de ouro e de mana ${preco('pocao_mana')} na Rosa (para você, ${preco('pocao', a.prog.nivel)}); peça de armadura comum ${precoLoja(LOJA.find((o) => o.r === 0), j.prog.nivel) || 60} e rara ${precoLoja(LOJA.find((o) => o.r === 1), j.prog.nivel) || 240}; o preço sobe com o nível de quem compra; conserto no Tomás (ferreiro)`,
      missaoDele: M ? `${M.nome}${E ? ` (agora: ${E.txt})` : ' (ainda não aceitou: fala com o NPC da missão)'}` : null,
      vida, pocoes: contar(a.prog.mochila, 'pocao'), arma: `espada e cajado (troca entre os dois na luta; agora: ${a.modo === 'Magia' ? 'cajado' : 'espada'})`, // André 2026-11-18: ela dizia que não usa cajado
      sozinha: this.podeSairAmiga(a, j), naLista: this.ehAmigoAmiga(j),
      diariasDela: a.tarefas ? this.diariasTextoAmiga(a) : null, missaoJunto: a.ia.missaoJunto?.id === j.id,
      missaoDela: a.tarefas && missaoAtual(a.prog) ? `${missaoAtual(a.prog).nome}${a.prog.hist?.ac && etapaAtual(a.prog) ? ` (agora: ${etapaAtual(a.prog).txt})` : ''}` : null,
    };
  },
  // todos os campos de caça e chefes, curtinho (mesmo nome junta os níveis): "onde upar no 10?" tem resposta certa
  mapaAmiga() {
    if (this._mapaAmiga) return this._mapaAmiga;
    const g = new Map(), defs = this.cacas.map((c) => c.def);
    for (const c of defs.filter((c) => !c.boss)) { const k = c.nome.replace(/ \((.*)\)$/, ' em $1'); const v = g.get(k) || { n: [] }; v.n.push(c.nivel || 1); g.set(k, v); }
    const campos = [...g].sort((x, y) => Math.min(...x[1].n) - Math.min(...y[1].n)).map(([k, v]) => `${k} nv ${[...new Set(v.n)].sort((a, b) => a - b).join('/')}`).join('; ');
    const chefes = defs.filter((c) => c.boss).map((c) => `${c.nome} nv ${c.nivel}`).join('; ');
    return (this._mapaAmiga = `Campos (nível dos monstros): ${campos}. Clareiras ficam perto da vila inicial; Vael, Ilha do Meio e Aurora são outras terras (barco). Chefes do mundo: ${chefes}.`);
  },
  // dá para sair caçar sozinha agora? { ok, motivo } (fora do time, viva, no horário dela, com poção ou ouro para comprar)
  podeSairAmiga(a, j) {
    if (a.morto) return { ok: false, motivo: 'você caiu e está renascendo', fala: 'acabei de cair, tô renascendo' };
    if (a.time && a.time === j.time) return { ok: false, motivo: 'você está no time dele caçando junto', fala: 'tô no seu time, bora caçar junto' };
    if (a.ia.av && ['ir', 'cacar'].includes(a.ia.av.fase)) return { ok: false, motivo: 'você já está caçando', ja: true };
    // soldado do clã (André 2026-11-22: "ele só obedece minhas regras e acabou. Só se ele tiver sem vigor"): sem horário,
    // sem limite do dia, sem desculpa; só o vigor zerado
    // André 2026-11-26 ("carne crua vem dos mobs e não precisa de vigor"): caçar (grind, carne, couro...) não gasta nem pede
    // vigor; vigor é só das profissões, horta e transporte
    // regra única (André 2026-12-02): sem horário e sem desculpa de poção para nenhum bot; só a moral do dia para o grind
    // moral do dia: pedido do dono não tem trava (André 2026-12-02); ela vai, sabendo que a XP sozinha está baixa
    if (!moralDoDiaLigada() && this.grindAcabouAmiga(a)) return { ok: false, motivo: 'você já caçou o bastante hoje (só amanhã de novo; pode pescar, minerar ou ficar na vila)', fala: 'já farmei demais hoje, amanhã eu volto pro grind' };
    return { ok: true };
  },
  // ---------- missões (André 2026-11-16: "Dário e Cecília também façam missões... e as diárias também") ----------
  // História: vai até o NPC da missão e aceita (falaHistoria, a mesma do jogador); cada etapa: vai até o lugar dela
  // (alvoHistoria, o mesmo "Ir" do guia) e trabalha lá NPC_VIDA.missao.porEtapa s; aí a etapa passa (proximaEtapa) e, na
  // última, a missão é entregue com o prêmio e o que ela libera (concluirMissao). Até NPC_VIDA.missao.segPorDia s por dia
  // real (fora o grind). Enquanto não abre a região, ele não caça nem coleta lá (campoAmiga, lugarColetaAmiga).
  missaoHojeAmiga(a) { const dia = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); if (a.missaoDia?.dia !== dia) a.missaoDia = { dia, seg: 0 }; return a.missaoDia.seg; },
  // segundos de missão por dia: atrasado na história (a missão de agora pede bem menos que o nível dele), mais tempo até
  // alcançar (André 2026-11-17)
  limiteMissaoAmiga(a) {
    const MS = NPC_VIDA.missao, M = missaoAtual(a.prog), At = MS.atrasado;
    return M && At && (a.prog.nivel | 0) - M.nv >= At.niveis ? MS.segPorDia * At.x : MS.segPorDia;
  },
  querMissaoAmiga(a) {
    const MS = NPC_VIDA.missao, M = a.tarefas && this.modoLivreAmiga() && missaoAtual(a.prog);
    return !!M && M.nv <= (a.prog.nivel | 0) && this.missaoHojeAmiga(a) < this.limiteMissaoAmiga(a) && Math.random() < MS.chance;
  },
  missaoSozinhoAmiga(j, av, noite, voltar, dt) {
    const MS = NPC_VIDA.missao, M = missaoAtual(j.prog), h = j.prog.hist;
    if (noite || !M || M.nv > (j.prog.nivel | 0) || this.missaoHojeAmiga(j) >= this.limiteMissaoAmiga(j)) return voltar();
    if (dt > 0) j.missaoDia.seg += dt;
    if (!h?.ac) { // aceitar com o NPC da missão
      const n = (this.mapa.npcs || []).find((o) => o.id === M.npc); if (!n) return voltar();
      if (!this.chegouMissaoAmiga(j, n.x, n.z, dt)) return;
      j.ry = Math.atan2(n.x - j.x, n.z - j.z);
      if (!this.falaHistoria(j, n, () => {}, true)) return voltar();
      av.alvo = null; this.guardarAmiga(); return;
    }
    if (!av.alvo || av.e !== h.e || av.p !== h.p) { // etapa nova: para onde ir e quanto tempo leva
      const al = this.alvoHistoria(j);
      av.alvo = al ? { x: al.x, z: al.z } : { x: j.x, z: j.z }; av.e = h.e; av.p = h.p; av.ate = null;
    }
    if (av.ate == null) { if (!this.chegouMissaoAmiga(j, av.alvo.x, av.alvo.z, dt)) return; av.ate = this.tempo + MS.porEtapa * (0.6 + Math.random() * 0.8); }
    this.pararAmiga(j);
    if (this.tempo >= (av.golpe || 0)) { av.golpe = this.tempo + 1.4; j.acao = { nome: 'pouso', ts: 1 }; j.acaoSeq = (j.acaoSeq | 0) + 1; } // trabalhando na etapa
    if (this.tempo < av.ate) return;
    j.acao = null; const p0 = h.p;
    this.proximaEtapa(j);
    av.alvo = null;
    if (j.prog.hist.p !== p0) { this.guardarAmiga(); if (!this.querMissaoAmiga(j)) return voltar(); } // missão entregue
  },
  // ---------- contar a missão e aceitar ajuda (André 2026-11-21: "se eu perguntar eles me falem qual missão estão
  // fazendo e eu poder me oferecer pra ajudar") ----------
  // as diárias dela hoje, em texto: "faltam: Plante 4 árvores (2/4)..." ou "já fiz todas hoje"
  diariasTextoAmiga(a) {
    if (!this.temDiarias?.(a)) return '';
    const st = this.diariasDe(a), falta = DIARIAS.lista.filter((D) => (st.n[D.id] || 0) < D.n);
    return falta.length ? `falta: ${falta.map((D) => `${D.txt.toLowerCase()} (${st.n[D.id] || 0}/${D.n})`).join(', ')}` : 'já fiz todas hoje';
  },
  // a missão da história dela agora (nome e etapa) ou null
  missaoDelaAmiga(a) {
    const M = a.tarefas && missaoAtual(a.prog); if (!M) return null;
    const E = a.prog.hist?.ac && etapaAtual(a.prog), npc = (this.mapa.npcs || []).find((o) => o.id === M.npc);
    return { M, txt: `${M.nome}${E ? ` (agora: ${E.txt})` : npc ? ` (falta aceitar com ${npc.nome.split(',')[0]})` : ''}`, cedo: M.nv > (a.prog.nivel | 0) };
  },
  falaMissaoDelaAmiga(a) {
    const m = this.missaoDelaAmiga(a), di = this.diariasTextoAmiga(a);
    const mis = !m ? 'Missão da história eu já fiz todas.' : m.cedo ? `A próxima missão é ${m.M.nome}, mas pede nível ${m.M.nv}.` : `Tô na missão ${m.txt}.`;
    const junto = m && !m.cedo ? ' Quer me ajudar? É só falar "te ajudo na missão".' : '';
    return `${mis}${di ? ` Das diárias, ${di}.` : ''}${junto}`;
  },
  // ele se ofereceu: no time, ela já vai na frente até a etapa; fora, manda o convite (ela sempre topa ajuda na missão)
  ajudaMissaoAmiga(a, j) {
    const m = this.missaoDelaAmiga(a), noTime = !!(a.time && a.time === j.time), FA = this.AMIGA.falas;
    if (!m) return { ok: false, fala: `Valeu! Mas missão da história eu já fiz todas.${this.diariasTextoAmiga(a) ? ` Das diárias, ${this.diariasTextoAmiga(a)}.` : ''}` };
    if (m.cedo) return { ok: false, fala: `Valeu! Mas a próxima (${m.M.nome}) pede nível ${m.M.nv}, ainda não dá.` };
    if (a.morto) return { ok: false, fala: FA.caiu };
    if (j.morto) return { ok: false, fala: 'Levanta primeiro, aí a gente vai!' };
    if (!noTime && this.timeCheioAmiga(j)) return { ok: false, fala: FA.recusa.cheio };
    a.ia.missaoJunto = { id: j.id, ate: this.tempo + NPC_VIDA.missao.juntoSeg, p: null };
    a.ia.chamado = null; a.ia.vir = null; a.ia.plano = null;
    if (noTime) { this.alvoMissaoJuntoAmiga(a, j, true); return { ok: true, fala: `Bora! Missão ${m.txt}. Cola em mim!` }; }
    this.combinarAmiga(a);
    const mandou = this.convidarTimeAmiga(a, j, null);
    return { ok: true, fala: mandou ? `Opa, ajuda é sempre bem-vinda! Tô na missão ${m.txt}. Te mandei o time, aceita e cola em mim.` : `Fechou! Tô na missão ${m.txt}. Me chama no time que a gente vai.` };
  },
  // para onde a etapa de agora leva (o NPC para aceitar ou o lugar da etapa); muda de etapa: ela avisa e o app segue de novo
  alvoMissaoJuntoAmiga(a, dono, forca = false) {
    const MJ = a.ia.missaoJunto, h = a.prog.hist || {}, chave = `${h.p}.${h.ac ? h.e : 'ac'}`;
    if (!forca && MJ.p === chave && a.ia.seguido?.id === dono.id) return a.ia.seguido;
    const al = this.alvoHistoria(a); if (!al) return null;
    MJ.p = chave; MJ.fim = null;
    const c = { nome: al.nome || 'a missão', x: al.x, z: al.z, r: 6, missao: true };
    a.ia.seguido = { id: dono.id, c, chegou: false, ate: this.tempo + this.AMIGA.lidera.ate }; a.ia.viagemSeguida = null;
    this.evento({ t: 'seguir', para: dono.id, npc: a.id, nome: this.AMIGA.nome, lugar: nomeLugarAmiga(c.nome) });
    return a.ia.seguido;
  },
  // no time com quem se ofereceu: vai na frente até a etapa; lá, com ele perto, faz a etapa (mais rápido que sozinha) e
  // segue para a próxima até entregar a missão. true = cuidou do passo
  passoMissaoJuntoAmiga(j, dono, d, dt) {
    const ia = j.ia, MJ = ia.missaoJunto, MS = NPC_VIDA.missao, M = missaoAtual(j.prog);
    if (MJ.id !== dono.id || this.tempo > MJ.ate || !M || M.nv > (j.prog.nivel | 0)) { ia.missaoJunto = null; if (ia.seguido?.c?.missao) ia.seguido = null; return false; }
    const S = this.alvoMissaoJuntoAmiga(j, dono); if (!S) { ia.missaoJunto = null; return false; }
    S.ate = this.tempo + this.AMIGA.lidera.ate;
    if (!S.chegou) return this.levarAmiga(j, dono, S, d, dt);
    this.pararAmiga(j); j.montado = null;
    const h = j.prog.hist;
    if (!h?.ac) { // chegou no NPC: aceita a missão
      const n = (this.mapa.npcs || []).find((o) => o.id === M.npc);
      j.ry = n ? Math.atan2(n.x - j.x, n.z - j.z) : j.ry;
      if (!n || !this.falaHistoria(j, n, () => {}, true)) { ia.missaoJunto = null; ia.seguido = null; return false; }
      this.guardarAmiga(); return true;
    }
    if (d > this.AMIGA.lidera.espera) { j.ry = Math.atan2(dono.x - j.x, dono.z - j.z); return true; } // espera ele chegar
    if (MJ.fim == null) MJ.fim = this.tempo + MS.porEtapa * MS.junto * (0.6 + Math.random() * 0.8);
    if (this.tempo >= (MJ.golpe || 0)) { MJ.golpe = this.tempo + 1.4; j.acao = { nome: 'pouso', ts: 1 }; j.acaoSeq = (j.acaoSeq | 0) + 1; }
    if (this.tempo < MJ.fim) return true;
    j.acao = null; const p0 = h.p;
    this.proximaEtapa(j);
    if (j.prog.hist.p !== p0) { // missão entregue
      ia.missaoJunto = null; ia.seguido = null; this.guardarAmiga();
      this.dizerAmiga(`Missão entregue! Valeu demais pela ajuda, ${dono.nome}!`, true, dono.id);
      return true;
    }
    const E = etapaAtual(j.prog);
    if (E) this.dizerAmiga(`Feito! Agora: ${E.txt}. Bora!`, true, dono.id);
    this.alvoMissaoJuntoAmiga(j, dono, true);
    return true;
  },
  // vai até (x, z) pela estrada; outra terra sem barco ou preso: vale como chegou (faz a etapa por ali)
  chegouMissaoAmiga(j, x, z, dt) {
    if (j.ia.viagem?.bloqueio) { j.ia.viagem = null; return true; }
    return this.irLongeAmiga(j, x, z, dt);
  },
  // a diária que falta e que ele sabe fazer agora: 'plantar' | 'pescar' | 'lenha' | 'minerar' | null (caçar conta sozinho)
  diariaQueFaltaAmiga(j) {
    const op = this.diariasQueFaltamAmiga(j);
    return op.length && Math.random() < NPC_VIDA.diaria.chance ? sorteia(op) : null;
  },
  // as diárias que faltam e que ele sabe fazer agora (sem sorteio)
  diariasQueFaltamAmiga(j) {
    if (!j.tarefas || !this.modoLivreAmiga() || !this.temDiarias?.(j) || this.vigorLivreAmiga(j) < 1 || (j.ia.diariaFalhou || 0) > this.tempo) return [];
    const st = this.diariasDe(j), falta = (id) => { const D = DIARIAS.lista.find((x) => x.id === id); return D && (st.n[id] || 0) < D.n; };
    const tem = (f) => contar(j.prog.mochila, f) > 0;
    const op = [];
    if (falta('arvores') && (this.sementePlantioAmiga(j) || j.prog.ouro >= this.precoSementeAmiga() * 4)) op.push('plantar');
    if (falta('peixes') && tem('vara')) op.push('pescar');
    if (falta('coleta')) { if (tem('machado')) op.push('lenha'); else if (tem('picareta')) op.push('minerar'); }
    return op;
  },
  // tem missão da história (dentro do tempo do dia) ou diária para fazer agora?
  temTarefaAmiga(j) {
    const M = j.tarefas && this.modoLivreAmiga() && missaoAtual(j.prog);
    return (!!M && M.nv <= (j.prog.nivel | 0) && this.missaoHojeAmiga(j) < this.limiteMissaoAmiga(j)) || this.diariasQueFaltamAmiga(j).length > 0;
  },
  // ---------- Plantio do dia no Livre (PLANTIO_LIVRE, André 2026-12-01: "pra ver se a gente arboriza esse mapa") ----------
  // está mesmo no Livre? Bot sem clã (Cecília, líderes...) sempre; recruta (do jogador ou de clã bot) e membro fixo de
  // clã bot só sem ordem (fn Livre). Recruta do jogador que caiu no Livre por falta de vigor também conta (não planta sem vigor)
  livreDeFatoAmiga() { return this.modoLivreAmiga(); // regra única (2026-12-02): o mesmo Livre de todos (modoLivreAmiga)
  },
  // tem vigor para plantar? As 10 do dia são "sem exceção" (André 2026-12-01): usa o vigor dele, não só os 20% do Livre
  // (CLA.livreVigor); cada árvore gasta PLANTIO.vigor (1, André manteve 2026-12-01)
  vigorPlantioAmiga(j) { return !PLANTIO.vigor || vigorAgora(j.prog.vigor) >= PLANTIO.vigor; },
  // quantas ele já plantou hoje (dia de Brasília) nas áreas de plantio e quantas mudas dele ainda crescem
  plantioHojeAmiga(j) {
    const dono = j.conta || j.id, agora = this.agoraMs(), hoje = diaDiarias(agora); let hj = 0, mudas = 0;
    for (const P of this.plantadas?.values() || []) {
      if (P.dono !== dono || P.lote) continue;
      if (diaDiarias(P.quando) === hoje) hj++;
      if (agora < this.adultaEm(P)) mudas++;
    }
    return { hj, mudas };
  },
  // quantas árvores ainda faltam plantar hoje (exatamente PLANTIO_LIVRE.n por dia, sem teto de mudas; 0 = nada a fazer agora). Olha a cada PLANTIO_LIVRE.olhar s
  plantioDiaFaltaAmiga(j, fresco = false) {
    const ia = j.ia;
    if (!this.plantadas || !this.plantarArvore || j.time || j.morto || (ia.plantioFalhou || 0) > this.tempo) return 0;
    if (!fresco && this.tempo < (ia.plantioT || 0)) return ia.plantioFalta || 0;
    ia.plantioT = this.tempo + PLANTIO_LIVRE.olhar;
    let falta = 0;
    if (this.livreDeFatoAmiga() && this.vigorPlantioAmiga(j) && this.plantadasNasAreas() < PLANTIO.maxMundo) falta = Math.max(0, PLANTIO_LIVRE.n - this.plantioHojeAmiga(j).hj);
    return (ia.plantioFalta = falta);
  },
  // a semente: a da mochila; senão a do Baú do Clã (recruta); senão compra a mais barata com o ouro dele (pelo preço da Rosa)
  sementeDiaAmiga(j) {
    const L = PLANTIO_LIVRE.arvores, m = j.prog.mochila;
    const tem = L.find((s) => contar(m, 'semente_' + s) > 0); if (tem) return tem;
    const K = (this.AMIGA.recruta || this.AMIGA.clanpc || this.fixoClaNpc?.(this)) && this.claDoRecruta?.(this), B = K && this.bauDoCla?.(K);
    const doBau = B && L.find((s) => contar(B.itens, 'semente_' + s) > 0);
    if (doBau && guardar(m, { k: 'semente_' + doBau, n: 1 })) { tirar(B.itens, 'semente_' + doBau, 1); this.mexeuBau?.(B); return doBau; }
    const preco = (s) => precoLoja(LOJA.find((o) => o.k === 'semente_' + s), 1) || 10;
    const s = [...L].sort((a, b) => preco(a) - preco(b))[0];
    // "plantar as 10 por dia, sem exceção" (André 2026-12-01): sem ouro dele, a semente sai do cofre do clã (clã bot: do líder)
    // clã bot: do cofre do clã e, se faltar, da bolsa do líder (antes só a bolsa do líder, que fica vazia: ele põe o ouro no cofre)
    const meu = j.prog.ouro >= preco(s), doBot = !meu && K?.bot && K.E && (K.E.cofre | 0) + (K.corpo?.prog.ouro | 0) >= preco(s);
    const paga = meu ? j.prog : doBot ? 'bot' : K && !K.bot && K.c && (K.c.cofre | 0) >= preco(s) ? K.c : null;
    if (!paga || !guardar(m, { k: 'semente_' + s, n: 1 })) return null;
    if (paga === j.prog) j.prog.ouro -= preco(s);
    else if (paga === 'bot') { this.pagarCofreNpc(K.E, K.corpo, preco(s)); if (K.corpo) K.corpo.progSujo = true; }
    else { paga.cofre -= preco(s); this.logCla?.(K.c, `Semente de ${ARVORES_PLANTIO[s].nome.toLowerCase()} (${this.AMIGA.nome}, plantio do dia)`, -preco(s)); if (K.corpo) K.corpo.progSujo = true; }
    return s;
  },
  // vai até um quadrado livre de área de plantio (o mais perto de casa) e planta, uma a uma, até fechar a cota do dia
  plantarDiaAmiga(j, av, dt) {
    const ia = j.ia;
    const fim = (falhou) => {
      if (falhou) ia.plantioFalhou = this.tempo + PLANTIO_LIVRE.falhou;
      ia.plantioT = 0; if (j.coleta) this.pararColeta(j, null);
      if (av.n) this.evolucaoAmiga?.(j, 'diaria', `plantou ${av.n} árvore${av.n > 1 ? 's' : ''} do dia`);
      if (av.doLote) { ia.av = null; ia.fase = 'pensar'; ia.ate = this.tempo + 1; } else Object.assign(av, { fase: 'escolher', alvo: null });
      ia.viagem = null; this.guardarAmiga();
    };
    if (av.tentou > 15 || !this.vigorPlantioAmiga(j)) return fim(true);
    if (!av.alvo) {
      if (this.plantioDiaFaltaAmiga(j, true) <= 0) return fim(false);
      av.alvo = this.quadradoPlantioAmiga(j, (av.ruins ||= new Set()));
      if (!av.alvo) return fim(true);
      av.ate = this.tempo + 180;
    }
    // não chegou em 3 min (quadrado sem caminho): marca e procura outro, senão ficava andando para ele o dia todo
    if (this.tempo > (av.ate || Infinity)) { av.ruins.add(av.alvo.key); av.alvo = null; av.tentou++; ia.viagem = null; return; }
    if (!this.chegouMissaoAmiga(j, av.alvo.x, av.alvo.z, dt)) return;
    this.pararAmiga(j);
    const s = this.sementeDiaAmiga(j); if (!s) return fim(true);
    const n0 = this.plantadas.size; av.tentou++;
    this.plantarArvore(j.id, { s, x: av.alvo.x, z: av.alvo.z, q: true });
    if (this.plantadas.size > n0) av.n++; else av.ruins.add(av.alvo.key);
    av.alvo = null;
  },
  // fora do jogo (online = offline, André 2026-11-26): o recruta que ficou no Livre planta a cota de cada dia de Brasília
  // que passou fora (até CLA.fora.max), como se tivesse ido a pé: semente, vigor (do Livre), quadrado livre e limites
  // iguais. A muda leva a hora daquele dia (a de ontem já pode ter crescido). Devolve quantas plantou.
  plantioForaAmiga(ms) {
    const j = this.amiga; if (!j || !this.plantadas || !this.botarPlantada || !this.livreDeFatoAmiga() || !(ms > 0)) return 0;
    const agora = this.agoraMs(), t0 = agora - ms, dono = j.conta || j.id, ruins = new Set();
    let d = diaDiarias(t0), feitas = 0;
    for (let k = 0; k < 4; k++) {
      const meio = Math.min(agora, Math.max(t0, Date.parse(d + 'T15:00:00Z'))); // meio-dia de Brasília daquele dia
      let hj = 0;
      for (const P of this.plantadas.values()) if (P.dono === dono && !P.lote && diaDiarias(P.quando) === d) hj++;
      for (let falta = PLANTIO_LIVRE.n - hj; falta > 0; falta--) {
        if (!this.vigorPlantioAmiga(j) || this.plantadasNasAreas() >= PLANTIO.maxMundo) return feitas;
        const s = this.sementeDiaAmiga(j); if (!s) return feitas;
        const T = ARVORES_PLANTIO[s];
        let q = null;
        for (let n = 0; n < 30 && !q; n++) { const c = this.quadradoPlantioAmiga(j, ruins); if (!c) return feitas; ruins.add(c.key); if (this.quadradoArvoreLivre?.(c.i, c.k, !!T.grande)) q = c; }
        if (!q) return feitas;
        tirar(j.prog.mochila, 'semente_' + s, 1);
        const L = lugarNoQuadrado(q.i, q.k, !!T.grande), r2 = (v) => Math.round(v * 100) / 100;
        this.botarPlantada({ id: 'p' + this.plantioProx++, s, x: r2(L.x), z: r2(L.z), ry: r2(L.ry), sc: r2(L.sc * (T.s || 1)), dono, nome: j.nome, quando: meio });
        if (PLANTIO.vigor) j.prog.vigor = { v: Math.max(0, vigorAgora(j.prog.vigor) - PLANTIO.vigor), t: Date.now(), m: j.prog.vigor?.m || vigorMax(j.prog) };
        this.pontosProf?.(j, 'len', PLANTIO.len); this.ganharXP?.(j, PLANTIO.xp);
        feitas++;
      }
      if (d === diaDiarias(agora)) break;
      d = new Date(Date.parse(d + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
    }
    if (feitas) this.guardarAmiga?.();
    return feitas;
  },
  sementePlantioAmiga(j) { return NPC_VIDA.diaria.arvores.find((s) => contar(j.prog.mochila, 'semente_' + s) > 0) || null; },
  precoSementeAmiga() { const s = NPC_VIDA.diaria.arvores[0]; return precoLoja(LOJA.find((o) => o.k === 'semente_' + s), 1) || 10; },
  // um quadrado livre de área de plantio perto da casa dele (fora da névoa da história dele), ou null
  // (2026-12-07, desempenho do servidor: cada busca fazia key.split nos ~12 mil quadrados e passava ~12 mil vezes pela janela
  // do bot, ~5 ms; até 30 buscas por saída num passo só = picos de 150 ms. Agora os números já vêm separados, a distância vem
  // antes (a conta sem raiz só descarta quem nunca ficaria mais perto: quem passa tem a mesma distância de antes) e o mapa
  // dos quadrados plantados é lido uma vez. A mesma ordem: o mesmo quadrado de antes, empate inclusive)
  quadradoPlantioAmiga(j, ruins) {
    const M = this.moradiaAmiga(j), Q = PLANTIO.quadrado, RAIO = NPC_VIDA.diaria.raio, PQ = this.plantioQ, L = quadradosPlantioSeparados(); let melhor = null, md = Infinity;
    for (let n = 0; n < L.chaves.length; n++) {
      const i = L.i[n], k = L.k[n], x = i * Q + Q / 2, z = k * Q + Q / 2, dx = x - M.x, dz = z - M.z, lim = md < RAIO ? md : RAIO;
      if (dx * dx + dz * dz > lim * lim * 1.000000001) continue; // longe demais (d >= md ou d > raio)
      const key = L.chaves[n];
      if (PQ?.has(key) || ruins?.has(key)) continue;
      const d = Math.hypot(dx, dz);
      if (d >= md || d > RAIO) continue;
      if (j.tarefas && zonaFechadaEm(j.prog, x, z)) continue;
      if (this.ladoInimigoAmiga(j, x, z)) continue;
      if (lugarQueMataBot(this, j, x, z) || regiaoDesistidaBot(this, j, x, z)) continue; // onde ele acabou de cair na guerra (ou desistiu da região): não volta para o mesmo lugar (regra-bot.js)
      // base de clã em cima da área de plantio (André 2026-12-02: Dário com a diária de plantar rodando a base do André): ali
      // ninguém planta (plantarArvore recusa) e o quadrado pode estar atrás do muro; antes ele escolhia e ia, de novo e de novo
      if (naBaseCla(x, z)) continue;
      md = d; melhor = { key, i, k, ...lugarNoQuadrado(i, k) };
    }
    return melhor;
  },
  // planta as árvores da diária: compra semente na Rosa se não tem, vai até um quadrado livre e planta (o mesmo
  // plantarArvore do jogador: gasta vigor, conta a diária, cresce no mapa para todo mundo)
  plantarSozinhoAmiga(j, av, noite, voltar, dt) {
    const D = DIARIAS.lista.find((x) => x.id === 'arvores'), st = this.diariasDe(j);
    if (noite || !D || (st.n.arvores || 0) >= D.n || this.vigorLivreAmiga(j) < 1 || av.tentou > 12) {
      if (av.tentou > 12) j.ia.diariaFalhou = this.tempo + 3 * 3600; // não deu: tenta outra coisa por 3 h (antes meia hora: voltava logo para os mesmos quadrados)
      return voltar();
    }
    let s = this.sementePlantioAmiga(j);
    if (!s) { // passa na Rosa: o que falta da diária, pelo preço da loja
      const n = D.n - (st.n.arvores || 0), preco = this.precoSementeAmiga();
      if (j.prog.ouro < preco * n || !guardar(j.prog.mochila, { k: 'semente_' + NPC_VIDA.diaria.arvores[0], n })) { j.ia.diariaFalhou = this.tempo + 1800; return voltar(); }
      j.prog.ouro -= preco * n; s = NPC_VIDA.diaria.arvores[0];
    }
    // os quadrados que não deram ficam lembrados por 6 h (antes cada saída começava do zero e voltava aos mesmos quadrados
    // ruins perto de casa: 12 tentativas, meia hora parado, de novo; simulação de 40 dias, 2026-12-02) e o quadrado já vem
    // conferido (livre de árvore e pedra), como no plantio do dia
    if (!j.ia.plantRuins || this.tempo > (j.ia.plantRuinsAte || 0)) { j.ia.plantRuins = new Set(); j.ia.plantRuinsAte = this.tempo + 6 * 3600; }
    av.ruins = j.ia.plantRuins;
    if (!av.alvo) { for (let n = 0; n < 30 && !av.alvo; n++) { const c = this.quadradoPlantioAmiga(j, av.ruins); if (!c) break; if (this.quadradoArvoreLivre?.(c.i, c.k, !!ARVORES_PLANTIO[s]?.grande) ?? true) av.alvo = c; else av.ruins.add(c.key); }
      if (!av.alvo) { j.ia.diariaFalhou = this.tempo + 1800; return voltar(); } av.alvoT = this.tempo; }
    // quadrado que ele não alcança (água, morro, ilha): em 4 min sem chegar, desiste dele e tenta outro. Antes andava para
    // lá sem fim (simulação de 40 dias, 2026-12-02: líderes 118 h na fase "plantar" e o grind deles parou no dia 5)
    if (!this.chegouMissaoAmiga(j, av.alvo.x, av.alvo.z, dt)) { if (this.tempo - (av.alvoT ?? this.tempo) > 240) { av.ruins.add(av.alvo.key); av.alvo = null; av.tentou++; } return; }
    this.pararAmiga(j);
    const n0 = st.n.arvores || 0; av.tentou++;
    this.plantarArvore(j.id, { s, x: av.alvo.x, z: av.alvo.z, q: true });
    if ((this.diariasDe(j).n.arvores || 0) > n0) av.n++; else av.ruins.add(av.alvo.key);
    av.alvo = null; this.guardarAmiga();
  },
  // Dias em que ninguém jogou (André 2026-11-21: "as árvores do mundo não estão aumentando"): o NPC só tem corpo com
  // gente na sala, então nesses dias ele não plantava nem fazia diária. Ao voltar, cada dia inteiro que passou (até
  // NPC_VIDA.offline.maxDias) conta como feito: planta as 4 árvores da diária nas áreas de plantio perto de onde mora
  // (comprando a semente na Rosa, com a hora daquele dia, então já crescem), e recebe o prêmio dela e o da caça (o XP
  // da caça já vem do offlineAmiga). Mesmas travas do jogador: quadrado livre, longe de árvore e pedra, limite do mundo.
  diariasOfflineAmiga(j, desde) {
    if (!Number.isFinite(desde) || !this.plantarArvore || !this.temDiarias?.(j)) return 0;
    const hoje = diaDiarias(this.agoraMs()), D = DIARIAS.lista.find((x) => x.id === 'arvores'); if (!D) return 0;
    const dias = []; let d = diaDiarias(desde);
    for (let n = 0; d < hoje && n < 60; n++) { dias.push(d); d = new Date(Date.parse(d + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10); }
    const ult = dias.slice(-NPC_VIDA.offline.maxDias), st0 = j.prog.diarias;
    let plantou = 0;
    for (const dia of ult) {
      const ja = st0?.d === dia ? st0 : null, meta = Math.max(D.n, PLANTIO_LIVRE.n), falta = meta - Math.min(meta, ja?.n?.arvores || 0); // cota do dia (PLANTIO_LIVRE, André 2026-12-01)
      const pr = premioDiaria(j.prog.nivel), quando = Date.parse(dia + 'T18:00:00Z'), preco = this.precoSementeAmiga();
      let n = 0;
      for (const ruins = new Set(); n < falta && j.prog.ouro >= preco;) {
        if (this.plantadasNasAreas() >= PLANTIO.maxMundo) break;
        const q = this.quadradoPlantioAmiga(j, ruins); if (!q) break;
        ruins.add(q.key);
        if (this.pertoNaMata(q.x, q.z).some((o) => Math.hypot(o.x - q.x, o.z - q.z) < o.r + PLANTIO.folga)) continue;
        const s = sorteia(NPC_VIDA.diaria.arvores), T = ARVORES_PLANTIO[s]; if (!T || T.grande) continue;
        j.prog.ouro -= preco;
        this.botarPlantada({ id: 'p' + this.plantioProx++, s, x: Math.round(q.x * 100) / 100, z: Math.round(q.z * 100) / 100, ry: Math.round(q.ry * 100) / 100, sc: Math.round(q.sc * (T.s || 1) * 100) / 100, dono: j.conta || j.id, nome: j.nome, quando });
        n++;
      }
      plantou += n;
      const recebe = (id) => !(ja?.r || []).includes(id);
      if (n + (ja?.n?.arvores || 0) >= D.n && recebe('arvores')) { j.prog.ouro += pr.ouro; if (pr.xp) this.ganharXP(j, pr.xp); }
      if (recebe('monstros')) { j.prog.ouro += pr.ouro; if (pr.xp) this.ganharXP(j, pr.xp); } // caçou nesse dia (o offline)
    }
    if (ult.length) this.evolucaoAmiga?.(j, 'diaria', `${ult.length} dia(s) sem ninguém: ${plantou} árvore(s) plantada(s)`);
    return plantou;
  },
  // diárias (shared/diarias.js): caçando, pescando e coletando sozinho elas contam; na vila recebe o que terminou
  diariasAmiga(j) {
    if (!j.tarefas || !this.temDiarias?.(j)) return 0;
    const st = this.diariasDe(j); let n = 0;
    for (const D of DIARIAS.lista) if ((st.n[D.id] || 0) >= D.n && !st.r.includes(D.id)) { this.diaria(j.id, { acao: 'receber', id: D.id }); n++; }
    if (n) this.guardarAmiga();
    return n;
  },
  // ---------- limite de grind sozinho (André 2026-11-16) ----------
  // segundos caçando sozinha hoje (dia real que vira às 3h de Brasília); no time com alguém não conta
  grindHojeAmiga(a) { return grindDoDia(a).seg; }, // o dia de Brasília (vira à meia-noite): shared/regra-bot.js
  // recruta de clã bot (André 2026-11-23): no lugar dos 30 min, CLAS_NPC_ORDENS.horasDia de caça por dia real
  // moral nova (MORAL.nova, André 2026-11-26): o recruta de clã bot não tem cota; quem freia o grind é a moral (cai e a XP cai junto)
  // líder de clã bot (André 2026-12-01: "eles têm que grindar sim... 2 a 3 h, pra não disparar grindando 24 h; depois gastar o
  // labor em packs e tarefas"): CLAS_NPC_ORDENS.horasDia por dia, no lugar dos 30 min dos aventureiros
  // moral do dia (André 2026-12-02, regra única): todo bot para de grindar sozinho quando a moral do dia zera (3 h)
  // tem coleta para fazer no lugar do grind (moral baixa): ferramenta de alguma atividade e vigor acima do piso
  coletaLivreAmiga(j) { return this.vigorLivreAmiga(j) >= 1 && Object.values(this.AMIGA.atividades || {}).some((A) => contar(j.prog.mochila, A.ferramenta) > 0); },
  grindAcabouAmiga(a) { if (moralDoDiaLigada()) return a.ia?.funcao?.k !== 'grind' && moralBaixa(this, a); // ordem de grind (do dono ou do líder bot) segue; o líder bot troca a ordem com a moral baixa // moral baixa: troca de atividade (MORAL.dia.troca), não é trava
    const bot = (this.AMIGA.clanpc || this.fixoClaNpc?.(this)) && CLAS_NPC_ORDENS.ligado; if (bot && MORAL.ligado && MORAL.nova) return false; return this.grindHojeAmiga(a) >= (bot || this.liderClaBotAmiga() ? CLAS_NPC_ORDENS.horasDia * 3600 : NPC_VIDA.grind.segPorDia); },
  // a IA decidiu que ela vai caçar sozinha (ele pediu ou ela quis): sai agora; lugar = nome do campo que ela disse, se der
  sairCacarAmiga(a, j, lugar) {
    const v = this.podeSairAmiga(a, j); if (!v.ok) return v;
    const n = normAmiga(lugar || '').replace(/^(a|o|na|no|da|do|para|pra) /, ''), A = NPC_VIDA.aventura;
    const pedido = n.length >= 4 && this.cacas.map((x) => x.def).filter((x) => !x.boss && !x.tunel && (!x.raca || x.raca === (this.AMIGA.raca || 'chama')) && normAmiga(x.nome).includes(n)).sort((x, y) => (x.nivel || 1) - (y.nivel || 1));
    // o campo pedido no nível dela (o mais forte que ela aguenta); pesado demais: vai no campo dela e avisa
    const cabe = pedido && pedido.filter((x) => (x.nivel || 1) <= (a.prog.nivel | 0) + A.campoAcima - (a.licoes?.acima || 0));
    let c = cabe?.length ? cabe[cabe.length - 1] : null, forte = null;
    if (!c && pedido?.length) { forte = pedido[0].nome; c = this.campoAmiga(a); }
    if (a.ia.fase === 'trabalhar') { a.ia.fase = 'pensar'; a.acao = null; }
    a.ia.conversaAte = this.tempo + 2; a.ia.vir = null;
    const D = (A.cacar[0] + Math.random() * (A.cacar[1] - A.cacar[0])) * this.rotinaAmiga().caca;
    a.ia.av = c ? { fase: 'ir', c, coleta: null, ate: this.tempo + D, dur: D } : { fase: 'escolher' }; // dur: conta da chegada (passoSozinhoAmiga)
    if (!contar(a.prog.mochila, 'pocao')) this.pocoesAmiga(a); // passa na Rosa antes
    a.ia.viagem = null;
    return { ok: true, c, forte };
  },
  // a resposta: r = { assunto } (regras) ou { assunto: ação da IA, fala } (IA). Faz a ação e responde.
  respostaAmiga(id, r) {
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j || !this.podeAmiga(id) || !r) return;
    if (r.fala) r = { ...r, fala: generoFala(r.fala, this.AMIGA.genero || 'f') }; // a IA às vezes erra ("tô pronto" na Cecília)
    if (r.assunto !== 'time' && this.apeloAmiga(a, j)) r = { ...r, assunto: 'time', fala: '' }; // pediu com jeito depois do não: ela reconsidera
    // livre: passa a acompanhar quem falou; com outro amigo: conversa, mas ação só depois (André 2026-11-10)
    const mesmoTime = !!(a.time && a.time === j.time) && ['time', 'vir'].includes(r.assunto); // no time de todos: "bora pro time" e "vem cá" valem
    if (!this.trocarDonoAmiga(id) && !mesmoTime && ['time', 'pescar', 'minerar', 'lenha', 'pararAtividade', 'sairTime', 'vir', 'sim', 'nao', 'troca', 'presente', 'pedirItem', 'cacar', 'voltar', 'liderar', 'ajudarMissao', 'encomenda', 'pack'].includes(r.assunto)) return this.dizerAmiga(this.comOutroAmiga(), false, id);
    const F = this.AMIGA.chat.falas, FA = this.AMIGA.falas, ia = a.ia, noTime = !!(a.time && a.time === j.time);
    const perto = Math.hypot(a.x - j.x, a.z - j.z) < 6;
    // André 2026-11-17: "vamos fazer alguma coisa, escolhe aí", ela escolhe, e ele "bora pra isso aí mesmo": o que ela
    // sugeriu na fala (sugere da IA) vira um chamado dela, e o "bora" seguinte é aceitar esse chamado
    if (r.sugere && ['time', 'pescar', 'minerar', 'lenha'].includes(r.sugere) && ['conversa', 'nada'].includes(r.assunto) && !(r.sugere === 'time' && noTime)) {
      ia.chamado = { quer: r.sugere, ate: this.tempo + this.AMIGA.chat.chamar.espera, c: r.sugere === 'time' ? this.campoPorNomeAmiga(a, r.lugar) : null };
    }
    const chamado = ia.chamado && ia.chamado.ate > this.tempo ? ia.chamado : null;
    let fala = '';
    // "eu te sigo" / "vai na frente": ela já tinha chamado para pescar/minerar/lenha, é topar isso; no time, ela escolhe o
    // campo e vai na frente (como o botão Seguir); fora do time, escolhe o campo, manda o convite e leva ele (André 2026-11-19)
    if (r.assunto === 'liderar') {
      if (this.AMIGA.atividades[chamado?.quer]) return this.respostaAmiga(id, { ...r, assunto: chamado.quer });
      if (noTime && !a.morto && !j.morto && this.AMIGA.seguivel && this.AMIGA.lidera) { ia.chamado = null; return this.seguirAmiga(id, true, { c: chamado?.c, longe: true }); }
      r = { ...r, assunto: 'time', lidera: true, fala: '' }; // a fala sai daqui, com o lugar que ela escolheu (a da IA podia perguntar "pra onde?")
    }
    switch (r.assunto) {
      case 'time': {
        if (noTime) { fala = sorteia(FA.jaNoTime); break; }
        // soldado de outro líder (André 2026-11-25, o Dario topou depois do "por favor"): nem apelo, nem combinado, nem
        // chamado. Recusa com o motivo certo, e a fala é a do jogo (a da IA podia prometer o time)
        const fora = this.foraDoTimeAmiga(j);
        if (fora) {
          const apelo = this.apeloAmiga(a, j); // o "por favor" vira pedido de time uma vez por recusa, como no apelo de sempre
          ia.chamado = null; this.recusarTimeAmiga(a, j, fora); if (apelo) ia.apelou = ia.recusaAte;
          fala = this.falaRecusaAmiga(fora); r = { ...r, fala: '' }; break;
        }
        if (a.morto) { fala = FA.caiu; break; }
        // ela que chamou, já topou ou ele pediu para ir junto na caçada que ela já está fazendo (André 2026-11-17: "posso ir
        // com você? Ela: claro, vem"): aceita sem sorteio
        const cacando = this.AMIGA.convida && ia.av && ['ir', 'cacar'].includes(ia.av.fase) && !ia.av.coleta;
        const pediu = chamado?.quer === 'time' || this.combinouAmiga(a) || cacando || (r.lidera && !!chamado); // "te sigo" depois do chamado dela é topar
        // André 2026-11-17: "se eu pedisse tipo 'por favor, preciso da sua ajuda, é importante' ela reconsiderasse; mas se eu
        // só pedir de novo ela responde igual". Uma vez por recusa: sorteia de novo com bem mais chance (AMIGA.time.apelo)
        if (!pediu && (ia.recusaAte || 0) > this.tempo && this.apeloAmiga(a, j)) {
          const A = this.AMIGA.time.apelo, p = Math.min(A.max, this.vontadeAmiga(a, j).p + A.soma);
          ia.apelou = ia.recusaAte;
          if (this.semIaAmiga(a, j) || Math.random() >= p) { fala = sorteia(FA.apeloNao); break; }
          ia.recusaAte = 0; ia.humor = null;
          if (this.timeCheioAmiga(j)) { fala = FA.recusa.cheio; break; }
          ia.chamado = null; ia.vir = null; ia.plano = null;
          this.combinarAmiga(a); fala = sorteia(FA.apeloSim); break;
        }
        if (!pediu && (ia.recusaAte || 0) > this.tempo) { fala = FA.recusa.jaFalei; break; }
        const v = this.decisaoTimeAmiga(a, j);
        if (!pediu && !v.aceita) { this.recusarTimeAmiga(a, j, v.motivo); fala = FA.recusa[v.motivo] || FA.recusa.vontade; break; }
        // André 2026-11-13 ("como se fosse um jogador real"): pelo chat ela só topa; ele dá o time no botão (conviteTimeAmiga)
        if (this.timeCheioAmiga(j)) { fala = FA.recusa.cheio; break; }
        let campo = chamado?.c || (r.lugar && this.campoPorNomeAmiga(a, r.lugar)) || null;
        if (r.lidera && !campo) campo = this.campoAmiga(a) || this.campoJuntoAmiga(a, j); // "te sigo": ela escolhe para onde
        if (r.lidera && campo && this.fechadoParaAmiga(j, campo)) campo = this.campoJuntoAmiga(a, j);
        ia.chamado = null; ia.vir = null; ia.plano = null;
        this.combinarAmiga(a);
        const mandou = this.convidarTimeAmiga(a, j, campo);
        fala = mandou && r.lidera && campo && FA.liderar ? sorteia(FA.liderar).replace('{lugar}', nomeLugarAmiga(campo.nome)) : mandou ? sorteia(FA.timeConvidou) : sorteia(FA.timeCombinado);
        break;
      }
      case 'pescar': case 'minerar': case 'lenha': {
        if (a.morto) { fala = FA.caiu; break; }
        if (!noTime) {
          const fora = this.foraDoTimeAmiga(j); // pescar junto é entrar no time: soldado de outro líder recusa (André 2026-11-25)
          if (fora) { ia.chamado = null; this.recusarTimeAmiga(a, j, fora); fala = this.falaRecusaAmiga(fora); r = { ...r, fala: '' }; break; }
          const pediu = chamado?.quer === 'time' || chamado?.quer === r.assunto || this.combinouAmiga(a);
          if (!pediu && (ia.recusaAte || 0) > this.tempo) { fala = FA.recusa.jaFalei; break; }
          const v = this.decisaoTimeAmiga(a, j);
          if (!pediu && !v.aceita) { this.recusarTimeAmiga(a, j, v.motivo); fala = FA.recusa[v.motivo] || FA.recusa.vontade; break; }
          // fora do time: topa e combina; a coleta começa quando ele der o time (André 2026-11-13)
          if (this.timeCheioAmiga(j)) { fala = FA.recusa.cheio; break; }
          ia.chamado = null; ia.vir = null; ia.plano = r.assunto; this.combinarAmiga(a);
          fala = this.convidarTimeAmiga(a, j, null) ? sorteia(FA.timeConvidou) : sorteia(FA.timeCombinado);
          break;
        }
        this.gostoAmiga(j, r.assunto);
        if (ia.atividade && ia.atividade !== r.assunto) this.fimAtividadeAmiga(a, true);
        this.comecarAtividadeAmiga(a, r.assunto);
        ia.chamado = null; ia.vir = null; this.combinarAmiga(a);
        fala = sorteia(this.AMIGA.falasColeta.aceita).replace('{o}', this.AMIGA.atividades[r.assunto].nome) + (perto ? '' : ' Tô indo aí!');
        break;
      }
      case 'pararAtividade': fala = this.fimAtividadeAmiga(a, true) || this.AMIGA.falasColeta.fim; r = { ...r, fala: '' }; break;
      case 'sairTime':
        if (noTime) { ia.noTime = false; this.sairDoTime(a, `${this.AMIGA.nome} saiu do time`); ia.fase = 'pensar'; this.pocoesAmiga(a); fala = FA.voltou; }
        else fala = 'Ué, eu nem tô no seu time! Quer que eu entre?';
        break;
      case 'vir': {
        if (noTime || perto) { fala = sorteia(F.perto); break; }
        if (a.morto) { fala = FA.caiu; break; }
        // encomenda pronta pra ele: vem sempre, com tempo de atravessar o mapa (André 2026-11-21)
        if (this.encomendaProntaAmiga(a, j)) { this.levarEncomendaAmiga(a, j); fala = 'Tô indo aí levar sua encomenda!'; r = { ...r, fala: '' }; break; }
        const pediu = chamado && chamado.quer !== 'time';
        if (!pediu && !this.soldadoAmiga() && Math.random() >= Math.min(0.95, this.vontadeAmiga(a, j).p + 0.2)) { fala = sorteia(F.naoVir); break; }
        ia.vir = { ate: this.tempo + 120, longe: this.tempo + 4 }; ia.chamado = null; ia.conversaAte = 0;
        this.combinarAmiga(a); // topou vir: está disponível, então não recusa o time logo depois
        fala = sorteia(F.vir);
        break;
      }
      case 'sim':
        if (chamado?.quer === 'time') return this.respostaAmiga(id, { assunto: 'time', fala: r.fala });
        if (this.AMIGA.atividades[chamado?.quer]) return this.respostaAmiga(id, { assunto: chamado.quer, fala: r.fala }); // ela chamou para pescar/minerar/lenha
        if (chamado?.quer === 'ajuda') { ia.chamado = null; return this.respostaAmiga(id, { assunto: 'ajuda', fala: r.fala }); }
        ia.chamado = null; fala = chamado?.quer === 'vir' ? 'Oba! Te espero aqui na horta.' : sorteia(F.chamaRespostaSim);
        break;
      case 'nao': case 'naoAcao': ia.chamado = null; fala = sorteia(F.chamaRespostaNao); break; // naoAcao: "não vamos caçar" (André 2026-11-11)
      case 'ajuda':
        if (!a.pedido && Math.random() < this.AMIGA.equipInteresse.pedir && this.pecaFracaAmiga()) { fala = this.pedeEquipAmiga(); r = { ...r, fala: '' }; break; } // às vezes é a peça mais fraca
        // pedido novo agora: a IA não sabia dele e podia pedir outra coisa; vale a fala do jogo (André 2026-11-21, bots sinceros)
        if (!a.pedido && Math.random() < 0.7) { const p = sorteia(this.AMIGA.pedidos); a.pedido = { k: p.k, n: p.n }; this.guardarAmiga(); r = { ...r, fala: '' }; }
        fala = a.pedido ? sorteia(FA.pedido).replace('{item}', `${a.pedido.n} ${ITENS[a.pedido.k].nome.toLowerCase()}`) + ' Me entrega quando passar aqui!' : sorteia(FA.semPedido);
        break;
      case 'casa': { const L = this.loteDaAmiga(), pronta = L && this.AMIGA.casa.every((c) => L.pecas.some((o) => mesmaPeca(o, pecaDaCasa(L.def, c)))); fala = sorteia(pronta ? FA.pronta : FA.obra); break; }
      case 'troca': // "vem aqui que vou trocar" com a encomenda pronta e ela longe: vem até ele
        if (!a.troca && !perto && !a.morto && this.encomendaProntaAmiga(a, j)) { this.levarEncomendaAmiga(a, j); fala = 'Tô indo aí levar sua encomenda!'; r = { ...r, fala: '' }; break; }
        fala = a.troca ? sorteia(this.AMIGA.falasTroca.abre) : sorteia(this.AMIGA.falasTroca.topa); break; // só topa: a troca ele abre (André 2026-11-13)
      case 'presente': case 'pedirItem': { const ult = [...this.chatDeAmiga(j)].reverse().find((c) => c.de === 'ele'); fala = this.pedidoTrocaAmiga(r.assunto, ult?.texto || ''); r = { ...r, fala: '' }; break; }
      case 'equip': fala = this.falaEquipAmiga(); break;
      case 'barco': fala = this.barcoPedidoAmiga(a); r = { ...r, fala: '' }; break; // o que aconteceu de verdade, nunca a fala da IA
      // chat básico (sem IA) com resposta de verdade (André 2026-11-16): nível, onde upar, a missão dele
      case 'nivel': { const S = this.saberAmiga(a, j); fala = `Tô nível ${a.prog.nivel}, de ${S.arma}. E você tá no ${j.prog.nivel}, né?`; break; }
      case 'ondeUpar': { const S = this.saberAmiga(a, j); fala = S.camposDele ? `Pro seu nível: ${S.camposDele.split('; ').slice(0, 2).map((x) => x.replace(/,.*$/, ')')).join(' ou ')}.` : 'Sei não, pergunta na vila!'; break; }
      case 'missao': { const S = this.saberAmiga(a, j); fala = S.missaoDele ? `Sua missão: ${S.missaoDele}.` : !MISSOES_LIGA.historia ? 'Agora não tem missão nenhuma: as missões vão voltar de um jeito novo. Bora caçar!' : 'Acho que você já fez todas, monstro!'; break; }
      case 'missaoDela': fala = this.falaMissaoDelaAmiga(a); break; // André 2026-11-21: a missão e as diárias dela
      case 'ajudarMissao': { // André 2026-11-21: ele se oferece para ajudar na missão dela: ela leva ele até a etapa
        const v = this.ajudaMissaoAmiga(a, j);
        fala = v.fala; r = { ...r, fala: '' }; // a fala sai daqui (a da IA podia não bater com o que ela fez)
        break;
      }
      case 'amigo': { // "me adiciona?" pelo chat: o mesmo pedido de tocar nela (ela decide e avisa)
        this.pedidoAmizadeAmiga(id, true); return;
      }
      case 'pack': { // André 2026-11-21: pega o pack do chão, carrinho, navio, entrega (ouro pra ele), passa ou larga
        const ult = [...this.chatDeAmiga(j)].reverse().find((c) => c.de === 'ele');
        fala = this.packAmiga(a, j, ult?.texto || ''); r = { ...r, fala: '' };
        break;
      }
      case 'encomenda': { // André 2026-11-21: "minera ferro pra mim, eu compro": vai e coleta de verdade, ou diz por que não
        const ult = [...this.chatDeAmiga(j)].reverse().find((c) => c.de === 'ele');
        fala = this.encomendaAmiga(a, j, ult?.texto || ''); r = { ...r, fala: '' };
        break;
      }
      case 'cacar': { // André 2026-11-16: "vai lá caçar sozinha" agora é feito de verdade
        const v = this.sairCacarAmiga(a, j, r.lugar);
        if (!v.ok && v.semVigor) { fala = SEM_VIGOR; r = { ...r, fala: '' }; }
        else if (!v.ok) { fala = v.ja ? 'Já tô caçando, kkk. Depois te conto!' : `Agora não dá, ${v.fala}.`; r = { ...r, fala: v.ja ? r.fala : '' }; }
        else if (v.forte) { fala = `${v.forte} é pesado pra mim ainda, vou na ${v.c?.nome || 'clareira do meu nível'}. Depois te conto!`; r = { ...r, fala: '' }; }
        else fala = v.c ? `Partiu ${v.c.nome}! Depois te conto.` : 'Partiu caçar! Depois te conto como foi.';
        break;
      }
      case 'voltar': { // volta para a vila (ou para casa) e larga a caçada sozinha
        if (noTime) { fala = 'Tô no seu time! Se quiser que eu vá, me tira do time.'; r = { ...r, fala: '' }; break; }
        if (ia.av && ['ir', 'cacar', 'escolher'].includes(ia.av.fase)) { if (a.coleta) this.pararColeta(a, null); if (a.pesca) this.pararPesca(a, null); Object.assign(ia.av, { fase: 'voltar', c: null, coleta: null }); ia.viagem = null; }
        fala = 'Beleza, tô voltando pra vila.';
        break;
      }
      case 'horta': case 'dungeon': fala = sorteia(FA[r.assunto]); break;
      case 'fazendo': { const ag = this.contextoAmiga(id)?.fazendo || 'de boa por aqui'; fala = sorteia(F.fazendo).replace('{agora}', ag).replace('{Agora}', ag[0].toUpperCase() + ag.slice(1)); break; }
      default: fala = sorteia(F[r.assunto] || F.naoEntendi);
    }
    // a IA escreve a fala dela; a ação continua sendo decidida aqui (ela pode recusar mesmo que a IA queira aceitar)
    const recusou = (r.assunto === 'time' && !(a.time && a.time === j.time) && !this.combinouAmiga(a)) || (r.assunto === 'vir' && !ia.vir && !perto && !noTime);
    // a IA já sabia que ia recusar (humor na ficha) e escreveu a recusa do jeito dela: vale a fala dela
    if (r.fala && (!recusou || r.iaAssunto === 'conversa' || r.iaAssunto === 'nao')) fala = r.fala;
    // a IA prometeu fazer (ou disse que fez) algo que o jogo não fez: fala sincera no lugar (André 2026-11-21)
    if (r.fala && fala === r.fala && !ACOES_DE_VERDADE.has(r.assunto)) {
      const ult = [...this.chatDeAmiga(j)].reverse().find((c) => c.de === 'ele');
      if (ult && promessaSemAcaoAmiga(ult.texto, fala)) fala = sorteia(F.naoConsigo || ['Isso eu não consigo fazer por aqui, foi mal.']);
    }
    // o campo que ela ia levar está fechado para ele: avisa (se a IA já não avisou do jeito dela)
    if (ia.avisoFechado) { if (!/liber|n[eé]voa|miss[aã]o|n[aã]o d[aá] pra voc/i.test(fala)) fala = ia.avisoFechado; ia.avisoFechado = null; }
    this.dizerAmiga(fala, false, id);
  },
  // ---------- conversa por opções (André 2026-11-19: "vamos reduzir as expectativas e trabalhar com botões") ----------
  // As opções que fazem sentido agora para quem está falando (DIALOGO em dados.js): [{ id, t }]
  opcoesAmiga(id, menu = 'inicio') {
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j) return [];
    const D = DIALOGO, noTime = !!(a.time && a.time === j.time), av = a.ia.av, g = this.AMIGA.genero || 'f';
    const ok = { noTime, foraTime: !noTime, atividade: !!a.ia.atividade, pedido: !!a.pedido, semPedido: !a.pedido, caçando: !noTime && !!(av && ['ir', 'cacar', 'escolher'].includes(av.fase)) };
    return (Object.hasOwn(D.menus, menu) ? D.menus[menu] : D.menus.inicio).filter((k) => { const o = D.opcoes[k]; return o && (!o.quando || ok[o.quando]) && !(k === 'seguir' && !this.AMIGA.seguivel) && !(o.acao === 'time' && this.semTimeAmiga()); }).map((k) => ({ id: k, t: vozAmiga(D.opcoes[k].t, g) }));
  },
  // abriu a janela (acao 'menu') ou tocou numa opção (acao 'op', m.op, m.menu = o menu que estava na tela). De perto, ou de
  // qualquer lugar se estiver no time dele (tocando no nome no painel do time). A fala dele vai na janela com as próximas opções.
  opcaoAmiga(id, m) {
    const a = this.amiga, j = this.jogadores.get(id), D = DIALOGO, g = this.AMIGA.genero || 'f'; if (!a || !j) return;
    const noTime = () => !!(a.time && a.time === j.time), perto = Math.hypot(a.x - j.x, a.z - j.z) <= 4.5;
    if (!perto && !noTime()) return this.evento({ t: 'aviso', para: id, texto: `Chegue mais perto de ${this.AMIGA.nome}` });
    const manda = (texto, menu, extra = {}) => {
      if (texto) { texto = vozAmiga(texto, g); const c = this.chatDeAmiga(j); c.push({ de: 'ela', texto }); if (c.length > this.histAmiga()) c.shift(); this.registrarAmiga(a, j.conta, 'ela', texto); }
      this.evento({ t: 'fala', para: id, npc: this.AMIGA.id, quem: a.id, texto: texto || '', opcoes: menu ? this.opcoesAmiga(id, menu) : [], menu: menu || '', noTime: noTime(), amizade: this.amizadeAmiga(j), ...extra });
    };
    if (perto) a.ia.conversaAte = this.tempo + this.AMIGA.conversa; // de perto: para e conversa
    if (m.acao === 'menu') return manda(perto ? sorteia(this.AMIGA.falas.oi) : sorteia(D.falas.longe), 'inicio');
    const k = typeof m.op === 'string' && Object.hasOwn(D.opcoes, m.op) ? m.op : '', o = k ? D.opcoes[k] : null, menu = Object.hasOwn(D.menus, m.menu) ? m.menu : 'inicio';
    if (!o || o.app) return;
    if (!this.opcoesAmiga(id, menu).some((x) => x.id === k)) return manda('', menu); // a opção já não vale (saiu do time...): opções novas
    if (o.calado) return manda('', o.menu || menu); // navegar (Voltar, Ordens): sem fala
    this.ouvirAmiga(id, vozAmiga(o.t, g)); // o que ele "falou" fica no histórico e no registro do dia (revisão das 9h)
    let texto = '';
    if (o.menu) texto = sorteia(D.falas[o.menu] || D.falas.comandos);
    else if (o.ordem) {
      if (!noTime()) return manda('Ué, eu nem tô no seu time!', 'inicio');
      a.ia.ordem = o.ordem === 'livre' ? null : { tipo: o.ordem, ate: this.tempo + D.ordemDura };
      texto = sorteia(D.falas[o.ordem]);
    } else if (o.acao) {
      a.ia.capturaFala = [];
      try { this.conversaAmiga(id, { acao: o.acao, deLonge: true }); } finally { texto = a.ia.capturaFala.join(' '); a.ia.capturaFala = null; }
    } else if (o.a) {
      a.ia.captura = [];
      try { this.respostaAmiga(id, { assunto: o.a }); } finally { texto = a.ia.captura.join(' '); a.ia.captura = null; }
    }
    manda(texto || sorteia(this.AMIGA.chat.falas.naoEntendi), o.fecha ? '' : (o.menu || menu), o.fecha ? { fecha: true } : {});
  },
  // ---------- sem IA, desloga (André 2026-11-19: "estourou o limite, eles deslogam. E só voltam a logar quando o limite da IA
  // volta") ----------
  // O servidor marca this.iaAcabouAte (server/ia-amiga.js iaVoltaEm): acabaram o Gemini e o Groq. Os da Chama (Cecília e
  // Dario) dão uma desculpa (AMIGA.desculpas; de saco cheio quando a amizade está baixa ou ela vem de recusa) e saem do jogo
  // como um jogador: somem do mapa e da sala, ficam "fora" na lista. A Geada não tem IA e não sai.
  // líder de clã (Dario, Gael, Kael) nunca sai do jogo (André 2026-11-23: "esses nunca somem"; LIDERES_CLA)
  iaForaAmiga() { return IA_CONVERSA.ligada && IA_CONVERSA.quem.includes(this.AMIGA.id) && !(LIDERES_CLA.ligado && LIDERES_CLA.ids().includes(this.AMIGA.id)) && (this.iaAcabouAte || 0) > Date.now(); },
  passoLogAmiga() {
    const a = this.amiga;
    if (!a) { // fora: volta quando a IA volta e tem alguém de verdade na sala
      const F = this.amigaFora; if (!F || this.iaForaAmiga() || this.tempo < (F.chk || 0)) return !!F;
      F.chk = this.tempo + 10;
      const gente = [...this.jogadores.values()].filter((o) => !o.bot && !o.criando);
      if (!gente.length) return true;
      this.amigaFora = null;
      const falam = [...(this.amigaFalam || [])].filter((k) => this.jogadores.has(k));
      for (const k of falam.length ? falam : [gente[0].id]) this.amigaEntrar(k, true);
      this.avisarVirtuaisAmiga();
      return true;
    }
    const ia = a.ia;
    if (ia.saindoIa != null) {
      if (this.tempo < ia.saindoIa) return false; // a desculpa ainda está "digitando"
      this.passoChatAmiga(a); // o que ainda estava na fila sai agora
      if (ia.atividade) this.fimAtividadeAmiga(a, true);
      if (a.troca) this.fecharTroca(a.troca, `${this.AMIGA.nome} saiu do jogo`);
      if (a.time) this.sairDoTime(a, `${this.AMIGA.nome} saiu do jogo`);
      this.guardarAmiga();
      this.jogadores.delete(a.id);
      this.amiga = null; this.amigaDono = null;
      this.amigaFora = { t: this.tempo, chk: this.tempo + 30 };
      this.avisarVirtuaisAmiga();
      return true;
    }
    if (!this.iaForaAmiga() || this.tempo < (this.amigaChkIa || 0)) return false;
    // espalha a saída (os dois não saem no mesmo segundo) e não sai no meio de um golpe
    if (!ia.saiEm) ia.saiEm = this.tempo + 3 + Math.random() * 25;
    if (this.tempo < ia.saiEm || (this.emCombate(a) && this.tempo < ia.saiEm + 40)) return false;
    const dono = this.jogadores.get(this.amigaDono), D = this.AMIGA.desculpas || { normal: ["Preciso sair agora. Até mais!"] };
    const cheio = dono && (this.amizadeAmiga(dono) < 2 || (ia.recusaAte || 0) > this.tempo) && Math.random() < 0.6;
    if (dono) {
      if (a.time && a.time === dono.time) ia.viaTime = this.tempo + 30;
      this.dizerAmiga(sorteia(cheio && D.cheio?.length ? D.cheio : D.normal), true, dono.id);
    }
    ia.saindoIa = this.tempo + 4;
    return false;
  },
  // ---------- comando rápido do time (André 2026-11-19, COMANDOS_TIME em dados.js) ----------
  // deId mandou c ('espera' | 'segue' | 'ataca' | 'recua'). Quem está no mesmo time manda; ela obedece e responde no time.
  comandoAmiga(deId, c) {
    const a = this.amiga, de = this.jogadores.get(deId), C = COMANDOS_TIME; if (!a || !de || !Object.hasOwn(C.pedido, c)) return false;
    if (!a.time || a.time !== de.time) { this.dizerAmiga(sorteia(C.falas.fora), false, deId); return false; }
    let fala = C.falas[c];
    a.ia.packOrdem = null; // outro comando da barra desfaz a ordem de pack
    if (c === 'segue') { a.ia.ordem = null; a.ia.atividade = null; if (a.coleta) this.pararColeta(a, null); if (a.pesca) this.pararPesca(a, null); }
    else if (c === 'espera') a.ia.ordem = { tipo: 'espera', ate: this.tempo + C.dura.espera, x: a.x, z: a.z };
    else if (c === 'recua') a.ia.ordem = { tipo: 'recua', ate: this.tempo + C.dura.recua };
    else if (c === 'ataca') {
      const b = de.bateuEm && this.tempo - de.bateuEm.t < C.alvo ? de.bateuEm.id : null;
      const e = b != null && this.inimigosDe(a).find((x) => x.id === b && !x.morto);
      if (e) a.ia.ordem = { tipo: 'foco', ate: this.tempo + C.dura.ataca, alvo: e.id }; else fala = C.falas.semAlvo;
    }
    a.ia.viaTime = this.tempo + 30; // a resposta vai para o chat do time
    this.dizerAmiga(sorteia(fala), false, deId);
    return true;
  },
  // ---------- fala sozinho (André 2026-11-19: "um lance quase que de NPC natural"; sem IA) ----------
  // Reage ao que acontece de verdade com as falas prontas (REACOES em dados.js). No time vai para o chat do time; fora
  // dele só os grandes momentos (subiu, caiu, voltou) vão para o privado. Dois NPCs não reagem ao mesmo fato juntos.
  reagirAmiga(a, dono) {
    const R = REACOES, ia = a.ia, t = this.tempo; if (!R || !dono || dono.bot || dono.criando || ia.saindoIa != null || !this.ehAmigoAmiga(dono)) return; // já se despediu: não fala mais nada
    const r = (ia.reage ||= { t: -1e9, ult: {}, id: null, nv: null, meu: null, morto: false, vidaOk: true, vidaMinha: true, noite: null, chk: 0 });
    const noTime = !!(a.time && a.time === dono.time), nv = dono.prog.nivel | 0, meu = a.prog.nivel | 0;
    let ev = null;
    if (r.id !== dono.id) { if (t - (dono.entrouT ?? -1e9) < 90) ev = 'voltou'; r.id = dono.id; r.nv = nv; r.morto = !!dono.morto; } // acabou de entrar (ou relogou)
    if (r.nv != null && nv > r.nv) ev = 'subiu'; r.nv = nv;
    if (r.meu != null && meu > r.meu) ev ||= 'euSubi'; r.meu = meu;
    if (dono.morto && !r.morto) ev = 'caiu'; r.morto = !!dono.morto;
    if (noTime && !ev && t >= r.chk) {
      r.chk = t + 2;
      const baixa = !dono.morto && dono.vida < dono.vidaMax * 0.3; if (baixa && r.vidaOk) ev = 'vidaBaixa'; r.vidaOk = !baixa;
      const minha = a.vida >= a.vidaMax * 0.6; if (minha && !r.vidaMinha && !ev) ev = 'curou'; if (a.vida < a.vidaMax * 0.3) r.vidaMinha = false; else if (minha) r.vidaMinha = true;
      if (!ev && this.outraRaca) for (const o of this.jogadores.values()) if (o !== a && !o.morto && o.guerra && this.outraRaca(a, o) && Math.hypot(o.x - a.x, o.z - a.z) < 40) { ev = 'geada'; break; }
      if (!ev) for (const e of this.inimigos || []) if (!e.morto && !e.treino && (e.tipo === 'chefe' || TIPOS_INIMIGO[e.tipo]?.chefe) && Math.hypot(e.x - a.x, e.z - a.z) < 25) { ev = 'chefe'; break; }
      const noite = ehNoite(horaDoJogo(dono.prog.dia)); if (!ev && r.noite != null && noite !== r.noite) ev = noite ? 'noite' : 'dia'; r.noite = noite;
      if (!ev && t - Math.max(r.t, ia.ultimaFala || 0, a.ia.diario?.[dono.conta]?.ultima || 0) > R.cada.quieto) ev = 'quieto';
    }
    if (!ev || !R.falas[ev]) return;
    if (!['subiu', 'caiu'].includes(ev) && t - r.t < R.entre) return;
    if (t - (r.ult[ev] ?? -1e9) < (R.cada[ev] || 60)) return;
    if (!noTime && !['subiu', 'caiu', 'voltou', 'euSubi'].includes(ev)) return;
    if (ev === 'voltou' && (noTime || this.esperandoAmiga(a, dono) || Math.max(ia.ultimaFala || -1e9, ia.diario?.[dono.conta]?.ultima ?? -1e9) >= (dono.entrouT ?? 0))) return; // já se falaram desde que ele entrou
    const k = `${dono.id}:${ev}`, outro = REAGIU.get(k); // o outro NPC já reagiu a isso agorinha: deixa pra lá
    r.ult[ev] = t;
    if (outro != null && t - outro < 10 && t >= outro) return;
    if (ev === 'voltou' && Math.random() >= (REACOES.sozinha?.chanceVoltou ?? 1)) return; // André 2026-11-22: com 4 por raça, todos mandavam "voltou" no login; agora sorteia (uma vez só por login, r.ult já marcou)
    if (!['subiu', 'caiu'].includes(ev) && !this.vezDeFalarSozinha(dono)) return;
    REAGIU.set(k, t); r.t = t;
    if (noTime) ia.viaTime = t + 30; // no time: a fala vai para o chat do time
    this.dizerAmiga(sorteia(R.falas[ev]).replace('{nome}', dono.nome).replace('{nv}', String(ev === 'euSubi' ? meu : nv)), false, dono.id);
  },
  // manda a mensagem dela no chat privado depois de uns segundos (fila em ia.chatFila)
  dizerAmiga(texto, agora = false, para = null) {
    const a = this.amiga; if (!a || !texto) return;
    para ??= this.amigaDono; texto = vozAmiga(texto, this.AMIGA.genero || 'f');
    if (a.ia.captura) { a.ia.captura.push(texto); return; } // conversa por opções: a resposta vai na janela (opcaoAmiga)
    const [d0, d1] = this.AMIGA.chat.digitando, ultimo = (a.ia.chatFila || []).reduce((m, x) => Math.max(m, x.t), this.tempo);
    (a.ia.chatFila ||= []).push({ t: agora ? this.tempo : ultimo + d0 + Math.random() * (d1 - d0) + Math.min(2, texto.length / 60), texto: String(texto).slice(0, 300), para });
  },
  // a conversa do chat com cada amigo fica separada (a IA lê só a de quem está falando)
  chatDeAmiga(j) { const a = this.amiga, c = (a.ia.conversas ||= {}); return (c[j.conta] ||= (a.conversasSalvas?.[j.conta] || []).slice(-this.histAmiga())); },
  ultimaFalaAmiga(j) { const l = j ? this.chatDeAmiga(j) : []; for (let i = l.length - 1; i >= 0; i--) if (l[i].de === 'ela') return l[i].texto; return ''; },
  histAmiga() { return this.AMIGA.chat.historico || 12; },
  // ---------- registro do dia (André 2026-11-18: "eu vou ficar todo dia jogando conversa fora com o Dário ... e você vai
  // adicionando mais opções de resposta"): a conversa de cima guarda só as últimas falas (o fio da IA); este guarda o dia
  // inteiro, hoje e ontem (horário de Brasília), para a ronda das 9h ler tudo. Não vai para a IA.
  registrarAmiga(a, conta, de, texto, nome) {
    if (!a || conta == null) return;
    const R = this.AMIGA.chat.registro || { max: 600 }, dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const reg = (a.registro ||= {}); for (const d of Object.keys(reg)) if (d < new Date(Date.now() - 27 * 3600e3).toISOString().slice(0, 10)) delete reg[d];
    const l = ((reg[dia] ||= {})[conta] ||= []); // qual IA escreveu a fala dela (André 2026-11-19: a ronda das 9h ajusta o Gemini primeiro); sem marca = falas prontas
    const F = de === 'ela' && a.ia?.fonte && this.tempo - a.ia.fonte.t < 20 ? a.ia.fonte.ia : ''; if (F) a.ia.fonte = null;
    l.push({ de, texto: String(texto).slice(0, 300), h: new Date(Date.now() - 3 * 3600e3).toISOString().slice(11, 16), ...(nome ? { nome } : {}), ...(F ? { ia: F } : {}) });
    if (l.length > R.max) l.splice(0, l.length - R.max);
  },
  // a conversa recente de cada pessoa vai para o banco junto com ela (voltar ao jogo amanhã: ela lembra do fio)
  conversasParaSalvarAmiga(j) {
    const r = { ...(j.conversasSalvas || {}) }, n = this.histAmiga();
    for (const [k, l] of Object.entries(j.ia?.conversas || {})) if (Array.isArray(l) && l.length) r[k] = l.slice(-n).map((m) => ({ de: m.de, texto: String(m.texto).slice(0, 300), ...(m.nome ? { nome: m.nome } : {}) }));
    j.conversasSalvas = r; return r;
  },
  // ---------- memória (André 2026-11-10: ela aprende com o dia a dia, cada pessoa tem a sua história com ela) ----------
  // dica que quem ela acompanha ensinou (this.AMIGA.memoria.regras); undefined = o normal
  regraAmiga(campo) {
    const a = this.amiga, r = a?.regras?.[a.donoConta]; if (!r) return undefined;
    for (const [k, def] of Object.entries(this.AMIGA.memoria.regras)) if (r[k] && def[campo] !== undefined) return def[campo];
    return undefined;
  },
  gostoAmiga(j, k) { const a = this.amiga, g = ((a.gostos ||= {})[j.conta] ||= {}); g[k] = (g[k] | 0) + 1; },
  gostoTopoAmiga(j) {
    const g = this.amiga?.gostos?.[j.conta]; if (!g) return null;
    const [k, n] = Object.entries(g).sort((x, y) => y[1] - x[1])[0] || [];
    return n >= this.AMIGA.memoria.gostoMin && this.AMIGA.chat.falas.chamaGosto[k] ? k : null;
  },
  // conversas que terminaram (pausa sem mensagem, conversa longa ou a pessoa saiu): o servidor pede o diário à IA (aoDiarioAmiga)
  diarioAmiga(forcar = null) {
    const a = this.amiga, M = this.AMIGA.memoria; if (!a?.ia.diario) return;
    for (const [conta, d] of Object.entries(a.ia.diario)) {
      const pronto = d.novas >= M.minimo && (conta === forcar || d.novas >= M.cheia || this.tempo - d.ultima >= M.pausa);
      if (!pronto || d.pensando) continue;
      d.falas = 0;
      d.novas = 0; d.pensando = true;
      const dados = { amigo: this.AMIGA.id, nomeAmigo: this.AMIGA.nome, genero: this.AMIGA.genero || 'f', conta, nome: d.nome, memoria: [...(a.memorias?.[conta] || [])], fatos: [...(a.fatos?.[conta] || [])], regras: { ...(a.regras?.[conta] || {}) }, conversa: [...((a.ia.conversas || {})[conta] || [])] };
      if (!this.aoDiarioAmiga || !IA_CONVERSA.ligada || (d.id != null && this.jogadores.has(d.id) && !this.iaAmiga(d.id))) { d.pensando = false; continue; } // sem chave: sem IA, sem diário. IA desligada (André 2026-11-18): nunca chama a IA, nem depois que a pessoa sai (revisão 2026-11-19)
      this.aoDiarioAmiga(dados).then((r) => { d.pensando = false; if (r) this.anotarAmiga(conta, r); }, () => { d.pensando = false; });
    }
  },
  // r = { memorias: [texto], regras: { curaCedo: true } } (da IA): troca a lista dela sobre a pessoa e as dicas
  anotarAmiga(conta, r) {
    const M = this.AMIGA.memoria, L = this.loteDaAmiga(), salvo = this.npcSalvos?.get(this.AMIGA.id), a = this.amiga || salvo || L?.amiga; if (!a || !r) return; // ela já saiu da sala: grava no save dela (tabela mundo desde 2026-11-22; antes, o terreno)
    if (Array.isArray(r.memorias)) {
      const lista = r.memorias.filter(lembrancaBoa).map((t) => t.replace(/\s+/g, ' ').trim().slice(0, M.tamanho)).slice(0, M.max);
      if (lista.length) (a.memorias ||= {})[conta] = lista;
    }
    // fatos novos (André 2026-11-17): só somam; o mesmo fato (sem acento e caixa) não entra de novo; cheio sai o mais velho
    if (Array.isArray(r.fatos)) {
      const F = this.AMIGA.fatos, l = ((a.fatos ||= {})[conta] ||= []), chave = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
      const tem = new Set(l.map(chave));
      for (const t of r.fatos) { if (typeof t !== 'string') continue; const f = t.replace(/\s+/g, ' ').trim().slice(0, F.tamanho), k = chave(f); if (k.length < 4 || tem.has(k)) continue;
        // André 2026-11-17 (ronda): "ele está na missão desgrama" (gíria virou missão): fato de missão só com nome de missão de verdade
        if (/miss[aã]o|quest/i.test(f) && !HISTORIA.some((M) => k.includes(chave(M.nome)))) continue; tem.add(k); l.push(f); }
      if (l.length > F.max) l.splice(0, l.length - F.max);
    }
    if (r.regras && typeof r.regras === 'object') {
      const atual = ((a.regras ||= {})[conta] ||= {});
      for (const k of Object.keys(M.regras)) if (typeof r.regras[k] === 'boolean') { if (r.regras[k]) atual[k] = true; else delete atual[k]; }
    }
    if (this.amiga) this.guardarAmiga(); else if (salvo) (this.npcsMudados ||= new Set()).add(this.AMIGA.id); else if (L) this.lotesMudados.add(L.def.id);
  },
  // o André escreveu para ela (o servidor chama depois de entregar a mensagem dele)
  ouvirAmiga(id, texto) {
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j || !this.podeAmiga(id)) return;
    const c = this.chatDeAmiga(j); c.push({ de: 'ele', texto: String(texto).slice(0, 200) }); if (c.length > this.histAmiga()) c.shift();
    this.registrarAmiga(a, j.conta, 'ele', texto);
    const d = ((a.ia.diario ||= {})[j.conta] ||= { novas: 0, ultima: 0, id }); d.novas++; d.falas = (d.falas | 0) + 1; d.ultima = this.tempo; d.id = id; d.nome = j.nome;
    if (a.ia.espera) delete a.ia.espera[j.conta]; // ele respondeu: ela volta a puxar assunto quando quiser
  },
  // ---------- não insistir (André 2026-11-17: "Oi, vamos caçar, se eu não responder ela não manda mais mensagem até eu
  // falar com ela ou relogar; quando eu voltar, desculpa tava ocupado, ela continua normal") ----------
  // ia.espera[conta] = { id, t }: ela puxou conversa com essa pessoa e ainda não veio resposta. Relogar troca o id da
  // sessão e libera. Só quem tem AMIGA.naoInsiste (a Cecília); o Dario segue como antes.
  esperandoAmiga(a, j) {
    if (!this.AMIGA.naoInsiste || !a || !j) return false;
    const e = a.ia.espera?.[j.conta]; if (!e) return false;
    if (e.id !== j.id) { delete a.ia.espera[j.conta]; return false; } // relogou
    return true;
  },
  puxouAmiga(a, j) { if (this.AMIGA.naoInsiste && a && j) (a.ia.espera ||= {})[j.conta] = { id: j.id, t: this.tempo }; },
  passoChatAmiga(a) {
    const ia = a.ia, dono = this.jogadores.get(this.amigaDono); if (!dono) return;
    // as respostas na hora certa
    while (ia.chatFila?.length && ia.chatFila[0].t <= this.tempo) {
      const { texto, para } = ia.chatFila.shift(), quem = this.jogadores.get(para ?? this.amigaDono); if (!quem) continue;
      // falaram com ela no chat de time (André 2026-11-11): a resposta vai para o time todo, não para o privado
      const T = ia.viaTime > this.tempo && a.time && quem.time === a.time ? a.time : null;
      const msg = T ? { canal: 'time', c: this.AMIGA.conta, nome: this.AMIGA.nome, texto, hora: Date.now(), membros: this.contasDoTime(T) } : { canal: 'pm', c: this.AMIGA.conta, nome: this.AMIGA.nome, texto, hora: Date.now(), alvo: quem.conta, alvoNome: quem.nome };
      ia.ultimaFala = this.tempo;
      const c = this.chatDeAmiga(quem); c.push({ de: 'ela', texto }); if (c.length > this.histAmiga()) c.shift();
      this.registrarAmiga(a, quem.conta, 'ela', texto);
      // no time, os outros NPCs leem o que ela disse (André 2026-11-13: cada um respondia sem saber do outro)
      if (T) for (const x of this.amigosIa) if (x !== this && x.amiga && x.amiga.time === T && x.podeAmiga(quem.id)) { const h = x.chatDeAmiga(quem); h.push({ de: 'outro', nome: this.AMIGA.nome, texto }); if (h.length > x.histAmiga()) h.shift(); }
      if (this.aoChatAmiga) this.aoChatAmiga(msg); else this.receberChat(msg);
    }
    if (NPC_SOLDADO.ligado) return; // soldado não puxa assunto, não chama e não reage sozinho (André 2026-11-22)
    this.reagirAmiga(a, dono); // fala sozinho com as falas prontas (André 2026-11-19, sem IA)
    if (this.esperandoAmiga(a, dono)) return; // puxou conversa e ele não respondeu: fica quieta (naoInsiste)
    if (this.puxarAssuntoAmiga(a, dono)) return;
    // ela chama o André de vez em quando (longe, fora do time, viva, sem conversa esperando)
    const C = this.AMIGA.chat.chamar, sorte = ([x, y]) => x + Math.random() * (y - x);
    if (ia.chamaEm == null) ia.chamaEm = this.tempo + sorte(C.primeiro);
    if (this.tempo < ia.chamaEm) return;
    ia.chamaEm = this.tempo + sorte(C.entre);
    if (!this.ehAmigoAmiga(dono)) return; // só chama quem é amigo dela de verdade (André 2026-11-16)
    if (a.morto || a.time || ia.vir || (ia.chamado && ia.chamado.ate > this.tempo) || Math.hypot(a.x - dono.x, a.z - dono.z) < C.longe) return;
    if (dono.morto || dono.criando) return;
    if (!this.vezDeFalarSozinha(dono)) return; // outro NPC falou há pouco (André 2026-11-22)
    const g = this.gostoTopoAmiga(dono), M = this.AMIGA.memoria;
    // André 2026-11-17 ("mais variado"): nunca a mesma chamada duas vezes seguidas
    // ronda 2026-11-18: o servidor reinicia com cada atualização e ia.ultimaChama se perdia; ela mandava "Bora caçar de novo?"
    // duas vezes seguidas. Com naoInsiste (a Cecília), a última fala dela no chat com ele também conta
    if (this.AMIGA.naoInsiste && !ia.ultimaChama) ia.ultimaChama = this.ultimaFalaAmiga(dono);
    const lista = this.AMIGA.chat.falas.chama, livres = lista.length > 1 ? lista.filter((x) => x.texto !== ia.ultimaChama) : lista;
    const ch = g && Math.random() < M.gostoChance && this.AMIGA.chat.falas.chamaGosto[g] !== ia.ultimaChama ? { texto: this.AMIGA.chat.falas.chamaGosto[g], quer: g } : sorteia(livres); // o que vocês mais fazem juntos
    ia.chamado = { quer: ch.quer, ate: this.tempo + C.espera }; ia.ultimaChama = ch.texto;
    this.dizerAmiga(ch.texto, true);
    this.puxouAmiga(a, dono);
  },
  // ---------- a IA de quem conversa acabou no dia (André 2026-11-17: "ela dizer que não tá mais a fim no momento, que vai
  // descansar, que já jogou demais... pode continuar jogando solo, mas não aceita mais jogar comigo, só diz que tá meio ocupada")
  // Fica chat.semIa s (tempo de verdade) assim com essa pessoa: a primeira vez avisa; depois responde "tô ocupada" e recusa o time.
  // a última mensagem dele é um pedido sincero ("por favor", "preciso muito", "é importante") e ela recusou há pouco (e
  // ainda não reconsiderou essa recusa)
  apeloAmiga(a, j) {
    if (!a || !j || !((a.ia.recusaAte || 0) > this.tempo) || a.ia.apelou === a.ia.recusaAte || (a.ia.humor && a.ia.humor.conta !== j.conta)) return false;
    const ult = [...this.chatDeAmiga(j)].reverse().find((m) => m.de === 'ele'); if (!ult) return false;
    const t = ' ' + normAmiga(ult.texto) + ' ';
    return this.AMIGA.time.apelo.palavras.some((w) => t.includes(' ' + w + ' '));
  },
  semIaAmiga(a, j) { const t = a?.semIa?.[j?.conta]; return !!t && Date.now() < t; },
  cansouIaAmiga(id, regra = 'conversa') {
    const a = this.amiga, j = this.jogadores.get(id); if (!a || !j) return;
    if (regra === 'barco') return this.respostaAmiga(id, { assunto: 'barco' }); // o barquinho sai mesmo sem a IA (André 2026-11-21)
    const FA = this.AMIGA.falas, ja = this.semIaAmiga(a, j);
    if (!ja) (a.semIa ||= {})[j.conta] = Date.now() + (this.AMIGA.chat.semIa || 10800) * 1000;
    const pedido = ['time', 'vir', 'pescar', 'minerar', 'lenha', 'troca', 'cacar', 'sim'].includes(regra);
    this.dizerAmiga(!ja ? sorteia(FA.cansouIa) : pedido ? FA.recusa.ocupada : sorteia(FA.ocupadaIa), false, id);
  },
  // ---------- ela puxa assunto pela IA (André 2026-11-17: "ela mesmo reclamar de coisas, perguntar coisas pessoais pra mim
  // no meio da conversa"; "não quero que ela fique me pentelhando toda hora") ----------
  // Só a Cecília (AMIGA.puxaAssunto), só com quem tem a IA e é amigo dela, sem ninguém falar há chat.puxar.quieto s, e no
  // máximo uma vez a cada chat.puxar.entre s. Depois de ele subir de nível ou cair, comenta disso (evento). true = puxou.
  // André 2026-11-22 ("agora com 4 tá ficando chato qd eu logo todo mundo me mandando msg aleatória"): espera global entre as
  // falas por conta própria (voltou, puxar assunto, chamar) de TODOS os NPCs para o mesmo jogador. REACOES.sozinha.global s.
  vezDeFalarSozinha(dono, gravar = true) {
    const G = REACOES.sozinha?.global ?? 0, t = this.tempo, u = FALOU_SOZINHA.get(dono.id);
    if (u != null && t >= u && t - u < G) return false;
    if (gravar) FALOU_SOZINHA.set(dono.id, t);
    return true;
  },
  puxarAssuntoAmiga(a, dono) {
    const P = this.AMIGA.chat.puxar, ia = a.ia; if (!this.AMIGA.puxaAssunto || !P || !this.aoPuxarAmiga || this.esperandoAmiga(a, dono)) return false;
    if (!this.iaAmiga(dono.id) || !this.ehAmigoAmiga(dono) || dono.criando || this.semIaAmiga(a, dono)) return false;
    const sorte = ([x, y]) => x + Math.random() * (y - x), nv = dono.prog.nivel | 0;
    // o que aconteceu com ele (vira assunto)
    if (ia.nivelVisto != null && nv > ia.nivelVisto) ia.evento = { txt: `${dono.nome} acabou de subir para o nível ${nv}`, t: this.tempo + sorte(P.evento) };
    ia.nivelVisto = nv;
    if (dono.morto && !ia.viuMorto) ia.evento = { txt: `${dono.nome} acabou de morrer${dono.matouNome ? ` para ${dono.matouNome}` : ''}`, t: this.tempo + sorte(P.evento) };
    ia.viuMorto = !!dono.morto;
    if (ia.puxaEm == null) ia.puxaEm = this.tempo + sorte(P.entre) * 0.5;
    if (ia.pensandoPuxar || ia.chatFila?.length) return false;
    const d = a.ia.diario?.[dono.conta], quieto = this.tempo - Math.max(d?.ultima || 0, ia.ultimaFala || 0);
    const ev = ia.evento && this.tempo >= ia.evento.t && this.tempo - (ia.puxou || -1e9) >= P.eventoMin ? ia.evento : null;
    if (ia.evento && this.tempo - ia.evento.t > 600) ia.evento = null; // velho: perdeu a graça
    if (!ev && (this.tempo < ia.puxaEm || quieto < P.quieto)) return false;
    if (!this.vezDeFalarSozinha(dono)) { ia.puxaEm = this.tempo + 60; return false; } // outro NPC falou há pouco: tenta de novo daqui a 1 min
    ia.evento = null; ia.puxou = this.tempo; ia.puxaEm = this.tempo + sorte(P.entre);
    ia.chamaEm = Math.max(ia.chamaEm || 0, this.tempo + 600); // a chamada pronta não vem logo atrás
    ia.pensandoPuxar = true;
    this.puxouAmiga(a, dono); // agora espera ele responder (naoInsiste)
    Promise.resolve(this.aoPuxarAmiga(dono.id, ev?.txt || null, this)).finally(() => { ia.pensandoPuxar = false; });
    return true;
  },
  // indo até o André: perto anda/corre; longe vem de lobo pela estrada (longeAmiga), como no time
  virAmiga(j, dono, dt) {
    const ia = j.ia, v = ia.vir, d = Math.hypot(dono.x - j.x, dono.z - j.z);
    if (this.tempo > v.ate || dono.morto) { ia.vir = null; ia.viagem = null; j.montado = null; this.pararAmiga(j); ia.fase = 'pensar'; return false; }
    if (d < 2.8) {
      ia.vir = null; this.pararAmiga(j); ia.fase = 'pensar'; ia.viu = true;
      ia.conversaAte = this.tempo + this.AMIGA.conversa; j.ry = Math.atan2(dono.x - j.x, dono.z - j.z);
      const enc = this.encomendaProntaAmiga(j, dono);
      if (enc) { ia.conversaAte = this.tempo + 20; this.dizerAmiga(this.falaEncAmiga(sorteia(ENCOMENDA.falas.chegou), enc, j)); return true; } // trouxe a encomenda: espera ele abrir a troca
      this.dizerAmiga(sorteia(this.AMIGA.chat.falas.chegou) + ' ' + sorteia(this.AMIGA.chat.falas.chegouPergunta));
      ia.chamado = { quer: 'time', ate: this.tempo + this.AMIGA.chat.chamar.espera }; // "bora"/"sim"/Time agora entram sem sorteio
      this.combinarAmiga(j);
      return true;
    }
    // longe: monta no lobo e vem pela estrada (André 2026-11-10: antes, muito longe, ela aparecia do lado dele)
    ia.fase = 'vir';
    this.cavernaAmiga(j, dono, dt);
    if (this.longeAmiga(j, dono, d, dt)) return true;
    if (j.montado) j.montado = null; // perto: desce do lobo e chega a pé
    this.irDireto(j, dono.x, dono.z, d > 5);
    return true;
  },
  // ---------- fase 3: mochila, ouro e troca (André 2026-11-09) ----------
  // arruma a mochila: veste a peça melhor, guarda o que serve e vende o resto (ela passa na Rosa: preço normal de venda)
  // ---------- equipamento (André 2026-11-10: ela liga para as peças, pede a mais fraca e veste a melhor que ganhar) ----------
  notaEquipAmiga(it) { return it ? it.r * 100 + (it.e || 0) * 10 - (it.d || 0) : -1; },
  listaEquipAmiga() {
    const e = this.amiga?.prog.equip || {};
    return Object.entries(e).filter(([, it]) => it).map(([, it]) => nomeDoItem(it)).join(', '); // com o cajado: ela usa os dois (André 2026-11-18)
  },
  // a peça mais fraca dela (que ainda dá para melhorar): { l, it }
  pecaFracaAmiga() {
    const e = this.amiga?.prog.equip || {}; let f = null;
    for (const [l, it] of Object.entries(e)) if (it && (it.r | 0) < this.AMIGA.equipInteresse.rarMax && (!f || this.notaEquipAmiga(it) < this.notaEquipAmiga(f.it))) f = { l, it };
    return f;
  },
  falaEquipAmiga() { const f = this.pecaFracaAmiga(); return this.AMIGA.falasEquip.lista.replace('{lista}', this.listaEquipAmiga() || 'nada').replace('{fraca}', f ? nomeDoItem(f.it) : 'nenhuma, tô bem equipada'); },
  pedeEquipAmiga() {
    const f = this.pecaFracaAmiga();
    return sorteia(this.AMIGA.falasEquip.pede).replace('{meu}', `minha peça ${nomeDoItem(f.it)}`);
  },
  // peça que ela usaria no lugar da dela (melhor e que ela consegue vestir)
  melhorPecaAmiga(it) {
    const p = this.amiga?.prog; if (!p || !it || !ehEquip(it.k)) return false;
    const l = ITENS[it.k].lugar;
    return Object.hasOwn(p.equip, l) && reforcoOk(it, p.atr) && this.notaEquipAmiga(it) > this.notaEquipAmiga(p.equip[l]);
  },
  // veste na hora o que for melhor na mochila (depois da troca); devolve os nomes
  vestirMelhorAmiga(j) {
    const p = j.prog, vestiu = [];
    for (let i = 0; i < p.mochila.length; i++) {
      const it = itemValido(p.mochila[i]); if (!it || !this.melhorPecaAmiga(it)) continue;
      this.item(j.id, { acao: 'equipar', i }); vestiu.push(nomeDoItem(it));
    }
    return vestiu;
  },
  arrumarMochilaAmiga(j, manter, tudo) { // manter: Set que não vende (Esvaziar bags: o que o clã usa e não coube no baú); tudo: não guarda para o leilão
    // líder de clã bot sem carrinho (André 2026-12-02: "até eles terem um carrinho, eles deveriam vender tudo... que não for
    // material de usar carrinho... uma boa parte eles vendem para NPC... e a outra parte eles jogam na Action House"): guarda
    // só o material do carrinho; de cada pilha de recurso até a metade vai ao leilão (quando tem pouco anúncio dele) e o resto à loja
    const semCarro = guardaLiderSemCarrinho(this, j); // tarefa de líder (shared/regra-bot.js)
    if (semCarro) { tudo = true; this.leilaoMetadeAmiga(j); }
    const p = j.prog, nota = (it) => (it ? it.r * 100 + (it.e || 0) * 10 - (it.d || 0) : -1);
    for (let i = 0; i < p.mochila.length; i++) {
      const it = itemValido(p.mochila[i]); if (!it || !ehEquip(it.k)) continue;
      const l = ITENS[it.k].lugar;
      if (!Object.hasOwn(p.equip, l) || !reforcoOk(it, p.atr)) continue;
      if (nota(it) > nota(p.equip[l])) this.item(j.id, { acao: 'equipar', i }); // a peça velha volta pra mochila e é vendida abaixo
    }
    if (this.melhoraEquipAmiga(j)) this.destruirSobraAmiga(j); // Rara que sobra vira catalisador (André 2026-11-30, opção A)
    const enc = j.ia?.encomenda, daEnc = (it) => enc && (enc.item === 'peixe' ? ITENS[it.k]?.peixe : it.k === enc.item); // encomenda: não vende
    // André 2026-11-21 (bots no leilão, shared/leilao-bots.js): antes da loja, olha o leilão (na hora dele) e guarda o que
    // vale anunciar (peça Rara+, Tomo, material) enquanto houver espaço na mochila
    this.leilaoTalvezAmiga?.(j);
    const livresL = p.mochila.filter((o) => !o).length;
    // material do barquinho (lenha e couro) fica enquanto ele não tem barquinho (André 2026-11-26: junta para atravessar)
    const semBarco = contar(j.prog.mochila, 'barquinho') < 1, CB = FERRAMENTAS_FAZENDA.barquinho.custo;
    const fica = semCarro ? semCarro : semBarco ? { ...CB } : {}; // quanto ainda guarda de cada um (o que passa vai para a loja como antes)
    if (!semCarro && this.melhoraEquipAmiga(j)) for (const [k, n] of Object.entries(this.guardaEvoluirAmiga(j))) fica[k] = Math.max(fica[k] || 0, n); // material da próxima evolução
    if (!semCarro) for (const [k, n] of Object.entries(guardaLiderPack(this, j) || {})) fica[k] = Math.max(fica[k] || 0, n); // líder com carrinho: o material de pack que ele mesmo caçou (regra-bot.js)
    for (const [k, n] of Object.entries(guardaPasseBot(this, this, j))) fica[k] = Math.max(fica[k] || 0, n); // material dos passes das dungeons do nível dele (clã bot, André 2026-12-22: "tudo que é para passe eles vão guardar")
    // Tecido dos Imps para reforçar a armadura (1 a 4 por tentativa): não vende enquanto tiver peça de armadura para subir (André 2026-12-01: "equipamento todo +1")
    if (!semCarro && this.melhoraEquipAmiga(j)) { const mr = LUGARES.map((l) => p.equip[l]).filter((it) => it && ehEquip(it.k) && (it.e | 0) < Math.min(reforcoMax(it), NPC_VIDA.reforco.max)).map(materialReforco).filter(Boolean); for (const m of mr) fica[m.k] = Math.max(fica[m.k] || 0, m.n * NPC_VIDA.reforco.guardaTecido); }
    // pedidos do dono (couro, lenha...): guarda só a quantidade pedida; o que passa disso vende (André 2026-11-29: couro eterno)
    const ped = {}; if (!semCarro) for (const o of this.AMIGA.pedidos) ped[o.k] = (ped[o.k] || 0) + o.n;
    const guarda = (it) => manter?.has(it.k) || daEnc(it) || it.cad || it.k === 'pocao' || it.k.startsWith('semente_') || this.guardaPedidoAmiga(ped, it) || !!FERRAMENTAS_FAZENDA[it.k] || (!!ITENS[it.k].catalisador && this.melhoraEquipAmiga(j)) || (!tudo && !!this.guardaLeilaoAmiga?.(j, it, livresL)); // ferramenta (picareta, machado, vara...) nunca vai para a loja (André 2026-11-24: "tô achando que ele tá vendendo a picareta")
    let ouro = 0, vendeu = 0; const cotaComida = {};
    for (let i = 0; i < p.mochila.length; i++) {
      const it = itemValido(p.mochila[i]); if (!it) continue;
      if (it.k === 'tomo') { this.item(j.id, { acao: 'usar', i }); if (!p.mochila[i]) continue; } // tomo de espada que ela pode ler
      if (it.k === 'pocao' && it.n > this.AMIGA.mochila.pocoes) { const n = it.n - this.AMIGA.mochila.pocoes; ouro += precoVenda(it) * n; p.mochila[i].n -= n; vendeu++; continue; }
      if (ped[it.k] > 0 && (it.n || 1) > ped[it.k] && !manter?.has(it.k) && !daEnc(it) && !it.cad) { // pilha maior que o pedido: guarda o pedido, vende o resto
        const k = ped[it.k], n = (it.n || 1) - k; ped[it.k] = 0; ouro += precoVenda(it) * n; p.mochila[i].n = k; vendeu++; continue;
      }
      if ((ITENS[it.k].comida || this.AMIGA.plantas.includes(it.k)) && !manter?.has(it.k) && !daEnc(it) && !it.cad) { // comida e planta: guarda só o teto de cada (regra-bot.js comidaGuardaBot), o resto vai para a loja
        const f = (cotaComida[it.k] ??= comidaGuardaBot(it.k)), k = Math.min(f, it.n || 1), n = (it.n || 1) - k; cotaComida[it.k] = f - k;
        if (n > 0) { ouro += precoVenda(it) * n; if (k > 0) p.mochila[i].n = k; else p.mochila[i] = null; vendeu++; }
        continue;
      }
      if (guarda(it) || ITENS[it.k].usar?.veiculo) continue;
      if (fica[it.k] > 0) { const k = Math.min(fica[it.k], it.n || 1); fica[it.k] -= k; const n = (it.n || 1) - k; if (n > 0) { ouro += precoVenda(it) * n; p.mochila[i].n = k; vendeu++; } continue; }
      ouro += precoVenda(it) * (it.n || 1); p.mochila[i] = null; vendeu++;
    }
    if (vendeu) { p.ouro += ouro; this.aplicarStatus(j); }
    this.tituloAmiga(j);
    this.guardarAmiga();
    return { vendeu, ouro };
  },
  // líder sem carrinho: de cada pilha de recurso (fora o material do carrinho), até a metade vai ao leilão, se ainda tem pouco
  // anúncio daquele item e vaga; a outra metade (ou tudo, sem vaga) vai à loja em arrumarMochilaAmiga
  leilaoMetadeAmiga(j) {
    const Lei = this.leilao, conta = this.AMIGA.conta, p = j.prog, agora = Date.now(), CC = FERRAMENTAS_FAZENDA.carrinho.custo;
    if (!Lei || conta == null) return;
    for (let i = 0; i < p.mochila.length; i++) {
      const it = itemValido(p.mochila[i]); if (!it || ehEquip(it.k) || it.cad || CC[it.k] || FERRAMENTAS_FAZENDA[it.k] || it.k === 'pocao' || it.k.startsWith('semente_') || ITENS[it.k]?.comida) continue;
      const n = Math.floor((it.n || 1) / 2); if (n < 1 || !(ITENS[it.k]?.venda > 0)) continue;
      if (Lei.anunciosDe(it.k, agora) >= LEILAO_BOT.pouco || Lei.meus(conta).length >= LEILAO_BOT.maxAnuncios) continue;
      const total = Math.max(1, Math.round(Lei.precoMercado({ k: it.k, n: 1 }, agora) * 1.05 * n)), taxa = Lei.taxaAnuncio(total);
      if ((p.ouro | 0) < taxa || typeof Lei.anunciar(conta, this.AMIGA.nome, { k: it.k, n }, total, LEILAO_BOT.horas, agora) === 'string') continue;
      p.ouro -= taxa; p.mochila[i] = { ...p.mochila[i], n: (it.n || 1) - n }; this.aoLeilao?.(Lei);
    }
  },
  guardaPedidoAmiga(ped, it) { // guarda até a quantidade pedida de cada item (ped[k] vai descendo)
    if (!(ped[it.k] > 0)) return false;
    ped[it.k] -= it.n || 1; return true;
  },
  // usa o melhor título que ganhou (André 2026-11-24: "quero que eles usem título também"): farmando, o da profissão do
  // farm; senão o de luta mais forte (dano e crítico valem mais, depois defesa e vida, depois XP e ouro)
  tituloAmiga(j) {
    const p = j.prog, tem = (p.tit?.tem || []).filter((id) => TITULOS[id]); if (!tem.length) return;
    const ia = j.ia, at = ia?.av?.coleta || (ia?.levar && ENCOMENDA.recursos[ia.levar.r]?.coleta), prof = { minerar: 'min', lenha: 'len', pescar: 'pes' }[at];
    const peso = { dano: 3, critico: 3, defesa: 2, vida: 2, xp: 1, ouro: 1 };
    const nota = (id) => { const T = TITULOS[id]; if (T.cond?.prof) return T.cond.prof === prof ? 100 + (T.r | 0) : -1; return Object.entries(T.b || {}).reduce((s, [k, v]) => s + (peso[k] || 0.5) * v, 0) * 100 + (T.r | 0) * 0.01; };
    const melhor = tem.reduce((m, id) => (nota(id) > nota(m) ? id : m), tem[0]);
    if (nota(melhor) < 0 || p.tit.uso === melhor) return;
    p.tit.uso = melhor; this.aplicarStatus(j); j.progSujo = true;
  },
  // o dono quer trocar: abre a janela normal de troca. true = abriu; senão a fala do porquê
  abrirTrocaAmiga(dono) {
    const a = this.amiga, F = this.AMIGA.falasTroca;
    if (!a || !dono || !this.trocarDonoAmiga(dono.id)) return a && this.podeAmiga(dono?.id) ? this.comOutroAmiga() : F.ocupada;
    if (a.troca && a.troca === dono.troca) return true;
    if (a.morto || a.troca || dono.troca || dono.morto || dono.criando || this.emCombate(a) || this.emCombate(dono)) return F.ocupada;
    if (Math.hypot(a.x - dono.x, a.z - dono.z) > this.AMIGA.troca.longe) return F.longe;
    this.pararAmiga(a);
    Object.assign(a.ia, { trocaT: this.tempo + this.AMIGA.troca.pensar, trocaPresente: false, trocaDisse: '' });
    this.abrirTroca(dono, a);
    for (const r of a.ia.reserva || []) { const i = a.prog.mochila.findIndex((o) => o?.k === r.k && !o.cad); if (i >= 0) this.troca(a.id, { acao: 'por', i, n: Math.min(r.n, a.prog.mochila[i].n || 1) }); }
    a.ia.reserva = null; // o que ela ofereceu no chat já vai pra mesa
    const enc = this.encomendaProntaAmiga(a, dono); // a encomenda dele vai pra mesa (André 2026-11-21)
    if (enc) {
      let falta = Math.min(enc.tem, contarRec(a.prog.mochila, enc.item));
      for (let i = 0; i < a.prog.mochila.length && falta > 0; i++) {
        const o = a.prog.mochila[i]; if (!o || o.cad || !(enc.item === 'peixe' ? ITENS[o.k]?.peixe : o.k === enc.item)) continue;
        const n = Math.min(falta, o.n || 1); this.troca(a.id, { acao: 'por', i, n }); falta -= n;
      }
      this.falarAmiga(this.falaEncAmiga(ENCOMENDA.falas.naMesa, enc, a));
    }
    return true;
  },
  // o servidor mexeu na troca dela (enviarTroca): pensa de novo daqui a pouco
  mexeuTrocaAmiga() { const a = this.amiga; if (a?.troca && a.ia.trocaT == null) a.ia.trocaT = this.tempo + this.AMIGA.troca.pensar; },
  // valor de venda do que está na mesa (itens) de um lado
  valorMesa(of) { return of.itens.reduce((s, e) => { const it = itemValido(JSON.parse(e.chave)); return s + (it ? precoVenda(it) * e.n : 0); }, 0); },
  passoTrocaAmiga(a) {
    const T = a.troca, ia = a.ia, dono = this.jogadores.get(T.a === a.id ? T.b : T.a);
    this.pararAmiga(a);
    if (dono) a.ry = Math.atan2(dono.x - a.x, dono.z - a.z);
    if (!dono || ia.trocaT == null || this.tempo < ia.trocaT) return;
    ia.trocaT = null; // o que ela mexer agora (enviarTroca) marca outra pensada
    const R = this.AMIGA.troca, F = this.AMIGA.falasTroca, eu = T.of[a.id], ele = T.of[dono.id];
    const margem = this.margemAmiga(a);
    const dizer = (t) => { if (t && t !== ia.trocaDisse) { ia.trocaDisse = t; this.falarAmiga(t); } };
    // peças de equipamento que ele pôs (André 2026-11-10): melhor que a dela, ela quer; pior, ela não paga
    let naoServe = 0;
    for (const e of ele.itens) {
      const it = itemValido(JSON.parse(e.chave)); if (!it || !ehEquip(it.k)) continue;
      if (this.melhorPecaAmiga(it)) { if (!(ia.trocaViu ||= new Set()).has(e.chave)) { ia.trocaViu.add(e.chave); dizer(this.AMIGA.falasEquip.melhor.replace('{item}', nomeDoItem(it))); } }
      else { naoServe += precoVenda(it) * e.n; if (!(ia.trocaViu ||= new Set()).has(e.chave)) { ia.trocaViu.add(e.chave); dizer(this.AMIGA.falasEquip.pior.replace('{item}', nomeDoItem(it))); } }
    }
    const pede = Math.ceil(this.valorMesa(eu) * margem), traz = this.valorMesa(ele) - (ia.trocaPresente ? 0 : naoServe) + ele.ouro;
    // o ouro dela: paga pelo que ele trouxe (menos o que ele já deve pelo que pegou); presente = não paga nada
    const ouro = ia.trocaPresente || this.soldadoAmiga() ? 0 : Math.max(0, Math.min(a.prog.ouro, Math.floor(traz - pede)));
    if (eu.tranca && eu.ouro === ouro) {
      // já trancou: confirma quando ele também trancar
      if (ele.tranca && !eu.ok) {
        this.troca(a.id, { acao: 'confirmar' }); // se ele já confirmou, fecha aqui (trocaFeitaAmiga)
      }
      return;
    }
    if (eu.tranca) this.troca(a.id, { acao: 'trancar', v: false });
    if (eu.ouro !== ouro) { this.troca(a.id, { acao: 'ouro', n: ouro }); if (ouro > 0) dizer(F.pago.replace('{ouro}', ouro)); }
    if (!pede && !traz) return; // mesa vazia: espera
    if (traz < pede) return dizer(F.falta.replace('{falta}', pede - traz));
    if (ia.trocaPresente && traz > 0 && !pede) dizer(F.presente);
    this.troca(a.id, { acao: 'trancar', v: true });
  },
  // a troca com ela fechou (concluirTroca): presente sobe a amizade; guarda o que ela tem
  trocaFeitaAmiga(T) {
    const a = this.amiga, eu = T.of[a.id], ele = T.of[T.a === a.id ? T.b : T.a];
    const presente = !eu.itens.length && !eu.ouro && (ele.itens.length || ele.ouro);
    // o que ela pediu chegou pela troca (André 2026-11-13: sem botão Dar, entrega como para um jogador)
    const p = a.pedido, veio = p ? ele.itens.reduce((s, e) => { const it = itemValido(JSON.parse(e.chave)); return s + (it?.k === p.k ? e.n : 0); }, 0) : 0;
    const quem = this.jogadores.get(T.a === a.id ? T.b : T.a);
    if (p && veio >= p.n) a.pedido = null;
    if (a.ia.encomenda?.pronta && quem && a.ia.encomenda.conta === quem.conta && eu.itens.length) a.ia.encomenda = null; // entregue
    if (presente) { this.falarAmiga(this.AMIGA.falasTroca.obrigada); } else this.falarAmiga(sorteia(this.AMIGA.falasTroca.feita));
    a.ia.trocaT = null; a.ia.trocaViu = null;
    const vestiu = this.vestirMelhorAmiga(a); // ganhou peça melhor: veste na hora
    if (vestiu.length) { this.aplicarStatus(a); this.falarAmiga(this.AMIGA.falasEquip.vestiu.replace('{item}', vestiu.join(' e '))); }
    this.guardarAmiga();
  },
  // o que ela topou fica combinado um tempo (André 2026-11-09: falou que vem/que caça, não recusa o time em seguida)
  combinarAmiga(a) { a.ia.combinado = this.tempo + (this.AMIGA.chat.combinado ?? this.AMIGA.chat.chamar.combinado ?? 300); a.ia.recusaAte = 0; }, // 'combinado' fica em chat (antes lia chat.chamar e dava NaN: nunca valia)
  combinouAmiga(a) { return (a.ia.combinado || 0) > this.tempo; },
  // pelo chat com a troca aberta: "quero 3 cenouras" (ela põe na mesa) ou "é presente" (ela não paga)
  pedidoTrocaAmiga(assunto, texto) {
    const a = this.amiga, F = this.AMIGA.falasTroca; if (!a) return '';
    if (assunto === 'presente') { if (!a.troca) return sorteia(this.AMIGA.chat.falas.obrigado); a.ia.trocaPresente = true; a.ia.trocaT = this.tempo + 0.3; return F.presente; }
    const t = ' ' + normAmiga(texto) + ' ', num = Number((t.match(/ (\d{1,3}) /) || [])[1]) || 0;
    const achados = this.itensNoTextoAmiga(t);
    if (!achados.length) return F.naoTenho;
    const precisa = achados.filter((x) => a.pedido?.k === x.k);
    const vende = achados.filter((x) => a.pedido?.k !== x.k);
    if (!vende.length) return F.preciso.replace('{item}', nomeDoItem(precisa[0].it).toLowerCase());
    const lista = vende.map(({ i, it }) => ({ i, k: it.k, n: Math.min(it.n || 1, num || it.n || 1), it }));
    const texto2 = lista.map((x) => `${x.n} ${nomeDoItem(x.it).toLowerCase()}`).join(', ');
    const preco = Math.ceil(lista.reduce((s2, x) => s2 + precoVenda(x.it) * x.n, 0) * this.margemAmiga(a));
    if (!a.troca) { // fora da troca: oferece e guarda reservado; quando ele abrir a troca, já vai pra mesa
      a.ia.reserva = lista.map(({ k, n }) => ({ k, n })); // a troca ele abre (André 2026-11-13); o reservado já vai pra mesa
      return F.oferta.replace('{item}', texto2).replace('{preco}', preco);
    }
    for (const x of lista) this.troca(a.id, { acao: 'por', i: x.i, n: x.n });
    a.ia.trocaT = this.tempo + this.AMIGA.troca.pensar;
    return F.pus.replace('{item}', texto2).replace('{preco}', preco);
  },
  // soldado com o líder (André 2026-11-22: "ele n cobra mais, é só vigor mesmo"): não cobra nada; a semana do clã já paga
  margemAmiga(a) { if (this.soldadoAmiga()) return 0; return Math.max(this.AMIGA.troca.margemMin, this.AMIGA.troca.margem - (a.amizade | 0) * this.AMIGA.troca.porAmizade); },
  // itens da mochila dela citados no texto (já normalizado com espaços nas pontas): "cenoura(s)", "tomo", "espada"
  itensNoTextoAmiga(t) {
    const p = this.amiga.prog.mochila, achados = [];
    for (let i = 0; i < p.length; i++) {
      const it = itemValido(p[i]); if (!it || it.cad) continue;
      const nome = normAmiga(ehEquip(it.k) ? ITENS[it.k].nome : nomeDoItem(it)), base = nome.replace(/s$/, '');
      const curto = normAmiga(ITENS[it.k].nome).replace(/s$/, '');
      if ((t.includes(' ' + base) || t.includes(' ' + curto)) && !achados.some((x) => x.k === it.k && (it.k !== 'tomo' || x.it.h === it.h))) achados.push({ i, k: it.k, it });
    }
    return achados;
  },
  // o que vai na janela do dono: quanto ela cobra pelos itens dela e quanto ele precisa pôr de ouro (sugestão)
  sugestaoTrocaAmiga(T) {
    const a = this.amiga, eu = T.of[a.id], ele = T.of[T.a === a.id ? T.b : T.a];
    const pede = Math.ceil(this.valorMesa(eu) * this.margemAmiga(a)), dele = this.valorMesa(ele);
    const sugerido = Math.max(0, pede - dele);
    let texto = '';
    if (pede) texto = `${this.AMIGA.nome} cobra ${pede} de ouro pelo que pôs na mesa` + (dele ? ` (seus itens valem ${dele} pra ela)` : '') + `. Ponha ${sugerido} de ouro.`;
    else if (dele && this.soldadoAmiga()) texto = 'Soldado do clã: tudo de graça, ninguém paga nada.';
    else if (!pede && this.soldadoAmiga() && eu.itens.length) texto = 'Soldado do clã: de graça.';
    else if (dele) texto = a.ia.trocaPresente ? 'Presente: ela não vai pagar nada.' : `${this.AMIGA.nome} paga ${Math.min(a.prog.ouro, dele)} de ouro pelo que você pôs.`;
    else texto = 'Peça no chat o que quer dela ("quero 3 cenouras") ou ponha o que tem pra ela.';
    return { sugerido, texto };
  },

  // ---------- coleta junto (André 2026-11-09): pesca, minério e lenha, dividindo o que pegou ----------
  // itens que contam como "o que a gente coletou" (o que sai dos veios, das árvores e da água)
  itensDeColetaAmiga() {
    if (!this._itensColeta) {
      const S = new Set(Object.keys(PESCA.tier));
      for (const C of Object.values(COLETA)) { for (const k of Object.keys(C.da || {})) S.add(k); for (const k of Object.keys(C.raro || {})) S.add(k); }
      this._itensColeta = S;
    }
    return this._itensColeta;
  },
  contagemColetaAmiga(a) { const m = {}; for (const k of this.itensDeColetaAmiga()) { const n = contar(a.prog.mochila, k); if (n) m[k] = n; } return m; },
  comecarAtividadeAmiga(a, tipo) {
    Object.assign(a.ia, { atividade: tipo, alvoColeta: null, alvoColetaT: 0, coletaBase: this.contagemColetaAmiga(a), coletaResto: {}, ruins: new Map(), disseSemLugar: false, faltaDitaT: -999, falhas: 0 });
  },
  // o que ela pegou desde a última divisão: { k: n }
  ganhoColetaAmiga(a) {
    const agora = this.contagemColetaAmiga(a), base = a.ia.coletaBase || {}, g = {};
    for (const [k, n] of Object.entries(agora)) if (n > (base[k] || 0)) g[k] = n - (base[k] || 0);
    return g;
  },
  // dá a parte dele (direto na mochila dele) e guarda o resto para vender; devolve a fala ou ''
  dividirColetaAmiga(a, fim = false) {
    const ia = a.ia, C = this.AMIGA.coleta, F = this.AMIGA.falasColeta, dono = this.jogadores.get(this.amigaDono);
    const g = this.ganhoColetaAmiga(a), pct = Math.min(C.presenteMax, C.presente + (a.amizade | 0) * C.porAmizade), dados = [];
    for (const [k, n] of Object.entries(g)) {
      let dar = Math.round(n * pct);
      if (dono && dar > 0) {
        const prova = dono.prog.mochila.map((o) => (o ? { ...o } : null));
        if (guardar(prova, { k, n: dar })) { dono.prog.mochila = prova; tirar(a.prog.mochila, k, dar); dados.push(`${dar} ${ITENS[k].nome.toLowerCase()}`); } else dar = 0;
      } else dar = 0;
      if (n - dar > 0) ia.coletaResto[k] = (ia.coletaResto[k] || 0) + n - dar;
    }
    ia.coletaBase = this.contagemColetaAmiga(a);
    if (dados.length && dono) { this.aplicarStatus(dono); this.avisarProg(dono); }
    let fala = dados.length ? F.parte.replace('{itens}', dados.join(', ')) : '';
    if (fim) {
      const resto = Object.entries(ia.coletaResto).map(([k, n]) => ({ k, n: Math.min(n, contar(a.prog.mochila, k)) })).filter((x) => x.n > 0);
      if (resto.length) {
        const preco = Math.ceil(resto.reduce((t, x) => t + (ITENS[x.k].venda || 1) * x.n, 0) * this.margemAmiga(a));
        a.ia.reserva = resto; // abrindo a troca, já vai pra mesa
        fala = (fala ? fala + ' ' : '') + F.resto.replace('{itens}', resto.map((x) => `${x.n} ${ITENS[x.k].nome.toLowerCase()}`).join(', ')).replace('{preco}', preco);
      } else if (!fala) fala = F.nada;
    }
    if (dados.length) this.guardarAmiga();
    return fala;
  },
  fimAtividadeAmiga(a, falar = false) {
    const ia = a.ia; if (!ia.atividade) return '';
    if (a.coleta) this.pararColeta(a, null);
    if (a.pesca) this.pararPesca(a, null);
    const fala = this.dividirColetaAmiga(a, true);
    ia.atividade = null; ia.alvoColeta = null;
    if (falar) return fala;
    this.falarAmiga(fala); this.dizerAmiga(fala);
    return fala;
  },
  // a cada passo coletando: true = ela está cuidando disso (não segue o dono agora)
  passoAtividadeAmiga(j, dono) {
    const ia = j.ia, A = this.AMIGA.atividades[ia.atividade], C = this.AMIGA.coleta, F = this.AMIGA.falasColeta;
    // dividiu o bastante? dá a parte dele
    if (Object.values(this.ganhoColetaAmiga(j)).reduce((t, n) => t + n, 0) >= C.dividir) { const f = this.dividirColetaAmiga(j); if (f) this.falarAmiga(f); }
    if (j.fabrica) return this.pararAmiga(j), true;
    if (j.coleta) return this.pararAmiga(j), true;
    if (j.pesca) return this.pescandoAmiga(j), true;
    if (j.trava > 0) return this.pararAmiga(j), true;
    // ferramenta: faz na mochila (como um jogador); falta material: pega solto no chão ou pede pro André
    if (contar(j.prog.mochila, A.ferramenta) < 1) return this.ferramentaAmiga(j, dono, A.ferramenta);
    if (!ia.alvoColeta || this.tempo > ia.alvoColetaT) { ia.alvoColeta = this.acharColetaAmiga(j, dono, ia.atividade); ia.alvoColetaT = this.tempo + 5; }
    const al = ia.alvoColeta;
    if (!al) {
      if (!ia.disseSemLugar) { ia.disseSemLugar = true; this.falarAmiga(F.semLugar.replace('{lugar}', A.lugar)); }
      return false; // segue o André até achar
    }
    ia.disseSemLugar = false;
    const d = Math.hypot(al.x - j.x, al.z - j.z);
    if (d > al.perto) { this.irDireto(j, al.x, al.z, d > 6); return true; }
    this.pararAmiga(j);
    if (ia.atividade === 'pescar') { j.ry = Math.atan2(al.sx - j.x, al.sz - j.z); this.pescar(j.id, { acao: 'lancar', x: al.sx, z: al.sz }); }
    else this.coletar(j.id, { no: al.no });
    if (j.coleta || j.pesca) { ia.falhas = 0; return true; }
    // não deu: sem vigor para tudo; outro motivo: esquece esse lugar por um tempo
    if (vigorAgora(j.prog.vigor) < 1) { const f = this.fimAtividadeAmiga(j, true); this.falarAmiga(F.cansada + (f ? ' ' + f : '')); return false; }
    ia.ruins.set(al.id, this.tempo + 60); ia.alvoColeta = null;
    return true;
  },
  // pesca como gente: puxa depois de um tempinho de reação; peixe grande, toca rápido (sem passar do limite de toques)
  pescandoAmiga(j) {
    const ia = j.ia, f = j.pesca, C = this.AMIGA.coleta, sorte = ([x, y]) => x + Math.random() * (y - x);
    this.pararAmiga(j);
    if (f.st === 'fisgou') {
      if (!ia.puxarT) ia.puxarT = this.tempo + sorte(C.reacao);
      if (this.tempo >= ia.puxarT) { ia.puxarT = 0; this.pescar(j.id, { acao: 'puxar' }); }
    } else if (f.st === 'briga') {
      if (this.tempo >= (ia.toqueT || 0)) { ia.toqueT = this.tempo + 1 / (PESCA.briga.toquesSeg * C.toquesK); this.pescar(j.id, { acao: 'puxar' }); }
    } else ia.puxarT = 0;
  },
  // o lugar de coleta mais perto dela, perto do André: { id, x, z, perto, no | sx, sz }
  // ---------- pack com o bot (André 2026-11-21: "pega pack pra mim... abastecer o navio/carrinho ou levar nas costas") ----------
  // O pedido: confere de verdade e marca a tarefa (o passoPackAmiga anda até lá e faz). Só na pt dele. Devolve a fala.
  packAmiga(a, j, texto) {
    const P = PACK_BOT, F = P.falas, t = ' ' + normAmiga(texto) + ' ', tem = (k) => P.palavras[k].some((w) => t.includes(' ' + normAmiga(w) + ' '));
    const nomePack = (pk) => (PACKS[pk?.k]?.nome || 'pack').toLowerCase();
    if (tem('fazer') && !tem('carrinho') && !tem('navio')) return F.naoFaco; // honesto: o bot não faz pack
    if (!(a.time && a.time === j.time)) return F.semPt;
    if (a.morto) return this.AMIGA.falas.caiu;
    const pk = a.prog.pack, nova = (tipo, extra = {}) => { a.ia.packTarefa = { tipo, para: j.id, conta: j.conta, ate: this.tempo + P.tempo, ...extra }; };
    if (tem('largar')) {
      if (!pk) return F.semPack;
      this.packNoChao(pk, a.x - Math.sin(a.ry) * 0.7, a.z - Math.cos(a.ry) * 0.7); a.prog.pack = null; a.ia.packDe = null; a.ia.packTarefa = null; a.progSujo = true;
      return F.largou;
    }
    if (tem('dar')) {
      if (!pk) return F.semPack;
      if (j.prog.pack) return F.costasCheias;
      nova('dar'); return F.indoDar;
    }
    if (tem('carrinho')) {
      if (!pk) return F.semPack;
      const c = j.prog.carrinho, onde = c && !c.quebrado && (j.veiculo === 'carrinho' || c.chao);
      if (!onde) return F.semCarrinho;
      if (c.packs.length >= capacidadeCarrinho(c)) return F.carrinhoCheio.replace('{n}', c.packs.length).replace('{cap}', capacidadeCarrinho(c));
      nova('carrinho'); return F.indoCarrinho;
    }
    if (tem('navio')) {
      if (!pk) return F.semPack;
      const n = j.prog.navio; if (!n || !(j.veiculo === 'navio' || n.chao)) return F.semNavio;
      if ((n.porao || []).length >= VEICULOS.navio.porao) return F.naviocheio;
      nova('navio'); return F.indoNavio;
    }
    if (tem('entregar')) {
      if (!pk) return F.semPack;
      let m = null, md = 40;
      for (const o of this.mapa.npcs || []) if (o.funcao === 'pack') { const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < md) { md = d; m = o; } }
      if (!m) return F.semMercador;
      if (Math.hypot(m.x - pk.ox, m.z - pk.oz) < PACK_REGRAS.perto) return F.feitoAqui;
      const dm = this.packDaMissao(j, pk.k, m.id); if (dm) return F.daMissao.replace('{npc}', this.nomeNpc ? this.nomeNpc(dm) : dm);
      nova('entregar', { npc: m.id }); return F.indoEntregar.replace('{npc}', nomeLugarAmiga(String(m.nome || '').replace(/, mercador$/, '')));
    }
    // "pega o pack", "carrega o pack", "leva o pack": do chão perto dele
    if (pk) return F.oQue.replace('{pack}', nomePack(pk));
    let g = null, gd = P.raio;
    for (const o of this.packsChao || []) { if (!this.podePegarPack(j, o)) continue; const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < gd) { gd = d; g = o; } }
    if (!g) return F.semChao;
    nova('pegar', { g: g.g }); return F.indoPegar;
  },
  // anda até o alvo da tarefa e faz de verdade; true = cuidou do passo
  passoPackAmiga(j, dt) {
    const ia = j.ia, T = ia.packTarefa, F = PACK_BOT.falas, dono = this.jogadores.get(T.para);
    const fim = (fala) => { ia.packTarefa = null; this.pararAmiga(j); if (fala) this.dizerAmiga(fala, false, T.para); return true; };
    if (!dono || dono.conta !== T.conta || j.morto) { ia.packTarefa = null; return false; }
    if (j.trava > 0) { this.pararAmiga(j); return true; }
    let alvo = null, alcance = 2;
    if (T.tipo === 'pegar') { const g = (this.packsChao || []).find((o) => o.g === T.g && this.podePegarPack(j, o)); if (!g) return fim(F.sumiu); alvo = g; alcance = PACK_REGRAS.pegar; }
    else if (!j.prog.pack) return fim(F.semPack);
    else if (T.tipo === 'carrinho') { const c = dono.prog.carrinho; alvo = c && !c.quebrado ? (dono.veiculo === 'carrinho' ? dono : c.chao) : null; alcance = PACK_TIME.perto.carrinho; if (!alvo) return fim(F.semCarrinho); } // 2,2 m: antes 7 m, parecia parado
    else if (T.tipo === 'navio') { const n = dono.prog.navio; alvo = n ? (dono.veiculo === 'navio' ? dono : n.chao) : null; alcance = PACK_TIME.perto.mercante; if (!alvo) return fim(F.semNavio); } // antes 17 m
    else if (T.tipo === 'entregar') { alvo = (this.mapa.npcs || []).find((o) => o.id === T.npc); alcance = PACK_REGRAS.falar - 0.5; }
    else if (T.tipo === 'dar') { alvo = dono; alcance = 2.5; }
    if (!alvo) return fim('');
    const d = Math.hypot(alvo.x - j.x, alvo.z - j.z);
    if (d > alcance) {
      if (this.tempo > T.ate) return fim(T.tipo === 'pegar' ? F.naoChegueiPegar : F.naoCheguei.replace('{onde}', { carrinho: 'no carrinho', navio: 'perto do navio', entregar: 'no mercador', dar: 'perto de você' }[T.tipo]));
      const ir = T.tipo === 'entregar' ? frenteDoMercador(alvo, j) : alvo; // o mercador do cais: pela frente do balcão (dados.js)
      j.montado = null; this.irDireto(j, ir.x, ir.z, d > 5 && T.tipo === 'pegar'); return true;
    }
    const p = j.prog, nomePack = (pk) => (PACKS[pk?.k]?.nome || 'pack').toLowerCase();
    if (T.tipo === 'pegar') {
      if (p.pack) return fim(F.jaTenho);
      const g = this.packsChao.find((o) => o.g === T.g); this.packsChao.splice(this.packsChao.indexOf(g), 1);
      p.pack = packValido(g); j.montado = null; ia.packDe = T.conta; j.progSujo = true;
      return fim(F.pegou.replace('{pack}', nomePack(p.pack)));
    }
    if (T.tipo === 'carrinho') {
      const c = dono.prog.carrinho, cap = capacidadeCarrinho(c);
      if (c.packs.length >= cap) return fim(F.carrinhoCheio.replace('{n}', c.packs.length).replace('{cap}', cap));
      c.packs.push(p.pack); p.pack = null; ia.packDe = null; j.progSujo = true; dono.progSujo = true; this.avisarProg(dono);
      return fim(F.noCarrinho.replace('{n}', c.packs.length).replace('{cap}', cap));
    }
    if (T.tipo === 'navio') {
      const n = dono.prog.navio, cap = VEICULOS.navio.porao; n.porao ||= [];
      if (n.porao.length >= cap) return fim(F.naviocheio);
      n.porao.push(p.pack); p.pack = null; ia.packDe = null; j.progSujo = true; dono.progSujo = true; this.avisarProg(dono);
      return fim(F.noNavio.replace('{n}', n.porao.length).replace('{cap}', cap));
    }
    if (T.tipo === 'dar') {
      if (dono.prog.pack) return fim(F.costasCheias);
      dono.prog.pack = p.pack; dono.montado = null; p.pack = null; ia.packDe = null; j.progSujo = true; dono.progSujo = true; this.avisarProg(dono);
      return fim(F.deu);
    }
    if (T.tipo === 'entregar') { // o pack é dele: preço, mercado, pontos de Mercador e missão contam pra ele
      const n = alvo, pk = p.pack, dp = dono.prog, agora = Date.now();
      if (Math.hypot(n.x - pk.ox, n.z - pk.oz) < PACK_REGRAS.perto) return fim(F.feitoAqui);
      const k = mercadoKPack(dp, n, pk, agora), preco = Math.max(1, Math.round(precoPack(pk, n, dp.prof.mer, bonusTitulo(dp).venda || 0) * k * (1 + (this.vantagensDe?.(dono).pack || 0))));
      p.pack = null; ia.packDe = null; j.progSujo = true;
      mercadoContaPack(dp, n, pk, agora);
      dp.ouro = (dp.ouro || 0) + preco; this.caixa?.(dono, 'pack', preco);
      this.pontosProf(dono, 'mer', preco / 10);
      this.evento({ t: 'pack', para: dono.id, acao: 'entregou', k: pk.k, ouro: preco, navio: (pk.nav || 0) >= PACK_REGRAS.navioMin });
      this.historia(dono, 'pack', { k: pk.k, npc: n.id, de: 'costas' });
      dono.progSujo = true; this.avisarProg(dono);
      return fim(F.entregou.replace('{ouro}', preco));
    }
    return fim('');
  },
  // ---------- ordem de pack pela barra do time (André 2026-11-23, PACK_TIME) ----------
  // de: palete | carrinho | mercante; pra: carrinho | mercante | palete | mercador; 'parar' desfaz. Recruta obedece calado.
  ordemPackAmiga(deId, de, pra) {
    const a = this.amiga, dono = this.jogadores.get(deId); if (!a || !dono) return false;
    const ia = a.ia;
    if (de === 'parar') { ia.packOrdem = null; ia.packTarefa = null; this.pararAmiga(a); ia.funcaoSt = { txt: 'Parou o pack', ate: this.tempo + 8 }; return true; }
    if (!PACK_TIME.de.includes(de) || !PACK_TIME.pra.includes(pra) || de === pra || !a.time || a.time !== dono.time || a.morto) return false;
    ia.ordem = null; ia.packTarefa = null; ia.atividade = null;
    if (a.coleta) this.pararColeta(a, null); if (a.pesca) this.pararPesca(a, null);
    ia.packOrdem = { de, pra, para: dono.id, conta: dono.conta, ate: this.tempo + PACK_TIME.dura, trecho: this.tempo + PACK_TIME.trecho, n: 0 };
    a.montado = null;
    return true;
  },
  // onde está o carrinho / o navio do dono agora (ou null)
  lugarCarrinhoDono(dono) { const c = dono.prog.carrinho; if (!c || c.quebrado) return null; const pos = dono.veiculo === 'carrinho' ? dono : c.chao; return pos ? { v: c, x: pos.x, z: pos.z, ry: pos.ry || 0 } : null; },
  // André 2026-11-30 ("os recrutas continuam indo só até a pontezinha e pegam o pack de lá, não vão até o carrinho"): o
  // pack fica na caçamba (atrás do trator, VEICULOS.carrinho.solido); o recruta anda até o lado da caçamba (ou o fundo)
  // mais perto dele, fora da água, em vez de parar a 2,2 m do centro do trator
  pontoCarrinhoAmiga(j, L) {
    const S = VEICULOS.carrinho.solido, K = S.cacamba, fileiras = (L.v.lv || 1) <= 1 ? 1 : 2, ez = S.engate[2];
    const fundo = K.frente - fileiras * K.fileira - 2 * K.folga, meio = ez + (K.frente + fundo) / 2, lado = S.rodas[1] + 0.45;
    const co = Math.cos(L.ry), si = Math.sin(L.ry);
    let best = null, bd = Infinity;
    for (const [lx, lz] of [[lado, meio], [-lado, meio], [0, ez + fundo - 0.45]]) {
      const x = L.x + lx * co + lz * si, z = L.z - lx * si + lz * co;
      if (fundoAgua(x, z) > 0.3 && !this.caisEm?.(x, z)) continue;
      const d = Math.hypot(x - j.x, z - j.z); if (d < bd) { bd = d; best = { x, z }; }
    }
    return best || { x: L.x, z: L.z, longe: true };
  },
  lugarNavioDono(dono) { const n = dono.prog.navio; if (!n || n.quebrado) return null; const pos = dono.veiculo === 'navio' ? centroNavio(dono) : n.chao; if (!pos) return null; n.porao ||= []; return { v: n, x: pos.x, z: pos.z, ry: pos.ry || 0 }; },
  // o pack pra pegar na origem "palete": primeiro os paletes do clã dele perto do dono, senão os soltos perto do dono;
  // pula os separados por outro bot
  packOrigemAmiga(j, dono) {
    const R = (this.reservaPack ||= new Map()), bk = this.chaveClaDe?.(j), livre = (o) => { const r = R.get(o.g); return !r || r.id === j.id || r.ate < this.tempo; };
    let best = null, bd = Infinity;
    for (const o of this.packsChao || []) if (o.fica && o.bk && o.bk === bk && livre(o) && Math.hypot(o.x - dono.x, o.z - dono.z) <= PACK_TIME.paleteRaio) { const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < bd) { bd = d; best = o; } }
    if (best) return best;
    for (const o of this.packsChao || []) if (!o.fica && this.podePegarPack(j, o) && livre(o) && Math.hypot(o.x - dono.x, o.z - dono.z) <= PACK_TIME.chaoRaio) { const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < bd) { bd = d; best = o; } }
    return best;
  },
  // o palete do clã com lugar livre mais perto dele (perto do dono), sem contar lugares separados por outro bot: { P, bk, sl }
  paleteDestinoAmiga(j, dono) {
    const bk = this.chaveClaDe?.(j); if (!bk) return null;
    const R = (this.reservaPalete ||= new Map());
    let best = null, bd = Infinity;
    for (const L of this.lotes?.values?.() || []) for (const P of L.pecas || []) {
      if (P.k !== 'palete' || Math.hypot(P.x - dono.x, P.z - dono.z) > PACK_TIME.paleteRaio || this.naTerraCla(P.x, P.z) !== bk) continue;
      const ocup = new Set(this.packsNoPalete(P.id).map((o) => o.sl));
      const sl = PALETE.lugar.findIndex((_, i) => { if (ocup.has(i)) return false; const r = R.get(P.id + ':' + i); return !r || r.id === j.id || r.ate < this.tempo; });
      if (sl < 0) continue;
      const d = Math.hypot(P.x - j.x, P.z - j.z); if (d < bd) { bd = d; best = { P, bk, sl }; }
    }
    return best;
  },
  mercadorDoDono(dono) {
    let m = null, md = PACK_TIME.mercadorRaio;
    for (const o of this.mapa.npcs || []) if (o.funcao === 'pack') { const d = Math.hypot(o.x - dono.x, o.z - dono.z); if (d < md) { md = d; m = o; } }
    return m;
  },
  // André 2026-11-30 ("do mercante pro mercador eu tenho que ficar saindo do barco"): o mercador perto do dono OU perto
  // do recruta (o dono pode estar no leme, longe do cais)
  mercadorDaOrdem(dono, j) {
    let m = this.mercadorDoDono(dono), md = m ? Math.hypot(m.x - j.x, m.z - j.z) : Infinity;
    if (m) return m;
    for (const o of this.mapa.npcs || []) if (o.funcao === 'pack') { const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < PACK_TIME.mercadorRaio && d < md) { md = d; m = o; } }
    return m;
  },
  // um passo da ordem: sem pack, vai à origem e pega um; com pack, leva ao destino e põe. true = cuidou do passo
  passoOrdemPackAmiga(j, dt) {
    const ia = j.ia, O = ia.packOrdem, dono = this.jogadores.get(O.para), p = j.prog, T = PACK_TIME;
    // André 2026-11-30 ("carregar e descarregar o mercante só por cima... naquela abertura seria onde os recrutas passassem"):
    // com o mercante atracado no cais (shared/dados.js ATRACA), o recruta anda até o pé da prancha, sobe pelo vão da
    // escada do lado, vai até a carga e volta pela prancha. j.bordo.pk = subiu pela prancha (o lugar dele no navio)
    const S = VEICULOS.navio.solido, esc = S.escada;
    const Ln = this.lugarNavioDono(dono), A = Ln && dono.prog.navio.chao ? this.atracado?.(dono.prog.navio.chao) : null;
    const ponta = A ? A.lado * (bocaNavio(esc) + 0.95) : 0, porta = A ? A.lado * 1.1 : 0; // a prancha (em cima do cais) e o vão
    // o pé da prancha (no cais) no espaço do navio: sobe e desce andando pela prancha até ele, sem pular (André 2026-11-30:
    // "dão umas teleportadas pelo deck")
    const local = (x, z) => { const dx = x - Ln.x, dz = z - Ln.z, c = Math.cos(Ln.ry || 0), s = Math.sin(Ln.ry || 0); return [dx * c - dz * s, dx * s + dz * c]; };
    const peL = A && Ln ? local(A.pe.x, A.pe.z) : null;
    const descerPrancha = () => { // sai do navio pela prancha para o cais (ou pula no cais, sem o lugar de atracar)
      j.bordo = null;
      if (A) { j.x = A.pe.x; j.z = A.pe.z; j.y = this.terreno.altura(j.x, j.z); j.vy = 0; j.chao = true; return true; }
      return this.desembarcarBot(j);
    };
    const fim = (txt) => { ia.packOrdem = null; if (j.bordo?.pk) descerPrancha(); this.reservaPack?.forEach((r, k) => r.id === j.id && this.reservaPack.delete(k)); this.pararAmiga(j); if (txt) ia.funcaoSt = { txt, ate: this.tempo + 20 }; return true; };
    // anda no convés pelos pontos [lx, lz] do navio, um depois do outro (rota: 'ir' ou 'volta'); true = chegou no último
    const andarBordo = (rota, pontos) => {
      const b = j.bordo; if (b.rota !== rota) { b.rota = rota; b.wp = 0; }
      while (b.wp < pontos.length && Math.hypot(pontos[b.wp][0] - b.lx, pontos[b.wp][1] - b.lz) <= 0.05) b.wp++;
      const alvo = pontos[b.wp] || null;
      const nav = Ln, s = Math.sin(nav.ry || 0), c = Math.cos(nav.ry || 0);
      let dx = 0, dz = 0;
      if (alvo) { dx = alvo[0] - b.lx; dz = alvo[1] - b.lz; const d = Math.hypot(dx, dz), passo = Math.min(d, 1.5 * dt); b.lx += dx / d * passo; b.lz += dz / d * passo; }
      j.x = nav.x + b.lx * c + b.lz * s; j.z = nav.z - b.lx * s + b.lz * c; j.y = AGUA.nivel + S.conves; j.vy = 0; j.chao = true;
      if (peL && Math.abs(b.lx) > Math.abs(ponta)) { const f = Math.min(1, (Math.abs(b.lx) - Math.abs(ponta)) / Math.max(0.1, Math.abs(peL[0]) - Math.abs(ponta))); j.y += (this.terreno.altura(A.pe.x, A.pe.z) - j.y) * f; } // na prancha: desce até o cais
      if (alvo) j.ry = (nav.ry || 0) + Math.atan2(dx, dz);
      j.anim = alvo ? 'Walk' : 'Idle'; j.montado = null; j.entrada = { mx: 0, mz: 0, correr: false }; j.bordoT = this.tempo;
      return !alvo;
    };
    if (!dono || dono.conta !== O.conta || j.morto || !j.time || j.time !== dono.time) { ia.packOrdem = null; return false; }
    if (this.tempo > O.ate) return fim('Ordem de pack acabou');
    if (j.trava > 0) { this.pararAmiga(j); return true; }
    // no convés do navio (André 2026-11-28: "a Flora ficou presa no mercante"; "entregaram os packs sem sequer sair"):
    // só fica a bordo para pegar do porão ou pôr nele; para o resto desce no cais ou na margem e vai andando
    if (j.bordo?.pk) { // subiu pela prancha: fica para mexer no porão; senão volta por ela
      const fica = (p.pack ? O.pra === 'mercante' : O.de === 'mercante') && A && j.bordo.dono === dono.id;
      if (!fica) {
        if (!A || !Ln) { descerPrancha(); return true; } // o navio saiu do cais: pula no cais
        if (!andarBordo('volta', [[porta, j.bordo.lz < esc - 0.3 || j.bordo.lz > esc + 0.3 ? j.bordo.lz : esc], [porta, esc], [ponta, esc], ...(peL ? [peL] : [])])) return true;
        descerPrancha(); return true;
      }
    } else if (j.bordo || this.aBordo?.(j.x, j.z, j.y)) {
      const fica = p.pack ? O.pra === 'mercante' : O.de === 'mercante';
      if (fica) { j.bordoT = this.tempo; j.entrada = { mx: 0, mz: 0, correr: false }; } // a física não derruba ele do convés
      else if (!this.desembarcarBot(j)) return fim('Encoste o mercante no cais ou na margem pra eu descer');
    }
    const andar = (x, z, perto) => { // true = chegou
      const d = Math.hypot(x - j.x, z - j.z);
      if (d <= perto) { this.pararAmiga(j); j.ry = Math.atan2(x - j.x, z - j.z); return true; }
      if (this.tempo > O.trecho) { fim('Não consegui chegar'); return null; }
      j.montado = null;
      const pc = this.rumoCais?.(j, x, z); // cais <-> terra pelo tablado (reto cortava pela água; e a rota não sai do cais)
      if (pc) this.irDireto(j, pc.x, pc.z, !p.pack);
      else if (d > 30 && this.irLongeAmiga) this.irLongeAmiga(j, x, z, dt); else this.irDireto(j, x, z, !p.pack && d > 5);
      return false;
    };
    // até a carga do mercante: no convés (subiu junto com o dono) já está; atracado, pela prancha; solto, não alcança
    const irPorao = () => { // true = do lado da carga; false = andando; null = parou (fim)
      if (j.bordo && !j.bordo.pk || !j.bordo && this.aBordo?.(j.x, j.z, j.y)) return true;
      if (!A) { fim(PACK_TIME.atracarBot); return null; }
      if (!j.bordo) {
        const r = andar(A.pe.x, A.pe.z, 0.6); if (r !== true) return r;
        const aqui = peL ? local(j.x, j.z) : [ponta, esc]; // começa de onde está (perto do pé da prancha), sem pulo
        j.bordo = { dono: dono.id, lx: aqui[0], lz: aqui[1], i: 0, troca: Infinity, pk: 1 };
        if (j.coleta) this.pararColeta(j, null); if (j.pesca) this.pararPesca(j, null);
      }
      return andarBordo('ir', [[ponta, esc], [porta, esc], [A.lado * 0.9, esc + 1.25]]) || false;
    };
    const feito = () => { O.trecho = this.tempo + T.trecho; j.progSujo = true; dono.progSujo = true; this.avisarProg?.(dono); };
    if (!p.pack) { // ---- vai pegar na origem
      // André 2026-12-17 ("quando eu mandei ele tirar o pack do mercante e entregar, eles ficaram bugados lá"): sem mercador
      // ao alcance, pegava do porão e parava com o pack nas costas ("Sem mercador de pack perto de você"). Confere antes
      if (O.pra === 'mercador' && !this.mercadorDaOrdem(dono, j)) return fim(O.n ? `Pronto: levou ${O.n} pack(s)` : 'Sem mercador de pack perto de você');
      // reserva de vaga (André 2026-12-02: "o time todo enche o carrinho... um pega, o outro coloca e sobra pack nas costas"):
      // só começa a pegar com vaga livre no destino = lugares ocupados + packs a caminho (ou reservados) dos outros recrutas
      if (O.pra === 'carrinho' || O.pra === 'mercante') {
        const Ld = O.pra === 'carrinho' ? this.lugarCarrinhoDono(dono) : this.lugarNavioDono(dono);
        if (!Ld) return fim(O.pra === 'carrinho' ? 'O carrinho não está no chão' : 'O mercante não está na água');
        const cap = O.pra === 'carrinho' ? capacidadeCarrinho(Ld.v) : VEICULOS.navio.porao, ocup = (O.pra === 'carrinho' ? Ld.v.packs : Ld.v.porao).length;
        let outros = 0;
        for (const x of this.jogadores.values()) { const o = x !== j && x.ia?.packOrdem; if (o && o.para === O.para && o.pra === O.pra && (x.prog.pack || o.vaga) && !x.morto) outros++; }
        if (O.vaga ? false : ocup + outros >= cap) return fim(O.n ? `Pronto: levou ${O.n} pack(s)` : `${O.pra === 'carrinho' ? 'Carrinho' : 'Porão'} cheio (${ocup + outros}/${cap})`);
        O.vaga = true;
      }
      // o mercante saiu do cais no meio da ordem: não pega outro pack que não teria onde pôr (ficava com ele nas costas)
      if (O.pra === 'mercante' && !A && !(j.bordo && !j.bordo.pk)) return fim(O.n ? `Pronto: levou ${O.n} pack(s)` : PACK_TIME.atracarBot);
      if (O.de === 'palete') {
        const g = this.packOrigemAmiga(j, dono); if (!g) return fim(O.n ? `Pronto: levou ${O.n} pack(s)` : 'Sem pack no palete nem no chão');
        this.reservaPack.set(g.g, { id: j.id, ate: this.tempo + T.reserva });
        const r = andar(g.x, g.z, PACK_REGRAS.pegar); if (r !== true) return true;
        const i = this.packsChao.indexOf(g); if (i < 0) return true;
        this.packsChao.splice(i, 1); this.reservaPack.delete(g.g);
        p.pack = packValido(g); if (p.pack) { if ((g.ra || 'chama') !== (this.racaDe?.(j) || 'chama')) p.pack.rb = 1; else delete p.pack.rb; }
      } else {
        const L = O.de === 'carrinho' ? this.lugarCarrinhoDono(dono) : this.lugarNavioDono(dono);
        if (!L) return fim(O.de === 'carrinho' ? 'O carrinho não está no chão' : 'O mercante não está na água');
        const lista = O.de === 'carrinho' ? L.v.packs : L.v.porao;
        if (!lista.length) return fim(O.n ? `Pronto: levou ${O.n} pack(s)` : (O.de === 'carrinho' ? 'O carrinho está vazio' : 'O porão está vazio'));
        const q = O.de === 'carrinho' ? this.pontoCarrinhoAmiga(j, L) : null;
        const r = O.de === 'mercante' ? irPorao() : q ? andar(q.x, q.z, q.longe ? T.perto.carrinho : 0.5) : andar(L.x, L.z, T.perto[O.de]); if (r !== true) return true;
        p.pack = lista.pop();
      }
      j.montado = null; ia.packDe = O.conta; feito();
      ia.funcaoSt = { txt: 'Levando pack', ate: this.tempo + 60 };
      return true;
    }
    // ---- com pack: leva ao destino
    const pk = p.pack, solta = () => { p.pack = null; ia.packDe = null; O.vaga = false; O.n++; feito(); };
    if (O.pra === 'carrinho' || O.pra === 'mercante') {
      const L = O.pra === 'carrinho' ? this.lugarCarrinhoDono(dono) : this.lugarNavioDono(dono);
      if (!L) return fim(O.pra === 'carrinho' ? 'O carrinho não está no chão' : 'O mercante não está na água');
      const lista = O.pra === 'carrinho' ? L.v.packs : L.v.porao, cap = O.pra === 'carrinho' ? capacidadeCarrinho(L.v) : VEICULOS.navio.porao;
      if (lista.length >= cap) { // cheio com pack na mão: não fica com ele nas costas, solta no chão (livre para proteger)
        if (j.bordo?.pk) descerPrancha();
        this.packNoChao(pk, j.x - Math.sin(j.ry) * 0.7, j.z - Math.cos(j.ry) * 0.7); p.pack = null; ia.packDe = null; j.progSujo = true;
        return fim(`${O.pra === 'carrinho' ? 'Carrinho' : 'Porão'} cheio (${lista.length}/${cap})`);
      }
      const q = O.pra === 'carrinho' ? this.pontoCarrinhoAmiga(j, L) : null;
      const r = O.pra === 'mercante' ? irPorao() : q ? andar(q.x, q.z, q.longe ? T.perto.carrinho : 0.5) : andar(L.x, L.z, T.perto[O.pra]); if (r !== true) return true;
      lista.push(pk); solta(); return true;
    }
    if (O.pra === 'palete') {
      const A = this.paleteDestinoAmiga(j, dono);
      if (A) {
        this.reservaPalete.set(A.P.id + ':' + A.sl, { id: j.id, ate: this.tempo + T.reserva });
        const q = this.lugaresPalete(A.P)[A.sl], r = andar(q.x, q.z, T.perto.palete); if (r !== true) return true;
        this.reservaPalete.delete(A.P.id + ':' + A.sl);
        if (this.packsNoPalete(A.P.id).some((o) => o.sl === A.sl)) return true; // ocuparam: procura outro lugar
        this.packNoPalete(pk, A); solta(); return true;
      }
      // sem palete com lugar: larga no chão do lado do dono
      const r = andar(dono.x, dono.z, T.perto.chao); if (r !== true) return true;
      this.packNoChao(pk, j.x - Math.sin(j.ry) * 0.7, j.z - Math.cos(j.ry) * 0.7); solta(); return true;
    }
    if (O.pra === 'mercador') { // ouro no cofre do clã (sem clã: pro dono); preço, mercado e pontos de Mercador contam pro dono
      const n = this.mercadorDaOrdem(dono, j); if (!n) return fim('Sem mercador de pack perto de você');
      if (Math.hypot(n.x - pk.ox, n.z - pk.oz) < PACK_REGRAS.perto) return fim('Esse pack foi feito aqui: leve pra outro mercador');
      if (this.packDaMissao(dono, pk.k, n.id)) return fim('Esse pack é da sua missão');
      const r = andar(n.x, n.z, T.perto.mercador); if (r !== true) return true;
      const dp = dono.prog, agora = Date.now(), k = mercadoKPack(dp, n, pk, agora);
      const preco = Math.max(1, Math.round(precoPack(pk, n, dp.prof.mer, bonusTitulo(dp).venda || 0) * k * (1 + (this.vantagensDe?.(dono).pack || 0)) * (pk.rb ? 1 + GUERRA.roubado : 1)));
      mercadoContaPack(dp, n, pk, agora);
      const C = dp.cla;
      if (C) { C.cofre = (C.cofre || 0) + preco; this.logCla?.(C, `Pack entregue por ${String(j.nome).split(/[ ,]/)[0]}`, preco); }
      else { dp.ouro = (dp.ouro || 0) + preco; this.caixa?.(dono, 'pack', preco); }
      this.pontosProf(dono, 'mer', preco / 10);
      this.evento({ t: 'pack', para: dono.id, acao: 'entregou', k: pk.k, ouro: preco, navio: (pk.nav || 0) >= PACK_REGRAS.navioMin });
      this.evento({ t: 'aviso', para: dono.id, texto: `${String(j.nome).split(/[ ,]/)[0]} entregou um pack: +${preco} de ouro ${C ? 'no cofre do clã' : 'pra você'}` });
      this.historia(dono, 'pack', { k: pk.k, npc: n.id, de: 'costas' });
      solta(); return true;
    }
    return fim('');
  },
  // ---------- encomenda pelo chat (André 2026-11-21: "minera um pouco de ferro pra mim, eu compro") ----------
  // o lugar com o recurso mais perto DELA (mesmo longe dele), fora de região que a história dela ainda não abriu
  lugarRecursoAmiga(j, R, menos = null) {
    let melhor = null, md = Infinity;
    const ok = (x, z) => !(menos && Math.hypot(x - menos.x, z - menos.z) < 12) && !(j.tarefas && zonaFechadaEm(j.prog, x, z)) && !this.ladoInimigoAmiga(j, x, z) && !naBaseCla(x, z) && !regiaoDesistidaBot(this, j, x, z); // base de clã: alvo fora dela (André 2026-12-02)
    // só spot de lago: o do mar nasce longe da margem (de barco) e ninguém pesca dali em pé (André 2026-11-26: Farmar peixe
    // ficava indo de um spot do mar para outro, sem pescar nada)
    if (R.coleta === 'pescar') { for (const v of this.spots || []) if (v.ativo && v.lago && ok(v.x, v.z)) { const d = Math.hypot(v.x - j.x, v.z - j.z); if (d < md) { md = d; melhor = { id: v.id, x: v.x, z: v.z, y: 0 }; } } return melhor; }
    // Qualquer terra (André 2026-12-09: "eles vão no ponto mais próximo, independente do continente. Pode ser na ilha, pode
    // ser em Aurora... é obrigatório ter barquinho"). Antes (#1280) a outra terra sem barquinho na mochila era pulada: com a
    // base em Vael e os 16 veios de ferro de lá vazios (voltam em 1 h), os recrutas diziam "não achei lugar com ferro que eu
    // consiga ir". Sem barquinho, ele sai no caminho (prepararBarcoAmiga: Baú do Clã, ou junta lenha e couro e faz)
    // a distância primeiro (2026-12-07, desempenho do servidor): quem não fica mais perto que o melhor já achado não muda nada,
    // e as perguntas (carga, lugar, veio, outra terra) só leem; antes rodavam em todas as ~2.850 árvores a cada procura de
    // lenha (até 9 ms numa chamada na Oracle). O mesmo lugar (no empate, o primeiro da lista)
    for (const no of this.coletaveis.values()) {
      if (no.tipo !== R.no) continue;
      const d = Math.hypot(no.x - j.x, no.z - j.z); if (!(d < md)) continue;
      if (this.cargas(j, no) <= 0 || !ok(no.x, no.z) || veioPerigosoBot(this, j, no)) continue; // caverna acima do nível dele: não (regra-bot.js)
      md = d; melhor = { id: no.id, x: no.x, z: no.z, y: no.y ?? null };
    }
    return melhor;
  },
  // nome de verdade do lugar: a mina, o campo de caça perto, ou a distância
  ondeFicaAmiga(a, c) {
    const no = this.coletaveis.get(c.id), mina = no?.mina && MINA.find((m) => m.id === no.mina);
    if (mina?.nome) return `${/^Mina\b/.test(mina.nome) ? 'na' : 'no'} ${nomeLugarAmiga(mina.nome)}`; // "na Mina de Ferro do Oeste" (MINAS_PVP)
    let perto = null, md = 70;
    for (const k of this.cacas || []) { const d = k.def; if (d?.nome && !d.boss && !d.tunel && Math.hypot(d.x - c.x, d.z - c.z) < md) { md = Math.hypot(d.x - c.x, d.z - c.z); perto = d.nome; } }
    if (perto) return `perto de ${nomeLugarAmiga(perto)}`;
    return `num lugar a ${Math.round(Math.hypot(c.x - a.x, c.z - a.z))} m daqui`;
  },
  falaEncAmiga(f, enc, j, extra = {}) {
    const R = ENCOMENDA.recursos[enc.rec], v = { n: enc.n, tem: enc.tem ?? Math.max(0, contarRec(j.prog.mochila, enc.item) - enc.base), item: R.nome, lugar: enc.lugar || 'lá', coleta: this.AMIGA.atividades[R.coleta]?.nome || R.coleta, ...extra };
    return String(f).replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m));
  },
  // a encomenda pronta para esse jogador (null se não tem)
  encomendaProntaAmiga(a, j) { const e = a?.ia?.encomenda; return e && e.pronta && j && e.conta === j.conta && e.tem > 0 ? e : null; },
  levarEncomendaAmiga(a, j) {
    if (a.ia.av && ['ir', 'cacar', 'escolher'].includes(a.ia.av.fase)) { if (a.coleta) this.pararColeta(a, null); if (a.pesca) this.pararPesca(a, null); Object.assign(a.ia.av, { fase: 'voltar', c: null, coleta: null }); }
    a.ia.vir = { ate: this.tempo + ENCOMENDA.vir, longe: this.tempo + 4 }; a.ia.chamado = null; a.ia.conversaAte = 0; a.ia.viagem = null;
  },
  // pediu pelo chat: confere tudo de verdade; se dá, sai agora para o lugar mais perto dela. Devolve a fala (sincera)
  encomendaAmiga(a, j, texto) {
    const E = ENCOMENDA, F = E.falas, ia = a.ia;
    let pedido = encomendaDoTexto(texto);
    const pq = ia.encPergunta && ia.encPergunta.ate > this.tempo && ia.encPergunta.conta === j.conta ? ia.encPergunta : null;
    ia.encPergunta = null;
    if (pq) { const r = respostaEncomenda(texto) || {}; pedido = { rec: pedido?.rec || r.rec || pq.rec, n: pedido?.n || r.n || pq.n || 0 }; }
    pedido ||= { rec: '', n: 0 };
    const pergunta = (f) => { ia.encPergunta = { rec: pedido.rec, n: pedido.n, conta: j.conta, ate: this.tempo + E.pergunta }; return f; };
    const atual = ia.encomenda;
    if (atual && atual.conta === j.conta && !atual.pronta && ia.av?.encomenda) return this.falaEncAmiga(sorteia(F.progresso), atual, a);
    if (atual && this.encomendaProntaAmiga(a, j)) return this.falaEncAmiga(sorteia(F.pronta), atual, a);
    if (!pedido.rec) return pergunta(F.qual);
    const R = E.recursos[pedido.rec], Ativ = this.AMIGA.atividades[R.coleta], base = { rec: pedido.rec, n: pedido.n, item: R.item };
    const diz = (f, x = {}) => this.falaEncAmiga(f, { ...base, tem: 0 }, a, x);
    if (a.morto) return F.caiu;
    if (contar(a.prog.mochila, Ativ.ferramenta) <= 0) return diz(F.semFerramenta, { ferramenta: ITENS[Ativ.ferramenta]?.nome.toLowerCase() || Ativ.ferramenta });
    const K = R.no && COLETA[R.no];
    if (K && profNivel(a.prog.prof[K.prof]) < (K.nivel || 1)) return diz(F.nivel, { prof: PROFISSOES[K.prof]?.nome || K.prof, nivel: K.nivel, meu: profNivel(a.prog.prof[K.prof]) });
    if (vigorAgora(a.prog.vigor) < 1) return this.soldadoAmiga() ? SEM_VIGOR : diz(F.vigor);
    if (a.prog.mochila.filter((o) => !o).length < NPC_VIDA.aventura.mochilaLivre) return F.mochila;
    const c = this.lugarRecursoAmiga(a, R);
    if (!c) return diz(F.semLugar);
    if (!pedido.n) return pergunta(this.falaEncAmiga(sorteia(F.quantos), { ...base, n: E.max }, a)); // André: "ela pergunta quantos"
    const naPt = !!(a.time && a.time === j.time); // na pt dele: vai sozinh@ e volta pra ele (André 2026-11-21)

    if (a.ia.fase === 'trabalhar') { a.ia.fase = 'pensar'; a.acao = null; }
    if (ia.atividade) this.fimAtividadeAmiga(a, true);
    if (a.coleta) this.pararColeta(a, null); if (a.pesca) this.pararPesca(a, null);
    ia.encomenda = { ...base, base: contarRec(a.prog.mochila, R.item), conta: j.conta, pronta: false, naPt, lugar: this.ondeFicaAmiga(a, c) };
    ia.av = { fase: 'ir', c, coleta: R.coleta, noTipo: R.no, encomenda: true, ate: this.tempo + E.tempo };
    ia.viagem = null; ia.vir = null; ia.alvoColeta = null; ia.conversaAte = this.tempo + 2;
    return this.falaEncAmiga(sorteia(naPt ? F.aceitaPt : F.aceita), ia.encomenda, a);
  },
  // acabou (juntou tudo ou parou): separa o que pegou e avisa ele, se estiver na sala
  fimEncomendaAmiga(j, motivo) {
    const enc = j.ia.encomenda; if (!enc || enc.pronta) return;
    enc.tem = Math.min(enc.n, Math.max(0, contarRec(j.prog.mochila, enc.item) - enc.base)); enc.pronta = true;
    const F = ENCOMENDA.falas, m = F.motivos[motivo] || '';
    const pt = !!j.time; // na pt: volta seguindo ele, e a troca é ali do lado
    const fala = enc.tem >= enc.n ? sorteia(pt ? F.prontaPt : F.pronta) : enc.tem > 0 ? (pt ? F.parcialPt : F.parcial)[0] : F.nada[0];
    if (pt) j.ia.av = null;
    if (!enc.tem) j.ia.encomenda = null;
    const ele = [...this.jogadores.values()].find((p) => !p.bot && p.conta === enc.conta);
    if (ele && !j.ia.levar) this.dizerAmiga(this.falaEncAmiga(fala, enc, j, { motivo: m }), false, ele.id); // recruta com recurso pedido: leva ao Baú do Clã, sem "me chama"
  },
  acharColetaAmiga(j, dono, tipo, noTipo = null) {
    const C = this.AMIGA.coleta, ia = j.ia, ruim = (id) => (ia.ruins.get(id) || 0) > this.tempo;
    let melhor = null, md = Infinity;
    if (tipo === 'pescar') {
      for (const v of this.spots) {
        if (!v.ativo || ruim(v.id) || Math.hypot(v.x - dono.x, v.z - dono.z) > C.raio) continue;
        // um lugar em terra firme a 1,6-5 m do spot (a boia alcança): procura em volta, o mais perto dela
        for (let k = 0; k < 24; k++) {
          const ang = (k / 24) * Math.PI * 2, ux = Math.sin(ang), uz = Math.cos(ang);
          for (let r = 2; r <= 4.9; r += 0.2) {
            const x = v.x + ux * r, z = v.z + uz * r;
            if ((noLago(x, z)?.fundo || 0) > AGUA.peito - 0.5) continue; // fundo demais pra pescar daqui (a beira rasa serve)
            const dj = Math.hypot(x - j.x, z - j.z); if (dj < md) { md = dj; melhor = { id: v.id, x, z, sx: v.x, sz: v.z, perto: 0.35 }; }
            break;
          }
        }
      }
      return melhor;
    }
    for (const no of this.coletaveis.values()) {
      const K = COLETA[no.tipo]; if (!K || K.mao || ruim(no.id)) continue;
      if (tipo === 'lenha' ? no.tipo !== 'arvore' : K.prof !== 'min') continue;
      if (noTipo && no.tipo !== noTipo) continue; // encomenda: só o recurso pedido
      if (!dono.id && this.ladoInimigoAmiga(j, no.x, no.z)) continue; // sozinho (sem o jogador): só no lado dele
      if (Math.hypot(no.x - dono.x, no.z - dono.z) > C.raio || (no.y != null && Math.abs((dono.y || 0) - no.y) > 2.5)) continue;
      if (profNivel(j.prog.prof[K.prof]) < (K.nivel || 1) || this.cargas(j, no) <= 0) continue;
      if (dono.coleta?.no === no.id) continue; // não pega o mesmo que ele
      const dj = Math.hypot(no.x - j.x, no.z - j.z) - no.r; if (dj < md) { md = dj; melhor = { id: no.id, no: no.id, x: no.x, z: no.z, perto: no.r + 1.6 }; }
    }
    return melhor;
  },
  // sem a ferramenta: faz; falta material: pedra/galho solto perto, senão pede pro André (de vez em quando)
  ferramentaAmiga(j, dono, k) {
    const ia = j.ia, F = this.AMIGA.falasColeta, R = FERRAMENTAS_FAZENDA[k], nome = ITENS[k].nome.toLowerCase();
    const falta = Object.entries(R.custo).map(([c, n]) => [c, n - contar(j.prog.mochila, c)]).filter(([, n]) => n > 0);
    if (!falta.length) { this.pararAmiga(j); this.falarAmiga(F.fazendo.replace('{item}', nome)); this.fabricar(j.id, { k }); return !!j.fabrica || true; }
    // pedra e galho soltos (pega com a mão, como qualquer um)
    let solto = null, md = Infinity;
    for (const no of this.coletaveis.values()) {
      const K = COLETA[no.tipo]; if (!K?.mao || !falta.some(([c]) => K.da?.[c]) || this.cargas(j, no) <= 0) continue;
      if (Math.hypot(no.x - dono.x, no.z - dono.z) > this.AMIGA.coleta.raio) continue;
      const dj = Math.hypot(no.x - j.x, no.z - j.z); if (dj < md) { md = dj; solto = no; }
    }
    if (solto) {
      if (md > solto.r + 1.6) { this.irDireto(j, solto.x, solto.z, md > 6); return true; }
      this.pararAmiga(j); this.coletar(j.id, { no: solto.id }); return true;
    }
    if (this.tempo - ia.faltaDitaT > this.AMIGA.coleta.pedirDeNovo) {
      ia.faltaDitaT = this.tempo;
      const txt = F.falta.replace('{item}', nome).replace('{falta}', falta.map(([c, n]) => `${n} ${ITENS[c].nome.toLowerCase()}`).join(' e '));
      this.falarAmiga(txt); this.dizerAmiga(txt);
    }
    return false; // segue o André enquanto espera
  },
};

// ---------- mais de um amigo virtual (André 2026-11-11: o Dario, "idêntico" à Cecília) ----------
// A Cecília é a própria Simulacao (this.amiga, this.amigaDono, this.amigaFalam, this.AMIGA). Cada outro amigo é uma
// "janela" para a mesma Simulacao com só estes campos próprios: as funções acima rodam iguais, com o corpo, o dono, quem
// fala e a definição (dados.js) dele. Tudo o mais (jogadores, lotes, times, eventos) é o mesmo mundo.
const PROPRIOS = ['AMIGA', 'amiga', 'amigaDono', 'amigaFalam', 'amigaFora'];
export function contextoDeAmigo(sim, def) {
  const own = { AMIGA: def, amiga: null, amigaDono: null, amigaFalam: new Set(), amigaFora: null };
  return new Proxy(sim, {
    get: (t, k) => (PROPRIOS.includes(k) ? own[k] : Reflect.get(t, k)),
    set: (t, k, v) => { if (PROPRIOS.includes(k)) own[k] = v; else t[k] = v; return true; },
    has: (t, k) => PROPRIOS.includes(k) || k in t,
  });
}
