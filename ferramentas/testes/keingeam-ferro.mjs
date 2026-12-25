// Keingeam jogador, o ferro (parte C), com a cidade da Era 2 já pronta.
// Uso: node ferramentas/testes/keingeam-ferro.mjs
import { ok, K, mundo, cidadePronta } from './_keingeam-mundo-base.mjs';
import { CLA } from '../../shared/index.js';

const W = mundo(); const x = W.sessao(); x.o = 'cidade'; x.ate = x.de + 10 * 3600e3; W.entrar();
const k = W.k, jk = k.j, N = CLA.niveis[2];
const { B } = cidadePronta(W, [['armazem', 20, 0, 3], ['casa', -12, 2, 1], ['casa', -5, -11, 0], ['lenhador', 4, -13, 0], ['pedreira', -12, -7, 1]]);
jk.prog.cla.cofre = N.ouro; jk.prog.cla.bau ||= { itens: [] };
const itens = W.s.bauDoCla({ conta: jk.conta }).itens; for (const m of ['lenha', 'pedra']) { const i = itens.findIndex((o) => !o); itens[i < 0 ? itens.length : i] = { k: m, n: N.mat[m] }; }
// 8g) parte C: com 45 minério de ferro (a mineração longe fica para o simulado) ele faz carvão e funde as 15 barras no
// forninho da ferraria, guarda, sobe o clã para o Nv 2, contrata no Recrutador e dá uma ordem ao recruta
const mo = jk.prog.mochila; mo[mo.findIndex((o) => !o)] = { k: 'minerio_ferro', n: 45 }; mo[mo.findIndex((o) => !o)] = { k: 'lenha', n: 30 };
jk.prog.ouro = 12000;
for (let m = 0; m < 120 && !(jk.prog.cla.nv >= 2 && jk.prog.cla.m[0]?.fn); m++) W.segundos(60);
const diario = k.cab.s.log.filter((l) => l.o === 'cidade').map((l) => l.texto);
ok(diario.some((t) => /carvão/.test(t)) && diario.some((t) => /tirou barra_ferro/.test(t)), 'fez carvão e barras de ferro no forninho da ferraria');
ok(jk.prog.cla.nv === 2, `subiu o clã para o Nv ${jk.prog.cla.nv} pelo botão Melhorar`);
const r = jk.prog.cla.m[0];
ok(r && r.fn, `contratou ${r?.nome} (Nv ${r?.nv}) e mandou ${JSON.stringify(r?.fn)}`);
{ // o retrato do relatório: números do clã e diário do jogo, sem nenhuma conversa
  k.cab.anotar(W.s.agoraKein(), 'fala', 'segredo'); const R = W.s.retratoKeingeam();
  ok(R.cla?.nivel === 2 && R.cla.pede.some((p) => p.m === 'barra_ferro') && R.predios.length >= 5 && R.diario.length && !JSON.stringify(R).includes('segredo'), `retrato para o relatório, sem conversa (cofre ${R.cla?.cofre} de ${R.cla?.pedeOuro})`);
}
