// Missões do dia dos clãs aliados de ponta a ponta (André 2026-12-05: "todas estão bugadas... a da escolta não apareceu
// ninguém e falhou do nada; a da dungeon também falhou"). Roda o jogo de verdade (simulação com os clãs bot, o líder no
// time andando sozinho) e confere o que estava quebrado:
// - Caçada e Dungeon: indo até o lugar, o líder ficava para trás e em 60 s a missão falhava ("Volte para perto do líder");
// - Dungeon: o passe ia para a mochila (guardar, vender e desistir); a Rio Subterrâneo (terra da Geada) era sorteada;
//   no labirinto o líder bot pulava para a superfície (destrava do degrau) ou parava na parede; vitória sem ele contava;
// - Escolta: aceitava sem caravana e o relógio de 1 h corria até falhar (agora a caravana sai na hora); as duas emboscadas vinham no mesmo segundo; os
//   monstros que sobravam ficavam no mundo para sempre;
// - Caçada no Nv 40 caía na arena da Mandíbula Velha (só tem o chefe); reinício do servidor tirava o líder do time.
// Uso: node ferramentas/testes/reputacao-missoes-ponta.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, CLA, CAVERNA, DUNGEON_MONTANHA, CACA, VOLTA_VILA } from '../../shared/index.js';
import { DUNGEONS_GRADE, noDungeon } from '../../shared/dungeon.js';
import { pontoDoTunel } from '../../shared/caverna.js';
import { contar, progressoValido } from '../../shared/progresso.js';
import { territorioDe } from '../../shared/base.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const novo = (id, nv, conta) => { const j = s.adicionarJogador(id, 'Herói ' + id, undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = nv; j.vida = j.vidaMax = 1e9; for (const x of s.amigosIa) x.amigaEntrar?.(id, false); return j; };
novo('Z', 1, 699); // alguém no mundo: os bots nascem quando o primeiro jogador entra
const C = CLAS_NPC.find((K) => K.id === 'chama'), ctxL = s.amigosIa.find((y) => y.AMIGA.id === C.lider), L = ctxL.amiga;
// Caçada e Dungeon levam o time depois da contagem de VOLTA_VILA.canal s (André 2026-12-21, canalMissaoRep)
const contagem = () => { for (let t = 0; t < 20 * VOLTA_VILA.canal + 4; t++) s.passo(0.05); };
const L0 = { x: L.x, z: L.z }; // onde o Dario nasceu (a escolta da parte 4 sai daí)
const avisos = [];
const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para) avisos.push(e.para + ': ' + e.texto); return ev0(e); };
const viu = (id, re) => avisos.some((t) => t.startsWith(id + ': ') && re.test(t));
const tirarDoTime = () => { if (L.time) s.time(L.time.lider, { acao: 'expulsar', com: L.id }); };
// anda até (x, z) a v m/s, um passo de servidor por vez (0,05 s); f(t) a cada passo; para quando a missão acaba
const andar = (j, x, z, v, f) => { for (let t = 0; t < 20 * 900 && j.prog.repA; t++) { const d = Math.hypot(x - j.x, z - j.z); if (d < 1) return true; const k = Math.min(d, v * 0.05) / d; j.x += (x - j.x) * k; j.z += (z - j.z) * k; j.y = s.terreno.altura(j.x, j.z, 60); f?.(t); s.passo(0.05); } return false; };

