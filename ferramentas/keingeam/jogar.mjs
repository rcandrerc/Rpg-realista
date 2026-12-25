// Simulado do Keingeam JOGANDO (André 2026-12-24: "roda um teste de 5, 6 dias, vê o que está errado, e aí roda um de 10"): o
// jogo de verdade do servidor (shared/) numa Simulacao só desta máquina, com o cérebro dele, do Nv 1, sem ninguém ajudar. As
// sessões são as que a cabeça dele sorteia por dia; com ele fora, o mundo anda em passo largo.
// Uso: node ferramentas/keingeam/jogar.mjs [dias=6] [saida.md]   (SEMENTE=n troca a sorte; CLAS=0 tira os clãs bot; PARE=1 para na primeira travada e mostra o porquê;
// GUARDA=arquivo grava a partida no fim de cada dia e ABRE=arquivo continua dela, com `dias` contando do dia 1: dá para jogar os
// primeiros dias sem os clãs bot, bem mais rápido, e continuar com eles; BOTS=n põe os bots que entram agora no Nv n;
// ALMA=n dá n Fragmentos de Alma por dia, no lugar da guerra, quando a partida roda sem os clãs bot)
import { relogio } from '../testes/_relogio-fixo.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Simulacao, MAPA_CLAREIRA, KEINGEAM as K, CIDADE, GUILDA, MUNDO_SEMPRE } from '../../shared/index.js';

const DIAS = Number(process.argv[2] || 6), SAIDA = process.argv[3] || null, H = 3600e3, BRT = 3 * H;
K.dia.extras = []; // as sessões extras do André não entram
relogio.andar(864e5 - ((relogio.agora() - BRT) % 864e5)); // começa à meia-noite de Brasília
const PARTIDA = process.env.ABRE && existsSync(process.env.ABRE) ? JSON.parse(readFileSync(process.env.ABRE, 'utf8')) : null;
if (PARTIDA) relogio.andar(PARTIDA.t - relogio.agora());
const T0 = PARTIDA?.t0 ?? relogio.agora(), hora = (t) => new Date(t - BRT).toISOString().slice(11, 16), dia = () => Math.floor((relogio.agora() - T0) / 864e5) + 1;
const out = [], diz = (l) => { out.push(l); console.log(l); if (SAIDA) writeFileSync(SAIDA, out.join('\n') + '\n'); };

const s = new Simulacao(MAPA_CLAREIRA);
if (process.env.CLAS !== '0') { s.carregarClasNpc(null); for (const x of s.amigosIa) x.amigaEntrar?.(MUNDO_SEMPRE.id, false); }
if (PARTIDA) { // a ordem do servidor (server/index.js): lotes, bases, veios; os recrutas pelo save deles
  s.carregarLotes(PARTIDA.lotes); s.carregarBases(PARTIDA.bases); s.carregarVeios(PARTIDA.veios);
  for (const [id, d] of PARTIDA.npcs) if (!s.npcSalvos?.has(id)) s.carregarNpc(id, d);
}
if (process.env.BOTS) for (const x of s.amigosIa) if (x.amiga) { x.amiga.prog.nivel = Number(process.env.BOTS); s.aplicarStatus(x.amiga); x.amiga.vida = x.amiga.vidaMax; }
const k = s.ligarKeingeam(PARTIDA?.kein || null, () => relogio.agora());
const guardar = () => {
  if (!process.env.GUARDA) return;
  for (const id of s.lotes.keys()) s.lotesMudados.add(id);
  const veios = s.veiosParaSalvar?.() || guardar.veios || null; guardar.veios = veios;
  const ids = new Set((k.prog?.cla?.m || k.j?.prog?.cla?.m || []).map((r) => r.id)); s.npcsParaSalvar();
  writeFileSync(process.env.GUARDA, JSON.stringify({ t0: T0, t: relogio.agora(), lotes: s.lotesParaSalvar(), bases: s.basesCla, veios, npcs: [...(s.npcSalvos || [])].filter(([id]) => ids.has(id)), kein: s.keingeamParaSalvar(true) }));
};
if (!PARTIDA) k.cab.s.r = Number(process.env.SEMENTE ?? 1) * 7919; // as sessões do dia também mudam com a semente
const erros = {}, erro0 = console.error; console.error = (...a) => { const c = a.map((x) => x?.stack?.split('\n').slice(0, 3).join(' ') || String(x)).join(' ').slice(0, 400); erros[c] = (erros[c] | 0) + 1; if (erros[c] === 1) erro0(c); };

