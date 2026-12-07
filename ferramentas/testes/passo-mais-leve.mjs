// Passo do servidor mais leve, o mesmo jogo (ronda dos robôs de 07/12, carta branca de desempenho). A medida por parte
// (server/partes-passo.js) mostrou na Oracle o herói de cada jogador/bot como a parte mais cara do passo, e o envio logo
// atrás. Quatro contas ficaram mais baratas sem mudar o resultado; este teste confere cada uma contra a conta de antes:
//  1. teto das casas (shared/terreno.js teto): só as casas da célula de 8 m do ponto (gradeTeto), não as ~600.
//  2. qual peça está mais alta num ponto (rochaEm): só as peças da célula (gradeSolidos); empate de altura = a primeira
//     da lista, como antes (a parede de casa à frente pergunta isso 56 vezes).
//  3. alvo mais perto (shared/simulacao.js maisPerto): sem montar a lista de inimigosDe (a distância antes da regra).
//  4. envio (server/visao.js): o texto de cada corpo só sai quando um celular perto dele precisa (a mesma mensagem).
//  5. lista de inimigos (shared/simulacao.js inimigosDe): a entrada protegida sem chamar (no bot cada chamada passava pela
//     janela dele, amiga.js contextoDeAmigo, uma por monstro); e o bot que coleta, protege ou caça sozinho procura sem
//     montar a lista (primeiroInimigo = inimigosDe(c).find(f); inimigoPerto = o mais perto de P abaixo do máximo).
//     Na procura pelo mais perto, a conta sem raiz vem antes do Math.hypot (distAbaixo: nunca descarta quem ficaria abaixo).
//  6. esbarrão entre corpos (colidirCorpos): sem montar a lista de todos, e longe num eixo ou pela conta sem raiz não paga a
//     raiz (o mesmo empurrão, na mesma ordem).
//  7. linha de visão da magia (visaoLivre) e projétil batendo (projBate): só os obstáculos das células da grade de colisão
//     em volta (obstaculosNaCaixa), não os ~3.100 da Oracle a cada pergunta. Conferido contra a lista inteira (a de antes).
//  8. quadrado de plantio do bot (amiga.js quadradoPlantioAmiga): os ~12 mil quadrados já separados em números e a
//     distância antes (a conta sem raiz); antes cada busca fazia key.split em todos, até 30 buscas por saída (picos de 150 ms).
//  9. chão das bases (terrapleno.js chaoDasBases): com a mesma lista, a mesma grade e as edições dela ainda na grade, não
//     refaz (refazerBases refazia o chão de todas as bases a cada mudança de base); a grade fica igual à da conta refeita.
// 10. peças sólidas dos terrenos (simulacao.js refazerSolidosLotes): o chão embaixo de cada peça olha só as rochas e casas
//     do mapa da célula de 8 m do ponto (terreno.js maiorFixa), não as ~375, e o piso procura só nas fundações do lote, não
//     em todas as peças (~44 ms por vez na Oracle). Os obstáculos e as casas dos jogadores saem iguais aos da conta de antes.
// Uso: node ferramentas/testes/passo-mais-leve.mjs
import './_relogio-fixo.mjs';
import { Simulacao, MAPA_CLAREIRA, MUNDO_SEMPRE } from '../../shared/index.js';
import { NPC_VIDA, TIPOS_INIMIGO, COMBATE_BOSS, PLANTIO, naBaseCla, CONSTRUCOES, CASA, chaoDaVila } from '../../shared/dados.js';
import { solidosPeca, ladosDaBorda } from '../../shared/simulacao.js';
import { rampasTelhado } from '../../shared/terreno.js';
import { QUADRADOS_PLANTIO, lugarNoQuadrado } from '../../shared/plantio.js';
import { zonaFechadaEm } from '../../shared/historia.js';
import { lugarQueMataBot } from '../../shared/regra-bot.js';
import { chaoDasBases, nivelDaBase, caminhoDaBase, TERRAPLENO } from '../../shared/terrapleno.js';
import { gradeDoMundo, aplicarChaoBases } from '../../shared/relevo.js';
import { acharLugarBase } from '../../shared/base.js';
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
// inimigosDe de antes (até 07/12, tarde): a lista com filter e a entrada protegida chamada (S.entrando); o resto igual
const inimigosDeAntes = (S, c) => {
  if (c.sp?.missao) { const M = S.missaoDoMob(c); if (M) return S.alvosMissao(M, c); }
  const jog = c.tipo === 'jogador', sub = jog ? S.naCaverna(c) : !!c.sub, cr = jog ? c.corrida || null : c.cr || null;
  const l = (jog ? S.inimigos : [...S.jogadores.values()]).filter((o) => !o.morto && !o.criando && !S.entrando(o) && !(o.bot && !o.time)
    && (o.tipo === 'jogador' ? S.naCaverna(o) : !!o.sub) === sub && (jog ? !o.cr || o.cr === cr : !cr || o.corrida === cr));
  if (jog && c.duelo?.luta) { const o = S.oponenteDuelo(c); if (o && !o.morto) l.push(o); }
  if (jog && c.pvp) { for (const o of S.inimigosArena(c)) if (!l.includes(o)) l.push(o); return l; }
  if (jog && c.guerra && !(c.semGuerraAte > S.tempo)) for (const o of S.jogadores.values()) if (S.emGuerra(c, o, true) && S.naCaverna(o) === sub && !l.includes(o)) l.push(o);
  return l;
};
const pertoAntes = (c, max) => { let melhor = null, md = max; for (const o of inimigosDeAntes(s, c)) { const d = dist(o, c); if (d < md) { md = d; melhor = o; } } return melhor; };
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
  conferirListas(rot);
  conferirEsbarrao(rot);
};
// 6: o esbarrão de antes (até 07/12, tarde): todos() e Math.hypot de cada um
const colidirCorposAntes = (S, c) => {
  for (const o of S.todos()) {
    if (o === c || o.morto || o.criando || Math.abs((o.y || 0) - (c.y || 0)) > 1) continue;
    if (o.cr && c.tipo !== 'jogador' && o.cr !== c.cr) continue;
    const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz);
    const m = (c.tipo !== 'jogador' && o.tipo !== 'jogador' ? 1.2 : 0.7) + (c.bm || o.bm ? COMBATE_BOSS.raio - 0.35 : 0);
    if (d < m && d > 0) { c.x = o.x + dx / d * m; c.z = o.z + dz / d * m; }
  }
};
const L6 = { n: 0, ruins: 0, mexeu: 0 };
const conferirEsbarrao = (rot) => {
  const todos = s.todos();
  for (const c of [...s.jogadores.values(), ...s.inimigos.filter((e, k) => k % 4 === 0)]) for (let k = 0; k < 4; k++) {
    const o = todos[(L6.n * 13 + k * 7) % todos.length], x0 = c.x, y0 = c.y, z0 = c.z;
    if (k > 0) { c.x = o.x + (rnd() - 0.5) * 3; c.z = o.z + (rnd() - 0.5) * 3; c.y = (o.y || 0) + (rnd() - 0.5) * 2.4; } // colado em alguém (k = 0: onde está)
    const xa = c.x, za = c.z;
    colidirCorposAntes(s, c); const xb = c.x, zb = c.z;
    c.x = xa; c.z = za; s.colidirCorpos(c);
    L6.n++; if (!Object.is(c.x, xb) || !Object.is(c.z, zb)) { L6.ruins++; if (L6.ruins < 5) console.error(rot, 'colidirCorpos', c.id, c.x, xb, c.z, zb); }
    if (xb !== xa || zb !== za) L6.mexeu++;
    c.x = x0; c.y = y0; c.z = z0;
  }
};
// 5: pela própria sala e, para o bot, pela janela dele (como o amiga.js chama)
const L5 = { listas: 0, ruinsL: 0, buscas: 0, ruinsB: 0, primeiro: 0, perto: 0, sozinho: 0, ruinsS: 0, achouS: 0 };
const pertoDe = (l, P, max, f) => { let alvo = null, md = Infinity; for (const e of l) { if (f && !f(e)) continue; const de = Math.hypot(e.x - P.x, e.z - P.z); if (de < max && de < md) { md = de; alvo = e; } } return alvo; }; // como protegerAmiga
const sozinhoAntes = (S, j, c) => { // alvoSozinhoAmiga de antes
  const A = NPC_VIDA.aventura; let melhor = null, md = Infinity;
  for (const e of inimigosDeAntes(S, j)) {
    if (e.tipo === 'jogador' || e.treino || e.bm || e.hc || e.tipo === 'chefe' || TIPOS_INIMIGO[e.tipo]?.chefe) continue;
    if ((e.nivel || 1) > (j.prog.nivel | 0) + A.mobAcima - (j.licoes?.acima || 0) || Math.hypot(e.x - c.x, e.z - c.z) > (c.r || 12) + A.raio) continue;
    const d = Math.hypot(e.x - j.x, e.z - j.z); if (d < md) { md = d; melhor = e; }
  }
  return melhor;
};
const conferirListas = (rot) => {
  const janela = new Map(s.amigosIa.filter((x) => x.amiga && x !== s).map((x) => [x.amiga, x]));
  const J = [...s.jogadores.values()];
  for (const c of [...J, ...s.inimigos.filter((e, k) => k % 3 === 0)]) for (const S of janela.has(c) ? [s, janela.get(c)] : [s]) {
    const l = inimigosDeAntes(S, c), n = S.inimigosDe(c);
    L5.listas++; if (l.length !== n.length || l.some((o, k) => o !== n[k])) { L5.ruinsL++; if (L5.ruinsL < 5) console.error(rot, 'inimigosDe', c.id, l.length, n.length); }
    const fs = [(e) => !e.morto && !e.treino && e.vez === c.id && Math.hypot(e.x - c.x, e.z - c.z) < 6, (e) => !e.morto && !e.treino, (e) => (e.nivel || 1) % 3 !== 0,
      (e) => e.tipo === 'jogador', (e) => Math.hypot(e.x - c.x, e.z - c.z) < 30, (e) => !!e.vez];
    for (const f of fs) {
      L5.buscas++; const a = S.primeiroInimigo(c, f), b = l.find(f);
      if (a !== b) { L5.ruinsB++; if (L5.ruinsB < 5) console.error(rot, 'primeiroInimigo', c.id, a?.id, b?.id); }
      if (b) L5.primeiro++;
      const o = J[(L5.buscas * 7) % J.length], Ps = [c, o, { x: c.x + 5, z: c.z - 3 }];
      for (const P of Ps) for (const max of [3, 9, 22, Infinity]) {
        L5.buscas++; const pa = S.inimigoPerto(c, P, max, f), pb = pertoDe(l, P, max, f);
        if (pa !== pb) { L5.ruinsB++; if (L5.ruinsB < 5) console.error(rot, 'inimigoPerto', c.id, max, pa?.id, pb?.id); }
        if (pb) L5.perto++;
      }
    }
    for (const max of [9, Infinity]) { L5.buscas++; if (S.inimigoPerto(c, c, max) !== pertoDe(l, c, max, null)) { L5.ruinsB++; if (L5.ruinsB < 5) console.error(rot, 'inimigoPerto sem f', c.id, max); } }
    if (S !== s) for (const campo of [{ x: c.x, z: c.z }, { x: c.x + 20, z: c.z + 10, r: 30 }, { x: c.x - 40, z: c.z, r: 5 }]) {
      L5.sozinho++; const a = S.alvoSozinhoAmiga(c, campo), b = sozinhoAntes(S, c, campo);
      if (a !== b) { L5.ruinsS++; if (L5.ruinsS < 5) console.error(rot, 'alvoSozinhoAmiga', c.id, a?.id, b?.id); }
      if (b) L5.achouS++;
    }
  }
};
for (let i = 0; i < 600; i++) {
  s.passo(0.05);
  if (i % 100 !== 99) continue;
  conferirAlvos('normal');
  // os ramos raros: guerra (raças diferentes), bots em time, monstro na caverna, monstros colados nos jogadores, duelo e Arena PvP
  const J = [...s.jogadores.values()], antes = J.map((j) => ({ guerra: j.guerra, time: j.time, raca: j.raca, duelo: j.duelo, pvp: j.pvp, x: j.x, z: j.z, entrandoAte: j.entrandoAte }));
  J.forEach((j, k) => { j.guerra = k % 2 ? 1 : 0; if (j.bot && !j.time && k % 3 === 0) j.time = 'teste'; if (k % 4 === 0) j.raca = j.raca === 'geada' ? undefined : 'geada'; });
  J.forEach((j, k) => { if (k % 5 === 1) j.entrandoAte = s.tempo + 5; else if (k % 5 === 2) j.entrandoAte = s.tempo; }); // carregando o jogo (entrando) e no limite
  const M = s.inimigos.slice(0, 60), antesM = M.map((e) => ({ x: e.x, z: e.z, sub: e.sub, vez: e.vez, bm: e.bm, cr: e.cr }));
  M.forEach((e, k) => { const j = J[k % J.length]; e.x = j.x + (k % 7) - 3; e.z = j.z + (k % 5) - 2; if (k % 9 === 0) e.sub = true; if (k % 2 === 0) e.vez = j.id; if (k % 11 === 0) e.bm = true; if (k % 13 === 5) e.cr = 'c' + (k % 2); });
  if (J.length >= 6) {
    const [a, b, c, d, e, f] = J, Dl = { a: a.id, b: b.id, luta: true }, Ma = { fase: 'luta', ids: [c.id, d.id, e.id, f.id] };
    a.duelo = b.duelo = Dl; c.pvp = d.pvp = { M: Ma, time: 1 }; e.pvp = f.pvp = { M: Ma, time: 2 }; e.x = c.x + 2; e.z = c.z + 1;
  }
  conferirAlvos('forçado');
  J.forEach((j, k) => { for (const [q, v] of Object.entries(antes[k])) { if (v === undefined) delete j[q]; else j[q] = v; } });
  M.forEach((e, k) => { for (const [q, v] of Object.entries(antesM[k])) { if (v === undefined) delete e[q]; else e[q] = v; } });
}
ok(ruinsA === 0 && achou > 1000, `alvo mais perto igual ao de antes em ${nA} perguntas (${achou} com alvo; guerra, time, caverna, duelo e arena)`);
ok(L5.ruinsL === 0 && L5.listas > 500, `lista de inimigos igual à de antes em ${L5.listas} listas (pela sala e pela janela de cada bot)`);
ok(L5.ruinsB === 0 && L5.primeiro > 200 && L5.perto > 2000, `primeiroInimigo e inimigoPerto iguais à lista de antes em ${L5.buscas} buscas (${L5.primeiro} primeiros e ${L5.perto} mais perto achados)`);
ok(L5.ruinsS === 0 && L5.achouS > 50, `alvoSozinhoAmiga igual ao de antes em ${L5.sozinho} perguntas (${L5.achouS} com alvo)`);
ok(L6.ruins === 0 && L6.mexeu > 1000, `esbarrão entre corpos igual ao de antes em ${L6.n} casos (${L6.mexeu} empurrados; boss e corrida)`);

