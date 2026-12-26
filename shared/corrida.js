// Corridas das Dungeons de Aethra (André 2026-12-03, proposta aprovada: documento "Dungeons de Aethra" e os mapas em
// /mnt/project-files/dungeons/). A dungeon é a grade de shared/dungeon.js (labirinto largo debaixo da terra); aqui fica a
// regra de uma corrida:
// - o LÍDER do time usa o passe no selo (só ele paga; recruta e amigo do time entram de graça). Time de até CORRIDA.grupoMax
//   (recruta conta 1 vaga). Cada passe abre uma corrida só daquele time: os monstros dela só existem para ele (cópia por time);
// - as ondas nascem quando alguém do time chega no salão delas e NÃO voltam (sem respawn). Mais gente no time, mais monstros
//   (CORRIDA.mult) e mais vida no chefe (CORRIDA.vidaChefe);
// - quem cai volta na última fogueira acesa se alguém do time ainda está de pé lá dentro; todos caídos (ou ninguém lá dentro
//   por CORRIDA.esvazia s) = a corrida acaba e o passe foi gasto;
// - o chefe caiu: janela de DPS (1º ao 4º) e o baú de cada um (só ícones no app): sempre 1 peça Rara, poções, chance de Tomo,
//   catalisadores e a relíquia em camadas (no máximo 1 por vitória, a mais alta que sair; pity só na mais alta). A 1ª vitória
//   em cada dungeon garante a relíquia de baixo. Depois de CORRIDA.sair s todos voltam para fora do selo.
import { TIME, LORE, CORRIDA, DUNGEONS, BOSSES_MUNDO, ITENS, CATALISADOR, TIPOS_INIMIGO, statusInimigo, NIVEL_INIMIGO } from './dados.js';
import { DUNGEONS_GRADE, noDungeon, dentroDeDungeon, pertoDaDungeon } from './dungeon.js';
import { TUNEL, CAVERNA } from './caverna.js';
import { guardarQueCabe, nomeItem, ehEquip, filtrado } from './progresso.js';
import { HABS, SKILL_MAX, NIVEL_SEM_TOMO } from './progresso.js';
import { sozinhoNaDungeonBot } from './regra-bot.js';

const r2 = (v) => Math.round(v * 100) / 100;
const TAU = Math.PI * 2;
const REL = { epica: 2, lendaria: 3, mitica: 4 };
const REL_ITEM = { 2: 'reliquia_epica', 3: 'reliquia_lendaria', 4: 'reliquia_mitica' };

