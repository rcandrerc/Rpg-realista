// A Casa do Comércio da cidade do clã (André 2026-12-21: "acabe com as cidades do jogo todas... o problema é a casa do
// comércio... uma versão menor dessa casa... em cada clã"): as cidades fixas saíram do mapa (os totens ficam) e a Casa do
// Comércio virou prédio da cidade. Pronta, o leiloeiro abre o leilão, o instrutor reseta a build, a alquimista sintetiza
// e o quadro da Guilda vale como o mural, para qualquer um; em obra, nada; o modelo vai para o chão da cidade e dá para
// entrar pela porta (as paredes e as torres são sólidas).
// Uso: node ferramentas/testes/cidade-comercio.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, VILAS_MUNDO, VILAS_TERRENO, TOTENS, CATALISADOR, ITENS } from '../../shared/index.js';
import { montarBase } from '../../shared/base.js';
import { naPeca, MODELOS_VILA } from '../../shared/vilas.js';
import { prediosDaEra } from '../../shared/cidade.js';
import { readFileSync } from 'node:fs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

// as cidades fixas saíram (fica o Juncal, onde a Geada começa) e os totens continuam no lugar
const fora = ['rio_claro', 'pouso_serra', 'porto', 'vila_mare', 'aurora', 'vila_veu', 'ultimo_pouso'];
ok(!VILAS_MUNDO.some((V) => fora.includes(V.id)), `sem as cidades fixas (sobrou: ${VILAS_MUNDO.map((V) => V.id).join(', ')})`);
ok(VILAS_TERRENO.length === 1 && VILAS_TERRENO[0].id === 'terras', 'sem os terrenos do Porto de Vael e de Aurora');
for (const id of ['rio_claro', 'pouso_serra', 'porto_vael', 'ilha', 'aurora', 'posto_leste', 'ultimo_pouso']) ok(TOTENS.lista.some((t) => t.id === id), `totem ${id} continua`);
ok(!MAPA_CLAREIRA.npcs.some((n) => n.vila && fora.includes(n.vila)), 'nenhum NPC das cidades fixas');
ok(!MAPA_CLAREIRA.npcs.some((n) => n.funcao === 'leilao' || n.funcao === 'mural' || n.funcao === 'guilda'), 'leilão e Guilda só na Casa do Comércio das cidades');

const T = CIDADE.predios.comercio;
ok(T && T.m === 'cid_comercio' && MODELOS_VILA.cid_comercio && MODELOS_VILA.cid_comercio_obra && CIDADE.dentro.cid_comercio, 'prédio, modelo, obra e de entrar');
ok(['leilao', 'resetar', 'alquimia', 'mural'].every((f) => T.npcs.some((q) => q[0] === f)), 'leiloeiro, instrutor, alquimista e o quadro da Guilda');
for (const k of ['cid_comercio', 'cid_comercio_terreo', 'cid_comercio_cima', 'cid_comercio_obra']) ok(readFileSync(new URL('../../godot-prototipo/vilas3d/vilas.glb', import.meta.url)).includes(Buffer.from(`"${k}"`)), `${k} no vilas.glb`);

const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana', undefined, { conta: 7 });
j.criando = false; j.ciente = true; j.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Vila' });
const c = j.prog.cla; c.nv = 2; c.cofre = 1e6;
const K = s.chaveBase(j);
s.basesCla[K] = { k: K, x: 1000, z: -150, /* mapa novo (2026-12-23): na Costa de Vael (PvP) */ raca: 'chama', n: c.n, dono: j.conta, nomeDono: 'Ana', nv: 2, taxa: Date.now(), c: Date.now(), donos: {} };
const B = s.basesCla[K], C = s.cidadeDe(B);
delete C.gov;
C.pr = [{ t: 'armazem', lx: 0, lz: -14, r: 0 }, { t: 'comercio', lx: 18, lz: 4, r: 1 }];
const P = C.pr[1], R = { x: B.x + P.lx, z: B.z + P.lz, ry: Math.PI / 2 };
const em = (f, dz = 1.2) => { const q = T.npcs.find((o) => o[0] === f), [x, z] = naPeca(R, q[1], q[2] + dz); return { x, z }; };

