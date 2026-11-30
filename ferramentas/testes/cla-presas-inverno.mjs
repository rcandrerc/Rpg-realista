// Quarto clã da Geada (André 2026-11-30): Presas do Inverno, líder Ulric, já nasce no clã Nv 4 com 4 recrutas Nv 60-70 e
// peças reais Épicas. Só na primeira vez (sem save); com save, vale o save (nada é sorteado de novo).
// Uso: node ferramentas/testes/cla-presas-inverno.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, RIVAIS } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const C = CLAS_NPC.find((c) => c.id === 'geada4');
ok(C && C.raca === 'geada' && C.lider === 'ulric' && C.n === 'Presas do Inverno', 'clã Presas do Inverno, Geada, líder Ulric');
ok(RIVAIS.some((d) => d.id === 'ulric' && d.nivelInicial === 68 && d.justa.raridade === 2), 'Ulric nasce Nv 68 com peças Épicas');
ok(new Set(CLAS_NPC.map((c) => c.id)).size === CLAS_NPC.length, 'sem id de clã repetido');

const s = new Simulacao(MAPA_CLAREIRA);
let salvo = null; s.aoClasNpc = (e) => { salvo = JSON.parse(JSON.stringify(e)); };
s.carregarClasNpc(null);
const E = s.clasNpc.geada4;
ok(E.nv === 4 && E.m.length === 4, `clã Nv 4 com 4 recrutas (Nv ${E.nv}, ${E.m.length})`);
ok(E.m.every((m) => m.nv >= 60 && m.nv <= 70 && m.nv0 === m.nv && m.r === 2 && m.fn), 'recrutas Nv 60-70, Épico e com função: ' + E.m.map((m) => m.nv).join(', '));
ok(salvo?.geada4?.m?.length === 4, 'o clã novo já vai para o save');
for (const id of ['geada', 'geada2', 'geada3', 'chama']) ok(s.clasNpc[id].m.length === 0, `${id} continua como antes (sem save: sem recruta sorteado)`);

// os recrutas entram no mundo no nível certo e com as peças Épicas
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false;
const rec = s.amigosIa.filter((x) => x.AMIGA.clanpc === 'geada4');
ok(rec.length === 4, '4 recrutas no mundo');
for (const x of rec) x.amigaEntrar('P', false);
ok(rec.every((x) => x.amiga && x.amiga.prog.nivel === E.m.find((m) => m.id === x.AMIGA.id).nv), 'cada recruta no nível sorteado');
ok(rec.every((x) => x.amiga.prog.equip.corpo?.r === 2 && x.amiga.prog.equip.espada?.r === 2), 'peças reais Épicas');
const u = s.amigosIa.find((x) => x.AMIGA.id === 'ulric'); u.amigaEntrar('P', false);
ok(u.amiga.prog.nivel === 68 && u.amiga.prog.equip.corpo?.r === 2 && u.AMIGA.raca === 'geada', 'Ulric Nv 68, Épico, Geada');

// religar com o save: os mesmos recrutas, nada sorteado de novo
const s2 = new Simulacao(MAPA_CLAREIRA);
s2.carregarClasNpc(salvo);
ok(s2.clasNpc.geada4.nv === 4 && s2.clasNpc.geada4.m.map((m) => m.id).join() === E.m.map((m) => m.id).join() && s2.clasNpc.geada4.m.every((m) => m.r === 2), 'religando: mesmos recrutas e mesmo Nv');
// depois do reset (save com o clã Nv 1 e vazio) ele não nasce de novo
const s3 = new Simulacao(MAPA_CLAREIRA);
s3.carregarClasNpc({ ...salvo, geada4: { ...salvo.geada4, nv: 1, m: [] } });
ok(s3.clasNpc.geada4.nv === 1 && s3.clasNpc.geada4.m.length === 0, 'com save zerado (reset) não renasce pronto');
