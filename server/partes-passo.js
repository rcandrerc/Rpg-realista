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
// janela (ms por passo, quantas e a maior pausa): ela cai dentro de alguma parte e pode ser a causa de um pico. cpu = o
// processador que o Node gastou por passo (perto de ms: o passo é conta de verdade; bem abaixo: o passo esperou, por disco
// ou por outro programa na máquina). maquina = a máquina na janela: proc = % de um núcleo que o servidor usou, ocupada =
// % da máquina toda ocupada (todos os programas), roubo = % que a nuvem tirou da máquina (steal), carga = loadavg de 1 min.
// dentro (2026-12-07): por dentro das partes, onde vai o tempo do herói, da IA dos bots, dos monstros e do envio: o tempo
// inteiro de cada conta miúda (teto das casas, parede à frente, alvo mais perto...), com o que ela chama, só em 1 de cada
// `cadaDentro` passos. Essas se somam umas dentro das outras (a parede à frente inclui o teto): não somam o passo. Para
// cada uma: ms = média por passo medido; n = chamadas por passo; us = microssegundos por chamada; pico = o maior num passo.
// mundo: quantos corpos, casas e peças sólidas havia no fim do minuto (o custo dessas contas cresce com eles).
// raras (2026-12-07): contas que rodam pouco mas podem segurar um passo inteiro (os picos acima de 50 ms): o bot procurando
// onde plantar, refazer o chão e o desenho das bases, refazer as peças sólidas dos terrenos... Medidas em TODA chamada
// (dentro do passo ou fora dele, como num pedido do celular), com o que ela chama. Para cada uma: n = chamadas na janela,
// ms = o tempo somado delas na janela e maior = a chamada mais longa (ms). Listadas da maior para a menor.
// PARTES_PASSO=0 no ambiente desliga tudo (sem embrulho nenhum).
import fs from 'node:fs';
import os from 'node:os';
import { performance, PerformanceObserver } from 'node:perf_hooks';

export const PARTES_PASSO = {
  ligado: process.env.PARTES_PASSO !== '0',
  // funções da Simulacao medidas (as que o passo chama, mais a foto do mundo). Nome que não existir é pulado
  nomes: ['passoAmiga', 'passoJogador', 'passoLeve', 'leveAndouVeiculo', 'passoInimigo', 'passoCampos', 'passoCacas', 'passoProjeteis', 'passoGuerra', 'passoDuplasGuerra', 'passoTimes', 'passoArena', 'passoDuelos', 'passoTrocas', 'passoBosses', 'passoHistoria', 'passoGuilda', 'passoCaverna', 'passoCorridas', 'passoCaixa', 'passoJantares', 'passoMissoesCla', 'passoPatente', 'passoReputacao', 'cobrarCla', 'passoClasNpc', 'passoObraCasas', 'passoRecrutasSemLider', 'passoProdRecrutas', 'passoCidades', 'bonusClaPasso', 'passoSpots', 'passoPacks', 'passoVeiculos', 'foto'],
  mostrar: 12, // partes listadas em /saude
  guardar: 10, // partes guardadas em cada amostra de 10 min (as mais caras, mais as que foram culpadas de passo acima)
  // por dentro das partes: funções da Simulacao, do terreno dela e da área de interesse (server/visao.js). Nome que não existir é pulado
  dentro: {
    sim: ['cabecaAmiga', 'protegerAmiga', 'passoSozinhoAmiga', 'cerebroAmiga', 'tentarEscalar', 'paredeAFrente', 'casaAFrente', 'passoVertical', 'moverJogador', 'colidir', 'colidirCorpos', 'maisPerto', 'inimigosDe', 'primeiroInimigo', 'inimigoPerto', 'visaoLivre', 'projBate',
      // a cabeça dos bots por dentro (2026-12-07: ~1,2 ms dos ~3,4 ms da cabecaAmiga na Oracle ainda sem nome)
      'guerraAmiga', 'ferramentaRecruta', 'passoFazendaRecruta', 'protegerVeiculoAmiga', 'caravanaAmiga', 'almaAmiga', 'passoTimeAmiga', 'passoChatAmiga', 'andarAmiga',
      'irLongeAmiga', 'atacarAmiga', 'sentidosAmiga', 'inimigosDePerto', 'alvoSozinhoAmiga', 'barcoEscoltaAmiga', 'corpoLiderDe', 'rouboAmiga', 'usarHabQ', 'mover'],
    terreno: ['teto', 'altura', 'rochaEm'],
    visao: ['preparar', 'paraJogador'],
  },
  cadaDentro: 5, // mede por dentro 1 passo a cada 5
  mostrarDentro: 30, // contas por dentro listadas (as mais caras por passo)
  // raras: funções da Simulacao medidas em toda chamada (rodam pouco; o que importa é a chamada mais longa)
  raras: ['quadradoPlantioAmiga', 'plantarSozinhoAmiga', 'longeAmiga', 'lugarRecursoAmiga', 'pontosAmiga', 'passoBasesNpc', 'avisarBases', 'refazerBases', 'refazerChaoBases', 'refazerSolidosLotes', 'arrumarPecasBase', 'loteDaAmiga', 'casaFora', 'colocarPeca', 'ordensLiderNpc', 'nascerNaCaca', 'salvarClasNpc', 'aplicarFuncao', 'encomendaAmiga', 'passoCidadesNpc', 'obraBotCidade', 'enviarBasesMudadas', 'salvarBases'],
  mostrarRaras: 12, // raras listadas (as de chamada mais longa)
};

