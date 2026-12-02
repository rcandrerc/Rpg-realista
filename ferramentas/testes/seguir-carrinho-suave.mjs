// Seguir carrinho sem tremer (André 2026-12-02: "eles ficam andando como se fossem travando... os bots seguindo o Kael
// parecem que estão com glitch, ficam meio que tremendo"). Antes o bot só andava (1,8 m/s), corria (5,4) ou parava atrás
// de um carrinho a 2,8 m/s: para-anda-corre o tempo todo. Agora anda na velocidade do carrinho (amiga.js acompanharAmiga),
// para todo bot (recruta do jogador e escolta da caravana do clã bot). Sem rede. Uso: node ferramentas/testes/seguir-carrinho-suave.mjs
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
const dt = 0.05, vCar = VEICULOS.carrinho.vel, L = { id: 'lider', x: a.x + 6, z: a.z, ry: Math.PI / 2 };
a.y = s.terreno.altura(a.x, a.z); a.prog.pack = null; a.montado = null; a.veiculo = null; a.trava = 0;
let trocas = 0, antes = null, vels = [], anims = new Set(), erroMax = 0;
for (let i = 0; i < 600; i++) {
  if (i > 300) L.ry += 0.35 * dt; // curva suave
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
