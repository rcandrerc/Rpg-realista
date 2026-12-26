// Sair em combate (André 2026-12-24: "mesmo que a pessoa feche o jogo, ele continue em combate... só depois desses 10
// segundos, sem receber dano ou dar dano nenhum, que ele consegue sair"). Dano de jogador, bot ou monstro, dado ou levado.
// 1) a conta da luta na simulação; 2) o servidor de verdade: cair ou fechar o app na luta deixa o herói no mundo, apanhando,
// e quem volta assume o mesmo herói, sem cura e sem a proteção da tela de carregamento, contra monstro ou jogador (André 2026-12-26).
// Uso: node ferramentas/testes/sair-em-combate.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from 'colyseus.js';
import { Simulacao, MAPA_CLAREIRA, ESTAMINA, naAreaSegura } from '../../shared/index.js';
import { Contas } from '../../server/contas.js';
import { apagarPasta, portaLivre } from './_servidor.mjs';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (fn, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { if (fn()) return true; await esperar(50); } return !!fn(); };

{ // 1) a conta
  const s = new Simulacao(MAPA_CLAREIRA);
  const entra = (id, x) => { const j = s.adicionarJogador(id, id, 'ruiva', { conta: id }); Object.assign(j, { x, z: 0, criando: false }); return j; };
  const a = entra('a', 300), b = entra('b', 301);
  const m = { id: 'm', tipo: 'goblin', nivel: 1, x: 300, y: 0, z: 1, vida: 9999, vidaMax: 9999, defesa: 0, trava: 0 };
  ok(ESTAMINA.sair === 10 && !s.presoNaLuta(a), 'fora de luta pode sair');
  s.ferir(a, 5, m); ok(s.presoNaLuta(a), 'levou dano de monstro: preso na luta');
  s.tempo += 9.9; ok(s.presoNaLuta(a), 'aos 9,9 s ainda preso');
  s.ferir(a, 5, m); s.tempo += 9.9; ok(s.presoNaLuta(a), 'cada golpe recomeça os 10 s');
  s.tempo += 0.2; ok(!s.presoNaLuta(a), '10 s sem dano: pode sair');
  s.ferir(m, 5, a); ok(s.presoNaLuta(a), 'deu dano: preso na luta');
  s.tempo += 11; a.x = b.x = 4000; s.feridaDot(b, { k: 'veneno', n: 1 }); ok(s.presoNaLuta(b) && !s.presoNaLuta(a), 'veneno também conta');
  // o app correndo com o dedo no joystick e a internet cai: o herói para (não foge sozinho da luta)
  Object.assign(a, { x: 300, z: 0, ciente: true, cliente: { t: s.tempo }, vivoT: s.tempo }); s.entrada('a', { mx: 1, mz: 0, correr: true });
  for (let i = 0; i < 200; i++) s.passo(0.05);
  ok(Math.hypot(a.x - 300, a.z) < 1, `calou correndo: 10 s depois está no mesmo lugar (${Math.hypot(a.x - 300, a.z).toFixed(1)} m)`);
  a.lutouT = s.tempo; a.morto = true; ok(!s.presoNaLuta(a), 'morto já não está na luta');
}

