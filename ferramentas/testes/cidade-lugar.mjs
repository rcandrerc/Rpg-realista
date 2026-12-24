// Onde uma cidade cabe (André 2026-12-24): "5 metros de uma cidade pra outra", "2 metros" de estrada, campo, minério e o
// resto, "dentro da água não pode colocar nem nada", cidade de 45 m no fim e, no PVE, só a terra da Aldeia (38 m). O que já
// existe fica onde está, mesmo além dos 45 m.
// Uso: node ferramentas/testes/cidade-lugar.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { CIDADE, CLA, TOTENS } from '../../shared/dados.js';
import { motivoBase, acharLugarBase, raioReserva, distCidades, aguaNoRet } from '../../shared/base.js';
import { motivoPredio, raioUsado, raioCidade, zonaCidade } from '../../shared/cidade.js';
import { gradeDoMundo } from '../../shared/relevo.js';
import { terraEm, ESTRADAS_MUNDO, RIOS_MUNDO } from '../../shared/mundo.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const FIM = CIDADE.raio[CIDADE.raio.length - 1], ALDEIA = CIDADE.raio[CIDADE.seguraAteEra];
ok(FIM === 45 && ALDEIA === 38 && CLA.base.entre === 5 && CLA.base.livre === 2, `raio final ${FIM} m, no PVE ${ALDEIA} m, ${CLA.base.entre} m entre cidades, ${CLA.base.livre} m do resto`);
ok(CLA.base.distMin === 2 * ALDEIA + CLA.base.entre, `a menor distância entre centros é a do PVE (${CLA.base.distMin} m)`);

// uma amostra de lugares livres nas duas zonas
const G = gradeDoMundo(), livres = { segura: [], risco: [] };
for (let x = G.x0 + 50; x < G.x0 + G.nx * G.passo; x += 48) for (let z = G.z0 + 50; z < G.z0 + G.nz * G.passo; z += 48) {
  if (terraEm(G, x, z) && !motivoBase(x, z, null)) livres[zonaCidade(x, z) === 'segura' ? 'segura' : 'risco'].push([x, z]);
}
ok(livres.segura.length > 20 && livres.risco.length > 100, `lugares livres na amostra: ${livres.segura.length} no PVE, ${livres.risco.length} no PVP`);
const seg = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
const linha = (x, z, l) => { let m = Infinity; for (let i = 1; i < (l || []).length; i++) m = Math.min(m, seg(x, z, l[i - 1], l[i])); return m; };
let molhado = 0, pista = 0, totem = 0, raio = 0;
for (const [zona, L] of Object.entries(livres)) for (const [x, z] of L) {
  const R = raioReserva(x, z); if (R !== (zona === 'segura' ? ALDEIA : FIM)) raio++;
  for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * Math.PI; if (!terraEm(G, x + Math.cos(a) * R, z + Math.sin(a) * R)) { molhado++; break; } }
  if (RIOS_MUNDO.some((r) => linha(x, z, r.curva || r.pontos) < R + 2)) molhado++;
  if (ESTRADAS_MUNDO.some((e) => linha(x, z, e.curva || e.pontos) < R + 2)) pista++;
  if (TOTENS.lista.some((t) => Math.hypot(t.x - x, t.z - z) < R + 2)) totem++;
}
ok(!raio, 'cada zona guarda o raio dela');
ok(!molhado && !pista && !totem, `nenhum lugar livre com água (${molhado}), estrada (${pista}) ou totem (${totem}) a menos de 2 m da terra`);

// 5 m entre as terras: um metro a menos não pode, a distância certa pode
for (const [zona, L] of Object.entries(livres)) {
  const [x, z] = L[0], outra = (d) => [{ k: 'o', n: 'Vizinha', x: x + d, z, nv: 1 }];
  let d = 0; for (d = 60; d < 200 && /Muito perto da base/.test(motivoBase(x, z, null, outra(d))); d++);
  ok(d === distCidades(x, z, outra(d)[0]), `${zona}: a vizinha cabe a partir de ${d} m entre os centros`);
}

// nada dentro da água, nem o prédio; o que está além do raio fica
const j = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }); j.criando = false; j.ciente = true; j.prog.ouro = 90000; j.prog.nivel = 60;
const p = acharLugarBase(1700, -150, 'chama', Object.values(s.basesCla)); j.x = p.x; j.z = p.z;
s.cla('A', { acao: 'fundar', nome: 'Ana' }); s.cla('A', { acao: 'base' });
const B = s.baseDe(j), C = s.cidadeDe(B); B.nv = 5; delete C.gov;
ok(raioCidade(B) === FIM, `a Capital tem ${FIM} m`);
C.pr.push({ t: 'casa', lx: 55, lz: 0, r: 0 }); s.refazerBases();
ok(C.pr.some((q) => q.t === 'casa' && q.lx === 55) && s.basesDesenho[B.k].pecas.some((q) => Math.abs(q.x - B.x - 55) < 0.01), 'a casa que já estava a 55 m do centro continua lá');
ok(raioUsado(B) >= 55 && distCidades(B.x + 300, B.z, B) >= 55 + FIM + 5, `e a vizinha nova respeita a casa (terra usada: ${raioUsado(B)} m)`);
ok(/Fora da terra/.test(motivoPredio(B, 'casa', 55, 15)), 'casa nova além do raio não pode');
const rio = RIOS_MUNDO[0].curva || RIOS_MUNDO[0].pontos, m = rio[rio.length >> 1];
ok(aguaNoRet({ x0: m[0] - 1, z0: m[1] - 1, x1: m[0] + 1, z1: m[1] + 1 }), 'o leito do rio conta como água');
const F = { ...B, x: m[0] - 20, z: m[1] };
ok(/água/.test(motivoPredio(F, 'casa', 20, 0)), 'prédio dentro do rio não pode');
process.exit();
