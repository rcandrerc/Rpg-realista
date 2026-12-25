// Cidade viva parte 3 (André 2026-12-18: "todos os prédios de entrar", "o morador diz bom dia"): as casas prontas da cidade
// são de entrar, em qualquer giro. O vão da porta fica livre até o meio da casa, as paredes seguram, o piso do térreo é chão;
// em obra continua o bloco fechado. Sem rede.
// Uso: node ferramentas/testes/cidade-casas-dentro.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE, INTERIORES } from '../../shared/index.js';
import { motivoPredio } from '../../shared/cidade.js';
import { MODELOS_VILA, naPeca } from '../../shared/vilas.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); return !!c; };

CIDADE.raio[CIDADE.raio.length - 1] = 60; // só aqui: terra de sobra para uma casa de cada tipo em cada giro (na de 45 m não cabem as 44)
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const C = CLAS_NPC.find((c) => c.id === 'chama'), B = s.baseDoClaNpc(C);
const Cd = s.cidadeDe(B); delete Cd.gov; Cd.pr = []; B.nv = 5;
const tipos = Object.entries(CIDADE.predios).filter(([, T]) => CIDADE.dentro[T.m]).map(([t]) => t);
ok(['lenhador', 'pedreira', 'pescador', 'celeiro'].every((t) => tipos.includes(t)) && tipos.length >= 8, `tipos de casa de entrar: ${tipos.join(', ')}`);
// uma de cada tipo, cada uma num giro diferente, longe umas das outras (até 56 m do centro: a cidade da Chama saiu de cima
// da fazenda, PR #1816, e perto dela há menos lugar livre)
const postas = [];
let k = 0;
for (const t of tipos) for (const r of [0, 1, 2, 3]) {
  let feito = false;
  for (let d = 14; d <= 56 && !feito; d += 3) for (let a = 0; a < 36 && !feito; a++) {
    const lx = Math.round(Math.cos(a / 36 * 6.283 + k) * d), lz = Math.round(Math.sin(a / 36 * 6.283 + k) * d);
    if (!motivoPredio(B, t, lx, lz, r)) { s.porPredio(B, { t, x: B.x + lx, z: B.z + lz, r }); const p = Cd.pr[Cd.pr.length - 1]; if (p && p.lx === lx && p.lz === lz) { delete p.obra; postas.push({ t, r, p }); feito = true; } }
  }
  k += 0.7;
}
ok(postas.length >= tipos.length * 3, `casas postas: ${postas.length}`);
s.refazerBases();
const D = s.basesDesenho[B.k];
s.terreno.porCasasDosJogadores?.(s.solidosBase);
const bloqueia = (x, z, piso) => D.sol.some((o) => !o.piso && o.y1 > piso + 1 && Math.abs((x - o.x) * o.cos - (z - o.z) * o.sen) <= o.hw + 0.3 && Math.abs((x - o.x) * o.sen + (z - o.z) * o.cos) <= o.hd + 0.3);
for (const { t, r, p } of postas) {
  const m = CIDADE.predios[t].m, M = MODELOS_VILA[m], Dd = CIDADE.dentro[m];
  const c = D.pecas.find((q) => (q.m === m || q.m === m + '_velho') && Math.abs(q.x - (B.x + p.lx)) < 0.01 && Math.abs(q.z - (B.z + p.lz)) < 0.01);
  if (!ok(!!c, `${t} giro ${r}: o desenho está lá`)) continue;
  // as paredes ficam na caixa da casa (D.caixa: as oficinas têm varanda e monte do lado); sem ela, no meio do modelo
  const [ox, oz, hw, hd] = Dd.caixa || [0, 0, M.w / 2, M.d / 2];
  const piso = c.y + Dd.piso, meio = (Dd.porta[0] + Dd.porta[1]) / 2;
  const livre = [oz + hd + 0.6, oz + hd, oz + hd / 2, oz].every((lz) => { const [x, z] = naPeca(c, meio, lz); return !bloqueia(x, z, piso); });
  ok(livre, `${t} giro ${r}: da frente até o meio da casa, pela porta, livre`);
  const paredes = [[ox + hw - 0.12, oz], [ox - hw + 0.12, oz], [ox, oz - hd + 0.12], [Dd.porta[0] > ox - hw + 0.8 ? ox - hw + 0.4 : ox + hw - 0.4, oz + hd - 0.12]].every(([lx, lz]) => { const [x, z] = naPeca(c, lx, lz); return bloqueia(x, z, piso); });
  ok(paredes, `${t} giro ${r}: as paredes (lados, fundo e a frente fora do vão) seguram`);
  const [cx, cz] = naPeca(c, meio, oz + hd / 2), h = s.terreno.altura(cx, cz, piso + 0.2);
  ok(Math.abs(h - piso) < 0.05, `${t} giro ${r}: lá dentro o chão é o piso (${h.toFixed(2)} = ${piso.toFixed(2)})`);
  for (const [qx, qz] of Dd.sol || []) { const [x, z] = naPeca(c, qx, qz); ok(bloqueia(x, z, piso), `${t} giro ${r}: o que fica do lado de fora (varanda, monte) continua sólido`); }
}
// as casas de morar e a taverna por dentro (André 2026-12-19: sala com mesa, quarto com cama, a taverna com balcão): o enfeite
// dentro_<prédio> no meio da casa e as caixas dele (cama, mesa, parede entre os cômodos, balcão) seguram o herói
for (const { t, r, p } of postas) {
  const T = CIDADE.predios[t], nome = (T.dentro?.moveis || []).map((q) => q[0]).find((q) => INTERIORES[q]);
  if (!['casa', 'casa_grande', 'casa_pedra', 'casa_grande_pedra', 'taverna'].includes(t)) continue;
  if (!ok(!!nome, `${t}: tem o de dentro (${nome})`)) continue;
  const c = D.pecas.find((q) => q.m === T.m || q.m === T.m + '_velho') && D.pecas.find((q) => (q.m === T.m || q.m === T.m + '_velho') && Math.abs(q.x - (B.x + p.lx)) < 0.01 && Math.abs(q.z - (B.z + p.lz)) < 0.01);
  const e = D.pecas.find((q) => q.m === nome && Math.abs(q.x - c.x) < 0.01 && Math.abs(q.z - c.z) < 0.01);
  ok(!!e && Math.abs(e.y - (c.y + CIDADE.dentro[T.m].piso)) < 0.01, `${t} giro ${r}: o de dentro está no meio da casa, no piso`);
  const piso = c.y + CIDADE.dentro[T.m].piso;
  const segura = INTERIORES[nome].sol.every(([ix, iz]) => { const [x, z] = naPeca(c, ix, iz); return D.sol.some((o) => !o.piso && Math.abs((x - o.x) * o.cos - (z - o.z) * o.sen) <= o.hw + 0.01 && Math.abs((x - o.x) * o.sen + (z - o.z) * o.cos) <= o.hd + 0.01 && o.y1 > piso + 0.4); });
  ok(segura, `${t} giro ${r}: ${INTERIORES[nome].sol.length} móveis/paredes de dentro seguram`);
  // André 2026-12-19 ("fez um muro pela metade... apertado"; "um cara sentado no vento"): um cômodo só (sem parede no meio)
  // e o morador sentado numa cadeira de verdade (Chair_1 do enfeite no lugar dele, com a mesa na frente)
  if (t !== 'taverna') {
    const [sx, sz] = CIDADE.dentro[T.m].senta || [], P = INTERIORES[nome].pecas;
    const cadeira = P.some(([m, [x, , z]]) => m === 'Chair_1' && Math.abs(x - sx) < 0.05 && Math.abs(z - sz) < 0.1);
    const mesa = P.some(([m, [x, , z]]) => m === 'Table_Large' && Math.abs(x - sx) < 0.05 && z > sz + 0.3 && z < sz + 1.0);
    ok(CIDADE.dentro[T.m].senta?.length === 3 && cadeira && mesa, `${t}: o morador senta na cadeira, de frente para a mesa`);
    ok(CIDADE.dentro[T.m].parede == null && !P.some(([m]) => m.startsWith('Wall_')), `${t}: um cômodo só, sem parede no meio`);
  }
}
ok(CIDADE.predios.taverna.dentro.taverneiro[1] < INTERIORES.dentro_taverna.sol[0][1] - 0.3, 'taverna: o taverneiro fica atrás do balcão');
// a taverna tem prédio próprio (André 2026-12-19: "o prédio da taverna é igual a uma casa grande, tinha que ser diferente")
ok(CIDADE.predios.taverna.m === 'cid_taverna' && !Object.values(CIDADE.predios).some((q) => q !== CIDADE.predios.taverna && q.m === 'cid_taverna'), 'taverna: o sobrado da taverna, de nenhum outro prédio');
// o taverneiro trabalha atrás do balcão: todos os pontos dele ficam entre o balcão e a parede do fundo
ok(CIDADE.predios.taverna.dentro.anda?.length >= 2 && CIDADE.predios.taverna.dentro.anda.every(([, z]) => z < INTERIORES.dentro_taverna.sol[0][1] - 0.3), 'taverna: o taverneiro anda só atrás do balcão');
// em obra: bloco fechado (o modelo da obra)
const p0 = postas[0].p; p0.obra = 3;
s.refazerBases();
ok(s.basesDesenho[B.k].pecas.some((q) => q.m.endsWith('_obra') && Math.abs(q.x - (B.x + p0.lx)) < 0.01), 'em obra: o modelo da obra, fechado');
