// Cenário dos clãs aliados (André 2026-12-09: "o robô aceita a missão de um clã aliado... escolta... usar a reputação para
// chamar o aliado"; "os erros dele com o robô vão revelar bug dos bots"). Na cópia do mundo de hoje, com os clãs bot da
// Chama no cérebro de verdade:
//  1. abre a aba Aliados (a lista que o app mostra) e escolhe a missão do dia: a Escolta primeiro (a mais quebrada até
//     hoje), senão a Caçada; a Dungeon fica com o cenário das dungeons;
//  2. faz a missão como o jogador: vai ao ponto da tela, segue o líder na estrada, conserta o carrinho quebrado, luta na
//     emboscada, até "Missão cumprida" ou "Missão falhou" (com o motivo e o que o líder fazia);
//  3. usa a reputação: o atalho da cópia dá Conhecido com OUTRO clã da Chama, o robô chama o líder dele para o time e
//     confere se ele vem, segue e sai do time no fim.
// Líder parado, que some, que não volta para o carrinho = culpa do bot; o robô que se perde = culpa do robô.
import { dormir } from '../cliente.mjs';
import { botsDe, errosDesde } from '../relatorio.mjs';

const ESCOLTA_MAX = 45 * 60e3, CACADA_MAX = 20 * 60e3;

async function lista(robo) {
  const t = Date.now();
  robo.mandar('aliados', { acao: 'ver' });
  const ev = await robo.esperarEvento((e) => e.t === 'aliados' && e._t >= t, 6000);
  return ev?.lista || null;
}
const liderDe = async (robo, aid) => (await botsDe(robo, (b) => b.aid === aid))[0] || null;
const resumoLider = (L) => (L ? `${L.nome} Nv ${L.nv} em (${Math.round(L.x)}, ${Math.round(L.z)})${L.morto ? ', caído' : ''}, fase ${L.ia?.fase || '?'}${L.time ? `, time de ${L.time.n}` : ', sem time'}${L.via ? `, indo para (${Math.round(L.via.fx)}, ${Math.round(L.via.fz)}) ponto ${L.via.i}/${L.via.n}${L.via.falhas ? `, ${L.via.falhas} falhas` : ''}${L.via.bloqueio ? `, bloqueio ${L.via.bloqueio}` : ''}` : ''}` : 'não está no mundo');

export async function cenarioAliados(robo, rel, { conta, so = null }) {
  const P = rel.passo, eu = robo.eu;
  const onde = () => ({ x: Math.round(eu.x), z: Math.round(eu.z) });

  // 0. nível e equipamento de quem faz missão de aliado (Nv 50, Épico +5), e time vazio: a missão põe o líder no time
  robo.mandar('atalhoTeste', { acao: { atalho: { nivel: 90, raridade: 3, reforco: 5, curar: true, itens: [{ k: 'pocao', n: 30 }, { k: 'lenha', n: 40 }, { k: 'barra_ferro', n: 5 }], repHoje: true } } }); // lenha e ferro: o conserto do carrinho (8 Lenha + 1 Barra de ferro); Nv 90 Lendário: no Nv 50 ele caía nas lutas da estrada do Caetano (Nv 87) e perdia a escolta
  await robo.esperarEvento((e) => e.t === 'atalho', 8000);
  robo.mandar('time', { acao: 'desfazer' }); await dormir(1500);

  let L0 = await lista(robo);
  if (!P('abrir a aba Aliados (os clãs da Chama)', !!L0?.length, { culpa: 'jogo', motivo: L0 ? 'lista vazia: o robô não é da Chama?' : 'sem resposta' })) return null;
  rel.log?.(`aliados: ${L0.map((c) => `${c.n} (${c.missao?.tipo || 'sem missão'}${c.missao?.feito ? ', ' + c.missao.feito : ''})`).join(' · ')}`);

  // 1-2. a missão do dia
  // todas as Escoltas do dia (a mais quebrada até hoje) e uma Caçada; so = só esses clãs (rodada à mão: aliados:chama3+chama6)
  const livre = L0.filter((c) => c.missao && !c.missao.feito && !c.missao.ativa && (!so || so.includes(c.id)));
  const fila = [...livre.filter((c) => c.missao.tipo === 'escolta'), ...livre.filter((c) => c.missao.tipo === 'cacada').slice(0, 1)];
  const usados = new Set();
  if (P('achar uma missão de Escolta ou Caçada hoje', fila.length > 0, { culpa: 'jogo', motivo: `missões de hoje: ${L0.map((c) => `${c.n} ${c.missao?.tipo || '-'}${c.missao?.feito ? ' (' + c.missao.feito + ')' : ''}`).join(', ')}` })) {
    for (const C of fila) { usados.add(C.id); await missao(robo, P, C, onde); robo.mandar('time', { acao: 'desfazer' }); await dormir(2000); }
  }
  const usado = usados.size ? [...usados][0] : null;

  // 3. chamar um aliado pela reputação (outro clã da Chama, não o da missão)
  L0 = await lista(robo) || L0;
  const alvo = L0.find((c) => !usados.has(c.id) && !c.noTime) || L0.find((c) => c.id !== usado && !c.noTime);
  if (!P('outro clã da Chama para chamar', !!alvo, { culpa: 'jogo' })) return null;
  await chamar(robo, P, alvo, onde);
  return true;
}

