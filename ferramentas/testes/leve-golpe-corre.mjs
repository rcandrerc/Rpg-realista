// Jogo leve: o ataque de espada com o alvo longe (até 12 m) corre até ele e bate, como o jogo (main.gd basico_espada, h.pend).
// Uso: node ferramentas/testes/leve-golpe-corre.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.leve = true; a.prog.nivel = 20; a.modo = 'Espada';
const e = s.inimigos.find((o) => o.nome === 'Puglin' && !o.treino);
for (const o of s.inimigos) if (o !== e) { o.morto = true; }
e.ia = null; const ex = e.x, ez = e.z;
a.x = e.x - 8; a.z = e.z; a.y = s.terreno.altura(a.x, a.z, 5);
const v0 = e.vida;
s.leveMirar('A', e.id); s.leveHab('A', 'espada_basico');
ok(a.leveRota?.alvo === e.id && a.leveRota.bater === 'espada_basico', 'alvo a 8 m: corre até ele');
s.leveHab('A', 'espada_basico'); ok(a.leveRota?.alvo === e.id, 'segurando o botão não corta a corrida');
let bateu = false; for (let i = 0; i < 80 && !bateu; i++) { s.passo(1 / 20); e.x = ex; e.z = ez; bateu = e.vida < v0; }
ok(bateu, `chegou e bateu (vida ${Math.round(v0)} → ${Math.round(e.vida)}, a ${Math.hypot(e.x - a.x, e.z - a.z).toFixed(1)} m)`);
a.x = e.x - 20; a.leveRota = null; s.leveHab('A', 'espada_basico'); ok(!a.leveRota, 'longe demais (20 m): não corre');
