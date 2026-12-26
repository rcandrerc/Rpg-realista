// KEINGEAM JOGADOR: A CIDADE DO CLÃ (André 2026-12-24 12:26 BRT: "quero evoluir ele como jogador... desenvolver a cidade,
// preencher todos os pré-requisitos, ter os bots dele pra ajudar ele"). Parte A: ferramentas, fundar a cidade e a Casa do
// Governador; parte B: a Era 2 (prédios do quadro da Era), ouro no cofre e lenha/pedra do Nv 2 no Baú do Clã. Tudo pelos mesmos comandos do jogador (fabricar, coletar, cla 'base', cla 'cidadeGov'), andando pelo leveIr.
// Como o resto do Keingeam, fica FORA do cérebro único: nada aqui usa shared/amiga.js nem regra-bot.js.
// Quando: nas sessões que a cabeça dele escolheu para 'cidade' ou 'coletar' (shared/keingeam.js escolherAtividade). Na luta
// e com alguém junto, quem manda é o jogo de caça (shared/keingeam-jogo.js).
import { KEINGEAM, CACA, COLETA, COLETA_DISTANCIA, CIDADE, CLA, FERRAMENTAS_FAZENDA, FORNALHA, GUERRA, GUILDA, ITENS, LOTE, PAGINA_PRECO, vagasCla } from './dados.js';
import { terraId } from './rota.js';
import { contar, profNivel, vigorAgora } from './progresso.js';
import { faltaObra, motivoPredio, retPredio, raioCidade, portaParaCentro, eraCidade, zonaCidade } from './cidade.js';
import { naPeca } from './vilas.js';

