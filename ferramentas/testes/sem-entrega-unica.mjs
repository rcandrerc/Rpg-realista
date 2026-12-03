// Entregas únicas da conta de teste desligadas (André 2026-12-03: "não é pra acontecer isso de novo, caso eu resete"): depois
// do reset total a marca no progresso sumiu e a devolução da fornalha caiu de novo. Uso: node ferramentas/testes/sem-entrega-unica.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { DEVOLVER_FORNALHA, RESTAURAR_BASE, PRESENTE_TESTE } from '../../shared/dados.js';
const ok = (v, m) => { if (!v) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
ok(!DEVOLVER_FORNALHA.v && !RESTAURAR_BASE.v && !PRESENTE_TESTE.rastreio, 'devolução da fornalha, castelo de volta e Pó de rastreio desligados');
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Andre', undefined, { conta: 9, testador: true }); a.criando = false;
const tem = (k) => a.prog.mochila.filter((o) => o?.k === k).reduce((n, o) => n + o.n, 0);
ok(tem('barra_ferro') === 0 && tem('lenha') === 0 && tem('carvao') === 0 && tem('rastreio') === 0, 'conta do André zerada entra sem ferro, lenha, carvão nem Pó de rastreio');
process.exit(process.exitCode || 0);
