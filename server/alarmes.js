// Alarmes do servidor e o "Reportar bug" (André 2026-12-09: "A1 e a 2 para agora"). SÓ LÊ o mundo: nada muda no jogo.
// 1) ALARMES ("travou sem avisar"): a cada ALARMES.passoS s olha
//    a) a missão de aliado de cada jogador de gente que não anda (nada mudou em missaoMin min com ele mexendo no jogo), o
//       carrinho quebrado da escolta que passou do prazo do conserto e a caravana que empacou com a missão valendo;
//    b) bot querendo andar sem sair de um círculo (preso), bot com tarefa sem nada mudar (parado), caído sem levantar e
//       morrendo em laço no mesmo lugar;
//    c) ferramenta ou veículo que some da mochila do jogador sem ele ter vendido, guardado, trocado ou leiloado;
//    d) corrida de dungeon sem progresso com gente lá dentro (e longa demais); e) caravana de clã parada na estrada.
//    Cada alarme vai para o dia (fuso de Brasília) com a hora, o lugar e o porquê; o mesmo alvo só volta depois de
//    esperaMin min. Sai no /npcs.json com o crachá (campo alarmes) e no relatório das 9h.
// 2) REPORTAR BUG (botão em Configurações > Ajustes, menu_topo.gd): um toque grava a foto do momento: hora, lugar, estado,
//    missão, corrida, time, as últimas ações e avisos do jogador, a trilha dos últimos 2 min, os bots por perto (o estado e
//    as últimas mudanças de cada um), os alarmes ligados a eles e a saúde do servidor. Do aparelho vêm só números (FPS,
//    ping, modelo, versão, a posição que o app vê). Nenhum texto digitado; o chat nunca entra no anel de ações.
// 3) CAÇA NOS DIÁRIOS DOS BOTS (André 2026-12-09: "se você analisasse o relatório diário dos bots dos 12 clãs", o barquinho
//    sumindo devia ter aparecido ali): cada bot ganha um diário (as últimas mudanças de estado, ouro, item, veículo, queda,
//    salto e o que o cérebro anotou na evolução dele) e as contas do dia (km andados, ouro e itens que entraram e saíram,
//    quedas, saltos). Em cima disso, a caça procura: ferramenta ou veículo que sai do clã bot (mochilas + Baú do Clã) sem
//    leilão nem nada anotado; carrinho da caravana que sai vazio (ou sem todos os packs feitos); quedas repetidas no mesmo
//    lugar (fora da guerra); ordem de recurso ou pack sem progresso; vai e volta sem resultado; recurso "não achado" que
//    existe no mundo; ouro ou material do clã que cai de uma vez sem nada que explique. Cada achado leva o diário do bot.
// Barato: só números a cada passoS s (~70 corpos), os avisos de cada jogador (uma volta nos eventos do passo) e um anel de
// 30 comandos por conta. Nada disso pesa no passo da sala.
import { ITENS, CLAS_NPC, REPUTACAO, ENCOMENDA, vigorAgora, vigorMax } from '@rpg/shared';
import { pisoVigorOrdem } from '@rpg/shared/regra-bot.js'; // o piso de vigor da ordem (20%): o mesmo que põe o bot no Livre

export const ALARMES = {
  passoS: 5, // olha o mundo a cada 5 s
  ativoS: 120, missaoMin: 8, // missão sem andar por 8 min com o jogador mexendo (andou ou mandou comando nos últimos 2 min)
  corridaMin: 5, corridaLongaMin: 45, // corrida sem progresso (ondas, monstros, dano, chefe, fogueira) com gente lá dentro
  presoMin: 5, presoRaio: 12, presoQuer: 0.8, // bot querendo andar em 80% das olhadas sem sair de 12 m em 5 min
  paradoMin: 20, // bot com tarefa (ordem, recurso, pack, caravana, viagem) sem nada mudar (lugar, XP, ouro, mochila, vigor)
  caidoMin: 3, // bot caído sem levantar (o renascer é de segundos)
  mortesN: 6, mortesMin: 30, mortesRaio: 120, // bot caindo 6 vezes em 30 min no mesmo lugar (a volta para casa é na 5ª)
  caravanaMin: 6, // caravana de clã na estrada sem andar 8 m nem entregar
  itemS: 90, // o comando que explica um item que sumiu (vender, baú, troca, leilão) vale por 90 s
  esperaMin: 30, // o mesmo alarme do mesmo alvo só volta depois disso
  maxDia: 400, porTipo: 40, relatorio: 30, relTipo: 6, dias: 2, quem: 20, // por dia: até 400 guardados (40 de cada tipo); o relatório leva os 30 últimos, os 6 últimos de cada tipo e os 20 alvos que mais apitaram
  cmds: 30, avisos: 15, trilha: 24, mudancas: 10, // anéis de cada conta (comandos, avisos, 2 min de trilha) e de cada bot (mudanças de estado)
  esqueceMin: 120, // conta ou bot fora do mundo há mais que isso sai da memória
  bugs: 40, bugsRelatorio: 40, bugEsperaS: 20, bugDia: 10, botsPerto: 10, pertoM: 60, // Reportar bug (a lista guarda até bugDia de cada conta: uma conta não empurra as outras para fora)
  // caça nos diários dos bots
  diario: 40, diarioAlarme: 10, juntaS: 120, // as últimas 40 linhas do diário; ouro e o mesmo item em 2 min viram uma linha só
  saltoM: 60, // mais que isso em 5 s não é andar: salto (renascer, totem, destrava)
  ordemMin: 20, ordemPerto: 100, // ordem de recurso ou pack sem juntar nada nem chegar 100 m mais perto do alvo em 20 min
  recursoMin: 5, recursoCadaMin: 10, // ordem de recurso sem alvo nenhum há 5 min: o recurso existe no mundo? (no máximo a cada 10 min)
  vaiVoltaMin: 10, vaiVoltaM: 400, vaiVoltaRaio: 100, vaiVoltaTrocas: 8, // 400 m andados em 10 min sem sair de 100 m e sem resultado; ou 8 trocas entre até 3 estados
  mortesLugarM: 40, mortesLugarN: 4, mortesLugarH: 2, // 4 quedas fora da guerra a até 40 m uma da outra em 2 h, de qualquer bot
  itemClaS: 90, // ferramenta ou veículo que sai do clã bot e não volta em 90 s
  ouroQueda: 300, ouroParte: 0.25, matQueda: 20, matParte: 0.5, // de uma vez: o ouro do clã cai 300 ou mais e 25% ou mais; um material, 20 ou mais e metade ou mais
  contasMin: 10, // as contas do dia dos bots vão para o banco no máximo a cada 10 min
  botsDia: 300, // contas do dia de no máximo 300 bots
};
export const BUG_OK = 'Bug registrado! Obrigado, vamos olhar.';
export const TIPOS_ALARME = {
  missao_parada: 'Missão de aliado sem andar', escolta_carrinho: 'Escolta: carrinho quebrado passou do prazo', escolta_empacou: 'Escolta: a caravana empacou',
  bot_preso: 'Bot querendo andar e preso', bot_parado: 'Bot com tarefa parado', bot_caido: 'Bot caído sem levantar', bot_morte_laco: 'Bot caindo em laço no mesmo lugar',
  item_sumiu: 'Item sumiu da mochila', corrida_parada: 'Corrida da dungeon sem progresso', corrida_longa: 'Corrida da dungeon longa demais',
  caravana_parada: 'Caravana parada na estrada', caravana_empacou: 'Caravana empacou',
  bot_item_sumiu: 'Ferramenta ou veículo sumiu do clã bot', carrinho_vazio: 'Carrinho saiu vazio ou sem todos os packs', mortes_mesmo_lugar: 'Quedas repetidas no mesmo lugar',
  ordem_sem_progresso: 'Ordem de recurso ou pack sem progresso', vai_e_volta: 'Vai e volta sem resultado', recurso_nao_achado: 'Recurso não achado, mas existe no mundo',
  ouro_sumiu: 'Ouro do clã bot caiu sem motivo', material_sumiu: 'Material do clã bot sumiu sem motivo',
};

const BR = 3 * 3600e3;
const diaBR = (ms) => new Date(ms - BR).toISOString().slice(0, 10);
const horaBR = (ms) => new Date(ms - BR).toISOString().slice(11, 19);
const r1 = (v) => Math.round((+v || 0) * 10) / 10;
const rd = (v) => Math.round(+v || 0);
const txt = (v, n = 40) => (v == null ? '' : String(v).slice(0, n));
const chaveDe = (j) => (j.conta != null ? String(j.conta) : 's' + j.id); // a conta ('c12'; sem contas, no teste local, 'n:' + nome); sem conta, a sessão
const chaveCliente = (c) => (c.auth?.id != null ? 'c' + c.auth.id : 's' + c.sessionId);
const distXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// ferramentas e veículos (barquinho, carrinho, navio, picareta, machado, vara...): não se gastam, só saem por um motivo
const DURAVEIS = Object.keys(ITENS).filter((k) => ITENS[k]?.ferramenta);

