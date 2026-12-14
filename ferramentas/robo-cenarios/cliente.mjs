// O robô de cenário: um jogador que entra pelo mesmo caminho do app (sala 'clareira', JSON com área de interesse,
// posição 20 vezes por segundo, botões pelas mesmas mensagens) e faz uma coisa de cada vez, esperando o resultado.
// Cada cenário (cenarios/*.mjs) usa os passos daqui: ir até, lutar, mandar e esperar a resposta do servidor.
// O "olho" (servidor-copia.mjs, só no servidor de teste) diz o que os bots estavam fazendo quando algo travou.
import { Client } from 'colyseus.js';
import { MAPA_CLAREIRA, HEROI, MONTARIAS, CURA, POCAO_RECARGA, HABS } from '../../shared/index.js';
import { Simulacao } from '../../shared/simulacao.js';
import { planejarRota } from '../../shared/rota.js';
import { noDungeon } from '../../shared/dungeon.js';
import { liberado } from '../../shared/historia.js';
import { lugarPocao } from '../robo/robo-escolhas.mjs';

const geo = new Simulacao(MAPA_CLAREIRA); // só a geometria (o chão): quem manda é o servidor
export const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const TICK = 50;

// caminho pelas células da grade da dungeon (BFS, degrau até 0,6 m), como quem anda lá dentro (a mesma conta do teste
// ferramentas/testes/dungeon-andar.mjs). Sem caminho: reto
export function rotaGrade(D, xa, za, xb, zb) {
  const P = D.passo, ci = (x) => Math.round((x - D.x0) / P), cj = (z) => Math.round((z - D.z0) / P), id = (i, k) => k * D.nx + i;
  const yc = (i, k) => { const c = noDungeon(D, D.x0 + i * P, D.z0 + k * P); return c ? c.y : null; };
  const a = id(ci(xa), cj(za)), b = id(ci(xb), cj(zb)), pai = new Map([[a, -1]]), fila = [a];
  for (let h = 0; h < fila.length && !pai.has(b); h++) {
    const u = fila[h], i = u % D.nx, k = (u / D.nx) | 0, yu = yc(i, k) ?? 1e9;
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const v = id(i + di, k + dk); if (pai.has(v)) continue;
      const yv = yc(i + di, k + dk); if (yv == null || (yu < 1e8 && Math.abs(yv - yu) > 0.6)) continue;
      if (di && dk && (yc(i + di, k) == null || yc(i, k + dk) == null)) continue; // diagonal não corta quina de rocha
      pai.set(v, u); fila.push(v);
    }
    if (fila.length > 400000) break;
  }
  if (!pai.has(b)) return [{ x: xb, z: zb }];
  const c = []; for (let u = b; u !== -1; u = pai.get(u)) c.unshift({ x: D.x0 + (u % D.nx) * P, z: D.z0 + ((u / D.nx) | 0) * P });
  // só as quinas (menos mensagens, o mesmo caminho)
  const out = []; for (let i = 0; i < c.length; i++) { if (i === 0 || i === c.length - 1) { out.push(c[i]); continue; } const a1 = c[i - 1], b1 = c[i + 1]; if (Math.abs((c[i].x - a1.x) * (b1.z - c[i].z) - (c[i].z - a1.z) * (b1.x - c[i].x)) > 1e-6) out.push(c[i]); }
  out.push({ x: xb, z: zb });
  return out.slice(1);
}

export class Robo {
  constructor({ servidor, olho, sessao, nome, log }) {
    this.servidor = servidor; this.olho = olho; this.sessao = sessao; this.nome = nome;
    this.log = log || ((...a) => console.log(new Date().toISOString().slice(11, 19), `[${nome}]`, ...a));
    this.eu = { x: 0, y: 0, z: 0, ry: 0, vida: 1, vidaMax: 1, mana: 0, manaMax: 0, morto: false, montado: null, pronto: false };
    this.prog = null; this.hi = null; this.cl = null; this.inimigos = new Map(); this.outros = new Map();
    this.esperas = []; this.avisos = []; this.eventos = []; this.rota = null; this.destino = null; this.corrSeq = 0;
    this.sala = null; this.ultimaFoto = 0; this.saiu = false; this.golpeT = 0; this.curaT = 0; this.pocaoT = 0;
  }

