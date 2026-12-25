// Keingeam, o amigo bot de verdade (André 2026-12-23): a cabeça dele (shared/keingeam.js) decide como gente.
// Confere: mesmo começo dá o mesmo dia; estranho não vira amigo de cara; amizade se conquista em dias (não num dia só);
// quem faz besteira perde a amizade e fica bloqueado; offline não responde; falas sempre preenchidas, sem repetir em seguida;
// roupa do dia é de rapaz; o estado salva e volta igual; o simulado roda.
// Uso: node ferramentas/testes/keingeam.mjs
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Keingeam, intencao, assuntosDe } from '../../shared/keingeam.js';
import { FALAS, TOTAL_FALAS } from '../../shared/keingeam-falas.js';
import { KEINGEAM, LORE } from '../../shared/dados.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const H = 3600e3, DIA = 24 * H, T0 = Date.parse('2026-12-24T03:00:00Z'); // meia-noite de Brasília
const EXTRAS = KEINGEAM.dia.extras; KEINGEAM.dia.extras = []; // sessões extras do André não entram nos testes da agenda
const online = (k, t) => { k.acordar(t); k.s.online = true; return k; };

// 1) o mesmo começo dá o mesmo dia; outra semente, outro dia
{
  const a = new Keingeam(null, 5), b = new Keingeam(null, 5), c = new Keingeam(null, 6);
  ok(JSON.stringify(a.acordar(T0 + 9 * H)) === JSON.stringify(b.acordar(T0 + 9 * H)), 'mesma semente, mesmo dia');
  ok(JSON.stringify(a.s.dia) !== JSON.stringify(c.acordar(T0 + 9 * H)), 'outra semente, outro dia');
  ok(a.s.dia.sessoes.length >= 1 && a.s.dia.sessoes.every((x) => x.ate > x.de), `joga em sessões (${a.s.dia.sessoes.length})`);
}

// 2) roupa do dia: sempre de rapaz e no peito, e muda de um dia para o outro na maioria das vezes
{
  const k = new Keingeam(null, 9), roupas = [];
  for (let d = 0; d < 20; d++) roupas.push(k.acordar(T0 + d * DIA + 8 * H).roupa);
  ok(roupas.every((r) => LORE.pecas[r]?.[1] === 'peito' && LORE.pecas[r][2].includes('cabelo_m')), 'roupa do dia é de rapaz');
  ok(roupas.every((r, i) => i === 0 || r !== roupas[i - 1]), 'não repete a roupa de ontem');
}

// 3) o que o jogador quis dizer
{
  const casos = { 'oi': 'oi', 'eae mano': 'oi', 'tudo bem?': 'comoVai', 'bora caçar?': 'conviteCaca', 'entra no time?': 'conviteTime', 'seu lixo': 'xingamento', 'foi mal': 'desculpa', 'me ajuda aqui': 'ajuda', 'valeu': 'obrigado', 'flw': 'tchau', 'kkkk': 'risada', 'qual seu nível?': 'nivel', 'esse jogo é bom demais': 'jogoBom', 'você é bom demais': 'elogio' };
  const errados = Object.entries(casos).filter(([t, i]) => intencao(t) !== i).map(([t, i]) => `${t} -> ${intencao(t)} (queria ${i})`);
  ok(!errados.length, `entende o que o jogador quis dizer ${errados.join('; ')}`);
}

