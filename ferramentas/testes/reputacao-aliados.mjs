// Reputação com os outros clãs (André 2026-12-04, shared/reputacao.js): o líder de outro clã só entra no time com
// reputação Conhecido ou mais, pelo tempo da semana do nível; no time só luta (sem pack, encomenda nem ordem); a
// reputação cai só com o tempo sem missão. Seus recrutas seguem obedecendo como sempre.
// Uso: node ferramentas/testes/reputacao-aliados.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO } from '../../shared/index.js';
import { nivelRep, multRep, semanaBrasilia, saldoSemana } from '../../shared/reputacao.js';
import { relogio } from './_relogio-fixo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador');
const F = s.adicionarJogador('F', 'Fogo', undefined, { conta: 601 }); F.criando = false; F.ciente = true;
F.prog.nivel = 20; F.prog.ouro = 90000; F.x = rec.x + 1; F.z = rec.z;
s.cla('F', { acao: 'fundar', nome: 'Brasil' }); F.prog.cla.nv = 3;
s.cla('F', { acao: 'recrutar', tier: 'veterano' });
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar?.('F', false);
const dario = s.amigosIa.find((x) => x.AMIGA.id === 'dario'), d = dario.amiga;
F.x = d.x + 1; F.z = d.z;
const avisos = (f) => { s.eventos = []; f(); return s.eventos.filter((e) => e.t === 'aviso').map((e) => e.texto); };

// 1) Neutro: não vem, e diz o que fazer
const a1 = avisos(() => s.time('F', { acao: 'convidar', com: d.id }));
ok(!d.time && a1.some((t) => t.includes('ainda é Neutro')), `Neutro: recusa (${a1.join(' | ')})`);
// 2) Conhecido: vem, com o tempo da semana
ok(nivelRep(99) === 0 && nivelRep(100) === 1 && nivelRep(900) === 4, 'níveis da reputação');
const M = s.multCla('chama'); s.ganharRep(F, 'chama', Math.round(100 * M));
const a2 = avisos(() => s.time('F', { acao: 'convidar', com: d.id }));
ok(d.time && d.time === F.time && a2.some((t) => t.startsWith('Guarda da Chama veio ajudar: sobram 60 min')), `Conhecido: entra (${a2.join(' | ')})`);
// 3) clã mais alto pede mais pontos: Nv 5 = 2x
ok(nivelRep(150, multRep(5)) === 0 && nivelRep(200, multRep(5)) === 1 && nivelRep(1799, multRep(5)) === 3 && nivelRep(1800, multRep(5)) === 4, 'clã Nv 5: Conhecido 200 ... Irmão 1800');
// 4) o relógio corre só com ele no time: 1 h e ele sai
const t0 = Date.now(); s.repT = 0; s.passoReputacao(t0 + 1800e3);
ok(d.time === F.time && Math.round(saldoSemana(F.prog.rep.chama) / 60) === 30, 'meia hora no time: sobram 30 min');
s.repT = 0; const a4 = avisos(() => s.passoReputacao(t0 + 3700e3));
ok(!d.time && a4.some((t) => t.startsWith('Acabou seu tempo com Guarda da Chama')), `tempo acabou: ele sai (${a4.join(' | ')})`);
const a5 = avisos(() => s.time('F', { acao: 'convidar', com: d.id }));
ok(!d.time && a5.some((t) => t.includes('nesta semana')), `sem tempo na semana: recusa (${a5.join(' | ')})`);
// 5) segunda-feira: o tempo volta cheio (sem acumular)
ok(semanaBrasilia(Date.UTC(2026, 11, 7, 3, 0)) === '2026-12-07' && semanaBrasilia(Date.UTC(2026, 11, 7, 2, 59)) === '2026-11-30', 'a semana vira na segunda 00h de Brasília');
relogio.andar(7 * 86400e3); F.prog.rep.chama.u = Date.now() - 86400e3; // fez missão ontem (sem a queda)
ok(s.podeChamarCla(F, 'chama') === '' && saldoSemana(s.repCom(F, 'chama')) === REPUTACAO.semana[1], 'semana nova: 1 h de novo');
// 6) a reputação cai só com o tempo sem missão (3 dias livres, depois 5 por dia)
const R = s.repCom(F, 'chama'); R.r = Math.round(300 * M); R.u = Date.now() - 5 * 86400e3; R.q = 0;
ok(s.repCom(F, 'chama').r === Math.round(300 * M) - 10, `5 dias sem missão: -10 (${R.r})`);
s.ganharRep(F, 'chama', 30);
ok(R.r === Math.round(300 * M) + 20 && R.q === 0, 'missão: sobe e zera a queda');
// 7) a lista da aba Aliados: os clãs da Chama
const L = s.aliadosInfo(F);
ok(L.length >= 2 && L.every((c) => c.id.startsWith('chama')) && L.find((c) => c.id === 'chama')?.nivel === 'Amigo' && L.find((c) => c.id === 'chama')?.sobra === 7200, `aba Aliados: ${L.map((c) => `${c.n} ${c.nivel} ${c.sobra}s`).join(', ')}`);
// 8) o save guarda a reputação (progressoValido)
{ const { progressoValido } = await import('../../shared/progresso.js'); const p = progressoValido(JSON.parse(JSON.stringify(F.prog)));
  ok(p.rep?.chama?.r === F.prog.rep.chama.r && p.rep.chama.sem === F.prog.rep.chama.sem, 'o save guarda a reputação'); }

