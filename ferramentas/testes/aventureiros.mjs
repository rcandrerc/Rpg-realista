// Os 20 aventureiros (André 2026-11-11): iguais à Cecília e ao Dario por dentro, vivem sozinhos no mundo (caçam no campo
// do nível, voltam para a vila, vendem, consertam, compram poção, de noite ficam na vila), sem casa, save na tabela mundo,
// nunca passam do jogador mais alto do servidor, e ganham XP devagar no tempo em que ninguém jogou.
// Uso: node ferramentas/testes/aventureiros.mjs
import { Simulacao, MAPA_CLAREIRA, AVENTUREIROS, AMIGOS_VIRTUAIS, CEREBRO, NPC_VIDA, CRIADOR, aparenciaValida, IA_CONVERSA } from '../../shared/index.js';
IA_CONVERSA.ligada = true; // testa o sistema de IA guardado (desligado no jogo desde 2026-11-18)
import { NPCS_NO_MUNDO, AV_PROMOVIDOS, CLAS_NPC } from '../../shared/dados.js'; NPCS_NO_MUNDO.aventureiros = null; // aqui o teste usa os 20 (no jogo andam só os de NPCS_NO_MUNDO)
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

ok(AVENTUREIROS.length === 18 && AV_PROMOVIDOS.length === 2 && AMIGOS_VIRTUAIS.length === 21, '18 aventureiros + Cecília, Dario e Lia (o Gael foi para a Geada)');
ok(new Set(AMIGOS_VIRTUAIS.map((d) => d.id)).size === 21 && new Set(AMIGOS_VIRTUAIS.map((d) => d.conta)).size === 21, 'ids e contas sem repetir');
ok(AVENTUREIROS.every((d) => CRIADOR.corpos.includes(d.visual)), 'todos no padrão do criador (Ruiva e cabelo_m)');
ok(AVENTUREIROS.every((d) => { const a = aparenciaValida(d.aparencia); return ['cabelo', 'olhos', 'pele', 'roupa', 'calca'].every((k) => a[k] === d.aparencia[k]) && a.penteado === (d.aparencia.penteado ?? null); }), 'cores e penteado da paleta do criador (o servidor não troca nada)');
ok(AVENTUREIROS.every((d) => d.visual === (d.genero === 'm' ? 'cabelo_m' : 'ruiva')), 'moças na Ruiva, rapazes no cabelo_m');
ok(AMIGOS_VIRTUAIS.every((d) => CEREBRO.jeitos[d.id]), 'cada um com o seu jeito no cérebro');
ok(AVENTUREIROS.every((d) => d.terreno === null && d.persona && d.nivelInicial >= 1), 'sem terreno, com persona e nível inicial');