// comandos que nunca entram no anel: o movimento e o ping (muitos por segundo), a conversa (chat, IA: texto de gente), a
// chave de IA e o que é só do aparelho (idioma, aparência, desempenho)
const NAO_ANOTA = new Set(['entrada', 'pos', 'ping', 'lentidao', 'barra_vista', 'leveMover', 'leveMapa', 'painel', 'idioma', 'chat', 'amiga', 'falar', 'chaveIa', 'trocarNome', 'ficha', 'aparencia', 'visual', 'mudarAparencia', 'mudarVisual', 'criando', 'pronto', 'build', 'barra', 'entrei', 'bug', 'leveFazenda', 'leveMissoes', 'leveReceitas', 'leveCla']);
// comandos que guardam um detalhe curto (a ação, o item, a receita, a peça): só letras, números e _
const DETALHE = new Set(['item', 'bau', 'forno', 'pack', 'veiculo', 'cla', 'time', 'aliados', 'leilao', 'troca', 'diaria', 'guilda', 'pvp', 'duelo', 'amigo', 'pescar', 'criar', 'construir', 'desmontar', 'fabricar', 'comando', 'packTime', 'montar', 'vila', 'totem', 'sair_dg', 'plantarArvore', 'horta', 'habQ', 'matcla', 'missaoTeste', 'modo']);
const limpo = (v) => (typeof v === 'string' && /^[A-Za-z0-9_]{1,24}$/.test(v) ? v : '');
// o que explica um item que sumiu: vendeu, jogou fora, destruiu, sintetizou ou evoluiu (comando item), guardou no baú,
// trocou, leiloou, deu ao clã, ou um reset de teste
const ITEM_SAI = new Set(['vender', 'vender_varios', 'apagar', 'destruir', 'sintetizar', 'evoluir', 'fazer_passe']);
const EXPLICA = new Set(['bau', 'troca', 'leilao', 'matcla', 'resetar', 'resetPartida', 'nivelTeste', 'skillTeste', 'missaoTeste']);
// (o comando item leva o item do lugar tocado: 'vender:vara' explica a vara, não a picareta)
const explica = ([, tipo, a], k) => { if (EXPLICA.has(tipo)) return true; if (tipo !== 'item') return false; const [acao, item] = String(a).split(':'); return ITEM_SAI.has(acao) && (!item || item === k); };

// o que o bot está fazendo, numa linha curta (o retrato do bug e as mudanças de estado)
export function estadoBot(b, tempo = 0) {
  if (!b) return '';
  const ia = b.ia || {}, l = [];
  if (b.morto) l.push('caído');
  if (ia.fase) l.push(txt(ia.fase, 16));
  const av = ia.av; if (av) l.push(`av:${txt(av.fase, 12)}${av.c?.id ? '@' + txt(av.c.id, 16) : ''}${av.k ? ':' + txt(av.k, 16) : ''}`);
  const o = ia.ordem; if (o?.tipo && !(o.ate != null && o.ate <= tempo)) l.push('ordem:' + txt(o.tipo, 12));
  if (ia.levar?.r) l.push('levar:' + txt(ia.levar.r, 16));
  if (ia.caravana) l.push('caravana');
  if (ia.packOrdem || ia.packTarefa) l.push('pack');
  if (ia.voltaBase) l.push('volta p/ casa');
  if (b.coleta) l.push('coletando');
  if (b.pesca) l.push('pescando');
  if (b.veiculo) l.push('v:' + txt(b.veiculo, 12));
  if (b.corrida) l.push('corrida');
  const st = ia.funcaoSt; if (st?.txt && !(st.ate != null && st.ate < tempo)) l.push('"' + txt(st.txt, 48) + '"');
  return l.join(' · ');
}
// tem tarefa: uma ordem de verdade, recurso para levar, pack, caravana ou uma viagem em andamento
const temTarefa = (b, tempo) => { const ia = b.ia || {}, o = ia.ordem; return !!(ia.levar || ia.caravana || ia.packOrdem || ia.packTarefa || ia.viagem || (o?.tipo && o.tipo !== 'espera' && !(o.ate != null && o.ate <= tempo))); };
// o que o corpo carrega, item a item: a mochila mais o barquinho em uso ou guardado à parte (ele sai da mochila na água)
function contarCorpo(b) {
  const o = {};
  for (const it of b.prog?.mochila || []) if (it?.k) o[it.k] = (o[it.k] | 0) + (it.n || 1);
  if (b.veiculo === 'barquinho' || b.prog?.barcoFora === 1) o.barquinho = (o.barquinho | 0) + 1;
  return o;
}
// ferramentas e veículos que a pessoa tem (na mochila, em uso, o barquinho guardado à parte, o navio na água)
function ferramentasDe(j) {
  const p = j.prog, s = new Set();
  for (const o of p.mochila) if (o?.k && ITENS[o.k]?.ferramenta) s.add(o.k);
  if (j.veiculo) s.add(j.veiculo);
  if (p.barcoFora === 1) s.add('barquinho');
  if (p.navio?.chao) s.add('navio');
  if (p.carrinho?.chao) s.add('carrinho');
  return s;
}
// a queda que o cérebro anota na evolução do bot (shared/amiga.js textoMorteAmiga): "campo · fase · por X · em x,z"
function lerQueda(t) {
  const s = String(t || ''), m = /em (-?\d+),(-?\d+)/.exec(s);
  return { x: m ? +m[1] : null, z: m ? +m[2] : null, de: txt(/por ([^·]+)/.exec(s)?.[1]?.trim(), 40), guerra: /por guerra/.test(s) };
}

export class Alarmes {
  constructor() {
    this.dias = new Map(); this.espera = new Map(); this.contas = new Map(); this.bots = new Map(); this.corr = new Map(); this.car = new Map();
    this.clas = new Map(); this.quedas = []; // contas de cada clã bot e as quedas das últimas horas (todos os bots)
    this.bugs = []; this.nBug = 0; this.mudou = false; this.bugsMudou = false; this.contasMudou = false; this.salvoT = 0;
    this.bugDia = { dia: '', n: {} }; // bugs de hoje por conta: fica fora do registro da conta (que some em 2 h) e vai para o banco
  }
  // um olhar que falhou não derruba o passo (revisão 09/12): conta no dia e avisa no log no máximo uma vez por minuto
  erro(e, agora = Date.now()) {
    const D = this.D || this.dia(agora);
    D.erros = (D.erros | 0) + 1; D.erro = txt(e?.stack || e?.message || e, 400); this.mudou = true;
    if (agora - (this.erroT || 0) > 60e3) { this.erroT = agora; console.error('Alarmes: um olhar falhou:', e?.message || e); }
  }

  // ---------- registro ----------
  reg(chave) {
    let R = this.contas.get(chave);
    if (!R) { R = { chave, cmds: [], avisos: [], trilha: [], cmdT: 0, andouT: 0, vistoT: Date.now() }; this.contas.set(chave, R); }
    return R;
  }
  botReg(id) {
    let B = this.bots.get(id);
    if (!B) { B = { id, mud: [], mortes: [], dia: [], ptos: [], path: 0, vistoT: Date.now() }; this.bots.set(id, B); }
    return B;
  }
  dia(agora) {
    const dia = diaBR(agora); let D = this.dias.get(dia);
    if (!D) { D = { dia, total: 0, tipos: {}, quem: {}, ultimos: [], cortados: 0, bots: {} }; this.dias.set(dia, D); for (const d of [...this.dias.keys()].sort().slice(0, -ALARMES.dias)) this.dias.delete(d); }
    return D;
  }
  // um alarme: false = o mesmo (tipo + chave) apitou há menos de esperaMin min
  alarme(tipo, chave, o, agora = Date.now()) {
    const k = tipo + ':' + chave, t0 = this.espera.get(k);
    if (t0 != null && agora - t0 < ALARMES.esperaMin * 60e3) return false;
    this.espera.set(k, agora);
    const D = this.dia(agora);
    D.total++; D.tipos[tipo] = (D.tipos[tipo] | 0) + 1;
    if (o.quem && (Object.hasOwn(D.quem, o.quem) || Object.keys(D.quem).length < 300)) D.quem[o.quem] = (D.quem[o.quem] | 0) + 1;
    if (D.ultimos.length < ALARMES.maxDia && D.tipos[tipo] <= ALARMES.porTipo) D.ultimos.push({ h: horaBR(agora), tipo, ...o }); else D.cortados++;
    if (o.bot && Object.hasOwn(D.bots, o.bot)) { const c = D.bots[o.bot]; c.a = (c.a | 0) + 1; }
    this.mudou = true;
    return true;
  }
  // ---------- o diário de cada bot ----------
  // uma linha: [hora, tipo, ...]. Ouro seguido em 2 min vira uma linha (soma e o total); o mesmo item também
  anotar(B, agora, tipo, a, b) {
    const L = B.dia, j = ALARMES.juntaS * 1000;
    if (tipo === 'ouro') { const u = L[L.length - 1]; if (u && u[1] === 'ouro' && agora - u[0] <= j) { u[0] = agora; u[2] += a; u[3] = b; return; } }
    if (tipo === 'item') for (let i = L.length - 1; i >= Math.max(0, L.length - 6); i--) { const u = L[i]; if (agora - u[0] > j) break; if (u[1] === 'item' && u[2] === a) { u[0] = agora; u[3] += b; return; } }
    L.push(b === undefined ? [agora, tipo, a] : [agora, tipo, a, b]); if (L.length > ALARMES.diario) L.shift();
  }
  diarioDe(B, n = ALARMES.diarioAlarme) { return B ? B.dia.slice(-n).map(([t, ...v]) => [horaBR(t), ...v]) : []; }

