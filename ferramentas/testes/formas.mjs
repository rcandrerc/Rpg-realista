// Forma dos corpos na memória (26/12, desempenho; shared/formas.js): herói, bot e monstro nascem com todos os campos na mesma
// ordem, para o V8 guardar todos num formato só. Confere que ninguém nasce ou anda fora do molde e que campo vazio não
// aparece em nada que sai do servidor. E o nascimento dos monstros (nascerNaCaca) olhando só os obstáculos da célula do
// ponto: a mesma resposta da lista inteira. Uso: node ferramentas/testes/formas.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { formaJogador, formaIa, formaInimigo } from '../../shared/formas.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA), p = s.adicionarJogador('andre', 'Ruiva', 'ruiva', { conta: 7 });
p.prog.nivel = 60;
for (const x of s.amigosIa) x.amigaEntrar?.('andre', true);
for (let i = 0; i < 3000; i++) s.passo(0.1);

// os campos do molde primeiro e na ordem dele; os de fora (campo novo que ninguém pôs na lista) contam
const conferir = (nome, lista, molde, folga) => {
  const M = Object.keys(molde()), fora = new Set();
  const torto = lista.filter((o) => { const k = Object.keys(o); k.slice(M.length).forEach((q) => fora.add(q)); return !M.every((q, i) => k[i] === q); });
  ok(lista.length > 0 && !torto.length, `${nome}: ${lista.length} com os ${M.length} campos do molde, na mesma ordem`);
  ok(fora.size <= folga, `${nome}: campos fora do molde: ${fora.size} (até ${folga})${fora.size ? '. Ponha no fim da lista em shared/formas.js: ' + [...fora].join(', ') : ''}`);
};
const J = [...s.jogadores.values()], bots = J.filter((j) => j.ia);
ok(bots.length > 10, `${bots.length} bots no mundo`);
conferir('herói e corpo de bot', J, formaJogador, 4);
conferir('cabeça de bot', bots.map((j) => j.ia), formaIa, 4);
conferir('monstro', s.inimigos, formaInimigo, 4);
ok([formaJogador, formaIa, formaInimigo].every((f) => f() !== f() && Object.values(f()).every((v) => v === undefined)), 'o molde é sempre uma cópia nova e vazia');
ok(JSON.stringify(formaJogador()) === '{}' && !JSON.stringify(s.foto()).includes('undefined'), 'campo vazio não sai no JSON nem na foto do mundo');

// nascerNaCaca: os obstáculos da célula do ponto contra a lista inteira
let n = 0, tapados = 0, ruins = 0;
const tapa = (l, x, z) => l.some((k) => Math.abs(k.x - x) < k.r + 0.9 && Math.hypot(k.x - x, k.z - z) < k.r + 0.8);
const ver = (x, z) => { n++; const a = tapa(s.obstaculosNaCaixa(x, z, x, z), x, z), b = tapa(s.obstaculos, x, z); if (b) tapados++; if (a !== b) ruins++; };
for (const k of s.obstaculos) for (const d of [0, k.r, k.r + 0.79, k.r + 0.8, k.r + 0.81, k.r + 3]) { const a = Math.random() * 6.3; ver(k.x + Math.cos(a) * d, k.z + Math.sin(a) * d); }
for (let i = 0; i < 3000; i++) ver((Math.random() - 0.5) * 3000, (Math.random() - 0.5) * 3000);
ok(!ruins && tapados > 1000, `lugar de nascer igual ao da lista inteira em ${n} pontos (${tapados} tapados)`);
