// Arena PvP 5x5 + X1 duelo melhor de 3 (antes 4x4; André 2026-11-21; times livres Sol x Lua e arena 3x maior desde 2026-11-30), shared/arena.js. Uso: node ferramentas/testes/arena-pvp.mjs
import { Simulacao, MAPA_CLAREIRA, PVP, LOJA_PVP } from '../../shared/index.js';
import { alturaMundo } from '../../shared/mundo.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import { progressoValido } from '../../shared/progresso.js';
import './_relogio-fixo.mjs'; // relógio e sorte fixos: o mesmo resultado em máquina rápida ou lenta (CI)
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('a', 'Yukmei', 'ruiva', { conta: 1 });
for (const x of s.amigosIa) x.amigaEntrar('a', true);
s.passo(0.05);
let vistos = [];
const correr = (seg) => { for (let t = 0; t < seg; t += 0.05) vistos.push(...s.passo(0.05)); };
const evs = (f) => [...vistos, ...s.eventos].filter(f);
const A = PVP.arena;

// a arena: chão plano, sem árvore
{ const G = gradeDoMundo(); let mx = -1e9, mn = 1e9; for (let g = 0; g < 6.28; g += 0.3) for (const f of [0, 0.5, 1]) { const h = alturaMundo(G, A.x + Math.cos(g) * A.r * f, A.z + Math.sin(g) * A.r * f); mx = Math.max(mx, h); mn = Math.min(mn, h); }
  ok(mx - mn < 0.6, `chão da arena plano (${(mx - mn).toFixed(2)} m)`);
  ok(MAPA_CLAREIRA.mata.filter((t) => Math.hypot(t.x - A.x, t.z - A.z) < A.r + 2).length === 0, 'nenhuma árvore na arena'); }

a.x = 0; a.z = 4; a.y = s.terreno.altura(0, 4); a.combateAte = 0;
const antes = { x: a.x, z: a.z, vida: a.vida = Math.round(a.vidaMax * 0.7) };
s.arenaPvp('a', { acao: 'fila' });
ok(s.filaPvp.length === 1, 'entrou na fila');
correr(PVP.espera + 0.2);
const M = s.partidaPvp;
ok(!!M && a.pvp?.M === M, 'depois da espera a partida começa');
const vidaAntes = a.pvp.de.vida; a.pvp.de.vida = Math.round(a.vidaMax * 0.6);
const meuLado = a.pvp.time, outroLado = meuLado === 'sol' ? 'lua' : 'sol';
ok(['sol', 'lua'].includes(meuLado), `os lados são Sol e Lua (${meuLado})`);
const chama = M.ids.filter((id) => s.jogadores.get(id).pvp.time === meuLado), geada = M.ids.filter((id) => s.jogadores.get(id).pvp.time === outroLado);
ok(chama.length === PVP.time && geada.length === PVP.time, `bots completam 5x5 (${chama.length}x${geada.length})`);
ok([...chama, ...geada].filter((id) => s.amigoIaDe(s.jogadores.get(id))).every((id) => ['cecilia', 'dario', 'lia', 'kira', 'rufo', 'lis', 'gael', 'kael', 'varek', 'ulric', 'sigrun', 'thorvald', 'leandro', 'renata', 'romulo', 'moana', 'caetano'].includes(s.amigoIaDe(s.jogadores.get(id))?.AMIGA.id)), 'bots sorteados entre todos (Chama e Geada, com Ulric)');
ok(Math.hypot(a.x - A.x, a.z - A.z) < A.r && a.vida === a.vidaMax, 'foi para a arena com a vida cheia');
ok(evs((e) => e.t === 'corrigir' && e.para === 'a').length > 0, 'o celular recebe o lugar novo');
const k = s.jogadores.get(geada[0]);
const v0 = k.vida; s.ferir(k, 30, a, { q: 1 });
ok(k.vida === v0, 'na contagem ninguém fere');
correr(PVP.contagem + 0.1);
ok(M.fase === 'luta' && s.inimigosDe(a).includes(k), 'na luta o outro time vira alvo');
ok(!s.inimigosDe(a).some((o) => o.pvp?.time === meuLado), 'o próprio time não é alvo');
const xp0 = a.prog.xp;
// obstáculos sólidos (André 2026-11-21: "não dessem pra passar por dentro"): o muro sul da praça do meio fica em (x, z - 9)
{ const muro = s.pertoNaMata(A.x, A.z - 9).filter((o) => o.arena && Math.hypot(o.x - A.x, o.z - (A.z - 9)) < 1);
  ok(muro.length > 0 && muro.every((o) => o.alto > s.terreno.altura(o.x, o.z) + 1), `muro da arena sólido e alto (${muro[0]?.alto} m)`);
  const sx = a.x, sz = a.z, sy = a.y;
  a.x = A.x; a.z = A.z - 9 + 0.05; a.y = s.terreno.altura(a.x, a.z); s.colidir(a);
  ok(muro.every((o) => Math.hypot(a.x - o.x, a.z - o.z) >= o.r + 0.3), 'o herói não atravessa o muro');
  a.x = A.x; a.z = A.z - 5; a.y = s.terreno.altura(a.x, a.z);
  const vk = k.vida, kx = k.x, kz = k.z, ky = k.y; k.x = A.x; k.z = A.z - 13; k.y = s.terreno.altura(k.x, k.z);
  const h = { dmg: 40, proj: { vel: 30, vida: 2, largura: 0.6, cor: '#fff' } };
  s.projeteis.push({ id: 999999, x: a.x, y: a.y + 1.2, z: a.z, dx: 0, dy: 0, dz: -1, h, dono: a, vida: 2, acertou: new Set() });
  for (let i = 0; i < 20; i++) s.passoProjeteis(0.05);
  ok(k.vida === vk, 'a flecha para no muro e não acerta quem está atrás');
  ok(bloqueia(), 'o NPC vê o muro entre ele e o alvo e contorna');
  function bloqueia() { const o = { x: A.x, z: A.z - 13 }, eu = { x: A.x, z: A.z - 5, y: a.y }; return !!s.bloqueioArena(eu, o); }
  Object.assign(a, { x: sx, z: sz, y: sy }); Object.assign(k, { x: kx, z: kz, y: ky }); }
