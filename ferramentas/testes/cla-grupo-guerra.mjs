// Grupo na guerra (André 2026-12-03): o líder de clã bot que vai caçar fora da zona segura leva junto (Proteger o líder) os
// recrutas de até GRUPO_GUERRA.faixa níveis de diferença; sem ninguém na faixa, vai sozinho. Sem XP de time sem time.
// Uso: node ferramentas/testes/cla-grupo-guerra.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, GUERRA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { GRUPO_GUERRA } from '../../shared/regra-bot.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
s.passeioNpc = () => false; s.descansoNpc = () => false; // o passeio e a folga dependem do relógio
const C = CLAS_NPC.find((K) => K.id === 'chama'), E = s.clasNpc.chama, L = s.liderNpc(C), x = s.amigosIa.find((o) => o.amiga === L);
E.m.length = 0; E.prox = Date.now() + 1e9; E.rev = null; E.carChama = 0;
L.prog.nivel = 60;
const nvs = [55, 70, 40, 49];
for (const nv of nvs) { const m = sortearRecruta(Math.random, CLA.tiers[0], nv, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
const recs = () => E.m.map((m) => s.amigosIa.find((o) => o.AMIGA.id === m.id)).filter(Boolean);
recs().forEach((r, i) => { r.amiga.prog.nivel = nvs[i]; r.amiga.morto = false; });
const ctxs = [x, ...recs()];
const campos = s.cacas.map((c) => c.def).filter((c) => !c.boss && !c.tunel);
const guerra = campos.find((c) => !s.zonaSeguraGuerra(c.x, c.z)), seguro = campos.find((c) => s.zonaSeguraGuerra(c.x, c.z));
ok(guerra && seguro, `um campo de guerra (${guerra?.nome}) e um seguro (${seguro?.nome})`);
const prot = () => E.m.map((m) => m.fn?.k === 'proteger' && m.fn.p === 'lider');
L.ia.av = { fase: 'cacar', c: guerra }; L.time = null;
ok(s.liderNaGuerraNpc(L) === (60 > GUERRA.tregua), 'líder caçando fora da zona segura: está na guerra');
s.ordensLiderNpc(C, E, L, ctxs, false, () => 0.5);
const v = prot();
ok(v[0] && v[1], `recrutas Nv 55 e 70 (até ${GRUPO_GUERRA.faixa} de diferença) vão junto protegendo o líder`);
ok(!v[2] && !v[3], 'recrutas Nv 40 e 49 (mais de 10 abaixo) ficam nas ordens de sempre');
// campo seguro: ninguém é chamado
E.m.forEach((m) => { m.fn = { k: 'grind' }; });
L.ia.av = { fase: 'cacar', c: seguro };
ok(!s.liderNaGuerraNpc(L), 'campo na zona segura: não é guerra');
s.ordensLiderNpc(C, E, L, ctxs, false, () => 0.5);
ok(prot().every((b) => !b), 'campo seguro: ninguém vai junto');
// no time (de jogador ou de outro líder): segue a escolta de sempre, a regra não entra
L.ia.av = { fase: 'cacar', c: guerra }; L.time = { membros: [L.id] };
ok(!s.liderNaGuerraNpc(L), 'líder num time: a regra do grupo não entra (vale a escolta do time)');
L.time = null;
// ninguém na faixa: vai sozinho
recs().forEach((r) => { r.amiga.prog.nivel = 20; }); E.m.forEach((m) => { m.fn = { k: 'grind' }; });
s.ordensLiderNpc(C, E, L, ctxs, false, () => 0.5);
ok(prot().every((b) => !b), 'ninguém na faixa de nível: o líder vai sozinho');
