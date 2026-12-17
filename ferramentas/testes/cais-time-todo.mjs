// André 2026-12-07 ("meu carrinho cheio de pack, mandava meus recrutas levarem pro mercante... agora travam"):
// 4 recrutas com "Time todo": carrinho cheio no cais -> porão do mercante atracado, e de volta. Ninguém pode travar.
// Uso: node ferramentas/testes/cais-time-todo.mjs
// Variáveis (rodada à mão): CAIS=id, TERRA=1 (proa pra terra), ONDE=cais (André no cais), ESPERA=s (time segue antes),
// LONGE=m (recrutas longe), CARRO=m (carrinho em terra), SOLTO=m (navio fora do lugar), DBG=1 (passo a passo)
// VAGA=1..5 (píer em pente, André 2026-12-16: a vaga do navio; o carrinho fica em terra, antes dos frades: CARRO padrão 3)
import { Simulacao, MAPA_CLAREIRA, VEICULOS } from '../../shared/index.js';
import { fundoAgua } from '../../shared/transporte.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const N = VEICULOS.navio;
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
const C = MAPA_CLAREIRA.cais.find((c) => c.id === (process.env.CAIS || 'cais_porto_vael')), dx = Math.sin(C.ry), dz = Math.cos(C.ry);
const P = (u, v) => ({ x: C.x + dx * u + dz * v, z: C.z + dz * u - dx * v });
Object.assign(j, { criando: false, morto: false });
const A = s.atracas().find((a) => a.cais === C.id && (a.pente ? a.n === +(process.env.VAGA || 1) : !a.terra === !process.env.TERRA));
const CARRO = process.env.CARRO || (A.pente ? 3 : '');
const lenha = () => ({ k: 'lenha', ox: 20, oz: 10, mo: 'm_lenha', ra: 'chama' });
const ONDE = process.env.ONDE || 'bordo';
j.prog.carrinho = { lv: 4, comb: 50, vida: 2500, quebrado: false, packs: [], chao: CARRO ? (() => { const q = P(-C.d / 2 - +CARRO, 2); return { x: q.x, z: q.z, ry: C.ry }; })() : { ...A.carrinho } };
const cap = 8; for (let i = 0; i < cap; i++) j.prog.carrinho.packs.push(lenha());
const SOLTO = +(process.env.SOLTO || 0); // m: o navio parado perto do lugar de atracar, sem atracar
j.prog.navio = { porao: [], chao: { x: A.x + SOLTO, z: A.z + SOLTO * 0.3, ry: A.ry + SOLTO * 0.02 }, vida: N.vida, quebrado: false };
j.ciente = true; j.prog.nivel = 40; j.prog.ouro = 50000;
const rec = s.mapa.npcs.find((n) => n.funcao === 'recrutador'); Object.assign(j, { x: rec.x + 1, z: rec.z });
s.cla('andre', { acao: 'fundar', nome: 'Brasil' }); j.prog.cla.nv = 5;
for (let i = 0; i < 4; i++) s.cla('andre', { acao: 'recrutar', tier: 'veterano' });
const bots = s.recrutasNoMundo(j); ok(bots.length === 4, `4 recrutas (${bots.length})`);
bots.forEach((b, i) => { s.cla('andre', { acao: 'funcao', id: b.AMIGA.id, fn: { k: 'seguir' } }); const q = P(-C.d / 2 - 2 - i - +(process.env.LONGE || 0), 1); Object.assign(b.amiga, { x: q.x, z: q.z, y: 0.6 }); ok(b.amiga.time === j.time, b.AMIGA.nome + ' no time'); });
if (ONDE === 'bordo') Object.assign(j, { x: A.x, z: A.z, y: 1.2 }); else { const q = P(-2, 0); Object.assign(j, { x: q.x, z: q.z, y: 0.6 }); }
const ESPERA = +(process.env.ESPERA || 0); for (let i = 0; i < 20 * ESPERA; i++) s.passo(0.05); // o time segue o André antes da ordem
if (ESPERA) console.log('antes da ordem:', bots.map((b) => `${b.AMIGA.nome} ${b.amiga.bordo ? 'a bordo' : s.aBordo(b.amiga.x, b.amiga.z, b.amiga.y) ? 'no convés' : 'no chão'} ${Math.hypot(b.amiga.x - j.x, b.amiga.z - j.z).toFixed(1)} m`).join('; '));
const nado = new Map(); // passos de cada recruta na água (fora do cais e do navio): o caminho é pelo tablado
const rodar = (de, pra, alvo, seg) => {
  s.tempo += 3; s.ordemPackTime('andre', { de, pra, para: '*' });
  let t = 0;
  for (; t < 20 * seg; t++) {
    s.passo(0.05);
    for (const b of bots) { const d = b.amiga; if (!d.bordo && !s.aBordo(d.x, d.z, d.y) && !s.caisEm(d.x, d.z, 0.3) && fundoAgua(d.x, d.z) > 0.3) nado.set(b.AMIGA.nome, (nado.get(b.AMIGA.nome) || 0) + 1); }
    if (process.env.DBG && t % 40 === 0) console.log(t / 20, bots.map((b) => { const d = b.amiga; return `${b.AMIGA.nome}:${d.x.toFixed(1)},${d.z.toFixed(1)} ${d.bordo ? 'B' : '-'}${d.prog.pack ? 'P' : ''} ${d.ia.packOrdem ? 'o' : 'x'} ${d.ia.funcaoSt?.txt || ''}`; }).join(' | '), 'porão', j.prog.navio.porao.length, 'carr', j.prog.carrinho.packs.length);
    if (alvo() && bots.every((b) => !b.amiga.ia.packOrdem)) break;
  }
  return t / 20;
};
const t1 = rodar('carrinho', 'mercante', () => j.prog.navio.porao.length === cap, 240);
ok(j.prog.navio.porao.length === cap, `carrinho -> mercante: porão ${j.prog.navio.porao.length}/${cap}, carrinho ${j.prog.carrinho.packs.length} em ${t1} s (${bots.map((b) => b.AMIGA.nome + ': ' + (b.amiga.ia.funcaoSt?.txt || '')).join('; ')})`);
const t2 = rodar('mercante', 'carrinho', () => j.prog.carrinho.packs.length === cap, 240);
ok(j.prog.carrinho.packs.length === cap, `mercante -> carrinho: carrinho ${j.prog.carrinho.packs.length}/${cap}, porão ${j.prog.navio.porao.length} em ${t2} s (${bots.map((b) => b.AMIGA.nome + ': ' + (b.amiga.ia.funcaoSt?.txt || '')).join('; ')})`);
ok(bots.every((b) => !b.amiga.prog.pack), 'ninguém ficou com pack nas costas');
ok([...nado.values()].every((n) => n < 20), `ninguém foi nadando (${[...nado].map(([k, n]) => k + ' ' + n / 20 + ' s').join(', ') || 'zero'})`);
// mercante solto (fora do lugar de atracar): a ordem nem começa e o André recebe o aviso; ninguém pega pack
if (!SOLTO) {
  const ev = [], orig = s.evento.bind(s); s.evento = (e) => { ev.push(e); orig(e); };
  j.prog.navio.chao = { x: A.x + 1.5, z: A.z + 0.5, ry: A.ry + 0.03 }; j.prog.navio.porao = [];
  s.tempo += 3; s.ordemPackTime('andre', { de: 'carrinho', pra: 'mercante', para: '*' });
  for (let i = 0; i < 20 * 20; i++) s.passo(0.05);
  const av = ev.filter((e) => e.t === 'aviso' && e.para === 'andre').map((e) => e.texto);
  ok(av.some((t) => /Atraque o mercante/.test(t)), `solto: avisa o André (${av.at(-1)})`);
  ok(j.prog.carrinho.packs.length === cap && bots.every((b) => !b.amiga.prog.pack && !b.amiga.ia.packOrdem), 'solto: ninguém pega pack do carrinho');
  // André 2026-12-07 ("assim que eu summonar o mercante no cais ele já está atracado, não precisaria ir para o leme"): o
  // navio usado da mochila em cima do cais já nasce atracado e a ordem dos recrutas vale na hora, sem pegar e largar o leme
  if (!process.env.TERRA) {
    j.prog.navio.chao = null; j.prog.mochila[0] = { k: 'navio', n: 1 };
    const q = P(2, 0); Object.assign(j, { x: q.x, z: q.z, y: 0.6, veiculo: null });
    s.veiculo('andre', { acao: 'colocar', k: 'navio' });
    ok(!!s.atracado(j.prog.navio.chao), 'invocado em cima do cais: já atracado');
    ev.length = 0;
    const t3 = rodar('carrinho', 'mercante', () => j.prog.navio.porao.length === cap, 240);
    ok(!ev.some((e) => e.t === 'aviso' && /Atraque o mercante/.test(e.texto)) && j.prog.navio.porao.length === cap, `invocado no cais: recrutas carregam sem pegar o leme (porão ${j.prog.navio.porao.length}/${cap} em ${t3} s)`);
  }
}
