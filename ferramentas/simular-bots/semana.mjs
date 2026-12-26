// Simulador fechado dos clãs bot (André 2026-12-02: "pega esses clãs todos... todos no nível 1, com o clã começando, como se o
// servidor tivesse começado hoje, e faz uma simulação de 1 semana... num tempo rápido"). Roda o código de verdade do servidor
// (shared/) numa Simulacao só desta máquina, com o relógio falso andando junto com o passo: nada toca o servidor de produção.
// Mundo sempre ligado (MUNDO_SEMPRE), ninguém online; cada clã bot começa só com o líder no Nv 1, peças Comuns, sem recruta
// (os fixos Cecília, Lia, Kira, Rufo e Lis ficam fora) e contrata sozinho.
// Uso: node ferramentas/simular-bots/semana.mjs [dias=7] [dt=0.05]   (SEMENTE=n troca a sorte; SAIDA=arquivo.json grava tudo;
// KEIN=1 põe o Keingeam no mundo e anota a guerra, os packs, as árvores e os alarmes: medidas.mjs; DTK=passo com ele jogando)
// SALVA=arquivo.gz guarda o mundo no fim de cada dia; CONTINUA=arquivo.gz segue dele (salvo.mjs), com a mesma conta de dias
import '../testes/_relogio-fixo.mjs';
import { relogio } from '../testes/_relogio-fixo.mjs';
import { writeFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, TOTENS, Leilao } from '../../shared/index.js';
import * as D from '../../shared/dados.js';
import { relatorioTeleportes, teleportesParaSalvar, carregarTeleportes } from '../../shared/regra-bot.js';
import { lerSalvo, gravador, abrir } from './salvo.mjs';
const { medidas } = process.env.KEIN === '1' ? await import('./medidas.mjs') : {};

const DIAS = Number(process.argv[2] || 7), DT = Number(process.argv[3] || 0.05), AMOSTRA = 30; // amostra a cada 30 s de jogo
const BRT = 3 * 3600e3, inicioDia = (t) => Math.floor((t - BRT) / 864e5) * 864e5 + BRT; // meia-noite de Brasília
const W = process.env.CONTINUA ? lerSalvo(process.env.CONTINUA) : null, X = W?.extra || null;
relogio.andar((W ? W.agora : inicioDia(relogio.agora()) + 864e5) - relogio.agora()); // começa à meia-noite (moral do dia cheia)
const T0 = X?.T0 ?? relogio.agora();

// só os líderes, do zero
const SO = process.env.CLAS ? process.env.CLAS.split(',') : null; // CLAS=geada,chama: só esses clãs no mundo (um processo por clã = mais rápido)
const LIDERES = CLAS_NPC.map((C) => C.lider), ATIVOS = CLAS_NPC.filter((C) => !SO || SO.includes(C.id)).map((C) => C.lider);
for (const C of CLAS_NPC) { C.membros = [C.lider]; delete C.inicio; }
// com NIVEL o clã já nasce completo, no Nv máximo (líder + 4 recrutas veteranos até 5 níveis abaixo dele), como o Presas do
// Inverno de sempre (CLAS_NPC inicio): a dungeon é do clã inteiro (CORRIDA.grupoMax 5)
// NIVEL=gael:25,dario:30,...: o líder começa nesse nível (sem NIVEL, Nv 1), com o equipamento da faixa (Comum até o 24, Raro até
// o 49, Épico do 50 em diante); os recrutas ele contrata sozinho, como sempre (André 2026-12-22: simulado de 10 dias com as
// dungeons dos clãs e a raid do boss de mundo, que pedem Nv 18 e Nv 28)
const NIVEL = Object.fromEntries((process.env.NIVEL || '').trim().split(',').filter(Boolean).map((t) => { const [id, n] = t.split(':'); return [id, Number(n)]; }));
const raridadeDoNivel = (n) => (n >= 50 ? 2 : n >= 25 ? 1 : 0);
for (const C of CLAS_NPC) { const n = NIVEL[C.lider]; if (n) C.inicio = { nv: D.CLA.max, recrutas: D.CLA.recrutas, tier: 'veterano', nivel: [Math.max(1, n - 5), n], r: raridadeDoNivel(n) }; }
for (const k of Object.keys(D)) { const A = D[k]; if (A && typeof A === 'object' && LIDERES.includes(A.id) && 'nivelInicial' in A) { const n = NIVEL[A.id] || 1; A.nivelInicial = n; if (A.justa) A.justa = { ...A.justa, raridade: raridadeDoNivel(n) }; } }

