// Passo por parte (ronda dos robôs de 07/12, carta branca de desempenho): o passo do servidor (50 ms de orçamento) está em
// 33 ms de média com uns 40 bots e passa dos 50 ms em quase todo minuto. Antes de cortar, medir onde o tempo vai: a IA de
// cada bot (passoAmiga), o herói de cada um (passoJogador), cada monstro (passoInimigo), a guerra, a foto do mundo e o
// envio para os celulares. Só mede, nada muda no jogo.
// Como mede: as funções de NOMES da Simulacao da sala ganham um embrulho que soma o tempo de cada chamada, só dentro do
// passo da sala (comecarPasso/fecharPasso no tick do server/index.js) e só a chamada de fora (uma parte chamada dentro de
// outra conta na de fora; assim as partes não se somam duas vezes). O que nenhuma parte mede vira "resto".
// Mostra: /saude (partes: o último minuto fechado) e cada amostra de 10 min do server/carga-dia.js (a ronda lê em
// /saude/dia). Para cada parte: ms = média por passo; pico = o maior tempo dela num passo só; culpa = em quantos passos
// acima do orçamento ela foi a maior; n = quantas chamadas por passo (bots, heróis, monstros); cada = ms por chamada (o
// custo de cada bot, herói ou monstro). acima = passos acima do orçamento na janela. gc = a coleta de lixo do Node na
// janela (ms por passo, quantas e a maior pausa): ela cai dentro de alguma parte e pode ser a causa de um pico.
// PARTES_PASSO=0 no ambiente desliga tudo (sem embrulho nenhum).
import { performance, PerformanceObserver } from 'node:perf_hooks';

export const PARTES_PASSO = {
  ligado: process.env.PARTES_PASSO !== '0',
  // funções da Simulacao medidas (as que o passo chama, mais a foto do mundo). Nome que não existir é pulado
  nomes: ['passoAmiga', 'passoJogador', 'passoLeve', 'leveAndouVeiculo', 'passoInimigo', 'passoCampos', 'passoCacas', 'passoProjeteis', 'passoGuerra', 'passoDuplasGuerra', 'passoTimes', 'passoArena', 'passoDuelos', 'passoTrocas', 'passoBosses', 'passoHistoria', 'passoGuilda', 'passoCaverna', 'passoCorridas', 'passoCaixa', 'passoJantares', 'passoMissoesCla', 'passoPatente', 'passoReputacao', 'cobrarCla', 'passoClasNpc', 'passoObraCasas', 'passoRecrutasSemLider', 'passoProdRecrutas', 'passoSpots', 'passoPacks', 'passoVeiculos', 'foto'],
  mostrar: 12, // partes listadas em /saude
  guardar: 10, // partes guardadas em cada amostra de 10 min (as mais caras, mais as que foram culpadas de passo acima)
};

const MARCA = Symbol('partesPasso');
const janela = () => ({ passos: 0, ms: 0, acima: 0, soma: Object.create(null), pico: Object.create(null), culpa: Object.create(null), n: Object.create(null), gcMs: 0, gcN: 0, gcMaior: 0 });
const dois = (v) => Math.round(v * 100) / 100;
const quantas = (v) => (v >= 1 ? +v.toFixed(1) : +v.toPrecision(2)); // uma vez por minuto = 0,00083 por passo

export class PartesPasso {
  constructor({ orcamentoMs = 50, ligado = PARTES_PASSO.ligado, nomes = PARTES_PASSO.nomes } = {}) {
    this.orcamentoMs = orcamentoMs; this.ligado = ligado; this.nomes = nomes;
    this.noPasso = false; this.dentro = false;
    this.agora = Object.create(null); this.chamadas = Object.create(null); // o passo em andamento
    this.min = janela(); this.amostra = janela(); // a janela de 1 min da /saude e a amostra de 10 min (carga-dia.js)
    this.ultimoMin = null;
  }

  // embrulha as funções da Simulacao desta sala (no próprio objeto: os bots, que são Proxy dela em amiga.js, veem o embrulho)
  instrumentar(sim) {
    if (!this.ligado || !sim) return 0;
    const P = this; let n = 0;
    for (const nome of this.nomes) {
      const f = sim[nome];
      if (typeof f !== 'function' || f[MARCA]) continue;
      const emb = function (...a) {
        if (!P.noPasso || P.dentro) return f.apply(this, a);
        P.dentro = true; const t = performance.now();
        try { return f.apply(this, a); } finally { P.dentro = false; P.somar(nome, performance.now() - t); }
      };
      emb[MARCA] = true;
      sim[nome] = emb; n++;
    }
    return n;
  }

