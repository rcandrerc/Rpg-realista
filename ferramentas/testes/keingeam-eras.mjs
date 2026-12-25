// Keingeam jogador, as Eras 3 a 5 (parte 4): com os prédios da Aldeia prontos ele muda a cidade para fora da zona segura, colhe
// o que os prédios farmaram e, no Nv 3, faz carvão e aço no forninho para o Nv 4. Tudo pelos botões do jogador.
// Uso: node ferramentas/testes/keingeam-eras.mjs
import { ok, K, mundo, cidadePronta } from './_keingeam-mundo-base.mjs';
import { CLA, CIDADE } from '../../shared/index.js';
import { zonaCidade } from '../../shared/cidade.js';

const W = mundo(); const x = W.sessao(); x.o = 'cidade'; x.ate = x.de + 10 * 3600e3; W.entrar();
const k = W.k, jk = k.j, p = jk.prog, diz = (r) => k.cab.s.log.some((l) => r.test(l.texto));
const lista = [['armazem', 20, 0, 3], ['casa', -12, 2, 1], ['casa', -5, -11, 0], ['casa', 5, -11, 0], ['casa', -12, -7, 1], ['lenhador', 12, -13, 0], ['pedreira', -12, 11, 1], ...CIDADE.eras[2].subir.predios.map((t, i) => [t, -16 + i * 8, 20, 2])];
const { B, C } = cidadePronta(W, lista);
const sobe = (nv) => { p.cla.nv = nv; B.nv = nv; p.cla.cofre = 1e6; p.cla.m = []; };
sobe(2); C.pr.find((o) => o.t === 'lenhador').ac = 40;
W.s.recrutarKeingeam = () => null; // o recruta tem o teste dele (keingeam-ferro)
ok(zonaCidade(B.x, B.z) === 'segura', 'a cidade começa na zona segura');
for (let i = 0; i < 20 && zonaCidade(B.x, B.z) === 'segura'; i++) W.segundos(5);
ok(zonaCidade(B.x, B.z) !== 'segura' && diz(/mudou a cidade/), `mudou a cidade para fora da zona segura (${B.x}, ${B.z})`);
ok(C.pr.length === lista.length && W.s.requisitosEraCidade(B).every((q) => q[1]), 'os prédios foram junto e o quadro da Era 3 ficou completo');

// o lenhador com 40 de lenha: colhe quando não há outra coisa a fazer (tudo do Nv 3 já no baú)
const poe = (mat) => { const bau = W.s.bauDoCla({ conta: jk.conta }).itens; bau.fill(null); Object.entries(mat).forEach(([q, n], i) => { bau[i] = { k: q, n }; }); };
poe(CLA.niveis[3].mat); p.nivel = 30; jk.x = B.x; jk.z = B.z + 8; jk.leveRota = null; // Nv 30: ainda não deixa subir para o 3
for (let i = 0; i < 20 && !diz(/colheu 40/); i++) W.segundos(10);
ok(diz(/colheu 40/), 'colheu a lenha que o Lenhador farmou');
// fora da sessão de cidade, perto dela: o prédio cheio ele passa e colhe; o que não encheu espera (André 2026-12-25)
{
  const at = k.cab.s.atividade, len = C.pr.find((o) => o.t === 'lenhador'), ped = C.pr.find((o) => o.t === 'pedreira'); len.ac = CIDADE.farm.teto; ped.ac = 20;
  Object.defineProperty(k.cab.s, 'atividade', { value: 'cacar', writable: true, configurable: true, enumerable: true }); x.o = 'cacar';
  for (let i = 0; i < 20 && len.ac; i++) { k.cab.s.atividade = 'cacar'; if (W.s.cidadeKeingeam(jk, Date.now()) === false && i > 15) break; W.segundos(5); }
  ok(!len.ac && ped.ac === 20, `caçando perto da cidade, colheu o Lenhador cheio e deixou a Pedreira juntar (${len.ac | 0}, ${ped.ac})`);
  x.o = 'cidade'; k.cab.s.atividade = at; delete ped.ac; jk.leveRota = null;
}

// aço: Nv 3 -> 4 pede barra de aço; com barra de ferro (parte no Baú do Clã) e lenha ele faz o carvão e o aço
sobe(3); p.nivel = 59; poe({ cristal: 30, couro: 50, barra_ferro: 15 }); W.s.eraKeingeam = () => null; // as obras da Era têm o teste delas (keingeam-cidade)
p.prof.fer = 1e6; const E = W.s.fornoKeingeam(jk); jk.x = E.x + 6; jk.z = E.z + 4; jk.leveRota = null;
p.mochila.fill(null); p.mochila[0] = { k: 'machado', n: 1 }; p.mochila[1] = { k: 'picareta', n: 1 }; p.mochila[2] = { k: 'barra_ferro', n: 5 }; for (let i = 3; i < 9; i++) p.mochila[i] = { k: 'lenha', n: 50 };
for (let i = 0; i < 90 && !diz(/tirou barra_aco/); i++) W.segundos(20);
ok(diz(/pega 15 barra_ferro no Baú do Clã/), 'pegou no Baú do Clã as barras que faltavam (as que os recrutas guardam)');
ok(diz(/queima lenha/) && diz(/fazer aço/), 'fez o carvão e pôs as barras de ferro para virar aço');
ok(diz(/tirou barra_aco/) && p.mochila.reduce((n, o) => n + (o?.k === 'barra_aco' ? o.n : 0), 0) === 20, 'tirou 20 barras de aço do forninho');
// equipamento: o Selo e o material da evolução estão no Baú do Clã; ele busca e evolui a bota comum (simulado 25/12)
p.mochila.fill(null); poe({ selo_raro: 1, couro: 200, tecido: 40, barra_cobre: 10, cristal: 30, barra_aco: 80 }); p.equip = { espada: { k: 'espada', r: 1 }, pes: { k: 'botas', r: 0 } }; k.cab.s.arma = 'Espada'; k.modo = 'Espada'; k.evoluiT = 0;
jk.x = B.x; jk.z = B.z + 8; jk.leveRota = null; W.s.cidadeKeingeam = () => null; // só o equipamento
for (let i = 0; i < 60 && !diz(/evoluiu Botas/); i++) { if (p.vigor) p.vigor.v = 100; W.segundos(20); }
ok(diz(/pega 1 selo_raro no Baú do Clã/), 'buscou o Selo no Baú do Clã');
ok(diz(/evoluiu Botas/), `evoluiu a bota (raridade ${p.equip.pes?.r})`);
if (process.exitCode) console.log(k.cab.s.log.slice(-25).map((l) => l.texto).join(' | '), jk.x, jk.z, B.x, B.z, JSON.stringify(p.mochila.filter(Boolean)), JSON.stringify(p.fornosPub), W.s.requisitosEraCidade(B));
