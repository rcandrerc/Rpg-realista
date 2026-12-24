// Divide os testes de ferramentas/testes/*.mjs em N fatias de tempo parecido, para o workflow Testes rodar
// cada fatia numa máquina do GitHub ao mesmo tempo (01/12: uma máquina só levava 20-38 min; em fatias ~4-5 min).
// Uso: node ferramentas/ci/fatiar.mjs <total> <indice>   -> imprime os arquivos da fatia <indice> (0..total-1).
// Tempo de cada teste vem de tempos-testes.json (segundos, medido com 4 em paralelo); teste novo conta 20 s.
// Toda fatia junta cobre TODOS os testes, cada um uma vez só.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = join(aqui, '..', 'testes');
const NOVO = 20;
// travas que não podem sumir nem ficar de fora (André 2026-12-04: cérebro único dos bots, proibido divergir)
const OBRIGATORIOS = ['regra-unica-bots.mjs', 'trava-cerebro-unico.mjs'];

export function fatias(total) {
  const tempos = JSON.parse(readFileSync(join(aqui, 'tempos-testes.json'), 'utf8'));
  // _nome.mjs são ajudantes que os testes importam (_relogio-fixo, _tudo-aberto...), não testes: rodar sozinhos não confere
  // nada e gastava ~20 s cada (24/12)
  const testes = readdirSync(pasta).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).sort();
  const falta = OBRIGATORIOS.filter((f) => !testes.includes(f));
  if (falta.length) throw new Error(`trava obrigatória sumiu: ${falta.join(', ')} (só com OK do André)`);
  const peso = (f) => tempos[f.slice(0, -4)] ?? NOVO;
  // maior primeiro, cada um vai para a fatia mais leve (empate: nome, para dar sempre o mesmo resultado)
  const ordem = [...testes].sort((a, b) => peso(b) - peso(a) || (a < b ? -1 : 1));
  const caixas = Array.from({ length: total }, () => ({ soma: 0, lista: [] }));
  for (const f of ordem) {
    let m = 0;
    for (let i = 1; i < total; i++) if (caixas[i].soma < caixas[m].soma) m = i;
    caixas[m].soma += peso(f);
    caixas[m].lista.push(f);
  }
  return caixas.map((c) => ({ soma: c.soma, lista: c.lista.map((f) => join('ferramentas', 'testes', f)) }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const total = Number(process.argv[2] || 1);
  const indice = Number(process.argv[3] || 0);
  if (!(total >= 1) || !(indice >= 0 && indice < total)) {
    console.error('uso: node ferramentas/ci/fatiar.mjs <total> <indice>');
    process.exit(2);
  }
  const f = fatias(total)[indice];
  console.error(`fatia ${indice + 1}/${total}: ${f.lista.length} testes, ~${f.soma} s somados`);
  process.stdout.write(f.lista.join('\n') + '\n');
}
