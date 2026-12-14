// Contador de monstros da dungeon (André 2026-12-14: "senão a gente passa direto correndo e mata o boss só... 70%, 80%"):
// o chefe só nasce depois que o time mata CORRIDA.chefeMin dos monstros das ondas. Confere: correr direto até o salão do
// chefe não acorda ele (e avisa quantos faltam); o contador chega no app na entrada e a cada morte; os ajudantes do chefe
// não contam; com o bastante, o chefe nasce. Uso: node ferramentas/testes/dungeon-chefe-contador.mjs
import { Simulacao, MAPA_CLAREIRA, CAVERNA, CORRIDA, GRADE_MONTANHA_DG, DUNGEON_MONTANHA } from '../../shared/index.js';
import { pontoDoTunel } from '../../shared/caverna.js';
import { noDungeon } from '../../shared/dungeon.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), D = GRADE_MONTANHA_DG;
const a = s.adicionarJogador('A', 'Ana', null, { conta: 1 });
a.vida = a.vidaMax = 1e9; a.prog.nivel = 22;
const p = pontoDoTunel(CAVERNA.porta - 1); Object.assign(a, { x: p.x, z: p.z, y: p.y });
const no = (j, i, d = 0) => { const n = D.nos[i], c = noDungeon(D, n.x + d, n.z); Object.assign(j, { x: n.x + d, z: n.z, y: c.y, chao: true }); };
const vistos = []; { const ev = s.evento.bind(s); s.evento = (e) => { vistos.push(e); return ev(e); }; } // tudo que foi para o app
const passo = (n) => { for (let t = 0; t < n; t++) s.passo(0.05); };
ok(CORRIDA.chefeMin >= 0.7 && CORRIDA.chefeMin <= 0.8, `o chefe pede ${Math.round(CORRIDA.chefeMin * 100)}% dos monstros (André: 70%, 80%)`);
a.prog.mochila[a.prog.mochila.indexOf(null)] = { k: 'passe_caverna', n: 1 };
s.eventos = [];
s.item('A', { acao: 'usar_passe' });
const C = s.corridaDe(a);
ok(!!C, 'entrou na corrida');
const tot = s.totalMobsCorrida(C), min = s.minMobsCorrida(C);
ok(tot > 0 && min === Math.ceil(tot * CORRIDA.chefeMin), `plano da corrida: ${tot} monstros, o chefe nasce com ${min}`);
const conta0 = s.eventos.find((e) => e.t === 'dg_conta' && e.para === 'A');
ok(conta0 && conta0.m === 0 && conta0.tot === tot && conta0.min === min, 'o contador aparece no app já na entrada');
// corre direto para o salão do chefe
const CH = DUNGEON_MONTANHA.corrida.ondas.find((w) => w.chefe).no;
passo(200); vistos.length = 0;
no(a, CH); passo(20);
ok(!C.chefe, 'correu direto até o salão do chefe: ele não nasce');
ok(vistos.some((e) => e.t === 'aviso' && e.para === 'A' && /só aparece com \d+ monstros mortos\. Faltam \d+/.test(e.texto)), 'e o aviso diz quantos faltam');
// volta e limpa as ondas, salão por salão (com os reforços), até o bastante
let ultimo = null;
for (const w of C.ondas.filter((o) => !o.chefe)) {
  if (s.chefeLiberado(C)) break;
  no(a, w.no); passo(6);
  for (let k = 0; k < 20 && C.mobs.size; k++) { for (const e of [...C.mobs]) s.ferir(e, 1e9, a); passo(8); }
  ultimo = vistos.filter((e) => e.t === 'dg_conta' && e.para === 'A').pop() || ultimo;
}
ok(s.chefeLiberado(C) && (C.mortos | 0) >= min, `limpou ${C.mortos} de ${tot}: o chefe está liberado`);
ok(ultimo && ultimo.m === C.mortos, `o contador do app acompanhou as mortes (${ultimo?.m})`);
no(a, CH); passo(20);
ok(!!C.chefe, 'com o bastante, o chefe nasce no salão dele');
// os ajudantes que o chefe chama não contam
const m0 = C.mortos;
const ajud = s.criarMobCorrida(C, 'lobo', 20, { x: a.x + 2, z: a.z, y: a.y });
if (ajud) { s.ferir(ajud, 1e9, a); passo(2); }
ok(C.mortos === m0, 'ajudante do chefe não entra no contador');
s.ferir(C.chefe, 1e12, a); passo(4);
ok(C.tFim != null, 'venceu o chefe');
console.log(process.exitCode ? 'DUNGEON_CHEFE_CONTADOR FALHOU' : 'DUNGEON_CHEFE_CONTADOR ok');
