// KEINGEAM JOGADOR: A CIDADE DO CLÃ (André 2026-12-24 12:26 BRT: "quero evoluir ele como jogador... desenvolver a cidade,
// preencher todos os pré-requisitos, ter os bots dele pra ajudar ele"). Parte A: ferramentas, fundar a cidade e a Casa do
// Governador. Tudo pelos mesmos comandos do jogador (fabricar, coletar, cla 'base', cla 'cidadeGov'), andando pelo leveIr.
// Como o resto do Keingeam, fica FORA do cérebro único: nada aqui usa shared/amiga.js nem regra-bot.js.
// Quando: nas sessões que a cabeça dele escolheu para 'cidade' ou 'coletar' (shared/keingeam.js escolherAtividade). Na luta
// e com alguém junto, quem manda é o jogo de caça (shared/keingeam-jogo.js).
import { KEINGEAM, COLETA, COLETA_DISTANCIA, CIDADE, FERRAMENTAS_FAZENDA } from './dados.js';
import { contar } from './progresso.js';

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
    return null; // o resto (Baú, ouro, subir o clã, recrutas) vem nas próximas partes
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