// 9) missão do dia: Caçada (André 2026-12-04). Aceita: o líder entra no time só para ela, sem gastar o tempo da semana
{
  const { REPUTACAO, CACA } = await import('../../shared/dados.js');
  const tipos0 = REPUTACAO.tipos; REPUTACAO.tipos = ['cacada']; // o sorteio do dia fixo na Caçada
  const P = s.adicionarJogador('P', 'Brasa', undefined, { conta: 602 }); P.criando = false; P.ciente = true;
  P.prog.nivel = 20; P.prog.ouro = 90000; P.x = rec.x + 2; P.z = rec.z;
  s.cla('P', { acao: 'fundar', nome: 'Lua' });
  if (d.time) s.time(d.time.lider, { acao: 'expulsar', com: d.id });
  const info = s.aliadosInfo(P).find((c) => c.id === 'chama');
  ok(info.missao?.tipo === 'cacada' && /matar 20/.test(info.missao.txt) && !info.missao.ativa, `missão do dia: ${info.missao?.txt}`);
  const av = avisos(() => s.aliados('P', { acao: 'aceitar', cla: 'chama' }));
  const A = P.prog.repA;
  ok(A?.tipo === 'cacada' && d.time && d.time === P.time, `aceitou: o Dario entrou no time (${av.join(' | ')})`);
  ok(/já aceitou/.test(s.aceitarMissaoRep(P, 'chama')), 'não aceita duas');
  // o tempo da semana não corre na missão (Neutro, sem tempo nenhum, e ele não sai)
  s.repT = 0; s.passoReputacao(Date.now() + 10e3);
  ok(d.time === P.time && (P.prog.rep.chama.us | 0) === 0, 'na missão: não gasta o tempo da semana e ele fica');
  // longe do lugar: aviso e, passado o prazo, falha (sem tirar reputação). 2026-12-05: só depois de chegar na clareira
  // (indo até ela não conta: o líder fica para trás e a missão falhava no caminho)
  P.x = A.x + A.r + 60; P.z = A.z;
  const t1 = Date.now(); s.repMT = 0; const a0 = avisos(() => s.passoMissaoRep(t1));
  ok(!a0.length && !A.lg, 'ainda indo até a clareira: sem contagem');
  P.x = A.x; P.z = A.z; s.repMT = 0; const a00 = avisos(() => s.passoMissaoRep(t1));
  ok(A.chegou > 0 && a00.some((t) => /Você chegou/.test(t)), `chegou: ${a00.join(' | ')}`);
  P.x = A.x + A.r + 60; P.z = A.z; s.repMT = 0; const a1 = avisos(() => s.passoMissaoRep(t1));
  ok(a1.some((t) => t.startsWith('Volte para a clareira')), `longe: ${a1.join(' | ')}`);
  P.x = A.x; P.z = A.z; s.repMT = 0; const a2 = avisos(() => s.passoMissaoRep(t1 + 5e3));
  ok(P.prog.repA && a2.includes('De volta ao lugar da missão'), 'voltou: a missão segue');
  // abates: só o bicho pedido, na clareira, de quem é do time
  const morto = (tipo) => ({ tipo, x: A.x, z: A.z });
  s.abateMissaoRep(morto('outro_bicho'), P);
  ok(P.prog.repA.n === 0, 'outro bicho não conta');
  // 2026-12-06: golpe final de quem não é do time não conta, a não ser que você ou o time tenham acertado o bicho antes
  const estranho = { id: 'estranho_x', tipo: 'jogador', bot: true };
  s.abateMissaoRep(morto(A.b), estranho);
  ok(P.prog.repA.n === 0, 'último golpe de estranho, sem você ter batido: não conta');
  s.abateMissaoRep({ ...morto(A.b), atacantes: new Set([P.id]) }, estranho);
  ok(P.prog.repA.n === 1, 'você bateu e outro deu o último golpe: conta');
  for (let i = 0; i < 18; i++) s.abateMissaoRep(morto(A.b), i % 2 ? P : d);
  ok(P.prog.repA.n === 19, 'abates do jogador e do líder no time contam');
  const r0 = s.repCom(P, 'chama').r;
  const a3 = avisos(() => s.abateMissaoRep(morto(A.b), P));
  ok(!P.prog.repA && s.repCom(P, 'chama').r === r0 + REPUTACAO.missao.cacada && !d.time && a3.some((t) => t.startsWith('Missão cumprida')), `20/20: cumpriu, +reputação e o Dario sai (${a3.join(' | ')})`);
  ok(/já foi/.test(s.aceitarMissaoRep(P, 'chama')), 'uma por dia');
  ok(s.aliadosInfo(P).find((c) => c.id === 'chama').missao.feito === 'ok', 'aba mostra feita');
  // falha por longe: sem perder reputação
  const Q = s.adicionarJogador('Q', 'Cinza', undefined, { conta: 603 }); Q.criando = false; Q.ciente = true; Q.prog.nivel = 20;
  s.cla('Q', { acao: 'fundar', nome: 'Sol' });
  ok(s.aceitarMissaoRep(Q, 'chama') === '', 'outro jogador pega a mesma missão');
  const B = Q.prog.repA; Q.x = B.x; Q.z = B.z; const t2 = Date.now(); s.repMT = 0; s.passoMissaoRep(t2); // chegou
  Q.x = B.x + B.r + 80; Q.z = B.z;
  s.repMT = 0; s.passoMissaoRep(t2); s.repMT = 0; s.passoMissaoRep(t2 + (REPUTACAO.longeS + 1) * 1000);
  ok(!Q.prog.repA && Q.prog.repM.f.chama === 'falhou' && s.repCom(Q, 'chama').r === 0 && !d.time, 'longe demais: falhou, não perde reputação e ele sai');
  const { progressoValido } = await import('../../shared/progresso.js');
  ok(progressoValido(JSON.parse(JSON.stringify(Q.prog))).repM?.f?.chama === 'falhou', 'o save guarda a missão do dia');
  ok(CACA.length > 0, 'clareiras');
}

