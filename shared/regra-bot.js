// REGRA ÚNICA DOS BOTS (André 2026-12-02: "meus recrutas, os recrutas do Dário, os recrutas dos Geadas, são todos o mesmo
// cérebro. Todos os líderes têm o mesmo cérebro dos recrutas, com a diferença do adicional de cuidar do clã").
// Todo bot que não é jogador real segue as regras daqui, sem exceção: recruta do jogador, recruta de clã bot (Geada e Dário),
// membro antigo (Kira, Lis, Cecília...) e líder. O líder só soma as tarefas de líder (ordens, carrinho, pack, base, caravana).
// - VIGOR limita o farm: com ordem de farmar, todos param em CARAVANA.vigorPiso (20%).
// - MORAL limita o grind (próximos PRs): diária, zera à meia-noite, cai até 0 com 3 h de grind sozinho; no time com
//   jogador real a XP é normal. Online ou offline tanto faz.
// TRAVA (ferramentas/testes/regra-unica-bots.mjs, roda em todo PR): falha se aparecer regra nova separando um tipo de bot
// do outro fora deste arquivo. Regra de bot nova entra AQUI, valendo para todos.
import { CARAVANA, MORAL, FERRAMENTAS_FAZENDA, LEILAO_BOT, CLA, CLAS_NPC, MINA, CORRIDA, TOTENS, naBaseSegura, BOT_MORTES, CATALISADOR, ITENS, DUNGEONS, DIARIAS, BOSSES_MUNDO, taxaTotem, ENCOMENDA, PLANADOR, correnteEm, MOVIMENTO, HEROI, MONTARIAS, ESTAMINA } from './dados.js';
import { territorioDe } from './base.js';
import { contar, tirar, pecasGastas, vigorAgora } from './progresso.js';
import { zonaFechadaEm } from './historia.js';
import { planejarRota, terraId } from './rota.js';
import { custoPack, capacidadeCarrinho } from './transporte.js';
import { noDungeon, rotaNaDungeon } from './dungeon.js';
import { TUNEIS, dentroDaCaverna, pontoDoTunel } from './caverna.js';
import { relevo, chaoDoRelevo, noLago } from './relevo.js';

// o clã de qualquer bot, no formato de claDoRecruta ({ bot, C, E, conta } ou { conta do líder }): recruta do jogador, recruta
// Geada/Dário, membro antigo e líder (André 2026-12-03: o Baú do Clã dentro da base vale igual para todos, shared/base.js)
export function claDoBot(sim, x) {
  if (!x?.AMIGA) return null;
  if (membroDeCla(x)) return sim.claDoRecruta?.(x) || null;
  const C = CLAS_NPC.find((o) => o.lider === x.AMIGA.id);
  return C ? { bot: true, C, conta: x.AMIGA.conta, E: sim.clasNpc?.[C.id] } : null;
}
// a base desse clã (clã bot: 'n' + id; clã de jogador: 'j' + conta do líder), igual para todos
export function baseDoClaBot(sim, K) {
  if (!K) return null;
  if (K.bot) return sim.baseDoClaNpc?.(K.C) || null;
  return K.conta != null ? sim.basesCla?.['j' + String(K.conta).replace(/[^\w]/g, '').slice(0, 30)] || null : null;
}
// o papel do bot: 'lider' (líder de clã bot) ou 'recruta' (todos os outros: o cérebro é o mesmo)
export function papelBot(ctx) { return ctx?.AMIGA ? (ctx.liderClaBotAmiga?.() ? 'lider' : 'recruta') : null; }
// é membro de algum clã (do jogador ou bot), com ordem dada por um líder?
// o líder de clã bot também (André 2026-12-03: "não tínhamos combinado do líder e os recrutas serem o mesmo cérebro?"): ele se dá
// a mesma ordem de recurso que dá aos recrutas (cla.js ordensLiderNpc, E.eu) e roda a mesma coleta, treino, ferramenta e entrega
export function membroDeCla(ctx) { const A = ctx?.AMIGA; return !!A && !!(A.recruta || A.clanpc || ctx.fixoClaNpc?.(ctx) || ctx.liderClaBotAmiga?.()); }
// o vigor que fica guardado quando a ordem é farmar (vMax: o vigor máximo dele)
export function pisoVigorOrdem(vMax) { return CARAVANA.vigorPiso * vMax; }

// ---------- MORAL DO DIA (MORAL.dia) ----------
// o dia de Brasília (vira à meia-noite): o mesmo do contador de grind (a.grind)
// (a data de um dia é escrita uma vez: perguntam centenas de vezes por passo)
let diaN = NaN, diaTxt = '';
export const diaBrasilia = (t = Date.now()) => {
  const n = Math.floor((t - 3 * 3600e3) / 864e5);
  if (n !== diaN) { diaTxt = new Date(t - 3 * 3600e3).toISOString().slice(0, 10); diaN = n; }
  return diaTxt;
};
// dias entre duas datas 'AAAA-MM-DD' (b - a)
const diasEntre = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
export const moralDoDiaLigada = () => !!(MORAL.ligado && MORAL.dia?.ligado);
// horas da curva 'cai' de 100 a 0 (~3,56 h); a do dia é esticada para MORAL.dia.horas
const horasCurva = () => { let v = 100, h = 0; for (const [de, r] of MORAL.cai) if (v > de) { h += (v - de) / r; v = de; } return h; };
const escala = () => horasCurva() / MORAL.dia.horas;
// a moral (0 a 100) depois de seg segundos de grind sozinho no dia
export function moralDoGrind(seg) {
  let v = 100, h = Math.max(0, seg) / 3600 * escala();
  for (const [de, r] of MORAL.cai) { if (v <= de) continue; const t = (v - de) / r; if (t >= h) return Math.max(0, v - r * h); v = de; h -= t; }
  return 0;
}
// o contrário: quantos segundos de grind sozinho levam a moral até v
export function segDaMoral(v) {
  v = Math.max(0, Math.min(100, v)); let x = 100, h = 0;
  for (const [de, r] of MORAL.cai) { if (x <= de) continue; if (v >= de) return (h + (x - v) / r) * 3600 / escala(); h += (x - de) / r; x = de; }
  return h * 3600 / escala();
}
// o contador do dia no corpo do bot ({ dia, seg }): vira à meia-noite
export function grindDoDia(a, t = Date.now()) { const dia = diaBrasilia(t); if (a.grind?.dia !== dia) a.grind = { dia, seg: 0 }; return a.grind; }
export function moralDoDia(a, t = Date.now()) { return moralDoGrind(grindDoDia(a, t).seg); }
// segundos de grind sozinho que ainda rendem XP hoje
export function grindQueSobra(a, t = Date.now()) { return Math.max(0, MORAL.dia.horas * 3600 - grindDoDia(a, t).seg); }
// no time com um jogador de verdade: XP normal e o tempo não conta (André 2026-12-02: "usar o seu tempo livre para upar
// seus recrutas ou ajudar o seu lado")
// no time com um jogador real que está perto (até r m): o bot está lutando junto dele. Longe, o time não segura a volta para
// casa depois de 5 quedas (BOT_MORTES): 2026-12-02 o Dário, no time do André mas caçando sozinho na Ilha do Meio, morreu 5
// vezes em 2 min renascendo no totem da Vila da Maré e nunca voltou para a base
export function timeJuntoDeJogador(sim, a, r = 80) { return !!a?.time?.membros?.some((id) => { const o = sim.jogadores?.get(id); return !!o && !o.bot && Math.hypot(o.x - a.x, o.z - a.z) <= r; }); }
export function timeComJogadorReal(sim, a) { return !!a?.time?.membros?.some((id) => { const o = sim.jogadores?.get(id); return !!o && !o.bot; }); }
// quanto a XP, o ouro e o drop valem agora (a.moXp): moral/100, sem piso; 1 no time com jogador real
export function xpDaMoral(sim, a) { return !moralDoDiaLigada() || timeComJogadorReal(sim, a) ? 1 : Math.round(moralDoDia(a) / 100 * 1000) / 1000; }
// moral baixa (MORAL.dia.troca): na escolha dele, caçar quase não rende mais; prefere outra coisa (não é trava: ordem e
// time com jogador real seguem caçando)
export function moralBaixa(sim, a) { return moralDoDiaLigada() && !timeComJogadorReal(sim, a) && moralDoDia(a) <= (MORAL.dia.troca ?? 0); }
// conta dt segundos de grind sozinho (fora do time com jogador real)
export function contarGrind(sim, a, dt) { if (dt > 0 && !timeComJogadorReal(sim, a)) grindDoDia(a).seg += dt; }

// ---------- CAMPO DE CAÇA ----------
// a faixa dos campos do nível (ordenados do mais forte): acima de GUERRA.tregua (só lado da raça até lá), os 3 mais fortes para
// todo bot (André 2026-12-02: "depois que ela puder, ela vai pros bichos nível 60"); até lá, o gosto dele (rotina.campo)
export function faixaCampoBot(ladoSo, gosto) { return !ladoSo ? [0, 3] : { alto: [0, 3], medio: [1, 4], baixo: [2, 6], longe: [0, 99] }[gosto] || [0, 3]; }
// CAMPO DO NÍVEL (André 2026-12-03: "por que Gael grindou 90 minutos e tá em 41, enquanto Renata e Sigrun grindou 117, 103
// minutos e tá bem abaixo"): os campos ficam de 2 a 5 níveis um do outro (do Nv 1 ao 30, de 5 em 5), e a faixa pela posição
// na lista (os 3 mais fortes; o gosto "medio" do 2º ao 4º, o "baixo" do 3º ao 6º) mandava bot Nv 23 para campo Nv 10 e bot
// Nv 54 para campo Nv 47: 6% a 20% do XP de um bicho do nível dele (xpNivel, shared/progresso.js). Só entra na faixa campo
// até CAMPO_ABAIXO níveis abaixo do bot (XP de 60% para cima); sem nenhum tão perto, o mais forte que ele aguenta. A faixa
// do gosto e os 3 mais fortes valem dentro disso. ok: os campos que ele pode, do mais forte para o mais fraco.
export const CAMPO_ABAIXO = 4;
export function camposDoNivelBot(ok, nivel, faixa) {
  const perto = ok.filter((c) => (c.nivel || 1) >= nivel - CAMPO_ABAIXO), base = perto.length ? perto : ok.slice(0, 1);
  const l = base.slice(faixa[0], faixa[1]);
  return l.length ? l : base.slice(0, 3);
}

// OURO DO LÍDER BOT (André 2026-12-02, todos os líderes de clã bot): primeiro a reserva do cofre (semana dos recrutas e taxa
// da base, mais 20%: encherCofreNpc); o ouro NOVO que entra na bolsa depois disso vai metade para subir o clã de nível
// (E.fundo) e metade fica na bolsa para o equipamento dele. Clã no nível máximo: tudo para o equipamento (o fundo volta).
// Com o cofre abaixo da reserva, nada é repartido (o ouro vai para o cofre). E.ouroL: a bolsa depois da última repartição.
export const FUNDO_CLA_PARTE = 0.5;
export function repartirOuroLider(E, L, { baixo = false, claMax = false } = {}) {
  const p = L?.prog; if (!E || !p) return false;
  let mexeu = false;
  if (claMax && (E.fundo | 0) > 0) { p.ouro = (p.ouro | 0) + (E.fundo | 0); E.fundo = 0; mexeu = true; }
  else if (!baixo && !claMax && Number.isFinite(E.ouroL)) {
    const v = Math.floor(Math.max(0, (p.ouro | 0) - E.ouroL) * FUNDO_CLA_PARTE);
    if (v > 0) { p.ouro -= v; E.fundo = (E.fundo | 0) + v; mexeu = true; }
  }
  E.ouroL = p.ouro | 0;
  return mexeu;
}

// ---------- LADO DO MAPA ----------
// todo bot coleta, minera, pesca e planta só no lado da raça dele ou em terra livre (André 2026-12-02: "só tem geada no mapa
// ali perto da clareira... eles não estão ficando no lado deles"): acabava a árvore/o veio e ia para o próximo mais perto,
// atravessando a divisa. true = (x, z) é do lado da outra raça
// André 2026-12-02 (remoção aprovada): "acabou esse lance de farmar só do seu lado... Isso é para tudo, para todos, em todas
// as situações. Eles podem farmar em qualquer lado, a qualquer momento, qualquer bot, qualquer líder." Coletar, pescar,
// minerar, plantar e fazer pack: nenhum bot filtra mais por lado (recruta, líder, membro, livre, online ou offline). Fica a
// função (todos os caminhos passam por ela) para a trava ferramentas/testes/regra-unica-bots.mjs. O grind (campo de caça
// por nível, faixaCampoBot) não muda.
export function ladoInimigoBot() { return false; }

// ---------- LUGAR QUE MATA (ronda de 2026-12-05) ----------
// A Moana (Chama Nv 58) morreu 16 vezes entre 05:30 e 06:05 na cabeceira leste da Ponte do Rio dos Juncos, a 61 m do totem
// do Juncal (a vila da Geada): ia plantar a árvore do dia num quadrado dali (o livre mais perto da casa dela, no limite dos
// 600 m do Porto de Vael), a Geada a matava, ela renascia no Juncal (o totem mais perto) e voltava para o mesmo quadrado.
// A volta para casa depois de 5 quedas (BOT_MORTES) a levava para a Clareira, e de lá ela voltava para o mesmo lugar.
// Agora todo bot lembra onde caiu na guerra (as LUGAR_QUE_MATA.max últimas, por LUGAR_QUE_MATA.dura ms) e, sozinho, não
// escolhe lugar de plantar, coletar ou pescar a menos de LUGAR_QUE_MATA.raio m de lá. Farmar em qualquer lado continua
// valendo (André 2026-12-02): o que sai da lista é só o lugar onde ele acabou de morrer
export const LUGAR_QUE_MATA = { raio: 60, dura: 3600e3, max: 8 };
const agoraBot = (ctx) => (ctx?.agoraMs ? ctx.agoraMs() : Date.now());
// uma vez por queda (cabecaAmiga): j.quedaDe.guerra vem de Simulacao.morrer (quem deu o golpe final foi da outra raça)
export function lembrarQuedaBot(ctx, j) {
  if (!j?.ia || !j.quedaDe?.guerra) return;
  const L = (j.ia.quedasGuerra ||= []);
  L.push({ x: Math.round(j.x), z: Math.round(j.z), t: agoraBot(ctx) });
  while (L.length > LUGAR_QUE_MATA.max) L.shift();
}
// (x, z) está a menos de LUGAR_QUE_MATA.raio m de onde o bot caiu na guerra há menos de LUGAR_QUE_MATA.dura ms
export function lugarQueMataBot(ctx, j, x, z) {
  const L = j?.ia?.quedasGuerra; if (!L?.length) return false;
  const t = agoraBot(ctx), R = LUGAR_QUE_MATA;
  return L.some((q) => t - q.t < R.dura && Math.hypot(q.x - x, q.z - z) < R.raio);
}

