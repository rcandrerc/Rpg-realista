// Comércio entre cidades (parte 9, plano 17/12 seção 8): o líder faz uma Carga na Casa do Governador (sai do armazém),
// leva nas costas e vende na Casa do Governador de OUTRA cidade da mesma raça; o cofre dela paga o preço dela (caro
// quando falta, barato quando sobra) ao cofre do clã de origem e o recurso entra no armazém dela. Mercador não compra
// carga; Geada e Chama não comerciam. Sem rede.
// Uso: node ferramentas/testes/cidade-comercio.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, CLAS_NPC } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { fatorPrecoCidade, precoCargaCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const M = CIDADE.comercio;

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), C = B.cidade;
delete C.gov; C.mor = 10; C.arm.madeira = 100;
let av = ''; const ev0 = s.evento.bind(s); s.evento = (e) => { if (e?.t === 'aviso' && e.para === 'A') av = e.texto; return ev0(e); };

// preço: falta = caro, sobra = barato
const Cx = { mor: 10, arm: { madeira: 0 } };
ok(fatorPrecoCidade(Cx, 'madeira') === M.caro, `sem madeira: ${M.caro}x`);
Cx.arm.madeira = M.cheio.outros * 2;
ok(fatorPrecoCidade(Cx, 'madeira') === M.barato, `madeira sobrando: ${M.barato}x`);

// fazer a carga longe da casa: não
a.x = B.x + 30;
s.pack('A', { acao: 'cidadeCarga', r: 'madeira' });
ok(!a.prog.pack && /Chegue perto/.test(av), 'longe da Casa do Governador não faz carga');
a.x = B.x + 3; a.z = B.z + 3;
s.pack('A', { acao: 'cidadeCarga', r: 'pedra' });
ok(!a.prog.pack && /não tem/.test(av), 'sem pedra no armazém não faz');
s.pack('A', { acao: 'cidadeCarga', r: 'madeira' });
ok(a.prog.pack?.k === 'cid_madeira' && a.prog.pack.cb === B.k && C.arm.madeira === 100 - M.carga, `carga de madeira nas costas, ${M.carga} saiu do armazém`);

// vender na própria cidade: não
s.pack('A', { acao: 'cidadeVender' });
ok(a.prog.pack && /saiu daqui/.test(av), 'na própria cidade não vende');

// mercador não compra
const merc = (s.mapa.npcs || []).find((n) => n.funcao === 'pack');
a.x = merc.x + 1; a.z = merc.z;
s.pack('A', { acao: 'entregar', npc: merc.id, de: 'costas' });
ok(a.prog.pack && /Governador/.test(av), 'o mercador de pack não compra Carga da cidade');

// cidade bot da Geada: não comercia
const G = CLAS_NPC.find((c) => c.raca === 'geada'), BG = s.baseDoClaNpc(G);
a.x = BG.x + 2; a.z = BG.z + 2;
s.pack('A', { acao: 'cidadeVender' });
ok(a.prog.pack && /não comerciam/.test(av), 'Chama não vende para a Geada');

// cidade bot da Chama: compra
const Ch = CLAS_NPC.find((c) => c.raca === 'chama'), BC = s.baseDoClaNpc(Ch), CC = s.cidadeDe(BC), E = s.clasNpc[Ch.id];
delete CC.gov; CC.arm.madeira = 0; E.cofre = 50000;
const preco = precoCargaCidade(CC, 'madeira'), cofreA = a.prog.cla.cofre | 0;
ok(preco === Math.round(M.preco.madeira * M.carga * M.caro), `cidade sem madeira paga caro: ${preco}`);
a.x = BC.x + 2; a.z = BC.z + 2;
s.pack('A', { acao: 'cidadeVender' });
ok(!a.prog.pack && CC.arm.madeira === M.carga && E.cofre === 50000 - preco && (a.prog.cla.cofre | 0) === cofreA + preco, 'vendeu: o cofre do bot pagou, o armazém dele recebeu, o ouro foi para o cofre do clã');
ok(s.cidadeDesenho(BC).pc.madeira < preco, 'com madeira guardada, o preço da cidade cai (o app mostra)');

// cofre sem ouro: não compra
a.x = B.x + 3; a.z = B.z + 3; C.arm.madeira = 100;
s.pack('A', { acao: 'cidadeCarga', r: 'madeira' });
a.x = BC.x + 2; a.z = BC.z + 2; E.cofre = 1;
s.pack('A', { acao: 'cidadeVender' });
ok(a.prog.pack && /não tem/.test(av), 'cofre da cidade sem ouro: não compra');
