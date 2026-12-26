// O servidor reinicia com o jogador dentro da dungeon e ele volta com a tela carregando (André 2026-12-26: "na DG, quando
// reseta, voltei em outro lugar e apanhei"; "a tela de carregamento era pro jogador nem existir no mundo"). Servidor de
// verdade, dois processos na mesma pasta de dados: no chefe e no meio das salas, em combate e fora dele, e no campo aberto em
// combate. No segundo, o app aberto religa sozinho, fecha, abre de novo e carrega por 12 s com monstros colados nele.
// Mede: onde aparece, se algum monstro mira nele e se perde vida antes de a tela sair (a da dungeon também).
// Uso: node ferramentas/testes/dungeon-reinicio-servidor.mjs [chefe-luta|chefe-calmo|meio-luta|meio-calmo|campo-luta]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from 'colyseus.js';
import { matchMaker } from '@colyseus/core';
import { Simulacao, DUNGEON_MONTANHA, naAreaSegura } from '../../shared/index.js';
import { Contas } from '../../server/contas.js';
import { apagarPasta, portaLivre } from './_servidor.mjs';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (fn, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { if (fn()) return true; await esperar(50); } return !!fn(); };
const F = process.env.FASE_REINICIO ? JSON.parse(process.env.FASE_REINICIO) : null;

if (!F) { // quem chama: cada caso são dois processos, um depois do outro
  const casos = process.argv.slice(2).length ? process.argv.slice(2) : ['chefe-luta', 'meio-calmo', 'campo-luta']; // os outros dois rodam à mão (tempo do CI)
  const processo = (dados) => new Promise((fim) => {
    const f = spawn(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, FASE_REINICIO: JSON.stringify(dados) } });
    let sai = '', err = ''; f.stdout.on('data', (d) => { sai += d; }); f.stderr.on('data', (d) => { err += d; });
    const t = setTimeout(() => f.kill('SIGKILL'), 240000);
    f.on('close', (code) => { clearTimeout(t); fim({ code, tudo: sai + err, linhas: (sai + err).split('\n').filter((l) => /^(ok|FALHOU|  em )/.test(l)) }); });
  });
  const umCaso = async (caso) => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'dungeon-reinicio-'));
    const contas = new Contas({ pasta, verificar: async () => ({ sub: 'teste-dr', email: 'teste@reinicio.invalid', given_name: 'Teste' }) });
    const r = await contas.entrar('x', 'criar'); contas.salvarPersonagem(r.conta.id, { nome: 'Teste', visual: 'ruiva', aparencia: null }); contas.db.close();
    for (const fase of ['antes', 'depois']) {
      const p = await processo({ fase, caso, pasta, conta: r.conta.id, sessao: r.sessao });
      for (const l of p.linhas) (l.startsWith('FALHOU') ? console.error : console.log)(l);
      ok(p.code === 0, `${caso}: ${fase} do reinício`);
      if (p.code !== 0) console.log(`  código ${p.code}, fim da saída:\n` + p.tudo.split('\n').slice(-25).join('\n')); // o motivo fica no registro
      if (p.code !== 0) break;
    }
    apagarPasta(pasta);
  };
  const fila = [...casos]; await Promise.all([0, 1].map(async () => { while (fila.length) await umCaso(fila.shift()); }));
  process.exit();
}

