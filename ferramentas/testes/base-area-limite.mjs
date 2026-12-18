// Limite de peças do lote e da área da base (André 2026-11-30, fase 4).
// Uso: node ferramentas/testes/base-area-limite.mjs
import './_base-antiga.mjs';
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA);
const ev = () => { const e = s.eventos; s.eventos = []; return e; };
const avisos = () => ev().filter((e) => e.t === 'aviso').map((e) => e.texto).join(' | ');
const pc = acharLugarBase(-6, 1, 'chama', []);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.prog.cla.nv = 3; a.prog.cla.cofre = 99999;
s.cla('A', { acao: 'base' }); ev();
import { maxPecasTerreno, PECAS_AREA_BASE } from '../../shared/dados.js';
const B = s.baseDe(a), L = s.loteDe(a), A = s.areaBase(L);
const max = maxPecasTerreno(L.def.x1 - L.def.x0, L.def.z1 - L.def.z0);
ok(max === 60, 'o lote 10x10 aceita 60 peças: ' + max);
const noLote = (o) => o.x >= L.def.x0 && o.x <= L.def.x1 && o.z >= L.def.z0 && o.z <= L.def.z1;
// enche o lote até o limite (peças de mentira dentro do quadrado)
L.pecas = []; for (let i = 0; i < max; i++) L.pecas.push({ id: 'f' + i, k: 'cerca', x: L.def.x0 + 0.5 + (i % 9), z: L.def.z0 + 0.5 + Math.floor(i / 9) * 1.4, r: 0, lote: L.def.id }); L.prox = 999;
a.prog.mochila.fill(null); a.prog.mochila[0] = { k: 'obra_cerca', n: 20 };
a.x = (L.def.x0 + L.def.x1) / 2; a.z = (L.def.z0 + L.def.z1) / 2;
s.construir('A', { k: 'cerca', x: L.def.x0 + 5, z: L.def.z0 + 9.8, r: 0 });
ok(/Limite de 60/.test(avisos()), 'lote cheio: não põe mais dentro do lote');
// na área da base (fora do quadrado) ainda pode, o orçamento é à parte
const fora = { x: B.x - 6, z: B.z + 6 }; // livre na frente do salão (o canto de trás é da forja do clã)
ok(!noLote(fora), 'o ponto de teste está fora do quadrado do lote');
const antes = L.pecas.length; s.construir('A', { k: 'cerca', x: fora.x, z: fora.z, r: 0 }); const msg = avisos();
ok(L.pecas.length === antes + 1, 'lote cheio, mas a área da base ainda aceita peça: ' + msg);
// área cheia: bloqueia
for (let i = 0; i < PECAS_AREA_BASE; i++) L.pecas.push({ id: 'a' + i, k: 'cerca', x: fora.x + 0.01 * i, z: fora.z, r: 0, lote: L.def.id });
const n2 = L.pecas.length; s.construir('A', { k: 'cerca', x: fora.x + 1.5, z: fora.z, r: 0 });
ok(L.pecas.length === n2 && /Limite de 80 peças na área/.test(avisos()), 'área cheia: bloqueia com a mensagem certa');
