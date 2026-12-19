// Jogo leve: o Criar tem Ferramentas, Estações, Casa, Móveis e Clã (menu.gd CATS_CRIAR) com a mensagem 'fabricar' do jogo.
// Achado jogando com conta nova (2026-12-03): sem isso o novato não fazia o machado nem a picareta de pedra.
// Uso: node ferramentas/testes/leve-ferramentas.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.leve = true;
const p = a.prog; p.mochila = Array(40).fill(null);
const ob = () => s.leveReceitas(a).ob, M = (k) => ob().find((o) => o[0] === k);
ok(['ferramentas', 'estacoes', 'casa', 'moveis'].every((g) => ob().some((o) => o[3] === g)) && !ob().some((o) => o[3] === 'cla'), 'os 4 grupos do Criar do jogo (a aba Clã saiu: a base virou cidade)');
ok(M('machado')[1] === 'Machado de pedra' && M('machado')[5].startsWith('Falta'), `sem material: "${M('machado')[5]}"`);
p.mochila[0] = { k: 'lenha', n: 3 }; p.mochila[1] = { k: 'pedra', n: 2 };
ok(M('machado')[5] === '', 'com 3 madeira e 2 pedra dá para fazer');
ok(p.mochila[0].n === 3, 'listar não gasta material');
s.fabricar('A', { k: 'machado' });
for (let i = 0; i < 200 && !p.mochila.some((o) => o?.k === 'machado'); i++) s.passo(0.05);
ok(p.mochila.some((o) => o?.k === 'machado'), 'fabricar (a mensagem do jogo) fez o machado');
ok(M('machado')[5].startsWith('Você já tem'), `depois: "${M('machado')[5]}"`);