// 10) missão do dia: Dungeon. O líder abre o selo (sem passe na mochila, 2026-12-05); vitória com ele lá dentro cumpre.
// Mapa novo (2026-12-23): no Nv 50 a missão da Chama é o Rio Subterrâneo (na terra da Chama, mais perto da Clareira que do Juncal)
{
  const { REPUTACAO, ITENS } = await import('../../shared/dados.js');
  const { contar } = await import('../../shared/progresso.js');
  REPUTACAO.tipos = ['dungeon'];
  const G = s.adicionarJogador('G', 'Rubi', undefined, { conta: 604 }); G.criando = false; G.ciente = true; G.prog.nivel = 50;
  s.cla('G', { acao: 'fundar', nome: 'Rio' });
  for (const k of ['P', 'Q']) { const o = s.jogadores.get(k); if (o?.time && d.time === o.time) s.time(k, { acao: 'expulsar', com: d.id }); }
  const M = s.missaoRep(G, 'chama');
  ok(M?.tipo === 'dungeon' && M.dg === 'rio' && !M.pk && ITENS.passe_rio, `Nv 50: Dungeon ${M?.lugar}, sem passe de item`);
  const av = avisos(() => s.aliados('G', { acao: 'aceitar', cla: 'chama' }));
  ok(G.prog.repA?.tipo === 'dungeon' && contar(G.prog.mochila, 'passe_rio') === 0 && d.time === G.time, `aceitou: nada na mochila e o Dario no time (${av.join(' | ')})`);
  const r0 = s.repCom(G, 'chama').r;
  d.corrida = 'crx'; s.vitoriaMissaoRep({ id: 'crx', dg: 'rio', membros: new Set(['G', d.id]), dano: new Map() }); d.corrida = null;
  ok(!G.prog.repA && s.repCom(G, 'chama').r === r0 + REPUTACAO.missao.dungeon && !d.time, 'venceu com o líder lá dentro: +reputação');
  // nível baixo: sem dungeon, vira Caçada
  const N = s.adicionarJogador('N', 'Novo', undefined, { conta: 605 }); N.criando = false; N.prog.nivel = 5;
  ok(s.missaoRep(N, 'chama')?.tipo === 'cacada', 'nível baixo: a dungeon vira Caçada');
  // desistiu: nada fica (não há passe para guardar, vender ou trocar)
  const H = s.adicionarJogador('H', 'Ferro', undefined, { conta: 606 }); H.criando = false; H.ciente = true; H.prog.nivel = 50;
  s.cla('H', { acao: 'fundar', nome: 'Mar' });
  ok(s.aceitarMissaoRep(H, 'chama') === '' && contar(H.prog.mochila, 'passe_rio') === 0, 'outro aceita');
  s.aliados('H', { acao: 'desistir' });
  ok(!H.prog.repA && contar(H.prog.mochila, 'passe_rio') === 0 && H.prog.repM.f.chama === 'falhou', 'desistiu: nada fica');
  REPUTACAO.tipos = ['cacada', 'dungeon'];
}

