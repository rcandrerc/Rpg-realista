// Nome único (André 2026-12-08: "um nome só. Igual meu, Ney, Joana, Rodrigo... se algum nome estiver igual, refazer... nos
// próximos nunca repetir"): recruta de qualquer clã (jogador ou bot) tem UM nome e nunca repete o de outro bot ou jogador.
// Uso: node ferramentas/testes/nome-unico-recruta.mjs
import { Simulacao, MAPA_CLAREIRA, CLAS_NPC, CLA, AMIGOS_VIRTUAIS, RIVAIS, LIA } from '../../shared/index.js';
import { sortearRecruta, candidatosRecrutar, nomeUnico, nomesFixosBots, chaveNome, nomeSimples } from '../../shared/cla.js';
import { Contas } from '../../server/contas.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

// 1) a lista: só nomes simples, sem repetir
for (const g of ['f', 'm']) {
  ok(CLA.nomes[g].every(nomeSimples), `lista ${g}: todos com um nome só`);
  ok(new Set(CLA.nomes[g].map(chaveNome)).size === CLA.nomes[g].length, `lista ${g}: sem repetido`);
}
// 2) os bots com nome próprio (fixos e líderes): um nome só
for (const d of [...RIVAIS, LIA, ...AMIGOS_VIRTUAIS.slice(0, 2)]) ok(nomeSimples(d.nome), `bot ${d.id}: "${d.nome}" é um nome só`);
// 3) o sorteio: 400 recrutas seguidos, nenhum repete e nenhum usa nome de bot fixo
{
  const fixos = nomesFixosBots(), usados = new Set(fixos), T = CLA.tiers[0], nomes = [];
  for (let i = 0; i < 400; i++) nomes.push(sortearRecruta(Math.random, T, 10, Date.now(), usados).nome);
  ok(nomes.every((n) => nomeSimples(n)), '400 sorteados: todos com um nome só');
  ok(new Set(nomes.map(chaveNome)).size === nomes.length, '400 sorteados: nenhum repete');
  ok(nomes.every((n) => !fixos.has(chaveNome(n))), '400 sorteados: nenhum com nome de bot fixo (Caio, Gael, Kira...)');
  ok(!nomeUnico('m', () => 0, new Set(['abel'])).match(/^Abel$/), 'nome em uso não sai de novo');
}
// 4) no jogo: candidatos do Recrutador e líder bot não repetem quem já existe (heróis e recrutas)
{
  const s = new Simulacao(MAPA_CLAREIRA);
  const p = s.adicionarJogador('P', 'Joana', undefined, { conta: 11 }); p.criando = false;
  s.carregarClasNpc(null);
  const C = CLAS_NPC.find((K) => K.id === 'geada'), E = s.clasNpc.geada;
  const m = sortearRecruta(Math.random, CLA.tiers[0], 10, Date.now()); m.nome = 'Bruna'; E.m.push(m); s.criarRecrutaNpc(C, m, true);
  s.nomesContas = () => ['Rodrigo', 'Ney'];
  const u = s.nomesEmUso();
  ok(['joana', 'bruna', 'rodrigo', 'ney', 'gael', 'kira'].every((k) => u.has(k)), 'em uso: herói online, recruta bot, contas do banco e fixos');
  const l = []; for (let i = 0; i < 60; i++) l.push(...candidatosRecrutar(CLA.tiers[0], 10, Date.now(), Math.random, s.nomesEmUso()));
  ok(l.every((r) => !u.has(chaveNome(r.nome))), 'candidatos nunca com nome em uso');
}
// 5) a troca de uma vez ao subir o servidor: compostos e repetidos ganham um nome só, o resto fica
{
  const contas = [
    { id: 1, nome: 'Yukmei', progresso: JSON.stringify({ cla: { n: 'Brasil', m: [{ id: 'rcaaaa1', nome: 'Otto Escudo', g: 'm' }, { id: 'rcaaaa2', nome: 'Flora', g: 'f' }], disp: [{ r: { id: 'rcaaaa3', nome: 'Alma Ferro', g: 'f' }, ate: Date.now() + 6e5 }] } }) },
    { id: 2, nome: 'Luiza', progresso: JSON.stringify({ cla: { n: 'Seul', m: [{ id: 'rcbbbb1', nome: 'Flora', g: 'f' }, { id: 'rcbbbb2', nome: 'Caio', g: 'm' }] } }) },
  ];
  const mundo = { clas_npc: { geada: { m: [{ id: 'rccccc1', nome: 'Bento Fogo', g: 'm' }, { id: 'rccccc2', nome: 'Zeca', g: 'm' }] } } }, gravados = {};
  const fake = {
    db: { prepare: () => ({ all: () => contas }) }, lerMundo: (k) => mundo[k] ? JSON.parse(JSON.stringify(mundo[k])) : null,
    gravarMundo: (k, v) => { mundo[k] = v; }, q: { progresso: { run: (txt, id) => { gravados[id] = JSON.parse(txt); } } },
  };
  const n = Contas.prototype.nomeUnicoRecrutas.call(fake, 'teste');
  const m1 = gravados[1]?.cla?.m || [], m2 = gravados[2]?.cla?.m || [], d1 = gravados[1]?.cla?.disp?.[0]?.r, b = mundo.clas_npc.geada.m;
  const todos = [...m1, ...m2, ...(d1 ? [d1] : []), ...b];
  ok(n === 6, `trocou 6 (Otto Escudo, Alma Ferro, Flora repetida, Caio do aventureiro, Bento Fogo, Zeca do NPC do Juncal): ${n}`);
  ok(todos.length === 7 && todos.every((r) => nomeSimples(r.nome)), 'todos com um nome só');
  ok(new Set(todos.map((r) => chaveNome(r.nome))).size === 7, 'nenhum repetido');
  ok(m1.find((r) => r.id === 'rcaaaa2')?.nome === 'Flora', 'a 1ª Flora fica com o nome');
  ok(b.find((r) => r.id === 'rccccc2')?.nome !== 'Zeca', 'Zeca é nome de NPC do Juncal: troca');
  ok(m1.find((r) => r.id === 'rcaaaa1')?.g === 'm' && d1?.g === 'f', 'sexo fica o mesmo');
  ok((gravados[1]?.cla?.log || []).some((l) => /Otto Escudo agora se chama/.test(l.txt)), 'registro do clã conta a troca');
  ok(mundo.teste && Contas.prototype.nomeUnicoRecrutas.call(fake, 'teste') === 0, 'só uma vez');
}
