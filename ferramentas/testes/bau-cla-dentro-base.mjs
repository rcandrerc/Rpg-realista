// André 2026-12-03: "quando eu tô dentro do clã, tudo que tiver no Baú do Clã eu consigo craftar, mexer nos fornos... e a
// opção Criar também, mesmo que não seja na bancada; mas tem que estar dentro do clã". Dentro da área da própria base
// (centro do nível + lotes abertos) o Baú do Clã vale como mochila em qualquer lugar e o Criar vale longe da bigorna/bancada.
// Fora da área, tudo como antes. Mesma regra para jogador e bot.
// Uso: node ferramentas/testes/bau-cla-dentro-base.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { RECEITAS, CONSTRUCOES, ITENS } from '../../shared/dados.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = (e) => e.filter((x) => x.t === 'aviso').map((x) => x.texto).join(' | ');
const contar = (l, k) => (l || []).reduce((t, o) => t + (o?.k === k ? o.n || 1 : 0), 0);
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' }); ev(); // Nv 3+ não funda na zona segura (André 2026-12-24): evolui depois, só no teste
const B = s.baseDe(a); a.prog.cla.nv = B.nv = 4; s.refazerBases();
s.cidadeDe(B).pr.push({ t: 'forja', lx: -12, lz: -1, r: 0 }); s.refazerBases(); // a forja agora é prédio da cidade (23/12): aqui, uma pronta
const D = s.basesDesenho[B.k];
ok(!!B && !!D?.forja, 'base Nv 4 com forja');
const BC = s.bauDoCla({ conta: a.conta }); ok(!!BC, 'tem Baú do Clã');
BC.itens.fill(null); BC.itens[0] = { k: 'barra_ferro', n: 3 }; BC.itens[1] = { k: 'lenha', n: 2 };
a.prog.mochila = a.prog.mochila.map(() => null);
// num canto da base, longe da forja (mais de 6 m)
const hc = D.centro / 2 - 1.5; let canto = null;
for (const [dx, dz] of [[-hc, -hc], [hc, -hc], [-hc, hc], [hc, hc]]) { const p = { x: B.x + dx, z: B.z + dz }; if (Math.hypot(p.x - D.forja.x, p.z - D.forja.z) > 6) { canto = p; break; } }
a.x = canto.x; a.z = canto.z;
ok(!!s.dentroDaBaseCla(a), 'no canto está dentro da área do clã');
ok(!s.forjaBasePerto(a) && !s.bancadaBasePerto(a), 'longe da forja e da bancada');
ok(!!s.bauNaMesa(a), 'o Baú do Clã vale em qualquer lugar dentro da base');
ok(s.matContar(a, 'barra_ferro') === 3, 'conta o material do Baú do Clã');
// André 2026-12-03 (depois): o que é feito NA bigorna/bancada só de perto, como sempre
ok(/bigorna/.test(s.motivoReceita(a, RECEITAS.espada).motivo), 'longe da bigorna, dentro da base: espada não sai');
// o Criar que não pede estação (peça de construção sem bancada): em qualquer lugar da base, gastando o Baú do Clã
{
  const k = Object.keys(CONSTRUCOES).find((x) => !CONSTRUCOES[x].bancada && !CONSTRUCOES[x].nivel && !CONSTRUCOES[x].ouro && Object.keys(CONSTRUCOES[x].custo || {}).length && !s.motivoFabricar({ ...a, prog: { ...a.prog, mochila: a.prog.mochila.map(() => null) } }, x)?.startsWith?.(ITENS['obra_' + x]?.nome || '#'));
  BC.itens.fill(null); Object.entries(CONSTRUCOES[k].custo).forEach(([m, n], i) => { BC.itens[i] = { k: m, n }; });
  s.fabricarUm('A', k); const e = ev();
  ok(contar(a.prog.mochila, 'obra_' + k) === 1 && BC.itens.every((o) => !o), `criou ${k} (sem bancada) longe de tudo, com o Baú do Clã: ` + avisos(e));
  ok(e.some((x) => x.t === 'matcla'), 'avisa o app do novo saldo');
}
// colado na bigorna da forja: cria a espada com o Baú do Clã
a.x = D.forja.x; a.z = D.forja.z; BC.itens[0] = { k: 'barra_ferro', n: 3 }; BC.itens[1] = { k: 'lenha', n: 2 };
s.criar('A', { r: 'espada' }); let e = ev();
ok(contar(a.prog.mochila, 'espada') === 1 && contar(BC.itens, 'barra_ferro') === 0, 'na bigorna cria a espada gastando o Baú do Clã: ' + avisos(e));
a.x = canto.x; a.z = canto.z;
// barras continuam só na fornalha
ok(/fornalha/.test(s.motivoReceita(a, { prof: 'fer', faz: 'barra_ferro', usa: { minerio_ferro: 3, lenha: 1 }, vigor: 1, nivel: 1 }).motivo), 'barras seguem só na fornalha');
// fora da base: nada muda
a.x = B.x + D.centro + 40; a.z = B.z + D.centro + 40;
ok(!s.dentroDaBaseCla(a) && s.bauNaMesa(a) === null, 'fora da base não usa o Baú do Clã');
BC.itens[0] = { k: 'barra_ferro', n: 3 }; BC.itens[1] = { k: 'lenha', n: 2 };
s.criar('A', { r: 'espada' }); e = ev();
ok(contar(a.prog.mochila, 'espada') === 1 && contar(BC.itens, 'barra_ferro') === 3, 'fora da base não cria nem gasta o Baú: ' + avisos(e));
// base Nv 1-3 sem forja e sem bancada: dentro da base não inventa estação, mas o Baú vale
a.x = canto.x; a.z = canto.z; const forja = D.forja; D.forja = null;
ok(s.estacaoPerto(a, { prof: 'fer', faz: 'espada', usa: {}, vigor: 1, nivel: 1 }) === null, 'sem bigorna na base não cria espada de longe');
ok(!!s.bauNaMesa(a), 'mas o Baú do Clã continua valendo');
D.forja = forja;
// outro clã: não usa a minha base
const b = s.adicionarJogador('B', 'Bia', undefined, { conta: 2 });
b.criando = false; b.x = canto.x; b.z = canto.z;
ok(!s.dentroDaBaseCla(b) && s.bauNaMesa(b) === null, 'quem não é do clã não usa o Baú dentro da base alheia');
// bot (mesma regra): o líder do clã bot dentro da base dele usa o Baú do clã bot
{
  const s5 = new Simulacao(MAPA_CLAREIRA);
  s5.passoClasNpc(); s5.passoBasesNpc();
  const dario = s5.amigosIa.find((x) => x.AMIGA.id === 'dario'), Bd = s5.basesCla.nchama;
  if (dario && !dario.amiga) dario.amigaEntrar(null, false);
  const j = dario?.amiga;
  ok(!!Bd && !!j, 'Dario e a base da Flame Guard');
  if (Bd && j) {
    j.x = Bd.x; j.z = Bd.z;
    const Dn = s5.dentroDaBaseCla(j), Bb = s5.bauNaMesa(j);
    ok(!!Dn && Dn.B.k === Bd.k, 'o bot líder está dentro da base do clã dele');
    ok(!!Bb && Bb.itens === s5.bauDoCla(Dn.K).itens, 'o bot usa o Baú do clã dentro da base');
    j.x = Bd.x + 300; j.z = Bd.z + 300;
    ok(s5.bauNaMesa(j) === null, 'fora da base o bot não usa o Baú');
  }
}