// DIAS_PREDIO=0.1: os prédios da cidade gastam 10x mais rápido (para ver desgaste e conserto numa rodada curta)
if (process.env.DIAS_PREDIO) for (const T of Object.values(D.CIDADE.predios)) if (T.dias) T.dias *= Number(process.env.DIAS_PREDIO);
const s = new Simulacao(MAPA_CLAREIRA);
if (W) abrir(s, W, Leilao); else s.carregarClasNpc(null);
const Gr = gravador(s, W || {});
const ID = D.MUNDO_SEMPRE.id;
s.paineis.set(ID, '');
const CLAS_ATIVOS = CLAS_NPC.filter((C) => ATIVOS.includes(C.lider)).map((C) => C.id);
// equipamento vestido por raridade (André 2026-12-23: "simulado do zero... já com dungeons e boss": quem sai do Épico):
// [Comum, Raro, Épico, Lendário, Mítico] contando as peças, e o reforço médio
const RARS = ['Comum', 'Raro', 'Épico', 'Lendário', 'Mítico'];
function equipDe(id) {
  const P = s.jogadores.get(id)?.prog; if (!P) return null;
  const c = [0, 0, 0, 0, 0]; let e = 0, n = 0;
  for (const it of Object.values(P.equip || {})) if (it && typeof it === 'object' && it.r != null) { c[Math.max(0, Math.min(4, it.r | 0))]++; e += it.e | 0; n++; }
  return { r: c, reforco: n ? Math.round(e / n * 10) / 10 : 0 };
}
const eqTxt = (q) => q ? q.r.map((v, i) => v ? `${v} ${RARS[i]}` : '').filter(Boolean).join(' ') + (q.reforco ? ` +${q.reforco}` : '') : '?';
for (const ctx of s.amigosIa) if (ATIVOS.includes(ctx.AMIGA.id) || CLAS_ATIVOS.includes(ctx.AMIGA.clanpc)) ctx.amigaEntrar(ID, false); // o líder e os recrutas com que o clã nasce (NIVEL)
// clã fora desta rodada: nunca contrata (o recruta entraria no mundo)
for (const C of CLAS_NPC) if (!ATIVOS.includes(C.lider)) s.clasNpc[C.id].prox = Infinity;

