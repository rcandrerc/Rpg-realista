// Servidor parando 1,5 a 3 s de 6 em 6 horas (André 2026-12-22: "lag spikes, monstros teleportando"): a cidade bot na
// zona segura procura lugar na zona de risco (shared/cidade.js passoCidadesNpc -> acharLugarBase, 900 m em volta). Confere:
// (1) a busca com a conta barata (zona, veio) antes dá o MESMO lugar da conta de antes, em vários pontos e nas duas raças,
//     e é bem mais rápida;
// (2) não achou: a busca seguinte com o mesmo lugar e as mesmas cidades em volta não roda de novo; mudou algo, roda.
// Uso: node ferramentas/testes/cidade-risco-rapido.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE, CLA } from '../../shared/index.js';
import { acharLugarBase, motivoBase } from '../../shared/base.js';
import { zonaCidade, prediosDaEra } from '../../shared/cidade.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const semVeio = (x, z, r = CLA.base.pegada) => !(MAPA_CLAREIRA.veios || []).some((v) => Math.abs(v.x - x) < r && Math.abs(v.z - z) < r);
const fora = (x, z) => zonaCidade(x, z) !== 'segura' && semVeio(x, z);
function antigo(x0, z0, raca, outras, ate, ok) { // a conta de antes (motivoBase primeiro)
  for (let r = 60; r <= ate; r += 10) { const n = Math.max(8, Math.round(2 * Math.PI * r / 14));
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, x = Math.round(x0 + Math.cos(a) * r), z = Math.round(z0 + Math.sin(a) * r);
      if (!motivoBase(x, z, raca, outras) && (!ok || ok(x, z))) return { x, z }; } }
  return null;
}
// (1)
const pts = []; for (let x = -1500; x <= 1500; x += 150) for (let z = -1500; z <= 1500; z += 150) if (zonaCidade(x, z) === 'segura') pts.push([x, z]);
const outras = [{ x: pts[0][0] + 120, z: pts[0][1] }, { x: pts[1][0], z: pts[1][1] - 130 }];
let iguais = 0, ta = 0, tn = 0, nulos = 0;
for (const [x, z] of pts.slice(0, 8)) for (const raca of ['chama', 'geada']) {
  let t = performance.now(); const a = antigo(x, z, raca, outras, 900, fora); ta += performance.now() - t;
  t = performance.now(); const b = acharLugarBase(x, z, raca, outras, 900, fora); tn += performance.now() - t;
  if (JSON.stringify(a) === JSON.stringify(b)) iguais++; if (!a) nulos++;
}
ok(iguais === 16, `mesmo lugar da conta de antes em ${iguais} de 16 buscas (${nulos} sem lugar)`);
ok(tn < ta / 3, `mais rápida: ${Math.round(ta)} ms -> ${Math.round(tn)} ms`);
ok(JSON.stringify(acharLugarBase(pts[2][0], pts[2][1], 'chama', [])) === JSON.stringify(antigo(pts[2][0], pts[2][1], 'chama', [], 700, null)), 'sem filtro (o jogador escolhendo): a mesma conta');
// (2) a cidade bot da zona segura que não acha lugar
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const seg = CLAS_NPC.map((C) => ({ C, B: s.baseDoClaNpc(C), E: s.clasNpc[C.id] })).find((o) => o.B && o.E && zonaCidade(o.B.x, o.B.z) === 'segura');
ok(!!seg, `clã bot na zona segura (${seg?.C.id})`);
seg.E.nv = 2; seg.B.nv = 2; const Cd = s.cidadeDe(seg.B); delete Cd.gov;
Cd.pr = [...prediosDaEra(2), ...Array(CIDADE.eras[2].subir.casas).fill('casa')].map((t, i) => ({ t, lx: -40 + i * 9, lz: 40, r: 0 }));
const raio = CLA.base.distMin; // nenhum lugar: cidades de mentira em volta de tudo (só para o teste)
const x0 = seg.B.x, z0 = seg.B.z, falsas = {};
for (let dx = -1700; dx <= 1700; dx += raio * 0.9) for (let dz = -1700; dz <= 1700; dz += raio * 0.9) if (Math.hypot(dx, dz) > 50) { const k = `f${Object.keys(falsas).length}`; falsas[k] = { k, x: x0 + dx, z: z0 + dz }; }
Object.assign(s.basesCla, falsas);
let t = performance.now(); s.passoCidadesNpc(); const t1 = performance.now() - t;
ok(seg.B.x === x0 && seg.B.tentouRisco > Date.now(), `sem lugar: fica e tenta depois (${Math.round(t1)} ms)`);
delete seg.B.tentouRisco; t = performance.now(); s.passoCidadesNpc(); const t2 = performance.now() - t;
ok(seg.B.x === x0 && t2 < 50, `6 h depois, tudo igual: não procura de novo (${Math.round(t2)} ms)`);
const chave = s._semLugarRisco?.[seg.B.k];
for (const k of Object.keys(falsas).slice(0, 400)) delete s.basesCla[k];
delete seg.B.tentouRisco; s.passoCidadesNpc();
ok(s._semLugarRisco?.[seg.B.k] !== chave, `cidades em volta saíram: procura de novo (${seg.B.x !== x0 ? 'achou e mudou' : 'nada ainda'})`);
