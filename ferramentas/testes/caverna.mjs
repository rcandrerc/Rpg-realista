// Teste da primeira dungeon, a Caverna da Montanha (André 2026-11-06): túnel contínuo dentro da montanha (sem loading),
// Gaspar faz o passe com material dos monstros, o selo só deixa passar quem usou o passe, os monstros das salas só
// nascem com alguém lá dentro e somem quando a caverna esvazia. Uso: node ferramentas/testes/caverna.mjs
import { Simulacao, MAPA_CLAREIRA, CAVERNA, TUNEL, CAVERNA_DUNGEON, ITENS } from '../../shared/index.js';
import { noTunel, pontoDoTunel } from '../../shared/caverna.js';
import { alturaMontanha } from '../../shared/relevo.js';
import { dentroDoMapa } from '../../shared/mapa.js';
import './_tudo-aberto.mjs'; // progressão (2026-11-10): este teste não é sobre a névoa nem a trava de nível
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), T = s.terreno;

// 1) o túnel cabe na montanha: rocha por cima de todo o túnel depois da boca, tudo dentro do mapa
let pouca = 0;
for (const a of TUNEL.amostras) {
  if (a.s < 14) continue;
  for (const k of [-1, 0, 1]) { const p = pontoDoTunel(a.s, (a.l + 1) * k); if (alturaMontanha(p.x, p.z) < a.y + a.teto + 1) pouca++; }
}
ok(pouca === 0, `rocha por cima do túnel todo (${TUNEL.amostras.length} amostras, ${TUNEL.total} m)`);
ok(TUNEL.amostras.every((a) => dentroDoMapa(MAPA_CLAREIRA, a.x, a.z, 2.2)), 'túnel inteiro dentro do mapa andável');
ok(ITENS.passe_caverna && ITENS.fragmento, 'itens novos: passe e fragmento');

// 2) chão contínuo: andando pelo meio do túnel, de fora até o fundo, nunca tem degrau maior que um passo
let y = T.altura(TUNEL.amostras[0].x, TUNEL.amostras[0].z, 99), pior = 0;
// 2026-12-03 (Dungeons de Aethra): o túnel acabava no salão da boca da dungeon de grade. MUNDO SEPARADO (André
// 2026-12-09): não tem mais boca; o túnel acaba no selo e o passe leva o time direto para dentro. Anda até o fim do túnel
const fim = TUNEL.amostras[TUNEL.amostras.length - 1];
for (let sv = 0; sv <= TUNEL.total; sv += 0.25) {
  const q = pontoDoTunel(Math.min(sv, TUNEL.total)), ex = Math.max(0, sv - TUNEL.total), p = { x: q.x + fim.dx * ex, z: q.z + fim.dz * ex };
  const h = T.altura(p.x, p.z, y + 0.3);
  pior = Math.max(pior, Math.abs(h - y)); y = h;
}
ok(pior < 0.2, `da trilha até o fim do túnel sem degrau (maior diferença em 25 cm: ${pior.toFixed(3)} m)`);
const meio = pontoDoTunel(14);
ok(Math.abs(T.altura(meio.x, meio.z, meio.y + 0.3) - meio.y) < 0.01, 'lá dentro o chão é o da caverna');
ok(T.altura(meio.x, meio.z) > meio.y + 8, 'quem anda por cima da montanha continua na encosta (' + T.altura(meio.x, meio.z).toFixed(1) + ' m)');
const parede = pontoDoTunel(14, meio.l + 1.2);
ok(T.altura(parede.x, parede.z, meio.y + 0.3) > meio.y + 5, 'um passo para o lado é parede de rocha');
ok(T.teto(meio.x, meio.z, meio.y + 0.3) < meio.y + 8, 'a cabeça bate no teto da caverna');

// 3) Gaspar faz o passe
const j = s.adicionarJogador('A', 'Ana');
const g = MAPA_CLAREIRA.npcs.find((n) => n.id === CAVERNA_DUNGEON.npc);
ok(!!g && !noTunel(TUNEL, g.x, g.z, 0.3), 'Gaspar está fora do túnel, na boca: ' + g.x + ', ' + g.z);
Object.assign(j, { x: g.x + 1.2, z: g.z, y: T.altura(g.x + 1.2, g.z) });
s.eventos = [];
s.item('A', { acao: 'fazer_passe' });
ok(s.eventos.some((e) => /Falta/.test(e.texto || '')), 'sem material: ' + s.eventos.map((e) => e.texto).join(' | '));
for (const [k, n] of Object.entries(CAVERNA_DUNGEON.passe)) j.prog.mochila[j.prog.mochila.indexOf(null)] = { k, n };
s.eventos = [];
s.item('A', { acao: 'fazer_passe' });
ok(j.prog.mochila.some((o) => o?.k === 'passe_caverna') && !j.prog.mochila.some((o) => o?.k === 'fragmento'), 'fez o passe e gastou o material');

// 4) selo: sem usar o passe, o servidor não deixa passar
const ir = (sv) => { const p = pontoDoTunel(sv); j.orc = 99; return s.posicaoCliente('A', { x: p.x, y: p.y, z: p.z, ry: 0 }); };
ok(ir(CAVERNA.porta - 2), 'chega até a frente do selo');
ok(!ir(CAVERNA.porta + 1.5), 'sem passe usado o selo segura');
s.eventos = [];
s.item('A', { acao: 'usar_passe' });
ok(!!j.caverna && !j.prog.mochila.some((o) => o?.k === 'passe_caverna'), 'usou o passe: entrada liberada e o passe gasto');
ok(s.eventos.some((e) => e.t === 'caverna' && e.aberta), 'avisa o app que o selo abriu');

// 5) as salas do túnel antigo saíram (remoção aprovada, 2026-12-03): os monstros agora são as ondas da corrida da
// dungeon de grade (ferramentas/testes/dungeon-corrida.mjs)
ok(CAVERNA_DUNGEON.salas.length === 0, 'túnel sem as salas antigas');
// mundo separado (André 2026-12-09): o passe leva direto para dentro da dungeon de grade
ok(s.naDungeon(j) && !!j.corrida, 'o passe levou direto para dentro da dungeon');

// 7) saiu pelo botão Sair (fora de luta): perde a entrada
for (const e of [...(s.corridaDe(j)?.mobs || [])]) s.ferir(e, 1e12, j);
for (let t = 0; t < 20; t++) s.passo(0.05);
for (const e of s.inimigos) if (!e.morto && Math.hypot(e.x - j.x, e.z - j.z) < 12) s.ferir(e, 1e12, j);
s.sairDungeonPedido('A');
for (let t = 0; t < 4; t++) s.passo(0.05);
ok(!j.caverna && !s.naDungeon(j), 'saiu da caverna: a entrada acabou');
ok(!ir(CAVERNA.porta + 1.5), 'para entrar de novo precisa de outro passe');

