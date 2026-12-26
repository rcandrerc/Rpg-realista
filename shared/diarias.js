// Missões diárias (André 2026-11-16): aba "Diárias" na janela de Missões, ao lado da "História". As 4 de DIARIAS
// (shared/dados.js) valem uma vez por dia; o dia vira à meia-noite de Brasília. O que conta passa pelo mesmo funil da
// história (Simulacao.historia chama contarDiaria). Terminou: o jogador toca em "Receber" (ouro + XP); recebendo todas
// as do nível dele (do Nv 28 entra a do boss de mundo, André 2026-12-22), ganha o bônus. O estado fica na conta (prog.diarias = { d: 'AAAA-MM-DD', n: { id: quanto }, r: [ids recebidas],
// b: 1 se já levou o bônus }) e vai para o app junto com o progresso (avisarProg manda "di", o resumo pronto).
import { MISSOES_LIGA, DIARIAS, PLANTIO, PESCA, COLETA, naBaseCla, BOSSES_MUNDO } from './dados.js';
import { xpProximo, NIVEL_MAX } from './progresso.js';
import { areaPlantio, QUADRADOS_PLANTIO } from './plantio.js';
import { zonaFechadaEm } from './historia.js';

const r2 = (n) => Math.round(n * 100) / 100;
const DIA_MS = 86400000;
// o dia de Brasília do instante ms ('2026-11-16') e quando ele acaba (ms)
let diaN = NaN, diaTxt = ''; // o último dia escrito: cada bot pergunta a cada passo, e o texto só muda à meia-noite
export const diaDiarias = (ms) => {
  const t = ms + DIARIAS.fuso * 3600000, n = Math.floor(t / 86400000);
  if (n !== diaN) { diaTxt = new Date(t).toISOString().slice(0, 10); diaN = n; }
  return diaTxt;
};
export const fimDoDia = (ms) => { const f = DIARIAS.fuso * 3600000; return Math.floor((ms + f) / DIA_MS) * DIA_MS + DIA_MS - f; };
const DEF = Object.fromEntries(DIARIAS.lista.map((D) => [D.id, D]));
// o que a diária D paga no nível nv
export const premioDiaria = (nv, D = null) => { const k = D?.premio || 1; return { ouro: Math.round((DIARIAS.ouro + DIARIAS.ouroNv * nv) * k), xp: nv >= NIVEL_MAX ? 0 : Math.max(1, Math.round(xpProximo(nv) * DIARIAS.xp * k)) }; };
// as diárias do nível nv (a do boss só do D.nivel em diante, André 2026-12-22); o bônus pede todas estas
export const diariasDoNivel = (nv) => DIARIAS.lista.filter((D) => !D.nivel || (nv | 0) >= D.nivel);
const todasRecebidas = (st, nv) => diariasDoNivel(nv).every((D) => st.r.includes(D.id));

// confere o que veio da conta (progressoValido); do dia que passou não sobra nada
export function diariasValidas(v) {
  if (!v || typeof v !== 'object' || typeof v.d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v.d)) return null;
  const n = {};
  for (const D of DIARIAS.lista) { const q = v.n?.[D.id]; if (Number.isInteger(q) && q > 0) n[D.id] = Math.min(q, D.n); }
  const r = Array.isArray(v.r) ? [...new Set(v.r.filter((id) => DEF[id] && n[id] >= DEF[id].n))] : [];
  return { d: v.d, n, r, ...(v.b === 1 && r.length >= DIARIAS.lista.filter((D) => !D.nivel).length ? { b: 1 } : {}) };
}

// o quadrado de plantar livre mais perto de (x, z), até 200 m (2026-12-19: o mapa inteiro é área de plantio; antes ia
// para o meio da área de plantio mais perto): para onde o "Ir" da diária de plantar leva
function plantioPerto(sim, x, z, ok) {
  const Q = PLANTIO.quadrado, ci = Math.floor(x / Q), ck = Math.floor(z / Q);
  for (let r = 0; r <= 50; r++) {
    let b = null, md = Infinity;
    for (let di = -r; di <= r; di++) for (let dk = -r; dk <= r; dk++) {
      if (Math.max(Math.abs(di), Math.abs(dk)) !== r || !areaPlantio(ci + di, ck + dk) || sim.plantioQ?.has(ci + di + ',' + (ck + dk))) continue;
      const px = (ci + di + 0.5) * Q, pz = (ck + dk + 0.5) * Q, d = Math.hypot(px - x, pz - z);
      if (d < md && !naBaseCla(px, pz) && ok(px, pz)) { md = d; b = { x: px, z: pz }; }
    }
    if (b) return b;
  }
  // nada a 200 m (só há duas fazendas de plantio no mundo, 26/12): o quadrado livre mais perto da lista toda
  let b = null, md = Infinity;
  for (const key of QUADRADOS_PLANTIO.keys()) {
    if (sim.plantioQ?.has(key)) continue;
    const [i, k] = key.split(',').map(Number), px = (i + 0.5) * Q, pz = (k + 0.5) * Q, d = Math.hypot(px - x, pz - z);
    if (d < md && !naBaseCla(px, pz) && ok(px, pz)) { md = d; b = { x: px, z: pz }; }
  }
  return b;
}

