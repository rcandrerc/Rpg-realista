// Carga do dia (André 2026-11-24: "agora com os clãs jogando, à medida que eles forem recrutando, a população dos bots
// vai aumentando naturalmente, né? Aí a gente vai testando"). Sem teste de carga: o servidor junta, a cada
// CARGA_DIA.amostraMin minutos, quantos bots estão em jogo, quantos jogadores, o passo médio e o pico do servidor e a
// memória. A ronda das 9h tira daqui a linha "bots x passo x memória" do relatório, para ver até onde o servidor aguenta.
// index.js lê uma vez por minuto (a janela da /saude), guarda as amostras em dados/carga.jsonl (CARGA_DIA.guardaH horas)
// e mostra o resumo das últimas CARGA_DIA.mostraH horas em /saude/dia. O passo do servidor tem 50 ms de orçamento.
export const CARGA_DIA = { amostraMin: 10, guardaH: 48, mostraH: 24 };
export const CARGA_DIA_MAX = (CARGA_DIA.guardaH * 60) / CARGA_DIA.amostraMin; // amostras guardadas (48 h de 10 em 10 min)

// junta a leitura de 1 min na amostra em andamento: bots, jogadores, pico e memória ficam no maior; o passo, na média.
// acima = minutos em que algum passo passou do orçamento (um passo do servidor; acima disso ele atrasa todo mundo). O pico
// sozinho engana: o servidor reinicia a cada merge que mexe nele (André 22/11, #750: ferramentas/servidor/empacotar.sh
// marca todo pacote como urgente, e ele instala na conferida seguinte, até 5 min depois) e também às 5h e às 14h de
// Brasília (REINICIO). A sala que nasce de novo quando alguém volta a entrar dá um tranco (teste local de 24/11: 68 ms
// quando a sala nasce e 172 ms um minuto depois, e depois disso no máximo 38 ms). Os minutos acima mostram se o tranco
// virou rotina. Na lista, a amostra que chega fora do passo de 10 min marca um reinício.
export function juntarLeitura(a, { bots = 0, jogadores = 0, passoMs = 0, picoMs = 0, memMb = 0, orcamentoMs = 50 } = {}) {
  const pico = Number(picoMs) || 0;
  a.n = (a.n || 0) + 1;
  a.soma = (a.soma || 0) + (Number(passoMs) || 0);
  a.pico = Math.max(a.pico || 0, pico);
  a.acima = (a.acima || 0) + (pico > orcamentoMs ? 1 : 0);
  a.bots = Math.max(a.bots || 0, bots | 0);
  a.jog = Math.max(a.jog || 0, jogadores | 0);
  a.mem = Math.max(a.mem || 0, memMb | 0);
  return a;
}

// fecha a amostra (t = quando fechou, em ms); sem leitura nenhuma, null
export function fecharAmostra(a, t) {
  if (!a?.n) return null;
  return { t, bots: a.bots, jog: a.jog, passo: +(a.soma / a.n).toFixed(2), pico: +a.pico.toFixed(1), acima: a.acima, mem: a.mem };
}

// resumo das últimas `horas` h: o máximo de bots e de jogadores juntos, o passo médio (só das amostras com bot em jogo,
// que é a carga que interessa; sem nenhuma, de todas), o pico do passo, os minutos com passo acima do orçamento (de
// `minutos` lidos), a memória máxima e a amostra com mais bots
export function resumoDia(lista, agora, horas = CARGA_DIA.mostraH) {
  const l = (lista || []).filter((c) => c && c.t >= agora - horas * 3600e3 && c.t <= agora);
  const max = (k) => l.reduce((m, c) => Math.max(m, c[k] || 0), 0);
  const comBots = l.filter((c) => c.bots > 0), base = comBots.length ? comBots : l;
  const topo = l.reduce((m, c) => (!m || c.bots > m.bots || (c.bots === m.bots && c.passo > m.passo) ? c : m), null);
  return {
    horas,
    amostras: l.length,
    cobreH: l.length ? +((agora - l[0].t) / 3600e3).toFixed(1) : 0,
    botsMax: max('bots'),
    jogadoresMax: max('jog'),
    passoMedioMs: base.length ? +(base.reduce((s, c) => s + (c.passo || 0), 0) / base.length).toFixed(2) : null,
    passoPicoMs: max('pico'),
    minAcima: l.reduce((s, c) => s + (c.acima || 0), 0),
    minutos: l.length * CARGA_DIA.amostraMin,
    memMaxMb: max('mem'),
    comMaisBots: topo ? { t: topo.t, bots: topo.bots, jog: topo.jog, passo: topo.passo, pico: topo.pico, mem: topo.mem } : null,
    partes: partesDoDia(l),
  };
}

