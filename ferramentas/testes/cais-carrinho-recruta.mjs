// André 2026-11-30: (1) o carrinho sobe no cais de madeira (antes o tablado por cima do mar contava como água) e tem
// vaga no cais; (2) o mercante atraca no lugar do cais largando o leme perto; (3) porão só a bordo; (4) recruta leva do
// carrinho pro mercante e do mercante pro mercador subindo e descendo pela prancha, com o dono longe.
// Uso: node ferramentas/testes/cais-carrinho-recruta.mjs
import { Simulacao, MAPA_CLAREIRA, VEICULOS, ATRACA } from '../../shared/index.js';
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
// André 2026-11-30 ("no deck quero que o carrinho não caia"): na beirada do cais ele trava; girando de volta, anda
const meio = P(0, 0), beira = P(0, C.w / 2 - 0.3), lateral = C.ry + Math.PI / 2; // de lado: a frente aponta pra água (+v)
Object.assign(j, { x: meio.x, z: meio.z, ry: lateral });
ok(s.andouVeiculo(j, beira.x, beira.z, 0.5) === false, 'na beirada do cais, de frente pra água: trava (não cai)');
ok(s.andouVeiculo(j, P(0, 0.3).x, P(0, 0.3).z, 0.3) === true, 'no meio do tablado: anda');
Object.assign(j, { x: beira.x, z: beira.z, ry: lateral }); const volta = P(0, C.w / 2 - 0.6);
ok(s.andouVeiculo(j, volta.x, volta.z, 0.3) === true, 'parado com a frente pra fora: ainda dá pra voltar pro meio');
j.veiculo = null;
const q = P(C.d / 2 - 1.5, -1.2); Object.assign(j, { x: q.x - dx * 1.6, z: q.z - dz * 1.6, ry: C.ry, y: 0.6 });
s.veiculo('andre', { acao: 'colocar', k: 'carrinho', x: q.x, z: q.z, ry: C.ry });
ok(j.prog.carrinho.chao && Math.hypot(j.prog.carrinho.chao.x - q.x, j.prog.carrinho.chao.z - q.z) < 0.1, 'carrinho estacionado no cais (' + avisos().slice(-1) + ')');

// 2. atracar: largando o leme perto do lugar do cais, o navio amarra nele (e o herói vai junto no convés)
const A = s.atracas().find((a) => a.cais === C.id);
ok(A && fundoAgua(A.x, A.z) >= N.fundo && !s.cascoNoCais(A.x, A.z, A.ry), `lugar de atracar do ${C.id} em água funda, sem o casco no cais (fundo ${fundoAgua(A.x, A.z).toFixed(1)} m)`);
ok(s.caisEm(A.pe.x, A.pe.z) && Math.hypot(s.vagaCarrinho(A.carrinho.x + 1, A.carrinho.z).x - A.carrinho.x, 0) < 0.01, 'o pé da prancha e a vaga do carrinho ficam no cais');
const lenha = () => ({ k: 'lenha', ox: 20, oz: 10, mo: 'm_lenha', ra: 'chama' });
j.prog.carrinho.packs = [lenha(), lenha()];
const nm = P(7, 9); j.prog.navio = { porao: [], chao: { x: nm.x, z: nm.z, ry: C.ry + 0.4 }, vida: N.vida, quebrado: false };
j.prog.cla = { n: 'Brasa', c: Date.now(), cofre: 0, sem: Date.now() + 1e9, m: [], log: [], nv: 1 };
Object.assign(j, { x: nm.x, z: nm.z }); s.veiculo('andre', { acao: 'subir', k: 'navio' });
ok(j.veiculo === 'navio', 'André no leme');
j.x = nm.x + Math.sin(C.ry + 0.4) * N.leme; j.z = nm.z + Math.cos(C.ry + 0.4) * N.leme; j.ry = C.ry + 0.4; // o app põe ele no leme
s.veiculo('andre', { acao: 'largar_leme' });
ok(j.prog.navio.chao.x === A.x && j.prog.navio.chao.z === A.z && /atracado/.test(avisos().at(-1)), 'largou o leme a ~6 m: atracou no lugar do cais (' + avisos().at(-1) + ')');
ok(s.aBordo(j.x, j.z, j.y)?.n.dono === 'andre', 'André continua no convés, atrás do leme');
const ns = s.naviosNoMundo().find((n) => n.dono === 'andre'), esc = N.solido.escada, sn = Math.sin(A.ry), cs = Math.cos(A.ry);
const naPrancha = { x: A.x + (A.lado * 2.2) * cs + esc * sn, z: A.z - (A.lado * 2.2) * sn + esc * cs }; // do lado virado pro cais (na ponta, 07/12: +x)
ok(ns.atr === A.lado && !!s.aBordo(naPrancha.x, naPrancha.z), 'a prancha (do vão da escada ao cais) conta como navio');
ok(s.fotoCarga().veic.find((v) => v[0] === 'n')[9] === A.lado, 'a foto manda o lado da prancha pro app');

