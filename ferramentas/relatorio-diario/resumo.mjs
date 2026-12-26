// Relatório diário dos bots, 9h de Brasília (André 2026-12-22: "você mapeia tudo que aconteceu nas 24 horas e joga nas 9
// horas"; "o que foi encontrado de falha, tanto de travamento, de performance, quanto de bug de inteligência, de travamento
// de desenvolvimento de personagem, tudo tem que ser informado"). Lê o arquivo do diag já aberto (c.json do workflow
// cecilia-conversas.yml: diag.npcs com clasNpc, npcs, teleportes, alarmes, bugs e diario24h; diag.porCelular) e a
// /saude/dia, e escreve o relatório em Markdown, curto, para o Claude só conferir e postar (gasta pouco crédito).
// Janela: as últimas 24 h até a hora do arquivo. O que o servidor guarda por dia de Brasília (teleportes, alarmes) sai da
// diferença entre as fotos de hora em hora do diario24h (server/diario-bots.js); sem a foto de 24 h atrás, ontem inteiro
// + hoje, e o relatório diz isso.
// Uso: node ferramentas/relatorio-diario/resumo.mjs <c.json> [saude.json] > relatorio.md
import fs from 'node:fs';

const [arq, arqSaude] = process.argv.slice(2);
if (!arq) { console.error('uso: node resumo.mjs <c.json> [saude.json]'); process.exit(2); }
const c = JSON.parse(fs.readFileSync(arq, 'utf8'));
const S = arqSaude && fs.existsSync(arqSaude) ? JSON.parse(fs.readFileSync(arqSaude, 'utf8')) : null;
const N = c.diag?.npcs || {}, DI = N.diario24h && !N.diario24h.erro ? N.diario24h : null;
const FIM = DI?.agora || c.t || Date.now(), INI = FIM - 24 * 3600e3;
const BR = 3 * 3600e3;
const hora = (ms) => new Date(ms - BR).toISOString().slice(11, 16);
const diaHora = (ms) => { const s = new Date(ms - BR).toISOString(); return `${s.slice(8, 10)}/${s.slice(5, 7)} ${s.slice(11, 16)}`; };
const diaBR = (ms) => new Date(ms - BR).toISOString().slice(0, 10);
const HOJE = diaBR(FIM), ONTEM = diaBR(FIM - 864e5);
const na = (t) => t >= INI && t <= FIM;
const out = [];
const p = (...l) => out.push(...l);
const lado = (r) => (r === 'geada' ? 'Geada' : r === 'chama' ? 'Chama' : r || '–');
const soma = (o) => Object.values(o || {}).reduce((a, b) => a + (b | 0), 0);
const top = (o, n = 3) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n);
const nomeDg = { fenda: 'Fenda', velados: 'Velados', rio: 'Rio', cristal: 'Cristal', forja: 'Forja', montanha: 'Montanha' };

const C = Array.isArray(N.clasNpc) ? N.clasNpc : [];
const fotos = DI?.fotos || [];
// a foto mais perto de 24 h atrás (até 90 min de folga): sem ela, as contas por dia somam ontem inteiro + hoje
const f0 = fotos.filter((f) => f.t <= INI + 90 * 60e3).sort((a, b) => Math.abs(a.t - INI) - Math.abs(b.t - INI))[0] || null;
const janela24 = !!f0;
const cobre = janela24 ? `${diaHora(f0.t)} às ${diaHora(FIM)}` : `${diaHora(INI)} às ${diaHora(FIM)}`;

