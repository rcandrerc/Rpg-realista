// Junta as saídas do semana.mjs (um JSON por clã) numa tabela dia a dia em Markdown.
// Uso: node ferramentas/simular-bots/relatorio.mjs pasta/*.json > relatorio.md
import { readFileSync } from 'node:fs';
const arqs = process.argv.slice(2), linhas = [];
const p = (s) => linhas.push(s);
const h = (seg) => (seg / 3600).toFixed(1).replace('.', ',') + ' h';
for (const f of arqs) {
  const R = JSON.parse(readFileSync(f, 'utf8'));
  const ultimo = R.porDia.at(-1); if (!ultimo) continue;
  const K0 = ultimo.clas.find((K) => K.membros.length); if (!K0) continue;
  p(`\n### ${K0.nome} (${K0.raca === 'geada' ? 'Geada' : 'Chama'})\n`);
  p('| Dia | Líder Nv | Ouro do líder | Clã Nv | Cofre | Recrutas (Nv) |');
  p('|---|---|---|---|---|---|');
  for (const d of R.porDia) {
    const K = d.clas.find((x) => x.id === K0.id), L = K.membros.find((m) => m.papel === 'lider') || {}, rec = K.membros.filter((m) => m.papel !== 'lider');
    p(`| ${d.dia} | ${L.nv ?? '-'} | ${L.ouro ?? '-'} | ${K.nv} | ${K.cofre} | ${rec.length ? rec.length + ' (' + rec.map((m) => m.nv).join(', ') + ')' : '0'} |`);
  }
  const bots = Object.entries(R.est).filter(([, e]) => e.cla === K0.id);
  p('\n| Bot | Grind por dia | Mortes (na Clareira) | Tempo perto da Clareira | Campos mais usados |');
  p('|---|---|---|---|---|');
  for (const [id, e] of bots) {
    const g = Object.entries(e.grind).sort().map(([, s]) => Math.round(s / 60)).join(' / ') + ' min';
    const campos = Object.entries(e.campos).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, s]) => `${k} ${h(s)}`).join(', ');
    p(`| ${e.nome}${e.lider ? ' (líder)' : ''} | ${g} | ${e.mortes} (${e.mortesClareira}) | ${h(e.clareiraS)} | ${campos || '-'} |`);
  }
  const ev = R.eventos.filter((x) => x.cla === K0.nome);
  if (ev.length) { p('\nO que o clã fez (log):'); for (const x of ev.slice(-25)) p(`- dia ${x.dia}: ${typeof x.l === 'string' ? x.l : x.l.txt || x.l.t || JSON.stringify(x.l)}`); }
  const L = bots.find(([, e]) => e.lider)?.[1];
  if (L?.fases) { const tot = Object.values(L.fases).reduce((a, b) => a + b, 0); p('\nOnde o tempo do líder foi: ' + Object.entries(L.fases).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, s]) => `${k} ${Math.round(100 * s / tot)}%`).join(', ')); }
}
console.log(linhas.join('\n'));
