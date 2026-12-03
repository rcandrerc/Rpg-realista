// Reserva de vaga (André 2026-12-02): vários recrutas enchendo o carrinho do palete/chão; ninguém pega pack sem vaga
// livre (vagas = capacidade - no carrinho - nas costas/reservados dos outros), então ninguém fica com pack nas costas.
// Uso: node ferramentas/testes/pack-vaga.mjs
import { Simulacao, MAPA_CLAREIRA } from '../../shared/index.js';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
const s = new Simulacao(MAPA_CLAREIRA), j = s.adicionarJogador('andre', 'André', 'ruiva', { conta: 7 });
for (const x of s.amigosIa) x.amigaEntrar?.('andre', true); s.passo(0.05);
const ids = ['dario', 'kira', 'rufo', 'lis'], bots = ids.map((id) => s.amigosIa.find((x) => x.AMIGA.id === id));
const pedrao = MAPA_CLAREIRA.npcs.find((n) => n.id === 'm_pedra'), joca = MAPA_CLAREIRA.npcs.find((n) => n.id === 'm_lenha');
const cx = -40 + 6, cz = -30 + 2; // o lugar de antes do Pedrão, no chão plano da Clareira (2026-12-03 ele foi para o Juncal)
Object.assign(j, { x: cx + 2, z: cz, y: 0, criando: false, morto: false });
bots.forEach((b, i) => { b.amiga.amigosDe = { [j.conta]: 1 }; Object.assign(b.amiga, { x: cx + 3 + i, z: cz + 1 }); ok(b.entrarTimeAmiga(b.amiga, j), ids[i] + ' no time'); });
j.prog.carrinho = { lv: 2, comb: 50, vida: 2500, quebrado: false, packs: [], chao: { x: cx, z: cz, ry: 0 } };
for (let i = 0; i < 8; i++) s.packNoChao({ k: 'lenha', ox: Math.round(joca.x), oz: Math.round(joca.z), mo: 'm_lenha', ra: 'chama' }, cx + 9, cz + i * 0.8);
s.ordemPackTime('andre', { de: 'palete', pra: 'carrinho', para: '*' });
let maxCostas = 0;
for (let i = 0; i < 20 * 120; i++) { s.passo(0.05); const v = j.prog.carrinho; if (v.packs.length >= 8) break; }
for (let i = 0; i < 20 * 20; i++) s.passo(0.05);
const cap = j.prog.carrinho.packs.length;
ok(cap >= 2 && cap <= 8 && s.packsChao.length === 8 - cap, `carrinho ${cap}, sobrou no chão ${s.packsChao.length} (nada se perdeu)`);
ok(bots.every((b) => !b.amiga.prog.pack), 'nenhum recruta ficou com pack nas costas');
ok(bots.every((b) => !b.amiga.ia.packOrdem), 'todos pararam sozinhos');