// dungeons dos clãs e raid do boss de mundo (só olham): cada corrida terminada de um líder de clã bot, o diário 'dungeon' e
// 'raid' dos líderes e, a cada amostra, o retrato da raid de cada lado no dia
const dungeons = [], diarioDgRaid = [], raidDia = {};
const claDoLider = (id) => CLAS_NPC.find((C) => C.lider === id);
s.aoCorrida = (j, r) => { const C = claDoLider(j?.id); if (C) dungeons.push({ dia: diaAgora(), hora: new Date(relogio.agora() - BRT).toISOString().slice(11, 16), cla: C.id, n: C.n, ...r, grupo: (s.dgCla?.clas?.[C.id]?.grupo || []).length || null, nvs: (s.dgCla?.clas?.[C.id]?.grupo || []).map((id) => s.jogadores.get(id)?.prog?.nivel | 0) }); };
// diagnóstico (2026-12-22, bot entrando e saindo da Fenda milhares de vezes por dia): os primeiros DIAG_SAIU casos de cada
// motivo de teleporte 'dungeon: ...' com o estado do bot, da corrida e do líder na hora
const diagSaiu = [], DIAG_N = Number(process.env.DIAG_SAIU || 40), diagConta = {};
const tele0 = Object.getPrototypeOf(s).teleRegAmiga;
if (tele0) Object.getPrototypeOf(s).teleRegAmiga = function (j, para, motivo) {
  if (/^dungeon/.test(motivo) && j) { const k = motivo + '|' + (this.AMIGA?.id || j.id); diagConta[k] = (diagConta[k] | 0) + 1;
    if (diagConta[k] <= 3 || diagConta[k] % 200 === 0) if (diagSaiu.length < DIAG_N * 10) {
      const Cr = j.corrida && s.corridas?.get(j.corrida), CT = s.corridaDoTime?.(j), K = CLAS_NPC.find((C) => C.id === this.AMIGA?.clanpc || C.lider === this.AMIGA?.id), L = K && s.jogadores.get(K.lider), ia = j.ia || {};
      const cr = (C) => C ? { id: C.id, dg: C.dg, acabou: !!C.acabou, cla: C.cla || null, tFim: C.tFim ?? null, membros: [...(C.membros || [])].map((id) => { const o = s.jogadores.get(id); return o ? `${o.nome || id}${o.corrida === C.id ? '@dentro' : ''}${o.morto ? '+morto' : ''}` : id; }) } : null;
      diagSaiu.push({ dia: diaAgora(), hora: new Date(relogio.agora() - BRT).toISOString().slice(11, 19), n: diagConta[k], motivo, bot: j.nome, de: [Math.round(j.x), Math.round(j.z), Math.round(j.y || 0)], para: [Math.round(para.x), Math.round(para.z)],
        corrida: cr(Cr), corridaTime: CT && CT !== Cr ? cr(CT) : null, time: j.time || null, caverna: j.caverna || null, fase: ia.fase, av: ia.av ? { fase: ia.av.fase, k: ia.av.k, c: ia.av.c?.id } : null, dgCla: ia.dgCla || null, segue: ia.segue || ia.seguir || null,
        viagem: ia.viagem ? { x: Math.round(ia.viagem.x ?? ia.viagem.dx ?? 0), z: Math.round(ia.viagem.z ?? ia.viagem.dz ?? 0) } : null, fn: K && s.clasNpc[K.id]?.m.find((m) => m.id === this.AMIGA?.id)?.fn || null,
        lider: L ? { nome: L.nome, x: Math.round(L.x), z: Math.round(L.z), y: Math.round(L.y || 0), corrida: L.corrida || null, caverna: L.caverna || null } : null, dgClaHoje: K ? s.dgCla?.clas?.[K.id] || null : null });
      if (diagSaiu.length <= 12) console.log('  [diag]', JSON.stringify(diagSaiu.at(-1)));
    } }
  return tele0.call(this, j, para, motivo);
};
// contadores do que cada bot e cada clã fez (só olham, não mudam nada)
const conta = {}; // conta[idBot][coisa] = n
const somar = (id, k, n = 1) => { const c = (conta[id] ||= {}); c[k] = (c[k] | 0) + n; };
const diaAgora = () => Math.floor((relogio.agora() - T0) / 864e5) + 1;
const eventosCla = [];
for (const C of CLAS_NPC) s.clasNpc[C.id].log ||= []; // o clã bot não tinha livro: a caravana e o carrinho só registram com ele (logCar)
const logCla0 = s.logCla.bind(s);
s.logCla = (c, txt, v = 0) => { const C = CLAS_NPC.find((K) => s.clasNpc[K.id] === c); if (C) eventosCla.push({ dia: diaAgora(), t: Date.now(), cla: C.id, txt, v }); return logCla0(c, txt, v); };
const plantar0 = s.plantarArvore.bind(s);
s.plantarArvore = (id, m) => { const j = s.jogadores.get(id), n0 = j?.prog?.mochila?.reduce((a, o) => a + (o?.k === 'semente_' + m?.s ? o.n || 1 : 0), 0); const r = plantar0(id, m); const n1 = j?.prog?.mochila?.reduce((a, o) => a + (o?.k === 'semente_' + m?.s ? o.n || 1 : 0), 0); if (j?.bot && n1 < n0) somar(s.amigoIaDe(j)?.AMIGA.id || id, 'arvores'); return r; };
const evo0 = Object.getPrototypeOf(s).evolucaoAmiga;
const anotarDgRaid = (ctx, o, txt) => { if ((o === 'dungeon' || o === 'raid') && LIDERES.includes(ctx.AMIGA.id)) diarioDgRaid.push({ dia: diaAgora(), hora: new Date(relogio.agora() - BRT).toISOString().slice(11, 16), id: ctx.AMIGA.id, o, txt }); };
for (const ctx of s.amigosIa) ctx.evolucaoAmiga = function (j, o, txt) { somar(this.AMIGA.id, o); anotarDgRaid(this, o, txt); return evo0.call(this, j, o, txt); };
const criar0 = s.criarRecrutaNpc.bind(s);
s.criarRecrutaNpc = (C, m, entrar) => { const ctx = criar0(C, m, entrar); if (ctx) { ctx.evolucaoAmiga = function (j, o, txt) { somar(this.AMIGA.id, o); return evo0.call(this, j, o, txt); }; eventosCla.push({ dia: diaAgora(), cla: C.id, txt: `Recrutou ${m.nome} (Nv ${m.nv})` }); } return ctx; };
// poções (André 2026-12-02: "é necessário comprar poção? eu uso as que dropam"): compra, ganho fora da compra (drop) e gasto
const nPoc = (j) => (j?.prog?.mochila || []).reduce((a, o) => a + (o?.k === 'pocao' ? o.n || 1 : 0), 0), pocVisto = {};
const pocoes0 = Object.getPrototypeOf(s.amigosIa[0] || {}).pocoesAmiga;
const marcarPocoes = (ctx) => { if (!pocoes0 || ctx._pocMarcado) return; ctx._pocMarcado = 1; ctx.pocoesAmiga = function (j) { const a = nPoc(j), ouro = j?.prog?.ouro | 0; const r = pocoes0.call(this, j); const b = nPoc(j); if (b > a) { somar(this.AMIGA.id, 'pocaoComprou', b - a); somar(this.AMIGA.id, 'pocaoOuro', ouro - (j.prog.ouro | 0)); } pocVisto[this.AMIGA.id] = b; return r; }; };
for (const ctx of s.amigosIa) marcarPocoes(ctx);
// ouro (André 2026-12-02: "os bots estão sempre sem ouro"): por bot, quanto entrou e saiu da bolsa em cada coisa. Só a
// chamada de fora conta (dentro de outra já medida não conta de novo); o resto da mudança da bolsa entre duas amostras é
// "caça/drop/venda" (positivo) ou "outros" (negativo)
const ouroCat = {}; // ouroCat[id][categoria] = soma (negativo = gastou)
const pOuro = (id, k, v) => { if (!v) return; const o = (ouroCat[id] ||= {}); o[k] = (o[k] | 0) + v; };
let dentro = 0, rotulo = null;
const medir = (obj, nome, cat, quem) => { const f = obj[nome]; if (typeof f !== 'function') return; obj[nome] = function (...a) {
  const j = quem(this, a), id = j && (s.amigoIaDe?.(j)?.AMIGA.id || j.id); if (!j?.prog || dentro) return f.apply(this, a);
  const o0 = j.prog.ouro | 0; dentro++; try { return f.apply(this, a); } finally { dentro--; const d = (j.prog.ouro | 0) - o0; pOuro(id, typeof cat === 'function' ? cat() : cat, d); medido[id] = (medido[id] | 0) + d; } }; };
