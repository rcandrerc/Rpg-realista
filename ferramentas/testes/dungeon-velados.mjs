// Dungeons de Aethra, fase 2 (André 2026-12-03): a Toca dos Velados no fundo da Gruta da Serra do Norte. O selo fica no
// fim do túnel da gruta; o líder paga com o passe (feito na bancada; o selo não troca mais o material, André 2026-12-14); o labirinto fica todo debaixo da
// terra (rocha por cima, nada no mar); ondas, chefe Hrodo, baú e a saída levam de volta para o túnel.
// Uso: node ferramentas/testes/dungeon-velados.mjs
import { Simulacao, MAPA_CLAREIRA, CORRIDA, DUNGEONS, DUNGEON_VELADOS, ITENS, BOSSES_MUNDO } from '../../shared/index.js';
import { noTunel } from '../../shared/caverna.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import { alturaMundo } from '../../shared/mundo.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = DUNGEON_VELADOS, D = DUNGEONS_GRADE.find((g) => g.id === 'velados'), T = G.T;

ok(DUNGEONS.includes(G) && T.id === 'cav_serra_norte' && G.porta < T.total, 'a Toca dos Velados está no fim da Gruta da Serra do Norte, com o selo no túnel');
ok(ITENS.passe_velados && BOSSES_MUNDO.hrodo?.dg === 'velados', 'passe da D2 e chefe Hrodo');
ok(G.passe.usa.fragmento === 40 && G.passe.usa.selo_partido === 3 && G.passe.usa.barra_aco === 6, 'passe da D2: 40 fragmentos, 3 selos partidos, 6 barras de aço');

// 1) o labirinto fica debaixo da terra: rocha por cima de tudo e nada debaixo do mar
{
  const M = gradeDoMundo(); let pior = Infinity, mar = 0;
  const f = T.amostras[T.amostras.length - 1];
  for (let j = 0; j < D.nz; j++) for (let i = 0; i < D.nx; i++) {
    const k = j * D.nx + i; if (D.teto[k] === -32768) continue;
    const x = D.x0 + i * D.passo, z = D.z0 + j * D.passo; if (Math.hypot(x - f.x, z - f.z) < 9) continue;
    const h = alturaMundo(M, x, z); if (h < 0) mar++; pior = Math.min(pior, h - D.teto[k] / 100);
  }
  ok(pior >= 5 && mar === 0, `rocha por cima do teto (pior ${pior.toFixed(1)} m) e nada no mar (${mar})`);
}
// 2) todo salão e todo corredor têm chão, e a rampa da boca não é parede
{
  let buraco = 0;
  for (const e of D.arestas) {
    const A = D.nos[e.a], B = D.nos[e.b], n = Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / 0.5);
    for (let k = 0; k <= n; k++) if (!noDungeon(D, A.x + (B.x - A.x) * k / n, A.z + (B.z - A.z) * k / n)) buraco++;
  }
  // os becos sem saída saíram (André 2026-12-09: "todas as dungeons iguais", como a Coração; DUNGEONS semParkour)
  ok(buraco === 0 && D.nos.every((q) => q.r <= 0 || noDungeon(D, q.x, q.z)), 'chão em todos os salões e corredores');
  // mundo separado (André 2026-12-09): a boca não é cavada; nada liga a dungeon ao túnel da gruta
  const f = T.amostras[T.amostras.length - 1];
  ok(!noDungeon(D, D.nos[0].x, D.nos[0].z) && !noDungeon(D, f.x, f.z) && D.arestas.every((e) => e.a !== 0 && e.b !== 0), 'sem boca nem descida: a dungeon é fechada na rocha');
}

