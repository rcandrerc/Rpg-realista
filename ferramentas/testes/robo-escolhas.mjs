// Robô de testes (ronda 2026-11-19): com a mochila cheia de pilhas de poção ele nunca vendia nada (22 mil avisos
// "Mochila cheia" num turno). Uso: node ferramentas/testes/robo-escolhas.mjs
import { FERRAMENTAS_FAZENDA, ITENS } from '../../shared/index.js';
import { listaVenda, pocoesQueFicam } from '../robo/robo-escolhas.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const protegido = (o) => !o || !!o.cad || !!FERRAMENTAS_FAZENDA[o.k] || !!ITENS[o.k]?.usar?.veiculo;

// mochila de 40 lugares: 36 pilhas de poção de vida, 3 de mana e uma ferramenta (o que o turno de 19/11 deixou)
const ferramenta = Object.keys(FERRAMENTAS_FAZENDA)[0];
const m = [...Array.from({ length: 36 }, (_, i) => ({ k: 'pocao', n: i === 5 ? 20 : 19 })), { k: 'pocao_mana', n: 4 }, { k: 'pocao_mana', n: 20 }, { k: 'pocao_mana', n: 7 }, { k: ferramenta, n: 1 }];
const fica = pocoesQueFicam(m);
ok(fica.has(5) && fica.has(37) && fica.size === 2, 'fica a pilha maior de cada poção (vida e mana)');
const l = listaVenda(m, protegido);
ok(l.length === 37 && !l.includes(5) && !l.includes(37) && !l.includes(39), 'vende as outras 37 pilhas de poção; a maior de cada e a ferramenta ficam');
ok(listaVenda([{ k: 'pocao', n: 3 }, { k: 'pocao_mana', n: 2 }, null, null, null, null], protegido).length === 0, 'com só uma pilha de cada e lugar sobrando, não vende poção');
ok(listaVenda([{ k: 'pocao', n: 3, cad: 1 }, { k: 'pocao', n: 20, cad: 1 }], protegido).length === 0, 'poção com cadeado nunca vende');
const eq = Object.keys(ITENS).find((k) => ITENS[k].lugar);
ok(listaVenda([{ k: eq, n: 1 }, { k: 'couro', n: 50 }, { k: 'couro', n: 50 }, ...Array(6).fill(null)], protegido).join() === '0,2', 'continua vendendo a peça de equipamento e a pilha repetida');

// André 2026-11-28: "Quando acaba a mana. Ele deveria. Tendo na bag, é óbvio." (ele só bebia a de vida)
import { querPocaoMana, lugarPocao } from '../robo/robo-escolhas.mjs';
import { CURA } from '../../shared/index.js';
const bicho = { vida: 800, vidaMax: 1000 };
ok(querPocaoMana({ mana: 12, manaMax: 244 }, bicho, CURA.mana), `sem mana para a Cura (${CURA.mana}) na luta: bebe a de mana`);
ok(!querPocaoMana({ mana: 60, manaMax: 244 }, bicho, CURA.mana), 'ainda com mana para a Cura e as skills: não bebe');
ok(querPocaoMana({ mana: 30, manaMax: 400 }, bicho, CURA.mana) && !querPocaoMana({ mana: 41, manaMax: 400 }, bicho, CURA.mana), 'com mana grande, bebe abaixo de 10% da mana cheia');
ok(!querPocaoMana({ mana: 0, manaMax: 244 }, { vida: 250, vidaMax: 1000 }, CURA.mana), 'bicho quase morto (30% da vida ou menos): não gasta poção');
ok(!querPocaoMana({ mana: 0, manaMax: 0 }, bicho, CURA.mana), 'sem saber a mana cheia (foto antiga): não bebe');
const mp = [{ k: 'pocao_mana', n: 20 }, { k: 'pocao', n: 2 }, { k: 'pocao_mana', n: 3 }, null, { k: 'pocao', n: 20 }];
ok(lugarPocao(mp, 'pocao_mana') === 2 && lugarPocao(mp, 'pocao') === 1, 'bebe da pilha menor (a maior é a que fica na venda)');
ok(lugarPocao([{ k: 'pocao_mana', n: 1, cad: 1 }, { k: 'pocao_mana', n: 9 }], 'pocao_mana') === 1, 'pilha sem cadeado antes da trancada');
ok(lugarPocao([{ k: 'pocao_mana', n: 9, cad: 1 }, { k: 'pocao_mana', n: 4, cad: 1 }], 'pocao_mana') === 1, 'só trancada: a menor delas');
ok(lugarPocao([{ k: 'pocao', n: 5 }, null], 'pocao_mana') === -1 && lugarPocao(null, 'pocao') === -1, 'sem a poção: -1');
// e na venda a maior pilha de cada fica (o que ele bebe não vai embora)
const mv = [{ k: 'pocao_mana', n: 20 }, { k: 'pocao_mana', n: 5 }, { k: 'pocao', n: 20 }, { k: 'pocao', n: 1 }, ...Array(2).fill(null)];
const lv = listaVenda(mv, protegido);
ok(!lv.includes(0) && !lv.includes(2) && lv.includes(1) && lv.includes(3), 'vende só as pilhas menores: fica uma pilha de vida e uma de mana');

