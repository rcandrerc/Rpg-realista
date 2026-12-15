// Arena PvP 5x5 e X1 (5x5 e X1 desde 2026-12-15, antes 4x4; André 2026-11-21; times livres desde 2026-11-30: "posso pegar Geada no meu time só nessa situação...
// a única jeito de entrar com o time montado é se eu der time anteriormente... fora isso, é totalmente aleatório").
// Os lados são Sol (oeste) e Lua (leste), não raças: Geada e Chama caem misturados. Quem está num time entra junto, do
// mesmo lado; o resto é sorteado. Fora da arena tudo segue Geada x Chama. Estas funções entram na Simulacao (Object.assign no fim de
// simulacao.js), então "this" é a Simulacao (ou a "janela" de um NPC, contextoDeAmigo em shared/amiga.js).
//
// - Entrada: botão PvP no menu do topo (godot-prototipo/arena_pvp.gd) manda { acao: 'fila' | 'sair' | 'info' | 'comprar' }.
//   Na fila vai também o modo (PVP.modos: '5x5' ou 'x1'); sem modo = PVP.modoPadrao. Cada modo tem a sua fila.
// - Fila: com PVP.time * 2 pessoas de verdade começa na hora; senão, depois de PVP.espera s os bots (das duas raças)
//   completam os times. Uma partida por vez (a arena é uma só).
// - Quem é de verdade cai num lado sorteado (equilibrando), com quem está no time dele (shared/simulacao.js j.time).
// - A partida leva todo mundo para a arena (shared/mundo.js ARENA_PVP: disco plano dentro da névoa, ninguém chega a pé),
//   cada time na sua base. Contagem de PVP.contagem s e PVP.duracao s de luta. Lá dentro só os dois times se acertam
//   (inimigosDe e ferir em simulacao.js); a névoa e a guerra de fora não valem.
// - Ninguém morre de verdade: quem zera a vida cai (abate para o outro time) e levanta na base em PVP.renascer s, sem
//   perder XP nem desgastar. Vence o time com mais abates no fim do tempo (André: "o time que matar mais nesse tempo
//   vence"); empate vale empate. No fim, a janela com os abates de cada um e quem venceu; depois todo mundo volta para
//   onde estava, com a vida e a mana de antes (a arena não serve de cura).
// - Moeda: Insígnias da Arena (prog.pvp.pts), para a Loja da Arena (LOJA_PVP, preço fixo).
import { PVP, LOJA_PVP, LOJA_PVP_REGRAS, ITENS, TITULOS, A } from './dados.js';
import { guardar, contar, nomeItem, HABS, SKILL_MAX, NIVEL_SEM_TOMO } from './progresso.js';

// dia de Brasília da loja (os limites por dia e o sorteio dos Tomos viram juntos)
export const diaLojaPvp = (ms = Date.now()) => new Date(ms + LOJA_PVP_REGRAS.fuso * 3600e3).toISOString().slice(0, 10);
// Tomos do dia (André 2026-11-30): o mesmo sorteio para todo mundo no dia (semente = o dia). Skill que tem Tomo, nível do
// VI ao X, sem repetir a skill. Devolve as ofertas no formato de LOJA_PVP ({ id, k: 'tomo', h, nv, n, preco, dia }).
export function tomosDoDia(dia = diaLojaPvp()) {
  let x = 2166136261; for (const ch of dia) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0;
  const sorte = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
  const sk = Object.keys(HABS).filter((h) => HABS[h].tomo).sort(), R = LOJA_PVP_REGRAS, r = [];
  while (r.length < R.tomos && sk.length) {
    const h = sk.splice(Math.floor(sorte() * sk.length), 1)[0], nv = NIVEL_SEM_TOMO + 1 + Math.floor(sorte() * (SKILL_MAX - NIVEL_SEM_TOMO));
    r.push({ id: `tomo_${h}_${nv}`, k: 'tomo', h, nv, n: 1, preco: R.porNivel * nv, dia: R.tomoDia });
  }
  return r;
}
// a loja de hoje: a fixa e os Tomos do dia
export const lojaPvpHoje = (dia = diaLojaPvp()) => [...LOJA_PVP, ...tomosDoDia(dia)];
// quantas desta oferta a conta já comprou hoje (prog.pvp.hj = { d: dia, c: { id: n } })
const compradasHoje = (P, id, dia) => (P?.hj?.d === dia ? P.hj.c?.[id] | 0 : 0);

