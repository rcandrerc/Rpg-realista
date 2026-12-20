// A Ferraria e a Vendinha da cidade (André 2026-12-19: "um ferreiro e um vendedor de sementes... uma vendinha para eu
// colocar na cidade... pré-requisitos para evoluir", porque as cidades NPC vão sumir): prontas e com gente, o ferreiro
// conserta e compra itens e o vendedor vende a loja (sementes, poções) para qualquer um; as duas são exigidas para a Vila;
// o líder bot constrói as duas quando a Era pede; o modelo do prédio vai para o chão da cidade.
// Uso: node ferramentas/testes/cidade-ferraria-venda.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE, LOJA } from '../../shared/index.js';
import { montarBase } from '../../shared/base.js';
import { naPeca } from '../../shared/vilas.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana', undefined, { conta: 7 });
j.criando = false; j.ciente = true; j.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Vila' });
const c = j.prog.cla; c.nv = 2; c.cofre = 1e6;
const K = s.chaveBase(j);
s.basesCla[K] = { k: K, x: 760, z: 100, raca: 'chama', n: c.n, dono: j.conta, nomeDono: 'Ana', nv: 2, taxa: Date.now(), c: Date.now(), donos: {} };
const B = s.basesCla[K], C = s.cidadeDe(B);
delete C.gov;

// a Aldeia não vira Vila sem as duas
C.pr = [{ t: 'armazem', lx: 0, lz: -14, r: 0 }];
C.mor = 40; C.ale = 80; Object.assign(C.arm, { peixe: 50, grao: 50, carne: 50, lenha: 50 });
let f = s.faltaEraCidade(B) || '';
ok(/ferraria/.test(f) && /vendinha/.test(f), `Aldeia sem elas: "${f}"`);
C.pr.push({ t: 'ferraria', lx: 16, lz: 0, r: 0 }, { t: 'venda', lx: -16, lz: 0, r: 0 });
f = s.faltaEraCidade(B) || '';
ok(!/ferraria|vendinha/.test(f), `com as duas prontas e com gente: "${f}"`);
C.pr[1].obra = 3;
ok(/ferraria/.test(s.faltaEraCidade(B) || ''), 'em obra não conta');
delete C.pr[1].obra;

// o NPC: perto, pronto e com gente = faz o que o Tomás e a Rosa fazem
const npc = (t) => { const p = C.pr.find((q) => q.t === t), [x, z] = naPeca({ x: B.x + p.lx, z: B.z + p.lz, ry: 0 }, ...CIDADE.predios[t].npc); return { x, z: z + 2 }; };
Object.assign(j, npc('venda'));
ok(s.pertoDaLoja(j) && !s.pertoDeQuemConserta(j), 'perto do vendedor: compra na loja');
const semente = LOJA.findIndex((o) => o.k.startsWith('semente_'));
j.prog.ouro = 1000; j.prog.mochila = j.prog.mochila.map(() => null);
s.item('A', { acao: 'comprar', i: semente, n: 3 });
ok(j.prog.mochila.some((x) => x?.k === LOJA[semente].k && x.n === 3), `comprou ${LOJA[semente].k} com o vendedor da cidade`);
Object.assign(j, npc('ferraria'));
ok(s.pertoDeQuemConserta(j) && s.pertoDeQuemCompra(j) && !s.pertoDaLoja(j), 'perto do ferreiro: conserta e compra itens');
j.x += 12;
ok(!s.pertoDeQuemConserta(j), 'longe do ferreiro: não');
Object.assign(j, npc('ferraria'));
C.mor = 0; // ninguém trabalhando
ok(!s.pertoDeQuemConserta(j), 'sem gente na Ferraria: o ferreiro não atende');
C.mor = 40;
// de outro clã também atende (é público)
ok(!!s.oficioCidadePerto(j.x, j.z, 'ferreiro', 4), 'atende qualquer um');

// o modelo vai para o chão da cidade (o app desenha a Ferraria aberta e a Vendinha)
const M = montarBase(B), ms = M.pecas.map((p) => p.m);
ok(ms.includes('cid_ferraria') && ms.includes('cid_venda'), `peças da cidade: ${ms.filter((m) => /ferraria|venda/.test(m)).join(', ')}`);
C.pr[1].obra = 3;
ok(montarBase(B).pecas.some((p) => p.m === 'cid_ferraria_obra'), 'em obra: a Ferraria em obra');
delete C.pr[1].obra;

// o líder bot: na Aldeia, com o armazém pagando, constrói a Ferraria e a Vendinha
C.pr = [{ t: 'armazem', lx: 0, lz: -14, r: 0 }, { t: 'poco', lx: 14, lz: 14, r: 0 }, { t: 'lenhador', lx: -14, lz: 14, r: 0 }, { t: 'pedreira', lx: 22, lz: -6, r: 0 }, { t: 'pescador', lx: -22, lz: -6, r: 0 }];
C.abrigo0 = 999; C.mor = 6; C.esp = {}; C.ped = null;
Object.assign(C.arm, { madeira: 500, pedra: 500, metal: 50 });
for (let i = 0; i < 2; i++) s.obraBotCidade(B), C.pr.forEach((p) => delete p.obra);
const tipos = C.pr.map((p) => p.t);
ok(tipos.includes('ferraria') && tipos.includes('venda'), `bot construiu as duas (${tipos.join(', ')})`);

// a casinha (recall) com cidade: dentro da Casa do Governador, não no Armazém (André 2026-12-19)
{
  s.basesDesenho = { ...(s.basesDesenho || {}), [K]: montarBase(B) };
  const d = s.destinoCasa(j), [gx, gz] = CIDADE.governador.chegada;
  ok(d.base && d.x === B.x + gx && d.z === B.z + gz, `recall: dentro da Casa do Governador (${d.x - B.x}, ${d.z - B.z})`);
}
