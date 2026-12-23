// Teste dos totens de teleporte (André 2026-11-10): descobrir passando perto, ir de um para outro pagando a taxa,
// renascer no último tocado, área segura (monstro não bate) e o progresso guardando tudo. Uso: node ferramentas/testes/totens.mjs
import { Simulacao, MAPA_CLAREIRA, TOTENS, taxaTotem, HEROI } from '../../shared/index.js';
import { progressoValido } from '../../shared/progresso.js';
import './_tudo-aberto.mjs'; // progressão (2026-11-10): este teste não é sobre a névoa nem a trava de nível
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Ana');
const T = (id) => TOTENS.lista.find((t) => t.id === id);
const correr = (seg) => { const ev = []; for (let t = 0; t < seg / 0.05; t++) ev.push(...s.passo(0.05)); return ev; };
const avisos = (ev) => ev.filter((e) => e.t === 'aviso' && e.para === 'A').map((e) => e.texto).join(' | ');
ok(TOTENS.lista.length === 14, '14 totens (mapa novo 2026-12-23: Costa Leste, Norte da Ilha Leste e um em cada gelo)');
// preço pela distância (0,8 ouro/m de 5 em 5, mín. 50): mapa novo (2026-12-23), as contas saem da distância de hoje
const TX = taxaTotem(T('clareira'), T('rio_claro')), TJ = taxaTotem(T('rio_claro'), T('juncos'));
ok(taxaTotem(T('clareira'), T('clareira')) === 50 && TX > 50 && taxaTotem(T('clareira'), T('aurora')) > TX && TX % 5 === 0, `taxas por distância (Rio Claro ${TX}, Aurora ${taxaTotem(T('clareira'), T('aurora'))})`);
// pontos de partida (André 2026-12-09): o Juncal (Geada) custa o mesmo que a Clareira (Chama), para todos
ok(taxaTotem(T('juncos'), T('clareira')) === taxaTotem(T('clareira'), T('juncos')) && taxaTotem(T('clareira'), T('juncos')) > 50, `preço por distância é igual nos dois sentidos (${taxaTotem(T('clareira'), T('juncos'))})`);
ok(TOTENS.lista.filter((t) => t.partida).map((t) => t.id).join() === 'clareira,juncos', 'só a Clareira e o Juncal são pontos de partida');
// todos em terra firme, fora dos campos de caça e sem árvore em cima
for (const t of TOTENS.lista) {
  ok(MAPA_CLAREIRA.mata.every((a) => Math.hypot(a.x - t.x, a.z - t.z) > TOTENS.raio + 1), `${t.id}: nenhuma árvore em cima`);
  ok(s.mapa.inimigos.every((sp) => Math.hypot(sp.x - t.x, sp.z - t.z) > TOTENS.seguro + 8), `${t.id}: longe dos monstros`);
}
// passa perto do totem da vila: descobre
const C = T('clareira');
Object.assign(j, { x: C.x + 6, z: C.z, y: s.terreno.altura(C.x + 6, C.z) });
let ev = correr(0.2);
ok(j.prog.totens?.includes('clareira') && j.prog.totem === 'clareira', 'descobriu o totem da vila passando a 6 m: ' + avisos(ev));
j.x = C.x + 3; // do lado da pedra
correr(0.1);
// não visitou o Rio Claro: não vai
s.irTotem('A', 'rio_claro'); ev = correr(0.1);
ok(/ainda não visitou/.test(avisos(ev)), 'não descoberto não vai');
// descoberto, sem ouro: não vai
j.prog.totens.push('rio_claro'); j.prog.ouro = 100;
s.irTotem('A', 'rio_claro'); ev = correr(0.1);
ok(new RegExp(`Faltam ${TX - 100} de ouro`).test(avisos(ev)), 'sem ouro não vai');
// com ouro: canaliza e chega, paga 195
const OURO = TX + TJ + 300; j.prog.ouro = OURO;
s.irTotem('A', 'rio_claro'); ev = correr(TOTENS.canal + 0.3);
const R = T('rio_claro');
ok(Math.hypot(j.x - R.x, j.z - R.z) < 5 && j.prog.ouro === OURO - TX && j.prog.totem === 'rio_claro', `chegou no Rio Claro e pagou: ${j.prog.ouro} | ` + avisos(ev));
ok(ev.some((e) => e.t === 'vila' && e.fase === 'chegou' && e.totem === 'rio_claro'), 'evento de chegada para o app');
// andar cancela
Object.assign(j, { x: R.x + 3, z: R.z });
s.irTotem('A', 'clareira'); correr(1); j.x += 2; ev = correr(TOTENS.canal);
ok(Math.hypot(j.x - R.x, j.z - R.z) < 6 && j.prog.ouro === OURO - TX, 'andou: cancelou sem cobrar | ' + avisos(ev));
// jogador indo ao Juncal paga pela distância (André 2026-12-19); depois volta para o Rio Claro
Object.assign(j, { x: R.x + 3, z: R.z, y: s.terreno.altura(R.x + 3, R.z) }); j.prog.totens.push('juncos');
s.irTotem('A', 'juncos'); ev = correr(TOTENS.canal + 0.3);
const JU = T('juncos');
ok(Math.hypot(j.x - JU.x, j.z - JU.z) < 5 && j.prog.ouro === OURO - TX - TJ, `chegou no Juncal pagando ${TJ} (distância): ${j.prog.ouro} | ` + avisos(ev));
j.prog.ouro = OURO - TX;
// área segura: monstro do lado não bate
const b = s.inimigos.find((e) => !e.morto);
Object.assign(j, { x: R.x + 3, z: R.z, y: s.terreno.altura(R.x + 2, R.z), vida: j.vidaMax });
Object.assign(b, { x: R.x + 4, z: R.z, y: j.y, casa: { x: R.x + 4, z: R.z } });
correr(5);
ok(j.vida === j.vidaMax, 'monstro não bate na área segura');
// renasce no totem mais perto de onde caiu (André 2026-11-24), não no último tocado
Object.assign(j, { x: R.x + 40, z: R.z + 10, y: 0 });
s.morrer(j); correr(HEROI.renascer + 0.5);
ok(!j.morto && Math.hypot(j.x - R.x, j.z - R.z) < 5, `caiu perto do Rio Claro e renasceu lá (${j.x.toFixed(1)}, ${j.z.toFixed(1)})`);
j.prog.totem = 'rio_claro'; Object.assign(j, { x: 3, z: 1, y: 0 });
s.morrer(j); correr(HEROI.renascer + 0.5);
ok(!j.morto && Math.hypot(j.x - R.x, j.z - R.z) > 100, `caiu na vila e não foi para o último totem tocado (${j.x.toFixed(1)}, ${j.z.toFixed(1)})`);
// o progresso guarda (e limpa id que não existe)
const p = progressoValido({ ...j.prog, totens: ['clareira', 'rio_claro', 'nada'], totem: 'rio_claro' });
ok(p.totens.join() === 'clareira,rio_claro' && p.totem === 'rio_claro', 'progresso guarda os totens');