// Ronda 2026-11-24: 175 mortes na guerra numa noite, sempre voltando ao mesmo campo
import { campoPerigoso, MORTES_TROCA } from '../robo/robo-escolhas.mjs';
const t0 = 1_000_000, min = 60e3;
const tres = [{ t: t0, campo: 'A' }, { t: t0 + 2 * min, campo: 'A' }, { t: t0 + 4 * min, campo: 'A' }];
ok(MORTES_TROCA === 3 && campoPerigoso(tres, 'A', t0 + 5 * min), '3 mortes em 10 min no mesmo campo: troca de campo');
ok(!campoPerigoso(tres.slice(0, 2), 'A', t0 + 5 * min), '2 mortes ainda não trocam');
ok(!campoPerigoso(tres, 'A', t0 + 12 * min), 'morte de mais de 10 min atrás não conta');
ok(!campoPerigoso(tres, 'B', t0 + 5 * min) && !campoPerigoso(tres, null, t0), 'morte em outro campo (ou sem campo) não conta');

// Ronda 2026-11-24: merge do Ato do Clã (k1-k4) no meio do turno; no servidor a e3 foi da posição 51 para a 55
import { listaMudou } from '../robo/robo-escolhas.mjs';
const velha = [{ id: 'a1' }, { id: 'e2' }, { id: 'e3' }, { id: 'e6' }], nova = [{ id: 'a1' }, { id: 'k1' }, { id: 'e2' }, { id: 'e3' }, { id: 'e6' }];
ok(!listaMudou(velha, { p: 2, u: 'e2' }) && !listaMudou(nova, { p: 3, u: 'e2' }), 'mesma lista do servidor: segue normal');
ok(listaMudou(velha, { p: 3, u: 'e2' }), 'servidor com missão nova no meio: o robô percebe e não lê a e6 no lugar da e3');
ok(listaMudou(velha, { p: 5, u: 'e6' }), 'servidor com mais missões que o robô: não zera a história');
ok(!listaMudou(velha, { p: 0 }) && !listaMudou(velha, null) && !listaMudou(velha, { p: 2 }), 'começo da história, sem história ou save sem u: nunca dá lista mudada');

// Ronda 2026-11-25: o robô 1 passou o dia no Nv 74 em Vael (campo máximo Nv 48) com a Aurora aberta. Sem campo do nível
// na terra dele, vai de totem (já visitado) para a terra que tem; sem totem de lá, diz o que falta
import { CACA, TOTENS } from '../../shared/index.js';
import { terraDoCampo, terraEm, totemDaTerra, outraTerraParaCacar, GANHO_OUTRA_TERRA } from '../robo/robo-escolhas.mjs';
const terraDoTotem = (id) => { const t = TOTENS.lista.find((o) => o.id === id); return t ? terraEm(CACA, t.x, t.z) : '?'; };
ok(['clareira', 'rio_claro', 'juncos', 'porto_vael', 'pouso_serra'].every((id) => terraDoTotem(id) === 'vael') && terraDoTotem('ilha') === 'ilha'
  && ['aurora', 'posto_leste', 'ultimo_pouso'].every((id) => terraDoTotem(id) === 'aurora'), 'cada totem cai na terra certa (Vael, Ilha do Meio, Aurora)');
ok(['vael', 'ilha', 'aurora'].every((T) => CACA.some((c) => !c.boss && terraDoCampo(c) === T)), 'as três terras têm campo de caça pelo nome');
const deTerra = (T) => TOTENS.lista.filter((t) => terraEm(CACA, t.x, t.z) === T).map((t) => t.id);
const aguenta = (nv) => (c) => !c.boss && (c.nivel || 1) <= nv && !/^Covil/.test(c.nome || '');
const aberto = () => false;
const o74 = outraTerraParaCacar({ minha: 'vael', campos: CACA, totens: TOTENS.lista, visitados: [...deTerra('vael'), ...deTerra('ilha'), ...deTerra('aurora')], ok: aguenta(74), fechado: aberto });
const maisPerto = (c, ids) => ids.map((id) => TOTENS.lista.find((t) => t.id === id)).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
ok(o74 && !o74.semTotem && o74.terra === 'aurora' && o74.campo.nivel === 74 && o74.totem.id === maisPerto(o74.campo, deTerra('aurora')).id,
  `Nv 74 em Vael com os totens visitados: vai caçar no campo Nv 74 da Aurora pelo totem mais perto dele (${o74?.totem?.id})`);