// ---------- no mundo ----------
const s = new Simulacao(MAPA_CLAREIRA);
s.nivelTetoNpc = 12; // o jogador mais alto do servidor
const d = s.adicionarJogador('andre', 'André', 'ruiva', {});
for (const x of s.amigosIa) x.amigaEntrar('andre', false); // sem chave: vê todos, não conversa
const aventureiros = s.amigosIa.filter((x) => !x.AMIGA.terreno && !x.AMIGA.rival); // a Geada (Chama x Geada) fica de fora: tem teste próprio (guerra.mjs)
ok(aventureiros.length === 18 && aventureiros.every((x) => x.amiga && s.jogadores.has(x.AMIGA.id)), 'os 18 entram no mundo junto com qualquer jogador');
ok(aventureiros.every((x) => !x.amigaFalam.has('andre') && x.amigaDono == null), 'sem chave: nenhum vira "dono" de ninguém');
// sem teto de nível para nenhum bot (André 2026-12-02, varredura: "Sem teto para todo bot")
ok(aventureiros.find((x) => x.AMIGA.id === 'helena').amiga.prog.nivel === 20 && aventureiros.find((x) => x.AMIGA.id === 'tome').amiga.prog.nivel === 5 && aventureiros.every((x) => x.amiga.semTeto), 'nível da lista, sem teto do jogador mais alto (Helena 20, Tomé 5)');
ok(aventureiros.every((x) => x.amiga.prog.equip.cajado && x.amiga.prog.equip.espada), 'espada e cajado, como todo herói');
const lia = aventureiros.find((x) => x.AMIGA.id === 'tome'), isolda = aventureiros.find((x) => x.AMIGA.id === 'isolda');
for (let i = 0; i < 3; i++) s.passo(0.05);
ok(isolda.amiga.prog.atr.int > lia.amiga.prog.atr.int, `pontos pelo jeito: Isolda (cajado) Int ${isolda.amiga.prog.atr.int}, Tomé Int ${lia.amiga.prog.atr.int}`);
const M0 = NPC_VIDA.moradia[0];
ok(aventureiros.every((x) => Math.hypot(x.amiga.x - M0.x, x.amiga.z - M0.z) <= M0.r + 0.5), 'nascem espalhados na vila');
// algumas horas de jogo (de dia): saem para caçar, matam, ganham XP, voltam
const xp0 = aventureiros.map((x) => x.amiga.prog.nivel * 1e6 + x.amiga.prog.xp);
// tempo de CPU deste processo (não o do relógio): no GitHub os testes rodam 4 de cada vez e o relógio contava a espera
// pelos outros (9-10 ms lá, 6 ms aqui sozinho)
const t0 = performance.now(), cpu0 = process.cpuUsage(); let passos = 0;
const fases = new Set(), longe = new Set(), dia = { h: 12, t: Date.now() };
for (let i = 0; i < 20 * 60 * 6; i++) { // 6 minutos
  for (const x of aventureiros) x.amiga.prog.dia = dia; // meio-dia fixo (a hora do jogo segue o relógio de verdade)
  s.passo(0.05); passos++;
  if (i % 200 === 0) for (const x of aventureiros) { if (x.amiga.ia.av) fases.add(x.amiga.ia.av.fase); if (Math.hypot(x.amiga.x - M0.x, x.amiga.z - M0.z) > 40) longe.add(x.AMIGA.id); }
}
const cpu = process.cpuUsage(cpu0), ms = (cpu.user + cpu.system) / 1000 / passos, msRelogio = (performance.now() - t0) / passos;
const ganhou = aventureiros.filter((x, i) => x.amiga.prog.nivel * 1e6 + x.amiga.prog.xp > xp0[i]).length;
console.log('fases vistas:', [...fases].join(', '), '| longe da vila:', longe.size, '| ganharam XP:', ganhou, '| ms por passo:', ms.toFixed(2));
ok(fases.has('ir') && fases.has('cacar'), 'saem para o campo e caçam sozinhos');
ok(longe.size >= 10, `andam pelo mundo (${longe.size} de 20 saíram da vila)`);
ok(ganhou >= 5, `ganham XP caçando (${ganhou} de 20)`);
ok(aventureiros.every((x) => x.amiga.semTeto), 'todo aventureiro sem teto de nível (como a Geada e os recrutas)');
// limite: 8 ms; no GitHub (máquina ~2x mais lenta) 12 ms (André 2026-11-23, PR 846). O servidor tem 50 ms por passo
// André 2026-11-30 (quarto clã da Geada, +5 bots: 23 -> 28 no mundo deste teste): 10 ms aqui, 16 no GitHub; o servidor tem 50 ms
const limiteMs = process.env.GITHUB_ACTIONS ? 16 : 10;
ok(ms < limiteMs, `custo: ${ms.toFixed(2)} ms de CPU por passo com ${s.amigosIa.filter((x) => x.amiga).length} NPCs no mundo (relógio ${msRelogio.toFixed(2)} ms; limite ${limiteMs} ms; o servidor tem 50 ms)`);
// save na tabela mundo e volta
for (const x of aventureiros) x.guardarAmiga();
const ids = new Set(aventureiros.map((x) => x.AMIGA.id)), salvos = s.npcsParaSalvar().filter((n) => ids.has(n.id)); // todos salvam na tabela mundo desde 2026-11-22 (Geada, Cecília, Dario...): aqui só os 18
ok(salvos.length === 18 && salvos.every((n) => n.dados.prog && n.dados.t), 'o progresso dos 18 vai para o banco (tabela mundo)');
// André 2026-11-23 (NPC_CASA_BASE): quem é de clã bot (Geada, Gael) também tem lote na base; aventureiro sem clã, não
ok(!s.lotesParaSalvar().some((l) => l.dono?.startsWith('a:') && !['a:cecilia', 'a:dario', 'a:lia', ...CLAS_NPC.flatMap((C) => C.membros.map((id) => 'a:' + id))].includes(l.dono)), 'nenhum terreno criado para aventureiro');
// todos saem com o último jogador
for (const x of s.amigosIa) x.amigaSair('andre');
ok(s.amigosIa.every((x) => !x.amiga), 'o último jogador saiu: todos saem (e param de gastar servidor)');
// volta com o que tinha + 2 dias fora: sobe devagar, sem passar do teto
const s2 = new Simulacao(MAPA_CLAREIRA); s2.nivelTetoNpc = 12;
for (const n of salvos) s2.carregarNpc(n.id, { ...n.dados, t: Date.now() - 2 * 24 * 3600 * 1000 });
s2.adicionarJogador('andre', 'André', 'ruiva', {});
for (const x of s2.amigosIa) x.amigaEntrar('andre', false);
const lune = s2.amigosIa.find((x) => x.AMIGA.id === 'lune').amiga, lune0 = salvos.find((n) => n.id === 'lune').dados.prog;
ok(lune.prog.nivel * 1e6 + lune.prog.xp > lune0.nivel * 1e6 + lune0.xp && lune.prog.nivel >= lune0.nivel, `2 dias fora: Lune subiu devagar (Nv ${lune0.nivel} -> ${lune.prog.nivel})`);
ok(s2.amigosIa.every((x) => !x.amiga || x.amiga.semTeto), 'offline também sem teto, para todos');
// com chave: conversa, e o aventureiro acompanha quem tem a chave
const s3 = new Simulacao(MAPA_CLAREIRA); s3.iaPorChave = true;
s3.adicionarJogador('sem', 'Sem', 'ruiva', {}); s3.adicionarJogador('com', 'Com', 'ruiva', {});
for (const x of s3.amigosIa) { x.amigaEntrar('sem', false); x.amigaEntrar('com', true); }
const bia = s3.amigosIa.find((x) => x.AMIGA.id === 'bia');
ok(!bia.iaAmiga('com') && !bia.iaAmiga('sem') && bia.podeAmiga('sem') && bia.amigaDono === 'com', 'aventureiro sem IA (André 2026-11-19: IA só na Cecília e no Dario); conversa com respostas prontas e acompanha quem entrou com conversa');
bia.amigaSair('com'); s3.removerJogador('com');
ok(bia.amiga && bia.amigaDono == null, 'quem tinha a chave saiu: ela continua vivendo no mundo');
// no celular: no máximo VISAO.maxBots corpos de NPC (os mais perto), o resto fica só no mapa
{
  const { Visao, VISAO } = await import('../../server/visao.js');
  const s4 = new Simulacao(MAPA_CLAREIRA);
  const eu = s4.adicionarJogador('eu', 'Eu', 'ruiva', {});
  for (const x of s4.amigosIa) x.amigaEntrar('eu', false);
  for (const x of s4.amigosIa) Object.assign(x.amiga, { x: eu.x + Math.random() * 10, z: eu.z + Math.random() * 10 }); // todos juntos na praça
  const v = new Visao(), msg = JSON.parse(v.paraJogador(v.preparar(s4.foto(), []), 'eu'));
  const lista = msg.foto?.jogadores || [];
  const nBots = lista.filter((o) => s4.jogadores.get(o.id)?.bot).length;
  ok(nBots === VISAO.maxBots && lista.some((o) => o.id === 'eu'), `22 NPCs na praça: o celular recebe ${nBots} corpos (máximo ${VISAO.maxBots})`);
}
// André 2026-11-11 (ping de 29 mil): no jogo andam só os aventureiros de NPCS_NO_MUNDO; a lista dos 20 continua guardada
{
  NPCS_NO_MUNDO.aventureiros = ['lia', 'tome', 'ravi', 'bia'];
  const s5 = new Simulacao(MAPA_CLAREIRA);
  const ids = s5.amigosIa.filter((x) => !x.AMIGA.rival).map((x) => x.AMIGA.id); // a Geada (Kira, Rufo, Lis) anda sempre: teste em guerra.mjs
  ok(ids.length === 6 && ['cecilia', 'dario', 'lia', 'tome', 'ravi', 'bia'].every((id) => ids.includes(id)) && AVENTUREIROS.length === 18, `no mundo só ${ids.join(', ')}; a lista dos 20 fica guardada`);
  NPCS_NO_MUNDO.aventureiros = null;
}