// eventos: o diário de 24 h do servidor; sem ele (antes do servidor novo), o diário de evolução dos líderes (curto)
const eventos = [], porId = new Map((N.npcs || []).map((n) => [n.id, n]));
const cla = new Map(); for (const K of C) for (const m of K.membros || []) cla.set(m.id, K.id);
if (DI) for (const e of DI.eventos || []) if (na(e.t)) eventos.push(e);
const mortes = []; // { t (hora), id, n, c, m, g, l, por }
if (DI) for (const [h, H] of Object.entries(DI.mortes || {})) if (na(h * 3600e3 + 1800e3)) for (const [id, M] of Object.entries(H)) mortes.push({ t: h * 3600e3, id, ...M });
let fonteCurta = null;
if (!DI || !(DI.eventos?.length || Object.keys(DI.mortes || {}).length)) {
  let menor = FIM;
  for (const n of N.npcs || []) {
    const ev = (n.evolucao || []).filter((e) => na(e.t)); if (!ev.length) continue;
    menor = Math.min(menor, ev[0].t);
    for (const e of ev) {
      if (e.o === 'morreu') { const parts = String(e.txt).split(' · '), por = parts.find((x) => x.startsWith('por ')) || ''; mortes.push({ t: e.t, id: n.id, n: n.nome, c: cla.get(n.id), m: 1, g: /^por guerra/.test(por) ? 1 : 0, l: { [parts[0]]: 1 }, por: { [por.replace(/^por (guerra, )?/, '') || '?']: 1 } }); } else eventos.push({ t: e.t, id: n.id, n: n.nome, c: cla.get(n.id), nv: e.nv, o: e.o, txt: e.txt });
    }
  }
  fonteCurta = `só o diário dos 12 líderes, que guarda as últimas 40 linhas (desde ${diaHora(menor)}); os recrutas ainda não entram`;
}
const mortesDe = (f) => mortes.filter(f).reduce((a, m) => ({ m: a.m + m.m, g: a.g + m.g }), { m: 0, g: 0 });

// contas por dia (teleportes, alarmes): janela = hoje + (ontem no fim - ontem na foto de 24 h atrás)
const porJanela = (atual, antiga, campo) => {
  const hoje = atual.find((D) => D.dia === HOJE), ontem = atual.find((D) => D.dia === ONTEM), velho = antiga?.find((D) => D.dia === ONTEM);
  const r = {}; const add = (o, s = 1) => { for (const [k, v] of Object.entries(o || {})) r[k] = (r[k] || 0) + s * (v | 0); };
  add(hoje?.[campo]); add(ontem?.[campo]); if (velho) add(velho[campo], -1);
  for (const k of Object.keys(r)) if (r[k] <= 0) delete r[k];
  return r;
};

p(`## Relatório dos bots, ${cobre}`, '');
if (!janela24) p(`_O servidor ainda não tem a foto de 24 h atrás: mortes e eventos cobrem ${fonteCurta || 'desde que o diário começou'}; teleportes e alarmes somam ontem inteiro + hoje._`, '');

