// Barquinho não se invoca em cima do cais/deck (André 2026-12-03): o herói ficava dentro dele sobre o tablado.
// Do cais: aviso e nada muda (barquinho segue na mochila). Da margem/água: continua funcionando.
// Uso: node ferramentas/testes/barquinho-no-cais.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { fundoAgua } from '../../shared/transporte.js';
import { contar } from '../../shared/progresso.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
s.passo(0.05);
const ev = [], orig = s.evento.bind(s); s.evento = (e) => { ev.push(e); orig(e); };
const C = MAPA_CLAREIRA.cais.find((c) => c.id === 'cais_porto_vael'), dx = Math.sin(C.ry), dz = Math.cos(C.ry);
j.prog.mochila[0] = { k: 'barquinho', n: 1 };
// na ponta do cais
j.x = C.x + dx * (C.d / 2 - 1); j.z = C.z + dz * (C.d / 2 - 1); j.veiculo = null;
ok(!!s.caisEm(j.x, j.z, 0.3) && fundoAgua(j.x, j.z) > 0.3, 'jogador na ponta do cais, sobre a água');
s.veiculo('andre', { acao: 'colocar', k: 'barquinho' });
ok(!j.veiculo && contar(j.prog.mochila, 'barquinho') === 1, 'no cais: não entra no barquinho e ele segue na mochila');
ok(ev.some((e) => e.t === 'aviso' && /cais/i.test(e.texto)), 'avisa para descer do cais');
// fora do cais, na água funda ao lado: funciona
j.x = C.x + dx * (C.d / 2 + 8); j.z = C.z + dz * (C.d / 2 + 8);
if (!s.caisEm(j.x, j.z, 0.3) && fundoAgua(j.x, j.z) >= 1) { s.veiculo('andre', { acao: 'colocar', k: 'barquinho' }); ok(j.veiculo === 'barquinho', 'da água, fora do cais: entra no barquinho'); }
else console.log('(sem água funda no ponto de teste: parte 2 pulada)');
