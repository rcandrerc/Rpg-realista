// Seguir carrinho sem tremer (André 2026-12-02: "eles ficam andando como se fossem travando... os bots seguindo o Kael
// parecem que estão com glitch, ficam meio que tremendo"). Antes o bot só andava (1,8 m/s), corria (5,4) ou parava atrás
// de um carrinho a 2,8 m/s: para-anda-corre o tempo todo. Agora anda na velocidade do carrinho (amiga.js acompanharAmiga),
// para todo bot (recruta do jogador e escolta da caravana do clã bot). Sem rede. Uso: node ferramentas/testes/seguir-carrinho-suave.mjs
// 07/12: relógio e sorte fixos e nenhum monstro no caminho. Antes o mundo do teste mudava a cada rodada e, em 1 de cada
// ~12, um monstro nascia parado no caminho do carrinho: o bot esbarrava nele, quase parava e corria para alcançar (Walk e
// Run, de 0,07 a 4,35 m/s), e o teste ficava vermelho sem nada de errado no seguir (#1299 e #1309).
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, SEGUE_VEICULO, VEICULOS, HEROI } from '../../shared/index.js';
import { readFileSync } from 'node:fs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const raiz = new URL('../../', import.meta.url).pathname;

const s = new Simulacao(MAPA_CLAREIRA);
s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
for (const x of s.amigosIa) x.amigaEntrar('andre', true);
s.passo(0.05);
const x = s.amigosIa.find((o) => o.amiga && !o.amiga.morto), a = x.amiga;
ok(!!a, `bot de teste: ${x.AMIGA.id}`);

// líder de carrinho andando em linha reta e depois em curva, a 2,8 m/s; o bot no lugar da fila atrás
a.x = 20; a.z = 20; a.vy = 0; a.chao = true; // campo aberto (sem casa nem árvore no caminho)
for (const e of s.inimigos) e.morto = true; // nem monstro: o teste não anda o mundo, e um monstro parado no caminho faz o bot desviar e correr
const dt = 0.05, vCar = VEICULOS.carrinho.vel, L = { id: 'lider', x: a.x + 6, z: a.z, ry: Math.PI / 2 };
a.y = s.terreno.altura(a.x, a.z); a.prog.pack = null; a.montado = null; a.veiculo = null; a.trava = 0;
let trocas = 0, antes = null, vels = [], anims = new Set(), erroMax = 0;
for (let i = 0; i < 600; i++) {
  if (i > 300) L.ry += 0.2 * dt; // curva suave (aberta: dentro da área andável do mapa)
  L.x += Math.sin(L.ry) * vCar * dt; L.z += Math.cos(L.ry) * vCar * dt;
  const px = L.x - Math.sin(L.ry) * SEGUE_VEICULO.atras, pz = L.z - Math.cos(L.ry) * SEGUE_VEICULO.atras;
  const x0 = a.x, z0 = a.z;
  x.acompanharAmiga(a, L, px, pz, dt);
  s.passoJogador(a, dt); s.tempo += dt;
  const v = Math.hypot(a.x - x0, a.z - z0) / dt, anda = v > 0.2;
  if (i > 100) { // depois de alcançar
    if (antes !== null && anda !== antes) trocas++;
    vels.push(v); anims.add(a.anim); erroMax = Math.max(erroMax, Math.hypot(px - a.x, pz - a.z));
  }
  antes = anda;
}
const media = vels.reduce((p, q) => p + q, 0) / vels.length, min = Math.min(...vels), max = Math.max(...vels);
ok(trocas === 0, `andando atrás do carrinho não para e volta (${trocas} trocas parado/andando)`);
ok(Math.abs(media - vCar) < 0.25, `anda na velocidade do carrinho (${media.toFixed(2)} m/s, carrinho ${vCar})`);
const casada = vels.filter((v) => Math.abs(v - vCar) < 0.4).length / vels.length; // o relevo (pedra, degrau) ainda dá um tranquinho de 1 ou 2 passos
ok(casada > 0.95 && max < HEROI.correr, `sem trancos: ${(casada * 100).toFixed(0)}% do tempo a ±0,4 m/s do carrinho (de ${min.toFixed(2)} a ${max.toFixed(2)} m/s)`);
ok(anims.size === 1, `uma animação só no caminho (${[...anims].join(', ')})`);
ok(erroMax < 2.5, `fica no lugar dele atrás do carrinho (no máx. ${erroMax.toFixed(2)} m fora)`);

