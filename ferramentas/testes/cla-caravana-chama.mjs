// Caravana do clã bot saindo no servidor (2026-12-01, fotos dos 5 clãs bot: nenhuma caravana saiu). Três travas:
// 1) só contava recrutas a até CARAVANA.chama m do líder: com todos farmando longe, nunca saía. Agora o líder chama
//    os recrutas ("Proteger o líder", André: "é pra usar qd for fazer pack") e sai quando eles chegam.
// 2) o material do carrinho (barra de ferro/cobre) virava a ordem 'minerio_ferro', que não existe: o líder nunca mandava
//    farmar. Agora 'ferro'/'cobre', e sem carrinho é a 1ª coisa que os recrutas farmam (André: "criarem carrinho e upgrade").
// 3) o upgrade do carrinho lia melhorar[1] (vazio) para o carrinho novo: nunca melhorava.
// Uso: node ferramentas/testes/cla-caravana-chama.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, CARAVANA, FERRAMENTAS_FAZENDA, VEICULOS } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { guardar, contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
E.m.length = 0; E.nv = 6; E.cofre = 1e6; E.prox = Date.now() + 1e9;
for (let i = 0; i < 3; i++) { const m = sortearRecruta(Math.random, CLA.tiers[0], 60, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
const ctxs = () => s.amigosIa.filter((o) => o.amiga === L || E.m.some((m) => m.id === o.AMIGA.id));
const membros = () => s.amigosIa.filter((x) => x.amiga && x.AMIGA.id !== C.lider && E.m.some((m) => m.id === x.AMIGA.id));
const mer = s.mercadoresPack(), A0 = mer.find((n) => n.id === 'm_lenha');
L.x = A0.x + 3; L.z = A0.z + 6; L.prog.nivel = 60; L.ia.av = null; L.prog.vigor = { v: 100, t: Date.now() };
for (const [i, x] of membros().entries()) { const a = x.amiga; a.x = A0.x + 300 + i * 5; a.z = A0.z + 6; a.prog.nivel = 60; a.morto = false; a.ia.av = null; }

// 2) sem carrinho e sem material: a ordem é o material do carrinho, com o nome certo
const b = (E.bau = Array(CLA.bauCla).fill(null));
const cf = s.faltaCarroNpc(C, E, L);
ok(cf.ferro > 0 && cf.cobre > 0 && !cf.minerio_ferro, `sem carrinho, falta ferro e cobre como ordem (${JSON.stringify(cf)})`);
for (const o of s.amigosIa) if (o.amiga?.prog) o.amiga.prog.vigor = { v: 150, m: 150, t: Date.now() };
s.ameacaClaNpc = () => false; s.passeioNpc = () => false;
s.ordensLiderNpc(C, E, L, ctxs(), false, () => 0.5);
const pedidos = E.m.map((m) => m.fn?.k === 'recurso' ? m.fn.r : m.fn?.k);
ok(pedidos.some((r) => ['ferro', 'cobre', 'lenha', 'couro'].includes(r) && FERRAMENTAS_FAZENDA.carrinho.custo[r === 'ferro' ? 'barra_ferro' : r === 'cobre' ? 'barra_cobre' : r]), `sem carrinho, o líder manda farmar o material dele (${pedidos.join(', ')})`);

// 1) com material e carrinho, recrutas longe: chama e sai
for (const [k, q] of Object.entries(FERRAMENTAS_FAZENDA.carrinho.custo)) guardar(b, { k, n: q });
guardar(b, { k: 'lenha', n: 400 }); guardar(b, { k: 'tecido', n: 20 }); guardar(b, { k: 'carvao', n: 20 }); guardar(b, { k: 'couro', n: 80 }); guardar(b, { k: 'carne', n: 20 }); // pack do lado Geada (Bráulio)
// líder dentro da dungeon: a caravana não sai (simulado de 2026-12-26: saía e ele ficava preso lá até o tempo da dungeon acabar)
E.carT = 0; L.corrida = 'crX'; ok(s.caravanaClaNpc(C, E, L, ctxs()) === false && /ocupado/.test(E.carNao || '') && !E.carChama, `líder na dungeon: sem caravana (${E.carNao})`); L.corrida = null;
E.carT = 0;
ok(s.caravanaClaNpc(C, E, L, ctxs()) === false && /chamando/.test(E.carNao || ''), `recrutas longe: o líder chama (${E.carNao})`);
ok(E.carChama > s.tempo && E.ordensT === 0, 'pediu as ordens já');
s.ordensLiderNpc(C, E, L, ctxs(), false, () => 0.5);
ok(E.m.every((m) => m.fn?.k === 'proteger' && m.fn.p === 'lider'), `os recrutas vão proteger o líder (${E.m.map((m) => m.fn?.k).join(', ')})`);
for (const x of membros()) s.funcaoSemLider(x, x.amiga, E.m.find((m) => m.id === x.AMIGA.id).fn, L);
let saiu = false;
for (let t = 0; t < 20 * 400 && !saiu; t++) { s.passo(0.05); L.x = A0.x + 3; L.z = A0.z + 6; if (E.car) saiu = true; }
ok(saiu, `os recrutas chegaram e a caravana saiu (${E.carNao || 'ok'})`);

// 3) upgrade do carrinho novo (Nv 1 -> 2)
{ const c = L.prog.carrinho || { packs: [] }; L.prog.carrinho = c; delete c.lv; c.quebrado = false;
  const u = VEICULOS.carrinho.melhorar[2]; for (const [k, q] of Object.entries(u)) if (k !== 'ouro') guardar(E.bau, { k, n: q }); L.prog.ouro = u.ouro + 10;
  ok(s.melhorarCarrinhoNpc(E, L, 0) && c.lv === 2, `o líder melhora o carrinho novo para o Nv 2 (lv ${c.lv})`); }
// 4) Nv 2 -> 3 com a bolsa vazia: o ouro sai do cofre acima da reserva; e o material do upgrade não vira pack (2026-12-02)
{ const c = L.prog.carrinho, u = VEICULOS.carrinho.melhorar[3]; for (const [k, q] of Object.entries(u)) if (k !== 'ouro') guardar(E.bau, { k, n: q });
  ok(s.temMatCaravana(E, L, 'couro') === Math.max(0, contar(E.bau, 'couro') + contar(L.prog.mochila, 'couro') - u.couro), 'o couro do upgrade fica guardado (não entra no pack)');
  L.prog.ouro = 0; E.cofre = (s.alvoCofreNpc(C, E) | 0) + u.ouro + 5; const c0 = E.cofre;
  ok(s.melhorarCarrinhoNpc(E, L, 0, C) && c.lv === 3 && E.cofre === c0 - u.ouro, `bolsa vazia: paga o upgrade com o cofre acima da reserva (lv ${c.lv})`); }
