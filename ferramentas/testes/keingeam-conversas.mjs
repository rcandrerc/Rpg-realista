// Conversas do Keingeam (André 24/12): o simulado de conversas não pode piorar, o que ele diz do jogo bate com os dados de
// hoje, e as lembranças trancadas só saem para o irmão, no privado e sem ficar em registro. Aqui só tem lembrança inventada.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { simularConversas } from '../keingeam/conversas.mjs';
import { Keingeam, lerRecado } from '../../shared/keingeam.js';
import { limpa } from '../../shared/keingeam-entende.js';
import { saber } from '../../shared/keingeam-sabe.js';
import { DUNGEONS, BOSSES_MUNDO, DROPS, TIPOS_INIMIGO, CLA } from '../../shared/dados.js';
import { lerPassado } from '../../server/keingeam-passado.js';
import SELADOS from '../../server/segredos-selados.json' with { type: 'json' };

// 1. o simulado: nota mínima por lote (as notas de 24/12 com folga); lote d e e entraram depois dos consertos
for (const [lote, minimo] of [['a', 0.93], ['b', 0.88], ['c', 0.86], ['d', 0.86], ['e', 0.86], ['f', 0.92], ['g', 0.88], ['h', 0.88], ['i', 0.85], ['j', 0.88], ['k', 0.85], ['l', 0.83], ['m', 0.85], ['n', 0.85], ['jogo', 0.93]]) {
  const R = simularConversas(lote, 2, 3); assert.ok(R.nota >= minimo, `lote ${lote}: ${(R.nota * 100).toFixed(1)}% no assunto, mínimo ${minimo * 100}%`);
  console.log(`lote ${lote}: ${(R.nota * 100).toFixed(1)}% no assunto (${R.respostas} respostas)`);
}

// 2. conhecimento do jogo: sai dos dados, curto, e o que está acima do nível dele ele não finge que fez
const ele = { nivel: 44, cla: { nv: 1 }, viveu: { dungeon: {}, boss: {} } }, diz = (q, e = ele, a = null) => saber(q, e, a)?.falas.join(' ') || '';
for (const D of DUNGEONS) { const f = diz(`que nível é ${D.nome}?`); assert.match(f, new RegExp(`\\b${D.corrida.nivel}\\b`), `${D.nome}: ${f}`); }
for (const B of Object.values(BOSSES_MUNDO)) if (!B.dg) assert.match(diz(`onde fica ${B.nome}?`), new RegExp(`\\b${B.nivel}\\b`), B.nome);
const longe = DUNGEONS.at(-1); assert.ok(longe.corrida.nivel > 60 && /nunca fui|ouvi falar/i.test(diz(`conhece ${longe.nome}?`)), 'dungeon acima do nível dele: não foi');
assert.match(diz(`já fez ${DUNGEONS[0].nome}?`), /ainda não|nunca fui/i, 'não venceu ainda: diz que não fez');
assert.match(diz(`já fez ${DUNGEONS[0].nome}?`, { ...ele, viveu: { dungeon: { [DUNGEONS[0].id]: 1 }, boss: {} } }), /já fiz|conheço/i, 'venceu: diz que fez');
const melhor = ['puglin', 'lobo', 'imp', 'golem', 'golem_pedra', 'maw'].sort((a, b) => (DROPS[b].mat?.tecido?.[0] || 0) - (DROPS[a].mat?.tecido?.[0] || 0))[0];
assert.ok(diz('onde dropa tecido?').includes(TIPOS_INIMIGO[melhor].nome), 'tecido: o bicho que mais dá');
assert.ok(diz('com que nível funda clã?').includes(String(CLA.fundarNv)));
for (const q of ['qual seu nível?', 'onde você tá?', 'como tá a cidade?', 'bora caçar?', 'você tem cachorro?']) assert.equal(saber(q, ele), null, `"${q}" não é pergunta de jogo`);
for (const D of DUNGEONS) for (const f of saber(`conhece ${D.nome}?`, ele).falas) assert.ok(f.length <= 110, `curto, não enciclopédia: ${f}`);

{ const k = new Keingeam(null, 1); k.anotar(1, 'dungeon', `venceu a ${DUNGEONS[0].nome}`); assert.equal(k.jaViveu().dungeon[DUNGEONS[0].id], 1, 'o que venceu antes do registro vem do diário'); }

