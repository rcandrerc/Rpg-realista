// Dungeons de Aethra (André 2026-12-03): a corrida da Fenda do Warrok (Caverna da Montanha). Só o líder paga o passe,
// time de até 4, ondas sem respawn que nascem quando o time chega, cópia por time, fogueira, chefe Gorrak, janela de
// DPS e o baú com a relíquia em camadas. Uso: node ferramentas/testes/dungeon-corrida.mjs
import './_relogio-fixo.mjs'; // 24/12: sorte com semente e relógio que só anda com a simulação: o mesmo resultado em toda máquina (falhava às vezes no CI)
import { Simulacao, MAPA_CLAREIRA, CAVERNA, CAVERNA_DUNGEON, CORRIDA, GRADE_MONTANHA_DG, DUNGEON_MONTANHA, ITENS } from '../../shared/index.js';
import { pontoDoTunel } from '../../shared/caverna.js';
import { noDungeon } from '../../shared/dungeon.js';
import { progressoValido } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), D = GRADE_MONTANHA_DG;
const a = s.adicionarJogador('A', 'Ana', null, { conta: 1 }), b = s.adicionarJogador('B', 'Beto', null, { conta: 2 }), x = s.adicionarJogador('X', 'Xis', null, { conta: 3 });
for (const j of [a, b, x]) { j.vida = j.vidaMax = 1e9; j.prog.nivel = 22; }
const T = { lider: 'A', membros: ['A', 'B'] }; a.time = b.time = T; (s.times ||= new Set()).add(T);
const naPorta = (j) => { const p = pontoDoTunel(CAVERNA.porta - 1); Object.assign(j, { x: p.x, z: p.z, y: p.y }); };
const no = (j, i, d = 0) => { const n = D.nos[i], c = noDungeon(D, n.x + d, n.z); Object.assign(j, { x: n.x + d, z: n.z, y: c.y, chao: true }); };
const avisos = (f) => { s.eventos = []; f(); return s.eventos.filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | '); };
const passe = (j) => { j.prog.mochila[j.prog.mochila.indexOf(null)] = { k: 'passe_caverna', n: 1 }; };

ok(CAVERNA_DUNGEON.passe.fragmento === 24 && CAVERNA_DUNGEON.passe.couro === 9 && CAVERNA_DUNGEON.passe.tecido === 9, 'passe da D1: 24 fragmentos, 9 couros, 9 tecidos');
ok(ITENS.selo_partido && ITENS.reliquia_epica && ITENS.reliquia_mitica, 'itens novos: selo partido e relíquias');

// 1) só o líder paga; o time entra de graça
naPorta(a); naPorta(b); passe(b);
let av = avisos(() => s.item('B', { acao: 'usar_passe' }));
ok(!b.caverna && /líder/.test(av), 'quem não é líder não abre: ' + av);
passe(a);
s.item('A', { acao: 'usar_passe' });
const C = s.corridaDe(a);
ok(!!a.caverna && !!C && C.n === 2 && !a.prog.mochila.some((o) => o?.k === 'passe_caverna'), 'o líder gastou o passe e abriu a corrida do time (2 no time)');
// mundo separado (André 2026-12-09): o time inteiro aparece no salão 1, sem descer andando
const noSalao1 = (j) => s.naDungeon(j) && Math.hypot(j.x - D.nos[1].x, j.z - D.nos[1].z) < D.nos[1].r;
ok(noSalao1(a) && noSalao1(b), 'o líder abriu o selo: ele e o do time aparecem no salão 1');
ok(!!b.caverna && b.corrida === C.id && b.prog.mochila.some((o) => o?.k === 'passe_caverna'), 'o do time entrou de graça (o passe dele ficou)');
ok(s.alemDoSelo(D.nos[3].x, D.nos[3].z, D.nos[3].y + 1) && s.naCaverna({ x: D.nos[3].x, z: D.nos[3].z, y: D.nos[3].y }), 'a dungeon conta como além do selo e caverna');

// 2) time de 6 não entra (22/12: o clã inteiro, líder + 4, entra: CORRIDA.grupoMax 5)
const T5 = { lider: 'X', membros: ['X', 'q1', 'q2', 'q3', 'q4', 'q5'] }; x.time = T5;
naPorta(x); passe(x);
av = avisos(() => s.item('X', { acao: 'usar_passe' }));
ok(!x.caverna && /máximo/.test(av), 'time com mais de 5 não entra: ' + av);
x.time = null;

// 3) onda 1 nasce quando o time chega no salão 1 e fica na grade
const antes = s.inimigos.length;
no(a, 1); no(b, 1, 2);
for (let t = 0; t < 10; t++) s.passo(0.05);
ok(C.mobs.size === 0, 'logo na chegada nada nasce (uns segundos de calma: a tela de entrada)');
for (let t = 0; t < 20 * (CORRIDA.calma ?? 6); t++) s.passo(0.05);
const onda1 = [...C.mobs];
const q1 = DUNGEON_MONTANHA.corrida.ondas[0].m.reduce((t, [, q]) => t + Math.max(1, Math.round(q * CORRIDA.mult[1])), 0); // D1 v2: a onda 1 vem dos dados
ok(onda1.length === q1 && onda1.every((e) => e.cr === C.id && e.v >= s.vCorrida && e.v < s.vCorrida + CORRIDA.vagas), `onda 1: ${onda1.length} monstros da corrida com v próprio`);
ok(onda1.every((e) => { const q = noDungeon(D, e.x, e.z); return q && Math.abs(q.y - e.y) < 0.05; }), 'nascem no chão da dungeon');
for (let t = 0; t < 100; t++) s.passo(0.05);
ok(onda1.every((e) => { const q = noDungeon(D, e.x, e.z); return q && Math.abs(q.y - e.y) < 0.05; }), 'andando, continuam presos ao chão da grade');
ok(onda1.some((e) => Math.hypot(e.x - a.x, e.z - a.z) < 5 || Math.hypot(e.x - b.x, e.z - b.z) < 5), 'vêm para cima do time');

// 4) cópia por time: quem está lá dentro sem ser do time não vê nem é visto
x.caverna = { desde: 0 }; no(x, 1, -2);
ok(!s.inimigosDe(x).some((e) => e.cr) && !s.inimigosDe(onda1[0]).includes(x) && s.inimigosDe(onda1[0]).includes(a), 'os monstros da corrida são só do time');
x.caverna = null; naPorta(x);

// 5) mata a onda: não volta
for (const e of onda1) s.ferir(e, 1e7, a);
for (let t = 0; t < 400; t++) s.passo(0.05);
ok(C.mobs.size === 0 && !s.inimigos.some((e) => e.cr === C.id), 'onda morta não volta (sem respawn)');
ok((C.dano.get('A') || 0) > 0, 'o dano entra na conta do DPS');

// 6) fogueira e queda: com alguém de pé, renasce na fogueira lá dentro
const F1 = DUNGEON_MONTANHA.corrida.fogueiras[0]; // a primeira fogueira (D1 v2: salão 5)
no(a, F1); no(b, F1, 1.5);
for (let t = 0; t < 10; t++) s.passo(0.05);
ok(C.fog === F1, `chegou no salão ${F1}: fogueira acesa`);
for (const e of [...C.mobs]) s.ferir(e, 1e7, a);
no(b, F1 + 1);
b.vida = 1; s.ferir(b, 50, null);
ok(b.morto && !!b.caverna && b.corrida === C.id, 'caiu com a Ana de pé: continua na corrida');
for (let t = 0; t < 200; t++) s.passo(0.05);
const fg = D.nos[F1];
ok(!b.morto && Math.hypot(b.x - fg.x, b.z - fg.z) < fg.r && s.naDungeon(b), 'levantou na fogueira, lá dentro');
b.vida = b.vidaMax = 1e9;

// 7) chefe Gorrak: nasce no salão do fim e o baú sai para os dois
const CH = DUNGEON_MONTANHA.corrida.ondas.find((w) => w.chefe).no;
for (const w of DUNGEON_MONTANHA.corrida.ondas.filter((w) => !w.chefe && w.no > F1)) { const i = w.no; no(a, i); no(b, i, 1.5); for (let t = 0; t < 6; t++) s.passo(0.05); for (const e of [...C.mobs]) { s.ferir(e, 1e6, a); s.ferir(e, 1e6, b); } }
no(a, CH); no(b, CH, 2);
for (let t = 0; t < 6; t++) s.passo(0.05);
const g = C.chefe;
ok(g && g.bm === 'gorrak' && g.cr === C.id && g.nome === 'Gorrak', 'o Gorrak nasceu no salão do chefe');
for (let t = 0; t < 60; t++) s.passo(0.05);
ok(!g.morto && Math.abs(noDungeon(D, g.x, g.z).y - g.y) < 0.05, 'o chefe luta no chão da dungeon');
s.eventos = [];
s.ferir(g, g.vida * 0.6, a); s.ferir(g, g.vida + 10, b);
ok(!s.eventos.some((e) => e.t === 'dg_bau'), 'o baú espera fechado: nada sai antes de abrir');
for (const p of [a, b]) { const B = s.bauDaCorrida(C); Object.assign(p, { x: B.x + 0.5, z: B.z, y: B.y }); if (p === a) s.abrirBauDungeon(p.id); } // baú de verdade na sala do chefe (André 2026-12-09): cada um abre o seu (B abre depois)
ok(s.eventos.some((e) => e.t === 'dg_sair' && e.para === 'A' && e.s === CORRIDA.sair) && !s.eventos.some((e) => e.t === 'dg_sair' && e.para === 'B'), `abriu o baú: só ele recebe a contagem de ${CORRIDA.sair} s`);
const ev = s.eventos;
const rk = ev.find((e) => e.t === 'dg_ranking' && e.para === 'A'), bauA = ev.find((e) => e.t === 'dg_bau' && e.para === 'A');
ok(rk && rk.l.length === 2 && rk.l[0].dano >= rk.l[1].dano && rk.l.every((q) => q.dps >= 0), 'janela de DPS: ranking do 1º ao último, com DPS');
ok(bauA && bauA.itens.some((i) => i.k === 'reliquia_epica') && bauA.itens.some((i) => i.r === 1) && bauA.itens.some((i) => i.k === 'pocao'), 'baú: relíquia (1ª vitória garante), peça Rara e poções');
ok(a.prog.rel?.[2] === 1 && a.prog.dg?.montanha?.v === 1, 'a relíquia fica presa no herói (prog.rel), não na mochila');
ok(!a.prog.mochila.some((o) => o?.k?.startsWith('reliquia')), 'relíquia não vai para a mochila (não vende nem troca)');
const pv = progressoValido(JSON.parse(JSON.stringify(a.prog)));
ok(pv.rel?.[2] === 1 && pv.dg?.montanha?.v === 1, 'relíquia e vitórias ficam salvas');
for (let t = 0; t < (CORRIDA.sair + 1) / 0.05; t++) s.passo(0.05);
// André 2026-12-14: a contagem é de quem abriu o baú; quem não abriu o dele continua lá dentro para abrir
ok(!a.caverna && !s.alemDoSelo(a.x, a.z, a.y) && !!b.caverna && s.corridas.has(C.id), `A abriu o baú: em ${CORRIDA.sair} s o selo levou A para fora; B (baú fechado) continua lá dentro`);
s.eventos = [];
{ const B = s.bauDaCorrida(C); Object.assign(b, { x: B.x + 0.5, z: B.z, y: B.y }); s.abrirBauDungeon('B'); }
ok(s.eventos.some((e) => e.t === 'dg_bau' && e.para === 'B'), 'B abriu o baú dele depois');
for (let t = 0; t < (CORRIDA.sair + 1) / 0.05; t++) s.passo(0.05);
ok(!a.caverna && !b.caverna && !s.alemDoSelo(a.x, a.z, a.y) && !s.corridas.has(C.id), `depois de ${CORRIDA.sair} s o selo leva o time para fora e a corrida acaba`);

// 8) a relíquia evolui sem catalisador e sem falha
const peca = { k: Object.keys(ITENS).find((k) => ITENS[k].lugar === 'corpo'), r: 1 };
const R = s.receitaEvoluir(peca, a.prog);
ok(R.rel === 2 && !Object.keys(R.usa).some((k) => k.startsWith('selo_') || k.startsWith('runa_')), 'evoluir para Épico com a relíquia: sem catalisador');
ok(!s.receitaEvoluir({ ...peca, r: 2 }, a.prog).rel, 'a Épica não serve para Lendário');

// 9) pity: corridas sem a relíquia mais alta somam na chance dela
const st = a.prog.dg.montanha;
ok(st.pity === 0 || st.pity === CORRIDA.pity, 'pity anda 1 ponto por vitória sem a mais alta: ' + st.pity);

// 10) todos caídos: a corrida acaba e o passe foi gasto
naPorta(a); naPorta(b); passe(a);
s.item('A', { acao: 'usar_passe' });
const C2 = s.corridaDe(a);
s.item('B', { acao: 'usar_passe' });
no(a, 1); no(b, 1, 2);
for (let t = 0; t < 6; t++) s.passo(0.05);
for (const j of [a, b]) s.soltarEntrada(j.id); // o app: a tela preta da dungeon saiu (ENTRADA_SEGURA.tela)
// André 2026-12-07: o time inteiro caído renasce na fogueira (CORRIDA.vidas cada um); só sem vida nenhuma a corrida acaba
a.vida = 1; s.ferir(a, 50, null); b.vida = 1; s.ferir(b, 50, null);
ok(s.corridas.has(C2.id), 'todos caíram uma vez: a corrida segue (renascem na fogueira)');
// 20/12: de pé na fogueira, os monstros da onda às vezes derrubavam o B de novo nesses 10 s; caído, o golpe final não
// pegava nele e a corrida seguia (~1 em 15 no CI). Aqui a vida fica cheia: o teste é do renascer, não da luta
for (let t = 0; t < 200; t++) { for (const j of [a, b]) if (!j.morto) j.vida = j.vidaMax; s.passo(0.05); }
ok(!a.morto && s.naCaverna(a) && a.corrida === C2.id, 'levantou lá dentro, na fogueira');
C2.mortes.set('A', CORRIDA.vidas); C2.mortes.set('B', CORRIDA.vidas);
a.vida = 1; s.ferir(a, 50, null); b.vida = 1; s.ferir(b, 50, null);
ok(!s.corridas.has(C2.id) && !s.inimigos.some((e) => e.cr === C2.id), 'todos sem renascimento: a corrida acabou e os monstros sumiram');
for (let t = 0; t < 200; t++) s.passo(0.05);
ok(!a.morto && !s.naCaverna(a) && !a.caverna, 'levantou fora (no totem), sem entrada');
