// Renascer sem travada (André 2026-12-22: "morrer e renascer numa dessas... tem que ir carregando"): na queda o servidor já
// avisa o app onde ele vai levantar (evento 'renasce', só para ele), e o lugar de verdade fica a poucos metros desse ponto.
// O app marca o ponto no destino_previo.gd e o mundo de lá monta durante a tela de morte.
// Uso: node ferramentas/testes/renasce-aviso.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { NPCS_NO_MUNDO, TOTENS, HEROI } from '../../shared/dados.js'; NPCS_NO_MUNDO.aventureiros = null;
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('andre', 'André', 'ruiva', {});
const CL = TOTENS.lista.find((t) => t.id === 'clareira');
for (const t of [CL, TOTENS.lista.find((t) => t.id !== 'clareira')]) {
  const x = t.x + 30, z = t.z + 12;
  Object.assign(j, { x, z, y: s.terreno.altura(x, z), morto: false, vida: j.vidaMax });
  s.eventos.length = 0;
  s.morrer(j, null);
  const ev = s.eventos.filter((e) => e.t === 'renasce');
  ok(ev.length === 1 && ev[0].para === j.id, `caiu perto de ${t.id}: um aviso 'renasce' só para ele`);
  for (let i = 0; i < 20 * (HEROI.renascer + 1) && j.morto; i++) s.passo(0.05);
  const d = ev[0] ? Math.hypot(j.x - ev[0].x, j.z - ev[0].z) : Infinity;
  ok(!j.morto && d < 10, `levantou a ${d.toFixed(1)} m do ponto avisado (o destino_previo monta a ${25} m em volta)`);
}
