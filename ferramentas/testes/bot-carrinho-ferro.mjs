// Carrinho do líder bot (simulação de 2026-12-02): o carrinho pede barra de ferro, mas a ordem só contava a barra. Os recrutas
// mineravam ferro sem parar (180 minérios no baú), a lenha do carvão nunca era pedida e o carrinho nunca saía. Agora o minério
// do baú conta, o que falta vira lenha, e o líder funde o ferro na hora de fazer o carrinho.
// Uso: node ferramentas/testes/bot-carrinho-ferro.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, FERRAMENTAS_FAZENDA } from '../../shared/index.js';
import { contar, guardar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada3'), E = s.clasNpc[C.id], L = s.liderNpc(C);
L.prog.carrinho = null; L.prog.mochila = L.prog.mochila.map((o) => (o?.k === 'carrinho' ? null : o));
const custo = FERRAMENTAS_FAZENDA.carrinho.custo;
const bau = (itens) => { E.bau = Array(60).fill(null); for (const [k, n] of Object.entries(itens)) guardar(E.bau, { k, n }); };
bau({ minerio_ferro: 180, barra_cobre: custo.barra_cobre, couro: custo.couro });
let f = s.faltaCarroNpc(C, E, L);
ok(!f.ferro, `com 180 minérios no baú, não pede mais ferro (${JSON.stringify(f)})`);
ok(f.lenha > 0, `pede a lenha do carrinho e do carvão (${JSON.stringify(f)})`);
bau({ barra_cobre: custo.barra_cobre, couro: custo.couro });
f = s.faltaCarroNpc(C, E, L);
ok(f.ferro > 0, `sem minério nem barra, pede ferro (${JSON.stringify(f)})`);
bau({ minerio_ferro: 180, lenha: 400, barra_cobre: custo.barra_cobre, couro: custo.couro });
ok(s.carrinhoLiderNpc(E, L, C), 'com minério e lenha, o líder funde o ferro e faz o carrinho');
ok(contar(L.prog.mochila, 'carrinho') > 0, 'o carrinho está na mochila do líder');