// ---------- 7: visaoLivre e projBate com os obstáculos da caixa x com a lista inteira (como antes) ----------
{
  const J = [...s.jogadores.values()], O = s.obstaculos.filter((k) => Number.isFinite(k.r) && k.r > 0);
  const veios = O.filter((k) => k.veio).slice(0, 40), antesV = new Map(veios.map((k) => [k.veio, s.veiosComuns.get(k.veio)]));
  veios.forEach((k, i) => { if (i % 2 === 0 && s.comum(s.coletaveis.get(k.veio) || {})) s.veiosComuns.set(k.veio, { n: 0, volta: s.tempo + 100 }); }); // metade esgotada
  const cheia = (f) => { s.obstaculosNaCaixa = () => s.obstaculos; try { return f(); } finally { delete s.obstaculosNaCaixa; } }; // a de antes
  let nV = 0, ruinsV = 0, tapadas = 0, nP = 0, ruinsP = 0, bateu = 0;
  for (let i = 0; i < 6000; i++) {
    // metade das linhas passa raspando num obstáculo; a outra metade sai de um bot para qualquer lado (5 a 25 m)
    const k = O[(i * 7919) % O.length], ang = rnd() * 6.3, d1 = 1 + rnd() * 12, d2 = 1 + rnd() * 12, lado = (rnd() - 0.5) * 3 * k.r, quem = J[i % J.length];
    const a = i % 2 ? { x: k.x + Math.sin(ang) * d1 + Math.cos(ang) * lado, z: k.z + Math.cos(ang) * d1 - Math.sin(ang) * lado, ...(i % 3 ? { y: rnd() * 3 } : {}) } : { x: quem.x, y: quem.y, z: quem.z };
    const b = i % 2 ? { x: k.x - Math.sin(ang) * d2 + Math.cos(ang) * lado, z: k.z - Math.cos(ang) * d2 - Math.sin(ang) * lado, ...(i % 4 ? { y: rnd() * 3 } : {}) } : { x: a.x + Math.sin(ang) * (5 + d1 * 1.7), z: a.z + Math.cos(ang) * (5 + d1 * 1.7) };
    const v1 = s.visaoLivre(a, b, quem), v0 = cheia(() => s.visaoLivre(a, b, quem));
    nV++; if (v1 !== v0) { ruinsV++; if (ruinsV < 5) console.error('visaoLivre diferente', a, b); } if (!v0) tapadas++;
    const p = { x: k.x + (rnd() - 0.5) * 2.4 * k.r, z: k.z + (rnd() - 0.5) * 2.4 * k.r, y: rnd() * 4, dono: quem };
    const p1 = s.projBate(p), p0 = cheia(() => s.projBate(p));
    nP++; if (p1 !== p0) { ruinsP++; if (ruinsP < 5) console.error('projBate diferente', p.x, p.z, p.y); } if (p0) bateu++;
  }
  for (const [id, v] of antesV) { if (v === undefined) s.veiosComuns.delete(id); else s.veiosComuns.set(id, v); }
  ok(ruinsV === 0 && tapadas > 1000 && tapadas < nV - 1000, `linha de visão igual à de antes em ${nV} linhas (${tapadas} tapadas), com veio esgotado`);
  ok(ruinsP === 0 && bateu > 1000 && bateu < nP - 1000, `projétil batendo igual ao de antes em ${nP} pontos (${bateu} bateram)`);
  const longe = [{ x: NaN, z: 0 }, { x: 0, z: 3 }], caixaGrande = s.obstaculosNaCaixa(-500, -500, 500, 500);
  ok(s.obstaculosNaCaixa(NaN, 0, 0, 3) === s.obstaculos && s.obstaculosNaCaixa(0, 0, Infinity, 3) === s.obstaculos && caixaGrande === s.obstaculos && s.visaoLivre(...longe) === cheia(() => s.visaoLivre(...longe)), 'caixa sem número ou enorme: a lista inteira, como antes');
}