// 11) missão do dia: Escolta. Acompanha a caravana do líder; sem emboscada de monstro (André 2026-12-09, remoção aprovada); chegou com você junto, cumpre
{
  const { REPUTACAO, CLAS_NPC } = await import('../../shared/dados.js');
  REPUTACAO.tipos = ['escolta'];
  const E1 = s.adicionarJogador('E1', 'Escolta', undefined, { conta: 607 }); E1.criando = false; E1.ciente = true; E1.prog.nivel = 30;
  s.cla('E1', { acao: 'fundar', nome: 'Ponte' });
  for (const k of ['P', 'Q', 'G', 'H']) { const o = s.jogadores.get(k); if (o?.time && d.time === o.time) s.time(k, { acao: 'expulsar', com: d.id }); }
  // 2026-12-05 (André, opção A): aceitou, o líder entra no time e a caravana sai na hora (o clã banca o que faltar)
  const C = CLAS_NPC.find((o) => o.id === 'chama'); s.clasNpc.chama.car = null;
  const av = avisos(() => s.aliados('E1', { acao: 'aceitar', cla: 'chama' }));
  const K = s.clasNpc.chama.car;
  ok(E1.prog.repA?.tipo === 'escolta' && d.time === E1.time && K && K.missao && d.ia.caravana?.lider, `aceitou: o Dario no time e a caravana saiu na hora (${av.join(' | ')})`);
  K.fase = 'ir';
  const t0 = Date.now();
  E1.x = d.x + 200; E1.z = d.z;
  const a1 = avisos(() => { s.repMT = 0; s.passoMissaoRep(t0 + 1000); });
  ok(E1.prog.repA.car === K.id && a1.some((t) => t.startsWith('A caravana de Guarda da Chama saiu')), 'a caravana saiu: avisa');
  s.repMT = 0; s.passoMissaoRep(t0 + 120e3);
  ok(E1.prog.repA && !E1.prog.repA.lg, 'indo até a caravana: sem contagem de longe');
  E1.x = d.x + 3; E1.z = d.z; s.repMT = 0; s.passoMissaoRep(t0 + 121e3);
  ok(E1.prog.repA.perto > 0, 'chegou na caravana');
  const antes = s.inimigos.length; s.repMT = 0; const a2 = avisos(() => s.passoMissaoRep(t0 + 121e3 + 46e3));
  const emb = s.inimigos.filter((e) => e.sp?.missao === 'rep:E1');
  ok(emb.length === 0 && s.inimigos.length === antes && !a2.some((t) => /Emboscada/.test(t)), `sem emboscada de monstro na escolta (${emb.length} monstros)`);
  const r0 = s.repCom(E1, 'chama').r; K.entregues = 2;
  s.fimCaravanaRep(C, K, true);
  ok(!E1.prog.repA && s.repCom(E1, 'chama').r === r0 + REPUTACAO.missao.escolta && !d.time, 'a caravana chegou com você: +reputação e o Dario sai do time');
  s.clasNpc.chama.car = null;
  REPUTACAO.tipos = ['cacada', 'dungeon', 'escolta'];
}

