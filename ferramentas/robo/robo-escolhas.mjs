// Escolhas do robô de testes que dá para conferir sem servidor (ferramentas/testes/robo-escolhas.mjs): o que vender
// com a mochila cheia. O robo.mjs usa estas funções no turno.
import { ITENS, ehEquip, durab, custoConserto } from '../../shared/index.js';

export const POCOES = ['pocao', 'pocao_mana'];

// Ronda 2026-11-19: toda pilha de poção ficava guardada. Caçando Puglins o dia inteiro, as poções que caem encheram a
// mochila de pilhas de 20: tudo protegido, nada para vender, 22 mil avisos "Mochila cheia" e nenhuma venda no turno.
// Agora fica só a pilha maior de cada poção (ele toma as duas na luta: a de vida e, desde 2026-11-28, a de mana); as
// outras pilhas vão para a venda.
export function pocoesQueFicam(m) {
  const fica = new Set();
  for (const k of POCOES) {
    let b = -1;
    m.forEach((o, i) => { if (o && o.k === k && !o.cad && (b < 0 || (o.n || 1) > (m[b].n || 1))) b = i; });
    if (b >= 0) fica.add(b);
  }
  return fica;
}

// Lugares da mochila para vender. protegido(o): o que nunca vende (cadeado, ferramentas, veículos, o item da etapa).
// Vende as peças de equipamento, as pilhas repetidas e as poções além da pilha maior; se ainda sobrar pouco lugar,
// também as pilhas mais baratas.
export function listaVenda(m, protegido) {
  const vistos = new Set(), l = [], fica = pocoesQueFicam(m);
  m.forEach((o, i) => {
    if (protegido(o) || fica.has(i)) return;
    if (ehEquip(o.k) || vistos.has(o.k) || POCOES.includes(o.k)) l.push(i); else vistos.add(o.k);
  });
  if (m.filter((o) => !o).length + l.length < 4) {
    const resto = m.map((o, i) => [o, i]).filter(([o, i]) => o && !protegido(o) && !fica.has(i) && !l.includes(i)).sort((a, b) => (ITENS[a[0].k]?.venda || 0) - (ITENS[b[0].k]?.venda || 0));
    for (const [, i] of resto.slice(0, 6)) l.push(i);
  }
  return l;
}

// Poção de mana (André 2026-11-28: "Quando acaba a mana. Ele deveria. Tendo na bag, é óbvio."): até aqui ele só bebia a
// de vida e vendia toda a de mana além da pilha maior. Na luta, com a mana sem dar nem para a Cura (ou abaixo de 10% da
// mana cheia), bebe uma; com o bicho quase morto (30% da vida ou menos) não gasta, o golpe básico termina.
// eu = { mana, manaMax }, alvo = { vida, vidaMax } (o bicho da luta), curaMana = CURA.mana.
export function querPocaoMana(eu, alvo, curaMana) {
  if (!(eu?.manaMax > 0) || eu.mana >= Math.max(curaMana || 0, eu.manaMax * 0.1)) return false;
  return !(alvo?.vidaMax > 0) || alvo.vida > alvo.vidaMax * 0.3;
}

// De qual pilha beber a poção k: a menor sem cadeado (a maior é a que fica na venda, pocoesQueFicam); só com cadeado,
// a menor delas. -1 = não tem.
export function lugarPocao(m, k) {
  let b = -1;
  (m || []).forEach((o, i) => {
    if (!o || o.k !== k) return;
    const x = b >= 0 ? m[b] : null;
    if (!x || (!!x.cad !== !!o.cad ? !o.cad : (o.n || 1) < (x.n || 1))) b = i;
  });
  return b;
}

// Ronda 2026-11-24: numa noite o robô morreu 175 vezes na guerra (os Lobos da Geada o pegavam caçando, ele levantava na
// vila e voltava para o mesmo campo). Campo onde ele morreu MORTES_TROCA vezes nos últimos 10 min fica de fora neste
// turno e ele escolhe outro, como já faz com o campo sem XP. mortes = [{ t, campo }] (t em ms, campo = nome).
export const MORTES_TROCA = 3;
export function campoPerigoso(mortes, campo, agora, janela = 10 * 60e3) {
  if (!campo) return false;
  return mortes.filter((m) => m.campo === campo && agora - m.t < janela).length >= MORTES_TROCA;
}

// Ronda 2026-11-24: o merge do Ato do Clã pôs 4 missões (k1-k4) no meio da lista com o turno do robô andando. O servidor
// achou a conta pela última entregue (hist.u) e a e3 passou da posição 51 para a 55; o robô, com a lista velha do turno,
// leu a 55 como e6, contou "missão feita" e foi caçar para o Nv 92. Lista do robô diferente da do servidor: a última
// entregue (u) não é a que vem antes da missão da vez. H = HISTORIA do robô, h = prog.hist do servidor.
export function listaMudou(H, h) {
  return !!h && (h.p | 0) > 0 && typeof h.u === 'string' && H[h.p - 1]?.id !== h.u;
}

