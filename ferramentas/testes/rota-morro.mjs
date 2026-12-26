// Chegar na estrada e sair dela pelo chão que dá para andar (relatório das 9h de 2026-12-26: a cidade da Moana fica a 450 m da
// estrada e a rota ia reto contra um morro de 30 m; o clã inteiro ficava preso no pé dele, em 265,-378, 98 pulos em 2 h).
// Uso: node ferramentas/testes/rota-morro.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { planejarRota } from '../../shared/rota.js';
import { alturaMundo } from '../../shared/mundo.js';
import { gradeDoMundo } from '../../shared/relevo.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), G = gradeDoMundo();

// 1. a rota não sobe barranco fora da estrada, na ida e na volta
const maiorDegrau = (de, pontos) => {
  let pior = 0, q = de;
  for (const p of pontos) {
    const n = Math.max(1, Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / 4)); let y0 = alturaMundo(G, q.x, q.z);
    for (let i = 1; i <= n; i++) { const y = alturaMundo(G, q.x + (p.x - q.x) * i / n, q.z + (p.z - q.z) * i / n); pior = Math.max(pior, y - y0); y0 = y; }
    q = p;
  }
  return pior;
};
const cidade = { x: 297, z: -448 }, pe = { x: 265, z: -378 }, campo = { x: 948, z: 425 };
for (const [nome, de, ate] of [['da cidade ao campo', cidade, campo], ['do pé do morro ao campo', pe, campo], ['do campo à cidade', campo, cidade]]) {
  const r = planejarRota(s.mapa, de, ate), h = maiorDegrau(de, r.pontos || []);
  ok(!r.bloqueio && h < 10, `${nome}: ${r.metros | 0} m, maior subida em 4 m: ${h.toFixed(1)} m`);
}

// 2. o bot anda esse caminho inteiro, sem nenhum pulo; e do lado do rio pega a ponte sem pular para o tablado
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
Object.assign(a, { criando: false, ciente: true, x: -6, z: 1 }); a.prog.nivel = 100;
const x = s.amigosIa.find((y) => y.AMIGA.terreno) || s.amigosIa[0]; x.amigaEntrar('A', false);
const j = x.amiga; j.prog.nivel = 100; j.time = null;
let alvo = null;
x.cabecaAmiga = function () { j.ia.mira = null; j.ia.naEstrada = false; this.irLongeAmiga(j, alvo.x, alvo.z, 0.05); };
for (const [nome, de, ate] of [['cidade da Moana ao campo', cidade, campo], ['pé do morro ao campo', pe, campo], ['margem do Rio Claro ao campo', { x: 497, z: 215 }, campo]]) {
  Object.assign(j, { ...de, y: s.terreno.altura(de.x, de.z), montado: null });
  Object.assign(j.ia, { viagem: null, destrava: null, contorno: null, contornoDe: null, avanco: null });
  alvo = ate; const t0 = s.teleportes | 0; let t = 0;
  for (; t < 400 && Math.hypot(j.x - ate.x, j.z - ate.z) >= 5; t += 0.05) s.passo(0.05);
  ok(t < 400 && (s.teleportes | 0) === t0, `${nome}: chega andando em ${t.toFixed(0)} s, ${(s.teleportes | 0) - t0} pulos`);
}
process.exit();