// 3. porão só a bordo
j.prog.pack = lenha(); Object.assign(j, { x: A.pe.x, z: A.pe.z, y: 0.6 });
s.pack('andre', { acao: 'por_porao' });
ok(j.prog.pack && /Suba no navio/.test(avisos().at(-1)), 'do cais, do lado do navio: não põe no porão (' + avisos().at(-1) + ')');
s.pack('andre', { acao: 'carrinho_porao' });
ok(j.prog.carrinho.packs.length === 2 && /só a bordo/.test(avisos().at(-1)), 'Carregar o carrinho inteiro de uma vez: saiu');
Object.assign(j, { x: naPrancha.x, z: naPrancha.z, y: 0.85 }); s.pack('andre', { acao: 'por_porao' });
ok(!j.prog.pack && j.prog.navio.porao.length === 1, 'subiu pela prancha: pôs no porão');
s.pack('andre', { acao: 'tirar_porao', i: 0 }); ok(j.prog.pack && !j.prog.navio.porao.length, 'e tirou de novo');
j.prog.pack = null;

// 4. recruta: carrinho (na vaga do cais) -> mercante atracado, subindo pela prancha
j.prog.carrinho.chao = { ...A.carrinho };
const longe = P(-C.d / 2 - 60, 0); Object.assign(j, { x: longe.x, z: longe.z, y: 0 });
const dario = s.amigosIa.find((x) => x.AMIGA.id === 'dario'), d = dario.amiga; d.amigosDe = { [j.conta]: 1 };
s.ganharRep(j, 'chama', 2000); // líder de outro clã no time: reputação com o clã dele (André 2026-12-04, shared/reputacao.js)
const r = P(-C.d / 2 - 2, 0); Object.assign(d, { x: r.x, z: r.z }); dario.entrarTimeAmiga(d, j);
s.tempo += 3; s.ordemPackTime('andre', { de: 'carrinho', pra: 'mercante', para: d.id });
let nadou = 0, subiu = 0, pelaPrancha = true, pegouLonge = 0, pegouPrancha = Infinity;
for (let i = 0; i < 20 * 240 && j.prog.navio.porao.length < 2; i++) {
  const antes = !!d.bordo, tinha = !!d.prog.pack; s.passo(0.05);
  if (!tinha && d.prog.pack) pegouLonge = Math.max(pegouLonge, Math.hypot(d.x - A.carrinho.x, d.z - A.carrinho.z)), pegouPrancha = Math.min(pegouPrancha, Math.hypot(d.x - A.pe.x, d.z - A.pe.z));
  if (!d.bordo && fundoAgua(d.x, d.z) > 0.3 && !s.caisEm(d.x, d.z, 0.3)) nadou++;
  if (process.env.DBG && i % 20 === 0) console.log(i, d.x.toFixed(1), d.z.toFixed(1), d.y.toFixed(2), JSON.stringify(d.bordo), d.prog.pack?.k, d.ia.packOrdem ? 'ordem' : 'sem', d.ia.funcaoSt?.txt, j.prog.navio.porao.length, j.prog.carrinho.packs.length);
  if (!antes && d.bordo) { subiu++; if (Math.hypot(d.x - A.pe.x, d.z - A.pe.z) > 1.5) pelaPrancha = false; }
}
ok(j.prog.navio.porao.length === 2 && !j.prog.carrinho.packs.length, `levou os 2 packs do carrinho pro porão (${d.ia.funcaoSt?.txt || ''})`);
ok(subiu >= 2 && pelaPrancha, `subiu ${subiu} vezes, sempre pelo pé da prancha`);
ok(nadou < 10, `sem cair na água (${nadou} passos)`);
// até onde vai o ponto mais longe de pegar do carrinho (shared/amiga.js pontoCarrinhoAmiga: os 2 lados da caçamba ou o
// fundo dela, com 0,5 m de folga de chegada). Com o navio na ponta (07/12) o recruta vem da ponta e pega pelo fundo.
const limPega = (() => { const S = VEICULOS.carrinho.solido, K = S.cacamba, f = (j.prog.carrinho.lv || 1) <= 1 ? 1 : 2, ez = S.engate[2], fundo = K.frente - f * K.fileira - 2 * K.folga; return Math.max(Math.hypot(S.rodas[1] + 0.45, ez + (K.frente + fundo) / 2), Math.abs(ez + fundo - 0.45)) + 0.5; })();
ok(pegouLonge < limPega && pegouPrancha > 3, `pegou o pack do lado da caçamba (até ${pegouLonge.toFixed(1)} m do carrinho), não na prancha (${pegouPrancha.toFixed(1)} m)`);

