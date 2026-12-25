// Simulado de CONVERSAS do Keingeam (André 24/12: "uma pancada de testes aí simulando conversas e ver a resposta dele e ir
// melhorando"). Um robô conversa com ele em milhares de conversas inventadas (conversas-casos.mjs), cada uma dita de vários
// jeitos (abreviado, sem acento, com erro de digitação, com apelido e risada), com humor e amizade diferentes, e confere se a
// resposta é sobre o que foi dito. Sai a nota, as piores e, com LER=1, as conversas para o Claude ler.
// Uso: node ferramentas/keingeam/conversas.mjs [lote|todos] [vezes=12] [semente=1]
//   LER=1 mostra uma conversa de cada caso; RUINS=60 quantas piores mostrar; importado (teste), só exporta simularConversas
import { fileURLToPath } from 'node:url';
import { Keingeam } from '../../shared/keingeam.js';
import { FALAS } from '../../shared/keingeam-falas.js';
import { aprender } from '../../shared/keingeam-exemplos.js';
import { limpa } from '../../shared/keingeam-entende.js';
import { LOTES } from './conversas-casos.mjs';

const H = 3600e3, T0 = Date.parse('2026-12-28T23:00:00Z'); // 20h de Brasília
function gerador(s) { return () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

export function casosDe(lote) {
  return LOTES[lote].split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(' // ').map((p) => {
    const [texto, quer] = p.split(' => '); if (!quer) throw new Error(`caso sem resposta esperada: ${l}`);
    return { texto: texto.trim(), quer: quer.trim().split('|') };
  }));
}
const casa = (chave, quer) => quer.some((q) => (q.endsWith('*') ? chave?.startsWith(q.slice(0, -1)) : chave === q));

// o mesmo recado digitado de outro jeito, como no celular
const TROCA = [[/\bvocê\b/gi, 'vc'], [/\bvc\b/gi, 'tu'], [/\bque\b/gi, 'q'], [/\bnão\b|\bnao\b/gi, 'n'], [/\bpor que\b/gi, 'pq'], [/\bmuito\b/gi, 'mto'], [/\bhoje\b/gi, 'hj'], [/\btambem\b|\btambém\b/gi, 'tb'], [/\btá\b|\bta\b/gi, 'está'], [/\bto\b|\btô\b/gi, 'estou']];
export function variar(txt, r) {
  let t = txt;
  if (r() < 0.45) { const [a, b] = TROCA[Math.floor(r() * TROCA.length)]; t = t.replace(a, b); }
  if (r() < 0.4) t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (r() < 0.25) t = t.replace(/[?!.,]/g, '');
  if (r() < 0.25) { // erro de dedo numa palavra comprida: letra trocada de lugar, comida ou dobrada
    const ps = t.split(' '), g = ps.map((p, i) => [p, i]).filter(([p]) => /^[a-zà-ú]{6,}$/i.test(p));
    if (g.length) { const [p, i] = g[Math.floor(r() * g.length)], k = 1 + Math.floor(r() * (p.length - 3)), q = r(); ps[i] = q < 0.4 ? p.slice(0, k) + p[k + 1] + p[k] + p.slice(k + 2) : q < 0.7 ? p.slice(0, k) + p.slice(k + 1) : p.slice(0, k) + p[k] + p.slice(k); t = ps.join(' '); }
  }
  if (r() < 0.15) t = t + ' ' + ['kk', 'mano', 'cara', 'kkkk'][Math.floor(r() * 4)];
  if (r() < 0.12) t = ['mano ', 'ei ', 'nando ', 'rapaz ', 'porra '][Math.floor(r() * 5)] + t;
  if (r() < 0.2) t = t.toUpperCase();
  return t;
}

