// Ferro e cristal só na zona de PvP (André 2026-12-03: "deixar só pedra e cobre na safe... não quero nem 1 spot de ferro na
// safe... ferro e cristal sempre na zona PvP... uma, duas ou no máximo três minas grandes... uns avulsos com respawn muito
// lento e escasso"). shared/dados.js MINAS_PVP. Uso: node ferramentas/testes/minas-pvp.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { MINAS_PVP, naZonaInicial, MINA, ZONA_INICIAL } from '../../shared/dados.js';
import { RECURSOS_CLA } from '../../shared/cla.js';
import { planejarRota } from '../../shared/rota.js';
import { terraEm, ESTRADAS_MUNDO } from '../../shared/mundo.js';
import { zonaFechadaEm, zonaPorId, naZona } from '../../shared/historia.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const M = MAPA_CLAREIRA, s = new Simulacao(M);
const nos = [...s.coletaveis.values()];

ok(ZONA_INICIAL.ligada, 'zona segura ligada');
// 1. nenhum veio de ferro ou cristal na área inicial; pedra e cobre continuam lá
const dentro = nos.filter((n) => (n.tipo === 'ferro' || n.tipo === 'cristal') && naZonaInicial(n.x, n.z));
ok(dentro.length === 0, `nenhum veio de ferro ou cristal na área inicial (${dentro.map((n) => n.mina).join(', ') || 'nenhum'})`);
ok(nos.filter((n) => n.tipo === 'pedra' && naZonaInicial(n.x, n.z)).length > 30 && nos.filter((n) => n.tipo === 'cobre' && naZonaInicial(n.x, n.z)).length > 30, 'pedra e cobre continuam na área inicial');
for (const [id, tipo] of Object.entries(MINAS_PVP.trocar)) {
  const m = MINA.find((z) => z.id === id);
  ok(m && m.tipo === tipo && (naZonaInicial(m.x, m.z) || terraEm(gradeDoMundo(), m.x, m.z)?.id === 'vael') && nos.filter((n) => n.mina === id).every((n) => n.tipo === tipo) && m.nome.includes(tipo), `${id}: virou ${tipo} no mesmo lugar (${m?.nome})`);
}
// 2. as minas grandes (André 2026-12-03 14:11): na Aurora, o continente do fim do jogo; cheias de pedras, chão livre, fora da
//    caça, perto da estrada, com rota desde as vilas da Aurora
for (const g of MINAS_PVP.grandes) {
  const m = MINA.find((z) => z.id === g.id), meus = nos.filter((n) => n.mina === g.id);
  // a da ilha (André 2026-12-05): na Ilha do Meio, numa área que só abre no Nv 60 (zona C2), sem fechar estrada nem a vila
  const ilha = g.id === 'mina_ferro_ilha', terra = ilha ? 'ilha' : 'aurora';
  ok(terraEm(gradeDoMundo(), m.x, m.z)?.id === terra, `${g.nome}: ${ilha ? 'na Ilha do Meio' : 'no Continente de Aurora'}`);
  if (ilha) {
    ok(zonaFechadaEm({ nivel: 59 }, m.x, m.z)?.id === 'C2' && !zonaFechadaEm({ nivel: 60 }, m.x, m.z), `${g.nome}: fechada no Nv 59, aberta no Nv 60`);
    const C2 = zonaPorId('C2');
    ok(ESTRADAS_MUNDO.every((E) => !(E.curva || []).some(([x, z]) => naZona(C2, x, z))), `${g.nome}: a área do Nv 60 não fecha estrada nem trilha`);
    ok(!zonaFechadaEm({ nivel: 50 }, 241, 624), `${g.nome}: a Vila da Maré continua aberta no Nv 50`);
  }
  ok(m && !naZonaInicial(m.x, m.z) && meus.length === g.veios && meus.every((n) => n.tipo === g.tipo && !naZonaInicial(n.x, n.z)), `${g.nome}: ${meus.length} pedras de ${g.tipo} na zona PvP`);
  ok(!M.mata.some((a) => Math.hypot(a.x - m.x, a.z - m.z) < m.r + 1.5) && !M.obstaculos.some((o) => !nos.some((n) => n.x === o.x && n.z === o.z) && Math.hypot(o.x - m.x, o.z - m.z) < m.r + 1), `${g.nome}: sem árvore nem pedra dentro`);
  ok(!M.caca.some((c) => Math.hypot(c.x - m.x, c.z - m.z) < (c.r || 12) + m.r + 20), `${g.nome}: longe dos campos de caça`);
  for (const [nome, x, z] of (ilha ? [['Vila da Maré', 1990, 300], ['Cais Leste da Ilha', 2200, 273]] : [['Aurora', 1917, 863], ['Cais de Aurora', 2350, 470]])) {
    const r = planejarRota(M, { x, z }, { x: m.x, z: m.z }), fim = r.pontos?.at(-1);
    ok(!r.bloqueio && fim && Math.hypot(fim.x - m.x, fim.z - m.z) < 1 && r.metros < Math.hypot(m.x - x, m.z - z) * 2 + 80, `${g.nome}: rota pela estrada desde ${nome} (${Math.round(r.metros)} m)`);
  }
}
ok(MINAS_PVP.grandes.length >= 1 && MINAS_PVP.grandes.length <= 3, 'de 1 a 3 minas grandes');
// 3. avulsos de ferro e cristal (fora das cavernas) voltam devagar; os da área inicial não existem mais
const avulsos = MINA.filter((z) => (z.tipo === 'ferro' || z.tipo === 'cristal') && !z.grande && !z.tunel);
ok(avulsos.length > 0 && avulsos.every((z) => z.volta === (z.tipo === 'ferro' ? MINAS_PVP.voltaFerro : MINAS_PVP.voltaAvulso) && !naZonaInicial(z.x, z.z)), `${avulsos.length} avulsos de ferro/cristal, todos na zona PvP (ferro volta em ${MINAS_PVP.voltaFerro / 60} min, cristal em ${MINAS_PVP.voltaAvulso / 60} min)`);
// ferro escasso em Vael (André 14:13: "3 ou 4 na zona de combate dos lados ali, e acabou"): fora da Aurora, só pontinhos
// pequenos e a Gruta dos Juncos, todos voltando em 1 h, dos dois lados (oeste do Rio Claro e leste do Rio dos Juncos)
{
  const G = gradeDoMundo(), vael = MINA.filter((z) => z.tipo === 'ferro' && terraEm(G, z.x, z.z)?.id === 'vael');
  const soltos = vael.filter((z) => !z.tunel);
  ok(soltos.length >= 3 && soltos.length <= 4 && soltos.every((z) => z.veios <= 3), `Vael: ${soltos.length} pontinhos de ferro (${soltos.map((z) => z.id).join(', ')}), nenhuma mina grande`);
  ok(vael.every((z) => z.volta === MINAS_PVP.voltaFerro), 'todo ferro de Vael volta em 1 h (a gruta também)');
  ok(soltos.some((z) => z.x < 1290) && soltos.some((z) => z.x > 1700), 'pontinhos de ferro dos dois lados da zona de combate (mapa novo: a oeste e a leste do Porto de Vael)');
}
// 4. bot (regra única): pede ferro/cristal e vai à zona PvP, de qualquer lado
const a = s.adicionarJogador('B', 'Bot', undefined, { conta: 1 });
a.criando = false; a.ciente = true;
for (const [nome, x, z] of [['Clareira', -6, 1], ['Juncal', 546, 43]]) for (const k of ['ferro', 'cristal']) {
  Object.assign(a, { x, z });
  const c = s.lugarRecursoAmiga(a, RECURSOS_CLA[k]);
  ok(c && !naZonaInicial(c.x, c.z), `bot no ${nome} pedindo ${k}: vai a (${c && Math.round(c.x)}, ${c && Math.round(c.z)}) na zona PvP`);
}
// 5. o cristal que sai junto do cobre (COLETA.raro) só sai fora da área inicial
{
  const j = s.adicionarJogador('C', 'Cris', undefined, { conta: 2 });
  j.criando = false; j.ciente = true;
  j.prog.mochila[j.prog.mochila.indexOf(null)] = { k: 'picareta', n: 1 };
  const sorte = Math.random; Math.random = () => 0; // todo bônus sai
  const minerar = (no) => {
    Object.assign(j, { x: no.x + no.r + 1, z: no.z, chao: true, trava: 0 }); j.prog.vigor = { v: 999, t: Date.now(), m: 999 };
    const antes = j.prog.mochila.filter((o) => o?.k === 'cristal').reduce((n, o) => n + o.n, 0);
    s.coletar(j.id, { no: no.id });
    for (let t = 0; t < 400 && j.coleta; t++) { Object.assign(j, { x: no.x + no.r + 1, z: no.z, chao: true }); s.passo(0.05); }
    return j.prog.mochila.filter((o) => o?.k === 'cristal').reduce((n, o) => n + o.n, 0) - antes;
  };
  const cobreSafe = nos.find((n) => n.tipo === 'cobre' && n.mina === 'cobre1'), cobrePvp = nos.find((n) => n.tipo === 'cobre' && !naZonaInicial(n.x, n.z) && !n.tunel);
  ok(minerar(cobreSafe) === 0, 'cobre da área inicial não dá cristal de bônus');
  ok(minerar(cobrePvp) > 0, 'cobre da zona PvP ainda dá cristal de bônus');
  Math.random = sorte;
}
// 6. veio de caverna (covil do nível da região): bot abaixo do nível do covil não vai minerar lá dentro (regra-bot.js veioPerigosoBot)
{
  const b = s.adicionarJogador('D', 'Dani', undefined, { conta: 3 });
  b.criando = false; b.ciente = true;
  for (const no of nos.filter((n) => n.tipo === 'ferro' && !n.mina.startsWith('m_cav'))) s.veiosComuns.set(no.id, { n: 0, volta: s.tempo + 9999 });
  Object.assign(b, { x: 680, z: -200 }); b.prog.nivel = 10;
  const c = s.lugarRecursoAmiga(b, RECURSOS_CLA.ferro);
  ok(!c, `Nv 10 sem ferro fora da caverna: não entra na Gruta dos Juncos (${c?.id || 'nenhum'})`);
  b.prog.nivel = 60;
  const c2 = s.lugarRecursoAmiga(b, RECURSOS_CLA.ferro), no2 = c2 && s.coletaveis.get(c2.id);
  ok(no2 && no2.mina.startsWith('m_cav'), `Nv 60: minera na caverna (${no2?.mina})`);
}
// 7. monstro que cai na área inicial não solta cristal (André 2026-12-03: "não dropar cristal do golem"); desde 04/12 nenhum monstro solta (só mina)
{
  const k = s.adicionarJogador('E', 'Edu', undefined, { conta: 4 }); k.criando = false; k.ciente = true; k.prog.nivel = 30;
  const sorte = Math.random; Math.random = () => 0;
  const cristais = () => k.prog.mochila.filter((o) => o?.k === 'cristal').reduce((n, o) => n + o.n, 0);
  const a0 = cristais(); s.soltarDrops({ tipo: 'golem', nivel: 30, x: -6, z: 1 }, k);
  ok(cristais() === a0, 'golem morto na área inicial: sem cristal');
  const a1 = cristais(); s.soltarDrops({ tipo: 'golem', nivel: 30, x: -340, z: 32 }, k);
  ok(cristais() === a1, 'golem morto na zona PvP: também sem cristal (André 2026-12-04: cristal só das minas)');
  Math.random = sorte;
}
// 8. ferro de Vael todo vazio (André 2026-12-09: base nova em Vael, "eles estão dizendo que não encontraram lugar com ferro
//    que eles possam ir, como se estivessem presos no continente"... "eles vão no ponto mais próximo, independente do
//    continente"): o veio com carga mais perto em qualquer terra, com ou sem barquinho (sai no caminho, prepararBarcoAmiga)
{
  const G = gradeDoMundo(), r = s.adicionarJogador('F', 'Rita', undefined, { conta: 5 });
  r.criando = false; r.ciente = true; r.prog.nivel = 80; r.ia ||= {};
  Object.assign(r, { x: 300, z: 300 }); // no meio de Vael (mapa novo 2026-12-23; antes -419,156, onde os recrutas do André estavam em 09/12)
  for (const no of nos) s.veiosComuns.delete(no.id);
  const vael = nos.filter((n) => n.tipo === 'ferro' && terraEm(G, n.x, n.z)?.id === 'vael');
  const c0 = s.lugarRecursoAmiga(r, RECURSOS_CLA.ferro);
  ok(c0 && terraEm(G, c0.x, c0.z)?.id === 'vael', `ferro de Vael mais perto: minera em Vael (${s.coletaveis.get(c0?.id)?.mina})`);
  for (const no of vael) s.veiosComuns.set(no.id, { n: 0, volta: s.tempo + 3600 });
  const c1 = s.lugarRecursoAmiga(r, RECURSOS_CLA.ferro), t1 = c1 && terraEm(G, c1.x, c1.z)?.id;
  ok(c1 && t1 !== 'vael', `Vael sem ferro e sem barquinho: vai à mina mais perto em outra terra (${s.coletaveis.get(c1?.id)?.mina}, ${t1})`);
  // a caminho: sem barquinho, junta o material (ou pega no Baú) antes de ir, não fica parada nem nada
  r.ia.av = { fase: 'ir', c: c1, coleta: 'minerar', noTipo: 'ferro', ate: s.tempo + 900 };
  ok(s.semBarcoAmiga(r, c1), 'o lugar fica em outra terra: precisa do barquinho');
  for (const no of nos) s.veiosComuns.delete(no.id);
}
