// Forma dos corpos na memória (André 2026-12-26, "deixar o mais otimizado possível"). O V8 guarda os objetos com os mesmos campos,
// criados na mesma ordem, num formato só e lê um campo deles em ~1 ns; com mais de 4 formatos no mesmo código, a leitura cai
// numa tabela geral, umas 10 vezes mais lenta. Cada bot ganhava os campos numa ordem (15 formatos em 18 corpos) e o pensamento
// inteiro ia pelo caminho lento: com a forma pronta desde o nascimento, o passo com os bots ficou ~1/4 mais barato.
// Campo novo que TODO corpo ou bot vai ter: ponha no fim da lista. Esquecer não quebra nada, só deixa mais lento
// (ferramentas/testes/formas.mjs avisa). undefined = "não tem", como antes: não sai no JSON, no banco nem no envio.
const _ = undefined;
// a cópia de um molde ({ ...MOLDE }) sai sempre no mesmo formato; o { } com mais de 128 campos escrito direto na função, não
export const formaJogador = () => ({ ...JOGADOR }), formaIa = () => ({ ...IA }), formaInimigo = () => ({ ...INIMIGO });
// o herói e o corpo do bot (simulacao.js adicionarJogador)
const JOGADOR = {
  id: _, x: _, z: _, ry: _, trava: _, defesa: _, morto: _, anim: _, acao: _, acaoSeq: _, dash: _, y: _, vy: _, chao: _, esc: _, tipo: _,
  nome: _, vida: _, vidaMax: _, mana: _, build: _, cds: _, entrada: _, fila: _, modo: _, missoes: _, falas: _, sta: _, staT: _,
  semFolego: _, seguida: _, combateAte: _, ciente: _, coleta: _, coletas: _, pulos: _, puloT: _, mortal: _, pouso: _, empurra: _,
  bloqueado: _, arrancada: _, arrancadaNoAr: _, combos: _, semGuerraAte: _, visual: _, podeCriar: _, conta: _, prog: _, progSujo: _,
  testador: _, pas: _, st: _, manaMax: _, staMax: _, amigos: _, pedidosRec: _, pedidosEnv: _, time: _, entrouT: _, criando: _,
  aparencia: _, bot: _, roupaFixa: _, amizade: _, amizades: _, donoConta: _, amizadeDia: _, missaoDia: _, evolucao: _, grind: _,
  amigosDe: _, memorias: _, regras: _, gostos: _, fatos: _, conversasSalvas: _, registro: _, dicas: _, licoes: _, amizadeAntiga: _,
  pedido: _, amigaAntes: _, amigaAntesJogo: _, ia: _, tarefas: _, guerraMem: _, leilaoBot: _, raca: _, guerra: _, zonaIni: _,
  ouroVisto: _, loreBot: _, dgSo: _, montado: _, xpProd: _, canal: _, maoQ: _, lutouT: _, cliente: _, orcT: _, mortesProd: _, veiculo: _,
  leveVc: _, comboQ: _, xpProdX: _, moXp: _, mesaT: _, prodH: _, claB: _, _comTime: _, fabrica: _, vila: _, prodDep: _, guerraAvisoT: _,
  guerraAvisado: _, alertaGuerra: _, corrSeq: _, corrT: _, bateuEm: _, _dgOk: _, corrida: _, dgEntrouT: _, caverna: _, entrandoAte: _,
  telaAte: _, entradaLugar: _, conviteTime: _, troca: _, golpeDe: _, chatT: _, pocaoAte: _, _cn: _, _cnT: _, pesca: _, amigoPedidoT: _,
  pedidoAmigo: _, timeConviteT: _, pvp: _, pedidoDuelo: _, vuln: _, lentoH: _, escudo: _, presoEm: _, presoAte: _, presoEf: _, dots: _,
  vivoT: _, orc: _, queda: _, pvpDe: _, pvpT: _, embAte: _, quedaDe: _, mortesSeg: _, renasceuT: _, desistiu: _, dspNome: _, dspFrio: _,
  candidatosCla: _, recrutasOk: _, _fz: _, _fzT: _, bordo: _, leve: _, kein: _, leveIrT: _, leveRota: _, dgSairEm: _, navioAndou: _,
  bordoT: _, vagaParadaT: _, naAgua: _, basesMeu: _, mesaSent: _, pvpAlvo: _, comandoT: _, janCorrida: _, dueloPedidoT: _, duelo: _,
  zerado: _, dgVoltou: _, extraQ: _, leveMira: _, tele: _, embViagem: _, embQuando: _, protGuerraAte: _, emboscadaNavio: _, _entAgua: _,
  leveJoy: _, contraAte: _, pedidoTroca: _, trocaPedidoT: _, combateT: _, leveDisp: _, protegidoAte: _, alvoVeic: _, nevoaT: _, rende: _,
  mesa: _,
  banco: _, espia: _, radarCd: _, radarAte: _, radarGuerraAte: _,
  plano: _, planoT: _, planoDe: _, plV: _, pisou: _,
};
// a cabeça do bot (amiga.js amigaEntrar: j.ia)
const IA = {
  fase: _, ate: _, passoAntes: _, parede: _, barcoTerra: _, barcoVolta: _, mira: _, naEstrada: _, diarioT: _, nvVisto: _, missaoVista: _, etapaVista: _,
  caiu: _, nivelVisto: _, av: _, jaSaiu: _, leilaoT: _, muroT: _, plantioT: _, plantioFalta: _, viagem: _, terraUlt: _, casaT: _,
  destrava: _, presoL: _, tentaParede: _, guerra: _, packRoubo: _, plantioFalhou: _, avanco: _, cerT: _, ultS: _, regrasOrd: _, cer: _, armaT: _,
  pvpLado: _, skillT: _, basicoT: _, chamado: _, vir: _, combinado: _, recusaAte: _, reserva: _, chamaEm: _, chegou: _, preso: _,
  noTime: _, caravana: _, barcoFazT: _, outraTerra: _, barcoPreso: _, funcao: _, arv: _, levar: _, levarBase: _, funcaoSt: _, faz: _,
  fazFer: _, avisou: _, contornoDe: _, contorno: _, desvioParede: _, encPergunta: _, encomenda: _, alvoColeta: _, conversaAte: _,
  ruins: _, alvoColetaT: _, barcoT: _, ditasGuerra: _, falaGuerraT: _, plantRuins: _, plantRuinsAte: _, diariaFalhou: _,
  lojasSeguidas: _, viu: _, esperaPos: _, barcoLiderT: _, dgLonge: _, esvaziar: _, humor: _, conversas: _, diario: _, plano: _,
  convidou: _, chatFila: _, trocaT: _, trocaPresente: _, trocaDisse: _, pvpLadoT: _, pocaoT: _, reage: _, ultimaFala: _, ultimaChama: _,
  espera: _, trocaViu: _, atividade: _, coletaBase: _, coletaResto: _, disseSemLugar: _, faltaDitaT: _, falhas: _, puxarT: _, toqueT: _,
  avisoViagem: _, aCaminhoT: _, aCaminhoUlt: _, avisoNado: _, pvpAlvo: _, caiuT: _, quedasGuerra: _, voltaBase: _, portao: _,
  portaoPreso: _, portaoLonge: _, totemOutra: _, ordem: _, packTarefa: _, packOrdem: _, packDe: _, acomp: _, seguido: _,
  viagemSeguida: _, jantar: _, alma: _, pv: _, viaTime: _, captura: _, capturaFala: _, dueloHumor: _, raid: _, dgCla: _, dgRota: _,
  dgClaT: _, dgClaSem: _, respLocalT: _, armaForcada: _,
  amigoNao: _, longe: _, portaoAte: _, muroV0: _, muroV: _, muroA: _, semFerAte: _, golpe: _, arrumaT: _, semLojaAte: _, pulas: _,
  contornos: _, semContorno: _, evoFalhou: _, sinFalhou: _, avisoFechado: _, semTotemAte: _, missaoJunto: _, apelou: _, rouboT: _, rouboPack: _,
  pulasT: _, moralAviso: _, voo: _, vooT: _,
  praia: _, evoCidade: _, evoCidadeT: _,
};
// o monstro (simulacao.js criarInimigo)
// os primeiros campos são os que o passo lê em todo monstro a cada passo, até no parado: juntos, cabem nas mesmas linhas da
// memória rápida do processador (26/12)
const INIMIGO = {
  x: _, z: _, trava: _, dash: _, perigo: _, agro: _, morto: _, parado: _, ef: _, ataqueCd: _, anim: _, id: _, ry: _, defesa: _,
  acao: _, acaoSeq: _, y: _, vy: _, chao: _, esc: _, tipo: _, nome: _, casa: _, vida: _, vidaMax: _, nivel: _, dano: _, sp: _,
  v: _, quietoT: _, bm: _, bmEsc: _, skillCd: _, skillI: _, skillSeq: _, furia: _, semAlvo: _, arena: _, atacantes: _, voltando: _,
  golpes: _, golpeT: _, lento: _, vuln: _, firmeAte: _, arrancada: _, treino: _, vez: _, preparoAte: _, folgaAte: _, sub: _, cr: _,
  _dg: _, dgOnda: _, chefeDg: _, voando: _,
};
