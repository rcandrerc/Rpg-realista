// Bot esquecido na dungeon (André 2026-12-07: "minha recruta tá embaixo da terra fazendo sei lá o quê... andando que nem uma
// louca"): depois da missão de Dungeon de aliado no Coração de Cristal, a recruta Alma Ferro ficou no labirinto (y -20,
// debaixo da ilha) sem ninguém do time lá dentro, pulando 4 m (destrava) a cada 15 s. Regra única (shared/regra-bot.js
// sozinhoNaDungeonBot): bot dentro de dungeon sem jogador da corrida dele lá dentro sai pelo selo em BOT_DUNGEON_SOZINHO.seg s.
// Uso: node ferramentas/testes/bot-sozinho-dungeon.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, DUNGEONS, CORRIDA } from '../../shared/index.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
import { BOT_DUNGEON_SOZINHO, relatorioTeleportes, zerarTeleportes } from '../../shared/regra-bot.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('J', 'Herói', undefined, { conta: 802 }); j.criando = false; j.ciente = true; j.prog.nivel = 70; j.vida = j.vidaMax = 1e9;
for (const x of s.amigosIa) x.amigaEntrar?.('J', false);
for (let i = 0; i < 40; i++) s.passo(0.05);
const D = DUNGEONS_GRADE.find((g) => g.id === 'cristal'), def = DUNGEONS.find((g) => g.id === 'cristal');
const x = s.amigosIa.find((y) => y.amiga && !y.amiga.morto), b = x.amiga;
b.vida = b.vidaMax = 1e9;
const por = (o, px, pz) => { const c = noDungeon(D, px, pz); Object.assign(o, { x: px, z: pz, y: c.y, vy: 0, chao: true, montado: null }); };
const passos = (seg) => { for (let i = 0; i < seg * 20; i++) s.passo(0.05); };

// 1) o caso da Alma Ferro: no corredor entre os salões 4 e 5, corrida já acabada, dono lá fora (Coração v3, 2026-12-08:
// as posições saem dos salões, não de número fixo)
const N = D.nos, meio = (a, c) => [(N[a].x + N[c].x) / 2, (N[a].z + N[c].z) / 2];
zerarTeleportes();
por(b, ...meio(4, 5)); b.corrida = null; b.caverna = { desde: s.tempo };
ok(s.naDungeon(b), 'recruta dentro do Coração de Cristal (debaixo da ilha)');
passos(BOT_DUNGEON_SOZINHO.seg + 2.5);
ok(!s.naDungeon(b) && !s.naCaverna(b) && !b.corrida && !b.caverna, `sem ninguém da corrida lá dentro, ela sai pelo selo (${b.x.toFixed(0)}, ${b.y.toFixed(1)}, ${b.z.toFixed(0)})`);
const T = relatorioTeleportes().at(-1);
ok(T?.motivos?.['dungeon: saiu sozinho'] >= 1, 'o teleporte fica no registro do dia (relatório das 9h)');

// 2) com o dono (jogador) lá dentro na mesma corrida ela fica
j.time = null;
por(j, N[6].x, N[6].z); j.caverna = { desde: s.tempo };
const C = s.abrirCorrida(j, def); C.membros.add(b.id);
por(b, N[6].x + 5, N[6].z + 2); b.corrida = C.id; b.caverna = { desde: s.tempo };
passos(BOT_DUNGEON_SOZINHO.seg * 2);
ok(s.naDungeon(b) && b.corrida === C.id, 'com o jogador da corrida lá dentro, o bot do time fica na dungeon');

// 3) o jogador sai (vai para a superfície; pode voltar de graça): o bot espera o mesmo tempo de uma corrida vazia e sai
Object.assign(j, { x: 300, z: 300, y: s.terreno.altura(300, 300) });
passos(BOT_DUNGEON_SOZINHO.seg + 2.5);
ok(s.naDungeon(b), `o jogador saiu há pouco: o bot espera (ele pode voltar, até ${CORRIDA.esvazia} s)`);
passos(CORRIDA.esvazia);
ok(!s.naDungeon(b) && !s.naCaverna(b), 'passou o tempo: o bot sai pela boca');
passos(CORRIDA.esvazia + 2);
ok(!s.corridas.has(C.id), 'e a corrida vazia acaba (antes o bot lá dentro a segurava aberta)');

// 4) o dono saiu do jogo com a corrida aberta e o bot lá dentro (o bot segurava a corrida aberta para sempre)
por(j, N[6].x, N[6].z); j.caverna = { desde: s.tempo };
const C2 = s.abrirCorrida(j, def); C2.membros.add(b.id);
por(b, N[6].x + 5, N[6].z + 2); b.corrida = C2.id; b.caverna = { desde: s.tempo };
passos(2);
s.jogadores.delete('J');
passos(BOT_DUNGEON_SOZINHO.seg + 2.5);
ok(!s.naDungeon(b) && !s.naCaverna(b), 'sem jogador da corrida no mundo: o bot sai pela boca em poucos segundos');