// 1) nada de lugar proibido: a Dungeon nunca na terra da Geada; a Caçada nunca na arena de chefe nem no covil de gruta
{
  REPUTACAO.tipos = ['dungeon']; const j = novo('T', 50, 700);
  const tiposDg = []; for (const nv of [20, 30, 46, 50, 55, 62, 80, 100, 120]) { j.prog.nivel = nv; const M = s.missaoRep(j, 'chama'); tiposDg.push(`${nv}:${M.dg || M.tipo}`); ok(M.tipo !== 'dungeon' || territorioDe(M.x, M.z) !== 'geada', `Nv ${nv}: Dungeon fora da Geada (${M.lugar})`); }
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
  const x00 = j.x, z00 = j.z;
  s.aliados('C', { acao: 'aceitar', cla: 'chama' }); contagem();
  // André 2026-12-07: aceitou, todos vão para a beira da área da missão (você, o time e o líder aliado)
  { const A = j.prog.repA, dj = Math.hypot(A.x - j.x, A.z - j.z), dl = Math.hypot(L.x - j.x, L.z - j.z);
    ok(A && dj <= (A.r || 10) + 20 && dl < 8 && viu('C', /levados para o começo/), `teleporte da Caçada: você a ${Math.round(dj)} m do centro da área e o líder a ${Math.round(dl)} m de você`); }
  // daqui o teste de antes (ir a pé de longe com o líder para trás): os dois voltam para onde estavam
  Object.assign(j, { x: x00, z: z00, y: s.terreno.altura(x00, z00) }); Object.assign(L, { x: x00 - 2, z: z00, y: s.terreno.altura(x00 - 2, z00) });
  const A = j.prog.repA, longe0 = Math.hypot(A.x - j.x, A.z - j.z);
  ok(A?.tipo === 'cacada' && L.time === j.time && longe0 > 200, `aceitou a Caçada a ${Math.round(longe0)} m (${A?.lugar})`);
  let maxL = 0; andar(j, A.x, A.z, 9, () => { maxL = Math.max(maxL, Math.hypot(j.x - L.x, j.z - L.z)); });
  ok(j.prog.repA && !viu('C', /afastou demais|Volte/) && maxL > REPUTACAO.longe, `chegou na clareira com o líder ${Math.round(maxL)} m para trás e a missão segue`);
  ok(viu('C', /Você chegou na/) && j.prog.repA.chegou > 0, 'avisou a chegada');
  // abate o que está no campo (raio do campo + 8 m), como quem anda por ele; só 16 m em volta deixava 3 golens parados na beira
  for (let t = 0; t < 20 * 600 && j.prog.repA; t++) { if (t % 10 === 0) for (const e of s.inimigos) if (!e.morto && e.tipo === A.b && Math.hypot(e.x - j.x, e.z - j.z) < Math.max(16, (A.r || 0) + 8)) s.ferir(e, 1e9, j); s.passo(0.05); }
  ok(!j.prog.repA && j.prog.repM.f.chama === 'ok' && s.repCom(j, 'chama').r === REPUTACAO.missao.cacada, `20 abates: cumpriu (+${s.repCom(j, 'chama').r})`);
  // depois de chegar, sair da clareira ainda falha (a regra do irmão fica)
  const k = novo('C2', 50, 702); k.x = L.x + 2; k.z = L.z; tirarDoTime();
  s.aliados('C2', { acao: 'aceitar', cla: 'chama' }); contagem(); const B = k.prog.repA;
  Object.assign(k, { x: B.x, z: B.z }); for (let t = 0; t < 40; t++) s.passo(0.05);
  Object.assign(k, { x: B.x + B.r + REPUTACAO.longe + 30, z: B.z }); for (let t = 0; t < 20 * (REPUTACAO.longeS + 3) && k.prog.repA; t++) { k.vida = k.vidaMax; s.passo(0.05); } // (mapa novo: os golens da ilha matavam ele lá fora)
  ok(!k.prog.repA && k.prog.repM.f.chama === 'falhou' && viu('C2', /Volte para a clareira/), 'chegou e saiu da clareira por 60 s: falhou');
  for (const id of ['C', 'C2']) s.jogadores.delete(id);
}

