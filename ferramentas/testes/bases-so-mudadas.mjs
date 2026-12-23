// Só as bases que mudaram (André 2026-12-19: "o ping lag spike continua muito alto ali na cidade... as fornalhas estão
// travando tudo... dá até desconect"): cada aviso mandava TODAS as cidades a todos e o Poco parava 0,5-1 s para ler.
// Agora o app novo (basesD) recebe só as que mudaram + as chaves de todas; o app antigo continua recebendo tudo; quem
// entra recebe tudo; sem mudança nenhuma, nada vai. Sem rede.
// Uso: node ferramentas/testes/bases-so-mudadas.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const novo = s.adicionarJogador('N', 'Novo', undefined, { conta: 1 }); novo.basesD = true;
const velho = s.adicionarJogador('V', 'Velho', undefined, { conta: 2 });
let evs = [];
const e0 = s.evento; s.evento = function (x) { if (x.t === 'bases') evs.push(x); return e0.call(this, x); };
const total = Object.keys(s.basesCla).length;
s.enviarBases('N'); s.enviarBases('V');
ok(evs.length === 2 && evs.every((e) => !e.delta && e.lista.length === total), `quem entra recebe todas (${total})`);
evs = []; s.avisarBases();
const n1 = evs.find((e) => e.para === 'N'), v1 = evs.find((e) => e.para === 'V');
ok(v1 && v1.lista.length === total && !v1.delta, 'app antigo: tudo, como antes');
ok(!n1, 'o app novo já tem tudo desde que entrou: nada vai');
evs = []; s.avisarBases();
ok(!evs.some((e) => e.para === 'N'), 'nada mudou: o app novo não recebe nada');
const B0 = Object.values(s.basesCla)[0]; s.cidadeDe(B0).pr.push({ t: 'forja', lx: -12, lz: -1, r: 0 }); s.refazerBases(); // a forja agora é prédio da cidade (23/12)
const B = Object.values(s.basesCla).find((b) => s.basesDesenho[b.k]?.forja);
ok(B, 'uma cidade com forja');
B.fogoForja = Date.now() + 60000;
evs = []; s.avisarBases();
const n2 = evs.find((e) => e.para === 'N');
const tudo = JSON.stringify(evs.find((e) => e.para === 'V')).length, so = JSON.stringify(n2).length;
ok(n2 && n2.delta === 1 && n2.so.length === total && n2.lista.length === 1 && n2.lista[0].k === B.k && n2.lista[0].forja?.fogo, 'o fogo da forja acendeu: só essa cidade vai, com as chaves de todas');
ok(so * 4 < tudo, `o aviso ficou bem menor (${so} contra ${tudo} bytes)`);