// 4) estranho não vira amigo de cara; uns minutos de conversa e luta junto e ele aceita (André 2026-12-24), mas time não é garantido
{
  const k = online(new Keingeam(null, 3), T0 + 20 * H);
  const r1 = k.pedidoAmizade('ana', 'Ana', T0 + 20 * H);
  ok(r1.aceita === false && FALAS.pedidoEstranho.some((f) => r1.fala.startsWith(f.t.replace(/\{nome\}.*/, '').slice(0, 8))), `estranho: recusa ("${r1.fala}")`);
  let aceitou = null;
  for (let d = 1; d <= 12 && !aceitou; d++) {
    const t = T0 + d * DIA + 20 * H; online(k, t);
    k.ouvir('ana', 'Ana', 'eae', t); for (let i = 1; i <= 3; i++) k.evento('ana', 'Ana', 'lutaramJuntos', t + i * 120e3);
    if (k.pedidoAmizade('ana', 'Ana', t + 7 * 60e3).aceita) aceitou = d;
  }
  ok(aceitou === 1, `aceita a amizade depois de uns minutos lutando junto (dia ${aceitou})`);
  ok(k.apreco('ana').numero < 10, `ser amigo não sobe o apreço sozinho (${k.apreco('ana').numero})`);
  ok(k.apreco('ana').amigo, 'agora é amigo');
}

// 5) amizade não se compra num dia: 30 ajudas no mesmo dia sobem no máximo ganhoDia
{
  const k = online(new Keingeam(null, 4), T0 + 20 * H);
  for (let i = 0; i < 30; i++) k.evento('bia', 'Bia', 'salvou', T0 + 20 * H + i * 60e3);
  ok(k.apreco('bia').numero <= KEINGEAM.apreco.ganhoDia + 0.01, `teto do dia (${k.apreco('bia').numero} <= ${KEINGEAM.apreco.ganhoDia})`);
}

// 6) amigo que faz besteira: ele tira da lista, fica bloqueado uns dias e o pedido volta recusado
{
  const k = online(new Keingeam(null, 8), T0 + 20 * H);
  const P = k.pessoa('caio', 'Caio'); Object.assign(P, { conhece: true, amigo: true, apreco: 30 });
  let desfez = null;
  for (let i = 0; i < 6 && !desfez; i++) { const t = T0 + 20 * H + i * 5 * 60e3; const f = k.ouvir('caio', 'Caio', 'seu lixo inútil', t); k.evento('caio', 'Caio', 'abandonou', t + 60e3); if (!k.apreco('caio').amigo) desfez = i + 1; }
  ok(desfez, `xingou e largou: ele desfez a amizade (na ${desfez}ª vez)`);
  const p = k.pedidoAmizade('caio', 'Caio', T0 + 21 * H);
  ok(p.aceita === false && FALAS.pedidoMagoa.some((f) => f.t.split('{')[0].slice(0, 6) === p.fala.slice(0, 6)), `pedido logo depois: recusado magoado ("${p.fala}")`);
  ok(k.s.log.some((l) => l.o === 'desfez'), 'o diário dele anota que desfez');
}

// 7) offline não responde; resposta tem atraso de quem digita; não repete a mesma fala em seguida
{
  const k = new Keingeam(null, 11); k.acordar(T0 + 3 * H); k.s.online = false;
  ok(k.ouvir('ana', 'Ana', 'oi', T0 + 3 * H) === null, 'fora do jogo: não responde');
  online(k, T0 + 20 * H);
  const falas = [];
  for (let i = 0; i < 10; i++) { const r = k.ouvir('ana', 'Ana', 'tudo bem?', T0 + 20 * H + i * 10 * 60e3); falas.push(r.fala); ok(r.atraso >= 1.5, `atraso de digitar (${r.atraso}s)`); }
  ok(falas.every((f, i) => i === 0 || f !== falas[i - 1]), 'não repete a fala de agora há pouco');
  const r1 = k.ouvir('ana', 'Ana', 'qual seu nível?', T0 + 23 * H), r2 = k.ouvir('ana', 'Ana', 'qual seu nivel?', T0 + 23 * H + 60e3);
  ok(r1 && FALAS.repetiu.some((f) => f.t === r2?.fala), `a mesma pergunta em seguida: "já falei" ("${r2?.fala}")`);
}