// ---------- 1) CLÃS BOT ----------
const nvAntes = new Map(); if (f0) for (const K of f0.clas || []) for (const m of K.m || []) nvAntes.set(m.id, m.nv);
const nvClaAntes = new Map((f0?.clas || []).map((K) => [K.id, K.nv]));
const corridas = (DI?.corridas || []).filter((r) => na(r.t));
const fotoFim = fotos[fotos.length - 1];
// o clã do Keingeam na mesma tabela (André 2026-12-26: "inclui ele como se fosse um dos clãs"); clas = todos agora
const CL = DI?.clas || fotoFim?.clas || [], KG = CL.find((K) => K.id === 'keingeam');
if (KG) C.push({ id: KG.id, nome: KG.n, raca: KG.raca, nv: KG.nv, membros: (KG.m || []).map((m) => ({ id: m.id, nome: m.n, nv: m.nv, papel: m.p, ...(m.p === 'lider' ? { status: KG.on ? N.keingeam?.atividade || 'jogando' : 'fora do jogo' } : {}) })) });
const kgLog = (N.keingeam?.diario || []).filter((e) => na(e.t));
p('### Clãs bot', '', '| Clã | Nv clã | Bots | Líder | Recrutas | Mortes (guerra) | Dungeon | Passe guardado | Agora |', '|---|---|---|---|---|---|---|---|---|');
const parados = [];
for (const K of C) {
  const L = (K.membros || []).find((m) => m.papel === 'lider') || {}, R = (K.membros || []).filter((m) => m.papel === 'recruta');
  const ganho = (m) => { const a = nvAntes.get(m.id); if (a == null) return ''; const d = (m.nv | 0) - a; if (d <= 0 && m.noMundo !== false) parados.push(`${m.nome} ${m.nv} (${K.nome})`); return d > 0 ? ` (+${d})` : ' (+0)'; };
  const mm = mortesDe((m) => m.c === K.id || cla.get(m.id) === K.id);
  if (K.id === 'keingeam') mm.m += kgLog.filter((e) => e.o === 'morreu').length;
  const dg = corridas.filter((r) => r.cla === K.id).map((r) => `${nomeDg[r.dg] || r.dg} ${r.ok ? 'venceu' : 'perdeu'} ${Math.round(r.seg / 60)} min (${r.grupo})`);
  const dgEv = eventos.filter((e) => e.o === 'dungeon' && (e.c === K.id || cla.get(e.id) === K.id)).map((e) => e.txt.replace(/^dungeon do clã: /, ''));
  const dgTxt = dg.length ? dg.join('; ') : dgEv.length ? [...new Set(dgEv)].slice(-2).join(' → ') : 'não foi';
  const mat = fotoFim?.clas?.find((x) => x.id === K.id)?.mat; const matTxt = mat ? top(mat, 3).map(([k, n]) => `${k} ${n}`).join(', ') || 'nada' : '–';
  const agora = L.noMundo === false ? 'fora do mundo' : L.morto ? 'morto' : L.status || L.av?.fase || L.fase || '–';
  const nvc = nvClaAntes.has(K.id) && nvClaAntes.get(K.id) !== K.nv ? `${nvClaAntes.get(K.id)}→${K.nv}` : `${K.nv}`;
  p(`| ${lado(K.raca)} · ${K.nome} | ${nvc} | ${1 + R.length + (K.membros || []).filter((m) => m.papel === 'fixo').length} | ${L.nome || '–'} ${L.nv ?? ''}${ganho(L)} | ${R.length ? R.map((r) => `${r.nome} ${r.nv}${ganho(r)}`).join(', ') : '0'} | ${mm.m} (${mm.g}) | ${dgTxt} | ${matTxt} | ${agora} |`);
}
const tot = mortesDe(() => true);
// ouro, equipamento e packs de cada clã (André 2026-12-26)
if (CL.some((K) => (K.m || []).some((m) => m.eq))) {
  const mil = (v) => Math.round(v || 0).toLocaleString('pt-BR'), PK = {}, hs = Object.keys(DI?.packs || {}).map(Number).filter((h) => na(h * 3600e3 + 1800e3));
  for (const h of hs) for (const [id, M] of Object.entries(DI.packs[h])) { const T = (PK[id] ||= {}); for (const [k, v] of Object.entries(M)) T[k] = (T[k] || 0) + v; }
  const RAR = ['Mítica', 'Lendária', 'Épica', 'Rara', 'Comum'], ini = Math.min(...Object.keys(DI?.packs || {}).map(Number));
  p('', '### Ouro, equipamento e packs', '', `| Clã | Nv | Bots | Cofre | Ouro do líder | Ouro dos recrutas | Peças (${RAR.join(' / ')}) | Packs feitos | Entregues | Não chegaram | Viagens que falharam | Roubados do inimigo | Ouro dos packs |`, `|${'---|'.repeat(13)}`);
  for (const K of CL) {
    const M = K.m || [], Ld = M.find((m) => m.p === 'lider'), eq = [4, 3, 2, 1, 0].map((r) => M.reduce((a, m) => a + (m.eq?.[r] | 0), 0)), T = PK[K.id] || {};
    // sem caravana (o Keingeam leva o pack sozinho): o que não chegou é o que fez e não entregou
    const nao = T.viagens ? T.naoEnt | 0 : Math.max(0, (T.fez | 0) - (T.ent | 0) + (T.roubado | 0));
    p(`| ${K.n} | ${K.nv} | ${M.length} | ${mil(K.cofre)} | ${mil(Ld?.ouro)} | ${mil(M.filter((m) => m !== Ld).reduce((a, m) => a + (m.ouro | 0), 0))} | ${eq.join(' / ')} | ${T.fez | 0} | ${T.ent | 0} | ${nao} | ${T.falhou | 0} de ${T.viagens | 0}${T.empacou || T.caiu ? ` (${[T.caiu && `líder caiu ${T.caiu}`, T.empacou && `empacou ${T.empacou}`].filter(Boolean).join(', ')})` : ''} | ${T.roubado | 0} | ${mil(T.ouro)} |`);
  }
  if (Number.isFinite(ini) && ini * 3600e3 > INI + 3600e3) p('', `_Packs contados desde ${diaHora(ini * 3600e3)}, quando o servidor começou a anotar._`);
}
p('', `Somando: ${tot.m} mortes de bot, ${tot.g} na guerra Chama x Geada${fonteCurta ? ' (só líderes)' : ''}.`);
if (nvAntes.size) p(parados.length ? `**Sem subir de nível em 24 h:** ${parados.join(', ')}.` : 'Todo bot dos clãs subiu de nível nas 24 h.');

