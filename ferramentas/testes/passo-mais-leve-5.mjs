// Passo do servidor mais leve, o mesmo jogo, parte 5 (André 2026-12-25: "deixe mais otimizado possível, mesmo usando esse
// computador mais vagabundo"). A mesma partida roda em dois processos, com a mesma sorte: um pelo caminho de hoje e outro
// pelo inteiro, e tudo tem que sair igual (corpos, monstros e eventos de cada passo):
//  1. monstro de campo quieto (simulacao.js passo, _quietos): sem ninguém perto e sem nada mudar nele, faz só o passo curto.
//  2. herói e bot procurando ou esbarrando em monstro (celulasInim): só as células em volta, na ordem da lista.
//  3. a cópia das posições dos monstros (posInimigos, _basInim): a do passo passado, com só quem andou regravado.
//  4. perto da dungeon (dungeon.js pertoDaDungeon): fora da caixa dela, com a folga, nem olha as células.
// Sem rede. Uso: node ferramentas/testes/passo-mais-leve-5.mjs
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
if (!process.argv[2]) {
  const roda = async (modo) => JSON.parse((await promisify(execFile)(process.execPath, [fileURLToPath(import.meta.url), modo], { maxBuffer: 1 << 26 })).stdout.trim().split('\n').pop());
  const [a, b] = await Promise.all([roda('leve'), roda('inteiro')]);
  const dif = a.marcas.findIndex((m, i) => m !== b.marcas[i]);
  ok(a.marcas.length === b.marcas.length && a.marcas.length > 500 && dif < 0, `${a.marcas.length} passos iguais aos do caminho inteiro${dif >= 0 ? ` (o primeiro diferente: ${dif})` : ''}`);
  ok(a.curtos > a.marcas.length * 1000 && b.curtos < 100, `o passo curto foi usado: ${a.curtos} vezes (no caminho inteiro nenhuma; ${b.curtos} monstros saíram no meio de um passo)`);
  ok(a.celulas > 5000 && a.feridos > 20 && a.mortos > 0, `${a.celulas} buscas pelas células, ${a.feridos} monstros quietos feridos, ${a.mortos} mortos`);
  ok(a.dungeon > 100 && a.dungeonRuim === 0, `perto da dungeon igual ao de antes (${a.dungeon} pontos dentro, ${a.dungeonRuim} diferentes)`);
} else {
  await import('./_relogio-fixo.mjs');
  const { Simulacao, MAPA_CLAREIRA } = await import('../../shared/index.js');
  const { DUNGEONS_GRADE, noDungeon, pertoDaDungeon } = await import('../../shared/dungeon.js');
  const leve = process.argv[2] === 'leve', P = Simulacao.prototype, R = { marcas: [], curtos: 0, celulas: 0, feridos: 0, mortos: 0, dungeon: 0, dungeonRuim: 0 };
  if (leve) { const c = P.celulasInim; P.celulasInim = function (...a) { R.celulas++; return c.apply(this, a); }; } else {
    P.celulasInim = () => null;
    Object.defineProperty(P, '_quietos', { get: () => ({ l: [], x: [], z: [], cel: [] }), set() {} });
    Object.defineProperty(P, '_basInim', { get: () => undefined, set() {} });
  }
  let inteiros = 0; const passoInimigo = P.passoInimigo; P.passoInimigo = function (e, dt) { inteiros++; return passoInimigo.call(this, e, dt); };
  const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
  const H = [0, 1, 2].map((i) => s.adicionarJogador('p' + i, 'P' + i, 'ruiva', { conta: 9 + i }));
  for (const a of s.amigosIa) a.amigaEntrar('p0', false);
  for (let i = 0; i < 700; i++) {
    const L = s.inimigos.filter((e) => !e.morto && !e.sub && !e.bm && !e.treino && !e.cr);
    if (i % 60 === 0) H.forEach((h, k) => { const m = L[(i * 7 + k * 331) % L.length]; h.x = m.x + (i % 120 ? 2 : 12); h.z = m.z; h.y = m.y; h.vida = h.vidaMax = 1e9; h.protegidoAte = 0; h.entrandoAte = 0; }); // no meio do grupo, ou a 12 m (na célula e fora da vista)
    if (i % 7 === 0) { // mexe em monstro quieto e longe de todos: golpe, congelar, empurrão, trava, mudar de lugar, matar
      const e = L[(i * 13 + 5) % L.length], h = H[i % 3], q = (i / 7) % 6;
      if (q === 0) { s.ferir(e, 5, h); R.feridos++; } else if (q === 1) e.parado = s.tempo + 1; else if (q === 2) e.dash = { vx: 6, vz: 3, t: 0.3 };
      else if (q === 3) e.trava = 0.4; else if (q === 4) { e.x += 9; e.z -= 4; } else { s.ferir(e, 1e12, h); R.feridos++; if (e.morto) R.mortos++; }
    }
    if (i % 90 === 45) { const j = s.amigosIa[i % s.amigosIa.length].amiga, m = L[(i * 3) % L.length]; if (j) { j.x = m.x + 0.4; j.z = m.z + 0.3; } } // bot em cima de um monstro: esbarra
    inteiros = 0; const ev = s.passo(0.05); R.curtos += Math.max(0, s.inimigos.length - inteiros);
    const h = createHash('sha1'); h.update(JSON.stringify(ev));
    for (const e of s.inimigos) h.update(`${e.id},${e.x},${e.y},${e.z},${e.ry},${e.vida},${e.ataqueCd},${e.anim},${e.agro},${e.vez},${e.trava},${e.voltando};`);
    for (const j of s.jogadores.values()) h.update(`${j.id},${j.x},${j.y},${j.z},${j.ry},${j.vida},${j.anim},${j.prog?.ouro},${j.prog?.xp};`);
    R.marcas.push(h.digest('hex').slice(0, 12));
  }
  // a volta de antes, sem o atalho da caixa
  const F = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]];
  const antes = (x, z, y, f = 0.6) => { for (const D of DUNGEONS_GRADE) for (const [ox, oz] of F) { const c = noDungeon(D, x + ox * f, z + oz * f); if (c && y < c.topo - 0.2) return c; } return null; };
  for (const D of DUNGEONS_GRADE) for (let i = 0; i < 3000; i++) {
    const [ax, az, bx, bz] = D.caixa, b = i % 3 === 0, u = Math.random(), v = Math.random(); // um terço bem na beira da caixa
    const x = b ? (i % 2 ? ax : bx) + (u - 0.5) * 2 : ax - 3 + u * (bx - ax + 6), z = b && i % 4 < 2 ? (i % 4 ? az : bz) + (v - 0.5) * 2 : az - 3 + v * (bz - az + 6), y = -30 + Math.random() * 40;
    const p = pertoDaDungeon(x, z, y), q = antes(x, z, y); if (q) R.dungeon++;
    if (JSON.stringify([p?.y, p?.topo, p?.D?.id]) !== JSON.stringify([q?.y, q?.topo, q?.D?.id])) R.dungeonRuim++;
  }
  console.log(JSON.stringify(R));
}
