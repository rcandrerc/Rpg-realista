// Mirar carrinho e mercante (André 2026-12-07: "tem que acrescentar target ao carrinho e ao mercante para a gente poder
// mirar. Pelo menos eles miram, mas eu não consigo. E o nome de quem é o proprietário"): o jogador mira o veículo pelo
// id 'veic:c:<dono>' / 'veic:n:<dono>' e bate nele com a MESMA regra dos bots (caravana.js rouboAmiga): carrinho parado da
// outra raça, fora da zona segura; mercante da outra raça, fora da zona segura (cais é seguro). Com ou sem pack (André 2026-12-07).
// Uso: node ferramentas/testes/mirar-veiculo.mjs
import { Simulacao, MAPA_CLAREIRA, VEICULOS, TOTENS } from '../../shared/index.js';
import { carrinhoNovo, lugarDoVeiculo, fundoAgua } from '../../shared/transporte.js';
import './_sem-zona-inicial.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const d = s.adicionarJogador('andre', 'André', 'ruiva', {}); d.conta = 'c1';
for (const x of s.amigosIa) x.amigaEntrar('andre');
const kira = s.amigoIaDe('kira').amiga, dario = s.amigoIaDe('dario').amiga;
const v5 = s.cacas.find((c) => c.def.id === 'c_v5').def;
const por = (j, x, z) => Object.assign(j, { x, z, y: s.terreno.altura(x, z) });
d.prog.nivel = 40; s.aplicarStatus(d); d.vida = d.vidaMax;
por(d, v5.x, v5.z); por(kira, v5.x + 60, v5.z + 60); por(dario, v5.x - 60, v5.z - 60);
s.guerraT = 0; s.passo(0.05);
ok(d.guerra && s.racaDe(kira) !== s.racaDe(d), 'André pode lutar ali e a Kira é da outra raça');
const pk = () => ({ k: 'lenha', ox: 20, oz: 10, ra: s.racaDe(kira) });
const kc = (kira.prog.carrinho = carrinhoNovo()); kira.veiculo = null; kc.chao = { x: d.x + 1.5, z: d.z, ry: 0 }; kc.packs = [pk()];
const id = 'veic:c:' + kira.id, esp = s.habPronta(d, 'espada_basico');
ok(!s.inimigosDe(d).some((o) => o.veicAlvo), 'sem mirar, o carrinho não entra nos inimigos (o golpe de sempre fica igual)');
const o = s.alvoTravado(d, esp, { id: 'espada_basico', b: true, j: id });
ok(o?.veicAlvo && o.dono === kira.id, 'mirou o carrinho parado da Kira (outra raça, com pack)');
ok(s.inimigosDe(d).includes(o), 'mirado, o carrinho entra nos inimigos de quem mirou');
ok(!s.inimigosDe(kira).some((x) => x.veicAlvo) && !s.inimigosDe(dario).some((x) => x.veicAlvo), 'os bots não ganham o carrinho como inimigo (eles seguem com rouboAmiga)');
// bater: a vida do carrinho cai e sai o número para quem bateu
const v0 = kc.vida ?? VEICULOS.carrinho.vida; s.eventos.length = 0;
for (let i = 0; i < 60; i++) { d.cds = {}; d.trava = 0; d.chao = true; s.usarHabQ(d.id, { id: 'espada_basico', b: true, j: id }); s.passo(0.05); }
ok((kc.vida ?? v0) < v0, `o golpe tira vida do carrinho (${v0} -> ${Math.round(kc.vida)})`);
// a foto leva a vida, a zona e (de tempos em tempos) o nome do dono
{ let nomes = null, e = null; for (let i = 0; i < 45 && !nomes; i++) { const c = s.fotoCarga(); e = c.veic.find((x) => x[0] === 'c' && x[1] === kira.id); nomes = c.nomes; }
  ok(e && e[11] < 100 && e[12] === 0, `foto: vida ${e?.[11]}% e fora da zona segura`);
  ok(nomes?.[kira.id]?.[0] === kira.nome && nomes[kira.id][1] === s.racaDe(kira), `foto: o nome do dono (${nomes?.[kira.id]?.[0]}) e a raça`); }
