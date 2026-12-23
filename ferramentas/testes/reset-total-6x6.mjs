// Reset total + 6 contra 6 (André 2026-12-03: "pode fazer um 6 contra 6... todos os clãs começando só com o líder e nível 0,
// sem recruta... pode zerar tudo"; "tira esses botões de teste de nível e nível dessa skill"). Uso: node ferramentas/testes/reset-total-6x6.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Contas } from '../../server/contas.js';
import { CLAS_NPC, RIVAIS, AMIGOS_VIRTUAIS, CONTA_TESTE, LIDERES_CLA, FALAS_GUERRA } from '../../shared/index.js';
const ok = (v, m) => { if (!v) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

// 6 clãs bot de cada lado, cada um com um líder que existe, sem nome repetido
const lado = (r) => CLAS_NPC.filter((C) => C.raca === r);
ok(lado('geada').length === 6 && lado('chama').length === 6, `6 clãs Geada x 6 clãs Chama (${lado('geada').length} x ${lado('chama').length})`);
ok(new Set(CLAS_NPC.map((C) => C.id)).size === 12 && new Set(CLAS_NPC.map((C) => C.n)).size === 12 && new Set(CLAS_NPC.map((C) => C.lider)).size === 12, 'ids, nomes e líderes sem repetir');
const defs = [...AMIGOS_VIRTUAIS, ...RIVAIS];
for (const C of CLAS_NPC) {
  const A = defs.find((d) => d.id === C.lider);
  ok(!!A && (A.raca || 'chama') === C.raca, `${C.n}: líder ${A?.nome} existe e é da ${C.raca}`);
}
for (const id of ['sigrun', 'thorvald', 'leandro', 'renata', 'romulo', 'moana', 'caetano']) {
  const A = RIVAIS.find((d) => d.id === id);
  ok(A && A.rival && A.nivelInicial === 1 && !A.terreno && FALAS_GUERRA[A.falas], `${A?.nome}: mesmo cérebro dos líderes (rival, Nv 1, sem terreno, falas de guerra ${A?.falas})`);
}
ok(new Set(defs.map((d) => d.nome)).size === defs.length, 'nenhum bot com nome repetido');
ok(!CONTA_TESTE.nivel && !CONTA_TESTE.missoes && !LIDERES_CLA.reset, 'botões de teste (nível, skills, missões, resetar) desligados');

// o reset total: uma vez só, com cópia antes
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'reset-total-'));
const abrir = () => new Contas({ pasta, verificar: async () => null, ehTestador: () => false });
let db = abrir();
db.db.prepare("DELETE FROM mundo WHERE chave LIKE 'reset_total_2026_12_03%'").run(); // banco "de antes" (o teste já subiu uma vez)
const ins = (g, nome) => db.db.prepare("INSERT INTO contas (google, email, nome, criada, ultimo_acesso, visual, build) VALUES (?, ?, ?, 0, 0, 'ruiva', '{}')").run(g, g + '@x', nome).lastInsertRowid;
const a = ins('andre', 'Yukmei'), f = ins('filha', 'Luiza'), r = ins('robo:testes', 'Robô');
for (const id of [a, f, r]) db.salvarProgresso(id, { nivel: 60, xp: 10, ouro: 99999, cla: { n: 'Brasil', m: [], nv: 5, sem: 0 } });
db.q.gravarLote.run('l1', 'c' + a, 'x', '{}', 0);
for (const [k, v] of [['bases_cla', { x: 1 }], ['leilao', { l: [1] }], ['times', [1]], ['clas_npc', { geada4: { nv: 4, m: [{ id: 'rc1' }] } }], ['npc:gael', { prog: { nivel: 50 } }], ['npc:rc1', { prog: {} }], ['devolver_recrutas_npc_2026_12_01', { t: 1 }]]) db.gravarMundo(k, v);
const s = db.novaSessaoPara(a);
db.db.close(); db = abrir(); // o servidor sobe com o pacote novo
ok(db.porSessao(s)?.progresso === null && db.porSessao(s)?.nome === 'Yukmei', 'André: Nv 1 do zero, nome e login ficam (a sessão continua valendo)');
ok(db.lerProgresso(f) === null, 'conta da filha também zera');
ok(db.lerProgresso(r)?.nivel === 60, 'robô de teste não muda');
ok(!db.loteDoDono('c' + a) && !db.lerMundo('bases_cla') && !db.lerMundo('leilao') && !db.lerMundo('times') && !db.lerMundo('npc:rc1'), 'terrenos, bases, leilão, times e recrutas zerados');
ok(!!db.lerMundo('devolver_recrutas_npc_2026_12_01'), 'as marcas das correções de uma vez só ficam (não rodam de novo)');
const E = db.lerMundo('clas_npc');
ok(CLAS_NPC.every((C) => E[C.id]?.nv === 1 && E[C.id].m.length === 0), 'os 12 clãs bot no Nv 1 sem recruta (Presas do Inverno não nasce pronta)');
ok(E.geada.fora?.length === 3 && E.chama.fora?.length === 2, 'os fixos (Kira, Rufo, Lis, Cecília, Lia) ficam fora: só o líder');
ok(CLAS_NPC.every((C) => { const n = db.lerMundo('npc:' + C.lider); return n?.zerado === 1 && n.prog?.nivel === 1; }), 'todo líder nasce no Nv 1 (zerado: não pula para o nível da lista)');
ok(fs.existsSync(path.join(pasta, 'copias', 'antes-reset_total_2026_12_03.db')), 'cópia inteira do banco antes do reset');
db.salvarProgresso(a, { nivel: 3, xp: 0 });
db.db.close(); db = abrir();
ok(db.lerProgresso(a)?.nivel === 3, 'não repete: o que ele joga depois fica');
// base no Nv 1 (André 2026-12-03): a área até o Nv 30 já começa aberta, então o jogador acha lugar perto do começo
{
  const { Simulacao, MAPA_CLAREIRA, BASE_NEVOA } = await import('../../shared/index.js');
  const { motivoBase } = await import('../../shared/base.js');
  const { zonaFechadaEm } = await import('../../shared/historia.js');
  const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }); j.criando = false;
  let n = 0, nj = 0;
  for (let x = -600; x <= 600; x += 40) for (let z = -600; z <= 600; z += 40) if (!motivoBase(x, z, 'chama', []) && !zonaFechadaEm(j.prog, x, z)) { n++; if (!s.motivoLugarBase(j, x, z, 'chama', [])) nj++; }
  ok(BASE_NEVOA.trava && n > 20 && nj === n, `Nv 1: muitos lugares de base fora da névoa (${nj}/${n})`);
  ok(!!s.motivoLugarBase(j, 1100, -100, 'chama', []), 'na névoa (Costa de Vael, mapa novo) o jogador não funda');
}
process.exit(process.exitCode || 0);