  // ---------- entrar ----------
  async entrar() {
    this.cliente = new Client(this.servidor);
    this.sala = await this.cliente.joinOrCreate('clareira', { sessao: this.sessao, json: true, aoi: true });
    this.sala.onMessage('mundoJ', (t) => this.lerFoto(t));
    this.sala.onMessage('*', () => {});
    this.sala.onLeave((code) => { if (!this.saiu) { this.log('caiu da sala', code); this.caiu = code; } });
    this.mandar('idioma', { codigo: 'pt' });
    const t0 = Date.now(); while (!this.eu.pronto && Date.now() - t0 < 20000) await dormir(100);
    if (!this.eu.pronto) throw new Error('entrou na sala mas a foto do mundo não chegou em 20 s');
    this.mandar('entrei');
    this.laco = setInterval(() => this.passo(), TICK);
    await this.esperar(() => this.prog, 8000);
    this.log(`entrou: Nv ${this.prog?.nivel} em (${this.eu.x.toFixed(0)}, ${this.eu.z.toFixed(0)})`);
  }
  async sair() { this.saiu = true; clearInterval(this.laco); try { await this.sala?.leave(true); } catch { /* já saiu */ } }

  mandar(tipo, dados) { try { this.sala?.send(tipo, dados); } catch { /* caiu */ } }

  lerFoto(txt) {
    let m; try { m = JSON.parse(txt); } catch { return; }
    this.ultimaFoto = Date.now();
    const F = m.foto || {};
    const vistos = new Set();
    for (const j of F.jogadores || []) {
      if (j.id === this.sala?.sessionId) {
        const morreu = !this.eu.morto && j.morto;
        Object.assign(this.eu, { vida: j.vida ?? this.eu.vida, vidaMax: j.vidaMax ?? this.eu.vidaMax, mana: j.mana ?? this.eu.mana, manaMax: j.manaMax ?? this.eu.manaMax, morto: !!j.morto, montado: j.montado || null });
        if (!this.eu.pronto || j.morto) { if (Number.isFinite(j.x)) { this.eu.x = j.x; this.eu.y = j.y; this.eu.z = j.z; this.eu.pronto = true; } }
        if (morreu) { this.mortes = (this.mortes | 0) + 1; this.rota = null; const perto = [...this.inimigos.values()].filter((e) => !e.morto && d2(this.eu, e) < 8); this.log('morreu', 'com', perto.length, 'monstros perto:', perto.slice(0, 4).map((e) => `${e.nome || e.tipo} Nv ${e.nivel} ${e.vida}/${e.vidaMax}`).join(', ')); }
        continue;
      }
      vistos.add(j.id); const a = this.outros.get(j.id); this.outros.set(j.id, a ? Object.assign(a, j) : { ...j });
    }
    for (const k of this.outros.keys()) if (!vistos.has(k)) this.outros.delete(k);
    const vi = new Set();
    for (const e of F.inimigos || []) { vi.add(e.id); const a = this.inimigos.get(e.id); this.inimigos.set(e.id, a ? Object.assign(a, e) : { ...e }); }
    for (const k of this.inimigos.keys()) if (!vi.has(k)) this.inimigos.delete(k);
    for (const e of m.eventos || []) this.lerEvento(e);
  }
  lerEvento(e) {
    if (e.para && e.para !== this.sala?.sessionId) return;
    if (e.t === 'prog') {
      this.prog = e.prog; this.hi = e.hi || null; if (e.cl !== undefined) this.cl = e.cl;
      // pontos de atributo livres (o atalho sobe o nível): metade Força, metade Vitalidade, como o robô de sempre
      const n = this.prog?.pontos | 0;
      if (n > 0 && Date.now() - (this.pontosT || 0) > 3000) { this.pontosT = Date.now(); const f = Math.ceil(n / 2); this.mandar('atributos', { for: f, ...(n - f ? { vit: n - f } : {}) }); }
    }
    else if (e.t === 'corrigir') { if (process.env.CENARIO_DEPURA && (this.correcoes | 0) % 20 === 0) this.log('corrigido para', e.x, e.y, e.z, 'eu', this.eu.x.toFixed(1), this.eu.y.toFixed(1), this.eu.z.toFixed(1)); this.eu.x = e.x; this.eu.y = e.y; this.eu.z = e.z; this.corrSeq = e.c; this.correcoes = (this.correcoes | 0) + 1; }
    else if (e.t === 'vila' && e.id === this.sala?.sessionId && e.fase === 'chegou') { this.eu.x = e.x; this.eu.y = e.y; this.eu.z = e.z; this.rota = null; this.destino = null; }
    else if (e.t === 'aviso') { this.avisos.push({ t: Date.now(), texto: String(e.texto || '') }); if (this.avisos.length > 200) this.avisos.shift(); if (process.env.CENARIO_DEPURA) this.log('aviso:', e.texto); }
    const ee = { ...e, _t: Date.now() }; // quem espera recebe com a hora de chegada (_t), como na lista de eventos
    if (e.t !== 'prog') { this.eventos.push(ee); if (this.eventos.length > 400) this.eventos.shift(); }
    for (const w of [...this.esperas]) if (w.ev && w.ev(ee)) { this.esperas.splice(this.esperas.indexOf(w), 1); w.ok(ee); }
  }

