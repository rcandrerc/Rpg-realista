// Barquinho desmonta no meio da água (André 2026-12-26): volta para a mochila e o herói fica nadando ali.
// Na margem, continua descendo em terra firme.
// Uso: node ferramentas/testes/barquinho-desmonta-agua.mjs
import { Simulacao, MAPA_CLAREIRA, AGUA } from '../../shared/index.js';
import { fundoAgua } from '../../shared/transporte.js';
import { noLago, LAGOS } from '../../shared/relevo.js';
import { contar } from '../../shared/progresso.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
s.passo(0.05);
const ev = [], orig = s.evento.bind(s); s.evento = (e) => { ev.push(e); orig(e); };
const L = LAGOS.find((l) => l.fundo > 4);
j.criando = false; j.x = L.x; j.z = L.z; j.veiculo = 'barquinho'; j.y = AGUA.nivel;
ok(fundoAgua(j.x, j.z) > AGUA.peito, 'no meio do lago, água funda, sem margem perto');
s.veiculo('andre', { acao: 'descer' });
ok(!j.veiculo && contar(j.prog.mochila, 'barquinho') === 1, 'desmontou e o barquinho voltou para a mochila');
ok(j.x === L.x && j.z === L.z, 'fica onde estava (não pula para a margem)');
ok(ev.some((e) => e.t === 'veiculo' && e.acao === 'desceu' && e.nado === 1), 'o app recebe o aviso de que caiu nadando');
s.passo(0.05);
ok(s.posicaoCliente('andre', { x: L.x + 0.05, y: AGUA.nivel - AGUA.peito, z: L.z, ry: 0, e: 1 }), 'o servidor aceita o nado dali');
ok(!!noLago(j.x, j.z), 'segue na água');
s.veiculo('andre', { acao: 'colocar', k: 'barquinho' });
ok(j.veiculo === 'barquinho', 'dá para montar de novo dali');