k.canal = { hid: 'bola_fogo', h: { mana: 0 }, x: k.x, z: k.z }; // cai no meio da Bola de Fogo (André 2026-11-21: bots parados minutos)
k.vida = 5; s.ferir(k, 50, a, { q: 1 });
ok(k.morto && M.placar[meuLado] === 1 && M.stats.a.k === 1, 'zerou: cai e conta o abate');
ok(evs((e) => e.t === 'pvp' && e.fase === 'abate').length >= 1, 'todos ficam sabendo do abate');
correr(PVP.renascer + 0.2);
ok(!k.morto && k.vida === k.vidaMax && Math.hypot(k.x - A.x, k.z - A.z) < A.r, 'levanta na base');
ok(!k.canal, 'levanta sem a magia presa (senão o NPC fica parado para sempre)');
{ const x0 = k.x, z0 = k.z; correr(3); ok(k.morto || Math.hypot(k.x - x0, k.z - z0) > 1, 'o NPC volta a andar depois de renascer'); }
// fora da arena ninguém acerta quem está nela
const b = s.adicionarJogador('b', 'Luísa', 'ruiva', { conta: 2 }); b.x = A.x; b.z = A.z + 30; b.prog.nivel = 50;
const va = a.vida; s.ferir(a, 30, b, { q: 1 }); ok(a.vida === va, 'quem está fora não fere quem está na arena');
// guarda o lugar de antes
s.guardarPosicao(a); ok(Math.hypot(a.prog.pos.x - antes.x, a.prog.pos.z - antes.z) < 0.1, 'a conta guarda o lugar de antes da arena');
// a borda puxa de volta
if (a.morto) correr(PVP.renascer + 0.2); a.x = A.x + A.r + 5; a.z = A.z; s.passoArena(0.05); ok(Math.hypot(a.x - A.x, a.z - A.z) <= A.r, `saiu pela borda: volta para dentro (${Math.hypot(a.x - A.x, a.z - A.z).toFixed(1)} m, morto ${a.morto})`);
// o fim
vistos = []; for (let t = 0; t < PVP.duracao + 5 && M.fase !== 'fim'; t += 0.05) vistos.push(...s.passo(0.05));
const fim = evs((e) => e.t === 'pvp' && e.para === 'a' && e.fase === 'fim')[0];
ok(fim && fim.stats.length === PVP.time * 2 && fim.placar[meuLado] >= 1, 'no fim a janela traz os abates de cada um e o placar');
ok(fim && fim.ganhou > 0 && a.prog.pvp.pts === fim.ganhou, `ganhou Insígnias (${fim?.ganhou})`);
ok(a.prog.xp === xp0, 'a arena não dá nem tira XP');
let vidaVolta = 0; for (let i = 0; i < 84; i++) { const p = !!a.pvp; vistos.push(...s.passo(0.05)); if (p && !a.pvp) vidaVolta = a.vida; }
ok(!a.pvp && !s.partidaPvp && Math.hypot(a.x - antes.x, a.z - antes.z) < 0.5, 'voltou para onde estava');
ok(a.vida < a.vidaMax && a.vida <= a.vidaMax * 0.6 + 2, `com a vida de antes, a arena não cura (${Math.round(a.vidaMax * 0.6)} -> ${Math.round(vidaVolta)})`);
ok(s.amigosIa.every((c) => !c.amiga?.pvp), 'os NPCs saíram da arena');
// loja
a.prog.pvp.pts = 1000;
const tit = LOJA_PVP.find((o) => o.t);
s.arenaPvp('a', { acao: 'comprar', id: tit.id });
ok(a.prog.tit.tem.includes(tit.t) && a.prog.pvp.pts === 1000 - tit.preco, 'compra título exclusivo');
s.arenaPvp('a', { acao: 'comprar', id: tit.id }); ok(a.prog.pvp.pts === 1000 - tit.preco, 'não compra o mesmo título duas vezes');
s.arenaPvp('a', { acao: 'comprar', id: 'pocao5' }); ok(a.prog.pvp.pts === 1000 - tit.preco - 15, 'compra poções');
ok(progressoValido(JSON.parse(JSON.stringify(a.prog))).pvp?.pts === a.prog.pvp.pts, 'Insígnias ficam na conta');
// sair da fila
s.arenaPvp('a', { acao: 'fila' }); s.arenaPvp('a', { acao: 'sair' }); ok(!s.filaPvp.length, 'sai da fila');
// sair do jogo no meio da partida
a.combateAte = 0; // um bot da Geada no mundo pode ter batido nele depois da volta (5 da Geada desde 2026-11-23)
s.arenaPvp('a', { acao: 'fila' }); correr(PVP.espera + 0.3);
ok(a.pvp, 'segunda partida começou');
s.removerJogador('a'); ok(!a.pvp && Math.hypot(a.x - antes.x, a.z - antes.z) < 0.5, 'saiu do jogo na arena: volta para o lugar de antes');
correr(0.2); ok(s.partidaPvp && !s.partidaPvp.ids.includes('a'), 'a partida segue sem quem saiu');
for (const id of [...s.partidaPvp.ids]) { const o = s.jogadores.get(id); if (o.pvp.time === 'sol') s.sairArena(o, 'saiu'); }
correr(0.2); ok(s.partidaPvp?.fase === 'fim', 'sem ninguém de um time, a partida acaba');