// só os monstros perto dele andam (o mapa tem ~1.750): a cada 3 s de jogo troca a lista, sem perder os de longe
let todos = s.inimigos, ativos = null;
const recorte = () => {
  if (ativos) { const vivos = new Set(s.inimigos), eram = new Set(ativos); todos = todos.filter((e) => !eram.has(e) || vivos.has(e)); const tem = new Set(todos); for (const e of s.inimigos) if (!tem.has(e)) todos.push(e); }
  const j = k.j; s.inimigos = ativos = todos.filter((e) => e.bm || e.cr || (j && Math.hypot(e.x - j.x, e.z - j.z) < 260)); ativos = [...ativos];
};

// o que ele fez no dia
let D = null; const novo = () => ({ log: {}, linhas: [], min: {}, mortes: 0, on: 0, parado: 0 });
const anotar0 = k.cab.anotar.bind(k.cab);
k.cab.anotar = (t, tipo, texto) => { if (D) { const c = texto.replace(/\d+/g, 'N'); D.log[c] = (D.log[c] | 0) + 1; if (D.log[c] <= 3) D.linhas.push(`${hora(relogio.agora())} ${texto}`); if (tipo === 'morreu') D.mortes++; } return anotar0(t, tipo, texto); };
const fazendo = (j) => (j.corrida ? 'dungeon' : j.morto ? 'morto' : k.boss ? 'boss' : k.dg ? 'indo à dungeon' : j.prog.repA ? 'missão de reputação' : s.emCombate(j) ? 'lutando' : k.missao ? 'missão' : j.coleta || j.pesca || j.fabrica ? 'coletando/criando' : k.cidO || k.noAlvo && j.leveRota ? 'andando' : j.leveRota ? 'andando' : 'parado');
const missoes = () => { const F = k.cab.s.fez || {}, G = (k.j?.prog || k.prog)?.guilda; return `Missões até aqui: ${F.diaria | 0} diárias, ${F.guilda | 0} contratos da Guilda, ${F.prova | 0} Provas (rank ${GUILDA.ranks[G?.r | 0].r}, ${G?.pg | 0} pontos), reputação ${F.reputacao | 0} cumpridas e ${F.reputacaoFalhou | 0} não cumpridas`; };
const RAR = K.jogo.forja.nomes;
const retrato = () => {
  const p = k.j?.prog || k.prog; if (!p) return 'ainda não entrou';
  const B = Object.values(s.basesCla || {}).find((b) => b.contas?.includes?.(K.conta) || b.dono === K.conta) || (k.j && s.baseDe(k.j)), C = B && s.cidadeDe?.(B);
  const eq = Object.entries(p.equip || {}).filter(([, it]) => it?.k).map(([l, it]) => `${l} ${RAR[it.r | 0]}${it.e ? '+' + it.e : ''}`).join(', ');
  return `Nv ${p.nivel}, ${p.ouro | 0} de ouro, arma ${k.cab.s.arma || 'testando'}, clã ${p.cla ? `${p.cla.n} Nv ${p.cla.nv || 1}, cofre ${p.cla.cofre | 0}, ${(p.cla.m || []).length} recruta(s)` : 'nenhum'}, prédios ${C ? (C.pr || []).filter((o) => !(o.obra > 0)).map((o) => CIDADE.predios[o.t]?.nome || o.t).join(', ') || 'só a Casa do Governador' : 'nenhum'}${C?.gov && !C.gov.fim ? ' (Casa do Governador em obra)' : ''}. Veste: ${eq || 'nada'}. Mochila (${p.mochila.filter(Boolean).length}/${p.mochila.length}): ${Object.entries(p.mochila.filter(Boolean).reduce((a, o) => { (a[o.k] ||= [0, 0])[0]++; a[o.k][1] += o.n || 1; return a; }, {})).sort((a, b) => b[1][0] - a[1][0]).slice(0, 12).map(([c, [n, q]]) => `${c} ${n} (${q})`).join(', ')}`;
};

