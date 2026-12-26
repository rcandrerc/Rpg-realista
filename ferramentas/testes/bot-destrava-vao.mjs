// Depois do pulo de destrava o bot dá a volta, em vez de andar reto e cair no mesmo vão (simulado de 2026-12-26: 262 pulos num
// dia entre as pedras da Ilha do Meio, perto de 1946,252, voltando para casa).
// Uso: node ferramentas/testes/bot-destrava-vao.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, MUNDO_SEMPRE } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null); s.paineis.set(MUNDO_SEMPRE.id, '');
const x = s.amigosIa.find((c) => c.AMIGA.id === 'leandro'); x.amigaEntrar(MUNDO_SEMPRE.id, false);
const j = x.amiga, X = 1949, Z = 249, DT = 0.25; j.prog.nivel = 60; s.aplicarStatus(j);
s.passo(DT); Object.assign(j, { x: X, z: Z, y: s.terreno.altura(X, Z) }); Object.assign(j.ia, { fase: 'pensar', viagem: null });
let saiu = null;
for (let t = 0; t < 60 && saiu === null; t += DT) {
  s.inimigos = []; j.vida = j.vidaMax;
  if (t < 5) j.ia.av = { fase: 'voltar', c: null };
  s.passo(DT);
  if (Math.hypot(j.x - X, j.z - Z) > 60) saiu = t;
}
ok(saiu !== null, `saiu do vão entre as pedras em ${saiu} s`);
ok((x.destravas | 0) <= 1, `no máximo um pulo para sair (foram ${x.destravas | 0})`);
process.exit(process.exitCode || 0);