// ---------- 8: quadrado de plantio do bot contra o de antes (key.split em todos os quadrados, na ordem do mapa) ----------
{
  const antes = (S, j, ruins) => { // quadradoPlantioAmiga de antes (até 07/12)
    const M = S.moradiaAmiga(j), Q = PLANTIO.quadrado; let melhor = null, md = Infinity;
    for (const key of QUADRADOS_PLANTIO.keys()) {
      if (S.plantioQ?.has(key) || ruins?.has(key)) continue;
      const [i, k] = key.split(',').map(Number), x = i * Q + Q / 2, z = k * Q + Q / 2, d = Math.hypot(x - M.x, z - M.z);
      if (d >= md || d > NPC_VIDA.diaria.raio) continue;
      if (j.tarefas && zonaFechadaEm(j.prog, x, z)) continue;
      if (S.ladoInimigoAmiga(j, x, z)) continue;
      if (lugarQueMataBot(S, j, x, z)) continue;
      if (naBaseCla(x, z)) continue;
      md = d; melhor = { key, i, k, ...lugarNoQuadrado(i, k) };
    }
    return melhor;
  };
  const igual = (a, b) => (a === null || b === null ? a === b : a.key === b.key && Object.is(a.x, b.x) && Object.is(a.z, b.z) && a.i === b.i && a.k === b.k);
  const Q = PLANTIO.quadrado, chaves = [...QUADRADOS_PLANTIO.keys()], janelas = s.amigosIa.filter((x) => x.amiga && x !== s);
  const perto = (M, n) => chaves.map((q) => { const [i, k] = q.split(',').map(Number); return [q, Math.hypot(i * Q + Q / 2 - M.x, k * Q + Q / 2 - M.z)]; }).sort((a, b) => a[1] - b[1]).slice(0, n).map(([q]) => q);
  const PQ0 = s.plantioQ; let n = 0, ruins = 0, achou = 0, empates = 0;
  for (const [w, x] of janelas.entries()) {
    const j = x.amiga, casa = s.moradiaAmiga(j);
    // a casa dele e casas de mentira na quina de 4 quadrados (empate de distância: vale o primeiro do mapa, como antes)
    const [qi, qk] = chaves[(w * 977) % chaves.length].split(',').map(Number), quina = { x: qi * Q + Q, z: qk * Q + Q };
    for (const M of [null, quina, { x: quina.x + 0.37, z: quina.z - 1.1 }, { x: NaN, z: 3 }]) {
      if (M) s.moradiaAmiga = () => ({ ...M }); // a janela do bot lê a da sala
      const Mc = M || casa, viz = perto(Mc, 60);
      for (const [r, q] of [[null, null], [new Set(viz.slice(0, 25)), null], [new Set(chaves.filter((_, k) => k % 3 === w % 3)), new Map(viz.slice(10, 40).map((c) => [c, 1]))], [new Set(), new Map(viz.map((c) => [c, 1]))]]) {
        if (q) s.plantioQ = q;
        for (const tarefas of [j.tarefas, true]) {
          const t0 = j.tarefas; j.tarefas = tarefas;
          const a = x.quadradoPlantioAmiga(j, r), b = antes(x, j, r);
          j.tarefas = t0;
          n++; if (!igual(a, b)) { ruins++; if (ruins < 5) console.error('quadradoPlantioAmiga diferente', j.id, M, a?.key, b?.key); }
          if (b) achou++;
          if (b && M === quina) empates++;
        }
        s.plantioQ = PQ0;
      }
      delete s.moradiaAmiga;
    }
  }
  ok(ruins === 0 && achou > n / 2 && empates > 20, `quadrado de plantio do bot igual ao de antes em ${n} buscas (${achou} achados, ${empates} na quina de 4 quadrados), com quadrados plantados, ruins e casa sem número`);
}