  comecarPasso() { if (this.ligado) this.noPasso = true; }

  // a coleta de lixo do Node (só o servidor liga; o aviso chega depois da pausa, por isso conta por janela e não por passo)
  ligarGc() {
    if (!this.ligado || this.gc) return;
    try {
      this.gc = new PerformanceObserver((lista) => { for (const e of lista.getEntries()) for (const J of [this.min, this.amostra]) { J.gcMs += e.duration; J.gcN++; if (e.duration > J.gcMaior) J.gcMaior = e.duration; } });
      this.gc.observe({ entryTypes: ['gc'] });
    } catch (e) { this.gc = null; console.warn('passo por parte: sem medida da coleta de lixo:', e.message); }
  }

  // trecho do passo medido à mão (o envio para os celulares, o medidor): t0 = abrir(); ...; fechar('envio', t0). O que o
  // trecho chamar de NOMES conta nele (não duas vezes)
  abrir() { if (!this.noPasso || this.dentro) return -1; this.dentro = true; return performance.now(); }
  fechar(nome, t0) { if (t0 < 0 || !this.noPasso) return; this.dentro = false; this.somar(nome, performance.now() - t0); }

  somar(nome, ms) {
    if (!this.noPasso || !(ms >= 0)) return;
    this.agora[nome] = (this.agora[nome] || 0) + ms;
    this.chamadas[nome] = (this.chamadas[nome] || 0) + 1;
  }

  // fim do passo da sala: totalMs = o passo inteiro (tick do server/index.js)
  fecharPasso(totalMs) {
    if (!this.noPasso) return;
    this.noPasso = false; this.dentro = false;
    const A = this.agora, C = this.chamadas;
    let soma = 0, maior = 'resto', maiorMs = -1;
    for (const k in A) { const v = A[k]; soma += v; if (v > maiorMs) { maiorMs = v; maior = k; } }
    const total = Math.max(Number(totalMs) || 0, soma), resto = total - soma;
    A.resto = resto; C.resto = 1; if (resto > maiorMs) maior = 'resto';
    for (const J of [this.min, this.amostra]) {
      J.passos++; J.ms += total;
      for (const k in A) { const v = A[k]; J.soma[k] = (J.soma[k] || 0) + v; if (v > (J.pico[k] || 0)) J.pico[k] = v; J.n[k] = (J.n[k] || 0) + C[k]; }
      if (total > this.orcamentoMs) { J.acima++; J.culpa[maior] = (J.culpa[maior] || 0) + 1; }
    }
    this.agora = Object.create(null); this.chamadas = Object.create(null);
  }

  // resumo de uma janela: as `max` partes mais caras (ms por passo), mais as culpadas de passo acima que ficaram de fora
  static resumir(J, max) {
    if (!J?.passos) return null;
    const lista = Object.keys(J.soma).map((k) => ({ k, ms: J.soma[k] / J.passos })).sort((a, b) => b.ms - a.ms);
    const escolhidas = lista.slice(0, max);
    for (const x of lista.slice(max)) if (J.culpa[x.k]) escolhidas.push(x);
    const partes = {};
    for (const { k, ms } of escolhidas) { const n = J.n[k] || 0; partes[k] = { ms: dois(ms), pico: +(J.pico[k] || 0).toFixed(1), culpa: J.culpa[k] || 0, n: quantas(n / J.passos), cada: n ? +(J.soma[k] / n).toFixed(3) : 0 }; }
    const r = { passos: J.passos, ms: dois(J.ms / J.passos), acima: J.acima, partes };
    if (J.gcN) r.gc = { ms: dois(J.gcMs / J.passos), n: J.gcN, maior: +J.gcMaior.toFixed(1) };
    return r;
  }

  // a cada minuto (a janela da /saude): guarda o minuto que acabou e começa outro
  fecharMinuto() { if (!this.ligado) return null; this.ultimoMin = PartesPasso.resumir(this.min, PARTES_PASSO.mostrar); this.min = janela(); return this.ultimoMin; }

  // a cada amostra de 10 min (server/carga-dia.js): o resumo dela vai junto na amostra; sem passo nenhum, null
  fecharAmostra() { if (!this.ligado) return null; const r = PartesPasso.resumir(this.amostra, PARTES_PASSO.guardar); this.amostra = janela(); return r; }
}
