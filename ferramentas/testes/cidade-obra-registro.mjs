// O material que o líder bot entrega na obra da cidade fica no registro do clã (relatório 9h 25/12: o Baú do Clã esvaziava
// de pedra e ferro na obra sem nada anotado, e o alarme "material sumiu do clã" disparava 29 vezes por dia). Vale para a obra
// de prédio (obraBotCidade) e para a Casa do Governador (govBotEntrega). Uso: node ferramentas/testes/cidade-obra-registro.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC } from '../../shared/index.js';
import { CIDADE } from '../../shared/dados.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null); s.passoBasesNpc();
const CN = CLAS_NPC.find((C) => s.baseDoClaNpc(C)), B = s.baseDoClaNpc(CN), E = s.clasNpc[CN.id];
const C = s.cidadeDe(B); delete C.gov;
// uma obra de casa esperando pedra e madeira, com o material no Baú do Clã
C.pr.push({ t: 'casa', lx: -30, lz: 30, r: 0, obra: 3, f: { pedra: 20, madeira: 10 }, c: Date.now() });
E.bau = [{ k: CIDADE.itemDe.pedra, n: 50 }, { k: CIDADE.itemDe.madeira, n: 50 }];
E.log ||= []; const n0 = E.log.length;
s.obraBotCidade(B, E, CN);
const ob = C.pr.find((p) => p.lx === -30 && p.lz === 30), novos = E.log.slice(n0);
ok(!ob.f, 'o material saiu do Baú do Clã para a obra');
ok(novos.some((l) => /30 de material do Baú do Clã entregue na obra \(Casa/.test(l.txt)), `anotado no registro do clã: ${novos.map((l) => l.txt).join(' | ') || '(nada)'}`);
// a Casa do Governador do mesmo jeito
C.gov = { m: {}, fim: 0, c: Date.now() }; E.bau = Object.keys(CIDADE.obraGov.custo).map((k) => ({ k, n: 999 }));
const n1 = E.log.length; s.govBotEntrega(B, E, CN, Date.now());
ok(E.log.slice(n1).some((l) => /entregue na Casa do Governador/.test(l.txt)), 'a entrega na Casa do Governador também fica anotada');
