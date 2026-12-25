// Keingeam: compromisso marcado, afinidade e fazer as pazes (André 2026-12-25, pontos 3 a 5): shared/keingeam-compromisso.js.
// Uso: node ferramentas/testes/keingeam-compromisso.mjs
import { ok, K, T0, mundo, prontos } from './_keingeam-mundo-base.mjs';
import { Keingeam } from '../../shared/keingeam.js';
import { lerCompromisso, quandoE } from '../../shared/keingeam-compromisso.js';
import { limpa } from '../../shared/keingeam-entende.js';

const H = 3600e3, DIA = 24 * H, MIN = 60e3, br = (s) => Date.parse(`${s}:00-03:00`);
const T = br('2026-12-25T01:00'); // sexta, 1h da manhã
const le = (x, t = T) => { const r = lerCompromisso(limpa(x).nu, t); return !r ? null : r.t ? new Date(r.t - 3 * H).toISOString().slice(0, 16) : `dia+${r.dia}`; };
const novo = (nome = 'Bruno', semente = 5) => { const k = new Keingeam(null, semente); k.acordar(T); k.s.online = true; k.s.humor = 0; const P = k.pessoa('b', nome); P.conhece = true; P.amigo = true; P.apreco = Math.max(P.apreco, 40);
  return { k, P, diz: (x, t = T) => k.ouvir('b', nome, x, t, {}) }; };

// 1) entende o dia e a hora
for (const [x, q] of [['domingo 2h você loga?', '2026-12-27T02:00'], ['bora caçar amanhã às 9h30?', '2026-12-26T09:30'], ['vamos jogar hoje às 3', '2026-12-25T03:00'], ['amanhã meia-noite a gente joga', '2026-12-26T00:00'], ['entra 10 da noite hoje', '2026-12-25T22:00'],
  ['bora dungeon sábado 1 da manhã', '2026-12-26T01:00'], ['bora daqui a 2 horas', '2026-12-25T03:00'], ['sexta 1h bora', '2027-01-01T01:00'], ['amanhã a gente joga?', 'dia+1'], ['bora sábado?', 'dia+1']]) ok(le(x) === q, `"${x}" = ${le(x)}`);
for (const x of ['bora caçar', 'bora matar as 3 aranhas', 'joguei 3h ontem', 'vou dormir às 2h', 'que horas tu entra amanhã?', 'me ajuda com 2 packs', 'bora fazer as duas', 'vou trabalhar amanhã 8h', 'a gente caçou umas 3 horas'])  ok(le(x) === null, `"${x}" não é convite marcado (${le(x)})`);
ok(quandoE(br('2026-12-26T00:00'), T) === 'amanhã à meia-noite' && quandoE(br('2026-12-27T09:30'), T) === 'domingo às 9h30', 'fala o dia e a hora');
// 2) marca, recusa e desmarca
{ const { k, P, diz } = novo(); let f; for (let i = 0; i < 9 && !P.comp; i++) f = diz('domingo 2h você loga?', T + i * MIN); ok(P.comp?.t === br('2026-12-27T02:00') && /domingo às 2h/i.test(f.fala), `marcou: ${f.fala}`);
  ok(/domingo às 2h/i.test(diz('tá de pé?', T + H).fala), 'lembra do que marcou'); ok(new Keingeam(JSON.parse(JSON.stringify(k.s))).s.pessoas.b.comp.t === P.comp.t, 'fica no save');
  const m = P.magoa; diz('não vou poder domingo', T + 2 * H); ok(!P.comp && P.magoa === m && P.disse === 'compDesmarcou', 'desmarcar avisando não chateia'); }
{ const { P, diz } = novo('Yukmei'); diz('bora jogar hoje às 22h?'); ok(!P.comp && P.disse === 'compForaHora', 'fora do horário dele recusa, até para o irmão'); diz('amanhã a gente joga?', T + MIN); ok(P.disse === 'compQueHoras', 'sem hora, pergunta'); const f = diz('1h', T + 2 * MIN); ok(P.comp?.t === br('2026-12-26T01:00'), `e marca com a resposta: ${f.fala}`); }
{ const { k, P, diz } = novo(); P.amigo = false; P.apreco = 0; diz('bora caçar amanhã 1h'); ok(!P.comp && P.disse === 'compEstranho', 'estranho não marca'); P.apreco = -30; diz('bora caçar amanhã 1h', T + 9 * MIN); ok(!P.comp && P.disse === 'compNao', 'nem quem ele evita');
  P.apreco = 40; P.amigo = true; k.pessoa('c', 'Ciro').comp = { t: br('2026-12-26T01:00') }; diz('bora caçar amanhã 1h', T + 20 * MIN); ok(P.disse === 'compOcupado', 'não marca com dois na mesma hora'); }
