// Vila do Rio Claro sem coisa voando, enterrada ou virada (André 2026-12-08): a loja da Dália de frente para a praça,
// a porta da Casa do Comércio com patamar e degrau de pedra no chão de andar (antes a soleira flutuava), e as carroças
// de carga com as rodas e o cavalo no chão (antes a ponta dos varais e o cavalo entravam no morro). Vale o Juncal também.
// Uso: node ferramentas/testes/rio-claro-assentado.mjs
import { MAPA_CLAREIRA, VILAS_MUNDO, Terreno } from '../../shared/index.js';
import { naPeca, RODAS_CARROCA, CAVALO_CARROCA, COMERCIO_GRANDE } from '../../shared/vilas.js';
import { alturaMundo } from '../../shared/mundo.js';
import { gradeDoMundo } from '../../shared/relevo.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = gradeDoMundo(), chao = (x, z) => alturaMundo(G, x, z), T = new Terreno(MAPA_CLAREIRA);
const V = VILAS_MUNDO.find((v) => v.id === 'rio_claro');
// o Rio Claro saiu com as cidades fixas (André 2026-12-21): o bloco dele só roda se ele existir; as carroças do Juncal continuam
if (V) {
// a loja da praça: a frente (+z da peça) aponta para o meio da praça
const B = V.banca, P = V.cidade.praca, d = Math.hypot(P.x - B.x, P.z - B.z);
const olha = (Math.sin(B.ry) * (P.x - B.x) + Math.cos(B.ry) * (P.z - B.z)) / d;
ok(olha > 0.95, `loja da Dália de frente para a praça (${olha.toFixed(2)})`);
const dalia = MAPA_CLAREIRA.npcs.find((n) => n.id === 'v_dalia');
ok(dalia && Math.hypot(dalia.x - P.x, dalia.z - P.z) > d, 'a Dália atrás do balcão (mais longe da praça que a loja)');
// a porta da Casa do Comércio: patamar e degrau no chão de andar, o degrau pertinho do chão da frente
const C = V.casas.find((c) => c.m === 'comercio_grande');
for (const [lx, lz, , , alto] of COMERCIO_GRANDE.soleira) {
  const [x, z] = naPeca(C, lx, lz), y = T.alturaEm ? T.alturaEm(x, z) : null;
  ok(MAPA_CLAREIRA.casasMundo.some((q) => q.piso && Math.abs(q.x - x) < 0.01 && Math.abs(q.z - z) < 0.01 && Math.abs(q.y1 - (C.y + alto)) < 0.02), `piso da soleira em z ${lz} (${y == null ? '' : 'chão ' + y.toFixed(2)})`);
}
{ const [x, z] = naPeca(C, 0, 12.8); ok(C.y - 0.2 - chao(x, z) < 0.45, `degrau da frente até ${(C.y - 0.2 - chao(x, z)).toFixed(2)} m acima do chão`); }
}
// as carroças de carga: as duas rodas e o cavalo no chão (folga de 12 cm), no Juncal
// (2026-12-24: o Juncal virou o bloco da vila inicial, sem o pátio das carroças; remoção aprovada pelo André em 23/12)
for (const W of VILAS_MUNDO) for (const e of W.enfeites.filter((q) => q.m === 'carroca_carga')) {
  const inc = e.inc || 0, ponto = ([lx, lz]) => e.y + Math.sin(inc) * (lz - CAVALO_CARROCA[1]);
  const rodas = RODAS_CARROCA.map((p) => ponto(p) - chao(...naPeca(e, ...p)));
  const cav = e.y - chao(...naPeca(e, ...CAVALO_CARROCA));
  ok(Math.min(...rodas) > -0.12 && Math.max(...rodas) < 0.3 && Math.abs(cav) < 0.12, `${W.id} carroça ${e.x},${e.z}: rodas ${rodas.map((q) => q.toFixed(2)).join('/')} cavalo ${cav.toFixed(2)}`);
}
