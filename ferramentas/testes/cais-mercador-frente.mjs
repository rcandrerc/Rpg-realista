// O mercador do cais pela frente do balcão (ronda de 2026-12-05: 195 teleportes de bot num dia junto do Cais de Aurora).
// O mercador do cais fica dentro do armazém (ARMAZEM_CAIS: paredes no fundo e nos lados, balcão na frente). A caravana do
// clã bot estacionava o carrinho atrás dele (vaga no ângulo PI) e os recrutas andavam reto até ele: batiam na parede do
// fundo e a rede de destrava os teleportava. Agora a vaga do carrinho do cais é na frente, de viés, e quem vai até o
// mercador passa pelas quinas do armazém (frenteDoMercador, shared/dados.js).
// Uso: node ferramentas/testes/cais-mercador-frente.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, ARMAZEM_CAIS, PACK_REGRAS, frenteDoMercador } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { carrinhoNovo, fundoAgua } from '../../shared/transporte.js';
import { relatorioTeleportes, zerarTeleportes } from '../../shared/regra-bot.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const alcance = PACK_REGRAS.falar - 0.5, corpo = 0.35, parede = 0.38;

// 1. geometria, em todos os cais: de qualquer lado (anel de 9 m, de 15 em 15 graus, só chão), andando reto até o ponto que
// frenteDoMercador devolve a cada passo, o bot chega ao alcance de entrega sem encostar nas paredes nem no balcão
const lojas = s.mercadoresPack().filter((n) => n.cais);
ok(lojas.length >= 4, `${lojas.length} mercadores de cais`);
for (const n of lojas) {
  const sn = Math.sin(n.ry || 0), cs = Math.cos(n.ry || 0), pts = [];
  for (const [ax, az, bx, bz] of [...ARMAZEM_CAIS.paredes, ARMAZEM_CAIS.balcao]) {
    const k = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.65));
    for (let i = 0; i <= k; i++) { const lx = ax + (bx - ax) * i / k, lz = az + (bz - az) * i / k; pts.push({ x: n.x + lx * cs + lz * sn, z: n.z - lx * sn + lz * cs }); }
  }
  let saidas = 0, chegou = 0, pior = Infinity;
  for (let g = 0; g < 360; g += 15) {
    const a = g * Math.PI / 180, b = { x: n.x + Math.sin(a) * 9, z: n.z + Math.cos(a) * 9 };
    if (fundoAgua(b.x, b.z) > 0.05) continue;
    saidas++;
    for (let i = 0; i < 200 && Math.hypot(n.x - b.x, n.z - b.z) > alcance; i++) {
      const f = frenteDoMercador(n, b), dx = f.x - b.x, dz = f.z - b.z, d = Math.hypot(dx, dz) || 1, p = Math.min(0.2, d);
      b.x += dx / d * p; b.z += dz / d * p;
      for (const q of pts) pior = Math.min(pior, Math.hypot(q.x - b.x, q.z - b.z));
    }
    if (Math.hypot(n.x - b.x, n.z - b.z) <= alcance + 0.01) chegou++;
  }
  ok(saidas > 0 && chegou === saidas && pior >= parede + corpo, `${n.nome}: chegou de ${chegou}/${saidas} lados, sem encostar no armazém (mais perto ${pior.toFixed(2)} m, mínimo ${(parede + corpo).toFixed(2)})`);
}