  // ---------- ganchos do servidor ----------
  // cada mensagem do cliente (server/index.js ouvir): o tipo e um detalhe curto, nunca o texto
  comando(c, tipo, m, sim, agora = Date.now()) {
    if (NAO_ANOTA.has(tipo)) return;
    const j = sim?.jogadores?.get(c.sessionId), R = this.reg(j ? chaveDe(j) : chaveCliente(c)); // a mesma chave do bug e do olharJogador
    let a = '';
    if (DETALHE.has(tipo) && m && typeof m === 'object') {
      a = limpo(m.acao) || limpo(m.k) || limpo(m.c) || limpo(m.r) || (tipo === 'habQ' ? limpo(m.id) : '');
      if (tipo === 'item' && Number.isInteger(m.i) && m.i >= 0 && m.i < 400) { const k = limpo(sim?.jogadores?.get(c.sessionId)?.prog?.mochila?.[m.i]?.k); if (k) a += ':' + k; }
    } else if (tipo === 'habilidade' && Number.isInteger(m)) a = String(m);
    const L = R.cmds, u = L[L.length - 1];
    if (u && u[1] === tipo && u[2] === a && agora - u[0] < 15e3) { u[0] = agora; u[3]++; } else { L.push([agora, tipo, a, 1]); if (L.length > ALARMES.cmds) L.shift(); }
    R.cmdT = agora;
  }
  // os eventos do passo (server/index.js tickDeVerdade): os avisos de cada jogador de gente (o texto do jogo, nunca o chat)
  eventos(sim, eventos, agora = Date.now()) {
    for (let i = 0; i < eventos.length; i++) {
      const e = eventos[i];
      if (e.t !== 'aviso' || !e.para || typeof e.texto !== 'string') continue;
      const j = sim.jogadores.get(e.para); if (!j || j.bot) continue;
      const L = this.reg(chaveDe(j)).avisos; L.push([agora, e.texto.slice(0, 140)]); if (L.length > ALARMES.avisos) L.shift();
    }
  }

  // ---------- o passo (a cada passoS s) ----------
  passo(sims, agora = Date.now()) {
    this.D = this.dia(agora); // o dia de Brasília, uma vez por passo
    for (const sim of sims) {
      try {
        // os corpos dos bots e o clã bot de cada um (o líder, os fixos e os recrutas da lista do clã)
        const corpos = new Map(), doCla = new Map();
        for (const x of sim.amigosIa || []) if (x.amiga && x.AMIGA?.id) corpos.set(x.AMIGA.id, x.amiga);
        if (sim.clasNpc) for (const C of CLAS_NPC) { const E = sim.clasNpc[C.id]; if (E) for (const id of [C.lider, ...(C.membros || []), ...(E.m || []).map((m) => m?.id)]) if (id && !doCla.has(id)) doCla.set(id, C); }
        for (const j of sim.jogadores.values()) if (!j.bot && j.prog && !j.criando) try { this.olharJogador(sim, j, agora); } catch (e) { this.erro(e, agora); }
        for (const x of sim.amigosIa || []) if (x.amiga) try { this.olharBot(sim, x, x.amiga, agora, doCla.get(x.AMIGA?.id)); } catch (e) { this.erro(e, agora); }
        if (sim.corridas?.size) for (const C of sim.corridas.values()) try { this.olharCorrida(sim, C, agora); } catch (e) { this.erro(e, agora); }
        if (sim.clasNpc) for (const C of CLAS_NPC) { const E = sim.clasNpc[C.id]; if (!E) continue; try { if (E.car) this.olharCaravana(sim, C, E, agora); this.olharClaBot(sim, C, E, corpos, agora); } catch (e) { this.erro(e, agora); } }
      } catch (e) { this.erro(e, agora); }
    }
    const velho = agora - ALARMES.esqueceMin * 60e3;
    for (const [k, R] of this.contas) if (R.vistoT < velho && R.cmdT < velho) this.contas.delete(k);
    for (const [k, B] of this.bots) if (B.vistoT < velho) this.bots.delete(k);
    for (const M of [this.corr, this.car, this.clas]) for (const [k, o] of M) if (o.vistoT < agora - 10 * 60e3) M.delete(k);
    for (const [k, t] of this.espera) if (agora - t > ALARMES.esperaMin * 60e3) this.espera.delete(k);
    const lim = agora - ALARMES.mortesLugarH * 3600e3; while (this.quedas.length && this.quedas[0].t < lim) this.quedas.shift();
  }

  olharJogador(sim, j, agora) {
    const R = this.reg(chaveDe(j));
    R.vistoT = agora; R.nome = txt(j.nome, 30); R.sessao = j.id;
    const x = rd(j.x), z = rd(j.z);
    R.trilha.push([x, z, agora]); if (R.trilha.length > ALARMES.trilha) R.trilha.shift();
    if (R.px == null || Math.hypot(j.x - R.px, j.z - R.pz) > 3) { R.px = j.x; R.pz = j.z; R.andouT = agora; }
    if (j.morto) R.morreuT = agora;
    this.olharMissao(sim, j, R, agora);
    this.olharItens(sim, j, R, agora);
  }

  // a missão de aliado (shared/reputacao.js repA): a assinatura do progresso dela não mudou em missaoMin min
  olharMissao(sim, j, R, agora) {
    const A = j.prog.repA;
    if (!A) { R.mis = null; return; }
    const C = sim.claRep?.(A.cid), L = C ? sim.liderNpc?.(C) : null, K = A.tipo === 'escolta' ? sim.clasNpc?.[A.cid]?.car : null;
    const Cr = A.cr ? sim.corridas?.get(A.cr) : null;
    const sig = [A.tipo, A.cid, A.n | 0, A.perto ? 1 : 0, A.car || '', A.ir ? 1 : 0, A.qb ? 1 : 0, A.cr || '', A.chegou ? 1 : 0, A.lg ? 1 : 0,
      K ? `${K.id}/${K.fase}/${K.feitos | 0}/${K.entregues | 0}` : '', L ? `${Math.round(L.x / 8)},${Math.round(L.z / 8)}` : '',
      Cr ? `${(Cr.ondas || []).filter((o) => o.feita).length}/${Cr.mobs?.size | 0}` : ''].join('|');
    const quem = R.nome || R.chave, onde = { conta: R.chave, quem, x: rd(j.x), z: rd(j.z) };
    const det = () => ({ ...onde, cid: A.cid, cla: txt(C?.n, 30), missao: A.tipo, n: A.n | 0, meta: A.meta | 0, perto: !!A.perto, lider: L ? { x: rd(L.x), z: rd(L.z), d: rd(distXZ(L, j)), morto: !!L.morto, est: estadoBot(L, sim.tempo) } : null, escolta: K ? { fase: K.fase, feitos: K.feitos | 0, entregues: K.entregues | 0, empacou: !!K.empacou } : null, ponto: Number.isFinite(A.x) ? [rd(A.x), rd(A.z)] : null });
    if (!R.mis || R.mis.sig !== sig || R.mis.cid !== A.cid) R.mis = { sig, cid: A.cid, t: agora };
    else if (agora - R.mis.t >= ALARMES.missaoMin * 60e3 && agora - Math.max(R.andouT, R.cmdT) <= ALARMES.ativoS * 1000) {
      R.mis.t = agora;
      this.alarme('missao_parada', R.chave + ':' + A.cid, { ...det(), min: ALARMES.missaoMin, porque: `nada da missão mudou em ${ALARMES.missaoMin} min com o jogador mexendo` }, agora);
    }
    // escolta: o carrinho quebrado do líder passou do prazo do conserto e a missão segue (devia ter falhado com aviso)
    const prazo = ((REPUTACAO.escolta?.conserto || 120) + 30) * 1000;
    if (A.qb && agora - A.qb > prazo) this.alarme('escolta_carrinho', R.chave + ':' + A.cid, { ...det(), porque: `carrinho quebrado há ${Math.round((agora - A.qb) / 1000)} s e a missão não acabou` }, agora);
    if (K?.empacou && A.car === K.id) this.alarme('escolta_empacou', R.chave + ':' + A.cid, { ...det(), porque: 'a caravana da escolta empacou com a missão valendo' }, agora);
  }