const medido = {}; // o que as categorias já explicaram desde a última amostra
const ctxL = (c) => c.amiga;
medir(s, 'pagarCofreNpc', () => rotulo || 'salários dos recrutas', (t, a) => a[1]);
{ const f = s.passoBasesNpc; if (f) s.passoBasesNpc = function (...a) { const r0 = rotulo; rotulo = 'taxa/obra da base'; try { return f.apply(this, a); } finally { rotulo = r0; } }; }
medir(s, 'encherCofreNpc', 'pôs no cofre (reserva)', (t, a) => a[2]);
medir(s, 'comprarDespensaNpc', 'despensa (comida/lenha)', (t, a) => a[1]);
medir(s, 'melhorarBauNpc', 'baú do clã', (t, a) => a[2]);
medir(s, 'melhorarCarrinhoNpc', 'carrinho', (t, a) => a[1]);
medir(s, 'exigirRecursosNpc', 'venda/leilão do baú', (t, a) => a[2]);
// onde sumiu o ouro que nenhuma categoria mede: gancho na bolsa, a função de shared/ que tirou (OURO_PILHA=1)
const pilhaOuro = {}; // pilhaOuro[id][função] = soma tirada
const gancho = (ctx) => {
  const a = ctx.amiga, p = a?.prog; if (!process.env.OURO_PILHA || !p || p._gancho) return;
  let v = p.ouro; Object.defineProperty(p, '_gancho', { value: 1, enumerable: false });
  Object.defineProperty(p, 'ouro', { enumerable: true, configurable: true, get: () => v, set: (n) => {
    if (n !== v) { const fr = (new Error().stack || '').split('\n').slice(2).filter((l) => l.includes('/shared/') && !l.includes('regra-bot')).slice(0, 2).map((l) => (l.match(/at (?:Object\.|Proxy\.)?([\w.]+)/) || [])[1] + ':' + (l.match(/shared\/([\w-]+\.js):(\d+)/) || []).slice(1).join(':')).join(' < ');
      const o = (pilhaOuro[ctx.AMIGA.id] ||= {}), k = (n > v ? '+ ' : '- ') + fr; o[k] = (o[k] | 0) + Math.abs(n - v); }
    v = n; } });
};
const medirCtx = (ctx) => {
  gancho(ctx);
  if (!ctx || ctx._ouroMedido) return; ctx._ouroMedido = 1;
  medir(ctx, 'consertoAmiga', 'conserto', ctxL); medir(ctx, 'reforcoAmiga', 'reforço', ctxL);
  medir(ctx, 'evoluirSozinhoAmiga', 'evolução/síntese', ctxL); medir(ctx, 'sinteseSozinhoAmiga', 'evolução/síntese', ctxL);
  medir(ctx, 'leilaoMetadeAmiga', 'leilão (dele)', ctxL); medir(ctx, 'comprarLeilaoAmiga', 'leilão (dele)', ctxL);
  medir(ctx, 'sementeDiaAmiga', 'sementes', ctxL); medir(ctx, 'plantarSozinhoAmiga', 'sementes', ctxL);
  medir(ctx, 'diariasOfflineAmiga', 'diárias', ctxL); medir(ctx, 'pocoesAmiga', 'poções', ctxL);
};
for (const ctx of s.amigosIa) medirCtx(ctx);
const ouroVisto = {}, fundoVisto = {};
const CLR = TOTENS.lista.find((t) => t.id === 'clareira') || { x: 0, z: 0 };
const ctxDe = new Map();
const est = {}; // por bot: { mortes, clareiraS, grindDia: {dia: seg}, nv: [...] }
const diaDe = (t) => new Date(t - BRT).toISOString().slice(0, 10);
const porDia = []; // retrato no fim de cada dia
const eventos = [];
const hVisto = {}, bauHora = {}; // [hora, lenha, minério de ferro, barra, carvão, comida, fome, cofre]
const logVisto = {};
let mortoAntes = {};

