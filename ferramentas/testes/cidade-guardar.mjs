// Guardar prédio e resetar a cidade (André 2026-12-21: "eu quero poder tirar, guardar... e um botão para resetar... tudo que
// está na minha cidade vai para o meu inventário... não perco nada"). O prédio guardado sai inteiro (obra, material entregue,
// item do farm, farm guardado nele) e fica no martelo, aba Cidade (C.gd); pôr um desse tipo volta o guardado, sem custo.
// O Armazém (com o Baú do Clã) não se guarda. Sem rede. Uso: node ferramentas/testes/cidade-guardar.mjs
import { Simulacao, MAPA_CLAREIRA, CIDADE } from '../../shared/index.js';
import { acharLugarBase } from '../../shared/base.js';
import { motivoPredio, raioCidade, lerCidade, requisitosEra } from '../../shared/cidade.js';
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
delete Cd.gov; s.refazerBases();
s.garantirArmazem(B); s.obraBotCidade = () => false;
const raio = raioCidade(B);
const livres = [];
for (let d = 10; d <= raio && livres.length < 8; d += 2) for (let g = 0; g < 24 && livres.length < 8; g++) {
  const lx = Math.round(Math.cos(g / 24 * 6.283) * d), lz = Math.round(Math.sin(g / 24 * 6.283) * d);
  if (!motivoPredio(B, 'lenhador', lx, lz) && livres.every(([x, z]) => Math.hypot(x - lx, z - lz) > 12)) livres.push([lx, lz]);
}
ok(livres.length >= 6, `achou ${livres.length} lugares livres`);
let avisos = [];
s.evento = ((ev0) => (ev) => { if (ev.t === 'aviso' && ev.para === 'A') avisos.push(ev.texto); return ev0.call(s, ev); })(s.evento);
const por = (t, [lx, lz], r = 0) => s.porPredio(B, { t, x: B.x + lx, z: B.z + lz, r }, () => {});
// um lenhador pronto com farm guardado, uma casa pronta e uma casa em obra com parte do material entregue
por('lenhador', livres[0]); por('casa', livres[1]); por('casa', livres[2]);
const [len, casa, obra] = Cd.pr.slice(-3);
Object.assign(len, { obra: 0, ac: 17 }); delete len.obra; delete len.f;
delete casa.obra; delete casa.f;
const faltaAntes = { ...obra.f }, k0 = Object.keys(faltaAntes)[0]; obra.f[k0] = Math.max(1, obra.f[k0] - 3); const faltaObra = { ...obra.f };
const n0 = Cd.pr.length, iArm = Cd.pr.findIndex((p) => p.t === 'armazem');
ok(iArm >= 0, 'a cidade tem o Armazém');

// ---------- guardar um ----------
avisos = [];
s.cla('A', { acao: 'cidadeGuardar', i: Cd.pr.indexOf(len) });
ok(Cd.pr.length === n0 - 1 && !Cd.pr.includes(len), 'o lenhador saiu da cidade');
ok(Cd.gd?.length === 1 && Cd.gd[0].t === 'lenhador' && Cd.gd[0].ac === 17 && !('lx' in Cd.gd[0]), 'ficou guardado, com o farm de dentro e sem o lugar');
ok(avisos.some((t) => /guardado/.test(t)), 'avisa que guardou: ' + avisos.at(-1));
ok(s.cidadeDesenho(B).gd?.lenhador === 1, 'o app recebe os guardados por tipo (cid.gd)');
// o Armazém não se guarda
avisos = [];
s.cla('A', { acao: 'cidadeGuardar', i: iArm });
ok(Cd.pr.some((p) => p.t === 'armazem') && avisos.some((t) => /não se guarda/.test(t)), 'o Armazém não se guarda');
// salvo e lido de novo, o guardado continua
const lido = lerCidade(JSON.parse(JSON.stringify(Cd)));
ok(lido.gd?.length === 1 && lido.gd[0].t === 'lenhador' && lido.gd[0].ac === 17, 'o guardado fica no save');
ok(!lerCidade({ pr: [], gd: [{ t: 'armazem' }, { t: 'nada' }] }).gd, 'save com Armazém ou prédio que não existe nos guardados: some');

// ---------- pôr de novo: volta o guardado, sem custo ----------
const bau = s.bauDaCidade(B), itens = JSON.stringify(bau?.itens || []), mochila = JSON.stringify(a.prog.mochila);
avisos = [];
s.cla('A', { acao: 'cidadePor', t: 'lenhador', x: B.x + livres[3][0], z: B.z + livres[3][1], r: 1 });
const volta = Cd.pr.at(-1);
ok(volta.t === 'lenhador' && volta.lx === livres[3][0] && volta.r === 1 && !(volta.obra > 0) && volta.ac === 17, 'o lenhador voltou pronto, no lugar novo, com o farm');
ok(!Cd.gd, 'nada mais guardado');
ok(JSON.stringify(bau?.itens || []) === itens && JSON.stringify(a.prog.mochila) === mochila, 'não gastou material');
ok(avisos.some((t) => /voltou/.test(t)), 'avisa que voltou: ' + avisos.at(-1));

