// A Fazenda e o Estábulo da cidade (André 2026-12-19, plano aprovado: "a lógica tá perfeita... pode mandar brasa"). Fazenda:
// 6 vagas, cultivo escolhido (milho de padrão), a semente sai do Baú do Clã (no Armazém), a colheita vira grão no armazém
// da cidade; sem semente ela para e o Intendente avisa. Estábulo: o tratador (pronto e com gente) vende o cavalo por
// CIDADE.estabulo.preco para quem é da raça da cidade, o ouro vai para o cofre do clã dono; quem já montava fica com o
// cavalo; conta nova precisa comprar para montar; os bots montam como sempre.
// Uso: node ferramentas/testes/cidade-fazenda-estabulo.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, PLANTAS } from '../../shared/index.js';
import { montarBase, acharLugarBase } from '../../shared/base.js';
import { naPeca } from '../../shared/vilas.js';
import { horaCidade, rendaHora, empregosCidade, alertaCidade, graoPorSemente, lerCidade } from '../../shared/cidade.js';
import { contar, guardar, tirar, progressoValido } from '../../shared/progresso.js';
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
C.mor = 40; C.ale = 80; Object.assign(C.arm, { peixe: 80, grao: 80, carne: 80, lenha: 80 });
const bau = s.bauDaCidade(B);
ok(!!bau && Array.isArray(bau.itens), 'a cidade do jogador tem o Baú do Clã para as sementes');
bau.itens.fill(null);

// ---------- Fazenda ----------
ok(CIDADE.predios.fazenda.vagas === 6 && CIDADE.fazenda.padrao === 'milho', 'Fazenda: 6 vagas, milho de padrão');
s.sementesFazendas(B);
const fz = C.pr[1];
ok(fz.ss === 1 && empregosCidade(C).n[1] === 0, 'sem semente no Baú do Clã: a fazenda para e ninguém trabalha nela');
ok(/Fazenda parou.*milho/.test(alertaCidade(C, 2)), `o Intendente avisa: "${alertaCidade(C, 2)}"`);
guardar(bau.itens, { k: 'semente_milho', n: 20 });
s.sementesFazendas(B);
const tirou = 20 - contar(bau.itens, 'semente_milho');
ok(!fz.ss && fz.sb > 0 && tirou === fz.sb, `com semente: os fazendeiros pegam ${tirou} no Baú do Clã e a fazenda volta`);
const Em = empregosCidade(C);
ok(Em.n[1] === 6, `6 trabalhando na fazenda (${Em.n[1]})`);
const R = rendaHora(C, 'segura');
ok(R.grao > 0 && R.comida >= R.grao, `rende grão por hora: ${R.grao.toFixed(2)}`);
const grao0 = C.arm.grao, sb0 = fz.sb;
horaCidade(C, 2, 'segura');
const usou = sb0 - (fz.sb || 0);
ok(Math.abs(usou * graoPorSemente('milho') - R.grao) < 1e-6, `a semente gasta bate com o grão colhido (${usou.toFixed(3)} semente x ${graoPorSemente('milho')} grão)`);
ok(C.arm.grao > grao0 - 40 / 24 * 0.5 && C.arm.grao !== grao0, 'o grão do armazém mudou com a colheita');
// trocar o cultivo: a semente de milho que sobrou volta ao Baú do Clã
const antes = contar(bau.itens, 'semente_milho') + Math.floor(fz.sb || 0);
const avisos = [];
s.cultivoFazenda(B, 1, 'batata', (t) => avisos.push(t));
ok(fz.cul === 'batata' && contar(bau.itens, 'semente_milho') === antes, `trocou para batata; o milho guardado voltou (${avisos.join(' | ')})`);
ok(fz.ss === 1, 'sem semente de batata: parada');
guardar(bau.itens, { k: 'semente_batata', n: 10 });
s.sementesFazendas(B);
ok(!fz.ss && graoPorSemente('batata') === ((PLANTAS.batata.y[0] + PLANTAS.batata.y[1]) / 2) * CIDADE.fazenda.colhe, 'batata: rende pela média da colheita da horta');
s.cultivoFazenda(B, 1, 'milho', () => {});
ok(!('cul' in fz), 'de volta ao milho (o padrão não fica gravado)');
// guarda e lê de volta (o servidor salva a cidade)
guardar(bau.itens, { k: 'semente_milho', n: 5 });
s.sementesFazendas(B);
const lida = lerCidade(JSON.parse(JSON.stringify(C)));
ok(lida.pr[1].sb === fz.sb && lida.pr[1].t === 'fazenda', 'a semente pega fica gravada na fazenda');
// o desenho manda o cultivo e as sementes para o app
const D = s.cidadeDesenho(B);
ok(Array.isArray(D.fz) && D.fz[0][0] === 1 && D.fz[0][1] === 'milho', `desenho: fz ${JSON.stringify(D.fz)}`);
// semente de outro cultivo no Armazém (André 2026-12-20: "deixei lá uma porrada de semente... não está reconhecendo"): a
// fazenda que o jogador nunca escolheu passa a plantar o que tem semente; a escolhida não troca sozinha
delete fz.es; delete fz.cul; delete fz.sb; tirar(bau.itens, 'semente_milho', contar(bau.itens, 'semente_milho')); tirar(bau.itens, 'semente_batata', contar(bau.itens, 'semente_batata'));
guardar(bau.itens, { k: 'semente_tomate', n: 12 });
s.sementesFazendas(B);
ok(fz.cul === 'tomate' && !fz.ss && fz.sb > 0, `só tomate no Armazém: a fazenda planta tomate (${fz.cul}, ${fz.sb})`);
fz.es = 1; fz.cul = 'cenoura'; delete fz.sb; s.sementesFazendas(B);
ok(fz.cul === 'cenoura' && fz.ss === 1, 'cultivo escolhido pelo jogador: não troca sozinho');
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
// raça de fora não compra; longe não compra; Estábulo sem gente não vende
const g = s.adicionarJogador('G', 'Gelo', undefined, { conta: 9, progresso: { nivel: 20 } });
g.prog.cavalo = undefined; delete g.prog.cavalo; g.prog.raca = 'geada'; g.raca = 'geada'; g.prog.ouro = 5000;
Object.assign(g, npc());
s.comprarCavalo(g, (t) => av.push(t));
ok(!g.prog.cavalo && /raça/.test(av.at(-1)), `outra raça: "${av.at(-1)}"`);
const n3 = s.adicionarJogador('M', 'Moço', undefined, { conta: 10, progresso: { nivel: 1 } }); n3.prog.nivel = 20; n3.prog.ouro = 5000;
Object.assign(n3, npc()); n3.x += 15;
s.comprarCavalo(n3, (t) => av.push(t));
ok(!n3.prog.cavalo && /tratador/.test(av.at(-1)), 'longe do tratador: não');
Object.assign(n3, npc()); C.pr[2].q = 0;
s.comprarCavalo(n3, (t) => av.push(t));
ok(!n3.prog.cavalo, 'Estábulo sem tratador (vaga fechada): não vende');
delete C.pr[2].q;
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
