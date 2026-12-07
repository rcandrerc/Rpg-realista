// Atracar (André 2026-12-07): no leme perto do lugar do cais aparece o botão Atracar e o navio desliza até lá (o app,
// andar.gd _atracar_auto); largar o leme perto também desliza em vez de pular; invocar o navio em cima do cais já põe ele
// atracado com a proa para o mar (a saída). Uso: node ferramentas/testes/atracar-botao.mjs
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, VEICULOS, ATRACA, atracadouro } from '../../shared/index.js';
import { centroNavio } from '../../shared/transporte.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
s.passo(0.05);
const ev = [], orig = s.evento.bind(s); s.evento = (e) => { ev.push(e); orig(e); };
const C = MAPA_CLAREIRA.cais.find((c) => c.id === 'cais_porto_vael'), dx = Math.sin(C.ry), dz = Math.cos(C.ry);
const P = (u, v) => ({ x: C.x + dx * u + dz * v, z: C.z + dz * u - dx * v });
const L = VEICULOS.navio.leme, A = atracadouro(C);
const pilotar = (u, v, ry) => { const q = P(u, v); Object.assign(j, { veiculo: 'navio', x: q.x + Math.sin(ry) * L, z: q.z + Math.cos(ry) * L, ry, y: 0, criando: false, morto: false }); };
j.prog.navio = { porao: [], chao: null, vida: VEICULOS.navio.vida, quebrado: false };
const foto = () => s.fotoCarga().veic.find((e) => e[0] === 'n' && e[1] === 'andre');

// 1. longe: sem botão; perto e do lado do guindaste: botão (foto[10] = 1)
pilotar(-6, 30, C.ry); ok(!s.atracaBotao(j) && foto()[10] === 0, 'longe do cais: sem botão');
pilotar(-6, 13, C.ry + 0.45); ok(!!s.atracaBotao(j) && foto()[10] === 1, 'perto, do lado do lugar: botão Atracar');
pilotar(0, -9, C.ry); ok(!s.atracaBotao(j), 'do outro lado do cais: sem botão (dá a volta antes)');

// 2. tocou: o servidor manda o lugar (leme no lugar e no ponto de aproximação, para fora do cais); nada pula
pilotar(-6, 13, C.ry + 0.45); ev.length = 0;
const antes = { x: j.x, z: j.z };
s.veiculo('andre', { acao: 'atracar' });
const at = ev.find((e) => e.acao === 'atracar');
ok(at && Math.abs(at.x - (A.x + Math.sin(A.ry) * L)) < 0.02 && Math.abs(at.z - (A.z + Math.cos(A.ry) * L)) < 0.02 && at.ry === A.ry, 'manda o leme no lugar do cais com o rumo dele');
const vOut = (x, z) => (x - C.x) * Math.cos(C.ry) - (z - C.z) * Math.sin(C.ry);
ok(at && vOut(at.ax, at.az) > vOut(at.x, at.z) + 1, 'ponto de aproximação fica para fora do lugar (encosta de lado)');
ok(j.veiculo === 'navio' && j.x === antes.x && j.z === antes.z && !j.prog.navio.chao, 'o herói segue no leme e o navio não pulou');
ok(at.vel < VEICULOS.navio.vel, 'deslize mais lento que o navio (o servidor aceita a posição)');

// 3. largar o leme perto do lugar: desliza (não pula); no lugar (ja = 1): amarra ali
pilotar(-2, 9, C.ry + 0.3); ev.length = 0; s.veiculo('andre', { acao: 'largar_leme', suave: 1 });
ok(j.veiculo === 'navio' && ev.some((e) => e.acao === 'atracar'), 'largar o leme perto: manda deslizar em vez de pular');
Object.assign(j, { x: at.x, z: at.z, ry: at.ry }); // o app levou o navio até lá
s.veiculo('andre', { acao: 'largar_leme', ja: 1 });
ok(!j.veiculo && j.prog.navio.chao && Math.abs(j.prog.navio.chao.x - A.x) < 0.02 && s.atracado(j.prog.navio.chao)?.lado === -1, 'no lugar: larga o leme e fica atracado (prancha do lado do cais)');
const c = centroNavio({ x: at.x, z: at.z, ry: at.ry });
ok(Math.hypot(c.x - A.x, c.z - A.z) < 0.05, 'o meio do navio bate com o lugar (sem salto no fim)');
// longe de cais: largar o leme continua como antes (ancora ali)
j.prog.navio.chao = null; pilotar(-6, 40, C.ry); s.veiculo('andre', { acao: 'largar_leme' });
ok(!j.veiculo && j.prog.navio.chao && !s.atracado(j.prog.navio.chao), 'longe do cais: largar o leme ancora ali, como antes');

// 4. invocar em cima do cais: já atracado, proa para o mar
j.prog.navio.chao = null; j.veiculo = null;
const pc = P(3, 0); Object.assign(j, { x: pc.x, z: pc.z, ry: C.ry + 2.5, y: C.y1 });
j.prog.mochila[0] = { k: 'navio', n: 1 };
s.veiculo('andre', { acao: 'colocar', k: 'navio' });
ok(j.prog.navio.chao && j.prog.navio.chao.x === A.x && j.prog.navio.chao.z === A.z && j.prog.navio.chao.ry === C.ry, 'invocado no cais: no lugar, proa para a saída (rumo do cais, para o mar)');
// a proa aponta para a ponta do cais (mar): andar para a frente afasta da raiz
const fr = { x: Math.sin(j.prog.navio.chao.ry), z: Math.cos(j.prog.navio.chao.ry) };
ok(fr.x * dx + fr.z * dz > 0.99, 'proa virada para o mar');
// outro navio já amarrado no cais: não invade (como antes)
const o = s.adicionarJogador('outro', 'Outro', 'ruiva', { conta: 8 }); s.passo(0.05);
o.prog.navio = { porao: [], chao: { x: A.x, z: A.z, ry: A.ry }, vida: VEICULOS.navio.vida, quebrado: false };
j.prog.navio.chao = null;
ok(!s.atracaInvocar(j), 'lugar ocupado por outro navio: não invoca em cima dele');

// 5. o app tem o botão e o deslize
const gd = (f) => fs.readFileSync(new URL('../../godot-prototipo/' + f, import.meta.url), 'utf8');
ok(/_botao\("atracar"/.test(gd('transporte.gd')) && /"atracar":/.test(gd('transporte.gd')) && /func _atracar_auto/.test(gd('andar.gd')) && /qual == "atracar"/.test(gd('main.gd')), 'app: botão Atracar, evento e deslize');
ok(fs.existsSync(new URL('../../godot-prototipo/icones/atracar.svg', import.meta.url)), 'ícone do botão');
ok(ATRACA.botao > ATRACA.raio, 'o botão aparece antes do raio antigo do encaixe');