const MARCA = Symbol('partesPasso'), MARCA_D = Symbol('partesPassoDentro'), MARCA_R = Symbol('partesPassoRaras');
const janela = () => ({ passos: 0, ms: 0, cpu: 0, acima: 0, soma: Object.create(null), pico: Object.create(null), culpa: Object.create(null), n: Object.create(null), gcMs: 0, gcN: 0, gcMaior: 0,
  dPassos: 0, dSoma: Object.create(null), dN: Object.create(null), dPico: Object.create(null), // d: por dentro (só os passos medidos por dentro)
  rN: Object.create(null), rSoma: Object.create(null), rMaior: Object.create(null) }); // r: raras (toda chamada)
// a máquina toda (Linux): /proc/stat, linha "cpu" = user nice system idle iowait irq softirq steal (em tiques)
const lerStat = () => { try { const v = fs.readFileSync('/proc/stat', 'utf8').split('\n', 1)[0].trim().split(/\s+/).slice(1, 9).map(Number); if (v.length < 8 || v.some((x) => !Number.isFinite(x))) return null; return { total: v.reduce((a, b) => a + b, 0), ocioso: v[3] + v[4], roubo: v[7] }; } catch { return null; } };
const dois = (v) => Math.round(v * 100) / 100;
const quantas = (v) => (v >= 1 ? +v.toFixed(1) : +v.toPrecision(2)); // uma vez por minuto = 0,00083 por passo

export class PartesPasso {
  constructor({ orcamentoMs = 50, ligado = PARTES_PASSO.ligado, nomes = PARTES_PASSO.nomes } = {}) {
    this.orcamentoMs = orcamentoMs; this.ligado = ligado; this.nomes = nomes;
    this.noPasso = false; this.dentro = false;
    this.agora = Object.create(null); this.chamadas = Object.create(null); // o passo em andamento
    this.min = janela(); this.amostra = janela(); // a janela de 1 min da /saude e a amostra de 10 min (carga-dia.js)
    this.ultimoMin = null; this.cpu0 = null;
    this.temDentro = false; this.dMede = false; this.dConta = 0; this.dEm = Object.create(null); this.dAgora = Object.create(null); this.dN = Object.create(null); // por dentro
    this.rEm = Object.create(null); // raras: a que está rodando agora (a mesma chamada dentro dela mesma não conta de novo)
    this.sim = null; // a sala medida (mundo: quantos corpos e peças)
  }