// ---------- 2) RAID ----------
const raids = DI?.raids || {};
const linhasRaid = [];
for (const d of [ONTEM, HOJE]) for (const [ld, r] of Object.entries(raids[d] || {})) linhasRaid.push(`${d.slice(8)}/${d.slice(5, 7)} ${lado(ld)}: ${r.alvos.join(' > ') || 'sem boss'}, ${r.membrosMax} bots, ${r.chegaramMax} no encontro, ${r.feita ? `BOSS CAIU${r.fim ? ' às ' + hora(r.fim) : ''}` : r.atacou ? 'atacou e o boss não caiu' : 'não atacou'}`);
const raidEv = eventos.filter((e) => e.o === 'raid');
p('', '### Raid do boss de mundo (20h-22h)', '');
if (linhasRaid.length) p(...linhasRaid.map((l) => `- ${l}`));
else if (raidEv.length) p(...[...new Set(raidEv.map((e) => `${e.n}: ${e.txt}`))].slice(0, 6).map((l) => `- ${l}`));
else p('- Nenhuma raid anotada na janela.');

// ---------- 3) FALHAS ----------
p('', '### Falhas e travadas', '');
// mortes em série
const porBot = {}; for (const m of mortes) { const B = (porBot[m.id] ||= { n: m.n, c: m.c, m: 0, g: 0, l: {}, por: {} }); B.m += m.m; B.g += m.g; for (const [k, v] of Object.entries(m.l || {})) B.l[k] = (B.l[k] || 0) + v; for (const [k, v] of Object.entries(m.por || {})) B.por[k] = (B.por[k] || 0) + v; }
const serie = Object.values(porBot).filter((B) => B.m - B.g >= 6).sort((a, b) => (b.m - b.g) - (a.m - a.g)).slice(0, 6);
if (serie.length) p('**Mortes por monstro em série (fora da guerra):**', ...serie.map((B) => `- ${B.n}: ${B.m - B.g} por monstro (${B.g} na guerra); onde: ${top(B.l, 2).map(([k, v]) => `${k} ${v}x`).join(', ')}; quem: ${top(B.por, 2).map(([k, v]) => `${k} ${v}x`).join(', ')}`));
const guerraMax = Object.values(porBot).sort((a, b) => b.g - a.g).slice(0, 3);
if (guerraMax.length && guerraMax[0].g) p(`- Mais mortes na guerra: ${guerraMax.map((B) => `${B.n} ${B.g}`).join(', ')}.`);
// loja aliada e totem (server/diario-bots.js): quantas vezes, de quem, e o que a volta da caça decidiu
const lojaEv = eventos.filter((e) => e.o === 'loja'), totemEv = eventos.filter((e) => e.o === 'totem'), voltas = {};
for (const [h, H] of Object.entries(DI?.lojas || {})) if (na(h * 3600e3)) for (const M of Object.values(H)) for (const [k, v] of Object.entries(M)) if (Number.isFinite(v)) voltas[k] = (voltas[k] || 0) + v;
const porNome = (l) => top(l.reduce((o, e) => { o[e.n] = (o[e.n] || 0) + 1; return o; }, {}), 4).map(([k, v]) => `${k} ${v}`).join(', ');
if (DI?.lojas) p(`**Loja aliada: ${lojaEv.length} paradas**${lojaEv.length ? ` (${porNome(lojaEv)})` : ''} · **totem: ${totemEv.length} viagens**, ${totemEv.filter((e) => /\(cidade\)/.test(e.txt)).length} para cidade${totemEv.length ? ` (${porNome(totemEv)})` : ''} · escolhas na volta: ${top(voltas, 9).map(([k, v]) => `${k} ${v}`).join(', ') || 'nenhuma'}`);
const travou = eventos.filter((e) => e.o === 'travou');
if (travou.length) p('**Travou (missão parada):**', ...travou.slice(-6).map((e) => `- ${diaHora(e.t)} ${e.n}: ${e.txt}`));
const dgProb = eventos.filter((e) => e.o === 'dungeon' && /sem passe|desisti|acabou|perdemos/.test(e.txt));
if (dgProb.length) p('**Dungeon que não deu certo:**', ...[...new Map(dgProb.map((e) => [e.n + e.txt, e])).values()].slice(-8).map((e) => `- ${diaHora(e.t)} ${e.n}: ${e.txt.replace(/^dungeon do clã: /, '')}`));

