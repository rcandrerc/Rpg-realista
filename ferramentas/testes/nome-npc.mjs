// Nome de NPC não pode ser nome de jogador (André 2026-11-19: "Se tiver o nome dos NPCs, não pode. Nem parecido").
// Os exemplos usam NPCs da Clareira: os das cidades fixas (Otávio, Hugo, Celeste...) saíram com elas (André 2026-12-21).
// Uso: node ferramentas/testes/nome-npc.mjs
import { Simulacao, MAPA_CLAREIRA, nomeReservado, NOME } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
for (const n of ['Mirela', 'mirela', 'Mirela-x', 'x Mirela', 'xMirela', 'M1rela', 'Мirela', 'Ivo', 'Mestre Ivo', 'Cecília', 'Dario', 'Kira', 'Vesper', 'Bento Silva',
  'Ｍｉｒｅｌａ', '𝐌𝐢𝐫𝐞𝐥𝐚', 'ᴍɪʀᴇʟᴀ', 'lvo', 'Ceci1ia', 'Mirelά', 'Dariӧ', 'Ηelena', 'Gaѕpar', 'Hugօ', 'Mırela', 'Bentø', 'ẞento', 'Mirrela', 'M i r e l a', 'Maíra', 'Gorduncho', 'Presa de Prata',
  'ꓓꓮꓣꓲꓳ', 'ᏦᎪᎬᏞ', 'ⲞⲦⲀⲨⲒⲞ', 'ᗪᗩᖇᛁᗝ', 'Dario2', 'Lia1', 'Cecílias', 'Ulissesx', 'Dragão de Cinzas', 'ㅤㅤㅤ', 'LIA', 'lia', 'Daɾio', 'Otavɨo', 'Kaeɫ', 'Ꞁia', 'Heiena', 'Cecllia', 'Mireia', 'Maiaquias'])
  ok(nomeReservado(n), `"${n}" é nome de NPC (${nomeReservado(n)})`);
for (const n of ['André', 'Juliana', 'Mateus', 'Akira', 'Rosario', 'Amelia', 'Melissa', 'Robô de teste', 'Andarilho 3', 'Ruiva', 'Luciano', 'Luciana', 'Coraline', 'Darion', 'Ana 814', 'Leo 730', 'João', 'Maria Eduarda', 'さくら', 'Иван', 'Lara', 'Ana Lara', 'Mei', 'Lila', 'Yuki Tanaka'])
  ok(!nomeReservado(n), `"${n}" pode`);

const s = new Simulacao(MAPA_CLAREIRA);
const j = s.adicionarJogador('A', 'Andarilho', undefined, { podeCriar: true });
s.definirCriando('A', true);
const evs = () => s.eventos.filter((e) => e.para === 'A');
s.eventos = [];
ok(s.concluirCriacao('A', { nome: 'Mirela x', visual: 'ruiva' }) === null && j.criando, 'criador: "Mirela x" é recusado e o criador continua aberto');
ok(evs().some((e) => e.t === 'nomeUsado' && /personagem do jogo/.test(e.texto)), 'com o aviso "nome de personagem do jogo"');
ok(s.concluirCriacao('A', { nome: 'Ana Clara', visual: 'ruiva' })?.nome === 'Ana Clara', 'nome normal passa');
j.prog.ouro = NOME.troca * 2; s.eventos = [];
ok(s.trocarNome('A', 'Cecília') === null && j.prog.ouro === NOME.troca * 2, 'trocar para "Cecília": recusado e não cobra');
ok(evs().some((e) => /personagem do jogo/.test(e.texto || '')), 'com o aviso');
ok(s.trocarNome('A', 'Ana Luz') === 'Ana Luz', 'trocar para nome normal funciona');

// Presidente 2026-11-19: o aviso sugere um nome que passa (Bruno -> Brunão ou BrunoSilva); nunca para Cecília, Dário, Kira, Rufo, Lis, Kael, vilão e chefes
import { avisoNomeReservado, sugerirNome, nomeValido } from '../../shared/dados.js';
for (const b of ['Bruno', 'bruno', 'BRUNO']) ok(/Que tal Brunão ou BrunoSilva\?/.test(avisoNomeReservado(b, nomeReservado(b))), `${b}: sugere Brunão ou BrunoSilva`);
for (const n of ['Cecília', 'Dário', 'Kira', 'Lis', 'Rufo', 'Kael', 'Vesper', 'Mirela', 'Mestre Bruno', 'Maíra', 'Maira', '8runo', 'Ｂｒｕｎｏ'])
  ok(!/Que tal/.test(avisoNomeReservado(n, nomeReservado(n))), `${n}: sem sugestão, só "escolha outro"`);
let todas = 0;
for (const npc of MAPA_CLAREIRA.npcs || []) for (const w of String(npc.nome || '').split(',')[0].split(/\s+/)) {
  for (const sug of sugerirNome(w)) { todas++; if (nomeReservado(sug) || nomeValido(sug) !== sug) ok(false, `sugestão "${sug}" para ${w} não passa na regra`); }
}
ok(todas > 10, `todas as ${todas} sugestões para nomes de NPC passam na regra`);
j.prog.ouro = NOME.troca * 2; s.eventos = [];
s.trocarNome('A', 'Nico');
ok(evs().some((e) => /Que tal Nicão/.test(e.texto || '')), 'trocar para "Nico": aviso sugere Nicão');
