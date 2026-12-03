// Vagas de recruta pelo nível do clã (André 2026-12-03: "em vez de ser 6, ser 5 no total... nível 1 não pode botar um bot,
// nível 2 a gente já consegue botar o bot... nível 5 vão ficar 4 bots"; "quem já tá do jeito que tá aqui, fica").
// Uso: node ferramentas/testes/cla-vagas-nivel.mjs
import '../../shared/index.js';
import { CLA, vagasCla, vagasClaNpc, CLAS_NPC, TIME } from '../../shared/dados.js';
import { regraRecrutar, claValido } from '../../shared/cla.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

ok(CLA.recrutas === 4 && CLA.max === 5, 'líder + 4 recrutas; clã vai até o Nv 5');
ok(CLA.recrutas + 1 <= TIME.max, `o clã inteiro cabe no time (${CLA.recrutas + 1} <= ${TIME.max})`);
ok([1, 2, 3, 4, 5].map(vagasCla).join(',') === '0,1,2,3,4', `vagas por nível: ${[1, 2, 3, 4, 5].map(vagasCla)}`);
ok(vagasCla(0) === 0 && vagasCla(9) === 4, 'nível fora da faixa não passa de 0..4');
const T = CLA.tiers[0];
ok(/Nv 2/.test(regraRecrutar(1, 0, T) || ''), 'clã Nv 1: não contrata ninguém (só a base)');
ok(regraRecrutar(2, 0, T) === null && !!regraRecrutar(2, 1, T), 'clã Nv 2: 1 recruta');
ok(regraRecrutar(5, 3, T) === null && /máximo/.test(regraRecrutar(5, 4, T) || ''), 'clã Nv 5: 4 recrutas e para');
ok(!!regraRecrutar(5, 5, T), 'quem já tem 5 (regra antiga) não contrata mais');
// clã bot: mesma regra (os fixos contam)
const C = CLAS_NPC.find((c) => c.membros.length <= 1) || { lider: 'x', membros: ['x'] };
ok([1, 2, 3, 4, 5].map((n) => vagasClaNpc(C, n, { fora: C.membros })).join(',') === '0,1,2,3,4', 'clã bot sem fixos: mesmas vagas do jogador');
// save antigo com 5 recrutas no Nv 5: ninguém sai
const m = Array.from({ length: 5 }, (_, i) => ({ id: 'rcteste' + i, nome: 'R ' + i, nv: 10 }));
const v = claValido({ n: 'Clã Velho', nv: 5, m });
ok(v.m.length === 5 && v.nv === 5, 'clã de antes com 5 recrutas: fica com os 5 (ninguém é demitido)');
const v2 = claValido({ n: 'Clã Velho', nv: 2, m: m.slice(0, 2) });
ok(v2.m.length === 2 && v2.nv === 2, 'clã Nv 2 de antes com 2 recrutas: fica com os 2');