// ---------- DESISTE DA REGIÃO (André 2026-12-09, opção B) ----------
// O Thorvald (Geada Nv 81) morreu 25 vezes em 38 min (09/12, 05:57-06:35) na saída leste de Aurora, a 100 m do totem onde
// renascia, pelos recrutas do Dário e do Leandro que trabalhavam ali. A volta para casa (BOT_MORTES) disparou no fim de
// cada rodada de 3 ou 4 mortes, mas em casa ele voltava à vida normal e o campo do nível dele ficava ali do lado: 4 a 5
// min depois morria de novo no mesmo lugar (7 rodadas). André 2026-12-09: "na quinta morte ele desistiria e iria fazer
// outra coisa". Agora, quando a volta para casa dispara, todo bot também desiste da região onde caiu: por
// DESISTE_REGIAO.dura ms, num círculo de DESISTE_REGIAO.raio m em volta do lugar da queda (o mesmo tamanho dos "campos
// vizinhos" da revanche), ele não escolhe campo de caça (nem o do material pedido), lugar de coletar, pescar ou plantar,
// nem viaja de totem para um totem lá dentro. Passar por dentro a caminho de outro lugar continua podendo; renascer
// continua no totem mais perto. Até DESISTE_REGIAO.max regiões ao mesmo tempo; fica no corpo (j.desistiu) e vai no save
// do bot (o servidor reinicia a cada merge e a desistência não pode sumir junto)
export const DESISTE_REGIAO = { raio: 220, dura: 30 * 60e3, max: 4 };
// as regiões que ainda valem (do corpo ou do save), sem lixo: [{ x, z, ate }]
export function regioesValidasBot(v, t = Date.now()) {
  return (Array.isArray(v) ? v : []).filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.z) && Number.isFinite(q.ate) && q.ate > t)
    .slice(-DESISTE_REGIAO.max).map((q) => ({ x: q.x, z: q.z, ate: q.ate }));
}
// a volta para casa disparou (Simulacao, ao renascer): desiste da região em volta de (x, z), onde ele caiu
export function desistirRegiaoBot(sim, j, x, z) {
  if (!j?.bot || !Number.isFinite(x) || !Number.isFinite(z)) return;
  const t = agoraBot(sim), L = (j.desistiu = regioesValidasBot(j.desistiu, t));
  L.push({ x: Math.round(x), z: Math.round(z), ate: t + DESISTE_REGIAO.dura });
  while (L.length > DESISTE_REGIAO.max) L.shift();
  sim.amigosIa?.find((o) => o.amiga === j)?.guardarAmiga?.(); // já no save
}
// (x, z) fica numa região de que o bot desistiu, e o tempo ainda não passou
export function regiaoDesistidaBot(ctx, j, x, z) {
  const L = j?.desistiu; if (!L?.length) return false;
  const t = agoraBot(ctx), R = DESISTE_REGIAO.raio;
  return L.some((q) => q.ate > t && Math.hypot(q.x - x, q.z - z) < R);
}

// ---------- A VOLTA DEPOIS DAS QUEDAS: CASINHA PRIMEIRO, SENÃO O TOTEM DE CASA (André 2026-12-09) ----------
// Antes, a volta das 5 quedas (BOT_MORTES) pagava o totem até a vila da raça (Geada: Juncal, 450 de ouro; Chama: Clareira, 50),
// do ouro da bolsa dele, a cada volta, e nunca usava a casinha. André 2026-12-09: "Mas se ele tiver o recall, ele usa"; e,
// depois de ver que o totem mais perto fora da área de risco (#1433) saía mais caro (Último Pouso 950, Vila da Maré 600):
// "Não, simplifica. Vamos voltar", com o Juncal (ponto de partida da Geada) custando 50 como a Clareira (dados.js TOTENS,
// partida). Agora (amiga.js voltaBaseAmiga):
// 1. renasceu no totem de casa da raça: já está em casa, nada a fazer;
// 2. casinha pronta (a mesma do jogador, VOLTA_VILA: 8 s parado, recarga de 10 min): vai de graça até o Baú do Clã
//    (recallRecruta); perto dele (menos de CLA.recall.min m) já está em casa;
// 3. sem casinha (em recarga, sem clã ou sem baú no mapa): o totem de casa da raça (BOT_MORTES.base: Geada no Juncal, Chama
//    na Clareira), pagando 50 como um jogador; sem ouro, vai andando até lá. De casa segue a vida normal (barco ou outro totem).
// o lugar da casinha deste bot (o Baú do Clã), ou null. ctx = o contexto do bot
export function casaDaVoltaBot(ctx) {
  const K = claDoBot(ctx, ctx);
  return K ? ctx.lugarBauCla?.(K) || null : null;
}
// a árvore pronta da cidade do clã: bot só corta com ordem de lenha do líder (o botão de função do recruta ou o líder pedindo no
// time); no Livre e por conta própria, nunca (André 2026-12-26: "bot não corta madeira, mesmo pronta, na cidade, a não ser a
// mando do líder"). Igual para todo clã. ctx = o contexto do bot
export function ordemDeLenhaBot(ctx) {
  const K = claDoBot(ctx, ctx), fn = K?.m?.find((o) => o.id === ctx.AMIGA.id)?.fn || K?.E?.fx?.[ctx.AMIGA.id]?.fn;
  if (fn?.k === 'recurso' && ENCOMENDA.recursos[fn.r]?.coleta === 'lenha' && !ctx.modoLivreAmiga()) return true;
  return ctx.amiga?.ia?.atividade === 'lenha' && !!ctx.amigaDono && ctx.corpoLiderDe?.(ctx)?.id === ctx.amigaDono;
}
// a CASA de todo bot (André 2026-12-21: "acabei com as cidades e as casas de recrutas, precisamos reajustar a rotina tanto
// dos recrutas quanto dos líderes"): as vilas fixas por nível saíram (o Porto de Vael do Nv 50 e Aurora do Nv 100 viraram
// mato) e bot não tem mais lote nem casa. Quem é de clã mora na CIDADE DO CLÃ, em volta do Armazém (o Baú do Clã): volta para
// lá depois de caçar, descansa lá, coleta e planta perto dela. Sem clã (ou sem cidade no mapa), a casa da raça de antes
// (NPC_VIDA.moradia; a Geada no Juncal). Vale igual para recruta do jogador, recruta de clã bot, membro antigo e líder.
export const CASA_BOT = { raio: 12, cache: 10 }; // raio: o canto dele em volta do Armazém (m); cache: s de jogo entre buscas
export function casaCidadeBot(ctx) {
  // guardada por bot (26/12): o ctx de cada bot é uma janela da mesma Simulacao (contextoDeAmigo), então um campo só valia para
  // todos: por 10 s a cidade do primeiro que perguntava virava a casa dos 57, de qualquer clã e raça
  const t = ctx.tempo || 0, M = (ctx._casaCidade ||= new Map()), id = ctx.AMIGA?.id, c = M.get(id);
  if (c && t - c.t < CASA_BOT.cache && t >= c.t) return c.p;
  const b = casaDaVoltaBot(ctx), p = b ? { nivel: 0, nome: 'a cidade do clã', x: b.x, z: b.z, r: CASA_BOT.raio } : null;
  M.set(id, { t, p });
  return p;
}
// ---------- EVOLUIR O EQUIPAMENTO (André 2026-12-21: "eles só estão fazendo reforço, mas eles não evoluem o equipamento...
// as pedras que eles ganham para fazer upgrade, não vi ninguém usando até hoje") ----------
// bau: em casa, pega do Baú do Clã o material da evolução que falta (amiga.js materialEvoluirDoBauAmiga); perto: m do Baú;
// semLeilao: a poupança da meta do leilão não segura a síntese (líderes Nv 73-88 juntavam para um "Cajado Épico" no leilão e
// nunca tinham os 8 mil livres; a síntese já faz o Épico)
// fundir: a barra que falta para evoluir sai do minério do Baú do Clã (3 minérios e 1 do fogo por barra, o da FORNALHA)
// pedir: o líder põe o material da evolução de cada um (com o catalisador já na mochila) nas ordens de farmar do clã, abaixo da
// obra da cidade (cla.js faltaClaNpc); recurso de cada item
export const EVOLUIR_BOT = { bau: true, perto: 25, semLeilao: true, pedir: 0.9,
  fundir: { barra_cobre: { min: 'minerio_cobre', n: 3, fogo: 'lenha' }, barra_ferro: { min: 'minerio_ferro', n: 3, fogo: 'carvao' } },
  recurso: { couro: 'couro', tecido: 'tecido', barra_cobre: 'cobre', barra_ferro: 'ferro', cristal: 'cristal', lenha: 'lenha' } };