const sem = outraTerraParaCacar({ minha: 'vael', campos: CACA, totens: TOTENS.lista, visitados: deTerra('vael'), ok: aguenta(74), fechado: aberto });
ok(sem?.semTotem && sem.terra === 'aurora' && sem.campo.nivel === 74 && !sem.totem, 'sem totem da Aurora visitado: não viaja e diz qual terra teria o campo (para anotar o que falta)');
const nevoa = outraTerraParaCacar({ minha: 'vael', campos: CACA, totens: TOTENS.lista, visitados: [...deTerra('vael'), ...deTerra('aurora')], ok: aguenta(74), fechado: (t) => deTerra('aurora').includes(t.id) });
ok(nevoa?.semTotem && nevoa.terra === 'aurora', 'totem da Aurora na névoa conta como sem totem');
const ilha = outraTerraParaCacar({ minha: 'vael', campos: CACA, totens: TOTENS.lista, visitados: [...deTerra('vael'), ...deTerra('ilha')], ok: aguenta(74), fechado: aberto });
ok(ilha && !ilha.semTotem && ilha.terra === 'ilha' && ilha.campo.nivel === 64, 'só a Ilha visitada: vai para o campo Nv 64 da Ilha do Meio (melhor que o Nv 48 de Vael)');
ok(!outraTerraParaCacar({ minha: 'aurora', campos: CACA, totens: TOTENS.lista, visitados: TOTENS.lista.map((t) => t.id), ok: aguenta(74), fechado: aberto }), 'já na Aurora: o campo Nv 74 de lá basta, não viaja');
const pouco = outraTerraParaCacar({ minha: 'vael', campos: CACA, totens: TOTENS.lista, visitados: TOTENS.lista.map((t) => t.id), ok: aguenta(53), fechado: aberto });
ok(GANHO_OUTRA_TERRA === 6 && !pouco, `Nv 53: a Ilha (Nv 52) não ganha ${GANHO_OUTRA_TERRA} níveis sobre Vael (Nv 48), fica`);
const volta = totemDaTerra(TOTENS.lista, CACA, 'vael', deTerra('vael'), aberto, 0, 0);
ok(volta && terraDoTotem(volta.id) === 'vael' && !totemDaTerra(TOTENS.lista, CACA, 'ilha', deTerra('vael'), aberto, 0, 0), 'volta para Vael pelo totem de lá; para a Ilha sem visitar, nenhum');

// Ronda 2026-11-26: cada morte gasta 10% da peça e peça quebrada não dá bônus; o robô nunca consertava e morria até no
// campo Nv 56 da Ilha. Conserta com o ouro que tem: as quebradas primeiro, cada peça inteira ou nada
import { pecasParaConsertar, CONSERTA_ABAIXO } from '../robo/robo-escolhas.mjs';
import { custoConserto, LUGARES } from '../../shared/index.js';
const peca = (l) => Object.keys(ITENS).find((k) => ITENS[k].lugar === l);
const [kCorpo, kCabeca, kPes] = ['corpo', 'cabeca', 'pes'].map(peca);
ok(kCorpo && kCabeca && kPes && LUGARES.includes('corpo'), 'há peça de corpo, cabeça e pés para o teste');
ok(pecasParaConsertar({ corpo: { k: kCorpo, r: 1 }, pes: { k: kPes, r: 1 } }, 5000) === null, 'tudo inteiro: não vai ao ferreiro');
ok(pecasParaConsertar({ corpo: { k: kCorpo, r: 1, d: CONSERTA_ABAIXO + 10 } }, 5000) === null, `gasta mas acima de ${CONSERTA_ABAIXO}%: ainda não vale a viagem`);
const gasto = { corpo: { k: kCorpo, r: 1, d: 0 }, cabeca: { k: kCabeca, r: 1, d: 35 }, pes: { k: kPes, r: 1, d: 90 } };
const cCorpo = custoConserto(gasto.corpo), cCabeca = custoConserto(gasto.cabeca), cPes = custoConserto(gasto.pes);
const tudo = pecasParaConsertar(gasto, 1e9);
ok(tudo && tudo.lista.length === 3 && tudo.custo === cCorpo + cCabeca + cPes && tudo.quebradas === 1 && tudo.menor === 0 && tudo.ficam === 0,
  `com ouro sobrando conserta as 3 peças gastas por ${tudo?.custo} (a quebrada conta)`);
