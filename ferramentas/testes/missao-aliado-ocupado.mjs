// Um clã aliado faz UMA missão de cada vez (André 2026-12-09: "eu crio a missão de escolta, aí meu irmão cria também para
// o mesmo clã. O que acontece?"). Antes: em times diferentes o 2º já recebia "ocupado em outro time", mas no MESMO time o
// líder já estava lá e o 2º aceite teleportava o líder para outra missão no meio da primeira.
// Agora: enquanto alguém está em missão com o clã, todo mundo recebe "X está em missão com Fulano". Quando acaba, libera.
// Uso: node ferramentas/testes/missao-aliado-ocupado.mjs
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC } from '../../shared/index.js';
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
s.carregarClasNpc(null);
const novo = (id, conta) => { const j = s.adicionarJogador(id, 'Herói ' + id, undefined, { conta }); j.criando = false; j.ciente = true; j.prog.nivel = 40; j.vida = j.vidaMax = 1e9; for (const x of s.amigosIa) x.amigaEntrar?.(id, false); return j; };
const C = CLAS_NPC.find((K) => K.id === 'chama');
novo('Z', 799);
const L = s.amigosIa.find((y) => y.AMIGA.id === C.lider).amiga;
const avisos = [];
const ev0 = s.evento.bind(s); s.evento = (e) => { if (e.t === 'aviso' && e.para) avisos.push([e.para, e.texto]); return ev0(e); };
const ultimo = (id) => avisos.filter((a) => a[0] === id).at(-1)?.[1] || '';

for (const tipo of ['cacada', 'dungeon', 'escolta']) {
  REPUTACAO.tipos = [tipo];
  for (const mesmoTime of [true, false]) {
    const A = novo('A' + tipo + mesmoTime, 800), B = novo('B' + tipo + mesmoTime, 801);
    for (const j of [A, B]) { j.x = L.x + 3; j.z = L.z; j.y = s.terreno.altura(j.x, j.z); }
    if (mesmoTime) { const T = { lider: A.id, membros: [A.id, B.id] }; A.time = B.time = T; (s.times ||= new Set()).add(T); s.mudouTime?.(T); } // irmãos no mesmo time
    const rot = `${tipo}, ${mesmoTime ? 'mesmo time' : 'times diferentes'}`;
    if (mesmoTime) ok(A.time && A.time === B.time, `${rot}: A e B no mesmo time`);
    s.aliados(A.id, { acao: 'aceitar', cla: 'chama' });
    ok(A.prog.repA?.cid === 'chama', `${rot}: A aceitou (${ultimo(A.id).slice(0, 60)})`);
    if (mesmoTime) {
      ok(!B.time || B.time !== A.time, `${rot}: B (outro jogador) saiu do time de A ("${ultimo(B.id).slice(0, 70)}")`);
      ok(A.time?.membros.includes(L.id), `${rot}: o líder aliado está no time de A`);
      // durante a missão ninguém de fora entra no time de A
      const erro = s.cabeNoTime(A.time, s.grupoTime(B));
      ok(/missão de clã aliado/.test(erro), `${rot}: B não volta para o time durante a missão ("${erro}")`);
    }
    const LxA = Math.round(L.x), LzA = Math.round(L.z);
    s.aliados(B.id, { acao: 'aceitar', cla: 'chama' });
    ok(!B.prog.repA, `${rot}: B não consegue aceitar com o mesmo clã ("${ultimo(B.id)}")`);
    ok(Math.round(L.x) === LxA && Math.round(L.z) === LzA, `${rot}: o líder não foi teleportado para a missão de B`);
    ok(A.prog.repA?.cid === 'chama', `${rot}: a missão de A continua`);
    // A desiste: o clã fica livre e B consegue
    s.aliados(A.id, { acao: 'desistir', cla: 'chama' });
    if (A.prog.repA) s.fimMissaoRep(A, false, 'teste');
    if (L.time && L.time !== B.time) s.time(L.time.lider, { acao: 'expulsar', com: L.id });
    s.aliados(B.id, { acao: 'aceitar', cla: 'chama' });
    ok(B.prog.repA?.cid === 'chama', `${rot}: depois que A acaba, B aceita (${ultimo(B.id).slice(0, 60)})`);
    if (B.prog.repA) s.fimMissaoRep(B, false, 'teste');
    if (L.time) s.time(L.time.lider, { acao: 'expulsar', com: L.id });
    for (const j of [A, B]) { if (j.time) s.sairDoTime?.(j, 'teste'); s.jogadores.delete(j.id); }
    Object.assign(L, { caverna: null, corrida: null, veiculo: null, morto: false, vida: L.vidaMax });
    s.clasNpc.chama.car = null;
  }
}

// outro líder bot (Leandro, outro clã Chama) que estava no seu time sai quando você aceita a missão com a Guarda da Chama
{
  REPUTACAO.tipos = ['cacada'];
  const A = novo('Aleandro', 810); A.x = L.x + 3; A.z = L.z; A.y = s.terreno.altura(A.x, A.z);
  const xl = s.amigosIa.find((y) => y.AMIGA.id === 'leandro'), Le = xl.amiga;
  Object.assign(Le, { x: A.x + 2, z: A.z, y: A.y, caverna: null, corrida: null, veiculo: null, morto: false });
  const entrou = xl.trocarDonoAmiga?.(A.id) && xl.entrarTimeAmiga(Le, A);
  ok(entrou && Le.time && Le.time === A.time, 'Leandro (outro clã bot) entrou no time de A');
  s.aliados(A.id, { acao: 'aceitar', cla: 'chama' });
  ok(A.prog.repA?.cid === 'chama', `A aceitou a missão da Guarda da Chama (${ultimo(A.id).slice(0, 50)})`);
  ok(!Le.time || Le.time !== A.time, 'Leandro saiu do time de A (não é do clã da missão)');
  ok(A.time?.membros.includes(L.id), 'o líder da Guarda da Chama está no time de A');
  ok(/missão de clã aliado/.test(s.cabeNoTime(A.time, s.grupoTime(Le))), 'Leandro não volta durante a missão');
  s.fimMissaoRep(A, false, 'teste');
  ok(!s.gruposMissaoRep(A.time || { membros: [A.id] }), 'missão acabou: o time de A fica livre de novo');
}