// a estação (bigorna ou bancada) mais perto onde ele evolui: as públicas das vilas ou a da forja pronta da cidade do clã dele, como
// o jogador (estacaoPerto). null = nenhuma aberta
export function estacaoEvoluirBot(ctx, j, k) {
  const l = (ctx.mapa.estacoes || []).filter((o) => o.k === k && !zonaFechadaEm(j.prog, o.x, o.z));
  const B = ctx.baseDaForja?.(j), F = B && ctx.basesDesenho?.[B.k]?.forja;
  if (F) l.push(k === 'bancada' ? { k, x: F.bx, z: F.bz } : { k, x: F.x, z: F.z });
  const d = (o) => Math.hypot(o.x - j.x, o.z - j.z);
  return l.filter((o) => o.x != null).sort((a, b) => d(a) - d(b))[0] || null;
}
// evoluir ao passar pela cidade do clã, também com ordem do líder (simulado de guerra 26/12: a evolução só acontecia na volta para casa
// da caçada solta; quem protege, ataca ou farma por ordem fica quase o dia todo nela, e 9 recrutas Nv 95+ estavam 8 de 8 Raro com o
// selo, o material e o ouro na mochila). Está na cidade dele e já pode evoluir (ou sintetizar) por ali: faz e volta para a ordem.
// raio: m do Baú do Clã; perto: m até a estação ou a alquimista; olha: s entre as conferidas; dura: s no máximo
export const EVOLUIR_CIDADE_BOT = { raio: 60, perto: 90, olha: 20, dura: 90 };
export function evoluirNaCidadeBot(ctx, j, dt) {
  const C = EVOLUIR_CIDADE_BOT, ia = j.ia; let ev = ia.evoCidade;
  if (!ev) {
    if (ctx.tempo < (ia.evoCidadeT || 0)) return false;
    ia.evoCidadeT = ctx.tempo + C.olha;
    if (j.corrida || j.fabrica || j.coleta || j.pesca || j.bordo || j.veiculo || ia.av?.fase === 'evoluir' || ia.av?.fase === 'sintese') return false;
    const K = claDoBot(ctx, ctx), casa = K && ctx.lugarBauCla?.(K), d = (o) => Math.hypot(o.x - j.x, o.z - j.z);
    if (!casa || d(casa) > C.raio) return false;
    ctx.materialEvoluirDoBauAmiga(j);
    const evo = ctx.evoluirQualAmiga(j), sin = evo ? null : ctx.sinteseQualAmiga(j), P = evo || sin?.porta || sin;
    if (!P || d(P) > C.perto) return false;
    ev = ia.evoCidade = { evo, sin, ate: ctx.tempo + C.dura }; ia.viagem = null;
  }
  if (ev.evo ? ctx.evoluirSozinhoAmiga(j, ev, dt) : ctx.sinteseSozinhoAmiga(j, ev, dt)) { ia.evoCidade = null; ia.evoCidadeT = 0; ia.viagem = null; }
  return true;
}
// o material da evolução que falta a cada bot do clã que já tem o catalisador: { item: quantos } (ctxs: os contextos deles)
export function materialEvoluirClaBot(ctxs) {
  const o = {};
  for (const x of ctxs) {
    const a = x.amiga, P = a && x.pecaEvoluirAmiga?.(a); if (!P) continue;
    const kc = Object.keys(P.R.usa).find((k) => ITENS[k]?.catalisador); if (kc && contar(a.prog.mochila, kc) < 1) continue;
    for (const [k, n] of Object.entries(P.R.usa)) if (k !== kc && EVOLUIR_BOT.recurso[k]) { const f = n - contar(a.prog.mochila, k); if (f > 0) o[k] = (o[k] | 0) + f; }
  }
  return o;
}
const _sinCusto = () => CATALISADOR.sintese.custo;
// quantos do catalisador k ele tem ou consegue fazer na alquimista, juntando em cadeia os de baixo (10 Raros = 1 Épico...)
export function catalisadorAlcancavelBot(mochila, k) {
  const I = ITENS[k]; if (!I?.catalisador) return 0;
  const L = CATALISADOR[I.catalisador]; let n = 0;
  for (let cr = 1; cr <= I.cr; cr++) { const c = _sinCusto()[cr]; n = contar(mochila, L[cr - 1]) + (cr > 1 && c && cr <= CATALISADOR.sintese.ate ? Math.floor(n / c.n) : 0); }
  return n;
}
// qual catalisador sintetizar agora para chegar ao cr pedido: desce enquanto faltar o de baixo (o Lendário pede 10 Épicos;
// sem eles, faz um Épico primeiro)
export function degrauSinteseBot(mochila, tipo, cr) {
  const L = CATALISADOR[tipo];
  while (cr > 2 && contar(mochila, L[cr - 2]) < (_sinCusto()[cr]?.n || Infinity)) cr--;
  return cr;
}
// o totem da volta sem casinha: o de casa da raça dele (BOT_MORTES.base), ou null
// O Totem da cidade do próprio clã vem antes (André 2026-12-19: os bots usam os totens da cidade): é em casa e de graça.
export function totemDaVoltaBot(ctx, j) {
  const k = ctx.baseDe?.(j)?.k, c = k && (ctx.totensCidade?.() || []).find((t) => t.k === k);
  if (c) return c;
  const id = BOT_MORTES.base[ctx.racaDe?.(j)];
  return (id && TOTENS.lista.find((t) => t.id === id)) || null;
}
// ---------- LOJA E ALQUIMISTA DA CIDADE ALIADA (André 2026-12-24: "tem uma vila do clã, tem que ser do meu, Chama... em vez de
// ir lá para a minha vila vender minhas coisas, eu vendo na do lado"; "o alquimista também, o que fica mais fácil pra ele")
// ----------
// Voltando da caça ou da coleta, o bot vende (e conserta) na Ferraria ou na Vendinha da mesma raça que ficar mais perto, se
// isso encurta o caminho em pelo menos `ganho` m sobre a volta para casa; descansa ali e segue. Peça gasta pede a Ferraria.
// A conta é pela estrada ou pelo totem (planoTotemAmiga: bolso, névoa e raça valem), e cada ouro da taxa pesa `ouroM` m.
// Vai para casa como antes: com o recurso que o clã pediu (levarBauRecruta vem antes), com a moral do dia no fim, com
// catalisador na mochila e a evolução pronta para sair em casa (evoluiEmCasaBot) ou depois de `seguidas` paradas fora de casa.
// olha: quantas lojas compara pela estrada; desiste: s até largar uma loja que não alcança; espera: s até tentar outra vez.
export const LOJA_ALIADA_BOT = { ganho: 150, ouroM: 0.25, seguidas: 3, olha: 3, desiste: 600, espera: 1800 };
// metros da viagem do bot até p (com a taxa do totem pesada), Infinity se não chega. Em outra terra sem totem que sirva, ele vai
// de barquinho, reto (marAmiga): vale a reta. Antes dava Infinity para tudo e quem caçava em Aurora nunca escolhia a loja
// aliada do caminho (24/12, servidor de verdade: 12 líderes, 0 paradas em 8 h)
export function custoViagemBot(ctx, j, p) {
  const r = planejarRota(ctx.mapa, j, p), T = ctx.planoTotemAmiga(j, p, r);
  if (!T) {
    if (!r.bloqueio) return r.metros;
    const a = terraId(j.x, j.z), b = terraId(p.x, p.z);
    return b > 0 && a !== b ? Math.hypot(p.x - j.x, p.z - j.z) : Infinity;
  }
  return T.metros + (T.para.cidade ? ctx.taxaTotemCidade(j, T.de, T.para) : taxaTotem(T.de, T.para)) * LOJA_ALIADA_BOT.ouroM;
}
// o NPC de ofício da raça dele que custa menos para chegar, até `teto` m; null = nenhum
export function oficioAliadoBot(ctx, j, funcoes, teto = Infinity) {
  const d = (o) => Math.hypot(o.x - j.x, o.z - j.z);
  const l = (ctx.oficiosDaRaca?.(ctx.racaDe?.(j) || 'chama', funcoes) || [])
    .filter((o) => !zonaFechadaEm(j.prog, o.x, o.z) && !lugarQueMataBot(ctx, j, o.x, o.z) && !regiaoDesistidaBot(ctx, j, o.x, o.z))
    .sort((a, b) => d(a) - d(b)).slice(0, LOJA_ALIADA_BOT.olha);
  let m = null, mc = teto;
  for (const o of l) { const c = custoViagemBot(ctx, j, o); if (c < mc) { mc = c; m = o; } }
  return m;
}
// vale voltar para casa para evoluir a peça da vez (P)? Só se ela sai lá: profissão e vigor bastam, e o material está na mochila ou no
// Baú do Clã (com a barra que ele funde, EVOLUIR_BOT.fundir). 26/12, servidor de verdade: bot guarda dezenas de selos e runas; faltando
// a barra ou a profissão, um selo na mochila bastava para nunca vender na loja aliada do caminho
export function evoluiEmCasaBot(ctx, j, P, kc) {
  if (['nivel', 'libera', 'vigor'].includes(ctx.motivoEvoluirAmiga(j, P.R)) || vigorAgora(j.prog.vigor) < P.R.vigor) return false;
  const K = claDoBot(ctx, ctx), bau = K && ctx.bauDoCla?.(K)?.itens || [];
  return Object.entries(P.R.usa).every(([k, n]) => {
    if (k === kc) return true;
    const F = EVOLUIR_BOT.fundir[k], falta = n - contar(j.prog.mochila, k) - contar(bau, k);
    return falta <= 0 || !!F && Math.min(Math.floor(contar(bau, F.min) / F.n), contar(bau, F.fogo)) >= falta;
  });
}
// a loja aliada desta volta, ou null (vai para casa). casa: o ponto da volta de sempre. O motivo da escolha é contado por bot
// (lojaVoltas da simulação), só para o relatório das 9h (server/diario-bots.js)
export function lojaDaVoltaBot(ctx, j, casa) {
  const S = LOJA_ALIADA_BOT, ia = j.ia, V = ((ctx.lojaVoltas ||= {})[ctx.AMIGA.id] ||= {});
  const conta = (m, o = null) => { V[m] = (V[m] | 0) + 1; return o; };
  if (j.time) return conta('time');
  if (ia.levar && ctx.levandoRecruta?.(j)) return conta('levando');
  if (ctx.tempo < (ia.semLojaAte || 0)) return conta('espera');
  if ((ia.lojasSeguidas | 0) >= S.seguidas) return conta('seguidas');
  if (ctx.grindAcabouAmiga(j)) return conta('moral');
  const P = ctx.pecaEvoluirAmiga(j), kc = P && Object.keys(P.R.usa).find((k) => ITENS[k]?.catalisador);
  if (kc && contar(j.prog.mochila, kc) > 0 && evoluiEmCasaBot(ctx, j, P, kc)) return conta('evoluir');
  if (Math.hypot(casa.x - j.x, casa.z - j.z) <= S.ganho) return conta('perto'); // já está do lado de casa
  const gasta = pecasGastas(j.prog).some((x) => x.onde === 'equip' && (j.prog.ouro || 0) >= x.custo);
  const L = oficioAliadoBot(ctx, j, gasta ? ['ferreiro'] : ['ferreiro', 'loja'], custoViagemBot(ctx, j, casa) - S.ganho);
  return conta(L ? 'loja' : 'casa', L); // casa: nenhuma aliada encurta o caminho
}
// veio dentro de caverna (MINA.tunel): o covil da primeira sala é do nível da região. Com o ferro e o cristal só na zona PvP
// (André 2026-12-03, dados.js MINAS_PVP) o veio de ferro da Gruta dos Juncos virou o 2º mais perto do Juncal: bot abaixo do
// nível do covil não entra lá para minerar (morria em loop); acima vai como qualquer jogador. Vale para todo bot.
// GRUTA (simulado de guerra 26/12): o bot ia ao veio de dentro da gruta pelo chão de cima, subia o morro e raspava lá por horas
// (cristal em 1467,1087 e 1825,279); e quem estava lá dentro andava reto contra a rocha. Entra e sai pela boca, pelo meio do
// túnel. Devolve { x, z, dentro } (dentro: já no túnel, anda reto até lá) ou null (não tem gruta no caminho)
const GRUTA = { fora: 3, passo: 3, chega: 4.5 };
const veioDaGruta = (x, z) => { const m = MINA.find((o) => o.tunel && Math.hypot(o.x - x, o.z - z) < o.r + 2); return m ? TUNEIS.find((T) => T.def?.id === m.tunel) || null : null; };
export function rumoGrutaBot(j, x, z) {
  if (j.corrida || j.caverna) return null;
  const alvo = veioDaGruta(x, z), aqui = TUNEIS.find((T) => dentroDaCaverna(T, j.x, j.z, (j.y || 0) + 0.3)) || null;
  if (!alvo && !aqui) return null;
  const T = aqui || alvo, a = T.amostras[0], boca = { x: a.x - a.dx * GRUTA.fora, z: a.z - a.dz * GRUTA.fora };
  if (!aqui) return Math.hypot(boca.x - j.x, boca.z - j.z) > GRUTA.chega ? { ...boca, dentro: false } : { ...pontoDoTunel(GRUTA.passo, 0, T), dentro: true };
  const s = dentroDaCaverna(T, j.x, j.z, (j.y || 0) + 0.3).s;
  if (aqui !== alvo) return s < GRUTA.passo ? { ...boca, dentro: true } : { ...pontoDoTunel(s - GRUTA.passo, 0, T), dentro: true };
  const sa = T.amostras.reduce((m, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(m.x - x, m.z - z) ? q : m)).s;
  return Math.abs(sa - s) <= GRUTA.passo ? { x, z, dentro: true } : { ...pontoDoTunel(s + Math.sign(sa - s) * GRUTA.passo, 0, T), dentro: true };
}
const NIVEL_COVIL = new Map();
export function veioPerigosoBot(ctx, j, no) {
  if (!no?.mina) return false;
  if (!NIVEL_COVIL.has(no.mina)) {
    const m = MINA.find((z) => z.id === no.mina), c = m?.tunel && (ctx.cacas || []).find((k) => k.def?.tunel === m.tunel && !k.def.boss);
    NIVEL_COVIL.set(no.mina, c ? c.def.nivel || 1 : 0);
  }
  return (j.prog?.nivel | 0) < NIVEL_COVIL.get(no.mina);
}

// ---------- TAREFA DE LÍDER: CARRINHO ----------
// o líder sem carrinho (André 2026-12-02: "até eles terem um carrinho, eles deveriam vender tudo... que não for material de usar
// carrinho... uma boa parte eles vendem para NPC... e a outra parte eles jogam na Action House"): guarda só o material do
// carrinho (FERRAMENTAS_FAZENDA.carrinho.custo); null = não é o caso
export function guardaLiderSemCarrinho(ctx, j) {
  if (papelBot(ctx) !== 'lider' || j.prog.carrinho || contar(j.prog.mochila, 'carrinho') > 0) return null;
  const c = { ...FERRAMENTAS_FAZENDA.carrinho.custo };
  // e o minério das barras (3 para 1, a fornalha do líder funde no baú): ele mesmo minera o material do carrinho (2026-12-02)
  if (c.barra_ferro) c.minerio_ferro = c.barra_ferro * 3;
  if (c.barra_cobre) c.minerio_cobre = c.barra_cobre * 3;
  return c;
}
// líder COM carrinho (André 2026-12-02: "se ele não manda, ele pode mesmo farmar também"): o que ele mesmo caça e serve de
// do pack que ele escolheu (packAlvoNpc: o que paga mais agora, de qualquer material) fica na mochila para a
// caravana (temMatCaravana conta a mochila do líder), em vez de ir para a loja. Uma carga cheia do carrinho de cada pack
// GALÕES da caravana (servidor 2026-12-02 20:31: Lobos, Corvos e Presas com carrinho parados em "sem combustível"): o
// tecido e a lenha pedidos eram fixos (10 tecido, 40 lenha = 10 galões = 1,6 km) e a rota que paga mais pede bem mais.
// (desde 25/12 o galão é de milho e carvão: milhoGalaoBot no lugar do tecido)
// Agora vale o que a última rota pediu (E.galQuer, caravana.js galoesNpc), até o tanque. Mesmo valor para pedir, guardar e comprar
export function galoesQuerBot(E) { return Math.max(CARAVANA.galoesMin | 0, E?.galQuer | 0); }
export function milhoGalaoBot(E) { return galoesQuerBot(E) * FERRAMENTAS_FAZENDA.galao.custo.milho; }
export function lenhaGalaoBot(E) { return Math.max(40, galoesQuerBot(E) * FERRAMENTAS_FAZENDA.galao.custo.carvao * 2); } // 2 lenha = 1 carvão
// COMIDA E PLANTA NA BOLSA (André 2026-12-14: "eles ficam com muita fruta na bag desnecessariamente"; o recruta dele tinha 4.600 de
// batata, cenoura e rabanete em 100 dos 160 lugares): comida e o que ele planta nunca iam para a loja nem tinham limite; o leilão
// só leva uma pilha por olhada. Todo bot guarda até LEILAO_BOT.guardaConsumivel de cada (10) e o resto vai para a loja na arrumação
export function comidaGuardaBot(k) { const G = LEILAO_BOT.guardaConsumivel || {}; return G[k] ?? G.comida ?? 10; }
export function guardaLiderPack(ctx, j) {
  if (papelBot(ctx) !== 'lider' || !j.prog.carrinho) return null;
  const k = ctx.packAlvoNpc?.(j), cap = capacidadeCarrinho(j.prog.carrinho), g = {};
  if (k) for (const [it, q] of Object.entries(custoPack(k, j.prog.prof?.mer))) g[it] = Math.max(g[it] || 0, q * cap * (CARAVANA.viagensMat || 1));
  return g;
}

// POÇÃO (André 2026-12-02, todos os bots): nenhum bot compra poção, usa só a que cai dos monstros (como ele joga)
export const BOT_COMPRA_POCAO = false;

// Preço que sobe com a riqueza (André 2026-12-02, LEILAO_BOT.riqueza), igual para todo bot: quanto acima do custo de farmar
// ele aceita pagar por um lote de `preco` tendo `sobra` de ouro livre (0 até riqueza 2x; +10% a cada dobra; teto +50%)
export function sobrePrecoBot(sobra, preco) {
  const R = LEILAO_BOT.riqueza, r = (sobra || 0) / Math.max(1, preco || 0);
  return r <= R.de ? 0 : Math.min(R.teto, R.passo * Math.log2(r / R.de));
}
// o freio do dia: no máximo LEILAO_BOT.riqueza.dia do ouro sobrando (visto na 1ª compra do dia) em compra acima do farmar
export function freioDiaBot(o, sobra, agora = Date.now()) {
  const d = new Date(agora - 3 * 3600e3).toISOString().slice(0, 10);
  if (o.d !== d) Object.assign(o, { d, max: Math.max(0, Math.round((sobra || 0) * LEILAO_BOT.riqueza.dia)), g: 0 });
  return o;
}

// CLÃ RICO (André 2026-12-02: "o nível de gold no cash tá muito alto, eles começam a focar em outra coisa... deixa de ser a
// prioridade... vão procurar madeira na Action House e compram lá, nem que seja do mercado automático"), todo clã bot:
// com o cofre acima da reserva (alvoCofreNpc) passando de CLA_RICO.x vezes o ouro do próximo nível do clã (no mínimo
// CLA_RICO.min), o ouro deixa de ser a prioridade e o NÍVEL DO CLÃ passa à frente:
// - o pack não usa o material do próximo nível (caravana.js temMatCaravana guarda, como já guardava o do upgrade do carrinho);
// - o líder compra o material do nível no leilão (anúncios e a casa, o mercado automático) pagando também com a sobra do
//   cofre, não só com o fundo e a bolsa (leilao-bots.js comprarLeilaoAmiga), com o preço que sobe com a riqueza de sempre.
export const CLA_RICO = { x: 5, min: 20000 };
export function claRicoBot(sobraCofre, nvCla) {
  const N = CLA.niveis[(nvCla || 1) + 1]; if (!N) return false; // clã no máximo: nada a priorizar
  return (sobraCofre || 0) >= Math.max(CLA_RICO.min, CLA_RICO.x * (N.ouro | 0));
}
// o material do próximo nível do clã que o pack deixa de usar quando o clã está rico ({} se não está)
export function guardaNivelClaBot(sobraCofre, nvCla) {
  return claRicoBot(sobraCofre, nvCla) ? { ...(CLA.niveis[(nvCla || 1) + 1]?.mat || {}) } : {};
}