// 12) só a Chama (André 2026-12-04: "tem até missões aliado pra clã geada"): a lista é só dos clãs da Chama; quem é da
// Geada não vê nenhum; a Caçada nunca cai numa clareira da Geada
{
  const { CLAS_NPC, CACA, REPUTACAO } = await import('../../shared/dados.js');
  const { territorioDe } = await import('../../shared/base.js');
  const daChama = (M) => { const c = CACA.find((o) => o.id === M.c); return c && c.raca !== 'geada' && territorioDe(c.x, c.z) !== 'geada'; };
  const Z1 = s.adicionarJogador('Z1', 'SoChama', undefined, { conta: 608 }); Z1.criando = false; Z1.ciente = true;
  const L = s.aliadosInfo(Z1);
  ok(L.length === CLAS_NPC.filter((C) => C.raca === 'chama').length && L.every((c) => CLAS_NPC.find((C) => C.id === c.id).raca === 'chama'), `lista só da Chama (${L.map((c) => c.id).join(',')})`);
  Z1.raca = 'geada';
  ok(s.aliadosInfo(Z1).length === 0 && /não tem missão/.test(s.aceitarMissaoRep(Z1, 'chama')), 'Geada: sem aliados nem missão');
  ok(/não tem missão/.test(s.aceitarMissaoRep(Z1, 'geada2')), 'clã da Geada não dá missão');
  Z1.raca = 'chama';
  for (const nv of [1, 30, 60, 90, 120]) { Z1.prog.nivel = nv; const M = s.missaoRep(Z1, 'chama'); if (M?.tipo === 'cacada') ok(daChama(M), `Caçada Nv ${nv} fora da Geada (${M.lugar})`); }
  const t0 = REPUTACAO.tipos; REPUTACAO.tipos = ['cacada'];
  for (const nv of [1, 30, 60, 90, 120]) { Z1.prog.nivel = nv; const M = s.missaoRep(Z1, 'chama'); ok(daChama(M), `Caçada Nv ${nv} fora da Geada (${M.lugar})`); }
  REPUTACAO.tipos = t0;
}

