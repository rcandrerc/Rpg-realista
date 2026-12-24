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
// o Armazém também se guarda (André 2026-12-23), mas aqui só confere que o pedido passa: o teste dele é cidade-armazem.mjs
// salvo e lido de novo, o guardado continua
const lido = lerCidade(JSON.parse(JSON.stringify(Cd)));
ok(lido.gd?.length === 1 && lido.gd[0].t === 'lenhador' && lido.gd[0].ac === 17, 'o guardado fica no save');
ok(lerCidade({ pr: [], gd: [{ t: 'armazem' }, { t: 'nada' }] }).gd?.length === 1, 'save com prédio que não existe nos guardados: some');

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
const antes = Cd.pr.map((p) => p.t).sort();
const era0 = B.nv;
avisos = [];
s.cla('A', { acao: 'cidadeResetar' });
ok(Cd.pr.length === 0, 'a cidade ficou sem prédio nenhum (o Armazém e a forja também saem)');
ok(!Cd.chao && !Cd.pin, 'as ruas pintadas saíram');
ok(JSON.stringify(Cd.gd.map((g) => g.t).sort()) === JSON.stringify(antes), `tudo foi para os guardados (${antes.join(', ')})`);
const go = Cd.gd.find((g) => g.obra > 0);
ok(go && JSON.stringify(go.f) === JSON.stringify(faltaObra), 'a obra guardada lembra o material que já foi entregue');
ok(B.nv === era0, 'a Era da cidade não muda');
ok(avisos.some((t) => /resetada/.test(t)), 'avisa: ' + avisos.at(-1));
const rs1 = Cd.rs;
avisos = []; s.cla('A', { acao: 'cidadeResetar' });
ok(Cd.rs === rs1 && avisos.some((t) => /só daqui a/.test(t)), 'resetar de novo logo: espera de 10 min (' + avisos.at(-1) + ')');
Cd.rs = 0; // o teste segue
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

