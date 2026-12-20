// Os GASTOS da cidade (André 2026-12-20: "cada gasto precisa vir de algo concreto que dá para medir no jogo... o gasto
// depende da quantidade de casas, prédios, moradores e soldados, não do nível ou da Era"). Povo: comida e lenha por
// morador (a Geada queima o dobro de lenha); prédios: o conserto de sempre (CIDADE.desgaste); soldados: barra de ferro da
// Capital em diante. Faltou: fome, frio, prédio estragando, o Capitão avisa. Sem rede. Uso: node ferramentas/testes/cidade-gastos.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE } from '../../shared/index.js';
import { lerCidade, horaCidade, gastosCidade, gastoApp, lenhaMorador, ferroSoldados, consertoDia, alertaCidade, bonusCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = CIDADE.gastos, D = CIDADE.desgaste, perto = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// os números (com motivo em shared/dados.js)
ok(G.lenhaRaca.geada > 1, `a Geada queima ${G.lenhaRaca.geada}x a lenha`);
ok(G.soldado.ferro > 0 && G.soldado.era === 5, `cada soldado gasta ${G.soldado.ferro} barras de ferro por dia da Era ${G.soldado.era} (Capital) em diante`);
ok(CIDADE.comida === 0.5 && CIDADE.lenha === 0.05, 'comida e lenha por morador continuam as de antes');

// povo: comida e lenha por morador; a Geada o dobro de lenha
{
  const C = lerCidade({ mor: 40 }), Cg = lerCidade({ mor: 40, rc: 'geada' });
  ok(perto(lenhaMorador(C), CIDADE.lenha) && perto(lenhaMorador(Cg), CIDADE.lenha * G.lenhaRaca.geada), 'lenha por morador: Chama 0,05, Geada 0,1');
  const g = gastosCidade(C), gg = gastosCidade(Cg);
  ok(perto(g.povo.comida, 20) && perto(g.povo.lenha, 2) && perto(gg.povo.lenha, 4), `40 moradores: ${g.povo.comida} comida, ${g.povo.lenha} lenha (Geada ${gg.povo.lenha})`);
  ok(perto(gastosCidade(lerCidade({ mor: 80 })).povo.comida, 2 * g.povo.comida), 'o dobro de gente, o dobro de comida');
}
// prédios: o conserto de sempre (custo x obra / dias), um por prédio pronto; obra não gasta
{
  const c = consertoDia('casa');
  ok(perto(c.dia.madeira, CIDADE.predios.casa.custo.madeira * D.custo / CIDADE.predios.casa.dias), `casa de madeira: ${c.dia.madeira.toFixed(2)} madeira por dia (${c.ciclo.madeira} a cada ${c.cicloDias} dias)`);
  ok(consertoDia('armazem') === null, 'o Armazém (fixo) não gasta');
  const um = gastosCidade(lerCidade({ mor: 10, pr: [{ t: 'casa', lx: 10, lz: 0 }] })), dois = gastosCidade(lerCidade({ mor: 10, pr: [{ t: 'casa', lx: 10, lz: 0 }, { t: 'casa', lx: 14, lz: 0 }] }));
  ok(perto(dois.total.madeira, 2 * um.total.madeira) && dois.predios.casa.n === 2, 'duas casas, o dobro do conserto');
  const obra = gastosCidade(lerCidade({ mor: 10, pr: [{ t: 'casa', lx: 10, lz: 0, obra: 2 }] }));
  ok(!obra.total.madeira, 'casa em obra não gasta');
  ok(!gastosCidade(lerCidade({ mor: 2, pr: [{ t: 'casa', lx: 10, lz: 0 }] })).total.madeira, 'sem 3 moradores ninguém conserta (os prédios só estragam)');
}
// não depende da Era: a mesma cidade gasta igual na Aldeia e na Vila (o soldado só da Capital)
{
  const d = { mor: 40, sold: 3, pr: [{ t: 'casa', lx: 10, lz: 0 }, { t: 'lenhador', lx: -10, lz: 0 }] };
  ok(JSON.stringify(gastosCidade(lerCidade(d), 2).total) === JSON.stringify(gastosCidade(lerCidade(d), 4).total), 'Aldeia e Cidade gastam igual com a mesma gente e os mesmos prédios');
  ok(ferroSoldados(lerCidade(d), 4) === 0 && ferroSoldados(lerCidade(d), 5) === 3 * G.soldado.ferro, `3 soldados na Capital: ${3 * G.soldado.ferro} barras de ferro por dia`);
}
// a hora: a Geada queima o dobro de lenha; os soldados levam a barra de ferro (chave metal do armazém); sem ela o Capitão avisa
{
  const hora = (d, era = 2) => { const C = lerCidade({ mor: 40, ale: 60, ...d, arm: { lenha: 100, peixe: 100, grao: 100, carne: 100, metal: 20, ...d.arm } }); horaCidade(C, era, 'segura'); return C; };
  const ch = 100 - hora({}).arm.lenha, ge = 100 - hora({ rc: 'geada' }).arm.lenha;
  ok(perto(ge, 2 * ch, 0.003), `uma hora: Chama queima ${ch}, Geada ${ge} de lenha`);
  const Cs = hora({ sold: 4 }, 5);
  ok(perto(20 - Cs.arm.metal, (4 * G.soldado.ferro) / 24, 0.002) && !Cs.sm, `4 soldados na Capital: ${(20 - Cs.arm.metal).toFixed(3)} barras de ferro na hora`);
  ok(hora({ sold: 4 }, 4).arm.metal === 20, 'antes da Capital, o soldado não gasta barra de ferro');
  const Cv = hora({ sold: 4, arm: { metal: 0 } }, 5);
  ok(Cv.sm === 1 && /Capitão: os soldados estão sem barra de ferro/.test(alertaCidade(Cv, 5)), `sem barra de ferro: ${alertaCidade(Cv, 5)}`);
  ok(gastoApp(Cv, 5).fl?.includes('metal'), 'o painel mostra a barra de ferro faltando');
  const Cf = hora({ arm: { lenha: 0, peixe: 0, grao: 0, carne: 0 } }); // sem comida também: quem está sem vaga cata a comida primeiro
  ok(Cf.sp[1] < CIDADE.satisfacao.moradia.casa + CIDADE.satisfacao.moradia.lenha && gastoApp(Cf).fl?.includes('lenha'), 'sem lenha: frio (a Satisfação perde a lenha) e o painel mostra');
}
// o que o app recebe: [recurso, total, [[de onde, quanto, quantos]]]
{
  const C = lerCidade({ mor: 40, sold: 2, arm: { lenha: 50, peixe: 50 }, pr: [{ t: 'casa', lx: 10, lz: 0 }, { t: 'casa_pedra', lx: 14, lz: 0 }] });
  const A = gastoApp(C, 5), linha = (k) => A.g.find((e) => e[0] === k);
  ok(linha('comida')[2][0][0] === 'povo' && linha('comida')[2][0][2] === 40, 'comida: o povo, 40 moradores');
  ok(linha('madeira')[2].some((d) => d[0] === 'casa' && d[2] === 1) && linha('pedra')[2].some((d) => d[0] === 'casa_pedra'), 'madeira e pedra: o conserto de cada tipo de prédio');
  ok(linha('metal')[2][0][0] === 'soldado' && linha('metal')[2][0][2] === 2, 'barra de ferro (chave metal): 2 soldados');
  const L = lerCidade(JSON.parse(JSON.stringify({ ...C, rc: 'geada', sm: 3 })));
  ok(L.rc === 'geada' && L.sold === 2 && L.sm === 3, 'raça, soldados e horas sem barra de ferro ficam salvos');
}
// no servidor: a cidade do clã bot pega a raça e os recrutas; o painel e a janelinha do Armazém recebem o gasto
{
  const s = new Simulacao(MAPA_CLAREIRA);
  s.carregarClasNpc(null); s.passoBasesNpc();
  const C0 = CLAS_NPC.find((C) => C.id === 'geada'), B = s.baseDoClaNpc(C0);
  B.nv = 5; s.clasNpc.geada.nv = 5;
  const Cd = s.cidadeDe(B);
  ok(B.raca !== 'geada' || Cd.rc === 'geada', `a cidade da ${B.raca || 'chama'} sabe a raça (${Cd.rc || 'chama'})`);
  ok((Cd.sold | 0) === (s.clasNpc.geada.m || []).length, `soldados = recrutas do clã bot (${Cd.sold | 0})`);
  ok(Array.isArray(s.cidadeInfo(B).gd?.g) && Array.isArray(s.cidadeDesenho(B).gd?.g), 'painel da Cidade e desenho da base (janelinha do Armazém) recebem o gasto');
  const j = s.adicionarJogador('L', 'Líder', undefined, { conta: 9001 }); j.criando = false;
  const Bj = { k: 'j' + j.conta, dono: j.conta, x: B.x, z: B.z, nv: 5 };
  j.prog.cla = { n: 'Teste', c: Date.now(), cofre: 0, sem: Date.now() + 1e9, m: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], log: [], nv: 5 };
  ok(s.cidadeDe(Bj).sold === 3, 'cidade do jogador: os 3 recrutas dele');
  s.jogadores.delete('L');
  ok(s.cidadeDe(Bj).sold === 3, 'o jogador saiu: fica o último número');
}

