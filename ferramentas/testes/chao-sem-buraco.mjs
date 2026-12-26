// O chão do app não tem buraco nem areia de praia longe do mar (André 2026-12-26, fazenda da Clareira: "terreno arenoso
// esquisito... falhas na textura, buracos invisíveis"). Lê os arquivos que o app lê (godot-prototipo/dados/mundo_grade.json
// e relevo/mundo_mascara.png) e repete a conta do desenho:
// - onde os 4 cantos do quadrado da grade são 0, o chão do mundo (mundo_terreno.gd _arrays_perto) não desenha: ali a
//   máscara B tem que deixar o chão plano (chao.gdshader) aparecer inteiro, dentro da caixa dele (main.gd montar_chao);
// - nas fazendas de plantio o chão baixo longe do mar é grama (máscara A), e na beira do mar a areia continua.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { FAZENDAS_PLANTIO, MAPA_CLAREIRA } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const G = new URL('../../godot-prototipo/', import.meta.url);
const g = JSON.parse(fs.readFileSync(new URL('dados/mundo_grade.json', G))), { nx, nz, h, passo } = g;
const buf = fs.readFileSync(new URL('relevo/mundo_mascara.png', G)), W = buf.readUInt32BE(16), H = buf.readUInt32BE(20), partes = [];
for (let o = 8; o < buf.length;) { const n = buf.readUInt32BE(o); if (buf.toString('latin1', o + 4, o + 8) === 'IDAT') partes.push(buf.subarray(o + 8, o + 8 + n)); o += 12 + n; }
const px = zlib.inflateSync(Buffer.concat(partes)), L = W * 4 + 1;
// a mesma conta de terreno.gd area_mascara (o meio do pixel é um ponto do mundo) e a leitura bilinear da placa
const esc = Math.round((nx - 1) * passo / (W - 1));
ok(/roundf\(lx \/ maxf\(1\.0, largura_px - 1\)\)/.test(fs.readFileSync(new URL('terreno.gd', G), 'utf8')), 'o app acha o tamanho do pixel pela largura da máscara');
const le = (x, z, c) => {
  const u = (x - g.x0) / esc, v = (z - g.z0) / esc, i = Math.max(0, Math.min(W - 2, Math.floor(u))), j = Math.max(0, Math.min(H - 2, Math.floor(v))), a = u - i, b = v - j;
  const p = (ii, jj) => px[jj * L + 1 + ii * 4 + c] / 255;
  return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b;
};
const cx = [Infinity, Infinity, -Infinity, -Infinity];
for (const a of MAPA_CLAREIRA.areas) { const r = Math.max(a.r || 0, a.rx || 0, a.rz || 0) * 1.2 + 40; cx[0] = Math.min(cx[0], a.x - r); cx[1] = Math.min(cx[1], a.z - r); cx[2] = Math.max(cx[2], a.x + r); cx[3] = Math.max(cx[3], a.z + r); }
let planos = 0, buraco = 0, fora = 0, onde = '';
for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
  const k = j * nx + i; if (h[k] !== 0 || h[k + 1] !== 0 || h[k + nx] !== 0 || h[k + nx + 1] !== 0) continue;
  planos++; const x = g.x0 + i * passo, z = g.z0 + j * passo;
  if (x < cx[0] || z < cx[1] || x + passo > cx[2] || z + passo > cx[3]) fora++;
  for (let a = 0.25; a < passo; a += 0.5) for (let b = 0.25; b < passo; b += 0.5) if (le(x + a, z + b, 2) < 0.5) { buraco++; onde ||= `${x},${z}`; }
}
ok(planos > 2000, `o mapa de hoje tem ${planos} quadrados planos`);
ok(buraco === 0, `nenhum buraco no chão (${buraco * 0.25} m²${onde ? ', o primeiro em ' + onde : ''})`);
ok(fora === 0, `nenhum quadrado plano fora da caixa do chão plano (${fora})`);
// areia: o chão entre 0 e 1,3 m só é praia com o mar perto
const alt = (x, z) => h[Math.round((z - g.z0) / passo) * nx + Math.round((x - g.x0) / passo)] / 10;
const marPerto = (x, z, r) => { for (let a = -r; a <= r; a += 4) for (let b = -r; b <= r; b += 4) if (Math.hypot(a, b) <= r && alt(x + a, z + b) < -0.05) return true; return false; };
let grama = 0, areia = 0, praia = 0, semPraia = 0;
for (const f of FAZENDAS_PLANTIO) for (let x = f.x - 130; x <= f.x + 130; x += 4) for (let z = f.z - 130; z <= f.z + 130; z += 4) { // a fazenda (90 m) e a costa ao lado
  const y = alt(x, z); if (y <= 0 || y > 1.3) continue;
  if (!marPerto(x, z, 32)) { if (le(x, z, 3) < 0.6) grama++; else areia++; } else if (marPerto(x, z, 8)) { if (le(x, z, 3) > 0.9) praia++; else semPraia++; }
}
ok(grama > 50 && areia === 0, `fazendas: chão baixo longe do mar é grama (${grama} pontos, ${areia} de areia)`);
ok(praia > 20 && semPraia === 0, `costa ao lado das fazendas: a beira do mar continua praia (${praia} pontos, ${semPraia} sem)`);
let zeroA = 0; for (let k = 0; k < W * H; k++) if (px[((k / W) | 0) * L + 1 + (k % W) * 4 + 3] < 128) zeroA++;
ok(zeroA === 0, 'a máscara nunca fica transparente (o importador mexeria na cor)');