async function missao(robo, P, C, onde) {
  const t0 = Date.now(), tipo = C.missao.tipo, nome = `${tipo === 'escolta' ? 'Escolta' : 'Caçada'} de ${C.n}`;
  const t1 = Date.now();
  robo.mandar('aliados', { acao: 'aceitar', cla: C.id });
  await dormir(2500);
  let L = await lista(robo), M = L?.find((c) => c.id === C.id)?.missao;
  if (!P(`${nome}: aceitar`, !!M?.ativa, { culpa: 'jogo', motivo: robo.avisosDesde(t1).join(' | ') || 'a missão não ficou ativa' })) return;
  let lider = await liderDe(robo, C.lider);
  P(`${nome}: o líder entra no time`, !!lider?.time, { culpa: 'bot', motivo: resumoLider(lider), bots: lider ? [lider] : [] });

  const fimMs = tipo === 'escolta' ? ESCOLTA_MAX : CACADA_MAX;
  let ultCar = null, ultimo = null, paradoDesde = 0, avisoParado = false, consertos = 0, lutas = 0, mortes = 0, euAntes = null, pulou = false;
  while (Date.now() - t0 < fimMs) {
    L = await lista(robo); M = L?.find((c) => c.id === C.id)?.missao;
    { const st = await robo.olhar(); const k = st?.caravanas?.find((c) => c.cid === C.id); if (k) ultCar = k; }
    if (!M?.ativa) break;
    // 14/12: o robô terminava 3 rodadas seguidas em (-62, -70) sem cair: um pulo grande sem morte = teleporte do jogo
    { const ag = { x: robo.eu.x, z: robo.eu.z }; if (euAntes && !robo.eu.morto && Math.hypot(ag.x - euAntes.x, ag.z - euAntes.z) > 80 && !pulou) { pulou = true; P(`${nome}: o robô não é teleportado no meio da escolta`, false, { culpa: 'jogo', motivo: `pulou de (${Math.round(euAntes.x)}, ${Math.round(euAntes.z)}) para (${Math.round(ag.x)}, ${Math.round(ag.z)}) · avisos: ${robo.avisosDesde(Date.now() - 20000).join(' | ') || 'nenhum'}` }); } euAntes = ag; }
    if (robo.eu.morto) { mortes++; rel_log(robo, `o robô caiu em (${Math.round(robo.eu.x)}, ${Math.round(robo.eu.z)}) na ${nome}`); await robo.esperar(() => !robo.eu.morto, 30000); continue; }
    // monstro em cima (emboscada, bicho do caminho): luta antes de andar
    // longe do líder (o carrinho foi embora durante a luta: "Volte para perto do líder"), corre atrás dele antes de lutar
    if (tipo === 'escolta' && M.perto && lider && Math.hypot(lider.x - robo.eu.x, lider.z - robo.eu.z) > 30) { const Lp = await liderDe(robo, C.lider); if (Lp) { await robo.ir(Lp.x, Lp.z, { perto: 6, ms: 10000 }); continue; } }
    if (robo.alvoPerto(9)) { lutas++; await robo.limpar(12, 15000); continue; }
    if (M.cons) { // o carrinho quebrou: chega perto e conserta (o botão Consertar)
      await robo.ir(M.cons[0], M.cons[1], { perto: 2.5, ms: 60000 });
      const tc = Date.now(); robo.mandar('aliados', { acao: 'consertar' }); await dormir(2000);
      consertos++; rel_log(robo, `consertar o carrinho: ${robo.avisosDesde(tc).join(' | ') || 'ok'}`);
      continue;
    }
    lider = await liderDe(robo, C.lider);
    if (tipo === 'cacada') { await robo.ir(M.x, M.z, { perto: 6, ms: 60000 }); await robo.limpar(30, 45000); continue; }
    if (!M.perto) { await robo.ir(M.x, M.z, { perto: 4, ms: 15000 }); continue; } // vai ao ponto da tela (o mercador ou o líder)
    // na estrada: segue o líder a pé (ou montado, longe) e confere se ele anda
    if (lider) {
      await robo.ir(lider.x, lider.z, { perto: 5, ms: 15000 });
      if (/estrada/.test(M.txt || '') && ultimo && Math.hypot(lider.x - ultimo.x, lider.z - ultimo.z) < 4) {
        paradoDesde ||= Date.now();
        if (!avisoParado && Date.now() - paradoDesde > 3 * 60e3) { avisoParado = true; P(`${nome}: o líder anda na estrada`, false, { culpa: 'bot', motivo: `parado 3 min na estrada: ${resumoLider(lider)} · ${M.txt}${ultCar ? ` · caravana: fase ${ultCar.fase}${ultCar.lid ? `, ${ultCar.lid.veiculo ? 'dirigindo' : 'a pé'}, combustível ${ultCar.lid.comb}, ${ultCar.lid.noCarro} packs no carrinho${ultCar.lid.quebrado ? ', quebrado' : ''}${ultCar.lid.empaca ? `, empacou ${ultCar.lid.empaca}x` : ''}${ultCar.lid.espera ? `, esperando a escolta há ${ultCar.lid.espera} s` : ''}` : ''}` : ''}`, bots: [lider] }); }
      } else paradoDesde = 0;
      ultimo = { x: lider.x, z: lider.z };
    } else await dormir(3000);
  }
  const fim = robo.avisos.filter((a) => a.t >= t0 && /^Missão (cumprida|falhou)/.test(a.texto)).pop();
  const dur = Math.round((Date.now() - t0) / 60e3);
  const cumpriu = /^Missão cumprida/.test(fim?.texto || '');
  lider = await liderDe(robo, C.lider);
  P(`${nome}: cumprida (${dur} min${consertos ? `, ${consertos} conserto${consertos > 1 ? 's' : ''}` : ''}${lutas ? `, ${lutas} luta${lutas > 1 ? 's' : ''}` : ''}${mortes ? `, o robô caiu ${mortes}x` : ''})`, cumpriu,
    { culpa: /afastou demais/i.test(fim?.texto || '') ? 'robô' : /carrinho|líder|montar a caravana|caravana/i.test(fim?.texto || '') ? 'bot' : fim ? 'jogo' : 'robô', motivo: (fim?.texto || `ainda ativa depois de ${dur} min: ${M?.txt || ''}`) + (ultCar ? ` · caravana vista por último: fase ${ultCar.fase}, ${ultCar.feitos}${ultCar.n ? `/${ultCar.n}` : ''} packs feitos${ultCar.recusas ? ` (${ultCar.recusas} recusas)` : ''}, ${ultCar.entregues} entregues${ultCar.empacou ? ', empacou' : ''}` : ''), bots: lider ? [lider] : [], onde: onde(), avisos: robo.avisosDesde(t0).slice(-6) });
  await dormir(3000);
  lider = await liderDe(robo, C.lider);
  P(`${nome}: o líder sai do time no fim`, !lider?.time || lider.time.lider !== robo.sala.sessionId, { culpa: 'bot', motivo: resumoLider(lider), bots: lider ? [lider] : [] });
  const er = await errosDesde(robo, t0); if (er.length) P(`${nome}: sem erro no servidor`, false, { culpa: 'servidor', motivo: er.slice(-2).map((e) => e.txt.split('\n')[0]).join(' | ') });
}
function rel_log(robo, txt) { robo.log(txt); }

