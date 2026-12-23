// Bot que desce do barquinho na margem (André 2026-12-03: "Bento Lobo tá preso dentro da terra, chegou de barco e entrou
// dentro do terreno e não sai"; ele estava caçando almas). 1) a linha reta até o alvo é toda terra mas a estrada cruzava o
// mar: antes ficava parado para sempre ("bloqueio: mar"), agora vai reto e chega. 2) barquinho com terra embaixo: guarda o
// barquinho e fica em pé no chão, nunca afundado no barranco. Uso: node ferramentas/testes/bot-margem.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { fundoAgua } from '../../shared/transporte.js';
import { terraId } from '../../shared/rota.js';
import { contar } from '../../shared/progresso.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 }); a.criando = false; a.ciente = true;
const x = s.amigosIa.find((y) => y.AMIGA.terreno) || s.amigosIa[0];
x.amigaEntrar('A', false); const j = x.amiga;
// 1) de Vael (perto do Cais) de barquinho até um ponto da ilha do meio cuja estrada cruza o mar
const cais = { x: 1290, z: 85 }; // mapa novo (2026-12-23): o Cais de Vael
let ini = null;
for (let r = 30; r < 60 && !ini; r += 2) for (let i = 0; i < 24 && !ini; i++) { const an = i / 24 * Math.PI * 2, px = cais.x + Math.sin(an) * r, pz = cais.z + Math.cos(an) * r; if (terraId(px, pz) > 0 && fundoAgua(px, pz) <= 0.05) ini = { x: px, z: pz }; }
const T = { x: 1520, z: 252 }; // a Ilha do Meio
ok(terraId(T.x, T.z) > 0 && terraId(T.x, T.z) !== terraId(ini.x, ini.z), 'alvo em outra terra');
j.prog.mochila[j.prog.mochila.indexOf(null)] = { k: 'barquinho', n: 1 }; j.prog.montarias = ['lobo'];
Object.assign(j, { x: ini.x, z: ini.z, y: s.terreno.altura(ini.x, ini.z), time: null });
const cab = x.cabecaAmiga;
x.cabecaAmiga = function (dt) { this.irLongeAmiga(j, T.x, T.z, dt); };
let chegou = null, remou = false, pior = 0;
for (let i = 0; i < 300 / 0.05 && chegou == null; i++) {
  s.passo(0.05); if (j.veiculo === 'barquinho') remou = true;
  if (fundoAgua(j.x, j.z) <= 0.05) pior = Math.max(pior, s.terreno.altura(j.x, j.z, j.y + 3) - j.y);
  if (Math.hypot(j.x - T.x, j.z - T.z) < 3) chegou = i * 0.05;
}
ok(remou && chegou != null, `foi de barquinho, desceu na margem e chegou (${chegou?.toFixed(0)} s)`);
ok(pior < 0.3, `em terra nunca abaixo do chão (pior ${pior.toFixed(2)} m)`);
// 2) barquinho encalhado na margem (água rasa, menos que o fundo do barquinho): sai do barco e fica no chão em 3 s
x.cabecaAmiga = function () { j.entrada = { mx: 0, mz: 0, correr: false }; };
const n0 = contar(j.prog.mochila, 'barquinho');
let P = null; // um ponto da margem da ilha (chão logo acima da água)
for (let x0 = 1395; x0 < 1470 && !P; x0 += 0.5) for (const z0 of [240, 252, 265, 290]) if (!P && terraId(x0, z0) > 0 && fundoAgua(x0, z0) <= 0.05 && s.terreno.altura(x0, z0) > 0.05 && s.terreno.altura(x0, z0) < 0.6) P = { x: x0, z: z0 }; Object.assign(j, { x: P.x, z: P.z, y: -0.13, veiculo: 'barquinho' }); ok(fundoAgua(P.x, P.z) <= 0.05 && s.terreno.altura(P.x, P.z) > 0, `ponto na margem, em terra (chão ${s.terreno.altura(P.x, P.z).toFixed(2)})`); j.prog.mochila[j.prog.mochila.findIndex((o) => o?.k === 'barquinho')] = null;
for (let i = 0; i < 4 / 0.05; i++) s.passo(0.05);
const ch = s.terreno.altura(j.x, j.z, j.y + 3); 
ok(!j.veiculo && Math.abs(j.y - ch) < 0.05, `barquinho em terra: guardou e ficou em pé no chão (y ${j.y.toFixed(2)}, chão ${ch.toFixed(2)})`);
ok(contar(j.prog.mochila, 'barquinho') === n0 || j.prog.barcoFora, 'o barquinho voltou para a mochila');
x.cabecaAmiga = cab;

// 3) André 2026-12-03 ("pra ir pra ilha só de barco, e pro outro continente também ele tá indo andando?"): o "vai reto"
// só vale na MESMA terra. Para outra terra (ilha/continente) nunca sai só [alvo] a pé: é barquinho ou nado, como antes.
{
  const longe = x.nadoRumoAmiga(ini, T);
  ok(!(longe && longe.length === 1), `outra terra: nunca vai só a pé (${longe ? longe.length + ' pontos' : 'sem rota a pé'})`);
  let A = null, B = null;
  for (let k = 0; k < 400 && !B; k++) { const px = ini.x + Math.sin(k) * (3 + k % 20), pz = ini.z + Math.cos(k * 1.3) * (3 + k % 20); if (terraId(px, pz) === terraId(ini.x, ini.z) && fundoAgua(px, pz) <= 0.05) { if (!A) A = { x: px, z: pz }; else if (Math.hypot(px - A.x, pz - A.z) > 4) B = { x: px, z: pz }; } }
  const n = 12; let seco = !!B; for (let i = 0; seco && i <= n; i++) { const px = A.x + (B.x - A.x) * i / n, pz = A.z + (B.z - A.z) * i / n; if (terraId(px, pz) !== terraId(A.x, A.z) || fundoAgua(px, pz) > 0.5) seco = false; }
  if (seco) { const r = x.nadoRumoAmiga(A, B); ok(r && r.length >= 1, 'mesma terra, linha seca: segue a pé'); }
}