// times (André 2026-11-22: "se eu estiver em time vai meu time, se não vai sorteio entre os bots"; 2026-11-30: "posso
// pegar Geada no meu time só nessa situação... fora isso, é totalmente aleatório")
{ const s2 = new Simulacao(MAPA_CLAREIRA);
  const h = s2.adicionarJogador('h', 'Yukmei', 'ruiva', { conta: 9 });
  for (const x of s2.amigosIa) x.amigaEntrar('h', true);
  s2.passo(0.05);
  const bots = (r) => s2.amigosIa.map((c) => c.amiga).filter((o) => o && (s2.racaDe(o) === 'geada') === (r === 'geada'));
  const vistos2 = new Set(); let ok1 = true, misto = 0, geadaComigo = 0, lados = new Set();
  for (let n = 0; n < 10; n++) {
    h.x = 0; h.z = 4; h.y = s2.terreno.altura(0, 4); h.combateAte = 0;
    s2.arenaPvp('h', { acao: 'fila' }); for (let t = 0; t < PVP.espera + 0.3; t += 0.05) s2.passo(0.05);
    const M2 = s2.partidaPvp; if (!M2) { ok1 = false; break; }
    const meus = M2.ids.map((id) => s2.jogadores.get(id)).filter((o) => o.pvp.time === h.pvp.time);
    vistos2.add(meus.map((o) => o.id).sort().join(',')); lados.add(h.pvp.time);
    for (const t of ['sol', 'lua']) { const rs = new Set(M2.ids.map((id) => s2.jogadores.get(id)).filter((o) => o.pvp.time === t).map((o) => s2.racaDe(o))); if (rs.size > 1) misto++; }
    if (meus.some((o) => s2.racaDe(o) === 'geada')) geadaComigo++;
    for (const id of [...M2.ids]) s2.sairArena(s2.jogadores.get(id), 'saiu'); for (let t = 0; t < 5; t += 0.05) s2.passo(0.05);
  }
  ok(ok1 && vistos2.size > 1, `sem time: os bots são sorteados (${vistos2.size} times diferentes em 10 partidas)`);
  ok(!bots('geada').length || geadaComigo > 0, `Geada pode cair no meu time (${geadaComigo} de 10 partidas)`);
  ok(!bots('geada').length || misto > 0, `times misturados Geada + Chama (${misto} lados mistos)`);
  ok(lados.size === 2, 'o herói cai no Sol ou na Lua (sorteio)');
  // no time: quem está no time do herói vai junto, do lado dele (bot da Geada não fica no time de quem é da Chama fora da
  // arena: a guerra desfaz; então o time montado é da Chama, e a Geada só chega pelo sorteio)
  for (const r of ['chama']) {
    const amigo = bots(r).find((o) => !o.pvp); if (!amigo) continue;
    const T = { lider: 'h', membros: ['h', amigo.id] }; h.time = T; amigo.time = T; (s2.times ||= new Set()).add(T);
    h.x = 0; h.z = 4; h.y = s2.terreno.altura(0, 4); h.combateAte = 0;
    s2.arenaPvp('h', { acao: 'fila' }); for (let t = 0; t < PVP.espera + 0.3; t += 0.05) s2.passo(0.05);
    ok(s2.partidaPvp && amigo.pvp?.time === h.pvp?.time, `no time: ${amigo.nome} (${r}) vai para o lado do herói`);
    ok(s2.partidaPvp?.ids.length === PVP.time * 2, `o resto é sorteado (${s2.partidaPvp?.ids.length} na arena)`);
    for (const id of [...(s2.partidaPvp?.ids || [])]) s2.sairArena(s2.jogadores.get(id), 'saiu'); for (let t = 0; t < 5; t += 0.05) s2.passo(0.05);
    h.time = null; amigo.time = null; s2.times.delete(T);
  } }
