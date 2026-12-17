// Atracar (André 2026-12-07): no leme perto do lugar do cais aparece o botão Atracar e o navio desliza até lá (o app,
// andar.gd _atracar_auto); largar o leme perto também desliza em vez de pular; invocar o navio em cima do cais já põe ele
// atracado. 07/12 (ATRACA.ponta): um lugar só, de lado na ponta do píer, em T; serve pra entrar e sair. Uso: node ferramentas/testes/atracar-botao.mjs
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, VEICULOS, ATRACA, atracadouro } from '../../shared/index.js';
import { centroNavio } from '../../shared/transporte.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
s.passo(0.05);
const ev = [], orig = s.evento.bind(s); s.evento = (e) => { ev.push(e); orig(e); };
const C = MAPA_CLAREIRA.cais.find((c) => c.id === 'cais_porto_vael'), dx = Math.sin(C.ry), dz = Math.cos(C.ry);
const P = (u, v) => ({ x: C.x + dx * u + dz * v, z: C.z + dz * u - dx * v });
const L = VEICULOS.navio.leme;
const pilotar = (u, v, ry) => { const q = P(u, v); Object.assign(j, { veiculo: 'navio', x: q.x + Math.sin(ry) * L, z: q.z + Math.cos(ry) * L, ry, y: 0, criando: false, morto: false }); };
j.prog.navio = { porao: [], chao: null, vida: VEICULOS.navio.vida, quebrado: false };
const foto = () => s.fotoCarga().veic.find((e) => e[0] === 'n' && e[1] === 'andre');