// alarmes
const AL = Array.isArray(N.alarmes) ? N.alarmes : [];
const f0al = f0?.alarmes;
const tiposAl = porJanela(AL, f0al, 'tipos');
const nomesAl = { bot_preso: 'preso querendo andar', bot_morte_laco: 'morrendo em laço', bot_item_sumiu: 'barco/carrinho/ferramenta sumiu', caravana_empacou: 'caravana empacou', caravana_parada: 'caravana parada', carrinho_vazio: 'caravana saiu vazia', vai_e_volta: 'vai e volta sem resultado', recurso_nao_achado: 'recurso não achado', ordem_sem_progresso: 'ordem sem progresso', material_sumiu: 'material sumiu do clã', ouro_sumiu: 'ouro sumiu', bot_parado: 'parado com tarefa', bot_caido: 'caído', mortes_mesmo_lugar: 'mortes no mesmo lugar', missao_parada: 'missão parada', escolta_carrinho: 'escolta: carrinho', escolta_empacou: 'escolta empacou', item_sumiu: 'item de jogador sumiu', corrida_parada: 'dungeon parada', corrida_longa: 'dungeon longa demais' };
if (soma(tiposAl)) {
  p(`**Alarmes do servidor: ${soma(tiposAl)}** (${top(tiposAl, 12).map(([k, v]) => `${nomesAl[k] || k} ${v}`).join(', ')})`);
  const ex = []; for (const D of AL.filter((D) => D.dia === HOJE || D.dia === ONTEM)) for (const [tipo, l] of Object.entries(D.porTipo || {})) for (const a of l.slice(-2)) ex.push({ tipo, ...a, dia: D.dia });
  const vistos = new Set();
  for (const [tipo] of top(tiposAl, 6)) {
    const a = ex.filter((x) => x.tipo === tipo).pop(); if (!a || vistos.has(tipo)) continue; vistos.add(tipo);
    p(`- ex. ${nomesAl[tipo] || tipo}: ${a.dia.slice(8)}/${a.dia.slice(5, 7)} ${String(a.h || '').slice(0, 5)} ${a.quem || a.nome || ''}${a.cla ? ` (${a.cla})` : ''} em ${a.x},${a.z}${a.item ? `, ${a.item}` : ''}: ${a.porque || a.est || ''}`);
  }
} else p('- Nenhum alarme do servidor na janela.');
// teleportes
const TP = Array.isArray(N.teleportes) ? N.teleportes : [];
const tpBots = porJanela(TP, f0?.tele, 'bots'), tpMot = porJanela(TP, f0?.tele, 'motivos');
if (soma(tpBots)) {
  const pontos = (TP.find((D) => D.dia === HOJE)?.pontos || []).slice(0, 3);
  p(`**Teleportes de destrava: ${soma(tpBots)}** (${top(tpMot, 4).map(([k, v]) => `${k} ${v}`).join(', ')}); quem mais: ${top(tpBots, 3).map(([k, v]) => `${k} ${v}`).join(', ')}${pontos.length ? `; onde mais trava hoje: ${pontos.map((P) => `${P.x},${P.z} ${P.n}x (${top(P.obst, 1).map(([k]) => k).join('') || '?'})`).join(', ')}` : ''}.`);
}
// bugs reportados pelo botão
const bugs = (Array.isArray(N.bugs) ? N.bugs : []).filter((b) => { const t = Date.parse(String(b.h).replace(' ', 'T') + ':00-03:00'); return !Number.isFinite(t) || na(t); });
if (bugs.length) p(`**Reportar bug (${bugs.length}):**`, ...bugs.slice(-5).map((b) => `- ${b.h} ${b.nome} Nv ${b.nv} em ${b.pos?.x ?? '?'},${b.pos?.z ?? '?'}: ${b.estado || ''}${b.missao ? ` · ${b.missao}` : ''}`));

