// Servidor do jogo: Node.js + Colyseus.
// Roda a simulação compartilhada 20 vezes por segundo e manda uma "foto" do mundo para todos.
import { mundoLigou, prepararMundo } from './mundo-pronto.js'; // sempre o PRIMEIRO import: o mundo já montado, para o reinício ser curto (André 2026-12-26)
import { aprenderAosPoucos } from '../shared/keingeam-exemplos.js'; // o Keingeam aprende a entender recado, aos poucos
import { limpa } from '../shared/keingeam-entende.js';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto'; // chave pública da cópia do mundo de teste (/teste/copia-mundo)
import { fileURLToPath } from 'node:url';
import express from 'express';
import colyseus from 'colyseus';
import wsTransport from '@colyseus/ws-transport';
import { Simulacao, MAPA_CLAREIRA, GOOGLE_CLIENT_ID, retTerreno, LOTES_ANTIGOS, AMIGOS, CHAT, AMIGOS_VIRTUAIS, RIVAIS, npcNoMundo, xpOfflineNpc, nomeValido, MUNDO_SEMPRE, KEINGEAM, REINICIO, Leilao, LEILAO, LEILAO_BOT, TIPOS_LEILAO, anuncioParaApp, nomeItem, ehEquip, RARIDADES, estadoTomo, COR_TOMO, CAIXA, lancarCaixa, resumoCaixa, LEVE, moralAgora, TIME, relatorioTeleportes, teleportesParaSalvar, carregarTeleportes, CLA } from '@rpg/shared';
import { Contas, verificadorGoogle, roboCel, roboCarga, ROBO, ROBO_MAGO } from './contas.js';
import { Medidor } from './medidor.js'; // medidor de grind dos jogadores (André 2026-11-28)
import { falaIaKeingeam, estadoIaKeingeam } from './keingeam-ia.js'; // IA de teste só da fala do Keingeam; o André liga em Configurações
import { passadoKeingeam } from './keingeam-passado.js';
import { DiarioBots, DIARIO_BOTS } from './diario-bots.js'; // as 24 h dos bots para o relatório das 9h (André 2026-12-22)
import { Alarmes, ALARMES, BUG_OK } from './alarmes.js'; // alarmes "travou sem avisar" e o Reportar bug (André 2026-12-09)
import { Visao, mundoZ } from './visao.js';
import { recolherCidades } from './recolher-cidades.js';
import { Push } from './push.js'; // avisos no celular do painel do clã (André 2026-11-24)
import { gerarCopia, limparSobrasCopia, chaveAssinaturaCopia, CHAVE_COPIA } from './copia-contas.js';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { ligarAtualizacaoTrancada, proximoReinicio } from './atualizar.js';
import { reserva, vigiarReserva } from './caddy-reserva.js'; // caminho reserva pelo IP (André 2026-11-16, sslip.io bloqueado no celular)
import { CARGA_DIA, CARGA_DIA_MAX, juntarLeitura, fecharAmostra, resumoDia } from './carga-dia.js'; // bots x passo x memória (André 2026-11-24)
import { PartesPasso } from './partes-passo.js'; // passo por parte (ronda 07/12): onde o tempo do passo vai

if (process.env.PREPARAR_MUNDO) process.exit(0); // só veio montar o mundo e gravar (server/mundo-pronto.js): os imports já fizeram isso

const { Server, Room, ServerError } = colyseus;
const { WebSocketTransport } = wsTransport;

const PORTA = Number(process.env.PORT || 2567);
const TICK = 1 / 20;
// Limite de mensagens por jogador (balde que enche 90 por segundo, guarda até 150; a posição sozinha usa 20).
// O jogo normal manda bem menos; quem passa disso tem o excesso ignorado. O que grava na conta custa mais.
const LIMITE = { porSeg: 90, max: 150, custo: { leveIr: 60, leveIrRecurso: 60, leveMapa: 30, amiga: 3, build: 20, visual: 20, aparencia: 10, mudarAparencia: 30, mudarVisual: 30, pronto: 20, barra: 10, atributo: 5, atributos: 5, item: 5, coletar: 5, criar: 5, lote: 10, construir: 5, desmontar: 5, horta: 3, plantarArvore: 3, removerArvore: 3, diaria: 3, troca: 3, fabricar: 5, bau: 3, forno: 3, matcla: 3, amigo: 3, time: 3, chat: 10, leilao: 5, lentidao: 5, bug: 60 } };
// O robô de testes (ferramentas/robo/robo.mjs, André 2026-11-14) joga como um jogador, mas nunca negocia, nunca compra
// terreno, não conversa e não convida ninguém: assim não estraga a economia nem o jogo de quem joga de verdade
// ações que tiram a entrada protegida (ENTRADA_SEGURA): quem já faz alguma coisa já está jogando
const SOLTAM_ENTRADA = new Set(['habilidade', 'habQ', 'coletar', 'pescar', 'rolar', 'pular', 'dash', 'montar', 'vila', 'totem', 'pack', 'veiculo', 'duelo', 'pvp', 'troca', 'criar', 'fabricar', 'construir', 'desmontar', 'plantarArvore', 'removerArvore', 'horta', 'dormir', 'leveIr', 'leveIrRecurso', 'leveColetar', 'leveHab', 'leveMover', 'levePescar', 'leveFazenda']);
const ROBO_NAO = new Set(['troca', 'chat', 'amigo', 'time', 'amiga', 'trocarNome', 'lote', 'construir', 'desmontar', 'nivelTeste', 'skillTeste', 'verEquip', 'duelo', 'comando', 'pvp']);
const carga = { ms: 0, pico: 0, silencioMs: 0, engasgos: 0, picoPing: 0, picoPingT: 0 }; // tempo de cada passo da sala (média e pico) e o medidor de engasgo, aparecem em /saude
const partes = new PartesPasso({ orcamentoMs: TICK * 1000 }); // o passo por parte (server/partes-passo.js): /saude e as amostras de /saude/dia
partes.ligarGc(); partes.ligarMaquina(); // e, por janela, a coleta de lixo do Node e a máquina (o servidor, os outros programas, o roubo da nuvem)
const salas = new Set(); // salas abertas (para tirar da sala quem apagou a conta)
// Keingeam (André 2026-12-23, shared/keingeam-jogo.js): joga numa sala só (a do mundo sempre ligado; sem ela, a primeira que abrir)
let keinSala = null;
// IA do Keingeam: ligada ou não e quantas respostas faltam no dia, só para a conta do André (Configurações, 2026-12-24)
function iaKeingeamParaAndre() {
  const s = keinSala?.sim.kein?.cab.s; if (!s || !KEINGEAM.ia.ligado) return;
  const e = estadoIaKeingeam((s.ia ||= { on: false }));
  for (const sala of salas) for (const j of sala.sim.jogadores.values()) if (j.testador && !j.bot) sala.sim.evento({ t: 'keinIa', para: j.id, ...e, online: !!s.online, chamado: s.chamado ? Math.max(0, Math.ceil((s.chamado.ate - Date.now()) / 60e3)) : 0 });
}
const KEIN_SAVE = 'keingeam'; // a cabeça e o progresso dele, na tabela mundo
// medidor de grind dos jogadores (André 2026-11-28: "mapeie aí o tempo que eu vou gastar de grind em cada nível"; "Quero que
// meça Yukimei e quero que meça Luísa"): só lê, a cada segundo, o estado do herói de cada conta de gente e soma o tempo por
// nível (server/medidor.js). Nada muda no jogo. Os números saem só com o crachá, no /npcs.json (jogadores).
const medidor = new Medidor(path.resolve(process.env.DADOS || 'dados', 'medidor-jogadores.json'));
setInterval(() => { try { medidor.passo([...salas].map((s) => s.sim)); } catch (e) { console.error('Medidor: o passo falhou', e.message); } }, 1000).unref?.();
// alarmes do servidor (André 2026-12-09: "A1 e a 2 para agora"): missão parada, bot preso ou caído em laço, item que some,
// corrida e caravana sem andar, e o Reportar bug das Configurações (server/alarmes.js). Só lê o mundo a cada 5 s; os números
// saem só com o crachá, no /npcs.json (alarmes, bugs), para o relatório das 9h
const alarmes = new Alarmes();
const diarioBots = new DiarioBots(); // só lê: eventos, dungeons, raids e fotos de hora em hora dos bots, 48 h (server/diario-bots.js)
setInterval(() => { try { alarmes.passo([...salas].map((s) => s.sim)); } catch (e) { console.error('Alarmes: o passo falhou', e.message); } }, ALARMES.passoS * 1000).unref?.();
// a conta já está jogando (ligada agora) em alguma sala, por outro aparelho (outra sessão de login: cada aparelho tem a
// sua). O próprio aparelho com um socket velho que o servidor ainda não viu cair não conta: esse sai como sempre saiu
const contaLigadaEmOutro = (id, sessao) => [...salas].some((s) => s.clients.some((c) => c.auth?.id === id && !c.userData?.painel && c.userData?.sessao !== sessao)); // o painel do clã não é "outro aparelho"
// o herói da conta no jogo (qualquer sala, inclusive esperando a volta de uma queda): { s: sala, j } ou null
const heroiDe = (contaId) => { for (const s of salas) for (const j of s.sim.jogadores.values()) if (!j.bot && j.conta === contaId) return { s, j }; return null; };
// painel do clã (página leve, André 2026-11-24): ver no máximo a cada 2 s e ordem no máximo a cada 0,5 s por página
const PAINEL = { verMs: 2000, ordemMs: 500, volta: 20 };
// modo leve: os avisos do herói que a página usa (o resto do jogo, como o 'prog' inteiro, não vai: pesa no celular fraco)
const LEVE_EVENTOS = new Set(['aviso', 'aliados', 'leilao', 'bau', 'compra', 'leveRota', 'chat', 'chatHist', 'fabricando', 'pack', 'veiculo', 'vila', 'coleta', 'coletou', 'fala', 'diaria_ir', 'time', 'duelo', 'pvp', 'troca', 'amigos', 'amigo', 'pesca', 'colheu', 'dormiu', 'regador', 'forno', 'jantarInfo', 'jantarSentar', 'balao', 'drop', 'nivel', 'claCandidatos', 'baseVer', 'reforco', 'destruiu', 'evoluiu', 'nome']); // drop/nivel: o que caiu do monstro e subir de nível, como no jogo (online.gd; 2026-12-01) // balao: a fala do chat Local em cima de quem falou (baloes.gd, 2026-12-01) // pesca..regador: etapa 6 (pescar, fazenda, cama) // time..amigo: aba Gente e PvP (etapa 5) // fala e diaria_ir: aba Missões do jogo leve (2026-11-26)
// '__proto__', 'constructor' e 'prototype' como texto ou chave numa mensagem do cliente: nunca é dado de jogo e serve para
// mexer no Object.prototype (auditoria 2026-11-13). A mensagem inteira é descartada.
const PROIBIDO = new Set(['__proto__', 'constructor', 'prototype']);
// os campos das ações da cidade (cidadePor, cidadeTirar, cidadeChao, cidadeEntregar, cidadeFarm, cidadeColher): sem
// isto o servidor recebia só a ação e o prédio nunca ia para o chão (André 2026-12-18, app 5195)
function campoCidade(m) {
  const o = {};
  if (typeof m.t === 'string') o.t = m.t.slice(0, 24); else if (Number.isFinite(+m.t)) o.t = +m.t | 0;
  if (typeof m.r === 'string') o.r = m.r.slice(0, 12); else if (Number.isFinite(+m.r)) o.r = +m.r | 0;
  if (Number.isInteger(+m.i) && +m.i >= 0) o.i = +m.i;
  if (Array.isArray(m.c)) o.c = m.c.slice(0, 400).map((q) => (Array.isArray(q) ? [Number(q[0]) || 0, Number(q[1]) || 0] : null)).filter(Boolean);
  if (typeof m.k === 'string') o.k = m.k.slice(0, 24); // cidadeFarm: o item escolhido
  return o;
}
// a planta da cidade (botão Salvar, acao cidadeLote): cada item passa pelo mesmo filtro de uma ação solta
const PLANTA_CIDADE = new Set(['cidadePor', 'cidadeMover', 'cidadeTirar', 'cidadeGuardar', 'cidadeForja', 'cidadeChao']);
function plantaCidade(l) {
  if (!Array.isArray(l)) return [];
  return l.slice(0, 300).filter((o) => o && typeof o === 'object' && PLANTA_CIDADE.has(o.acao)).map((o) => ({ ...campoCidade(o), acao: o.acao, ...(Number.isFinite(+o.x) && Number.isFinite(+o.z) && o.x != null && o.z != null ? { x: +o.x, z: +o.z } : {}) }));
}
function temChavePerigosa(m, d = 0) {
  if (typeof m === 'string') return PROIBIDO.has(m);
  if (!m || typeof m !== 'object' || d > 5) return false;
  for (const k in m) if (PROIBIDO.has(k) || temChavePerigosa(m[k], d + 1)) return true;
  return false;
}
// queda (André 2026-11-12): conta -> hora (ms) da última posição que o servidor recebeu dela antes de cair. Entrando de novo,
// o caminho andado sem internet vale (Simulacao.folgaDaQueda), em vez de puxar o herói de volta
const saidas = new Map();
// quem caiu (conta -> { mont, semGuerra }): a folga da queda vale na velocidade que ele tinha (a montaria), e o "sem ponto
// de guerra" que faltava passa para a sessão nova (abrir outra aba não zera; Segurança 2026-11-19)
const montSaida = new Map();
const infoSaida = (sim, j) => ({ mont: j.montado || null, semGuerra: Math.max(0, (j.semGuerraAte ?? 0) - sim.tempo) });
const ultimaNoticia = (sim, j) => Date.now() - Math.max(0, sim.tempo - (j.vivoT ?? sim.tempo)) * 1000;
// chat (André 2026-11-06): as últimas mensagens de cada canal ficam na memória para quem acabou de entrar (não vão para o disco)
const historicoChat = { geral: [], amigos: [], pm: [], time: [] }; // pm: mensagens privadas entre amigos (de todos juntos)

// Contas só com Google. Sem Client ID o servidor aceita qualquer um sem conta (como antes).
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID;
const contas = CLIENT_ID ? new Contas({ pasta: path.resolve(process.env.DADOS || 'dados'), verificar: verificadorGoogle(CLIENT_ID) }) : null;
// a Casa do Comércio (shared/leilao.js; história v2, Entrega 3): um leilão só para todas as salas, guardado no banco
const leilao = new Leilao(contas?.lerMundo('leilao'));
// teleportes de bot do dia (relatório das 9h, shared/regra-bot.js): sobrevivem ao reinício (tabela mundo)
// os alarmes do dia e os bugs reportados sobrevivem ao reinício (tabela mundo): a cada minuto o que mudou, e tudo no reinício e
// no erro solto (revisão 09/12: gravar a lista inteira a cada bug custava até ~7 ms com tudo no teto)
function salvarAlarmes(forcar = false) {
  if (!contas) return;
  try { const est = alarmes.paraSalvar(Date.now(), forcar); if (est) contas.gravarMundo('alarmes_dia', est); } catch (e) { console.error('alarmes_dia', e.message); }
  try { if (alarmes.bugsMudou) contas.gravarMundo('bugs_relatados', alarmes.bugsParaSalvar()); } catch (e) { console.error('bugs_relatados', e.message); }
  if (forcar) try { const est = diarioBots.paraSalvar(Date.now(), true); if (est) contas.gravarMundo('diario_bots', est); } catch (e) { console.error('diario_bots', e.message); } // reinício: o diário das 24 h vai junto
}
if (contas) { alarmes.carregar(contas.lerMundo('alarmes_dia'), contas.lerMundo('bugs_relatados')); setInterval(() => salvarAlarmes(), 60e3).unref?.(); }
// diário das 24 h dos bots (relatório das 9h, André 2026-12-22): lê a cada minuto e grava o que mudou; sobrevive ao reinício
if (contas) { diarioBots.carregar(contas.lerMundo('diario_bots')); diarioBots.ficha = (id) => contas.lerMundo('npc:' + id); } // ficha: recruta fora do mundo
setInterval(() => { try { diarioBots.ler([...salas].map((s2) => s2.sim).filter(Boolean), alarmes); const est = contas && diarioBots.paraSalvar(); if (est) contas.gravarMundo('diario_bots', est); } catch (e) { console.error('diario_bots', e.message); } }, DIARIO_BOTS.lerS * 1000).unref?.();
if (contas) { carregarTeleportes(contas.lerMundo('teleportes_bot')); setInterval(() => { try { const est = teleportesParaSalvar(); if (est) contas.gravarMundo('teleportes_bot', est); } catch (e) { console.error('teleportes_bot', e.message); } }, 60e3).unref?.(); }
// avisos do painel do clã no celular (Web Push): a chave nasce sozinha e fica na tabela mundo
const push = contas ? new Push({ ler: (k) => contas.lerMundo(k), gravar: (k, v) => contas.gravarMundo(k, v) }) : null;
// mochila de recruta ou Baú do Clã encheu (André 2026-11-24): a cada minuto olha quem tem aviso ligado e está fora do
// jogo; avisa só quando passa de "tem lugar" para "cheio" (encheu de novo depois de esvaziar: avisa de novo)
const cheiosAvisados = new Map(); // conta -> Set('r:nome' | 'bau')
function olharCheios() {
  if (!push) return;
  for (const conta of Object.keys(push.subs)) {
    const antes = cheiosAvisados.get(conta) || new Set(), agora = new Set();
    if (!heroiDe(conta)) for (const s of salas) {
      const C = s.sim.cheiosCla?.(conta); if (!C) continue;
      for (const n of C.recrutas) agora.add('r:' + n);
      if (C.bau) agora.add('bau');
    }
    for (const k of agora) if (!antes.has(k)) push.avisar(conta, k === 'bau' ? 'O Baú do Clã está cheio' : `A mochila de ${k.slice(2)} está cheia`);
    if (agora.size) cheiosAvisados.set(conta, agora); else cheiosAvisados.delete(conta);
  }
}
setInterval(olharCheios, 60e3).unref?.();
// prazo de 7 dias da dívida dos recrutas vencido com o líder fora do jogo: eles vão embora (André 2026-12-03)
if (contas) setInterval(() => {
  try {
    const s0 = [...salas][0]?.sim; if (!s0) return;
    for (const o of contas.clasDasContas()) {
      if (heroiDe(o.conta) || !o.cla.m.some((m) => m.dev && Date.now() - m.dev >= CLA.calote)) continue;
      const id = Number(o.conta.slice(1)), prog = contas.lerProgresso(id); if (!prog?.cla) continue;
      if (s0.caloteOffline(o.conta, prog.cla)) contas.salvarProgresso(id, prog);
    }
  } catch (e) { console.warn('calote offline:', e.message); }
}, 300e3).unref?.();
// Páginas que podem pedir login a este servidor (o jogo no GitHub Pages e o "npm run dev")
const ORIGENS = [/^https:\/\/rcandrerc\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$/];

class SalaClareira extends Room {
  maxClients = 16;

