// Mundo sempre ligado (André 2026-12-02: "O mundo continua mesmo que não tinha jogador nenhum online. A partir de agora"):
// o servidor abre a sala do mundo ao ligar, sem ninguém online, com os bots e os recrutas de quem está fora no mundo; o
// jogador entra nessa mesma sala e, saindo, ela não fecha nem tira ninguém. Liga o servidor (server/index.js) com um banco temporário.
// Uso: node ferramentas/testes/mundo-sempre.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'colyseus.js';
import { Contas } from '../../server/contas.js';
import { CLA, MUNDO_SEMPRE } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { apagarPasta, portaLivre } from './_servidor.mjs';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'mundo-sempre-'));
const PORTA = await portaLivre();
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

ok(MUNDO_SEMPRE.ligado === true, 'MUNDO_SEMPRE ligado');
// uma conta com clã e 2 recrutas, fora do jogo há 2 h
const contas = new Contas({ pasta, verificar: async () => ({ sub: 'teste-mundo-sempre', email: 't@mundo.invalid', given_name: 'Teste' }) });
const a = await contas.entrar('x', 'criar'); contas.salvarPersonagem(a.conta.id, { nome: 'Lider', visual: 'ruiva', aparencia: null });
const T = CLA.tiers[0], agora = Date.now();
const m = [sortearRecruta(Math.random, T, 10, agora), sortearRecruta(Math.random, T, 10, agora)];
m[0].fn = { k: 'grind' };
contas.salvarProgresso(a.conta.id, { nivel: 20, ouro: 100, cla: { n: 'Brasa', c: agora, cofre: 5, sem: agora + CLA.semana, m, log: [], nv: 3, saiu: agora - 2 * 3600e3 } });
const sessao = a.sessao, contaId = a.conta.id;
contas.db.close();

const srv = spawn(process.execPath, ['index.js'], { cwd: path.join(raiz, 'server'), env: { ...process.env, DADOS: pasta, PORT: String(PORTA) }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; srv.stdout.on('data', (d) => { log += d; }); srv.stderr.on('data', (d) => { log += d; });
const fim = () => { try { srv.kill(); } catch { /* já saiu */ } apagarPasta(pasta); };
process.on('exit', fim);
let HOST = '';
for (let i = 0; i < 360 && !HOST; i++) {
  for (const h of ['127.0.0.1', '[::1]']) { try { if ((await fetch(`http://${h}:${PORTA}/saude`)).ok) { HOST = h; break; } } catch { /* ainda ligando */ } }
  if (!HOST) await esperar(250);
}
if (!HOST) { console.error('FALHOU o servidor não ligou em 90 s\n' + log.slice(-2000)); process.exit(1); }
const saude = () => fetch(`http://${HOST}:${PORTA}/saude`).then((r) => r.json());
const esperarSaude = async (cond, ms = 20000) => { let s; for (let t = 0; t < ms; t += 250) { s = await saude(); if (cond(s)) return s; await esperar(250); } return s; };

try {
  // 1) ninguém entrou: a sala do mundo já está aberta, com bots, e o passo roda
  let s = await esperarSaude((x) => x.salas === 1 && x.bots > 0 && x.tickMs > 0);
  ok(s.salas === 1, `a sala do mundo abriu sem ninguém online (${s.salas})`);
  ok(s.jogadores === 0, 'nenhum jogador online');
  ok(s.bots >= 2, `bots no mundo sem ninguém online (${s.bots})`);
  ok(s.tickMs > 0, `o mundo anda (passo ${s.tickMs} ms)`);
  ok(/Mundo sempre ligado: \d+ bots/.test(log), 'o servidor avisou no registro');
  const botsSemNinguem = s.bots;

  // 2) o tempo fora do clã (2 h, antes do mundo ligar) foi entregue uma vez e ficou na conta
  const c2 = new Contas({ pasta, verificar: async () => null });
  const prog = c2.lerProgresso(contaId);
  ok(!prog?.cla?.saiu, 'o tempo fora parou de contar (o mundo está ligado)');
  ok((prog?.cla?.log || []).some((l) => /^Fora \(/.test(l.txt)), `o tempo fora (2 h) foi entregue (${(prog?.cla?.log || []).map((l) => l.txt).join(' | ')})`);
  c2.db.close();

  // 3) o líder entra: cai na mesma sala (não abre outra)
  const cliente = new Client(`ws://${HOST}:${PORTA}`);
  const jogo = await cliente.joinOrCreate('clareira', { sessao, nome: 'Lider', json: true, aoi: true });
  await esperar(2500);
  s = await saude();
  ok(s.salas === 1 && s.jogadores === 1, `o jogador entrou na sala do mundo (salas ${s.salas}, jogadores ${s.jogadores})`);

  // 4) o líder sai: a sala fica aberta e os bots continuam (os recrutas dele também)
  await jogo.leave();
  await esperar(2500);
  s = await saude();
  ok(s.salas === 1, 'saindo o último jogador, a sala do mundo não fecha');
  ok(s.jogadores === 0, 'ninguém online de novo');
  ok(s.bots >= botsSemNinguem, `os bots continuam no mundo (${s.bots}, antes ${botsSemNinguem})`);
  const t0 = (await saude()).tickMs; await esperar(1500);
  ok((await saude()).tickMs > 0 && t0 > 0, 'o mundo continua andando sem ninguém');
} catch (e) {
  console.error('FALHOU', e); process.exitCode = 1;
}
process.exit();
