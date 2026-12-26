// Rio só pela ponte (André 2026-12-03: "não importa onde o jogador ou o bot estiver, no AutoPath ele nunca atravessa o
// rio pela água; mesmo longe, dá a volta, vai até a ponte e atravessa"). A rede de estradas só cruza rio nas pontes; o que
// atravessava era o trecho fora dela (até o ponto da estrada mais perto, que podia ser do outro lado) e o "perto, vai reto".
// O app (godot-prototipo/rota.gd) faz a mesma conta. O mar e a outra terra seguem como antes (barco, nado, navio).
// Uso: node ferramentas/testes/rota-rio-ponte.mjs
import { custoMs } from '../ci/custo.mjs';
import { readFileSync } from 'node:fs';
import { MAPA_CLAREIRA as M } from '../../shared/index.js';
import { planejarRota, terraId, cruzaRio, noRio, redeDeEstradas } from '../../shared/rota.js';
import { gradeDoMundo, relevo } from '../../shared/relevo.js';
import { RIOS_MUNDO, PONTES_MUNDO } from '../../shared/mundo.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = gradeDoMundo();
const cruzou = (de, r) => { let q = de; for (const p of r.pontos || []) { if (cruzaRio(q, p)) return true; q = p; } return false; };

// 1. a rede de estradas nunca passa pela água do rio (só nas pontes)
const R = redeDeEstradas(M);
let naAgua = 0;
for (let a = 0; a < R.xs.length; a++) for (const b of R.viz[a]) if (b > a && cruzaRio({ x: R.xs[a], z: R.zs[a] }, { x: R.xs[b], z: R.zs[b] })) naAgua++;
ok(naAgua === 0, `rede de estradas sem trecho pela água do rio (${PONTES_MUNDO.length} pontes)`);

// 2. dos dois lados do rio, 18 m um do outro e longe da ponte: a rota vai até a ponte e volta
for (const Rio of RIOS_MUNDO) {
  const C = Rio.curva, P = PONTES_MUNDO.filter((p) => p.rio === Rio.id);
  let i = C.length >> 1;
  while (i < C.length - 3 && P.some((p) => Math.hypot(p.x - C[i][0], p.z - C[i][1]) < 120)) i++;
  const [ax, az] = C[i - 1], [bx, bz] = C[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
  const de = { x: C[i][0] + nx * 9, z: C[i][1] + nz * 9 }, ate = { x: C[i][0] - nx * 9, z: C[i][1] - nz * 9 };
  if (terraId(de.x, de.z) <= 0 || terraId(de.x, de.z) !== terraId(ate.x, ate.z) || noRio(de.x, de.z) || noRio(ate.x, ate.z)) { console.log('pulei', Rio.id); continue; }
  ok(cruzaRio(de, ate), `${Rio.nome}: a linha reta atravessa a água`);
  const r = planejarRota(M, de, ate);
  const pertoPonte = (r.pontos || []).some((p) => P.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 6));
  ok(!r.bloqueio && !cruzou(de, r) && pertoPonte, `${Rio.nome}: 18 m de um lado ao outro vai pela ponte (${r.metros | 0} m)`);
}

// 3. sorteio de 1000 viagens na mesma terra: nenhuma atravessa rio pela água; o tempo da conta fica baixo
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let n = 0, ruins = 0; const viagens = [];
while (n < 1000) {
  const de = { x: G.x0 + rnd() * G.nx * G.passo, z: G.z0 + rnd() * G.nz * G.passo }, ate = { x: G.x0 + rnd() * G.nx * G.passo, z: G.z0 + rnd() * G.nz * G.passo };
  if (terraId(de.x, de.z) <= 0 || terraId(de.x, de.z) !== terraId(ate.x, ate.z)) continue;
  const r = planejarRota(M, de, ate); viagens.push([de, ate]);
  if (r.bloqueio) continue;
  n++; if (cruzou(de, r)) ruins++;
}
ok(ruins === 0, `1000 viagens sorteadas: ${ruins} atravessam rio pela água`);
// o custo em trabalho, não em relógio (26/12: com a máquina da Oracle ocupada dava 11,7 ms e falhava sem nada ter mudado)
let v = 0; const ms = custoMs(() => { const [de, ate] = viagens[v++ % viagens.length]; planejarRota(M, de, ate); }, { n: 100, lotes: 9 });
ok(ms < 5, `conta da rota: ${ms.toFixed(2)} ms em média`);