  // ferramenta ou veículo que some sem o comando que explica (vender, baú, troca, leilão...) e sem morte por perto
  olharItens(sim, j, R, agora) {
    if (!Array.isArray(j.prog.mochila)) return;
    const tem = ferramentasDe(j), antes = R.itens;
    R.itens = tem;
    if (!antes) return;
    for (const k of antes) {
      if (tem.has(k)) continue;
      const janela = R.cmds.filter((c) => agora - c[0] <= ALARMES.itemS * 1000);
      if (janela.some((c) => explica(c, k)) || (R.morreuT && agora - R.morreuT <= ALARMES.itemS * 1000)) continue;
      this.alarme('item_sumiu', R.chave + ':' + k, { conta: R.chave, quem: R.nome || R.chave, x: rd(j.x), z: rd(j.z), item: k, veiculo: j.veiculo || null, barcoFora: j.prog.barcoFora === 1,
        ultimos: janela.slice(-8).map(([t, tipo, a, n]) => [Math.round((agora - t) / 1000), tipo, a, n]), porque: 'sumiu da mochila sem vender, guardar, trocar ou leiloar' }, agora);
    }
  }

  olharBot(sim, x, b, agora, C = null) {
    const id = x.AMIGA?.id; if (!id) return;
    const B = this.botReg(id), t = sim.tempo || 0, p = b.prog || {};
    B.vistoT = agora; B.nome ||= txt(x.AMIGA.nome || b.nome || id, 30);
    const D = this.D || (this.D = this.dia(agora));
    let cd = Object.hasOwn(D.bots, id) ? D.bots[id] : null;
    if (!cd) { cd = { n: B.nome, c: C ? txt(C.n, 30) : null, km: 0, oE: 0, oS: 0, iE: 0, iS: 0, q: 0, s: 0 }; if (Object.keys(D.bots).length < ALARMES.botsDia) D.bots[id] = cd; }
    // mudanças de estado (o retrato do bug mostra as últimas de cada bot por perto)
    const est = estadoBot(b, t);
    if (est !== B.est) { B.est = est; B.mud.push([agora, est, rd(b.x), rd(b.z)]); if (B.mud.length > ALARMES.mudancas) B.mud.shift(); this.anotar(B, agora, 'estado', est); }
    this.diarioBot(sim, B, b, cd, agora);
    const onde = () => ({ bot: id, quem: B.nome, ...(C ? { cla: txt(C.n, 30) } : {}), x: rd(b.x), z: rd(b.z), nv: p.nivel | 0, est }); // só quando apita
    // caiu de novo (mortesSeg.t muda a cada queda, shared/simulacao.js morrer): o lugar é o da última olhada de pé
    const mt = b.mortesSeg?.t;
    if (mt != null && B.mt !== undefined && mt !== B.mt) {
      const q = { t: agora, x: B.lx ?? b.x, z: B.lz ?? b.z };
      B.mortes.push(q); if (B.mortes.length > 12) B.mortes.shift();
      const perto = B.mortes.filter((o) => agora - o.t <= ALARMES.mortesMin * 60e3 && Math.hypot(o.x - q.x, o.z - q.z) <= ALARMES.mortesRaio);
      if (perto.length >= ALARMES.mortesN) this.alarme('bot_morte_laco', id, { ...onde(), x: rd(q.x), z: rd(q.z), mortes: perto.length, de: b.quedaDe ? txt(b.quedaDe.nome || b.quedaDe.tipo, 24) : '', porque: `${perto.length} quedas em ${ALARMES.mortesMin} min a até ${ALARMES.mortesRaio} m`, diario: this.diarioDe(B) }, agora);
    }
    B.mt = mt ?? null;
    if (!b.morto) { B.lx = b.x; B.lz = b.z; } else B.morteT = agora;
    // caído sem levantar
    if (b.morto) { B.caidoT ||= agora; if (agora - B.caidoT >= ALARMES.caidoMin * 60e3) this.alarme('bot_caido', id, { ...onde(), min: Math.round((agora - B.caidoT) / 60e3), porque: `caído há ${Math.round((agora - B.caidoT) / 60e3)} min sem levantar` }, agora); B.anc = null; B.sig = null; B.ord = null; B.semAlvoT = 0; return; }
    B.caidoT = 0;
    // preso: querendo andar (entrada) sem sair de presoRaio m em presoMin min, fora de luta, coleta e pesca
    const e = b.entrada, quer = !!e && Math.hypot(e.mx || 0, e.mz || 0) > 0.15 && !b.coleta && !b.pesca;
    const luta = t - (b.lutouT ?? -1e9) < 30;
    if (luta) B.lutaT = agora;
    if (luta || !B.anc || Math.hypot(b.x - B.anc.x, b.z - B.anc.z) > ALARMES.presoRaio) B.anc = { x: b.x, z: b.z, t: agora, n: 0, q: 0 };
    else {
      B.anc.n++; if (quer) B.anc.q++;
      if (agora - B.anc.t >= ALARMES.presoMin * 60e3) {
        if (B.anc.q >= B.anc.n * ALARMES.presoQuer) this.alarme('bot_preso', id, { ...onde(), viagem: b.ia?.viagem && Number.isFinite(b.ia.viagem.fx) ? [rd(b.ia.viagem.fx), rd(b.ia.viagem.fz)] : null, porque: `querendo andar e sem sair de ${ALARMES.presoRaio} m em ${ALARMES.presoMin} min`, diario: this.diarioDe(B) }, agora);
        B.anc = { x: b.x, z: b.z, t: agora, n: 0, q: 0 };
      }
    }
    // parado com tarefa: lugar (6 m), XP, ouro, mochila, vigor e o estado iguais por paradoMin min
    const vg = vigorAgora(p.vigor, agora);
    const sig = `${Math.round(b.x / 6)},${Math.round(b.z / 6)}|${p.xp | 0}|${p.nivel | 0}|${p.ouro | 0}|${B.nMoch}|${Math.floor(vg)}|${est}`;
    if (!temTarefa(b, t) || sig !== B.sig) { B.sig = sig; B.sigT = agora; }
    else if (agora - B.sigT >= ALARMES.paradoMin * 60e3) {
      B.sigT = agora;
      this.alarme('bot_parado', id, { ...onde(), porque: `com tarefa e nada mudou em ${ALARMES.paradoMin} min (lugar, XP, ouro, mochila, vigor)`, diario: this.diarioDe(B) }, agora);
    }
    this.olharOrdem(sim, B, b, onde, vg, agora);
  }

  // o diário: ouro, itens (mochila + barquinho), veículo, saltos, a trilha de cada minuto e o que o cérebro anotou na
  // evolução do bot (shared/amiga.js evolucaoAmiga: nível, queda com o lugar e quem matou, leilão, reforço, síntese...)
  diarioBot(sim, B, b, cd, agora) {
    const p = b.prog || {};
    const ouro = p.ouro | 0;
    if (B.ouro != null && ouro !== B.ouro) { const d = ouro - B.ouro; this.anotar(B, agora, 'ouro', d, ouro); if (d > 0) cd.oE += d; else cd.oS -= d; this.contasMudou = true; }
    B.ouro = ouro;
    const cont = contarCorpo(b), antes = B.cont;
    let nm = 0; for (const k in cont) nm += cont[k]; B.nMoch = nm - (b.veiculo === 'barquinho' || p.barcoFora === 1 ? 1 : 0); // a mochila, para as assinaturas
    if (antes) {
      for (const k in cont) { const d = cont[k] - (antes[k] | 0); if (d) { this.anotar(B, agora, 'item', k, d); if (d > 0) cd.iE += d; else cd.iS -= d; } }
      for (const k in antes) if (!(k in cont)) { this.anotar(B, agora, 'item', k, -antes[k]); cd.iS += antes[k]; }
    }
    B.cont = cont;
    // o que ele juntou do recurso da ordem (só o que entra na mochila conta; deixar no Baú do Clã não é perder)
    const lev = b.ia?.levar;
    if (lev?.item) { const n = cont[lev.item] | 0; if (B.levK === lev.item && n > B.levN) B.levG = (B.levG | 0) + n - B.levN; B.levK = lev.item; B.levN = n; }
    const v = b.veiculo || '';
    if (B.veic !== undefined && v !== B.veic) this.anotar(B, agora, 'veiculo', v || '(desceu)');
    B.veic = v;
    // equipamento (o conserto e a troca de peça explicam ouro que saiu)
    let eq = ''; const pe = p.equip; if (pe) for (const s in pe) { const it = pe[s]; if (it?.k) eq += it.k + (it.r | 0) + '.' + (it.e | 0) + '.' + (it.d ?? '') + ','; }
    B.eqSig = eq;
    // andar e saltar
    if (B.px != null) {
      const d = Math.hypot(b.x - B.px, b.z - B.pz);
      if (d > ALARMES.saltoM) { this.anotar(B, agora, 'salto', [rd(B.px), rd(B.pz)], [rd(b.x), rd(b.z)]); cd.s++; B.nSalto = (B.nSalto | 0) + 1; } else { B.path += d; cd.km += d / 1000; }
    }
    B.px = b.x; B.pz = b.z;
    // a evolução que o cérebro anotou desde a última olhada
    const ev = b.evolucao;
    if (Array.isArray(ev) && ev.length) {
      const ult = ev[ev.length - 1].t || 0;
      if (B.evoT == null) B.evoT = ult;
      else if (ult > B.evoT) {
        let i = ev.length - 1; while (i > 0 && (ev[i - 1].t || 0) > B.evoT) i--;
        for (; i < ev.length; i++) {
          const o = ev[i];
          if (o.o === 'morreu') { const q = lerQueda(o.txt), qx = q.x ?? B.lx ?? b.x, qz = q.z ?? B.lz ?? b.z; this.anotar(B, agora, 'queda', [rd(qx), rd(qz)], q.de); cd.q++; this.quedaNoLugar(B, qx, qz, q, agora); }
          else this.anotar(B, agora, 'nota', txt(o.o, 12), txt(o.txt, 70));
        }
        B.evoT = ult;
      }
    }
    // um ponto por minuto: lugar, quanto andou, o resultado (XP, nível, ouro, mochila, pack) e se lutou ou caiu
    if (agora - (B.ptoT || 0) >= 60e3) {
      B.ptoT = agora;
      const res = `${p.xp | 0}|${p.nivel | 0}|${ouro}|${B.nMoch}|${p.pack ? 1 : 0}`;
      const ocupado = b.morto || agora - (B.lutaT || 0) < 60e3 || agora - (B.morteT || 0) < 60e3 ? 1 : 0;
      B.ptos.push([agora, b.x, b.z, B.path, res, ocupado]); if (B.ptos.length > ALARMES.vaiVoltaMin + 1) B.ptos.shift();
    }
  }

