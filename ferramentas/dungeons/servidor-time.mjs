// Servidor de TESTE (nunca na Oracle) para andar as 6 dungeons no app de verdade com o time (André 2026-12-14, "testei
// todas, nenhuma deu certo"). Diferente do servidor-foto.mjs: lá dentro a posição do app passa pela conta de verdade do
// servidor (prenderJogadorNaDungeon, orçamento); só fora de dungeon o app pode teleportar. Atalhos só deste servidor:
// o herói entra Nv 60 com clã e 2 recrutas no time; { acao: 'usar_passe', dg } leva o herói à frente do selo daquela
// dungeon e usa o passe; monstros da corrida caem sozinhos uns segundos depois de nascer; o herói não cai.
// Uso: ROBO_TESTE=x DADOS=/tmp/dados PORT=2567 node ferramentas/dungeons/servidor-time.mjs
import { Simulacao } from '../../shared/simulacao.js';
import { DUNGEONS } from '../../shared/dados.js';

const add = Simulacao.prototype.adicionarJogador;
Simulacao.prototype.adicionarJogador = function (...a) {
  const j = add.apply(this, a);
  if (j && !j.bot) {
    j.prog.nivel = 60;
    const M = j.prog.mochila;
    for (const G of DUNGEONS) { let i = M.findIndex((o) => o?.k === G.passe.k); if (i < 0) i = M.indexOf(null); if (i >= 0) M[i] = { k: G.passe.k, n: 9 }; }
    this.aplicarStatus?.(j);
    j.testeDg = true;
  }
  return j;
};
// o time: clã + 2 recrutas (como ferramentas/testes/dungeon-andar.mjs), montado quando o herói já está no mundo
Simulacao.prototype.montarTimeTeste = function (j) {
  j.testeTime = true;
  const x0 = j.x, z0 = j.z, rr = this.mapa.npcs.find((n) => n.funcao === 'recrutador');
  j.prog.ouro = 500000; j.x = rr.x + 1; j.z = rr.z;
  if (!j.prog.cla) this.cla(j.id, { acao: 'fundar', nome: 'Teste' });
  if (j.prog.cla) j.prog.cla.nv = 6;
  while (this.recrutasNoMundo(j).length < 2) { const n = this.recrutasNoMundo(j).length; this.cla(j.id, { acao: 'recrutar', tier: 'veterano' }); if (this.recrutasNoMundo(j).length === n) break; }
  j.x = x0; j.z = z0;
  for (const r of this.recrutasNoMundo(j)) { r.amiga.x = j.x + 1; r.amiga.z = j.z; this.time(j.id, { acao: 'convidar', com: r.amiga.id }); }
  console.log('teste: time', (j.time?.membros || []).join(', '));
};
const item = Simulacao.prototype.item;
Simulacao.prototype.item = function (id, m) {
  const j = this.jogadores.get(id);
  if (j?.testeDg && m?.acao === 'usar_passe' && m.dg) {
    if (!j.testeTime) this.montarTimeTeste(j);
    for (const C of [...(this.corridas?.values() || [])]) if (C.membros.has(j.id)) this.fimCorrida(C); // cada dungeon numa corrida nova
    const G = DUNGEONS.find((g) => g.id === m.dg);
    const a = G.T.amostras.reduce((b, c) => (Math.abs(c.s - (G.porta - 2)) < Math.abs(b.s - (G.porta - 2)) ? c : b));
    Object.assign(j, { x: a.x, y: a.y, z: a.z, vy: 0, cliente: null, orcT: null });
    for (const r of this.recrutasNoMundo(j)) Object.assign(r.amiga, { x: a.x + 0.5, y: a.y, z: a.z, morto: false, vida: r.amiga.vidaMax });
    j.caverna = null;
    const r = item.call(this, id, { acao: 'usar_passe' });
    console.log(`teste: passe ${m.dg} corrida ${j.corrida} time ${[...(this.corridas?.get(j.corrida)?.membros || [])].length}`);
    return r;
  }
  return item.call(this, id, m);
};
const pos = Simulacao.prototype.posicaoCliente;
Simulacao.prototype.posicaoCliente = function (id, p) {
  const j = this.jogadores.get(id);
  // fora de dungeon (indo de uma para outra) o app pode pular; lá dentro vale a conta de verdade
  if (j?.testeDg && !j.corrida && (j.levadoT ?? -9) < this.tempo - 2 && p && Number.isFinite(p.x) && !j.morto) { j.x = p.x; j.y = p.y; j.z = p.z; j.vivoT = this.tempo; return true; }
  const r = pos.call(this, id, p);
  if (j?.testeDg && j.corrida && r === false) console.log(`teste: posição recusada x ${p?.x?.toFixed?.(1)} z ${p?.z?.toFixed?.(1)} (servidor ${j.x.toFixed(1)} ${j.z.toFixed(1)})`);
  return r;
};
const ferir = Simulacao.prototype.ferir;
Simulacao.prototype.ferir = function (alvo, n, de, h) {
  if (alvo?.testeDg) n = Math.min(n, 1);
  if (alvo?.amiga && alvo.vida - n < 10) n = 0; // recruta também fica de pé (o teste olha onde ele pisa)
  return ferir.call(this, alvo, n, de, h);
};
const passo = Simulacao.prototype.passoCorridas;
Simulacao.prototype.passoCorridas = function (dt) {
  passo.call(this, dt);
  for (const C of this.corridas?.values() || []) {
    const j = this.jogadores.get(C.lider); if (!j) continue;
    for (const e of [...C.mobs]) {
      if (e.nasceuT == null && Math.hypot(e.x - j.x, e.z - j.z) < 12) e.nasceuT = this.tempo;
      if (e.nasceuT == null) continue;
      if (!e.morto && this.tempo - e.nasceuT > (e === C.chefe ? 6 : 3) && this.tempo >= (e.golpeT || 0)) { e.golpeT = this.tempo + 0.5; this.ferir(e, Math.ceil(e.vidaMax * 0.34), j); }
    }
  }
};
const evento = Simulacao.prototype.evento;
Simulacao.prototype.evento = function (e) {
  if (e?.t === 'vila' && e.fase === 'chegou') { const j = this.jogadores.get(e.id); if (j?.testeDg) { j.levadoT = this.tempo; if (j.corrida && !e.dg) console.log(`teste: servidor puxou o herói de volta (${e.x0} ${e.z0} -> ${e.x} ${e.z})`); } }
  return evento.call(this, e);
};
await import('../../server/index.js');
