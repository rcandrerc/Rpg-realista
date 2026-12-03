// Bot de clã (Geada e Chama do Dário, líder e recrutas) acima do Nv 30 grinda no campo do nível dele, não perto de casa
// (André 2026-12-02: "ficar no lado Geada somente até o nível 30... depois que ela puder, ela vai pros bichos nível 60";
// "faz lado do Dário também"). A Íris Serra (Lobos, Nv 62) grindava Nv 48 perto do Juncal.
// Uso: node ferramentas/testes/bot-campo-nivel.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const campos = (x, n, k = 60) => { const a = x.amiga, n0 = a.prog.nivel; a.prog.nivel = n; const l = []; for (let i = 0; i < k; i++) { const c = x.campoAmiga(a); if (c) l.push(c); } a.prog.nivel = n0; return l; };
for (const id of ['geada', 'chama']) {
  const C = CLAS_NPC.find((o) => o.id === id), L = s.liderNpc(C);
  if (!s.amigosIa.some((o) => o.amiga && o.AMIGA.clanpc === id)) { const m = sortearRecruta(Math.random, CLA.tiers[0], 10, Date.now()); m.fn = { k: 'grind' }; s.clasNpc[id].m.push(m); s.criarRecrutaNpc(C, m, true); }
  const xs = [s.amigosIa.find((o) => o.amiga === L), s.amigosIa.find((o) => o.amiga && o.AMIGA.clanpc === id)].filter(Boolean);
  for (const x of xs) {
    const quem = `${x.AMIGA.nome} (${id})`;
    const alto = campos(x, 62), min = Math.min(...alto.map((c) => c.nivel || 1));
    ok(alto.length && min >= 52, `${quem} Nv 62 vai nos campos do nível (mais fraco sorteado: Nv ${min}; ${[...new Set(alto.map((c) => c.nome))].join(', ')})`);
    const n55 = campos(x, 55), m55 = Math.min(...n55.map((c) => c.nivel || 1));
    ok(n55.length && m55 >= 48, `${quem} Nv 55: campo Nv ${m55} ou mais`);
    if (id === 'geada') { const b = campos(x, 20); ok(b.length && b.every((c) => c.raca === 'geada'), `${quem} Nv 20 continua do lado Geada`); }
    // André 2026-12-03 ("por que Gael grindou 90 minutos e tá em 41, enquanto Renata e Sigrun... tá bem abaixo"): com o gosto
    // "medio" (o padrão) o bot Nv 23 caçava no campo Nv 10 e o Nv 26 no Nv 15 (6% do XP). Nenhum campo a mais de 4 níveis abaixo
    for (const nv of [8, 12, 18, 23, 26, 29, 36, 45, 54]) {
      const l = campos(x, nv), min = Math.min(...l.map((c) => c.nivel || 1));
      ok(l.length && min >= nv - 4, `${quem} Nv ${nv}: campo mais fraco sorteado Nv ${min} (até 4 abaixo; ${[...new Set(l.map((c) => c.nivel))].join(', ')})`);
    }
  }
}
