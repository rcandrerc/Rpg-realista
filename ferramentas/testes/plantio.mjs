// Árvores plantadas (André 2026-11-16, entrega 3): semente da Rosa, área de plantio ou terreno, quadrado de 4 m, muda e
// jovem ninguém corta, a adulta dá o que o tipo promete e some, limite de mudas, XP na hora, banco e foto só de perto.
// Uso: node ferramentas/testes/plantio.mjs
import { Simulacao, MAPA_CLAREIRA, ARVORES_PLANTIO, PLANTIO, LOJA, ITENS, QUADRADOS_PLANTIO, lugarNoQuadrado, contar, TOTENS, VILAS_MUNDO, vilaEm } from '../../shared/index.js';
import { PLANTIO_FOLGA } from '../../shared/plantio-mapa.js';
import { FAZENDAS_PLANTIO } from '../../shared/dados.js';
import { ARVORES_ENFEITE } from '../../shared/arvores-enfeite.js';
import { Visao } from '../../server/visao.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

let relogio = 1_000_000_000_000;
const s = new Simulacao(MAPA_CLAREIRA); s.relogioMs = () => relogio;
for (const e of s.inimigos) { e.x += 1e5; e.z += 1e5; }
const a = s.adicionarJogador('A', 'Ana'), b = s.adicionarJogador('B', 'Beto');
for (const j of [a, b]) { j.ciente = true; j.prog.vigor = { v: 999, t: Date.now() }; j.prog.mochila[j.prog.mochila.indexOf(null)] = { k: 'machado', n: 1 }; }
const dar = (j, k, n) => { j.prog.mochila[j.prog.mochila.indexOf(null)] = { k, n }; };
const avisos = (evs, para) => evs.filter((e) => e.t === 'aviso' && e.para === para).map((e) => e.texto);
const ir = (j, x, z) => { j.x = x; j.z = z; s.passo(0.05); j.x = x; j.z = z; };