// Ronda 2026-11-25: o robô 1 passou o dia no Nv 74. Ele só caçava na terra em que estava (Vael, campo máximo Nv 48: o mar
// separa Vael, a Ilha do Meio e a Aurora, e a pé a rota não atravessa), e a curva do #891 pede 135 mil XP para o Nv 75
// com bicho Nv 47-48 dando 3 a 5 de XP. A Aurora (Nv 66-100) já estava aberta para ele. Agora, sem campo do nível na
// terra dele, ele vai de totem para a terra onde tem (o totem de lá já visitado, como o jogador), e volta de totem quando
// a missão é na outra terra.
// A terra do campo vem do nome ("(Ilha do Meio)", "(Aurora)"); a de um ponto, do campo (sem boss) mais perto dele.
export const terraDoCampo = (c) => (/\(Ilha/.test(c?.nome || '') ? 'ilha' : /\(Aurora/.test(c?.nome || '') ? 'aurora' : 'vael');
export function terraEm(campos, x, z) {
  let b = null, md = Infinity;
  for (const c of campos) { if (c.boss) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < md) { md = d; b = c; } }
  return b ? terraDoCampo(b) : 'vael';
}
// só viaja para caçar se o campo de lá for pelo menos GANHO_OUTRA_TERRA níveis mais forte que o melhor da terra dele
export const GANHO_OUTRA_TERRA = 6;
// O totem para chegar à terra: visitado (p.totens), aberto (fechado(t) = névoa) e o mais perto do ponto (o campo, o alvo da
// missão). null se a terra não tem totem que ele possa usar (aí só de barco: Ilha de barquinho, Aurora de navio).
export function totemDaTerra(totens, campos, terra, visitados, fechado, x, z) {
  return totens.filter((t) => visitados.includes(t.id) && !fechado(t) && terraEm(campos, t.x, t.z) === terra)
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] || null;
}
// A outra terra para caçar: o campo mais forte que ele aguenta (ok(c): nível até o dele, aberto, fora das grutas) numa terra
// com totem que ele pode usar, GANHO_OUTRA_TERRA níveis acima do melhor da terra dele. { terra, campo, totem } ou null; e,
// sem totem, a terra que teria campo melhor (semTotem) para o relatório dizer o que falta.
export function outraTerraParaCacar({ minha, campos, totens, visitados, ok, fechado }) {
  const melhor = (terra) => campos.filter((c) => ok(c) && terraDoCampo(c) === terra).sort((a, b) => (b.nivel || 1) - (a.nivel || 1))[0] || null;
  const aqui = melhor(minha), base = aqui ? (aqui.nivel || 1) : 0;
  let r = null, semTotem = null;
  for (const terra of ['vael', 'ilha', 'aurora']) {
    if (terra === minha) continue;
    const c = melhor(terra); if (!c || (c.nivel || 1) < base + GANHO_OUTRA_TERRA) continue;
    const t = totemDaTerra(totens, campos, terra, visitados, fechado, c.x, c.z);
    if (!t) { if (!semTotem || (c.nivel || 1) > (semTotem.campo.nivel || 1)) semTotem = { terra, campo: c }; continue; }
    if (!r || (c.nivel || 1) > (r.campo.nivel || 1)) r = { terra, campo: c, totem: t };
  }
  return r || (semTotem ? { semTotem: true, ...semTotem } : null);
}

// Ronda 2026-11-26: cada morte gasta 10% da peça (MORTE.desgaste) e peça quebrada não dá bônus (shared/progresso.js). O
// robô nunca consertava: com 18 a 20 mortes por turno, a armadura estava quebrada e ele morria 3 vezes em 10 min até no
// campo Nv 56 da Ilha. Com alguma peça do corpo abaixo de CONSERTA_ABAIXO, conserta com o ouro que tem: primeiro as
// quebradas, depois as mais gastas, cada peça inteira ou nada (como consertarPecas no servidor). null = ainda não precisa.
// gratis: o robô de testes conserta de graça (consertoGratis(prog), André 2026-11-27), então leva todas as gastas.
export const CONSERTA_ABAIXO = 40;
export function pecasParaConsertar(equip, ouro, gratis = false) {
  const gastas = Object.entries(equip || {}).filter(([, it]) => it && ehEquip(it.k) && custoConserto(it) > 0)
    .map(([lugar, it]) => ({ lugar, d: durab(it), c: gratis ? 0 : custoConserto(it) }));
  if (!gastas.some((x) => x.d < CONSERTA_ABAIXO)) return null;
  gastas.sort((a, b) => a.d - b.d || a.c - b.c);
  const lista = []; let custo = 0;
  for (const x of gastas) if (custo + x.c <= (ouro || 0)) { lista.push({ lugar: x.lugar }); custo += x.c; }
  return { lista, custo, ficam: gastas.length - lista.length, quebradas: gastas.filter((x) => x.d <= 0).length, menor: gastas[0].d };
}