// ---------- DESTRAVA (André 2026-12-02) ----------
// "travou numa pedra por mais de... 10, 15, 20 segundos, eles teleportam 5 metros desse alvo e aí continuam fazendo o que está
// fazendo. A mesma coisa numa muralha... morro, castelo". Todo bot (líder, recruta, membro antigo; online ou offline): querendo
// andar e sem sair de um círculo de `raio` m por `seg` s, aparece `passo` m adiante (sem lugar, `pulo` e 3 m) (para o lado do destino; sem lugar livre
// ali, vira até o lado contrário) num ponto livre (sem parede, pedra, casa, água funda, dentro do mapa) e segue a tarefa.
// Nunca longe: no máximo `pulo` m. Lutando ou fugindo (inimigo a `luta` m) não conta: ali o vai e volta é a luta.
// degrau: no último ponto da rota, depois de degrauFalhas tentativas sem sair do lugar, aparece lá se estiver a até 60 m (amiga.js degrauAmiga)
// NA DUNGEON (2026-12-05, simulação da missão de Dungeon de clã aliado): lá embaixo o bot do time não acha o caminho no
// labirinto (anda reto até o dono e para na parede do corredor) e o destrava de 15 s só pula 4 m. Bot do time (recruta,
// líder aliado, qualquer um) na mesma corrida do dono, a mais de BOT_DUNGEON.longe m por BOT_DUNGEON.seg s sem luta por
// perto: aparece atrás do dono, no chão da dungeon. Vale igual para todo bot.
export const BOT_DUNGEON = { longe: 18, seg: 6, atras: 2.5, luta: 12 };
export function seguirNaDungeonBot(sim, x, j, dono, dt) {
  const ia = j.ia, C = j.corrida && j.corrida === dono?.corrida ? sim.corridas?.get(j.corrida) : null;
  if (!C || j.morto || dono.morto || !sim.naDungeon?.(dono)) { if (ia) ia.dgLonge = 0; return false; }
  const d = Math.hypot(dono.x - j.x, dono.z - j.z);
  if (d <= BOT_DUNGEON.longe || sim.inimigosDe?.(j)?.some((o) => !o.morto && Math.hypot(o.x - j.x, o.z - j.z) < BOT_DUNGEON.luta)) { ia.dgLonge = 0; return false; }
  if ((ia.dgLonge = (ia.dgLonge || 0) + (dt || 0)) < BOT_DUNGEON.seg) return false;
  ia.dgLonge = 0;
  const a = (dono.ry || 0) + Math.PI, q = [[Math.sin(a) * BOT_DUNGEON.atras, Math.cos(a) * BOT_DUNGEON.atras], [0, 0]].map(([ox, oz]) => ({ x: dono.x + ox, z: dono.z + oz })).map((p) => ({ ...p, c: noDungeon(C.D, p.x, p.z) })).find((p) => p.c && Math.abs(p.c.y - (dono.y || 0)) < 1.5);
  if (!q) return false;
  x.teleRegAmiga?.(j, { x: q.x, z: q.z }, 'dungeon: alcançar o dono'); sim.teleportes = (sim.teleportes | 0) + 1;
  Object.assign(j, { x: q.x, z: q.z, y: q.c.y, vy: 0, chao: true, montado: null });
  if (ia) { ia.viagem = null; ia.destrava = { x: j.x, z: j.z, t: sim.tempo }; }
  return true;
}
// SOZINHO NA DUNGEON (André 2026-12-07: "minha recruta tá embaixo da terra... andando que nem uma louca"): depois da missão
// de Dungeon de aliado no Coração de Cristal, a recruta Alma Ferro ficou no labirinto (y -20, debaixo da ilha) sem ninguém do
// time lá dentro: a corrida acabou (ou o dono saiu) e o cérebro dela queria ir trabalhar lá fora, batia na parede do
// corredor e o destrava pulava 4 m a cada 15 s, para sempre. Bot não faz dungeon sozinho (só "no papel"): bot dentro de uma
// dungeon (grade ou túnel depois do selo, abaixo do chão de cima) sem nenhum jogador da corrida dele lá dentro (vivo ou
// esperando a fogueira) sai para fora da boca da gruta: em `seg` s sem corrida aberta (ou sem jogador nela), ou em
// CORRIDA.esvazia s se o jogador dela só está lá fora (saiu ou caiu fora e pode voltar). Vale igual para todo bot.
export const BOT_DUNGEON_SOZINHO = { seg: 5, fundo: 3 }; // fundo: só conta abaixo do chão de cima (a boca a céu aberto é caminho)
// a corrida do bot (a dele ou a do time) ainda aberta, e se tem jogador dela lá dentro ou só no mundo (saiu ou caiu lá fora:
// pode voltar de graça; aí o bot espera o mesmo CORRIDA.esvazia que a corrida vazia esperaria)
export function jogadorDaCorridaBot(sim, j) {
  const C = (j.corrida && sim.corridas?.get(j.corrida)) || sim.corridaDoTime?.(j);
  if (!C || C.acabou) return '';
  let r = '';
  for (const id of C.membros) {
    const o = sim.jogadores.get(id); if (!o || (o.bot && !C.cla)) continue; // a dungeon do clã bot (DUNGEON_CLA): o time todo é de bots
    if (o.corrida === C.id && (o.morto || sim.naCaverna(o))) return 'dentro';
    r = 'fora';
  }
  return r;
}
export function sozinhoNaDungeonBot(sim, j, dt) {
  if (!j.bot || j.morto) { j.dgSo = 0; return false; }
  const G = sim.dungeonEm?.(j.x, j.z, j.y || 0), q = G ? jogadorDaCorridaBot(sim, j) : '';
  if (!G || relevo(j.x, j.z) - (j.y || 0) < BOT_DUNGEON_SOZINHO.fundo || q === 'dentro') { j.dgSo = 0; return false; }
  if ((j.dgSo = (j.dgSo || 0) + (dt || 0)) < (q === 'fora' ? CORRIDA.esvazia : BOT_DUNGEON_SOZINHO.seg)) return false;
  j.dgSo = 0;
  const x = sim.amigoIaDe?.(j), x0 = j.x, z0 = j.z;
  sim.sairDaDungeon(j, G, true);
  if (x?.teleRegAmiga) { const p = { x: j.x, z: j.z }; Object.assign(j, { x: x0, z: z0 }); x.teleRegAmiga(j, p, 'dungeon: saiu sozinho'); Object.assign(j, p); }
  sim.teleportes = (sim.teleportes | 0) + 1;
  if (j.ia) { j.ia.viagem = null; j.ia.destrava = { x: j.x, z: j.z, t: sim.tempo }; }
  return true;
}
// ---------- CONTORNO (André 2026-12-23) ----------
// "se existir algum obstáculo, o bot vai detectar e contornar o prédio. Porque amanhã eu posso estar com outro layout da
// cidade... ou mudar a base completa de lugar": nada de mapa fixo de cidade. Preso (paredeAmiga) ou antes do destrava de
// 15 s, o bot olha o chão de verdade em volta dele AGORA (relevo, prédios, muros, cercas, árvores, pedras, água: o mesmo que
// segura o passo dele no servidor) numa grade de `passo` m até `raio` m e acha o caminho mais curto até o alvo; com o alvo
// longe, até o ponto da grade mais perto dele, se esse ponto ficar pelo menos `ganho` m mais perto que onde ele está. Anda
// por esses pontos; sem caminho, cai no desvio e no destrava de antes. Vale igual para todo bot (regra única)
export const BOT_CONTORNO = { raio: 20, passo: 1, ganho: 3, espera: 2, porPonto: 1.2, chega: 0.7, rente: 4, folga: 0.45 }; // rente/folga: ponto a menos de 0,45 m de uma parede custa 4 passos a mais (amiga.js contornoAmiga: e nenhum passo cruza parede, nem a fina de 0,25 m)
// de, alvo: {x, z}; livre(x, z) -> altura do chão ali ou null (não dá para ficar); sobe(ha, hb) -> dá o passo de a para b;
// parede(xa, za, ha, xb, zb) -> true: tem parede fina no meio do passo (opcional); rente(x, z, h) -> true: o ponto fica colado
// numa parede (opcional: vale, mas custa R.rente a mais, então o caminho passa pelo meio da porta e longe da quina).
// Devolve a lista de pontos (sem o de saída) ou null
export function contornoBot(de, alvo, livre, sobe, R = BOT_CONTORNO, parede = null, rente = null) {
  const n = Math.round(R.raio / R.passo), L = 2 * n + 1, ox = de.x, oz = de.z;
  const X = (i) => ox + (i - n) * R.passo, Z = (k) => oz + (k - n) * R.passo;
  const alt = new Float64Array(L * L).fill(NaN), visto = new Uint8Array(L * L), cola = new Uint8Array(L * L); // cola: 0 = não visto, 1 = longe de parede, 2 = rente
  const h = (c) => { if (Number.isNaN(alt[c])) { const v = livre(X(c % L), Z((c / L) | 0)); alt[c] = v == null ? -Infinity : v; } return alt[c]; };
  const resta = (c) => Math.hypot(X(c % L) - alvo.x, Z((c / L) | 0) - alvo.z);
  const ini = n * L + n; alt[ini] = livre(ox, oz) ?? de.y ?? 0; // onde ele está conta como chão (pode estar encostado na parede)
  const g = new Float64Array(L * L).fill(Infinity), pai = new Int32Array(L * L).fill(-1);
  const fila = [[resta(ini), ini]]; g[ini] = 0;
  const por = (a, b) => { // fila de prioridade simples (heap)
    fila.push([a, b]); let i = fila.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (fila[p][0] <= fila[i][0]) break; [fila[p], fila[i]] = [fila[i], fila[p]]; i = p; }
  };
  const tira = () => {
    const t = fila[0], u = fila.pop(); if (fila.length) { fila[0] = u; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < fila.length && fila[a][0] < fila[m][0]) m = a; if (b < fila.length && fila[b][0] < fila[m][0]) m = b; if (m === i) break; [fila[m], fila[i]] = [fila[i], fila[m]]; i = m; } }
    return t;
  };
  let melhor = ini, dMelhor = resta(ini), fim = -1;
  const d0 = dMelhor;
  while (fila.length) {
    const [, c] = tira(); if (visto[c]) continue; visto[c] = 1;
    const dc = resta(c); if (dc < dMelhor) { dMelhor = dc; melhor = c; }
    if (dc <= R.passo) { fim = c; break; }
    const ci = c % L, ck = (c / L) | 0, hc = h(c);
    for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) {
      if (!di && !dk) continue; const i = ci + di, k = ck + dk; if (i < 0 || k < 0 || i >= L || k >= L) continue;
      const b = k * L + i; if (visto[b]) continue;
      const hb = h(b); if (hb === -Infinity || !sobe(hc, hb)) continue;
      if (parede && parede(X(ci), Z(ck), hc, X(i), Z(k))) continue; // parede fina entre os dois pontos (cai entre os pontos da grade)
      if (di && dk) { const s1 = ck * L + i, s2 = k * L + ci; if (h(s1) === -Infinity || h(s2) === -Infinity || !sobe(hc, h(s1)) || !sobe(hc, h(s2))) continue; } // sem cortar a quina
      const ng = g[c] + (di && dk ? Math.SQRT2 : 1) + (rente && (cola[b] ||= rente(X(i), Z(k), hb) ? 2 : 1) === 2 ? R.rente : 0); if (ng >= g[b]) continue;
      g[b] = ng; pai[b] = c; por(ng + resta(b), b);
    }
  }
  if (fim < 0) { if (d0 - dMelhor < R.ganho) return null; fim = melhor; }
  const l = []; for (let c = fim; c !== ini && c >= 0; c = pai[c]) l.push({ x: X(c % L), z: Z((c / L) | 0) });
  l.reverse();
  // tira os pontos do meio de uma reta (anda direto de quina em quina)
  const r = []; for (let i = 0; i < l.length; i++) { const a = r[r.length - 1] || de, b = l[i], c = l[i + 1]; if (c && Math.abs((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) < 1e-6) continue; r.push(b); }
  return r.length ? r : null;
}
export const BOT_DESTRAVA = { seg: 15, raio: 2.5, passo: 4, pulo: 5, luta: 15, degrau: 60, degrauFalhas: 20, degrauAlto: 2, semAvanco: 90, avanco: 3 }; // semAvanco/avanco: numa viagem, 90 s sem chegar 3 m mais perto do fim também é estar preso (destravaAmiga) // degrauAlto: ponto do meio da rota mais de 2 m acima dele = barranco (sobe em vez de pular o ponto)
// PRESO DE VERDADE (André 2026-12-26: "por que ficam parados se eles teleportam ao travar?"): o destrava de 15 s só olha quem está a
// pé e andando, e pula até 5 m. Ficavam de fora o bot de barquinho batendo na margem, o pendurado na encosta e o que vai e volta (ou
// escala e cai) do mesmo lado de um morro: horas no mesmo lugar no simulado de guerra. Aqui a conta não olha o jeito: tem destino a
// mais de `longe` m, quer ir em `quer` do tempo e em `seg` s não saiu de um círculo de `raio` m = segue de `salto` a `ate` m adiante NO CAMINHO dele
export const BOT_PRESO = { seg: 180, raio: 12, quer: 0.6, longe: 15, salto: 30, ate: 90 };
export function presoLongoBot(ctx, j, dt) {
  const ia = j.ia, Q = BOT_PRESO, v = ia.viagem, D = v && Number.isFinite(v.fx) ? { x: v.fx, z: v.fz } : ia.mira || null, barco = j.veiculo === 'barquinho';
  const zera = () => { ia.presoL = null; return false; };
  if (j.morto || j.corrida || j.caverna || j.criando || j.coleta || j.pesca || j.fabrica || j.troca || j.pvp || j.duelo || j.vila || j.bordo || (j.veiculo && !barco) || (ia.caravana && !barco)
    || (j.combateAte || 0) > ctx.tempo) return zera(); // trabalhando, lutando, canalizando; a caravana tem a conta dela (CARAVANA.empaca)
  const P = ia.presoL;
  if (!P || Math.hypot(j.x - P.x, j.z - P.z) > Q.raio) { ia.presoL = { x: j.x, z: j.z, t: ctx.tempo, quer: 0, dx: null, dz: null }; return false; }
  const e = j.entrada, vai = D && Math.hypot(D.x - j.x, D.z - j.z) > Q.longe;
  if (vai) { P.dx = D.x; P.dz = D.z; if (Math.hypot(e.mx, e.mz) > 0.15 || j.esc || v?.totem) P.quer += dt; }
  const s = ctx.tempo - P.t; if (s < Q.seg) return false;
  if (P.dx == null || P.quer < s * Q.quer) return zera();
  const alvo = { x: P.dx, z: P.dz }, q = adianteNoCaminho(ctx, j, alvo); zera(); if (!q) return false;
  ctx.teleRegAmiga(j, q, 'destrava: preso 3 min'); ctx.teleportes = (ctx.teleportes | 0) + 1; ctx.destravas = (ctx.destravas | 0) + 1;
  if (barco && !q.mar) ctx.guardarBarcoAmiga(j);
  Object.assign(j, { x: q.x, z: q.z, y: q.y, vy: 0, chao: true, esc: null, trava: 0, acao: null, montado: null });
  Object.assign(ia, { viagem: null, contorno: null, destrava: null, desvioParede: null, parede: 0, tentaParede: 0 });
  return true;
}
// o primeiro lugar livre de `salto` a `ate` m daqui, seguindo a rota até o alvo (sem rota, de barco ou para outra terra: na linha
// reta). Nunca entra nem sai do cercado de uma base; no mar só quem já está de barquinho
function adianteNoCaminho(ctx, j, alvo) {
  const Q = BOT_PRESO, barco = j.veiculo === 'barquinho', r = planejarRota(ctx.mapa, j, alvo);
  const pts = r.bloqueio || barco ? [alvo] : r.pontos, bases = Object.values(ctx.basesCla || {}).map((B) => { const D = ctx.cercadaAmiga(B) && ctx.basesDesenho?.[B.k]; return D && { x: B.x, z: B.z, h: D.centro / 2 }; }).filter(Boolean);
  const lado = (x, z) => bases.map((b) => (Math.abs(x - b.x) < b.h && Math.abs(z - b.z) < b.h ? 1 : 0)).join(''), ladoJ = lado(j.x, j.z);
  let q = j, andou = 0;
  for (const p of pts) {
    const m = Math.hypot(p.x - q.x, p.z - q.z), n = Math.max(1, Math.ceil(m / 4));
    for (let i = 1; i <= n; i++) {
      const x = q.x + (p.x - q.x) * i / n, z = q.z + (p.z - q.z) * i / n, d = Math.hypot(x - j.x, z - j.z); andou += m / n;
      if (andou > Q.ate * 3) return null;
      if (d < Q.salto || d > Q.ate || lado(x, z) !== ladoJ) continue;
      const f = noLago(x, z)?.fundo || 0;
      if (barco && f > 1) return { x, z, y: j.y, mar: true };
      const y = ctx.terreno.altura(x, z, j.y + 30);
      if (f < 0.3 && ctx.livreParaHeroi({ prog: j.prog, y }, x, z)) return { x, z, y };
    }
    q = p;
  }
  return null;
}
// o ponto livre: tenta `passo`, `pulo` e 3 m, começando pela direção do destino e abrindo 30° de cada lado até a volta inteira
export function pontoDestrava(livre, x, z, dirX, dirZ) {
  const n = Math.hypot(dirX, dirZ) || 1, a0 = Math.atan2(dirX / n, dirZ / n);
  for (const d of [BOT_DESTRAVA.passo, BOT_DESTRAVA.pulo, 3]) for (const g of [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]) {
    const a = a0 + g * Math.PI / 180, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
    if (livre(px, pz)) return { x: px, z: pz };
  }
  return null;
}
// registro de TODO teleporte de bot (André 2026-12-02: "toda vez que um NPC ou bot for teleportado, fica registrado"; sai no
// relatório das 9h pelo /npcs.json com crachá). Por dia de Brasília: total, por bot, por motivo e os pontos (célula de 10 m)
// que mais travam, com o obstáculo, para corrigir na raiz depois. Só memória do servidor (zera ao reiniciar; o dia anterior fica).
const TELE = { dias: new Map() };
export function registrarTeleporte({ bot, x, z, para, motivo, obst }, agora = Date.now()) {
  const dia = diaBrasilia(agora); let D = TELE.dias.get(dia);
  if (!D) { D = { dia, total: 0, bots: {}, motivos: {}, pontos: new Map(), ultimos: [] }; TELE.dias.set(dia, D); for (const k of [...TELE.dias.keys()].sort().slice(0, -2)) TELE.dias.delete(k); }
  TELE.mudou = true; D.total++; D.bots[bot] = (D.bots[bot] | 0) + 1; D.motivos[motivo] = (D.motivos[motivo] | 0) + 1;
  const ck = `${Math.round(x / 10) * 10},${Math.round(z / 10) * 10}`; let P = D.pontos.get(ck);
  if (!P) { if (D.pontos.size >= 500) return; P = { x: Math.round(x / 10) * 10, z: Math.round(z / 10) * 10, n: 0, bots: {}, obst: {} }; D.pontos.set(ck, P); }
  P.n++; P.bots[bot] = (P.bots[bot] | 0) + 1; if (obst) P.obst[obst] = (P.obst[obst] | 0) + 1;
  D.ultimos.push({ h: new Date(agora - 3 * 3600e3).toISOString().slice(11, 16), bot, motivo, obst: obst || '', de: [Math.round(x), Math.round(z)], ...(para ? { para: [Math.round(para.x), Math.round(para.z)] } : {}) }); if (D.ultimos.length > 60) D.ultimos.shift();
}
// para o relatório: hoje e ontem, com os 15 pontos que mais travam
export function relatorioTeleportes() {
  return [...TELE.dias.values()].map((D) => ({ dia: D.dia, total: D.total, bots: D.bots, motivos: D.motivos, pontos: [...D.pontos.values()].sort((a, b) => b.n - a.n).slice(0, 15), ultimos: D.ultimos.slice(-20) }));
}
export function zerarTeleportes() { TELE.dias.clear(); TELE.mudou = false; }
// o servidor guarda na tabela mundo ('teleportes_bot') a cada minuto que mudou e lê ao subir: o reinício não apaga o dia
export function teleportesParaSalvar() { if (!TELE.mudou) return null; TELE.mudou = false; return [...TELE.dias.values()].map((D) => ({ ...D, pontos: [...D.pontos.values()] })); }
export function carregarTeleportes(est) {
  if (!Array.isArray(est)) return;
  for (const D of est) if (D?.dia && !TELE.dias.has(D.dia)) TELE.dias.set(D.dia, { dia: D.dia, total: D.total | 0, bots: D.bots || {}, motivos: D.motivos || {}, pontos: new Map((D.pontos || []).map((P) => [`${P.x},${P.z}`, P])), ultimos: Array.isArray(D.ultimos) ? D.ultimos.slice(-60) : [] });
}