  // ---------- esperar ----------
  // espera uma condição (função) ficar verdadeira; devolve o valor ou null no fim do tempo
  async esperar(cond, ms) { const t0 = Date.now(); for (;;) { const v = cond(); if (v) return v; if (Date.now() - t0 > ms) return null; await dormir(100); } }
  // espera um evento do servidor (aviso, vila, corrida...) que passe no filtro
  esperarEvento(filtro, ms) {
    return new Promise((ok) => { const w = { ev: filtro, ok }; this.esperas.push(w); setTimeout(() => { const i = this.esperas.indexOf(w); if (i >= 0) { this.esperas.splice(i, 1); ok(null); } }, ms); });
  }
  avisosDesde(t) { return this.avisos.filter((a) => a.t >= t).map((a) => a.texto); }
  // manda e espera o aviso de resposta (o primeiro aviso que chega depois); devolve o texto (ou '' sem aviso)
  async pedir(tipo, dados, ms = 4000) { const t = Date.now(); this.mandar(tipo, dados); const a = await this.esperarEvento((e) => e.t === 'aviso', ms); return a ? String(a.texto) : this.avisosDesde(t).join(' | '); }

  // ---------- olho (servidor de teste) ----------
  async olhar(caminho = '/estado', q = '') { try { return await (await fetch(`${this.olho}${caminho}${q}`, { signal: AbortSignal.timeout(5000) })).json(); } catch { return null; } }
  async euNoServidor() { const s = await this.olhar(); return s?.jogadores.find((j) => j.id === this.sala?.sessionId) || null; }