// dados: 6 tipos, sementes na loja, áreas do mapa v6
ok(Object.keys(ARVORES_PLANTIO).length === 6, '6 tipos de árvore');
ok(Object.keys(ARVORES_PLANTIO).every((k) => LOJA.some((l) => l.k === 'semente_' + k) && ITENS['semente_' + k]), 'as 6 sementes estão na loja da Rosa');
// o mapa inteiro é área de plantio (André 2026-12-19), menos perto de obra e estrada, fora de vila e cidade
// 2026-12-24: só nas fazendas (FAZENDAS_PLANTIO, uma ao lado de cada vila do começo; antes o mapa todo, 373 mil quadrados)
ok(!PLANTIO.areas && QUADRADOS_PLANTIO.size > 2000, `quadrados de plantar nas fazendas: ${QUADRADOS_PLANTIO.size} de 4 m (antes 141 áreas, 11.814; depois o mapa todo)`);
ok(MAPA_CLAREIRA.mata.length === 0 && MAPA_CLAREIRA.vila.arvores.length === 0 && ![...s.coletaveis.values()].some((c) => c.tipo === 'arvore' && !c.plantada),
  'nenhuma árvore permanente no mundo (André 2026-12-19: "cortou, ou você planta ou se arrombou")');
{
  const Q = PLANTIO.quadrado, F = PLANTIO_FOLGA, perto = [];
  const dSeg = (px, pz, [ax, az], [bx, bz]) => { const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz || 1))); return Math.hypot(px - ax - vx * t, pz - az - vz * t); };
  const cantos = (i, k) => [[0, 0], [Q, 0], [0, Q], [Q, Q], [Q / 2, Q / 2]].map(([a, b]) => [i * Q + a, k * Q + b]);
  for (const key of QUADRADOS_PLANTIO.keys()) {
    const [i, k] = key.split(',').map(Number), C = cantos(i, k);
    if (Math.abs(i * Q) > 2000) continue;
    for (const c of MAPA_CLAREIRA.vila.caminhos) for (let n = 1; n < c.pontos.length; n++) if (C.some(([x, z]) => dSeg(x, z, c.pontos[n - 1], c.pontos[n]) < c.largura / 2 + F.estrada - 0.01)) perto.push('estrada ' + key);
    for (const t of TOTENS.lista) if (C.some(([x, z]) => Math.hypot(x - t.x, z - t.z) < TOTENS.raio + F.obra - 0.01)) perto.push('totem ' + key);
    for (const c of s.casas) if (C.some(([x, z]) => { const dx = x - c.x, dz = z - c.z; const lx = Math.abs(dx * c.cos - dz * c.sin) - c.hw, lz = Math.abs(dx * c.sin + dz * c.cos) - c.hd; return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) < F.obra - 0.01; })) perto.push('casa ' + key);
    if (vilaEm((i + 0.5) * Q, (k + 0.5) * Q) || VILAS_MUNDO.some((V) => Math.hypot((i + 0.5) * Q - V.x, (k + 0.5) * Q - V.z) < (V.raio || 30))) perto.push('vila ' + key);
  }
  ok(perto.length === 0, `nenhum quadrado a menos de ${F.obra} m de casa e totem, ${F.estrada} m de estrada nem dentro de vila (${perto.length}: ${perto.slice(0, 4).join(' | ')})`);
}
// nenhum quadrado no leito ou no barranco de um rio (G.rio > 0 em algum canto), onde a mata gerada também não põe árvore
// (2026-12-14: 121 quadrados caíam no rio; Zilda e Estela plantaram a árvore do dia no fundo do cânion do Rio dos Juncos,
// em (580, 46), e ficaram ~25 min presas até o "destrava: degrau")
{
  const G = gradeDoMundo(), Q = PLANTIO.quadrado;
  const rioEm = (x, z) => { const i = Math.round((x - G.x0) / G.passo), j = Math.round((z - G.z0) / G.passo); return i < 0 || j < 0 || i >= G.nx || j >= G.nz ? 0 : G.rio[j * G.nx + i]; };
  const noRio = [...QUADRADOS_PLANTIO.keys()].filter((key) => { const [i, k] = key.split(',').map(Number); return [[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => rioEm((i + a) * Q, (k + b) * Q) > 0); });
  ok(G?.rio && noRio.length === 0, `nenhum quadrado de plantio no leito ou barranco de rio (${noRio.length}${noRio.length ? ': ' + noRio.slice(0, 5).join(' ') : ''})`);
}
// um quadrado livre de uma área
const livre = [...QUADRADOS_PLANTIO.keys()].map((k) => k.split(',').map(Number)).find(([i, k]) => { const l = lugarNoQuadrado(i, k); return !s.pertoNaMata(l.x, l.z).some((o) => Math.hypot(o.x - l.x, o.z - l.z) < o.r + PLANTIO.folga + 3); });
const [qi, qk] = livre, L = lugarNoQuadrado(qi, qk);

// fora da área: não planta
dar(a, 'semente_betula', 20);
ir(a, 0, 0); s.eventos = [];
s.plantarArvore('A', { s: 'betula', x: 0, z: 0 });
ok(avisos(s.eventos, 'A').some((t) => /não dá para plantar/.test(t)) && s.plantadas.size === 0, 'na vila não planta: ' + avisos(s.eventos, 'A'));

// na área: planta, paga XP, gasta semente
ir(a, L.x, L.z - 1.5); s.eventos = [];
const xp0 = a.prog.xp, len0 = a.prog.prof.len || 0, sem0 = contar(a.prog.mochila, 'semente_betula');
s.plantarArvore('A', { s: 'betula', x: L.x, z: L.z });
const P = [...s.plantadas.values()][0];
ok(P && Math.abs(P.x - L.x) < 0.01 && Math.abs(P.z - L.z) < 0.01, 'plantou no quadrado, no lugar sorteado: ' + JSON.stringify(P));
ok(contar(a.prog.mochila, 'semente_betula') === sem0 - 1, 'gastou 1 semente');
ok((a.prog.prof.len || 0) > len0 && (a.prog.xp !== xp0 || a.prog.nivel > 1), 'ganhou Lenhador e XP na hora');
ok(s.coletaveis.get(P.id)?.plantada, 'virou árvore de cortar (coletável)');
// mesmo quadrado: vai para o vizinho mais perto
s.plantarArvore('A', { s: 'betula', x: L.x, z: L.z });
const P2 = [...s.plantadas.values()][1];
ok(P2 && Math.hypot(P2.x - P.x, P2.z - P.z) >= 2.4 - 1e-6, 'o mesmo quadrado não repete: vai para o vizinho, com 2,4 m ou mais entre troncos');

// muda não se corta
ir(b, P.x + 1, P.z); s.eventos = [];
s.coletar('B', { no: P.id });
ok(!b.coleta && avisos(s.eventos, 'B').some((t) => /crescendo/.test(t)), 'muda ninguém corta: ' + avisos(s.eventos, 'B'));

// a foto só leva de perto, uma vez, com o tempo para ficar adulta
const v = new Visao((id) => s.coletaveis.get(id));
let f = JSON.parse(v.paraJogador(v.preparar(s.foto(), []), 'B')).foto.plantadas;
ok(f.length === 2 && f[0][1] === 'betula' && Math.abs(f[0][6] - ARVORES_PLANTIO.betula.h * 3600) < 2, 'quem está perto recebe [id, tipo, x, z, ry, escala, s para adulta]: ' + JSON.stringify(f[0]));
f = JSON.parse(v.paraJogador(v.preparar(s.foto(), []), 'B')).foto.plantadas;
ok(f.length === 0, 'na foto seguinte não vai de novo');
b.x = 1e5; s.passo(0.05);
ok(JSON.parse(v.paraJogador(v.preparar(s.foto(), []), 'B')).foto.plantadas.length === 0, 'longe: nada');

// cresceu: B corta e ganha o que a bétula dá; ela some e o quadrado fica livre
relogio += ARVORES_PLANTIO.betula.h * 3600 * 1000 + 1000;
ir(b, P.x + 1, P.z); s.eventos = [];
const lenha0 = contar(b.prog.mochila, 'lenha');
s.coletar('B', { no: P.id });
ok(b.coleta, 'adulta: B começou a cortar');
let caiu = null;
for (let t = 0; t < 400 && !caiu; t++) caiu = s.passo(0.05).find((e) => e.t === 'veio' && e.no === P.id && e.cargas === 0);
ok(caiu, 'a árvore plantada cai para todos');
const ganhou = contar(b.prog.mochila, 'lenha') - lenha0;
ok(ganhou >= ARVORES_PLANTIO.betula.lenha, `deu ${ganhou} lenha (bétula: ${ARVORES_PLANTIO.betula.lenha})`);
ok(!s.plantadas.has(P.id) && !s.coletaveis.has(P.id) && !s.plantioQ.has(qi + ',' + qk), 'sumiu e o quadrado ficou livre');
// quem já tinha recebido fica sabendo que sumiu
for (let i = 0; i < 20; i++) f = JSON.parse(v.paraJogador(v.preparar(s.foto(), []), 'B')).foto.plantadas.concat(f || []);
ok(f.some((x) => x.length === 1 && x[0] === P.id), 'quem tinha recebido recebe [id] (sumiu)');

// mudas nas áreas: sem limite desde 2026-12-01 (antes parava em PLANTIO.mudasMax)
{
  const c = s.adicionarJogador('C', 'Caio'); c.ciente = true; c.prog.vigor = { v: 999, t: Date.now() }; dar(c, 'semente_carvalho', 40);
  const qs = [...QUADRADOS_PLANTIO.keys()].map((k) => k.split(',').map(Number)).filter(([i, k]) => Math.hypot(i * 4 - L.x, k * 4 - L.z) < 120);
  let plantou = 0;
  for (const [i, k] of qs) { if (plantou > PLANTIO.mudasMax + 2) break; const l = lugarNoQuadrado(i, k); const n0 = s.plantadas.size; ir(c, l.x, l.z); s.plantarArvore('C', { s: 'carvalho', x: l.x, z: l.z }); if (s.plantadas.size > n0) plantou++; else if (avisos(s.eventos, 'C').some((t) => /mudas crescendo/.test(t))) break; }
  ok(plantou > PLANTIO.mudasMax, `sem limite de mudas crescendo (André 2026-12-01: "se eu quiser plantar 100 árvores num dia, eu posso"): plantou ${plantou}`);
}
// fazendas cheias (2026-12-24: o limite de 12 mil, PLANTIO.maxMundo, saiu; o tamanho das fazendas é o limite): ninguém planta
{
  const e = s.adicionarJogador('E', 'Eva'); e.ciente = true; e.prog.vigor = { v: 999, t: Date.now() }; dar(e, 'semente_betula', 3);
  const [i, k] = [...QUADRADOS_PLANTIO.keys()].map((q) => q.split(',').map(Number)).find(([i, k]) => !s.plantioQ.has(i + ',' + k) && (() => { const l = lugarNoQuadrado(i, k); return !s.pertoNaMata(l.x, l.z).some((o) => Math.hypot(o.x - l.x, o.z - l.z) < o.r + 3); })());
  const l = lugarNoQuadrado(i, k), n0 = s.plantadas.size;
  s.fazendasCheias = () => true;
  ir(e, l.x, l.z); s.plantarArvore('E', { s: 'betula', x: l.x, z: l.z });
  ok(s.plantadas.size === n0 && avisos(s.eventos, 'E').some((t) => /fazendas de plantio estão cheias/.test(t)), 'fazendas cheias: não planta e avisa');
  delete s.fazendasCheias; s.passo(0.05); ir(e, l.x, l.z); s.plantarArvore('E', { s: 'betula', x: l.x, z: l.z });
  ok(s.plantadas.size === n0 + 1, 'com espaço na fazenda, planta de novo');
}
ok(!('maxMundo' in PLANTIO), 'sem o limite de 12 mil no mundo (André 2026-12-23, remoção aprovada)');
{ // só nas fazendas: todo quadrado de plantar fica dentro de uma; nenhuma árvore de enfeite dentro delas
  const fora = [...QUADRADOS_PLANTIO.keys()].filter((q) => { const [i, k] = q.split(',').map(Number); return !FAZENDAS_PLANTIO.some((f) => Math.hypot(i * 4 + 2 - f.x, k * 4 + 2 - f.z) < f.r + 1); });
  ok(QUADRADOS_PLANTIO.size > 2000 && fora.length === 0, `quadrados de plantar só nas ${FAZENDAS_PLANTIO.length} fazendas: ${QUADRADOS_PLANTIO.size} (${fora.length} fora)`);
  const enf = ARVORES_ENFEITE.split(';').map((t) => t.split(',').map(Number));
  const dentro = enf.filter(([x, z]) => FAZENDAS_PLANTIO.some((f) => Math.hypot(x - f.x, z - f.z) < f.r));
  ok(enf.length > 10000 && dentro.length === 0 && !enf.some((a) => a[4] === 1), `árvores de enfeite: ${enf.length}, nenhuma na fazenda (${dentro.length}) e sem a bétula (André 2026-12-24)`);
  for (const f of FAZENDAS_PLANTIO) { const vila = f.id === 'clareira' ? [-6, 1] : [73, 559]; const d = Math.hypot(f.x - vila[0], f.z - vila[1]); ok(d < f.r + 80, `${f.nome} ao lado da vila (${Math.round(d)} m do meio)`); }
}
// árvore antiga ocupa 2 x 2
{
  const d = s.adicionarJogador('D', 'Davi'); d.ciente = true; d.prog.vigor = { v: 999, t: Date.now() }; dar(d, 'semente_antiga', 2);
  const k2 = [...QUADRADOS_PLANTIO.keys()].map((k) => k.split(',').map(Number)).find(([i, k]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([di, dk]) => QUADRADOS_PLANTIO.has(i + di + ',' + (k + dk)) && !s.plantioQ.has(i + di + ',' + (k + dk))) && (() => { const l = lugarNoQuadrado(i, k, true); return !s.pertoNaMata(l.x, l.z).some((o) => Math.hypot(o.x - l.x, o.z - l.z) < o.r + 4); })());
  const l = lugarNoQuadrado(k2[0], k2[1], true);
  ir(d, l.x, l.z); s.plantarArvore('D', { s: 'antiga', x: l.x, z: l.z });
  const T = [...s.plantadas.values()].find((p) => p.s === 'antiga');
  ok(T && [[0, 0], [1, 0], [0, 1], [1, 1]].every(([di, dk]) => s.plantioQ.get(k2[0] + di + ',' + (k2[1] + dk)) === T.id), 'a árvore antiga ocupa 2 x 2 quadrados');
}

// banco: grava, reinicia, continua crescendo do mesmo ponto
{
  const salvo = s.plantioParaSalvar();
  ok(Array.isArray(salvo) && salvo.length === s.plantadas.size, `grava ${salvo.length} árvores`);
  ok(s.plantioParaSalvar() === null, 'nada mudou: não grava de novo');
  const s2 = new Simulacao(MAPA_CLAREIRA); s2.relogioMs = () => relogio + 3600 * 1000;
  s2.carregarPlantio(JSON.parse(JSON.stringify(salvo)));
  ok(s2.plantadas.size === s.plantadas.size && [...s.plantioQ.keys()].every((k) => s2.plantioQ.has(k)), 'depois do reinício: as mesmas árvores nos mesmos quadrados');
  const P3 = [...s.plantadas.values()].find((p) => p.s === 'carvalho');
  ok(s2.adultaEm(s2.plantadas.get(P3.id)) === s.adultaEm(P3), 'a hora de ficar adulta continua a mesma');
  ok(s2.plantioProx > Math.max(...[...s.plantadas.keys()].map((k) => +k.slice(1))), 'o próximo id não repete');
  s2.carregarPlantio([[99, 'nada', 0, 0], [100, 'betula', P3.x, P3.z]]);
  ok(!s2.plantadas.has('p99') && !s2.plantadas.has('p100'), 'ignora tipo que não existe e quadrado já ocupado');
  // André 2026-12-24 (remoção aprovada): a árvore antiga fora das fazendas (no mar, dentro de casa) não volta e o banco grava
  // sem ela; a do terreno (lote) do dono fica
  s2.plantioParaSalvar(); s2.carregarPlantio([[101, 'carvalho', -600, 0], [102, 'carvalho', 300, -40, 0, 1, 'x', 0, 'lote1']]);
  ok(!s2.plantadas.has('p101') && s2.plantadas.has('p102'), 'árvore antiga fora das fazendas não volta; a do terreno fica');
  ok(s2.plantioForaTiradas === 1 && s2.plantioParaSalvar()?.length === s2.plantadas.size, 'e a gravação seguinte já sai sem ela');
  ok(s2.plantioProx > 101, 'o número da que saiu não volta a ser usado');
}

// modo plantio do app (André 2026-11-16 14:04): o quadrado tocado, exato; ocupado não vai para o vizinho
{
  const e = s.adicionarJogador('E', 'Edu'); e.ciente = true; e.prog.vigor = { v: 999, t: Date.now() }; dar(e, 'semente_betula', 5);
  const livres = [...QUADRADOS_PLANTIO.keys()].filter((k) => !s.plantioQ.has(k)).map((k) => k.split(',').map(Number)).filter(([i, k]) => Math.hypot(i * 4 - FAZENDAS_PLANTIO[1].x, k * 4 - FAZENDAS_PLANTIO[1].z) < FAZENDAS_PLANTIO[1].r) // na Fazenda do Juncal
    .filter(([i, k]) => { const l = lugarNoQuadrado(i, k); return !s.pertoNaMata(l.x, l.z).some((o) => Math.hypot(o.x - l.x, o.z - l.z) < o.r + PLANTIO.folga + 1); });
  const [i, k] = livres[0], cx = i * 4 + 2, cz = k * 4 + 2;
  ir(e, cx + 1, cz); s.eventos = [];
  s.plantarArvore('E', { s: 'betula', x: cx, z: cz, q: 1 });
  ok(s.plantioQ.has(i + ',' + k), 'modo plantio: planta no quadrado tocado (' + i + ',' + k + ')');
  const n0 = s.plantadas.size; s.eventos = [];
  s.plantarArvore('E', { s: 'betula', x: cx, z: cz, q: 1 });
  ok(s.plantadas.size === n0 && avisos(s.eventos, 'E').some((t) => /Já tem árvore/.test(t)), 'quadrado tocado ocupado: não planta no vizinho');
}

// grupos de caça (André 2026-12-23: "a área de caçada... 2 metros desse raio"): nenhum quadrado de plantar a menos de
// rg + 2 m do meio de algum grupo (o quadrado inteiro, 4 m, contado pelo canto mais perto)
{
  let grupos = 0, dentro = 0;
  for (const c of MAPA_CLAREIRA.caca) for (const [x, z] of c.centros || []) {
    grupos++;
    const R = c.rg + PLANTIO_FOLGA.obra;
    for (let i = Math.floor((x - R) / 4); i <= Math.floor((x + R) / 4); i++) for (let k = Math.floor((z - R) / 4); k <= Math.floor((z + R) / 4); k++) {
      const px = Math.max(i * 4, Math.min(x, i * 4 + 4)), pz = Math.max(k * 4, Math.min(z, k * 4 + 4));
      if (Math.hypot(px - x, pz - z) < R - 0.5 && QUADRADOS_PLANTIO.has(i + ',' + k)) dentro++;
    }
  }
  ok(grupos > 100 && dentro === 0, `nenhum quadrado de plantar dentro dos ${grupos} grupos de caça + 2 m (${dentro})`);
}

// terra da cidade do próprio clã (André 2026-12-24: "quero plantar árvores no meu terreno... agora só existe terreno do clã")
{
  const f = s.adicionarJogador('F', 'Fábio'); f.ciente = true; f.prog.vigor = { v: 999, t: Date.now() }; dar(f, 'semente_carvalho', 5);
  const B = { k: 'jF', x: 1504, z: 304, nv: 1, cidade: { pr: [] } };
  const baseDe0 = s.baseDe; s.baseDe = (j) => (j.id === 'F' ? B : baseDe0.call(s, j));
  const x = B.x + 10, z = B.z + 10, n0 = s.plantadas.size;
  ir(f, x, z); s.plantarArvore('F', { s: 'carvalho', x, z });
  const P = [...s.plantadas.values()].find((o) => o.dono === (f.conta || f.id) && o.lote === 'cid:jF');
  ok(s.plantadas.size === n0 + 1 && !!P, 'planta na terra da própria cidade, fora das fazendas: ' + avisos(s.eventos, 'F').join(' | '));
  ir(f, B.x + 400, B.z); s.plantarArvore('F', { s: 'carvalho', x: B.x + 400, z: B.z });
  ok(s.plantadas.size === n0 + 1, 'fora da cidade e das fazendas: não planta');
  const s3 = new Simulacao(MAPA_CLAREIRA); s3.carregarPlantio(s.plantioParaSalvar() || [...s.plantadas.values()].map((o) => [+o.id.slice(1), o.s, o.x, o.z, o.ry, o.sc, o.dono, o.quando, o.lote || null]));
  ok(s3.plantadas.has(P.id), 'a da cidade volta depois do reinício');
  s.baseDe = baseDe0;
}