  // quedas repetidas no mesmo lugar, de qualquer bot (a guerra Chama x Geada é do jogo e não conta)
  quedaNoLugar(B, x, z, q, agora) {
    if (q.guerra) return;
    this.quedas.push({ t: agora, id: B.id, nome: B.nome, x, z, de: q.de });
    if (this.quedas.length > 400) this.quedas.shift();
    const lim = agora - ALARMES.mortesLugarH * 3600e3, R = ALARMES.mortesLugarM;
    const perto = this.quedas.filter((o) => o.t >= lim && Math.hypot(o.x - x, o.z - z) <= R);
    if (perto.length < ALARMES.mortesLugarN) return;
    const cx = perto.reduce((s, o) => s + o.x, 0) / perto.length, cz = perto.reduce((s, o) => s + o.z, 0) / perto.length;
    this.alarme('mortes_mesmo_lugar', `${Math.round(cx / R)},${Math.round(cz / R)}`, { bot: B.id, quem: B.nome, x: rd(cx), z: rd(cz), mortes: perto.length, bots: new Set(perto.map((o) => o.id)).size,
      lista: perto.slice(-8).map((o) => [horaBR(o.t), o.nome, o.de]), porque: `${perto.length} quedas fora da guerra a até ${R} m em ${ALARMES.mortesLugarH} h` }, agora);
  }

  // a ordem (recurso ou pack) que não anda, o recurso "não achado" que existe e o vai e volta sem resultado
  olharOrdem(sim, B, b, onde, vg, agora) {
    const ia = b.ia || {}, lev = ia.levar?.r ? ia.levar : null, pk = ia.packOrdem || ia.packTarefa;
    const gente = (b.time?.membros || []).some((id) => { const o = sim.jogadores.get(id); return o && !o.bot; }); // no time de gente: quem manda é o jogador
    const livre = !gente && !b.corrida && !ia.voltaBase;
    const res = B.ptos.length ? B.ptos[B.ptos.length - 1][4] : '';
    // descansando (ronda de 2026-12-15): abaixo do piso da ordem (20% do vigor) o cérebro põe o bot no Livre até o vigor
    // voltar (modoLivreAmiga e aplicarFuncoes, a mesma conta para todo bot) e ele não coleta nem anda para o recurso. O alarme
    // só calava com vigor abaixo de 1: hoje, 9 de 9 "recurso não achado" eram bots com "Sem vigor: no modo livre até o vigor voltar"
    const Rv = lev && ENCOMENDA.recursos[lev.r];
    const descansa = !!(Rv && ['minerar', 'lenha', 'pescar'].includes(Rv.coleta) && vg < pisoVigorOrdem(b.prog?.vigor?.m || vigorMax(b.prog)) + 1);
    // 1) ordem sem progresso: nada juntado (recurso) ou nada mudou (pack) e sem chegar 100 m mais perto do alvo em ordemMin min
    if ((lev || pk) && livre && vg >= 1 && !descansa) {
      const k = lev ? 'recurso:' + lev.r : 'pack';
      const O = B.ord?.k === k ? B.ord : (B.ord = { k, t: agora, g: B.levG | 0, res, alvo: null, d: Infinity });
      const a = ia.av?.c && Number.isFinite(ia.av.c.x) ? ia.av.c : ia.viagem && Number.isFinite(ia.viagem.fx) ? { x: ia.viagem.fx, z: ia.viagem.fz } : null;
      let chegando = false;
      if (a) { const d = distXZ(b, a); if (!O.alvo || Math.hypot(O.alvo[0] - a.x, O.alvo[1] - a.z) > 30) { O.alvo = [a.x, a.z]; O.d = d; } else if (O.d - d >= ALARMES.ordemPerto) { O.d = d; chegando = true; } }
      const juntou = lev ? (B.levG | 0) !== O.g : res !== O.res;
      if (juntou || chegando) { O.t = agora; O.g = B.levG | 0; O.res = res; }
      else if (agora - O.t >= ALARMES.ordemMin * 60e3) {
        O.t = agora;
        this.alarme('ordem_sem_progresso', B.id, { ...onde(), ordem: k, alvo: O.alvo ? [rd(O.alvo[0]), rd(O.alvo[1]), rd(O.d)] : null, vigor: Math.floor(vg), existe: lev ? this.existeRecurso(sim, b, lev.r) : null,
          porque: lev ? `${ALARMES.ordemMin} min sem juntar ${txt(lev.nome || lev.r, 20)} nem chegar ${ALARMES.ordemPerto} m mais perto do alvo` : `${ALARMES.ordemMin} min de pack sem nada mudar nem chegar ${ALARMES.ordemPerto} m mais perto`, diario: this.diarioDe(B) }, agora);
      }
    } else B.ord = null;
    // 2) recurso "não achado": ordem de coleta, vigor, e nenhum lugar para ir há recursoMin min. Existe no mundo?
    if (lev && ENCOMENDA.recursos[lev.r] && livre && vg >= 1 && !descansa && !ia.av && !b.coleta && !b.pesca) {
      B.semAlvoT ||= agora;
      if (agora - B.semAlvoT >= ALARMES.recursoMin * 60e3 && agora - (B.recT || 0) >= ALARMES.recursoCadaMin * 60e3) {
        B.recT = agora;
        const ex = this.existeRecurso(sim, b, lev.r);
        if (ex?.n) this.alarme('recurso_nao_achado', B.id, { ...onde(), recurso: lev.r, existe: ex, min: Math.round((agora - B.semAlvoT) / 60e3), porque: `ordem de ${txt(lev.nome || lev.r, 20)} sem lugar para ir há ${Math.round((agora - B.semAlvoT) / 60e3)} min, e o mundo tem ${ex.n} com carga`, diario: this.diarioDe(B) }, agora);
      }
    } else B.semAlvoT = 0;
    // 3) vai e volta: com uma meta, andou vaiVoltaM m em vaiVoltaMin min sem sair de vaiVoltaRaio m e sem resultado; ou
    //    trocou de estado vaiVoltaTrocas vezes entre até 3 estados, sem resultado
    const fn = ia.funcao?.k, meta = !!(lev || pk || ia.caravana || ia.viagem) && fn !== 'proteger' && fn !== 'fazenda' && fn !== 'arvores';
    const P = B.ptos;
    if (!meta || !livre || P.length <= ALARMES.vaiVoltaMin) return;
    const P0 = P[0], semResultado = P.every((o) => o[4] === P0[4] && !o[5]);
    if (!semResultado) return;
    const m = P[P.length - 1][3] - P0[3];
    if (m >= ALARMES.vaiVoltaM) {
      const cx = P.reduce((s, o) => s + o[1], 0) / P.length, cz = P.reduce((s, o) => s + o[2], 0) / P.length;
      const raio = Math.max(...P.map((o) => Math.hypot(o[1] - cx, o[2] - cz)));
      if (raio <= ALARMES.vaiVoltaRaio) this.alarme('vai_e_volta', B.id, { ...onde(), andou: rd(m), raio: rd(raio), min: ALARMES.vaiVoltaMin, porque: `andou ${rd(m)} m em ${ALARMES.vaiVoltaMin} min sem sair de ${rd(raio)} m e sem XP, ouro, item ou pack`, diario: this.diarioDe(B) }, agora);
    }
    const tro = B.mud.filter((o) => agora - o[0] <= ALARMES.vaiVoltaMin * 60e3), varios = new Set(tro.map((o) => o[1]));
    if (tro.length >= ALARMES.vaiVoltaTrocas && varios.size <= 3)
      this.alarme('vai_e_volta', B.id + ':estado', { ...onde(), trocas: tro.length, estados: [...varios], min: ALARMES.vaiVoltaMin, porque: `${tro.length} trocas entre ${varios.size} estados em ${ALARMES.vaiVoltaMin} min, sem resultado`, diario: this.diarioDe(B) }, agora);
  }
  // o recurso existe no mundo com carga? Quantos e o mais perto (só lê: shared/simulacao.js cargas)
  existeRecurso(sim, b, r) {
    const R = ENCOMENDA.recursos[r]; if (!R) return null;
    let n = 0, md = Infinity, perto = null;
    const ver = (x, z) => { n++; const d = Math.hypot(x - b.x, z - b.z); if (d < md) { md = d; perto = [rd(x), rd(z), rd(d)]; } };
    if (R.coleta === 'pescar') { for (const v of sim.spots || []) if (v?.ativo && v.lago) ver(v.x, v.z); }
    else if (sim.coletaveis) for (const no of sim.coletaveis.values()) {
      if (no.tipo !== R.no) continue;
      let c = 1; try { c = sim.cargas(b, no); } catch { c = 1; }
      if (c > 0) ver(no.x, no.z);
    }
    return { n, perto };
  }

