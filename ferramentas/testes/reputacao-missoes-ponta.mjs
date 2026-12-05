// Missões do dia dos clãs aliados de ponta a ponta (André 2026-12-05: "todas estão bugadas... a da escolta não apareceu
// ninguém e falhou do nada; a da dungeon também falhou"). Roda o jogo de verdade (simulação com os clãs bot, o líder no
// time andando sozinho) e confere o que estava quebrado:
// - Caçada e Dungeon: indo até o lugar, o líder ficava para trás e em 60 s a missão falhava ("Volte para perto do líder");
// - Dungeon: o passe ia para a mochila (guardar, vender e desistir); a Rio Subterrâneo (terra da Geada) era sorteada;
//   no labirinto o líder bot pulava para a superfície (destrava do degrau) ou parava na parede; vitória sem ele contava;
// - Escolta: aceitava sem caravana e o relógio de 1 h corria até falhar; as duas emboscadas vinham no mesmo segundo; os
//   monstros que sobravam ficavam no mundo para sempre;
// - Caçada no Nv 40 caía na arena da Mandíbula Velha (só tem o chefe); reinício do servidor tirava o líder do time.
// Uso: node ferramentas/testes/reputacao-missoes-ponta.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, CLA, FERRAMENTAS_FAZENDA, CAVERNA, DUNGEON_MONTANHA, CACA } from '../../shared/index.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
import { pontoDoTunel } from '../../shared/caverna.js';
import { sortearRecruta } from '../../shared/cla.js';
import { guardar, contar, progressoValido } from '../../shared/progresso.js';
import { territorioDe } from '../../shared/base.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const novo = (id, nv, conta) => { const j = s.adicionarJogador(id, 'Herói ' + id, undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = nv; j.vida = j.vidaMax = 1e9; for (const x of s.amigosIa) x.amigaEntrar?.(id, false); return j; };
novo('Z', 1, 699); // alguém no mundo: os bots nascem quando o primeiro jogador entra
const C = CLAS_NPC.find((K) => K.id === 'chama'), ctxL = s.amigosIa.find((y) => y.AMIGA.id === C.lider), L = ctxL.amiga;
const avisos = [];
const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para) avisos.push(e.para + ': ' + e.texto); return ev0(e); };
const viu = (id, re) => avisos.some((t) => t.startsWith(id + ': ') && re.test(t));
const tirarDoTime = () => { if (L.time) s.time(L.time.lider, { acao: 'expulsar', com: L.id }); };
// anda até (x, z) a v m/s, um passo de servidor por vez (0,05 s); f(t) a cada passo; para quando a missão acaba
const andar = (j, x, z, v, f) => { for (let t = 0; t < 20 * 900 && j.prog.repA; t++) { const d = Math.hypot(x - j.x, z - j.z); if (d < 1) return true; const k = Math.min(d, v * 0.05) / d; j.x += (x - j.x) * k; j.z += (z - j.z) * k; j.y = s.terreno.altura(j.x, j.z, 60); f?.(t); s.passo(0.05); } return false; };

// 1) nada de lugar proibido: a Dungeon nunca na terra da Geada; a Caçada nunca na arena de chefe nem no covil de gruta
{
  REPUTACAO.tipos = ['dungeon']; const j = novo('T', 50, 700);
  const tiposDg = []; for (const nv of [20, 30, 46, 50, 55, 62, 80, 100, 120]) { j.prog.nivel = nv; const M = s.missaoRep(j, 'chama'); tiposDg.push(`${nv}:${M.dg || M.tipo}`); ok(M.tipo !== 'dungeon' || M.dg !== 'rio', `Nv ${nv}: Dungeon fora da Geada (${M.lugar})`); }
  ok(!s.missaoRep(j, 'chama').pk, 'a Dungeon não dá passe de item');
  REPUTACAO.tipos = ['cacada'];
  for (let nv = 1; nv <= 120; nv += 3) { j.prog.nivel = nv; const M = s.missaoRep(j, 'chama'), c = CACA.find((o) => o.id === M.c); if (!c || c.boss || c.tunel || territorioDe(c.x, c.z) === 'geada') ok(false, `Nv ${nv}: Caçada em ${M.lugar}`); }
  ok(true, 'Caçada do Nv 1 ao 120: nunca arena de chefe, covil ou Geada');
  s.jogadores.delete('T');
}

