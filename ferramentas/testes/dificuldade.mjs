// Balanço da dificuldade (André 2026-11-06): todos os monstros batem juntos, defesa contra nível, drops só Comum/Raro,
// criação até Mítico, nível 200 e o teste de nível só para a conta de teste.
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { COMBATE_INIMIGO, DROPS, RARIDADE_CRIAR, NIVEL_INIMIGO, CONTA_TESTE, MOCHILA, DEVOLVER_FORNALHA } from '../../shared/dados.js';
import { NIVEL_MAX, xpProximo, reducaoContra, HABS } from '../../shared/progresso.js';
const ok = (c, t) => { if (!c) { console.error('FALHOU', t); process.exit(1); } console.log('ok', t); };
ok(COMBATE_INIMIGO.aoMesmoTempo >= 99, 'todos os monstros batem juntos');
ok(Object.values(DROPS).every((d) => d.raridade.slice(2).every((x) => x === 0)), 'monstro só solta Comum ou Rara');
ok(RARIDADE_CRIAR.ate === 4, 'criação chega até Mítico');
// curva de XP (André 2026-11-11, XP_ESCALA): igual à antiga até o Nv10 e mais lenta depois
ok(NIVEL_MAX >= 9999 && xpProximo(10) === Math.round(16 * 10 ** 1.45), 'sem limite de nível e curva igual até o 10');
ok(xpProximo(30) === Math.round(16 * 30 ** 1.45 * (1 + 20 / 50)), 'depois do 10 cada nível pede mais (XP_ESCALA)');
ok(reducaoContra(23, 8, NIVEL_INIMIGO) < reducaoContra(23, 1, NIVEL_INIMIGO), 'a defesa segura menos contra bicho de nível alto');
const s = new Simulacao(MAPA_CLAREIRA);
s.adicionarJogador('A', 'André', null, { testador: true });
s.adicionarJogador('B', 'Beto', null, {});
s.nivelTeste('B', 50); ok(s.jogadores.get('B').prog.nivel === 1, 'quem não é de teste não muda o nível');
// André 2026-11-11: "quero ser um player normal" — páginas de graça desligadas (o código fica, CONTA_TESTE).
// André 2026-11-28: o nível de teste voltou (descer nível e skills sem perder nada); aqui desliga para conferir a trava.
// André 2026-12-03: desligado de novo no jogo ("jogar como jogador normal"); o código fica e continua testado
ok(!CONTA_TESTE.nivel && !CONTA_TESTE.paginas, 'nível de teste desligado, páginas de graça desligadas');
CONTA_TESTE.nivel = false;
s.nivelTeste('A', 20); ok(s.jogadores.get('A').prog.nivel === 1, 'desligado: conta do André não muda o nível');
ok(s.jogadores.get('A').prog.paginas === 1, 'conta do André começa com 1 página, como todo mundo');
{ // quem já tinha as 4 de graça: volta para 1 página, itens de trás vão para a frente, nada some; só uma vez
  const mo = Array(MOCHILA * 4).fill(null); mo[0] = { k: 'pocao', n: 3 }; mo[MOCHILA * 2 + 5] = { k: 'pocao_mana', n: 2 };
  const s2 = new Simulacao(MAPA_CLAREIRA); s2.adicionarJogador('A', 'André', null, { testador: true, progresso: { nivel: 3, mochila: mo, paginas: 4 } });
  const p2 = s2.jogadores.get('A').prog;
  // a conta de teste também ganha 3 Pós de rastreio (presente da guerra), a devolução da fornalha (DEVOLVER_FORNALHA, 2026-11-30)
  // e os passes de presente para testar as dungeons (PRESENTE_PASSES, 2026-12-14): fora da conta aqui
  ok(p2.paginas === 1 && p2.mochila.length === MOCHILA && p2.mochila.filter((o) => o && o.k !== 'rastreio' && !(o.k in DEVOLVER_FORNALHA.itens) && !o.k.startsWith('passe_')).length === 2 && p2.devPag === CONTA_TESTE.devolver, 'páginas de graça devolvidas sem perder item');
  const cheia = Array(MOCHILA * 4).fill(null).map((_, i) => (i < 50 ? { k: 'pocao', n: 1 } : null));
  const s3 = new Simulacao(MAPA_CLAREIRA); s3.adicionarJogador('A', 'André', null, { testador: true, progresso: { nivel: 3, mochila: cheia, paginas: 4 } });
  ok(s3.jogadores.get('A').prog.paginas === 2 && s3.jogadores.get('A').prog.mochila.filter((o) => o && o.k !== 'rastreio' && !(o.k in DEVOLVER_FORNALHA.itens) && !o.k.startsWith('passe_')).length === 50, 'não cabe em 1 página: fica com 2, nada some');
  const comprada = { ...p2, paginas: 3, mochila: [...p2.mochila, ...Array(MOCHILA * 2).fill(null)] };
  const s4 = new Simulacao(MAPA_CLAREIRA); s4.adicionarJogador('A', 'André', null, { testador: true, progresso: comprada });
  ok(s4.jogadores.get('A').prog.paginas === 3, 'página comprada depois não é tirada de novo');
}
CONTA_TESTE.nivel = true; // se o André pedir de volta, liga e funciona como antes
s.nivelTeste('A', 20); const a = s.jogadores.get('A').prog; ok(a.nivel === 20 && a.pontos === 38, 'teste: nível 20 com 38 pontos');
s.distribuirAtributos('A', { int: 30 }); s.nivelTeste('A', 5); ok(a.atr.int === 3 && a.pontos === 8, 'desceu abaixo do gasto: pontos voltam');
s.distribuirAtributos('A', { des: 4 }); s.nivelTeste('A', 5, true); ok(a.atr.des === 3 && a.pontos === 8, 'zerar pontos de graça');
s.nivelTeste('A', 250); ok(a.nivel === 250, 'passa do 200 (sem limite de nível)');
{ // skills: -1 e zerar, só a conta do André; nível, ouro e mochila ficam
  a.habs = { espada_basico: { nv: 4, uso: 12 }, cura_floresta: { nv: 1, uso: 3 } }; a.ouro = 4321; const mo = JSON.stringify(a.mochila);
  s.skillTeste('A', 'menos'); ok(a.habs.espada_basico.nv === 3 && a.habs.espada_basico.uso === 0 && a.habs.cura_floresta.nv === 1, 'skills -1 (mínimo 1, barra zera)');
  s.skillTeste('A', 'mais'); ok(a.habs.espada_basico.nv === 4 && a.habs.cura_floresta.nv === 2, 'skills +1');
  for (let i = 0; i < 20; i++) s.skillTeste('A', 'mais'); ok(Object.entries(a.habs).every(([k, h]) => h.nv === (HABS[k].max || 10)), 'skills +1 para no máximo');
  s.skillTeste('A', 'zerar'); ok(a.habs.espada_basico.nv === 1 && a.nivel === 250 && a.ouro === 4321 && JSON.stringify(a.mochila) === mo, 'zerar skills: Nv 1, nível/ouro/mochila ficam');
  const b = s.jogadores.get('B').prog; b.habs = { espada_basico: { nv: 5, uso: 0 } }; s.skillTeste('B', 'zerar'); ok(b.habs.espada_basico.nv === 5, 'outra conta não mexe nas skills');
  s.nivelTeste('A', 1); ok(a.nivel === 1 && a.ouro === 4321 && a.pontos === 0, 'Nível 1: ouro fica, pontos voltam');
}
// André 2026-11-09: quanto mais acima do bicho, menos XP, sem parar no piso
import { xpNivel } from '../../shared/progresso.js';
ok(xpNivel(110, 117, NIVEL_INIMIGO) === NIVEL_INIMIGO.xpMin && xpNivel(110, 130, NIVEL_INIMIGO) < xpNivel(110, 120, NIVEL_INIMIGO) && xpNivel(110, 120, NIVEL_INIMIGO) < xpNivel(110, 117, NIVEL_INIMIGO), 'XP cai cada vez mais acima do bicho');
ok(xpNivel(10, 10, NIVEL_INIMIGO) === 1 && xpNivel(10, 13, NIVEL_INIMIGO) === 0.8, 'perto do nível do bicho fica igual a antes');

