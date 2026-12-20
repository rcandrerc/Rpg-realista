// O quadro da Era no painel da cidade (André 2026-12-19: "você vai ter lá os pré-requisitos para evoluir para cada era...
// o verdinho o que foi completo e vermelho o que ainda falta... quando ficar tudo verde, você tem que apertar um
// botãozinho"): requisitosEraCidade dá cada pedido [texto, feito], com as mesmas contas do faltaEraCidade, e vai no
// cidadeInfo (req). Sem rede.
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
C.mor = 3; C.ale = 30;
let R = s.requisitosEraCidade(B);
ok(R?.length === 1 && R[0][0] === `Moradores 3/${S.moradores}` && R[0][1] === 0, `Acampamento: só a população, em vermelho (${JSON.stringify(R)})`);
ok(!!s.faltaEraCidade(B) === R.some((o) => !o[1]), 'vermelho no quadro = o que falta no aviso');
// Satisfação (André 2026-12-19): sem dias seguidos nem alegria mínima; chegou no teto, pode evoluir na hora
C.mor = S.moradores; C.ale = 10;
R = s.requisitosEraCidade(B);
ok(R.every((o) => o[1] === 1), `tudo verde com a população no teto (${JSON.stringify(R)})`);
ok(!s.faltaEraCidade(B), 'e nada falta no aviso');
ok(!R.some((o) => /dias|Alegria/.test(o[0])), 'sem dias seguidos e sem alegria no quadro');
// Aldeia: comida, Ferraria e Vendinha, fora da zona segura
B.nv = 2; a.prog.cla.nv = 2;
R = s.requisitosEraCidade(B);
const txt = R.map((o) => o[0]).join(' | ');
ok(/tipos de comida/.test(txt) && /Ferraria pronta/.test(txt) && /Vendinha pronta/.test(txt) && /zona segura/.test(txt), `Aldeia pede comida, Ferraria, Vendinha e sair da zona segura (${txt})`);
ok(Array.isArray(s.cidadeInfo(B).req), 'o painel recebe o quadro (cidadeInfo.req)');
B.nv = 5; a.prog.cla.nv = 5;
ok(s.requisitosEraCidade(B) === null, 'Capital: sem quadro');
