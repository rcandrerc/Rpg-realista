// Vagas por prédio (André 2026-12-19: "eu vou lá no prédio da madeireira e escolho quantos vão trabalhar lá com um
// slotzinho... e aí fica o percentual de produção"): acao 'cidadeVagas' { i, t: n } deixa n vagas abertas no prédio i;
// quem sobra vai para outro prédio ou fica sem vaga; a produção cai na mesma proporção.
// Uso: node ferramentas/testes/cidade-vagas-predio.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { lerCidade, empregosCidade, rendaHora, gentePredios } from '../../shared/cidade.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
// estes casos foram contados com as vagas antigas (3 por prédio de produção): o mecanismo é o mesmo com os números novos
for (const [t, v] of Object.entries({ lenhador: 3, pedreira: 3, pescador: 3, celeiro: 2, taverna: 2, armazem: 2 })) CIDADE.predios[t].vagas = v;
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const P = (t, i, q) => ({ t, lx: -30 + i * 9, lz: 20, r: 0, ...(q != null ? { q } : {}) });
const cheio = { peixe: 100, grao: 100, carne: 100, lenha: 100 };
// fechar vagas na pedreira: menos gente lá, mais na outra, produção proporcional
{
  const pr = (q) => ['pescador', 'lenhador', 'armazem'].map((t, i) => P(t, i)).concat([P('pedreira', 3, q), P('pedreira', 4)]);
  const todas = lerCidade({ mor: 30, arm: { ...cheio }, pr: pr() }), uma = lerCidade({ mor: 30, arm: { ...cheio }, pr: pr(1) });
  const Et = empregosCidade(todas), Eu = empregosCidade(uma);
  ok(Et.n[3] === 3 && Eu.n[3] === 1, `pedreira com 1 vaga aberta: 1 trabalhando (antes ${Et.n[3]})`);
  ok(Eu.vagas === Et.vagas - 2, 'as vagas fechadas saem da conta');
  const pt = rendaHora(todas, 'pvp').pedra, pu = rendaHora(uma, 'pvp').pedra;
  ok(Math.abs(pu / pt - 4 / 6) < 0.01, `produção proporcional: ${pu.toFixed(3)} / ${pt.toFixed(3)} (4 de 6 na pedreira)`);
  ok(JSON.stringify(gentePredios(uma).em.find((e) => e[0] === 3)) === '[3,1,3,1]', `bonequinhos levam as vagas abertas: ${JSON.stringify(gentePredios(uma).em)}`);
  const zero = lerCidade({ mor: 30, arm: { ...cheio }, pr: pr(0) });
  ok(empregosCidade(zero).n[3] === 0, 'vaga 0: prédio parado');
}
// o banco: q só de 0 até vagas - 1 (todas abertas = sem q)
{
  const C = lerCidade({ mor: 5, pr: [P('pedreira', 0, 2), P('pedreira', 1, 3), P('pedreira', 2, -1), P('casa', 3, 0), P('lenhador', 4, 1.5)] });
  ok(C.pr[0].q === 2 && C.pr[1].q == null && C.pr[2].q == null && C.pr[3].q == null && C.pr[4].q == null, `q lido: ${JSON.stringify(C.pr.map((p) => p.q))}`);
}
// no servidor
{
  const s = new Simulacao(MAPA_CLAREIRA);
  const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
  a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
  s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
  const pc = acharLugarBase(-6, 1, 'chama', []);
  a.x = pc.x; a.z = pc.z;
  s.cla('A', { acao: 'base' });
  const B = s.baseDe(a), C = B.cidade;
  delete C.gov; C.pr.push(P('lenhador', 1)); const i = C.pr.length - 1;
  s.cla('A', { acao: 'cidadeVagas', i, t: 1 });
  ok(C.pr[i].q === 1, 'cidadeVagas fecha 2 vagas');
  ok(s.cidadeInfo(B).pr[i].ab === 1, 'o painel recebe as vagas abertas');
  s.cla('A', { acao: 'cidadeVagas', i, t: 9 });
  ok(C.pr[i].q == null, 'abrir todas tira o q');
  const salvo = JSON.parse(JSON.stringify(s.basesCla)); s.cla('A', { acao: 'cidadeVagas', i, t: 0 });
  const s2 = new Simulacao(MAPA_CLAREIRA); s2.carregarBases(JSON.parse(JSON.stringify(s.basesCla)));
  ok(s2.basesCla[B.k].cidade.pr[i].q === 0, 'o 0 volta do banco');
}
