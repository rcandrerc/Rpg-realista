// Árvores e a cidade do clã (André 2026-12-26): a diária de 4 é na fazenda pública para todo bot; a ordem "Plantar árvores" de
// qualquer líder planta na cidade do próprio clã (cheia: na fazenda); a árvore da cidade é só do clã, e bot só corta com ordem de lenha do líder; e a
// casa de cada bot é a cidade do clã DELE (antes um clã valia para todos por 10 s).
// Uso: node ferramentas/testes/plantio-cidade.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, ARVORES_PLANTIO } from '../../shared/index.js';
import { FAZENDAS_PLANTIO, CIDADE, PLANTIO } from '../../shared/dados.js';
import { casaCidadeBot } from '../../shared/regra-bot.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const gov = { cidade: { pr: [] } }, G = CLAS_NPC.find((C) => C.lider === 'gael'), D = CLAS_NPC.find((C) => C.lider === 'dario');
s.carregarBases({ ['n' + G.id]: { x: 922, z: 601, raca: 'geada', nv: 4, n: G.n, ...gov }, ['n' + D.id]: { x: 142, z: -283, raca: 'chama', nv: 4, n: D.n, ...gov }, jc1: { x: 282, z: 217, raca: 'chama', nv: 2, n: 'Arvoredo', dono: 'c1', ...gov } });
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }); a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 30;
s.carregarClasNpc(null);
for (const x of s.amigosIa) x.amigaEntrar?.('A', false);
const naFazenda = (q) => FAZENDAS_PLANTIO.some((f) => Math.hypot(f.x - q.x, f.z - q.z) <= f.r + 4), dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const lider = (id) => s.amigosIa.find((x) => x.AMIGA.id === id && x.amiga), Bg = s.basesCla['n' + G.id], Bd = s.basesCla['n' + D.id], Bj = s.basesCla.jc1;

