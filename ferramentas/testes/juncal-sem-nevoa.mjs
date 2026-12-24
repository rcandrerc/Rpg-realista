// Juncal começa no Nv 1 (André 2026-12-17: "tanto o Juncal quanto a Clareira têm que começar nível 1, são cidades para
// iniciantes"). O contorno da névoa do Leste de Vael (Nv 42) cobria a vila e as clareiras Nv 1-30 da Geada; com a névoa
// aberta até o Nv 48 (NEVOA_ABERTA) elas ficam abertas, e o totem e a vila mostram Nv 1.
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
// a névoa abre sozinha até o Nv 48 (NEVOA_ABERTA, André 2026-12-17): Vael inteiro; a Ilha (Nv 50) continua fechada
ok(zonaFechadaEm(novato, 1520, 252)?.id === 'C', 'a Ilha do Meio continua na névoa para um Nv 1');
const T = TOTENS.lista.find((t) => t.id === 'juncos');
ok(T.nivel === 1 && T.faixa === 'Nv 1-30' && J.nivel === 1, 'totem e vila do Juncal mostram Nv 1, igual à Clareira');
if (falhou) { console.log(`${falhou} falha(s)`); process.exit(1); }
