// Jogo leve: a lista de golpes mostra o mesmo que a aba Habilidades do jogo (menu.gd): Nv x/max, números, barra de usos
// e o Tomo (progresso.gd tomo_para). "Usar Tomo" = a msg 'item' usar do jogo.
// Uso: node ferramentas/testes/leve-tomo.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.leve = true;
const p = a.prog; p.nivel = 30; p.mochila = Array(40).fill(null);
p.habs = { bola_fogo: { nv: 5, uso: 26 }, giro: { nv: 3, uso: 2 } };
const H = (k) => s.personagemLeve(a).hs.find((h) => h[0] === k);
let B = H('bola_fogo');
ok(B[5] === 5 && B[6] === 10 && B[8] === 26, `bola de fogo Nv ${B[5]}/${B[6]}, ${B[7]}/${B[8]} usos`);
ok(B[9].includes('Dano') && B[9].includes('Recarga'), `linha de números: ${B[9]}`);
ok(B[11] === -1 && B[10].startsWith('Precisa do') && B[10].includes('VI'), `sem tomo: "${B[10]}"`);
const G = H('giro'); ok(G[11] === -2 && G[10].startsWith('Próximo:'), `abaixo do 5: "${G[10]}"`);
p.mochila[7] = { k: 'tomo', h: 'bola_fogo', nv: 6, n: 1 };
B = H('bola_fogo'); ok(B[11] === 7 && B[10].startsWith('Pronta para o'), `com o tomo: "${B[10]}" (lugar ${B[11]})`);
s.item('A', { acao: 'usar', i: B[11] });
B = H('bola_fogo'); ok(B[5] === 6 && !p.mochila[7], 'Usar Tomo: o servidor subiu para o Nv 6 e gastou o tomo');
p.habs.bola_fogo = { nv: 10, uso: 0 }; ok(H('bola_fogo')[10] === 'Nível máximo', 'Nv 10: Nível máximo');
