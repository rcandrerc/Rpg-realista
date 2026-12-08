// Coração de Cristal v3 andando de verdade (André 2026-12-08: "tô travado no início da dungeon... ninguém consegue descer"):
// o herói desce o poço com o time (líder aliado + recrutas dele), anda passo a passo pelo app (posicaoCliente) do salão do
// poço até o Coração; nenhum passo é recusado, ninguém sai da dungeon, e os bots do time chegam junto, no chão (sem voar).
// Uso: node ferramentas/testes/coracao-cristal-andar.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, DUNGEONS } from '../../shared/index.js';
import { noDungeon } from '../../shared/dungeon.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const j = s.adicionarJogador('J', 'Herói', undefined, { conta: 802 }); j.criando = false; j.ciente = true; j.prog.nivel = 77;
for (const x of s.amigosIa) x.amigaEntrar?.('J', false);
for (let i = 0; i < 20 * 20; i++) s.passo(0.05);
REPUTACAO.tipos = ['dungeon'];
s.aceitarMissaoRep(j, 'chama'); const A = j.prog.repA;
const def = DUNGEONS.find((o) => o.id === 'cristal');
if (A.dg !== 'cristal') { A.dg = 'cristal'; A.lugar = def.nome; }
for (let i = 0; i < 20 * 15; i++) s.passo(0.05);
s.levarAoSeloMissaoRep(j, def, A);
for (let i = 0; i < 20 * 2; i++) s.passo(0.05);
s.item?.('J', { acao: 'usar_passe' });
const D = s.gradeDungeon('cristal');
const c0 = s.pontoNoSalao(D, D.nos[0], 0, 0.3); Object.assign(j, { x: c0.x, y: c0.y, z: c0.z });
for (let i = 0; i < 20 * 20; i++) s.passo(0.05);
const C = s.corridas?.get(j.corrida);
ok(!!C, 'a corrida abriu');
const time = () => [...C.membros].map((id) => s.jogadores.get(id)).filter((b) => b && b !== j);
// todos descem o poço (o herói pisa; quem está perto vai junto)
const P = D.poco; Object.assign(j, { x: P.desce.x, y: P.desce.y, z: P.desce.z });
for (let i = 0; i < 20 * 3; i++) s.passo(0.05);
const embaixo = time().filter((b) => s.naDungeon(b) && Math.hypot(b.x - P.chega.x, b.z - P.chega.z) < 15);
ok(Math.hypot(j.x - P.chega.x, j.z - P.chega.z) < 3 && embaixo.length === time().length, `o poço levou o herói e o time (${embaixo.length} de ${time().length})`);
j.vida = j.vidaMax = 1e9; for (const b of time()) b.vida = b.vidaMax = 1e9;
// anda pelo app: do salão 1 ao Coração pelo meio das galerias, 0,45 m por pacote, 10 pacotes por segundo
let recusas = 0, saiu = 0, pior = 0, voando = 0, longe = 0, lutaram = 0; const calados = [];
const caminho = []; for (let k = 1; k < D.nos.length; k++) caminho.push(D.nos[k]);
let x = j.x, z = j.z;
for (const n of caminho) {
  const L = Math.hypot(n.x - x, n.z - z), passos = Math.ceil(L / 0.45);
  const x0 = x, z0 = z;
  for (let k = 1; k <= passos; k++) {
    x = x0 + (n.x - x0) * k / passos; z = z0 + (n.z - z0) * k / passos;
    const c = noDungeon(D, x, z); if (!c) { recusas++; continue; }
    s.tempo += 0.1; s.posicaoCliente('J', { x, y: c.y, z, ry: 0, c: j.corrSeq || 0 });
    s.passo(0.05); s.passo(0.05);
    const d = Math.hypot(j.x - x, j.z - z); pior = Math.max(pior, d); if (d > 1.5) recusas++;
    if (!s.naDungeon(j) || !j.caverna) saiu++;
  }
  // os bots do time lutam (André 2026-12-08: "os bots só me seguem, mas não me ajudam"): na sala com onda, dano dos bots
  const onda = C.ondas.find((w) => w.no === n.i && !w.chefe);
  if (onda) {
    const antes = time().reduce((a, b) => a + (C.dano.get(b.id) || 0), 0);
    for (let i = 0; i < 20 * 20; i++) s.passo(0.05);
    const depois = time().reduce((a, b) => a + (C.dano.get(b.id) || 0), 0);
    if (depois > antes) lutaram++; else calados.push(n.i);
    for (const e of [...C.mobs]) if (!e.morto && e !== C.chefe) s.ferir(e, 1e9, j); // o resto (o teste não espera a onda toda)
  }
  for (let i = 0; i < 20 * 4; i++) s.passo(0.05);
  for (const b of time()) { if (b.morto) continue; const q = noDungeon(D, b.x, b.z); if (!q || !s.naDungeon(b)) longe++; else if (Math.abs((b.y || 0) - q.y) > 1.2) voando++; }
}
ok(recusas === 0 && pior < 1.5, `andou do poço ao Coração sem nenhum passo recusado (maior correção ${pior.toFixed(2)} m)`);
ok(saiu === 0, 'o herói nunca saiu da dungeon');
ok(voando === 0, `os bots do time andam no chão (${voando} voando)`);
ok(longe === 0, `os bots do time seguem dentro da dungeon (${longe} fora)`);
const perto = time().filter((b) => !b.morto && Math.hypot(b.x - j.x, b.z - j.z) < 30).length;
ok(perto === time().filter((b) => !b.morto).length, `o time chegou junto no Coração (${perto} perto)`);
ok(!!C.chefe, 'o Titã acordou');
ok(!calados.length, `os bots do time lutam em toda sala com onda (${lutaram} salas; parados em ${calados.join(', ') || 'nenhuma'})`);
// quem do time ficou lá em cima (na boca) desce sozinho quando o jogador já está lá embaixo
{ const b = time()[0], B = D.nos[0]; Object.assign(b, { x: B.x + 1, z: B.z, y: B.y, corrida: null }); b.pocoT = 0;
  for (let i = 0; i < 20 * 2; i++) s.passo(0.05);
  ok(s.naDungeon(b) && Math.hypot(b.x - B.x, b.z - B.z) > 60 && b.corrida === C.id, `o bot que ficou na boca desceu o poço (${Math.hypot(b.x - P.chega.x, b.z - P.chega.z).toFixed(1)} m da chegada)`); }
