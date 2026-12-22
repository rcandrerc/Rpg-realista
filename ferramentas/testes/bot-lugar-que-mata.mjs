// Lugar que mata (ronda de 2026-12-05): a Moana morreu 16 vezes em 35 min no mesmo lugar, do lado leste da Ponte do Rio dos
// Juncos, indo plantar a árvore do dia num quadrado perto da vila da Geada. Renascia no Juncal, voltava para o mesmo
// quadrado e morria de novo; a volta para casa depois de 5 quedas (BOT_MORTES) a levava para a Clareira, e de lá ela voltava.
// Agora todo bot lembra onde caiu na guerra e, sozinho, não escolhe plantar, coletar nem pescar a menos de
// LUGAR_QUE_MATA.raio m de lá por LUGAR_QUE_MATA.dura (shared/regra-bot.js). Morte que não é de guerra não conta.
// Uso: node ferramentas/testes/bot-lugar-que-mata.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, HEROI, PLANTIO } from '../../shared/index.js';
import { LUGAR_QUE_MATA, lugarQueMataBot } from '../../shared/regra-bot.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
let relogio = Date.now(); s.relogioMs = () => relogio;
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null); s.passoBasesNpc(); // as cidades dos clãs já no mapa: a casa dos bots (regra-bot.js CASA_BOT) não muda no meio do teste
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ctxDe = (j) => s.amigosIa.find((x) => x.amiga === j);
const longeDasQuedas = (j, a) => !(j.ia.quedasGuerra || []).some((q) => d(q, a) < LUGAR_QUE_MATA.raio);
// a regra olha o meio do quadrado; a muda fica até PLANTIO.solto m dele em cada eixo e a queda é guardada arredondada a 1 m
const meio = (q) => ({ x: q.i * PLANTIO.quadrado + PLANTIO.quadrado / 2, z: q.k * PLANTIO.quadrado + PLANTIO.quadrado / 2 });
const folga = 2 * Math.hypot(PLANTIO.solto, PLANTIO.solto) + 0.75;
const cair = (j, de, x, z) => { // cai em (x, z): de = golpe da outra raça (guerra) ou null (queda, bicho)
  Object.assign(j, { x, z, y: s.terreno.altura(x, z), morto: false });
  if (de) { j.pvpDe = de.id; j.pvpT = s.tempo; } else j.pvpDe = null;
  s.morrer(j, de);
  for (let i = 0; i < 20 * (HEROI.renascer + 1) && j.morto; i++) s.passo(0.05);
};
const M = s.liderNpc(CLAS_NPC.find((K) => K.id === 'chama5')), G = s.liderNpc(CLAS_NPC.find((K) => K.id === 'geada'));
const cM = ctxDe(M);
ok(M && G && cM, `bots achados (${M?.nome}, Chama; ${G?.nome}, Geada)`);
M.prog.nivel = 58; s.aplicarStatus(M);

// 1. plantar: o quadrado onde caiu na guerra (e tudo a LUGAR_QUE_MATA.raio m dele) sai da lista
const q0 = cM.quadradoPlantioAmiga(M, new Set());
ok(!!q0, `a Moana tem onde plantar (${q0 && Math.round(q0.x) + ',' + Math.round(q0.z)})`);
cair(M, null, q0.x, q0.z);
ok(!(M.ia.quedasGuerra || []).length && d(cM.quadradoPlantioAmiga(M, new Set()), q0) < 1, 'caiu sem ser na guerra (queda, bicho): o lugar continua valendo');
cair(M, G, q0.x, q0.z);
ok((M.ia.quedasGuerra || []).length === 1 && d(M.ia.quedasGuerra[0], q0) < 1.5, 'caiu na guerra: ela lembra onde foi');
const q1 = cM.quadradoPlantioAmiga(M, new Set());
ok(q1 && longeDasQuedas(M, meio(q1)) && d(q1, q0) >= LUGAR_QUE_MATA.raio - folga, `não volta para o mesmo quadrado: o próximo fica a ${q1 && Math.round(d(q1, q0))} m (mínimo ${LUGAR_QUE_MATA.raio})`);

// 2. coletar e pescar sozinho: a mesma regra
for (const tipo of ['lenha', 'pescar']) {
  const a = cM.lugarColetaAmiga(M, tipo); if (!a) { console.log('(sem lugar de', tipo, 'perto da casa dela)'); continue; }
  const L = { x: a.x, z: a.z };
  for (let k = 0; k < 4; k++) { const b = cM.lugarColetaAmiga(M, tipo); if (b && d(b, L) < LUGAR_QUE_MATA.raio) cair(M, G, b.x, b.z); } // cai até a lista mudar
  const b = cM.lugarColetaAmiga(M, tipo);
  ok(!b || longeDasQuedas(M, b), `${tipo}: depois de cair na guerra, escolhe longe de onde caiu (${b ? Math.round(d(b, L)) + ' m do primeiro' : 'nenhum lugar'})`);
}

// 3. passa: depois de LUGAR_QUE_MATA.dura, o lugar volta a valer
relogio += LUGAR_QUE_MATA.dura + 1000;
ok(!lugarQueMataBot(cM, M, q0.x, q0.z) && d(cM.quadradoPlantioAmiga(M, new Set()), q0) < 1, 'depois de 1 h o quadrado volta a valer');

// 4. a regra é a mesma para todo bot: recruta da Geada caindo para a Chama
const r = s.amigosIa.find((x) => x.amiga && x.AMIGA.recruta && s.racaDe(x.amiga) === 'geada') || s.amigosIa.find((x) => x.amiga && x.amiga !== G && s.racaDe(x.amiga) === 'geada');
if (r) {
  const g0 = r.quadradoPlantioAmiga(r.amiga, new Set());
  if (g0) {
    cair(r.amiga, M, g0.x, g0.z);
    const g1 = r.quadradoPlantioAmiga(r.amiga, new Set());
    ok(!g1 || (longeDasQuedas(r.amiga, meio(g1)) && d(g1, g0) >= LUGAR_QUE_MATA.raio - folga), `${r.AMIGA.nome} (Geada) também não volta para onde caiu (${g1 ? Math.round(d(g1, g0)) + ' m' : 'nenhum'})`);
  }
}
// guarda no máximo LUGAR_QUE_MATA.max quedas
for (let k = 0; k < LUGAR_QUE_MATA.max + 3; k++) cair(M, G, q0.x + k * 3, q0.z);
ok(M.ia.quedasGuerra.length === LUGAR_QUE_MATA.max, `guarda só as últimas ${LUGAR_QUE_MATA.max} quedas (${M.ia.quedasGuerra.length})`);
