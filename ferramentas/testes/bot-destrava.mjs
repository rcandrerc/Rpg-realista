// Destravamento geral dos bots (André 2026-12-02: "Igor Cinza tá caçando, mas tá preso na muralha... no clã dele"; "travou numa pedra por mais de... 10, 15, 20 segundos, eles teleportam 5 metros desse alvo e aí
// continuam fazendo o que está fazendo"; "toda vez que um NPC ou bot for teleportado, fica registrado").
// (a paliçada e o muro da base saíram com a cidade, André 2026-12-18/19: a parede agora é a da Casa do Governador)
// 2) a regra geral (shared/regra-bot.js BOT_DESTRAVA): 15 s sem sair do lugar querendo andar = aparece 3 a 5 m adiante, num
//    ponto livre, para o lado do destino; e o teleporte fica no registro do dia (relatório das 9h)
// Uso: node ferramentas/testes/bot-destrava.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { BOT_DESTRAVA, pontoDestrava, relatorioTeleportes, zerarTeleportes, registrarTeleporte, teleportesParaSalvar, carregarTeleportes } from '../../shared/regra-bot.js';
import { custoMs } from '../ci/custo.mjs';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' }); { const B = s.baseDe(a); a.prog.cla.nv = B.nv = 6; s.refazerBases(); } // Nv 3+ não funda na zona segura (André 2026-12-24): evolui depois, só no teste
const B = s.baseDe(a); // a Casa do Governador em obra: um bloco fechado (pronta ela é de entrar, com o salão livre por dentro)
const x = s.amigosIa.find((y) => y.AMIGA.terreno) || s.amigosIa[0];
x.amigaEntrar('A', false);
const j = x.amiga;
const orig = { muroBaseAmiga: x.muroBaseAmiga, paredeAmiga: x.paredeAmiga, contornoAmiga: x.contornoAmiga, cabecaAmiga: x.cabecaAmiga };
zerarTeleportes();
// 2) a regra geral: empurrando uma parede (a da Casa do Governador em obra) sem ir a lugar nenhum
{
  const gx0 = CIDADE.governador.centro[0];
  const de = { x: B.x + gx0 - 1.0, z: B.z + 1 }; // colado na parede esquerda da casa, por fora, querendo ir para o leste (dentro)
  Object.assign(j, { x: de.x, z: de.z, y: s.terreno.altura(de.x, de.z), montado: null, time: null });
  Object.assign(j.ia, { portao: null, viagem: null, destrava: null, desvioParede: null });
  x.muroBaseAmiga = () => {}; x.paredeAmiga = () => {}; // só a rede de segurança agindo
  x.contornoAmiga = () => false; // sem caminho a pé (BOT_CONTORNO, parte 5): o pulo de antes
  x.cabecaAmiga = function () { j.ia.fase = 'x'; j.ia.mira = null; j.entrada = { mx: 1, mz: 0, correr: false }; };
  s.teleportes = 0; zerarTeleportes();
  let t = 0, pulo = null, antes = null;
  for (let i = 0; i < 30 / 0.05; i++) { antes = { x: j.x, z: j.z }; s.passo(0.05); t += 0.05; if (Math.hypot(j.x - antes.x, j.z - antes.z) > 2) { pulo = { t, d: Math.hypot(j.x - antes.x, j.z - antes.z) }; break; } }
  ok(pulo && pulo.t >= BOT_DESTRAVA.seg - 0.1 && pulo.t < BOT_DESTRAVA.seg + 1.5, `preso na parede: destrava depois de ${pulo?.t.toFixed(1)} s (regra ${BOT_DESTRAVA.seg} s)`);
  ok(pulo && pulo.d >= 2.9 && pulo.d <= BOT_DESTRAVA.pulo + 0.1, `pulo curto: ${pulo?.d.toFixed(1)} m (3 a ${BOT_DESTRAVA.pulo} m, primeiro ${BOT_DESTRAVA.passo} m)`);
  ok(s.livreParaHeroi(j, j.x, j.z), 'aparece num ponto livre (sem parede, pedra nem casa)');
  ok(j.x < B.x - 3, `não atravessa a casa: continua do lado de fora, a oeste (${(j.x - B.x).toFixed(1)}, ${(j.z - B.z).toFixed(1)} do centro)`);
  const R = relatorioTeleportes()[0];
  ok(R?.total === 1 && R.motivos['destrava 15 s'] === 1 && R.pontos[0]?.n === 1 && Object.keys(R.pontos[0].obst)[0]?.startsWith('base Brasil'), `registro: ${JSON.stringify(R?.motivos)} em ${R?.pontos[0]?.x},${R?.pontos[0]?.z} (${Object.keys(R?.pontos[0]?.obst || {})})`);
  // parado de propósito (sem querer andar) nunca destrava
  x.cabecaAmiga = function () { j.ia.fase = 'x'; j.entrada = { mx: 0, mz: 0, correr: false }; };
  const p0 = { x: j.x, z: j.z }; for (let i = 0; i < 40 / 0.05; i++) s.passo(0.05);
  ok(Math.hypot(j.x - p0.x, j.z - p0.z) < 0.5, 'parado de propósito (conversando, plantando): não teleporta');
}
// 5) CONTORNO (André 2026-12-23: "se existir algum obstáculo, o bot vai detectar e contornar o prédio... amanhã eu posso
//    estar com outro layout da cidade"): o alvo do outro lado da Casa do Governador (que acabou de ser posta ali, nada
//    mapeado antes): o bot dá a volta andando, sem teleporte, e chega
{
  Object.assign(x, { paredeAmiga: orig.paredeAmiga, contornoAmiga: orig.contornoAmiga }); // o desvio de parede e o contorno de volta (o portão da base fica de fora: só a casa no caminho)
  const gx0 = CIDADE.governador.centro[0], de = { x: B.x + gx0 - 1.0, z: B.z + 1 };
  // o ponto do outro lado da casa: anda para o leste a partir do meio até sair dela
  const y0 = s.terreno.altura(de.x, de.z); const solto = (px) => s.livreParaHeroi({ ...j, y: y0 }, px, B.z + 1); let fx = de.x; while (solto(fx) && fx < de.x + 40) fx += 0.5; while (!solto(fx) && fx < de.x + 60) fx += 0.5; // passa a parede da casa e sai do outro lado
  const alvo = { x: fx + 6, z: B.z + 1 };
  Object.assign(j, { x: de.x, z: de.z, y: s.terreno.altura(de.x, de.z), montado: null, time: null });
  Object.assign(j.ia, { portao: null, viagem: null, destrava: null, desvioParede: null, contorno: null, contornoDe: null, tentaParede: 0, parede: 0 });
  x.cabecaAmiga = function () { j.ia.fase = 'x'; j.ia.mira = alvo; const dx = alvo.x - j.x, dz = alvo.z - j.z, d = Math.hypot(dx, dz) || 1; j.entrada = d < 1 ? { mx: 0, mz: 0 } : { mx: dx / d, mz: dz / d, correr: false }; };
  s.teleportes = 0; zerarTeleportes(); x.contornos = 0;
  let t = 0, pulou = false, chegou = null;
  for (let i = 0; i < 60 / 0.05 && !chegou; i++) { const an = { x: j.x, z: j.z }; s.passo(0.05); t += 0.05; if (Math.hypot(j.x - an.x, j.z - an.z) > 1.5) pulou = true; if (Math.hypot(alvo.x - j.x, alvo.z - j.z) < 1.2) chegou = t; }
  ok(chegou != null && !pulou && (s.teleportes | 0) === 0, `contorna a casa andando: chegou do outro lado em ${chegou?.toFixed(1)} s, sem teleporte (${s.teleportes | 0}), ${x.contornos} contorno(s)`);
  // e o caminho é achado em pouco tempo (é só quando ele trava)
  // medido em TRABALHO (24/12, ferramentas/ci/custo.mjs): o limite é o custo do cálculo, não a fila da máquina do GitHub
  // (4 testes juntos; o relógio deu 8.3-9.8 ms lá e 2.7-3 ms aqui, com o mesmo código)
  const ms = custoMs(() => { j.ia.contornoDe = null; x.contornoPasso = null; Object.assign(j, { x: de.x, z: de.z }); x.contornoAmiga(j, alvo); }, { n: 10, lotes: 7, teto: 8 });
  ok(ms < 8, `achar o contorno custa ${ms.toFixed(2)} ms`);
  // um contorno por passo do servidor, somando todos os bots (relatório 9h 24/12: o passo segurava 100-200 ms numa cidade
  // cheia): o segundo no mesmo passo espera o próximo ('espera'), sem pular nem desviar
  j.ia.contornoDe = null; x.contornoPasso = null; Object.assign(j, { x: de.x, z: de.z }); x.contornoAmiga(j, alvo);
  j.ia.contornoDe = null; ok(x.contornoAmiga(j, alvo) === 'espera', 'dois contornos no mesmo passo: o segundo espera o próximo');
  x.contornoPasso = null;
}
// 6) a ESTRADA por baixo de um prédio (relatório das 9h de 23/12: a cidade da Guarda da Chama construída em cima da estrada,
//    -300,40 e -310,0, com o "destrava: degrau" pulando o bot de telhado em telhado): a rota da viagem atravessa a Casa do
//    Governador; o bot dá a volta andando até o ponto da rota do outro lado e segue, sem teleporte
{
  const gx0 = CIDADE.governador.centro[0], de = { x: B.x + gx0 - 4, z: B.z + 1 }, y0 = s.terreno.altura(de.x, de.z);
  const rota = []; for (let k = 0; k <= 24; k++) rota.push({ x: de.x + k * 2, z: de.z });
  const fim = rota[rota.length - 1], dono = { x: fim.x, z: fim.z, solo: true };
  const sobre = rota.filter((w) => s.terreno.altura(w.x, w.z, y0 + 30) > y0 + 1).length;
  Object.assign(j, { x: de.x, z: de.z, y: y0, montado: null, time: null });
  Object.assign(j.ia, { portao: null, destrava: null, desvioParede: null, contorno: null, contornoDe: null, tentaParede: 0, parede: 0, avanco: null });
  j.ia.viagem = { rota, i: 0, fx: fim.x, fz: fim.z, novaEm: 1e12, seco: 0, t: 0, x0: j.x, z0: j.z, desvio: 0, lado: 1, falhas: 0, iFalha: -1 };
  x.cabecaAmiga = function () { j.ia.fase = 'ir'; j.ia.mira = null; if (!x.longeAmiga(j, dono, Math.hypot(dono.x - j.x, dono.z - j.z), 0.05)) j.entrada = { mx: 0, mz: 0 }; };
  s.teleportes = 0; zerarTeleportes(); x.contornos = 0;
  let t = 0, chegou = null;
  for (let i = 0; i < 90 / 0.05 && !chegou; i++) { s.passo(0.05); t += 0.05; if (Math.hypot(fim.x - j.x, fim.z - j.z) < 11) chegou = t; }
  ok(sobre > 0 && chegou != null && (s.teleportes | 0) === 0, `estrada por baixo da casa (${sobre} pontos em cima dela): deu a volta e seguiu em ${chegou?.toFixed(1)} s, ${s.teleportes | 0} teleporte(s), ${x.contornos} contorno(s) ${JSON.stringify(relatorioTeleportes()[0]?.motivos || {})}`);
  j.ia.viagem = null;
}
// 7) parede FINA (André 2026-12-23: "uma pancada de gente presa dentro de um galpão de armazém de uma vila"): o bot no
//    fundo do Armazém (paredes de 0,25 m, a porta na frente, caixotes lá dentro) com o alvo atrás da parede do fundo. A grade
//    do contorno anda de 1 m em 1 m e a parede caía entre dois pontos: o caminho passava por dentro dela e ele empurrava a
//    parede até o teleporte. Agora sai pela porta e dá a volta andando, sem teleporte
{
  Object.assign(x, { paredeAmiga: orig.paredeAmiga, contornoAmiga: orig.contornoAmiga });
  s.garantirArmazem(B); s.passo(0.05);
  const A = B.cidade.pr.find((p) => p.t === 'armazem'), ry = (A.r | 0) * Math.PI / 2, c = Math.cos(ry), sn = Math.sin(ry);
  const W = (qx, qz) => ({ x: B.x + A.lx + qx * c + qz * sn, z: B.z + A.lz - qx * sn + qz * c }); // espaço do prédio (porta em +z)
  const de = W(1.5, -2.5), alvo = W(0, -14), y0 = s.terreno.altura(de.x, de.z, s.terreno.altura(de.x, de.z) + 1);
  ok(s.terreno.altura(W(0, -4.9).x, W(0, -4.9).z, y0 + 9) > y0 + 3, 'parede do fundo do Armazém sólida entre ele e o alvo');
  Object.assign(j, { x: de.x, z: de.z, y: y0, montado: null, time: null });
  Object.assign(j.ia, { portao: null, viagem: null, destrava: null, desvioParede: null, contorno: null, contornoDe: null, tentaParede: 0, parede: 0, avanco: null });
  x.cabecaAmiga = function () { j.ia.fase = 'x'; j.ia.mira = alvo; const dx = alvo.x - j.x, dz = alvo.z - j.z, d = Math.hypot(dx, dz) || 1; j.entrada = d < 1 ? { mx: 0, mz: 0 } : { mx: dx / d, mz: dz / d, correr: false }; };
  s.teleportes = 0; zerarTeleportes(); x.contornos = 0;
  let t = 0, pulou = false, chegou = null, porta = false;
  for (let i = 0; i < 90 / 0.05 && !chegou; i++) {
    const an = { x: j.x, z: j.z }; s.passo(0.05); t += 0.05; if (Math.hypot(j.x - an.x, j.z - an.z) > 1.5) pulou = true;
    const dx = j.x - B.x - A.lx, dz = j.z - B.z - A.lz; if (dx * sn + dz * c > 5.2) porta = true; // passou pela frente (a porta)
    if (Math.hypot(alvo.x - j.x, alvo.z - j.z) < 1.2) chegou = t;
  }
  ok(chegou != null && porta && !pulou && (s.teleportes | 0) === 0, `sai do Armazém pela porta e dá a volta: chegou em ${chegou?.toFixed(1)} s, porta ${porta}, ${s.teleportes | 0} teleporte(s), ${x.contornos} contorno(s) ${JSON.stringify(relatorioTeleportes()[0]?.motivos || {})}`);
}
// 3) o ponto livre: tenta o lado do destino primeiro e nunca passa de BOT_DESTRAVA.pulo; sem lugar livre, fica
{
  const p = pontoDestrava((px, pz) => px > 3, 0, 0, 1, 0);
  ok(p && Math.abs(Math.hypot(p.x, p.z) - BOT_DESTRAVA.passo) < 0.01 && p.x > 3, `ponto: ${BOT_DESTRAVA.passo} m para o lado do destino (${p?.x.toFixed(1)}, ${p?.z.toFixed(1)})`);
  ok(pontoDestrava(() => false, 0, 0, 1, 0) === null, 'sem ponto livre perto: não teleporta longe');
}
// 4) o registro sobrevive ao reinício do servidor (tabela mundo)
{
  zerarTeleportes(); registrarTeleporte({ bot: 'Igor', x: 12, z: 34, motivo: 'destrava 15 s', obst: 'base Gray Blades (cerca)' });
  const est = JSON.parse(JSON.stringify(teleportesParaSalvar())); zerarTeleportes(); carregarTeleportes(est);
  const R = relatorioTeleportes()[0];
  ok(R?.total === 1 && R.bots.Igor === 1 && R.pontos[0].obst['base Gray Blades (cerca)'] === 1, 'registro salvo e lido de volta');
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