  // ---------- o clã bot inteiro (mochilas de quem está no mundo + o Baú do Clã + cofre e fundo) ----------
  olharClaBot(sim, C, E, corpos, agora) {
    const pres = [...new Set([C.lider, ...(C.membros || []), ...(E.m || []).map((m) => m?.id)])].filter((id) => id && corpos.has(id)).sort();
    const chave = pres.join(',');
    let R = this.clas.get(C.id); if (!R) { R = {}; this.clas.set(C.id, R); }
    R.vistoT = agora;
    const tot = {}, ouroDe = {}, durDe = {};
    let ouro = (E.cofre | 0) + (E.fundo | 0);
    for (const id of pres) {
      const b = corpos.get(id), B = this.bots.get(id), cont = B?.cont || contarCorpo(b);
      ouroDe[id] = b.prog?.ouro | 0; ouro += ouroDe[id];
      for (const k in cont) tot[k] = (tot[k] | 0) + cont[k];
      const dd = {}; for (const k of DURAVEIS) if (cont[k]) dd[k] = cont[k]; durDe[id] = dd;
    }
    const bau = {}; for (const it of E.bau || []) if (it?.k) { bau[it.k] = (bau[it.k] | 0) + (it.n || 1); tot[it.k] = (tot[it.k] | 0) + (it.n || 1); }
    // o que explica uma queda: o clã anotou (contratou, subiu, caravana, carrinho, base), pagou a semana, mexeu no carrinho,
    // na caravana ou na base; um membro anotou na evolução (leilão, reforço, síntese, queda), trocou de peça, caiu ou fez pack
    const L = sim.liderNpc?.(C), Bs = sim.baseDoClaNpc?.(C), K = E.car, c = L?.prog?.carrinho, lg = E.log || [];
    let exp = `${lg.length}|${lg[lg.length - 1]?.t || 0}|${E.sem || 0}|${E.nv | 0}|${(E.m || []).length}|${K ? `${K.id}/${K.fase}/${K.feitos | 0}/${K.entregues | 0}` : ''}|${Bs ? `${Bs.nv}/${Bs.taxa}/${rd(Bs.x)},${rd(Bs.z)}` : ''}|${c ? `${c.lv | 0}/${c.quebrado ? 1 : 0}/${(c.packs || []).length}` : ''}`;
    for (const id of pres) { const b = corpos.get(id), B = this.bots.get(id), ev = b.evolucao; exp += `|${ev?.length ? ev[ev.length - 1].t : 0}/${b.morto ? 1 : 0}/${b.prog?.pack ? 1 : 0}/${B?.nSalto | 0}/${B?.eqSig || ''}`; }
    if (exp !== R.exp) { R.exp = exp; R.expT = agora; }
    const explicado = agora - (R.expT || 0) <= ALARMES.passoS * 2000;
    const mesmo = R.chave === chave;
    const base = { cla: txt(C.n, 30), quem: txt(L?.nome || C.n, 30), bot: C.lider, x: L ? rd(L.x) : null, z: L ? rd(L.z) : null };
    if (mesmo && R.ouro != null) {
      // o que subiu neste passo: coisa de comprar (poção, semente, comida, peça) explica ouro que saiu; o ouro que entrou
      // (vendeu) e outro item que subiu bastante (a fornalha, o pack: virou outra coisa) explicam material que saiu
      const subiu = {}; for (const k in tot) { const d = (tot[k] | 0) - (R.tot?.[k] | 0); if (d > 0) subiu[k] = d; }
      const comprou = Object.keys(subiu).some((k) => !ITENS[k]?.mat);
      // ouro: o clã inteiro (cofre, fundo e a bolsa de cada um) caiu de uma vez sem nada que explique
      const q = R.ouro - ouro;
      if (q >= Math.max(ALARMES.ouroQueda, ALARMES.ouroParte * R.ouro) && !explicado && !comprou)
        this.alarme('ouro_sumiu', C.id, { ...base, antes: R.ouro, depois: ouro, cofre: [R.cofre | 0, E.cofre | 0], fundo: [R.fundo | 0, E.fundo | 0],
          bolsas: pres.filter((id) => (R.ouroDe?.[id] | 0) !== ouroDe[id]).map((id) => [txt(this.bots.get(id)?.nome || id, 24), R.ouroDe?.[id] | 0, ouroDe[id]]),
          porque: `o clã perdeu ${q} de ouro de uma vez (${Math.round((q / Math.max(1, R.ouro)) * 100)}%) sem nada anotado nem comprado`, diario: this.diarioDe(this.bots.get(C.lider), 8) }, agora);
      // material: caiu muito de uma vez, sem nada anotado, sem venda e sem outro item subindo junto
      if (!explicado && !(ouro > R.ouro)) for (const k in R.tot) {
        if (!ITENS[k]?.mat) continue;
        const a = R.tot[k] | 0, d = a - (tot[k] | 0);
        if (a < ALARMES.matQueda || d < Math.max(ALARMES.matQueda, ALARMES.matParte * a)) continue;
        if (Object.entries(subiu).some(([k2, n]) => k2 !== k && n >= Math.max(2, d / 10))) continue;
        this.alarme('material_sumiu', C.id + ':' + k, { ...base, item: k, antes: a, depois: tot[k] | 0, bau: [R.bau?.[k] | 0, bau[k] | 0], porque: `${d} de ${txt(ITENS[k].nome, 24)} sumiram de uma vez sem nada anotado, feito ou vendido`, diario: this.diarioDe(this.bots.get(C.lider), 8) }, agora);
      }
    }
    // ferramenta e veículo: saiu do clã e não voltou em itemClaS s, sem nada na evolução de ninguém com o nome dele
    R.dur ||= {}; R.pend ||= {};
    for (const k of DURAVEIS) {
      const cur = tot[k] | 0, b0 = R.dur[k];
      if (!mesmo || b0 == null || cur >= b0) { R.dur[k] = cur; delete R.pend[k]; continue; }
      const P = (R.pend[k] ||= { t: agora, de: b0, antes: Object.fromEntries(Object.entries(R.durDe || {}).map(([id, o]) => [id, o[k] | 0])), bau: R.bau?.[k] | 0 });
      if (agora - P.t < ALARMES.itemClaS * 1000) continue;
      const nome = String(ITENS[k]?.nome || k).toLowerCase();
      const anotado = pres.some((id) => (corpos.get(id).evolucao || []).some((o) => (o.t || 0) >= P.t - 15e3 && String(o.txt || '').toLowerCase().includes(nome)));
      if (!anotado) {
        const perdeu = pres.filter((id) => (P.antes[id] | 0) > (durDe[id]?.[k] | 0));
        this.alarme('bot_item_sumiu', C.id + ':' + k, { ...base, item: k, antes: P.de, agora: cur, bau: [P.bau, bau[k] | 0], quemPerdeu: perdeu.map((id) => txt(this.bots.get(id)?.nome || id, 24)),
          porque: `${P.de - cur} ${txt(ITENS[k]?.nome || k, 24)} saiu do clã (mochilas + Baú do Clã) e não voltou em ${ALARMES.itemClaS} s, sem leilão nem nada anotado`,
          diario: perdeu.length ? this.diarioDe(this.bots.get(perdeu[0])) : this.diarioDe(this.bots.get(C.lider), 8) }, agora);
      }
      R.dur[k] = cur; delete R.pend[k];
    }
    Object.assign(R, { chave, ouro, ouroDe, tot, bau, durDe, cofre: E.cofre | 0, fundo: E.fundo | 0 });
  }

