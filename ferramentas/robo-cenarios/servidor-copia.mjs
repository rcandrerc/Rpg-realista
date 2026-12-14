// Servidor de TESTE dos robôs de cenário (nunca na Oracle): o servidor de sempre (server/index.js da main), ligado na
// cópia do mundo de hoje (DADOS=pasta com o contas.db de /teste/copia-mundo), com duas coisas a mais, só aqui:
// 1. ATALHO de teste para as contas dos robôs (CENARIO_CONTAS): o cenário põe o nível, o ouro, o equipamento, os itens
//    (passes de dungeon), a história toda feita e o nível do clã de que precisa. Vem pela mensagem missaoTeste do app
//    ({ acao: { atalho: {...} } }); outra conta segue com a missaoTeste de sempre.
// 2. OLHO no servidor (127.0.0.1, porta PORT+1, só a máquina do teste): o estado de cada bot (fase, alvo, ordem, time,
//    dungeon) e os erros que o servidor escreveu. É assim que o relatório diz se quem travou foi o robô ou um bot.
// Uso: DADOS=... PORT=2567 ROBO_TESTE=x CENARIO_CONTAS=5,6 node ferramentas/robo-cenarios/servidor-copia.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Simulacao } from '../../shared/simulacao.js';
import { HISTORIA, TOTENS, LUGARES, ITENS } from '../../shared/dados.js';
import { itemValido, guardarQueCabe, PONTOS_POR_NIVEL } from '../../shared/progresso.js';

// trava contra rodar no servidor de verdade: só na máquina do GitHub (ou com CENARIO_LOCAL=1 no PC de quem testa) e só numa
// pasta que o abrir-copia.mjs marcou como cópia de teste
if (!process.env.DADOS || !process.env.ROBO_TESTE || !(process.env.GITHUB_ACTIONS === 'true' || process.env.CENARIO_LOCAL === '1') || !fs.existsSync(path.join(process.env.DADOS, 'copia-de-teste'))) {
  console.error('servidor-copia: só roda numa cópia de teste (DADOS com o arquivo copia-de-teste, ROBO_TESTE, no GitHub Actions ou CENARIO_LOCAL=1). Nunca na Oracle.'); process.exit(2);
}
const CONTAS = new Set(String(process.env.CENARIO_CONTAS || '').split(',').filter(Boolean).map((n) => 'c' + Number(n)));

// ---------- erros do servidor (vão para o relatório) ----------
const ERROS = [];
const erroOrig = console.error.bind(console);
console.error = (...a) => {
  erroOrig(...a);
  const txt = a.map((x) => (x instanceof Error ? `${x.message}\n${String(x.stack || '').split('\n').slice(1, 4).join('\n')}` : String(x))).join(' ').slice(0, 600);
  ERROS.push({ t: Date.now(), txt }); if (ERROS.length > 300) ERROS.shift();
};