// 2) Caçada longe: indo até a clareira (centenas de metros, o líder fica para trás) não falha; lá, 20 abates cumprem
{
  REPUTACAO.tipos = ['cacada']; tirarDoTime();
  const j = novo('C', 50, 701); j.x = L.x + 2; j.z = L.z;
  s.aliados('C', { acao: 'aceitar', cla: 'chama' });
  const A = j.prog.repA, longe0 = Math.hypot(A.x - j.x, A.z - j.z);
  ok(A?.tipo === 'cacada' && L.time === j.time && longe0 > 200, `aceitou a Caçada a ${Math.round(longe0)} m (${A?.lugar})`);
  let maxL = 0; andar(j, A.x, A.z, 9, () => { maxL = Math.max(maxL, Math.hypot(j.x - L.x, j.z - L.z)); });
  ok(j.prog.repA && !viu('C', /afastou demais|Volte/) && maxL > REPUTACAO.longe, `chegou na clareira com o líder ${Math.round(maxL)} m para trás e a missão segue`);
  ok(viu('C', /Você chegou na/) && j.prog.repA.chegou > 0, 'avisou a chegada');
  for (let t = 0; t < 20 * 600 && j.prog.repA; t++) { if (t % 10 === 0) for (const e of s.inimigos) if (!e.morto && e.tipo === A.b && Math.hypot(e.x - j.x, e.z - j.z) < 16) s.ferir(e, 1e9, j); s.passo(0.05); }
  ok(!j.prog.repA && j.prog.repM.f.chama === 'ok' && s.repCom(j, 'chama').r === REPUTACAO.missao.cacada, `20 abates: cumpriu (+${s.repCom(j, 'chama').r})`);
  // depois de chegar, sair da clareira ainda falha (a regra do irmão fica)
  const k = novo('C2', 50, 702); k.x = L.x + 2; k.z = L.z; tirarDoTime();
  s.aliados('C2', { acao: 'aceitar', cla: 'chama' }); const B = k.prog.repA;
  Object.assign(k, { x: B.x, z: B.z }); for (let t = 0; t < 40; t++) s.passo(0.05);
  Object.assign(k, { x: B.x + B.r + REPUTACAO.longe + 30, z: B.z }); for (let t = 0; t < 20 * (REPUTACAO.longeS + 3) && k.prog.repA; t++) s.passo(0.05);
  ok(!k.prog.repA && k.prog.repM.f.chama === 'falhou' && viu('C2', /Volte para a clareira/), 'chegou e saiu da clareira por 60 s: falhou');
  for (const id of ['C', 'C2']) s.jogadores.delete(id);
}