// ---------- 4) SERVIDOR ----------
p('', '### Servidor e celular', '');
if (S) {
  const cm = S.comMaisBots || {};
  p(`- Servidor nas últimas ${S.cobreH ?? 24} h: até ${S.botsMax} bots (às ${cm.t ? hora(cm.t) : '?'}, passo ${cm.passo ?? '?'} ms) · passo médio ${S.passoMedioMs} ms, pico ${S.passoPicoMs} ms, ${S.minAcima} de ${S.minutos} min acima de 50 ms · memória até ${S.memMaxMb} MB.`);
  const partes = top(Object.fromEntries(Object.entries(S.partes?.partes || {}).map(([k, v]) => [k, v.culpa | 0])), 3).filter(([, v]) => v);
  if (partes.length) p(`- Quem segurou os passos lentos: ${partes.map(([k, v]) => `${k} ${v}x`).join(', ')}.`);
  const lista = S.lista || [];
  const picos = lista.filter((a) => a.pico >= 500).sort((a, b) => b.pico - a.pico).slice(0, 3);
  if (picos.length) p(`- Engasgos de 0,5 s ou mais: ${picos.map((a) => `${hora(a.t)} ${Math.round(a.pico)} ms (${a.bots} bots)`).join(', ')}.`);
} else p('- A /saude/dia não respondeu.');
// celular do André (Poco X7 = aparelho 2412DPC0AG)
const cel = (c.diag?.celulares || []).find((x) => x.ap === '2412DPC0AG'), P = cel && c.diag?.porCelular?.[cel.inst];
if (P) {
  // o registro mandado de novo depois de a linha cair (reenvio) é o mesmo segundo: conta uma vez só (pelo "quando" do app)
  // app em segundo plano (ele trocou de app ou apagou a tela) vira um "quadro" de segundos a minutos: não é travada nem FPS
  const FUNDO = 5000;
  const R = (P.resumo || []).filter((e) => na(e.servidor) && !((e.pior || 0) > FUNDO)), L = [...new Map((P.lentidao || []).filter((e) => na(e.servidor) && !e.tipo && !e.pausa && !((e.pior || 0) > FUNDO)).map((e) => [e.quando ?? e.servidor, e])).values()];
  if (!R.length) p('- Poco: você não jogou nas 24 h.');
  else {
    const mediana = (l) => { const f = l.map((e) => e.fps).filter((x) => x != null).sort((a, b) => a - b); return f[Math.floor(f.length / 2)]; }, med = mediana(R);
    // com a bateria a 42 °C o jogo trava em 30 (regra do André): mais minutos quentes baixam a mediana sem o jogo piorar
    // (26/12: 37,9 -> 31,7 com 40 nos dois dias fora do limite). O que compara um dia com o outro é o FPS sem esse limite
    const livre = R.filter((e) => e.limite !== 30), preso = R.length - livre.length;
    const fpsTxt = livre.length && preso ? `${mediana(livre)?.toFixed(1)} sem o limite de calor (${livre.length} min) e ${preso} min presos em 30 pela bateria quente; geral ${med?.toFixed(1)}` : `${med?.toFixed(1)}${preso ? ' (tudo preso em 30 pela bateria quente)' : ''}`;
    const tr = L.filter((e) => (e.pior || 0) >= 250), um = tr.filter((e) => e.pior >= 1000);
    // a causa sai do PIOR quadro do segundo (qev: o que cada parte gastou nele; 25/12) e, se nenhuma parte marcada explica,
    // do pedaço do quadro que pesou (qfim = desenho, qfila = chamadas adiadas, qnos = nós sem marca, qfis = física),
    // da montagem de pipelines (pip) ou da rede. Contêineres (rede, online...) cedem a vez à parte de dentro
    const CONT = new Set(['rede', 'online', 'rx:foto', 'rx:eventos', 'm:lod_inimigos', 'base_cla', 'm:heroi', 'm:hud', 'rx:jogadores', 'o:aparencia', 'o:vestir', 'm:camera', 'ar:lore']);
    const causa = (e) => {
      const q = Object.entries(e.qev || {}).sort((a, b) => b[1] - a[1]), max = q.length ? q[0][1] : 0;
      if (max >= 0.5 * e.pior) { const f = q.find(([k, v]) => !CONT.has(k) && v >= 0.3 * max); return (f ? f[0] : q[0][0]).replace(/^m:/, ''); }
      if ((e.pip || 0) > 0) return 'pipeline';
      if ((e.foto_ms || 0) >= 1000 || (e.ping || 0) >= 1000 || (e.posGap || 0) >= 1000) return 'rede';
      const sg = [['desenho', e.qfim], ['adiadas', e.qfila], ['nós sem marca', e.qnos], ['física', e.qfis], ['antes do desenho', e.qpos]].filter(([, v]) => Number.isFinite(v)).sort((a, b) => b[1] - a[1]);
      if (sg.length && sg[0][1] >= 0.5 * e.pior) return sg[0][0] + ((e.qdnos || 0) >= 100 ? ` (+${e.qdnos} nós)` : '');
      return 'sem marca';
    };
    const porC = {}; for (const e of tr) porC[causa(e)] = (porC[causa(e)] || 0) + 1;
    const pior = tr.reduce((m, e) => (e.pior > (m?.pior || 0) ? e : m), null);
    p(`- Poco (app ${[...new Set(R.map((e) => e.versao))].join(', ')}): ${R.length} min jogando, FPS mediana ${fpsTxt}, travadas de 0,25 s ou mais ${tr.length} (${um.length} de 1 s ou mais)${pior ? `, a pior ${pior.pior} ms às ${hora(pior.servidor)} (${causa(pior)})` : ''}${tr.length ? `; causas: ${top(porC, 4).map(([k, v]) => `${k} ${v}`).join(', ')}` : ''}.`);
  }
}
console.log(out.join('\n'));
