// André 2026-11-30: (1) criar pack com outro nas costas: o carrinho tem que estar a até 8 m do mercador e o herói anda
// até ele durante a barrinha, põe o pack e volta (nada teleporta das costas); (2) pegar o leme do mercante sem desmontar
// o carrinho: ele fica no cais, até com packs.
// Uso: node ferramentas/testes/pack-carrinho-ida.mjs
import { Simulacao, MAPA_CLAREIRA, LAGOS } from '../../shared/index.js';
import { PACK_REGRAS } from '../../shared/dados.js';
import { noLago } from '../../shared/relevo.js';
import { carrinhoNovo } from '../../shared/transporte.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('P', 'Pia');
j.criando = false; j.morto = false;
const avisos = () => s.eventos.filter((e) => e.t === 'aviso' && e.para === 'P').map((e) => e.texto);
const dar = (k, n) => { const i = j.prog.mochila.indexOf(null); j.prog.mochila[i] = { k, n }; };
const joca = MAPA_CLAREIRA.npcs.find((n) => n.id === 'm_lenha');
const ir = (x, z) => { j.x = x; j.z = z; j.y = 0; };
const lenha = () => j.prog.mochila.filter(Boolean).reduce((a, o) => a + (o.k === 'lenha' ? o.n : 0), 0);
const pk0 = () => ({ k: 'pedra', ox: 0, oz: 0, mo: 'm_pedra' });
dar('lenha', 200);
j.prog.carrinho = carrinhoNovo(); j.prog.carrinho.lv = 2;
ir(joca.x + 1, joca.z);

// carrinho longe (12 m do mercador): não faz
j.prog.pack = pk0(); j.prog.carrinho.chao = { x: joca.x + 12, z: joca.z, ry: 0 };
s.eventos = []; s.pack('P', { acao: 'fazer', npc: 'm_lenha' });
ok(!j.fabrica && avisos().some((t) => /a até 8 m do mercador/.test(t)), 'carrinho a 12 m do mercador: não faz (' + avisos().join(' | ') + ')');

// carrinho a 8 m (ele do outro lado do mercador): abre a barrinha com a ida, mais longa que a de sempre
ir(joca.x - 1, joca.z); j.prog.carrinho.chao = { x: joca.x + 8, z: joca.z, ry: 0 };
s.eventos = []; s.pack('P', { acao: 'fazer', npc: 'm_lenha' });
const ev = s.eventos.find((e) => e.t === 'fabricando' && e.k === 'pack');
ok(j.fabrica?.ida && ev?.ida && Math.hypot(ev.ida.x - (joca.x + 8), ev.ida.z - joca.z) <= PACK_REGRAS.carrinho.encosta + 0.1, 'barrinha manda o ponto do lado do carrinho pro app andar');
ok(ev.dur > 5, `barrinha dura a ida e a volta (${ev.dur.toFixed(1)} s)`);
// a barrinha acaba sem ele ter ido: o servidor espera, nada vai sozinho pro carrinho
const l0 = lenha();
s.tempo = j.fabrica.fim + 0.01; s.passoFabrica(j);
ok(j.fabrica && j.prog.pack?.k === 'pedra' && !j.prog.carrinho.packs.length && lenha() === l0, 'barrinha cheia sem ele ir: espera, sem teleportar nem gastar');
// anda até o carrinho, põe, volta
ir(ev.ida.x, ev.ida.z); s.pack('P', { acao: 'por_carrinho' });
ok(!j.prog.pack && j.prog.carrinho.packs.length === 1, 'do lado do carrinho: pôs o pack das costas');
s.tempo += 0.3; s.passoFabrica(j);
ok(j.fabrica && !j.prog.pack, 'ainda longe do mercador: espera ele voltar');
ir(ev.ida.vx, ev.ida.vz); s.tempo = j.fabrica.fim + 0.01; s.passoFabrica(j);
ok(!j.fabrica && j.prog.pack?.k === 'lenha' && lenha() < l0, 'voltou: o pack novo sai nas costas');

// não voltou a tempo: para sem gastar
j.prog.pack = pk0(); j.prog.carrinho.packs = [];
s.pack('P', { acao: 'fazer', npc: 'm_lenha' });
const l1 = lenha();
for (let t = 0; t < 200 && j.fabrica; t++) { s.tempo = j.fabrica.fim + 0.01; s.passoFabrica(j); }
ok(!j.fabrica && j.prog.pack?.k === 'pedra' && lenha() === l1 && !j.prog.carrinho.packs.length, 'não foi ao carrinho: a barrinha para sem gastar e sem teleportar');

// sem pack nas costas: como sempre (carrinho não importa)
j.prog.pack = null; j.prog.carrinho.chao = { x: joca.x + 30, z: joca.z, ry: 0 };
s.eventos = []; s.pack('P', { acao: 'fazer', npc: 'm_lenha' });
ok(j.fabrica && !j.fabrica.ida, 'sem pack nas costas: barrinha normal');
s.tempo = j.fabrica.fim + 0.01; s.passoFabrica(j);
ok(j.prog.pack?.k === 'lenha', 'pack nas costas');

// navio: pegar o leme sem desmontar o carrinho (fica no cais, com packs)
const L = LAGOS.find((l) => l.id === 'lago_grande');
const fundo = (x, z) => noLago(x, z)?.fundo || 0;
let bx = L.x, bz = L.z; while (fundo(bx, bz) > 2) bz -= 0.5;
let tz = bz; while (fundo(bx, tz) > 0.05) tz -= 0.5;
j.prog.pack = null; j.prog.nivel = 60; dar('navio', 1);
ir(bx, bz - 1);
s.veiculo('P', { acao: 'colocar', k: 'navio', x: bx, z: bz, ry: 0 });
ok(j.prog.navio?.chao, 'navio na água');
j.prog.carrinho.chao = { x: bx, z: tz - 4, ry: 0 }; j.prog.carrinho.packs = [pk0(), pk0()];
s.eventos = []; s.veiculo('P', { acao: 'subir', k: 'navio' });
ok(j.veiculo === 'navio', 'pegou o leme com o carrinho cheio ali perto (' + avisos().join(' | ') + ')');
ok(j.prog.carrinho.chao && j.prog.carrinho.packs.length === 2, 'o carrinho ficou no cais com os 2 packs');
s.veiculo('P', { acao: 'largar_leme' });
ok(!j.veiculo && j.prog.carrinho.chao, 'largou o leme: o carrinho continua no cais');

// modo leve: o servidor anda o herói até o carrinho, põe e volta (no jogo quem anda é o app)
{ j.prog.navio.chao = null; j.veiculo = null; j.leve = true; j.prog.pack = pk0(); j.prog.carrinho.packs = [];
  ir(joca.x - 1, joca.z); j.prog.carrinho.chao = { x: joca.x + 7, z: joca.z + 1, ry: 0 };
  s.eventos = []; s.pack('P', { acao: 'fazer', npc: 'm_lenha' });
  ok(j.fabrica?.ida && j.leveRota, 'modo leve: começou a andar até o carrinho (' + avisos().join(' | ') + ')');
  let maxD = 0;
  for (let t = 0; t < 900 && j.fabrica; t++) { s.passo(0.05); maxD = Math.max(maxD, Math.hypot(j.x - joca.x, j.z - joca.z)); }
  ok(!j.fabrica && j.prog.pack?.k === 'lenha' && j.prog.carrinho.packs.length === 1 && maxD > 3, `modo leve: foi (${maxD.toFixed(1)} m), pôs a pedra no carrinho e voltou com o pack novo`); }
