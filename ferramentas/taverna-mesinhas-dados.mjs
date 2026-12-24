// dados das fotos das mesinhas de bar da Taverna (André 2026-12-21: "várias mesinhas pequenas de bar no lugar da mesa de
// palácio", o jantar do clã continua): o servidor de verdade, sem rede. A cidade do clã com a Taverna pronta, 7 recrutas
// sentados nos banquinhos, comida servida e o líder no banquinho dele.
// Uso: node ferramentas/taverna-mesinhas-dados.mjs /tmp/taverna.json   (depois ferramentas/taverna-mesinhas-foto.gd)
import { Simulacao, MAPA_CLAREIRA } from '../shared/index.js';
import { acharLugarBase } from '../shared/base.js';
import { motivoPredio } from '../shared/cidade.js';
import './testes/_tudo-aberto.mjs';
import fs from 'node:fs';
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Brasa' });
const c = a.prog.cla; c.nv = 5;
const r = s.mapa.npcs.find((n) => n.funcao === 'recrutador');
a.x = r.x + 1; a.z = r.z;
for (let i = 0; i < 8; i++) s.cla('A', { acao: 'recrutar', tier: 'recruta' });
const pc = acharLugarBase(-6, 1, 'chama', []);
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), C = B.cidade;
delete C.gov; C.pr = []; s.refazerBases();
let pt = null;
for (let d = 14; d <= 30 && !pt; d += 2) for (let k = 0; k < 24 && !pt; k++) {
  const lx = Math.round(Math.cos(k / 24 * 6.283) * d), lz = Math.round(Math.sin(k / 24 * 6.283) * d);
  if (!motivoPredio(B, 'taverna', lx, lz, 2)) { s.porPredio(B, { t: 'taverna', x: B.x + lx, z: B.z + lz, r: 2 }); pt = C.pr.find((q) => q.t === 'taverna'); if (pt) delete pt.obra; }
}
s.refazerBases();
const M = s.mesaBase(B), tv = { x: B.x + pt.lx, z: B.z + pt.lz, r: (pt.r | 0) * Math.PI / 2 };
s.eventos = [];
const ctxs = s.recrutasNoMundo(a);
ctxs.forEach((x, i) => { x.amiga.x = M.x + 0.5 * (i % 3); x.amiga.z = M.z + 0.3 * i; });
a.x = M.x; a.z = M.z;
const ids = ctxs.slice(0, 7).map((x) => x.AMIGA.id);
s.cla('A', { acao: 'jantar', sub: 'chamar', ids });
for (let i = 0; i < 2000 && !ids.every((id) => ctxs.find((x) => x.AMIGA.id === id).amiga.mesaSent); i++) s.passo(0.1);
a.prog.mochila.fill(null);
a.prog.mochila[0] = { k: 'peixe_assado', n: 3 }; a.prog.mochila[1] = { k: 'hidromel', n: 2 }; a.prog.mochila[2] = { k: 'carne_assada', n: 2 }; a.prog.mochila[3] = { k: 'pao_milho', n: 4 };
s.eventos = [];
for (let i = 0; i < 4; i++) s.cla('A', { acao: 'jantar', sub: 'comida', i, n: 2 });
const mesaAntes = s.eventos.filter((e) => e.t === 'jantar' && e.para === 'A').pop();
s.cla('A', { acao: 'jantar', sub: 'servir' });
s.cla('A', { acao: 'jantar', sub: 'sentar' });
const e = s.eventos; s.eventos = [];
const mesa = e.filter((o) => o.t === 'jantar' && o.para === 'A').pop();
const sentar = e.filter((o) => o.t === 'jantarSentar' && o.para === 'A').pop();
console.log('avisos', e.filter((o) => o.t === 'aviso').map((o) => o.texto));
s.enviarBases('A');
const bases = s.eventos.filter((o) => o.t === 'bases').pop();
const rec = ctxs.slice(0, 7).map((x) => ({ id: x.AMIGA.id, nome: x.amiga.nome, x: x.amiga.x, y: x.amiga.y || 0, z: x.amiga.z, ry: x.amiga.ry, anim: x.amiga.anim, visual: x.amiga.visual, aparencia: x.amiga.aparencia, roupa: x.amiga.roupa, sent: !!x.amiga.mesaSent }));
fs.writeFileSync(process.argv[2] || '/tmp/taverna.json', JSON.stringify({ bases, mesa, mesaAntes, sentar, rec, M, tv }));
console.log('mesa', M, 'taverna', tv, 'sentados', rec.map((q) => q.sent + ' ' + q.anim), 'bar', mesa?.bar, 'heroi', sentar);
