// Escolta (missão do dia de clã aliado): o líder bot faz os packs mesmo que a rotina dele tenha tirado o material da mochila
// ou gastado o vigor antes de chegar no mercador (André 2026-12-06: "o bicho tá parado, não crafta pack nenhum, o tempo já
// tá correndo"). O clã banca cada pack na hora (shared/caravana.js bancarPackMissaoNpc).
// Uso: node ferramentas/testes/escolta-material.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, CLA, CAVERNA, DUNGEON_MONTANHA, CACA } from '../../shared/index.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
import { pontoDoTunel } from '../../shared/caverna.js';
import { contar, progressoValido } from '../../shared/progresso.js';
import { territorioDe } from '../../shared/base.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const novo = (id, nv, conta) => { const j = s.adicionarJogador(id, 'Herói ' + id, undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = nv; j.vida = j.vidaMax = 1e9; for (const x of s.amigosIa) x.amigaEntrar?.(id, false); return j; };
novo('Z', 1, 699); // alguém no mundo: os bots nascem quando o primeiro jogador entra
const C = CLAS_NPC.find((K) => K.id === 'chama'), ctxL = s.amigosIa.find((y) => y.AMIGA.id === C.lider), L = ctxL.amiga;
REPUTACAO.tipos = ['escolta'];
const E = s.clasNpc.chama;
for (const caso of ['sem material', 'sem vigor']) {
  if (L.time) s.time(L.time.lider, { acao: 'expulsar', com: L.id });
  E.car = null; E.carT = s.tempo + 1e6;
  const j = novo('E' + caso.length, 40, 800 + caso.length); j.x = L.x + 3; j.z = L.z; j.y = s.terreno.altura(j.x, j.z);
  ok(!s.aceitarMissaoRep(j, 'chama') && E.car?.missao === 1, `${caso}: aceitou e a caravana saiu`);
  // a rotina do líder tirou o material da mochila / gastou o vigor antes de ele fazer o primeiro pack
  if (caso === 'sem material') L.prog.mochila = L.prog.mochila.map((o) => (o && ['lenha', 'pedra', 'minerio_cobre', 'minerio_ferro', 'couro', 'tecido', 'peixe', 'carne'].includes(o.k) ? null : o));
  else L.prog.vigor = { v: 0, t: Date.now(), m: 1000 };
  let feitos = 0;
  for (let t = 0; t < 20 * 300 && j.prog.repA && !feitos; t++) { s.passo(0.05); j.x = L.x + 3; j.z = L.z; feitos = Math.max(feitos, E.car?.feitos | 0); }
  ok(feitos > 0, `${caso}: o líder fez pack (${feitos}) em vez de ficar parado`);
  if (j.prog.repA) s.aliados(j.id, { acao: 'desistir' });
}