const GENERICAS = new Set(['outro', 'naoSei']);
const CORPO = { passes: 1, ouro: 1240, livres: 9, vagas: 40, lugar: 'Campo dos Lobos', cla: { n: 'Lobos do Sul', nv: 2, gente: 1 }, arma: 'Magia' };
export function simularConversas(lote, vezes = 12, semente = 1) {
  if (!process.env.SEM_APRENDER) aprender((f) => limpa(f).nu); // SEM_APRENDER=1: como ele responde logo que o servidor liga
  const r = gerador(semente * 7919), saida = [], usos = {};
  for (const caso of casosDe(lote)) for (let v = 0; v < vezes; v++) {
    const k = new Keingeam(null, semente * 1000 + v * 13 + saida.length);
    k.acordar(T0); k.s.dia.sessoes = [{ de: T0 - H, ate: T0 + 3 * H, o: 'cacar' }]; k.s.dia.base = k.s.humor = [-0.5, 0, 0.6][v % 3];
    k.s.nivel = 42; k.s.mundo = true; k.s.online = true; k.s.atividade = 'cacar'; k.s.lugar = CORPO.lugar; k.s.cla = CORPO.cla.n; k.s.arma = CORPO.arma;
    const irmao = v % 2 === 0, nome = irmao ? 'Yukmei' : 'Bruno', P = k.pessoa('c', nome); Object.assign(P, { conhece: true, amigo: true }); if (!irmao) P.apreco = 35;
    const falas = []; let certo = true, t = T0;
    for (const turno of caso) {
      const texto = v === 0 ? turno.texto : variar(turno.texto, r);
      const f = k.ouvir('c', nome, texto, t, CORPO), ch = f ? k.s.chat.filter((e) => e.disse).at(-1).chave : null;
      const bom = f ? casa(ch, turno.quer) : turno.quer.some((q) => ['risada', 'xingamento'].includes(q)); // risada nem sempre pede resposta
      if (!bom) certo = false;
      if (f) usos[ch] = (usos[ch] || 0) + 1;
      falas.push({ texto, fala: f?.fala ?? '(não respondeu)', chave: ch, quer: turno.quer, bom, vaga: GENERICAS.has(ch) && !turno.quer.includes(ch) });
      t += 40e3;
    }
    saida.push({ caso: caso.map((x) => x.texto).join(' // '), v, certo, falas });
  }
  const turnos = saida.flatMap((s) => s.falas), bons = turnos.filter((x) => x.bom).length;
  return { saida, usos, conversas: saida.length, respostas: turnos.length, nota: bons / turnos.length, vagas: turnos.filter((x) => x.vaga).length / turnos.length, limpas: saida.filter((s) => s.v === 0).flatMap((s) => s.falas) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [lote = 'todos', vezes = 12, semente = 1] = process.argv.slice(2), pc = (x) => `${(x * 100).toFixed(1)}%`;
  for (const l of lote === 'todos' ? Object.keys(LOTES) : [lote]) {
    const R = simularConversas(l, +vezes, +semente);
    console.log(`lote ${l}: ${R.conversas} conversas, ${R.respostas} respostas, no assunto ${pc(R.nota)} (sem erro de digitação ${pc(R.limpas.filter((x) => x.bom).length / R.limpas.length)}), vagas ${pc(R.vagas)}`);
    const porCaso = {}; for (const s of R.saida) { const c = (porCaso[s.caso] ||= { n: 0, ruim: 0, ex: null }); c.n++; if (!s.certo) { c.ruim++; c.ex ||= s.falas.find((f) => !f.bom); } }
    for (const [c, x] of Object.entries(porCaso).filter(([, x]) => x.ruim).sort((a, b) => b[1].ruim - a[1].ruim).slice(0, +(process.env.RUINS || 40))) console.log(`  ${x.ruim}/${x.n} ${c}\n       "${x.ex.texto}" -> [${x.ex.chave}] ${x.ex.fala}`);
    if (process.env.LER) for (const s of R.saida.filter((s) => s.v === +(process.env.V || 0))) for (const f of s.falas) console.log(`${f.bom ? ' ' : 'X'} ${f.texto}\n      ${f.fala}  [${f.chave}]`);
  }
  if (!FALAS.outro) process.exitCode = 1;
}
