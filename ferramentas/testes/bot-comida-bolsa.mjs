// Comida e planta na bolsa do bot (André 2026-12-14): o recruta tinha 4.600 de batata, cenoura e rabanete em 100 dos 160 lugares,
// porque comida e planta nunca iam para a loja. Agora todo bot guarda até o teto de cada (regra-bot.js comidaGuardaBot) e vende o resto.
// Uso: node ferramentas/testes/bot-comida-bolsa.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC } from '../../shared/index.js';
import { guardar, contar } from '../../shared/progresso.js';
import { comidaGuardaBot } from '../../shared/regra-bot.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null); for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const teste = (ctx, nome) => {
  const j = ctx.amiga, mo = j.prog.mochila; mo.fill(null);
  for (const k of ['batata', 'cenoura', 'rabanete', 'sopa_legumes']) guardar(mo, { k, n: 700 });
  guardar(mo, { k: 'picareta', n: 1 });
  const livres0 = mo.filter((o) => !o).length, ouro0 = j.prog.ouro | 0;
  ctx.arrumarMochilaAmiga(j);
  const tetoOk = ['batata', 'cenoura', 'rabanete', 'sopa_legumes'].every((k) => contar(mo, k) === comidaGuardaBot(k));
  ok(tetoOk, `${nome}: fica só o teto de cada comida/planta (${comidaGuardaBot('batata')})`);
  ok(mo.filter((o) => !o).length > livres0 + 20, `${nome}: a bolsa liberou lugares (${livres0} -> ${mo.filter((o) => !o).length})`);
  ok((j.prog.ouro | 0) > ouro0, `${nome}: o resto virou ouro (+${(j.prog.ouro | 0) - ouro0})`);
  ok(contar(mo, 'picareta') === 1, `${nome}: a ferramenta fica`);
};
const lider = s.amigosIa.find((x) => x.AMIGA.id === CLAS_NPC[0].lider), recruta = s.amigosIa.find((x) => x.AMIGA.clanpc);
ok(lider && recruta, 'tem líder e recruta de clã bot');
teste(lider, 'líder'); teste(recruta, 'recruta');
