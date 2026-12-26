// Caiu na dungeon, no servidor de verdade (André 2026-12-25; as regras estão em dungeon-queda.mjs): o app entra pela rede,
// abre a dungeon com os recrutas, a conexão cai e ele entra de novo na hora; religa com o mesmo token; fica fora mais de
// 20 s; e o servidor reinicia (outro processo, a mesma pasta de dados). Sempre volta para dentro com os recrutas.
// Uso: node ferramentas/testes/dungeon-queda-servidor.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from 'colyseus.js';
import { Simulacao, DUNGEON_MONTANHA } from '../../shared/index.js';
import { Contas } from '../../server/contas.js';
import { apagarPasta, portaLivre } from './_servidor.mjs';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (fn, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { if (fn()) return true; await esperar(50); } return !!fn(); };
const fase = process.env.FASE_QUEDA ? JSON.parse(process.env.FASE_QUEDA) : null; // o processo de depois do reinício
const pasta = fase?.pasta || fs.mkdtempSync(path.join(os.tmpdir(), 'dungeon-queda-'));
let conta = fase?.conta, sessao = fase?.sessao;
if (!fase) {
  const contas = new Contas({ pasta, verificar: async () => ({ sub: 'teste-dg', email: 'teste@dungeon.invalid', given_name: 'Teste' }) });
  const r = await contas.entrar('x', 'criar'); conta = r.conta.id; sessao = r.sessao;
  contas.salvarPersonagem(conta, { nome: 'Teste', visual: 'ruiva', aparencia: null });
  contas.db.close();
}
const PORTA = await portaLivre();
Object.assign(process.env, { DADOS: pasta, PORT: String(PORTA) });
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
const entrar = async () => { const s = await cliente.joinOrCreate('clareira', { sessao, nome: 'Teste', json: true, aoi: true }); s.onMessage('*', () => {}); return s; };
const meu = () => [...sim.jogadores.values()].find((j) => !j.bot && j.conta === 'c' + conta);
const comigo = () => { const j = meu(); return [...sim.jogadores.values()].filter((b) => b.bot && j?.corrida && b.corrida === j.corrida && b.time === j.time && sim.naDungeon(b)).length; };
const dentro = (n) => { const j = meu(); return !!j && !!j.corrida && sim.corridas.has(j.corrida) && sim.naDungeon(j) && comigo() === n; };
const forte = () => { for (const j of sim.jogadores.values()) if (j.corrida) j.vida = j.vidaMax = 1e9; };
try {
  let sala = await entrar(), j = meu();
  if (fase) {
    ok(await ate(() => dentro(fase.n), 30000), `o servidor reiniciou: de volta à dungeon com os recrutas (${comigo()} de ${fase.n})`);
    ok(sim.corridas.get(meu().corrida)?.fog != null && sim.corridas.size === 1, 'uma corrida só');
  } else {
    sim.soltarEntrada(j.id); Object.assign(j.prog, { nivel: 60, ouro: 900000 });
    const r = sim.mapa.npcs.find((n) => n.funcao === 'recrutador'); Object.assign(j, { x: r.x + 1, z: r.z, y: sim.terreno.altura(r.x + 1, r.z) });
    sim.cla(j.id, { acao: 'fundar', nome: 'Queda' }); j.prog.cla.nv = 6;
    for (let i = 0; i < 2; i++) sim.cla(j.id, { acao: 'recrutar', tier: 'veterano' });
    for (const x of sim.recrutasNoMundo(j)) { Object.assign(x.amiga, { x: j.x + 1, z: j.z }); sim.time(j.id, { acao: 'convidar', com: x.amiga.id }); }
    await ate(() => j.time?.membros.length === 3, 8000);
    const C = sim.abrirCorrida(j, DUNGEON_MONTANHA); sim.entrarNaDungeon(C, j); forte();
    const n = comigo(); ok(n === 2 && dentro(2), `entrou com ${n} recrutas`);
    sala.connection.close(); await esperar(600);
    sala = await entrar(); await esperar(1500);
    ok(meu().id !== j.id && meu().corrida === C.id && dentro(n), `caiu e entrou de novo na hora: ${comigo()} de ${n} com ele, na mesma corrida`);
    j = meu(); sim.soltarEntrada(j.id); forte();
    const token = sala.reconnectionToken; sala.connection.close(); await esperar(600);
    sala = await cliente.reconnect(token); sala.onMessage('*', () => {}); await esperar(500);
    ok(meu() === j && dentro(n), 'religou com o mesmo token: segue lá dentro');
    sala.connection.close();
    ok(await ate(() => !meu(), 60000), 'mais de 20 s fora: o herói sai do mundo');
    await esperar(8000); ok(sim.corridas.has(C.id), 'e a corrida espera por ele');
    sala = await entrar(); await esperar(1500);
    ok(meu().corrida === C.id && dentro(n), `voltou: ${comigo()} de ${n} com ele, na mesma corrida`);
    sim.soltarEntrada(meu().id); forte();
    // o reinício com aviso marca o time dos recrutas e grava tudo (server/index.js reiniciarComAviso)
    sim.marcarTimeRecrutas(meu()); sala.leave(true); await ate(() => !meu(), 25000); await esperar(300);
    const f = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, FASE_QUEDA: JSON.stringify({ pasta, conta, sessao, n }) }, encoding: 'utf8', timeout: 240000 });
    process.stdout.write(f.stdout.split('\n').filter((l) => l.startsWith('ok')).join('\n') + '\n'); process.stderr.write(f.stderr.split('\n').filter((l) => /FALHOU/.test(l)).join('\n'));
    ok(f.status === 0, 'depois do reinício deu certo');
  }
} catch (e) { console.error('FALHOU', e); process.exitCode = 1; }
if (!fase) apagarPasta(pasta);
process.exit();