// 5. recruta: mercante -> mercador, com o André longe: desce pela prancha e entrega pro mercador do cais
if (process.env.PERTO) { const q = P(-2, 0); Object.assign(j, { x: q.x, z: q.z, y: 0.6 }); }
s.tempo += 3; s.ordemPackTime('andre', { de: 'mercante', pra: 'mercador', para: d.id });
let ondeDesceu = null, salto = 0;
for (let i = 0; i < 20 * 300 && (j.prog.navio.porao.length || d.prog.pack); i++) { const antes = !!d.bordo, x0 = d.x, z0 = d.z; s.passo(0.05); if (antes && !d.bordo && !ondeDesceu) ondeDesceu = { x: d.x, z: d.z };
  salto = Math.max(salto, Math.hypot(d.x - x0, d.z - z0) / (d.prog.pack ? 1 : 2));
  if (process.env.DBG3) console.log(i, d.x.toFixed(2), d.z.toFixed(2), d.y.toFixed(2), Math.hypot(d.x - x0, d.z - z0).toFixed(2), d.bordo ? 'B' + d.bordo.wp + d.bordo.rota : '-', d.prog.pack ? 'P' : '', d.anim, d.ia.funcaoSt?.txt || ''); }
ok(salto < 0.3, `subiu e desceu a prancha andando, sem pulo (maior passo ${salto.toFixed(2)} m)`);
ok(!j.prog.navio.porao.length && j.prog.cla.cofre > 0, `entregou o porão no mercador do cais (cofre ${j.prog.cla.cofre}; ${d.ia.funcaoSt?.txt || ''})`);
ok(ondeDesceu && Math.hypot(ondeDesceu.x - A.pe.x, ondeDesceu.z - A.pe.z) < 0.1, 'desceu pela prancha');

// 6. navio solto (não atracado): o recruta não carrega de fora, avisa
const nl = P(5, 14); j.prog.navio.chao = { x: nl.x, z: nl.z, ry: C.ry }; d.prog.pack = lenha(); d.bordo = null;
const c0 = P(2, 0); Object.assign(d, { x: c0.x, z: c0.z, y: 0.6 });
s.tempo += 3; s.ordemPackTime('andre', { de: 'carrinho', pra: 'mercante', para: d.id });
for (let i = 0; i < 20 * 30 && d.ia.packOrdem; i++) s.passo(0.05);
// André 2026-12-07: com o mercante solto a ordem nem começa; o aviso vai para o André (antes o recruta pegava o pack e parava)
{ const av = avisos().filter((t) => /Atraque o mercante/.test(t)); ok(!d.ia.packOrdem && av.length, `navio solto: "${av[0]}"`); }
ok(!j.prog.navio.porao.length, 'e não teleportou pro porão');