// dois jogadores de verdade no mesmo time: entram juntos
{ const s3 = new Simulacao(MAPA_CLAREIRA);
  const p = s3.adicionarJogador('p', 'Yukmei', 'ruiva', { conta: 11 }), q = s3.adicionarJogador('q', 'Luiza', 'ruiva', { conta: 12 });
  for (const x of s3.amigosIa) x.amigaEntrar('p', true);
  s3.passo(0.05);
  let juntos = 0;
  for (let n = 0; n < 4; n++) {
    const T = { lider: 'p', membros: ['p', 'q'] }; p.time = T; q.time = T; (s3.times ||= new Set()).add(T);
    for (const [o, x] of [[p, 0], [q, 2]]) { o.x = x; o.z = 4; o.y = s3.terreno.altura(x, 4); o.combateAte = 0; s3.arenaPvp(o.id, { acao: 'fila' }); }
    for (let t = 0; t < PVP.espera + 0.3; t += 0.05) s3.passo(0.05);
    if (p.pvp && q.pvp && p.pvp.time === q.pvp.time) juntos++;
    for (const id of [...(s3.partidaPvp?.ids || [])]) s3.sairArena(s3.jogadores.get(id), 'saiu'); for (let t = 0; t < 5; t += 0.05) s3.passo(0.05);
  }
  ok(juntos === 4, `dois jogadores no mesmo time entram juntos (${juntos}/4)`); }
