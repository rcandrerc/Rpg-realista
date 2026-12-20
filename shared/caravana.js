// Caravana de pack do clã bot (André 2026-12-01): só o LÍDER faz pack, como o jogador. Ele faz o carrinho (com o material
// do Baú do Clã), abastece, dirige até um mercador, faz os packs com o vigor dele e larga cada um do lado; os recrutas
// carregam o carrinho, escoltam a pé e, no mercador de destino, descarregam e entregam. O ouro vai para o cofre do clã.
// Nada de teleporte: tudo andando. No caminho vale a guerra de sempre (a outra raça ataca, quebra o carrinho e rouba).
// Estas funções entram na Simulacao (Object.assign em simulacao.js); as que terminam em "Amiga" rodam no contexto do bot
// (contextoDeAmigo: this.AMIGA e this.amiga são dele). Estado da caravana em E.car (clasNpc[id]); memória das rotas em E.rotas.
import { CARAVANA, PACKS, PACK_REGRAS, VEICULOS, ITENS, CACA, CLAS_NPC, FERRAMENTAS_FAZENDA, GUERRA, FORNALHA, tempoCriar, ENCOMENDA, DROPS, REPUTACAO, frenteDoMercador, naZonaInicial } from './dados.js';
import { zonaPack, precoPack, mercadoK, mercadoConta, mercadoKPack, mercadoContaPack, custoPack, vigorPack, capacidadeCarrinho, packValido, fundoAgua } from './transporte.js';
import { contar, tirar, guardar, vigorAgora, bonusTitulo } from './progresso.js';
import { terraId, planejarRota } from './rota.js';
import { zonaFechadaEm } from './historia.js';
import { guardaNivelClaBot, tecidoGalaoBot, lenhaGalaoBot } from './regra-bot.js';
import { CIDADE } from './dados.js';
import { estoqueCidade, precoCargaRota, gastoCidade, eraCidade, efeitosPredios } from './cidade.js';
// material que o líder consegue mandar buscar: coleta (ENCOMENDA.recursos), caça (DROPS[].mat) ou barra/carvão da fornalha
// (CARAVANA.recurso). Peixe de espécie e planta da horta não entram (não há ordem para um peixe certo)
const ORDEM_ITENS = new Set([...Object.values(ENCOMENDA.recursos).map((r) => r.item), ...Object.values(DROPS).flatMap((d) => Object.keys(d.mat || {})), ...Object.keys(CARAVANA.recurso)]);
const materialDeOrdem = (k) => ORDEM_ITENS.has(k);
// o trabalho de juntar 1 unidade, em unidades de coleta: a barra sai de 3 minérios + 1 lenha de fogo, o carvão de 2 lenhas
// mercador que o clã usa: qualquer um, dos dois lados (André 2026-12-02, remoção aprovada: "eles podem farmar em qualquer
// lado, a qualquer momento, qualquer bot, qualquer líder"; antes era só o da raça). Regra única: shared/regra-bot.js
const doLado = () => true;
const esforcoMat = (k) => (k.startsWith('barra_') ? 4 : k === 'carvao' ? 2 : 1);

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// o nível da área (o campo de caça mais forte a até PACK_REGRAS.areas.forte m): é contra quem a caravana vai topar
// André 2026-12-02: era o campo mais forte a até areas.forte (250 m) e pegava os campos antigos de Vael (Nv 45 e 47) perto do
// Juncal; a Geada só faria pack no Nv 42, mesmo com os campos Nv 1-30 em volta. Agora é o campo onde o mercador fica (areas.raio)
export function nivelArea(x, z) {
  let nv = 1; for (const c of CACA) if (!c.boss && Math.hypot(c.x - x, c.z - z) < (c.r || 0) + PACK_REGRAS.areas.raio) nv = Math.max(nv, c.nivel || 1);
  return nv;
}
// chance de chegar pela memória do clã nessa rota (últimas CARAVANA.lembra viagens: 1 chegou, 0 roubada)
export function chanceRota(E, chave) {
  const l = E?.rotas?.[chave]?.r || []; if (!l.length) return CARAVANA.chance0;
  return (CARAVANA.chance0 + l.reduce((s, v) => s + v, 0)) / (1 + l.length);
}

