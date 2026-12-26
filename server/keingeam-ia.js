// IA de TESTE do Keingeam (André 2026-12-24: "deixar meio que pré-pronto para fazer os testes de vez em quando").
// DESLIGADA até o André ligar em Configurações (botão só na conta dele; o estado fica no save do Keingeam, s.ia). O jogo normal é sem IA: a cabeça dele (shared/keingeam.js) decide tudo
// (amizade, convite, time, humor) e escolhe a fala pelas regras. Com a chave ligada, a IA só REESCREVE essa fala, lendo o
// background fixo (shared/keingeam-historia.js) e a conversa recente; nunca decide nada. Sem chave, sem rede, limite
// ou demora: fica a fala das regras. As lembranças trancadas (server/keingeam-passado.js) entram só na conversa privada com o irmão (André
// 24/12: "pode ligar, ele não vai ser ele sem o background ligado na IA"). Só o Keingeam; nenhum outro bot usa isto.
// Chaves: GEMINI_CHAVE (selada em server/segredos-selados.json, só esta máquina abre) e GROQ_CHAVE (segredo do GitHub,
// vem no pacote trancado em segredos.json). Gemini primeiro, Groq de reserva (os dois planos grátis).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { abrirPacote } from './atualizar.js';
import SELADOS from './segredos-selados.json' with { type: 'json' };
import { KEINGEAM, HISTORIA_KEINGEAM } from '@rpg/shared';

const abertos = new Map();
export function selado(k) {
  if (abertos.has(k)) return abertos.get(k);
  let v = '';
  try {
    const p = SELADOS[k];
    if (p) {
      const pem = [process.cwd(), path.dirname(fileURLToPath(import.meta.url))].map((d) => path.join(d, 'chave-privada.pem')).find((f) => fs.existsSync(f));
      if (!pem) return '';
      v = String(abrirPacote(p, crypto.createPrivateKey(fs.readFileSync(pem))).arquivos?.[k] || '');
    }
  } catch { v = ''; }
  abertos.set(k, v);
  return v;
}
function segredo(k) {
  if (process.env[k]) return process.env[k];
  try { const v = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'segredos.json'), 'utf8'))[k]; if (v) return v; } catch { /* sem arquivo */ }
  return selado(k);
}

// fora do privado, do passado só o que tem a ver com o que foi dito agora (no máximo 2 frases)
const palavras = (s) => new Set((String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]{4,}/g) || []).filter((w) => !/^(fernando|andre|nando|keingeam|voce|como|para|esta|tudo|quando|mais)$/.test(w)).map((w) => w.slice(0, 5)));
function doAssunto(frases, texto) {
  const q = palavras(texto); if (!q.size) return [];
  return frases.filter((f) => [...palavras(f)].some((w) => q.has(w))).slice(0, 2);
}

// quantas respostas ainda cabem hoje. O dia dos limites vira à meia-noite da Califórnia (regra do Gemini)
const diaDoLimite = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(t);
function usos(ia, t) { const d = diaDoLimite(t); if (ia.dia !== d) { ia.dia = d; ia.usos = { gemini: 0, groq: 0 }; } return ia.usos; }
const CHAVE = { gemini: 'GEMINI_CHAVE', groq: 'GROQ_CHAVE' };
export function estadoIaKeingeam(ia, t = Date.now(), chave = segredo) {
  const C = KEINGEAM.ia, U = usos(ia, t), tem = Object.keys(CHAVE).filter((k) => chave(CHAVE[k]));
  const soma = (f) => tem.reduce((n, k) => n + f(k), 0);
  return { on: !!ia.on, chave: tem.length > 0, total: soma((k) => C.dia[k]), resta: soma((k) => Math.max(0, C.dia[k] - U[k])) };
}
// o serviço recusou por limite: se foi o do dia, hoje acabou para ele; o do minuto passa sozinho
async function recusou(r, U, k) {
  if (r.status !== 429) return; let s = ''; try { s = await r.text(); } catch { /* sem corpo */ }
  if (/per ?day|\b(RPD|TPD)\b/i.test(s)) U[k] = KEINGEAM.ia.dia[k];
}

