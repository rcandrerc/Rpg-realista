// Diário das 24 h dos bots (André 2026-12-22: "você mapeia tudo que aconteceu nas 24 horas e joga nas 9 horas, ou você só
// mapeia um pouquinho antes?... Porque aí não vale a pena"). O relatório das 9h precisa fechar das 9h de ontem às 9h de
// hoje, e o servidor só guardava contas por dia de Brasília (teleportes, alarmes) ou listas curtas. Aqui o servidor, SÓ
// LENDO (nada muda no jogo nem no cérebro dos bots), junta 48 h com hora marcada:
// - eventos: o diário de evolução de cada bot (morreu, nível, travou, dungeon, raid, reforço, evoluir), lido a cada minuto;
// - corridas: cada dungeon terminada por bot (sim.aoCorrida), uma por clã e dungeon;
// - lojas: por hora e bot, o que cada volta da caça decidiu (regra-bot.js lojaDaVoltaBot): loja aliada, ou por que foi para casa;
// - raids: a raid do boss de mundo de cada lado no dia (alvo, quantos foram, se atacou, se o boss caiu);
// - packs: por hora e clã, feitos, entregues, ouro, roubados do inimigo e as viagens que falharam (transporte.js anotaPack);
// - fotos: de hora em hora, os 12 clãs bot e o do Keingeam (nível, cofre, ouro, raridade das peças, níveis de cada um, material de passe guardado) e as contas do dia
//   que já existem (teleportes e alarmes por dia): a janela de 24 h sai da diferença entre a foto de agora e a de 24 h atrás.
// Sai no /npcs.json com crachá (diag.npcs.diario24h) e fica na tabela mundo ('diario_bots'): sobrevive ao reinício.
import { DUNGEONS, CLAS_NPC, KEINGEAM, relatorioTeleportes } from '@rpg/shared';

// mortes vão somadas por hora e por bot (são milhares por dia na guerra): n, g (na guerra) e os lugares; o resto vai um a um
export const DIARIO_BOTS = { guardaH: 48, eventosMax: 8000, corridasMax: 400, fotoMin: 60, lerS: 60, salvarMin: 5, lugaresMax: 6,
  tipos: ['nivel', 'travou', 'dungeon', 'raid', 'reforco', 'evoluir', 'loja', 'totem'] };

const BR = 3 * 3600e3;
const diaBR = (ms) => new Date(ms - BR).toISOString().slice(0, 10);
const curto = (s, n = 120) => String(s ?? '').slice(0, n);
const contarK = (l, k) => (Array.isArray(l) ? l.reduce((s, o) => s + (o && o.k === k && !o.h ? o.n || 1 : 0), 0) : 0);
// quantas peças vestidas de cada raridade, de Comum a Mítica: [c, r, e, l, m]
const pecas = (equip) => { const o = [0, 0, 0, 0, 0]; for (const it of Object.values(equip || {})) if (it?.k) o[Math.max(0, Math.min(4, it.r | 0))]++; return o; };
// o clã bot de um bot (líder, membro fixo ou recruta); null = sem clã bot
function claDe(sim, x) {
  const id = x.AMIGA.id;
  const C = CLAS_NPC.find((K) => K.lider === id || (K.membros || []).includes(id) || (sim.clasNpc?.[K.id]?.m || []).some((m) => m.id === id));
  return C?.id || null;
}
let MATS = null; // as chaves de material de passe de todas as dungeons
const matsPasse = () => (MATS ||= [...new Set(DUNGEONS.flatMap((D) => Object.keys(D.passe?.usa || {})))]);

export class DiarioBots {
  constructor() { this.eventos = []; this.mortes = {}; this.lojas = {}; this.packs = {}; this.ficha = null; this.corridas = []; this.raids = {}; this.fotos = []; this.vistoT = {}; this.mudou = false; this.fotoT = 0; }