// carrinho parou: ele para e não fica ligando e desligando
let mexe = 0;
for (let i = 0; i < 200; i++) {
  const px = L.x - Math.sin(L.ry) * SEGUE_VEICULO.atras, pz = L.z - Math.cos(L.ry) * SEGUE_VEICULO.atras;
  x.acompanharAmiga(a, L, px, pz, dt); s.passoJogador(a, dt); s.tempo += dt;
  if (i > 80 && Math.hypot(a.entrada.mx, a.entrada.mz) > 0.15) mexe++;
}
ok(mexe === 0, `carrinho parado: ele para e fica (${mexe} passos mexendo depois de chegar)`);

// regra única: o mesmo jeito para o recruta do jogador e a escolta da caravana do clã bot
const am = readFileSync(raiz + 'shared/amiga.js', 'utf8'), car = readFileSync(raiz + 'shared/caravana.js', 'utf8');
ok(/if \(carro\) return this\.acompanharAmiga\(/.test(am), 'recruta seguindo o dono de carrinho usa acompanharAmiga');
ok(/escoltaAmiga[\s\S]{0,700}this\.acompanharAmiga\(j, L/.test(car), 'escolta do clã bot (Kael etc.) usa acompanharAmiga');
const sim = readFileSync(raiz + 'shared/simulacao.js', 'utf8');
ok(/j\.bot && vv == null && !mont && j\.entrada\.vel != null/.test(sim), 'só bot usa a velocidade casada (jogador não manda vel)');

// rede de verdade (André 2026-12-04: "continuam tremendo atrás do carrinho"): a posição do líder chega do celular em
// fotos, ora 0, ora 2 por passo do servidor (jitter de 4G) e com a posição "em degraus". A velocidade do seguidor não pode oscilar.
{
  const s2 = new Simulacao(MAPA_CLAREIRA);
  s2.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
  for (const q of s2.amigosIa) q.amigaEntrar('andre', true);
  s2.passo(0.05);
  const x2 = s2.amigosIa.find((o) => o.amiga && !o.amiga.morto), b = x2.amiga;
  b.x = 20; b.z = 20; b.vy = 0; b.chao = true; b.y = s2.terreno.altura(b.x, b.z); b.prog.pack = null; b.montado = null; b.veiculo = null; b.trava = 0;
  for (const e of s2.inimigos) e.morto = true; // campo aberto, sem monstro no caminho (como acima)
  const real = { x: b.x + 6, z: b.z, ry: Math.PI / 2 }, Lr = { id: 'lider', x: real.x, z: real.z, ry: real.ry };
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  let pend = 0; const velsJ = []; let giros = 0, ryAnt = null;
  for (let i = 0; i < 340; i++) {
    if (i > 200 && i < 330) real.ry += 0.15 * dt;
    real.x += Math.sin(real.ry) * vCar * dt; real.z += Math.cos(real.ry) * vCar * dt;
    pend += rnd() < 0.5 ? 0 : 1 + (rnd() < 0.5 ? 1 : 0); // chegam 0, 1 ou 2 fotos neste passo
    if (pend > 0) { Lr.x = real.x; Lr.z = real.z; Lr.ry = real.ry; pend = 0; }
    const px = Lr.x - Math.sin(Lr.ry) * SEGUE_VEICULO.atras, pz = Lr.z - Math.cos(Lr.ry) * SEGUE_VEICULO.atras;
    const x0 = b.x, z0 = b.z;
    x2.acompanharAmiga(b, Lr, px, pz, dt); s2.passoJogador(b, dt); s2.tempo += dt;
    if (i > 120) { velsJ.push(Math.hypot(b.x - x0, b.z - z0) / dt); if (process.env.DBG && velsJ.at(-1) < 1.6) console.log(i, velsJ.at(-1).toFixed(2), b.x.toFixed(1), b.z.toFixed(1), b.anim); if (ryAnt !== null) giros += Math.abs(Math.atan2(Math.sin(b.ry - ryAnt), Math.cos(b.ry - ryAnt))); ryAnt = b.ry; }
  }
  const m = velsJ.reduce((p, q) => p + q, 0) / velsJ.length, dp = Math.sqrt(velsJ.reduce((p, q) => p + (q - m) ** 2, 0) / velsJ.length);
  console.log(`  (jitter de rede) média ${m.toFixed(2)} m/s, desvio ${dp.toFixed(3)}, giro total ${giros.toFixed(2)} rad`);
  ok(dp < 0.35, `com fotos atrasadas/juntas a velocidade quase não oscila (desvio ${dp.toFixed(3)} m/s)`);
  ok(giros < 3.5, `quase não vira o corpo à toa (${giros.toFixed(2)} rad no total)`);
}
