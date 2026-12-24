// Carrinho da escolta quebrado no PvP do lado do mercador de entrega (André 2026-12-09: "o que mais dá problema são os
// carrinhos quebrados... a missão fica parada e não avisa nada"). Achado no simulador (semente 502): os packs caíam, o líder
// via o carrinho vazio e fechava a caravana como entregue sem pack nenhum; a missão falhava com "a caravana chegou, mas você
// não estava junto" com o jogador ali consertando. Agora espera o conserto e, consertado, descarrega e cumpre.
// Roda o simulador das missões nessa rodada e em mais 4 com o carrinho quebrando (em qualquer fase, até 3 vezes): toda
// rodada tem de acabar com aviso e fim (cumpriu, ou falhou com o motivo), nunca parada calada.
// Uso: node ferramentas/testes/escolta-quebra-na-entrega.mjs
import './_relogio-fixo.mjs'; // 24/12: sorte com semente e relógio que só anda com a simulação: o mesmo resultado em toda máquina (falhava às vezes no CI)
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const sim = fileURLToPath(new URL('../simular-missoes/rodar.mjs', import.meta.url));
const rodar1 = (n, sem) => new Promise((ok1, erro) => execFile(process.execPath, [sim, String(n), String(sem), 'escolta'], { env: { ...process.env, PVP: '1', MAL: 'quebra' }, encoding: 'utf8', maxBuffer: 1 << 26 }, (e, out) => (e ? erro(e) : ok1(out))));
// 24/12 (verificação do GitHub em 5 min): as mesmas 12 rodadas (sementes SEM..SEM+11), em 3 processos de 4 ao mesmo tempo
// (cada rodada sorteia pela própria semente); antes, um processo só levava 7-8 min. O FIM soma as 3 partes.
const rodar = async (n, sem, partes = 3) => {
  const cada = Math.ceil(n / partes), outs = await Promise.all(Array.from({ length: partes }, (_, k) => rodar1(Math.min(cada, n - k * cada), sem + k * cada)));
  const fins = outs.map((o) => o.match(/FIM (\d+) rodadas, (\d+) com furo/));
  const tot = fins.reduce((a, m) => a + Number(m?.[1] || 0), 0), furos = fins.reduce((a, m) => a + (m ? Number(m[2]) : 1), 0);
  return outs.join('\n') + `\nFIM ${tot} rodadas, ${furos} com furo\n`;
};
// 2026-12-19: o mapa todo virou área de plantio e os bots plantam em outros quadrados, o sorteio de cada semente mudou; a
// rodada do carrinho quebrado na entrega (antes a 502) agora é a 503. As outras 4 andaram uma (504 em diante)
// mapa novo (2026-12-23): o sorteio muda a cada mapa; em vez de caçar a semente certa, roda 12 rodadas seguidas: alguma tem o
// carrinho quebrado uma vez a caminho da entrega, consertado e cumprido, e nenhuma fica parada calada
const SEM = 541, N = 12;
const a = await rodar(N, SEM), L = a.split('\n').filter((x) => /sem=/.test(x));
const l = L.find((x) => /quebrou 1x em (entregar|ir)/.test(x) && /-> cumpriu/.test(x) && /consertou/.test(x)) || '';
ok(!!l, `o carrinho quebrou a caminho do mercador de entrega, foi consertado e a missão cumpriu (${l.match(/sem=\d+/)?.[0] || 'nenhuma'})`);
ok(new RegExp(`FIM ${N} rodadas, 0 com furo`).test(a), `${N} rodadas com o carrinho quebrando: nenhuma parada calada nem sem aviso`);
for (const x of L) console.log('   ', x.replace(/\s+caravana\s*$/, '').slice(0, 160));