  // corrida da dungeon (shared/corrida.js): progresso = ondas feitas, monstros, dano, vida do chefe e fogueira
  olharCorrida(sim, C, agora) {
    let R = this.corr.get(C.id);
    if (!R) { R = { t0: agora, t: agora }; this.corr.set(C.id, R); }
    R.vistoT = agora;
    if (C.acabou) return;
    let dano = 0; if (C.dano?.values) for (const v of C.dano.values()) dano += +v || 0;
    const ch = C.chefe, feitas = (C.ondas || []).filter((o) => o.feita).length;
    const sig = `${feitas}|${C.mobs?.size | 0}|${Math.round(dano / 50)}|${ch ? Math.round(((ch.vida || 0) / Math.max(1, ch.vidaMax || 1)) * 20) : -1}|${C.fog}|${C.sairEm != null ? 1 : 0}`;
    const dentro = [...(C.membros || [])].map((id) => sim.jogadores.get(id)).filter((o) => o && o.corrida === C.id);
    const lider = sim.jogadores.get(C.lider);
    const det = (porque) => ({ corrida: C.id, dg: C.dg, quem: txt(lider?.nome || C.lider, 30), conta: lider && !lider.bot ? chaveDe(lider) : null, x: lider ? rd(lider.x) : null, z: lider ? rd(lider.z) : null,
      ondas: [feitas, (C.ondas || []).length], mobs: C.mobs?.size | 0, min: Math.round((agora - R.t0) / 60e3), dentro: dentro.slice(0, 6).map((o) => ({ nome: txt(o.nome, 24), bot: !!o.bot, morto: !!o.morto, x: rd(o.x), z: rd(o.z) })), porque });
    if (sig !== R.sig) { R.sig = sig; R.t = agora; }
    else if (C.sairEm == null && dentro.some((o) => !o.morto) && agora - R.t >= ALARMES.corridaMin * 60e3) { R.t = agora; this.alarme('corrida_parada', C.id, det(`nada mudou em ${ALARMES.corridaMin} min com gente lá dentro`), agora); }
    if (agora - R.t0 >= ALARMES.corridaLongaMin * 60e3) this.alarme('corrida_longa', C.id, det(`aberta há ${Math.round((agora - R.t0) / 60e3)} min`), agora);
  }

  // caravana de clã (shared/caravana.js E.car): na estrada sem andar nem entregar; empacou; saiu vazia
  olharCaravana(sim, C, E, agora) {
    const K = E.car; if (!K?.id) return;
    let R = this.car.get(K.id);
    if (!R) { R = { t: agora }; this.car.set(K.id, R); }
    R.vistoT = agora;
    const L = sim.liderNpc?.(C);
    const det = (porque) => ({ caravana: K.id, cla: txt(C.n, 30), quem: txt(L?.nome || C.lider, 30), bot: C.lider, x: L ? rd(L.x) : null, z: L ? rd(L.z) : null, fase: K.fase, feitos: K.feitos | 0, entregues: K.entregues | 0, missao: !!K.missao, est: L ? estadoBot(L, sim.tempo) : '', porque });
    // saiu do mercador (fazer -> ir) sem todos os packs feitos no carrinho e nas costas do líder (ali não há roubo ainda)
    const fase0 = R.fase; R.fase = K.fase;
    if (fase0 === 'fazer' && K.fase === 'ir') {
      const c = L?.prog?.carrinho, noCarro = (c?.packs || []).length, costas = L?.prog?.pack ? 1 : 0, leva = noCarro + costas;
      if (leva < (K.feitos | 0)) this.alarme('carrinho_vazio', K.id, { ...det(leva ? `saiu com ${leva} de ${K.feitos} packs feitos` : `saiu vazio: ${K.feitos} pack(s) feitos e nenhum no carrinho`), noCarro, costas, noChao: sim.packsCaravana?.(K.id)?.length | 0, diario: this.diarioDe(this.bots.get(C.lider), 8) }, agora);
    }
    if (K.empacou) { this.alarme('caravana_empacou', K.id, det('o carrinho empacou no caminho'), agora); return; }
    if (K.fase !== 'ir' && K.fase !== 'entregar') { R.sig = null; R.t = agora; return; }
    const sig = `${K.fase}|${K.entregues | 0}|${L ? `${Math.round(L.x / 8)},${Math.round(L.z / 8)}` : ''}`;
    if (sig !== R.sig || L?.morto || (L && sim.tempo - (L.lutouT ?? -1e9) < 30)) { R.sig = sig; R.t = agora; }
    else if (agora - R.t >= ALARMES.caravanaMin * 60e3) { R.t = agora; this.alarme('caravana_parada', K.id, det(`na estrada sem andar 8 m nem entregar em ${ALARMES.caravanaMin} min`), agora); }
  }

  // ---------- Reportar bug ----------
  // m: o que o app manda (só números e nomes curtos, limparCliente). Devolve o aviso para o jogador
  bug(sim, c, m, saude = {}, agora = Date.now()) {
    const j = sim.jogadores.get(c.sessionId);
    if (!j || j.bot || !j.prog) return '';
    const R = this.reg(chaveDe(j)), dia = diaBR(agora);
    if (agora - (R.bugT || 0) < ALARMES.bugEsperaS * 1000) return 'Espere um pouco para reportar de novo';
    if (this.bugDia.dia !== dia) this.bugDia = { dia, n: {} };
    const hoje = Object.hasOwn(this.bugDia.n, R.chave) ? this.bugDia.n[R.chave] | 0 : 0;
    if (hoje >= ALARMES.bugDia) return 'Você já reportou muitos bugs hoje. Obrigado!';
    R.bugT = agora; this.bugDia.n[R.chave] = hoje + 1;
    // a lista guarda até bugDia de cada conta: quem passa disso troca o próprio mais velho, nunca o de outra conta
    let meus = 0; for (const b of this.bugs) if (b.conta === R.chave) meus++;
    if (meus >= ALARMES.bugDia) this.bugs.splice(this.bugs.findIndex((b) => b.conta === R.chave), 1);
    this.bugs.push(this.retrato(sim, j, R, limparCliente(m), saude, agora));
    if (this.bugs.length > ALARMES.bugs) this.bugs.shift();
    this.bugsMudou = true;
    return BUG_OK;
  }
  retrato(sim, j, R, cli, saude, agora) {
    const p = j.prog, seg = (t) => Math.round((agora - t) / 1000), d = (o) => rd(distXZ(o, j)), t = sim.tempo || 0;
    let papeis = null; // clã e papel dos bots dos clãs bot (retratoClasNpc, só leitura; uma vez por bug)
    try { papeis = new Map(); for (const K of sim.retratoClasNpc?.() || []) for (const o of K.membros || []) papeis.set(o.id, { cla: txt(K.nome, 30), papel: o.papel }); } catch { papeis = null; }
    const corpoBot = (b, id) => {
      const B = this.bots.get(id), pp = papeis?.get(id);
      return { id, nome: txt(b.nome, 30), nv: b.prog?.nivel | 0, d: d(b), x: rd(b.x), z: rd(b.z), morto: !!b.morto, vida: b.vidaMax ? Math.round((b.vida / b.vidaMax) * 100) : null, est: estadoBot(b, t),
        ...(pp ? pp : {}), time: b.time ? (b.time === j.time ? 'o seu' : txt(sim.jogadores.get(b.time.lider)?.nome, 24)) : null, mud: B ? B.mud.slice(-6).map(([tt, e, x, z]) => [seg(tt), e, x, z]) : [], diario: this.diarioDe(B, 8) };
    };
    const bots = [];
    for (const x of sim.amigosIa || []) { const b = x.amiga; if (b && x.AMIGA?.id && distXZ(b, j) <= ALARMES.pertoM) bots.push([distXZ(b, j), b, x.AMIGA.id]); }
    bots.sort((a, b) => a[0] - b[0]);
    const gente = [];
    for (const o of sim.jogadores.values()) if (!o.bot && o !== j && distXZ(o, j) <= ALARMES.pertoM) gente.push({ nome: txt(o.nome, 30), nv: o.prog?.nivel | 0, d: d(o), morto: !!o.morto, veiculo: o.veiculo || null });
    const idsPerto = new Set(bots.map((o) => o[2]));
    const hoje = this.dias.get(diaBR(agora));
    const alarmes = (hoje?.ultimos || []).filter((a) => a.conta === R.chave || (a.bot && idsPerto.has(a.bot))).slice(-10);
    const carro = p.carrinho;
    return {
      id: 'b' + ++this.nBug + '-' + agora.toString(36), h: diaBR(agora) + ' ' + horaBR(agora), conta: R.chave, nome: txt(j.nome, 30), nv: p.nivel | 0, raca: sim.racaDe?.(j) || null, cla: p.cla?.n ? txt(p.cla.n, 30) : null,
      pos: [r1(j.x), r1(j.y), r1(j.z)], cli,
      estado: { morto: !!j.morto, vida: [rd(j.vida), rd(j.vidaMax)], ouro: p.ouro | 0, vila: j.vila ? txt(j.vila.fase || 'indo', 12) : null, caverna: !!j.caverna, corrida: j.corrida || null, veiculo: j.veiculo || null, montado: j.montado ? txt(j.montado, 16) : null,
        pack: p.pack?.k || null, carrinho: carro ? { chao: carro.chao ? [r1(carro.chao.x), r1(carro.chao.z)] : null, quebrado: !!carro.quebrado, packs: (carro.packs || []).length, vida: rd(carro.vida) } : null,
        navio: p.navio?.chao ? [r1(p.navio.chao.x), r1(p.navio.chao.z)] : null, barcoFora: p.barcoFora === 1, mochila: Array.isArray(p.mochila) ? [p.mochila.filter(Boolean).length, p.mochila.length] : null, ferramentas: Array.isArray(p.mochila) ? [...ferramentasDe(j)] : [] },
      missao: this.missaoBug(sim, j, agora), corrida: this.corridaBug(sim, j, agora),
      time: (j.time?.membros || []).slice(0, 10).map((id) => { const o = sim.jogadores.get(id); return !o ? { id } : o.bot ? { ...corpoBot(o, sim.amigoIaDe?.(o)?.AMIGA?.id || id), bot: true } : { nome: txt(o.nome, 30), nv: o.prog?.nivel | 0, d: d(o), morto: !!o.morto, lider: j.time.lider === id }; }),
      acoes: R.cmds.map(([tt, tipo, a, n]) => [seg(tt), tipo, a, n]),
      trilha: R.trilha.map(([x, z, tt]) => [seg(tt), x, z]),
      avisos: R.avisos.map(([tt, texto]) => [seg(tt), texto]),
      bots: bots.slice(0, ALARMES.botsPerto).map(([, b, id]) => corpoBot(b, id)),
      gente: gente.slice(0, 10),
      alarmes,
      servidor: { passoMs: r1(saude.passoMs), picoMs: r1(saude.picoMs), salas: saude.salas ?? null, bots: (sim.amigosIa || []).filter((x) => x.amiga).length, gente: [...sim.jogadores.values()].filter((o) => !o.bot).length },
    };
  }
  missaoBug(sim, j, agora) {
    const A = j.prog.repA; if (!A) return null;
    const C = sim.claRep?.(A.cid), L = C ? sim.liderNpc?.(C) : null, K = A.tipo === 'escolta' ? sim.clasNpc?.[A.cid]?.car : null, c = L?.prog?.carrinho;
    return { tipo: A.tipo, cid: A.cid, cla: txt(C?.n, 30), n: A.n | 0, meta: A.meta | 0, perto: !!A.perto, car: A.car || null, ir: !!A.ir, qbS: A.qb ? Math.round((agora - A.qb) / 1000) : null, cr: A.cr || null, longe: !!A.lg, chegou: !!A.chegou,
      sobraS: Number.isFinite(A.ate) ? Math.round((A.ate - agora) / 1000) : null, lugar: txt(A.lugar, 30), ponto: Number.isFinite(A.x) ? [rd(A.x), rd(A.z)] : null,
      escolta: K ? { id: K.id, fase: K.fase, feitos: K.feitos | 0, entregues: K.entregues | 0, empacou: !!K.empacou, solta: !!K.solta } : null,
      lider: L ? { nome: txt(L.nome, 30), d: rd(distXZ(L, j)), x: rd(L.x), z: rd(L.z), morto: !!L.morto, veiculo: L.veiculo || null, est: estadoBot(L, sim.tempo), carrinho: c ? { quebrado: !!c.quebrado, chao: c.chao ? [rd(c.chao.x), rd(c.chao.z)] : null, packs: (c.packs || []).length } : null } : null };
  }
  corridaBug(sim, j, agora) {
    const C = j.corrida ? sim.corridas?.get(j.corrida) : null; if (!C) return null;
    const R = this.corr.get(C.id);
    return { id: C.id, dg: C.dg, lider: txt(sim.jogadores.get(C.lider)?.nome || C.lider, 30), min: R ? Math.round((agora - R.t0) / 60e3) : null, ondas: [(C.ondas || []).filter((o) => o.feita).length, (C.ondas || []).length], mobs: C.mobs?.size | 0, fog: C.fog ?? null, sair: C.sairEm != null,
      membros: [...(C.membros || [])].slice(0, 8).map((id) => { const o = sim.jogadores.get(id); return o ? { nome: txt(o.nome, 24), bot: !!o.bot, d: rd(distXZ(o, j)), morto: !!o.morto, dentro: o.corrida === C.id } : { id }; }) };
  }

