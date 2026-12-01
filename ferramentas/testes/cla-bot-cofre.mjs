// Cofre do clã bot (André 2026-12-01): o líder guarda no cofre do clã as contas da semana (salários + taxa da base) + 20%;
// abaixo disso o clã não gasta nada; sem salário o recruta fica devendo (7 dias) em vez de ir embora na hora; e os recrutas
// que os clãs bot perderam nesta semana voltam (server/contas.js devolverRecrutasNpc).
// Uso: node ferramentas/testes/cla-bot-cofre.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, CLAS_NPC_REGRAS, LOJA, precoLoja } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { Contas } from '../../server/contas.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada, L = s.liderNpc(C);
E.m.length = 0; E.nv = 6; E.cofre = 0;
for (let i = 0; i < 2; i++) { const m = sortearRecruta(Math.random, CLA.tiers[0], 30, Date.now()); m.fn = { k: 'grind' }; E.m.push(m); s.criarRecrutaNpc(C, m, true); }
const alvo = s.alvoCofreNpc(C, E);
ok(alvo > s.contasSemanaNpc(C, E) && alvo === Math.ceil(s.contasSemanaNpc(C, E) * 1.2), `alvo do cofre = contas da semana + 20% (${alvo})`);
// o líder guarda o ouro das poções dele (CLAS_NPC_REGRAS.pocoesLider, 2026-12-01) e põe o resto no cofre
const fica = precoLoja(LOJA.find((o) => o.k === 'pocao'), L.prog.nivel) * CLAS_NPC_REGRAS.pocoesLider;
L.prog.ouro = fica + 50; E.prox = 0; const n0 = E.m.length;
s.passoClasNpc();
ok(E.cofre === 50 && (L.prog.ouro | 0) === fica, 'o líder pôs no cofre o ouro que tinha (menos o das poções)');
ok(s.cofreBaixoNpc(C, E) && E.m.length === n0, 'cofre abaixo do alvo: não contratou ninguém');
ok(s.liderCofreBaixo(L) && L.prog && s.amigosIa.find((x) => x.amiga === L).reservaAmiga(L) === Infinity, 'cofre baixo: o líder não reforça nem sintetiza');
E.prox = Date.now() + 1e9; L.prog.ouro = 100000; s.passoClasNpc(); s.passoClasNpc(); // a base pode nascer no fim do passo (a taxa entra no alvo no seguinte)
ok(E.cofre === s.alvoCofreNpc(C, E) && L.prog.ouro > 85000 && !s.cofreBaixoNpc(C, E), `com ouro, o cofre enche até o alvo (${E.cofre}) e o resto fica na bolsa (${L.prog.ouro})`);
// semana vencida sem ouro: fica devendo, não vai embora
E.cofre = 0; L.prog.ouro = 0; E.sem = Date.now() - 1000;
s.passoClasNpc();
ok(E.m.length === n0 && E.m.every((m) => m.dev), 'sem ouro na semana: os recrutas ficam devendo, ninguém foi embora');
L.prog.ouro = 100000; s.passoClasNpc();
ok(E.m.every((m) => !m.dev), 'entrou ouro: pagou quem devia');
E.cofre = 0; L.prog.ouro = 0; E.m[0].dev = Date.now() - CLA.calote - 1000; const quem = E.m[0].id;
s.passoClasNpc();
ok(!E.m.some((m) => m.id === quem), '7 dias devendo: foi embora');

// devolver os recrutas desta semana a partir da cópia de segurança
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'clabot-'));
const K = new Contas({ pasta, verificar: async () => null });
const m1 = sortearRecruta(Math.random, CLA.tiers[0], 20, Date.now()), m2 = sortearRecruta(Math.random, CLA.tiers[0], 25, Date.now());
K.gravarMundo('clas_npc', { geada: { nv: 4, m: [m1, m2], sem: Date.now() } });
K.gravarMundo('npc:' + m2.id, { prog: { nivel: 31 } });
fs.mkdirSync(path.join(pasta, 'copias'), { recursive: true });
K.db.prepare('VACUUM INTO ?').run(path.join(pasta, 'copias', 'contas-2099-01-01.db'));
K.gravarMundo('clas_npc', { geada: { nv: 4, m: [m1], sem: Date.now() } }); // m2 foi embora sem salário
ok(K.devolverRecrutasNpc(7, 'teste_clabot') === 1, 'um recruta voltou');
const g = K.lerMundo('clas_npc').geada.m;
ok(g.length === 2 && g.find((m) => m.id === m2.id)?.nv === 31 && g.filter((m) => m.id === m1.id).length === 1, 'voltou para o mesmo clã com o nível do save, sem duplicar quem ficou');
ok(K.devolverRecrutasNpc(7, 'teste_clabot') === 0, 'roda uma vez só');
fs.rmSync(pasta, { recursive: true, force: true });
