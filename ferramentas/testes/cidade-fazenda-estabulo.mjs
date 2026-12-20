// O farm AFK da cidade (André 2026-12-20) e o Estábulo (André 2026-12-19). Farm: de hora em hora o primeiro prédio pronto de
// cada tipo com farm junta o item nele (a pedreira e a fazenda com o item escolhido), 24 h por dia (o dono no jogo ou não),
// até CIDADE.farm.teto; o dono colhe perto do prédio para a mochila; o armazém da cidade antiga volta em itens. Estábulo: o tratador (pronto) vende o cavalo por
// CIDADE.estabulo.preco para quem é da raça da cidade, o ouro vai para o cofre do clã dono; quem já montava fica com o
// cavalo; conta nova precisa comprar para montar; os bots montam como sempre.
// Uso: node ferramentas/testes/cidade-fazenda-estabulo.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, PLANTAS, PACKS } from '../../shared/index.js';
import { montarBase, acharLugarBase } from '../../shared/base.js';
import { naPeca } from '../../shared/vilas.js';
import { farmCidade, farmDe, lerCidade, bonusCidade } from '../../shared/cidade.js';
import { contar, progressoValido } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana', undefined, { conta: 7, progresso: { nivel: 40 } });
j.criando = false; j.ciente = true;
ok(j.prog.cavalo === 1 && j.prog.cavMig === 1, 'conta de antes do Estábulo (Nv 40): fica com o cavalo');
const pc = acharLugarBase(-6, 1, 'chama', []);
j.x = pc.x; j.z = pc.z; j.prog.ouro = 90000;
s.cla('A', { acao: 'fundar', nome: 'Vila' });
const c = j.prog.cla; c.nv = 2; c.cofre = 99999;
s.cla('A', { acao: 'base' });
c.cofre = 0;
const B = s.baseDe(j), C = s.cidadeDe(B);
delete C.gov;
C.pr = [{ t: 'armazem', lx: 0, lz: -14, r: 0 }, { t: 'fazenda', lx: 16, lz: 0, r: 0 }, { t: 'estabulo', lx: -16, lz: 0, r: 0 }];
const bau = s.bauDaCidade(B);
ok(!!bau && Array.isArray(bau.itens), 'a cidade do jogador tem o Baú do Clã (onde o farm entra)');
bau.itens.fill(null);

// ---------- o farm AFK (André 2026-12-20: "dá um bônus de algum material por hora, bem pequeno... como se fosse um farm AFK";
// a pedreira: "eu escolho qual material lá se eu quero ferro ou pedra ou bronze") ----------
const H = 3600e3, F = (t) => CIDADE.predios[t].farm;
C.pr.push({ t: 'lenhador', lx: 0, lz: 16, r: 0 }, { t: 'pedreira', lx: 24, lz: 16, r: 0 }, { t: 'lenhador', lx: -24, lz: 16, r: 0 }, { t: 'celeiro', lx: 30, lz: -10, r: 0, obra: 3 });
const fz = C.pr[1], pd = C.pr[4];
ok(JSON.stringify(farmCidade(C)) === JSON.stringify([[1, 'milho', F('fazenda').milho], [3, 'lenha', F('lenhador').lenha], [4, 'pedra', F('pedreira').pedra]]),
  `farmam: a fazenda (milho), o primeiro lenhador e a pedreira; o 2º lenhador e o celeiro em obra não (${JSON.stringify(farmCidade(C))})`);
const t0 = Date.now(); C.t = t0;
const TETO = CIDADE.farm.teto;
s.passoCidades(t0 + 3 * H);
ok(C.pr[3].ac === 3 * F('lenhador').lenha && pd.ac === 3 * F('pedreira').pedra && fz.ac === 3 * F('fazenda').milho && !C.pr[5].ac,
  `3 h: o farm junta no prédio (${C.pr[3].ac} lenha, ${pd.ac} pedra, ${fz.ac} milho; o 2º lenhador nada)`);