// 2) o servidor, no mesmo processo para o teste alcançar a sala
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sair-combate-'));
const PORTA = await portaLivre();
const contas = new Contas({ pasta, verificar: async () => ({ sub: 'teste-sair', email: 'teste@sair.invalid', given_name: 'Teste' }) });
const r = await contas.entrar('x', 'criar');
contas.salvarPersonagem(r.conta.id, { nome: 'Teste', visual: 'ruiva', aparencia: null });
contas.db.close();
Object.assign(process.env, { DADOS: pasta, PORT: String(PORTA) });
let sim = null; // a simulação da sala
const add = Simulacao.prototype.adicionarJogador;
Simulacao.prototype.adicionarJogador = function (...a) { sim = this; return add.apply(this, a); };
await import('../../server/index.js');
let HOST = '';
for (let i = 0; i < 360 && !HOST; i++) {
  for (const h of ['127.0.0.1', '[::1]']) { try { if ((await fetch(`http://${h}:${PORTA}/saude`)).ok) { HOST = h; break; } } catch { /* ligando */ } }
  if (!HOST) await esperar(250);
}
const cliente = new Client(`ws://${HOST}:${PORTA}`);
const entrar = async () => { const s = await cliente.joinOrCreate('clareira', { sessao: r.sessao, nome: 'Teste', json: true, aoi: true }); s.onMessage('*', () => {}); return s; };
const meu = () => [...sim.jogadores.values()].filter((j) => !j.bot && j.conta === 'c' + r.conta.id);
const lobo = { id: 'teste', tipo: 'goblin', nivel: 1, x: 0, y: 0, z: 0, vida: 9999, vidaMax: 9999, defesa: 0, trava: 0 };
// fora das áreas seguras (lá ninguém apanha) e longe dos monstros de verdade
const campo = (j) => {
  for (let r = 60; r < 400; r += 20) for (let a = 0; a < 6.28; a += 0.3) {
    const x = j.x + Math.cos(a) * r, z = j.z + Math.sin(a) * r, y = sim.terreno.altura(x, z);
    if (!naAreaSegura(x, z) && !sim.mapa.agua?.(x, z) && y > 0 && !sim.inimigos.some((e) => Math.hypot(e.x - x, e.z - z) < 45)) return Object.assign(j, { x, y, z });
  }
};
const bater = (j, n = 3) => sim.ferir(j, n, Object.assign(lobo, { x: j.x, z: j.z }));
try {
  // fechou o app por querer (saída consentida) no meio da luta
  // sala.leave só termina quando o servidor solta o herói: aqui ninguém espera por ele
  let sala = await entrar(), j = meu()[0];
  // recém-ligado, o servidor corre atrás do tempo que passou ligando: espera o relógio dele andar no passo certo
  for (let v = -1; ;) { const t = sim.tempo; await esperar(500); if (t > 0 && sim.tempo - t < 0.8) break; if (++v > 40) throw new Error('o relógio do servidor não assentou'); }
  ok(sim.entrando(j), 'entrada normal: protegido enquanto carrega');
  sim.soltarEntrada(j.id); campo(j); bater(j);
  sala.leave(true); await esperar(800);
  ok(meu()[0] === j && sim.presoNaLuta(j), 'saiu na luta: o herói continua no mundo, em combate');
  const antes = j.vida; bater(j, 7);
  ok(j.vida < antes, 'e continua apanhando de verdade (sem proteção)');
  sim.tempo += 7; await esperar(600); bater(j); sim.tempo += 7; await esperar(600);
  ok(meu()[0] === j, 'apanhou de novo aos 7 s: aos 14 s ainda está no mundo');
  // voltou: assume o mesmo herói
  j.vida = Math.round(j.vidaMax * 0.4); const vida = j.vida, luta = j.lutouT; j.cds.teste = sim.tempo + 60;
  sala = await entrar(); let n = meu()[0];
  ok(meu().length === 1 && n !== j, 'voltou: um herói só');
  ok(n.vida <= vida + 2 && n.lutouT === luta && n.cds.teste > sim.tempo + 50, `mesma vida (${Math.round(n.vida)} de ${n.vidaMax}), luta e recargas`);
  ok(!sim.entrando(n) && sim.presoNaLuta(n), 'luta com monstro: volta sem a proteção do carregamento');
  { const v = n.vida; bater(n, 20); ok(n.vida < v, 'e apanha com a tela na frente'); }
  // luta com outro jogador: fechar e abrir o app não salva
  sim.soltarEntrada(n.id); bater(n); n.pvpT = sim.tempo; sala.leave(true); await esperar(500);
  sala = await entrar(); n = meu()[0];
  ok(!sim.entrando(n) && sim.presoNaLuta(n), 'luta com jogador: volta sem a proteção do carregamento');
  n.pvpT = -1e9;
  // a internet caiu (sem aviso) na luta e ele morre fora
  bater(n); sala.connection.close(); await esperar(800);
  ok(meu()[0] === n, 'internet caiu: o herói continua no mundo');
  const token = sala.reconnectionToken;
  await esperar(500); bater(n); sala = await cliente.reconnect(token); sala.onMessage('*', () => {});
  await esperar(300); ok(meu()[0] === n && sim.presoNaLuta(n), 'a internet voltou: religa no mesmo herói e pode correr');
  // fora da luta sai na hora
  n.lutouT = -1e9; sala.leave(true);
  ok(await ate(() => !meu().length, 2000), 'fora da luta sai na hora');
  sala = await entrar(); n = meu()[0]; sim.soltarEntrada(n.id); bater(n); sala.leave(true); const t = Date.now();
  await ate(() => !meu().length, 15000); const s = (Date.now() - t) / 1000;
  ok(s > 9 && s < 12.5, `10 s sem dano: o herói sai sozinho (${s.toFixed(1)} s)`);
  // morreu enquanto estava fora
  sala = await entrar(); n = meu()[0]; sim.soltarEntrada(n.id); bater(n); sala.leave(true); await esperar(300);
  n.vida = 1; bater(n, 50); ok(n.morto, 'fora do jogo ele pode morrer');
  ok(await ate(() => !meu().length, 3000) && !n.prog.pos, 'morto sai do mundo e volta na vila');
} catch (e) { console.error('FALHOU', e); process.exitCode = 1; }
apagarPasta(pasta);
process.exit();