  // a mensagem chegou a um bot: ele responde pelas regras (shared/amiga.js). Sem IA (André 2026-12-23: "eu não quero mais
  // que bot use IA"). viaTime: veio do chat de time, então a resposta dele também vai para o time
  falarComAmigo(c, amg, msg, viaTime) {
    const id = c.sessionId;
    amg.ouvirAmiga(id, msg.texto);
    amg.amiga.ia.viaTime = viaTime ? this.sim.tempo + CHAT.respostaTime : 0; // do time: responde no time; do privado: no privado
    const tipoDica = amg.tipoDicaAmiga(msg.texto); // esquecer/listar as dicas guardadas
    if (tipoDica) return amg.comandoDicaAmiga(id, tipoDica, msg.texto);
    amg.respostaAmiga(id, { assunto: amg.assuntoAmiga(msg.texto) });
  }
  // tira o herói do mundo na hora, sem gravar (o progresso dele já foi para a sessão nova)
  tirarDoMundo(id) {
    for (const ctx of this.sim.amigosIa) ctx.amigaSair(id);
    this.sim.removerJogador(id); this.visao.esquecer(id); this.contaDe?.delete(id);
  }
  onCreate(opcoes) {
    salas.add(this);
    if (opcoes?.mundoSempre === true) { this.autoDispose = false; this.mundoSempre = true; } // a sala do mundo sempre ligado (ligarMundoSempre)
    // revisão de segurança 2026-11-19: mensagem do tipo '__proto__' achava o Object.prototype na tabela do Colyseus e
    // derrubava o servidor inteiro (TypeError fora de qualquer try). Sem protótipo, tipo desconhecido é só ignorado
    Object.setPrototypeOf(this.onMessageHandlers, null);
    // 2026-11-16 (ronda dos robôs): o robô 2 com placa lenta caiu na primeira entrada com "seat reservation expired"
    // (15 s do Colyseus). Celular fraco montando o mundo atrás da capa pode passar disso; 45 s não muda nada para quem entra rápido.
    // Firebase 2026-12-07: no Galaxy A15 e no S9 o 2º toque em Entrar caía com 45 a 47 s. Um quadro de 44 s logo depois do
    // toque segurava a resposta da sala (ela chega numa linha à parte, mas só é lida no quadro seguinte) e a conexão abria
    // com a vaga já vencida. 120 s: a vaga é só um lugar guardado na sala, não põe nada no mundo.
    this.setSeatReservationTime(120);
    this.sim = new Simulacao(MAPA_CLAREIRA);
    partes.instrumentar(this.sim); // só mede o tempo de cada parte do passo (server/partes-passo.js); nada muda no jogo
    this.sim.aoCaixa = (l) => { lancarCaixa(livroCaixa, l); caixaSujo = true; medidor.caixa(l); }; // livro-caixa: todas as salas no mesmo livro (e os abates e reforços no medidor)
    // medidor (André 2026-12-03, materiais dos passes das dungeons): o que cada jogador de gente coletou e criou, e as corridas
    this.sim.aoHistoria = (j, ev, d) => medidor.historia(j, ev, d);
    this.sim.aoCorrida = (j, c) => { if (j?.bot) { try { diarioBots.corrida(this.sim, j, c); } catch (e) { console.error('diario_bots corrida', e.message); } } else medidor.corrida(j, c); };
    this.visao = new Visao((id) => this.sim.coletaveis.get(id), () => this.sim.coletaveis); // veios e árvores: só os de perto (onde está cada um; o lugar guardado enquanto os coletáveis não mudam); cada app Godot novo recebe só o que está perto do herói dele (server/visao.js)
    partes.instrumentarDentro(this.sim, this.visao); // e por dentro das partes (teto, parede à frente, alvo, envio...): 1 passo a cada 5, só mede
    partes.instrumentarRaras(this.sim); // e as contas raras que podem segurar um passo inteiro (bot procurando onde plantar, bases...): toda chamada, só mede
    // Vila dos Lotes: dono, peças e horta guardados no servidor; a compra confere no banco (vale entre salas)
    if (contas) {
      this.sim.carregarLotes(contas.lotes());
      this.sim.aoComprarLote = (id, dono, nome, ret) => contas.reservarLote(id, dono, nome, ret, (o) => retTerreno(o.dados?.ret) || LOTES_ANTIGOS[o.id] || null);
    }
    // bosses de mundo (André 2026-11-11): a hora de voltar de cada um fica no banco (vale para todas as salas e depois de
    // reiniciar); nasceu, caiu ou soltou Mítico: aviso no chat geral de todo mundo online
    if (contas) this.sim.nivelTetoNpc = contas.nivelMaisAlto(); // NPCs nunca passam do jogador mais alto (André 2026-11-11)
    if (contas && salas.size === 1) this.npcsForaDoMundo(true); // primeira sala aberta: os aventureiros fora do mundo evoluem pelo tempo vazio
    if (KEINGEAM.jogo.ligado && !keinSala && (opcoes?.mundoSempre === true || !(MUNDO_SEMPRE.ligado && contas))) { keinSala = this; aprenderAosPoucos((f) => limpa(f).nu); this.sim.ligarKeingeam(contas ? contas.lerMundo(KEIN_SAVE) : null); this.sim.falaIaKein = falaIaKeingeam; this.sim.avisarIaKein = iaKeingeamParaAndre; this.sim.kein.cab.privado = passadoKeingeam(); }
    if (contas) { this.sim.carregarBosses(contas.lerMundo('bosses')); this.sim.aoBosses = (est) => contas.gravarMundo('bosses', est); }
    if (contas) { this.sim.carregarGuerraMes(contas.lerMundo('guerra_mes')); this.sim.aoGuerraMes = (est) => contas.gravarMundo('guerra_mes', est); } // Patente de Guerra: o placar do mês (shared/patente.js)
    if (contas) this.sim.nomesContas = () => contas.nomesEmUso(); // nome único dos recrutas (André 2026-12-08): heróis e recrutas de todas as contas
    if (contas) { this.sim.aoClasNpc = (est) => contas.gravarMundo('clas_npc', est); this.sim.carregarClasNpc(contas.lerMundo('clas_npc')); } // clãs bot: os recrutas do Gael (shared/cla.js)
    // bases dos clãs (André 2026-11-22, shared/base.js): todas as salas no mesmo registro; terreno novo só na base
    if (contas) { this.sim.carregarBases(contas.lerMundo('bases_cla')); this.sim.aoBases = (est) => contas.gravarMundo('bases_cla', est); this.sim.soBaseCla = true;
      // as casas de antes voltam para o dono, uma vez só (André 2026-11-22: "Tudo pode remover as casas")
      this.sim.carregarDevolucoes(contas.lerMundo('devolucoes')); this.sim.aoDevolucoes = (est) => contas.gravarMundo('devolucoes', est);
      if (!contas.lerMundo('reset_terrenos_v1')) { const n = this.sim.resetTerrenos(); for (const l of this.sim.lotesParaSalvar()) contas.salvarLote(l); contas.gravarMundo('reset_terrenos_v1', { t: Date.now(), n }); console.log(`base do clã: ${n} terrenos devolvidos`); }
      // as casas dos bots também saem (André 2026-11-22: "Não vai existir mais casa de bot nenhum")
      if (!contas.lerMundo('reset_terrenos_bots_v1')) { const n = this.sim.resetTerrenos(); for (const l of this.sim.lotesParaSalvar()) contas.salvarLote(l); for (const o of this.sim.npcsParaSalvar()) contas.gravarMundo('npc:' + o.id, o.dados); contas.gravarMundo('reset_terrenos_bots_v1', { t: Date.now(), n }); console.log(`base do clã: ${n} casas de bot tiradas`); }
      // 6 mudanças de lugar grátis, uma vez só, para o André testar o chão nivelado (André 2026-11-23: "me dá algumas
      // mudanças free para eu fazer testes... Mas é só dessa vez"); a regra continua 1 grátis e depois paga
      if (!contas.lerMundo('base_mudancas_teste_v1')) { let n = 0; for (const B of Object.values(this.sim.basesCla || {})) if (B.k[0] === 'j' && B.nomeDono === 'Yukmei') { B.livres = 6; n++; } if (n) this.sim.salvarBases(); contas.gravarMundo('base_mudancas_teste_v1', { t: Date.now(), n }); console.log(`base do clã: ${n} base(s) com 6 mudanças grátis`); }
    }
    if (contas) this.sim.carregarPlantio(contas.lerMundo('plantadas')); // árvores plantadas pelos jogadores (shared/plantio.js)
    if (contas) this.sim.carregarPacksBase(contas.lerMundo('packs_base')); // packs guardados na terra do clã (André 2026-11-23: não somem)
    // recolhe uma vez as cidades evoluídas que estão na zona segura (André 2026-12-24; server/recolher-cidades.js):
    // cópia inteira do banco antes (dados/copias/antes-<chave>.db); o dono recoloca pelo mapa e os líderes bot já aqui
    if (contas) recolherCidades(contas, this.sim);
    if (contas) this.sim.carregarVeios(contas.lerMundo('veios')); // árvores cortadas e veios batidos: o tempo de voltar continua depois do reinício
    // leilão: o mesmo em todas as salas; mudou, grava. Vendeu: avisa o dono, esteja em que sala estiver
    this.sim.leilao = leilao;
    if (contas) this.sim.aoLeilao = (L) => contas.gravarMundo('leilao', L.estado());
    this.sim.aoVendaLeilao = (conta, texto) => {
      let achou = false; for (const s of salas) { const v = s.sim.porConta(conta); if (v) { achou = true; s.sim.evento({ t: 'aviso', para: v.id, texto }); } }
      if (!achou && !heroiDe(conta)) push?.avisar(conta, texto); // fora do jogo: aviso no celular (painel do clã)
    };
    this.sim.aoAvisoCla = (conta, texto) => { if (!heroiDe(conta)) push?.avisar(conta, texto); }; // recruta caiu, foi embora...
    this.sim.aoAnuncio = (msg) => {
      const h = historicoChat.geral; h.push(msg); if (h.length > CHAT.historico) h.shift();
      for (const s of salas) s.sim.receberChat(msg);
    };
    this.sim.aoAnuncioTela = (ev) => { for (const s of salas) s.sim.evento({ ...ev }); }; // bosses de mundo: faixa na tela, fora do chat
    this.ouvir('entrada', (c, m) => this.sim.entrada(c.sessionId, m || {}));
    this.ouvir('entrei', (c) => this.sim.soltarEntrada(c.sessionId)); // a tela de carregamento saiu do celular (ENTRADA_SEGURA)
    this.ouvir('habilidade', (c, i) => { if (Number.isInteger(i) && i >= 0 && i <= 10) { if (c.userData?.leve) this.sim.leveParar(c.sessionId, null); this.sim.usarHabilidade(c.sessionId, i); } }); // modo leve: golpear para a caminhada
    this.ouvir('build', (c, b) => { this.sim.definirBuild(c.sessionId, b); if (contas && c.auth) contas.salvarBuild(c.auth.id, b); });
    // skills do Quimera (shared/progresso.js): usar, as duas barras de 6 botões e os pontos de atributo
    this.ouvir('habQ', (c, k) => {
      if (typeof k === 'string' && k.length < 32) this.sim.usarHabQ(c.sessionId, k);
      else if (k && typeof k.id === 'string' && k.id.length < 32) this.sim.usarHabQ(c.sessionId, { id: k.id, dx: Number(k.dx) || 0, dz: Number(k.dz) || 0, ...(Number.isInteger(k.v) ? { v: k.v } : {}), ...(k.b === true ? { b: true } : {}), ...(typeof k.j === 'string' && k.j.length < 64 ? { j: k.j } : {}) }); // v: alvo travado do mago; b/j: botão Trocar alvo (j = id do jogador ou bot)
    });
    this.ouvir('cancelar', (c) => this.sim.cancelarCanal(c.sessionId)); // andou no meio da magia concentrada
    this.ouvir('barra', (c, b) => this.sim.definirBarra(c.sessionId, b)); // barra da espada ou do cajado
    this.ouvir('diaria', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 12 && (m.id == null || (typeof m.id === 'string' && m.id.length < 16))) this.sim.diaria(c.sessionId, { acao: m.acao, id: m.id }); }); // missões diárias (aba Diárias)
    this.ouvir('guilda', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 12 && (m.id == null || (typeof m.id === 'string' && m.id.length < 8))) this.sim.guilda(c.sessionId, { acao: m.acao, id: m.id }); }); // Guilda dos Aventureiros (mural e aba Guilda)
    // clã e recrutas (André 2026-11-22, shared/cla.js): fundar, recrutar, dispensar, cofre
    this.ouvir('painel', (c, m) => this.pedidoPainel(c, m)); // painel do clã (página leve, André 2026-11-24)
    this.ouvir('cla', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 16) this.sim.cla(c.sessionId, { ...(m.acao.startsWith('cidade') ? campoCidade(m) : {}), ...(m.acao === 'cidadeLote' ? { l: plantaCidade(m.l) } : {}), acao: m.acao, nome: typeof m.nome === 'string' ? m.nome.slice(0, 40) : null, tier: typeof m.tier === 'string' ? m.tier.slice(0, 12) : null, id: typeof m.id === 'string' ? m.id.slice(0, 20) : null, ouro: Number(m.ouro) || 0, ...(Number.isFinite(+m.x) && Number.isFinite(+m.z) && m.x != null && m.z != null ? { x: +m.x, z: +m.z } : {}), mudar: m.mudar === true, ...(Number.isInteger(+m.esc) && +m.esc >= 0 && +m.esc < 10 ? { esc: +m.esc } : {}) /* o candidato escolhido (André 2026-11-24: sem isso o servidor sorteava outro recruta: "Flora Brasa virou Bento Fogo") */, fn: m.fn && typeof m.fn === 'object' ? { k: String(m.fn.k || '').slice(0, 12), r: String(m.fn.r || '').slice(0, 12), p: String(m.fn.p || '').slice(0, 20), s: String(m.fn.s || '').slice(0, 16) } : null, ...(m.acao === 'jantar' ? { sub: String(m.sub || '').slice(0, 12), ids: Array.isArray(m.ids) ? m.ids.slice(0, 10).map((x) => String(x).slice(0, 20)) : [], i: Number(m.i) | 0, n: Number(m.n) | 0, s: Number(m.s) | 0 } : {}) /* jantar do clã (shared/jantar.js jantarAcao): sem isso o sub se perdia e a mesa não respondia */ }); });
    this.ouvir('item', (c, m) => this.sim.item(c.sessionId, m)); // mochila: equipar, tirar, usar, comprar, vender
    // modo leve (André 2026-11-25, shared/leve.js): a aba Jogar do painel manda o destino e o servidor anda o herói
    this.ouvir('leveIrRecurso', (c, m) => { if (c.userData?.leve && m && typeof m.t === 'string' && m.t.length < 12) this.sim.leveIrRecurso(c.sessionId, { t: m.t }); }); // Recursos: o mais perto não esgotado
    this.ouvir('leveColetar', (c, m) => { if (c.userData?.leve && m && typeof m.no === 'string' && m.no.length < 8) this.sim.leveColetar(c.sessionId, { no: m.no, parar: m.parar === true }); }); // Minerar/Cortar/Pegar no modo leve
    this.ouvir('leveIr', (c, m) => { if (c.userData?.leve && m && typeof m === 'object') this.sim.leveIr(c.sessionId, { x: m.x, z: m.z, nome: m.nome, ...(typeof m.alvo === 'string' && /^e\d{1,9}$/.test(m.alvo) ? { alvo: m.alvo } : {}) }); });
    this.ouvir('leveHab', (c, k) => { if (c.userData?.leve && typeof k === 'string' && k.length < 32) this.sim.leveHab(c.sessionId, k); }); // golpes do leve = as skills do jogo (habQ)
    this.ouvir('leveMirar', (c, id) => { if (c.userData?.leve && (id == null || (typeof id === 'string' && id.length < 16))) this.sim.leveMirar(c.sessionId, id); }); // Trocar alvo do jogo
    this.ouvir('leveDisparada', (c, on) => { if (c.userData?.leve) this.sim.leveDisparada(c.sessionId, on === true); }); // botão Disparada do jogo
    this.ouvir('leveMover', (c, m) => { if (c.userData?.leve && m && typeof m === 'object') this.sim.leveMover(c.sessionId, { mx: m.mx, mz: m.mz }); });
    this.ouvir('leveParar', (c) => { if (c.userData?.leve) this.sim.leveParar(c.sessionId); });
    this.ouvir('leveFazenda', (c, m) => { if (c.userData?.leve) { c.userData.leveFz = m?.ver !== false; c.userData.leveFzTxt = ''; } }); // aba Fazenda do jogo leve (etapa 6): só com a aba aberta
    this.ouvir('levePescar', (c) => { if (c.userData?.leve) this.sim.levePescar(c.sessionId); }); // pescar no spot à vista (etapa 6)
    this.ouvir('leveCla', (c, m) => { if (c.userData?.leve) { c.userData.leveCl = m?.ver !== false; c.userData.leveClTxt = ''; } }); // aba Clã do jogo leve (2026-12-01): fundar, recrutar e a base, como o menu do jogo
    this.ouvir('leveMissoes', (c, m) => { if (c.userData?.leve) { c.userData.leveMs = m?.ver !== false; c.userData.leveMsTxt = ''; } }); // aba Missões do jogo leve: só com a aba aberta
    this.ouvir('leveReceitas', (c, m) => { if (c.userData?.leve) { c.userData.leveRc = m?.ver !== false; c.userData.leveRcTxt = ''; } }); // Criar da página leve: só manda as receitas enquanto o cartão está aberto
    this.ouvir('leveMapa', (c) => { const j = c.userData?.leve && this.sim.jogadores.get(c.sessionId); if (j) c.send('leveMapa', this.sim.leveMapa(j)); });
    this.ouvir('leilao', (c, m) => { // Casa do Comércio (Otávio, Rio Claro)
      // robô de testes (André 2026-11-16: "conserta os dois robôs"): faz a missão do leilão sem mexer na economia de
      // ninguém. Anuncia só pelo preço máximo (e cancela logo depois) e compra só os anúncios da casa.
      if (c.auth?.robo) {
        if (!m || typeof m !== 'object' || !['ver', 'anunciar', 'cancelar', 'retirar', 'comprar'].includes(m.acao)) return;
        if (m.acao === 'comprar' && !/^casa\d+$/.test(String(m.id))) return;
        if (m.acao === 'anunciar') m = { ...m, preco: LEILAO.precoMax }; // ninguém compra o anúncio de teste
      }
      this.sim.leilaoMsg(c.sessionId, m, { robo: !!c.auth?.robo });
    });
    // troca entre jogadores com cadeado (shared/simulacao.js troca): pedir, aceitar, pôr item e ouro, trancar e confirmar
    this.ouvir('troca', (c, m) => {
      if (!m || typeof m.acao !== 'string' || m.acao.length > 12) return;
      const int = (v) => (Number.isInteger(v) && v >= 0 && v < 1e9 ? v : undefined);
      this.sim.troca(c.sessionId, { acao: m.acao, com: typeof m.com === 'string' ? m.com.slice(0, 32) : undefined, i: int(m.i), n: int(m.n), o: int(m.o), v: m.v === true });
    });
    // amigos (até 20, ficam na conta) e time (shared/simulacao.js amigo/time): pedir, aceitar, recusar, remover, convidar, sair
    const texto = (v) => (typeof v === 'string' ? v.slice(0, 32) : undefined);
    this.ouvir('ficha', (c, m) => this.sim.fichaJogador(c.sessionId, m)); // a ficha do jogador, opcional (André 2026-11-23)
    this.ouvir('verEquip', (c, m) => { if (m && typeof m.com === 'string' && m.com.length < 40) this.sim.verEquip(c.sessionId, { com: m.com }); }); // ver o equipamento de quem está perto
    this.ouvir('amigo', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 10) this.sim.amigo(c.sessionId, { acao: m.acao, com: texto(m.com), c: texto(m.c), nome: texto(m.nome) }); });
    this.ouvir('packTime', (c, m) => { if (m && typeof m.de === 'string' && m.de.length < 12 && typeof m.pra === 'string' && m.pra.length < 12) this.sim.ordemPackTime(c.sessionId, { de: m.de, pra: m.pra, para: texto(m.para) }); }); // ordem de pack da barra do time (André 2026-11-23)
    this.ouvir('comando', (c, m) => { if (m && typeof m.c === 'string' && m.c.length < 10) this.sim.comandoTime(c.sessionId, { c: m.c, para: texto(m.para) }); }); // comando rápido do time (André 2026-11-19)
    this.ouvir('aliados', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 10) this.sim.aliados(c.sessionId, { acao: m.acao, cla: typeof m.cla === 'string' ? m.cla.slice(0, 20) : '' }); }); // aba Aliados (shared/reputacao.js)
    this.ouvir('time', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 10) this.sim.time(c.sessionId, { acao: m.acao, com: texto(m.com) }); });
    this.ouvir('pvp', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 10) this.sim.arenaPvp(c.sessionId, { acao: m.acao, id: texto(m.id), modo: texto(m.modo) }); }); // Arena PvP 5x5 e X1 (modo, 2026-12-15) (shared/arena.js, André 2026-11-21)
    this.ouvir('duelo', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 10) this.sim.duelo(c.sessionId, { acao: m.acao, com: texto(m.com) }); }); // duelo (shared/duelo.js, André 2026-11-17)
    // amizade feita ou desfeita: grava na conta (as duas pontas); desfeita, avisa também as outras salas
    const idConta = (k) => (/^c\d+$/.test(k) ? Number(k.slice(1)) : null);
    this.sim.aoAmizade = (a, b, junta) => {
      const ia = idConta(a), ib = idConta(b);
      if (contas && ia != null && ib != null) {
        if (junta) return contas.fazerAmizade(ia, ib, AMIGOS.max);
        contas.desfazerAmizade(ia, ib);
      }
      if (!junta) for (const s of salas) if (s !== this) s.sim.esquecerAmigo(b, a);
      return true;
    };
    // adicionar amigo a distância (André 2026-11-15): busca o nome no banco, guarda o pedido e acha a pessoa em qualquer sala
    this.sim.todasSims = () => [...salas].map((s) => s.sim);
    this.sim.buscarContas = (termo, conta) => (contas ? contas.buscarNomes(termo, idConta(conta), AMIGOS.buscaMax).map((r) => ({ c: 'c' + r.id, nome: r.nome })) : null);
    this.sim.aoPedidoAmizade = (de, para, grava) => {
      const a = idConta(de), b = idConta(para);
      if (!contas || a == null || b == null) return true;
      if (!grava) { contas.tirarPedido(a, b); return true; }
      if (contas.nAmigos(b) >= AMIGOS.max) return 'cheia';
      contas.gravarPedido(a, b);
      return true;
    };
    // o amigo está jogando em outra sala (a lista mostra "online")
    // nível dos amigos que não estão nesta sala (lista de amigos, André 2026-12-24): o da outra sala ao vivo, senão o salvo
    this.sim.niveisContas = (ks) => {
      const r = {}, falta = [];
      for (const k of ks) { let n = 0; for (const s of salas) { const o = s !== this && s.sim.porConta(k); if (o) { n = o.prog?.nivel | 0; break; } } if (n) r[k] = n; else if (idConta(k) != null) falta.push(k); }
      if (contas && falta.length) { const db = contas.niveis(falta.map(idConta)); for (const k of falta) if (db[idConta(k)]) r[k] = db[idConta(k)]; }
      return r;
    };
    this.sim.onlineFora = (k) => { for (const s of salas) if (s !== this && s.sim.porConta(k)) return true; return false; };
    // chat geral (todo mundo online, em qualquer sala), de amigos e pm com um amigo (shared/simulacao.js chat): m = { canal, texto, para? }
    this.ouvir('chat', (c, m) => {
      if (!m || typeof m.canal !== 'string' || typeof m.texto !== 'string' || m.texto.length > 400) return;
      const msg = this.sim.chat(c.sessionId, { canal: m.canal, texto: m.texto, para: typeof m.para === 'string' ? m.para : undefined });
      if (!msg) return;
      // Local (André 2026-11-18, Chama x Geada): só quem está perto nesta sala; não fica no histórico. Os NPCs de guerra da
      // outra raça que estão perto respondem com as falas prontas (shared/guerra.js ouvirLocal)
      if (msg.canal === 'local') { this.sim.receberChat(msg); this.sim.ouvirLocal(c.sessionId, msg.texto); if (keinSala === this) this.sim.ouvirKeingeam(msg); return; }
      const h = historicoChat[msg.canal];
      h.push(msg); if (h.length > (msg.canal === 'pm' ? CHAT.historicoPm : CHAT.historico)) h.shift();
      for (const s of salas) s.sim.receberChat(msg);
      keinSala?.sim.ouvirKeingeam(msg); // privado ou time com o Keingeam: a cabeça dele responde (shared/keingeam-jogo.js)
      // mensagem para um bot: ele responde pelas regras (shared/amiga.js)
      const amg = msg.canal === 'pm' ? this.sim.amigoIaDe(msg.alvo) : null; // Cecília ou Dario (André 2026-11-11), cada um com a sua cabeça
      if (amg && amg.amiga) this.falarComAmigo(c, amg, msg, false);
      // chat de time (André 2026-11-11): cada NPC do time (Cecília, Dario, aventureiros) ouve como se fosse no privado (dicas e comandos valem para todos)
      if (msg.canal === 'time') {
        const chamados = this.sim.amigosIaChamados(c.sessionId, msg.texto);
        for (const ctx of this.sim.amigosIaNoTime(c.sessionId)) if (chamados.includes(ctx)) this.falarComAmigo(c, ctx, msg, true); else ctx.ouvirAmiga(c.sessionId, msg.texto);
      }
    });
    // as falas da Cecília no chat entram no histórico (quem volta ao jogo vê a conversa) e vão para o dono
    this.sim.aoChatAmiga = (msg) => { const h = historicoChat[msg.canal] || historicoChat.pm; h.push(msg); if (h.length > (msg.canal === 'pm' ? CHAT.historicoPm : CHAT.historico)) h.shift(); this.sim.receberChat(msg); }; // no privado ou no time
    // profissões (Parte 3): coletar num veio ou árvore e criar pela receita (o servidor confere distância, vigor e materiais)
    this.ouvir('coletar', (c, m) => { if (m && typeof m.no === 'string' && m.no.length < 8) this.sim.coletar(c.sessionId, { no: m.no, parar: m.parar === true }); });
    this.ouvir('criar', (c, m) => { if (m && typeof m.r === 'string' && m.r.length < 32) this.sim.criar(c.sessionId, Number.isInteger(m.n) ? { r: m.r, n: m.n } : { r: m.r }); });
    // Vila dos Lotes (construção e fazenda do Quimera): comprar o lote, construir, desmontar e a horta
    // Terras: m = { x0, z0, x1, z1 } (o terreno que ele marcou arrastando o dedo)
    this.ouvir('lote', (c, m) => { if (m && typeof m === 'object') this.sim.comprarLote(c.sessionId, { x0: Number(m.x0), z0: Number(m.z0), x1: Number(m.x1), z1: Number(m.z1) }); });
    // 2026-11-05 (André): vender o terreno de volta para o jogo, mudar o tamanho e pagar a conta do correio
    this.ouvir('construir', (c, m) => { if (m && typeof m.k === 'string' && m.k.length < 16) this.sim.construir(c.sessionId, { k: m.k, x: Number(m.x), z: Number(m.z), r: Number(m.r) | 0 }); });
    this.ouvir('desmontar', (c, m) => { if (m && typeof m === 'object' && typeof m.p === 'string' && m.p.length < 12) this.sim.desmontar(c.sessionId, { p: m.p }); });
    // construção completa (2026-11-04): criar a peça ou a ferramenta e mexer no baú
    this.ouvir('fabricar', (c, m) => {
      if (m && m.parar === true) this.sim.fabricar(c.sessionId, { parar: true });
      else if (m && typeof m.k === 'string' && m.k.length < 20) this.sim.fabricar(c.sessionId, { k: m.k, n: Number.isInteger(m.n) ? m.n : 1 });
    });
    this.ouvir('regador', (c) => this.sim.encherRegador(c.sessionId)); // encher no poço da vila ou na beira do lago
    // pescaria (igual ao Quimera, André 2026-11-08): lançar (onde a boia cai), puxar (o "!" e a briga) e recolher
    this.ouvir('pescar', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 8) this.sim.pescar(c.sessionId, { acao: m.acao, x: Number(m.x), z: Number(m.z) }); });
    // FASE 1 (André 2026-11-09): packs e transportes do Quimera (shared/transporte.js decide tudo)
    this.ouvir('pack', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 16) this.sim.pack(c.sessionId, { acao: m.acao, r: String(m.r || '').slice(0, 12) /* cidadeSentar: 'sai' levanta */, npc: String(m.npc || '').slice(0, 24), de: String(m.de || '').slice(0, 10), i: Number.isInteger(m.i) ? m.i : 0, g: String(m.g || '').slice(0, 12) }); });
    this.ouvir('veiculo', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 12) this.sim.veiculo(c.sessionId, { acao: m.acao, k: String(m.k || '').slice(0, 12), x: Number(m.x), z: Number(m.z), ry: Number(m.ry) }); });
    this.ouvir('dormir', (c) => this.sim.dormir(c.sessionId)); // dormir na cama do meu terreno (dia e noite do Quimera)
    this.ouvir('bau', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 10) this.sim.bau(c.sessionId, { acao: m.acao, i: Number.isInteger(m.i) ? m.i : -1, p: typeof m.p === 'string' && m.p.length < 24 ? m.p : undefined, nome: typeof m.nome === 'string' ? m.nome.slice(0, 40) : undefined, lista: Array.isArray(m.lista) ? m.lista : undefined, n: Number.isInteger(m.n) && m.n > 0 ? Math.min(m.n, 9999) : undefined, cla: m.cla === true || m.cla === 1, ouro: Number.isFinite(+m.ouro) ? Math.min(Math.floor(+m.ouro), 1e9) : undefined }); });
    this.ouvir('forno', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 10) this.sim.forno(c.sessionId, { acao: m.acao, p: String(m.p || '').slice(0, 20), lugar: String(m.lugar || '').slice(0, 6), i: Number.isInteger(m.i) ? m.i : -1, r: String(m.r || '').slice(0, 20), n: Number.isInteger(m.n) ? Math.max(1, Math.min(m.n, 9999)) : undefined, cla: m.cla === true, c: Number.isInteger(m.c) ? m.c : -1 }); });
    // Baú do Clã nas mesas do clã (André 2026-11-29): o app pede o que o baú tem ao alcance (abrir Criar ou a fornalha)
    this.ouvir('matcla', (c) => { const j = this.sim.jogadores.get(c.sessionId); if (j) this.sim.enviarMatCla(j); });
    // árvores plantadas (André 2026-11-16): semente da Rosa numa área de plantio ou no terreno (shared/plantio.js)
    this.ouvir('plantarArvore', (c, m) => { if (m && typeof m.s === 'string' && m.s.length < 16) this.sim.plantarArvore(c.sessionId, { s: m.s, x: Number(m.x), z: Number(m.z) }); });
    this.ouvir('removerArvore', (c, m) => { if (m && typeof m.no === 'string' && m.no.length < 16) this.sim.removerArvore(c.sessionId, { no: m.no }); });
    this.ouvir('horta', (c, m) => { if (m && typeof m.acao === 'string' && typeof m.c === 'string' && m.c.length < 12) this.sim.horta(c.sessionId, { acao: m.acao, c: m.c, s: typeof m.s === 'string' ? m.s.slice(0, 16) : '' }); });
    this.ouvir('atributo', (c, k) => { if (typeof k === 'string') this.sim.distribuirAtributo(c.sessionId, k); });
    this.ouvir('atributos', (c, m) => this.sim.distribuirAtributos(c.sessionId, m)); // + e − no menu, aplica no Confirmar
    this.ouvir('resetPartida', (c) => { // e grava na hora: os saves dos recrutas que saíram e os órfãos somem do banco
      if (!this.sim.resetPartida(c.sessionId) || !contas) return;
      try { this.salvarProgressos(); const n = contas.limparRecrutasOrfaos(new Set([...salas].flatMap((o) => [...o.sim.recrutasVivos()]))); console.log(`Resetar partida: ${n} saves de recruta apagados`); } catch (e) { console.error('Resetar partida: limpar falhou', e); }
    }); // só a conta do André (o sim confere j.testador; LIDERES_CLA.reset)
    this.ouvir('resetLideres', (c) => this.sim.resetLideres(c.sessionId)); // só a conta do André (o sim confere j.testador; LIDERES_CLA.reset)
    this.ouvir('atalhoTeste', (c, m) => this.sim.atalhoTeste?.(c.sessionId, m?.acao)); // só o servidor de teste dos robôs de cenário põe o atalho (ferramentas/robo-cenarios/servidor-copia.mjs); no jogo não faz nada
    this.ouvir('nivelTeste', (c, m) => this.sim.nivelTeste(c.sessionId, m?.nv, m?.zerar === true)); // só a conta de teste do André (o sim confere)
    this.ouvir('skillTeste', (c, m) => this.sim.skillTeste(c.sessionId, m?.acao)); // skills −1 / zerar: só a conta do André (o sim confere)
    this.ouvir('resetar', (c) => this.sim.resetarBuild(c.sessionId)); // Mestre Ivo: atributos de volta (paga em ouro)
    this.ouvir('rolar', (c) => this.sim.rolar(c.sessionId));
    this.ouvir('pular', (c) => this.sim.pular(c.sessionId));
    this.ouvir('dash', (c) => this.sim.dash(c.sessionId));
    this.ouvir('aparencia', (c, a) => this.sim.definirAparencia(c.sessionId, a));
    this.ouvir('criando', (c, v) => this.sim.definirCriando(c.sessionId, v === true)); // no palco do criador: fora do mundo
    this.ouvir('modo', (c, m) => this.sim.trocarModo(c.sessionId, String(m)));
    this.ouvir('falar', (c, m) => this.sim.falar(c.sessionId, m));
    // Cecília (shared/amiga.js): só o dono recebe resposta; os outros não conversam com ela
    this.ouvir('amiga', (c, m) => { if (m && typeof m.acao === 'string' && m.acao.length < 12) (this.sim.amigoIaDe(typeof m.id === 'string' ? m.id : '') || this.sim).conversaAmiga(c.sessionId, { acao: m.acao, op: typeof m.op === 'string' ? m.op.slice(0, 20) : undefined, menu: typeof m.menu === 'string' ? m.menu.slice(0, 20) : undefined }); }); // op/menu: conversa por opções (André 2026-11-19) // m.id: qual amigo (Cecília ou Dario); sem id, a Cecília // m opcional: { npc, conversa } (menu do NPC no app)
    this.ouvir('montar', (c) => this.sim.montar(c.sessionId));
    this.ouvir('sair_dg', (c) => this.sim.sairDungeonPedido(c.sessionId)); // botão Sair da dungeon (shared/corrida.js)
    this.ouvir('bau_dg', (c) => this.sim.abrirBauDungeon(c.sessionId)); // botão Abrir do baú da dungeon (shared/corrida.js)
    this.ouvir('vila', (c) => this.sim.voltarVila(c.sessionId)); // botão da casinha: canaliza e volta para a vila (recarga de 10 min)
    this.ouvir('totem', (c, m) => { if (m && typeof m.para === 'string' && m.para.length < 48) this.sim.irTotem(c.sessionId, m.para); }); // totem de teleporte: vai para outro já descoberto (paga a taxa)
    // posição que o celular decidiu (o servidor confere velocidade, altura e limite do mapa: Simulacao.posicaoCliente)
    // medidor (André 2026-11-12, ping de 20000): o maior silêncio entre duas posições e quantos engasgos de mais de 1 s
    // (aparecem em /saude: se o servidor está folgado e o silêncio é grande, o atraso está na internet ou no celular)
    this.ouvir('pos', (c, p) => {
      const agora = Date.now(), u = (c.userData ||= {});
      if (u.posT) {
        const gap = agora - u.posT; if (gap > carga.silencioMs) carga.silencioMs = gap; if (gap > 1000) carga.engasgos++;
        if (gap > (u.gapJan || 0) || agora - (u.gapJanT || 0) > 3000) { u.gapJan = gap; u.gapJanT = agora; } // maior silêncio dos últimos ~3 s (/lentidao)
      }
      u.posT = agora;
      this.sim.posicaoCliente(c.sessionId, p);
    });
    // lentidão (André 2026-11-13, "slow motion correndo com lobo"): o app anota sozinho o segundo ruim (godot-prototipo/
    // lentidao.gd) e manda; aqui junta o que o servidor sabia na hora (pior passo dos últimos ~3 s, maior silêncio de
    // posição desse celular) e guarda para ver em /lentidao. Só números, sem nome nem conta.
    this.ouvir('lentidao', (c, e) => guardarLentidao(c, e, this));
    // Reportar bug (Configurações > Ajustes, André 2026-12-09): a foto do momento fica no servidor (server/alarmes.js); um a
    // cada 20 s e 10 por dia por conta. Do app vêm só números (FPS, ping, modelo, versão); nada digitado
    this.ouvir('bug', (c, m) => {
      const r = alarmes.bug(this.sim, c, m, { passoMs: carga.ms, picoMs: carga.pico, salas: salas.size });
      if (r) this.sim.evento({ t: 'aviso', para: c.sessionId, texto: r }); // r === BUG_OK: o banco recebe no salvarAlarmes do minuto
    });
    // Configurações > IA do Keingeam: sem "on" só pergunta como está; com "on" liga ou desliga. Só a conta do André
    this.ouvir('keinIa', (c, m) => {
      const s = keinSala?.sim.kein?.cab.s; if (!s || !this.sim.jogadores.get(c.sessionId)?.testador) return;
      if (typeof m?.on === 'boolean') { (s.ia ||= {}).on = m.on; keinSala.salvarKeingeam(true); }
      iaKeingeamParaAndre();
    });
    // PROVISÓRIO (André 25/12): Configurações > Chamar o Keingeam: ele entra já, fora do horário, para teste. Só a conta do André
    this.ouvir('keinChama', (c, m) => {
      const cab = keinSala?.sim.kein?.cab; if (!cab || !this.sim.jogadores.get(c.sessionId)?.testador) return;
      cab.chamar(Date.now(), m?.vem !== false); keinSala.salvarKeingeam(true);
      iaKeingeamParaAndre();
    });
    // medidor de ping: devolve na hora o número que o jogo mandou (o jogo mede quanto tempo levou a volta)
    // e o pior passo do servidor nos últimos ~3 s (app Godot: aviso "Servidor lento" no lugar do ping; André 2026-11-12)
    // e o atraso a mais na subida desse ping (medirSubida, 2026-12-09): o app junta com a volta e separa subida de descida
    this.ouvir('ping', (c, t) => { if (Number.isFinite(t)) { c.send('pong', t); const sub = medirSubida(c, t); if (c.userData?.json) c.send('carga', { pico: Math.round(carga.picoPing), sub }); } });
    this.ouvir('visual', (c, v) => this.sim.trocarVisual(c.sessionId, String(v))); // só vale no criador
    // "Pronto" no criador: nome, corpo e aparência ficam gravados na conta e o criador não abre mais
    this.ouvir('pronto', (c, p) => {
      // nome único (André 2026-11-10): se já é de outra conta, o criador abre de novo com o aviso
      const n = nomeValido(p?.nome);
      if (n && contas && c.auth && !contas.nomeLivre(n, c.auth.id)) return this.sim.evento({ t: 'nomeUsado', para: c.sessionId, nome: n, texto: `O nome ${n} já é de outro jogador. Escolha outro.` });
      const r = this.sim.concluirCriacao(c.sessionId, p);
      if (r && contas && c.auth) contas.salvarPersonagem(c.auth.id, r);
    });
    // Mudar a aparência depois de criado (botão Aparência no menu do personagem do app): cores, altura e rosto; nome e corpo ficam
    this.ouvir('mudarAparencia', (c, a) => {
      const r = this.sim.mudarAparencia(c.sessionId, a);
      if (r && contas && c.auth) contas.salvarAparencia(c.auth.id, r);
    });
    // Trocar o nome depois de criado, pagando NOME.troca de ouro (André 2026-11-10); só com conta (o nome fica nela)
    this.ouvir('trocarNome', (c, n) => {
      if (!contas || !c.auth) return this.sim.evento({ t: 'aviso', para: c.sessionId, texto: 'Trocar o nome só com conta, jogando online' });
      const r = this.sim.trocarNome(c.sessionId, n, (nome) => contas.nomeLivre(nome, c.auth.id));
      if (r) { contas.salvarNome(c.auth.id, r); this.salvarProgressos(); } // o ouro gasto grava junto
    });
    // Trocar o corpo depois de criado (criador do app Godot: a Ruiva, os masculinos e os outros corpos, sem nome)
    this.ouvir('mudarVisual', (c, v) => {
      const r = this.sim.mudarVisual(c.sessionId, String(v));
      if (r && contas && c.auth) contas.salvarVisual(c.auth.id, r);
    });
    this.sim.aoTrocar = () => this.salvarProgressos(); // troca feita: as duas contas gravam na hora
    this.setSimulationInterval(() => this.tick(), TICK * 1000);
    this.clock.setInterval(() => this.salvarProgressos(), 15000);
  }

  // Keingeam: a cabeça (humor, apreço, memória) e o progresso do herói dele, na tabela mundo
  salvarKeingeam(forcar = false) {
    if (keinSala !== this || !contas) return;
    try { const d = this.sim.keingeamParaSalvar(forcar); if (d) contas.gravarMundo(KEIN_SAVE, d); } catch (e) { console.error('keingeam: save deu erro:', e); }
  }
  // Grava na conta o progresso de quem mudou desde a última vez
  salvarProgressos() {
    if (!contas) return;
    this.salvarKeingeam();
    for (const ctx of this.sim.amigosIa) ctx.guardarAmiga(); // Cecília e Dario: bolsa, ouro e amizade vão junto com o terreno de cada um
    const porSessao = new Map(this.clients.map((c) => [c.sessionId, c.auth]));
    for (const { id, prog } of this.sim.progressosParaSalvar()) {
      const conta = porSessao.get(id) || this.contaDe?.get(id);
      if (conta) contas.salvarProgresso(conta.id, prog);
    }
    for (const l of this.sim.lotesParaSalvar()) contas.salvarLote(l); // lotes que mudaram (compra, peça, horta)
    for (const n of this.sim.npcsParaSalvar()) contas.gravarMundo('npc:' + n.id, n.dados); // aventureiros sem casa
    for (const id of this.sim.npcsParaApagar()) contas.apagarMundo('npc:' + id); // recrutas que saíram de vez (Resetar partida)
    { const v = this.sim.veiosParaSalvar(); if (v) contas.gravarMundo('veios', v); } // árvores cortadas e veios batidos (só quando mudou)
    { const v = this.sim.plantioParaSalvar(); if (v) contas.gravarMundo('plantadas', v); } // árvores plantadas (só quando mudou)
    { const v = this.sim.packsBaseParaSalvar(); if (v) contas.gravarMundo('packs_base', v); } // packs na terra do clã (só quando mudou)
    salvarTimes();
    salvarCorridas();
  }

  // Igual a onMessage, mas descarta o que passar do limite (cliente alterado inundando o servidor)
  ouvir(tipo, fn) {
    const custo = LIMITE.custo[tipo] || 1;
    this.onMessage(tipo, (c, m) => {
      const agora = Date.now(), b = (c.userData ||= {}).balde ||= { n: LIMITE.max, t: agora };
      b.n = Math.min(LIMITE.max, b.n + ((agora - b.t) / 1000) * LIMITE.porSeg); b.t = agora;
      if (b.n < custo) return;
      b.n -= custo;
      if (temChavePerigosa(m)) return; // '__proto__' e companhia nunca são dado de jogo (auditoria 2026-11-13)
      if (c.userData.substituido) return; // a conta entrou por outro aparelho: o antigo não mexe em mais nada (revisão 2026-11-19)
      if (!!c.userData.painel !== (tipo === 'painel')) return; // painel do clã só manda 'painel'; o jogo nunca manda 'painel'
      if (c.auth?.robo && ROBO_NAO.has(tipo)) return; // robô de testes: não mexe na economia nem fala com ninguém
      if (SOLTAM_ENTRADA.has(tipo)) this.sim.soltarEntrada(c.sessionId);
      try { alarmes.comando(c, tipo, m, this.sim); } catch { /* o anel das últimas ações (server/alarmes.js) nunca segura a mensagem */ }
      // mensagem que dá erro não derruba a sala nem desconecta ninguém (André 2026-11-07: "Usar" na bancada desconectava)
      try { const r = fn(c, m); if (r && typeof r.catch === 'function') r.catch((e) => console.error(`mensagem ${tipo} deu erro:`, e)); } catch (e) { console.error(`mensagem ${tipo} deu erro:`, e); }
    });
  }

  tick() {
    const t0 = performance.now();
    partes.comecarPasso();
    // um erro no passo não derruba o servidor inteiro (auditoria 2026-11-13): registra (no máximo 1 vez a cada 5 s) e segue
    try { this.tickDeVerdade(); } catch (e) { if (Date.now() - (this.erroTickT || 0) > 5000) { this.erroTickT = Date.now(); console.error('passo da sala deu erro:', e); } } finally {
      const ms = performance.now() - t0, agora = Date.now(); carga.ms = carga.ms * 0.98 + ms * 0.02; if (ms > carga.pico) carga.pico = ms;
      partes.fecharPasso(ms);
      // segundos do jogo por segundo de verdade nos últimos ~5 s (vai junto em /lentidao)
      if (!this.relT) { this.relT = agora; this.relSim = this.sim.tempo; } else if (agora - this.relT >= 5000) { this.relogio = (this.sim.tempo - this.relSim) / ((agora - this.relT) / 1000); this.relT = agora; this.relSim = this.sim.tempo; }
      if (ms > carga.picoPing || agora - carga.picoPingT > 3000) { carga.picoPing = ms; carga.picoPingT = agora; } // janela de ~3 s para o aviso no app
    }
  }

  tickDeVerdade() {
    const eventos = this.sim.passo(TICK);
    const tMedidor = partes.abrir();
    medidor.eventos(this.sim, eventos); // medidor: o que caiu dos monstros para cada jogador de gente (só lê)
    try { alarmes.eventos(this.sim, eventos); } catch (e) { alarmes.erro(e); } // alarmes: os avisos de cada jogador de gente, para o Reportar bug (só lê)
    if (GEMEOS) guardarGemeos(this, eventos); // teste dos gêmeos (ferramentas/robo-leve): só com ROBO_TESTE, nunca na Oracle
    partes.fechar('medidor', tMedidor);
    const foto = this.sim.foto(true); // os monstros só montados para quem precisa (Simulacao.foto: preguica; o mesmo envio)
    let fotoJson = null;
    let perto = null; // área de interesse: preparada uma vez por passo, só se alguém pediu
    const tEnvio = partes.abrir(); // o envio do mundo para cada celular (área de interesse, JSON, modo leve)
    for (const c of this.clients) {
      if (c.userData?.substituido || c.userData?.painel) continue; // já saiu do mundo (onJoin): só falta o socket fechar; o painel do clã não recebe o mundo
      if (c.userData?.leve) { try { this.enviarLeve(c, eventos); } catch (e) { console.error('modo leve: foto deu erro:', e); } continue; } // modo leve: foto pequena a cada LEVE.envio s (shared/leve.js)
      if (c.userData?.aoi) {
        perto ??= this.visao.preparar(foto, eventos);
        const txt = this.visao.paraJogador(perto, c.sessionId);
        // o app que sabe abrir (opção z) recebe a foto comprimida (deflate): ~1/3 a 1/10 dos bytes. André 2026-12-23: ping de
        // 600 a 7.000 ms na rede fraca; o app recebia 60-90 KB/s parado, 140-280 com uma tropa de bots perto e rajadas de
        // 400-540 com o desenho das bases. O ping vai pela mesma fila (o pong espera os dados da frente), então menos bytes = menos fila
        const z = c.userData.z ? mundoZ(txt) : null;
        if (z) c.send('mundoZ', z); else c.send('mundoJ', txt);
        continue;
      }
      // avisos pessoais vão só para quem precisa
      const meus = eventos.filter((e) => !e.para || e.para === c.sessionId);
      // o app Godot pede em JSON (lá ler JSON é bem mais rápido que MessagePack); o site continua igual
      if (c.userData?.json) c.send('mundoJ', `{"foto":${fotoJson ??= JSON.stringify(foto)},"eventos":${JSON.stringify(meus)}}`);
      else c.send('mundo', { foto, eventos: meus });
    }
    partes.fechar('envio', tEnvio);
  }

  // Só entra quem tem sessão de uma conta Google (quando as contas estão ligadas)
  onAuth(_client, opcoes) {
    if (!contas) return true;
    const conta = contas.porSessao(opcoes?.sessao);
    if (!conta) throw new ServerError(401, 'login');
    // André 2026-11-13 (PC e celular na mesma conta ficavam se derrubando): o último login vale. Entrada automática
    // (o app tentando voltar sozinho depois de uma queda, volta: true) não derruba o aparelho que entrou depois: é recusada
    // e o app mostra "Sua conta entrou em outro aparelho" sem tentar de novo. Entrar tocando no botão continua derrubando
    if (opcoes?.volta === true && contaLigadaEmOutro(conta.id, opcoes.sessao)) throw new ServerError(4001, 'outro_aparelho');
    return conta;
  }

  onJoin(client, opcoes) {
    if (opcoes?.painel === true) return this.entrarPainel(client, opcoes);
    if (opcoes?.json === true) (client.userData ||= {}).json = true;
    if (typeof opcoes?.sessao === 'string') (client.userData ||= {}).sessao = opcoes.sessao; // de qual aparelho (contaLigadaEmOutro)
    if (opcoes?.json === true && opcoes?.aoi === true) client.userData.aoi = true; // só o que está perto (server/visao.js)
    if (client.userData?.aoi && opcoes?.z === true) client.userData.z = true; // a foto comprimida (mundoZ)
    if (opcoes?.leve === true) (client.userData ||= {}).leve = true; // modo leve: a aba Jogar do painel do clã (shared/leve.js)
    const conta = contas ? client.auth : null;
    const velhos = [], fantasmas = []; // sessões antigas da mesma conta: o herói novo fica com o time e os amigos delas (trocarSessao)
    let luta = null; // o herói antigo ainda estava na luta: o novo assume do jeito que está (ESTAMINA.sair, André 2026-12-24)
    if (conta) {
      // a mesma conta abriu o jogo em outro aparelho ou aba: o antigo sai
      for (const outro of this.clients) if (outro !== client && outro.auth?.id === conta.id && !outro.userData?.painel) { // o painel do clã fica aberto junto
        const vj = this.sim.jogadores.get(outro.sessionId);
        if (vj) { luta ||= this.sim.lerLuta(vj); this.sim.saiuComVeiculo(vj); this.sim.guardarPosicao(vj); conta.progresso = vj.prog; saidas.set(conta.id, ultimaNoticia(this.sim, vj)); montSaida.set(conta.id, infoSaida(this.sim, vj)); velhos.push(vj.id); fantasmas.push(vj.id); } // o mais novo vale (com o lugar onde ele estava)
        // revisão de segurança 2026-11-19: o herói antigo sai do mundo já (fantasmas, logo abaixo) e as mensagens do aparelho
        // antigo são ignoradas (ouvir). Antes ele seguia jogando até o socket fechar (até ~30 s) com uma cópia da mochila: duplicava
        (outro.userData ||= {}).substituido = true; outro.leave(4001);
      }
      // a mesma conta numa outra sala (salas cheias abrem outra): também sai, e o progresso dela vem junto
      for (const s of salas) if (s !== this) for (const outro of s.clients) if (outro.auth?.id === conta.id && !outro.userData?.painel) {
        const vj = s.sim.jogadores.get(outro.sessionId);
        if (vj) { luta ||= s.sim.lerLuta(vj); s.sim.saiuComVeiculo(vj); s.sim.guardarPosicao(vj); conta.progresso = vj.prog; s.tirarDoMundo(vj.id); }
        (outro.userData ||= {}).substituido = true; outro.leave(4001);
      }
      // a mesma conta esperando reconexão (queda, 20 s) numa OUTRA sala: o herói de lá sai já, com o progresso vindo para cá.
      // Antes ficava lá e, acabando a espera, gravava a mochila velha por cima (duplicava o que foi dado ou vendido aqui)
      for (const s of salas) if (s !== this) {
        const vivosLa = new Set(s.clients.map((o) => o.sessionId));
        for (const vj of [...s.sim.jogadores.values()]) if (!vj.bot && vj.conta === 'c' + conta.id && !vivosLa.has(vj.id)) {
          luta ||= s.sim.lerLuta(vj); s.sim.saiuComVeiculo(vj); s.sim.guardarPosicao(vj); conta.progresso = vj.prog; saidas.set(conta.id, ultimaNoticia(s.sim, vj)); montSaida.set(conta.id, infoSaida(s.sim, vj));
          const espera = s.esperas?.get(vj.id); if (espera) { s.esperas.delete(vj.id); espera.reject(new Error('substituido')); }
          s.tirarDoMundo(vj.id);
        }
      }
      // o servidor já tinha visto a queda: o herói antigo está no mundo esperando reconexão (allowReconnection, 20 s) e
      // o jogo entrou de novo como sessão nova. O novo herda o progresso e o lugar dele (antes vinham do banco, de até
      // 15 s atrás, e o antigo ficava 20 s no mundo como fantasma)
      const vivos = new Set(this.clients.map((o) => o.sessionId));
      for (const vj of [...this.sim.jogadores.values()]) if (!vj.bot && vj.conta === 'c' + conta.id && vj.id !== client.sessionId && !vivos.has(vj.id)) {
        luta ||= this.sim.lerLuta(vj); this.sim.saiuComVeiculo(vj); this.sim.guardarPosicao(vj); conta.progresso = vj.prog; saidas.set(conta.id, ultimaNoticia(this.sim, vj)); montSaida.set(conta.id, infoSaida(this.sim, vj));
        velhos.push(vj.id); fantasmas.push(vj.id); // sai do mundo logo abaixo, depois de passar o time e os amigos para o novo
        // o aparelho antigo não pode mais voltar como esse herói (André 2026-11-13): sem isso ele religava num herói que
        // já saiu do mundo; agora a volta falha, ele tenta entrar de novo (volta: true) e o onAuth recusa
        const espera = this.esperas?.get(vj.id); if (espera) { this.esperas.delete(vj.id); espera.reject(new Error('substituido')); }
      }
    }
    const nome = conta?.nome || String(opcoes?.nome || '').slice(0, 20) || `Andarilho ${this.clients.length}`;
    // com conta: o criador abre uma vez só, enquanto a conta não tem personagem; sem contas, o aparelho é quem sabe
    const podeCriar = conta ? !conta.visual : opcoes?.criando === true;
    this.sim.adicionarJogador(client.sessionId, nome, conta?.visual || opcoes?.visual, { podeCriar, aparencia: conta?.aparencia || opcoes?.aparencia, progresso: conta?.progresso, testador: !!conta?.testador, conta: conta?.id ?? null, robo: !!conta?.robo, combateTeste: conta?.combateTeste || false });
    // caiu, deslogou ou o servidor reiniciou: volta para a vaga guardada no time (TIME.ausencia, André 2026-11-30)
    if (conta && !velhos.length) { try { this.sim.voltarAoTime(this.sim.jogadores.get(client.sessionId), timesGravados()); } catch (e) { console.warn('voltar ao time:', e.message); } }
    for (const id of velhos) this.sim.passarTime(id, client.sessionId);
    // caiu com a dungeon aberta: volta para a corrida, no mesmo lugar (shared/corrida.js, André 2026-12-25)
    if (conta) { try { for (const id of velhos) this.sim.ausentarDaCorrida(this.sim.jogadores.get(id)); this.sim.voltarACorrida(this.sim.jogadores.get(client.sessionId), corridasGravadas()); } catch (e) { console.warn('voltar à dungeon:', e.message); } }
    // voltou de uma queda (a conta saiu há pouco): o caminho que andou sem internet vale
    if (conta && saidas.has(conta.id)) { const seg = (Date.now() - saidas.get(conta.id)) / 1000; saidas.delete(conta.id); const info = montSaida.get(conta.id); montSaida.delete(conta.id); this.sim.folgaDaQueda(client.sessionId, seg < 120 ? seg : 0, info?.mont, info?.semGuerra); }
    if (conta) { const l = contas.loteDoDono('c' + conta.id); this.sim.esquecerLotesDe('c' + conta.id, l?.id); if (l) this.sim.carregarLotes([l]); } // o lote dele como está no banco
    if (opcoes?.basesD === true) { const jb = this.sim.jogadores.get(client.sessionId); if (jb) jb.basesD = true; } // o app junta só as bases que mudaram (shared/base.js avisarBases)
    this.sim.enviarLotes(client.sessionId); // Vila dos Lotes: todos os lotes e qual é o dele
    if (conta) (this.contaDe ||= new Map()).set(client.sessionId, conta);
    if (conta?.build) this.sim.definirBuild(client.sessionId, conta.build);
    if (conta) this.sim.definirAmigos(client.sessionId, contas.amigos(conta.id).map((a) => ({ c: 'c' + a.id, nome: a.nome })), contas.pedidos(conta.id, AMIGOS.pedidoDias));
    this.sim.historicoChat(client.sessionId, historicoChat.geral, historicoChat.amigos, historicoChat.pm, historicoChat.time); // as últimas mensagens do chat
    if (client.userData?.leve) { // modo leve: herói de verdade, andado pelo servidor; sem personagem criado, só pelo jogo
      const j = this.sim.jogadores.get(client.sessionId);
      if (podeCriar || !j) { client.send('leveErro', 'Crie o personagem no jogo primeiro'); } else { j.leve = true; client.userData.leveT = 0; client.send('leveMapa', this.sim.leveMapa(j)); }
    }
    if (podeCriar) this.sim.definirCriando(client.sessionId, true);
    else if (luta) { this.sim.porLuta(client.sessionId, luta); const jl = this.sim.jogadores.get(client.sessionId); if (jl?.dgVoltou) this.sim.mostrarCorrida(jl, false); } // voltou no meio da luta: sem proteção de entrada, em lugar nenhum (André 2026-12-26)
    else if (!client.userData?.leve) this.sim.protegerEntrada(client.sessionId); // carregando o jogo: fora da luta até o app dizer 'entrei' (ENTRADA_SEGURA, André 2026-12-05)
    // Cecília (André 2026-11-09): entra na sala junto com o dono (as contas de teste do André; sem contas, o primeiro
    // que entra) e sai quando ele sai. O terreno dela vem do banco do jeito que está (outra sala pode ter mexido).
    // André 2026-11-11 ("quero que eles andem sozinhos"): os NPCs vivem no mundo para todos da sala (sem IA desde 2026-12-23)
    this.entrarAmiga(client, conta ? !!conta.testador : !this.sim.amiga); // primeira vez: entra já no palco do criador
    // queda curta (André 2026-11-12): o time e a Cecília/Dario continuam com ele, nada se desfaz
    for (const id of velhos) this.sim.trocarSessao(id, client.sessionId);
    for (const id of fantasmas) { this.sim.removerJogador(id); this.visao.esquecer(id); }
  }

  // Religou na mesma sessão (o app guarda o token de reconexão; André 2026-11-12, internet caindo): o herói ficou no
  // mundo do jeito que estava (buffs, recargas, time, amigos). Durante a queda os eventos se perderam e o app limpou
  // o que é da sala: manda de novo o progresso, o time, os amigos e os lotes, e a área de interesse recomeça (todos os
  // corpos perto vêm inteiros). O caminho andado sem internet vale (folgaDaQueda), como na sessão nova. A troca é
  // desfeita, como sempre foi numa queda (o app já fechou a janela dela).
  voltouNaMesmaSessao(client) {
    const id = client.sessionId, j = this.sim.jogadores.get(id); if (!j) return;
    if (j.troca) this.sim.fecharTroca(j.troca, `${j.nome} perdeu a conexão: a troca foi desfeita`);
    this.sim.folgaDaQueda(id, (Date.now() - ultimaNoticia(this.sim, j)) / 1000);
    this.visao.esquecer(id);
    this.sim.religouNaCorrida(j); // entrou na dungeon com a internet caída: o app não soube
    this.sim.avisarProg(j);
    if (j.time) this.sim.enviarTime(j.time);
    this.sim.enviarAmigos(j);
    this.sim.enviarLotes(id);
  }

  // Cecília na sala para quem pode conversar com ela (shared/amiga.js amigaEntrar)
  entrarAmiga(client, fala = true) {
    for (const ctx of this.sim.amigosIa) { // a Cecília, o Dario e os 20 aventureiros (André 2026-11-11), cada um com o seu save
      if (contas && !ctx.amiga) {
        if (ctx.AMIGA.terreno || ctx.fazTarefasDef?.()) { const l = contas.loteDoDono(ctx.AMIGA.conta); if (l) this.sim.carregarLotes([l]); } // o lote dele na base do clã
        if (!this.sim.npcSalvos?.has(ctx.AMIGA.id)) this.sim.carregarNpc(ctx.AMIGA.id, contas.lerMundo('npc:' + ctx.AMIGA.id)); // o save fica na tabela mundo (todos, desde 2026-11-22)
      }
      ctx.amigaEntrar(client.sessionId, fala);
    }
    // os recrutas do clã de quem entrou (shared/cla.js): o save fica na tabela mundo, como o dos aventureiros
    if (contas) this.sim.lerNpc ||= (id) => contas.lerMundo('npc:' + id);
    { const j = this.sim.jogadores.get(client.sessionId); if (j && !j.bot) { this.sim.cobrarCla(j); this.sim.entrarRecrutas(j); } }
    // os recrutas dos clãs de quem está fora: no mundo enquanto tiver jogador online (André 2026-11-23: "sempre, sem exceção")
    if (contas) { try { this.sim.entrarRecrutasSemLider(contas.clasDasContas(), client.sessionId); } catch (e) { console.warn('recrutas sem líder:', e.message); } }
    this.sim.enviarLotes(client.sessionId);
  }

  // Mundo sempre ligado (MUNDO_SEMPRE, André 2026-12-02): a presença sem corpo entra como um painel do clã aberto de todos os
  // clãs. Os NPCs, os líderes e os recrutas dos clãs de quem está fora ganham corpo e seguem a ordem/rotina deles no mundo.
  ligarMundoSempre() {
    const id = MUNDO_SEMPRE.id;
    this.sim.paineis.set(id, ''); // conta como gente online (genteOnline): ninguém sai do mundo quando o último jogador sai
    for (const ctx of this.sim.amigosIa) {
      if (contas && !ctx.amiga) {
        if (ctx.AMIGA.terreno || ctx.fazTarefasDef?.()) { const l = contas.loteDoDono(ctx.AMIGA.conta); if (l) this.sim.carregarLotes([l]); }
        if (!this.sim.npcSalvos?.has(ctx.AMIGA.id)) this.sim.carregarNpc(ctx.AMIGA.id, contas.lerMundo('npc:' + ctx.AMIGA.id));
      }
      ctx.amigaEntrar(id, false);
    }
    if (contas) {
      this.sim.lerNpc ||= (k) => contas.lerMundo('npc:' + k);
      const lista = contas.clasDasContas().filter((o) => !heroiDe(o.conta));
      try { this.sim.entrarRecrutasSemLider(lista, id); } catch (e) { console.warn('mundo sempre: recrutas sem líder:', e.message); }
      // o tempo fora de cada clã até agora (servidor desligado, ou o líder fora antes do mundo sempre ligado) vale uma vez, como
      // quando o painel abre (painelEntrou); o registro vai para a conta. Depois disso o mundo não para mais
      for (const o of lista) {
        try {
          const cid = Number(o.conta.slice(1)), prog = contas.lerProgresso(cid); if (!prog?.cla) continue;
          const novos = new Set(this.sim.recrutasNoMundo({ conta: o.conta }).filter((x) => x.amiga).map((x) => x.AMIGA.id));
          this.sim.painelEntrou(o.conta, prog.cla, prog.nivel | 0, novos);
          contas.salvarProgresso(cid, prog);
        } catch (e) { console.warn('mundo sempre: tempo fora do clã:', e.message); }
      }
    }
    console.log(`Mundo sempre ligado: ${[...this.sim.jogadores.values()].filter((j) => j.bot).length} bots no mundo`);
  }

  onDispose() { this.salvarProgressos(); if (keinSala === this) { this.salvarKeingeam(true); keinSala = null; } salas.delete(this); if (contas && !salas.size) this.npcsForaDoMundo(false); }
  // Aventureiros fora do mundo (NPCS_NO_MUNDO, André 2026-11-12): sem corpo com gente jogando; só evoluem com a sala
  // vazia. Abrindo a primeira sala: ganha o XP do tempo vazio (xpOfflineNpc) e marca a hora. Fechando a última: só marca
  // a hora (o tempo com gente jogando não conta). Save sem progresso ainda: só a hora (ao entrar no mundo, começa no nível
  // da lista e o offlineAmiga conta dali).
  npcsForaDoMundo(abrindo) {
    try {
      for (const d of AMIGOS_VIRTUAIS) {
        if (npcNoMundo(d) || d.terreno) continue;
        const k = 'npc:' + d.id, salvo = contas.lerMundo(k) || {};
        if (abrindo && salvo.prog && Number.isFinite(salvo.t)) xpOfflineNpc(salvo.prog, salvo.t, this.sim.nivelTetoNpc);
        contas.gravarMundo(k, { ...salvo, t: Date.now() });
      }
    } catch (e) { console.warn('npcsForaDoMundo:', e.message); }
  }

  // ---------- modo leve (André 2026-11-25, shared/leve.js) ----------
  // A página do celular fraco não recebe o mundo inteiro a cada passo: junta os avisos dela e, a cada LEVE.envio s, manda
  // uma foto pequena (fotoLeve). A mochila só vai quando muda; os lugares fixos (leveMapa), a cada minuto.
  enviarLeve(c, eventos) {
    const u = c.userData, j = this.sim.jogadores.get(c.sessionId); if (!j) return;
    const ev = (u.leveEv ||= []);
    for (const e of eventos) if ((e.para === c.sessionId || ((e.t === 'vila' || e.t === 'coleta' || e.t === 'nivel') && e.id === c.sessionId)) && LEVE_EVENTOS.has(e.t)) ev.push(this.sim.leveEvento(e));
    if (ev.length > 30) ev.splice(0, ev.length - 30);
    const fx = (u.leveFx ||= []); for (const e of eventos) { const f = this.sim.fxLeve(j, e); if (f) fx.push(f); } if (fx.length > 40) fx.splice(0, fx.length - 40); // efeitos da luta perto (fxLeve)
    u.leveT = (u.leveT || 0) + TICK; if (u.leveT < (j.leveJoy ? LEVE.envioJoy : LEVE.envio) && !ev.some((e) => e.t !== 'aviso')) return;
    u.leveT = 0;
    const m = { f: this.sim.fotoLeve(j), ev: ev.splice(0), ...(fx.length ? { fx: fx.splice(0) } : {}) };
    const mo = this.sim.mochilaLeve(j), moTxt = JSON.stringify(mo); if (moTxt !== u.leveMo) { u.leveMo = moTxt; m.mo = mo; }
    const pk = this.sim.packLeve(j), pkTxt = JSON.stringify(pk); if (pkTxt !== u.levePk) { u.levePk = pkTxt; m.pk = pk; } // packs e carrinho (PR 2)
    if (u.leveRc) { const rc = this.sim.leveReceitas(j), rcTxt = JSON.stringify(rc); if (rcTxt !== u.leveRcTxt) { u.leveRcTxt = rcTxt; m.rc = rc; } } // muda quando mochila ou lugar mudam
    if (u.leveMs && (u.leveMsT = (u.leveMsT || 0) + 1) % 2 === 0) { const ms = this.sim.leveMissoes(j), msTxt = JSON.stringify(ms); if (msTxt !== u.leveMsTxt) { u.leveMsTxt = msTxt; m.ms = ms; } } // a cada ~1 s
    if (u.leveCl && (u.leveClT = (u.leveClT || 0) + 1) % 2 === 0) { const ck = this.sim.claLeve(j), ckTxt = JSON.stringify(ck); if (ckTxt !== u.leveClTxt) { u.leveClTxt = ckTxt; m.ck = ck; } } // a cada ~1 s
    if (u.leveFz && (u.leveFzT = (u.leveFzT || 0) + 1) % 2 === 0) { const fz = this.sim.fazendaLeve(j), fzTxt = JSON.stringify(fz); if (fzTxt !== u.leveFzTxt) { u.leveFzTxt = fzTxt; m.fz = fz; } } // a cada ~1 s
    // o mundo de perto (cenaLeve): a cada ~3 s ou quando o herói muda de quadro; só vai se mudou
    if ((u.leveCnT = (u.leveCnT || 0) + 1) % 6 === 0 || Math.hypot(j.x - (u.leveCnX ?? 1e9), j.z - (u.leveCnZ ?? 1e9)) > 6) {
      u.leveCnX = j.x; u.leveCnZ = j.z; const cn = this.sim.cenaLeve(j), cnTxt = JSON.stringify(cn); if (cnTxt !== u.leveCnTxt) { u.leveCnTxt = cnTxt; m.cn = cn; }
    }
    if (Date.now() - (u.leveMapaT || 0) > 60e3) { u.leveMapaT = Date.now(); m.mapa = this.sim.leveMapa(j); }
    c.send('leve', m);
  }

  // ---------- painel do clã (página leve, André 2026-11-24) ----------
  // "quando eu deixasse ele aberto, os meus bots contariam como se eu estivesse online". A página entra na sala sem corpo
  // (sim.paineis): o mundo fica ligado e os recrutas dele ficam no mundo fazendo a ordem, com XP de verdade. Só manda
  // 'painel'; não recebe o mundo (tickDeVerdade). Quem decide tudo é o servidor: a sessão da conta (onAuth), só o próprio
  // clã, só as ordens do painel do jogo (painelFuncao), com limite de pedidos.
  entrarPainel(client, opcoes) {
    const conta = contas ? client.auth : null;
    if (!conta || conta.robo) { client.leave(4003); return; } // o robô de testes não segura o mundo ligado (revisão 2026-11-24)
    const u = (client.userData ||= {}); u.painel = true; u.sessao = typeof opcoes?.sessao === 'string' ? opcoes.sessao : '';
    for (const s of salas) for (const outro of s.clients) if (outro !== client && outro.auth?.id === conta.id && outro.userData?.painel) { (outro.userData ||= {}).substituido = true; outro.leave(4001); } // um painel por conta
    const k = 'c' + conta.id;
    this.sim.paineis.set(client.sessionId, k);
    // o mundo como numa entrada normal (entrarAmiga), sem o herói: os NPCs e os recrutas dos clãs de quem está fora
    for (const ctx of this.sim.amigosIa) {
      if (!ctx.amiga) {
        if (ctx.AMIGA.terreno || ctx.fazTarefasDef?.()) { const l = contas.loteDoDono(ctx.AMIGA.conta); if (l) this.sim.carregarLotes([l]); }
        if (!this.sim.npcSalvos?.has(ctx.AMIGA.id)) this.sim.carregarNpc(ctx.AMIGA.id, contas.lerMundo('npc:' + ctx.AMIGA.id));
      }
      ctx.amigaEntrar(client.sessionId, false);
    }
    this.sim.lerNpc ||= (id) => contas.lerMundo('npc:' + id);
    const antes = new Set(this.sim.recrutasNoMundo({ conta: k }).filter((x) => x.amiga).map((x) => x.AMIGA.id));
    // revisão 2026-11-24: quem está com o herói em outra sala fica de fora (senão o recruta ganhava corpo nas duas), e o
    // clã com a semana vencida sem pagar não trabalha pelo painel (a cobrança é no jogo, cobrarCla)
    const agora = Date.now(), lista = contas.clasDasContas().filter((o) => !heroiDe(o.conta) && !(o.conta === k && o.cla.sem <= agora));
    try { this.sim.entrarRecrutasSemLider(lista, client.sessionId); } catch (e) { console.warn('painel: recrutas sem líder:', e.message); }
    if (!heroiDe(k)) { // fora do jogo: o tempo fora de quem acabou de entrar vale (como no login) e para de contar
      const prog = contas.lerProgresso(conta.id);
      if (prog?.cla) {
        const novos = new Set(this.sim.recrutasNoMundo({ conta: k }).filter((x) => x.amiga && !antes.has(x.AMIGA.id)).map((x) => x.AMIGA.id));
        this.sim.painelEntrou(k, prog.cla, prog.nivel | 0, novos);
        contas.salvarProgresso(conta.id, prog);
      }
    }
    this.enviarPainel(client);
  }
  // o que a página mostra: do herói (se ele está no jogo, em qualquer sala) ou do clã gravado na conta
  enviarPainel(client, aviso = null) {
    const conta = client.auth, k = 'c' + conta.id, h = heroiDe(k);
    let info;
    if (h) info = h.s.sim.painelInfo(k, h.j.prog.cla, h.s.sim.racaDe(h.j), h.j);
    else { const prog = contas.lerProgresso(conta.id); if (prog?.cla) this.sim.clasFora?.set(k, this.sim.juntarContadores(prog.cla, this.sim.clasFora?.get(k))); /* o contador da ordem não volta ao do save */ info = this.sim.painelInfo(k, prog?.cla, prog?.raca, null, prog); }
    client.send('painel', { ...info, nome: conta.nome, ...(push ? { push: { pub: push.pub, on: push.temAviso(k) ? 1 : 0 } } : {}), ...(aviso ? { aviso } : {}) });
  }
  pedidoPainel(client, m) {
    if (!m || typeof m !== 'object' || !contas || !client.auth) return;
    const u = client.userData, agora = Date.now();
    if (m.acao === 'ver') {
      if (agora - (u.painelVer || 0) < PAINEL.verMs) return;
      u.painelVer = agora; return this.enviarPainel(client);
    }
    const kc = 'c' + client.auth.id;
    // avisos no celular: guarda (ou tira) a assinatura do navegador. Só serviços de push dos navegadores (server/push.js)
    if (m.acao === 'push') {
      if (agora - (u.painelPush || 0) < 2000 || !push) return; u.painelPush = agora;
      if (typeof m.sair === 'string') { push.sair(kc, m.sair.slice(0, 600)); return this.enviarPainel(client, 'Avisos desligados neste celular'); }
      return this.enviarPainel(client, push.assinar(kc, m.sub) ? 'Avisos ligados: o celular avisa quando um recruta cair ou algo vender no leilão' : 'Este navegador não aceita avisos');
    }
    // leilão (só olhar: comprar e anunciar continuam com o Otávio, no jogo). Os anúncios e os seus, sem a conta de ninguém
    if (m.acao === 'leilao') {
      if (agora - (u.painelLeilao || 0) < 1500) return; u.painelLeilao = agora;
      const tipo = typeof m.tipo === 'string' && TIPOS_LEILAO[m.tipo] ? m.tipo : undefined, ordem = ['barato', 'caro', 'novo'].includes(m.ordem) ? m.ordem : 'barato';
      const hv = heroiDe(kc), prog = hv ? hv.j.prog : contas.lerProgresso(client.auth.id); // Tomo na cor do jogo: pelas skills de quem olha
      const app = (a) => { const r = ehEquip(a.item.k) ? RARIDADES[a.item.r | 0] : null; return { ...anuncioParaApp(a), nome: nomeItem(a.item), ...(r ? { rar: r.nome, cor: '#' + r.cor.toString(16).padStart(6, '0') } : {}), ...(a.item.k === 'tomo' ? (() => { const e = estadoTomo(prog, a.item); return { cor: COR_TOMO[e], tomo: e }; })() : {}) }; };
      const texto = typeof m.texto === 'string' ? m.texto.slice(0, 24) : undefined; // parte do nome, sem acento nem maiúscula (semAcento)
      return client.send('painelLeilao', { lista: leilao.buscar({ tipo, ordem, texto }, kc).map(app), meus: leilao.meus(kc).map(app), tipos: TIPOS_LEILAO, agora });
    }
    if (m.acao === 'entregar' && typeof m.id === 'string' && m.id.length <= 20) { // Entregar no Baú (André 2026-11-26)
      if (agora - (u.painelOrdem || 0) < PAINEL.ordemMs) return; u.painelOrdem = agora;
      const k = 'c' + client.auth.id, h = heroiDe(k);
      if (h) { h.s.sim.cla(h.j.id, { acao: 'entregar', id: m.id }); return this.enviarPainel(client, 'Pedido enviado (você está no jogo)'); }
      const prog = contas.lerProgresso(client.auth.id);
      if (!prog?.cla) return this.enviarPainel(client, 'Você não tem clã');
      return this.enviarPainel(client, this.sim.painelEntregar(k, prog.cla, prog.raca, m.id));
    }
    if (m.acao === 'esvaziar' && typeof m.id === 'string' && m.id.length <= 20) { // Esvaziar bags (André 2026-11-26)
      if (agora - (u.painelOrdem || 0) < PAINEL.ordemMs) return; u.painelOrdem = agora;
      const k = 'c' + client.auth.id, h = heroiDe(k);
      if (h) { h.s.sim.cla(h.j.id, { acao: 'esvaziar', id: m.id }); return this.enviarPainel(client, 'Pedido enviado (você está no jogo)'); }
      const prog = contas.lerProgresso(client.auth.id);
      if (!prog?.cla) return this.enviarPainel(client, 'Você não tem clã');
      return this.enviarPainel(client, this.sim.painelEsvaziar(k, prog.cla, prog.raca, m.id));
    }
    if (m.acao !== 'funcao' || typeof m.id !== 'string' || m.id.length > 20) return;
    if (agora - (u.painelOrdem || 0) < PAINEL.ordemMs) return;
    u.painelOrdem = agora;
    const fn = m.fn && typeof m.fn === 'object' ? { k: String(m.fn.k || '').slice(0, 12), r: String(m.fn.r || '').slice(0, 12), p: String(m.fn.p || '').slice(0, 20), s: String(m.fn.s || '').slice(0, 16) } : null;
    const conta = client.auth, k = 'c' + conta.id, h = heroiDe(k);
    if (h) { h.s.sim.cla(h.j.id, { acao: 'funcao', id: m.id, fn }); return this.enviarPainel(client, 'Ordem dada (você está no jogo)'); } // o mesmo caminho do painel do jogo
    const prog = contas.lerProgresso(conta.id);
    if (!prog?.cla) return this.enviarPainel(client, 'Você não tem clã');
    const r = this.sim.painelFuncao(k, prog.cla, prog.raca, m.id, fn);
    if (r.ok) contas.salvarProgresso(conta.id, prog);
    this.enviarPainel(client, r.texto);
  }
  async sairPainel(client, consentiu) {
    if (!consentiu && !client.userData?.substituido) { // internet do celular caiu: segura 20 s, como o jogo
      try { await this.allowReconnection(client, PAINEL.volta); return; } catch { /* não voltou */ }
    }
    this.sim.paineis.delete(client.sessionId);
    const conta = client.auth, k = conta ? 'c' + conta.id : null;
    const outroPainel = k && [...salas].some((s) => [...s.sim.paineis.values()].includes(k));
    if (k && contas && !outroPainel && !heroiDe(k)) { const prog = contas.lerProgresso(conta.id); if (prog?.cla) { this.sim.painelSaiu(k, prog.cla); contas.salvarProgresso(conta.id, prog); } }
    for (const ctx of this.sim.amigosIa) ctx.amigaSair(client.sessionId); // ninguém mais na sala: todos saem (o tempo fora conta daqui)
    this.salvarProgressos();
  }

  // a espera de quem saiu: resolve se religou; desiste (reject) depois de min s e fora da luta, ou com a sala fechando.
  // min 0 = saiu por querer: não dá para religar na mesma sessão, só o corpo fica. _internalState 2 = sala fechando
  segurarNoMundo(client, min) {
    // para onde está: com o último toque no joystick valendo, o servidor seguia andando com ele sozinho para longe da luta
    const jj = this.sim.jogadores.get(client.sessionId); if (jj) jj.entrada = { mx: 0, mz: 0, correr: false };
    let desistir = null;
    const espera = min ? this.allowReconnection(client, 'manual') : new Promise((_, nao) => { desistir = nao; });
    if (desistir) espera.reject = desistir;
    const t0 = Date.now(), relogio = setInterval(() => {
      if (this._internalState !== 2 && (Date.now() - t0 < min * 1000 || this.sim.presoNaLuta(this.sim.jogadores.get(client.sessionId)))) return;
      espera.reject?.(new Error('acabou a espera'));
    }, 250);
    espera.then(() => clearInterval(relogio), () => clearInterval(relogio));
    return espera;
  }

  async onLeave(client, consentiu) {
    if (client.userData?.painel) return this.sairPainel(client, consentiu);
    // Celular perde conexão o tempo todo: segura o personagem por 20 s para o jogador voltar. Em luta ele fica no mundo,
    // apanhando, até passar ESTAMINA.sair s sem dar nem levar dano (André 2026-12-24), mesmo que tenha saído por querer
    if (!client.userData?.substituido && (!consentiu || this.sim.presoNaLuta(this.sim.jogadores.get(client.sessionId)))) {
      const espera = this.segurarNoMundo(client, consentiu ? 0 : 20);
      (this.esperas ||= new Map()).set(client.sessionId, espera); // a conta entrou de novo por outro caminho: onJoin desiste da espera
      try { await espera; this.esperas.delete(client.sessionId); this.voltouNaMesmaSessao(client); return; } catch { this.esperas.delete(client.sessionId); /* não voltou a tempo, ou foi trocado */ }
    }
    { const jj = this.sim.jogadores.get(client.sessionId); if (jj) this.sim.saiuComVeiculo(jj); } // dirigindo: o veículo fica onde ele parou
    { const jj = this.sim.jogadores.get(client.sessionId); if (jj && client.auth?.id != null && !client.userData?.substituido) { saidas.set(client.auth.id, ultimaNoticia(this.sim, jj)); montSaida.set(client.auth.id, infoSaida(this.sim, jj)); } } // queda: a hora da última notícia
    this.salvarProgressos(); // grava antes de tirar o herói do mundo
    { const jj = this.sim.jogadores.get(client.sessionId); if (jj) this.sim.sairRecrutas(jj); } // os recrutas do clã saem junto com o líder (shared/cla.js)
    for (const ctx of this.sim.amigosIa) ctx.amigaSair(client.sessionId); // NPCs: quem saiu deixa de ser acompanhado; o último da sala leva todos junto
    this.salvarProgressos();
    this.sim.removerJogador(client.sessionId);
    this.visao.esquecer(client.sessionId);
    this.contaDe?.delete(client.sessionId);
  }
}

