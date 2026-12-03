// Fundar clã só a partir do Nv 5 do herói (André 2026-12-03: "pode criar o clã nível 5"). Uso: node ferramentas/testes/cla-fundar-nv5.mjs
import { Simulacao, MAPA_CLAREIRA, CLA } from '../../shared/index.js';
const ok = (v, m) => { if (!v) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
ok(CLA.fundarNv === 5, 'regra: Nv 5');
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 }); a.criando = false; a.ciente = true;
const avisos = () => { const l = s.eventos.filter((e) => e.para === 'A' && e.t === 'aviso').map((e) => e.texto); s.eventos = []; return l; };
s.cla('A', { acao: 'fundar', nome: 'Brasil' });
ok(!a.prog.cla && avisos().some((t) => t.includes('Nv 5')), 'Nv 1: não funda e avisa o nível');
a.prog.nivel = 5;
s.cla('A', { acao: 'fundar', nome: 'Brasil' });
ok(a.prog.cla?.n === 'Brasil', 'Nv 5: funda');
process.exit(process.exitCode || 0);
