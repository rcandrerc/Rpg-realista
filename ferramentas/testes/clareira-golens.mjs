// Clareira dos Golens (André 2026-12-14: "golem de pedra como o grupo geral, e ter um golem de magma como se fosse o líder,
// e ele usasse um skill de range... no lugar do Warrok"; decisão: Forja e Clareira dos Golens). Confere: o campo caca11 e o
// da Geada (gcaca11) têm 10 golens de pedra e o Golem de Magma líder no lugar do Warrok; o líder é chefe, solta a bola de
// fogo de longe (aviso no chão antes, círculo no herói, queima) e não solta colado; XP, drop e nome do campo existem.
// Uso: node ferramentas/testes/clareira-golens.mjs
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, CACA, TIPOS_INIMIGO, DROPS } from '../../shared/index.js';
import { XP_INIMIGO } from '../../shared/progresso.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

for (const id of ['caca11', 'gcaca11']) {
  const c = CACA.find((x) => x.id === id);
  ok(!!c, `${id} existe`);
  ok(c.tipos.slice(0, c.n).filter((t) => t === 'golem_pedra').length === 10 && c.tipos[c.n - 1] === 'golem_lider', `${id}: 10 golens de pedra + líder de magma`);
  ok(!c.tipos.includes('warrok'), `${id}: sem Warrok`);
  ok(/Clareira dos Golens/.test(c.nome), `${id}: nome ${c.nome}`);
}
ok(CACA.some((c) => c.tipos?.includes('warrok')), 'o Warrok continua nos outros campos');
for (const t of ['golem_pedra', 'golem_lider']) ok(TIPOS_INIMIGO[t] && DROPS[t] && XP_INIMIGO[t] > 0, `${t}: tipo, drop e XP`);
ok(TIPOS_INIMIGO.golem_lider.chefe && TIPOS_INIMIGO.golem_lider.skills?.[0]?.bola, 'líder é chefe e tem a bola de fogo');

const s = new Simulacao(MAPA_CLAREIRA);
let agora = 1e12; s.relogioMs = () => agora;
const ci = s.cacas.findIndex((x) => x.def.id === 'caca11');
let ev = [];
const correr = (seg) => { for (let t = 0; t < seg / 0.05; t++) { ev.push(...s.passo(0.05)); agora += 50; } };
correr(1);
// faz nascer as vagas do campo (o campo enche aos poucos)
for (let i = 0; i < 400 && !s.inimigos.some((e) => e.tipo === 'golem_lider' && !e.morto); i++) correr(0.5);
const L = s.inimigos.find((e) => e.tipo === 'golem_lider' && !e.morto);
ok(!!L, 'o líder de magma nasceu na clareira');
if (!L) process.exit(1);
ok(s.inimigos.some((e) => e.tipo === 'golem_pedra' && !e.morto), 'golens de pedra nasceram');
const j = s.adicionarJogador('A', 'Ana');
Object.assign(j.prog, { nivel: 30 }); s.aplicarStatus(j); j.vida = j.vidaMax;
// longe (9 m) do líder: ele joga a bola
const por = (d) => Object.assign(j, { x: L.x + d, z: L.z, y: s.terreno.altura(L.x + d, L.z), cliente: null, orcT: null });
for (const e of s.inimigos) if (e !== L && !e.morto) { e.x += 60; e.z += 60; } // os de pedra longe, só o líder
ev = [];
let bola = null;
// 23/12: bicho de campo vê a 9 m (GRUPOS_CACA.ve); o herói fica a 7 m (a bola sai de 4 a 18 m)
for (let t = 0; t < 400 && !bola; t++) { por(7); L.x = L.casa?.x ?? L.x; const e = s.passo(0.05); agora += 50; ev.push(...e); bola = e.find((x) => x.t === 'bossSkill' && x.id === L.id); if (j.vida < j.vidaMax * 0.5) j.vida = j.vidaMax; }
ok(!!bola && bola.bola === 1 && bola.k === 'pedra' && bola.dur >= 1, `bola de fogo avisada antes (${bola?.nome}, ${bola?.dur} s)`);
if (bola) {
  const f = bola.formas[0];
  ok(Math.hypot(f.x - j.x, f.z - j.z) < 1.5, 'o círculo cai em cima do herói');
  for (const e of s.inimigos) if (e !== L && !e.morto) e.morto = true; // só a bola
  j.vida = j.vidaMax; const n0 = ev.length; correr(bola.dur + 0.2);
  const dep = ev.slice(n0), ig = dep.findIndex((e) => e.t === 'bossGolpe' && e.id === L.id);
  ok(ig >= 0, 'a bola explode na hora');
  const golpe = dep.slice(Math.max(0, ig - 6), ig + 1).find((e) => e.t === 'dano' && e.alvo === 'A' && !e.dot);
  ok(!!golpe || dep.some((e) => e.t === 'esquiva'), `a bola machuca (${golpe?.n} de ${j.vidaMax})`);
  ok(!golpe || golpe.n <= j.vidaMax * 0.46, 'a bola respeita o teto de golpe de chefe (45% da vida)');
  ok(ev.some((e) => e.t === 'efeito' && e.id === 'A' && e.ef === 'queima'), 'a bola queima');
}
// colado (2 m): não joga bola, bate
L.skillCd = 0; ev = [];
for (let t = 0; t < 60; t++) { por(2); ev.push(...s.passo(0.05)); agora += 50; if (j.vida < j.vidaMax * 0.5) j.vida = j.vidaMax; }
ok(!ev.some((e) => e.t === 'bossSkill' && e.id === L.id), 'colado no herói não joga a bola');