// leilão: perto do leiloeiro abre; longe, não
Object.assign(j, em('leilao'));
ok(s.pertoDoLeiloeiro(j), 'perto do leiloeiro da cidade: leilão abre');
j.x += 15;
ok(!s.pertoDoLeiloeiro(j), 'longe dele: não');
// em obra ninguém atende
Object.assign(j, em('leilao')); P.obra = 4;
ok(!s.pertoDoLeiloeiro(j), 'em obra: o leiloeiro não atende');
delete P.obra;

// Guilda: o quadro vale como o mural
Object.assign(j, em('mural', 0.8));
ok(s.pertoDaGuilda(j), 'perto do quadro: a Guilda vale');

// resetar build com o instrutor (pelo falar do app, com o id ofi_ do ponto de conversa) e pelo pedido direto
Object.assign(j, em('resetar'));
const ev = []; const evento0 = s.evento.bind(s); s.evento = (e) => { ev.push(e); evento0(e); };
s.falar('A', { npc: 'ofi_x#o1:resetar' });
ok(ev.some((e) => e.t === 'fala' && e.abrir === 'resetar'), 'falar com o instrutor: abre o resetar com o preço');
j.prog.atr.forca = (j.prog.atr.forca || 3) + 4; j.prog.ouro = 1e6;
const pontos = j.prog.pontos;
s.resetarBuild('A');
ok(j.prog.atr.forca === 3 && j.prog.pontos === pontos + 4, 'o instrutor da cidade reseta a build');

// alquimia: a alquimista da cidade sintetiza
Object.assign(j, em('alquimia'));
const S = CATALISADOR.sintese, alvo = Object.keys(ITENS).find((k) => ITENS[k].catalisador && ITENS[k].cr === 2);
const avisos = [];
s.sintetizar(j, { k: alvo, n: 1 }, (t) => avisos.push(t));
ok(!avisos.some((t) => /alquimista/.test(t)), `perto da alquimista da cidade: não pede outra (${avisos.join(' | ') || 'sem aviso'})`);
j.x += 20; avisos.length = 0;
s.sintetizar(j, { k: alvo, n: 1 }, (t) => avisos.push(t));
ok(avisos.some((t) => /alquimista/.test(t)), 'longe: pede a alquimista');
void S;

// o modelo vai para o chão da cidade, de entrar: as paredes e as torres são sólidas, a porta fica aberta
const M = montarBase(B);
ok(M.pecas.some((p) => p.m === 'cid_comercio'), 'a Casa do Comércio no chão da cidade');
P.obra = 4;
ok(montarBase(B).pecas.some((p) => p.m === 'cid_comercio_obra'), 'em obra: o modelo da obra');
delete P.obra;
const solido = (lx, lz) => { const [x, z] = naPeca(R, lx, lz); return M.sol.some((o) => !o.piso && o.y1 > 0.5 + (o.y0 || 0) && Math.abs((x - o.x) * o.cos - (z - o.z) * o.sen) <= o.hw && Math.abs((x - o.x) * o.sen + (z - o.z) * o.cos) <= o.hd); };
ok(!solido(-1, 6) && !solido(1, 6), 'as portas em arco abertas');
ok(solido(-3, 5.88) && solido(0, -5.88) && solido(3.88, 0), 'as paredes do salão');
ok(solido(-6, 4) && solido(6, 4), 'as torres');
ok(!solido(0, 1), 'o meio do salão livre');

// pré-requisito (André 2026-12-23: "a casa do comércio tem que ser pré-requisito pra algum nível, senão ninguém põe"): a Aldeia
// só vira Vila com ela; e o líder bot constrói a dele mesmo se a cidade já passou da Aldeia
ok(CIDADE.eras[2].subir.predios.includes('comercio'), 'a Aldeia pede a Casa do Comércio para virar Vila');
{
  const { CLAS_NPC } = await import('../../shared/index.js');
  const s2 = new Simulacao(MAPA_CLAREIRA); s2.carregarClasNpc(null); s2.passoBasesNpc();
  const CN = CLAS_NPC.find((C) => s2.baseDoClaNpc(C)), B2 = s2.baseDoClaNpc?.(CN), E2 = s2.clasNpc?.[CN.id];
  if (B2 && E2) {
    B2.nv = 3; const Cd = s2.cidadeDe(B2); delete Cd.gov;
    const quer = [...prediosDaEra(3).filter((t) => t !== 'comercio'), ...Array(CIDADE.eras[3].subir.casas).fill('casa')];
    Cd.pr = quer.map((t, i) => ({ t, lx: -40 + i * 9, lz: 40, r: 0 }));
    ok(Object.keys(s2.materialCidadeNpc(B2)).length > 0, 'líder bot na Vila sem a Casa do Comércio junta o material dela');
    s2.obraBotCidade(B2, E2, CN);
    ok(Cd.pr.some((p) => p.t === 'comercio'), 'líder bot na Vila sem a Casa do Comércio começa a obra dela');
  } else ok(false, 'clã bot com cidade para o teste');
}