  // a cada DIARIO_BOTS.lerS s (index.js): sims = as simulações das salas; alarmes = o server/alarmes.js
  ler(sims, alarmes, agora = Date.now()) {
    const corte = agora - DIARIO_BOTS.guardaH * 3600e3;
    for (const sim of sims) {
      this.lerLojas(sim, agora); this.lerPacks(sim, agora);
      for (const x of sim.amigosIa || []) {
        const a = x.amiga; if (!a || !Array.isArray(a.evolucao)) continue;
        const id = x.AMIGA.id, desde = this.vistoT[id] || 0; let max = desde;
        for (const e of a.evolucao) {
          if (!(e?.t > desde) || e.t < corte) continue; max = Math.max(max, e.t);
          if (e.o === 'morreu') { this.morte(e, id, x.AMIGA.nome, claDe(sim, x)); continue; }
          if (!DIARIO_BOTS.tipos.includes(e.o)) continue;
          this.eventos.push({ t: e.t, id, n: curto(x.AMIGA.nome, 30), c: claDe(sim, x), nv: e.nv | 0, o: e.o, txt: curto(e.txt) });
          this.mudou = true;
        }
        this.vistoT[id] = max;
      }
      this.lerRaid(sim, agora);
    }
    if (this.eventos.length > DIARIO_BOTS.eventosMax) this.eventos.splice(0, this.eventos.length - DIARIO_BOTS.eventosMax);
    if (agora - this.fotoT >= DIARIO_BOTS.fotoMin * 60e3) { this.fotoT = agora; this.foto(sims, alarmes, agora); }
    this.limpar(corte);
  }

  // o texto da morte (amiga.js textoMorteAmiga): "lugar · fase · por guerra, Fulano · em x,z" ou "... · por Monstro · ..."
  morte(e, id, nome, cla) {
    const h = Math.floor(e.t / 3600e3), H = (this.mortes[h] ||= {}), M = (H[id] ||= { n: curto(nome, 30), c: cla, m: 0, g: 0, l: {}, por: {} });
    const partes = String(e.txt || '').split(' · '), por = partes.find((p) => p.startsWith('por ')) || '';
    const lugar = curto(partes[0] && !partes[0].startsWith('por ') && !partes[0].startsWith('em ') ? partes[0] : (partes.find((p) => p.startsWith('em ')) || '?'), 50);
    M.m++; if (/^por guerra/.test(por)) M.g++;
    const quem = curto(por.replace(/^por (guerra, )?/, ''), 30) || '?';
    if (Object.hasOwn(M.l, lugar) || Object.keys(M.l).length < DIARIO_BOTS.lugaresMax) M.l[lugar] = (M.l[lugar] | 0) + 1;
    if (Object.hasOwn(M.por, quem) || Object.keys(M.por).length < DIARIO_BOTS.lugaresMax) M.por[quem] = (M.por[quem] | 0) + 1;
    this.mudou = true;
  }

  // as escolhas da volta desde a última leitura (o contador da simulação zera aqui)
  lerLojas(sim, agora) {
    const V = sim.lojaVoltas; if (!V) return;
    const H = (this.lojas[Math.floor(agora / 3600e3)] ||= {});
    for (const [id, L] of Object.entries(V)) { const M = (H[id] ||= {}); for (const [k, n] of Object.entries(L)) M[k] = (M[k] | 0) + n; }
    sim.lojaVoltas = null; this.mudou = true;
  }

  // os packs desde a última leitura, somados no clã de quem fez ou entregou (o contador da simulação zera aqui)
  lerPacks(sim, agora) {
    const V = sim.packVoltas; if (!V) return; sim.packVoltas = null;
    const doCla = new Map(), kc = sim.kein?.prog?.cla || sim.kein?.j?.prog?.cla, dele = new Set([KEINGEAM.id, sim.kein?.j?.id, ...(kc?.m || []).map((m) => m.id)]);
    for (const x of sim.amigosIa || []) if (x.amiga) doCla.set(x.amiga.id, dele.has(x.AMIGA.id) ? KEINGEAM.id : claDe(sim, x));
    const H = (this.packs[Math.floor(agora / 3600e3)] ||= {});
    for (const [id, L] of Object.entries(V)) {
      const c = dele.has(id) ? KEINGEAM.id : doCla.get(id); if (!c) continue; // jogador ou recruta de jogador: fora daqui
      const M = (H[c] ||= {}); for (const [k, n] of Object.entries(L)) if (n) { M[k] = (M[k] || 0) + n; this.mudou = true; }
    }
  }

