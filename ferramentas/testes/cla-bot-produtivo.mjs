// Clã bot produtivo (2026-12-01, fotos do servidor dos 4 clãs Geada): o que deixava os recrutas parados ou na Clareira.
// 1) semente da fazenda / Plantar árvores / plantio do dia: o clã bot pagava com a bolsa do líder, que fica vazia (ele põe
//    o ouro no cofre) -> "Sem ouro para semente" o dia todo. Agora: cofre do clã, depois a bolsa do líder.
// 2) ordem de grind sem poção e sem ouro: "Tô sem poção e sem ouro" o dia todo. Ordem do líder bot vale sem poção.
// 3) ordem "Fragmento de Alma" sem a outra raça perto: andava a rota da ronda da Chama até a Clareira (morre/mata em
//    loop). Agora caça no campo do nível dele.
// 4) totem: a Geada nunca viaja para o totem da Clareira (renascer lá continua valendo).
// Uso: node ferramentas/testes/cla-bot-produtivo.mjs
import './_relogio-fixo.mjs'; // 24/12: sorte com semente e relógio que só anda com a simulação: o mesmo resultado em toda máquina (falhava às vezes no CI)
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, TOTENS, BOT_MORTES, LOJA, NPC_VIDA } from '../../shared/index.js';
import { sortearRecruta } from '../../shared/cla.js';
import { contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const p = s.adicionarJogador('P', 'Pedro', undefined, { conta: 11 }); p.criando = false; p.x = -900; p.z = -900;
s.carregarClasNpc(null);
for (const ctx of s.amigosIa) ctx.amigaEntrar('P', false);
const C = CLAS_NPC.find((K) => K.id === 'geada4'), E = s.clasNpc.geada4, L = s.liderNpc(C);
const novo = (fn) => { const m = sortearRecruta(Math.random, CLA.tiers[0], 66, Date.now()); m.fn = fn; E.m.push(m); const x = s.criarRecrutaNpc(C, m, true); return { m, x, a: x.amiga }; };

// 1) semente pelo cofre
L.prog.ouro = 0; E.cofre = 500;
const { x: xf, a: af } = novo({ k: 'fazenda', s: 'cenoura' });
af.prog.ouro = 0; af.prog.mochila = af.prog.mochila.map((o) => (o && String(o.k).startsWith('semente_') ? null : o));
const K = s.claDoRecruta(xf), B = s.bauDoCla(K); if (B) B.itens = B.itens.map((o) => (o && String(o.k).startsWith('semente_') ? null : o));
const r = s.sementeFazenda(K, af.prog, 'cenoura', { semente: 10 });
ok(r === '' && E.cofre < 500 && L.prog.ouro === 0, `fazenda do clã bot paga a semente com o cofre (${JSON.stringify(r)}, cofre ${E.cofre})`);
E.cofre = 0; L.prog.ouro = 0;
ok(/Sem ouro/.test(s.sementeFazenda(K, af.prog, 'cenoura', { semente: 10 }) || ''), 'sem cofre e sem ouro do líder: avisa que não tem ouro');
E.cofre = 500; const c0 = E.cofre;
const sd = xf.sementeDiaAmiga(af);
ok(sd && E.cofre < c0 && af.prog.ouro === 0, `plantio do dia do recruta sem ouro: semente do cofre (${sd}, cofre ${c0} -> ${E.cofre})`);

// 2) grind sem poção e sem ouro
const { x: xg, a: ag } = novo({ k: 'grind' });
ag.prog.ouro = 0; ag.prog.mochila = ag.prog.mochila.map((o) => (o?.k === 'pocao' ? null : o));
const v = xg.podeSairAmiga(ag, L);
ok(v.ok, `recruta de clã bot sai no grind sem poção e sem ouro (${JSON.stringify(v)})`);
const ce = s.amigosIa.find((o) => o.amiga && !o.AMIGA.clanpc && !o.AMIGA.recruta && !s.fixoClaNpc(o));
if (ce) { ce.amiga.prog.ouro = 0; ce.amiga.prog.mochila = ce.amiga.prog.mochila.map((o) => (o?.k === 'pocao' ? null : o));
  ce.amiga.ia.av = null; const vc = ce.podeSairAmiga(ce.amiga, L); ok(vc.ok, `${ce.AMIGA.nome} (sem clã) também sai sem poção e sem ouro: regra única 2026-12-02 (${JSON.stringify(vc)})`); }

// 3) Fragmento de Alma sem ninguém da outra raça perto: não anda a ronda até a Clareira, vai caçar
const CL = TOTENS.lista.find((t) => t.id === 'clareira');
const { m: ma, x: xa, a: aa } = novo({ k: 'recurso', r: 'alma' });
E.ordensT = 9e15; // o líder não troca a ordem no meio do teste
// a caçada dura NPC_VIDA.aventura.cacar (150 a 420 s): terminando antes dos 6 min, ele volta para casa, que fica a uns 80 m
// da Clareira, e o "voltar" não é a ronda que este teste olha. Caçada longa: só a escolha de ir caçar conta
const cacar0 = NPC_VIDA.aventura.cacar; NPC_VIDA.aventura.cacar = [9999, 9999];
for (const o of s.jogadores.values()) if (o !== aa && o.bot && s.racaDe(o) !== 'geada') { o.x += 5000; o.z += 5000; }
s.funcaoSemLider(xa, aa, ma.fn, L);
let menor = 1e9, campo = false;
for (let t = 0; t < 20 * 60 * 6; t++) { s.passo(0.05); if (t % 50) continue; menor = Math.min(menor, Math.hypot(aa.x - CL.x, aa.z - CL.z)); if (aa.ia.av?.c && ['ir', 'cacar'].includes(aa.ia.av.fase)) campo = true; }
ok(aa.ia.funcao?.k === 'alma', 'continua com a ordem de Fragmento de Alma');
ok(campo, 'sem a outra raça por perto, sai para caçar num campo');
ok(menor > 200, `não vai para a Clareira (menor distância ${Math.round(menor)} m)`);
NPC_VIDA.aventura.cacar = cacar0;

// 4) totem: nunca para a vila-base da outra raça
const g = L; g.prog.totens = TOTENS.lista.map((t) => t.id); g.prog.ouro = 1e6; g.x = 546; g.z = 30;
const dono = { x: CL.x + 20, z: CL.z + 5 };
const plano = s.contextoDeAmigo ? null : null; // (o plano é do contexto do bot)
const xl = s.amigosIa.find((o) => o.amiga === g);
const T = xl.planoTotemAmiga(g, dono, { metros: 2000 });
ok(!T || T.para.id !== BOT_MORTES.base.chama, `Geada indo para perto da Clareira não usa o totem dela (${T ? T.de.id + '->' + T.para.id : 'sem totem'})`);
ok(LOJA && contar && plano === null, 'fim');
