// Regras do jogo, sem gráficos. O servidor roda esta simulação e manda o resultado aos jogadores.
// O cliente também consegue rodá-la sozinho (modo solo) quando não há servidor.
import { Terreno, rampasTelhado } from './terreno.js';
import { moralDoDiaLigada, moralDoDia, timeJuntoDeJogador, segurarLugarNaMorte, desistirRegiaoBot } from './regra-bot.js'; // a moral do dia no perfil de todo bot (André 2026-12-02)
import { dentroDoMapa, limitarAoMapa, raioNaDirecao } from './mapa.js';
import { HABS, ATRIBUTOS, XP_INIMIGO, NIVEL_MAX, PONTOS_POR_NIVEL, BARRAS, barraValida, xpProximo, calcularStatus, habNoNivel, progressoValido, passivasDe, usosParaSubir, SKILL_MAX, NIVEL_SEM_TOMO, guardar, guardarQueCabe, moverQtd, pilhasIguais, nomeItem, precoVenda, ehEquip, profNivel, profBonus, mercador, chanceRaridade, vigorAgora, vigorMax, gastarVigor, ganharVigor, horaDoJogo, ehNoite, camaVigorEm, contar, tirar, xpDoInimigo, liberarPaginas, devolverPaginas, danoMonstroNivel, tetoMonstroNivel, golpeHeroiNivel, reducaoContra, itemValido, penalidadeMorte, consertarTudo, consertarPecas, reforcar, reforcoOk, textoReforcoPrecisa, organizar, filtroValido, filtrado, bonusTitulo, bonusTituloProf, titulosNovos, fatorDropNivel, desgasteGolpe } from './progresso.js';
import { CLA, LUGARES, ORCAMENTO, A, DURACAO, ARMA, BASICO, BASICO_MAGIA, CURA, curaDe, ESCALADA, PARADO_PAREDE, SUBIDA, HABILIDADES, BUILD_PADRAO, buildValida, HEROI, MOVIMENTO, MISSOES, MONTARIAS, aparenciaValida, visualValido, nomeValido, TIPOS_INIMIGO, COMBATE_INIMIGO, PERSONAGENS, PERSONAGEM_PADRAO, ITENS, LOJA, LOJA_DISTANCIA, LOJA_PVP_REGRAS, LOJA_MAX, DROPS, ROMANO, MOCHILA, MOCHILA_PAGINAS, PAGINA_PRECO, ESTAMINA, PROFISSOES, MERCADOR, COLETA, COLETA_DISTANCIA, VEIO_RAIO, TAMANHO_VEIO, RECEITAS, OFICINA, OFICINA_DISTANCIA, RARIDADE_CRIAR, RESET_BUILD, TREINO, NIVEL_INIMIGO, statusInimigo, LOTE, CONSTRUCOES, PLANTAS, HORTA, fasePlanta, VOLTA_VILA, RECEITA_ESTACAO, REGEN, VILA_LOTES, VILAS_TERRENO, vilaEm, chaoDaVila, LOTES_ANTIGOS, precoTerreno, maxPecasTerreno, PECAS_AREA_BASE, TROCA, CASA, FERRAMENTAS_FAZENDA, BAU, FORNALHA, CRIAR_OBRA, tempoCriar, AMIGOS, TIME, TIME_XP, fatorXpTime, CHAT, CAVERNA, POCAO_RECARGA, DIA, CAMA, REFORCO, VIGOR, CATALISADOR, RARIDADES, PROF_MAX, FOGAO, bauLugares, tamanhoBauCla, PESCA, NOME, TOTENS, taxaTotem, totemPerto, totemMaisPerto, naAreaSegura, TITULOS, nomeReservado, avisoNomeReservado, patenteDe, pontosGuerra } from './dados.js';
import { TUNEL, TUNEIS, noTunel, dentroDaCaverna, dentroDosTuneis } from './caverna.js';
import { noLago, relevo, AGUA, MERGULHO_MAX, LAGOS, marNadavel, gradeDoMundo, MAR_BORDA, chaoAplicado } from './relevo.js';
// fora da grade do mundo (longe da borda dela, como o marNadavel): mar sem fim, só para o jogador (André 2026-11-28, Bento)
const foraDaGrade = (x, z) => { const G = gradeDoMundo(); if (!G) return false; const fx = (x - G.x0) / G.passo, fz = (z - G.z0) / G.passo, b = MAR_BORDA / G.passo; return fx < b || fz < b || fx > G.nx - 1 - b || fz > G.nz - 1 - b; };
// o ponto da grade mais perto, com 2 m de folga para dentro da beirada (bot que escapou volta para cá, André 2026-12-02)
export const pontoNaGrade = (x, z) => { const G = gradeDoMundo(); if (!G) return [x, z]; const b = MAR_BORDA + 2, x1 = G.x0 + (G.nx - 1) * G.passo, z1 = G.z0 + (G.nz - 1) * G.passo; return [Math.min(Math.max(x, G.x0 + b), x1 - b), Math.min(Math.max(z, G.z0 + b), z1 - b)]; };
export { foraDaGrade };
// dentro de uma dungeon não é "fora da grade" (André 2026-12-09, Forja Afundada: "teve gente que sumiu"): a sala 8 da
// Forja passa da beirada do mundo lá embaixo; o voltarParaGrade punha o recruta no mar, 80 m acima, fora da dungeon
const foraDoMundo = (x, z, y) => foraDaGrade(x, z) && !pertoDaDungeon(x, z, (y || 0) + 0.3);
import { Caravana } from './caravana.js';
import { Revanche } from './revanche.js'; // revanche do líder de clã bot (André 2026-12-02) // caravana de pack do clã bot (André 2026-12-01)
import { Transporte, carrinhoNovo, topoCarrinho, lugarDoVeiculo, fundoAgua, noConves } from './transporte.js'; // FASE 1: packs e transportes do Quimera (André 2026-11-09)
import { ENTRADA_SEGURA, MISSOES_LIGA, PACK_REGRAS, PACK_TIME, AMIGA, AMIGOS_VIRTUAIS, CONTA_TESTE, DEVOLVER_FORNALHA, PRESENTE_TESTE, PRESENTE_PASSES, npcNoMundo, IA_CONVERSA, LIDERES_CLA, COMBATE_TESTE } from './dados.js';
import { HISTORIA, HISTORIA_PREMIO, LIBERA_NIVEL, CHEFES_HISTORIA, CAPITULOS, CENAS, VEICULOS, PLANADOR, correnteEm } from './dados.js';
import { zonaFechadaEm, textoNevoa, nomeLibera, liberado, motivoLibera, missaoAtual, liberaNoNivel, histNova, etapasDe, etapaAtual, casaEtapa, totalEtapa, capituloDe, primeiraDoCap, ultimaDoCap, capFeito, npcApareceu } from './historia.js'; // progressão (André 2026-11-10)
import { BOSSES_MUNDO, COMBATE_BOSS, DROP_BOSS, VISAO } from './dados.js'; // bosses de mundo (André 2026-11-11)
import { LORE, loreCombo, loreServe, corpoLore, lorePartes } from './dados.js'; // álbum de Lore, colecionável que cai de drop (André 2026-12-16)
import { ECONOMIA, precoLoja } from './dados.js'; // economia (André 2026-11-16)
import { CEREBRO, fichaInfo, estiloDe, fichaJogadorValida, fichaJogadorInfo } from './dados.js'; // perfil na janela de equipamento (André 2026-11-23)
import { AVISO_EVOLUIR, MESA_PASSES } from './dados.js'; // aviso de ir à bigorna/bancada ao evoluir (André 2026-11-21)
import { JANTAR } from './dados.js'; // jantar do clã: o buff Banquete (André 2026-11-25)
import { MINAS_PVP, naZonaInicial } from './dados.js'; // ferro e cristal só na zona PvP (André 2026-12-03)
import { DROP_NIVEL } from './dados.js'; // drop menor em bicho muito abaixo do herói (André 2026-11-24)
import { AREAS_BASE } from './dados.js'; // o chão das bases dos clãs (refazerSolidosLotes guarda o chão por ponto)
import { CIDADE } from './dados.js'; // a terra da cidade: limite de peças do dono (construir)
import { Economia } from './economia.js';
import { LUGARES_MUNDO } from './mundo.js'; // os cais: a pesca no mar nasce em volta deles (André 2026-11-13)
import { Amiga, contextoDeAmigo } from './amiga.js'; // Cecília, a amiga que vive no servidor (André 2026-11-09)
import { Leilao, LEILAO, TIPOS_LEILAO, anuncioParaApp } from './leilao.js'; // a Casa do Comércio (história v2, Entrega 3)
import { LeilaoBots } from './leilao-bots.js'; // os bots no leilão (André 2026-11-21)
import { Kit, pedidosDaEtapa, soNoMar, gMissao } from './kit.js'; // missão nunca trava por falta de item (André 2026-11-12)
import { Plantio } from './plantio.js'; // árvores plantadas pelos jogadores (André 2026-11-16)
import { Diarias } from './diarias.js'; // missões diárias (André 2026-11-16)
import { Cla } from './cla.js'; // clã e recrutas (André 2026-11-22)
import { Base } from './base.js'; // base do clã (André 2026-11-22)
import { Jantar } from './jantar.js'; // jantar do clã na Mesa do Clã (André 2026-11-25)
import { TimeClas } from './time-clas.js'; // time entre líderes de clã (André 2026-11-27)
import { MissaoCla } from './missao-cla.js'; // Missão do Clã em grupo (André 2026-11-23)
import { Corrida } from './corrida.js'; // Dungeons de Aethra: a corrida do time (André 2026-12-03)
import { CORRIDA, DUNGEON_MONTANHA, DUNGEONS } from './dados.js';
import { dentroDeDungeon, noDungeon, pertoDaDungeon } from './dungeon.js';
import { Guilda } from './guilda.js'; // Guilda dos Aventureiros (André 2026-11-18)
import { Duelo } from './duelo.js'; // duelo entre jogadores e com a Cecília/Dario (André 2026-11-17)
import { Guerra } from './guerra.js'; // Chama x Geada (André 2026-11-18)
import { Patente } from './patente.js';
import { Reputacao } from './reputacao.js'; // reputação e Favor com outros clãs (André 2026-12-04) // Patente de Guerra (André 2026-11-26)
import { Arena } from './arena.js'; // Arena PvP 3x3 Geada x Chama (André 2026-11-21)
import { Leve } from './leve.js';
import { Cidade } from './cidade.js'; // cidade do clã (André 2026-12-17) // modo leve: jogar pelo painel do clã (André 2026-11-25)
import { RIVAIS, RACA_PADRAO, GUERRA, RACAS, COMANDOS_TIME, BOT_MORTES } from './dados.js';

const TAU = Math.PI * 2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// dist(a, b) só quando pode ficar abaixo de md (senão Infinity): a conta sem raiz vem antes do Math.hypot, o caro. A folga de
// 1e-9 é muito maior que os arredondamentos (1e-16), então nunca descarta quem o Math.hypot daria abaixo de md: quem passa
// tem a mesma distância de dist (2026-12-07, desempenho do servidor: cada monstro pergunta a de todos os jogadores, todo passo)
const distAbaixo = (a, b, md) => { const dx = a.x - b.x, dz = a.z - b.z; return dx * dx + dz * dz > md * md * 1.000000001 ? Infinity : Math.hypot(dx, dz); };
// o corpo o é alvo de quem procura? jog: quem procura é jogador (os alvos são monstros; senão, jogadores); sub: quem procura
// está na caverna; cr: a corrida da dungeon dele; T: o relógio da sala (this.tempo). Só lê: inimigosDe, maisPerto,
// primeiroInimigo e inimigoPerto usam esta mesma regra. A entrada protegida (entrando) vem escrita aqui, sem chamar: no bot o
// this é a janela dele (amiga.js contextoDeAmigo) e cada chamada passava por ela, uma por monstro (2026-12-07, desempenho)
const ehAlvo = (S, o, jog, sub, cr, T) => !o.morto && !o.criando && !(o.tipo === 'jogador' && o.entrandoAte > T) && !(o.bot && !o.time) && (o.tipo === 'jogador' ? S.naCaverna(o) : !!o.sub) === sub
  && (jog ? !o.cr || o.cr === cr : !cr || o.corrida === cr);
// a gente da Casa do Comércio das cidades (shared/dados.js CIDADE.predios.comercio.npcs): o que diz quando se fala com ela
const NPC_COMERCIO = {
  leilao: { funcao: 'leilao', nome: 'Leiloeiro', falas: ['Bem-vindo à Casa do Comércio. Quer vender ou comprar? O leilão vale para o mundo todo.'] },
  resetar: { funcao: 'resetar', nome: 'Instrutor', falas: ['Quer refazer os seus pontos de atributo? Eu devolvo tudo e você distribui de novo.'] },
  alquimia: { funcao: 'alquimia', nome: 'Alquimista', falas: ['Traga catalisadores fracos e ouro, que eu faço um mais forte.'] },
};
const FALAR_JANELA = 4.8; // m: toque num botão da janela do NPC (o app fecha a janela a 4,5 m; folga da rede)
const angDif = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const r2 = (n) => Math.round(n * 100) / 100;
// ---------- baús independentes (André 2026-11-27: "eu quero que cada baú seja autônomo, independente") ----------
// Antes todos os baús do dono mostravam o mesmo estoque (L.bau, L.bauNv). Agora L.baus[id da peça] = { nv, it, nome }.
// O estoque de antes fica no baú mais antigo (menor número da peça) com o tamanho já comprado; nada sai de dentro.
// O que não cabe (devolução da casa antiga) continua em L.bau e entra quando abrir espaço no baú mais antigo.
// Baú melhorado desmontado: o tamanho fica guardado (L.bausNv) e o próximo baú construído nasce com ele.
export const BAU_NOME_MAX = 18;
export const nomeBauValido = (t) => String(t ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, BAU_NOME_MAX);
const numPeca = (id) => +String(id).replace(/\D/g, '') || 0;
export function arrumarBaus(L) {
  if (!L) return;
  L.baus ||= {};
  const pecas = (L.pecas || []).filter((o) => o.k === 'bau').sort((a, b) => numPeca(a.id) - numPeca(b.id));
  for (const id of Object.keys(L.baus)) if (!pecas.some((o) => o.id === id)) { // peça que sumiu sem o desmontar: nada se perde
    const B = L.baus[id]; delete L.baus[id];
    if (B.nv > 0) (L.bausNv ||= []).push(B.nv);
    const it = (B.it || []).filter(Boolean); if (it.length) L.bau = [...(L.bau || []).filter(Boolean), ...it];
  }
  for (const o of pecas) if (!L.baus[o.id]) {
    let nv = 0;
    if (L.bausNv?.length) { const i = L.bausNv.indexOf(Math.max(...L.bausNv)); nv = L.bausNv.splice(i, 1)[0]; if (!L.bausNv.length) delete L.bausNv; }
    L.baus[o.id] = { nv, it: Array(bauLugares(nv)).fill(null) };
  }
  const B = pecas.length ? L.baus[pecas[0].id] : null;
  if (!B) return;
  if (L.bauNv > 0) { // o tamanho comprado no baú único vai para o mais antigo
    B.nv = Math.max(B.nv | 0, Math.min(BAU.niveis.length - 1, L.bauNv | 0));
    if (B.it.length < bauLugares(B.nv)) B.it = [...B.it, ...Array(bauLugares(B.nv) - B.it.length).fill(null)];
    L.bauNv = 0;
  }
  if (Array.isArray(L.bau)) { // na mesma ordem de antes: o 1º lugar continua o 1º
    const resto = [];
    L.bau.forEach((o, i) => { if (!o) return; if (i < B.it.length && !B.it[i]) B.it[i] = { ...o }; else if (!guardar(B.it, { ...o })) resto.push(o); });
    L.bau = resto.length ? resto : null;
  }
}
export function nomesBaus(L) {
  let n = null;
  for (const [id, B] of Object.entries(L?.baus || {})) if (B.nome) (n ||= {})[id] = B.nome;
  return n;
}
// quanto falta para voltar, curto (André 2026-11-16: a árvore volta em 24 h; "volta em 86312 s" não dava para ler)
const quantoFalta = (s) => (s < 120 ? `${Math.ceil(s)} s` : s < 5400 ? `${Math.ceil(s / 60)} min` : `${Math.round(s / 3600)} h`);
const ehArma = (k) => ['espada', 'cajado'].includes(ITENS[k]?.lugar); // catalisador de arma (Runa) ou de armadura (Selo)
// ---------- Fornalha (shared/dados.js FORNALHA): queima sozinha pelo relógio, mesmo com o dono fora do jogo ----------
// F = { comb, ent, sai: {k, n} | null, fogo: s de fogo que sobra da unidade acesa, fogoK: o que está queimando,
// prog: s do que está saindo agora, t: última conta (ms) }. Só faz a conta quando alguém olha (abre, põe, tira, salva).
export function fornoVazio() { return { comb: null, ent: null, ent2: null, sai: null, fogo: 0, fogoK: '', prog: 0, t: Date.now() }; }
export function fornoValido(d) {
  const F = fornoVazio();
  if (!d || typeof d !== 'object') return F;
  for (const c of ['comb', 'ent', 'ent2', 'sai']) {
    const o = d[c];
    if (o && ITENS[o.k] && (o.n | 0) > 0) F[c] = { k: o.k, n: Math.min(o.n | 0, Math.max(ITENS[o.k].pilha || 50, FORNALHA.max)) };
  }
  F.fogo = Math.max(0, +d.fogo || 0); F.fogoK = FORNALHA.combustivel[d.fogoK] ? d.fogoK : '';
  F.prog = Math.max(0, +d.prog || 0); F.t = Number(d.t) > 0 ? Number(d.t) : Date.now();
  return F;
}
// a receita do material posto, ou null. C = FORNALHA ou FOGAO (o fogão usa a mesma conta, André 2026-11-07)
export const receitaForno = (F, C = FORNALHA) => (F.ent ? C.receitas[F.ent.k] || null : null);
// a regra da peça: fogão ou fornalha
export const regraForno = (k) => (k === 'fogao' ? FOGAO : FORNALHA);
// dá para seguir agora? (material bastante e cabe na saída)
function fornoPodeSeguir(F, R, C = FORNALHA) {
  if (!R || !F.ent || F.ent.n < R.usa) return false;
  if (R.ent2 && !(F.ent2 && F.ent2.k === R.ent2.k && F.ent2.n >= R.ent2.n)) return false; // 2º espaço de material (aço: 2 carvões)
  return !F.sai || (F.sai.k === R.faz && F.sai.n < (C.max || ITENS[R.faz].pilha || 50));
}
// anda o relógio da fornalha até agora; devolve true se mudou alguma coisa
const fornoTemCoisa = (F) => !!(F && (F.comb || F.ent || F.ent2 || F.sai));
export function avancarForno(F, agora = Date.now(), C = FORNALHA, medir = null) { // medir = { s }: soma os segundos de trabalho (fornoLigadoAte)
  let dt = Math.max(0, (agora - F.t) / 1000), mudou = false;
  F.t = agora;
  for (let volta = 0; dt > 1e-6 && volta < 4000; volta++) {
    const R = receitaForno(F, C);
    if (!fornoPodeSeguir(F, R, C)) break; // parada: o fogo que sobra fica guardado (não gasta à toa)
    if (R.fogo && F.fogo > 0 && F.fogoK !== R.fogo) { F.fogo = 0; mudou = true; } // aço só com carvão: apaga a lenha
    if (F.fogo <= 1e-6) {
      const c = F.comb;
      if (!c || (R.fogo && c.k !== R.fogo) || !C.combustivel[c.k]) { F.fogo = 0; break; }
      F.fogo = C.combustivel[c.k]; F.fogoK = c.k;
      if (--c.n <= 0) F.comb = null;
      mudou = true;
    }
    const passo = Math.min(dt, F.fogo, R.dur - F.prog);
    F.prog += passo; F.fogo -= passo; dt -= passo;
    if (medir) medir.s += passo;
    if (F.prog >= R.dur - 1e-6) {
      F.prog = 0; F.ent.n -= R.usa; if (F.ent.n <= 0) F.ent = null;
      if (R.ent2) { F.ent2.n -= R.ent2.n; if (F.ent2.n <= 0) F.ent2 = null; }
      if (F.sai) F.sai.n++; else F.sai = { k: R.faz, n: 1 };
      mudou = true;
    }
  }
  if (!fornoPodeSeguir(F, receitaForno(F, C), C)) F.prog = 0; // trocou o material: começa do zero
  if (F.fogo <= 1e-6) { F.fogo = 0; if (!F.comb) F.fogoK = ''; }
  return mudou;
}

// até quando a fornalha ainda trabalha, em ms (0 = parada: sem material, sem combustível ou o pronto encheu). Não mexe em F.
// O app acende o fogo da fornalha no mundo só até esse instante (André 2026-11-26: "de longe eu percebo se está funcionando")
export function fornoLigadoAte(F, agora = Date.now(), C = FORNALHA) {
  if (!F) return 0;
  const copia = { ...F, comb: F.comb && { ...F.comb }, ent: F.ent && { ...F.ent }, ent2: F.ent2 && { ...F.ent2 }, sai: F.sai && { ...F.sai } };
  avancarForno(copia, agora, C);
  const medir = { s: 0 };
  avancarForno(copia, agora + 7 * 86400000, C, medir);
  return medir.s > 0.01 ? Math.round(agora + medir.s * 1000) : 0;
}

// ---------- Vila dos Lotes: contas da construção e da horta (godot-prototipo/construcao.gd repete as mesmas) ----------
// água do regador (conta sem o campo = cheio) e se (x, z) está perto do poço da praça ou na beira/dentro de um lago
export const aguaRegador = (p) => (typeof p.agua === 'number' ? p.agua : HORTA.agua);
export function pertoDeAgua(x, z) {
  if (Math.hypot(x - HORTA.poco.x, z - HORTA.poco.z) <= HORTA.poco.r) return true;
  const b = HORTA.beira;
  return [[0, 0], [b, 0], [-b, 0], [0, b], [0, -b], [b * 0.7, b * 0.7], [-b * 0.7, b * 0.7], [b * 0.7, -b * 0.7], [-b * 0.7, -b * 0.7]].some(([ox, oz]) => noLago(x + ox, z + oz));
}
// Planta cresce só enquanto a terra está molhada (HORTA.rega horas depois de regar), em horas de relógio de verdade
// (Quimera UJ): g = horas de rega acumuladas; madura quando g >= PLANTAS[c].G. u = última conta (ms).
export function crescerPlanta(t, agora) {
  if (!t || !t.c) return;
  const ini = Math.max(t.u || agora, t.w || 0), fim = Math.min(agora, (t.w || 0) + HORTA.rega * 3600000);
  if (fim > ini) t.g = (t.g || 0) + (fim - ini) / 3600000;
  t.u = agora;
  if (t.mf) { const G = PLANTAS[t.c]?.G || 1; t.g = Math.max(t.g, gMissao(t, agora, G)); if (agora >= t.mf) { t.g = Math.max(t.g, G); delete t.mi; delete t.mf; } } // planta da missão
}
// retângulo da peça no chão [x0, z0, x1, z1]; r = giro de 90 em 90 graus (o modelo gira r x 90° no eixo y)
export function retPeca(p) {
  const C = CONSTRUCOES[p.k], g = p.r & 1, hw = (g ? C.d : C.w) / 2, hd = (g ? C.w : C.d) / 2;
  return [p.x - hw, p.z - hd, p.x + hw, p.z + hd];
}
// círculos sólidos da peça no mundo (giro do Godot no eixo y: x' = x cos + z sen, z' = -x sen + z cos)
// base = altura do chão embaixo dela: com CONSTRUCOES.alto, o círculo ganha o topo (alto) e o herói pula e fica em cima
export function solidosPeca(p, base = null) {
  const a = (p.r & 3) * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), C = CONSTRUCOES[p.k];
  const topo = base != null && C.alto ? { alto: base + C.alto } : {};
  return C.circulos.map(([dx, dz, r]) => ({ x: p.x + dx * c + dz * s, z: p.z - dx * s + dz * c, r, peca: p.id, ...topo }));
}
// parede, janela ou batente de porta entre os dois pontos? (André 2026-11-07: do lado de fora da casa não abre o baú)
// Mesma conta no godot-prototipo/construcao.gd sem_parede.
export function semParede(lotes, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  for (const L of lotes) for (const p of L.pecas) {
    if (tipoPeca(p.k) !== 'borda') continue;
    for (const o of solidosPeca(p)) {
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / l2)) : 0;
      if (Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < o.r * 0.9) return false;
    }
  }
  return true;
}
const cruza = (a, b) => a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
const foraDoLote = (R, d) => R[0] < d.x0 - 0.01 || R[2] > d.x1 + 0.01 || R[1] < d.z0 - 0.01 || R[3] > d.z1 + 0.01;
// ---------- Terras: o terreno que o jogador escolhe (toca num canto e arrasta até o outro) ----------
// R = { x0, z0, x1, z1 } em metros inteiros. Mesma conta no godot-prototipo/construcao.gd (motivo_terreno).
const ESTRADAS_TERRAS = [VILA_LOTES.estrada, ...VILA_LOTES.ruas.map((r) => r.pontos)];
const LARG_TERRAS = [2.4, ...VILA_LOTES.ruas.map((r) => r.largura)];
// distância de um ponto até o retângulo (0 dentro)
export const distRet = (R, x, z) => Math.hypot(Math.max(R.x0 - x, 0, x - R.x1), Math.max(R.z0 - z, 0, z - R.z1));
export function retTerreno(m) {
  if (!m) return null;
  const v = [m.x0, m.z0, m.x1, m.z1].map((n) => Math.round(Number(n)));
  if (v.some((n) => !Number.isFinite(n) || Math.abs(n) > 2000)) return null;
  return { x0: Math.min(v[0], v[2]), z0: Math.min(v[1], v[3]), x1: Math.max(v[0], v[2]), z1: Math.max(v[1], v[3]) };
}
const cruzaTerreno = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
export function motivoTerreno(R, outros = []) {
  const w = R.x1 - R.x0, d = R.z1 - R.z0;
  if (w < LOTE.ladoMin || d < LOTE.ladoMin) return `O terreno precisa de pelo menos ${LOTE.ladoMin} x ${LOTE.ladoMin} m`;
  if (w > LOTE.ladoMax || d > LOTE.ladoMax) return `Cada lado vai até ${LOTE.ladoMax} m`;
  if (w * d > LOTE.areaMax) return `No máximo ${LOTE.areaMax} blocos (este tem ${w * d})`;
  // FASE 3: a vila do terreno (o meio dele); as Terras da Estrada continuam com as estradas de sempre
  const V = vilaEm((R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2) || VILAS_TERRENO[0], A = V.area;
  const ruas = V === VILAS_TERRENO[0] ? ESTRADAS_TERRAS : V.estradas.map((e) => e.pontos), largs = V === VILAS_TERRENO[0] ? LARG_TERRAS : V.estradas.map((e) => e.largura);
  for (let t = 0; t <= 2 * (w + d); t += 1) { // a borda inteira dentro das terras, longe das árvores
    const x = t <= w ? R.x0 + t : t <= w + d ? R.x1 : t <= 2 * w + d ? R.x1 - (t - w - d) : R.x0;
    const z = t <= w ? R.z0 : t <= w + d ? R.z0 + (t - w) : t <= 2 * w + d ? R.z1 : R.z1 - (t - 2 * w - d);
    if (Math.hypot(x - A.x, z - A.z) > raioNaDirecao(A, Math.atan2(z - A.z, x - A.x)) - LOTE.folgaBorda) return 'Passa da borda das terras';
  }
  for (let k = 0; k < ruas.length; k++) { // não pega a estrada
    const L = ruas[k], meia = largs[k] / 2 + LOTE.folgaRua;
    for (let i = 1; i < L.length; i++) {
      const [ax, az] = L[i - 1], [bx, bz] = L[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
      for (let q = 0; q <= n; q++) if (distRet(R, ax + (bx - ax) * q / n, az + (bz - az) * q / n) < meia) return 'Não pode pegar a estrada';
    }
  }
  for (const o of outros) if (cruzaTerreno(R, o)) return 'Encosta no terreno de outra pessoa';
  // sem frestinha (André 2026-11-05: "livre, mas não bagunçado"): lado a lado com um vizinho, ou encosta (0 m) ou deixa
  // pelo menos LOTE.fresta m, que vira caminho ou terreno de outro. Fresta menor que isso é chão perdido.
  for (const o of outros) {
    const lado = (a0, a1, b0, b1) => Math.max(a0, b0) < Math.min(a1, b1); // as faixas se cruzam (ficam de frente)
    const vao = lado(R.x0, R.x1, o.x0, o.x1) ? Math.max(o.z0 - R.z1, R.z0 - o.z1) : lado(R.z0, R.z1, o.z0, o.z1) ? Math.max(o.x0 - R.x1, R.x0 - o.x1) : 0;
    if (vao > 0.01 && vao < LOTE.fresta - 0.01) return `Encoste no vizinho ou deixe ${LOTE.fresta} m de caminho (está com ${Math.round(vao)} m)`;
  }
  return '';
}

// ---------- casa (grade de CASA.grade m, como no Quimera): fundação no quadrado, parede/porta/janela na borda, telhado em cima ----------
const GC = CASA.grade;
const tipoPeca = (k) => CONSTRUCOES[k]?.tipo || 'movel';
const inteiro = (v) => Math.abs(v - Math.round(v)) < 1e-6;
export const noMeioDaGrade = (v) => inteiro((v - GC / 2) / GC); // centro de um quadrado da casa
export const naLinhaDaGrade = (v) => inteiro(v / GC); // borda entre dois quadrados
const mesmoLugar = (a, x, z) => Math.abs(a.x - x) < 0.01 && Math.abs(a.z - z) < 0.01;
export const fundacaoEm = (L, x, z) => L.pecas.some((o) => tipoPeca(o.k) === 'fundacao' && mesmoLugar(o, x, z));
// os dois quadrados dos lados de uma parede (r par = parede no eixo x, borda norte/sul; r ímpar = eixo z)
export const ladosDaBorda = (p) => ((p.r & 1) ? [[p.x - GC / 2, p.z], [p.x + GC / 2, p.z]] : [[p.x, p.z - GC / 2], [p.x, p.z + GC / 2]]);
// as quatro bordas de um quadrado da casa: [x, z, eixo (0 = x, 1 = z)]
export const bordasDoQuadrado = (x, z) => [[x, z - GC / 2, 0], [x, z + GC / 2, 0], [x - GC / 2, z, 1], [x + GC / 2, z, 1]];
const bordaEm = (L, x, z, eixo) => L.pecas.find((o) => tipoPeca(o.k) === 'borda' && (o.r & 1) === eixo && mesmoLugar(o, x, z));
const telhadoEm = (L, x, z) => L.pecas.some((o) => tipoPeca(o.k) === 'telhado' && mesmoLugar(o, x, z));
// por que a peça não pode ficar ali ('' = pode): dentro do lote, sem encostar em outra peça nem na horta, fora do herói
// Casa (2026-11-04): a fundação aceita móveis em cima; parede e telhado precisam de fundação (regras do Quimera).
// Área da base (André 2026-11-23: "queria poder pôr móveis na área destinada à base também, tipo fornalhas e fogão a
// lenha extra; ou até fundação, casa etc."): o lote 1 (do líder) também constrói dentro da paliçada (shared/base.js
// areaBase), menos em cima do salão, das torres e enfeites (A.sol) e no corredor do portão até o Baú do Clã (A.livre).
// godot-prototipo/construcao.gd _na_area_base repete a conta.
export function naAreaBase(R, A) {
  if (!A || foraDoLote(R, A)) return false;
  if (A.livre && cruza(R, A.livre)) return false;
  // terra da cidade (shared/base.js areaBase): os 4 cantos dentro do círculo
  if (A.raio && [[R[0], R[1]], [R[2], R[1]], [R[0], R[3]], [R[2], R[3]]].some(([x, z]) => Math.hypot(x - A.cx, z - A.cz) > A.raio)) return false;
  for (const o of A.sol || []) {
    if (Math.abs(o.x - (R[0] + R[2]) / 2) > o.hw + (R[2] - R[0]) / 2 + Math.abs(o.hd) + 1 || Math.abs(o.z - (R[1] + R[3]) / 2) > o.hd + (R[3] - R[1]) / 2 + Math.abs(o.hw) + 1) continue; // longe: nem amostra
    // caixa girada (cos, sen, hw, hd) contra o retângulo: amostra o retângulo a cada 0,5 m
    for (let x = R[0]; x <= R[2] + 0.001; x += Math.max(0.01, Math.min(0.5, (R[2] - R[0]) / 2))) for (let z = R[1]; z <= R[3] + 0.001; z += Math.max(0.01, Math.min(0.5, (R[3] - R[1]) / 2))) {
      const dx = x - o.x, dz = z - o.z, lx = dx * o.cos + dz * o.sen, lz = -dx * o.sen + dz * o.cos;
      if (Math.abs(lx) < o.hw + 0.05 && Math.abs(lz) < o.hd + 0.05) return false;
    }
  }
  return true;
}
// por que R ficou fora do terreno e da área da base/cidade (o aviso). godot-prototipo/construcao.gd _motivo_fora_area repete
function motivoForaArea(R, A, faz) {
  if (A?.raio) return [[R[0], R[1]], [R[2], R[1]], [R[0], R[3]], [R[2], R[3]]].some(([x, z]) => Math.hypot(x - A.cx, z - A.cz) > A.raio) ? `Fora da terra da cidade (${A.raio} m do centro)` : 'Aí fica um prédio da cidade';
  return A && !foraDoLote(R, A) ? 'Aí fica o salão, o portão ou o Baú do Clã' : faz === 'plantar' ? 'Só dá para plantar dentro do seu terreno' : 'Só dá para construir dentro do seu terreno';
}
export function motivoPeca(L, p, j, area = null) {
  const R = retPeca(p), T = tipoPeca(p.k);
  if (foraDoLote(R, L.def) && !naAreaBase(R, area)) return motivoForaArea(R, area, 'construir');
  const naHorta = () => Object.keys(L.horta).some((c) => { const [i, k] = c.split(',').map(Number); return cruza(R, [i, k, i + 1, k + 1]); });
  const emCima = () => j && j.x > R[0] - 0.35 && j.x < R[2] + 0.35 && j.z > R[1] - 0.35 && j.z < R[3] + 0.35;
  if (T === 'fundacao') {
    if (!noMeioDaGrade(p.x) || !noMeioDaGrade(p.z)) return 'Fora da grade da casa';
    if (fundacaoEm(L, p.x, p.z)) return 'Já tem fundação aqui';
    for (const o of L.pecas) if (tipoPeca(o.k) === 'movel' && cruza(R, retPeca(o))) return 'Lugar ocupado';
    if (naHorta()) return 'Tem horta aí';
    return '';
  }
  if (T === 'borda') {
    const eixo = p.r & 1;
    if (eixo ? !(naLinhaDaGrade(p.x) && noMeioDaGrade(p.z)) : !(noMeioDaGrade(p.x) && naLinhaDaGrade(p.z))) return 'Fora da grade da casa';
    if (!ladosDaBorda(p).some(([x, z]) => fundacaoEm(L, x, z))) return `${CONSTRUCOES[p.k].nome} vai na borda de uma fundação`;
    if (bordaEm(L, p.x, p.z, eixo)) return 'Já tem parede aqui';
    for (const o of L.pecas) if (tipoPeca(o.k) === 'movel' && cruza(R, retPeca(o))) return 'Lugar ocupado';
    if (emCima()) return 'Saia de cima do lugar';
    return '';
  }
  if (T === 'telhado') {
    if (!noMeioDaGrade(p.x) || !noMeioDaGrade(p.z)) return 'Fora da grade da casa';
    if (!fundacaoEm(L, p.x, p.z)) return 'O telhado vai em cima de uma fundação';
    if (telhadoEm(L, p.x, p.z)) return 'Já tem telhado aqui';
    const apoio = bordasDoQuadrado(p.x, p.z).some(([x, z, e]) => bordaEm(L, x, z, e))
      || [[GC, 0], [-GC, 0], [0, GC], [0, -GC]].some(([dx, dz]) => telhadoEm(L, p.x + dx, p.z + dz));
    if (!apoio) return 'Precisa de parede em volta (ou outro telhado do lado)';
    return '';
  }
  // o Galpão do Clã é oco: as outras peças cabem dentro dele (André 2026-11-30); dois galpões ou peça em cima da parede não
  const dentro = (g, q) => q[0] >= g[0] + 0.7 && q[2] <= g[2] - 0.7 && q[1] >= g[1] + 0.7 && q[3] <= g[3] - 0.7; // q dentro do retângulo g, longe da parede
  if (p.k === 'galpao' && L.pecas.some((o) => o.id !== p.id && o.k === 'galpao')) return 'Já tem um Galpão do Clã neste terreno';
  for (const o of L.pecas) if (o.id !== p.id && tipoPeca(o.k) !== 'fundacao' && tipoPeca(o.k) !== 'telhado' && cruza(R, retPeca(o)) && !(o.k === 'galpao' && dentro(retPeca(o), R)) && !(p.k === 'galpao' && dentro(R, retPeca(o)))) return 'Lugar ocupado';
  if (naHorta()) return 'Tem horta aí';
  if (emCima() && p.k !== 'galpao') return 'Saia de cima do lugar'; // o galpão é oco: dá para estar dentro dele
  return '';
}
// Peças sólidas da casa no terreno (shared/terreno.js, 2026-11-04): a fundação vira chão, parede e janela se escalam
// até o topo, a porta tem os batentes e a verga por cima (passa-se por baixo), e os telhados juntos viram um telhado
// só onde dá para ficar em pé. chao(x, z) = altura do chão sem as casas dos jogadores. Mesma conta no app (construcao.gd).
export function pecasCasaSolidas(L, chao) {
  const g = GC / 2, l = [], peca = (x, z, hw, hd, y1, base) => ({ casa: true, x, z, cos: 1, sen: 0, hw, hd, sobe: 0, y1, base, R: Math.hypot(hw, hd) });
  const F = L.pecas.filter((o) => tipoPeca(o.k) === 'fundacao'); // as fundações, separadas uma vez (antes cada piso passava por todas as peças)
  const piso = (x, z) => chao(x, z) + (F.some((o) => Math.abs(o.x - x) < g && Math.abs(o.z - z) < g) ? CASA.fundacao : 0);
  const cel = [];
  let topo = -Infinity;
  for (const p of L.pecas) {
    const T = tipoPeca(p.k);
    if (T === 'fundacao') l.push(peca(p.x, p.z, g, g, chao(p.x, p.z) + CASA.fundacao, chao(p.x, p.z)));
    else if (T === 'borda') {
      const eixo = p.r & 1, y0 = chao(p.x, p.z), y1 = Math.max(...ladosDaBorda(p).map(([x, z]) => piso(x, z))) + CASA.parede, e = CASA.espessura / 2 + 0.02;
      const ret = (u, hu, base, alto) => (eixo ? peca(p.x, p.z + u, e, hu, alto, base) : peca(p.x + u, p.z, hu, e, alto, base));
      if ((CONSTRUCOES[p.k]?.como || p.k) === 'porta') l.push(ret(-0.85, 0.3, y0, y1), ret(0.85, 0.3, y0, y1), ret(0, g + 0.15, y1 - CASA.parede + CASA.porta, y1));
      else l.push(ret(0, g + 0.15, y0, y1));
    } else if (T === 'telhado') { cel.push([p.x, p.z, p.r | 0]); topo = Math.max(topo, piso(p.x, p.z) + CASA.parede); }
  }
  if (cel.length) {
    const tem = new Set(cel.map(([x, z]) => x + ',' + z)), seg = [];
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of cel) {
      if (!tem.has((x - 2 * g) + ',' + z)) seg.push([x - g, z - g, x - g, z + g]);
      if (!tem.has((x + 2 * g) + ',' + z)) seg.push([x + g, z - g, x + g, z + g]);
      if (!tem.has(x + ',' + (z - 2 * g))) seg.push([x - g, z - g, x + g, z - g]);
      if (!tem.has(x + ',' + (z + 2 * g))) seg.push([x - g, z + g, x + g, z + g]);
      x0 = Math.min(x0, x - g - CASA.beiral); x1 = Math.max(x1, x + g + CASA.beiral);
      z0 = Math.min(z0, z - g - CASA.beiral); z1 = Math.max(z1, z + g + CASA.beiral);
    }
    l.push({ casa: true, cel, seg, g, base: topo, beiral: CASA.beiral, inclina: CASA.inclina, max: CASA.telhaMax, x0, z0, x1, z1,
      x: (x0 + x1) / 2, z: (z0 + z1) / 2, cos: 1, sen: 0, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, sobe: 0, y1: topo, R: Math.hypot(x1 - x0, z1 - z0) / 2,
      rampa: rampasTelhado(cel, 2 * g, CASA.telhaSobe) }); // telhado em rampa (2026-11-05): alturaTelhado usa as rampas
  }
  return l;
}
// o que impede desmontar a peça ('' = pode): fundação com parede ou telhado em cima
export function motivoDesmontar(L, p) {
  if (tipoPeca(p.k) !== 'fundacao') return '';
  if (telhadoEm(L, p.x, p.z)) return 'Tire o telhado de cima primeiro';
  for (const [x, z, e] of bordasDoQuadrado(p.x, p.z)) {
    const b = bordaEm(L, x, z, e); if (!b) continue;
    if (!ladosDaBorda(b).some(([qx, qz]) => !mesmoLugar(p, qx, qz) && fundacaoEm(L, qx, qz))) return 'Tire as paredes de cima primeiro';
  }
  return '';
}
// por que não dá para arar o quadrado (i, k) de 1 m ('' = dá)
export function motivoHorta(L, i, k, area = null) {
  const R = [i, k, i + 1, k + 1];
  // área comum da base do clã também (André 2026-11-23: "por móveis, fundação e arar terreno na área comum do Clan")
  if (foraDoLote(R, L.def) && !naAreaBase(R, area)) return motivoForaArea(R, area, 'plantar');
  for (const o of L.pecas) if (cruza(R, retPeca(o))) return 'Lugar ocupado';
  // folga de 1 m da casa (André 2026-11-22: a textura da terra arada sobe pela parede): perto de parede, fundação ou telhado não ara.
  // Horta que já existia fica. godot-prototipo/construcao.gd motivo_horta repete a conta.
  for (const o of L.pecas) {
    const t = CONSTRUCOES[o.k]?.tipo;
    if (t !== 'borda' && t !== 'fundacao' && t !== 'telhado') continue;
    const r = retPeca(o);
    if (cruza(R, [r[0] - HORTA_FOLGA_CASA, r[1] - HORTA_FOLGA_CASA, r[2] + HORTA_FOLGA_CASA, r[3] + HORTA_FOLGA_CASA])) return 'Perto demais da casa: deixe 1 m de folga para arar';
  }
  return '';
}
const HORTA_FOLGA_CASA = 1;

// troca: o item sem a quantidade, em texto (para conferir se ainda é o mesmo) e de volta com n unidades
const chaveItem = (it) => JSON.stringify({ ...it, n: undefined });
function itemDaChave(chave, n) { const it = JSON.parse(chave); return ehEquip(it.k) ? it : { ...it, n }; }

// o que a morte custou, para o aviso de quando levanta (MORTE)
export const textoPenalidade = (pen) => (pen.ouro ? `. Perdeu ${pen.ouro} de ouro` : '') + (pen.xp ? `. Perdeu ${pen.xp} de XP` : '') + (pen.semDesgaste ? '. Morte na guerra: o equipamento não desgasta' : '. O equipamento desgastou')
  + (pen.quebrou.length ? `; quebrou: ${pen.quebrou.join(', ')} (o Tomás conserta)` : '');

// FASE 3, Parte 7b: em cima de um cais de madeira (mapa.cais) também se anda, mesmo por cima do mar
export function naCais(mapa, x, z) {
  for (const c of mapa.cais || []) {
    const ox = x - c.x, oz = z - c.z, u = ox * Math.sin(c.ry) + oz * Math.cos(c.ry), v = ox * Math.cos(c.ry) - oz * Math.sin(c.ry);
    if (Math.abs(u) <= c.d / 2 + 0.3 && Math.abs(v) <= c.w / 2 + 0.3) return c;
  }
  return null;
}

// quem bateu no NPC por último (aprender com a morte, shared/amiga.js): só o que importa, sem segurar o monstro
const golpeDe = (e) => ({ tipo: e.tipo, nivel: e.nivel || 1, hc: e.hc || null, bm: !!e.bm });

// texto do buff da comida para o aviso (André 2026-11-24): "+5% de dano e +2% de crítico"
const NOMES_BUFF = { dano: 'de dano', defesa: 'de defesa', critico: 'de crítico', regenMana: 'na volta da mana' };
const textoBuff = (B) => Object.entries(B.b).map(([k, v]) => `+${Math.round(v * 100)}% ${NOMES_BUFF[k] || k}`).join(' e ');

const GRADE_COL = { tam: 8, folga: 3 }, NADA_COL = []; // Simulacao.gradeColisao
// um Map que conta as mudanças (set, delete e clear) em `mudou`; o resto é o Map de sempre. Quem guarda o que leu dele de
// um passo para o outro sabe quando ler de novo: os coletáveis (this.coletaveis) e o lugar de cada veio batido no envio
// (server/visao.js lugaresVeios; 2026-12-08, desempenho do servidor)
export class MapaContado extends Map {
  constructor(entradas) {
    super(); Object.defineProperty(this, 'mudou', { value: 0, writable: true }); // fora das chaves do objeto (Object.keys, JSON)
    if (entradas) for (const [k, v] of entradas) super.set(k, v);
  }
  set(k, v) { this.mudou++; return super.set(k, v); }
  delete(k) { this.mudou++; return super.delete(k); }
  clear() { this.mudou++; return super.clear(); }
}
const CEL_INIM = 24; // m: lado da célula da grade de monstros (posInimigos)
export class Simulacao {
  constructor(mapa) {
    this.mapa = mapa;
    this.tempo = 0;
    this.jogadores = new Map();
    // painel do clã (página leve, André 2026-11-24): sessão -> conta de quem está com o painel aberto. Sem corpo no mundo,
    // mas conta como gente online (genteOnline): o mundo fica ligado e os recrutas dele ficam no mundo fazendo a ordem
    this.paineis = new Map();
    this.amiga = null; this.amigaDono = null; this.amigaFalam = new Set(); // Cecília (shared/amiga.js): o corpo dela, quem ela acompanha e quem pode conversar
    this.AMIGA = AMIGA; // a definição dela (dados.js); os outros amigos virtuais (Dario, André 2026-11-11) são contextos com os próprios campos
    this.amigosIa = [this, ...AMIGOS_VIRTUAIS.filter((d) => d !== AMIGA && npcNoMundo(d)).map((d) => contextoDeAmigo(this, d))];
    for (const d of RIVAIS) this.amigosIa.push(contextoDeAmigo(this, d)); // a Geada: Kira, Rufo e Lis (Chama x Geada, André 2026-11-18)
    this.inimigos = [];
    this.projeteis = [];
    this.campos = [];
    this.timers = [];
    this.eventos = [];
    this.proxId = 1;
    this.ator = null; // quem está agindo agora: vai junto nos eventos (campo "de"), para o celular não repetir o efeito que ele já mostrou
    // pedras: o herói usa a altura de verdade (pode subir); os inimigos só contornam um círculo
    this.terreno = new Terreno(mapa);
    const vila = mapa.vila || { casas: [], arvores: [] };
    // onde se coleta (Parte 3): veios do Minerador (v0, v1...) e as árvores do Lenhador (a0, a1...). MapaContado: o envio
    // (server/visao.js) guarda o lugar de cada veio batido enquanto nada aqui muda
    this.coletaveis = new MapaContado([
      ...(mapa.veios || []).map((v, i) => ['v' + i, { id: 'v' + i, tipo: v.tipo, x: v.x, z: v.z, r: VEIO_RAIO * (TAMANHO_VEIO[v.tipo] ?? 1), ...(v.mina ? { mina: v.mina } : {}), ...(v.y != null ? { y: v.y } : {}) }]),
      ...vila.arvores.map((a, i) => ['a' + i, { id: 'a' + i, tipo: 'arvore', x: a.x, z: a.z, r: 0.32 * a.s }]),
      // todas as árvores da mata também dão lenha (pedido do André 2026-11-03): m0, m1...
      ...(mapa.mata || []).map((a, i) => ['m' + (a.n ?? i), { id: 'm' + (a.n ?? i), tipo: 'arvore', x: a.x, z: a.z, r: 0.32 * a.s }]),
      // pedras e galhos soltos no chão (André 2026-11-07): pega com a mão; não são sólidos (s0, s1...)
      ...(mapa.soltos || []).map((o, i) => ['s' + i, { id: 's' + i, tipo: o.tipo, x: o.x, z: o.z, r: 0.35, ry: o.ry, solto: true }]),
    ]);
    this.obstaculos = [...mapa.obstaculos, ...vila.arvores.map((a) => ({ x: a.x, z: a.z, r: 0.32 * a.s })), ...(mapa.veios || []).map((v, i) => ({ x: v.x, z: v.z, r: VEIO_RAIO * (TAMANHO_VEIO[v.tipo] ?? 1), veio: 'v' + i, ...(v.y != null ? { alto: v.y + 2.5 } : {}) })), // veio: some quando esgota (veioVazio)
      ...(mapa.npcs || []).map((n) => ({ x: n.x, z: n.z, r: 0.3, gente: 1 })), ...this.terreno.postes, // gente: NPC não tapa a magia (visaoLivre)
      ...(mapa.treino || []).map((t) => ({ x: t.x, z: t.z, r: TREINO.raio, alto: TREINO.alto, semTopo: 1 }))]; // ninguém fica em pé no espantalho
    // casas: retângulo girado (meia largura / meia profundidade); inimigos não atravessam, o herói escala (shared/terreno.js)
    this.casas = vila.casas.map((c) => ({ x: c.x, z: c.z, cos: Math.cos(c.ry), sin: Math.sin(c.ry), hw: c.w / 2 + 0.35, hd: c.d / 2 + 0.35 }));
    // as casas das mini vilas do mundo grande (história v2, Entrega 3): monstro e NPC dão a volta (o piso da ferraria não conta)
    for (const c of mapa.casasMundo || []) if (!c.piso) this.casas.push({ x: c.x, z: c.z, cos: Math.cos(c.ry), sin: Math.sin(c.ry), hw: c.hw + 0.35, hd: c.hd + 0.35 });
    this.obstaculosRocha = this.terreno.rochas.map((r) => ({ x: r.x, z: r.z, r: r.R * 0.62 }));
    // árvores da mata (são muitas): numa grade de 6 m, cada um só confere as de perto (pertoNaMata)
    this.mata = new Map();
    for (const a of mapa.mata || []) {
      const k = Math.floor(a.x / 6) * 10007 + Math.floor(a.z / 6);
      if (!this.mata.has(k)) this.mata.set(k, []);
      this.mata.get(k).push({ x: a.x, z: a.z, r: 0.32 * a.s, ...(a.y ? { base: a.y } : {}) }); // base: chão da árvore do mundo grande
    }
    // ruínas, rochedos, troncos caídos e pedras da mata (MAPA_CLAREIRA.cenario): na mesma grade (são todos menores que 2 m
    // de raio, e quem pergunta olha as 9 casas em volta)
    for (const o of mapa.cenario?.solidos || []) {
      const k = Math.floor(o.x / 6) * 10007 + Math.floor(o.z / 6);
      if (!this.mata.has(k)) this.mata.set(k, []);
      this.mata.get(k).push({ x: o.x, z: o.z, r: o.r, ...(o.alto != null ? { alto: o.alto } : {}), ...(o.arena ? { arena: 1 } : {}) });
    }
    this.refazerTampos();
    this.escadas = (mapa.escadas || []).map((e) => ({ ...e, alt: this.terreno.altura(e.topo.x, e.topo.z) }));
    mapa.inimigos.forEach((sp) => this.criarInimigo(sp));
    // campos de caça (CACA, regra do Quimera): cada vaga tem um índice v fixo (depois dos inimigos parados) e já começa cheia
    let v = mapa.inimigos.length;
    this.bossVolta = {}; this.camposBoss = []; // bosses de mundo: hora (ms) em que cada um pode nascer de novo e as poças no chão
    this.cacas = (mapa.caca || []).map((def, ci) => {
      const c = { def, vagas: def.tipos.map((tipo, k) => ({ tipo, k, v: v + k, g: Math.floor(k / def.n), e: null })), nx: 0, t: 0, nxg: [] };
      v += def.tipos.length;
      if (def.boss) c.boss = { id: def.boss, def: BOSSES_MUNDO[def.boss] }; // boss de mundo: nasce pela hora salva (passoBosses)
      else for (const vg of c.vagas) this.nascerNaCaca(c, ci, vg, true);
      return c;
    });
    // espantalhos de treino (TREINO): o v deles vem depois das vagas dos campos de caça
    (mapa.treino || []).forEach((sp, k) => this.criarInimigo({ ...sp, v: v + k }));
    v += (mapa.treino || []).length;
    // Escolta do Clã (shared/missao-cla.js): CLA.missao.vagas lugares fixos para os monstros das emboscadas (o app só
    // mostra monstro com v conhecido; antes da dungeon, que nasce aos poucos no app)
    this.vMissao = v; v += CLA.missao.vagas;
    // Dungeons de Aethra (shared/corrida.js): lugares v dos monstros das corridas (cada time vê só os da corrida dele)
    this.vCorrida = v; v += CORRIDA.vagas;
    // dungeon da montanha (2026-11-06): cada monstro das salas tem um v fixo depois do espantalho, mas o corpo só existe
    // enquanto tem alguém lá dentro (passoCaverna)
    this.dungeon = mapa.dungeon ? { def: mapa.dungeon, vazia: 0, salas: mapa.dungeon.salas.map((S) => ({ def: S, ativa: false, limpa: 0,
      vagas: S.pontos.map((pt) => ({ pt, v: v++, e: null })) })) } : null;
    // zonas de mineração (MINA): o minério de cada pedra é de todos (cargas e hora de voltar por veio)
    this.minas = new Map((mapa.mina || []).map((z) => [z.id, z]));
    this.veiosComuns = new Map();
    this.iniciarPlantio(); // árvores plantadas pelos jogadores (shared/plantio.js)
    this.packsChao = []; // packs largados no chão (shared/transporte.js)
    this.spots = this.criarSpots(); // spots de pesca (PESCA.spots): cada vaga nasce num lago, dura e volta noutro lugar
    // Vila dos Lotes (construção e fazenda): dono, peças e horta de cada lote. O servidor põe o que está salvo
    // (carregarLotes) e grava o que mudou (lotesParaSalvar). dono = chave da conta (j.conta).
    this.lotes = new Map((mapa.lotes || []).map((l) => [l.id, { def: l, dono: null, nomeDono: '', pecas: [], horta: {}, prox: 1 }]));
    this.lotesMudados = new Set();
    this.lotesSoltos = new Set(); // vendidos de volta para o jogo (lotesParaSalvar grava sem dono)
    this.basesCla = {}; this.basesDesenho = {}; this.solidosBase = []; // bases dos clãs (shared/base.js; o servidor carrega com carregarBases)
  }
  // árvores da mata nas 9 casas da grade em volta de (x, z)
  pertoNaMata(x, z) {
    if (!this.mata.size) return [];
    const i = Math.floor(x / 6), j = Math.floor(z / 6), l = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const c = this.mata.get(a * 10007 + b); if (c) l.push(...c); }
    return l;
  }
  // nasce um monstro na vaga do campo de caça, num ponto ao acaso (longe dos jogadores, fora de pedra, árvore e casa)
  nascerNaCaca(c, ci, vg, inicio = false) {
    const d = c.def;
    // espalhados (André 2026-11-29, CACA_RITMO.afasta): longe dos outros vivos do campo; sem lugar com folga, o mais afastado
    const outros = c.vagas.filter((o) => o !== vg && o.g === vg.g && o.e && !o.e.morto).map((o) => o.e.casa || o.e);
    let melhor = null;
    for (let t = 0; t < 16; t++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (d.centros ? d.rg : d.r * d.ate), [cx, cz] = d.centros ? d.centros[vg.g] : [d.x, d.z], x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (!inicio && [...this.jogadores.values()].some((j) => !j.morto && Math.hypot(j.x - x, j.z - z) < d.longe)) continue;
      if (this.obstaculos.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + 0.8) || !dentroDoMapa(this.mapa, x, z, 2.2)) continue;
      // covil dentro de caverna do mundo grande: nasce no túnel, longe da parede
      const C = d.tunel && TUNEIS.find((t) => t.id === d.tunel), c = C && noTunel(C, x, z);
      if (C && (!c || c.d > c.l - 1)) continue;
      const folga = outros.reduce((m, o) => Math.min(m, Math.hypot(o.x - x, o.z - z)), Infinity);
      if (!melhor || folga > melhor.folga) melhor = { x, z, C, folga };
      if (folga >= (d.afasta || 0)) break;
    }
    if (!melhor) return false;
    const { x, z, C } = melhor;
    vg.e = this.criarInimigo({ tipo: vg.tipo, x, z, caca: ci, vaga: vg.k, v: vg.v, nivel: d.nivel || 1, ...(C ? { tunel: C.id } : {}) });
    return true;
  }
  // Quimera (znSp): a cada "passo" s, se falta monstro, nasce um; o próximo em "rapido" s com menos da metade, senão "normal" s
  passoCacas(dt) {
    this.cacas.forEach((c, ci) => {
      const d = c.def;
      if (c.boss) return; // boss de mundo: passoBosses
      c.t -= dt; if (c.t > 0) return;
      c.t = d.passo;
      for (let g = 0; g < (d.grupos || 1); g++) { // cada grupo tem o seu relógio (um campo sem grupos = grupo 0)
        const dele = c.vagas.filter((vg) => vg.g === g), vivos = dele.filter((vg) => vg.e).length, vaga = dele.find((vg) => !vg.e);
        if (!vaga || this.tempo < (c.nxg[g] || 0)) continue;
        c.nxg[g] = this.tempo + (this.nascerNaCaca(c, ci, vaga) ? (vivos < d.n / 2 ? d.rapido : d.normal) : d.rapido);
      }
    });
  }

  // ---------- entidades ----------
  novoCorpo(extra) {
    return { id: 'e' + this.proxId++, x: 0, z: 0, ry: 0, trava: 0, defesa: 0, morto: false, anim: 'Idle',
      acao: null, acaoSeq: 0, dash: null, y: 0, vy: 0, chao: true, esc: null, ...extra };
  }
  // opcoes.podeCriar: personagem ainda não foi criado (o criador abre uma vez só); opcoes.aparencia: a que já foi criada
  // opcoes.progresso: nível, atributos e skills guardados na conta (shared/progresso.js)
  adicionarJogador(id, nome, visual, { podeCriar = false, aparencia = null, progresso = null, testador = false, conta = null, robo = false, combateTeste = false } = {}) {
    const n = this.mapa.nascimento;
    const j = this.novoCorpo({ id, tipo: 'jogador', nome: nome || 'Andarilho', x: n.x + (Math.random() - 0.5) * 3, z: n.z + (Math.random() - 0.5) * 3,
      vida: HEROI.vida, vidaMax: HEROI.vida, mana: HEROI.mana, build: [...BUILD_PADRAO], cds: {}, entrada: { mx: 0, mz: 0, correr: false },
      fila: null, modo: 'Espada', missoes: {}, falas: {}, sta: 0, staT: 0, semFolego: false, seguida: { k: 1, t: -9 }, combateAte: 0, ciente: false, coleta: null, coletas: {}, pulos: 0, puloT: 9, mortal: 0, pouso: 0, empurra: 0, bloqueado: false, arrancada: null, arrancadaNoAr: false, combos: {},
      visual: visualValido(visual) ? visual : PERSONAGEM_PADRAO, podeCriar: !!podeCriar });
    if (aparencia) j.aparencia = aparenciaValida(aparencia);
    j.conta = conta != null ? 'c' + conta : 'n:' + j.nome; // dono do lote (sem contas: o nome)
    j.prog = progressoValido(progresso);
    this.loreAparencia(j);
    // combate de teste (COMBATE_TESTE, André 2026-11-27): só o robô de testes. Na primeira entrada com a marca nova ele
    // zera tudo (nível, itens, ouro, skills) e começa do Nv 1, com a história dada como feita (sem névoa, só grind) e
    // todos os totens (ele não sabe barco nem navio). André: 'não tem mais trava da névoa... é só grind'
    if (combateTeste) { if (j.prog.ctz !== COMBATE_TESTE.zerar) { j.prog = progressoValido(null); j.prog.ctz = COMBATE_TESTE.zerar; j.prog.hist = { ...histNova(), p: HISTORIA.length }; j.prog.totens = TOTENS.lista.map((t) => t.id); j.progSujo = true; } j.prog.ct = 1; const U = COMBATE_TESTE.upgrade; if (U?.v && (!U.so || U.so === combateTeste) && j.prog.ctu !== U.v) { for (const [l, it] of Object.entries(U.equip || {})) { const v = itemValido(it); if (v && LUGARES.includes(l) && ITENS[v.k].lugar === l) j.prog.equip[l] = v; } j.prog.ctu = U.v; j.progSujo = true; } } else delete j.prog.ct; // upgrade manual (COMBATE_TESTE.upgrade; so = só o guerreiro ou só o mago, 2026-12-01)
    // o Estábulo (André 2026-12-19: "vamos comprar cavalo e não mais ganhar do nada quando pega level"): quem já montava antes
    // dele (a montaria já liberada) fica com o cavalo; conta nova ou abaixo do nível compra no Estábulo de uma cidade
    if (j.prog.cavMig !== 1) { j.prog.cavMig = 1; if (liberado(j.prog, 'lobo')) j.prog.cavalo = 1; j.progSujo = true; }
    if (j.prog.modo === 'Magia') j.modo = 'Magia'; // entra com a arma da última vez (André 2026-11-24)
    if (testador && CONTA_TESTE.paginas) liberarPaginas(j.prog, MOCHILA_PAGINAS); // conta de teste do André: as 4 páginas da mochila liberadas
    else if (testador && j.prog.devPag !== CONTA_TESTE.devolver) { devolverPaginas(j.prog); j.prog.devPag = CONTA_TESTE.devolver; } // André 2026-11-11: compra como todo mundo
    j.testador = !!testador;
    if (testador) this.devolverFornalha(j); // bug da fornalha (André 2026-11-30): barras, lenha e carvão perdidos
    if (testador) this.presentePasses(j); // 50 passes de cada dungeon para testar (André 2026-12-14)
    this.pecasVelhasCidade?.(j); // torre, cerca, arco, salão e forja a mais viram material (a aba Clã saiu, André 2026-12-19)
    if (testador && PRESENTE_TESTE.rastreio && j.prog.rgDado !== 1 && guardar(j.prog.mochila, { k: 'rastreio', n: GUERRA.radar.presente })) { j.prog.rgDado = 1; j.progSujo = true; } // Pó de rastreio de presente para testar (André 2026-11-22)
    if (robo) j.robo = true; // robô de testes (ferramentas/robo): não negocia, não compra terreno, não puxa o nível dos NPCs
    this.arrumarNoCais?.(j); // cais em pente (André 2026-12-16): carrinho fora do píer, navio numa vaga livre
    this.nascerOndeSaiu(j);
    if (!robo) this.fecharMesPatente(j); // Patente de Guerra: prêmio do mês que fechou enquanto estava fora
    this.conferirTitulos(j, true); // conta de antes dos títulos: já ganha os que o progresso merece (sem faixa)
    this.aplicarStatus(j, true);
    j.sta = j.staMax;
    j.amigos = new Map(); // conta do amigo -> nome (o servidor carrega da conta: definirAmigos)
    j.pedidosRec = new Map(); j.pedidosEnv = new Map(); // pedidos a distância (busca por nome): recebidos e enviados, conta -> nome
    j.time = null;
    j.entrouT = this.tempo; // quando entrou na sala (o NPC amigo diz "olha quem apareceu", shared/amiga.js reagirAmiga)
    this.jogadores.set(id, j);
    this.avisarProg(j);
    return j;
  }
  removerJogador(id) {
    const j = this.jogadores.get(id);
    if (j?.pvp) this.sairArena(j, 'saiu'); // Arena PvP: volta para o lugar de antes (a conta guarda esse)
    if (this.filaPvp) this.filaPvp = this.filaPvp.filter((f) => f.id !== id);
    if (j?.troca) this.fecharTroca(j.troca, `${j.nome} saiu do jogo: a troca foi desfeita`);
    if (j?.time && !this.ausentarDoTime(j)) this.sairDoTime(j, `${j.nome} saiu do jogo`); // caiu/deslogou: a vaga fica TIME.ausencia s
    this.jogadores.delete(id);
    if (j) for (const o of this.jogadores.values()) if (o.amigos?.has(j.conta)) this.enviarAmigos(o); // amigo ficou offline
  }
  // Queda curta (André 2026-11-12, "se a internet cair por alguns segundos... ele vai voltar"): o jogo entrou de novo
  // com outra sessão. O herói novo assume o lugar do antigo no time e com a Cecília/Dario (dono, quem conversa, mensagens
  // na fila), para nada se desfazer. Chamar antes de tirar o antigo do mundo (removerJogador não desfaz mais o time).
  trocarSessao(velho, novo) {
    const v = this.jogadores.get(velho), n = this.jogadores.get(novo);
    if (!v || !n || velho === novo) return false;
    const T = v.time;
    if (T && !n.time) {
      T.membros = T.membros.map((k) => (k === velho ? novo : k));
      if (T.lider === velho) T.lider = novo;
      n.time = T; v.time = null;
      this.mudouTime(T);
    }
    for (const ctx of this.amigosIa) {
      const falava = ctx.amigaFalam?.delete(velho);
      if (falava) ctx.amigaFalam.add(novo);
      if (ctx.amigaDono === velho) ctx.amigaDono = novo;
      const ia = ctx.amiga?.ia;
      if (ia?.chatFila) for (const e of ia.chatFila) if (e.para === velho) e.para = novo;
    }
    this.enviarAmigosDe([n]);
    return true;
  }
  // ---------- onde o herói estava (André 2026-11-03) ----------
  // Saiu do jogo longe da vila: entra de volta no mesmo lugar. Só a morte (ou o Voltar para a vila) leva para a praça.
  nascerOndeSaiu(j) {
    const q = j.prog.pos; if (!q) return;
    if (this.nascerNaAgua(j, q)) return;
    const chao = this.terreno.altura(q.x, q.z, q.y + 0.3); // dentro de casa: o piso, não o telhado de cima (André 2026-11-05)
    if (!(dentroDoMapa(this.mapa, q.x, q.z) || naCais(this.mapa, q.x, q.z)) || q.y < chao - 0.6 || q.y > chao + ORCAMENTO.altura) { delete j.prog.pos; return; } // o mapa mudou: vila
    if (zonaFechadaEm(j.prog, q.x, q.z)) { delete j.prog.pos; return; } // saiu numa zona que agora está na névoa: vila
    Object.assign(j, { x: q.x, y: Math.max(q.y, chao), z: q.z, ry: q.ry, chao: q.y - chao < 0.15 });
    // saiu do jogo lá dentro da caverna (já tinha usado o passe): volta lá dentro com a entrada valendo
    const cv = dentroDaCaverna(TUNEL, j.x, j.z, j.y + 0.3); if (cv && cv.s > CAVERNA.porta) j.caverna = { desde: this.tempo };
    // dentro de uma dungeon de grade (ou do pedaço de gruta depois do selo): a corrida acabou com a saída, então volta
    // para fora do selo dela (senão ficava preso lá dentro sem a entrada valendo)
    else if (this.alemDoSelo(j.x, j.z, j.y)) {
      const G = this.dungeonEm(j.x, j.z, j.y);
      if (G) { const A = G.T.amostras, a = A[Math.max(0, Math.min(A.length - 1, Math.round((G.porta - 4) / (G.T.def?.passo || 1))))]; Object.assign(j, { x: a.x, z: a.z, y: this.terreno.altura(a.x, a.z, a.y + 1), chao: true }); }
    }
  }
  // saiu (ou o servidor reiniciou: todo merge) no mar ou no lago (André 2026-12-09: "estava com os packs nas costas, em
  // cima do mercante, e aí reiniciou o servidor, fui parar na Vila da Clareira"). O mar fica fora da terra do mapa e o
  // convés fica muito acima do fundo, então a conta de baixo mandava para a vila. Agora: em cima do próprio navio (que
  // ficou estacionado ali, transporte.js progParaSalvar), volta no convés; na água sem navio (barquinho volta para a
  // mochila), volta nadando ali. true = já pôs o herói.
  nascerNaAgua(j, q) {
    const nv = j.prog.navio?.chao;
    if (nv && noConves([nv], q.x, q.z)) {
      Object.assign(j, { x: q.x, z: q.z, y: AGUA.nivel + VEICULOS.navio.solido.conves, ry: q.ry, vy: 0, chao: true });
      return true;
    }
    if (dentroDoMapa(this.mapa, q.x, q.z) || naCais(this.mapa, q.x, q.z) || !(marNadavel(q.x, q.z) || noLago(q.x, q.z))) return false;
    if (zonaFechadaEm(j.prog, q.x, q.z)) return false;
    Object.assign(j, { x: q.x, z: q.z, y: AGUA.nivel, ry: q.ry, vy: 0, chao: false });
    return true;
  }
  // guarda no progresso onde o herói está (vai para a conta junto com o resto, a cada 15 s e quando ele sai)
  guardarPosicao(j) {
    if (j.pvp) { const d = j.pvp.de; j.prog.pos = { x: r2(d.x), y: r2(d.y), z: r2(d.z), ry: r2(d.ry) }; j.progSujo = true; return; } // na Arena PvP: guarda o lugar de antes
    if (j.morto || j.criando || j.esc) return;
    const q = j.prog.pos;
    if (q && Math.hypot(q.x - j.x, q.z - j.z) < 1 && Math.abs(q.y - j.y) < 0.5) return;
    j.prog.pos = { x: r2(j.x), y: r2(j.y), z: r2(j.z), ry: r2(j.ry) };
    j.progSujo = true;
  }
  // ---------- Voltar para a vila (botão da casinha no menu do topo) ----------
  // Canalização lenta parado; andar, atacar, pular, coletar, levar dano ou tocar de novo cancela. Recarga de 10 min só quando chega.
  voltarVila(id) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.criando) return;
    if (j.vila) return this.cancelarVila(j, null); // tocou de novo na casinha: desiste
    if (this.motivoCarga(j)) return this.evento({ t: 'aviso', para: id, texto: this.motivoCarga(j) }); // pack não teleporta (Quimera)
    const V = VOLTA_VILA, falta = (j.prog.vilaAte || 0) - Date.now();
    if (falta > 0) return this.evento({ t: 'aviso', para: id, texto: `Voltar para a vila: pronto em ${Math.ceil(falta / 60000)} min` });
    const n = this.destinoCasa(j);
    if (Math.hypot(j.x - n.x, j.z - n.z) < (n.base ? 6 : V.vila)) return this.evento({ t: 'aviso', para: id, texto: n.base ? 'Você já está na base' : 'Você já está na vila' });
    if (j.esc || !j.chao) return;
    if (j.coleta) this.pararColeta(j);
    if (j.canal) this.cancelarCanal(j);
    j.montado = null;
    const v = j.vila = { x: j.x, z: j.z };
    this.evento({ t: 'vila', id: j.id, fase: 'comeca', dur: V.canal });
    this.depois(V.canal, () => { if (j.vila === v && !j.morto && this.jogadores.get(j.id) === j) this.chegarNaVila(j); });
  }
  cancelarVila(j, motivo = 'Volta para a vila cancelada') {
    if (!j?.vila) return;
    if (motivo && j.vila.guilda) motivo = motivo.replace('Volta para a vila cancelada', 'Voltar à Guilda cancelado').replace('volta para a vila', 'volta à Guilda'); // Voltar à Guilda
    if (motivo && j.vila.totem) motivo = motivo.replace('Volta para a vila', 'Viagem').replace('volta para a vila', 'viagem'); // totem de teleporte
    j.vila = null;
    this.evento({ t: 'vila', id: j.id, fase: 'cancela' });
    if (motivo) this.evento({ t: 'aviso', para: j.id, texto: motivo });
  }
  // para onde a casinha leva (André 2026-11-23: "O botão casa agora vai pra a base"): a frente do Baú do Clã, na porta do
  // salão da base do clã; quem não tem base volta para a vila do começo, como sempre
  // Com cidade (André 2026-12-19: "o recall da cidade tem que ser dentro da casa do governador... tô nascendo dentro do
  // galpão"): dentro da Casa do Governador pronta (CIDADE.governador.chegada, no espaço da casa); em obra, na frente dela
  destinoCasa(j) {
    const B = this.baseDe?.(j), D = B && this.basesDesenho?.[B.k];
    if (D && B.cidade) { const [gx, gz] = B.cidade.gov ? [0, 9] : CIDADE.governador.chegada; return { x: B.x + gx, z: B.z + gz, base: true }; }
    const b = D && (this.bauBase(B) || D.frente);
    return b ? { x: b.x, z: b.z + 2.5, base: true } : this.mapa.nascimento;
  }
  chegarNaVila(j) {
    const para = j.vila?.para; // recruta indo ao Baú do Clã (recallRecruta, shared/cla.js)
    j.vila = null;
    const n = para || this.destinoCasa(j), x0 = j.x, z0 = j.z;
    const x = n.x + (Math.random() - 0.5) * 3, z = n.z + (Math.random() - 0.5) * 3, y = this.terreno.altura(x, z);
    Object.assign(j, { x, y, z, vy: 0, chao: true, dash: null, arrancada: null, esc: null, trava: 0, acao: null });
    j.cliente = null; j.orcT = null; // a próxima posição do celular já é a da vila
    j.prog.vilaAte = Date.now() + VOLTA_VILA.cd * 1000;
    delete j.prog.pos;
    this.avisarProg(j); // o app mostra a recarga na casinha
    this.evento({ t: 'vila', id: j.id, fase: 'chegou', x0: r2(x0), z0: r2(z0), x: r2(x), y: r2(y), z: r2(z) });
  }
  // ---------- Totens de teleporte (André 2026-11-10, TOTENS em shared/dados.js) ----------
  // passou perto a pé: o totem fica descoberto e vira o lugar de renascer (o último tocado)
  tocarTotem(j, t) {
    const lista = j.prog.totens || (j.prog.totens = []);
    const novo = !lista.includes(t.id);
    this.historia(j, 'totem', { k: t.id }); // história v2 (Entrega 4): "toque o totem"
    if (!novo && j.prog.totem === t.id) return;
    if (novo) lista.push(t.id);
    j.prog.totem = t.id; j.progSujo = true;
    this.avisarProg(j);
    this.evento({ t: 'totem', para: j.id, id: t.id, novo });
    this.evento({ t: 'aviso', para: j.id, texto: novo ? `Totem descoberto: ${t.nome}. Se cair, você renasce aqui` : `Você renasce aqui agora: ${t.nome}` });
  }
  // perto de um totem, pediu para ir a outro: canaliza parado (o mesmo jeito da casinha: andar ou dano cancela) e paga
  irTotem(id, para) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.criando) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (j.vila) return this.cancelarVila(j, null); // pediu de novo: desiste
    // os Totens das cidades (CIDADE.predios.totem, André 2026-12-19): saída e destino só para a raça da cidade, sem precisar conhecer
    const TC = this.totensCidade?.() || [], raca = this.racaDe?.(j) || 'chama';
    const de = totemPerto(j.x, j.z, TOTENS.usar + 0.5) || TC.find((t) => Math.hypot(t.x - j.x, t.z - j.z) < TOTENS.usar + 0.5), D = TOTENS.lista.find((t) => t.id === para) || TC.find((t) => t.id === para);
    if (!de) return aviso('Chegue perto de um totem');
    if (de.cidade && de.raca !== raca) return aviso('Este totem é de uma cidade da outra raça');
    if (!D || D.id === de.id) return;
    if (D.cidade ? D.raca !== raca : !(j.prog.totens || []).includes(D.id)) return aviso(D.cidade ? 'Só as cidades da sua raça recebem você' : `Você ainda não visitou o totem ${D.nome}`);
    { const Z = zonaFechadaEm(j.prog, D.x, D.z); if (Z) return aviso(textoNevoa(j.prog, Z.id)); } // progressão (André 2026-11-10)
    if (this.motivoCarga(j)) return aviso(this.motivoCarga(j)); // pack e carrinho não teleportam (Quimera)
    const taxa = D.cidade ? this.taxaTotemCidade(j, de, D) : taxaTotem(de, D);
    if ((j.prog.ouro || 0) < taxa) return aviso(`Faltam ${taxa - (j.prog.ouro || 0)} de ouro (a viagem custa ${taxa})`);
    if (j.esc || !j.chao) return;
    if (j.coleta) this.pararColeta(j);
    if (j.canal) this.cancelarCanal(j);
    j.montado = null;
    const v = j.vila = { x: j.x, z: j.z, totem: D.id, de: de.id };
    this.evento({ t: 'vila', id: j.id, fase: 'comeca', dur: TOTENS.canal, totem: D.id });
    this.depois(TOTENS.canal, () => { if (j.vila === v && !j.morto && this.jogadores.get(j.id) === j) this.chegarNoTotem(j, D); });
  }
  // onde o herói aparece num totem: um pouco à frente da pedra, para o lado da estrada (sorteio pequeno)
  ladoDoTotem(t) {
    const a = Math.random() * Math.PI * 2, r = TOTENS.raio + (t.cidade ? 1.05 + Math.random() * 0.4 : 1.6 + Math.random() * 1.2); // o da cidade: dentro do lugar dele (os prédios em volta)
    return { x: t.x + Math.cos(a) * r, z: t.z + Math.sin(a) * r };
  }
  chegarNoTotem(j, D) {
    const origem = TOTENS.lista.find((t) => t.id === j.vila?.de) || (j.vila && Number.isFinite(j.vila.x) ? { x: j.vila.x, z: j.vila.z } : { x: j.x, z: j.z }); // onde começou a canalizar (o totem de saída)
    j.vila = null;
    if (D.cidade) D = (this.totensCidade?.() || []).find((t) => t.id === D.id); // a cidade pode ter perdido o totem na canalização
    if (!D) { this.evento({ t: 'vila', id: j.id, fase: 'cancela' }); return this.evento({ t: 'aviso', para: j.id, texto: 'O totem da cidade sumiu: viagem cancelada' }); }
    const taxa = D.cidade ? this.taxaTotemCidade(j, origem, D) : taxaTotem(origem, D);
    if ((j.prog.ouro || 0) < taxa) { this.evento({ t: 'vila', id: j.id, fase: 'cancela' }); return this.evento({ t: 'aviso', para: j.id, texto: 'Ouro insuficiente: viagem cancelada' }); }
    j.prog.ouro -= taxa; this.caixa(j, 'totem', -taxa);
    if (D.cidade && taxa > 0) { const cf = this.cofreDaCidade?.(this.basesCla?.[D.k]); if (cf) { cf.receber(taxa); cf.log(`${j.nome || 'Viajante'} chegou pelo Totem da cidade`, taxa); } } // a taxa vai para o cofre do clã dono
    const x0 = j.x, z0 = j.z, n = this.ladoDoTotem(D), y = this.terreno.altura(n.x, n.z);
    Object.assign(j, { x: n.x, y, z: n.z, vy: 0, chao: true, dash: null, arrancada: null, esc: null, trava: 0, acao: null });
    j.cliente = null; j.orcT = null;
    if (!D.cidade) { // o da cidade não vira lugar de renascer nem fica na lista dos conhecidos
      if (!j.prog.totens.includes(D.id)) j.prog.totens.push(D.id);
      j.prog.totem = D.id;
    }
    delete j.prog.pos; j.progSujo = true;
    this.avisarProg(j);
    this.evento({ t: 'vila', id: j.id, fase: 'chegou', totem: D.id, x0: r2(x0), z0: r2(z0), x: r2(n.x), y: r2(y), z: r2(n.z) });
    this.evento({ t: 'aviso', para: j.id, texto: `Você chegou em ${D.nome} (-${taxa} de ouro)` });
    this.historia(j, 'viajar', { k: D.id }); // história v2 (Entrega 4): viagem de totem
  }
  criarInimigo(sp) {
    const t = TIPOS_INIMIGO[sp.tipo], nivel = sp.nivel || 1, st = { ...statusInimigo(sp.tipo, nivel) }; // nível do campo de caça
    const F = sp.caverna && this.dungeon?.def?.forte; // sala da caverna: monstro de grupo (CAVERNA_DUNGEON.forte)
    if (F) { st.vida = Math.round(st.vida * F.vida); st.dano = Math.round(st.dano * F.dano); }
    const e = this.novoCorpo({ tipo: sp.tipo, nome: t.nome, x: sp.x, z: sp.z, casa: { x: sp.x, z: sp.z }, vida: st.vida, vidaMax: st.vida,
      nivel, dano: st.dano, ataqueCd: 1 + Math.random(), sp, v: sp.v ?? this.mapa.inimigos.indexOf(sp) });
    e.anim = A.swordIdle;
    if (sp.tunel) this.prenderNoTunel(e); // covil de caverna do mundo grande: no chão da caverna
    else if (!sp.caverna && !t.treino) e.y = Math.max(0, relevo(e.x, e.z)); // no chão do mundo grande (0 no mapa de hoje)
    if (t.treino) { e.treino = true; e.ry = sp.ry || 0; e.anim = 'Idle'; } // espantalho: fica plantado onde está
    this.inimigos.push(e);
    this._posInim = null; // a cópia das posições dos monstros (posInimigos) não tem este
    return e;
  }
  todos() { return [...this.jogadores.values(), ...this.inimigos]; }
  inimigosDe(c) {
    if (c.sp?.missao) { const M = this.missaoDoMob(c); if (M) return this.alvosMissao(M, c); } // Escolta do Clã: os recrutas primeiro (o líder só se segurou o monstro)
    // caverna da montanha: quem está lá dentro só enxerga quem também está (nada atravessa a rocha do teto)
    const jog = c.tipo === 'jogador', sub = jog ? this.naCaverna(c) : !!c.sub;
    // corrida da dungeon (shared/corrida.js): cada time só enxerga os monstros da corrida dele (e eles só enxergam o time)
    const cr = jog ? c.corrida || null : c.cr || null, T = this.tempo, l = [];
    for (const o of jog ? this.inimigos : this.jogadores.values()) if (ehAlvo(this, o, jog, sub, cr, T)) l.push(o);
    // (maisPerto, primeiroInimigo, inimigoPerto e inimigosDePerto seguem estas mesmas regras sem montar a lista toda: mudou aqui, muda lá;
    // e o tiro (acertosTiro) olha só os monstros e jogadores perto dele: alvo de outro tipo, só como o veículo mirado, que leva à lista inteira)
    return jog ? this.inimigosDeFim(c, l, sub) : l;
  }
  // o fim da lista do jogador c (depois dos monstros de l): o do duelo, o outro time da arena, a outra raça na guerra e o
  // veículo mirado. sub: c está na caverna (naCaverna). Devolve l
  inimigosDeFim(c, l, sub) {
    if (c.duelo?.luta) { const o = this.oponenteDuelo(c); if (o && !o.morto) l.push(o); } // duelo (shared/duelo.js): o outro vira alvo
    if (c.pvp) { for (const o of this.inimigosArena(c)) if (!l.includes(o)) l.push(o); return l; } // Arena PvP (shared/arena.js): só o outro time; a guerra de fora não vale lá
    if (c.guerra && !(c.semGuerraAte > this.tempo)) for (const o of this.jogadores.values()) if (o.guerra && this.emGuerra(c, o, true) && this.naCaverna(o) === sub && !l.includes(o)) l.push(o); // Chama x Geada (shared/guerra.js): a outra raça fora da zona segura (o.guerra antes: o emGuerra pede os dois)
    if (c.alvoVeic) { const v = this.alvoVeiculo(c); if (v) l.push(v); } // o carrinho ou mercante que ele mirou (só dele; shared/transporte.js travarVeiculo)
    return l;
  }
  // inimigosDe(c) sem os monstros que não contam para quem pergunta, na mesma ordem: só ficam os monstros a menos de ra2 (ao
  // quadrado) de A ou de rb2 de B (B pode faltar) e os com área de perigo marcada (o.perigo: o boss, lancarSkillBoss); o
  // resto da lista (duelo, arena, guerra, veículo) vem inteiro. Só enquanto os bots pensam (2026-12-07, desempenho do
  // servidor: os sentidos do bot montavam a lista dos ~530 monstros a cada pensamento e olhavam um por um, ~150 us na
  // Oracle). Fora da janela dos bots, a lista inteira
  inimigosDePerto(c, A, ra2, B, rb2) {
    if (!this._janelaInim || c.tipo !== 'jogador' || c.sp?.missao) return this.inimigosDe(c);
    const sub = this.naCaverna(c), cr = c.corrida || null, T = this.tempo, l = [];
    const Q = this.posInimigos(), L = Q.l, xz = Q.xz, pg = Q.pg, ax = A.x, az = A.z, bx = B ? B.x : NaN, bz = B ? B.z : NaN;
    // só os monstros das células perto de A e de B (e os com perigo), na mesma ordem da lista: com 3 grupos por campo são ~1.500
    // monstros e quase todos longe (André 2026-12-20); raio grande demais volta ao laço inteiro
    const ra = Math.sqrt(ra2), rb = B ? Math.sqrt(rb2) : -1, cand = [];
    if (ra + 1 < CEL_INIM * 6 && rb < CEL_INIM * 6) {
      const juntar = (px, pz, r) => { for (let cx = Math.floor((px - r) / CEL_INIM), fx = Math.floor((px + r) / CEL_INIM); cx <= fx; cx++) for (let cz = Math.floor((pz - r) / CEL_INIM), fz = Math.floor((pz + r) / CEL_INIM); cz <= fz; cz++) { const c = Q.cel.get(cx * 65536 + cz); if (c) for (const i of c) cand.push(i); } };
      juntar(ax, az, ra); if (B) juntar(bx, bz, rb); for (const i of Q.pgl) cand.push(i);
      cand.sort((p, q) => p - q);
    } else for (let i = 0; i < L.length; i++) cand.push(i);
    for (let m = 0, ult = -1; m < cand.length; m++) {
      const i = cand[m]; if (i === ult) continue; ult = i;
      const x = xz[2 * i], z = xz[2 * i + 1], dx = x - ax, dz = z - az, ex = x - bx, ez = z - bz; // o x e o z de cada monstro lidos da cópia (posInimigos)
      if (!(dx * dx + dz * dz < ra2) && !(ex * ex + ez * ez < rb2) && !pg[i]) continue; // sem B: NaN, nunca abaixo
      const o = L[i]; if (ehAlvo(this, o, true, sub, cr, T)) l.push(o);
    }
    return this.inimigosDeFim(c, l, sub);
  }
  // o primeiro de inimigosDe(c) com a menor distância abaixo de max. Sem montar a lista (2026-12-07, desempenho do
  // servidor: cada monstro faz isto todo passo, e cada vez filtrava todos os jogadores; o jogador, os ~540 monstros):
  // a distância vem antes da regra (que só lê), e o repetido no fim da lista nunca ganha (mesma distância)
  maisPerto(c, max = 22) {
    let melhor = null, md = max;
    if (c.sp?.missao) { for (const o of this.inimigosDe(c)) { const d = dist(o, c); if (d < md) { md = d; melhor = o; } } return melhor; } // Escolta do Clã: alvosMissao
    const jog = c.tipo === 'jogador', sub = jog ? this.naCaverna(c) : !!c.sub, cr = jog ? c.corrida || null : c.cr || null, T = this.tempo;
    if (!jog && this._janelaPos) { // no laço dos monstros comuns (passo): os jogadores da cópia compacta, na mesma ordem (posJogadores)
      const P = this.posJogadores(), l = P.l, xz = P.xz, cx = c.x, cz = c.z;
      for (let i = 0, k = 0; i < l.length; i++, k += 2) {
        const dx = xz[k] - cx, dz = xz[k + 1] - cz; // distAbaixo(o, c, md) com o x e o z de o lidos da cópia
        if (dx * dx + dz * dz > md * md * 1.000000001) continue;
        const d = Math.hypot(dx, dz), o = l[i];
        if (d < md && ehAlvo(this, o, jog, sub, cr, T)) { md = d; melhor = o; }
      }
      return melhor;
    }
    if (jog && this._janelaInim) { // bots pensando e jogadores andando (passo): os monstros da cópia compacta, na mesma ordem (posInimigos)
      const Q = this.posInimigos(), l = Q.l, xz = Q.xz, cx = c.x, cz = c.z;
      for (let i = 0, k = 0; i < l.length; i++, k += 2) {
        const dx = xz[k] - cx, dz = xz[k + 1] - cz; // distAbaixo(o, c, md) com o x e o z de o lidos da cópia
        if (dx * dx + dz * dz > md * md * 1.000000001) continue;
        const d = Math.hypot(dx, dz), o = l[i];
        if (d < md && ehAlvo(this, o, jog, sub, cr, T)) { md = d; melhor = o; }
      }
    } else for (const o of jog ? this.inimigos : this.jogadores.values()) { const d = distAbaixo(o, c, md); if (d < md && ehAlvo(this, o, jog, sub, cr, T)) { md = d; melhor = o; } }
    if (!jog) return melhor;
    if (c.duelo?.luta) { const o = this.oponenteDuelo(c); if (o && !o.morto) { const d = dist(o, c); if (d < md) { md = d; melhor = o; } } }
    if (c.pvp) { for (const o of this.inimigosArena(c)) { const d = dist(o, c); if (d < md) { md = d; melhor = o; } } return melhor; }
    if (c.guerra && !(c.semGuerraAte > this.tempo)) for (const o of this.jogadores.values()) { const d = dist(o, c); if (d < md && this.emGuerra(c, o, true) && this.naCaverna(o) === sub) { md = d; melhor = o; } }
    if (c.alvoVeic) { const o = this.alvoVeiculo(c); if (o) { const d = dist(o, c); if (d < md) { md = d; melhor = o; } } } // o carrinho ou mercante mirado, por último como no inimigosDe (shared/transporte.js alvoVeiculo)
    return melhor;
  }
  // os jogadores na ordem do Map e o x e o z deles lado a lado num Float64Array, uma cópia feita quando falta (2026-12-07,
  // desempenho do servidor: cada um dos ~540 monstros procurava o jogador mais perto lendo os ~44 corpos espalhados na memória,
  // ~1,8 ms por passo na Oracle; a cópia cabe em poucas linhas do cache). Só vale enquanto nenhum jogador anda, entra ou sai:
  // o passo joga a cópia fora antes do laço dos monstros e depois de cada boss ou chefe, e o maisPerto só lê dela no laço
  // (this._janelaPos)
  posJogadores() {
    let P = this._posJog;
    if (!P) {
      const l = [...this.jogadores.values()], xz = new Float64Array(l.length * 2);
      for (let i = 0; i < l.length; i++) { xz[2 * i] = l[i].x; xz[2 * i + 1] = l[i].z; }
      P = this._posJog = { l, xz };
    }
    return P;
  }
  // os monstros na ordem da lista e o x e o z deles lado a lado num Float64Array, uma cópia feita quando falta (2026-12-07,
  // desempenho do servidor: cada bot que protege alguém ou caça e cada herói que anda e esbarra nos corpos lia os ~540
  // monstros espalhados na memória, ~65 us por busca na Oracle). Só vale enquanto nenhum monstro anda: o passo usa a cópia
  // só enquanto os bots pensam e os jogadores andam (this._janelaInim), e nessa hora nenhum monstro anda (cada um anda no
  // passo dele, no laço dos monstros; o golpe e o empurrão de quem bate saem depois, num timer ou no dash do começo do passo).
  // Quem sai da lista na hora (o chefe que foge, a corrida da dungeon que acaba) muda o tamanho dela, e quem nasce passa por
  // criarInimigo: nos dois casos a cópia é refeita
  posInimigos() {
    let Q = this._posInim; const L = this.inimigos;
    if (!Q || Q.L !== L || Q.l.length !== L.length) {
      const l = L.slice(), xz = new Float64Array(l.length * 2), pg = new Uint8Array(l.length); // pg: com área de perigo (inimigosDePerto)
      const cel = new Map(), pgl = []; // cel: grade de CEL_INIM m com os índices (em ordem) dos monstros de cada célula; pgl: os com perigo
      for (let i = 0; i < l.length; i++) {
        const o = l[i]; xz[2 * i] = o.x; xz[2 * i + 1] = o.z; if (o.perigo) { pg[i] = 1; pgl.push(i); }
        const k = Math.floor(o.x / CEL_INIM) * 65536 + Math.floor(o.z / CEL_INIM), c = cel.get(k); if (c) c.push(i); else cel.set(k, [i]);
      }
      Q = this._posInim = { L, l, xz, pg, cel, pgl };
    }
    return Q;
  }
  // o primeiro de inimigosDe(c) que passa em f: o mesmo que inimigosDe(c).find(f), sem montar a lista (2026-12-07, desempenho
  // do servidor: o bot coletando pergunta "quem está me batendo?" todo passo, e cada lista passava pelos ~540 monstros).
  // f(o) só lê e vem antes da regra; o repetido no fim da lista nunca é o primeiro
  primeiroInimigo(c, f) {
    if (c.sp?.missao) return this.inimigosDe(c).find(f); // Escolta do Clã: alvosMissao
    const jog = c.tipo === 'jogador', sub = jog ? this.naCaverna(c) : !!c.sub, cr = jog ? c.corrida || null : c.cr || null, T = this.tempo;
    for (const o of jog ? this.inimigos : this.jogadores.values()) if (f(o) && ehAlvo(this, o, jog, sub, cr, T)) return o;
    if (!jog) return undefined;
    if (c.duelo?.luta) { const o = this.oponenteDuelo(c); if (o && !o.morto && f(o)) return o; }
    if (c.pvp) { for (const o of this.inimigosArena(c)) if (f(o)) return o; return undefined; }
    if (c.guerra && !(c.semGuerraAte > this.tempo)) for (const o of this.jogadores.values()) if (this.emGuerra(c, o, true) && this.naCaverna(o) === sub && f(o)) return o;
    if (c.alvoVeic) { const o = this.alvoVeiculo(c); if (o && f(o)) return o; } // o carrinho ou mercante mirado, por último como no inimigosDe (shared/transporte.js alvoVeiculo)
    return undefined;
  }
  // o primeiro de inimigosDe(c) com a menor distância até P abaixo de max, entre os que passam em f (sem f, todos): o bot que
  // protege alguém ou caça sozinho, sem montar a lista (como maisPerto). f(o) só lê; o repetido no fim da lista nunca ganha.
  // Na guerra, a distância vem antes da regra (emGuerra e naCaverna, que no bot passam pela janela dele), e o naCaverna(c) só
  // sai quando alguém chega perto (2026-12-07, desempenho do servidor: os bots acima do Nv 30 caçando no campo deles olhavam
  // todos os jogadores pela regra a cada busca, ~43 us por busca na Oracle)
  inimigoPerto(c, P, max = Infinity, f = null) {
    let melhor = null, md = max;
    if (c.sp?.missao) { for (const o of this.inimigosDe(c)) { const d = dist(o, P); if (d < md && (!f || f(o))) { md = d; melhor = o; } } return melhor; } // Escolta do Clã: alvosMissao
    const jog = c.tipo === 'jogador', cr = jog ? c.corrida || null : c.cr || null, T = this.tempo;
    let sub = jog ? undefined : !!c.sub; // jog: naCaverna(c) só quando precisa (na primeira comparação)
    if (jog && this._janelaInim) { // bots pensando e jogadores andando (passo): os monstros da cópia compacta, na mesma ordem (posInimigos)
      const Q = this.posInimigos(), l = Q.l, xz = Q.xz, px = P.x, pz = P.z, n = l.length;
      let lim = md * md * 1.000000001;
      for (let i = 0, k = 0; i < n; i++, k += 2) {
        const dx = xz[k] - px, dz = xz[k + 1] - pz; // distAbaixo(o, P, md) com o x e o z de o lidos da cópia
        if (dx * dx + dz * dz > lim) continue;
        const d = Math.hypot(dx, dz), o = l[i];
        if (d < md && (!f || f(o)) && ehAlvo(this, o, jog, sub ??= this.naCaverna(c), cr, T)) { md = d; melhor = o; lim = md * md * 1.000000001; }
      }
    } else for (const o of jog ? this.inimigos : this.jogadores.values()) { const d = distAbaixo(o, P, md); if (d < md && (!f || f(o)) && ehAlvo(this, o, jog, jog ? (sub ??= this.naCaverna(c)) : sub, cr, T)) { md = d; melhor = o; } }
    if (!jog) return melhor;
    if (c.duelo?.luta) { const o = this.oponenteDuelo(c); if (o && !o.morto) { const d = dist(o, P); if (d < md && (!f || f(o))) { md = d; melhor = o; } } }
    if (c.pvp) { for (const o of this.inimigosArena(c)) { const d = dist(o, P); if (d < md && (!f || f(o))) { md = d; melhor = o; } } return melhor; }
    if (c.guerra && !(c.semGuerraAte > this.tempo)) for (const o of this.jogadores.values()) { if (!o.guerra) continue; const d = distAbaixo(o, P, md); if (d < md && this.emGuerra(c, o, true) && this.naCaverna(o) === (sub ??= this.naCaverna(c)) && (!f || f(o))) { md = d; melhor = o; } } // Chama x Geada: a outra raça (o.guerra antes: o emGuerra pede os dois)
    if (c.alvoVeic) { const o = this.alvoVeiculo(c); if (o) { const d = dist(o, P); if (d < md && (!f || f(o))) { md = d; melhor = o; } } } // o carrinho ou mercante mirado, por último como no inimigosDe (shared/transporte.js alvoVeiculo)
    return melhor;
  }
  // ---------- linha de visão da magia (André 2026-11-21: "as skills de mágico se tiver algum objeto entre o alvo não deve
  // ser possível usar... ainda consigo botar por dentro dos blocos, isso não pode no mundo todo, não só na arena") ----------
  // Vale no mundo todo, para jogador e bot: pedra, rochedo, casa, muro, pilar, árvore, peça construída e o próprio relevo
  // entre o peito de quem solta (a) e o do alvo (b) tapam. Mesa e caixote baixos não (a magia passa por cima).
  // O app faz a mesma conta (godot-prototipo/main.gd visao_livre) só para avisar na hora; quem decide é aqui.
  visaoLivre(a, b, quem = a) {
    const ay = (a.y ?? this.terreno.altura(a.x, a.z)) + VISAO.peito, by = (b.y ?? this.terreno.altura(b.x, b.z)) + VISAO.peito;
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz, L = Math.sqrt(L2);
    if (L < VISAO.colado) return true; // colado no alvo
    const ponta = Math.min(VISAO.ponta, L / 4); // o pé de quem solta e o do alvo não contam (em pé no tampo, encostado)
    // círculos sólidos: obstáculos do mapa (árvores da vila, veios, esteios, peças dos lotes) e os da grade (mata, ruínas,
    // rochedos, muros e pilares da arena) ao longo da linha. Dos obstáculos, só os das células da grade de colisão que a
    // caixa da linha cobre (obstaculosNaCaixa): o resultado é o mesmo, sem copiar os ~3.100 a cada pergunta
    const cand = new Set(this.obstaculosNaCaixa(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)));
    for (let s = 0; s <= L + 6; s += 6) { const t = Math.min(1, s / L); for (const k of this.pertoNaMata(a.x + dx * t, a.z + dz * t)) cand.add(k); }
    for (const k of cand) {
      if (k.gente || k.semTopo) continue; // NPC parado e espantalho não tapam (o espantalho é alvo)
      const t = ((k.x - a.x) * dx + (k.z - a.z) * dz) / L2; if (t <= 0 || t >= 1) continue;
      const s = t * L; if (s < ponta || s > L - ponta) continue;
      if (Math.hypot(a.x + dx * t - k.x, a.z + dz * t - k.z) >= k.r * VISAO.raio) continue;
      if (Math.hypot(a.x - k.x, a.z - k.z) < k.r || Math.hypot(b.x - k.x, b.z - k.z) < k.r) continue; // em cima dele
      const y = ay + (by - ay) * t;
      if (k.alto != null && y > k.alto) continue; // passa por cima
      if (k.base != null && y < k.base - 2.5) continue; // árvore lá em cima, a linha está na caverna embaixo
      if (k.veio && this.veioVazio(k.veio, quem)) continue; // veio esgotado: a pedra sumiu
      return false;
    }
    // relevo, rochas do chão, casas (paredes e telhado) e tampos altos: o chão na linha passa da altura dela
    const n = Math.ceil(L / VISAO.passo);
    for (let i = 1; i < n; i++) {
      const t = i / n, s = t * L; if (s < ponta || s > L - ponta) continue;
      const y = ay + (by - ay) * t;
      if (this.terreno.altura(a.x + dx * t, a.z + dz * t, y) > y) return false;
    }
    return true;
  }
  // o inimigo mais perto que a magia enxerga (sem nada no meio), ou null
  maisPertoVisivel(c, max = 22) {
    const l = this.inimigosDe(c).map((o) => ({ o, d: dist(o, c) })).filter((q) => q.d < max).sort((p, q) => p.d - q.d);
    for (const q of l) if (this.visaoLivre(c, q.o)) return q.o;
    return null;
  }
  // ponto no chão para magia sem alvo (campo, chuva, meteoro no ar): se tiver algo no meio, chega para perto de quem solta
  pontoVisivel(c, p) {
    for (let k = 1; k >= 0.1; k -= 0.15) { const q = { x: c.x + (p.x - c.x) * k, z: c.z + (p.z - c.z) * k }; if (this.visaoLivre(c, q)) return q; }
    return { x: c.x, z: c.z };
  }
  // magia (árvore do cajado): só pega quem ela enxerga
  ehMagia(h) { return VISAO.tipos.includes(h?.tipo) || !!h?.campo || !!h?.chuva || HABS[h?.id]?.arvore === 'cajado'; }

  // ---------- comandos vindos dos jogadores ----------
  entrada(id, e) {
    const j = this.jogadores.get(id); if (!j || j.criando) return;
    // só número de verdade (texto, NaN ou infinito viram 0): o cliente manda a direção, a velocidade é daqui
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    const mx = num(e?.mx), mz = num(e?.mz), m = Math.hypot(mx, mz);
    const k = m > 1 ? 1 / m : 1; // nunca mais rápido que o permitido
    j.entrada = { mx: mx * k, mz: mz * k, correr: e?.correr === true };
    if (j.entrandoAte && (m > ENTRADA_SEGURA.andar || j.entrada.correr)) this.soltarEntrada(id); // andou: já está jogando
  }
  // Entrada protegida (ENTRADA_SEGURA): a tela de carregamento ainda está no celular; fora da luta até o app avisar
  protegerEntrada(id) {
    const j = this.jogadores.get(id); if (!j || j.bot || !ENTRADA_SEGURA.ligada) return;
    j.entrandoAte = this.tempo + ENTRADA_SEGURA.max;
    j.entradaLugar = { x: j.x, z: j.z };
  }
  soltarEntrada(id) { const j = this.jogadores.get(id); if (j) j.entrandoAte = 0; }
  entrando(o) { return o?.tipo === 'jogador' && o.entrandoAte > this.tempo; } // (ehAlvo repete esta conta: mudou aqui, muda lá)
  // Sobe ou desce da montaria (teste: por enquanto todo jogador tem o lobo)
  montar(id) {
    const j = this.jogadores.get(id);
    if (!j || j.morto || j.esc || j.criando || j.trava > 0) return;
    this.cancelarVila(j);
    if (j.pesca) this.pararPesca(j, 'Você recolheu a linha');
    if (!j.montado && this.motivoCarga(j)) return this.evento({ t: 'aviso', para: id, texto: j.prog.pack ? 'Com pack nas costas não dá pra montar. Use o carrinho!' : 'Desça primeiro' });
    if (!j.montado && !liberado(j.prog, 'lobo')) return this.evento({ t: 'aviso', para: id, texto: motivoLibera(j.prog, 'lobo') }); // progressão (André 2026-11-10)
    if (!j.montado && !this.temCavalo(j)) return this.evento({ t: 'aviso', para: id, texto: `Você ainda não tem cavalo: compre um no Estábulo de uma cidade (${CIDADE.estabulo.preco} de ouro)` }); // CIDADE.estabulo (André 2026-12-19)
    // em combate com a outra raça (André 2026-11-21: "quase morrendo, monta na montaria e dispara"): GUERRA.montaria s sem montar
    { const falta = (j.pvpT ?? -1e9) + GUERRA.montaria - this.tempo; if (!j.montado && falta > 0 && !j.pvp) return this.evento({ t: 'aviso', para: id, texto: `Em combate: espere ${Math.ceil(falta)} s pra montar` }); }
    j.montado = j.montado ? null : 'lobo';
    if (j.montado) this.historia(j, 'montar');
  }
  // Visual e aparência só mudam no criador, e o criador só abre uma vez (na criação da conta)
  trocarVisual(id, visual) {
    const j = this.jogadores.get(id);
    if (j?.criando && visualValido(visual)) j.visual = visual;
  }
  // Criando o personagem (no palco, fora do mapa): ninguém vê, nenhum inimigo persegue, não leva dano e não age.
  // Só entra quem ainda não criou o personagem; sair é sempre permitido.
  definirCriando(id, v) {
    const j = this.jogadores.get(id); if (!j) return;
    if (v && !j.podeCriar) return;
    j.criando = !!v;
    if (j.criando) { j.entrada = { mx: 0, mz: 0, correr: false }; j.fila = null; j.montado = null; }
  }
  // Cores e altura do criador de personagem (os outros jogadores veem igual)
  definirAparencia(id, a) {
    const j = this.jogadores.get(id); if (j?.criando) { j.aparencia = aparenciaValida(a); this.loreAparencia(j); }
  }
  // roupa de Lore escolhida no álbum (prog.lore) -> aparencia.lore ("a+b+c", o que o lore.gd veste): quem manda é o
  // servidor, a aparência que o app manda não escolhe Lore (André 2026-12-16: virou colecionável que cai de drop)
  loreAparencia(j) {
    const c = loreCombo(j.prog?.lore, j.visual);
    if (j.aparencia) j.aparencia.lore = c;
    else if (c) j.aparencia = { ...aparenciaValida({}), lore: c };
  }
  // uma peça de Lore sorteada entre as do corpo de agora (a do outro corpo não cai), ou null
  loreSorteada(j) {
    const ids = Object.keys(LORE.pecas).filter((id) => !id.includes('__') && !LORE.foraDoAlbum.includes(id) && loreServe(id, j.visual)); // a parte tirada de uma roupa vem com ela
    return ids.length ? { k: 'lore_' + ids[Math.floor(Math.random() * ids.length)] } : null;
  }
  // Lore dos bots (André 2026-12-19: "os bots usarem lore também, para diferenciar um do outro, completamente aleatório"):
  // todo bot (recruta, líder, aventureiro) sorteia UMA vez a roupa dele, igual ao jogador (peito sempre; calça/saia, calçado
  // e acessório às vezes), no corpo dele, e a escolha fica no prog (álbum + prog.lore) como a de um herói. Só visual.
  loreDoBot(j) {
    j.loreBot = true;
    const p = j.prog; if (!p) return;
    // sempre o conjunto (André 2026-12-21: "sempre a parte de cima e a de baixo do mesmo log, não combinação maluca"):
    // calça/saia e calçado são as partes da roupa do peito (LORE.partes); quem já tinha mistura volta ao conjunto
    const conjunto = () => { const pt = LORE.partes[p.lore.peito]; if (pt) for (const l of ['baixo', 'pe']) if (pt[l] && loreServe(pt[l], j.visual)) { p.lore[l] = pt[l]; this.loreRegistrarSemAviso(p, pt[l]); } };
    if (p.lore && Object.keys(p.lore).length) {
      if (p.lore.peito && LORE.partes[p.lore.peito]) { const antes = JSON.stringify(p.lore); conjunto(); if (JSON.stringify(p.lore) !== antes) { j.progSujo = true; this.loreAparencia(j); } }
      return;
    }
    const por = (l) => Object.keys(LORE.pecas).filter((id) => !id.includes('__') && !LORE.foraDoAlbum.includes(id) && LORE.pecas[id][1] === l && loreServe(id, j.visual));
    const sorte = (l) => { const a = por(l); return a.length ? a[Math.floor(Math.random() * a.length)] : null; };
    const esc = { peito: sorte('peito') };
    // (os sorteios de calça/calçado continuam rolando, só não valem: mantém o sorteio das sementes dos simuladores)
    for (const l of ['baixo', 'pe', 'acessorio']) if (Math.random() < 0.25) { const id = sorte(l); if (l === 'acessorio') esc[l] = id; }
    for (const [l, id] of Object.entries(esc)) if (id) { (p.lore ||= {})[l] = id; this.loreRegistrarSemAviso(p, id); }
    if (p.lore) conjunto();
    j.progSujo = true; this.loreAparencia(j);
  }
  loreRegistrarSemAviso(p, id) { p.loreAlbum ||= []; for (const pt of lorePartes(id)) if (LORE.pecas[pt] && !p.loreAlbum.includes(pt)) p.loreAlbum.push(pt); }
  // caiu uma peça de Lore: a primeira de cada vai direto para o álbum (não ocupa a mochila); repetida vai por `por`
  loreDrop(j, por) {
    const lo = this.loreSorteada(j); if (!lo) return;
    const id = lo.k.slice(5);
    if (this.loreRegistrar(j, id)) return;
    por(lo);
  }
  // põe a peça no álbum (false = já tinha) e avisa o herói; a roupa inteira traz as partes dela (LORE.partes)
  loreRegistrar(j, id) {
    const p = j.prog; p.loreAlbum ||= [];
    if (!LORE.pecas[id] || p.loreAlbum.includes(id)) return false;
    for (const pt of lorePartes(id)) if (LORE.pecas[pt] && !p.loreAlbum.includes(pt)) p.loreAlbum.push(pt);
    this.evento({ t: 'aviso', para: j.id, texto: `Lore nova no álbum: ${LORE.pecas[id][0]}!` });
    return true;
  }
  // Aparência mudada depois de criado (fora do criador): cores, altura e rosto. O nome não muda.
  mudarAparencia(id, a) {
    const j = this.jogadores.get(id); if (!j || j.criando) return null;
    const ap = aparenciaValida(a); if (!ap) return null;
    j.aparencia = ap;
    this.loreAparencia(j);
    return ap;
  }
  // Corpo trocado depois de criado (criador do app Godot, pedido do André 2026-11-03): só os corpos da lista.
  // Devolve o corpo novo (para gravar na conta) ou null.
  mudarVisual(id, v) {
    const j = this.jogadores.get(id); if (!j || j.criando || !visualValido(v)) return null;
    j.visual = v;
    this.loreAparencia(j); // a peça do outro corpo fica vestida, mas só aparece nesse corpo
    return v;
  }
  // "Pronto" no criador: grava nome, corpo e aparência de vez. Devolve o que valeu (para salvar na conta) ou null.
  concluirCriacao(id, p) {
    const j = this.jogadores.get(id); if (!j?.criando || !j.podeCriar) return null;
    const nome = nomeValido(p?.nome); if (!nome) return null;
    // nome de NPC não pode (André 2026-11-19): o criador abre de novo com o aviso, como no nome já usado
    { const r = !j.bot && nomeReservado(nome); if (r) { this.evento({ t: 'nomeUsado', para: id, nome, texto: avisoNomeReservado(nome, r) }); return null; } }
    if (visualValido(p.visual)) j.visual = p.visual;
    j.aparencia = aparenciaValida(p.aparencia);
    this.loreAparencia(j);
    j.nome = nome; j.podeCriar = false; j.criando = false;
    if (!j.prog.hist?.p && !j.prog.hist?.ac && !j.bot) this.cena(j, 'acordar'); // herói novo: a abertura, acordando do lado do poço
    return { nome, visual: j.visual, aparencia: j.aparencia };
  }
  // Trocar o nome depois de criado (André 2026-11-10): custa NOME.troca de ouro. livre(nome) é do servidor (nome único
  // entre as contas). Devolve o nome novo (para gravar na conta) ou null.
  trocarNome(id, n, livre = () => true) {
    const j = this.jogadores.get(id); if (!j || j.criando || j.bot) return null;
    const aviso = (texto) => { this.evento({ t: 'aviso', para: id, texto }); return null; };
    const nome = nomeValido(n);
    if (!nome) return aviso(`Nome inválido: de ${NOME.min} a ${NOME.max} letras ou números`);
    if (nome === j.nome) return aviso('Esse já é o seu nome');
    { const r = nomeReservado(nome); if (r) return aviso(avisoNomeReservado(nome, r)); } // André 2026-11-19
    if (j.prog.ouro < NOME.troca) return aviso(`Falta ouro: trocar o nome custa ${NOME.troca.toLocaleString('pt-BR')}`);
    if (!livre(nome)) return aviso(`O nome ${nome} já é de outro jogador`);
    j.prog.ouro -= NOME.troca; this.caixa(j, 'nome', -NOME.troca);
    j.nome = nome;
    for (const o of this.jogadores.values()) if (o.amigos?.has(j.conta)) o.amigos.set(j.conta, nome); // listas de amigos de quem está na sala
    const L = this.loteDe(j); if (L) { L.nomeDono = nome; this.avisarLote(L); } // placa do terreno
    this.avisarProg(j);
    this.evento({ t: 'nome', para: id, nome });
    aviso(`Agora seu nome é ${nome}`);
    return nome;
  }
  // Habilidades escolhidas pelo jogador para os botões (a build)
  definirBuild(id, build) {
    const j = this.jogadores.get(id); if (!j || !buildValida(build)) return;
    j.build = [...build];
  }
  // Espada na mão ou cajado na mão (a outra arma fica nas costas)
  trocarModo(id, modo) {
    const j = this.jogadores.get(id);
    if (j && (modo === 'Espada' || modo === 'Magia')) j.modo = modo;
  }
  // O celular decide o movimento do próprio herói e manda a posição (20 vezes por segundo); aqui só conferimos.
  // Velocidade: um "balde" de metros que enche na velocidade máxima de corrida (+30%) e guarda até ORCAMENTO.burst
  // (para dash, rolamento e golpes que avançam). Altura: nem embaixo do chão nem voando. Mapa: dentro do limite.
  // Se não bater, o herói fica onde o servidor sabe que ele está e o celular recebe "corrigir" (volta para lá).
  posicaoCliente(id, p) {
    const j = this.jogadores.get(id);
    if (!j || j.morto || j.criando) return false;
    const num = (v) => typeof v === 'number' && Number.isFinite(v);
    if (!p || !num(p.x) || !num(p.y) || !num(p.z) || !num(p.ry)) return false;
    if (p.e === 1) j.ciente = true; // app que conhece a estamina (o Godot): sem fôlego não corre
    if (j.entrandoAte && j.entradaLugar && Math.hypot(p.x - j.entradaLugar.x, p.z - j.entradaLugar.z) > ENTRADA_SEGURA.longe) this.soltarEntrada(id); // saiu andando ("Ir para" também)
    j.vivoT = this.tempo; // o celular está mandando (guiado: o servidor não anda o herói sozinho enquanto ele manda)
    // c: quantos "corrigir" o celular já aplicou. Posição que saiu antes da correção mais nova chega atrasada: ignora sem
    // corrigir de novo (antes cada pacote atrasado ganhava o seu "corrigir" e o herói voltava várias vezes; André 2026-11-12)
    if (Number.isInteger(p.c) && p.c < (j.corrSeq || 0) && this.tempo - (j.corrT ?? -99) < ORCAMENTO.correcao) return false;
    const mont = MONTARIAS[j.montado], vv = this.velVeiculo(j);
    // em pé no convés de um navio (André 2026-11-21: passageiro): o navio anda junto, então vale a velocidade dele a mais
    const bordo = !j.veiculo ? this.aBordo(p.x, p.z, p.y) : null, vNavio = bordo ? VEICULOS.navio.vel : 0;
    // carrinho, barquinho ou navio: a velocidade dele; pack nas costas: anda mais devagar e não corre (Quimera x0,68)
    const lentoH = j.lentoH && j.lentoH.ate > this.tempo ? 1 - j.lentoH.k * 0.8 : 1; // lentidão de skill de boss (folga de 20% para a rede)
    // planando (PLANADOR, protótipo 2026-12-21): pl: 1 no pacote; a pé, sem veículo e sem montaria
    const planando = p.pl === 1 && PLANADOR.liberado && !j.veiculo && !j.montado;
    const vmax = Math.max((vv != null ? vv : mont ? Math.max(mont.correr, HEROI.correr) : j.prog.pack ? HEROI.correr * PACK_REGRAS.costas.vel : j.ciente && j.semFolego ? HEROI.correr * ESTAMINA.trote : HEROI.correr) * 1.3 * lentoH + vNavio, planando ? Math.max(PLANADOR.vel, PLANADOR.mergulho.vel) * 1.3 * lentoH : 0);
    if (j.orcT == null) {
      j.orc = ORCAMENTO.burst; j.orcT = this.tempo;
      // voltou de uma queda (folgaDaQueda): o celular seguiu andando sem internet; vale o caminho que deu para fazer
      // Segurança 2026-11-19 (Presidente): só na velocidade que ele tinha (a pé, de lobo, de barco), nunca na do bicho
      // mais rápido do jogo; o tempo já vem com teto em folgaDaQueda (ORCAMENTO.queda). Antes dava ~700 m de teleporte.
      // A folga da queda fica num saco separado (extraQ): só é gasta no que passar da folga normal, some 15 s depois do
      // primeiro pacote e, se for usada, o caminho que ninguém viu tira o ponto de guerra (revisão independente 2026-11-19)
      // o começo vale como um silêncio comum (até ORCAMENTO.silencio s de corrida, sem marca): quem só piscou não perde a guerra
      if (j.queda && j.queda.ate > this.tempo) j.orc += vmax * Math.min(j.queda.seg, ORCAMENTO.silencio);
      if (j.queda && j.queda.ate > this.tempo) j.extraQ = { m: Math.max(0, Math.max(vmax, j.queda.mont ? MONTARIAS[j.queda.mont].correr * 1.3 * lentoH : 0) * j.queda.seg - vmax * Math.min(j.queda.seg, ORCAMENTO.silencio)), ate: this.tempo + 15 };
      j.queda = null;
    }
    // a folga enche na velocidade máxima. Depois de um silêncio (internet engasgada), as posições guardadas chegam juntas:
    // o teto cresce com o tempo calado (até ORCAMENTO.silencio s de corrida), e o que sobrar dele vai minguando depois
    { const dtS = this.tempo - j.orcT;
      if (dtS > 0) {
        const teto = ORCAMENTO.burst + vmax * Math.min(dtS, ORCAMENTO.silencio);
        j.orc = j.orc > teto ? Math.max(teto, j.orc - dtS * vmax * 0.5) : Math.min(teto, j.orc + dtS * vmax);
      } }
    j.orcT = this.tempo;
    const T = this.terreno, d = Math.hypot(p.x - j.x, p.z - j.z), chao = T.altura(p.x, p.z, p.y);
    // embaixo: vale o chão mais baixo num palmo em volta (agarrado na parede, o corpo fica rente a ela)
    let baixo = chao; for (const [ox, oz] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) baixo = Math.min(baixo, T.altura(p.x + ox, p.z + oz, p.y));
    // mergulho (André 2026-11-06): no lago fundo o herói desce abaixo da linha em que boia, até o leito (MERGULHO_MAX)
    if (noLago(p.x, p.z) && p.y < AGUA.nivel && !dentroDosTuneis(p.x, p.z, p.y + 0.3)) baixo = Math.min(baixo, Math.max(relevo(p.x, p.z), chao - MERGULHO_MAX));
    const tele = j.tele && j.tele.ate > this.tempo ? j.tele.m : 0; // Salto Arcano: o herói some e aparece metros à frente
    const preso = (j.presoAte || 0) > this.tempo && j.presoEm && Math.hypot(p.x - j.presoEm.x, p.z - j.presoEm.z) > 0.6; // atordoado, congelado ou derrubado por boss: não sai do lugar
    if (j.extraQ && !(j.extraQ.ate > this.tempo && j.extraQ.m > 0)) j.extraQ = null; // a folga da queda acabou: some de vez
    const extraQ = j.extraQ ? j.extraQ.m : 0;
    // planando pode ficar alto (saltou da serra), mas só descendo: nunca acima de onde o servidor já o viu; dentro de
    // uma corrente de vento sobe até o alto dela
    const corr = planando ? correnteEm(p.x, p.z) : null;
    const tetoPlano = !planando ? -Infinity : corr ? relevo(corr.x, corr.z) + corr.alto + PLANADOR.corrente.folga : (j.y ?? p.y) + 0.3;
    const ok = !preso && d <= j.orc + tele + extraQ + 0.05 && p.y >= baixo - 0.6 && (p.y <= chao + ORCAMENTO.altura || p.y <= tetoPlano || (!!bordo && p.y <= AGUA.nivel + VEICULOS.navio.solido.conves + 2.5)) && (dentroDoMapa(this.mapa, p.x, p.z) || naCais(this.mapa, p.x, p.z) || !!bordo || ((j.veiculo === 'barquinho' || j.veiculo === 'navio') && !!noLago(p.x, p.z)) || (!j.veiculo && marNadavel(p.x, p.z))) // barco: o mar também (FASE 3); a nado também (André 2026-11-18)
      && (j.caverna || !this.alemDoSelo(p.x, p.z, p.y)) // caverna da montanha: do selo para dentro só com o passe usado
      && !this.naNevoa(j, p.x, p.z)
      && !(j.caverna && dentroDeDungeon(j.x, j.z, (j.y || 0) + 0.3) && !dentroDosTuneis(p.x, p.z, p.y + 0.3) && p.y > (j.y || 0) + 3)
      // dungeon: de dentro dela não vai para dentro da rocha (André 2026-12-08: "andei, bati numa parede e caí lá fora").
      // Antes passava um passo dentro da parede (ou subindo menos de 3 m por pacote): na célula de rocha o chão do servidor
      // é o alto do morro, ele punha o herói lá em cima, tirava a entrada e a correção levava o app junto
      && !(j.caverna && pertoDaDungeon(j.x, j.z, (j.y || 0) + 0.3) && !dentroDosTuneis(p.x, p.z, p.y + 0.3)); // névoa: zona fechada, fica na borda (André 2026-11-10). Dungeon: não pula para cima atravessando a rocha (André 2026-12-07: "fui teleportado lá pra fora")
    if (!ok || (j.veiculo && !this.andouVeiculo(j, p.x, p.z, d))) { // veículo: carrinho não entra na água, barco não sai dela
      this.corrigir(j);
      j.cliente = null;
      return false;
    }
    { const gasto = tele && d > 1 ? Math.max(0, d - tele) : d; if (tele && d > 1) j.tele = null;
      if (gasto > j.orc && j.extraQ) {
        // passou da folga normal: usou o caminho andado sem internet. Por GUERRA.semPontoQueda s não fere nem mira a outra
        // raça (teleporte não vale ponto na guerra; Presidente 2026-11-19). Pode ser atacado: cair de propósito não é escudo
        j.extraQ.m -= gasto - Math.max(0, j.orc); j.orc = 0;
        // aviso curto na tela (Presidente 2026-11-19: "sem isso o amigo acha que o golpe quebrou"), só para quem já luta na guerra
        if (!(j.semGuerraAte > this.tempo) && (j.prog?.nivel | 0) > GUERRA.tregua && !j.bot && !j.robo)
          this.evento({ t: 'aviso', para: j.id, texto: this.racaDe(j) === 'geada' ? 'Conexão caiu: 15 s sem ferir a Chama.' : 'Conexão caiu: 15 s sem ferir a Geada.' });
        j.semGuerraAte = Math.max(j.semGuerraAte || 0, this.tempo + GUERRA.semPontoQueda);
      } else j.orc = tele && d > 1 ? Math.max(0, j.orc - gasto) : j.orc - gasto; }
    // correndo (pela velocidade de verdade, sem dash, montaria ou parede): gasta estamina
    const dtc = j.cliente ? Math.min(0.5, this.tempo - j.cliente.t) : 0;
    // A velocidade sai da média de ~0,3 s: pacotes que chegam juntos (rede oscilando) pareciam corrida e o trote gastava estamina.
    // Pacote que chega no mesmo tick do anterior (dtc 0) soma os metros e não zera a janela: antes zerava, e no celular
    // (pacotes juntos o tempo todo) a corrida nunca gastava; o servidor mandava a barra cheia de volta (André 2026-11-11).
    if (j.ciente && j.cliente && !mont && !j.arrancada && !j.esc && !(j.dash?.t > 0) && !(tele && d > 1)) {
      const jan = j.janCorrida || (j.janCorrida = { d: 0, t: 0 });
      jan.d += d; jan.t += dtc;
      if (jan.t >= 0.3) {
        if (jan.d / jan.t > HEROI.correr * ESTAMINA.trote * 1.12) this.correndo(j, jan.t);
        jan.d = 0; jan.t = 0;
      }
    } else if (j.janCorrida) { j.janCorrida.d = 0; j.janCorrida.t = 0; }
    // nado (André 2026-11-18: "um gasto de estamina"): na água funda, com os pés fora do fundo (igual a andar.gd nadando),
    // andando gasta estamina; submerso (mergulho) gasta mais. Mesma janela de ~0,3 s da corrida (rede oscilando)
    const fundoAgua = !mont && !j.veiculo && !j.esc && noLago(p.x, p.z) && !dentroDosTuneis(p.x, p.z, p.y + 0.3) ? AGUA.nivel - p.y : 0; // dungeon debaixo do mar: seco
    j.naAgua = fundoAgua >= AGUA.peito - 0.12;
    if (j.ciente && j.naAgua && j.cliente) {
      const jan = j.janNado || (j.janNado = { d: 0, t: 0 });
      jan.d += d; jan.t += dtc;
      if (jan.t >= 0.3) {
        if (jan.d / jan.t > 0.35) this.nadando(j, jan.t, fundoAgua > AGUA.peito + 0.3);
        jan.d = 0; jan.t = 0;
      }
    } else if (j.janNado) { j.janNado.d = 0; j.janNado.t = 0; }
    if (j.coleta && Math.hypot(p.x - j.coleta.x, p.z - j.coleta.z) > 0.5) this.pararColeta(j); // saiu do lugar: para de coletar
    if (j.pesca && j.pesca.st !== 'pegou' && Math.hypot(p.x - j.pesca.ox, p.z - j.pesca.oz) > 0.7) this.pararPesca(j, 'Você recolheu a linha'); // Quimera: andar recolhe a linha
    if (j.canal && Math.hypot(p.x - j.canal.x, p.z - j.canal.z) > 0.6) this.cancelarCanal(j); // andou: a magia concentrada não sai
    j.x = p.x; j.y = p.y; j.z = p.z; j.ry = p.ry;
    // em cima de um carrinho (André 2026-11-13: "outras pessoas também podem pular em cima dele") também é chão: dá
    // para atacar, pular e usar magia lá de cima (shared/transporte.js topoCarrinho)
    const sobre = p.y - chao > 0.15 ? Math.max(topoCarrinho(this.carrinhosNoMundo(j), p.x, p.z), bordo ? AGUA.nivel + VEICULOS.navio.solido.conves : -Infinity) : -Infinity;
    j.chao = p.y - Math.max(chao, sobre) < 0.15; j.vy = 0;
    // nadando no lago com o regador vazio pela metade: enche sozinho e avisa (André 2026-11-07)
    if (aguaRegador(j.prog) < HORTA.agua && (noLago(p.x, p.z)?.fundo || 0) > 1.2 && contar(j.prog.mochila, 'regador') > 0) this.encher(j, 'Você mergulhou: regador cheio');
    if (typeof p.anim === 'string' && p.anim.length < 64) j.anim = p.anim; // só aparência, para os outros jogadores
    j.cliente = { t: this.tempo };
    return true;
  }
  // Entrou de novo depois de cair (server/index.js: a mesma conta, segundos depois): a primeira posição que o celular mandar
  // pode estar até seg s de corrida longe de onde o servidor o viu por último (o jogo seguiu sem internet). Vale por 15 s.
  // mont: a montaria que ele tinha quando caiu (sessão nova nasce a pé; server/index.js montSaida)
  // semGuerraS: o que faltava do "sem ponto de guerra" na sessão que caiu (entrar de novo não zera; server/index.js)
  folgaDaQueda(id, seg, mont = null, semGuerraS = 0) {
    const j = this.jogadores.get(id); if (!j) return;
    if (semGuerraS > 0) j.semGuerraAte = Math.max(j.semGuerraAte || 0, this.tempo + Math.min(semGuerraS, GUERRA.semPontoQueda));
    if (!(seg > 0)) return;
    j.queda = { seg: Math.min(seg, ORCAMENTO.queda), ate: this.tempo + 15, mont: Object.hasOwn(MONTARIAS, mont || '') ? mont : null };
    j.extraQ = null;
    j.orcT = null;
  }
  // "corrigir" numerado (c): o celular aplica só o mais novo e manda o número de volta em cada posição
  corrigir(j) {
    j.corrSeq = (j.corrSeq || 0) + 1; j.corrT = this.tempo; this.correcoes = (this.correcoes || 0) + 1; // correcoes: /saude
    this.evento({ t: 'corrigir', para: j.id, x: r2(j.x), y: r2(j.y), z: r2(j.z), ry: r2(j.ry), c: j.corrSeq });
  }
  // guiado: o celular move o herói. O app Godot (ciente) que ficou calado (internet engasgada) continua guiado por
  // ORCAMENTO.silencio s: o servidor espera em vez de andar o herói pelo último joystick (o lugar adivinhado era outro e
  // virava rollback; André 2026-11-12). Recusou a posição (cliente null): como antes, o servidor anda pelo joystick.
  guiado(j) {
    if (j.tipo !== 'jogador' || j.morto) return false;
    if (j.cliente && this.tempo - j.cliente.t < 0.5) return true;
    return !!(j.ciente && j.cliente && this.tempo - (j.vivoT ?? -99) < ORCAMENTO.silencio);
  }
  usarHabilidade(id, i) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.esc || j.criando) return;
    if (j.coleta) this.pararColeta(j);
    if (j.pesca) this.pararPesca(j, 'Você recolheu a linha');
    this.cancelarVila(j);
    const antes = this.ator; this.ator = j;
    try { this.usarHabilidadeDe(j, id, i); } finally { this.ator = antes; }
  }
  usarHabilidadeDe(j, id, i) {
    j.montado = null; // luta a pé
    if (i !== 9) j.modo = i === 10 || i > 4 ? 'Magia' : 'Espada'; // golpe usa a espada, magia usa o cajado
    // tocou um pouco antes do golpe atual acabar: guarda e solta assim que ele termina (o combo não perde o ritmo)
    if (j.trava > 0) { if (j.trava < 0.5 && j.trava !== Infinity) j.fila = { i, ate: this.tempo + 0.5 }; return; }
    if (!j.chao || j.arrancada) return;
    // 0 = golpe de espada, 1 a 8 = build (4 de espada e 4 de magia), 9 = cura, 10 = disparo de magia
    const chave = i === 0 ? 'basico' : i === 9 ? 'cura' : i === 10 ? 'magia' : j.build[i - 1];
    const h = i === 0 ? BASICO : i === 9 ? CURA : i === 10 ? BASICO_MAGIA : HABILIDADES[chave]; if (!h) return;
    this.executar(j, chave, h);
  }
  // Solta a habilidade h (com a chave da recarga). Devolve true se saiu.
  executar(j, chave, h) {
    const id = j.id;
    if ((j.cds[chave] || 0) > this.tempo) return false;
    if (h.mana && j.mana < h.mana) { this.evento({ t: 'aviso', para: id, texto: 'Mana insuficiente' }); return false; }
    j.mana -= h.mana || 0;
    j.cds[chave] = this.tempo + h.cd;
    // combo: tocando de novo logo depois do golpe, vem o próximo corte
    let n = 0; const cb = j.combos[chave] || { n: 0, ate: 0 };
    if (h.combo) { n = this.tempo < cb.ate ? (cb.n + 1) % h.combo.length : 0; h = { ...h, ...h.combo[n] }; }
    h = { ...h, chave };
    const alvo = (j.leve && this.alvoLeve?.(j)) || this.maisPerto(j); // jogo leve: o monstro escolhido no mapa (shared/leve.js alvoLeve)
    if (alvo && !h.salto) this.virarPara(j, alvo);
    const d = this.tocar(j, h.anim, h.ts || 1, h.segurar || 0);
    if (h.combo) j.combos[chave] = { n, ate: this.tempo + d + 0.35 };
    if (h.lamina) j.acao.lamina = true;
    const at = h.segurar ? 0.05 : d * (h.at || 0.5);
    if (!h.segurar && !h.salto && !h.hits) j.trava = Math.min(d, at + 0.45); // libera o próximo comando logo depois do impacto
    if (h.segurar) { j.defesa = h.defesa; this.depois(h.segurar, () => { j.defesa = 0; }); }
    // investida: para logo na frente do alvo, para o golpe sair assim que chega
    const metros = h.dash && alvo ? Math.max(1.5, Math.min(h.avanco, dist(alvo, j) - 1.1)) : h.avanco;
    if (h.avanco) this.empurrar(j, metros, h.avancoT ? d * h.avancoT : h.hits ? d * 0.8 : at || 0.3);
    if (h.dash) { // investida: arranca como no dash e nenhum golpe pega durante a arrancada
      j.defesa = 1; this.depois(d * h.avancoT, () => { j.defesa = 0; });
      this.evento({ t: 'dash', id: j.id, dur: r2(d * h.avancoT + 0.12), forte: 1 });
    }
    if (h.puxa) this.depois(d * h.puxa.de, () => this.puxar(j, h));
    if (h.salto) {
      this.empurrar(j, h.salto, d * 0.6);
      if (h.q) { j.defesa = 1; this.depois(d * 0.6, () => { j.defesa = 0; }); this.evento({ t: 'dash', id: j.id, dur: r2(d * 0.6), forte: 1 }); }
    }
    if (h.fx) this.evento({ t: 'conjura', id: j.id, hab: chave, dur: r2(h.segurar || d) });
    if (h.hits) h.hits.forEach((f) => this.depois(d * f, () => this.efeitoHabilidade(j, h)));
    else this.depois(at, () => this.efeitoHabilidade(j, h));
    return true;
  }
  // ---------- progressão (ideia do Quimera: shared/progresso.js) ----------
  // Recalcula vida, mana, defesa, dano... a partir do nível e dos atributos. cheio: enche vida e mana.
  aplicarStatus(j, cheio = false) {
    const fv = j.vidaMax ? j.vida / j.vidaMax : 1;
    j.pas = passivasDe(j.prog);
    j.st = calcularStatus(j.prog, j.pas);
    if (j.mesa) { j.st.danoFisico *= 1 + j.mesa; j.st.danoMagico *= 1 + j.mesa; } // recruta com fome ou bem alimentado (DESPENSA, shared/cla.js)
    if (j.claB) { j.st.danoFisico *= 1 + j.claB.dano; j.st.danoMagico *= 1 + j.claB.dano; } // o Bônus do clã (CLA.bonus, shared/cla.js bonusClaPasso): jogador e bot
    j.vidaMax = j.st.vidaMax; j.manaMax = j.st.manaMax; j.staMax = j.st.estaminaMax; j.sta = Math.min(j.sta ?? j.staMax, j.staMax);
    if (cheio) { j.vida = j.vidaMax; j.mana = j.manaMax; }
    else { j.vida = Math.min(j.vidaMax, Math.max(j.morto ? 0 : 1, Math.round(fv * j.vidaMax))); j.mana = Math.min(j.mana, j.manaMax); }
  }
  // Manda para o próprio jogador o progresso e os números do herói (o menu do personagem mostra)
  avisarProg(j) {
    const st = Object.fromEntries(Object.entries(j.st).map(([k, v]) => [k, Math.round(v * 1e4) / 1e4]));
    this.eventos.push({ t: 'prog', para: j.id, prog: j.prog, st, xpProx: xpProximo(j.prog.nivel), agora: Date.now(), hi: j.bot ? null : this.histInfo(j), di: j.bot ? null : this.diariasInfo(j), gu: j.bot ? null : this.guildaInfo(j), cl: j.bot ? null : this.claInfo(j), ...(j.testador && CONTA_TESTE.nivel ? { teste: true } : {}), ...(j.testador && CONTA_TESTE.missoes ? { testeMissoes: true } : {}), ...(j.testador && LIDERES_CLA.reset ? { testeReset: true } : {}), ...(j.testador && CONTA_TESTE.verClas ? { verClas: true } : {}) }); // hi: a etapa da história (app)
    j.progSujo = true;
  }
  // O servidor grava na conta quem mudou (index.js chama de tempos em tempos e quando o jogador sai)
  progressosParaSalvar() {
    const r = [];
    for (const j of this.jogadores.values()) this.guardarPosicao(j);
    for (const j of this.jogadores.values()) if (!j.bot && j.prog.modo !== j.modo) { j.prog.modo = j.modo; j.progSujo = true; } // arma na mão vai para a conta (André 2026-11-24)
    for (const j of this.jogadores.values()) this.voltarBarquinho(j); // barquinho que ficou fora da mochila cheia
    // dirigindo: grava com o veículo estacionado onde ele está (auditoria 2026-11-13: o navio sumia no reinício do servidor)
    for (const j of this.jogadores.values()) if (j.progSujo || j.veiculo) { j.progSujo = false; r.push({ id: j.id, prog: this.progParaSalvar(j) }); }
    return r;
  }
  ganharXP(j, n) {
    const p = j.prog; if (p.nivel >= NIVEL_MAX) return;
    // NPC (André 2026-11-11): nunca passa do jogador mais alto do servidor (nivelTetoNpc vem do banco; sem banco, sem teto)
    if (j.bot && !j.semTeto && this.nivelTetoNpc != null && p.nivel >= this.nivelTetoNpc) return;
    const nivelAntes = p.nivel;
    const n0 = n;
    if (j.mesa && n > 0) n = Math.max(1, Math.round(n * (1 + j.mesa))); // recruta com fome ou bem alimentado (DESPENSA)
    if (j.moXp != null && n > 0) n = j.moXp <= 0 ? 0 : Math.max(1, Math.round(n * j.moXp)); // moral 0 (moral do dia, regra-bot.js): XP nenhuma // moral do recruta (MORAL.nova: só a XP, shared/cla.js)
    const nX = n - n0; // o que a comida e a moral tiraram ou puseram (contador da ordem)
    if (n > 0 && p.banq?.ate > Date.now()) n = Math.max(1, Math.round(n * (1 + JANTAR.buff.xp))); // Banquete do clã (shared/jantar.js)
    if (n > 0 && !j.bot && p.xp2?.ate > Date.now()) n *= 2; // Poção de XP (Loja da Arena, André 2026-11-30): XP em dobro
    p.xp += n;
    if (j.bot && n > 0) { j.xpProd = (j.xpProd || 0) + n; if (j.mesa || j.moXp) j.xpProdX = (j.xpProdX || 0) + nX; } // contador da ordem do recruta (shared/cla.js contarOrdem)
    let subiu = false;
    while (p.nivel < NIVEL_MAX && p.xp >= xpProximo(p.nivel) && !(j.bot && !j.semTeto && this.nivelTetoNpc != null && p.nivel >= this.nivelTetoNpc)) { p.xp -= xpProximo(p.nivel); p.nivel++; p.pontos += PONTOS_POR_NIVEL; subiu = true; }
    if (j.bot && !j.semTeto && this.nivelTetoNpc != null && p.nivel >= this.nivelTetoNpc) p.xp = Math.min(p.xp, xpProximo(p.nivel) - 1); // parado no teto
    if (!j.bot && this.nivelTetoNpc != null && p.nivel > this.nivelTetoNpc) this.nivelTetoNpc = p.nivel; // jogador subiu: o teto sobe junto
    if (p.nivel >= NIVEL_MAX) p.xp = 0;
    if (subiu) {
      this.aplicarStatus(j, true);
      // André 2026-11-24: o vigor máximo sobe VIGOR.porNivel por nível (jogador e recruta) e enche esse tanto a mais
      if (VIGOR.porNivel) { const g = VIGOR.porNivel * (p.nivel - nivelAntes); ganharVigor(p, g); if (!j.bot) this.evento({ t: 'aviso', para: j.id, texto: `Vigor máximo +${g} (agora ${vigorMax(p)})` }); }
      this.evento({ t: 'nivel', id: j.id, nivel: p.nivel });
      this.evento({ t: 'aviso', para: j.id, texto: `Nível ${p.nivel}! +${PONTOS_POR_NIVEL} pontos de atributo` });
      this.avisarLibera(j, nivelAntes);
      // rumores (André 2026-11-11, história v2): recado curto de um personagem ao subir, depois do capítulo dele
      // missões desligadas (André 2026-11-28): os recados mandavam ir a lugares de missão ("vá até Vael..."); sem missão, nada de rumor
      if (MISSOES_LIGA.historia) for (const C of CAPITULOS) if (C.rumores && capFeito(C.n, p.hist?.p || 0)) for (const R of C.rumores) if (R.nv > nivelAntes && R.nv <= p.nivel) this.evento({ t: 'rumor', para: j.id, quem: R.quem, texto: R.texto });
    }
    this.avisarProg(j);
  }
  // Progressão (André 2026-11-10, shared/historia.js): o que abriu nos níveis que acabou de passar e a missão nova
  avisarLibera(j, de) {
    const p = j.prog, nomes = {};
    for (const k of Object.keys(LIBERA_NIVEL.receita)) nomes[k] = ITENS[RECEITAS[k]?.faz || k]?.nome || k;
    for (const k of Object.keys(LIBERA_NIVEL.obra)) nomes[k] = (CONSTRUCOES[k]?.nome || ITENS[k]?.nome || k);
    const novos = []; for (let nv = de + 1; nv <= p.nivel; nv++) novos.push(...liberaNoNivel(nv, nomes));
    // missões desligadas (André 2026-11-28): a região e o recurso abrem no nível da missão que abria; avisa o que abriu
    if (!MISSOES_LIGA.historia) for (const M of HISTORIA) if (M.nv > de && M.nv <= p.nivel && (p.hist?.p || 0) <= HISTORIA.indexOf(M)) for (const k of M.libera || []) if (nomeLibera(k) !== k) novos.push(nomeLibera(k));
    if (novos.length) this.evento({ t: 'aviso', para: j.id, texto: `Liberado: ${novos.join(', ')}` });
    const M = missaoAtual(p);
    if (M && !p.hist?.ac && M.nv > de && M.nv <= p.nivel) this.evento({ t: 'aviso', para: j.id, texto: `Missão nova: fale com ${this.nomeNpc(M.npc)} (${M.nome})` });
  }
  nomeNpc(id) { const n = (this.mapa.npcs || []).find((o) => o.id === id); return n ? n.nome.split(',')[0] : id; }
  // o monstro b mora numa região que ainda está fechada para o herói j? (vale o meio do campo de caça dele)
  mobFechadoPara(b, j) {
    if (!j?.prog || b.tipo === 'jogador') return false;
    if (b.sp?.corrida || b.corrida || j.corrida || j.caverna) return false; // dentro da gruta/dungeon a névoa de cima não vale (André 2026-12-07: na Fenda do Warrok, embaixo da B3, ninguém abaixo do Nv 50 conseguia bater nos monstros)
    const d = b.sp?.caca != null ? this.cacas[b.sp.caca]?.def : null, o = d || b.casa || b;
    return !!zonaFechadaEm(j.prog, o.x, o.z);
  }
  // (x, z) está numa zona que a névoa ainda fecha para j? Avisa (no máximo a cada 4 s) qual missão abre
  naNevoa(j, x, z) {
    if (j.pvp) return false; // na Arena PvP (dentro da névoa de propósito, shared/arena.js): a névoa não vale
    if (j.caverna || j.corrida) return false; // dentro da gruta/dungeon (André 2026-12-07): o salão passa por baixo de zona na névoa (Fenda do Warrok sob a B3) e o herói travava no meio da corrida
    const Z = zonaFechadaEm(j.prog, x, z); if (!Z) return false;
    if (!(j.nevoaT > this.tempo)) { j.nevoaT = this.tempo + 4; this.evento({ t: 'aviso', para: j.id, texto: textoNevoa(j.prog, Z.id) }); this.evento({ t: 'nevoa', para: j.id, zona: Z.id }); }
    return true;
  }
  // ---------- História principal com etapas (André 2026-11-11, shared/historia.js e HISTORIA em shared/dados.js) ----------
  // Falar com um NPC: dar a missão, cumprir a etapa "falar" (com a fala dele e os itens que ele pega) ou entregar.
  // Devolve true se o NPC falou da história. pediu = o jogador tocou em "Missão" (senão o NPC de serviço, como a cura, a
  // loja ou o reset, faz o que faz sempre quando a etapa não é com ele).
  falaHistoria(j, npc, diga, pediu = false) {
    const p = j.prog, M = missaoAtual(p); if (!M) return false;
    const h = p.hist || (p.hist = histNova());
    if (!h.ac) {
      if (M.npc !== npc.id || p.nivel < M.nv) return false; // ainda cedo: o NPC fala o de sempre
      Object.assign(h, { ac: true, e: 0, n: 0, m: 0, at: M.id }); j.progSujo = true; // at: a missão aceita (missão nova no meio da lista não herda a etapa de outra)
      if (primeiraDoCap(h.p)) { const C = capituloDe(M); if (C) this.evento({ t: 'capitulo', para: j.id, fase: 'abre', n: C.n, nome: C.nome, frase: C.frase, ato: C.ato }); }
      this.evento({ t: 'aviso', para: j.id, texto: 'Missão nova: ' + M.nome });
      if (M.recebe) this.darItens(j, M.recebe);
      if (M.cena) this.cena(j, M.cena); // cena ao aceitar a missão
      diga(M.pedido, { missao: M.id });
      if (!this.checarEtapa(j)) this.kitEtapa(j); // shared/kit.js: o que falta para a primeira etapa (só nas que ensinam)
      this.hortaMissao(j); // o que já está plantado e a missão usa fica pronto (só a cota)
      this.avisarProg(j);
      return true;
    }
    const L = etapasDe(M), E = L[h.e];
    if (E?.ev === 'falar' && E.npc === npc.id) {
      if (E.entregar) {
        const falta = Object.entries(E.entregar).filter(([k, n]) => contar(p.mochila, k) < n);
        if (falta.length) {
          if (!pediu && npc.funcao && !['missao', 'dica'].includes(npc.funcao)) return false;
          diga(this.lembraHistoria(M, E, `Ainda falta: ${falta.map(([k, n]) => `${ITENS[k].nome} ${contar(p.mochila, k)}/${n}`).join(', ')}.`), { missao: M.id }); return true;
        }
        for (const [k, n] of Object.entries(E.entregar)) tirar(p.mochila, k, n);
      }
      if (h.e >= L.length - 1) return this.concluirMissao(j, M, diga), true;
      if (E.fala) diga(E.fala, { missao: M.id });
      this.proximaEtapa(j);
      return true;
    }
    // a etapa da vez é outra: só o NPC da missão (ou quem o jogador chamou pela missão) lembra o que falta
    if (M.npc !== npc.id && !pediu) return false;
    if (!pediu && npc.funcao && !['missao', 'dica'].includes(npc.funcao)) return false;
    if (M.npc !== npc.id) return false;
    diga(this.lembraHistoria(M, E, `Falta: ${this.textoEtapa(j)}.`), { missao: M.id });
    if (this.kitEtapa(j)) this.avisarProg(j); // falou de novo com o NPC: o que falta (o evoluir que falhou)
    return true;
  }
  // André 2026-11-18 ("quando você está conversando com o NPC só dá ordem"): voltar ao NPC no meio da missão traz o
  // porquê dela (lembra da etapa ou da missão, em shared/dados.js HISTORIA) e, na linha de baixo, o que falta
  lembraHistoria(M, E, falta) {
    const l = E?.lembra || M?.lembra;
    return l ? `${l}\n${falta}` : falta;
  }
  // Cena da história (CENAS em shared/dados.js, godot-prototipo/cinematica.gd): põe o herói no lugar dela, se tiver, e
  // manda o app tocar. Só para quem vê (o herói fica onde a cena deixou).
  cena(j, id) {
    const C = CENAS[id]; if (!C || j.bot) return;
    if (C.heroi?.pos) {
      const [x, z] = C.heroi.pos, y = this.terreno.altura(x, z, (j.y || 0) + 2);
      Object.assign(j, { x, z, y, ry: C.heroi.ry ?? j.ry, vy: 0, chao: true, esc: null });
      this.corrigir(j);
    }
    this.evento({ t: 'cena', para: j.id, id });
    // durante a cena (no meio da luta, do lado dos monstros) ninguém bate no herói: a soma das tomadas e a saída
    j.cenaAte = this.tempo + C.tomadas.reduce((a, T) => a + (T.d || 3), 0) + 1.5;
  }
  // monstro c caiu e j ganhou: conta na etapa de matar (campo, tipo e chefe da história)
  contarHistoria(j, c) {
    const campo = c.sp?.caca != null ? this.cacas[c.sp.caca]?.def?.id : null;
    this.historia(j, 'matar', { campo, tipo: c.tipo, hc: c.hc || null, sala: c.sp?.caverna || null, nivel: c.nivel || 1 }); // nivel: contrato de caça da Guilda
  }
  // Algo aconteceu com j (ev e dados d): conta na etapa da vez se casar (shared/historia.js casaEtapa)
  historia(j, ev, d = {}) {
    if (this.aoHistoria) this.aoHistoria(j, ev, d); // medidor dos jogadores (server/medidor.js): os materiais que ele coletou e criou
    if (ev === 'matar' && j?.bot) j.mortesProd = (j.mortesProd | 0) + 1; // produção do recruta por hora (MORAL.prod, shared/cla.js)
    if (ev !== 'diaria' && ev !== 'diaria_vista') { this.contarDiaria(j, ev, d); this.contarGuilda(j, ev, d); } // diárias e contratos da Guilda contam pelo mesmo funil
    if (!MISSOES_LIGA.historia) return; // missões desligadas (André 2026-11-27): a etapa aceita antes fica parada no save
    const p = j?.prog, h = p?.hist; if (!h?.ac || j.bot) return;
    const M = HISTORIA[h.p], E = M && etapasDe(M)[h.e]; if (!E) return;
    // colheu antes da etapa "Colha" (a horta da missão fica pronta ao plantar, e dá para colher já na etapa de regar):
    // guarda em hist.cc, e a etapa "Colha" começa com essas (André 2026-11-14: Provisões travada em "Colha 0/6")
    if (ev === 'colher' && E.ev !== 'colher' && etapasDe(M).some((N, i) => i > h.e && N.ev === 'colher')) { h.cc = (h.cc || 0) + 1; j.progSujo = true; }
    if (E.ev === 'falar') return;
    const add = casaEtapa(E, ev, d); if (!add) return;
    const t = totalEtapa(E);
    h.n = Math.min(t, h.n + add); j.progSujo = true;
    if (h.n >= t) return this.proximaEtapa(j);
    this.evento({ t: 'aviso', para: j.id, texto: `${E.txt} (${h.n}/${t})` });
    this.avisarProg(j);
  }
  proximaEtapa(j) {
    const h = j.prog.hist, M = HISTORIA[h.p], L = etapasDe(M), E = L[h.e];
    if (E?.cena) this.cena(j, E.cena); // cena ao terminar a etapa
    if (E?.diz) this.evento({ t: 'aviso', para: j.id, texto: E.diz });
    h.e++; h.n = 0; h.m = 0; j.progSujo = true;
    const N = L[h.e];
    if (!N) return this.concluirMissao(j, M, null);
    if (N.ev === 'colher' && h.cc) h.n = Math.min(totalEtapa(N), h.cc); // o que já colheu antes conta
    delete h.cc;
    this.evento({ t: 'etapa', para: j.id, txt: N.txt, e: h.e, total: L.length });
    this.hortaMissao(j); // etapa nova que usa legume: o que já está plantado fica pronto (só a cota)
    if (!this.checarEtapa(j)) { this.kitEtapa(j); this.avisarProg(j); }
  }
  // a etapa da vez já está feita? (ja: o que o herói já tem; ter: itens na mochila; noite; lugar). Avança se sim.
  checarEtapa(j) {
    const p = j.prog, h = p.hist, E = etapaAtual(p); if (!E) return false;
    if (E.cena && j.cenaAte > this.tempo && (E.ev === 'pos' || E.ev === 'pistas')) return false; // etapa de lugar com cena espera a cena que está tocando (duas não se atropelam)
    let feito = false;
    if (E.ja === 'lote') feito = !!this.loteDe(j);
    else if (E.ja === 'peca') { // peças do terreno: com n > 1 conta quantas já estão lá (4 fundações)
      const q = this.loteDe(j)?.pecas.filter((o) => o.k === E.k).length || 0;
      if ((E.n || 1) > 1 && Math.min(q, E.n) > h.n) { h.n = Math.min(q, E.n); j.progSujo = true; this.avisarProg(j); }
      feito = q >= (E.n || 1);
    }
    else if (E.ja === 'tem') feito = contar(p.mochila, E.k) > 0 || (E.k === 'barquinho' && j.veiculo === 'barquinho') || (E.k === 'navio' && !!p.navio); // navio já feito (na água ou no porto)
    else if (E.ja === 'atributos') feito = Object.values(p.atr).some((v) => v > 3);
    else if (E.ja === 'passe') feito = contar(p.mochila, 'passe_caverna') > 0; // já tem o Passe da Caverna
    else if (E.ja === 'carrinho') feito = (p.carrinho?.lv || 0) >= (E.min || 1); // carrinho já no nível pedido
    else if (E.ja === 'totem') feito = (p.totens || []).includes(E.k); // já tocou esse totem antes
    else if (E.ja === 'arma') feito = Math.max(p.equip?.espada?.r ?? -1, p.equip?.cajado?.r ?? -1) >= (E.min || 0); // arma equipada dessa raridade
    else if (E.ja === 'recrutas') feito = (p.cla?.m?.length || 0) >= (E.min || 1); // Ato do Clã: já tem os recrutas pedidos
    else if (E.ja === 'cla_nv') feito = !!p.cla && (p.cla.nv || 1) >= (E.min || 1); // o clã já está no nível pedido
    else if (E.ja === 'escolta') feito = !!this.baseDe?.(j)?.missaoOk; // já cumpriu uma Escolta do Clã
    else if (E.ja === 'guerra') feito = j.guerra === true; // fora da zona segura, acima da Trégua (shared/guerra.js)
    else if (E.ja === 'cofre') feito = (p.cla?.cofre || 0) >= (E.min || 1); // o cofre do clã já tem o que a etapa pede
    else if (E.ja === 'carro_ok') feito = !!p.carrinho && !p.carrinho.quebrado && p.carrinho.vida >= VEICULOS.carrinho.vida; // inteiro
    if (!feito && E.ev === 'ter') {
      const n = Object.entries(E.itens).reduce((a, [k, q]) => a + Math.min(q, contar(p.mochila, k)), 0);
      if (n !== h.n) { h.n = n; j.progSujo = true; this.avisarProg(j); }
      feito = n >= totalEtapa(E);
    }
    if (!feito && E.ev === 'colher') { // "Colha o que plantou": já colheu tudo, ou não sobrou planta no terreno (nunca trava)
      const L = this.loteDe?.(j);
      feito = h.n >= totalEtapa(E) || (!!L && !Object.values(L.horta || {}).some((t) => t?.c));
    }
    if (!feito && E.ev === 'noite') feito = ehNoite(horaDoJogo(p.dia));
    if (!feito && E.ev === 'time') feito = (j.time?.membros.length || 0) >= 2; // alguém no time (a Cecília e o Dario contam)
    if (!feito && E.ev === 'pos' && !j.morto) {
      const [x, z, r, y] = E.pos;
      feito = Math.hypot(j.x - x, j.z - z) <= r && (y == null || (j.y || 0) >= y) && (!E.barco || j.veiculo === 'barquinho') && (!E.caverna || !!j.caverna)
        && (!E.navio || j.veiculo === 'navio') && (E.ate == null || (j.y || 0) <= E.ate); // navio; ate: abaixo dessa altura (no túnel da gruta, não no morro em cima)
    }
    if (!feito && E.ev === 'pistas' && !j.morto) {
      E.pontos.forEach(([x, z, nome], i) => {
        if (h.m & (1 << i) || Math.hypot(j.x - x, j.z - z) > 3.5) return;
        h.m |= 1 << i; h.n = Math.min(E.pontos.length, h.n + 1); j.progSujo = true;
        this.evento({ t: 'aviso', para: j.id, texto: `Pista: ${nome} (${h.n}/${E.pontos.length})` });
        this.avisarProg(j);
      });
      feito = h.n >= E.pontos.length;
    }
    if (feito) this.proximaEtapa(j);
    return feito;
  }
  // a cada meio segundo: etapas de lugar, noite e mochila, e o chefe da história aparece para quem chega no campo dele
  passoHistoria(dt) {
    this.histT = (this.histT || 0) - dt; if (this.histT > 0) return;
    this.histT = 0.5;
    for (const j of this.jogadores.values()) {
      if (j.bot || j.criando || !j.prog.hist?.ac) continue;
      const E = etapaAtual(j.prog); if (!E) continue;
      if (E.ja || ['ter', 'noite', 'pos', 'pistas', 'time', 'colher'].includes(E.ev)) this.checarEtapa(j);
      if (E.hc) this.chamarChefe(j, E.hc);
      // horta da missão (André 2026-11-17): planta que a missão ainda precisa fica pronta sem precisar tocar nela
      if (!(j.hortaT > this.tempo)) { j.hortaT = this.tempo + 1; this.hortaMissao(j); this.hortaMissaoPronta(j); }
    }
  }
  // Chefe com nome (CHEFES_HISTORIA): um monstro vivo do campo vira o chefe quando o herói da etapa está a menos de 60 m
  // (o mesmo modelo, maior e com outro brilho). Morto, some como os outros e a vaga volta normal.
  chamarChefe(j, id) {
    const C = CHEFES_HISTORIA[id]; if (!C) return;
    if (C.noite && !ehNoite(horaDoJogo(j.prog.dia))) return;
    if (this.inimigos.some((e) => e.hc === id && !e.morto)) return;
    let e = null;
    if (C.sala) { // sala da caverna da montanha: o monstro da sala vira o chefe quando o herói está lá dentro, perto dela
      const S = this.dungeon?.salas.find((o) => o.def.id === C.sala); if (!S || !j.caverna) return;
      const pt = S.def.pontos[0]; if (Math.hypot(j.x - pt.x, j.z - pt.z) > 25) return;
      e = S.vagas.map((vg) => vg.e).find((o) => o && !o.morto && o.tipo === C.tipo && !o.hc && !(o.atacantes?.size));
    } else {
      const ci = this.cacas.findIndex((c) => c.def.id === C.campo); if (ci < 0) return;
      const def = this.cacas[ci].def; if (Math.hypot(j.x - def.x, j.z - def.z) > 60) return;
      e = this.inimigos.find((o) => o.sp?.caca === ci && !o.morto && o.tipo === C.tipo && !o.hc && !(o.atacantes?.size));
    }
    if (!e) return;
    Object.assign(e, { hc: id, nome: C.nome, esc: C.escala, cor: C.cor, vidaMax: Math.round(e.vidaMax * C.vida), dano: Math.round((e.dano || 0) * C.dano) });
    e.vida = e.vidaMax;
    if (C.skills) { // golpes com aviso no chão (Entrega 5: Arauto, Sentinela, Vesper), no espaço do campo ou da sala da gruta
      const def = this.cacas[e.sp?.caca]?.def;
      Object.assign(e, { hcSk: true, skillCd: COMBATE_BOSS.primeiraSkill, skillI: 0, skillSeq: 0, faseI: 0, arena: { x: def?.x ?? e.x, z: def?.z ?? e.z, r: Math.max(def?.r || 8, 8) } });
    }
    this.evento({ t: 'aviso', para: j.id, texto: `${C.nome} apareceu!` });
  }
  // Chefe da história que para a luta no meio (foge em CHEFES_HISTORIA, o Kael): diz a fala, some na névoa e conta como
  // vencido para quem lutou com ele ou estava perto. Sem XP nem drop: o prêmio é o da missão.
  fugirChefe(c) {
    const C = CHEFES_HISTORIA[c.hc];
    for (const j of this.jogadores.values()) {
      if (j.morto || j.criando || !(c.atacantes?.has(j.id) || dist(j, c) < 14)) continue;
      if (C.fala) this.evento({ t: 'aviso', para: j.id, texto: C.fala });
      this.contarHistoria(j, c);
    }
    this.evento({ t: 'nevoa_some', x: r2(c.x), y: r2(c.y || 0), z: r2(c.z) });
    c.morto = true; c.atacantes = null; c.trava = Infinity;
    const i = this.inimigos.indexOf(c); if (i >= 0) this.inimigos.splice(i, 1); // some na hora (a vaga do campo abre)
    if (c.sp?.caca != null) { const vg = this.cacas[c.sp.caca].vagas[c.sp.vaga]; if (vg?.e === c) vg.e = null; }
  }
  // missão entregue: prêmio, presente, o que libera, cartão do fim do capítulo e a próxima missão
  concluirMissao(j, M, diga) {
    const p = j.prog, h = p.hist, i = h.p;
    Object.assign(h, { p: h.p + 1, ac: false, e: 0, n: 0, m: 0, u: M.id }); j.progSujo = true; // u: a última entregue (historia.js histValida)
    const abre = M.libera.length > 0 || !!M.grande, P = HISTORIA_PREMIO; // grande: a última missão vale como a que abre região
    const ouro = (abre ? P.ouro : P.ouroEtapa) * M.nv; p.ouro = (p.ouro || 0) + ouro; this.caixa(j, 'missao', ouro);
    this.evento({ t: 'aviso', para: j.id, texto: `Missão cumprida: ${M.nome} (+${ouro} de ouro)` });
    if (M.presente) this.darItens(j, M.presente);
    if (M.gravar) this.gravarEstrela(j); // capítulo 15: o Tomás grava a estrela na arma (+1 de reforço)
    if (M.titulo) this.evento({ t: 'aviso', para: j.id, texto: `Título novo: ${M.titulo}` }); // título do ato (histInfo.titulo)
    this.evento({ t: 'historia', para: j.id, id: M.id, libera: M.libera });
    this.conferirTitulos(j, false, true); // título do ato (o aviso "Título novo" já foi aí em cima)
    for (const k of M.libera) this.evento({ t: 'aviso', para: j.id, texto: `Liberado: ${nomeLibera(k)}` });
    if (diga) diga(M.pronto, { missao: M.id });
    else if (M.pronto) this.evento({ t: 'aviso', para: j.id, texto: `${this.nomeNpc(M.npc)}: ${M.pronto}` });
    if (ultimaDoCap(i)) {
      const C = capituloDe(M), N = HISTORIA[h.p], CN = N && capituloDe(N);
      if (C) this.evento({ t: 'capitulo', para: j.id, fase: 'fecha', n: C.n, nome: C.nome, prox: CN ? { n: CN.n, nome: CN.nome, nv: N.nv } : null });
    }
    this.ganharXP(j, Math.round(xpProximo(M.nv) * (abre ? P.xp : P.xpEtapa)));
    const N = missaoAtual(p); if (N && N.nv <= p.nivel) this.evento({ t: 'aviso', para: j.id, texto: `Próxima missão: fale com ${this.nomeNpc(N.npc)}` });
    this.avisarProg(j);
  }
  // a estrela na lâmina (história v2, capítulo 15): a melhor arma equipada ganha +1 de reforço de graça (até o máximo)
  gravarEstrela(j) {
    const p = j.prog, a = ['espada', 'cajado'].map((l) => p.equip?.[l]).filter(Boolean).sort((x, y) => (y.r | 0) - (x.r | 0))[0];
    if (!a) return;
    const max = REFORCO.max[a.r] || 0;
    if ((a.e | 0) < max) a.e = (a.e | 0) + 1;
    this.aplicarStatus(j);
    this.evento({ t: 'aviso', para: j.id, texto: `A estrela de Aurora está gravada: ${nomeItem(a)} +${a.e | 0}` });
  }
  // itens de presente (sem lugar na mochila, o resto cai no baú do correio? não: avisa e perde só o que não coube)
  // devolve o que o bug da fornalha comeu (DEVOLVER_FORNALHA), em pilhas, até onde a mochila deixar; o resto espera a próxima entrada
  devolverFornalha(j) {
    const D = DEVOLVER_FORNALHA, p = j.prog;
    if (!D?.v) return;
    if (!p.devForno || p.devForno.v !== D.v) p.devForno = { v: D.v, falta: { ...D.itens } };
    const falta = p.devForno.falta || {}, ganhou = [];
    for (const [k, total] of Object.entries(falta)) {
      if (!ITENS[k] || !(total > 0)) { delete falta[k]; continue; }
      const P = ITENS[k].pilha || 50; let foi = 0;
      while (foi < total) { const q = guardarQueCabe(p.mochila, { k, n: Math.min(P, total - foi) }); foi += q; if (q < Math.min(P, total - foi + q)) break; }
      if (foi) { ganhou.push(`${foi} ${ITENS[k].nome}`); j.progSujo = true; }
      if (foi >= total) delete falta[k]; else falta[k] = total - foi;
    }
    if (ganhou.length) this.evento({ t: 'aviso', para: j.id, texto: `Devolução da fornalha: ${ganhou.join(', ')}` });
    if (Object.keys(falta).length) this.evento({ t: 'aviso', para: j.id, texto: 'Mochila cheia: o resto da devolução entra quando você entrar de novo' });
  }
  // passes de presente para testar as dungeons (PRESENTE_PASSES): mesma conta da devolução da fornalha, uma vez por marca
  presentePasses(j) {
    const D = PRESENTE_PASSES, p = j.prog;
    if (!D?.v) return;
    if (!p.presPasses || p.presPasses.v !== D.v) p.presPasses = { v: D.v, falta: Object.fromEntries(DUNGEONS.map((G) => [G.passe.k, D.n])) };
    const falta = p.presPasses.falta || {}, ganhou = [];
    for (const [k, total] of Object.entries(falta)) {
      if (!ITENS[k] || !(total > 0)) { delete falta[k]; continue; }
      const P = ITENS[k].pilha || 20; let foi = 0;
      while (foi < total) { const quer = Math.min(P, total - foi), q = guardarQueCabe(p.mochila, { k, n: quer }); foi += q; if (q < quer) break; }
      if (foi) { ganhou.push(`${foi} ${ITENS[k].nome}`); j.progSujo = true; }
      if (foi >= total) delete falta[k]; else falta[k] = total - foi;
    }
    if (ganhou.length) this.evento({ t: 'aviso', para: j.id, texto: `Presente: ${ganhou.join(', ')}` });
    if (Object.keys(falta).length) this.evento({ t: 'aviso', para: j.id, texto: 'Mochila cheia: o resto dos passes entra quando você entrar de novo' });
  }
  darItens(j, itens) {
    const p = j.prog, ganhou = [];
    for (const [k, v] of Object.entries(itens)) {
      const it = typeof v === 'object' ? { k, r: v.r ?? 0, ...(v.e ? { e: v.e } : {}) } : { k, n: v };
      const q = guardarQueCabe(p.mochila, it); // pilha: o que couber entra (só o resto se perde)
      if (q) ganhou.push(typeof v === 'object' ? nomeItem(it) + (v.e ? ` +${v.e}` : '') : `${q} ${ITENS[k].nome}`);
      if (q < (it.n || 1)) this.evento({ t: 'aviso', para: j.id, texto: `Mochila cheia: ${nomeItem(it)} não coube` });
    }
    if (ganhou.length) this.evento({ t: 'aviso', para: j.id, texto: `Presente: ${ganhou.join(', ')}` });
    this.aplicarStatus(j);
  }
  // texto da etapa da vez com o andamento ("Derrube Puglins na Clareira dos Puglins 3/6")
  textoEtapa(j) {
    const p = j.prog, h = p.hist, M = missaoAtual(p); if (!M) return '';
    if (!h?.ac) return p.nivel < M.nv ? `Libera no Nv ${M.nv} (${this.nomeNpc(M.npc)})` : `Fale com ${this.nomeNpc(M.npc)}`;
    const E = etapaAtual(p); if (!E) return '';
    const t = totalEtapa(E);
    const f = this.juntaDe(j, E); if (f) return this.textoJunta(E, f, t > 1 ? ` (${h.n}/${t})` : ''); // falta material: "Barquinho: corte Lenha 12/30"; "Sopa de legumes 1/3: colha Rabanete 0/2"
    // quanto falta da etapa sempre entre parênteses, também quando é 1 (André 2026-11-14: o "6/8" da parte da missão
    // parecia "fiz 6 barras de ferro"): "Funda 1 barra de aço na fornalha (0/1)"; a parte fica no app ("Parte 7/8 ·")
    let txt = `${E.txt} (${h.n}/${t})`;
    if (E.ev === 'noite') { const hr = horaDoJogo(p.dia); txt += ` · agora são ${String(Math.floor(hr)).padStart(2, '0')}h`; }
    return txt;
  }
  // para onde o "Ir" do quadrinho leva: { x, z, nome, npc } ou null
  // "Ir" para dentro de uma caverna do mundo grande (o covil, o selo do fundo): enquanto o herói está fora do túnel, o
  // alvo é a boca da caverna (a rota pela estrada chega na frente dela; o ponto lá dentro fica debaixo do morro)
  alvoHistoria(j) {
    const a = this.alvoHistoriaDentro(j); if (!a) return a;
    const T = TUNEIS.find((C) => C.def?.linha && noTunel(C, a.x, a.z, 1)); if (!T) return a;
    const dentro = noTunel(T, j.x, j.z, 1); if (dentro && (j.y || 0) < dentro.y + 6) return a;
    const [bx, bz] = T.def.linha[0];
    return { x: bx, z: bz, nome: `a entrada da ${T.def.nome || 'caverna'}`, npc: '' };
  }
  alvoHistoriaDentro(j) {
    const p = j.prog, h = p.hist, M = missaoAtual(p); if (!M) return null;
    const npcEm = (id) => { const n = (this.mapa.npcs || []).find((o) => o.id === id); return n ? { x: r2(n.x), z: r2(n.z), nome: n.nome.split(',')[0], npc: n.id } : null; };
    if (!h?.ac) return npcEm(M.npc);
    const E = etapaAtual(p); if (!E) return null;
    const aberto = (x, z) => !zonaFechadaEm(p, x, z);
    const resolve = (a, peixe = E.k) => {
      if (!a) return null;
      if (a === 'pos') { const [x, z] = E.pos; return { x, z, nome: E.txt, npc: '' }; }
      if (a === 'treino') { const t = this.inimigos.find((e) => e.treino); return t ? { x: r2(t.x), z: r2(t.z), nome: 'o espantalho', npc: '' } : null; }
      if (a === 'lote') { const L = this.loteDe(j), d = L?.def || VILAS_TERRENO[0].area; return L ? { x: r2((d.x0 + d.x1) / 2), z: r2((d.z0 + d.z1) / 2), nome: 'o seu terreno', npc: '' } : { x: d.x, z: d.z, nome: 'as Terras da Estrada', npc: '' }; }
      if (a === 'spot') { // o spot onde sai o peixe pedido (sardinha só no mar, garoupa só no raro); mar só com o radar ligado
        const k = typeof peixe === 'string' && ITENS[peixe] ? peixe : null, mar = soNoMar(k);
        if (mar && !(j.radarAte > this.tempo)) return null;
        let b = null, md = Infinity;
        for (const v of this.spots) {
          if (!v.ativo || !aberto(v.x, v.z) || (k ? !(PESCA.spots[v.tipo].peixes[v.agua] || []).some(([q]) => q === k) : v.tipo !== 'comum')) continue;
          const d = Math.hypot(v.x - j.x, v.z - j.z); if (d < md) { md = d; b = v; }
        }
        return b ? { x: r2(b.x), z: r2(b.z), nome: 'o spot de pesca', npc: '' } : mar ? null : { x: -3, z: 180, nome: 'o Lago Grande', npc: '' };
      }
      const [tipo, id] = a.split(':');
      if (tipo === 'npc') return npcEm(id);
      if (tipo === 'totem') { const t = TOTENS.lista.find((o) => o.id === id); return t ? { x: t.x, z: t.z, nome: 'o totem de ' + t.nome, npc: '' } : null; }
      if (tipo === 'estacao') { const E = (this.mapa.estacoes || []).find((o) => o.id === id); return E ? { x: r2(E.x), z: r2(E.z), nome: E.nome, npc: '', estacao: E.id } : null; }
      if (tipo === 'caca') { const c = this.cacaDef(id); return c ? { x: c.x, z: c.z, nome: c.nome || 'o campo', npc: '' } : null; }
      if (tipo === 'veio' || a === 'solto') {
        const tipos = a === 'solto' ? ['galho', 'pedrinha'] : [id];
        let b = null, md = Infinity;
        for (const no of this.coletaveis.values()) {
          if (!tipos.includes(no.tipo) || !aberto(no.x, no.z)) continue;
          const d = Math.hypot(no.x - j.x, no.z - j.z); if (d < md && this.cargas(j, no) > 0) { md = d; b = no; }
        }
        return b ? { x: r2(b.x), z: r2(b.z), nome: COLETA[b.tipo]?.nome || 'o recurso', npc: '' } : null;
      }
      return null;
    };
    { const f = this.juntaDe(j, E); if (f && f.pre) return f.alvo || null; // passo antes (carrinho, barquinho, radar)
      if (f && f.fonte) { // falta algo (shared/kit.js): o Ir leva à fonte, até na etapa de entregar ao NPC
        const F = f.fonte;
        if (F === 'receita') { const k = this.estacaoDaEtapa({ k: f.k }); if (!k) return null; const a = this.estacaoMaisPerto(j, k, aberto); if (a) return a; if (k === 'fogao' || k === 'fornalha') return resolve('lote'); } // fogão: o do terreno // ferramenta: cria na mochila, aqui mesmo
        else if (F === 'forno') { let b = null, md = Infinity; for (const o of this.mapa.estacoes || []) if (o.k === 'fornalha' && aberto(o.x, o.z)) { const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < md) { md = d; b = o; } } if (b) return { x: r2(b.x), z: r2(b.z), nome: b.nome, npc: '', estacao: b.id }; }
        else if (F === 'destruir' || F === 'ouro') return null; // na mochila / o jogo todo dá ouro
        else if (['lote', 'plantar', 'regar', 'cresce'].includes(F)) return resolve('lote');
        else if (F === 'loja') return npcEm('comerciante');
        else if (F === 'sintese') return npcEm('alquimista');
        else if (F.startsWith('npc:')) return npcEm(F.slice(4));
        else if (F === 'spot') return resolve('spot', f.k);
        else { const a = resolve(F); if (a) return a; } } }
    if (E.ev === 'falar') return npcEm(E.npc);
    if (E.ev === 'pistas') { const i = E.pontos.findIndex((q, k) => !(h.m & (1 << k))); const q = E.pontos[Math.max(0, i)]; return { x: q[0], z: q[1], nome: q[2], npc: '' }; }
    if (E.hc) { // chefe da caverna (sala, sem campo) que ainda não apareceu: vale o lugar da etapa (robô das missões: o Ir do Trono não levava a lugar nenhum)
      const C = CHEFES_HISTORIA[E.hc], c = this.cacaDef(C?.campo), b = this.inimigos.find((e) => e.hc === E.hc && !e.morto);
      if (b) return { x: r2(b.x), z: r2(b.z), nome: C.nome, npc: '' };
      if (c) return { x: c.x, z: c.z, nome: c.nome || C.nome, npc: '' };
      const S = C?.sala && this.dungeon?.salas.find((o) => o.def.id === C.sala)?.def.pontos[0];
      return E.alvo ? resolve(E.alvo) : S ? { x: r2(S.x), z: r2(S.z), nome: C.nome, npc: '' } : null;
    }
    if (E.alvo && typeof E.alvo === 'object') { const k = Object.keys(E.alvo).find((q) => contar(p.mochila, q) < E.itens[q]); return resolve(E.alvo[k || Object.keys(E.alvo)[0]]); }
    if (E.alvo === 'lote' && E.ev === 'criar') { // assar, fundir, criar no terreno: direto na estação dele (não no meio do terreno)
      const k = this.estacaoDaEtapa(E), L = this.loteDe(j), o = k && L?.pecas.find((q) => q.k === k);
      if (o) return { x: r2(o.x), z: r2(o.z), nome: CONSTRUCOES[k]?.nome || k, npc: '' };
    }
    if (E.alvo) return resolve(E.alvo);
    // criar sem alvo escrito (barquinho, carrinho, galão, regador): a estação onde se cria, nunca o NPC da missão
    // (André 2026-11-12: o barquinho levava ao Nico, e lá o guia piscava "Criar pack")
    if (E.ev === 'criar' || E.ev === 'construir') { const k = this.estacaoDaEtapa(E); if (k) return this.estacaoMaisPerto(j, k, aberto); }
    // carrinho no chão (abastecer, consertar): o Ir leva até ele
    if (E.ev === 'veiculo' && p.carrinho?.chao && j.veiculo !== 'carrinho') return { x: r2(p.carrinho.chao.x), z: r2(p.carrinho.chao.z), nome: 'o seu carrinho', npc: '' };
    if (E.ev === 'matar' && E.campos) { let b = null, md = Infinity; for (const id of E.campos) { const c = this.cacaDef(id); if (c && aberto(c.x, c.z)) { const d = Math.hypot(c.x - j.x, c.z - j.z); if (d < md) { md = d; b = c; } } } return b ? { x: b.x, z: b.z, nome: b.nome || 'o campo', npc: '' } : null; }
    return null;
  }
  // a estação que a etapa de criar pede ('' = cria em qualquer lugar)
  estacaoDaEtapa(E) {
    const k = String(E.k || '').replace(/^obra_/, '');
    const F = FERRAMENTAS_FAZENDA[k] || CONSTRUCOES[k];
    if (F) return F.bancada ? 'bancada' : '';
    const R = RECEITAS[E.k] || Object.values(RECEITAS).find((o) => o.faz === E.k);
    return R ? RECEITA_ESTACAO(R) : '';
  }
  // a estação mais perto desse tipo: as públicas da vila e as dos terrenos (fornalha e fogão só os do próprio terreno)
  estacaoMaisPerto(j, k, aberto = () => true) {
    let b = null, md = Infinity;
    const ver = (o, nome, id) => { if (!aberto(o.x, o.z)) return; const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < md) { md = d; b = { x: r2(o.x), z: r2(o.z), nome, npc: '', ...(id ? { estacao: id } : {}) }; } };
    for (const o of this.mapa.estacoes || []) if (o.k === k) ver(o, o.nome, o.id);
    for (const L of this.lotes.values()) for (const o of L.pecas) if (o.k === k && ((k !== 'fornalha' && k !== 'fogao') || (L.dono && L.dono === j.conta))) ver(o, CONSTRUCOES[k]?.nome || k, '');
    return b;
  }
  cacaDef(id) { return this.cacas.find((c) => c.def.id === id)?.def || null; }
  // o que o app mostra da história (quadrinho da missão, botão Ir, botão "Missão" no NPC certo, marca no chão)
  histInfo(j) {
    const p = j.prog, h = p.hist, M = missaoAtual(p); if (!M || !h) return null;
    const E = h.ac ? etapaAtual(p) : null;
    const tit = HISTORIA.slice(0, h.p).filter((o) => o.titulo).at(-1)?.titulo || ''; // título do último ato fechado
    // ev/k/min/de: o tipo da etapa, para o guia do app (guia.gd, André 2026-11-12: o botão do próximo toque pisca)
    const fj = E ? this.juntaDe(j, E) : null; // juntando material: o guia segue a coleta (shared/kit.js)
    const npc = !h.ac ? (p.nivel >= M.nv ? M.npc : '') : E?.ev === 'falar' && !fj ? E.npc : ''; // entregar sem ter tudo: junta antes
    const guia = fj ? this.guiaJunta(fj) : E ? { ev: E.ev, ...(E.k != null ? { k: E.k } : {}), ...(E.min != null ? { min: E.min } : {}), ...(E.de != null ? { de: E.de } : {}), ...(E.skill ? { skill: true } : {}), ...(E.barco ? { barco: true } : {}), ...(E.ver ? { ver: true } : {}) } : {};
    if (guia.ev === 'comprar' && !guia.qtd && E?.ev === 'comprar') guia.qtd = Math.max(1, (E.n || 1) - (h.n || 0)); // "Compre 3 poções": a compra abre com 3
    return { id: M.id, cap: M.cap, nome: M.nome, txt: this.textoEtapa(j), e: h.ac ? h.e : -1, npc, alvo: this.alvoHistoria(j), marca: !!E?.marca || E?.ev === 'pistas', ...guia, ...(tit ? { titulo: tit } : {}), ...(h.ac && E && !j.bot ? (() => { const l = [...pedidosDaEtapa(E, p)]; return l.length ? { livre: l } : {}; })() : {}), ...(h.ac && E?.ev === 'resetar' && E.gratis ? { resetGratis: true } : {}), ...(h.ac && E?.gratis && !fj ? { gratis: true } : {}) }; // resetGratis: a Mestra Iara não cobra (main.gd custo_reset)
  }
  // Só para a conta de teste do André (2026-11-06: "um hackzinho de XP para eu aumentar ou diminuir meu nível para fazer
  // testes"): escolhe o nível na hora. Os pontos de atributo acompanham; se descer abaixo do que já gastou, os atributos
  // voltam para 3 (os pontos voltam todos para distribuir). Ninguém mais consegue usar: o servidor confere a conta.
  // zerar = true: atributos de volta para 3 de graça, sem ir ao Mestre Ivo (André: "tem um resetar os pontos também").
  nivelTeste(id, nv, zerar = false) {
    const j = this.jogadores.get(id); if (!j || !j.testador || !CONTA_TESTE.nivel || !Number.isInteger(nv)) return; // desligado: CONTA_TESTE.nivel
    const p = j.prog; nv = Math.max(1, Math.min(NIVEL_MAX, nv));
    let gastos = Object.values(p.atr).reduce((s, v) => s + v - 3, 0);
    if (zerar || gastos > PONTOS_POR_NIVEL * (nv - 1)) { for (const k of Object.keys(p.atr)) p.atr[k] = 3; gastos = 0; }
    p.nivel = nv; p.xp = 0; p.pontos = PONTOS_POR_NIVEL * (nv - 1) - gastos;
    j.progSujo = true;
    this.aplicarStatus(j, true);
    this.evento({ t: 'nivel', id: j.id, nivel: nv });
    this.evento({ t: 'aviso', para: id, texto: zerar ? `Teste: pontos zerados (nível ${nv})` : `Teste: nível ${nv}` });
    this.avisarProg(j);
  }
  // Só para a conta do André (2026-11-28: "diminuir o nível das minhas skills, pode ser 1 por 1 ou só zerar"): acao 'menos'
  // = cada skill desce 1 nível (mínimo 1) e a barra de usos zera; 'zerar' = todas no Nv 1. Tomos já usados não voltam
  // (sobe de novo usando e com Tomo novo do 6 em diante). Nível, itens, ouro, clã ficam. Desligado: CONTA_TESTE.nivel.
  skillTeste(id, acao) {
    const j = this.jogadores.get(id); if (!j || j.bot || !j.testador || !CONTA_TESTE.nivel || !['menos', 'mais', 'zerar'].includes(acao)) return;
    // 'mais' (André 2026-11-28: "diminuir e aumentar o nível e as skills"): cada skill do herói sobe 1, até o máximo dela, sem Tomo
    if (acao === 'mais') for (const id of Object.keys(HABS)) { if (!HABS[id].tomo && !j.prog.habs[id]) continue; const s = j.prog.habs[id] ||= { nv: 1, uso: 0 }; s.nv = Math.min(HABS[id].max || SKILL_MAX, (s.nv || 1) + 1); s.uso = 0; }
    else for (const s of Object.values(j.prog.habs || {})) { s.nv = acao === 'zerar' ? 1 : Math.max(1, (s.nv || 1) - 1); s.uso = 0; }
    j.progSujo = true;
    this.aplicarStatus(j, true);
    this.evento({ t: 'aviso', para: id, texto: acao === 'zerar' ? 'Teste: skills no Nv 1' : acao === 'mais' ? 'Teste: skills +1 nível' : 'Teste: skills -1 nível' });
    this.avisarProg(j);
  }
  // Só para a conta do André (2026-11-14: "botão pra voltar uma missão ou resetar todas", temporário): acao 'voltar' =
  // a missão de antes fica para aceitar de novo (a da vez some); 'zerar' = a história toda do começo. Nível, itens e
  // terreno ficam. Ninguém mais consegue: o servidor confere a conta (j.testador). Desligar: CONTA_TESTE.missoes = false.
  missaoTeste(id, acao) {
    const j = this.jogadores.get(id); if (!j || j.bot) return;
    // robô de testes (ferramentas/robo, André 2026-11-14): zera a história e pula a missão que ele ainda não sabe fazer
    if (j.robo) return this.missaoRobo(j, acao);
    if (!j.testador || !CONTA_TESTE.missoes) return;
    if (acao !== 'voltar' && acao !== 'zerar') return;
    const p = j.prog, h = p.hist || histNova();
    const alvo = acao === 'zerar' ? 0 : Math.max(0, (h.p || 0) - (h.ac ? 0 : 1));
    p.hist = { ...histNova(), p: alvo, ...(alvo > 0 ? { u: HISTORIA[alvo - 1].id } : {}) };
    j.progSujo = true;
    const M = HISTORIA[alvo];
    this.evento({ t: 'aviso', para: id, texto: acao === 'zerar' ? 'Teste: missões zeradas' : `Teste: voltou para ${M ? M.nome : 'a última missão'}` });
    this.avisarProg(j);
  }
  // Botão "Resetar líderes" (André 2026-11-23: "um botão de reset onde eu e todos os líderes vão pra nível 1"): só a conta
  // do André (j.testador). Ele e os líderes dos clãs bot (LIDERES_CLA: Dario, Gael, Kael) voltam ao nível 1, XP 0 e
  // atributos 3. Itens, ouro, clã, base e recrutas ficam. Líder fora da sala: muda o save (npcSalvos) e ele entra no 1.
  resetLideres(id) {
    const j = this.jogadores.get(id); if (!j || j.bot || !j.testador || !LIDERES_CLA.reset) return false;
    const zerar = (p) => { if (!p) return; p.nivel = 1; p.xp = 0; for (const k of Object.keys(p.atr || {})) p.atr[k] = 3; p.pontos = 0; };
    const nomes = [];
    zerar(j.prog); j.progSujo = true; this.aplicarStatus(j, true); this.evento({ t: 'nivel', id: j.id, nivel: 1 }); this.avisarProg(j);
    for (const lid of LIDERES_CLA.ids()) {
      const ctx = this.amigosIa.find((x) => x.AMIGA.id === lid); if (!ctx) continue;
      nomes.push(ctx.AMIGA.nome);
      const a = ctx.amiga;
      if (a) { zerar(a.prog); a.zerado = 1; a.progSujo = true; this.aplicarStatus(a, true); this.evento({ t: 'nivel', id: a.id, nivel: 1 }); ctx.guardarAmiga?.(); continue; }
      const salvo = this.npcSalvos?.get(lid) || (this.lerNpc ? this.lerNpc(lid) : null);
      // sem save nenhum: guarda um mínimo para ele não entrar no nível inicial da lista (nivelInicial)
      const novo = salvo && typeof salvo === 'object' && salvo.prog ? salvo : { ...(salvo || {}), prog: progressoValido(null) };
      zerar(novo.prog); novo.zerado = 1; novo.t = Date.now(); // zerado: a Geada (rival) não volta ao nivelInicial ao entrar
      (this.npcSalvos ||= new Map()).set(lid, novo); (this.npcsMudados ||= new Set()).add(lid);
    }
    this.evento({ t: 'aviso', para: id, texto: `Reset: você e ${nomes.join(', ')} voltaram ao nível 1` });
    return true;
  }
  // Só a conta do robô de testes (j.robo; ferramentas/robo/robo.mjs): 'zerar' = a história do começo (terminou as 59,
  // joga de novo); 'pular' = a missão da vez fica como feita, sem prêmio (etapa que o robô ainda não sabe fazer: terreno,
  // horta, barco...). Nível, itens e ouro ficam. Nenhuma outra conta consegue.
  missaoRobo(j, acao) {
    if (!j?.robo || (acao !== 'zerar' && acao !== 'pular')) return;
    const p = j.prog, h = p.hist || histNova();
    const alvo = acao === 'zerar' ? 0 : Math.min(HISTORIA.length, (h.p || 0) + 1);
    p.hist = { ...histNova(), p: alvo, ...(alvo > 0 ? { u: HISTORIA[alvo - 1].id } : {}) };
    j.progSujo = true;
    this.avisarProg(j);
  }
  // Ponto livre num atributo (for, des, int, vit)
  distribuirAtributo(id, k) {
    const j = this.jogadores.get(id); if (!j || !Object.hasOwn(ATRIBUTOS, k) || j.prog.pontos <= 0) return;
    j.prog.atr[k]++; j.prog.pontos--;
    this.aplicarStatus(j);
    this.historia(j, 'atributo');
    this.avisarProg(j);
  }
  // Vários pontos de uma vez (o menu junta com + e − e manda só no Confirmar): { for: 2, vit: 1 }.
  // Ou entra tudo ou nada: chave errada, número quebrado/negativo ou mais pontos do que tem = recusa.
  distribuirAtributos(id, mapa) {
    const j = this.jogadores.get(id); if (!j || !mapa || typeof mapa !== 'object' || Array.isArray(mapa)) return;
    const p = j.prog, ks = Object.keys(mapa);
    if (!ks.length || ks.some((k) => !Object.hasOwn(ATRIBUTOS, k) || !Number.isInteger(mapa[k]) || mapa[k] < 0)) return;
    const total = ks.reduce((s, k) => s + mapa[k], 0);
    if (total <= 0 || total > p.pontos) return;
    for (const k of ks) p.atr[k] += mapa[k];
    p.pontos -= total;
    this.aplicarStatus(j);
    this.historia(j, 'atributo');
    this.avisarProg(j);
  }
  // Mestre Ivo (NPC funcao 'resetar', perto de onde o herói nasce): atributos voltam para 3 e os pontos voltam; skills ficam
  // o primeiro reset com a Mestra Iara é de graça, dentro da história (capítulo 10: etapa 'resetar' com gratis)
  custoReset(j) { const E = etapaAtual(j.prog); return E?.ev === 'resetar' && E.gratis ? 0 : Math.max(RESET_BUILD.minimo, RESET_BUILD.porNivel * j.prog.nivel); }
  resetarBuild(id) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.criando) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (!(this.mapa.npcs || []).some((n) => n.funcao === 'resetar' && dist(n, j) < 4.5) && !this.oficioCidadePerto?.(j.x, j.z, 'resetar', 4.5)) return aviso('Fale com o Mestre Ivo, na Clareira, ou com o instrutor da Casa do Comércio de uma cidade');
    const p = j.prog, gastos = Object.values(p.atr).reduce((s, v) => s + v - 3, 0), custo = this.custoReset(j);
    if (gastos <= 0) return aviso('Você ainda não gastou nenhum ponto.');
    if (p.ouro < custo) return aviso(`Falta ouro: custa ${custo}`);
    p.ouro -= custo; this.caixa(j, 'reset', -custo);
    for (const k of Object.keys(p.atr)) p.atr[k] = 3;
    p.pontos += gastos;
    this.aplicarStatus(j);
    this.avisarProg(j);
    aviso(`Build resetada: ${gastos} pontos para distribuir de novo`);
    this.historia(j, 'resetar');
  }
  // Uma das duas barras (espada ou cajado): 6 botões, só skill que serve nela, sem repetir (null = vazio)
  definirBarra(id, m) {
    const j = this.jogadores.get(id); if (!j || !m || !BARRAS.includes(m.barra)) return;
    const b = barraValida(m.lista, m.barra); if (!b) return;
    j.prog.barras[m.barra] = b;
    this.historia(j, 'barra');
    this.avisarProg(j);
  }
  // abriu a aba Habilidades (André 2026-11-14): a etapa "Confira sua barra" conta sem precisar trocar skill
  verBarra(id) {
    const j = this.jogadores.get(id); if (!j) return;
    this.historia(j, 'barra_vista');
  }
  // ---------- skills do Quimera (cada tipo = uma função do Quimera, com os mesmos números) ----------
  // Números da skill no nível dela, já com o dano em pontos (Força para espada, Inteligência para cajado)
  habPronta(j, hid) {
    const base = HABS[hid], h = habNoNivel(hid, j.prog.habs[hid]?.nv || 1);
    const dano = base.arvore === 'cajado' ? j.st.danoMagico : base.arvore === 'espada' ? j.st.danoFisico : Math.max(j.st.danoFisico, j.st.danoMagico);
    h.q = true; h.id = hid; h.chave = hid;
    h.dmg = dano * (h.pct || 0);
    if (!base.basico) h.cd = h.cd * (1 - j.st.recarga);
    if (j.st.areaK && !base.basico) { // conjunto de 6 peças: área das skills maior
      if (h.area) h.area = r2(h.area * (1 + j.st.areaK));
      if (h.proj?.explosao) h.proj = { ...h.proj, explosao: r2(h.proj.explosao * (1 + j.st.areaK)) };
    }
    return h;
  }
  // O alvo que a skill precisa (como no Quimera: sem ninguém no alcance ela nem sai). false = não pode soltar.
  alvoHab(j, h) {
    const t = h.tipo;
    if (t === 'basicoEspada') return this.maisPerto(j, h.alcance + 1.5) || false; // espada igual à magia (André 2026-12-04): sem inimigo (monstro, jogador ou bot em PvP) no alcance, nem sai
    if (t === 'corte' || t === 'esmagar') return this.maisPerto(j, h.lunge.r) || false;
    if (t === 'investida') return this.maisPerto(j, h.alcance + 0.5) || false;
    if (t === 'giro' || t === 'pisao') return this.maisPerto(j, h.area) || false; // giro e pisão também (André 2026-12-04: tinham ficado de fora)
    // magia (André 2026-11-21): só o alvo que ela enxerga; com algo no meio de todos, nem sai (usarHabQ diz "Sem visão do alvo")
    if (t === 'basicoMagia' || t === 'bola' || t === 'cadeia' || t === 'meteoro') return this.maisPertoVisivel(j, h.alcance + 0.5) || false;
    if (t === 'anel' || t === 'gelo' || t === 'puxar') return this.maisPertoVisivel(j, h.area) || false;
    return null;
  }
  // Alvo travado do mago (André 2026-11-03): o celular manda o índice v do monstro que está travado (o 1º ataque
  // pega o mais perto; só troca tocando em outro ou quando ele morre). Vale se está vivo e no alcance; senão null
  // e a skill pega o mais perto como antes (celular antigo não manda v).
  // Botão Trocar alvo (André 2026-11-23): com "b" o celular escolheu o alvo no botão (4 camadas, main.gd trocar_alvo) e
  // ele vale também para a espada (golpe, Corte, Esmagar, Investida); jogador ou bot inimigo vem pelo id em "j", e só
  // vale se ele está mesmo em inimigosDe (duelo, arena, outra raça na guerra). Sem "b", tudo igual a antes.
  alvoTravado(j, h, m) {
    if (!m || typeof m !== 'object') return null;
    const botao = m.b === true, espada = ['basicoEspada', 'corte', 'esmagar', 'investida'].includes(h.tipo);
    if (!['basicoMagia', 'bola', 'cadeia', 'meteoro'].includes(h.tipo) && !(botao && espada)) return null;
    let o = null;
    if (botao && typeof m.j === 'string' && m.j.startsWith('veic:')) o = this.travarVeiculo(j, m.j); // carrinho ou mercante mirado (shared/transporte.js, André 2026-12-07)
    else if (botao && typeof m.j === 'string' && m.j) o = this.inimigosDe(j).find((x) => x.tipo === 'jogador' && x.id === m.j) || null;
    else if (Number.isInteger(m.v) && m.v >= 0) o = this.inimigos.find((e) => e.v === m.v && !e.morto);
    if (!o || o.morto || Math.abs((o.y || 0) - (j.y || 0)) > 3) return null;
    if (espada) return dist(o, j) < (h.tipo === 'basicoEspada' ? h.alcance + 1.5 : h.tipo === 'investida' ? h.alcance + 1.5 : h.lunge.r + 1) ? o : null;
    if (!this.visaoLivre(j, o)) return null; // travado atrás de pedra, muro ou casa: vai no mais perto que ela enxerga
    return dist(o, j) < h.alcance + 1.5 ? o : null; // folga de 1 m pelo atraso da rede
  }
  // Usa uma skill (botão da barra da arma na mão, ou o ataque básico). m: id ou { id, dx, dz } (direção do joystick)
  usarHabQ(id, m) {
    const hid = typeof m === 'string' ? m : m?.id;
    const j = this.jogadores.get(id), base = HABS[hid];
    if (!j || j.morto || j.esc || j.criando || !base) return;
    if (j.coleta) this.pararColeta(j);
    this.cancelarVila(j);
    if (base.libera > j.prog.nivel) return this.evento({ t: 'aviso', para: id, texto: `Libera no nível ${base.libera}` });
    if (!base.basico && !BARRAS.some((b) => j.prog.barras[b].includes(hid))) return;
    const antes = this.ator; this.ator = j;
    try {
      j.montado = null;
      if (j.canal) return; // concentrando outra magia
      if (j.trava > 0) { if (j.trava < 0.5 && j.trava !== Infinity) j.fila = { q: m, ate: this.tempo + 0.5 }; return; }
      if (!j.chao || j.arrancada || (j.cds[hid] || 0) > this.tempo) return;
      const h = this.habPronta(j, hid);
      if (h.mana && j.mana < h.mana) return this.evento({ t: 'aviso', para: id, texto: 'Mana insuficiente' });
      const alvo = this.alvoTravado(j, h, m) || this.alvoHab(j, h);
      if (alvo === false) return this.evento({ t: 'aviso', para: id, texto: this.maisPerto(j, h.area && !h.alcance ? h.area : (h.alcance || 0) + 0.5) ? 'Sem visão do alvo' : this.maisPerto(j, 40) ? 'Longe demais' : 'Nenhum inimigo por perto' });
      if (base.arvore === 'espada') j.modo = 'Espada'; else if (base.arvore === 'cajado') j.modo = 'Magia';
      j.mana -= h.mana || 0;
      if (alvo) this.virarPara(j, alvo);
      if (h.canal) { // magia concentrada: sai no fim; andar, pular ou dar dash cancela (volta 70% da mana)
        const c = j.canal = { hid, h, alvo, x: j.x, z: j.z };
        this.tocarQ(j, h.anim, h.canal / h.at);
        j.trava = h.canal;
        this.evento({ t: 'conjura', id: j.id, hab: hid, dur: r2(h.canal / h.at) });
        this.depois(h.canal, () => {
          if (j.canal !== c) return;
          if (j.morto) { j.canal = null; return; } // caiu concentrando: a magia some (antes ficava presa e travava o próximo golpe)
          // o alvo foi para trás de uma pedra, muro ou casa no meio da concentração e ninguém mais está à vista: não sai
          const fim = alvo && !alvo.morto && (!this.ehMagia(h) || this.visaoLivre(j, alvo)) ? alvo : this.alvoHab(j, h) || null;
          if (!fim && this.ehMagia(h)) { this.cancelarCanal(j, 'Sem visão do alvo'); return; }
          j.canal = null;
          j.cds[hid] = this.tempo + h.cd;
          this.soltarQ(j, h, fim, m);
          this.contarUso(j, hid); // ataque básico também (André 2026-11-07: estava travado no Nv 1)
        });
        return;
      }
      j.cds[hid] = this.tempo + h.cd;
      this.soltarQ(j, h, alvo, m);
      // golpe de espada no ar (sem ninguém no alcance) não conta uso: não dá para subir skill batendo no vento (André 2026-12-04)
      if (alvo || !['basicoEspada', 'corte', 'esmagar', 'giro', 'pisao'].includes(h.tipo)) this.contarUso(j, hid); // ataque básico também (André 2026-11-07: estava travado no Nv 1)
    } finally { this.ator = antes; }
  }
  cancelarCanal(id, motivo = 'Cancelado') {
    const j = typeof id === 'string' ? this.jogadores.get(id) : id; if (!j?.canal) return;
    j.mana = Math.min(j.manaMax, j.mana + (j.canal.h.mana || 0) * 0.7);
    j.canal = null; j.trava = 0; j.acao = null;
    this.evento({ t: 'aviso', para: j.id, texto: motivo });
  }
  // Toca uma animação com a duração em segundos (as skills do Quimera dizem quanto tempo cada uma dura)
  tocarQ(c, nome, dur) {
    c.acao = { nome, ts: (DURACAO[nome] || 1) / dur, segurar: false }; c.acaoSeq++;
    c.trava = dur;
    return dur;
  }
  // golpe do Quimera: dano (com crítico) e o inimigo voa para longe do ponto p
  bater(j, o, n, h, p = j) {
    this.ferir(o, n, j, h);
    if (o.morto || o.veicAlvo || !h.empurra || o.tipo === 'chefe' || TIPOS_INIMIGO[o.tipo]?.chefe || o.bm || o.firmeAte > this.tempo) return;
    const d = Math.hypot(o.x - p.x, o.z - p.z) || 1, t = 0.22;
    o.dash = { vx: (o.x - p.x) / d * h.empurra / t, vz: (o.z - p.z) / d * h.empurra / t, t };
  }
  areaQ(j, p, r, n, h) {
    const magia = this.ehMagia(h); // magia de área não passa por pedra, muro nem casa (André 2026-11-21)
    const alvos = this.inimigosDe(j).filter((o) => dist(o, p) < r + 0.3 && Math.abs((o.y || 0) - (j.y || 0)) < 2.2 && (!magia || this.visaoLivre(p === j ? j : { x: p.x, y: p.y ?? (o.y ?? 0), z: p.z }, o, j)));
    for (const o of alvos) this.bater(j, o, n, h, p);
    return alvos;
  }
  // passo até o inimigo mais perto antes do golpe (lunge do Quimera); o celular faz o mesmo no herói dele
  lunge(j, alvo, para, dur) {
    if (!alvo) return;
    const d = dist(alvo, j) - para;
    if (d > 0.3 && !this.guiado(j)) this.empurrar(j, d, dur);
  }
  soltarQ(j, h, alvo, m) {
    const t = h.tipo, chefe = (o) => o.tipo === 'chefe' || !!TIPOS_INIMIGO[o.tipo]?.chefe || !!o.bm;
    if (t === 'basicoEspada') {
      const cb = j.comboQ || { n: -1, fim: 0 };
      const n = this.tempo - cb.fim > h.comboZera ? 0 : (cb.n + 1) % h.combo.length, g = h.combo[n];
      j.comboQ = { n, fim: this.tempo + g.dur };
      if (g.dur > h.cd) j.cds[h.id] = this.tempo + g.dur; // o 4º golpe é mais longo
      this.tocarQ(j, g.anim, g.dur); j.acao.lamina = true;
      this.depois(g.hit, () => {
        if (j.morto) return;
        let acertou = 0;
        for (const o of this.inimigosDe(j)) {
          if (Math.abs((o.y || 0) - (j.y || 0)) > 1.6 || dist(o, j) > h.alcance) continue;
          if (Math.abs(angDif(Math.atan2(o.x - j.x, o.z - j.z), j.ry)) > h.arco / 2) continue;
          this.bater(j, o, h.dmg, h); acertou++;
        }
        if (!acertou && alvo && !alvo.morto && dist(alvo, j) < 3.6) this.bater(j, alvo, h.dmg, h);
      });
    } else if (t === 'basicoMagia') {
      const mao = j.maoQ = (j.maoQ || 0) ^ 1, g = h.combo[mao];
      this.tocarQ(j, g.anim, g.dur);
      // alvo morreu antes do tiro sair (André 2026-11-04): vai no mais perto do alcance; sem ninguém, não atira no ar
      this.depois(g.hit, () => {
        if (j.morto) return;
        const a = alvo && !alvo.morto && this.visaoLivre(j, alvo) ? alvo : this.maisPertoVisivel(j, h.alcance + 0.5); // atrás de algo: não atira
        if (!a) return;
        if (a !== alvo) this.virarPara(j, a);
        this.lancar(j, h, a);
      });
    } else if (t === 'corte' || t === 'esmagar') {
      this.lunge(j, alvo, h.lunge.para, 0.2);
      this.tocarQ(j, h.anim, h.dur); j.acao.lamina = true;
      this.evento({ t: 'conjura', id: j.id, hab: h.id, dur: h.dur });
      for (const s of h.hits) this.depois(s, () => {
        if (j.morto) return;
        const p = this.aFrente(j, h.ponto);
        const hh = t === 'esmagar' ? { ...h, atordoa: 0 } : h;
        for (const o of this.areaQ(j, p, h.area, h.dmg, hh)) if (t === 'esmagar' && !chefe(o) && !o.morto) { o.parado = Math.max(o.parado || 0, this.tempo + h.atordoa); o.ef = 'atordoado'; o.trava = 0; o.acao = null; }
        this.evento({ t: 'explosao', x: r2(p.x), z: r2(p.z), r: h.area, fx: h.id, ry: r2(j.ry) }); // ry: o app desenha o corte nessa direção
      });
    } else if (t === 'giro' || t === 'pisao') {
      this.tocarQ(j, h.anim, h.dur); j.acao.lamina = true;
      this.evento({ t: 'conjura', id: j.id, hab: h.id, dur: h.dur });
      for (const s of h.hits) this.depois(s, () => {
        if (j.morto) return;
        this.areaQ(j, j, h.area, h.dmg, h);
        this.evento({ t: 'explosao', x: r2(j.x), z: r2(j.z), r: h.area, fx: h.id });
      });
    } else if (t === 'investida') {
      const L = Math.min(h.alcance, dist(alvo, j) + 2.5), x0 = j.x, z0 = j.z, dx = Math.sin(j.ry), dz = Math.cos(j.ry);
      this.tocarQ(j, h.anim, h.dur); j.acao.lamina = true;
      if (!this.guiado(j)) this.empurrar(j, L, h.dashT);
      j.defesa = 1; this.depois(h.dashT, () => { j.defesa = 0; });
      this.evento({ t: 'dash', id: j.id, dur: r2(h.dashT + 0.12), forte: 1 });
      this.depois(h.hits[0], () => {
        if (j.morto) return;
        const linha = this.inimigosDe(j).map((o) => { const a = (o.x - x0) * dx + (o.z - z0) * dz, lado = Math.abs((o.x - x0) * dz - (o.z - z0) * dx); return { o, a, lado }; })
          .filter((q) => q.a > -0.5 && q.a < L + 1 && q.lado < h.largura).sort((a, b) => a.a - b.a).slice(0, Math.round(h.alvos));
        linha.forEach((q, i) => { this.bater(j, q.o, h.dmg * h.cai ** i, h, { x: x0, z: z0 }); this.evento({ t: 'impacto', x: r2(q.o.x), z: r2(q.o.z), ry: r2(j.ry), fx: h.id }); });
      });
    } else if (t === 'bola') {
      this.lancar(j, h, alvo);
    } else if (t === 'anel' || t === 'gelo') {
      this.areaQ(j, j, h.area, h.dmg, h);
      this.evento({ t: 'explosao', x: r2(j.x), z: r2(j.z), r: h.area, fx: h.id });
    } else if (t === 'meteoro') {
      const p = alvo ? { x: alvo.x, z: alvo.z } : this.pontoVisivel(j, this.aFrente(j, 5));
      this.evento({ t: 'meteoro', x: r2(p.x), z: r2(p.z), r: h.area, queda: h.queda });
      this.depois(h.queda, () => this.areaQ(j, p, h.area, h.dmg, h));
    } else if (t === 'cadeia') {
      const feitos = [];
      let de = { x: j.x, y: (j.y || 0) + 1.3, z: j.z }, o = alvo;
      for (let i = 0; o && i < Math.round(h.alvos); i++) {
        feitos.push(o);
        const n = h.dmg * h.cai ** i, alvoI = o, deI = de;
        this.depois(i * 0.08, () => { this.evento({ t: 'cadeia', x0: r2(deI.x), y0: r2(deI.y), z0: r2(deI.z), x: r2(alvoI.x), z: r2(alvoI.z) }); this.bater(j, alvoI, n, h); });
        de = { x: o.x, y: (o.y || 0) + 1, z: o.z };
        let prox = null, md = h.pula;
        for (const q of this.inimigosDe(j)) { const d = dist(q, o); if (!feitos.includes(q) && d < md && this.visaoLivre(o, q, j)) { md = d; prox = q; } } // não pula por trás de pedra
        o = prox;
      }
    } else if (t === 'teleporte') {
      const dx = Number.isFinite(m?.dx) ? m.dx : 0, dz = Number.isFinite(m?.dz) ? m.dz : 0, mm = Math.hypot(dx, dz);
      if (mm > 0.15) j.ry = Math.atan2(dx, dz);
      const fx = Math.sin(j.ry), fz = Math.cos(j.ry), x0 = j.x, z0 = j.z;
      let n = 0; const passos = Math.round(h.distancia / 0.25);
      for (let i = 1; i <= passos; i++) { if (!this.livreParaHeroi(j, x0 + fx * 0.25 * i, z0 + fz * 0.25 * i)) break; n = i; }
      const x1 = x0 + fx * 0.25 * n, z1 = z0 + fz * 0.25 * n;
      j.tele = { m: 0.25 * n + 0.6, ate: this.tempo + 1.5 }; // o celular manda a posição nova: vale o salto
      if (!this.guiado(j)) { j.x = x1; j.z = z1; j.y = this.terreno.altura(x1, z1, j.y); }
      this.evento({ t: 'teleporte', id: j.id, x0: r2(x0), z0: r2(z0), x: r2(x1), z: r2(z1) });
    } else if (t === 'cura') {
      const n = Math.min(Math.round(j.vidaMax * h.curaPct), j.vidaMax - j.vida); j.vida += n;
      this.evento({ t: 'cura', alvo: j.id, n });
      for (const o of this.jogadores.values()) {
        if (o === j || o.morto || o.criando || dist(o, j) > h.grupo) continue;
        const q = Math.min(Math.round(o.vidaMax * h.curaPct * 0.5), o.vidaMax - o.vida); o.vida += q;
        if (q > 0) this.evento({ t: 'cura', alvo: o.id, n: q });
      }
      this.evento({ t: 'anel', x: r2(j.x), z: r2(j.z), r: h.grupo, cor: 0x9be08f, dur: 0.9 });
    } else if (t === 'escudo') {
      this.tocarQ(j, h.anim, h.dur);
      j.escudo = { n: Math.round(h.absorve + j.st.defesa * h.defK), ate: this.tempo + h.duracao };
      this.evento({ t: 'escudo', id: j.id, n: j.escudo.n, dur: h.duracao });
    } else if (t === 'puxar') {
      this.evento({ t: 'vortice', x: r2(j.x), z: r2(j.z), r: h.area });
      for (const o of this.inimigosDe(j)) {
        const d = dist(o, j); if (d > h.area || chefe(o) || !this.visaoLivre(j, o)) continue;
        const fica = 1.6, tt = 0.3, m2 = Math.max(0, d - fica);
        o.dash = { vx: (j.x - o.x) / (d || 1) * m2 / tt, vz: (j.z - o.z) / (d || 1) * m2 / tt, t: tt };
        o.parado = Math.max(o.parado || 0, this.tempo + h.atordoa); o.trava = 0; o.acao = null;
        (o.atacantes ||= new Set()).add(j.id);
      }
    }
  }
  // topo dos obstáculos baixos vira chão (shared/terreno.js porTampos): mesa, bancada, baú, tronco caído, pedra pequena
  refazerTampos() {
    this.terreno.porTampos([...this.obstaculos, ...(this.mapa.cenario?.solidos || [])], SUBIDA.tampoMin, SUBIDA.tampoMax);
  }
  // o herói pode ficar ali? (sem pedra alta, casa, árvore ou poço; dentro do mapa) — o Salto Arcano para antes
  livreParaHeroi(j, x, z) {
    if (!dentroDoMapa(this.mapa, x, z, 2.2)) return false;
    if (j.prog && zonaFechadaEm(j.prog, x, z)) return false; // Salto Arcano não atravessa a névoa
    if (this.terreno.altura(x, z, j.y) > j.y + SUBIDA.degrau) return false;
    for (const k of [...this.obstaculos, ...this.pertoNaMata(x, z)]) {
      if (k.alto != null && (j.y || 0) > k.alto - 0.05) continue; // por cima (em pé no tampo da mesa)
      if (k.veio && this.veioVazio(k.veio, j)) continue; // veio esgotado: a pedra sumiu, dá para passar
      if (Math.hypot(x - k.x, z - k.z) < k.r + 0.35) return false;
    }
    return true;
  }
  // Skill sobe de nível usando até o 5; do 6 ao 10 a barra de usos enche e espera o Tomo daquele nível (como no Quimera)
  contarUso(j, hid) {
    const s = j.prog.habs[hid] ||= { nv: 1, uso: 0 }, max = HABS[hid].max || SKILL_MAX;
    if (s.nv >= max) return;
    const precisa = usosParaSubir(s.nv);
    if (s.uso >= precisa) return; // cheia: esperando o Tomo
    s.uso++;
    if (s.uso >= precisa) {
      if (s.nv < NIVEL_SEM_TOMO) { s.uso = 0; s.nv++; this.evento({ t: 'aviso', para: j.id, texto: `${HABS[hid].nome} subiu para Nv ${s.nv}` }); }
      else this.evento({ t: 'aviso', para: j.id, texto: `${HABS[hid].nome}: barra cheia. Use o ${HABS[hid].tomo} ${ROMANO[s.nv + 1]}` });
    }
    this.avisarProg(j);
  }

  // ---------- mochila, equipamento e loja (dados em shared/dados.js: ITENS, LOJA, DROPS) ----------
  // m = { acao: 'equipar' | 'usar' | 'vender', i } (lugar da mochila) · { acao: 'tirar', lugar } · { acao: 'comprar', i } (item da loja)
  //   · { acao: 'vender_varios', lista: [i, ...] } (vende as pilhas inteiras de uma vez) · { acao: 'apagar', i } (joga fora)
  //   · { acao: 'pagina' } (compra a próxima página da mochila com ouro, em qualquer lugar)
  //   · { acao: 'organizar' } (junta as pilhas e põe a mochila em ordem: tipo, raridade, nome; ORGANIZAR em shared/dados.js)
  //   · { acao: 'cadeado', i } ou { acao: 'cadeado', lugar } (André 2026-11-07: tranca/destranca o item; trancado não vende,
  //     não entra no "Vender vários"/"Selecionar tudo", não vai para o lixo nem para a troca)
  //   · { acao: 'filtro', r: [raridades], k: [recursos] } (André 2026-11-07: filtro de coleta; o desmarcado não entra na mochila)
  // ---------- dungeon: Caverna da Montanha (André 2026-11-06; shared/caverna.js e CAVERNA_DUNGEON em shared/dados.js) ----------
  // (x, y, z) passou do selo da caverna (do selo para dentro, abaixo do teto do túnel)?
  // a dungeon de grade (Dungeons de Aethra, shared/dungeon.js) fica toda depois do selo
  // fase 2 (André 2026-12-03): o selo de cada gruta do mundo também (DUNGEONS: túnel T e o s do selo, porta)
  alemDoSelo(x, z, y) {
    if (dentroDeDungeon(x, z, y + 0.3)) return true;
    for (const G of DUNGEONS) { const c = dentroDaCaverna(G.T, x, z, y + 0.3); if (c && c.s > G.porta) return true; }
    return false;
  }
  // na caverna (camada de baixo: só vê e é visto por quem também está): o túnel da montanha todo, as dungeons de grade e o
  // pedacinho das grutas do mundo depois do selo (o resto da gruta é caminho aberto, como sempre)
  naCaverna(c) {
    const y = (c.y || 0) + 0.3;
    if (dentroDaCaverna(TUNEL, c.x, c.z, y) || pertoDaDungeon(c.x, c.z, y)) return true; // encostado na parede ainda está lá dentro (André 2026-12-08)
    for (let i = 1; i < DUNGEONS.length; i++) { const G = DUNGEONS[i], q = dentroDaCaverna(G.T, c.x, c.z, y); if (q && q.s > G.porta) return true; }
    return false;
  }
  // a dungeon (def de DUNGEONS) em que (x, y, z) está: na grade dela ou no túnel depois do selo
  dungeonEm(x, z, y) {
    const d = dentroDeDungeon(x, z, y + 0.3); if (d) return DUNGEONS.find((G) => G.id === (d.D?.id ?? d.dg)) || null;
    for (const G of DUNGEONS) { const c = dentroDaCaverna(G.T, x, z, y + 0.3); if (c && c.s > G.porta) return G; }
    return null;
  }
  // a dungeon cujo selo está ali na frente de (x, z): do selo até portaPerto antes dele, pelo túnel dela
  dungeonDoSelo(x, z) {
    const perto = this.dungeon?.def?.portaPerto ?? 4;
    for (const G of DUNGEONS) { const c = noTunel(G.T, x, z); if (c && c.s <= G.porta + 0.5 && c.s >= G.porta - perto - 1) return G; }
    return null;
  }
  // Gaspar faz um passe com os materiais (CAVERNA_DUNGEON.passe); na porta, o passe é gasto e o selo deixa passar
  passeCaverna(j, acao, aviso, k = null) {
    if (acao === 'fazer_passe' && k) return this.fazerPasseMesa(j, k, aviso); // os 6 passes na bancada (MESA_PASSES)
    const D = this.dungeon?.def, p = j.prog; if (!D) return false;
    if (acao === 'fazer_passe') {
      const npc = (this.mapa.npcs || []).find((n) => n.id === D.npc);
      if (!npc || dist(npc, j) > D.perto) { aviso('O passe é feito pelo Gaspar, na boca da caverna da montanha'); return false; }
      const falta = Object.entries(D.passe).filter(([k, n]) => contar(p.mochila, k) < n).map(([k, n]) => `${n - contar(p.mochila, k)} ${ITENS[k].nome}`);
      if (falta.length) { aviso('Falta ' + falta.join(', ')); return false; }
      const novo = { k: 'passe_caverna', n: 1 };
      for (const [k, n] of Object.entries(D.passe)) tirar(p.mochila, k, n);
      if (!guardar(p.mochila, novo)) { for (const [k, n] of Object.entries(D.passe)) guardar(p.mochila, { k, n }); aviso('Mochila cheia'); return false; }
      this.evento({ t: 'fala', para: j.id, npc: npc.id, texto: 'Pronto. Mostre isso no selo e ele abre. Uma vez só, hein.' });
      aviso('Recebeu Passe da Caverna');
      this.historia(j, 'passe', { k: 'fazer' });
      return true;
    }
    if (acao === 'usar_passe') {
      if (j.caverna) { aviso('O selo já está aberto para você'); return false; }
      const G = this.dungeonDoSelo(j.x, j.z);
      if (!G) { aviso('Chegue perto do selo da caverna'); return false; }
      if (G === DUNGEON_MONTANHA && !liberado(j.prog, '1e')) { aviso(textoNevoa(j.prog, '1e')); return false; } // progressão (André 2026-11-10)
      // Dungeons de Aethra (André 2026-12-03): só o LÍDER do time paga o passe e abre a corrida do time; quem estava no
      // time quando ele abriu entra (e volta a entrar) de graça enquanto a corrida durar. Time de até CORRIDA.grupoMax.
      const doTime = this.corridaDoTime(j);
      if (!doTime) {
        const mot = this.motivoCorrida(j); if (mot) { aviso(mot); return false; }
        const pk = G.passe.k, daMissao = this.passeMissaoRep?.(j, G); // missão do dia de clã aliado: o líder aliado abre o selo (shared/reputacao.js)
        if (daMissao) aviso('O líder aliado abre o selo para a missão');
        else if (contar(p.mochila, pk) < 1) {
          // só com o passe pronto (André 2026-12-14, remoção aprovada: "tem que craftar na bancada"): o selo não faz mais
          // o passe com o material na porta; o passe sai na bancada de trabalho (fazerPasseMesa) ou com o Gaspar.
          aviso(G.passe.gaspar ? 'Precisa de um Passe da Caverna. Faça numa bancada de trabalho ou com o Gaspar. Só o líder do time paga'
            : `Precisa do ${ITENS[pk].nome}. Faça numa bancada de trabalho. Só o líder do time paga`);
          return false;
        } else tirar(p.mochila, pk, 1);
        const Cr = this.abrirCorrida(j, G);
        if (daMissao && Cr) this.abriuMissaoRep?.(j, Cr);
        if (Cr) this.entrarNaDungeon(Cr, j); // mundo separado: o time inteiro aparece no salão 1 (shared/corrida.js)
      } else { this.levarParaDungeon(doTime, j); this.voltarTimeNaDungeon(doTime, j); } // volta para a corrida do time: na fogueira acesa (o líder traz o time que está lá fora)
      if (!j.caverna) { j.caverna = { desde: this.tempo }; this.evento({ t: 'caverna', id: j.id, aberta: true }); }
      aviso(doTime ? 'O selo reconhece seu time e se abre. Boa sorte lá dentro!' : 'O selo se abre. Boa sorte lá dentro!');
      this.historia(j, 'passe', { k: 'usar' });
      return true;
    }
    return false;
  }
  // Passes na bancada (André 2026-12-14: "colocar a feita na mesa de trabalho... para as pessoas acharem fácil"): os 6
  // passes saem em qualquer bancada de trabalho (a da Rosa na Vila da Clareira, a de um terreno ou a da Forja do Clã),
  // com o mesmo material do selo (G.passe.usa). Mochila + Baú do Clã na mesa, como o resto da bancada. O Gaspar
  // continuam fazendo o passe do jeito de antes (nada some).
  fazerPasseMesa(j, k, aviso) {
    if (!MESA_PASSES.ligada) return false;
    const G = DUNGEONS.find((g) => g.passe?.k === k); if (!G || !ITENS[k]) return false;
    if (!this.estacaoPerto(j, { prof: 'alf', faz: k })) { aviso(MESA_PASSES.longe); return false; }
    const B = this.bauNaMesa(j);
    const falta = Object.entries(G.passe.usa).filter(([m, n]) => this.matContar(j, m, B) < n).map(([m, n]) => `${n - this.matContar(j, m, B)} ${ITENS[m].nome}`);
    if (falta.length) { aviso('Falta ' + falta.join(', ')); return false; }
    const gasto = this.matGastar(j, G.passe.usa, B); if (!gasto) { aviso('Falta material'); return false; }
    if (!guardar(gasto.moch, { k, n: 1 })) { aviso('Mochila cheia'); return false; }
    this.matConfirmar(j, B, gasto);
    aviso(`Recebeu ${ITENS[k].nome}`);
    this.historia(j, 'criar', { k });
    if (k === 'passe_caverna') this.historia(j, 'passe', { k: 'fazer' });
    return true;
  }
  // Uma vez por passo: quem saiu da caverna perde a entrada; as salas nascem quando alguém com passe chega perto e somem
  // quando a caverna fica vazia (os monstros lá de dentro não pesam no servidor enquanto ninguém está lá)
  passoCaverna(dt) {
    const Dg = this.dungeon; if (!Dg) return;
    const dentro = [];
    for (const j of this.jogadores.values()) {
      if (!j.caverna) continue;
      if (j.morto && j.corrida) continue; // caiu na corrida e vai renascer na fogueira (shared/corrida.js)
      // gruta com dungeon (fase 2): na frente do selo dela (o pedaço do túnel antes dele) a entrada ainda vale
      const dentroJ = this.naCaverna(j) || (!j.morto && !!this.dungeonDoSelo(j.x, j.z));
      const c = j.morto ? null : noTunel(TUNEL, j.x, j.z, 1) || (dentroJ ? { s: 1e6 } : null);
      if ((!c || !dentroJ) && j.corrida && !j.morto) { // da corrida: a dungeon é um mundo fechado, volta para dentro (shared/corrida.js)
        const C = this.corridaDe(j);
        if (C && !C.acabou) { this.prenderJogadorNaDungeon(j, C); if (this.naDungeon(j)) continue; }
      }
      if (!c || !dentroJ) { // saiu pela boca (ou por cima): a entrada acabou
        j.corrida = null;
        j.caverna = null;
        this.evento({ t: 'caverna', id: j.id, aberta: false });
        if (!j.morto) this.evento({ t: 'aviso', para: j.id, texto: 'Você saiu da caverna. Para entrar de novo, use outro passe' });
        continue;
      }
      dentro.push({ j, s: c.s });
    }
    if (!dentro.length) {
      Dg.vazia += dt;
      if (Dg.vazia >= Dg.def.esvazia) for (const S of Dg.salas) this.esvaziarSala(S);
      return;
    }
    Dg.vazia = 0;
    for (const S of Dg.salas) {
      const s0 = Math.min(...S.def.pontos.map((p) => p.s)), s1 = Math.max(...S.def.pontos.map((p) => p.s));
      const perto = dentro.some((d) => d.s > s0 - Dg.def.avistar && d.s < s1 + 8);
      if (!S.ativa) { if (perto) this.encherSala(S); continue; }
      const vivos = S.vagas.some((vg) => vg.e);
      if (!vivos) { S.limpa += dt; if (S.limpa >= Dg.def.volta && !dentro.some((d) => d.s > s0 - 10 && d.s < s1 + 10)) this.encherSala(S); }
    }
  }
  encherSala(S) {
    S.ativa = true; S.limpa = 0;
    for (const vg of S.vagas) {
      if (vg.e) continue;
      const { tipo, x, z, y } = vg.pt;
      vg.e = this.criarInimigo({ tipo, x, z, v: vg.v, nivel: S.def.nivel, caverna: S.def.id });
      vg.e.y = y; vg.e.sub = true; vg.e.ry = Math.random() * TAU;
    }
  }
  esvaziarSala(S) {
    for (const vg of S.vagas) if (vg.e) { const i = this.inimigos.indexOf(vg.e); if (i >= 0) this.inimigos.splice(i, 1); vg.e = null; }
    S.ativa = false; S.limpa = 0;
  }
  // monstro da caverna não sai do túnel nem passa do selo; o chão dele é o da caverna
  prenderNaCaverna(c) {
    const lim = noTunel(TUNEL, c.x, c.z, 50);
    if (lim) {
      const A = TUNEL.amostras, k = Math.max(0, Math.min(A.length - 1, Math.round(lim.s / CAVERNA.passo))), a = A[k];
      const sMin = CAVERNA.porta + 3;
      if (lim.s < sMin) { const b = A[Math.round(sMin / CAVERNA.passo)]; c.x = b.x; c.z = b.z; }
      else if (lim.d > lim.l - 0.6) { const k2 = (lim.l - 0.6) / lim.d; c.x = a.x + (c.x - a.x) * k2; c.z = a.z + (c.z - a.z) * k2; }
    }
    const cv = noTunel(TUNEL, c.x, c.z); if (cv) c.y = cv.y;
  }
  // monstro do covil de uma caverna do mundo grande: não sai do túnel (nem pela boca: fica até 4 m dela) e pisa no
  // chão da caverna
  prenderNoTunel(c) {
    const C = TUNEIS.find((t) => t.id === c.sp.tunel); if (!C) return;
    const A = C.amostras, lim = noTunel(C, c.x, c.z, 50);
    if (!lim) { const b = A[Math.min(A.length - 1, 8)]; c.x = b.x; c.z = b.z; }
    else {
      const k = Math.max(0, Math.min(A.length - 1, Math.round(lim.s / C.def.passo))), a = A[k];
      if (lim.s < 4) { const b = A[4]; c.x = b.x; c.z = b.z; }
      else if (lim.d > lim.l - 0.6) { const k2 = (lim.l - 0.6) / lim.d; c.x = a.x + (c.x - a.x) * k2; c.z = a.z + (c.z - a.z) * k2; }
    }
    const cv = noTunel(C, c.x, c.z); if (cv) c.y = cv.y;
  }
  item(id, m) {
    const j = this.jogadores.get(id); if (!j || !m || typeof m !== 'object' || j.criando) return;
    if (m.acao === 'fazer_passe' || m.acao === 'usar_passe') { // Caverna da Montanha (Gaspar e o selo)
      if (j.morto) return;
      if (this.passeCaverna(j, m.acao, (texto) => this.evento({ t: 'aviso', para: id, texto }), typeof m.k === 'string' ? m.k : null)) this.avisarProg(j);
      return;
    }
    const p = j.prog, aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (m.acao === 'sintetizar') { // alquimista
      const lib = motivoLibera(p, 'alquimia'); if (lib) return aviso(`A Mirela só ensina alquimia a partir do nível ${LIBERA_NIVEL.alquimia}`); // progressão (André 2026-11-10)
      if (!j.morto && this.sintetizar(j, m, aviso)) this.avisarProg(j); return;
    }
    const i = Number.isInteger(m.i) ? m.i : -1, it = i >= 0 && i < p.mochila.length ? p.mochila[i] : null; // MOCHILA lugares por página comprada
    // catalisador (André 2026-11-07): { acao: 'destruir', i } (uma peça) ou { acao: 'destruir', raridade } (todas da
    // raridade, sem as com cadeado; uma barrinha por peça, uma depois da outra) · { acao: 'evoluir', i } (sobe a raridade)
    if (m.acao === 'destruir' || m.acao === 'evoluir') return this.comecarCatalisador(j, m, i, it, aviso);
    if (m.acao === 'equipar' && it && ehEquip(it.k)) {
      if (!reforcoOk(it, p.atr)) return aviso(textoReforcoPrecisa(it, p.atr)); // reforço acima do atributo (igual ao Quimera)
      const l = ITENS[it.k].lugar;
      p.mochila[i] = p.equip[l]; p.equip[l] = it;
    } else if (m.acao === 'tirar' && typeof m.lugar === 'string' && LUGARES.includes(m.lugar) && p.equip[m.lugar]) { // só os lugares do corpo (auditoria 2026-11-13: '__proto__' estragava o servidor)
      const v = p.mochila.indexOf(null); if (v < 0) return aviso('Mochila cheia');
      p.mochila[v] = p.equip[m.lugar]; p.equip[m.lugar] = null;
    } else if ((m.acao === 'usar' || m.acao === 'lore_registrar') && it && ITENS[it.k]?.lore) {
      // peça de Lore repetida (comprada, trocada ou que caiu): registra no álbum se ainda não tem (André 2026-12-16)
      if (it.cad) return aviso('Item trancado. Abra o cadeado para registrar');
      if (!this.loreRegistrar(j, it.k.slice(5))) return aviso('Já está no seu álbum de Lore: pode vender ou trocar');
      p.mochila[i] = null;
    } else if (m.acao === 'lore_usar' && typeof m.lugar === 'string' && LORE.lugares.includes(m.lugar)) {
      // escolher no álbum a peça de um lugar (null = nenhuma); só peça desbloqueada, do lugar e do corpo de agora
      p.lore ||= {};
      if (m.id == null) delete p.lore[m.lugar];
      else {
        const id = String(m.id);
        if (!Object.hasOwn(LORE.pecas, id) || LORE.pecas[id][1] !== m.lugar || !p.loreAlbum?.includes(id)) return;
        if (!loreServe(id, j.visual)) return aviso(`Essa peça é de ${corpoLore(j.visual) === 'ruiva' ? 'rapaz' : 'moça'}: só veste com esse corpo`);
        p.lore[m.lugar] = id;
      }
      this.loreAparencia(j);
    } else if (m.acao === 'usar' && it && !ehEquip(it.k)) {
      if (j.morto || ITENS[it.k].mat) return;
      if (ITENS[it.k].usar?.veiculo) return this.veiculo(id, { acao: 'colocar', k: it.k, x: Number(m.x), z: Number(m.z), ry: Number(m.ry) }); // carrinho, barquinho, navio
      if (it.k === 'radar_pesca') { // Radar de pesca (André 2026-11-08): os spots aparecem no mapa por um tempo; não gasta
        const R = PESCA.radar, falta = (j.radarCd || 0) - this.tempo;
        if (falta > 0) return aviso(`Radar de pesca: pronto em ${Math.ceil(falta)} s`);
        j.radarCd = this.tempo + R.recarga; j.radarAte = this.tempo + R.mostra; // a missão de pesca no mar leva ao spot só com o radar ligado
        const n = this.spots.filter((v) => v.ativo).length;
        this.evento({ t: 'radar', para: id, mostra: R.mostra });
        this.avisarProg(j); // a missão de pesca no mar: o Ir passa a levar ao spot
        return aviso(n ? `Radar: ${n} spots de pesca no mapa por ${Math.round(R.mostra / 60)} min` : 'Radar: nenhum spot de pesca agora. Tente daqui a pouco');
      }
      if (ITENS[it.k].usar?.radarGuerra) { // Pó de rastreio (André 2026-11-22): a outra raça no mapa por GUERRA.radar.mostra s
        const R = GUERRA.radar, falta = ((p.rgCd || 0) - Date.now()) / 1000; // recarga em hora de verdade (gravada: sair e voltar não zera)
        if (falta > 0) return aviso(`Pó de rastreio: pronto em ${falta >= 60 ? Math.ceil(falta / 60) + ' min' : Math.ceil(falta) + ' s'}`);
        p.rgCd = Date.now() + R.recarga * 1000; j.radarGuerraAte = this.tempo + R.mostra;
        if (--it.n <= 0) p.mochila[i] = null;
        const n = [...this.jogadores.values()].filter((o) => o !== j && !o.criando && this.outraRaca(o, j)).length;
        aviso(n ? `Rastreio: ${n} da outra raça no mapa por ${Math.round(R.mostra / 60)} min` : `Rastreio: ninguém da outra raça no mundo agora (vale por ${Math.round(R.mostra / 60)} min)`);
        this.avisarProg(j); return;
      }
      // peça de construção, estação ou ferramenta não se "usa" (André 2026-11-07: tocar em Usar na bancada desconectava)
      if (ITENS[it.k].moral) return aviso('Dê a um recruta: menu do Clã, no cartão dele'); // Poção de moral (Loja da Arena, shared/cla.js)
      if (it.k !== 'tomo' && !ITENS[it.k].usar) return aviso(ITENS[it.k].obra ? 'Coloque pelo modo construção (martelo) ou pelo botão Colocar' : 'Este item não se usa assim');
      if (it.k === 'tomo') {
        const s = p.habs[it.h] || { nv: 1, uso: 0 };
        if (s.nv >= it.nv) return aviso(`${HABS[it.h].nome} já está no Nv ${s.nv}`);
        if (s.nv !== it.nv - 1) return aviso(`Este Tomo é para subir do Nv ${it.nv - 1} para o ${it.nv}`);
        if (s.uso < usosParaSubir(s.nv)) return aviso(`Encha a barra de usos de ${HABS[it.h].nome} primeiro`);
        p.habs[it.h] = { nv: it.nv, uso: 0 };
        aviso(`${HABS[it.h].nome} subiu para Nv ${it.nv}!`);
        this.evento({ t: 'tomo', para: j.id, h: it.h, nv: it.nv }); // André 2026-11-07: faixa de "Parabéns!" na janela (menu.gd aprendeu)
      } else {
        const u = ITENS[it.k].usar;
        const rc = ((j.pocaoAte ||= {})[it.k] || 0) - this.tempo; // recarga (POCAO_RECARGA)
        if (rc > 0 && !ITENS[it.k].comida) return aviso(`Espere ${Math.ceil(rc)} s para outra ${ITENS[it.k].nome.toLowerCase()}`);
        if (ITENS[it.k].comida) {
          // prato do fogão (2026-11-07): vale comer se ao menos uma coisa não está cheia (vida, mana ou vigor)
          // André 2026-11-24: prato com buff sempre vale comer (o buff é o motivo)
          const agora = Date.now(), Bf = ITENS[it.k].buff, vale = !!Bf || (u.vida && j.vida < j.vidaMax) || (u.mana && j.mana < j.manaMax) || (u.vigor && vigorAgora(p.vigor, agora) < vigorMax(p));
          if (!vale) return aviso('Você já está satisfeito: vida, mana e vigor cheios');
          if (u.vida && j.vida < j.vidaMax) { const n = Math.min(j.vidaMax - j.vida, Math.round(j.vidaMax * u.vida)); j.vida += n; this.evento({ t: 'cura', alvo: j.id, n }); }
          if (u.mana) j.mana = Math.min(j.manaMax, j.mana + j.manaMax * u.mana);
          if (u.vigor) { const g = ganharVigor(p, u.vigor, agora); if (g > 0) aviso(`+${Math.round(g)} de vigor`); }
          if (Bf) { // um buff por vez: o novo troca o anterior
            const troca = p.buff && p.buff.k !== it.k && p.buff.ate > agora;
            p.buff = { k: it.k, ate: agora + Bf.dur * 1000 }; j.progSujo = true;
            this.aplicarStatus(j); this.avisarProg(j);
            aviso(`${troca ? 'Buff trocado' : 'Buff'}: ${textoBuff(Bf)} por ${Math.round(Bf.dur / 60)} min`);
          }
        } else if (u.xp2) {
          // Poção de XP (Loja da Arena, André 2026-11-30: "pode usar quantas quiser"): cada uma soma u.xp2 s de XP em dobro
          const agora = Date.now(), R = LOJA_PVP_REGRAS, de = Math.max(agora, p.xp2?.ate || 0);
          if (de + u.xp2 * 1000 > agora + R.xp2Max * 1000) return aviso(`A Poção de XP já soma o máximo (${Math.round(R.xp2Max / 3600)} h)`);
          p.xp2 = { ate: de + u.xp2 * 1000 }; j.progSujo = true;
          const min = Math.round((p.xp2.ate - agora) / 60e3);
          aviso(`XP em dobro: ${min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`}`);
        } else if (u.vigorPct) { // Poção de vigor (Loja da Arena): uma fração do vigor máximo
          const agora = Date.now();
          if (vigorAgora(p.vigor, agora) >= vigorMax(p) - 0.5) return aviso('O vigor já está cheio');
          const g = ganharVigor(p, vigorMax(p) * u.vigorPct, agora); aviso(`+${Math.round(g)} de vigor`); j.progSujo = true;
        } else {
        if (u.vida) { if (j.vida >= j.vidaMax) return aviso('A vida já está cheia'); const n = Math.min(j.vidaMax - j.vida, Math.round(j.vidaMax * u.vida)); j.vida += n; this.evento({ t: 'cura', alvo: j.id, n }); }
        if (u.mana) { if (j.mana >= j.manaMax) return aviso('A mana já está cheia'); j.mana = Math.min(j.manaMax, j.mana + j.manaMax * u.mana); }
        }
        if (!ITENS[it.k].comida && !u.xp2 && !u.vigorPct) j.pocaoAte[it.k] = this.tempo + POCAO_RECARGA; // comida sem recarga (André 2026-11-07: "por enquanto, sem limite")
      }
      if (--it.n <= 0) p.mochila[i] = null;
    } else if (m.acao === 'cadeado' && (it || (typeof m.lugar === 'string' && Object.hasOwn(p.equip, m.lugar) && p.equip[m.lugar]))) {
      const o = it || p.equip[m.lugar];
      if (o.cad) delete o.cad; else o.cad = 1;
      aviso(o.cad ? `${nomeItem(o)} trancado: não dá para vender nem jogar fora` : `${nomeItem(o)} destrancado`);
    } else if (m.acao === 'vender' && it) {
      if (it.cad) return aviso('Item trancado. Abra o cadeado para vender');
      if (this.carrinhoFora(j, it)) return aviso(`${it.k === 'navio' ? 'O navio' : 'O carrinho'} está no mundo. Toque nele na mochila pra guardar antes`);
      if (!this.pertoDeQuemCompra(j)) return aviso('Venda com a Rosa, a comerciante, ou com o Tomás, o ferreiro');
      const merc = mercador(p.prof.mer).venda + (bonusTitulo(p).venda || 0); // título de Mercador ou Voz das Estradas
      // André 2026-11-25: m.n = quantos (sem n = 1); maior que a pilha vende também das pilhas iguais
      let quer = it.n && Number.isInteger(m.n) && m.n > 1 ? m.n : 1, preco = 0, n = 0;
      for (const x of pilhasIguais(p.mochila, i)) {
        if (quer <= 0) break;
        const v = p.mochila[x]; if (this.carrinhoFora(j, v)) continue;
        const t = v.n || 1, q = Math.min(quer, t);
        preco += precoVenda(v, merc) * q; n += q; quer -= q;
        if (q >= t) p.mochila[x] = null; else v.n = t - q;
      }
      p.ouro += preco; this.caixa(j, ehEquip(it.k) ? 'vendaEquip' : it.k === 'tomo' ? 'vendaTomo' : 'venda', preco);
      this.pontosMercador(j, preco);
      aviso(n > 1 ? `Vendeu ${n} ${nomeItem(it)} por ${preco} de ouro` : `Vendeu ${nomeItem(it)} por ${preco} de ouro`);
      this.historia(j, 'vender', { k: it.k });
    } else if (m.acao === 'vender_varios' && Array.isArray(m.lista)) {
      // André 2026-11-04: marcar vários itens (ou "Selecionar tudo") e vender de uma vez; cada lugar vende a pilha inteira
      if (!this.pertoDeQuemCompra(j)) return aviso('Venda com a Rosa, a comerciante, ou com o Tomás, o ferreiro');
      // item com cadeado (André 2026-11-07) fica de fora, mesmo que venha na lista
      const lugares = [...new Set(m.lista.filter((x) => Number.isInteger(x) && x >= 0 && x < p.mochila.length && p.mochila[x] && !p.mochila[x].cad && !this.carrinhoFora(j, p.mochila[x])))];
      if (!lugares.length) return aviso('Nada para vender (os itens com cadeado ficam de fora)');
      const merc = mercador(p.prof.mer).venda + (bonusTitulo(p).venda || 0);
      let ouro = 0, n = 0;
      for (const x of lugares) {
        const v = p.mochila[x], q = ehEquip(v.k) ? 1 : Math.max(1, v.n || 1);
        ouro += precoVenda(v, merc) * q; n += q;
        p.mochila[x] = null;
      }
      p.ouro += ouro; this.caixa(j, 'venda', ouro); // vários de uma vez: tudo junto (o "venda" de um só separa peça e Tomo)
      this.pontosMercador(j, ouro);
      aviso(`Vendeu ${n} ${n === 1 ? 'item' : 'itens'} por ${ouro} de ouro`);
      this.historia(j, 'vender', {});
    } else if (m.acao === 'apagar' && it) {
      if (it.cad) return aviso('Item trancado. Abra o cadeado para jogar fora');
      if (this.carrinhoFora(j, it)) return aviso(`${it.k === 'navio' ? 'O navio' : 'O carrinho'} está no mundo. Toque nele na mochila pra guardar antes`);
      // André 2026-11-04: jogar fora um item da mochila (o celular pergunta antes; não dá ouro e não volta)
      p.mochila[i] = null;
      aviso(`Jogou fora ${nomeItem(it)}${!ehEquip(it.k) && it.n > 1 ? ` (${it.n})` : ''}`);
    } else if (m.acao === 'comprar' && LOJA[i]) {
      if (!this.pertoDaLoja(j)) return aviso('Compre com a Rosa, a comerciante');
      // André 2026-11-07: escolhe a quantidade (m.n, sem n = 1) e compra tudo de uma vez; o que não couber
      // no ouro ou na mochila fica de fora. O celular toca o som e mostra o "+n" com o evento 'compra'.
      const o = LOJA[i], preco = this.precoCompra(j, o), equip = ehEquip(o.k);
      const pedido = Math.min(LOJA_MAX, Math.max(1, Math.floor(Number(m.n) || 1)));
      if (p.ouro < preco) return aviso('Ouro insuficiente');
      const pilha = equip ? 1 : ITENS[o.k].pilha || 1;
      let cabe = 0;
      for (const x of p.mochila) {
        if (x === null) cabe += pilha;
        else if (!equip && x.k === o.k && x.h === undefined && x.nv === undefined && !x.cad && x.n < pilha) cabe += pilha - x.n; // pilha com cadeado não junta (guardar)
      }
      if (cabe <= 0) return aviso('Mochila cheia');
      const quer = Math.min(pedido, Math.floor(p.ouro / preco), cabe);
      // cobra só o que entrou de verdade (auditoria 2026-11-13: mochila cheia com poção trancada cobrava e não entregava)
      const antes = equip ? 0 : contar(p.mochila, o.k);
      let n = 0;
      for (let falta = quer; falta > 0;) {
        const lote = Math.min(falta, pilha);
        if (!guardar(p.mochila, equip ? { k: o.k, r: o.r } : { k: o.k, n: lote })) break;
        falta -= lote; n += lote;
      }
      if (!equip) n = contar(p.mochila, o.k) - antes; // guardar pode pôr só parte do lote
      if (n <= 0) return aviso('Mochila cheia');
      const total = preco * n;
      p.ouro -= total; this.caixa(j, o.k === 'pocao' || o.k === 'pocao_mana' ? 'lojaPocao' : equip ? 'lojaEquip' : 'loja', -total);
      this.pontosMercador(j, total);
      const novo = equip ? { k: o.k, r: o.r } : { k: o.k, n };
      const nome = nomeItem(novo);
      aviso(n > 1 ? `Comprou ${n}x ${nome} por ${total} de ouro` : `Comprou ${nome}`);
      if (n < pedido) aviso(n >= cabe ? `Só coube ${n} na mochila` : `O ouro deu para ${n}`);
      this.evento({ t: 'compra', para: j.id, i, k: o.k, r: equip ? o.r : -1, n, ouro: total });
      if (n > 0) this.historia(j, 'comprar', { k: o.k, n });
    } else if (m.acao === 'pagina') {
      const tem = p.paginas || 1;
      if (tem >= MOCHILA_PAGINAS) return aviso('A mochila já tem todas as páginas');
      const preco = PAGINA_PRECO[tem];
      if (p.ouro < preco) return aviso(`Faltam ${preco - p.ouro} de ouro para a página ${tem + 1}`);
      p.ouro -= preco; this.caixa(j, 'pagina', -preco);
      liberarPaginas(p, tem + 1);
      aviso(`Página ${tem + 1} da mochila liberada (+${MOCHILA} lugares)`);
    } else if (m.acao === 'consertar') {
      // Tomás conserta tudo o que desgastou (corpo e mochila) de uma vez, ou só as peças marcadas na tela do equipamento
      // (m.lista = [{ lugar } | { i }]; André 2026-11-18: cada peça inteira ou nada). MORTE em shared/dados.js
      if (!this.pertoDeQuemConserta(j)) return aviso('Conserte com o Tomás, o ferreiro');
      const dc = this.vantagensDe(j).conserto; // vantagem D da Guilda: conserto mais barato
      const r = Array.isArray(m.lista) ? consertarPecas(p, m.lista, dc) : consertarTudo(p, dc);
      if (!r) return aviso('Nada para consertar: está tudo inteiro');
      if (r.falta) return aviso(`O conserto custa ${r.custo} de ouro (faltam ${r.falta})`);
      this.caixa(j, 'conserto', -r.custo); this.aplicarStatus(j);
      aviso(`Tomás consertou ${r.n} ${r.n === 1 ? 'peça' : 'peças'} por ${r.custo} de ouro`);
    } else if (m.acao === 'reforcar') {
      // reforço de equipamento (igual ao Quimera, REFORCO em shared/dados.js): peça da mochila (i) ou do corpo (lugar).
      // Em qualquer lugar; o servidor cobra e sorteia, o celular mostra a janelinha com o resultado (evento 'reforco').
      const alvo = it || (typeof m.lugar === 'string' && LUGARES.includes(m.lugar) ? p.equip[m.lugar] : null);
      if (!alvo || !ehEquip(alvo.k)) return;
      { const lib = motivoLibera(p, 'reforcar'); if (lib) return aviso(`Reforçar: ${lib.toLowerCase()}`); } // progressão (André 2026-11-10)
      const Eh = p.hist?.ac ? etapaAtual(p) : null, gratis = !!(Eh?.ev === 'reforcar' && Eh.gratis); // a etapa que ensina não cobra (shared/kit.js)
      const r = reforcar(p, alvo, Math.random(), gratis, m.protege === true); // protege: Pergaminho de proteção marcado (Loja da Arena)
      if (r.erro) return this.evento({ t: 'reforco', para: id, erro: r.erro }); // a janelinha mostra o aviso
      if (r.custo) this.caixa(j, 'reforco', -r.custo);
      this.evento({ t: 'reforco', para: id, ok: r.ok, de: r.de, e: r.e, custo: r.custo, ...(r.mat ? { mat: r.mat } : {}), ...(r.salvo ? { salvo: 1 } : {}), nome: nomeItem(alvo) });
      if (r.ok) this.historia(j, 'reforcar', { v: r.e });
    } else if (m.acao === 'filtro') {
      // filtro de coleta (André 2026-11-07): { r: [raridades desmarcadas], k: [recursos desmarcados] }; tudo marcado = sem filtro
      const f = filtroValido(m);
      if (f) p.filtro = f; else delete p.filtro;
    } else if (m.acao === 'organizar') {
      // botão Organizar da mochila (André 2026-11-07): junta pilhas e põe em ordem de tipo, raridade e nome
      p.mochila = organizar(p.mochila);
    } else if (m.acao === 'capacete') {
      // mostrar ou esconder o capacete no corpo (fica gravado na conta; o bônus da peça continua).
      // 2026-11-07: o merge do reforço tinha engolido este ramo (o capacete escondido voltava a aparecer)
      p.semCapacete = m.mostrar === false;
    } else if (m.acao === 'lore') {
      // mostrar ou esconder a roupa de Lore (André 2026-12-16, como o capacete): a escolha fica, só some do corpo
      p.semLore = m.mostrar === false;
    } else if (m.acao === 'capa') {
      // mostrar ou esconder a capa (André 2026-12-18, igual ao capacete): a capa aparece com toda roupa de Lore e o
      // dono escolhe aqui; o bônus da peça continua
      p.semCapa = m.mostrar === false;
    } else if (m.acao === 'titulo') {
      // títulos (André 2026-11-12): usar um título ganho (id) ou tirar ('' ou null); o bônus vale só enquanto está em uso
      const id = typeof m.id === 'string' ? m.id : '';
      if (id && !(TITULOS[id] && p.tit.tem.includes(id))) return aviso('Você ainda não ganhou esse título');
      p.tit.uso = id;
      aviso(id ? `Título em uso: ${TITULOS[id].nome} (${TITULOS[id].txt})` : 'Sem título');
    } else return;
    this.aplicarStatus(j);
    this.avisarProg(j);
  }
  // ---------- troca entre jogadores (como no Quimera, André 2026-11-04) ----------
  // Pedir: toca no outro jogador perto; ele aceita e a janela abre para os dois. Cada um põe itens da mochila e ouro.
  // Cadeado: "Trancar oferta" diz "aceito o que está na mesa". Mudar qualquer coisa (de um ou do outro) destranca os dois.
  // Com as duas trancadas, os dois confirmam. Nada muda de mão antes disso, e na hora o servidor confere tudo de novo
  // (o item ainda está no mesmo lugar, o ouro existe, cabe na mochila do outro): sem duplicar nada.
  // m = { acao: 'pedir' | 'aceitar' | 'recusar', com } · { acao: 'por', i, n } (lugar da mochila) · { acao: 'tirar', o }
  //   · { acao: 'ouro', n } · { acao: 'trancar', v } · { acao: 'confirmar' } · { acao: 'cancelar' }
  // ver o equipamento de outro jogador (André 2026-11-10): de perto, como a troca; vale também para a Cecília
  verEquip(id, m) {
    const j = this.jogadores.get(id), o = this.jogadores.get(m?.com);
    if (!j || !o || o === j || o.criando) return;
    if (Math.hypot(o.x - j.x, o.z - j.z) > TROCA.perto + 2) return this.evento({ t: 'aviso', para: id, texto: `Chegue mais perto de ${o.nome}` });
    const equip = {};
    for (const l of LUGARES) { const it = o.prog.equip?.[l]; if (it) equip[l] = { k: it.k, r: it.r | 0, ...(it.e ? { e: it.e | 0 } : {}) }; }
    this.evento({ t: 'equipVer', para: id, de: o.id, nome: o.nome, nivel: o.prog.nivel, equip, ...(o.prog.duelos ? { duelos: o.prog.duelos } : {}), perfil: this.perfilVer(o) }); // duelos: placar (André 2026-11-17)
  }
  // perfil na janela de equipamento (André 2026-11-23: "aparece em algum lugar um perfilzinho... até para os jogadores
  // também"): recruta e bot mostram a ficha (jeito, preferência, coragem, cuidado, gosto, para onde vão os pontos);
  // jogador mostra clã, raça e a preferência que os pontos dele dizem. Todos: os atributos de agora.
  perfilVer(o) {
    const a = o.prog.atr || {}, atr = { for: a.for | 0, int: a.int | 0, vit: a.vit | 0, des: a.des | 0 }, ctx = o.bot ? this.amigoIaDe(o) : null;
    const base = { raca: RACAS[this.racaDe(o)]?.nome || '', atr };
    if (ctx) {
      const A = ctx.AMIGA, J = CEREBRO.jeitos[A.id] || A.luta || CEREBRO.jeitos.padrao, f = A.genero === 'f' ? 'f' : 'm';
      // a moral do dia de qualquer bot, líder também (André 2026-12-02: "quando eu clico lá em Dário... não aparece moral nenhuma")
      const mo = moralDoDiaLigada() ? { moral: Math.round(moralDoDia(o)) } : {};
      return { ...base, ...mo, ...(A.cla ? { cla: A.cla } : {}), ...(A.recruta ? { recruta: 1 } : {}),
        ficha: fichaInfo({ co: J.coragem, cu: J.cuidado, ca: J.cajado }, A.ficha?.jeito, A.ficha?.gosto ?? A.gosto, f) };
    }
    const fi = (a.for | 0) + (a.int | 0), fj = fichaJogadorInfo(o.prog.fic, o.visual !== 'cabelo_m');
    return { ...base, ...(o.prog.cla?.n ? { cla: o.prog.cla.n, lider: 1 } : {}), ...(fi > 12 ? { estilo: estiloDe((a.int | 0) / fi).nome } : {}), ...(fj ? { ficha: fj } : {}) };
  }
  // o jogador preenche a ficha dele (opcional; tudo vazio apaga)
  fichaJogador(id, m) {
    const j = this.jogadores.get(id); if (!j || j.bot || !m || typeof m !== 'object') return;
    const f = fichaJogadorValida(m); if (f) j.prog.fic = f; else delete j.prog.fic;
    this.avisarProg(j);
  }
  troca(id, m) {
    const j = this.jogadores.get(id); if (!j || !m || typeof m !== 'object') return;
    const aviso = (texto, para = id) => this.evento({ t: 'aviso', para, texto });
    const livre = (c) => c && !c.morto && !c.criando;
    if (m.acao === 'pedir' || m.acao === 'aceitar') {
      const o = this.jogadores.get(String(m.com));
      if (o && this.recusaGuerra(j, o)) return; // Chama x Geada: não troca com a outra raça
      const ctx = this.amigoIaDe(o);
      if (o && o.bot && ctx) { // a Cecília ou o Dario (fase 3): decide na hora, sem cartão de pedido
        const r = ctx.abrirTrocaAmiga(j); if (r !== true) ctx.falarAmiga(r);
        return;
      }
      if (!o || o === j || o.bot) return;
      if (!livre(j)) return;
      if (!livre(o)) return aviso(`${o.nome} não pode trocar agora`);
      if (j.troca) return aviso('Termine a troca que está aberta primeiro');
      if (o.troca) return aviso(`${o.nome} já está trocando com outra pessoa`);
      if (dist(j, o) > TROCA.perto) return aviso(`Chegue mais perto de ${o.nome} para trocar`);
      const veio = j.pedidoTroca && j.pedidoTroca.de === o.id && j.pedidoTroca.ate >= this.tempo;
      if (m.acao === 'aceitar' || veio) { // aceitou (ou os dois pediram um ao outro): abre para os dois
        if (!veio) return aviso('O pedido de troca já expirou');
        j.pedidoTroca = null; o.pedidoTroca = null;
        return this.abrirTroca(o, j);
      }
      if ((j.trocaPedidoT || -99) > this.tempo - TROCA.entrePedidos) return aviso('Espere um pouquinho para pedir de novo');
      j.trocaPedidoT = this.tempo;
      o.pedidoTroca = { de: j.id, ate: this.tempo + TROCA.pedido };
      this.evento({ t: 'troca', para: o.id, fase: 'pedido', de: j.id, nome: j.nome, dur: TROCA.pedido });
      return aviso(`Pedido de troca enviado para ${o.nome}`);
    }
    if (m.acao === 'recusar') {
      const p = j.pedidoTroca; if (!p || p.de !== String(m.com)) return;
      j.pedidoTroca = null;
      if (this.jogadores.has(p.de)) aviso(`${j.nome} recusou a troca`, p.de);
      return;
    }
    const T = j.troca; if (!T) return;
    const eu = T.of[id], o = this.jogadores.get(T.a === id ? T.b : T.a);
    if (!o) return this.fecharTroca(T, 'A troca foi desfeita');
    if (m.acao === 'cancelar') return this.fecharTroca(T, `${j.nome} fechou a troca`);
    if (m.acao === 'trancar') {
      if (m.v === true) {
        if (!this.ofertaValida(j, eu)) { this.limparOferta(j, eu); this.mudouTroca(T); return aviso('Um item da sua oferta saiu da mochila: confira de novo'); }
        eu.tranca = true;
      } else {
        if (!eu.tranca) return;
        T.of[T.a].tranca = T.of[T.b].tranca = false; T.of[T.a].ok = T.of[T.b].ok = false;
        aviso(`${j.nome} destrancou a oferta: as confirmações caíram`, o.id);
      }
      return this.enviarTroca(T);
    }
    if (m.acao === 'confirmar') {
      if (!eu.tranca || !T.of[o.id].tranca) return aviso('Os dois precisam trancar a oferta antes de confirmar');
      eu.ok = true;
      if (T.of[o.id].ok) return this.concluirTroca(T);
      aviso(`Confirmado! Esperando ${o.nome} confirmar`);
      return this.enviarTroca(T);
    }
    // daqui em diante muda a oferta: só destrancada (o cadeado protege o que o outro já viu)
    if (eu.tranca) return aviso('Sua oferta está trancada. Destranque para mudar');
    if (m.acao === 'por') {
      // André 2026-11-25: n maior que a pilha puxa das pilhas iguais; lista = várias pilhas inteiras (os botões de tipo)
      const moch = j.prog.mochila, lista = Array.isArray(m.lista);
      const lugares = lista ? [...new Set(m.lista.slice(0, 400))].filter((x) => Number.isInteger(x) && x >= 0 && x < moch.length && moch[x])
        : (Number.isInteger(m.i) && m.i >= 0 && m.i < moch.length && moch[m.i] ? pilhasIguais(moch, m.i) : []);
      if (!lugares.length) return;
      const it0 = itemValido(moch[lugares[0]]);
      if (!lista && it0?.cad) return aviso('Item trancado. Abra o cadeado na mochila para trocar');
      if (!lista && it0 && this.carrinhoFora(j, it0)) return aviso(`${it0.k === 'navio' ? 'O navio' : 'O carrinho'} está no mundo. Guarde ele antes de trocar`);
      let quer = lista ? Infinity : (Number.isInteger(m.n) && m.n > 0 ? m.n : 1), pos = 0, cheio = false;
      for (const i of lugares) {
        if (quer <= 0) break;
        const it = itemValido(moch[i]); if (!it || it.cad || this.carrinhoFora(j, it)) continue;
        const ja = eu.itens.find((e) => e.i === i), tem = it.n || 1, n = Math.min(quer, tem - (ja ? ja.n : 0));
        if (n <= 0) continue;
        if (ja) ja.n += n;
        else {
          if (eu.itens.length >= TROCA.maxItens) { cheio = true; break; }
          eu.itens.push({ i, n, chave: chaveItem(it) });
        }
        quer -= n; pos += n;
      }
      if (cheio) aviso(`No máximo ${TROCA.maxItens} itens por troca`);
      if (!pos) return cheio ? undefined : aviso('Você já pôs tudo desse item');
    } else if (m.acao === 'tirar') {
      const k = Number.isInteger(m.o) ? m.o : -1; if (!eu.itens[k]) return;
      eu.itens.splice(k, 1);
    } else if (m.acao === 'ouro') {
      const n = Number.isInteger(m.n) ? Math.max(0, m.n) : 0;
      if (n > j.prog.ouro) return aviso('Você não tem esse ouro todo');
      if (n === eu.ouro) return;
      eu.ouro = n;
    } else return;
    this.mudouTroca(T);
  }
  abrirTroca(a, b) {
    const oferta = () => ({ itens: [], ouro: 0, tranca: false, ok: false });
    const T = { a: a.id, b: b.id, of: { [a.id]: oferta(), [b.id]: oferta() } };
    a.troca = b.troca = T;
    (this.trocas ||= new Set()).add(T);
    for (const j of [a, b]) if (j.coleta) this.pararColeta(j);
    this.enviarTroca(T);
  }
  // alguém mudou a oferta: os dois cadeados abrem e as confirmações caem
  mudouTroca(T) {
    for (const k of [T.a, T.b]) { T.of[k].tranca = false; T.of[k].ok = false; }
    this.enviarTroca(T);
  }
  // o que cada um vê: a própria oferta (com o lugar da mochila) e a do outro (só os itens)
  enviarTroca(T) {
    for (const [k, outro] of [[T.a, T.b], [T.b, T.a]]) {
      const o = this.jogadores.get(outro); if (!o) continue;
      const ver = (of, meu) => ({ ouro: of.ouro, tranca: of.tranca, ok: of.ok,
        itens: of.itens.map((e) => ({ ...(meu ? { i: e.i } : {}), n: e.n, it: itemDaChave(e.chave, e.n) })) });
      const ctxO = this.amigoIaDe(o), sug = ctxO ? { sugestao: ctxO.sugestaoTrocaAmiga(T) } : {}; // troca com a Cecília ou o Dario: o preço dele(a)
      this.evento({ t: 'troca', para: k, fase: 'estado', com: outro, nome: o.nome, eu: ver(T.of[k], true), ele: ver(T.of[outro], false), ...sug });
    }
    for (const ctx of this.amigosIa) if (ctx.amiga && (T.a === ctx.amiga.id || T.b === ctx.amiga.id)) ctx.mexeuTrocaAmiga(); // ela (ou ele) pensa de novo (shared/amiga.js)
  }
  fecharTroca(T, motivo = '', feita = false) {
    this.trocas?.delete(T);
    for (const k of [T.a, T.b]) {
      const j = this.jogadores.get(k); if (!j || j.troca !== T) continue;
      j.troca = null;
      this.evento({ t: 'troca', para: k, fase: 'fim', feita, motivo });
    }
  }
  // cada item da oferta ainda está no mesmo lugar da mochila, igual e com a quantidade; e o ouro existe
  ofertaValida(j, of) {
    if (of.ouro > j.prog.ouro) return false;
    return of.itens.every((e) => { const it = itemValido(j.prog.mochila[e.i]); return it && chaveItem(it) === e.chave && (it.n || 1) >= e.n; });
  }
  limparOferta(j, of) {
    of.itens = of.itens.filter((e) => { const it = itemValido(j.prog.mochila[e.i]); return it && chaveItem(it) === e.chave && (it.n || 1) >= e.n; });
    of.ouro = Math.min(of.ouro, j.prog.ouro);
  }
  // a cada passo: quem se afastou, morreu ou saiu fecha a troca; item da oferta que sumiu (usou, vendeu, criou) destranca
  passoTrocas() {
    if (!this.trocas?.size) return;
    for (const T of [...this.trocas]) {
      const a = this.jogadores.get(T.a), b = this.jogadores.get(T.b);
      if (!a || !b || a.troca !== T || b.troca !== T) { this.fecharTroca(T, 'A troca foi desfeita'); continue; }
      if (a.morto || b.morto || a.criando || b.criando) { this.fecharTroca(T, 'A troca foi desfeita'); continue; }
      if (dist(a, b) > TROCA.longe) { this.fecharTroca(T, 'Vocês se afastaram: a troca foi desfeita'); continue; }
      for (const j of [a, b]) if (!this.ofertaValida(j, T.of[j.id])) {
        this.limparOferta(j, T.of[j.id]);
        this.evento({ t: 'aviso', para: j.id, texto: 'Um item da sua oferta saiu da mochila: a troca foi destrancada' });
        this.mudouTroca(T);
      }
    }
  }
  // ---------- chat geral e de amigos (André 2026-11-06) ----------
  // chat(): confere quem fala, o canal, o texto (até CHAT.max letras, sem caracteres de controle) e o tempo entre mensagens.
  // Devolve a mensagem pronta; o servidor (server/index.js) entrega em todas as salas com receberChat(). O "silenciar"
  // do geral é escolha do app (cada um decide o que vê); o servidor manda para todos.
  chat(id, m) {
    const j = this.jogadores.get(id); if (!j || !m) return null;
    const aviso = (texto) => { this.evento({ t: 'aviso', para: id, texto }); return null; };
    const canal = String(m.canal || '');
    if (!CHAT.canais.includes(canal)) return null;
    const texto = String(m.texto ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT.max);
    if (!texto) return null;
    if (j.criando) return aviso('Termine de criar o personagem para conversar');
    if (canal === 'amigos' && !j.amigos.size) return aviso('Você ainda não tem amigos. Toque num jogador e escolha "Adicionar amigo"');
    if (canal === 'time' && !j.time) return aviso('Você não está em um time. Chame alguém pelo menu Multijogador');
    // pm: só para quem está na sua lista de amigos (m.para = conta do amigo)
    const para = canal === 'pm' ? String(m.para || '').slice(0, 32) : '';
    const ctxPm = canal === 'pm' ? this.amigosIa.find((x) => x.AMIGA.conta === para) : null; // Cecília ou Dario
    if (canal === 'pm' && ctxPm?.amiga && this.outraRaca(j, ctxPm.amiga)) return aviso(`${ctxPm.AMIGA.nome} é da ${this.nomeRaca(ctxPm.amiga)}: aqui é guerra`); // Chama x Geada
    if (canal === 'pm' && ctxPm && !ctxPm.ehAmigoAmiga(j)) return aviso(`Adicione ${ctxPm.AMIGA.nome} como amigo para mandar mensagem`); // André 2026-11-16: amizade conquistada
    if (canal === 'pm' && !j.amigos.has(para) && !(ctxPm && ctxPm.podeAmiga(id))) return aviso(ctxPm ? `Ative a conversa com IA para falar com ${ctxPm.AMIGA.nome}` : 'Só dá para mandar mensagem privada para amigo'); // a Cecília: quem tem a chave Groq (shared/amiga.js)
    if ((j.chatT ?? -99) > this.tempo - CHAT.entre) return aviso('Calma, espere um pouquinho para mandar outra');
    j.chatT = this.tempo;
    const msg = { canal, c: j.conta, nome: j.nome, texto, hora: Date.now() };
    if (canal === 'pm') { msg.alvo = para; msg.alvoNome = this.porConta(para)?.nome || j.amigos.get(para) || ''; } // alvo: 'para' é de quem recebe o evento
    if (canal === 'time') msg.membros = this.contasDoTime(j.time); // quem estava no time quando ele falou (o histórico usa a mesma lista)
    if (canal === 'local') { msg.id = j.id; msg.ouvem = this.ouvemLocal(j); } // Local (André 2026-11-18): quem está perto agora
    return msg;
  }
  // chat de time (André 2026-11-11: "eu falo com eles todos"): as contas de todos do time, NPCs inclusive
  contasDoTime(T) { return (T?.membros || []).map((k) => this.jogadores.get(k)?.conta).filter(Boolean); }
  // os NPCs (Cecília, Dario, aventureiros) que estão no time de quem falou: cada um ouve a mensagem como ouviria no privado
  amigosIaNoTime(id) {
    const j = this.jogadores.get(id); if (!j?.time) return [];
    return this.amigosIa.filter((x) => x.amiga && x.amiga.time === j.time && x.podeAmiga(id));
  }
  // André 2026-11-13 ("eles respondem coisa sem lógica"): no chat do time, se ele chamou alguém pelo nome ("Dario, bora?"),
  // só esse responde; sem nome, respondem todos (como antes). Os que não foram chamados ouvem igual (dicas valem para todos).
  amigosIaChamados(id, texto) {
    const lista = this.amigosIaNoTime(id), t = ' ' + String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ') + ' ';
    const nome = (x) => ' ' + String(x.AMIGA.nome).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' ';
    // "o que acha do Dario?" só fala dele: nome depois de do/da/de/sobre/com... não conta como chamado
    const chamados = lista.filter((x) => { const n = nome(x); let i = t.indexOf(n); while (i >= 0) { if (!/ (do|da|de|dos|das|o|a|sobre|com|pro|pra|ao|no|na) $/.test(t.slice(0, i + 1))) return true; i = t.indexOf(n, i + 1); } return false; });
    return chamados.length ? chamados : lista;
  }
  // entrega a mensagem a quem deve ver nesta sala (o geral para todos; amigos para quem falou e os amigos dele)
  receberChat(msg) {
    for (const o of this.jogadores.values()) {
      if (msg.canal === 'amigos' && o.conta !== msg.c && !o.amigos?.has(msg.c)) continue;
      if (msg.canal === 'pm' && o.conta !== msg.c && o.conta !== msg.alvo) continue; // pm: só as duas pontas
      if (msg.canal === 'time' && !msg.membros?.includes(o.conta)) continue; // time: só quem está nele
      if (msg.canal === 'local') { // Local (André 2026-11-18): só quem estava perto; o balão aparece em cima de quem falou
        if (!msg.ouvem?.includes(o.conta)) continue;
        const { ouvem, ...m } = msg;
        // a outra raça lê na língua de quem falou, embaralhado (André 2026-11-18, "igual no ArcheAge"); a mesma raça lê normal
        const quem = msg.id ? this.jogadores.get(msg.id) : null;
        if (quem && o.conta !== msg.c && this.outraRaca(o, quem)) { m.lingua = this.racaDe(quem); m.texto = this.linguaDe(msg.texto, m.lingua); }
        this.evento({ t: 'chat', para: o.id, ...m, meu: o.conta === msg.c });
        if (msg.id) this.evento({ t: 'balao', para: o.id, id: msg.id, texto: m.texto, npc: msg.c.startsWith('a:') ? 1 : 0, ...(m.lingua ? { lingua: m.lingua } : {}) });
        continue;
      }
      this.evento({ t: 'chat', para: o.id, ...msg, meu: o.conta === msg.c });
    }
  }
  // quem acabou de entrar vê as últimas mensagens (o geral inteiro; do amigos, só as dele e as dos amigos dele)
  historicoChat(id, geral, amigos, pm, time) {
    const j = this.jogadores.get(id); if (!j) return;
    const ver = (x) => (x.canal === 'pm' ? x.c === j.conta || x.alvo === j.conta : x.canal === 'time' ? !!x.membros?.includes(j.conta) : x.canal === 'geral' || x.c === j.conta || j.amigos.has(x.c));
    const lista = [...(geral || []), ...(amigos || []), ...(pm || []), ...(time || [])].filter(ver).sort((a, b) => a.hora - b.hora).map((x) => ({ ...x, meu: x.c === j.conta }));
    this.evento({ t: 'chatHist', para: id, lista });
  }
  // ---------- amigos (até 20) e time (André 2026-11-05) ----------
  // A lista de amigos fica na conta (server/contas.js, tabela amizades); aqui fica j.amigos (conta -> nome), que o servidor
  // carrega ao entrar (definirAmigos) e grava pelo aoAmizade. O pedido de amizade é feito tocando no outro jogador da sala.
  // Time: só com amigo e na mesma sala, até TIME.max pessoas. Quem está no time vê a vida e a mana dos outros (evento 'time')
  // e ganha XP e drop dos monstros que caem perto dele (morrer).
  porConta(c) { for (const j of this.jogadores.values()) if (j.conta === c) return j; return null; }
  definirAmigos(id, lista, pedidos) {
    const j = this.jogadores.get(id); if (!j) return;
    j.amigos = new Map((Array.isArray(lista) ? lista : []).slice(0, AMIGOS.max).map((a) => [String(a.c), String(a.nome || '')]));
    if (pedidos) { // pedidos a distância guardados na conta (server/contas.js pedidos)
      const mapa = (l) => new Map((Array.isArray(l) ? l : []).filter((a) => !j.amigos.has(String(a.c))).slice(0, 50).map((a) => [String(a.c), String(a.nome || '')]));
      j.pedidosRec = mapa(pedidos.rec); j.pedidosEnv = mapa(pedidos.env);
      if (j.pedidosRec.size) this.evento({ t: 'aviso', para: j.id, texto: `Pedidos de amizade: ${j.pedidosRec.size}` });
    }
    this.enviarAmigos(j);
    for (const o of this.jogadores.values()) if (o !== j && o.amigos?.has(j.conta)) {
      this.evento({ t: 'aviso', para: o.id, texto: `Seu amigo ${j.nome} entrou no jogo` });
      this.enviarAmigos(o);
    }
  }
  // outro servidor (sala) desfez a amizade: tira daqui também
  esquecerAmigo(conta, amigo) {
    const j = this.porConta(conta); if (!j || !j.amigos.delete(amigo)) return;
    this.enviarAmigos(j);
  }
  enviarAmigos(j) {
    const lista = [...j.amigos].map(([c, nome]) => {
      const o = this.porConta(c);
      return { c, nome: o?.nome || nome, id: o ? o.id : null, nivel: o ? o.prog.nivel : null, on: o ? 1 : this.onlineFora?.(c) ? 2 : 0, time: !!(o && j.time && o.time === j.time) };
    }).sort((a, b) => (b.on === 1) - (a.on === 1) || (b.on > 0) - (a.on > 0) || a.nome.localeCompare(b.nome));
    // amigos virtuais (André 2026-11-09, como no Quimera): a Cecília aparece só para o dono, numa parte separada da lista
    // André 2026-11-16: só quem ela aceitou como amigo (pedido tocando nela ou pela busca); o ♥ e o selo de NPC ficam
    const meu = (x) => !!(x.AMIGA.recruta && !x.AMIGA.clanpc && x.AMIGA.lider === j.conta); // os recrutas dele: fora da lista, mas com Msg e Time no painel do clã (recrutas, abaixo)
    const virtuais = this.amigosIa.flatMap((x) => { const a = x.amiga, D = x.AMIGA; if (!this.amigoBotOk(x, j) && !meu(x)) return []; if (a ? !x.ehAmigoAmiga(j) : !this.amigoIaSalvo?.(D, j.conta)) return []; return a ? [{ c: D.conta, nome: D.nome, id: a.id, nivel: a.prog.nivel, on: 1, time: !!(j.time && a.time === j.time), amizade: x.amizadeAmiga(j), ia: !IA_CONVERSA.ligada || x.iaAmiga(j.id), ...(x.semTimeAmiga?.() ? { semTime: 1 } : {}) }] : this.iaPorChave ? [{ c: D.conta, nome: D.nome, id: null, on: 0, amizade: 0, ia: true }] : []; }); // IA desligada: sem o botão de ativar chave (André 2026-11-18) // todos veem; sem chave, o botão de ativar (André 2026-11-10)
    // André 2026-11-23 (#828 tirou o chat e o time dos recrutas da lista): os recrutas dele vão à parte (recrutas), o app usa
    // no painel do clã e no toque no mundo; a lista de amigos mostra só virtuais
    const contasMeus = new Set(this.amigosIa.filter((x) => meu(x) && !this.amigoBotOk(x, j)).map((x) => x.AMIGA.conta));
    const recrutas = virtuais.filter((v) => contasMeus.has(v.c));
    for (let i = virtuais.length - 1; i >= 0; i--) if (contasMeus.has(virtuais[i].c)) virtuais.splice(i, 1);
    const onde = (c) => (this.porConta(c) ? 1 : this.onlineFora?.(c) ? 2 : 0);
    const pedidos = [...(j.pedidosRec || [])].map(([c, nome]) => ({ c, nome: this.porConta(c)?.nome || nome, on: onde(c) })); // pedidos a distância esperando resposta
    this.evento({ t: 'amigos', para: j.id, lista, max: AMIGOS.max, virtuais, recrutas, pedidos });
  }
  // ---------- adicionar amigo a distância, pela busca do nome (André 2026-11-15) ----------
  // Multijogador > Amigos > Adicionar: busca o nome (em todas as contas, online ou não), "Pedir" manda o pedido. Ele fica
  // guardado na conta (aoPedidoAmizade) até a outra pessoa aceitar ou recusar, mesmo que ela esteja offline ou em outra
  // sala. Tocar no jogador no mundo continua valendo (acao 'pedir'). todasSims: as salas abertas (o servidor põe).
  sims() { return this.todasSims?.() || [this]; }
  noJogo(c, f) { for (const s of this.sims()) { const o = s.porConta(c); if (o) f(o, s); } }
  amigoBuscar(j, nome) {
    const aviso = (texto) => this.evento({ t: 'aviso', para: j.id, texto });
    const termo = String(nome || '').trim().slice(0, 20);
    if (termo.length < AMIGOS.buscaMin) return aviso(`Digite ao menos ${AMIGOS.buscaMin} letras`);
    if ((j.buscaT ?? -99) > this.tempo - AMIGOS.entreBuscas) return;
    j.buscaT = this.tempo;
    let achou = this.buscarContas?.(termo, j.conta);
    if (!Array.isArray(achou)) { // sem banco (teste, servidor local): quem está nas salas abertas
      const tira = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
      const k = tira(termo); achou = [];
      for (const s of this.sims()) for (const o of s.jogadores.values()) if (!o.bot && !o.robo && o.conta && o.conta !== j.conta && tira(o.nome).includes(k) && !achou.some((a) => a.c === o.conta)) achou.push({ c: o.conta, nome: o.nome });
    }
    { // os amigos virtuais (Cecília, Dario) aparecem na busca pelo nome, com o selo de NPC (André 2026-11-16)
      const tira = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR'), k = tira(termo);
      for (const x of this.amigosIa) if (x.amiga && !this.outraRaca(j, x.amiga) && this.amigoBotOk(x, j) && tira(x.AMIGA.nome).includes(k) && !achou.some((a) => a.c === x.AMIGA.conta)) achou.unshift({ c: x.AMIGA.conta, nome: x.AMIGA.nome, npc: 1 });
    }
    achou = achou.filter((a) => a.c !== j.conta).slice(0, AMIGOS.buscaMax);
    j.busca = new Map(achou.map((a) => [a.c, a.nome])); // só dá para pedir quem apareceu na busca
    const onde = (c) => (this.porConta(c) ? 1 : this.onlineFora?.(c) ? 2 : 0);
    const npc = (c) => this.amigosIa.find((x) => x.amiga && x.AMIGA.conta === c);
    const lista = achou.map((a) => { const x = npc(a.c); return x ? { c: a.c, nome: a.nome, on: 1, npc: 1, amigo: x.ehAmigoAmiga(j), env: false, rec: false } : { c: a.c, nome: a.nome, on: onde(a.c), amigo: j.amigos.has(a.c), env: j.pedidosEnv.has(a.c), rec: j.pedidosRec.has(a.c) }; });
    this.evento({ t: 'amigoBusca', para: j.id, termo, lista });
  }
  amigoPedirConta(j, c) {
    const aviso = (texto, para = j.id) => this.evento({ t: 'aviso', para, texto });
    const npc = this.amigosIa.find((x) => x.amiga && x.AMIGA.conta === c);
    if (npc && this.recusaGuerra(j, npc.amiga)) return; // Chama x Geada: a outra raça não vira amigo
    if (npc) return j.busca?.has(c) ? npc.pedidoAmizadeAmiga(j.id) : undefined; // Cecília/Dario respondem na hora (André 2026-11-16)
    if (j.pedidosRec.has(c)) return this.amigoAceitarConta(j, c); // a outra pessoa já tinha pedido: viram amigos
    const nome = j.busca?.get(c); if (!nome || c === j.conta) return;
    if (j.amigos.has(c)) return aviso(`${nome} já é seu amigo`);
    if (j.pedidosEnv.has(c)) return aviso(`Pedido já enviado para ${nome}`);
    if (j.amigos.size >= AMIGOS.max) return aviso(`Sua lista já tem ${AMIGOS.max} amigos`);
    let cheia = false; this.noJogo(c, (o) => { if (o.amigos.size >= AMIGOS.max) cheia = true; });
    if ((j.amigoPedidoT ?? -99) > this.tempo - AMIGOS.entrePedidos) return aviso('Espere um pouquinho para pedir de novo');
    const r = cheia ? 'cheia' : this.aoPedidoAmizade ? this.aoPedidoAmizade(j.conta, c, true) : true;
    if (r === 'cheia') return aviso(`A lista de ${nome} já está cheia`);
    if (r !== true) return aviso('Não deu para enviar o pedido agora');
    j.amigoPedidoT = this.tempo;
    j.pedidosEnv.set(c, nome);
    this.noJogo(c, (o, s) => {
      o.pedidosRec.set(j.conta, j.nome);
      s.evento({ t: 'amigo', para: o.id, fase: 'pedidoC', c: j.conta, nome: j.nome, dur: AMIGOS.pedido });
      s.enviarAmigos(o);
    });
    aviso(`Pedido de amizade enviado para ${nome}`);
  }
  amigoAceitarConta(j, c) {
    const aviso = (texto, para = j.id) => this.evento({ t: 'aviso', para, texto });
    if (!j.pedidosRec.has(c)) return;
    const nome = j.pedidosRec.get(c);
    if (j.amigos.size >= AMIGOS.max) return aviso(`Sua lista já tem ${AMIGOS.max} amigos`);
    let cheia = false; this.noJogo(c, (o) => { if (o.amigos.size >= AMIGOS.max) cheia = true; });
    if (cheia) return aviso(`A lista de ${nome} já está cheia`);
    if (this.aoAmizade && !this.aoAmizade(j.conta, c, true)) return aviso('Não deu para salvar a amizade agora');
    this.tirarPedidos(j.conta, c);
    j.amigos.set(c, nome);
    this.noJogo(c, (o, s) => {
      o.amigos.set(j.conta, j.nome);
      s.evento({ t: 'aviso', para: o.id, texto: `${j.nome} agora é seu amigo!` });
      s.enviarAmigos(o);
    });
    aviso(`${this.porConta(c)?.nome || nome} agora é seu amigo!`);
    this.enviarAmigos(j);
  }
  amigoRecusarConta(j, c) {
    if (!j.pedidosRec.has(c)) return;
    this.tirarPedidos(j.conta, c);
    this.noJogo(c, (o, s) => { s.evento({ t: 'aviso', para: o.id, texto: `${j.nome} recusou o pedido de amizade` }); s.enviarAmigos(o); });
    this.enviarAmigos(j);
  }
  // os pedidos entre as duas contas (nos dois sentidos) somem do banco e da memória de quem estiver jogando
  tirarPedidos(a, b) {
    this.aoPedidoAmizade?.(a, b, false); this.aoPedidoAmizade?.(b, a, false);
    const limpa = (x, y) => this.noJogo(x, (o) => { o.pedidosRec?.delete(y); o.pedidosEnv?.delete(y); });
    limpa(a, b); limpa(b, a);
  }
  amigo(id, m) {
    const j = this.jogadores.get(id); if (!j || !m) return;
    const aviso = (texto, para = id) => this.evento({ t: 'aviso', para, texto });
    if (m.acao === 'lista') return this.enviarAmigos(j);
    if (m.acao === 'buscar') return this.amigoBuscar(j, m.nome);
    if (m.acao === 'pedirC') return this.amigoPedirConta(j, String(m.c || ''));
    if (m.acao === 'aceitarC') return this.amigoAceitarConta(j, String(m.c || ''));
    if (m.acao === 'recusarC') return this.amigoRecusarConta(j, String(m.c || ''));
    if (m.acao === 'remover') {
      const c = String(m.c || ''), npc = this.amigosIa.find((x) => x.AMIGA.conta === c);
      if (npc && npc.desfazerAmizadeAmiga(j)) { this.enviarAmigos(j); return aviso(`${npc.AMIGA.nome} saiu da sua lista de amigos`); }
      if (!j.amigos.has(c)) return;
      const nome = j.amigos.get(c);
      j.amigos.delete(c);
      const o = this.porConta(c);
      if (o) { o.amigos.delete(j.conta); this.enviarAmigos(o); }
      this.aoAmizade?.(j.conta, c, false);
      this.enviarAmigos(j);
      return aviso(`${nome} saiu da sua lista de amigos`);
    }
    const o = this.jogadores.get(String(m.com || ''));
    if (o?.bot) { // Cecília/Dario: pedido de amizade tocando neles, e eles decidem (André 2026-11-16)
      const npc = this.amigoIaDe(o); if (npc && m.acao === 'pedir') npc.pedidoAmizadeAmiga(id);
      return;
    }
    if (m.acao === 'recusar') {
      const p = j.pedidoAmigo; if (!p || p.de !== String(m.com)) return;
      j.pedidoAmigo = null;
      if (o) aviso(`${j.nome} recusou o pedido de amizade`, o.id);
      return;
    }
    if (!o || o === j || o.criando || j.criando) return;
    if (j.amigos.has(o.conta)) return aviso(`${o.nome} já é seu amigo`);
    if (j.amigos.size >= AMIGOS.max) return aviso(`Sua lista já tem ${AMIGOS.max} amigos`);
    if (o.amigos.size >= AMIGOS.max) return aviso(`A lista de ${o.nome} já está cheia`);
    const veio = j.pedidoAmigo && j.pedidoAmigo.de === o.id && j.pedidoAmigo.ate >= this.tempo;
    if (m.acao === 'aceitar' || (m.acao === 'pedir' && veio)) {
      if (!veio) return aviso('O pedido de amizade já expirou');
      j.pedidoAmigo = null; o.pedidoAmigo = null;
      if (this.aoAmizade && !this.aoAmizade(j.conta, o.conta, true)) return aviso('Não deu para salvar a amizade agora');
      j.amigos.set(o.conta, o.nome); o.amigos.set(j.conta, j.nome);
      this.tirarPedidos(j.conta, o.conta); // havia pedido a distância entre os dois: some
      aviso(`${o.nome} agora é seu amigo!`); aviso(`${j.nome} agora é seu amigo!`, o.id);
      this.enviarAmigos(j); this.enviarAmigos(o);
      return;
    }
    if (m.acao !== 'pedir') return;
    if ((j.amigoPedidoT || -99) > this.tempo - AMIGOS.entrePedidos) return aviso('Espere um pouquinho para pedir de novo');
    j.amigoPedidoT = this.tempo;
    o.pedidoAmigo = { de: j.id, ate: this.tempo + AMIGOS.pedido };
    this.evento({ t: 'amigo', para: o.id, fase: 'pedido', de: j.id, nome: j.nome, dur: AMIGOS.pedido });
    aviso(`Pedido de amizade enviado para ${o.nome}`);
  }
  // comando rápido do time (André 2026-11-19, COMANDOS_TIME): tocou no nome de alguém do time e num dos 4 botões. O pedido
  // aparece no chat do time como fala de quem mandou; jogador de verdade recebe também o aviso na tela; NPC obedece.
  comandoTime(id, m) {
    const j = this.jogadores.get(id), C = COMANDOS_TIME, c = typeof m?.c === 'string' ? m.c : '';
    if (m?.para === '*' && j && !j.bot && j.time && Object.hasOwn(C.pedido, c)) { // "Time todo" (André 2026-11-23): uma fala só, todos obedecem
      if (this.tempo - (j.comandoT ?? -1e9) < C.entre) return; j.comandoT = this.tempo;
      const texto = C.pedido[c].replace('{nome}', 'Time');
      const msg = { canal: 'time', c: j.conta, nome: j.nome, texto, hora: Date.now(), membros: this.contasDoTime(j.time) };
      if (this.aoChatAmiga) this.aoChatAmiga(msg); else this.receberChat(msg);
      for (const k of j.time.membros) { const o = k !== j.id && this.jogadores.get(k); if (!o) continue;
        const npc = this.amigoIaDe(o); if (npc) { if (!(npc.AMIGA.recruta || npc.AMIGA.clanpc) || this.grupoTime(o) === this.grupoTime(j)) npc.comandoAmiga(id, c); } // bot de outro clã do time obedece só ao líder dele (André 2026-11-27)
        else if (!o.bot) this.evento({ t: 'comando', para: o.id, de: j.id, nome: j.nome, c, texto: (C.lista.find((x) => x.id === c) || {}).t || c }); }
      return;
    }
    const o = typeof m?.para === 'string' ? this.jogadores.get(m.para) : null;
    if (!j || j.bot || !o || o === j || !Object.hasOwn(C.pedido, c) || !j.time || o.time !== j.time) return;
    if (this.tempo - (j.comandoT ?? -1e9) < C.entre) return; j.comandoT = this.tempo;
    const texto = C.pedido[c].replace('{nome}', String(o.nome).split(/[ ,]/)[0]);
    const msg = { canal: 'time', c: j.conta, nome: j.nome, texto, hora: Date.now(), membros: this.contasDoTime(j.time) };
    if (this.aoChatAmiga) this.aoChatAmiga(msg); else this.receberChat(msg);
    const npc = this.amigoIaDe(o);
    if (npc && (npc.AMIGA.recruta || npc.AMIGA.clanpc) && this.grupoTime(o) !== this.grupoTime(j)) return this.evento({ t: 'aviso', para: id, texto: `${String(o.nome).split(/[ ,]/)[0]} obedece só ao líder do clã dele` }); // time de vários clãs (André 2026-11-27)
    if (npc) { npc.ouvirAmiga?.(id, texto); npc.comandoAmiga(id, c); return; }
    if (!o.bot) this.evento({ t: 'comando', para: o.id, de: j.id, nome: j.nome, c, texto: (C.lista.find((x) => x.id === c) || {}).t || c });
  }
  // ordem de pack pela barra do time (André 2026-11-23, PACK_TIME): m = { de, pra, para } (para '*' = Time todo; de
  // 'parar' desfaz). Só os bots do time dele obedecem; cada um anda os trechos (shared/amiga.js passoOrdemPackAmiga).
  ordemPackTime(id, m) {
    const j = this.jogadores.get(id), de = String(m?.de || ''), pra = String(m?.pra || ''), para = String(m?.para || '');
    if (!j || j.bot || !j.time) return;
    const alvos = j.time.membros.filter((k) => k !== j.id && (para === '*' || k === para)).map((k) => this.jogadores.get(k)).filter((o) => { if (!o?.bot) return false; const A = this.amigoIaDe(o)?.AMIGA; return !(A?.recruta || A?.clanpc) || this.grupoTime(o) === this.grupoTime(j); }); // recruta de outro clã não obedece (André 2026-11-27)
    // André 2026-12-07 ("eles travam lá... vou para dentro do mercante, clico de novo, uma hora dá certo"): com o mercante
    // solto (não atracado no cais, ou com o André no leme) os recrutas pegavam o pack no carrinho, não tinham prancha para
    // subir, paravam com o pack nas costas e só subiam junto com o André. Agora a ordem nem começa: avisa para atracar
    const nv = j.prog.navio;
    if ((de === 'mercante' || pra === 'mercante') && nv && !nv.quebrado && !this.atracado?.(nv.chao)) return this.evento({ t: 'aviso', para: id, texto: PACK_TIME.atracar });
    let n = 0;
    for (const o of alvos) { const ctx = this.amigoIaDe(o); if (ctx?.ordemPackAmiga?.(id, de, pra)) n++; }
    if (!n) return this.evento({ t: 'aviso', para: id, texto: 'Ninguém do time pode fazer isso agora' });
    if (de !== 'parar') this.evento({ t: 'aviso', para: id, texto: `Pack: ${n === 1 ? alvos.find((o) => o.ia?.packOrdem)?.nome?.split(/[ ,]/)[0] || '1 bot' : n + ' bots'} indo` });
  }
  time(id, m) {
    const j = this.jogadores.get(id); if (!j || !m) return;
    const aviso = (texto, para = id) => this.evento({ t: 'aviso', para, texto });
    if (m.acao === 'sair') return j.time && this.sairDoTime(j, `${j.nome} saiu do time`);
    if (m.acao === 'sozinho') return this.timeSozinho(j);
    if (m.acao === 'desfazer') { // líder desfaz o time de uma vez (André 2026-12-04): tira todos pelo mesmo caminho do 'expulsar' (humano, bot, recruta)
      const T = j.time; if (!T || T.lider !== j.id) return;
      for (const k of [...T.membros]) { if (k === j.id) continue; if (j.time !== T) break; this.time(id, { acao: 'expulsar', com: k }); }
      return;
    }
    // com: id do jogador na sala ou a conta do amigo (lista de amigos)
    const o = this.jogadores.get(String(m.com || '')) || this.porConta(String(m.com || ''));
    // Cecília e Dario (André 2026-11-13, "como se fosse um jogador real"): o botão só convida ou tira do time, sem fala no chat
    if (o && m.acao === 'convidar' && this.recusaGuerra(j, o)) return; // Chama x Geada: time só com a mesma raça
    const ctxIa = o?.bot ? this.amigoIaDe(o) : null;
    if (ctxIa && m.acao === 'convidar') return ctxIa.conviteTimeAmiga(j.id);
    if (ctxIa && m.acao === 'aceitar') return ctxIa.aceitouConviteAmiga(j.id); // ela mandou o convite (André 2026-11-17)
    if (ctxIa && m.acao === 'recusar') return ctxIa.recusouConviteAmiga(j.id);
    if (ctxIa && m.acao === 'expulsar') return ctxIa.sairTimeAmiga(j.id);
    if (o?.bot) return;
    if (m.acao === 'expulsar') {
      const T = j.time; if (!T || T.lider !== j.id || !o || o.time !== T || o === j) return;
      aviso('Você saiu do time', o.id);
      return this.sairDoTime(o, `${o.nome} saiu do time`);
    }
    if (m.acao === 'recusar') {
      const p = j.conviteTime; if (!p || !o || p.de !== o.id) return;
      j.conviteTime = null;
      return aviso(`${j.nome} recusou o convite para o time`, o.id);
    }
    if (!o || o === j || o.criando || j.criando) return aviso('Seu amigo precisa estar no mesmo mundo para entrar no time');
    if (m.acao === 'aceitar') {
      const p = j.conviteTime; if (!p || p.de !== o.id || p.ate < this.tempo) return aviso('O convite para o time já expirou');
      j.conviteTime = null;
      // André 2026-11-27: líder com o time só do clã dele (ele + recrutas) entra levando todos (um grupo por clã)
      if (j.time && !this.timeSoDoCla(j)) return aviso('Saia do seu time antes de entrar em outro');
      if (j.time && j.time === o.time) return;
      let T = o.time;
      const erro = this.cabeNoTime(T, this.grupoTime(j), j.time ? j.time.membros.length : 1); if (erro) return aviso(erro);
      if (!T) { T = { lider: o.id, membros: [o.id] }; o.time = T; (this.times ||= new Set()).add(T); }
      const levou = j.time ? j.time.membros.length - 1 : 0;
      if (this.levarClaParaTime(j, T)) return;
      if (levou) aviso(`${j.nome} entrou com ${levou} do clã`, o.id);
      for (const k of T.membros) aviso(k === j.id ? `Você entrou no time de ${this.jogadores.get(T.lider)?.nome || o.nome}` : `${j.nome} entrou no time`, k);
      return this.mudouTime(T);
    }
    if (m.acao !== 'convidar') return;
    if (!j.amigos.has(o.conta)) return aviso(`Só dá para chamar amigo para o time. Adicione ${o.nome} como amigo primeiro`);
    if (o.time && o.time === j.time) return aviso(`${o.nome} já está no seu time`);
    if (o.time && !this.timeSoDoCla(o)) return aviso(`${o.nome} já está em outro time`); // com os recrutas dele, entra levando todos (André 2026-11-27)
    { const erro = j.time && this.cabeNoTime(j.time, this.grupoTime(o), o.time ? o.time.membros.length : 1); if (erro) return aviso(erro); }
    if ((j.timeConviteT || -99) > this.tempo - TIME.entreConvites) return aviso('Espere um pouquinho para chamar de novo');
    j.timeConviteT = this.tempo;
    o.conviteTime = { de: j.id, ate: this.tempo + TIME.convite };
    this.evento({ t: 'time', para: o.id, fase: 'convite', de: j.id, nome: j.nome, dur: TIME.convite });
    aviso(`Convite para o time enviado para ${o.nome}`);
  }
  // Etapa "chame alguém para o time" nunca trava (André 2026-11-16: "se não tiver ninguém, ela faz sozinha, só vai sofrer mais"):
  // o app ensina a chamar pela tela de amigos; quem fecha a tela sem time segue a missão sozinho.
  timeSozinho(j) {
    if (!j.prog.hist?.ac || j.time) return;
    const E = etapaAtual(j.prog); if (E?.ev !== 'time') return;
    this.evento({ t: 'aviso', para: j.id, texto: 'Sozinho: vai ser mais difícil!' });
    this.proximaEtapa(j);
  }
  sairDoTime(j, texto) {
    const T = j.time; if (!T) return;
    if (this.sairComOCla(j, texto)) return this.enviarAmigosDe([j]); // time de vários clãs: os recrutas dele saem junto (André 2026-11-27)
    j.time = null;
    T.membros = T.membros.filter((k) => k !== j.id);
    this.evento({ t: 'time', para: j.id, fase: 'fim' });
    if (T.membros.length <= 1) { // sobrou um: o time acaba
      this.times?.delete(T);
      for (const k of T.membros) { const o = this.jogadores.get(k); if (o) { o.time = null; this.evento({ t: 'time', para: k, fase: 'fim' }); this.evento({ t: 'aviso', para: k, texto: texto + ': o time acabou' }); } }
      this.enviarAmigosDe([j, ...T.membros.map((k) => this.jogadores.get(k))]);
      return;
    }
    if (T.lider === j.id) T.lider = T.membros[0];
    for (const k of T.membros) this.evento({ t: 'aviso', para: k, texto });
    this.mudouTime(T);
    this.enviarAmigosDe([j]);
  }
  // ---------- vaga guardada no time (André 2026-11-30, TIME.ausencia) ----------
  // "Toda vez que desconecta ou deslogo o time é desfeito... até 5 minutos de retorno, os bichos estão lá me esperando".
  // Quem sai do jogo (queda, deslogar, reinício) vira 'aus:<conta>' em T.membros: a vaga e a liderança ficam. Só
  // jogador com conta e com mais alguém no time agora. true = guardou (o time não se desfaz)
  vaiEsperarNoTime(j) { return !!(j && !j.bot && j.conta && j.time && j.time.membros.some((k) => k !== j.id && this.jogadores.has(k))); }
  ausentarDoTime(j) {
    const T = j.time; if (!this.vaiEsperarNoTime(j)) return false;
    const aus = 'aus:' + j.conta, ate = Date.now() + TIME.ausencia * 1000;
    T.membros = T.membros.map((k) => (k === j.id ? aus : k));
    if (T.lider === j.id) T.lider = aus;
    (T.aus ||= {})[aus] = { conta: j.conta, nome: j.nome, raca: this.racaDe?.(j), x: Math.round(j.x * 10) / 10, z: Math.round(j.z * 10) / 10, ate };
    j.time = null;
    const min = Math.round(TIME.ausencia / 60);
    for (const k of T.membros) { const o = this.jogadores.get(k); if (o && !o.bot) this.evento({ t: 'aviso', para: k, texto: `${j.nome} saiu do jogo: o time espera ${min} min pela volta` }); }
    this.mudouTime(T);
    return true;
  }
  // entrou de novo: volta para a vaga guardada (no time que ficou no mundo ou, depois de um reinício, no que foi gravado:
  // salvos = [{ lider, membros: [contas], t }], timesParaSalvar). Chamar logo depois de adicionarJogador, antes dos recrutas
  voltarAoTime(j, salvos = null) {
    if (!j || j.bot || !j.conta || j.time) return false;
    const aus = 'aus:' + j.conta, agora = Date.now();
    let T = [...(this.times || [])].find((o) => o.aus?.[aus] && o.aus[aus].ate > agora);
    if (!T && Array.isArray(salvos)) { // o servidor reiniciou: monta o time gravado só com as vagas e entra na dele
      const i = salvos.findIndex((S) => S && Array.isArray(S.membros) && S.membros.includes(j.conta) && agora - S.t < TIME.ausencia * 1000);
      if (i >= 0) {
        const S = salvos.splice(i, 1)[0], ate = S.t + TIME.ausencia * 1000;
        T = { lider: 'aus:' + S.lider, membros: S.membros.map((c) => 'aus:' + c), aus: {} };
        for (const c of S.membros) T.aus['aus:' + c] = { conta: c, nome: S.nomes?.[c] || '', ate };
        if (Array.isArray(S.bots) && S.bots.length) T.botsVoltar = { ids: S.bots.filter((id) => typeof id === 'string').slice(0, 10), ate }; // Dario e cia: passoTimes traz de volta
        (this.times ||= new Set()).add(T);
      }
    }
    if (!T) return false;
    T.membros = T.membros.map((k) => (k === aus ? j.id : k));
    if (T.lider === aus) T.lider = j.id;
    delete T.aus[aus]; if (!Object.keys(T.aus).length) delete T.aus;
    j.time = T;
    // os bots que esperavam por ele (recrutas, Dario, Cecília) voltam a acompanhar o herói novo
    for (const ctx of this.amigosIa || []) {
      const a = ctx.amiga; if (!a || a.time !== T) continue;
      const dele = ctx.AMIGA.recruta && !ctx.AMIGA.clanpc ? ctx.AMIGA.lider === j.conta : a.donoConta === j.conta;
      if (!dele) continue;
      if (a.ia) a.ia.esperaPos = null;
      if (!ctx.AMIGA.recruta) { ctx.amigaDono = j.id; (ctx.amigaFalam ||= new Set()).add(j.id); }
    }
    for (const k of T.membros) { const o = this.jogadores.get(k); if (o && !o.bot && o !== j) this.evento({ t: 'aviso', para: k, texto: `${j.nome} voltou para o time` }); }
    this.evento({ t: 'aviso', para: j.id, texto: 'Você voltou para o seu time' });
    this.mudouTime(T);
    return true;
  }
  // o prazo da vaga acabou: ele sai do time; os recrutas dele voltam para a última ordem (sem ordem: Livre) e os outros
  // bots que esperavam por ele seguem a vida (André 2026-11-30: "a tarefa que foi determinada por último")
  expirarAusente(T, aus) {
    const e = T.aus?.[aus]; if (!e) return;
    delete T.aus[aus]; if (!Object.keys(T.aus).length) delete T.aus;
    T.membros = T.membros.filter((k) => k !== aus);
    if (T.lider === aus) T.lider = T.membros.find((k) => this.jogadores.get(k) && !this.jogadores.get(k).bot) || T.membros.find((k) => this.jogadores.has(k)) || T.membros[0];
    const c = this.clasFora?.get(e.conta);
    const L = c && (this.liderPainel?.(e.conta, c, e.raca) || null);
    for (const ctx of [...(this.amigosIa || [])]) {
      const a = ctx.amiga; if (!a || a.time !== T) continue;
      const recruta = ctx.AMIGA.recruta && !ctx.AMIGA.clanpc;
      if (recruta ? ctx.AMIGA.lider !== e.conta : (a.donoConta !== e.conta || this.jogadores.has(ctx.amigaDono))) continue;
      if (a.ia) a.ia.esperaPos = null;
      if (!recruta) { ctx.amigaSair?.(ctx.amigaDono); continue; } // como se o dono saísse agora (fica no mundo ou sai junto)
      this.sairDoTime(a, `${ctx.AMIGA.nome} saiu do time`);
      ctx.amigaFalam?.clear(); ctx.amigaDono = null;
      const m = c?.m?.find((o) => o.id === ctx.AMIGA.id);
      if (L && m && !a.morto) this.funcaoSemLider?.(ctx, a, m.fn || { k: 'livre' }, L);
    }
    if (!this.times?.has(T)) return; // o último bot saiu e o time acabou
    const vivos = T.membros.filter((k) => this.jogadores.has(k));
    if (vivos.length <= 1) { // sobrou um (ou ninguém): o time acaba
      this.times.delete(T);
      for (const k of vivos) { const o = this.jogadores.get(k); o.time = null; this.evento({ t: 'time', para: k, fase: 'fim' }); if (!o.bot) this.evento({ t: 'aviso', para: k, texto: `${e.nome || 'Quem saiu'} não voltou: o time acabou` }); }
      this.enviarAmigosDe(vivos.map((k) => this.jogadores.get(k)));
      return;
    }
    for (const k of vivos) { const o = this.jogadores.get(k); if (!o.bot) this.evento({ t: 'aviso', para: k, texto: `${e.nome || 'Quem saiu'} não voltou: saiu do time` }); }
    this.mudouTime(T);
  }
  // depois de um reinício: os bots que estavam no time (Dario, Cecília) voltam quando já estão no mundo, com alguém do time
  // aqui para acompanhar (o líder, se estiver). Até o prazo da vaga (TIME.ausencia)
  botsVoltarAoTime(T, agora = Date.now()) {
    const B = T.botsVoltar; if (!B) return;
    if (B.ate <= agora || !B.ids.length) { delete T.botsVoltar; return; }
    const vivo = (k) => { const o = this.jogadores.get(k); return o && !o.bot ? o : null; };
    const dono = vivo(T.lider) || T.membros.map(vivo).find(Boolean); if (!dono) return;
    B.ids = B.ids.filter((id) => {
      const ctx = this.amigosIa?.find((x) => x.AMIGA.id === id), a = ctx?.amiga;
      if (!a) return true; // ainda não entrou no mundo
      if (a.time === T) return false;
      if (a.time || a.morto) return true;
      return !(ctx.trocarDonoAmiga?.(dono.id) && ctx.entrarTimeAmiga(a, dono));
    });
    if (!B.ids.length) delete T.botsVoltar;
  }
  // gravado com o progresso (server/index.js): os times com mais de um jogador de verdade (os recrutas voltam pelo save do
  // clã, m.time), para o reinício do servidor não desmanchar o time. [{ lider, membros: [contas], nomes, t }]
  timesParaSalvar() {
    const r = [], agora = Date.now();
    for (const T of this.times || []) {
      const contas = [], nomes = {}, bots = [];
      for (const k of T.membros) {
        const o = this.jogadores.get(k);
        if (o && !o.bot && o.conta) { contas.push(o.conta); nomes[o.conta] = o.nome; }
        else if (T.aus?.[k]) { contas.push(T.aus[k].conta); nomes[T.aus[k].conta] = T.aus[k].nome; }
        else if (o?.bot) { const A = this.amigoIaDe?.(o)?.AMIGA; if (A && !(A.recruta && !A.clanpc)) bots.push(A.id); } // Dario, Cecília (os recrutas voltam pelo m.time)
      }
      for (const id of T.botsVoltar?.ids || []) if (!bots.includes(id)) bots.push(id);
      if (!contas.length || (contas.length < 2 && !bots.length)) continue;
      const Lo = this.jogadores.get(T.lider), lider = Lo && !Lo.bot ? Lo.conta : T.aus?.[T.lider]?.conta || contas[0];
      r.push({ lider, membros: contas, nomes, ...(bots.length ? { bots } : {}), t: agora });
    }
    return r;
  }
  enviarAmigosDe(js) { for (const j of js) if (j && this.jogadores.has(j.id)) this.enviarAmigos(j); }
  mudouTime(T) {
    this.enviarTime(T);
    this.enviarAmigosDe(T.membros.map((k) => this.jogadores.get(k)));
  }
  // vida, mana e onde está cada um do time (a HUD mostra as barras dos amigos e o minimapa os pontos)
  enviarTime(T) {
    const um = (o, g, esc) => ({
      id: o.id, nome: o.nome, nivel: o.prog.nivel, vida: Math.max(0, Math.round(o.vida)), vidaMax: o.vidaMax, mana: Math.round(o.mana), manaMax: o.manaMax,
      x: r2(o.x), z: r2(o.z), morto: !!o.morto, ...(o.bot ? { bot: 1 } : {}), g, ...(esc ? { esc: 1 } : {}) }); // bot: o app mostra "Time todo" e o Pack (André 2026-11-23)
    // grupos por clã (André 2026-11-27): g = quem lidera o membro; com mais de um grupo vai a lista dos grupos (nome do
    // líder e do clã) e a escolta do líder bot (os recrutas dele que protegem ele, esc)
    const membros = [];
    for (const k of T.membros) { const o = this.jogadores.get(k); if (!o) continue; const g = this.grupoTime(o); membros.push(um(o, g)); if (o.bot && g === 'b:' + this.amigoIaDe?.(o)?.AMIGA.id) for (const a of this.escoltaTime(o)) membros.push(um(a, g, true)); }
    const gs = [...new Set(membros.map((t) => t.g))];
    const grupos = gs.length > 1 ? gs.map((g) => ({ g, ...this.nomeGrupoTime(g, T) })) : undefined;
    for (const k of T.membros) this.evento({ t: 'time', para: k, fase: 'estado', lider: T.lider, membros, ...(grupos ? { grupos } : {}) });
  }
  passoTimes(dt) {
    if (!this.times?.size) return;
    if ((this.ausT = (this.ausT || 0) + dt) >= 1) { // vagas guardadas que venceram (TIME.ausencia)
      this.ausT = 0; const agora = Date.now();
      for (const T of [...this.times]) if (T.aus) for (const [k, e] of Object.entries(T.aus)) if (e.ate <= agora) this.expirarAusente(T, k);
      for (const T of [...this.times]) if (T.botsVoltar) this.botsVoltarAoTime(T, agora);
      if (!this.times.size) return;
    }
    this.timeT = (this.timeT || 0) + dt;
    if (this.timeT < TIME.envio) return;
    this.timeT = 0;
    for (const T of this.times) this.enviarTime(T);
  }

  // os dois confirmaram: confere tudo de novo e troca de uma vez (numa cópia; só grava se tudo cabe)
  concluirTroca(T) {
    const a = this.jogadores.get(T.a), b = this.jogadores.get(T.b);
    if (!a || !b) return this.fecharTroca(T, 'A troca foi desfeita');
    const A = T.of[a.id], B = T.of[b.id];
    if (!this.ofertaValida(a, A) || !this.ofertaValida(b, B)) { this.limparOferta(a, A); this.limparOferta(b, B); return this.mudouTroca(T); }
    const sem = (j, of) => {
      const mo = j.prog.mochila.map((o) => (o ? { ...o } : null));
      for (const e of of.itens) { const o = mo[e.i]; if (o.n && o.n > e.n) o.n -= e.n; else mo[e.i] = null; }
      return mo;
    };
    const ma = sem(a, A), mb = sem(b, B);
    const cabe = (mo, of) => of.itens.every((e) => guardar(mo, itemDaChave(e.chave, e.n)));
    for (const [mo, of, j, o] of [[ma, B, a, b], [mb, A, b, a]]) if (!cabe(mo, of)) {
      this.evento({ t: 'aviso', para: j.id, texto: 'Sua mochila não tem espaço para tudo isso' });
      this.evento({ t: 'aviso', para: o.id, texto: `A mochila de ${j.nome} não tem espaço para tudo isso` });
      return this.mudouTroca(T);
    }
    a.prog.mochila = ma; b.prog.mochila = mb;
    a.prog.ouro += B.ouro - A.ouro; b.prog.ouro += A.ouro - B.ouro;
    for (const [j, o] of [[a, b], [b, a]]) { this.aplicarStatus(j); this.avisarProg(j); this.evento({ t: 'aviso', para: j.id, texto: `Troca com ${o.nome} feita!` }); }
    this.fecharTroca(T, '', true);
    for (const ctx of this.amigosIa) if (ctx.amiga && (a === ctx.amiga || b === ctx.amiga)) ctx.trocaFeitaAmiga(T);
    this.aoTrocar?.(); // o servidor grava as duas contas na hora (nada fica só na memória)
  }
  precoCompra(j, o) { return Math.max(1, Math.round(precoLoja(o, j.prog.nivel) * (1 - mercador(j.prog.prof.mer).compra))); } // poção sobe com o nível (André 2026-11-16)
  pontosMercador(j, ouro) { this.pontosProf(j, 'mer', ouro / MERCADOR.pontoOuro); }
  // Pontos numa profissão (sobe de nível sozinha, como no Quimera)
  pontosProf(j, k, n) {
    if (!PROFISSOES[k] || !(n > 0)) return;
    const antes = profNivel(j.prog.prof[k]);
    j.prog.prof[k] = Math.round(((j.prog.prof[k] || 0) + n) * 1000) / 1000;
    const nv = profNivel(j.prog.prof[k]);
    if (nv > antes) {
      const b = profBonus(j.prog.prof[k]);
      this.evento({ t: 'aviso', para: j.id, texto: `${PROFISSOES[k].nome} subiu para o Nv ${nv}` + (b.menosVigor ? ` (gasta ${Math.round(b.menosVigor * 100)}% menos vigor)` : '') });
      this.evento({ t: 'profNivel', para: j.id, prof: k, nv });
      this.conferirTitulos(j); // título da profissão (Nv 10 e Nv 20)
    }
  }

  // ---------- estamina (Parte 3 do Quimera: shared/dados.js ESTAMINA) ----------
  emCombate(j) { return j.combateAte > this.tempo; }
  // Gasto de uma vez (dash, rolamento, mortal): seguido fica mais caro. App antigo (site) não conhece a estamina: passa.
  gastarEstamina(j, n) {
    if (!j.ciente) return true;
    const E = ESTAMINA, k = this.tempo - j.seguida.t < E.seguidaJanela ? Math.min(E.seguidaMax, j.seguida.k + E.seguidaK) : 1;
    if (j.sta < n * k) { this.evento({ t: 'aviso', para: j.id, texto: 'Sem fôlego!' }); return false; }
    j.seguida = { k, t: this.tempo };
    j.sta -= n * k; j.staT = Math.max(j.staT, E.espera);
    return true;
  }
  correndo(j, dt) {
    const E = ESTAMINA, c = this.emCombate(j);
    j.sta = Math.max(0, j.sta - E.correr * (c ? E.combateK : 1) * dt);
    j.staT = Math.max(j.staT, c ? E.esperaCombate : E.espera);
    if (j.sta <= 0 && !j.semFolego) { j.semFolego = true; this.evento({ t: 'aviso', para: j.id, texto: 'Sem fôlego!' }); }
  }
  // nadando (posicaoCliente): fundo = submerso, gasta mais. Sem fôlego o app nada mais devagar (andar.gd)
  nadando(j, dt, fundo) {
    const E = ESTAMINA;
    j.sta = Math.max(0, j.sta - (fundo ? E.nadoFundo : E.nado) * dt);
    j.staT = Math.max(j.staT, E.espera);
    if (j.sta <= 0 && !j.semFolego) { j.semFolego = true; this.evento({ t: 'aviso', para: j.id, texto: 'Sem fôlego!' }); }
  }
  passoEstamina(j, dt) {
    const E = ESTAMINA;
    if (j.staT > 0) { j.staT -= dt; return; }
    if (j.sta < j.staMax) j.sta = Math.min(j.staMax, j.sta + j.staMax * E.volta * (this.emCombate(j) ? E.voltaCombate : 1) * (j.naAgua ? E.voltaAgua : 1) * dt); // na água funda volta devagar (André 2026-11-18)
    if (j.semFolego && j.sta >= j.staMax * E.folego) j.semFolego = false;
  }

  // ---------- coleta: Minerador e Lenhador (shared/dados.js COLETA e VEIOS) ----------
  // m = { no: 'v3' | 'a12' } (veio ou árvore) ou { parar: true }. Bate sozinho até acabar a carga do veio, o vigor ou o jogador sair.
  coletar(id, m) {
    const j = this.jogadores.get(id); if (!j || j.criando || j.morto || !m || typeof m.no !== 'string') return;
    if (m.parar || j.coleta) return this.pararColeta(j, null); // o jogador parou (ou tocou de novo)
    this.cancelarVila(j);
    const no = this.coletaveis.get(m.no), aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (!no) return;
    if (j.esc || !j.chao || j.trava > 0 || j.arrancada) return;
    if (j.montado) j.montado = null; // montado: desce do lobo sozinho e coleta (André 2026-11-13)
    if (dist(no, j) - no.r > COLETA_DISTANCIA || (no.y != null && Math.abs((j.y || 0) - no.y) > 2.5)) return aviso('Chegue mais perto'); // veio de caverna: lá dentro
    const C = COLETA[no.tipo];
    if (C.mao) return this.pegarSolto(j, no, C);
    if (no.plantada) { const r = this.motivoCortarPlantada(j, no); if (r) return aviso(r); } // muda e jovem ninguém corta (shared/plantio.js)
    // picareta para minerar e machado para cortar (André 2026-11-07), como a enxada para arar
    if (C.ferramenta && contar(j.prog.mochila, C.ferramenta) < 1) return aviso(`Precisa de ${ITENS[C.ferramenta].nome.toLowerCase()} (crie na mochila: Criar > Ferramentas, sem bancada)`);
    if (profNivel(j.prog.prof[C.prof]) < (C.nivel || 1) && !Object.keys(C.da || {}).some((k) => this.livreHistoria(j, k))) return aviso(`${C.nome}: precisa de ${PROFISSOES[C.prof].nome} Nv ${C.nivel}`); // a missão que pede o minério libera o veio
    if (this.cargas(j, no) <= 0) return aviso(`${C.nome}: ${C.esgotado || 'esgotado'}, volta em ${quantoFalta((this.comum(no) ? this.veiosComuns.get(no.id) : j.coletas[no.id]).volta - this.tempo)}`);
    if (vigorAgora(j.prog.vigor) < this.custoVigor(j, C)) return aviso('Sem vigor: ele volta sozinho com o tempo (cheio a cada 6 h)');
    if (!this.cabeColeta(j.prog, C)) return aviso('Mochila cheia: venda ou guarde algo no baú para coletar');
    this.virarPara(j, no);
    this.proximaBatida(j, no);
  }
  // pedra ou galho solto (André 2026-11-07): pega na hora, sem ferramenta nem vigor; volta em C.volta s só para quem pegou
  pegarSolto(j, no, C) {
    if (this.cargas(j, no) <= 0) return this.evento({ t: 'aviso', para: j.id, texto: `${C.nome}: já pegou, volta em ${Math.ceil(j.coletas[no.id].volta - this.tempo)} s` });
    const ganhou = [];
    for (const [k, n] of Object.entries(C.da)) {
      if (!guardar(j.prog.mochila, { k, n })) return this.evento({ t: 'aviso', para: j.id, texto: 'Mochila cheia' });
      ganhou.push({ k, nome: ITENS[k].nome, n });
    }
    j.coletas[no.id] = { n: 0, volta: this.tempo + C.volta };
    this.evento({ t: 'coletou', para: j.id, no: no.id, itens: ganhou, cargas: 0, volta: C.volta });
    for (const g of ganhou) this.historia(j, 'item', { k: g.k, n: g.n, de: 'solto' });
    this.avisarProg(j);
  }
  custoVigor(j, C) { return C.vigor * (1 - profBonus(j.prog.prof[C.prof]).menosVigor); }
  // é de todos? Os veios das zonas de mineração e, desde 2026-11-04 (pedido do André), as árvores: a árvore cortada
  // cai, some para todo mundo (fica o toco) e volta depois de COLETA.arvore.volta s
  comum(no) { return !!no.mina || no.tipo === 'arvore'; }
  // Árvores cortadas e veios batidos sobrevivem ao reinício do servidor (André 2026-11-16: a árvore nativa vai voltar só
  // em 24 h e o servidor reinicia a cada 5 h). No banco vai a hora de voltar em hora de verdade (ms); o que já voltou não entra.
  carregarVeios(est) {
    if (!est || typeof est !== 'object') return;
    const agora = this.agoraMs();
    for (const [id, v] of Object.entries(est)) {
      const no = this.coletaveis.get(id);
      if (!no || !this.comum(no) || !Array.isArray(v) || !(v[1] > agora)) continue;
      this.veiosComuns.set(id, { n: Math.max(0, Number(v[0]) || 0), volta: this.tempo + (v[1] - agora) / 1000 });
    }
  }
  // o que gravar (null: nada mudou desde a última vez)
  veiosParaSalvar() {
    const agora = this.agoraMs(), o = {}, ids = [];
    for (const [id, v] of this.veiosComuns) if (v.volta > this.tempo + 1) { o[id] = [v.n, Math.round(agora + (v.volta - this.tempo) * 1000)]; ids.push(id + ':' + v.n + ':' + Math.round(v.volta)); }
    const chave = ids.sort().join();
    if (chave === this.veiosSalvos) return null;
    this.veiosSalvos = chave;
    return o;
  }
  // veio esgotado (André 2026-11-06: "continuam sendo barreiras invisíveis"): a pedra sumiu, então não bloqueia mais
  // ninguém até voltar. Veio comum: para todos; veio de cada um: só para quem esgotou (c.coletas)
  veioVazio(id, c) {
    const no = this.coletaveis.get(id); if (!no) return false;
    const s = this.comum(no) ? this.veiosComuns.get(id) : c?.coletas?.[id];
    return !!s && s.n <= 0 && s.volta > this.tempo;
  }
  // batidas que ainda restam neste veio (veio comum ou árvore: de todos; outro veio: cada jogador tem o seu)
  cargas(j, no) {
    // árvore plantada que ainda não dá para cortar (muda, jovem ou do terreno de outro) conta como sem carga: recruta e bot
    // não ficam parados num bosque só de mudas, procuram outra árvore (André 2026-12-01)
    if (no.plantada && this.motivoCortarPlantada?.(j, no)) return 0;
    if (this.comum(no)) { // zona de mineração ou árvore: é de todos
      const s = this.veiosComuns.get(no.id);
      return !s || s.volta <= this.tempo ? COLETA[no.tipo].cargas : s.n;
    }
    const s = j.coletas[no.id];
    if (!s || s.volta <= this.tempo) return COLETA[no.tipo].cargas;
    return s.n;
  }
  proximaBatida(j, no) {
    const C = COLETA[no.tipo], dur = C.tempo / profBonus(j.prog.prof[C.prof]).rapidez; // o rende do recruta (moral x mesa) mexe na quantidade, não na velocidade (batidaColeta)
    j.coleta = { no: no.id, x: j.x, z: j.z, fim: this.tempo + dur };
    this.evento({ t: 'coleta', id: j.id, no: no.id, dur: r2(dur), prof: C.prof });
  }
  batidaColeta(j) {
    const no = this.coletaveis.get(j.coleta.no), C = no && COLETA[no.tipo], p = j.prog;
    if (!C) return this.pararColeta(j, 'Acabou'); // a árvore plantada caiu ou foi tirada no meio da batida (base.js, plantio.js): antes derrubava o passo do servidor
    if (C.ferramenta && contar(p.mochila, C.ferramenta) < 1) return this.pararColeta(j, `Precisa de ${ITENS[C.ferramenta].nome.toLowerCase()}`); // vendeu ou guardou no meio
    if (this.cargas(j, no) <= 0) return this.pararColeta(j, `${C.nome} ${C.esgotado || 'esgotado'}`); // outro jogador esgotou antes
    if (!this.cabeColeta(p, C)) return this.pararColeta(j, 'Mochila cheia: venda ou guarde algo no baú para coletar'); // não gasta vigor à toa
    const custo = this.custoVigor(j, C);
    if (!gastarVigor(p, custo)) return this.pararColeta(j, 'Sem vigor: ele volta sozinho com o tempo (cheio a cada 6 h)');
    const b = profBonus(p.prof[C.prof]), ganhou = [];
    const por = (k, n) => { const q = guardarQueCabe(p.mochila, { k, n }); if (q) { const g = ganhou.find((x) => x.k === k); if (g) g.n += q; else ganhou.push({ k, nome: ITENS[k].nome, n: q }); } if (q < n) this.evento({ t: 'aviso', para: j.id, texto: 'Mochila cheia' }); }; // o que couber entra (o bônus +1 sem lugar não leva a coleta junto)
    const extra = b.extra + bonusTituloProf(p, C.prof, 'extra'); // título da profissão em uso
    // j.rende (recruta: moral x mesa, MORAL): a QUANTIDADE da batida, com o mesmo vigor (André 2026-11-26: "deveria ser drop
    // e não velocidade... se no final vai dar no mesmo, pra que eu vou me matar?"). 120% = 20% a mais; 75% = 25% a menos (a
    // fração vira chance). Igual à conta do tempo fora (trabalhoFora, rM)
    const rende = (n) => { if (!j.rende || j.rende === 1) return n; const q = n * j.rende; return Math.floor(q) + (Math.random() < q - Math.floor(q) ? 1 : 0); };
    let rendeuZero = false;
    for (const [k, n0] of Object.entries(C.da)) { const n = rende(n0 + (Math.random() < extra ? 1 : 0)); if (n > 0) por(k, n); else rendeuZero = true; }
    // cristal e ferro só na zona PvP (André 2026-12-03, dados.js MINAS_PVP): o bônus de cristal do cobre não sai na área inicial
    const soPvp = MINAS_PVP.raroSoPvp.length && naZonaInicial(no.x, no.z);
    for (const [k, ch] of Object.entries(C.raro || {})) if (!(soPvp && MINAS_PVP.raroSoPvp.includes(k)) && Math.random() < ch && !filtrado(p, { k })) por(k, 1); // bônus desmarcado no filtro fica no chão
    const volta = no.mina ? this.minas.get(no.mina)?.volta ?? C.volta : C.volta;
    const s = { n: this.cargas(j, no) - 1, volta: this.tempo + volta };
    if (this.comum(no)) { // todo mundo vê a pedra sumir e a árvore cair (dir: para onde ela tomba, para longe de quem cortou)
      this.veiosComuns.set(no.id, s);
      this.evento({ t: 'veio', no: no.id, cargas: s.n, volta, ...(no.tipo === 'arvore' && s.n <= 0 ? { dir: r2(Math.atan2(no.x - j.x, no.z - j.z)) } : {}) });
    }
    else j.coletas[no.id] = s;
    if (no.plantada && s.n <= 0) this.cortouPlantada(j, no, por); // árvore plantada: o resto do que ela dá, e ela some
    this.pontosProf(j, C.prof, C.vigor);
    if (p.nivel < NIVEL_MAX) this.ganharXP(j, Math.max(1, Math.round(C.vigor))); else this.avisarProg(j); // um pouco de XP pelo trabalho (Quimera: mgVgXp)
    this.evento({ t: 'coletou', para: j.id, no: no.id, itens: ganhou, cargas: s.n, volta });
    for (const g of ganhou) this.historia(j, 'item', { k: g.k, n: g.n, de: 'coleta' });
    if (ganhou.length) { this.contarDiaria(j, 'coleta', { tipo: no.tipo }); this.contarGuilda(j, 'coleta', { tipo: no.tipo }); } // diária "Corte ou minere" e contrato da Guilda: uma por batida
    if (!ganhou.length && !rendeuZero) return this.pararColeta(j, null); // rende baixo tirou a batida: segue batendo
    if (s.n <= 0) return this.pararColeta(j, `${C.nome} ${C.esgotado || 'esgotado'}`);
    if (vigorAgora(p.vigor) < this.custoVigor(j, C)) return this.pararColeta(j, 'Sem vigor: ele volta sozinho com o tempo (cheio a cada 6 h)');
    this.proximaBatida(j, no);
  }
  // André 2026-11-07: com a mochila cheia a coleta para e diz o motivo (antes gastava vigor e a carga do veio)
  cabeColeta(p, C) {
    const prova = p.mochila.map((o) => (o ? { ...o } : null));
    return Object.entries(C.da).every(([k, n]) => guardar(prova, { k, n }));
  }
  pararColeta(j, motivo = undefined) {
    if (!j.coleta) return;
    const no = j.coleta.no; j.coleta = null;
    this.evento({ t: 'coletaFim', id: j.id, no });
    if (motivo) this.evento({ t: 'aviso', para: j.id, texto: motivo });
  }

  // ---------- pescaria (igual ao Quimera, André 2026-11-08; números em shared/dados.js PESCA) ----------
  // m = { acao: 'lancar', x, z } (onde a boia cai, o celular procura na frente do herói) | { acao: 'puxar' } | { acao: 'parar' }
  // Estados de j.pesca.st: lancando (0,6 s) > espera (a boia dá beliscadas falsas; puxar aqui perde) > fisgou (o "!": toque
  // na janela) > briga (peixe grande: toques enchem a barra) > pegou (1,6 s do peixe saindo da água).
  pescar(id, m) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.criando || !m) return;
    const P = PESCA, f = j.pesca, aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (m.acao === 'parar') return f && f.st !== 'pegou' ? this.pararPesca(j, null) : undefined;
    if (!f && !liberado(j.prog, 'pesca')) return aviso(motivoLibera(j.prog, 'pesca')); // progressão (André 2026-11-10)
    if (m.acao === 'puxar') {
      if (!f) return;
      if (f.st === 'espera') return this.pararPesca(j, 'Puxou cedo demais! Espere a boia afundar.');
      if (f.st === 'fisgou') {
        if (P.tier[f.peixe] < 2) return this.pegarPeixe(j);
        const t = P.tier[f.peixe], B = P.briga;
        Object.assign(f, { st: 'briga', t: 0, prog: B.comeco, tap: Math.max(B.toqueMin, B.toque - B.toqueTier * t), dec: B.cai + B.caiTier * t, toques: [] });
        this.evento({ t: 'pesca', para: id, st: 'briga', prog: f.prog, tap: r2(f.tap), dec: r2(f.dec), max: B.max }); this.pescaVer(j, 'briga');
        return aviso('Peixe grande! Toque rápido no botão pra puxar!');
      }
      if (f.st === 'briga') {
        f.toques = f.toques.filter((t) => this.tempo - t < 1); // no máximo toquesSeg por segundo (dedo de gente)
        if (f.toques.length >= P.briga.toquesSeg) return;
        f.toques.push(this.tempo);
        f.prog = Math.min(1, f.prog + f.tap);
        if (f.prog >= 1) return this.pegarPeixe(j);
        this.evento({ t: 'pesca', para: id, st: 'briga', prog: r2(f.prog), tap: r2(f.tap), dec: r2(f.dec), max: P.briga.max, tempo: r2(f.t) }); // tempo (não t: a chave t repetida apagava o tipo do evento, auditoria 2026-11-13)
      }
      return;
    }
    if (m.acao !== 'lancar' || f) return;
    const p = j.prog;
    if (contar(p.mochila, 'vara') < 1) return aviso('Você precisa de uma vara de pescar (crie na mochila: Criar > Ferramentas)');
    if (j.veiculo !== 'barquinho' && j.veiculo !== 'navio' && (noLago(j.x, j.z)?.fundo || 0) > AGUA.peito - 0.2) return aviso('Saia da água pra pescar'); // de barco pesca no fundo (2026-11-13: a pesca no mar e a do barquinho do Nico)
    if (j.esc || j.trava > 0 || j.arrancada) return;
    const x = Number(m.x), z = Number(m.z);
    const d = Math.hypot(x - j.x, z - j.z);
    if (!Number.isFinite(d) || d < 1.5 || d > 5.2 || !((noLago(x, z)?.fundo || 0) > 0.1)) return aviso('Chegue mais perto da água');
    if (vigorAgora(p.vigor) < P.vigorLancar * (1 - profBonus(p.prof.pes).menosVigor)) return aviso('Sem vigor: ele volta sozinho com o tempo (cheio a cada 6 h)');
    if (j.coleta) this.pararColeta(j);
    this.cancelarVila(j);
    j.montado = null; // Quimera: desce da montaria para pescar
    const sp = this.spots.find((v) => v.ativo && Math.hypot(v.x - x, v.z - z) <= P.raioSpot + 0.4);
    if (!sp) return aviso('Aqui não tem peixe. Procure um spot de pesca (a água borbulhando) ou use o Radar de pesca');
    j.ry = Math.atan2(x - j.x, z - j.z);
    j.pesca = { st: 'lancando', t: 0, x, z, ox: j.x, oz: j.z, lista: P.spots[sp.tipo].peixes[sp.agua], spot: sp.tipo, espera: (P.espera[0] + Math.random() * (P.espera[1] - P.espera[0])) * P.esperaK };
    this.evento({ t: 'pesca', para: id, st: 'lancando', x: r2(x), z: r2(z) });
    this.pescaVer(j, 'lancando', { x: r2(x), z: r2(z) });
  }
  passoPesca(j, dt) {
    const P = PESCA, f = j.pesca; if (!f) return;
    if (j.morto || j.montado || j.criando) return this.pararPesca(j, null);
    f.t += dt;
    if (f.st === 'lancando' && f.t >= P.lancar) { f.st = 'espera'; f.t = 0; this.evento({ t: 'pesca', para: j.id, st: 'espera' }); this.pescaVer(j, 'espera'); }
    else if (f.st === 'espera' && f.t >= f.espera) {
      const lista = f.lista;
      let r = Math.random() * lista.reduce((a, [, w]) => a + w, 0);
      f.peixe = lista[0][0];
      for (const [k, w] of lista) { r -= w; if (r <= 0) { f.peixe = k; break; } }
      f.st = 'fisgou'; f.t = 0; f.janela = (P.tier[f.peixe] >= 3 ? P.janelaRaro : P.janela) + P.folga;
      this.evento({ t: 'pesca', para: j.id, st: 'fisgou' }); this.pescaVer(j, 'fisgou');
    } else if (f.st === 'fisgou' && f.t > f.janela) this.pararPesca(j, 'O peixe escapou...');
    else if (f.st === 'briga') {
      f.prog -= f.dec * dt;
      if (f.prog <= 0 || f.t > P.briga.max) this.pararPesca(j, 'A linha arrebentou... o peixe fugiu!');
    } else if (f.st === 'pegou' && f.t > 1.6) { j.pesca = null; this.pescaVer(j, 'fim'); }
  }
  // tirou o peixe da água: peso sorteado (quase sempre o menor), vigor e pontos de Pescador, XP, gasta a vara
  pegarPeixe(j) {
    const P = PESCA, f = j.pesca, p = j.prog, k = f.peixe, [a, b] = P.peso[k];
    const peso = a + (b - a) * Math.pow(Math.random(), 1.6), nome = ITENS[k].nome, tier = P.tier[k];
    const txt = peso < 1 ? `${Math.round(peso * 1000)} g` : `${peso.toFixed(1).replace('.', ',')} kg`;
    if (!guardar(p.mochila, { k, n: 1 })) {
      this.pararPesca(j, `Mochila cheia! O ${nome.toLowerCase()} escapou`);
      return;
    }
    const custo = P.vigor[k] * (1 - profBonus(p.prof.pes).menosVigor);
    gastarVigor(p, Math.min(custo, vigorAgora(p.vigor))); // Quimera: paga o que tem
    const dobro = Math.random() < P.dobro * profBonus(p.prof.pes).rank + bonusTituloProf(p, 'pes', 'extra') && guardar(p.mochila, { k, n: 1 });
    // rende do recruta (MORAL, igual à batidaColeta): acima de 100% chance de +1 peixe; abaixo, chance de o peixe escapar
    if (j.rende > 1 && Math.random() < j.rende - 1) guardar(p.mochila, { k, n: 1 });
    else if (j.rende < 1 && Math.random() < 1 - j.rende) tirar(p.mochila, k, 1);
    this.pontosProf(j, 'pes', P.vigor[k]);
    p.vara = (p.vara || 0) + 1;
    let quebrou = false;
    if (p.vara >= P.durabilidade) { tirar(p.mochila, 'vara', 1); p.vara = 0; quebrou = true; }
    Object.assign(f, { st: 'pegou', t: 0 });
    this.evento({ t: 'pesca', para: j.id, st: 'pegou', peixe: k, nome, peso: txt, tier, dobro, vara: P.durabilidade - p.vara }); this.pescaVer(j, 'pegou');
    this.evento({ t: 'aviso', para: j.id, texto: (tier >= 4 ? 'LENDÁRIO! ' : tier >= 3 ? 'Que peixão! ' : '') + `Pegou: ${nome} · ${txt}` });
    if (quebrou) this.evento({ t: 'aviso', para: j.id, texto: 'Sua vara de pescar quebrou. Crie outra na mochila' });
    this.historia(j, 'pesca', { k, n: dobro ? 2 : 1, barco: j.veiculo === 'barquinho' });
    if (p.nivel < NIVEL_MAX) this.ganharXP(j, Math.max(1, Math.round(P.vigor[k]))); else this.avisarProg(j);
  }
  // vagas de spot: por lago e por tipo (PESCA.spots[tipo].por[água]; lago com pesca: true ganha "grande" comuns)
  criarSpots() {
    const P = PESCA, lista = [];
    // mar (PESCA.mar): vagas soltas no mar aberto, em volta de um cais sorteado a cada vez que nascem
    for (const [tipo, n] of Object.entries(P.mar?.quantos || {})) for (let i = 0; i < n; i++) lista.push({ id: `s${lista.length}`, lago: null, agua: 'mar', tipo, ativo: false, nasce: Math.random() * 3, fim: 0, x: 0, z: 0 });
    for (const L of LAGOS) {
      const agua = L.agua || 'doce';
      for (const [tipo, T] of Object.entries(P.spots)) {
        const n = T.por[agua] ? (L.pesca && T.grande ? T.grande : T.por[agua]) : 0;
        for (let i = 0; i < n; i++) lista.push({ id: `s${lista.length}`, lago: L, agua, tipo, ativo: false, nasce: Math.random() * 3, fim: 0, x: 0, z: 0 });
      }
    }
    return lista;
  }
  passoSpots() {
    const P = PESCA, sorte = ([a, b]) => a + Math.random() * (b - a);
    for (const v of this.spots) {
      if (v.ativo && this.tempo >= v.fim) { v.ativo = false; v.nasce = this.tempo + sorte(P.spots[v.tipo].volta); }
      else if (!v.ativo && this.tempo >= v.nasce && !v.lago) { // mar: longe da margem (de barco), perto de algum cais
        const M = P.mar, cais = LUGARES_MUNDO.filter((o) => o.tipo === 'porto');
        for (let t = 0; t < 40 && cais.length; t++) {
          const c = cais[Math.floor(Math.random() * cais.length)], a = Math.random() * Math.PI * 2, r = M.de + Math.random() * (M.ate - M.de);
          const x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, q = noLago(x, z);
          if (!q?.lago?.mar || q.fundo < M.fundo) continue;
          let terra = false; for (let k = 0; k < 8 && !terra; k++) { const b = k / 8 * Math.PI * 2, w = noLago(x + Math.sin(b) * M.margem, z + Math.cos(b) * M.margem); terra = !w?.lago?.mar; }
          if (terra || this.spots.some((o) => o !== v && o.ativo && Math.hypot(o.x - x, o.z - z) < P.raioSpot * 4)) continue;
          Object.assign(v, { ativo: true, x, z, fim: this.tempo + sorte(P.spots[v.tipo].vida) });
          break;
        }
        if (!v.ativo) v.nasce = this.tempo + 5;
      } else if (!v.ativo && this.tempo >= v.nasce) {
        const L = v.lago, R = Math.max(L.rx, L.rz) * 1.45;
        for (let t = 0; t < 40; t++) { // perto da beira (dá para lançar de terra), água funda e longe dos outros spots
          const a = Math.random() * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a);
          let borda = 0;
          for (let r = 0.5; r < R; r += 0.5) { if (noLago(L.x + sx * r, L.z + sz * r)?.lago !== L) break; borda = r; }
          const rr = borda - (1.5 + Math.random() * 2.5); // o centro fica de 1,5 a 4 m da beira: a boia alcança o spot de terra
          if (rr < 1) continue;
          const x = L.x + sx * rr, z = L.z + sz * rr, q = noLago(x, z);
          if (!q || q.lago !== L || q.fundo < 0.3) continue;
          if (this.spots.some((o) => o !== v && o.ativo && Math.hypot(o.x - x, o.z - z) < P.raioSpot * 2.5)) continue;
          Object.assign(v, { ativo: true, x, z, fim: this.tempo + sorte(P.spots[v.tipo].vida) });
          break;
        }
        if (!v.ativo) v.nasce = this.tempo + 5; // não achou lugar: tenta de novo daqui a pouco
      }
    }
  }
  // os outros veem a pesca (André 2026-11-21: "quero animação de pesca sim neles"): vara na mão, linha e boia onde caiu.
  // Vai para todos (sem "para"); quem pesca já recebe o evento "pesca" dele. x, z: onde a boia está (vem a cada passo novo,
  // para quem chegou perto depois do arremesso também ver)
  pescaVer(j, st, extra = {}) {
    const f = j.pesca;
    this.evento({ t: 'pescaVer', id: j.id, st, ...(f ? { x: r2(f.x), z: r2(f.z) } : {}), ...extra });
  }
  pararPesca(j, motivo = undefined) {
    if (!j.pesca) return;
    j.pesca = null;
    this.evento({ t: 'pesca', para: j.id, st: 'fim' }); this.pescaVer(j, 'fim');
    if (motivo) this.evento({ t: 'aviso', para: j.id, texto: motivo });
  }

  // ---------- criação: Ferreiro e Alfaiate (shared/dados.js RECEITAS) ----------
  // m = { r: 'espada' } (receita). Perto da oficina: usa os materiais, gasta vigor e dá a peça (raridade sorteada).
  // m = { r, n } (André 2026-11-05): fila de n com barrinha, igual à construção (fabricar); cada uma leva tempoCriar(R) s.
  criar(id, m) {
    const j = this.jogadores.get(id); if (!j || j.criando || j.morto || !m) return;
    const R = RECEITAS[m.r], aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (!R) return;
    if (m.n === undefined) return this.criarUm(id, m);
    if (j.fabrica) return aviso('Já está criando: espere terminar ou pare');
    const motivo = this.motivoReceita(j, R).motivo; if (motivo) return aviso(motivo);
    const n = Math.max(1, Math.min(CRIAR_OBRA.maxFila, m.n | 0 || 1)), dur = tempoCriar(R);
    const nome = ITENS[R.faz].nome;
    j.fabrica = { r: m.r, k: R.faz, nome, n, feito: 0, dur, fim: this.tempo + dur };
    this.evento({ t: 'fabricando', para: id, k: R.faz, r: m.r, nome, n, feito: 0, dur });
  }
  // por que não dá para criar a receita agora: { motivo: '' | texto, npc: onde cria }
  motivoReceita(j, R) {
    // André 2026-11-26: "nem uma barra de forja deve ser feita em criar": carvão e barras (ferro, cobre, aço) só saem da fornalha
    if (RECEITA_ESTACAO(R) === 'fornalha') return { motivo: 'Carvão e barras só saem da fornalha: ponha o material e o combustível lá' };
    const of = OFICINA[R.prof];
    // perto da estação certa: a pública da vila (André 2026-11-11: o NPC não cria mais, quem cria é o herói na bigorna,
    // no forninho ou na bancada ao lado dele) ou uma construída num lote (bigorna, fornalha ou bancada)
    const npc = this.estacaoPerto(j, R);
    if (!npc) return { motivo: RECEITA_ESTACAO(R) === 'fornalha' ? 'Funda no forninho da ferraria do Tomás ou na fornalha do seu terreno' : RECEITA_ESTACAO(R) === 'fogao' ? 'Cozinhe perto do fogão do seu terreno' : `Crie ${of.onde} ou perto de uma ${CONSTRUCOES[RECEITA_ESTACAO(R)].nome.toLowerCase()}` };
    return this.motivoReceitaSem(j, R, npc);
  }
  // o resto da conta (nível, progressão, material, vigor), sem olhar a estação: a página leve lista com isso (`leveReceitas`)
  motivoReceitaSem(j, R, npc = null) {
    const p = j.prog;
    if (profNivel(p.prof[R.prof]) < R.nivel && !(!R.r && this.livreHistoria(j, R.faz))) return { motivo: `Precisa de ${PROFISSOES[R.prof].nome} Nv ${R.nivel}` };
    { // progressão (André 2026-11-10): Ferreiro e Alfaiate depois da missão do Tomás; cada receita e cada evolução no seu nível
      const lib = (R.prof === 'fer' || R.prof === 'alf') && motivoLibera(p, 'forja') || (R.r ? motivoLibera(p, 'evoluir', R.r) : motivoLibera(p, 'receita', R.faz));
      if (lib) return { motivo: lib };
    }
    { const B = this.bauNaMesa(j); for (const [k, n] of Object.entries(R.usa)) if (this.matContar(j, k, B) < n) return { motivo: `Falta ${ITENS[k].nome} (${this.matContar(j, k, B)}/${n})` }; } // mochila + Baú do Clã na mesa (2026-11-29)
    const custo = R.vigor * (1 - profBonus(p.prof[R.prof]).menosVigor);
    if (vigorAgora(p.vigor) < custo) return { motivo: 'Sem vigor: ele volta sozinho com o tempo (cheio a cada 6 h)' };
    return { motivo: '', npc };
  }
  // cria uma da receita na hora (a fila chama uma vez por barrinha)
  criarUm(id, m) {
    const j = this.jogadores.get(id); if (!j || j.criando || j.morto || !m) return;
    const R = RECEITAS[m.r], p = j.prog, aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (!R) return;
    const { motivo, npc } = this.motivoReceita(j, R); if (motivo) return aviso(motivo);
    const custo = R.vigor * (1 - profBonus(p.prof[R.prof]).menosVigor);
    let novo;
    if (ehEquip(R.faz)) {
      let r = 0; const ch = chanceRaridade(p.prof[R.prof]) + bonusTituloProf(p, R.prof, 'raridade');
      while (r < RARIDADE_CRIAR.ate && Math.random() < ch) r++;
      novo = { k: R.faz, r };
    } else novo = { k: R.faz, n: 1 };
    // confere se cabe antes de gastar (numa cópia da mochila sem os materiais)
    const B = this.bauNaMesa(j), gasto = this.matGastar(j, R.usa, B); if (!gasto) return aviso('Falta material');
    const prova = gasto.moch;
    if (!guardar(prova, novo)) return aviso('Mochila cheia');
    gastarVigor(p, custo);
    this.matConfirmar(j, B, gasto, prova);
    this.pontosProf(j, R.prof, R.vigor);
    this.ganharXP(j, Math.max(1, Math.round(R.vigor)));
    this.evento({ t: 'criou', para: id, prof: R.prof, nome: nomeItem(novo), r: novo.r ?? -1, x: r2(npc.x), z: r2(npc.z) });
    aviso(`Criou ${nomeItem(novo)}!`);
    this.historia(j, 'criar', { k: R.faz });
    this.aplicarStatus(j);
    this.avisarProg(j);
  }
  // quem compra itens: a Rosa e os NPCs com 'vender' nas acoes (o Tomás, o ferreiro)
  // (e a Ferraria e a Vendinha das cidades dos clãs, shared/cidade.js oficioCidadePerto, André 2026-12-19)
  pertoDeQuemCompra(j) { return this.pertoDaLoja(j) || this.pertoDeQuemConserta(j) || (this.mapa.npcs || []).some((n) => (n.acoes || []).includes('vender') && dist(n, j) < LOJA_DISTANCIA); }
  pertoDeQuemConserta(j) { return (this.mapa.npcs || []).some((n) => (n.acoes || []).includes('consertar') && dist(n, j) < LOJA_DISTANCIA) || !!this.oficioCidadePerto?.(j.x, j.z, 'ferreiro', LOJA_DISTANCIA); }
  pertoDaLoja(j) { return (this.mapa.npcs || []).some((n) => n.funcao === 'loja' && dist(n, j) < LOJA_DISTANCIA) || !!this.oficioCidadePerto?.(j.x, j.z, 'loja', LOJA_DISTANCIA); }

  // ---------- a Casa do Comércio (shared/leilao.js; história v2, Entrega 3) ----------
  // Um leilão só para o mundo inteiro: o servidor põe o mesmo em todas as salas (this.leilao) e grava quando muda
  // (aoLeilao). Sem servidor (teste), cada simulação tem o seu. m = { acao: 'ver' | 'anunciar' | 'comprar' | 'cancelar' |
  // 'retirar', busca: { tipo, r, ordem, texto }, i (lugar na mochila), preco, horas, id (do anúncio) }
  pertoDoLeiloeiro(j) { return (this.mapa.npcs || []).some((n) => n.funcao === 'leilao' && dist(n, j) < LEILAO.distancia) || !!this.oficioCidadePerto?.(j.x, j.z, 'leilao', LEILAO.distancia); } // e o da Casa do Comércio das cidades (André 2026-12-21)
  leilaoMsg(id, m, opc = {}) { // opc.robo: o robô de testes do servidor (sem taxa de anúncio e fora da inflação)
    const j = this.jogadores.get(id); if (!j || j.criando || !m || typeof m !== 'object') return;
    const L = (this.leilao ||= new Leilao()), p = j.prog, aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (!this.pertoDoLeiloeiro(j)) return aviso('O leilão é com o leiloeiro da Casa do Comércio de uma cidade');
    if (j.morto) return;
    let mudou = L.vencer();
    const busca = m.busca && typeof m.busca === 'object' ? { tipo: TIPOS_LEILAO[m.busca.tipo] ? m.busca.tipo : undefined, r: Number.isInteger(m.busca.r) && m.busca.r >= 0 && m.busca.r < RARIDADES.length ? m.busca.r : undefined,
      ordem: ['barato', 'caro', 'novo'].includes(m.busca.ordem) ? m.busca.ordem : 'barato', texto: typeof m.busca.texto === 'string' ? m.busca.texto.slice(0, 24) : undefined,
      ks: Array.isArray(m.busca.ks) ? m.busca.ks.slice(0, 120).filter((k) => typeof k === 'string' && ITENS[k]) : undefined } : {};
    if (m.acao === 'anunciar') {
      const i = Number.isInteger(m.i) ? m.i : -1, it = i >= 0 && i < p.mochila.length ? p.mochila[i] : null;
      if (!it) return aviso('Escolha um item da mochila');
      if (it.cad) return aviso('Item trancado não vai à venda. Abra o cadeado antes');
      if (ITENS[it.k]?.usar?.veiculo || this.carrinhoFora(j, it)) return aviso('Veículo não vai para o leilão');
      // quantos da pilha vão à venda (André 2026-11-17: escolher Tudo ou um número); sem n vai a pilha inteira
      const tem = it.n || 1, n = it.n && Number.isInteger(m.n) && m.n > 0 ? Math.min(m.n, tem) : tem;
      const vai = it.n ? { ...it, n } : { ...it };
      // taxa de anúncio (André 2026-11-21, bots no leilão): 2% do preço, paga na hora e não volta
      const taxaA = opc.robo || !Number.isInteger(Number(m.preco)) || Number(m.preco) < 1 ? 0 : L.taxaAnuncio(Number(m.preco));
      if (taxaA && p.ouro < taxaA) return aviso(`Anunciar custa ${taxaA} de ouro (taxa de ${Math.round(LEILAO.taxaAnuncio * 100)}%)`);
      const r = L.anunciar(j.conta, j.nome, vai, Number(m.preco), Number(m.horas));
      if (typeof r === 'string') return aviso(r);
      if (taxaA) { p.ouro -= taxaA; this.caixa(j, 'leilaoTaxa', -taxaA); }
      if (n < tem) p.mochila[i] = { ...it, n: tem - n }; else p.mochila[i] = null;
      mudou = true;
      aviso(`${nomeItem(vai)} à venda por ${r.preco} de ouro (${Number(m.horas)} h)${taxaA ? `. Taxa de anúncio: ${taxaA}` : ''}`);
      this.historia(j, 'leilao', { de: 'anunciar' });
    } else if (m.acao === 'comprar' && typeof m.id === 'string') {
      const a = L.achar(m.id, j.conta); if (!a) return aviso('Esse anúncio já saiu'); // o da casa vem com o preço dele (sobe a cada compra)
      if (p.ouro < a.preco) return aviso(`Faltam ${a.preco - p.ouro} de ouro`);
      const prova = p.mochila.map((o) => (o ? { ...o } : null)); // cabe na mochila?
      if (!guardar(prova, { ...a.item })) return aviso('Mochila cheia');
      const r = L.comprar(m.id, j.conta);
      if (typeof r === 'string') return aviso(r);
      p.ouro -= a.preco; guardar(p.mochila, { ...a.item }); mudou = mudou || !a.casa; this.caixa(j, a.casa ? 'leilaoCasa' : 'leilaoCompra', -a.preco);
      aviso(`Comprou ${nomeItem(a.item)} por ${a.preco} de ouro${a.casa ? `. O próximo sai por ${L.achar(a.id, j.conta)?.preco ?? a.preco}` : ''}`);
      this.historia(j, 'leilao', { de: 'comprar' });
      const avisa = this.aoVendaLeilao || ((c, t) => { const v = this.porConta(c); if (v) this.evento({ t: 'aviso', para: v.id, texto: t }); }); // o servidor avisa em qualquer sala
      if (!a.casa) avisa(a.conta, `Vendeu ${nomeItem(a.item)} no leilão: ${r.liquido} de ouro com o leiloeiro${r.taxa ? ` (taxa ${r.taxa})` : ''}`);
    } else if (m.acao === 'cancelar' && typeof m.id === 'string') {
      const a = L.cancelar(m.id, j.conta); if (typeof a === 'string') return aviso(a);
      if (!guardar(p.mochila, a.item)) L.caixaDe(j.conta).itens.push(a.item); // mochila cheia: fica com o Otávio
      mudou = true;
      aviso(`Anúncio cancelado: ${nomeItem(a.item)} voltou`);
    } else if (m.acao === 'retirar') {
      const cx = L.caixaDe(j.conta); let n = 0;
      const ouro = cx.ouro; p.ouro += ouro; cx.ouro = 0; if (ouro) this.caixa(j, 'leilaoVenda', ouro);
      while (cx.itens.length && guardar(p.mochila, cx.itens[0])) { cx.itens.shift(); n++; }
      if (ouro || n) { mudou = true; aviso(`Retirou ${ouro ? ouro + ' de ouro' : ''}${ouro && n ? ' e ' : ''}${n ? n + (n === 1 ? ' item' : ' itens') : ''}${cx.itens.length ? ' (mochila cheia: o resto fica guardado)' : ''}`); this.historia(j, 'leilao', { de: 'retirar' }); }
      else aviso(cx.itens.length ? 'Mochila cheia' : 'Nada para retirar');
    }
    const cx = L.caixa[j.conta] || { ouro: 0, itens: [] };
    if (!opc.robo && !j.robo) L.verOuro(j.conta, (p.ouro || 0) + (cx.ouro || 0)); // a inflação do leilão (shared/leilao.js)
    if (mudou) { this.aoLeilao?.(L); this.avisarProg(j); }
    this.evento({ t: 'leilao', para: id, lista: L.buscar(busca, j.conta).map(anuncioParaApp), meus: L.meus(j.conta).map(anuncioParaApp),
      caixa: { ouro: cx.ouro, itens: cx.itens }, semTaxa: L.semTaxaDe(j.conta), taxa: LEILAO.taxa, taxaAnuncio: LEILAO.taxaAnuncio, max: LEILAO.max, horas: LEILAO.horas, agora: Date.now() });
  }

  // ---------- Vila dos Lotes: comprar lote, construir e horta (shared/dados.js VILA_LOTES, LOTE, CONSTRUCOES, PLANTAS) ----------
  // Como no Quimera (modo construção com abas Construir e Fazenda), só que cada jogador constrói apenas no lote que comprou.
  loteDe(j) { for (const L of this.lotes.values()) if (L.dono === j.conta) return L; return null; }
  // ---------- Baú do Clã nas mesas do clã (André 2026-11-29) ----------
  // "Enquanto eu estiver nas mesas do clã (craft, fornalha, fogão, bigorna...) uso o que está no Baú do Clã como se estivesse na
  // bolsa. Só o Baú do Clã: os baús particulares não entram." Vale para criar, construir peça, evoluir, pôr na fornalha/fogão.
  // Devolve o Baú do Clã ({ itens, L }) se o jogador (humano) está ao alcance de uma estação do próprio terreno ou da forja da base.
  // André 2026-12-03: dentro da área do próprio clã o Baú do Clã vale em qualquer lugar (jogador e bot), sem precisar da mesa.
  bauNaMesa(j) {
    if (!j || j.robo || j.morto) return null;
    { const Dn = this.dentroDaBaseCla?.(j); if (Dn) return this.bauDoCla?.(Dn.K) || null; }
    if (j.bot || j.conta == null) return null;
    const B = this.bauDoCla?.({ conta: j.conta }); if (!B?.L) return null;
    const perto = (o) => dist(o, j) <= LOTE.estacaoDist + 0.6;
    if (B.L.pecas.some((o) => CONSTRUCOES[o.k]?.estacao && perto(o) && semParede(this.lotes.values(), j, o))) return B;
    return this.forjaBasePerto?.(j) || this.fornalhaBasePerto?.(j) ? B : null;
  }
  // quantos do material: mochila + Baú do Clã (se estiver numa mesa do clã)
  matContar(j, k, B = this.bauNaMesa(j)) { return contar(j.prog.mochila, k) + (B ? contar(B.itens, k) : 0); }
  // gasta { k: n } da mochila primeiro e o que faltar do Baú do Clã, numa cópia: { moch, bau, doBau } ou null se falta
  matGastar(j, usa, B = this.bauNaMesa(j)) {
    const moch = j.prog.mochila.map((o) => (o ? { ...o } : null)), bau = B ? B.itens.map((o) => (o ? { ...o } : null)) : null; let doBau = 0;
    for (const [k, n] of Object.entries(usa)) {
      const daMoch = Math.min(n, contar(moch, k)); tirar(moch, k, daMoch);
      const resto = n - daMoch; if (resto <= 0) continue;
      if (!bau || contar(bau, k) < resto) return null;
      tirar(bau, k, resto); doBau += resto;
    }
    return { moch, bau, doBau };
  }
  // confirma o matGastar (moch já pode ter recebido o item novo); mexe no Baú só se tirou dele
  matConfirmar(j, B, r, moch = r.moch) {
    j.prog.mochila.splice(0, j.prog.mochila.length, ...moch); // no mesmo array: quem guarda a mochila não perde a referência
    if (B && r.doBau) { B.itens.splice(0, B.itens.length, ...r.bau); this.mexeuBau(B); this.enviarMatCla(j); }
  }
  // o que o Baú do Clã tem ao alcance { k: n } ({} fora das mesas): o app soma à mochila nas contas de "tenho/preciso"
  matClaMapa(j, B = this.bauNaMesa(j)) { const m = {}; if (B) for (const o of B.itens) if (o) m[o.k] = (m[o.k] || 0) + (o.n || 1); return m; }
  // para a janela da fornalha/fogão: mc = totais do Baú do Clã; bm = o que dele serve na fornalha [[lugar no baú, k, n]]
  matFornoInfo(j, C, fogao, B) {
    if (!B) return {};
    const bm = [];
    B.itens.forEach((o, i) => { if (o && (C.combustivel[o.k] || (!fogao && (C.receitas[o.k] || Object.values(C.receitas).some((q) => q.ent2?.k === o.k))))) bm.push([i, o.k, o.n || 1]); }); // fogão: só o combustível (os pratos vêm do total mc)
    return { mc: this.matClaMapa(j, B), bm };
  }
  enviarMatCla(j) { if (!j.bot && !j.robo) this.evento({ t: 'matcla', para: j.id, mc: this.matClaMapa(j) }); }
  // estação construída (bigorna, fornalha, bancada) perto do jogador que serve para a receita: {x, z} ou null
  estacaoPerto(j, R) {
    const k = RECEITA_ESTACAO(R);
    // as públicas da vila (bigorna e forninho da ferraria, bancada da Rosa): qualquer um usa
    for (const E of this.mapa.estacoes || []) if (E.k === k && dist(E, j) <= LOTE.estacaoDist + 0.6) return E;
    if (k === 'bigorna') { const F = this.forjaBasePerto?.(j); if (F) return F; } // a forja da base do clã (Nv 4+)
    if (k === 'fornalha') { const F = this.fornalhaBasePerto?.(j); if (F) return F; } // e a fornalha dela
    if (k === 'bancada') { const F = this.bancadaBasePerto?.(j); if (F) return F; } // e a bancada dela
    // fornalha e fogão (André 2026-11-07): só os do próprio terreno, porque o dono deixa coisa dentro; bancada e bigorna valem em qualquer terreno
    for (const L of this.lotes.values()) for (const p of L.pecas) if (p.k === k && ((k !== 'fornalha' && k !== 'fogao') || (L.dono && L.dono === j.conta)) && dist(p, j) <= LOTE.estacaoDist + 0.6 && semParede(this.lotes.values(), j, p)) return p;
    return null;
  }
  // o que o celular precisa saber de um lote (agora = relógio do servidor, para a horta crescer igual nos dois)
  // fornalhas do terreno que estão trabalhando: { id da peça: ms até quando } (o app acende o fogo delas no mundo)
  fornalhasLigadas(L, agora) {
    const f = {};
    for (const p of L.pecas) if (p.k === 'fornalha' && L.fornos?.[p.id]) { const t = fornoLigadoAte(L.fornos[p.id], agora, FORNALHA); if (t) f[p.id] = t; }
    return f;
  }
  dadosLote(L) {
    const agora = Date.now();
    for (const t of Object.values(L.horta)) crescerPlanta(t, agora);
    const { x0, z0, x1, z1 } = L.def;
    return { lote: L.def.id, ret: [x0, z0, x1, z1], dono: L.dono ? L.nomeDono : null, pecas: L.pecas.map((p) => [p.id, p.k, p.x, p.z, p.r]),
      ...(nomesBaus(L) ? { bn: nomesBaus(L) } : {}), // nomes dos baús (André 2026-11-27): o app escreve em cima, só de perto
      fogo: this.fornalhasLigadas(L, agora), horta: Object.entries(L.horta).map(([c, t]) => t.mf ? [c, t.c, r2(t.g), t.w, t.u, t.mi, t.mf] : [c, t.c, r2(t.g), t.w, t.u]), agora,
      ...(this.areaBase?.(L) ? { area: this.areaBaseApp(L) } : {}) };
  }
  arrumarBausLote(L) { arrumarBaus(L); }
  // Clã subiu de nível (André 2026-11-29: "upei o nível do clã... os baús sumiram, as fornalhas mudaram de lugar"): o salão
  // cresce (Nv 3 sobrado, Nv 5 pousada, Nv 6 paço), chegam torre, forja e paliçada, e os móveis que o líder pôs na área da
  // base ficavam dentro das paredes novas. Cada móvel do lote 1 que caiu em cima do salão, das torres, da forja, da cerca
  // ou do corredor do portão vai para o lugar livre mais perto (dentro da base ou do lote). Só muda x/z: o id fica, então
  // o que está dentro do baú e da fornalha continua junto. Peça da casa (fundação, parede, telhado) não se mexe.
  arrumarPecasBase(L) {
    const A = this.areaBase?.(L); if (!A || !L.pecas?.length) return 0;
    if (!this.basesDesenho?.[L.def.baseK]) return 0;
    const presa = (p) => { const R = retPeca(p); return foraDoLote(R, L.def) && !naAreaBase(R, A); };
    let n = 0;
    for (const p of L.pecas) {
      if (tipoPeca(p.k) !== 'movel' || !presa(p)) continue;
      const ok = (x, z) => { const q = { ...p, x, z }; return !presa(q) && !motivoPeca(L, q, null, A); };
      // bem longe do salão, encostado na cerca da frente (André 2026-11-29: "move bem pra longe, pode na cerca, eu altero"):
      // procura a partir da beira da frente da área, na mesma coluna; senão em volta de lá; por último em volta de onde estava
      const fz = Math.floor((A.z1 - 1) * 4) / 4;
      let achou = null;
      for (const [cx, cz] of [[p.x, fz], [p.x, p.z]]) {
        for (let r = 0; r <= 40 && !achou; r += 0.5) {
          const passos = r ? Math.max(8, Math.round(2 * Math.PI * r / 0.5)) : 1;
          for (let i = 0; i < passos; i++) {
            const a = (i / passos) * 2 * Math.PI, x = Math.round((cx + Math.cos(a) * r) * 4) / 4, z = Math.round((cz + Math.sin(a) * r) * 4) / 4;
            if (ok(x, z)) { achou = { x, z }; break; }
          }
        }
        if (achou) break;
      }
      if (!achou) continue; // sem lugar: fica onde está (nada some)
      p.x = achou.x; p.z = achou.z; n++;
    }
    if (n) this.lotesMudados.add(L.def.id);
    return n;
  }
  avisarLote(L) {
    this.lotesMudados.add(L.def.id);
    this.evento({ t: 'lote', ...this.dadosLote(L) });
  }
  // quem entra recebe todos os lotes e qual é o dele
  enviarLotes(id) {
    const j = this.jogadores.get(id); if (!j) return;
    const meu = this.loteDe(j);
    if (meu && meu.nomeDono !== j.nome) { meu.nomeDono = j.nome; this.avisarLote(meu); }
    this.evento({ t: 'lotes', para: id, meu: meu ? meu.def.id : null, lista: [...this.lotes.values()].map((L) => this.dadosLote(L)) });
    this.enviarBases(id); // as bases dos clãs (shared/base.js)
    this.entregarDevolucao(j); // a casa antiga devolvida (shared/base.js)
  }
  // lotes guardados no servidor: [{ id, dono, nome, dados: { pecas, horta, prox } }]
  carregarLotes(lista) {
    for (const s of lista || []) {
      const d = s.dados || {};
      // terreno escolhido pelo jogador: o retângulo vem junto (os lotes antigos usam o chão de antes)
      let L = this.lotes.get(s.id);
      if (!s.dono) { if (L && !L.def.fixo) this.lotes.delete(s.id); else if (L) L.dono = null; continue; }
      if (!L) {
        const R = retTerreno(d.ret) || (LOTES_ANTIGOS[s.id] && { ...LOTES_ANTIGOS[s.id] }); if (!R) continue;
        L = { def: { id: s.id, nome: 'Terreno', ...R, ...(typeof d.base === 'string' ? { baseK: d.base, nome: 'Lote da base' } : {}) }, dono: null, nomeDono: '', pecas: [], horta: {}, prox: 1 };
        this.lotes.set(s.id, L);
      }
      L.dono = s.dono || null; L.nomeDono = String(s.nome || '');
      L.pecas = (Array.isArray(d.pecas) ? d.pecas : []).filter((p) => p && CONSTRUCOES[p.k] && Number.isFinite(p.x) && Number.isFinite(p.z))
        .map((p) => ({ id: String(p.id), k: p.k, x: p.x, z: p.z, r: (p.r | 0) & 3, lote: L.def.id }));
      L.horta = {};
      for (const [c, t] of Object.entries(d.horta || {})) if (/^-?\d+,-?\d+$/.test(c) && t) L.horta[c] = { c: PLANTAS[t.c] ? t.c : '', g: +t.g || 0, w: +t.w || 0, u: +t.u || 0, ...(+t.mf > 0 && +t.mi > 0 ? { mi: +t.mi, mf: +t.mf } : {}) };
      L.prox = Math.max(1, d.prox | 0, ...L.pecas.map((p) => (+String(p.id).slice(1) || 0) + 1));
      L.bauNv = Math.max(0, Math.min(BAU.niveis.length - 1, d.bauNv | 0)); // baú melhorado (André 2026-11-07): 0 = 40, 1 = 60, 2 = 80
      L.bau = Array.isArray(d.bau) ? Array.from({ length: bauLugares(L.bauNv) }, (_, i) => (d.bau[i] ? itemValido(d.bau[i]) || null : null)) : null;
      // cada baú com o seu estoque (André 2026-11-27): { id da peça: { nv, it, nome } }. L.bau/L.bauNv = o baú único de antes
      // (e o que volta de uma devolução): arrumarBaus põe no baú mais antigo, sem tirar nada de dentro
      L.baus = {};
      for (const [pid, b] of Object.entries(d.baus && typeof d.baus === 'object' ? d.baus : {})) {
        if (!b || typeof b !== 'object') continue;
        const nv = Math.max(0, Math.min(BAU.niveis.length - 1, b.nv | 0)), it = Array.isArray(b.it) ? b.it : [];
        L.baus[String(pid)] = { nv, it: Array.from({ length: Math.max(bauLugares(nv), it.length) }, (_, i) => (it[i] ? itemValido(it[i]) || null : null)), ...(nomeBauValido(b.nome) ? { nome: nomeBauValido(b.nome) } : {}) };
      }
      if (Array.isArray(d.bausNv)) L.bausNv = d.bausNv.map((n) => Math.max(0, Math.min(BAU.niveis.length - 1, n | 0))).filter((n) => n > 0).slice(0, 50);
      arrumarBaus(L);
      L.bauCla = Array.isArray(d.bauCla) ? Array.from({ length: tamanhoBauCla(d.bauCla.length) }, (_, i) => (d.bauCla[i] ? itemValido(d.bauCla[i]) || null : null)) : null; // Baú do Clã (shared/cla.js)
      // fornalhas (2026-11-07): o que está dentro de cada uma, pelo id da peça
      L.fornos = {};
      for (const [pid, f] of Object.entries(d.fornos && typeof d.fornos === 'object' ? d.fornos : {})) L.fornos[String(pid)] = fornoValido(f);
      if (d.amiga && typeof d.amiga === 'object') L.amiga = d.amiga; // Cecília: o progresso dela vai junto com o terreno
      if (L.def.baseK) this.ajustarLoteBase?.(L); // a base antiga saiu (shared/base.js): lote de recruta some, o do líder fica sem área (só o Baú do Clã)
    }
    this.refazerSolidosLotes();
  }
  // aventureiros sem casa (André 2026-11-11): o progresso de cada um vai para a tabela mundo do banco ('npc:' + id)
  npcsParaSalvar() {
    const l = [...(this.npcsMudados || [])].map((id) => ({ id, dados: this.npcSalvos.get(id) })).filter((o) => o.dados);
    this.npcsMudados?.clear();
    return l;
  }
  // saves de recrutas que saíram de vez (Resetar partida): o servidor apaga 'npc:' + id da tabela mundo
  npcsParaApagar() { const l = [...(this.npcsApagados || [])]; this.npcsApagados?.clear(); return l; }
  // os recrutas que ainda existem neste mundo (clãs dos jogadores online e dos bots, corpos no mundo): o save deles fica
  recrutasVivos() {
    const v = new Set();
    for (const j of this.jogadores.values()) for (const m of j.prog?.cla?.m || []) v.add(m.id);
    for (const c of this.clasFora?.values() || []) for (const m of c.m || []) v.add(m.id);
    for (const E of Object.values(this.clasNpc || {})) for (const m of E.m || []) v.add(m.id);
    for (const x of this.amigosIa) if (x.AMIGA.recruta) v.add(x.AMIGA.id);
    return v;
  }
  carregarNpc(id, dados) {
    if (!dados || typeof dados !== 'object') return;
    // vigor fixo em 100 (André 2026-12-20, VIGOR.porNivel 0): o save de antes guardava o máximo pelo nível (m 160, 200...)
    const vg = dados.prog?.vigor, mx = vigorMax(dados.prog);
    if (vg && typeof vg === 'object' && (vg.m || 0) > mx) { vg.m = mx; if (vg.v > mx) vg.v = mx; }
    (this.npcSalvos ||= new Map()).set(id, dados);
  }
  lotesParaSalvar() {
    const l = [...this.lotesMudados].filter((id) => this.lotes.has(id)).map((id) => {
      const L = this.lotes.get(id);
      const { x0, z0, x1, z1 } = L.def;
      return { id, dono: L.dono, nome: L.nomeDono, dados: { ret: { x0, z0, x1, z1 }, pecas: L.pecas.map(({ id: i, k, x, z, r }) => ({ id: i, k, x, z, r })), horta: L.horta, prox: L.prox, bau: L.bau || null, bauNv: L.bauNv || 0, baus: L.baus || {}, ...(L.bausNv?.length ? { bausNv: L.bausNv } : {}), ...(L.bauCla ? { bauCla: L.bauCla } : {}), fornos: L.fornos || {}, ...(L.amiga ? { amiga: L.amiga } : {}), ...(L.def.baseK ? { base: L.def.baseK } : {}) } };
    });
    // terrenos vendidos de volta para o jogo: a linha fica sem dono (o chão volta a ser livre)
    for (const id of this.lotesSoltos) l.push({ id, dono: null, nome: '', dados: {} });
    this.lotesSoltos.clear();
    this.lotesMudados.clear();
    return l;
  }
  // o chão sem as casas dos jogadores num ponto (o da vila e o topo das rochas e casas do mapa), guardado por ponto (2026-12-07,
  // desempenho do servidor: refazerSolidosLotes pergunta ~900 vezes em ~500 pontos, os mesmos de uma vez para outra, e roda a
  // cada peça posta ou tirada). Vale enquanto o terreno, as áreas das bases (AREAS_BASE) e o chão nivelado delas (relevo.js
  // chaoAplicado) e as rochas e casas do mapa (a grade delas, gradeFixa) são os mesmos: só disso depende o chão. O mesmo chão
  // (o -0 separado do 0)
  chaoSemCasas() {
    const T = this.terreno, gf = T.gradeFixa(), ch = chaoAplicado(), G = gradeDoMundo(), ab = AREAS_BASE.map((a) => a.x + ',' + a.z + ',' + a.r).join(';');
    let M = this._chaoSC;
    if (!M || M.T !== T || M.gf !== gf || M.ch !== ch || M.G !== G || M.ab !== ab || M.m.size > 50000) M = this._chaoSC = { T, gf, ch, G, ab, m: new Map() };
    const m = M.m;
    return (x, z) => {
      const k = (Object.is(x, -0) ? '-0' : x) + ',' + (Object.is(z, -0) ? '-0' : z);
      let h = m.get(k); if (h === undefined) { h = T.maiorFixa(x, z, chaoDaVila(x, z)); m.set(k, h); }
      return h;
    };
  }
  // as peças são sólidas: os círculos de cada uma entram nos obstáculos (o herói não atravessa a bigorna)
  refazerSolidosLotes() {
    this.obstaculos = this.obstaculos.filter((k) => !k.peca);
    // chão sem as casas dos jogadores: o da vila e o topo das rochas e casas do mapa (terreno.js maiorFixa: só as da célula do ponto)
    const T = this.terreno, chao = this.chaoSemCasas();
    // o móvel fica no chão ou em cima da fundação: o topo dele (CONSTRUCOES.alto) parte daí (só as fundações do lote, separadas uma vez)
    const piso = (F, p) => chao(p.x, p.z) + (F.some((o) => Math.abs(o.x - p.x) < CASA.grade / 2 && Math.abs(o.z - p.z) < CASA.grade / 2) ? CASA.fundacao : 0);
    for (const L of this.lotes.values()) { let F = null; for (const p of L.pecas) this.obstaculos.push(...solidosPeca(p, CONSTRUCOES[p.k].alto ? piso(F ||= L.pecas.filter((o) => tipoPeca(o.k) === 'fundacao'), p) : null)); }
    this.refazerTampos();
    // casa: piso, paredes e telhado viram chão e parede de verdade (anda em cima, escala, fica em pé no telhado)
    T.porCasasDosJogadores([...[...this.lotes.values()].flatMap((L) => (L.dono ? pecasCasaSolidas(L, chao) : [])), ...(this.solidosBase || [])]); // + os sólidos das bases (os prédios da cidade, shared/base.js)
  }
  // m = { x0, z0, x1, z1 }: o terreno que o jogador marcou (toque num canto e arraste). Paga por bloco (precoTerreno).
  // Confere o tamanho, a borda das terras, a estrada, os terrenos dos outros e o ouro; o banco confere de novo (outras salas).
  comprarLote(id, m) {
    const j = this.jogadores.get(id); if (!j || j.criando || j.morto || !m) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (this.loteDe(j)) return aviso('Você já tem um terreno');
    // base do clã (André 2026-11-22: "o aluguel n vai existir"): terreno novo só na base do clã (painel do Clã)
    if (this.soBaseCla) return aviso('Terreno novo agora só na base do seu clã: abra o Clã e funde a base'); // o servidor liga (server/index.js)
    { const lib = motivoLibera(j.prog, 'terreno'); if (lib) return aviso(`Terreno: ${lib.toLowerCase()}`); } // progressão (André 2026-11-10)
    const R = retTerreno(m); if (!R) return;
    const motivo = motivoTerreno(R, [...this.lotes.values()].filter((L) => L.dono).map((L) => L.def)); if (motivo) return aviso(motivo);
    if (distRet(R, j.x, j.z) > 40) return aviso('Chegue mais perto do terreno');
    // FASE 3 (André 2026-11-08): cada vila tem no máximo V.max terrenos com dono; cheia, procure outra vila ou bairro
    const V = vilaEm((R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2) || VILAS_TERRENO[0];
    const naVila = [...this.lotes.values()].filter((L) => L.dono && !AMIGOS_VIRTUAIS.some((d) => d.conta === L.dono) && (vilaEm((L.def.x0 + L.def.x1) / 2, (L.def.z0 + L.def.z1) / 2) || VILAS_TERRENO[0]) === V).length;
    if (naVila >= V.max) return aviso(`${V.nome} já tem ${V.max} terrenos. Procure outra vila`);
    const w = R.x1 - R.x0, d = R.z1 - R.z0, preco = precoTerreno(w, d);
    if (j.prog.ouro < preco) return aviso(`Faltam ${preco - j.prog.ouro} de ouro (o terreno custa ${preco})`);
    const lid = 't' + String(j.conta).replace(/[^\w]/g, '').slice(0, 14);
    if (this.aoComprarLote && !this.aoComprarLote(lid, j.conta, j.nome, R)) return aviso('Esse pedaço acabou de ser vendido em outra sala');
    j.prog.ouro -= preco; this.caixa(j, 'terreno', -preco);
    const L = { def: { id: lid, nome: 'Terreno', ...R }, dono: j.conta, nomeDono: j.nome, pecas: [], horta: {}, prox: 1 };
    this.lotesSoltos.delete(lid);
    this.lotes.set(lid, L);
    aviso(`Terreno de ${w} x ${d} m comprado por ${preco} de ouro! Toque no martelo para construir e plantar`);
    this.evento({ t: 'meuLote', para: id, lote: lid });
    this.historia(j, 'terreno');
    this.avisarLote(L);
    this.avisarProg(j);
  }
  // lote da base com a taxa do clã atrasada: não constrói nem planta (colher e regar dá). Terreno fora da base não cobra
  // (a conta do correio saiu com as bases do clã, André 2026-11-23)
  loteTravado(L, aviso) {
    return L.def.baseK ? this.loteBaseTravado(L, aviso) : false;
  }
  // quem tem dono em memória mas não no banco (vendeu em outra sala) some daqui; o terreno certo vem do banco
  esquecerLotesDe(conta, menos) {
    let mudou = false;
    for (const [id, L] of this.lotes) if (L.dono === conta && id !== menos) { this.lotes.delete(id); this.evento({ t: 'lote', lote: id, dono: null }); mudou = true; }
    if (mudou) this.refazerSolidosLotes();
  }
  // conferências comuns: dono do lote, perto o bastante e lugar dentro do lote. Devolve o lote ou null (já avisou)
  loteParaMexer(j, x, z, aviso) {
    if (j.criando || j.morto) return null;
    if (j.montado) j.montado = null; // montado: desce do lobo sozinho para plantar, colher ou construir (André 2026-11-13)
    const L = this.loteDe(j);
    if (!L) { aviso('Compre um terreno nas Terras da Estrada para construir'); return null; }
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    // câmera flutuante (como no Quimera): o herói fica no terreno ou perto dele e a mira vai em qualquer canto dele
    const A = this.areaBase?.(L);
    if (distRet(L.def, j.x, j.z) > LOTE.alcance + 0.5 && !(A && distRet(A, j.x, j.z) <= LOTE.alcance + 0.5)) { aviso('Chegue perto do seu terreno'); return null; }
    return L;
  }
  // m = { k, x, z, r }: peça nova no lote (paga com os materiais da mochila)
  construir(id, m) {
    const j = this.jogadores.get(id); if (!j || !m) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    const C = CONSTRUCOES[m.k]; if (!C) return;
    const x = Math.round(Number(m.x) * 20) / 20, z = Math.round(Number(m.z) * 20) / 20, r = (m.r | 0) & 3;
    const L = this.loteParaMexer(j, x, z, aviso); if (!L) return;
    if (this.loteTravado(L, aviso)) return;
    const maxP = maxPecasTerreno(L.def.x1 - L.def.x0, L.def.z1 - L.def.z0);
    // a peça fora do quadrado do lote (na área da base do líder) gasta o orçamento da área, à parte do lote
    const noLote = (o) => o.x >= L.def.x0 && o.x <= L.def.x1 && o.z >= L.def.z0 && o.z <= L.def.z1;
    if (noLote({ x, z }) || !L.def.baseK) { if (L.pecas.filter(noLote).length >= maxP) return aviso(`Limite de ${maxP} peças no terreno: desmonte uma para pôr outra`); }
    else if (this.areaBase?.(L)?.cidade) { if (L.pecas.filter((o) => !noLote(o)).length >= CIDADE.pecasDono) return aviso(`Limite de ${CIDADE.pecasDono} peças na terra da cidade: desmonte uma para pôr outra`); }
    else if (L.pecas.filter((o) => !noLote(o)).length >= PECAS_AREA_BASE) return aviso(`Limite de ${PECAS_AREA_BASE} peças na área da base: desmonte uma para pôr outra`);
    const p = { id: 'p' + L.prox, k: m.k, x, z, r, lote: L.def.id };
    if (m.k === 'mesa_cla') { // a Mesa do Clã (André 2026-11-25: "só do clã, não posso fazer várias, mas quero mudar de lugar")
      const B = this.baseDe?.(j);
      if (!j.prog.cla || !B) return aviso('A Mesa do Clã fica na base do clã: funde a base primeiro (aba Clã)');
      if (L.def.baseK !== B.k) return aviso('A Mesa do Clã só vai dentro da base do seu clã');
      if (this.mesaBase?.(B)) return aviso('O seu clã já tem uma Mesa do Clã: toque nela e em Mudar de lugar');
    }
    const motivo = motivoPeca(L, p, j, this.areaBase?.(L)); if (motivo) return aviso(motivo);
    if (m.k === 'bau_cla' && CIDADE.predios.armazem && this.baseDe?.(j)?.cidade) return aviso('O Baú do Clã virou o Armazém da cidade: guarde as coisas lá dentro'); // André 2026-12-19: "o baú do clã morreu, tira"
    if (m.k === 'bau_cla') { // um por clã, no terreno do líder (André 2026-11-22)
      if (!j.prog.cla) return aviso('Funde o seu clã primeiro (aba Clã)');
      if (L.pecas.some((o) => o.k === 'bau_cla')) return aviso('O seu clã já tem um Baú do Clã');
      if (this.basesDesenho?.[this.baseDe?.(j)?.k]?.bau) return aviso('O Baú do Clã está na porta do salão: abra ele e toque em Mudar de lugar');
    }
    // 2026-11-04: a peça é um item (cria-se antes, como no Quimera: fabricar); colocar gasta um
    if (contar(j.prog.mochila, 'obra_' + m.k) < 1) return aviso(`Crie ${C.nome.toLowerCase()} primeiro (botão Criar no modo construção)`);
    tirar(j.prog.mochila, 'obra_' + m.k, 1);
    L.prox++;
    L.pecas.push(p);
    if (p.k === 'bau') arrumarBaus(L); // baú novo: o próprio estoque (e o tamanho de um baú melhorado que foi desmontado)
    this.refazerSolidosLotes();
    this.evento({ t: 'construiu', para: id, k: p.k, px: x, pz: z });
    this.historia(j, 'construir', { k: CONSTRUCOES[p.k]?.como || p.k }); // parede de pedra conta como parede (missões)
    this.avisarLote(L);
    this.avisarProg(j);
  }
  // m = { p } (id da peça): desmonta e devolve o custo inteiro
  desmontar(id, m) {
    const j = this.jogadores.get(id); if (!j || !m) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    const L = this.loteDe(j); if (!L) return;
    const i = L.pecas.findIndex((p) => p.id === String(m.p)); if (i < 0) return;
    const p = L.pecas[i];
    if (!this.loteParaMexer(j, p.x, p.z, aviso)) return;
    const dep = motivoDesmontar(L, p); if (dep) return aviso(dep);
    if (p.k === 'bau' && L.pecas.filter((o) => o.k === 'bau').length === 1 && (L.bau || []).some(Boolean)) return aviso('Esvazie o baú antes de desmontar o último');
    if (p.k === 'bau' && (L.baus?.[p.id]?.it || []).some(Boolean)) return aviso('Esvazie este baú antes de desmontar');
    if (p.k === 'mesa_cla' && L.def.baseK && this.jantares?.has(L.def.baseK)) return aviso('Termine o jantar antes de desmontar a mesa'); // jantar do clã (shared/jantar.js)
    if (p.k === 'palete' && this.packsNoPalete?.(p.id).length) return aviso('Tire os packs de cima do palete antes de desmontar'); // André 2026-11-23
    if ((p.k === 'fornalha' || p.k === 'fogao') && L.fornos && L.fornos[p.id]) {
      avancarForno(L.fornos[p.id], Date.now(), regraForno(p.k));
      if (fornoTemCoisa(L.fornos[p.id])) return aviso(p.k === 'fogao' ? 'Esvazie o fogão antes de desmontar' : 'Esvazie a fornalha antes de desmontar');
      delete L.fornos[p.id];
    }
    const prova = j.prog.mochila.map((o) => (o ? { ...o } : null));
    if (!guardar(prova, { k: 'obra_' + p.k, n: 1 })) return aviso('Mochila cheia: a peça não cabe');
    j.prog.mochila = prova;
    L.pecas.splice(i, 1);
    if (p.k === 'bau' && L.baus?.[p.id]) { // o tamanho comprado não some: o próximo baú que você construir nasce com ele
      if (L.baus[p.id].nv > 0) (L.bausNv ||= []).push(L.baus[p.id].nv);
      delete L.baus[p.id];
    }
    this.refazerSolidosLotes();
    aviso(`${CONSTRUCOES[p.k].nome}: voltou para a mochila`);
    this.avisarLote(L);
    this.avisarProg(j);
  }
  // bancada construída perto (qualquer terreno): as peças do Quimera com needBench só se criam perto dela
  bancadaPerto(j) {
    // a bancada pública da vila (atrás da Rosa) também serve: o app já mostrava o barquinho lá e o servidor recusava
    for (const E of this.mapa.estacoes || []) if (E.k === 'bancada' && dist(E, j) <= LOTE.estacaoDist + 0.6) return E;
    for (const L of this.lotes.values()) for (const p of L.pecas) if (p.k === 'bancada' && dist(p, j) <= LOTE.estacaoDist + 0.6) return p;
    return this.bancadaBasePerto?.(j) || null; // a da forja da base do clã
  }
  // m = { k }: cria a peça (vira o item obra_k na mochila) ou a ferramenta da fazenda (enxada, regador), como no Quimera
  // m = { k, n }: começa a criar n (1 a CRIAR_OBRA.maxFila) da peça; cada uma leva tempoCriar s (barrinha no app).
  // m = { parar: true }: para a fila (a que estava carregando não sai). Confere tudo de novo a cada peça.
  fabricar(id, m) {
    const j = this.jogadores.get(id); if (!j || !m || j.criando || j.morto) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (m.parar) { if (j.fabrica) this.pararFabrica(j, 'Parou de criar'); return; }
    if (j.fabrica) return aviso('Já está criando: espere terminar ou pare');
    const C = CONSTRUCOES[m.k] || FERRAMENTAS_FAZENDA[m.k]; if (!C) return;
    const n = FERRAMENTAS_FAZENDA[m.k] && !FERRAMENTAS_FAZENDA[m.k].varios ? 1 : Math.max(1, Math.min(CRIAR_OBRA.maxFila, m.n | 0 || 1)); // varios: o galão de combustível
    const motivo = this.motivoFabricar(j, m.k); if (motivo) return aviso(motivo);
    const dur = tempoCriar(C);
    j.fabrica = { k: m.k, n, feito: 0, dur, fim: this.tempo + dur };
    this.evento({ t: 'fabricando', para: id, k: m.k, n, feito: 0, dur });
  }
  pararFabrica(j, texto) {
    const f = j.fabrica; j.fabrica = null;
    if (texto) this.evento({ t: 'aviso', para: j.id, texto });
    // destruir/evoluir (catalisador): a barrinha termina com o resultado (msg) em vez de "Pronto: n criados"
    const msg = f && (f.des || f.ev) ? texto || (f.des ? 'Parou de destruir' : 'Parou de evoluir') : undefined;
    this.evento({ t: 'fabricando', para: j.id, k: f ? f.k : '', nome: f ? f.nome : undefined, fim: true, feito: f ? f.feito : 0, n: f ? f.n : 0, msg });
  }
  // a barrinha encheu: cria uma e começa a próxima (ou termina a fila)
  passoFabrica(j) {
    const f = j.fabrica;
    if (j.morto) return this.pararFabrica(j, '');
    if (f.des) return this.passoDestruir(j, f);
    if (f.ev) return this.passoEvoluir(j, f);
    if (f.pk) { // pack do mercador (shared/transporte.js)
      // ida ao carrinho (André 2026-11-30): espera ele pôr o pack das costas e voltar ao mercador, até PACK_REGRAS.carrinho.espera s
      if (f.ida && (j.prog.pack || !this.mercadorPack(j, f.npc))) {
        f.fim0 ??= f.fim; if (this.tempo - f.fim0 < PACK_REGRAS.carrinho.espera) { f.fim = this.tempo + 0.25; return; }
      }
      const mot = this.fazerPackUm(j, f.npc); if (mot) return this.pararFabrica(j, mot); f.feito = 1; return this.pararFabrica(j, '');
    }
    const motivo = f.r ? this.motivoReceita(j, RECEITAS[f.r]).motivo : this.motivoFabricar(j, f.k); if (motivo) return this.pararFabrica(j, motivo);
    if (f.r) this.criarUm(j.id, { r: f.r }); else this.fabricarUm(j.id, f.k);
    f.feito++;
    if (f.feito >= f.n) return this.pararFabrica(j, f.n > 1 ? `Pronto: ${f.n} criados` : '');
    f.fim = this.tempo + f.dur;
    this.evento({ t: 'fabricando', para: j.id, k: f.k, r: f.r, nome: f.nome, n: f.n, feito: f.feito, dur: f.dur });
  }
  // ---------- catalisador: destruir peça e evoluir raridade (CATALISADOR em shared/dados.js, André 2026-11-07) ----------
  // usa a mesma fila/barrinha da criação (j.fabrica), então "Parar" vale e uma coisa de cada vez
  // Alquimista (André 2026-11-09): { acao: 'sintetizar', k: catalisador que sai, n: quantos (1 a CATALISADOR.sintese.lote) }.
  // Cada um gasta sintese.custo[r].n catalisadores da raridade de baixo (mesmo tipo) e sintese.custo[r].ouro.
  // Até sintese.ate (Mítico desde 2026-12-01). Faz quantos der até n (falta catalisador ou ouro = para antes).
  // Cada tentativa pode falhar (sintese.falha[r]). true = saiu pelo menos 1.
  sintetizar(j, m, aviso) {
    const S = CATALISADOR.sintese, p = j.prog, k = typeof m.k === 'string' ? m.k : '', D = ITENS[k];
    // a Mirela (S.npc) ou outra alquimista (a Selene, na Casa do Comércio de Aurora, 2026-12-08): a mais perto
    let npc = null; for (const n of this.mapa.npcs || []) if ((n.id === S.npc || n.funcao === 'alquimia') && (!npc || dist(n, j) < dist(npc, j))) npc = n;
    // ou a alquimista da Casa do Comércio de uma cidade (André 2026-12-21)
    if ((!npc || dist(npc, j) > S.perto) && !this.oficioCidadePerto?.(j.x, j.z, 'alquimia', S.perto)) { aviso('Quem sintetiza catalisador é a alquimista da vila ou da Casa do Comércio'); return false; }
    if (!D || !D.catalisador) return false;
    const r = D.cr, C = S.custo[r];
    if (r > S.ate || !C) { aviso('Esse catalisador não se sintetiza'); return false; }
    const de = CATALISADOR[D.catalisador][r - 2];
    const quer = Math.max(1, Math.min(S.lote, Number.isInteger(m.n) ? m.n : 1));
    const da = Math.min(quer, Math.floor(contar(p.mochila, de) / C.n), Math.floor((p.ouro || 0) / C.ouro));
    if (da < 1) {
      const falta = [];
      if (contar(p.mochila, de) < C.n) falta.push(`${C.n - contar(p.mochila, de)} ${ITENS[de].nome}`);
      if ((p.ouro || 0) < C.ouro) falta.push(`${C.ouro - (p.ouro || 0)} de ouro`);
      aviso('Falta ' + falta.join(' e ')); return false;
    }
    // André 2026-12-01: cada tentativa sorteia (S.falha[r]); falhou = perde os catalisadores e o ouro dela
    const pf = S.falha?.[r] || 0;
    let saiu = 0; for (let n = 0; n < da; n++) if (!(Math.random() < pf)) saiu++;
    tirar(p.mochila, de, C.n * da);
    if (saiu && !guardar(p.mochila, { k, n: saiu })) { guardar(p.mochila, { k: de, n: C.n * da }); aviso('Mochila cheia'); return false; }
    p.ouro -= C.ouro * da; this.caixa(j, 'sintese', -C.ouro * da);
    const errou = da - saiu;
    const texto = !errou ? (da > 1 ? `Pronto: ${da} ${D.nome}. O caldeirão até cansou.` : `Pronto, um ${D.nome} fresquinho. Cuidado que ainda está quente.`)
      : !saiu ? (da > 1 ? `Nenhum deu certo: os ${da} desandaram no caldeirão. Perdemos tudo, sinto muito.` : `Desandou... o ${D.nome} não pegou e o caldeirão comeu tudo. Sinto muito.`)
      : `Saíram ${saiu} ${D.nome}; ${errou} desandaram no caldeirão.`;
    this.evento({ t: 'fala', para: j.id, npc: npc.id, texto });
    aviso(saiu ? `Recebeu ${saiu} ${D.nome}${errou ? ` (${errou} falharam)` : ''} (−${C.ouro * da} de ouro)` : `A síntese falhou: perdeu ${C.n * da} ${ITENS[de].nome} e ${C.ouro * da} de ouro`);
    this.historia(j, 'sintetizar', { k });
    return saiu > 0;
  }
  comecarCatalisador(j, m, i, it, aviso) {
    if (j.morto) return;
    if (j.fabrica) return aviso('Já está criando: espere terminar ou pare');
    if (m.acao === 'evoluir') {
      if (!it || !ehEquip(it.k)) return aviso('Escolha uma peça da mochila para evoluir');
      const R = this.receitaEvoluir(it, j.prog); if (!R) return aviso('Peça Mítica já está no máximo');
      const motivo = this.motivoEvoluir(j, R); if (motivo) return aviso(motivo);
      const nome = nomeItem(it);
      if (R.rel && !j.bot) aviso(`Usando a ${ITENS[R.rel === 4 ? 'reliquia_mitica' : R.rel === 3 ? 'reliquia_lendaria' : 'reliquia_epica'].nome}: não falha`);
      j.fabrica = { ev: true, i, alvo: { k: it.k, r: it.r, e: it.e || 0 }, k: it.k, nome, n: 1, feito: 0, dur: CATALISADOR.tempoEvoluir, fim: this.tempo + CATALISADOR.tempoEvoluir };
      this.evento({ t: 'fabricando', para: j.id, k: it.k, nome, v: 'Evoluindo', n: 1, feito: 0, dur: CATALISADOR.tempoEvoluir });
      return;
    }
    let lista;
    if (Number.isInteger(m.raridade)) {
      const r = m.raridade; if (r < 0 || r >= RARIDADES.length) return;
      lista = [];
      j.prog.mochila.forEach((o, n) => { if (o && ehEquip(o.k) && o.r === r && !o.cad) lista.push({ i: n, k: o.k, r: o.r, e: o.e || 0 }); });
      if (!lista.length) return aviso(`Nenhuma peça ${RARIDADES[r].nome.toLowerCase()} sem cadeado na mochila`);
    } else {
      if (!it || !ehEquip(it.k)) return aviso('Escolha uma peça da mochila para destruir');
      if (it.cad) return aviso('Peça trancada. Abra o cadeado para destruir');
      lista = [{ i, k: it.k, r: it.r, e: it.e || 0 }];
    }
    const dur = CATALISADOR.tempoDestruir, nome = lista.length > 1 ? 'peças' : nomeItem(lista[0]);
    j.fabrica = { des: true, lista, k: lista[0].k, nome, n: lista.length, feito: 0, ganho: {}, dur, fim: this.tempo + dur };
    this.evento({ t: 'fabricando', para: j.id, k: lista[0].k, nome: nomeItem(lista[0]), v: 'Destruindo', n: lista.length, feito: 0, dur });
  }
  // por que não dá para evoluir agora ('' = dá). André 2026-11-21: longe da bigorna/bancada avisa para ir até uma
  // (antes vinha o "Crie ..." da receita); o resto (nível, material, vigor) é o motivoReceita de sempre
  motivoEvoluir(j, R) {
    if (!this.estacaoPerto(j, R)) return AVISO_EVOLUIR[R.prof] || this.motivoReceita(j, R).motivo;
    return this.motivoReceita(j, R).motivo;
  }
  // receita de evoluir a peça (formato de RECEITAS, para usar motivoReceita: lugar, nível, material e vigor) ou null
  // p: com a relíquia da mesma raridade (Dungeons de Aethra, prog.rel), ela entra no lugar do catalisador e não falha
  receitaEvoluir(it, p = null) {
    const r = it.r + 1; if (r >= RARIDADES.length) return null;
    const tipo = ehArma(it.k) ? 'arma' : 'armadura';
    const prof = RECEITAS[it.k]?.prof || (tipo === 'arma' ? 'fer' : 'alf');
    if (this.reliquiaPara(p, r)) return { prof, faz: it.k, nivel: 1, vigor: CATALISADOR.vigor, usa: { ...CATALISADOR.usa[tipo][r - 1] }, r, rel: r };
    return { prof, faz: it.k, nivel: 1, vigor: CATALISADOR.vigor, usa: { [CATALISADOR[tipo][r - 1]]: 1, ...CATALISADOR.usa[tipo][r - 1] }, r };
  }
  // o que a peça destruída dá: [[item, quantidade]] (sorteado aqui; pode vir vazio)
  sortearDestruir(it) {
    const C = CATALISADOR, q = Math.random(), n = q < C.quantos[0] ? 0 : q < C.quantos[1] ? 1 : q < C.quantos[2] ? 2 : 3;
    if (it.r < 1) return n ? [[C.comum, n]] : [];
    const tipo = C[ehArma(it.k) ? 'arma' : 'armadura'], out = [];
    if (n) out.push([tipo[Math.max(1, it.r - 1) - 1], n]);
    if (it.r > 1 && Math.random() < (C.extra[it.r] || 0)) out.push([tipo[it.r - 1], 1]);
    return out;
  }
  // um passo da fila de destruir: acha a peça (ainda igual e sem cadeado), tira e dá o catalisador
  passoDestruir(j, f) {
    const p = j.prog, alvo = f.lista[f.feito];
    const it = p.mochila[alvo.i];
    const igual = it && it.k === alvo.k && it.r === alvo.r && (it.e || 0) === alvo.e && !it.cad;
    if (igual) {
      const ganho = this.sortearDestruir(it), prova = p.mochila.map((o) => (o ? { ...o } : null));
      prova[alvo.i] = null;
      if (!ganho.every(([k, n]) => guardar(prova, { k, n }))) return this.pararFabrica(j, 'Mochila cheia');
      p.mochila.splice(0, p.mochila.length, ...prova); // mesmo array (quem guarda a mochila não perde a referência)
      for (const [k, n] of ganho) f.ganho[k] = (f.ganho[k] || 0) + n;
      f.feitas = (f.feitas || 0) + 1;
      this.evento({ t: 'destruiu', para: j.id, nome: nomeItem(it), ganho: ganho.map(([k, n]) => ({ k, n, nome: ITENS[k].nome })) });
      this.historia(j, 'destruir', { k: it.k });
      this.avisarProg(j);
    }
    f.feito++;
    if (f.feito >= f.n) {
      const g = Object.entries(f.ganho).map(([k, n]) => `+${n} ${ITENS[k].nome}`).join(', ');
      const quantas = f.feitas || 0;
      return this.pararFabrica(j, quantas ? `Destruiu ${quantas} ${quantas === 1 ? 'peça' : 'peças'}: ${g || 'não sobrou nada'}` : 'Nada destruído: as peças mudaram de lugar');
    }
    f.fim = this.tempo + f.dur;
    const prox = f.lista[f.feito];
    this.evento({ t: 'fabricando', para: j.id, k: prox.k, nome: nomeItem(prox), v: 'Destruindo', n: f.n, feito: f.feito, dur: f.dur });
  }
  // a barrinha de evoluir encheu: confere de novo, gasta e sorteia (falha, sobe 1 ou, com sorte, sobe 2)
  passoEvoluir(j, f) {
    const p = j.prog, it = p.mochila[f.i];
    f.feito = 1;
    if (!it || it.k !== f.alvo.k || it.r !== f.alvo.r || (it.e || 0) !== f.alvo.e) return this.pararFabrica(j, 'A peça saiu do lugar na mochila');
    const R = this.receitaEvoluir(it, p); if (!R) return this.pararFabrica(j, '');
    const motivo = this.motivoEvoluir(j, R); if (motivo) return this.pararFabrica(j, motivo);
    const C = CATALISADOR, t = (profNivel(p.prof[R.prof]) - 1) / (PROF_MAX - 1);
    const falha = R.rel ? 0 : (C.falha[R.r] || 0) * (1 - 0.5 * t), sorte = R.r < RARIDADES.length - 1 ? C.sorte[0] + (C.sorte[1] - C.sorte[0]) * t : 0;
    const s = Math.random(), falhou = s < falha, pulou = !falhou && s < falha + sorte;
    const custo = R.vigor * (1 - profBonus(p.prof[R.prof]).menosVigor);
    gastarVigor(p, custo);
    { const B = this.bauNaMesa(j), gasto = this.matGastar(j, R.usa, B); if (!gasto) return this.pararFabrica(j, 'Falta material'); this.matConfirmar(j, B, gasto); }
    this.pontosProf(j, R.prof, R.vigor);
    if (R.rel) { p.rel[R.rel]--; if (p.rel[R.rel] <= 0) delete p.rel[R.rel]; j.progSujo = true; } // a relíquia foi gasta
    let texto;
    if (falhou) texto = `Falhou! O catalisador e o material quebraram. ${nomeItem(it)} continua igual`;
    else {
      const novo = { k: it.k, r: pulou ? R.r + 1 : R.r };
      if (it.cad) novo.cad = 1;
      p.mochila[f.i] = novo;
      texto = pulou ? `Sorte! Pulou uma raridade: ${nomeItem(novo)}!` : `Evoluiu: ${nomeItem(novo)}!`;
    }
    this.evento({ t: 'evoluiu', para: j.id, ok: !falhou, sorte: pulou, nome: nomeItem(p.mochila[f.i] || it), r: (p.mochila[f.i] || it).r });
    if (!falhou) this.historia(j, 'evoluir', { k: it.k, v: p.mochila[f.i]?.r ?? 0 });
    this.avisarProg(j);
    this.pararFabrica(j, texto);
  }
  // por que não dá para criar agora ('' = dá)
  motivoFabricar(j, k) {
    const C = CONSTRUCOES[k] || FERRAMENTAS_FAZENDA[k]; if (!C) return 'Isso não se cria';
    if (k === 'bau_cla' && CIDADE.predios.armazem && this.baseDe?.(j)?.cidade) return 'O Baú do Clã virou o Armazém da cidade'; // André 2026-12-19
    const item = CONSTRUCOES[k] ? 'obra_' + k : k, p = j.prog;
    if (FERRAMENTAS_FAZENDA[k] && !C.varios && contar(p.mochila, item) > 0) return `Você já tem ${ITENS[item].nome.toLowerCase()}`;
    if (FERRAMENTAS_FAZENDA[k] && !C.varios && (k === 'carrinho' && p.carrinho?.chao || k === 'navio' && p.navio?.chao || j.veiculo === k)) return `Você já tem ${ITENS[item].nome.toLowerCase()}`; // o dele está no mundo
    if (C.nivel && p.nivel < C.nivel) return `Precisa Nv ${C.nivel} pra fazer ${ITENS[item].nome.toLowerCase()}`;
    { const lib = (k === 'fornalha' && motivoLibera(p, 'forja')) || motivoLibera(p, 'obra', k); if (lib) return `${ITENS[item].nome}: ${lib.toLowerCase()}`; } // progressão (André 2026-11-10)
    if (C.ouro && (p.ouro || 0) < C.ouro) return `Precisa de ${C.ouro.toLocaleString('pt-BR')} de ouro pra fazer ${ITENS[item].nome.toLowerCase()}`;
    if (C.bancada && !this.bancadaPerto(j)) return `${ITENS[item].nome}: crie perto de uma bancada de trabalho`;
    const B = this.bauNaMesa(j);
    for (const [c, n] of Object.entries(C.custo)) if (this.matContar(j, c, B) < n) return `Falta ${ITENS[c].nome} (${this.matContar(j, c, B)}/${n})`;
    const gasto = this.matGastar(j, C.custo, B);
    if (!gasto || !guardar(gasto.moch, { k: item, n: 1 })) return 'Mochila cheia';
    return '';
  }
  // cria uma (gasta o material e põe na mochila), sem esperar
  fabricarUm(id, k) {
    const j = this.jogadores.get(id); if (!j || j.criando || j.morto) return;
    const m = { k };
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    const C = CONSTRUCOES[m.k] || FERRAMENTAS_FAZENDA[m.k]; if (!C) return;
    const item = CONSTRUCOES[m.k] ? 'obra_' + m.k : m.k, p = j.prog;
    { const mot = this.motivoFabricar(j, m.k); if (mot) return aviso(mot); } // carrinho/navio: um só; navio: Nv 60 e 40.000 de ouro
    const B = this.bauNaMesa(j);
    for (const [k, n] of Object.entries(C.custo)) if (this.matContar(j, k, B) < n) return aviso(`Falta ${ITENS[k].nome} (${this.matContar(j, k, B)}/${n})`);
    const gasto = this.matGastar(j, C.custo, B); if (!gasto) return aviso('Falta material');
    const prova = gasto.moch;
    if (!guardar(prova, { k: item, n: 1 })) return aviso('Mochila cheia');
    this.matConfirmar(j, B, gasto, prova);
    if (C.ouro) { p.ouro -= C.ouro; this.caixa(j, 'navio', -C.ouro); } // navio mercante: 40.000 de ouro (Quimera)
    if (m.k === 'carrinho') p.carrinho = carrinhoNovo(); // carrinho novo: Nv 1, tanque vazio
    if (m.k === 'navio') p.navio = { porao: [], chao: null };
    this.evento({ t: 'fabricou', para: id, k: m.k, nome: ITENS[item].nome });
    aviso(`Criou ${ITENS[item].nome}!`);
    this.historia(j, 'criar', { k: m.k });
    if (item !== m.k) this.historia(j, 'criar', { k: item }); // etapa "Crie 3 paredes" pede obra_parede (nunca contava)
    this.avisarProg(j);
  }
  // Baú: cada baú tem o seu estoque (André 2026-11-27; antes todos guardavam as mesmas coisas, como no Quimera).
  // m = { acao: 'abrir' | 'guardar' | 'tirar' | 'organizar' | 'melhorar' | 'nome', i, p: id da peça, nome }
  // guardar: a pilha do lugar i da mochila vai para o baú; tirar: a pilha do lugar i do baú volta para a mochila.
  // m.n (André 2026-11-17): quantos da pilha passam (Tudo ou um número); sem n passa a pilha inteira
  bau(id, m) {
    const j = this.jogadores.get(id); if (!j || !m || j.morto || j.criando) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    const L = this.loteDe(j); if (!L) return;
    if (m.cla) return this.bauCla(j, L, m, aviso); // Baú do Clã (shared/cla.js)
    // qual baú: o que o app pediu (m.p) ou, sem ele (jogo leve, app antigo), o mais perto
    const perto = (o) => o.k === 'bau' && dist(o, j) <= LOTE.estacaoDist + 0.6 && semParede(this.lotes.values(), j, o);
    const peca = (m.p && L.pecas.find((o) => o.id === String(m.p) && perto(o))) || L.pecas.filter(perto).sort((a, b) => dist(a, j) - dist(b, j))[0];
    if (!peca) return aviso('Chegue perto do seu baú');
    arrumarBaus(L);
    const B = L.baus[peca.id];
    const p = j.prog, i = m.i | 0;
    if (m.acao === 'nome') { // renomear (André 2026-11-27: "para eu poder organizar por material"); vazio volta a "Baú"
      const n = nomeBauValido(m.nome);
      if (n) B.nome = n; else delete B.nome;
      this.avisarLote(L);
    }
    if (m.acao === 'guardar') {
      const o = p.mochila[i]; if (!o && !Array.isArray(m.lista)) return;
      // o.h do Tomo é a habilidade dele, não lugar rápido (André 2026-11-07: Tomo não entrava no baú)
      if (o && !Array.isArray(m.lista) && o.h && o.k !== 'tomo') return aviso('Tire o item do lugar rápido antes de guardar');
      // André 2026-11-25: n maior que a pilha puxa das pilhas iguais; lista = várias pilhas inteiras (os botões de tipo)
      let foi = 0;
      for (const x of Array.isArray(m.lista) ? [...new Set(m.lista.slice(0, 400))].filter((x) => Number.isInteger(x) && p.mochila[x] && !(p.mochila[x].h && p.mochila[x].k !== 'tomo')) : [i]) {
        const r = moverQtd(p.mochila, B.it, x, Array.isArray(m.lista) ? undefined : m.n); if (!r) break;
        p.mochila = r.de; B.it = r.para; foi += r.n;
      }
      if (!foi) return aviso('O baú está cheio');
    } else if (m.acao === 'tirar') {
      let foi = 0;
      for (const x of Array.isArray(m.lista) ? [...new Set(m.lista.slice(0, 400))].filter((x) => Number.isInteger(x) && B.it[x]) : [i]) {
        const r = moverQtd(B.it, p.mochila, x, Array.isArray(m.lista) ? undefined : m.n); if (!r) break;
        B.it = r.de; p.mochila = r.para; foi += r.n;
      }
      if (!foi) return aviso('Mochila cheia');
    } else if (m.acao === 'organizar') { // botão Organizar do baú (André 2026-11-07), igual ao da mochila
      B.it = organizar(B.it);
    } else if (m.acao === 'melhorar') { // André 2026-11-07: 40 → 60 → 80 lugares, os itens ficam dentro
      const nv = (B.nv | 0) + 1, custo = BAU.melhorar[nv];
      if (!custo) return aviso('O baú já está no tamanho máximo');
      const falta = Object.entries(custo).filter(([k, n]) => (k === 'ouro' ? p.ouro : contar(p.mochila, k)) < n).map(([k, n]) => `${n} ${k === 'ouro' ? 'de ouro' : nomeItem({ k })}`);
      if (falta.length) return aviso(`Para melhorar o baú falta: ${falta.join(', ')}`);
      for (const [k, n] of Object.entries(custo)) if (k === 'ouro') { p.ouro -= n; this.caixa(j, 'bau', -n); } else tirar(p.mochila, k, n);
      B.nv = nv;
      B.it = [...B.it, ...Array(Math.max(0, bauLugares(nv) - B.it.length)).fill(null)];
      aviso(`Baú melhorado: agora tem ${B.it.length} lugares`);
    } else if (m.acao !== 'abrir' && m.acao !== 'nome') return;
    if (m.acao !== 'nome') this.lotesMudados.add(L.def.id);
    const prox = BAU.melhorar[(B.nv | 0) + 1] || null; // o que custa o próximo tamanho (null = já é o maior)
    this.evento({ t: 'bau', para: id, itens: B.it, abrir: m.acao === 'abrir', slots: B.it.length, prox, proxSlots: prox ? bauLugares((B.nv | 0) + 1) : 0, p: peca.id, nome: B.nome || '',
      ...(prox ? { px: { ouro: prox.ouro | 0, temOuro: p.ouro | 0, itens: Object.entries(prox).filter(([k]) => k !== 'ouro').map(([k, n]) => ({ k, n, tem: contar(p.mochila, k) })) } } : {}) }); // px: ícones tenho/preciso
    if (m.acao !== 'abrir' && m.acao !== 'nome') this.avisarProg(j);
  }
  // Dormir na cama do meu terreno (igual ao Quimera, André 2026-11-07): só à noite no relógio da conta (19h às 5h) e sem
  // monstro a menos de CAMA.perigo m. Pula para as 6h30 (só para quem dormiu: o relógio é da conta) com vida, mana e
  // estamina cheias; o vigor ganha CAMA.vigor uma vez a cada CAMA.cada s. A cama já é onde você renasce.
  // encher o regador (André 2026-11-07): perto do poço da praça ou na beira de um lago (o botão "Encher" do Godot)
  encherRegador(id) {
    const j = this.jogadores.get(id); if (!j || j.morto) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (contar(j.prog.mochila, 'regador') < 1) return aviso('Você não tem regador');
    if (aguaRegador(j.prog) >= HORTA.agua) return aviso('O regador já está cheio');
    if (!pertoDeAgua(j.x, j.z)) return aviso('Chegue no poço da vila ou na beira de um lago');
    this.encher(j, 'Regador cheio');
  }
  encher(j, texto) {
    j.prog.agua = HORTA.agua;
    this.evento({ t: 'regador', para: j.id, agua: HORTA.agua, texto: `${texto}: dá ${HORTA.agua} regas` });
    this.avisarProg(j);
  }
  dormir(id) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.criando) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    const L = this.loteDe(j); if (!L) return aviso('Você ainda não tem cama');
    if (!L.pecas.some((o) => o.k === 'cama' && dist(o, j) <= LOTE.estacaoDist + 0.6 && semParede(this.lotes.values(), j, o))) return aviso('Chegue perto da sua cama');
    const agora = Date.now(), p = j.prog;
    const h = horaDoJogo(p.dia, agora), hh = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`;
    if (!ehNoite(h)) return aviso(`Só dá para dormir à noite (das ${DIA.noite}h às ${DIA.manha}h). Agora são ${hh}`);
    if (this.emCombate(j) || this.inimigos.some((e) => !e.morto && !e.treino && dist(e, j) < CAMA.perigo)) return aviso('Tem monstros por perto!');
    if (j.coleta) this.pararColeta(j);
    if (j.canal) this.cancelarCanal(j);
    this.cancelarVila(j, null);
    j.montado = null;
    p.dia = { h: DIA.acorda, t: agora };
    j.vida = j.vidaMax; j.mana = j.manaMax; j.sta = j.staMax; j.semFolego = false;
    let vigor = 0;
    const espera = CAMA.vigor > 0 ? camaVigorEm(p, agora) : 0; // André 2026-11-24: a cama não dá mais vigor (CAMA.vigor 0)
    if (CAMA.vigor > 0 && espera <= 0) { vigor = ganharVigor(p, CAMA.vigor, agora); p.camaT = agora; }
    this.evento({ t: 'dormiu', para: id, vigor: Math.round(vigor), espera: Math.ceil(espera) });
    this.historia(j, 'dormir'); // história: dormir uma noite na cama
    this.avisarProg(j);
  }
  // Fornalha ou fogão do meu terreno (2026-11-07). m = { acao: 'abrir' | 'por' | 'tirar', p: id da peça, lugar: 'comb' | 'ent' | 'sai', i }
  // por: a pilha do lugar i da mochila vai para o lugar (junta se for o mesmo item); tirar: o lugar volta para a mochila
  // fogão (André 2026-11-07, "que nem a fornalha"): no 'ent' vai o prato: m.r = prato, m.n = quantos; os ingredientes
  // saem da mochila para a panela e voltam se você tirar o que não cozinhou
  forno(id, m) {
    const j = this.jogadores.get(id); if (!j || !m || j.morto || j.criando) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if ((this.mapa.estacoes || []).some((E) => E.k === 'fornalha' && E.id === String(m.p))) return this.fornoPublico(j, m);
    if (String(m.p) === 'base_fornalha') { const E = this.fornalhaBasePerto?.(j); return E ? this.fornoDeTodos(j, m, E) : aviso('Chegue perto da fornalha da forja do clã'); } // a forja da base (Nv 4+): cada um com a sua carga
    const L = this.loteDe(j); if (!L) return aviso('Só dá para usar a fornalha e o fogão do seu terreno');
    const peca = L.pecas.find((o) => (o.k === 'fornalha' || o.k === 'fogao') && o.id === String(m.p));
    const fogao = !!peca && peca.k === 'fogao', C = fogao ? FOGAO : FORNALHA;
    if (!peca || dist(peca, j) > LOTE.estacaoDist + 0.6 || !semParede(this.lotes.values(), j, peca)) return aviso(peca && fogao ? 'Chegue perto do seu fogão' : 'Chegue perto da sua fornalha');
    if (!L.fornos) L.fornos = {};
    const F = L.fornos[peca.id] || (L.fornos[peca.id] = fornoVazio());
    if (avancarForno(F, Date.now(), C)) this.lotesMudados.add(L.def.id);
    const BC = this.bauNaMesa(j); // fornalha e fogão do terreno são mesas do clã
    if (!this.mexerForno(j, F, C, fogao, m, BC)) return;
    if (m.acao !== 'abrir') { this.lotesMudados.add(L.def.id); if (!fogao) this.avisarLote(L); } // avisa o terreno: o fogo da fornalha acende ou apaga
    this.evento({ t: 'forno', para: id, p: peca.id, tipo: peca.k, abrir: m.acao === 'abrir', ...this.dadosForno(F, C), ...this.matFornoInfo(j, C, fogao, BC) });
    if (m.acao !== 'abrir') { this.aplicarStatus(j); this.avisarProg(j); }
  }
  // forninho público da ferraria (André 2026-11-11): a mesma fornalha, mas cada jogador tem a sua carga (prog.fornosPub)
  fornoPublico(j, m) { return this.fornoDeTodos(j, m, this.mapa.estacoes.find((o) => o.id === String(m.p))); }
  // E: a estação (o forninho da ferraria ou a fornalha da forja da base do clã)
  fornoDeTodos(j, m, E) {
    const p = j.prog;
    if (dist(E, j) > LOTE.estacaoDist + 0.6) return this.evento({ t: 'aviso', para: j.id, texto: `Chegue perto do ${E.nome.toLowerCase()}` });
    if (!p.fornosPub || typeof p.fornosPub !== 'object') p.fornosPub = {};
    const F = p.fornosPub[E.id] = fornoValido(p.fornosPub[E.id]);
    avancarForno(F, Date.now(), FORNALHA);
    const BC = E.id === 'base_fornalha' ? this.bauNaMesa(j) : null; // a fornalha da forja do clã é mesa do clã; o forninho da vila não
    if (!this.mexerForno(j, F, FORNALHA, false, m, BC)) return;
    this.evento({ t: 'forno', para: j.id, p: E.id, tipo: 'fornalha', abrir: m.acao === 'abrir', ...this.dadosForno(F, FORNALHA), ...this.matFornoInfo(j, FORNALHA, false, BC) });
    if (m.acao !== 'abrir') { this.aplicarStatus(j); this.avisarProg(j); }
    if (E.id === 'base_fornalha') this.fogoForjaBase(j, F); // o fogo da forja do clã acende só trabalhando (André 2026-12-19)
  }
  // o fogo da fornalha da forja do clã (André 2026-12-19: "o fogo só acende quando ela estiver em trabalho", como a fornalha do
  // terreno): cada um tem a sua carga, então o fogo fica aceso até a carga que mais demora acabar (B.fogoForja, ms do servidor)
  fogoForjaBase(j, F) {
    const B = this.baseDe?.(j), D = B && this.basesDesenho?.[B.k]; if (!D?.forja) return;
    const agora = Date.now(), t = fornoLigadoAte(F, agora, FORNALHA) || 0, ate = Math.max(t, B.fogoForja > agora ? B.fogoForja : 0);
    if ((D.forja.fogo || 0) === ate) return;
    if (ate > 0) { B.fogoForja = ate; D.forja.fogo = ate; } else { delete B.fogoForja; delete D.forja.fogo; }
    this.avisarBases?.();
  }
  // pôr ou tirar da fornalha ou do fogão F (o do terreno ou o público); false = não mexeu (o aviso já foi)
  mexerForno(j, F, C, fogao, m, B = null) { // B: o Baú do Clã quando a mesa é do clã (André 2026-11-29): vale como mochila para pôr material e ingredientes
    const aviso = (texto) => this.evento({ t: 'aviso', para: j.id, texto });
    const p = j.prog, lugar = m.lugar;
    if (m.acao === 'por' && fogao && lugar === 'ent') {
      const R = C.receitas[m.r]; if (!R) return aviso('Esse prato não se faz no fogão');
      if (profNivel(p.prof.coz) < R.nivel && !this.livreHistoria(j, R.faz)) return aviso(`Precisa de Cozinheiro Nv ${R.nivel}`);
      const atual = F.ent;
      if (atual && atual.k !== R.faz) return aviso('Tire o prato que já está na panela antes');
      const cabe = (ITENS[R.faz].pilha || 20) - (atual ? atual.n : 0);
      if (cabe <= 0) return aviso('A panela já está cheia');
      let n = Math.min(cabe, Math.max(1, m.n | 0));
      for (const [k, q] of Object.entries(R.ing)) n = Math.min(n, Math.floor(this.matContar(j, k, B) / q));
      if (n <= 0) { const [k, q] = Object.entries(R.ing).find(([k, q]) => this.matContar(j, k, B) < q); return aviso(`Falta ${ITENS[k].nome} (${this.matContar(j, k, B)}/${q})`); }
      { const g = this.matGastar(j, Object.fromEntries(Object.entries(R.ing).map(([k, q]) => [k, q * n])), B); if (!g) return aviso('Falta ingrediente'); this.matConfirmar(j, B, g); }
      F.ent = { k: R.faz, n: (atual ? atual.n : 0) + n };
      if (!atual) F.prog = 0;
      aviso(`${n}x ${ITENS[R.faz].nome} na panela`);
    } else if (m.acao === 'por') {
      if (lugar !== 'comb' && lugar !== 'ent' && !(lugar === 'ent2' && !fogao)) return; // ent2: o 2º espaço de material, só na fornalha
      const doBau = m.cla === true && !!B, ia = doBau ? B.itens : p.mochila, ix = doBau ? Number(m.c) | 0 : m.i | 0; // m.cla: o material está no Baú do Clã (índice m.c)
      const o = ia[ix]; if (!o) return;
      if (o.h) return aviso('Tire o item do lugar rápido antes');
      if (lugar === 'comb' && !C.combustivel[o.k]) return aviso('Combustível é lenha ou carvão');
      if (lugar === 'ent2' && !Object.values(C.receitas).some((q) => q.ent2?.k === o.k)) return aviso('No 2º material vai o que a receita pede a mais: o aço leva 2 carvões');
      const R = lugar === 'ent' ? C.receitas[o.k] : null;
      if (lugar === 'ent' && !R) return aviso('A fornalha derrete minério de ferro ou de cobre, queima lenha em carvão e faz aço da barra de ferro (com carvão)');
      if (R && profNivel(p.prof.fer) < R.nivel && !this.livreHistoria(j, R.faz)) return aviso(`Precisa de Ferreiro Nv ${R.nivel}`);
      const atual = F[lugar];
      if (atual && atual.k !== o.k) return aviso('Tire o que já está lá antes');
      // m.n (André 2026-11-17): quantos da pilha vão (Tudo ou um número); sem n vai o que couber
      const quer = Number.isInteger(m.n) && m.n > 0 ? m.n : Infinity;
      const max = C.max || ITENS[o.k].pilha || 50, cabe = max - (atual ? atual.n : 0), n = Math.min(cabe, o.n | 0 || 1, quer);
      if (n <= 0) return aviso('Esse lugar já está cheio');
      F[lugar] = { k: o.k, n: (atual ? atual.n : 0) + n };
      if ((o.n | 0) > n) o.n -= n; else ia[ix] = null; // o que não coube fica na mochila (ou no Baú do Clã)
      if (doBau) { this.mexeuBau(B); this.enviarMatCla(j); }
      if (lugar === 'ent' && !atual) F.prog = 0;
    } else if (m.acao === 'tirar') {
      if (!['comb', 'ent', 'ent2', 'sai'].includes(lugar) || (lugar === 'ent2' && fogao)) return;
      const o = F[lugar]; if (!o) return;
      const prova = p.mochila.map((q) => (q ? { ...q } : null));
      if (fogao && lugar === 'ent') { // o que não cozinhou volta como ingredientes
        const R = C.receitas[o.k];
        if (R) { for (const [k, q] of Object.entries(R.ing)) if (!guardar(prova, { k, n: q * o.n })) return aviso('Mochila cheia'); }
        p.mochila = prova; F[lugar] = null;
      } else { // a fornalha guarda até 500 (André 2026-11-30): sai em pilhas do tamanho do item; o que não cabe fica na fornalha
        const P = ITENS[o.k].pilha || 50; let foi = 0;
        const alvo = Number.isInteger(m.n) && m.n > 0 ? Math.min(m.n, o.n) : o.n; // m.n (André 2026-12-01): quantos saem (o seletor de quantidade); sem n sai tudo
        while (foi < alvo) { const n = Math.min(P, alvo - foi); if (!guardar(prova, { ...o, n })) break; foi += n; }
        if (foi < alvo) foi += guardarQueCabe(prova, { ...o, n: Math.min(P, alvo - foi) });
        if (foi <= 0) return aviso('Mochila cheia');
        p.mochila = prova; F[lugar] = foi < o.n ? { k: o.k, n: o.n - foi } : null;
        if (foi < alvo) aviso(fogao ? `Mochila cheia: ficaram ${o.n - foi} na panela` : `Mochila cheia: ficaram ${o.n - foi} na fornalha`);
      }
      const saiu = F[lugar] ? o.n - F[lugar].n : o.n;
      if (lugar === 'ent' && !F.ent) F.prog = 0;
      if (lugar === 'sai') { // pontos da profissão e XP pelo que saiu (como criar na forja ou no fogão)
        const R = Object.values(C.receitas).find((r) => r.faz === o.k);
        if (R) { this.pontosProf(j, fogao ? 'coz' : 'fer', R.vigor * saiu); this.ganharXP(j, Math.max(1, Math.round(R.vigor * saiu))); }
        aviso(`Pegou ${ITENS[o.k].nome} x${saiu}`);
        this.historia(j, 'criar', { k: o.k, n: saiu });
      }
    } else if (m.acao !== 'abrir') return false;
    if (m.acao !== 'abrir') avancarForno(F, Date.now(), C);
    return true;
  }
  // o que o celular mostra (dur e fogoMax para as barrinhas andarem sozinhas até a próxima conta)
  dadosForno(F, C = FORNALHA) {
    const R = receitaForno(F, C), anda = fornoPodeSeguir(F, R, C) && (F.fogo > 0 || (F.comb && (!R.fogo || F.comb.k === R.fogo)));
    const c = (o) => (o ? { k: o.k, n: o.n } : null);
    return { comb: c(F.comb), ent: c(F.ent), ent2: c(F.ent2), sai: c(F.sai), fogo: r2(F.fogo), fogoK: F.fogoK, fogoMax: C.combustivel[F.fogoK] || 0,
      prog: r2(F.prog), dur: R ? R.dur : 0, faz: R ? R.faz : '', pede2: R?.ent2 && !(F.ent2 && F.ent2.k === R.ent2.k && F.ent2.n >= R.ent2.n) ? { k: R.ent2.k, n: R.ent2.n } : null, anda: !!anda, precisa: R && R.fogo && (!F.comb || F.comb.k !== R.fogo) && !(F.fogo > 0 && F.fogoK === R.fogo) ? R.fogo : '' };
  }
  // m = { acao: 'arar' | 'plantar' | 'regar' | 'colher' | 'tirar', c: 'i,j' (quadrado de 1 m), s: planta (no plantar) }
  horta(id, m) {
    const j = this.jogadores.get(id); if (!j || !m || typeof m.c !== 'string' || !/^-?\d{1,4},-?\d{1,4}$/.test(m.c)) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    const [ci, cj] = m.c.split(',').map(Number);
    const L = this.loteParaMexer(j, ci + 0.5, cj + 0.5, aviso); if (!L) return;
    const p = j.prog, agora = Date.now(), t = L.horta[m.c];
    const vigor = () => {
      const custo = HORTA.vigor * (1 - profBonus(p.prof.faz).menosVigor);
      if (!gastarVigor(p, custo)) { aviso('Sem vigor: ele volta sozinho com o tempo (cheio a cada 6 h)'); return false; }
      this.pontosProf(j, 'faz', HORTA.vigor);
      return true;
    };
    if (t) crescerPlanta(t, agora);
    if ((m.acao === 'arar' || m.acao === 'plantar') && this.loteTravado(L, aviso)) return;
    if (m.acao === 'arar') {
      if (t) return aviso('Essa terra já está arada');
      if (contar(p.mochila, 'enxada') < 1) return aviso('Precisa de enxada (crie no modo construção, aba Fazenda)');
      const motivo = motivoHorta(L, ci, cj, this.areaBase?.(L)); if (motivo) return aviso(motivo);
      if (!vigor()) return;
      L.horta[m.c] = { c: '', g: 0, w: 0, u: agora };
    } else if (m.acao === 'plantar') {
      const P = PLANTAS[m.s]; if (!P) return;
      if (!t) return aviso('Precisa arar a terra primeiro');
      if (t.c) return aviso('Já tem planta aqui');
      if (contar(p.mochila, 'semente_' + m.s) < 1) return aviso(`Você não tem semente de ${P.nome.toLowerCase()} (a Rosa vende)`);
      if (!vigor()) return;
      tirar(p.mochila, 'semente_' + m.s, 1);
      Object.assign(t, { c: m.s, g: 0, u: agora }); delete t.mi; delete t.mf;
      if (this.acelerarPlanta(j, t)) aviso(`Missão: pronta em ${HORTA.missaoSeg} s`); // shared/kit.js: só a quantidade que a missão pede
      this.historia(j, 'plantar', { k: m.s });
    } else if (m.acao === 'regar') {
      if (!t) return aviso('Precisa arar a terra primeiro');
      if (contar(p.mochila, 'regador') < 1) return aviso('Precisa de regador (crie perto de uma bancada, aba Fazenda)');
      if (t.w && agora < t.w + HORTA.rega * 3600000) return aviso('A terra ainda está molhada');
      if (aguaRegador(p) <= 0) return aviso('Regador sem água: encha no poço da vila ou na beira de um lago');
      if (!vigor()) return;
      t.w = agora; t.u = agora;
      p.agua = aguaRegador(p) - 1;
      if (p.agua === 0) aviso('O regador secou: encha no poço da vila ou na beira de um lago');
      this.historia(j, 'regar');
    } else if (m.acao === 'colher') {
      if (!t || !t.c) return aviso('Não tem nada plantado aqui');
      const P = PLANTAS[t.c];
      this.acelerarPlanta(j, t); // planta de antes que a missão usa: pronta agora (dentro da cota)
      if (fasePlanta(t.g / P.G) < 4) return aviso(`${P.nome} ainda não está madura` + (t.w && agora < t.w + HORTA.rega * 3600000 ? '' : ' (precisa de água!)'));
      const n = P.y[0] + Math.floor(Math.random() * (P.y[1] - P.y[0] + 1)) + (Math.random() < profBonus(p.prof.faz).extra ? 1 : 0);
      if (!guardar(p.mochila, { k: t.c, n })) return aviso('Mochila cheia');
      if (!vigor()) { tirar(p.mochila, t.c, n); return; }
      this.pontosProf(j, 'faz', P.semente / 2);
      this.evento({ t: 'colheu', para: id, c: m.c, nome: P.nome, n });
      if (p.nivel < NIVEL_MAX) this.ganharXP(j, 1);
      this.historia(j, 'colher', { k: t.c });
      Object.assign(t, { c: '', g: 0, u: agora }); delete t.mi; delete t.mf;
    } else if (m.acao === 'tirar') {
      if (!t) return;
      if (t.c) return aviso('Colha a planta antes de desfazer a terra');
      delete L.horta[m.c];
    } else return;
    this.avisarLote(L);
    this.avisarProg(j);
  }
  // Monstro caiu: cada herói que ganhou XP tira a sua sorte (ouro, poções, peça, Tomo de uma skill que ele já tem)
  soltarDrops(c, j) {
    this.caixa(j, null, 0, { abates: 1 }); // livro-caixa: abates por hora (shared/economia.js)
    if (c.bm && BOSSES_MUNDO[c.bm]?.dg) return; // chefe de dungeon: o baú da corrida (shared/corrida.js) é o prêmio
    if (c.bm) return this.dropBoss(c, j); // boss de mundo: catalisador garantido e a chance do Mítico
    const d = DROPS[c.tipo]; if (!d) return;
    const p = j.prog, ganhou = [];
    // filtro de coleta (André 2026-11-07): o que ele desmarcou na mochila fica no chão
    const por = (it) => { if (filtrado(p, it)) return; const q = guardarQueCabe(p.mochila, it); if (q) ganhou.push({ nome: nomeItem(it), r: it.r ?? -1, k: it.k, n: q }); if (q < (it.n || 1)) this.evento({ t: 'aviso', para: j.id, texto: `Mochila cheia! ${nomeItem(it)} ficou no chão` }); };
    // moral do recruta (MORAL.nova, André 2026-11-26: "a mesma queda que tem na XP tem na carne e no couro... senão vira
    // dinheiro infinito"): o ouro e a chance de cada item do bicho valem a moral dele, igual à XP (j.moXp, shared/cla.js)
    const mo = j.moXp ?? 1; // moral 0: sem ouro nem drop (moral do dia, regra-bot.js)
    const ouro = Math.round((d.ouro[0] + Math.floor(Math.random() * (d.ouro[1] - d.ouro[0] + 1))) * ECONOMIA.ouroMonstro * (1 + NIVEL_INIMIGO.ouro * Math.max(0, (c.nivel || 1) - 1)) * (1 + (bonusTitulo(p).ouro || 0)) * mo);
    if (ouro) { p.ouro += ouro; this.caixa(j, 'monstro', ouro); }
    // bicho muito abaixo do herói solta menos (DROP_NIVEL, André 2026-11-24): comum cai por degrau, valioso some
    const fc = fatorDropNivel(c.nivel, p.nivel, false, DROP_NIVEL) * mo, fv = fatorDropNivel(c.nivel, p.nivel, true, DROP_NIVEL) * mo;
    // cristal só na zona PvP (André 2026-12-03: "não dropar cristal do golem"): bicho que cai na área inicial não solta
    // cristal (Golem, chefe e Warrok dos campos da safe); fora dela, igual a antes (dados.js MINAS_PVP.raroSoPvp)
    const semCristal = naZonaInicial(c.x, c.z);
    for (const [k, [ch, n]] of Object.entries(d.mat || {})) if (!(semCristal && MINAS_PVP.raroSoPvp.includes(k)) && Math.random() < ch * (DROP_NIVEL.valiosos.includes(k) ? fv : fc)) por({ k, n });
    if (Math.random() < d.pocao * fc) por({ k: 'pocao', n: 1 });
    if (Math.random() < d.mana * fc) por({ k: 'pocao_mana', n: 1 });
    if (Math.random() < d.equip * fv) {
      // chefe e Warrok que nascem no campo de caça a toda hora: Rara 25% (DROPS raridadeCampo, André 2026-11-27); o chefe
      // da história e o elite da Guilda (hc), a sala da caverna e a emboscada (sem sp.caca) seguem com a Rara garantida
      const rar = d.raridadeCampo && c.sp?.caca != null && !c.hc ? d.raridadeCampo : d.raridade;
      let s = Math.random(), r = 0;
      while (r < rar.length - 1 && s >= rar[r]) s -= rar[r++];
      const pecas = Object.keys(ITENS).filter(ehEquip);
      por({ k: pecas[Math.floor(Math.random() * pecas.length)], r });
    }
    if (!j.bot && Math.random() < LORE.drop.monstro * fv) this.loreDrop(j, por); // roupa de Lore (André 2026-12-16: 1%)
    if (Math.random() < d.tomo * fv) { // Tomo de um nível que a skill ainda vai precisar (do VI ao X)
      // André 2026-11-07: antes caía só o próximo nível, então quem estava no Nv 5 só via Tomo VI.
      // Agora metade das vezes cai o próximo que a skill precisa e na outra metade um dos seguintes (até o X)
      const sk = Object.keys(HABS).filter((k) => HABS[k].tomo && HABS[k].libera <= p.nivel && (p.habs[k]?.nv || 1) < SKILL_MAX);
      if (sk.length) {
        const h = sk[Math.floor(Math.random() * sk.length)], de = Math.max(NIVEL_SEM_TOMO + 1, (p.habs[h]?.nv || 1) + 1);
        const nv = de < SKILL_MAX && Math.random() >= 0.5 ? de + 1 + Math.floor(Math.random() * (SKILL_MAX - de)) : de;
        por({ k: 'tomo', h, nv, n: 1 });
      }
    }
    this.evento({ t: 'drop', para: j.id, x: r2(c.x), z: r2(c.z), ouro, itens: ganhou }); // sem boss: só o boss de mundo (dropBoss) abre a janelinha de despojos (André 2026-12-01)
    this.avisarProg(j);
  }

  // No chão pula; no ar, o segundo pulo é um mortal para a frente
  // Botão Falar: o NPC mais perto responde conforme a função dele (cura, missão, habilidades, dica, loja)
  // m (opcional, menu do NPC no app): { npc: id de quem tocou, conversa: true = só a próxima fala, sem a função }
  falar(id, m) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.criando) return;
    let npc = null, md = 3.2;
    // NPC que só aparece depois de uma missão (o Kael em Aurora) ou some depois dela (a Elara muda para o Paço: ate)
    const ve = (n) => (!n.depois || npcApareceu(j.prog, n.depois)) && (!n.ate || !npcApareceu(j.prog, n.ate));
    for (const n of this.mapa.npcs || []) { const d = dist(n, j); if (d < md && ve(n)) { md = d; npc = n; } }
    let quem = m && typeof m === 'object' && typeof m.npc === 'string' ? (this.mapa.npcs || []).find((n) => n.id === m.npc) : null;
    // os NPCs da Casa do Comércio das cidades (André 2026-12-21) não estão no mapa: o app manda o id do ponto de conversa
    // (ofi_<cidade>#o<n>:<funcao>) e vale o dessa função mais perto, de qualquer cidade, com a mesma conversa dos de antes
    const fo = typeof m?.npc === 'string' && m.npc.startsWith('ofi_') ? m.npc.slice(m.npc.lastIndexOf(':') + 1) : '';
    if (!quem && NPC_COMERCIO[fo]) {
      const o = this.oficioCidadePerto?.(j.x, j.z, fo, FALAR_JANELA);
      if (!o) return void this.evento({ t: 'aviso', para: j.id, texto: 'Chegue mais perto' });
      quem = { ...NPC_COMERCIO[o.f], id: m.npc, x: o.x, z: o.z };
    }
    // Botão da janela do NPC (o app diz quem): vale até FALAR_JANELA m. O app abre a janela a até 4 m (o Ir da missão,
    // missao_ativa.gd PERTO_NPC) e só fecha a 4,5 m; antes o servidor só ouvia a 3,2 m e o toque em "Missão" não fazia
    // nada, ou caía em outro NPC mais perto (robô das missões, André 2026-11-12: "às vezes tem que clicar 3 vezes").
    if (quem) {
      if (!ve(quem)) return;
      if (dist(quem, j) >= FALAR_JANELA) return void this.evento({ t: 'aviso', para: j.id, texto: `Chegue mais perto de ${quem.nome.split(',')[0]}` });
      npc = quem;
    }
    if (!npc) return;
    const diga = (texto, extra = {}) => this.evento({ t: 'fala', para: j.id, npc: npc.id, texto, ...extra });
    const proxima = () => npc.falas[(j.falas[npc.id] = (j.falas[npc.id] ?? -1) + 1) % npc.falas.length];
    if (m?.conversa) return diga(proxima());
    if (this.falaHistoria(j, npc, diga, m?.missao === true)) return; // missão principal primeiro (André 2026-11-10; m.missao: tocou em "Missão")
    if (npc.funcao === 'cura') {
      if (j.vida >= j.vidaMax && j.mana >= j.manaMax) return diga('Você está inteiro. Volte quando precisar.');
      const n = j.vidaMax - j.vida; j.vida = j.vidaMax; j.mana = j.manaMax;
      if (n > 0) this.evento({ t: 'cura', alvo: j.id, n });
      return diga('Pronto, novinho em folha. Vá com cuidado lá fora.');
    }
    if (npc.funcao === 'missao' && !MISSOES_LIGA.aldo) return diga('Por ora não tenho serviço pra ninguém. Vá caçar e volte mais forte.'); // missões desligadas (André 2026-11-27)
    if (npc.funcao === 'missao') {
      const M = MISSOES[npc.missao], m = j.missoes[npc.missao];
      if (!m) { j.missoes[npc.missao] = { n: 0, entregue: false }; this.evento({ t: 'aviso', para: j.id, texto: 'Missão nova: ' + M.nome }); return diga(M.pedido); }
      if (m.entregue) return diga(M.depois);
      if (m.n >= M.total) { m.entregue = true; this.evento({ t: 'aviso', para: j.id, texto: 'Missão cumprida: ' + M.nome }); return diga(M.pronto); }
      return diga(M.andamento.replace('{faltam}', M.total - m.n));
    }
    if (npc.funcao === 'habilidades') return diga(npc.falas[0], { abrir: 'habilidades' });
    if (npc.funcao === 'passe') { // Gaspar: o app abre a janela dele com o botão de fazer o passe
      const D = this.dungeon?.def, rec = D ? Object.entries(D.passe).map(([k, n]) => `${n} ${ITENS[k].nome}`).join(', ') : '';
      return diga(`Um passe sai por ${rec}. Tem o material? Eu faço na hora.`, { abrir: 'passe' });
    }
    if (npc.funcao === 'alquimia') return diga('Traga catalisadores fracos e ouro, que eu faço um mais forte. Até o Lendário.', { abrir: 'alquimia' });
    if (npc.funcao === 'loja') return diga('Dá uma olhada no que eu tenho. E se quiser vender algo, eu compro.', { abrir: 'loja' });
    if (npc.funcao === 'resetar') return diga(npc.falas[0] + ` Custa ${this.custoReset(j)} de ouro.`, { abrir: 'resetar', custo: this.custoReset(j) });
    if (npc.funcao === 'leilao') { diga(npc.falas[0], { abrir: 'leilao' }); return this.leilaoMsg(id, { acao: 'ver' }); } // Otávio: a Casa do Comércio
    diga(proxima());
  }
  // Inimigo caiu: conta para quem está numa missão contra a horda dele (vale para todos do grupo)
  contarMissao(c) {
    const horda = TIPOS_INIMIGO[c.tipo]?.horda;
    for (const j of this.jogadores.values()) for (const [k, m] of Object.entries(j.missoes)) {
      const M = MISSOES[k]; if (M.horda !== horda || m.entregue || m.n >= M.total) continue;
      m.n++;
      this.evento({ t: 'aviso', para: j.id, texto: m.n >= M.total ? `${M.horda}: ${m.n}/${M.total}. Volte à vila!` : `${M.horda}: ${m.n}/${M.total}` });
    }
  }
  pular(id) {
    const j = this.jogadores.get(id);
    if (j?.coleta) this.pararColeta(j);
    if (j?.pesca) this.pararPesca(j, 'Você recolheu a linha');
    if (j?.canal) this.cancelarCanal(j);
    this.cancelarVila(j);
    if (j?.esc) { if (!j.esc.clip) this.soltar(j); return; } // na parede: solta
    if (!j || j.morto || j.criando || j.trava > 0 || j.arrancada) return;
    if (j.chao) { j.vy = MOVIMENTO.pulo; j.chao = false; j.pulos = 1; j.puloT = 0; j.pouso = 0; }
    else if (j.pulos < 2 && this.gastarEstamina(j, ESTAMINA.mortal)) { j.vy = Math.max(j.vy, MOVIMENTO.pulo * 0.9); j.pulos = 2; j.mortal = DURACAO.mortal; }
  }
  // Rolamento no chão: nenhum golpe pega durante a maior parte dele
  rolar(id) {
    const j = this.jogadores.get(id);
    if (j?.coleta) this.pararColeta(j);
    if (j?.pesca) this.pararPesca(j, 'Você recolheu a linha');
    if (j?.canal) this.cancelarCanal(j);
    this.cancelarVila(j);
    if (!j || j.morto || j.criando || j.esc || j.trava > 0 || !j.chao || j.arrancada || (j.cds.rolar || 0) > this.tempo) return;
    if (!this.gastarEstamina(j, ESTAMINA.rolar)) return;
    j.cds.rolar = this.tempo + HEROI.rolarCd; j.montado = null;
    const { mx, mz } = j.entrada;
    if (Math.hypot(mx, mz) > 0.1) j.ry = Math.atan2(mx, mz);
    const d = this.tocar(j, A.roll, 1.25);
    this.empurrar(j, 4.2, d);
    j.defesa = 1;
    this.depois(d * 0.7, () => { j.defesa = 0; });
  }
  // Arrancada reta para onde o jogador aponta (no ar, uma por pulo). Nenhum golpe pega durante ela.
  dash(id) {
    const j = this.jogadores.get(id);
    if (j?.coleta) this.pararColeta(j);
    if (j?.pesca) this.pararPesca(j, 'Você recolheu a linha');
    if (j?.canal) this.cancelarCanal(j);
    this.cancelarVila(j);
    if (!j || j.morto || j.criando || j.esc || j.trava > 0 || j.arrancada || (j.cds.dash || 0) > this.tempo || (!j.chao && j.arrancadaNoAr)) return;
    if (!this.gastarEstamina(j, ESTAMINA.dash)) return;
    j.cds.dash = this.tempo + MOVIMENTO.dashCd; j.montado = null;
    const { mx, mz } = j.entrada;
    if (Math.hypot(mx, mz) > 0.1) j.ry = Math.atan2(mx, mz);
    if (j.chao && this.correrNaParede(j)) return; // dash contra a rocha: corre pela parede
    j.arrancada = { t: MOVIMENTO.dashTempo, dx: Math.sin(j.ry), dz: Math.cos(j.ry) };
    j.mortal = 0; j.pouso = 0;
    if (!j.chao) { j.vy = Math.max(0, j.vy); j.arrancadaNoAr = true; }
    this.evento({ t: 'dash', id: j.id, de: j.id });
  }

  // ---------- combate ----------
  efeitoHabilidade(j, h) {
    if (j.morto) return;
    if (h.proj?.leque) { // vários tiros abertos em leque, o do meio no alvo
      const alvo = this.maisPerto(j); if (alvo) this.virarPara(j, alvo);
      const n = h.proj.leque;
      for (let k = 0; k < n; k++) this.lancar(j, h, null, (k - (n - 1) / 2) * 0.28);
    } else if (h.proj) this.lancar(j, h, this.maisPerto(j));
    else if (h.linha) { // trilha de explosões saindo da espada para a frente
      const L = h.linha, ry = j.ry, x0 = j.x, z0 = j.z, atingidos = new Set();
      this.evento({ t: 'fenda', x: r2(x0), z: r2(z0), ry: r2(ry), comp: L.comp, passos: L.passos, larg: L.larg });
      for (let k = 0; k < L.passos; k++) this.depois(k * 0.07, () => {
        const d = 1.2 + (L.comp - 1.2) * k / (L.passos - 1), p = { x: x0 + Math.sin(ry) * d, z: z0 + Math.cos(ry) * d };
        for (const o of this.inimigosDe(j)) if (!atingidos.has(o) && dist(o, p) < L.larg) { atingidos.add(o); this.ferir(o, L.dmg, j); }
      });
    } else if (h.raios) { // raios do céu nos inimigos mais perto (ou à frente, se não houver)
      const alvos = this.inimigosDe(j).filter((o) => dist(o, j) < h.raios.alcance).sort((a, b) => dist(a, j) - dist(b, j)).slice(0, h.raios.n);
      if (!alvos.length) { const p = this.aFrente(j, 5); this.evento({ t: 'raio', x: r2(p.x), z: r2(p.z) }); }
      alvos.forEach((o, k) => this.depois(k * 0.12, () => { this.evento({ t: 'raio', x: r2(o.x), z: r2(o.z) }); this.ferir(o, h.raios.dmg, j, h); }));
    }
    else if (h.curaPct) { // Cura da Floresta: % da vida máxima; quem estiver perto recebe um pouco
      const n = Math.min(Math.round(j.vidaMax * h.curaPct), j.vidaMax - j.vida); j.vida += n;
      this.evento({ t: 'cura', alvo: j.id, n });
      if (h.grupo) for (const o of this.jogadores.values()) {
        if (o === j || o.morto || o.criando || dist(o, j) > h.grupo.r) continue;
        const m = Math.min(Math.round(o.vidaMax * h.grupo.pct), o.vidaMax - o.vida); o.vida += m;
        if (m > 0) this.evento({ t: 'cura', alvo: o.id, n: m });
      }
      this.evento({ t: 'anel', x: r2(j.x), z: r2(j.z), r: h.grupo?.r || 1.6, cor: 0x9be08f, dur: 0.9 });
    } else if (h.escudo) {
      j.escudo = { n: h.escudo.absorve, ate: this.tempo + h.escudo.dur };
      this.evento({ t: 'escudo', id: j.id, n: j.escudo.n, dur: h.escudo.dur });
    } else if (h.cura) {
      const c = curaDe(h, j.vidaMax, j.prog?.atr?.int); // André 2026-11-24: 15% da vida máx. + 3 por Int (mín. 38)
      const n = Math.min(c, j.vidaMax - j.vida); j.vida += n;
      this.evento({ t: 'cura', alvo: j.id, n });
      // André 2026-11-09: a cura passa para quem é do time e está perto, mais fraca (h.time da cura)
      if (h.time && j.time) for (const k of j.time.membros) {
        const o = this.jogadores.get(k); if (!o || o === j || o.morto || dist(o, j) > (h.timeR || 8)) continue;
        const q = Math.min(Math.round(c * h.time), o.vidaMax - o.vida); o.vida += q;
        if (q > 0) this.evento({ t: 'cura', alvo: o.id, n: q });
      }
      this.evento({ t: 'anel', x: j.x, z: j.z, r: h.time && j.time ? (h.timeR || 8) : 1.6, cor: 0x9be08f, dur: 0.8 });
    } else if (h.campo) {
      const a = this.maisPertoVisivel(j, 16); // nada de campo atrás da pedra ou dentro dela (André 2026-11-21)
      const p = a ? { x: a.x, z: a.z } : this.pontoVisivel(j, this.aFrente(j, 5));
      this.campos.push({ ...p, ...h.campo, dono: j, vida: h.campo.dur, tique: 0 });
      this.evento({ t: 'campo', x: r2(p.x), z: r2(p.z), r: h.campo.r, dur: h.campo.dur });
    } else if (h.chuva) {
      const a = this.maisPertoVisivel(j, 22);
      const p = a ? { x: a.x, z: a.z } : this.pontoVisivel(j, this.aFrente(j, 8));
      this.evento({ t: 'chuva', x: r2(p.x), z: r2(p.z), r: h.chuva.r, ondas: h.chuva.ondas });
      for (let k = 0; k < h.chuva.ondas; k++) this.depois(0.25 + k * 0.22, () => {
        for (const o of this.inimigosDe(j)) if (dist(o, p) < h.chuva.r && this.visaoLivre({ x: p.x, y: o.y ?? 0, z: p.z }, o, j)) this.ferir(o, h.chuva.dmg, j, h);
      });
    } else if (h.dmg) this.corpoACorpo(j, h);
  }
  corpoACorpo(c, h) {
    for (const o of this.inimigosDe(c)) {
      const d = dist(o, c);
      if (Math.abs((o.y || 0) - (c.y || 0)) > 1.6) continue; // em cima da pedra o golpe não alcança quem está embaixo
      const acerta = h.area ? d < h.area : d < h.alcance && Math.abs(angDif(Math.atan2(o.x - c.x, o.z - c.z), c.ry)) < h.arco / 2;
      if (!acerta) continue;
      this.ferir(o, h.dmg, c, h);
      if (h.impacto) this.evento({ t: 'impacto', x: r2(o.x), z: r2(o.z), ry: r2(c.ry), fx: h.chave });
      const emp = h.empurra || 1.2;
      if (h.area && d > 0 && !o.treino && !o.veicAlvo) { o.x += (o.x - c.x) / d * emp; o.z += (o.z - c.z) / d * emp; this.colidir(o); }
    }
    if (h.area && c.tipo === 'jogador') this.evento({ t: 'explosao', x: r2(c.x), z: r2(c.z), r: h.area, fx: h.chave });
  }
  // Vórtice: arrasta para perto quem estiver em volta; a explosão vem depois (efeitoHabilidade)
  puxar(j, h) {
    if (j.morto) return;
    this.evento({ t: 'vortice', x: r2(j.x), z: r2(j.z), r: h.puxa.r });
    for (const o of this.inimigosDe(j)) {
      const d = dist(o, j); if (d > h.puxa.r || d < 1.3) continue;
      const t = 0.45, m = d - 1.1; o.dash = { vx: (j.x - o.x) / d * m / t, vz: (j.z - o.z) / d * m / t, t };
    }
  }
  lancar(c, h, alvo, giro = 0) {
    const f = this.aFrente(c, 0.6);
    const de = { x: f.x, y: (c.y || 0) + (h.proj.estilo === 'corte' ? 1 : 1.35), z: f.z };
    let dx = Math.sin(c.ry + giro), dy = 0, dz = Math.cos(c.ry + giro);
    if (alvo) { dx = alvo.x - de.x; dy = (alvo.y || 0) + 1.1 - de.y; dz = alvo.z - de.z; const n = Math.hypot(dx, dy, dz) || 1; dx /= n; dy /= n; dz /= n; }
    const p = { id: this.proxId++, ...de, dx, dy, dz, h, dono: c, vida: h.proj.vida || 2.2, acertou: new Set() };
    this.projeteis.push(p);
    this.evento({ t: 'proj', id: p.id, x: r2(de.x), y: de.y, z: r2(de.z), dx: r2(dx), dy: r2(dy), dz: r2(dz), ...h.proj });
  }
  // h: a habilidade que acertou (skills do Quimera trazem crítico e efeitos: atordoa, congela, lento, vulnerável)
  ferir(alvo, n, de, h = null) {
    if (alvo.morto || alvo.arrancada || alvo.criando || alvo.voando) return; // voando: boss no ar (skill 'voo' ou 'sumir')
    if (alvo.veicAlvo) return this.ferirVeiculo(alvo, n, de, h); // carrinho ou mercante mirado: dano no veículo (shared/transporte.js)
    if (alvo.tipo === 'jogador' && alvo.cenaAte > this.tempo) return; // vendo uma cena da história (cena())
    if (this.entrando(alvo)) return; // ainda carregando o jogo (ENTRADA_SEGURA)
    // Arena PvP (André 2026-11-21, shared/arena.js): dentro da partida só os dois times se acertam (nada de guerra nem
    // duelo); quem está na arena e quem está fora não se ferem
    const arena = alvo.tipo === 'jogador' && de?.tipo === 'jogador' && this.rivaisArena(alvo, de);
    if (!arena && alvo.tipo === 'jogador' && de?.tipo === 'jogador' && (alvo.pvp || de.pvp)) return;
    const guerra = !arena && alvo.tipo === 'jogador' && de?.tipo === 'jogador' && this.emGuerra(de, alvo, true); // Chama x Geada (shared/guerra.js): de verdade, sem o "ninguém morre" do duelo (quem bate pode estar protegido: bater acaba com a proteção)
    if (guerra && de.semGuerraAte > this.tempo) return; // voltou da queda longe de onde caiu: o teleporte não vale ponto (Presidente 2026-11-19)
    const duelo = alvo.tipo === 'jogador' && de?.tipo === 'jogador' && !guerra && !arena; // jogador em jogador: só no duelo (shared/duelo.js) ou na guerra
    if (duelo && !this.duelando(alvo, de)) return;
    if (guerra) {
      alvo.pvpDe = de.id; alvo.pvpT = this.tempo; de.pvpAlvo = alvo.id; de.pvpT = this.tempo;
      // André 2026-11-21: atacar acaba com a proteção da queda; apanhar montado derruba do lobo (GUERRA.montaria s sem montar)
      if (this.protegido(de)) { de.protGuerraAte = 0; if (!de.bot) this.evento({ t: 'aviso', para: de.id, texto: 'Você atacou: acabou a proteção' }); }
      if (alvo.montado) { alvo.montado = null; if (!alvo.bot) this.evento({ t: 'aviso', para: alvo.id, texto: 'Você caiu da montaria!' }); }
    }
    if (de?.tipo === 'jogador' && alvo.tipo !== 'jogador' && this.mobFechadoPara(alvo, de)) return; // monstro de região fechada: a névoa protege (André 2026-11-11)
    let crit = false;
    if (h?.q && de?.st) { n *= 0.85 + Math.random() * 0.3; if (Math.random() < de.st.critico) { n = n * 2 + (de.st.danoCritico || 0); crit = true; } } // como no Quimera: ±15% e crítico ×2 (+ dano crítico do equipamento, André 2026-11-17)
    if (alvo.vuln && alvo.vuln.ate > this.tempo) n *= 1 + alvo.vuln.k;
    // diferença de nível (Quimera): monstro x herói nos dois sentidos; o espantalho de treino fica de fora
    const nvM = de && de.tipo !== 'jogador' && alvo.tipo === 'jogador' && de.nivel ? de.nivel : 0;
    if (nvM) n *= danoMonstroNivel(nvM, alvo.prog?.nivel, NIVEL_INIMIGO);
    if (de?.tipo === 'jogador' && alvo.tipo !== 'jogador' && !alvo.treino && alvo.nivel) n *= golpeHeroiNivel(alvo.nivel, de.prog?.nivel, NIVEL_INIMIGO);
    if (alvo.sp?.missao) this.provocouMissao(alvo, de); // Escolta do Clã: o monstro que o líder acerta vai nele por um tempo
    if (alvo.st) n *= 1 - (nvM ? reducaoContra(alvo.st.defesa, nvM, NIVEL_INIMIGO) : alvo.st.reducao); // defesa do herói (contra monstro: cai com o nível dele)
    if (alvo.defesa > 0) n *= 1 - alvo.defesa;
    n = Math.max(1, Math.round(n));
    if (nvM) n = Math.max(1, Math.min(n, Math.round(alvo.vidaMax * tetoMonstroNivel(nvM, alvo.prog?.nivel, de.tipo === 'chefe' || !!TIPOS_INIMIGO[de.tipo]?.chefe || !!de.bm, NIVEL_INIMIGO))));
    if (nvM && alvo.prog?.ct && !alvo.bot) { // combate de teste (COMBATE_TESTE): golpe de monstro gasta o equipamento aos poucos
      const q = desgasteGolpe(alvo.prog);
      if (q) { this.aplicarStatus(alvo); this.avisarProg(alvo); if (q.length) this.evento({ t: 'aviso', para: alvo.id, texto: `Quebrou: ${q.join(', ')}. Leve ao Tomás para consertar.` }); }
    }
    if (alvo.escudo && alvo.escudo.ate > this.tempo) { // Escudo Arcano segura primeiro
      const seg = Math.min(alvo.escudo.n, n); alvo.escudo.n -= seg; n -= seg;
      if (alvo.escudo.n <= 0) { alvo.escudo = null; this.evento({ t: 'escudo', id: alvo.id, n: 0, dur: 0 }); }
      if (n <= 0) { this.evento({ t: 'dano', alvo: alvo.id, n: 0, escudo: true }); return; }
    }
    if (de?.tipo === 'jogador' && de.contraAte > this.tempo && alvo.tipo !== 'jogador') { // contra-ataque depois da esquiva
      n = Math.round(n * COMBATE_INIMIGO.contraK); crit = true; de.contraAte = 0;
    }
    if (alvo.treino) return this.ferirTreino(alvo, n, crit, de, h);
    if (alvo.tipo === 'jogador' && alvo.veiculo === 'carrinho') n = this.golpeNoCarrinho(alvo, n); // Quimera: o carrinho apanha por você
    if (alvo.cr) this.danoCorrida(alvo, de, Math.min(n, alvo.vida)); // janela de DPS da dungeon (shared/corrida.js)
    alvo.vida = Math.max(0, alvo.vida - n);
    if (alvo.bot && de && de.tipo !== 'jogador') alvo.golpeDe = golpeDe(de); // NPC: quem bateu por último (aprender com a morte)
    if (de?.tipo === 'jogador' && !de.bot && alvo.tipo !== 'jogador') de.bateuEm = { id: alvo.id, t: this.tempo }; // o alvo dele: "foca no meu alvo" do NPC do time (shared/amiga.js alvoAmiga)
    if (alvo.hc && CHEFES_HISTORIA[alvo.hc]?.foge && alvo.vida <= alvo.vidaMax * CHEFES_HISTORIA[alvo.hc].foge) { // duelo que para no meio
      if (de?.tipo === 'jogador') (alvo.atacantes ||= new Set()).add(de.id);
      return this.fugirChefe(alvo);
    }
    if (alvo.tipo === 'jogador') { alvo.combateAte = this.tempo + ESTAMINA.combate; alvo.lutouT = this.tempo; if (alvo.coleta) this.pararColeta(alvo, 'Atacado! A coleta parou'); this.cancelarVila(alvo, 'Atacado! A volta para a vila parou'); }
    if (de?.tipo === 'jogador') { de.combateAte = this.tempo + ESTAMINA.combate; de.lutouT = this.tempo; } // lutouT: time só ganha XP de quem lutou nos últimos TIME.combate s
    this.evento(crit ? { t: 'dano', alvo: alvo.id, n, crit: true } : h?.dot ? { t: 'dano', alvo: alvo.id, n, dot: h.dot } : { t: 'dano', alvo: alvo.id, n });
    if (arena) { if (!this.golpeArena(alvo, de, h) && !(alvo.trava > 0) && !alvo.esc) this.tocar(alvo, A.hit, 1.4); return; } // arena: cai e levanta na base (shared/arena.js)
    if (duelo) { if (!this.golpeDuelo(alvo, de)) { if (h) this.efeitoDuelo(alvo, h); if (!(alvo.trava > 0) && !alvo.esc) this.tocar(alvo, A.hit, 1.4); } return; } // duelo: ninguém morre (para em DUELO.fim)
    if (alvo.tipo !== 'jogador' && de?.tipo === 'jogador') (alvo.atacantes ||= new Set()).add(de.id);
    const ehChefe = alvo.tipo === 'chefe' || !!TIPOS_INIMIGO[alvo.tipo]?.chefe || !!alvo.bm; // fora do if: o golpe final também usa
    if (h && alvo.tipo !== 'jogador' && alvo.vida > 0) {
      const ate = (s) => this.tempo + s * (ehChefe ? 0.5 : 1); // chefe sofre metade
      if (h.atordoa) { alvo.parado = Math.max(alvo.parado || 0, ate(h.atordoa)); alvo.ef = 'atordoado'; }
      if (h.congela) { alvo.parado = Math.max(alvo.parado || 0, ate(h.congela)); alvo.ef = 'congelado'; }
      const meio = ehChefe ? 0.5 : 1; // no chefe lentidão e Quebrado valem metade
      if (h.lento) alvo.lento = { k: h.lento.k * meio, ate: this.tempo + h.lento.dur };
      if (h.vulneravel) alvo.vuln = { k: h.vulneravel.k * meio, ate: this.tempo + h.vulneravel.dur };
      if (h.atordoa || h.congela) { alvo.trava = 0; alvo.acao = null; }
    }
    let firme = false;
    if (alvo.tipo !== 'jogador' && alvo.vida > 0) { // resistência: muitos golpes seguidos e o monstro aguenta e revida
      const CI = COMBATE_INIMIGO;
      if (this.tempo - (alvo.golpeT || -9) > CI.firmeJanela) alvo.golpes = 0;
      alvo.golpeT = this.tempo; alvo.golpes = (alvo.golpes || 0) + 1;
      if (alvo.golpes >= (CI.firmeGolpes[alvo.tipo] ?? 6) && !(alvo.firmeAte > this.tempo) && !(alvo.parado > this.tempo)) {
        alvo.firmeAte = this.tempo + CI.firmeDur; alvo.golpes = 0; alvo.ataqueCd = Math.min(alvo.ataqueCd, 0.25);
        this.evento({ t: 'firme', id: alvo.id, dur: CI.firmeDur });
      }
      firme = alvo.firmeAte > this.tempo;
    }
    if (alvo.vida <= 0) {
      this.morrer(alvo, de);
      if (alvo.tipo !== 'jogador' && de && !ehChefe) { // o golpe final joga o corpo para trás
        const d = Math.hypot(alvo.x - de.x, alvo.z - de.z) || 1, t = 0.35, m = COMBATE_INIMIGO.voaMorte;
        alvo.dash = { vx: (alvo.x - de.x) / d * m / t, vz: (alvo.z - de.z) / d * m / t, t };
      }
    } else if (firme) { /* firme: aguenta o golpe sem parar o que está fazendo */ }
    else if (alvo.parado > this.tempo) { /* atordoado ou congelado: nem reage */ }
    else if (h?.dot) { /* sangramento, veneno ou queimadura: só o número */ }
    else if (alvo.bm) { /* boss de mundo não para o que faz quando apanha */ }
    else if (alvo.defesa <= 0 && !alvo.esc && (alvo.trava <= 0 || alvo.tipo !== 'jogador')) this.tocar(alvo, A.hit, 1.4);
  }
  // espantalho de treino: mostra o dano e balança, mas nunca morre (a vida acabou, volta cheia na hora);
  // sem XP, sem item, sem missão e sem "firme". Congelar, atordoar, lentidão e Quebrado pegam (para testar).
  ferirTreino(alvo, n, crit, de, h) {
    if (de?.tipo === 'jogador') this.historia(de, 'treino', { skill: !!h?.q }); // história: golpes e skill no espantalho
    alvo.vida -= n;
    if (alvo.vida <= 0) alvo.vida = alvo.vidaMax;
    alvo.golpeT = this.tempo;
    if (de?.tipo === 'jogador') de.combateAte = this.tempo + ESTAMINA.combate;
    this.evento(crit ? { t: 'dano', alvo: alvo.id, n, crit: true } : { t: 'dano', alvo: alvo.id, n });
    if (h) {
      if (h.atordoa) { alvo.parado = Math.max(alvo.parado || 0, this.tempo + h.atordoa); alvo.ef = 'atordoado'; }
      if (h.congela) { alvo.parado = Math.max(alvo.parado || 0, this.tempo + h.congela); alvo.ef = 'congelado'; }
      if (h.lento) alvo.lento = { k: h.lento.k, ate: this.tempo + h.lento.dur };
      if (h.vulneravel) alvo.vuln = { k: h.vulneravel.k, ate: this.tempo + h.vulneravel.dur };
    }
    if (!(alvo.parado > this.tempo)) this.tocar(alvo, A.hit, 1.4);
  }
  morrer(c, de = null) { // de: quem deu o golpe final (null: queda, afogado...)
    if (c.coleta) this.pararColeta(c, null);
    if (c.pvp) this.sairArena(c, 'caiu'); // caiu na arena por outra coisa (queda): sai da partida e a morte segue a regra de sempre
    c.morto = true; c.dash = null; c.arrancada = null; c.esc = null;
    this.tocar(c, A.death, 1);
    c.trava = Infinity;
    if (c.tipo === 'jogador') { // emboscada (André 2026-11-28): o atacante caiu = ele sai dela; o dono caiu = ela acaba
      if (c.ia?.guerra?.emb) c.ia.guerra.emb = null;
      c.embAte = 0;
    }
    if (c.tipo === 'jogador') {
      // recruta de jogador caiu: aviso no celular do líder (painel do clã, André 2026-11-24; o servidor só manda com ele fora do jogo)
      if (c.bot && this.aoAvisoCla) { const x = this.amigoIaDe?.(c); if (x?.AMIGA.recruta && !x.AMIGA.clanpc) this.aoAvisoCla(x.AMIGA.lider, `${x.AMIGA.nome} caiu${de?.nome ? ` (${de.nome})` : ''}`); }
      this.cancelarVila(c, null);
      this.morreuComCarga(c); // o pack das costas cai no chão; o veículo fica onde estava
      const naCorrida = !!c.corrida && this.ficaNaCorrida(c); // corrida da dungeon: renasce na fogueira se o time segue de pé
      if (c.caverna && !naCorrida) { c.caverna = null; this.evento({ t: 'caverna', id: c.id, aberta: false }); } // morreu: a entrada acabou
      if (!naCorrida) segurarLugarNaMorte(this, c); // o time segura onde ele caiu por 3 min, depois vai atrás (André 2026-12-04, shared/regra-bot.js)
      if (c.prog.pos) { delete c.prog.pos; c.progSujo = true; } // morreu: entra de novo na vila (André 2026-11-03)
      // penalidade (André 2026-11-05, MORTE em shared/dados.js): perde XP (o ouro não, André 2026-11-18) e o equipamento desgasta
      // Chama x Geada (André 2026-11-18): morte de guerra (golpe da outra raça nos últimos GUERRA.marca s) só desgasta
      const matou = c.pvpDe && this.tempo - (c.pvpT ?? -1e9) <= GUERRA.marca ? this.jogadores.get(c.pvpDe) : null;
      const algoz = de?.tipo === 'jogador' && de !== c ? de : matou; // André 2026-12-01: aba Sistema mostra quem eu matei e quem me matou (só eventos dele)
      if (algoz && algoz !== c) {
        if (!c.bot) this.evento({ t: 'aviso', para: c.id, texto: `Você foi morto por ${algoz.nome || 'um jogador'}` });
        if (!algoz.bot) this.evento({ t: 'aviso', para: algoz.id, texto: `Você matou ${c.nome || 'um jogador'}` });
      }
      if (c.bot) c.quedaDe = de ? { tipo: de.tipo, nivel: de.nivel || 1, guerra: !!matou && de === matou, nome: de.tipo === 'jogador' && de.bot ? String(de.nome || '') : '' } : null; // diário do NPC (shared/amiga.js textoMorteAmiga): quem deu o golpe final
      const pen = penalidadeMorte(c.prog, { semXp: !!matou, semDesgaste: !!matou }); // André 2026-11-22: guerra não desgasta o equipamento
      if (matou && de === matou) this.morteGuerra(c, matou); // anúncio e memória do NPC só quando foi ele que derrubou (revisão 2026-11-19); o XP segue a regra dos 15 s
      c.pvpDe = null; c.progSujo = true; if (pen?.ouro) this.caixa(c, 'morte', -pen.ouro);
      if (c.prog.buff) delete c.prog.buff; // morrer tira o buff da comida (André 2026-11-24)
      this.aplicarStatus(c); this.avisarProg(c);
      // André 2026-11-28: só renasce em totem de região já liberada para ele (mesmo que mais longe), senão nasceria dentro da névoa
      const totemAberto = (t) => !!t && !zonaFechadaEm(c.prog, t.x, t.z);
      // quedas seguidas do bot (BOT_MORTES, André 2026-12-01): a 5ª em sequência manda ele de volta (casinha primeiro, André 2026-12-09)
      if (c.bot) { const S = BOT_MORTES, M = (c.mortesSeg ||= { n: 0, t: -1e9 }); if (this.tempo - M.t > S.janela) M.n = 0; M.n++; M.t = this.tempo; M.r = this.tempo - (c.renasceuT ?? -1e9) < (S.rapida || 0) ? (M.r | 0) + 1 : 0; } // M.r: mortes logo depois de renascer
      const totemMorte = TOTENS.lista.filter(totemAberto).reduce((m, t) => (!m || Math.hypot(t.x - c.x, t.z - c.z) < Math.hypot(m.x - c.x, m.z - c.z) ? t : m), null); // onde caiu (André 2026-11-24)
      // André 2026-12-22 ("morrer e renascer numa dessas... já tem que ir carregando"): o app fica sabendo já na queda onde
      // vai levantar (o totem, a casa da raça ou o nascimento; o lado exato do totem é sorteado na hora, a menos de 5 m) e
      // monta o lugar durante a tela de morte (godot destino_previo.gd). Na corrida da dungeon levanta lá dentro: nada
      if (!naCorrida) { const casa = !totemMorte && RACAS[this.racaDe(c)]?.casa; const p = totemMorte || (casa ? { x: casa.x + 3, z: casa.z + 3 } : this.mapa.nascimento); if (p) this.evento({ t: 'renasce', para: c.id, x: r2(p.x), z: r2(p.z) }); }
      this.depois(HEROI.renascer, () => {
        // cama no terreno (como no Quimera): renasce do lado dela
        // totem de teleporte (André 2026-11-10): renasce no mais próximo de onde caiu (André 2026-11-24); o da vila deixa a cama valer
        // bot e recruta também (André 2026-12-01: "o Dario morreu no boss e renasceu do outro lado do continente... ele nasce
        // no totem mais próximo"): antes o bot voltava no último totem que tocou, longe do time
        // André 2026-12-01: o bot renasce SEMPRE no totem mais perto de onde caiu, a Clareira também (sem regra de raça)
        // André 2026-12-02: renasce SEMPRE no totem mais perto (jogador e bot, todos os totens), dentro da área segura; a cama não é
        // mais ponto de renascimento (regra antiga: ela só serve para passar a noite)
        const fg = naCorrida ? this.fogueiraCorrida(c) : null;
        if (fg) { // corrida da dungeon: volta na última fogueira acesa, ainda lá dentro (shared/corrida.js)
          Object.assign(c, { morto: false, vida: c.vidaMax, mana: c.manaMax ?? HEROI.mana, x: fg.x, z: fg.z, y: fg.y, vy: 0, chao: true, trava: 0, acao: null });
          c.cliente = null;
          this.evento({ t: 'aviso', para: c.id, texto: 'Você se levanta na fogueira' + textoPenalidade(pen) });
          return;
        }
        if (c.caverna) { c.caverna = null; c.corrida = null; this.evento({ t: 'caverna', id: c.id, aberta: false }); }
        const T = totemMorte;
        const casaRaca = !T && RACAS[this.racaDe(c)]?.casa; // a Geada renasce no Juncal (Chama x Geada, André 2026-11-18)
        const n = T ? this.ladoDoTotem(T) : casaRaca ? { x: casaRaca.x + 3, z: casaRaca.z + 3 } : this.mapa.nascimento;
        if (c.bot && (c.mortesSeg?.n >= BOT_MORTES.seguidas || (BOT_MORTES.rapidas && c.mortesSeg?.r >= BOT_MORTES.rapidas)) && !timeJuntoDeJogador(this, c) && c.ia) { // 5 seguidas: volta
          c.mortesSeg.n = 0; c.mortesSeg.r = 0;
          // para onde (André 2026-12-09): a casinha até o Baú do Clã; sem ela, o totem de casa da raça (amiga.js voltaBaseAmiga)
          c.ia.voltaBase = { de: T?.id || null, t: this.tempo };
          desistirRegiaoBot(this, c, c.x, c.z); // e desiste da região onde caiu (André 2026-12-09: "na quinta morte ele desistiria e iria fazer outra coisa")
        }
        c.renasceuT = this.tempo; // BOT_MORTES.rapida
        Object.assign(c, { morto: false, vida: c.vidaMax, mana: c.manaMax ?? HEROI.mana, x: n.x, z: n.z, y: T || casaRaca ? this.terreno.altura(n.x, n.z) : 0, vy: 0, chao: true, trava: 0, acao: null });
        // André 2026-11-21: GUERRA.protecao s protegido da outra raça depois de levantar (atacar acaba com ela)
        const prot = (c.prog?.nivel | 0) > GUERRA.tregua && GUERRA.protecao > 0; if (prot) c.protGuerraAte = this.tempo + GUERRA.protecao;
        this.evento({ t: 'aviso', para: c.id, texto: 'Você se levanta de novo' + textoPenalidade(pen) + (prot ? ` · ${Math.round(GUERRA.protecao / 60)} min protegido da outra raça` : '') });
      });
    } else {
      this.contarMissao(c);
      this.abateMissaoRep(c, de); // missão do dia de clã aliado: Caçada (shared/reputacao.js)
      if (c.bm) this.bossMorreu(c); // boss de mundo: hora de voltar salva e faixa na tela de todos
      // XP para quem bateu nele ou estava perto (grupo). Time (André 2026-11-05): quem é do time de quem ganhou também ganha
      // XP e drop se está a até TIME.perto metros e lutou nos últimos TIME.combate segundos (parado longe da luta não ganha),
      // e cada um do time que ganhou soma TIME.bonus de XP para todos eles.
      // André 2026-11-28: "se não tiver em time, não deveria ganhar XP". Só quem bateu ganha XP e drop (mais o time abaixo,
      // com o desconto de nível do TIME_XP); quem só estava a até 14 m conta para a história e os títulos, sem XP nem drop.
      const ganham = new Set(), perto = [];
      for (const j of this.jogadores.values()) if (!j.morto && !j.criando) { if (c.atacantes?.has(j.id)) ganham.add(j); else if (dist(j, c) < 14) perto.push(j); }
      for (const j of [...ganham]) for (const k of j.time?.membros || []) {
        const o = this.jogadores.get(k);
        if (o && !o.morto && !o.criando && dist(o, c) < TIME.perto && this.tempo - (o.lutouT ?? -1e9) <= TIME.combate) ganham.add(o);
      }
      // recruta protegendo outro recruta (painel do clã) conta como time no XP (André 2026-11-24: "contrato 3 nível 1, boto
      // 90 para proteger, eles vão upar na velocidade do capiroto"): o protetor e quem ele protege dividem como um time
      // (desconto de quem está muito abaixo e bônus), mesmo fora do time. Vale para todos os clãs.
      { const g0 = this.grupoXpProteger(new Set([...ganham, ...perto])), gs = new Set([...ganham].map(g0).filter((g) => typeof g === 'string' && g.startsWith('protege:')));
        for (const j of perto) { const g = g0(j); if (typeof g === 'string' && gs.has(g)) ganham.add(j); } } // protetor/protegido perto de quem bateu: como time
      const grupo = this.grupoXpProteger(ganham);
      const doTime = new Map(), maiorDoTime = new Map(); // time -> quantos dele ganharam / o nível mais alto entre eles
      for (const j of ganham) { const g = grupo(j); if (g) { doTime.set(g, (doTime.get(g) || 0) + 1); maiorDoTime.set(g, Math.max(maiorDoTime.get(g) || 0, j.prog.nivel | 0)); } }
      for (const j of ganham) {
        const g = grupo(j), n = g ? doTime.get(g) : 1;
        const xp = Math.round(xpDoInimigo(c.tipo, c.nivel, j.prog.nivel, NIVEL_INIMIGO) * (c.sp?.caverna ? this.dungeon?.def?.forte?.xp || 1 : 1) * (c.bm ? BOSSES_MUNDO[c.bm].xp : c.cr ? CORRIDA.forte.xp : 1));
        const nerf = n > 1 ? fatorXpTime(j.prog.nivel, maiorDoTime.get(g)) : 1; // muito abaixo do mais alto do time: menos XP (TIME_XP)
        const xpT = 1 + (bonusTitulo(j.prog).xp || 0) + (this.bonusCla(j)?.xp || 0); // título em uso e Bônus do clã: + XP dos monstros
        this.ganharXP(j, Math.round((n > 1 ? Math.round(xp * (1 + TIME.bonus * Math.min(TIME.bonusMax ?? Infinity, n - 1)) * nerf) : xp) * xpT)); this.soltarDrops(c, j);
        this.titulosDaVitoria(j, c); // títulos (André 2026-11-12): conta o monstro, boss de mundo e chefe da história
        this.contarHistoria(j, c); // missão principal (André 2026-11-10)
      }
      for (const j of perto) if (!ganham.has(j)) { this.titulosDaVitoria(j, c); this.contarHistoria(j, c); } // perto sem bater: só história e títulos
      c.atacantes = null; c.parado = 0; c.ef = null; c.lento = null; c.vuln = null;
      if (c.sp.missao) this.mobMissaoMorreu(c); // Escolta do Clã: o corpo some e não volta (shared/missao-cla.js)
      else if (c.cr) this.mobCorridaMorreu(c); // corrida da dungeon: sem respawn (shared/corrida.js)
      else if (c.sp.caverna) { // sala da caverna: o corpo some; a sala volta cheia depois (passoCaverna)
        const S = this.dungeon.salas.find((S) => S.def.id === c.sp.caverna), vg = S?.vagas.find((vg) => vg.e === c);
        this.depois(this.dungeon.def.corpo, () => { const i = this.inimigos.indexOf(c); if (i >= 0) this.inimigos.splice(i, 1); if (vg && vg.e === c) vg.e = null; });
      } else if (c.sp.caca != null) { // campo de caça: o corpo some e a vaga abre (o próximo nasce pela regra do Quimera, em passoCacas)
        const vg = this.cacas[c.sp.caca].vagas[c.sp.vaga];
        this.depois(this.cacas[c.sp.caca].def.corpo, () => { this.inimigos.splice(this.inimigos.indexOf(c), 1); if (vg.e === c) vg.e = null; });
      } else this.depois(8, () => {
        this.inimigos.splice(this.inimigos.indexOf(c), 1);
        this.criarInimigo(c.sp);
      });
    }
  }

  // ---------- ajudantes ----------
  // grupo de XP de quem ganhou: o time; sem time, o recruta com "Proteger" outro recruta fica no grupo do protegido (e o
  // protegido também, quando quem o protege está entre os que ganharam)
  grupoXpProteger(ganham) {
    const alvoDe = (j) => { const f = !j.time && j.bot && j.ia?.funcao; return f?.k === 'proteger' && typeof f.p === 'string' && !['lider', 'carrinho', 'mercante'].includes(f.p) ? f.p : null; };
    const prot = new Set();
    for (const j of ganham) { const p = alvoDe(j); if (p) prot.add(p); }
    return (j) => j.time || this.timeDaEscolta(j) || (alvoDe(j) ? 'protege:' + alvoDe(j) : !j.time && j.bot && prot.has(this.idRecrutaXp(j)) ? 'protege:' + this.idRecrutaXp(j) : null);
  }
  idRecrutaXp(j) { return this.amigosIa?.find((x) => x.amiga === j)?.AMIGA.id || null; }
  evento(e) { if (this.ator && e.de === undefined && e.t !== 'aviso' && e.t !== 'fala') e.de = this.ator.id; this.eventos.push(e); }
  // o que roda depois guarda quem agiu (o golpe que acerta 0,3 s depois continua sendo do mesmo herói)
  depois(dt, fn) {
    const ator = this.ator;
    this.timers.push({ t: this.tempo + dt, fn: ator ? () => { const a = this.ator; this.ator = ator; try { fn(); } finally { this.ator = a; } } : fn });
  }
  aFrente(c, d) { return { x: c.x + Math.sin(c.ry) * d, z: c.z + Math.cos(c.ry) * d }; }
  virarPara(c, alvo) { c.ry = Math.atan2(alvo.x - c.x, alvo.z - c.z); }
  empurrar(c, metros, t) { c.dash = { vx: Math.sin(c.ry) * metros / t, vz: Math.cos(c.ry) * metros / t, t }; }
  // Toca uma animação de uma vez só; devolve a duração em segundos
  tocar(c, nome, ts = 1, segurar = 0) {
    const d = segurar || (DURACAO[nome] || 1) / ts;
    c.acao = { nome, ts, segurar: segurar > 0 };
    c.acaoSeq++;
    c.trava = d;
    return d;
  }
  // grade de 8 m dos obstáculos e das casas (2026-11-30, desempenho dos bots: antes cada corpo passava pelos ~900 obstáculos
  // e ~100 casas a cada passo). Refeita quando a lista troca (montarObstaculosLotes). Cada um entra em toda célula que o
  // raio dele + GRADE_COL.folga toca (a folga cobre o empurrão de um obstáculo levar o corpo para a célula vizinha); a
  // ordem da lista original fica (mesmo resultado do laço de antes)
  gradeColisao() {
    const O = this.obstaculos, K = this.casas, G = this._gCol;
    if (G && G.O === O && G.nO === O.length && G.K === K && G.nK === K.length) return G;
    const T = GRADE_COL.tam, f = GRADE_COL.folga, por = (l, raio) => {
      const m = new Map();
      for (const k of l) {
        const r = raio(k) + f;
        if (!Number.isFinite(k.x) || !Number.isFinite(k.z) || !Number.isFinite(r)) { (m.sempre ||= []).push(k); continue; }
        for (let i = Math.floor((k.x - r) / T); i <= Math.floor((k.x + r) / T); i++) for (let j = Math.floor((k.z - r) / T); j <= Math.floor((k.z + r) / T); j++) {
          const c = i * 10007 + j; let L = m.get(c); if (!L) m.set(c, (L = [])); L.push(k);
        }
      }
      return m;
    };
    return (this._gCol = { O, nO: O.length, K, nK: K.length, o: por(O, (k) => k.r + 0.35), k: por(K, (k) => Math.hypot(k.hw, k.hd)) });
  }
  colidir(c) {
    if (c.cr) { this.colidirCorpos(c); return this.prenderNaDungeon(c); } // monstro da corrida: debaixo da terra, só a grade vale
    // herói e bot dentro da dungeon (André 2026-12-14, "obstáculo invisível no chão", recrutas presos): lá embaixo é outro
    // mundo; pedra, casa, árvore e a beira do mapa lá de cima não valem (o app faz igual: andar.gd colidir)
    if (c.corrida && this.naDungeon(c)) return this.colidirCorpos(c);
    const G = this.gradeColisao(), cel = Math.floor(c.x / GRADE_COL.tam) * 10007 + Math.floor(c.z / GRADE_COL.tam);
    const obst = (k) => {
      if (k.alto != null && (c.y || 0) > k.alto - 0.05) return; // por cima (esteio da ferraria visto do telhado, em pé na bancada)
      if (k.veio && this.veioVazio(k.veio, c)) return; // veio esgotado: a pedra sumiu, dá para passar
      if (k.base != null && (c.y || 0) < k.base - 2.5) return; // árvore lá em cima da montanha, e quem está embaixo, na caverna
      const dx = c.x - k.x, dz = c.z - k.z, d = Math.hypot(dx, dz), m = k.r + 0.35;
      if (d < m && d > 0) { c.x = k.x + dx / d * m; c.z = k.z + dz / d * m; }
    };
    if (G.o.sempre) for (const k of G.o.sempre) obst(k);
    for (const k of G.o.get(cel) || NADA_COL) obst(k);
    if (c.tipo !== 'jogador') for (const k of this.obstaculosRocha) obst(k);
    for (const k of this.pertoNaMata(c.x, c.z)) obst(k);
    if (c.tipo !== 'jogador') for (const k of [...(G.k.sempre || NADA_COL), ...(G.k.get(cel) || NADA_COL)]) { // o herói usa a altura de verdade (escala a parede, anda no telhado)
      const dx = c.x - k.x, dz = c.z - k.z;
      const lx = dx * k.cos - dz * k.sin, lz = dx * k.sin + dz * k.cos; // no sistema da casa
      const px = k.hw - Math.abs(lx), pz = k.hd - Math.abs(lz);
      if (px <= 0 || pz <= 0) continue;
      let nx = lx, nz = lz;
      if (px < pz) nx = Math.sign(lx || 1) * k.hw; else nz = Math.sign(lz || 1) * k.hd;
      c.x = k.x + nx * k.cos + nz * k.sin; c.z = k.z - nx * k.sin + nz * k.cos;
    }
    this.colidirCorpos(c);
    // André 2026-11-21 ("cheguei no cais pra pôr o navio e eles voltaram pra cidade"): o bot que o servidor anda pode ficar
    // onde o jogador pode (posicaoCliente): no cais, nadando no mar, de barco na água e no convés do navio; antes o
    // limitarAoMapa jogava ele para a borda do mapa mais perto (a cidade)
    // terra do mundo grande sem a folga de 2,2 m (André 2026-12-07, parede invisível): na costa íngreme o chão acima da
    // areia (MAR_AREIA) a menos de 2,2 m da água não era terra (folga) nem mar nadável e segurava o herói longe da beira
    const livre = c.tipo === 'jogador' && (naCais(this.mapa, c.x, c.z) || !!this.mapa.andavelMundo?.(c.x, c.z) || !!c.bordo || (c.veiculo && !!noLago(c.x, c.z)) || (!c.veiculo && marNadavel(c.x, c.z)));
    if (!livre) { // dentro da vila, da passagem e da clareira de fora (shared/mapa.js)
      const [lx, lz] = limitarAoMapa(this.mapa, c.x, c.z, 2.2);
      // bot na faixa de areia entre o mar nadável e o chão do mapa (praia da ilha): a borda mais perto podia ser a do
      // continente, do outro lado do mar, e ele "pulava" centenas de metros (2026-11-26: recruta que nadou até a ilha e
      // voltou). Mais de 6 m de correção num passo nunca é parede de verdade: o bot fica onde está e segue andando
      if (!(c.bot && Math.hypot(lx - c.x, lz - c.z) > 6)) { c.x = lx; c.z = lz; }
    }
    if (c.bm) { const A = c.arena, d = Math.hypot(c.x - A.x, c.z - A.z); if (d > A.r) { c.x = A.x + (c.x - A.x) / d * A.r; c.z = A.z + (c.z - A.z) / d * A.r; } } // boss não sai da arena
    if (c.sub) this.prenderNaCaverna(c); // monstro da caverna fica no túnel
    else if (c.sp?.tunel) this.prenderNoTunel(c); // e o do covil das cavernas do mundo grande também
  }
  // os corpos na ordem de todos() (jogadores, depois monstros), sem montar a lista; longe (mais que o maior m num dos eixos:
  // o Math.hypot nunca é menor que um lado) e a conta sem raiz (distAbaixo) vêm antes: só quem pode estar a menos de m paga
  // a raiz, e o empurrão é o mesmo (2026-12-07, desempenho do servidor: cada herói que anda passava pelos ~580 corpos com
  // Math.hypot, 85 us por passo de cada um na Oracle)
  colidirCorpos(c) {
    const M = 1.2 + Math.max(0, COMBATE_BOSS.raio - 0.35); // o maior m de todos (abaixo)
    const um = (o) => {
      const ex = c.x - o.x; if (ex > M || ex < -M) return;
      const ez = c.z - o.z; if (ez > M || ez < -M) return;
      if (o === c || o.morto || o.criando || Math.abs((o.y || 0) - (c.y || 0)) > 1) return;
      if (o.cr && c.tipo !== 'jogador' && o.cr !== c.cr) return; // monstros de corridas diferentes não se esbarram
      const m = (c.tipo !== 'jogador' && o.tipo !== 'jogador' ? 1.2 : 0.7) + (c.bm || o.bm ? COMBATE_BOSS.raio - 0.35 : 0); // monstro com monstro: ~0,6 m de raio cada; boss de mundo é largo
      const d = distAbaixo(c, o, m); // Math.hypot(c.x - o.x, c.z - o.z), ou Infinity se passa de m
      if (d < m && d > 0) { const dx = c.x - o.x, dz = c.z - o.z; c.x = o.x + dx / d * m; c.z = o.z + dz / d * m; }
    };
    for (const o of this.jogadores.values()) um(o);
    if (this._janelaInim && c.tipo === 'jogador') { // bots pensando e jogadores andando (passo): o longe dos monstros lido da cópia compacta (posInimigos)
      // o x e o z de quem anda numa variável (ler c.x a cada monstro custava metade do laço: cada corpo de jogador tem o seu
      // formato), lidos de novo depois de cada esbarrão (só o um() empurra), como se lesse c.x a cada volta
      const Q = this.posInimigos(), l = Q.l, xz = Q.xz;
      let cx = c.x, cz = c.z;
      for (let i = 0, k = 0; i < l.length; i++, k += 2) {
        const ex = cx - xz[k]; if (ex > M || ex < -M) continue;
        const ez = cz - xz[k + 1]; if (ez > M || ez < -M) continue;
        um(l[i]); cx = c.x; cz = c.z;
      }
    } else for (const o of this.inimigos) um(o);
  }
  mover(c, dx, dz) {
    if (c.tipo === 'jogador') return this.moverJogador(c, dx, dz); if (c.treino) return; c.x += dx; c.z += dz; this.colidir(c);
    if (!c.sub && !c.sp?.tunel) c.y = Math.max(0, relevo(c.x, c.z)); // FASE 3: monstro anda no relevo do mundo grande (morro, platô)
  }
  // Bot fora da grade do mundo (André 2026-12-02: "a Rita Corvo passou do limite do mapa, tá remando num lugar
  // aleatório, ninguém acha mais"): vale para TODO bot (recruta, clã bot, líder; regra única). Volta na hora para o ponto
  // da beirada mais perto, 2 m para dentro (no mar: segue de barco ou nadando como estava), e o servidor avisa no log
  voltarParaGrade(j) {
    const [x, z] = pontoNaGrade(j.x, j.z);
    console.warn(`bot fora da grade: ${j.nome} em x ${Math.round(j.x)} z ${Math.round(j.z)} -> x ${Math.round(x)} z ${Math.round(z)}`);
    j.x = x; j.z = z; j.vy = 0; j.chao = true; j.bloqueado = true; j.esc = null;
    if (j.veiculo === 'barquinho' || j.veiculo === 'navio') j.y = AGUA.nivel - (j.veiculo === 'barquinho' ? 0.08 : 0);
    else j.y = Math.max(this.terreno.altura(x, z, 10), AGUA.nivel - AGUA.peito);
    j.progSujo = true;
  }
  // barco batendo na barra do cais em T (16/12: a barra de 109 m paralela à praia fecha o mar entre ela e a areia): em vez de
  // ficar raspando de frente no tablado, desliza ao longo dela até a ponta mais perto e contorna. Só na barra e sempre para a
  // mesma ponta (pela posição, não pelo rumo): entre dois dentes ele não fica indo e voltando. Vale para quem o servidor anda
  // (bots); o app do jogador tem a colisão dele.
  contornarCais(j, dx, dz, vai) {
    if ((j.veiculo !== 'barquinho' && j.veiculo !== 'navio') || j.caverna || j.corrida || !(fundoAgua(j.x, j.z) > 0)) return false; // só no mar de verdade
    const m = Math.hypot(dx, dz); if (!m) return false;
    const c = this.caisEm?.(j.x + dx / m * 2, j.z + dz / m * 2, 0.5); if (c?.parte !== 'barra') return false;
    const ax = Math.cos(c.ry), az = -Math.sin(c.ry), lu = c.d >= c.w, ux = lu ? Math.sin(c.ry) : ax, uz = lu ? Math.cos(c.ry) : az; // o eixo comprido da barra
    const sinal = (j.x - c.x) * ux + (j.z - c.z) * uz >= 0 ? 1 : -1;
    return vai(j.x + ux * sinal * m, j.z + uz * sinal * m);
  }
  // O herói anda por cima das pedras: degrau baixo sobe andando, pedra alta bloqueia (e aí dá para escalar)
  moverJogador(j, dx, dz) {
    const T = this.terreno, lim = j.y + SUBIDA.degrau;
    // névoa (André 2026-11-11: "consegui passar"): quando o servidor recusa a posição do celular, ele mesmo anda o herói
    // pelo joystick por meio segundo; aqui também a zona fechada é parede, senão cada "corrigir" levava ele mais para dentro
    const dentro = !!j.pvp || !!j.caverna || !!j.corrida || !!zonaFechadaEm(j.prog, j.x, j.z); // Arena PvP: a névoa não vale lá dentro
    const vai = (x, z) => {
      if (!dentro && j.prog && zonaFechadaEm(j.prog, x, z)) { this.naNevoa(j, x, z); return false; }
      const h = T.altura(x, z, j.y); if (h > lim) return false;
      // no veículo (André 2026-11-21, navios no meio do continente): o barco não sai da água, o carrinho não entra nela
      if (j.veiculo && !lugarDoVeiculo(j.veiculo, x, z)) return false;
      // bot não sai da grade do mundo (André 2026-11-28: o Bento remou/nadou até z -1980, 1440 m além da borda, z -540):
      // fora dela o noLago devolve um mar sem fim e nada segurava. Na beirada ele fica "bloqueado" e desvia, desce ou
      // guarda o barco como em qualquer parede (barcoAmiga, paredeAmiga)
      // André 2026-12-02 (Rita Corvo remando longe do mundo de novo): a trava só valia para quem estava dentro; um
      // empurrão (colidir: outro barco, pedra) deixava o bot meio metro fora e dali ele remava para onde quisesse. Agora
      // fora da beirada o bot não dá passo nenhum (o passoJogador já traz de volta quem estiver lá: voltarParaGrade)
      if (j.bot && foraDoMundo(x, z, j.y)) return false;
      j.x = x; j.z = z;
      if (j.chao && j.vy <= 0) { if (h >= j.y - 0.4) j.y = h; else j.chao = false; } // desce a pedra andando ou cai da beirada
      return true;
    };
    const x0 = j.x, y0 = j.y, z0 = j.z, chao0 = j.chao;
    if (!vai(j.x + dx, j.z + dz)) { j.bloqueado = true; if (!this.contornarCais(j, dx, dz, vai) && !vai(j.x + dx, j.z)) vai(j.x, j.z + dz); }
    this.colidir(j);
    if (j.bot && foraDoMundo(j.x, j.z, j.y) && !foraDoMundo(x0, z0, y0)) { j.x = x0; j.y = y0; j.z = z0; j.chao = chao0; j.bloqueado = true; } // empurrão também não tira o bot da grade
    if (!dentro && j.prog && zonaFechadaEm(j.prog, j.x, j.z)) { j.x = x0; j.y = y0; j.z = z0; j.chao = chao0; j.bloqueado = true; } // empurrão para dentro da névoa
    // o empurrão de um obstáculo (tina, bigorna, esteio, outro jogador) não pode jogar o herói para dentro de uma parede:
    // senão o chão "sobe" até o alto dela e ele aparece no telhado (ferraria: tina rente ao muro do fundo)
    if (T.altura(j.x, j.z, j.y) > lim) { j.x = x0; j.y = y0; j.z = z0; j.chao = chao0; j.bloqueado = true; }
    if (j.veiculo && !lugarDoVeiculo(j.veiculo, j.x, j.z)) { j.x = x0; j.y = y0; j.z = z0; j.chao = chao0; j.bloqueado = true; } // empurrão também não tira o barco da água
  }

  // ---------- escalada ----------
  // Toca um pedaço de escalada; o corpo segue o caminho do quadril da animação (esticado por vs, hs e ls)
  iniciarClip(j, nome, { vs = 1, hs = 1, ls = 1, depois = null } = {}) {
    const e = ESCALADA[nome], dur = DURACAO[e.anim] / e.ts;
    j.esc = j.esc || { parado: 0 };
    j.esc.clip = { nome, t: 0, dur, vs, hs, ls, x: j.x, y: j.y, z: j.z, depois };
    j.acao = { nome: e.anim, ts: e.ts }; j.acaoSeq++; j.trava = dur;
    j.chao = false; j.vy = 0; j.arrancada = null; j.dash = null; j.empurra = 0;
  }
  ficarEmPe(j) {
    const h = this.terreno.altura(j.x, j.z, j.y), cai = h < j.y - 0.3; // pousou fora (ponta de pedra, canto da chaminé): cai em vez de teleportar para baixo
    j.esc = null; if (!cai) j.y = h; j.chao = !cai; j.vy = 0; j.trava = 0; j.acao = null; j.pulos = 0; j.anim = this.animMovimento(j, false, false);
  }
  soltar(j) { // larga a parede e cai
    const fx = Math.sin(j.ry), fz = Math.cos(j.ry);
    j.esc = null; j.trava = 0; j.acao = null; j.x -= fx * 0.35; j.z -= fz * 0.35; j.vy = 1; j.chao = false; j.pulos = 2;
  }
  // primeira coisa alta à frente: distância até uma pedra mais alta que a mini escalada, se antes dela o caminho for livre.
  // Debaixo de telhado (ferraria) não tem escalada: lá em cima é teto.
  paredeAFrente(j, ry, ate) {
    const T = this.terreno, fx = Math.sin(ry), fz = Math.cos(ry);
    if (T.teto(j.x, j.z, j.y) < Infinity) return null;
    for (let d = 0.1; d <= ate; d += 0.1) {
      if (T.teto(j.x + fx * d, j.z + fz * d, j.y) < Infinity) return null; // o caminho entra debaixo de um telhado (ferraria aberta): parede lá dentro não se escala correndo
      const h = T.altura(j.x + fx * d, j.z + fz * d, j.y);
      if (h > j.y + SUBIDA.degrau) {
        if (h <= j.y + SUBIDA.mini) return null;
        const r = T.rochaEm(j.x + fx * d, j.z + fz * d, j.y);
        return r?.casa ? null : { dist: d, r }; // parede de casa não se escala (André, 2026-11-05): só pedra
      }
    }
    return null;
  }
  // parede de casa logo à frente ou de lado (empurrando de raspão) — casa da vila ou que o jogador construiu? Casa não se escala (André, 2026-11-05):
  // ele ficava agarrando na parede toda hora. Pedra continua escalável; escada continua subindo.
  casaAFrente(j, ry) {
    const T = this.terreno;
    // o calçamento da praça (piso) não é parede: onde o chão desce, a beirada dele fica até 0,8 m acima e se sobe na mini escalada
    // (simulação 2026-12-03: a praça do Juncal, na frente da ponte do Rio dos Juncos, segurava todo mundo indo para o leste)
    for (const da of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) for (let d = 0.2; d <= 1.6; d += 0.2) { const r = T.rochaEm(j.x + Math.sin(ry + da) * d, j.z + Math.cos(ry + da) * d, j.y); if (r?.casa && !r.piso) return true; }
    return false;
  }
  // a beirada: o ponto mais alto da pedra logo à frente
  beirada(j) {
    const e = j.esc?.escada; if (e) return e.alt; // na escada, a beirada é o topo dela
    const T = this.terreno, fx = Math.sin(j.ry), fz = Math.cos(j.ry);
    // casa: a beirada é o alto da parede (onde começa o telhado), não o telhado subindo lá atrás;
    // senão ela escalava acima do beiral e ficava "escalando" em cima do telhado
    // (se logo atrás da beirada algo sobe reto, como a chaminé da ferraria, a parede continua até lá em cima)
    if (T.rochaEm(j.x + fx * 0.8, j.z + fz * 0.8, j.y)?.casa) for (let d = 0.05; d <= 1.2; d += 0.05) {
      const h = T.altura(j.x + fx * d, j.z + fz * d, j.y); if (h <= j.y + SUBIDA.degrau) continue;
      const atras = T.frente(j.x + fx * d, j.z + fz * d, j.ry, 0.6, null, j.y).topo;
      return atras > h + 0.8 ? atras : h;
    }
    return T.frente(j.x, j.z, j.ry, 1.0, null, j.y).topo;
  }
  // encosta o corpo na parede (na altura do peito) e vira de frente para a pedra
  // (agarrou de lado, andando quase paralelo à parede: procura a parede também para os lados e fica de frente para ela;
  // senão ficava torto, colado demais, e a escalada entrava na casa: o servidor recusava e ela ficava "em pé" no meio da parede)
  ajustarParede(j) {
    const T = this.terreno;
    let r = null;
    for (const da of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.57, -1.57]) {
      r = T.rochaEm(j.x + Math.sin(j.ry + da) * 0.8, j.z + Math.cos(j.ry + da) * 0.8, j.y); if (r) break;
    }
    if (r) j.ry = r.casa ? T.deFrentePara(r, j.x, j.z) : Math.atan2(r.x - j.x, r.z - j.z);
    const fx = Math.sin(j.ry), fz = Math.cos(j.ry);
    const longe = r?.casa ? SUBIDA.parede : 0.4; // pedra é torta: fica um pouco mais longe
    for (let d = -0.5; d <= 1.2; d += 0.05) if (T.altura(j.x + fx * (d + longe), j.z + fz * (d + longe), j.y) > j.y + 0.9) { j.x += fx * d; j.z += fz * d; return; }
  }
  // fica agarrado na parede
  agarrar(j) { j.esc = j.esc || { parado: 0 }; j.esc.clip = null; j.esc.parado = 0; j.chao = false; j.vy = 0; j.anim = PARADO_PAREDE.agarrado; if (!j.esc.escada) this.ajustarParede(j); }
  // pedra baixa: mini escalada até em cima
  miniSubida(j, ry) {
    const T = this.terreno, fx = Math.sin(ry), fz = Math.cos(ry), topo = T.frente(j.x, j.z, ry, 1.6, null, j.y).topo;
    let d = 0.3; for (; d < 1.6; d += 0.1) if (T.altura(j.x + fx * d, j.z + fz * d, j.y) >= topo - 0.2) break;
    // pousa em cima (mureta fina: não passa do outro lado)
    let pousa = d; while (pousa < d + 0.3 && T.altura(j.x + fx * (pousa + 0.05), j.z + fz * (pousa + 0.05), j.y) >= topo - 0.2) pousa += 0.05;
    j.ry = ry;
    this.iniciarClip(j, 'miniSubida', { vs: (topo - j.y) / 1.38, hs: Math.min(1.7, pousa) / 1.15, depois: () => this.ficarEmPe(j) });
  }
  // da beirada para cima da pedra
  subirNoTopo(j) {
    const T = this.terreno, fx = Math.sin(j.ry), fz = Math.cos(j.ry), topo = this.beirada(j);
    let d = 0.3; for (; d < 2; d += 0.1) if (T.altura(j.x + fx * d, j.z + fz * d, j.y) >= topo - 0.25) break;
    let pousa = d; while (pousa < d + 0.35 && T.altura(j.x + fx * (pousa + 0.05), j.z + fz * (pousa + 0.05), j.y) >= topo - 0.25) pousa += 0.05; // topo estreito (chaminé): não passa do outro lado
    this.iniciarClip(j, 'topo', { vs: Math.max(0.3, (topo - j.y) / 1.29), hs: Math.min(2.2, pousa) / 0.49, depois: () => this.ficarEmPe(j) });
  }
  pegarEscada(j, e) {
    j.ry = e.ry; j.x = e.x; j.z = e.z; j.esc = { parado: 0, escada: e };
    this.iniciarClip(j, 'pegarEscada', { hs: 0, ls: 0, depois: () => this.agarrar(j) });
  }
  // dash contra a rocha alta: corre pela parede (reto ou na diagonal, se a pedra estiver à direita)
  correrNaParede(j) {
    const f = this.paredeAFrente(j, j.ry, 2.9); if (!f || f.dist < 0.5 || !f.r) return false;
    const lado = angDif(Math.atan2(f.r.x - j.x, f.r.z - j.z), j.ry);
    j.esc = { parado: 0 };
    if (lado < -0.35) this.iniciarClip(j, 'diagonal', { hs: Math.max(0.3, (f.dist - 0.3) / 1.44), depois: () => this.agarrar(j) });
    else this.iniciarClip(j, 'correrNaParede', { hs: Math.max(0.2, (f.dist - 0.4) / 2.69), depois: () => this.agarrar(j) });
    this.evento({ t: 'dash', id: j.id });
    return true;
  }
  // andando no chão contra uma pedra: decide se sobe (escada, corrida na parede, mini escalada ou agarra na parede)
  tentarEscalar(j, correr, dt) {
    const { mx, mz } = j.entrada, ry = Math.atan2(mx, mz);
    // névoa (André 2026-11-11): empurrar a borda da zona fechada não é parede de escalar (era assim que o herói
    // "andava esquisito" por cima dela e entrava); nem pedra ou parede logo depois dela
    if (j.prog && !zonaFechadaEm(j.prog, j.x, j.z) && [0.6, 1.6, 3.2].some((d) => zonaFechadaEm(j.prog, j.x + Math.sin(ry) * d, j.z + Math.cos(ry) * d))) { j.empurra = 0; return; }
    for (const e of this.escadas) if (Math.hypot(j.x - (e.x - Math.sin(e.ry) * 0.2), j.z - (e.z - Math.cos(e.ry) * 0.2)) < 0.55 && Math.cos(angDif(ry, e.ry)) > 0.6) return this.pegarEscada(j, e); // de frente para a escada, no pé dela
    if (correr) {
      const f = this.paredeAFrente(j, ry, 3.1);
      if (f && f.dist >= 1.5) { j.ry = ry; j.esc = { parado: 0 }; return this.iniciarClip(j, 'corridaParede', { hs: (f.dist - 0.4) / 2.79, depois: () => this.agarrar(j) }); }
    }
    if (!j.bloqueado) { j.empurra = 0; return; }
    j.empurra += dt; if (j.empurra < SUBIDA.empurrar) return;
    if (this.casaAFrente(j, ry)) { j.empurra = 0; return; } // parede de casa: não agarra nem sobe (nem a mini escalada)
    const topo = this.terreno.frente(j.x, j.z, ry, 1.6, null, j.y).topo;
    if (topo - j.y <= SUBIDA.mini) return this.miniSubida(j, ry);
    if (this.terreno.teto(j.x, j.z, j.y) < Infinity) { j.empurra = 0; return; } // debaixo de telhado: não escala a parede de dentro
    j.ry = ry; this.agarrar(j);
  }
  passoEscalada(j, dt) {
    const s = j.esc, T = this.terreno;
    const fx = Math.sin(j.ry), fz = Math.cos(j.ry), lx = Math.cos(j.ry), lz = -Math.sin(j.ry);
    if (s.clip) {
      const c = s.clip; c.t += dt;
      const u = Math.min(1, c.t / c.dur), tr = ESCALADA[c.nome].traj, k = u * (tr.length - 1), i = Math.min(tr.length - 2, Math.floor(k)), a = k - i;
      const p = [0, 1, 2].map((n) => tr[i][n] * (1 - a) + tr[i + 1][n] * a);
      j.y = c.y + p[1] * c.vs;
      if (s.escada && c.nome !== 'topo') { // na escada: o corpo vai um pouco atrás da linha da escada
        const e = s.escada, t = Math.max(0, Math.min(1, (j.y + 0.5) / e.alt)); // escada inclinada: segue a linha um pouco acima do corpo (mãos e pés nos degraus)
        j.x = e.x + (e.topo.x - e.x) * t - fx * 0.35; j.z = e.z + (e.topo.z - e.z) * t - fz * 0.35;
      } else { j.x = c.x + lx * p[0] * c.ls + fx * p[2] * c.hs; j.z = c.z + lz * p[0] * c.ls + fz * p[2] * c.hs; }
      if (u < 1) return;
      s.clip = null; j.trava = 0; j.acao = null; c.depois?.();
      if (j.esc !== s || s.clip) return; // ficou em pé ou já emendou outro pedaço
    }
    // agarrado: o controle para a frente sobe, para trás desce, para os lados anda pela parede
    const { mx, mz } = j.entrada, m = Math.hypot(mx, mz);
    const frente = mx * fx + mz * fz, lado = mx * lx + mz * lz, falta = this.beirada(j) - j.y;
    s.parado += dt;
    if (m > 0.5 && frente > 0.5 * m) {
      s.parado = 0;
      if (falta <= SUBIDA.topo) return this.subirNoTopo(j);
      if (s.escada) return this.iniciarClip(j, 'subirEscada', { hs: 0, ls: 0, depois: () => this.agarrar(j) });
      return this.iniciarClip(j, 'subirParede', { vs: Math.max(0.3, Math.min(1, (falta - 1.29) / 1.06)), depois: () => this.agarrar(j) }); // para com a beirada na altura do 'topo'
    }
    if (m > 0.5 && frente < -0.5 * m) {
      s.parado = 0;
      const chao = T.altura(j.x - fx * 0.3, j.z - fz * 0.3, j.y), alt = j.y - chao;
      if (alt < 0.25) { j.esc = null; j.trava = 0; j.y = Math.max(chao, j.y); j.chao = false; return; }
      return this.iniciarClip(j, 'descerParede', { vs: Math.min(1, alt / 1.06), depois: () => (j.y - T.altura(j.x - fx * 0.3, j.z - fz * 0.3, j.y) < 0.3 ? this.ficarEmPe(j) : this.agarrar(j)) });
    }
    if (!s.escada && m > 0.5 && Math.abs(lado) > 0.5 * m) {
      s.parado = 0;
      const sx = j.x + lx * Math.sign(lado) * 0.5, sz = j.z + lz * Math.sign(lado) * 0.5;
      if (T.altura(sx + fx * 0.8, sz + fz * 0.8, j.y) > j.y + 0.9) return this.iniciarClip(j, lado > 0 ? 'esquerda' : 'direita', { depois: () => this.agarrar(j) });
    }
    j.anim = falta < SUBIDA.topo + 0.3 ? PARADO_PAREDE.beirada : s.parado > 4 && s.parado % 8 < 4 ? PARADO_PAREDE.balanca : PARADO_PAREDE.agarrado;
  }

  // ---------- passo da simulação ----------
  passo(dt) {
    this.tempo += dt;
    this.passoSpots();
    this.passoPacks();
    this.passoVeiculos(); // barco ou navio que foi parar em terra volta para a água (André 2026-11-21)
    const vencidos = this.timers.filter((t) => t.t <= this.tempo);
    this.timers = this.timers.filter((t) => t.t > this.tempo);
    vencidos.forEach((t) => t.fn());

    const agoraMs = Date.now();
    for (const c of this.todos()) {
      if (c.bot && c.tipo === 'jogador' && !c.loreBot) this.loreDoBot(c); // Lore do bot, sorteada uma vez
      if (c.prog?.banq && c.prog.banq.ate <= agoraMs) { delete c.prog.banq; c.progSujo = true; this.aplicarStatus(c); this.avisarProg(c); if (!c.bot) this.evento({ t: 'aviso', para: c.id, texto: `O buff ${JANTAR.buff.nome} acabou` }); } // jantar do clã (shared/jantar.js)
      if (c.prog?.xp2 && c.prog.xp2.ate <= agoraMs) { delete c.prog.xp2; c.progSujo = true; this.avisarProg(c); if (!c.bot) this.evento({ t: 'aviso', para: c.id, texto: 'A Poção de XP acabou' }); } // Loja da Arena
      if (c.prog?.buff && c.prog.buff.ate <= agoraMs) { delete c.prog.buff; c.progSujo = true; this.aplicarStatus(c); this.avisarProg(c); if (!c.bot) this.evento({ t: 'aviso', para: c.id, texto: 'O buff da comida acabou' }); } // André 2026-11-24
      if (c.dash && c.dash.t > 0) { if (!this.guiado(c)) this.mover(c, c.dash.vx * dt, c.dash.vz * dt); c.dash.t -= dt; } // guiado: o celular já fez o avanço
      if (c.trava > 0 && c.trava !== Infinity) {
        c.trava -= dt;
        if (c.trava <= 0) {
          c.trava = 0; c.acao = null;
          if (c.fila) { const f = c.fila; c.fila = null; if (f.ate >= this.tempo) { if (f.q) this.usarHabQ(c.id, f.q); else this.usarHabilidade(c.id, f.i); } }
        }
      }
    }
    this.passoMissoesCla(); // Escolta do Clã (shared/missao-cla.js)
    this.passoPatente(); // Patente de Guerra (shared/patente.js): o mês virou?
    this.passoReputacao(); // ajuda de clã aliado: o bloco de 30 min acabou, ele sai do time (shared/reputacao.js)
    this.passoGuerra(); this.passoDuplasGuerra(); // Chama x Geada (shared/guerra.js): quem pode lutar agora e as falas de quem avistou alguém
    if ((this.claT = (this.claT || 0) + dt) >= 60) { this.claT = 0; for (const j of [...this.jogadores.values()]) if (this.temCla(j)) this.cobrarCla(j); this.passoClasNpc(); this.passoObraCasas?.(60); this.passoRecrutasSemLider?.(); this.passoProdRecrutas?.(); this.passoCidades?.(); this.bonusClaPasso?.(); } // a semana do clã (shared/cla.js)
    this.passoJantares(dt); // jantar do clã (shared/jantar.js)
    // enquanto os bots pensam e os jogadores andam nenhum monstro anda (cada um anda no passo dele, no laço dos monstros mais
    // abaixo): quem procura monstro perto ou esbarra neles lê o x e o z de uma cópia compacta (posInimigos), feita uma vez
    this._posInim = null; this._janelaInim = true;
    try {
      for (const ctx of this.amigosIa) ctx.passoAmiga(dt); // Cecília e Dario decidem o que fazer (como jogadores sem celular)
      for (const j of this.jogadores.values()) { // modo leve: o servidor anda o herói (shared/leve.js); no carrinho, gasta combustível e não entra na água
        if (!j.leve) { const x0 = j.x, z0 = j.z; this.passoJogador(j, dt); if (j.bot && j.veiculo === 'carrinho') try { this.leveAndouVeiculo(j, x0, z0); } catch (e) { console.error('caravana: carrinho deu erro:', e); } continue; } // líder bot dirigindo (caravana): gasta combustível e não entra na água
        const x0 = j.x, z0 = j.z;
        try { this.passoLeve(j, dt); } catch (e) { j.leveRota = null; console.error('modo leve: passo deu erro:', e); }
        this.passoJogador(j, dt);
        if (j.veiculo) try { this.leveAndouVeiculo(j, x0, z0); } catch (e) { console.error('modo leve: carrinho deu erro:', e); }
      }
    } finally { this._janelaInim = false; this._posInim = null; }
    this.passoTrocas();
    this.passoDuelos(); // duelo (André 2026-11-17)
    this.passoArena(dt); // Arena PvP 3x3 Geada x Chama (André 2026-11-21)
    this.passoTimes(dt);
    // o monstro comum procura o jogador mais perto na cópia das posições (posJogadores): no passo dele nenhum jogador anda (ele
    // só mexe nele mesmo, e o golpe acerta depois, num timer do próximo passo). O boss de mundo e o chefe da história empurram
    // e puxam: com eles a cópia não vale e é refeita depois
    this._posJog = null;
    for (const e of this.inimigos) {
      const comum = !e.bm && !e.hcSk;
      this._janelaPos = comum;
      try { this.passoInimigo(e, dt); } finally { this._janelaPos = false; }
      if (!comum) this._posJog = null;
    }
    this._posJog = null;
    this.passoCacas(dt);
    this.passoCaixa(dt); // livro-caixa da economia (André 2026-11-16)
    this.passoBosses(dt); // bosses de mundo (André 2026-11-11)
    this.passoHistoria(dt); // história com etapas (André 2026-11-11)
    this.passoGuilda(dt); // elite e Prova da Guilda aparecem para quem chega no campo da faixa
    this.passoCaverna(dt);
    this.passoCorridas(dt); // Dungeons de Aethra (shared/corrida.js)
    this.passoBotsNaDungeon(dt); // bot esquecido na dungeon sai pelo selo (shared/regra-bot.js sozinhoNaDungeonBot)
    this.passoProjeteis(dt);
    this.passoCampos(dt);
    const ev = this.eventos; this.eventos = [];
    return ev;
  }
  passoJogador(j, dt) {
    this.passoBanco?.(j); // sentado num banco da cidade: levanta se saiu de perto (shared/cidade.js)
    if (j.vila && Math.hypot(j.x - j.vila.x, j.z - j.vila.z) > 0.6) this.cancelarVila(j, 'Você se mexeu: volta para a vila cancelada');
    const luta = this.emCombate(j); // Quimera: em luta a mana volta a 35% e a vida não volta
    j.mana = Math.min(j.manaMax, j.mana + j.st.regenMana * (luta ? REGEN.manaCombate : 1) * dt);
    this.passoEstamina(j, dt);
    if (j.coleta && this.tempo >= j.coleta.fim) this.batidaColeta(j);
    if (j.pesca) this.passoPesca(j, dt);
    if (j.fabrica && this.tempo >= j.fabrica.fim) this.passoFabrica(j);
    // totem (André 2026-11-10): passou perto, descobre; na área segura a vida volta mais rápido
    const seguro = !j.morto && !j.criando && !j.caverna && naAreaSegura(j.x, j.z); // na gruta/dungeon o totem lá de cima não vale (2026-12-08)
    if (seguro) { const t = totemPerto(j.x, j.z, TOTENS.toque); if (t) this.tocarTotem(j, t); }
    if (!j.morto && j.vida < j.vidaMax) j.vida = Math.min(j.vidaMax, j.vida + j.st.regenVida * (luta ? REGEN.vidaCombate : 1) * (seguro ? TOTENS.regen : 1) * dt);
    if (j.escudo && j.escudo.ate <= this.tempo) j.escudo = null;
    if (j.dots) { // sangramento, veneno e queimadura das skills dos bosses de mundo: um tique por segundo
      if (j.morto) j.dots = null;
      else {
        for (const d of j.dots) { d.t -= dt; if (d.t <= 0 && d.ate > this.tempo - 0.01 && !j.morto) { d.t += 1; this.feridaDot(j, d); } }
        j.dots = j.dots && j.dots.filter((d) => d.ate > this.tempo);
        if (!j.dots?.length) j.dots = null;
      }
    }
    if (j.bordo) { // bot do time passeando no convés do navio (shared/transporte.js bordoBot): o navio o leva
      if (j.bordoT === this.tempo && !j.morto) return;
      j.bordo = null;
    }
    if (j.bot && !j.morto && foraDoMundo(j.x, j.z, j.y)) this.voltarParaGrade(j); // qualquer caminho (save velho, teleporte, empurrão): volta
    if (this.guiado(j)) { // o celular move o herói; aqui só corre o tempo do dash
      if (j.arrancada) { j.arrancada.t -= dt; if (j.arrancada.t <= 0) j.arrancada = null; }
      return;
    }
    if (j.esc && !j.morto) return this.passoEscalada(j, dt);
    if ((j.leve || (j.bot && j.veiculo === 'carrinho')) && j.veiculo && !j.morto && !(j.trava > 0)) return this.leveVeiculo(j, dt); // modo leve: carrinho, barquinho e navio com a física do jogo (andar.gd passo_veiculo; shared/leve.js)
    // bot no barquinho (André 2026-11-21): boia na linha d'água como o celular põe o herói sentado no banco (transporte.gd),
    // em vez de cair até o fundo do lago e aparecer nadando
    // modo leve de pé no convés do navio (Sair do leme): o navio é chão e a amurada é parede, como no celular (transporte.gd
    // _no_conves); sai pela prancha do cais ou pegando o leme e Descer. Sem isso o servidor deixava o herói cair na água
    const conves = j.leve && !j.veiculo && !j.morto ? this.aBordo(j.x, j.z, j.y) : null, xb = j.x, zb = j.z;
    if (conves) { j.y = AGUA.nivel + VEICULOS.navio.solido.conves; j.vy = 0; j.chao = true; } else
    if (j.veiculo === 'barquinho' && !j.morto) { j.y = AGUA.nivel - 0.08; j.vy = 0; j.chao = true; } else
    this.passoVertical(j, dt);
    if (j.morto) j.montado = null;
    if (j.morto || j.trava > 0) return;
    const { mx, mz, correr } = j.entrada, m = Math.hypot(mx, mz), mont = MONTARIAS[j.montado];
    j.bloqueado = false;
    if (j.arrancada) {
      const a = j.arrancada, x = 1 - a.t / MOVIMENTO.dashTempo, v = MOVIMENTO.dashVel * (1.6 * (1 - x) ** 0.7 + 0.15); // sai rápido e freia
      this.mover(j, a.dx * v * dt, a.dz * v * dt);
      a.t -= dt; if (a.t <= 0) j.arrancada = null;
    } else if (m > 0.15) {
      const vv = this.velVeiculo(j); // no carrinho, barquinho ou navio: na velocidade dele (antes ia na do herói correndo)
      let v = vv != null ? vv : mont ? mont.correr : j.prog?.pack ? HEROI.correr * PACK_REGRAS.costas.vel : correr ? HEROI.correr : HEROI.andar;
      // bot seguindo carrinho (amiga.js acompanharAmiga, André 2026-12-02): velocidade casada com a do carrinho, nunca acima da corrida
      if (j.bot && vv == null && !mont && j.entrada.vel != null) v = Math.min(j.entrada.vel, j.prog?.pack ? HEROI.correr * PACK_REGRAS.costas.vel : HEROI.correr); // montado: o lobo vai sempre no galope (André 2026-11-07); bot com pack nas costas vai devagar como o jogador (André 2026-11-21, pack roubado): na mesma velocidade dele, 2,7 m/s (antes ia a 0,9 andando; André 2026-11-30: "ficam travando até chegar no mercador")
      // bot ou recruta nadando com pack nas costas (André 2026-12-01): bem devagar, na braçada do jogador com pack
      const vp = j.bot && vv == null && !mont && j.prog?.pack && noLago(j.x, j.z) && AGUA.nivel - this.terreno.altura(j.x, j.z, j.y) >= AGUA.peito - 0.12 ? AGUA.nado * PACK_REGRAS.costas.nado : v;
      this.mover(j, mx * vp * dt, mz * vp * dt);
      const alvo = Math.atan2(mx, mz);
      j.ry += angDif(alvo, j.ry) * Math.min(1, dt * 12);
    }
    if (conves && !this.aBordo(j.x, j.z, j.y) && !this.caisEm(j.x, j.z, 0.3) && fundoAgua(j.x, j.z) > 0.05) { j.x = xb; j.z = zb; j.bloqueado = true; } // a amurada segura
    if (conves) j.empurra = 0; else
    if (j.chao && !j.arrancada && m > 0.5 && !mont) { this.tentarEscalar(j, correr, dt); if (j.esc) return; } else j.empurra = 0;
    j.anim = j.veiculo === 'barquinho' ? 'Idle' : this.animMovimento(j, m > 0.15, correr); // remando: sentado (o barco é que anda)
    if (j.mesaSent) j.anim = 'kk_sentado'; // sentado na Mesa do Clã (shared/jantar.js)
    this.passoBanco?.(j); // sentado num banco da cidade (shared/cidade.js)
  }
  // Queda, pouso e o tempo do mortal
  passoVertical(j, dt) {
    const chao = this.terreno.altura(j.x, j.z, j.y); // chão ou topo da pedra
    if (j.arrancada) j.vy = 0; else if (!j.chao || j.vy > 0) j.vy -= MOVIMENTO.gravidade * dt;
    j.y += j.vy * dt;
    const teto = this.terreno.teto(j.x, j.z, j.y - j.vy * dt) - HEROI.altura; // debaixo do telhado: a cabeça bate e volta
    if (j.y > teto && j.vy > 0) { j.y = Math.max(chao, teto); j.vy = 0; }
    if (j.y <= chao + 0.001) {
      if (!j.chao && j.vy < -3) j.pouso = DURACAO.pouso * 0.6;
      if (!j.chao) { j.pulos = 0; j.mortal = 0; j.arrancadaNoAr = false; }
      j.y = chao; j.vy = 0; j.chao = true;
    } else j.chao = false;
    j.puloT += dt;
    if (j.mortal > 0) j.mortal = Math.max(0, j.mortal - dt);
    if (j.pouso > 0) j.pouso = Math.max(0, j.pouso - dt);
  }
  animMovimento(j, andando, correr) {
    if (j.arrancada) return 'dash';
    if (j.mortal > 0) return 'mortal';
    if (!j.chao) return j.pulos === 1 && j.vy > 0 && j.puloT < 0.45 ? (correr && andando ? 'puloCorrendo' : 'pulo') : 'queda';
    if (j.pouso > 0 && !andando) return 'pouso';
    return andando ? (correr ? 'Run' : 'Walk') : ARMA.idle;
  }
  passoInimigo(b, dt) {
    if (b.morto) return;
    if (b.parado > this.tempo) return; // atordoado ou congelado
    if (b.ef) b.ef = null;
    if (b.treino) { // espantalho: não anda nem bate; parado um tempo sem apanhar, a vida enche de novo
      if (b.vida < b.vidaMax && this.tempo - (b.golpeT || 0) > TREINO.volta) b.vida = b.vidaMax;
      if (b.trava <= 0) b.anim = 'Idle';
      return;
    }
    if (b.bm) { // boss de mundo: o tempo da próxima skill corre mesmo parado; abaixo da metade da vida, fúria
      b.skillCd -= dt;
      if (!b.furia && b.vida < b.vidaMax * COMBATE_BOSS.furia) {
        b.furia = true;
        this.evento({ t: 'furia', id: b.id });
        for (const j of this.inimigosDe(b)) if (this.naArena(b, j, 20)) this.evento({ t: 'aviso', para: j.id, texto: `${b.nome} entrou em fúria!` });
      }
    }
    if (b.hcSk) { // chefe da história com golpes: a vez da skill corre sempre e as fases mudam pela vida (a Vesper)
      b.skillCd -= dt;
      const F = CHEFES_HISTORIA[b.hc]?.fases?.[b.faseI];
      if (F && b.vida <= b.vidaMax * F.vida) { b.faseI++; this.faseChefe(b, F); }
    }
    if (b.trava > 0) return;
    const t = TIPOS_INIMIGO[b.tipo];
    const lento = b.lento && b.lento.ate > this.tempo ? 1 - b.lento.k : 1;
    let alvo = this.maisPerto(b, b.bm ? b.arena.r * 2 : b.sp?.missao ? 45 : 14); // Escolta do Clã: a emboscada vem de longe para cima dos recrutas
    // monstro da dungeon (b.cr) não olha o mundo de cima (André 2026-12-08: "os bichinhos estão me olhando sem atacar"):
    // o salão debaixo de um totem ou de uma região fechada no mapa de cima deixava o monstro parado
    if (alvo && !b.cr && naAreaSegura(alvo.x, alvo.z)) alvo = null; // totem (André 2026-11-10): lá dentro monstro não persegue; volta para casa
    if (alvo && !b.cr && this.mobFechadoPara(b, alvo)) alvo = null; // região fechada para esse herói (André 2026-11-11): não sai atrás dele
    if (alvo && alvo.cenaAte > this.tempo) alvo = null; // vendo uma cena da história (cena()): o monstro deixa ele em paz
    if (alvo && this.entrando(alvo)) alvo = null; // ainda carregando o jogo (ENTRADA_SEGURA)
    if (b.bm) { if (alvo && !this.naArena(b, alvo, COMBATE_BOSS.solta)) alvo = null; if (this.passoBoss(b, alvo, dt)) return; } // boss de mundo: só briga dentro da arena
    if (b.hcSk && this.passoChefeSkills(b, alvo, dt)) return; // chefe da história com golpes e fases (CHEFES_HISTORIA.skills)
    if (t?.skills && !b.bm && !b.hc && this.passoTipoSkills(b, t, alvo, dt)) return; // monstro com golpe de longe (Golem de Magma líder)
    b.ataqueCd -= dt;
    const CI = COMBATE_INIMIGO;
    if (b.vez && (!alvo || alvo.id !== b.vez || dist(alvo, b) > 5)) b.vez = null; // largou a vez de bater
    // no máximo CI.aoMesmoTempo monstros batem no mesmo herói; os outros rodeiam esperando a vez
    const folga = alvo && !b.vez && (b.folgaAte || 0) > this.tempo; // acabou de passar a vez: recua um pouco
    const esperando = alvo && !b.vez && (folga || this.inimigos.filter((o) => o !== b && !o.morto && o.vez === alvo.id).length >= CI.aoMesmoTempo);
    if (alvo && esperando && dist(alvo, b) < CI.roda + 1.2) {
      this.virarPara(b, alvo);
      const d = dist(alvo, b), lado = (b.v % 2 ? 1 : -1), perto = (d - CI.roda) * 1.5;
      const vx = Math.cos(b.ry) * lado * CI.rodaVel + Math.sin(b.ry) * perto, vz = -Math.sin(b.ry) * lado * CI.rodaVel + Math.cos(b.ry) * perto;
      this.mover(b, vx * dt, vz * dt);
      b.anim = 'Walk';
    } else if (alvo && dist(alvo, b) < (b.bm ? COMBATE_BOSS.alcance : 1.9) && Math.abs(alvo.y - b.y) < (b.bm ? 2.5 : 1.3)) {
      this.virarPara(b, alvo); b.anim = A.swordIdle; b.vez = alvo.id;
      if (b.ataqueCd <= 0) {
        b.ataqueCd = t.intervalo * (b.furia ? COMBATE_BOSS.furiaIntervalo : 1);
        // preparo: a animação começa bem devagar (braço para trás) e o celular acende um brilho vermelho
        const nome = Math.random() < 0.5 ? A.slash : A.slash2, P = CI.preparo[b.tipo] ?? 0.5;
        const dur = DURACAO[nome] || 1, hit = P + Math.max(0.05, dur * CI.acerto - P * CI.preparoTs) / CI.golpeTs;
        b.acao = { nome, ts: CI.preparoTs, segurar: false, preparo: P, ts2: CI.golpeTs }; b.acaoSeq++;
        b.trava = P + Math.max(0.1, dur - P * CI.preparoTs) / CI.golpeTs;
        // Quimera: o tempo até o próximo golpe conta a partir do acerto (o ataqueCd só corre depois da trava)
        b.ataqueCd = Math.max(0, hit + CI.cdMin + Math.random() * (CI.cdMax - CI.cdMin) - b.trava);
        this.evento({ t: 'preparo', id: b.id, dur: P });
        b.preparoAte = this.tempo + P; // o cérebro dos NPCs (shared/cerebro.js) enxerga o braço levantado e pode recuar
        const seq = b.acaoSeq; // apanhou no meio (ou foi atordoado): o golpe foi cortado
        this.depois(hit, () => {
          if (b.acaoSeq !== seq || b.parado > this.tempo || b.morto || alvo.morto) return;
          if ((alvo.defesa >= 1 || alvo.arrancada) && dist(alvo, b) < 6) { // rolou ou deu dash na hora: esquiva e contra-ataque
            alvo.contraAte = this.tempo + CI.contraDur;
            this.evento({ t: 'esquiva', id: alvo.id, de: b.id });
            return;
          }
          if (dist(alvo, b) >= (b.bm ? COMBATE_BOSS.alcance + 0.6 : 2.4) || Math.abs(alvo.y - b.y) >= (b.bm ? 2.5 : 1.3)) return;
          if (!b.cr && naAreaSegura(alvo.x, alvo.z)) return; // entrou na área do totem bem na hora do golpe
          this.ferir(alvo, (b.dano ?? t.dano) * (b.furia ? COMBATE_BOSS.furiaDano : 1), b);
        });
        if (Math.random() < 0.5) { b.vez = null; b.folgaAte = this.tempo + b.trava + CI.folga; } // passa a vez para quem está rodeando
      }
    } else if (alvo) {
      const d = dist(alvo, b); this.virarPara(b, alvo);
      const v = (d > CI.chegarDist ? CI.perseguir : CI.chegar) * lento; // vai para cima correndo; só anda no último passo
      this.mover(b, Math.sin(b.ry) * v * dt, Math.cos(b.ry) * v * dt);
      b.anim = d > CI.chegarDist ? 'Run' : 'Walk';
    } else if (dist(b, b.casa) > 1) {
      this.virarPara(b, b.casa);
      this.mover(b, Math.sin(b.ry) * 1.7 * dt, Math.cos(b.ry) * 1.7 * dt);
      b.anim = 'Walk';
    } else b.anim = A.swordIdle;
  }
  passoProjeteis(dt) {
    let Q = null; // o x e o z de todos os corpos (lugaresTiro): lidos quando o primeiro tiro procura, e de novo depois de cada golpe
    for (let i = this.projeteis.length - 1; i >= 0; i--) {
      const p = this.projeteis[i], v = p.h.proj.vel;
      this.ator = p.dono;
      p.vida -= dt; p.x += p.dx * v * dt; p.y += p.dy * v * dt; p.z += p.dz * v * dt;
      let fim = p.vida <= 0 || p.y < this.terreno.altura(p.x, p.z, p.y); // bate no chão ou na pedra
      // arena PvP: muros, pilares, rochas e troncos seguram flecha e magia (André 2026-11-21: obstáculo para se proteger)
      if (!fim && this.mata.size) for (const k of this.pertoNaMata(p.x, p.z)) {
        if (k.arena && p.y < k.alto && Math.hypot(p.x - k.x, p.z - k.z) < k.r + 0.1) { fim = true; break; }
      }
      // e no mundo todo (André 2026-11-21: "isso não pode no mundo todo"): ruína, rochedo, árvore, veio, esteio, peça
      // construída; pedra do chão, casa e relevo já param acima (altura do terreno)
      if (!fim && this.projBate(p)) fim = true;
      // em quem o tiro bate (acertosTiro, com os lugares de todos os corpos em Q); o que não atravessa para no primeiro
      if (!Q || Q.I !== this.inimigos || Q.n !== this.inimigos.length) Q = this.lugaresTiro();
      if (this.acertosTiro(p, Q)) { Q = null; if (!p.h.proj.atravessa) fim = true; } // o golpe pode mexer nos corpos (a queda na guerra, a fuga do chefe, quem nasce ou sai da lista): lugares lidos de novo
      if (!fim) continue;
      const ex = p.h.proj.explosao;
      if (ex) { for (const o of this.inimigosDe(p.dono)) if (!p.acertou.has(o) && Math.hypot(o.x - p.x, o.z - p.z) < ex && this.visaoLivre({ x: p.x, y: p.y - VISAO.peito, z: p.z }, o, p.dono)) this.ferir(o, p.h.dmg * (p.h.q ? 1 : 0.6), p.dono, p.h); Q = null; }
      this.evento({ t: 'projFim', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z), explosao: ex || 0, cor: p.h.proj.cor, estilo: p.h.proj.estilo });
      this.projeteis.splice(i, 1);
    }
    this.ator = null;
  }
  // o x e o z de todos os corpos que podem estar na lista de alvos de um jogador (inimigosDe sem o veículo mirado), lado a
  // lado num Float64Array: os n monstros de I (this.inimigos), na ordem, e depois os jogadores. Vale até alguém mexer num
  // corpo: o passoProjeteis lê de novo depois de cada golpe (no resto do tiro nada mexe em corpo)
  lugaresTiro() {
    const I = this.inimigos, n = I.length, J = [...this.jogadores.values()], xz = new Float64Array((n + J.length) * 2);
    for (let i = 0; i < n; i++) { const o = I[i]; xz[2 * i] = o.x; xz[2 * i + 1] = o.z; }
    for (let j = 0, k = 2 * n; j < J.length; j++) { const o = J[j]; xz[k++] = o.x; xz[k++] = o.z; }
    return { I, n, J, xz };
  }
  // quantos o tiro p pega agora (o golpe sai aqui): o mesmo que a volta de antes (acertosTiroLista), sem montar a lista
  // de inimigosDe quando dá (2026-12-08, desempenho do servidor: cada tiro montava a lista dos ~540 monstros e passava por
  // ela a cada passo, ~110 us por tiro, e quase nunca tem alguém a menos de 0,6 m dele). Q: os lugares (lugaresTiro).
  // Só pega quem está a menos da largura do tiro: a conta sem raiz com a folga do distAbaixo nunca descarta quem o
  // Math.hypot daria abaixo (sem número: fica, e o teste de sempre decide). Antes do primeiro golpe nada muda (a lista do
  // jogador sem veículo mirado e fora da Escolta do Clã só lê), então o que não atravessa pega o primeiro da lista que ele
  // pega: o primeiro monstro perto que conta para o dono (ehAlvo), na ordem; sem monstro, o primeiro do fim da lista (a
  // outra raça na guerra; duelo e arena pela volta de antes, quando outro jogador está perto). O que atravessa pega todos
  // da lista do começo (um golpe pode mudar quem conta): com alguém perto, a volta de antes
  acertosTiro(p, Q) {
    const c = p.dono;
    if (c?.tipo !== 'jogador' || c.alvoVeic || c.sp?.missao) return this.acertosTiroLista(p); // monstro atirando, veículo mirado (alvoVeiculo mexe) e Escolta do Clã: a lista inteira
    const L = p.h.proj.largura || 0.6, lim = L * L * 1.000000001, px = p.x, pz = p.z, xz = Q.xz, n = Q.n, I = Q.I;
    if (p.h.proj.atravessa) {
      for (let k = 0; k < xz.length; k += 2) { const dx = xz[k] - px, dz = xz[k + 1] - pz; if (!(dx * dx + dz * dz > lim)) return this.acertosTiroLista(p); }
      return 0;
    }
    const cr = c.corrida || null, T = this.tempo; let sub; // sub: naCaverna(c), só quando um monstro está perto
    for (let i = 0, k = 0; i < n; i++, k += 2) {
      const dx = xz[k] - px, dz = xz[k + 1] - pz;
      if (dx * dx + dz * dz > lim) continue;
      const o = I[i];
      if (p.acertou.has(o) || !ehAlvo(this, o, true, sub ??= this.naCaverna(c), cr, T)) continue;
      const esc = o.bmEsc || TIPOS_INIMIGO[o.tipo]?.escala || 1;
      if (Math.hypot(o.x - p.x, o.z - p.z) < (p.h.proj.largura || 0.6) && p.y - (o.y || 0) < 2.1 * esc && p.y > (o.y || 0) - 0.3) {
        p.acertou.add(o); this.ferir(o, p.h.dmg, p.dono, p.h);
        return 1;
      }
    }
    // nenhum monstro: o fim da lista (inimigosDeFim), só com jogadores (os lugares depois dos monstros, na ordem do Map)
    const J = Q.J, duelo = !!c.duelo?.luta;
    if (duelo || c.pvp) { // duelo e arena (raros): com outro jogador perto, a volta de antes (o dono nunca está no fim da própria lista na arena; o tiro sai colado nele)
      for (let j = 0, k = 2 * n; k < xz.length; j++, k += 2) {
        if (J[j] === c && !duelo) continue;
        const dx = xz[k] - px, dz = xz[k + 1] - pz; if (!(dx * dx + dz * dz > lim)) return this.acertosTiroLista(p);
      }
      return 0;
    }
    if (!c.guerra || c.semGuerraAte > T) return 0;
    // guerra: o primeiro da outra raça (a regra de inimigosDeFim) que o tiro pega. O !l.includes de lá só tira o repetido,
    // e o repetido não muda quem é o primeiro (a mesma conta, antes do golpe)
    for (let j = 0, k = 2 * n; k < xz.length; j++, k += 2) {
      const dx = xz[k] - px, dz = xz[k + 1] - pz;
      if (dx * dx + dz * dz > lim) continue;
      const o = J[j];
      if (!(o.guerra && this.emGuerra(c, o, true) && this.naCaverna(o) === (sub ??= this.naCaverna(c)))) continue;
      if (p.acertou.has(o)) continue;
      const esc = o.bmEsc || TIPOS_INIMIGO[o.tipo]?.escala || 1;
      if (Math.hypot(o.x - p.x, o.z - p.z) < (p.h.proj.largura || 0.6) && p.y - (o.y || 0) < 2.1 * esc && p.y > (o.y || 0) - 0.3) {
        p.acertou.add(o); this.ferir(o, p.h.dmg, p.dono, p.h);
        return 1;
      }
    }
    return 0;
  }
  // a volta de antes: na ordem de inimigosDe(dono), quem o tiro p pega leva o golpe; o que não atravessa para no primeiro
  acertosTiroLista(p) {
    let n = 0;
    for (const o of this.inimigosDe(p.dono)) {
      if (p.acertou.has(o)) continue;
      const esc = o.bmEsc || TIPOS_INIMIGO[o.tipo]?.escala || 1;
      if (Math.hypot(o.x - p.x, o.z - p.z) < (p.h.proj.largura || 0.6) && p.y - (o.y || 0) < 2.1 * esc && p.y > (o.y || 0) - 0.3) {
        p.acertou.add(o); this.ferir(o, p.h.dmg, p.dono, p.h); n++;
        if (!p.h.proj.atravessa) break;
      }
    }
    return n;
  }
  // os obstáculos que podem tapar ou segurar algo dentro da caixa [x0, x1] x [z0, z1]: os das células da grade de colisão
  // que ela cobre, mais os de fora da grade (sempre). Cada obstáculo k está em toda célula a menos de k.r + 3,35 m dele
  // (gradeColisao), e visaoLivre e projBate só param nele a menos de 0,85 k.r: quem fica de fora nunca pararia nada
  // (2026-12-07, desempenho do servidor: cada linha de magia e cada projétil passava pelos ~3.100 obstáculos da Oracle,
  // 490 us por linha). Caixa sem número (NaN, infinito) ou de mais de 64 células: a lista inteira, como antes
  obstaculosNaCaixa(x0, z0, x1, z1) {
    const T = GRADE_COL.tam, i0 = Math.floor(x0 / T), i1 = Math.floor(x1 / T), j0 = Math.floor(z0 / T), j1 = Math.floor(z1 / T);
    if (!Number.isFinite(i0 + i1 + j0 + j1) || (i1 - i0 + 1) * (j1 - j0 + 1) > 64) return this.obstaculos; // caixa enorme: a lista já sai mais barata
    const G = this.gradeColisao().o, l = [...(G.sempre || NADA_COL)];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = G.get(i * 10007 + j); if (c) for (const k of c) l.push(k); }
    return l;
  }
  // o projétil p está dentro de algum sólido (círculo) na altura dele? (só os obstáculos da célula dele: obstaculosNaCaixa)
  projBate(p) {
    for (const k of [...this.obstaculosNaCaixa(p.x, p.z, p.x, p.z), ...this.pertoNaMata(p.x, p.z)]) {
      if (k.gente || k.semTopo || (k.alto != null && p.y > k.alto) || (k.base != null && p.y < k.base - 2.5)) continue;
      if (Math.hypot(p.x - k.x, p.z - k.z) >= k.r * VISAO.raio) continue;
      if (k.veio && this.veioVazio(k.veio, p.dono)) continue;
      return true;
    }
    return false;
  }
  passoCampos(dt) {
    for (let i = this.campos.length - 1; i >= 0; i--) {
      const f = this.campos[i]; f.vida -= dt; f.tique -= dt;
      this.ator = f.dono;
      if (f.tique <= 0) { f.tique = 0.5; for (const o of this.inimigosDe(f.dono)) if (dist(o, f) < f.r && this.visaoLivre({ x: f.x, y: o.y ?? 0, z: f.z }, o, f.dono)) this.ferir(o, Math.round(f.dps * 0.5), f.dono); }
      if (f.vida <= 0) this.campos.splice(i, 1);
    }
    this.ator = null;
  }

  // ---------- bosses de mundo (André 2026-11-11; BOSSES_MUNDO e COMBATE_BOSS em shared/dados.js) ----------
  // bossVolta: { id do boss: hora (ms, Date.now) em que pode nascer de novo }. O servidor (server/index.js) carrega do banco
  // ao abrir a sala e grava a cada morte (aoBosses), então reiniciar o servidor ou fechar a sala não faz nascer antes.
  carregarBosses(est) { this.bossVolta = est && typeof est === 'object' ? { ...est } : {}; }
  agoraMs() { return this.relogioMs ? this.relogioMs() : Date.now(); } // os testes trocam o relógio
  naArena(b, o, folga = 0) { const A = b.arena; return Math.hypot(o.x - A.x, o.z - A.z) <= A.r + folga; }
  anunciar(texto) { // chat geral, para todo mundo online (todas as salas, pelo servidor)
    const msg = { canal: 'geral', c: 'sistema', nome: 'Age of Embers', texto, hora: Date.now(), sistema: true };
    if (this.aoAnuncio) this.aoAnuncio(msg); else this.receberChat(msg);
  }
  // bosses de mundo (André 2026-11-12: "ficar no chat permanente tá poluindo o visual"): faixa na tela de todo mundo
  // online (todas as salas, pelo servidor) que some sozinha; não entra no chat nem no histórico. cor: boss | caiu | mitico
  anunciarTela(cab, titulo, cor = 'boss') {
    const ev = { t: 'anuncio', cab, titulo, cor };
    if (this.aoAnuncioTela) this.aoAnuncioTela(ev); else this.evento(ev);
  }
  listaBosses() { // para o mapa: [id, vivo (1/0), segundos até voltar]
    const agora = this.agoraMs();
    return this.cacas.filter((c) => c.boss).map((c) => { const e = c.vagas[0].e; return [c.boss.id, e && !e.morto ? 1 : 0, e && !e.morto ? 0 : Math.max(0, Math.round(((this.bossVolta[c.boss.id] || 0) - agora) / 1000))]; });
  }
  passoBosses(dt) {
    // poças (lava, veneno): quem fica dentro recebe o efeito de novo a cada segundo
    for (let i = this.camposBoss.length - 1; i >= 0; i--) {
      const f = this.camposBoss[i]; f.t -= dt;
      if (f.ate <= this.tempo || f.b.morto) { this.camposBoss.splice(i, 1); continue; }
      if (f.t > 0) continue;
      f.t = 1;
      for (const j of this.inimigosDe(f.b)) if (Math.hypot(j.x - f.x, j.z - f.z) < f.r && !(!j.caverna && naAreaSegura(j.x, j.z))) this.efeitoNoHeroi(j, f.sk.ef, f.b);
    }
    this._bossT = (this._bossT ?? 0) - dt; if (this._bossT > 0) return;
    this._bossT = 1;
    const agora = this.agoraMs();
    let mudou = false;
    this.cacas.forEach((c, ci) => {
      if (!c.boss) return;
      const vg = c.vagas[0];
      if (vg.e || (this.bossVolta[c.boss.id] || 0) > agora) return;
      if (!this.nascerNaCaca(c, ci, vg)) return;
      this.virarBoss(vg.e, c); mudou = true;
      const B = c.boss.def;
      this.anunciarTela('BOSS DE MUNDO APARECEU', `${B.nome}, ${B.titulo} · ${B.regiao} · Nv ${B.nivel}`);
    });
    this._bossLista = (this._bossLista ?? 0) - 1;
    if (mudou || this._bossLista <= 0) { this._bossLista = 10; this.evento({ t: 'bosses', l: this.listaBosses() }); }
  }
  virarBoss(e, c) {
    const B = c.boss.def;
    Object.assign(e, { bm: c.boss.id, nome: B.nome, vidaMax: Math.round(e.vidaMax / (NIVEL_INIMIGO.vidaMobs ?? 1) * B.vida * (COMBATE_BOSS.vidaExtra ?? 1)), dano: Math.round(e.dano * B.dano), bmEsc: B.esc,
      skillCd: COMBATE_BOSS.primeiraSkill, skillI: 0, skillSeq: 0, furia: false, semAlvo: 0, arena: { x: c.def.x, z: c.def.z, r: c.def.r } });
    e.vida = e.vidaMax;
  }
  // ---------- títulos (André 2026-11-12, TITULOS em shared/dados.js) ----------
  // vitória sobre um monstro: conta para os títulos de caça; boss de mundo e chefe da história dão o título na hora
  titulosDaVitoria(j, c) {
    const p = j.prog; p.abates = (p.abates | 0) + 1;
    for (const [id, t] of Object.entries(TITULOS)) if ((c.bm && t.cond.boss === c.bm) || (c.hc && t.cond.hc === c.hc)) this.ganharTitulo(j, id);
    this.conferirTitulos(j);
    if (!j.bot && p.abates % 10 === 0) { j.progSujo = true; this.avisarProg(j); } // André 2026-12-08: o contador X / N dos títulos anda de 10 em 10
  }
  // os títulos que o progresso já merece (caça, profissão, atos da história) entram na lista. quieto: sem faixa (ao entrar)
  conferirTitulos(j, quieto = false, semAvisoHist = false) {
    for (const id of titulosNovos(j.prog)) this.ganharTitulo(j, id, quieto || (semAvisoHist && !!TITULOS[id].cond.hist));
  }
  ganharTitulo(j, id, quieto = false) {
    const p = j.prog, T = TITULOS[id];
    if (!T || p.tit.tem.includes(id)) return;
    p.tit.tem.push(id); j.progSujo = true;
    if (!quieto && !j.bot) this.evento({ t: 'aviso', para: j.id, texto: `Título novo: ${T.nome} (${T.txt})` });
    if (!quieto) this.avisarProg(j);
  }
  bossMorreu(c) {
    if (BOSSES_MUNDO[c.bm]?.dg) { c.skillSeq++; c.voando = false; return; } // chefe de dungeon: o prêmio é o baú da corrida
    const B = BOSSES_MUNDO[c.bm], h = B.volta[0] + Math.random() * (B.volta[1] - B.volta[0]);
    this.bossVolta[c.bm] = this.agoraMs() + Math.round(h * 3600e3);
    this.aoBosses?.({ ...this.bossVolta });
    c.skillSeq++; c.voando = false;
    const quem = [...(c.atacantes || [])].map((id) => this.jogadores.get(id)?.nome).filter(Boolean);
    this.anunciarTela('BOSS DE MUNDO DERROTADO', `${B.nome} caiu${quem.length ? ' para ' + (quem.length > 3 ? `${quem.slice(0, 2).join(', ')} e mais ${quem.length - 2}` : quem.join(', ')) : ''}! Volta em umas ${h.toFixed(1).replace('.', ',').replace(',0', '')} h`, 'caiu');
    this._bossLista = 0;
  }
  // um passo do boss com alvo (ou sem). true = ele está ocupado (lançou uma skill), o resto do passoInimigo não roda
  passoBoss(b, alvo, dt) {
    if (!alvo) {
      b.semAlvo += dt;
      if (b.semAlvo > COMBATE_BOSS.reset && (b.vida < b.vidaMax || b.furia)) { // largaram ele: volta inteiro (nada de matar aos pouquinhos)
        b.vida = b.vidaMax; b.furia = false; b.atacantes = null; b.skillCd = COMBATE_BOSS.primeiraSkill; b.skillI = 0;
      }
      return false; // anda de volta para o meio (b.casa) pelo passoInimigo
    }
    b.semAlvo = 0;
    if (b.skillCd > 0) return false;
    const B = BOSSES_MUNDO[b.bm], sk = B.skills[b.skillI++ % B.skills.length];
    b.skillCd = sk.cd * (b.furia ? COMBATE_BOSS.furiaCd : 1);
    this.lancarSkillBoss(b, sk, alvo);
    return true;
  }
  // chefe da história com skills (CHEFES_HISTORIA: Arauto, Sentinela, Vesper): com alguém perto e a vez da skill
  // chegou (o tempo corre no passoInimigo, mesmo batendo), solta a próxima. true = ocupado (o resto do passoInimigo não roda)
  passoChefeSkills(b, alvo, dt) {
    const C = CHEFES_HISTORIA[b.hc]; if (!C?.skills) return false;
    if (!alvo || b.skillCd > 0 || b.trava > 0) return false;
    const sk = C.skills[b.skillI++ % C.skills.length];
    b.skillCd = sk.cd;
    this.lancarSkillBoss(b, sk, alvo);
    return true;
  }
  // monstro comum com golpe especial (TIPOS_INIMIGO.skills; André 2026-12-14: o Golem de Magma líder "usasse um skill de
  // range" no lugar do Warrok): o tempo corre sempre; solta quando o herói está na faixa de distância (longe: [mín, máx] m)
  passoTipoSkills(b, t, alvo, dt) {
    if (b.skillCd == null) { b.skillCd = t.skills[0].cd * 0.5; b.skillI = 0; b.skillSeq = 0; }
    b.skillCd -= dt;
    if (!alvo || b.skillCd > 0 || b.trava > 0) return false;
    const sk = t.skills[b.skillI % t.skills.length], d = dist(alvo, b);
    if (sk.longe && (d < sk.longe[0] || d > sk.longe[1])) return false;
    b.skillI++; b.skillCd = sk.cd;
    this.lancarSkillBoss(b, sk, alvo);
    return true;
  }
  // a fase nova (Vesper): 'esquecer' = a Névoa faz o time de quem luta parar (os amigos da IA e os jogadores do time
  // ficam presos e o app apaga os nomes do time) e depois volta; 'fundir' = cresce, bate mais forte e chama o covil
  faseChefe(b, F) {
    const perto = [...this.jogadores.values()].filter((j) => !j.morto && dist(j, b) < 30);
    if (F.fala) for (const j of perto) if (!j.bot) this.evento({ t: 'aviso', para: j.id, texto: F.fala });
    if (F.k === 'esquecer') {
      const ids = new Set();
      for (const j of perto) for (const id of j.time?.membros || []) ids.add(id);
      for (const j of perto) if (!j.bot) {
        const outros = (j.time?.membros || []).filter((id) => id !== j.id);
        this.evento({ t: 'esquecer', para: j.id, dur: F.dur, ids: outros });
      }
      for (const id of ids) {
        const o = this.jogadores.get(id); if (!o || o.morto) continue;
        if (o.bot) this.efeitoNoHeroi(o, { atordoa: F.dur }, b); // o amigo da IA para e esquece (não bate em ninguém)
      }
      if (F.volta) this.depois(F.dur, () => { for (const j of perto) if (!j.bot && this.jogadores.get(j.id) === j) this.evento({ t: 'aviso', para: j.id, texto: F.volta }); });
    } else if (F.k === 'fundir') {
      b.esc = +(b.esc * (F.esc || 1.5)).toFixed(2); b.dano = Math.round(b.dano * (F.dano || 1));
      if (b.sp?.caca != null) this.invocarDoBoss(b);
    }
  }
  // ponto dentro da arena (o boss não pula para fora)
  naArenaPonto(b, x, z, folga = 1) { const A = b.arena, d = Math.hypot(x - A.x, z - A.z), m = A.r - folga; return d <= m ? { x, z } : { x: A.x + (x - A.x) / d * m, z: A.z + (z - A.z) / d * m }; }
  lancarSkillBoss(b, sk, alvo) {
    const seq = ++b.skillSeq, dano = b.dano * (b.furia ? COMBATE_BOSS.furiaDano : 1);
    this.virarPara(b, alvo);
    const r = (n) => r2(n), formas = [];
    let fim = null; // para onde o boss vai (salto, voo, investida, sumir)
    if (sk.k === 'salto' || sk.k === 'voo') { fim = this.naArenaPonto(b, alvo.x, alvo.z); formas.push({ f: 'c', x: r(fim.x), z: r(fim.z), r: sk.r }); }
    else if (sk.k === 'pedra') formas.push({ f: 'c', x: r(alvo.x), z: r(alvo.z), r: sk.r });
    else if (sk.k === 'area' || sk.k === 'uivo') formas.push({ f: 'c', x: r(b.x), z: r(b.z), r: sk.r });
    else if (sk.k === 'cone') formas.push({ f: 'v', x: r(b.x), z: r(b.z), ry: r(b.ry), a: sk.alcance, ang: sk.ang });
    else if (sk.k === 'investida') {
      let L = sk.comp; while (L > 2 && !this.naArena(b, { x: b.x + Math.sin(b.ry) * L, z: b.z + Math.cos(b.ry) * L }, -1)) L -= 1;
      fim = { x: b.x + Math.sin(b.ry) * L, z: b.z + Math.cos(b.ry) * L };
      formas.push({ f: 'l', x: r(b.x), z: r(b.z), ry: r(b.ry), a: L, l: sk.larg });
    } else if (sk.k === 'sumir') {
      fim = this.naArenaPonto(b, alvo.x - Math.sin(alvo.ry) * 1.8, alvo.z - Math.cos(alvo.ry) * 1.8);
      formas.push({ f: 'c', x: r(fim.x), z: r(fim.z), r: sk.r });
    } else if (sk.k === 'pocas') {
      const herois = this.inimigosDe(b).filter((j) => this.naArena(b, j, COMBATE_BOSS.solta));
      for (let i = 0; i < sk.n; i++) {
        const j = herois[i % Math.max(1, herois.length)] || alvo, a = Math.random() * TAU, d = i < herois.length ? 0 : 2 + Math.random() * 4;
        const p = this.naArenaPonto(b, j.x + Math.cos(a) * d, j.z + Math.sin(a) * d, 0);
        formas.push({ f: 'c', x: r(p.x), z: r(p.z), r: sk.r });
      }
    }
    if (sk.k === 'voo' || sk.k === 'sumir') b.voando = true; // no ar (ou sumido): ninguém acerta
    b.trava = sk.aviso + 0.5; b.acao = null; b.anim = A.swordIdle;
    this.evento({ t: 'bossSkill', id: b.id, k: sk.k, nome: sk.nome, dur: sk.aviso, formas, ef: this.corDoEfeito(sk.ef), fica: sk.fica || 0, ...(sk.bola ? { bola: 1 } : {}) });
    b.perigo = { formas, ate: this.tempo + sk.aviso }; // o cérebro dos NPCs (shared/cerebro.js) vê a área marcada no chão e sai dela
    this.evento({ t: 'preparo', id: b.id, dur: sk.aviso });
    this.depois(sk.aviso, () => {
      if (b.morto || b.skillSeq !== seq) return;
      b.voando = false;
      if (fim) { b.x = fim.x; b.z = fim.z; if (b.cr) { const q = noDungeon(this.corridas?.get(b.cr)?.D, b.x, b.z); if (q) { b.y = q.y; b._dg = { x: b.x, z: b.z, y: b.y }; } } else b.y = Math.max(0, relevo(b.x, b.z)); this.colidir(b); }
      if (sk.k === 'sumir') this.virarPara(b, alvo);
      b.acao = { nome: A.slash, ts: 1.2, segurar: false }; b.acaoSeq++;
      for (const j of this.inimigosDe(b)) if (formas.some((F) => this.dentroDaForma(F, j))) this.golpeBoss(b, j, sk, dano);
      if (sk.k === 'pocas' && sk.fica) for (const F of formas) this.camposBoss.push({ x: F.x, z: F.z, r: F.r, ate: this.tempo + sk.fica, t: 1, b, sk });
      if (sk.k === 'uivo') this.invocarDoBoss(b);
      this.evento({ t: 'bossGolpe', id: b.id, k: sk.k, formas, ef: this.corDoEfeito(sk.ef) });
    });
  }
  corDoEfeito(ef) { return !ef ? 'dano' : ef.dot ? ef.dot.k : ef.congela ? 'congela' : ef.lento && !ef.atordoa ? 'lento' : 'atordoa'; }
  dentroDaForma(F, o) {
    const dx = o.x - F.x, dz = o.z - F.z, d = Math.hypot(dx, dz);
    if (F.f === 'c') return d <= F.r + 0.3;
    if (F.f === 'v') return d <= F.a + 0.3 && (d < 1 || Math.abs(angDif(Math.atan2(dx, dz), F.ry)) <= F.ang / 2);
    const fx = Math.sin(F.ry), fz = Math.cos(F.ry), ao = dx * fx + dz * fz, lado = Math.abs(dx * fz - dz * fx); // linha: ao longo e de lado
    return ao >= -1 && ao <= F.a + 1 && lado <= F.l / 2 + 0.3;
  }
  golpeBoss(b, j, sk, dano) {
    if (j.morto || j.tipo !== 'jogador') return;
    if (j.defesa >= 1 || j.arrancada) { this.evento({ t: 'esquiva', id: j.id, de: b.id }); return; } // rolou ou deu dash na hora: escapou
    if (!j.caverna && naAreaSegura(j.x, j.z)) return;
    if (sk.dano > 0) this.ferir(j, dano * sk.dano, b);
    if (!j.morto) this.efeitoNoHeroi(j, sk.ef, b);
  }
  // efeito de skill de boss no herói: preso (atordoa, congela, derruba: não anda nem age), lento e dano por segundo
  efeitoNoHeroi(j, ef, b) {
    if (!ef || j.morto) return;
    const preso = ef.atordoa || ef.congela || ef.derruba;
    if (preso) {
      if (!((j.presoAte || 0) > this.tempo)) j.presoEm = { x: j.x, z: j.z };
      j.presoAte = Math.max(j.presoAte || 0, this.tempo + preso);
      if (j.canal) this.cancelarCanal(j.id, 'Atordoado');
      j.trava = Math.max(j.trava || 0, preso); j.acao = null; j.fila = null; j.montado = null;
      j.presoEf = ef.congela ? 'congela' : ef.derruba ? 'derruba' : 'atordoa'; // o ícone em cima da barra de vida (bfJogador)
      this.evento({ t: 'efeito', id: j.id, ef: ef.congela ? 'congela' : ef.derruba ? 'derruba' : 'atordoa', dur: preso });
    }
    if (ef.lento) { j.lentoH = { k: ef.lento.k, ate: this.tempo + ef.lento.dur }; this.evento({ t: 'efeito', id: j.id, ef: 'lento', k: ef.lento.k, dur: ef.lento.dur }); }
    if (ef.dot) {
      const D = ef.dot, n = Math.max(1, Math.round(j.vidaMax * D.dps)); j.dots ||= []; // dps = fração da vida máxima do herói por segundo (vale igual em todo nível)
      const ja = j.dots.filter((d) => d.k === D.k);
      if (ja.length >= (D.max || 1)) { const v = ja.reduce((a, d) => (d.ate < a.ate ? d : a)); v.ate = this.tempo + D.dur; v.n = n; }
      else j.dots.push({ k: D.k, n, ate: this.tempo + D.dur, t: 1, de: b });
      this.evento({ t: 'efeito', id: j.id, ef: D.k, dur: D.dur, n: Math.min(D.max || 1, ja.length + 1) });
    }
  }
  // um tique de sangramento, veneno ou queimadura: tira direto da vida (a defesa já valeu no golpe que causou)
  feridaDot(j, d) {
    if (j.morto || (!j.caverna && naAreaSegura(j.x, j.z)) || this.entrando(j)) return;
    j.vida = Math.max(0, j.vida - d.n); j.combateAte = this.tempo + ESTAMINA.combate;
    if (j.bot && d.de && d.de.tipo !== 'jogador') j.golpeDe = golpeDe(d.de);
    this.evento({ t: 'dano', alvo: j.id, n: d.n, dot: d.k });
    if (j.vida <= 0) this.morrer(j, d.de);
  }
  invocarDoBoss(b) {
    if (b.cr) return this.invocarDaCorrida(b); // chefe da dungeon
    const ci = b.sp.caca, c = this.cacas[ci];
    for (const vg of c.vagas.slice(1)) if (!vg.e && this.nascerNaCaca(c, ci, vg)) {
      const a = Math.random() * TAU; vg.e.x = b.x + Math.cos(a) * 3; vg.e.z = b.z + Math.sin(a) * 3; this.colidir(vg.e);
      vg.e.casa = { x: c.def.x, z: c.def.z };
    }
  }
  dropBoss(c, j) {
    const B = BOSSES_MUNDO[c.bm], D = B.drop, p = j.prog, ganhou = [];
    const por = (it) => { if (filtrado(p, it)) return; const q = guardarQueCabe(p.mochila, it); if (q) ganhou.push({ nome: nomeItem(it), r: it.r ?? -1, k: it.k, n: q }); if (q < (it.n || 1)) this.evento({ t: 'aviso', para: j.id, texto: `Mochila cheia! ${nomeItem(it)} ficou no chão` }); };
    const ouro = Math.round((c.nivel || 1) * (DROP_BOSS.ouro[0] + Math.random() * (DROP_BOSS.ouro[1] - DROP_BOSS.ouro[0])) * (ECONOMIA.ouroBoss ?? 1));
    if (ouro) { p.ouro += ouro; this.caixa(j, 'boss', ouro); }
    // mesma penalidade de nível do chefe de campo/história (DROP_NIVEL, André 2026-11-29): poção é comum; peça, catalisador,
    // Mítico e Tomo são valiosos (somem com 11+ níveis acima do boss). Ouro não muda.
    const fc = fatorDropNivel(c.nivel, p.nivel, false, DROP_NIVEL), fv = fatorDropNivel(c.nivel, p.nivel, true, DROP_NIVEL);
    if (Math.random() < fc) por({ k: 'pocao', n: DROP_BOSS.pocao[0] + Math.floor(Math.random() * (DROP_BOSS.pocao[1] - DROP_BOSS.pocao[0] + 1)) });
    const pecas = Object.keys(ITENS).filter(ehEquip);
    if (Math.random() < fv) por({ k: pecas[Math.floor(Math.random() * pecas.length)], r: 1 }); // monstro só solta até Rara (André 2026-11-06)
    const cat = () => (Math.random() < 0.5 ? CATALISADOR.arma : CATALISADOR.armadura);
    if (Math.random() < fv) por({ k: cat()[D.cat], n: 1 });
    if (!j.bot && Math.random() < LORE.drop.boss * fv) this.loreDrop(j, por); // roupa de Lore (André 2026-12-16: 30%)
    if (!B.dg) por({ k: 'selo_partido', n: 2 + Math.floor(Math.random() * 2) }); // passes das grutas (Dungeons de Aethra, André 2026-12-03)
    if (Math.random() < D.mitico * fv) {
      por({ k: cat()[3], n: 1 });
      this.anunciarTela('CATALISADOR MÍTICO', `${j.nome} ganhou um de ${B.nome}!`, 'mitico');
    }
    if (Math.random() < DROP_BOSS.tomo * fv) {
      const sk = Object.keys(HABS).filter((k) => HABS[k].tomo && HABS[k].libera <= p.nivel && (p.habs[k]?.nv || 1) < SKILL_MAX);
      if (sk.length) { const h = sk[Math.floor(Math.random() * sk.length)]; por({ k: 'tomo', h, nv: Math.max(NIVEL_SEM_TOMO + 1, (p.habs[h]?.nv || 1) + 1), n: 1 }); }
    }
    this.evento({ t: 'drop', para: j.id, x: r2(c.x), z: r2(c.z), ouro, itens: ganhou, boss: 1 });
    this.avisarProg(j);
  }

  // ---------- buffs e debuffs na barra de vida (André 2026-11-25) ----------
  // Lista curta [código, fim, valor] por corpo. "fim" é absoluto (s do relógio da Simulacao; comida em ms do relógio do
  // servidor), assim a lista só muda quando o efeito entra, renova ou sai: a foto por área de interesse (server/visao.js,
  // parte FIXO) manda de novo só nessa hora. fim 0 = enquanto durar (clã, mesa). O app desenha o ícone e a dica (buffs.gd).
  bfJogador(j) {
    const t = this.tempo, r = [], f1 = (x) => Math.round(x * 10) / 10;
    if (j.claB) r.push(['cla', 0, j.claB.dano, j.claB.xp]); // o Bônus do clã: todo corpo em clã, jogador ou bot (André 2026-12-20)
    if (j.mesa) r.push(['mesa', 0, j.mesa]); // recruta: despensa cheia (+) ou com fome (-), shared/cla.js
    const B = j.prog?.buff; if (B && ITENS[B.k]?.buff && B.ate > (this._bfMs ||= Date.now())) r.push(['co', B.ate, B.k]);
    if (j.prog?.banq?.ate > (this._bfMs ||= Date.now())) r.push(['banq', j.prog.banq.ate, JANTAR.buff.dano]);
    if (j.prog?.xp2?.ate > (this._bfMs ||= Date.now())) r.push(['xp2', j.prog.xp2.ate, 1]); // Poção de XP (Loja da Arena): ms, como a comida // Banquete do clã (shared/jantar.js): ms, como a comida
    if (j.escudo && j.escudo.ate > t) r.push(['escudo', f1(j.escudo.ate), j.escudo.n]);
    if ((j.presoAte || 0) > t) r.push([j.presoEf || 'atordoa', f1(j.presoAte), 0]);
    if (j.lentoH && j.lentoH.ate > t) r.push(['lento', f1(j.lentoH.ate), j.lentoH.k]);
    if (j.vuln && j.vuln.ate > t) r.push(['vuln', f1(j.vuln.ate), j.vuln.k]);
    if (j.dots?.length) { const v = {}; for (const d of j.dots) if (d.ate > t) { const o = (v[d.k] ||= [d.k, 0, 0]); o[1] = Math.max(o[1], f1(d.ate)); o[2]++; } r.push(...Object.values(v)); }
    return r;
  }
  bfInimigo(e) {
    const t = this.tempo, r = [], f1 = (x) => Math.round(x * 10) / 10;
    if (e.parado > t && e.ef) r.push([e.ef === 'congelado' ? 'congela' : 'atordoa', f1(e.parado), 0]);
    if (e.lento?.ate > t) r.push(['lento', f1(e.lento.ate), e.lento.k]);
    if (e.vuln?.ate > t) r.push(['vuln', f1(e.vuln.ate), e.vuln.k]);
    return r;
  }

  // ---------- o que vai para a tela ----------
  // preguica (o passo do servidor, server/index.js): os monstros não saem na hora. foto.inimigos vira a lista inteira só
  // quando alguém lê (o JSON dos apps antigos e do site) e foto.inimigosLeves (fora das chaves: o JSON não vê) deixa a área
  // de interesse (server/visao.js) pegar o lugar de cada um e montar só os de perto de algum celular. A mesma lista: o
  // fotoInimigo só lê o monstro e o relógio, e nada mexe neles entre a foto e o fim do envio (2026-12-08, desempenho do
  // servidor: os ~540 monstros eram ~0,6 ms por passo na Oracle, e o celular só vê os de até 92 m). Sem preguica (testes e
  // ferramentas), a lista sai na hora, como antes
  foto(preguica = false) {
    const roupa = (eq) => ['cabeca', 'corpo', 'pernas', 'pes', 'capa'].map((l) => (eq?.[l] ? eq[l].k + eq[l].r : '')).filter(Boolean).join(',');
    this._bfMs = Date.now(); // bfJogador: o relógio da comida, uma vez por foto
    const E = this.inimigos, fi = (e) => this.fotoInimigo(e);
    // cada corpo sai direto num objeto só (2026-12-07, desempenho do servidor: a foto sai a cada passo para os ~580 corpos, e
    // cada "...corpo(c)" e "...(cond ? {...} : {})" montava objetos de passagem; na Oracle a foto era ~1,9 ms de ~14 por passo).
    // O mesmo texto: as mesmas chaves na mesma ordem (a que só entra numa condição entra no mesmo lugar; a que troca de valor,
    // roupa e esc, fica no lugar da primeira vez), as mesmas contas e as funções chamadas na mesma ordem
    const f = {
      tempo: r2(this.tempo),
      jogadores: [...this.jogadores.values()].map((j) => {
        const o = { id: j.id, x: r2(j.x), y: r2(j.y), z: r2(j.z), ry: r2(((j.ry % TAU) + TAU) % TAU), vida: Math.round(j.vida), vidaMax: j.vidaMax,
          morto: j.morto, anim: j.anim, acao: j.acao, acaoSeq: j.acaoSeq, nome: j.nome, criando: !!j.criando, mana: Math.round(j.mana), manaMax: j.manaMax, nivel: j.prog.nivel, sta: Math.round(j.sta), staMax: j.staMax, coleta: j.coleta?.no || null,
          roupa: roupa(j.prog.equip), // o que aparece no corpo para os outros: "peitoral3,capa1"
          semCapacete: !!j.prog.semCapacete, // capacete escondido pelo dono: os outros também não veem
          semLore: !!j.prog.semLore, // roupa de Lore escondida pelo dono (godot lore.gd)
          semCapa: !!j.prog.semCapa }; // capa escondida pelo dono (André 2026-12-18)
        if (j.roupaFixa) o.roupa = roupa(j.roupaFixa); // a Cecília: aparência fixa do look B (as peças de verdade são outras)
        if (j.espia && this.jogadores.get(j.espia)) o.espia = j.espia; // "Ver" o recruta (shared/cla.js): a visão do servidor fica em volta dele
        o.tit = j.prog.tit?.uso || null; // título em uso (aparece em cima da cabeça para todos)
        o.cn = this.nomeClaFoto(j); // nome do clã em cima da cabeça (André 2026-11-26)
        o.pt = j.prog.gu?.m === this.guerraMes?.m ? patenteDe(pontosGuerra(j.prog.gu)).i : 0; // Patente de Guerra do mês (escudo em cima da cabeça; 0 = Recruta)
        if (j.prog.guilda?.r >= 7 && this.vantagensDe(j).marca) o.gss = 1; // vantagem SS da Guilda: "SS" no nome para todos
        o.pack = j.prog.pack?.k || null; o.veiculo = j.veiculo || null; // pack nas costas e veículo (os outros veem)
        const bd = j.bordo ? this.fotoBordo(j) : null; if (bd) o.bd = bd; // bd: o lugar no navio (fotoBordo)
        o.escudo = j.escudo && j.escudo.ate > this.tempo ? j.escudo.n : 0; o.build = j.build; o.visual = j.visual; o.aparencia = j.aparencia || null; o.modo = j.modo; o.missoes = j.missoes; o.montado = j.montado || null; o.caverna = !!j.caverna;
        if (j.corrida) o.cr = j.corrida;
        o.cds = Object.fromEntries(Object.entries(j.cds).map(([k, v]) => [k, r2(Math.max(0, v - this.tempo))])); o.bf = this.bfJogador(j);
        if (j.bot) o.bot = 1; // bot: a Cecília (só o dono conversa)
        if (this.racaDe(j) !== RACA_PADRAO) o.raca = this.racaDe(j); // Chama x Geada: a raça (só quem não é da Chama) e se está na zona de guerra
        o.guerra = j.guerra ? 1 : 0; o.prot = this.protegido(j) ? 1 : 0; // guerra/prot sempre (0 ou 1): a foto por área de interesse só manda o que mudou, e o app mira na outra raça por eles (André 2026-11-22)
        if (j.radarGuerraAte > this.tempo && !j.bot) o.rg = Math.ceil(j.radarGuerraAte - this.tempo);
        return o;
      }),
      inimigos: preguica ? null : E.map(fi), // com preguica: logo abaixo
      // veios das zonas de mineração e árvores já batidos: [id, cargas que sobram, s para voltar] (quem entra depois também vê)
      veios: [...this.veiosComuns].filter(([, v]) => v.volta > this.tempo).map(([id, v]) => [id, v.n, r2(v.volta - this.tempo)]),
      // árvores plantadas (shared/plantio.js): server/visao.js manda só as de perto, uma vez, com o tempo para ficar adulta
      plantadas: this.fotoPlantadas(), agoraMs: this.agoraMs(),
      // spots de pesca que estão na água agora: [id, tipo (comum/raro/epico), x, z]
      spots: this.spots.filter((v) => v.ativo).map((v) => [v.id, v.tipo, r2(v.x), r2(v.z)]),
      // FASE 1: packs no chão [g, tipo, x, z] e veículos ['c'|'n'|'b', dono, x, z, ry, nv, packs, quebrado, dirigindo]
      carga: this.fotoCarga(),
    };
    if (preguica) { // a chave inimigos fica no mesmo lugar (redefinir não muda a ordem das chaves)
      let ini = null;
      Object.defineProperty(f, 'inimigos', { get: () => (ini ??= E.map(fi)), enumerable: true, configurable: true });
      Object.defineProperty(f, 'inimigosLeves', { value: new InimigosDaFoto(this, E) });
    }
    return f;
  }
  // um monstro na foto (o que o app recebe dele)
  fotoInimigo(e) {
    const o = { id: e.id, x: r2(e.x), y: r2(e.y), z: r2(e.z), ry: r2(((e.ry % TAU) + TAU) % TAU), vida: e.vida, vidaMax: e.vidaMax,
      morto: e.morto, anim: e.anim, acao: e.acao, acaoSeq: e.acaoSeq, nome: e.nome, tipo: e.tipo, v: e.v, nivel: e.nivel };
    if (e.hc) { o.hc = e.hc; o.esc = e.esc; o.cor = e.cor; }
    if (e.cr) { o.cr = e.cr; if (e.bm) { o.esc = e.esc; o.bm = e.bm; } }
    o.ef = e.parado > this.tempo ? e.ef : e.lento?.ate > this.tempo ? 'lento' : null; o.bf = this.bfInimigo(e);
    return o;
  }
}
// os monstros de uma foto com preguica (Simulacao.foto): E é a lista dos monstros na hora da foto. lugares() dá o x e o z
// de cada um como na foto (r2); foto(i) monta o monstro i (fotoInimigo) na hora em que um celular perto precisa
class InimigosDaFoto {
  constructor(sim, E) { this.sim = sim; this.E = E; }
  lugares() {
    const E = this.E, n = E.length, X = new Float64Array(n), Z = new Float64Array(n);
    for (let i = 0; i < n; i++) { X[i] = r2(E[i].x); Z[i] = r2(E[i].z); }
    return { X, Z };
  }
  foto(i) { return this.sim.fotoInimigo(this.E[i]); }
}
// packs e transportes (FASE 1): as funções de shared/transporte.js entram na Simulacao
Object.assign(Simulacao.prototype, Transporte);
Object.assign(Simulacao.prototype, Amiga);
Object.assign(Simulacao.prototype, Reputacao); // reputação e Favor com outros clãs (André 2026-12-04, shared/reputacao.js)
Object.assign(Simulacao.prototype, Patente); // Patente de Guerra (André 2026-11-26, shared/patente.js)
Object.assign(Simulacao.prototype, Kit);
Object.assign(Simulacao.prototype, Plantio); // árvores plantadas (André 2026-11-16)
Object.assign(Simulacao.prototype, Diarias); // missões diárias (André 2026-11-16)
Object.assign(Simulacao.prototype, Revanche); // revanche do líder de clã bot (shared/revanche.js)
Object.assign(Simulacao.prototype, Cla); // clã e recrutas (André 2026-11-22, shared/cla.js)
Object.assign(Simulacao.prototype, Leve); // modo leve pelo painel do clã (André 2026-11-25, shared/leve.js)
Object.assign(Simulacao.prototype, MissaoCla); // Missão do Clã em grupo (André 2026-11-23, shared/missao-cla.js)
Object.assign(Simulacao.prototype, Corrida); // Dungeons de Aethra (André 2026-12-03, shared/corrida.js)
Object.assign(Simulacao.prototype, Base); // base do clã (André 2026-11-22, shared/base.js)
Object.assign(Simulacao.prototype, Cidade); // a base é a cidade do clã: Era, prédios e farm (shared/cidade.js)
Object.assign(Simulacao.prototype, Jantar); // jantar do clã (André 2026-11-25, shared/jantar.js)
Object.assign(Simulacao.prototype, TimeClas); // time entre líderes de clã, um grupo por clã (André 2026-11-27, shared/time-clas.js)
Object.assign(Simulacao.prototype, Guilda); // Guilda dos Aventureiros: contratos e ranks F a SS (André 2026-11-18)
Object.assign(Simulacao.prototype, Economia); // livro-caixa da economia (André 2026-11-16)
Object.assign(Simulacao.prototype, Duelo); // duelo (André 2026-11-17)
Object.assign(Simulacao.prototype, Guerra);
Object.assign(Simulacao.prototype, Caravana); // caravana de pack do clã bot (André 2026-12-01, shared/caravana.js) // Chama x Geada (André 2026-11-18, shared/guerra.js)
Object.assign(Simulacao.prototype, Arena); // Arena PvP 3x3 Geada x Chama (André 2026-11-21, shared/arena.js)
Object.assign(Simulacao.prototype, LeilaoBots); // os bots compram e vendem no leilão (André 2026-11-21, shared/leilao-bots.js)
// o amigo virtual (contexto da Cecília ou do Dario) pelo corpo, pelo id ou pela conta; null = não é amigo virtual
Simulacao.prototype.amigoIaDe = function (o) {
  if (!o) return null;
  return this.amigosIa.find((x) => (typeof o === 'string' ? x.AMIGA.id === o || x.AMIGA.conta === o : x.amiga === o)) || null;
};
