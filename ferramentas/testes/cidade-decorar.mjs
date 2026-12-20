// Cidade viva parte 6 (André 2026-12-18: "a casa do governador decorável, com baú pessoal"): com a Casa do Governador
// pronta, o dono põe móveis (o baú pessoal, a bigorna...) no salão de baixo; a passagem da porta, o canto do Intendente,
// as paredes e o lado de fora da casa continuam bloqueados; em obra, a casa inteira bloqueia. O baú lá dentro guarda. Sem rede.
// Uso: node ferramentas/testes/cidade-decorar.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.prog.vigor = 999;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), L = s.loteDe(a);
let avisos = [];
s.evento = ((ev0) => (ev) => { if (ev.t === 'aviso' && ev.para === 'A') avisos.push(ev.texto); return ev0.call(s, ev); })(s.evento);
const por = (k, lx, lz, r = 0) => { avisos = []; a.prog.mochila[0] = { k: 'obra_' + k, n: 1 }; const n = L.pecas.length; a.x = B.x - 2; a.z = B.z + 1; s.construir('A', { k, x: B.x + lx, z: B.z + lz, r }); return L.pecas.length > n; };
// em obra (CIDADE.obraGov): a casa toda bloqueia
const Cd = s.cidadeDe(B);
if (!Cd.gov) { Cd.gov = { m: {}, fim: Date.now() + 3600e3, c: Date.now() }; s.refazerBases(); }
ok(!por('bau', -3, -1) && /prédio da cidade/.test(avisos.join()), 'casa em obra: nada lá dentro: ' + avisos.join(' | '));
// pronta: o salão de baixo é do dono
delete Cd.gov; s.refazerBases();
const dec = CIDADE.governador.dentro.decorar;
ok(!!dec, 'CIDADE.governador.dentro.decorar existe');
ok(por('bau', -3, -1), 'baú pessoal no salão do Governador: ' + avisos.join(' | '));
ok(por('bigorna', 0, -2), 'bigorna no fundo do salão: ' + avisos.join(' | '));
ok(!por('bau', 0, 2.4) && /prédio da cidade/.test(avisos.join()), 'na passagem da porta não: ' + avisos.join(' | '));
ok(!por('bau', 3.4, -2.8), 'no canto do Intendente não: ' + avisos.join(' | '));
ok(!por('bau', 3.4, -0.9), 'em cima da mesa do Intendente não: ' + avisos.join(' | '));
ok(!por('bau', 6.4, 0, 1), 'na parede da direita não: ' + avisos.join(' | '));
ok(!por('bau', 7.2, 0, 1), 'do lado de fora, colado na casa, não: ' + avisos.join(' | '));
ok(!por('bau', 0, -5.5), 'atrás da casa (no retângulo dela) não: ' + avisos.join(' | '));
// o baú lá dentro é um baú de verdade (estoque próprio)
const bau = L.pecas.find((p) => p.k === 'bau');
ok(bau && Math.abs(bau.x - (B.x - 3)) < 0.01 && Math.abs(bau.z - (B.z - 1)) < 0.01, 'o baú ficou onde o dono pôs');
ok(L.pecas.filter((p) => p.k === 'bau').length === 1, 'um baú pessoal no lote do dono');
// o app recebe a área sem o piso de tábuas bloqueando
const Ap = s.dadosLote(L).area;
const dentro = (x, z) => Ap.sol.some(([ox, oz, c, sn, hw, hd]) => Math.abs((x - ox) * c + (z - oz) * sn) < hw && Math.abs(-(x - ox) * sn + (z - oz) * c) < hd);
ok(!dentro(B.x - 1, B.z - 1.5), 'no app o meio do salão está livre');
ok(dentro(B.x, B.z + 2.4) && dentro(B.x + 7, B.z), 'no app a porta e o lado de fora estão bloqueados');