// ---------- GRUPO NA GUERRA ----------
// André 2026-12-03: o líder de clã bot que vai caçar em área de guerra (fora da zona segura) leva junto os recrutas dele de
// até `faixa` níveis de diferença (Proteger o líder); sem ninguém nessa faixa, vai sozinho como antes. Só o grupo: nada de
// XP de time sem time (André 2026-12-03: "nada de criar regra especial tipo XP bônus sem time ou XP compartilhada sem
// time"); cada um ganha a XP do que bateu, como sempre
export const GRUPO_GUERRA = { ligado: true, faixa: 10 };
export function vaiJuntoNaGuerra(nvLider, nvRecruta) { return GRUPO_GUERRA.ligado && Math.abs((nvLider | 0) - (nvRecruta | 0)) <= GRUPO_GUERRA.faixa; }

// ---------- DIPLOMACIA ENTRE CLÃS ----------
// André 2026-12-04 ("eles não eram para ser meus recrutas... eram clones normais que a gente podia se aliar"; CLAUDE.md
// "Diplomacia entre clãs"): o LÍDER de outro clã só entra no time de j com reputação Conhecido ou mais com o clã dele e
// enquanto sobrar o tempo da semana daquele nível (shared/reputacao.js); traz os recrutas dele (escolta do líder,
// shared/cla.js). Com ele é só time: o cérebro não muda; o app não mostra tarefas para ele. Devolve '' (topa) ou o aviso.
// Vale igual para todo líder: a diferença é meu clã x outro clã, nunca o tipo de bot.
export function ajudaAliadaTime(sim, x, j) {
  const K = claDoBot(sim, x); if (!K?.C || !j?.prog) return '';
  if (K.conta != null && K.conta === j.conta) return ''; // o próprio líder (o bot líder é o dono do clã dele)
  return sim.podeChamarCla?.(j, K.C.id) || '';
}
// ele entrou no time de j: se é ajuda de outro clã, o relógio da semana começa a correr
export function entrouTimeAliado(sim, x, j) {
  if (papelBot(x) !== 'lider') return; // só o líder: a diplomacia é dele (os recrutas vêm como escolta dele)
  const K = claDoBot(sim, x); if (!K?.C || !j?.prog || (K.conta != null && K.conta === j.conta)) return;
  sim.comecarAjudaCla?.(j, K.C.id, x.amiga?.id);
}

// o bot líder do clã bot C (o contexto dele, ou null): quem a diplomacia chama (missão do dia, shared/reputacao.js)
export function liderDoClaCtx(sim, C) { return C ? sim.amigosIa?.find((y) => y.AMIGA.id === C.lider) || null : null; }
// ---------- SEGURA O LUGAR NA MORTE ----------
// André 2026-12-04 ("3 minutos ele segura a posição... serve para todos, tanto para os recrutas quanto para os líderes...
// não estou teleportando, mas em caso de morte, sim"): o jogador do time caiu, todo bot do time dele (recruta, líder de
// clã aliado, qualquer um) fica SEGURA_MORTE.s s onde ele caiu, lutando com o que chegar (o "Espera aqui" do time), e
// depois vai atrás dele como sempre. Teleporte não conta; na corrida da dungeon ele levanta na fogueira lá dentro.
export const SEGURA_MORTE = { ligado: true, s: 180 };
export function segurarLugarNaMorte(sim, c) {
  if (!SEGURA_MORTE.ligado || !c || c.bot || !c.time) return 0;
  let n = 0;
  for (const k of c.time.membros) {
    const o = sim.jogadores?.get(k); if (!o?.bot || o.morto || !o.ia) continue;
    o.ia.ordem = { tipo: 'espera', ate: sim.tempo + SEGURA_MORTE.s, x: c.x, z: c.z, morte: true }; n++;
  }
  return n;
}

