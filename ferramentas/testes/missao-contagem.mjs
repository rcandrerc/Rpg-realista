// Missão de clã aliado com contagem antes do teleporte (André 2026-12-21: "tá travando muito quando aceito a missão pois o
// teleporte é quase instantâneo... coloque um castime igual recall"). Confere em shared/reputacao.js:
// (1) aceitou: ninguém é levado na hora; sai o aviso "vila"/"comeca" com dur = VOLTA_VILA.canal, o lugar da chegada (x, z)
//     e missao: 1 (o app monta a área de lá durante a contagem, godot-prototipo/destino_previo.gd);
// (2) andar durante a contagem não cancela; no fim o herói e o líder aliado chegam no lugar avisado;
// (3) desistiu no meio: ninguém é levado.
// Uso: node ferramentas/testes/missao-contagem.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, VOLTA_VILA } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

REPUTACAO.tipos = ['cacada']; // o sorteio do dia fixo na Caçada
const s = new Simulacao(MAPA_CLAREIRA);
const F = s.adicionarJogador('F', 'Fogo', undefined, { conta: 700 }); F.criando = false; F.ciente = true;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar?.('F', false);
const dario = s.amigosIa.find((x) => x.AMIGA.id === 'dario'), d = dario.amiga;
const novo = (id, conta) => {
  const P = s.adicionarJogador(id, 'Brasa' + id, undefined, { conta }); P.criando = false; P.ciente = true;
  P.prog.nivel = 20; P.prog.ouro = 90000; P.x = d.x + 3; P.z = d.z;
  return P;
};
let log = [];
const ev0 = s.evento.bind(s); s.evento = (e) => { log.push(e); ev0(e); };
const anda = (seg) => { for (let t = 0; t < seg; t += 0.1) s.passo(0.1); };

// (1) e (2)
const P = novo('P', 701);
const x0 = P.x, z0 = P.z;
log = [];
const r = s.aceitarMissaoRep(P, 'chama');
ok(r === '', `aceitou (${r || 'ok'})`);
const ev = log.find((e) => e.t === 'vila' && e.id === P.id && e.fase === 'comeca');
ok(ev && ev.missao === 1 && ev.dur === VOLTA_VILA.canal && Number.isFinite(ev.x) && Number.isFinite(ev.z), `aviso da contagem com o lugar (${JSON.stringify(ev)})`);
// André 2026-12-24 ("dentro da Casa do Comércio a barrinha não aparece"): o x, z é o destino, e evento com lugar só chega a
// quem está perto dele (server/visao.js); longe da missão o app nunca via a contagem. Vai direto para ele (para)
ok(ev?.para === P.id, `a contagem vai direto para o herói, longe ou perto do destino (para: ${ev?.para})`);
ok(log.some((e) => e.t === 'vila' && e.id === P.id && e.fase === 'comeca' && !e.para && !('x' in e)), 'os de perto dele veem o círculo (aviso sem lugar)');
ok(!log.some((e) => e.t === 'vila' && e.fase === 'chegou'), 'ninguém foi levado na hora');
ok(typeof ev?.nome === 'string' && ev.nome !== '', `a barra do app tem o nome do lugar (${ev?.nome})`); // "Viajando para <lugar>" (André 2026-12-22)
ok(!log.some((e) => e.t === 'aviso' && e.para === P.id && /^Missão aceita/.test(e.texto)), 'sem o aviso grande por cima da barra na hora do aceite');
ok(P.x === x0 && P.z === z0, 'o herói ficou onde estava');
anda(VOLTA_VILA.canal / 2);
P.x += 2; // mexeu durante a contagem: não cancela
ok(!log.some((e) => e.t === 'vila' && e.id === P.id && e.fase === 'cancela'), 'mexer não cancela');
log = [];
anda(VOLTA_VILA.canal / 2 + 0.3);
const che = log.find((e) => e.t === 'vila' && e.id === P.id && e.fase === 'chegou');
ok(che && Math.hypot(che.x - ev.x, che.z - ev.z) < 0.05, `no fim: chegou no lugar avisado (${che ? `${che.x}, ${che.z}` : 'não chegou'})`);
ok(Math.hypot(d.x - ev.x, d.z - ev.z) < 5, `o líder aliado foi junto (a ${Math.hypot(d.x - ev.x, d.z - ev.z).toFixed(1)} m)`);
ok(log.some((e) => e.t === 'aviso' && e.para === P.id && /Todos foram levados/.test(e.texto)), 'aviso de que todos foram levados');

// (3) desistiu no meio da contagem: fica
s.fimMissaoRep(P, false, 'teste');
if (d.time) s.time(d.time.lider, { acao: 'expulsar', com: d.id });
const Q = novo('Q', 702);
Q.x = s.mapa.nascimento.x; Q.z = s.mapa.nascimento.z; // longe dos monstros da caçada (o P e o líder ficaram lá)
if (d.time) s.time(d.time.lider, { acao: 'expulsar', com: d.id });
const qx = Q.x, qz = Q.z;
ok(s.aceitarMissaoRep(Q, 'chama') === '', 'outro aceita');
anda(1);
s.fimMissaoRep(Q, false, 'desistiu');
log = [];
anda(VOLTA_VILA.canal);
ok(!log.some((e) => e.t === 'vila' && e.id === Q.id && e.fase === 'chegou') && Math.hypot(Q.x - qx, Q.z - qz) < 1, `desistiu na contagem: não é levado (andou ${Math.hypot(Q.x - qx, Q.z - qz).toFixed(1)} m)`);
