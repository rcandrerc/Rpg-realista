// Planador "Asas de Brasa" (protótipo, André 2026-12-21): o servidor confere a posição de quem plana (posicaoCliente,
// pl: 1). Planando pode ficar alto acima do chão (saltou da serra), mas só descendo; dentro da corrente de vento sobe
// até o alto dela e não passa; sem pl o teto de altura é o de sempre (ORCAMENTO.altura); a velocidade do planador passa;
// montado não plana.
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, ORCAMENTO, PLANADOR, MOVIMENTO, correnteEm } from '../../shared/index.js';
import { relevo } from '../../shared/relevo.js';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
console.warn = () => {};

function novo() {
  const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
  const j = s.adicionarJogador('J', 'Herói', undefined, {}); j.criando = false; j.ciente = true;
  return { s, j };
}
// manda uma sequência de posições, 20 por segundo (como o app), e devolve quantas o servidor aceitou
function mandar(s, j, pontos) {
  let aceitas = 0;
  for (const p of pontos) { s.tempo += 0.05; if (s.posicaoCliente('J', { ry: 0, ...p })) aceitas++; }
  return aceitas;
}
const chao = (s, x, z) => s.terreno.altura(x, z, 200);

ok(PLANADOR.correntes.length > 0 && correnteEm(PLANADOR.correntes[0].x, PLANADOR.correntes[0].z) === PLANADOR.correntes[0], 'a corrente de teste existe e correnteEm acha ela');
ok(correnteEm(PLANADOR.correntes[0].x + PLANADOR.correntes[0].r + 1, PLANADOR.correntes[0].z) === null, 'fora do raio não pega a corrente');

// 1) planando descendo bem alto: aceito; sem pl, a mesma altura é recusada
{
  const c = PLANADOR.correntes[0], x0 = c.x + 30, z0 = c.z;
  const { s, j } = novo();
  const alto = chao(s, x0, z0) + ORCAMENTO.altura + 12;
  j.x = x0; j.z = z0; j.y = alto + 0.1; s.tempo += 1;
  const pts = []; for (let i = 0; i < 40; i++) pts.push({ x: x0 + i * PLANADOR.vel * 0.05, y: alto - i * PLANADOR.desce * 0.05, z: z0, pl: 1 });
  ok(mandar(s, j, pts) === pts.length, `planando a ${ORCAMENTO.altura + 12} m do chão, descendo a ${PLANADOR.vel} m/s: tudo aceito`);
  const r = novo(); r.j.x = x0; r.j.z = z0; r.j.y = alto + 0.1; r.s.tempo += 1;
  ok(mandar(r.s, r.j, [{ x: x0, y: alto, z: z0 }]) === 0, 'a mesma altura sem planar: recusada (teto de sempre)');
}
// 1c) golpe no ar fecha o planador (André 2026-12-23: "fui teleportado pro chão"): o app segue mandando pl: 1 enquanto
// cai em queda livre até o chão; o servidor aceita a queda toda (só descendo), sem correção
{
  const c = PLANADOR.correntes[0], x0 = c.x + 30, z0 = c.z;
  const { s, j } = novo();
  const alto = chao(s, x0, z0) + ORCAMENTO.altura + 30;
  j.x = x0; j.z = z0; j.y = alto + 0.1; s.tempo += 1;
  const pts = []; let y = alto, vy = 0;
  for (let i = 0; i < 60 && y > chao(s, x0 + i * PLANADOR.vel * 0.05, z0) + ORCAMENTO.altura; i++) { pts.push({ x: x0 + i * PLANADOR.vel * 0.05, y, z: z0, pl: 1 }); vy -= MOVIMENTO.gravidade * 0.05; y += vy * 0.05; }
  ok(pts.length > 5 && mandar(s, j, pts) === pts.length, `planador fechado no alto: a queda livre (${pts.length} posições) é aceita`);
}
// 1b) mergulho (joystick para a frente, André 21/12): mais rápido e descendo mais, por 6 s: tudo aceito
{
  const c = PLANADOR.correntes[0], x0 = c.x + 30, z0 = c.z;
  const { s, j } = novo();
  const alto = chao(s, x0, z0) + ORCAMENTO.altura + 30;
  j.x = x0; j.z = z0; j.y = alto + 0.1; s.tempo += 1;
  const pts = []; for (let i = 0; i < 120; i++) pts.push({ x: x0 + i * PLANADOR.mergulho.vel * 0.05, y: alto - i * PLANADOR.mergulho.desce * 0.05, z: z0, pl: 1 });
  ok(mandar(s, j, pts) === pts.length, `mergulho a ${PLANADOR.mergulho.vel} m/s por 6 s: tudo aceito`);
  ok(PLANADOR.lento.vel < PLANADOR.vel && PLANADOR.lento.desce < PLANADOR.desce && PLANADOR.mergulho.desce > PLANADOR.desce, 'para trás: mais devagar e cai mais devagar; para a frente: desce mais');
}
// 2) planando não sobe fora da corrente
{
  const c = PLANADOR.correntes[0], x0 = c.x + 30, z0 = c.z;
  const { s, j } = novo();
  const alto = chao(s, x0, z0) + ORCAMENTO.altura + 5;
  j.x = x0; j.z = z0; j.y = alto; s.tempo += 1;
  ok(mandar(s, j, [{ x: x0 + 0.3, y: alto + 2, z: z0, pl: 1 }]) === 0, 'planando fora da corrente não sobe (recusado)');
}
// 3) na corrente sobe até o alto dela, e não passa
{
  const c = PLANADOR.correntes[0];
  const { s, j } = novo();
  const topo = relevo(c.x, c.z) + c.alto;
  j.x = c.x; j.z = c.z; j.y = chao(s, c.x, c.z) + 2; s.tempo += 1;
  const pts = []; for (let y = j.y + 0.45; y <= topo; y += 0.45) pts.push({ x: c.x, y, z: c.z, pl: 1 });
  ok(mandar(s, j, pts) === pts.length, `na corrente sobe até o alto (${c.alto} m): tudo aceito`);
  ok(mandar(s, j, [{ x: c.x, y: topo + PLANADOR.corrente.folga + 1, z: c.z, pl: 1 }]) === 0, 'passar do alto da corrente: recusado');
}
// 4) montado não plana (pl ignorado)
{
  const c = PLANADOR.correntes[0], x0 = c.x + 30, z0 = c.z;
  const { s, j } = novo();
  const alto = chao(s, x0, z0) + ORCAMENTO.altura + 8;
  j.x = x0; j.z = z0; j.y = alto + 0.1; j.montado = 'cavalo'; s.tempo += 1;
  ok(mandar(s, j, [{ x: x0, y: alto, z: z0, pl: 1 }]) === 0, 'montado o pl não vale: alto demais é recusado');
}