// Caverna (André 2026-11-06): monstros de grupo e só quem abre o selo paga o passe; o time entra de graça
import { CAVERNA_DUNGEON, statusInimigo } from '../../shared/dados.js';
import { CAVERNA } from '../../shared/caverna.js';
import { pontoDoTunel } from '../../shared/caverna.js';
const c = new Simulacao(MAPA_CLAREIRA);
const A = c.adicionarJogador('A', 'Ana'), B = c.adicionarJogador('B', 'Beto'), C = c.adicionarJogador('C', 'Caio');
const g = c.criarInimigo({ tipo: 'golem', x: 0, z: 0, nivel: 18, caverna: 'sala1' }), base = statusInimigo('golem', 18);
ok(g.vidaMax === Math.round(base.vida * CAVERNA_DUNGEON.forte.vida) && g.dano === Math.round(base.dano * CAVERNA_DUNGEON.forte.dano), 'monstro da caverna é de grupo');
const T = { lider: 'A', membros: ['A', 'B'] }; A.time = T; B.time = T;
const p = pontoDoTunel(CAVERNA.porta - 2);
for (const j of [A, B, C]) { j.x = p.x; j.y = p.y; j.z = p.z; }
A.prog.nivel = 22; A.prog.mochila[A.prog.mochila.indexOf(null)] = { k: 'passe_caverna', n: 1 };
c.item('A', { acao: 'usar_passe' }); ok(!!A.caverna, 'o líder paga o passe e abre a corrida (Dungeons de Aethra, André 2026-12-03)');
c.item('B', { acao: 'usar_passe' }); ok(!!B.caverna, 'do time de quem abriu: entra sem passe');
c.item('C', { acao: 'usar_passe' }); ok(!C.caverna, 'fora do time: precisa do passe');

