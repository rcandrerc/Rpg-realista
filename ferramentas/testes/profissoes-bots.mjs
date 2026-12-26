// As profissões valem para os bots como para o jogador (André 2026-12-26: "faz uma varredura se todas estão ok"): pontos do
// trabalho com o líder fora do jogo, Mercador na loja, no pack roubado e na sobra do clã, e Ferreiro na fornalha do clã.
// Uso: node ferramentas/testes/profissoes-bots.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, COLETA, VIGOR, PACKS } from '../../shared/index.js';
import { profPontos, profNivel, contar, bonusVenda, precoVenda } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const g = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); g.criando = false;
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada4'), E = s.clasNpc.geada4, L = s.liderNpc(C);
const x = s.amigosIa.find((o) => o.amiga && o.AMIGA.clanpc === C.id) || s.amigosIa.find((o) => o.amiga && o.amiga !== L), a = x.amiga;

// tempo fora: os pontos são o vigor cheio de cada trabalho
let bau = { itens: Array(200).fill(null) };
s.bauDoCla = () => bau; s.mexeuBau = () => {};
const fora = (r, pf, pts = 0, cheio = 1) => {
  for (const k of Object.keys(a.prog.prof)) a.prog.prof[k] = 0;
  a.prog.prof[pf] = pts; a.prog.tit = { tem: [], uso: '' };
  a.prog.vigor = { v: VIGOR.max * cheio, t: Date.now(), m: VIGOR.max };
  s.trabalhoFora(x, { id: x.AMIGA.id, nome: 'X', mo: 100, fn: { k: 'recurso', r } }, 0, 50);
  return a.prog.prof[pf] - pts;
};
ok(fora('lenha', 'len') === 80, `lenha fora do jogo: 80 de vigor dão 80 pontos de Lenhador (${a.prog.prof.len})`);
ok(contar(bau.itens, 'lenha') >= 80, `e a lenha segue no Baú do Clã (${contar(bau.itens, 'lenha')})`);
const p20 = fora('lenha', 'len', profPontos(20));
ok(p20 === Math.floor(80 / (COLETA.arvore.vigor * 0.6)), `Nv 20: o desconto dá mais machadadas e mais pontos (${p20})`);
const pes = fora('peixe', 'pes'); ok(pes > 70 && pes <= 80.01, `peixe fora do jogo dá pontos de Pescador (${pes})`);
const pedra = fora('pedra', 'min'); ok(pedra === 80, `pedra fora do jogo dá pontos de Minerador (${pedra})`);
bau = { itens: Array(3).fill(0).map(() => ({ k: 'pedra', n: 999 })) };
ok(fora('lenha', 'len') === 0 && Math.round(a.prog.vigor.v) === VIGOR.max, 'baú cheio: sem lenha, sem ponto e sem gastar vigor');

// a loja paga o Mercador do bot e dá pontos
a.prog.prof.mer = profPontos(20); a.prog.tit = { tem: [], uso: '' };
ok(Math.abs(bonusVenda(a.prog) - 0.25) < 1e-9 && precoVenda({ k: 'tomate' }, bonusVenda(a.prog)) === 6, 'Mercador Nv 20: +25% na loja');
const vende = (pts) => { a.prog.prof.mer = pts; a.prog.mochila = Array(40).fill(null); for (let i = 0; i < 10; i++) a.prog.mochila[i] = { k: 'espada', r: 0 }; const o = a.prog.ouro | 0, r = x.arrumarMochilaAmiga(a, null, true); return { r, ganhou: (a.prog.ouro | 0) - o, pts: a.prog.prof.mer - pts }; };
const v1 = vende(0), v20 = vende(profPontos(20));
ok(v1.r.ouro > 0 && v20.r.ouro > v1.r.ouro, `10 espadas comuns: ${v1.r.ouro} de ouro no Nv 1, ${v20.r.ouro} no Nv 20`);
ok(Math.abs(v1.pts - v1.r.ouro / 10) < 0.01, `vender dá pontos de Mercador (${v1.pts})`);

// pack roubado: preço com o Mercador de quem vende, e pontos
const M = x.moradiaAmiga(a), k = Object.keys(PACKS)[0];
const roubo = (pts) => { a.prog.prof.mer = pts; Object.assign(a, { x: M.x, z: M.z }); a.prog.pack = { k, ox: M.x + 1500, oz: M.z, mo: 'm', ra: 'chama', rb: 1 }; const o = a.prog.ouro | 0; x.levarRoubadoAmiga(a, 0.1); return { ouro: (a.prog.ouro | 0) - o, pts: a.prog.prof.mer - pts }; };
const r1 = roubo(0), r20 = roubo(profPontos(20));
ok(r20.ouro > r1.ouro && Math.abs(r1.pts - r1.ouro / 10) < 0.01, `pack roubado: ${r1.ouro} no Nv 1, ${r20.ouro} no Nv 20, com pontos (${r1.pts})`);

// a fornalha do clã: Ferreiro para o líder que funde
L.prog.prof.fer = 0; E.bau = Array(60).fill(null); E.bau[0] = { k: 'minerio_ferro', n: 30 }; E.bau[1] = { k: 'carvao', n: 50 };
s.fundirBauNpc(E, C);
ok(contar(E.bau, 'barra_ferro') === 10 && L.prog.prof.fer === 10, `10 barras de ferro na fornalha: 10 pontos de Ferreiro (${L.prog.prof.fer})`);
ok(profNivel(L.prog.prof.fer) === 2, 'o líder sobe de Ferreiro fundindo');
E.bau[5] = { k: 'minerio_cobre', n: 9 }; E.bau[6] = { k: 'lenha', n: 9 };
s.fundirCobreNpc(E, 3, L);
ok(contar(E.bau, 'barra_cobre') === 3 && L.prog.prof.fer === 13, `cobre também (${L.prog.prof.fer})`);
