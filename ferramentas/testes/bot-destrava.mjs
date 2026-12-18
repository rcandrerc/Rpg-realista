// Bot preso na paliçada do próprio clã e destravamento geral (André 2026-12-02: "Igor Cinza tá caçando, mas tá preso na
// muralha... no clã dele"; "travou numa pedra por mais de... 10, 15, 20 segundos, eles teleportam 5 metros desse alvo e aí
// continuam fazendo o que está fazendo"; "toda vez que um NPC ou bot for teleportado, fica registrado").
// 1) base com paliçada de CERCA (as dos clãs bot nunca têm muro): indo longe pela estrada, montado, ele sai pelo portão
// 2) a regra geral (shared/regra-bot.js BOT_DESTRAVA): 15 s sem sair do lugar querendo andar = aparece 3 a 5 m adiante, num
//    ponto livre, para o lado do destino; e o teleporte fica no registro do dia (relatório das 9h)
// Uso: node ferramentas/testes/bot-destrava.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { BOT_DESTRAVA, pontoDestrava, relatorioTeleportes, zerarTeleportes, registrarTeleporte, teleportesParaSalvar, carregarTeleportes } from '../../shared/regra-bot.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); a.prog.cla.nv = 6; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a); B.nv = 6; B.muro = 0; s.refazerBases(); if (s.terreno) s.refazerSolidosLotes(); // só a paliçada, como nas bases dos clãs bot
const D = s.basesDesenho[B.k], h = D.centro / 2;
ok(D.pecas.some((q) => q.m === 'cerca') && !D.pecas.some((q) => q.m === 'muro'), 'base de teste com paliçada de cerca, sem muro');
const x = s.amigosIa.find((y) => y.AMIGA.terreno) || s.amigosIa[0];
x.amigaEntrar('A', false);
const j = x.amiga;
ok(x.cercadaAmiga(B), 'paliçada de cerca conta como base fechada (sai pelo portão)');
zerarTeleportes();
// 1) de dentro da paliçada para longe, montado no lobo (a viagem da caça): antes ficava indo e voltando na cerca para sempre
const cabeca = x.cabecaAmiga;
for (const [dx, dz] of [[0, -150], [150, 0], [0, 150]]) {
  const para = { x: B.x + dx, z: B.z + dz };
  Object.assign(j, { x: B.x - 2, z: B.z - h + 3, y: s.terreno.altura(B.x - 2, B.z - h + 3), montado: null, time: null });
  j.prog.montarias = ['lobo']; Object.assign(j.ia, { portao: null, muroT: 0, viagem: null, destrava: null });
  x.cabecaAmiga = function (dt) { this.irLongeAmiga(j, para.x, para.z, dt); };
  let sai = null, i = 0, d = Infinity;
  for (; i < 150 / 0.05; i++) {
    d = Math.hypot(j.x - para.x, j.z - para.z); if (d < 3) break;
    if (sai == null && !(Math.abs(j.x - B.x) < h + 1 && Math.abs(j.z - B.z) < h + 1)) sai = i * 0.05;
    s.passo(0.05);
  }
  ok(sai != null && sai < 30 && d < 3, `da paliçada para ${dx},${dz}: saiu da base em ${sai?.toFixed(0)} s e chegou (falta ${d.toFixed(0)} m em ${Math.round(i * 0.05)} s)`);
}
x.cabecaAmiga = cabeca;
// 2) a regra geral: empurrando uma parede (o muro de pedra de 3,4 m de outra base) sem ir a lugar nenhum
{
  B.muro = 1; s.refazerBases(); if (s.terreno) s.refazerSolidosLotes();
  const de = { x: B.x - h - 1.0, z: B.z - 3 }; // colado no muro esquerdo, por fora, querendo ir para o leste (dentro)
  Object.assign(j, { x: de.x, z: de.z, y: s.terreno.altura(de.x, de.z), montado: null, time: null });
  Object.assign(j.ia, { portao: null, viagem: null, destrava: null, desvioParede: null });
  x.muroBaseAmiga = () => {}; x.paredeAmiga = () => {}; // só a rede de segurança agindo
  x.cabecaAmiga = function () { j.ia.fase = 'x'; j.ia.mira = null; j.entrada = { mx: 1, mz: 0, correr: false }; };
  s.teleportes = 0; zerarTeleportes();
  let t = 0, pulo = null, antes = null;
  for (let i = 0; i < 30 / 0.05; i++) { antes = { x: j.x, z: j.z }; s.passo(0.05); t += 0.05; if (Math.hypot(j.x - antes.x, j.z - antes.z) > 2) { pulo = { t, d: Math.hypot(j.x - antes.x, j.z - antes.z) }; break; } }
  ok(pulo && pulo.t >= BOT_DESTRAVA.seg - 0.1 && pulo.t < BOT_DESTRAVA.seg + 1.5, `preso na parede: destrava depois de ${pulo?.t.toFixed(1)} s (regra ${BOT_DESTRAVA.seg} s)`);
  ok(pulo && pulo.d >= 2.9 && pulo.d <= BOT_DESTRAVA.pulo + 0.1, `pulo curto: ${pulo?.d.toFixed(1)} m (3 a ${BOT_DESTRAVA.pulo} m, primeiro ${BOT_DESTRAVA.passo} m)`);
  ok(s.livreParaHeroi(j, j.x, j.z), 'aparece num ponto livre (sem parede, pedra nem casa)');
  ok(!(Math.abs(j.x - B.x) < h && Math.abs(j.z - B.z) < h), `não atravessa o muro: continua do lado de fora (${(j.x - B.x).toFixed(1)}, ${(j.z - B.z).toFixed(1)} do centro; muro a ${h} m)`);
  const R = relatorioTeleportes()[0];
  ok(R?.total === 1 && R.motivos['destrava 15 s'] === 1 && R.pontos[0]?.n === 1 && Object.keys(R.pontos[0].obst)[0]?.startsWith('base Brasil'), `registro: ${JSON.stringify(R?.motivos)} em ${R?.pontos[0]?.x},${R?.pontos[0]?.z} (${Object.keys(R?.pontos[0]?.obst || {})})`);
  // parado de propósito (sem querer andar) nunca destrava
  x.cabecaAmiga = function () { j.ia.fase = 'x'; j.entrada = { mx: 0, mz: 0, correr: false }; };
  const p0 = { x: j.x, z: j.z }; for (let i = 0; i < 40 / 0.05; i++) s.passo(0.05);
  ok(Math.hypot(j.x - p0.x, j.z - p0.z) < 0.5, 'parado de propósito (conversando, plantando): não teleporta');
}
// 3) o ponto livre: tenta o lado do destino primeiro e nunca passa de BOT_DESTRAVA.pulo; sem lugar livre, fica
{
  const p = pontoDestrava((px, pz) => px > 3, 0, 0, 1, 0);
  ok(p && Math.abs(Math.hypot(p.x, p.z) - BOT_DESTRAVA.passo) < 0.01 && p.x > 3, `ponto: ${BOT_DESTRAVA.passo} m para o lado do destino (${p?.x.toFixed(1)}, ${p?.z.toFixed(1)})`);
  ok(pontoDestrava(() => false, 0, 0, 1, 0) === null, 'sem ponto livre perto: não teleporta longe');
}
// 4) o registro sobrevive ao reinício do servidor (tabela mundo)
{
  zerarTeleportes(); registrarTeleporte({ bot: 'Igor', x: 12, z: 34, motivo: 'destrava 15 s', obst: 'base Lâminas Cinzentas (cerca)' });
  const est = JSON.parse(JSON.stringify(teleportesParaSalvar())); zerarTeleportes(); carregarTeleportes(est);
  const R = relatorioTeleportes()[0];
  ok(R?.total === 1 && R.bots.Igor === 1 && R.pontos[0].obst['base Lâminas Cinzentas (cerca)'] === 1, 'registro salvo e lido de volta');
}
// 3) degrau (simulação 2026-12-03: líderes novos ao pé do morro da base, a casa 7 a 20 m acima, 24 h "voltando"): no último
//    ponto da rota, sem sair do lugar, aparece lá se estiver a até BOT_DESTRAVA.degrau m; longe disso, não
{
  j.morto = false; j.veiculo = null; j.x = pc.x + 80; j.z = pc.z + 80; j.y = s.terreno.altura(j.x, j.z, 99);
  const perto = { x: j.x + 20, z: j.z }, longe = { x: j.x + BOT_DESTRAVA.degrau + 20, z: j.z };
  ok(!x.degrauAmiga(j, longe) && Math.hypot(j.x - (pc.x + 80), j.z - (pc.z + 80)) < 0.1, `ponto a mais de ${BOT_DESTRAVA.degrau} m: não aparece lá`);
  ok(x.degrauAmiga(j, perto) && Math.hypot(j.x - perto.x, j.z - perto.z) < BOT_DESTRAVA.pulo + 0.5, `ponto a 20 m: aparece lá (${Math.round(j.x)}, ${Math.round(j.z)})`);
}
// 3b) degrau longe (simulação 2026-12-03: Gael ao pé de um barranco de 9 m, a casa 80 m adiante no alto): sobe só o barranco
//     logo à frente, nunca o caminho todo; chão plano à frente, não pula
{
  const alt0 = s.terreno.altura.bind(s.terreno), X0 = pc.x + 80, Z0 = pc.z + 80;
  const plano = () => 5, morro = (x) => (x > X0 + 6 ? 14 : 5);
  for (const [nome, f, quer] of [['plano', plano, false], ['barranco 6 m à frente', morro, true]]) {
    s.terreno.altura = (x) => f(x); Object.assign(j, { x: X0, z: Z0, y: 5 });
    const r = x.degrauAmiga(j, { x: X0 + 80, z: Z0 }), dx = j.x - X0;
    ok(quer ? r && dx > 6 && dx < 14 : !r && dx === 0, `alvo a 80 m, ${nome}: ${quer ? 'sobe só o barranco' : 'não pula'} (andou ${dx.toFixed(1)} m)`);
  }
  s.terreno.altura = alt0;
}
// 3c) ponto do MEIO da rota em cima de um barranco (simulação 2026-12-03: Thorvald 13 h na saída da própria base, a estrada
//     sobe 9 m em 4 m; pular para o próximo ponto não adianta, todos estão lá em cima): sobe. Chão plano: só pula o ponto
{
  const alt0 = s.terreno.altura.bind(s.terreno), X0 = pc.x + 80, Z0 = pc.z + 80, V = x.AMIGA.viagem;
  for (const [nome, f, quer] of [['plano', () => 5, false], ['barranco', (px) => (px > X0 + 3 ? 14 : 5), true]]) {
    s.terreno.altura = (px) => f(px); Object.assign(j, { x: X0, z: Z0, y: 5, montado: null, trava: 0 });
    const rota = Array.from({ length: 30 }, (_, i) => ({ x: X0 + 5 + i * 5, z: Z0 })), dono = { x: X0 + 150, z: Z0, solo: true, montado: null };
    j.ia.viagem = { rota, i: 1, fx: dono.x, fz: dono.z, novaEm: 9e15, seco: 0, t: V.preso + 1, x0: X0, z0: Z0, desvio: 0, lado: 1, falhas: 2, iFalha: 1 };
    x.longeAmiga(j, dono, 150, 0.05);
    const subiu = j.x > X0 + 3;
    ok(quer ? subiu : !subiu && j.ia.viagem?.i === 2, `ponto do meio da rota, ${nome}: ${quer ? 'sobe o barranco' : 'só pula o ponto'} (x +${(j.x - X0).toFixed(1)}, ponto ${j.ia.viagem?.i})`);
  }
  s.terreno.altura = alt0;
}
// 5) saída em andamento (ia.av, caça ao norte) com a rota velha do "andar" do outro lado da base (simulação 2026-12-04: o Pedro
//    Rocha ao norte da Guarda da Chama, o portão mandava contornar a base rumo ao ponto antigo, ao sul, e ele voltava para o
//    norte: "muro: rodando" 99 vezes): o alvo do portão é a mira, para onde ele anda de verdade; sem a saída, a rota vale
{
  const norte = { x: B.x - 10, z: B.z + 300 }, sul = { x: B.x, z: B.z - h - 50 };
  const m0 = x.muroBaseAmiga; delete x.muroBaseAmiga; // o 2) deixou só a rede de segurança
  for (const [nome, av, quer] of [['caçando ao norte', { fase: 'ir', c: norte }, false], ['só o andar da rota', null, true]]) {
    Object.assign(j, { x: B.x - 10, z: B.z + h + 8, y: s.terreno.altura(B.x - 10, B.z + h + 8), montado: null, veiculo: null, entrada: { mx: 0, mz: 1, correr: false } });
    Object.assign(j.ia, { fase: 'andar', rota: [sul], av, mira: av ? norte : null, viagem: null, portao: null, muroT: 0 });
    x.muroBaseAmiga(j);
    ok(!!j.ia.portao === quer, `${nome}: ${quer ? 'contorna a base rumo à rota' : 'não contorna a base rumo à rota velha'} (pontos ${j.ia.portao?.length || 0})`);
  }
  Object.assign(j.ia, { fase: 'pensar', rota: null, av: null, mira: null, portao: null }); x.muroBaseAmiga = m0;
}
