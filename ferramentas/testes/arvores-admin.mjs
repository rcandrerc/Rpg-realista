// "Editar árvores" (André 2026-12-09): só a conta do André marca quadrados de pôr/tirar árvore; o servidor só guarda as
// marcas (nenhuma árvore muda), grava no banco e devolve a lista. Outra conta não recebe nada. As árvores de verdade
// entram por ARVORES_ADMIN (dados.js): ids m<n> das outras não mudam e a árvore tirada sai da coleta e da batida.
// Uso: node ferramentas/testes/arvores-admin.mjs
import { Simulacao, MAPA_CLAREIRA, ARVORES_ADMIN, NATIVAS } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'André', undefined, { conta: 1, testador: true }); a.criando = false; a.ciente = true;
const l = s.adicionarJogador('L', 'Luiza', undefined, { conta: 2 }); l.criando = false; l.ciente = true;
for (let i = 0; i < 20; i++) s.passo(0.05);
s.eventos = []; s.avisarProg(a); s.avisarProg(l);
ok(s.eventos.some((e) => e.t === 'prog' && e.para === 'A' && e.arvAdmin) && !s.eventos.some((e) => e.t === 'prog' && e.para === 'L' && e.arvAdmin), 'botão só na conta do André');

const nArv = MAPA_CLAREIRA.mata.length, nCol = s.coletaveis.size;
s.eventos = []; s.arvoreAdmin('A', { acao: 'marcar', q: [[10, 5, 1], [11, 5, 3], [12, 5, 9], [13, 5, 7], ['x', 5, 1], [1e9, 0, 1]] });
let ev = s.eventos.find((e) => e.t === 'arvAdmin' && e.para === 'A');
ok(ev && ev.q === '10,5,1;11,5,3;12,5,9', 'marca pôr/tirar e recusa código ou quadrado inválido: ' + ev?.q);
ok(MAPA_CLAREIRA.mata.length === nArv && s.coletaveis.size === nCol, 'nenhuma árvore muda no servidor');
s.arvoreAdmin('A', { acao: 'marcar', q: [[10, 5, 0]] });
ev = s.eventos.findLast((e) => e.t === 'arvAdmin');
ok(ev.q === '11,5,3;12,5,9', 'código 0 apaga a marca');
s.arvoreAdmin('A', { acao: 'marcar', q: Array.from({ length: 900 }, (_, i) => [100 + (i % 30), 100 + Math.floor(i / 30), 2]) });
ok(s.arvAdmin.size === 2 + ARVORES_ADMIN.area, 'no máximo ' + ARVORES_ADMIN.area + ' quadrados por vez');

s.eventos = []; s.arvoreAdmin('L', { acao: 'marcar', q: [[1, 1, 1]] }); s.arvoreAdmin('L', { acao: 'ver' });
ok(!s.eventos.some((e) => e.t === 'arvAdmin') && !s.arvAdmin.has('1,1'), 'Luiza: não marca nem vê');

const banco = s.arvAdminParaSalvar();
ok(Array.isArray(banco) && banco.length === s.arvAdmin.size && banco[0].length === 4, 'grava no banco quando muda');
ok(s.arvAdminParaSalvar() === null, 'nada mudou: não grava de novo');
const s2 = new Simulacao(MAPA_CLAREIRA);
s2.carregarArvAdmin(banco);
ok(s2.arvAdmin.size === s.arvAdmin.size && s2.arvAdmin.get('11,5')[0] === 3, 'volta igual depois de religar');
const ate = ARVORES_ADMIN.ate; ARVORES_ADMIN.ate = Date.now() + 1;
const s3 = new Simulacao(MAPA_CLAREIRA); s3.carregarArvAdmin(banco);
ok(s3.arvAdmin.size === 0 && s3.arvAdminParaSalvar()?.length === 0, 'marcas já aplicadas (ARVORES_ADMIN.ate) somem ao ligar');
ARVORES_ADMIN.ate = ate;

// ids: as árvores de pôr vêm depois de todas (n continua) e nenhum m<n> repete
const ns = MAPA_CLAREIRA.mata.map((t) => t.n);
ok(ns.every(Number.isInteger) && new Set(ns).size === ns.length, 'todas as árvores têm número n único');
ok(MAPA_CLAREIRA.mata.filter((t) => t.adm).every((t) => t.n >= NATIVAS.antes + NATIVAS.novas + NATIVAS.cidades), 'árvores do Editar árvores numeradas depois de todas');
const fora = new Set(ARVORES_ADMIN.tirar ? ARVORES_ADMIN.tirar.split(',').map(Number) : []);
ok(!ns.some((n) => fora.has(n)) && ![...fora].some((n) => s.coletaveis.has('m' + n)), 'árvore tirada não existe no mapa nem na coleta');
