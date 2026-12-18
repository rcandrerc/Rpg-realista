// Dario, o segundo amigo virtual (André 2026-11-11): idêntico à Cecília e separado dela (terreno, mochila, ouro, amizade,
// gostos), os dois entram juntos e podem estar no time do André ao mesmo tempo. E "não vamos caçar" não chama ninguém.
// Uso: node ferramentas/testes/dario.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA, AMIGA, DARIO, TIME } from '../../shared/index.js';
import { loteNaBase } from './_lote-base.mjs';
import './_amizade-antiga.mjs'; // o time com a Cecília e o Dario é do jeito antigo (antes do soldado de 2026-11-22)
import './_relogio-fixo.mjs'; // relógio e sorte fixos: o mesmo resultado em máquina rápida ou lenta (CI)
import { CLAS_NPC_ORDENS } from '../../shared/dados.js'; CLAS_NPC_ORDENS.ligado = false; // aqui é a casa de cada um: sem as ordens do líder do clã (fazenda da base, André 2026-11-23)
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const d = s.adicionarJogador('andre', 'André', 'ruiva', {});
const dario = s.amigoIaDe(DARIO.id), cec = s.amigoIaDe(AMIGA.id);
ok(cec === s && dario && dario !== s && dario.AMIGA === DARIO, 'dois amigos virtuais: a Cecília e o Dario');
for (const x of s.amigosIa) x.amigaEntrar('andre');
const a = s.amiga, b = dario.amiga;
ok(a && b && a !== b && a.id === AMIGA.id && b.id === DARIO.id && b.bot, 'os dois entram com o dono');
// André 2026-11-22: as casas ficam nos lotes da base da Guarda da Chama (o Dario, líder, no lote 1)
const La = loteNaBase(s, cec), Lb = dario.loteDaAmiga(true);
ok(La && Lb && La !== Lb && Lb.dono === DARIO.conta && Lb.def.id.endsWith('_1') && Lb.def.baseK === La.def.baseK, `lotes separados na base do clã: ${La?.def.id} e ${Lb?.def.id}`);
ok(Lb.def.x1 <= La.def.x0 || Lb.def.x0 >= La.def.x1 || Lb.def.z1 <= La.def.z0 || Lb.def.z0 >= La.def.z1, 'os terrenos não se sobrepõem');
ok(b.prog !== a.prog && b.prog.mochila !== a.prog.mochila, 'mochila e ouro de cada um');
const f = s.foto().jogadores.find((j) => j.id === DARIO.id);
ok(f && f.visual === 'cabelo_m' && f.bot === 1, 'na foto: corpo masculino, bot');
// cada um levanta a própria casa (começa do zero)
for (let i = 0; i < 20 * 900; i++) s.passo(0.05);
ok(La.pecas.length === AMIGA.casa.length && Lb.pecas.length === DARIO.casa.length, `casas inteiras: ${La.pecas.length} e ${Lb.pecas.length}`);
// time com os dois ao mesmo tempo
const perto = (o) => Object.assign(d, { x: o.x + 1, z: o.z });
const rnd = Math.random; Math.random = () => 0;
perto(a); s.conversaAmiga('andre', { acao: 'time' });
perto(b); dario.conversaAmiga('andre', { acao: 'time' });
Math.random = rnd;
ok(a.time && b.time && a.time === d.time && b.time === d.time && d.time.membros.length === 3 && TIME.max >= 3, `time com os dois: ${d.time?.membros.length} pessoas (máximo ${TIME.max})`);
// amizade e gostos separados
const amzA = a.amizade; dario.gostoAmiga(d, 'pescar');
ok(a.amizade === amzA && !(a.gostos?.[d.conta]?.pescar) && b.gostos[d.conta].pescar === 1, 'gostos de cada um');
// "Amigos virtuais" mostra os dois depois que ele pediu e os dois aceitaram (André 2026-11-16: amizade conquistada)
// (o pedido tocando neles está em amizade-conquistada.mjs; aqui no time eles podem estar lutando, então já vêm aceitos)
a.amigosDe = { [d.conta]: 1 }; b.amigosDe = { [d.conta]: 1 };
const ev0 = s.eventos.length; s.enviarAmigos(d);
const am = s.eventos.slice(ev0).find((e) => e.t === 'amigos' && e.para === 'andre');
ok(am?.virtuais?.length >= 2 && am.virtuais.some((v) => v.c === DARIO.conta && v.time) && am.virtuais.some((v) => v.c === 'a:cecilia'), 'os dois em "Amigos virtuais" (com os aventureiros), Dario no time');
// mensagem privada para o Dario vai para ele (o servidor escolhe pelo alvo)
ok(s.chat('andre', { canal: 'pm', para: DARIO.conta, texto: 'e aí' }), 'mensagem privada para o Dario');
// "não vamos caçar" (André 2026-11-11)
ok(s.assuntoAmiga('não vamos caçar') === 'naoAcao' && s.assuntoAmiga('Não, vamos caçar!') === 'time' && s.assuntoAmiga('hoje não quero pescar') === 'naoAcao' && s.assuntoAmiga('não sai do time') === 'naoAcao' && s.assuntoAmiga('bora caçar') === 'time', '"não" antes do pedido cancela a ação');
// sair do time de um não tira o outro
perto(b); dario.conversaAmiga('andre', { acao: 'sair' });
for (let i = 0; i < 20; i++) s.passo(0.05);
ok(!b.time && a.time && d.time === a.time, 'Dario saiu do time, Cecília continua');
// guarda e sai junto com o dono
for (const x of s.amigosIa) x.guardarAmiga();
const salvos = s.npcsParaSalvar(); // o save de todos fica na tabela mundo (André 2026-11-22)
ok(salvos.find((o) => o.id === DARIO.id)?.dados?.prog && salvos.find((o) => o.id === AMIGA.id)?.dados?.prog !== salvos.find((o) => o.id === DARIO.id)?.dados?.prog, 'o progresso do Dario vai para o save dele, separado da Cecília');
for (const x of s.amigosIa) x.amigaSair('andre');
ok(!s.amiga && !dario.amiga && !s.jogadores.has(DARIO.id), 'os dois saem com o dono');

