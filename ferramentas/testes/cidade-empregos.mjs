// Empregos na cidade (André 2026-12-19, proposta aprovada "pode fazer igualzinho como você sugeriu"): cada prédio tem vagas;
// só quem tem vaga produz o recurso do prédio; sem vaga o morador só cata comida e lenha a 1 por dia; desemprego demais
// entristece e expulsa; prédio de serviço sem gente não funciona (Armazém: obras na metade; taverna não serve; capela
// não alegra; Totem fechado); o Intendente enche comida e lenha primeiro; o líder bot constrói onde falta vaga.
// Uso: node ferramentas/testes/cidade-empregos.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { horaCidade, lerCidade, empregosCidade, efeitosPredios } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
// estes casos foram contados com as vagas antigas (3 por prédio de produção): o mecanismo é o mesmo com os números novos
for (const [t, v] of Object.entries({ lenhador: 3, pedreira: 3, pescador: 3, celeiro: 2, taverna: 2, armazem: 2 })) CIDADE.predios[t].vagas = v;
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const P = (t, i) => ({ t, lx: -30 + i * 9, lz: 20, r: 0 });
const cheio = { peixe: 100, grao: 100, carne: 100, lenha: 100 };

// o exemplo da proposta: 20 moradores = 16 trabalhadores; lenhador, pedreira, pescador e Armazém = 11 vagas, 5 sem
{
  const C = lerCidade({ mor: 20, arm: { ...cheio }, pr: ['lenhador', 'pedreira', 'pescador', 'armazem'].map(P) });
  const E = empregosCidade(C);
  ok(E.trab === 16 && E.vagas === 11 && E.com === 11 && E.sem === 5, `exemplo do Acampamento: ${E.com} com emprego, ${E.sem} sem (de ${E.trab}, ${E.vagas} vagas)`);
}
// o Intendente: com pouca comida, o pescador enche antes de tudo
{
  const C = lerCidade({ mor: 5, arm: { lenha: 100 }, pr: ['pedreira', 'pescador', 'armazem'].map(P) });
  const E = empregosCidade(C);
  ok(E.tipo.pescador > 0 && E.tipo.pescador >= (E.tipo.pedreira || 0), `comida curta: pescador primeiro (${JSON.stringify(E.tipo)})`);
}
// sem vaga ninguém produz pedra, madeira, metal nem tecido: só cata comida e lenha
{
  const C = lerCidade({ mor: 20, ale: 60, arm: { peixe: 1, grao: 1, carne: 1, lenha: 1 }, pr: [] });
  for (let h = 0; h < 24; h++) horaCidade(C, 1, 'pvp');
  ok(!C.arm.madeira && !C.arm.pedra && !C.arm.metal && !C.arm.tecido, `sem prédio: nada de material (${JSON.stringify(C.arm)})`);
  const C2 = lerCidade({ mor: 20, ale: 60, arm: {}, pr: [] });
  horaCidade(C2, 1, 'pvp');
  ok(CIDADE.comidas.some((k) => C2.arm[k] > 0) || C2.arm.lenha > 0 || C2.fome > 0, 'desempregado cata comida ou lenha');
}
// cada prédio rende o recurso dele
{
  const rende = (t) => { const C = lerCidade({ mor: 20, ale: 60, arm: { ...cheio }, pr: [P(t, 0)] }); const a = { ...C.arm }; horaCidade(C, 1, 'pvp'); return Object.fromEntries(['madeira', 'pedra', 'metal', 'tecido'].map((k) => [k, (C.arm[k] || 0) - (a[k] || 0)])); };
  ok(rende('lenhador').madeira > 0, 'lenhador: madeira');
  const pd = rende('pedreira'); ok(pd.pedra > 0 && pd.metal > 0 && pd.pedra > pd.metal, `pedreira: pedra e um pouco de metal (${JSON.stringify(pd)})`);
  ok(rende('celeiro').tecido > 0, 'celeiro: tecido');
}
// desemprego (Satisfação, André 2026-12-19): a parte Emprego vale 20 até 10% sem vaga, 15 até 25%, 5 até 50%, 0 acima
{
  const C = lerCidade({ mor: 20, ale: 60, arm: { ...cheio }, abrigo0: 4, pr: [0, 1, 2, 3].map((i) => P('casa', i)) }); // 16 trabalhadores, 0 vagas, casas para 20
  const m0 = C.mor;
  for (let h = 0; h < 12; h++) { horaCidade(C, 1, 'pvp'); Object.assign(C.arm, cheio); }
  ok(C.mor === m0 && C.ale === 50, `desemprego total: Satisfação 50 (só comida e moradia), a cidade para (${m0} -> ${C.mor}, ${C.ale})`);
  const alvo = (pr) => { const D = lerCidade({ mor: 20, ale: 0, arm: { ...cheio }, abrigo0: 5, pr: [0, 1, 2, 3].map((i) => P('casa', i)).concat(pr.map((t, i) => P(t, i + 4))) }); for (let h = 0; h < 60; h++) { horaCidade(D, 1, 'pvp'); Object.assign(D.arm, cheio); D.mor = 20; } return D.ale; };
  const a0 = alvo(['lenhador', 'lenhador', 'pedreira', 'pedreira', 'pescador', 'armazem']), a1 = alvo(['lenhador', 'pedreira', 'pescador', 'armazem']), a2 = alvo([]);
  ok(a0 > a1 && a1 > a2 && a2 === 50, `Satisfação: poucos sem vaga ${a0}, mais ${a1}, todos ${a2}`);
}
// serviço sem gente: capela não alegra; Armazém vazio = obras na metade
{
  const sem = lerCidade({ mor: 0, pr: [{ t: 'capela', lx: 0, lz: 20, r: 0 }] }), com = lerCidade({ mor: 10, pr: [{ t: 'capela', lx: 0, lz: 20, r: 0 }] });
  ok(efeitosPredios(sem).alegria === 0 && efeitosPredios(com).alegria === CIDADE.predios.capela.alegria, 'capela só alegra com gente');
  // o pescador leva 1 (a comida primeiro): com 3 moradores sobra 1 para o Armazém, com 5 sobram 2
  const obra = (mor) => { const C = lerCidade({ mor, arm: { ...cheio }, abrigo0: 5, pr: [P('armazem', 0), P('pescador', 1), { t: 'casa', lx: 20, lz: 0, r: 0, obra: 2 }] }); horaCidade(C, 1, 'pvp'); return C.pr[2].obra; };
  ok(obra(5) === 1 && obra(3) === 1.25, `obra: Armazém com 2 = 1 h por hora (${2 - obra(5)}), com 1 = ${2 - obra(3)} h`);
}
// no servidor: taverna sem gente não serve; Totem sem gente fechado; o líder bot constrói onde falta vaga; o painel
{
  const s = new Simulacao(MAPA_CLAREIRA);
  const j = s.adicionarJogador('A', 'Ana', undefined, { conta: 7 });
  j.criando = false; j.ciente = true; j.prog.nivel = 40;
  s.cla('A', { acao: 'fundar', nome: 'Vila' });
  const c = j.prog.cla; c.nv = 5; c.cofre = 1e6;
  const K = s.chaveBase(j);
  s.basesCla[K] = { k: K, x: 760, z: 100, raca: 'chama', n: c.n, dono: j.conta, nomeDono: 'Ana', nv: 5, taxa: Date.now(), c: Date.now(), donos: {} };
  const B = s.basesCla[K], C = s.cidadeDe(B);
  delete C.gov; C.pr = [{ t: 'taverna', lx: 20, lz: 0, r: 0 }, { t: 'totem', lx: -20, lz: 0, r: 0 }];
  C.mor = 1; // 0 trabalhadores
  const [tx, tz] = [B.x + 20, B.z + CIDADE.predios.taverna.dentro.taverneiro[1]];
  ok(!s.tavernaPerto(tx, tz) && !s.totensCidade().length, 'sem gente: taverna não serve e Totem fechado');
  C.mor = 10;
  ok(s.tavernaPerto(tx, tz) && s.totensCidade().length === 1, 'com gente: taverna serve e Totem abre');
  const I = s.cidadeInfo(B);
  ok(I.emp && I.emp.trab === 8 && I.emp.com === 3 && I.emp.sem === 5 && I.pr[0].tb === 2 && I.pr[0].vg === 2, `painel: ${JSON.stringify(I.emp)}, taverna ${I.pr[0].tb}/${I.pr[0].vg}`);
  // o líder bot: muita gente sem vaga e comida farta = constrói lenhador, pedreira ou pescador
  C.pr = [{ t: 'armazem', lx: 0, lz: -14, r: 0 }, { t: 'poco', lx: 14, lz: 14, r: 0 }]; C.abrigo0 = 999; C.mor = 20; C.esp = {};
  Object.assign(C.arm, { madeira: 500, pedra: 500, ...cheio });
  for (let i = 0; i < 3; i++) s.obraBotCidade(B), C.pr.forEach((p) => delete p.obra);
  const tipos = C.pr.map((p) => p.t);
  ok(['lenhador', 'pedreira', 'pescador'].every((t) => tipos.includes(t)), `bot construiu onde falta vaga (${tipos.join(', ')})`);
}
