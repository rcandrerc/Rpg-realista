// Keingeam jogador, reforço e evolução das peças (parte 5), pelos botões do jogador e com o sorteio do jogo.
// Uso: node ferramentas/testes/keingeam-forja.mjs
import { ok, K, mundo } from './_keingeam-mundo-base.mjs';

const W = mundo(); const x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar();
const k = W.k, j = k.j, p = j.prog, mo = p.mochila, livre = () => mo.findIndex((o) => !o), diz = (r) => k.cab.s.log.some((l) => r.test(l.texto));
p.nivel = 20; k.cab.s.arma = 'Magia'; k.modo = 'Magia'; W.s.trocarModo(K.id, 'Magia'); Object.assign(p.atr, { int: 60, vit: 20 });
const E = W.s.mapa.estacoes.find((e) => e.id === 'pub_bigorna'); j.x = E.x + 25; j.z = E.z + 25; j.leveRota = null;
W.s.item(K.id, { acao: 'pagina' }); p.paginas = 2; p.ouro = 9000;

// 1) reforça a arma primeiro, sem gastar o ouro todo; arma Comum não reforça
p.equip = { cajado: { k: 'cajado', r: 1 }, corpo: { k: 'peitoral', r: 1 } }; mo[livre()] = { k: 'tecido', n: 30 };
for (let i = 0; i < 12 && (p.equip.cajado.e | 0) < 3; i++) W.segundos(20);
ok((p.equip.cajado.e | 0) >= 3, `reforçou o cajado (+${p.equip.cajado.e | 0})`);
ok((p.equip.cajado.e | 0) >= (p.equip.corpo?.e | 0), `a arma vai na frente do peitoral (+${p.equip.corpo?.e | 0})`);
ok(p.ouro > 7000, `guardou o grosso do ouro (${p.ouro})`);

// 2) cajado Comum no corpo e uma espada Rara sobrando: destrói a espada (Runa Rara) e os Comuns (cobre), e evolui na bigorna
for (let i = 0; i < mo.length; i++) mo[i] = null;
p.equip = { cajado: { k: 'cajado', r: 0 } }; k.evoluiT = 0; W.s.poderKeingeam = () => 1; // sem vestir outra peça no meio
mo[0] = { k: 'lenha', n: 20 }; mo[1] = { k: 'espada', r: 1 }; mo[2] = { k: 'espada', r: 1 }; for (let i = 3; i < 9; i++) mo[i] = { k: 'botas', r: 0 };
for (let i = 0; i < 40 && !diz(/evoluiu/); i++) W.segundos(10);
ok(diz(/destrói Espada/), 'destruiu a espada Rara que sobrava para ter a Runa');
ok(diz(/evoluiu Cajado/) && (p.equip.cajado?.r | 0) >= 1, `evoluiu o cajado na bigorna da vila e vestiu de novo (raridade ${p.equip.cajado?.r})`);
// 3) peça melhor recém-chegada na mochila: veste, nunca destrói
{
  delete W.s.poderKeingeam; p.equip = { cajado: { k: 'cajado', r: 0, d: 0 } }; k.cab.s.log.length = 0;
  for (let i = 0; i < mo.length; i++) mo[i] = null; mo[0] = { k: 'cajado', r: 1 };
  W.segundos(40);
  ok(p.equip.cajado?.r === 1, 'vestiu o cajado Raro em vez de destruir');
}
if (process.exitCode) console.log(k.cab.s.log.slice(-25).map((l) => l.texto).join(' | '), j.x, j.z, p.nivel, JSON.stringify(p.equip), JSON.stringify(mo.filter(Boolean)), JSON.stringify(j.fabrica), JSON.stringify(W.s.proximaEvolucao(j)));