// 3) na hora: entra, chama e vai; quem fura e quem avisa
{ const anda = (k, de, ate, contas) => { const s = []; for (let t = de; t <= ate; t += MIN) s.push(...k.passo(t, contas(t))); return s; };
  const q = br('2026-12-26T07:00'); // 7h: hora em que ele nunca joga sozinho
  { const { k, P } = novo(); P.comp = { t: q }; const s = anda(k, q - 30 * MIN, q + 5 * MIN, () => [{ conta: 'b', online: true }]); ok(k.s.online && s.some((x) => x.tipo === 'entrou'), 'entrou só por causa do encontro'); ok(k.passo(q + 50 * MIN, []) && k.s.online && k.passo(q + 65 * MIN, []) && !k.s.online, 'fica 1 h com ela e sai'); ok(s.some((x) => x.acao?.tipo === 'cacarJunto'), 'e vai até a pessoa'); ok(P.por.cumpriu?.n === 1 && !P.comp && !P.furo, 'guarda que ela apareceu'); }
  { const { k, P } = novo(); P.comp = { t: q }; const a = P.apreco; anda(k, q - 5 * MIN, q + 30 * MIN, () => []); ok(P.por.furou?.n === 1 && P.apreco < a && P.furo && !P.furo.eu, 'não apareceu: furou'); k.s.dia.sessoes.push({ de: q + 31 * MIN, ate: q + 2 * H, o: 'cacar' }); const s = anda(k, q + 31 * MIN, q + 45 * MIN, () => [{ conta: 'b', online: true }]); ok(s.filter((x) => x.fala).length === 1 && P.disse === 'compFurou', `cobra uma vez só: ${s.find((x) => x.fala)?.fala}`); }
  { const { k, P } = novo('Yukmei'); P.comp = { t: q }; k.acordar(q); k.s.dia.sessoes.push({ de: q + 30 * MIN, ate: q + 4 * H, o: 'cacar' }); const a = P.apreco; anda(k, q - 5 * MIN, q + 30 * MIN, () => []); ok(P.apreco === a && P.magoa === 0 && k.relacao(P) === 'amigo', 'o irmão furou: nada muda'); k.s.online = true; ok(/bico|hoje|zoar/i.test(k.ouvir('b', 'Yukmei', 'tá chateado comigo?', q + 40 * MIN, {}).fala), 'só rende brincadeira no dia'); ok(k.ouvir('b', 'Yukmei', 'bora caçar', q + 50 * MIN, {}).acao?.tipo === 'cacarJunto', 'e aceita caçar igual'); }
  { const { k, P } = novo(); P.comp = { t: q }; k.passo(q + 3 * H, []); ok(P.furo?.eu && !P.por?.furou, 'servidor parado na hora: quem falhou foi ele'); } }
// 4) afinidade
{ const { k, P, diz } = novo(); const f = diz('eu também adoro surfar'); ok(P.afim?.surf === 1 && f, `gosto em comum: ${f.fala}`); ok(/surf/i.test(diz('a gente combina?', T + MIN).fala), 'lembra do que têm em comum');
  const g = (af) => { const { k, P } = novo(); P.apreco = 10; P.afim = af; k.evento('b', 'Bruno', 'ajudou', T); return P.apreco; }; ok(g({ surf: 1, plantas: 1 }) > g({}) && g({ surf: -1 }) < g({}), 'a amizade cresce mais rápido com quem combina'); }
// 5) pazes
{ const cura = (tipos) => { const { k, P } = novo(); P.amigo = false; P.apreco = 5; P.magoa = 0.7; let paz = null; for (const x of tipos) { const f = k.evento('b', 'Bruno', x, T); if (/^paz/.test(P.disse || '')) paz ||= f?.fala; } return { m: P.magoa, paz }; };
  const d = cura(['desculpa', 'desculpa', 'desculpa', 'desculpa']), a = cura(['ajudou', 'ajudou']); ok(d.m > 0.5 && !d.paz, `pedir desculpa 4 vezes no dia não resolve (mágoa ${d.m.toFixed(2)})`); ok(a.m < 0.3 && a.paz, `ajudar 2 vezes resolve (mágoa ${a.m.toFixed(2)}): ${a.paz}`);
  const { k, P, diz } = novo(); P.amigo = false; P.apreco = 5; k.evento('b', 'Bruno', 'xingou', T); P.magoa = 0.8; const f = diz('desculpa', T + MIN); ok(P.disse === 'desculpaAjuda' && /xingou/i.test(f.fala), `diz o que quer: ${f.fala}`); }
// 6) no mundo: marcou, a hora chega, ele entra e o corpo vai até a pessoa
{ const W = mundo(), S = W.s, k = W.k, o = prontos(S, S.adicionarJogador('b1', 'Bruno', {}, { progresso: { nivel: 5, raca: K.raca } })); o.conta = 'b1'; W.entrar(); o.x = k.j.x + 40; o.z = k.j.z; const P = k.cab.pessoa('b1', 'Bruno'); P.apreco = 40; P.amigo = true; P.comp = { t: S.agoraKein() };
  ok(k.cab.passo(S.agoraKein() + 1000, [{ conta: 'b1', online: true }]).some((a) => { if (!a.acao) return false; S.fazerKeingeam(a, S.agoraKein()); return true; }) && k.cab.indo('b1'), 'na hora marcada, vendo a pessoa, o corpo assume que vai'); }
{ const W = mundo(), S = W.s, k = W.k, o = prontos(S, S.adicionarJogador('b1', 'Bruno', {}, { progresso: { nivel: 5, raca: K.raca } })); o.conta = 'b1'; W.entrar(); o.x = k.j.x + 400; o.z = k.j.z; const P = k.cab.pessoa('b1', 'Bruno'); P.apreco = 40; P.amigo = true; P.comp = { t: S.agoraKein() };
  const a = k.cab.passo(S.agoraKein() + 1000, [{ conta: 'b1', online: true }]).find((x) => x.fala); ok(/^compCade/.test(P.disse) && a?.acao?.tipo !== 'cacarJunto' && !k.cab.indo('b1'), `longe e sem time: só chama no chat (${a?.fala})`); }
console.log('keingeam-compromisso: tudo certo');