// ---------- morte (André 2026-11-11): 5% do XP do nível atual para todos, e os amigos consertam sozinhos no Tomás ----------
{
  const { penalidadeMorte, durab } = await import('../../shared/progresso.js');
  const p = { ouro: 1000, xp: 400, nivel: 7, equip: { corpo: { k: 'peitoral', r: 1 } }, mochila: [] };
  const pen = penalidadeMorte(p);
  ok(pen.xp === 20 && p.xp === 380 && p.nivel === 7 && p.ouro === 1000, `morrer: -5% do XP do nível (${pen.xp}), ouro igual (André 2026-11-18), nível igual`);
  const p0 = { ouro: 0, xp: 0, nivel: 3, equip: {}, mochila: [] }; penalidadeMorte(p0);
  ok(p0.xp === 0 && p0.nivel === 3, 'sem XP no nível: não cai de nível');
  const s4 = new Simulacao(MAPA_CLAREIRA);
  s4.adicionarJogador('andre', 'André', 'ruiva', {});
  const dar4 = s4.amigoIaDe(DARIO.id); dar4.amigaEntrar('andre');
  const b4 = dar4.amiga;
  b4.prog.equip.corpo.d = 0; b4.prog.equip.pes.d = 60; b4.prog.ouro = 5000;
  const ouro0 = b4.prog.ouro, n = dar4.consertoAmiga(b4);
  ok(n === 2 && durab(b4.prog.equip.corpo) === 100 && durab(b4.prog.equip.pes) === 100 && b4.prog.ouro < ouro0, `Dario consertou ${n} peças com o ouro dele (${ouro0 - b4.prog.ouro})`);
  b4.prog.equip.corpo.d = 0; b4.prog.ouro = 0;
  ok(dar4.consertoAmiga(b4) === 0 && durab(b4.prog.equip.corpo) === 0, 'sem ouro não conserta (nada de graça)');
}

// ---------- caiu no time (André 2026-11-11: "quando o bot morre, ele sai do meu time. Eu não quero") ----------
{
  const s5 = new Simulacao(MAPA_CLAREIRA);
  const d5 = s5.adicionarJogador('andre', 'André', 'ruiva', {});
  const dar5 = s5.amigoIaDe(DARIO.id);
  for (const x of s5.amigosIa) x.amigaEntrar('andre');
  const a5 = s5.amiga, b5 = dar5.amiga;
  const rnd = Math.random; Math.random = () => 0;
  Object.assign(d5, { x: a5.x + 1, z: a5.z }); s5.conversaAmiga('andre', { acao: 'time' });
  s5.ganharRep(d5, 'chama', 2000); // líder de outro clã no time: reputação com o clã dele (André 2026-12-04, shared/reputacao.js)
  Object.assign(d5, { x: b5.x + 1, z: b5.z }); dar5.conversaAmiga('andre', { acao: 'time' });
  Math.random = rnd;
  ok(a5.time && b5.time && d5.time.membros.length === 3, 'os dois no time antes de cair');
  b5.prog.ouro = 5000; b5.prog.mochila = b5.prog.mochila.map((o) => (o?.k === 'pocao' ? null : o));
  s5.morrer(b5); s5.morrer(a5);
  for (let i = 0; i < 20; i++) s5.passo(0.05);
  ok(b5.morto && a5.morto && b5.time === d5.time && a5.time === d5.time && d5.time.membros.length === 3, 'caídos, continuam no time');
  for (let i = 0; i < 20 * 15; i++) s5.passo(0.05);
  ok(!b5.morto && !a5.morto && b5.time === d5.time && a5.time === d5.time, 'levantaram e continuam no time');
  ok(!b5.prog.mochila.some((o) => o?.k === 'pocao'), 'Dario não compra poção ao cair: só a do drop (André 2026-12-02)');
}