const pouco2 = pecasParaConsertar(gasto, cCorpo + 1);
ok(pouco2 && pouco2.lista.length === 1 && pouco2.lista[0].lugar === 'corpo' && pouco2.custo === cCorpo && pouco2.ficam === 2,
  'com ouro só para uma: conserta primeiro a quebrada');
const nada = pecasParaConsertar(gasto, 0);
ok(nada && nada.lista.length === 0 && nada.ficam === 3, 'sem ouro: lista vazia (o robô anota no relatório em vez de ir ao ferreiro)');

// Robô mago (André 2026-11-28: "o robô guerreiro e o robô mágico... só que vai ser int vida")
import { magiaServe, ALCANCE_MAGO } from '../robo/robo-escolhas.mjs';
import { HABS } from '../../shared/index.js';
ok(ALCANCE_MAGO < HABS.cajado_basico.alcance, `lança de ${ALCANCE_MAGO} m: a Faísca pega até ${HABS.cajado_basico.alcance} m`);
ok(magiaServe(HABS.meteoro, ALCANCE_MAGO) && magiaServe(HABS.bola_fogo, ALCANCE_MAGO) && magiaServe(HABS.raio_cadeia, ALCANCE_MAGO), 'de longe: Meteoro, Bola de Fogo e Raio em Cadeia');
ok(!magiaServe(HABS.nova_gelo, ALCANCE_MAGO) && !magiaServe(HABS.anel_chamas, ALCANCE_MAGO), 'de longe não: Nova de Gelo e Anel de Chamas (área em volta dele)');
ok(magiaServe(HABS.nova_gelo, 3) && magiaServe(HABS.anel_chamas, 3), 'bicho perto: Nova de Gelo e Anel de Chamas pegam');
ok(!magiaServe(HABS.salto_arcano, 1) && !magiaServe(HABS.escudo_arcano, 1) && !magiaServe(undefined, 1), 'Salto Arcano (teleporte) nunca; o que não tem alcance nem área, também não');
ok(!magiaServe(HABS.meteoro, 13), 'longe demais do Meteoro (12 m): não lança');

