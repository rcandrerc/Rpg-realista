// Passes das dungeons na bancada de trabalho (André 2026-12-14: "colocar a feita na mesa de trabalho... numa área
// específica, para as pessoas acharem fácil"). Os 6 passes saem em qualquer bancada (a pública da Rosa, na Vila da
// Clareira), com o material do selo; longe da bancada não sai; o Gaspar e o selo continuam iguais.
// Uso: node ferramentas/testes/passes-bancada.mjs
import { Simulacao, MAPA_CLAREIRA, ITENS } from '../../shared/index.js';
import { DUNGEONS, MESA_PASSES, CAVERNA_DUNGEON } from '../../shared/dados.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), T = s.terreno;
const j = s.adicionarJogador('A', 'Ana');
const contar = (k) => j.prog.mochila.reduce((t, o) => t + (o?.k === k ? (o.n || 1) : 0), 0);
const encher = (usa) => { for (const [k, n] of Object.entries(usa)) j.prog.mochila[j.prog.mochila.indexOf(null)] = { k, n }; };
const avisos = () => s.eventos.filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ');

ok(MESA_PASSES.ligada && DUNGEONS.length === 6, `6 dungeons com passe (${DUNGEONS.length})`);
ok(DUNGEONS.every((G) => ITENS[G.passe.k] && G.passe.usa), 'todo passe existe e tem material');

// longe da bancada: não faz
const G = DUNGEONS.find((g) => g.passe.k === 'passe_velados');
encher(G.passe.usa);
s.eventos = [];
s.item('A', { acao: 'fazer_passe', k: 'passe_velados' });
ok(contar('passe_velados') === 0 && contar('fragmento') === G.passe.usa.fragmento, 'longe da bancada não faz: ' + avisos());

// na bancada da Rosa (pública, Vila da Clareira)
const B = MAPA_CLAREIRA.estacoes.find((e) => e.id === 'pub_bancada');
Object.assign(j, { x: B.x + 1.2, z: B.z, y: T.altura(B.x + 1.2, B.z) });
s.eventos = [];
s.item('A', { acao: 'fazer_passe', k: 'passe_velados' });
ok(contar('passe_velados') === 1 && contar('fragmento') === 0 && contar('selo_partido') === 0, 'na bancada da Rosa fez o passe e gastou o material: ' + avisos());

// sem material: avisa o que falta e não gasta nada
s.eventos = [];
s.item('A', { acao: 'fazer_passe', k: 'passe_vesper' });
ok(contar('passe_vesper') === 0 && /Falta/.test(avisos()), 'sem material avisa: ' + avisos());

// todos os 6 saem na bancada
for (const D of DUNGEONS) {
  encher(D.passe.usa);
  const antes = contar(D.passe.k);
  s.item('A', { acao: 'fazer_passe', k: D.passe.k });
  ok(contar(D.passe.k) === antes + 1, `${ITENS[D.passe.k].nome} sai na bancada`);
}

// passe que não existe: nada acontece
s.eventos = [];
s.item('A', { acao: 'fazer_passe', k: 'espada' });
ok(contar('espada') === 0, 'só passe de dungeon');

// Gaspar continua igual (sem k): longe dele avisa do Gaspar
s.eventos = [];
encher(CAVERNA_DUNGEON.passe);
const n0 = contar('passe_caverna');
s.item('A', { acao: 'fazer_passe' });
ok(contar('passe_caverna') === n0 && /Gaspar/.test(avisos()), 'sem k segue o caminho do Gaspar: ' + avisos());

// presente de 50 passes de cada para testar (André 2026-12-14): só a conta dele, uma vez
{
  const { PRESENTE_PASSES } = await import('../../shared/dados.js');
  const { progressoValido } = await import('../../shared/progresso.js');
  ok(PRESENTE_PASSES.v === null, 'presente dos passes desligado (André 14/12: era só uma vez)');
  PRESENTE_PASSES.v = 'teste'; // liga só aqui para conferir a regra
  const s2 = new Simulacao(MAPA_CLAREIRA);
  const a = s2.adicionarJogador('T', 'Yukmei', undefined, { testador: true });
  const c = (k) => a.prog.mochila.reduce((t, o) => t + (o?.k === k ? (o.n || 1) : 0), 0);
  ok(DUNGEONS.every((G) => c(G.passe.k) === PRESENTE_PASSES.n), `testador ganhou ${PRESENTE_PASSES.n} de cada passe`);
  s2.presentePasses(a);
  ok(DUNGEONS.every((G) => c(G.passe.k) === PRESENTE_PASSES.n), 'não ganha de novo');
  // a marca sobrevive ao salvar e carregar (o bug: progressoValido jogava fora presPasses e o presente vinha a cada entrada)
  const s3 = new Simulacao(MAPA_CLAREIRA);
  const a2 = s3.adicionarJogador('T', 'Yukmei', undefined, { testador: true, progresso: JSON.parse(JSON.stringify(progressoValido(a.prog))) });
  ok(DUNGEONS.every((G) => a2.prog.mochila.reduce((t, o) => t + (o?.k === G.passe.k ? (o.n || 1) : 0), 0) === PRESENTE_PASSES.n), 'saiu e entrou de novo: não ganha outra vez');
  PRESENTE_PASSES.v = null;
  const b = s2.adicionarJogador('O', 'Outro');
  ok(DUNGEONS.every((G) => b.prog.mochila.every((o) => o?.k !== G.passe.k)), 'outra conta não ganha nada');
}
