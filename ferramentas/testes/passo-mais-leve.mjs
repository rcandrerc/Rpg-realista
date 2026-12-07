// Passo do servidor mais leve, o mesmo jogo (ronda dos robôs de 07/12, carta branca de desempenho). A medida por parte
// (server/partes-passo.js) mostrou na Oracle o herói de cada jogador/bot como a parte mais cara do passo, e o envio logo
// atrás. Quatro contas ficaram mais baratas sem mudar o resultado; este teste confere cada uma contra a conta de antes:
//  1. teto das casas (shared/terreno.js teto): só as casas da célula de 8 m do ponto (gradeTeto), não as ~600.
//  2. qual peça está mais alta num ponto (rochaEm): só as peças da célula (gradeSolidos); empate de altura = a primeira
//     da lista, como antes (a parede de casa à frente pergunta isso 56 vezes).
//  3. alvo mais perto (shared/simulacao.js maisPerto): sem montar a lista de inimigosDe (a distância antes da regra).
//  4. envio (server/visao.js): o texto de cada corpo só sai quando um celular perto dele precisa (a mesma mensagem).
// Uso: node ferramentas/testes/passo-mais-leve.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, MUNDO_SEMPRE } from '../../shared/index.js';
import { dentroDosTuneis } from '../../shared/caverna.js';
import { Visao } from '../../server/visao.js';

const ok = (c, m) => { if (!c) { console.error('FALHOU', m); process.exitCode = 1; } else console.log('ok', m); };
let semente = 20261207;
const rnd = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// ---------- 1 e 2: teto e rochaEm contra a lista inteira (as contas de antes, iguais às do terreno.js até 07/12) ----------
const ACIMA = 0.5;
const tetoAntes = (T, x, z, y) => {
  let t = Infinity;
  const cv = dentroDosTuneis(x, z, y); if (cv) t = cv.y + cv.teto;
  for (const r of T.casas) if (r.base > y + ACIMA && r.base < t && T.alturaCasa(r, x, z) >= 0) t = r.base;
  for (const r of T.doJogador) if (r.base > y + ACIMA && r.base < t && T.alturaCasa(r, x, z) >= 0) t = r.base;
  return t;
};
const rochaAntes = (T, x, z, y) => { let melhor = null, h = 0.05; for (const r of T.solidos) { const a = T.alturaNa(r, x, z, y); if (a > h) { h = a; melhor = r; } } return melhor; };

const s = new Simulacao(MAPA_CLAREIRA);
const T = s.terreno;
// peças de casa de jogador de mentira (como pecasCasaSolidas e as bases): perto das casas da vila e no campo, giradas,
// suspensas (base > 0: teto) e algumas empilhadas na mesma altura (empate)
const peca = (x, z, ry, hw, hd, y1, base = 0, comR = true) => ({ casa: true, x, z, cos: Math.cos(ry), sen: Math.sin(ry), hw, hd, sobe: 0, y1, base, ...(comR ? { R: Math.hypot(hw, hd) } : {}) });
const pecas = [];
for (let k = 0; k < 160; k++) {
  const c = T.casas[k % T.casas.length], perto = k % 2 === 0;
  const x = perto ? c.x + (rnd() - 0.5) * 16 : (rnd() - 0.5) * 2400, z = perto ? c.z + (rnd() - 0.5) * 16 : (rnd() - 0.5) * 2400;
  pecas.push(peca(x, z, rnd() * 6.3, 0.3 + rnd() * 5, 0.3 + rnd() * 5, 0.2 + rnd() * 6, k % 5 === 0 ? 2 + rnd() * 3 : 0));
}
// empate: A e B iguais no mesmo lugar (vale A, a primeira); C sem R (fica em "sempre" na grade) depois de D com R (vale D);
// E sem R antes de F com R (vale E)
const A = peca(3000, 3000, 0.4, 2, 2, 3), B = peca(3000, 3000, 0.4, 2, 2, 3);
const D = peca(3100, 3000, 0.1, 1.5, 1.5, 2.5), C = peca(3100, 3000, 0.1, 1.5, 1.5, 2.5, 0, false);
const E = peca(3200, 3000, 0.2, 1.5, 1.5, 2.5, 0, false), F = peca(3200, 3000, 0.2, 1.5, 1.5, 2.5);
T.porCasasDosJogadores([...pecas, A, B, D, C, E, F]);
ok(T.rochaEm(3000, 3000, 10) === A && T.rochaEm(3100, 3000, 10) === D && T.rochaEm(3200, 3000, 10) === E, 'empate de altura: vale a primeira peça da lista, com ou sem R (como antes)');

const conferirTerreno = (rot) => {
  let n = 0, ruins = 0, tetos = 0, rochas = 0;
  const ver = (x, z, y) => {
    n++;
    const a = T.teto(x, z, y), b = tetoAntes(T, x, z, y), ra = T.rochaEm(x, z, y), rb = rochaAntes(T, x, z, y);
    if (!Object.is(a, b) || ra !== rb) { ruins++; if (ruins < 5) console.error(rot, 'diferente em', x, z, y, a, b, T.solidos.indexOf(ra), T.solidos.indexOf(rb)); }
    if (b < Infinity) tetos++;
    if (rb) rochas++;
  };
  const ys = [-30, -1, 0, 0.3, 0.6, 1.5, 3, 5, 8, 20];
  for (const r of T.solidos) {
    const R = Number.isFinite(r.R) ? r.R : 6;
    for (let k = 0; k < 6; k++) { const ang = rnd() * 6.3, d = R * (k < 2 ? 1 : 1.3 * rnd()); for (const y of ys) ver(r.x + Math.sin(ang) * d, r.z + Math.cos(ang) * d, y + (rnd() - 0.5) * 0.2); }
    for (const y of ys) ver(r.x, r.z, y);
  }
  for (let k = 0; k < 4000; k++) ver((rnd() - 0.5) * 3000, (rnd() - 0.5) * 3000, ys[k % ys.length]);
  return { n, ruins, tetos, rochas };
};
const t1 = conferirTerreno('lista 1');
ok(t1.ruins === 0 && t1.tetos > 1000 && t1.rochas > 10000, `teto e peça mais alta iguais aos de antes em ${t1.n} pontos (${t1.tetos} debaixo de teto, ${t1.rochas} em cima de peça)`);
// a lista das casas dos jogadores troca (construiu, demoliu): a grade é refeita
T.porCasasDosJogadores(pecas.slice(40));
const t2 = conferirTerreno('lista 2');
ok(t2.ruins === 0 && T.gradeTeto().sempre.length === 0, `casas dos jogadores trocadas: a grade é refeita e continua igual (${t2.n} pontos)`);
T.porCasasDosJogadores([]);

