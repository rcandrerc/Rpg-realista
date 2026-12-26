// "Cidade", "vila", "base" e "casa" são do jogo, com o que falta de verdade (André 2026-12-25: "ele misturou o assunto... falei,
// não, a vila, a cidade do jogo"). Frases inventadas, nunca as conversas dele. Uso: node ferramentas/testes/keingeam-dacidade.mjs
import { ok, K, mundo, cidadePronta, prontos } from './_keingeam-mundo-base.mjs';
import { promptKeingeam } from '../../server/keingeam-ia.js';

const W = mundo(); W.entrar(); const k = W.k, S = W.s, mo = k.j.prog.mochila, poe = (q, n) => { mo[mo.findIndex((o) => !o)] = { k: q, n }; };
cidadePronta(W, [['lenhador', 20, 0, 0], ['pedreira', -20, 0, 0], ['casa', 0, 24, 0], ['casa', 12, 24, 0]]); k.j.prog.ouro = 20000; poe('lenha', 130); poe('pedra', 90); k.cab.s.cla = k.j.prog.cla.n;
k.cab.privado = [{ id: 'x', re: '\\b(casa|cidade)\\b', resumo: 'x', falas: ['Lembrança da casa antiga.'], seguir: ['E aí?'], puxa: [] }]; // nem a lembrança trancada toma o assunto
let t = S.agoraKein(); const P = k.cab.pessoa('y', 'Yukmei'); Object.assign(P, { amigo: true, apreco: 120, conhece: true });
const diz = (texto, min = 0.5) => { t += min * 60e3; k.cab.s.online = true; const r = k.cab.ouvir('y', 'Yukmei', texto, t, S.ctxConversa()); return r?.fala || ''; }, nova = (x) => diz(x, 30);
const REAL = /lago|quintal|Aracaju|casa nova|obra acabou|Lembrança/i, ferro = (f) => /15 barras de ferro/.test(f) && !REAL.test(f);
for (const f of ['sua cidade está precisando de alguma coisa?', 'a cidade ta precisando de algo?', 'ta precisando de algo na tua cidade?', 'o que falta pra tua cidade?', 'tua vila precisa de quê?', 'sua base precisa de material?', 'o que ta faltando pra subir a cidade?', 'sua casa ta precisando de algo?', 'precisa de ferro pra base?', 'falta muito pra subir a base?', 'quer material pra cidade?', 'ta precisndo de algo na ciadde?'])
  { const r = nova(f); ok(P.disse === 'cidade' && ferro(r), `${f} -> ${r}`); }
for (const f of ['como ta a cidade?', 'e a vila?', 'como ta a sua casa?', 'e a casa?', 'qual a tua cidade?', 'onde fica a tua cidade?']) { const r = nova(f); ok(P.disse === 'cidade' && !REAL.test(r), `${f} -> ${r}`); }
// da vida real quando a frase deixa claro
for (const [f, q] of [['onde vc mora?', 'mora'], ['e a casa nova?', 'casaNova'], ['como ficou o lago da casa?', 'casaNova'], ['a cidade onde tu mora é boa?', '']]) { k.cab.privado = []; const r = nova(f); ok(P.disse !== 'cidade' && (!q || P.disse === q), `${f} -> ${P.disse}: ${r}`); }
// corrigiu: troca na hora, e responde o que tinha sido perguntado
for (const c of ['não, a cidade do jogo', 'não, a vila, a cidade do jogo', 'to falando da cidade do jogo', 'a do jogo']) { nova('e a obra, precisa de alguma ajuda aí?'); const r = diz(c); ok(P.disse === 'cidade' && ferro(r) && /jogo/.test(r), `${c} -> ${r}`); }
nova('como ta a sua casa?'); { const r = diz('não, a casa de verdade'); ok(P.disse === 'casaNova', `não, a casa de verdade -> ${r}`); }
// sem dizer cidade: falta de menos de um dia ele não conta (André 26/12, keingeam-pedido-dele.mjs)
{ const r = nova('precisa de alguma coisa?'); ok(P.disse === 'precisaNada', `precisa de alguma coisa? -> ${r}`); }
// segue no assunto
nova('como ta a cidade?'); { const a = diz('e pedra?'), b = diz('falta ferro ainda?'); ok(P.disse === 'cidade' && /pedra/i.test(a) && ferro(b), `e pedra? -> ${a} | falta ferro ainda? -> ${b}`); }
// o estado é o de agora: chegou o ferro, a resposta muda; faltam casas, não diz que sobe só com o ferro
poe('barra_ferro', 15); { const r = nova('a cidade ta precisando de algo?'); ok(!/ferro/.test(r) && P.disse === 'cidade', `com o ferro -> ${r}`); }
S.cidadeDe(S.baseDe(k.j)).pr.splice(2); { const r = nova('a cidade ta precisando de algo?'); ok(/casas/.test(r), `sem as casas -> ${r}`); }
mo[mo.findIndex((o) => o?.k === 'barra_ferro')] = null; for (let i = 0; i < 6; i++) { const r = nova('o que falta pra tua cidade?'); ok(!/ela sobe/.test(r) && ferro(r), r); }
// com a IA ligada: ela recebe a cidade de verdade, sem a casa da vida real, e se fugir do assunto vale a fala das regras
{ const o = prontos(S, S.adicionarJogador('A', 'Yukmei', undefined, { conta: 1, testador: true })); o.x = k.j.x + 2; o.z = k.j.z; k.cab.s.ia = { on: true }; let foi, volta; S.falaIaKein = async (d) => { foi = d; return volta(d); }; const sai = []; S.dizerKeingeam = (c, f) => { sai.push(f); };
  const manda = async (texto, v) => { volta = v; S.ouvirKeingeam({ canal: 'pm', alvo: K.conta, c: o.conta, nome: 'Yukmei', texto }); await new Promise((r) => setTimeout(r, 0)); return sai.at(-1); };
  k.cab.pessoa(o.conta, 'Yukmei').irmao = true;
  const a = await manda('tua cidade ta precisando de algo?', () => 'Tá pronta a casa nova, falta só o lago!'); ok(foi.daCidade && !foi.livre && ferro(a), `IA foi para a vida real: ${a}`);
  const s = promptKeingeam({ ...foi, passado: ['Segredo.'] }).sistema; ok(/15 barra de ferro/.test(s) && !/Segredo|lago natural/.test(s) && /DO JOGO/.test(s), 'a IA lê a cidade do jogo, sem a vida real');
  const b = await manda('tua cidade ta precisando de algo?', () => 'Falta 40 barras de ferro'); ok(!/40/.test(b), 'número inventado pela IA não sai');
  const c = await manda('tua cidade ta precisando de algo?', () => 'Pô, ferro demais, 15 barras de ferro ainda'); ok(/^Pô/.test(c), 'IA dentro do assunto: vale a dela'); }
console.log('keingeam-dacidade: fim');