ok(!bau.itens.some(Boolean), 'nada vai direto para o Baú do Clã (André 2026-12-20: "aí você tem que ir lá e colher")');
ok(JSON.stringify(s.cidadeDesenho(B).fm[1]) === JSON.stringify([3, 'lenha', F('lenhador').lenha, C.pr[3].ac]) && s.cidadeInfo(B).teto === TETO, 'o app recebe quanto tem guardado em cada prédio e o teto');
// colher (acao cidadeColher): longe não; perto vai para a mochila
const avisos = [];
const R3 = { x: B.x + C.pr[3].lx, z: B.z + C.pr[3].lz };
j.x = B.x + 200; j.z = B.z; s.colherFarm(j, B, 3, (t) => avisos.push(t));
ok(C.pr[3].ac === 15 && /Chegue perto/.test(avisos.at(-1)), 'longe do prédio não colhe');
j.prog.mochila.fill(null); j.x = R3.x; j.z = R3.z + 6;
s.cla('A', { acao: 'cidadeColher', i: 3 });
ok(!C.pr[3].ac && contar(j.prog.mochila, 'lenha') === 15, `perto: colheu para a mochila (${contar(j.prog.mochila, 'lenha')} lenha)`);
// escolher o item (acao cidadeFarm): com coisa guardada, colhe antes
s.escolherFarm(B, 4, 'minerio_ferro', (t) => avisos.push(t));
ok(!pd.mat && /Colha/.test(avisos.at(-1)), 'pedreira com pedra guardada: colha antes de trocar');
delete pd.ac;
s.cla('A', { acao: 'cidadeFarm', i: 4, k: 'minerio_ferro' });
ok(pd.mat === 'minerio_ferro' && farmDe(pd) === 'minerio_ferro', 'a pedreira farma minério de ferro');
s.escolherFarm(B, 4, 'cristal', (t) => avisos.push(t));
ok(pd.mat === 'minerio_ferro' && /não farma/.test(avisos.at(-1)), 'item fora do farm: não');
s.escolherFarm(B, 3, 'pedra', (t) => avisos.push(t));
ok(/não tem o que escolher/.test(avisos.at(-1)), 'o lenhador não escolhe');
delete fz.ac; s.escolherFarm(B, 1, 'abobora', (t) => avisos.push(t));
ok(fz.mat === 'abobora', 'a fazenda planta abóbora');
s.passoCidades(t0 + 4 * H);
ok(pd.ac === F('pedreira').minerio_ferro && fz.ac === F('fazenda').abobora, 'mais 1 h: minério de ferro e abóbora');
delete pd.ac; s.escolherFarm(B, 4, 'pedra', () => {});
ok(!('mat' in pd), 'de volta à pedra (o primeiro do farm não fica gravado)');
ok(JSON.stringify(lerCidade(JSON.parse(JSON.stringify(C))).pr[1]) === JSON.stringify(fz), 'a escolha e o guardado voltam do banco');
ok(lerCidade({ pr: [{ t: 'fazenda', lx: 1, lz: 1, cul: 'tomate' }] }).pr[0].mat === 'tomate', 'a fazenda antiga (cul) vira a escolha');
ok(lerCidade({ pr: [{ t: 'lenhador', lx: 1, lz: 1, ac: 9999 }] }).pr[0].ac === TETO, 'guardado do banco nunca passa do teto');
ok(JSON.stringify(s.cidadeDesenho(B).esc) === JSON.stringify([[1, 'abobora'], [4, 'pedra']]) && s.cidadeInfo(B).fm.length === farmCidade(C).length, `o app recebe a escolha (esc) e o farm (fm): ${JSON.stringify(s.cidadeDesenho(B).esc)}`);
// 24 h por dia até o teto; aí para e espera, sem perder (André 2026-12-20: "depois de 50 fica travado lá, não perde")
s.passoCidades(t0 + (4 + 30) * H);
ok(C.pr[3].ac === TETO && fz.ac === TETO, `30 h: parou no teto (${C.pr[3].ac} lenha, ${fz.ac} abóbora)`);
// mochila cheia: o que não cabe fica no prédio
for (let i = 0; i < j.prog.mochila.length; i++) j.prog.mochila[i] = { k: 'cristal', n: 1 };
s.colherFarm(j, B, 3, (t) => avisos.push(t));
ok(C.pr[3].ac === TETO && /Mochila cheia/.test(avisos.at(-1)), 'mochila cheia: fica tudo no prédio');
j.prog.mochila.fill(null);
// derrubar devolve o guardado ao Baú do Clã
C.pr.push({ t: 'pescador', lx: -30, lz: -10, r: 0, ac: 7 });
s.tirarPredio(B, C.pr.length - 1);
ok(contar(bau.itens, 'lambari') === 7, 'derrubou: o guardado vai para o Baú do Clã');
bau.itens.fill(null);
// a cidade da simulação antiga: o armazém (arm) volta uma vez para o Baú do Clã, em itens
const Cv = lerCidade({ pr: [], arm: { madeira: 40, pedra: 12.7, metal: 3, peixe: 50 } });
ok(JSON.stringify(Cv.dev) === JSON.stringify({ lenha: 40, pedra: 12, barra_ferro: 3 }), `armazém antigo vira itens (${JSON.stringify(Cv.dev)}); a comida some`);
C.dev = Cv.dev; s.passoCidades(t0 + 40 * H);
ok(!C.dev && contar(bau.itens, 'barra_ferro') === 3, 'e entra no Baú do Clã');
ok(!('mor' in Cv) && !('arm' in Cv) && !('ale' in Cv), 'sem moradores, armazém e Satisfação no save');
// o Bônus da cidade: cheio pela Era (sem Satisfação)
ok(JSON.stringify(bonusCidade(3)) === JSON.stringify([CIDADE.bonus.teto[3], CIDADE.bonus.critico[3]]), 'o Bônus da cidade vale cheio pela Era');
s.bonusCidadesPasso();
ok(JSON.stringify(j.cidB) === JSON.stringify(bonusCidade(2)), `o dono (Aldeia) ganha o Bônus da cidade (${JSON.stringify(j.cidB)})`);
// o modelo no chão da cidade e o sólido (só a casinha e a cerca: os canteiros se pisa)
const M = montarBase(B), pf = M.pecas.find((p) => p.m === 'cid_fazenda');
ok(!!pf, 'peça cid_fazenda no chão da cidade');
const dentro = (x, z) => M.sol.some((q) => { const dx = x - q.x, dz = z - q.z, lx = dx * q.cos - dz * q.sen, lz = dx * q.sen + dz * q.cos; return Math.abs(lx) <= q.hw && Math.abs(lz) <= q.hd; });
const [cx, cz] = naPeca(pf, 1, 0), [hx, hz] = naPeca(pf, CIDADE.fazenda.casa[0], CIDADE.fazenda.casa[1]), [gx, gz] = naPeca(pf, 3, 5);
ok(!dentro(cx, cz) && dentro(hx, hz) && !dentro(gx, gz), 'sólido: a casinha sim; o canteiro e a porteira não');

