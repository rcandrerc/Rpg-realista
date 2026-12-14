// TRAVA: nenhum bot sai da grade do mundo (André 2026-12-02: "a Rita Corvo passou do limite do mapa, tá remando num
// lugar completamente aleatório, ninguém acha mais. Você tinha falado que tinha bloqueado pra nenhum bot"). A trava de
// 28/11 (Bento) só segurava quem estava DENTRO: um empurrão (colidir) deixava o bot meio metro fora e dali ele ia longe.
// Agora: 1) bot fora da grade volta na hora para a beirada (qualquer bot: recruta do jogador, de clã bot, líder);
// 2) na beirada, nem remando, nem nadando, nem empurrado ele passa. Uso: node ferramentas/testes/bot-fora-da-grade.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { AGUA, gradeDoMundo, MAR_BORDA } from '../../shared/relevo.js';
import { foraDaGrade } from '../../shared/simulacao.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const G = gradeDoMundo(), x1 = G.x0 + (G.nx - 1) * G.passo, z1 = G.z0 + (G.nz - 1) * G.passo;
// um recruta do jogador de verdade e um bot solto (como os corpos dos clãs bot)
const L = s.adicionarJogador('L', 'Chefe', undefined, { conta: 52 }); L.criando = false; L.ciente = true; L.prog.nivel = 60; L.prog.ouro = 90000;
const rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); L.x = rec.x + 1; L.z = rec.z;
s.cla('L', { acao: 'fundar', nome: 'Teste Borda' }); L.prog.cla.nv = 6;
s.cla('L', { acao: 'recrutar', tier: 'recruta' });
for (let i = 0; i < 20; i++) s.passo(0.05);
const recruta = s.recrutasNoMundo(L)[0].amiga;
const solto = s.adicionarJogador('B', 'Rita Corvo', undefined, { conta: 99 }); solto.criando = false; solto.bot = true;
const avisos = console.warn; console.warn = () => {};
const pos = (a, x, z, barco) => { a.x = x; a.z = z; a.y = AGUA.nivel; a.vy = 0; a.montado = null; a.bordo = null; a.chao = true; a.veiculo = barco ? 'barquinho' : null; a.morto = false; };
// 1) longe fora, em todos os lados, de barco e nadando: volta no primeiro passo
const lugares = [[200, G.z0 - 1440], [200, z1 + 800], [G.x0 - 900, 400], [x1 + 600, 400], [x1 + 300, z1 + 300], [G.x0 + 3, 400]];
for (const a of [recruta, solto]) for (const [x, z] of lugares) for (const barco of [true, false]) {
  pos(a, x, z, barco); s.passo(0.05);
  ok(!foraDaGrade(a.x, a.z), `${a === solto ? 'bot de clã' : 'recruta do jogador'} ${barco ? 'de barco' : 'nadando'} em x ${x} z ${z}: voltou (x ${a.x.toFixed(0)} z ${a.z.toFixed(0)})`);
}
// 2) na beirada: remando ou nadando reto para fora, não passa
for (const barco of [true, false]) {
  pos(solto, G.x0 + MAR_BORDA + 3, 400, barco); let minX = solto.x;
  for (let i = 0; i < 20 * 60; i++) { s.moverJogador(solto, -2.1 * 0.05, 0); minX = Math.min(minX, solto.x); }
  ok(minX >= G.x0 + MAR_BORDA, `${barco ? 'remando' : 'nadando'} para fora, para na beirada (x mínimo ${minX.toFixed(1)}, beirada ${G.x0 + MAR_BORDA})`);
}
// 3) empurrado para fora por outro corpo encostado (o furo de 28/11): não sai
{
  pos(solto, G.x0 + MAR_BORDA + 0.3, 400, true); pos(recruta, solto.x + 0.3, 400, true);
  s.moverJogador(solto, 0, 0.01);
  ok(!foraDaGrade(solto.x, solto.z), `empurrado pelo vizinho na beirada: fica dentro (x ${solto.x.toFixed(2)})`);
}
// 4) andando no tempo (cérebro ligado) por 2 min na beirada: nunca fora
{
  pos(recruta, G.x0 + MAR_BORDA + 1, 400, true); pos(solto, G.x0 + MAR_BORDA + 1.5, 401, true); let fora = 0;
  for (let i = 0; i < 20 * 120; i++) { s.passo(0.05); for (const a of [recruta, solto]) if (!a.morto && foraDaGrade(a.x, a.z)) fora++; }
  ok(fora === 0, `2 min de jogo na beirada: nenhum passo fora da grade (${fora})`);
}
// 5) dentro de uma dungeon que passa da beirada lá embaixo (André 2026-12-09, Forja Afundada sala 8: "teve gente que
// sumiu"): o recruta fica na dungeon, não vai parar no mar 80 m acima
{
  // (André 2026-12-14: com as dungeons encurtadas nenhuma sala passa mais da beirada; sem o caso do bug, o teste usa a sala
  // mais perto da beirada da Forja e confere a mesma regra, bot continua na dungeon. Se uma sala voltar a passar, vale o caso real.)
  const D = s.gradeDungeon('forja'), alem = D.nos.find((o) => foraDaGrade(o.x, o.z));
  const n = alem || D.nos.filter((o) => o.r > 0).sort((a, b) => Math.min(a.x - G.x0, x1 - a.x, a.z - G.z0, z1 - a.z) - Math.min(b.x - G.x0, x1 - b.x, b.z - G.z0, z1 - b.z))[0];
  ok(!!n, alem ? 'a Forja tem sala além da beirada do mundo (o caso do bug)' : 'a Forja não tem mais sala além da beirada: usa a sala mais perto dela');
  if (n) {
    const c = s.pontoNoSalao(D, n, 0, 0.3);
    Object.assign(solto, { x: c.x, y: c.y, z: c.z, vy: 0, chao: true, veiculo: null, morto: false, caverna: 'forja' });
    for (let i = 0; i < 20 * 3; i++) s.passo(0.05); // 3 s (bot SOZINHO na dungeon sai dela aos 5 s, #1332: não é o caso aqui)
    ok(s.naDungeon(solto) && Math.abs(solto.y - c.y) < 3, `bot na sala além da beirada: continua na dungeon (y ${solto.y.toFixed(1)}, chão ${c.y.toFixed(1)})`);
    const x0 = solto.x; s.moverJogador(solto, 0.3, 0);
    ok(s.naDungeon(solto) && solto.x !== x0, `anda lá dentro sem ser jogado para cima (x ${x0.toFixed(1)} -> ${solto.x.toFixed(1)})`);
  }
}
console.warn = avisos;
