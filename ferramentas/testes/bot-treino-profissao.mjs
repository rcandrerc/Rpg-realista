// Recruta de clã bot sem nível de profissão para a ordem treina no que já dá (regra única, André 2026-12-02). A simulação de
// 1 semana (ferramentas/simular-bots) achou: o líder bot mandava "ferro" (Minerador Nv 5) para recruta com Minerador Nv 1;
// no clã do jogador ele treinava em pedra/cobre, no clã bot a ordem nunca andava e ele ia grindar (com XP 0 depois das 3 h).
// Uso: node ferramentas/testes/bot-treino-profissao.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada4'), E = s.clasNpc.geada4, L = s.liderNpc(C);
const m = E.m[0], x = s.amigosIa.find((o) => o.AMIGA.id === m.id), a = x.amiga;
ok(!!a, `recruta do ${C.n} no mundo (${m.nome})`);
a.prog.prof = { ...(a.prog.prof || {}), min: 0 }; // Minerador Nv 1
m.fn = { k: 'recurso', r: 'ferro' };
s.aplicarFuncao(L, x, m, true);
ok(['pedra', 'cobre'].includes(a.ia.levar?.r), `ordem de ferro com Minerador Nv 1: treina em pedra ou cobre (levar ${a.ia.levar?.r})`);
a.prog.prof.min = 8 * 16 * 16; // Minerador alto
m.fn = { k: 'recurso', r: 'ferro' };
s.aplicarFuncao(L, x, m, true);
ok(a.ia.levar?.r === 'ferro', `com o nível, vai no ferro (levar ${a.ia.levar?.r})`);
// ferramenta (André 2026-12-02: "se ele não tiver material de ferramenta, ele vai pegar material do baú, ou ele mesmo vai
// arrumar"): o recruta de clã bot sem picareta não ganha uma de graça do líder; vai ao Baú do Clã ou faz, como o do jogador
a.prog.mochila = a.prog.mochila.map((o) => (o?.k === 'picareta' ? null : o));
m.fn = { k: 'recurso', r: 'pedra' };
s.aplicarFuncao(L, x, m, true);
ok(!a.prog.mochila.some((o) => o?.k === 'picareta') && a.ia.fazFer?.k === 'picareta', `sem picareta: vai pegar no baú ou fazer (fazFer ${a.ia.fazFer?.k})`);
// trava da regra única: nenhum "se for bot" no treino nem na ferramenta da ordem
import { readFileSync } from 'node:fs';
const cla = readFileSync(new URL('../../shared/cla.js', import.meta.url), 'utf8');
ok(!/const treino = [^\n]*\.bot/.test(cla) && !/const fer = j\.bot/.test(cla), 'treino e ferramenta iguais para todo recruta (sem exceção de bot em shared/cla.js)');