  lerRaid(sim, agora) {
    const S = sim.raidBoss; if (!S?.dia) return;
    for (const [lado, L] of Object.entries(S.lados || {})) {
      const R = ((this.raids[S.dia] ||= {})[lado] ||= { alvos: [], membrosMax: 0, chegaramMax: 0, atacou: false, feita: false, ini: null, fim: null });
      if (L.alvo?.nome && !R.alvos.includes(L.alvo.nome)) { R.alvos.push(curto(L.alvo.nome, 40)); R.ini ??= agora; this.mudou = true; }
      R.membrosMax = Math.max(R.membrosMax, L.membros?.size | 0); R.chegaramMax = Math.max(R.chegaramMax, L.chegaram?.size | 0);
      if (L.ataca && !R.atacou) { R.atacou = true; this.mudou = true; }
      if (L.feita && !R.feita) { R.feita = true; R.fim = agora; this.mudou = true; }
    }
  }

  // sim.aoCorrida(j, { dg, seg, ok, itens }) vem uma vez por membro: guarda uma por clã e dungeon (index.js chama só para bots)
  corrida(sim, j, c, agora = Date.now()) {
    const cla = this.claDoBot(sim, j); const k = `${cla || j.id}|${c.dg}`;
    const ult = this.corridas.findLast?.((r) => r.k === k);
    if (ult && agora - ult.t < 10 * 60e3) { if (!ult.ids.includes(j.id)) { ult.ids.push(j.id); ult.nvs.push(j.prog?.nivel | 0); ult.grupo = ult.ids.length; } return; }
    this.corridas.push({ t: agora, k, cla, dg: c.dg, ok: !!c.ok, seg: c.seg | 0, itens: (c.itens || []).slice(0, 12).map(({ k: ik, n, r }) => ({ k: ik, n: n || 1, r: r | 0 })), ids: [j.id], nvs: [j.prog?.nivel | 0], grupo: 1 });
    if (this.corridas.length > DIARIO_BOTS.corridasMax) this.corridas.shift();
    this.mudou = true;
  }
  claDoBot(sim, j) { const x = (sim.amigosIa || []).find((y) => y.amiga === j); return x ? claDe(sim, x) : null; }

  // o clã do Keingeam no mesmo formato dos clãs bot (André 2026-12-26: "inclui ele como se fosse um dos clãs"); fora do jogo, o que ficou salvo
  claKeingeam(sims) {
    const sim = sims.find((s) => s.kein); if (!sim) return null;
    const j = sim.kein.j, p = j?.prog || sim.kein.prog, c = p?.cla; if (!p) return null;
    const um = (id, n, papel, q) => ({ id, n, nv: q?.nivel | 0, p: papel, ouro: q?.ouro | 0, eq: pecas(q?.equip) });
    return { id: KEINGEAM.id, n: c?.n || KEINGEAM.nome, raca: KEINGEAM.raca, nv: c ? c.nv || 1 : 0, cofre: c?.cofre | 0, mat: {}, on: !!j,
      m: [um(KEINGEAM.id, KEINGEAM.nome, 'lider', p), ...(c?.m || []).map((m) => { const q = (sim.amigosIa || []).find((x) => x.AMIGA.id === m.id)?.amiga?.prog || this.ficha?.(m.id)?.prog; return um(m.id, m.nome, 'recruta', q || { nivel: m.nv }); })] };
  }
  // os clãs agora: bots e Keingeam
  clas(sims) {
    const sim = sims.find((s) => s.clasNpc && s.retratoClasNpc); if (!sim) return null;
    let clas = []; try { clas = sim.retratoClasNpc() || []; } catch { clas = []; }
    const mats = matsPasse(), corpo = (id) => sim.jogadores?.get?.(id)?.prog || (sim.amigosIa || []).find((x) => x.AMIGA.id === id)?.amiga?.prog;
    const l = clas.map((K) => {
      const E = sim.clasNpc?.[K.id] || {}, bolsas = [E.bau || [], ...(K.membros || []).map((m) => corpo(m.id)?.mochila || [])];
      const mat = {}; for (const k of mats) { const n = bolsas.reduce((s, b) => s + contarK(b, k), 0); if (n) mat[k] = n; }
      return { id: K.id, n: K.nome, raca: K.raca, nv: K.nv | 0, cofre: K.cofre | 0, mat, m: (K.membros || []).filter((m) => m.noMundo !== false).map((m) => ({ id: m.id, n: m.nome, nv: m.nv | 0, p: m.papel, ouro: m.ouro | 0, eq: pecas(corpo(m.id)?.equip) })) };
    });
    try { const k = this.claKeingeam(sims); if (k) l.push(k); } catch { /* só lê */ }
    return l;
  }

