// Nenhuma cidade mexe no chão de outra (André 2026-12-23: "algum bot criou uma vila próxima a minha, achei ótima a
// distância, o problema é que o auto plan do terreno dele deformou toda minha vila"). O platô de cada cidade é nivelado
// com uma rampa em volta de até TERRAPLENO.wMax m; a rampa da cidade vizinha entrava no platô da outra. Agora a rampa
// para na metade do vão até a vizinha (shared/terrapleno.js rampaAteVizinhas, shared/base.js refazerChaoBases) e o
// platô de uma cidade que veio antes na conta nunca muda (aplainar antes; o app faz igual: base_cla.gd _aplainar).
// Uso: node ferramentas/testes/cidade-vizinha-chao.mjs
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { alturaMontanha } from '../../shared/relevo.js';
import { TERRAPLENO, aplainar, rampaAteVizinhas } from '../../shared/terrapleno.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const g = s.adicionarJogador('G', 'Gabi', undefined, { conta: 9 }); g.criando = false; g.ciente = true; g.prog.nivel = 40;
s.cla('G', { acao: 'fundar', nome: 'Plano' });
const p = acharLugarBase(1700, -150, 'chama', []); // mapa novo (2026-12-23): Costa de Vael (24/12: longe da Mandíbula, base.js bossPerto)
s.cla('G', { acao: 'base', x: p.x, z: p.z });
const B = s.baseDe(g), C = s.chaoBases[B.k];
ok(C?.y != null, 'a cidade do jogador fica nivelada');
const M = C.m, pts = [];
for (let dx = -M; dx <= M; dx += 4) for (let dz = -M; dz <= M; dz += 4) pts.push([p.x + dx, p.z + dz]);
const antes = pts.map(([x, z]) => alturaMontanha(x, z));
// uma cidade de clã bot nasce do lado (vão de 20 m entre os platôs), com o platô bem mais alto: antes a rampa dela
// (até 90 m) subia o chão da cidade do jogador
const vx = p.x + M + TERRAPLENO.meio + 20;
s.basesCla.nVizinha = { k: 'nVizinha', n: 'Vizinha', raca: 'chama', x: vx, z: p.z, nv: 1 };
s.chaoBases.nVizinha = { k: 'nVizinha', x: vx, z: p.z, m: TERRAPLENO.meio, y: C.y + 12, wp: TERRAPLENO.wMax, wmax: TERRAPLENO.wMax, estrada: [] };
s.refazerChaoBases();
const V = s.chaoBases.nVizinha;
ok(V.wmax <= 10.01, `a rampa da vizinha para na metade do vão (${V.wmax} m de 20)`);
ok(s.chaoBases[B.k].wmax <= 10.01, `e a do jogador também (${s.chaoBases[B.k].wmax} m)`);
let mx = 0; pts.forEach(([x, z], i) => { mx = Math.max(mx, Math.abs(alturaMontanha(x, z) - antes[i])); });
ok(mx < 0.01, `o platô da cidade do jogador não mudou com a vizinha (maior diferença ${mx.toFixed(3)} m)`);
let vmx = 0; for (let dx = -30; dx <= 30; dx += 5) for (let dz = -30; dz <= 30; dz += 5) vmx = Math.max(vmx, Math.abs(alturaMontanha(vx + dx, p.z + dz) - V.y));
ok(vmx < 0.6, `a vizinha segue nivelada no platô dela (desvio ${vmx.toFixed(2)} m)`);
ok(s.dadosBase(B).chao.wmax === s.chaoBases[B.k].wmax, 'o app recebe a rampa encurtada');
// a vizinha sai: a rampa do jogador volta ao tamanho de antes
delete s.basesCla.nVizinha; s.refazerChaoBases();
ok(s.chaoBases[B.k].wmax === s.chaoBases[B.k].wp, 'sem vizinha a rampa volta ao tamanho de antes');

// platôs que se encostam: o que veio antes na conta não muda
{
  const G = gradeDoMundo(), ed = new Map();
  aplainar(G, ed, p.x, p.z, 5, 0, 33);
  const k0 = [...ed.keys()];
  aplainar(G, ed, p.x + 40, p.z, 9, 0, 33, [[p.x, p.z, 33]]);
  ok(k0.every((k) => ed.get(k) === 5), 'o platô de outra cidade fica como está mesmo encostado');
}
ok(rampaAteVizinhas({ k: 'a', x: 0, z: 0, m: 33 }, [{ k: 'b', x: 200, z: 0, m: 33 }]) === 67, 'vão de 134 m: rampa de até 67 m');

// o app faz a mesma conta
const gd = fs.readFileSync(new URL('../../godot-prototipo/base_cla.gd', import.meta.url), 'utf8');
ok(/func _aplainar\([^\n]*antes: Array/.test(gd) && /_aplainar\([^\n]*feitos\)/.test(gd), 'o app pula o platô das cidades de antes (base_cla.gd)');
s.basesCla = {}; s.refazerBases();