  // ---------- relatório e o que fica salvo ----------
  // por dia: o total e cada tipo, os alvos que mais apitaram, os últimos alarmes e os últimos de cada tipo, e as contas do
  // dia de cada bot (km andados, ouro e itens que entraram e saíram, quedas, saltos, alarmes), por clã
  relatorio() {
    return [...this.dias.values()].map((D) => {
      const porTipo = {}; for (const a of D.ultimos) if (Object.hasOwn(TIPOS_ALARME, a?.tipo)) (porTipo[a.tipo] ||= []).push(a);
      for (const k in porTipo) porTipo[k] = porTipo[k].slice(-ALARMES.relTipo);
      const bots = Object.entries(D.bots || {}).map(([id, o]) => ({ id, ...o, km: r1(o.km) })).sort((a, b) => String(a.c).localeCompare(String(b.c)) || b.km - a.km);
      return { dia: D.dia, total: D.total, tipos: D.tipos, quem: Object.fromEntries(Object.entries(D.quem).sort((a, b) => b[1] - a[1]).slice(0, ALARMES.quem)), cortados: D.cortados | 0, porTipo, ultimos: D.ultimos.slice(-ALARMES.relatorio), bots,
        ...(D.erros ? { erros: D.erros, erro: D.erro } : {}) };
    });
  }
  bugsRelatorio() { return this.bugs.slice(-ALARMES.bugsRelatorio); }
  // o estado para o banco: na hora, se apitou alarme novo; as contas dos bots, no máximo a cada contasMin min
  paraSalvar(agora = Date.now(), forcar = false) {
    if (!this.mudou && !(this.contasMudou && (forcar || agora - this.salvoT >= ALARMES.contasMin * 60e3))) return null;
    this.mudou = false; this.contasMudou = false; this.salvoT = agora;
    return [...this.dias.values()];
  }
  bugsParaSalvar() { this.bugsMudou = false; return { n: this.nBug, lista: this.bugs, dia: this.bugDia.dia, porConta: this.bugDia.n }; }
  carregar(dias, bugs) {
    const ehObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    const conta = (o) => { const r = {}; if (ehObj(o)) for (const k of Object.keys(o)) if (k !== '__proto__' && Number.isFinite(o[k])) r[k] = o[k] | 0; return r; };
    const bots = (o) => {
      const r = {}; if (!ehObj(o)) return r;
      for (const k of Object.keys(o).slice(0, ALARMES.botsDia)) {
        const b = o[k]; if (k === '__proto__' || !ehObj(b)) continue;
        const c = { n: txt(b.n, 30), c: b.c == null ? null : txt(b.c, 30) };
        for (const f of ['km', 'oE', 'oS', 'iE', 'iS', 'q', 's']) c[f] = Number.isFinite(b[f]) ? b[f] : 0;
        if (Number.isFinite(b.a)) c.a = b.a;
        r[k] = c;
      }
      return r;
    };
    if (Array.isArray(dias)) for (const D of dias) if (ehObj(D) && typeof D.dia === 'string' && /^\d{4}-\d\d-\d\d$/.test(D.dia) && !this.dias.has(D.dia))
      this.dias.set(D.dia, { dia: D.dia, total: D.total | 0, tipos: conta(D.tipos), quem: conta(D.quem), cortados: D.cortados | 0, bots: bots(D.bots),
        ultimos: Array.isArray(D.ultimos) ? D.ultimos.filter((a) => ehObj(a) && Object.hasOwn(TIPOS_ALARME, a.tipo)).slice(-ALARMES.maxDia) : [],
        ...(Number.isFinite(D.erros) && D.erros > 0 ? { erros: D.erros | 0, erro: txt(D.erro, 400) } : {}) });
    for (const d of [...this.dias.keys()].sort().slice(0, -ALARMES.dias)) this.dias.delete(d);
    if (ehObj(bugs) && Array.isArray(bugs.lista)) {
      this.bugs = bugs.lista.filter(ehObj).slice(-ALARMES.bugs); this.nBug = Math.max(this.nBug, bugs.n | 0);
      if (typeof bugs.dia === 'string' && /^\d{4}-\d\d-\d\d$/.test(bugs.dia)) this.bugDia = { dia: bugs.dia, n: conta(bugs.porConta) };
    }
  }
}

// o que o app manda no Reportar bug: só números e nomes curtos; o que não passa no molde sai
export function limparCliente(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return {};
  const n = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b ? Math.round(v * 10) / 10 : null);
  const s = (v, re) => (typeof v === 'string' && re.test(v) ? v : null);
  const o = { fps: n(m.fps, 0, 1000), ping: n(m.ping, -1, 60000), x: n(m.x, -1e5, 1e5), y: n(m.y, -1e4, 1e4), z: n(m.z, -1e5, 1e5), q: n(m.q, -1, 9), au: n(m.au, -1, 30),
    ap: s(m.ap, /^[\w .()+-]{1,32}$/), inst: s(m.inst, /^[0-9a-f]{8}$/), v: s(m.v, /^[\w.-]{1,20}$/), tela: s(m.tela, /^[a-z_]{1,20}$/) };
  for (const k of Object.keys(o)) if (o[k] == null) delete o[k];
  return o;
}
