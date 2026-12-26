// Lojas, alquimista e Guilda das cidades aliadas (André 2026-12-24: "em vez de eu ir lá para a minha vila vender minhas
// coisas, eu vendo na do lado... tem que ser do meu, clã Chama"; "o alquimista também"): o bot com a mochila cheia longe de
// casa vende e conserta na cidade da raça dele mais perto, descansa ali e segue; na de outra raça, nunca; perto de casa, com
// a moral no fim ou depois de várias paradas fora, vai para casa. A síntese é na alquimista mais perto. O Keingeam escolhe
// do mesmo jeito e vai de totem quando a viagem é longa.
// Uso: node ferramentas/testes/bot-loja-aliada.mjs
import { ok, K, mundo } from './_keingeam-mundo-base.mjs';
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { NPCS_NO_MUNDO, TOTENS } from '../../shared/dados.js';
import { guardar } from '../../shared/progresso.js';
import { LOJA_ALIADA_BOT, custoViagemBot, lojaDaVoltaBot, oficioAliadoBot } from '../../shared/regra-bot.js';
NPCS_NO_MUNDO.aventureiros = null;
const LUGAR = { x: 760, z: -100 }; // campo aberto na Costa de Vael, longe da Clareira e do Juncal
// uma cidade pronta de um clã qualquer da raça, com os prédios
const cidade = (s, k, raca, x, z, predios) => {
  const B = s.basesCla[k] = { k, x, z, raca, n: 'Aliada ' + k, dono: 'npc:x' + k, nomeDono: 'X', nv: 5, taxa: Date.now(), c: Date.now(), donos: {} };
  const C = s.cidadeDe(B); delete C.gov; C.pr = predios.map(([t, lx, lz]) => ({ t, lx, lz, r: 0 })); s.refazerBases(); return B;
};
const PREDIOS = [['armazem', 0, -16], ['ferraria', 16, 0], ['venda', -16, 0], ['comercio', 0, 20]];

