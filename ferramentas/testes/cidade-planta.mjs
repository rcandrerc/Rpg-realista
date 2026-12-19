// A planta da cidade (André 2026-12-19: "eu faço todas as modificações, em vez de elas acontecerem em tempo real, elas
// pré-programam tudo... Quando eu apertar o botão salvar... todas as mudanças são carregadas"): o app junta pôr, mover,
// derrubar e pintar rua e manda uma mensagem só (acao cidadeLote); o servidor aplica tudo na ordem, derruba por último
// (do índice maior para o menor) e manda o desenho da cidade UMA vez. Sem rede.
// Uso: node ferramentas/testes/cidade-planta.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio, raioCidade } from '../../shared/cidade.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };

const s = new Simulacao(MAPA_CLAREIRA);
const pc = acharLugarBase(-6, 1, 'chama', Object.values(s.basesCla));
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40; a.prog.vigor = 999;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), Cd = s.cidadeDe(B);
delete Cd.gov; Cd.mor = 6; s.refazerBases(); // a Casa do Governador já pronta
s.garantirArmazem = () => false; s.obraBotCidade = () => false;
for (const k of ['madeira', 'pedra']) Cd.arm[k] = 500;
const raio = raioCidade(B);
const livres = [];
for (let d = 10; d <= raio && livres.length < 6; d += 2) for (let g = 0; g < 24 && livres.length < 6; g++) {
  const lx = Math.round(Math.cos(g / 24 * 6.283) * d), lz = Math.round(Math.sin(g / 24 * 6.283) * d);
  if (!motivoPredio(B, 'casa', lx, lz) && livres.every(([x, z]) => Math.hypot(x - lx, z - lz) > 9)) livres.push([lx, lz]);
}
ok(livres.length >= 4, `achou ${livres.length} lugares livres`);
// duas casas soltas primeiro (para derrubar e mover depois)
for (const [lx, lz] of livres.slice(0, 2)) s.porPredio(B, { t: 'casa', x: B.x + lx, z: B.z + lz, r: 0 }, () => {});
Cd.pr.forEach((p) => { p.obra = 0; delete p.f; });
const n0 = Cd.pr.length, i0 = Cd.pr.findIndex((p) => p.t === 'casa'), i1 = Cd.pr.findLastIndex((p) => p.t === 'casa');
let avisos = [], desenhos = 0;
s.evento = ((ev0) => (ev) => { if (ev.t === 'aviso' && ev.para === 'A') avisos.push(ev.texto); return ev0.call(s, ev); })(s.evento);
const ab0 = s.avisarBases; s.avisarBases = function () { desenhos++; return ab0.call(this); };
const [m1, m2] = [livres[2], livres[3]];
s.cla('A', { acao: 'cidadeLote', l: [
  { acao: 'cidadeTirar', i: i0 },
  { acao: 'cidadePor', t: 'casa', x: B.x + m1[0], z: B.z + m1[1], r: 1 },
  { acao: 'cidadeMover', i: i1, x: B.x + m2[0], z: B.z + m2[1], r: 0 },
  { acao: 'cidadeChao', t: 1, c: [[3, 3], [3, 4], [4, 4]] },
  { acao: 'cidadePor', t: 'casa', x: B.x + raio + 30, z: B.z, r: 0 }, // fora da terra: falha sem parar o resto
  { acao: 'roubar' }, // ação que não é da planta: some
] });
ok(desenhos === 1, `o desenho da cidade foi mandado uma vez só (${desenhos})`);
ok(Cd.pr.length === n0 - 1 + 1, `derrubou uma e pôs outra (${n0} -> ${Cd.pr.length})`);
ok(Cd.pr.some((p) => p.t === 'casa' && p.lx === m1[0] && p.lz === m1[1]), 'a casa nova está no lugar marcado');
ok(Cd.pr.some((p) => p.t === 'casa' && (p.lx === m2[0] && p.lz === m2[1] || p.mv)), 'a casa movida foi para o lugar novo (ou está mudando)');
ok(!Cd.pr.some((p) => p.lx === livres[0][0] && p.lz === livres[0][1]), 'a casa derrubada saiu');
ok((Cd.chao || []).length >= 3, 'a rua foi pintada');
const fim = avisos.find((t) => /^Cidade salva/.test(t)) || '';
ok(/4 de 5/.test(fim) && /Fora da terra/.test(fim), 'o aviso do fim conta o que deu e diz o que não deu: ' + fim);
ok(s.avisarBases !== undefined && !Object.prototype.hasOwnProperty.call(s, 'refazerBases') && !Object.prototype.hasOwnProperty.call(s, 'refazerSolidosLotes'), 'as funções de desenho voltaram ao normal');
// longe da cidade: nada
const x0 = a.x; a.x = B.x + 500; avisos = [];
s.cla('A', { acao: 'cidadeLote', l: [{ acao: 'cidadePor', t: 'casa', x: B.x + m1[0], z: B.z + m1[1] + 12, r: 0 }] });
ok(avisos.some((t) => /Vá até a cidade/.test(t)), 'longe da cidade: pede para ir até lá');
a.x = x0;
