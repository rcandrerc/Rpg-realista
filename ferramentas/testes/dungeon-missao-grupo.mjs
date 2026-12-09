// Missão de Dungeon de clã aliado (André 2026-12-07: "só dá 4 pessoas... de padrão vai o líder de cada clã e o mais forte
// recruta de cada clã, pra padronizar, para o time não ficar gigante e depois ter que desfazer"). Com o time cheio, a missão
// não recusa mais: entram você, o líder aliado, o seu recruta mais forte e o recruta que o líder trouxe; os outros ficam no
// time, do lado de fora. Uso: node ferramentas/testes/dungeon-missao-grupo.mjs
import './_relogio-fixo.mjs';
import './_tudo-aberto.mjs';
import { Simulacao, MAPA_CLAREIRA, REPUTACAO, CLAS_NPC, CORRIDA, DUNGEONS } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA); s.carregarClasNpc(null);
const j = s.adicionarJogador('J', 'Herói', undefined, { conta: 801 }); j.criando = false; j.ciente = true; j.prog.nivel = 50; j.vida = j.vidaMax = 1e9;
for (const x of s.amigosIa) x.amigaEntrar?.('J', false);
for (let i = 0; i < 20 * 20; i++) s.passo(0.05);
const C = CLAS_NPC.find((K) => K.id === 'chama'), L = s.amigosIa.find((y) => y.AMIGA.id === C.lider).amiga;
// o time cheio com os seus recrutas (cada um com um nível)
const chama = new Set(CLAS_NPC.flatMap((K) => [K.lider, ...(s.clasNpc[K.id]?.m || []).map((m) => m.id)]));
let n = 0;
for (const x of s.amigosIa) { if (n >= 3 || chama.has(x.AMIGA.id) || !x.amiga || x.amiga.morto || x.amiga.time) continue; if (x.trocarDonoAmiga?.('J') && x.entrarTimeAmiga(x.amiga, j)) { x.amiga.prog.nivel = 10 + n * 10; Object.assign(x.AMIGA, { recruta: true, clanpc: false, lider: j.conta }); n++; } } // os SEUS recrutas (André 2026-12-09: bot de outro clã sai do time ao aceitar; missao-aliado-ocupado.mjs)
ok(j.time && j.time.membros.length >= 4, `time com ${j.time?.membros.length} (você + ${n} bots)`);
// o clã aliado com dois recrutas (depois do reset os clãs começam só com o líder): o mais forte é o que vem
const livres = s.amigosIa.filter((x) => !chama.has(x.AMIGA.id) && x.amiga && !x.amiga.morto && !x.amiga.time).slice(0, 2);
livres.forEach((x, i) => { s.clasNpc.chama.m.push({ id: x.AMIGA.id }); x.AMIGA.clanpc = 'chama'; x.amiga.prog.nivel = 30 + i * 20; }); // clanpc: são do clã (grupo do Dário no time)
const forteAliado = livres[1]?.amiga;
REPUTACAO.tipos = ['dungeon'];
const err = s.aceitarMissaoRep(j, 'chama');
ok(err === '' && j.prog.repA?.tipo === 'dungeon', `com o time cheio a missão não recusa (${err || 'aceitou'})`);
const def = DUNGEONS.find((o) => o.id === j.prog.repA?.dg), g = s.grupoMissaoRep(j, def) || [];
const forte = j.time.membros.map((id) => s.jogadores.get(id)).filter((b) => b?.bot && b !== L && b.id !== j.prog.repA?.ra).sort((a, b) => (b.prog.nivel | 0) - (a.prog.nivel | 0))[0];
ok(g.length <= CORRIDA.grupoMax && g.includes(j.id) && g.includes(L.id) && g.includes(forte?.id), `grupo da dungeon: você, o líder aliado e o seu recruta mais forte (${g.length} de ${j.time.membros.length} no time)`);
ok(forteAliado && j.prog.repA?.ra === forteAliado.id && forteAliado.time === j.time && g.includes(forteAliado.id) && g.length === CORRIDA.grupoMax, `o líder trouxe o recruta mais forte dele (Nv ${forteAliado?.prog.nivel}) e o grupo fecha em ${g.length}`);
ok(s.motivoCorrida(j) === '', 'o selo abre com o time maior que 4 (a missão leva só o grupo padrão)');
const Cr = s.abrirCorrida(j, def);
ok(Cr && [...Cr.membros].every((id) => g.includes(id)) && Cr.membros.size === g.length, `a corrida só tem o grupo padrão (${Cr?.membros.size})`);
ok(!s.grupoMissaoRep({ prog: {} }, def), 'fora da missão a regra de sempre vale (time de no máximo 4)');
s.fimMissaoRep(j, false, 'teste');
ok(!(forteAliado.time && forteAliado.time === j.time) && !(L.time && L.time === j.time), 'acabou: o líder aliado e o recruta dele saem do seu time');
