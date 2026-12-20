// André 2026-12-17 ("quando cheguei lá meus recrutas já estavam com o pack nas costas. Quando eu mandei ele tirar o pack do
// mercante e entregar, eles ficaram bugados lá... o primeiro eles caíram na água"): cais em T, mercante atracado no dente da
// ponta (vaga 5, a ~65 m do mercador da raiz), o time a bordo com o André, 2 recrutas já com pack nas costas e o porão com 8.
// Ordem mercante -> mercador: ninguém para com pack ("Sem mercador": o raio era 60 m) e, acabada a ordem, ninguém volta
// para o André pela água (seguia reto do dente até a raiz).
// Uso: node ferramentas/testes/cais-t-entrega-recruta.mjs (roda os 2 casos: André a bordo e André na raiz do cais)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
if (!process.env.CASO) { // cada caso num processo (mundo novo)
  for (const caso of ['bordo', 'raiz']) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, CASO: caso }, encoding: 'utf8' });
    process.stdout.write(r.stdout); process.stderr.write(r.stderr);
    ok(r.status === 0, `caso ${caso}`);
  }
} else {
  const { Simulacao, MAPA_CLAREIRA, VEICULOS } = await import('../../shared/index.js');
  const { fundoAgua } = await import('../../shared/transporte.js');
  await import('./_tudo-aberto.mjs');
  const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
  const C = MAPA_CLAREIRA.cais.find((c) => c.id === 'cais_porto_vael'), dx = Math.sin(C.ry), dz = Math.cos(C.ry);
  const P = (u, v) => ({ x: C.x + dx * u + dz * v, z: C.z + dz * u - dx * v });
  Object.assign(j, { criando: false, morto: false, ciente: true });
  const A = s.atracas().find((a) => a.cais === C.id && a.pente && a.n === 5);
  const longe = () => ({ k: 'lenha', ox: -600, oz: -600, mo: 'm_lenha', ra: 'chama' }); // feito do outro lado do continente
  j.prog.navio = { porao: Array.from({ length: 8 }, longe), chao: { x: A.x, z: A.z, ry: A.ry }, vida: VEICULOS.navio.vida, quebrado: false };
  j.prog.nivel = 40; j.prog.ouro = 50000;
  const rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); Object.assign(j, { x: rec.x + 1, z: rec.z });
  s.cla('andre', { acao: 'fundar', nome: 'Brasil' }); j.prog.cla.nv = 5;
  for (let i = 0; i < 4; i++) s.cla('andre', { acao: 'recrutar', tier: 'veterano' });
  const bots = s.recrutasNoMundo(j); ok(bots.length === 4, `4 recrutas (${bots.length})`);
  bots.forEach((b, i) => { s.cla('andre', { acao: 'funcao', id: b.AMIGA.id, fn: { k: 'seguir' } }); const q = P(-C.d / 2 - 2 - i, 1); Object.assign(b.amiga, { x: q.x, z: q.z, y: 0.6 }); });
  bots.slice(0, 2).forEach((b) => { b.amiga.prog.pack = longe(); });
  Object.assign(j, { x: A.x, z: A.z, y: 1.2 }); // André no convés: o time sobe junto (bordoBot)
  for (let i = 0; i < 20 * 8; i++) s.passo(0.05);
  ok(bots.every((b) => b.amiga.bordo), 'o time subiu no mercante');
  if (process.env.CASO === 'raiz') { const q = P(-2, 0); Object.assign(j, { x: q.x, z: q.z, y: 0.6 }); } // André desce e vai pra raiz
  const nado = new Map(); // passos na água: fora do cais, ou caído do lado dele (por baixo do tablado)
  s.tempo += 3; s.ordemPackTime('andre', { de: 'mercante', pra: 'mercador', para: '*' });
  let t = 0;
  for (; t < 20 * 300; t++) {
    s.passo(0.05);
    for (const b of bots) { const d = b.amiga; if (!d.bordo && !s.aBordo(d.x, d.z, d.y) && fundoAgua(d.x, d.z) > 0.3 && (!s.caisEm(d.x, d.z, 0.3) || d.y < s.terreno.altura(d.x, d.z) - 0.5)) nado.set(b.AMIGA.nome, (nado.get(b.AMIGA.nome) || 0) + 1); }
    if (process.env.DBG && t % 40 === 0) console.log((t / 20).toFixed(0), bots.map((b) => { const d = b.amiga, o = d.x - C.x, q = d.z - C.z; return `${b.AMIGA.nome} u${(o * dx + q * dz).toFixed(1)} v${(o * dz - q * dx).toFixed(1)} ${d.bordo ? 'B' + (d.bordo.pk ? 'k' : '') : '-'}${d.prog.pack ? 'P' : ''} ${d.ia.funcaoSt?.txt || ''}`; }).join(' | '));
    if (!j.prog.navio.porao.length && bots.every((b) => !b.amiga.prog.pack && !b.amiga.ia.packOrdem)) break;
  }
  for (let i = 0; i < 20 * 25; i++) { s.passo(0.05); for (const b of bots) { const d = b.amiga; if (!s.aBordo(d.x, d.z, d.y) && fundoAgua(d.x, d.z) > 0.3 && (!s.caisEm(d.x, d.z, 0.3) || d.y < s.terreno.altura(d.x, d.z) - 0.5)) nado.set(b.AMIGA.nome, (nado.get(b.AMIGA.nome) || 0) + 1); } } // voltam a seguir o André
  const st = bots.map((b) => `${b.AMIGA.nome}: ${b.amiga.ia.funcaoSt?.txt || ''}`).join('; ');
  ok(!j.prog.navio.porao.length, `${process.env.CASO}: porão vazio em ${(t / 20).toFixed(0)} s (${j.prog.navio.porao.length}) (${st})`);
  ok(bots.every((b) => !b.amiga.prog.pack), `${process.env.CASO}: ninguém parou com pack nas costas (${st})`);
  ok([...nado.values()].every((n) => n < 20 * 15), `${process.env.CASO}: ninguém foi pela água (${[...nado].map(([k, n]) => k + ' ' + (n / 20).toFixed(1) + ' s').join(', ') || 'zero'})`);
}
