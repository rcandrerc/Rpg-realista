// Corridas inteiras de uma dungeon, do jeito que o André joga (André 2026-12-08: "testa a dungeon aí umas 3, 4 vezes,
// simulando o jogador entrando, saindo, tudo"; 2026-12-09: "Mundo separado... quando o líder entra na dungeon, todo mundo
// que tiver no time é teleportado. Quem não é teleportado é expulso do time... todas iguais").
// Cada corrida: missão de clã aliado (o líder aliado e os recrutas dele no time) com os 2 recrutas do herói, o herói usa o
// passe no selo e o time INTEIRO aparece no salão 1 (sem descer nada). Ele anda pelo app (posicaoCliente, 0,45 m por
// pacote, pelo caminho da grade) de sala em sala até o chefe; em toda sala com onda os monstros batem no time e os bots
// do time batem nos monstros, e ninguém do time sai da dungeon nem fica para trás. Depois:
//  1) mata o chefe e sai pelo botão Sair: ele e o time saem pelo selo, sem caverna nem corrida;
//  2) no meio, o herói "atravessa a parede" (aparece lá em cima, no chão do mundo): volta para dentro na hora; mata o
//     chefe e espera: em CORRIDA.sair s o selo leva todos para fora;
//  3) cai uma vez (renasce na fogueira, lá dentro), tenta sair em luta (recusado), sai no meio pelo botão, volta pelo selo
//     de graça (aparece na fogueira, na mesma corrida) e termina;
//  4) um recruta está caído quando o líder abre o selo: não vai e sai do time; a corrida perdida (todo mundo sem
//     renascimento) tira o herói pelo selo; o botão fora da dungeon não faz nada.
// Usado por dungeon-corridas-<id>.mjs (um arquivo por dungeon, para a verificação do GitHub rodar em paralelo).
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, DUNGEONS, CORRIDA } from '../../shared/index.js';
import { noDungeon, rotaNaDungeon } from '../../shared/dungeon.js';

