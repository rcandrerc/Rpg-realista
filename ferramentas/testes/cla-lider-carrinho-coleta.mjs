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
const m = x.materialCarroLiderAmiga(L);
ok(m && ['lenha', 'minerar'].includes(m.ativ), `sem carrinho e com vigor: o líder vai buscar material (${m ? m.ativ + ' ' + [...m.so] : 'nada'})`);
const c = m && x.lugarColetaAmiga(L, m.ativ, m.so), no = c && s.coletaveis.get(c.id);
ok(!!c && m.so.has(no?.tipo), `acha o nó certo (${no?.tipo || 'nenhum'})`);
ok(x.vigorLivreAmiga(L) >= 1, `com o vigor cheio tem vigor livre para coletar (${x.vigorLivreAmiga(L).toFixed(1)})`);
// com todo o material no baú (barras pelo minério), não busca mais
const cu = FERRAMENTAS_FAZENDA.carrinho.custo;
guardar(E.bau, { k: 'lenha', n: cu.lenha }); guardar(E.bau, { k: 'minerio_ferro', n: cu.barra_ferro * 3 }); guardar(E.bau, { k: 'barra_cobre', n: cu.barra_cobre });
ok(!x.materialCarroLiderAmiga(L), 'com o material completo (minério conta 3 para 1), não busca mais');
// minério na mochila do líder vai para o baú e a fornalha funde
E.bau = Array(CLA.bauCla).fill(null);
guardar(E.bau, { k: 'lenha', n: 60 }); guardar(E.bau, { k: 'barra_cobre', n: cu.barra_cobre }); guardar(E.bau, { k: 'couro', n: cu.couro });
guardar(L.prog.mochila, { k: 'minerio_ferro', n: cu.barra_ferro * 3 });
s.carrinhoLiderNpc(E, L, C);
ok(contar(L.prog.mochila, 'carrinho') === 1 || !!L.prog.carrinho, `o minério que ele minerou vira barra no baú e o carrinho sai (barras ${contar(E.bau, 'barra_ferro')}, minério na mochila ${contar(L.prog.mochila, 'minerio_ferro')})`);
// com carrinho: não busca
ok(!x.materialCarroLiderAmiga(L), 'com carrinho, nada');
// sem vigor livre (no piso dos 20%): não vai
L.prog.carrinho = null; L.prog.mochila[L.prog.mochila.findIndex((o) => o?.k === 'carrinho')] = null; E.bau = Array(CLA.bauCla).fill(null);
L.prog.vigor = { v: 10, m: 158, t: Date.now() };
ok(!(x.vigorLivreAmiga(L) >= 1), `no piso do vigor ele não sai para coletar (livre ${x.vigorLivreAmiga(L).toFixed(1)})`);
// o minério de cobre que os recrutas trazem não vai para a venda antes da fornalha (servidor 2026-12-02: Dário com 0 de cobre)
{
  L.prog.carrinho = null; while (contar(L.prog.mochila, 'carrinho')) L.prog.mochila[L.prog.mochila.findIndex((o) => o?.k === 'carrinho')] = null;
  E.bau = Array(CLA.bauCla).fill(null); guardar(E.bau, { k: 'minerio_cobre', n: 12 });
  s.exigirRecursosNpc(C, E, L, [x]);
  ok(contar(E.bau, 'minerio_cobre') === 12, `minério de cobre do carrinho fica no baú (${contar(E.bau, 'minerio_cobre')}/12)`);
}
// sem machado nem picareta (servidor 2026-12-03, depois do reset: os 12 líderes sem ferramenta e a lenha do carrinho 0/30 em
// todos): pega no Baú do Clã ou faz com galho e pedra do chão, como o recruta. Nada de graça
{
  L.prog.carrinho = null; while (contar(L.prog.mochila, 'carrinho')) L.prog.mochila[L.prog.mochila.findIndex((o) => o?.k === 'carrinho')] = null;
  for (const k of ['machado', 'picareta']) while (contar(L.prog.mochila, k)) L.prog.mochila[L.prog.mochila.findIndex((o) => o?.k === k)] = null;
  E.bau = Array(CLA.bauCla).fill(null); L.prog.vigor = { v: 150, m: 158, t: Date.now() };
  const f = x.materialCarroLiderAmiga(L);
  ok(f?.fazFer === 'machado', `sem ferramenta: vai buscar ou fazer o machado primeiro (${JSON.stringify(f)})`);
  // no Baú do Clã tem um machado: pega lá (não ganha um novo)
  guardar(E.bau, { k: 'machado', n: 1 }); L.ia.fazFer = { k: 'machado', lider: true };
  const P = s.lugarBauCla(s.claDoLiderNpc(x)); if (P) { L.x = P.x; L.z = P.z; }
  for (let i = 0; i < 200 && !contar(L.prog.mochila, 'machado'); i++) s.ferramentaRecruta(x, L, 0.1);
  ok(contar(L.prog.mochila, 'machado') === 1 && contar(E.bau, 'machado') === 0, `pegou o machado do Baú do Clã (mochila ${contar(L.prog.mochila, 'machado')}, baú ${contar(E.bau, 'machado')})`);
  const g = x.materialCarroLiderAmiga(L);
  ok(g?.ativ === 'lenha', `com o machado, vai cortar a lenha do carrinho (${JSON.stringify(g && { ativ: g.ativ, fazFer: g.fazFer })})`);
  // sem nada no baú e com o material na mochila: fabrica (a receita do jogador, gasta o material)
  while (contar(L.prog.mochila, 'machado')) L.prog.mochila[L.prog.mochila.findIndex((o) => o?.k === 'machado')] = null;
  const cm = FERRAMENTAS_FAZENDA.machado.custo; for (const [k, n] of Object.entries(cm)) guardar(L.prog.mochila, { k, n });
  L.ia.fazFer = { k: 'machado', lider: true, semBau: true }; L.fabrica = null;
  for (let i = 0; i < 400 && !contar(L.prog.mochila, 'machado'); i++) { s.ferramentaRecruta(x, L, 0.1); s.passo?.(0.1); }
  ok(contar(L.prog.mochila, 'machado') === 1 && contar(L.prog.mochila, 'pedra') === 0, `fez o machado com o material dele (machado ${contar(L.prog.mochila, 'machado')}, pedra ${contar(L.prog.mochila, 'pedra')})`);
}