  foto(sims, alarmes, agora) {
    const clas = this.clas(sims); if (!clas) return;
    const F = { t: agora, clas };
    try { F.tele = relatorioTeleportes().map((D) => ({ dia: D.dia, total: D.total | 0, bots: D.bots || {}, motivos: D.motivos || {} })); } catch { /* só lê */ }
    try { F.alarmes = (alarmes?.relatorio?.() || []).map((D) => ({ dia: D.dia, total: D.total | 0, tipos: D.tipos || {}, quedas: Object.fromEntries((D.bots || []).map((b) => [b.n, b.q | 0])) })); } catch { /* só lê */ }
    this.fotos.push(F); this.mudou = true;
  }

  limpar(corte) {
    while (this.eventos.length && this.eventos[0].t < corte) this.eventos.shift();
    while (this.corridas.length && this.corridas[0].t < corte) this.corridas.shift();
    for (const h of Object.keys(this.mortes)) if (h * 3600e3 < corte - 3600e3) delete this.mortes[h];
    for (const h of Object.keys(this.packs)) if (h * 3600e3 < corte - 3600e3) delete this.packs[h];
    for (const h of Object.keys(this.lojas)) if (h * 3600e3 < corte - 3600e3) delete this.lojas[h];
    while (this.fotos.length && this.fotos[0].t < corte - 3600e3) this.fotos.shift();
    const dias = Object.keys(this.raids).sort(); while (dias.length > 3) delete this.raids[dias.shift()];
    for (const id of Object.keys(this.vistoT)) if (this.vistoT[id] < corte) delete this.vistoT[id];
  }

  relatorio(agora = Date.now(), sims = null) {
    let clas = null; if (sims) try { clas = this.clas(sims); } catch { /* fica a última foto */ }
    return { agora, ...(clas ? { clas } : {}), packs: this.packs, dia: diaBR(agora), eventos: this.eventos, mortes: this.mortes, lojas: this.lojas, corridas: this.corridas.map(({ ids, k, ...r }) => r), raids: this.raids, fotos: this.fotos };
  }
  // grava no máximo a cada DIARIO_BOTS.salvarMin min (forcar: no reinício)
  paraSalvar(agora = Date.now(), forcar = false) {
    if (!this.mudou || (!forcar && agora - (this.salvoT || 0) < DIARIO_BOTS.salvarMin * 60e3)) return null;
    this.mudou = false; this.salvoT = agora;
    return { eventos: this.eventos, mortes: this.mortes, lojas: this.lojas, packs: this.packs, corridas: this.corridas, raids: this.raids, fotos: this.fotos, vistoT: this.vistoT, fotoT: this.fotoT }; }
  carregar(est) {
    if (!est || typeof est !== 'object') return;
    const lista = (v) => (Array.isArray(v) ? v.filter((o) => o && typeof o === 'object' && Number.isFinite(o.t)) : []);
    this.eventos = lista(est.eventos).slice(-DIARIO_BOTS.eventosMax); this.corridas = lista(est.corridas).slice(-DIARIO_BOTS.corridasMax);
    this.corridas.forEach((r) => { r.ids = Array.isArray(r.ids) ? r.ids : []; r.nvs = Array.isArray(r.nvs) ? r.nvs : []; });
    this.fotos = lista(est.fotos);
    if (est.mortes && typeof est.mortes === 'object' && !Array.isArray(est.mortes)) for (const [h, o] of Object.entries(est.mortes)) if (/^\d+$/.test(h) && o && typeof o === 'object') this.mortes[h] = o;
    if (est.lojas && typeof est.lojas === 'object' && !Array.isArray(est.lojas)) for (const [h, o] of Object.entries(est.lojas)) if (/^\d+$/.test(h) && o && typeof o === 'object') this.lojas[h] = o;
    if (est.packs && typeof est.packs === 'object' && !Array.isArray(est.packs)) for (const [h, o] of Object.entries(est.packs)) if (/^\d+$/.test(h) && o && typeof o === 'object') this.packs[h] = o;
    if (est.raids && typeof est.raids === 'object' && !Array.isArray(est.raids)) for (const [d, o] of Object.entries(est.raids)) if (/^\d{4}-\d\d-\d\d$/.test(d) && o && typeof o === 'object') this.raids[d] = o;
    if (est.vistoT && typeof est.vistoT === 'object') for (const [k, v] of Object.entries(est.vistoT)) if (k !== '__proto__' && Number.isFinite(v)) this.vistoT[k] = v;
    this.fotoT = Number.isFinite(est.fotoT) ? est.fotoT : 0;
  }
}
