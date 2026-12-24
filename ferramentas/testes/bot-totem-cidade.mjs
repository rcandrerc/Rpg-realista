// Bot usa o Totem da cidade como um jogador (André 2026-12-19: "Eu quero que eles usem os totens da cidade"): uma Capital
// da raça dele com o Totem pronto perto do Juncal; o bot na Clareira, que só conhece o totem da Clareira, vai caçar do
// lado dessa cidade: vai até a pedra da Clareira, canaliza, paga o preço pela distância (que vai para o cofre do clã dono)
// e sai no Totem da cidade. O Totem da cidade de outra raça ele não usa. E a volta depois das quedas (BOT_MORTES) vai para
// o Totem da cidade do próprio clã, de graça.
// Uso: node ferramentas/testes/bot-totem-cidade.mjs
import './_relogio-fixo.mjs'; // 24/12: sorte com semente e relógio que só anda com a simulação: o mesmo resultado em toda máquina (falhava às vezes no CI)
import { Simulacao, MAPA_CLAREIRA, NPC_VIDA } from '../../shared/index.js';
import { NPCS_NO_MUNDO, TOTENS, taxaTotem } from '../../shared/dados.js'; NPCS_NO_MUNDO.aventureiros = null;
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio } from '../../shared/cidade.js';
import { totemDaVoltaBot } from '../../shared/regra-bot.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); return !!c; };
const T = (id) => TOTENS.lista.find((t) => t.id === id), CL = T('clareira'), JU = T('juncos');

const montar = (racaCidade) => {
  const s = new Simulacao(MAPA_CLAREIRA); s.nivelTetoNpc = 99;
  s.adicionarJogador('andre', 'André', 'ruiva', {});
  for (const x of s.amigosIa) x.amigaEntrar('andre', false);
  const ctx = s.amigosIa.find((x) => x.AMIGA.id === 'maya'), b = ctx.amiga, raca = ctx.racaDe(b);
  // a Capital com o Totem pronto, perto do Juncal
  const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
  a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.prog.raca = racaCidade || raca;
  s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
  const pc = acharLugarBase(JU.x, JU.z, a.prog.raca, Object.values(s.basesCla));
  a.x = pc.x; a.z = pc.z;
  s.cla('A', { acao: 'base' });
  const B = s.baseDe(a), C = B.cidade;
  delete C.gov; C.pr = []; B.nv = 5; B.raca = a.prog.raca;
  let L = null;
  for (let d = 14; d <= 40 && !L; d += 2) for (let k = 0; k < 24 && !L; k++) { const lx = Math.round(Math.cos(k / 24 * 6.283) * d), lz = Math.round(Math.sin(k / 24 * 6.283) * d); if (!motivoPredio(B, 'totem', lx, lz, 0)) L = [lx, lz]; }
  s.porPredio(B, { t: 'totem', x: B.x + L[0], z: B.z + L[1], r: 0 });
  const p = C.pr.find((q) => q.t === 'totem'); delete p.obra; delete p.f;
  s.refazerBases();
  const TC = s.totensCidade()[0];
  const R = ctx.rotinaAmiga(), dia = () => { b.prog.dia = { h: (R.saiDe + 1) % 24, t: Date.now() }; }; dia(); ctx.grindAcabouAmiga = () => false;
  b.prog.nivel = 50; s.aplicarStatus(b); b.vida = b.vidaMax; b.prog.ouro = 8000; b.prog.totens = ['clareira'];
  Object.assign(b, { x: CL.x + 30, z: CL.z + 6, y: s.terreno.altura(CL.x + 30, CL.z + 6) });
  NPC_VIDA.aventura.cacar = [9999, 9999];
  const c = { id: 'teste_cidade', nome: 'perto da cidade', x: TC.x + 20, z: TC.z + 20, r: 12 };
  const ir = () => { if (b.ia.av?.fase !== 'ir') { b.ia.av = { fase: 'ir', c, coleta: null, ate: s.tempo + 9999 }; } };
  return { s, b, dia, ir, c, ctx, a, B, TC };
};
const rodar = ({ s, b, dia, ir }) => {
  b.ia.viagem = null; ir();
  let pulo = null, plano = null;
  for (let i = 0; i < 20 * 240 && !pulo; i++) {
    dia(); ir(); const x0 = b.x, z0 = b.z;
    // o plano que levou ao pulo é o de antes do passo: com a máquina ocupada (CI, 4 testes juntos) o bot já planeja a
    // volta no mesmo passo em que chega, e o plano lido depois era o da volta (falhava também na main)
    const antes = b.ia.viagem?.totem || plano; s.passo(0.05);
    if (b.morto) { b.morto = false; b.vida = b.vidaMax; }
    if (b.ia.viagem?.totem) plano = b.ia.viagem.totem;
    if (Math.hypot(b.x - x0, b.z - z0) > 20) { pulo = { de: { x: x0, z: z0 }, para: { x: b.x, z: b.z } }; plano = antes; }
  }
  return { pulo, plano };
};
// 1) a cidade da raça dele: vai pelo Totem da cidade, paga ao cofre do dono
{
  const M = montar(null), { b, a, TC } = M;
  const ouro0 = b.prog.ouro, cofre0 = a.prog.cla.cofre | 0;
  const { pulo, plano } = rodar(M);
  ok(plano?.para === TC.id, `planejou a viagem até o Totem da cidade (${plano?.de} -> ${plano?.para})`);
  ok(pulo && Math.hypot(pulo.de.x - CL.x, pulo.de.z - CL.z) < TOTENS.usar + 0.5, 'teleportou de perto da pedra da Clareira');
  ok(pulo && Math.hypot(pulo.para.x - TC.x, pulo.para.z - TC.z) < TOTENS.raio + 2, 'saiu do lado do Totem da cidade');
  const t = taxaTotem(CL, TC);
  ok(b.prog.ouro === ouro0 - t && (a.prog.cla.cofre | 0) === cofre0 + t, `pagou ${ouro0 - b.prog.ouro} (preço pela distância ${t}), que foi para o cofre do clã dono`);
  ok(!b.prog.totens.includes(TC.id), 'o Totem da cidade não entra na lista de totens conhecidos');
}
// 2) a cidade é da outra raça: não usa (sem o Juncal conhecido, vai pela estrada)
{
  const M0 = montar(null), outra = M0.ctx.racaDe(M0.b) === 'geada' ? 'chama' : 'geada';
  const M = montar(outra);
  const { pulo, plano } = rodar(M);
  ok(!plano && !pulo, 'o Totem da cidade da outra raça ele não usa');
}
// 3) a volta depois das quedas: o Totem da cidade do próprio clã vem antes do totem de casa da raça
{
  const M = montar(null), { s, ctx, a, TC } = M;
  ok(totemDaVoltaBot(s, a)?.id === TC.id, 'a volta do clã dono vai para o Totem da própria cidade');
  ok(totemDaVoltaBot(ctx, M.b)?.id !== TC.id, 'quem não é do clã volta para o totem de casa da raça');
  ok(s.taxaTotemCidade(a, CL, TC) === 0, 'e para o clã dono é de graça');
}
