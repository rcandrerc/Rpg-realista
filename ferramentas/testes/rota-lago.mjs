// A rota dos bots não passa por dentro de lago fundo (2026-12-01: a Estrada do Porto, e_sul, atravessa o Lago Grande;
// a caravana do clã bot parava o carrinho na margem e empacava na rota Seu Joca > Dona Marta).
// Uso: node ferramentas/testes/rota-lago.mjs
import { MAPA_CLAREIRA } from '../../shared/index.js';
import { planejarRota } from '../../shared/rota.js';
import { lugarDoVeiculo } from '../../shared/transporte.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const fora = (r) => { let q = null, n = 0; for (const p of r.pontos || []) { if (q) { const d = Math.hypot(p.x - q.x, p.z - q.z), k = Math.ceil(d / 1); for (let s = 1; s <= k; s++) if (!lugarDoVeiculo('carrinho', q.x + (p.x - q.x) * s / k, q.z + (p.z - q.z) * s / k)) n++; } q = p; } return n; };
const r = planejarRota(MAPA_CLAREIRA, { x: 15, z: 0 }, { x: 87.57, z: 438.83 });
ok(!r.bloqueio && fora({ pontos: [{ x: 15, z: 0 }, ...r.pontos] }) === 0, `Seu Joca > Dona Marta sem entrar no Lago Grande (${r.metros | 0} m)`);
const r2 = planejarRota(MAPA_CLAREIRA, { x: 87.57, z: 438.83 }, { x: 15, z: 0 });
ok(!r2.bloqueio && fora({ pontos: [{ x: 87.57, z: 438.83 }, ...r2.pontos] }) === 0, 'e a volta também');
