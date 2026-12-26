// Grupos espalhados dos campos de caça (André 2026-12-23: "puxar um grupo dali, outro dali, juntar tudo e mandar o meteoro";
// "devia nascer sempre"): os 3 grupos de cada campo a céu aberto ficam afastados, o bicho de campo enxerga a GRUPOS_CACA.ve m
// e nasce mesmo com jogador em cima do grupo.
import { Simulacao, MAPA_CLAREIRA, GRUPOS_CACA, naAreaSegura } from '../../shared/index.js';
const s = new Simulacao(MAPA_CLAREIRA);
let falhas = 0;
const ok = (c, t) => { console.log((c ? 'ok ' : 'FALHOU ') + t); if (!c) falhas++; };
const abertos = s.cacas.filter((c) => !c.boss && !c.def.tunel).map((c) => c.def);
const esp = abertos.filter((d) => d.espalhado);
ok(esp.length >= abertos.length - 3, `campos espalhados: ${esp.length} de ${abertos.length}`);
let pior = Infinity;
for (const d of esp) for (let i = 0; i < 3; i++) for (let k = i + 1; k < 3; k++) pior = Math.min(pior, Math.hypot(d.centros[i][0] - d.centros[k][0], d.centros[i][1] - d.centros[k][1]));
ok(pior >= GRUPOS_CACA.minimo - 0.5, `grupos de um campo a ${pior.toFixed(1)} m ou mais um do outro (mínimo ${GRUPOS_CACA.minimo})`);
// grupos de campos diferentes não se enxergam
let entre = Infinity;
for (const a of esp) for (const b of esp) if (a !== b) for (const p of a.centros) for (const q of b.centros) entre = Math.min(entre, Math.hypot(p[0] - q[0], p[1] - q[1]));
ok(entre >= 2 * GRUPOS_CACA.rg + GRUPOS_CACA.ve - 0.5, `grupos de campos vizinhos a ${entre.toFixed(1)} m ou mais`);
ok(esp.every((d) => d.centros.every(([x, z]) => !naAreaSegura(x, z))), 'nenhum grupo em totem ou área segura');
// todos os bichos nascem no seu grupo
let fora = 0;
for (const c of s.cacas) if (c.def.espalhado) for (const vg of c.vagas) if (vg.e) { const [x, z] = c.def.centros[vg.g]; if (Math.hypot(vg.e.x - x, vg.e.z - z) > c.def.rg + 0.01) fora++; }
ok(fora === 0, 'cada bicho nasce dentro do seu grupo');
// nasce sempre: jogador parado no meio do grupo vazio não segura o respawn
const c = s.cacas.find((k) => k.def.espalhado && k.def.nivel <= 5), d = c.def;
const id = 'teste'; s.adicionarJogador(id, 'Teste'); const j = s.jogadores.get(id);
[j.x, j.z] = d.centros[1];
for (const vg of c.vagas.filter((v) => v.g === 1)) { s.inimigos.splice(s.inimigos.indexOf(vg.e), 1); vg.e = null; }
c.nxg[1] = 0;
for (let t = 0; t < 12; t += 0.05) { s.tempo += 0.05; s.passoCacas(0.05); }
ok(c.vagas.filter((v) => v.g === 1 && v.e).length >= 2, `com jogador em cima, o grupo volta a nascer (${c.vagas.filter((v) => v.g === 1 && v.e).length} em 12 s)`);
// enxerga a 9 m: herói a 11 m de um bicho de campo não puxa; a 8 m puxa
const e = c.vagas.find((v) => v.g === 0 && v.e).e;
s.inimigos.length && (j.x = e.x + 11, j.z = e.z);
const longe = s.maisPerto(e, GRUPOS_CACA.ve); ok(!longe || longe.id !== id, 'a 11 m o bicho não vê o herói');
j.x = e.x + 8; ok(s.maisPerto(e, GRUPOS_CACA.ve)?.id === id, 'a 8 m vê');
// persegue longe (André 2026-12-25): depois de ver ou apanhar, só larga com o herói a mais de GRUPOS_CACA.solta m
j.entrandoAte = 0; const passo = (n = 1) => { for (let i = 0; i < n; i++) { s.tempo += 0.05; e.trava = 0; s.passoInimigo(e, 0.05); } };
// para o lado em que o bicho tem 4 m livres (26/12): ele nasce em lugar sorteado e às vezes uma árvore ou pedra ficava bem no
// meio da reta até o herói; ele parava nela (andou 1,8 m em vez de 3,6) e o teste falhava sem erro nenhum na perseguição
let ux = 1, uz = 0;
for (let k = 0; k < 16; k++) {
  const a = k * Math.PI / 8, y = e.y; ux = Math.cos(a); uz = Math.sin(a); e.x = e.casa.x; e.z = e.casa.z;
  for (let i = 0; i < 25; i++) s.mover(e, ux * 0.18, uz * 0.18);
  const livre = Math.hypot(e.x - e.casa.x, e.z - e.casa.z) > 4.4; e.x = e.casa.x; e.z = e.casa.z; e.y = y;
  if (livre) break;
}
const andou = () => Math.hypot(e.x - e.casa.x, e.z - e.casa.z);
const por = (m) => { e.x = e.casa.x; e.z = e.casa.z; j.x = e.x + ux * m; j.z = e.z + uz * m; j.y = e.y; };
e.agro = null; por(8); passo(); por(30); passo(20);
ok(e.agro === id && andou() > 2, `viu a 8 m e segue com o herói a 30 m (andou ${andou().toFixed(1)} m em 1 s)`);
por(GRUPOS_CACA.solta + 2); passo(); ok(!e.agro, `larga com o herói a mais de ${GRUPOS_CACA.solta} m`);
por(20); passo(); ok(!e.agro, 'depois de largar, a 20 m não volta a ver');
s.ferir(e, 1, j); passo(); ok(e.agro === id, 'apanhou a 20 m: vai atrás');
e.x = e.casa.x + GRUPOS_CACA.coleira + 1; j.x = e.x + 5; s.tempo += 6; passo(); ok(!e.agro && e.voltando, `a mais de ${GRUPOS_CACA.coleira} m de casa e sem apanhar, desiste e volta`);
const x1 = e.x; passo(20); ok(x1 - e.x > 2, 'volta correndo');
s.ferir(e, 1, j); passo(); ok(e.agro === id && !e.voltando, 'apanhou voltando: briga de novo');
if (falhas) process.exit(1);
