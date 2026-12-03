// Caixa de areia do modo leve (2026-12-01): liga um servidor de teste local com um herói pronto e deixa ligado, para mexer
// no leve com o Chrome sem tela (ferramentas/painel/leve-olhar.mjs) e ver como fica. Nunca usa o servidor de verdade.
// Uso: npm run build && node ferramentas/painel/leve-caixa.mjs [--porta 3700] [--nivel 30] [--hora 21] [--pasta /tmp/caixa] [--itens navio,galao:5,espada:1:2 (k:n:raridade; tomo:1::bola_fogo:6)] [--habs bola_fogo:5:26] [--novo (conta do zero: nível 1, história no começo)] [--pos x,z]
// Escreve na pasta o arquivo sessao.json { http, sessao, segredo } para o olhar.mjs entrar.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Contas } from '../../server/contas.js';
import { HISTORIA, TOTENS } from '../../shared/index.js';
import { histNova } from '../../shared/historia.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const PORTA = Number(arg('porta', 3700)), NIVEL = Number(arg('nivel', 30)), HORA = arg('hora', ''); // --hora 21: o relógio da conta começa nessa hora (ver a noite)
const pasta = path.resolve(arg('pasta', '/tmp/caixa-leve')); fs.mkdirSync(pasta, { recursive: true });
const SEGREDO = 'caixa-' + Math.random().toString(36).slice(2);
let n = 0;
const contas = new Contas({ pasta, verificar: async () => ({ sub: 'caixa-' + ++n, email: `c${n}@caixa.invalid`, given_name: 'Caixa' + n }) });
const mochila = Array(40).fill(null);
Object.assign(mochila, { 0: { k: 'pocao', n: 10 }, 1: { k: 'pocao_mana', n: 10 }, 2: { k: 'barquinho', n: 1 }, 3: { k: 'carne', n: 5 } });
for (const [i, k] of (arg('itens', '') || '').split(',').filter(Boolean).entries()) { const [kk, q, r, h, nv] = k.split(':'); mochila[4 + i] = { k: kk, n: Number(q) || 1, ...(r ? { r: Number(r) } : {}), ...(h ? { h, nv: Number(nv) } : {}) }; } // tomo:1::bola_fogo:6 // --itens navio,galao:5 (conta nova)
let pos = null; // --pos x,z: a conta nova começa ali (ex.: na beira de água funda, para testar o navio)
if (arg('pos', '')) { const [x, z] = arg('pos').split(',').map(Number); const { Simulacao, MAPA_CLAREIRA } = await import('../../shared/index.js'); pos = { x, z, y: new Simulacao(MAPA_CLAREIRA).terreno.altura(x, z), ry: 0 }; }
let sessao = null;
const salvo = path.join(pasta, 'sessao.json');
if (fs.existsSync(salvo)) sessao = JSON.parse(fs.readFileSync(salvo, 'utf8')).sessao;
if (!sessao) {
  const c = await contas.entrar('a', 'criar');
  contas.salvarPersonagem(c.conta.id, { nome: 'Teste Leve', visual: 'ruiva', aparencia: null });
  if (!process.argv.includes('--novo')) contas.salvarProgresso(c.conta.id, { nivel: NIVEL, xp: 0, pontos: 0, atr: { for: 3, des: 3, int: 3, vit: 3 + (NIVEL - 1) * 2 }, ouro: 20000, mochila, ...(arg('habs', '') ? { habs: Object.fromEntries(arg('habs').split(',').map((x) => { const [h, nv, uso] = x.split(':'); return [h, { nv: Number(nv), uso: Number(uso) || 0 }]; })) } : {}), ...(pos ? { pos } : {}), hist: { ...histNova(), p: HISTORIA.length }, totens: TOTENS.lista.map((t) => t.id), ...(HORA ? { dia: { h: Number(HORA), t: Date.now() } } : {}) });
  sessao = c.sessao;
}
contas.db.close();
fs.writeFileSync(salvo, JSON.stringify({ http: `http://127.0.0.1:${PORTA}`, sessao, segredo: SEGREDO }));
const srv = spawn(process.execPath, ['index.js'], { cwd: path.join(raiz, 'server'), env: { ...process.env, DADOS: pasta, PORT: String(PORTA), ROBO_TESTE: SEGREDO }, stdio: 'inherit' });
process.on('SIGTERM', () => srv.kill()); process.on('SIGINT', () => srv.kill());
srv.on('exit', (c) => process.exit(c ?? 0));