// ---------- RAID DIÁRIA DO BOSS DE MUNDO (André 2026-12-22) ----------
// "missão diária... onde todos os bots de cada lado se reúnem para fazer o world boss"; "isso vai entrar na diária,
// porque eu não quero esse bicho farmando boss o dia inteiro... senão nunca vai sobrar boss para jogador".
// Uma raid por lado (raça) por dia, entre RAID_BOSS.hora[0] e [1] h de Brasília. Vai todo bot daquele lado que já tem a
// diária do boss (DIARIAS 'boss', do Nv 28), ainda não fez hoje e não está no time de um jogador real (aí ele segue o
// jogador). Alvo: o boss de mundo vivo mais forte até RAID_BOSS.acima níveis acima do mais fraco do grupo (se der, outro
// que o do lado de lá). Todos andam até o ponto de encontro, fora da arena do boss, e esperam: o ataque começa quando
// chegou RAID_BOSS.junta do grupo, ou RAID_BOSS.espera s depois do primeiro. Derrotou: a diária conta (dropBoss) e cada um
// volta para a rotina; aquele lado não faz outra raid no dia. Fora da raid nenhum bot caça boss de mundo (alvoSozinhoAmiga).
// Vale igual para todo bot: recruta do jogador, recruta de clã bot, membro antigo e líder.
// ligado: os testes do GitHub (testes.yml) rodam com RAID_BOSS=desligada, para a hora da raid não mexer nos outros testes
export const RAID_BOSS = { ligado: !(typeof process !== 'undefined' && process.env?.RAID_BOSS === 'desligada'), hora: [20, 22], acima: 5, fora: 10, junta: 0.7, espera: 300, chegou: 4, pensa: 2, perdeuDias: 3, quedas: 3 };
// quedas (simulado de 2026-12-26: 3 líderes contra o Garra do Abismo caíam ~28 vezes cada um, das 20h às 22h, levantando no totem
// e voltando sozinhos): quem caiu tantas vezes no ataque do dia larga a raid; se todos largam, o lado perdeu (perdeuDias)
// perdeuDias (2026-12-23, simulado do zero: a Geada escolhia o Dragão de Cinzas todo dia e perdia todo dia): o boss que o lado
// atacou e não derrubou na janela fica de fora por tantos dias; o lado vai no mais forte seguinte (igual à dungeon, E.dgPerdeu)
export const horaBrasilia = (ms) => new Date(ms - 3 * 3600e3).getUTCHours();
const diariaBoss = () => DIARIAS.lista.find((D) => D.id === 'boss');
// j quer a raid agora: na hora, com a diária do boss por fazer, fora do time de jogador real, de arena, duelo e dungeon
export function querRaidBot(sim, j) {
  const R = RAID_BOSS, D = diariaBoss();
  if (!R.ligado || !D || !j || j.morto || j.pvp || j.duelo || j.corrida || (j.prog?.nivel | 0) < D.nivel || !sim.temDiarias?.(j)) return false;
  const h = horaBrasilia(sim.agoraMs()); if (h < R.hora[0] || h >= R.hora[1]) return false;
  if (timeComJogadorReal(sim, j)) return false;
  if (sim.raidBoss?.dia === diaBrasilia(sim.agoraMs()) && (sim.raidBoss.lados[sim.racaDe?.(j) || 'chama']?.quedas?.[j.id] | 0) >= R.quedas) return false; // já caiu demais nela hoje
  return (sim.diariasDe(j).n[D.id] || 0) < D.n;
}
// a raid do lado hoje: { alvo (o boss), ponto, membros, chegaram, ataca, feita }; recalcula a cada RAID_BOSS.pensa s
export function raidDoLado(sim, lado) {
  const R = RAID_BOSS, dia = diaBrasilia(sim.agoraMs());
  if (sim.raidBoss?.dia !== dia) {
    // o dia virou: o boss que um lado atacou e não derrubou fica anotado (sim.raidPerdeu[lado][bm] = dia)
    for (const [l, o] of Object.entries(sim.raidBoss?.lados || {})) if (o.ataca && !o.feita && o.alvo?.bm) ((sim.raidPerdeu ||= {})[l] ||= {})[o.alvo.bm] = sim.raidBoss.dia;
    sim.raidBoss = { dia, lados: {} };
  }
  const S = sim.raidBoss, L = (S.lados[lado] ||= { t: -Infinity, alvo: null, chegaram: new Set(), feita: false });
  if (sim.tempo < L.t) return L;
  L.t = sim.tempo + R.pensa;
  const membros = (sim.amigosIa || []).map((x) => x.amiga).filter((o) => o && (sim.racaDe?.(o) || 'chama') === lado && querRaidBot(sim, o));
  L.membros = new Set(membros.map((o) => o.id));
  if (L.alvo && (L.alvo.morto || !L.alvo.bm)) { if (L.ataca) L.feita = true; L.alvo = null; } // caiu na raid: a do dia está feita
  if (L.feita || !membros.length) { L.alvo = null; L.ataca = false; return L; }
  if (!L.alvo) {
    const min = Math.min(...membros.map((o) => o.prog.nivel | 0)), doOutro = Object.entries(S.lados).filter(([k]) => k !== lado).map(([, o]) => o.alvo);
    const perdeu = sim.raidPerdeu?.[lado] || {}, longe = (bm) => perdeu[bm] == null || diasEntre(perdeu[bm], dia) >= R.perdeuDias;
    const ok = (sim.inimigos || []).filter((e) => e.bm && !e.morto && BOSSES_MUNDO[e.bm] && !BOSSES_MUNDO[e.bm].dg && (e.nivel || 1) <= min + R.acima && longe(e.bm)).sort((a, b) => (b.nivel || 1) - (a.nivel || 1));
    L.alvo = ok.find((e) => !doOutro.includes(e)) || ok[0] || null;
    L.chegaram = new Set(); L.ini = null; L.ataca = false;
    if (!L.alvo) return L;
    // ponto de encontro: fora da arena, do lado de onde o grupo vem
    const A = L.alvo.arena || { x: L.alvo.x, z: L.alvo.z, r: 12 }, mx = membros.reduce((a, o) => a + o.x, 0) / membros.length, mz = membros.reduce((a, o) => a + o.z, 0) / membros.length;
    const d = Math.hypot(mx - A.x, mz - A.z) || 1, r = (A.r || 12) + R.fora;
    L.ponto = { x: A.x + (mx - A.x) / d * r, z: A.z + (mz - A.z) / d * r };
  }
  for (const id of L.chegaram) if (!L.membros.has(id)) L.chegaram.delete(id);
  if (!L.ataca && L.chegaram.size && (L.chegaram.size >= Math.ceil(L.membros.size * R.junta) || sim.tempo - L.ini >= R.espera)) L.ataca = true;
  return L;
}
// o passo do bot na raid; true = cuidou do passo
export function passoRaidBot(ctx, j, dt) {
  const ia = j.ia;
  if (!querRaidBot(ctx, j)) { if (ia.raid) { ia.raid = null; ia.viagem = null; ctx.diariasAmiga?.(j); } return false; }
  const L = raidDoLado(ctx, ctx.racaDe?.(j) || 'chama');
  if (!L.alvo) { if (ia.raid) { ia.raid = null; ia.viagem = null; } return false; }
  if (ia.raid?.bm !== L.alvo.bm) {
    ia.raid = { bm: L.alvo.bm }; ia.viagem = null;
    if (j.coleta) ctx.pararColeta(j, null); if (j.pesca) ctx.pararPesca(j, null);
    ctx.evolucaoAmiga?.(j, 'raid', `raid do dia: ${L.alvo.nome} (Nv ${L.alvo.nivel || 1}), com o meu lado`);
  }
  // caiu no ataque desde a última olhada (mortesSeg.t anda a cada queda): conta; na RAID_BOSS.quedas-ésima, larga a de hoje
  { const V = (L.visto ||= {}), m = j.mortesSeg?.t ?? null; if (L.ataca && V[j.id] !== undefined && m !== V[j.id]) { const n = ((L.quedas ||= {})[j.id] = (L.quedas[j.id] | 0) + 1);
    if (n >= RAID_BOSS.quedas) { ctx.evolucaoAmiga?.(j, 'raid', `largou a raid de ${L.alvo.nome}: caiu ${n} vezes`); V[j.id] = m; ia.raid = null; ia.viagem = null; return false; } }
    V[j.id] = m; }
  if (!L.ataca) { // vai ao ponto de encontro (cada um num lugar perto) e espera o grupo
    const a = (hashTexto(j.id) % 628) / 100, px = L.ponto.x + Math.cos(a) * 3, pz = L.ponto.z + Math.sin(a) * 3;
    if (Math.hypot(px - j.x, pz - j.z) <= RAID_BOSS.chegou || ctx.irLongeAmiga(j, px, pz, dt)) { ctx.pararAmiga(j); j.montado = null; if (!L.chegaram.has(j.id)) { L.chegaram.add(j.id); L.ini ??= ctx.tempo; } }
    return true;
  }
  j.montado = null;
  if (ctx.cerebroAmiga(j, j, L.alvo)) return true;
  if (ia.cer?.faca === 'fugir') { ctx.irLongeAmiga(j, L.ponto.x, L.ponto.z, dt); return true; } // quase caindo: sai da arena e volta depois
  ctx.irDireto(j, L.alvo.x, L.alvo.z, true); return true;
}
const hashTexto = (t) => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
// ---------- DUNGEON DO CLÃ, UMA VEZ POR DIA (André 2026-12-22) ----------
// "cada clã bot, sozinho, uma vez por dia, faz a dungeon mais forte que o clã aguenta"; "os clãs vão fazer as dungeons
// independentes, sem juntar com outros times... o líder e mais 4" (CORRIDA.grupoMax 5); "Tudo que é para passe eles vão
// guardar e fazer os passes" (sem Leilão, sem ordem nova de farm: o que eles já caçam e a raid do boss de mundo trazem).
// - GUARDAR: todo bot de clã bot não vende o material dos passes que o nível dele abre (guardaPasseBot: o maior de cada
//   receita, só até isso; o que passa vai para a loja como antes).
// - DECIDIR: o líder, entre DUNGEON_CLA.hora[0] e [1] h de Brasília (cada clã numa hora, pelo nome), livre (sem time com
//   jogador, caravana, raid, arena, duelo, dungeon, volta para casa), olha as dungeons até DUNGEON_CLA.acima níveis acima
//   do mais fraco do grupo cujo passe ele tem ou consegue fazer com o material do clã (mochila dele, dos membros e Baú do
//   Clã) e escolhe pela pedra que o grupo mais precisa (escolherDungeonPedra: a mais barata que dá a pedra; Lendária ou
//   ninguém precisando, a mais forte). Nenhuma: o dia acaba sem dungeon. Grupo: ele + os CORRIDA.grupoMax - 1 mais fortes livres.
// - IR: o líder anda até a boca da gruta (DUNGEON_CLA.viagem s no máximo); lá faz o passe (gasta o material) e abre o
//   selo: o grupo inteiro aparece no salão 1, de onde estiver (o mundo separado de sempre, shared/corrida.js).
// - LÁ DENTRO: o líder limpa as ondas na ordem do caminho (da entrada para o fundo) e depois o chefe; os membros lutam
//   perto dele e o seguem. Caiu o líder (sem renascimento), o mais forte de pé guia. DUNGEON_CLA.dentro s no máximo.
//   O baú dos bots sai na hora (vitoriaCorrida). Perdeu: por DUNGEON_CLA.perdeuDias dias vai numa mais fraca (E.dgPerdeu).
//   Vale igual para todo clã bot; o líder só soma "cuidar do clã".
// ligado: os testes do GitHub (testes.yml) rodam com DUNGEON_CLA=desligada, para a hora da dungeon não mexer nos outros testes
// pedir: peso da ordem de farmar o que falta do passe (cristal; ferro para o aço; couro), abaixo da obra da cidade (1) e da
// evolução do equipamento (EVOLUIR_BOT.pedir 0,9). André 2026-12-22: "ele tem que saber que ele pode solicitar que os bots
// farmem o cristal... e o aço... senão o aço nunca vai chegar e o cristal também não"
export const DUNGEON_CLA = { ligado: !(typeof process !== 'undefined' && process.env?.DUNGEON_CLA === 'desligada'), hora: [9, 20], acima: 2, viagem: 1500, dentro: 2700, luta: 26, perto: 5, rotaS: 6, pedir: 0.8, epica: 0.6, semPasse: 1800, perdeuDias: 3 };
const horaMin = (ms) => { const d = new Date(ms - 3 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const corpoDe = (sim, id) => sim.jogadores?.get(id) || null;
// os bots do clã bot C (líder, recrutas e membros fixos), cada um com o corpo
function ctxsDoClaBot(sim, C) { return (sim.amigosIa || []).filter((x) => x.amiga && (x.AMIGA.id === C.lider || x.AMIGA.clanpc === C.id || (C.membros || []).includes(x.AMIGA.id))); }
// as dungeons que o nível nv abre (DUNGEON_CLA.acima), da mais forte para a mais fraca. Qualquer lado do mapa (André
// 2026-12-02: bot farma em qualquer lado; teste regra-unica-bots.mjs)
function dungeonsDoNivel(nv) {
  return DUNGEONS.filter((D) => D.corrida && D.passe?.k && D.passe.usa && D.T?.amostras?.length && (D.corrida.nivel || 1) <= nv + DUNGEON_CLA.acima)
    .sort((a, b) => (b.corrida.nivel || 1) - (a.corrida.nivel || 1));
}
// o material dos passes que o bot guarda (não vende): o maior de cada receita das dungeons do nível dele. Só bot de clã bot
export function guardaPasseBot(sim, x, j) {
  if (!DUNGEON_CLA.ligado || !j?.prog) return {};
  const K = claDoBot(sim, x); if (!K?.bot) return {};
  const o = {};
  for (const D of dungeonsDoNivel(j.prog.nivel | 0)) for (const [k, n] of Object.entries(D.passe.usa)) o[k] = Math.max(o[k] || 0, n);
  return o;
}
// o material dos passes que o clã bot C guarda no Baú do Clã e manda farmar (cla.js exigirRecursosNpc e faltaClaNpc): o
// maior de cada receita das dungeons que o nível do líder L abre
export function materialPasseClaBot(sim, C, L) {
  if (!DUNGEON_CLA.ligado || !L?.prog) return {};
  const o = {};
  for (const D of dungeonsDoNivel(L.prog.nivel | 0)) for (const [k, n] of Object.entries(D.passe.usa)) o[k] = Math.max(o[k] || 0, n);
  return o;
}
// o material do clã: mochila do líder, dos membros e o Baú do Clã
function bolsasDoCla(sim, C, L) {
  const E = sim.clasNpc?.[C.id], l = [L.prog.mochila];
  for (const x of ctxsDoClaBot(sim, C)) if (x.amiga !== L && x.amiga.prog?.mochila) l.push(x.amiga.prog.mochila);
  if (Array.isArray(E?.bau)) l.push(E.bau);
  return l;
}
const contarNas = (ls, k) => ls.reduce((t, m) => t + contar(m, k), 0);
function gastarNas(ls, k, n) { for (const m of ls) { if (n <= 0) return; const q = Math.min(n, contar(m, k)); if (q) { tirar(m, k, q); n -= q; } } }
// pode fazer (ou já tem) o passe da dungeon D?
const temPasseCla = (ls, D) => contarNas(ls, D.passe.k) > 0 || Object.entries(D.passe.usa).every(([k, n]) => contarNas(ls, k) >= n);
// o estado do dia: sim.dgCla = { dia, clas: { id: { fase: 'ir' | 'dentro' | 'feita', dg, grupo, ... } } }
function dgClaHoje(sim) { const dia = diaBrasilia(sim.agoraMs()); if (sim.dgCla?.dia !== dia) sim.dgCla = { dia, clas: {} }; return sim.dgCla.clas; }
// o bot j pode ir agora (líder ou membro)?
function livreDungeonCla(sim, j) {
  const ia = j.ia || {};
  return !j.morto && !j.pvp && !j.duelo && !j.corrida && !j.caverna && !j.criando && !(j.time && timeComJogadorReal(sim, j)) && !j.time && !ia.caravana && !ia.raid && !ia.voltaBase && !ia.packTarefa && !ia.packOrdem && j.veiculo !== 'navio' && !j.prog?.pack;
}
// o líder decide: na hora do clã, a dungeon mais forte que o grupo aguenta e que ele consegue pagar
function decidirDungeonCla(sim, C, L) {
  const R = DUNGEON_CLA, agora = sim.agoraMs(), m = horaMin(agora), ini = R.hora[0] * 60 + hashTexto(C.id) % Math.max(1, (R.hora[1] - R.hora[0] - 1) * 60);
  if (m < ini || m >= R.hora[1] * 60 || !livreDungeonCla(sim, L)) return null;
  const grupo = ctxsDoClaBot(sim, C).map((x) => x.amiga).filter((o) => o !== L && livreDungeonCla(sim, o)).sort((a, b) => (b.prog.nivel | 0) - (a.prog.nivel | 0)).slice(0, CORRIDA.grupoMax - 1);
  const nv = Math.min(L.prog.nivel | 0, ...grupo.map((o) => o.prog.nivel | 0)), ls = bolsasDoCla(sim, C, L);
  // perdeu nessa dungeon nos últimos DUNGEON_CLA.perdeuDias dias: tenta uma mais fraca (se tiver outra que dá para pagar)
  const E = sim.clasNpc?.[C.id], perdeu = (G) => E?.dgPerdeu?.[G.id] && sim.agoraMs() - E.dgPerdeu[G.id] < DUNGEON_CLA.perdeuDias * 864e5;
  const pagam = dungeonsDoNivel(nv).filter((G) => temPasseCla(ls, G)), podem = pagam.filter((G) => !perdeu(G)).length ? pagam.filter((G) => !perdeu(G)) : pagam; // da mais forte para a mais fraca
  const quer = pedraQueClaPrecisa(sim, C, [L, ...grupo]);
  return { D: escolherDungeonPedra(podem, quer), grupo, nv, quer };
}
// a pedra (catalisador) que o grupo mais precisa: 1 Rara, 2 Épica, 3 Lendária, 4 Mítica; 0 = ninguém precisa. Cada bot sabe a
// peça da vez e a pedra que ela pede (amiga.js catalisadorDaVezAmiga); conta quem ainda não tem. Empate: a mais baixa
function pedraQueClaPrecisa(sim, C, corpos) {
  const ids = new Set(corpos.map((o) => o.id)), n = {};
  for (const x of ctxsDoClaBot(sim, C)) {
    const a = x.amiga; if (!ids.has(a.id)) continue;
    const v = x.catalisadorDaVezAmiga?.(a); if (!v?.cr || catalisadorAlcancavelBot(a.prog.mochila, v.k) > 0) continue;
    n[v.cr] = (n[v.cr] | 0) + 1;
  }
  let cr = 0; for (const [k, q] of Object.entries(n)) if (!cr || q > n[cr] || (q === n[cr] && +k < cr)) cr = +k;
  return cr;
}
// a chance da pedra de raridade cr no baú da dungeon D (shared/corrida.js bauCorrida: Lendária, senão Épica, senão Rara)
function chancePedra(D, cr) { const P = D.corrida.pedras || {}, L = P.lendaria || 0, E = P.epica || 0; return cr === 1 ? Math.max(0, 1 - L - E) : cr === 2 ? E : cr === 3 ? L : 0; }
// André 2026-12-22 ("eles estão precisando de épico... não tem necessidade de irem na dungeon mais forte... podem ir na
// dungeon que o passe é mais fácil"): a dungeon mais BARATA que dá a pedra que o clã precisa; Rara: a mais barata que dá
// Rara; Épica: a mais barata com DUNGEON_CLA.epica ou mais de Épica (sem nenhuma, a que mais dá); Lendária, Mítica ou
// ninguém precisando: a mais forte. podem: da mais forte para a mais fraca, só as que ele consegue pagar
function escolherDungeonPedra(podem, cr) {
  if (!podem.length) return null;
  const barata = (l) => l.length ? l[l.length - 1] : null;
  if (cr === 1) return barata(podem.filter((D) => chancePedra(D, 1) > 0)) || podem[0];
  if (cr === 2) return barata(podem.filter((D) => chancePedra(D, 2) >= DUNGEON_CLA.epica)) || [...podem].sort((a, b) => chancePedra(b, 2) - chancePedra(a, 2))[0];
  return podem[0];
}
// as ondas na ordem do caminho (da entrada para o fundo, pela grade de nós) e o chefe por último
function ordemOndasBot(C) {
  if (C.ordemBot) return C.ordemBot;
  const viz = {}; for (const e of C.def.arestas || []) { (viz[e.a] ||= []).push(e.b); (viz[e.b] ||= []).push(e.a); }
  const ord = new Map([[1, 0]]), fila = [1];
  for (let h = 0; h < fila.length; h++) for (const b of viz[fila[h]] || []) if (!ord.has(b)) { ord.set(b, ord.size); fila.push(b); }
  const p = (w) => (w.chefe ? 1e9 : ord.get(w.no) ?? 1e8);
  return (C.ordemBot = [...C.ondas].sort((a, b) => p(a) - p(b)));
}
// anda na dungeon pelo chão dela até (x, z): a rota da grade (rotaNaDungeon), refeita a cada DUNGEON_CLA.rotaS s ou destino novo
function andarNaDungeonBot(ctx, j, C, x, z) {
  const ia = j.ia, d = Math.hypot(x - j.x, z - j.z);
  if (d < 1.5) { ctx.pararAmiga(j); return; }
  let R = ia.dgRota;
  if (!R || Math.hypot(R.x - x, R.z - z) > 2 || ctx.tempo > R.ate) {
    const r = rotaNaDungeon(C.D, { x: j.x, z: j.z }, { x, z });
    R = ia.dgRota = { x, z, ate: ctx.tempo + DUNGEON_CLA.rotaS, p: r?.pontos ? [...r.pontos] : [{ x, z }] };
  }
  while (R.p.length > 1 && Math.hypot(R.p[0].x - j.x, R.p[0].z - j.z) < 1.5) R.p.shift();
  j.montado = null;
  ctx.irDireto(j, R.p[0].x, R.p[0].z, d > 4);
}
// tem rocha entre os dois? (simulado de guerra 26/12, Forja perdida por tempo: a luta anda reto até o alvo, e com a quina de
// um corredor no meio o guia ficava 40 min contra a parede com o monstro a 5 m). Aí ele vai pela rota da dungeon até ver o alvo
function rochaNoMeio(C, a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.5);
  for (let i = 1; i < n; i++) if (!noDungeon(C.D, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return true;
  return false;
}
// luta com o alvo; com rocha no meio, chega nele primeiro
function lutarNaDungeonBot(ctx, j, C, dono, alvo) {
  if (rochaNoMeio(C, j, alvo) || !ctx.cerebroAmiga(j, dono, alvo)) andarNaDungeonBot(ctx, j, C, alvo.x, alvo.z);
}
// o monstro da corrida mais perto de (o) até r m, no mesmo andar
function mobDaCorridaPerto(C, o, r) {
  let melhor = null, md = r;
  for (const e of C.mobs) { if (e.morto) continue; const d = Math.hypot(e.x - o.x, e.z - o.z); if (d < md && Math.abs((e.y || 0) - (o.y || 0)) < 5) { md = d; melhor = e; } }
  return melhor;
}
// o guia lá dentro: luta com o que está perto; senão vai à próxima onda (ou atrás dos monstros que sobraram); no fim, espera
function guiaNaDungeonBot(ctx, j, C) {
  if (C.tFim != null) { ctx.pararAmiga(j); return; } // venceu: o baú já veio; o selo leva todos para fora (CORRIDA.sair)
  const perto = mobDaCorridaPerto(C, j, DUNGEON_CLA.luta);
  if (perto) { lutarNaDungeonBot(ctx, j, C, j, perto); return; }
  const longe = mobDaCorridaPerto(C, j, Infinity);
  if (longe) { andarNaDungeonBot(ctx, j, C, longe.x, longe.z); return; }
  const w = ordemOndasBot(C).find((o) => !o.feita && (o.apos == null || C.ondas.some((q) => q.no === o.apos && q.feita)));
  const n = C.D.nos[w ? w.no : (C.ondas.find((o) => o.chefe)?.no ?? 1)];
  andarNaDungeonBot(ctx, j, C, n.x, n.z);
}
// o passo do bot na dungeon do clã; true = cuidou do passo
export function passoDungeonClaBot(ctx, j, dt) {
  const ia = j.ia;
  if (!DUNGEON_CLA.ligado) return false;
  const C = ctx.claBotDe(ctx); if (!C) { ia.dgCla = null; return false; } // = claDoBot(ctx, ctx) com bot: só o clã, sem montar a ficha dele (roda a cada passo de cada bot)
  const S = dgClaHoje(ctx);
  let G = S[C.id];
  // o líder decide uma vez por dia (cuidar do clã)
  if (!G && ctx.AMIGA.id === C.lider && ctx.tempo >= (ia.dgClaT || 0)) {
    ia.dgClaT = ctx.tempo + 30;
    const d = decidirDungeonCla(ctx, C, j);
    // sem passe nem material: olha de novo em DUNGEON_CLA.semPasse s (o clã segue farmando; avisa uma vez por dia)
    if (d && !d.D) { ia.dgClaT = ctx.tempo + DUNGEON_CLA.semPasse; if (ia.dgClaSem !== ctx.dgCla.dia) { ia.dgClaSem = ctx.dgCla.dia; ctx.evolucaoAmiga?.(j, 'dungeon', `dungeon do clã: ainda sem passe nem material para o nível ${d.nv}`); } return false; }
    if (d) {
      G = S[C.id] = { fase: 'ir', dg: d.D.id, grupo: [j.id, ...d.grupo.map((o) => o.id)], t0: ctx.tempo };
      if (j.coleta) ctx.pararColeta(j, null); if (j.pesca) ctx.pararPesca(j, null);
      ia.viagem = null;
      ctx.evolucaoAmiga?.(j, 'dungeon', `dungeon do clã: ${d.D.nome} (Nv ${d.D.corrida.nivel}), com ${d.grupo.length} do clã${d.quer ? `, atrás de pedra ${['', 'Rara', 'Épica', 'Lendária', 'Mítica'][d.quer]}` : ''}`);
    }
  }
  if (!G || G.fase === 'feita' || !G.grupo?.includes(j.id)) { if (ia.dgCla) { ia.dgCla = null; ia.dgRota = null; ia.viagem = null; } return false; }
  const def = DUNGEONS.find((D) => D.id === G.dg), L = corpoDe(ctx, C.lider) || (ctx.AMIGA.id === C.lider ? j : null);
  if (G.fase === 'ir') {
    if (ctx.AMIGA.id !== C.lider) return false; // os membros seguem a rotina; o selo traz todos de onde estiverem
    if (!def || ctx.tempo - G.t0 > DUNGEON_CLA.viagem || !livreDungeonCla(ctx, j)) { G.fase = 'feita'; ctx.evolucaoAmiga?.(j, 'dungeon', 'dungeon do clã: desisti no caminho'); return false; }
    ia.dgCla = G.dg;
    const b = def.T.amostras[0];
    if (Math.hypot(b.x - j.x, b.z - j.z) > DUNGEON_CLA.perto && !ctx.irLongeAmiga(j, b.x, b.z, dt)) return true;
    // na boca da gruta: faz o passe com o material do clã (ou usa o que já tem) e abre o selo para o grupo
    // grupo de verdade (simulado do zero, 2026-12-23: líder entrava sozinho na Forja porque os recrutas se ocuparam no caminho
    // e gastava o passe para perder): sem pelo menos a metade do grupo planejado livre (e 2 de 2+), espera na boca; se não
    // vierem até DUNGEON_CLA.viagem, desiste sem gastar o passe (o teste do tempo lá em cima)
    { const livres = G.grupo.filter((id) => { const o = corpoDe(ctx, id); return o && o !== j && !o.morto && livreDungeonCla(ctx, o); }).length + 1;
      if (livres < Math.min(G.grupo.length, Math.max(2, Math.ceil(G.grupo.length / 2)))) { if (!G.esperaBoca) { G.esperaBoca = true; ctx.evolucaoAmiga?.(j, 'dungeon', `dungeon do clã: esperando o grupo na boca (${livres} de ${G.grupo.length} livres)`); } return true; } }
    const ls = bolsasDoCla(ctx, C, j);
    if (!temPasseCla(ls, def)) { G.fase = 'feita'; ctx.evolucaoAmiga?.(j, 'dungeon', 'dungeon do clã: o material do passe acabou'); return false; }
    if (contarNas(ls, def.passe.k) > 0) gastarNas(ls, def.passe.k, 1); else for (const [k, n] of Object.entries(def.passe.usa)) gastarNas(ls, k, n);
    for (const x of ctxsDoClaBot(ctx, C)) x.amiga.progSujo = true;
    const Cr = ctx.abrirCorrida(j, def); if (!Cr) { G.fase = 'feita'; return false; }
    Cr.cla = C.id;
    for (const id of G.grupo) {
      const o = corpoDe(ctx, id); if (!o || o === j) continue;
      if (!livreDungeonCla(ctx, o)) continue; // ocupou-se no caminho (time com jogador, caravana...): fica de fora
      if (o.coleta) ctx.pararColeta(o, null); if (o.pesca) ctx.pararPesca(o, null);
      Object.assign(o.ia, { av: null, fase: 'pensar', dgCla: G.dg, dgRota: null });
      Cr.membros.add(id);
    }
    const foi = ctx.entrarNaDungeon(Cr, j);
    Cr.n = Math.max(1, Math.min(CORRIDA.grupoMax, foi.length));
    G.fase = 'dentro'; G.cr = Cr.id; G.t1 = ctx.tempo; G.grupo = [...Cr.membros];
    return true;
  }
  // lá dentro
  const Cr = ctx.corridas?.get(G.cr);
  if (!Cr || Cr.acabou) {
    if (G.fase !== 'feita' && !G.venceu) { const E = ctx.clasNpc?.[C.id]; if (E) (E.dgPerdeu ||= {})[G.dg] = ctx.agoraMs(); ctx.evolucaoAmiga?.(L || j, 'dungeon', `dungeon do clã: perdemos na ${def?.nome || G.dg}; nos próximos dias, uma mais fraca`); }
    G.fase = 'feita'; ia.dgCla = null; ia.dgRota = null; return false;
  }
  if (Cr.tFim != null) G.venceu = true;
  if (j.corrida !== Cr.id) return false; // saiu (gastou os renascimentos): segue a vida
  ia.dgCla = G.dg; ia.viagem = null;
  if (ctx.tempo - G.t1 > DUNGEON_CLA.dentro && Cr.tFim == null) { ctx.fimCorrida(Cr, 'O tempo da dungeon acabou'); return true; } // o próximo passo vê a corrida acabada e anota a derrota
  // o guia: o líder, ou (caído de vez / fora) o mais forte de pé lá dentro
  const vivos = G.grupo.map((id) => corpoDe(ctx, id)).filter((o) => o && !o.morto && o.corrida === Cr.id);
  const guia = L && L.corrida === Cr.id && !L.morto ? L : vivos.sort((a, b) => (b.prog.nivel | 0) - (a.prog.nivel | 0))[0];
  if (!guia || guia === j) { guiaNaDungeonBot(ctx, j, Cr); return true; }
  const perto = mobDaCorridaPerto(Cr, j, 12) || mobDaCorridaPerto(Cr, guia, 14);
  if (perto && Cr.tFim == null) { lutarNaDungeonBot(ctx, j, Cr, guia, perto); return true; }
  if (seguirNaDungeonBot(ctx, ctx, j, guia, dt)) return true;
  const a = (hashTexto(j.id) % 628) / 100, px = guia.x + Math.cos(a) * 2.5, pz = guia.z + Math.sin(a) * 2.5;
  if (Math.hypot(px - j.x, pz - j.z) > 2) andarNaDungeonBot(ctx, j, Cr, px, pz); else ctx.pararAmiga(j);
  return true;
}

// a base (cidade) do clã de quem está nele, igual para todo corpo (jogador, recruta do jogador, recruta, membro e líder de clã bot):
// o Bônus do clã só vale o nível que os prédios da cidade sustentam (shared/cidade.js nivelBonusCidade; André 2026-12-23). null sem base
export function baseDoClaDe(sim, j) {
  if (!j) return null;
  if (!j.bot) return sim.baseDe(j);
  const x = sim.amigoIaDe?.(j); if (!x) return null;
  if (x.AMIGA.recruta && !x.AMIGA.clanpc) return sim.basesCla?.['j' + String(x.AMIGA.lider).replace(/[^\w]/g, '').slice(0, 30)] || null;
  const C = x.AMIGA.clanpc ? CLAS_NPC.find((o) => o.id === x.AMIGA.clanpc) : CLAS_NPC.find((o) => o.membros.includes(x.AMIGA.id));
  return C ? sim.baseDoClaNpc(C) : null;
}

// ---------- PLANADOR DO BOT (André 2026-12-26: "quero que os bots usem gliders quando acharem conveniente") ----------
// Regra única, igual para todo bot, com as mesmas regras do jogador (PLANADOR, motivoSemMontaria: nunca na dungeon nem com pack
// nas costas; golpe fecha e ele cai). O bot abre as Asas de Brasa em dois casos:
// 1) VIAGEM: olhando a rota que já ia fazer, ensaia o voo até um ponto dela mais à frente e só pula se chega pelo menos
//    `ganho` s antes do que a cavalo pela estrada (morro abaixo, volta de estrada, rio no meio, corrente de vento do lado);
// 2) TIME: quem ele segue saiu voando do alto: vai até onde ele pulou e plana atrás dele.
// olha: s entre uma procura e outra; min/max: m do voo; alto: m de descida mínima; folga: m livres por cima de tudo no caminho;
// vento: até quantos m da corrente vale ir pegá-la; tenta: voos ensaiados por procura; sobra: m de queda no fim, no máximo;
// segue: até quantos m de onde o líder pulou; segueAlto: m do líder acima do chão; ir: s para chegar no ponto do pulo;
// limite: s de voo no máximo; espera: s até procurar de novo depois de um voo
export const PLANADOR_BOT = { ligado: true, olha: 1.5, ganho: 0.5, min: 15, max: 400, alto: 4, folga: 0.8, vento: 25, tenta: 4, sobra: 6, segue: 30, segueAlto: 4, ir: 9, limite: 60, espera: 3 };
const PULO2 = MOVIMENTO.pulo * 0.9; // o mortal (andar.gd pular)
const ALTO_PULO = (MOVIMENTO.pulo ** 2 + PULO2 ** 2) / (2 * MOVIMENTO.gravidade), TEMPO_PULO = (MOVIMENTO.pulo + PULO2) / MOVIMENTO.gravidade;
// um passo da física das Asas de Brasa, a mesma do app (andar.gd _passo_planador e passo_vertical). e: { v, vy, arf } (m/s para a
// frente, m/s para cima, bico de -1 a 1); bico: o que o "joystick" pede; sobra: m até o alto da corrente de vento (null = sem vento)
export function passoFisicaPlanador(e, bico, dt, sobra = null) {
  const P = PLANADOR, ate = (a, b, d) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
  e.arf = ate(e.arf, bico, P.manche * dt);
  const M = e.arf > 0 ? P.mergulho : P.lento, k = Math.abs(e.arf), vento = sobra != null && sobra > 0.5;
  const v = vento ? P.corrente.vel : P.vel + (M.vel - P.vel) * k, desce = P.desce + (M.desce - P.desce) * k;
  e.v = ate(e.v, v, (vento ? P.corrente.freia : P.acelera) * dt);
  e.vy = ate(e.vy, sobra != null && sobra > 0 ? P.corrente.sobe : -desce, P.aceleraV * dt);
}
// o bico para chegar no ponto a d m com h m de altura para gastar
export function bicoDoVoo(e, h, d) {
  const P = PLANADOR, precisa = e.v * Math.max(0, h) / Math.max(1, d);
  return Math.max(0, Math.min(1, (precisa - P.desce) / (P.mergulho.desce - P.desce)));
}
// ensaia o voo de (de: {x, z, y, v}) até (ate: {x, z}); alto(x, z) = o que houver de mais alto ali. Segundos, ou null (bate, não
// chega ou chega alto demais)
export function ensaioVoo(alto, de, ate, R = PLANADOR_BOT) {
  const D = Math.hypot(ate.x - de.x, ate.z - de.z), ux = (ate.x - de.x) / D, uz = (ate.z - de.z) / D, chao = alto(ate.x, ate.z), dt = 0.2;
  const e = { v: de.v, vy: 0, arf: 0 }; let s = 0, y = de.y, t = 0;
  while (s < D) {
    passoFisicaPlanador(e, bicoDoVoo(e, y - chao, D - s), dt);
    s += e.v * dt; y += e.vy * dt; t += dt;
    if (t > R.limite) return null;
    const falta = D - s, h = alto(de.x + ux * Math.min(s, D), de.z + uz * Math.min(s, D));
    if (y <= h && falta < 8 && Math.abs(h - chao) < 1) return t + Math.max(0, falta) / HEROI.correr; // pousou um pouco antes: o resto a pé
    if (y < h + R.folga * Math.min(1, falta / 10, s / 6)) return null;
  }
  return y - chao > R.sobra ? null : t + Math.sqrt(2 * Math.max(0, y - chao) / MOVIMENTO.gravidade);
}
// pode abrir as asas aqui e agora? (as regras do jogador, e nada que ele esteja fazendo pela metade)
export function podePlanarBot(sim, j) {
  const ia = j.ia;
  return !!(PLANADOR_BOT.ligado && PLANADOR.liberado && ia && !ia.voo && sim.tempo >= (ia.vooT || 0) && j.chao && !j.morto && !(j.trava > 0) && !j.esc && !j.arrancada
    && !j.veiculo && !j.bordo && !j.vila && !j.pvp && !j.duelo && !j.troca && !j.coleta && !j.pesca && !j.caverna && !j.corrida && !ia.caravana && !ia.portao && !ia.contorno
    && !sim.motivoSemMontaria(j) && !sim.emCombate(j) && !(sim.terreno.teto(j.x, j.z, j.y) < Infinity) && !((noLago(j.x, j.z)?.fundo || 0) > 0.3));
}
// o melhor voo daqui para um ponto da rota, ou null. rota: [{x, z}...] a partir do ponto i
export function planoVooBot(sim, j, rota, i = 0) {
  const R = PLANADOR_BOT, P = PLANADOR, galope = MONTARIAS.lobo.correr, alto = (x, z) => sim.terreno.altura(x, z, 1000);
  const saidas = [{ x: j.x, z: j.z, y: j.y + ALTO_PULO, v: HEROI.correr, t: TEMPO_PULO }];
  for (const c of P.correntes) {
    const d = Math.hypot(c.x - j.x, c.z - j.z);
    if (d <= R.vento) saidas.push({ x: c.x, z: c.z, y: relevo(c.x, c.z) + c.alto, v: P.corrente.vel, t: d / HEROI.correr + TEMPO_PULO + c.alto / P.corrente.sobe, vento: c });
  }
  const topo = Math.max(...saidas.map((s) => s.y)) - R.alto, cand = [];
  const razao = P.desce / P.vel, fundo = P.mergulho.desce / P.mergulho.vel;
  let ax = j.x, az = j.z, S = 0;
  for (let k = i; k < rota.length && S < R.max; k++) {
    const b = rota[k], d = Math.hypot(b.x - ax, b.z - az), n = Math.max(1, Math.ceil(d / 6));
    for (let q = 1; q <= n && S < R.max; q++) {
      S += d / n;
      const x = ax + (b.x - ax) * q / n, z = az + (b.z - az) * q / n, h = chaoDoRelevo(x, z);
      if (h > topo) continue;
      for (const s of saidas) {
        const D = Math.hypot(x - s.x, z - s.z), H = s.y - h, r = H / D;
        if (D < R.min || H < R.alto || r < razao || H - D * fundo > R.sobra) continue;
        const g = S / galope - s.t - D / P.mergulho.vel; // o melhor que esse voo pode dar
        if (g >= R.ganho) cand.push({ s, x, z, S, g });
      }
    }
    ax = b.x; az = b.z;
  }
  cand.sort((a, b) => b.g - a.g);
  let melhor = null;
  // espalhados pela rota: vizinhos de 6 m batem no mesmo morro
  const vistos = [];
  for (const c of cand) {
    if (vistos.length >= R.tenta || (melhor && c.g <= melhor.ganho)) break;
    if (vistos.some((o) => o.s === c.s && Math.abs(o.S - c.S) < 20)) continue;
    vistos.push(c);
    if ((noLago(c.x, c.z)?.fundo || 0) > 0.3 || alto(c.x, c.z) - chaoDoRelevo(c.x, c.z) > 0.45 || zonaFechadaEm(j.prog, c.x, c.z)) continue;
    const t = ensaioVoo(alto, c.s, c); if (t == null) continue;
    const ganho = c.S / galope - c.s.t - t;
    if (ganho >= R.ganho && (!melhor || ganho > melhor.ganho)) melhor = { x: c.x, z: c.z, de: { x: c.s.x, z: c.s.z }, vento: c.s.vento || null, ganho, seg: t };
  }
  return melhor;
}
// 1) na viagem (amiga.js longeAmiga; v = ia.viagem). true = vai voar (o passo já é do voo)
export function vooDeViagemBot(sim, j, v, dt) {
  const ia = j.ia, R = PLANADOR_BOT;
  if (v.nado || sim.tempo < (v.vooT || 0)) return false;
  v.vooT = sim.tempo + R.olha;
  if (!podePlanarBot(sim, j)) return false;
  const A = planoVooBot(sim, j, v.rota, v.i); if (!A) return false;
  ia.voo = { fase: 'ir', x: A.de.x, z: A.de.z, ax: A.x, az: A.z, dono: null, vento: !!A.vento, chega: A.vento ? 1.5 : 1, ate: sim.tempo + R.ir, comb: j.combateAte || 0, preso: 0 };
  return passoVooBot(sim, j, dt);
}
// 2) no time (amiga.js passoTimeAmiga): quem ele segue está planando do alto
export function vooComLiderBot(sim, j, dono, dt) {
  const ia = j.ia, R = PLANADOR_BOT, De = dono.planoDe;
  if (!estaPlanando(sim, dono) || !De || !podePlanarBot(sim, j)) return false;
  if (Math.hypot(De.x - j.x, De.z - j.z) > R.segue || Math.abs(De.y - j.y) > 3 || dono.y - sim.terreno.altura(dono.x, dono.z, dono.y) < R.segueAlto) return false;
  ia.voo = { fase: 'ir', x: De.x, z: De.z, ax: dono.x, az: dono.z, dono: dono.id, vento: PLANADOR.correntes.some((c) => Math.hypot(De.x - c.x, De.z - c.z) <= c.r), chega: 2, ate: sim.tempo + R.ir, comb: j.combateAte || 0, preso: 0 };
  return passoVooBot(sim, j, dt);
}
// com as asas abertas agora (jogador: o app avisa; bot: passoPlanador)
export const estaPlanando = (sim, j) => !!j.plV && sim.tempo - (j.planoT ?? -9) < 1;
// o voo inteiro, no lugar do pensamento de sempre: vai até o ponto, pulo, mortal, asas, pouso. true = cuidou do passo
export function passoVooBot(sim, j, dt) {
  const ia = j.ia, V = ia.voo, t = sim.tempo;
  const fim = () => {
    if (j.plano) { j.vy = j.plano.vy; j.plano = null; j.plV = 0; }
    ia.voo = null; ia.vooT = t + PLANADOR_BOT.espera; ia.viagem = null; ia.destrava = null; ia.passoAntes = null; ia.parede = 0;
    return false;
  };
  const dono = V.dono && sim.jogadores.get(V.dono);
  if (j.morto || j.trava > 0 || j.esc || j.veiculo || j.bordo || j.vila || j.pvp || j.duelo || j.caverna || j.corrida || (j.combateAte || 0) > V.comb || t > V.ate || (V.dono && (!dono || dono.morto)) || sim.motivoSemMontaria(j)) return fim();
  j.montado = null; ia.naEstrada = true; // naEstrada: o desvio de parede e o destrava não mexem nele
  if (dono) { V.ax = dono.x; V.az = dono.z; }
  if (V.fase === 'ir') {
    if (dono && !estaPlanando(sim, dono)) return fim(); // ele já pousou: segue como sempre
    if (Math.hypot(V.x - j.x, V.z - j.z) > V.chega) { sim.irDireto(j, V.x, V.z, true); return true; }
    if (!j.chao) return true;
    V.fase = 'pulo'; V.ate = t + PLANADOR_BOT.limite;
    j.planoDe = { x: j.x, y: j.y, z: j.z }; j.vy = MOVIMENTO.pulo; j.chao = false; j.pulos = 1; j.puloT = 0;
  }
  const dx = V.ax - j.x, dz = V.az - j.z, d = Math.hypot(dx, dz) || 1;
  if (V.fase === 'pulo') {
    j.entrada = V.vento ? { mx: 0, mz: 0, correr: false } : { mx: dx / d, mz: dz / d, correr: true };
    if (j.chao && j.vy <= 0) return fim(); // bateu num telhado, caiu de volta
    if (j.vy > 0.3) return true;
    if (j.pulos === 1) { if (!sim.gastarEstamina(j, ESTAMINA.mortal)) return fim(); j.pulos = 2; j.vy = PULO2; j.mortal = 1.1; return true; }
    V.fase = 'voo'; j.mortal = 0; j.ry = Math.atan2(dx, dz);
    j.plano = { v: V.vento ? PLANADOR.corrente.vel : HEROI.correr, vy: j.vy, arf: 0, bico: 0, x: V.ax, z: V.az };
  }
  if (!j.plano || j.chao) return fim(); // pousou
  sim.pararAmiga(j);
  const A = j.plano, h = j.y - sim.terreno.altura(V.ax, V.az, dono ? dono.y : 1000);
  A.x = V.ax; A.z = V.az;
  if (dono && estaPlanando(sim, dono)) { // atrás do líder: acompanha a altura dele, mergulha para alcançar, levanta o bico se passou
    const frente = dx * Math.sin(dono.ry) + dz * Math.cos(dono.ry);
    if (d < 4) { A.x = j.x + Math.sin(dono.ry) * 20; A.z = j.z + Math.cos(dono.ry) * 20; } // colado nele: só o mesmo rumo
    A.bico = frente < 2 ? -0.6 : j.y > dono.y + 1.5 ? 0.8 : d > 7 && j.y > dono.y - 1 ? 0.5 : 0;
  } else {
    A.bico = bicoDoVoo(A, h, d);
    if (d < 3 && !correnteEm(j.x, j.z)) return fim(); // em cima do ponto: fecha e cai
  }
  V.preso = j.bloqueado ? V.preso + dt : 0;
  if (V.preso > 0.6) return fim(); // encostou num morro ou prédio: fecha
  return true;
}

// Pack da outra raça que o bot pode pegar no mundo: o largado fora do palete, igual ao jogador; dentro da cidade de um clã
// também (André 2026-12-26: "se tiver largado fora do palete pode pegar até outro clã inimigo"). As outras zonas seguras
// (totem, mercador, cais, área inicial) seguem fora do caminho dele, e carrinho e navio dentro da cidade não apanham.
export const packSoltoBot = (sim, o) => !o.fica && (naBaseSegura(o.x, o.z) || !sim.zonaSeguraGuerra(o.x, o.z));