const montar = (raca) => {
  const s = new Simulacao(MAPA_CLAREIRA); s.nivelTetoNpc = 99;
  s.adicionarJogador('andre', 'André', 'ruiva', {});
  for (const x of s.amigosIa) x.amigaEntrar('andre', false);
  const ctx = s.amigosIa.find((x) => x.AMIGA.id === 'maya'), b = ctx.amiga, minha = ctx.racaDe(b);
  const B = cidade(s, 'j' + 9, raca === 'dele' ? minha : minha === 'chama' ? 'geada' : 'chama', LUGAR.x, LUGAR.z, PREDIOS);
  b.prog.nivel = 50; s.aplicarStatus(b); b.vida = b.vidaMax; b.prog.ouro = 3000; b.prog.totens = [];
  Object.assign(b, { x: B.x + 90, z: B.z + 60 }); b.y = s.terreno.altura(b.x, b.z);
  b.prog.mochila.fill(null); for (let i = 0; i < b.prog.mochila.length - 1; i++) b.prog.mochila[i] = { k: 'chapeu', r: 0, n: 1 };
  return { s, ctx, b, B, minha };
};
{
  const { s, ctx, b, B, minha } = montar('dele');
  const l = s.oficiosDaRaca(minha, ['ferreiro', 'loja', 'alquimia', 'mural', 'leilao']);
  ok(['ferreiro', 'loja', 'alquimia', 'mural', 'leilao'].every((f) => l.some((o) => o.f === f && o.k === B.k)), 'a cidade aliada atende: ferreiro, loja, alquimista, Guilda e leilão');
  for (const o of l.filter((q) => q.k === B.k)) ok(s.oficioCidadePerto(o.x, o.z, o.f, 4), `o ponto na frente (${o.f}) serve para usar`);
  const casa = ctx.pontoVilaAmiga(b);
  ok(lojaDaVoltaBot(ctx, b, casa)?.k === B.k, 'mochila cheia longe de casa: escolhe a loja da cidade aliada');
  const peca = Object.values(b.prog.equip).find((o) => o); if (peca) peca.d = 5;
  ok(lojaDaVoltaBot(ctx, b, casa)?.f === 'ferreiro', 'com peça gasta: a Ferraria');
  ok(oficioAliadoBot(ctx, b, ['alquimia'])?.k === B.k, 'a alquimista mais perto é a da cidade aliada');
  { // catalisador na mochila: só volta para casa se a evolução sai lá (26/12: um selo guardado bastava para nunca vender na aliada)
    const pe = ctx.pecaEvoluirAmiga, mo = ctx.motivoEvoluirAmiga, bc = ctx.bauDoCla, fx = s.fixoClaNpc, cr = s.claDoRecruta;
    const R = { usa: { selo_epico: 1, couro: 4, barra_ferro: 2 }, vigor: 5, prof: 'forja', nivel: 1, r: 2 }, bau = { itens: [] };
    b.prog.mochila[0] = { k: 'selo_epico', n: 1 }; b.prog.vigor = null;
    ctx.pecaEvoluirAmiga = () => ({ R }); ctx.motivoEvoluirAmiga = () => 'material'; ctx.bauDoCla = () => bau; s.fixoClaNpc = () => true; s.claDoRecruta = () => ({}); // como membro de um clã
    ok(lojaDaVoltaBot(ctx, b, casa)?.k === B.k, 'selo na mochila sem o material em casa: vende na aliada');
    bau.itens = [{ k: 'couro', n: 4 }, { k: 'minerio_ferro', n: 6 }, { k: 'carvao', n: 2 }];
    ok(!lojaDaVoltaBot(ctx, b, casa) && s.lojaVoltas.maya.evoluir === 1, 'com o material no Baú do Clã (a barra sai do minério): vai para casa evoluir');
    ctx.motivoEvoluirAmiga = () => 'nivel'; ok(lojaDaVoltaBot(ctx, b, casa)?.k === B.k, 'sem a profissão para evoluir: vende na aliada');
    Object.assign(ctx, { pecaEvoluirAmiga: pe, motivoEvoluirAmiga: mo, bauDoCla: bc, fixoClaNpc: fx, claDoRecruta: cr }); b.prog.mochila[0] = { k: 'chapeu', r: 0, n: 1 };
  }
  b.ia.lojasSeguidas = LOJA_ALIADA_BOT.seguidas; ok(!lojaDaVoltaBot(ctx, b, casa), 'depois de várias paradas fora, vai para casa'); b.ia.lojasSeguidas = 0;
  ok(!lojaDaVoltaBot(ctx, b, { x: b.x + 60, z: b.z }), 'perto de casa: vai para casa');
  // andando de verdade
  ctx.grindAcabouAmiga = () => false; b.ia.av = { fase: 'voltar', c: null, coleta: null }; const o0 = b.prog.ouro;
  for (let i = 0; i < 20 * 180 && b.ia.av?.fase !== 'descansar'; i++) { s.passo(0.05); if (b.morto) { b.morto = false; b.vida = b.vidaMax; } }
  ok(b.ia.av?.fase === 'descansar' && Math.hypot(b.x - B.x, b.z - B.z) < 45, `andou até a cidade aliada e descansa lá (${Math.round(b.x - B.x)}, ${Math.round(b.z - B.z)} do centro)`);
  ok(b.prog.ouro !== o0 && b.prog.mochila.filter((o) => o?.k === 'chapeu').length < 5, `vendeu a mochila (${o0} -> ${b.prog.ouro})`);
  ok(Object.values(b.prog.equip).every((o) => !o || o.d === undefined || o.d > 50), 'e consertou a peça gasta (ou vestiu outra)');
  if (process.exitCode) console.log(JSON.stringify(b.prog.equip), JSON.stringify(b.evolucao?.slice(-3)));
  // a síntese dentro da Casa do Comércio
  const A = oficioAliadoBot(ctx, b, ['alquimia']); let fez = null; ctx.sintetizar = (j, m) => { fez = { perto: !!s.oficioCidadePerto(j.x, j.z, 'alquimia', 4.5) }; return true; };
  const av = { fase: 'sintese', sin: { k: 'runa_epica', x: A.x, z: A.z, porta: A.porta }, ate: s.tempo + 300 }; b.ia.av = av; b.ia.viagem = null;
  for (let i = 0; i < 20 * 200 && !fez; i++) { s.passo(0.05); if (b.morto) { b.morto = false; b.vida = b.vidaMax; } }
  ok(fez?.perto, `entrou na Casa do Comércio e chegou na alquimista (${Math.round(b.x - B.x)}, ${Math.round(b.z - B.z)})`);
}
// caçando em outro continente (Aurora), sem totem que sirva: a conta é pelo mar, e a cidade aliada do caminho ganha da casa longe
{
  const { ctx, b, B, s } = montar('dele'), casa = { x: 208, z: -360 };
  Object.assign(b, { x: 2205, z: 1517 }); b.y = s.terreno.altura(b.x, b.z);
  const c = custoViagemBot(ctx, b, casa);
  ok(Number.isFinite(c) && c > 2000, `de Aurora até a casa: viagem pelo mar (${Math.round(c)} m)`);
  ok(lojaDaVoltaBot(ctx, b, casa)?.k === B.k, 'de Aurora: vende na cidade aliada que fica no caminho');
  guardar(b.prog.mochila, { k: 'barquinho', n: 1 }); ctx.grindAcabouAmiga = () => false; ctx.pontoVilaAmiga = () => casa; s.inimigos.length = 0;
  b.ia.av = { fase: 'voltar', c: null, coleta: null }; const o0 = b.prog.ouro, t0 = s.tempo;
  for (let i = 0; i < 20 * 1100 && b.ia.av?.fase !== 'descansar'; i++) { s.passo(0.05); if (b.morto) { b.morto = false; b.vida = b.vidaMax; } }
  ok(b.ia.av?.fase === 'descansar' && Math.hypot(b.x - B.x, b.z - B.z) < 45 && b.prog.ouro > o0, `atravessou o mar, chegou e vendeu (${Math.round(s.tempo - t0)} s, ${o0} -> ${b.prog.ouro}; ${Math.round(b.x)}, ${Math.round(b.z)}, ${b.ia.av?.fase}, loja ${b.ia.av?.loja?.k})`);
}
{
  const { s, ctx, b, B, minha } = montar('outra');
  ok(!s.oficiosDaRaca(minha, ['ferreiro', 'loja', 'alquimia', 'mural', 'leilao']).some((o) => o.k === B.k), 'a cidade da outra raça não entra na lista');
  ok(lojaDaVoltaBot(ctx, b, ctx.pontoVilaAmiga(b))?.k !== B.k, 'e o bot não vende lá');
}
// Keingeam: a loja, a Guilda e a alquimista da cidade aliada, e o totem na viagem longa
{
  const W = mundo(), x = W.sessao(); x.ate = x.de + 10 * 3600e3; W.entrar();
  const s = W.s, j = W.k.j, p = j.prog; p.nivel = 45; p.ouro = 9000; s.aplicarStatus(j); j.vida = j.vidaMax;
  const B = cidade(s, 'j9', 'chama', LUGAR.x, LUGAR.z, [...PREDIOS, ['totem', -24, 24]]);
  Object.assign(j, { x: B.x + 90, z: B.z + 60 }); j.y = s.terreno.altura(j.x, j.z);
  ok(s.ferreiroKeingeam(j)?.k === B.k && s.pertoFuncaoKeingeam(j, 'loja')?.k === B.k, 'Keingeam: Ferraria e Vendinha da cidade aliada, a mais perto');
  ok(s.oficioKeingeam(j, ['mural'], K.jogo.missoes.muralLonge)?.k === B.k && s.leiloeiroKeingeam(j)?.k === B.k, 'Keingeam: o quadro da Guilda e o leilão dela');
  const CL = TOTENS.lista.find((t) => t.id === 'clareira'); p.totens = ['clareira'];
  Object.assign(j, { x: CL.x + 12, z: CL.z + 6 }); j.y = s.terreno.altura(j.x, j.z); j.leveRota = null;
  const alvo = { x: B.x + 30, z: B.z + 45 }, ouro = p.ouro; let foi = false; s.jogarKeingeam = (o) => { if (!o.vila && !foi && !o.leveRota) s.leveIrKein(o, alvo); };
  for (let i = 0; i < 20 * 90 && !foi; i++) { s.passo(0.05); foi = Math.hypot(j.x - B.x, j.z - B.z) < 60; }
  ok(foi && p.ouro < ouro, `Keingeam: foi de totem da Clareira para a cidade aliada, pagando (${ouro} -> ${p.ouro})`);
}
void CIDADE; process.exit(process.exitCode || 0);
