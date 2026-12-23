// Cidade viva parte 4 (André 2026-12-18: "a taverna com um NPC que a cidade abastece", "na praça um brinquedo pra
// sentar"): a taverna pronta é de entrar (a Mesa do Clã e o balcão lá dentro; o taverneiro é enfeite desde 2026-12-20). Na praça e nas mesas da taverna dá para sentar (kk_banco / kk_sentado); andar para longe levanta. Sem rede.
// Uso: node ferramentas/testes/cidade-taverna.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio } from '../../shared/cidade.js';
import { lugaresMesa } from '../../shared/jantar.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); return !!c; };

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null); s.passoBasesNpc();
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), C = B.cidade;
B.nv = 3; delete C.gov; C.pr = [];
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
ok(D.pecas.filter((q) => q.m === 'mesas_bar' && Math.hypot(q.x - tv.x, q.z - tv.z) < 4).length === 1, 'as mesinhas de bar do clã lá dentro (André 2026-12-19: o jantar do clã é na Taverna; 2026-12-21: mesinhas no lugar da mesa de palácio)');
ok(D.pecas.filter((q) => q.m === 'banco').length === CIDADE.predios.praca.bancos.length, 'os bancos da praça');

// sentar
const praca = D.pecas.find((q) => q.m === 'banco');
a.x = praca.x + 0.5; a.z = praca.z;
s.pack('A', { acao: 'cidadeSentar' });
ok(a.banco && Math.hypot(a.banco.x - praca.x, a.banco.z - praca.z) < 0.05 && ev.some((e) => e.t === 'jantarSentar' && e.banco === 1), 'senta no banco da praça');
a.x = a.banco.x; a.z = a.banco.z; s.passoBanco(a);
ok(a.anim === 'kk_banco', 'sentado: kk_banco para os outros');
a.x += 3; s.passoBanco(a);
ok(!a.banco && ev.some((e) => e.t === 'jantarSentar' && e.sai === 1), 'andou para longe: levantou');
const m0 = D.pecas.find((q) => q.m === 'mesas_bar' && Math.hypot(q.x - tv.x, q.z - tv.z) < 4); // as mesinhas de bar (André 2026-12-21)
const { x: sx, z: sz } = lugaresMesa({ ...m0, bar: 1 })[3];
ok(s.bancosCidade(B).filter((q) => q.mesa).length === 14, 'os 14 banquinhos da Taverna para sentar (6 no balcão, 8 nas mesinhas)');
a.x = sx; a.z = sz;
s.pack('A', { acao: 'cidadeSentar' });
ok(a.banco?.mesa && Math.hypot(a.banco.x - sx, a.banco.z - sz) < 0.05, 'senta à mesa da taverna');
s.passoBanco(a);
ok(a.anim === 'kk_sentado', 'à mesa: kk_sentado (as mãos no tampo)');
const bancoMesa = D.sol.some((o) => !o.piso && Math.abs((sx - o.x) * o.cos - (sz - o.z) * o.sen) <= o.hw && Math.abs((sx - o.x) * o.sen + (sz - o.z) * o.cos) <= o.hd);
ok(!bancoMesa, 'o lugar da mesa não fica dentro de um sólido');
s.pack('A', { acao: 'cidadeSentar', r: 'sai' });
ok(!a.banco, 'levantar');
