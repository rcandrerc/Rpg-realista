// A Casa do Governador nasce em obra (André 2026-12-18 12:23/12:24, estilo Age of Empires): fundou, aparece a obra; o líder
// entrega lenha e pedra (mochila, depois Baú do Clã); com tudo entregue, CIDADE.obraGov.horas h e chegam os moradores.
// Clã bot entrega do baú dele e compra o que faltar depois de botCompraH h. Sem rede.
// Uso: node ferramentas/testes/cidade-obra-governador.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, contar } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const O = CIDADE.obraGov, H = 3600e3;

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), C = B.cidade;
ok(C?.gov && C.mor === 0, 'fundou: a Casa do Governador em obra, sem morador');
ok(s.basesDesenho[B.k].pecas.some((p) => p.m === 'cid_governador_obra'), 'no centro: a obra (meia parede)');
ok(/Governador/.test(motivoPredio(B, 'casa', 0, 25)), 'a cidade só constrói depois da casa pronta');
const D = s.cidadeDesenho(B);
ok(D.gov && D.gov.c.lenha === O.custo.lenha && D.gov.m.lenha === 0 && !D.gov.fim, 'o app recebe o que custa e o que já entrou (placa 0/60)');
// passa o tempo: nada acontece sem material
const t0 = Date.now();
s.passoCidades(t0 + 30 * H);
ok(C.gov && C.mor === 0, 'sem material a obra espera');
// entrega parte da mochila
let av = ''; const ev0 = s.evento.bind(s); s.evento = (e) => { if (e?.t === 'aviso' && e.para === 'A') av = e.texto; return ev0(e); };
a.prog.mochila[0] = { k: 'lenha', n: 25 };
s.cla('A', { acao: 'cidadeGov' });
ok(C.gov.m.lenha === 25 && contar(a.prog.mochila, 'lenha') === 0 && /Falta/.test(av), 'entregou 25 lenha da mochila: falta o resto');
// o resto do Baú do Clã
const bau = s.bauDoCla({ conta: a.conta });
bau.itens[0] = { k: 'lenha', n: 50 }; bau.itens[1] = { k: 'pedra', n: 45 };
s.cla('A', { acao: 'cidadeGov' });
ok(C.gov.m.lenha === 60 && C.gov.m.pedra === 40 && contar(bau.itens, 'lenha') === 15 && contar(bau.itens, 'pedra') === 5, 'o resto saiu do Baú do Clã, só o que faltava');
ok(C.gov.fim > 0 && /pronta em/.test(av), 'tudo entregue: começa a contar as horas');
s.passoCidades(C.gov.fim - 1000);
ok(C.gov, 'antes das horas: ainda em obra');
s.passoCidades(C.gov.fim + 1000);
ok(!C.gov && C.mor === CIDADE.inicio, 'pronta: chegaram os primeiros moradores');
ok(s.basesDesenho[B.k].pecas.some((p) => p.m === 'cid_governador') && !motivoPredio(B, 'casa', 0, 25), 'a casa de verdade no centro, e a cidade já constrói');
// clã bot: entrega do baú dele e compra o que faltar
const Bn = Object.values(s.basesCla).find((o) => o.k[0] === 'n');
const E = s.clasNpc[Bn.k.slice(1)];
s.novaCidadeObra(Bn, t0);
E.bau = Array(60).fill(null); E.bau[0] = { k: 'lenha', n: 30 };
s.passoCidadesNpc(t0 + H);
ok(Bn.cidade.gov.m.lenha === 30 && !Bn.cidade.gov.fim, 'clã bot: entregou a lenha do baú dele');
s.passoCidadesNpc(t0 + (O.botCompraH + 1) * H);
ok(Bn.cidade.gov.fim > 0 || (E.cofre | 0) < 300, 'clã bot: depois de 24 h compra o resto com o cofre (se tem ouro)');
