// Recruta que sai do mundo REMANDO (o líder deslogou, o servidor reiniciou no merge) não perde o barquinho (André
// 2026-12-09: "eles tinham um barquinho sim... várias vezes já peguei eles usando o barquinho"). Antes: gravado no barco,
// voltava sem ele. E sem barquinho, indo ao ferro de outra terra, o do clã vem pronto (não fica caçando couro parado).
// Uso: node ferramentas/testes/recruta-barquinho-salvo.mjs
import './_relogio-fixo.mjs'; // sorte com semente e relógio fixo: a mesma partida em máquina rápida ou lenta (2026-12-24, falhou no GitHub com 4 testes juntos)
import { Simulacao, MAPA_CLAREIRA, contar, CLA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import './_tudo-aberto.mjs';
import { MORAL as MORAL_REGRA } from '../../shared/dados.js'; MORAL_REGRA.nova = false; MORAL_REGRA.dia.ligado = false; // a regra antiga da moral (faixas, Livre, cota de horas) continua atrás de MORAL.nova; a nova: moral-nova.mjs
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
let fake = Date.now(); const agoraReal = Date.now; Date.now = () => fake;

function montar(rec, aberto = true) {
  const s = new Simulacao(MAPA_CLAREIRA);
  const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 'c5' });
  a.criando = false; a.ciente = true; a.x = -24; a.z = 59; a.prog.ouro = 990000; a.prog.nivel = 60;
  s.comprarLote('A', { x0: -28, z0: 55, x1: -20, z1: 63 });
  const L = s.loteDe(a); a.prog.mochila.fill(null); a.prog.mochila[0] = { k: 'obra_bau_cla', n: 1 };
  s.cla('A', { acao: 'fundar', nome: 'Brasa' });
  s.construir('A', { k: 'bau_cla', x: -21.5, z: 61, r: 0 });
  const cla = a.prog.cla; cla.nv = 3; cla.sem = Date.now() + 9e9;
  const m = sortearRecruta(Math.random, CLA.tiers[0], 60, Date.now()); m.nv = 60; m.fn = { k: 'recurso', r: rec }; cla.m.push(m);
  s.removerJogador('A'); if (!s.loteDaConta('c5')) { s.lotes.set(L.def.id, L); L.dono = 'c5'; } // o terreno com o Baú fica
  s.paineis.set('PN', 'c5');
  s.entrarRecrutasSemLider([{ conta: 'c5', cla, raca: 'chama' }], 'PN');
  const x = s.recrutasNoMundo({ conta: 'c5' })[0], b = x.amiga;
  b.prog.prof = { ...b.prog.prof, min: 5000, len: 5000, pes: 5000 }; b.prog.vigor = { v: 92, m: 160, t: Date.now() }; // 2026-12-02: a ordem para nos 20% (32): sobram os mesmos 60 de antes
  b.prog.mochila[3] = { k: 'vara', n: 1 }; b.prog.mochila[4] = { k: 'picareta', n: 1 }; b.prog.mochila[5] = { k: 'machado', n: 1 };
  if (aberto) b.prog.hist = { ...(b.prog.hist || {}), p: 99 };
  s.painelFuncao('c5', cla, 'chama', m.id, { k: 'recurso', r: rec });
  const rodar = (min) => { for (let i = 0; i < min * 240; i++) { s.passo(0.25); fake += 250; } };
  return { s, cla, L, x, b, m, rodar };
}
import { terraId } from '../../shared/rota.js';
{
  const T = montar('ferro'), b = T.b; b.prog.mochila[6] = { k: 'barquinho', n: 1 };
  for (const no of T.s.coletaveis.values()) if (no.tipo === 'ferro' && terraId(no.x, no.z) === 1) T.s.veiosComuns.set(no.id, { n: 0, volta: T.s.tempo + 9e9 }); // ferro de Vael vazio
  for (let m = 0; m < 20 && b.veiculo !== 'barquinho'; m++) T.rodar(1); // mapa novo (2026-12-23): a praia fica mais longe da Clareira
  ok(b.veiculo === 'barquinho', 'ferro de Vael vazio: vai de barquinho à mina de outra terra');
  T.x.amigaSair(null, true);
  const d = T.s.npcSalvos.get(T.x.AMIGA.id);
  ok(d.prog.barcoFora === 1, 'saiu do mundo remando: o salvo lembra do barquinho (barcoFora)');
  T.s.entrarRecrutasSemLider([{ conta: 'c5', cla: T.cla, raca: 'chama' }], 'PN');
  const b2 = T.s.recrutasNoMundo({ conta: 'c5' })[0]?.amiga;
  for (let i = 0; i < 20 && b2 && contar(b2.prog.mochila, 'barquinho') < 1; i++) T.rodar(0.5);
  T.s.progressosParaSalvar();
  ok(b2 && contar(b2.prog.mochila, 'barquinho') + (b2.veiculo === 'barquinho' ? 1 : 0) === 1 && !b2.prog.barcoFora, `voltou ao mundo: um barquinho só, o dele (${b2 && contar(b2.prog.mochila, 'barquinho')} na mochila, no barco: ${b2?.veiculo === 'barquinho'})`);
}
{
  const T = montar('ferro'), b = T.b;
  for (const no of T.s.coletaveis.values()) if (no.tipo === 'ferro' && terraId(no.x, no.z) === 1) T.s.veiosComuns.set(no.id, { n: 0, volta: T.s.tempo + 9e9 });
  let remou = false; for (let m = 0; m < 12 && !remou; m++) { T.rodar(1); remou = b.veiculo === 'barquinho'; }
  ok(remou && !b.ia.av?.barcoK, 'sem barquinho: o do clã vem pronto e ele rema para a mina de outra terra (não fica caçando couro)');
}
