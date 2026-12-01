// Jogo leve: carrinho, barquinho e navio andam com a física do jogo (andar.gd passo_veiculo, 2026-12-01): viram no giro
// de cada um, aceleram aos poucos, o barco não sai da água e o navio não entra na terra. Antes o leve virava na hora.
// Uso: node ferramentas/testes/leve-veiculos.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { fundoAgua, acharPonto } from '../../shared/transporte.js';
import { VEICULOS } from '../../shared/dados.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.leve = true; a.prog.nivel = 30; a.prog.ouro = 1e5;
const dar = (k) => { const i = a.prog.mochila.indexOf(null); a.prog.mochila[i] = { k, n: 1 }; };
const passo = (seg, joy) => { for (let t = 0; t < seg; t += 0.05) { if (joy) s.leveMover('A', joy); s.passo(0.05); } };
// carrinho: parado, aponta o joystick para trás: não vira na hora
dar('carrinho'); dar('galao');
s.veiculo('A', { acao: 'colocar', k: 'carrinho' });
a.prog.carrinho.comb = 500;
s.veiculo('A', { acao: 'subir', k: 'carrinho' });
ok(a.veiculo === 'carrinho', 'no carrinho');
const ry0 = a.ry, x0 = a.x, z0 = a.z;
passo(0.2, { mx: -Math.sin(ry0), mz: -Math.cos(ry0) });
ok(Math.abs(a.ry - ry0) < 1, `carrinho vira aos poucos (${(a.ry - ry0).toFixed(2)} rad em 0,2 s)`);
passo(3, { mx: Math.sin(a.ry), mz: Math.cos(a.ry) });
const vc = Math.hypot(a.x - x0, a.z - z0);
ok(vc > 2 && vc < VEICULOS.carrinho.vel * 3.4, `carrinho anda no ritmo dele (${vc.toFixed(1)} m em ~3 s)`);
ok(a.prog.carrinho.comb < 500, 'gastou combustível');
const c0 = a.prog.carrinho.comb; a.prog.carrinho.comb = 0; const x1 = a.x;
passo(1, { mx: Math.sin(a.ry), mz: Math.cos(a.ry) });
passo(1.5, { mx: Math.sin(a.ry), mz: Math.cos(a.ry) });
ok(Math.abs(a.x - x1) < 3, 'sem combustível para');
a.prog.carrinho.comb = c0;
s.leveMover('A', { mx: 0, mz: 0 }); s.veiculo('A', { acao: 'descer' }); s.veiculo('A', { acao: 'recolher' });
// barquinho: na beira, rema; só sai com as pás na água e não sai do lago
const beira = [{ x: 130.9, z: -17.2 }, { x: 0, z: 180 }].find((q) => fundoAgua(q.x, q.z) < 0.02 && acharPonto({ ...q, ry: 0 }, (p, q2) => fundoAgua(p, q2) >= VEICULOS.barquinho.fundo + 0.3, 4)); // a beira do lago grande a leste da vila
ok(beira, `beira de água funda (${beira && beira.x.toFixed(0)},${beira && beira.z.toFixed(0)})`);
a.x = beira.x; a.z = beira.z; a.y = s.terreno.altura(a.x, a.z); a.leveVc = null;
dar('barquinho'); s.veiculo('A', { acao: 'colocar', k: 'barquinho' });
ok(a.veiculo === 'barquinho', 'no barquinho');
let agua = null, fm = 0; for (let r = 6; r < 40; r += 2) for (let i = 0; i < 36; i++) { const an = i * Math.PI / 18, x = a.x + Math.sin(an) * r, z = a.z + Math.cos(an) * r, f = fundoAgua(x, z); if (f > fm) { fm = f; agua = { x, z }; } } // o lugar mais fundo por perto
const dir = () => { const dx = agua.x - a.x, dz = agua.z - a.z, d = Math.hypot(dx, dz) || 1; return { mx: dx / d, mz: dz / d }; };
const b0 = { x: a.x, z: a.z }; passo(4, null); s.leveMover('A', dir());
for (let t = 0; t < 6; t += 0.05) { s.leveMover('A', dir()); s.passo(0.05); }
const vb = Math.hypot(a.x - b0.x, a.z - b0.z);
ok(vb > 1 && vb < VEICULOS.barquinho.vel * 6.2, `barquinho rema devagar (${vb.toFixed(1)} m em 6 s, máx ${VEICULOS.barquinho.vel} m/s)`);
ok(fundoAgua(a.x, a.z) >= VEICULOS.barquinho.fundo * 0.5, 'continua na água');
s.leveMover('A', { mx: 0, mz: 0 }); const v1 = a.leveVc?.v || 0; passo(0.5, null);
ok(v1 > 0 && (a.leveVc?.v || 0) < v1 && (a.leveVc?.v || 0) > 0, 'soltou o remo: desliza e vai parando');
s.veiculo('A', { acao: 'descer' });
// navio: na beira de água funda, põe, pega o leme e navega; vira devagar e não encalha
const cais = [{ x: 130.9, z: -17.2 }, { x: 0, z: 180 }].find((q) => fundoAgua(q.x, q.z) < 0.02 && acharPonto({ ...q, ry: 0 }, (p, q2) => fundoAgua(p, q2) >= VEICULOS.navio.fundo && s.navioEmTerra(p, q2, 0) === 0, 6)); // a beira do lago grande a leste da vila
ok(cais, 'beira de água funda para o navio');
a.x = cais.x; a.z = cais.z; a.y = s.terreno.altura(a.x, a.z); a.veiculo = null; a.leveVc = null; a.ry = 0;
dar('navio');
s.veiculo('A', { acao: 'colocar', k: 'navio' });
ok(a.prog.navio?.chao, 'navio na água');
s.veiculo('A', { acao: 'subir', k: 'navio' });
ok(a.veiculo === 'navio', 'no leme');
const n0 = { x: a.x, z: a.z, ry: a.ry };
passo(0.5, { mx: -Math.sin(n0.ry), mz: -Math.cos(n0.ry) });
ok(Math.abs(a.ry - n0.ry) < 0.4, `navio vira devagar (${(a.ry - n0.ry).toFixed(2)} rad em 0,5 s)`);
let mar = null, fm2 = 0; for (let r = 10; r < 80; r += 3) for (let i = 0; i < 36; i++) { const an = i * Math.PI / 18, x = a.x + Math.sin(an) * r, z = a.z + Math.cos(an) * r, f = fundoAgua(x, z); if (f > fm2) { fm2 = f; mar = { x, z }; } }
if (s.navioEmTerra(a.x, a.z, a.ry)) { for (let r = 2; r < 40; r += 1) { let q = null; for (let i = 0; i < 24 && !q; i++) { const an = i * Math.PI / 12, x = a.x + Math.sin(an) * r, z = a.z + Math.cos(an) * r; if (s.navioEmTerra(x, z, a.ry) === 0) q = { x, z }; } if (q) { a.x = q.x; a.z = q.z; break; } } } // pôs com o casco raspando a margem: leva para a água livre (o teste é da física, não do lugar)
console.log('  casco fora da água no começo:', s.navioEmTerra(a.x, a.z, a.ry), 'mar a', Math.hypot(mar.x - a.x, mar.z - a.z).toFixed(0), 'm');
const n1 = { x: a.x, z: a.z };
for (let t = 0; t < 20; t += 0.05) { const dx = mar.x - a.x, dz = mar.z - a.z, d = Math.hypot(dx, dz) || 1; s.leveMover('A', { mx: dx / d, mz: dz / d }); s.passo(0.05); }
const vn = Math.hypot(a.x - n1.x, a.z - n1.z);
ok(vn > 3 && vn < VEICULOS.navio.vel * 20, `navio navega no ritmo dele (${vn.toFixed(1)} m em 20 s, máx ${VEICULOS.navio.vel} m/s, acelera ${VEICULOS.navio.acelera} m/s²)`);
ok(s.navioEmTerra(a.x, a.z, a.ry) === 0 || vn < 1, 'o casco não entrou na terra');
// Sair do leme (o herói fica de pé no convés) e pegar o leme de novo pela janela do navio, como no jogo
s.leveMover('A', { mx: 0, mz: 0 }); passo(3, null);
s.veiculo('A', { acao: 'largar_leme' });
const conves = { x: a.x, y: a.y, z: a.z };
ok(!a.veiculo && a.prog.navio.chao && s.aBordo(a.x, a.z, a.y), `de pé no convés (y ${a.y.toFixed(2)})`);
passo(1, { mx: Math.sin(a.ry + 1.57), mz: Math.cos(a.ry + 1.57) }); s.leveMover('A', { mx: 0, mz: 0 }); passo(0.5, null);
ok(s.aBordo(a.x, a.z, a.y) && Math.abs(a.y - conves.y) < 0.1, `andou no convés sem cair (${Math.hypot(a.x - conves.x, a.z - conves.z).toFixed(1)} m, y ${a.y.toFixed(2)})`);
ok(s.navioLeve(a).nv?.[0] === 1, 'a bordo: o botão do navio aparece');
s.veiculo('A', { acao: 'subir', k: 'navio' });
ok(a.veiculo === 'navio', 'pegou o leme de novo');