export const Caravana = {
  // ---------- o líder decide (passoClasNpc, uma vez por minuto) ----------
  mercadoresPack() { return (this.mapa.npcs || []).filter((n) => n.funcao === 'pack'); },
  // as cidades no comércio da caravana (André 2026-12-19: "os bots ainda não usam... para fazer transação de uma cidade"):
  // a porta da Casa do Governador de cada cidade pronta vira uma ponta de rota, como um mercador (ry: o líder olha para a casa)
  pontosCidadeCaravana() {
    const l = [];
    for (const B of Object.values(this.basesCla || {})) {
      if (!B.cidade || B.cidade.gov) continue;
      l.push({ id: 'c:' + B.k, nome: `Cidade ${B.n || ''}`.trim(), x: B.x, z: B.z + CIDADE.comercio.caravana.porta, ry: Math.PI, cidade: B.k, raca: B.raca || 'chama' });
    }
    return l;
  },
  // a ponta de rota pelo id: um mercador de pack ou uma cidade ('c:' + chave da base)
  pontoCaravana(id) {
    if (String(id).startsWith('c:')) return this.pontosCidadeCaravana().find((n) => n.id === id) || null;
    return this.mercadoresPack().find((n) => n.id === id) || null;
  },
  // as rotas de Carga da cidade do clã para outra cidade da mesma raça e da mesma terra: o que sobra no armazém (acima da
  // guarda, CIDADE.comercio.caravana) vai para quem está precisando (preço >= o normal), até o que o cofre e o armazém dela aguentam
  rotasCargaCidade(C, E, L, nvGrupo, cap) {
    const B0 = this.baseDoClaNpc?.(C), C0 = B0?.cidade, M = CIDADE.comercio, G = M.caravana, t0 = terraId(L.x, L.z); if (!C0 || C0.gov) return [];
    const pontos = this.pontosCidadeCaravana(), A = pontos.find((n) => n.cidade === B0.k); if (!A || terraId(A.x, A.z) !== t0) return [];
    const l = [];
    for (const r of CIDADE.recursos) {
      const guarda = r === 'comida' ? gastoCidade(C0).tot.comida * G.comidaDias : G.outros;
      const n0 = Math.floor((estoqueCidade(C0, r) - guarda) / M.carga); if (n0 < 1) continue;
      for (const P of pontos) {
        if (P === A || P.raca !== A.raca || terraId(P.x, P.z) !== t0 || nivelArea(P.x, P.z) > nvGrupo + CARAVANA.margem) continue;
        const T = this.basesCla?.[P.cidade], CT = T?.cidade, pedem = CT?.pd?.[r]?.[0] | 0; if (pedem < 1) continue; // só leva para quem está pedindo
        const cofre = this.cofreDaCidade?.(T), preco = precoCargaRota(T, r, B0.x, B0.z, Date.now(), L.prog?.prof?.mer); if (!cofre || preco < 1) continue;
        const capT = CIDADE.armazem * eraCidade(T) * (1 + efeitosPredios(CT).armazem);
        const espaco = r === 'comida' ? CIDADE.comidas.length * capT - estoqueCidade(CT, r) : capT - (CT.arm[r] || 0);
        const n = Math.min(n0, cap, pedem, Math.floor(cofre.tem / preco), Math.floor(espaco / M.carga)); if (n < 1) continue;
        l.push({ A, B: P, k: 'cid_' + r, n, preco, cid: 1 });
      }
    }
    return l;
  },
  // o que tem para fazer pack: o Baú do Clã mais a mochila do líder
  // (o material do próximo upgrade do carrinho fica guardado: o pack não come o couro e a barra do upgrade; 2026-12-02,
  // simulação: 4 dos 5 clãs ficaram no carrinho Nv 1 até o dia 5 porque todo couro virava pack)
  temMatCaravana(E, L, k) {
    const up = L.prog.carrinho ? VEICULOS.carrinho.melhorar[((L.prog.carrinho.lv | 0) || 1) + 1] : null;
    // clã rico (regra-bot.js CLA_RICO): o material do próximo nível do clã também fica guardado, não vira pack
    const C = CLAS_NPC.find((o) => this.clasNpc?.[o.id] === E), sobra = C ? Math.max(0, (E.cofre | 0) - (this.alvoCofreNpc?.(C, E) | 0)) : 0;
    const nv = guardaNivelClaBot(sobra, E.nv || 1);
    return Math.max(0, contar(E.bau || [], k) + contar(L.prog.mochila || [], k) - ((up && up[k]) | 0) - (nv[k] | 0));
  },
  // a melhor rota que o clã aguenta agora: { A, B, k, n, valor } ou null. Mesma terra da base (o carrinho não atravessa o
  // mar), o nível médio da caravana acima do nível da área das duas pontas, rota "quente" (roubada CARAVANA.quente vezes
  // nas últimas) de fora por CARAVANA.quenteH h. Valor = preço x packs x chance de chegar.
  // alcance (m): a rota que cabe no combustível que dá para ter agora vem antes (servidor 2026-12-02 20:31: o líder só olhava
  // o preço, escolhia a rota mais longa, faltava galão e a caravana não saía nunca); sem nenhuma que caiba, a melhor de todas
  // (aí galoesNpc anota quanto ela pede e as ordens farmam o tecido e a lenha disso)
  rotaCaravana(C, E, L, nvGrupo, cap, todos = false, alcance = Infinity) {
    const ms = this.mercadoresPack(), t0 = terraId(L.x, L.z), agora = Date.now(), dp = L.prog, maxM = VEICULOS.carrinho.galao * VEICULOS.carrinho.tanque;
    let best = null, longe = null;
    // cada raça faz caravana com os mercadores do lado dela (André 2026-12-02: a Geada ia fazer pack na Clareira porque não
    // tinha mercador do lado dela; os do Juncal têm raca 'geada', os outros são da Chama). Se do lado dela não dá (sem
    // material, rota quente), tenta os outros da mesma terra (André 2026-12-02: "não consegue fazer um lugar, faz em outro")
    const lado = (m) => todos || doLado(m, C.raca);
    for (const A of ms) {
      if (terraId(A.x, A.z) !== t0 || !lado(A)) continue;
      const custo = custoPack(A.merch, dp.prof?.mer);
      const n = Math.min(cap, ...Object.entries(custo).map(([k, q]) => Math.floor(this.temMatCaravana(E, L, k) / q)));
      if (n < 1) continue;
      const nvA = nivelArea(A.x, A.z); if (nvA > nvGrupo + CARAVANA.margem) continue;
      for (const B of ms) {
        if (B === A || !lado(B) || terraId(B.x, B.z) !== t0 || dist(A, B) < PACK_REGRAS.perto) continue;
        if (nivelArea(B.x, B.z) > nvGrupo + CARAVANA.margem) continue;
        const chave = A.id + '>' + B.id, R = E.rotas?.[chave]; if (R?.quente > agora) continue;
        const pk = { k: A.merch, ox: A.x, oz: A.z };
        const v = precoPack(pk, B, dp.prof?.mer, bonusTitulo(dp).venda || 0) * mercadoKPack(dp, B, pk, agora) * n * chanceRota(E, chave);
        const cabe = alcance >= Math.min(maxM, (dist(L, A) + dist(A, B)) * 1.4);
        if (cabe ? !best || v > best.valor : !longe || v > longe.valor) (cabe ? (best = { A, B, k: A.merch, n, valor: v }) : (longe = { A, B, k: A.merch, n, valor: v }));
      }
    }
    // a Carga da cidade (sem material de pack): vale menos que o pack, então vai uma caravana de cada (E.ultCar): depois de
    // uma de pack, a próxima leva a Carga se alguma cidade está precisando; sem pack possível, sempre a Carga
    if (!todos) {
      let cid = null;
      for (const R of this.rotasCargaCidade(C, E, L, nvGrupo, cap)) {
        const chave = R.A.id + '>' + R.B.id; if (E.rotas?.[chave]?.quente > agora) continue;
        if (alcance < Math.min(maxM, (dist(L, R.A) + dist(R.A, R.B)) * 1.4)) continue;
        const v = R.preco * R.n * chanceRota(E, chave); if (!cid || v > cid.valor) cid = { A: R.A, B: R.B, k: R.k, n: R.n, valor: v, cid: 1 };
      }
      if (cid && (E.ultCar !== 'cid' || !best)) return cid;
    }
    if (best || todos) return best || longe;
    const t = this.rotaCaravana(C, E, L, nvGrupo, cap, true, alcance);
    return (t && alcance >= Math.min(maxM, (dist(L, t.A) + dist(t.A, t.B)) * 1.4) ? t : null) || longe || t;
  },
  // o carrinho do líder: já tem (mochila ou no mundo) ou faz agora com o material do Baú do Clã (a mesma receita do jogador)
  carrinhoLiderNpc(E, L, C = null) {
    const p = L.prog; if (p.carrinho || contar(p.mochila, 'carrinho') > 0) return true;
    const custo = FERRAMENTAS_FAZENDA.carrinho.custo, b = (E.bau ||= []);
    // o minério que o líder minerou (a ordem de recurso dele) vai para o baú, onde a fornalha dele funde
    for (const k of ['minerio_ferro', 'minerio_cobre']) { const n = contar(p.mochila, k); if (n > 0) { if (guardar(b, { k, n })) tirar(p.mochila, k, n); } }
    this.fundirCobreNpc(E, custo.barra_cobre || 0);
    if (contar(b, 'barra_ferro') < (custo.barra_ferro || 0)) this.fundirBauNpc?.(E, C); // e o ferro (antes só o cobre: o minério ficava no baú e o carrinho nunca saía)
    // o material vale do baú e da mochila do líder (André 2026-12-02: o Dário com a bolsa cheia esperando o carrinho); tira
    // primeiro da mochila, assim abre espaço para o carrinho mesmo com a bolsa cheia
    if (Object.entries(custo).some(([k, q]) => contar(b, k) + contar(p.mochila, k) < q)) return false;
    const de = Object.entries(custo).map(([k, q]) => [k, Math.min(q, contar(p.mochila, k))]);
    for (const [k, n] of de) if (n > 0) tirar(p.mochila, k, n);
    if (!guardar(p.mochila, { k: 'carrinho', n: 1 })) { for (const [k, n] of de) if (n > 0) guardar(p.mochila, { k, n }); return false; }
    for (const [k, n] of de) if (custo[k] - n > 0) tirar(b, k, custo[k] - n);
    this.logCar(E, 'O líder fez um carrinho de carga'); L.progSujo = true;
    return true;
  },
  // a fornalha do líder para o cobre (fundirBauNpc só faz ferro e aço): 3 minérios de cobre + 1 lenha de fogo = 1 barra
  fundirCobreNpc(E, quer) {
    const b = E.bau || [], falta = quer - contar(b, 'barra_cobre'); if (falta <= 0) return;
    const n = Math.min(falta, Math.floor(contar(b, 'minerio_cobre') / 3), contar(b, 'lenha'));
    if (n > 0) { tirar(b, 'minerio_cobre', n * 3); tirar(b, 'lenha', n); guardar(b, { k: 'barra_cobre', n }); }
  },
  // melhora o carrinho como o jogador (VEICULOS.carrinho.melhorar): material do Baú do Clã e ouro do líder acima da reserva
  melhorarCarrinhoNpc(E, L, reserva, C = null) {
    const c = L.prog.carrinho; if (!c || c.quebrado) return false;
    const lv = (c.lv | 0) || 1, custo = VEICULOS.carrinho.melhorar[lv + 1]; if (!custo) return false; // carrinho novo é Nv 1 (como o do jogador, kit.js); antes lia melhorar[1] = nada e nunca melhorava
    const b = E.bau || []; this.fundirCobreNpc(E, custo.barra_cobre || 0);
    if (contar(b, 'barra_ferro') < (custo.barra_ferro || 0)) this.fundirBauNpc?.(E, C);
    // o ouro: a bolsa do líder (menos a reserva) e o que o cofre tem acima da reserva do clã (2026-12-02, simulação: 300k no
    // cofre e o carrinho parado no Nv 1 porque só olhava a bolsa dele)
    const sobraCofre = C ? Math.max(0, (E.cofre | 0) - (this.alvoCofreNpc?.(C, E) | 0)) : 0;
    if (Object.entries(custo).some(([k, q]) => (k === 'ouro' ? Math.max(0, (L.prog.ouro | 0) - reserva) + sobraCofre : contar(b, k)) < q)) return false;
    for (const [k, q] of Object.entries(custo)) if (k !== 'ouro') tirar(b, k, q); else { const doCofre = Math.min(sobraCofre, q); E.cofre = (E.cofre | 0) - doCofre; L.prog.ouro -= q - doCofre; }
    c.lv = lv + 1; L.progSujo = true; this.logCar(E, `O líder melhorou o carrinho para o Nv ${c.lv}`);
    return true;
  },
  // galões para a viagem (FERRAMENTAS_FAZENDA.galao: 2 carvões + 1 tecido; o carvão sai da lenha, 2 por 1, como na fornalha)
  galoesNpc(E, L, metros) {
    const c = L.prog.carrinho, C = VEICULOS.carrinho, max = C.galao * C.tanque;
    const total = Math.min(C.tanque, Math.ceil((metros * CARAVANA.folgaComb - (c?.comb || 0)) / C.galao)), quer = total - contar(L.prog.mochila, 'galao');
    E.galQuer = Math.max(0, total); // o que esta rota pede: o tecido e a lenha das ordens seguem isso (regra-bot.js galoesQuerBot)
    if (quer <= 0) return true;
    const b = E.bau || [], R = FERRAMENTAS_FAZENDA.galao.custo;
    const faltaCarvao = quer * R.carvao - contar(b, 'carvao');
    const guardaL = this.lenhaGuardaGalaoNpc(E);
    if (faltaCarvao > 0) { const n = Math.min(faltaCarvao, Math.floor(Math.max(0, contar(b, 'lenha') - guardaL) / 2)); if (n > 0) { tirar(b, 'lenha', n * 2); guardar(b, { k: 'carvao', n }); } }
    // o tecido sai do Baú do Clã e, se faltar, da mochila do líder (o tecido cai de Imp e de chefe: quem caça é ele)
    const mo = L.prog.mochila, n = Math.min(quer, Math.floor(contar(b, 'carvao') / R.carvao), Math.floor((contar(b, 'tecido') + contar(mo, 'tecido')) / R.tecido));
    if (n > 0 && guardar(mo, { k: 'galao', n })) { tirar(b, 'carvao', n * R.carvao); const tb = Math.min(n * R.tecido, contar(b, 'tecido')); if (tb) tirar(b, 'tecido', tb); if (n * R.tecido > tb) tirar(mo, 'tecido', n * R.tecido - tb); }
    return contar(L.prog.mochila, 'galao') * C.galao + (c?.comb || 0) >= Math.min(max, metros);
  },
  // a lenha do nível do clã (clã rico, regra-bot.js CLA_RICO) e a da base não viram carvão de galão
  lenhaGuardaGalaoNpc(E) {
    const Cg = CLAS_NPC.find((o) => this.clasNpc?.[o.id] === E), sobraG = Cg ? Math.max(0, (E.cofre | 0) - (this.alvoCofreNpc?.(Cg, E) | 0)) : 0;
    return (guardaNivelClaBot(sobraG, E.nv || 1).lenha | 0) + (this.lenhaGuardaNpc?.(Cg, E) || 0);
  },
  // quantos metros o líder anda com o que já tem (tanque + galões na mochila + os que dá para fazer agora com o baú), sem gastar nada
  alcanceCarroNpc(E, L) {
    const C = VEICULOS.carrinho, R = FERRAMENTAS_FAZENDA.galao.custo, b = E.bau || [], mo = L.prog.mochila;
    const carvao = contar(b, 'carvao') + Math.floor(Math.max(0, contar(b, 'lenha') - this.lenhaGuardaGalaoNpc(E)) / 2);
    const faz = Math.min(Math.floor(carvao / R.carvao), Math.floor((contar(b, 'tecido') + contar(mo, 'tecido')) / R.tecido));
    return (L.prog.carrinho?.comb || 0) + Math.min(C.tanque, contar(mo, 'galao') + faz) * C.galao;
  },
  // o material dos packs que o líder quer fazer (prioridade das ordens de farmar, shared/cla.js ordensLiderNpc): o pack que
  // os recrutas sabem farmar (CARAVANA.farmar) que paga mais na terra dele, o bastante para CARAVANA.viagensMat viagens
  // cheias, mais o carrinho (sem ele) e os galões. { recurso: quanto falta (0..1) }
  faltaPackNpc(C, E, L) {
    const r = {}, b = E.bau || [], p = L?.prog, k = this.packAlvoNpc(L); if (!CARAVANA.ligado || !p || !Number.isFinite(L.x)) return r;
    const somar = (it, q) => { const rec = CARAVANA.recurso[it] || it, f = Math.max(0, 1 - this.temMatCaravana(E, L, it) / q); if (f > 0) r[rec] = Math.max(r[rec] || 0, f); }; // baú + mochila do líder (o que ele mesmo caçou)
    for (const [it, q] of Object.entries(this.guardaPackNpc(C, E, L))) if (it !== 'carvao' && it !== 'tecido') somar(it, q);
    // carvão dos galões (o que a última rota pediu, regra-bot.js) MAIS a lenha da base: o carvão só sai da lenha acima da reserva da
    // base (lenhaGuardaGalaoNpc); antes só contava a dos galões e, com o baú parado na reserva (servidor 2026-12-09: 9 clãs com 220 de lenha
    // e 0 de carvão), ninguém farmava lenha e a caravana ficava em "sem combustível" para sempre
    somar('lenha', lenhaGalaoBot(E) + (this.lenhaGuardaNpc?.(C, E) | 0));
    return r;
  },
  // o material do carrinho que falta (sem carrinho: fazer um; com ele: o próximo upgrade, VEICULOS.carrinho.melhorar) como
  // recurso de ordem -> fração que falta (André 2026-12-01: "tem que fazer eles criarem carrinho e upgrade"; pack 1 por 1 não rende)
  faltaCarroNpc(C, E, L) {
    const r = {}, b = E.bau || [], p = L?.prog; if (!CARAVANA.ligado || !p) return r;
    const tem = p.carrinho || contar(p.mochila || [], 'carrinho') > 0;
    const custo = !tem ? FERRAMENTAS_FAZENDA.carrinho.custo : VEICULOS.carrinho.melhorar[((p.carrinho?.lv | 0) || 1) + 1];
    // a barra sai do minério na fornalha do líder (fundirBauNpc, fundirCobreNpc): o minério que já está no baú conta, e o que
    // falta vira lenha (carvão e fogo). Antes só a barra contava: os recrutas mineravam ferro sem parar (180 minérios no baú,
    // simulação de 2026-12-02), a lenha nunca era pedida e o carrinho nunca saía
    const F = FORNALHA, barras = { barra_ferro: ['minerio_ferro', (n) => Math.ceil((n * F.receitas.minerio_ferro.dur) / F.combustivel.carvao) * F.receitas.lenha.usa], barra_cobre: ['minerio_cobre', (n) => n] };
    let lenha = (custo || {}).lenha | 0;
    for (const [it, q] of Object.entries(custo || {})) {
      if (it === 'ouro' || it === 'lenha') continue;
      const B = barras[it], tem = contar(b, it), t = tem + (B ? Math.floor(contar(b, B[0]) / 3) : 0), rec = CARAVANA.recurso[it] || it, f = Math.max(0, 1 - t / q);
      if (f > 0) r[rec] = Math.max(r[rec] || 0, f);
      if (B && tem < q) lenha += B[1](q - tem);
    }
    if (lenha > 0) { lenha += this.lenhaGuardaNpc?.(C, E) || 0; const f = Math.max(0, 1 - contar(b, 'lenha') / lenha); if (f > 0) r.lenha = Math.max(r.lenha || 0, f); }
    // com carrinho: o tecido dos galões da caravana (André 2026-12-02: "coloca farm de tecido também, que aí o líder pode
    // solicitar"). Cai de Imp, chefe e Warrok; com a moral baixa cai menos, como a XP
    if (tem && CARAVANA.tecidoGalao) { const t = contar(b, 'tecido') + contar(p.mochila || [], 'tecido'), f = Math.max(0, 1 - t / tecidoGalaoBot(E)); if (f > 0) r.tecido = Math.max(r.tecido || 0, f); }
    return r;
  },
  // o pack que os recrutas sabem farmar (CARAVANA.farmar) que paga mais na terra do líder (null: nenhum)
  packAlvoNpc(L) {
    // genérico (André 2026-12-02: "ele seja inteligente... se tiver com a taxa muito baixa, ele faça o pack em outro lugar"):
    // todo pack dos mercadores do lado dele cujo material inteiro dá para mandar buscar (coleta, caça ou barra da fornalha),
    // pelo preço de AGORA no melhor destino (mercadoK: cai conforme ele vende lá) por trabalho de juntar o material (esforcoMat). Quando o preço
    // de um cai, outro passa na frente sozinho. Antes era só lenha/pedra/couro (CARAVANA.farmar) pelo preço cheio
    if (!L || !Number.isFinite(L.x)) return null;
    const raca = this.racaDe?.(L) || 'chama', ms = this.mercadoresPack().filter((m) => doLado(m, raca)), t0 = terraId(L.x, L.z); // só o lado da raça (rotaCaravana)
    const dp = L.prog, agora = Date.now(), bonus = bonusTitulo(dp).venda || 0;
    let k = null, kv = 0;
    for (const A of ms) {
      if (terraId(A.x, A.z) !== t0) continue;
      const custo = custoPack(A.merch, dp.prof?.mer), un = Object.entries(custo).reduce((s, [it, q]) => s + q * esforcoMat(it), 0);
      if (!un || !Object.keys(custo).every(materialDeOrdem)) continue;
      for (const B of ms) if (B !== A && terraId(B.x, B.z) === t0 && dist(A, B) >= PACK_REGRAS.perto) {
        const pk = { k: A.merch, ox: A.x, oz: A.z }, v = precoPack(pk, B, dp.prof?.mer, bonus) * mercadoKPack(dp, B, pk, agora) / un;
        if (v > kv) { kv = v; k = A.merch; }
      }
    }
    return k;
  },
  // o que o baú guarda para os packs (exigirRecursosNpc não vende): o custo de CARAVANA.viagensMat viagens cheias do pack
  // que ele faz (packAlvoNpc), o carrinho (sem ele) e os galões; o resto vende
  guardaPackNpc(C, E, L) {
    const fica = {}, p = L?.prog, k = this.packAlvoNpc(L); if (!CARAVANA.ligado || !p) return fica;
    const cap = p.carrinho ? capacidadeCarrinho(p.carrinho) : VEICULOS.carrinho.capacidade, quer = cap * CARAVANA.viagensMat;
    const max = (it, q) => { fica[it] = Math.max(fica[it] || 0, q); };
    if (k) for (const [it, q] of Object.entries(custoPack(k, p.prof?.mer))) max(it, q * quer);
    // os outros packs do lado dele: uma carga do carrinho cada (quando o preço do alvo cai e ele troca de pack, o material
    // que já juntou do outro não vai para a loja)
    const raca = this.racaDe?.(L) || 'chama';
    for (const m of this.mercadoresPack()) if (doLado(m, raca) && m.merch !== k && Object.keys(custoPack(m.merch, p.prof?.mer)).every(materialDeOrdem)) for (const [it, q] of Object.entries(custoPack(m.merch, p.prof?.mer))) max(it, q * cap);
    const car = !p.carrinho && contar(p.mochila || [], 'carrinho') < 1 ? FERRAMENTAS_FAZENDA.carrinho.custo : (VEICULOS.carrinho.melhorar[((p.carrinho?.lv | 0) || 1) + 1] || {}); // o carrinho ou o próximo upgrade
    for (const [it, q] of Object.entries(car)) if (it !== 'ouro') max(it, q);
    // e o minério das barras, que a fornalha do líder funde no baú (fundirCobreNpc, fundirBauNpc): antes só a barra ficava e
    // o minério de cobre que os recrutas traziam ia para a venda (servidor 2026-12-02: Dário com 0 de cobre, sem carrinho)
    if (car.barra_cobre) max('minerio_cobre', car.barra_cobre * 3);
    if (car.barra_ferro) max('minerio_ferro', car.barra_ferro * 3);
    max('carvao', 20); max('tecido', 10);
    max('lenha', (this.lenhaGuardaNpc?.(C, E) | 0) + lenhaGalaoBot(E)); // a lenha da base e a dos galões não vão para a venda (senão o baú nunca passa da reserva e o carvão não sai)
    return fica;
  },
  // ---------- a caravana do clã: começa, acompanha e termina (passoClasNpc) ----------
  caravanaClaNpc(C, E, L, ctxs) {
    if (!CARAVANA.ligado || !L) return false;
    const t = this.tempo, K = E.car;
    if (K) { // acompanhando
      // nada mais para levar (roubado no caminho) ou o líder perdeu a caravana (caiu e voltou): termina já
      const resta = (L.prog.carrinho?.packs || []).length + this.packsCaravana(K.id).length + (L.prog.pack ? 1 : 0)
        + this.amigosIa.filter((x) => x.amiga?.ia?.caravana?.C === C.id && x.amiga.prog.pack).length;
      // escolta da missão com o carrinho quebrado (os packs caíram do lado): espera o conserto do jogador (reputacao.js,
      // REPUTACAO.escolta.conserto); antes acabava na hora e o Consertar não servia para nada (André 2026-12-09)
      if ((K.fase === 'ir' || K.fase === 'entregar') && !resta && !(K.missao && L.prog.carrinho?.quebrado && !L.morto)) { K.fase = 'fim'; K.ok = K.entregues >= K.feitos; }
      if (!L.ia?.caravana && K.fase !== 'fim') { K.fase = 'fim'; K.ok = false; }
      // empacou já do lado do mercador de entrega (2026-12-09, escolta em Aurora: o carrinho parava a 10 m do Ônix, a vaga dele
      // fica atrás da parede, e a caravana inteira contava como perdida): com pack no carrinho parado, descarrega a pé dali
      { const B = K.empacou && K.fase === 'fim' && !L.morto && this.pontoCaravana(K.B), cq = L.prog.carrinho;
        if (B && dist(B, L) < 25 && cq?.chao && !cq.quebrado && (cq.packs || []).length) { K.fase = 'entregar'; K.empacou = false; K.ok = undefined; K.anda = null; } }
      // 2026-12-14 (robôs de cenário na cópia do mundo real, Renata no Ônix): dirigindo a menos de 25 m do mercador de entrega,
      // a vaga ficava atrás da parede e ele empacava 4 vezes (3 min parado) antes de descarregar a pé. Na 1ª vez que empaca ali
      // já desce e entrega (o mesmo descarregar a pé de cima)
      { const B = K.fase === 'ir' && L.veiculo === 'carrinho' && (K.anda?.n | 0) >= 1 && !L.morto && this.pontoCaravana(K.B), cq = L.prog.carrinho;
        if (B && dist(B, L) < 25 && cq && !cq.quebrado && (cq.packs || []).length) { this.pararAmiga?.(L); this.veiculo(L.id, { acao: 'descer' }); if (L.veiculo !== 'carrinho') { K.fase = 'entregar'; K.anda = null; } } }
      // 2026-12-09 (simulador, carrinho quebrado no PvP do lado do mercador de entrega): o líder via o carrinho vazio (os packs
      // caíram) e fechava a caravana como "entregue" sem pack nenhum; a missão falhava com "você não estava junto", mesmo com o
      // jogador ali consertando. Escolta da missão com o jogador ainda nela: espera o conserto (reputacao.js dá o aviso e o prazo)
      const qbMissao = K.missao && L.prog.carrinho?.quebrado && !L.morto && this.escoltaVivaRep?.(K);
      if (K.missao && !L.morto && (qbMissao || ((L.prog.carrinho?.packs || []).length && this.escoltaVivaRep?.(K))) && K.fase === 'fim' && K.ok !== false && !(K.entregues | 0)) { K.fase = 'entregar'; K.ok = undefined; }
      const fim = K.fase === 'fim' || t > K.ate || L.morto || (!qbMissao && L.prog.carrinho?.quebrado && !(L.prog.carrinho.packs || []).length && K.fase !== 'fazer' && K.fase !== 'ir' && K.fase !== 'carro');
      if (fim) this.fimCaravanaNpc(C, E, L, K.fase === 'fim' && K.ok !== false);
      return false; // fimCaravanaNpc já salva
    }
    if (t < (E.carT || 0)) return false;
    E.carT = t + CARAVANA.cada;
    const nao = (m) => { E.carNao = m; return false; }; // diagnóstico (retratoClasNpc): por que a caravana não saiu
    if (L.time || L.ia?.voltaBase || L.ia?.packRoubo || L.morto || L.prog.pack) return nao('líder ocupado');
    if (!this.carrinhoLiderNpc(E, L, C)) return nao('sem carrinho');
    const c = L.prog.carrinho;
    if (c?.quebrado) { // conserta como o jogador (VEICULOS.carrinho.consertoQuebrado)
      const R = VEICULOS.carrinho.consertoQuebrado, b = E.bau || [];
      if (Object.entries(R).some(([k, q]) => contar(b, k) < q)) return nao('carrinho quebrado sem material');
      for (const [k, q] of Object.entries(R)) tirar(b, k, q); c.quebrado = false; c.vida = VEICULOS.carrinho.vida;
    }
    if (c?.chao && dist(c.chao, L) > 60) { // ficou largado longe (o líder caiu): volta para a mochila, os packs ficam no chão
      (c.packs || []).forEach((pk, i) => this.packNoChao(pk, c.chao.x + i, c.chao.z + 0.8)); c.packs = []; c.chao = null;
      if (contar(L.prog.mochila, 'carrinho') < 1) guardar(L.prog.mochila, { k: 'carrinho', n: 1 });
    }
    // tem material, carrinho e rota: chama os recrutas ("Proteger o líder", André 2026-12-01: "é pra usar qd for fazer pack")
    // quando não há CARAVANA.min perto. Antes só contava quem já estava a até CARAVANA.chama m e, com todos farmando longe,
    // a caravana nunca saía no servidor
    const podem = ctxs.filter((x) => x.amiga && !x.amiga.morto && x.AMIGA.id !== C.lider && (E.m || []).some((m) => m.id === x.AMIGA.id) && !x.amiga.time && !x.amiga.ia?.packRoubo);
    const livres = podem.filter((x) => dist(x.amiga, L) < CARAVANA.chama);
    // André 2026-12-01: "na caravana ele deve chamar todos os seus recrutas" (como o jogador com Proteger o líder): chama
    // todos e espera todos chegarem; se a chamada vence (CARAVANA.chamaS) com pelo menos CARAVANA.min perto, sai com eles
    const venceu = E.carChama > 0 && E.carChama <= t;
    // André 2026-12-03: "a partir do momento que tem o recruta, ele sempre vai chamar todos os recrutas que ele tiver... mas se
    // não tiver, ele vai sozinho": com recruta, chama todos e só sai com pelo menos 1 do lado (CARAVANA.min ou 1); sem, sai sozinho
    const minGrupo = podem.length ? Math.max(1, CARAVANA.min) : 0;
    if (livres.length < podem.length && !(venceu && livres.length >= minGrupo)) {
      const R0 = this.rotaCaravana(C, E, L, L.prog.nivel | 0, c ? capacidadeCarrinho(c) : VEICULOS.carrinho.capacidade, false, this.alcanceCarroNpc(E, L)); if (!R0) return nao('sem rota/material de pack');
      // sem combustível não chama ninguém (2026-12-02, simulação: chamava, todos chegavam, faltava galão e os recrutas
      // ficavam o dia inteiro em "Proteger o líder" do lado dele esperando uma caravana que não saía)
      if (!this.galoesNpc(E, L, (dist(L, R0.A) + dist(R0.A, R0.B)) * 1.4)) return nao('sem combustível');
      if (podem.length < minGrupo) return nao(`só ${podem.length} recruta(s) livre(s)`);
      if (!(E.carChama > t)) { E.ordensT = 0; E.carChama = t + (CARAVANA.chamaS || 600); } // as ordens saem já (passoClasNpc), não no próximo ciclo
      E.carT = t + 30; // confere de novo logo, quando eles chegarem
      return nao(`chamando ${podem.length} recrutas (${livres.length} perto)`);
    }
    E.carChama = 0;
    const grupo = livres.sort((a, b) => (b.amiga.prog.nivel | 0) - (a.amiga.prog.nivel | 0)); // todos os que vieram (André 2026-12-01)
    const nvGrupo = Math.round([L, ...grupo.map((x) => x.amiga)].reduce((s, a) => s + (a.prog.nivel | 0), 0) / (grupo.length + 1));
    const cap = c ? capacidadeCarrinho(c) : VEICULOS.carrinho.capacidade;
    const vigor = Math.floor(vigorAgora(L.prog.vigor) / Math.max(1, vigorPack(L.prog)));
    if (vigor < 1) return nao('líder sem vigor');
    // André 2026-12-02 (o Kael saiu com 1 pack num carrinho de 2): enche o carrinho e as costas do PRÓPRIO líder (dirige com o
    // pack nas costas, como o jogador); os recrutas vão sem pack, livres para proteger o carrinho
    const R = this.rotaCaravana(C, E, L, nvGrupo, Math.min(cap + 1, vigor), false, this.alcanceCarroNpc(E, L)); if (!R) return nao('sem rota/material de pack');
    if (!this.galoesNpc(E, L, (dist(L, R.A) + dist(R.A, R.B)) * 1.4)) return nao('sem combustível');
    E.carNao = null;
    // o material de R.n packs vai do Baú do Clã para a mochila do líder (ele leva para o mercador)
    if (!R.cid) for (const [k, q] of Object.entries(custoPack(R.k, L.prog.prof?.mer))) { // a Carga da cidade sai do armazém dela (fazerCargaCaravana)
      const n = q * R.n - contar(L.prog.mochila, k); if (n <= 0) continue;
      const tira = Math.min(n, contar(E.bau || [], k)); if (tira > 0 && guardar(L.prog.mochila, { k, n: tira })) tirar(E.bau, k, tira);
    }
    // 2026-12-14 (robôs de cenário na cópia do mundo real): packs que sobraram no carrinho de uma caravana anterior contam como
    // feitos; antes o carrinho já "cheio" com eles fazia a caravana nova acabar na hora sem pack nenhum ("A caravana se perdeu")
    const velhos = (L.prog.carrinho?.packs || []).length;
    E.ultCar = R.cid ? 'cid' : 'pack'; // a próxima caravana alterna (rotaCaravana)
    E.car = { id: 'c' + Math.round(t), fase: 'carro', A: R.A.id, B: R.B.id, k: R.k, n: R.n, feitos: velhos, entregues: 0, ouro: 0, t0: t, ate: t + CARAVANA.dura,
      membros: grupo.map((x) => x.AMIGA.id) };
    for (const x of grupo) { const a = x.amiga; if (a.coleta) this.pararColeta(a, null); if (a.pesca) this.pararPesca(a, null); a.ia.caravana = { C: C.id, i: grupo.indexOf(x) }; a.ia.av = null; a.ia.viagem = null; }
    L.ia.caravana = { C: C.id, lider: true }; L.ia.av = null; L.ia.viagem = null; L.progSujo = true;
    this.contaRota(E, R.A.id + '>' + R.B.id, { ini: 1 });
    this.logCar(E, `Caravana: ${PACKS[R.k].nome} de ${R.A.nome.split(',')[0]} para ${R.B.nome.split(',')[0]} (${R.n})`);
    return true;
  },
  // ESCOLTA DA MISSÃO (André 2026-12-05, opção A: "quando eu aceitar a missão, eles param o que estão fazendo e vão fazer
  // pack... e eu tenho que proteger"): o jogador aceitou a Escolta de um clã aliado (shared/reputacao.js). O líder larga o que
  // faz e sai com a caravana já: sem esperar a hora (carT), os recrutas que estão perto vão junto (sem chamar os longe) e o
  // clã banca o que faltar (carrinho, material dos packs e galões aparecem de graça). O ouro da entrega vai para o cofre do
  // clã, como numa caravana normal. Vale igual para todo líder de clã: é parte do "cuidar do clã" (diplomacia).
  // true = a caravana está na estrada (ou já estava)
  caravanaMissaoNpc(C, E, L, ctxs, pj) {
    if (!CARAVANA.ligado || !L || L.morto || !E) return false;
    if (E.car && E.car.fase !== 'fim' && E.car.missao) return true;
    if (L.corrida || this.naDungeon?.(L)) return false;
    // André 2026-12-09 ("ficou todo mundo parado em frente ao mercador... daqui a pouco falhou"): o clã já estava numa caravana
    // comum quando a escolta foi aceita, e a missão pegava ESSA caravana (sem esperar o jogador, sem o clã bancar, com o líder
    // longe dirigindo para outro mercador). Agora ele larga a comum (os packs voltam a ser material no baú, reputacao.js
    // largarCaravanaRep) e monta a da missão, como na Caçada e na Dungeon
    if (E.car && E.car.fase !== 'fim') this.largarCaravanaRep?.(C, L);
    if (E.car && E.car.fase !== 'fim') return false; // o líder está numa dungeon: sai de lá antes de montar a caravana
    const t = this.tempo, p = L.prog, mo = p.mochila;
    if (!this.carrinhoLiderNpc(E, L, C) && !guardar(mo, { k: 'carrinho', n: 1 })) return false; // o clã empresta o carrinho
    // André 2026-12-06 ("o carrinho já devia estar com a vida baixa... na primeira onda... se desmontou e a missão falhou"):
    // a caravana da missão sai sempre com o carrinho consertado (vida cheia), em todo clã
    const c = L.prog.carrinho; if (c) { c.quebrado = false; c.vida = VEICULOS.carrinho.vida; c.vm = VEICULOS.carrinho.vida; }
    if (c?.chao && dist(c.chao, L) > 60) { (c.packs || []).forEach((pk, i) => this.packNoChao(pk, c.chao.x + i, c.chao.z + 0.8)); c.packs = []; c.chao = null; if (contar(mo, 'carrinho') < 1) guardar(mo, { k: 'carrinho', n: 1 }); }
    const grupo = ctxs.filter((x) => x.amiga && !x.amiga.morto && (E.m || []).some((m) => m.id === x.AMIGA.id) && !x.amiga.time && !x.amiga.ia?.packRoubo && !x.amiga.corrida && !x.amiga.caverna); // missão (André 2026-12-07: "tem que ir todos"): os recrutas do clã vão de qualquer lugar (o teleporte leva todos ao mercador)
    const nv = p.nivel | 0, cap = (c ? capacidadeCarrinho(c) : VEICULOS.carrinho.capacidade) + 1;
    // André 2026-12-07 ("estão fazendo pack numa área que ainda não foi desbloqueada pra mim, tô preso na névoa"): na missão de
    // escolta, os packs, a entrega e o caminho entre eles ficam só onde a névoa já abriu para o jogador que escolta (pj)
    const aberto = (P) => !pj || !zonaFechadaEm(pj, P.x, P.z);
    const linhaAberta = (a, b) => { for (let i = 0; i <= 12; i++) if (!aberto({ x: a.x + (b.x - a.x) * i / 12, z: a.z + (b.z - a.z) * i / 12 })) return false; return true; };
    // André 2026-12-07 (opção C): abaixo do REPUTACAO.escolta.pvpNv a névoa do jogador já deixa a rota só do lado de cá
    // (aberto/linhaAberta); dali em diante a rota que sai da área inicial passa pela zona de guerra (os Geada são o perigo): K.pvp.
    // Sem emboscada de monstro em nenhuma (André 2026-12-09, remoção aprovada). Sem filtro de lado (regra-unica-bots.mjs)
    const inicial = (a, b) => { for (let i = 0; i <= 12; i++) if (!naZonaInicial(a.x + (b.x - a.x) * i / 12, a.z + (b.z - a.z) * i / 12)) return false; return true; };
    const pvpOk = !!pj && (pj.nivel | 0) >= (REPUTACAO.escolta.pvpNv || 0);
    // André 2026-12-09 ("o bot tá tentando atravessar o oceano de carrinho"): o carrinho só anda por terra. As duas pontas na
    // MESMA terra e com caminho por terra entre elas (planejarRota sem bloqueio de mar/outra terra). Antes, com a terra do líder
    // sem 2 mercadores abertos (ou o líder na água), a entrega era o mercador aberto mais perto de todos: Maré (Ilha) -> Dona Marta
    const porTerra = (a, b) => terraId(a.x, a.z) > 0 && terraId(a.x, a.z) === terraId(b.x, b.z) && !planejarRota(this.mapa, a, b).bloqueio;
    const vale = (a, b) => aberto(a) && aberto(b) && linhaAberta(a, b) && porTerra(a, b);
    let R = this.rotaCaravana(C, E, L, nv, cap, false, Infinity);
    if (R && !vale(R.A, R.B)) R = null;
    if (!R) { // sem material: o clã banca os packs da rota mais perto do líder (de preferência as duas pontas na terra dele)
      const ms = this.mercadoresPack().filter(aberto), t0 = terraId(L.x, L.z) || L.ia?.terraUlt || 0;
      const ordem = ms.slice().sort((a, b) => (terraId(a.x, a.z) !== t0) - (terraId(b.x, b.z) !== t0) || dist(a, L) - dist(b, L));
      for (const A of ordem) { // o mercador aberto mais perto do líder (da terra dele primeiro) que tem par por terra
        const B = ms.filter((m) => m !== A && dist(A, m) >= PACK_REGRAS.perto && vale(A, m)).sort((a, b) => dist(a, A) - dist(b, A))[0];
        if (B) { R = { A, B, k: A.merch, n: Math.max(1, cap - 1) }; break; }
      }
      if (!R) return false;
    }
    // o combustível antes (os galões gastam a lenha do baú em carvão); depois o material dos packs que faltar
    const metros = dist(R.A, R.B) * 1.4; // André 2026-12-05: até onde faz os packs ele vai a pé (sem gastar combustível)
    if (!this.galoesNpc(E, L, metros)) { const C2 = VEICULOS.carrinho; guardar(mo, { k: 'galao', n: Math.min(C2.tanque, Math.ceil(metros * CARAVANA.folgaComb / C2.galao)) }); }
    for (const [k, q] of Object.entries(custoPack(R.k, p.prof?.mer))) { const falta = q * R.n - contar(E.bau || [], k) - contar(mo, k); if (falta > 0) guardar((E.bau ||= []), { k, n: falta }); }
    for (const [k, q] of Object.entries(custoPack(R.k, p.prof?.mer))) {
      const n = q * R.n - contar(mo, k); if (n <= 0) continue;
      const tira = Math.min(n, contar(E.bau || [], k)); if (tira > 0 && guardar(mo, { k, n: tira })) tirar(E.bau, k, tira);
    }
    if (L.coleta) this.pararColeta(L, null); if (L.pesca) this.pararPesca(L, null);
    E.carNao = null; E.carChama = 0;
    // 2026-12-14 (robôs de cenário na cópia do mundo real): packs que sobraram no carrinho de uma caravana anterior contam como
    // feitos; antes o carrinho já "cheio" com eles fazia a caravana nova acabar na hora sem pack nenhum ("A caravana se perdeu")
    const velhos = (L.prog.carrinho?.packs || []).length;
    E.car = { id: 'c' + Math.round(t), fase: 'carro', A: R.A.id, B: R.B.id, k: R.k, n: R.n, feitos: velhos, entregues: 0, ouro: 0, t0: t, ate: t + REPUTACAO.escolta.chegar + REPUTACAO.escolta.estrada + 300, membros: grupo.map((x) => x.AMIGA.id), missao: 1, pvp: pvpOk && !inicial(R.A, R.B) ? 1 : 0 };
    for (const x of grupo) { const a = x.amiga; if (a.coleta) this.pararColeta(a, null); if (a.pesca) this.pararPesca(a, null); a.ia.caravana = { C: C.id, i: grupo.indexOf(x) }; a.ia.av = null; a.ia.viagem = null; }
    L.ia.caravana = { C: C.id, lider: true }; L.ia.av = null; L.ia.viagem = null; L.progSujo = true;
    this.contaRota(E, R.A.id + '>' + R.B.id, { ini: 1 });
    this.logCar(E, `Caravana da missão de escolta: ${PACKS[R.k].nome} de ${R.A.nome.split(',')[0]} para ${R.B.nome.split(',')[0]} (${R.n})`);
    return true;
  },
  fimCaravanaNpc(C, E, L, ok) {
    const K = E.car; if (!K) return;
    this.fimCaravanaRep?.(C, K, ok); // missão do dia de clã aliado: Escolta (shared/reputacao.js)
    const chave = K.A + '>' + K.B, R = ((E.rotas ||= {})[chave] ||= { r: [] });
    const c0 = L?.prog.carrinho, perdeu = !K.empacou && K.feitos > 0 && !(ok && K.entregues >= K.feitos);
    this.contaRota(E, chave, { feitos: K.feitos, ent: K.entregues, ouro: K.ouro, seg: Math.max(0, this.tempo - (K.t0 || this.tempo)), emp: K.empacou ? 1 : 0, rou: perdeu ? 1 : 0, qb: c0?.quebrado ? 1 : 0, mortes: L?.morto ? 1 : 0 });
    if (K.empacou) R.quente = Date.now() + CARAVANA.quenteH * 3600e3; // o carrinho empacou no caminho: evita essa rota por um tempo (antes tentava a mesma de novo)
    else if (K.feitos > 0) { // só conta a viagem que levou pack (sem pack feito não houve risco)
      R.r.push(ok && K.entregues >= K.feitos ? 1 : 0); if (R.r.length > CARAVANA.lembra) R.r.shift();
      if (R.r.filter((v) => !v).length >= CARAVANA.quente) { R.quente = Date.now() + CARAVANA.quenteH * 3600e3; R.r = []; }
    }
    E.car = null; E.carT = this.tempo + (ok ? 60 : CARAVANA.depoisRoubo); E.carChama = 0; E.ordensT = 0; // os recrutas voltam às ordens de sempre
    for (const x of this.amigosIa) if (x.amiga?.ia?.caravana?.C === C.id) { x.amiga.ia.caravana = null; x.amiga.ia.av = null; x.amiga.ia.viagem = null; if (x.amiga.bot && !x.amiga.morto) x.pararAmiga?.(x.amiga); }
    // o pack que sobrou nas costas do líder (caravana que acabou antes de entregar) fica no chão, como o do carrinho
    if (L?.prog.pack && !L.morto) { this.packNoChao(L.prog.pack, L.x + 1, L.z + 1); L.prog.pack = null; L.progSujo = true; }
    if (L) { // o carrinho volta para a mochila do líder (o que sobrou nele fica no chão)
      const c = L.prog.carrinho;
      if (L.veiculo === 'carrinho' && !L.morto) { c.chao = { x: L.x, z: L.z, ry: L.ry || 0 }; L.veiculo = null; }
      if (c?.chao && !c.quebrado && !L.morto && dist(c.chao, L) < 30) {
        (c.packs || []).forEach((pk, i) => this.packNoChao(pk, c.chao.x + (i % 2 ? 1 : -1) * 1.2, c.chao.z + 0.8));
        c.packs = []; c.chao = null; if (contar(L.prog.mochila, 'carrinho') < 1) guardar(L.prog.mochila, { k: 'carrinho', n: 1 });
      }
      L.progSujo = true;
    }
    this.logCar(E, K.empacou ? `Caravana empacou no caminho (${K.entregues}/${K.feitos} entregues)` : ok ? `Caravana voltou: ${K.entregues} pack(s), +${K.ouro} de ouro no cofre` : `Caravana perdida (${K.entregues}/${K.feitos} entregues)`, K.ouro || 0);
    this.salvarClasNpc?.();
  },
  // André 2026-12-09 (opção 1, só medir): contador por rota (E.rs[A>B]) de viagens, packs, roubos, empacadas, carrinho quebrado, mortes
  // do líder, ouro e tempo; sai no diagnóstico (retratoClasNpc) com a zona das pontas (S/C/I/A). Não muda nenhuma decisão do bot
  contaRota(E, chave, o) {
    const R = ((E.rs ||= {})[chave] ||= { ini: 0, feitos: 0, ent: 0, rou: 0, emp: 0, qb: 0, mortes: 0, ouro: 0, seg: 0 });
    for (const [k, v] of Object.entries(o)) R[k] = (R[k] || 0) + (v || 0);
  },
  // diagnóstico do "sem combustível": o que o líder tem para os galões e quantos metros a rota que ele escolheria pede
  combDiagNpc(C, E) {
    try {
      const L = this.liderNpc?.(C), p = L?.prog; if (!p) return null;
      const b = E.bau || [], mo = p.mochila || [], R0 = this.rotaCaravana(C, E, L, p.nivel | 0, 3, false, this.alcanceCarroNpc(E, L));
      return { livres: mo.filter((o) => !o).length, galoes: contar(mo, 'galao'), tanque: Math.round(p.carrinho?.comb || 0), carvao: contar(b, 'carvao'), lenha: contar(b, 'lenha'), tecidoBau: contar(b, 'tecido'), tecidoLider: contar(mo, 'tecido'), quer: E.galQuer | 0, alcance: Math.round(this.alcanceCarroNpc(E, L)),
        pede: R0 ? Math.round((Math.hypot(L.x - R0.A.x, L.z - R0.A.z) + Math.hypot(R0.A.x - R0.B.x, R0.A.z - R0.B.z)) * 1.4) : null, rota: R0 ? R0.A.id + '>' + R0.B.id : null, terra: terraId(L.x, L.z) };
    } catch { return null; }
  },
  statsRotasNpc(E) {
    const ms = this.mercadoresPack(), z = (id) => { const m = ms.find((n) => n.id === id); return m ? zonaPack(m.x, m.z) : '?'; };
    return Object.entries(E.rs || {}).map(([chave, R]) => { const [a, b] = chave.split('>'); return { rota: chave, zona: z(a) + z(b), ...R, ouro: Math.round(R.ouro), seg: Math.round(R.seg) }; });
  },
  logCar(E, txt, v = 0) { if (Array.isArray(E.log)) this.logCla(E, txt, v); },
  // caravana da missão de Escolta (shared/reputacao.js): o clã banca cada pack na hora de fazer. André 2026-12-06 ("cheguei
  // aqui... o bicho tá parado, não crafta pack nenhum, o tempo já tá correndo"): o material ia para a mochila do líder quando a
  // caravana saía, mas a rotina dele (guardar no baú, vender, coletar) tirava antes de ele chegar no mercador; sem material
  // (ou sem vigor) ele travava parado. Vale para a caravana da missão de qualquer clã, só ela
  bancarPackMissaoNpc(E, j, A) {
    const p = j.prog;
    for (const [k, q] of Object.entries(custoPack(A.merch, p.prof?.mer))) {
      let falta = q - contar(p.mochila, k); if (falta <= 0) continue;
      const doBau = Math.min(falta, contar(E?.bau || [], k)); if (doBau > 0 && guardar(p.mochila, { k, n: doBau })) { tirar(E.bau, k, doBau); falta -= doBau; }
      if (falta > 0) guardar(p.mochila, { k, n: falta });
    }
    if (vigorAgora(p.vigor) < vigorPack(p)) p.vigor = { v: vigorPack(p), t: Date.now(), m: p.vigor?.m };
  },
  claCaravana(j) { const id = j.ia?.caravana?.C; return id ? { C: CLAS_NPC.find((o) => o.id === id), E: this.clasNpc?.[id] } : null; },
  // ---------- o passo do líder (contexto do bot; antes da guerra: dirigindo, ele não larga o volante para brigar) ----------
  caravanaAmiga(j, dt) {
    const Q = this.claCaravana(j); if (!Q?.E?.car) { if (j.ia?.caravana) j.ia.caravana = null; return false; }
    return j.ia.caravana.lider ? this.caravanaLiderAmiga(j, Q.C, Q.E, dt) : this.caravanaRecrutaAmiga(j, Q.C, Q.E, dt);
  },
  caravanaLiderAmiga(j, C, E, dt) {
    const K = E.car, c = j.prog.carrinho, A = this.pontoCaravana(K.A), B = this.pontoCaravana(K.B); // mercador ou cidade
    if (!A || !B || j.trava > 0) { this.pararAmiga(j); return true; }
    const vc = (m) => this.veiculo(j.id, m);
    // a escolta ficou para trás: espera (CARAVANA.espera m)
    const membros = this.amigosIa.filter((x) => x.amiga?.ia?.caravana?.C === C.id && !x.amiga.ia.caravana.lider && !x.amiga.morto).map((x) => x.amiga);
    const longe = membros.length && membros.every((a) => dist(a, j) > CARAVANA.espera);
    const dirigir = (alvo, perto) => { // true = chegou (desce do carrinho com ele estacionado ali)
      if (j.veiculo !== 'carrinho') { // sobe: o carrinho no chão, abastece e entra
        if (!c?.chao) { if (contar(j.prog.mochila, 'carrinho') < 1) { K.fase = 'fim'; K.ok = false; return false; } vc({ acao: 'colocar', k: 'carrinho' }); return false; }
        if (dist(c.chao, j) > VEICULOS.carrinho.perto) { this.irDireto(j, c.chao.x, c.chao.z, true); return false; }
        if (contar(j.prog.mochila, 'galao') > 0 && c.comb < VEICULOS.carrinho.galao * VEICULOS.carrinho.tanque - VEICULOS.carrinho.galao) vc({ acao: 'abastecer', n: VEICULOS.carrinho.tanque });
        vc({ acao: 'subir', k: 'carrinho' }); return false;
      }
      if (dist(alvo, j) <= perto) { this.pararAmiga(j); vc({ acao: 'descer' }); K.anda = null; return j.veiculo !== 'carrinho'; }
      // a escolta ficou para trás: espera até CARAVANA.esperaMax s; depois segue (quem ficou alcança andando)
      if (longe && c.comb > 0) { K.espT ||= this.tempo; if (this.tempo - K.espT < CARAVANA.esperaMax) { this.pararAmiga(j); return false; } } else K.espT = 0;
      if (c.comb < VEICULOS.carrinho.galao && contar(j.prog.mochila, 'galao') > 0) vc({ acao: 'abastecer', n: VEICULOS.carrinho.tanque }); // abastece andando
      if (c.comb <= 0) { // acabou o combustível: desce; com pack no carrinho, os recrutas levam nas costas até o mercador
        this.pararAmiga(j); vc({ acao: 'descer' });
        if (K.fase === 'ir' && (c.packs || []).length) K.fase = 'entregar'; else { K.fase = 'fim'; K.ok = false; K.empacou = true; }
        return false;
      }
      // empacou (preso no relevo, rota ruim): sem chegar CARAVANA.empaca.m m mais perto em CARAVANA.empaca.s s, refaz o caminho;
      // na CARAVANA.empaca.vezes-ésima vez, desiste (os packs ficam no chão do lado dele; a rota não conta como roubada)
      // andar também conta (servidor 2026-12-02: a caravana do Kael "empacou" antes do 1º pack; na simulação o caminho
      // contorna lago e morro, a distância até o mercador cresce por minutos e contava como preso): preso é ficar parado
      const d = dist(alvo, j), A2 = (K.anda ||= { d, t: this.tempo, n: 0, x: j.x, z: j.z });
      if (d < A2.d - CARAVANA.empaca.m || Math.hypot(j.x - (A2.x ?? j.x), j.z - (A2.z ?? j.z)) > CARAVANA.empaca.m * 3) { A2.d = Math.min(A2.d, d); A2.t = this.tempo; A2.x = j.x; A2.z = j.z; }
      else if (this.tempo - A2.t > CARAVANA.empaca.s) {
        A2.t = this.tempo; A2.d = d; A2.x = j.x; A2.z = j.z; j.ia.av = null; j.ia.viagem = null;
        if (++A2.n >= CARAVANA.empaca.vezes) { this.pararAmiga(j); vc({ acao: 'descer' }); K.fase = 'fim'; K.ok = false; K.empacou = true; return false; }
      }
      if (dist(alvo, j) > 30) this.irLongeAmiga(j, alvo.x, alvo.z, dt); else this.irDireto(j, alvo.x, alvo.z, false);
      return false;
    };
    // a vaga do carrinho perto do mercador (atrás dele, longe da água): o carrinho para a até 6 m
    // o do cais (n.cais) tem o armazém atrás e dos lados (ARMAZEM_CAIS): a vaga é na frente, de viés, fora do caminho do cais
    // (2026-12-05: atrás dele o carrinho parava colado na parede do fundo e os recrutas batiam nela, 195 teleportes em Aurora)
    const vaga = (n) => { for (const a of n.cais ? [Math.PI / 3, -Math.PI / 3, 0, Math.PI / 2, -Math.PI / 2] : [Math.PI, 0, Math.PI / 2, -Math.PI / 2]) { const x = n.x + Math.sin((n.ry || 0) + a) * 5, z = n.z + Math.cos((n.ry || 0) + a) * 5; if (fundoAgua(x, z) <= 0.05 && !this.caisEm?.(x, z, 2.4)) return { x, z }; } return n; }; // fora do cais (André 2026-12-16: carrinho não entra no píer)
    // missão de escolta (André 2026-12-05: "não faz sentido ele gastar gasolina para ir até onde vai fazer os packs"): vai a pé,
    // com o carrinho na mochila, e põe o carrinho no chão do lado do mercador
    if (K.fase === 'carro' && K.missao && j.veiculo !== 'carrinho') {
      const v = vaga(A), d = dist(v, j);
      if (d > 2.5) { if (d > 30) this.irLongeAmiga(j, v.x, v.z, dt); else this.irDireto(j, v.x, v.z, false); return true; }
      this.pararAmiga(j);
      if (!c?.chao) { if (contar(j.prog.mochila, 'carrinho') < 1) { K.fase = 'fim'; K.ok = false; return true; } vc({ acao: 'colocar', k: 'carrinho' }); }
      if (j.prog.carrinho?.chao) K.fase = 'fazer';
      return true;
    }
    if (K.fase === 'carro') { if (dirigir(vaga(A), 2.5)) K.fase = 'fazer'; return true; }
    if (K.fase === 'fazer') { // faz um pack por vez (a barrinha de criar), larga do lado e os recrutas põem no carrinho
      const nas = membros.filter((a) => a.prog.pack).length, cabe = capacidadeCarrinho(c), vaiNoCarro = (c.packs || []).length + this.packsCaravana(K.id).length + nas;
      // larga do lado para os recrutas porem no carrinho; com o carrinho cheio, o último fica nas costas dele (André 2026-12-02)
      // sem recruta na caravana (CARAVANA.min 0, André 2026-12-03): o líder mesmo põe o pack no carrinho, como o jogador
      if (!membros.length && j.prog.pack && (c.packs || []).length < cabe && c.chao) {
        if (dist(c.chao, j) > VEICULOS.carrinho.perto) { this.irDireto(j, c.chao.x, c.chao.z, false); return true; }
        (c.packs ||= []).push(j.prog.pack); j.prog.pack = null; j.progSujo = true; return true;
      }
      if (j.prog.pack && vaiNoCarro < cabe) { const pk = j.prog.pack; j.prog.pack = null; this.packNoChao({ ...pk, car: K.id }, j.x - Math.sin(j.ry || 0) * 0.8, j.z - Math.cos(j.ry || 0) * 0.8); j.progSujo = true; return true; }
      const cheio = vaiNoCarro + (j.prog.pack ? 1 : 0) >= Math.min(K.n, cabe + 1); // o carrinho + as costas do líder
      if (K.feitos >= K.n || cheio || (!j.prog.pack && (K.travou || 0) > 2)) {
        if (K.missao && !K.solta && K.feitos) { // missão de escolta: espera do lado do carrinho, no mercador. 2026-12-07 (simulador das
          // missões): caído e renascido no totem, ficava esperando lá, e o jogador no mercador nunca o achava (a missão travava)
          const v = c?.chao || vaga(A), dv = dist(v, j);
          if (dv > 4) { if (dv > 30) this.irLongeAmiga(j, v.x, v.z, dt); else this.irDireto(j, v.x, v.z, false); return true; }
          this.pararAmiga(j); return true;
        } // missão de escolta: espera quem vai escoltar chegar a 5 m (shared/reputacao.js)
        if (!this.packsCaravana(K.id).length && !nas) { K.fase = K.feitos ? 'ir' : 'fim'; if (!K.feitos) K.ok = false; }
        else this.pararAmiga(j);
        return true;
      }
      if (dist(A, j) > PACK_REGRAS.falar - 0.5) { const f = frenteDoMercador(A, j); this.irDireto(j, f.x, f.z, false); return true; }
      this.pararAmiga(j); j.ry = Math.atan2(A.x - j.x, A.z - j.z);
      if (!K.faz) { K.faz = this.tempo + (A.cidade ? CIDADE.comercio.caravana.fazerS : tempoCriar({ custo: custoPack(A.merch, j.prog.prof?.mer) })); j.acao = { nome: 'Craft', ts: 1 }; return true; }
      if (this.tempo < K.faz) return true;
      K.faz = 0; j.acao = null;
      if (K.missao) this.bancarPackMissaoNpc(E, j, A);
      const motivo = A.cidade ? this.fazerCargaCaravana(j, A, K.k) : this.fazerPackUm(j, A.id); // na cidade: a Carga do armazém
      if (motivo) K.travou = (K.travou || 0) + 1; else K.feitos++;
      return true;
    }
    if (K.fase === 'ir') { if (dirigir(vaga(B), 2.5)) K.fase = 'entregar'; return true; }
    if (K.fase === 'entregar') { // os recrutas descarregam; ele espera do lado do mercador
      // o pack das costas dele: entrega no mercador (o mesmo preço e conta dos recrutas)
      if (j.prog.pack && dist(B, j) <= PACK_REGRAS.falar - 0.5) { this.entregarPackCaravana(j, j, E, K, B); return true; }
      // sem recruta (André 2026-12-03): o líder tira um pack do carrinho por vez e leva nas costas até o mercador
      if (!membros.length && !j.prog.pack && (c.packs || []).length && c.chao) {
        if (dist(c.chao, j) > VEICULOS.carrinho.perto) { this.irDireto(j, c.chao.x, c.chao.z, false); return true; }
        this.pararAmiga(j); j.prog.pack = c.packs.pop(); j.montado = null; j.progSujo = true; return true;
      }
      if (!(c.packs || []).length && !membros.some((a) => a.prog.pack) && !j.prog.pack) { K.fase = 'fim'; K.ok = true; return true; }
      const perto = j.prog.pack ? PACK_REGRAS.falar - 1 : 4; // com o pack nas costas chega até onde dá para entregar
      const fB = frenteDoMercador(B, j);
      if (dist(B, j) > 30) this.irLongeAmiga(j, fB.x, fB.z, dt); else if (dist(B, j) > perto) this.irDireto(j, fB.x, fB.z, false); else this.pararAmiga(j);
      return true;
    }
    this.pararAmiga(j); return true;
  },
  // ---------- roubo pelo mundo (André 2026-12-01: sem emboscada, "a aleatoriedade do mundo eles caçarem uns aos outros") ----------
  // bot de guerra sem briga (shared/guerra.js guerraAmiga): pack da outra raça no chão a até GUERRA.agro m (fora da zona
  // segura) = pega e foge para casa (levarRoubadoAmiga); carrinho parado da outra raça (com ou sem pack, André 2026-12-07) = bate até quebrar (os packs
  // caem e ele pega). Quem dirige é gente: a briga normal já bate nele e o carrinho apanha por ele. true = cuidou do passo
  rouboAmiga(j, dt) {
    if (!j.guerra || j.prog.pack || j.ia.caravana || j.time) return false;
    const W = GUERRA, raca = this.racaDe(j), t = this.tempo;
    let pg = null, pd = W.agro;
    for (const o of this.packsChao || []) { if (o.fica || (o.ra || 'chama') === raca) continue; const d = dist(o, j); if (d < pd && !this.zonaSeguraGuerra(o.x, o.z)) { pd = d; pg = o; } }
    if (pg) {
      if (pd > PACK_REGRAS.pegar - 0.3) { j.montado = null; this.irDireto(j, pg.x, pg.z, true); return true; }
      this.packsChao.splice(this.packsChao.indexOf(pg), 1); this.pararAmiga(j);
      this.pegarRoubadoAmiga(j, pg, null); return true;
    }
    let alvo = null, ad = W.agro;
    for (const o of this.jogadores.values()) {
      const c = o.prog?.carrinho; if (o === j || !c?.chao || c.quebrado || this.racaDe(o) === raca) continue; // com ou sem pack (André 2026-12-07)
      const d = dist(c.chao, j); if (d < ad && !this.zonaSeguraGuerra(c.chao.x, c.chao.z)) { ad = d; alvo = o; }
    }
    if (!alvo) return false;
    const q = alvo.prog.carrinho.chao;
    if (ad > 2.4) { j.montado = null; this.irDireto(j, q.x, q.z, true); return true; }
    this.pararAmiga(j); j.ry = Math.atan2(q.x - j.x, q.z - j.z);
    if (t >= (j.ia.rouboT || 0) && !(j.trava > 0)) { j.ia.rouboT = t + W.emboscada.golpeEntre; this.usarHabilidade(j.id, 0); this.danoVeiculo(alvo, 'carrinho', W.emboscada.golpe, j); }
    return true;
  },
  // entrega o pack das costas de j (recruta ou o próprio líder L) no mercador B: o ouro vai para o cofre do clã
  entregarPackCaravana(j, L, E, K, B) {
    if (B.cidade) return this.venderCargaCaravana(j, L, E, K, B); // a Carga da cidade: a cidade de destino paga (shared/cidade.js)
    const p = j.prog, pk = p.pack, dp = L.prog, agora = Date.now();
    const preco = Math.max(1, Math.round(precoPack(pk, B, dp.prof?.mer, bonusTitulo(dp).venda || 0) * mercadoKPack(dp, B, pk, agora) * (pk.rb ? 1 + GUERRA.roubado : 1)));
    mercadoContaPack(dp, B, pk, agora);
    E.cofre = (E.cofre | 0) + preco; K.entregues++; K.ouro = (K.ouro | 0) + preco;
    p.pack = null; if (j.ia) j.ia.packDe = null; j.progSujo = true; L.progSujo = true;
    this.pontosProf?.(L, 'mer', preco / 10);
  },
  packsCaravana(id) { return (this.packsChao || []).filter((o) => o.car === id); },
  // ---------- o passo do recruta da caravana (depois da guerra: briga com quem atacar e volta) ----------
  caravanaRecrutaAmiga(j, C, E, dt) {
    const K = E.car, L = this.liderNpc(C), ia = j.ia; if (!L) return false;
    const c = L.prog.carrinho, B = this.pontoCaravana(K.B), p = j.prog; // mercador ou cidade
    const andar = (x, z, perto) => { const d = Math.hypot(x - j.x, z - j.z); if (d <= perto) { this.pararAmiga(j); return true; } j.montado = null; if (d > 30) this.irLongeAmiga(j, x, z, dt); else this.irDireto(j, x, z, !p.pack && d > 4); return false; };
    const ponto = () => (c?.chao ? this.pontoCarrinhoAmiga(j, { v: c, x: c.chao.x, z: c.chao.z, ry: c.chao.ry || 0 }) : null);
    // carregar: pega o pack que o líder largou e põe no carrinho parado
    if (K.fase === 'fazer' && c?.chao) {
      if (p.pack) { const q = ponto(); if (!q || !andar(q.x, q.z, q.longe ? 2.2 : 0.6)) return true;
        if (c.packs.length < capacidadeCarrinho(c)) { c.packs.push(p.pack); p.pack = null; ia.packDe = null; j.progSujo = true; L.progSujo = true; } return true; }
      const R = (this.reservaPack ||= new Map());
      const g = this.packsCaravana(K.id).find((o) => { const r = R.get(o.g); return !r || r.id === j.id || r.ate < this.tempo; });
      if (g) { R.set(g.g, { id: j.id, ate: this.tempo + 20 });
        if (!andar(g.x, g.z, PACK_REGRAS.pegar - 0.3)) return true;
        const i = this.packsChao.indexOf(g); if (i >= 0) { this.packsChao.splice(i, 1); R.delete(g.g); const pk = packValido(g); if (pk) { p.pack = pk; j.montado = null; j.progSujo = true; } }
        return true; }
    }
    // descarregar e entregar: do carrinho parado ao mercador de destino; o ouro vai para o cofre do clã
    if (K.fase === 'entregar' && B) {
      if (!p.pack) {
        if (!c?.chao || !c.packs.length) return this.escoltaAmiga(j, L, dt);
        const q = ponto(); if (!q || !andar(q.x, q.z, q.longe ? 2.2 : 0.6)) return true;
        p.pack = c.packs.pop(); j.montado = null; j.progSujo = true; L.progSujo = true; return true;
      }
      if (Math.hypot(B.x - j.x, B.z - j.z) > PACK_REGRAS.falar - 0.5) { const f = frenteDoMercador(B, j); andar(f.x, f.z, 0.3); return true; } // pela frente do balcão
      this.entregarPackCaravana(j, L, E, K, B);
      return true;
    }
    return this.escoltaAmiga(j, L, dt);
  },
  // escolta: anda em volta do líder (do carrinho), cada um no seu lugar (atrás e dos lados)
  escoltaAmiga(j, L, dt) {
    const i = j.ia.caravana?.i | 0, a = (L.ry || 0) + Math.PI + (i % 2 ? 1 : -1) * (0.5 + Math.floor(i / 2) * 0.6), r = 4 + Math.floor(i / 2) * 1.5;
    const x = L.x + Math.sin(a) * r, z = L.z + Math.cos(a) * r, d = Math.hypot(x - j.x, z - j.z);
    j.montado = null;
    if (d > 30) { this.irLongeAmiga(j, x, z, dt); return true; }
    // perto: no passo do carrinho do líder (amiga.js acompanharAmiga; antes parava a 1,5 m, andava a 1,8 e corria a 5,4
    // atrás de um carrinho a 2,8 m/s: os recrutas do Kael "tremendo", André 2026-12-02)
    this.acompanharAmiga(j, L, x, z, dt);
    return true;
  },
};