const K = KEINGEAM, O = () => K.jogo.cidade;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const KeingeamCidade = {
  // devolve true quando cuidou da cidade neste passo (o jogo de caça fica parado)
  cidadeKeingeam(j, t) {
    const k = this.kein, S = O();
    if (!S?.ligado || !j.prog.cla || (this.emCombate(j) && !k.obra)) { k.obra = null; return false; }
    // fora da sessão de cidade só passa para colher o prédio cheio que está perto (cheio ele para de juntar; André 2026-12-25)
    const sessao = S.sessoes.includes(k.cab.s.atividade), B = sessao ? null : this.baseDe?.(j), C = B && this.cidadeDe?.(B);
    if (!sessao && (!C || C.gov || dist(B, j) > S.colheLonge || terraId(B.x, B.z) !== terraId(j.x, j.z))) { k.obra = null; return false; }
    if (sessao && j.coleta) return true; // batendo no veio ou na árvore: espera a batida
    const passo = sessao ? this.passoCidadeKeingeam(j, t) : this.colherKeingeam(j, B, C, CIDADE.farm.teto);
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
    // o que os prédios já juntaram vem antes de cortar árvore e quebrar pedra (André 2026-12-25: "se ele não estiver coletando"):
    // era o último passo, e com o clã sempre pedindo algo ele nunca chegava lá
    const colhe = !C.gov && this.colherKeingeam(j, B, C); if (colhe) return colhe;
    // 4) os recrutas primeiro (parte C): vaga aberta = vai ao Recrutador e contrata; quem está sem ordem ganha uma (o que mais
    // falta para o próximo nível do clã). Eles ajudam no resto
    const N = CLA.niveis[(p.cla.nv || 1) + 1], bau = this.bauDoCla?.({ conta: j.conta });
    const gente = this.recrutarKeingeam(j, B) || this.ordensKeingeam(j, N, bau); if (gente) return gente;
    // 5) a próxima Era (parte B): os prédios que o quadro da Era pede, um de cada vez, pela planta (cidadePor) e Entregar
    const era = !C.gov && (this.eraKeingeam(j, B, C) || this.mudarCidadeKeingeam(j, B, t)); if (era) return era; // com a Casa do Governador em obra o jogo não deixa pôr prédio
    // 6) o ouro do cofre do próximo nível do clã: só no Baú do Clã da base (o botão Depositar)
    // (mais o salário de `semanas` semanas dos recrutas, o que o painel do clã mostra: sem ele a base trava)
    const q = this.ouroCofreKeingeam(j);
    if (q) return this.noBauKeingeam(j, B, 'cofre', `põe ${q} de ouro no cofre do clã`, () => this.bau(K.id, { cla: 1, acao: 'depositar', ouro: q }));
    // 7) o material do próximo nível do clã, guardado no Baú do Clã (de `lote` em `lote`): lenha e pedra ele junta; a barra de
    // ferro ele minera e funde (parte C, obterKeingeam)
    let falta = false;
    if (N?.mat && bau) for (const [mat, n] of Object.entries(N.mat)) {
      const noBau = contar(bau.itens, mat), naMo = contar(p.mochila, mat);
      if (noBau >= n) continue;
      falta = true;
      if (naMo > 0 && (noBau + naMo >= n || naMo >= O().lote)) return this.guardarKeingeam(j, B, mat);
      const r = this.obterKeingeam(j, B, mat, Math.min(naMo + O().lote, n - noBau), `para o clã subir (${noBau + naMo}/${n})`);
      if (r) return r;
    }
    // 8) tudo no cofre e no baú: o botão Melhorar do clã (o jogo confere o resto: nível dele e o quadro da Era)
    if (N && !falta && (p.cla.cofre | 0) >= (N.ouro | 0) + this.semanaKeingeam(p.cla)) { // sobra a semana dos recrutas
      const r = this.subirCla({ nv: p.cla.nv || 1, nvLider: p.nivel | 0, raca: this.racaDe(j), ouro: p.cla.cofre, fontes: [bau?.itens, p.mochila].filter(Boolean), base: B });
      if (!r.falta) { const nv = p.cla.nv || 1; this.cla(K.id, { acao: 'melhorar' }); if ((p.cla.nv || 1) > nv) return { o: 'nivel' + p.cla.nv, texto: `subiu o clã para o Nv ${p.cla.nv}` }; }
    }
    return null;
  },
  // Eras 3 a 5 (parte 4): na zona segura a cidade para na Aldeia. Com todos os prédios da Era prontos e só isso faltando, ele
  // escolhe o lugar mais perto fora dela e muda a cidade pelo botão do jogador (a primeira mudança é grátis; vai tudo junto)
  mudarCidadeKeingeam(j, B, t) {
    const k = this.kein, R = this.requisitosEraCidade?.(B), S = O().mudar;
    if (!R || zonaCidade(B.x, B.z) !== 'segura' || eraCidade(B) < CIDADE.seguraAteEra) return null;
    if (R.some((q) => q[2] && !q[1]) || t < (k.mudarT || 0)) return null; // ainda falta prédio
    k.mudarT = t + S.cada * 3600e3; // não deu (sem lugar, sem ouro): tenta de novo depois
    const L = this.lugarRiscoKeingeam(j, B); if (!L) return null;
    const de = `${B.x}, ${B.z}`; this.cla(K.id, { acao: 'mudarBase', x: L.x, z: L.z });
    if (B.x !== L.x || B.z !== L.z) return null;
    k.noAlvo = null; k.bauPorta = 0;
    return { o: 'mudou', texto: `mudou a cidade de ${de} para ${L.x}, ${L.z}, fora da zona segura` };
  },
  lugarRiscoKeingeam(j, B) {
    const outras = Object.values(this.basesCla || {}).filter((o) => o.k !== B.k), terra = terraId(B.x, B.z);
    for (let r = 60; r <= O().mudar.raio; r += 40) for (let a = 0; a < 24; a++) {
      const x = Math.round(B.x + Math.cos(a / 24 * Math.PI * 2) * r), z = Math.round(B.z + Math.sin(a / 24 * Math.PI * 2) * r);
      if (terraId(x, z) !== terra || zonaCidade(x, z) === 'segura' || this.motivoLugarBase(j, x, z, B.raca, outras)) continue;
      return { x, z };
    }
    return null;
  },
  // anda até a frente do prédio (a porta, fora da parede: o meio dele é sólido e o caminho até lá dava a volta no mapa).
  // true = ainda andando
  irPredioKeingeam(j, B, P, nome) {
    const R = retPredio(B.x, B.z, P), perto = CIDADE.farm.perto - 1.2;
    const serve = (x, z) => x > R.x0 - perto && x < R.x1 + perto && z > R.z0 - perto && z < R.z1 + perto;
    if (serve(j.x, j.z)) { if (j.leveRota) this.leveParar(K.id, null); return false; }
    const fundo = ((P.r | 0) % 2 ? R.x1 - R.x0 : R.z1 - R.z0) / 2, [x, z] = naPeca({ x: B.x + P.lx, z: B.z + P.lz, ry: (P.r | 0) * Math.PI / 2 }, 0, fundo + 1.2);
    if (!j.leveRota || this.kein.noAlvo !== nome) { this.kein.noAlvo = nome; this.leveIrKein(j, { x, z }); }
    this.teimaKeingeam(j, { x: B.x + P.lx, z: B.z + P.lz }, serve); // outro prédio colado na frente
    return true;
  },
  // colhe o que os prédios da cidade farmaram (o botão Colher), quando juntou bastante; o útil vai depois para o Baú do Clã
  colherKeingeam(j, B, C, junto = O().colheMuito) {
    const i = C.pr.findIndex((o) => !(o.obra > 0) && (o.ac | 0) >= junto); if (i < 0) return null;
    if (j.prog.mochila.filter((o) => !o).length < 3) return null;
    const P = C.pr[i], nome = CIDADE.predios[P.t].nome;
    if (this.irPredioKeingeam(j, B, P, 'colhe' + i)) return { o: 'irColher' + i, texto: `vai colher (${nome})` };
    const antes = P.ac | 0; this.cla(K.id, { acao: 'cidadeColher', i });
    return (P.ac | 0) < antes ? { o: 'colheu' + i, texto: `colheu ${antes} (${nome})` } : null;
  },
  // tira do Baú do Clã o que falta para ter `n` na mochila, sem mexer no que o próximo nível do clã pede. null = não tem lá ou
  // já tem na mochila (simulado 24/12: 300 minérios que os recrutas guardaram e ele minerando de novo, sem vigor para o aço)
  pegaDoBauKeingeam(j, mat, n) {
    const B = this.baseDe?.(j), itens = B && this.bauDoCla?.({ conta: j.conta })?.itens; if (!itens || j.prog.mochila.filter((o) => !o).length < 2) return null;
    const guarda = CLA.niveis[(j.prog.cla?.nv || 1) + 1]?.mat?.[mat] || 0, q = Math.min(n - contar(j.prog.mochila, mat), contar(itens, mat) - guarda);
    if (q < 1) return null;
    return this.noBauKeingeam(j, B, 'pega:' + mat, `pega ${q} ${mat} no Baú do Clã`, () => {
      const i = this.bauDoCla({ conta: j.conta }).itens.findIndex((o) => o?.k === mat); if (i >= 0) { this.bau(K.id, { cla: 1, acao: 'tirar', i, n: q }); (this.kein.pegou ||= {})[mat] = this.agoraKein(); }
    });
  },
  // Baú do Clã cheio: tira umas pilhas do material que mais sobra (acima do teto e do que o próximo nível do clã pede) para
  // vender no ferreiro. false = nada sobrando ou mochila sem lugar
  aliviaBauKeingeam(j) {
    const S = K.jogo.bolsa, itens = this.bauDoCla?.({ conta: j.conta })?.itens || [], pede = CLA.niveis[(j.prog.cla?.nv || 1) + 1]?.mat || {};
    const sobra = (m) => contar(itens, m) - Math.max(pede[m] || 0, S.obra.includes(m) ? S.tetoObra : S.teto);
    const m = S.guarda.slice().sort((a, b) => sobra(b) - sobra(a))[0]; let n = 0;
    for (let v = 0; v < S.alivia && sobra(m) > 0 && j.prog.mochila.filter((o) => !o).length > 1; v++) {
      const i = itens.findIndex((o) => o?.k === m), antes = sobra(m); this.bau(K.id, { cla: 1, acao: 'tirar', i, n: Math.min(itens[i].n || 1, antes) }); if (sobra(m) >= antes) break; n += antes - sobra(m);
    }
    if (n) this.kein.cab.anotar(this.agoraKein(), 'cidade', `Baú do Clã cheio: tirou ${n} ${m} que sobra para vender`);
    return n > 0;
  },
  // guarda no Baú do Clã tudo o que tem desse item na mochila
  guardarKeingeam(j, B, mat) {
    const naMo = contar(j.prog.mochila, mat), k = this.kein; if (this.agoraKein() < (k.bauCheioT || 0)) return null;
    return this.noBauKeingeam(j, B, 'guarda:' + mat, `guarda ${naMo} ${mat} no Baú do Clã`, () => {
      const l = j.prog.mochila.map((o, i) => (o?.k === mat ? i : -1)).filter((i) => i >= 0);
      if (l.length) this.bau(K.id, { cla: 1, acao: 'guardar', lista: l });
      if (contar(j.prog.mochila, mat) >= naMo && !this.aliviaBauKeingeam(j)) k.bauCheioT = this.agoraKein() + 60 * 60e3; // cheio: não fica plantado tentando (simulado 25/12)
    });
  },
  // consegue `n` de um item na mochila do jeito que o jogador consegue: juntar (lenha, pedra, minério) ou fundir (barra de
  // ferro). null = não sabe ou não dá agora (ele caça enquanto isso)
  obterKeingeam(j, B, mat, n, texto) {
    if (mat === 'barra_ferro') return this.ferroKeingeam(j, B, n);
    if (mat === 'barra_aco') return this.acoKeingeam(j, B, n);
    if (Object.values(COLETA).some((c) => c.da?.[mat])) return this.juntarKeingeam(j, mat, n, `junta ${mat} ${texto}`);
    return null;
  },
  // KEINGEAM e o ferro (parte C): minério do Veio de ferro (Minerador Nv 5: até lá ele quebra pedra e sobe a profissão) e da
  // Pedreira (o farm dela vira minério de ferro), e a barra no forninho da ferraria (lenha vira carvão; o ferro só funde
  // com carvão no fogo), tudo pelos botões do forno
  ferroKeingeam(j, B, n) {
    const p = j.prog, F = FORNALHA.receitas.minerio_ferro, mo = (k) => contar(p.mochila, k);
    const E = this.fornoKeingeam(j), Fo = E && p.fornosPub?.[E.id];
    // o que já saiu ou está na fornalha conta
    const naFornalha = (Fo?.sai?.k === 'barra_ferro' ? Fo.sai.n : 0) + (Fo?.ent?.k === 'minerio_ferro' ? Math.floor(Fo.ent.n / F.usa) : 0);
    if (mo('barra_ferro') + naFornalha >= n && !naFornalha) return null;
    const barras = n - mo('barra_ferro') - naFornalha, minerio = barras * F.usa - mo('minerio_ferro'); // o que ainda falta
    if (barras > 0 && minerio > 0) { const r = this.pegaDoBauKeingeam(j, 'minerio_ferro', barras * F.usa); if (r) return r; }
    const pedreira = this.cidadeDe(B)?.pr?.findIndex((o) => o.t === 'pedreira' && !(o.obra > 0));
    if (pedreira >= 0) { // a Pedreira farmando minério de ferro (o dono escolhe) e a colheita quando tem bastante
      const P = this.cidadeDe(B).pr[pedreira];
      if (P.mat !== 'minerio_ferro') this.cla(K.id, { acao: 'cidadeFarm', i: pedreira, k: 'minerio_ferro' });
      if (minerio > 0 && (P.ac | 0) >= O().colhe) { // com o minério na mochila vai direto ao forninho
        if (this.irPredioKeingeam(j, B, P, 'pedreira')) return { o: 'irPedreira', texto: 'vai colher o minério da Pedreira' };
        this.cla(K.id, { acao: 'cidadeColher', i: pedreira });
        return { o: 'colheu', texto: 'colheu o minério de ferro da Pedreira' };
      }
    }
    if (barras > 0 && minerio > 0) { // falta minério: o Veio de ferro (com a profissão) ou, antes, quebrar pedra para subir
      if (profNivel(p.prof?.[COLETA.ferro.prof]) >= COLETA.ferro.nivel) return this.juntarKeingeam(j, 'minerio_ferro', mo('minerio_ferro') + minerio, `minera ferro (${mo('minerio_ferro')}/${barras * F.usa})`);
      if (mo('pedra') >= O().lote) return this.guardarKeingeam(j, B, 'pedra');
      return this.juntarKeingeam(j, 'pedra', mo('pedra') + 1, `quebra pedra para poder minerar ferro (Minerador Nv ${profNivel(p.prof?.[COLETA.ferro.prof])}/${COLETA.ferro.nivel})`);
    }
    return this.fundirKeingeam(j, E, Math.max(0, barras), naFornalha);
  },
  // o aço do Nv 4 em diante: barra de ferro + 2 carvões no forninho (Ferreiro Nv 5, que sobe fundindo ferro), de `loteAco` em
  // `loteAco`: primeiro as barras de ferro na mochila, depois o carvão, depois o aço
  acoKeingeam(j, B, n) {
    const p = j.prog, A = FORNALHA.receitas.barra_ferro, mo = (k) => contar(p.mochila, k), E = this.fornoKeingeam(j); if (!E) return null;
    const Fo = p.fornosPub?.[E.id], aco = Fo?.ent?.k === 'barra_ferro' || Fo?.sai?.k === 'barra_aco';
    const falta = Math.min(n - mo('barra_aco'), O().loteAco); if (falta <= 0 && !aco) return null;
    if (profNivel(p.prof?.fer) < A.nivel) { // sobe o Ferreiro fundindo ferro; as barras servem para o aço depois
      if (mo('barra_ferro') >= O().lote) return this.guardarKeingeam(j, B, 'barra_ferro');
      return this.ferroKeingeam(j, B, mo('barra_ferro') + O().loteAco);
    }
    if (!aco && mo('barra_ferro') < falta) return this.pegaDoBauKeingeam(j, 'barra_ferro', falta) || this.ferroKeingeam(j, B, falta);
    const carvao = falta * A.ent2.n + Math.ceil(falta * A.dur / FORNALHA.combustivel.carvao) + 1;
    if (!aco && mo('carvao') < carvao) return this.pegaDoBauKeingeam(j, 'carvao', carvao) || this.fundirKeingeam(j, E, 0, 0, carvao);
    if (dist(E, j) > LOTE.estacaoDist + 0.4) { if (!j.leveRota || this.kein.noAlvo !== 'forno') { this.kein.noAlvo = 'forno'; this.leveIrKein(j, E); } return { o: 'irForno', texto: 'vai ao forninho da ferraria' }; }
    if (j.leveRota) this.leveParar(K.id, null);
    const forno = (m) => this.forno(K.id, { p: E.id, ...m }), slot = (k) => p.mochila.findIndex((o) => o?.k === k);
    const poe = (lugar, k, q) => { for (let antes; q > 0 && slot(k) >= 0; q -= antes - mo(k)) { antes = mo(k); forno({ acao: 'por', lugar, i: slot(k), n: q }); if (mo(k) >= antes) return; } };
    forno({ acao: 'abrir' });
    const F = p.fornosPub[E.id];
    if (F.ent?.k === 'barra_ferro') {
      if (F.ent2?.n >= A.ent2.n && (F.fogo > 0 || F.comb?.k === 'carvao')) return { o: 'fundindo:aco', texto: 'espera o forninho (aço)' };
      const pe2 = F.ent.n * A.ent2.n - (F.ent2?.n | 0); // faltou carvão: completa, ou tira tudo e junta de novo
      if (mo('carvao') < pe2 + 1) { for (const l of ['ent', 'ent2', 'comb']) if (F[l]) forno({ acao: 'tirar', lugar: l }); return { o: 'semCarvao', texto: 'faltou carvão para o aço' }; }
      poe('ent2', 'carvao', pe2); if (!p.fornosPub[E.id].comb) poe('comb', 'carvao', Math.ceil(F.ent.n * A.dur / FORNALHA.combustivel.carvao));
      return { o: 'fogo:aco', texto: 'põe carvão para o aço' };
    }
    if (F.sai) { const s = F.sai.k; forno({ acao: 'tirar', lugar: 'sai' }); return { o: 'tirou:' + s, texto: `tirou ${s} do forninho` }; }
    if (F.ent) return { o: 'fundindo:' + F.ent.k, texto: `espera o forninho (${F.ent.k})` };
    for (const l of ['ent2', 'comb']) if (F[l] && F[l].k !== 'carvao') forno({ acao: 'tirar', lugar: l });
    poe('comb', 'carvao', Math.ceil(falta * A.dur / FORNALHA.combustivel.carvao) - (p.fornosPub[E.id].comb?.n | 0));
    poe('ent2', 'carvao', falta * A.ent2.n - (p.fornosPub[E.id].ent2?.n | 0));
    poe('ent', 'barra_ferro', falta);
    return { o: 'aco', texto: `põe ${falta} barras de ferro no forninho para fazer aço` };
  },
  // o forninho público da ferraria mais perto (cada jogador tem a carga dele)
  fornoKeingeam(j) {
    let m = null, md = Infinity;
    for (const e of this.mapa.estacoes || []) if (e.k === 'fornalha') { const d = dist(e, j); if (d < md) { md = d; m = e; } }
    return m;
  },
  // carvão que o forninho já tem ou está fazendo (o pronto, o do fogo e a lenha que vira carvão)
  carvaoNoForno(Fo) {
    return (Fo?.sai?.k === 'carvao' ? Fo.sai.n : 0) + (Fo?.comb?.k === 'carvao' ? Fo.comb.n : 0) + (Fo?.ent?.k === 'lenha' ? Math.floor(Fo.ent.n / FORNALHA.receitas.lenha.usa) : 0);
  },
  // no forninho: tira o que saiu, faz o carvão que o fogo do ferro pede e põe o minério, como o jogador nos botões
  fundirKeingeam(j, E, barras, naFornalha, quer = 0) { // quer: só carvão (para o aço)
    if (!E) return null;
    const p = j.prog, F = FORNALHA.receitas.minerio_ferro, mo = (k) => contar(p.mochila, k), slot = (k) => p.mochila.findIndex((o) => o?.k === k);
    const carvao = quer || Math.ceil(barras * F.dur / FORNALHA.combustivel.carvao) + 1, nC = Math.max(0, carvao - mo('carvao') - this.carvaoNoForno(p.fornosPub?.[E.id])), lenha = nC * FORNALHA.receitas.lenha.usa + Math.ceil(nC * FORNALHA.receitas.lenha.dur / FORNALHA.combustivel.lenha) + 1;
    if ((barras > 0 || quer) && nC > 0 && mo('lenha') < lenha) return this.pegaDoBauKeingeam(j, 'lenha', lenha) || this.juntarKeingeam(j, 'lenha', lenha, `junta lenha para o carvão (${mo('lenha')}/${lenha})`);
    if (dist(E, j) > LOTE.estacaoDist + 0.4) { /* o forninho é sólido: vale a distância que o jogo aceita */ if (!j.leveRota || this.kein.noAlvo !== 'forno') { this.kein.noAlvo = 'forno'; this.leveIrKein(j, E); } return { o: 'irForno', texto: 'vai ao forninho da ferraria' }; }
    if (j.leveRota) this.leveParar(K.id, null);
    const forno = (m) => this.forno(K.id, { p: E.id, ...m });
    forno({ acao: 'abrir' }); // a fornalha anda até agora
    const Fo = p.fornosPub?.[E.id] || {};
    if (Fo.ent && Fo.ent.n < (FORNALHA.receitas[Fo.ent.k]?.usa || 1)) { forno({ acao: 'tirar', lugar: 'ent' }); return { o: 'resto', texto: 'tirou o resto do forninho' }; } // não dá mais uma: volta para a mochila
    if (Fo.ent) { // trabalhando: espera do lado. Fogo apagado com material lá dentro: põe combustível (o ferro só com carvão)
      const R = FORNALHA.receitas[Fo.ent.k], quer = R?.fogo || 'lenha';
      if (!(Fo.fogo > 0) && !(Fo.comb && (!R?.fogo || Fo.comb.k === R.fogo))) {
        if (Fo.comb) forno({ acao: 'tirar', lugar: 'comb' });
        const i = slot(quer) >= 0 ? slot(quer) : R?.fogo ? -1 : slot('carvao');
        if (i >= 0) forno({ acao: 'por', lugar: 'comb', i, n: Math.ceil(Fo.ent.n * (R?.dur || 10) / R.usa / FORNALHA.combustivel[p.mochila[i].k]) + 1 });
        else forno({ acao: 'tirar', lugar: 'ent' }); // sem combustível: tira e volta depois
        return { o: 'fogo:' + Fo.ent.k, texto: 'põe combustível no forninho' };
      }
      return { o: 'fundindo:' + Fo.ent.k, texto: `espera o forninho (${Fo.ent.k})` };
    }
    if (Fo.sai) { forno({ acao: 'tirar', lugar: 'sai' }); return { o: 'tirou:' + Fo.sai.k, texto: `tirou ${Fo.sai.k} do forninho` }; }
    if (barras <= 0 && !quer) return naFornalha ? { o: 'fundindo', texto: 'espera o forninho' } : null;
    if (nC > 0) { // a lenha vira carvão (o fogo de lenha serve)
      if (Fo.comb && Fo.comb.k !== 'lenha') forno({ acao: 'tirar', lugar: 'comb' });
      const L = FORNALHA.receitas.lenha;
      if (!p.fornosPub[E.id].comb) forno({ acao: 'por', lugar: 'comb', i: slot('lenha'), n: Math.ceil(nC * L.dur / FORNALHA.combustivel.lenha) + 1 });
      for (let q = nC * L.usa; q > 0 && slot('lenha') >= 0;) { // a lenha em mais de uma pilha (simulado 25/12: punha só o resto da 1ª, não dava 1 carvão, tirava e punha de novo 2.983 vezes)
        const antes = mo('lenha'); forno({ acao: 'por', lugar: 'ent', i: slot('lenha'), n: q });
        const foi = antes - mo('lenha'); if (foi <= 0) break; q -= foi;
      }
      return { o: 'carvao', texto: 'queima lenha para fazer carvão' };
    }
    if (Fo.comb && (quer || Fo.comb.k !== 'carvao')) forno({ acao: 'tirar', lugar: 'comb' });
    if (quer) return { o: 'carvaoPronto', texto: 'pegou o carvão' };
    if (!p.fornosPub[E.id].comb) forno({ acao: 'por', lugar: 'comb', i: slot('carvao'), n: carvao });
    for (let q = barras * F.usa; q > 0 && slot('minerio_ferro') >= 0;) { // o minério pode estar em mais de uma pilha
      const antes = mo('minerio_ferro'); forno({ acao: 'por', lugar: 'ent', i: slot('minerio_ferro'), n: q });
      const foi = antes - mo('minerio_ferro'); if (foi <= 0) break; q -= foi;
    }
    return { o: 'fundir', texto: `põe ${barras * F.usa} minério de ferro no forninho` };
  },
  // vaga no clã e ouro para o recruta: vai ao Recrutador mais perto, pede os candidatos e contrata o melhor que cabe na bolsa
  recrutarKeingeam(j, B) {
    const c = j.prog.cla; if ((c.m?.length || 0) >= vagasCla(c.nv)) return null;
    const T = [...CLA.tiers].reverse().find((t) => (j.prog.ouro | 0) - O().reserva >= this.precoKeingeam(t, this.nvRecrutaKeingeam(j, t)));
    if (!T) return null;
    const R = this.recrutadorKeingeam(j); if (!R) return null;
    if (!this.pertoRecrutador(j)) { if (!j.leveRota || this.kein.noAlvo !== 'recrutador') { this.kein.noAlvo = 'recrutador'; this.leveIrKein(j, R); } return { o: 'irRecrutador', texto: 'vai ao Recrutador' }; }
    if (j.leveRota) this.leveParar(K.id, null);
    this.cla(K.id, { acao: 'candidatos', tier: T.id });
    const l = j.candidatosCla?.l || [];
    let esc = -1, melhor = -1;
    l.forEach((r, i) => { const pr = this.precoKeingeam(T, r.nv); if ((j.prog.ouro | 0) - O().reserva >= pr && r.nv > melhor) { melhor = r.nv; esc = i; } });
    if (esc < 0) return null;
    const antes = c.m.length; this.cla(K.id, { acao: 'recrutar', tier: T.id, esc });
    return c.m.length > antes ? { o: 'recrutou' + c.m.length, texto: `contratou ${c.m[c.m.length - 1].nome} (${T.nome} Nv ${melhor})` } : null;
  },
  // o salário da semana do clã, a conta do painel (cópia de shared/cla.js semanaCla: o jogo dele não importa o clã dos bots)
  semanaKeingeam(c) {
    const f = 1 + Math.max(0, (c.m?.length || 0) - CLA.extra.de) * CLA.extra.por;
    return (c.m || []).reduce((s, m) => s + Math.round(Math.round(22 + 3 * m.nv + 0.06 * m.nv * m.nv) * f), 0);
  },
  precoKeingeam(T, nv) { return T.preco + T.porNivel * nv; }, // o preço do Recrutador (o mesmo de shared/cla.js precoTier)
  nvRecrutaKeingeam(j, T) { const n = j.prog.nivel | 0; return T.nivel === 'igual' ? n : T.nivel === 'metade' ? Math.max(1, Math.floor(n / 2)) : 1; },
  recrutadorKeingeam(j) {
    let m = null, md = Infinity;
    for (const n of this.mapa.npcs || []) if (n.funcao === 'recrutador' && terraId(n.x, n.z) === terraId(j.x, j.z)) { const d = dist(n, j); if (d < md) { md = d; m = n; } }
    return m;
  },
  // ordens (o botão de função do recruta): quem está sem ordem vai buscar o recurso que mais falta para o próximo nível do
  // clã; nada faltando, protege ele. Falta Fragmento de Alma (clã Nv 4 em diante): um deles caça alma, os outros o recurso.
  // Quem está numa ordem que já não serve para nada (o clã subiu, o material já chegou) ganha outra
  ordensKeingeam(j, N, bau) {
    const c = j.prog.cla, m = c.m || [];
    const precisa = Object.entries(N?.mat || {}).map(([k, n]) => [k, (n - contar(bau?.itens || [], k)) * (O().peso[k] || 1)]).filter(([, f]) => f > 0).sort((a, b) => b[1] - a[1]); // peso: a barra são 3 minérios
    // aço: ferro e, com minério de sobra no baú (3 por barra), a lenha do carvão
    const recs = precisa.map(([k, f]) => (k === 'barra_aco' ? (contar(bau?.itens || [], 'minerio_ferro') >= f * FORNALHA.receitas.minerio_ferro.usa ? 'lenha' : 'ferro') : O().recurso[k])).filter(Boolean), rec = recs[0], quer = this.faltaAlmaKeingeam?.(j) > 0, forte = [...m].sort((a, b) => b.nv - a.nv)[0], alma = quer && forte?.nv > GUERRA.tregua && forte.fn?.r !== 'alma'; // o mais forte: na Trégua ninguém luta na guerra
    const velha = (r) => (rec || alma) && (r.fn.k === 'proteger' || (r.fn.k === 'recurso' && !recs.includes(r.fn.r) && !(r === forte && r.fn.r === 'alma' && quer)));
    const sem = (alma && forte) || m.find((r) => !r.fn) || m.find(velha); if (!sem) return null;
    const fn = alma ? { k: 'recurso', r: 'alma' } : rec ? { k: 'recurso', r: rec } : { k: 'proteger', p: 'lider' };
    this.cla(K.id, { acao: 'funcao', id: sem.id, fn });
    return { o: 'ordem:' + sem.id, texto: `mandou ${sem.nome} ${alma ? 'caçar Fragmento de Alma' : rec ? 'buscar ' + rec : 'proteger ele'}` };
  },
  // o quadro da Era: o primeiro pedido vermelho que ele resolve. Obra dele com material faltando: junta e entrega; falta o
  // prédio: põe na planta no primeiro lugar que o jogo aceita. Obra andando (o tempo da obra): passa para o próximo pedido
  eraKeingeam(j, B, C) {
    const p = j.prog;
    // o prédio maior primeiro: a Casa do Comércio (17 x 18 m) ficava para o fim e não achava mais lugar (simulado 24/12)
    const area = (t) => { const R = CIDADE.predios[t] && retPredio(0, 0, { t, lx: 0, lz: 0, r: 0 }); return R ? (R.x1 - R.x0) * (R.z1 - R.z0) : 0; };
    for (const q of [...(this.requisitosEraCidade?.(B) || [])].sort((a, b) => area(b[2]) - area(a[2]))) {
      const t = q[2]; if (q[1] || !t || !CIDADE.predios[t]) continue; // 'Fora da zona segura': mudarCidadeKeingeam
      const igual = (x) => (t === 'casa' ? x.startsWith('casa') : x === t);
      const meus = C.pr.map((o, i) => [o, i]).filter(([o]) => igual(o.t));
      const obra = meus.find(([o]) => faltaObra(o));
      if (obra) {
        const [o, i] = obra, [k, n] = Object.entries(o.f)[0], it = CIDADE.itemDe[k] || k;
        const noBau = contar(this.bauDoCla?.({ conta: j.conta })?.itens || [], it); // o botão Entregar tira do baú também
        if (contar(p.mochila, it) + noBau < Math.min(n, O().lote)) { const r = this.obterKeingeam(j, B, it, Math.min(n, O().lote), `para a obra (${CIDADE.predios[o.t].nome})`); if (r) return r; continue; }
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
  lugarPredioKeingeam(B, t, gira = false) {
    const raio = raioCidade(B);
    for (let d = 12; d <= raio; d += 2) {
      const n = Math.max(12, Math.round(2 * Math.PI * d / 3));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI, lx = Math.round(Math.cos(a) * d), lz = Math.round(Math.sin(a) * d), r0 = portaParaCentro(lx, lz);
        // a porta para o centro; se de jeito nenhum couber assim, a segunda volta tenta os outros lados
        for (let g = 0; g < (gira ? 4 : 1); g++) {
          const r = (r0 + g) % 4;
          if (motivoPredio(B, t, lx, lz, r) || this.predioNasPecas?.(B, retPredio(B.x, B.z, { t, lx, lz, r }))) continue;
          return { lx, lz, r };
        }
      }
    }
    return gira ? null : this.lugarPredioKeingeam(B, t, true);
  },
  // anda até o Baú do Clã da base e, perto, aperta o botão (fn). Com o Armazém pronto o baú fica lá dentro: entra pela porta
  // (CIDADE.dentro do modelo: porta na frente, z) e vai até o baú, como o jogador faz
  // quanto de ouro dele vale pôr agora no cofre (0 = nada): o do próximo nível do clã e o salário
  // onde ele está e para onde quer ir (25/12: ficou preso entre os prédios e o diário não dizia o destino)
  lugarKeingeam(j, B) {
    const k = this.kein, R = j.leveRota, r = (q) => (q ? [Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10] : null);
    return { pos: r(j), base: r(B), fim: r(R?.pontos?.at(-1)), prox: (R?.pontos || []).slice(R?.i || 0, (R?.i || 0) + 6).map(r), alvo: k.alvo || null, missao: k.missao || null, campo: k.campo?.id || null, vaga: j.prog.mochila.filter((o) => !o).length };
  },
  // retrato dele para o relatório (André 25/12: "ele tá nível 50 e não botou a base no nível 2... tá com algum problema?"): ouro, vigor,
  // o que o próximo nível do clã pede e quanto já tem, prédios e obras, sessões do dia e o diário do jogo sem as conversas
  retratoKeingeam() {
    const k = this.kein, j = k?.j, p = j?.prog || k?.prog, D = k?.cab.s; if (!p) return null;
    const c = p.cla, B = j && this.baseDe?.(j), C = B && this.cidadeDe?.(B), N = c && CLA.niveis[(c.nv || 1) + 1], bau = this.bauDoCla?.({ conta: K.conta })?.itens;
    return { online: !!j, onde: j ? this.lugarKeingeam(j, B) : null, nivel: p.nivel | 0, ouro: p.ouro | 0, vigor: Math.floor(vigorAgora(p.vigor)), minerador: profNivel(p.prof?.[COLETA.ferro.prof]), atividade: D.atividade, sessoes: (D.dia?.sessoes || []).map((x) => ({ de: x.de, ate: x.ate, o: x.o })),
      cla: c ? { nivel: c.nv || 1, cofre: c.cofre | 0, recrutas: (c.m || []).length, pedeOuro: N?.ouro | 0, pede: Object.entries(N?.mat || {}).map(([m, n]) => ({ m, n, bau: contar(bau || [], m), mochila: contar(p.mochila, m) })) } : null,
      minerio: { bau: contar(bau || [], 'minerio_ferro'), mochila: contar(p.mochila, 'minerio_ferro') },
      predios: C ? (C.pr || []).map((o) => ({ t: o.t, x: Math.round((B.x + o.lx) * 10) / 10, z: Math.round((B.z + o.lz) * 10) / 10, r: o.r | 0, obra: Math.ceil(o.obra || 0), falta: o.f || null, junto: o.ac | 0 })) : null, era: B ? eraCidade(B) : 0, faltaEra: B ? (this.requisitosEraCidade?.(B) || []).filter((q) => !q[1]).map((q) => q[0]) : [],
      missoes: { fez: D.fez || {}, hoje: p.diarias ? { n: p.diarias.n || {}, recebeu: p.diarias.r || [] } : null, guilda: p.guilda ? { rank: GUILDA.ranks[p.guilda.r | 0]?.r, pontos: p.guilda.pg | 0 } : null, reputacao: p.repM?.f || {} }, // fez = total de cada tipo desde 25/12 (André quer feito e não feito, com número)
      diario: D.log.filter((l) => !['fala', 'convite', 'evento'].includes(l.o)).slice(-400).map((l) => ({ t: l.t, o: l.o, texto: l.texto })) };
  },
  // a cidade dele como ele conta numa conversa (shared/keingeam-dacidade.js): o que falta de verdade para subir, agora
  cidadeParaConversa() {
    const j = this.kein?.j, p = j?.prog, c = p?.cla; if (!c) return null;
    const B = this.baseDe?.(j), C = B && this.cidadeDe?.(B), nv = c.nv || 1, N = CLA.niveis[nv + 1], bau = this.bauDoCla?.({ conta: K.conta })?.itens || [], nome = (m) => (m === 'lenha' ? 'madeira' : (ITENS[m]?.nome || m).toLowerCase());
    const falta = Object.entries(N?.mat || {}).map(([k, n]) => ({ k, nome: nome(k), n: n - contar(bau, k) - contar(p.mochila, k) })).filter((x) => x.n > 0);
    const ouro = (N?.ouro | 0) - (c.cofre | 0) - (p.ouro | 0); if (ouro > 0) falta.push({ k: 'ouro', nome: 'ouro', n: ouro });
    return { cla: c.n, nv, prox: N ? nv + 1 : 0, lider: N?.lider | 0, nivel: p.nivel | 0, base: !!(C && (!C.gov || C.gov.fim)), lugar: B ? this.campoPertoKeingeam(B) : '', falta, obras: (C?.pr || []).filter((o) => o.obra > 0).map((o) => CIDADE.predios[o.t].nome),
      predios: B ? (this.requisitosEraCidade?.(B) || []).filter((q) => !q[1]).map((q) => (q[4] > 1 ? `mais ${q[4] - q[3]} ${q[2] === 'casa' ? 'casa' : 'casa grande'}${q[4] - q[3] > 1 ? 's' : ''}` : q[0])) : [] };
  },
  campoPertoKeingeam(p) { const c = CACA.reduce((m, x) => (dist(x, p) < dist(m, p) ? x : m)); return `${c.nome} (nível ${c.nivel})`; },
  ouroCofreKeingeam(j) {
    const p = j.prog, alvo = (CLA.niveis[(p.cla.nv || 1) + 1]?.ouro | 0) + this.semanaKeingeam(p.cla) * O().semanas, falta = alvo - (p.cla.cofre | 0);
    if (falta <= 0) return 0;
    const q = Math.min(falta, (p.ouro | 0) - O().reserva - ((p.paginas || 1) < 2 ? PAGINA_PRECO[1] : 0)); // antes do cofre, o ouro da 2ª página da mochila
    return q >= Math.min(O().deposito, falta) ? q : 0;
  },
  noBauKeingeam(j, B, o, texto, fn) {
    const k = this.kein, b = this.bauBase?.(B); if (!b) return null;
    if (this.pertoBauBase?.(j)) { if (j.leveRota) this.leveParar(K.id, null); k.bauPorta = 0; fn(); return { o, texto }; }
    const porta = b.arm && this.portaArmazemKeingeam(B);
    let alvo = b, nome = 'bau';
    if (porta && !k.bauPorta) { if (dist(porta, j) < 2.2) k.bauPorta = 1; else { alvo = porta; nome = 'portaBau'; } }
    if (!j.leveRota || k.noAlvo !== nome) { k.noAlvo = nome; this.leveIrKein(j, alvo); }
    if (this.teimaKeingeam(j, b, (x, z) => dist({ x, z }, b) < 3.5)) k.bauPorta = 1; // atrás da parede do baú (simulado 24/12)
    if (dist(b, j) > 12) k.bauPorta = 0; // saiu (ou nem chegou): a porta de novo
    return { o: 'irBau', texto: 'vai até o Baú do Clã' };
  },
  // dentro de um prédio de entrar e indo para fora dele: os pontos da porta (de dentro e de fora), para pôr antes do caminho; []
  // = já está fora. O caminho pela estrada começa reto e batia na parede (simulado 25/12: 25 min no Armazém andando de lado)
  portaDeSaidaKeingeam(j, p) {
    for (const B of Object.values(this.basesCla || {})) {
      if (dist(B, j) > 120) continue;
      for (const A of B.cidade?.pr || []) {
        const D = !(A.obra > 0) && CIDADE.dentro?.[CIDADE.predios[A.t]?.m]; if (!D?.z || !D.porta || !D.meio) continue;
        const P = { x: B.x + A.lx, z: B.z + A.lz, ry: (A.r | 0) * Math.PI / 2 }, s = Math.sin(P.ry), c = Math.cos(P.ry);
        const la = (q) => { const dx = q.x - P.x, dz = q.z - P.z; return Math.abs(dx * c - dz * s) <= D.meio[0] + 0.2 && Math.abs(dx * s + dz * c) <= D.meio[1] + 0.2; };
        if (!la(j)) continue; if (la(p)) return [];
        const m = (D.porta[0] + D.porta[1]) / 2; return [D.z - 1, D.z + 1.5].map((z) => { const [x, zz] = naPeca(P, m, z); return { x, z: zz }; });
      }
    }
    return [];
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
    if (!soMao && vigorAgora(j.prog.vigor) < 4) return null; // sem vigor: vai caçar enquanto ele volta (simulado 24/12: ficava parado na frente da árvore)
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
    let melhor = null, md = O().longe.includes(mat) ? Infinity : O().raio; // o ferro fica longe (Veio de ferro): vai buscar onde tiver, na terra dele
    for (const no of this.coletaveis.values()) {
      const Cc = COLETA[no.tipo]; if (!Cc?.da?.[mat] || (soMao && !Cc.mao) || no.y != null) continue;
      if (!Cc.mao && contar(j.prog.mochila, Cc.ferramenta) < 1) continue;
      if (no.plantada || profNivel(j.prog.prof?.[Cc.prof]) < (Cc.nivel || 1)) continue; // o Veio de ferro só com Minerador Nv 5
      const d = dist(no, centro); if (d >= md || this.semRotaKeingeam(no) || this.perigosoKeingeam(no) || this.cercadoKeingeam(no)) continue;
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
    // cidade evoluída (recolhida em 24/12) só entra em área PvP: a mais perto de onde ela estava
    const G = this.basesGuardadas?.[this.chaveBase(j)];
    return G ? (k.lugarCidade = this.lugarRiscoKeingeam(j, G)) : null;
  },
};
