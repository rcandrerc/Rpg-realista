// André 2026-12-02 ("só tem geada no mapa ali perto da clareira... eles não estão ficando no lado deles"): todo bot coleta,
// minera, pesca e planta só no lado dele ou em terra livre (acabava a árvore e ia para a próxima, atravessando a divisa).
// E o líder de clã bot sem carrinho ("até eles terem um carrinho, eles deveriam vender tudo... que não for material de
// usar carrinho"): guarda só o material do carrinho e vende o resto; o carrinho sai mesmo com a bolsa cheia.
// Uso: node ferramentas/testes/bot-lado-venda.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, FERRAMENTAS_FAZENDA } from '../../shared/index.js';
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
  const L = x.lugarRecursoAmiga(a, R); ok(L && territorioDe(L.x, L.z) !== 'chama', `Geada na divisa: próximo ${R.no} fica do lado dele (${L && Math.round(L.x)},${L && Math.round(L.z)} ${L && territorioDe(L.x, L.z)})`);
}
for (const t of ['lenha', 'minerar']) { const L = x.lugarColetaAmiga(a, t); ok(!L || territorioDe(L.x, L.z) !== 'chama', `Geada: lugar de ${t} sozinho não é do lado Chama`); }
const q = x.quadradoPlantioAmiga(a, new Set()); ok(!q || territorioDe(q.x, q.z) !== 'chama', 'Geada: planta do lado dele');
// o Dário (Chama) do outro lado: só Chama ou livre
const d = s.amigosIa.find((o) => o.AMIGA.id === 'dario'), D = d.amiga; D.x = 260; D.z = 60;
{ const L = d.lugarRecursoAmiga(D, { coleta: 'lenha', no: 'arvore' }); ok(L && territorioDe(L.x, L.z) !== 'geada', 'Dário na divisa: árvore do lado Chama'); }
// líder sem carrinho: vende tudo menos o material do carrinho
D.prog.carrinho = null; D.prog.mochila.fill(null); D.prog.ouro = 40;
for (const k of ['pedra', 'lenha', 'couro', 'minerio_ferro', 'carne', 'barra_ferro', 'barra_cobre', 'cristal', 'tecido', 'carvao']) guardar(D.prog.mochila, { k, n: 50 });
d.arrumarMochilaAmiga(D);
const CC = { ...FERRAMENTAS_FAZENDA.carrinho.custo }; CC.minerio_ferro = CC.barra_ferro * 3; CC.minerio_cobre = CC.barra_cobre * 3; // e o minério que ele mesmo minera (2026-12-02)
const sobrou = D.prog.mochila.filter(Boolean);
ok(sobrou.every((o) => CC[o.k] && o.n <= CC[o.k]), `líder sem carrinho guarda só o material do carrinho (${sobrou.map((o) => o.k + ':' + o.n).join(' ')})`);
ok(D.prog.ouro > 1000, `e vende o resto (${D.prog.ouro} de ouro)`);
// bolsa cheia: o carrinho sai com o material da mochila mesmo assim
D.prog.mochila.fill(null); for (const [k, n] of Object.entries(CC)) guardar(D.prog.mochila, { k, n });
for (let i = 0; i < D.prog.mochila.length; i++) if (!D.prog.mochila[i]) D.prog.mochila[i] = { k: 'pedra', n: 1 };
ok(s.carrinhoLiderNpc({ bau: [] }, D) && contar(D.prog.mochila, 'carrinho') === 1, 'bolsa cheia: o líder faz o carrinho com o material da mochila');