// o Bônus da cidade (André 2026-12-20: "10 a 15% positivo e moral baixa, 10 a 15% negativo"; "vale para todos, o líder bot
// é um jogador normal"; crítico ±2, ±3 na Capital)
{
  const b = (ale, era) => bonusCidade(lerCidade({ mor: 40, ale }), era);
  ok(String(b(90, 5)) === '0.15,0.03' && String(b(70, 5)) === '0.075,0.015' && String(b(50, 5)) === '0,0' && String(b(30, 5)) === '-0.15,-0.03', `Capital: 90% ${b(90, 5)}, 70% ${b(70, 5)}, 50% ${b(50, 5)}, 30% ${b(30, 5)}`);
  ok(String(b(90, 2)) === '0.1,0.02' && String(b(30, 4)) === '-0.12,-0.02' && String(b(10, 1)) === '0,0', `Aldeia +10%, Cidade largada -12%, Acampamento 0`);
  const s = new Simulacao(MAPA_CLAREIRA);
  s.carregarClasNpc(null); s.passoBasesNpc();
  const j = s.adicionarJogador('B', 'Líder', undefined, { conta: 9002 }); j.criando = false;
  const B = { k: s.chaveBase(j), dono: j.conta, x: 0, z: 0, nv: 5, raca: 'chama' }; (s.basesCla ||= {})[B.k] = B;
  const C = s.cidadeDe(B); C.ale = 95;
  s.aplicarStatus(j); const v0 = j.st.vidaMax, d0 = j.st.danoFisico, c0 = j.st.critico;
  s.bonusCidadesPasso();
  ok(String(j.cidB.slice(0, 2)) === '0.15,0.03' && Math.abs(j.st.danoFisico / d0 - 1.15) < 1e-6 && Math.abs(j.st.critico - c0 - 0.03) < 1e-6 && j.st.vidaMax === Math.round(v0 * 1.15), `jogador com a Capital a 95%: dano x1,15, vida ${v0} -> ${j.st.vidaMax}, crítico +3`);
  ok(s.bfJogador(j).some((e) => e[0] === 'cid' && e[2] === 0.15), 'o ícone do bônus na barra de buffs');
  C.ale = 20; C.fome = 3; s.bonusCidadesPasso();
  ok(s.bfJogador(j).some((e) => e[0] === 'cid' && e[2] === -0.15 && e[5] === 'fome'), 'moral baixa: o ícone diz o porquê (fome)');
  C.fome = 0; C.ale = 95; s.bonusCidadesPasso();
  C.ale = 20; s.bonusCidadesPasso();
  ok(Math.abs(j.st.danoFisico / d0 - 0.85) < 1e-6, 'a cidade largou (Satisfação 20): moral baixa, dano x0,85');
  ok(String(s.cidadeInfo(B).bn) === '-0.15,-0.03,0.15,0.03', 'o painel da Cidade recebe o bônus e o teto');
  delete s.basesCla[B.k]; s.bonusCidadesPasso();
  ok(!j.cidB && Math.abs(j.st.danoFisico / d0 - 1) < 1e-6, 'sem cidade: nem bônus nem castigo');
  // o líder bot é um jogador normal: a mesma conta para o clã bot
  const CN = CLAS_NPC.find((o) => o.id === 'geada'), BN = s.baseDoClaNpc(CN), L = s.amigosIa.find((x) => x.AMIGA.id === CN.lider)?.amiga;
  BN.nv = 5; s.cidadeDe(BN).ale = 95;
  const corpo = L || { bot: true, prog: {} }, ia0 = s.amigoIaDe.bind(s);
  if (!L) s.amigoIaDe = (o) => (o === corpo ? { AMIGA: { id: CN.lider } } : ia0(o)); // sem rede o líder pode não ter corpo: um corpo de bot no lugar
  ok(s.cidadeDoCorpo(corpo) === BN && String(bonusCidade(s.cidadeDe(BN), 5)) === '0.15,0.03', `o líder bot da ${CN.n} é da cidade do clã dele e ganha o mesmo bônus`);
  const rec = { bot: true, prog: {} }; s.amigoIaDe = (o) => (o === rec ? { AMIGA: { id: 'r1', recruta: true, lider: j.conta } } : ia0(o)); s.basesCla[B.k] = B;
  ok(s.cidadeDoCorpo(rec) === B, 'o recruta do jogador é da cidade do líder dele');
}
