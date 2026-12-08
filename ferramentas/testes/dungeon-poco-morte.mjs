// Coração de Cristal na missão de clã aliado (André 2026-12-07, testando ao vivo): "morri e renasci fora da dungeon",
// "caí no meio de 10 mobs" ao descer o poço, e "saí por dentro da parede". O time abre o selo, todos entram na corrida,
// a chegada do poço é tranquila, quem cai com o time de pé renasce lá dentro, e a corrida perdida tira o herói pelo selo.
// Uso: node ferramentas/testes/dungeon-poco-morte.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, DUNGEONS } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const j = s.adicionarJogador('J', 'Herói', undefined, { conta: 802 }); j.criando = false; j.ciente = true; j.prog.nivel = 72;
for (const x of s.amigosIa) x.amigaEntrar?.('J', false);
for (let i = 0; i < 20 * 20; i++) s.passo(0.05);
const K = CLAS_NPC.find((k) => k.id === 'chama');
REPUTACAO.tipos = ['dungeon'];
const err = s.aceitarMissaoRep(j, 'chama'); const A = j.prog.repA;
ok(err === '' && A?.tipo === 'dungeon', `aceitou (${err || A.dg})`);
if (A.dg !== 'cristal') { A.dg = 'cristal'; const d = DUNGEONS.find((o) => o.id === 'cristal'); A.lugar = d.nome; }
const def = DUNGEONS.find((o) => o.id === 'cristal');
for (let i = 0; i < 20 * 15; i++) s.passo(0.05);
s.levarAoSeloMissaoRep(j, def, A);
for (let i = 0; i < 20 * 2; i++) s.passo(0.05);
const r = s.item?.('J', { acao: 'usar_passe' }) ?? s.acaoItem?.(j, { acao: 'usar_passe' });
const D = s.gradeDungeon('cristal'), n0 = D.nos[0]; const c0 = s.pontoNoSalao(D, n0, 0, 0.3); Object.assign(j, { x: c0.x, y: c0.y, z: c0.z });
for (let i = 0; i < 20 * 20; i++) { s.passo(0.05); }
const Cr = s.corridas?.get(j.corrida);
ok(!!Cr, `a corrida abriu (${j.corrida})`);
const dentro = [...(Cr?.membros || [])].map((id) => s.jogadores.get(id)).filter((b) => b && b.corrida === Cr.id);
console.log('membros', [...(Cr?.membros || [])].map((id) => { const b = s.jogadores.get(id); return `${b?.nome}:${b?.corrida ? 'dentro' : 'fora'}:${s.naDungeon(b) ? 'dg' : '-'}`; }).join(' '));
ok(dentro.length >= 2, `o time entrou junto (${dentro.length} na corrida)`);
// desce o poço
const P = D.poco; Object.assign(j, { x: P.desce.x, y: P.desce.y, z: P.desce.z });
for (let i = 0; i < 20 * 3; i++) s.passo(0.05);
ok(Math.hypot(j.x - P.chega.x, j.z - P.chega.z) < 3, 'o poço levou ao salão 1');
const L = s.jogadores.get([...Cr.membros].find((id) => id !== 'J'));
const perto = () => s.inimigos.filter((e) => !e.morto && Math.hypot(e.x - j.x, e.z - j.z) < 12).length;
console.log('mobs perto ao chegar', perto(), 'ondas feitas', Cr.ondas.filter((w) => w.feita).map((w) => w.no).join(','), 'lider', Math.hypot(L.x - j.x, L.z - j.z).toFixed(1));
ok(perto() === 0, `chegada tranquila: nenhum monstro a 12 m (${perto()})`);
// cai com o líder de pé lá dentro
for (let i = 0; i < 20 * 10; i++) s.passo(0.05);
console.log('lider', L.corrida, s.naDungeon(L), Math.hypot(L.x - j.x, L.z - j.z).toFixed(1), 'mobs', perto());
j.vida = 0; s.morrer(j);
for (let i = 0; i < 20 * 15; i++) s.passo(0.05);
console.log('depois de cair', j.morto, j.corrida, s.naDungeon(j), j.x.toFixed(1), j.z.toFixed(1));
ok(!j.morto && j.corrida === Cr.id && s.naDungeon(j), 'caiu com o time de pé: renasce dentro da dungeon');
// André 2026-12-08 ("bati numa parede e saí do lado de fora"): o app punha o herói que renasceu na fogueira no chão lá de
// cima (online.gd sem a altura). Mesmo se o app mandar a superfície, o servidor não deixa ele sair pela rocha
{ const y0 = j.y, x0 = j.x, z0 = j.z, cima = s.terreno.altura(x0 + 0.3, z0);
  j.cliente = null; j.orcT = null; s.posicaoCliente('J', { x: x0 + 0.3, y: cima, z: z0, ry: 0 });
  ok(s.naDungeon(j) && Math.abs(j.y - y0) < 1, `renasceu na fogueira: a posição lá em cima (y ${cima.toFixed(1)}) não vale, fica lá dentro (y ${j.y.toFixed(1)})`); }
// o time inteiro caído: todos renascem lá dentro (André 2026-12-07: "a primeira morte de renascer lá fora é zoado")
L.vida = 0; s.morrer(L); j.vida = 0; s.morrer(j);
for (let i = 0; i < 20 * 15; i++) s.passo(0.05);
ok(!j.morto && !L.morto && j.corrida === Cr.id && L.corrida === Cr.id && s.naDungeon(j) && s.naDungeon(L), 'o time inteiro caiu: os dois renascem na fogueira, lá dentro');
// a 5ª queda (4 renascimentos já gastos: 2 acima + 2 aqui) vai para fora; o líder segue lá dentro
for (let k = 0; k < 3; k++) { j.vida = 0; s.morrer(j); for (let i = 0; i < 20 * 15; i++) s.passo(0.05); }
ok(!j.corrida && !s.naDungeon(j) && s.corridas.has(Cr.id), `na 5ª queda renasce lá fora e a corrida segue com o líder (${Cr.mortes.get('J')} quedas)`);
ok(s.dentroDaCorrida(Cr).includes(L), 'o líder segue na corrida');
j.corrida = Cr.id; Object.assign(j, { x: L.x, y: L.y, z: L.z }); j.caverna = { desde: s.tempo }; Cr.mortes.set('J', 0); // volta para o teste da saída
// corrida perdida com o herói vivo lá dentro (no salão fechado do poço): sai pelo selo, na altura do túnel (poco: 1)
const ev = []; const ev0 = s.evento.bind(s); s.evento = (e) => { ev.push(e); return ev0(e); };
s.fimCorrida(Cr, 'teste');
const sai = ev.find((e) => e.t === 'vila' && e.id === 'J');
ok(!s.naDungeon(j) && !j.corrida && sai?.poco === 1, `corrida perdida: o herói sai pelo selo com a altura do servidor (y ${sai?.y})`);
// o cartão de Aliados mostra o motivo da falha (André 2026-12-07: "nem sei pq falhei")
for (let i = 0; i < 20 * 3; i++) s.passo(0.05);
const card = s.aliadosInfo(j).find((c) => c.id === 'chama')?.missao;
ok(card?.feito === 'falhou' && /acabou sem vitória/.test(card.mot || ''), `cartão: falhou com o motivo (${card?.mot})`);
