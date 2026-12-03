// Tabela do dia da simulação dos clãs bot (rodar-nuvem.sh / semana.mjs SAIDA=...json): clã, Nv, líder, recrutas, cofre, mortes.
// Uso: node ferramentas/simular-bots/tabela.mjs <todos.json> [dia]
import { readFileSync } from 'node:fs';
const j = JSON.parse(readFileSync(process.argv[2], 'utf8')), d = process.argv[3] ? j.porDia[+process.argv[3] - 1] : j.porDia.at(-1), e = j.est || {};
const mortes = {}; for (const id in e) mortes[e[id].cla] = (mortes[e[id].cla] | 0) + (e[id].mortes | 0);
const q = (K, re) => { let n = 0; for (const [k, v] of Object.entries(K.bau || {})) if (re.test(k)) n += v; return n; };
console.log(`dia ${d.dia}  lado clã Nv | líder Nv | recrutas | cofre | mortes | alma aço | falta subir`);
for (const K of [...d.clas].sort((a, b) => (a.raca > b.raca ? 1 : -1) || b.nv - a.nv)) {
  const [L, ...R] = K.membros;
  console.log(`${K.raca === 'chama' ? 'C' : 'G'} ${K.nome.padEnd(22)} ${K.nv} | ${(L ? L.nome.split(' ')[0] + ' ' + L.nv : '-').padEnd(12)} | ${String(R.length).padStart(2)} ${R.length ? '(' + R.map((m) => m.nv).join('/') + ')' : ''} | ${Math.round((K.cofre | 0) / 1000)}k | ${mortes[K.id] | 0} | ${q(K, /^alma/)} ${q(K, /^barra_aco$/)} | ${(typeof K.subir === 'string' ? K.subir : JSON.stringify(K.subir)).replace(/^Para o clã Nv \d+ falta: /, 'falta ')}`.slice(0, 200));
}
let g = 0, c = 0; for (const id in e) { if (/chama/.test(e[id].cla)) c += e[id].mortes | 0; else g += e[id].mortes | 0; }
console.log(`mortes Geada ${g}, Chama ${c}`);
