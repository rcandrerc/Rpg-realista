// IA do Keingeam (André 24/12): desligada até ele ligar, só com ele, conta as respostas do dia, cai nas falas prontas quando
// acaba, e as lembranças trancadas só vão para a IA na conversa privada com ele (autorizado em 24/12) e nunca ficam em registro. A rede aqui é de mentira: nada sai daqui.
import assert from 'node:assert/strict';
import { falaIaKeingeam, estadoIaKeingeam, promptKeingeam } from '../../server/keingeam-ia.js';
import { KEINGEAM } from '../../shared/dados.js';
import { mundo, prontos } from './_keingeam-mundo-base.mjs';

const K = KEINGEAM, C = K.ia, chave = () => 'chave-de-mentira', dados = { nome: 'Yukmei', texto: 'onde dropa ferro?', fala: 'No Desfiladeiro, eu acho.', humor: 0, apreco: 100, amigo: true };
const pedidos = []; let responde;
globalThis.fetch = async (url, o) => { const q = String(url).includes('google') ? 'gemini' : 'groq'; pedidos.push({ q, corpo: o.body }); return responde(q); };
const ok = (q, fala = 'resposta da IA') => { const t = JSON.stringify({ fala }); return { ok: true, status: 200, json: async () => (q === 'gemini' ? { candidates: [{ content: { parts: [{ text: t }] } }] } : { choices: [{ message: { content: t } }] }) }; };
const nega = (texto) => ({ ok: false, status: 429, text: async () => texto });

// 1. desligada: nenhum pedido
responde = ok; assert.equal(await falaIaKeingeam(dados, { on: false }, chave), null); assert.equal(await falaIaKeingeam(dados, undefined, chave), null); assert.equal(pedidos.length, 0, 'desligada não chama ninguém');
// 2. ligada: responde e conta no dia
const ia = { on: true }, total = C.dia.gemini + C.dia.groq;
assert.equal(await falaIaKeingeam(dados, ia, chave), 'resposta da IA'); assert.deepEqual(estadoIaKeingeam(ia, Date.now(), chave), { on: true, chave: true, total, resta: total - 1 });
// 3. limite do minuto: passa ao Groq sem dar o dia por perdido; limite do dia: zera o Gemini
responde = (q) => (q === 'gemini' ? nega('GenerateRequestsPerMinutePerProject') : ok(q)); assert.equal(await falaIaKeingeam(dados, ia, chave), 'resposta da IA'); assert.equal(ia.usos.gemini, 2);
responde = (q) => (q === 'gemini' ? nega('GenerateRequestsPerDayPerProjectPerModel-FreeTier') : ok(q)); await falaIaKeingeam(dados, ia, chave); assert.equal(ia.usos.gemini, C.dia.gemini);
// 4. acabou tudo: nem tenta, e volta no dia seguinte
ia.usos.groq = C.dia.groq; pedidos.length = 0; assert.equal(await falaIaKeingeam(dados, ia, chave), null); assert.equal(pedidos.length, 0); assert.equal(estadoIaKeingeam(ia, Date.now(), chave).resta, 0);
assert.equal(estadoIaKeingeam(ia, Date.now() + 25 * 3600e3, chave).resta, total, 'no dia seguinte volta tudo');
assert.equal(estadoIaKeingeam({ on: true }, Date.now(), () => '').chave, false, 'sem chave no servidor o botão avisa');
// 5. o que vai para a IA: a resposta já decidida e só a parte do passado que tem a ver com o assunto
const p = promptKeingeam(dados).sistema; assert.ok(p.includes(dados.fala)); assert.ok(!/Raimundo|clínica|Aquiles|surfavam/.test(p), 'assunto de jogo: nada da família');
assert.match(promptKeingeam({ ...dados, texto: 'como tá o cachorro?' }).sistema, /Aquiles/);
assert.match(promptKeingeam({ ...dados, passado: ['A pipoca queimou.'], livre: true }).sistema, /Aquiles[\s\S]*A pipoca queimou/, 'no privado com o irmão: o passado inteiro');
// 6. no jogo: só com a conta do André, e nada de lembrança trancada
{
  const w = mundo(); w.entrar(); const k = w.k, j = k.j, foi = [];
  const gente = (id, nome, conta, testador) => { const a = prontos(w.s, w.s.adicionarJogador(id, nome, undefined, { conta, testador })); a.x = j.x + 2; a.z = j.z; return a; };
  const dono = gente('A', 'Yukmei', 1, true); gente('B', 'Ana', 2, false);
  w.s.falaIaKein = async (d) => { foi.push(d); return 'dito pela IA'; };
  k.cab.privado = [{ id: 'x', re: '\\bpipoca\\b', resumo: 'A pipoca queimou.', falas: ['Segredo da pipoca.'], seguir: ['E a panela?'], puxa: [] }];
  const manda = (id, conta, nome, texto, canal = 'pm') => { const m = { canal, alvo: K.conta, c: conta, nome, texto, ouvem: [K.conta], membros: [K.conta] }; w.s.ouvirKeingeam(m); w.segundos(20); };
  manda('A', 'c1', 'Yukmei', 'onde dropa tecido?'); assert.equal(foi.length, 0, 'desligada: a IA não entra');
  k.cab.s.ia = { on: true };
  manda('B', 'c2', 'Ana', 'onde dropa tecido?'); assert.equal(foi.length, 0, 'outro jogador: sem IA');
  manda('A', 'c1', 'Yukmei', 'tudo bem?'); assert.ok(foi.length === 1 && foi[0].passado.includes('A pipoca queimou.') && !foi[0].livre, 'no privado com o André: IA com o passado');
  manda('A', 'c1', 'Yukmei', 'lembra da pipoca?'); assert.ok(foi.length === 2 && foi[1].livre && foi[1].fala.includes('Segredo'), 'lembrança: a IA conta com a memória');
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(!/pipoca/i.test(JSON.stringify([k.cab.s.chat, k.cab.s.log])), 'lembrança não fica em registro');
  manda('A', 'c1', 'Yukmei', 'e aí, beleza?', 'time'); assert.ok(foi.length === 3 && foi[2].passado === null && !/pipoca/i.test(JSON.stringify(foi[2])), 'no time (outros leem): sem lembrança trancada, nem no histórico');
}
console.log('IA do Keingeam: desligada, contagem do dia, queda para as falas prontas e privacidade ok');
