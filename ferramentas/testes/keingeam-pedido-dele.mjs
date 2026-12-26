// O que ELE pediu e o que falta a ele (André 2026-12-26: "ele me pediu algo, eu falei que ia ver depois, perguntei o que era e ele
// não lembrava"; "se ele conseguir ele fala que já se virou, se não fala quanto ainda precisa... se passar de um dia, senão está
// tranquilo, pra não virar um pedinte"). Frases inventadas, nunca as conversas dele. Uso: node ferramentas/testes/keingeam-pedido-dele.mjs
import { ok, K, mundo, cidadePronta, prontos } from './_keingeam-mundo-base.mjs';
import { Keingeam } from '../../shared/keingeam.js';
import { ensaiar } from '../keingeam/ensaio-pedido.mjs';

const DIA = 864e5, MIN = 60e3;
// 1. o ensaio: cada grupo com 98% ou mais
{ const { tot, erros } = ensaiar(2); for (const [g, [a, b]] of Object.entries(tot)) ok(a / (a + b) >= 0.98, `ensaio, ${g}: ${a} certas, ${b} erradas${b ? '\n' + erros[0] : ''}`); }

// 2. no jogo, com a cidade e o equipamento de verdade
const W = mundo(); W.entrar(); const k = W.k, S = W.s, mo = k.j.prog.mochila, poe = (q, n) => { mo[mo.findIndex((o) => !o)] = { k: q, n }; };
cidadePronta(W, [['lenhador', 20, 0, 0], ['pedreira', -20, 0, 0], ['casa', 0, 24, 0], ['casa', 12, 24, 0]]); k.j.prog.ouro = 20000; poe('lenha', 130); poe('pedra', 90); k.cab.s.cla = k.j.prog.cla.n;
for (const l of ['corpo', 'cabeca', 'pernas', 'pes', 'espada', 'cajado']) k.j.prog.equip[l] ||= { k: 'x', r: 0, e: 0 };
let t = S.agoraKein(); const P = k.cab.pessoa('y', 'Yukmei'); Object.assign(P, { amigo: true, apreco: 120, conhece: true });
const ve = () => k.cab.atualizarFaltas(S.oQueFaltaKeingeam(), t), diz = (texto, min = 0.5) => { t += min * MIN; k.cab.s.online = true; ve(); return k.cab.ouvir('y', 'Yukmei', texto, t, S.ctxConversa())?.fala || ''; };
ve(); ok(Object.keys(k.cab.s.faltas).join() === 'barra_ferro', `falta só o ferro: ${Object.keys(k.cab.s.faltas)}`);
{ const r = diz('precisa de alguma coisa?'); ok(P.disse === 'precisaNada', `falta de hoje: está tranquilo -> ${r}`); }
t += DIA; { const r = diz('tá precisando de algo?'); ok(P.disse === 'precisaLista' && /15 barras de ferro/.test(r), `falta há mais de um dia: diz -> ${r}`); }
{ const r = diz('vou ver'); ok(P.disse === 'favorDepois', `vou ver -> ${r}`); }
diz('subi de nível'); diz('tá chovendo aí?'); poe('barra_ferro', 9);
{ const r = diz('o que era que tu queria mesmo?'); ok(P.disse === 'pediuFalta' && /\b6 barras de ferro/.test(r), `conseguiu uma parte: diz quanto ainda falta -> ${r}`); }
poe('barra_ferro', 6); { const r = diz('o que tu tava precisando mesmo?', 30); ok(P.disse === 'pediuFaltaJa' && /ferro/.test(r), `conseguiu: já se virou -> ${r}`); }
{ const r = diz('precisa de algo?', 30); ok(P.disse === 'precisaNada', `não falta nada -> ${r}`); }
// a falta que some e volta conta do zero
for (let i = mo.length - 1; i >= 0; i--) if (mo[i]?.k === 'barra_ferro') mo[i] = null; { const r = diz('precisa de algo?', 30); ok(P.disse === 'precisaNada', `faltou de novo agora -> ${r}`); }
// perguntou da cidade: conta o que falta na cidade, mesmo de hoje
{ const r = diz('tua cidade precisa de alguma coisa?', 30); ok(P.disse === 'cidade' && /ferro/.test(r), `cidade -> ${r}`); }

