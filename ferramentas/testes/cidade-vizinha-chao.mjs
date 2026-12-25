// Nenhuma cidade mexe no chão de outra (André 2026-12-23: "algum bot criou uma vila próxima a minha, achei ótima a
// distância, o problema é que o auto plan do terreno dele deformou toda minha vila"). O platô de cada cidade é nivelado
// com uma rampa em volta de até TERRAPLENO.wMax m; a rampa da cidade vizinha entrava no platô da outra. Agora a rampa
// para na metade do vão até a vizinha (shared/terrapleno.js rampaAteVizinhas, shared/base.js refazerChaoBases) e o
// platô de uma cidade que veio antes na conta nunca muda (aplainar antes; o app faz igual: base_cla.gd _aplainar).
// Uso: node ferramentas/testes/cidade-vizinha-chao.mjs
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { motivoBase } from '../../shared/base.js';
import { alturaMontanha } from '../../shared/relevo.js';
import { TERRAPLENO, aplainar, rampaAteVizinhas } from '../../shared/terrapleno.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const g = s.adicionarJogador('G', 'Gabi', undefined, { conta: 9 }); g.criando = false; g.ciente = true; g.prog.nivel = 40;
s.cla('G', { acao: 'fundar', nome: 'Plano' });
// Costa de Vael, longe da Mandíbula (base.js bossPerto), num lugar em que a vizinha do lado também é lugar de cidade (sem
// estrada nem água no meio dela)
const DV = 2 * TERRAPLENO.meio + 20;
let p = null;
for (let x = 1500; x <= 2100 && !p; x += 20) for (let z = -400; z <= 100 && !p; z += 20) if (!motivoBase(x, z, 'chama') && !motivoBase(x + DV, z, 'chama')) p = { x, z };
s.cla('G', { acao: 'base', x: p.x, z: p.z });
const B = s.baseDe(g), C = s.chaoBases[B.k];
ok(C?.y != null, 'a cidade do jogador fica nivelada');
const M = C.m, pts = [];
for (let dx = 4 - M; dx <= M - 4; dx += 4) for (let dz = 4 - M; dz <= M - 4; dz += 4) pts.push([p.x + dx, p.z + dz]); // a terra da cidade (M - 3); na beira a altura já mistura a casa de fora
const antes = pts.map(([x, z]) => alturaMontanha(x, z));
// uma cidade de clã bot nasce do lado (vão de 20 m entre os platôs), com o platô bem mais alto: antes a rampa dela
// (até 90 m) subia o chão da cidade do jogador
const vx = p.x + M + TERRAPLENO.meio + 20;
s.basesCla.nVizinha = { k: 'nVizinha', n: 'Vizinha', raca: 'chama', x: vx, z: p.z, nv: 1, c: Date.now() + 1000 }; // chegou depois
s.chaoBases.nVizinha = { k: 'nVizinha', x: vx, z: p.z, m: TERRAPLENO.meio, y: C.y + 12, wp: TERRAPLENO.wMax, wmax: TERRAPLENO.wMax, estrada: [] };
s.refazerChaoBases();
const V = s.chaoBases.nVizinha;
ok(s.chaoBases[B.k].wmax <= 10.01, `a rampa do jogador (que já estava) para na metade do vão (${s.chaoBases[B.k].wmax} m de 20)`);
ok(V.wmax === V.wp, `a da vizinha (que chegou depois) fica inteira e vai até o platô do jogador (${V.wmax} m)`);
let mx = 0; pts.forEach(([x, z], i) => { mx = Math.max(mx, Math.abs(alturaMontanha(x, z) - antes[i])); });
ok(mx < 0.01, `o platô da cidade do jogador não mudou com a vizinha (maior diferença ${mx.toFixed(3)} m)`);
// a vizinha chegou depois: perto da cidade do jogador o chão dela desce até a altura dele (André 2026-12-24: "elas têm que
// se equilibrar"), sem degrau (perto de estrada ela também desce até o chão de antes: estrada-intocavel.mjs); do lado de
// lá, longe do jogador e de estrada/água, segue plana
const { distEstrada, fatorEstrada } = await import('../../shared/terrapleno.js'), { alturaOrigGrade } = await import('../../shared/relevo.js');
const GG = gradeDoMundo(), DD = distEstrada(GG);
const longe = (x, z) => { const i = Math.floor((x - GG.x0) / GG.passo), j = Math.floor((z - GG.z0) / GG.passo); for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) { const k = (j + b) * GG.nx + i + a; if (fatorEstrada(GG, DD[k], V.y - alturaOrigGrade(k)) < 1) return false; } return true; };
let vmx = 0, n = 0; for (let dx = 5; dx <= 30; dx += 5) for (let dz = -30; dz <= 30; dz += 5) if (longe(vx + dx, p.z + dz)) { n++; vmx = Math.max(vmx, Math.abs(alturaMontanha(vx + dx, p.z + dz) - V.y)); }
ok(vmx < 0.6, `a vizinha segue nivelada do lado de lá (desvio ${vmx.toFixed(2)} m em ${n} pontos longe de estrada e água)`);
let deg = 0; for (let x = p.x + M - 4; x < vx + 30; x += 2) deg = Math.max(deg, Math.abs(alturaMontanha(x + 2, p.z) - alturaMontanha(x, p.z)) / 2);
console.log('  maior inclinação entre as duas:', deg.toFixed(2));
// o miolo das duas fica plano (André 2026-12-24, miolo-plano.mjs), então 12 m de diferença descem no vão de 20 m: 60% em linha
// reta e um pouco mais na grade de 4 m
ok(deg <= 0.8, `sem paredão entre as duas cidades (inclinação máx. ${(deg * 100).toFixed(0)}%)`);
ok(s.dadosBase(B).chao.wmax === s.chaoBases[B.k].wmax, 'o app recebe a rampa encurtada');
// a vizinha sai: a rampa do jogador volta ao tamanho de antes
delete s.basesCla.nVizinha; s.refazerChaoBases();
ok(s.chaoBases[B.k].wmax === s.chaoBases[B.k].wp, 'sem vizinha a rampa volta ao tamanho de antes');

// platôs que se encostam: o que veio antes na conta não muda
{
  const G = gradeDoMundo(), ed = new Map();
  aplainar(G, ed, p.x, p.z, 5, 0, 33);
  const k0 = new Map(ed);
  aplainar(G, ed, p.x + 40, p.z, 9, 0, 33, [[p.x, p.z, 33, 5]]);
  ok([...k0].every(([k, v]) => ed.get(k) === v), 'o platô de outra cidade fica como está mesmo encostado');
}
ok(rampaAteVizinhas({ k: 'a', x: 0, z: 0, m: 33 }, [{ k: 'b', x: 200, z: 0, m: 33 }]) === 67, 'vão de 134 m: rampa de até 67 m');

// o app faz a mesma conta
const gd = fs.readFileSync(new URL('../../godot-prototipo/base_cla.gd', import.meta.url), 'utf8');
ok(/func _aplainar\([^\n]*antes: Array/.test(gd) && /_aplainar\([^\n]*feitos\)/.test(gd), 'o app pula o platô das cidades de antes (base_cla.gd)');
s.basesCla = {}; s.refazerBases();
