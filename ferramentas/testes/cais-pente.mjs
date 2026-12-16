// Píer em pente (André 2026-12-16: "com 50 pessoas no servidor... o cais vai dar problema"; esboço aprovado, "adorei"):
// 5 vagas por cais, carrinho não entra no píer, navio bate em navio, carrinho e navio de antes mudam de lugar ao entrar,
// vaga solta com o navio parado sem ninguém e o cais cheio, e o recruta anda pelo tablado (eixo, praça e braço).
// Uso: node ferramentas/testes/cais-pente.mjs
import { Simulacao, MAPA_CLAREIRA, VEICULOS, ATRACA, CAIS_PENTE } from '../../shared/index.js';
import { cascoEmNavios, fundoAgua } from '../../shared/transporte.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
ok(ATRACA.pente, 'píer em pente ligado');
const s = new Simulacao(MAPA_CLAREIRA);
const C = MAPA_CLAREIRA.cais.find((c) => c.id === 'cais_porto_vael'), dx = Math.sin(C.ry), dz = Math.cos(C.ry);
const P = (u, v) => ({ x: C.x + dx * u + dz * v, z: C.z + dz * u - dx * v });
const vagas = s.atracas().filter((a) => a.cais === C.id);
// 1. partes do píer: onde se anda
const Q = CAIS_PENTE.praca, B = CAIS_PENTE.braco;
for (const [u, v, nome] of [[Q.u, 0, 'praça'], [Q.u + Q.lado - 0.5, Q.lado - 0.5, 'canto da praça'], [Q.u, Q.lado + B.comp - 0.5, 'ponta do braço +'], [Q.u, -(Q.lado + B.comp - 0.5), 'ponta do braço -'], [C.d / 2 + CAIS_PENTE.ponta - 0.5, 0, 'ponta nova']]) { const p = P(u, v); ok(!!s.caisEm(p.x, p.z) && fundoAgua(p.x, p.z) > 0.3, `${nome}: tablado em cima da água`); }
{ const p = P(Q.u + Q.lado + 2, Q.lado + 2); ok(!s.caisEm(p.x, p.z), 'entre o braço e a ponta: água (vaga)'); }
// 2. as vagas não batem umas nas outras nem no tablado, e cada uma sai reta pro mar sem passar por outra
for (const A of vagas) {
  const outros = vagas.filter((o) => o !== A).map((o) => ({ x: o.x, z: o.z, ry: o.ry }));
  ok(!cascoEmNavios(A.x, A.z, A.ry, outros) && !s.cascoNoCais(A.x, A.z, A.ry), `vaga ${A.n}: livre dos outros 4 navios e do tablado`);
  let livre = true; for (let t = 1; t <= 16; t += 1) { const x = A.x + A.fora.x * t, z = A.z + A.fora.z * t; if (cascoEmNavios(x, z, A.ry, outros) || s.cascoNoCais(x, z, A.ry) || fundoAgua(x, z) < VEICULOS.navio.fundo) livre = false; }
  ok(livre, `vaga ${A.n}: sai reta 16 m de bico sem bater em navio, cais ou fundo`);
}
// 3. navio bate em navio (a conta do app e do modo leve)
const A1 = vagas.find((a) => a.n === 1), A2 = vagas.find((a) => a.n === 2);
ok(cascoEmNavios(A1.x, A1.z, A1.ry, [{ x: A1.x + 1, z: A1.z, ry: A1.ry }]) > 0, 'dois navios um dentro do outro: bate');
ok(!cascoEmNavios(A1.x, A1.z, A1.ry, [{ x: A1.x + 30, z: A1.z, ry: A1.ry }]), 'longe: não bate');
const j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 }); Object.assign(j, { criando: false, morto: false });
const o = s.adicionarJogador('outro', 'Outro', 'ruiva', { conta: 8 }); Object.assign(o, { criando: false, morto: false });
o.prog.navio = { porao: [], chao: { x: A2.x, z: A2.z, ry: A2.ry }, vida: VEICULOS.navio.vida, quebrado: false };
const L = VEICULOS.navio.leme, frente = { x: A2.x + A2.fora.x * 6, z: A2.z + A2.fora.z * 6 }, ry = A2.ry + Math.PI;
ok(s.navioEmTerra(frente.x + Math.sin(ry) * L, frente.z + Math.cos(ry) * L, ry, 'andre') > 0, 'modo leve: de bico na proa do navio da vaga 2, bate');
// 4. ao entrar: carrinho no tablado vai pra terra; navio onde agora é praça vai pra uma vaga livre
const k = s.adicionarJogador('volta', 'Volta', 'ruiva', { conta: 9 });
const pc = P(0.8, -0.6), velho = P(C.d / 2 + ATRACA.folga + ATRACA.meiaBoca, 2); // a vaga do carrinho e a ponta de antes
k.prog.carrinho = { lv: 1, comb: 5, vida: 2000, quebrado: false, packs: [], chao: { x: pc.x, z: pc.z, ry: C.ry + Math.PI } };
k.prog.navio = { porao: [], chao: { x: velho.x, z: velho.z, ry: C.ry + Math.PI / 2 }, vida: VEICULOS.navio.vida, quebrado: false };
ok(s.cascoNoCais(velho.x, velho.z, C.ry + Math.PI / 2), 'o lugar da ponta de antes agora é tablado (praça)');
s.arrumarNoCais(k);
const kc = k.prog.carrinho.chao, kn = k.prog.navio.chao;
ok(!s.cantosForaDoCais(kc.x, kc.z, kc.ry, 0) && fundoAgua(kc.x, kc.z) <= 0.05 && Math.hypot(kc.x - pc.x, kc.z - pc.z) < 25, `carrinho de antes saiu do cais pra terra (${Math.hypot(kc.x - pc.x, kc.z - pc.z).toFixed(1)} m)`);
const ka = s.atracado(kn); ok(ka && ka.cais === C.id && ka.n !== 2, `navio de antes foi pra vaga livre ${ka?.n} (a 2 é do outro)`);
// 5. vaga solta: dono longe, sem ordem, cais cheio, 5 min: sai da vaga e fica ancorado; com vaga livre, fica
const donos = [];
for (const V of vagas.filter((a) => a.n !== 2 && a.n !== ka.n)) { const d = s.adicionarJogador('d' + V.n, 'D' + V.n, 'ruiva', { conta: 30 + V.n }); Object.assign(d, { criando: false, morto: false, x: V.pe.x, z: V.pe.z }); d.prog.navio = { porao: [], chao: { x: V.x, z: V.z, ry: V.ry }, vida: VEICULOS.navio.vida, quebrado: false }; donos.push(d); }
ok(vagas.every((V) => !s.atracaLivre(V, null)), 'cais cheio (5 navios)');
const longe = P(-C.d / 2 - 80, 0); Object.assign(o, { x: longe.x, z: longe.z });
const ev = [], orig = s.evento.bind(s); s.evento = (e) => { ev.push(e); orig(e); };
for (let t = 0; t < ATRACA.solta.min * 60 - 5; t++) { s.tempo += 1; s.passoVeiculos(); }
ok(s.atracado(o.prog.navio.chao)?.n === 2, 'antes dos 5 min: continua na vaga');
for (let t = 0; t < 10; t++) { s.tempo += 1; s.passoVeiculos(); }
ok(!s.atracado(o.prog.navio.chao) && fundoAgua(o.prog.navio.chao.x, o.prog.navio.chao.z) >= VEICULOS.navio.fundo && !s.cascoNoCais(o.prog.navio.chao.x, o.prog.navio.chao.z, o.prog.navio.chao.ry), '5 min parado sem ninguém, cais cheio: saiu da vaga, ancorado na água');
ok(ev.some((e) => e.t === 'aviso' && e.para === 'outro' && /saiu da vaga/.test(e.texto)), 'o dono recebe o aviso');
ok(!cascoEmNavios(o.prog.navio.chao.x, o.prog.navio.chao.z, o.prog.navio.chao.ry, s.naviosNoMundo().filter((n) => n.dono !== 'outro')), 'ancorado sem encostar em outro navio');
// com vaga livre: o navio parado fica
const d0 = donos[0]; Object.assign(d0, { x: longe.x, z: longe.z }); // a vaga 2 está livre agora
for (let t = 0; t < ATRACA.solta.min * 60 + 20; t++) { s.tempo += 1; s.passoVeiculos(); }
ok(!!s.atracado(d0.prog.navio.chao), 'com vaga livre no cais: o navio parado continua atracado');
// o dono perto: nunca solta