// ---------- a cidade do André arrumada uma vez (CONTA_TESTE.arrumarCidade, André 2026-12-21: "os prédios que eu tenho que
// coletar coisas, colocar um do lado do outro... o totem também de teleporte ficasse próximo do armazém... o resto você
// ornamenta") ----------
{
  const { CONTA_TESTE } = await import('../../shared/dados.js');
  const { retPredio } = await import('../../shared/cidade.js');
  const s2 = new Simulacao(MAPA_CLAREIRA);
  const pc2 = acharLugarBase(300, 300, 'chama', Object.values(s2.basesCla));
  const t = s2.adicionarJogador('T', 'Teste', undefined, { conta: 7, testador: true });
  t.criando = false; t.ciente = true; t.prog.ouro = 90000; t.prog.nivel = 60;
  s2.cla('T', { acao: 'fundar', nome: 'Arrumadas' }); t.x = pc2.x; t.z = pc2.z; s2.cla('T', { acao: 'base' });
  const B2 = s2.baseDe(t), C2 = s2.cidadeDe(B2); B2.nv = 5; delete C2.gov; s2.refazerBases(); s2.garantirArmazem(B2);
  const r2 = raioCidade(B2);
  const lista = ['lenhador', 'pedreira', 'pescador', 'celeiro', 'fazenda', 'poco', 'praca', 'taverna', 'ferraria', 'venda', 'estabulo', 'capela', 'totem', 'casa', 'casa', 'casa', 'casa_pedra', 'casa_pedra', 'casa', 'casa', 'casa', 'casa_grande', 'casa_grande_pedra', 'lenhador'];
  let semente = 7; const sorte = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
  for (const tp of lista) for (let k = 0; k < 4000; k++) { const lx = Math.round((sorte() * 2 - 1) * r2), lz = Math.round((sorte() * 2 - 1) * r2); if (!motivoPredio(B2, tp, lx, lz, k & 3)) { s2.porPredio(B2, { t: tp, x: B2.x + lx, z: B2.z + lz, r: k & 3 }, () => {}); break; } }
  C2.pr.forEach((p) => { delete p.obra; delete p.f; });
  C2.pr.find((p) => p.t === 'lenhador').ac = 20; // o farm guardado no lenhador que farma
  const tipos = C2.pr.map((p) => p.t).sort(), bau2 = JSON.stringify(s2.bauDaCidade(B2)?.itens || []);
  ok(tipos.length >= 22, `cidade bagunçada com ${tipos.length} prédios`);
  let av2 = [];
  s2.evento = ((ev0) => (ev) => { if (ev.t === 'aviso' && ev.para === 'T') av2.push(ev.texto); return ev0.call(s2, ev); })(s2.evento);
  const t0 = Date.now();
  s2.passoCidades();
  ok(C2.arr === CONTA_TESTE.arrumarCidade, `arrumou com o André no jogo (${Date.now() - t0} ms)`);
  ok(JSON.stringify([...C2.pr.map((p) => p.t), ...(C2.gd || []).map((g) => g.t)].sort()) === JSON.stringify(tipos), 'os mesmos prédios: nada criado, nada sumiu');
  ok(!C2.gd, 'todos couberam na cidade');
  ok(JSON.stringify(s2.bauDaCidade(B2)?.itens || []) === bau2 && C2.pr.every((p) => !(p.obra > 0)), 'nada gasto, nenhum prédio virou obra');
  ok(C2.pr.find((p) => p.t === 'lenhador').ac === 20, 'o lenhador que farma segue com o farm guardado nele');
  ok(C2.pr.every((p, i) => !motivoPredio(B2, p.t, p.lx, p.lz, p.r, i, false, true)), 'nenhum prédio em cima de outro, fora da terra ou em lugar proibido');
  const centro = (p) => { const R = retPredio(0, 0, p); return [(R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2]; };
  const dist = (p, q) => Math.hypot(centro(p)[0] - centro(q)[0], centro(p)[1] - centro(q)[1]);
  const arm2 = C2.pr.find((p) => p.t === 'armazem'), tot = C2.pr.find((p) => p.t === 'totem');
  ok(dist(arm2, tot) <= 16, `o Totem do lado do Armazém (${dist(arm2, tot).toFixed(1)} m)`);
  // 28 m: na terra de 45 m (era 60 até 2026-12-24) a coleta se espalha um pouco mais em volta do pátio
  for (const tp of Object.keys(CIDADE.predios).filter((k) => CIDADE.predios[k].farm)) {
    const p = C2.pr.find((o) => o.t === tp);
    ok(p && dist(p, tot) <= 28, `${CIDADE.predios[tp].nome} (o que farma) no pátio do Totem e do Armazém (${p ? dist(p, tot).toFixed(1) : '-'} m)`);
  }
  const pr2 = C2.pr.find((p) => p.t === 'praca');
  ok(Math.abs(pr2.lx) <= 3 && pr2.lz > 12, 'a Praça no fim da avenida, na frente da Casa do Governador');
  ok((C2.chao || []).some(([i, k, c]) => c === 2 && i === 0 && k * 2 > 12 && k * 2 < pr2.lz), 'a avenida de pedra da porta até a Praça');
  ok((C2.chao || []).some(([, , c]) => c === 1), 'caminhos de terra até as portas');
  ok(av2.some((x) => /cidade foi arrumada/.test(x)), 'avisa o André: ' + av2.find((x) => /arrumada/.test(x)));
  // uma vez só
  const antes2 = JSON.stringify(C2.pr);
  s2.passoCidades();
  ok(JSON.stringify(C2.pr) === antes2, 'não arruma de novo (marca no save)');
  ok(lerCidade(JSON.parse(JSON.stringify(C2))).arr === CONTA_TESTE.arrumarCidade, 'a marca fica no save');
  // outra conta: nunca
  const s3 = new Simulacao(MAPA_CLAREIRA), u = s3.adicionarJogador('U', 'Outro', undefined, { conta: 8 });
  u.criando = false; u.ciente = true; u.prog.ouro = 90000; u.prog.nivel = 60;
  s3.cla('U', { acao: 'fundar', nome: 'Outros' }); const pc3 = acharLugarBase(300, 300, 'chama', Object.values(s3.basesCla)); u.x = pc3.x; u.z = pc3.z; s3.cla('U', { acao: 'base' });
  const B3 = s3.baseDe(u); delete s3.cidadeDe(B3).gov; s3.passoCidades();
  ok(!B3.cidade.arr, 'a cidade de outra conta não é mexida');
}

// ---------- as praças a mais da cidade do André (CONTA_TESTE.limparPracas, 23/12) ----------
{
  const { CONTA_TESTE } = await import('../../shared/index.js');
  const C9 = s.cidadeDe(B); delete C9.pc;
  for (let q = 0; q < 4; q++) C9.pr.push({ t: 'praca', lx: 30 + q, lz: 30, r: 0 });
  a.testador = true; B.dono = a.conta;
  ok(s.limparPracasUmaVez(B) && C9.pr.filter((p) => p.t === 'praca').length === 1, 'sobra uma praça só');
  const dev = C9.dev?.pedra || 0; ok(dev === 3 * CIDADE.predios.praca.custo.pedra, `o material das 3 voltou (${dev} pedra)`);
  ok(!s.limparPracasUmaVez(B), 'só uma vez');
}