// passo por parte (server/partes-passo.js, ronda 07/12) nas amostras do dia que trazem a medida: ms = a média por passo
// (amostra sem a parte conta 0: ela ficou fora das mais caras), pico = o maior, culpa = em quantos passos acima do orçamento
// ela foi a maior (de passosAcima), n = chamadas por passo (bots, heróis, monstros), cada = ms por chamada (média das
// amostras). gcMs = a coleta de lixo, ms por passo; cpuMs = o processador por passo; maquina = a média das amostras (proc,
// ocupada, roubo e carga; o roubo também no maior). As `max` mais caras, mais as culpadas de passo acima
export function partesDoDia(l, max = 10) {
  const com = (l || []).filter((c) => c?.partes?.partes);
  if (!com.length) return null;
  const S = {}, M = { proc: [], ocupada: [], roubo: [], carga: [] }; let passos = 0, acima = 0, gc = 0, cpu = 0, nucleos = null;
  for (const c of com) {
    passos += c.partes.passos || 0; acima += c.partes.acima || 0; gc += Number(c.partes.gc?.ms) || 0; cpu += Number(c.partes.cpu) || 0;
    const m = c.partes.maquina; if (m) { for (const k in M) if (Number.isFinite(m[k])) M[k].push(m[k]); nucleos = m.nucleos ?? nucleos; }
    for (const [k, v] of Object.entries(c.partes.partes)) { const s = (S[k] ||= { ms: 0, pico: 0, culpa: 0, n: 0, cada: 0, vezes: 0 }); s.ms += Number(v?.ms) || 0; s.pico = Math.max(s.pico, Number(v?.pico) || 0); s.culpa += v?.culpa | 0; s.n += Number(v?.n) || 0; s.cada += Number(v?.cada) || 0; s.vezes++; }
  }
  const lista = Object.entries(S).map(([k, s]) => ({ k, ms: s.ms / com.length, s })).sort((a, b) => b.ms - a.ms);
  const escolhidas = [...lista.slice(0, max), ...lista.slice(max).filter((x) => x.s.culpa)];
  const partes = {};
  for (const { k, ms, s } of escolhidas) { const n = s.n / s.vezes; partes[k] = { ms: +ms.toFixed(2), pico: +s.pico.toFixed(1), culpa: s.culpa, n: n >= 1 ? +n.toFixed(1) : +n.toPrecision(2), cada: +(s.cada / s.vezes).toFixed(3) }; }
  const media = (v) => (v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : null);
  const maquina = M.proc.length ? { proc: media(M.proc), ocupada: media(M.ocupada), roubo: media(M.roubo), rouboMax: M.roubo.length ? Math.max(...M.roubo) : null, carga: media(M.carga), nucleos } : null;
  const r = { amostras: com.length, passos, passosAcima: acima, gcMs: +(gc / com.length).toFixed(2), cpuMs: +(cpu / com.length).toFixed(2), maquina, partes, dentro: dentroDoDia(com) };
  const ra = rarasDoDia(com); if (ra) r.raras = ra;
  return r;
}
// raras no dia (server/partes-passo.js, raras: contas que rodam pouco mas podem segurar um passo): n e ms somados nas
// amostras, maior = a chamada mais longa do dia. As `max` de chamada mais longa
function rarasDoDia(com, max = 10) {
  const R = {};
  for (const c of com) for (const [k, v] of Object.entries(c.partes.raras || {})) { const s = (R[k] ||= { n: 0, ms: 0, maior: 0 }); s.n += v?.n | 0; s.ms += Number(v?.ms) || 0; s.maior = Math.max(s.maior, Number(v?.maior) || 0); }
  const ks = Object.keys(R); if (!ks.length) return null;
  const r = {};
  for (const k of ks.sort((a, b) => R[b].maior - R[a].maior).slice(0, max)) r[k] = { n: R[k].n, ms: +R[k].ms.toFixed(1), maior: +R[k].maior.toFixed(2) };
  return r;
}
// por dentro das partes no dia (server/partes-passo.js, dentro): média das amostras que mediram por dentro (amostra sem a
// conta conta 0 no ms e no n), us = média das amostras que têm a conta, pico = o maior
function dentroDoDia(com, max = 14) {
  const D = {}; let k0 = 0;
  for (const c of com) {
    const d = c.partes.dentro?.partes; if (!d) continue; k0++;
    for (const [k, v] of Object.entries(d)) { const s = (D[k] ||= { ms: 0, n: 0, us: 0, pico: 0, vezes: 0 }); s.ms += Number(v?.ms) || 0; s.n += Number(v?.n) || 0; s.us += Number(v?.us) || 0; s.pico = Math.max(s.pico, Number(v?.pico) || 0); s.vezes++; }
  }
  if (!k0) return null;
  const partes = {};
  for (const [k, s] of Object.entries(D).sort((a, b) => b[1].ms - a[1].ms).slice(0, max)) { const n = s.n / k0; partes[k] = { ms: +(s.ms / k0).toFixed(3), n: n >= 1 ? +n.toFixed(1) : +n.toPrecision(2), us: +(s.us / s.vezes).toFixed(2), pico: +s.pico.toFixed(2) }; }
  return { amostras: k0, partes };
}
