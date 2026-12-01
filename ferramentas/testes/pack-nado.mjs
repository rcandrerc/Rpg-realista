// Nadando com pack nas costas (André 2026-12-01: "tem que ser mais lento ainda... proporcional ao que acontece no chão"):
// no chão o pack deixa em 2,7 / 5,4 = 0,5 da corrida; na água a braçada fica x0,5 também (1,4 -> 0,7 m/s).
// Bot ou recruta com pack no lago fundo nada a 0,7 m/s; sem pack ou em terra, nada muda. Uso: node ferramentas/testes/pack-nado.mjs
import { Simulacao, MAPA_CLAREIRA, HEROI } from '../../shared/index.js';
import { PACK_REGRAS } from '../../shared/dados.js';
import { AGUA, LAGOS } from '../../shared/relevo.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const TICK = 1 / 20;
const L = LAGOS.find((l) => l.id === 'lago_fundo');
function nadar(pack, x0, z0) {
  const s = new Simulacao(MAPA_CLAREIRA);
  const j = s.adicionarJogador('B', 'Bento', undefined, { conta: 1 });
  j.criando = false; j.bot = true; j.x = x0; j.z = z0; j.y = s.terreno.altura(x0, z0, 10); j.chao = true;
  if (pack) j.prog.pack = { k: 'lenha', ox: 500, oz: 500 };
  s.passo(TICK);
  const x1 = j.x;
  for (let t = 0; t < 2; t += TICK) { j.entrada = { mx: 1, mz: 0, correr: true }; s.passo(TICK); }
  return (j.x - x1) / 2;
}
ok(PACK_REGRAS.costas.nado === PACK_REGRAS.costas.vel, `nado com pack x${PACK_REGRAS.costas.nado}, igual ao chão (x${PACK_REGRAS.costas.vel})`);
const alvo = AGUA.nado * PACK_REGRAS.costas.nado;
const vAgua = nadar(true, L.x - 3, L.z);
ok(Math.abs(vAgua - alvo) < 0.15, `bot com pack no lago fundo: ${vAgua.toFixed(2)} m/s (alvo ${alvo.toFixed(2)})`);
const vTerra = nadar(true, 0, 0);
ok(Math.abs(vTerra - HEROI.correr * PACK_REGRAS.costas.vel) < 0.3, `bot com pack em terra: ${vTerra.toFixed(2)} m/s (igual antes)`);
const vSem = nadar(false, L.x - 3, L.z);
ok(vSem > 2, `bot sem pack no lago: ${vSem.toFixed(2)} m/s (igual antes)`);
