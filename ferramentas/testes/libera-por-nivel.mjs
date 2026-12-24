// Desbloqueio só por nível (André 2026-12-22: "Missão história não trava mais nada, é só nível que trava"; a história
// foi apagada, remoção aprovada). HISTORIA em shared/dados.js virou só a tabela do que abre e em que nível. Este teste
// confere, do Nv 1 ao 100, que liberado, motivoLibera, textoNevoa, zonaFechadaEm, o "Liberado: ..." de subir de nível e
// o texto dos bots dão EXATAMENTE o que davam antes de apagar, para conta nova, conta antiga com missões feitas (o save
// de antes guarda p.hist) e bot. O "antes" está aqui em tabela (tirado do código de 22/12, antes de apagar).
// Uso: node ferramentas/testes/libera-por-nivel.mjs
const { Simulacao, MAPA_CLAREIRA, HISTORIA, NEVOA_ABERTA, LIBERA_NIVEL } = await import('../../shared/index.js');
const { liberado, motivoLibera, textoNevoa, zonaFechadaEm, ZONAS_GEO, naZona, histValida, QUEM_LIBERA, SEM_NEVOA } = await import('../../shared/historia.js');
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

// ---------- o "antes" (22/12): cada coisa que abre, a posição da missão que abria na lista de 63, o nível e o nome ----------
const ANTES = {
  '1b': [2, 1, 'O que veio com a Névoa'], forja: [3, 3, 'Cobre para a bigorna'], lobo: [8, 5, 'O alfa da noite'],
  '1c': [9, 8, 'O caminho do lago'], pesca: [10, 8, 'A primeira vara'], '1d': [17, 12, 'O barquinho do Nico'],
  '1e': [21, 20, 'O Trono vazio'], '1f': [25, 27, 'Brasa-Antiga'], B1: [28, 30, 'Warrok, o Carcereiro'],
  B2: [35, 38, 'A serra fechada'], B3: [39, 42, 'A ponte dos Juncos'], B4: [43, 48, 'O Porto esquecido'],
  C: [46, 50, 'Segurar o selo'], C2: [49, 60, 'O navio da Ordem'], D1: [51, 60, 'A outra margem'], D2: [55, 80, 'Kael'],
  D3: [59, 95, 'A bênção da Ordem'], fim: [62, 100, 'Vesper'],
  // mapa novo do André (2026-12-23): Aurora Norte abre no 60; a região dos Campos do Juncal abre com a 1b; as regiões
  // novas até o 250 nunca tiveram missão (posição depois das 63 de antes: conta antiga nenhuma já tinha aberto)
  G: [2, 1, 'O que veio com a Névoa'], E1: [63, 100, 'A Ilha Leste'], E2: [64, 120, 'O norte da Ilha Leste'],
  F1: [65, 150, 'O Gelo do Leste'], F2: [66, 200, 'Os Picos de Gelo'], F3: [67, 250, 'O Gelo do Oeste'],
};
const RECURSOS = { forja: 'a forja e a banca', lobo: 'a montaria', pesca: 'a pescaria', fim: 'o céu sem Névoa' };
// a ordem das 63 missões de antes (o save guarda u = a última entregue) e os saves mais velhos (sem v: 2 / sem u)
const IDS = ('a1 a2 a3 a4 a5 a6 a7 a8 a9 a10 a11 a12 a13 a14 d1 k1 a15 a16 b1 b2 b3 h6 b5 b6 k3 h7 b7 b9 h8 b11 k4 c1 c2 c3 c4 h9 c5 c6 '
  + 'c7 h10 c8 c9 c10 h11 c11 c12 h12 c13 c14 c15 c16 h13 e1 e2 e3 h14 e4 e5 e6 h15 f1 f2 f3').split(' ');
const V1 = { h1: 'a3', h2: 'a4', h3: 'a9', h4: 'a11', h5: 'a16' };
const ENTREGA1 = 'a1 a2 a3 a4 a5 a6 a7 a8 a9 a10 a11 a12 a13 a14 a15 a16 h6 h7 h8 h9 h10 h11 h12 h13 h14 h15'.split(' ');
const ABERTA = NEVOA_ABERTA.ate | 0, zonaIds = new Set(ZONAS_GEO.map((Z) => Z.id));
// liberado de antes: a missão que abria já entregue (feitas > posição), o nível, ou região até NEVOA_ABERTA
const antes = (k, nivel, f) => { const A = ANTES[k], feitas = typeof f === 'function' ? f(nivel) : f; return !A || feitas > A[0] || nivel >= A[1] || (zonaIds.has(k) && A[1] <= ABERTA); };