// 1) a casa de cada um é a cidade do clã dele, perguntando um logo depois do outro
{
  const g = lider('gael'), d = lider('dario');
  for (let n = 0; n < 2; n++) ok(dist(casaCidadeBot(d), Bd) < 60 && dist(casaCidadeBot(g), Bg) < 60, `Dário em casa na cidade dele e Gael na dele (volta ${n + 1})`);
  // 2) a diária: fazenda pública, também para quem mora a ~950 m dela
  for (const x of [g, d]) { const q = x.quadradoPlantioAmiga(x.amiga, null); ok(q && !q.lote && naFazenda(q), `${x.AMIGA.nome}: a diária é na fazenda pública (a ${q && Math.round(dist(q, x.moradiaAmiga(x.amiga)))} m de casa)`); }
}
// 3) a ordem do líder: na cidade do clã, e a árvore não conta na diária de ninguém
const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); a.x = r.x + 1; a.z = r.z;
if (!a.prog.cla) s.cla('A', { acao: 'fundar', nome: 'Arvoredo' });
a.prog.cla.nv = 2; s.cla('A', { acao: 'recrutar', tier: 'recruta' }); a.prog.cla.cofre = 5000;
const m1 = a.prog.cla.m[0], x1 = s.recrutasNoMundo(a).find((x) => x.AMIGA.id === m1.id), b = x1.amiga;
const minhas = () => [...s.plantadas.values()].filter((P) => P.rc === m1.id);
const manda = (vigor) => {
  b.x = Bj.x + 3; b.z = Bj.z + 14; b.prog.vigor = { v: vigor, t: Date.now(), m: 100 }; s.cla('A', { acao: 'funcao', id: m1.id, fn: { k: 'arvores', s: 'betula' } });
  for (let i = 0; i < 12000 && m1.fn?.k === 'arvores'; i++) { s.passo(0.25); s.eventos = []; }
};
manda(8);
ok(minhas().length >= 8 && minhas().every((P) => P.lote === 'cid:jc1' && dist(P, Bj) < CIDADE.raio[2]), `ordem: plantou na cidade do clã (${minhas().length}, fora dela ${minhas().filter((P) => P.lote !== 'cid:jc1').length})`);
// 4) só o clã corta, e o recruta só com ordem de lenha
{
  const P = minhas()[0]; P.quando -= (ARVORES_PLANTIO.betula.h + 1) * 3600e3; const no = s.coletaveis.get(P.id);
  const outro = s.adicionarJogador('B', 'Bia', undefined, { conta: 2 }); outro.criando = false;
  ok(!s.motivoCortarPlantada(a, no), 'o dono da cidade corta');
  ok(s.motivoCortarPlantada(outro, no) && s.motivoCortarPlantada(b, no) && s.cargas(b, no) === 0, 'jogador de fora e recruta no Livre não cortam');
  b.x = P.x; b.z = P.z; ok(x1.lugarColetaAmiga(b, 'lenha')?.id !== P.id, 'buscando lenha, o recruta procura fora da cidade');
  s.cla('A', { acao: 'funcao', id: m1.id, fn: { k: 'recurso', r: 'lenha' } }); b.prog.vigor = { v: 100, t: Date.now(), m: 100 };
  const muda = s.coletaveis.get(minhas()[1].id), R = { coleta: 'lenha', no: 'arvore' };
  ok(!s.motivoCortarPlantada(b, no) && x1.lugarRecursoAmiga(b, R)?.id === P.id, 'com ordem de lenha do líder, corta a pronta da cidade');
  ok(s.motivoCortarPlantada(b, muda), 'a que ainda cresce, nem com ordem');
  const g = lider('gael'); ok(s.motivoCortarPlantada(g.amiga, no), 'bot de outro clã não corta');
  s.cla('A', { acao: 'funcao', id: m1.id, fn: { k: 'livre' } }); ok(s.motivoCortarPlantada(b, no), 'voltou ao Livre: não corta mais');
  ok(!s.fotoPlantadas().every((o) => o.id !== P.id), 'a árvore continua lá');
}
// 4b) remover a que ainda cresce (André 2026-12-26): só o clã na cidade, qualquer um fora dela; gasta mais vigor que plantar
{
  const B2 = s.jogadores.get('B'), vig = (j, v) => { j.prog.vigor = { v, t: Date.now(), m: 100 }; }, tira = (j, P) => { Object.assign(j, { x: P.x, z: P.z, y: s.coletaveis.get(P.id)?.y ?? 0, chao: true, esc: null, veiculo: null }); s.eventos = []; s.removerArvore(j.id, { no: P.id }); return !s.plantadas.has(P.id); };
  const P = minhas()[1], adulta = minhas()[0], mo = JSON.stringify(a.prog.mochila), xp = a.prog.xp;
  vig(B2, 100); ok(!tira(B2, P), 'jogador de fora não remove a árvore da cidade');
  vig(b, 100); ok(!tira(b, P), 'bot não remove');
  vig(a, PLANTIO.remover - 1); ok(!tira(a, P) && s.eventos.some((e) => /Sem vigor/.test(e.texto || '')), 'sem vigor: não remove e diz por quê');
  vig(a, 50); ok(!tira(a, adulta), 'a adulta não: essa é no machado');
  ok(PLANTIO.remover > PLANTIO.vigor && tira(a, P) && Math.abs(a.prog.vigor.v - (50 - PLANTIO.remover)) < 0.1, `o dono da cidade remove e gasta ${PLANTIO.remover} de vigor`);
  ok(JSON.stringify(a.prog.mochila) === mo && a.prog.xp === xp, 'sem semente, sem lenha e sem XP de volta');
  const f = FAZENDAS_PLANTIO[0]; s.botarPlantada({ id: 'p99999', s: 'betula', x: f.x, z: f.z, ry: 0, sc: 1, dono: 'zz', quando: s.agoraMs() });
  Object.assign(B2, { x: f.x + 30, z: f.z }); s.removerArvore('B', { no: 'p99999' }); ok(s.plantadas.has('p99999'), 'de longe não');
  vig(B2, 50); ok(tira(B2, s.plantadas.get('p99999')), 'fora das cidades, qualquer jogador remove');
}
// 5) prédio em cima: a árvore sai; cidade mudou de lugar: as árvores vão junto
{
  const P = minhas()[1], n0 = minhas().length;
  Bj.cidade.pr.push({ t: 'casa', lx: Math.round(P.x - Bj.x), lz: Math.round(P.z - Bj.z), r: 0 }); s.refazerBases();
  ok(!s.plantadas.has(P.id) && minhas().length < n0, 'prédio em cima da árvore: ela sai'); Bj.cidade.pr.pop();
  const n1 = minhas().length; s.deslocarBase(Bj, 300, 230); s.refazerBases();
  ok(minhas().length > 0 && minhas().every((Q) => dist(Q, Bj) < CIDADE.raio[2]), `a cidade mudou: ${minhas().length} de ${n1} árvores foram junto`);
}
// 6) cidade cheia: a ordem vai para a fazenda pública
{
  let q, n = 0; while ((q = s.quadradoDaCidade(b)) && n < 500) { s.botarPlantada({ id: 'p' + s.plantioProx++, s: 'betula', x: q.x, z: q.z, ry: 0, sc: 1, dono: '1', nome: '', quando: s.agoraMs(), lote: q.lote }); n++; }
  ok(n > 20 && !q, `a cidade enche (${n} lugares)`);
  const f = s.quadradoArvoreArea('betula', Bj, null); ok(f && naFazenda(f), 'sem espaço na cidade: o próximo lugar é na fazenda pública');
  b.x = f.x + 12; b.z = f.z; const n0 = minhas().length; b.prog.vigor = { v: 2, t: Date.now(), m: 100 }; s.cla('A', { acao: 'funcao', id: m1.id, fn: { k: 'arvores', s: 'betula' } });
  for (let i = 0; i < 12000 && m1.fn?.k === 'arvores'; i++) { s.passo(0.25); s.eventos = []; }
  const novas = minhas().slice(n0); ok(novas.length > 0 && novas.every((P) => !P.lote && naFazenda(P)), `e o recruta planta lá (${novas.length})`);
}
