// André 2026-11-30: (1) o carrinho sobe no cais de madeira (antes o tablado por cima do mar contava como água);
// (2) recruta leva do carrinho pro mercante e do mercante pro mercador sem o dono ter que sair do leme: mira o cais do
// lado do navio e chega pelo costado (3 m), e o mercador vale perto do recruta também.
// Uso: node ferramentas/testes/cais-carrinho-recruta.mjs
import { Simulacao, MAPA_CLAREIRA, VEICULOS } from '../../shared/index.js';
import { distCasco, fundoAgua, carrinhoNovo } from '../../shared/transporte.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const N = VEICULOS.navio;
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
for (const x of s.amigosIa) x.amigaEntrar?.('andre', true); s.passo(0.05);
const ev = [], orig = s.evento.bind(s); s.evento = (e) => { ev.push(e); orig(e); };
const avisos = () => ev.filter((e) => e.t === 'aviso' && e.para === 'andre').map((e) => e.texto);
const C = MAPA_CLAREIRA.cais.find((c) => c.id === 'cais_porto_vael'), dx = Math.sin(C.ry), dz = Math.cos(C.ry);
const P = (u, v) => ({ x: C.x + dx * u + dz * v, z: C.z + dz * u - dx * v }); // u ao longo do cais, v pro lado
Object.assign(j, { criando: false, morto: false });

// 1. carrinho no cais
const ponta = P(C.d / 2 - 2, 0);
ok(fundoAgua(ponta.x, ponta.z) > 0.3, `a ponta do cais fica por cima da água (fundo ${fundoAgua(ponta.x, ponta.z).toFixed(1)} m)`);
j.prog.carrinho = carrinhoNovo(); j.prog.carrinho.comb = 999; j.prog.mochila[j.prog.mochila.indexOf(null)] = { k: 'carrinho', n: 1 };
j.veiculo = 'carrinho';
ok(s.andouVeiculo(j, ponta.x, ponta.z, 0.5) === true, 'dirigindo: o carrinho anda em cima do cais');
const agua = P(C.d / 2 - 2, C.w / 2 + 3);
ok(s.andouVeiculo(j, agua.x, agua.z, 0.5) === false, 'fora do cais, na água: não anda');
j.veiculo = null;
const q = P(C.d / 2 - 3, -1.2); Object.assign(j, { x: q.x - dx * 1.6, z: q.z - dz * 1.6, ry: C.ry, y: 0.6 });
s.veiculo('andre', { acao: 'colocar', k: 'carrinho', x: q.x, z: q.z, ry: C.ry });
ok(j.prog.carrinho.chao && Math.hypot(j.prog.carrinho.chao.x - q.x, j.prog.carrinho.chao.z - q.z) < 0.1, 'carrinho estacionado no cais (' + avisos().slice(-1) + ')');

// 2. recruta: carrinho (no cais) -> mercante (encostado do lado), com o André no leme
const lenha = () => ({ k: 'lenha', ox: 20, oz: 10, mo: 'm_lenha', ra: 'chama' });
j.prog.carrinho.packs = [lenha(), lenha()];
const nm = P(5, 3.6); j.prog.navio = { porao: [], chao: { x: nm.x, z: nm.z, ry: C.ry }, vida: N.vida, quebrado: false };
j.prog.cla = { n: 'Brasa', c: Date.now(), cofre: 0, sem: Date.now() + 1e9, m: [], log: [], nv: 1 };
s.veiculo('andre', { acao: 'subir', k: 'navio' });
ok(j.veiculo === 'navio', 'André no leme (' + avisos().slice(-1) + ')');
const dario = s.amigosIa.find((x) => x.AMIGA.id === 'dario'), d = dario.amiga; d.amigosDe = { [j.conta]: 1 };
const r = P(-C.d / 2 - 2, 0); Object.assign(d, { x: r.x, z: r.z }); dario.entrarTimeAmiga(d, j);
s.tempo += 3; s.ordemPackTime('andre', { de: 'carrinho', pra: 'mercante', para: d.id });
let nadou = 0;
for (let i = 0; i < 20 * 240 && j.prog.navio.porao.length < 2; i++) { s.passo(0.05); if (!d.bordo && fundoAgua(d.x, d.z) > 0.3 && !s.caisEm(d.x, d.z, 0.3)) nadou++; }
ok(j.prog.navio.porao.length === 2 && !j.prog.carrinho.packs.length, `levou os 2 packs do carrinho pro porão (${d.ia.funcaoSt?.txt || ''})`);
ok(nadou < 10, `sem cair na água (${nadou} passos)`);

// 3. recruta: mercante -> mercador, com o André longe (a 60 m, em terra): o mercador perto do recruta vale
j.veiculo = null; j.prog.navio.chao = { x: nm.x, z: nm.z, ry: C.ry }; const longe = P(-C.d / 2 - 60, 0); Object.assign(j, { x: longe.x, z: longe.z, y: 0 });
s.tempo += 3; s.ordemPackTime('andre', { de: 'mercante', pra: 'mercador', para: d.id });
for (let i = 0; i < 20 * 300 && (j.prog.navio.porao.length || d.prog.pack); i++) s.passo(0.05);
ok(!j.prog.navio.porao.length && j.prog.cla.cofre > 0, `entregou o porão no mercador do cais com o dono longe (cofre ${j.prog.cla.cofre}; ${d.ia.funcaoSt?.txt || ''})`);

// 4. navio longe do cais: avisa em vez de ficar parado
j.prog.navio.porao = []; d.prog.pack = lenha(); const nl = P(5, 14); j.prog.navio.chao = { x: nl.x, z: nl.z, ry: C.ry };
const c0 = P(2, 0); Object.assign(d, { x: c0.x, z: c0.z, y: 0.6 });
s.tempo += 3; s.ordemPackTime('andre', { de: 'carrinho', pra: 'mercante', para: d.id });
d.ia.packOrdem.de = 'carrinho';
for (let i = 0; i < 20 * 120 && d.ia.packOrdem; i++) s.passo(0.05);
ok(!d.ia.packOrdem && /Encoste o mercante/.test(d.ia.funcaoSt?.txt || ''), `navio a 14 m do cais: "${d.ia.funcaoSt?.txt}"`);