const r2 = (v) => Math.round(v * 100) / 100;
// o modo da fila (PVP.modos: '5x5', 'x1'; André 2026-12-15): o que o modo não diz vem de PVP
export function modoPvp(k) {
  const id = PVP.modos?.[k] ? k : PVP.modoPadrao, o = PVP.modos?.[id] || {};
  return { id, nome: o.nome || `Arena ${PVP.time}x${PVP.time}`, time: o.time ?? PVP.time, duracao: o.duracao ?? PVP.duracao, espera: o.espera ?? PVP.espera, base: o.base ?? PVP.base,
    arena: o.arena || PVP.arena, rounds: o.rounds | 0, entreRounds: o.entreRounds ?? PVP.contagem, moeda: o.moeda || null };
}
const MODOS = () => Object.keys(PVP.modos || { [PVP.modoPadrao]: 1 });
const modoDe = (f) => modoPvp(f?.modo);
const LADOS = ['sol', 'lua']; // oeste, leste (PVP.times)
const OUTRO = { sol: 'lua', lua: 'sol' };
const venceuRound = (M) => LADOS.some((t) => M.ganhos[t] >= Math.floor(M.rounds / 2) + 1);
const embaralhar = (l) => { for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };

export const Arena = {
  // ---------- regras de quem pode entrar ----------
  motivoSemPvp(j) {
    if (!j || j.morto || j.criando || j.cenaAte > this.tempo) return 'Você não pode entrar na arena agora';
    if (j.pvp) return 'Você já está numa partida';
    if (j.duelo) return 'Você está num duelo';
    if (j.troca) return 'Você está numa troca';
    if (j.veiculo) return 'Desça do veículo para entrar na arena';
    if (this.naCaverna(j)) return 'Saia da caverna para entrar na arena';
    if (this.motivoCarga?.(j)) return this.motivoCarga(j);
    if (this.emCombate(j)) return 'Você está em combate';
    return '';
  },
  // os dois estão na mesma partida, em times diferentes, com a luta valendo
  rivaisArena(a, b) {
    const P = a?.pvp, Q = b?.pvp;
    return !!P && !!Q && P.M === Q.M && P.M.fase === 'luta' && P.time !== Q.time;
  },
  // a partida de cada modo (cada um tem a sua arena: o 5x5 e o X1 rodam juntos). partidaPvp = a do 5x5 (nome antigo)
  partidaDoModo(k) { return (this.partidasPvp ||= {})[modoPvp(k).id] || null; },
  guardarPartida(k, M) { const P = (this.partidasPvp ||= {}); if (M) P[k] = M; else delete P[k]; this.partidaPvp = P[PVP.modoPadrao] || null; },
  // os inimigos de c na arena (para inimigosDe)
  inimigosArena(c) {
    const P = c.pvp; if (!P || P.M.fase !== 'luta') return [];
    const l = [];
    for (const id of P.M.ids) { const o = this.jogadores.get(id); if (o && o !== c && o.pvp?.M === P.M && o.pvp.time !== P.time && !o.morto) l.push(o); }
    return l;
  },
  naArenaPvp(x, z, folga = 0) { const A = PVP.arena; return Math.hypot(x - A.x, z - A.z) <= A.r + folga; },

  // ---------- comando do celular ----------
  arenaPvp(id, m) {
    const j = this.jogadores.get(id); if (!j || !m || typeof m !== 'object') return;
    const aviso = (texto) => this.evento({ t: 'aviso', para: id, texto });
    const fila = (this.filaPvp ||= []);
    if (m.acao === 'info') return this.infoPvp(j);
    if (m.acao === 'fila') {
      const ja = fila.find((f) => f.id === id);
      if (ja && ja.modo !== modoPvp(m.modo).id) fila.splice(fila.indexOf(ja), 1); // trocou de modo: sai da outra fila
      else if (ja) return this.infoPvp(j);
      const mo = this.motivoSemPvp(j); if (mo) return aviso(mo);
      const md = modoPvp(m.modo);
      fila.push({ id, t: this.tempo, modo: md.id });
      aviso(this.partidaDoModo(md.id) ? `Na fila (${md.nome}): a partida de agora termina e a sua começa` : `Na fila (${md.nome}): procurando jogadores`);
      return this.avisarFilaPvp();
    }
    if (m.acao === 'sair') {
      const i = fila.findIndex((f) => f.id === id);
      if (i >= 0) { fila.splice(i, 1); aviso('Você saiu da fila da Arena'); this.avisarFilaPvp(); return this.infoPvp(j); }
      if (j.pvp) { this.sairArena(j, 'saiu'); aviso('Você saiu da partida (sem Insígnias)'); }
      return;
    }
    if (m.acao === 'comprar') return this.comprarPvp(j, String(m.id || ''));
  },
  // pontos, placar, fila e a loja (a janela do app)
  infoPvp(j) {
    const p = j.prog.pvp || {}, fila = this.filaPvp || [];
    // André 2026-11-30: cada oferta leva o item (k, h, nv) para o app desenhar o ícone; dia/hoje = limite por dia e quantas já
    // comprou hoje; td = é Tomo do dia (troca à meia-noite de Brasília)
    const dia = diaLojaPvp();
    const loja = lojaPvpHoje(dia).map((o) => ({ id: o.id, preco: o.preco, ...(o.dia ? { dia: o.dia, hoje: compradasHoje(p, o.id, dia) } : {}), ...(o.t ? { t: o.t, nome: `Título: ${TITULOS[o.t]?.nome}`, txt: TITULOS[o.t]?.txt || '', tem: !!j.prog.tit?.tem?.includes(o.t) }
      : o.k === 'tomo' ? { k: 'tomo', h: o.h, nv: o.nv, n: 1, td: 1, nome: nomeItem({ k: 'tomo', h: o.h, nv: o.nv }), txt: `Tomo do dia: sobe ${HABS[o.h].nome} do Nv ${o.nv - 1} para o ${o.nv}.` }
      : { k: o.k, n: o.n, nome: `${o.n}x ${nomeItem({ k: o.k, n: o.n })}`, txt: ITENS[o.k]?.desc || '' }) }));
    const minha = fila.find((f) => f.id === j.id), modos = Object.keys(PVP.modos || {}).map((k) => { const md = modoPvp(k); return { id: md.id, nome: md.nome, tam: md.time, dur: md.duracao, rounds: md.rounds, partida: !!this.partidaDoModo(md.id), fila: fila.filter((f) => modoDe(f).id === md.id).length }; });
    this.evento({ t: 'pvp', para: j.id, fase: 'info', pts: p.pts | 0, v: p.v | 0, d: p.d | 0, e: p.e | 0, k: p.k | 0, m: p.m | 0,
      naFila: !!minha, modo: minha ? modoDe(minha).id : '', fila: minha ? fila.filter((f) => modoDe(f).id === modoDe(minha).id).length : fila.length, partida: !!(minha ? this.partidaDoModo(minha.modo) : this.partidaPvp),
      partidaModo: this.partidaPvp?.modo || '', partidas: Object.keys(this.partidasPvp || {}), moeda: PVP.nomeMoeda, tam: PVP.time, modos, loja });
  },
  avisarFilaPvp() {
    const fila = this.filaPvp || [];
    for (const f of fila) {
      const md = modoDe(f), mesma = fila.filter((o) => modoDe(o).id === md.id);
      const falta = this.partidaDoModo(md.id) ? -1 : Math.max(0, Math.ceil(mesma[0].t + md.espera - this.tempo));
      this.evento({ t: 'pvp', para: f.id, fase: 'fila', na: true, n: mesma.length, falta, modo: md.id, nome: md.nome });
    }
  },
  comprarPvp(j, id) {
    const dia = diaLojaPvp(), o = lojaPvpHoje(dia).find((x) => x.id === id), aviso = (texto) => this.evento({ t: 'aviso', para: j.id, texto }); if (!o) return this.infoPvp(j); // Tomo de ontem: a loja virou
    const p = j.prog, P = (p.pvp ||= { pts: 0, v: 0, d: 0, e: 0, k: 0, m: 0 });
    if ((P.pts | 0) < o.preco) return aviso(`Faltam ${o.preco - (P.pts | 0)} ${PVP.nomeMoeda}`);
    if (o.dia && compradasHoje(P, o.id, dia) >= o.dia) return aviso(`Limite de hoje: ${o.dia} por dia. Volte amanhã`);
    if (o.t) {
      if (p.tit.tem.includes(o.t)) return aviso('Você já tem esse título');
      P.pts -= o.preco; this.ganharTitulo(j, o.t);
    } else {
      const it = o.k === 'tomo' ? { k: 'tomo', h: o.h, nv: o.nv, n: 1 } : { k: o.k, n: o.n }, antes = contar(p.mochila, o.k);
      if (!guardar(p.mochila, it)) return aviso('Mochila cheia');
      P.pts -= o.preco;
      this.evento({ t: 'compra', para: j.id, i: -1, k: o.k, r: -1, n: o.k === 'tomo' ? 1 : contar(p.mochila, o.k) - antes, ouro: 0 });
      aviso(`Comprou ${o.k === 'tomo' ? nomeItem(it) : `${o.n}x ${nomeItem(it)}`} por ${o.preco} ${PVP.nomeMoeda}`);
    }
    if (o.dia) { if (P.hj?.d !== dia) P.hj = { d: dia, c: {} }; P.hj.c[o.id] = (P.hj.c[o.id] | 0) + 1; }
    j.progSujo = true; this.avisarProg(j); this.infoPvp(j);
  },

  // ---------- a cada passo ----------
  passoArena(dt) {
    const fila = this.filaPvp;
    if (fila?.length) {
      // quem saiu do jogo, entrou em duelo, morreu... sai da fila
      for (let i = fila.length - 1; i >= 0; i--) { const j = this.jogadores.get(fila[i].id); if (!j || this.motivoSemPvp(j)) { fila.splice(i, 1); if (j && !j.pvp) this.evento({ t: 'pvp', para: j.id, fase: 'fila', na: false }); } }
      // a fila de cada modo: pronta com time*2 pessoas de verdade ou quando o primeiro dela esperou o bastante. Cada modo tem
      // a sua arena (5x5 e X1 rodam juntos): o que não tem partida rolando e está pronto começa
      let comecou = false;
      for (const md of MODOS().map((k) => modoPvp(k))) {
        if (this.partidaDoModo(md.id)) continue;
        const l = fila.filter((f) => modoDe(f).id === md.id);
        if (l.length && (l.length >= md.time * 2 || this.tempo >= l[0].t + md.espera)) { this.comecarPvp(md.id); comecou = true; }
      }
      if (!comecou && fila.length && this.tempo >= (this.filaPvpT || 0)) { this.filaPvpT = this.tempo + 1; this.avisarFilaPvp(); }
    }
    for (const M of Object.values(this.partidasPvp || {})) this.passoPartida(M);
  },
  passoPartida(M) {
    // quem saiu do jogo (ou caiu da conexão) sai da partida; o placar dele fica na janela do fim
    M.ids = M.ids.filter((id) => this.jogadores.get(id)?.pvp?.M === M);
    if (M.fase === 'fim') return;
    if (LADOS.some((t) => !M.ids.some((id) => this.jogadores.get(id).pvp.time === t))) return this.fimPvp(M);
    if (M.fase === 'contagem' && this.tempo >= M.luta) { M.fase = 'luta'; this.eventoPartida(M, { fase: 'luta', fimEm: Math.round(M.dur ?? PVP.duracao), ...(M.rounds ? { round: M.round } : {}) }); }
    if (M.fase === 'luta' && this.tempo >= M.fim) return M.rounds ? this.fimRound(M, null) : this.fimPvp(M);
    if (M.fase === 'pausa' && this.tempo >= M.prox) this.novoRound(M);
    if (M.fase === 'pausa') return;
    const A = M.A || PVP.arena;
    for (const id of M.ids) {
      const j = this.jogadores.get(id);
      if (j.morto && this.tempo >= (j.pvp.volta || 0)) this.renascerPvp(j);
      else if (!j.morto && Math.hypot(j.x - A.x, j.z - A.z) > A.r + PVP.borda) { // saiu pela borda: volta para dentro
        const d = Math.hypot(j.x - A.x, j.z - A.z) || 1, k = (A.r - 1) / d;
        this.colocarPvp(j, A.x + (j.x - A.x) * k, A.z + (j.z - A.z) * k);
      }
    }
  },
  eventoPartida(M, ev) { for (const id of M.ids) this.evento({ t: 'pvp', para: id, ...ev }); },
  // põe o corpo em (x, z) no chão: o celular de quem é de verdade recebe o "corrigir"; os outros veem o pulo (sem deslizar)
  colocarPvp(j, x, z, ry = null, yRef = undefined) {
    const y = yRef != null ? this.terreno.altura(x, z, yRef) : this.terreno.altura(x, z);
    Object.assign(j, { x, y, z, vy: 0, chao: true, dash: null, arrancada: null, esc: null, acao: null, canal: null, ...(ry != null ? { ry } : {}) });
    j.cliente = null; j.orcT = null;
    if (!j.bot) this.corrigir(j);
    this.evento({ t: 'pvp', fase: 'pulo', id: j.id, x: r2(x), y: r2(y), z: r2(z) });
  },
  baseDoTime(time, i = 0, md = modoPvp(this.partidaPvp?.modo)) {
    const A = md.arena || PVP.arena, lado = time === 'sol' ? -1 : 1, dz = (i - (md.time - 1) / 2) * 2; // lado a lado, centrados (5x5 e X1 desde 2026-12-15)
    return { x: A.x + lado * md.base, z: A.z + dz, ry: lado < 0 ? Math.PI / 2 : -Math.PI / 2 }; // de frente para o meio
  },

  // ---------- começo ----------
  comecarPvp(modo) {
    if (this.partidaDoModo(modo)) return;
    const md = modoPvp(modo), fila = this.filaPvp, times = { sol: [], lua: [] }, N = md.time;
    const daFila = fila.filter((f) => modoDe(f).id === md.id).slice(0, N * 2);
    for (const f of daFila) fila.splice(fila.indexOf(f), 1);
    const humanos = daFila.map((f) => this.jogadores.get(f.id)).filter(Boolean);
    // quem pode entrar agora: no mundo, vivo e livre (nem em duelo, troca, barco, criando ou na caverna)
    const livre = (a) => a && !a.morto && !a.pvp && !a.duelo && !a.troca && !a.veiculo && !a.criando && !this.naCaverna(a) ? a : null;
    const usado = (a) => times.sol.includes(a) || times.lua.includes(a);
    const vaga = (t) => N - times[t].length;
    // André 2026-11-30: Geada e Chama misturados; time montado antes (jogadores, recrutas, Dário...) entra junto, do mesmo
    // lado. Grupo = os da fila que estão no mesmo time (ou sozinhos) + os outros membros livres desse time
    const grupos = new Map();
    for (const j of humanos) { const k = j.time || j; if (!grupos.has(k)) grupos.set(k, { gente: [], resto: [] }); grupos.get(k).gente.push(j); }
    for (const [T, g] of grupos) for (const id of T.membros || []) { const a = livre(this.jogadores.get(id)); if (a && !g.gente.includes(a) && !humanos.includes(a) && !g.resto.includes(a)) g.resto.push(a); }
    // os grupos maiores escolhem primeiro, cada um no lado com mais vaga (empate: sorteio); quem é de verdade sempre entra
    // (se o grupo não cabe inteiro num lado, o que sobra vai para o outro)
    const ordem = embaralhar([...grupos.values()]).sort((a, b) => b.gente.length + b.resto.length - (a.gente.length + a.resto.length));
    for (const g of ordem) {
      g.lado = vaga('sol') > vaga('lua') ? 'sol' : vaga('lua') > vaga('sol') ? 'lua' : LADOS[Math.random() < 0.5 ? 0 : 1];
      for (const j of g.gente) times[vaga(g.lado) > 0 ? g.lado : OUTRO[g.lado]].push(j);
    }
    for (const g of ordem) for (const a of g.resto) if (vaga(g.lado) > 0 && !usado(a)) times[g.lado].push(a);
    // as vagas que sobram: sorteio entre todos os bots, das duas raças, um de cada vez no lado com mais vaga
    const bots = embaralhar(this.amigosIa.map((c) => c.amiga).filter((a) => livre(a) && !usado(a)));
    for (const a of bots) { const t = vaga('sol') >= vaga('lua') ? 'sol' : 'lua'; if (vaga(t) <= 0) break; times[t].push(a); }
    if (!times.sol.length || !times.lua.length) {
      for (const j of humanos) { fila.push({ id: j.id, t: this.tempo, modo: md.id }); this.evento({ t: 'aviso', para: j.id, texto: 'Arena: faltou gente para os dois times, tentando de novo' }); }
      return;
    }
    const M = { ids: [], modo: md.id, N, dur: md.duracao, A: md.arena,
      ...(md.rounds ? { rounds: md.rounds, round: 1, ganhos: { sol: 0, lua: 0 }, entre: md.entreRounds } : {}), fase: 'contagem', luta: this.tempo + PVP.contagem, fim: this.tempo + PVP.contagem + md.duracao, inicio: this.tempo,
      placar: { sol: 0, lua: 0 }, stats: {} };
    this.guardarPartida(md.id, M);
    for (const t of LADOS) times[t].forEach((j, i) => {
      j.pvp = { M, time: t, de: { x: j.x, y: j.y, z: j.z, ry: j.ry, vida: j.vida, mana: j.mana }, volta: 0, desde: this.tempo };
      M.ids.push(j.id); M.stats[j.id] = { nome: j.nome, time: t, raca: this.racaDe(j), k: 0, m: 0, bot: !!j.bot };
      j.montado = null; j.pedidoDuelo = null;
      if (j.coleta) this.pararColeta(j, null);
      if (j.pesca) this.pararPesca(j, null);
      this.cancelarVila(j, null);
      if (j.canal) this.cancelarCanal?.(j);
      j.vida = j.vidaMax; j.mana = j.manaMax ?? j.mana; j.vuln = null; j.lentoH = null; j.escudo = null; // todo mundo começa inteiro
      const b = this.baseDoTime(t, i, md);
      this.colocarPvp(j, b.x, b.z, b.ry);
      if (j.bot) this.amigoIaDe(j)?.pararAmiga(j);
    });
    const A = md.arena, lista = M.ids.map((id) => ({ id, nome: M.stats[id].nome, time: M.stats[id].time, raca: M.stats[id].raca }));
    for (const id of M.ids) this.evento({ t: 'pvp', para: id, fase: 'inicio', time: M.stats[id].time, arena: { x: A.x, z: A.z, r: A.r },
      bases: { sol: this.baseDoTime('sol', (N - 1) / 2, md), lua: this.baseDoTime('lua', (N - 1) / 2, md) }, jogadores: lista, conta: PVP.contagem, dur: md.duracao, modo: md.id, nome: md.nome,
      ...(M.rounds ? { rounds: M.rounds, round: 1, ganhos: { ...M.ganhos } } : {}) });
  },

  // ---------- luta ----------
  // golpe de um time no outro (ferir): zerou a vida, cai e conta o abate. true = caiu
  golpeArena(alvo, de, h) {
    if (alvo.vida > 0) { if (h) this.efeitoDuelo(alvo, h); return false; }
    const M = alvo.pvp.M;
    alvo.vida = 0; alvo.morto = true; alvo.dash = null; alvo.arrancada = null; alvo.esc = null; alvo.acao = null; alvo.canal = null;
    this.tocar(alvo, A.death, 1);
    alvo.trava = Infinity; alvo.pvp.volta = M.rounds ? Infinity : this.tempo + PVP.renascer; // X1: não levanta; o round acaba
    M.placar[de.pvp.time]++;
    if (M.stats[de.id]) M.stats[de.id].k++;
    if (M.stats[alvo.id]) M.stats[alvo.id].m++;
    this.eventoPartida(M, { fase: 'abate', de: de.id, alvo: alvo.id, deNome: de.nome, alvoNome: alvo.nome, time: de.pvp.time, placar: { ...M.placar }, volta: M.rounds ? 0 : PVP.renascer });
    if (M.rounds) this.fimRound(M, de.pvp.time);
    return true;
  },
  renascerPvp(j) {
    const M = j.pvp.M, i = M.ids.filter((id) => this.jogadores.get(id)?.pvp?.time === j.pvp.time).indexOf(j.id);
    Object.assign(j, { morto: false, vida: j.vidaMax, mana: j.manaMax ?? j.mana, trava: 0, acao: null, vuln: null, lentoH: null });
    const b = this.baseDoTime(j.pvp.time, Math.max(0, i) % (M.N || PVP.time), modoPvp(M.modo));
    this.colocarPvp(j, b.x, b.z, b.ry);
  },

  // ---------- fim ----------
  // ---------- X1: melhor de rounds (André 2026-12-15: "tipo duelo mesmo... melhor de 3... sempre com contagem de uma
  // para outra") ----------
  // o round acabou: venc = o lado que derrubou (null = acabou o tempo: vence quem tirou mais vida, em fração; igual = o
  // round não conta e joga de novo). Quem fez a maioria dos rounds vence a partida; senão pausa, contagem e outro round
  fimRound(M, venc) {
    if (M.fase !== 'luta') return;
    if (venc == null) {
      const resto = (t) => { let v = 0, n = 0; for (const id of M.ids) { const o = this.jogadores.get(id); if (o?.pvp?.time === t) { v += Math.max(0, o.vida) / (o.vidaMax || 1); n++; } } return n ? v / n : 0; };
      const a = resto('sol'), b = resto('lua');
      venc = Math.abs(a - b) < 0.005 ? '' : a > b ? 'sol' : 'lua';
    }
    if (venc) M.ganhos[venc]++;
    this.eventoPartida(M, { fase: 'roundFim', round: M.round, vencedor: venc, ganhos: { ...M.ganhos } });
    if (venceuRound(M)) return this.fimPvp(M);
    M.fase = 'pausa'; M.prox = this.tempo + 1.5; // 1,5 s para ver a queda
  },
  novoRound(M) {
    M.round++;
    M.fase = 'contagem'; M.luta = this.tempo + M.entre; M.fim = M.luta + M.dur;
    const md = modoPvp(M.modo), porTime = { sol: 0, lua: 0 };
    for (const id of M.ids) {
      const j = this.jogadores.get(id), t = j.pvp.time;
      Object.assign(j, { morto: false, vida: j.vidaMax, mana: j.manaMax ?? j.mana, trava: 0, acao: null, vuln: null, lentoH: null, escudo: null, canal: null });
      j.pvp.volta = 0;
      const b = this.baseDoTime(t, porTime[t]++, md);
      this.colocarPvp(j, b.x, b.z, b.ry);
      if (j.bot) this.amigoIaDe(j)?.pararAmiga(j);
    }
    this.eventoPartida(M, { fase: 'round', round: M.round, rounds: M.rounds, ganhos: { ...M.ganhos }, conta: M.entre, dur: M.dur });
  },

  fimPvp(M) {
    if (M.fase === 'fim') return;
    M.fase = 'fim';
    const pc = M.placar;
    let venc = pc.sol > pc.lua ? 'sol' : pc.lua > pc.sol ? 'lua' : '';
    if (M.rounds) { // X1: vence quem fez mais rounds; se o outro lado saiu, vence quem ficou
      const g = M.ganhos, tem = (t) => M.ids.some((id) => this.jogadores.get(id)?.pvp?.time === t);
      venc = g.sol > g.lua ? 'sol' : g.lua > g.sol ? 'lua' : '';
      if (tem('sol') !== tem('lua')) venc = tem('sol') ? 'sol' : 'lua';
    }
    const stats = Object.entries(M.stats).map(([id, s]) => ({ id, nome: s.nome, time: s.time, raca: s.raca, k: s.k, m: s.m, bot: s.bot ? 1 : 0 }))
      .sort((a, b) => b.k - a.k || a.m - b.m);
    const G = PVP.moeda, GX = modoPvp(M.modo).moeda;
    for (const id of M.ids) {
      const j = this.jogadores.get(id), t = j.pvp.time, s = M.stats[id];
      if (j.morto) Object.assign(j, { morto: false, trava: 0, acao: null }); // levanta para ver a janela (e voltar)
      j.trava = 0;
      const ficou = M.rounds ? true : this.tempo - j.pvp.desde >= Math.min(G.minimo, (M.dur ?? PVP.duracao) * 0.2); // X1 acaba rápido: quem saiu antes já não está aqui
      const P = (j.prog.pvp ||= { pts: 0, v: 0, d: 0, e: 0, k: 0, m: 0 });
      const res = !venc ? 'e' : venc === t ? 'v' : 'd';
      let ganhou = 0;
      if (ficou) {
        ganhou = M.rounds && GX ? (res === 'v' ? GX.vitoria : res === 'd' ? (M.ganhos[t] > 0 ? GX.derrota1 : GX.derrota) : G.empate) // X1: vitória > derrota com 1 round > 2 a 0
          : (res === 'v' ? G.vitoria : res === 'd' ? G.derrota : G.empate) + Math.min(G.abateMax, s.k * G.abate);
        P.pts = (P.pts | 0) + ganhou; P[res] = (P[res] | 0) + 1;
      }
      P.k = (P.k | 0) + s.k; P.m = (P.m | 0) + s.m;
      j.progSujo = true; this.conferirTitulos(j);
      this.evento({ t: 'pvp', para: id, fase: 'fim', modo: M.modo, ...(M.rounds ? { ganhos: { ...M.ganhos } } : {}), vencedor: venc, time: t, resultado: res, placar: { ...pc }, stats, ganhou, pts: P.pts | 0, moeda: PVP.nomeMoeda, volta: 4 });
    }
    // 4 s na arena com a janela aberta; depois cada um volta para onde estava
    this.depois(4, () => {
      for (const id of [...M.ids]) { const j = this.jogadores.get(id); if (j?.pvp?.M === M) this.sairArena(j, 'fim'); }
      if (this.partidaDoModo(M.modo) === M) this.guardarPartida(M.modo, null);
      this.avisarFilaPvp();
    });
  },
  // tira j da partida e devolve onde ele estava, com a vida e a mana de antes (motivo: fim, saiu, caiu)
  sairArena(j, motivo = 'saiu') {
    const P = j?.pvp; if (!P) return;
    const M = P.M;
    j.pvp = null;
    M.ids = M.ids.filter((id) => id !== j.id);
    if (motivo !== 'caiu') {
      const d = P.de;
      Object.assign(j, { morto: false, trava: 0, acao: null, vida: Math.max(1, Math.min(j.vidaMax, d.vida)), mana: Math.min(j.manaMax ?? d.mana, d.mana), vuln: null, lentoH: null });
      this.colocarPvp(j, d.x, d.z, d.ry, d.y); // d.y: em cima de uma pedra, telhado ou dentro da caverna, volta no mesmo andar
    }
    if (j.bot) { const ctx = this.amigoIaDe(j); ctx?.pararAmiga(j); if (j.ia) j.ia.cer = null; }
    this.evento({ t: 'pvp', para: j.id, fase: 'saiu', motivo });
    if (M.fase !== 'fim' && this.partidaDoModo(M.modo) === M) this.eventoPartida(M, { fase: 'saiuOutro', nome: j.nome });
  },
  // a posição que vai para a conta enquanto está na arena: a de antes (sair do jogo lá dentro volta para lá)
  posicaoForaDaArena(j) { return j.pvp?.de || null; },
};