// 3) Dungeon (Fenda do Warrok, Nv 20): o selo abre sem passe, o líder bot entra, segue no labirinto e o chefe cai com ele lá
{
  REPUTACAO.tipos = ['dungeon']; tirarDoTime();
  const j = novo('D', 20, 703); j.x = L.x + 2; j.z = L.z;
  s.aliados('D', { acao: 'aceitar', cla: 'chama' });
  const A = j.prog.repA, G = DUNGEON_MONTANHA, D = DUNGEONS_GRADE.find((g) => g.id === A?.dg);
  ok(A?.dg === 'montanha' && L.time === j.time && contar(j.prog.mochila, 'passe_caverna') === 0, `aceitou a Dungeon ${A?.lugar}: sem passe na mochila, o Dario no time`);
  // a viagem até a caverna não falha (o líder fica para trás)
  andar(j, A.x, A.z, 9);
  ok(j.prog.repA && !viu('D', /afastou demais/), 'foi até a caverna sem falhar');
  const p = pontoDoTunel(CAVERNA.porta - 1); Object.assign(j, { x: p.x, z: p.z, y: p.y, chao: true }); Object.assign(L, { x: p.x + 1, z: p.z, y: p.y, chao: true });
  for (let t = 0; t < 20; t++) s.passo(0.05);
  s.item('D', { acao: 'usar_passe' });
  const Cr = s.corridaDe(j);
  ok(!!Cr && j.prog.repA.cr === Cr.id && viu('D', /abre o selo para a missão/), 'o selo abriu de graça para a missão');
  // anda pelo labirinto até o chefe (5,4 m/s, espera o líder se ele ficar a mais de 25 m), matando o que aparece
  const chefe = G.corrida.ondas.find((o) => o.chefe).no, adj = new Map();
  for (const e of D.arestas) { (adj.get(e.a) || adj.set(e.a, []).get(e.a)).push(e.b); (adj.get(e.b) || adj.set(e.b, []).get(e.b)).push(e.a); }
  const ant = new Map([[0, -1]]), fila = [0]; while (fila.length) { const u = fila.shift(); for (const v of adj.get(u) || []) if (!ant.has(v)) { ant.set(v, u); fila.push(v); } }
  const cam = []; for (let u = chefe; u !== -1; u = ant.get(u)) cam.unshift(u);
  const pts = []; for (let i = 1; i < cam.length; i++) { const a = D.nos[cam[i - 1]], b = D.nos[cam[i]], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.27); for (let k = 1; k <= n; k++) pts.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n }); }
  const n0 = D.nos[0], c0 = noDungeon(D, n0.x, n0.z); Object.assign(j, { x: n0.x, z: n0.z, y: c0.y }); Object.assign(L, { x: n0.x + 1, z: n0.z, y: c0.y });
  let i = 0, superficie = 0, fora = 0;
  for (let t = 0; t < 20 * 900 && j.prog.repA; t++) {
    const vivos = [...(s.corridas.get(Cr.id)?.mobs || [])].filter((e) => !e.morto && Math.hypot(e.x - j.x, e.z - j.z) < 12);
    if (vivos.length) { if (t % 10 === 0) for (const e of vivos) s.ferir(e, e.bm ? e.vidaMax / 15 : 1e9, j); }
    else if (i < pts.length && Math.hypot(j.x - L.x, j.z - L.z) <= 25) { const q = pts[i++], c = noDungeon(D, q.x, q.z); if (c) Object.assign(j, { x: q.x, z: q.z, y: c.y, chao: true }); }
    s.passo(0.05);
    if (!L.morto && !s.naDungeon(L)) superficie++; // pulou para fora da rocha (antes: destrava do degrau, chão de cima)
    if (L.corrida !== Cr.id) fora++;
  }
  ok(superficie === 0 && fora === 0, `o líder ficou no labirinto a corrida toda (fora da grade ${superficie}, fora da corrida ${fora})`);
  ok(!j.prog.repA && j.prog.repM.f.chama === 'ok' && s.repCom(j, 'chama').r === REPUTACAO.missao.dungeon, `venceu o chefe com o líder lá dentro: +${s.repCom(j, 'chama').r}`);
  // vitória sem o líder lá dentro não conta (antes bastava ele estar no time quando o selo abriu)
  const k = novo('D2', 20, 704); tirarDoTime(); k.x = L.x + 2; k.z = L.z;
  s.aliados('D2', { acao: 'aceitar', cla: 'chama' });
  L.corrida = null; s.vitoriaMissaoRep({ dg: 'montanha', membros: new Set(['D2', L.id]), dano: new Map() });
  ok(k.prog.repA === null && k.prog.repM.f.chama === 'falhou' && s.repCom(k, 'chama').r === 0, 'vitória com o líder fora da dungeon: não conta');
  // a corrida da missão acabou sem vitória: falha (e não abre outra de graça)
  const m = novo('D3', 20, 705); tirarDoTime(); m.x = L.x + 2; m.z = L.z;
  s.aliados('D3', { acao: 'aceitar', cla: 'chama' });
  Object.assign(m, { x: p.x, z: p.z, y: p.y, chao: true }); s.item('D3', { acao: 'usar_passe' });
  const C3 = s.corridaDe(m); ok(!!C3 && m.prog.repA.cr === C3.id, 'outro abriu a corrida da missão');
  s.fimCorrida(C3); s.repMT = 0; s.passoMissaoRep();
  ok(!m.prog.repA && m.prog.repM.f.chama === 'falhou' && viu('D3', /acabou sem vitória/), 'a corrida acabou sem vitória: a missão falhou');
  for (const id of ['D', 'D2', 'D3']) s.jogadores.delete(id);
}

