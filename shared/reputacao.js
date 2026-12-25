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
import { noTunel, pontoDoTunel } from './caverna.js';
import { CONTA_TESTE, REPUTACAO, CLAS_NPC, CACA, TIPOS_INIMIGO, DUNGEONS, CORRIDA, VEICULOS, ITENS, VOLTA_VILA } from './dados.js';
import { tirar, contar, guardar } from './progresso.js';
import { fundoAgua, devolverBarquinho, capacidadeCarrinho, custoPack } from './transporte.js';
import { liderDoClaCtx, diaBrasilia } from './regra-bot.js';
import { noDungeon } from './dungeon.js';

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
  // André 2026-12-07 ("perdi meu Conhecido em poucos minutos de time"): o clã aliado subiu de nível e os mínimos subiram junto
  // (multCla), então o mesmo ponto caía de nível. Agora os pontos acompanham o multiplicador (R.m): subir o clã não tira nível
  repCom(j, cid, agora = Date.now()) {
    const R = quedaRep(fichaRep(j.prog, cid, agora), agora), m = this.multCla(cid), m0 = R.m || 1;
    if (m !== m0) { R.r = Math.min(Math.round(REPUTACAO.max * m), Math.round((R.r || 0) * m / m0)); R.m = m; j.progSujo = true; }
    else if (!R.m) R.m = m;
    return R;
  },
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
        semana: REPUTACAO.semana[nv] | 0, sobra: Math.floor(saldoSemana(R, m)), noTime: noTime.has(C.id), missao: this.missaoInfoRep(j, C.id, agora), troca: this.esperaTrocaRep(j, C.id, agora),
        deg: REPUTACAO.niveis.map((N, k) => [N.n, Math.round(N.min * m), REPUTACAO.semana[k] | 0]) }; // a escada da aba Clãs (André 2026-12-07): nome, pontos e o tempo de time por semana de cada nível
    });
  },
  // mensagem 'aliados' do app/leve: { acao: 'ver' } manda a lista; 'aceitar' (cla) a missão do dia; 'desistir'
  testeAliados(j) { return !!(j?.testador && CONTA_TESTE.aliados); },
  aliados(id, m = {}) {
    const j = this.jogadores.get(id); if (!j || j.bot) return;
    if (m.acao === 'aceitar') { const e = this.aceitarMissaoRep(j, String(m.cla || '')); if (e) this.evento({ t: 'aviso', para: id, texto: e }); }
    // TEMPORÁRIO (André 2026-12-06: "coloca por enquanto um botão de reset nessas missões... para eu poder fazer quantas vezes
    // quiser até acertar. E depois disso eu removo o botão"): só a conta de teste dele (CONTA_TESTE.aliados). Encerra a missão
    // em andamento sem contar como falha e libera de novo as missões de hoje de todos os clãs
    if (m.acao === 'resetar' && this.testeAliados(j)) {
      const A = j.prog.repA;
      if (A) { A.desistiu = 1; this.fimMissaoRep(j, false, 'Teste: missão zerada'); }
      this.feitasHojeRep(j).f = {}; j.progSujo = true;
      if (!A) this.evento({ t: 'aviso', para: id, texto: 'Teste: missões de hoje liberadas de novo' });
    }
    if (m.acao === 'trocar') { const e = this.trocarMissaoRep(j, String(m.cla || '')); if (e) this.evento({ t: 'aviso', para: id, texto: e }); }
    if (m.acao === 'consertar') { const e = this.consertarCarrinhoRep(j); if (e) this.evento({ t: 'aviso', para: id, texto: e }); }
    if (m.acao === 'desistir' && j.prog.repA) { j.prog.repA.desistiu = 1; this.fimMissaoRep(j, false, 'Você desistiu da missão'); }
    this.evento({ t: 'aliados', para: id, teste: this.testeAliados(j), lista: this.aliadosInfo(j) });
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
    let tipo = this.feitasHojeRep(j, agora).s?.[cid] || this.tipoMissaoRep(cid, agora); const nv = j.prog?.nivel | 0, r = this.racaDe(j);
    if (tipo === 'dungeon') { // a dungeon do nível (a mais forte até 2 acima); sem nenhuma ainda, vira Caçada
      // 2026-12-05: nunca na terra da outra raça (o Rio Subterrâneo, Nv 50, fica na Geada: o líder da Chama não vai lá)
      const L = DUNGEONS.filter((D) => D.corrida && D.passe?.k && D.T?.amostras?.length && (D.corrida.nivel || 1) <= nv + 2 && [r, 'livre', null].includes(territorioDe(D.T.amostras[0].x, D.T.amostras[0].z)));
      const D = L.length ? L.reduce((a, b) => ((b.corrida.nivel || 1) > (a.corrida.nivel || 1) ? b : a)) : null;
      // a entrada é por conta do líder aliado: o selo abre de graça uma vez para a missão (passeMissaoRep), sem item na mochila
      if (D) { const e = D.T.amostras[0]; return { tipo, dg: D.id, x: e.x, z: e.z, r: 6, meta: 1, dura: REPUTACAO.dungeon.dura, lugar: D.nome }; }
      tipo = 'cacada';
    }
    if (tipo === 'escolta') { // a caravana de pack do líder (shared/caravana.js): acompanha e defende até o mercador
      // 2026-12-05 (André: "não apareceu ninguém... a missão falhou do nada"): antes aceitava sem caravana e o relógio de 1 h
      // corria esperando uma que podia nem sair. Agora (André 2026-12-05, opção A) aceitou, o líder entra no seu time e sai
      // com a caravana na hora, o clã banca o que faltar (shared/caravana.js caravanaMissaoNpc)
      const L = liderDoClaCtx(this, this.claRep(cid))?.amiga;
      return { tipo, x: L?.x ?? 0, z: L?.z ?? 0, r: 0, meta: 1, dura: REPUTACAO.escolta.dura, lugar: 'caravana' };
    }
    if (tipo === 'cacada') {
      // nunca na terra da outra raça (Juncal e o lado leste de Vael são da Geada: base.js territorioDe); nunca na arena de um
      // chefe do mundo (2026-12-05: no Nv 40 caía "matar 20 maws na Mandíbula Velha", onde só tem o chefe) nem no covil de gruta
      const M = CACA.filter((c) => !c.boss && !c.tunel && (!c.raca || c.raca === r) && [r, 'livre', null].includes(territorioDe(c.x, c.z))), L = M.filter((c) => (c.nivel || 1) <= nv + 2), c = L.length ? L.reduce((a, b) => ((b.nivel || 1) > (a.nivel || 1) ? b : a)) : M.reduce((a, b) => ((b.nivel || 1) < (a.nivel || 1) ? b : a));
      return { tipo, c: c.id, b: c.bicho, x: c.x, z: c.z, r: c.area || c.r || 20, meta: REPUTACAO.cacada.n, dura: REPUTACAO.cacada.dura, lugar: c.nome };
    }
    return null;
  },
  // Dungeon da missão (2026-12-05): o líder do time com a missão de Dungeon daquela dungeon abre o selo sem passe, uma vez
  // (a corrida que ele abrir conta). Antes o passe ia para a mochila: dava para guardar no baú, vender ou trocar e desistir
  passeMissaoRep(j, G) { const A = j?.prog?.repA; return !!A && A.tipo === 'dungeon' && A.dg === G?.id && !(A.cr && this.corridas?.has(A.cr)); },
  // missão de Dungeon: leva quem tem a missão e os bots do time que estão por perto até a frente do selo e abre a corrida
  levarAoSeloMissaoRep(j, D, A) {
    const aviso = (texto) => this.evento({ t: 'aviso', para: j.id, texto });
    this.voltaRecrutasRep(j, A);
    const mot = this.motivoCorrida?.(j); if (mot) return aviso(mot);
    const r2 = (v) => Math.round(v * 100) / 100, o = pontoDoTunel(D.porta - 1.5, 0, D.T);
    const gr = this.grupoMissaoRep(j, D);
    const leva = [j]; for (const id of j.time?.membros || []) { const b = this.jogadores.get(id); if (b && b !== j && b.bot && !b.morto && Math.hypot(b.x - j.x, b.z - j.z) < 60 && (!gr || gr.includes(id))) leva.push(b); }
    for (const b of leva) {
      const x0 = b.x, z0 = b.z, x = o.x + (b === j ? 0 : (Math.random() - 0.5) * 2), z = o.z + (b === j ? 0 : (Math.random() - 0.5) * 2);
      Object.assign(b, { x, y: o.y, z, vy: 0, chao: true, dash: null, arrancada: null, esc: null, trava: 0, acao: null });
      if (b === j) { j.cliente = null; j.orcT = null; }
      this.evento({ t: 'vila', id: b.id, fase: 'chegou', x0: r2(x0), z0: r2(z0), x: r2(x), y: r2(o.y), z: r2(z), poco: 1 });
    }
    aviso(`O líder aliado levou o time até o selo da ${A.lugar}, depois do Covil`);
    this.passeCaverna?.(j, 'usar_passe', aviso);
    if (j.caverna) j.progSujo = true;
  },
  abriuMissaoRep(j, C) { const A = j.prog.repA; if (A?.tipo === 'dungeon' && A.dg === C.dg) { A.cr = C.id; j.progSujo = true; } },
  // o que já fez hoje com cada clã: prog.repM = { dia, f: { cid: 'ok' | 'falhou' } }
  feitasHojeRep(j, agora = Date.now()) { const dia = diaBrasilia(agora), M = (j.prog.repM ||= { dia, f: {} }); if (M.dia !== dia) { M.dia = dia; M.f = {}; M.m = {}; M.s = {}; } return M; },
  // André 2026-12-17: "não fiz a missão de escolta... tenho a opção de fazer no dia seguinte ou apertar um botão Trocar e sortear
  // outra, mas só a cada 24 h". Uma troca por missão (clã) a cada 24 h; não vale com missão em andamento nem
  // depois de cumprida. Sorteia entre os outros tipos (o servidor decide); se a missão tinha falhado, a nova fica livre.
  esperaTrocaRep(j, cid, agora = Date.now()) { return Math.max(0, Math.ceil(((Number(j.prog?.repTroca?.[cid]) || 0) + 86400e3 - agora) / 1000)); }, // cada missão (clã) tem a sua espera de 24 h (André 2026-12-18)
  trocarMissaoRep(j, cid, agora = Date.now(), sorteio = Math.random) {
    const C = this.claRep(cid); if (!C || !j?.prog) return 'Esse clã não tem missão';
    if (C.raca !== REPUTACAO.raca || this.racaDe(j) !== C.raca) return 'Esse clã não tem missão para você';
    if (j.prog.repA) return 'Termine ou desista da missão em andamento antes de trocar';
    const Fh = this.feitasHojeRep(j, agora);
    if (Fh.f[cid] === 'ok') return `A missão de hoje de ${C.n} já foi cumprida`;
    const falta = this.esperaTrocaRep(j, cid, agora);
    if (falta > 0) return `Você já trocou a missão deste clã. Troca de novo em ${falta >= 3600 ? Math.ceil(falta / 3600) + ' h' : Math.ceil(falta / 60) + ' min'}`;
    const atual = this.missaoRep(j, cid, agora)?.tipo, S = (Fh.s ||= {}), antes = S[cid];
    const outros = REPUTACAO.tipos.filter((t) => { S[cid] = t; return this.missaoRep(j, cid, agora)?.tipo !== atual; });
    if (!outros.length) { if (antes) S[cid] = antes; else delete S[cid]; return 'Não há outra missão para sortear agora'; }
    S[cid] = outros[Math.min(outros.length - 1, Math.floor(sorteio() * outros.length))];
    delete Fh.f[cid]; if (Fh.m) delete Fh.m[cid];
    (j.prog.repTroca = typeof j.prog.repTroca === 'object' && j.prog.repTroca ? j.prog.repTroca : {})[cid] = agora; j.progSujo = true;
    this.evento({ t: 'aviso', para: j.id, texto: `Missão trocada: ${this.textoMissaoRep(this.missaoRep(j, cid, agora))}` });
    return '';
  },
  textoMissaoRep(M) {
    if (M?.tipo === 'escolta') return `${REPUTACAO.escolta.nome}: acompanhar a caravana de pack do líder até o mercador e defender o carrinho`;
    if (M?.tipo === 'dungeon') return `${REPUTACAO.dungeon.nome}: vencer a ${M.lugar} junto com o líder. Entre na gruta: o líder leva o time direto ao selo e abre a dungeon, que tem começo, ondas e chefe no fim`;
    if (M?.tipo === 'cacada') { const n = String(TIPOS_INIMIGO[M.b]?.nome || M.b).toLowerCase(); return `${REPUTACAO.cacada.nome}: matar ${M.meta} ${/s$/.test(n) ? n : n.split(' ').map((w, i) => (i ? w : w + 's')).join(' ')} na ${M.lugar} junto com o líder`; }
    return '';
  },
  missaoInfoRep(j, cid, agora = Date.now()) {
    const A = j.prog.repA, feito = this.feitasHojeRep(j, agora).f[cid] || '';
    if (A?.cid === cid && A.tipo === 'escolta') {
      const K = this.clasNpc?.[cid]?.car, L = liderDoClaCtx(this, this.claRep(cid))?.amiga, c = L?.prog?.carrinho;
      const PA0 = K && (this.mercadoresPack?.() || []).find((n) => n.id === K.A), vai = !A.perto && PA0 && ['carro', 'fazer'].includes(K.fase);
      const fase = !K ? '' : c?.quebrado && c.chao ? ` · o carrinho quebrou: chegue perto e conserte (${Math.max(0, Math.ceil((REPUTACAO.escolta.conserto || 120) - (A.qb ? (agora - A.qb) / 1000 : 0)))} s)` : !A.perto ? (vai ? ` · vá até o mercador ${PA0.nome.split(',')[0]}: o líder faz os packs lá e espera você` : ' · vá até o líder') : K.fase === 'ir' || K.fase === 'entregar' ? ' · na estrada' : ' · o líder está fazendo os packs';
      // André 2026-12-05: a vida do carrinho na tela e o trajeto no mapa (só durante a missão): líder -> onde faz os packs -> entrega
      const ms = K ? this.mercadoresPack?.() || [] : [], PA = ms.find((n) => n.id === K?.A), PB = ms.find((n) => n.id === K?.B), r2 = (v) => Math.round(v * 10) / 10;
      const rota = L && PB ? [[r2(L.x), r2(L.z)], ...(PA && !['ir', 'entregar'].includes(K.fase) ? [[r2(PA.x), r2(PA.z)]] : []), [r2(PB.x), r2(PB.z)]] : null;
      return { tipo: A.tipo, txt: this.textoMissaoRep(A) + fase, ativa: true, n: A.n | 0, meta: A.meta, sobra: Math.max(0, Math.ceil((A.ate - agora) / 1000)), x: vai ? PA0.x : L?.x ?? A.x, z: vai ? PA0.z : L?.z ?? A.z, ganha: REPUTACAO.missao.escolta | 0, longe: A.lg ? Math.max(0, Math.ceil(REPUTACAO.longeS - (agora - A.lg) / 1000)) : 0,
        perto: A.perto ? 1 : 0, car: c && K ? [Math.max(0, Math.round(c.quebrado ? 0 : c.vida ?? 0)), Math.round(c.vm || c.vida || 1)] : null, rota, cons: c?.quebrado && c.chao && K ? [r2(c.chao.x), r2(c.chao.z)] : null }; // cons: o carrinho quebrado (botão Consertar, missao_ativa.gd)
    }
    if (A?.cid === cid) return { tipo: A.tipo, txt: this.textoMissaoRep(A), ativa: true, n: A.n | 0, meta: A.meta, sobra: Math.max(0, Math.ceil((A.ate - agora) / 1000)), x: A.x, z: A.z, ganha: REPUTACAO.missao[A.tipo] | 0, longe: A.lg ? Math.max(0, Math.ceil(REPUTACAO.longeS - (agora - A.lg) / 1000)) : 0 };
    const M = this.missaoRep(j, cid, agora); if (!M) return null;
    const mot = feito === 'falhou' ? this.feitasHojeRep(j, agora).m?.[cid] || '' : '';
    return { tipo: M.tipo, txt: this.textoMissaoRep(M), ativa: false, feito, x: M.x, z: M.z, ganha: REPUTACAO.missao[M.tipo] | 0, ...(mot ? { mot } : {}) };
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
    // André 2026-12-09 ("eu crio a missão de escolta, aí meu irmão cria também para o mesmo clã"): um clã faz UMA missão de
    // cada vez. No mesmo time o líder já está lá e o 2º aceite o teleportava para outra missão no meio da primeira
    for (const o of this.jogadores.values()) if (o !== j && !o.bot && o.prog?.repA?.cid === cid) return `${C.n} está em missão com ${o.nome}. Tente quando acabar`;
    const M = this.missaoRep(j, cid, agora); if (!M) return 'Sem missão hoje';
    // André 2026-12-07: a dungeon da missão tem time padrão de 4 (você, o líder aliado e o recruta mais forte de cada um; grupoMissaoRep).
    // Antes recusava com o time cheio; agora quem sobra fica no time e espera do lado de fora
    if (M.tipo === 'dungeon' && j.time && j.time.lider !== j.id) return 'Para a Dungeon, você precisa ser o líder do time (é você quem abre o selo)';
    this.expulsarForaMissaoRep(j, a);
    j.prog.repA = { cid, ...M, n: 0, ate: agora + M.dura * 1000, lg: 0, mt: 0, _viu: 1 };
    if (!(a.time && a.time === j.time) && !(x.trocarDonoAmiga?.(j.id) && x.entrarTimeAmiga(a, j))) { j.prog.repA = null; return 'Seu time está cheio'; }
    // Escolta (André 2026-12-05): o líder entrou no seu time (você vê onde ele está) e sai já com a caravana
    if (M.tipo === 'escolta' && !this.caravanaMissaoNpc?.(C, this.clasNpc?.[cid], a, this.amigosIa || [], j.prog)) {
      j.prog.repA = null; if (a.time && a.time === j.time) { this.ajudasCla?.delete(a.id); x.sairTimeAmiga(j.id); }
      return `${C.n} não conseguiu montar a caravana agora. Tente de novo daqui a pouco`;
    }
    if (M.tipo !== 'escolta') this.largarCaravanaRep(C, a); // Caçada/Dungeon: ele larga a caravana de pack do clã antes de ir
    if (M.tipo === 'dungeon') this.recrutaAliadoRep(j, cid);
    j.progSujo = true;
    if (M.tipo === 'escolta') this.teleMissaoRep(j, C, a); // a caravana já saiu: todos vão na hora, na frente do mercador
    else this.canalMissaoRep(j, C, a);
    // Caçada/Dungeon (André 2026-12-22: "tem um aviso meia boca na tela"): o "Missão aceita" vem no fim da contagem
    // (canalMissaoRep); na hora ele cobria a barra "Viajando para ..." do meio da tela
    if (M.tipo === 'escolta') this.evento({ t: 'aviso', para: j.id, texto: `Missão aceita. Você tem ${Math.round(REPUTACAO.escolta.chegar / 60)} min para chegar no líder de ${C.n}` });
    return '';
  },
  // André 2026-12-07 ("teleporta todo mundo pra frente de onde vai começar a missão... os caras estão sem dinheiro, tem que
  // atravessar o mar, demora muito pra chegar, nunca dá certo"): ao aceitar, você, o seu time (com os seus recrutas), o líder
  // aliado e os recrutas dele que vão na caravana aparecem na frente do começo da missão. Uma missão por clã por dia: sem exploit.
  // Caçada: na beira da área dos monstros. Dungeon: na boca da gruta. Escolta: na frente do mercador dos packs.
  // André 2026-12-07 ("eu poder reparar o carrinho dele para dar continuidade à missão... contanto que eu tenha o recurso"):
  // na escolta, o carrinho do líder aliado quebrou: você conserta com o seu material (o mesmo conserto do seu carrinho,
  // VEICULOS.carrinho.consertoQuebrado), os packs que caíram do lado voltam para ele e a caravana segue
  consertarCarrinhoRep(j) {
    const A = j.prog.repA; if (!A || A.tipo !== 'escolta') return 'Você não está numa escolta';
    const L = liderDoClaCtx(this, this.claRep(A.cid))?.amiga, c = L?.prog?.carrinho, K = this.clasNpc?.[A.cid]?.car;
    if (!c || !c.quebrado || !c.chao || !K) return 'O carrinho não está quebrado';
    if (Math.hypot(c.chao.x - j.x, c.chao.z - j.z) > 8) return 'Chegue perto do carrinho para consertar';
    if (this.emCombateGuerra?.(j, c.chao)) return 'Em combate não dá pra consertar. Afaste os inimigos primeiro.';
    const V = VEICULOS.carrinho, custo = V.consertoQuebrado;
    if (Object.entries(custo).some(([k, q]) => contar(j.prog.mochila, k) < q)) return 'Pra consertar: ' + Object.entries(custo).map(([k, q]) => `${q} ${ITENS[k]?.nome || k}`).join(' + ');
    for (const [k, q] of Object.entries(custo)) tirar(j.prog.mochila, k, q);
    c.quebrado = false; c.vida = c.vm || V.vida;
    // os packs que caíram quando quebrou (do lado dele) voltam para o carrinho
    const cabe = capacidadeCarrinho(c), ch = this.packsChao || [];
    for (let i = ch.length - 1; i >= 0 && (c.packs ||= []).length < cabe; i--) { const o = ch[i]; if (!o.fica && Math.hypot(o.x - c.chao.x, o.z - c.chao.z) < 4) { ch.splice(i, 1); const { g, x, z, fim, ...pk } = o; c.packs.push(pk); } }
    L.progSujo = true; j.progSujo = true; this.avisarProg?.(j);
    this.evento({ t: 'aviso', para: j.id, texto: `Carrinho de ${L.nome} consertado! A caravana segue` });
    return '';
  },
  // Dungeon da missão: o líder aliado traz o recruta mais forte do clã dele (o líder decide e traz os dele; regra da diplomacia)
  recrutaAliadoRep(j, cid) {
    const A = j.prog.repA, E = this.clasNpc?.[cid]; if (!A || !E) return;
    let best = null;
    for (const m of E.m || []) {
      const x = (this.amigosIa || []).find((y) => y.AMIGA.id === m.id), b = x?.amiga;
      if (!b || b.morto || b.corrida || b.caverna || (b.time && b.time !== j.time)) continue;
      if (!best || (b.prog?.nivel | 0) > (best.b.prog?.nivel | 0)) best = { x, b };
    }
    if (!best) return;
    if (best.b.time !== j.time && !(best.x.trocarDonoAmiga?.(j.id) && best.x.entrarTimeAmiga(best.b, j))) return; // não coube: vão os três
    A.ra = best.b.id; j.progSujo = true;
  },
  // quem entra na dungeon da missão (no máximo CORRIDA.grupoMax): você, o líder aliado, o seu recruta mais forte do time e o
  // recruta que o líder trouxe. null = j não está na missão de Dungeon desta def (a regra de sempre vale)
  grupoMissaoRep(j, def) {
    const A = j?.prog?.repA; if (!A || A.tipo !== 'dungeon' || (def && A.dg !== def.id)) return null;
    const L = liderDoClaCtx(this, this.claRep(A.cid))?.amiga, ids = [j.id];
    if (L && L.time && L.time === j.time) ids.push(L.id);
    let meu = null;
    for (const id of j.time?.membros || []) { const b = this.jogadores.get(id); if (!b || !b.bot || b === L || id === A.ra || b.morto || (b.corrida && b.corrida !== j.corrida)) continue; if (!meu || (b.prog?.nivel | 0) > (meu.prog?.nivel | 0)) meu = b; }
    if (meu) ids.push(meu.id);
    const ra = A.ra && this.jogadores.get(A.ra); if (ra && ra.time && ra.time === j.time && !ra.morto) ids.push(ra.id);
    return ids.slice(0, CORRIDA.grupoMax);
  },
  // André 2026-12-09 ("todo mundo que não for do clã que vai participar é expulso do time... mesmo que seja um bot... se for
  // um jogador também, não pode ajudar"): a missão de clã aliado é só você (com os seus recrutas) e o clã aliado. Quem é de
  // outro grupo (outro jogador, outro líder bot e os dele) sai do time ao aceitar. Se o líder do time é de fora, você sai
  // dele levando os seus recrutas
  gruposMissaoRep(T) {
    const gs = new Set();
    for (const k of T?.membros || []) { const o = this.jogadores.get(k), A = !o?.bot && o?.prog?.repA, C = A && this.claRep(A.cid); if (C) { gs.add(this.grupoTime(o)); gs.add('b:' + C.lider); } }
    return gs.size ? gs : null;
  },
  expulsarForaMissaoRep(j, a) {
    const T = j.time; if (!T) return;
    const ok = new Set([this.grupoTime(j), this.grupoTime(a)]);
    const fora = (k) => { const o = this.jogadores.get(k); return o && !ok.has(this.grupoTime(o)); };
    if (T.lider !== j.id && fora(T.lider)) { this.sairDoTime(j, `${j.nome} saiu do time para uma missão de clã aliado`); return; }
    for (const k of [...T.membros]) {
      if (j.time !== T) break;
      const o = this.jogadores.get(k); if (!fora(k) || o.time !== T) continue;
      if (!o.bot) this.evento({ t: 'aviso', para: k, texto: `${j.nome} começou uma missão de clã aliado: só o clã dele e o aliado participam. Você saiu do time` });
      this.time(T.lider, { acao: 'expulsar', com: k });
    }
  },
  // André 2026-12-21 ("tá travando muito quando aceito a missão pois o teleporte é quase instantâneo... coloque um castime
  // igual recall"): aceitou, o time vai depois de VOLTA_VILA.canal s (a mesma contagem da casinha), e o aviso "comeca"
  // já leva o lugar da chegada: o app monta a área de lá durante a contagem (godot-prototipo/destino_previo.gd). Mexer
  // ou apanhar não cancela (quem leva é o servidor); a missão que acabou ou mudou no meio não leva ninguém. Caçada e
  // Dungeon; a Escolta segue levando na hora (a caravana do líder sai no aceite e não pode esperar a contagem).
  // vai: ainda não foi levado (fica no save): caiu no meio da contagem, ela recomeça quando ele volta (passoMissaoRep, 25/12)
  canalMissaoRep(j, C, L) {
    const A = j.prog.repA; if (A) { A.vai = 1; A._canal = 1; j.progSujo = true; }
    // aceitou ainda dentro de outra dungeon (ou caído): antes ninguém era levado nem os recrutas eram chamados, e ele entrava só
    // com o líder aliado e o recruta dele (André 2026-12-25). Agora a viagem espera ele sair (passoMissaoRep)
    if (A && this.presoParaViagemRep(j)) { delete A._canal; this.evento({ t: 'aviso', para: j.id, texto: 'Missão aceita. A viagem começa quando você sair daqui' }); return; }
    const P = this.destinoMissaoRep(j); if (!A || !P) { if (A) delete A.vai; return; }
    const dur = VOLTA_VILA.canal, id = j.id;
    // nome: a barra do app diz "Viajando para <lugar>", igual à do totem (André 2026-12-22)
    // para: id (André 2026-12-24, "dentro da Casa do Comércio a barrinha não aparece"): o x, z é o DESTINO, e evento com
    // lugar só vai para quem está perto dele (server/visao.js, VISAO.evento). Longe da missão o aviso nunca chegava: sem
    // barra e sem montar a área de lá; perto (2ª missão já em Aurora) chegava. Agora vai direto para ele, e os de perto
    // dele veem o círculo pelo aviso sem lugar (o app acha o corpo pelo id)
    this.evento({ t: 'vila', id, para: id, fase: 'comeca', dur, x: Math.round(P.x * 100) / 100, z: Math.round(P.z * 100) / 100, missao: 1, nome: A.lugar || REPUTACAO[A.tipo]?.nome || '' });
    this.evento({ t: 'vila', id, fase: 'comeca', dur });
    this.depois(dur, () => {
      if (this.jogadores.get(id) !== j || j.prog?.repA !== A) return;
      if (this.presoParaViagemRep(j)) { delete A._canal; this.evento({ t: 'vila', id, fase: 'cancela' }); return; } // recomeça quando der
      this.teleMissaoRep(j, C, L, P);
      if (j.prog?.repA === A) this.evento({ t: 'aviso', para: id, texto: `${this.textoMissaoRep(A)}. Tempo: ${Math.round(A.dura / 60)} min` }); // chegou: o que fazer lá
    });
  },
  presoParaViagemRep(j) { return !!(j.morto || j.corrida || j.caverna); },
  // o chão livre (sem água, sem pedra/casa, sem névoa para você) na frente do começo da missão, ou null
  destinoMissaoRep(j) {
    const A = j.prog.repA; if (!A || j.morto || j.corrida || j.caverna) return null;
    let alvo = null;
    if (A.tipo === 'escolta') {
      const K = this.clasNpc?.[A.cid]?.car, m = K && this.mercadoresPack?.().find((o) => o.id === K.A); if (!m) return;
      for (const g of m.cais ? [Math.PI / 3, -Math.PI / 3, 0] : [Math.PI, Math.PI / 2, -Math.PI / 2, 0]) { const x = m.x + Math.sin((m.ry || 0) + g) * 6, z = m.z + Math.cos((m.ry || 0) + g) * 6; if (fundoAgua(x, z) <= 0.05) { alvo = { x, z }; break; } }
    } else if (A.tipo === 'cacada') { // na beira da área, do lado de onde você vinha
      const d = Math.hypot(j.x - A.x, j.z - A.z) || 1, r = (A.r || 10) + 5;
      alvo = { x: A.x + (j.x - A.x) / d * r, z: A.z + (j.z - A.z) / d * r };
    } else alvo = { x: A.x, z: A.z }; // dungeon: a boca da gruta (o líder leva o time ao selo lá dentro)
    if (!alvo) return null;
    // um chão livre (sem água, sem pedra/casa, sem névoa para você) em volta do ponto
    let P = null;
    for (let r = 0; r <= 12 && !P; r += 3) for (let k = 0; k < (r ? 8 : 1) && !P; k++) {
      const x = alvo.x + Math.cos(k * Math.PI / 4) * r, z = alvo.z + Math.sin(k * Math.PI / 4) * r, q = { ...j, y: this.terreno.altura(x, z) };
      if (fundoAgua(x, z) <= 0.05 && this.livreParaHeroi(q, x, z)) P = { x, z };
    }
    return P;
  },
  // P: o lugar já escolhido no começo da contagem (canalMissaoRep); sem ele, escolhe agora
  teleMissaoRep(j, C, L, P = null) {
    const A = j.prog.repA; if (!A || j.morto || j.corrida || j.caverna) return;
    P ||= this.destinoMissaoRep(j);
    if (!P) return;
    delete A.vai; j.progSujo = true;
    // André 2026-12-07 ("foi só eu e o líder do outro, queria que fossem todos"): os seus recrutas que estão no mundo entram no
    // seu time (cabe o clã inteiro: TIME.max) e vão junto, mesmo os que não estavam no time
    this.chamarRecrutasRep(j);
    const leva = [j];
    for (const id of j.time?.membros || []) { const b = this.jogadores.get(id); if (b && b !== j && !leva.includes(b) && !b.morto && !b.corrida && (!b.caverna || b.bot)) leva.push(b); }
    if (L && !L.morto && !leva.includes(L)) leva.push(L);
    if (A.tipo === 'escolta') for (const x of this.amigosIa || []) { const b = x.amiga; if (b && !b.morto && b.ia?.caravana?.C === C.id && !leva.includes(b)) leva.push(b); }
    // o carrinho do líder parado no chão longe ficaria para trás: volta para a mochila dele (os packs ficam no chão, como na caravana)
    const c = L?.prog?.carrinho;
    if (A.tipo === 'escolta' && c?.chao) { (c.packs || []).forEach((pk, i) => this.packNoChao?.(pk, c.chao.x + i, c.chao.z + 0.8)); c.packs = []; c.chao = null; if (contar(L.prog.mochila, 'carrinho') < 1) guardar(L.prog.mochila, { k: 'carrinho', n: 1 }); L.progSujo = true; }
    const r2 = (v) => Math.round(v * 100) / 100;
    leva.forEach((b, i) => {
      const g = i * 2.4, x = P.x + (i ? Math.cos(g) * 2.2 : 0), z = P.z + (i ? Math.sin(g) * 2.2 : 0), y = this.terreno.altura(x, z), x0 = b.x, z0 = b.z;
      if (b.vila) b.vila = null;
      if (b.bot && b.caverna) { b.caverna = null; this.evento({ t: 'caverna', id: b.id, aberta: false }); } // caçava dentro de uma gruta
      if (b.montado) b.montado = null;
      if (b.veiculo === 'barquinho') { devolverBarquinho(b.prog); b.veiculo = null; b.progSujo = true; } // o barco volta para a bolsa
      Object.assign(b, { x, y, z, vy: 0, chao: true, dash: null, arrancada: null, esc: null, trava: 0, acao: null });
      if (b.bot) { this.amigoIaDe?.(b)?.teleRegAmiga?.(b, { x, z }, 'missão de aliado: todos vão ao começo'); this.teleportes = (this.teleportes | 0) + 1; if (b.ia) { b.ia.viagem = null; b.ia.av = null; } }
      else { b.cliente = null; b.orcT = null; delete b.prog.pos; }
      this.evento({ t: 'vila', id: b.id, fase: 'chegou', x0: r2(x0), z0: r2(z0), x: r2(x), y: r2(y), z: r2(z), poco: 1 }); // poco: sem o "Você voltou para a vila" (volta_vila.gd)
    });
    this.evento({ t: 'aviso', para: j.id, texto: `Todos foram levados para o começo da missão (${A.lugar || REPUTACAO[A.tipo]?.nome || 'missão'})` });
  },
  // André 2026-12-09 ("quando eu chamei o clã pra fazer dungeon na missão, ele tava fazendo pack... saiu da caverna da missão
  // de carrinho"): na Caçada e na Dungeon o líder aliado larga a caravana de pack do clã (como na Escolta: "eles param o que
  // estão fazendo"). Antes o teleporte da missão levava ele ainda dirigindo o carrinho e a caravana seguia mandando nele. Desce
  // do carrinho (que volta para a mochila), os packs já feitos (carrinho, costas, chão e recrutas) voltam a ser material no
  // Baú do Clã (nada se perde) e a caravana acaba sem contar a rota como perigosa. Vale igual para todo líder de clã
  largarCaravanaRep(C, L) {
    const E = this.clasNpc?.[C.id], K = E?.car, c = L.prog?.carrinho;
    if (L.veiculo === 'carrinho') { if (c) c.chao = { x: L.x, z: L.z, ry: L.ry || 0 }; L.veiculo = null; L.progSujo = true; }
    if (!K || !E) return;
    const packs = [], mer = L.prog?.prof?.mer;
    if (c?.packs?.length) { packs.push(...c.packs); c.packs = []; }
    if (L.prog.pack) { packs.push(L.prog.pack); L.prog.pack = null; }
    for (const x of this.amigosIa || []) { const b = x.amiga; if (b?.ia?.caravana?.C === C.id && b.prog?.pack) { packs.push(b.prog.pack); b.prog.pack = null; if (b.ia) b.ia.packDe = null; b.progSujo = true; } }
    for (const o of this.packsCaravana?.(K.id) || []) { packs.push(o); this.packsChao.splice(this.packsChao.indexOf(o), 1); }
    for (const pk of packs) for (const [k, q] of Object.entries(custoPack(pk.k, mer) || {})) guardar((E.bau ||= []), { k, n: q });
    K.feitos = 0; K.empacou = false; // a rota não conta como roubada nem empacada (fimCaravanaNpc)
    this.fimCaravanaNpc?.(C, E, L, false);
    this.logCar?.(E, `Caravana desfeita: o líder foi para uma missão de aliado (${packs.length} pack(s) voltaram ao baú)`);
  },
  // acabou (ok = cumpriu): marca o dia, dá a reputação e o líder sai do time
  fimMissaoRep(j, ok, texto) {
    const A = j.prog.repA; if (!A) return;
    j.prog.repA = null; const Fh = this.feitasHojeRep(j); Fh.f[A.cid] = ok ? 'ok' : 'falhou'; if (!ok && texto) (Fh.m ||= {})[A.cid] = String(texto).slice(0, 140); j.progSujo = true; // m: o motivo da falha no cartão (André 2026-12-07: "nem sei pq falhei")
    if (!ok && A.pk && contar(j.prog.mochila, A.pk) > 0 && !j.corrida) { tirar(j.prog.mochila, A.pk, 1); this.avisarProg?.(j); } // missão aceita antes de 2026-12-05 (o passe ia para a mochila): não fica de graça
    // as emboscadas da escolta que sobraram somem com a missão (antes ficavam no mundo para sempre, sem casa nem volta)
    for (let i = this.inimigos.length - 1; i >= 0; i--) { const e = this.inimigos[i]; if (e.sp?.missao === 'rep:' + j.id) { this.inimigos.splice(i, 1); this.evento({ t: 'nevoa_some', x: Math.round(e.x * 100) / 100, y: Math.round((e.y || 0) * 100) / 100, z: Math.round(e.z * 100) / 100 }); } }
    const C = this.claRep(A.cid), x = liderDoClaCtx(this, C);
    if (ok) this.ganharRep(j, A.cid, REPUTACAO.missao[A.tipo] | 0);
    if (A.tipo === 'escolta') { const K = this.clasNpc?.[A.cid]?.car; if (K?.missao) K.solta = 1; } // falhou/desistiu: a caravana não espera mais você
    // André 2026-12-05 ("acaba do nada, você nem sabe que acabou"): cumprir abre a janela grande de MISSÃO CONCLUÍDA (festa.gd,
    // o mesmo 'Missão cumprida: nome (+prêmio)' das outras missões); falhar abre a vermelha de MISSÃO FALHOU com o motivo
    const nome = `${REPUTACAO[A.tipo]?.nome || 'Missão'} de ${C?.n}`;
    const aviso = A.desistiu ? texto : ok ? `Missão cumprida: ${nome} (+${REPUTACAO.missao[A.tipo] | 0} de reputação)` : `Missão falhou: ${nome}. ${texto || 'Pode tentar outra amanhã'}`;
    this.evento({ t: 'aviso', para: j.id, texto: aviso });
    if (x?.amiga && x.amiga.time && x.amiga.time === j.time) { this.ajudasCla?.delete(x.amiga.id); x.sairTimeAmiga(j.id); }
    if (A.ra) { const y = (this.amigosIa || []).find((o) => o.amiga?.id === A.ra); if (y?.amiga?.time && y.amiga.time === j.time) y.sairTimeAmiga(j.id); } // o recruta que o líder trouxe volta com ele
    this.evento({ t: 'aliados', para: j.id, teste: this.testeAliados(j), lista: this.aliadosInfo(j) });
  },
  // um monstro caiu (simulacao morrer): conta na caçada de quem matou ou do time dele, dentro da clareira
  abateMissaoRep(c, de) {
    if (!de || c.tipo === 'jogador') return;
    for (const j of this.jogadores.values()) {
      const A = j.prog?.repA; if (!A || A.tipo !== 'cacada' || c.tipo !== A.b || j.bot) continue;
      // André 2026-12-06 ("horas conta, horas não conta... se é só o que o meu parceiro mata"): conta o bicho que caiu pela mão
      // de você, de alguém do seu time, dos recrutas que escoltam o líder aliado (eles não entram no time: timeDaEscolta), ou
      // que você ou alguém do time acertou antes (c.atacantes), mesmo que o último golpe seja de outro
      const T = j.time, deT = de.time || this.timeDaEscolta?.(de);
      const bateu = [...(c.atacantes || [])].some((id) => id === j.id || (T && T.membros.includes(id)));
      if (!(de === j || (T && T === deT) || bateu)) continue;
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
      // 2026-12-05: o líder aliado tem de ter entrado mesmo (Cr.membros é o time inteiro de quando o selo abriu, mesmo quem
      // ficou lá fora): ele está na corrida agora ou bateu em algum monstro dela
      const L = liderDoClaCtx(this, this.claRep(A.cid))?.amiga, junto = !!L && Cr.membros.has(L.id) && (L.corrida === Cr.id || (Cr.dano?.get(L.id) || 0) > 0);
      this.fimMissaoRep(j, junto, junto ? '' : 'Vitória, mas o líder aliado não estava na dungeon: a missão não contou');
    }
  },
  // a caravana do clã acabou (shared/caravana.js fimCaravanaNpc): cumpre a escolta de quem acompanhou até o fim
  fimCaravanaRep(C, K, ok) {
    for (const j of this.jogadores.values()) {
      const A = j.prog?.repA; if (!A || A.tipo !== 'escolta' || A.cid !== C.id || j.bot || A.car !== K?.id) continue;
      const deu = ok && A.perto && (K.entregues | 0) > 0;
      // 2026-12-07 (simulador das missões): a caravana acabou antes de você chegar no líder (ele caiu no caminho, o carrinho
      // empacou): não é culpa sua, ela recomeça (passoEscoltaRep). Depois de você chegar, falha com o motivo de verdade
      if (!deu && !A.perto) { A.car = 'refazer'; j.progSujo = true; continue; }
      const L = liderDoClaCtx(this, C)?.amiga;
      this.fimMissaoRep(j, deu, deu ? '' : ok && A.perto ? 'Os packs caíram e nenhum chegou ao mercador: a escolta falhou' : ok ? 'A caravana chegou, mas você não estava junto' : L?.morto ? `O líder de ${C.n} caiu: a escolta falhou` : K.empacou ? 'O carrinho empacou no caminho: a escolta falhou' : L?.prog?.carrinho?.quebrado ? 'O carrinho foi destruído: a escolta falhou' : 'A caravana se perdeu: a escolta falhou');
    }
  },
  // escolta: a caravana saiu, ele chega perto e, andando, vêm as emboscadas (monstros no nível do líder, do lado do carrinho)
  // alguém ainda está na escolta desta caravana (caravana.js: com o carrinho quebrado ela espera o conserto dele)
  escoltaVivaRep(K) { for (const j of this.jogadores.values()) if (!j.bot && j.prog?.repA?.tipo === 'escolta' && j.prog.repA.car === K?.id) return true; return false; },
  passoEscoltaRep(j, A, agora) {
    const C = this.claRep(A.cid), K0 = this.clasNpc?.[A.cid]?.car, L = liderDoClaCtx(this, C)?.amiga;
    // a caravana da missão sumiu: o servidor reiniciou no meio (a caravana não fica salva) ou ela acabou antes de você chegar
    // (fimCaravanaRep). Antes a missão ficava parada até o tempo acabar. Agora o clã monta outra (tenta por 2 min) e você
    // tem de novo os 10 min para chegar no líder
    if (A.car && (!K0 || K0.id !== A.car)) {
      const E0 = this.clasNpc?.[A.cid], x = liderDoClaCtx(this, C);
      if (L && !L.morto && x && !(L.time && L.time !== j.time)) {
        if (!(L.time && L.time === j.time)) { if (x.trocarDonoAmiga?.(j.id)) x.entrarTimeAmiga(L, j); }
        if (E0 && (!E0.car || E0.car.fase === 'fim')) { if (E0.car) E0.car = null; this.caravanaMissaoNpc?.(C, E0, L, this.amigosIa || [], j.prog); }
        const K1 = E0?.car;
        if (K1 && K1.fase !== 'fim') {
          Object.assign(A, { car: K1.id, perto: 0, ir: 0, emb: 0, refaz: 0, ate: agora + REPUTACAO.escolta.chegar * 1000 }); j.progSujo = true;
          this.evento({ t: 'aviso', para: j.id, texto: `A caravana de ${C.n} recomeçou. Você tem ${Math.round(REPUTACAO.escolta.chegar / 60)} min para chegar no líder` });
          return true;
        }
      }
      A.refaz ||= agora;
      if (agora - A.refaz > 120e3) this.fimMissaoRep(j, false, `${C.n} não conseguiu montar a caravana de novo`);
      return true;
    }
    const K = K0;
    if (!K || !L) return true; // ainda não saiu: espera (o tempo da missão corre)
    if (!A.car) { A.car = K.id; this.evento({ t: 'aviso', para: j.id, texto: (() => { const PA = this.mercadoresPack?.().find((n) => n.id === K.A); return PA ? `A caravana de ${C.n} saiu! O líder vai fazer os packs no mercador ${PA.nome.split(',')[0]} e espera você lá` : `A caravana de ${C.n} saiu! Vá até o líder`; })() }); }
    if (A.car !== K.id) return true;
    // André 2026-12-09 ("depois da escolta do pack demora 2 a 3 minutos até a missão finalizar, sem avisar nada"): o primeiro
    // pack entregue no mercador já cumpre (a mesma regra de fimCaravanaRep: você chegou no líder e K.entregues > 0). Antes
    // esperava a caravana do clã inteira acabar (descarregar todos os packs, um por vez) e o passo do clã bot, 1 vez por minuto
    if (A.perto && (K.entregues | 0) > 0 && (K.fase === 'entregar' || (K.fase === 'fim' && K.ok !== false))) { this.fimCaravanaRep(C, K, true); return true; }
    if (A.perto) K.solta = 1;
    // André 2026-12-06 ("o líder... rodando no mapa que nem uma louca. E eu tô tentando seguir"): antes de você chegar, o
    // ponto da missão é o mercador onde ele faz os packs (parado), não o líder andando até lá (montado, mais rápido que você)
    const PA = !A.perto && ['carro', 'fazer'].includes(K.fase) ? this.mercadoresPack?.().find((n) => n.id === K.A) : null;
    A.x = PA ? PA.x : L.x; A.z = PA ? PA.z : L.z;
    const d = Math.hypot(j.x - L.x, j.z - L.z);
    // André 2026-12-09 ("o carrinho parece estar quebrado... tô parado aqui, não entendi"): com o carrinho quebrado a caravana
    // fica parada esperando o conserto (o líder não sobe num carrinho quebrado). Antes não dizia nada e ficava assim até o
    // tempo da missão acabar (50 min). Agora avisa o que fazer e, sem conserto em REPUTACAO.escolta.conserto s, a escolta falha
    const cq = L.prog?.carrinho;
    // quebrou do lado do mercador de entrega e o líder fechou a caravana como entregue sem pack nenhum (caiu tudo): volta a
    // esperar o conserto e, consertado (os packs voltam ao carrinho), a descarregar (o mesmo em caravanaClaNpc, 1 vez por minuto)
    if (K.missao && (cq?.quebrado || (cq?.packs || []).length) && K.fase === 'fim' && K.ok !== false && !(K.entregues | 0) && !L.morto) { K.fase = 'entregar'; K.ok = undefined; }
    if (K.missao && cq?.quebrado && cq.chao) {
      if (!A.qb) { A.qb = agora; this.evento({ t: 'aviso', para: j.id, texto: `O carrinho de ${C.n} quebrou! Chegue perto dele e toque em Consertar (${Object.entries(VEICULOS.carrinho.consertoQuebrado).map(([k, q]) => `${q} ${ITENS[k]?.nome || k}`).join(' + ')}). Sem conserto em ${Math.round((REPUTACAO.escolta.conserto || 120) / 60)} min, a escolta falha` }); }
      else if (agora - A.qb > (REPUTACAO.escolta.conserto || 120) * 1000) { this.fimMissaoRep(j, false, 'O carrinho do líder quebrou e não foi consertado a tempo'); const E0 = this.clasNpc?.[A.cid]; if (E0?.car === K) this.fimCaravanaNpc?.(C, E0, L, false); return true; }
    } else if (A.qb) A.qb = 0;
    // André 2026-12-05: o líder vai a pé fazer os packs; você tem 10 min (REPUTACAO.escolta.chegar) para chegar a 5 m dele.
    // Chegou: o carrinho sai (K.solta, shared/caravana.js) e começam os 50 min (escolta.estrada) para entregar
    if (!A.perto) {
      // ou os dois no mercador dos packs (o robô de teste parava na frente do mercador e o líder do outro lado: 6 m, não contava)
      const noMerc = PA && Math.hypot(j.x - PA.x, j.z - PA.z) <= 10 && Math.hypot(L.x - PA.x, L.z - PA.z) <= 10;
      if (d <= REPUTACAO.escolta.junto || noMerc) {
        A.perto = agora; A.ate = agora + REPUTACAO.escolta.estrada * 1000; K.solta = 1; j.progSujo = true; if (K.fase === 'ir') A.ir = agora;
        this.evento({ t: 'aviso', para: j.id, texto: `Você chegou no líder! A caravana sai assim que os packs ficarem prontos. Tempo: ${Math.round(REPUTACAO.escolta.estrada / 60)} min` });
      }
      return true; // indo até ele: só o relógio de 10 min
    }
    // André 2026-12-09 (remoção aprovada: "remove horda de monstros permanente da escolta; se for no pé, sorte, missão
    // garantida; se for no PvP, a pessoa corre o grande risco de não completar"): a escolta não tem mais emboscada de monstro em
    // lugar nenhum. O perigo é só a guerra de verdade (Geada e jogadores que batem no carrinho na zona de PvP)
    if (K.fase === 'ir' && !A.ir) A.ir = Math.max(agora, A.perto);
    return false; // segue a conta de longe (perto do líder)
  },
  // a cada 1 s: tempo da missão, longe do lugar (aviso e contagem) e a morte (dá morteS s para voltar)
  passoMissaoRep(agora = Date.now()) {
    if (this.tempo < (this.repMT ?? 0)) return;
    this.repMT = this.tempo + 1;
    const lista = this.tempo >= (this.repLT ?? 0); if (lista) this.repLT = this.tempo + 3; // a cada 3 s a lista vai para o app: o atalho de missões mostra a missão (missao_ativa.gd aliada)
    for (const j of this.jogadores.values()) {
      const A = j.prog?.repA; if (!A || j.bot) continue;
      if (lista) this.evento({ t: 'aliados', para: j.id, teste: this.testeAliados(j), lista: this.aliadosInfo(j, agora) });
      if (agora > A.ate) { this.fimMissaoRep(j, false, A.tipo === 'escolta' && !A.perto ? 'Você não chegou no líder a tempo' : 'O tempo da missão acabou'); continue; }
      if (!A._viu) { A._viu = 1; this.voltaLiderMissaoRep(j, A); this.voltaRecrutasRep(j, A); } // o servidor reiniciou no meio: o líder volta para o time
      if (A.vai && j.corrida && this.corridas?.get(j.corrida)?.dg === A.dg) delete A.vai; // já entrou na dungeon da missão a pé
      if (A.vai && !A._canal && !this.presoParaViagemRep(j) && !this.entrando(j) && this.timeProntoRep(j, A)) this.canalMissaoRep(j, this.claRep(A.cid), liderDoClaCtx(this, this.claRep(A.cid))?.amiga); // caiu na contagem do teleporte
      if (j.morto) { A.mt = agora; A.lg = 0; continue; }
      if (A.tipo === 'escolta' && this.passoEscoltaRep(j, A, agora)) { A.lg = 0; continue; }
      // Dungeon (2026-12-05): sem contagem de longe. Antes contava a distância até o líder desde o aceite: indo até a dungeon
      // (centenas de metros) o líder ficava para trás e em 60 s a missão falhava. Vale a vitória com ele lá dentro
      // (vitoriaMissaoRep); a corrida aberta para a missão que acabou sem vitória falha
      if (A.tipo === 'dungeon') {
        // André 2026-12-06 ("uma dungeon que não tem fim, que não precisa de passe... matando mob infinitamente"; e de novo:
        // "pensei que você ia mudar a dungeon"): o Ir leva à boca da gruta e, no túnel, antes do selo, fica o Covil (campo de
        // caça: os monstros voltam sempre). Na missão, ao pisar no túnel da gruta da missão, o líder aliado leva o time direto
        // ao selo e abre a dungeon de verdade (corrida com começo, ondas e chefe no fim): o Covil fica para trás
        const D = DUNGEONS.find((o) => o.id === A.dg);
        if (D && !j.corrida && !A.cr && !j.caverna && !this.entrando(j) && j.chao !== false && this.tempo >= (A.cvT || 0)) {
          const c = noTunel(D.T, j.x, j.z);
          if (c && c.s > 1 && c.s < D.porta + 0.5) { /* 2026-12-07: também parado na frente do selo (a Fenda do Warrok tem só 5,5 m de túnel: passava da faixa entre um segundo e outro) */ A.cvT = this.tempo + 5; if (this.timeProntoRep(j, A)) this.levarAoSeloMissaoRep(j, D, A); }
        }
        if (j.corrida && this.corridas?.get(j.corrida)?.dg === A.dg && !A.cr) A.cr = j.corrida; // entrou na corrida do time
        if (A.cr && j.corrida === A.cr) this.liderAlcancaRep(j, A);
        if (A.cr && !this.corridas?.has(A.cr)) this.fimMissaoRep(j, false, `A corrida na ${A.lugar} acabou sem vitória: a missão falhou`);
        continue;
      }
      // caçada: perto da clareira, mas só depois de chegar nela (2026-12-05: antes contava desde o aceite, e indo até lá a
      // missão falhava em 60 s); escolta: perto do líder (passoEscoltaRep já esperou você chegar na caravana)
      const L = A.tipo === 'escolta' ? liderDoClaCtx(this, this.claRep(A.cid))?.amiga : null;
      const longe = L ? !L.morto && Math.hypot(j.x - L.x, j.z - L.z) > REPUTACAO.longe : Math.hypot(j.x - A.x, j.z - A.z) > A.r + REPUTACAO.longe;
      if (!L && !A.chegou) { if (longe) continue; A.chegou = agora; j.progSujo = true; this.evento({ t: 'aviso', para: j.id, texto: `Você chegou na ${A.lugar}. Fique na clareira até o fim da caçada` }); }
      if (!longe) { if (A.lg) this.evento({ t: 'aviso', para: j.id, texto: 'De volta ao lugar da missão' }); A.lg = 0; continue; }
      if (A.mt && agora - A.mt < REPUTACAO.morteS * 1000) continue; // caiu há pouco: tempo para voltar
      if (!A.lg) { A.lg = agora; this.evento({ t: 'aviso', para: j.id, texto: `${L ? 'Volte para perto do líder' : 'Volte para a clareira'}: ${REPUTACAO.longeS} s` }); continue; }
      const fica = REPUTACAO.longeS - (agora - A.lg) / 1000;
      if (fica <= 0) { this.fimMissaoRep(j, false, 'Você se afastou demais: a missão falhou'); continue; }
      if (Math.floor(fica) % 15 === 0 && Math.floor(fica) !== A.av) { A.av = Math.floor(fica); this.evento({ t: 'aviso', para: j.id, texto: `${L ? 'Volte para perto do líder' : 'Volte para a clareira'}: ${Math.ceil(fica)} s` }); }
    }
  },
  // Dungeon (2026-12-07, simulador das missões): você venceu a dungeon inteira e a missão falhava porque o líder ficou lá
  // fora (estava longe quando o selo abriu, morreu e renasceu no totem, ou não achou a entrada). Com você lá dentro, o líder
  // vivo do time que passa 8 s fora da corrida aparece atrás de você no chão da dungeon
  liderAlcancaRep(j, A) {
    const x = liderDoClaCtx(this, this.claRep(A.cid)), L = x?.amiga, Cr = this.corridas?.get(A.cr);
    if (!L || !Cr || L.morto || j.morto || L.corrida === Cr.id || !(L.time && L.time === j.time)) { A.fora = 0; return; }
    if (!A.fora) { A.fora = this.tempo; return; }
    if (this.tempo - A.fora < 8) return;
    const q = [[-2.5, 0], [2.5, 0], [0, -2.5], [0, 2.5], [0, 0]].map(([dx, dz]) => ({ x: j.x + dx, z: j.z + dz })).map((p) => ({ ...p, c: noDungeon(Cr.D, p.x, p.z) })).find((p) => p.c && Math.abs(p.c.y - (j.y || 0)) < 1.5);
    if (!q) return;
    const x0 = L.x, z0 = L.z;
    x.teleRegAmiga?.(L, { x: q.x, z: q.z }, 'missão: o líder alcança o time na dungeon'); this.teleportes = (this.teleportes | 0) + 1;
    Object.assign(L, { x: q.x, z: q.z, y: q.c.y, vy: 0, chao: true, montado: null, acao: null, esc: null, caverna: L.caverna || { desde: this.tempo }, corrida: Cr.id });
    if (L.ia) { L.ia.viagem = null; L.ia.av = null; }
    Cr.membros.add(L.id); A.fora = 0;
    const r2 = (v) => Math.round(v * 100) / 100;
    this.evento({ t: 'vila', id: L.id, fase: 'chegou', x0: r2(x0), z0: r2(z0), x: r2(q.x), y: r2(q.c.y), z: r2(q.z), poco: 1 });
    this.evento({ t: 'aviso', para: j.id, texto: `${L.nome} alcançou você na dungeon` });
  },
  // o líder aliado está de pé no seu time? Sem ele a dungeon não conta (vitoriaMissaoRep), então ninguém entra sozinho: chama
  // de novo, avisa e espera (André 2026-12-25: voltou de uma queda e entrou só ele)
  timeProntoRep(j, A) {
    const L = () => { const a = liderDoClaCtx(this, this.claRep(A.cid))?.amiga; return !!a && !a.morto && !!a.time && a.time === j.time; };
    if (L()) return true;
    this.voltaLiderMissaoRep(j, A);
    if (L()) return true;
    if (this.tempo >= (A._avL || 0)) { A._avL = this.tempo + 15; this.evento({ t: 'aviso', para: j.id, texto: `Esperando o líder de ${this.claRep(A.cid)?.n} voltar para o seu time` }); }
    return false;
  },
  // os seus recrutas vêm para o seu time: no aceite, na volta de uma queda e de novo na hora de abrir o selo (André 2026-12-25:
  // "normalmente já faz time automático com meus recrutas. Dessa vez não fez"). Quem ficou preso num time velho, sem você, sai
  // dele antes. Caído ou ainda dentro de outra dungeon não vem agora
  chamarRecrutasRep(j) {
    for (const x of this.recrutasNoMundo?.(j) || []) {
      const b = x.amiga; if (!b || b.morto || (b.time && b.time === j.time)) continue;
      if (b.corrida && !this.corridas?.has(b.corrida)) b.corrida = null; // a corrida já acabou
      if (b.corrida) continue;
      if (b.time) this.sairDoTime(b, `${b.nome} saiu do time`);
      x.entrarTimeAmiga?.(b, j);
    }
  },
  // voltou ao jogo, ou vai abrir o selo, com a Dungeon da missão ainda por abrir
  voltaRecrutasRep(j, A) {
    if (A.tipo !== 'dungeon' || A.cr || j.corrida) return;
    this.chamarRecrutasRep(j);
    const L = liderDoClaCtx(this, this.claRep(A.cid))?.amiga, r = A.ra && this.jogadores.get(A.ra); // e o recruta do líder aliado
    if (L?.time && L.time === j.time && !(r?.time && r.time === j.time)) this.recrutaAliadoRep(j, A.cid);
  },
  // o servidor reiniciou com a missão no meio (o time não volta com o reinício): Caçada e Dungeon chamam o líder de novo
  voltaLiderMissaoRep(j, A) {
    const x = liderDoClaCtx(this, this.claRep(A.cid)), a = x?.amiga;
    if (!a || a.morto || (a.time && a.time === j.time) || a.time) return;
    if (x.trocarDonoAmiga?.(j.id) && x.entrarTimeAmiga(a, j) && A.tipo === 'dungeon' && !A.cr && !j.corrida) { const r = A.ra && this.jogadores.get(A.ra); if (!(r?.time && r.time === j.time)) this.recrutaAliadoRep(j, A.cid); }
  },
};
