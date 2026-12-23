// Simulado acelerado do Keingeam (André 2026-12-23: "fazer o simulado igual a gente fez com o clã"): um jogador falso joga
// vários dias com ele, conversa, chama para caçar, ajuda ou larga, manda pedido de amizade. Sai um relatório com a conversa
// inteira, as decisões dele e como o apreço (escondido no jogo) andou, para achar o que soa falso e consertar.
// Uso: node ferramentas/keingeam/simulado.mjs [dias=10] [semente=1] [saida.md]
//   perfis: parceiro (joga todo dia e ajuda), grosso (xinga e larga), sumido (some 5 dias), virou (parceiro que vira grosso no 7º dia),
//   misto (vacila um dia e pede desculpa)
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { Keingeam, diaBR } from '../../shared/keingeam.js';
import { TOTAL_FALAS } from '../../shared/keingeam-falas.js';

const DIAS = Number(process.argv[2] || 10), SEMENTE = Number(process.argv[3] || 1), SAIDA = process.argv[4] || null;
const H = 3600e3, MIN = 60e3;
const hhmm = (t) => new Date(t - 3 * H).toISOString().slice(11, 16);

function gerador(s) { return () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

const FRASES = {
  oi: ['oi', 'eae', 'salve keingeam', 'opa', 'fala mano'], comoVai: ['tudo bem?', 'suave?', 'como ta?'], oqueFaz: ['ta fazendo o que?', 'ta onde?'],
  caca: ['bora caçar?', 'bora upar?', 'vamo farmar?', 'bora dungeon?'], time: ['entra no time?', 'vem pro grupo'], nivel: ['qual seu nível?'],
  elogio: ['mandou bem', 'brabo demais', 'você é bom hein'], xinga: ['seu lixo', 'burro demais', 'noob', 'cala a boca'],
  desculpa: ['foi mal mano', 'desculpa, vacilei'], tchau: ['flw', 'vou dormir, falou', 'tchau'], obrigado: ['valeu', 'vlw mano'],
  solto: ['vi um dragão hoje', 'esse jogo é bom demais', 'kkkk', 'tô com fome', 'olha esse pôr do sol'], quem: ['quem é você?'], gosta: ['do que você gosta?'],
  humorQ: ['ta bravo?', 'ta de mal?'], sim: ['bora', 'sim', 'fechou'], nao: ['agora não', 'depois'],
};

// como cada perfil joga: horários, o que fala e o que faz na caça
const PERFIS = {
  parceiro: { dias: () => true, sessao: [[19, 23]], fala: { oi: 1, comoVai: 0.6, oqueFaz: 0.3, caca: 0.7, elogio: 0.3, solto: 0.4, nivel: 0.15, obrigado: 0.4, tchau: 1, quem: 0.1, gosta: 0.1 }, junto: { ajudou: 0.5, salvou: 0.12, presente: 0.08, roubouKill: 0.05, abandonou: 0, deixouMorrer: 0.02 }, pedeNoDia: 2, aceita: 0.8 },
  grosso: { dias: () => true, sessao: [[20, 23]], fala: { oi: 0.4, caca: 0.6, xinga: 0.6, solto: 0.3, tchau: 0.3 }, junto: { ajudou: 0.1, roubouKill: 0.4, abandonou: 0.3, deixouMorrer: 0.25 }, pedeNoDia: 1, aceita: 0.3 },
  sumido: { dias: (d) => d < 3 || d >= 8, sessao: [[18, 22]], fala: { oi: 1, comoVai: 0.5, caca: 0.6, solto: 0.3, obrigado: 0.3, tchau: 0.8 }, junto: { ajudou: 0.4, salvou: 0.08, presente: 0.05 }, pedeNoDia: 1, aceita: 0.7 },
  virou: { dias: () => true, sessao: [[19, 23]], fala: { oi: 1, comoVai: 0.6, caca: 0.8, elogio: 0.3, solto: 0.4, obrigado: 0.4, tchau: 1 }, junto: { ajudou: 0.5, salvou: 0.12, presente: 0.1 }, pedeNoDia: 2, aceita: 0.9, vira: 6 }, // parceiro que, do 7º dia, vira grosso
  misto: { dias: () => true, sessao: [[18, 21], [22, 23.5]], fala: { oi: 0.9, comoVai: 0.5, caca: 0.6, elogio: 0.2, solto: 0.4, obrigado: 0.3, tchau: 0.9, humorQ: 0.1 }, junto: { ajudou: 0.4, salvou: 0.08, roubouKill: 0.1 }, pedeNoDia: 2, aceita: 0.6, vacila: 5 },
};

function simular(nomePerfil, inicio) {
  let F = PERFIS[nomePerfil]; const F0 = F;
  const r = gerador(SEMENTE * 97 + nomePerfil.length * 13), k = new Keingeam(null, SEMENTE * 31 + nomePerfil.length);
  const conta = 'jogador', nome = 'André', out = [], resumo = [];
  const diz = (t, quem, txt) => out.push(`- ${hhmm(t)} **${quem}:** ${txt}`);
  const responde = (t, res) => { if (res?.fala) diz(t + res.atraso * 1000, 'Keingeam', res.fala); if (res?.acao) out.push(`  - _decisão: ${res.acao.tipo}_`); return res; };
  const fala = (t, chave) => { const txt = FRASES[chave][Math.floor(r() * FRASES[chave].length)]; diz(t, nome, txt); return responde(t, k.ouvir(conta, nome, txt, t)); };
  let amigoPedido = false;
  for (let d = 0; d < DIAS; d++) {
    F = F0.vira && d >= F0.vira ? { ...PERFIS.grosso, dias: F0.dias } : F0;
    if (F !== F0 && d === F0.vira) out.push('\n_A partir de hoje o André vira grosso._');
    const zero = inicio + d * 24 * H; k.acordar(zero + 5 * H);
    out.push(`\n### Dia ${d + 1} (${diaBR(zero + 12 * H)})`);
    const D = k.s.dia;
    out.push(`_Keingeam: humor do dia ${D.base.toFixed(2)}, roupa ${D.roupa}, joga ${D.sessoes.map((x) => `${hhmm(x.de)}-${hhmm(x.ate)} (${x.o})`).join(', ')}_\n`);
    const joga = F.dias(d);
    const minhas = joga ? F.sessao.map(([a, b]) => [zero + a * H + Math.floor(r() * 30) * MIN, zero + b * H]) : [];
    if (!joga) out.push('_André não entrou hoje._');
    let caçandoAte = 0, cumprimentou = false;
    for (let t = zero + 6 * H; t < zero + 26 * H; t += MIN) {
      const on = minhas.some(([a, b]) => t >= a && t < b), fimMinha = minhas.find(([a, b]) => t >= a && t < b)?.[1];
      for (const e of k.passo(t, on ? [{ conta, online: true, ocupado: t < caçandoAte }] : [])) {
        if (e.tipo === 'entrou') out.push(`  - ${hhmm(t)} _Keingeam entrou (${e.atividade})_`);
        else if (e.tipo === 'saiu') out.push(`  - ${hhmm(t)} _Keingeam saiu_`);
        else if (e.tipo === 'fala') { diz(t + e.atraso * 1000, 'Keingeam', e.fala); if (e.acao?.tipo === 'pedirAmizade') { const sim = r() < 0.9 * F.aceita + 0.1; out.push(`  - _Keingeam mandou pedido de amizade; André ${sim ? 'aceitou' : 'recusou'}_`); responde(t + 2 * MIN, k.respostaMeuPedido(conta, sim, t + 2 * MIN)); amigoPedido = sim; } else if (e.acao) { out.push(`  - _decisão: ${e.acao.tipo}_`); caçandoAte = t + 45 * MIN; } }
        else if (e.tipo === 'pedido') { out.push(`  - ${hhmm(t)} _viu o pedido de amizade: ${e.aceita ? 'aceitou' : 'recusou'}_`); if (e.fala) diz(t + e.atraso * 1000, 'Keingeam', e.fala); amigoPedido = !!e.aceita; }
        if (e.tipo === 'fala' && k.s.pessoas[conta]?.esperando?.chave === 'puxa') { const sim = r() < F.aceita; const res = fala(t + 2 * MIN, sim ? 'sim' : 'nao'); if (res?.acao) caçandoAte = t + 40 * MIN; }
      }
      if (!on) { cumprimentou = false; continue; }
      if (!k.s.online) continue;
      if (!cumprimentou) { cumprimentou = true; if (r() < F.fala.oi) fala(t, 'oi'); if (r() < (F.fala.comoVai || 0)) fala(t + MIN, 'comoVai'); }
      // pedido de amizade
      if (!amigoPedido && d + 1 >= F.pedeNoDia && r() < 0.01 && !k.s.pessoas[conta]?.amigo) {
        out.push(`  - ${hhmm(t)} _André mandou pedido de amizade_`); const p = k.pedidoAmizade(conta, nome, t);
        out.push(`  - _${p.aceita ? 'ACEITOU' : p.aceita === false ? 'recusou' : 'vai ver quando entrar'}_`); if (p.fala) diz(t + p.atraso * 1000, 'Keingeam', p.fala); amigoPedido = !!p.aceita;
      }
      if (k.s.pessoas[conta] && !k.s.pessoas[conta].amigo && amigoPedido) { amigoPedido = false; out.push('  - _Keingeam tirou André dos amigos_'); }
      // conversa solta de vez em quando
      if (r() < 0.025) for (const ch of ['oqueFaz', 'solto', 'nivel', 'quem', 'gosta', 'humorQ', 'elogio', 'xinga']) if (F.fala[ch] && r() < F.fala[ch] * 0.5) { fala(t, ch); break; }
      // chama para caçar
      if (t >= caçandoAte && r() < (F.fala.caca || 0) * 0.02) { const res = fala(t, r() < 0.3 ? 'time' : 'caca'); if (res?.acao) caçandoAte = t + Math.floor(30 + r() * 60) * MIN; }
      // caçando junto: o que acontece
      if (t < caçandoAte && r() < 0.05) {
        let ev = 'lutaramJuntos';
        for (const [e, p] of Object.entries(F.junto)) if (r() < p * 0.3) { ev = e; break; }
        if (F.vacila === d + 1 && r() < 0.3) ev = r() < 0.5 ? 'abandonou' : 'xingou';
        if (ev === 'xingou') { fala(t, 'xinga'); } else { const res = k.evento(conta, nome, ev, t, { lugar: 'Campo dos Lobos' }); out.push(`  - ${hhmm(t)} _caçando junto: ${ev}_`); if (res?.fala) diz(t + res.atraso * 1000, 'Keingeam', res.fala); if (ev === 'abandonou') caçandoAte = t; }
        if (ev === 'salvou' || ev === 'ajudou') if (r() < (F.fala.obrigado || 0)) fala(t + MIN, 'obrigado');
      }
      if (F.vacila && d + 1 === F.vacila + 1 && r() < 0.01 && !k.s.vacilouDesculpa) { k.s.vacilouDesculpa = true; fala(t, 'desculpa'); }
      if (fimMinha && fimMinha - t <= MIN && r() < (F.fala.tchau || 0)) fala(t, 'tchau');
    }
    const A = k.apreco(conta);
    out.push(`\n**Fim do dia ${d + 1}:** apreço ${A.numero} (${A.texto}), mágoa ${A.magoa ?? 0}, amigo: ${A.amigo ? 'sim' : 'não'}, Keingeam Nv ${k.s.nivel}`);
    resumo.push({ dia: d + 1, apreco: A.numero, amigo: A.amigo, humor: +D.base.toFixed(2), nivel: k.s.nivel });
  }
  return { out, resumo, k };
}

const inicio = Date.parse('2026-12-24T03:00:00Z'); // meia-noite de Brasília
const blocos = [`# Simulado do Keingeam (${DIAS} dias, semente ${SEMENTE})\n`, `Biblioteca: ${TOTAL_FALAS} falas. Horários em Brasília. O apreço é o número escondido (-100 a 100) que nunca aparece no jogo.\n`, '## Resumo\n', '| perfil | apreço por dia | amigo no fim | Nv dele |', '|---|---|---|---|'];
const corpos = [];
for (const p of Object.keys(PERFIS)) {
  const { out, resumo } = simular(p, inicio);
  blocos.push(`| ${p} | ${resumo.map((x) => x.apreco).join(' → ')} | ${resumo.at(-1).amigo ? 'sim' : 'não'} | ${resumo.at(-1).nivel} |`);
  corpos.push(`\n## Perfil: ${p}\n`, ...out);
}
const texto = [...blocos, ...corpos].join('\n') + '\n';
if (SAIDA) { mkdirSync(dirname(SAIDA), { recursive: true }); writeFileSync(SAIDA, texto); console.log('relatório em', SAIDA); }
else console.log(texto);
