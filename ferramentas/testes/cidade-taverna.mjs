// Cidade viva parte 4 (André 2026-12-18: "a taverna com um NPC que a cidade abastece", "na praça um brinquedo pra
// sentar"): a taverna pronta é de entrar (mesas e barris lá dentro) e o taverneiro serve pratos feitos com a comida do
// armazém da cidade: o clã dono come de graça, quem é de fora paga para o cofre da cidade, e a reserva dos moradores não
// se vende. Na praça e nas mesas da taverna dá para sentar (kk_banco / kk_sentado); andar para longe levanta. Sem rede.
// Uso: node ferramentas/testes/cidade-taverna.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, ITENS } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio } from '../../shared/cidade.js';
import { naPeca } from '../../shared/vilas.js';
import { contar } from '../../shared/progresso.js';
import { lugaresMesa } from '../../shared/jantar.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); return !!c; };
const V = CIDADE.taverna;

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), C = B.cidade;
B.nv = 3; delete C.gov; C.mor = 10; C.pr = []; Object.assign(C.arm, { madeira: 500, pedra: 500, peixe: 40, grao: 40, carne: 40 });
let av = ''; const ev = []; const ev0 = s.evento.bind(s); s.evento = (e) => { if (e?.para === 'A') { ev.push(e); if (e.t === 'aviso') av = e.texto; } return ev0(e); };

// a taverna e a praça prontas, cada uma num lugar livre
const por = (t, r) => {
  for (let d = 14; d <= 30; d += 2) for (let k = 0; k < 24; k++) {
    const lx = Math.round(Math.cos(k / 24 * 6.283) * d), lz = Math.round(Math.sin(k / 24 * 6.283) * d);
    if (!motivoPredio(B, t, lx, lz, r)) { s.porPredio(B, { t, x: B.x + lx, z: B.z + lz, r }); const p = C.pr.find((q) => q.t === t && q.lx === lx && q.lz === lz); if (p) { delete p.obra; return p; } }
  }
  return null;
};
const pt = por('taverna', 1), pp = por('praca', 0);
ok(pt && pp, 'taverna (girada) e praça postas e prontas');
s.refazerBases();
const D = s.basesDesenho[B.k], Tt = CIDADE.predios.taverna;
const tv = D.pecas.find((q) => q.m === Tt.m && Math.abs(q.x - (B.x + pt.lx)) < 0.01 && Math.abs(q.z - (B.z + pt.lz)) < 0.01);
ok(tv, 'a taverna é a casa de entrar');
ok(D.pecas.filter((q) => q.m === 'mesa_cla' && Math.hypot(q.x - tv.x, q.z - tv.z) < 4).length === 1, 'a Mesa do Clã lá dentro (André 2026-12-19: o jantar do clã é na Taverna)');
ok(D.pecas.filter((q) => q.m === 'banco').length === CIDADE.predios.praca.bancos.length, 'os bancos da praça');

// o taverneiro
const [tx, tz] = naPeca({ x: tv.x, z: tv.z, ry: tv.ry }, ...Tt.dentro.taverneiro);
const comer = (k) => s.pack('A', { acao: 'cidadeTaverna', r: k });
a.x = tv.x + 20; a.z = tv.z;
comer('peixe_assado');
ok(/Chegue perto/.test(av) && !contar(a.prog.mochila, 'peixe_assado'), 'longe do taverneiro não serve');
a.x = tx; a.z = tz + 1;
const peixe0 = C.arm.peixe, ouro0 = a.prog.ouro;
comer('peixe_assado');
ok(contar(a.prog.mochila, 'peixe_assado') === 1 && C.arm.peixe === peixe0 - V.pratos.peixe_assado.peixe && a.prog.ouro === ouro0, `o clã dono come de graça; saiu ${V.pratos.peixe_assado.peixe} peixe do armazém`);
comer('ensopado');
ok(contar(a.prog.mochila, 'ensopado') === 1, 'ensopado (carne + grão)');
const po0 = contar(a.prog.mochila, 'pocao');
comer('pocao');
ok(contar(a.prog.mochila, 'pocao') === po0, 'só os pratos da taverna');
// a reserva dos moradores
Object.assign(C.arm, { peixe: 3, grao: 2, carne: 2 });
comer('peixe_assado');
ok(/moradores/.test(av) && contar(a.prog.mochila, 'peixe_assado') === 1, 'não vende a comida da reserva dos moradores');
Object.assign(C.arm, { peixe: 40, grao: 40, carne: 40 });
// quem é de fora paga para o cofre da cidade
const b = s.adicionarJogador('Bb', 'Bia', undefined, { conta: 2 });
b.criando = false; b.ciente = true; b.prog.ouro = 1000; b.x = tx; b.z = tz + 1;
const cofre0 = a.prog.cla.cofre | 0, preco = Math.ceil(ITENS.pao_milho.venda * V.paga);
s.pack('Bb', { acao: 'cidadeTaverna', r: 'pao_milho' });
ok(contar(b.prog.mochila, 'pao_milho') === 1 && b.prog.ouro === 1000 - preco && (a.prog.cla.cofre | 0) === cofre0 + preco, `quem é de fora paga ${preco} para o cofre da cidade`);
b.x = 9999;

// sentar
const praca = D.pecas.find((q) => q.m === 'banco');
a.x = praca.x + 0.5; a.z = praca.z;
s.pack('A', { acao: 'cidadeSentar' });
ok(a.banco && Math.hypot(a.banco.x - praca.x, a.banco.z - praca.z) < 0.05 && ev.some((e) => e.t === 'jantarSentar' && e.banco === 1), 'senta no banco da praça');
a.x = a.banco.x; a.z = a.banco.z; s.passoBanco(a);
ok(a.anim === 'kk_banco', 'sentado: kk_banco para os outros');
a.x += 3; s.passoBanco(a);
ok(!a.banco && ev.some((e) => e.t === 'jantarSentar' && e.sai === 1), 'andou para longe: levantou');
const m0 = D.pecas.find((q) => q.m === 'mesa_cla' && Math.hypot(q.x - tv.x, q.z - tv.z) < 4);
const { x: sx, z: sz } = lugaresMesa(m0)[3];
ok(s.bancosCidade(B).filter((q) => q.mesa).length === 8, 'os 8 lugares da Mesa do Clã para sentar');
a.x = sx; a.z = sz;
s.pack('A', { acao: 'cidadeSentar' });
ok(a.banco?.mesa && Math.hypot(a.banco.x - sx, a.banco.z - sz) < 0.05, 'senta à mesa da taverna');
s.passoBanco(a);
ok(a.anim === 'kk_sentado', 'à mesa: kk_sentado (as mãos no tampo)');
const bancoMesa = D.sol.some((o) => !o.piso && Math.abs((sx - o.x) * o.cos - (sz - o.z) * o.sen) <= o.hw && Math.abs((sx - o.x) * o.sen + (sz - o.z) * o.cos) <= o.hd);
ok(!bancoMesa, 'o lugar da mesa não fica dentro de um sólido');
s.pack('A', { acao: 'cidadeSentar', r: 'sai' });
ok(!a.banco, 'levantar');
// em obra: sem taverneiro
pt.obra = 2; s.refazerBases();
a.x = tx; a.z = tz + 1;
comer('peixe_assado');
ok(/Chegue perto/.test(av), 'taverna em obra não serve');