// 2. a caravana da Geada entregando 6 packs no Velho Sálvio (Cais de Aurora), com 4 recrutas: sem teleporte junto do cais
let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
E.m.length = 0; E.nv = 6; E.cofre = 0; E.prox = Date.now() + 1e9; E.carT = 1e12;
for (let i = 0; i < 4; i++) { const m = sortearRecruta(rnd, CLA.tiers[0], 60, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
const ms = s.mercadoresPack(), B = ms.find((n) => n.id === 'm_ervas'), A = ms.find((n) => n.id === 'm_metal');
const membros = s.amigosIa.filter((x) => x.amiga && x.AMIGA.id !== C.lider && E.m.some((m) => m.id === x.AMIGA.id));
const local = (q) => { const dx = q.x - B.x, dz = q.z - B.z, sn = Math.sin(B.ry), cs = Math.cos(B.ry); return { x: dx * cs - dz * sn, z: dx * sn + dz * cs }; };
const rodada = (nome, atras) => {
  const pk = () => ({ k: A.merch, ox: Math.round(A.x), oz: Math.round(A.z), mo: A.id, ra: 'geada' }), N = atras ? membros.length : 6;
  const c = carrinhoNovo(); c.comb = 999; c.lv = 3; c.packs = atras ? [] : Array.from({ length: 6 }, pk);
  const ini = atras ? { x: B.x + Math.sin(B.ry + Math.PI) * 6, z: B.z + Math.cos(B.ry + Math.PI) * 6 } : { x: 2350, z: 540 }; // em terra, na Estrada de Aurora (mapa novo 2026-12-23)
  if (atras) c.chao = { x: B.x + Math.sin(B.ry + Math.PI) * 5, z: B.z + Math.cos(B.ry + Math.PI) * 5, ry: 0 }; // a vaga antiga, atrás do armazém
  // (atrás: cada recruta já sai com um pack nas costas; a volta até um carrinho atrás do armazém não é deste teste)
  Object.assign(L, { x: ini.x, z: ini.z, morto: false, veiculo: atras ? null : 'carrinho' }); L.prog.carrinho = c; L.prog.pack = null; L.prog.nivel = 60; L.ia.av = null;
  membros.forEach((x, i) => { Object.assign(x.amiga, { x: ini.x + 1 + i * 0.6, z: ini.z + 1, morto: false }); x.amiga.prog.nivel = 60; x.amiga.prog.pack = atras ? pk() : null; x.amiga.ia.av = null; x.amiga.ia.caravana = { C: C.id, i }; });
  L.ia.caravana = { C: C.id, lider: true };
  E.car = { id: 'c' + nome, fase: atras ? 'entregar' : 'ir', A: A.id, B: B.id, k: A.merch, n: N, feitos: N, entregues: 0, ouro: 0, t0: s.tempo, ate: s.tempo + 1e6, membros: membros.map((x) => x.AMIGA.id) };
  zerarTeleportes();
  let vaga = null, t = null;
  for (let i = 0; i < 20 * 120; i++) {
    s.passo(1 / 20);
    if (!vaga && c.chao) vaga = { x: c.chao.x, z: c.chao.z };
    if (E.car.entregues >= N) { t = i / 20; break; }
  }
  const tele = relatorioTeleportes().flatMap((D) => D.pontos).filter((P) => Math.hypot(P.x - B.x, P.z - B.z) < 25).reduce((a, P) => a + P.n, 0);
  return { vaga, t, entregues: E.car.entregues, N, tele };
};
{ const R = rodada('frente', false), v = R.vaga && local(R.vaga);
  ok(v && v.z > 0, `a caravana estaciona na frente do armazém, não atrás (local ${v ? v.x.toFixed(1) + ', ' + v.z.toFixed(1) : '-'})`);
  ok(R.entregues === 6 && R.t != null && R.t < 60, `os recrutas entregaram ${R.entregues}/6 em ${R.t ?? '-'} s`);
  ok(R.tele === 0, `nenhum teleporte junto do cais (${R.tele}; antes do conserto, 7 por entrega)`); }
{ const R = rodada('atras', true);
  ok(R.entregues === R.N && R.t != null && R.t < 60, `saindo de trás do armazém, com o pack nas costas, dão a volta e entregam ${R.entregues}/${R.N} em ${R.t ?? '-'} s`);
  ok(R.tele === 0, `nenhum teleporte junto do cais saindo de trás (${R.tele})`); }