// Kite do mago (André 2026-11-30: "ensinei ele a fazer o kite... ele tem que fazer o kite, né? Porque ele não tem defesa")
import { KITE, rumoKite, kiteDesde } from '../robo/robo-escolhas.mjs';
import { CEREBRO, COMBATE_INIMIGO, DURACAO, A, HEROI } from '../../shared/index.js';
ok(KITE.perto === CEREBRO.preparoPerto && KITE.max === CEREBRO.recuar, `recua do braço levantado a menos de ${KITE.perto} m por até ${KITE.max} s, como a Cecília de cajado`);
{ // o golpe do bicho sai depois do preparo (shared/simulacao.js passoInimigo); correndo 0,5 s depois do braço levantar, já
  // passou dos 2,4 m em que o golpe pega (o bicho começa o golpe a menos de 1,9 m)
  const CI = COMBATE_INIMIGO, P = Math.min(...Object.values(CI.preparo));
  const hit = Math.min(...[A.slash, A.slash2].map((n) => P + Math.max(0.05, (DURACAO[n] || 1) * CI.acerto - P * CI.preparoTs) / CI.golpeTs));
  const anda = (hit - 0.5) * HEROI.correr * 0.9;
  ok(1.9 + anda >= 2.4 + 0.3, `o golpe sai ${hit.toFixed(2)} s depois do braço levantar: dá para correr ${anda.toFixed(1)} m e sair dos 2,4 m`);
  ok(KITE.longe > 2.4 && KITE.longe > KITE.perto, `para de correr a ${KITE.longe} m (o golpe só pega a menos de 2,4 m)`);
}
{
  const eu = { x: 0, z: 0 }, b = { x: -2, z: 0 }, livre = () => true, ang = (p) => Math.round(Math.atan2(p.z, p.x) * 180 / Math.PI);
  const p1 = rumoKite(eu, b, [], livre, 1), p2 = rumoKite(eu, b, [], livre, -1);
  ok(Math.abs(Math.hypot(p1.x, p1.z) - KITE.passo) < 1e-9 && ang(p1) === 45 && ang(p2) === -45, `campo aberto: corre para trás abrindo 45° para um lado, e na vez seguinte para o outro (${ang(p1)}°, ${ang(p2)}°)`);
  ok(Math.hypot(p1.x - b.x, p1.z - b.z) > 2 + KITE.passo * 0.6, 'o ponto fica bem mais longe do bicho do que ele está');
  const outro = { x: 4, z: 6 }; // outro bicho para o lado dos 45°: não vai para perto dele
  const p3 = rumoKite(eu, b, [outro], livre, 1);
  ok(ang(p3) === -45, `outro bicho do lado de lá: abre para o outro lado (${ang(p3)}°)`);
  const p4 = rumoKite(eu, b, [], (p) => p.z <= 0.5 && p.x < 2, 1); // parede ao norte e a leste: só sobra o sul e para trás
  ok(p4 && p4.z <= 0.5 && p4.x < 2, `parede: vai para onde dá para pisar (${ang(p4)}°)`);
  ok(rumoKite(eu, b, [], () => false, 1) === null, 'cercado (nada dá para pisar): null, briga parado');
  const cerco = [{ x: 5, z: 0 }, { x: 0, z: 5 }, { x: 0, z: -5 }, { x: 3.5, z: 3.5 }, { x: 3.5, z: -3.5 }, { x: -3.5, z: 3.5 }, { x: -3.5, z: -3.5 }];
  const p5 = rumoKite(eu, b, cerco, livre, 1), longe = (p) => Math.min(...cerco.map((o) => Math.hypot(p.x - o.x, p.z - o.z)));
  ok(p5 && KITE.giros.every((g) => longe(p5) >= longe({ x: Math.cos((g * Math.PI) / 180) * KITE.passo, z: Math.sin((g * Math.PI) / 180) * KITE.passo }) - 1e-9), 'rodeado de bichos: vai para onde fica mais longe deles');
}
ok(kiteDesde(1250, 1000) === 1280 && kiteDesde(1600, 1000) === 1000 && kiteDesde(0, 1000) === 1000, `magia concentrada que acaba em até ${KITE.espera} s: termina e corre; mais longa: corre já (cancela)`);

// Nível que não fecha (ronda 2026-12-01: o guerreiro ficou 13,5 h no Nv 70 ganhando XP e perdendo tudo nas mortes).
// Conserto da mesma noite: o aviso fica (não some na morte seguinte) e o que vale é o maior XP do nível, não cara ou coroa
// entre dois pontos.
import { naoFecha, NAO_FECHA } from '../robo/robo-escolhas.mjs';
{
  const h = NAO_FECHA.min * 60e3;
  let r = naoFecha(null, 0, 70, 50000);
  ok(r.fecha && r.ref.nv === 70 && r.ref.topo === 50000 && r.ref.tTopo === 0, 'primeira vez no nível: o teto é o XP de agora');
  r = naoFecha(r.ref, h - 1, 70, 40000);
  ok(r.fecha && r.ref.tTopo === 0, `menos de ${NAO_FECHA.min} min abaixo do teto: ainda fecha`);
  r = naoFecha(r.ref, h, 70, 49000);
  ok(!r.fecha && r.ref.topo === 50000, `${NAO_FECHA.min} min sem passar do teto: não fecha`);
  r = naoFecha(r.ref, h + 5 * 60e3, 70, 45000);
  ok(!r.fecha, 'na morte seguinte o aviso continua (era o defeito: virava "N mortes na última hora")');
  r = naoFecha(r.ref, 2 * h, 70, 50000);
  ok(!r.fecha, 'XP igual ao teto: continua não fechando');
  r = naoFecha(r.ref, 2 * h + 1, 70, 50001);
  ok(r.fecha && r.ref.topo === 50001 && r.ref.tTopo === 2 * h + 1, 'passou do teto: fecha de novo e o teto sobe');
  // parado no teto, o XP sobe e desce e quase nunca passa do maior: o aviso fica
  let s = naoFecha(null, 0, 70, 60000), nao = 0;
  for (let m = 1; m <= 240; m++) { s = naoFecha(s.ref, m * 60e3, 70, 60000 - 1000 * ((m * 37) % 9)); if (m > 60 && !s.fecha) nao++; }
  ok(nao === 180, 'XP subindo e descendo abaixo do teto por 4 h: não fecha a partir de 1 h, sem piscar');
  r = naoFecha(r.ref, 3 * h, 71, 100);
  ok(r.fecha && r.ref.nv === 71 && r.ref.topo === 100, 'subiu de nível: teto novo');
}
