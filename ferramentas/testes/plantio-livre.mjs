// Plantio do dia no Livre (André 2026-12-01: "a primeira iniciativa de qualquer recruta, quando está no modo livre, é
// plantar as 8, 10 árvores que eles têm direito por dia"): no Livre o recruta planta primeiro a cota do dia
// (PLANTIO_LIVRE.n (4 por dia desde 24/12)) nas áreas de plantio, sem passar das PLANTIO.mudasMax mudas crescendo; com ordem, não; fora do jogo
// (online = offline) também planta.
// Uso: node ferramentas/testes/plantio-livre.mjs
import { Simulacao, MAPA_CLAREIRA, PLANTIO, PLANTIO_LIVRE, ARVORES_PLANTIO } from '../../shared/index.js';
import { diaDiarias } from '../../shared/diarias.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
ok(PLANTIO_LIVRE.n === 4 && PLANTIO.mudasMax === 10, 'cota do dia 4 (André 24/12), limite de mudas 10 (igual a todos)');

// relógio fixo no meio-dia de Brasília de hoje: perto da meia-noite as 3 h "fora do jogo" pegavam dois dias (duas cotas,
// 20 em vez de 10) e o teste falhava sem o jogo ter mudado (main 02/12 00:06)
const MEIO_DIA = Date.parse(diaDiarias(Date.now()) + 'T15:00:00Z');
const novo = () => {
  const s = new Simulacao(MAPA_CLAREIRA); s.relogioMs = () => MEIO_DIA;
  const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
  a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 30;
  const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); a.x = r.x + 1; a.z = r.z;
  s.cla('A', { acao: 'fundar', nome: 'Arvoredo' }); a.prog.cla.nv = 2; // vaga (André 2026-12-03: Nv 1 = 0)
  s.cla('A', { acao: 'recrutar', tier: 'recruta' });
  const [m1] = a.prog.cla.m, x1 = s.recrutasNoMundo(a).find((x) => x.AMIGA.id === m1.id), b = x1.amiga;
  b.prog.vigor = { v: 100, t: Date.now(), m: 100 }; b.prog.ouro = 1000;
  const minhas = () => [...s.plantadas.values()].filter((P) => P.dono === b.conta);
  return { s, a, m1, x1, b, minhas };
};

// 1) no Livre: planta a cota do dia primeiro e para nela
{
  const { s, m1, x1, b, minhas } = novo();
  ok(!m1.fn || m1.fn.k === 'livre', 'recruta novo está no Livre');
  ok(x1.plantioDiaFaltaAmiga(b, true) === 4, `falta plantar 4 hoje (${x1.plantioDiaFaltaAmiga(b, true)})`);
  let viuFase = false;
  for (let i = 0; i < 16000 && minhas().length < 4; i++) { s.passo(0.25); if (b.ia.av?.fase === 'plantarDia') viuFase = true; s.eventos = []; }
  ok(viuFase, 'saiu para plantar (fase plantarDia)');
  ok(minhas().length === 4, `plantou 4 no Livre (${minhas().length})`);
  ok(minhas().every((P) => !P.lote), 'nas áreas de plantio');
  for (let i = 0; i < 2000; i++) { s.passo(0.25); s.eventos = []; }
  ok(minhas().length === 4, `não passa da cota do dia (${minhas().length})`);
  ok(x1.plantioDiaFaltaAmiga(b, true) === 0, 'cota do dia fechada');
  // cresceram, mas é o mesmo dia: não planta mais hoje
  for (const P of minhas()) P.quando -= 1; // ainda hoje
  ok(x1.plantioDiaFaltaAmiga(b, true) === 0, 'mesmo dia: espera amanhã');
  // virou o dia (as de ontem já cresceram): cota nova
  for (const P of minhas()) P.quando -= 86400e3 + ARVORES_PLANTIO.carvalho.h * 3600e3;
  b.prog.vigor = { v: 100, t: Date.now(), m: 100 };
  ok(x1.plantioDiaFaltaAmiga(b, true) === 4, 'dia novo: mais 4');
}

// 2) com ordem do líder: não planta por conta própria
{
  const { s, m1, x1, b, minhas } = novo();
  s.cla('A', { acao: 'funcao', id: m1.id, fn: { k: 'grind' } });
  ok(m1.fn?.k === 'grind', 'ordem de grind vale');
  ok(x1.plantioDiaFaltaAmiga(b, true) === 0, 'com ordem: nada de plantio do dia');
  for (let i = 0; i < 400; i++) { s.passo(0.25); s.eventos = []; }
  ok(minhas().length === 0, `com ordem não plantou (${minhas().length})`);
}

// 3) as do dia são sem exceção: usa o vigor dele (não só os 20% do Livre); sem nenhum vigor, espera voltar
{
  const { x1, b } = novo();
  b.prog.vigor = { v: 50, t: Date.now(), m: 100 };
  ok(x1.plantioDiaFaltaAmiga(b, true) === 4, 'com metade do vigor: planta as 4');
  b.prog.vigor = { v: 0, t: Date.now(), m: 100 };
  ok(x1.plantioDiaFaltaAmiga(b, true) === 0, 'sem vigor nenhum: espera o vigor voltar');
}

// 3b) sem ouro dele: o cofre do clã paga a semente
{
  const { a, x1, b, minhas } = novo();
  b.prog.ouro = 0; a.prog.cla.cofre = 500;
  const n = x1.plantioForaAmiga(3 * 3600e3);
  ok(n === 4 && a.prog.cla.cofre < 500, `sem ouro dele, o clã pagou as 4 sementes (${n}, cofre ${a.prog.cla.cofre})`);
}

// 3c) jogador: sem limite de mudas crescendo (André 2026-12-01: "se eu quiser plantar 100 árvores num dia, eu posso")
{
  const { s, a } = novo();
  a.prog.mochila = a.prog.mochila.map(() => null); a.prog.mochila[0] = { k: 'semente_betula', n: 30 };
  a.prog.vigor = { v: 500, t: Date.now(), m: 500 };
  let n = 0;
  const { QUADRADOS_PLANTIO, lugarNoQuadrado } = await import('../../shared/plantio.js');
  for (const key of QUADRADOS_PLANTIO.keys()) {
    if (n >= 15) break;
    const [i, k] = key.split(',').map(Number); if (!s.quadradoArvoreLivre(i, k, false)) continue;
    const l = lugarNoQuadrado(i, k, false); a.x = l.x; a.z = l.z; a.chao = true;
    const antes = s.plantadas.size; s.plantarArvore('A', { s: 'betula', x: l.x, z: l.z, q: true }); if (s.plantadas.size > antes) n++;
  }
  ok(n === 15, `jogador plantou 15 mudas seguidas, sem teto de 10 (${n})`);
}

// 4) fora do jogo (online = offline): no Livre planta a cota
{
  const { x1, b, minhas } = novo();
  const n = x1.plantioForaAmiga(3 * 3600e3);
  ok(n === 4 && minhas().length === 4, `fora do jogo plantou a cota (${n})`);
  ok(x1.plantioForaAmiga(3 * 3600e3) === 0, 'fora de novo no mesmo dia: nada');
  ok(b.prog.ouro < 1000, `pagou as sementes (${b.prog.ouro})`);
}
