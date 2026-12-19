// Recruta/bot com ordem de lenha ficava 20+ min num bosque só de mudas (André 2026-12-01): árvore plantada que ainda não
// dá para cortar conta como sem carga; quem procura árvore pula as mudas e vai para uma adulta (ou nativa) em outro lugar.
// Uso: node ferramentas/testes/lenha-mudas.mjs
import { Simulacao, MAPA_CLAREIRA, ARVORES_PLANTIO } from '../../shared/index.js';
import { RECURSOS_CLA } from '../../shared/cla.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true;
// um bosque de mudas bem longe de tudo, com o herói no meio
const X = 900, Z = 900; a.x = X; a.z = Z;
const ids = [];
for (let i = 0; i < 8; i++) { const id = 'p9' + i; s.botarPlantada({ id, s: 'betula', x: X + i, z: Z, ry: 0, sc: 1, dono: 99, quando: s.agoraMs() }); ids.push(id); }
const muda = s.coletaveis.get(ids[0]);
ok(s.cargas(a, muda) === 0, 'muda: sem carga para cortar');
const P = s.plantadas.get(ids[1]); P.quando -= ARVORES_PLANTIO.betula.h * 3600e3 + 1000;
ok(s.cargas(a, s.coletaveis.get(ids[1])) > 0, 'adulta: tem carga');
const R = RECURSOS_CLA.lenha;
const c = s.lugarRecursoAmiga(a, R);
ok(c && c.id === ids[1], `lugar de lenha: a adulta, não a muda mais perto (${c?.id})`);
// sem nenhuma adulta: vai a outra árvore (nativa), nunca a uma muda
P.quando = s.agoraMs();
const c2 = s.lugarRecursoAmiga(a, R);
ok(!c2 || !ids.includes(c2.id), `só mudas por perto: nunca vai a uma muda (2026-12-19: sem árvore permanente, pode não ter nenhuma; ${c2?.id})`);
s.coletar(a.id, { no: ids[0] });