// ---------- resetar ----------
const antes = Cd.pr.filter((p) => !CIDADE.predios[p.t].fixo).map((p) => p.t).sort();
const era0 = B.nv;
avisos = [];
s.cla('A', { acao: 'cidadeResetar' });
ok(Cd.pr.length === 1 && Cd.pr[0].t === 'armazem', 'só o Armazém ficou na cidade');
ok(JSON.stringify(Cd.gd.map((g) => g.t).sort()) === JSON.stringify(antes), `tudo foi para os guardados (${antes.join(', ')})`);
const go = Cd.gd.find((g) => g.obra > 0);
ok(go && JSON.stringify(go.f) === JSON.stringify(faltaObra), 'a obra guardada lembra o material que já foi entregue');
ok(B.nv === era0, 'a Era da cidade não muda');
ok(avisos.some((t) => /resetada/.test(t)), 'avisa: ' + avisos.at(-1));
ok((requisitosEra(B) || []).every((q) => !/^Casas/.test(q[0]) || q[1] === 0), 'guardado não conta para a próxima Era (só o que está na cidade)');
// a obra volta como obra, esperando só o que faltava
s.cla('A', { acao: 'cidadePor', t: 'casa', x: B.x + livres[4][0], z: B.z + livres[4][1], r: 0 });
s.cla('A', { acao: 'cidadePor', t: 'casa', x: B.x + livres[5][0], z: B.z + livres[5][1], r: 0 });
const casas = Cd.pr.filter((p) => p.t === 'casa');
ok(casas.length === 2 && casas.some((p) => p.obra > 0 && JSON.stringify(p.f) === JSON.stringify(faltaObra)) && casas.some((p) => !(p.obra > 0)), 'as duas casas voltaram: a pronta pronta e a obra com o que faltava');
// sem guardado do tipo, pôr é obra nova como sempre
const nGd = Cd.gd.length;
s.cla('A', { acao: 'cidadePor', t: 'casa', x: B.x + livres[1][0], z: B.z + livres[1][1], r: 0 });
ok(Cd.pr.at(-1).t === 'casa' && Cd.pr.at(-1).obra > 0 && Cd.gd.length === nGd, 'sem casa guardada: casa nova vira obra');

// ---------- na planta (Salvar): guardar e pôr o mesmo tipo de uma vez volta o guardado ----------
const lv = Cd.gd.find((g) => g.t === 'lenhador'); if (lv) s.porPredio(B, { t: 'lenhador', x: B.x + livres[0][0], z: B.z + livres[0][1], r: 0 }, () => {});
const iL = Cd.pr.findIndex((p) => p.t === 'lenhador'), iC = Cd.pr.findIndex((p) => p.t === 'casa' && !(p.obra > 0));
const nPr = Cd.pr.length;
avisos = [];
s.cla('A', { acao: 'cidadeLote', l: [
  { acao: 'cidadeTirar', i: iC },
  { acao: 'cidadePor', t: 'lenhador', x: B.x + livres[3][0], z: B.z + livres[3][1], r: 2 },
  { acao: 'cidadeGuardar', i: iL },
] });
const l2 = Cd.pr.filter((p) => p.t === 'lenhador');
ok(l2.length === 1 && l2[0].lx === livres[3][0] && l2[0].r === 2 && !(l2[0].obra > 0), 'o lenhador guardado na planta voltou no lugar novo, pronto');
ok(Cd.pr.length === nPr - 1, 'a casa derrubada saiu (índice certo mesmo com o guardar antes)');
ok(/3 mudanças/.test(avisos.find((t) => /^Cidade salva/.test(t)) || ''), 'as 3 mudanças deram certo');

// ---------- o limite de prédios conta os guardados ----------
s.guardarPredio(B, Cd.pr.findIndex((p) => p.t === 'lenhador'));
const max0 = CIDADE.predioMax; CIDADE.predioMax = Cd.pr.length + Cd.gd.length;
ok(/prédios demais/.test(motivoPredio(B, 'poco', livres[1][0], livres[1][1])), 'cheio contando os guardados: prédio novo não entra');
ok(!/prédios demais/.test(motivoPredio(B, Cd.gd[0].t, livres[1][0], livres[1][1], 0, -1, false, true)), 'o guardado volta mesmo com a cidade cheia');
CIDADE.predioMax = max0;
// longe da cidade: nada
a.x = B.x + 500; avisos = [];
s.cla('A', { acao: 'cidadeResetar' });
ok(avisos.some((t) => /Vá até a cidade/.test(t)), 'longe da cidade: não reseta');