// 3b. a linha até o totem Pé da Serra raspa numa curva do Rio, na mesma margem: vai pela margem, sem água e sem voltar para a
// ponte alta (simulado de guerra 2026-12-26: dois recrutas iam e voltavam por horas)
for (const [x, z] of [[461, 171], [491, 215], [495, 237], [500, 198]]) {
  const de = { x, z }, r = planejarRota(M, de, { x: 520, z: 300 }), v = (r.pontos || []).some((p) => p.z < z - 20 && Math.hypot(p.x - 500, p.z - 186) < 12);
  ok(!r.bloqueio && !cruzou(de, r) && !v, `de (${x}, ${z}) ao Pé da Serra: pela margem, sem voltar à ponte (${r.metros | 0} m)`);
}

// 3c. 48 m dentro de uma cidade da Geada, com a estrada mais perto a uns 500 m: vai reto (simulado de guerra 2026-12-26: virava
// 1 km e o recruta nunca chegava à forja da cidade dele)
{ const de = { x: 937, z: 654 }, r = planejarRota(M, de, { x: 891.5, z: 668.8 }); ok(!r.bloqueio && r.metros < 80, `48 m longe de estrada: vai reto (${r.metros | 0} m)`); }

// 3d. da boca da Fenda até a cidade em (189, -255), 230 m fora da estrada com a montanha no meio: dá a volta (guerra4 26/12: o
// bot escalava a mesma parede o dia todo); de (200, -125), no meio desse pedaço, segue em frente sem voltar à boca da Fenda
{
  const sobe = (de, r) => { let q = de, m = 0; for (const p of r.pontos) { const n = Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / 2) || 1; let h = relevo(q.x, q.z); for (let i = 1; i <= n; i++) { const g = relevo(q.x + (p.x - q.x) * i / n, q.z + (p.z - q.z) * i / n); m = Math.max(m, Math.abs(g - h)); h = g; } q = p; } return m; };
  const C = { x: 189, z: -255 }, boca = { x: 146, z: -25 }, r = planejarRota(M, boca, C), v = planejarRota(M, { x: 200, z: -125 }, C);
  ok(!r.bloqueio && sobe(boca, r) < 2.6 && r.metros < 300, `boca da Fenda até a cidade: em volta do morro (${r.metros | 0} m, sobe no máximo ${sobe(boca, r).toFixed(1)} m em 2)`);
  ok(!v.bloqueio && v.metros < 200, `de (200, -125) à cidade: segue em frente (${v.metros | 0} m)`);
  // (136, -256): entre ele e a estrada tem uma ponta de mar; todo "Ir" dali era recusado e o Keingeam ficou 8 dias parado
  const e = planejarRota(M, { x: 135.6, z: -255.7 }, { x: 203, z: 171 }); ok(!e.bloqueio && e.metros < 900, `da beira da enseada: contorna o mar por terra (${e.bloqueio || `${e.metros | 0} m`})`);
}

// 4. mar e outra terra como antes
ok(planejarRota(M, { x: 0, z: 0 }, { x: 1917, z: 863 }).bloqueio === 'terra', 'outro continente: bloqueio (barco/navio), como antes');

// 5. os bots (mesmo cérebro: recruta, membro, líder) e o app usam a mesma regra
const amiga = readFileSync(new URL('../../shared/amiga.js', import.meta.url), 'utf8');
ok(/const rio = d <= V\.estrada && cruzaRio\(j, dono\)/.test(amiga), 'bot perto com rio no meio vai pela estrada e pela ponte (longeAmiga)');
const gd = readFileSync(new URL('../../godot-prototipo/rota.gd', import.meta.url), 'utf8');
ok(/\ba :?= _mais_perto_seco\(h\)/.test(gd) && /\bb :?= _mais_perto_seco\(alvo\)/.test(gd) && gd.includes('not _cruza_rio(h, alvo)'), 'rota.gd ("Ir para", carrinho até o mercador): mesma regra');