async function chamar(robo, P, C, onde) {
  const nome = `Chamar ${C.n} pela reputação`, t0 = Date.now();
  if (!robo.prog?.cla) { P(`${nome}: o robô tem clã (o líder bot só faz time com líder de clã)`, false, { culpa: 'robô', motivo: 'rode o cenário cla antes do aliados' }); return; }
  robo.mandar('atalhoTeste', { acao: { atalho: { rep: { cla: C.id, n: 150 } } } }); // Conhecido (atalho só da cópia)
  await robo.esperarEvento((e) => e.t === 'atalho', 6000);
  const L = (await lista(robo))?.find((c) => c.id === C.id);
  if (!P(`${nome}: reputação Conhecido`, L?.i >= 1, { culpa: 'robô', motivo: `nível ${L?.nivel}` })) return;
  let lider = await liderDe(robo, C.lider);
  if (!P(`${nome}: o líder está no mundo`, !!lider && !lider.morto, { culpa: 'bot', motivo: resumoLider(lider) })) return;
  robo.mandar('time', { acao: 'desfazer' }); await dormir(1000);
  // vai até perto dele (convite de longe também vale, mas o "Me segue" precisa dele perto)
  await robo.ir(lider.x + 3, lider.z, { perto: 5, ms: 6 * 60e3 });
  const tc = Date.now();
  robo.mandar('time', { acao: 'convidar', com: lider.id });
  await robo.esperar(() => false, 6000);
  lider = await liderDe(robo, C.lider);
  if (!P(`${nome}: o líder aceita e entra no time`, !!lider?.time && lider.time.lider === robo.sala.sessionId, { culpa: 'bot', motivo: `${robo.avisosDesde(tc).join(' | ') || 'sem resposta'} · ${resumoLider(lider)}`, bots: lider ? [lider] : [] })) return;
  P(`${nome}: o aviso do tempo da semana`, robo.avisosDesde(tc).some((a) => /veio ajudar/.test(a)), { culpa: 'jogo', motivo: robo.avisosDesde(tc).join(' | ') });
  // Me segue: anda 40 m e volta; ele vem junto
  robo.mandar('comando', { c: 'segue', para: '*' });
  const x0 = eu0(robo), ang = Math.random() * Math.PI * 2;
  await robo.ir(x0.x + Math.cos(ang) * 40, x0.z + Math.sin(ang) * 40, { perto: 3, ms: 20000 });
  // 14/12: o caminho do robô desviou (água, morro) e ele foi parar a 237 m: aí a culpa é do robô, e ele volta para perto
  const andou = Math.round(Math.hypot(robo.eu.x - x0.x, robo.eu.z - x0.z));
  if (andou > 60) { P(`${nome}: o robô anda só 40 m`, false, { culpa: 'robô', motivo: `andou ${andou} m (caminho desviou)` }); await robo.ir(x0.x, x0.z, { perto: 5, ms: 60000 }); }
  // 30 s parado: a distância dele até o robô a cada 5 s (chegando devagar = caminho longo; se afastando = não segue)
  // 14/12: ele ficou a 112, 211 e 492 m; agora 90 s de 10 em 10 s, a cabeça dele e se o time dele é o do robô
  const ds = [];
  for (let i = 0; i < 9; i++) { await dormir(10000); lider = await liderDe(robo, C.lider); ds.push(lider ? Math.round(Math.hypot(lider.x - robo.eu.x, lider.z - robo.eu.z)) : 999); if (ds[ds.length - 1] < 15 && i >= 2) break; }
  const d = ds[ds.length - 1];
  P(`${nome}: o aliado segue o líder do time`, d < 15, { culpa: 'bot', motivo: `a ${d} m (de 10 em 10 s: ${ds.join(', ')} m; robô em ${Math.round(robo.eu.x)}, ${Math.round(robo.eu.z)}, saiu de ${Math.round(x0.x)}, ${Math.round(x0.z)}) · ${resumoLider(lider)} · time do robô ${lider?.timeLider === robo.sala.sessionId ? 'sim' : 'não'} · cabeça ${JSON.stringify(lider?.ia || {}).slice(0, 300)}`, bots: lider ? [lider] : [] });
  // os recrutas dele vêm como escolta (CLAUDE.md: "ao ser chamado, o líder decide se atende e traz os recrutas dele")
  const dele = await botsDe(robo, (b) => b.clanpc === C.id && b.aid !== C.lider && !b.morto && Math.hypot(b.x - robo.eu.x, b.z - robo.eu.z) < 60);
  rel_log(robo, `recrutas de ${C.n} perto: ${dele.length}`);
  // tira do time: ele sai e volta à vida dele
  const te = Date.now();
  robo.mandar('time', { acao: 'expulsar', com: lider.id }); await dormir(4000);
  lider = await liderDe(robo, C.lider);
  P(`${nome}: tirar do time`, !lider?.time || lider.time.lider !== robo.sala.sessionId, { culpa: 'jogo', motivo: robo.avisosDesde(te).join(' | '), bots: lider ? [lider] : [] });
  const er = await errosDesde(robo, t0); if (er.length) P(`${nome}: sem erro no servidor`, false, { culpa: 'servidor', motivo: er.slice(-2).map((e) => e.txt.split('\n')[0]).join(' | ') });
}
const eu0 = (robo) => ({ x: robo.eu.x, z: robo.eu.z });