  // ---------- andar ----------
  velocidade() { return (this.eu.montado ? MONTARIAS[this.eu.montado]?.correr || HEROI.correr : HEROI.correr) * 0.9; }
  rumo(x, z, perto = 1.5, { reto = false } = {}) {
    this.destino = { x, z, perto };
    if (this.dungeon) { this.rota = rotaGrade(this.dungeon, this.eu.x, this.eu.z, x, z); return; }
    const r = reto ? null : planejarRota(MAPA_CLAREIRA, this.eu, this.destino);
    this.rota = r?.pontos ? [...r.pontos] : [{ x, z }];
    if (r && r.metros > 45 && !this.eu.montado && this.prog && liberado(this.prog, 'lobo') && !this.semMontar) this.mandar('montar');
  }
  parar() { this.rota = null; this.destino = null; }
  // vai até (x, z); devolve { ok, motivo }. Sem sair de 2 m por 20 s = preso (com o lugar)
  async ir(x, z, { perto = 1.5, ms = 240000, reto = false } = {}) {
    this.rumo(x, z, perto, { reto });
    const t0 = Date.now(); let ref = { t: t0, x: this.eu.x, z: this.eu.z }, refeitas = 0;
    for (;;) {
      await dormir(150);
      if (this.eu.morto) return { ok: false, motivo: `morreu indo para (${x.toFixed(0)}, ${z.toFixed(0)})` };
      if (Math.hypot(this.eu.x - x, this.eu.z - z) <= perto + 0.3) { this.parar(); return { ok: true }; }
      if (Date.now() - t0 > ms) { this.parar(); return { ok: false, motivo: `não chegou em ${Math.round(ms / 1000)} s em (${x.toFixed(0)}, ${z.toFixed(0)}); parou em (${this.eu.x.toFixed(0)}, ${this.eu.z.toFixed(0)})` }; }
      if (!this.rota?.length) { if (refeitas++ > 6) { this.parar(); return { ok: false, motivo: `sem caminho até (${x.toFixed(0)}, ${z.toFixed(0)}) a partir de (${this.eu.x.toFixed(0)}, ${this.eu.z.toFixed(0)})` }; } this.rumo(x, z, perto, { reto: refeitas > 3 || reto }); }
      if (Math.hypot(this.eu.x - ref.x, this.eu.z - ref.z) > 2) ref = { t: Date.now(), x: this.eu.x, z: this.eu.z };
      else if (Date.now() - ref.t > 20000) { this.parar(); return { ok: false, motivo: `preso 20 s em (${this.eu.x.toFixed(0)}, ${this.eu.z.toFixed(0)}) indo para (${x.toFixed(0)}, ${z.toFixed(0)})` }; }
    }
  }
  passo() {
    if (!this.sala || !this.eu.pronto) return;
    const dt = TICK / 1000; let andou = false;
    if (this.rota?.length && !this.eu.morto && !this.paradoAte) {
      let resta = this.velocidade() * dt;
      while (resta > 0 && this.rota.length) {
        const p = this.rota[0], d = d2(this.eu, p), final = this.rota.length === 1, para = final ? Math.max(0, this.destino.perto * 0.6) : 0;
        if (d - para <= resta) { if (!final) { this.eu.x = p.x; this.eu.z = p.z; resta -= d; this.rota.shift(); continue; } const k = Math.max(0, d - para) / (d || 1); this.eu.x += (p.x - this.eu.x) * k; this.eu.z += (p.z - this.eu.z) * k; this.rota = []; break; }
        this.eu.ry = Math.atan2(p.x - this.eu.x, p.z - this.eu.z);
        this.eu.x += (p.x - this.eu.x) / d * resta; this.eu.z += (p.z - this.eu.z) / d * resta; resta = 0; andou = true;
      }
      // a altura: na dungeon, o chão da grade; no túnel, o ponto da trilha (y); fora, o terreno
      if (this.dungeon) { const c = noDungeon(this.dungeon, this.eu.x, this.eu.z); if (c) this.eu.y = c.y; }
      else if (this.rota?.[0]?.y != null) this.eu.y = this.rota[0].y;
      else if (!this.trilhaY) this.eu.y = geo.terreno.altura(this.eu.x, this.eu.z, this.eu.y + 0.6);
    }
    if (this.paradoAte && Date.now() > this.paradoAte) this.paradoAte = 0;
    this.mandar('pos', { x: +this.eu.x.toFixed(3), y: +this.eu.y.toFixed(3), z: +this.eu.z.toFixed(3), ry: +this.eu.ry.toFixed(3), anim: andou ? 'correr' : 'parado', c: this.corrSeq });
    if (this.lutando) this.golpear();
  }