// Recarga da poção (POCAO_RECARGA)
import { POCAO_RECARGA } from '../../shared/dados.js';
import './_tudo-aberto.mjs'; // progressão (2026-11-10): este teste não é sobre a névoa nem a trava de nível
const q = new Simulacao(MAPA_CLAREIRA), P = q.adicionarJogador('P', 'Pia');
P.prog.mochila[0] = { k: 'pocao', n: 5 }; P.vida = 10; q.item('P', { acao: 'usar', i: 0 }); const v1 = P.vida;
q.item('P', { acao: 'usar', i: 0 }); ok(P.vida === v1 && P.prog.mochila[0].n === 4, 'poção seguida espera a recarga');
for (let t = 0; t < POCAO_RECARGA + 0.2; t += 0.1) q.passo(0.1);
P.vida = 10; q.item('P', { acao: 'usar', i: 0 }); ok(P.vida > 10 && P.prog.mochila[0].n === 3, 'depois da recarga toma de novo');
// vida extra dos monstros a partir do Nv 40 (André 2026-11-28)
import { vidaExtraInimigo } from '../../shared/dados.js';
ok(vidaExtraInimigo(1) === 1 && vidaExtraInimigo(39) === 1 && vidaExtraInimigo(40) === 1, 'Nv 1-40 sem vida extra');
ok(Math.abs(vidaExtraInimigo(50) - 2.6) < 1e-9 && Math.abs(vidaExtraInimigo(60) - 5) < 1e-9 && vidaExtraInimigo(120) === 6.5, 'vida extra 50/60/fim');
ok(vidaExtraInimigo(45) > 1 && vidaExtraInimigo(70) > vidaExtraInimigo(60), 'vida extra sobe sem pular');
ok(statusInimigo('golem', 30).vida === Math.round(130 * 1.6 * (1 + 0.16 * 29) * 1.1), 'Nv 30 igual a antes, +10% de vida em todos');
