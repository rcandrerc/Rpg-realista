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

// 07/12 (ATRACA.ponta) um lugar só, de lado na ponta do píer. 16/12 (ATRACA.pente, André: "com 50 pessoas no servidor
// o cais vai dar problema"; esboço aprovado): 5 vagas por cais, 4 nos braços (navio de bico para o mar aberto, entra de
// ré) e a da ponta, como antes.
const V2 = s.atracas().find((a) => a.cais === C.id && a.n === 2), V5 = s.atracas().find((a) => a.cais === C.id && a.n === 5);
ok(s.atracas().filter((a) => a.cais === C.id).length === 5 && V2 && V5, '5 vagas por cais');
const emFrente = (B, m, giro = Math.PI) => { const x = B.x + B.fora.x * m, z = B.z + B.fora.z * m; Object.assign(j, { veiculo: 'navio', x: x + Math.sin(B.ry + giro) * L, z: z + Math.cos(B.ry + giro) * L, ry: B.ry + giro, y: 0, criando: false, morto: false }); };
// 1. longe: sem botão; na frente da vaga (além das proas e dos braços): botão; dentro da fileira: sem botão
pilotar(-6, 55, C.ry); ok(!s.atracaBotao(j) && foto()[10] === 0, 'longe do cais: sem botão');
emFrente(V2, 12); ok(s.atracaBotao(j) === V2 && foto()[10] === 1, 'na frente da vaga 2, de bico pro píer: botão Atracar nela');
emFrente(V2, 2, 0); ok(s.atracaBotao(j) !== V2, 'no meio da fileira (do lado do braço): não puxa para a vaga do lado (sai antes)');
// 2. tocou: o servidor manda o lugar (leme na vaga, ponto de aproximação ATRACA.aproximaPente m na frente dela); nada pula
emFrente(V2, 12); ev.length = 0;
const antes = { x: j.x, z: j.z };
s.veiculo('andre', { acao: 'atracar' });
const at = ev.find((e) => e.acao === 'atracar'), A = V2;
ok(at && Math.abs(at.x - (A.x + Math.sin(A.ry) * L)) < 0.02 && Math.abs(at.z - (A.z + Math.cos(A.ry) * L)) < 0.02 && at.ry === A.ry, 'manda o leme na vaga com o rumo dela (bico pro mar aberto)');
const vOut = (x, z) => (x - A.x) * A.fora.x + (z - A.z) * A.fora.z;
ok(at && Math.abs(vOut(at.ax, at.az) - vOut(at.x, at.z) - ATRACA.aproximaPente) < 0.05, 'ponto de aproximação na frente da vaga: entra de ré, reto');
ok(j.veiculo === 'navio' && j.x === antes.x && j.z === antes.z && !j.prog.navio.chao, 'o herói segue no leme e o navio não pulou');
ok(at.vel < VEICULOS.navio.vel, 'deslize mais lento que o navio (o servidor aceita a posição)');
// 3. largar o leme perto da vaga: desliza (não pula); na vaga (ja = 1): amarra ali
emFrente(V2, 7); ev.length = 0; s.veiculo('andre', { acao: 'largar_leme', suave: 1 });
ok(j.veiculo === 'navio' && ev.some((e) => e.acao === 'atracar'), 'largar o leme perto: manda deslizar em vez de pular');
Object.assign(j, { x: at.x, z: at.z, ry: at.ry }); // o app levou o navio até lá
s.veiculo('andre', { acao: 'largar_leme', ja: 1 });
ok(!j.veiculo && j.prog.navio.chao && Math.abs(j.prog.navio.chao.x - A.x) < 0.02 && s.atracado(j.prog.navio.chao)?.lado === A.lado, 'na vaga: larga o leme e fica atracado (prancha do lado do braço)');
const c = centroNavio({ x: at.x, z: at.z, ry: at.ry });
ok(Math.hypot(c.x - A.x, c.z - A.z) < 0.05, 'o meio do navio bate com o lugar (sem salto no fim)');
j.prog.navio.chao = null; emFrente(V2, 30); s.veiculo('andre', { acao: 'largar_leme' });
ok(!j.veiculo && j.prog.navio.chao && !s.atracado(j.prog.navio.chao), 'longe da vaga: largar o leme ancora ali, como antes');
// 4. cada vaga: em água funda, o casco fora do tablado, de bico perpendicular ao píer, prancha no tablado, longe das outras
for (const B of s.atracas()) {
  const fr = { x: Math.sin(B.ry), z: Math.cos(B.ry) }, Cb = MAPA_CLAREIRA.cais.find((k) => k.id === B.cais);
  const perp = Math.abs(fr.x * Math.sin(Cb.ry) + fr.z * Math.cos(Cb.ry)) < 0.01;
  const outras = s.atracas().filter((o) => o !== B && o.cais === B.cais).every((o) => Math.hypot(o.x - B.x, o.z - B.z) > 2 * ATRACA.meiaBoca + 1.5);
  ok(perp && !s.cascoNoCais(B.x, B.z, B.ry) && s.caisEm(B.pe.x, B.pe.z) && outras, `${B.cais} vaga ${B.n}: perpendicular, casco fora do tablado, prancha no cais, sem encostar nas outras`);
}
// invocar em cima do cais: a vaga livre mais perto do herói
j.prog.navio.chao = null; j.veiculo = null;
Object.assign(j, { x: V2.pe.x, z: V2.pe.z, ry: C.ry + 2.5, y: C.y1 });
j.prog.mochila[0] = { k: 'navio', n: 1 };
s.veiculo('andre', { acao: 'colocar', k: 'navio' });
ok(j.prog.navio.chao && j.prog.navio.chao.x === V2.x && j.prog.navio.chao.z === V2.z && j.prog.navio.chao.ry === V2.ry, 'invocado no braço: na vaga do lado do herói');
// outro navio na vaga 2: a vaga 2 não serve, mas as outras sim; com as 5 cheias, nada
const o = s.adicionarJogador('outro', 'Outro', 'ruiva', { conta: 8 }); s.passo(0.05);
o.prog.navio = { porao: [], chao: { x: V2.x, z: V2.z, ry: V2.ry }, vida: VEICULOS.navio.vida, quebrado: false };
j.prog.navio.chao = null;
const lv = s.atracaInvocar(j); ok(lv && lv !== V2 && lv.cais === C.id, `vaga 2 ocupada: invoca na vaga ${lv?.n}`);
emFrente(V2, 12); ok(s.atracaBotao(j) !== V2, 'vaga 2 ocupada: o botão não leva pra ela');
j.veiculo = null; Object.assign(j, { x: V2.pe.x, z: V2.pe.z });
const donos = [];
for (const B of s.atracas().filter((a) => a.cais === C.id && a !== V2)) { const k = s.adicionarJogador('o' + B.n, 'O' + B.n, 'ruiva', { conta: 20 + B.n }); k.prog.navio = { porao: [], chao: { x: B.x, z: B.z, ry: B.ry }, vida: VEICULOS.navio.vida, quebrado: false }; donos.push(k); }
ok(!s.atracaInvocar(j), 'as 5 vagas cheias: não invoca em cima de ninguém');

// 5. o app tem o botão e o deslize
const gd = (f) => fs.readFileSync(new URL('../../godot-prototipo/' + f, import.meta.url), 'utf8');
ok(/_botao\("atracar"/.test(gd('transporte.gd')) && /"atracar":/.test(gd('transporte.gd')) && /func _atracar_auto/.test(gd('andar.gd')) && /qual == "atracar"/.test(gd('main.gd')), 'app: botão Atracar, evento e deslize');
ok(fs.existsSync(new URL('../../godot-prototipo/icones/atracar.svg', import.meta.url)), 'ícone do botão');
ok(ATRACA.botao > ATRACA.raio, 'o botão aparece antes do raio antigo do encaixe');
