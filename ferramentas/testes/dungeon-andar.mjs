// Anda a dungeon inteira (boca -> chefe, caminho principal) como o celular anda, com o time da missão de Dungeon de aliado
// (o líder aliado + 2 recrutas). André 2026-12-09 na Forja Afundada: "teve gente que sumiu e teve gente que ficou parada sem
// atacar". Confere, sala por sala: os bots batem em toda onda, os monstros batem no time, ninguém sai da dungeon (a sala 8 da
// Forja passa da beirada do mundo: o voltarParaGrade punha o recruta no mar lá em cima) e ninguém fica a mais de 30 m do
// herói (lá embaixo a rota das estradas de cima mandava o recruta para dentro da rocha: shared/rota.js -> rotaNaDungeon).
// Uso: node ferramentas/testes/dungeon-andar.mjs [id...]   (sem id: forja; os velados e a montanha nos -2 e -3)
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, DUNGEONS, CORRIDA } from '../../shared/index.js';
import { noDungeon } from '../../shared/dungeon.js';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
if (process.argv.length < 3 || process.argv.length > 3) { // cada dungeon num processo (mundo novo)
  // 24/12 (verificação do GitHub em 5 min): uma dungeon por arquivo, em paralelo: este anda a forja, dungeon-andar-2.mjs os
  // velados e dungeon-andar-3.mjs a montanha. As três num processo só: DUNGEON_ANDAR=forja,velados,montanha
  const ids = process.argv.length > 3 ? process.argv.slice(2) : (process.env.DUNGEON_ANDAR || 'forja').split(',');
  for (const id of ids) { const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), id], { stdio: ['ignore', 'inherit', 'inherit'] }); if (r.status) process.exitCode = 1; }
  process.exit(process.exitCode || 0);
}
const ID = process.argv[2];
console.warn = () => {}; // "bot fora da grade" do servidor (o teste conta quem saiu)
const seg = (s, t) => { for (let i = 0; i < Math.round(t * 20); i++) s.passo(0.05); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const j = s.adicionarJogador('J', 'Herói', undefined, { conta: 901 }); j.criando = false; j.ciente = true; j.prog.nivel = 100;
for (const x of s.amigosIa) x.amigaEntrar?.('J', false);
j.prog.ouro = 500000; const rr = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); j.x = rr.x + 1; j.z = rr.z;
s.cla('J', { acao: 'fundar', nome: 'Brasil' }); j.prog.cla.nv = 6;
for (let i = 0; i < 2; i++) s.cla('J', { acao: 'recrutar', tier: 'veterano' });
for (const x of s.recrutasNoMundo(j)) { x.amiga.x = j.x + 1; x.amiga.z = j.z; s.time('J', { acao: 'convidar', com: x.amiga.id }); }
seg(s, 20);
REPUTACAO.tipos = ['dungeon']; s.aceitarMissaoRep(j, 'chama'); const A = j.prog.repA;
const def = DUNGEONS.find((o) => o.id === ID); A.dg = ID; A.lugar = def.nome;
seg(s, 15); s.levarAoSeloMissaoRep(j, def, A);
const D = s.gradeDungeon(ID);
const C = s.corridas?.get(j.corrida);
if (!C) { console.error('FALHOU', ID, 'sem corrida'); process.exit(1); }
const time = () => [...C.membros].map((id) => s.jogadores.get(id)).filter((b) => b && b !== j);
console.log(ID, 'time:', time().map((b) => b.nome).join(', '));
j.vida = j.vidaMax = 4e6; for (const b of time()) b.vida = b.vidaMax = 4e6;
// caminho principal: BFS sem ramo/laco
const viz = {}; for (const e of def.arestas) { if (e.ramo || e.laco) continue; (viz[e.a] ||= []).push(e.b); (viz[e.b] ||= []).push(e.a); }
const chefe = D.nos.findIndex((n) => n.tipo === 'chefe'); const pai = { 0: -1 }, fila = [0];
while (fila.length) { const a = fila.shift(); for (const b of viz[a] || []) if (!(b in pai)) { pai[b] = a; fila.push(b); } }
const cam = []; for (let k = chefe; k > 0; k = pai[k]) cam.unshift(k);
// caminho pelas células da grade (BFS, degrau <= 0,6 m), como o jogador anda pela rampa em zigue-zague
function rota(xa, za, xb, zb) {
  const P = D.passo, ci = (x) => Math.round((x - D.x0) / P), cj = (z) => Math.round((z - D.z0) / P), id = (i, k) => k * D.nx + i;
  const yc = (i, k) => { const c = noDungeon(D, D.x0 + i * P, D.z0 + k * P); return c ? c.y : null; };
  const a = id(ci(xa), cj(za)), b = id(ci(xb), cj(zb)), pai = new Map([[a, -1]]), fila = [a];
  for (let h = 0; h < fila.length && !pai.has(b); h++) {
    const u = fila[h], i = u % D.nx, k = (u / D.nx) | 0, yu = yc(i, k) ?? 1e9;
    for (const [di, dk] of [[1,0],[-1,0],[0,1],[0,-1]]) { const v = id(i + di, k + dk); if (pai.has(v)) continue; const yv = yc(i + di, k + dk); if (yv == null || (yu < 1e8 && Math.abs(yv - yu) > 0.6)) continue; pai.set(v, u); fila.push(v); }
  }
  if (!pai.has(b)) { console.log('SEM ROTA ate', xb.toFixed(0), zb.toFixed(0)); return [[xb, zb]]; }
  const c = []; for (let u = b; u !== -1; u = pai.get(u)) c.unshift([D.x0 + (u % D.nx) * P, D.z0 + ((u / D.nx) | 0) * P]);
  return c.filter((_, i) => i % 1 === 0);
}
// mundo separado (André 2026-12-09): o selo já levou o time inteiro ao salão 1; espera a calma da chegada
seg(s, (CORRIDA.calma ?? 6) + 1);
let recusas = 0, x = j.x, z = j.z; const parados = [], mobsParados = [], sumiram = new Set(), longe = [];
for (const k of cam) {
  const n = D.nos[k];
  for (const [px, pz] of rota(x, z, n.x, n.z)) {
    x = px; z = pz; const c = noDungeon(D, x, z); if (!c) continue;
    s.tempo += 0.1; s.posicaoCliente('J', { x, y: c.y, z, ry: 0, c: j.corrSeq || 0 }); s.passo(0.05); s.passo(0.05);
    if (Math.hypot(j.x - x, j.z - z) > 1.5) { recusas++; Object.assign(j, { x, y: c.y, z }); }
  }
  const onda = C.ondas.find((w) => w.no === k && !w.chefe);
  if (onda) {
    const v0 = [j, ...time()].reduce((a, b) => a + b.vida, 0), d0 = time().reduce((a, b) => a + (C.dano.get(b.id) || 0), 0);
    seg(s, 20);
    if ([j, ...time()].reduce((a, b) => a + b.vida, 0) >= v0) mobsParados.push(k);
    if (time().reduce((a, b) => a + (C.dano.get(b.id) || 0), 0) <= d0) parados.push(k);
    for (const w of C.ondas) if (w.no === k) w.fila = []; // o reforço da fila também: sala limpa de verdade
    for (const e of [...C.mobs]) if (!e.morto && e !== C.chefe) s.ferir(e, 1e9, j);
    for (const b of [j, ...time()]) if (!b.morto) b.vida = b.vidaMax;
  }
  seg(s, 4);
  for (const b of time()) { if (!s.naDungeon(b) && !sumiram.has(b.nome)) console.log("saiu:", b.nome, "sala", k, "pos", b.x.toFixed(1), b.y.toFixed(1), b.z.toFixed(1), "morto", b.morto, "corrida", b.corrida, "cav", !!b.caverna, "heroi", j.x.toFixed(1), j.y.toFixed(1), j.z.toFixed(1)); if (!s.naDungeon(b)) sumiram.add(b.nome); else if (Math.hypot(b.x - j.x, b.z - j.z) > 30) longe.push(`${b.nome}@${k}(${Math.hypot(b.x - j.x, b.z - j.z).toFixed(0)}m)`); }
}
console.log(ID, `caminho ${cam.length} salas, ondas sem bot batendo: [${parados}], ondas sem monstro batendo: [${mobsParados}], passos recusados ${recusas}, bots fora da dungeon: [${[...sumiram]}], bots longe: ${longe.length} ${longe.slice(0, 6).join(' ')}`);
const ok = (c, m) => { if (!c) { console.error('FALHOU', ID, m); process.exitCode = 1; } else console.log('ok', ID, m); };
ok(cam.length >= 8, `caminho com ${cam.length} salas`);
ok(!parados.length, `os bots batem em toda onda (paradas: ${parados.join(',') || '-'})`);
ok(!mobsParados.length, `os monstros batem no time em toda onda (parados: ${mobsParados.join(',') || '-'})`);
ok(!sumiram.size, `ninguém do time sai da dungeon (${[...sumiram].join(',') || '-'})`);
ok(!longe.length, `ninguém do time fica a mais de 30 m do herói (${longe.slice(0, 6).join(' ') || '-'})`);
ok(recusas === 0, `o servidor aceita todo passo do herói (${recusas} recusados)`);
