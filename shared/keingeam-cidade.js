// KEINGEAM JOGADOR: A CIDADE DO CLÃ (André 2026-12-24 12:26 BRT: "quero evoluir ele como jogador... desenvolver a cidade,
// preencher todos os pré-requisitos, ter os bots dele pra ajudar ele"). Parte A: ferramentas, fundar a cidade e a Casa do
// Governador; parte B: a Era 2 (prédios do quadro da Era), ouro no cofre e lenha/pedra do Nv 2 no Baú do Clã. Tudo pelos mesmos comandos do jogador (fabricar, coletar, cla 'base', cla 'cidadeGov'), andando pelo leveIr.
// Como o resto do Keingeam, fica FORA do cérebro único: nada aqui usa shared/amiga.js nem regra-bot.js.
// Quando: nas sessões que a cabeça dele escolheu para 'cidade' ou 'coletar' (shared/keingeam.js escolherAtividade). Na luta
// e com alguém junto, quem manda é o jogo de caça (shared/keingeam-jogo.js).
import { KEINGEAM, COLETA, COLETA_DISTANCIA, CIDADE, CLA, FERRAMENTAS_FAZENDA } from './dados.js';
import { contar } from './progresso.js';
import { faltaObra, motivoPredio, retPredio, raioCidade, portaParaCentro } from './cidade.js';
import { naPeca } from './vilas.js';