// ---------- atalho de teste ----------
// a peça de cada lugar (pernas: a Calça, a última da lista, é a melhor)
const pecaDe = (l) => Object.keys(ITENS).filter((x) => ITENS[x].lugar === l).pop() || null;
export function atalho(sim, j, a) {
  const p = j.prog, feito = [];
  if (Number.isInteger(a.nivel) && a.nivel > (p.nivel | 0)) { p.pontos = (p.pontos | 0) + PONTOS_POR_NIVEL * (a.nivel - p.nivel); p.nivel = a.nivel; p.xp = 0; feito.push(`Nv ${a.nivel}`); }
  if (Number.isFinite(a.ouro) && a.ouro > (p.ouro | 0)) { p.ouro = Math.floor(a.ouro); feito.push(`${p.ouro} de ouro`); }
  if (Number.isInteger(a.raridade)) { // o equipamento todo nessa raridade (e reforço), sem baixar o que já é melhor
    for (const l of LUGARES) {
      const k = pecaDe(l); if (!k) continue;
      const atual = p.equip[l], v = itemValido({ k, r: a.raridade, ...(a.reforco ? { e: a.reforco } : {}) }) || itemValido({ k, r: a.raridade });
      if (v && (!atual || (atual.r | 0) * 100 + (atual.e | 0) < v.r * 100 + (v.e | 0))) p.equip[l] = v;
    }
    feito.push(`equipamento ${'CREÉLM'[a.raridade]}${a.reforco ? `+${a.reforco}` : ''}`);
  }
  for (const it of Array.isArray(a.itens) ? a.itens : []) { const n = guardarQueCabe(p.mochila, { k: it.k, n: it.n || 1 }); feito.push(`${n}x ${it.k}`); }
  if (a.historia && p.hist) { p.hist = { ...p.hist, p: HISTORIA.length, u: HISTORIA[HISTORIA.length - 1].id }; delete p.hist.ac; feito.push('história feita'); }
  if (a.totens) { p.totens = TOTENS.lista.map((t) => t.id); feito.push('totens'); }
  if (Number.isInteger(a.claNv) && p.cla && a.claNv > (p.cla.nv | 0)) { p.cla.nv = a.claNv; feito.push(`clã Nv ${a.claNv}`); sim.baseDoClaMudou?.(j); }
  if (Number.isInteger(a.claCofre) && p.cla && a.claCofre > (p.cla.cofre | 0)) { p.cla.cofre = a.claCofre; feito.push(`cofre ${a.claCofre}`); }
  if (Number.isInteger(a.recrutasNivel) && p.cla) { // os recrutas DO ROBÔ no nível do cenário (nunca recruta de outro clã)
    for (const r of p.cla.m || []) if ((r.nv | 0) < a.recrutasNivel) r.nv = a.recrutasNivel;
    for (const x of sim.recrutasNoMundo(j)) {
      const b = x.amiga; if (!b?.prog || (b.prog.nivel | 0) >= a.recrutasNivel) continue;
      b.prog.pontos = (b.prog.pontos | 0) + PONTOS_POR_NIVEL * (a.recrutasNivel - b.prog.nivel); b.prog.nivel = a.recrutasNivel; b.prog.xp = 0;
      if (Number.isInteger(a.raridade)) for (const l of LUGARES) { const k = pecaDe(l); const v = k && itemValido({ k, r: a.raridade }); if (v && (!b.prog.equip[l] || (b.prog.equip[l].r | 0) < v.r)) b.prog.equip[l] = v; }
      sim.aplicarStatus(b, true); b.progSujo = true;
    }
    feito.push(`recrutas Nv ${a.recrutasNivel}`);
  }
  if (a.curar) { j.vida = j.vidaMax; j.mana = j.manaMax; }
  // as missões do dia dos aliados de novo (a cópia roda quantas vezes precisar no mesmo dia; o botão de reset do André faz igual)
  if (a.repHoje && sim.feitasHojeRep) { const M = sim.feitasHojeRep(j); M.f = {}; M.m = {}; j.progSujo = true; feito.push('missões de aliado de hoje liberadas'); }
  // reputação com um clã aliado (aba Aliados): n pontos no nível 1 do clã (o atalho multiplica pelo nível do clã, como o jogo)
  if (a.rep && typeof a.rep.cla === 'string' && Number.isFinite(a.rep.n) && sim.claRep?.(a.rep.cla)) {
    const R = sim.repCom(j, a.rep.cla); R.r = Math.round(a.rep.n * sim.multCla(a.rep.cla)); R.us = 0; j.progSujo = true;
    feito.push(`reputação ${R.r} com ${a.rep.cla}`);
  }
  // leva o robô e quem está no time dele para perto de (x, z) (a boca de uma dungeon do outro lado do mapa): o teste é a
  // dungeon, não a caminhada de 1 km (a ida a pé das dungeons perto continua sendo testada)
  if (a.levar && Number.isFinite(a.levar.x) && Number.isFinite(a.levar.z)) {
    const quem = [j, ...(j.time?.membros || []).map((id) => sim.jogadores.get(id)).filter((o) => o && o !== j && o.bot)];
    quem.forEach((o, i) => {
      const x = a.levar.x + (i ? Math.cos(i * 2) * 2.5 : 0), z = a.levar.z + (i ? Math.sin(i * 2) * 2.5 : 0), y = sim.terreno.altura(x, z), x0 = o.x, z0 = o.z;
      if (o.montado) o.montado = null;
      Object.assign(o, { x, y, z, vy: 0, chao: true });
      if (o.ia) { o.ia.viagem = null; o.ia.destrava = { x, z, t: sim.tempo }; }
      sim.evento({ t: 'vila', id: o.id, fase: 'chegou', x0, z0, x, y, z });
    });
    feito.push(`levado com ${quem.length - 1} do time para (${Math.round(a.levar.x)}, ${Math.round(a.levar.z)})`);
  }
  sim.aplicarStatus(j, true);
  sim.avisarProg(j);
  sim.evento({ t: 'atalho', para: j.id, feito });
}
const mtOrig = Simulacao.prototype.missaoTeste;
Simulacao.prototype.missaoTeste = function (id, acao) {
  const j = this.jogadores.get(id);
  if (j && !j.bot && CONTAS.has(j.conta) && acao && typeof acao === 'object' && acao.atalho && typeof acao.atalho === 'object') return atalho(this, j, acao.atalho);
  return mtOrig.call(this, id, acao);
};

