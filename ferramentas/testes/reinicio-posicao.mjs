// Reinício do servidor guarda o lugar (André 2026-12-09: "estava com os packs nas costas, em cima do mercante, e aí
// reiniciou o servidor, fui parar na Vila da Clareira"). Grava como o reinício (progressosParaSalvar) e entra de novo
// numa simulação nova com o progresso gravado. Uso: node ferramentas/testes/reinicio-posicao.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { AGUA } from '../../shared/relevo.js';
import { fundoAgua } from '../../shared/transporte.js';
import { PACKS, HISTORIA } from '../../shared/dados.js';
import { histNova } from '../../shared/historia.js';
const PK = Object.keys(PACKS)[0];
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const copia = (o) => JSON.parse(JSON.stringify(o));
const N = MAPA_CLAREIRA.nascimento;
function reiniciar(s, L) { // server/index.js reiniciarComAviso: marca o time e grava; o processo sai
  s.marcarTimeRecrutas?.(L);
  const g = s.progressosParaSalvar().find((o) => o.id === L.id);
  return copia(g ? g.prog : s.progParaSalvar(L));
}
function entrar(prog) {
  const s = new Simulacao(MAPA_CLAREIRA);
  const L = s.adicionarJogador('L2', 'Chefe', undefined, { conta: 51, progresso: prog }); L.criando = false; L.ciente = true;
  return { s, L };
}
const por = (o, x, z) => { o.x = x; o.z = z; o.y = fundoAgua(x, z) > 0.05 ? AGUA.nivel : o.s.terreno.altura(x, z); o.vy = 0; o.chao = true; o.montado = null; o.veiculo = null; o.bordo = null; };

