// O caminho do servidor (jogo leve e Keingeam) lê os prédios da cidade (André 2026-12-25; shared/rota-cidade.js): o Keingeam
// ficava preso na Casa do Governador, porque o caminho refeito atrás do bicho passava por dentro dela. Cidades sorteadas, de
// dentro para fora, de fora para dentro e dentro dela, com e sem alvo que anda; e o custo da leitura e da busca.
// Uso: node ferramentas/testes/rota-cidade-servidor.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { performance } from 'node:perf_hooks';
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { motivoPredio, raioCidade } from '../../shared/cidade.js';
import { desviarPredios } from '../../shared/rota-cidade.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
let sem = 20261225; const sorte = () => ((sem = (sem * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const s = new Simulacao(MAPA_CLAREIRA);
s.adicionarJogador('A', 'Ana'); const j = s.jogadores.get('A'); j.criando = false; j.ciente = true; j.leve = true; j.prog.nivel = 50;
const bicho = s.inimigos.find((e) => !e.boss && !e.morto); s.inimigos.length = 0; s.inimigos.push(bicho); // um só, levado pelo teste
const B = { k: 'teste', x: 282, z: 217, nv: 4, cidade: { pr: [] } }; s.basesCla = { teste: B };
const tipos = Object.keys(CIDADE.predios).filter((t) => t !== 'totem');
const sorteia = () => {
  B.cidade.pr = [];
  for (let i = 0; i < 400 && B.cidade.pr.length < 24; i++) {
    const t = i < 200 ? tipos[(sorte() * tipos.length) | 0] : 'casa', R = raioCidade(B), lx = Math.round((sorte() * 2 - 1) * R), lz = Math.round((sorte() * 2 - 1) * R), r = (sorte() * 4) | 0;
    if (!motivoPredio(B, t, lx, lz, r)) B.cidade.pr.push({ t, lx, lz, r, c: 1 });
  }
  s.refazerBases(); s.refazerSolidosLotes();
};
const livre = (r0, r1) => { for (;;) { const a = sorte() * Math.PI * 2, d = r0 + sorte() * (r1 - r0), x = B.x + Math.cos(a) * d, z = B.z + Math.sin(a) * d; j.y = s.terreno.altura(x, z, 0); j.y = Math.min(j.y, 60); if (s.livreParaHeroi({ ...j, y: 17 }, x, z) && Math.abs(s.terreno.altura(x, z, 17) - s.terreno.altura(x, z, 17.4)) < 0.1) return { x, z }; } };
// fora: vale ter saído da cidade (dali em diante é a estrada de sempre, rota.js, que às vezes dá uma volta longa)
const anda = (de, ate, seg, alvo, fora) => {
  Object.assign(bicho, { x: ate.x, z: ate.z });
  Object.assign(j, { x: de.x, z: de.z, y: s.terreno.altura(de.x, de.z, 17), vy: 0, leveRota: null, leveIrT: -9, montado: null, vida: j.vidaMax, morto: false });
  s.leveIr('A', { x: ate.x, z: ate.z, nome: '', ...(alvo ? { alvo: bicho.id } : {}) });
  for (let t = 0; t < seg * 20; t++) {
    Object.assign(bicho, { x: ate.x + (alvo && t % 40 > 19 ? 5 : 0), z: ate.z, vida: bicho.vidaMax, morto: false }); j.vida = j.vidaMax; // anda 5 m a cada segundo: o caminho é refeito
    s.passo(1 / 20); if (Math.hypot(j.x - ate.x, j.z - ate.z) < 3 || (fora && Math.hypot(j.x - B.x, j.z - B.z) > raioCidade(B) + 8)) return true;
  }
  return false;
};
let n = 0; const ruins = [], conta = { sair: [0, 0], entrar: [0, 0], dentro: [0, 0], alvo: [0, 0] };
for (let c = 0; c < 6; c++) {
  sorteia();
  const gov = { x: B.x, z: B.z + 2.2 }, R = raioCidade(B);
  for (let i = 0; i < 5; i++) for (const [tipo, de, ate] of [['sair', i ? livre(0, R) : gov, livre(R + 25, R + 40)], ['entrar', livre(R + 25, R + 40), i ? livre(0, R) : gov], ['dentro', livre(0, R), livre(0, R)], ['alvo', i % 2 ? livre(0, R) : gov, livre(R + 25, R + 40)]]) {
    n++; conta[tipo][1]++; if (anda(de, ate, 90, tipo === 'alvo', tipo === 'alvo' || tipo === 'sair')) conta[tipo][0]++; else ruins.push(`${c} ${tipo} ${[de.x, de.z, ate.x, ate.z].map((v) => v.toFixed(1))} parou em ${j.x.toFixed(1)}, ${j.z.toFixed(1)}`);
  }
}
const chegou = n - ruins.length; console.log(conta); if (ruins.length) console.log(ruins.join('\n'));
ok(chegou >= n * 0.95, `cidades cheias sorteadas: chegou em ${chegou} de ${n}`);
ok(conta.alvo[0] === conta.alvo[1] && conta.sair[0] === conta.sair[1] && conta.dentro[0] === conta.dentro[1], 'sempre sai da cidade (também atrás de alvo que anda) e sempre chega dentro dela');
// o custo: ler a cidade é uma vez por desenho; buscar, só quando um prédio atrapalha
const ler = [], busca = [];
for (let i = 0; i < 12; i++) { s.basesDesenho.teste = { ...s.basesDesenho.teste }; const a = { x: B.x - 60, z: B.z }, b = { x: B.x + 60, z: B.z }; let t = performance.now(); desviarPredios(s, a, [b]); ler.push(performance.now() - t); t = performance.now(); desviarPredios(s, a, [b]); busca.push(performance.now() - t); }
const med = (l) => l.sort((a, b) => a - b)[l.length >> 1];
console.log(`leitura + busca ${med(ler).toFixed(1)} ms, só a busca ${med(busca).toFixed(1)} ms`);
ok(med(ler) < 60 && med(busca) < 30, 'cabe no passo do servidor');