// X1 (André 2026-12-15: "tipo duelo mesmo... melhor de 3... sempre com contagem de uma para outra... um espaço sem
// obstáculos"): arena própria limpa, fila própria; sem ninguém, um bot completa; cada round acaba na 1ª derrubada
{ const s4 = new Simulacao(MAPA_CLAREIRA);
  const p = s4.adicionarJogador('p', 'Yukmei', 'ruiva', { conta: 21 });
  for (const x of s4.amigosIa) x.amigaEntrar('p', true);
  s4.passo(0.05);
  const ev4 = []; const corre = (seg) => { for (let t = 0; t < seg; t += 0.05) ev4.push(...s4.passo(0.05)); };
  const X = PVP.modos.x1.arena;
  ok(X && X !== PVP.arena && Math.hypot(X.x - A.x, X.z - A.z) > A.r + X.r + 20, 'X1: arena própria, longe da 5x5');
  ok(MAPA_CLAREIRA.cenario.solidos.filter((o) => Math.hypot(o.x - X.x, o.z - X.z) < X.r).length === 0, 'X1: nenhum obstáculo dentro');
  ok(MAPA_CLAREIRA.mata.filter((t) => Math.hypot(t.x - X.x, t.z - X.z) < X.r + 2).length === 0, 'X1: nenhuma árvore dentro');
  { const G = gradeDoMundo(); let mx = -1e9, mn = 1e9; for (let g = 0; g < 6.28; g += 0.3) for (const f of [0, 0.5, 1]) { const h = alturaMundo(G, X.x + Math.cos(g) * X.r * f, X.z + Math.sin(g) * X.r * f); mx = Math.max(mx, h); mn = Math.min(mn, h); }
    ok(mx - mn < 0.6, `X1: chão plano (${(mx - mn).toFixed(2)} m)`); }
  p.x = 0; p.z = 4; p.y = s4.terreno.altura(0, 4); p.combateAte = 0;
  s4.arenaPvp('p', { acao: 'fila', modo: 'x1' });
  ok(s4.filaPvp[0]?.modo === 'x1', 'X1: entrou na fila do X1');
  corre(PVP.espera + 0.2);
  const M4 = s4.partidaDoModo('x1');
  ok(!!M4 && M4.modo === 'x1' && M4.ids.length === 2 && !s4.partidaPvp, `X1: um contra um (${M4?.ids.length} na arena)`);
  const outro = M4 && s4.jogadores.get(M4.ids.find((id) => id !== 'p'));
  ok(!!outro?.bot && outro.pvp.time !== p.pvp.time, 'X1: um bot aceita o desafio, do outro lado');
  ok(Math.hypot(p.x - X.x, p.z - X.z) < X.r && Math.abs(Math.hypot(p.x - outro.x, p.z - outro.z) - 20) < 1, `X1: os dois na arena do X1, a 20 m (${Math.hypot(p.x - outro.x, p.z - outro.z).toFixed(1)} m)`);
  const ini = ev4.find((e) => e.t === 'pvp' && e.fase === 'inicio' && e.para === 'p');
  ok(ini?.nome === 'X1' && ini.rounds === 3 && ini.arena.x === X.x, 'X1: o app recebe o nome, os rounds e a arena');
  corre(PVP.contagem + 0.1);
  ok(M4.fase === 'luta', 'X1: luta depois da contagem');
  // round 1: o herói derruba o bot
  const cai = (alvo, de) => { alvo.vida = 0; s4.golpeArena(alvo, de); };
  cai(outro, p);
  ok(M4.ganhos[p.pvp.time] === 1 && M4.fase === 'pausa' && outro.morto, 'X1: a 1ª derrubada acaba o round (o caído não levanta sozinho)');
  corre(1.6);
  ok(M4.round === 2 && M4.fase === 'contagem' && !outro.morto && outro.vida === outro.vidaMax && p.vida === p.vidaMax, 'X1: round 2 com contagem e vida cheia dos dois');
  ok(ev4.some((e) => e.t === 'pvp' && e.fase === 'round' && e.para === 'p' && e.round === 2), 'X1: o app recebe o round novo');
  ok(Math.abs(Math.hypot(p.x - outro.x, p.z - outro.z) - 20) < 1, 'X1: voltam para os lugares do começo');
  ok(!s4.inimigosDe(p).includes(outro), 'X1: na contagem ninguém acerta ninguém');
  corre(PVP.modos.x1.entreRounds + 0.1);
  // round 2: o bot derruba o herói (1 a 1); round 3: o herói ganha (2 a 1)
  cai(p, outro); corre(1.6 + PVP.modos.x1.entreRounds + 0.1);
  ok(M4.round === 3 && M4.ganhos.sol === 1 && M4.ganhos.lua === 1, 'X1: 1 a 1 vai para o round 3');
  cai(outro, p); corre(0.1);
  const fim4 = ev4.filter((e) => e.t === 'pvp' && e.fase === 'fim');
  const fp = fim4.find((e) => e.para === 'p');
  ok(M4.fase === 'fim' && fp?.resultado === 'v' && fp.ganhou === PVP.modos.x1.moeda.vitoria, `X1: 2 a 1, vitória (+${fp?.ganhou})`);
  corre(5);
  ok(!p.pvp && !outro.pvp && !s4.partidaDoModo('x1'), 'X1: depois do fim todo mundo volta');
  // 2 a 0: acaba sem o 3º round; perdedor sem round ganha menos que o perdedor com 1
  p.combateAte = 0; s4.arenaPvp('p', { acao: 'fila', modo: 'x1' }); corre(PVP.espera + 0.2);
  const M5 = s4.partidaDoModo('x1'), o5 = s4.jogadores.get(M5.ids.find((id) => id !== 'p'));
  corre(PVP.contagem + 0.1); cai(p, o5); corre(1.6 + PVP.modos.x1.entreRounds + 0.1); cai(p, o5); corre(0.1);
  const f5 = [...ev4, ...s4.eventos].filter((e) => e.t === 'pvp' && e.fase === 'fim' && e.para === 'p').pop();
  ok(M5.fase === 'fim' && M5.round === 2 && f5?.resultado === 'd' && f5.ganhou === PVP.modos.x1.moeda.derrota, `X1: 0 a 2 acaba no 2º round (+${f5?.ganhou})`);
  ok(PVP.modos.x1.moeda.vitoria > PVP.modos.x1.moeda.derrota1 && PVP.modos.x1.moeda.derrota1 > PVP.modos.x1.moeda.derrota, 'X1: vitória > derrota com 1 round > 2 a 0');
  corre(5);
  // tempo do round acabou sem derrubada: vence quem tem mais vida
  p.combateAte = 0; s4.arenaPvp('p', { acao: 'fila', modo: 'x1' }); corre(PVP.espera + 0.2);
  const M6 = s4.partidaDoModo('x1'), o6 = s4.jogadores.get(M6.ids.find((id) => id !== 'p'));
  corre(PVP.contagem + 0.1); s4.amigoIaDe(o6)?.pararAmiga(o6); o6.ia && (o6.ia.cer = null);
  M6.fim = s4.tempo + 0.2; o6.vida = o6.vidaMax * 0.5; corre(0.3);
  ok(M6.ganhos[p.pvp.time] === 1, 'X1: no fim do tempo do round vence quem tirou mais vida');
  // o outro sai no meio: quem ficou vence
  corre(1.6); s4.sairArena(o6, 'saiu'); corre(0.1);
  const f6 = [...ev4, ...s4.eventos].filter((e) => e.t === 'pvp' && e.fase === 'fim' && e.para === 'p').pop();
  ok(M6.fase === 'fim' && f6?.resultado === 'v', 'X1: o outro saiu, quem ficou vence');
  corre(5);
  // trocar de fila: estando na do 5x5 e pedindo o X1, sai da outra
  p.combateAte = 0; s4.arenaPvp('p', { acao: 'fila' }); s4.arenaPvp('p', { acao: 'fila', modo: 'x1' });
  ok(s4.filaPvp.length === 1 && s4.filaPvp[0].modo === 'x1', 'trocar de modo não deixa a pessoa em duas filas');
  s4.arenaPvp('p', { acao: 'sair' });
  // dois jogadores no X1: começa na hora, um contra o outro; e o 5x5 roda junto, na outra arena
  const q = s4.adicionarJogador('q', 'Luiza', 'ruiva', { conta: 22 }); s4.passo(0.05);
  for (const [o, x] of [[p, 0], [q, 2]]) { o.x = x; o.z = 4; o.y = s4.terreno.altura(x, 4); o.combateAte = 0; s4.arenaPvp(o.id, { acao: 'fila', modo: 'x1' }); }
  s4.passo(0.05);
  ok(s4.partidaDoModo('x1') && p.pvp && q.pvp && p.pvp.time !== q.pvp.time && s4.partidaDoModo('x1').ids.length === 2, 'X1 com 2 jogadores: começa na hora, um contra o outro');
  const r = s4.adicionarJogador('r', 'Rita', 'ruiva', { conta: 23 }); s4.passo(0.05); r.x = 4; r.z = 4; r.y = s4.terreno.altura(4, 4); r.combateAte = 0;
  s4.arenaPvp('r', { acao: 'fila', modo: '5x5' }); corre(PVP.espera + 0.2);
  ok(!!s4.partidaPvp && r.pvp?.M === s4.partidaPvp && !!s4.partidaDoModo('x1'), '5x5 e X1 ao mesmo tempo, cada um na sua arena');
}
// 5x5 com o clã inteiro (André 2026-12-15: "posso ir com o meu clã inteiro"): líder + 4 no time = um lado todo
{ const s5 = new Simulacao(MAPA_CLAREIRA);
  const h = s5.adicionarJogador('h', 'Yukmei', 'ruiva', { conta: 31 });
  for (const x of s5.amigosIa) x.amigaEntrar('h', true);
  s5.passo(0.05);
  const livres = s5.amigosIa.map((c) => c.amiga).filter((o) => o && !o.morto && !o.duelo && !o.veiculo && !s5.naCaverna(o) && s5.racaDe(o) === s5.racaDe(h)).slice(0, 4); // da Chama, como o herói (a guerra desfaz time com a Geada fora da arena)
  const T = { lider: 'h', membros: ['h', ...livres.map((o) => o.id)] }; h.time = T; for (const o of livres) o.time = T; (s5.times ||= new Set()).add(T);
  h.x = 0; h.z = 4; h.y = s5.terreno.altura(0, 4); h.combateAte = 0;
  s5.arenaPvp('h', { acao: 'fila', modo: '5x5' }); for (let t = 0; t < PVP.espera + 0.3; t += 0.05) s5.passo(0.05);
  const M5 = s5.partidaPvp, meus = M5 ? M5.ids.filter((id) => s5.jogadores.get(id).pvp.time === h.pvp.time) : [];
  ok(livres.length === 4 && M5?.modo === '5x5' && M5.ids.length === 10, `5x5: 10 na arena (${M5?.ids.length})`);
  ok(livres.every((o) => meus.includes(o.id)) && meus.length === 5, `5x5: o time de 5 entra inteiro do mesmo lado (${meus.length})`);
}
