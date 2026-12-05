// Reputação com os outros clãs (André 2026-12-04, thread "Criar reputação com clãs aliados da Chama").
// "Eles não eram para ser meus recrutas... eu queria que até eles poderiam me ajudar, mas com alguma exigência":
// - a reputação é por clã (0 a REPUTACAO.max), em níveis (Neutro, Conhecido, Amigo, Aliado, Irmão de armas);
// - sobe só com a missão do dia daquele clã (próximas partes) e cai só com o tempo sem missão (REPUTACAO.cai);
// - cada nível dá um tempo por semana com aquele clã (REPUTACAO.semana): o líder dele (com os recrutas que ele traz) fica no
//   time enquanto sobrar tempo, e o relógio corre só com ele no time. Zerou, ele sai. Volta cheio na segunda 00h (Brasília).
//   Com ele é só time (André 2026-12-04: "clicou no líder, não aparece nada"): o app não mostra tarefa nenhuma para ele.
// - clã de nível mais alto pede mais pontos para cada nível (REPUTACAO.multCla).
// A conta fica no prog de quem chama (prog.rep[id do clã] = { r, u, q, sem, us }), igual para jogador ou bot líder.
// Quem decide se o bot topa é a regra única dos bots (shared/regra-bot.js, ajudaAliadaTime); aqui só a conta.
import { territorioDe } from './base.js';
import { REPUTACAO, CLAS_NPC, CACA, TIPOS_INIMIGO, DUNGEONS } from './dados.js';
import { guardar, tirar, contar } from './progresso.js';
import { liderDoClaCtx, diaBrasilia } from './regra-bot.js';

const DIA = 86400e3;
// quanto o clã de nível nv multiplica os pontos pedidos (clã mais alto pede mais, André 2026-12-04)
export function multRep(nv) { const M = REPUTACAO.multCla; return M[Math.max(1, Math.min(M.length - 1, nv | 0 || 1))]; }
// o nível (índice em REPUTACAO.niveis) de r pontos com um clã de multiplicador m
export function nivelRep(r, m = 1) { let i = 0; REPUTACAO.niveis.forEach((N, k) => { if ((r || 0) >= Math.round(N.min * m)) i = k; }); return i; }
// a semana de Brasília (começa na segunda 00h): a data da segunda, 'AAAA-MM-DD'
export function semanaBrasilia(t = Date.now()) {
  const d = new Date(t - 3 * 3600e3), dow = (d.getUTCDay() + 6) % 7; // 0 = segunda
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow)).toISOString().slice(0, 10);
}
// a ficha de quem com o clã cid (cria com 0); a semana virou: o tempo usado zera
export function fichaRep(prog, cid, agora = Date.now()) {
  const P = (prog.rep ||= {}), R = (P[cid] ||= { r: 0, u: agora, q: 0, sem: '', us: 0 });
  const sem = semanaBrasilia(agora); if (R.sem !== sem) { R.sem = sem; R.us = 0; }
  return R;
}
// a reputação cai depois de cai.dias sem missão daquele clã (porDia por dia a mais)
export function quedaRep(R, agora = Date.now()) {
  const dias = Math.floor((agora - (R.u || agora)) / DIA) - REPUTACAO.cai.dias;
  if (dias > (R.q || 0)) { R.r = Math.max(0, (R.r || 0) - REPUTACAO.cai.porDia * (dias - (R.q || 0))); R.q = dias; }
  return R;
}
// segundos que ainda sobram nesta semana com esse clã
export function saldoSemana(R, m = 1) { return Math.max(0, (REPUTACAO.semana[nivelRep(R.r, m)] || 0) - (R.us || 0)); }

