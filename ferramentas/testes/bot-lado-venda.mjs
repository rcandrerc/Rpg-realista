// Lado: era "só no lado dele" (André 2026-12-02 de manhã); trocado à tarde (remoção aprovada, André 2026-12-02: "Eles podem
// farmar em qualquer lado, a qualquer momento, qualquer bot, qualquer líder"): na divisa, o bot pega o recurso mais perto,
// de qualquer lado.
// E o líder de clã bot sem carrinho ("até eles terem um carrinho, eles deveriam vender tudo... que não for material de
// usar carrinho"): guarda só o material do carrinho e vende o resto; o carrinho sai mesmo com a bolsa cheia.
// Uso: node ferramentas/testes/bot-lado-venda.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, FERRAMENTAS_FAZENDA } from '../../shared/index.js';
import './_com-mata.mjs'; // 2026-12-19: as nativas saíram do jogo (só plantadas); a rotina de lenha segue testada com árvore no mapa
import { sortearRecruta } from '../../shared/cla.js';
import { territorioDe } from '../../shared/base.js';
import { guardar, contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((o) => o.id === 'geada');
const m = sortearRecruta(Math.random, CLA.tiers[0], 10, Date.now()); m.fn = { k: 'grind' }; s.clasNpc.geada.m.push(m); s.criarRecrutaNpc(C, m, true);
const x = s.amigosIa.find((o) => o.amiga && o.AMIGA.clanpc === 'geada'), a = x.amiga;
a.x = 285; a.z = 190; // na divisa, como o recruta que veio cortando árvore em direção à Clareira
for (const R of [{ coleta: 'lenha', no: 'arvore' }, { coleta: 'minerar', no: 'pedra' }, { coleta: 'minerar', no: 'cobre' }]) {
  const L = x.lugarRecursoAmiga(a, R); ok(L, `Geada na divisa: acha ${R.no} de qualquer lado (${L && Math.round(L.x)},${L && Math.round(L.z)} ${L && territorioDe(L.x, L.z)})`);
}
{ const L = x.lugarRecursoAmiga(a, { coleta: 'lenha', no: 'arvore' }); ok(L && territorioDe(L.x, L.z) === 'chama', `Geada na divisa: a árvore mais perto do lado Chama também vale`); }
const d = s.amigosIa.find((o) => o.AMIGA.id === 'dario'), D = d.amiga; D.x = 260; D.z = 60;
// líder sem carrinho: vende tudo menos o material do carrinho
D.prog.carrinho = null; D.prog.mochila.fill(null); D.prog.ouro = 40;
for (const k of ['pedra', 'lenha', 'couro', 'minerio_ferro', 'carne', 'barra_ferro', 'barra_cobre', 'cristal', 'tecido', 'carvao']) guardar(D.prog.mochila, { k, n: 50 });
d.arrumarMochilaAmiga(D);
const CC = { ...FERRAMENTAS_FAZENDA.carrinho.custo }; CC.minerio_ferro = CC.barra_ferro * 3; CC.minerio_cobre = CC.barra_cobre * 3; // e o minério que ele mesmo minera (2026-12-02)
// e o material do próximo nível do clã que ele mesmo coleta (simulação 2026-12-03, clã Nv 1 sem recruta)
for (const [k, n] of Object.entries(CLA.niveis[(s.clasNpc.chama.nv || 1) + 1]?.mat || {})) { CC[k] = Math.max(CC[k] || 0, n); if (k === 'barra_ferro') CC.minerio_ferro = Math.max(CC.minerio_ferro, n * 3); }
const sobrou = D.prog.mochila.filter(Boolean);
ok(sobrou.every((o) => CC[o.k] && o.n <= CC[o.k]), `líder sem carrinho guarda só o material do carrinho (${sobrou.map((o) => o.k + ':' + o.n).join(' ')})`);
ok(D.prog.ouro > 1000, `e vende o resto (${D.prog.ouro} de ouro)`);
// bolsa cheia: o carrinho sai com o material da mochila mesmo assim
D.prog.mochila.fill(null); for (const [k, n] of Object.entries(CC)) guardar(D.prog.mochila, { k, n });
for (let i = 0; i < D.prog.mochila.length; i++) if (!D.prog.mochila[i]) D.prog.mochila[i] = { k: 'pedra', n: 1 };
ok(s.carrinhoLiderNpc({ bau: [] }, D) && contar(D.prog.mochila, 'carrinho') === 1, 'bolsa cheia: o líder faz o carrinho com o material da mochila');
