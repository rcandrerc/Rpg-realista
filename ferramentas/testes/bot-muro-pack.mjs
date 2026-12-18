// Recrutas do clã pegando pack dentro da base com muro (André 2026-12-02: "meus recrutas estão tentando entrar no meu clã e não
// conseguem para pegar os packs que eu pedi... esse muro"): com o carrinho fora, a mais de 30 m, o recruta ia pela rota das
// estradas (uma volta enorme em torno da base, montado) e, com o pack nas costas, empacava no canto de dentro do muro.
// Agora entra e sai pelo portão. Uso: node ferramentas/testes/bot-muro-pack.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); a.prog.cla.nv = 5; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a); B.muro = 1; s.refazerBases(); if (s.terreno) s.refazerSolidosLotes();
const D = s.basesDesenho[B.k], h = D.centro / 2;
const x = s.amigosIa.find((y) => y.AMIGA.id === 'dario') || s.amigosIa[0];
for (const y of s.amigosIa) y.amigaEntrar?.('A', true); s.passo(0.05);
const d = x.amiga; d.amigosDe = { 1: 1 };
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const cases = [[B.x - h + 3, B.z - h + 3], [B.x + h - 3, B.z - h + 2], [B.x - 6, B.z], [B.x + 5, B.z + 4]];
for (const [px, pz] of cases) {
  // André fora, na frente do portão; carrinho ali
  Object.assign(a, { x: px + 2, z: pz + 2, y: s.terreno.altura(px + 2, pz + 2), morto: false });
  a.prog.carrinho = { lv: 2, comb: 50, vida: 2500, quebrado: false, packs: [], chao: { x: B.x + 6, z: B.z + h + 9, ry: 0 } };
  Object.assign(d, { x: B.x - 2, z: B.z + h + 7, y: s.terreno.altura(B.x - 2, B.z + h + 7), montado: null });
  s.ganharRep(a, 'chama', 2000); // líder de outro clã no time: reputação com o clã dele (André 2026-12-04, shared/reputacao.js)
  if (!d.time) x.entrarTimeAmiga(d, a);
  s.packsChao = [];
  s.packNoChao({ k: 'lenha', ox: 0, oz: 0, mo: 'm_lenha', ra: 'chama' }, px, pz);
  s.tempo += 5; s.teleportes = 0;
  s.ordemPackTime('A', { de: 'palete', pra: 'carrinho', para: d.id });
  let t = 0; const ini = d.ia.packOrdem;
  for (; t < 120 * 20 && a.prog.carrinho.packs.length < 1; t++) { s.passo(0.05); if (process.env.DBG && t % 20 === 0) console.log(t/20, (d.x-B.x).toFixed(1), (d.z-B.z).toFixed(1), JSON.stringify(d.ia.portao?.map(p=>[+(p.x-B.x).toFixed(1),+(p.z-B.z).toFixed(1)])), JSON.stringify(d.ia.mira && [+(d.ia.mira.x-B.x).toFixed(1), +(d.ia.mira.z-B.z).toFixed(1)]), !!d.prog.pack, d.montado, d.veiculo, d.ia.fase); }
  ok(!!ini && a.prog.carrinho.packs.length === 1 && t / 20 < 60 && (s.teleportes | 0) <= 4, `pack a ${Math.round(px - B.x)},${Math.round(pz - B.z)} do meio da base: entrou, pegou e pôs no carrinho fora em ${Math.round(t / 20)} s (${s.teleportes | 0} pulos curtos)`);
  s.ordemPackTime('A', { de: 'parar', pra: '', para: '*' });
}
