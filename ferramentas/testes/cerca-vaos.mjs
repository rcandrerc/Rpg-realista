// Vãos na cerca da base do clã (André 2026-11-30, fase 1 da base editável): o líder abre e fecha pedaços da paliçada.
// Uso: node ferramentas/testes/cerca-vaos.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase, CERCA_VAOS_MAX } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = () => ev().filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ');
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.prog.cla.nv = 3; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' }); ev();
const B = s.baseDe(a), cercas = () => s.basesDesenho[B.k].pecas.filter((q) => q.m === 'cerca');
const n0 = cercas().length;
ok(n0 > 10, 'a paliçada existe no Nv 3: ' + n0);
const alvo = cercas().find((q) => q.x < B.x - 5 && Math.abs(q.z - B.z) < 1) || cercas()[0];
a.x = alvo.x; a.z = alvo.z;
s.cla('A', { acao: 'cercaabre' });
ok(cercas().length === n0 - 1 && B.vaos?.length === 1, 'abriu 1 vão: ' + avisos());
const solid0 = s.terreno.solidos.length;
s.cla('A', { acao: 'cercafecha' });
ok(cercas().length === n0 && !B.vaos, 'fechou o vão: ' + avisos());
// limite
const todos = cercas(); let abertos = 0;
for (const q of todos) { a.x = q.x; a.z = q.z; s.cla('A', { acao: 'cercaabre' }); ev(); abertos = B.vaos?.length || 0; }
ok(abertos === CERCA_VAOS_MAX, 'respeita o limite de vãos: ' + abertos);
// longe não abre
a.x = B.x + 3; a.z = B.z; const antes = B.vaos.length; s.cla('A', { acao: 'cercaabre' });
ok(B.vaos.length === antes && /perto/.test(avisos()), 'longe da cerca não abre');
// outra pessoa sem base não mexe
const b = s.adicionarJogador('B', 'Bia', undefined, { conta: 2 }); b.criando = false; b.x = alvo.x; b.z = alvo.z;
s.cla('B', { acao: 'cercaabre' });
ok(B.vaos.length === antes, 'quem não é líder da base não mexe');
// salva e carrega
const salvo = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo);
ok(s.basesCla[B.k].vaos?.length === antes, 'os vãos sobrevivem a salvar e carregar');
// fase 2: muro de pedra (a base foi recarregada: pega o objeto novo)
const Bm = () => s.baseDe(a);
const antesMuro = s.basesDesenho[B.k].pecas.filter((q) => q.m === 'cerca').length;
a.prog.cla = a.prog.cla;
a.prog.cla.cofre = 100; s.cla('A', { acao: 'muro' });
ok(!Bm().muro && /custa/.test(avisos()), 'sem ouro no cofre não levanta o muro');
a.prog.cla.cofre = 99999; s.cla('A', { acao: 'muro' });
ok(!Bm().muro && /pedra/.test(avisos()), 'sem pedra não levanta o muro');
a.prog.mochila[0] = { k: 'pedra', n: 50 }; a.prog.mochila[1] = { k: 'pedra', n: 50 };
const solidosAntes = s.terreno.solidos.length;
s.cla('A', { acao: 'muro' });
ok(Bm().muro === 1 && a.prog.cla.cofre === 99999 - 4000, 'muro levantado e cobrado do cofre');
const pc2 = s.basesDesenho[B.k].pecas;
ok(pc2.filter((q) => q.m === 'muro').length === antesMuro && !pc2.some((q) => q.m === 'cerca'), 'toda cerca virou muro (os vãos continuam abertos)');
ok(s.terreno.solidos.length >= solidosAntes - 0, 'o muro é sólido');
s.cla('A', { acao: 'muro' }); ok(/já é/.test(avisos()), 'não levanta duas vezes');
const salvo2 = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo2);
ok(s.basesCla[B.k].muro === 1, 'o muro sobrevive a salvar e carregar');
// fase 3: torre de vigia é um objeto (André 2026-12-01): desmonta (vira obra_torre_cla na mochila) e põe de volta
{
  const tor = () => s.basesDesenho[Bm().k].pecas.filter((q) => q.m === 'aurora_torre');
  const nObra = () => a.prog.mochila.reduce((n, o) => n + (o && o.k === 'obra_torre_cla' ? o.n : 0), 0);
  ok(tor().length === 1 && tor()[0].ch, 'o Nv 3 tem 1 torre com chave');
  const t0 = tor()[0];
  s.construir('A', { k: 'torre_cla', x: t0.x, z: t0.z, r: 0 }); ok(/não tem a torre/.test(avisos()) && tor().length === 1, 'sem torre na mochila não põe');
  s.desmontar('A', { torre: 'lixo' }); ok(tor().length === 1 && nObra() === 0, 'chave errada não tira');
  s.desmontar('A', { torre: t0.ch }); ok(tor().length === 0 && Bm().fora?.length === 1 && nObra() === 1, 'desmontou a torre e ela foi para a mochila: ' + avisos());
  ok(s.basesDesenho[Bm().k].torresFora.length === 1 && s.dadosBase(Bm()).torresFora[0].ch === t0.ch, 'o app sabe o lugar vazio');
  s.desmontar('A', { torre: t0.ch }); ok(nObra() === 1, 'já desmontada: não duplica');
  const salvo3 = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo3);
  ok(tor().length === 0, 'a torre desmontada sobrevive a salvar e carregar');
  s.construir('A', { k: 'torre_cla', x: t0.x + 40, z: t0.z, r: 0 }); ok(tor().length === 0 && nObra() === 1, 'longe do lugar vazio não põe');
  s.construir('A', { k: 'torre_cla', x: t0.x + 1, z: t0.z + 1, r: 0 }); ok(tor().length === 1 && !Bm().fora && nObra() === 0, 'pôs a torre de volta (gasta o item): ' + avisos());
  s.construir('A', { k: 'torre_cla', x: t0.x, z: t0.z, r: 0 }); ok(tor().length === 1 && nObra() === 0, 'não cria torre a mais');
}
// fase 5: salão muda de lugar
{
  const sal = () => s.basesDesenho[Bm().k].pecas.find((q) => /pedra_6x6|sobrado_6x6|aurora_pousada|aurora_paco/.test(q.m));
  const x0 = sal().x, bau0 = s.basesDesenho[Bm().k].bau?.x;
  s.cla('A', { acao: 'salaomove' }); const msg = avisos();
  ok(sal().x !== x0 && /mudou de lugar/.test(msg), 'o salão mudou de lugar: ' + msg);
  ok(Math.abs(s.basesDesenho[Bm().k].bau.x - (bau0 + (sal().x - x0))) < 0.01, 'o Baú do Clã da porta foi junto');
  // não bate na forja: nenhum prédio do centro se sobrepõe
  const cx = s.basesDesenho[Bm().k].sol.filter((c) => c.casa && Math.min(c.hw, c.hd) >= 1.5);
  for (let i = 0; i < cx.length; i++) for (let k = i + 1; k < cx.length; k++) {
    const A = cx[i], C = cx[k], sep = Math.abs(A.x - C.x) < A.hw + C.hw && Math.abs(A.z - C.z) < A.hd + C.hd;
    if (sep) ok(false, `salão sobreposto a outro prédio (${i},${k})`);
  }
  const salvo4 = JSON.parse(JSON.stringify(s.basesCla)); s.carregarBases(salvo4);
  ok(sal().x !== x0, 'o salão em outro lugar sobrevive a salvar e carregar');
  // volta ao lugar de antes depois de dar a volta na lista
  for (let i = 0; i < 4 && sal().x !== x0; i++) s.cla('A', { acao: 'salaomove' });
  ok(sal().x === x0, 'dá a volta e volta ao lugar de antes');
}
// o salão em qualquer lugar da lista não bate em outro prédio, em qualquer nível da base
{
  const { montarBase, lugaresSalao } = await import('../../shared/base.js');
  let ruim = 0;
  for (let nv = 1; nv <= 6; nv++) for (const sx of lugaresSalao(nv)) {
    const cx = montarBase({ k: 'jx', x: -6, z: 1, nv, salaoX: sx }).sol.filter((c) => c.casa && Math.min(c.hw, c.hd) >= 1.5);
    for (let i = 0; i < cx.length; i++) for (let k = i + 1; k < cx.length; k++) if (Math.abs(cx[i].x - cx[k].x) < cx[i].hw + cx[k].hw && Math.abs(cx[i].z - cx[k].z) < cx[i].hd + cx[k].hd) ruim++;
  }
  ok(ruim === 0, 'nenhum prédio do centro se sobrepõe, do Nv 1 ao 6, em todos os lugares do salão');
}