// 3. lembranças: só com o irmão, sempre no privado, e o texto não fica no registro nem no diário
const T = Date.parse('2026-12-28T23:00:00Z'), INVENTADA = [{ id: 'x', re: '\\bbalao verde\\b', falas: ['Lembrança inventada do balão verde.'], seguir: ['Segue o balão.'] }, { id: 'y', re: '\\bselos? de carta\\b', falas: ['Gosto de selo de carta.'], todos: true }];
const novo = () => { const k = new Keingeam(null, 5); k.acordar(T); k.s.dia.sessoes = [{ de: T - 3600e3, ate: T + 3 * 3600e3, o: 'cacar' }]; k.s.online = true; k.s.mundo = true; k.privado = lerPassado(JSON.stringify(INVENTADA)); return k; };
{ const k = novo(), f = k.ouvir('a', 'Yukmei', 'lembra do balão verde?', T);
  assert.match(f.fala, /balão verde/); assert.equal(f.privado, true, 'só no privado');
  const g = k.ouvir('a', 'Yukmei', 'kkkk', T + 30e3); assert.match(g.fala, /Segue o balão/); assert.equal(g.privado, true);
  assert.doesNotMatch(JSON.stringify(k.s), /balão verde|balao verde|Segue o bal/i, 'nem o que ele disse nem o que ouviu fica salvo');
  const o = k.ouvir('b', 'Bruno', 'lembra do balão verde?', T + 60e3); assert.doesNotMatch(o?.fala || '', /balão/i, 'outro jogador não ouve a lembrança');
  const h = k.ouvir('b', 'Bruno', 'gosta de selo de carta?', T + 90e3); assert.match(h.fala, /selo de carta/); assert.ok(!h.privado, 'gosto de todos: fala normal'); }
assert.deepEqual(lerPassado('lixo'), []); assert.deepEqual(lerPassado('[{"id":"z","re":"(","falas":["a"]}]'), []);

// 3b. desespero de verdade: responde sério, com o telefone do CVV, até para quem ele bloqueou; força de expressão não conta
{ const k = novo(); k.pessoa('b', 'Bruno').bloqueado = T + 3600e3;
  for (const [c, q] of [['a', 'quero morrer'], ['a', 'não aguento mais viver assim'], ['b', 'penso em me matar']]) assert.match(k.ouvir(c, c, q, T)?.fala || '', /188/, q);
  for (const q of ['quero morrer de rir', 'vou me matar de trabalhar', 'quero matar uns lobos', 'hoje eu só quero sumir']) assert.notEqual(lerRecado(q).it, 'desespero', q);
  for (const q of ['tô me sentindo um lixo', 'tô puto com meu vizinho']) { const f = novo(); f.ouvir('a', 'Yukmei', q, T); assert.notEqual(f.s.chat.at(-1).it, 'xingamento', q); } }

// 3c. aprender: aos poucos dá o mesmo resultado que de uma vez, e antes de acabar ele responde do mesmo jeito (comparando)
{ const novoM = async (n) => import(`../../shared/keingeam-exemplos.js?${n}`), L = (f) => limpa(f).nu, A = await novoM('a'), B = await novoM('b'), frases = ['perdi a luta pro golem', 'ganhei a luta do golem', 'chegou visita aqui em casa'];
  assert.ok(!A.parecido(L(frases[0]), L).aprendeu); A.aprender(L); B.aprenderAosPoucos(L, 200, 0);
  for (let i = 0; i < 400 && !B.parecido(L(frases[0]), L).aprendeu; i++) await new Promise((r) => setTimeout(r, 25));
  for (const f of frases) { assert.ok(A.parecido(L(f), L).aprendeu); assert.deepEqual(B.parecido(L(f), L), A.parecido(L(f), L), f); }
  assert.equal(A.parecido(L(frases[0]), L).it, 'morriEu'); assert.equal(A.parecido(L(frases[1]), L).it, 'mateiEu'); }

// 3d. seguimento: a pergunta curta continua no assunto de antes; e regra que o exemplo não conhece nunca é trocada
{ const ult = (...f) => { const k = novo(); let t = T; for (const q of f) k.ouvir('a', 'Yukmei', q, t += 30e3); return k.s.chat.filter((e) => e.disse).at(-1).chave; };
  assert.match(ult('gosta de pizza?', 'e de sushi?'), /^gosta/); assert.equal(ult('morri pro golem', 'ele é muito forte'), 'jogoRuim'); assert.equal(ult('morri pro golem', 'de novo'), 'morriEu');
  assert.equal(ult('quero morrer'), 'desespero'); }

// 4. o cofre: trancado de verdade (nenhum texto aberto no arquivo) e no formato que server/atualizar.js abre
{ const p = SELADOS.KEINGEAM_PASSADO; assert.deepEqual(Object.keys(p).sort(), ['chave', 'dados', 'iv', 'tag', 'versao']); assert.equal(Buffer.from(p.chave, 'base64').length, Buffer.from(SELADOS.GEMINI_CHAVE.chave, 'base64').length);
  assert.throws(() => crypto.privateDecrypt({ key: crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey, oaepHash: 'sha256', padding: crypto.constants.RSA_PKCS1_OAEP_PADDING }, Buffer.from(p.chave, 'base64'))); }
console.log('keingeam-conversas: ok');
