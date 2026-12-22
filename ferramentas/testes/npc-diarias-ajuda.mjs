// Bots fazendo diárias (André 2026-11-21: "quero que eles façam as missões diárias... e que se eu perguntar eles me
// falem qual missão estão fazendo"). As missões da história, que eles também faziam, saíram do jogo em 2026-12-22. Sem rede. Uso: node ferramentas/testes/npc-diarias-ajuda.mjs
let agora = Date.parse('2026-11-21T13:00:00Z'); Date.now = () => agora; // 10h de Brasília, hora de sair
// sorte com semente (mulberry32, como em _relogio-fixo.mjs): o mesmo resultado no CI e aqui. SEMENTE=n troca
{ let x = (Number(process.env.SEMENTE ?? 2) >>> 0) || 1; Math.random = () => { x = (x + 0x6d2b79f5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
await import('./_missoes-ligadas.mjs'); // missões desligadas no jogo (André 2026-11-27): o motor delas segue testado ligado
const { Simulacao, MAPA_CLAREIRA, DESPENSA } = await import('../../shared/index.js');
// este teste é das diárias: a despensa do clã (DESPENSA, testada em cla-despensa.mjs) mudaria as ordens do líder bot
DESPENSA.ligado = false;
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), p = s.adicionarJogador('andre', 'Ruiva', 'ruiva', { conta: 7 });
p.prog.nivel = 60;
for (const x of s.amigosIa) x.amigaEntrar?.('andre', true);
const bots = s.amigosIa.filter((x) => x.amiga), por = (id) => bots.find((x) => x.AMIGA.id === id);
const passo = (seg) => { for (let i = 0; i < seg * 10; i++) { s.passo(0.1); agora += 100; } };
ok(['cecilia', 'dario', 'kira', 'rufo', 'lis'].every((id) => por(id)?.amiga?.semTeto), 'os cinco bots estão no mundo');
// a Geada entra sem nada aberto além do nível (antes entrava com tudo feito)
for (const id of ['kira', 'rufo', 'lis']) ok((por(id).amiga.prog.hist.p | 0) === 0, `${id}: só o nível abre o mapa`);

// dias sem ninguém no servidor: planta as árvores da diária daqueles dias e recebe os prêmios
const k = por('kira'), n0 = s.plantadas.size, ouro0 = k.amiga.prog.ouro = 2000;
const plantou = k.diariasOfflineAmiga(k.amiga, agora - 2.5 * 86400e3);
ok(plantou >= 8 && s.plantadas.size - n0 === plantou, `Kira: plantou as árvores dos dias sem ninguém (${plantou})`);
ok([...s.plantadas.values()].filter((P) => P.dono === k.amiga.conta).every((P) => P.quando < agora - 3600e3), 'as árvores dos dias passados já nasceram com a hora daquele dia');
ok(k.amiga.prog.ouro !== ouro0, `Kira: pagou as sementes e recebeu os prêmios (${ouro0} -> ${k.amiga.prog.ouro})`);

// já caçou os 30 min do dia: mesmo assim sai para as diárias
for (const x of bots) { const j = x.amiga; j.prog.nivel = Math.max(20, j.prog.nivel); j.prog.ouro = 2000; j.grind = { dia: '2026-11-21', seg: 1e9 }; }
// 90 min de jogo com as diárias para fazer
for (let m = 0; m < 90; m++) passo(60);
const c = por('cecilia'), d = por('dario');
ok([c, d].some((x) => (x.amiga.prog.diarias?.n?.arvores || 0) >= 4), 'Cecília e Dario: plantam as árvores da diária mesmo com a caça do dia feita');
// e nunca missão da história (saiu do jogo em 2026-12-22)
for (const x of bots) ok(!(x.amiga.missaoDia?.seg > 0) && !x.amiga.prog.hist?.ac, `${x.AMIGA.nome}: nenhum tempo com missão da história`);

// pergunta qual missão: ela conta as diárias
const ce = c.amiga, falas = [], dizer = c.dizerAmiga.bind(c);
c.dizerAmiga = (t, ...r) => { falas.push(t); return dizer(t, ...r); };
ok(c.assuntoAmiga('qual missão você tá fazendo?') === 'missaoDela', '"qual missão você tá fazendo?" é a missão dela');
ok(c.assuntoAmiga('fez suas diárias?') === 'missaoDela', '"fez suas diárias?" também');
ok(c.assuntoAmiga('qual a minha missão?') === 'missao', '"qual a minha missão?" continua sendo a dele');
ok(c.assuntoAmiga('te ajudo na sua missão') === 'ajudarMissao', '"te ajudo na sua missão" é oferecer ajuda');
ok(c.assuntoAmiga('me ajuda na minha missão') !== 'ajudarMissao', '"me ajuda na minha missão" não é ajudar a dela');
c.respostaAmiga('andre', { assunto: 'missaoDela' });
ok(/miss/i.test(falas.at(-1) || '') && /diárias/.test(falas.at(-1) || ''), `ela responde (sem missão da história) e as diárias: "${falas.at(-1)}"`);

// ele se oferece para ajudar na missão dela: não existe mais missão da história (2026-12-22), ela agradece e não chama
ce.ia.av = null; p.conviteTime = null;
c.respostaAmiga('andre', { assunto: 'ajudarMissao' });
ok(!p.conviteTime && !ce.ia.missaoJunto && /Valeu/.test(falas.at(-1) || ''), `ela agradece e não manda convite para missão: "${falas.at(-1)}"`);