function olhar(t) {
  for (const ctx of s.amigosIa) {
    const a = ctx.amiga; if (!a) continue;
    const id = ctx.AMIGA.id, e = (est[id] ||= { nome: ctx.AMIGA.nome, cla: ctx.AMIGA.clanpc || CLAS_NPC.find((C) => C.lider === id)?.id, lider: LIDERES.includes(id), mortes: 0, mortesClareira: 0, clareiraS: 0, grind: {}, campos: {}, desde: t });
    const dC = Math.hypot(a.x - CLR.x, a.z - CLR.z), fz = (a.morto ? 'morto' : (a.ia?.fase || '-') + '/' + (a.ia?.av?.fase || '-'));
    if (a.ia?.av?.coleta && ['ir', 'cacar'].includes(a.ia.av.fase)) somar(id, 'coletaS:' + a.ia.av.coleta, AMOSTRA);
    if (a.ia?.caravana) somar(id, 'caravanaS', AMOSTRA);
    if (a.veiculo) somar(id, 'veiculoS:' + a.veiculo, AMOSTRA);
    medirCtx(ctx);
    { const o = a.prog?.ouro | 0, v = ouroVisto[id] ?? o; let resto = o - v - (medido[id] | 0); medido[id] = 0;
      const C = CLAS_NPC.find((K) => K.lider === id), E = C && s.clasNpc[C.id]; if (E) { const f = E.fundo | 0, fv = fundoVisto[id] ?? f; if (f !== fv) { pOuro(id, 'fundo do clã (50%)', -(f - fv)); resto += f - fv; } fundoVisto[id] = f; }
      if (resto > 0) pOuro(id, 'ganho: caça/drop/venda/caravana', resto); else if (resto < 0) pOuro(id, 'outros (contratar, subir clã...)', resto); ouroVisto[id] = o; }
    { marcarPocoes(ctx); const n = nPoc(a), v = pocVisto[id] ?? n; if (n > v) somar(id, 'pocaoGanhou', n - v); else if (n < v) somar(id, 'pocaoGastou', v - n); pocVisto[id] = n; }
    { const C = CLAS_NPC.find((K) => K.id === ctx.AMIGA.clanpc), m = C && s.clasNpc[C.id]?.m.find((o) => o.id === id); if (m) somar(id, 'fn:' + (m.fn?.k || '-') + (m.fn?.r ? ':' + m.fn.r : ''), AMOSTRA); }
    (e.fases ||= {})[fz] = (e.fases[fz] | 0) + AMOSTRA;
    if (a.morto && !mortoAntes[id]) { e.mortes++; if (dC < 120) e.mortesClareira++; }
    mortoAntes[id] = !!a.morto;
    if (dC < 120) e.clareiraS += AMOSTRA;
    if (a.grind?.dia) e.grind[a.grind.dia] = Math.max(e.grind[a.grind.dia] | 0, a.grind.seg | 0);
    const c = a.ia?.av?.c; if (c && ['cacar'].includes(a.ia.av.fase)) e.campos[c.id + '(' + (c.nivel ?? '?') + ')'] = (e.campos[c.id + '(' + (c.nivel ?? '?') + ')'] | 0) + AMOSTRA;
  }
  if (s.raidBoss) for (const [lado, L] of Object.entries(s.raidBoss.lados || {})) {
    const r = ((raidDia[diaAgora()] ||= {})[lado] ||= { membrosMax: 0, chegaramMax: 0, alvos: [], atacou: false, feita: false });
    r.membrosMax = Math.max(r.membrosMax, L.membros?.size | 0); r.chegaramMax = Math.max(r.chegaramMax, L.chegaram?.size | 0);
    if (L.alvo && !r.alvos.includes(`${L.alvo.nome} Nv ${L.alvo.nivel || 1}`)) r.alvos.push(`${L.alvo.nome} Nv ${L.alvo.nivel || 1}`);
    if (L.ataca) r.atacou = true; if (L.feita) r.feita = true;
  }
  const hora = Math.floor((t - T0) / 3600e3);
  for (const C of CLAS_NPC) {
    const E = s.clasNpc[C.id]; if (!E) continue;
    if (hora !== (hVisto[C.id] ?? -1) && E.bau) { hVisto[C.id] = hora; const q = {}; for (const o of E.bau) if (o) q[o.k] = (q[o.k] | 0) + (o.n || 1); (bauHora[C.id] ||= []).push([hora, q.lenha | 0, q.minerio_ferro | 0, q.barra_ferro | 0, q.carvao | 0, (q.tilapia | 0) + (q.lambari | 0) + (q.traira | 0) + (q.cenoura | 0), E.dsp?.fome ? 1 : 0, E.cofre | 0]); }
    for (const l of E.log || []) { const k = C.id + JSON.stringify(l); if (!logVisto[k]) { logVisto[k] = 1; eventos.push({ dia: Math.floor((t - T0) / 864e5) + 1, cla: C.n, l }); } }
  }
}

