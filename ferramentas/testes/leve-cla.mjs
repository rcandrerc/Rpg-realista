// Jogo leve: a aba Clã faz o que o menu do clã do jogo faz (2026-12-01): sem clã = fundar; com clã = o Recrutador (os 3
// candidatos, só perto dele) e o lugar da base (o verde de painel-base.json). As mesmas mensagens 'cla' do jogo.
// Uso: node ferramentas/testes/leve-cla.mjs
import './_base-antiga.mjs';
import fs from 'node:fs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 5000; a.prog.nivel = 30; a.leve = true;
ok(s.claLeve(a)?.sem === 1, 'sem clã: o leve mostra Fundar');
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
const K = s.claLeve(a);
ok(K && K.n === 'Ruivas' && K.vagas === 0 && K.membros === 0 && K.base === 0, 'fundou: nome, 0 vagas no Nv 1 (André 2026-12-03), sem base');
a.prog.cla.nv = 2; ok(s.claLeve(a).vagas === 1, 'clã Nv 2: 1 vaga');
const I = s.claInfo(a);
ok(JSON.stringify(K.tiers) === JSON.stringify(I.tiers), 'os tiers e preços são os mesmos do menu do jogo (claInfo)');
// longe do Recrutador: o servidor recusa, como no jogo
const R = (s.mapa.npcs || []).find((n) => n.funcao === 'recrutador');
a.x = R.x + 200; a.z = R.z; s.eventos = [];
s.cla('A', { acao: 'candidatos', tier: K.tiers[0].id });
ok(!s.claLeve(a).perto && !s.eventos.some((e) => e.t === 'claCandidatos'), 'longe do Recrutador: sem candidatos');
a.x = R.x + 1; a.z = R.z; s.eventos = [];
ok(s.claLeve(a).perto === 1, 'perto do Recrutador');
s.cla('A', { acao: 'candidatos', tier: K.tiers[0].id });
const C = s.eventos.find((e) => e.t === 'claCandidatos');
ok(C && C.l.length === 3 && C.l.every((r) => r.ficha && r.preco > 0), '3 candidatos com ficha e preço');
const ev = s.leveEvento ? s.leveEvento(C) : C; ok(!ev || ev.t === 'claCandidatos', 'o evento passa para o leve');
const ouro = a.prog.ouro; s.cla('A', { acao: 'recrutar', tier: K.tiers[0].id, esc: 1 });
ok(a.prog.cla.m.length === 1 && a.prog.cla.m[0].nome === C.l[1].nome && a.prog.ouro === ouro - C.l[1].preco, `contratou o escolhido (${C.l[1].nome}) pelo preço mostrado`);
ok(s.claLeve(a).membros === 1, 'o leve vê o recruta novo');
// a base: o verde do leve é o mesmo do jogo (mundo.json claBase) e o servidor confere o lugar
const D = JSON.parse(fs.readFileSync(new URL('../../client/public/painel-base.json', import.meta.url), 'utf8'));
const M = JSON.parse(fs.readFileSync(new URL('../../godot-prototipo/dados/mundo.json', import.meta.url), 'utf8')).claBase;
ok(D.ok.length === M.ok.length && D.distMin === M.distMin && D.passo === M.passo, 'painel-base.json igual ao claBase do jogo (rode ferramentas/painel/base-celulas.mjs se mudou)');
let verde = null; for (let i = 0; i + 2 < D.ok.length; i += 3) if (D.ok[i + 2] !== 1) { verde = [D.ok[i], D.ok[i + 1]]; break; }
s.eventos = []; s.cla('A', { acao: 'baseVer', x: verde[0], z: verde[1] });
const V = s.eventos.find((e) => e.t === 'baseVer');
ok(V && V.ok, `um verde da Chama passa no servidor (${verde}) ${V?.motivo || ''}`);
s.cla('A', { acao: 'base', x: verde[0], z: verde[1] });
ok(s.claLeve(a).base === 1, 'fundou a base pelo mapa');