// Times gravados (André 2026-11-30: "resetou o servidor... vou ter que refazer o time, chamar todos os jogadores"): os
// times com mais de um jogador vão para a tabela mundo ('times') a cada gravação; no boot, quem entra até TIME.ausencia s
// depois volta para o time gravado (shared/simulacao.js voltarAoTime). Os recrutas voltam pelo save do clã (m.time)
let timesBoot = null, timesUltimo = '';
function timesGravados() {
  if (!contas) return null;
  if (!timesBoot) { const v = contas.lerMundo('times'); timesBoot = Array.isArray(v) ? v : []; }
  return timesBoot;
}
function salvarTimes() {
  if (!contas) return;
  timesGravados(); // lê os do boot antes de gravar por cima
  const vivos = [...salas].flatMap((s) => s.sim.timesParaSalvar());
  const ja = new Set(vivos.flatMap((T) => T.membros));
  // os do boot que ninguém retomou ainda ficam gravados (outro reinício logo em seguida não perde)
  const lista = [...vivos, ...timesBoot.filter((T) => Date.now() - T.t < TIME.ausencia * 1000 && !T.membros.some((c) => ja.has(c)))];
  const txt = JSON.stringify(lista); if (txt === timesUltimo) return;
  timesUltimo = txt; contas.gravarMundo('times', lista);
}