// quebra: os packs caem no chão
kc.vida = 5; s.alvoTravado(d, esp, { id: 'espada_basico', b: true, j: id });
for (let i = 0; i < 40 && !kc.quebrado; i++) { d.cds = {}; d.trava = 0; d.chao = true; s.usarHabQ(d.id, { id: 'espada_basico', b: true, j: id }); s.passo(0.05); }
ok(kc.quebrado && (s.packsChao || []).some((g) => g.k === 'lenha'), 'quebrou e o pack caiu no chão');
ok(s.alvoTravado(d, esp, { id: 'espada_basico', b: true, j: id }) === null, 'quebrado não é mais alvo');
// as regras dos bots: vazio, mesma raça, zona segura, dirigindo
kc.quebrado = false; kc.vida = VEICULOS.carrinho.vida; kc.packs = [];
ok(s.alvoTravado(d, esp, { id: 'espada_basico', b: true, j: id })?.veicAlvo, 'carrinho vazio também é alvo (André 2026-12-07: com ou sem pack)');
kc.packs = [pk()];
const dc = (dario.prog.carrinho = carrinhoNovo()); dc.chao = { x: d.x - 1.5, z: d.z, ry: 0 }; dc.packs = [pk()];
ok(s.alvoTravado(d, esp, { id: 'espada_basico', b: true, j: 'veic:c:' + dario.id }) === null, 'carrinho da mesma raça: não mira');
const T = TOTENS.lista[0]; kc.chao = { x: T.x + 1, z: T.z, ry: 0 };
ok(s.veiculoAtacavel(d, kira, 'c') === null, 'carrinho na zona segura (totem): não mira');
kc.chao = { x: d.x + 1.5, z: d.z, ry: 0 };
ok(s.veiculoAtacavel(d, kira, 'c') !== null, 'de volta fora da zona: mira');
// mercante: com pack no porão, o ponto é o costado mais perto de quem mira
// numa praia de verdade, longe do cais (o cais é zona segura): o navio na água funda e o André na areia perto do costado
let praia = null;
for (let r = 40; r < 400 && !praia; r += 4) for (let a = 0; a < 6.28 && !praia; a += 0.2) {
  const C = s.mapa.cais[0], x = C.x + Math.sin(a) * r, z = C.z + Math.cos(a) * r;
  if (!lugarDoVeiculo('navio', x, z) || s.zonaSeguraGuerra(x, z)) continue;
  for (let b = 0; b < 6.28 && !praia; b += 0.3) { const px = x + Math.sin(b) * 5, pz = z + Math.cos(b) * 5, h = s.terreno.altura(px, pz); if (h > 0.1 && h < 2 && !lugarDoVeiculo('navio', px, pz) && fundoAgua(px, pz) <= 0) praia = { x, z, px, pz }; }
}
ok(praia, 'achou uma praia com água funda do lado');
por(d, praia.px, praia.pz); s.guerraT = 0; s.passo(0.05);
kira.prog.navio = { porao: [pk()], chao: { x: praia.x, z: praia.z, ry: Math.atan2(praia.px - praia.x, praia.pz - praia.z) + Math.PI / 2 }, vida: VEICULOS.navio.vida };
const nid = 'veic:n:' + kira.id, n0 = kira.prog.navio.vida;
const on = s.alvoTravado(d, esp, { id: 'espada_basico', b: true, j: nid });
ok(on?.veicAlvo && Math.hypot(on.x - d.x, on.z - d.z) < 4, `mirou o mercante; o ponto é o costado perto (${on && Math.hypot(on.x - d.x, on.z - d.z).toFixed(2)} m)`);
for (let i = 0; i < 60; i++) { d.cds = {}; d.trava = 0; d.chao = true; s.usarHabQ(d.id, { id: 'espada_basico', b: true, j: nid }); s.passo(0.05); }
ok(kira.prog.navio.vida < n0, `o golpe tira vida do mercante (${n0} -> ${Math.round(kira.prog.navio.vida)})`);
kira.prog.navio.porao = [];
ok(s.alvoTravado(d, esp, { id: 'espada_basico', b: true, j: nid })?.veicAlvo, 'mercante com o porão vazio também é alvo');
ok(s.alvoTravado(d, esp, { id: 'espada_basico', b: true, j: 'veic:x:' + kira.id }) === null && s.alvoTravado(d, esp, { id: 'espada_basico', b: true, j: 'veic:c:' }) === null, 'id quebrado: nada');
