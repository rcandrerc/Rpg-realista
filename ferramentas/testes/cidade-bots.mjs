// A cidade do clã bot (André 2026-12-17/18): quando a cidade parou na Aldeia por estar na zona segura (com os prédios que a
// próxima Era pede prontos), o líder bot muda para a zona de risco (fora de veio), levando tudo.
// Uso: node ferramentas/testes/cidade-bots.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CIDADE, CLA } from '../../shared/index.js';
import { zonaCidade, prediosDaEra } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const bases = CLAS_NPC.map((C) => ({ C, B: s.baseDoClaNpc(C), E: s.clasNpc[C.id] })).filter((o) => o.B && o.E);
ok(bases.length >= 2, `clãs bot com base (${bases.length})`);
const seg = bases.find((o) => zonaCidade(o.B.x, o.B.z) === 'segura'); let risco = bases.find((o) => zonaCidade(o.B.x, o.B.z) !== 'segura');
// mapa novo (2026-12-23): todos os clãs bot nascem na zona segura (as duas vilas na ponta do oeste); um vai para a Costa de Vael
if (!risco && seg) { risco = bases.find((o) => o !== seg); if (risco) Object.assign(risco.B, { x: 1000, z: -150 }); }
ok(seg && risco, `um na zona segura (${seg?.C.id} ${seg?.B.x},${seg?.B.z}) e um fora (${risco?.C.id})`);
for (const o of [seg, risco]) { o.E.nv = 2; o.B.nv = 2; const Cd = s.cidadeDe(o.B); delete Cd.gov; Cd.pr = [...prediosDaEra(2), ...Array(CIDADE.eras[2].subir.casas).fill('casa')].map((t, i) => ({ t, lx: -40 + i * 9, lz: 40, r: 0 })); } // os prédios da Vila prontos
const antes = { x: seg.B.x, z: seg.B.z }, lotesAntes = [...s.lotes.values()].filter((L) => L.def.baseK === seg.B.k).map((L) => [L.def.x0 - seg.B.x, L.def.z0 - seg.B.z]);
const xr = risco.B.x, zr = risco.B.z;
s.passoCidadesNpc();
ok(zonaCidade(seg.B.x, seg.B.z) !== 'segura', `a cidade da zona segura mudou para a zona de risco (${antes.x},${antes.z} -> ${seg.B.x},${seg.B.z}, ${zonaCidade(seg.B.x, seg.B.z)})`);
ok(!MAPA_CLAREIRA.veios.some((v) => Math.abs(v.x - seg.B.x) < CLA.base.pegada && Math.abs(v.z - seg.B.z) < CLA.base.pegada), 'não caiu em cima de veio');
ok(seg.B.mudou === 1 && seg.B.cidade.pr.length === prediosDaEra(2).length + CIDADE.eras[2].subir.casas, 'levou os prédios (a 1ª mudança é grátis)');
const lotesDepois = [...s.lotes.values()].filter((L) => L.def.baseK === seg.B.k).map((L) => [L.def.x0 - seg.B.x, L.def.z0 - seg.B.z]);
ok(JSON.stringify(lotesDepois) === JSON.stringify(lotesAntes), `os lotes foram junto (${lotesDepois.length})`);
ok(risco.B.x === xr && risco.B.z === zr, 'a cidade que já está no risco fica onde está');
ok(!s.faltaEraCidade(seg.B) || !/zona segura/.test(s.faltaEraCidade(seg.B)), 'depois de mudar, a zona segura não segura mais a Era');
// de novo no mesmo dia: nada muda
const x1 = seg.B.x; s.passoCidadesNpc(); ok(seg.B.x === x1 && seg.B.mudou === 1, 'não muda de novo');
