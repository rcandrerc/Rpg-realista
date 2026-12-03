// Jogo leve: a Aparência (criador.gd do jogo) usa as mesmas mensagens do jogo: mudarAparencia, mudarVisual, trocarNome.
// Uso: node ferramentas/testes/leve-aparencia.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { NOME } from '../../shared/dados.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', 'ruiva', { conta: 1 });
a.criando = false; a.ciente = true; a.leve = true;
let A = s.personagemLeve(a).ap;
ok(A && A.no === 'Ana' && A.tr === NOME.troca && A.cr.cabelo.length > 5 && A.cr.corpos.includes('cabelo_m'), 'personagem traz a aparência, o nome, o preço e as opções');
s.mudarAparencia('A', { cabelo: A.cr.cabelo[2], altura: 1.05, olhosT: 1.2, penteado: 'vivi', raridade: 3 });
A = s.personagemLeve(a).ap; ok(A.a.cabelo === A.cr.cabelo[2] && A.a.altura === 1.05 && A.a.penteado === 'vivi' && A.a.raridade === 3, 'Salvar: o servidor gravou as cores, altura e penteado');
s.mudarAparencia('A', { cabelo: 0x123456, altura: 9 }); A = s.personagemLeve(a).ap; ok(A.a.cabelo === null && A.a.altura === 1.08, 'cor fora da lista e altura absurda: o servidor corrige');
s.mudarVisual('A', 'cabelo_m'); ok(s.personagemLeve(a).ap.vi === 'cabelo_m', 'trocar corpo');
a.prog.ouro = NOME.troca; s.trocarNome('A', 'Ruivinha'); ok(s.personagemLeve(a).ap.no === 'Ruivinha' && a.prog.ouro === 0, 'trocar nome paga o ouro');