// o que a IA lê antes de responder: quem ele é (fixo) + a conversa recente com essa pessoa + o que as regras escolheram
// passado: as lembranças trancadas, só na conversa privada com o irmão (aí vai o passado inteiro). livre: a cabeça não
// entendeu, ou é papo sobre o passado; a IA conversa solta, dentro do que sabe
export function promptKeingeam({ nome, texto, fala, humor, apreco, amigo, chat = [], passado = null, livre = false, daCidade = false, cidade = null, pedido = null }) {
  const H = HISTORIA_KEINGEAM, vida = [...(H.fatos || []), ...(H.lembrancas || []).map((l) => `Lembrança: ${l.texto}`)];
  const sistema = [
    `Você é ${H.nomeReal}, ${H.idade} anos, ${H.profissao} em ${H.cidade} (${H.estado}). Você é uma PESSOA real jogando um RPG online; seu nick no jogo é ${KEINGEAM.nome}.`,
    `Na vida real você é irmão do ${H.irmaoDe}; dentro do jogo não tem parentesco nenhum.`,
    ...(daCidade ? [passado ? `Quem fala com você agora é o ${H.irmaoDe}, seu irmão.` : ''].filter(Boolean) : passado ? [`Quem fala com você agora é o ${H.irmaoDe}, seu irmão. O que você sabe da vida de vocês (use quando o assunto pedir, não despeje tudo):`, ...vida, ...passado.map((l) => `Lembrança: ${l}`)] : doAssunto(vida, texto)),
    'Fale como jogador brasileiro no chat: curto (1 frase, no máximo 2), informal, sem emoji, pode usar "kk". Nunca diga que é IA ou bot.',
    `Seu humor agora: ${humor > 0.3 ? 'bom' : humor < -0.3 ? 'ruim' : 'normal'}. Com ${nome}: ${amigo ? 'amigo' : 'não é amigo'}, apreço ${Math.round(apreco)} (de -100 a 120).`,
    livre ? `Uma resposta possível seria "${fala}", mas ela é genérica: responda de verdade ao que foi dito, com o que você sabe acima. Não aceite nem marque nada (time, caçada, ajuda, presente). Se falarem de um caso que não está acima, não invente e não diga que não aconteceu: peça para contar.`
      : `Sua cabeça já decidiu a resposta: "${fala}". Mantenha a MESMA decisão (aceitar, recusar, ir ou não ir) e os mesmos fatos, mas diga com outras palavras e comente o que a pessoa falou. Não copie a frase.`,
    'No chat, "cidade", "vila", "base", "casa" e "precisa de alguma coisa" são DO JOGO: a sua cidade no RPG. Só fale da sua casa ou cidade da vida real se a pessoa deixar isso claro (casa nova, onde mora, Aracaju).',
    ...(cidade ? [`Sua cidade no jogo agora: ${cidade.base ? `clã ${cidade.cla}, nível ${cidade.nv}. Falta para subir: ${[...cidade.falta.map((f) => `${f.n} ${f.nome}`), ...cidade.predios].join(', ') || 'nada'}` : 'ainda não fundada'}.`] : []),
    ...(pedido ? [`Você pediu a ${nome}: ${{ ajuda: 'uma ajuda em', dungeon: 'fazer junto a dungeon', equip: 'uma peça de equipamento:', falta: 'material:', caca: 'para' }[pedido.tipo]} ${pedido.coisa}. ${pedido.fim ? 'Já passou, não precisa mais.' : 'Continua em aberto.'} Só fale disso se for o assunto.`] : []),
    ...(daCidade ? ['O assunto agora é a cidade do JOGO. Não fale da vida real.'] : []),
    'Nunca diga que vai, que está indo, que já vai ou que vai ajudar, a não ser que a resposta acima diga isso.',
    'Os fatos, nomes e números do jogo só podem ser os dessa resposta: não acrescente nenhum. Se ela diz que não sabe ou não entendeu do jogo, você não sabe. Nada de lista nem explicação de guia.',
    ...(amigo && H.vicio ? [`Você solta "${H.vicio.palavra}" de vez em quando, não em toda frase.`] : []),
    'Responda só com JSON: {"fala": "..."}',
  ].join('\n');
  const hist = chat.slice(-12).map((e) => (e.ouviu ? `${e.de}: ${e.ouviu}` : `${KEINGEAM.nome}: ${e.disse}`)).join('\n');
  return { sistema, usuario: `${hist ? 'Conversa recente:\n' + hist + '\n\n' : ''}${nome} disse agora: ${texto}` };
}
const lerFala = (s) => { try { const v = JSON.parse(String(s).replace(/^```(json)?|```$/g, '').trim()); return typeof v?.fala === 'string' && v.fala.trim() ? v.fala.trim().slice(0, 240) : null; } catch { return null; } };

// devolve a fala reescrita, ou null (desligada, sem chave, erro): aí vale a fala das regras
// ia = o estado guardado no save dele ({ on, dia, usos }); cada pedido conta no dia
export async function falaIaKeingeam(dados, ia, chave = segredo) {
  const C = KEINGEAM.ia; if (!C?.ligado || !ia?.on) return null;
  const U = usos(ia, Date.now()), { sistema, usuario } = promptKeingeam(dados);
  const gem = U.gemini < C.dia.gemini && chave(CHAVE.gemini), groq = U.groq < C.dia.groq && chave(CHAVE.groq);
  if (gem) try {
    U.gemini++;
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${C.gemini}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': gem }, signal: AbortSignal.timeout(C.espera * 1000),
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: [{ role: 'user', parts: [{ text: usuario }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.9, maxOutputTokens: 600 } }),
    });
    if (r.ok) { const v = lerFala(((await r.json())?.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('')); if (v) return v; } else await recusou(r, U, 'gemini');
  } catch { /* rede ou tempo: tenta o Groq */ }
  if (groq) try {
    U.groq++;
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${groq}` }, signal: AbortSignal.timeout(C.espera * 1000),
      body: JSON.stringify({ model: C.groq, messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }], response_format: { type: 'json_object' }, reasoning_effort: 'low', temperature: 0.9, max_tokens: 600 }),
    });
    if (r.ok) return lerFala((await r.json())?.choices?.[0]?.message?.content);
    await recusou(r, U, 'groq');
  } catch { /* fica a fala das regras */ }
  return null;
}
