// Coração de Cristal na missão de clã aliado (André 2026-12-07, testando ao vivo): "morri e renasci fora da dungeon",
// "caí no meio de 10 mobs" ao descer o poço, e "saí por dentro da parede". O time abre o selo, todos entram na corrida,
// a chegada do poço é tranquila, quem cai com o time de pé renasce lá dentro, e a corrida perdida tira o herói pelo selo.
// Uso: node ferramentas/testes/dungeon-poco-morte.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, DUNGEONS } from '../../shared/index.js';
import { dentroDeDungeon } from '../../shared/dungeon.js';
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
// André 2026-12-08 ("não morri: andei, bati numa parede e caí lá fora"; log do celular: correção de 47,8 m na parede leste
// da sala do nó 13): o servidor aceitava um passo dentro da célula de rocha, o chão dele ali é o alto do morro e o herói
// subia para a superfície, perdia a entrada e a correção levava o app junto. Agora a parede segura no servidor também
{ const n = D.nos[13]; let x = n.x, ch = null;
  for (let k = 0; k < 80; k++) { if (!dentroDeDungeon(x + 0.5, n.z, n.y + 0.3)) break; x += 0.5; } // a beira da sala, andando para o leste
  const yc = s.terreno.altura(x, n.z, n.y);
  Object.assign(j, { x, y: yc, z: n.z, chao: true, vy: 0 }); j.caverna = { desde: s.tempo }; j.corrida = Cr.id; j.cliente = null; j.orcT = null;
  s.passo(0.05);
  const y0 = j.y; let aceitou = 0;
  for (const dx of [0.2, 0.4, 0.6, 0.9, 1.4]) { s.tempo += 0.3; if (s.posicaoCliente('J', { x: x + dx, y: y0, z: n.z, ry: 1.57, c: j.corrSeq || 0 })) aceitou++; for (let i = 0; i < 6; i++) s.passo(0.05); ch = j.y; }
  ok(!!j.caverna && j.corrida === Cr.id && s.naDungeon(j) && Math.abs(ch - y0) < 1, `andou contra a parede: segue lá dentro (y ${y0.toFixed(1)} -> ${ch.toFixed(1)}, ${aceitou} passos aceitos)`);
  // subindo pela rocha aos poucos (menos de 3 m por pacote) também não passa
  for (let k = 1; k <= 20; k++) { s.tempo += 0.2; s.posicaoCliente('J', { x: x + 0.8, y: y0 + k * 0.8, z: n.z, ry: 1.57, c: j.corrSeq || 0 }); s.passo(0.05); }
  for (let i = 0; i < 20; i++) s.passo(0.05);
  ok(!!j.caverna && s.naDungeon(j) && j.y < y0 + 3, `subindo dentro da rocha: segue lá dentro (y ${j.y.toFixed(1)})`); }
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
// André 2026-12-08 ("andando lá por baixo, tá dando sinais do mapa da parte de cima"): na caverna/dungeon o aviso de zona
// de guerra/segura do mapa de cima não aparece; quem sai recebe o aviso de como está lá fora
{ const H = s.adicionarJogador('H', 'Heroína', undefined, { conta: 803 }); H.criando = false; H.prog.nivel = 72; s.passo(0.05);
  const avisos = []; const e1 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para === 'H') avisos.push(e.texto); return e1(e); };
  const n = D.nos[2]; Object.assign(H, { x: n.x, y: n.y, z: n.z }); H.caverna = { desde: s.tempo }; H.guerraAvisado = true; H.guerraAvisoT = -1e9;
  for (let i = 0; i < 20 * 10; i++) s.passo(0.05);
  ok(!avisos.some((t) => /Zona/.test(t)), `na dungeon sem aviso de zona do mapa de cima (${avisos.join(' | ') || 'nenhum'})`); }