// ---------- 9: chão das bases: a mesma lista não refaz e a grade fica igual à da conta refeita ----------
{
  const G = gradeDoMundo(), copia = () => Float64Array.from(G.h), iguais = (a, b) => a.length === b.length && a.every((v, k) => Object.is(v, b[k]));
  const p1 = acharLugarBase(-6, 1, 'chama', []), p2 = p1 && acharLugarBase(546, 43, 'geada', [{ ...p1, k: 'a' }]);
  const base = (k, p) => { const n0 = nivelDaBase({ k, ...p }, []); return { k, x: p.x, z: p.z, y: n0?.y ?? null, wmax: n0?.wmax ?? 0, estrada: null }; };
  const A = base('nA', p1), B = base('nB', p2);
  chaoDasBases([A, B]); A.estrada = caminhoDaBase(A, A.y, [B]); B.estrada = caminhoDaBase(B, B.y, [A]); // como refazerChaoBases
  const LA = [A, B], LB = [{ ...A, x: A.x + 4 }, B]; // a mesma, e com a base A 4 m para o lado
  const refeita = (l) => { aplicarChaoBases(null); return chaoDasBases(l); }; // a conta refeita do zero (como antes)
  const e1 = refeita(LA), gA = copia(), e2 = chaoDasBases(LA), e3 = chaoDasBases([B, A].map((b) => ({ ...b })));
  ok(e1.size > 100 && e2 === e1 && e3 === e1 && iguais(copia(), gA), `mesma lista (até em outra ordem e outros objetos): não refaz, a mesma grade (${e1.size} pontos do chão)`);
  const eB = chaoDasBases(LB), gB = copia(), eA2 = chaoDasBases(LA);
  ok(eB !== e1 && !iguais(gB, gA) && eA2 !== eB && iguais(copia(), gA) && iguais((refeita(LB), copia()), gB), 'base mudou de lugar (ou duas salas, uma depois da outra): refaz, igual à conta refeita');
  chaoDasBases(LA); const ponta = LA.map((b) => ({ ...b, estrada: b.estrada.map((q) => [...q]) })); ponta[0].estrada[3][2] += 0.5;
  const eP = chaoDasBases(ponta), gP = copia();
  ok(eP !== chaoDasBases(LA) && iguais((refeita(ponta), copia()), gP), 'um ponto da estrada mudou: refaz, igual à conta refeita');
  chaoDasBases(LA); aplicarChaoBases(new Map()); const eX = chaoDasBases(LA);
  ok(eX !== e1 && iguais(copia(), gA), 'outra conta mexeu na grade no meio: refaz (a grade volta como a da lista)');
  const larg0 = TERRAPLENO.larg; TERRAPLENO.larg = larg0 + 1; const eT = chaoDasBases(LA), gT = copia(); TERRAPLENO.larg = larg0;
  ok(eT !== eX && !iguais(gT, gA) && chaoDasBases(LA) !== eT && iguais(copia(), gA), 'TERRAPLENO mudou: refaz');
  s.refazerChaoBases(); // a grade volta para as bases da sala do teste
}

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

