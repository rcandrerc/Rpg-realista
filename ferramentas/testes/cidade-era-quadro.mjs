// O quadro da Era no painel da cidade (André 2026-12-19: "você vai ter lá os pré-requisitos para evoluir para cada era...
// o verdinho o que foi completo e vermelho o que ainda falta... quando ficar tudo verde, você tem que apertar um
// botãozinho"): requisitosEraCidade dá cada pedido [texto, feito], com as mesmas contas do faltaEraCidade, e vai no
// cidadeInfo (req). Desde 2026-12-20 (André: "a aldeia tem que ter não sei quantas casas... para passar do nível 3 para o 4
// tem que ter um celeiro"): só prédios prontos, nada de população. Sem rede.
// Uso: node ferramentas/testes/cidade-era-quadro.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import './_tudo-aberto.mjs';
const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); return !!c; };
const s = new Simulacao(MAPA_CLAREIRA);
const a = s.adicionarJogador('A', 'Ana', undefined, { conta: 1 });
a.criando = false; a.ciente = true; a.prog.ouro = 90000; a.prog.nivel = 40;
s.cla('A', { acao: 'fundar', nome: 'Ruivas' });
const pc = acharLugarBase(-6, 1, 'chama', []);
a.x = pc.x; a.z = pc.z;
s.cla('A', { acao: 'base' });
const B = s.baseDe(a), C = B.cidade;
delete C.gov;
const S = CIDADE.eras[1].subir;
let R = s.requisitosEraCidade(B);
ok(R.length === 1 + S.predios.length && R[0][0] === `Casas 0/${S.casas}` && R.every((o) => o[1] === 0), `Acampamento: casas e prédios, tudo vermelho (${JSON.stringify(R)})`);
ok(!!s.faltaEraCidade(B) === R.some((o) => !o[1]), 'vermelho no quadro = o que falta no aviso');
// em obra não conta; pronto conta
const por = (t, i, obra) => C.pr.push({ t, lx: -40 + i * 9, lz: 40, r: 0, ...(obra ? { obra: 2 } : {}) });
S.predios.forEach((t, i) => por(t, i, true));
for (let i = 0; i < S.casas; i++) por(i ? 'casa_pedra' : 'casa', 5 + i, false);
R = s.requisitosEraCidade(B);
ok(R[0][1] === 1 && R.slice(1).every((o) => o[1] === 0), `casas prontas (de madeira ou pedra) contam; prédio em obra não (${JSON.stringify(R)})`);
for (const p of C.pr) delete p.obra;
R = s.requisitosEraCidade(B);
ok(R.every((o) => o[1] === 1) && !s.faltaEraCidade(B), `tudo pronto: tudo verde e nada falta (${JSON.stringify(R)})`);
ok(!R.some((o) => /Moradores|comida|Satisfa/i.test(o[0])), 'sem população, comida nem Satisfação no quadro');
// ícones com tem/precisa (André 2026-12-24): [texto, feito, ícone, tem, precisa]; o app mostra cid_<ícone> com "tem/precisa"
ok(R[0][2] === 'casa' && R[0][3] >= S.casas && R[0][4] === S.casas && R.slice(1).every((o) => o[2] && CIDADE.predios[o[2]] && o[3] >= 1 && o[4] === 1), `cada pedido leva o ícone e a conta (${JSON.stringify(R)})`);
{ const g = (await import('node:fs')).readFileSync(new URL('../../godot-prototipo/menu.gd', import.meta.url), 'utf8');
  ok(/icone_tex\("cid_" \+ str\(r\[2\]\)\)/.test(g) && /int\(r\[3\]\), int\(r\[4\]\), true\)/.test(g), 'app: o quadro da Era desenha o ícone do prédio com tem/precisa'); }
// a Vila pede o Celeiro (André 2026-12-20: "do nível 3 para o 4 tem que ter um celeiro")
B.nv = 3; a.prog.cla.nv = 3;
R = s.requisitosEraCidade(B);
const txt = R.map((o) => o[0]).join(' | ');
ok(/Celeiro/.test(txt) && /zona segura/.test(txt), `Vila pede o Celeiro e sair da zona segura (${txt})`);
ok(/zona segura/.test(s.faltaEraCidade(B)), 'na zona segura o aviso fala da zona');
ok(Array.isArray(s.cidadeInfo(B).req), 'o painel recebe o quadro (cidadeInfo.req)');
// a subida do clã para (subirCla) enquanto falta prédio
B.nv = 1; a.prog.cla.nv = 1; C.pr = C.pr.filter((p) => p.t !== 'pedreira');
const r = s.subirCla({ nv: 1, nvLider: 99, raca: 'chama', ouro: 1e9, fontes: [], base: B });
ok(/pedreira/i.test(r.falta || ''), `subir o clã pede a Pedreira (${r.falta})`);
B.nv = 5; a.prog.cla.nv = 5;
ok(s.requisitosEraCidade(B) === null, 'Capital: sem quadro');