const K = KEINGEAM, O = () => K.jogo.cidade;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const KeingeamCidade = {
  // devolve true quando cuidou da cidade neste passo (o jogo de caça fica parado)
  cidadeKeingeam(j, t) {
    const k = this.kein, S = O();
    if (!S?.ligado || !j.prog.cla || !S.sessoes.includes(k.cab.s.atividade) || this.emCombate(j)) { k.obra = null; return false; }
    if (j.coleta) return true; // batendo no veio ou na árvore: espera a batida
    const passo = this.passoCidadeKeingeam(j, t);
    if (!passo) { k.obra = null; return false; }
    if (k.obra?.o !== passo.o) { k.obra = { o: passo.o, t }; k.cab.anotar(t, 'cidade', passo.texto); }
    return true;
  },
  // o próximo passo da cidade, na ordem do jogo: ferramentas, lugar da cidade, material e entrega na Casa do Governador
  passoCidadeKeingeam(j, t) {
    const p = j.prog, B = this.baseDe?.(j), C = B && this.cidadeDe?.(B);
    // 1) machado e picareta de pedra (criar na mochila): sem eles não corta árvore nem quebra pedra
    for (const f of ['machado', 'picareta']) {
      if (contar(p.mochila, f) > 0) continue;
      const falta = Object.entries(FERRAMENTAS_FAZENDA[f].custo).find(([m, n]) => contar(p.mochila, m) < n);
      if (falta) return this.juntarKeingeam(j, falta[0], falta[1], `junta ${falta[0]} para fazer ${f}`, true);
      if (!j.fabrica) this.fabricar(K.id, { k: f });
      return { o: 'fabricar:' + f, texto: `faz ${f}` };
    }
    // 2) a cidade: escolhe um lugar que o jogo aceite perto de onde caça e funda (cla 'base', o botão do jogador)
    if (!B) {
      const L = this.lugarCidadeKeingeam(j); if (!L) return null;
      if (dist(L, j) > 6) { if (!j.leveRota) this.leveIrKein(j, L); return { o: 'irCidade', texto: `vai fundar a cidade em ${L.x}, ${L.z}` }; }
      this.cla(K.id, { acao: 'base', x: L.x, z: L.z });
      this.kein.lugarCidade = null;
      return { o: 'fundou', texto: `fundou a cidade em ${L.x}, ${L.z}` };
    }
    // 3) a Casa do Governador: junta o que falta e entrega na obra
    if (C?.gov && !C.gov.fim) {
      const falta = this.govFalta(C).find(([m, n]) => contar(p.mochila, m) < n);
      if (falta) return this.juntarKeingeam(j, falta[0], falta[1], `junta ${falta[1]} ${falta[0]} para a Casa do Governador`);
      if (dist(B, j) > CIDADE.obraGov.perto) { if (!j.leveRota) this.leveIrKein(j, B); return { o: 'irGov', texto: 'leva o material para a Casa do Governador' }; }
      this.cla(K.id, { acao: 'cidadeGov' });
      return { o: 'entregou', texto: 'entregou o material da Casa do Governador' };
    }
    if (!C || (C.gov && !C.gov.fim)) return null; // a Casa do Governador entregue, a obra dela anda sozinha
    // 4) a próxima Era (parte B): os prédios que o quadro da Era pede, um de cada vez, pela planta (cidadePor) e Entregar
    const era = !C.gov && this.eraKeingeam(j, B, C); if (era) return era; // com a Casa do Governador em obra o jogo não deixa pôr prédio
    // 5) o ouro do cofre do próximo nível do clã: só no Baú do Clã da base (o botão Depositar)
    const N = CLA.niveis[(p.cla.nv || 1) + 1];
    if (N?.ouro && (p.cla.cofre | 0) < N.ouro) {
      const q = Math.min(N.ouro - (p.cla.cofre | 0), (p.ouro | 0) - O().reserva);
      if (q >= Math.min(O().deposito, N.ouro - (p.cla.cofre | 0))) return this.noBauKeingeam(j, B, 'cofre', `põe ${q} de ouro no cofre do clã`, () => this.bau(K.id, { cla: 1, acao: 'depositar', ouro: q }));
    }
    // 6) o material do próximo nível do clã que ele já sabe juntar (lenha e pedra; o ferro é a parte C), guardado no Baú do Clã
    const bau = this.bauDoCla?.({ conta: j.conta });
    if (N?.mat && bau) for (const [mat, n] of Object.entries(N.mat)) {
      if (!O().juntaNivel.includes(mat)) continue;
      const noBau = contar(bau.itens, mat), naMo = contar(p.mochila, mat);
      if (noBau >= n) continue;
      if (naMo > 0 && (noBau + naMo >= n || naMo >= O().lote)) {
        return this.noBauKeingeam(j, B, 'guarda:' + mat, `guarda ${naMo} ${mat} no Baú do Clã`, () => {
          const l = p.mochila.map((o, i) => (o?.k === mat ? i : -1)).filter((i) => i >= 0);
          if (l.length) this.bau(K.id, { cla: 1, acao: 'guardar', lista: l });
        });
      }
      return this.juntarKeingeam(j, mat, Math.min(naMo + O().lote, n - noBau), `junta ${mat} para o clã subir (${noBau + naMo}/${n})`);
    }
    return null; // o resto (ferro, subir o clã, recrutas) vem nas próximas partes
  },
  // o quadro da Era: o primeiro pedido vermelho que ele resolve. Obra dele com material faltando: junta e entrega; falta o
  // prédio: põe na planta no primeiro lugar que o jogo aceita. Obra andando (o tempo da obra): passa para o próximo pedido
  eraKeingeam(j, B, C) {
    const p = j.prog;
    for (const q of this.requisitosEraCidade?.(B) || []) {
      const t = q[2]; if (q[1] || !t || !CIDADE.predios[t]) continue; // 'Fora da zona segura': mudar a cidade é outra parte
      const igual = (x) => (t === 'casa' ? x.startsWith('casa') : x === t);
      const meus = C.pr.map((o, i) => [o, i]).filter(([o]) => igual(o.t));
      const obra = meus.find(([o]) => faltaObra(o));
      if (obra) {
        const [o, i] = obra, [k, n] = Object.entries(o.f)[0], it = CIDADE.itemDe[k] || k;
        if (contar(p.mochila, it) < Math.min(n, O().lote)) return this.juntarKeingeam(j, it, Math.min(n, O().lote), `junta ${it} para a obra (${CIDADE.predios[o.t].nome})`);
        if (dist(B, j) > CIDADE.obraGov.perto) { if (!j.leveRota) this.leveIrKein(j, B); return { o: 'irObra', texto: `leva ${it} para a obra (${CIDADE.predios[o.t].nome})` }; }
        this.cla(K.id, { acao: 'cidadeEntregar', i });
        return { o: 'entrega:' + i + ':' + k + ':' + n, texto: `entregou ${it} na obra (${CIDADE.predios[o.t].nome})` };
      }
      if (meus.length >= (q[4] || 1)) continue; // já estão na planta: a obra anda sozinha
      const L = this.lugarPredioKeingeam(B, t); if (!L) continue;
      if (dist(B, j) > CIDADE.obraGov.perto) { if (!j.leveRota) this.leveIrKein(j, B); return { o: 'irPor:' + t, texto: `vai pôr ${CIDADE.predios[t].nome} na cidade` }; }
      this.cla(K.id, { acao: 'cidadePor', t, x: B.x + L.lx, z: B.z + L.lz, r: L.r });
      return { o: 'por:' + t + ':' + C.pr.length, texto: `pôs ${CIDADE.predios[t].nome} na planta da cidade` };
    }
    return null;
  },
  // o lugar do prédio: em volta da Casa do Governador, de dentro para fora, de frente para o centro; o mesmo motivo do botão
  lugarPredioKeingeam(B, t) {
    const raio = raioCidade(B);
    for (let d = 12; d <= raio; d += 2) {
      const n = Math.max(12, Math.round(2 * Math.PI * d / 3));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI, lx = Math.round(Math.cos(a) * d), lz = Math.round(Math.sin(a) * d), r = portaParaCentro(lx, lz);
        if (motivoPredio(B, t, lx, lz, r) || this.predioNasPecas?.(B, retPredio(B.x, B.z, { t, lx, lz, r }))) continue;
        return { lx, lz, r };
      }
    }
    return null;
  },
  // anda até o Baú do Clã da base e, perto, aperta o botão (fn). Com o Armazém pronto o baú fica lá dentro: entra pela porta
  // (CIDADE.dentro do modelo: porta na frente, z) e vai até o baú, como o jogador faz
  noBauKeingeam(j, B, o, texto, fn) {
    const k = this.kein, b = this.bauBase?.(B); if (!b) return null;
    if (this.pertoBauBase?.(j)) { if (j.leveRota) this.leveParar(K.id, null); k.bauPorta = 0; fn(); return { o, texto }; }
    const porta = b.arm && this.portaArmazemKeingeam(B);
    let alvo = b, nome = 'bau';
    if (porta && !k.bauPorta) { if (dist(porta, j) < 1.6) k.bauPorta = 1; else { alvo = porta; nome = 'portaBau'; } }
    if (!j.leveRota || k.noAlvo !== nome) { k.noAlvo = nome; this.leveIrKein(j, alvo); }
    if (dist(b, j) > 12) k.bauPorta = 0; // saiu (ou nem chegou): a porta de novo
    return { o: 'irBau', texto: 'vai até o Baú do Clã' };
  },
  // a frente da porta do Armazém pronto da cidade (fora, a 1,5 m), ou null
  portaArmazemKeingeam(B) {
    const A = (B.cidade?.pr || []).find((p) => p.t === 'armazem' && !(p.obra > 0)), D = CIDADE.dentro?.[CIDADE.predios.armazem?.m];
    if (!A || !D?.z) return null;
    const [x, z] = naPeca({ x: B.x + A.lx, z: B.z + A.lz, ry: (A.r | 0) * Math.PI / 2 }, 0, D.z + 1.5);
    return { x, z };
  },
  // junta `n` de um material (lenha, pedra) na mochila: o veio/árvore com carga mais perto; sem ferramenta, só o solto do chão
  juntarKeingeam(j, mat, n, texto, soMao = false) {
    const k = this.kein, no = this.noKeingeam(j, mat, soMao);
    if (!no) return null; // nada com carga por perto agora (a árvore volta com o tempo): enquanto isso, caça
    if (dist(no, j) - (no.r || 0) > COLETA_DISTANCIA - 0.4) { if (!j.leveRota || k.noAlvo !== no.id) { k.noAlvo = no.id; this.leveIrKein(j, no); } return { o: 'junta:' + mat, texto }; }
    if (j.leveRota) this.leveParar(K.id, null);
    this.coletar(K.id, { no: no.id });
    return { o: 'junta:' + mat, texto };
  },
  // o nó de coleta mais perto que dá o material e que ele pode coletar agora (ferramenta, profissão, carga)
  // (perto dele; sem nada ali, perto da cidade ou do campo de caça, e ele anda até lá)
  noKeingeam(j, mat, soMao) {
    const B = this.baseDe?.(j), c = this.campoKeingeam?.(j);
    for (const centro of [j, B, c].filter(Boolean)) { const no = this.noPertoKeingeam(j, centro, mat, soMao); if (no) return no; }
    return null;
  },
  noPertoKeingeam(j, centro, mat, soMao) {
    let melhor = null, md = O().raio;
    for (const no of this.coletaveis.values()) {
      const Cc = COLETA[no.tipo]; if (!Cc?.da?.[mat] || (soMao && !Cc.mao) || no.y != null) continue;
      if (!Cc.mao && contar(j.prog.mochila, Cc.ferramenta) < 1) continue;
      if (no.plantada || (Cc.nivel || 1) > 1) continue;
      const d = dist(no, centro); if (d >= md) continue;
      let carga = 0; try { carga = this.cargas(j, no); } catch { carga = 0; }
      if (carga > 0) { md = d; melhor = no; }
    }
    return melhor;
  },
  // o lugar da cidade: anéis em volta do campo onde ele caça, o primeiro que o jogo aceita (o mesmo motivo do botão)
  lugarCidadeKeingeam(j) {
    const k = this.kein; if (k.lugarCidade) return k.lugarCidade;
    const c = this.campoKeingeam(j) || j, outras = Object.values(this.basesCla || {}), raca = this.racaDe(j);
    for (let r = 40; r <= O().raio; r += 20) for (let a = 0; a < 16; a++) {
      const x = Math.round(c.x + Math.cos(a / 16 * Math.PI * 2) * r), z = Math.round(c.z + Math.sin(a / 16 * Math.PI * 2) * r);
      if (!this.motivoLugarBase(j, x, z, raca, outras)) return (k.lugarCidade = { x, z });
    }
    return null;
  },
};
