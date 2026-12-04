// Golpe de espada no ar (sem inimigo no alcance) não conta uso da skill (André 2026-12-04: não subir skill batendo no vento).
// node ferramentas/testes/espada-no-ar-sem-uso.mjs
import { Simulacao, MAPA_CLAREIRA, HABS } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('T', 'Teo');
j.criando = false; j.morto = false; j.prog.nivel = 60; s.aplicarStatus(j, true); s.passo(0.05);
for (const x of s.inimigos) { x.x += 800; x.z += 800; }
const hid = 'espada_basico';
j.prog.habs[hid] = { nv: 1, uso: 0 };
for (let k = 0; k < 5; k++) { j.trava = 0; j.cds = {}; s.usarHabQ('T', hid); }
ok((j.prog.habs[hid].uso || 0) === 0 && j.prog.habs[hid].nv === 1, 'espada no ar: uso continua 0');
const e = s.inimigos[0]; e.x = j.x + 1.2; e.z = j.z; e.y = j.y; e.vida = e.vidaMax = 99999; e.morto = false; e.parado = 1e9;
j.trava = 0; j.cds = {}; s.usarHabQ('T', hid);
ok(j.prog.habs[hid].uso === 1, 'espada com inimigo no alcance: uso sobe');
// no ar: nem sai (sem recarga gasta, aviso igual ao do mago)
e.x += 800; j.trava = 0; j.cds = {}; s.eventos.length = 0; s.usarHabQ('T', hid);
ok(!(j.cds[hid] > s.tempo) && s.eventos.some((v) => v.t === 'aviso' && /inimigo/.test(v.texto)), 'espada no ar: não sai, sem recarga, "Nenhum inimigo por perto"');
// todas as skills de espada (inclui Giro e Pisão) não saem sem inimigo no alcance
for (const k of Object.keys(HABS).filter((q) => HABS[q].arvore === 'espada')) {
  j.prog.nivel = 60; j.prog.habs[k] ||= { nv: 1, uso: 0 };
  for (const b of Object.keys(j.prog.barras)) if (!j.prog.barras[b].includes(k) && b === 'espada') j.prog.barras[b][0] = k;
  j.trava = 0; j.cds = {}; s.usarHabQ('T', k);
  ok(!(j.cds[k] > s.tempo), `${k} no ar: não sai`);
}
