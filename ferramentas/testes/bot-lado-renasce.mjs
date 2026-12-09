// Bots: grind pelo lado da raça e volta para casa depois de 5 quedas seguidas (André 2026-12-01)
// 1) até o Nv 30: a Geada só caça nos campos da Geada (raca 'geada'); a Chama nunca neles. Acima: pelo nível, qualquer lado.
// 2) morreu: renasce no totem mais perto de onde caiu (a Clareira também, sem regra de raça).
// 3) 5 quedas seguidas: ao levantar, sem casinha (este bot não tem clã com base), anda até a pedra, paga a taxa e canaliza até
//    o totem mais perto fora da área de risco que ele conhece (aqui só o da casa da raça, o Juncal; a Clareira fica dentro).
//    Com clã, a casinha vem antes (André 2026-12-09, ferramentas/testes/bot-volta-casinha.mjs).
// Uso: node ferramentas/testes/bot-lado-renasce.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { NPCS_NO_MUNDO, TOTENS, taxaTotem, BOT_MORTES, HEROI, GUERRA } from '../../shared/dados.js'; NPCS_NO_MUNDO.aventureiros = null;
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const T = (id) => TOTENS.lista.find((t) => t.id === id), CL = T('clareira'), JU = T('juncos');
const s = new Simulacao(MAPA_CLAREIRA); s.nivelTetoNpc = 99;
s.adicionarJogador('andre', 'André', 'ruiva', {});
for (const x of s.amigosIa) x.amigaEntrar('andre', false);
const geada = s.amigosIa.find((x) => x.AMIGA.raca === 'geada' && x.amiga), chama = s.amigosIa.find((x) => (x.AMIGA.raca || 'chama') === 'chama' && x.amiga && !x.AMIGA.recruta);
ok(geada && chama, `achou um bot de cada raça (${geada?.AMIGA.id}, ${chama?.AMIGA.id})`);
// 1) campos
const campos = (ctx, nv) => { ctx.amiga.prog.nivel = nv; const v = new Set(); for (let i = 0; i < 300; i++) { const c = ctx.campoAmiga(ctx.amiga); if (c) v.add(c); } return [...v]; };
for (const nv of [5, 18, 30]) {
  const g = campos(geada, nv), c = campos(chama, nv);
  ok(g.length && g.every((x) => x.raca === 'geada'), `Geada Nv ${nv}: só campos da Geada (${g.map((x) => x.id).join(', ')})`);
  ok(c.length && c.every((x) => !x.raca), `Chama Nv ${nv}: só campos da Chama (${c.map((x) => x.id).join(', ')})`);
}
{ const g = campos(geada, 40); ok(g.length > 0 && g.every((x) => (x.nivel || 1) >= 25), `Geada Nv 40: campo do nível dele (${g.map((x) => x.id + ' Nv ' + x.nivel).join(', ')})`); }
{ // acima do Nv 30 o lado da outra raça vale: a Chama Nv 31, sem os campos dela, cai num campo da Geada
  chama.amiga.prog.nivel = 31; const fora = new Set(s.cacas.map((c) => c.def).filter((c) => !c.raca).map((c) => c.id));
  const c = chama.campoAmiga(chama.amiga, fora); ok(c?.raca === 'geada', `Chama Nv 31: pode grindar do lado da Geada (${c?.id})`);
  chama.amiga.prog.nivel = 30; ok(!chama.campoAmiga(chama.amiga, fora), 'Chama Nv 30: do lado da Geada, não');
}
// 2) e 3) renascer e voltar para casa
const b = geada.amiga; b.prog.nivel = 50; s.aplicarStatus(b); b.vida = b.vidaMax; b.prog.ouro = 5000; b.prog.totens = ['clareira'];
const cair = (x, z) => { Object.assign(b, { x, z, y: s.terreno.altura(x, z), morto: false }); s.morrer(b, null); for (let i = 0; i < 20 * (HEROI.renascer + 1) && b.morto; i++) s.passo(0.05); };
cair(CL.x + 20, CL.z + 10);
ok(!b.morto && Math.hypot(b.x - CL.x, b.z - CL.z) < 6, `Geada caiu na Clareira e renasceu no totem da Clareira (${Math.round(Math.hypot(b.x - CL.x, b.z - CL.z))} m)`);
ok(!b.ia.voltaBase, '1 queda: nada de voltar para casa');
for (let k = 2; k <= BOT_MORTES.seguidas; k++) cair(CL.x + 20, CL.z + 10);
ok(b.ia.voltaBase?.para === 'juncos' || Math.hypot(b.x - JU.x, b.z - JU.z) < TOTENS.toque, `${BOT_MORTES.seguidas} quedas seguidas: sem casinha, vai ao totem mais perto fora da área de risco (o Juncal)`);
const ouro0 = b.prog.ouro; let pulo = null;
for (let i = 0; i < 20 * 60 && !pulo; i++) { const x0 = b.x, z0 = b.z; s.passo(0.05); if (b.morto) break; if (Math.hypot(b.x - x0, b.z - z0) > 20) pulo = { x0, z0 }; }
ok(pulo && Math.hypot(pulo.x0 - CL.x, pulo.z0 - CL.z) < TOTENS.usar + 0.5, 'teleportou de perto da pedra da Clareira');
ok(Math.hypot(b.x - JU.x, b.z - JU.z) < TOTENS.toque, `chegou no totem do Juncal (${Math.round(Math.hypot(b.x - JU.x, b.z - JU.z))} m)`);
ok(ouro0 - b.prog.ouro === taxaTotem(JU), `pagou a taxa do próprio bolso (${ouro0 - b.prog.ouro})`);
for (let i = 0; i < 20; i++) s.passo(0.05);
ok(!b.ia.voltaBase && (b.mortesSeg?.n | 0) === 0, 'chegou: volta à vida normal e a contagem zera');
// quedas espaçadas (mais que a janela) não contam como seguidas
b.mortesSeg = { n: 0, t: -1e9 };
for (let k = 0; k < BOT_MORTES.seguidas; k++) { cair(CL.x + 20, CL.z + 10); b.mortesSeg.t -= BOT_MORTES.janela + 1; b.renasceuT -= BOT_MORTES.rapida + 1; }
ok(!b.ia.voltaBase, 'quedas com mais de 10 min entre elas não contam como seguidas');
// morto logo depois de renascer (2026-12-03, Varek: 5 quedas em 40 s no totem da Vila da Maré): na 2ª seguida já volta
b.mortesSeg = { n: 0, t: -1e9 }; b.renasceuT = -1e9; b.ia.voltaBase = null;
cair(CL.x + 20, CL.z + 10); // a 1ª queda: tinha renascido havia tempo
cair(CL.x + 20, CL.z + 10);
ok(!b.ia.voltaBase, '1 queda logo depois de renascer: ainda não');
cair(CL.x + 20, CL.z + 10);
ok(b.ia.voltaBase?.para === 'juncos' && (b.mortesSeg?.n | 0) < BOT_MORTES.seguidas, `${BOT_MORTES.rapidas} quedas seguidas logo depois de renascer: volta para casa sem esperar a ${BOT_MORTES.seguidas}ª`);
// emboscada e ronda desligadas (André 2026-12-01, remoção aprovada)
ok(GUERRA.emboscada.ligada === false && GUERRA.ronda.ligada === false, 'emboscada e ronda desligadas');
{ const r0 = JSON.stringify(s.amigosIa.map((x) => !!x.amiga?.ia?.guerra?.ronda)); s.rondaT = { geada: 0, chama: 0 }; s.passoRondas(); ok(!s.amigosIa.some((x) => x.amiga?.ia?.guerra?.ronda), `ninguém sai de ronda (${r0.includes('true') ? 'tinha' : 'nenhum'})`); }