  // ---------- lutar ----------
  alvoPerto(raio = 25, filtro = null) { let b = null, md = raio; for (const e of this.inimigos.values()) { if (e.morto || (filtro && !filtro(e))) continue; const d = d2(this.eu, e); if (d < md) { md = d; b = e; } } return b; }
  golpear() {
    const e = this.lutando, agora = Date.now(); if (!e || this.eu.morto) return;
    if (this.eu.vida < this.eu.vidaMax * 0.4 && this.eu.mana >= CURA.mana && agora - this.curaT > CURA.cd * 1000) { this.curaT = agora; this.mandar('habilidade', 9); return; }
    if (this.eu.vida < this.eu.vidaMax * 0.35 && agora - this.pocaoT > POCAO_RECARGA * 1000 + 500) { const i = lugarPocao(this.prog?.mochila, 'pocao'); if (i >= 0) { this.pocaoT = agora; this.mandar('item', { acao: 'usar', i }); return; } }
    const arma = this.arma || 'espada', barra = this.prog?.barras?.[arma];
    if (barra && agora - (this.skillT || 0) > 1500) { // as skills da barra da arma, como o robô de sempre
      const l = barra.filter((k) => k && (HABS[k]?.libera || 0) <= (this.prog.nivel || 1) && !(this.eu.mana < (HABS[k]?.mana || 0)) && !HABS[k]?.dash);
      if (l.length) { this.skillT = agora; this.eu.ry = Math.atan2(e.x - this.eu.x, e.z - this.eu.z); this.mandar('habQ', l[Math.floor(Math.random() * l.length)]); return; }
    }
    if (agora - this.golpeT > 450) { this.golpeT = agora; this.eu.ry = Math.atan2(e.x - this.eu.x, e.z - this.eu.z); this.mandar('habQ', this.arma === 'cajado' ? 'cajado_basico' : 'espada_basico'); }
  }
  // luta até não ter monstro vivo a menos de raio m (ou até ms); devolve quantos caíram
  // monstro que o robô vê e o servidor diz que não dá para bater (parede, outro andar, fora da grade): fica de fora e
  // vai para o relatório com o lugar (pode ser bug do mapa: monstro preso na rocha)
  async limpar(raio = 20, ms = 120000, filtro = null) {
    const t0 = Date.now(), m0 = this.mortes | 0; let n = 0;
    this.ignorar ||= new Set(); this.foraDeAlcance ||= [];
    const recusas = /^(Nenhum inimigo por perto|Longe demais|Sem visão do alvo)/;
    for (;;) {
      if (this.eu.morto || (this.mortes | 0) > m0) { this.lutando = null; return { ok: false, n, motivo: 'morreu lutando' }; }
      // na dungeon o servidor ainda manda os monstros da superfície em cima (o app esconde): fica só com os do andar do robô
      const e = this.alvoPerto(raio, (o) => !this.ignorar.has(o.id) && (!this.dungeon || Math.abs((o.y ?? this.eu.y) - this.eu.y) < 8) && (!filtro || filtro(o)));
      if (!e) { this.lutando = null; return { ok: true, n }; }
      if (Date.now() - t0 > ms) { this.lutando = null; return { ok: false, n, motivo: `${Math.round(ms / 1000)} s lutando e ainda tem monstro (${e.nome || e.tipo} vida ${e.vida}/${e.vidaMax})` }; }
      // vida baixa e sem cura pronta: recua uns metros (o time segura o monstro) e toma poção, como gente faz no chefe
      if (this.dungeon && this.eu.vida < this.eu.vidaMax * 0.45 && Date.now() - (this.recuoT || 0) > 6000) {
        this.recuoT = Date.now(); this.lutando = null;
        const dx = this.eu.x - e.x, dz = this.eu.z - e.z, l = Math.hypot(dx, dz) || 1;
        const px = this.eu.x + dx / l * 9, pz = this.eu.z + dz / l * 9;
        if (noDungeon(this.dungeon, px, pz)) this.rumo(px, pz, 1, { reto: true });
        const i = lugarPocao(this.prog?.mochila, 'pocao');
        if (i >= 0 && Date.now() - this.pocaoT > POCAO_RECARGA * 1000 + 500) { this.pocaoT = Date.now(); this.mandar('item', { acao: 'usar', i }); }
        await dormir(3000); continue;
      }
      if (d2(this.eu, e) > 1.8) { this.lutando = null; this.rumo(e.x, e.z, 1.4, { reto: !!this.dungeon }); await dormir(200); continue; }
      this.parar(); this.lutando = e; const id = e.id, ta = Date.now();
      await this.esperar(() => !this.inimigos.get(id) || this.inimigos.get(id).morto || d2(this.eu, this.inimigos.get(id)) > 2.4 || this.eu.morto, 3000);
      if (!this.inimigos.get(id) || this.inimigos.get(id).morto) { n++; continue; }
      const nao = this.avisos.filter((a) => a.t >= ta && recusas.test(a.texto)).length;
      if (nao >= 4) {
        (this.recusasDe ||= new Map()).set(id, (this.recusasDe.get(id) || 0) + 1);
        if (this.recusasDe.get(id) >= 3) {
          this.ignorar.add(id); this.lutando = null;
          const o = { nome: e.nome || e.tipo, nv: e.nivel, x: Math.round(e.x), y: Math.round((e.y ?? 0) * 10) / 10, z: Math.round(e.z), euY: Math.round(this.eu.y * 10) / 10, aviso: this.avisos[this.avisos.length - 1]?.texto };
          this.foraDeAlcance.push(o); this.log('monstro que não dá para bater:', JSON.stringify(o));
        }
      }
    }
  }
}