// 1) a pé, longe da vila
{
  const s = new Simulacao(MAPA_CLAREIRA);
  const L = s.adicionarJogador('L', 'Chefe', undefined, { conta: 51 }); L.criando = false; L.ciente = true;
  L.x = N.x + 120; L.z = N.z + 60; L.y = s.terreno.altura(L.x, L.z); L.chao = true;
  const e = entrar(reiniciar(s, L));
  ok(Math.hypot(e.L.x - L.x, e.L.z - L.z) < 1, `a pé: volta no lugar (${Math.hypot(e.L.x - L.x, e.L.z - L.z).toFixed(1)} m)`);
}
// mapa novo (2026-12-23): o navio dá voltas no mar entre Vael e Aurora, saindo do fim do Cais de Vael (o mar aberto
// a sudeste do cais de antes não existe mais)
const MAR_VOLTA = { x: 1290, z: 240, r: 90 };
const navegar = (L, v = 0.45) => { if (Math.hypot(L.x - MAR_VOLTA.x, L.z - MAR_VOLTA.z) > MAR_VOLTA.r + 1) { L.z += v; return; } const a = Math.atan2(L.x - MAR_VOLTA.x, -(L.z - MAR_VOLTA.z)) + v / MAR_VOLTA.r; L.x = MAR_VOLTA.x + Math.sin(a) * MAR_VOLTA.r; L.z = MAR_VOLTA.z - Math.cos(a) * MAR_VOLTA.r; };
// 2) no leme do mercante no mar, com pack nas costas; 3) no convés (não no leme)
for (const leme of [true, false]) {
  const s = new Simulacao(MAPA_CLAREIRA);
  const L = s.adicionarJogador('L', 'Chefe', undefined, { conta: 51 }); L.criando = false; L.ciente = true; L.prog.nivel = 40;
  L.s = s; por(L, 1290.0, 100.5); L.y = 0.6; // o fim do Cais de Vael
  L.prog.mochila[L.prog.mochila.indexOf(null)] = { k: 'navio', n: 1 };
  s.veiculo('L', { acao: 'colocar', k: 'navio' }); s.veiculo('L', { acao: 'subir', k: 'navio' });
  ok(L.veiculo === 'navio', 'no leme');
  for (let i = 0; i < 20 * 40; i++) { navegar(L); s.passo(0.05); }
  ok(fundoAgua(L.x, L.z) > 0.5, `no mar (${L.x.toFixed(0)}, ${L.z.toFixed(0)})`);
  L.prog.pack = { k: PK, ox: 0, oz: 0 };
  if (!leme) { s.veiculo('L', { acao: 'largar', k: 'navio' }); s.passo(0.05); }
  const x0 = L.x, z0 = L.z, y0 = L.y;
  const e = entrar(reiniciar(s, L));
  const d = Math.hypot(e.L.x - x0, e.L.z - z0);
  ok(d < 3, `${leme ? 'leme' : 'convés'}: volta no navio (${d.toFixed(1)} m; y ${y0.toFixed(2)} -> ${e.L.y.toFixed(2)})`);
  ok(e.L.prog.pack?.k === PK, `${leme ? 'leme' : 'convés'}: o pack continua nas costas`);
  const nv = e.L.prog.navio?.chao; ok(nv && Math.hypot(nv.x - x0, nv.z - z0) < 8, `${leme ? 'leme' : 'convés'}: o navio fica ali (${nv ? Math.hypot(nv.x - x0, nv.z - z0).toFixed(1) : 'sem'} m)`);
}
// 4) nadando no mar (barquinho volta para a mochila): volta nadando ali, não na vila
{
  const s = new Simulacao(MAPA_CLAREIRA);
  const L = s.adicionarJogador('L', 'Chefe', undefined, { conta: 51 }); L.criando = false; L.ciente = true;
  L.s = s; por(L, 1290, 300); // mapa novo: no mar entre Vael e Aurora
  const e = entrar(reiniciar(s, L));
  ok(Math.hypot(e.L.x - 1290, e.L.z - 300) < 1, `nadando: volta ali (${Math.hypot(e.L.x - 1290, e.L.z - 300).toFixed(1)} m)`);
}
// 5) em pé no cais
{
  const s = new Simulacao(MAPA_CLAREIRA);
  const L = s.adicionarJogador('L', 'Chefe', undefined, { conta: 51 }); L.criando = false; L.ciente = true; L.prog.nivel = 40; L.prog.hist = { ...histNova(), p: HISTORIA.length }; // névoa aberta
  const c = s.mapa.cais[0]; L.x = c.x; L.z = c.z; L.y = s.terreno.altura(c.x, c.z, 5); L.chao = true;
  const e = entrar(reiniciar(s, L));
  ok(Math.hypot(e.L.x - c.x, e.L.z - c.z) < 1, `no cais: volta ali (${Math.hypot(e.L.x - c.x, e.L.z - c.z).toFixed(1)} m)`);
}
// 6) com os recrutas no time, no navio no mar: eles voltam com ele e sobem no navio
{
  const s = new Simulacao(MAPA_CLAREIRA);
  const L = s.adicionarJogador('L', 'Chefe', undefined, { conta: 51 }); L.criando = false; L.ciente = true; L.prog.nivel = 40; L.prog.ouro = 90000;
  const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); L.x = r.x + 1; L.z = r.z;
  s.cla('L', { acao: 'fundar', nome: 'Teste Reinicio' }); L.prog.cla.nv = 6;
  s.cla('L', { acao: 'recrutar', tier: 'recruta' }); s.cla('L', { acao: 'recrutar', tier: 'recruta' });
  for (const m of L.prog.cla.m) s.cla('L', { acao: 'funcao', id: m.id, fn: { k: 'seguir' } });
  const as = s.recrutasNoMundo(L).map((x) => x.amiga); as.forEach((a) => { a.s = s; });
  for (let i = 0; i < 20; i++) s.passo(0.05);
  L.s = s; por(L, 1290.0, 100.5); L.y = 0.6; as.forEach((a, i) => por(a, 1290.0 - 4 - i, 96.5));
  L.prog.mochila[L.prog.mochila.indexOf(null)] = { k: 'navio', n: 1 };
  s.veiculo('L', { acao: 'colocar', k: 'navio' }); s.veiculo('L', { acao: 'subir', k: 'navio' });
  for (let i = 0; i < 20 * 20 && !as.every((a) => a.bordo); i++) s.passo(0.05);
  for (let i = 0; i < 20 * 40; i++) { navegar(L); s.passo(0.05); }
  ok(as.every((a) => a.bordo), 'recrutas a bordo antes do reinício');
  const npcs = new Map(); s.salvarAmigas?.();
  for (const ctx of s.amigosIa) ctx.guardarAmiga?.();
  for (const n of s.npcsParaSalvar()) npcs.set(n.id, copia(n.dados));
  const prog = reiniciar(s, L);
  const s2 = new Simulacao(MAPA_CLAREIRA);
  for (const [id, d] of npcs) s2.carregarNpc?.(id, d);
  const L2 = s2.adicionarJogador('L2', 'Chefe', undefined, { conta: 51, progresso: prog }); L2.criando = false; L2.ciente = true;
  s2.entrarRecrutas(L2);
  const bs = s2.recrutasNoMundo(L2).map((x) => x.amiga);
  for (let i = 0; i < 20 * 5; i++) s2.passo(0.05);
  ok(Math.hypot(L2.x - L.x, L2.z - L.z) < 3, 'líder de volta no navio');
  ok(bs.length === 2 && bs.every((a) => a.time && a.time === L2.time), 'recrutas voltam no time');
  ok(bs.every((a) => a.bordo && Math.hypot(a.x - L2.x, a.z - L2.z) < 12), `e a bordo com ele (${bs.map((a) => `${Math.hypot(a.x - L2.x, a.z - L2.z).toFixed(0)} m${a.bordo ? ' a bordo' : ''}`).join(', ')})`);
}