ok(Object.keys(QUEM_LIBERA).sort().join() === Object.keys(ANTES).sort().join(), `as mesmas ${Object.keys(ANTES).length} coisas abrem por nível`);
ok(Object.entries(ANTES).every(([k, A]) => HISTORIA[QUEM_LIBERA[k]]?.nv === A[1] && HISTORIA[QUEM_LIBERA[k]].nome === A[2]), 'mesmo nível e mesmo nome (o bot diz "falta a missão ...")');

// ---------- os saves: [descrição, hist salvo, quantas missões de antes já estavam entregues] ----------
// sem hist (conta de antes da progressão): as missões até o nível dela contam como feitas (histPorNivel)
const porNivel = (nivel) => Math.max(0, ...Object.values(ANTES).filter((A) => A[1] <= nivel).map((A) => A[0] + 1));
const saves = [['sem hist', undefined, porNivel], ['conta nova (hist de antes, p 0)', { v: 2, p: 0, ac: false, e: 0, n: 0, m: 0 }, 0]];
IDS.forEach((id, i) => saves.push([`entregou ${id}`, { v: 2, p: i + 1, ac: false, e: 0, n: 0, m: 0, u: id }, i + 1]));
IDS.forEach((id, i) => saves.push([`entregou ${id}, no meio da seguinte`, { v: 2, p: i + 1, ac: true, e: 1, n: 0, m: 0, u: id, at: IDS[i + 1] }, i + 1]));
Object.keys(V1).concat(['h6', 'h9', 'h15']).forEach((id) => { const n = +id.slice(1); saves.push([`conta da 1ª história em ${id}`, { p: n }, IDS.indexOf(V1[id] || id) + 1]); });
for (let p = 1; p <= 26; p++) if (p !== HISTORIA.length) saves.push([`Entrega 1 (sem u) em ${p}`, { v: 2, p, ac: false, e: 0, n: 0, m: 0 }, IDS.indexOf(ENTREGA1[p - 1]) + 1]);
saves.push(['bot salvo antes de 22/12 (p 63, sem u)', { v: 2, p: 63, ac: false, e: 0, n: 0, m: 0 }, IDS.indexOf('h15') + 1]);
saves.push(['u de missão que já tinha saído da lista (b8)', { v: 2, p: 40, ac: false, e: 0, n: 0, m: 0, u: 'b8' }, 40]);

let n = 0, ruins = [];
for (const [nome, h, feitas] of saves) for (let nivel = 1; nivel <= 100; nivel++) {
  const p = { nivel, hist: histValida(h, nivel) };
  for (const k of Object.keys(ANTES)) {
    n++;
    const esp = antes(k, nivel, feitas);
    if (liberado(p, k) !== esp) { ruins.push(`${nome} Nv ${nivel} ${k}: ${!esp}`); continue; }
    const txt = `${zonaIds.has(k) ? 'Região fechada' : 'Ainda fechado'}: ${RECURSOS[k] || ZONAS_GEO.find((Z) => Z.id === k)?.nome}. Chegue no nível ${ANTES[k][1]} para liberar`;
    if (textoNevoa(p, k) !== txt) ruins.push(`${nome} Nv ${nivel} ${k}: aviso "${textoNevoa(p, k)}"`);
    if (RECURSOS[k] && motivoLibera(p, k) !== (esp ? '' : txt)) ruins.push(`${nome} Nv ${nivel} ${k}: motivo "${motivoLibera(p, k)}"`);
  }
}
ok(!ruins.length, `liberado, textoNevoa e motivoLibera iguais aos de antes (${saves.length} saves x 100 níveis x 18 = ${n})${ruins.length ? ': ' + ruins.slice(0, 8).join(' | ') : ''}`);

// o p: HISTORIA.length que o cérebro (amiga.js, travado) grava no bot sem tarefa: tudo aberto, em qualquer nível
const bot = (nivel) => ({ nivel, hist: { v: 2, p: HISTORIA.length, ac: false, e: 0, n: 0, m: 0 } });
ok([1, 20, 49, 99].every((nv) => Object.keys(ANTES).every((k) => liberado(bot(nv), k))), 'bot sem tarefa (p = HISTORIA.length): tudo aberto');
// e esse mesmo hist salvo e lido de novo: as regiões continuam abertas (o cérebro grava de novo ao entrar)
ok([1, 20, 49].every((nv) => ZONAS_GEO.every((Z) => liberado({ nivel: nv, hist: histValida(bot(nv).hist, nv) }, Z.id))), 'bot sem tarefa salvo e lido de novo: todas as regiões abertas');

// motivoLibera do resto (por nível, LIBERA_NIVEL): não mudou
for (const [tipo, k, nv] of [['receita', 'barra_aco', 15], ['obra', 'carrinho', 15], ['evoluir', 4, 50], ['carrinho', 3, 30], ['terreno', null, 8], ['pack', null, 12], ['reforcar', null, 12], ['alquimia', null, 40]]) {
  ok(motivoLibera({ nivel: nv - 1, hist: histValida(undefined, nv - 1) }, tipo, k) === `Libera no nível ${nv}` && motivoLibera({ nivel: nv, hist: histValida(undefined, nv) }, tipo, k) === '', `${tipo} ${k ?? ''} libera no Nv ${nv}`);
}
ok(LIBERA_NIVEL.alquimia === 40, 'LIBERA_NIVEL igual');

