// André 2026-11-28: ao morrer renasce no totem mais perto cuja região já está liberada para o jogador (mesmo que mais longe).
// Uso: node ferramentas/testes/renascer-totem-aberto.mjs
import { Simulacao, MAPA_CLAREIRA, HEROI, TOTENS} from '../../shared/index.js';
import { zonaFechadaEm } from '../../shared/historia.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana');
j.prog.nivel = 25;
const fechado = TOTENS.lista.filter((t) => t.id !== 'clareira' && zonaFechadaEm(j.prog, t.x, t.z));
ok(fechado.length > 0, 'há totem em região fechada no Nv 25: ' + fechado.map((t) => t.id));
const F = fechado[0];
j.x = F.x + 3; j.z = F.z; j.vida = 1;
s.morrer(j);
for (let t = 0; t < (HEROI.renascer + 0.5) / 0.05; t++) s.passo(0.05);
ok(!j.morto, 'renasceu');
ok(!zonaFechadaEm(j.prog, j.x, j.z), `renasceu fora da região fechada (${j.x.toFixed(0)}, ${j.z.toFixed(0)})`);

// André 2026-12-01: "o Dario morreu enquanto fazia o boss e renasceu lá no outro lado do continente": bot e recruta
// também renascem no totem aberto mais perto de onde caíram (não no último que tocaram) e ele fica liberado
{
  const s2 = new Simulacao(MAPA_CLAREIRA);
  s2.adicionarJogador('B', 'Beto');
  for (const x of s2.amigosIa) x.amigaEntrar?.('B');
  const b = s2.amigosIa.find((x) => x.AMIGA.id === 'dario')?.amiga || [...s2.jogadores.values()].find((o) => o.bot);
  ok(!!b && b.bot, 'há um bot no mundo');
  b.prog.nivel = 60;
  const abertos = TOTENS.lista.filter((t) => t.id !== 'clareira' && !zonaFechadaEm(b.prog, t.x, t.z));
  const [T1] = [...abertos].sort((p, q) => Math.hypot(q.x - abertos[0].x, q.z - abertos[0].z) - Math.hypot(p.x - abertos[0].x, p.z - abertos[0].z));
  b.prog.totem = abertos[0].id; b.prog.totens = [abertos[0].id]; // último tocado: o mais longe do lugar da morte
  const L = T1; b.x = L.x + 6; b.z = L.z; b.vida = 1;
  s2.morrer(b);
  for (let t = 0; t < (HEROI.renascer + 1) / 0.05; t++) s2.passo(0.05);
  ok(!b.morto && Math.hypot(b.x - L.x, b.z - L.z) < 15, `bot renasceu no totem perto de onde caiu (${L.id}, ${Math.hypot(b.x - L.x, b.z - L.z).toFixed(0)} m), não no ${abertos[0].id}`);
  ok(b.prog.totens.includes(L.id), 'e o totem ficou liberado para ele');
}