  novaJanela() { const J = janela(); if (this.nucleos) { J.t0 = performance.now(); J.proc0 = process.cpuUsage(); J.stat0 = lerStat(); } return J; }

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
    this.sim = sim;
    return n;
  }

  // por dentro das partes: embrulha as contas miúdas da sala (sim), do terreno dela e da área de interesse (visao). Conta o
  // tempo inteiro de cada uma (com o que ela chama; a mesma chamada dentro dela mesma não conta de novo), só nos passos
  // medidos por dentro (1 a cada cadaDentro). Devolve quantas embrulhou
  instrumentarDentro(sim, visao = null, nomes = PARTES_PASSO.dentro) {
    if (!this.ligado) return 0;
    const n = this.embrulharDentro(sim, nomes.sim || [], '') + this.embrulharDentro(sim?.terreno, nomes.terreno || [], 'terreno.') + this.embrulharDentro(visao, nomes.visao || [], 'visao.');
    if (n) this.temDentro = true;
    return n;
  }
  embrulharDentro(obj, nomes, pre) {
    if (!obj) return 0;
    const P = this; let n = 0;
    for (const nome of nomes) {
      const f = obj[nome], rot = pre + nome;
      if (typeof f !== 'function' || f[MARCA_D]) continue;
      const emb = function () { // arguments, não ...a: a conta miúda é chamada centenas de vezes por passo
        if (!P.dMede || P.dEm[rot]) return f.apply(this, arguments);
        P.dEm[rot] = true; const t = performance.now();
        try { return f.apply(this, arguments); } finally { P.dEm[rot] = false; P.dAgora[rot] = (P.dAgora[rot] || 0) + (performance.now() - t); P.dN[rot] = (P.dN[rot] || 0) + 1; }
      };
      emb[MARCA_D] = true; emb[MARCA] = f[MARCA]; // (embrulho da parte por baixo continua marcado)
      obj[nome] = emb; n++;
    }
    return n;
  }

  // raras: embrulha as funções da sala que rodam pouco mas podem segurar um passo inteiro; mede toda chamada (n, o tempo
  // somado e a mais longa). Devolve quantas embrulhou
  instrumentarRaras(sim, nomes = PARTES_PASSO.raras) {
    if (!this.ligado || !sim) return 0;
    const P = this; let n = 0;
    for (const nome of nomes) {
      const f = sim[nome];
      if (typeof f !== 'function' || f[MARCA_R]) continue;
      const emb = function () {
        if (P.rEm[nome]) return f.apply(this, arguments);
        P.rEm[nome] = true; const t = performance.now();
        try { return f.apply(this, arguments); } finally { P.rEm[nome] = false; P.somarRara(nome, performance.now() - t); }
      };
      emb[MARCA_R] = true; emb[MARCA] = f[MARCA]; emb[MARCA_D] = f[MARCA_D]; // (os outros embrulhos por baixo continuam marcados)
      sim[nome] = emb; n++;
    }
    return n;
  }
  somarRara(nome, ms) {
    if (!(ms >= 0)) return;
    for (const J of [this.min, this.amostra]) { J.rN[nome] = (J.rN[nome] || 0) + 1; J.rSoma[nome] = (J.rSoma[nome] || 0) + ms; if (ms > (J.rMaior[nome] || 0)) J.rMaior[nome] = ms; }
  }

  comecarPasso() { if (this.ligado) { this.noPasso = true; this.cpu0 = process.cpuUsage(); this.dMede = this.temDentro && ++this.dConta % PARTES_PASSO.cadaDentro === 0; } }

  // a máquina em cada janela (só o servidor liga): o servidor, a máquina toda, o roubo da nuvem e a carga
  ligarMaquina() {
    if (!this.ligado || this.nucleos) return;
    this.nucleos = os.availableParallelism?.() || os.cpus().length || 1;
    this.min = this.novaJanela(); this.amostra = this.novaJanela();
  }
  maquina(J) {
    const ms = J.proc0 ? performance.now() - J.t0 : 0; if (!(ms > 0)) return null;
    const p = process.cpuUsage(J.proc0), s0 = J.stat0, s1 = lerStat();
    const r = { proc: Math.round((p.user + p.system) / 10 / ms), carga: +os.loadavg()[0].toFixed(2), nucleos: this.nucleos };
    if (s0 && s1 && s1.total > s0.total) { const d = s1.total - s0.total; r.ocupada = Math.round(100 * (1 - (s1.ocioso - s0.ocioso) / d)); r.roubo = +((100 * (s1.roubo - s0.roubo)) / d).toFixed(1); }
    return r;
  }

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
    if (this.dMede) { // passo medido por dentro: cada conta miúda vai para as duas janelas
      this.dMede = false;
      const DA = this.dAgora, DN = this.dN;
      for (const J of [this.min, this.amostra]) {
        J.dPassos++;
        for (const k in DA) { const v = DA[k]; J.dSoma[k] = (J.dSoma[k] || 0) + v; J.dN[k] = (J.dN[k] || 0) + DN[k]; if (v > (J.dPico[k] || 0)) J.dPico[k] = v; }
      }
      this.dAgora = Object.create(null); this.dN = Object.create(null); this.dEm = Object.create(null);
    }
    const A = this.agora, C = this.chamadas;
    let soma = 0, maior = 'resto', maiorMs = -1;
    for (const k in A) { const v = A[k]; soma += v; if (v > maiorMs) { maiorMs = v; maior = k; } }
    const total = Math.max(Number(totalMs) || 0, soma), resto = total - soma;
    A.resto = resto; C.resto = 1; if (resto > maiorMs) maior = 'resto';
    let cpu = 0; if (this.cpu0) { const c = process.cpuUsage(this.cpu0); cpu = (c.user + c.system) / 1000; this.cpu0 = null; }
    for (const J of [this.min, this.amostra]) {
      J.passos++; J.ms += total; J.cpu += cpu;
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
    const r = { passos: J.passos, ms: dois(J.ms / J.passos), cpu: dois(J.cpu / J.passos), acima: J.acima, partes };
    if (J.gcN) r.gc = { ms: dois(J.gcMs / J.passos), n: J.gcN, maior: +J.gcMaior.toFixed(1) };
    if (J.dPassos) r.dentro = PartesPasso.resumirDentro(J, PARTES_PASSO.mostrarDentro);
    const ra = PartesPasso.resumirRaras(J, PARTES_PASSO.mostrarRaras); if (ra) r.raras = ra;
    return r;
  }
  // raras: as `max` de chamada mais longa, com quantas chamadas (n), o tempo somado (ms) e a mais longa (maior); null sem nenhuma
  static resumirRaras(J, max) {
    const ks = Object.keys(J.rN || {}); if (!ks.length) return null;
    const r = {};
    for (const k of ks.sort((a, b) => J.rMaior[b] - J.rMaior[a]).slice(0, max)) r[k] = { n: J.rN[k], ms: dois(J.rSoma[k]), maior: dois(J.rMaior[k]) };
    return r;
  }
  // por dentro: as `max` contas miúdas mais caras por passo medido (ms), com chamadas por passo (n), us por chamada e pico
  static resumirDentro(J, max) {
    const P = J.dPassos, partes = {};
    for (const k of Object.keys(J.dSoma).sort((a, b) => J.dSoma[b] - J.dSoma[a]).slice(0, max)) {
      const N = J.dN[k] || 0;
      partes[k] = { ms: +(J.dSoma[k] / P).toFixed(3), n: quantas(N / P), us: N ? +((1000 * J.dSoma[k]) / N).toFixed(2) : 0, pico: +(J.dPico[k] || 0).toFixed(2) };
    }
    return { passos: P, partes };
  }

  // a cada minuto (a janela da /saude): guarda o minuto que acabou e começa outro
  fecharMinuto() { if (!this.ligado) return null; this.ultimoMin = this.fechar1(this.min, PARTES_PASSO.mostrar); if (this.ultimoMin) this.ultimoMin.mundo = this.mundo(); this.min = this.novaJanela(); return this.ultimoMin; }
  // quantos corpos, casas e peças sólidas a sala tem agora (só conta; uma vez por minuto)
  mundo() {
    const S = this.sim; if (!S) return null;
    try {
      let bots = 0, vivos = 0; for (const j of S.jogadores?.values?.() || []) if (j.bot) bots++; for (const e of S.inimigos || []) if (!e.morto) vivos++;
      const T = S.terreno;
      return { jogadores: S.jogadores?.size ?? 0, bots, inimigos: S.inimigos?.length ?? 0, vivos, casas: T?.casas?.length ?? 0, doJogador: T?.doJogador?.length ?? 0, solidos: T?.solidos?.length ?? 0, obstaculos: S.obstaculos?.length ?? 0,
        veios: S.veiosComuns?.size ?? 0 }; // veios e árvores batidos (a árvore volta em 24 h): o tamanho da lista que a foto e o envio passam a cada passo
    } catch { return null; }
  }
  fechar1(J, max) { const r = PartesPasso.resumir(J, max), m = r && this.maquina(J); if (m) r.maquina = m; return r; }

  // a cada amostra de 10 min (server/carga-dia.js): o resumo dela vai junto na amostra; sem passo nenhum, null
  fecharAmostra() { if (!this.ligado) return null; const r = this.fechar1(this.amostra, PARTES_PASSO.guardar); this.amostra = this.novaJanela(); return r; }
}
