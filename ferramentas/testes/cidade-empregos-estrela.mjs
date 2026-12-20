// Empregos parte 2 (André 2026-12-19, proposta aprovada): estrela de prioridade num tipo de prédio (acao 'cidadePrio')
// que o Intendente enche logo depois do mínimo de comida e lenha; os bonequinhos (gente/vagas) vão no desenho da
// cidade para o app pôr em cima de cada prédio.
// Uso: node ferramentas/testes/cidade-empregos-estrela.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { lerCidade, empregosCidade, gentePredios } from '../../shared/cidade.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const P = (t, i) => ({ t, lx: -30 + i * 9, lz: 20, r: 0 });
const cheio = { peixe: 100, grao: 100, carne: 100, lenha: 100 };

// poucos trabalhadores: sem estrela a ordem do Intendente deixa a pedreira sem ninguém; com estrela ela enche primeiro
{
  const pr = ['lenhador', 'pescador', 'armazem', 'ferraria', 'pedreira'].map(P);
  const sem = empregosCidade(lerCidade({ mor: 5, arm: { ...cheio }, pr }));
  const com = empregosCidade(lerCidade({ mor: 5, arm: { ...cheio }, pr, prio: ['pedreira'] }));
  ok((com.tipo.pedreira || 0) > (sem.tipo.pedreira || 0), `estrela na pedreira: ${sem.tipo.pedreira || 0} -> ${com.tipo.pedreira || 0} trabalhando`);
  const fome = empregosCidade(lerCidade({ mor: 5, arm: { lenha: 100 }, pr, prio: ['pedreira'] }));
  ok(fome.tipo.pescador > 0, 'com a comida curta, o pescador ainda vem antes da estrela');
}
// o banco só guarda tipos com vaga e no máximo CIDADE.empregos.estrelas
{
  const C = lerCidade({ mor: 5, prio: ['casa', 'pedreira', 'pedreira', 'lenhador', 'pescador', 'celeiro', 'xx'] });
  ok(JSON.stringify(C.prio) === JSON.stringify(['pedreira', 'lenhador', 'pescador']), `prio lida: ${JSON.stringify(C.prio)}`);
}
// os bonequinhos: [i, gente, vagas] dos prédios prontos com vaga
{
  const C = lerCidade({ mor: 10, arm: { ...cheio }, pr: [P('casa', 0), P('lenhador', 1), { ...P('pedreira', 2), obra: 3 }], prio: ['lenhador'] });
  const G = gentePredios(C);
  ok(G.em.length === 1 && G.em[0][0] === 1 && G.em[0][2] === CIDADE.predios.lenhador.vagas && G.prio[0] === 'lenhador', `bonequinhos: ${JSON.stringify(G)}`);
}
// no servidor: a ação marca e desmarca, o desenho e o painel recebem
{
  const s = new Simulacao(MAPA_CLAREIRA);
  const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
  a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
  s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
  const pc = acharLugarBase(-6, 1, 'chama', []);
  a.x = pc.x; a.z = pc.z;
  s.cla('A', { acao: 'base' });
  const B = s.baseDe(a), C = B.cidade;
  delete C.gov; C.pr.push(P('lenhador', 1));
  s.cla('A', { acao: 'cidadePrio', t: 'lenhador' });
  ok(JSON.stringify(C.prio) === '["lenhador"]', 'cidadePrio marca a estrela');
  ok(s.cidadeDesenho(B).prio?.[0] === 'lenhador' && Array.isArray(s.cidadeDesenho(B).em), 'o desenho leva a estrela e os bonequinhos');
  ok(s.cidadeInfo(B).prio[0] === 'lenhador', 'o painel recebe a estrela');
  s.cla('A', { acao: 'cidadePrio', t: 'casa' });
  ok(C.prio.length === 1, 'casa não tem vaga: sem estrela');
  for (const t of ['pescador', 'pedreira', 'celeiro']) s.cla('A', { acao: 'cidadePrio', t });
  ok(C.prio.length === CIDADE.empregos.estrelas, `no máximo ${CIDADE.empregos.estrelas} estrelas`);
  s.cla('A', { acao: 'cidadePrio', t: 'lenhador' });
  ok(!C.prio.includes('lenhador'), 'tocar de novo tira a estrela');
}