function retrato(t) {
  const r = s.retratoClasNpc();
  const extra = (id) => { const C = CLAS_NPC.find((K) => K.id === id), E = s.clasNpc[id], L = s.liderNpc(C); if (!L) return {};
    const sub = s.subirCla({ nv: E.nv || 1, nvLider: L.prog.nivel | 0, raca: C.raca, ouro: (E.fundo | 0) + Math.max(0, (E.cofre | 0) - (s.alvoCofreNpc?.(C, E) | 0)), fontes: [E.bau || [], L.prog.mochila], base: s.baseDoClaNpc?.(C) });
    const bau = {}; for (const o of E.bau || []) if (o?.k) bau[o.k] = (bau[o.k] | 0) + (o.n || 1);
    const B = s.baseDoClaNpc?.(C), cidade = B ? { x: B.x, z: B.z, ...s.cidadeInfo(B) } : null; // a cidade do clã (shared/cidade.js)
    return { subir: sub.falta || 'pode subir', bau, cidade, carrinho: L.prog.carrinho?.lv || (L.prog.mochila.some((o) => o?.k === 'carrinho') ? 1 : 0) }; };
  return r.map((K) => ({ ...K, ...extra(K.id), membros: K.membros.filter((m) => m.noMundo !== false).map((m) => ({ id: m.id, nome: m.nome, papel: m.papel, nv: m.nv, ouro: m.ouro, vigor: m.vigor, fn: m.fn?.k || null, r: m.fn?.r || null, status: m.status, fase: m.fase, av: m.av, vigorAgora: m.vigor, levar: m.levar, coleta: m.coleta, eq: equipDe(m.id) })) }));
}