// a mestra da Guilda (André 2026-12-23: "só tá faltando o npc da guilda"): de corpo, do lado do quadro; perto dela a Guilda
// vale e a conversa responde
{
  const q = T.npcs.find((o) => o[0] === 'guilda');
  ok(q && Math.hypot(q[1] - -3.2, q[2] - 3.6) < 2.5, 'a mestra da Guilda do lado do quadro');
  const [gx, gz] = naPeca(R, q[1] + 1.2, q[2]);
  ok(s.pertoDaGuilda({ x: gx, z: gz }), 'perto da mestra da Guilda a Guilda vale');
  const gd = readFileSync(new URL('../../godot-prototipo/base_cla.gd', import.meta.url), 'utf8'), cv = readFileSync(new URL('../../godot-prototipo/cidade_viva.gd', import.meta.url), 'utf8');
  ok(gd.includes('"guilda": ["guilda"]') && gd.includes('"guilda": "Mestra da Guilda"') && /"guilda": \["shino"/.test(gd), 'app: a mestra da Guilda tem roupa, nome e o botão da Guilda');
  ok(/"alquimia", "guilda"\]/.test(cv), 'app: a mestra da Guilda tem corpo (cidade_viva.gd)');
}

// quem já passou da Aldeia sem ela (André 2026-12-23: "a maioria dos clãs já está no nível 4, pra ir pro 5 obriga quem não
// tem"): toda Era depois da Aldeia também pede a Casa do Comércio
{
  B.nv = 4; const Cd = s.cidadeDe(B), S4 = CIDADE.eras[4].subir;
  Cd.pr = [...prediosDaEra(4).filter((t) => t !== 'comercio'), ...Array(S4.casas - S4.grandes).fill('casa'), ...Array(S4.grandes).fill('casa_grande')].map((t, i) => ({ t, lx: -40 + (i % 6) * 9, lz: 30 + Math.floor(i / 6) * 9, r: 0 }));
  const R4 = s.requisitosEraCidade(B);
  ok(R4.some((q) => q[0] === 'Casa do Comércio' && !q[1]), 'na Cidade sem a Casa do Comércio: o quadro da Era pede ela');
  ok(/casa do comércio/.test(s.faltaEraCidade(B) || ''), `não sobe para a Capital sem ela (${s.faltaEraCidade(B)})`);
  Cd.pr.push({ t: 'comercio', lx: 20, lz: -20, r: 0 });
  ok(!s.requisitosEraCidade(B).some((q) => q[0] === 'Casa do Comércio' && !q[1]), 'com ela pronta, o pedido fica verde');
  ok(!CIDADE.eras[3].subir.predios.includes('comercio') && s.requisitosEraCidade({ ...B, nv: 3 }).some((q) => q[0] === 'Casa do Comércio'), 'a Vila também pede (sem repetir na lista dela)');
  // vale para qualquer prédio das Eras de antes (André 2026-12-23: "qualquer prédio... obriga os prédios antigos")
  Cd.pr = Cd.pr.filter((p) => p.t !== 'celeiro');
  ok(s.requisitosEraCidade(B).some((q) => q[0] === 'Celeiro' && !q[1]), 'na Cidade sem o Celeiro (da Vila): o quadro pede ele');
  ok(new Set(s.requisitosEraCidade(B).map((q) => q[0])).size === s.requisitosEraCidade(B).length, 'nenhum pedido repetido');
  B.nv = 2;
}