// 07/12 (ATRACA.ponta) um lugar só, de lado na ponta do píer. 16/12 (André: "com 50 pessoas no servidor o cais vai dar
// problema"), cais em T aprovado às 22:29: 5 dentes; o navio para de lado na ponta de cada um, paralelo à costa, e chega e
// sai de proa. Cada vaga tem dois lugares (proa para um lado ou para o outro): os dois contam como a mesma vaga.
const doC = s.atracas().filter((a) => a.cais === C.id);
const vaga = (n, lado) => doC.find((a) => a.n === n && a.lado === lado);
const V2 = vaga(2, 1), V2b = vaga(2, -1);
ok(doC.length === 10 && new Set(doC.map((a) => a.n)).size === 5 && V2 && V2b, '5 vagas por cais (cada uma com as duas proas)');
// navio no mar de fora dos dentes, com o meio em (u, v) e rumo ao longo da costa (lado 1: +v; -1: -v)
const noMar = (u, v, lado) => { const q = P(u, v), ry = C.ry + lado * Math.PI / 2; Object.assign(j, { veiculo: 'navio', x: q.x + Math.sin(ry) * L, z: q.z + Math.cos(ry) * L, ry, y: 0, criando: false, morto: false }); };
// 1. longe: sem botão; chegando pelo mar: a vaga à frente, com a proa do jeito que ele vem; em cima do T: sem botão
pilotar(-6, 55, C.ry); ok(!s.atracaBotao(j) && foto()[10] === 0, 'longe do cais: sem botão');
noMar(35, -36, 1); ok(s.atracaBotao(j) === V2 && foto()[10] === 1, 'vindo pelo mar rumo +v: botão Atracar na vaga 2, proa no rumo dele');
noMar(35, -16, -1); ok(s.atracaBotao(j) === V2b, 'vindo rumo -v: a mesma vaga 2 com a proa pro outro lado');
noMar(14, -26, 1); ok(!s.atracaBotao(j), 'em cima da barra do T: sem botão');
// 2. tocou: o servidor manda o leme na vaga, com proa: 1 (o app planeja a curva de proa, andar.gd _plano_atracar)
noMar(35, -36, 1); ev.length = 0;
const antes = { x: j.x, z: j.z };
s.veiculo('andre', { acao: 'atracar' });
const at = ev.find((e) => e.acao === 'atracar'), A = V2;
ok(at && Math.abs(at.x - (A.x + Math.sin(A.ry) * L)) < 0.02 && Math.abs(at.z - (A.z + Math.cos(A.ry) * L)) < 0.02 && at.ry === A.ry, 'manda o leme na vaga com o rumo dela (paralelo à costa)');
ok(at && at.proa === 1, 'chega de proa (sem ré nem deslize de lado)');
ok(j.veiculo === 'navio' && j.x === antes.x && j.z === antes.z && !j.prog.navio.chao, 'o herói segue no leme e o navio não pulou');
ok(at.vel < VEICULOS.navio.vel, 'mais lento que o navio (o servidor aceita a posição)');
// 3. largar o leme perto da vaga: manda manobrar (não pula); na vaga (ja = 1): amarra ali
const c0 = centroNavio({ x: at.x, z: at.z, ry: at.ry });
Object.assign(j, { x: at.x - Math.sin(A.ry) * 6, z: at.z - Math.cos(A.ry) * 6, ry: A.ry }); ev.length = 0; s.veiculo('andre', { acao: 'largar_leme', suave: 1 });
ok(j.veiculo === 'navio' && ev.some((e) => e.acao === 'atracar'), 'largar o leme perto: manda manobrar em vez de pular');
Object.assign(j, { x: at.x, z: at.z, ry: at.ry }); // o app levou o navio até lá
s.veiculo('andre', { acao: 'largar_leme', ja: 1 });
ok(!j.veiculo && j.prog.navio.chao && Math.abs(j.prog.navio.chao.x - A.x) < 0.02 && s.atracado(j.prog.navio.chao)?.n === 2, 'na vaga: larga o leme e fica atracado');
ok(Math.hypot(c0.x - A.x, c0.z - A.z) < 0.05, 'o meio do navio bate com o lugar (sem salto no fim)');
j.prog.navio.chao = null; noMar(60, -26, 1); s.veiculo('andre', { acao: 'largar_leme' });
ok(!j.veiculo && j.prog.navio.chao && !s.atracado(j.prog.navio.chao), 'longe da vaga: largar o leme ancora ali, como antes');
// 4. cada lugar: paralelo à costa, o casco fora do tablado, prancha na ponta do dente, longe das outras vagas
for (const B of s.atracas()) {
  const fr = { x: Math.sin(B.ry), z: Math.cos(B.ry) }, Cb = MAPA_CLAREIRA.cais.find((k) => k.id === B.cais);
  const paralelo = Math.abs(fr.x * Math.sin(Cb.ry) + fr.z * Math.cos(Cb.ry)) < 0.01;
  const outras = s.atracas().filter((o) => o.n !== B.n && o.cais === B.cais).every((o) => Math.hypot(o.x - B.x, o.z - B.z) > 14); // ~10 m de água entre um navio e outro
  ok(paralelo && !s.cascoNoCais(B.x, B.z, B.ry) && s.caisEm(B.pe.x, B.pe.z) && outras, `${B.cais} vaga ${B.n} (${B.lado > 0 ? '+' : '-'}): paralela à costa, casco fora do tablado, prancha no dente, longe das outras`);
}
// invocar em cima do cais: a vaga livre mais perto do herói
j.prog.navio.chao = null; j.veiculo = null;
Object.assign(j, { x: V2.pe.x, z: V2.pe.z, ry: C.ry + 2.5, y: C.y1 });
j.prog.mochila[0] = { k: 'navio', n: 1 };
s.veiculo('andre', { acao: 'colocar', k: 'navio' });
ok(s.atracado(j.prog.navio.chao)?.n === 2, 'invocado em cima do dente 2: na vaga dele');
// outro navio na vaga 2: a vaga 2 não serve, mas as outras sim; com as 5 cheias, nada
const o = s.adicionarJogador('outro', 'Outro', 'ruiva', { conta: 8 }); s.passo(0.05);
o.prog.navio = { porao: [], chao: { x: V2b.x, z: V2b.z, ry: V2b.ry }, vida: VEICULOS.navio.vida, quebrado: false };
j.prog.navio.chao = null;
const lv = s.atracaInvocar(j); ok(lv && lv.n !== 2 && lv.cais === C.id, `vaga 2 ocupada: invoca na vaga ${lv?.n}`);
j.veiculo = 'navio'; noMar(35, -36, 1); ok(s.atracaBotao(j)?.n !== 2, 'vaga 2 ocupada (pela outra proa): o botão não leva pra ela');
j.veiculo = null; Object.assign(j, { x: V2.pe.x, z: V2.pe.z });
const donos = [];
for (const B of doC.filter((a) => a.n !== 2 && a.lado === 1)) { const k = s.adicionarJogador('o' + B.n, 'O' + B.n, 'ruiva', { conta: 20 + B.n }); k.prog.navio = { porao: [], chao: { x: B.x, z: B.z, ry: B.ry }, vida: VEICULOS.navio.vida, quebrado: false }; donos.push(k); }
ok(!s.atracaInvocar(j), 'as 5 vagas cheias: não invoca em cima de ninguém');

// 5. o app tem o botão e o deslize
const gd = (f) => fs.readFileSync(new URL('../../godot-prototipo/' + f, import.meta.url), 'utf8');
ok(/_botao\("atracar"/.test(gd('transporte.gd')) && /"atracar":/.test(gd('transporte.gd')) && /func _atracar_auto/.test(gd('andar.gd')) && /qual == "atracar"/.test(gd('main.gd')), 'app: botão Atracar, evento e deslize');
ok(fs.existsSync(new URL('../../godot-prototipo/icones/atracar.svg', import.meta.url)), 'ícone do botão');
ok(ATRACA.botao > ATRACA.raio, 'o botão aparece antes do raio antigo do encaixe');
