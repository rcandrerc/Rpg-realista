// Keingeam no meio de uma missão com monstro em cima: mata ali e continua, sem largar a missão (relatório de 26/12: levou 28 min
// para pescar 5 peixes, porque a cada mordida ia para o campo de caça a 130 m e voltava). Começa dentro do campo dos lobos.
// Uso: node ferramentas/testes/keingeam-tarefa-luta.mjs   (SEMENTE=n troca a sorte)
import { ok, mundo } from './_keingeam-mundo-base.mjs';

const rodar = (tipo, min) => {
  const W = mundo(), x = W.sessao(); x.o = 'cacar'; x.ate = x.de + 10 * 3600e3; W.entrar();
  const j = W.k.j, p = j.prog; p.nivel = 50; W.k.repT = W.k.muralT = Infinity; W.s.bolsaKeingeam = () => false; W.s.bossKeingeam = () => false; W.s.dungeonKeingeam = () => false;
  Object.assign(p.atr, { for: 100, int: 100, vit: 100 }); W.s.aplicarStatus(j); j.vida = j.vidaMax;
  for (const f of ['vara', 'machado', 'picareta']) p.mochila[p.mochila.findIndex((o) => !o)] = { k: f, n: 1 };
  j.x = 200; j.z = 180; W.s.faltasKeingeam = () => ((p.diarias?.n?.[tipo] | 0) < meta ? [{ id: 'd:' + tipo, tipo }] : []);
  const meta = tipo === 'peixes' ? 5 : 15; let s = 0, luta = 0;
  for (; s < min * 60 && (p.diarias?.n?.[tipo] | 0) < meta; s++) { W.segundos(1); if (W.k.defende) luta++; }
  console.log(`   ${tipo}: ${p.diarias?.n?.[tipo] | 0}/${meta} em ${(s / 60).toFixed(1)} min, ${luta} s lutando no meio da missão`);
  return (p.diarias?.n?.[tipo] | 0) >= meta;
};
ok(rodar('peixes', 5), 'pescou os 5 peixes em até 5 min, com lobo atrás');
ok(rodar('coleta', 7), 'cortou e minerou 15 vezes em até 7 min, com lobo atrás');
// o servidor reinicia e ele não esquece que a ilha o derrubou
{ const W = mundo(); W.k.ilhaT = 5e12; const s2 = mundo(JSON.parse(JSON.stringify({ cabeca: W.k.cab.s, prog: null }))); ok(s2.k.ilhaT === 5e12, 'depois de reiniciar ainda lembra de esperar para voltar à ilha');
  const r = W.entrar() && W.s.retratoKeingeam(); ok(r.missoes?.fez, 'o retrato conta as missões feitas'); }