// ---------- olho: guarda a sala (a Simulacao do passo) ----------
const SIMS = new Set();
// por que o pack da caravana do clã bot não sai (escolta da missão de aliado, 14/12: "a caravana se perdeu" com 0 packs):
// o motivo de cada pack recusado vai para o log do servidor de teste e para /erros (só leitura; o cérebro não muda)
const fazerPackOrig = Simulacao.prototype.fazerPackUm;
if (fazerPackOrig) Simulacao.prototype.fazerPackUm = function (j, mid) {
  const m = fazerPackOrig.call(this, j, mid);
  if (m && j?.ia?.caravana) console.error(`[diag] caravana: ${j.nome} não fez o pack em ${mid}: ${m} (mochila livre ${(j.prog?.mochila || []).filter((o) => !o).length}, ouro ${j.prog?.ouro | 0})`);
  return m;
};
// a caravana do líder bot acabou sem dar certo: o retrato do porquê (carrinho, packs, costas, recusas) vai para /erros
const liderCarOrig = Simulacao.prototype.caravanaLiderAmiga;
if (liderCarOrig) Simulacao.prototype.caravanaLiderAmiga = function (j, C, E, dt) {
  const K = E?.car, antes = K?.fase;
  const r = liderCarOrig.call(this, j, C, E, dt);
  // parado dirigindo (fase carro/ir com o carrinho): menos de 3 m em 60 s = o retrato uma vez por caravana
  if (K && (K.fase === 'carro' || K.fase === 'ir') && j.veiculo === 'carrinho') {
    const P0 = (K._diagP ||= { x: j.x, z: j.z, t: this.tempo });
    if (Math.hypot(j.x - P0.x, j.z - P0.z) > 3) { P0.x = j.x; P0.z = j.z; P0.t = this.tempo; }
    else if (this.tempo - P0.t > 60 && !K._diagParado) {
      K._diagParado = 1;
      const alvo = this.mercadoresPack?.().find((n) => n.id === (K.fase === 'carro' ? K.A : K.B)), c = j.prog?.carrinho, v = j.ia?.viagem, ve = j.veiculoVel ?? j.vel;
      console.error(`[diag] caravana de ${C?.n || C?.id} parada 60 s dirigindo na fase ${K.fase}: ${j.nome} em (${Math.round(j.x)}, ${Math.round(j.z)}), alvo ${alvo ? `${alvo.nome?.split(',')[0]} a ${Math.round(Math.hypot(alvo.x - j.x, alvo.z - j.z))} m` : '?'}, ` +
        `entrada ${j.entrada ? `${(+j.entrada.mx || 0).toFixed(2)},${(+j.entrada.mz || 0).toFixed(2)}` : 'nenhuma'}, trava ${j.trava || 0}, comb ${Math.round(c?.comb || 0)}, vida do carrinho ${Math.round(c?.vida || 0)}, ` +
        `espera escolta ${K.espT ? Math.round(this.tempo - K.espT) + ' s' : 'não'}, empaca ${K.anda ? `${K.anda.n | 0}x (d ${Math.round(K.anda.d)}, há ${Math.round(this.tempo - K.anda.t)} s)` : 'nenhum'}, ` +
        `viagem ${v ? `${v.i | 0}/${v.rota?.length | 0} pontos, falhas ${v.falhas | 0}${v.bloqueio ? ', bloqueio ' + v.bloqueio : ''}` : 'nenhuma'}, av ${j.ia?.av ? (j.ia.av.fase || j.ia.av.tipo || 'sim') : 'não'}, vel ${ve != null ? ve : '?'}, ` +
        `y ${Math.round(j.y || 0)}, chão ${Math.round(this.terreno?.altura?.(j.x, j.z) ?? 0)}`);
    }
  }
  if (K && antes !== 'fim' && K.fase === 'fim' && K.ok === false) {
    const c = j.prog?.carrinho, livre = (j.prog?.mochila || []).filter((o) => !o).length;
    console.error(`[diag] caravana de ${C?.n || C?.id} acabou mal na fase ${antes}: ${j.nome} feitos ${K.feitos | 0}/${K.n | 0}, recusas ${K.travou | 0}, empacou ${!!K.empacou}, ` +
      `carrinho ${c ? `${c.chao ? 'no chão' : 'guardado'}${c.quebrado ? ' quebrado' : ''}, packs ${(c.packs || []).length}, comb ${Math.round(c.comb || 0)}` : 'nenhum'}, carrinho na mochila ${(j.prog?.mochila || []).filter((o) => o?.k === 'carrinho').length}, ` +
      `pack nas costas ${j.prog?.pack ? j.prog.pack.k : 'não'}, packs no chão ${this.packsCaravana?.(K.id)?.length ?? '?'}, mochila livre ${livre}, missão ${!!K.missao}`);
  }
  return r;
};
const passoOrig = Simulacao.prototype.passo;
Simulacao.prototype.passo = function (dt) { SIMS.add(this); return passoOrig.call(this, dt); };