// ---------- 3: maisPerto contra o de antes (o primeiro de inimigosDe com a menor distância abaixo do máximo) ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pertoAntes = (c, max) => { let melhor = null, md = max; for (const o of s.inimigosDe(c)) { const d = dist(o, c); if (d < md) { md = d; melhor = o; } } return melhor; };
s.carregarClasNpc(null);
s.paineis.set(MUNDO_SEMPRE.id, ''); // como o server/index.js ligarMundoSempre, sem contas
for (const ctx of s.amigosIa) ctx.amigaEntrar(MUNDO_SEMPRE.id, false);
let nA = 0, ruinsA = 0, achou = 0;
const conferirAlvos = (rot) => {
  for (const c of [...s.jogadores.values(), ...s.inimigos]) for (const max of [3, 14, 22, 45, 5000]) {
    nA++; const a = s.maisPerto(c, max), b = pertoAntes(c, max);
    if (a !== b) { ruinsA++; if (ruinsA < 5) console.error(rot, c.id, max, a?.id, b?.id); }
    if (b) achou++;
  }
};
for (let i = 0; i < 600; i++) {
  s.passo(0.05);
  if (i % 100 !== 99) continue;
  conferirAlvos('normal');
  // os ramos raros: guerra (raças diferentes), bots em time, monstro na caverna, monstros colados nos jogadores, duelo e Arena PvP
  const J = [...s.jogadores.values()], antes = J.map((j) => ({ guerra: j.guerra, time: j.time, raca: j.raca, duelo: j.duelo, pvp: j.pvp, x: j.x, z: j.z }));
  J.forEach((j, k) => { j.guerra = k % 2 ? 1 : 0; if (j.bot && !j.time && k % 3 === 0) j.time = 'teste'; if (k % 4 === 0) j.raca = j.raca === 'geada' ? undefined : 'geada'; });
  const M = s.inimigos.slice(0, 60), antesM = M.map((e) => ({ x: e.x, z: e.z, sub: e.sub }));
  M.forEach((e, k) => { const j = J[k % J.length]; e.x = j.x + (k % 7) - 3; e.z = j.z + (k % 5) - 2; if (k % 9 === 0) e.sub = true; });
  if (J.length >= 6) {
    const [a, b, c, d, e, f] = J, Dl = { a: a.id, b: b.id, luta: true }, Ma = { fase: 'luta', ids: [c.id, d.id, e.id, f.id] };
    a.duelo = b.duelo = Dl; c.pvp = d.pvp = { M: Ma, time: 1 }; e.pvp = f.pvp = { M: Ma, time: 2 }; e.x = c.x + 2; e.z = c.z + 1;
  }
  conferirAlvos('forçado');
  J.forEach((j, k) => { for (const [q, v] of Object.entries(antes[k])) { if (v === undefined) delete j[q]; else j[q] = v; } });
  M.forEach((e, k) => { for (const [q, v] of Object.entries(antesM[k])) { if (v === undefined) delete e[q]; else e[q] = v; } });
}
ok(ruinsA === 0 && achou > 1000, `alvo mais perto igual ao de antes em ${nA} perguntas (${achou} com alvo; guerra, time, caverna, duelo e arena)`);

// ---------- 4: envio: o texto de cada corpo montado só quando precisa dá a mesma mensagem que montado na hora ----------
const vPreguica = new Visao((id) => s.coletaveis.get(id)), vNaHora = new Visao((id) => s.coletaveis.get(id));
let msgs = 0, ruinsV = 0, montados = 0, corpos = 0;
for (let i = 0; i < 300; i++) {
  const eventos = s.passo(0.05), foto = s.foto(), ids = [...s.jogadores.keys()];
  const cel = [ids[0], ids[3 % ids.length], ids[(Math.floor(i / 40) * 5) % ids.length], 'ninguem'];
  const c1 = vPreguica.preparar(foto, eventos), c2 = vNaHora.preparar(foto, eventos);
  for (const o of [...c2.jogadores, ...c2.inimigos]) if (!o.fora) void (o.id + o.m + o.f); // como antes: todos os corpos na hora
  for (const id of cel) { msgs++; if (vPreguica.paraJogador(c1, id) !== vNaHora.paraJogador(c2, id)) ruinsV++; }
  for (const o of [...c1.jogadores, ...c1.inimigos]) if (!o.fora) { corpos++; if (o._m !== null) montados++; }
}
ok(ruinsV === 0 && msgs === 1200, `envio: as ${msgs} mensagens iguais com o texto montado só quando precisa`);
ok(montados < corpos * 0.5, `envio: só o texto dos corpos perto de algum celular é montado (${montados} de ${corpos})`);