// 7. carrinho parado perto da vaga encaixa nela
j.prog.carrinho.chao = null; j.veiculo = 'carrinho'; Object.assign(j, { x: A.carrinho.x + 1.2, z: A.carrinho.z - 0.8, ry: 0.3 });
s.veiculo('andre', { acao: 'descer' });
ok(j.prog.carrinho.chao.x === A.carrinho.x && j.prog.carrinho.chao.ry === A.carrinho.ry, 'parou perto da vaga: o carrinho encaixa nela');

// 8. chegando de proa para a terra (André 2026-11-30: "o barco virou pro lado contrário"): atraca sem girar, prancha do outro bordo
// (André 2026-12-07, ATRACA.ponta: um lugar só, em T na ponta; chegando de proa pra terra ele vai pra lá, prancha no +x)
{ const AT = s.atracas().find((a) => a.cais === C.id && (ATRACA.ponta || a.terra));
  ok(AT && fundoAgua(AT.x, AT.z) >= N.fundo && !s.cascoNoCais(AT.x, AT.z, AT.ry) && s.caisEm(AT.pe.x, AT.pe.z), 'lugar de proa pra terra: água funda, casco fora do cais, prancha no cais');
  const ryT = C.ry + Math.PI - 0.3, nt = ATRACA.ponta ? P(C.d / 2 + 6, 4) : P(3, 9); // na ponta: chega de proa pra terra além da ponta
  j.veiculo = null; j.prog.carrinho.chao = { ...A.carrinho }; j.prog.carrinho.packs = [lenha()];
  j.prog.navio.chao = { x: nt.x, z: nt.z, ry: ryT }; j.prog.navio.porao = [];
  Object.assign(j, { x: nt.x, z: nt.z }); s.veiculo('andre', { acao: 'subir', k: 'navio' });
  j.x = nt.x + Math.sin(ryT) * N.leme; j.z = nt.z + Math.cos(ryT) * N.leme; j.ry = ryT;
  s.veiculo('andre', { acao: 'largar_leme' });
  ok(j.prog.navio.chao.x === AT.x && Math.abs(j.prog.navio.chao.ry - AT.ry) < 0.01, 'chegou de proa pra terra: atracou de proa pra terra (não girou)');
  ok(s.fotoCarga().veic.find((v) => v[0] === 'n')[9] === 1, 'prancha do bordo de boreste (+x)');
  Object.assign(j, { x: longe.x, z: longe.z, y: 0 }); d.bordo = null; Object.assign(d, { x: r.x, z: r.z, y: 0.6 }); d.prog.pack = null;
  s.tempo += 3; s.ordemPackTime('andre', { de: 'carrinho', pra: 'mercante', para: d.id });
  for (let i = 0; i < 20 * 120 && j.prog.navio.porao.length < 1; i++) s.passo(0.05);
  ok(j.prog.navio.porao.length === 1, `recruta levou pela prancha do outro bordo (${d.ia.funcaoSt?.txt || ''})`);
  // chegando de proa pro mar: o lugar de sempre
  const nm2 = P(6, 9); j.prog.navio.chao = { x: nm2.x, z: nm2.z, ry: C.ry + 0.2 };
  Object.assign(j, { x: nm2.x, z: nm2.z }); s.veiculo('andre', { acao: 'subir', k: 'navio' });
  j.x = nm2.x + Math.sin(C.ry + 0.2) * N.leme; j.z = nm2.z + Math.cos(C.ry + 0.2) * N.leme; j.ry = C.ry + 0.2;
  s.veiculo('andre', { acao: 'largar_leme' });
  ok(j.prog.navio.chao.x === A.x && Math.abs(j.prog.navio.chao.ry - A.ry) < 0.01, 'chegou de proa pro mar: atracou de proa pro mar'); }
