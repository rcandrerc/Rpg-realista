// Escolta do Dário no mar (André 2026-12-01: "quando eu chamar ele, chamar os recrutas dele"): o recruta do clã bot
// que protege o líder, do outro lado do mar sem barquinho nem madeira, ganha o barquinho do clã e rema até ele.
// Uso: node ferramentas/testes/escolta-barco.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { AGUA } from '../../shared/relevo.js';
import { terraId } from '../../shared/rota.js';
import { fundoAgua } from '../../shared/transporte.js';
import './_relogio-fixo.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const A = s.adicionarJogador('A', 'Yukmei', undefined, { conta: 501 }); A.criando = false; A.ciente = true;
for (const ctx of s.amigosIa) ctx.amigaEntrar?.('A', false);
const b = s.amigosIa.find((x) => x.AMIGA.id === 'dario').amiga;
const por = (o, x, z) => { o.x = x; o.z = z; o.y = fundoAgua(x, z) > 0.05 ? AGUA.nivel : s.terreno.altura(x, z); o.vy = 0; o.chao = true; o.montado = null; o.veiculo = null; o.bordo = null; };

// 3) a escolta do Dário (recruta do clã dele protegendo o líder) do outro lado do mar, sem barquinho e sem madeira:
// o clã manda o barquinho e ele rema até o Dário (André 2026-12-01: "quando eu chamar ele, chamar os recrutas dele")
if (!s.clasNpc) s.carregarClasNpc(null);
const C = CLAS_NPC.find((K) => K.id === 'chama'), E = s.clasNpc.chama;
const m = sortearRecruta(Math.random, CLA.tiers[0], 10, Date.now()); E.m.push(m); s.criarRecrutaNpc(C, m, true);
m.fn = { k: 'proteger', p: 'lider' };
const rx = s.amigosIa.find((x) => x.AMIGA.id === m.id), r = rx.amiga;
ok(!!r, 'recruta do clã do Dário no mundo');
r.ia.funcao = m.fn;
por(b, 1520, 252); por(A, 1521, 252); // mapa novo (2026-12-23): Ilha do Meio e o Cais de Vael
por(r, 1290, 80);
r.prog.mochila = r.prog.mochila.map((o) => (o && ['barquinho', 'lenha', 'couro'].includes(o.k) ? null : o));
const dr = () => Math.hypot(r.x - b.x, r.z - b.z), dr0 = dr();
let remouR = false, nadouR = 0;
for (let i = 0; i < 20 * 400 && !remouR; i++) { s.passo(0.05); if (r.veiculo === 'barquinho') remouR = true; else if (terraId(r.x, r.z) === 0 && fundoAgua(r.x, r.z) > 1.5) nadouR++; }
ok(remouR, `escolta pegou barquinho e remou (de ${dr0.toFixed(0)} m para ${dr().toFixed(0)} m, ${(nadouR / 20).toFixed(0)} s nadando)`);
for (let i = 0; i < 20 * 300 && r.veiculo; i++) { s.passo(0.05); if (!r.veiculo && terraId(r.x, r.z) === 0 && fundoAgua(r.x, r.z) > 1.5) nadouR++; }
ok(nadouR < 20 * 5, `escolta não atravessou o mar nadando (${(nadouR / 20).toFixed(0)} s na água funda fora do barco)`);