export const Diarias = {
  // as diárias de hoje da conta (vira o dia sozinho)
  diariasDe(j) {
    const p = j.prog, hoje = diaDiarias(this.agoraMs());
    if (p.diarias?.d !== hoje) { p.diarias = { d: hoje, n: {}, r: [] }; j.progSujo = true; }
    return p.diarias;
  },
  temDiarias(j) { return (MISSOES_LIGA.diarias || !!j?.bot) && !!j && (!j.bot || !!j.semTeto || !!j.tarefas) && (j.prog?.nivel || 0) >= DIARIAS.nivel; }, // semTeto: Cecília e Dario também (André 2026-11-16)
  // missões desligadas (André 2026-11-27): o jogador não vê as Diárias, mas os bots seguem plantando árvores, pescando e
  // cortando como antes ("grindava um pouco, cuidava um pouco da plantação"): é a rotina deles, não missão
  // algo aconteceu (o mesmo ev/d da história): conta nas diárias que casam
  contarDiaria(j, ev, d = {}) {
    if (!this.temDiarias(j)) return;
    const D = DIARIAS.lista.find((o) => o.ev === ev && (!o.tipos || o.tipos.includes(d.tipo))); if (!D || (D.nivel && (j.prog.nivel | 0) < D.nivel)) return;
    const st = this.diariasDe(j), antes = st.n[D.id] || 0; if (antes >= D.n) return;
    st.n[D.id] = Math.min(D.n, antes + Math.max(1, d.n | 0)); j.progSujo = true;
    if (st.n[D.id] >= D.n) {
      this.evento({ t: 'aviso', para: j.id, texto: `Diária feita: ${D.txt}! Receba em Missões > Diárias` });
      this.evento({ t: 'diaria', para: j.id, id: D.id, feita: true });
    }
    this.avisarProgUmaVez(j);
  },
  // manda o progresso só se ainda não vai um neste passo (matar e coletar já mandam)
  avisarProgUmaVez(j) {
    if (!this.eventos.some((e) => e.t === 'prog' && e.para === j.id)) this.avisarProg(j);
  },
  // o resumo que o app desenha (vai junto do progresso): fim = ms até virar o dia
  diariasInfo(j) {
    if (!this.temDiarias(j)) return null;
    const nv = j.prog.nivel, st = this.diariasDe(j), pr = premioDiaria(nv), agora = this.agoraMs();
    return { fim: fimDoDia(agora) - agora, ouro: pr.ouro, xp: pr.xp, bonus: DIARIAS.bonus, b: st.b === 1,
      l: diariasDoNivel(nv).map((D) => ({ id: D.id, txt: D.txt, n: Math.min(D.n, st.n[D.id] || 0), t: D.n, r: st.r.includes(D.id),
        ...(D.premio ? { o: premioDiaria(nv, D).ouro, x: premioDiaria(nv, D).xp } : {}) })) }; // o/x: prêmio próprio (a do boss)
  },
  // mensagem do app: { acao: 'receber', id } | { acao: 'ir', id } | { acao: 'ver' } (abriu a aba; app antigo: nada a fazer)
  diaria(id, m) {
    const j = this.jogadores.get(id); if (!j || (j.bot && !j.semTeto && !j.tarefas) || !m) return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    if (m.acao === 'ver') return; // abrir a aba contava para a história (apagada em 2026-12-22)
    if (!this.temDiarias(j)) return aviso(`Diárias abrem no Nv ${DIARIAS.nivel}`);
    const D = DEF[m.id]; if (!D || (D.nivel && (j.prog.nivel | 0) < D.nivel)) return;
    const st = this.diariasDe(j);
    if (m.acao === 'ir') {
      const a = this.alvoDiaria(j, D);
      if (!a) return aviso(D.ir === 'boss' ? 'Nenhum boss de mundo vivo agora: eles voltam umas horas depois de derrotados' : 'Dá para fazer aqui mesmo');
      return this.evento({ t: 'diaria_ir', para: id, id: D.id, alvo: a });
    }
    if (m.acao !== 'receber') return;
    if ((st.n[D.id] || 0) < D.n) return aviso(`Falta: ${D.txt} (${st.n[D.id] || 0}/${D.n})`);
    if (st.r.includes(D.id)) return aviso('Já recebeu esta hoje');
    st.r.push(D.id); j.progSujo = true;
    const p = j.prog, pr = premioDiaria(p.nivel, D);
    p.ouro += pr.ouro; this.caixa?.(j, 'diaria', pr.ouro);
    let txt = `+${pr.ouro} ouro`;
    if (todasRecebidas(st, p.nivel) && st.b !== 1) { st.b = 1; p.ouro += DIARIAS.bonus; this.caixa?.(j, 'diaria', DIARIAS.bonus); txt += ` · bônus de todas: +${DIARIAS.bonus} ouro`; }
    if (pr.xp) this.ganharXP(j, pr.xp);
    aviso(`Diária recebida: ${txt}${pr.xp ? ` · +${pr.xp} XP` : ''}`);
    this.evento({ t: 'diaria', para: id, id: D.id, recebeu: true });
    this.avisarProg(j);
  },
  // para onde o "Ir" da diária leva: { x, z, nome } (o lugar aberto mais perto), ou null
  alvoDiaria(j, D) {
    const aberto = (x, z) => !zonaFechadaEm(j.prog, x, z), perto = (L, f) => {
      let b = null, md = Infinity;
      for (const o of L) { if (!f(o)) continue; const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < md) { md = d; b = o; } }
      return b;
    };
    if (D.ir === 'plantio') {
      const b = plantioPerto(this, j.x, j.z, aberto);
      return b && { x: r2(b.x), z: r2(b.z), nome: 'um lugar para plantar' };
    }
    if (D.ir === 'caca') {
      const nv = j.prog.nivel, ok = (c) => !c.def.boss && aberto(c.def.x, c.def.z) && (c.def.nivel || 1) <= nv + 2;
      const b = perto(this.cacas.map((c) => ({ ...c, x: c.def.x, z: c.def.z })), (c) => ok(c) && (c.def.nivel || 1) >= nv - 12) || perto(this.cacas.map((c) => ({ ...c, x: c.def.x, z: c.def.z })), ok);
      return b && { x: b.def.x, z: b.def.z, nome: b.def.nome || 'o campo' };
    }
    if (D.ir === 'pesca') {
      const b = perto(this.spots, (v) => v.ativo && v.tipo === 'comum' && aberto(v.x, v.z) && PESCA.spots[v.tipo]);
      return b ? { x: r2(b.x), z: r2(b.z), nome: 'o spot de pesca' } : { x: -3, z: 180, nome: 'o Lago Grande' };
    }
    if (D.ir === 'boss') { // o boss de mundo vivo mais forte até 5 níveis acima dele, numa região aberta; senão o mais fraco vivo
      const vivos = (this.inimigos || []).filter((e) => e.bm && !e.morto && BOSSES_MUNDO[e.bm] && !BOSSES_MUNDO[e.bm].dg && aberto(e.x, e.z));
      const nv = j.prog.nivel | 0, bons = vivos.filter((e) => (e.nivel || 1) <= nv + 5).sort((a, b) => (b.nivel || 1) - (a.nivel || 1));
      const b = bons[0] || vivos.sort((a, b) => (a.nivel || 1) - (b.nivel || 1))[0];
      return b && { x: r2(b.arena?.x ?? b.x), z: r2(b.arena?.z ?? b.z), nome: b.nome || BOSSES_MUNDO[b.bm].nome };
    }
    if (D.ir === 'coleta') {
      const b = perto(this.coletaveis.values(), (no) => D.tipos.includes(no.tipo) && !no.plantada && COLETA[no.tipo] && aberto(no.x, no.z) && this.cargas(j, no) > 0);
      return b && { x: r2(b.x), z: r2(b.z), nome: COLETA[b.tipo].nome };
    }
    return null;
  },
};
