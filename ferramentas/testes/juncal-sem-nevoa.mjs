// Juncal começa no Nv 1 (André 2026-12-17: "tanto o Juncal quanto a Clareira têm que começar nível 1, são cidades para
// iniciantes"). O contorno da névoa do Leste de Vael (Nv 42) cobria a vila e as clareiras Nv 1-30 da Geada.
import { zonaFechadaEm } from '../../shared/historia.js';
import { TOTENS, VILAS_MUNDO, MAPA_CLAREIRA } from '../../shared/dados.js';
let falhou = 0;
const ok = (c, m) => { console.log((c ? 'ok ' : 'FALHOU ') + m); if (!c) falhou++; };
const novato = { nivel: 1 };
const J = VILAS_MUNDO.find((v) => v.id === 'juncal');
ok(!zonaFechadaEm(novato, J.x, J.z), 'a vila do Juncal não tem névoa para um Nv 1');
const campos = MAPA_CLAREIRA.caca || [];
const doJuncal = campos.filter((c) => /\(Juncal\)/.test(c.nome || ''));
ok(doJuncal.length >= 10, `as clareiras do Juncal existem (${doJuncal.length})`);
const presas = doJuncal.filter((c) => zonaFechadaEm(novato, c.x, c.z));
ok(!presas.length, `nenhuma clareira do Juncal na névoa para um Nv 1 (${presas.map((c) => c.nome + ' Nv ' + c.nivel).join(', ') || 'nenhuma'})`);
// o resto do Leste de Vael continua fechado até o Nv 42 (do outro lado do rio e ao norte)
for (const [x, z] of [[690, -60], [669, -240], [440, -215]]) ok(zonaFechadaEm(novato, x, z)?.id === 'B3', `(${x}, ${z}) continua no Leste de Vael (Nv 42)`);
ok(!zonaFechadaEm({ nivel: 42 }, 690, -60), 'e abre no Nv 42');
const T = TOTENS.lista.find((t) => t.id === 'juncos');
ok(T.nivel === 1 && T.faixa === 'Nv 1-30' && J.nivel === 1, 'totem e vila do Juncal mostram Nv 1, igual à Clareira');
if (falhou) { console.log(`${falhou} falha(s)`); process.exit(1); }