// 3) Dungeon (Fenda do Warrok, Nv 20): o selo abre sem passe, o líder bot entra, segue no labirinto e o chefe cai com ele lá
{
  REPUTACAO.tipos = ['dungeon']; tirarDoTime();
  const j = novo('D', 20, 703); j.x = L.x + 2; j.z = L.z;
  s.aliados('D', { acao: 'aceitar', cla: 'chama' }); contagem();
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
  // mundo separado: o selo já pôs o time no salão 1
  const ant = new Map([[1, -1]]), fila = [1]; while (fila.length) { const u = fila.shift(); for (const v of adj.get(u) || []) if (!ant.has(v)) { ant.set(v, u); fila.push(v); } }
  const cam = []; for (let u = chefe; u !== -1; u = ant.get(u)) cam.unshift(u);
  const pts = []; for (let i = 1; i < cam.length; i++) { const a = D.nos[cam[i - 1]], b = D.nos[cam[i]], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.27); for (let k = 1; k <= n; k++) pts.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n }); }
  ok(s.naDungeon(j) && s.naDungeon(L), 'o selo levou o jogador e o líder para dentro');
  let i = 0, superficie = 0, fora = 0;
  for (let t = 0; t < 20 * 900 && j.prog.repA; t++) {
    const vivos = [...(s.corridas.get(Cr.id)?.mobs || [])].filter((e) => !e.morto && Math.hypot(e.x - j.x, e.z - j.z) < 12);
    if (vivos.length) { if (t % 10 === 0) for (const e of vivos) s.ferir(e, e.bm ? e.vidaMax / 15 : 1e9, j); }
    else if (i < pts.length && Math.hypot(j.x - L.x, j.z - L.z) <= 25) { const q = pts[i++], c = noDungeon(D, q.x, q.z); if (c) Object.assign(j, { x: q.x, z: q.z, y: c.y, chao: true }); }
    s.passo(0.05);
    if (!L.morto && !s.naDungeon(L)) superficie++; // pulou para fora da rocha (antes: destrava do degrau, chão de cima)
    if (t > 10 && L.corrida !== Cr.id) fora++; // 2026-12-07: o selo agora abre sozinho parado na frente dele; o líder ganha a corrida no próximo quarto de segundo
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

// 4) Escolta (André 2026-12-05, opção A): aceitou, o líder entra no seu time e sai já com a caravana, mesmo com o clã do
// jeito do reset (Nv 1, sem recruta, sem carrinho, baú vazio: o clã banca); você acompanha, sem emboscada de monstro (removida 2026-12-09), cumpre
{
  REPUTACAO.tipos = ['escolta']; tirarDoTime();
  for (const C of [...s.corridas.values()]) { for (const id of C.membros) { const x = s.jogadores.get(id); if (x?.caverna) s.sairDaDungeon(x, C.def); } s.fimCorrida(C); } // o Dario saiu da dungeon da parte 3
  Object.assign(L, { x: L0.x, z: L0.z, y: s.terreno.altura(L0.x, L0.z), caverna: null, corrida: null });
  const E = s.clasNpc.chama; E.car = null; E.m.length = 0; E.nv = 1; E.bau = Array(CLA.bauCla).fill(null); E.carT = s.tempo + 1e6;
  L.prog.carrinho = null; L.prog.mochila = L.prog.mochila.map((o) => (o?.k === 'carrinho' || o?.k === 'galao' ? null : o)); L.prog.nivel = 40;
  const j = novo('E', 40, 706); j.x = L.x + 60; j.z = L.z; j.y = s.terreno.altura(j.x, j.z);
  ok(s.missaoRep(j, 'chama').tipo === 'escolta', 'a Escolta aparece mesmo sem caravana na estrada');
  s.aliados('E', { acao: 'aceitar', cla: 'chama' });
  ok(j.prog.repA?.tipo === 'escolta' && L.time === j.time && E.car?.missao === 1, 'aceitou: o Dario entrou no time e a caravana saiu na hora (o clã bancou carrinho e packs)');
  { const m = s.mercadoresPack().find((o) => o.id === E.car?.A), d = m ? Math.hypot(m.x - j.x, m.z - j.z) : 1e9;
    ok(d < 20 && Math.hypot(L.x - j.x, L.z - j.z) < 8, `teleporte da Escolta: todos na frente do mercador dos packs (${Math.round(d)} m)`); }
  { const x = L.x + 60, z = L.z; Object.assign(j, { x, z, y: s.terreno.altura(x, z) }); } // daqui o teste de antes: você longe do líder
  // André 2026-12-05: ele vai a pé até onde faz os packs (sem carrinho, sem gastar combustível) e espera você chegar a 5 m
  const ate0 = j.prog.repA.ate, comb0 = (L.prog.carrinho?.comb ?? 0);
  let montou = 0, saiu = 0;
  for (let t = 0; t < 20 * 240; t++) { s.passo(0.05); if (L.veiculo === 'carrinho') montou++; if (E.car?.fase === 'ir') saiu++; }
  ok(montou === 0 && saiu === 0 && j.prog.repA && !j.prog.repA.perto, `sem você perto, o líder não sobe no carrinho nem pega a estrada (fase ${E.car?.fase}, feitos ${E.car?.feitos})`);
  ok(Math.abs(ate0 - Date.now() - REPUTACAO.escolta.chegar * 1000) < 300e3, 'você tem 10 min para chegar no líder');
  const info = s.missaoInfoRep(j, 'chama');
  ok(Array.isArray(info.car) && info.car[1] > 0 && Array.isArray(info.rota) && info.rota.length >= 2, `o app recebe a vida do carrinho (${info.car}) e o trajeto (${info.rota?.length} pontos)`);
  while (Math.hypot(L.x - j.x, L.z - j.z) > 4) { const d = Math.hypot(L.x - j.x, L.z - j.z), k = Math.min(1, 8 * 0.05 / d); j.x += (L.x - j.x) * k; j.z += (L.z - j.z) * k; j.y = s.terreno.altura(j.x, j.z, 60); s.passo(0.05); }
  for (let t = 0; t < 40; t++) s.passo(0.05);
  ok(j.prog.repA?.perto && j.prog.repA.ate - Date.now() > (REPUTACAO.escolta.estrada - 60) * 1000, 'chegou a 5 m do líder: começam os 50 min para entregar');
  void comb0;
  const emb = [];
  for (let t = 0; t < 20 * 3700 && j.prog.repA; t++) {
    const d = Math.hypot(L.x - j.x, L.z - j.z); if (d > 6) { const k = Math.min(d - 6, 8 * 0.05) / d; j.x += (L.x - j.x) * k; j.z += (L.z - j.z) * k; j.y = s.terreno.altura(j.x, j.z, 60); }
    if (s.inimigos.some((e) => e.sp?.missao === 'rep:E') && !emb.length) emb.push(s.tempo);
    s.passo(0.05);
  }
  ok(emb.length === 0 && !viu('E', /Emboscada/), 'sem emboscada de monstro na escolta (André 2026-12-09, remoção aprovada)');
  ok(!j.prog.repA && j.prog.repM.f.chama === 'ok' && s.repCom(j, 'chama').r === REPUTACAO.missao.escolta, `a caravana chegou com você junto: +${s.repCom(j, 'chama').r}`);
  ok(!L.time, 'acabou: o Dario sai do seu time');
  ok(!s.inimigos.some((e) => e.sp?.missao === 'rep:E'), 'nenhum monstro da emboscada ficou no mundo');
  ok(viu('E', /Missão cumprida: Escolta de .*\(\+45 de reputação\)/), 'acabou com a janela de Missão concluída');
  // não chegou no líder em 10 min: falha com o motivo (janela de Missão falhou) e a caravana segue sem esperar
  E.car = null; E.carT = s.tempo + 1e6; tirarDoTime();
  if (L.morto) Object.assign(L, { morto: false, vida: L.vidaMax }); // o Dario caiu depois da entrega (a emboscada da volta): de pé para o próximo
  const f = novo('F', 40, 707); f.x = L.x + 80; f.z = L.z; f.y = s.terreno.altura(f.x, f.z);
  s.aliados('F', { acao: 'aceitar', cla: 'chama' });
  ok(f.prog.repA?.tipo === 'escolta' && E.car?.missao === 1, 'outro aceitou a escolta');
  f.prog.repA.ate = Date.now() - 1; s.repMT = 0; s.passo(0.05); s.repMT = 0; s.passoMissaoRep();
  ok(!f.prog.repA && viu('F', /Missão falhou: Escolta de .*\. Você não chegou no líder a tempo/) && E.car?.solta === 1, 'não chegou em 10 min: Missão falhou com o motivo, e a caravana segue sozinha');
  s.jogadores.delete('F');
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