// ---------- zonaFechadaEm num xadrez do mapa (o primeiro fechado, na ordem das zonas) ----------
const pts = []; for (let x = -620; x <= 1000; x += 23) for (let z = -640; z <= 760; z += 23) pts.push([x, z]);
for (const Z of ZONAS_GEO) if (Z.poligono) pts.push(Z.poligono.reduce((a, q) => [a[0] + q[0] / Z.poligono.length, a[1] + q[1] / Z.poligono.length], [0, 0]));
ruins = []; n = 0;
for (const [nome, h, feitas] of saves.filter((s, i) => i < 2 || i % 9 === 0 || /bot|1ª/.test(s[0]))) for (const nivel of [1, 8, 30, 49, 50, 59, 60, 63, 64, 79, 80, 94, 95, 100]) {
  const p = { nivel, hist: histValida(h, nivel) };
  for (const [x, z] of pts) {
    n++;
    const esp = ZONAS_GEO.find((Z) => !Z.selo && !antes(Z.id, nivel, feitas) && naZona(Z, x, z))?.id ?? null;
    const tem = zonaFechadaEm(p, x, z)?.id ?? null;
    if (tem !== esp) ruins.push(`${nome} Nv ${nivel} (${x}, ${z}): ${tem} em vez de ${esp}`);
  }
}
ok(!ruins.length, `zonaFechadaEm igual ao de antes (${n} pontos)${ruins.length ? ': ' + ruins.slice(0, 6).join(' | ') : ''}`);
{ const P = { nivel: 1, hist: histValida(undefined, 1) }; SEM_NEVOA.add(P); ok(ZONAS_GEO.every((Z) => !Z.poligono || !zonaFechadaEm(P, ...Z.poligono[0])), 'conta de bot sem névoa (SEM_NEVOA): nada fechado'); }

// ---------- "Liberado: ..." ao subir de nível (Simulacao.avisarLibera) ----------
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('A', 'Ana', 'ruiva', { conta: 1 });
const av = []; const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para === 'A') av.push(e.texto); return ev0(e); };
const nomeK = (k) => RECURSOS[k] || ZONAS_GEO.find((Z) => Z.id === k).nome;
ruins = [];
for (const [nome, h, feitas] of saves.filter((s, i) => i < 2 || i % 7 === 0)) for (const [de, ate] of [[0, 1], [1, 8], [7, 12], [26, 48], [47, 50], [49, 60], [59, 64], [63, 95], [94, 100], [1, 100]]) {
  j.prog.nivel = ate; j.prog.hist = histValida(h, ate); av.length = 0;
  s.avisarLibera(j, de);
  const lib = av.find((t) => t.startsWith('Liberado: ')) || '';
  for (const [k, A] of Object.entries(ANTES)) {
    const esp = A[1] > de && A[1] <= ate && (typeof feitas === 'function' ? feitas(ate) : feitas) <= A[0];
    if (lib.split(/: |, /).includes(nomeK(k)) !== esp) ruins.push(`${nome} ${de}->${ate} ${k}: ${!esp}`);
  }
  if (av.some((t) => /Missão nova|fale com/.test(t))) ruins.push(`${nome}: aviso de missão`);
}
ok(!ruins.length, `"Liberado: ..." ao subir igual ao de antes${ruins.length ? ': ' + ruins.slice(0, 6).join(' | ') : ''}`);

// o bot diz qual missão faltava (shared/amiga.js fechadoParaAmiga, travado): o mesmo texto de antes
{ const B = s.amigosIa[0]; const c = { nome: 'Campo', nivel: 60, x: 0, z: 0 }; const Z = ZONAS_GEO.find((o) => o.id === 'C2');
  const meio = Z.poligono.reduce((a, q) => [a[0] + q[0] / Z.poligono.length, a[1] + q[1] / Z.poligono.length], [0, 0]); c.x = meio[0]; c.z = meio[1];
  const J = { bot: false, prog: { nivel: 59, hist: histValida(undefined, 59) } };
  const t = B?.fechadoParaAmiga?.(J, c);
  ok(!!B && zonaFechadaEm(J.prog, c.x, c.z)?.id === 'C2' && t.includes('(falta a missão "O navio da Ordem")'), `o bot fala o mesmo da Mina da Ilha fechada ("${t}")`); }

if (process.exitCode) console.error('libera-por-nivel: FALHOU'); else console.log('libera-por-nivel: tudo certo');
