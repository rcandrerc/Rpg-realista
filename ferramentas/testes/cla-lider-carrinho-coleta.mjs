// O líder de clã bot sem carrinho coleta o material dele com o próprio vigor (André 2026-12-02: "o próprio Dário deveria
// estar coletando material com o vigor dele, os bots dele coletando com o vigor dos bots"). No servidor o Dário estava
// com 157/157 de vigor e sem carrinho: o líder só caçava. Uso: node ferramentas/testes/cla-lider-carrinho-coleta.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, FERRAMENTAS_FAZENDA } from '../../shared/index.js';
import { guardar, contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'chama'), E = s.clasNpc.chama, L = s.liderNpc(C), x = s.amigosIa.find((o) => o.amiga === L);
E.bau = Array(CLA.bauCla).fill(null);
L.prog.carrinho = null; while (contar(L.prog.mochila, 'carrinho')) L.prog.mochila[L.prog.mochila.findIndex((o) => o?.k === 'carrinho')] = null;
L.prog.nivel = 58; L.prog.prof = { ...(L.prog.prof || {}), min: { xp: 1e6 }, lenha: { xp: 1e6 } };
for (const k of ['machado', 'picareta']) if (!contar(L.prog.mochila, k)) guardar(L.prog.mochila, { k, n: 1 });
L.prog.vigor = { v: 150, m: 158, t: Date.now() };
// regra única (André 2026-12-03: "não tínhamos combinado do líder e os recrutas serem o mesmo cérebro?"): o líder se dá a mesma
// ordem de recurso dos recrutas (E.eu, ordensLiderNpc) e roda a mesma coleta (aplicarFuncao: treino, ferramenta, entrega no baú)
s.passeioNpc = () => false; s.ameacaClaNpc = () => false; s.liderNaGuerraNpc = () => false;
const recs = () => s.amigosIa.filter((o) => o.AMIGA.clanpc === C.id);
const ordem = () => { E.ordensT = 0; s.ordensLiderNpc(C, E, L, recs(), false); return E.eu?.fn; };
const f1 = ordem();
ok(f1?.k === 'recurso', `sem carrinho e com vigor: o líder se dá a ordem de recurso (${JSON.stringify(f1)})`);
s.aplicarFuncao(L, x, E.eu, true);
ok(!!L.ia.levar && !L.ia.fazFer, `e roda o caminho do recruta: leva ${L.ia.levar?.nome} para o Baú do Clã (${JSON.stringify(L.ia.levar)})`);
ok(x.vigorLivreAmiga(L) >= 1 && !x.modoLivreAmiga(), `com a ordem usa o vigor até os 20%, como o recruta (${x.vigorLivreAmiga(L).toFixed(1)})`);
// sem a ferramenta: pega no Baú do Clã ou faz, como o recruta (precisaFerRecruta)
{ const sem = L.prog.mochila.map((o) => (o && ['machado', 'picareta'].includes(o.k) ? null : o)), com = L.prog.mochila; L.prog.mochila = sem;
  s.aplicarFuncao(L, x, E.eu, true);
  ok(!!L.ia.fazFer?.k, `sem a ferramenta da ordem: vai pegar no baú ou fazer (${L.ia.fazFer?.k})`);
  L.prog.mochila = com; L.ia.fazFer = null; }
// minério na mochila do líder vai para o baú e a fornalha funde
const cu = FERRAMENTAS_FAZENDA.carrinho.custo;
E.bau = Array(CLA.bauCla).fill(null);
guardar(E.bau, { k: 'lenha', n: 60 }); guardar(E.bau, { k: 'barra_cobre', n: cu.barra_cobre }); guardar(E.bau, { k: 'couro', n: cu.couro });
guardar(L.prog.mochila, { k: 'minerio_ferro', n: cu.barra_ferro * 3 });
s.carrinhoLiderNpc(E, L, C);
ok(contar(L.prog.mochila, 'carrinho') === 1 || !!L.prog.carrinho, `o minério que ele minerou vira barra no baú e o carrinho sai (barras ${contar(E.bau, 'barra_ferro')}, minério na mochila ${contar(L.prog.mochila, 'minerio_ferro')})`);
// no piso dos 20% de vigor: Livre, como o recruta
L.prog.vigor = { v: 10, m: 158, t: Date.now() };
const f2 = ordem();
ok(f2?.k === 'livre', `no piso do vigor: Livre (${JSON.stringify(f2)})`);
// o minério de cobre que os recrutas trazem não vai para a venda antes da fornalha (servidor 2026-12-02: Dário com 0 de cobre)
{
  L.prog.carrinho = null; while (contar(L.prog.mochila, 'carrinho')) L.prog.mochila[L.prog.mochila.findIndex((o) => o?.k === 'carrinho')] = null;
  E.bau = Array(CLA.bauCla).fill(null); guardar(E.bau, { k: 'minerio_cobre', n: 12 });
  s.exigirRecursosNpc(C, E, L, [x]);
  ok(contar(E.bau, 'minerio_cobre') === 12, `minério de cobre do carrinho fica no baú (${contar(E.bau, 'minerio_cobre')}/12)`);
}