const PORTA = await portaLivre();
Object.assign(process.env, { DADOS: F.pasta, PORT: String(PORTA) });
let sim = null;
const add = Simulacao.prototype.adicionarJogador;
Simulacao.prototype.adicionarJogador = function (...a) { sim = this; return add.apply(this, a); };
await import('../../server/index.js');
let HOST = '';
for (let i = 0; i < 360 && !HOST; i++) {
  for (const h of ['127.0.0.1', '[::1]']) { try { if ((await fetch(`http://${h}:${PORTA}/saude`)).ok) { HOST = h; break; } } catch { /* ligando */ } }
  if (!HOST) await esperar(250);
}
const cliente = new Client(`ws://${HOST}:${PORTA}`);
const entrar = async () => { const s = await cliente.joinOrCreate('clareira', { sessao: F.sessao, nome: 'Teste', json: true, aoi: true }); s.onMessage('*', () => {}); return s; };
const meu = () => [...sim.jogadores.values()].find((j) => !j.bot && j.conta === 'c' + F.conta);
const [onde, como] = F.caso.split('-'), T = F.caso, guarda = path.join(F.pasta, 'antes.json');
const sorte = { id: 'golpe', tipo: 'goblin', nivel: 1, vida: 9999, vidaMax: 9999, defesa: 0, trava: 0 };
// monstros de verdade, colados no herói, com vida que não acaba (os recrutas não limpam a sala)
const colar = (C, j, quantos = 4) => {
  const l = [];
  for (let i = 0; i < quantos; i++) {
    const p = { x: j.x + Math.cos(i * 1.6) * 1.6, z: j.z + Math.sin(i * 1.6) * 1.6, y: j.y };
    const e = C ? sim.criarMobCorrida(C, C.ondas[0].m[0][0], 40, p) : sim.inimigos.filter((m) => !m.morto && !m.bm && !l.includes(m) && !m.cr)[i];
    if (!e) continue;
    Object.assign(e, p, { vida: 1e9, vidaMax: 1e9 }); if (e.casa) e.casa = { ...e.casa, x: p.x, z: p.z }; l.push(e);
  }
  return l;
};
try {
  let sala = await entrar(), j = meu();
  for (let v = -1; ;) { const t = sim.tempo; await esperar(500); if (t > 0 && sim.tempo - t < 0.8) break; if (++v > 60) throw new Error('o relógio do servidor não assentou'); }
  if (F.fase === 'antes') {
    sim.soltarEntrada(j.id); Object.assign(j.prog, { nivel: 60 });
    if (onde === 'campo') {
      let achou = null;
      for (let r = 60; r < 400 && !achou; r += 20) for (let a = 0; a < 6.28 && !achou; a += 0.3) {
        const x = j.x + Math.cos(a) * r, z = j.z + Math.sin(a) * r, y = sim.terreno.altura(x, z);
        if (!naAreaSegura(x, z) && !sim.mapa.agua?.(x, z) && y > 0) achou = { x, y, z };
      }
      Object.assign(j, achou, { cliente: null });
    } else {
      const C = sim.abrirCorrida(j, DUNGEON_MONTANHA); sim.entrarNaDungeon(C, j);
      const chefe = C.ondas.find((o) => o.chefe), alvo = onde === 'chefe' ? chefe : C.ondas[Math.floor(C.ondas.length / 2)], n = C.D.nos[alvo.no];
      for (const w of C.ondas) if (w !== alvo && (onde === 'chefe' || w.i < alvo.i)) w.feita = true;
      C.mortos = onde === 'chefe' ? sim.minMobsCorrida(C) + 2 : 20;
      Object.assign(j, { x: n.x + n.r * 0.4, z: n.z, y: n.y, cliente: null }); j.vida = j.vidaMax = 1e9;
      await ate(() => alvo.feita, 15000); ok(alvo.feita, `${T}: ${onde === 'chefe' ? 'o chefe' : 'a onda do meio'} nasceu`);
    }
    j.vida = j.vidaMax = 1e9;
    if (como === 'luta') { sim.ferir(j, 5, Object.assign(sorte, { x: j.x, y: j.y, z: j.z })); ok(sim.presoNaLuta(j), `${T}: em combate na hora do reinício`); } else j.lutouT = -1e9;
    sim.marcarTimeRecrutas(j);
    fs.writeFileSync(guarda, JSON.stringify({ x: j.x, y: j.y, z: j.z }));
    await matchMaker.remoteRoomCall(sala.roomId ?? sala.id, 'salvarProgressos', []); // como o reiniciarComAviso: grava com ele conectado e sai
    process.exit(process.exitCode || 0);
  }
  const antes = JSON.parse(fs.readFileSync(guarda, 'utf8')), longe = () => Math.hypot(meu().x - antes.x, meu().z - antes.z);
  const C = onde === 'campo' ? null : sim.corridas?.get(j.corrida);
  ok(longe() < 4 && (onde === 'campo' || !!C), `${T}: volta no mesmo lugar (${longe().toFixed(1)} m)`);
  let mobs = colar(C, j), mirou = 0, vida = 0, mins = 1e9;
  const zerar = () => { j = meu(); j.vidaMax = Math.max(j.vidaMax, 5000); j.vida = vida = j.vidaMax; mirou = 0; mins = 1e9; };
  const olhar = async (ms) => { for (const t = Date.now(); Date.now() - t < ms;) { j = meu(); if (j) { mins = Math.min(mins, j.vida); if (sim.inimigos.some((e) => sim.inimigosDe(e).includes(j))) mirou++; } await esperar(50); } };
  const passou = (m) => ok(mins >= vida && !mirou, `${T}: ${m} (vida perdida ${Math.round(vida - mins)}, vezes mirado ${mirou})`);
  // 1) o app estava aberto: religa sem capa e diz 'entrei' na hora; vem a tela preta da dungeon, com o dedo no joystick
  if (C) {
    zerar(); sala.send('entrei'); sala.send('entrada', { mx: 1, mz: 0, correr: true });
    await olhar(2500); sala.send('entrada', { mx: 0, mz: 0 }); passou('app aberto, tela preta da dungeon');
    sala.send('entrei'); await esperar(300); ok(!sim.entrando(meu()), `${T}: a tela saiu, ele existe de novo`);
  }
  // 2) fecha fora de combate e abre de novo: 12 s de capa, com os monstros colados
  j = meu(); j.lutouT = -1e9; for (const e of mobs) e.trava = 1e9; await esperar(200); j.lutouT = -1e9; j.vida = 5000;
  sala.leave(true); await ate(() => !meu(), 3000); await esperar(1500);
  sala = await entrar(); for (const e of mobs) e.trava = 0; j = meu();
  if (C) { const C2 = sim.corridas.get(j.corrida); ok(!!C2, `${T}: reabriu o app: segue na dungeon`); }
  for (const e of mobs) e.morto = true; mobs = colar(C, j); zerar();
  await olhar(12000); passou('reabriu o app, 12 s de capa');
  ok(sim.entrando(meu()), `${T}: a proteção segue até o app avisar`);
  sala.send('entrei'); if (C) { await olhar(2000); passou('e a tela preta da dungeon depois da capa'); sala.send('entrei'); }
  await esperar(200); ok(!sim.entrando(meu()), `${T}: tela aberta, volta ao mundo`);
  zerar(); await olhar(6000); console.log(`  em ${T}: 6 s depois da tela, vida perdida ${Math.round(vida - mins)}, mirado ${mirou} vezes`);
  ok(mirou > 0, `${T}: aí sim os monstros enxergam`);
  // 3) agora em combate: fecha e abre, sem proteção nenhuma (regra do André de 26/12)
  j = meu(); sim.ferir(j, 5, Object.assign(sorte, { x: j.x, y: j.y, z: j.z })); sala.leave(true); await esperar(600);
  sala = await entrar(); j = meu(); ok(!sim.entrando(j) && sim.presoNaLuta(j), `${T}: fechou em combate e voltou: sem proteção`);
} catch (e) { console.error('FALHOU', F.caso, e); process.exitCode = 1; }
process.exit();