// Robô mago (--mago, André 2026-11-28: "igual ao guerreiro, só que vai ser int vida"): ele lança de ALCANCE_MAGO metros
// (a Faísca, o básico do cajado, pega até 9 m) e fica parado: a magia concentrada cancela se ele andar. Da barra do
// cajado só serve a magia que pega daqui (d = metros até o bicho): a de alcance (Bola de Fogo, Meteoro, Raio em Cadeia)
// até o alcance dela, a de área em volta dele (Anel de Chamas, Nova de Gelo) só com o bicho dentro da área. O Salto
// Arcano (teleporte) nunca: ele sairia do lugar no meio da luta. h = HABS[k].
export const ALCANCE_MAGO = 8;
export function magiaServe(h, d) {
  if (!h || h.tipo === 'teleporte') return false;
  const ate = h.alcance || h.area || 0;
  return ate > 0 && d <= ate - 0.5;
}

// Kite do mago (André 2026-11-30: "ensinei ele a fazer o kite... ele tem que fazer o kite, né? Porque ele não tem defesa").
// Ronda 2026-11-30: toda a vida que o mago perdia era com o bicho a menos de 3 m (81% do tempo da luta colado nele). O
// bicho só começa o golpe a menos de 1,9 m, o golpe sai ~1,1 s depois de ele levantar o braço (evento 'preparo', o brilho
// vermelho do app) e só pega quem ainda está a menos de 2,4 m; até o fim do golpe (~2,2 s) ele fica parado
// (shared/simulacao.js passoInimigo). perto (m) e max (s) são os da Cecília de cajado (shared/dados.js CEREBRO.preparoPerto
// e recuar): braço levantado a menos de perto m, ele corre até longe m ou por max s. preso: andou menos de 1 m em preso s
// (parede, beira, correção do servidor): briga parado por pausa s. espera: a magia concentrada que acaba em até espera s
// sai antes de correr (andar cancela e devolve só 70% da mana); com o ping do GitHub até a Oracle (~150 ms ida e volta)
// ainda sobra ~0,3 s antes do golpe. passo: m à frente que ele mira; giros: graus em volta do
// "para trás", na ordem em que tenta.
export const KITE = { perto: 3.2, longe: 3.8, max: 0.9, preso: 0.6, pausa: 8, espera: 0.3, passo: 3, giros: [45, -45, 0, 80, -80, 120, -120] };
// Para onde correr do bicho b. Primeiro para trás abrindo para o lado `lado` (1 ou -1: o robô alterna a cada vez, para a
// briga não sair andando para longe do campo), depois reto e mais aberto. Serve o primeiro ponto que dá para pisar e não
// chega mais perto dos outros bichos do que ele já está (ou fica a `livre` m deles: não puxa outro); senão, o que fica
// mais longe deles. null = nenhum dá para pisar.
export function rumoKite(eu, b, outros, pisavel, lado = 1, livre = 14.6) {
  const longe = (p) => outros.reduce((m, o) => Math.min(m, Math.hypot(p.x - o.x, p.z - o.z)), Infinity);
  const agora = Math.min(livre, longe(eu)), a0 = Math.atan2(eu.z - b.z, eu.x - b.x);
  let melhor = null;
  for (const g of KITE.giros) {
    const a = a0 + lado * g * Math.PI / 180, p = { x: eu.x + Math.cos(a) * KITE.passo, z: eu.z + Math.sin(a) * KITE.passo };
    if (!pisavel(p)) continue;
    const l = longe(p);
    if (l >= agora) return p;
    if (!melhor || l > melhor.l) melhor = { p, l };
  }
  return melhor ? melhor.p : null;
}
// Quando começa a correr: agora, ou logo depois da magia concentrada que acaba em até KITE.espera s (canalAte: ms)
export const kiteDesde = (canalAte, agora) => (canalAte > agora && canalAte - agora <= KITE.espera * 1000 ? canalAte + 30 : agora);

// Nível que não fecha (ronda 2026-12-01). Cada morte tira 5% do XP que ele já tem no nível (MORTE.xp). Com muita morte
// por abate, o XP do nível para de subir e ele nunca chega ao próximo: o guerreiro ficou 13,5 h no Nv 70 (30/11 a 01/12),
// 1 morte a cada 5 abates, ganhando XP o tempo todo sem sair do lugar. É o travado de verdade (a regra do André de 28/11,
// "um turno inteiro sem subir"), e o aviso sai na hora, sem esperar o turno acabar.
// Conserto (ronda 2026-12-01, noite): a 1ª versão comparava o XP com o de 60 min antes só na virada da janela, e a morte
// seguinte já trocava o aviso por "N mortes na última hora"; e, parado no teto, o XP sobe e desce, então a comparação dava
// cara ou coroa. Agora vale o maior XP do nível: se ele não passa do melhor que já teve há NAO_FECHA.min min, não fecha,
// e o aviso fica até o XP passar desse teto ou ele subir de nível.
// ref = { nv, topo, tTopo }: o maior XP do nível visto até agora e quando (ou null).
export const NAO_FECHA = { min: 60 };
export function naoFecha(ref, agora, nv, xp) {
  if (!ref || ref.nv !== nv || xp > ref.topo) return { ref: { nv, topo: xp, tTopo: agora }, fecha: true }; // nível novo ou XP no maior do nível
  return { ref, fecha: agora - ref.tTopo < NAO_FECHA.min * 60e3 };
}