// Corridas de dungeon gravadas (André 2026-12-25): o reinício do servidor no meio da dungeon não perde a corrida nem o passe;
// quem entra até TIME.ausencia s depois volta para dentro dela com o time (shared/corrida.js voltarACorrida)
let corridasBoot = null, corridasUltimo = '';
function corridasGravadas() {
  if (!contas) return null;
  if (!corridasBoot) { const v = contas.lerMundo('corridas'); corridasBoot = Array.isArray(v) ? v : []; corridasUltimo = JSON.stringify(corridasBoot); }
  return corridasBoot;
}
function salvarCorridas() {
  if (!contas) return;
  const agora = Date.now(), lista = [...salas].flatMap((s) => s.sim.corridasParaSalvar());
  lista.push(...corridasGravadas().filter((S) => S?.aus?.some((e) => e.ate > agora))); // as que ninguém retomou ainda
  const txt = JSON.stringify(lista); if (txt === corridasUltimo) return;
  corridasUltimo = txt; contas.gravarMundo('corridas', lista);
}

const app = express();
// Em produção o próprio servidor entrega o jogo (pasta client/dist depois do "npm run build")
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../client/dist');
app.use(express.static(dist));
// O jogo no GitHub Pages fala com este servidor de outro endereço: libera só as nossas páginas
app.use((req, res, next) => {
  const origem = req.headers.origin;
  if (origem && ORIGENS.some((r) => r.test(origem))) {
    res.set({ 'Access-Control-Allow-Origin': origem, 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST', Vary: 'Origin' });
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
// lentidões anotadas pelos apps (lentidao.gd): as últimas LENTIDAO_MAX na memória e num arquivo da pasta de dados
// 2026-11-15: 300 linhas (de todos os celulares) só cobriam um dia; para comparar com os dias em que estava liso,
// guarda mais (cada linha ~0,6 KB: 2000 linhas ~1,2 MB)
const LENTIDAO_MAX = 2000;
const LENTIDAO_ARQ = path.resolve(process.env.DADOS || 'dados', 'lentidao.jsonl');
// min..nos (2026-11-14): minutos de jogo, memória (MB), ms da placa/processador no último quadro, calor do Android
// (term 0-6, folga, bat °C) e nós na cena; dnos/dres = nós e recursos que entraram ou saíram no segundo ruim
const COMUM_CAMPOS = ['min', 'mem', 'vmem', 'livre', 'gpu', 'cpu', 'term', 'folga', 'bat', 'nos', 'auto', 'alto', 'hz'];
const LENTIDAO_CAMPOS = ['quando', 'fps', 'pior', 'relogio', 'escala', 'pedido', 'andou', 'andou_lobo', 'mov', 'bloq', 'corr', 'corr_m', 'foto_ms', 'ping', 'x', 'z', 'grafico', 'limite', 'paralelo', 'proc', 'cham', 'tri', 'obj', 'rumo', 'pip', ...COMUM_CAMPOS, 'dnos', 'dres', 'qms', 'q70', 'lenta',
  'rx', 'tx', // rx/tx (2026-12-09): KB que o app recebeu e mandou no segundo ruim
  'pausa', 'reenvio', 'idade', 'qfis', 'qnos', 'qfila', 'qpos', 'qfim', 'qdnos']; // qfis..qdnos (25/12): o pior quadro do segundo por pedaço (ms) e os nós que entraram nele (lentidao.gd _qseg_pior); reenvio/idade (23/12): registro que voltou a ser mandado depois de a linha cair (lentidao.gd _seguir_linha), idade em s; pausa (2026-12-09, FPS parte 22): 1 = um quadro desse segundo atravessou o app parado pelo Android (não é travada)
const lentidoes = [];
let lentidaoLinhas = 0; // linhas no arquivo desde a última reescrita (passou de 2x o máximo: reescreve só as últimas)
try { for (const l of fs.readFileSync(LENTIDAO_ARQ, 'utf8').trim().split('\n').slice(-LENTIDAO_MAX)) if (l) lentidoes.push(JSON.parse(l)); } catch { /* ainda não tem */ }
const ENTRADA_CAMPOS = ['ini', 'pronto', 'escolha', 'toque', 'conectado', 'foto', 'fila', 'aquecer', 'capa', 'grafico', 'toques', 'voltas', 'sala', 'sala_erro',
  'pso0', 'pso1', 'pip', 'vtex', 'vbuf', 'fundo', 'ws']; // toques/voltas/sala: ronda 2026-11-16 (Entrar que falha no 1º toque); pso/pip/vtex/vbuf: voltar do fundo (2026-11-17, retomada.gd)
const MENU_CAMPOS = ['abrir', 'quadro', 'quadro2', 'itens', 'limite', 'grafico', 'pip', 'espera'];
const RESUMO_CAMPOS = ['fps', 'pior', 'proc', 'lentas', 'q50', 'q70', 'lenta', 'x', 'z', 'grafico', 'limite', 'cham', 'tri', 'obj', 'proc_med',
  'alt', 'veic', 'veic_dir', ...COMUM_CAMPOS, // alt/veic/veic_dir (FPS 08/12): altura do chão por quadro, veículos no mundo e andando
  // rede do minuto (2026-12-09, picos de ping): KB/s recebidos e mandados, KB no segundo que mais chegou, ping (mediana,
  // pior, voltas) e o pior atraso a mais na subida e na descida (lentidao.gd _rede_resumo)
  'rx', 'tx', 'rx_max', 'ping_med', 'ping_max', 'ping_n', 'sub_max', 'des_max',
  'net', 'soltas', // 26/12: 1 = Wi-Fi, 2 = dados do celular, 0 = não deu para saber; e quantas vezes o app largou a conexão com a subida presa (rede.gd)
  'reenvio', 'idade', // 23/12: resumo mandado de novo depois de a linha cair (lentidao.gd _seguir_linha), idade em s
  // o quadro inteiro por pedaço (2026-12-09, FPS do Poco): µs médios por quadro da física, do _process dos nós, das
  // chamadas adiadas, do resto até o pedido de desenho e dali até o quadro seguinte; pt_tot = os scripts medidos por parte
  'sg_fis', 'sg_nos', 'sg_fila', 'sg_pos', 'sg_fim', 'pt_tot',
  // os outros nós com script somados (2026-12-09, FPS parte 21): mato, construção, HUD, efeitos... (os maiores em nos_pt)
  'pt_nos'];
// o que pesou no segundo ruim (lentidao.gd ev): {nome: [vezes, ms]}, no máximo 8 nomes curtos
function eventosLentidao(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const r = {};
  let n = 0;
  for (const [k, a] of Object.entries(v)) {
    if (++n > 8) break;
    if (typeof k === 'string' && k.length < 20 && Array.isArray(a) && a.length === 2 && Number.isFinite(a[0]) && Number.isFinite(a[1])) r[k] = [a[0], a[1]];
  }
  return Object.keys(r).length ? r : null;
}
// resumo de cada minuto (lentidao.gd _resumo): fica numa lista só dele, para não empurrar as travadas para fora
const RESUMO_MAX = 3000; // uma linha por minuto de jogo: ~50 horas
const RESUMO_ARQ = path.resolve(process.env.DADOS || 'dados', 'lentidao-resumo.jsonl');
const resumos = [];
let resumoLinhas = 0;
try { for (const l of fs.readFileSync(RESUMO_ARQ, 'utf8').trim().split('\n').slice(-RESUMO_MAX)) if (l) resumos.push(JSON.parse(l)); } catch { /* ainda não tem */ }
// de qual celular veio (lentidao.gd _aparelho): modelo do aparelho e código sorteado no app, sem nome nem conta
function aparelhoLentidao(e, r) {
  if (typeof e.ap === 'string' && e.ap.length <= 40) r.ap = e.ap;
  if (typeof e.inst === 'string' && /^[0-9a-f]{8}$/.test(e.inst)) r.inst = e.inst;
  // placa de vídeo e motor de desenho (vulkan / opengl3): qual celular caiu no OpenGL e qual placa dá problema
  if (typeof e.placa === 'string' && e.placa.length <= 40 && /^[\w .()+\-/]*$/.test(e.placa)) r.placa = e.placa;
  if (typeof e.drv === 'string' && /^[a-z0-9_]{1,16}$/.test(e.drv)) r.drv = e.drv;
  // pele rosa no Mali-G72 (2026-11-18): de onde o jogo leu as texturas (imagem_cpu.gd) e a cor média da pele
  if (e.img && typeof e.img === 'object' && !Array.isArray(e.img)) {
    const p = {};
    for (const k of ['arq', 'gpu', 'nulo']) if (Number.isFinite(e.img[k])) p[k] = e.img[k];
    if (Object.keys(p).length) r.img = p;
  }
  if (e.pele && typeof e.pele === 'object' && !Array.isArray(e.pele)) {
    const p = {};
    for (const [k, v] of Object.entries(e.pele).slice(0, 6)) if (/^[\w.\-:]{1,40}$/.test(k) && /^[0-9a-f]{6}$/.test(v)) p[k] = v;
    if (Object.keys(p).length) r.pele = p;
  }
  return r;
}
// Subida (André 2026-12-09: "vários picos de 700 a 800 de ping, coisa que não acontece normal"): o número do ping é o
// relógio do app; agora - ele = a diferença entre os dois relógios + o tempo da subida (celular -> servidor). O menor da
// conexão é a subida mais rápida; o que passa dele é atraso a mais na subida. A base sobe 0,1 ms por segundo (o relógio
// do celular pode andar um tiquinho mais devagar) e volta a descer na próxima subida rápida. Conexão nova, base nova.
function medirSubida(c, t) {
  const agora = Date.now(), u = (c.userData ||= {}), d = agora - t;
  if (u.subBase != null) u.subBase += (agora - u.subT) * 1e-4;
  u.subT = agora;
  if (!(u.subBase <= d)) u.subBase = d;
  return (u.subUlt = Math.round(d - u.subBase));
}
function guardarLentidao(c, e, sala) {
  if (!e || typeof e !== 'object') return;
  if (e.tipo === 'entrada') { // linha do tempo da entrada (ms desde que o app abriu), uma por abertura
    const r = { servidor: Date.now(), tipo: 'entrada' };
    for (const k of ENTRADA_CAMPOS) if (Number.isFinite(e[k])) r[k] = e[k];
    if (typeof e.versao === 'string' && e.versao.length < 16) r.versao = e.versao;
    if (typeof e.motivo === 'string' && /^[a-z_]{1,16}$/.test(e.motivo)) r.motivo = e.motivo; // por que voltou para a tela inicial
    // quanto cada parte da abertura levou (main.gd _passo, ms): só números, nomes curtos, no máximo 40
    if (e.partes && typeof e.partes === 'object' && !Array.isArray(e.partes)) {
      const p = {};
      for (const [k, v] of Object.entries(e.partes).slice(0, 40)) if (/^[a-z_:0-9]{1,24}$/.test(k) && Number.isFinite(v)) p[k] = Math.round(v);
      if (Object.keys(p).length) r.partes = p;
    }
    // voltar do segundo plano (retomada.gd, 2026-11-17): por que o Android fechou o app da última vez e as partes do
    // preparo dos efeitos (aquecer.gd tempos). Só números, mais a descrição curta do Android
    const numeros = (o, max) => {
      if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
      const p = {};
      for (const [k, v] of Object.entries(o).slice(0, max)) if (/^[a-z_0-9]{1,16}$/.test(k) && Number.isFinite(v)) p[k] = v;
      return Object.keys(p).length ? p : null;
    };
    const saida = numeros(e.saida, 8);
    if (saida) {
      if (typeof e.saida.desc === 'string') saida.desc = e.saida.desc.slice(0, 60).replace(/[^\w .,:;()=\-/]/g, '');
      r.saida = saida;
    }
    const aq = numeros(e.aq, 8);
    if (aq) r.aq = aq;
    return guardarLinha(aparelhoLentidao(e, r));
  }
  if (e.tipo === 'resumo') {
    const r = { servidor: Date.now(), tipo: 'resumo' };
    for (const k of RESUMO_CAMPOS) if (Number.isFinite(e[k])) r[k] = e[k];
    r.montado = e.montado === true;
    if (typeof e.versao === 'string' && e.versao.length < 16) r.versao = e.versao;
    // personagens desenhados (lentidao.gd _resumo): [NPCs à vista, outros corpos à vista, monstros perto, degrau corpos]
    if (Array.isArray(e.pers) && e.pers.length <= 6 && e.pers.every(Number.isFinite)) r.pers = e.pers.map((v) => Math.round(v));
    // µs médios por quadro de cada parte do main.gd (lentidao.gd _resumo, 2026-11-30): as 10 maiores
    if (e.partes && typeof e.partes === 'object' && !Array.isArray(e.partes)) {
      const pt = {};
      for (const [k, v] of Object.entries(e.partes).slice(0, 10)) if (/^[\w:.]{1,19}$/.test(k) && Number.isFinite(v)) pt[k] = Math.round(v);
      if (Object.keys(pt).length) r.partes = pt;
    }
    // µs médios por quadro dos outros nós com script (2026-12-09, FPS parte 21): os 10 maiores, como as partes
    if (e.nos_pt && typeof e.nos_pt === 'object' && !Array.isArray(e.nos_pt)) {
      const np = {};
      for (const [k, v] of Object.entries(e.nos_pt).slice(0, 10)) if (/^[\w:.]{1,19}$/.test(k) && Number.isFinite(v)) np[k] = Math.round(v);
      if (Object.keys(np).length) r.nos_pt = np;
    }
    // µs médios por quadro dos pedaços de dentro do "transporte" (2026-12-14, FPS parte 33, transporte.gd _pedaco):
    // veiculos (a volta pelos veículos) e gente (convés, banco, poses e packs nas costas)
    if (e.tr_pt && typeof e.tr_pt === 'object' && !Array.isArray(e.tr_pt)) {
      const tp = {};
      for (const [k, v] of Object.entries(e.tr_pt).slice(0, 4)) if (/^[\w:.]{1,19}$/.test(k) && Number.isFinite(v)) tp[k] = Math.round(v);
      if (Object.keys(tp).length) r.tr_pt = tp;
    }
    // µs médios por quadro dos pedaços da marca do alvo no chão (2026-12-24, main.gd m:marcar): fixo, lista,
    // lista_todos, duelo, arena, guerra, veic, marca
    if (e.ma_pt && typeof e.ma_pt === 'object' && !Array.isArray(e.ma_pt)) {
      const mp = {};
      for (const [k, v] of Object.entries(e.ma_pt).slice(0, 8)) if (/^[\w:.]{1,19}$/.test(k) && Number.isFinite(v)) mp[k] = Math.round(v);
      if (Object.keys(mp).length) r.ma_pt = mp;
    }
    aparelhoLentidao(e, r);
    resumos.push(r);
    if (resumos.length > RESUMO_MAX) resumos.splice(0, resumos.length - RESUMO_MAX);
    if (++resumoLinhas > 2 * RESUMO_MAX) {
      resumoLinhas = 0;
      fs.writeFile(RESUMO_ARQ, resumos.map((x) => JSON.stringify(x)).join('\n') + '\n', () => {});
    } else fs.appendFile(RESUMO_ARQ, JSON.stringify(r) + '\n', () => {});
    return;
  }
  if (e.tipo === 'menu') { // quanto um menu levou para abrir no app (lentidao.gd menu_aberto): ms de montar e dos 2 quadros seguintes
    const r = { servidor: Date.now(), tipo: 'menu' };
    for (const k of MENU_CAMPOS) if (Number.isFinite(e[k])) r[k] = e[k];
    if (typeof e.aba === 'string' && e.aba.length < 16) r.aba = e.aba;
    if (typeof e.versao === 'string' && e.versao.length < 16) r.versao = e.versao;
    return guardarLinha(aparelhoLentidao(e, r));
  }
  const r = { servidor: Date.now(), tickPico: Math.round(carga.picoPing), posGap: c.userData?.gapJan ?? null, subida: c.userData?.subUlt ?? null, relogioSrv: sala?.relogio != null ? +sala.relogio.toFixed(3) : null };
  for (const k of LENTIDAO_CAMPOS) if (Number.isFinite(e[k])) r[k] = e[k];
  r.montado = e.montado === true;
  for (const k of ['ev', 'ev0']) {
    const v = eventosLentidao(e[k]);
    if (v) r[k] = v;
  }
  // quadro lento (lentidao.gd parte): {parte: ms} do pior quadro do segundo
  if (e.qev && typeof e.qev === 'object' && !Array.isArray(e.qev)) {
    const q = {};
    for (const [k, v] of Object.entries(e.qev).slice(0, 8)) if (typeof k === 'string' && k.length < 20 && Number.isFinite(v)) q[k] = v;
    if (Object.keys(q).length) r.qev = q;
  }
  if (typeof e.versao === 'string' && e.versao.length < 16) r.versao = e.versao;
  guardarLinha(aparelhoLentidao(e, r));
}
function guardarLinha(r) {
  lentidoes.push(r);
  if (lentidoes.length > LENTIDAO_MAX) lentidoes.splice(0, lentidoes.length - LENTIDAO_MAX);
  if (++lentidaoLinhas > 2 * LENTIDAO_MAX) {
    lentidaoLinhas = 0;
    fs.writeFile(LENTIDAO_ARQ, lentidoes.map((x) => JSON.stringify(x)).join('\n') + '\n', () => {});
  } else fs.appendFile(LENTIDAO_ARQ, JSON.stringify(r) + '\n', () => {});
}
// ?inst=código (ou ?ap=modelo) mostra só as de um celular (até as últimas LENTIDAO_MAX); sem filtro, as últimas 100.
// Segurança 2026-11-19 (Presidente): aberta, só os números gerais (sem o código do aparelho nem a posição x/z, e sem o
// filtro por código); o detalhe só com o crachá OIDC da ronda e dos robôs (diagVale), como em /npcs/conversas.json
// sem crachá também sai o que junto vira impressão digital de um celular raro (placa, motor, cor da pele medida) e a hora
// exata (vai arredondada para a hora cheia); revisão independente 2026-11-19
const SEM_CRACHA = new Set(['inst', 'x', 'z', 'placa', 'drv', 'pele']);
const geral = (x) => { const r = Object.fromEntries(Object.entries(x).filter(([k]) => !SEM_CRACHA.has(k))); if (Number.isFinite(r.servidor)) r.servidor = Math.floor(r.servidor / 3600e3) * 3600e3; return r; };
async function diagVale(req) {
  if (!sessaoDe(req) && !req.query.teste) return false;
  try { return await roboConfere({ cracha: sessaoDe(req), teste: req.query.teste }, [CONVERSAS_WORKFLOW, ROBO_WORKFLOW, ROBO_CELULAR, ROBO_REAL]); } catch { return false; }
}
const doCelular = (lista, q, n, cracha) => {
  const inst = cracha && typeof q.inst === 'string' ? q.inst : '', ap = cracha && typeof q.ap === 'string' ? q.ap : ''; // filtros só com crachá
  const f = lista.filter((x) => (!inst || x.inst === inst) && (!ap || x.ap === ap)).slice(inst || ap ? -lista.length : -n);
  return cracha ? f : f.map(geral);
};
app.get('/lentidao', async (req, res) => res.json(doCelular(lentidoes, req.query, 100, await diagVale(req))));
app.get('/lentidao/resumo', async (req, res) => res.json(doCelular(resumos, req.query, 200, await diagVale(req))));
// quais celulares mandaram: modelo, código, quantas linhas e a última versão (sem crachá: por modelo, sem o código)
app.get('/lentidao/celulares', async (req, res) => {
  const cracha = await diagVale(req), m = {};
  for (const x of [...lentidoes, ...resumos]) {
    if (!x.inst) continue;
    const k = cracha ? x.inst : x.ap || '?';
    const c = (m[k] ||= cracha ? { inst: x.inst, ap: x.ap, linhas: 0, versao: x.versao, ultima: 0 } : { ap: x.ap, linhas: 0, versao: x.versao, ultima: 0 });
    c.linhas++;
    if (x.placa) c.placa = x.placa;
    if (x.drv) c.drv = x.drv;
    if (x.servidor > c.ultima) { c.ultima = x.servidor; c.versao = x.versao; }
  }
  res.json(Object.values(m).sort((a, b) => b.ultima - a.ultima).map((c) => (cracha ? c : { ap: c.ap, linhas: c.linhas, versao: c.versao })));
});

// carga (André 2026-11-11, ping alto): quanto o servidor gasta por passo (de 50 ms), quanto tempo está ligado e quantos jogam
// relogio (2026-11-13, "slow motion" no lobo): segundos do jogo no servidor por segundo de verdade desde a última leitura.
// Abaixo de 1, o servidor anda devagar (passos atrasando) e a folga de velocidade do herói enche mais devagar que ele corre.
// Segurança 2026-11-19 (Presidente): ler /saude não zera mais nada (antes qualquer um apagava o pico lendo a página). Os
// números valem para a janela de SAUDE_JANELA ms: a cada janela o servidor guarda a que acabou e começa outra; a página
// mostra a última janela fechada junto com a atual (pico = o maior; contagens = a soma).
const SAUDE_JANELA = 60e3;
const relogioSrv = { sim: null, t: 0 };
let saudeAnterior = { pico: 0, silencioMs: 0, engasgos: 0, correcoes: 0, relogio: null };
// carga do dia (André 2026-11-24, server/carga-dia.js): bots em jogo x passo x memória, uma leitura por minuto e uma
// amostra a cada CARGA_DIA.amostraMin min, guardadas em dados/carga.jsonl (CARGA_DIA.guardaH h; reinício não apaga)
const CARGA_ARQ = path.resolve(process.env.DADOS || 'dados', 'carga.jsonl');
const cargaDia = []; let cargaAmostra = {};
try { for (const l of fs.readFileSync(CARGA_ARQ, 'utf8').trim().split('\n').slice(-CARGA_DIA_MAX)) if (l) cargaDia.push(JSON.parse(l)); } catch { /* ainda não tem */ }
function guardarCarga(a) {
  cargaDia.push(a); if (cargaDia.length > CARGA_DIA_MAX) cargaDia.splice(0, cargaDia.length - CARGA_DIA_MAX);
  fs.writeFile(CARGA_ARQ, cargaDia.map((x) => JSON.stringify(x)).join('\n') + '\n', () => {});
}
setInterval(() => {
  let correcoes = 0; for (const s of salas) { correcoes += s.sim.correcoes || 0; s.sim.correcoes = 0; }
  const s0 = [...salas][0], agoraR = Date.now(); let relogio = null;
  if (s0) { if (relogioSrv.sim != null && agoraR > relogioSrv.t) relogio = +((s0.sim.tempo - relogioSrv.sim) / ((agoraR - relogioSrv.t) / 1000)).toFixed(3); relogioSrv.sim = s0.sim.tempo; relogioSrv.t = agoraR; }
  else relogioSrv.sim = null;
  let bots = 0, jogadores = 0; for (const s of salas) { jogadores += s.clients.length; for (const j of s.sim.jogadores.values()) if (j.bot) bots++; }
  juntarLeitura(cargaAmostra, { bots, jogadores, passoMs: carga.ms, picoMs: carga.pico, memMb: Math.round(process.memoryUsage().rss / 1048576), orcamentoMs: TICK * 1000 });
  if (cargaAmostra.n >= CARGA_DIA.amostraMin) { const a = fecharAmostra(cargaAmostra, agoraR), p = partes.fecharAmostra(); cargaAmostra = {}; if (a) { if (p) a.partes = p; guardarCarga(a); } } // partes: o passo por parte nesses 10 min
  partes.fecharMinuto();
  saudeAnterior = { pico: carga.pico, silencioMs: carga.silencioMs, engasgos: carga.engasgos, correcoes, relogio };
  carga.pico = 0; carga.silencioMs = 0; carga.engasgos = 0;
}, SAUDE_JANELA).unref();
// resumo das últimas CARGA_DIA.mostraH h (ronda das 9h): só números do servidor, nada de jogador. orcamentoMs = um passo
app.get('/saude/dia', (_req, res) => {
  const agora = Date.now();
  res.json({ ...resumoDia(cargaDia, agora), orcamentoMs: TICK * 1000, amostraMin: CARGA_DIA.amostraMin, lista: cargaDia.filter((c) => c.t >= agora - CARGA_DIA.mostraH * 3600e3) });
});
// Teste dos gêmeos (André 2026-11-27, ferramentas/robo-leve/gemeos.mjs): o mesmo herói jogado pelo modo leve e pelo
// caminho do jogo, num servidor local de teste. Só existe com ROBO_TESTE (a máquina de quem testa; a Oracle não tem):
// o robô lê aqui o estado dos heróis e os eventos de cada um para comparar os dois. Nada muda no jogo.
const GEMEOS = !!process.env.ROBO_TESTE, gemeosEv = []; let gemeosSeq = 0;
function guardarGemeos(sala, eventos) {
  const t = sala.sim.tempo;
  // golpe de herói sai sem 'de' (só o alvo): quem bateu neste passo é o herói com bateuEm nesse alvo agora
  const quem = (e) => { for (const j of sala.sim.jogadores.values()) if (!j.bot && j.bateuEm?.id === e.alvo && j.bateuEm.t === t) return j.id; return undefined; };
  for (const e0 of eventos) if (['dano', 'cura', 'aviso', 'drop', 'nivel', 'vila', 'veiculo', 'leveRota', 'dash', 'esquiva', 'totem'].includes(e0.t)) { const e = e0.t === 'dano' && e0.de === undefined ? { ...e0, de: quem(e0) } : e0; gemeosEv.push({ s: ++gemeosSeq, tempo: t, ...e }); if (gemeosEv.length > 4000) gemeosEv.shift(); }
}
app.get('/teste/gemeos', (req, res) => {
  if (!GEMEOS || req.query.teste !== process.env.ROBO_TESTE) return res.status(404).end();
  const desde = Number(req.query.desde) || 0, jogadores = [];
  let tempo = 0, inimigos = [];
  for (const s of salas) {
    tempo = s.sim.tempo;
    for (const j of s.sim.jogadores.values()) {
      if (j.bot) continue;
      const p = j.prog || {};
      jogadores.push({ id: j.id, nome: j.nome, leve: !!j.leve, x: j.x, y: j.y, z: j.z, ry: j.ry, vida: j.vida, vidaMax: j.vidaMax, mana: j.mana, manaMax: j.manaMax, morto: !!j.morto, montado: j.montado || null, veiculo: j.veiculo || null, modo: j.modo, vila: j.vila ? { ...j.vila } : null, combateAte: j.combateAte, cds: { ...j.cds }, st: j.st, leveRota: j.leveRota ? { fim: j.leveRota.pontos?.[j.leveRota.pontos.length - 1], nome: j.leveRota.nome, alvo: j.leveRota.alvo ?? null } : null, prog: { nivel: p.nivel, xp: p.xp, ouro: p.ouro, mochila: p.mochila, equip: p.equip, barras: p.barras, atr: p.atr, vilaAte: p.vilaAte } });
    }
    inimigos = s.sim.inimigos.filter((e) => !e.morto && jogadores.some((j) => Math.hypot(e.x - j.x, e.z - j.z) < 60)).map((e) => ({ id: e.id, v: e.v, nome: e.nome, nivel: e.nivel, x: e.x, z: e.z, vida: e.vida, vidaMax: e.vidaMax, treino: !!e.treino }));
  }
  res.json({ tempo, jogadores, inimigos, eventos: gemeosEv.filter((e) => e.s > desde) });
});
app.get('/saude', (_req, res) => {
  let jogadores = 0, agora = 0; for (const s of salas) { jogadores += s.clients.length; agora += s.sim.correcoes || 0; }
  const A = saudeAnterior;
  // correcoes = "corrigir" mandados (rollback), silencioMaxMs = maior tempo sem posição de um celular, engasgos = silêncios
  // de mais de 1 s; todos da última janela fechada mais a atual (1 a 2 min)
  let bots = 0; for (const s of salas) for (const j of s.sim.jogadores.values()) if (j.bot) bots++; // mundo sempre ligado (MUNDO_SEMPRE): os bots no mundo, com ou sem gente
  // árvores plantadas no mundo (André 2026-12-23, pergunta do limite): todas e as de fora dos terrenos
  let arvores = 0, arvoresNoLimite = 0; for (const s of salas) { arvores += s.sim.plantadas?.size || 0; arvoresNoLimite += s.sim.plantadasNasAreas?.() || 0; }
  res.json({ ok: true, contas: !!contas, ligadoMin: Math.round(process.uptime() / 60), salas: salas.size, jogadores, bots, arvores, arvoresNoLimite, tickMs: +carga.ms.toFixed(2), tickPicoMs: +Math.max(carga.pico, A.pico).toFixed(1), memMb: Math.round(process.memoryUsage().rss / 1048576), correcoes: A.correcoes + agora, silencioMaxMs: Math.max(carga.silencioMs, A.silencioMs), engasgos: A.engasgos + carga.engasgos, relogio: A.relogio, janelaS: SAUDE_JANELA / 1000, reserva: reserva.estado, medidor: medidor.saude(), partes: partes.ultimoMin }); // medidor: só quantas contas são medidas; partes: o passo por parte no último minuto fechado (server/partes-passo.js)
});
// Reinício com aviso na tela (André 2026-11-12): faixa "o servidor reinicia em 1 minuto" e depois a contagem grande de
// REINICIO.contagem s (godot-prototipo/reinicio.gd). O servidor manda {t:'reinicio', s} a cada 10 s (quem entra no meio também vê)
// e no começo da contagem; o celular conta sozinho entre um e outro. No fim grava o progresso de todos e sai (o systemd liga de novo).
// Com ninguém online, sai na hora. Serve ao servidor novo do merge (server/atualizar.js) e ao reinício programado.
let reiniciando = null;
const alguemOnline = () => [...salas].some((s) => s.clients.some((c) => !c.auth?.robo)); // o robô de testes não segura o reinício
function reiniciarComAviso(motivo, segundos = REINICIO.aviso) {
  if (reiniciando) return reiniciando;
  reiniciando = new Promise((pronto) => {
    const fim = Date.now() + (alguemOnline() ? segundos * 1000 : 0);
    const sair = () => {
      for (const s of salas) { try { for (const j of s.sim.jogadores.values()) if (!j.bot) s.sim.marcarTimeRecrutas?.(j); s.salvarProgressos(); } catch (e) { console.error('reinício: gravar falhou', e); } } // marcar: quem está no time volta com ele (m.time)
      try { medidor.salvar(); } catch { /* o medidor grava a cada minuto e a cada nível */ }
      salvarAlarmes(true);
      console.log(`Reiniciando (${motivo}) depois de ${Math.round(process.uptime() / 60)} min ligado.`);
      pronto();
      setTimeout(() => process.exit(0), 1500);
    };
    let ultimo = Infinity;
    const passo = () => {
      const falta = Math.ceil((fim - Date.now()) / 1000);
      if (falta <= 0) return sair();
      // a cada 10 s, e no começo da contagem grande
      if (falta <= ultimo - 10 || (falta <= REINICIO.contagem && ultimo > REINICIO.contagem)) {
        ultimo = falta;
        for (const s of salas) s.sim.evento({ t: 'reinicio', s: falta });
      }
      setTimeout(passo, 250);
    };
    passo();
  });
  return reiniciando;
}

// Na Oracle: chave pública em /chave-do-servidor e atualização pelo pacote trancado (server/atualizar.js)
const naOracle = ligarAtualizacaoTrancada(app, path.dirname(fileURLToPath(import.meta.url)), async () => { await prepararMundo(); await reiniciarComAviso('servidor novo'); }); // o mundo da versão nova fica pronto antes do aviso: a queda dura só o tempo de ligar

// Reinício programado (REINICIO em shared/dados.js): só na máquina instalada, FIXO às 05h e 14h de Brasília. Avisa no
// chat geral, depois a faixa na tela com a contagem, grava todo mundo e sai; o systemd (Restart=always) liga de novo. Com a
// sala vazia, reinicia sem aviso. Antes, pergunta ao atualizador se saiu servidor novo nos últimos minutos: se houver, ele instala e
// esse já é o reinício (um só). Atualização NÃO espera este horário: instala na hora, até 5 min depois de publicada (server/atualizar.js). REINICIO_TESTE=N (minutos): reinicia N minutos depois de ligar (teste local).
if (naOracle || process.env.REINICIO_TESTE) {
  const teste = Number(process.env.REINICIO_TESTE) || 0;
  const alvo = teste ? Date.now() + teste * 60e3 : proximoReinicio(Date.now(), REINICIO.horarios);
  console.log(`Próximo reinício programado: ${new Date(alvo).toISOString()}`);
  const avisados = new Set();
  setInterval(async () => {
    const falta = (alvo - Date.now()) / 1000, alguem = alguemOnline();
    for (const min of REINICIO.avisos) if (alguem && falta <= min * 60 && falta > 0 && !avisados.has(min)) {
      avisados.add(min);
      const sala = [...salas][0];
      sala?.sim.anunciar(`O servidor vai reiniciar em ${min} minuto${min > 1 ? 's' : ''} para ficar mais leve. Seu progresso fica salvo; é só entrar de novo.`);
    }
    if (falta <= REINICIO.aviso && !avisados.has('fim')) {
      avisados.add('fim');
      try { await naOracle?.conferir?.({ doReinicio: true }); } catch { /* sem pacote: só reinicia */ }
      reiniciarComAviso('programado', Math.max(0, Math.round((alvo - Date.now()) / 1000)));
    }
  }, 5000);
}

// ---------- conta (login com Google) ----------
app.use('/conta', (_req, res, next) => (contas ? next() : res.status(404).json({ erro: 'contas desligadas' })), express.json({ limit: '8kb' }));
const sessaoDe = (req) => (req.headers.authorization || '').replace(/^Bearer /, '');
app.post('/conta/entrar', async (req, res) => {
  const modo = ['criar', 'entrar'].includes(req.body?.modo) ? req.body.modo : undefined;
  try { res.json(await contas.entrar(req.body?.credencial, modo)); }
  catch (e) {
    if (e.semConta) return res.status(404).json({ erro: 'Essa conta Google ainda não tem personagem.', semConta: true });
    console.warn('Login recusado:', e.message); res.status(401).json({ erro: 'Não foi possível confirmar a conta Google.' }); }
});
app.get('/conta/eu', (req, res) => {
  const conta = contas.porSessao(sessaoDe(req));
  conta ? res.json({ conta }) : res.status(401).json({ erro: 'login' });
});
// o app vai voltar sozinho depois de uma queda (André 2026-11-13): antes pergunta se a conta já está jogando em outro
// aparelho. Se está, não entra (entrar derrubaria o outro): mostra "Sua conta entrou em outro aparelho"
app.get('/conta/ligada', (req, res) => {
  const s = sessaoDe(req), conta = contas.porSessao(s);
  conta ? res.json({ ligada: contaLigadaEmOutro(conta.id, s) }) : res.status(401).json({ erro: 'login' });
});
// A subida presa (André 2026-12-26: "o ping tá horrível, desconecta direto"). O app largou a conexão que travou, mas o servidor
// ainda não viu a queda (o adeus dele ficou preso na mesma fila) e, sem ver, não deixa religar: o herói entrava de novo do
// zero. Aqui o app avisa por uma conexão nova: o servidor corta o socket velho dessa mesma sessão e aparelho, a queda corre
// como outra qualquer (20 s de espera, luta, dungeon) e o religar volta com o mesmo herói. ok = já dá para religar
app.post('/conta/soltar', async (req, res) => {
  const s = sessaoDe(req), conta = contas.porSessao(s), id = req.body?.id;
  if (!conta) return res.status(401).json({ erro: 'login' });
  if (typeof id !== 'string' || id.length > 20) return res.status(400).json({ erro: 'id' });
  for (const sala of salas) {
    const c = sala.clients.find((x) => x.sessionId === id && x.auth?.id === conta.id && x.userData?.sessao === s && !x.userData?.painel && !x.userData?.substituido);
    if (c) try { c.ref.terminate(); } catch { /* já estava fechando */ }
    for (let i = 0; c && i < 40 && !sala.esperas?.has(id); i++) await new Promise((r) => setTimeout(r, 25));
    if (sala.esperas?.has(id)) return res.json({ ok: true });
  }
  res.json({ ok: false });
});
app.post('/conta/sair', (req, res) => { contas.sair(sessaoDe(req)); res.json({ ok: true }); });
// Ligar o app (APK) à conta: o app abre o site com ?vincular=CODIGO; quem fez login no site manda o código aqui
// e o app busca a sessão nova pelo mesmo código (vale 5 minutos e só uma vez). A senha do Google nunca passa pelo app.
const vinculos = new Map(); // codigo -> { sessao, ate }
const CODIGO = /^[A-Za-z0-9]{16,64}$/;
const limparVinculos = () => { const agora = Date.now(); for (const [k, v] of vinculos) if (v.ate < agora) vinculos.delete(k); };
app.post('/conta/vincular', (req, res) => {
  const conta = contas.porSessao(sessaoDe(req));
  if (!conta) return res.status(401).json({ erro: 'login' });
  const codigo = String(req.body?.codigo || '');
  if (!CODIGO.test(codigo)) return res.status(400).json({ erro: 'código inválido' });
  limparVinculos();
  if (vinculos.size > 500) return res.status(503).json({ erro: 'tente de novo' });
  vinculos.set(codigo, { sessao: contas.novaSessaoPara(conta.id), ate: Date.now() + 5 * 60 * 1000 });
  res.json({ ok: true });
});
app.get('/conta/vinculo/:codigo', (req, res) => {
  limparVinculos();
  const v = vinculos.get(String(req.params.codigo));
  if (!v) return res.status(404).json({ erro: 'ainda não' });
  vinculos.delete(String(req.params.codigo));
  res.json({ sessao: v.sessao });
});
// Apaga a conta de vez (personagem, build e sessões). Quem estiver jogando com ela sai da sala.
app.post('/conta/apagar', (req, res) => {
  const conta = contas.porSessao(sessaoDe(req));
  if (!conta) return res.status(401).json({ erro: 'login' });
  contas.apagar(conta.id);
  for (const sala of salas) for (const c of sala.clients) if (c.auth?.id === conta.id) { (c.userData ||= {}).substituido = true; c.leave(4002); }
  console.log(`Conta apagada: ${conta.id}`);
  res.json({ ok: true });
});

// ---------- robô de testes (ferramentas/robo/robo.mjs, André 2026-11-14) ----------
// Quem pode ser o robô: só o workflow .github/workflows/robo.yml deste repositório, na main. O GitHub assina um crachá
// (OIDC) para aquele workflow e aqui a assinatura é conferida com as chaves públicas do GitHub: nenhuma senha ou segredo
// fica guardado em lugar nenhum. ROBO_TESTE (só na máquina de quem testa, nunca na Oracle) troca o crachá por um texto.
const chavesGithub = createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'));
const ROBO_REPO = 'rcandrerc/rpg-realista', ROBO_WORKFLOW = `${ROBO_REPO}/.github/workflows/robo.yml@refs/heads/main`;
// o robô 2 (o app como no Poco X7, robo-celular.yml) só manda relatório: não pega sessão (a conta é do robô 1)
const ROBO_CELULAR = `${ROBO_REPO}/.github/workflows/robo-celular.yml@refs/heads/main`;
// celulares de verdade (Firebase Test Lab, robo-celular-real.yml): conta própria por celular, 'robo:celular1'..5 (o robô 1 segue jogando)
const ROBO_REAL = `${ROBO_REPO}/.github/workflows/robo-celular-real.yml@refs/heads/main`;
// o robô mago (2026-11-28): só o robo-mago.yml da main entra na conta 'robo:mago', e ele só entra nela (pede { mago: 1 })
const ROBO_MAGO_WF = `${ROBO_REPO}/.github/workflows/robo-mago.yml@refs/heads/main`;
async function roboConfere(body, workflows = [ROBO_WORKFLOW]) {
  if (process.env.ROBO_TESTE && body?.teste === process.env.ROBO_TESTE) return true;
  const { payload } = await jwtVerify(String(body?.cracha || ''), chavesGithub, { issuer: 'https://token.actions.githubusercontent.com', audience: 'age-of-embers-robo' });
  // o nome no GitHub é 'Rpg-realista' (maiúscula): a conferência não liga para maiúscula
  return String(payload.repository).toLowerCase() === ROBO_REPO && workflows.includes(String(payload.job_workflow_ref).toLowerCase());
}
// Segurança 2026-11-19 (Presidente): a trava de 5 s é por conta de robô (antes era uma só para todos: os 50 robôs do teste
// de carga não entravam).
// carga (QA, teste dos 50 robôs): o robo.yml pede { carga: 1..ROBO_CARGA } e cada robô tem conta própria ('robo:carga7')
// Sem trava na porta (revisão independente 2026-11-19: uma trava global deixava qualquer um barrar o robô mandando lixo,
// e atrás do proxy todos têm o mesmo endereço): conferir o crachá custa ~50 µs e as chaves do GitHub ficam guardadas
// (busca nova no máximo a cada 30 s). Crachá certo nunca espera por culpa de outro.
const ROBO_CARGA = 50;
const roboT = new Map(); // conta do robô -> hora do último login (antes um número só, para todos)
app.post('/conta/robo', async (req, res) => {
  const agora = Date.now();
  try {
    let R = null;
    if (req.body?.mago) { if (await roboConfere(req.body, [ROBO_MAGO_WF])) R = ROBO_MAGO; }
    else if (await roboConfere(req.body)) { const k = req.body?.carga | 0; R = k >= 1 && k <= ROBO_CARGA ? roboCarga(k) : ROBO; }
    else if (await roboConfere(req.body, [ROBO_REAL])) R = roboCel(Math.min(5, Math.max(1, req.body?.n | 0)));
    if (!R) return res.status(401).json({ erro: 'não é o robô' });
    if (agora - (roboT.get(R.google) || 0) < 5000) return res.status(429).json({ erro: 'devagar' });
    roboT.set(R.google, agora);
    return res.json(contas.entrarRobo(R));
  } catch (e) { console.warn('robô recusado:', e.message); res.status(401).json({ erro: 'crachá do robô inválido' }); }
});
// relatórios: o robô manda o turno de tempos em tempos (o mesmo turno é trocado pelo mais novo); ficam os últimos ROBO_MAX
const ROBO_MAX = 120, ROBO_ARQ = path.resolve(process.env.DADOS || 'dados', 'robo.jsonl');
const roboTurnos = [];
try { for (const l of fs.readFileSync(ROBO_ARQ, 'utf8').trim().split('\n').slice(-ROBO_MAX)) if (l) roboTurnos.push(JSON.parse(l)); } catch { /* ainda não tem */ }
app.post('/robo/relatorio', express.json({ limit: '64kb' }), async (req, res) => {
  const conta = contas?.porSessao(sessaoDe(req));
  // robô 1 manda com a sessão dele; o robô 2 manda com o crachá OIDC do GitHub no lugar da sessão
  let vale = !!conta?.robo;
  if (!vale && sessaoDe(req).split('.').length === 3) { try { vale = await roboConfere({ cracha: sessaoDe(req) }, [ROBO_WORKFLOW, ROBO_CELULAR, ROBO_REAL]); } catch { vale = false; } }
  if (!vale) return res.status(401).json({ erro: 'só o robô' });
  const r = req.body;
  if (!r || typeof r !== 'object' || typeof r.turno !== 'string' || r.turno.length > 40) return res.status(400).json({ erro: 'relatório inválido' });
  r.recebido = Date.now();
  const i = roboTurnos.findIndex((x) => x.turno === r.turno);
  // celulares de verdade da mesma rodada mandam o mesmo turno, um aparelho cada: junta os aparelhos num cartão só
  if (i >= 0 && r.fisico && roboTurnos[i].fisico) {
    const a = roboTurnos[i];
    r.modos = { ...(a.modos || {}), ...(r.modos || {}) };
    r.problemas = [...(a.problemas || []), ...(r.problemas || [])].slice(-40);
    r.inicio = Math.min(a.inicio || r.inicio, r.inicio || a.inicio);
  }
  if (i >= 0) roboTurnos[i] = r; else roboTurnos.push(r);
  if (roboTurnos.length > ROBO_MAX) roboTurnos.splice(0, roboTurnos.length - ROBO_MAX);
  fs.writeFile(ROBO_ARQ, roboTurnos.map((x) => JSON.stringify(x)).join('\n') + '\n', () => {});
  res.json({ ok: true });
});
// Livro-caixa da economia (André 2026-11-16, shared/economia.js): o ouro que entra e sai por fonte, faixa de nível e dia,
// de todas as salas juntas. Grava a cada minuto (o servidor reinicia com as atualizações) e guarda CAIXA.dias dias.
const CAIXA_ARQ = path.resolve(process.env.DADOS || 'dados', 'economia.json');
let livroCaixa = {}, caixaSujo = false;
try { livroCaixa = JSON.parse(fs.readFileSync(CAIXA_ARQ, 'utf8')) || {}; } catch { /* ainda não tem */ }
setInterval(() => {
  if (!caixaSujo) return;
  caixaSujo = false;
  const dias = Object.keys(livroCaixa).sort();
  for (const d of dias.slice(0, Math.max(0, dias.length - CAIXA.dias))) delete livroCaixa[d];
  fs.writeFile(CAIXA_ARQ, JSON.stringify(livroCaixa), () => {});
}, 60e3).unref();
app.get('/economia.json', (_req, res) => res.json(resumoCaixa(livroCaixa)));
app.get('/economia', (_req, res) => res.type('html').send(paginaEconomia(resumoCaixa(livroCaixa))));
function paginaEconomia(r) {
  const n = (x) => (x == null ? '–' : Number(x).toLocaleString('pt-BR'));
  const lista = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} ${n(v)}`).join(' · ') || '–';
  const dias = Object.keys(r).sort().reverse().map((dia) => Object.entries(r[dia]).map(([quem, F]) => `<h2>${esc(dia)} · ${quem === 'robo' ? 'robô' : 'jogadores'}</h2>
<table><tr><th>Nível</th><th>Jogadores</th><th>Horas</th><th>Abates/h</th><th>Entrou/h</th><th>Saiu/h</th><th>Guardado médio</th><th>De onde veio</th><th>Para onde foi</th></tr>
${Object.entries(F).sort((a, b) => parseInt(a[0]) - parseInt(b[0])).map(([fx, f]) => `<tr><td>${esc(fx)}</td><td>${f.jogadores}</td><td>${f.horas}</td><td>${n(f.abatesHora)}</td><td>${n(f.entrouHora)}</td><td>${n(f.saiuHora)}</td><td>${n(f.guardadoMedio)}</td><td>${lista(f.entradas)}</td><td>${lista(f.saidas)}</td></tr>`).join('\n')}</table>`).join('')).join('');
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Economia</title>
<style>body{font:14px system-ui;margin:16px;background:#14110e;color:#eee}table{border-collapse:collapse;width:100%;margin-bottom:18px}td,th{border:1px solid #444;padding:4px 6px;text-align:left;vertical-align:top}th{background:#2a241d}h2{font-size:16px;margin:18px 0 6px}</style>
<h1>Livro-caixa do ouro</h1><p>Ouro que entrou e saiu por faixa de nível, por dia (horário de Brasília). Sem nome de jogador.</p>${dias || '<p>Ainda sem dados.</p>'}</html>`;
}
// NPCs com IA (André 2026-11-16: "relatórios de Dário e de Cecília" na ronda diária): o que cada um fez hoje, só números
// do jogo (nível, ouro, missão, minutos de caça e de missão). Nada de conversa, memória ou de quem é amigo deles.
// evolucao (André 2026-11-17): cada nível, missão entregue, queda, etapa travada, reforço e evolução, com a hora.
// Segurança 2026-11-19 (Presidente): a posição (x, z), morto, preso, a missão e o diário de evolução (que tem a etapa e a
// hora da morte) só com o crachá da ronda (diagVale): com a guerra, saber onde a Geada está vira vantagem. Sem crachá,
// só os números do dia.
app.get('/npcs.json', async (req, res) => {
  const cracha = await diagVale(req);
  const dia = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10), vivos = new Map();
  for (const s of salas) for (const ctx of s.sim.amigosIa) if (ctx.amiga) vivos.set(ctx.AMIGA.id, { a: ctx.amiga, ctx });
  const l = [];
  // a Geada (Kira, Rufo e Lis) também (plano de lançamento, 2026-11-19: "evoluem como a Cecília e entram no relatório das 10h")
  for (const D of [...AMIGOS_VIRTUAIS, ...RIVAIS]) {
    const v = vivos.get(D.id);
    let d = v?.a;
    if (!d && contas) try { d = contas.lerMundo('npc:' + D.id) || (D.terreno ? contas.loteDoDono(D.conta)?.dados?.amiga : null); } catch { d = null; } // save na tabela mundo desde 22/11; terreno de reserva
    if (!d) { l.push({ nome: D.nome, id: D.id, salvo: false }); continue; }
    const p = d.prog || {};
    l.push({ nome: D.nome, id: D.id, ...(D.raca ? { raca: D.raca } : {}), noMundo: !!v, nivel: p.nivel | 0, ouro: p.ouro | 0,
      cacaMinHoje: d.grind?.dia === dia ? Math.round((d.grind.seg || 0) / 60) : 0, missaoMinHoje: d.missaoDia?.dia === dia ? Math.round((d.missaoDia.seg || 0) / 60) : 0,
      salvoHa: d.t ? Math.round((Date.now() - d.t) / 60000) : null,
      // leilão (André 2026-11-21: "se eu pedir um relatório, vou conseguir saber de cada personagem"): jeito, meta e poupança
      leilao: { jeito: { ...LEILAO_BOT.jeitos.padrao, ...(LEILAO_BOT.jeitos[D.id] || {}) }, meta: (d.leilao || d.leilaoBot)?.meta || null, poupado: (d.leilao || d.leilaoBot)?.poupado | 0, negocios: Array.isArray((d.leilao || d.leilaoBot)?.log) ? (d.leilao || d.leilaoBot).log.slice(-12) : [] },
      ...(cracha ? { evolucao: Array.isArray(d.evolucao) ? d.evolucao.slice(-40) : [] } : {}), ...(v && cracha ? { x: Math.round(v.a.x), z: Math.round(v.a.z), morto: !!v.a.morto, preso: !!v.a.ia?.viagem?.bloqueio } : {}) });
  }
  // os recrutas dos clãs dos jogadores (André 2026-11-24: "3 sim"): nível, caça e missão de hoje, função, se está devendo,
  // no mundo, morto ou preso. Só com o crachá da ronda (posição e clã de jogador não ficam públicos).
  // moral e mochila (André 2026-11-27, relatório "dos recrutas"): a moral de agora (0 a 100, a mesma conta do menu do clã,
  // só lê) e a mochila: lugares ocupados/total e quantos de cada item. Só leitura, nada muda no jogo.
  let recrutas;
  if (cracha && contas) try {
    const vivosR = new Map(), lideres = new Map();
    for (const s of salas) {
      for (const ctx of s.sim.amigosIa) if (ctx.amiga && ctx.AMIGA.recruta && !ctx.AMIGA.clanpc) vivosR.set(ctx.AMIGA.id, ctx);
      for (const j of s.sim.jogadores.values()) if (!j.bot && j.conta) lideres.set(j.conta, j);
    }
    const eq = (e) => Object.fromEntries(Object.entries(e || {}).filter(([, it]) => it?.k).map(([s2, it]) => [s2, { k: it.k, r: it.r | 0, ...(it.e ? { e: it.e } : {}) }]));
    const moch = (l) => { if (!Array.isArray(l)) return null; const itens = {}; for (const o of l) if (o?.k) itens[o.k] = (itens[o.k] | 0) + (o.n || 1); return { lug: [l.filter(Boolean).length, l.length], itens }; };
    recrutas = contas.clasDasContas().map((K) => {
      const j = lideres.get(K.conta), c = j?.prog?.cla || K.cla;
      return { cla: c.n, nv: c.nv || 1, cofre: c.cofre | 0, online: !!j, lider: { nivel: j ? j.prog.nivel | 0 : K.nivel, ouro: j ? j.prog.ouro | 0 : K.ouro, equip: eq(j ? j.prog.equip : K.equip) },
        membros: (c.m || []).map((m) => {
          const ctx = vivosR.get(m.id), a = ctx?.amiga || contas.lerMundo('npc:' + m.id);
          return { nome: m.nome, nv: a?.prog ? a.prog.nivel | 0 : m.nv | 0, funcao: m.fn?.k || 'livre', ...(m.fn?.r ? { recurso: m.fn.r } : {}), ...(m.dev ? { devendo: m.dev } : {}),
            noMundo: !!ctx, cacaMinHoje: a?.grind?.dia === dia ? Math.round((a.grind.seg || 0) / 60) : 0, missaoMinHoje: a?.missaoDia?.dia === dia ? Math.round((a.missaoDia.seg || 0) / 60) : 0,
            salvoHa: a?.t ? Math.round((Date.now() - a.t) / 60000) : null, moral: Math.round(moralAgora(m, c.vis)), mochila: moch(a?.prog?.mochila),
            ...(ctx ? { x: Math.round(ctx.amiga.x), z: Math.round(ctx.amiga.z), morto: !!ctx.amiga.morto, preso: !!ctx.amiga.ia?.viagem?.bloqueio } : {}) };
        }) };
    });
  } catch (e) { recrutas = { erro: e.message }; }
  // jogadores (André 2026-11-28): o medidor de grind, nível a nível (server/medidor.js), só com o crachá
  // clãs bot (André 2026-12-01: "mapeie os geadas"): o que cada líder e membro está fazendo agora, só com o crachá
  let clasNpc; if (cracha) try { clasNpc = [...salas].map((s2) => s2.sim).find((s2) => s2.clasNpc)?.retratoClasNpc?.() || null; } catch (e) { clasNpc = { erro: e.message }; }
  // a cidade de cada clã bot antes do recolhimento de 24/12 (server/recolher-cidades.js), por tipo: o que se perdeu na mudança? (André 25/12)
  if (Array.isArray(clasNpc) && contas) try {
    const antes = contas.lerMundo('bases_cla_antes_recolher') || {}, porTipo = (l) => { const o = {}; for (const p of l || []) o[p.t] = (o[p.t] | 0) + 1; return o; };
    for (const K of clasNpc) { const B = antes['n' + K.id]; if (B && K.cidade) K.cidade.antes = { nv: B.nv, c: B.c || null, pr: porTipo(B.cidade?.pr), guardados: porTipo(B.cidade?.gd) }; }
  } catch { /* sem a cópia: só o de agora */ }
  // teleportes de bot (André 2026-12-02: "toda vez que um NPC ou bot for teleportado, fica registrado", no relatório das 9h):
  // hoje e ontem, por bot, por motivo e os pontos que mais travam (shared/regra-bot.js). Só com o crachá (tem posição)
  // alarmes "travou sem avisar" e os bugs reportados no jogo (André 2026-12-09, server/alarmes.js): só com o crachá
  let alarmesDia, bugs; if (cracha) { try { alarmesDia = alarmes.relatorio(); } catch (e) { alarmesDia = { erro: e.message }; } try { bugs = alarmes.bugsRelatorio(); } catch (e) { bugs = { erro: e.message }; } }
  let diario24h; if (cracha) try { diario24h = diarioBots.relatorio(Date.now(), [...salas].map((s2) => s2.sim).filter(Boolean)); } catch (e) { diario24h = { erro: e.message }; }
  let keingeam; if (cracha) try { keingeam = keinSala?.sim.retratoKeingeam?.() || null; } catch (e) { keingeam = { erro: e.message }; } // o progresso do clã e da cidade dele, sem conversa (André 25/12)
  res.json({ dia, npcs: l, ...(recrutas ? { recrutas } : {}), ...(cracha ? { jogadores: medidor.relatorio(), clasNpc, teleportes: relatorioTeleportes(), keingeam, diario24h, alarmes: alarmesDia, bugs } : {}) });
});
// Cópia cifrada das contas para fora da máquina (plano v3, frente 2; desenho aprovado pelo Presidente 19/11). Só o
// workflow contas-copia.yml da main deste repositório (crachá OIDC do GitHub: repositório, ramo main e nome do workflow
// conferidos) e no máximo uma vez por hora. O servidor cifra com a chave PÚBLICA (server/copia-contas.js): nem quem
// baixa vê o banco aberto. Sem a variável ROBO_TESTE de atalho: aqui só vale o crachá de verdade. A cópia sai sem as
// chaves de IA e sem sessões, assinada com a chave Ed25519 do servidor, e é feita num processo filho (revisão da frente 3).
limparSobrasCopia();
const COPIA_CAMINHO = '/.github/workflows/contas-copia.yml@refs/heads/main';
let copiaT = 0;
app.get('/contas/copia-cifrada', async (req, res) => {
  let vale = false;
  try {
    const { payload } = await jwtVerify(sessaoDe(req), chavesGithub, { issuer: 'https://token.actions.githubusercontent.com', audience: 'age-of-embers-robo' });
    const ref = String(payload.job_workflow_ref), i = ref.indexOf('/.github/');
    // o dono/nome do repositório não liga para maiúscula (o GitHub manda 'Rpg-realista'); o caminho do workflow, sim
    vale = String(payload.repository).toLowerCase() === ROBO_REPO && payload.ref === 'refs/heads/main' && i > 0 && ref.slice(0, i).toLowerCase() === ROBO_REPO && ref.slice(i) === COPIA_CAMINHO;
  } catch { vale = false; }
  if (!vale) return res.status(401).json({ erro: 'só o workflow da cópia' });
  if (!contas) return res.status(503).json({ erro: 'sem contas' });
  if (!CHAVE_COPIA.trim()) return res.status(503).json({ erro: 'sem chave da cópia' });
  if (Date.now() - copiaT < 3600e3) return res.status(429).json({ erro: 'uma por hora' });
  copiaT = Date.now();
  try {
    const { arquivo, apagar } = await gerarCopia({ banco: path.join(contas.pasta, 'contas.db'), pastaDados: contas.pasta });
    res.set('Content-Type', 'application/x-tar').set('Cache-Control', 'no-store');
    res.sendFile(arquivo, (e) => { apagar(); if (e) { copiaT = 0; console.error('Falha ao mandar a cópia cifrada:', e.message); } });
  } catch (e) { copiaT = 0; console.error('Falha na cópia cifrada:', e.message); res.status(500).json({ erro: 'falhou' }); } // falhou: pode tentar de novo
});
// Cópia do MUNDO para o servidor de teste dos robôs (André 2026-12-09: "um outro bot, um servidor à parte... tudo
// igualzinho"): o .github/workflows/robo-cenarios.yml liga, numa máquina do GitHub, uma cópia do jogo de hoje (clãs,
// bases, níveis, reputação, recrutas, baús) e os robôs jogam corridas inteiras lá, com os bots de verdade. Só aquele
// workflow da main (crachá OIDC, como a cópia acima), no máximo uma vez por hora. Ele manda uma chave pública RSA nova
// a cada rodada (a privada nasce e morre na máquina dele); a cópia sai cifrada com ela e SEM nada de pessoa: e-mail,
// conta Google, chave de IA, sessões, avisos do celular e conversas com a Cecília/Dário (server/copia-contas.js, teste).
const MUNDO_TESTE_CAMINHO = '/.github/workflows/robo-cenarios.yml@refs/heads/main';
let mundoTesteT = 0;
app.post('/teste/copia-mundo', express.json({ limit: '8kb' }), async (req, res) => {
  let vale = false;
  try {
    const { payload } = await jwtVerify(sessaoDe(req), chavesGithub, { issuer: 'https://token.actions.githubusercontent.com', audience: 'age-of-embers-robo' });
    const ref = String(payload.job_workflow_ref), i = ref.indexOf('/.github/');
    vale = String(payload.repository).toLowerCase() === ROBO_REPO && payload.ref === 'refs/heads/main' && i > 0 && ref.slice(0, i).toLowerCase() === ROBO_REPO && ref.slice(i) === MUNDO_TESTE_CAMINHO;
  } catch { vale = false; }
  if (!vale) return res.status(401).json({ erro: 'só o workflow dos robôs de cenário' });
  if (!contas) return res.status(503).json({ erro: 'sem contas' });
  let pub = '';
  try { const k = crypto.createPublicKey(String(req.body?.pub || '')); if (k.asymmetricKeyType !== 'rsa' || k.asymmetricKeyDetails.modulusLength < 3072 || k.asymmetricKeyDetails.publicExponent !== 65537n) throw new Error('fraca'); pub = k.export({ type: 'spki', format: 'pem' }); } catch { return res.status(400).json({ erro: 'chave pública RSA (3072+) inválida' }); }
  if (Date.now() - mundoTesteT < 3600e3) return res.status(429).json({ erro: 'uma por hora' });
  mundoTesteT = Date.now();
  try {
    const { arquivo, apagar } = await gerarCopia({ banco: path.join(contas.pasta, 'contas.db'), pastaDados: contas.pasta, chavePublica: pub, teste: true });
    res.set('Content-Type', 'application/x-tar').set('Cache-Control', 'no-store');
    res.sendFile(arquivo, (e) => { apagar(); if (e) { mundoTesteT = 0; console.error('Falha ao mandar a cópia do mundo de teste:', e.message); } });
  } catch (e) { mundoTesteT = 0; console.error('Falha na cópia do mundo de teste:', e.message); res.status(500).json({ erro: 'falhou' }); }
});
// A pública Ed25519 que assina as cópias (o voltar-contas.sh confere com ela; fixe-a em ferramentas/servidor/).
app.get('/contas/copia-assinatura.pub.pem', (_req, res) => {
  if (!contas) return res.status(503).json({ erro: 'sem contas' });
  const k = chaveAssinaturaCopia(contas.pasta, false); // só mostra; quem cria é a 1ª cópia
  if (!k) return res.status(404).json({ erro: 'ainda sem cópia' });
  res.type('text/plain').send(k.pub);
});

// Conversas da Cecília e do Dário para a ronda diária (André 2026-11-17: "a mesma coisa que você faz com os erros do jogo,
// fazer com o chat dela"). São conversas de jogadores: só o workflow cecilia-conversas.yml (crachá OIDC do GitHub, na main)
// lê, e ele cifra tudo com a chave pública de quem pediu antes de guardar. Nada de chave de IA de ninguém.
const CONVERSAS_WORKFLOW = `${ROBO_REPO}/.github/workflows/cecilia-conversas.yml@refs/heads/main`;
app.get('/npcs/conversas.json', async (req, res) => {
  let vale = false;
  try { vale = await roboConfere({ cracha: sessaoDe(req), teste: req.query.teste }, [CONVERSAS_WORKFLOW]); } catch { vale = false; }
  if (!vale) return res.status(401).json({ erro: 'só a ronda' });
  const vivos = new Map(), l = [];
  for (const s of salas) for (const ctx of s.sim.amigosIa) if (ctx.amiga) vivos.set(ctx.AMIGA.id, ctx.amiga);
  for (const D of AMIGOS_VIRTUAIS) {
    let d = vivos.get(D.id);
    const vivo = !!d;
    if (!d && contas) try { d = contas.lerMundo('npc:' + D.id) || (D.terreno ? contas.loteDoDono(D.conta)?.dados?.amiga : null); } catch { d = null; } // save na tabela mundo desde 22/11; terreno de reserva
    if (!d) { l.push({ nome: D.nome, id: D.id, salvo: false }); continue; }
    const conversas = { ...(d.conversasSalvas || d.conversas || {}) };
    for (const [k, c] of Object.entries(d.ia?.conversas || {})) if (Array.isArray(c) && c.length) conversas[k] = c.map((m) => ({ de: m.de, texto: String(m.texto).slice(0, 300), ...(m.nome ? { nome: m.nome } : {}) }));
    l.push({ nome: D.nome, id: D.id, noMundo: vivo, conversas, registro: d.registro || {}, fatos: d.fatos || {}, memorias: d.memorias || {} }); // registro: o dia inteiro (André 2026-11-18)
  }
  // Keingeam (André 24/12: "mapeamento das nossas conversas"): o que ouviu, a regra que bateu e o que respondeu
  let keingeam = null; try { const cs = keinSala?.sim.kein?.cab.s; if (cs) keingeam = { chat: cs.chat || [], diario: cs.log.slice(-200) }; } catch (e) { keingeam = { erro: e.message }; }
  res.json({ t: Date.now(), npcs: l, keingeam });
});
app.get('/robo.json', (req, res) => res.json(roboTurnos.slice(-(Number(req.query.n) || 20))));
app.get('/robo', (_req, res) => res.type('html').send(paginaRobo(roboTurnos.slice(-30).reverse())));
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function paginaRobo(lista) {
  const hora = (ms) => (ms ? new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-');
  const n = (v, u = '') => (v == null ? '-' : `${v}${u}`);
  const celular = (r) => { // robô 2: o app de verdade como no Poco X7 (ferramentas/robo/celular.gd)
    const probs = (r.problemas || []).slice(0, 15).map((x) => `<li>${esc(x)}</li>`).join('');
    const modos = Object.entries(r.modos || {}).map(([nome, M]) => `<h3>${esc(nome)} · ${esc(M.placa)}</h3>
${M.missoes ? `<p><b>Jogo</b> nível ${n(M.missoes.nivel_de)} → ${n(M.missoes.nivel_ate)} · ${n(M.missoes.toques)} toques na tela</p>` : ''}
<p><b>FPS</b> ${n(M.fps)} · <b>Travadas</b> ${n(M.travadas?.acima100)} acima de 100 ms, ${n(M.travadas?.acima250)} acima de 250 ms, ${n(M.travadas?.acima1000)} acima de 1 s · <b>Memória</b> ${n(M.mem_max, ' MB')}</p>
<ul>${Object.entries(M.trechos || {}).map(([t, T]) => `<li><b>${esc(t)}</b>: ${n(T.fps)} FPS, quadro ${n(T.p50, ' ms')} (5% piores ${n(T.p95, ' ms')}, pior ${n(T.pior, ' ms')}), scripts ${n(T.proc, ' ms')}, ${n(T.cham)} chamadas, ${n(T.tri)} mil triângulos</li>`).join('')}</ul>`).join('');
    const real = r.real ? `<p><b>Celulares de verdade (Alta, últimos minutos)</b>: ${n(r.real.fps)} FPS, scripts ${n(r.real.proc, ' ms')}, placa ${n(r.real.gpu, ' ms')}, pior quadro ${n(r.real.pior, ' ms')}</p>` : '';
    return `<section><h2>📱 ${r.fisico ? 'Celular de verdade (Firebase Test Lab)' : 'Robô 2 (app como no Poco X7)'} · ${hora(r.inicio)} até ${hora(r.ultimo)}</h2>${modos}${real}
${r.fisico ? '' : '<p style="opacity:.75">Sem placa de vídeo de celular: "sem tela" mede o processador; o Vulkan por software desenha bem mais devagar que o celular.</p>'}
${probs ? `<h3>Achados</h3><ul>${probs}</ul>` : '<p>Nenhum problema achado.</p>'}</section>`;
  };
  const cartao = (r) => {
    if (r.tipo === 'celular') return celular(r);
    const p = r.ping || {}, s = r.servidor || {};
    const probs = (r.problemas || []).slice(0, 15).map((x) => `<li>${esc(x)}</li>`).join('');
    return `<section><h2>${r.ativo ? '🟢 Jogando' : '⚪ Terminou'} · ${hora(r.inicio)} até ${hora(r.ultimo)}</h2>
<p><b>Nível</b> ${n(r.nivel?.de)} → ${n(r.nivel?.ate)}</p>
<p><b>Ping</b> médio ${n(p.p50, ' ms')} · pior 5% ${n(p.p95, ' ms')} · pior ${n(p.max, ' ms')} · <b>Quedas</b> ${n(r.quedas)} (reinícios do servidor ${n(r.reinicios)})</p>
<p><b>Servidor</b> passo ${n(s.tickMs, ' ms')}, pico ${n(s.tickPicoMs, ' ms')}, memória ${n(s.memMb, ' MB')} · <b>Fotos atrasadas</b> ${n(r.fotos?.atrasadas)} (pior ${n(r.fotos?.pior, ' ms')}) · <b>Correções de posição</b> ${n(r.correcoes)}</p>
<p><b>Mortes</b> ${n(r.mortes)} · <b>Monstros</b> ${n(r.abates)} · <b>Coletas</b> ${n(r.coletas)} · <b>Resposta das ações</b> ${n(r.resposta?.p50, ' ms')} (pior ${n(r.resposta?.max, ' ms')})</p>
${probs ? `<h3>Achados</h3><ul>${probs}</ul>` : '<p>Nenhum problema achado.</p>'}</section>`;
  };
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Robô de testes</title>
<style>body{font:15px system-ui,sans-serif;background:#16130f;color:#eee4d2;margin:0;padding:16px;max-width:760px}h1{font-size:20px}h2{font-size:16px;margin:0 0 6px}h3{font-size:14px;margin:8px 0 2px}section{background:#241f18;border:1px solid #4a3d2c;border-radius:10px;padding:12px;margin:12px 0}p{margin:4px 0}ul{margin:4px 0;padding-left:20px}b{color:#f0b35a}</style>
<h1>Robô de testes · Age of Embers</h1><p>Robô 1: turnos de até 6 h jogando no servidor de verdade. Robô 2 (📱): o app de verdade como no Poco X7. Horário de Brasília.</p>
${lista.length ? lista.map(cartao).join('') : '<p>O robô ainda não jogou.</p>'}</html>`;
}

// rede de segurança (auditoria 2026-11-13): promessa rejeitada sem dono só registra; erro solto grava todo mundo antes de sair
// (o systemd sobe de novo). Antes, os dois derrubavam o processo sem gravar: até 15 s de progresso perdidos.
process.on('unhandledRejection', (e) => console.error('promessa sem catch:', e));
process.on('uncaughtException', (e) => {
  console.error('erro solto, gravando e saindo:', e);
  for (const s of salas) { try { s.salvarProgressos(); } catch (e2) { console.error('gravar falhou', e2); } }
  try { medidor.salvar(); } catch { /* o medidor grava a cada minuto e a cada nível */ }
  salvarAlarmes(true);
  process.exit(1);
});
const servidor = http.createServer(app);
const gameServer = new Server({ transport: new WebSocketTransport({ server: servidor, pingInterval: 5000, pingMaxRetries: 4 }) });
gameServer.define('clareira', SalaClareira);
// ---------- porta de entrada das salas (revisão de segurança 2026-11-19) ----------
// O Colyseus só confere o login quando o socket liga (onAuth da sala). Antes disso qualquer um, sem conta, abria sala vazia
// (POST /matchmake/create, ~27 ms de CPU e 45 s viva cada uma: dava para travar o jogo de todos), guardava lugar nas salas
// de verdade e via a lista delas. Agora: só joinOrCreate (o que o app e o site usam) e reconnect (volta da queda);
// joinOrCreate só com sessão válida e no máximo MATCH.porConta pedidos por conta a cada MATCH.janela ms; sem lista de salas.
const MATCH = { porConta: 20, janela: 60000, corpoMax: 8192 }; // 20 por minuto: sobra para o app tentar de novo na internet ruim
const pedidosSala = new Map(); // conta -> horas (ms) dos últimos joinOrCreate
const ctrl = colyseus.matchMaker.controller;
ctrl.exposedMethods = ['joinOrCreate', 'reconnect'];
ctrl.getAvailableRooms = async () => [];
const chamarOriginal = ctrl.invokeMethod.bind(ctrl);
ctrl.invokeMethod = async (metodo, sala, opcoes = {}, auth) => {
  if (contas && metodo === 'joinOrCreate') {
    const conta = contas.porSessao(opcoes?.sessao);
    if (!conta) throw new ServerError(401, 'login');
    const agora = Date.now(), l = (pedidosSala.get(conta.id) || []).filter((t) => agora - t < MATCH.janela);
    if (l.length >= MATCH.porConta) throw new ServerError(429, 'muitas tentativas, espere um pouco');
    l.push(agora); pedidosSala.set(conta.id, l);
    if (pedidosSala.size > 5000) for (const [k, v] of pedidosSala) if (!v.some((t) => agora - t < MATCH.janela)) pedidosSala.delete(k);
  }
  return chamarOriginal(metodo, sala, opcoes, auth);
};
gameServer.listen(PORTA).then(() => {
  // corpo do pedido de sala: o Colyseus junta tudo sem limite (dava para mandar GB e acabar a memória)
  servidor.prependListener('request', (req) => {
    if (!String(req.url).includes('/matchmake')) return; // o mesmo teste que o Colyseus usa para pegar o pedido
    if (Number(req.headers['content-length'] || 0) > MATCH.corpoMax) { req.destroy(); return; }
    let n = 0; req.on('data', (c) => { n += c.length; if (n > MATCH.corpoMax) req.destroy(); });
  });
  console.log(`Servidor do RPG no ar: http://localhost:${PORTA}`); vigiarReserva(); mundoLigou();
  // o mundo sempre ligado (MUNDO_SEMPRE): a sala abre já, sem ninguém, e não fecha mais; quem entra cai nela (joinOrCreate)
  if (MUNDO_SEMPRE.ligado && contas) colyseus.matchMaker.createRoom('clareira', { mundoSempre: true }).then(() => { const s = [...salas].find((x) => x.mundoSempre); s?.ligarMundoSempre(); }).catch((e) => console.error('mundo sempre: a sala não abriu', e));
});
