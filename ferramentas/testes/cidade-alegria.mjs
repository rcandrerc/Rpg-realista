// Alegria e pedidos do povo (parte 5 da cidade; proposta aprovada pelo André em 17/12: "Alegria 0-100: poço, praça,
// taverna, capela, variedade" e "Pedidos do povo (1 por dia), por exemplo 'precisamos de 30 peixes', dão alegria").
// Sem rede. Uso: node ferramentas/testes/cidade-alegria.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE } from '../../shared/index.js';
import { efeitosPredios, lerCidade, novoPedido, pedidoFeito, pedidoHora, pedidoTxt, horaCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const H = 3600e3, P = CIDADE.pedidos;

// prédios de alegria: cada tipo conta uma vez
{
  const C = lerCidade({ mor: 10, pr: [{ t: 'poco', lx: 10, lz: 0 }, { t: 'praca', lx: -10, lz: 0 }, { t: 'praca', lx: 0, lz: 12 }, { t: 'taverna', lx: 0, lz: -15, q: 1 }, { t: 'capela', lx: 20, lz: 0 }] });
  const E = efeitosPredios(C);
  ok(E.alegria === CIDADE.predios.poco.alegria + CIDADE.predios.praca.alegria + CIDADE.predios.taverna.alegria + CIDADE.predios.capela.alegria, `poço + praça + taverna + capela = +${E.alegria} (duas praças contam uma)`);
  ok(E.alegria <= CIDADE.alegriaMax, 'não passa do máximo');
  ok(CIDADE.predios.taverna.era === 2 && CIDADE.predios.capela.era === 3, 'taverna na Aldeia, capela na Vila');
}
// pedido novo: o que falta
{
  const C = lerCidade({ mor: 10, arm: { peixe: 50, grao: 50, carne: 0 }, pr: [] });
  const vistos = new Set();
  for (let i = 0; i < 60; i++) { const q = novoPedido(C, 1, 0); vistos.add(q.k + ':' + (q.t || '')); }
  ok(vistos.has('predio:poco') && vistos.has('predio:praca'), `pede poço e praça (${[...vistos].join(' ')})`);
  ok(!vistos.has('predio:taverna') && !vistos.has('predio:capela'), 'no Acampamento não pede taverna nem capela');
  ok(vistos.has('comida:carne') && !vistos.has('comida:peixe'), 'a comida pedida é a mais curta');
  ok(!vistos.has('conserto:'), 'sem prédio velho, não pede conserto');
}
// pedido atendido: agrado de alegria; desistido no fim do dia; o próximo no dia seguinte
{
  const C = lerCidade({ mor: 10, arm: { peixe: 50, grao: 50, carne: 50, lenha: 50 }, pr: [] });
  C.ped = { k: 'comida', t: 'carne', n: 80, ate: 24 * H };
  ok(!pedidoFeito(C), `"${pedidoTxt(C.ped)}" ainda não`);
  C.arm.carne = 90;
  ok(pedidoHora(C, 1, 5 * H) && !C.ped && C.agrado === 5 * H + P.agradoH * H, 'atendido: o povo fica contente');
  ok(!pedidoHora(C, 1, 6 * H) && !C.ped, 'o próximo só no dia seguinte');
  C.t = 6 * H; const a0 = C.ale;
  for (let h = 0; h < 20; h++) { horaCidade(C, 1, 'segura'); C.t += H; C.arm.carne = 90; }
  const D = lerCidade({ mor: 10, arm: { peixe: 50, grao: 50, carne: 90, lenha: 50 }, pr: [] }); D.t = 6 * H; D.ale = a0;
  for (let h = 0; h < 20; h++) { horaCidade(D, 1, 'segura'); D.t += H; D.arm.carne = 90; }
  ok(C.ale > D.ale, `com o pedido atendido a alegria sobe mais (${C.ale} x ${D.ale})`);
  ok(pedidoHora(C, 1, 5 * H + P.horas * H) && C.ped, `no dia seguinte vem outro: "${pedidoTxt(C.ped)}"`);
  const ate = C.ped.ate; C.arm = {}; C.pr = []; C.mor = 10;
  pedidoHora(C, 1, ate);
  ok(!C.ped || C.ped.ate > ate, 'não atendido no dia: o povo desiste e pede outra coisa');
}
// o save guarda o pedido
{
  const C = lerCidade({ ped: { k: 'predio', t: 'praca', n: 1, ate: 123 }, agrado: 456 });
  ok(C.ped?.t === 'praca' && C.agrado === 456, 'o save guarda pedido e agrado');
  ok(!lerCidade({ ped: { k: 'predio', t: 'nada', n: 1 } }).ped, 'pedido inválido no save some');
}
// no servidor: o pedido aparece para o app, o bot constrói o prédio pedido
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const C0 = CLAS_NPC.find((C) => C.id === 'geada'), B = s.baseDoClaNpc(C0);
B.nv = 1; s.clasNpc.geada.nv = 1; delete B.cidade;
const Cd = s.cidadeDe(B); Cd.esp = { madeira: 1 };
Cd.arm.madeira = 200; Cd.arm.pedra = 200;
Cd.pr.push(...[['lenhador', -18, 18], ['pescador', 18, 18], ['pedreira', 0, -22]].map(([t, lx, lz]) => ({ t, lx, lz, r: 0 }))); // as oficinas já existem (empregos: sem elas o bot faz a oficina primeiro)
Cd.ped = { k: 'predio', t: 'praca', n: 1, ate: Date.now() + 24 * H };
ok(s.cidadeDesenho(B).ped === 'Praça' && s.cidadeInfo(B).ped === 'Praça', 'o app recebe o pedido');
ok(s.obraBotCidade(B) && Cd.pr.some((p) => p.t === 'praca'), 'o líder bot constrói primeiro o prédio que o povo pediu');