// 8) toda fala sai preenchida, sem {troca} sobrando, começando com maiúscula; e toda chave usada no código existe
{
  const k = online(new Keingeam(null, 12), T0 + 20 * H);
  k.pessoa('ana', 'Ana').mem.push({ t: T0, tipo: 'salvou', lugar: 'Campo dos Lobos' });
  const ruins = [];
  for (const chave of Object.keys(FALAS).filter((c) => c !== 'lembra')) for (let i = 0; i < 6; i++) { const f = k.falar(chave, k.s.pessoas.ana, T0 + 20 * H).fala; if (/[{}]/.test(f) || f[0] !== f[0].toUpperCase()) ruins.push(`${chave}: ${f}`); }
  ok(!ruins.length, `falas preenchidas (${ruins.slice(0, 3).join(' | ')})`);
  const fonte = readFileSync(new URL('../../shared/keingeam.js', import.meta.url), 'utf8');
  const usadas = new Set([...fonte.matchAll(/falar(?:Com)?\('([a-zA-Z_]+)'/g)].map((m) => m[1]));
  for (const base of ['caca', 'time', 'ajuda']) for (const fim of ['Sim', 'Nao', 'Talvez', 'SemTempo', 'Frio']) usadas.add(base + fim);
  for (const ev of Object.keys(KEINGEAM.eventos)) if (FALAS['ev_' + ev]) usadas.add('ev_' + ev);
  usadas.delete('ev_');
  const faltam = [...usadas].filter((c) => !FALAS[c]);
  ok(!faltam.length, `toda situação tem falas (faltam: ${faltam.join(', ')})`);
  ok(TOTAL_FALAS >= 300, `biblioteca com ${TOTAL_FALAS} falas`);
}

// 9) o estado salva e volta igual (o servidor guarda no save)
{
  const k = online(new Keingeam(null, 13), T0 + 20 * H);
  k.ouvir('ana', 'Ana', 'oi', T0 + 20 * H); k.evento('ana', 'Ana', 'ajudou', T0 + 20 * H + 1000);
  const salvo = JSON.parse(JSON.stringify(k)), volta = new Keingeam(salvo);
  const a = k.ouvir('ana', 'Ana', 'tudo bem?', T0 + 21 * H), b = volta.ouvir('ana', 'Ana', 'tudo bem?', T0 + 21 * H);
  ok(a.fala === b.fala && a.atraso === b.atraso, 'salvo e carregado: segue igual');
}

// 9a) o horário (André 25/12): entra à meia-noite em ponto todo dia, nunca joga das 16h à meia-noite, umas 7 h por dia
{
  const zero = Date.parse('2026-12-26T03:00:00Z'), k = new Keingeam(null, 21); let horas = 0, manhas = 0, ruim = 0, tarde = 0, buraco = 0;
  for (let d = 0; d < 60; d++) {
    const z = zero + d * DIA; k.s.cla = d > 5 ? 'Teste' : null; const l = k.acordar(z).sessoes;
    if (l[0].de !== z || l[1].de !== l[0].ate) ruim++;
    for (const x of l) { horas += (x.ate - x.de) / H; if (x.ate > z + 15 * H || (x.de > z + 5 * H && x.de < z + 8 * H)) tarde++; }
    if (l.length > 2) manhas++;
    if (l.every((x) => KEINGEAM.jogo.cidade.sessoes.includes(x.o))) buraco++;
  }
  ok(!ruim, 'entra à meia-noite em ponto e joga a madrugada direto'); ok(!tarde, 'nunca joga de tarde nem de noite antes da meia-noite');
  ok(horas / 60 > 6 && horas / 60 < 8, `joga umas 7 h por dia (${(horas / 60).toFixed(1)} h)`); ok(manhas > 30 && manhas < 60, `volta de manhã em parte dos dias (${manhas} de 60)`);
  ok(!buraco, 'todo dia tem uma vez fora da cidade');
  const v = new Keingeam(null, 22); v.acordar(zero); v.s.dia.v = 1; v.s.dia.sessoes = [{ de: zero + 19 * H, ate: zero + 22 * H, o: 'cacar' }];
  ok(v.acordar(zero + H).sessoes[0].de === zero, 'o dia salvo com o horário velho já muda para o novo');
  const w = new Keingeam(null, 23), D = w.acordar(zero); w.passo(zero + 1000, []); const m = D.sessoes[0].ate; const s1 = w.passo(m + 1000, []);
  ok(w.s.online && !s1.some((a) => a.tipo === 'saiu'), 'troca de atividade no meio da madrugada sem sair do jogo');
}
// 9b) sessão extra (KEINGEAM.dia.extras): entra fora da agenda e sai quando acaba
{
  KEINGEAM.dia.extras = [{ de: '2026-12-25T06:00:00Z', ate: '2026-12-25T07:00:00Z', o: 'cacar' }];
  const k = new Keingeam(null, 7), t = Date.parse('2026-12-25T06:30:00Z');
  k.acordar(t); k.s.dia.sessoes = [];
  const r1 = k.passo(t), r2 = k.passo(Date.parse('2026-12-25T07:01:00Z'));
  KEINGEAM.dia.extras = [];
  ok(r1.some((x) => x.tipo === 'entrou') && r2.some((x) => x.tipo === 'saiu'), 'sessão extra: entra fora da agenda e sai no fim');
  ok(EXTRAS.every((x) => Date.parse(x.ate) > Date.parse(x.de)), 'sessões extras do dados.js com datas válidas');
}

// 9c) background fixo (André 24/12): pessoa que joga; idade, nome real, trabalho e cidade vêm de keingeam-historia.js
{
  const k = online(new Keingeam(null, 5), T0 + 20 * H), t = T0 + 20 * H;
  for (const [txt, it, val] of [['oi, você tem quantos anos?', 'idade', '46'], ['você trabalha com o que?', 'trabalho', ''], ['mora onde?', 'mora', '']]) {
    ok(intencao(txt) === it, `entende "${txt}" (${intencao(txt)})`);
  }
  let idade = 0, cidade = 0, n = 0;
  for (let i = 0; i < 12; i++) { const r = k.ouvir('bia' + i, 'Bia', 'quantos anos você tem?', t + i * 1000); if (r) { n++; if (/46/.test(r.fala)) idade++; } const m = k.ouvir('bia' + i, 'Bia', 'onde você mora?', t + i * 1000 + 500); if (m && /Aracaju|Nordeste/.test(m.fala)) cidade++; }
  ok(n > 0 && idade >= n * 0.6 && cidade > 0, `responde a idade (${idade}/${n}) e a cidade (${cidade}) do background`);
  ok(Object.keys(FALAS).filter((c) => ['idade', 'nomeReal', 'trabalho', 'mora'].includes(c)).length === 4, 'falas de vida real existem');
  const ch = k.s.chat || []; ok(ch.some((e) => e.ouviu === 'quantos anos você tem?' && e.it === 'idade') && ch.some((e) => e.disse && e.chave === 'idade'), `registra a conversa: ouviu + regra + resposta (${ch.length})`);
}
// 9d) zoeira de amigo (André 24/12): palavrão dirigido a ele com tom amigo, entre amigos, é brincadeira; sobre outra pessoa não conta
{
  const t = T0 + 20 * H, k = online(new Keingeam(null, 7), t);
  const P = k.pessoa('dede', 'Dedé'); P.amigo = true; P.apreco = 30; P.conhece = true;
  const r = k.ouvir('dede', 'Dedé', 'e aí, viado, beleza?', t);
  ok(k.apreco('dede').numero >= 30 && k.apreco('dede').magoa === 0 && (!r || FALAS.zoeira.some((f) => f.t === r.fala)), `amigo: "e aí, viado" é zoeira (${r?.fala})`);
  k.ouvir('dede', 'Dedé', 'aquele jogador é viado', t + 5 * 60e3); k.ouvir('dede', 'Dedé', 'aquele monstro é muito forte', t + 10 * 60e3);
  ok(k.apreco('dede').magoa === 0, 'falar de outra pessoa ou de um monstro não ofende');
  const Q = k.pessoa('zeca', 'Zeca'); Q.conhece = true; const a0 = Q.apreco;
  k.ouvir('zeca', 'Zeca', 'e aí, viado, beleza?', t + 20 * 60e3);
  ok(k.apreco('zeca').numero < a0 && k.apreco('zeca').magoa > 0, 'estranho: o mesmo "viado" pega mal');
}
// 9e) irmão (André 24/12): com o Yukmei a amizade começa no máximo e só ele vira "perobo"; outro jogador começa do zero
{
  const t = T0 + 22 * H, k = online(new Keingeam(null, 8), t);
  const P = k.pessoa('acc-y', 'Yukmei'), Q = k.pessoa('acc-z', 'Zeca');
  ok(P.apreco === KEINGEAM.apreco.teto && P.irmao === 1, 'Yukmei já começa com a amizade no máximo');
  ok(Q.apreco === 0 && !Q.irmao, 'outro jogador começa do zero');
  P.amigo = true;
  for (const ev of ['xingou', 'xingou', 'roubouKill', 'ignorou', 'xingou']) k.evento('acc-y', 'Yukmei', ev, t + 60e3);
  k.ouvir('acc-y', 'Yukmei', 'seu lixo, idiota', t + 2 * 60e3);
  ok(P.apreco === KEINGEAM.apreco.teto && P.magoa === 0 && P.amigo, `amizade com o irmão fica no máximo mesmo xingando (${P.apreco})`);
  let perobo = 0, outro = 0;
  for (let i = 0; i < 200; i++) { if (k.preencher('{nome}', P) === 'perobo') perobo++; if (k.preencher('{nome}', Q) === 'perobo') outro++; }
  ok(perobo > 20 && perobo < 180 && outro === 0, `só o Yukmei é chamado de perobo (${perobo}/200)`);
}
// 9f) André 24/12: "do u like banana" -> "Verdade kk" não dá. Gosta de X dá opinião (a mesma sempre), pergunta que ele não
// entende não leva concordância, e inglês ele percebe
{
  const t = T0 + 23 * H, k = online(new Keingeam(null, 4), t); k.pessoa('acc-y', 'Yukmei');
  const r1 = k.ouvir('acc-y', 'Yukmei', 'do u like banana', t), r2 = k.ouvir('acc-y', 'Yukmei', 'você gosta de banana?', t + 60e3);
  const ch = k.s.chat.filter((c) => c.chave).map((c) => c.chave);
  ok(/banana|Banana|Normal|Curto|Não muito|Gosto/.test(r1?.fala || '') && ch[0] === ch[1] && /^gosta/.test(ch[0]), `gosta de banana: opinião, igual nas duas vezes (${r1?.fala} | ${r2?.fala})`);
  const r3 = k.ouvir('acc-y', 'Yukmei', 'qual o sentido da vida?', t + 2 * 60e3);
  ok(FALAS.naoSei.some((f) => r3?.fala?.startsWith(f.t.split('{')[0])) && !FALAS.outro.some((f) => f.t === r3?.fala), `pergunta que não entende: não concorda (${r3?.fala})`);
  k.ouvir('acc-y', 'Yukmei', 'how are you', t + 3 * 60e3);
  ok(k.s.chat.filter((c) => c.chave).slice(-1)[0]?.chave === 'ingles', 'inglês: ele percebe');
  ok(intencao('vc gosta de plantas?') === 'plantas', 'plantas continua com a resposta da história');
  { const c = k.ouvir('acc-y', 'Yukmei', 'e a casa?', t + 4 * 60e3); ok(/casa|lago/i.test(c?.fala || ''), `"e a casa?": fala da casa nova e do lago (André 24/12 14:41) (${c?.fala})`); }
  const Q = k.pessoa('acc-y', 'Yukmei'); Q.esperando = { chave: 'puxa', t: t + 5 * 60e3, fim: t + 15 * 60e3 };
  const p0 = k.ouvir('acc-y', 'Yukmei', 'tem passe pra dungeon?', t + 6 * 60e3, { passes: 0 }), p2 = k.ouvir('acc-y', 'Yukmei', 'vc tem passe?', t + 7 * 60e3, { passes: 2 });
  ok(FALAS.semPasse.some((f) => p0?.fala === f.t.replace('{nome}', 'perobo').replace('{nome}', 'Yukmei')) || /n[ãa]o/i.test(p0?.fala || ''), `sem passe na mochila: diz que não tem (${p0?.fala})`);
  ok(/2/.test(p2?.fala || ''), `com 2 passes: diz que tem (${p2?.fala})`);
  const sg = k.ouvir('acc-y', 'Yukmei', 'onde?', t + 8 * 60e3);
  ok(k.s.chat.filter((c) => c.chave).slice(-1)[0]?.chave === 'assuntoConvite', `depois de chamar pra caçar, segue no assunto (${sg?.fala})`);
  ok(intencao('fa ak') === 'naoSei' && intencao('vc gosta de banana?') === 'gostaDe' && intencao('o céu tá bonito hoje') === 'clima', 'erro de digitação curto pede pra repetir; frase normal segue igual');
}
// 9g) André 24/12 10:30: memória da semana (os assuntos de cada pessoa ficam 7 dias) e o mesmo assunto em 3 dias
// diferentes da semana vira background para sempre
{
  const k = new Keingeam(null, 5); k.s.online = true; const D = 864e5, t0 = Date.parse('2026-12-24T15:00:00Z');
  const o = (x, t) => k.ouvir('acc-y', 'Yukmei', x, t, {})?.fala || '';
  ok(intencao('fui pescar no rio com meu sogro') !== 'tchau' && intencao('fui nessa') === 'tchau', '"fui pescar" não é tchau; "fui nessa" é');
  ok(assuntosDe('kkkk isso aí mano, bora upar').length === 0 && assuntosDe('fui pescar com a Sandra').includes('pescar'), 'assunto: palavra que diz algo, sem ligação nem chat');
  o('fui pescar no rio com meu sogro', t0);
  const l1 = o('lembra da pescaria?', t0 + 60e3);
  ok(/pesca/i.test(l1), `lembra no mesmo dia, pescaria = pescar (${l1})`);
  o('amanhã cedo tem pescaria de novo', t0 + D);
  ok(!(k.s.fundo || []).length, 'dois dias ainda não é background');
  const l2 = o('lembra da guitarra?', t0 + D + 60e3);
  ok(!/lembro sim|claro!/i.test(l2), `o que não falou ele não lembra (${l2})`);
  o('pescando aqui com o sogro de novo', t0 + 2 * D + 3600e3);
  ok(k.s.fundo?.some((f) => f.k === 'pesc' && f.conta === 'acc-y'), 'terceiro dia diferente da semana: virou background');
  const l3 = o('lembra do pescar?', t0 + 30 * D);
  ok(/pesca/i.test(l3) && !/não lembro|esqueci|passou batido/i.test(l3), `background não some depois de 30 dias (${l3})`);
  o('comprei uma guitarra', t0 + 30 * D + 120e3);
  const l4 = o('lembra da guitarra?', t0 + 38 * D);
  ok(/não lembro|esqueci|passou batido|conta de novo/i.test(l4), `assunto de uma vez some depois da semana (${l4})`);
  // ele mesmo puxa um assunto de outro dia
  const k2 = new Keingeam(null, 9); k2.s.online = true; k2.ouvir('acc-y', 'Yukmei', 'comprei uma guitarra nova', t0, {});
  const P = k2.s.pessoas['acc-y']; P.amigo = true; let puxou = '';
  for (let i = 0; i < 200 && !puxou; i++) { const ti = t0 + D + i * 3 * 3600e3; k2.s.humor = 0.5; P.ultima = 0; P.visto = ti; P.encontro = { de: 0, fala: 0, quer: true }; const r = k2.puxarAssunto({ conta: 'acc-y', online: true }, ti); if (r && /guitarra/i.test(r.fala)) puxou = r.fala; }
  ok(puxou, `puxa assunto de outro dia (${puxou})`);
}
// 9h) André 24/12 10:56: não chega falando toda vez que ele loga. Espera 5 a 10 min e só às vezes (20% a 50%, pelo humor)
// manda alguma coisa; se não quis, fica na dele até a pessoa falar
{
  const t0 = Date.parse('2026-12-24T15:00:00Z'); let chamou = 0, cedo = 0, logins = 0;
  for (let n = 0; n < 60; n++) {
    const k = new Keingeam(null, 100 + n); k.acordar(t0); k.s.online = true; k.s.humor = 0;
    const P = k.pessoa('acc-x', 'Amigo'); P.amigo = true; P.conhece = true; P.apreco = 40; logins++;
    let primeira = null;
    for (let m = 0; m <= 40; m++) { const r = k.puxarAssunto({ conta: 'acc-x', online: true }, t0 + m * 60e3); if (r && primeira === null) primeira = m; }
    if (primeira !== null) { chamou++; if (primeira < 5) cedo++; }
  }
  ok(cedo === 0, `nunca fala nos primeiros 5 min depois que o amigo entra (${cedo})`);
  ok(chamou >= logins * 0.15 && chamou <= logins * 0.6, `só às vezes chama no login: ${chamou} de ${logins}`);
}
// 9i) André 24/12 10:57: pede favor só quando precisa (dungeon, ajuda, equipamento), mesmo quando decidiu ficar na dele
{
  const t0 = Date.parse('2026-12-24T15:00:00Z'), k = new Keingeam(null, 31); k.acordar(t0); k.s.online = true; k.s.humor = 0.2;
  const P = k.pessoa('acc-x', 'Amigo'); P.amigo = true; P.conhece = true; P.apreco = 40;
  k.puxarAssunto({ conta: 'acc-x', online: true }, t0); P.encontro.quer = false; // ficou na dele
  let r = null, m = 1;
  for (; m < 30 && !r; m++) r = k.puxarAssunto({ conta: 'acc-x', online: true }, t0 + m * 60e3);
  ok(!r, 'sem precisar de nada e na dele: não fala');
  k.precisa = { tipo: 'dungeon', coisa: 'Fenda do Warrok' };
  r = k.puxarAssunto({ conta: 'acc-x', online: true }, t0 + 31 * 60e3);
  ok(r && /Fenda do Warrok/.test(r.fala), `precisa: pede, mesmo na dele (${r?.fala})`);
  const resp = k.ouvir('acc-x', 'Amigo', 'bora', t0 + 32 * 60e3);
  ok(resp?.acao?.tipo === 'time', `aceitou: chama pro time (${resp?.fala})`);
  const de = k.puxarAssunto({ conta: 'acc-x', online: true }, t0 + 120 * 60e3);
  ok(!de || !/Fenda/.test(de.fala), 'o mesmo pedido não repete no mesmo dia');
  k.precisa = { tipo: 'equip', coisa: 'capacete' }; P.esperando = null;
  let e1 = null, mm = 121; for (; mm < 140 && !e1; mm++) e1 = k.puxarAssunto({ conta: 'acc-x', online: true }, t0 + mm * 60e3);
  ok(e1 && /capacete/.test(e1.fala), `pede equipamento (${e1?.fala})`);
  const e2 = k.ouvir('acc-x', 'Amigo', 'nao', t0 + mm * 60e3);
  ok(e2 && !e2.acao && /viro|jeito|Sozinho|depois/.test(e2.fala), `recusou: ele se vira (${e2?.fala})`);
}
// 10) o simulado roda inteiro (3 dias, 5 jogadores falsos)
{
  const saida = execFileSync(process.execPath, [new URL('../keingeam/simulado.mjs', import.meta.url).pathname, '3', '1'], { encoding: 'utf8' });
  ok(/## Perfil: parceiro/.test(saida) && /## Perfil: grosso/.test(saida) && !/undefined|NaN/.test(saida), 'simulado roda e escreve o relatório');
}
