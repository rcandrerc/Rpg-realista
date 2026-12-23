// Carrinho da escolta quebrado no PvP do lado do mercador de entrega (André 2026-12-09: "o que mais dá problema são os
// carrinhos quebrados... a missão fica parada e não avisa nada"). Achado no simulador (semente 502): os packs caíam, o líder
// via o carrinho vazio e fechava a caravana como entregue sem pack nenhum; a missão falhava com "a caravana chegou, mas você
// não estava junto" com o jogador ali consertando. Agora espera o conserto e, consertado, descarrega e cumpre.
// Roda o simulador das missões nessa rodada e em mais 4 com o carrinho quebrando (em qualquer fase, até 3 vezes): toda
// rodada tem de acabar com aviso e fim (cumpriu, ou falhou com o motivo), nunca parada calada.
// Uso: node ferramentas/testes/escolta-quebra-na-entrega.mjs
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const sim = fileURLToPath(new URL('../simular-missoes/rodar.mjs', import.meta.url));
const rodar = (n, sem) => execFileSync(process.execPath, [sim, String(n), String(sem), 'escolta'], { env: { ...process.env, PVP: '1', MAL: 'quebra' }, encoding: 'utf8', maxBuffer: 1 << 26 });
// 2026-12-19: o mapa todo virou área de plantio e os bots plantam em outros quadrados, o sorteio de cada semente mudou; a
// rodada do carrinho quebrado na entrega (antes a 502) agora é a 503. As outras 4 andaram uma (504 em diante)
const SEM = 520; // 23/12: grupos espalhados (GRUPOS_CACA) mudaram o sorteio; a rodada do carrinho quebrado na entrega agora é a 520 (era 507; antes 503)
const a = rodar(1, SEM), l = a.split('\n').find((x) => new RegExp('sem=' + SEM).test(x)) || '';
ok(/quebrou 1x em entregar/.test(l), `o carrinho quebrou do lado do mercador de entrega (semente ${SEM})`);
ok(/-> cumpriu/.test(l) && /consertou/.test(l), `consertado, descarregou e cumpriu (${l.split('->')[1]?.trim().slice(0, 60)})`);
const b = rodar(4, SEM + 1);
ok(/FIM 4 rodadas, 0 com furo/.test(b), 'mais 4 rodadas com o carrinho quebrando: nenhuma parada calada nem sem aviso');
for (const x of b.split('\n').filter((y) => /sem=/.test(y))) console.log('   ', x.replace(/\s+caravana\s*$/, '').slice(0, 160));