// 13) Dungeon: ao pisar no túnel da gruta da missão (no Covil, antes do selo, os monstros voltam sempre) o líder aliado
// leva o time direto ao selo e abre a corrida (André 2026-12-06: "uma dungeon que não tem fim... pensei que você ia mudar")
{
  const { DUNGEONS, CACA } = await import('../../shared/dados.js');
  const { noTunel } = await import('../../shared/caverna.js');
  const Y1 = s.adicionarJogador('Y1', 'Covil', undefined, { conta: 609 }); Y1.criando = false; Y1.ciente = true; Y1.prog.nivel = 50;
  const D = DUNGEONS.find((o) => o.id === 'velados'), cv = CACA.find((c) => noTunel(D.T, c.x, c.z));
  Y1.prog.repA = { cid: 'chama', tipo: 'dungeon', dg: 'velados', lugar: D.nome, x: 0, z: 0, r: 6, meta: 1, n: 0, ate: Date.now() + 3600e3, lg: 0, mt: 0 };
  Y1.x = cv.x; Y1.z = cv.z; Y1.chao = true;
  const av = avisos(() => { s.repMT = 0; s.passoMissaoRep(); });
  // mundo separado (André 2026-12-09): levado até o selo, o passe da missão leva direto para o salão 1 da dungeon
  const n1 = s.gradeDungeon('velados').nos[1];
  ok(s.naDungeon(Y1) && Math.hypot(Y1.x - n1.x, Y1.z - n1.z) < n1.r + 1, `no Covil: levado até o selo e para dentro da dungeon (a ${Math.hypot(Y1.x - n1.x, Y1.z - n1.z).toFixed(1)} m do salão 1)`);
  ok(Y1.corrida && Y1.caverna && Y1.prog.repA.cr === Y1.corrida && s.corridas.get(Y1.corrida)?.dg === 'velados', `a corrida da dungeon abriu de graça (${av.join(' | ')})`);
  ok(s.corridas.get(Y1.corrida).ondas.some((w) => w.chefe), 'a corrida tem chefe no fim');
  const av2 = avisos(() => { s.repMT = 0; s.passoMissaoRep(); });
  ok(!av2.some((t) => /levou o time/.test(t)) && Y1.prog.repA, 'não leva de novo e a missão segue');
  s.fimCorrida?.(s.corridas.get(Y1.corrida)); Y1.corrida = null; Y1.caverna = null;
  Y1.prog.repA = null;
}

// 14) TEMPORÁRIO (André 2026-12-06): Resetar as missões de hoje, só na conta de teste dele
{
  const X1 = s.adicionarJogador('X1', 'Testador', undefined, { conta: 610, testador: true }); X1.criando = false; X1.ciente = true;
  const X2 = s.adicionarJogador('X2', 'Comum', undefined, { conta: 611 }); X2.criando = false; X2.ciente = true;
  for (const o of [X1, X2]) s.feitasHojeRep(o).f = { chama: 'falhou', chama2: 'ok' };
  s.eventos = []; s.aliados('X1', { acao: 'resetar' }); s.aliados('X2', { acao: 'resetar' });
  ok(!Object.keys(s.feitasHojeRep(X1).f).length && s.eventos.some((e) => e.t === 'aliados' && e.para === 'X1' && e.teste), 'testador: missões de hoje liberadas e o botão aparece');
  ok(s.feitasHojeRep(X2).f.chama === 'falhou' && s.eventos.some((e) => e.t === 'aliados' && e.para === 'X2' && !e.teste), 'conta comum: nada muda e sem botão');
}