const r1 = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : v);
function prim(o, max = 18) { // só o que é número, texto curto ou booleano (o estado da cabeça do bot sem as rotas)
  const out = {}; let n = 0;
  for (const [k, v] of Object.entries(o || {})) {
    if (n >= max) break;
    if (typeof v === 'number') { out[k] = r1(v); n++; } else if (typeof v === 'boolean') { out[k] = v; n++; } else if (typeof v === 'string' && v.length < 60) { out[k] = v; n++; } else if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.fase === 'string') { out[k] = { fase: v.fase, ...(v.tipo ? { tipo: String(v.tipo) } : {}) }; n++; }
  }
  return out;
}
export function estado(sim, perto = null) {
  const ctx = new Map((sim.amigosIa || []).map((x) => [x.amiga?.id, x]));
  const lideres = new Map(); for (const j of sim.jogadores.values()) if (!j.bot && j.prog?.cla) lideres.set(j.conta, j);
  const jog = [];
  for (const j of sim.jogadores.values()) {
    if (perto && Math.hypot(j.x - perto.x, j.z - perto.z) > perto.r) continue;
    const x = ctx.get(j.id), A = x?.AMIGA;
    jog.push({ id: j.id, nome: j.nome, bot: !!j.bot, conta: j.conta, x: r1(j.x), y: r1(j.y), z: r1(j.z), morto: !!j.morto, vida: Math.round(j.vida || 0), vidaMax: Math.round(j.vidaMax || 0), nv: j.prog?.nivel | 0,
      time: j.time ? { lider: j.time.lider, n: j.time.membros.length } : null, corrida: j.corrida || null, caverna: !!j.caverna, montado: j.montado || null, veiculo: j.veiculo?.k || j.dirigindo || null,
      ...(A ? { aid: A.id, recruta: !!A.recruta, lider: A.lider || null, clanpc: A.clanpc || false, ia: prim(j.ia),
        via: j.ia?.viagem ? { fx: r1(j.ia.viagem.fx), fz: r1(j.ia.viagem.fz), i: j.ia.viagem.i | 0, n: j.ia.viagem.rota?.length | 0, falhas: j.ia.viagem.falhas | 0, bloqueio: j.ia.viagem.bloqueio || null } : null,
        anda: j.entrada && (j.entrada.mx || j.entrada.mz) ? 1 : 0, timeLider: j.time?.lider || null } : {}) });
    if (A?.recruta && lideres.has(A.lider)) { // recruta de jogador: a ordem e o contador dela (o que o menu do clã mostra)
      const r = lideres.get(A.lider).prog.cla.m?.find((o) => o.id === A.id), o = jog[jog.length - 1];
      if (r) { o.fn = r.fn || null; o.oc = r.oc ? { k: r.oc.k, n: r.oc.n | 0, x: r.oc.x | 0, xp: r.oc.xp | 0 } : null; }
      o.mochila = (j.prog?.mochila || []).reduce((n, it) => n + (it ? it.n || 1 : 0), 0); o.vigor = Math.round(j.prog?.vigor?.v ?? -1); o.moral = j.moral ?? j.prog?.moral ?? null;
    }
  }
  const corridas = [...(sim.corridas?.values() || [])].map((C) => ({ id: C.id, dg: C.dg, lider: C.lider, membros: [...C.membros], acabou: !!C.acabou, ondas: C.ondas.filter((w) => w.feita).length + '/' + C.ondas.length, chefe: C.chefe ? { vida: Math.round(C.chefe.vida), morto: !!C.chefe.morto, x: Math.round(C.chefe.x), z: Math.round(C.chefe.z) } : null, vivos: [...C.mobs].filter((e) => !e.morto).length,
    dano: Object.fromEntries([...C.dano].map(([k, v]) => [k, Math.round(v)])), fog: C.fog, bauFalta: C.bauFalta ? [...C.bauFalta] : null, mortes: C.mortes ? Object.fromEntries(C.mortes) : null }));
  // as caravanas dos clãs bot agora (escolta da missão de aliado: o porquê de uma caravana que acaba)
  const lidCar = new Map(); for (const j of sim.jogadores.values()) if (j.ia?.caravana?.lider) lidCar.set(j.ia.caravana.C, j);
  const caravanas = Object.entries(sim.clasNpc || {}).filter(([, E]) => E?.car).map(([cid, E]) => { const K = E.car, L = lidCar.get(cid), c = L?.prog?.carrinho;
    const lid = L ? { nome: L.nome, veiculo: L.veiculo || null, comb: c ? r1(c.comb || 0) : null, quebrado: !!c?.quebrado, noCarro: (c?.packs || []).length, costas: !!L.prog?.pack, empaca: K.anda?.n | 0, espera: K.espT ? r1(sim.tempo - K.espT) : 0 } : null;
    return { cid, lid, fase: K.fase, ok: K.ok ?? null, missao: !!K.missao, feitos: K.feitos | 0, n: K.n | 0, recusas: K.travou | 0, entregues: K.entregues | 0, empacou: !!K.empacou, A: K.A || null, B: K.B || null }; });
  return { tempo: r1(sim.tempo), jogadores: jog, corridas, caravanas };
}

const PORTA_OLHO = Number(process.env.PORT || 2567) + 1;
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const sim = [...SIMS][0];
  res.setHeader('Content-Type', 'application/json');
  if (u.pathname === '/erros') return res.end(JSON.stringify(ERROS.filter((e) => e.t >= Number(u.searchParams.get('desde') || 0))));
  if (!sim) return res.end(JSON.stringify({ tempo: null, jogadores: [], corridas: [] }));
  if (u.pathname === '/estado') {
    const x = Number(u.searchParams.get('x')), z = Number(u.searchParams.get('z')), r = Number(u.searchParams.get('r'));
    return res.end(JSON.stringify(estado(sim, Number.isFinite(x) && Number.isFinite(z) && r > 0 ? { x, z, r } : null)));
  }
  res.statusCode = 404; res.end('{}');
}).listen(PORTA_OLHO, '127.0.0.1');

await import('../../server/index.js');
