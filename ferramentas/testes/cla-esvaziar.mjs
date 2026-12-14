// Botão "Esvaziar bags" (André 2026-11-26): o recruta vai ao Baú do Clã, guarda o que o clã usa e vende o resto;
// ferramenta, poção, semente e o travado ficam com ele. Vale para todo clã (aqui um clã bot).
// Uso: node ferramentas/testes/cla-esvaziar.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, ITENS } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { contar, guardar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada;
E.nv = 1; E.bau = Array(CLA.bauCla).fill(null);
const m = sortearRecruta(Math.random, CLA.tiers[0], 10, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true);
const x = s.amigosIa.find((o) => o.AMIGA.id === m.id), a = x?.amiga;
ok(!!a, 'recruta no mundo');
a.prog.mochila.fill(null); a.prog.ouro = 100;
a.ia.levar = { r: 'lenha', item: 'lenha', nome: 'lenha' }; // ordem: só a lenha vai ao baú (André 2026-11-29)
guardar(a.prog.mochila, { k: 'lenha', n: 40 }); guardar(a.prog.mochila, { k: 'pedra', n: 20 }); guardar(a.prog.mochila, { k: 'couro', n: 30 }); guardar(a.prog.mochila, { k: 'alma_chama', n: 2 });
guardar(a.prog.mochila, { k: 'pocao', n: 3 }); guardar(a.prog.mochila, { k: 'picareta', n: 1 });
const lixo = Object.keys(ITENS).find((k) => !s.precisaCla().has(k) && ITENS[k].venda > 0 && !ITENS[k].comida && !ITENS[k].usar && !ITENS[k].lugar && k !== 'pocao' && !k.startsWith('semente_') && k !== 'tomo');
guardar(a.prog.mochila, { k: lixo, n: 5 });
const trav = { k: 'cristal', n: 4, h: 1 }; a.prog.mochila[a.prog.mochila.indexOf(null)] = trav;
a.prog.mochila[a.prog.mochila.indexOf(null)] = { k: 'barquinho', n: 1 }; // com barquinho: lenha e couro não ficam

ok(s.esvaziarRecruta(x).endsWith('esvaziar a bolsa no Baú do Clã'), 'aceitou a ordem');
ok(s.esvaziarRecruta(x).includes('já está indo'), 'não repete enquanto vai');
ok(s.fazendoRecruta(a, p).includes('esvaziar'), 'painel mostra o que faz');
ok(s.esvaziarPassoRecruta(x, a, 0.1), 'deu o passo (clã bot sem base: guarda ali mesmo)');
ok(contar(E.bau, 'lenha') === 40 && contar(E.bau, 'pedra') === 0 && contar(E.bau, 'alma_chama') === 0, 'só a lenha da ordem vai ao Baú do Clã');
ok(contar(E.bau, 'couro') === 0, 'o couro que ele não pediu não vai ao baú');
ok(contar(E.bau, lixo) === 0, `${lixo} não vai ao baú (vende ou guarda para o leilão)`);
ok(contar(a.prog.mochila, 'pocao') === 3 && contar(a.prog.mochila, 'picareta') === 1, 'poção e picareta ficam com ele');
ok(a.prog.mochila.includes(trav), 'item travado fica');
ok(!a.ia.esvaziar && /Guardou 40/.test(a.ia.funcaoSt.txt), `terminou: ${a.ia.funcaoSt.txt}`);
a.prog.mochila.fill(null); guardar(a.prog.mochila, { k: 'pocao', n: 3 });
ok(s.esvaziarRecruta(x).includes('bolsa vazia'), 'nada mais para esvaziar');

// baú cheio: o que o clã usa não é vendido
a.ia.levar = { r: 'lenha', item: 'lenha', nome: 'lenha' }; a.ia.levarBase = null; E.bau.fill({ k: 'pedra', n: 999999 }); guardar(a.prog.mochila, { k: 'lenha', n: 10 });
s.esvaziarRecruta(x); s.esvaziarPassoRecruta(x, a, 0.1);
ok(contar(a.prog.mochila, 'lenha') === 10, 'baú cheio: a lenha fica com ele, não vende');
ok(/encheu/.test(a.ia.funcaoSt.txt), 'avisa que o baú encheu');

// o que ele farmou no Livre antes da ordem não é do clã (André 2026-11-29): só o que passa disso vai ao baú
E.bau.fill(null); a.prog.mochila.fill(null); a.ia.levar = { r: 'couro', item: 'couro', nome: 'couro' }; a.ia.levarBase = null;
guardar(a.prog.mochila, { k: 'couro', n: 30 }); s.marcarBaseLevar(a); // 30 do Livre
guardar(a.prog.mochila, { k: 'couro', n: 7 }); // 7 da ordem
ok(s.levarQtd(a) === 7, 'só 7 contam como da ordem');
s.depositarRecruta(x);
ok(contar(E.bau, 'couro') === 7 && contar(a.prog.mochila, 'couro') === 30, 'só os 7 da ordem vão ao baú; os 30 do Livre ficam com ele');

// entrou na dungeon com o time no meio do recado (robô de cenário 14/12: Cíntia e Laura largavam a Fenda e iam ao Baú)
a.prog.mochila.fill(null); guardar(a.prog.mochila, { k: 'lenha', n: 5 }); a.ia.levar = { r: 'lenha', item: 'lenha', nome: 'lenha' }; a.ia.levarBase = null; E.bau.fill(null);
s.esvaziarRecruta(x);
ok(!!a.ia.esvaziar, 'recado do Esvaziar aceito antes da dungeon');
const Dg = (await import('../../shared/dungeon.js')).DUNGEONS_GRADE[0];
s.levarParaDungeon({ id: 'teste', D: Dg, fog: 1 }, a);
ok(!a.ia.esvaziar, 'ao entrar na dungeon o recruta larga o recado e fica com o time');