export function corridasDaDungeon(ID, rodadas = [1, 2, 3, 4]) { // rodadas: quais corridas este processo faz (cada uma num mundo novo)
  const ok = (c, m) => { if (!c) { console.error('FALHOU', ID, m); process.exitCode = 1; } else console.log('ok', ID, m); };
  const def = DUNGEONS.find((o) => o.id === ID);
  const seg = (s, t) => { for (let i = 0; i < Math.round(t * 20); i++) s.passo(0.05); };
  const fora = (s, b) => !s.naDungeon(b) && !b.caverna && !b.corrida;
  const botFora = (s, b) => !s.naDungeon(b) && !b.caverna && !b.corrida;
  console.warn = () => {}; // "bot fora da grade" e "dungeon: fora da grade" do servidor (o teste confere o resultado)

  function abrir(conta, { caido = false } = {}) {
    const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
    const j = s.adicionarJogador('J', 'Herói', undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = 100;
    for (const x of s.amigosIa) x.amigaEntrar?.('J', false);
    j.prog.ouro = 500000; const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); j.x = r.x + 1; j.z = r.z;
    s.cla('J', { acao: 'fundar', nome: 'Brasil' }); j.prog.cla.nv = 6;
    for (let i = 0; i < 2; i++) s.cla('J', { acao: 'recrutar', tier: 'veterano' });
    for (const x of s.recrutasNoMundo(j)) { x.amiga.x = j.x + 1; x.amiga.z = j.z; s.time('J', { acao: 'convidar', com: x.amiga.id }); }
    seg(s, 20);
    REPUTACAO.tipos = ['dungeon'];
    s.aceitarMissaoRep(j, 'chama'); const A = j.prog.repA;
    A.dg = ID; A.lugar = def.nome;
    seg(s, 15);
    const rec = s.recrutasNoMundo(j).map((x) => x.amiga), morto = caido ? rec[0] : null;
    if (morto) { morto.vida = 0; s.morrer(morto); }
    const timeAntes = [...(j.time?.membros || [])];
    s.levarAoSeloMissaoRep(j, def, A); // o líder aliado leva o time ao selo e o herói usa o passe da missão
    const D = s.gradeDungeon(ID), C = s.corridas?.get(j.corrida);
    const time = () => (C ? [...C.membros] : []).map((id) => s.jogadores.get(id)).filter((b) => b && b !== j);
    return { s, j, D, C, time, morto, rec, timeAntes };
  }
  // o caminho do salão 1 até o chefe (pelas arestas da dungeon)
  function caminho(D) {
    const viz = {}; for (const e of D.arestas) { (viz[e.a] ||= []).push(e.b); (viz[e.b] ||= []).push(e.a); }
    const chefe = D.nos.findIndex((n) => n.tipo === 'chefe'), pai = { 1: -1 }, fila = [1];
    while (fila.length) { const a = fila.shift(); for (const b of viz[a] || []) if (!(b in pai)) { pai[b] = a; fila.push(b); } }
    const c = []; for (let k = chefe; k !== -1 && k !== undefined; k = pai[k]) c.unshift(k);
    return c; // começa no 1
  }
  // anda pelo app até a n-ésima sala do caminho; em cada sala com onda espera a luta e confere quem bateu em quem
  function andar(R, ate, st) {
    const { s, j, D, C, time } = R, cam = caminho(D);
    for (const k of cam.slice(0, ate + 1)) {
      const n = D.nos[k], r = rotaNaDungeon(D, j, n) || { pontos: [n] };
      let x = j.x, z = j.z;
      for (const p of r.pontos) {
        const L = Math.hypot(p.x - x, p.z - z), passos = Math.max(1, Math.ceil(L / 0.45)), x0 = x, z0 = z;
        for (let q = 1; q <= passos; q++) {
          x = x0 + (p.x - x0) * q / passos; z = z0 + (p.z - z0) * q / passos;
          const c = noDungeon(D, x, z); if (!c) continue; // o passo de teste cortou a quina da parede (no app o corpo escorrega nela)
          s.tempo += 0.1; s.posicaoCliente('J', { x, y: c.y, z, ry: 0, c: j.corrSeq || 0 });
          s.passo(0.05); s.passo(0.05);
          if (Math.hypot(j.x - x, j.z - z) > 1.5) { st.recusas++; Object.assign(j, { x, y: c.y, z }); }
          if (!s.naDungeon(j) || !j.caverna) st.saiu++;
        }
      }
      const onda = C.ondas.find((w) => w.no === k && !w.chefe);
      if (onda && !st.feitas.has(k)) { st.feitas.add(k);
        const vida0 = [j, ...time()].reduce((a, b) => a + b.vida, 0), dano0 = time().reduce((a, b) => a + (C.dano.get(b.id) || 0), 0);
        seg(s, 20);
        const levou = vida0 - [j, ...time()].reduce((a, b) => a + b.vida, 0), deu = time().reduce((a, b) => a + (C.dano.get(b.id) || 0), 0) - dano0;
        // parado = ninguém apanhou e ainda tem monstro vivo (23/12: o time às vezes limpa a sala antes do primeiro golpe deles;
        // aí os monstros não ficaram parados, só morreram antes; o sorteio mudou com os grupos espalhados dos campos)
        const sobrou = [...C.mobs].some((e) => !e.morto && e !== C.chefe);
        if (levou <= 0 && sobrou) st.mobsParados.push(k); if (deu <= 0) st.botsParados.push(k);
        st.salas++;
        // a sala fica limpa de verdade: o reforço da fila (CORRIDA.reforco) também morre, senão nasce depois na sala vazia e
        // pega quem passa de volta por ela (corrida 2 anda de volta do meio ao salão 1)
        for (const w of C.ondas) if (w.no === k) w.fila = [];
        for (const e of [...C.mobs]) if (!e.morto && e !== C.chefe) s.ferir(e, 1e9, j);
        for (const b of [j, ...time()]) if (!b.morto) b.vida = b.vidaMax; // cura para a próxima sala
      }
      seg(s, 4);
      // quem ainda vem pela galeria (rota andando) tem mais 6 s para alcançar: o teste anda sem parar, o jogador espera
      if (time().some((b) => !b.morto && s.naDungeon(b) && Math.hypot(b.x - j.x, b.z - j.z) > 30)) seg(s, 6);
      for (const b of time()) {
        if (!b.morto && !s.naDungeon(b)) st.sairam.add(b.nome);
        else if (!b.morto && Math.hypot(b.x - j.x, b.z - j.z) > 30) st.longe.push(`${b.nome}@${k}`);
      }
    }
  }
  function rodada(nome, conta, fim, op) {
    if (!rodadas.includes(+nome[0])) return null; // 24/12: a outra metade roda em dungeon-corridas-<id>-2.mjs, em paralelo
    console.log(`--- ${ID} corrida ${nome}`);
    const R = abrir(conta, op), { s, j, D, C, time } = R;
    ok(!!C && time().length >= 2, `${nome}: a corrida abriu com o time (${time().map((b) => b.nome).join(', ')})`);
    if (!C) return R;
    const n1 = D.nos[1], noSalao1 = (b) => s.naDungeon(b) && Math.hypot(b.x - n1.x, b.z - n1.z) < n1.r + 1;
    ok(noSalao1(j) && time().every(noSalao1), `${nome}: o selo levou o herói e o time inteiro para o salão 1 (${time().filter(noSalao1).length + 1} de ${time().length + 1})`);
    ok(time().every((b) => b.corrida === C.id && !!b.caverna), `${nome}: todo o time está na corrida`);
    const ficou = R.timeAntes.filter((id) => !C.membros.has(id) && s.jogadores.get(id)?.time === j.time && j.time);
    ok(!ficou.length, `${nome}: quem era do time e não entrou saiu do time (${ficou.length} sobrando)`);
    j.vida = j.vidaMax = 4e6; for (const b of time()) b.vida = b.vidaMax = 4e6;
    seg(s, CORRIDA.calma ?? 6);
    const st = { feitas: new Set(), recusas: 0, saiu: 0, salas: 0, mobsParados: [], botsParados: [], sairam: new Set(), longe: [] };
    fim(R, st);
    return R;
  }
  const conferirSalas = (nome, st, n) => {
    ok(st.recusas === 0 && st.saiu === 0, `${nome}: andou sem passo recusado e sem sair da dungeon (${st.recusas} recusados, ${st.saiu} fora)`);
    ok(st.salas === n && !st.mobsParados.length, `${nome}: os monstros atacaram em todas as ${st.salas} salas com onda (parados em ${st.mobsParados.join(', ') || 'nenhuma'})`);
    ok(!st.botsParados.length, `${nome}: os bots do time lutaram em todas (parados em ${st.botsParados.join(', ') || 'nenhuma'})`);
    ok(!st.sairam.size && !st.longe.length, `${nome}: ninguém do time saiu da dungeon nem ficou para trás (${[...st.sairam, ...st.longe].join(' ') || 'ninguém'})`);
  };
  const tudo = (D) => caminho(D).length - 1;
  const ondasNoCaminho = (R) => { const c = new Set(caminho(R.D)); return R.C.ondas.filter((w) => !w.chefe && c.has(w.no)).length; };

  // 1) vitória e botão Sair
  rodada('1 (vitória + botão Sair)', 811, (R, st) => {
    const { s, j, D, C, time } = R;
    andar(R, tudo(D), st); conferirSalas('1', st, ondasNoCaminho(R));
    ok(!!C.chefe, '1: o chefe acordou');
    const v0 = j.prog.dg?.[C.dg]?.v || 0;
    s.ferir(C.chefe, 1e12, j); seg(s, 2);
    ok(C.sairEm != null, '1: vitória contada');
    ok(C.bauFalta?.has('J') && (j.prog.dg?.[C.dg]?.v || 0) === v0, '1: o baú espera fechado na sala do chefe');
    ok(time().every((b) => !C.bauFalta.has(b.id)), '1: os bots do time ganharam o baú deles na hora');
    const B = s.bauDaCorrida(C);
    ok(!!noDungeon(D, B.x, B.z), '1: o baú fica no chão da sala do chefe');
    Object.assign(j, { x: B.x + 1, z: B.z, y: B.y }); seg(s, 0.5);
    ok(s.abrirBauDungeon('J') && j.prog.dg[C.dg].v === v0 + 1, '1: perto do baú, o botão Abrir pôs o drop na mochila');
    ok(!s.abrirBauDungeon('J') && j.prog.dg[C.dg].v === v0 + 1, '1: o baú abre uma vez só');
    ok(C.sairEm <= s.tempo + CORRIDA.sair + 0.01, `1: abriu o último baú: o selo volta a contar ${CORRIDA.sair} s`);
    seg(s, 8);
    s.sairDungeonPedido('J'); seg(s, 1);
    ok(fora(s, j), `1: o botão tirou o herói (no túnel, y ${j.y.toFixed(1)})`);
    ok(time().every((b) => botFora(s, b)), '1: o time saiu junto');
    seg(s, 60); ok(!s.corridas.has(C.id), '1: a corrida foi fechada');
  });
  // 2) atravessou a parede no meio; vitória e espera
  rodada('2 (parede + vitória + espera)', 812, (R, st) => {
    const { s, j, D, C, time } = R;
    // 24/12 (verificação do GitHub em 5 min): o selo espera sairBau com o baú fechado (600 s no jogo); aqui 60 s, o mesmo
    // caminho (espera mais que sair e leva todos em sairBau), sem simular 9 min de dungeon parada (12 mil passos)
    const sairBau0 = CORRIDA.sairBau; CORRIDA.sairBau = Math.max(CORRIDA.sair + 30, 60);
    const meio = Math.max(2, Math.floor(tudo(D) / 2));
    andar(R, meio, st);
    const x0 = j.x, z0 = j.z, cima = s.terreno.altura(x0 + 1, z0 + 1, 200);
    Object.assign(j, { x: x0 + 1, z: z0 + 1, y: cima }); seg(s, 1); // como se o corpo tivesse passado pela rocha e subido
    ok(s.naDungeon(j) && !!j.caverna && j.corrida === C.id && Math.hypot(j.x - x0, j.z - z0) < 3, `2: apareceu lá em cima (y ${cima.toFixed(1)}): voltou para dentro na hora, na mesma corrida`);
    andar(R, tudo(D), st); conferirSalas('2', st, ondasNoCaminho(R));
    const v0 = j.prog.dg?.[C.dg]?.v || 0;
    s.ferir(C.chefe, 1e12, j); seg(s, 1);
    const nc = D.nos[C.def.corrida.ondas.find((o) => o.chefe).no]; Object.assign(j, { x: nc.x, z: nc.z, y: noDungeon(D, nc.x, nc.z)?.y ?? j.y }); // no meio da sala, longe do baú
    ok(!s.abrirBauDungeon('J') && C.bauFalta.has('J'), '2: longe do baú o botão não abre');
    seg(s, CORRIDA.sair + 2);
    ok(s.corridas.has(C.id) && s.naDungeon(j), `2: com o baú fechado o selo espera mais que ${CORRIDA.sair} s`);
    seg(s, (CORRIDA.sairBau ?? 600) - CORRIDA.sair);
    ok(fora(s, j) && time().every((b) => botFora(s, b)) && !s.corridas.has(C.id), `2: em ${CORRIDA.sairBau} s o selo levou todos para fora`);
    ok(j.prog.dg[C.dg].v === v0 + 1, '2: saiu sem abrir o baú: o drop veio do mesmo jeito');
    CORRIDA.sairBau = sairBau0;
  });
  // 3) queda, sair no meio, voltar de graça e terminar
  rodada('3 (queda + sair no meio + voltar)', 813, (R, st) => {
    const { s, j, D, C, time } = R;
    const F = C.def.corrida.fogueiras.find((f) => caminho(D).includes(f) && f > 1) ?? 1, ate = caminho(D).indexOf(F);
    andar(R, ate, st);
    ok(C.fog === F, `3: fogueira acesa (salão ${C.fog})`);
    j.vida = 0; s.morrer(j); seg(s, 15);
    ok(!j.morto && j.corrida === C.id && s.naDungeon(j), '3: caiu e renasceu lá dentro, na fogueira');
    j.vida = j.vidaMax;
    for (const e of [...C.mobs]) if (!e.morto) s.ferir(e, 1e12, j);
    const e = s.criarMobCorrida(C, C.def.corrida.ondas[0].m[0][0], 1, { x: j.x + 3, z: j.z, y: j.y });
    s.sairDungeonPedido('J');
    ok(s.naDungeon(j) && j.corrida === C.id, '3: com monstro vivo do lado o botão não tira (avisa para sair quando a luta acabar)');
    s.ferir(e, 1e12, j);
    for (let k = 0; k < 30 && [...C.mobs].some((o) => !o.morto); k++) { for (const o of [...C.mobs]) if (!o.morto) s.ferir(o, 1e12, j); seg(s, 0.5); } // acabou a luta (a onda dali e o reforço dela também)
    for (const o of [...C.mobs]) if (!o.morto) s.ferir(o, 1e12, j); // a onda do salão vizinho também (a fogueira da Forja fica perto dela)
    s.sairDungeonPedido('J'); seg(s, 1);
    ok(fora(s, j), '3: fora de luta o botão tirou o herói no meio da corrida');
    seg(s, 5);
    ok(s.corridas.has(C.id), '3: a corrida segue aberta (ele pode voltar)');
    s.levarAoSeloMissaoRep(j, def, j.prog.repA); seg(s, 2);
    const passes = JSON.stringify(j.prog.mochila);
    s.item?.('J', { acao: 'usar_passe' }); seg(s, 1);
    const f = D.nos[C.fog];
    ok(!!j.caverna && j.corrida === C.id && s.naDungeon(j) && Math.hypot(j.x - f.x, j.z - f.z) < f.r + 1, '3: voltou pelo selo direto na fogueira, na mesma corrida');
    ok(JSON.stringify(j.prog.mochila) === passes, '3: sem gastar outro passe');
    j.vida = j.vidaMax = 4e6; for (const b of time()) b.vida = b.vidaMax = 4e6;
    st.longe = []; seg(s, 10); // o time, que ficou lá dentro, alcança o herói
    andar(R, tudo(D), st);
    ok(st.recusas === 0 && st.saiu === 0, '3: andou até o chefe sem passo recusado');
    ok(st.salas === ondasNoCaminho(R) && !st.mobsParados.length && !st.botsParados.length, `3: monstros e bots lutaram em todas as salas, antes e depois de voltar (${st.salas} salas; parados ${[...st.mobsParados, ...st.botsParados].join(', ') || 'nenhuma'})`);
    const v0 = j.prog.dg?.[C.dg]?.v || 0;
    s.ferir(C.chefe, 1e12, j); seg(s, 10); s.sairDungeonPedido('J'); seg(s, 1);
    ok(fora(s, j), '3: venceu e saiu pelo botão');
    ok(j.prog.dg[C.dg].v === v0 + 1, '3: saiu pelo botão sem abrir o baú: o drop veio do mesmo jeito');
  });
  // 4) recruta caído não entra (sai do time); corrida perdida
  rodada('4 (caído fica de fora + corrida perdida)', 814, (R, st) => {
    const { s, j, C, time, morto } = R;
    ok(morto && !C.membros.has(morto.id) && morto.corrida !== C.id && (!j.time || morto.time !== j.time), `4: ${morto?.nome} estava caído: não entrou e saiu do time`);
    andar(R, 3, st);
    C.mortes ||= new Map();
    for (const b of time()) C.mortes.set(b.id, CORRIDA.vidas + 1);
    for (const b of time()) { b.vida = 0; s.morrer(b); }
    C.mortes.set('J', CORRIDA.vidas); j.vida = 0; s.morrer(j); seg(s, 20);
    ok(!s.corridas.has(C.id), '4: a corrida acabou sem vitória');
    ok(!j.caverna && !s.naDungeon(j), '4: o herói ficou fora da dungeon');
    const x = j.x, z = j.z; s.sairDungeonPedido('J'); seg(s, 0.5);
    ok(Math.hypot(j.x - x, j.z - z) < 3, '4: fora da dungeon o botão não teleporta');
  }, { caido: true });
}