// ---------- Estábulo ----------
const npc = () => { const p = C.pr[2], [x, z] = naPeca({ x: B.x + p.lx, z: B.z + p.lz, ry: 0 }, ...CIDADE.predios.estabulo.npc); return { x, z }; };
const k2 = s.adicionarJogador('N', 'Novo', undefined, { conta: 8, progresso: { nivel: 1 } });
k2.criando = false; k2.ciente = true;
ok(!k2.prog.cavalo && k2.prog.cavMig === 1, 'conta nova: sem cavalo');
k2.prog.nivel = 12;
s.eventos.length = 0;
s.montar('N');
ok(!k2.montado && s.eventos.some((e) => e.t === 'aviso' && /Estábulo/.test(e.texto)), 'sem cavalo não monta: o aviso manda ao Estábulo');
Object.assign(k2, npc());
k2.prog.ouro = 999;
const av = [];
s.comprarCavalo(k2, (t) => av.push(t));
ok(!k2.prog.cavalo && /1000/.test(av.at(-1)), `sem ouro: "${av.at(-1)}"`);
k2.prog.ouro = 1500;
s.comprarCavalo(k2, (t) => av.push(t));
ok(k2.prog.cavalo === 1 && k2.prog.ouro === 500 && c.cofre === CIDADE.estabulo.preco, `comprou: 1000 de ouro para o cofre do clã dono (${c.cofre})`);
s.montar('N');
ok(k2.montado === 'lobo', 'com cavalo monta');
// raça de fora não compra; longe não compra
const g = s.adicionarJogador('G', 'Gelo', undefined, { conta: 9, progresso: { nivel: 20 } });
g.prog.cavalo = undefined; delete g.prog.cavalo; g.prog.raca = 'geada'; g.raca = 'geada'; g.prog.ouro = 5000;
Object.assign(g, npc());
s.comprarCavalo(g, (t) => av.push(t));
ok(!g.prog.cavalo && /raça/.test(av.at(-1)), `outra raça: "${av.at(-1)}"`);
const n3 = s.adicionarJogador('M', 'Moço', undefined, { conta: 10, progresso: { nivel: 1 } }); n3.prog.nivel = 20; n3.prog.ouro = 5000;
Object.assign(n3, npc()); n3.x += 15;
s.comprarCavalo(n3, (t) => av.push(t));
ok(!n3.prog.cavalo && /tratador/.test(av.at(-1)), 'longe do tratador: não');
Object.assign(n3, npc());
// o dono fora do jogo: o ouro fica na cidade e vai para o cofre quando ele entra
s.removerJogador('A');
s.comprarCavalo(n3, (t) => av.push(t));
ok(n3.prog.cavalo === 1 && C.ouro === CIDADE.estabulo.preco, 'dono fora: o ouro do cavalo fica guardado na cidade');
const j2 = s.adicionarJogador('A2', 'Ana', undefined, { conta: 7, progresso: j.prog });
s.passoCidades(Date.now());
ok(!C.ouro && j2.prog.cla.cofre === 2 * CIDADE.estabulo.preco, `o dono entrou: o ouro guardado foi para o cofre (${j2.prog.cla.cofre})`);
// gravado na conta
const pv = progressoValido(JSON.parse(JSON.stringify(k2.prog)));
ok(pv.cavalo === 1 && pv.cavMig === 1, 'o cavalo fica na conta');
// os bots montam como sempre (nenhuma regra nova de bot)
ok(s.temCavalo({ bot: true, prog: {} }), 'bot: monta como antes');
// o dono fora do jogo: o farm continua juntando no prédio
{ for (const p of C.pr) delete p.ac; C.t = Date.now() - 5 * 3600e3 - 1000; s.removerJogador('A2'); s.passoCidades(Date.now());
  const lh = C.pr.find((p) => p.t === 'lenhador');
  ok(lh.ac === 5 * CIDADE.predios.lenhador.farm.lenha, `dono fora 5 h: ${lh.ac} lenha guardada no Lenhador`); }
// a Carga da cidade acabou: a que sobrou nas costas ou no carrinho some na entrada (pecasVelhasCidade)
{ const n = s.adicionarJogador('V', 'Velha', undefined, { conta: 99, progresso: { nivel: 20 } });
  n.prog.pack = { k: 'cid_madeira', o: 'x' }; n.prog.carrinho = { lv: 1, comb: 0, vida: 100, packs: [{ k: 'cid_pedra' }, { k: Object.keys(PACKS)[0] }], chao: null };
  s.pecasVelhasCidade(n);
  ok(n.prog.pack === null && n.prog.carrinho.packs.length === 1 && n.prog.carrinho.packs[0].k === Object.keys(PACKS)[0], 'Carga velha da cidade some das costas e do carrinho; pack normal fica'); }
