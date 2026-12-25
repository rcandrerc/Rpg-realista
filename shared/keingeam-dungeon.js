// KEINGEAM JOGADOR: DUNGEON E BOSS (parte 7, André 2026-12-24 12:41 BRT: "como se ele fosse um jogador"). Pelos botões do
// jogador, com as regras do jogo (shared/corrida.js e shared/simulacao.js passeCaverna):
// - Dungeon: uma por dia. Junta o material do passe na caça, faz o passe na bancada, chama os recrutas dele, abre o selo, luta
//   sala por sala, abre o baú e sai. A Dungeon da missão de um clã aliado vai pelo mesmo caminho, sem passe
// - Boss de mundo: um por dia, só o que ele aguenta. Perdeu, espera ficar mais forte (a margem de nível sobe)
// Fora do cérebro único, como o resto dele: não importa amiga.js, regra-bot.js, cla.js nem revanche.js.
import { KEINGEAM, DUNGEONS, CORRIDA, BOSSES_MUNDO } from './dados.js';
import { HABS, contar } from './progresso.js';
import { rotaNaDungeon, noDungeon } from './dungeon.js';
import { noTunel } from './caverna.js';
import { terraId } from './rota.js';

const K = KEINGEAM, O = () => K.jogo.dungeon;
const diaBrasilia = (t) => new Date(t - 3 * 3600e3).toISOString().slice(0, 10);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const KeingeamDungeon = {
  // o que já fez hoje e a margem de nível que aprendeu perdendo (vai no save dele)
  diaDgKeingeam(t) {
    const s = this.kein.cab.s, d = diaBrasilia(t), D = (s.dg ||= { margem: {} }); D.margem ||= {};
    if (D.d !== d) { D.d = d; D.foi = 0; D.boss = 0; }
    return D;
  },
  // ---------------- ir até o selo ----------------
  // a dungeon de hoje: a mais forte que ele aguenta (nível + margem, menor com os recrutas), na mesma terra, com passe ou material
  escolherDungeonKeingeam(j, t) {
    const S = O(), D = this.diaDgKeingeam(t), nv = j.prog.nivel | 0, gente = (this.recrutasNoMundo?.(j) || []).length;
    let m = null;
    for (const G of DUNGEONS) {
      const a = G.T?.amostras?.[0]; if (!a || terraId(a.x, a.z) !== terraId(j.x, j.z) || dist(a, j) > S.longe) continue;
      if (nv < G.corrida.nivel + Math.max(0, S.margem - gente * S.porRecruta) + (D.margem[G.id] || 0)) continue;
      if (contar(j.prog.mochila, G.passe.k) < 1 && Object.entries(G.passe.usa).some(([k, n]) => contar(j.prog.mochila, k) < n)) continue;
      if (!m || G.corrida.nivel > m.corrida.nivel) m = G;
    }
    return m;
  },
  // true = cuidou da dungeon neste passo (indo, fazendo o passe, abrindo o selo)
  dungeonKeingeam(j, t) {
    const k = this.kein, S = O(); if (!S?.ligado || j.pesca || j.coleta || j.fabrica) return false;
    const A = j.prog.repA?.tipo === 'dungeon' ? j.prog.repA : null;
    if (j.prog.repA && !A) { k.dg = null; return false; }
    if (j.time && j.time.lider !== K.id) { k.dg = null; return false; } // no time de alguém: quem abre o selo é o líder
    if (A && k.dg?.id !== A.dg) k.dg = { id: A.dg, t, rep: 1 };
    if (!k.dg) {
      if (t < (k.dgT || 0) || this.diaDgKeingeam(t).foi || K.jogo.cidade.sessoes.includes(k.cab.s.atividade)) return false;
      k.dgT = t + S.cada * 1000;
      const G = this.escolherDungeonKeingeam(j, t); if (!G) return false;
      k.dg = { id: G.id, t }; k.cab.anotar(t, 'dungeon', `vai para a dungeon ${G.nome}`);
    }
    const G = DUNGEONS.find((o) => o.id === k.dg.id);
    if (!G || (k.dg.rep && !A)) { k.dg = null; return false; }
    if (t - k.dg.t > S.desiste * 60e3) { if (!A) this.diaDgKeingeam(t).foi = 1; k.cab.anotar(t, 'dungeon', 'desistiu da dungeon no caminho'); k.dg = null; return false; }
    if (this.emCombate(j)) { const e = this.perigoKeingeam(j, 8); if (e) { this.baterKeingeam(j, e, t); return true; } }
    if (!A && contar(j.prog.mochila, G.passe.k) < 1) {
      if (this.passeKeingeam(j, G)) return true;
      k.dg = null; return false;
    }
    const c = noTunel(G.T, j.x, j.z, 1), selo = this.dungeonDoSelo(j.x, j.z) === G;
    if (selo && !A) {
      if (j.leveRota) this.leveParar(K.id, null);
      this.chamarTimeKeingeam(j);
      if (j.vida < j.vidaMax * 0.9) return true; // descansa antes de entrar
      this.item(K.id, { acao: 'usar_passe' });
      if (j.corrida) { this.diaDgKeingeam(t).foi = 1; k.dg.cr = j.corrida; k.cab.anotar(t, 'dungeon', `entrou na ${G.nome}${j.time ? ` com ${j.time.membros.length - 1} do clã` : ' sozinho'}`); }
      return true;
    }
    if (selo) return true; // missão do clã aliado: o líder abre o selo
    const am = G.T.amostras;
    if (!c && dist(am[0], j) > 4) { if (!j.leveRota || k.noAlvo !== 'dg' + G.id) { k.noAlvo = 'dg' + G.id; this.leveIrKein(j, am[0]); } return true; }
    // dentro do túnel: pelo meio dele até a frente do selo
    if (!j.leveRota || k.noAlvo !== 'tunel' + G.id) {
      const s = c?.s ?? 0, l = am.filter((_, i) => i % 4 === 0 && i * (G.T.def?.passo || 0.5) > s + 1 && i * (G.T.def?.passo || 0.5) < G.porta - 2);
      const f = am[Math.max(0, Math.min(am.length - 1, Math.round((G.porta - 2) / (G.T.def?.passo || 0.5))))];
      k.noAlvo = 'tunel' + G.id; this.rotaRetaKeingeam(j, [...l, f]);
    }
    return true;
  },
  rotaRetaKeingeam(j, pontos) { j.leveRota = { pontos: pontos.map((p) => ({ x: p.x, z: p.z })), i: 0, t: 0, ux: j.x, uz: j.z, presas: 0, nome: '' }; j.montado = null; },
  // o passe na bancada mais perto (a da vila), com o material da mochila
  passeKeingeam(j, G) {
    const k = this.kein; if (Object.entries(G.passe.usa).some(([m, n]) => contar(j.prog.mochila, m) < n)) return false;
    let E = null; for (const e of this.mapa.estacoes || []) if (e.k === 'bancada' && terraId(e.x, e.z) === terraId(j.x, j.z) && (!E || dist(e, j) < dist(E, j))) E = e;
    if (!E) return false;
    if (!this.estacaoPerto(j, { prof: 'alf', faz: G.passe.k })) { if (!j.leveRota || k.noAlvo !== 'bancadaPasse') { k.noAlvo = 'bancadaPasse'; this.leveIrKein(j, E); } return true; }
    if (j.leveRota) this.leveParar(K.id, null);
    this.item(K.id, { acao: 'fazer_passe', k: G.passe.k });
    if (contar(j.prog.mochila, G.passe.k) < 1) return false;
    k.cab.anotar(this.agoraKein(), 'dungeon', `fez o passe da ${G.nome}`); return true;
  },
  // chama os recrutas dele para o time (o botão do painel do clã), uma vez por ida
  chamarTimeKeingeam(j) {
    const k = this.kein; if (k.dg.chamou) return; k.dg.chamou = 1;
    for (const x of this.recrutasNoMundo?.(j) || []) if (x.amiga && !x.amiga.time && !x.amiga.morto && (j.time?.membros.length || 1) < CORRIDA.grupoMax) this.time(K.id, { acao: 'convidar', com: x.amiga.id });
  },
  // depois da dungeon: desfaz o time se só tem bot (os recrutas voltam para as ordens deles)
  desfazTimeKeingeam(j) { if (j.time?.lider === K.id && !j.prog.repA && j.time.membros.every((id) => id === K.id || this.jogadores.get(id)?.bot)) this.time(K.id, { acao: 'desfazer' }); },
  perigoKeingeam(j, r) {
    let m = null, md = r;
    for (const e of this.inimigos) { if (e.morto || e.sub) continue; const d = dist(e, j); if (d < md && Math.abs((e.y || 0) - (j.y || 0)) < 4) { md = d; m = e; } }
    return m;
  },
  // ---------------- lá dentro ----------------
  // true = está na dungeon e cuidou do passo (nada da rotina de fora vale lá)
  dentroKeingeam(j, t) {
    const k = this.kein, C = this.corridaDe(j);
    if (!C || !j.caverna) {
      if (k.dg?.cr || k.dgDentro) { // acabou: anota e volta à vida
        if (!k.dgVenceu && !k.dgCom) { const D = this.diaDgKeingeam(t), id = k.dgDentro; D.margem[id] = Math.min(O().margemMax, (D.margem[id] || 0) + O().perdeu); k.cab.anotar(t, 'dungeon', 'perdeu a dungeon: volta quando estiver mais forte'); }
        k.dg = null; k.dgDentro = null; k.dgVenceu = 0; k.alvo = null; this.desfazTimeKeingeam(j);
      }
      return false;
    }
    k.dgCom = C.lider !== K.id && !this.jogadores.get(C.lider)?.bot;
    if (k.dgDentro !== C.dg) { k.dgDentro = C.dg; k.dgVenceu = 0; k.alvo = null; k.trava = null; }
    this.pocaoKeingeam(j);
    if (C.tFim != null) { // venceu: abre o baú e espera o selo levar para fora
      if (!k.dgVenceu) { k.dgVenceu = 1; k.cab.anotar(t, 'dungeon', `venceu a ${C.def.nome}`); k.cab.viveu('dungeon', C.dg); }
      if (!C.bauFalta?.has(K.id)) { if (j.leveRota) this.leveParar(K.id, null); return true; }
      const B = this.bauDaCorrida(C); if (dist(B, j) > CORRIDA.bauPerto) this.irNaDungeonKeingeam(j, C, B); else { this.leveParar(K.id, null); this.abrirBauDungeon(K.id); }
      return true;
    }
    const mob = (r) => { let m = null, md = r; for (const e of C.mobs) { if (e.morto) continue; const d = dist(e, j); if (d < md && Math.abs((e.y || 0) - (j.y || 0)) < 5) { md = d; m = e; } } return m; };
    const perto = mob(14);
    if (perto) { this.lutarNaDungeonKeingeam(j, C, perto, t); return true; }
    // dungeon de um jogador: fica com quem abriu, em vez de limpar as salas na frente dele (André 25/12: "me segue... eu quero fazer uma dungeon")
    const lid = C.lider !== K.id && this.jogadores.get(C.lider), G = lid && !lid.bot && !lid.morto && lid.corrida === C.id ? lid : null;
    if (G) { const e = mob(22); if (e && this.emCombate(G) && dist(e, G) < 16) this.lutarNaDungeonKeingeam(j, C, e, t); else if (dist(G, j) > 6) this.irNaDungeonKeingeam(j, C, G); else if (j.leveRota) this.leveParar(K.id, null); return true; }
    if (j.vida < j.vidaMax * O().descansa) { if (j.leveRota) this.leveParar(K.id, null); return true; } // sala limpa: a vida volta antes da próxima
    const longe = mob(Infinity); if (longe) { this.irNaDungeonKeingeam(j, C, longe); return true; }
    const w = this.ordemOndasKeingeam(C).find((o) => !o.feita && (o.apos == null || C.ondas.some((q) => q.no === o.apos && q.feita)));
    this.irNaDungeonKeingeam(j, C, C.D.nos[w ? w.no : C.ondas.find((o) => o.chefe)?.no ?? 1]);
    return true;
  },
  // chega na distância da arma pelo chão da dungeon e bate
  lutarNaDungeonKeingeam(j, C, e, t) {
    const k = this.kein, d = dist(e, j), mag = j.modo === 'Magia', alc = mag ? K.jogo.distancia.magia + 1 : Math.max(1.2, (HABS.espada_basico.alcance || 2) - 0.4);
    if (k.alvo !== e.id) { k.alvo = e.id; this.leveMirar(K.id, e.id); }
    if (d > alc) return this.irNaDungeonKeingeam(j, C, e);
    if (j.leveRota) this.leveParar(K.id, null);
    j.leveMira = e.id; this.baterKeingeam(j, e, t);
  },
  irNaDungeonKeingeam(j, C, p) {
    const k = this.kein, R = k.dgRota; if (dist(p, j) < 1) return;
    if (j.leveRota && R) {
      if (!R.pos || dist(R.pos, j) > 1.5) R.pos = { x: j.x, z: j.z, t: this.tempo };
      // preso na quina: o pulo de quando trava (o único extra dele), para o próximo ponto da rota
      else if (this.tempo - R.pos.t > O().preso) { this.puloNaDungeonKeingeam(j, C); return; }
      // vai e volta na quina sem chegar mais perto (simulado 24/12: 3 h dentro da Fenda do Warrok): pula para o ponto da frente
      const V = k.dgVolta; if (!V || V.id !== k.alvo || dist(V, j) > 9) k.dgVolta = { id: k.alvo, x: j.x, z: j.z, t: this.tempo };
      else if (this.tempo - V.t > O().teima) { k.dgVolta = null; this.puloNaDungeonKeingeam(j, C, true); return; }
      if (dist(R, p) < 2 || this.tempo - R.t < O().rota) return; // mesmo destino: deixa andar (refazer a rota zera o desvio do modo leve)
    }
    const r = rotaNaDungeon(C.D, { x: j.x, z: j.z }, { x: p.x, z: p.z });
    k.dgRota = { x: p.x, z: p.z, t: this.tempo, pos: R?.pos }; this.rotaRetaKeingeam(j, r?.pontos?.length ? r.pontos : [p]);
  },
  puloNaDungeonKeingeam(j, C, longe = false) {
    const k = this.kein, L = j.leveRota, w = L.pontos[Math.min(L.i, L.pontos.length - 1)], d = dist(w, j) || 1, m = longe ? d : Math.min(d, K.jogo.trava.pulo);
    let q = null; for (let f = m; f >= 1 && !q; f -= 0.5) { const x = j.x + (w.x - j.x) / d * f, z = j.z + (w.z - j.z) / d * f, c = noDungeon(C.D, x, z); if (c && Math.abs(c.y - j.y) < 2.5) q = { x, z, y: c.y }; }
    if (q) { Object.assign(j, q, { vy: 0, chao: true }); k.cab.anotar(this.agoraKein(), 'destrava', `travado na dungeon: pulou ${dist(q, k.dgRota.pos).toFixed(1)} m`); }
    k.dgRota = null; this.leveParar(K.id, null);
  },
  // as salas na ordem do caminho e o chefe por último
  ordemOndasKeingeam(C) {
    if (C.ordemKein) return C.ordemKein;
    const viz = {}; for (const e of C.def.arestas || []) { (viz[e.a] ||= []).push(e.b); (viz[e.b] ||= []).push(e.a); }
    const ord = new Map([[1, 0]]), fila = [1];
    for (let h = 0; h < fila.length; h++) for (const b of viz[fila[h]] || []) if (!ord.has(b)) { ord.set(b, ord.size); fila.push(b); }
    const p = (w) => (w.chefe ? 1e9 : ord.get(w.no) ?? 1e8);
    return (C.ordemKein = [...C.ondas].sort((a, b) => p(a) - p(b)));
  },
  // poção de vida quando aperta (dungeon e boss)
  pocaoKeingeam(j) {
    const k = this.kein;
    if (j.mana < j.manaMax * O().mana && this.tempo - (k.manaT ?? -99) > 10) { const i = j.prog.mochila.findIndex((o) => o?.k === 'pocao_mana'); if (i >= 0) { k.manaT = this.tempo; this.item(K.id, { acao: 'usar', i }); } } // sem mana não sai skill (simulado 25/12: 96 poções de mana na mochila e só o golpe básico)
    if (j.vida > j.vidaMax * O().pocao || this.tempo - (k.pocaoT ?? -99) < 3) return;
    const i = j.prog.mochila.findIndex((o) => o?.k === 'pocao'); if (i < 0) return;
    k.pocaoT = this.tempo; this.item(K.id, { acao: 'usar', i });
  },
  // ---------------- boss de mundo ----------------
  // um por dia (a diária do Nv 28 em diante pede): o mais forte vivo que ele aguenta. true = cuidou do passo
  bossKeingeam(j, t) {
    const k = this.kein, S = O(); if (!S?.ligado || !S.boss.ligado || j.prog.repA || j.pesca || j.coleta || j.fabrica || (j.time && j.time.lider !== K.id)) { k.boss = null; return false; }
    const D = this.diaDgKeingeam(t);
    if (!k.boss) {
      if (D.boss || t < (k.bossT || 0) || K.jogo.cidade.sessoes.includes(k.cab.s.atividade) || j.vida < j.vidaMax * 0.9) return false;
      k.bossT = t + S.cada * 1000; const nv = j.prog.nivel | 0; let e = null;
      for (const o of this.inimigos) if (o.bm && !o.morto && !o.cr && BOSSES_MUNDO[o.bm] && !BOSSES_MUNDO[o.bm].dg && (o.nivel || 1) + S.boss.margem + (D.margem[o.bm] || 0) <= nv && terraId(o.x, o.z) === terraId(j.x, j.z) && dist(o, j) < S.longe && (!e || o.nivel > e.nivel)) e = o;
      if (!e) return false;
      k.boss = { id: e.id, bm: e.bm, t, mortes: 0 }; k.cab.anotar(t, 'boss', `vai enfrentar ${BOSSES_MUNDO[e.bm].nome}`);
    }
    const B = k.boss, e = this.inimigos.find((o) => o.id === B.id), nome = BOSSES_MUNDO[B.bm].nome;
    const fim = (texto, venceu) => { D.boss = 1; if (!venceu) D.margem[B.bm] = Math.min(S.margemMax, (D.margem[B.bm] || 0) + S.perdeu); k.cab.anotar(t, 'boss', texto); k.boss = null; k.alvo = null; return false; };
    if ((!e || e.morto) && B.bateu) k.cab.viveu('boss', B.bm);
    if (!e || e.morto) return B.bateu ? fim(`derrotou ${nome}`, true) : fim(`chegou tarde: ${nome} já tinha caído`, true);
    if (B.mortes >= S.boss.mortes || t - B.t > S.boss.max * 60e3) return fim(`desistiu de ${nome} por enquanto`, false);
    const casa = e.arena || e;
    if (dist(e, j) > 16) { if (dist(casa, j) > 200 && this.emCombate(j)) { const p = this.perigoKeingeam(j, 6); if (p) { this.baterKeingeam(j, p, t); return true; } } if (!j.leveRota || k.noAlvo !== 'boss') { k.noAlvo = 'boss'; this.leveIrKein(j, e); }
      if (j.leveRota) B.semRota = 0; else if (!B.semRota) B.semRota = t; else if (t - B.semRota > 60e3) return fim(`desistiu de ${nome}: sem caminho até lá`, false); // caiu e renasceu onde não tem estrada para o boss (simulado 24/12: 30 min plantado)
      return true; }
    this.pocaoKeingeam(j); B.bateu = 1;
    if (!(e.vida >= B.menor)) { B.menor = e.vida; B.menorT = t; } // a vida dele não baixa mais do que já baixou: não dá conta sozinho (simulado 24/12: 30 min batendo no Chifre-de-Ferro à toa)
    else if (t - B.menorT > S.boss.semAvanco * 60e3) return fim(`desistiu de ${nome}: não dá conta sozinho ainda`, false);
    if (k.alvo !== e.id) { k.alvo = e.id; this.leveMirar(K.id, e.id); }
    this.baterKeingeam(j, e, t);
    return true;
  },
};