// o que já foi contado antes de continuar (listas e tabelas)
const guardar = { dungeons, diarioDgRaid, raidDia, porDia, est, eventos, conta, eventosCla, bauHora, ouroCat, logVisto };
if (X) { for (const [k, v] of Object.entries(guardar)) if (Array.isArray(v)) v.push(...X[k]); else Object.assign(v, X[k]); carregarTeleportes(X.tele); }
const Md = medidas?.(s, { relogio, T0, salvo: W?.kein, antes: X?.guerra }) || null, DTK = Math.min(DT, Number(process.env.DTK || 0.05)), FIM = T0 + DIAS * 864e5; let proxAmostra = relogio.agora() + AMOSTRA * 1000;
const t0 = performance.now(); let proxDia = relogio.agora() + (Number(process.env.RETRATO_H) || 24) * 3600e3;
// META=0.8 (André 2026-12-26: "só para quando os clãs chegarem no nível 5 e os equipamentos tiverem 80% Lendários"): no fim de
// cada dia confere todos os clãs da rodada; chegou, a rodada acaba antes dos dias pedidos. A conta é de todas as peças vestidas
// pelos membros (líder e recrutas) de cada clã, Lendário ou Mítico
let teleSalvo = X?.tele || null;
const META = Number(process.env.META || 0); let metaFeita = !!X?.meta; // continuar uma rodada que já chegou na meta acaba na hora
const lendarios = (K) => { let n = 0, l = 0; for (const m of K.membros) for (const [i, q] of (m.eq?.r || []).entries()) { n += q; if (i >= 3) l += q; } return n ? l / n : 0; };
while (relogio.agora() < FIM && !metaFeita) {
  const dt = Md?.k.j ? DTK : DT; s.passo(dt); Md?.passo(dt);
  if (relogio.agora() >= proxAmostra) {
    proxAmostra += AMOSTRA * 1000;
    const t = relogio.agora(); olhar(t);
    if (t >= proxDia) {
      const d = porDia.length + 1, R = retrato(t); porDia.push({ dia: d, clas: R });
      const ms = performance.now() - t0;
      console.log(`dia ${d} feito em ${(ms / 60000).toFixed(1)} min reais`);
      { const T = relatorioTeleportes(), tot = T.reduce((a, r) => a + (r.total | 0), 0); const por = {}; for (const r of T) for (const [b, n] of Object.entries(r.bots || {})) por[b] = (por[b] | 0) + n; const mot = {}; for (const r of T) for (const [m, n] of Object.entries(r.motivos || {})) mot[m] = (mot[m] | 0) + n; console.log(`  teleportes (destrava) até agora: ${tot} ${JSON.stringify(mot)} ${JSON.stringify(por)}`); } // André 2026-12-03: anotar cada destrava
      for (const K of R.filter((K) => K.membros.length)) console.log(`  ${K.nome}: clã Nv ${K.nv}, cofre ${K.cofre}, ${K.membros.map((m) => `${m.nome} Nv ${m.nv} [${eqTxt(m.eq)}]`).join(', ')}`);
      for (const K of R.filter((K) => Array.isArray(K.cidade?.pr))) { const Ci = K.cidade, pr = Ci.pr.filter((p) => !p.obra); console.log(`  cidade ${K.nome}: Era ${Ci.era}, ${pr.length} prédios (${Ci.pr.length - pr.length} em obra)${Ci.falta ? ' · ' + Ci.falta : ''}`); }
      for (const g of dungeons.filter((g) => g.dia === d)) console.log(`  dungeon ${g.n}: ${g.dg} ${g.ok ? 'VENCEU' : 'perdeu'} em ${Math.round(g.seg / 60)} min às ${g.hora} (grupo ${g.grupo ?? '?'}: Nv ${g.nvs.join('/')})${g.itens.length ? ' · baú ' + g.itens.map((i) => i.k + (i.n > 1 ? ' x' + i.n : '')).join(', ') : ''}`);
      for (const x of diarioDgRaid.filter((x) => x.dia === d && /sem material|não tem|nenhuma/i.test(x.txt))) console.log(`  [${x.hora}] ${x.id}: ${x.txt}`);
      for (const [lado, r] of Object.entries(raidDia[d] || {})) console.log(`  raid ${lado}: ${r.alvos.join(' > ') || 'sem boss'}, até ${r.membrosMax} bots querendo, ${r.chegaramMax} no encontro, ${r.feita ? 'BOSS CAIU' : r.atacou ? 'atacou, boss não caiu' : 'não atacou'}`);
      if (Md) for (const l of Md.dia(d)) console.log(l);
      { const V = R.filter((K) => K.membros.length && CLAS_ATIVOS.includes(K.id)); console.log(`  meta: ${V.map((K) => `${K.nome} Nv ${K.nv}, ${Math.round(lendarios(K) * 100)}% Lendário`).join(' · ')}`);
        if (META && V.length && V.every((K) => K.nv >= 5 && lendarios(K) >= META)) { metaFeita = true; console.log(`META ALCANÇADA no dia ${d}`); } }
      proxDia += (Number(process.env.RETRATO_H) || 24) * 3600e3;
      if (process.env.SALVA) { teleSalvo = teleportesParaSalvar() || teleSalvo; Gr.grava(process.env.SALVA, relogio.agora(), { T0, ...guardar, tele: teleSalvo, guerra: Md?.M, meta: metaFeita }); }
      if (process.env.SAIDA) writeFileSync(process.env.SAIDA, JSON.stringify({ DIAS, DT, NIVEL, diagSaiu, dungeons, diarioDgRaid, raidDia, tele: relatorioTeleportes(), porDia, est, eventos, conta, eventosCla, bauHora, ouroCat, pilhaOuro, guerra: Md?.M, bases: Object.values(s.basesCla || {}).map((B) => ({ k: B.k, dono: B.dono, nv: B.nv, x: Math.round(B.x), z: Math.round(B.z) })) }, null, 1));
    }
  }
}
if (process.env.SAIDA) writeFileSync(process.env.SAIDA, JSON.stringify({ DIAS, DT, NIVEL, diagSaiu, dungeons, diarioDgRaid, raidDia, tele: relatorioTeleportes(), porDia, est, eventos, conta, eventosCla, bauHora, ouroCat, pilhaOuro, guerra: Md?.M, bases: Object.values(s.basesCla || {}).map((B) => ({ k: B.k, dono: B.dono, nv: B.nv, x: Math.round(B.x), z: Math.round(B.z) })) }, null, 1));
console.log('fim em', ((performance.now() - t0) / 60000).toFixed(1), 'min');