export const Reputacao = {
  // o clã bot cid (CLAS_NPC)
  claRep(cid) { return CLAS_NPC.find((o) => o.id === cid) || null; },
  // o multiplicador de pontos do clã cid agora (pelo nível do clã)
  multCla(cid) { return multRep(this.clasNpc?.[cid]?.nv || 1); },
  // a ficha de j com cid, já com a queda e a semana em dia
  repCom(j, cid, agora = Date.now()) { return quedaRep(fichaRep(j.prog, cid, agora), agora); },
  // ganha reputação com o clã cid (missão do dia). Só sobe: perder é só com o tempo
  ganharRep(j, cid, n, agora = Date.now()) {
    if (!j?.prog || !this.claRep(cid) || !(n > 0)) return null;
    const m = this.multCla(cid), R = this.repCom(j, cid, agora), antes = nivelRep(R.r, m);
    R.r = Math.min(Math.round(REPUTACAO.max * m), (R.r || 0) + n); R.u = agora; R.q = 0;
    j.progSujo = true;
    const depois = nivelRep(R.r, m);
    if (depois !== antes && !j.bot) this.evento({ t: 'aviso', para: j.id, texto: `${this.claRep(cid).n}: agora você é ${REPUTACAO.niveis[depois].n}` });
    return R;
  },
  // pode ter o clã cid no time agora? '' = pode; senão o aviso
  podeChamarCla(j, cid, agora = Date.now()) {
    if (!REPUTACAO.ligado) return '';
    const C = this.claRep(cid); if (!C || !j?.prog) return 'Esse clã não ajuda agora';
    const R = this.repCom(j, cid, agora), m = this.multCla(cid);
    if (nivelRep(R.r, m) < 1) return `Sua reputação com ${C.n} ainda é Neutro. Faça as missões do clã para virar Conhecido`;
    if (saldoSemana(R, m) <= 0) return `Acabou seu tempo com ${C.n} nesta semana. Volta na segunda`;
    return '';
  },
  // ele entrou no time de j: o relógio daquele clã começa a correr
  comecarAjudaCla(j, cid, botId, agora = Date.now()) {
    if (!REPUTACAO.ligado || !j?.prog || !this.claRep(cid) || !botId) return;
    (this.ajudasCla ||= new Map()).set(botId, { jid: j.id, conta: j.conta, cid, t: agora });
    if (!j.bot && j.prog.repA?.cid !== cid) this.evento({ t: 'aviso', para: j.id, texto: `${this.claRep(cid).n} veio ajudar: sobram ${Math.ceil(saldoSemana(this.repCom(j, cid, agora), this.multCla(cid)) / 60)} min nesta semana` });
  },
  // a cada 5 s: desconta o tempo do clã que está no time; zerou (ou quem chamou saiu), o líder sai do time
  passoReputacao(agora = Date.now()) {
    this.passoMissaoRep(agora);
    if (!this.ajudasCla?.size || this.tempo < (this.repT ?? 0)) return;
    this.repT = this.tempo + 5;
    const vistos = new Set();
    for (const [botId, A] of [...this.ajudasCla]) {
      const ctx = this.amigosIa?.find((x) => x.amiga?.id === botId), a = ctx?.amiga, j = this.jogadores.get(A.jid);
      if (!a || !j || j.conta !== A.conta || !(a.time && a.time === j.time)) { this.ajudasCla.delete(botId); continue; } // saiu do time por outro caminho
      if (j.prog.repA?.cid === A.cid) { A.t = agora; continue; } // na missão do dia dele: não gasta o tempo da semana
      const R = this.repCom(j, A.cid, agora), k = j.id + '|' + A.cid;
      if (!vistos.has(k)) { vistos.add(k); R.us = (R.us || 0) + Math.max(0, (agora - A.t) / 1000); j.progSujo = true; } // o clã conta uma vez, não por bot
      A.t = agora;
      if (saldoSemana(R, this.multCla(A.cid)) > 0) continue;
      this.ajudasCla.delete(botId);
      ctx.sairTimeAmiga(j.id);
      if (!j.bot) this.evento({ t: 'aviso', para: j.id, texto: `Acabou seu tempo com ${this.claRep(A.cid)?.n || 'o clã aliado'} nesta semana` });
    }
  },
  // a lista da aba Aliados: todos os clãs bot da raça de j, com reputação, nível e o relógio da semana
  aliadosInfo(j, agora = Date.now()) {
    if (!j?.prog) return [];
    const raca = this.racaDe?.(j), noTime = new Set([...(this.ajudasCla?.values() || [])].filter((A) => A.jid === j.id).map((A) => A.cid));
    if (raca !== REPUTACAO.raca) return []; // só os clãs da Chama, e só para quem é da Chama
    return CLAS_NPC.filter((C) => C.raca === REPUTACAO.raca).map((C) => {
      const m = this.multCla(C.id), R = this.repCom(j, C.id, agora), nv = nivelRep(R.r, m), prox = REPUTACAO.niveis[nv + 1];
      return { id: C.id, n: C.n, lider: C.lider, nvCla: this.clasNpc?.[C.id]?.nv || 1, r: R.r | 0, nivel: REPUTACAO.niveis[nv].n, i: nv, prox: prox ? Math.round(prox.min * m) : null,
        semana: REPUTACAO.semana[nv] | 0, sobra: Math.floor(saldoSemana(R, m)), noTime: noTime.has(C.id), missao: this.missaoInfoRep(j, C.id, agora) };
    });
  },
  // mensagem 'aliados' do app/leve: { acao: 'ver' } manda a lista; 'aceitar' (cla) a missão do dia; 'desistir'
  aliados(id, m = {}) {
    const j = this.jogadores.get(id); if (!j || j.bot) return;
    if (m.acao === 'aceitar') { const e = this.aceitarMissaoRep(j, String(m.cla || '')); if (e) this.evento({ t: 'aviso', para: id, texto: e }); }
    if (m.acao === 'desistir' && j.prog.repA) this.fimMissaoRep(j, false, 'Você desistiu da missão');
    this.evento({ t: 'aliados', para: id, lista: this.aliadosInfo(j) });
  },

  // ---------- MISSÃO DO DIA (André 2026-12-04) ----------
  // "vão ter 3 tipos de missões por dia, aleatórios para cada clã... não tem que fazer as 3". Uma por clã por dia, a mesma
  // para todos (sorteio pelo dia e pelo clã); o lugar sai do nível de quem faz. Tipos ligados em REPUTACAO.tipos.
  tipoMissaoRep(cid, agora = Date.now()) {
    const T = REPUTACAO.tipos, k = diaBrasilia(agora) + cid; let h = 7;
    for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return T[h % T.length];
  },
  // a missão de hoje de j com o clã cid: { tipo, ... o lugar e a meta }
  missaoRep(j, cid, agora = Date.now()) {
    let tipo = this.tipoMissaoRep(cid, agora); const nv = j.prog?.nivel | 0;
    if (tipo === 'dungeon') { // a dungeon do nível (a mais forte até 2 acima); sem nenhuma ainda, vira Caçada
      const L = DUNGEONS.filter((D) => D.corrida && D.passe?.k && D.T?.amostras?.length && (D.corrida.nivel || 1) <= nv + 2);
      const D = L.length ? L.reduce((a, b) => ((b.corrida.nivel || 1) > (a.corrida.nivel || 1) ? b : a)) : null;
      if (D) { const e = D.T.amostras[0]; return { tipo, dg: D.id, x: e.x, z: e.z, r: 6, meta: 1, dura: REPUTACAO.dungeon.dura, lugar: D.nome, pk: D.passe.k }; }
      tipo = 'cacada';
    }
    if (tipo === 'escolta') { // a caravana de pack do líder (shared/caravana.js): acompanha e defende até o mercador
      // André 2026-12-05 ("apertei o botão ir... não apareceu ninguém, não apareceu nenhum carrinho"): a caravana do líder só
      // sai quando ele tem material, combustível, vigor e os recrutas perto; a Escolta só aparece com ela JÁ na estrada.
      // Sem caravana agora, a missão do clã é Caçada
      const L = liderDoClaCtx(this, this.claRep(cid))?.amiga, K = this.clasNpc?.[cid]?.car;
      if (L && !L.morto && K && K.fase !== 'fim') return { tipo, x: L.x, z: L.z, r: 0, meta: 1, dura: REPUTACAO.escolta.dura, lugar: 'caravana' };
      tipo = 'cacada';
    }
    if (tipo === 'cacada') {
      // nunca na terra da outra raça (Juncal e o lado leste de Vael são da Geada: base.js territorioDe)
      const r = this.racaDe(j), M = CACA.filter((c) => (!c.raca || c.raca === r) && [r, 'livre', null].includes(territorioDe(c.x, c.z))), L = M.filter((c) => (c.nivel || 1) <= nv + 2), c = L.length ? L.reduce((a, b) => ((b.nivel || 1) > (a.nivel || 1) ? b : a)) : M.reduce((a, b) => ((b.nivel || 1) < (a.nivel || 1) ? b : a));
      return { tipo, c: c.id, b: c.bicho, x: c.x, z: c.z, r: c.r || 20, meta: REPUTACAO.cacada.n, dura: REPUTACAO.cacada.dura, lugar: c.nome };
    }
    return null;
  },
  // o que já fez hoje com cada clã: prog.repM = { dia, f: { cid: 'ok' | 'falhou' } }
  feitasHojeRep(j, agora = Date.now()) { const dia = diaBrasilia(agora), M = (j.prog.repM ||= { dia, f: {} }); if (M.dia !== dia) { M.dia = dia; M.f = {}; } return M; },
  textoMissaoRep(M) {
    if (M?.tipo === 'escolta') return `${REPUTACAO.escolta.nome}: acompanhar a caravana de pack do líder até o mercador e defender o carrinho`;
    if (M?.tipo === 'dungeon') return `${REPUTACAO.dungeon.nome}: vencer a ${M.lugar} junto com o líder (ele dá o passe)`;
    if (M?.tipo === 'cacada') { const n = String(TIPOS_INIMIGO[M.b]?.nome || M.b).toLowerCase(); return `${REPUTACAO.cacada.nome}: matar ${M.meta} ${/s$/.test(n) ? n : n.split(' ').map((w, i) => (i ? w : w + 's')).join(' ')} na ${M.lugar} junto com o líder`; }
    return '';
  },
  missaoInfoRep(j, cid, agora = Date.now()) {
    const A = j.prog.repA, feito = this.feitasHojeRep(j, agora).f[cid] || '';
    if (A?.cid === cid && A.tipo === 'escolta') { const K = this.clasNpc?.[cid]?.car, L = liderDoClaCtx(this, this.claRep(cid))?.amiga; return { tipo: A.tipo, txt: this.textoMissaoRep(A) + (K ? (A.perto ? ' · acompanhando' : ' · a caravana saiu') : ' · esperando a caravana sair'), ativa: true, n: A.n | 0, meta: A.meta, sobra: Math.max(0, Math.ceil((A.ate - agora) / 1000)), x: L?.x ?? A.x, z: L?.z ?? A.z, ganha: REPUTACAO.missao.escolta | 0, longe: A.lg ? Math.max(0, Math.ceil(REPUTACAO.longeS - (agora - A.lg) / 1000)) : 0 }; }
    if (A?.cid === cid) return { tipo: A.tipo, txt: this.textoMissaoRep(A), ativa: true, n: A.n | 0, meta: A.meta, sobra: Math.max(0, Math.ceil((A.ate - agora) / 1000)), x: A.x, z: A.z, ganha: REPUTACAO.missao[A.tipo] | 0, longe: A.lg ? Math.max(0, Math.ceil(REPUTACAO.longeS - (agora - A.lg) / 1000)) : 0 };
    const M = this.missaoRep(j, cid, agora); if (!M) return null;
    return { tipo: M.tipo, txt: this.textoMissaoRep(M), ativa: false, feito, x: M.x, z: M.z, ganha: REPUTACAO.missao[M.tipo] | 0 };
  },
  // aceitar a missão do dia do clã cid: o líder entra no time só para ela. '' = começou; senão o aviso
  aceitarMissaoRep(j, cid, agora = Date.now()) {
    const C = this.claRep(cid); if (!C || !j?.prog) return 'Esse clã não tem missão';
    if (C.raca !== REPUTACAO.raca || this.racaDe(j) !== C.raca) return 'Esse clã não tem missão para você';
    if (j.prog.repA) return 'Termine a missão que você já aceitou';
    if (this.feitasHojeRep(j, agora).f[cid]) return `A missão de hoje de ${C.n} já foi. Volta amanhã`;
    const x = liderDoClaCtx(this, C), a = x?.amiga;
    if (!a || a.morto) return `O líder de ${C.n} não está no mundo agora`;
    if (a.time && a.time !== j.time) return `O líder de ${C.n} está ocupado em outro time`;
    const M = this.missaoRep(j, cid, agora); if (!M) return 'Sem missão hoje';
    if (M.pk && !guardar(j.prog.mochila, { k: M.pk, n: 1 })) return 'Abra espaço na mochila para o passe da dungeon';
    j.prog.repA = { cid, ...M, n: 0, ate: agora + M.dura * 1000, lg: 0, mt: 0 };
    if (M.tipo === 'escolta') { j.progSujo = true; this.evento({ t: 'aviso', para: j.id, texto: `Missão aceita. ${this.textoMissaoRep(M)}. A caravana já está na estrada: toque em Ir para ir até o líder` }); this.avisarMissaoRep(j, true); return ''; }
    if (!(a.time && a.time === j.time) && !(x.trocarDonoAmiga?.(j.id) && x.entrarTimeAmiga(a, j))) { if (M.pk) tirar(j.prog.mochila, M.pk, 1); j.prog.repA = null; return 'Seu time está cheio'; }
    if (M.pk) this.avisarProg?.(j);
    j.progSujo = true;
    this.evento({ t: 'aviso', para: j.id, texto: `Missão aceita. ${this.textoMissaoRep(M)}. Tempo: ${Math.round(M.dura / 60)} min` });
    this.avisarMissaoRep(j, true);
    return '';
  },
  // acabou (ok = cumpriu): marca o dia, dá a reputação e o líder sai do time
  fimMissaoRep(j, ok, texto) {
    const A = j.prog.repA; if (!A) return;
    j.prog.repA = null; this.feitasHojeRep(j).f[A.cid] = ok ? 'ok' : 'falhou'; j.progSujo = true;
    if (!ok && A.pk && contar(j.prog.mochila, A.pk) > 0 && !j.corrida) { tirar(j.prog.mochila, A.pk, 1); this.avisarProg?.(j); } // o passe era do líder: não fica de graça
    const C = this.claRep(A.cid), x = liderDoClaCtx(this, C);
    if (ok) this.ganharRep(j, A.cid, REPUTACAO.missao[A.tipo] | 0);
    this.avisarMissaoRep(j, true);
    this.evento({ t: 'aviso', para: j.id, texto: texto || (ok ? `Missão cumprida! +${REPUTACAO.missao[A.tipo] | 0} de reputação com ${C?.n}` : `A missão de ${C?.n} falhou`) });
    if (x?.amiga && x.amiga.time && x.amiga.time === j.time) { this.ajudasCla?.delete(x.amiga.id); x.sairTimeAmiga(j.id); }
    this.evento({ t: 'aliados', para: j.id, lista: this.aliadosInfo(j) });
  },
  // um monstro caiu (simulacao morrer): conta na caçada de quem matou ou do time dele, dentro da clareira
  abateMissaoRep(c, de) {
    if (!de || c.tipo === 'jogador') return;
    for (const j of this.jogadores.values()) {
      const A = j.prog?.repA; if (!A || A.tipo !== 'cacada' || c.tipo !== A.b || j.bot) continue;
      if (!(de === j || (j.time && j.time === de.time))) continue;
      if (Math.hypot(c.x - A.x, c.z - A.z) > A.r + 10) continue;
      A.n = (A.n | 0) + 1; j.progSujo = true;
      if (A.n >= A.meta) this.fimMissaoRep(j, true);
      else this.evento({ t: 'aviso', para: j.id, texto: `Caçada: ${A.n}/${A.meta}` });
    }
  },
  // a corrida da dungeon foi vencida (shared/corrida.js vitoriaCorrida): cumpre a missão de quem estava com o líder lá dentro
  vitoriaMissaoRep(Cr) {
    for (const id of Cr.membros) {
      const j = this.jogadores.get(id), A = j?.prog?.repA; if (!A || A.tipo !== 'dungeon' || A.dg !== Cr.dg || j.bot) continue;
      const L = liderDoClaCtx(this, this.claRep(A.cid))?.amiga, junto = !!L && Cr.membros.has(L.id);
      this.fimMissaoRep(j, junto, junto ? '' : 'Vitória, mas o líder aliado não estava na dungeon: a missão não contou');
    }
  },
  // a caravana do clã acabou (shared/caravana.js fimCaravanaNpc): cumpre a escolta de quem acompanhou até o fim
  fimCaravanaRep(C, K, ok) {
    for (const j of this.jogadores.values()) {
      const A = j.prog?.repA; if (!A || A.tipo !== 'escolta' || A.cid !== C.id || j.bot || A.car !== K?.id) continue;
      const deu = ok && A.perto && (K.entregues | 0) > 0;
      this.fimMissaoRep(j, deu, deu ? '' : ok ? 'A caravana chegou, mas você não estava junto' : 'A caravana se perdeu: a escolta falhou');
    }
  },
  // escolta: a caravana saiu, ele chega perto e, andando, vêm as emboscadas (monstros no nível do líder, do lado do carrinho)
  passoEscoltaRep(j, A, agora) {
    const C = this.claRep(A.cid), K = this.clasNpc?.[A.cid]?.car, L = liderDoClaCtx(this, C)?.amiga;
    if (!K || !L) { // a caravana acabou antes de ele chegar nela (ou o líder sumiu)
      if (!A.car && agora - (A.ate - A.dura * 1000) > 120e3) this.fimMissaoRep(j, false, `A caravana de ${C?.n} já tinha terminado`);
      return true;
    }
    if (!A.car) { A.car = K.id; this.evento({ t: 'aviso', para: j.id, texto: `A caravana de ${C.n} saiu! Vá até o líder` }); }
    if (A.car !== K.id) return true;
    A.x = L.x; A.z = L.z;
    const d = Math.hypot(j.x - L.x, j.z - L.z);
    if (!A.perto) { if (d <= REPUTACAO.longe) { A.perto = agora; this.evento({ t: 'aviso', para: j.id, texto: 'Você chegou na caravana. Fique perto do carrinho!' }); } return true; } // indo até ela: sem contagem
    const E = REPUTACAO.escolta, n = A.emb | 0;
    if (K.fase === 'ir' && n < E.emboscadas.length && agora - A.perto >= E.emboscadas[n] * 1000 && d <= REPUTACAO.longe) { A.emb = n + 1; this.emboscadaRep(j, L, n + 1, E.emboscadas.length); }
    return false; // segue a conta de longe (perto do líder)
  },
  emboscadaRep(j, L, k, total) {
    const E = REPUTACAO.escolta, nv = L.prog?.nivel | 0 || 1;
    const c = CACA.reduce((a, b) => (Math.abs((b.nivel || 1) - nv) < Math.abs((a.nivel || 1) - nv) ? b : a));
    const rumo = Math.random() * Math.PI * 2;
    for (let i = 0; i < E.n; i++) {
      const a = rumo + (i - (E.n - 1) / 2) * 0.5, x = L.x + Math.sin(a) * E.longe, z = L.z + Math.cos(a) * E.longe;
      this.criarInimigo?.({ tipo: c.bicho, nivel: nv, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, missao: 'rep:' + j.id, v: this.vagaMissao?.() ?? -1 });
    }
    this.evento({ t: 'aviso', para: j.id, texto: `Emboscada ${k} de ${total}! Defenda o carrinho` });
  },
  // a missão de clã aliado na barra de missões do app (missao_ativa.gd) e do leve (André 2026-12-05: "essa missão tinha
  // que ficar ativa na aba de missões lá da hotkey"): manda quando muda o texto, o andamento ou o "volte", e a cada 15 s
  avisarMissaoRep(j, forca = false) {
    if (j.bot) return;
    const A = j.prog?.repA, M = A ? this.missaoInfoRep(j, A.cid) : null;
    const k = M ? [M.txt, M.n, M.meta, M.longe ? 1 : 0, Math.round(M.x / 8), Math.round(M.z / 8)].join('|') : '';
    if (!forca && k === (j.repUiK ?? '') && !(M && this.tempo >= (j.repUiT || 0))) return;
    j.repUiK = k; j.repUiT = this.tempo + 15;
    this.evento({ t: 'repMissao', para: j.id, m: M ? { cla: this.claRep(A.cid)?.n || '', ...M } : null });
  },
  // a cada 1 s: tempo da missão, longe do lugar (aviso e contagem) e a morte (dá morteS s para voltar)
  passoMissaoRep(agora = Date.now()) {
    if (this.tempo < (this.repMT ?? 0)) return;
    this.repMT = this.tempo + 1;
    for (const j of this.jogadores.values()) {
      const A = j.prog?.repA; if (!A || j.bot) continue;
      this.avisarMissaoRep(j);
      if (agora > A.ate) { this.fimMissaoRep(j, false, 'O tempo da missão acabou'); continue; }
      if (j.morto) { A.mt = agora; A.lg = 0; continue; }
      if (A.tipo === 'escolta' && this.passoEscoltaRep(j, A, agora)) { A.lg = 0; continue; }
      // dungeon: perto do líder (lá dentro ou indo); caçada: perto da clareira
      const L = A.tipo === 'dungeon' || A.tipo === 'escolta' ? liderDoClaCtx(this, this.claRep(A.cid))?.amiga : null;
      const longe = L ? !L.morto && Math.hypot(j.x - L.x, j.z - L.z) > REPUTACAO.longe : Math.hypot(j.x - A.x, j.z - A.z) > A.r + REPUTACAO.longe;
      if (!longe) { if (A.lg) this.evento({ t: 'aviso', para: j.id, texto: 'De volta ao lugar da missão' }); A.lg = 0; continue; }
      if (A.mt && agora - A.mt < REPUTACAO.morteS * 1000) continue; // caiu há pouco: tempo para voltar
      if (!A.lg) { A.lg = agora; this.evento({ t: 'aviso', para: j.id, texto: `Volte para perto do líder: ${REPUTACAO.longeS} s` }); continue; }
      const fica = REPUTACAO.longeS - (agora - A.lg) / 1000;
      if (fica <= 0) { this.fimMissaoRep(j, false, 'Você se afastou demais: a missão falhou'); continue; }
      if (Math.floor(fica) % 15 === 0 && Math.floor(fica) !== A.av) { A.av = Math.floor(fica); this.evento({ t: 'aviso', para: j.id, texto: `Volte para perto do líder: ${Math.ceil(fica)} s` }); }
    }
  },
};
