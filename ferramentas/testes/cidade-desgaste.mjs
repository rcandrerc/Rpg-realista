// Desgaste e conserto dos prédios da cidade (proposta aprovada pelo André em 17/12: "cada prédio dura de 45 a 150 dias sem
// reparo, fica com cara de velho abaixo de 50% e vira ruína em 0%"; carpinteiros consertam com material, ou você com o
// martelo). Sem rede. Uso: node ferramentas/testes/cidade-desgaste.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE } from '../../shared/index.js';
import { motivoPredio, efeitosPredios, raioCidade, desgasteHora, custoConserto, vidaPredio, lerCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = CIDADE.desgaste;

// os números: todo prédio dura de 45 a 150 dias
ok(Object.values(CIDADE.predios).every((T) => T.fixo ? !T.dias : T.dias >= 45 && T.dias <= 150), 'todo prédio dura de 45 a 150 dias (o Armazém, fixo, não gasta)');
ok(CIDADE.predios.casa_pedra.dias > CIDADE.predios.casa.dias, 'a casa de pedra dura mais que a de madeira');

// uma hora gasta 100 / (dias x 24) %
{
  const C = lerCidade({ mor: 0, pr: [{ t: 'casa', lx: 10, lz: 0 }] });
  desgasteHora(C);
  ok(Math.abs(vidaPredio(C.pr[0]) - (100 - 100 / (CIDADE.predios.casa.dias * 24))) < 0.02, `1 h de casa de madeira: ${vidaPredio(C.pr[0])}%`);
  // sem moradores ninguém conserta: a casa chega a ruína nos dias dela
  for (let h = 1; h < CIDADE.predios.casa.dias * 24; h++) desgasteHora(C);
  ok(vidaPredio(C.pr[0]) === 0, `sem ninguém para consertar, a casa vira ruína em ${CIDADE.predios.casa.dias} dias`);
  const E = efeitosPredios(C);
  ok(E.ruinas === 1 && E.abrigo === C.abrigo0, 'ruína não abriga ninguém');
}
// em obra não gasta
{
  const C = lerCidade({ mor: 0, pr: [{ t: 'casa', lx: 10, lz: 0, obra: 2 }] });
  desgasteHora(C);
  ok(vidaPredio(C.pr[0]) === 100, 'em obra não gasta');
}
// os moradores consertam o mais gasto abaixo de conserta%, pagando do armazém
{
  const C = lerCidade({ mor: 10, arm: { madeira: 100, pedra: 100 }, pr: [{ t: 'casa', lx: 10, lz: 0, v: 40 }, { t: 'casa_pedra', lx: -10, lz: 0, v: 55 }, { t: 'poco', lx: 0, lz: 12, v: 80 }] });
  const m0 = C.arm.madeira, p0 = C.arm.pedra;
  desgasteHora(C);
  ok(vidaPredio(C.pr[0]) > 40 + G.porHora - 1, `os moradores consertam o mais gasto (${vidaPredio(C.pr[0])}%)`);
  ok(vidaPredio(C.pr[1]) < 55, 'o outro segue gastando');
  ok(C.arm.madeira < m0 && C.arm.pedra <= p0, `pagaram do armazém (a casa de madeira só gasta madeira) (madeira ${m0} -> ${C.arm.madeira}, pedra ${p0} -> ${C.arm.pedra})`);
  // sem material não conserta
  const C2 = lerCidade({ mor: 10, arm: {}, pr: [{ t: 'casa', lx: 10, lz: 0, v: 40 }] });
  desgasteHora(C2);
  ok(vidaPredio(C2.pr[0]) < 40, 'sem material no armazém, ninguém conserta');
  // acima de conserta% não mexem
  const C3 = lerCidade({ mor: 10, arm: { madeira: 100, pedra: 100 }, pr: [{ t: 'casa', lx: 10, lz: 0, v: G.conserta + 5 }] });
  desgasteHora(C3);
  ok(C3.arm.madeira === 100, `acima de ${G.conserta}% os moradores deixam como está`);
}
// custo do conserto
{
  const c = custoConserto({ t: 'casa', v: 0 });
  ok(c.madeira === Math.ceil(CIDADE.predios.casa.custo.madeira * G.custo) && (c.pedra || 0) === Math.ceil((CIDADE.predios.casa.custo.pedra || 0) * G.custo), `consertar uma ruína custa ${JSON.stringify(c)}`);
  ok(!Object.keys(custoConserto({ t: 'casa' })).length, 'prédio novo: conserto de graça (nada a fazer)');
}

// no servidor: o desenho da base, o martelo e a casa em ruína
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const C0 = CLAS_NPC.find((C) => C.id === 'geada'), B = s.baseDoClaNpc(C0);
B.nv = 1; s.clasNpc.geada.nv = 1; delete B.cidade;
s.obraBotCidade = () => false;
const Cd = s.cidadeDe(B); Cd.esp = { madeira: 1 };
for (const k of ['madeira', 'pedra']) Cd.arm[k] = 200;
let lugar = null;
for (let d = 10; d <= raioCidade(B) && !lugar; d++) for (let a = 0; a < 32 && !lugar; a++) { const lx = Math.round(Math.cos(a / 32 * 6.283) * d), lz = Math.round(Math.sin(a / 32 * 6.283) * d); if (!motivoPredio(B, 'casa', lx, lz)) lugar = [lx, lz]; }
Cd.pr.push({ t: 'casa', lx: lugar[0], lz: lugar[1], r: 0 });
const perto = (p) => Math.abs(p.x - B.x - lugar[0]) < 0.01 && Math.abs(p.z - B.z - lugar[1]) < 0.01;
s.avisarBases();
ok(s.basesDesenho[B.k].pecas.some((p) => perto(p) && p.m === CIDADE.predios.casa.m), 'nova: o modelo de sempre');
Cd.pr[0].v = 30; s.avisarBases();
ok(s.basesDesenho[B.k].pecas.some((p) => perto(p) && p.m === CIDADE.predios.casa.m + '_velho'), 'abaixo de 50%: o modelo velho (escurecido no app)');
Cd.pr[0].v = 0; s.avisarBases();
ok(s.basesDesenho[B.k].pecas.some((p) => perto(p) && p.m === CIDADE.predios.casa.m + '_obra_velho'), 'em 0%: ruína (a meia parede, escurecida)');
ok(s.cidadeDesenho(B).pr[0][5] === 0 && s.cidadeInfo(B).pr[0].v === 0, 'o app recebe quanto o prédio tem');
// o martelo: conserta na hora, pagando
let msg = ''; const av = (t) => { msg = t; };
const m0 = Cd.arm.madeira;
ok(s.consertarPredio(B, 0, av) && vidaPredio(Cd.pr[0]) === 100, `martelo: ${msg}`);
ok(Cd.arm.madeira === m0 - Math.ceil(CIDADE.predios.casa.custo.madeira * G.custo), 'pagou o conserto do armazém');
ok(!s.consertarPredio(B, 0, av) && /nada/.test(msg), `já novo: ${msg}`);
Cd.pr[0].v = 10; Cd.arm.madeira = 0;
ok(!s.consertarPredio(B, 0, av) && /falta/.test(msg), `sem material: ${msg}`);
// a ação do jogo (cla.js) chega no conserto
{
  const j = s.adicionarJogador('L', 'Líder', undefined, { conta: 9001 }); j.criando = false;
  s.baseDe = () => B; Object.assign(j, { x: B.x + 5, z: B.z + 5 }); Cd.arm.madeira = 50; msg = '';
  const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para === 'L') msg = e.texto; return ev0(e); };
  j.prog.cla = { n: 'Teste', c: Date.now(), cofre: 0, sem: Date.now() + 1e9, m: [], log: [], nv: 1 };
  s.cla('L', { acao: 'cidadeConsertar', i: 0 });
  ok(vidaPredio(Cd.pr[0]) === 100, `pelo menu do clã: ${msg || '(sem aviso)'}`);
}
// o save guarda o desgaste
{
  Cd.pr[0].v = 42.5;
  const C2 = lerCidade(JSON.parse(JSON.stringify(Cd)));
  ok(vidaPredio(C2.pr[0]) === 42.5, 'o save guarda o desgaste');
}
// casa em ruína: quem morava nela vai embora
{
  const t0 = Date.now(); Cd.t = t0; Cd.on = t0;
  Cd.pr[0].v = 0; Cd.mor = efeitosPredios({ ...Cd, pr: [] }).abrigo + 3; Cd.arm = { madeira: 0, pedra: 0, peixe: 999, lenha: 999 };
  const antes = Cd.mor;
  s.passoCidades(t0 + 3 * 3600e3);
  ok(Cd.mor < antes, `ruína: moradores vão embora (${antes} -> ${Cd.mor})`);
}