// 3. pediu uma bota: o pedido já feito vale antes de um dia; ganhou, já se virou; um lembrete só; sobrevive ao reinício
{ k.j.prog.equip.pes = null; P.quis = null; P.esperando = null; k.cab.precisa = { tipo: 'equip', coisa: 'bota' }; k.cab.s.favorT = 0; k.cab.s.dia.pediu = {}; k.cab.s.humor = 0.2;
  ok(k.cab.pedirFavor(P, t)?.fala.includes('bota'), 'pediu a bota'); diz('depois eu vejo');
  { const r = diz('tu precisa de algo?', 20); ok(/bota/.test(r) && !/ferro/.test(r), `o que já pediu ele diz, o que falta só hoje não -> ${r}`); } diz('depois eu vejo');
  const salvo = new Keingeam(JSON.parse(JSON.stringify(k.cab.s)), 1); salvo.s.online = true; { const r = salvo.ouvir('y', 'Yukmei', 'o que tu queria mesmo?', t + MIN, {}); ok(/bota/.test(r?.fala || ''), `depois do reinício -> ${r?.fala}`); }
  k.j.prog.equip.pes = { k: 'botas', r: 0, e: 0 }; const r = diz('o que era que tu tinha pedido?', 30); ok(/(Ja)$/.test(P.disse), `já tem a bota -> ${r}`); }
{ P.quis = { tipo: 'equip', coisa: 'bota', t }; k.j.prog.equip.pes = null; P.quis.depois = t; P.esperando = null; P.magoa = 0; P.ultima = t;
  ok(!k.cab.cobrarPedido(P, t + 30 * MIN), 'não cobra logo'); ok(k.cab.cobrarPedido(P, t + 130 * MIN)?.fala, 'cobra uma vez'); P.esperando = null; ok(!k.cab.cobrarPedido(P, t + 600 * MIN), 'e nunca mais'); }

// 3b. pedido salvo há quase 3 dias: já resolvido = nunca pede nem cobra, e perguntado diz que já se virou; ainda falta = diz; passou de 3 dias = esqueceu
for (const [tem, dias, quer] of [[true, 2.9, /Ja$/], [false, 2.9, /^pediuEquip$/], [true, 0.2, /Ja$/], [true, 3.2, /Esqueci$/], [false, 3.2, /Esqueci$/]]) {
  k.j.prog.equip.pes = tem ? { k: 'botas', r: 0, e: 0 } : null; const novo = () => { P.quis = { tipo: 'equip', coisa: 'bota', t: t - dias * DIA, depois: t - dias * DIA + MIN }; P.esperando = null; P.livre = null; }; novo(); k.cab.precisa = null; k.cab.s.online = true;
  const falou = []; if (tem || dias > 3) for (let i = 0; i < 400; i++) { P.encontro = { de: 0, fala: 0, quer: true }; P.visto = t + i * 3 * MIN; const f = k.cab.puxarAssunto({ conta: 'y', online: true }, t + i * 3 * MIN); if (f) falou.push(f.fala); P.esperando = null; }
  ok(!falou.some((f) => /bota/i.test(f)), `${dias} dias, ${tem ? 'já tem' : 'ainda falta'}: não pede nem cobra (${falou.length} falas)`);
  novo(); P.passado = null; const r = diz('o que era que tu tinha me pedido?'); ok(quer.test(P.disse), `${dias} dias, ${tem ? 'já tem' : 'ainda falta'} -> ${r}`); }

// 4. as últimas falas: a pergunta solta dele também; e o que ele não pediu, não inventa
{ const c = new Keingeam(null, 9), T = t; c.acordar(T); c.s.online = true; const Q = c.pessoa('a', 'Ana'); Object.assign(Q, { amigo: true, conhece: true });
  c.ouvir('a', 'Ana', 'boa', T, {}); c.s.chat = [{ t: T, para: 'Ana', disse: 'Que horas você sai hoje?', chave: 'pergunta' }, { t: T, para: 'Bia', disse: 'Tu tem cachorro?', chave: 'pergunta' }, { t: T, de: 'Ana', ouviu: 'pera' }];
  const r = c.ouvir('a', 'Ana', 'o que tu perguntou?', T + MIN, {}); ok(/Que horas você sai hoje/.test(r.fala), `a pergunta dele -> ${r.fala}`);
  c.s.chat = []; const n = c.ouvir('a', 'Ana', 'o que tu me pediu?', T + 9 * MIN, {}); ok(Q.disse === 'naoPedi', `não pediu nada -> ${n?.fala}`); }

// 5. com a IA ligada: ela lê o pedido, e o que ele falou por conta própria; número inventado não sai
{ const o = prontos(S, S.adicionarJogador('A', 'Yukmei', undefined, { conta: 1, testador: true })); o.x = k.j.x + 2; o.z = k.j.z; k.cab.s.ia = { on: true }; k.cab.s.online = true; const R = k.cab.pessoa(o.conta, 'Yukmei'); Object.assign(R, { amigo: true, irmao: true, conhece: true });
  let foi; S.falaIaKein = async (d) => { foi = d; return 'Falta 99 barras de ferro'; }; const sai = []; S.dizerKeingeam = (c, f) => { sai.push(f); };
  t = S.agoraKein(); k.j.prog.equip.pes = null; k.cab.guardarPedido(R, 'equip', 'bota', t); S.fazerKeingeam({ conta: o.conta, fala: 'Tô sem bota ainda. Tu tem sobrando?' }, t);
  S.ouvirKeingeam({ canal: 'pm', alvo: K.conta, c: o.conta, nome: 'Yukmei', texto: 'o que era mesmo?' }); await new Promise((r) => setTimeout(r, 0));
  ok(foi.pedido?.coisa === 'bota' && foi.chat.some((e) => /sem bota/.test(e.disse || '')), 'a IA lê o pedido dele'); ok(/bota/.test(sai.at(-1)) && !/99/.test(sai.at(-1)), `número inventado não sai -> ${sai.at(-1)}`); }
console.log('keingeam-pedido-dele: fim');
