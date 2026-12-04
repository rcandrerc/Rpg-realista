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
import { REPUTACAO, CLAS_NPC } from './dados.js';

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
    if (!j.bot) this.evento({ t: 'aviso', para: j.id, texto: `${this.claRep(cid).n} veio ajudar: sobram ${Math.ceil(saldoSemana(this.repCom(j, cid, agora), this.multCla(cid)) / 60)} min nesta semana` });
  },
  // a cada 5 s: desconta o tempo do clã que está no time; zerou (ou quem chamou saiu), o líder sai do time
  passoReputacao(agora = Date.now()) {
    if (!this.ajudasCla?.size || this.tempo < (this.repT ?? 0)) return;
    this.repT = this.tempo + 5;
    const vistos = new Set();
    for (const [botId, A] of [...this.ajudasCla]) {
      const ctx = this.amigosIa?.find((x) => x.amiga?.id === botId), a = ctx?.amiga, j = this.jogadores.get(A.jid);
      if (!a || !j || j.conta !== A.conta || !(a.time && a.time === j.time)) { this.ajudasCla.delete(botId); continue; } // saiu do time por outro caminho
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
    return CLAS_NPC.filter((C) => !raca || C.raca === raca).map((C) => {
      const m = this.multCla(C.id), R = this.repCom(j, C.id, agora), nv = nivelRep(R.r, m), prox = REPUTACAO.niveis[nv + 1];
      return { id: C.id, n: C.n, lider: C.lider, nvCla: this.clasNpc?.[C.id]?.nv || 1, r: R.r | 0, nivel: REPUTACAO.niveis[nv].n, i: nv, prox: prox ? Math.round(prox.min * m) : null,
        semana: REPUTACAO.semana[nv] | 0, sobra: Math.floor(saldoSemana(R, m)), noTime: noTime.has(C.id) };
    });
  },
  // mensagem 'aliados' do app/leve ({ acao: 'ver' }): manda a lista
  aliados(id) {
    const j = this.jogadores.get(id); if (!j || j.bot) return;
    this.evento({ t: 'aliados', para: id, lista: this.aliadosInfo(j) });
  },
};
