// IA de TESTE do Keingeam (André 2026-12-24: "deixar meio que pré-pronto para fazer os testes de vez em quando").
// DESLIGADA de fábrica (KEINGEAM.ia.ligado). O jogo normal é sem IA: a cabeça dele (shared/keingeam.js) decide tudo
// (amizade, convite, time, humor) e escolhe a fala pelas regras. Com a chave ligada, a IA só REESCREVE essa fala, lendo o
// background fixo (shared/keingeam-historia.js) e a conversa recente; nunca decide nada. Sem chave, sem rede, limite
// ou demora: fica a fala das regras. Só o Keingeam; nenhum outro bot usa isto.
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

// o que a IA lê antes de responder: quem ele é (fixo) + a conversa recente com essa pessoa + o que as regras escolheram
export function promptKeingeam({ nome, texto, fala, humor, apreco, amigo, chat = [] }) {
  const H = HISTORIA_KEINGEAM;
  const sistema = [
    `Você é ${H.nomeReal}, ${H.idade} anos, ${H.profissao} em ${H.cidade} (${H.estado}). Você é uma PESSOA real jogando um RPG online; seu nick no jogo é ${KEINGEAM.nome}.`,
    `Na vida real você é irmão do ${H.irmaoDe}; dentro do jogo não tem parentesco nenhum.`,
    ...(H.fatos || []),
    ...(H.lembrancas || []).map((l) => `Lembrança: ${l.texto}`),
    'Fale como jogador brasileiro no chat: curto (1 frase, no máximo 2), informal, sem emoji, pode usar "kk". Nunca diga que é IA ou bot.',
    `Seu humor agora: ${humor > 0.3 ? 'bom' : humor < -0.3 ? 'ruim' : 'normal'}. Com ${nome}: ${amigo ? 'amigo' : 'não é amigo'}, apreço ${Math.round(apreco)} (de -100 a 120).`,
    `Sua cabeça já decidiu a resposta: "${fala}". Mantenha a MESMA decisão (aceitar, recusar, ir ou não ir), só diga do seu jeito e responda ao que foi perguntado.`,
    'Responda só com JSON: {"fala": "..."}',
  ].join('\n');
  const hist = chat.slice(-12).map((e) => (e.ouviu ? `${e.de}: ${e.ouviu}` : `${KEINGEAM.nome}: ${e.disse}`)).join('\n');
  return { sistema, usuario: `${hist ? 'Conversa recente:\n' + hist + '\n\n' : ''}${nome} disse agora: ${texto}` };
}
const lerFala = (s) => { try { const v = JSON.parse(String(s).replace(/^```(json)?|```$/g, '').trim()); return typeof v?.fala === 'string' && v.fala.trim() ? v.fala.trim().slice(0, 240) : null; } catch { return null; } };

// devolve a fala reescrita, ou null (desligada, sem chave, erro): aí vale a fala das regras
export async function falaIaKeingeam(dados) {
  const C = KEINGEAM.ia; if (!C?.ligado) return null;
  const { sistema, usuario } = promptKeingeam(dados), gem = segredo('GEMINI_CHAVE'), groq = segredo('GROQ_CHAVE');
  if (gem) try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${C.gemini}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': gem }, signal: AbortSignal.timeout(C.espera * 1000),
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: [{ role: 'user', parts: [{ text: usuario }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.9, maxOutputTokens: 300 } }),
    });
    if (r.ok) { const v = lerFala(((await r.json())?.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('')); if (v) return v; }
  } catch { /* rede ou tempo: tenta o Groq */ }
  if (groq) try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${groq}` }, signal: AbortSignal.timeout(C.espera * 1000),
      body: JSON.stringify({ model: C.groq, messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }], response_format: { type: 'json_object' }, temperature: 0.9, max_tokens: 300 }),
    });
    if (r.ok) return lerFala((await r.json())?.choices?.[0]?.message?.content);
  } catch { /* fica a fala das regras */ }
  return null;
}