const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', null, { conta: 1 }), b = s.adicionarJogador('B', 'Beto', null, { conta: 2 });
for (const j of [a, b]) { j.vida = j.vidaMax = 1e9; j.prog.nivel = 46; }
const Tm = { lider: 'A', membros: ['A', 'B'] }; a.time = b.time = Tm; (s.times ||= new Set()).add(Tm);
const ponto = (sv) => T.amostras[Math.max(0, Math.min(T.amostras.length - 1, Math.round(sv / (T.def.passo || 1))))];
const naPorta = (j) => { const p = ponto(G.porta - 1); Object.assign(j, { x: p.x, z: p.z, y: p.y, chao: true }); };
const no = (j, i, d = 0) => { const n = D.nos[i], c = noDungeon(D, n.x + d, n.z); Object.assign(j, { x: n.x + d, z: n.z, y: c.y, chao: true }); };
const avisos = (f) => { s.eventos = []; f(); return s.eventos.filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | '); };
const dar = (j, k, n) => { j.prog.mochila[j.prog.mochila.indexOf(null)] = { k, n }; };
const qt = (j, k) => j.prog.mochila.reduce((t, o) => t + (o?.k === k ? o.n || 1 : 0), 0);

// 3) o selo: antes dele é caminho aberto; depois, só com a entrada
{
  const p0 = ponto(G.porta - 3), p1 = ponto(Math.min(T.total - 0.5, G.porta + 1.5));
  ok(!s.alemDoSelo(p0.x, p0.z, p0.y) && s.alemDoSelo(p1.x, p1.z, p1.y) && s.alemDoSelo(D.nos[3].x, D.nos[3].z, D.nos[3].y), 'antes do selo é gruta aberta; depois dele e o labirinto contam como dungeon');
  ok(s.dungeonDoSelo(p0.x, p0.z) === G, 'na frente do selo da gruta, o selo certo');
}
// 4) sem passe: avisa que o passe sai na bancada. Com todo o material na mochila o selo NÃO abre (André 2026-12-14,
// remoção aprovada: "tem que craftar na bancada"), e o material fica
naPorta(a); naPorta(b);
let av = avisos(() => s.item('A', { acao: 'usar_passe' }));
ok(!a.caverna && /bancada/.test(av), 'sem passe: diz para fazer na bancada: ' + av);
dar(a, 'fragmento', 40); dar(a, 'selo_partido', 3); dar(a, 'barra_aco', 6);
av = avisos(() => s.item('A', { acao: 'usar_passe' }));
ok(!a.caverna && !s.corridaDe(a) && qt(a, 'fragmento') === 40 && qt(a, 'selo_partido') === 3 && qt(a, 'barra_aco') === 6, 'só com o material o selo não abre e não gasta nada: ' + av);
// 5) com o passe pronto (o da bancada) abre a corrida da Toca
dar(a, 'passe_velados', 1);
av = avisos(() => s.item('A', { acao: 'usar_passe' }));
const C = s.corridaDe(a);
ok(!!a.caverna && C?.def === G && qt(a, 'passe_velados') === 0 && qt(a, 'fragmento') === 40, 'o selo gastou o passe (não o material) e abriu a corrida da Toca: ' + av);
ok(!!b.caverna && b.corrida === C.id && s.naDungeon(a) && s.naDungeon(b), 'o selo levou o time inteiro para dentro (o do time de graça)');
for (let t = 0; t < 40; t++) s.passo(0.05);
ok(!!a.caverna && !!b.caverna && a.corrida === C.id, 'lá dentro, a entrada continua valendo');
// 6) com o passe pronto ele é gasto (e o material fica)
{
  const s2 = new Simulacao(MAPA_CLAREIRA), c = s2.adicionarJogador('C', 'Caio', null, { conta: 9 }); c.prog.nivel = 46;
  naPorta(c); dar(c, 'passe_velados', 1); dar(c, 'fragmento', 40);
  s2.item('C', { acao: 'usar_passe' });
  ok(!!c.caverna && qt(c, 'passe_velados') === 0 && qt(c, 'fragmento') === 40, 'com o Passe da Toca, gasta o passe e não o material');
}

// 7) ondas: calma na chegada; a 1ª nasce no salão 1, no chão da grade
no(a, 1); no(b, 1, 2);
for (let t = 0; t < 10; t++) s.passo(0.05);
ok(C.mobs.size === 0, 'logo na chegada nada nasce');
for (let t = 0; t < 20 * (CORRIDA.calma ?? 6); t++) s.passo(0.05);
const onda1 = [...C.mobs];
ok(onda1.length > 0 && onda1.every((e) => G.corrida.ondas[0].m.some(([t]) => t === e.tipo) && e.cr === C.id && Math.abs(noDungeon(D, e.x, e.z).y - e.y) < 0.05), `onda 1: ${onda1.length} lobos e maws da corrida no chão da Toca`);
for (const e of onda1) s.ferir(e, 1e7, a);

// 8) até o chefe Hrodo; baú no fim
const CH = G.corrida.ondas.find((w) => w.chefe).no; // D2 v2: o caminho vem dos dados
for (const i of G.corrida.ondas.filter((w) => !w.chefe && w.no > 1).map((w) => w.no)) { no(a, i); no(b, i, 1.5); for (let t = 0; t < 6; t++) s.passo(0.05); for (const e of [...C.mobs]) { s.ferir(e, 1e7, a); s.ferir(e, 1e7, b); } }
no(a, CH); no(b, CH, 2);
for (let t = 0; t < 6; t++) s.passo(0.05);
const h = C.chefe;
ok(h && h.bm === 'hrodo' && h.cr === C.id, 'o Hrodo nasceu no salão do chefe');
s.eventos = [];
s.ferir(h, h.vida * 0.6, a); s.ferir(h, h.vida + 10, b);
for (const p of [a, b]) { const B = s.bauDaCorrida(C); Object.assign(p, { x: B.x + 0.5, z: B.z, y: B.y }); s.abrirBauDungeon(p.id); } // baú de verdade na sala do chefe (André 2026-12-09): cada um abre o seu
const bauA = s.eventos.find((e) => e.t === 'dg_bau' && e.para === 'A');
ok(bauA && bauA.itens.length > 0 && a.prog.dg?.velados?.v === 1, 'baú da Toca e a vitória contada em prog.dg.velados');
for (let t = 0; t < (CORRIDA.sair + 1) / 0.05; t++) s.passo(0.05);
ok(!a.caverna && !s.alemDoSelo(a.x, a.z, a.y) && noTunel(T, a.x, a.z, 1), 'no fim o selo leva o time para o túnel da gruta, antes dele');

// 9) saiu do jogo lá dentro: volta do lado de fora do selo da Toca (não fica preso)
{
  const s3 = new Simulacao(MAPA_CLAREIRA), n = D.nos[5];
  const q = s3.adicionarJogador('Q', 'Quim', null, { conta: 7 });
  q.prog.pos = { x: n.x, y: noDungeon(D, n.x, n.z).y, z: n.z, ry: 0 }; s3.nascerOndeSaiu(q);
  ok(!s3.alemDoSelo(q.x, q.z, q.y) && noTunel(T, q.x, q.z, 1), 'entrou de novo: fora do selo, no túnel da gruta');
}
