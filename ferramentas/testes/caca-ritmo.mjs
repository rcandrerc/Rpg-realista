// Campos de caça (André 2026-11-29): ritmo igual para todos (10 s / 5 s com menos da metade) e monstros espalhados
import { Simulacao, MAPA_CLAREIRA, CACA_RITMO } from '../../shared/index.js';
const s = new Simulacao(MAPA_CLAREIRA);
let falhas = 0;
const ok = (c, t) => { console.log((c ? 'ok ' : 'FALHOU ') + t); if (!c) falhas++; };
ok(s.cacas.every((c) => c.boss || (c.def.rapido === CACA_RITMO.rapido && c.def.normal === CACA_RITMO.normal)), `todos os campos e covis: ${CACA_RITMO.normal} s / ${CACA_RITMO.rapido} s`);
let soma = 0, n = 0, perto = 0;
for (const c of s.cacas) {
  if (c.boss || c.def.tunel) continue;
  const v = c.vagas.filter((vg) => vg.e && vg.g === 0).map((vg) => vg.e.casa || vg.e); // só o grupo 1: os grupos ficam afastados de propósito
  for (let i = 0; i < v.length; i++) { let m = Infinity; for (let k = 0; k < v.length; k++) if (k !== i) m = Math.min(m, Math.hypot(v[i].x - v[k].x, v[i].z - v[k].z)); if (m < Infinity) { soma += m; n++; if (m < 2.5) perto++; } }
}
console.log(`distância média ao vizinho mais perto: ${(soma / n).toFixed(2)} m, ${perto} de ${n} a menos de 2,5 m`);
ok(soma / n >= 1.5, 'nascem espalhados dentro do grupo (média >= 1,5 m do vizinho)');
// André 2026-12-20: 3 grupos de 11 por campo a céu aberto (gruta e boss ficam como eram), cada um com o seu centro
for (const c of s.cacas) {
  if (c.boss) continue;
  const d = c.def; ok(d.tunel ? !d.grupos : d.grupos === 3 && d.tipos.length === d.n * 3 && d.centros.length === 3 && Math.hypot(d.centros[0][0] - d.centros[1][0], d.centros[0][1] - d.centros[1][1]) >= d.r * 0.6, `${d.id}: ${d.tunel ? 'gruta com 1 grupo' : '3 grupos afastados'}`);
}
// mata um do campo cheio: o próximo só nasce depois de 10 s
const c = s.cacas.find((c) => !c.boss && !c.def.tunel), ci = s.cacas.indexOf(c);
const vg = c.vagas.find((v) => v.e); s.inimigos.splice(s.inimigos.indexOf(vg.e), 1); vg.e = null;
c.nxg[vg.g] = s.tempo + CACA_RITMO.normal;
for (let t = 0; t < 9; t += 0.05) { s.tempo += 0.05; s.passoCacas(0.05); }
ok(!vg.e && c.vagas.filter((v) => !v.e).length === 1, 'antes de 10 s não nasce');
for (let t = 0; t < 1.5; t += 0.05) { s.tempo += 0.05; s.passoCacas(0.05); }
ok(c.vagas.every((v) => v.e), 'depois de 10 s nasce');
if (falhas) process.exit(1);
