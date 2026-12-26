// O que o simulado com guerra anota (André 2026-12-26: "um simulado com 6 clãs, Keingeam e PvP rolando solto pra ver o que
// acontece"): cada queda (quem, de quê, onde), abates da guerra, packs entregues e roubados, carrinho quebrado, árvore plantada
// (na cidade do clã, na fazenda pública ou fora), planador, os alarmes do servidor (server/alarmes.js), erros do código e conta
// impossível (posição sem número, ouro negativo, montado na dungeon). SÓ OLHA: nada muda no jogo. Usado pelo semana.mjs (KEIN=1).
import { CLAS_NPC, FAZENDAS_PLANTIO, KEINGEAM as K } from '../../shared/index.js';
import { Alarmes, ALARMES } from '../../server/alarmes.js';

export function medidas(s, { relogio, T0, salvo = null, antes = null }) {
  const BRT = 3 * 3600e3, hora = (t = relogio.agora()) => new Date(t - BRT).toISOString().slice(11, 16), dia = () => Math.floor((relogio.agora() - T0) / 864e5) + 1;
  const claDe = (j) => { if (!j) return null; if (j.kein) return 'keingeam'; const x = s.amigoIaDe?.(j), id = x?.AMIGA.id; return x?.AMIGA.clanpc || CLAS_NPC.find((C) => C.lider === id)?.id || (x?.AMIGA.recruta ? 'keingeam' : null); }; // recruta sem clanpc = do clã do Keingeam (o único jogador daqui)
  const M = { quedas: [], packs: [], carrinhos: [], arvores: [], sanidade: {}, erros: {}, planadorS: {}, kein: [], rouboPegou: [], ouroDia: [], alarmes: null, ...(antes || {}) };
  const conta = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  const trocar = (nome, f) => { const v = s[nome]; if (typeof v !== 'function') { conta(M.erros, `medida sem gancho: ${nome}`); return; } s[nome] = function (...a) { return f.call(this, (...b) => v.apply(this, b), ...a); }; };

  // quedas: quem deu o golpe final sai de quedaDe (bot) no fim do passo; no Keingeam, do jogador que bateu ou do monstro mais perto
  const novas = [];
  trocar('morreuComCarga', function (f, c) {
    const alg = c.pvpDe && this.tempo - (c.pvpT ?? -1e9) <= 15 ? this.jogadores.get(c.pvpDe) : null;
    const perto = c.bot ? null : this.inimigos.reduce((m, e) => { const d = e.morto ? 1e9 : Math.hypot(e.x - c.x, e.z - c.z); return d < 25 && (!m || d < m.d) ? { d, e } : m; }, null)?.e;
    const q = { d: dia(), h: hora(), id: c.id, n: c.nome, cla: claDe(c), nv: c.prog?.nivel | 0, x: Math.round(c.x), z: Math.round(c.z), fase: [c.ia?.fase, c.ia?.av?.fase, c.ia?.av?.c?.id].filter(Boolean).join('/') || null,
      dg: c.corrida ? 1 : 0, pack: c.prog?.pack ? 1 : 0, car: c.veiculo || null, alg: alg ? { n: alg.nome, cla: claDe(alg), nv: alg.prog?.nivel | 0 } : null, mob: perto ? `${perto.tipo} Nv ${perto.nivel || 1}` : null };
    M.quedas.push(q); novas.push([q, c]); return f(c);
  });
  // packs: caravana de clã bot (cofre), pack roubado vendido, e os do Keingeam (contados pela bolsa e pela venda)
  trocar('entregarPackCaravana', function (f, j, L, E, C, B) { const o0 = E.cofre | 0, rb = !!j.prog.pack?.rb, cla = claDe(L), r = f(j, L, E, C, B); M.packs.push({ d: dia(), h: hora(), cla, por: j.nome, ouro: (E.cofre | 0) - o0, rb }); return r; });
  trocar('danoVeiculo', function (f, dono, tipo, dano, de, ...r) { const c = dono?.prog?.carrinho, antes = !!c?.quebrado, v = f(dono, tipo, dano, de, ...r); if (tipo === 'carrinho' && c?.quebrado && !antes) M.carrinhos.push({ d: dia(), h: hora(), cla: claDe(dono), dono: dono.nome, por: de ? de.nome || de.tipo : null, porCla: claDe(de), packs: c.packs?.length | 0 }); return v; });
  const sementes = (j) => (j?.prog?.mochila || []).reduce((a, o) => a + (String(o?.k || '').startsWith('semente_') ? o.n || 1 : 0), 0);
  trocar('plantarArvore', function (f, id, m) {
    const j = this.jogadores.get(id), n0 = sementes(j), r = f(id, m);
    if (j && sementes(j) < n0) { const F = FAZENDAS_PLANTIO.find((o) => Math.hypot(o.x - j.x, o.z - j.z) < o.r + 8), B = Object.values(this.basesCla || {}).find((b) => Math.hypot(b.x - j.x, b.z - j.z) < 60); M.arvores.push({ d: dia(), n: j.nome, cla: claDe(j), onde: F ? F.id : B ? 'cidade' : 'fora', cid: B ? B.dono : undefined, x: Math.round(j.x), z: Math.round(j.z) }); }
    return r;
  });

  // erros do código: o servidor engole muitos com console.error; aqui cada texto conta (o primeiro aparece no log)
  for (const nivel of ['error', 'warn']) { const v = console[nivel]; console[nivel] = (...a) => { const t = a.map((x) => x?.stack?.split('\n').slice(0, 4).join(' ') || String(x)).join(' ').replace(/-?\d+(\.\d+)?/g, 'N').slice(0, 500); conta(M.erros, t); if (M.erros[t] === 1) v(`[dia ${dia()} ${hora()}]`, ...a); }; }

  // Keingeam: a cabeça dele no relógio do simulado, sessões que ela mesma sorteia (sem as horas extras do André), do Nv 1
  K.dia.extras = [];
  const k = s.ligarKeingeam(salvo, () => relogio.agora()); if (!salvo) k.cab.s.r = Number(process.env.SEMENTE ?? 1) * 7919;
  let D = null; const novoDia = () => ({ log: {}, linhas: [], onS: 0, parado: [] });
  const anotar0 = k.cab.anotar.bind(k.cab);
  k.cab.anotar = (t, tipo, texto, ...r) => { const c = String(texto).replace(/\d+/g, 'N'); conta(D.log, c); if (D.log[c] <= 2) D.linhas.push(`${hora()} ${texto}`); return anotar0(t, tipo, texto, ...r); };
  D = novoDia();

  const al = new Alarmes(); let alT = 0, olhaT = 0, packAntes = new Map();
  let kx = 0, kz = 0, kquieto = 0, kdisse = false;
  return {
    M, k, claDe,
    passo(dt) {
      if (novas.length) { for (const [q, c] of novas) { const de = c.bot ? c.quedaDe : null; q.guerra = !!(de?.guerra || (q.alg && (!de || de.tipo === 'jogador'))); if (de) q.de = de.tipo === 'jogador' ? de.nome || 'jogador' : `${de.tipo} Nv ${de.nivel}`; else q.de = q.guerra ? q.alg.n : q.mob; } novas.length = 0; }
      if (k.j) D.onS += dt;
      if ((alT += dt) >= ALARMES.passoS) { alT = 0; try { al.passo([s]); } catch (e) { console.error('alarmes:', e); } }
      if ((olhaT += dt) < 5) return; olhaT = 0;
      for (const j of s.jogadores.values()) {
        const p = j.prog; if (!p) continue; const nome = j.nome;
        if (!Number.isFinite(j.x + j.y + j.z)) conta(M.sanidade, `posição sem número: ${nome}`);
        if (!Number.isFinite(j.vida)) conta(M.sanidade, `vida sem número: ${nome}`);
        if (!(p.ouro >= 0)) conta(M.sanidade, `ouro negativo ou sem número: ${nome}`);
        if (p.mochila.some((o) => o && !((o.n ?? 1) > 0))) conta(M.sanidade, `item com quantidade zero ou negativa: ${nome}`);
        if (j.corrida && (j.montado || j.planando || j.veiculo)) conta(M.sanidade, `montado, planando ou de veículo na dungeon: ${nome}`);
        if (j.planando || (j.planoT != null && s.tempo - j.planoT < 1)) conta(M.planadorS, nome, 5);
        const rb = !!p.pack?.rb; if (rb && !packAntes.get(j.id)) M.rouboPegou.push({ d: dia(), h: hora(), n: nome, cla: claDe(j) }); packAntes.set(j.id, rb);
      }
      const j = k.j; // Keingeam 5 min no mesmo lugar sem lutar nem trabalhar: anota o porquê
      if (!j || Math.hypot(j.x - kx, j.z - kz) > 3 || j.morto || s.emCombate(j) || j.coleta || j.pesca || j.fabrica || j.corrida || /^fundindo/.test(k.obra?.o || '')) { kx = j?.x || 0; kz = j?.z || 0; kquieto = 0; kdisse = false; }
      else if (++kquieto >= 60 && !kdisse) { kdisse = true; D.parado.push({ h: hora(), x: Math.round(j.x), z: Math.round(j.z), missao: k.missao?.k || k.missao?.t || (k.missao ? 'missão' : null), dg: !!k.dg, boss: !!k.boss, obra: k.obra?.o || k.cidO?.o || null, noAlvo: k.noAlvo ?? null, rota: !!j.leveRota, junto: !!k.junto }); }
    },
    // fecha o dia d: devolve as linhas do resumo
    dia(d) {
      const L = [], Q = M.quedas.filter((q) => q.d === d), por = {}; for (const q of Q) { const o = (por[q.cla] ||= { g: 0, m: 0, dg: 0, matou: 0 }); if (q.guerra) { o.g++; if (q.alg?.cla) (por[q.alg.cla] ||= { g: 0, m: 0, dg: 0, matou: 0 }).matou++; } else if (q.dg) o.dg++; else o.m++; }
      L.push(`  quedas: ${Object.entries(por).map(([c, o]) => `${c} ${o.g} guerra/${o.m} monstro/${o.dg} dungeon, matou ${o.matou}`).join(' · ') || 'nenhuma'}`);
      const P = M.packs.filter((p) => p.d === d), pc = {}; for (const p of P) { const o = (pc[p.cla] ||= [0, 0]); o[0]++; o[1] += p.ouro; }
      L.push(`  packs: ${Object.entries(pc).map(([c, o]) => `${c} ${o[0]} (${o[1]} ouro)`).join(' · ') || 'nenhum'} · roubados na mão ${M.rouboPegou.filter((r) => r.d === d).length} · carrinhos quebrados ${M.carrinhos.filter((r) => r.d === d).length}`);
      const A = {}; for (const a of M.arvores) if (a.d === d) conta(A, `${a.cla}@${a.onde}`); L.push(`  árvores: ${Object.entries(A).map(([c, n]) => `${c} ${n}`).join(', ') || 'nenhuma'}`);
      L.push(`  planador (s até agora): ${JSON.stringify(M.planadorS)}`);
      M.alarmes = al.relatorio(); const R = M.alarmes.at(-1); if (R) L.push(`  alarmes ${R.dia}: ${R.total} ${JSON.stringify(R.tipos)}${R.erros ? ' ERRO ' + R.erro : ''}`);
      let r = null; try { r = s.retratoKeingeam(); } catch (e) { console.error('retratoKeingeam', e); }
      const F = k.cab.s.fez || {}; if (r) delete r.diario;
      M.kein.push({ d, ...D, r, fez: { ...F } }); L.push(`  Keingeam: Nv ${r?.nivel}, ${r?.ouro} ouro, jogou ${(D.onS / 3600).toFixed(1)} h, clã ${JSON.stringify(r?.cla)}, Era ${r?.era}, fez ${JSON.stringify(F)}${D.parado.length ? `, parado ${D.parado.length}x ${JSON.stringify(D.parado.slice(0, 3))}` : ''}`);
      const er = Object.entries(M.erros).sort((a, b) => b[1] - a[1]).slice(0, 6); if (er.length) L.push('  erros/avisos: ' + er.map(([t, n]) => `${n}x ${t.slice(0, 160)}`).join(' | '));
      if (Object.keys(M.sanidade).length) L.push('  IMPOSSÍVEL: ' + JSON.stringify(M.sanidade));
      D = novoDia(); return L;
    },
  };
}
