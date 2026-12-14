// Amizade antiga REMOVIDA (André 2026-12-14: "tira esse ganho, não esconde, remove"): nenhum bot soma pontos de amizade
// nem mostra "+1 amizade" (conversa, caça junto, chefe, coleta, presente, pedido). Só existe reputação com líderes de clãs
// aliados. Os valores já salvos continuam valendo para quem lê (chance de aceitar pedido de amigo etc.).
// Uso: node ferramentas/testes/amizade.mjs
import { Simulacao, MAPA_CLAREIRA, AMIGA } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const Z = AMIGA.amizade;
const s = new Simulacao(MAPA_CLAREIRA);
const d = s.adicionarJogador('andre', 'André', 'ruiva', {});
d.conta ??= 'c1';
for (const x of s.amigosIa) x.amigaEntrar('andre');
const c = s.amiga;
c.amizade = 0;
const avisos = () => s.eventos.filter((e) => e.t === 'aviso' && e.para === 'andre' && /amizade \+/.test(e.texto));

ok(typeof s.ganharAmizadeAmiga === 'undefined' && typeof s.cacaJuntosAmiga === 'undefined', 'funções de ganho de amizade não existem mais');
ok(!('aviso' in Z), 'texto do aviso "amizade +n" removido dos dados');

s.eventos = [];
for (let i = 0; i < Z.conversa + 2; i++) s.ouvirAmiga('andre', 'oi tudo bem? ' + i);
s.tempo += AMIGA.memoria.pausa + 1; s.diarioAmiga();
ok(s.amizadeAmiga(d) === 0, 'conversa longa não sobe amizade');

const time = { membros: ['andre', c.id] }; d.time = time; c.time = time;
ok(s.amizadeAmiga(d) === 0 && avisos().length === 0, 'sem pontos e sem aviso "+1 amizade"');

// bônus lidos continuam coerentes até o teto
ok(Math.abs(AMIGA.time.porAmizade * Z.max - AMIGA.time.amizadeMax) < 1e-9, 'vontade de time: máximo no 10');
ok(Math.abs(AMIGA.coleta.presente + AMIGA.coleta.porAmizade * Z.max - AMIGA.coleta.presenteMax) < 1e-9, 'coleta: 50% no 10');
ok(Math.abs(AMIGA.troca.margem - AMIGA.troca.porAmizade * Z.max - AMIGA.troca.margemMin) < 1e-9, 'preço de amiga: mínimo no 10');