// 4) Escolta: sem caravana na estrada, o clã dá Caçada; com caravana, acompanha, duas emboscadas separadas e cumpre
{
  REPUTACAO.tipos = ['escolta']; tirarDoTime();
  const j = novo('E', 40, 706); j.x = L.x + 3; j.z = L.z;
  const E = s.clasNpc.chama; E.car = null;
  ok(s.missaoRep(j, 'chama').tipo === 'cacada', 'sem caravana: a missão do dia vira Caçada (não espera 1 h por uma que não sai)');
  // monta o clã com carrinho, material e 2 recrutas para a caravana sair
  E.m.length = 0; E.nv = 6; E.cofre = 1e6; E.prox = Date.now() + 1e9; E.carT = 0;
  for (let i = 0; i < 2; i++) { const m = sortearRecruta(Math.random, CLA.tiers[0], 40, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
  L.prog.nivel = 40; E.bau = Array(CLA.bauCla).fill(null);
  for (const [k, q] of Object.entries(FERRAMENTAS_FAZENDA.carrinho.custo)) guardar(E.bau, { k, n: q });
  for (const k of ['lenha', 'tecido', 'carvao', 'couro', 'carne', 'pedra', 'barra_ferro', 'barra_cobre']) guardar(E.bau, { k, n: 200 });
  for (const o of s.amigosIa) if (o.amiga?.prog) o.amiga.prog.vigor = { v: 150, m: 150, t: Date.now() };
  for (let t = 0; t < 20 * 600 && !E.car; t++) { j.x = L.x + 3; j.z = L.z; s.passo(0.05); }
  ok(!!E.car && s.missaoRep(j, 'chama').tipo === 'escolta', 'a caravana saiu: a missão do dia é a Escolta');
  s.aliados('E', { acao: 'aceitar', cla: 'chama' });
  ok(j.prog.repA?.tipo === 'escolta', 'aceitou a Escolta');
  const emb = [];
  for (let t = 0; t < 20 * 3700 && j.prog.repA; t++) {
    const d = Math.hypot(L.x - j.x, L.z - j.z); if (d > 6) { const k = Math.min(d - 6, 8 * 0.05) / d; j.x += (L.x - j.x) * k; j.z += (L.z - j.z) * k; j.y = s.terreno.altura(j.x, j.z, 60); }
    const n = j.prog.repA?.emb | 0; if (n > emb.length) emb.push(s.tempo);
    s.passo(0.05);
  }
  ok(emb.length === 2 && emb[1] - emb[0] >= 60, `duas emboscadas separadas (${emb.map((t) => Math.round(t)).join(' s, ')} s)`);
  ok(!j.prog.repA && j.prog.repM.f.chama === 'ok' && s.repCom(j, 'chama').r === REPUTACAO.missao.escolta, `a caravana chegou com você junto: +${s.repCom(j, 'chama').r}`);
  ok(!s.inimigos.some((e) => e.sp?.missao === 'rep:E'), 'nenhum monstro da emboscada ficou no mundo');
  s.jogadores.delete('E');
}

// 5) o servidor reiniciou no meio da Caçada: o save guarda a missão e o líder volta para o time
{
  REPUTACAO.tipos = ['cacada']; tirarDoTime();
  const j = novo('R', 30, 707); j.x = L.x + 2; j.z = L.z;
  s.aliados('R', { acao: 'aceitar', cla: 'chama' });
  const salvo = progressoValido(JSON.parse(JSON.stringify(j.prog)));
  ok(salvo.repA?.tipo === 'cacada' && !('_viu' in salvo.repA), 'o save guarda a missão (sem as marcas da sessão)');
  tirarDoTime(); j.prog = salvo; // "reiniciou": o time não volta sozinho
  s.repMT = 0; s.passoMissaoRep();
  ok(L.time && L.time === j.time, 'depois do reinício, o Dario volta para o time da missão');
  // o atalho de missões do app (missao_ativa.gd aliada) recebe a missão sem abrir a aba Aliados: a lista vai a cada 3 s
  s.eventos = []; s.repLT = 0; s.repMT = 0; s.passoMissaoRep();
  const ev = s.eventos.find((e) => e.t === 'aliados' && e.para === 'R');
  ok(ev?.lista?.some((c) => c.missao?.ativa && c.missao.tipo === 'cacada'), 'a missão ativa vai para o atalho de missões');
  s.aliados('R', { acao: 'desistir' });
  ok(!j.prog.repA && !L.time, 'desistiu: ele sai do time');
}
REPUTACAO.tipos = ['cacada', 'dungeon', 'escolta'];