// ---------- 10: peças sólidas dos terrenos contra a conta de antes (o chão passando por todas as rochas e casas) ----------
{
  const tipoP = (k) => CONSTRUCOES[k]?.tipo || 'movel', g = CASA.grade / 2;
  const maiorAntes = (x, z, h) => { for (const r of T.rochas) { const a = T.alturaNa(r, x, z); if (a > h) h = a; } for (const r of T.casas) { const a = T.alturaNa(r, x, z); if (a > h) h = a; } return h; };
  const chaoAntes = (x, z) => maiorAntes(x, z, chaoDaVila(x, z));
  const casaAntes = (L, chao) => { // pecasCasaSolidas de antes (até 07/12): o piso passando por todas as peças do lote
    const l = [], peca = (x, z, hw, hd, y1, base) => ({ casa: true, x, z, cos: 1, sen: 0, hw, hd, sobe: 0, y1, base, R: Math.hypot(hw, hd) });
    const piso = (x, z) => chao(x, z) + (L.pecas.some((o) => tipoP(o.k) === 'fundacao' && Math.abs(o.x - x) < g && Math.abs(o.z - z) < g) ? CASA.fundacao : 0);
    const cel = []; let topo = -Infinity;
    for (const p of L.pecas) {
      const TP = tipoP(p.k);
      if (TP === 'fundacao') l.push(peca(p.x, p.z, g, g, chao(p.x, p.z) + CASA.fundacao, chao(p.x, p.z)));
      else if (TP === 'borda') {
        const eixo = p.r & 1, y0 = chao(p.x, p.z), y1 = Math.max(...ladosDaBorda(p).map(([x, z]) => piso(x, z))) + CASA.parede, e = CASA.espessura / 2 + 0.02;
        const ret = (u, hu, base, alto) => (eixo ? peca(p.x, p.z + u, e, hu, alto, base) : peca(p.x + u, p.z, hu, e, alto, base));
        if ((CONSTRUCOES[p.k]?.como || p.k) === 'porta') l.push(ret(-0.85, 0.3, y0, y1), ret(0.85, 0.3, y0, y1), ret(0, g + 0.15, y1 - CASA.parede + CASA.porta, y1));
        else l.push(ret(0, g + 0.15, y0, y1));
      } else if (TP === 'telhado') { cel.push([p.x, p.z, p.r | 0]); topo = Math.max(topo, piso(p.x, p.z) + CASA.parede); }
    }
    if (cel.length) {
      const tem = new Set(cel.map(([x, z]) => x + ',' + z)), seg = [];
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const [x, z] of cel) {
        if (!tem.has((x - 2 * g) + ',' + z)) seg.push([x - g, z - g, x - g, z + g]);
        if (!tem.has((x + 2 * g) + ',' + z)) seg.push([x + g, z - g, x + g, z + g]);
        if (!tem.has(x + ',' + (z - 2 * g))) seg.push([x - g, z - g, x + g, z - g]);
        if (!tem.has(x + ',' + (z + 2 * g))) seg.push([x - g, z + g, x + g, z + g]);
        x0 = Math.min(x0, x - g - CASA.beiral); x1 = Math.max(x1, x + g + CASA.beiral);
        z0 = Math.min(z0, z - g - CASA.beiral); z1 = Math.max(z1, z + g + CASA.beiral);
      }
      l.push({ casa: true, cel, seg, g, base: topo, beiral: CASA.beiral, inclina: CASA.inclina, max: CASA.telhaMax, x0, z0, x1, z1,
        x: (x0 + x1) / 2, z: (z0 + z1) / 2, cos: 1, sen: 0, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, sobe: 0, y1: topo, R: Math.hypot(x1 - x0, z1 - z0) / 2,
        rampa: rampasTelhado(cel, 2 * g, CASA.telhaSobe) });
    }
    return l;
  };
  const solidosAntes = () => { // refazerSolidosLotes de antes, sem mexer na sala: os obstáculos e as casas dos jogadores
    const obst = s.obstaculos.filter((k) => !k.peca);
    const piso = (L, p) => chaoAntes(p.x, p.z) + (L.pecas.some((o) => tipoP(o.k) === 'fundacao' && Math.abs(o.x - p.x) < CASA.grade / 2 && Math.abs(o.z - p.z) < CASA.grade / 2) ? CASA.fundacao : 0);
    for (const L of s.lotes.values()) for (const p of L.pecas) obst.push(...solidosPeca(p, CONSTRUCOES[p.k].alto ? piso(L, p) : null));
    return { obst, dj: [...[...s.lotes.values()].flatMap((L) => (L.dono ? casaAntes(L, chaoAntes) : [])), ...(s.solidosBase || [])] };
  };
  const mesmo = (a, b) => { // igual de verdade: números com Object.is (0 e -0, NaN), as mesmas chaves na mesma ordem
    if (typeof a === 'number' || typeof b === 'number') return Object.is(a, b);
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k, i) => k === kb[i] && mesmo(a[k], b[k]));
  };
  // as casas dos bots prontas (como na Oracle, onde a casa de cada bot já está de pé) e terrenos de mentira: em cima de uma
  // rocha, de uma casa da vila e no campo, com móvel alto (bancada, baú, cama) em cima e fora da fundação, porta, janela,
  // telhado; um terreno sem dono (só obstáculos) e um cujo móvel cai onde o terreno anterior tem fundação (e ele não)
  for (let i = 0; i < 1500 && s.amigosIa.filter((x) => x.loteDaAmiga?.()).length < 10; i++) s.passo(0.05); // as bases dos clãs bot com os lotes
  const warn = console.warn; console.warn = () => {};
  for (const x of s.amigosIa) if (x.loteDaAmiga?.()) s.casaFora(x, 1e7);
  console.warn = warn;
  const nBots = [...s.lotes.values()].reduce((n, L) => n + L.pecas.length, 0);
  let prox = 1;
  const pc = (k, x, z, r = 0) => ({ id: 'p' + prox++, k, x, z, r, lote: 'teste' });
  const casinha = (cx, cz, giro) => { // 2 x 2 fundações (centros nos ímpares), paredes em volta, porta, janela, telhado e móveis
    const ox = 2 * Math.round((cx - 1) / 2) + 1, oz = 2 * Math.round((cz - 1) / 2) + 1, l = [];
    for (const [i, k] of [[0, 0], [2, 0], [0, 2], [2, 2]]) l.push(pc(k === 2 && i === 2 ? 'fundacao_pedra' : 'fundacao', ox + i, oz + k));
    for (const i of [0, 2]) { l.push(pc(i ? 'janela' : 'parede', ox + i, oz - 1, 0), pc(i ? 'porta' : 'parede_pedra', ox + i, oz + 3, 2)); }
    for (const k of [0, 2]) { l.push(pc('parede', ox - 1, oz + k, 1), pc(k ? 'janela_pedra' : 'porta_pedra', ox + 3, oz + k, 3)); }
    for (const [i, k] of [[0, 0], [2, 0], [0, 2], [2, 2]]) l.push(pc('telhado', ox + i, oz + k, giro));
    l.push(pc('bancada', ox + 0.4, oz + 0.3, giro), pc('bau', ox + 2.95, oz + 2.95, 1), pc('cama', ox + 1, oz + 1), pc('bigorna', ox + 5.2, oz + 0.5), pc('tocha', ox + 4.5, oz - 2));
    return l;
  };
  const lote = (id, dono, pecas) => { const L = { def: { id, nome: 'Terreno', x0: -1e4, z0: -1e4, x1: 1e4, z1: 1e4 }, dono, nomeDono: '', pecas, horta: {}, prox: 999 }; s.lotes.set(id, L); return L; };
  const R0 = T.rochas[0], R1 = T.rochas[3 % T.rochas.length], C0 = T.casas[7 % T.casas.length], C1 = T.casas[40 % T.casas.length];
  const LA = lote('tA', 'teste:a', [...casinha(R0.x, R0.z, 0), ...casinha(C0.x + 3, C0.z - 2, 1)]);
  lote('tB', 'teste:b', [...casinha(R1.x - 4, R1.z + 4, 2), ...LA.pecas.filter((p) => tipoP(p.k) === 'fundacao').map((p) => pc('bau', p.x, p.z))]); // baú onde o tA tem fundação
  lote('tC', null, casinha(C1.x, C1.z, 3)); // sem dono: só os obstáculos
  lote('tD', 'teste:d', casinha(613, -287, 1)); // no campo
  // parede e telhado sem fundação embaixo, com móvel colado: o piso deles é o chão (móvel não é fundação)
  lote('tE', 'teste:e', [pc('parede', 701, -300, 0), pc('bau', 701.5, -299.5), pc('telhado', 707, -299), pc('cama', 707.3, -298.8, 1), pc('porta', 711, -298, 1), pc('tocha', 711.6, -298.4)]);
  const antes = solidosAntes();
  s.refazerSolidosLotes();
  const nPecas = [...s.lotes.values()].reduce((n, L) => n + L.pecas.length, 0), nAltos = antes.obst.filter((k) => k.peca && k.alto != null).length;
  const emCima = antes.dj.filter((r) => r.casa && r.base > chaoDaVila(r.x, r.z) + 0.01 && !r.cel).length;
  ok(nBots > 200 && mesmo(s.obstaculos, antes.obst) && mesmo(T.doJogador, antes.dj) && T.doJogador.length > nBots, `peças sólidas dos terrenos iguais às de antes: ${nPecas} peças (${nBots} das casas dos bots), ${antes.obst.length} obstáculos (${nAltos} móveis com topo), ${antes.dj.length} peças de casa (${emCima} acima do chão da vila)`);
  // o chão ponto a ponto (maiorFixa x a conta de antes), com h de todo jeito: o da vila, abaixo de -1, NaN, 0 e -0, infinitos
  let n = 0, ruins = 0, acima = 0;
  const hs = (x, z) => [chaoDaVila(x, z), -5, -1, -1 - 1e-12, -0.999, NaN, 0, -0, 3.3, Infinity, -Infinity];
  const ver = (x, z) => { for (const h of hs(x, z)) { n++; const a = T.maiorFixa(x, z, h), b = maiorAntes(x, z, h); if (!Object.is(a, b)) { ruins++; if (ruins < 5) console.error('chão diferente em', x, z, h, a, b); } if (b > h) acima++; } };
  // sem R e x NaN: ficam em "sempre"; e duas no mesmo lugar, uma dando -0 (com R) antes de outra dando +0 (sem R): com h
  // negativo vale a primeira da lista, -0 (a ordem da grade é outra: h negativo faz a conta de antes)
  const extra = [{ casa: true, x: 905, z: 905, cos: 1, sen: 0, hw: 2, hd: 3, sobe: 0, y1: 7, base: 0 }, { casa: true, x: NaN, z: 905, cos: 1, sen: 0, hw: 2, hd: 2, sobe: 0, y1: 5, base: 0, R: 3 },
    { casa: true, x: 960, z: 960, cos: 1, sen: 0, hw: 2, hd: 2, sobe: -0, y1: -0, base: 0, R: Math.hypot(2, 2) }, { casa: true, x: 960, z: 960, cos: 1, sen: 0, hw: 2, hd: 2, sobe: 0, y1: 0, base: 0 }];
  const pontos = () => {
    for (const L of s.lotes.values()) for (const p of L.pecas) { ver(p.x, p.z); for (const [x, z] of ladosDaBorda(p)) ver(x, z); }
    for (const r of [...T.rochas, ...T.casas]) {
      ver(r.x, r.z);
      for (let k = 0; k < 8; k++) { const ang = rnd() * 6.3, d = k < 3 ? r.R * (1 + [-1e-9, 0, 1e-9][k]) : r.R * 1.3 * rnd(); ver(r.x + Math.sin(ang) * d, r.z + Math.cos(ang) * d); }
    }
    for (let k = 0; k < 3000; k++) ver((rnd() - 0.5) * 3000, (rnd() - 0.5) * 3000);
    for (const [x, z] of [[NaN, 0], [0, NaN], [Infinity, 3], [-Infinity, -Infinity], [0, 0], [-0, -0], [1e300, -1e300], [904, 906], [905.5, 903.2], [960, 959], [961.5, 958.5]]) ver(x, z);
  };
  pontos();
  T.casas.push(...extra); pontos(); T.casas.length -= extra.length; // as listas do mapa trocaram: a grade é refeita
  pontos();
  T.casas.push(...extra); const z0 = maiorAntes(960, 959, -0.5), z1 = T.maiorFixa(960, 959, -0.5); T.casas.length -= extra.length;
  ok(ruins === 0 && acima > 5000 && Object.is(z0, -0) && Object.is(z1, -0), `chão embaixo das peças igual ao de antes em ${n} perguntas (${acima} em cima de rocha ou casa), com peça sem R, x NaN, h negativo e o sinal do zero`);
  for (const id of ['tA', 'tB', 'tC', 'tD', 'tE']) s.lotes.delete(id);
  s.refazerSolidosLotes();
}