export const Corrida = {
  gradeDungeon(id) { return DUNGEONS_GRADE.find((D) => D.id === id) || null; },
  corridaDe(j) { return j?.corrida ? this.corridas?.get(j.corrida) || null : null; },
  // dentro da grade de alguma dungeon (abaixo do teto)?
  naDungeon(c) { return !!pertoDaDungeon(c.x, c.z, (c.y || 0) + 0.3); }, // encostado na parede ainda está lá dentro
  // a corrida ativa do time de j em que ele pode entrar sem passe (ele estava no time quando o líder abriu)
  corridaDoTime(j) {
    if (!this.corridas) return null;
    for (const C of this.corridas.values()) if (!C.acabou && C.membros.has(j.id)) return C;
    return null;
  },
  // j vai abrir outra corrida: deixa a velha, com os bots dele. Sem nenhum outro jogador nela, ela acaba (quem está lá dentro sai)
  largarCorrida(C, j) {
    if (![...C.membros].some((id) => { const o = this.jogadores.get(id); return o && o !== j && !o.bot; }) && !C.aus?.size) return this.fimCorrida(C);
    const g = this.grupoTime(j);
    for (const id of [...C.membros]) {
      const o = this.jogadores.get(id); if (!o || (o !== j && this.grupoTime(o) !== g)) continue;
      if (o.corrida === C.id) { if (!o.morto && this.naDungeon(o)) this.sairDaDungeon(o, C.def); o.corrida = null; }
      C.membros.delete(id);
    }
  },
  // o líder usou o passe: abre a corrida do time (dg = DUNGEON_*: def com .corrida)
  abrirCorrida(j, def) {
    this.corridas ||= new Map();
    const D = this.gradeDungeon(def.id); if (!D) return null;
    const ids = this.grupoMissaoRep?.(j, def) || (j.time ? j.time.membros.filter((id) => this.jogadores.get(id)) : [j.id]); // missão de aliado: o time padrão de 4 (shared/reputacao.js)
    const C = { id: 'cr' + (this.nCorrida = (this.nCorrida | 0) + 1), dg: def.id, def, D, lider: j.id, membros: new Set(ids), n: Math.max(1, Math.min(CORRIDA.grupoMax, ids.length)),
      t0: this.tempo, t1: null, tFim: null, ondas: def.corrida.ondas.map((o, i) => ({ ...o, i, feita: false })), mobs: new Set(), fog: 1, dano: new Map(), chefe: null, vazia: 0, acabou: false, sairEm: null };
    this.corridas.set(C.id, C);
    j.corrida = C.id;
    return C;
  },
  // MUNDO SEPARADO (André 2026-12-09: "quando o líder, o responsável pelo time, entra na dungeon, todo mundo que tiver no
  // time é teleportado. Quem não é teleportado é expulso do time"): o líder usou o passe no selo e o time inteiro aparece no
  // salão 1 (jogadores e bots, onde estiverem). Quem não pode ir agora (caído, no criador, numa arena ou duelo, em outra
  // corrida, de barco ou navio) sai do time e da corrida.
  entrarNaDungeon(C, lider) {
    const fica = [];
    for (const id of [...C.membros]) {
      const o = this.jogadores.get(id);
      const porque = !o ? 'saiu do jogo' : o === lider ? '' : this.motivoNaoEntra(o, C);
      if (!porque) { this.levarParaDungeon(C, o); fica.push(o); continue; }
      C.membros.delete(id);
      if (o) {
        if (o.corrida === C.id) o.corrida = null;
        if (o.time && o.time === lider.time) this.sairDoTime(o, `${o.nome} não pôde entrar na dungeon (${porque}) e saiu do time`);
        if (!o.bot) this.evento({ t: 'aviso', para: o.id, texto: `O time entrou na dungeon e você ficou de fora (${porque}): saiu do time` });
      }
    }
    // quem é do time e não está no grupo da corrida (missão de aliado: o time padrão de 4) também não foi: sai do time
    for (const id of [...(lider.time?.membros || [])]) {
      if (C.membros.has(id)) continue;
      const o = this.jogadores.get(id); if (!o || o.time !== lider.time) continue;
      this.sairDoTime(o, `${o.nome} não coube no grupo da dungeon e saiu do time`);
      if (!o.bot) this.evento({ t: 'aviso', para: o.id, texto: 'O time entrou na dungeon e você não coube no grupo: saiu do time' });
    }
    C.n = Math.max(1, Math.min(CORRIDA.grupoMax, fica.length));
    return fica;
  },
  // o LÍDER voltou pelo selo para a corrida do time que ainda tem gente lá dentro (André 2026-12-14: "botei pra entrar de novo
  // na dungeon... só entrou eu sozinho, em vez de chamar todos"): a regra do mundo separado vale de novo, quem é do time agora e
  // está lá fora aparece na fogueira acesa (quem entrou no time depois também, se couber no grupo); quem não pode ir sai do time
  voltarTimeNaDungeon(C, lider) {
    const T = lider.time; if (!T || T.lider !== lider.id) return [];
    const veio = [];
    for (const id of [...T.membros]) {
      const o = this.jogadores.get(id); if (!o || o === lider || o.time !== T) continue;
      if (o.corrida === C.id && (o.morto || this.naCaverna(o))) continue; // já está lá dentro
      const porque = !C.membros.has(id) && C.membros.size >= CORRIDA.grupoMax ? 'o grupo da dungeon está cheio' : this.motivoNaoEntra(o, C);
      if (porque) {
        this.sairDoTime(o, `${o.nome} não pôde entrar na dungeon (${porque}) e saiu do time`);
        if (!o.bot) this.evento({ t: 'aviso', para: o.id, texto: `O time entrou na dungeon e você ficou de fora (${porque}): saiu do time` });
        continue;
      }
      C.membros.add(id);
      this.levarParaDungeon(C, o); veio.push(o);
    }
    return veio;
  },
  motivoNaoEntra(o, C) {
    if (o.morto) return 'caído';
    if (o.criando) return 'criando o herói';
    if (o.pvp || o.duelo || o.arena) return 'numa luta da arena';
    if (o.corrida && o.corrida !== C.id) return 'em outra dungeon';
    if (o.veiculo === 'navio' || o.veiculo === 'barquinho') return 'no mar';
    return '';
  },
  // leva j para dentro (salão 1, ou a fogueira acesa: quem volta à corrida do time pelo selo), atrás de uma tela curta no app
  levarParaDungeon(C, j) {
    const n = C.D.nos[C.fog] || C.D.nos[1], p = this.pontoNoSalao(C.D, n, 0.15, 0.55), x0 = j.x, z0 = j.z;
    if (j.montado) j.montado = null;
    this.estacionarNaEntrada(j); // na dungeon não entra carrinho (André 2026-12-26)
    Object.assign(j, { x: p.x, y: p.y, z: p.z, vy: 0, chao: true, dash: null, arrancada: null, esc: null, trava: 0, acao: null });
    j.cliente = null; j.orcT = null; j._dgOk = { x: p.x, y: p.y, z: p.z };
    j.corrida = C.id; j.dgEntrouT = this.tempo;
    if (!j.caverna) { j.caverna = { desde: this.tempo }; this.evento({ t: 'caverna', id: j.id, aberta: true }); }
    if (!j.bot) this.contaCorrida(C, j); // o contador de monstros aparece já na entrada
    // recruta com recado do clã (Esvaziar bags) largava o time no meio da dungeon e ia ao Baú (robô de cenário 14/12): entra, larga o recado
    if (j.ia) { j.ia.viagem = null; j.ia.esvaziar = null; j.ia.destrava = { x: p.x, z: p.z, t: this.tempo }; }
    this.evento({ t: 'vila', id: j.id, fase: 'chegou', x0: r2(x0), z0: r2(z0), x: r2(p.x), y: r2(p.y), z: r2(p.z), poco: 1, dg: C.dg }); // poco: a altura do servidor; dg: o app mostra a tela de entrada
    this.protegerTela(j);
  },
  // ---------- caiu com a corrida aberta (André 2026-12-25: "na hora que eu entrei, tive um desconect. Quando eu voltei, só
  // tava eu. Não veio meus bots, não veio o bot do Dário") ----------
  // Antes a corrida só conhecia a sessão antiga: quem voltava nascia fora do selo, sem corrida; os bots ficavam na antiga e,
  // na corrida nova da missão, eram expulsos do time ("em outra dungeon"). Agora quem sai do jogo vira 'aus:<conta>' em
  // C.membros, como no time (simulacao.js ausentarDoTime): a corrida e os bots esperam TIME.ausencia s lá dentro e ele volta
  // no mesmo lugar. O reinício do servidor grava a corrida (corridasParaSalvar) e ela é refeita quando ele entra.
  trocaIdCorrida(C, de, para) {
    C.membros = new Set([...C.membros].map((k) => (k === de ? para : k)));
    if (C.lider === de) C.lider = para;
    for (const M of [C.dano, C.mortes]) if (M?.has(de)) { M.set(para, M.get(de)); M.delete(de); }
    if (C.bauFalta?.delete(de)) C.bauFalta.add(para);
  },
  // o que guardar de j: estava lá dentro? onde? era a corrida da missão de clã aliado dele?
  fichaCorrida(C, j) {
    const dentro = j.corrida === C.id && (!!j.morto || !!this.naCaverna(j));
    return { conta: j.conta, dentro, p: dentro && !j.morto && this.naDungeon(j) ? { x: r2(j.x), y: r2(j.y), z: r2(j.z) } : null, cr: j.prog?.repA?.cr === C.id, ate: Date.now() + TIME.ausencia * 1000 };
  },
  ausentarDaCorrida(j) {
    if (!j || j.bot || !j.conta) return;
    for (const C of this.corridas?.values() || []) {
      if (C.acabou || !C.membros.has(j.id)) continue;
      const aus = 'aus:' + j.conta;
      (C.aus ||= {})[aus] = this.fichaCorrida(C, j);
      this.trocaIdCorrida(C, j.id, aus);
      if (j.corrida === C.id) j.corrida = null;
    }
  },
  // alguém que estava lá dentro caiu e ainda pode voltar
  esperandoNaCorrida(C) { const agora = Date.now(); return !!C?.aus && Object.values(C.aus).some((e) => e.dentro && e.ate > agora); },
  // entrou de novo (server/index.js onJoin, logo depois de adicionarJogador): salvas = as gravadas antes do reinício
  voltarACorrida(j, salvas = null) {
    if (!j || j.bot || !j.conta || j.corrida) return null;
    const aus = 'aus:' + j.conta, agora = Date.now(), minha = () => [...(this.corridas?.values() || [])].find((C) => !C.acabou && C.aus?.[aus]?.ate > agora);
    let C = minha();
    if (!C && Array.isArray(salvas)) {
      const i = salvas.findIndex((S) => S && Array.isArray(S.aus) && S.aus.some((e) => e?.conta === j.conta && e.ate > agora));
      if (i >= 0) { this.refazerCorrida(salvas.splice(i, 1)[0]); C = minha(); }
    }
    if (!C) return null;
    const e = C.aus[aus]; delete C.aus[aus]; if (!Object.keys(C.aus).length) delete C.aus;
    this.trocaIdCorrida(C, aus, j.id);
    if (e.cr) this.abriuMissaoRep?.(j, C);
    if (!e.dentro) return C;
    const p = e.p && dentroDeDungeon(e.p.x, e.p.z, e.p.y + 0.3) ? e.p : this.pontoNoSalao(C.D, C.D.nos[C.fog] || C.D.nos[1], 0.15, 0.55); // caído: a fogueira acesa
    Object.assign(j, { x: p.x, y: p.y, z: p.z, vy: 0, chao: true, corrida: C.id, caverna: { desde: this.tempo }, _dgOk: { x: p.x, y: p.y, z: p.z }, dgVoltou: true });
    return C;
  },
  // o app de quem voltou terminou de carregar (soltarEntrada) ou religou: a tela de entrada, o contador e o baú de novo
  mostrarCorrida(j, tela = true) {
    j.dgVoltou = false;
    const C = this.corridaDe(j); if (!C || C.acabou || j.bot) return;
    C.calmaAte = this.tempo + (CORRIDA.calma ?? 6); // acabou de aparecer: uns segundos antes de nascer onda nova
    if (tela && !j.morto) { this.evento({ t: 'vila', id: j.id, fase: 'chegou', x0: r2(j.x), z0: r2(j.z), x: r2(j.x), y: r2(j.y), z: r2(j.z), poco: 1, dg: C.dg }); this.protegerTela(j); }
    this.contaCorrida(C, j);
    if (C.bauFalta?.has(j.id)) { const B = this.bauDaCorrida(C); this.evento({ t: 'dg_bau_pronto', para: j.id, dg: C.dg, x: r2(B.x), y: r2(B.y), z: r2(B.z) }); }
  },
  // religou na mesma sessão (o herói ficou no mundo): se a entrada aconteceu com a internet caída, o app não soube e está lá fora
  religouNaCorrida(j) {
    const C = this.corridaDe(j); if (!C || C.acabou || j.morto) return;
    const perdeu = !this.naDungeon(j) || (j.dgEntrouT ?? -1e9) > (j.vivoT ?? this.tempo) - 2;
    if (perdeu) this.levarParaDungeon(C, j);
    this.mostrarCorrida(j, false);
  },
  // gravado com o progresso (server/index.js): as corridas com jogador de verdade, por conta (a sessão muda no reinício)
  corridasParaSalvar() {
    const r = [];
    for (const C of this.corridas?.values() || []) {
      if (C.acabou || C.cla) continue;
      const aus = [], bots = [], nomeDe = new Map();
      for (const id of C.membros) {
        const o = this.jogadores.get(id);
        if (C.aus?.[id]) { aus.push(C.aus[id]); nomeDe.set(id, id); } else if (o?.bot) { bots.push(id); nomeDe.set(id, id); } else if (o?.conta) { aus.push(this.fichaCorrida(C, o)); nomeDe.set(id, 'aus:' + o.conta); }
      }
      for (const id of C.traz?.ids || []) if (!bots.includes(id)) bots.push(id);
      if (!aus.some((e) => e.dentro)) continue;
      const pares = (M) => [...(M || [])].filter(([k]) => nomeDe.has(k)).map(([k, v]) => [nomeDe.get(k), v]);
      // onda com monstro vivo (ou por vir) volta inteira: os mortos dela saem da conta do chefe
      let mortos = C.mortos | 0; const feitas = [];
      for (const w of C.ondas) {
        if (!w.feita) continue;
        const vivos = w.chefe ? (C.tFim == null ? 1 : 0) : [...(w.vivos || [])].filter((e) => !e.morto && C.mobs.has(e)).length + (w.fila?.length || 0);
        if (!vivos || C.tFim != null) { feitas.push(w.i); continue; }
        if (!w.chefe) mortos -= Math.max(0, (w.total | 0) - vivos);
      }
      r.push({ dg: C.dg, lider: nomeDe.get(C.lider) || null, aus, bots, n: C.n, fog: C.fog, feitas, mortos: Math.max(0, mortos), mortes: pares(C.mortes), dano: pares(C.dano), seg: Math.round(this.tempo - C.t0),
        ...(C.tFim != null ? { fim: Math.round(C.tFim - C.t0), bau: [...(C.bauFalta || [])].map((k) => nomeDe.get(k)).filter(Boolean) } : {}) });
    }
    return r;
  },
  refazerCorrida(S) {
    const def = DUNGEONS.find((d) => d.id === S.dg), D = def && this.gradeDungeon(def.id); if (!D || !def.corrida) return null;
    const agora = Date.now(), aus = Object.fromEntries(S.aus.filter((e) => e?.conta && e.ate > agora).map((e) => ['aus:' + e.conta, e])), feitas = new Set(S.feitas || []), t0 = this.tempo - (S.seg || 0);
    const C = { id: 'cr' + (this.nCorrida = (this.nCorrida | 0) + 1), dg: def.id, def, D, lider: S.lider, membros: new Set([...Object.keys(aus), ...(S.bots || [])]), n: S.n || 1, aus,
      t0, t1: t0, tFim: S.fim != null ? t0 + S.fim : null, ondas: def.corrida.ondas.map((o, i) => ({ ...o, i, feita: feitas.has(i) })), mobs: new Set(), fog: S.fog || 1, mortos: S.mortos | 0,
      dano: new Map(S.dano || []), mortes: new Map(S.mortes || []), chefe: null, vazia: 0, acabou: false, sairEm: S.fim != null ? this.tempo + (CORRIDA.sairBau ?? 600) : null };
    if (S.fim != null) C.bauFalta = new Set(S.bau || []);
    C.traz = { ids: [...(S.bots || [])], ate: agora + TIME.ausencia * 1000 }; // os bots renascem no mundo de cima: voltam para dentro (juntarBotsDaCorrida)
    (this.corridas ||= new Map()).set(C.id, C);
    return C;
  },
  // depois do reinício: cada bot da corrida, quando já voltou para o time de quem está lá dentro, aparece com ele
  juntarBotsDaCorrida(C) {
    const B = C.traz; if (!B) return;
    if (!B.ids.length || B.ate <= Date.now()) { delete C.traz; return; }
    const L = this.dentroDaCorrida(C, true).find((o) => !o.bot && o.time); if (!L) return;
    B.ids = B.ids.filter((id) => {
      const b = this.jogadores.get(id); if (!b || b.time !== L.time) return true;
      if (b.corrida === C.id && this.naDungeon(b)) return false;
      if (this.motivoNaoEntra(b, C)) return true;
      C.membros.add(id); this.levarParaDungeon(C, b);
      return false;
    });
  },
  // pode entrar no time? (grupo de até 4, contando os recrutas)
  motivoCorrida(j) {
    if (j.time && j.time.membros.length > CORRIDA.grupoMax && !this.grupoMissaoRep?.(j)) return `Esta dungeon aceita no máximo ${CORRIDA.grupoMax} membros por time, e o seu tem ${j.time.membros.length}. Tire alguém do time para entrar (recruta conta 1 vaga)`;
    if (j.time && j.time.lider !== j.id) return 'Só o líder do time usa o passe. Quando ele abrir o selo, o time entra de graça';
    return '';
  },
  vagaCorrida() {
    const v0 = this.vCorrida ?? -1; if (v0 < 0) return -1;
    const usados = new Set(this.inimigos.map((e) => e.v));
    for (let v = v0; v < v0 + CORRIDA.vagas; v++) if (!usados.has(v)) return v;
    return -1;
  },
  // um ponto de chão no salão (anel entre r0 e r1 do centro), na altura do salão
  pontoNoSalao(D, n, r0, r1) {
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * TAU, d = n.r * (r0 + Math.random() * (r1 - r0)), x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d;
      const c = noDungeon(D, x, z); if (c && Math.abs(c.y - n.y) < 1.2) return { x, z, y: c.y };
    }
    const c = noDungeon(D, n.x, n.z);
    return { x: n.x, z: n.z, y: c ? c.y : n.y };
  },
  nivelOnda(C, w) {
    const [a, b] = C.def.corrida.nv || [C.def.corrida.nivel, C.def.corrida.nivel], k = C.ondas.length > 1 ? w.i / (C.ondas.length - 1) : 1;
    return Math.round(a + (b - a) * k);
  },
  criarMobCorrida(C, tipo, nivel, p, extra = {}) {
    const v = this.vagaCorrida(); if (v < 0) return null;
    const e = this.criarInimigo({ tipo, nivel, x: p.x, z: p.z, v, cr: C.id });
    const F = CORRIDA.forte;
    e.vidaMax = Math.round(e.vidaMax * F.vida * (C.def.corrida.vida ?? 1)); e.vida = e.vidaMax; e.dano = Math.round(e.dano * F.dano); // corrida.vida: dungeons mais longas (D3+)
    Object.assign(e, { y: p.y, sub: true, cr: C.id, ry: Math.random() * TAU, casa: { x: p.x, z: p.z } }, extra);
    e._dg = { x: e.x, z: e.z, y: e.y };
    C.mobs.add(e);
    return e;
  },
  nascerOnda(C, w) {
    w.feita = true;
    const n = C.D.nos[w.no], nivel = this.nivelOnda(C, w);
    if (w.chefe) return this.nascerChefe(C, w, n, nivel);
    const k = CORRIDA.mult[C.n - 1] ?? 1;
    // André 2026-12-07 ("quanto mais mob junto, mais espaçado... no corredor 1, 2 de cada vez"): de uma vez nasce só o que o
    // salão comporta (CORRIDA.areaMob m² para cada um), espaçados e do lado de lá do salão, longe de quem chegou; o resto vem
    // de CORRIDA.reforco em CORRIDA.reforco quando sobram poucos da onda (passoCorridas)
    const todos = []; for (const [tipo, q] of w.m) for (let i = 0, quantos = Math.max(1, Math.round(q * k)); i < quantos; i++) todos.push(tipo);
    for (let i = todos.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1)); [todos[i], todos[r]] = [todos[r], todos[i]]; }
    const cabe = Math.max(2, Math.floor(Math.PI * (n.r * 0.85) ** 2 / CORRIDA.areaMob));
    w.total = todos.length; w.fila = todos.slice(cabe); w.nivel = nivel; w.vivos = new Set();
    for (const tipo of todos.slice(0, cabe)) this.mobDaOnda(C, w, tipo);
    this.avisoCorrida(C, w.aviso ? w.aviso : w.elite ? 'Um Warrok guarda o salão! Cuidado' : `Emboscada! Onda ${C.ondas.filter((o) => o.feita && !o.chefe).length} de ${C.ondas.filter((o) => !o.chefe).length}`);
  },
  // um monstro da onda w num ponto livre do salão: do lado oposto ao time, a CORRIDA.longeMob m de todos do time e a 2,5 m dos outros
  mobDaOnda(C, w, tipo) {
    const n = C.D.nos[w.no], vivos = [...C.membros].map((id) => this.jogadores.get(id)).filter((j) => j && !j.morto && j.corrida === C.id);
    const cx = vivos.length ? vivos.reduce((a, j) => a + j.x, 0) / vivos.length : n.x, cz = vivos.length ? vivos.reduce((a, j) => a + j.z, 0) / vivos.length : n.z;
    const lado = Math.atan2(n.z - cz, n.x - cx); // de quem chegou para o centro do salão: os monstros ficam do lado de lá
    let melhor = null, nota = -Infinity;
    for (let t = 0; t < 18; t++) {
      const a = lado + (Math.random() - 0.5) * Math.PI * 1.2, d = n.r * (0.35 + Math.random() * 0.55), x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d;
      const c = noDungeon(C.D, x, z); if (!c || Math.abs(c.y - n.y) > 1.2) continue;
      const pj = Math.min(99, ...vivos.map((j) => Math.hypot(j.x - x, j.z - z))), pm = Math.min(99, ...[...C.mobs].map((e) => Math.hypot(e.x - x, e.z - z)));
      const v = Math.min(pj, CORRIDA.longeMob) * 2 + Math.min(pm, 2.5) * 3;
      if (v > nota) { nota = v; melhor = { x, z, y: c.y }; }
      if (pj >= CORRIDA.longeMob && pm >= 2.5) break;
    }
    const e = this.criarMobCorrida(C, tipo, w.nivel, melhor || this.pontoNoSalao(C.D, n, 0.35, 0.9));
    if (e) { w.vivos.add(e); e.dgOnda = 1; } // conta no contador do chefe (mobCorridaMorreu); os ajudantes que o chefe chama não
    return e;
  },
  nascerChefe(C, w, n, nivel) {
    const B = BOSSES_MUNDO[w.chefe]; if (!B) return;
    const p = this.pontoNoSalao(C.D, n, 0, 0.2);
    const e = this.criarMobCorrida(C, B.tipo, B.nivel, p); if (!e) return;
    const kv = CORRIDA.vidaChefe[C.n - 1] ?? 1;
    e.vidaMax = Math.round(statusInimigo(B.tipo, B.nivel).vida / (NIVEL_INIMIGO.vidaMobs ?? 1) * B.vida * kv * (C.def.corrida.vida ?? 1));
    e.vida = e.vidaMax; e.dano = Math.round(statusInimigo(B.tipo, B.nivel).dano * B.dano);
    Object.assign(e, { bm: w.chefe, nome: B.nome, esc: B.esc, bmEsc: B.esc, skillCd: 4, skillI: 0, skillSeq: 0, furia: false, semAlvo: 0, arena: { x: n.x, z: n.z, r: n.r * 0.95 }, chefeDg: true });
    C.chefe = e;
    for (const id of C.membros) { const j = this.jogadores.get(id); if (j && !j.bot) this.evento({ t: 'anuncio', para: id, cab: 'CHEFE DA DUNGEON', titulo: `${B.nome}, ${B.titulo} · Nv ${B.nivel}`, cor: 'boss' }); }
    this.avisoCorrida(C, `${B.nome}, ${B.titulo}, acordou!`);
  },
  // o chefe da dungeon uivou: chama os ajudantes dele (B.invoca) do lado dele, na mesma corrida
  invocarDaCorrida(b) {
    const C = this.corridas?.get(b.cr), B = BOSSES_MUNDO[b.bm]; if (!C || !B?.invoca) return;
    let vivos = 0; for (const e of C.mobs) if (!e.morto && e !== b) vivos++;
    if (vivos >= 4) return; // já tem gente demais em volta dele
    const n = C.D.nos[C.ondas.find((o) => o.chefe)?.no ?? 0];
    for (const tipo of B.invoca) this.criarMobCorrida(C, tipo, Math.max(1, B.nivel - 2), this.pontoNoSalao(C.D, n, 0.3, 0.7));
  },
  avisoCorrida(C, texto) { for (const id of C.membros) { const j = this.jogadores.get(id); if (j && !j.bot && j.corrida === C.id) this.evento({ t: 'aviso', para: id, texto }); } },
  // o chão do monstro é o da dungeon: não sai da grade, não sobe paredão (mais de 1,3 m) e não pula no abismo
  prenderNaDungeon(c) {
    const C = this.corridas?.get(c.cr), D = C?.D || DUNGEONS_GRADE[0]; if (!D) return;
    const q = noDungeon(D, c.x, c.z), u = c._dg || { x: c.x, z: c.z, y: c.y };
    if (!q || q.y > u.y + 1.3 || q.y < u.y - 1.6) { c.x = u.x; c.z = u.z; c.y = u.y; return; }
    c.y = q.y; c._dg = { x: c.x, z: c.z, y: c.y };
  },
  prenderJogadorNaDungeon(j, C) {
    if (this.naDungeon(j)) { if (dentroDeDungeon(j.x, j.z, (j.y || 0) + 0.3)) j._dgOk = { x: j.x, y: j.y, z: j.z }; return; } // o lugar bom: no chão (não encostado na rocha)
    const b = j._dgOk; if (!b) return;
    const D = C.D, cx = Math.max(D.caixa[0], Math.min(D.caixa[2], j.x)), cz = Math.max(D.caixa[1], Math.min(D.caixa[3], j.z));
    if (Math.hypot(j.x - cx, j.z - cz) > 30) return; // foi para longe de verdade (outro caminho: totem, vila): não é a parede
    const x0 = j.x, z0 = j.z;
    console.warn(`dungeon: ${j.nome} fora da grade em x ${Math.round(j.x)} y ${Math.round(j.y)} z ${Math.round(j.z)} -> volta para dentro`);
    Object.assign(j, { x: b.x, y: b.y, z: b.z, vy: 0, chao: true, dash: null, arrancada: null, esc: null });
    j.cliente = null; j.orcT = null;
    if (!j.caverna) j.caverna = { desde: this.tempo };
    this.evento({ t: 'vila', id: j.id, fase: 'chegou', x0: r2(x0), z0: r2(z0), x: r2(b.x), y: r2(b.y), z: r2(b.z), poco: 1 });
  },
  // dano de um herói num monstro da corrida (para a janela de DPS)
  danoCorrida(alvo, de, n) {
    const C = this.corridas?.get(alvo.cr); if (!C || !de || de.tipo !== 'jogador') return;
    C.t1 ??= this.tempo;
    C.dano.set(de.id, (C.dano.get(de.id) || 0) + n);
  },
  // CONTADOR DE MONSTROS (André 2026-12-14: "senão a gente passa direto correndo e mata o boss só"): o chefe só nasce
  // depois que o time mata CORRIDA.chefeMin dos monstros das ondas. O total é o plano da corrida (as ondas com CORRIDA.mult
  // do tamanho do time, como nascerOnda), contado também o que ainda não nasceu; o app mostra "Monstros m / t".
  totalMobsCorrida(C) {
    const k = CORRIDA.mult[C.n - 1] ?? 1;
    let t = 0;
    for (const w of C.ondas) if (!w.chefe) for (const [, q] of w.m || []) t += Math.max(1, Math.round(q * k));
    return t;
  },
  minMobsCorrida(C) { return Math.ceil(this.totalMobsCorrida(C) * (CORRIDA.chefeMin ?? 0)); },
  chefeLiberado(C) { return (C.mortos | 0) >= this.minMobsCorrida(C); },
  contaCorrida(C, so = null) { // o contador na tela de quem é de gente (so: só para ele, quando entra)
    const ev = { t: 'dg_conta', m: C.mortos | 0, tot: this.totalMobsCorrida(C), min: this.minMobsCorrida(C), fim: C.tFim != null ? 1 : 0 };
    for (const id of so ? [so.id] : C.membros) { const j = this.jogadores.get(id); if (j && !j.bot && j.corrida === C.id) this.evento({ ...ev, para: id }); }
  },
  mobCorridaMorreu(c) {
    const C = this.corridas?.get(c.cr);
    if (C) {
      C.mobs.delete(c);
      if (c === C.chefe) this.vitoriaCorrida(C);
      else if (c.dgOnda && C.tFim == null) {
        const antes = this.chefeLiberado(C);
        C.mortos = (C.mortos | 0) + 1;
        this.contaCorrida(C);
        if (!antes && this.chefeLiberado(C)) this.avisoCorrida(C, 'Monstros suficientes! O chefe espera no salão dele');
      }
    }
    this.depois(CORRIDA.corpo, () => { const i = this.inimigos.indexOf(c); if (i >= 0) this.inimigos.splice(i, 1); });
  },
  // quem do time está lá dentro agora (vivo ou esperando renascer na fogueira)
  dentroDaCorrida(C, vivo = false) {
    const l = [];
    for (const id of C.membros) { const j = this.jogadores.get(id); if (j && j.corrida === C.id && (!vivo || !j.morto) && (j.morto || this.naCaverna(j))) l.push(j); }
    return l;
  },
  // j caiu: fica na corrida (renasce na fogueira) se alguém do time ainda está de pé lá dentro
  // André 2026-12-07 ("juntou o passe, morre, renasce lá fora... é zoado"): cada um renasce CORRIDA.vidas vezes na última
  // fogueira acesa (ou na entrada), mesmo com o time inteiro caído; depois disso vai para o totem. Acaba quando ninguém tem mais vida
  ficaNaCorrida(j) {
    const C = this.corridaDe(j); if (!C || C.acabou) return false;
    const V = CORRIDA.vidas, n = ((C.mortes ||= new Map()).get(j.id) || 0) + 1; C.mortes.set(j.id, n);
    const aviso = (texto) => { if (!j.bot) this.evento({ t: 'aviso', para: j.id, texto }); };
    if (n <= V) { aviso(n < V ? `Você caiu (${n} de ${V}). Renasce na fogueira` : `Você caiu (${n} de ${V}). Renasce na fogueira pela última vez`); return true; }
    j.corrida = null;
    if (!this.esperandoNaCorrida(C) && !this.dentroDaCorrida(C).some((o) => o !== j && (C.mortes.get(o.id) || 0) <= V)) { this.fimCorrida(C, 'Todo o time gastou os renascimentos. A corrida acabou e o passe foi gasto'); return false; }
    aviso(`Você gastou os ${V} renascimentos desta dungeon e voltou para fora. O time segue lá dentro`);
    return false;
  },
  // onde j renasce (a fogueira acesa) ou null (a corrida acabou: o renascer de sempre)
  fogueiraCorrida(j) {
    const C = this.corridaDe(j); if (!C || C.acabou) { j.corrida = null; return null; }
    const n = C.D.nos[C.fog];
    return this.pontoNoSalao(C.D, n, 0, 0.3);
  },
  vitoriaCorrida(C) {
    C.tFim = this.tempo; C.sairEm = this.tempo + CORRIDA.sair;
    for (const e of C.mobs) { const i = this.inimigos.indexOf(e); if (i >= 0 && e !== C.chefe) { this.inimigos.splice(i, 1); this.evento({ t: 'nevoa_some', x: r2(e.x), y: r2(e.y || 0), z: r2(e.z) }); } }
    C.mobs.clear();
    const dur = Math.max(1, C.tFim - (C.t1 ?? C.t0)), lista = [];
    for (const id of C.membros) { const j = this.jogadores.get(id); if (!j) continue; const d = Math.round(C.dano.get(id) || 0); lista.push({ id, nome: j.nome || '?', bot: j.bot ? 1 : 0, dano: d, dps: Math.round(d / dur), vis: j.visual || null, ap: j.aparencia || null }); }
    lista.sort((a, b) => b.dano - a.dano);
    const total = Math.round(C.tFim - C.t0);
    // BAÚ DE VERDADE (André 2026-12-09: "o baú devia ser clicável... no final da última sala, você clica e aí pega os
    // drops"): o baú fica na sala do chefe (bauDaCorrida, o app desenha no mesmo ponto: dungeon.gd); cada jogador abre o
    // seu com o botão Abrir. Bot do time ganha o dele na hora. Quem sai sem abrir (botão Sair, fim do tempo, corrida
    // acabou) recebe tudo do mesmo jeito: nada se perde
    const B = this.bauDaCorrida(C);
    C.bauFalta = new Set();
    for (const id of C.membros) {
      const j = this.jogadores.get(id); if (!j || j.corrida !== C.id) continue;
      if (j.bot) { this.bauCorrida(C, j); continue; }
      C.bauFalta.add(id);
      this.evento({ t: 'dg_ranking', para: id, nome: C.def.nome, tempo: total, l: lista.slice(0, CORRIDA.grupoMax) });
      this.evento({ t: 'dg_bau_pronto', para: id, dg: C.dg, x: r2(B.x), y: r2(B.y), z: r2(B.z) });
    }
    if (C.bauFalta.size) C.sairEm = this.tempo + (CORRIDA.sairBau ?? 600);
    this.avisoCorrida(C, C.bauFalta.size ? 'Vitória! O baú está na sala do chefe' : `Vitória! Em ${Math.round(CORRIDA.sair)} s o selo leva todos para fora`);
    this.vitoriaMissaoRep?.(C); // missão do dia de clã aliado: Dungeon (shared/reputacao.js)
  },
  // onde fica o baú: na sala do chefe, meio raio para o lado +z do centro (o chefe nasce no meio). O app faz a mesma
  // conta (dungeon.gd _bau) com o mesmo chefe (dungeons.json chefe)
  bauDaCorrida(C) {
    const no = C.def.corrida.ondas.find((o) => o.chefe)?.no ?? C.D.nos.length - 1, n = C.D.nos[no];
    const c = noDungeon(C.D, n.x, n.z + n.r * 0.55);
    return c ? { x: n.x, z: n.z + n.r * 0.55, y: c.y } : { x: n.x, z: n.z, y: noDungeon(C.D, n.x, n.z)?.y ?? n.y };
  },
  // botão Abrir do baú (app: main.gd bau_dg): perto do baú, depois da vitória, uma vez por corrida
  abrirBauDungeon(id) {
    const j = this.jogadores.get(id); if (!j || j.morto) return false;
    const C = this.corridaDe(j);
    if (!C || !C.bauFalta?.has(id)) return false;
    const B = this.bauDaCorrida(C);
    if (Math.hypot(j.x - B.x, j.z - B.z) > (CORRIDA.bauPerto ?? 4) + 1.5) { this.evento({ t: 'aviso', para: id, texto: 'Chegue perto do baú para abrir' }); return false; }
    this.entregarBau(C, j);
    // abriu o baú: em CORRIDA.sair s o selo leva ELE para fora, com contagem na tela (app: dungeon_fim.gd saida). Quem
    // ainda não abriu o dele continua lá (o selo espera até sairBau); abriu o último, a corrida acaba no mesmo tempo
    j.dgSairEm = this.tempo + CORRIDA.sair;
    this.evento({ t: 'dg_sair', para: id, s: CORRIDA.sair });
    if (!C.bauFalta.size) C.sairEm = Math.min(C.sairEm ?? Infinity, this.tempo + CORRIDA.sair);
    return true;
  },
  // dá o baú que ainda estava fechado (abriu, saiu ou a corrida acabou)
  entregarBau(C, j) {
    if (!C?.bauFalta?.has(j.id)) return;
    C.bauFalta.delete(j.id);
    this.bauCorrida(C, j);
  },
  // o baú de um herói: tudo direto na mochila; o app mostra só os ícones (dg_bau)
  bauCorrida(C, j) {
    const p = j.prog, cfg = C.def.corrida, ganhou = [];
    const por = (it) => { if (filtrado(p, it)) return; const q = guardarQueCabe(p.mochila, it); if (q) ganhou.push({ k: it.k, n: q, r: it.r ?? -1 }); if (q < (it.n || 1)) this.evento({ t: 'aviso', para: j.id, texto: `Mochila cheia! ${nomeItem(it)} ficou no baú` }); };
    const st = ((p.dg ||= {})[C.dg] ||= { v: 0, pity: 0 });
    const ouro = Math.round((cfg.nv?.[1] || cfg.nivel) * (25 + Math.random() * 15));
    p.ouro += ouro; this.caixa?.(j, 'dungeon', ouro);
    const pecas = Object.keys(ITENS).filter(ehEquip);
    por({ k: pecas[Math.floor(Math.random() * pecas.length)], r: 1 }); // 1 peça Rara garantida
    por({ k: 'pocao', n: CORRIDA.pocao[0] + Math.floor(Math.random() * (CORRIDA.pocao[1] - CORRIDA.pocao[0] + 1)) });
    const cat = () => (Math.random() < 0.5 ? CATALISADOR.arma : CATALISADOR.armadura);
    if (cfg.catEpico) por({ k: cat()[1], n: 1 });
    if (cfg.pedras) { const u = Math.random(), L = cfg.pedras.lendaria || 0, E = cfg.pedras.epica || 0; por({ k: cat()[u < L ? 2 : u < L + E ? 1 : 0], n: 1 }); } // 1 pedra em degraus (André 2026-12-22)
    if (!j.bot && Math.random() < LORE.drop.dungeon) this.loreDrop?.(j, por); // roupa de Lore (André 2026-12-16: 20%)
    if (Math.random() < (cfg.mitico || 0)) { por({ k: cat()[3], n: 1 }); this.anunciarTela('CATALISADOR MÍTICO', `${j.nome} ganhou um no baú de ${C.def.nome}!`, 'mitico'); }
    if (Math.random() < CORRIDA.tomo) {
      const sk = Object.keys(HABS).filter((k) => HABS[k].tomo && HABS[k].libera <= p.nivel && (p.habs[k]?.nv || 1) < SKILL_MAX);
      if (sk.length) { const h = sk[Math.floor(Math.random() * sk.length)]; por({ k: 'tomo', h, nv: Math.max(NIVEL_SEM_TOMO + 1, (p.habs[h]?.nv || 1) + 1), n: 1 }); }
    }
    // relíquia em camadas: da mais alta para baixo, a 1ª que sair; só a mais alta tem pity; 1ª vitória garante a de baixo
    const camadas = Object.entries(cfg.reliquias || {}).map(([k, ch]) => [REL[k], ch]).sort((a, b) => b[0] - a[0]);
    let rel = 0;
    camadas.forEach(([r, ch], i) => { if (!rel && Math.random() < ch + (i === 0 ? st.pity : 0)) rel = r; });
    if (!rel && st.v === 0 && camadas.length) rel = camadas[camadas.length - 1][0];
    if (camadas.length) st.pity = rel === camadas[0][0] ? 0 : Math.min(1, +(st.pity + CORRIDA.pity).toFixed(3));
    st.v++;
    if (rel) {
      p.rel ||= {}; p.rel[rel] = (p.rel[rel] || 0) + 1;
      ganhou.unshift({ k: REL_ITEM[rel], n: 1, r: rel, rel: 1 });
      if (rel >= 3) this.anunciarTela(rel === 4 ? 'RELÍQUIA MÍTICA' : 'RELÍQUIA LENDÁRIA', `${j.nome} achou uma no baú de ${C.def.nome}!`, rel === 4 ? 'mitico' : 'boss');
    }
    j.progSujo = true;
    if (!j.bot) this.evento({ t: 'dg_bau', para: j.id, ouro, itens: ganhou });
    this.aoCorrida?.(j, { dg: C.dg, seg: Math.round(C.tFim - C.t0), ok: true, itens: ganhou.map(({ k, n, r }) => ({ k, n, r })) }); // relatório das 9h (server/medidor.js)
    this.avisarProg(j);
  },
  // tira j da dungeon: para fora do selo, no túnel da dungeon dela (o mesmo "chegou" da volta para a vila)
  // fora: 3 m para fora da boca da gruta, já no chão de cima (bot esquecido lá dentro, regra-bot.js sozinhoNaDungeonBot: no
  // túnel ele tentaria andar reto até o destino, para dentro da rocha, e voltaria para a dungeon)
  // botão "Sair da dungeon" do app (André 2026-12-08: "tô aqui na sala preso, sem botão de sair da dungeon"): vivo, dentro
  // da dungeon e fora de luta, sai pelo selo. Depois do chefe leva junto os bots do time que estão lá dentro (sem outro
  // jogador lá); no meio da corrida sai só ele e a corrida segue para quem ficou (o passe já foi gasto)
  sairDungeonPedido(id) {
    const j = this.jogadores.get(id); if (!j || j.morto || j.criando || !j.caverna) return false;
    const aviso = (texto) => { this.evento({ t: 'aviso', para: id, texto }); return false; };
    if (!this.naDungeon(j)) return aviso('Você não está dentro de uma dungeon');
    // em luta = monstro vivo a até CORRIDA.sairLivre m, na mesma altura (o app esconde o botão com a mesma regra: main.gd monstro_perto)
    const L = CORRIDA.sairLivre ?? 10;
    if (this.inimigos.some((e) => !e.morto && Math.abs((e.y || 0) - (j.y || 0)) < 4 && Math.hypot(e.x - j.x, e.z - j.z) < L)) return aviso('Em luta! Saia da dungeon quando a luta acabar');
    const C = this.corridaDe(j);
    // sem corrida (acabou, ou nunca teve): a dungeon de onde ele está, para sair pelo túnel certo e não pelo da Montanha
    const def = C?.def || DUNGEONS.find((d) => DUNGEONS_GRADE.some((D) => D.id === d.id && pertoDaDungeon(j.x, j.z, (j.y || 0) + 0.3) && noDungeon(D, j.x, j.z)));
    this.sairDaDungeon(j, def);
    if (C) {
      const dentro = this.dentroDaCorrida(C);
      if (!dentro.some((o) => !o.bot)) for (const b of dentro) if (b.bot && !b.morto) this.sairDaDungeon(b, def); // o time vem junto
this.evento({ t: 'aviso', para: id, texto: C.sairEm != null ? 'Você saiu da dungeon' : 'Você saiu da dungeon. A corrida segue para quem ficou lá dentro' });
    }
    return true;
  },
  sairDaDungeon(j, def, fora = false) {
    fora ||= !!j.bot; // bot nunca fica no túnel (simulado de guerra 26/12: acabada a corrida ele ia reto para o campo, contra a rocha, e ficava horas preso lá)
    def ??= this.corridaDe(j)?.def;
    const T = def?.T || TUNEL, porta = def?.porta ?? CAVERNA.porta, passo = T.def?.passo || CAVERNA.passo;
    const A = T.amostras;
    let a = A[Math.max(0, Math.min(A.length - 1, Math.round((porta - 4) / passo)))];
    if (fora) { const b = A[Math.min(A.length - 1, 3)], dx = A[0].x - b.x, dz = A[0].z - b.z, n = Math.hypot(dx, dz) || 1; a = { x: A[0].x + dx / n * 3, z: A[0].z + dz / n * 3, y: A[0].y }; }
    const x0 = j.x, z0 = j.z, x = a.x + (Math.random() - 0.5) * 1.5, z = a.z + (Math.random() - 0.5) * 1.5, y = this.terreno.altura(x, z, a.y + 1);
    Object.assign(j, { x, y, z, vy: 0, chao: true, dash: null, arrancada: null, esc: null, trava: 0, acao: null });
    j.cliente = null; j.orcT = null;
    if (j.caverna) { j.caverna = null; this.evento({ t: 'caverna', id: j.id, aberta: false }); }
    { const C = this.corridas?.get(j.corrida); if (C) this.entregarBau(C, j); } // saiu sem abrir o baú: ganha do mesmo jeito
    j.corrida = null; j.dgSairEm = null;
    this.evento({ t: 'vila', id: j.id, fase: 'chegou', x0: r2(x0), z0: r2(z0), x: r2(x), y: r2(y), z: r2(z), poco: 1 }); // poco: o app usa a altura do servidor (o túnel fica debaixo do morro; sem ela o herói aparecia lá em cima, fora da dungeon, e voltava atravessando a parede; André 2026-12-07)
  },
  fimCorrida(C, porque = '') {
    if (C.acabou) return;
    C.acabou = true;
    if (C.tFim == null) for (const id of C.membros) { const j = this.jogadores.get(id); if (j) this.aoCorrida?.(j, { dg: C.dg, seg: Math.round(this.tempo - C.t0), ok: false, itens: [] }); } // corrida perdida (relatório das 9h)
    for (const e of C.mobs) { const i = this.inimigos.indexOf(e); if (i >= 0) this.inimigos.splice(i, 1); }
    C.mobs.clear();
    if (porque) this.avisoCorrida(C, porque);
    // quem ainda está lá dentro sai pelo selo (2026-12-07: a corrida perdida deixava o herói preso no salão fechado do poço)
    for (const id of C.membros) { const j = this.jogadores.get(id); if (j) this.entregarBau(C, j); } // baú fechado: entrega
    for (const id of C.membros) { const j = this.jogadores.get(id); if (j && j.corrida === C.id) { if (!j.morto && this.naDungeon(j)) this.sairDaDungeon(j, C.def); j.corrida = null; } } // quem caiu renasce no totem (a corrida acabou)
    this.corridas.delete(C.id);
  },
  // bot que ficou na dungeon sem nenhum jogador da corrida lá dentro sai pelo selo (regra única: shared/regra-bot.js
  // sozinhoNaDungeonBot). Uma vez por segundo, com ou sem corrida aberta (a corrida dele pode já ter acabado)
  passoBotsNaDungeon(dt) {
    this._bdT = (this._bdT ?? 0) - dt; if (this._bdT > 0) return;
    const P = 1 - this._bdT; this._bdT = 1;
    for (const j of this.jogadores.values()) if (j.bot && !(j.corrida && this.esperandoNaCorrida(this.corridaDe(j)))) sozinhoNaDungeonBot(this, j, P); // o jogador caiu e pode voltar: espera lá dentro
  },
  // uma vez por passo do servidor
  passoCorridas(dt) {
    if (!this.corridas?.size) return;
    this._crT = (this._crT ?? 0) - dt; if (this._crT > 0) return;
    const P = 0.25 - this._crT; this._crT = 0.25;
    for (const C of [...this.corridas.values()]) {
      // recruta e amigo do time que entraram atrás do líder ganham a corrida
      for (const id of C.membros) { const j = this.jogadores.get(id); if (j && !j.morto && !j.corrida && j.caverna && this.naDungeon(j)) j.corrida = C.id; }
      if (C.aus) { const agora = Date.now(); for (const [k, e] of Object.entries(C.aus)) if (e.ate <= agora) { delete C.aus[k]; C.membros.delete(k); C.bauFalta?.delete(k); } if (!Object.keys(C.aus).length) delete C.aus; } // não voltou no prazo
      this.juntarBotsDaCorrida(C);
      let dentro = this.dentroDaCorrida(C);
      if (dentro.some((j) => j.dgSairEm != null && this.tempo >= j.dgSairEm && !j.morto)) { // abriu o baú e a contagem acabou
        for (const j of dentro) if (j.dgSairEm != null && this.tempo >= j.dgSairEm && !j.morto) this.sairDaDungeon(j, C.def);
        dentro = this.dentroDaCorrida(C);
      }
      if (C.sairEm != null) {
        if (this.tempo >= C.sairEm) { for (const j of dentro) if (!j.morto) this.sairDaDungeon(j, C.def); this.fimCorrida(C); }
        continue;
      }
      if (!dentro.length && this.esperandoNaCorrida(C)) { C.vazia = 0; continue; } // caiu: a corrida espera por ele
      if (!dentro.length) { C.vazia += P; if (C.vazia >= CORRIDA.esvazia) this.fimCorrida(C); continue; }
      C.vazia = 0;
      const vivos = dentro.filter((j) => !j.morto && this.naDungeon(j));
      // preso no mundo da dungeon (André 2026-12-09: "entrei dentro da parede... apareci lá fora da montanha"): quem é da
      // corrida e está de pé fica dentro da grade; se aparecer fora dela (atravessou a parede, caiu por um buraco), volta para
      // o último lugar bom lá dentro. Sair é só pelo botão Sair, no fim da corrida ou gastando os renascimentos
      for (const id of C.membros) { const j = this.jogadores.get(id); if (j && j.corrida === C.id && !j.morto) this.prenderJogadorNaDungeon(j, C); }
      for (const w of C.ondas) { // reforço da onda grande: quando sobram poucos, vêm mais CORRIDA.reforco
        if (!w.fila?.length) continue;
        for (const e of w.vivos) if (e.morto || !this.inimigos.includes(e)) w.vivos.delete(e);
        if (w.vivos.size <= 1) for (const tipo of w.fila.splice(0, CORRIDA.reforco)) this.mobDaOnda(C, w, tipo);
      }
      const jogando = C.cla || dentro.some((j) => !j.bot && !this.entrando(j)); // caído ou ainda carregando: os bots não acordam onda nova
      for (const w of C.ondas) {
        if (w.feita || !jogando || this.tempo < (C.calmaAte ?? 0)) continue;
        if (w.apos != null && !C.ondas.some((o) => o.no === w.apos && o.feita)) continue; // salão em cima de outro (o 14 do Cristal fica sobre o 1): só depois da onda de antes
        if (w.no === 1 && this.tempo < C.t0 + (CORRIDA.calma ?? 6)) continue; // o time acabou de aparecer no salão 1: uns segundos de calma (a tela de entrada)
        const n = C.D.nos[w.no];
        if (vivos.some((j) => Math.hypot(j.x - n.x, j.z - n.z) < n.r + CORRIDA.chega && Math.abs((j.y || 0) - n.y) < 6)) {
          if (w.chefe && !this.chefeLiberado(C)) { // chegou no chefe sem matar o bastante: ele não nasce (aviso a cada 20 s)
            if (this.tempo >= (C.avisoChefe ?? 0)) { C.avisoChefe = this.tempo + 20; const f = this.minMobsCorrida(C) - (C.mortos | 0); this.avisoCorrida(C, `O chefe só aparece com ${this.minMobsCorrida(C)} monstros mortos. Faltam ${f}`); }
            continue;
          }
          this.nascerOnda(C, w);
        }
      }
      for (const f of C.def.corrida.fogueiras || []) {
        if (C.fog === f) continue;
        const n = C.D.nos[f];
        if (vivos.some((j) => Math.hypot(j.x - n.x, j.z - n.z) < n.r && Math.abs((j.y || 0) - n.y) < 4)) { C.fog = f; this.avisoCorrida(C, 'Fogueira acesa: quem cair volta aqui'); }
      }
    }
  },
  // relíquia que serve para evoluir para a raridade r (só a da mesma raridade: a Mítica não é gasta num Épico)
  reliquiaPara(p, r) { return (p?.rel?.[r] || 0) > 0 ? r : 0; },
};
