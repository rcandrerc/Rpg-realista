// dados para ferramentas/castelo-telhado-foto.gd (André 2026-12-01: "o telhado tá faltando um pouco de pedra ali, no final"
// e "não consigo remover" o castelo): base do clã Nv 5 (castelo) com um palete dentro, pelo servidor de verdade, sem rede.
// Uso: node ferramentas/castelo-telhado-dados.mjs /tmp/castelo.json
import { Simulacao, MAPA_CLAREIRA } from '../shared/index.js';
import { acharLugarBase } from '../shared/base.js';
import './testes/_tudo-aberto.mjs';
import fs from 'node:fs';
const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 80; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Brasil' }); a.prog.cla.nv = 5; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), D = s.basesDesenho[B.k], sal = D.pecas.find((q) => q.m.startsWith('salao_'));
a.prog.mochila[5] = { k: 'obra_palete', n: 1 }; a.x = sal.x; a.z = sal.z;
s.construir('A', { k: 'palete', x: sal.x - 3, z: sal.z - 3, r: 0 });
s.eventos = []; s.enviarLotes('A'); s.enviarBases('A');
const ev = s.eventos, lotesEv = ev.find((e) => e.t === 'lotes'), basesEv = ev.find((e) => e.t === 'bases');
fs.writeFileSync(process.argv[2] || '/tmp/castelo.json', JSON.stringify({ lotes: lotesEv, bases: basesEv, salao: sal, meu: s.loteDe(a)?.def?.id, k: B.k }));
console.log('salão', sal.m, sal.x, sal.z, 'lote', s.loteDe(a)?.def?.id, 'meu ev', lotesEv?.meu, 'bases meu', basesEv?.meu);