// por que ele está como está (para achar travada): LIMITE=s de máquina ou ATE=hh:mm (DIA=n) param e mostram
const debug = () => { const j = k.j, e = j && s.inimigos.find((o) => o.id === k.alvo); diz(JSON.stringify({ x: j?.x, y: j?.y, z: j?.z, vida: j?.vida, max: j?.vidaMax, recuando: k.recuando, fugas: k.fugas, alvo: e && [e.tipo, e.nivel, Math.round(Math.hypot(e.x - j.x, e.z - j.z))], campo: k.campo?.nome, campoD: k.campo && j && Math.round(Math.hypot(k.campo.x - j.x, k.campo.z - j.z)), rota: j?.leveRota && [j.leveRota.i, j.leveRota.pontos.length], noAlvo: k.noAlvo, missao: k.missao, dg: k.dg, boss: k.boss, conversa: k.conversa, trava: j?.trava, canal: j?.canal, fabrica: j?.fabrica && 1, coleta: !!j?.coleta, pesca: !!j?.pesca, junto: k.junto, time: !!j?.time, morto: j?.morto, combate: j && s.emCombate(j), modo: j?.modo, ativos: s.inimigos.length, todos: todos.length, pertos: j && s.inimigos.filter((o) => Math.hypot(o.x - j.x, o.z - j.z) < 30).map((o) => o.tipo + o.nivel + (o.morto ? 'x' : '')).join(' '), mochila: j?.prog.mochila.filter(Boolean).length + '/' + j?.prog.mochila.length })); };
// PARE=1: na primeira parada mostra a posição por alguns passos e quais decisões ele fica repetindo, e sai
const porqueParou = () => {
  const j = k.j, ch = {};
 
  for (const m of ['leveIrKein', 'missoesKeingeam', 'tarefaKeingeam', 'pescarKeingeam', 'plantarKeingeam', 'coletaKeingeam', 'guildaKeingeam', 'dungeonKeingeam', 'bossKeingeam', 'cidadeKeingeam', 'bolsaKeingeam', 'vilaKeingeam', 'leilaoKeingeam', 'forjaKeingeam', 'evoluirKeingeam', 'destravarKeingeam', 'baterKeingeam', 'leveParar', 'ferramentaKeingeam', 'dentroKeingeam', 'passeKeingeam']) { const f = s[m]; s[m] = function (...a) { const r = f.apply(this, a); const c = m + ':' + JSON.stringify(m === 'leveIrKein' ? [a[1].x, a[1].z, this.kein.j?.leveRota?.pontos?.length ?? null] : r ?? null)?.slice(0, 120); ch[c] = (ch[c] | 0) + 1; return r; }; } setTimeout(() => 0);
  process.on('exit', () => console.log(ch));
  const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para === K.id) ch['aviso:' + e.texto] = (ch['aviso:' + e.texto] | 0) + 1; return ev0(e); };
  for (let n = 0; n < 400; n++) { s.passo(0.05); if (n % 200 === 0) { const e = s.inimigos.find((o) => o.id === k.alvo); console.log(j.x.toFixed(2), j.z.toFixed(2), 'entrada', j.entrada?.mx?.toFixed(2), j.entrada?.mz?.toFixed(2), 'rota', JSON.stringify(j.leveRota && { i: j.leveRota.i, p: j.leveRota.pontos.slice(0, 3).map((q) => [q.x.toFixed(1), q.z.toFixed(1)]), alvo: j.leveRota.alvo }), 'alvo', k.alvo, e && [e.x.toFixed(1), e.z.toFixed(1), Math.hypot(e.x - j.x, e.z - j.z).toFixed(1)], 'mira', j.leveMira, 'mana', j.mana | 0, 'vis', e && s.visaoLivre?.(j, e)); } } process.exit(0);
};
const tIni = process.hrtime.bigint();
diz(`# Keingeam jogando sozinho: ${DIAS} dias (semente ${process.env.SEMENTE ?? 1}${process.env.CLAS === '0' ? ', sem clãs bot' : ''})`);
const ALMA = Number(process.env.ALMA || 0); let almaDia = 0;
for (let d = dia(); d <= DIAS; d++) {
  D = novo(); let lx = 0, lz = 0, quieto = 0, amostra = 0, corte = 0, px = 0, pz = 0;
  while (dia() === d) {
    if (process.env.LIMITE && process.hrtime.bigint() - tIni > BigInt(process.env.LIMITE) * 1000000000n) { diz(`parou no limite às ${hora(relogio.agora())}: ${retrato()}`); D.linhas.forEach((l) => diz('- ' + l)); debug(); process.exit(0); }
    if (process.env.ATE && hora(relogio.agora()) >= process.env.ATE && d >= (process.env.DIA || 1)) { D.linhas.slice(-12).forEach((l) => diz('- ' + l)); debug(); process.exit(0); }
    const j = k.j;
    if (j && ALMA && almaDia !== d) { almaDia = d; const i = j.prog.mochila.findIndex((o) => !o); if (i >= 0) j.prog.mochila[i] = { k: 'alma_geada', n: ALMA }; }
    if (!j) { if (ativos !== null || s.inimigos.length) { recorte(); s.inimigos = []; ativos = []; } s.passo(1); continue; }
    if ((corte -= 0.05) <= 0) { corte = 3; recorte(); }
    s.passo(0.05); D.on += 0.05;
    if ((amostra -= 0.05) <= 0) { amostra = 5; const f = fazendo(j); D.min[f] = (D.min[f] || 0) + 5 / 60; if (f === 'andando' && Math.hypot(j.x - px, j.z - pz) < 1) D.parado += 5 / 60; px = j.x; pz = j.z;
      // parado sem lutar nem trabalhar por 3 min: mostra o porquê (1 vez por caso; PARE=1 para ali)
      if (Math.hypot(j.x - lx, j.z - lz) > 3 || f === 'lutando' || /^fundindo/.test(k.obra?.o || '') || f === 'coletando/criando' || f === 'dungeon') { lx = j.x; lz = j.z; quieto = 0; } else if (++quieto === 36) { diz(`PAROU às ${hora(relogio.agora())} do dia ${d} (${f})`); debug(); if (process.env.PARE) porqueParou(); }
    }
  }
  diz(`\n## Dia ${d}: jogou ${(D.on / 3600).toFixed(1)} h, morreu ${D.mortes} vezes (${Math.round(Number(process.hrtime.bigint() - tIni) / 6e10)} min de máquina)`);
  diz(retrato());
  diz(missoes());
  diz('Tempo (min): ' + Object.entries(D.min).sort((a, b) => b[1] - a[1]).map(([f, m]) => `${f} ${Math.round(m)}`).join(', ') + (D.parado > 1 ? `; andando sem sair do lugar ${Math.round(D.parado)}` : ''));
  for (const l of D.linhas) diz('- ' + l);
  guardar();
  const rep = Object.entries(D.log).filter(([, n]) => n > 3).sort((a, b) => b[1] - a[1]); if (rep.length) diz('Repetiu: ' + rep.map(([c, n]) => `${c} (${n}x)`).join('; '));
}
if (Object.keys(erros).length) diz('\n## Erros\n' + Object.entries(erros).map(([c, n]) => `- ${n}x ${c}`).join('\n'));
process.exit(0);
