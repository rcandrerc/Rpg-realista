// O MERCADO da cidade (André 2026-12-20: "cada prédio que gera emprego agora gera ônus / salário dos habitantes; no mercado
// os moradores compram a lenha e a comida e tudo que precisam para viver, então o governador tem que achar o equilíbrio
// para que não fique no vermelho... mostrar em cada prédio os salários e no mercado os itens com alta ou baixa demanda,
// e no menu da cidade faturamento / gastos"). Sem rede. Uso: node ferramentas/testes/cidade-mercado.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE } from '../../shared/index.js';
import { lerCidade, horaCidade, salarioDe, salariosCidade, precoItem, demandaItem, financasCidade, alertaCidade, motivoSatisfacao, empregosCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const M = CIDADE.mercado, P = (t, i) => ({ t, lx: -40 + i * 3, lz: 0 });
const cheio = { peixe: 60, grao: 60, carne: 60, lenha: 40, madeira: 100, pedra: 100, tecido: 20 };
// cx: o ouro do cofre do clã que passoCidades põe na cidade antes das horas (aqui, à mão; lerCidade não guarda)
const aldeia = (d = {}) => Object.assign(lerCidade({ mor: 40, ale: 70, arm: { ...cheio }, pr: [...Array(10)].map((_, i) => P('casa', i)).concat(['lenhador', 'pescador', 'pescador', 'pedreira', 'celeiro', 'poco', 'ferraria', 'venda', 'armazem'].map((t, i) => P(t, i + 10))), ...d }), { cx: d.cx ?? 500 });

// os números
ok(M.salario.base > 0 && M.salario.ferraria > M.salario.base && M.niveis[M.nivel] === 1, `salário de base ${M.salario.base} por dia, ofícios ${M.salario.ferraria}, nível padrão 100%`);
ok(M.preco.comida > 0 && M.preco.lenha > 0 && M.preco.tecido > 0, `preços: comida ${M.preco.comida}, lenha ${M.preco.lenha}, tecido ${M.preco.tecido}`);
// ninguém ganha ouro de começo (André 2026-12-20: "não começa com 100 de ouro, não"): a bolsa do povo começa vazia e a
// cidade não guarda cofre próprio (o dinheiro é o do cofre do clã)
{ const C = lerCidade({ mor: 10, cx: 300 }); ok(!C.pou && C.cx === undefined, 'cidade nova: bolsa do povo vazia, sem cofre próprio salvo'); }

// salário: por trabalhador, pelo prédio e pelo nível; só quem tem vaga recebe
{
  const C = aldeia(), Em = empregosCidade(C), S = salariosCidade(C, Em);
  ok(Math.abs(S.total - Object.values(S.por).reduce((a, v) => a + v[2], 0)) < 1e-9 && S.por.lenhador[1] === M.salario.base && S.por.ferraria[1] === M.salario.ferraria, `salários do dia ${S.total.toFixed(1)}: lenhador ${S.por.lenhador[1]}, ferraria ${S.por.ferraria[1]}`);
  C.ns = 0; ok(Math.abs(salarioDe(C, 'lenhador') - M.salario.base * M.niveis[0]) < 1e-9, 'nível de salário 60%');
}
// preço e demanda: pouco estoque = alta (caro), muito = baixa (barato)
{
  const C = aldeia({ arm: { peixe: 5, grao: 0, carne: 0, lenha: 400, tecido: 10 } });
  ok(demandaItem(C, 'comida') === 'alta' && precoItem(C, 'comida') === M.preco.comida * M.demanda.caro, `comida acabando: demanda alta, preço ${precoItem(C, 'comida')}`);
  ok(demandaItem(C, 'lenha') === 'baixa' && precoItem(C, 'lenha') === M.preco.lenha * M.demanda.barato, `lenha sobrando: demanda baixa, preço ${precoItem(C, 'lenha')}`);
  C.np = 4; ok(Math.abs(precoItem(C, 'lenha') - M.preco.lenha * M.demanda.barato * M.niveis[4]) < 1e-9, 'nível de preço 150%');
}
// o dinheiro anda em círculo: o cofre paga os salários, o povo compra no mercado e o dinheiro volta
{
  const C = aldeia(), total0 = C.cx + (C.pou || 0);
  horaCidade(C, 2, 'segura');
  ok(Math.abs(C.cx + C.pou - total0) < 0.01, `ninguém cria ouro: cofre + bolsa ${total0} -> ${(C.cx + C.pou).toFixed(2)}`);
  for (let h = 0; h < 48; h++) horaCidade(C, 2, 'segura');
  ok(!C.fome && !C.pob && !C.atr, `aldeia com celeiro e salário de 100%: ninguém passa fome nem fica sem salário (cofre ${C.cx}, bolsa ${C.pou})`);
  const F = financasCidade(C);
  ok(F.fat > 0 && F.gas > 0 && F.itens.length === 3 && F.itens.every((i) => i.length === 5), `a conta do dia: entra ${F.fat.toFixed(1)}, sai ${F.gas.toFixed(1)}`);
}
// sem ouro no cofre: o salário atrasa, a parte "emprego" da Satisfação zera e o Tesoureiro avisa
{
  const C = aldeia({ cx: 0 });
  horaCidade(C, 3, 'segura');
  ok(C.atr === 1 && C.sp[2] === 0 && /Tesoureiro: falta ouro para os salários/.test(alertaCidade(C, 3)) && motivoSatisfacao(C) === 'salario', `cofre vazio: ${alertaCidade(C, 3)}`);
}
// sem ouro para o salário: quem não recebe não trabalha (a produção para) e volta a catar a própria comida: ninguém passa fome
{
  const C = aldeia({ pou: 0, cx: 0 }), R0 = { ...C.arm };
  for (let h = 0; h < 3; h++) horaCidade(C, 2, 'segura');
  ok(C.atr === 3 && !C.fome && (C.arm.pedra || 0) === R0.pedra, `cofre vazio 3 h: salário atrasado, sem fome, a pedreira parou (pedra ${R0.pedra} -> ${C.arm.pedra || 0})`);
}
// o povo com salário mas sem dinheiro para os preços: come e se aquece só o que pagou (fome e frio)
{
  const C = aldeia({ pou: 0, ns: 0, np: 4, arm: { peixe: 5, grao: 0, carne: 0, lenha: 2, madeira: 100, pedra: 100 } });
  for (let h = 0; h < 3; h++) horaCidade(C, 2, 'segura');
  ok(C.pob === 1 && C.fome > 0 && motivoSatisfacao(C) === 'dinheiro', `salário 60% e preço 150% com comida acabando: o povo não paga o básico (fome ${C.fome} h)`);
}
// quem está sem vaga cata a própria comida: a cidade sem emprego nenhum não passa fome por falta de dinheiro
{
  const C = lerCidade({ mor: 20, ale: 60, abrigo0: 4, pou: 0, arm: { ...cheio }, pr: [0, 1, 2, 3].map((i) => P('casa', i)) });
  for (let h = 0; h < 24; h++) { horaCidade(C, 1, 'pvp'); Object.assign(C.arm, cheio); }
  ok(!C.fome && !C.pob, 'sem emprego nenhum, o povo come o que cata');
}
// o governador: salário mais baixo = o cofre enche; mais alto = esvazia (o equilíbrio é dele)
{
  const roda = (ns) => { const C = aldeia({ ns }); for (let h = 0; h < 72; h++) horaCidade(C, 2, 'segura'); return C.cx; };
  const baixo = roda(0), alto = roda(4);
  ok(baixo > alto, `3 dias: salário 60% deixa ${baixo.toFixed(0)} no cofre, 150% deixa ${alto.toFixed(0)}`);
}
// no servidor: as ações do governador, o painel, o desenho e o líder bot cuidando igual
{
  const s = new Simulacao(MAPA_CLAREIRA);
  s.carregarClasNpc(null); s.passoBasesNpc();
  const j = s.adicionarJogador('G', 'Gov', undefined, { conta: 9100 }); j.criando = false;
  const B = { k: s.chaveBase(j), dono: j.conta, x: 0, z: 0, nv: 2, raca: 'chama' }; (s.basesCla ||= {})[B.k] = B;
  const C = s.cidadeDe(B); Object.assign(C, aldeia());
  j.prog.cla = { n: 'Teste', c: Date.now(), cofre: 0, sem: Date.now() + 1e9, m: [], log: [], nv: 2 };
  let msg = ''; const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para === 'G') msg = e.texto; return ev0(e); };
  s.cla('G', { acao: 'cidadeSalario', n: 1 }); ok(C.ns === 1 && /Salário: 80%/.test(msg), `ação do salário: ${msg}`);
  s.cla('G', { acao: 'cidadePreco', n: 3 }); ok(C.np === 3 && /Preço do mercado: 120%/.test(msg), `ação do preço: ${msg}`);
  s.cla('G', { acao: 'cidadeSalario', n: 9 }); ok(C.ns === 1, 'nível fora da lista não muda nada');
  j.prog.cla.cofre = 700; j.prog.ouro = 5000;
  const fin = s.cidadeInfo(B).fin;
  ok(fin && fin.cx === 700 && fin.ns === 1 && fin.np === 3 && Array.isArray(fin.it) && Array.isArray(fin.sal) && fin.fat >= 0 && fin.gas > 0, `painel: cofre do clã ${fin.cx}, entra ${fin.fat}, sai ${fin.gas}`);
  // o dinheiro é o do cofre do clã (André 2026-12-20: "o único dinheiro que é descontado é o que tá no baú do Armazém"): o ouro
  // do herói não muda
  const cofre0 = j.prog.cla.cofre; C.t = Date.now() - 5 * 3600e3; C.on = Date.now(); delete C.gov; delete C.cx; delete C.ns; C.np = 0; // salário 100% e preço 60%: no vermelho
  s.passoCidades();
  ok(j.prog.ouro === 5000 && j.prog.cla.cofre !== cofre0 && C.cx === undefined, `5 h de cidade: cofre ${cofre0} -> ${j.prog.cla.cofre}, o ouro do herói fica ${j.prog.ouro}`);
  // dono fora do jogo: a conta anda guardada e entra no cofre quando ele volta
  s.jogadores.delete('G'); const od = C.od; C.t = Date.now() - 3 * 3600e3; C.on = Date.now();
  s.passoCidades();
  ok(C.od === od && C.pend < 0, `fora do jogo: ${C.pend} guardado para acertar (limite ${od})`);
  s.jogadores.set('G', j); const antes = j.prog.cla.cofre, pend = Math.trunc(C.pend); s.acertarCarteira(B);
  ok(j.prog.cla.cofre === Math.max(0, antes + pend) && !C.pend, `voltou: o cofre acerta (${antes} -> ${j.prog.cla.cofre})`);
  const mk = s.cidadeDesenho(B).mk;
  ok(mk && mk.sb.lenhador === Math.round(salarioDe(C, 'lenhador') * 10) / 10 && mk.it.length === 3, 'janelinha: salário de cada prédio e o mercado no Armazém');
  // o líder bot: no vermelho baixa o salário
  const CN = CLAS_NPC.find((o) => o.id === 'geada'), BN = s.baseDoClaNpc(CN), CB = s.cidadeDe(BN);
  Object.assign(CB, aldeia({ ns: 4, cx: 50 })); delete CB.gm; delete CB.gov; // a Casa do Governador pronta
  s.governarMercado(BN);
  ok(CB.ns === 3, `líder bot no vermelho com salário 150%: baixa para ${Math.round(M.niveis[CB.ns] * 100)}%`);
  ok(!s.governarMercado(BN), 'e só volta a olhar depois de algumas horas');
}
