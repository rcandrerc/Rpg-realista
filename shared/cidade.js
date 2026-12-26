// Cidade do clã (André 2026-12-17; sem simulação desde 2026-12-20: "acabar com tudo que é de simulação da cidade... a cidade vai
// ter alguns prédios funcionais... alguns prédios serem obrigatórios para você passar para o próximo nível"). A Era é o nível do
// clã (B.nv). Aqui ficam a construção livre (pôr, entregar o material, obra, mover, derrubar), os prédios que a próxima Era pede
// (CIDADE.eras[].subir), o farm AFK por hora no Baú do Clã (CIDADE.predios[].farm) e os prédios de função (Totem, Ferraria,
// Vendinha, Estábulo, bancos). Vale igual para a cidade do clã do jogador ('j' + conta) e do clã bot ('n' + id): nenhuma regra
// olha o tipo de dono.
import { CIDADE, CLA, CLAS_NPC, MAPA_CLAREIRA, ITENS, CONSTRUCOES, CONTA_TESTE, PACKS, RACAS, naZonaInicial, taxaTotem, LOJA_DISTANCIA } from './dados.js';
import { liberado, motivoLibera } from './historia.js';
import { acharLugarBase, retGovernador, nvBase, estradaNoRet, aguaNoRet, cidadeNaAgua, bossPerto, fazendaPerto, territorioDe } from './base.js';
import { MODELOS_VILA, naPeca } from './vilas.js';
import { contar, tirar, guardar, guardarQueCabe } from './progresso.js';
import { lugaresMesa, banquinhosBar } from './jantar.js';
import { alturaMontanha, gradeDoMundo } from './relevo.js';
import { terraEm } from './mundo.js';

const HORA = 3600e3, DIA = 24 * HORA;
const num = (v, min, max, d = 0) => (Number.isFinite(+v) ? Math.max(min, Math.min(max, +v)) : d);
const r2 = (v) => Math.round(v * 1000) / 1000;

// a Era (1 a 5) da cidade da base B
export const eraCidade = (B) => Math.max(1, Math.min(CIDADE.eras.length - 1, B?.nv | 0 || 1));

// a zona da cidade: 'segura' (zona do começo), 'ilha' (Ilha do Meio e Aurora) ou 'pvp' (Vael fora da zona segura)
export function zonaCidade(x, z) {
  if (naZonaInicial(x, z)) return 'segura';
  const G = gradeDoMundo(), t = G ? terraEm(G, x, z) : null;
  return t && t.id !== 'vael' ? 'ilha' : 'pvp';
}

// Cidade evoluída não fica na zona segura (André 2026-12-24: "eu vou lá, passo para o nível 3... depois que eu evoluo eu volto
// para a área PVE. E eu não quero que isso aconteça"): acima de CIDADE.seguraAteEra (Aldeia, Nv 2) só em zona de risco. Vale
// igual para jogador e bot, para fundar e mudar (Base.motivoLugarBase). '' = pode
export function motivoZonaCidade(nv, x, z) {
  return (nv | 0) > CIDADE.seguraAteEra && zonaCidade(x, z) === 'segura' ? `Cidade de nível ${CIDADE.seguraAteEra + 1} ou mais só pode ficar em área PvP: escolha um lugar fora da zona segura` : '';
}
// a zona de risco mais perto de (x, z) para a cidade de um clã bot, fora de veio: o PvP da mesma terra primeiro (a ilha pede
// barco e é de nível bem maior); sem lugar lá, qualquer zona de risco. null = nenhum
export function lugarRisco(x, z, raca, outras) {
  // longe das outras cidades antes (motivoBase confere de novo): é a conta barata, a busca inteira sem lugar parava o servidor
  const d2 = CLA.base.distMin ** 2, longe = (a, b) => !outras.some((o) => (o.x - a) ** 2 + (o.z - b) ** 2 < d2);
  return acharLugarBase(x, z, raca, outras, 1600, (a, b) => longe(a, b) && zonaCidade(a, b) === 'pvp' && semVeio(a, b)) || acharLugarBase(x, z, raca, outras, 1600, (a, b) => longe(a, b) && zonaCidade(a, b) === 'ilha' && semVeio(a, b));
}

// ---------- o farm AFK (CIDADE.predios[].farm, André 2026-12-20) ----------
// o item que o prédio p farma: o escolhido (p.mat, pedreira e fazenda) ou o primeiro do farm; null = o tipo não farma
export const farmDe = (p) => { const F = CIDADE.predios[p?.t]?.farm; if (!F) return null; return p.mat && F[p.mat] ? p.mat : Object.keys(F)[0]; };
// os prédios que farmam agora: o primeiro pronto de cada tipo (os outros do mesmo tipo são só enfeite) [[i, item, por hora]]
export function farmCidade(C) {
  const l = [], vistos = new Set();
  for (const [i, p] of (C?.pr || []).entries()) {
    if (p.obra > 0 || vistos.has(p.t)) continue;
    const k = farmDe(p); if (!k) continue;
    vistos.add(p.t); l.push([i, k, CIDADE.predios[p.t].farm[k]]);
  }
  return l;
}

// o que fica salvo de uma cidade (carregarBases em shared/base.js chama isto; o resto se refaz). A cidade da simulação antiga
// (até 2026-12-20) tinha o armazém da cidade (c.arm): o material dele volta uma vez para o Baú do Clã (C.dev, passoCidades)
const DEVOLVE_ARM = { madeira: 'lenha', lenha: 'lenha', pedra: 'pedra', metal: 'barra_ferro', tecido: 'tecido' };
// um prédio salvo: o que ele é e como está (obra, o que falta, o item do farm, o farm guardado nele). lugar: com lx, lz e giro
// (na cidade); sem lugar = guardado (C.gd, André 2026-12-21)
function predioLido(o, lugar) {
  const T = o && CIDADE.predios[o.t]; if (!T || (lugar && (!Number.isFinite(+o.lx) || !Number.isFinite(+o.lz)))) return null;
  const mat = T.farm?.[o.mat] ? o.mat : T.farm?.[o.cul] ? o.cul : null; // cul: o cultivo da fazenda antiga
  return { t: o.t, ...(lugar ? { lx: Math.round(num(o.lx, -80, 80)), lz: Math.round(num(o.lz, -80, 80)), r: T.semGiro ? 0 : (o.r | 0) & 3 } : {}), ...(o.obra > 0 ? { obra: r2(num(o.obra, 0, 999)), ...(+o.c > 0 ? { c: num(o.c, 0, 9e15) } : {}) } : {}), ...(o.f && typeof o.f === 'object' ? faltaLida(o.f) : {}), ...(lugar && o.mv && o.obra > 0 ? { mv: 1 } : {}), ...(mat && mat !== Object.keys(T.farm)[0] ? { mat } : {}), ...(T.farm && +o.ac > 0 ? { ac: Math.floor(num(o.ac, 0, CIDADE.farm.teto)) } : {}) };
}
export function lerCidade(c) {
  if (!c || typeof c !== 'object') return null;
  const pr = (Array.isArray(c.pr) ? c.pr.slice(0, CIDADE.predioMax) : []).map((o) => predioLido(o, true)).filter(Boolean);
  const gd = (Array.isArray(c.gd) ? c.gd.slice(0, CIDADE.predioMax) : []).map((o) => predioLido(o, false)).filter((o) => o && !CIDADE.predios[o.t].fixo);
  // o chão pintado: [i, j, t] (quadrado de CIDADE.chao.grade m em volta do centro, t 1 terra / 2 pedrinha), sem repetir
  const chao = [], visto = new Set();
  for (const o of Array.isArray(c.chao) ? c.chao : []) {
    if (chao.length >= CIDADE.chao.max) break;
    if (!Array.isArray(o)) continue;
    const i = Math.round(+o[0]), j = Math.round(+o[1]), t = o[2] | 0;
    if (!Number.isFinite(i) || !Number.isFinite(j) || Math.abs(i) > 40 || Math.abs(j) > 40 || !(t >= 1 && t < CIDADE.chao.tipos.length) || visto.has(i + ',' + j)) continue;
    visto.add(i + ',' + j); chao.push([i, j, t]);
  }
  // o pincel (André 2026-12-19): [x, z, t] de metro em metro em volta do centro, t 1 terra / 2 pedrinha / 3 grama
  const pin = [], vistoP = new Set(), P = CIDADE.chao.pincel;
  for (const o of Array.isArray(c.pin) ? c.pin : []) {
    if (pin.length >= P.max) break;
    if (!Array.isArray(o)) continue;
    const i = Math.round(+o[0]), j = Math.round(+o[1]), t = o[2] | 0;
    if (!Number.isFinite(i) || !Number.isFinite(j) || Math.abs(i) > 80 || Math.abs(j) > 80 || !(t >= 1 && t < P.tipos.length) || vistoP.has(i + ',' + j)) continue;
    vistoP.add(i + ',' + j); pin.push([i, j, t]);
  }
  const dev = {};
  for (const [k, n] of Object.entries(c.dev || c.arm || {})) { const it = c.dev ? k : DEVOLVE_ARM[k], v = Math.floor(num(n, 0, 1e6)); if (it && ITENS[it] && v > 0) dev[it] = (dev[it] || 0) + v; }
  return { pr, ...(gd.length ? { gd } : {}), ...(chao.length ? { chao } : {}), ...(pin.length ? { pin } : {}), t: num(c.t, 0, 9e15, Date.now()),
    ...(c.gov && typeof c.gov === 'object' ? { gov: { m: Object.fromEntries(Object.keys(CIDADE.obraGov.custo).map((k) => [k, num(c.gov.m?.[k], 0, CIDADE.obraGov.custo[k]) | 0])), fim: num(c.gov.fim, 0, 9e15), c: num(c.gov.c, 0, 9e15, Date.now()) } } : {}),
    ...(c.fj ? { fj: 1 } : {}), ...(c.am ? { am: 1 } : {}), ...(+c.rs > 0 ? { rs: num(c.rs, 0, 9e15) } : {}), ...(+c.ouro > 0 ? { ouro: num(c.ouro, 0, 1e9) | 0 } : {}), ...(Object.keys(dev).length ? { dev } : {}), ...(typeof c.arr === 'string' && c.arr.length < 20 ? { arr: c.arr } : {}), ...(typeof c.pc === 'string' && c.pc.length < 20 ? { pc: c.pc } : {}) };
}

// ---------- os prédios que a próxima Era pede (CIDADE.eras[].subir) ----------
const ehCasa = (t) => t.startsWith('casa');
const ehGrande = (t) => t.startsWith('casa_grande');
const prontos = (C, f) => (C?.pr || []).filter((p) => !(p.obra > 0) && f(p.t)).length;
// os prédios que a Era pede: os dela e os das Eras de antes que a cidade ainda não tem (André 2026-12-23: um pedido que entrou
// depois, como a Casa do Comércio na Aldeia, vale também para quem já tinha passado daquela Era)
export const prediosDaEra = (era) => [...new Set(CIDADE.eras.slice(1, era + 1).flatMap((E) => E?.subir?.predios || []))];
// cada pedido da próxima Era: [texto, feito 1/0]. null = última Era
export function requisitosEra(B) {
  const C = B?.cidade, era = eraCidade(B), S = CIDADE.eras[era]?.subir; if (!S || !C) return null;
  const l = [];
  // [texto, feito, ícone do prédio, tem, precisa] (André 2026-12-24: o quadro mostra o ícone do prédio com "tem/precisa")
  if (S.casas) { const n = prontos(C, ehCasa); l.push([`Casas ${Math.min(n, S.casas)}/${S.casas}`, n >= S.casas ? 1 : 0, 'casa', n, S.casas]); }
  if (S.grandes) { const n = prontos(C, ehGrande); l.push([`Casas grandes ${Math.min(n, S.grandes)}/${S.grandes}`, n >= S.grandes ? 1 : 0, 'casa_grande', n, S.grandes]); }
  for (const t of prediosDaEra(era)) { const n = prontos(C, (q) => q === t); l.push([CIDADE.predios[t].nome, n ? 1 : 0, t, n, 1]); }
  if (era >= CIDADE.seguraAteEra) l.push(['Fora da zona segura do começo', zonaCidade(B.x, B.z) === 'segura' ? 0 : 1]);
  return l;
}
// o nível do Bônus do clã que a cidade sustenta (André 2026-12-23: "para ter o bônus do nível ele tem que estar com todos os
// prédios exigidos pelo nível... senão a pessoa constrói, remove tudo e dá no mesmo"): o maior nível até o do clã cujos pedidos
// de cada Era de antes (casas, casas grandes e prédios, CIDADE.eras[].subir) estão PRONTOS na cidade agora. Tirar, guardar ou
// resetar prédio faz o bônus cair; sem cidade, vale o nível do clã (Infinity)
export function nivelBonusCidade(B) {
  const C = B?.cidade, nv = eraCidade(B); if (!C) return Infinity; // sem cidade não há o que conferir
  let n = 1;
  for (let e = 1; e < nv; e++) {
    const S = CIDADE.eras[e]?.subir; if (!S) break;
    if ((S.casas && prontos(C, ehCasa) < S.casas) || (S.grandes && prontos(C, ehGrande) < S.grandes)) break;
    if (prediosDaEra(e).some((t) => !prontos(C, (q) => q === t))) break;
    n = e + 1;
  }
  return n;
}
// o que a cidade precisa ter PRONTO para o Bônus do clã valer o nível do clã (André 2026-12-24: "destruí minha cidade e tô
// recolocando... a listinha do que eu precisava colocar para ganhar meu buff de volta"): os pedidos de todas as Eras de antes
// juntos (as mesmas contas do nivelBonusCidade), no formato do quadro da Era: [texto, feito, ícone, tem, precisa]. [] = Era 1
export function requisitosBonusCidade(B) {
  const C = B?.cidade, nv = eraCidade(B); if (!C) return null;
  const antes = CIDADE.eras.slice(1, nv).map((E) => E?.subir).filter(Boolean);
  const casas = Math.max(0, ...antes.map((S) => S.casas | 0)), grandes = Math.max(0, ...antes.map((S) => S.grandes | 0));
  const l = [];
  if (casas) { const n = prontos(C, ehCasa); l.push([`Casas ${Math.min(n, casas)}/${casas}`, n >= casas ? 1 : 0, 'casa', n, casas]); }
  if (grandes) { const n = prontos(C, ehGrande); l.push([`Casas grandes ${Math.min(n, grandes)}/${grandes}`, n >= grandes ? 1 : 0, 'casa_grande', n, grandes]); }
  if (nv > 1) for (const t of prediosDaEra(nv - 1)) { const n = prontos(C, (q) => q === t); l.push([CIDADE.predios[t].nome, n ? 1 : 0, t, n, 1]); }
  return l;
}
// o próximo prédio que falta para a Era (o líder bot constrói este): tipo ou null. Na última Era valem os pedidos da anterior:
// a Capital que ficou sem um deles (pedido novo, como o Totem, ou cidade refeita) constrói, senão perde o Bônus (André 2026-12-25)
function faltaPredioEra(B, menos = []) {
  let era = eraCidade(B); while (era > 1 && !CIDADE.eras[era]?.subir) era--;
  const C = B.cidade, S = CIDADE.eras[era]?.subir; if (!S) return null;
  const tem = (f) => (C.pr || []).filter((p) => f(p.t)).length; // em obra também conta: já vai ficar pronto
  for (const t of prediosDaEra(era)) if (!menos.includes(t) && !tem((q) => q === t)) return t;
  if (S.grandes && !menos.includes('casa_grande') && tem(ehGrande) < S.grandes) return 'casa_grande';
  if (S.casas && !menos.includes('casa') && tem(ehCasa) < S.casas) return 'casa';
  return null;
}

// o próximo prédio que o líder bot faz: o que a Era pede e, com a cidade já na Era do prédio, a Casa do Comércio (André
// 2026-12-23: ela virou pré-requisito da Aldeia para a Vila; quem já tinha passado dela ficava sem, e sem ela não há leilão
// nem Guilda no mundo). Vale para a cidade de qualquer clã bot
function proximoPredioBot(B, menos = []) {
  const t = faltaPredioEra(B, menos); if (t) return t;
  // e a Forja do Clã (André 2026-12-23: ela se constrói como os outros prédios; antes vinha pronta no Nv 4)
  for (const k of ['comercio', 'forja']) {
    const T = CIDADE.predios[k];
    if (T && !menos.includes(k) && eraCidade(B) >= (T.era || 1) && !(B.cidade.pr || []).some((p) => p.t === k)) return k;
  }
  return null;
}

// a obra da vez do líder bot (uma por vez; a do Totem anda junto, por fora) e se ainda há outro prédio além do Totem por fazer
const obraDaVez = (C) => (C.pr || []).find((p) => p.obra > 0 && p.t !== 'totem');
const outroPredioBot = (B) => !!obraDaVez(B.cidade) || !!proximoPredioBot(B, ['totem']);

// o lugar [lx, lz, giro] do prédio t na cidade bot: nos anéis do centro para fora com a porta para o centro; senão de metro em metro
function lugarPredioBot(sim, B, t, guardado = false, auto = false) {
  const raio = raioCidade(B), pode = (lx, lz, r) => !motivoPredio(B, t, lx, lz, r, -1, auto, guardado) && !sim.predioNasPecas(B, retPredio(B.x, B.z, { t, lx, lz, r })); // nem em cima de móvel
  for (let d = 8; d <= raio; d += 2) {
    const n = Math.max(8, Math.round(2 * Math.PI * d / 4));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, lx = Math.round(Math.cos(a) * d), lz = Math.round(Math.sin(a) * d), r = portaParaCentro(lx, lz);
      if (pode(lx, lz, r)) return [lx, lz, r];
    }
  }
  const N = Math.floor(raio), l = []; for (let x = -N; x <= N; x++) for (let z = -N; z <= N; z++) { const d = Math.hypot(x, z); if (d <= raio) l.push([d, x, z]); }
  l.sort((a, b) => a[0] - b[0]);
  for (const [, x, z] of l) for (let q = 0, r = portaParaCentro(x, z); q < 4; q++) if (pode(x, z, (r + q) & 3)) return [x, z, (r + q) & 3];
  return null;
}
// o giro (0 a 3) que vira a porta (+z do modelo) para o centro da cidade (André 2026-12-18: "as portas estão contra")
export const portaParaCentro = (lx, lz) => ((Math.round(Math.atan2(-lx, -lz) / (Math.PI / 2)) % 4) + 4) % 4;
// o retângulo (x0, z0, x1, z1) do prédio p da cidade de centro (x, z); null se o tipo não existe
export function retPredio(x, z, p) {
  const T = CIDADE.predios[p?.t], M = T && MODELOS_VILA[T.m]; if (!M) return null;
  const e = T.esc || 1, w = (M.lw || M.w || 2 * (M.r || 1)) * e, d = (M.ld || M.d || 2 * (M.r || 1)) * e, vira = (p.r | 0) & 1, hw = (vira ? d : w) / 2, hd = (vira ? w : d) / 2;
  return { x0: x + p.lx - hw, z0: z + p.lz - hd, x1: x + p.lx + hw, z1: z + p.lz + hd };
}
// o material que ainda falta numa obra (p.f { madeira: n, pedra: n }); obra com falta não anda (André 2026-12-18)
function faltaLida(f) {
  const o = {};
  for (const k of Object.keys(CIDADE.itemDe)) { const v = Math.ceil(num(f[k], 0, 1e4)); if (v > 0) o[k] = v; }
  return Object.keys(o).length ? { f: o } : {};
}
export const faltaObra = (p) => !!(p?.f && Object.keys(p.f).length);
// quando cada obra fica pronta (ms; sem entrada = esperando material): toda obra com material anda 1 h por passo de hora
// (passoCidades), todas juntas; a placa em cima da obra mostra "Fica pronta às HH:MM" (André 2026-12-18)
export function fimObras(C) {
  const fim = new Map();
  for (const [i, p] of (C.pr || []).entries()) { if (!(p.obra > 0) || faltaObra(p)) continue; fim.set(i, (C.t || Date.now()) + Math.ceil(p.obra) * HORA); }
  return fim;
}

// a cidade não fica em cima de veio (André 2026-12-17: "nunca em cima de ferro, cobre ou pedra"; árvore pode)
const semVeio = (x, z, r = CLA.base.pegada) => !(MAPA_CLAREIRA.veios || []).some((v) => Math.abs(v.x - x) < r && Math.abs(v.z - z) < r);

export const raioCidade = (B) => CIDADE.raio[eraCidade(B)];
// até onde a cidade chega de verdade: a terra dela ou o canto do prédio mais longe do meio. O raio final caiu de 60 para 45 m
// (André 2026-12-24) e o prédio que já estava além dele fica onde está, com o chão nivelado embaixo e sem vizinha em cima
export const raioUsado = (B) => {
  let r = raioCidade(B);
  for (const p of B.cidade?.pr || []) { const R = retPredio(0, 0, p); if (R) r = Math.max(r, Math.hypot(Math.max(-R.x0, R.x1), Math.max(-R.z0, R.z1))); }
  return Math.ceil(r);
};
const chaoEm = (x, z) => Math.max(0, alturaMontanha(x, z));
// por que o prédio t não pode ficar em (lx, lz) girado r (lx, lz a partir do centro da cidade B) ('' = pode). Mesma conta
// para o jogador (o app mostra a sombra verde ou vermelha com ela) e para o líder bot
// auto: o servidor pondo sozinho o prédio fixo (o Armazém, garantirArmazem): vale até com a Casa do Governador em obra
// guardado: volta um prédio guardado (C.gd): não é prédio novo, então o limite de prédios não conta
export function motivoPredio(B, t, lx, lz, r = 0, sem = -1, auto = false, guardado = false) {
  const T = CIDADE.predios[t]; if (!T) return 'Prédio desconhecido';
  const C = B.cidade, era = eraCidade(B);
  if (T.fixo && sem < 0 && !auto) return `${T.nome}: já vem com a cidade (mude de lugar com Mover)`;
  if (C?.gov && !auto) return 'Termine a Casa do Governador primeiro';
  if ((T.era || 1) > era) return `${T.nome}: só a partir da Era ${CIDADE.eras[T.era].nome}`;
  if ((C?.pr?.length || 0) + (C?.gd?.length || 0) >= CIDADE.predioMax && sem < 0 && !guardado) return 'A cidade já tem prédios demais'; // os guardados também contam
  if (T.unico && (C?.pr || []).some((o, i) => o.t === t && i !== sem)) return `A cidade já tem um ${T.nome}`; // o Totem: um por cidade
  const R = retPredio(B.x, B.z, { t, lx, lz, r }), raio = raioCidade(B);
  for (const [px, pz] of [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1]]) if (Math.hypot(px - B.x, pz - B.z) > raio) return `Fora da terra da cidade (${raio} m do centro)`;
  const cruza = (A, o, f = 0) => A.x0 < o.x1 + f && A.x1 > o.x0 - f && A.z0 < o.z1 + f && A.z1 > o.z0 - f;
  if (cruza(R, retGovernador(B.x, B.z))) return 'Em cima da Casa do Governador';
  for (const [i, o] of (C?.pr || []).entries()) if (i !== sem && cruza(R, retPredio(B.x, B.z, o), 1)) return 'Em cima de outro prédio';
  return motivoTerreno(R);
}
// o que o terreno não deixa no retângulo R (veio, pedra, estrada, água, chão torto), à parte da planta da cidade: também vale
// sozinho para o prédio que ficou além do raio quando a cidade muda de lugar (tirarDaEstrada)
function motivoTerreno(R) {
  for (const v of MAPA_CLAREIRA.veios || []) if (v.x > R.x0 - 1.5 && v.x < R.x1 + 1.5 && v.z > R.z0 - 1.5 && v.z < R.z1 + 1.5) return 'Em cima de um veio de minério';
  for (const o of MAPA_CLAREIRA.rochas || []) if (o.x > R.x0 - 2 && o.x < R.x1 + 2 && o.z > R.z0 - 2 && o.z < R.z1 + 2) return 'Tem pedra grande no meio';
  if (estradaNoRet(R)) return 'Em cima da estrada: a estrada fica livre para todo mundo passar'; // André 2026-12-23 (base.js estradaNoRet)
  if (aguaNoRet(R)) return 'Aqui é água: nada pode ficar dentro da água'; // André 2026-12-24 (base.js aguaNoRet)
  const alt = [];
  for (const [px, pz] of [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1], [(R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2]]) {
    alt.push(chaoEm(px, pz));
  }
  if (Math.max(...alt) - Math.min(...alt) > CIDADE.inclina) return 'O chão é torto demais aqui';
  return '';
}
// a forja que o clã tinha pronta no Nv 4 (B.forjaP, só mudava de lugar) vira o prédio 'forja' da cidade, pronto, no mesmo lugar
// (André 2026-12-23: a forja agora se constrói como os outros prédios; quem já tinha segue com a dele). Uma vez por cidade (C.fj).
// Clã abaixo do Nv 4 ou com a forja a mais já tirada: nada. true = pôs agora
export function migrarForja(B) {
  const C = B?.cidade; if (!C || C.fj) return false;
  C.fj = 1;
  const tinha = nvBase(B.nv) >= 4 && !B.forjaFora, [fl, fz] = Array.isArray(B.forjaP) ? B.forjaP : CIDADE.governador.forja;
  delete B.forjaP; delete B.forjaFora;
  if (!tinha || C.pr.some((p) => p.t === 'forja') || (C.gd || []).some((p) => p.t === 'forja')) return !!tinha;
  C.pr.push({ t: 'forja', lx: Math.round(fl), lz: Math.round(fz), r: 0 });
  return true;
}

// a rua pintada que já caía dentro de prédio (André 2026-12-24: dentro da taverna dava para pintar pedra) sai uma vez por cidade (C.lp);
// depois disso pintarChaoCidade não deixa mais. Mexe só no chão pintado (C.chao quadrados de 2 m, C.pin pincel); true = tirou algo
export function limparChaoDePredios(B) {
  const C = B?.cidade; if (!C || C.lp) return false;
  C.lp = 1;
  if (!C.chao && !C.pin) return false;
  const preds = [retGovernador(B.x, B.z), ...(C.pr || []).map((o) => retPredio(B.x, B.z, o))].filter(Boolean), g = CIDADE.chao.grade;
  const dentro = (x, z) => preds.some((o) => x > o.x0 + 0.15 && x < o.x1 - 0.15 && z > o.z0 + 0.15 && z < o.z1 - 0.15);
  const n0 = (C.chao?.length || 0) + (C.pin?.length || 0);
  if (C.chao) { C.chao = C.chao.filter((o) => !dentro(B.x + o[0] * g, B.z + o[1] * g)); if (!C.chao.length) delete C.chao; }
  if (C.pin) { C.pin = C.pin.filter((o) => !dentro(B.x + o[0], B.z + o[1])); if (!C.pin.length) delete C.pin; }
  return n0 !== (C.chao?.length || 0) + (C.pin?.length || 0);
}

// o prédio p sem o lugar (lx, lz, giro; mv é da mudança de lugar): como ele fica guardado (C.gd)
const semLugar = ({ lx, lz, r, mv, ...g }) => g;
// guarda todo prédio da cidade C, na ordem da cidade (o primeiro de cada tipo segue o primeiro: é o que farma);
// devolve quantos
// ficam: os tipos de `ficam` (o arrumar mantém o Armazém e a forja no lugar e arruma o resto; o Resetar guarda tudo)
function guardarTodos(C, ficam = []) {
  const sai = C.pr.filter((p) => !ficam.includes(p.t));
  if (!sai.length) return 0;
  C.pr.splice(0, C.pr.length, ...C.pr.filter((p) => ficam.includes(p.t)));
  (C.gd ||= []).push(...sai.map(semLugar));
  return sai.length;
}

// os NPCs de ofício de um tipo de prédio da cidade: [[funcao, x, z, giro]] (a Ferraria, a Vendinha e o Estábulo têm um,
// CIDADE.predios[].funcao/npc; a Casa do Comércio tem vários, npcs)
export const oficiosDoPredio = (T) => T?.npcs || (T?.funcao && T.npc ? [[T.funcao, T.npc[0], T.npc[1], 0]] : []);
export const Cidade = {
  // o cofre de um clã pela chave da base: { tem, pagar(n), receber(n), log(txt, v) } ou null (líder de jogador fora do jogo)
  cofreDaCidade(B) {
    if (!B) return null;
    if (String(B.k).startsWith('n')) {
      const E = this.clasNpc?.[String(B.k).slice(1)]; if (!E) return null;
      return { tem: E.cofre | 0, pagar: (n) => ((E.cofre | 0) >= n ? ((E.cofre -= n), true) : false), receber: (n) => { E.cofre = (E.cofre | 0) + n; }, log: (t, v) => E.log && this.logCla?.(E, t, v) };
    }
    const j = [...(this.jogadores?.values?.() || [])].find((o) => !o.bot && o.conta === B.dono && o.prog?.cla), c = j?.prog?.cla; if (!c) return null;
    return { tem: c.cofre | 0, pagar: (n) => ((c.cofre | 0) >= n ? ((c.cofre -= n), (j.progSujo = true), true) : false), receber: (n) => { c.cofre = (c.cofre | 0) + n; j.progSujo = true; }, log: (t, v) => Array.isArray(c.log) && this.logCla?.(c, t, v) };
  },
  // o Baú do Clã do dono da cidade B (no Armazém): o do jogador (mesmo com ele fora do jogo) ou o do clã bot. null = sem baú
  bauDaCidade(B) {
    if (!B) return null;
    if (String(B.k)[0] === 'n') { const E = this.clasNpc?.[String(B.k).slice(1)]; return E ? this.bauDoCla?.({ bot: true, E }) || null : null; }
    return this.bauDoCla?.({ conta: B.dono }) || null;
  },
  // os Totens das cidades prontos (CIDADE.predios.totem; André 2026-12-19): destinos de teleporte para a raça da cidade
  // (Simulacao.irTotem). id 'c:' + chave da base
  totensCidade() {
    const l = [];
    for (const B of Object.values(this.basesCla || {})) {
      const C = B.cidade; if (!C || C.gov) continue;
      const p = (C.pr || []).find((o) => o.t === 'totem' && !(o.obra > 0)); if (!p) continue;
      l.push({ id: 'c:' + B.k, nome: `Cidade ${B.n}`, x: B.x + p.lx, z: B.z + p.lz, raca: B.raca || 'chama', k: B.k, cidade: 1 });
    }
    return l;
  },
  // os que recebem quem é da raça `raca` (a mesma regra do irTotem: só a mesma raça vai até um Totem da cidade)
  totensCidadeDe(raca) { return this.totensCidade().filter((t) => t.raca === raca); },
  // a taxa para ir de `de` ao totem da cidade t: o preço pela distância dos totens (taxaTotem), que vai para o cofre do clã
  // dono; o próprio clã vai de graça
  taxaTotemCidade(j, de, t) { return this.baseDe?.(j)?.k === t.k ? 0 : taxaTotem(de, t); },
  // o NPC de ofício de um prédio pronto da cidade (CIDADE.predios[].funcao/npc: a Ferraria, a Vendinha e o Estábulo, André
  // 2026-12-19) a até m metros de (x, z): { B, C, p } ou null. Vale para qualquer um, de qualquer clã
  // A Casa do Comércio (André 2026-12-21) tem vários: CIDADE.predios[].npcs = [[funcao, x, z, giro]]. funcao pode ser uma
  // lista (o mais perto de qualquer uma delas); a resposta diz qual (f) e onde ele fica (x, z)
  oficioCidadePerto(x, z, funcao, m) {
    const quer = Array.isArray(funcao) ? funcao : [funcao];
    let melhor = null, md = m;
    for (const B of Object.values(this.basesCla || {})) {
      const C = B.cidade; if (!C || Math.hypot(B.x - x, B.z - z) > 80) continue;
      for (const p of C.pr || []) {
        const T = CIDADE.predios[p.t]; if (!T || p.obra > 0) continue;
        for (const [f, nx, nz] of oficiosDoPredio(T)) {
          if (!quer.includes(f)) continue;
          const [qx, qz] = naPeca({ x: B.x + p.lx, z: B.z + p.lz, ry: (p.r | 0) * Math.PI / 2 }, nx, nz), d = Math.hypot(qx - x, qz - z);
          if (d <= md) { md = d; melhor = { B, C, p, f, x: qx, z: qz }; }
        }
      }
    }
    return melhor;
  },
  // todos os NPCs de ofício que atendem a raça `raca` (André 2026-12-24: "em vez de ir para a minha vila vender, eu vendo na do
  // lado... tem que ser do meu lado, Chama"): os prédios prontos das cidades de clã dessa raça e os NPCs das vilas do começo
  // que ficam na terra dela. funcoes: 'ferreiro' (compra e conserta), 'loja', 'leilao', 'alquimia', 'mural'.
  // [{ f, x, z (onde ficar, na frente do NPC), porta ({ x, z } na frente do prédio de entrar, ou null), k (cidade), nome }]
  oficiosDaRaca(raca, funcoes) {
    const l = [];
    for (const n of this.mapa.npcs || []) {
      const f = funcoes.find((q) => (q === 'ferreiro' ? (n.acoes || []).includes('consertar') : n.funcao === q)); if (!f) continue;
      const T = territorioDe(n.x, n.z); if (T && T !== 'livre' && T !== raca) continue;
      l.push({ f, x: n.x, z: n.z, porta: null, k: null, nome: n.nome });
    }
    for (const B of Object.values(this.basesCla || {})) {
      if ((B.raca || 'chama') !== raca || !B.cidade || B.cidade.gov) continue;
      for (const p of B.cidade.pr || []) {
        const T = CIDADE.predios[p.t]; if (!T || p.obra > 0) continue;
        const P = { x: B.x + p.lx, z: B.z + p.lz, ry: (p.r | 0) * Math.PI / 2 }, D = CIDADE.dentro?.[T.m];
        for (const [f, nx, nz, giro] of oficiosDoPredio(T)) {
          if (!funcoes.includes(f)) continue;
          const d = D ? 1.6 : 2.6, [x, z] = naPeca(P, nx + Math.sin(giro || 0) * d, nz + Math.cos(giro || 0) * d); // na frente dele (o balcão da Vendinha fica no meio)
          const q = D && naPeca(P, 0, D.z + 1.5);
          l.push({ f, x, z, porta: q ? { x: q[0], z: q[1] } : null, k: B.k, nome: `${T.nome} da cidade ${B.n || ''}`.trim() });
        }
      }
    }
    return l;
  },
  // os bancos da cidade (praça e taverna prontas, cidade viva parte 4): [{ x, z, ry }] no mundo; quem senta olha para ry
  bancosCidade(B) {
    const l = [];
    for (const p of B.cidade?.pr || []) {
      const T = CIDADE.predios[p.t]; if (!T || p.obra > 0) continue;
      const P = { x: B.x + p.lx, z: B.z + p.lz, ry: (p.r | 0) * Math.PI / 2 };
      for (const [mm, qx, qz, qry] of [...(T.bancos || []), ...(T.dentro?.moveis || [])]) {
        if (mm === 'banco') { const [x, z] = naPeca(P, qx, qz); l.push({ x, z, ry: P.ry + qry }); }
        if (mm === 'mesa') { const [mx, mz] = naPeca(P, qx, qz), M = { x: mx, z: mz, ry: P.ry + qry }; for (const [a, b, f] of CIDADE.sentar.mesa) { const [x, z] = naPeca(M, a, b); l.push({ x, z, ry: M.ry + f, mesa: 1 }); } } // os bancos da mesa, de frente para o tampo
        if (mm === 'mesas_bar') { const [mx, mz] = naPeca(P, qx, qz); for (const L of banquinhosBar({ x: mx, z: mz, ry: P.ry + qry })) l.push({ x: L.x, z: L.z, ry: L.ry, mesa: 1 }); } // a Taverna: os banquinhos do balcão e das mesinhas
        if (mm === 'mesa_cla') { const [mx, mz] = naPeca(P, qx, qz); for (const L of lugaresMesa({ x: mx, z: mz, ry: P.ry + qry })) l.push({ x: L.x, z: L.z, ry: L.ry, mesa: 1 }); } // a Mesa do Clã na Taverna: os 8 lugares do jantar
      }
    }
    return l;
  },
  // Sentar no banco mais perto (pack acao 'cidadeSentar'; r 'sai' = levantar): o app põe o herói sentado (jantar.gd, o mesmo
  // jeito da Mesa do Clã) e os outros veem kk_banco. Andar para longe levanta (passoBanco)
  sentarCidade(j, r, aviso) {
    if (r === 'sai') { if (j.banco) { j.banco = null; this.evento?.({ t: 'jantarSentar', para: j.id, sai: 1 }); } return; }
    if (j.veiculo || j.montado || j.mesaSent) return aviso('Desça primeiro');
    let melhor = null, d0 = CIDADE.sentar.perto;
    for (const B of Object.values(this.basesCla || {})) {
      if (!B.cidade || Math.hypot(B.x - j.x, B.z - j.z) > 80) continue;
      for (const b of this.bancosCidade(B)) {
        const d = Math.hypot(b.x - j.x, b.z - j.z);
        if (d < d0 && ![...(this.jogadores?.values?.() || [])].some((o) => o !== j && o.banco && Math.hypot(o.banco.x - b.x, o.banco.z - b.z) < 0.3)) { melhor = b; d0 = d; }
      }
    }
    if (!melhor) return aviso('Chegue perto de um banco livre');
    j.banco = { x: melhor.x, z: melhor.z, ry: +melhor.ry.toFixed(3), ...(melhor.mesa ? { mesa: 1 } : {}) };
    this.evento?.({ t: 'jantarSentar', para: j.id, x: j.banco.x, z: j.banco.z, ry: j.banco.ry, banco: melhor.mesa ? 2 : 1 });
  },
  // sentado no banco: levanta se morreu ou saiu de perto (a cada passo do jogador, simulacao.js)
  passoBanco(j) {
    if (j.banco && (j.morto || Math.hypot(j.banco.x - j.x, j.banco.z - j.z) > CIDADE.sentar.solta)) { j.banco = null; this.evento?.({ t: 'jantarSentar', para: j.id, sai: 1 }); }
    if (j.banco) j.anim = j.banco.mesa ? 'kk_sentado' : 'kk_banco'; // na mesa: as mãos no tampo, como na Mesa do Clã
  },
  // a cidade da base B (cria na hora para a base que ainda não tem)
  cidadeDe(B) {
    if (!B) return null;
    if (!B.cidade) B.cidade = lerCidade({});
    migrarForja(B);
    return B.cidade;
  },
  // construção na hora da conta de teste do André (CONTA_TESTE.cidadeJa, André 2026-12-19: "tudo que for da cidade deixa
  // Instant... quando eu quiser jogar normal eu desfaço"): com ele no jogo, a Casa do Governador com o material entregue e
  // toda obra sem material faltando ficam prontas na hora. Os outros jogadores e os bots: tempo normal
  // toda cidade tem o Armazém (CIDADE.predios.armazem, André 2026-12-19): a que ainda não tem ganha um no primeiro lugar livre em
  // volta da Casa do Governador (do lado, de frente para o centro). Pronto na hora e de graça; true = pôs agora
  garantirArmazem(B) {
    const C = B?.cidade; if (!C || !CIDADE.predios.armazem) return false;
    if (C.pr.some((p) => p.t === 'armazem') || (C.gd || []).some((p) => p.t === 'armazem')) { if (!C.am) C.am = 1; return false; } // já tem (ou está guardado no martelo)
    if (C.am) return false; // a cidade já recebeu o dela uma vez: se não tem, é porque o dono tirou (Resetar); volta pelo martelo
    const raio = raioCidade(B), sem = (lx, lz, r) => !motivoPredio(B, 'armazem', lx, lz, r, -1, true) && !this.predioNasPecas?.(B, retPredio(B.x, B.z, { t: 'armazem', lx, lz, r }));
    for (let d = 20; d <= raio; d += 2) { // a 20 m: sobra uma rua entre a Casa do Governador e as caixas da frente
      const n = Math.max(12, Math.round(2 * Math.PI * d / 3));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI, lx = Math.round(Math.cos(a) * d), lz = Math.round(Math.sin(a) * d), r = portaParaCentro(lx, lz);
        if (!sem(lx, lz, r)) continue;
        C.pr.push({ t: 'armazem', lx, lz, r }); C.am = 1;
        this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.avisarBases?.();
        return true;
      }
    }
    return false;
  },
  // prédio que ficou em cima da estrada antes da regra (motivoPredio, André 2026-12-23: "Mudar de lugar sozinho"): vai de graça
  // e na hora para o lugar livre mais perto dele na mesma cidade (do mesmo jeito para cidade de jogador e de bot); sem lugar,
  // vai para os guardados (C.gd, volta pelo martelo: nada se perde). Uma vez por cidade a cada início do servidor; quantos mudou
  // mudou: a cidade acabou de mudar de lugar (deslocarBase, André 2026-12-24: "quando a gente move a base, move a cidade já
  // completa ou vai ter que refazer?"): vale na hora e para tudo o que o lugar novo não deixa (água, pedra, veio, chão torto)
  tirarDaEstrada(B, mudou = false) {
    const C = B?.cidade; if (!C?.pr?.length) return 0;
    const vistas = (this.semEstradaVistas ||= new Set()); if (vistas.has(B.k) && !mudou) return 0; vistas.add(B.k);
    const raio = raioCidade(B); let n = 0;
    for (let i = C.pr.length - 1; i >= 0; i--) {
      const p = C.pr[i], T = CIDADE.predios[p.t]; if (!T || !(estradaNoRet(retPredio(B.x, B.z, p)) || (mudou && motivoTerreno(retPredio(B.x, B.z, p))))) continue;
      const lugares = [];
      for (let lx = -raio; lx <= raio; lx++) for (let lz = -raio; lz <= raio; lz++) if (Math.hypot(lx, lz) <= raio - 2) lugares.push([lx, lz, (lx - p.lx) ** 2 + (lz - p.lz) ** 2]);
      lugares.sort((a, b) => a[2] - b[2]);
      let novo = null;
      for (const [lx, lz] of lugares) {
        for (const r of T.semGiro ? [0] : [p.r | 0, portaParaCentro(lx, lz)]) {
          if (!motivoPredio(B, p.t, lx, lz, r, i, true, true) && !this.predioNasPecas?.(B, retPredio(B.x, B.z, { t: p.t, lx, lz, r }))) { novo = { lx, lz, r }; break; }
        }
        if (novo) break;
      }
      if (novo) { Object.assign(p, novo); if (T.chao) this.calcadaPredio(B, novo.lx, novo.lz, T.chao); }
      else (C.gd ||= []).push(semLugar(C.pr.splice(i, 1)[0]));
      console.log(`[cidade] ${B.n || B.k}: ${T.nome} ${mudou ? 'não cabia no lugar novo e foi' : 'saiu de cima da estrada'} ${novo ? `para ${B.x + novo.lx},${B.z + novo.lz}` : '(guardado: sem lugar livre)'}`);
      n++;
    }
    if (n && !mudou) { this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.avisarBases?.(); } // mudou: quem mudou a cidade refaz e avisa no fim
    return n;
  },
  // cidade que caiu na água com o mapa novo (André 2026-12-23, app 5673: "as bases ficaram todas no oceano... ou programa pra
  // esses desgraçados trocarem as bases de lugar ou vc mesmo muda"): uma vez por cidade a cada início do servidor, a cidade
  // em cima de mar ou lago muda inteira (deslocarBase: lotes, peças, horta, baús e prédios vão juntos), de
  // graça e sem contar como mudança. Clã bot: o lugar de fundar de sempre, em volta da vila da raça; jogador: a terra firme
  // válida mais perto de onde estava. Sem lugar: fica e tenta no próximo início.
  tirarDoMar(B) {
    if (!B || !gradeDoMundo()) return false;
    const vistas = (this.semMarVistas ||= new Set()); if (vistas.has(B.k)) return false; vistas.add(B.k);
    const outras = Object.values(this.basesCla || {}).filter((o) => o.k !== B.k);
    if (!cidadeNaAgua(B.x, B.z)) return false; // mar ou lago embaixo (a beira d'água de antes fica)
    const casa = B.k[0] === 'n' ? (RACAS[B.raca]?.casa || (B.raca === 'geada' ? { x: 73, z: 559 } : { x: -6, z: 1 })) : { x: B.x, z: B.z };
    const p = acharLugarBase(casa.x, casa.z, B.raca, outras, 1500, (x, z) => !motivoZonaCidade(eraCidade(B), x, z));
    const de = `${B.x},${B.z}`;
    if (!p) { console.log(`[cidade] ${B.n || B.k}: está na água (${de}) e não achou terra firme livre`); return false; }
    this.deslocarBase(B, p.x, p.z);
    console.log(`[cidade] ${B.n || B.k}: saiu da água (${de}) para ${p.x},${p.z}`);
    this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.avisarBases?.();
    return true;
  },
  // cidade com a terra em cima de uma fazenda de plantio (fazendaPerto, André 2026-12-24: "se tiver, tanto da Clareira quanto
  // do Juncal, tem que remover... puxa ela para algum canto"): igual ao tirarDoBoss, uma vez por cidade a cada início do
  // servidor ela muda inteira, de graça e sem contar como mudança. Clã bot: o lugar de fundar de sempre, em volta da vila
  // da raça; jogador: o lugar válido mais perto de onde estava. Sem lugar: fica e tenta no próximo início
  tirarDaFazenda(B) {
    if (!B || !gradeDoMundo()) return false;
    const vistas = (this.semFazendaVistas ||= new Set()); if (vistas.has(B.k)) return false; vistas.add(B.k);
    if (!fazendaPerto(B.x, B.z)) return false;
    const outras = Object.values(this.basesCla || {}).filter((o) => o.k !== B.k);
    const casa = B.k[0] === 'n' ? (RACAS[B.raca]?.casa || (B.raca === 'geada' ? { x: 73, z: 559 } : { x: -6, z: 1 })) : { x: B.x, z: B.z };
    const p = acharLugarBase(casa.x, casa.z, B.raca, outras, 1500, (x, z) => !motivoZonaCidade(eraCidade(B), x, z));
    const de = `${B.x},${B.z}`;
    if (!p) { console.log(`[cidade] ${B.n || B.k}: está em cima da fazenda (${de}) e não achou lugar livre`); return false; }
    this.deslocarBase(B, p.x, p.z);
    console.log(`[cidade] ${B.n || B.k}: saiu de cima da fazenda (${de}) para ${p.x},${p.z}`);
    this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.avisarBases?.();
    return true;
  },
  // cidade que ficou perto da arena de um boss de mundo antes da regra (bossPerto, André 2026-12-24: "tem uma vila...
  // praticamente em cima do boss... não pode"): igual ao tirarDoMar, uma vez por cidade a cada início do servidor ela muda
  // inteira, de graça e sem contar como mudança. Clã bot: o lugar de fundar de sempre, em volta da vila da raça; jogador: o
  // lugar válido mais perto de onde estava. Sem lugar: fica e tenta no próximo início
  tirarDoBoss(B) {
    if (!B || !gradeDoMundo()) return false;
    const vistas = (this.semBossVistas ||= new Set()); if (vistas.has(B.k)) return false; vistas.add(B.k);
    if (!bossPerto(B.x, B.z)) return false;
    const outras = Object.values(this.basesCla || {}).filter((o) => o.k !== B.k);
    const casa = B.k[0] === 'n' ? (RACAS[B.raca]?.casa || (B.raca === 'geada' ? { x: 73, z: 559 } : { x: -6, z: 1 })) : { x: B.x, z: B.z };
    const p = acharLugarBase(casa.x, casa.z, B.raca, outras, 1500, (x, z) => !motivoZonaCidade(eraCidade(B), x, z));
    const de = `${B.x},${B.z}`;
    if (!p) { console.log(`[cidade] ${B.n || B.k}: está perto de boss (${de}) e não achou lugar livre`); return false; }
    this.deslocarBase(B, p.x, p.z);
    console.log(`[cidade] ${B.n || B.k}: saiu de perto do boss (${de}) para ${p.x},${p.z}`);
    this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.avisarBases?.();
    return true;
  },
  obrasJa(B) {
    if (!CONTA_TESTE.cidadeJa || B.k[0] === 'n' || !B.cidade) return false;
    if (![...(this.jogadores?.values?.() || [])].some((j) => !j.bot && j.testador && j.conta === B.dono)) return false;
    const C = B.cidade; let feito = false;
    if (C.gov?.fim) { this.govPronta(B); feito = true; }
    for (const p of C.pr || []) if (p.obra > 0 && !faltaObra(p)) { delete p.obra; delete p.mv; delete p.f; feito = true; }
    if (feito) { this.salvarBases?.(); this.avisarBases?.(); }
    return feito;
  },
  obrasJa(B) {
    if (!CONTA_TESTE.cidadeJa || B.k[0] === 'n' || !B.cidade) return false;
    if (![...(this.jogadores?.values?.() || [])].some((j) => !j.bot && j.testador && j.conta === B.dono)) return false;
    const C = B.cidade; let feito = false;
    if (C.gov?.fim) { this.govPronta(B); feito = true; }
    for (const p of C.pr || []) if (p.obra > 0 && !faltaObra(p)) { delete p.obra; delete p.mv; delete p.c; delete p.f; feito = true; }
    if (feito) { this.salvarBases?.(); this.avisarBases?.(); }
    return feito;
  },
  // uma hora da cidade B: as obras com material andam uma hora (todas juntas, André 2026-12-18: "não é pra ser em fila") e o
  // farm de cada tipo de prédio pronto junta no prédio (p.ac), até CIDADE.farm.teto. true = alguma obra ficou pronta
  horaCidade(B) {
    const C = B.cidade; let pronta = false;
    for (const p of C.pr || []) { if (!(p.obra > 0) || faltaObra(p)) continue; p.obra = r2(p.obra - 1); if (p.obra <= 0) { delete p.obra; delete p.mv; delete p.c; pronta = true; } }
    for (const [i, , n] of farmCidade(C)) { const p = C.pr[i]; p.ac = Math.min(CIDADE.farm.teto, (p.ac | 0) + n); }
    return pronta;
  },
  // colher o farm guardado no prédio i (acao 'cidadeColher' { i }): só o dono, perto do prédio, para a mochila (o que não cabe
  // fica no prédio)
  colherFarm(j, B, i, aviso = () => {}) {
    const C = this.cidadeDe(B), p = C?.pr?.[i | 0], T = p && CIDADE.predios[p.t], k = farmDe(p);
    if (!T?.farm || !k) return aviso('Esse prédio não farma');
    if (!(p.ac > 0)) return aviso(`${T.nome}: nada para colher ainda`);
    const R = retPredio(B.x, B.z, p), perto = CIDADE.farm.perto;
    if (!R || j.x < R.x0 - perto || j.x > R.x1 + perto || j.z < R.z0 - perto || j.z > R.z1 + perto) return aviso(`Chegue perto do ${T.nome} para colher`);
    const L = j.prog.mochila; let q = p.ac;
    for (; q > 0; q--) { const f = L.map((o) => (o ? { ...o } : null)); if (guardar(f, { k, n: q })) { L.splice(0, L.length, ...f); break; } }
    if (!q) return aviso('Mochila cheia');
    p.ac -= q; if (!p.ac) delete p.ac;
    j.progSujo = true; this.avisarProg?.(j); if (this.avisarBasesDado) this.avisarBasesDado(); else { this.salvarBases?.(); this.avisarBases?.(); } // só o número do farm muda (avisarBasesDado)
    aviso(`Colheu ${q} ${ITENS[k]?.nome?.toLowerCase() || k}` + (p.ac ? ` (ficaram ${p.ac}: mochila cheia)` : ''));
    return true;
  },
  // de minuto em minuto (o passo do clã em simulacao.js): as horas que passaram, com o dono no jogo ou não (André 2026-12-20: "esse
  // farm é 24 horas por dia")
  passoCidades(agora = Date.now()) {
    return this.juntarAvisosBases ? this.juntarAvisosBases(() => this.passoCidadesJunto(agora)) : this.passoCidadesJunto(agora);
  },
  passoCidadesJunto(agora) {
    let salvar = false;
    for (const B of Object.values(this.basesCla || {})) {
      const C = this.cidadeDe(B);
      if (this.garantirArmazem(B)) salvar = true;
      if (this.tirarDoMar(B)) salvar = true;
      if (this.tirarDoBoss(B)) salvar = true;
      if (this.tirarDaFazenda(B)) salvar = true;
      if (this.tirarDaEstrada(B)) salvar = true;
      this.arrumarUmaVez(B);
      this.limparPracasUmaVez(B);
      this.obrasJa(B);
      if (C.ouro > 0) { const cf = this.cofreDaCidade(B); if (cf) { cf.receber(C.ouro); delete C.ouro; salvar = true; } } // os cavalos vendidos com o dono fora
      const bau = this.bauDaCidade(B);
      if (C.dev && bau) { // o armazém da cidade antiga volta para o Baú do Clã (o que não cabe fica para a próxima)
        for (const [k, n] of Object.entries(C.dev)) { const f = Array.isArray(bau.itens) ? bau.itens.map((o) => (o ? { ...o } : null)) : null; if (f && guardar(f, { k, n })) { bau.itens.splice(0, bau.itens.length, ...f); delete C.dev[k]; this.mexeuBau?.(bau); } }
        if (!Object.keys(C.dev).length) delete C.dev;
        salvar = true;
      }
      const ate = agora;
      if (C.gov) { // a Casa do Governador em obra (a obra termina mesmo com o líder fora)
        C.t = Math.max(C.t, ate);
        if (C.gov.fim && C.gov.fim <= agora) { this.govPronta(B); salvar = true; }
        continue;
      }
      if (ate - C.t < HORA) { if (ate < C.t) C.t = ate; continue; } // de hora em hora
      let n = Math.floor((ate - C.t) / HORA), pronta = false;
      if (n > CIDADE.farm.maxH) { C.t = ate - CIDADE.farm.maxH * HORA; n = CIDADE.farm.maxH; } // save muito velho: só as últimas maxH horas
      for (let i = 0; i < n; i++) { if (this.horaCidade(B)) pronta = true; C.t += HORA; }
      if (pronta) this.avisarBases?.(); // obra pronta: o desenho da base muda
      else if (farmCidade(C).length) (this.avisarBasesDado || this.avisarBases)?.call(this); // o farm juntou: só o número (avisarBasesDado)
      salvar = true;
    }
    if (this.passoCidadesNpc(agora)) salvar = true;
    if (salvar) this.salvarBases?.();
  },
  // o líder bot cuidando da cidade (parte do "cuidar do clã"; nenhuma regra nova para os outros bots): a Casa do Governador,
  // os prédios que a próxima Era pede e, quando a cidade parou na Aldeia por estar na zona segura, muda para a zona de risco
  // mais perto (a mesma mudança do jogador: a 1ª grátis, depois CLA.base.mudar.ouro do cofre e só a cada N dias)
  passoCidadesNpc(agora = Date.now()) {
    let mudou = false;
    for (const C of CLAS_NPC) {
      const E = this.clasNpc?.[C.id], B = this.baseDoClaNpc?.(C); if (!E || !B?.cidade) continue;
      const Cd = B.cidade, era = eraCidade(B);
      if (Cd.gov) { if (this.govBotEntrega(B, E, C, agora)) mudou = true; continue; } // primeiro a Casa do Governador
      // o líder bot colhe o farm guardado nos prédios para o baú do clã (o jogador colhe indo lá; o que não cabe fica no prédio)
      // até `farm.bauBot` de cada item no baú, para não tomar os lugares dele. (Até 25/12 nunca colhia: o E.bau é a própria lista)
      if (Array.isArray(E.bau)) for (const p of Cd.pr || []) {
        const k = !(p.obra > 0) && p.ac > 0 && farmDe(p), q = k ? Math.min(p.ac, CIDADE.farm.bauBot - contar(E.bau, k)) : 0; if (!(q > 0)) continue;
        const n = guardarQueCabe(E.bau, { k, n: q }); if (!n) continue;
        p.ac -= n; if (!(p.ac > 0)) delete p.ac;
        mudou = true;
      }
      if (this.obraBotCidade(B, E, C, agora)) mudou = true;
      // mudar para a zona de risco: só quando a cidade já tem todos os prédios e só a zona segura segura ela
      const R = requisitosEra(B), M = CLA.base.mudar;
      if (!R || era < CIDADE.seguraAteEra || zonaCidade(B.x, B.z) !== 'segura' || R.slice(0, -1).some((q) => !q[1])) continue;
      if ((B.mudou | 0) && B.mudouEm && agora - B.mudouEm < M.dias * DIA) continue;
      if ((B.tentouRisco | 0) > agora) continue; // não achou lugar: tenta de novo mais tarde
      const outras = Object.values(this.basesCla).filter((o) => o.k !== B.k);
      // não achou da outra vez com o mesmo lugar e as mesmas cidades em volta: a resposta seria a mesma (só conta de novo
      // quando algo muda; 2026-12-22, a busca parava o servidor de 6 em 6 horas)
      const chave = `${B.x},${B.z},${B.raca}|` + outras.map((o) => `${o.x},${o.z}`).sort().join(';');
      const sem = (this._semLugarRisco ||= {});
      const p = sem[B.k] === chave ? null : lugarRisco(B.x, B.z, B.raca, outras);
      if (!p) { sem[B.k] = chave; B.tentouRisco = agora + 6 * HORA; continue; }
      delete sem[B.k];
      const custo = (B.mudou | 0) ? M.ouro : 0, L = this.liderNpc?.(C);
      if (custo && !this.pagarCofreNpc?.(E, L, custo)) continue;
      delete B.tentouRisco;
      this.deslocarBase(B, p.x, p.z);
      B.mudou = (B.mudou | 0) + 1; B.mudouEm = agora;
      if (E.log) this.logCla(E, `A cidade mudou para a zona de risco (${p.x}, ${p.z})` + (custo ? ` (${custo} de ouro)` : ''), -custo);
      this.refazerSolidosLotes?.(); this.avisarBases?.();
      mudou = true;
    }
    return mudou;
  },
  // o que falta na cidade para a Era seguinte (null: nada; o resto do custo é o de hoje, em subirCla)
  faltaEraCidade(B) {
    if (!B) return null;
    this.cidadeDe(B);
    const era = eraCidade(B);
    if (era >= CIDADE.seguraAteEra && CIDADE.eras[era]?.subir && zonaCidade(B.x, B.z) === 'segura') return `Na zona segura a cidade só chega até ${CIDADE.eras[CIDADE.seguraAteEra].nome}: mude a cidade para uma zona de risco para crescer`;
    const falta = (requisitosEra(B) || []).filter((q) => !q[1]).map((q) => q[0].toLowerCase());
    return falta.length ? `Para a Era ${CIDADE.eras[era + 1].nome} falta: ${falta.join(', ')}` : null;
  },
  // o quadro da Era no painel da cidade (André 2026-12-19: "o verdinho o que foi completo e vermelho o que ainda falta... quando
  // ficar tudo verde, apertar um botãozinho"): cada pedido da próxima Era [texto, 1 feito / 0 falta]. null = última Era
  requisitosEraCidade(B) { return B ? (this.cidadeDe(B), requisitosEra(B)) : null; },
  // o item do farm do prédio i (acao 'cidadeFarm', { i, k }; a pedreira e a fazenda: André 2026-12-20 "eu escolho qual material")
  escolherFarm(B, i, k, aviso) {
    const C = this.cidadeDe(B), p = C?.pr?.[i | 0], T = p && CIDADE.predios[p.t];
    if (!T?.escolhe) return aviso('Esse prédio não tem o que escolher');
    if (!T.farm[k]) return aviso('Esse prédio não farma isso');
    if (p.ac > 0 && k !== farmDe(p)) return aviso(`Colha o que está guardado no ${T.nome} antes de trocar`);
    if (k === Object.keys(T.farm)[0]) delete p.mat; else p.mat = k;
    this.salvarBases?.(); this.avisarBases?.();
    aviso(`${T.nome}: ${T.farm[k]} ${ITENS[k]?.nome?.toLowerCase() || k} por hora, até ${CIDADE.farm.teto}`);
  },
  // ---------- o Estábulo (CIDADE.estabulo, André 2026-12-19: "vamos comprar cavalo e não mais ganhar do nada") ----------
  // tem cavalo para montar? Quem já montava antes do Estábulo segue com o dele (prog.cavalo, Simulacao.adicionarJogador); os
  // bots montam como sempre (nenhuma regra nova de bot)
  temCavalo(j) { return !!j?.bot || j?.prog?.cavalo === 1; },
  // comprar o cavalo (pack acao 'cidadeCavalo') com o tratador do Estábulo pronto, de uma cidade da sua raça: o ouro
  // vai para o cofre do clã dono da cidade (com o dono fora do jogo, fica guardado na cidade até ele entrar: C.ouro)
  comprarCavalo(j, aviso) {
    const E = CIDADE.estabulo, p = j?.prog; if (!p) return;
    if (p.cavalo === 1) return aviso('Você já tem cavalo');
    const t = this.oficioCidadePerto(j.x, j.z, 'cavalo', LOJA_DISTANCIA); if (!t) return aviso('Chegue perto do tratador do Estábulo');
    const { B, C } = t;
    if ((B.raca || 'chama') !== (this.racaDe?.(j) || 'chama')) return aviso('O tratador só vende cavalo para a raça da cidade');
    if (!liberado(p, 'lobo')) return aviso(motivoLibera(p, 'lobo'));
    if ((p.ouro | 0) < E.preco) return aviso(`O cavalo custa ${E.preco} de ouro`);
    p.ouro -= E.preco; p.cavalo = 1;
    const cofre = this.cofreDaCidade(B);
    if (cofre) cofre.receber(E.preco); else C.ouro = (C.ouro | 0) + E.preco;
    j.progSujo = true; this.salvarBases?.();
    aviso('Cavalo comprado! Toque no botão do cavalo para montar');
    return this.avisarProg?.(j);
  },
  // o prédio R cruza a casa, os móveis ou a horta que o dono pôs na terra da cidade (shared/base.js areaBase)? ('' = não).
  // godot-prototipo/construcao.gd motivo_cidade repete a conta
  predioNasPecas(B, R) {
    if (!R) return '';
    const L = [...(this.lotes?.values() || [])].find((o) => o.def?.baseK === B.k && /_1$/.test(o.def.id)); if (!L) return '';
    const cruza = (a0, b0, a1, b1) => R.x0 < a1 - 0.01 && a0 < R.x1 - 0.01 && R.z0 < b1 - 0.01 && b0 < R.z1 - 0.01;
    for (const p of L.pecas || []) {
      const C = CONSTRUCOES[p.k]; if (!C) continue;
      const g = p.r & 1, hw = (g ? C.d : C.w) / 2, hd = (g ? C.w : C.d) / 2;
      if (cruza(p.x - hw, p.z - hd, p.x + hw, p.z + hd)) return 'Em cima da sua casa ou dos seus móveis';
    }
    for (const c of Object.keys(L.horta || {})) { const [i, k] = c.split(',').map(Number); if (cruza(i, k, i + 1, k + 1)) return 'Em cima da sua horta'; }
    return '';
  },
  // pôr um prédio (acao 'cidadePor' { t, x, z, r }: x, z no mundo): a obra vai para o chão e espera o material, que o
  // jogador entrega da mochila ou do Baú do Clã (acao 'cidadeEntregar'); a obra só anda com tudo entregue
  porPredio(B, m, aviso = () => {}) {
    const C = this.cidadeDe(B), T = CIDADE.predios[m?.t]; if (!C || !T) return false;
    const lx = Math.round(+m.x - B.x), lz = Math.round(+m.z - B.z), r = T.semGiro ? 0 : (m.r | 0) & 3;
    if (!Number.isFinite(lx) || !Number.isFinite(lz)) return false;
    const gi = (C.gd || []).findIndex((g) => g.t === m.t); // tem um desse tipo guardado: volta ele, como estava, sem custo
    const motivo = motivoPredio(B, m.t, lx, lz, r, -1, false, gi >= 0) || this.predioNasPecas(B, retPredio(B.x, B.z, { t: m.t, lx, lz, r })); if (motivo) { aviso(motivo); return false; }
    if (gi >= 0) {
      const [g] = C.gd.splice(gi, 1); if (!C.gd.length) delete C.gd;
      C.pr.push({ ...g, lx, lz, r });
      if (T.chao) this.calcadaPredio(B, lx, lz, T.chao);
      this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.salvarBases?.(); this.avisarBases?.();
      aviso(`${T.nome} guardado voltou para a cidade`);
      return true;
    }
    const p = { t: m.t, lx, lz, r, obra: T.obraH, c: m.agora || Date.now(), ...(Object.keys(T.custo).length ? { f: { ...T.custo } } : {}) };
    C.pr.push(p);
    if (T.chao) this.calcadaPredio(B, lx, lz, T.chao); // a praça já vem com o chão de pedrinha em volta
    if (this.cidadeEntregarDe && m.j) this.cidadeEntregarDe(m.j, B, p);
    this.avisarBases?.();
    aviso(faltaObra(p) ? `${T.nome}: obra marcada. Falta ${this.faltaTxt(p)}: traga na mochila ou ponha no Armazém e toque em Entregar` : `${T.nome}: obra começou (${T.obraH} h)`);
    return true;
  },
  // derrubar o prédio i (acao 'cidadeTirar' { i }): obra devolve o que foi entregue; pronto, metade do custo (CIDADE.devolve).
  // Em itens, no Baú do Clã (o que não cabe se perde)
  tirarPredio(B, i, aviso = () => {}) {
    const C = this.cidadeDe(B), p = C?.pr?.[i | 0], T = p && CIDADE.predios[p.t]; if (!T) return false;
    if (T.semDerrubar) { aviso(`${T.nome} não se derruba: use Guardar (ele volta do martelo de graça)`); return false; }
    C.pr.splice(i | 0, 1);
    const bau = this.bauDaCidade(B);
    if (bau) {
      for (const [k, n] of Object.entries(T.custo)) { const q = p.obra > 0 ? n - (p.f?.[k] || 0) : Math.floor(n * CIDADE.devolve); if (q > 0) guardar(bau.itens, { k: CIDADE.itemDe[k], n: q }); }
      if (p.ac > 0) guardar(bau.itens, { k: farmDe(p), n: p.ac }); // o farm guardado nele
      this.mexeuBau?.(bau);
    }
    this.avisarBases?.();
    aviso(p.obra > 0 ? `${T.nome}: obra desfeita, o material entregue voltou ao Baú do Clã` : `${T.nome} derrubado: metade do material voltou ao Baú do Clã`);
    return true;
  },
  // mover um prédio pronto (acao 'cidadeMover' { i, x, z, r }; André 2026-12-18 "remodelar a cidade com algum custo"):
  // vai para o lugar novo como obra curta (CIDADE.mover), pagando uma parte do material como uma obra nova
  moverPredio(B, m, aviso = () => {}) {
    const C = this.cidadeDe(B), i = m?.i | 0, p = C?.pr?.[i], T = p && CIDADE.predios[p.t]; if (!T) return false;
    if (p.obra > 0) { aviso(`${T.nome} ainda está em obra: mova depois de pronto`); return false; }
    const lx = Math.round(+m.x - B.x), lz = Math.round(+m.z - B.z), r = T.semGiro ? 0 : (m.r | 0) & 3;
    if (!Number.isFinite(lx) || !Number.isFinite(lz)) return false;
    if (lx === p.lx && lz === p.lz && r === (p.r | 0)) { aviso('Escolha outro lugar'); return false; }
    const motivo = motivoPredio(B, p.t, lx, lz, r, i) || this.predioNasPecas(B, retPredio(B.x, B.z, { t: p.t, lx, lz, r })); if (motivo) { aviso(motivo); return false; }
    const M = CIDADE.mover, f = {};
    if (!(M.horas > 0) && !(M.parte > 0)) { // de graça e na hora (André 2026-12-19, modo 2D: "mover... sem cobrança")
      Object.assign(p, { lx, lz, r });
      if (T.chao) this.calcadaPredio(B, lx, lz, T.chao);
      this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.salvarBases?.(); this.avisarBases?.();
      aviso(`${T.nome} no lugar novo`);
      return true;
    }
    for (const [k, n] of Object.entries(T.custo)) { const v = Math.ceil(n * M.parte); if (v > 0) f[k] = v; }
    Object.assign(p, { lx, lz, r, obra: Math.max(1, Math.ceil(T.obraH * M.horas)), mv: 1, ...(Object.keys(f).length ? { f } : {}) });
    if (T.chao) this.calcadaPredio(B, lx, lz, T.chao);
    if (m.j) this.cidadeEntregarDe(m.j, B, p);
    this.avisarBases?.();
    aviso(faltaObra(p) ? `${T.nome} vai mudar de lugar. Falta ${this.faltaTxt(p)}: traga na mochila ou ponha no Armazém e toque em Entregar` : `${T.nome} muda de lugar: a obra leva ${p.obra} h`);
    return true;
  },
  // guardar o prédio i (acao 'cidadeGuardar' { i }, André 2026-12-21: "eu quero poder tirar, guardar"): sai da cidade inteiro,
  // como está (obra, material entregue, item do farm, farm guardado nele), e fica no menu de construção (C.gd). Pôr de novo um
  // prédio desse tipo (porPredio) volta o guardado, sem custo. O Armazém (fixo, com o Baú do Clã) não se guarda
  guardarPredio(B, i, aviso = () => {}) {
    const C = this.cidadeDe(B), p = C?.pr?.[i | 0], T = p && CIDADE.predios[p.t]; if (!T) return false;
    (C.gd ||= []).push(semLugar(C.pr.splice(i | 0, 1)[0]));
    this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.salvarBases?.(); this.avisarBases?.();
    aviso(`${T.nome} guardado: está no martelo, aba Cidade`);
    return true;
  },
  // resetar a cidade (acao 'cidadeResetar', André 2026-12-21: "tudo que está na minha cidade vai para o meu inventário... não
  // perco nada"): todo prédio vai para os guardados (guardarPredio). Fica só a Casa do Governador (o Armazém, a forja e as ruas também saem, André 2026-12-23)
  resetarCidade(B, aviso = () => {}) {
    const C = this.cidadeDe(B); if (!C) return false;
    const agora = Date.now(), falta = (C.rs || 0) + CIDADE.resetar.espera - agora;
    if (falta > 0) { aviso(`Resetar a cidade de novo só daqui a ${Math.ceil(falta / 60000)} min`); return false; }
    const n = guardarTodos(C), ruas = (C.chao?.length || 0) + (C.pin?.length || 0);
    delete C.chao; delete C.pin; // as ruas pintadas também saem (André 2026-12-23)
    if (!n && !ruas) { aviso('A cidade não tem prédio para guardar'); return false; }
    C.rs = agora;
    this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.salvarBases?.(); this.avisarBases?.();
    aviso(`Cidade resetada: ${n} prédios guardados no martelo, aba Cidade${ruas ? ' · ruas apagadas' : ''}`);
    return true;
  },
  // as praças a mais da cidade do André, uma vez (CONTA_TESTE.limparPracas, marca C.pc; André 2026-12-23: depois do Resetar, pôr a praça
  // guardada e depois novas obras deu 4 praças): fica a primeira e as outras saem com o material de volta (pelo C.dev, que vai ao Baú do Clã)
  limparPracasUmaVez(B) {
    const v = CONTA_TESTE.limparPracas, C = B?.cidade;
    if (!v || !C || C.pc === v || B.k[0] === 'n') return false;
    if (![...(this.jogadores?.values?.() || [])].some((o) => !o.bot && o.testador && o.conta === B.dono)) return false;
    C.pc = v;
    const T = CIDADE.predios.praca; let n = 0;
    for (let i = C.pr.length - 1; i > 0; i--) {
      const p = C.pr[i]; if (p.t !== 'praca' || !C.pr.slice(0, i).some((q) => q.t === 'praca')) continue;
      C.pr.splice(i, 1); n++;
      C.dev ||= {};
      for (const [k, q] of Object.entries(T.custo)) { const volta = p.obra > 0 ? q - (p.f?.[k] || 0) : q, it = CIDADE.itemDe[k]; if (volta > 0) C.dev[it] = (C.dev[it] || 0) + volta; }
    }
    this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.salvarBases?.(); this.avisarBases?.();
    return n > 0;
  },
  // a cidade do André arrumada uma vez (CONTA_TESTE.arrumarCidade, a marca fica em C.arr), com ele no jogo
  arrumarUmaVez(B) {
    const v = CONTA_TESTE.arrumarCidade, C = B?.cidade;
    if (!v || !C || C.gov || C.arr === v || B.k[0] === 'n') return false;
    const j = [...(this.jogadores?.values?.() || [])].find((o) => !o.bot && o.testador && o.conta === B.dono); if (!j) return false;
    const r = this.arrumarCidade(B); C.arr = v;
    this.salvarBases?.();
    const txt = r.guardados ? `Sua cidade foi arrumada: ${r.ok} prédios no lugar, ${r.guardados} guardados no martelo (sem lugar livre)` : `Sua cidade foi arrumada: ${r.ok} prédios no lugar`;
    this.evento?.({ t: 'aviso', para: j.id, texto: txt });
    if (Array.isArray(j.prog?.cla?.log)) this.logCla?.(j.prog.cla, txt);
    return true;
  },
  // arrumar a cidade B com os prédios que ela já tem (André 2026-12-21: "os prédios que eu tenho que coletar coisas, colocar um do
  // lado do outro... o totem também de teleporte ficasse próximo do armazém... o resto você ornamenta para ficar o mais bonito
  // possível"). Tudo vai para os guardados e volta assim: o Armazém, o Totem e os prédios de coleta em volta de um pátio na frente
  // à direita da Casa do Governador, de porta para o pátio; a Praça no fim de uma avenida de pedra que sai da porta da Casa do
  // Governador; Taverna, Ferraria, Vendinha, Estábulo e Poço em volta da Praça; a Capela fechando a avenida; as casas num anel,
  // de porta para o centro; caminhos de terra de cada porta até a pedra. As ruas pintadas antes saem. O que não couber fica
  // guardado. Nada é criado nem gasto: { ok, guardados }
  arrumarCidade(B) {
    const C = this.cidadeDe(B); if (!C || C.gov) return { ok: 0, guardados: 0 };
    guardarTodos(C, ['armazem', 'forja']);
    delete C.chao; delete C.pin;
    const raio = raioCidade(B), FOLGA = 2, FRENTE = 3;
    const cruza = (A, o, f = 0) => A.x0 < o.x1 + f && A.x1 > o.x0 - f && A.z0 < o.z1 + f && A.z1 > o.z0 - f;
    const loc = (R) => ({ x0: R.x0 - B.x, z0: R.z0 - B.z, x1: R.x1 - B.x, z1: R.z1 - B.z });
    // o que já ocupa o chão (local): prédios, a frente das portas (fica livre para entrar), a avenida e o pátio
    const G = loc(retGovernador(B.x, B.z)), F = C.pr.find((p) => p.t === 'forja'), ocupa = [G, ...(F ? [loc(retPredio(B.x, B.z, F))] : [])], livre = [];
    const ret = (t, lx, lz, r) => loc(retPredio(B.x, B.z, { t, lx, lz, r }));
    const frente = (t, lx, lz, r) => { // a faixa de FRENTE m na frente da porta (+z do modelo, girado)
      const R = ret(t, lx, lz, r), d = [[0, 1], [1, 0], [0, -1], [-1, 0]][r & 3];
      return d[1] > 0 ? { x0: R.x0, z0: R.z1, x1: R.x1, z1: R.z1 + FRENTE } : d[1] < 0 ? { x0: R.x0, z0: R.z0 - FRENTE, x1: R.x1, z1: R.z0 }
        : d[0] > 0 ? { x0: R.x1, z0: R.z0, x1: R.x1 + FRENTE, z1: R.z1 } : { x0: R.x0 - FRENTE, z0: R.z0, x1: R.x0, z1: R.z1 };
    };
    const folgaDe = (t) => (t === 'praca' ? 4 : FOLGA); // os bancos e os lampiões da Praça passam da pedra do meio
    const pode = (t, lx, lz, r, sem) => {
      if (motivoPredio(B, t, lx, lz, r, sem, false, true) || this.predioNasPecas(B, retPredio(B.x, B.z, { t, lx, lz, r }))) return false;
      const R = ret(t, lx, lz, r), Fr = frente(t, lx, lz, r), f = folgaDe(t);
      return !ocupa.some((o) => cruza(R, o, f) || cruza(Fr, o)) && !livre.some((o) => cruza(R, o));
    };
    const grade = []; // os lugares da terra da cidade, de metro em metro
    for (let lx = -raio; lx <= raio; lx++) for (let lz = -raio; lz <= raio; lz++) if (Math.hypot(lx, lz) <= raio - 2) grade.push([lx, lz]);
    // o lugar livre mais perto de (ax, az), de porta para (ox, oz) (o giro mais perto disso que couber)
    const achar = (t, ax, az, ox, oz, sem = -1) => {
      const l = grade.map(([lx, lz]) => [lx, lz, (lx - ax) ** 2 + (lz - az) ** 2]).sort((a, b) => a[2] - b[2]);
      for (const [lx, lz] of l) {
        const r0 = portaParaCentro(lx - ox, lz - oz);
        for (const r of [r0, (r0 + 1) & 3, (r0 + 3) & 3]) if (pode(t, lx, lz, r, sem)) return { lx, lz, r };
      }
      return null;
    };
    const ocupar = (t, lx, lz, r) => { ocupa.push(ret(t, lx, lz, r)); livre.push(frente(t, lx, lz, r)); };
    const quer = (t) => (C.gd || []).filter((g) => g.t === t).length;
    let ok = 0;
    const por = (t, L) => { if (!L || !this.porPredio(B, { t, x: B.x + L.lx, z: B.z + L.lz, r: L.r })) return false; ocupar(t, L.lx, L.lz, L.r); ok++; return true; };
    const portas = [];
    const porta = (t, L) => { const R = ret(t, L.lx, L.lz, L.r), Fr = frente(t, L.lx, L.lz, L.r); portas.push([(Fr.x0 + Fr.x1) / 2, (Fr.z0 + Fr.z1) / 2, R]); };
    // 1. a avenida, da porta da Casa do Governador (+z) até a Praça, e a Praça no fim dela; a Capela fecha a vista
    const zPorta = G.z1, zPraca = Math.min(zPorta + 12, raio - 10);
    livre.push({ x0: -3, z0: zPorta, x1: 3, z1: zPraca - 6 });
    let P = [0, zPraca];
    if (quer('praca')) { const L = achar('praca', 0, zPraca, 0, 0); if (por('praca', L)) P = [L.lx, L.lz]; }
    if (quer('capela')) { const L = achar('capela', P[0], P[1] + 14, P[0], P[1]); if (por('capela', L)) porta('capela', L); }
    // 2. o pátio de coleta, na frente à direita: o Armazém, o Totem no meio e os prédios de coleta em volta, de porta para ele
    const K = [Math.round(Math.min(raio * 0.4, 22)), Math.round(zPorta + Math.min(raio * 0.17, 10))];
    const patio = { x0: K[0] - 5, z0: K[1] - 5, x1: K[0] + 5, z1: K[1] + 5 }; // o Totem e a folga dele
    livre.push(patio);
    const arm = C.pr.find((p) => p.t === 'armazem');
    if (arm) {
      const i = C.pr.indexOf(arm), L = achar('armazem', K[0] + 12, K[1], K[0], K[1], i);
      if (L) { Object.assign(arm, L); ok++; }
      ocupar('armazem', arm.lx, arm.lz, arm.r | 0); porta('armazem', arm);
    }
    livre.splice(livre.indexOf(patio), 1); // o meio do pátio: o Totem vai nele
    const COLETA = Object.keys(CIDADE.predios).filter((t) => CIDADE.predios[t].farm).sort((a, b) => { const A = retPredio(0, 0, { t: a, lx: 0, lz: 0 }), Bb = retPredio(0, 0, { t: b, lx: 0, lz: 0 }); return (Bb.x1 - Bb.x0) * (Bb.z1 - Bb.z0) - (A.x1 - A.x0) * (A.z1 - A.z0); });
    if (quer('totem')) { const L = achar('totem', K[0], K[1], 0, zPorta); if (por('totem', L)) porta('totem', L); }
    livre.push({ x0: K[0] - 2.5, z0: K[1] - 2.5, x1: K[0] + 2.5, z1: K[1] + 2.5 });
    for (const t of COLETA) if (quer(t)) { const L = achar(t, K[0], K[1], K[0], K[1]); if (por(t, L)) porta(t, L); } // o primeiro de cada tipo (é o que farma)
    // 3. o comércio em volta da Praça, de porta para ela (à esquerda primeiro: a direita é o pátio)
    for (const t of ['comercio', 'taverna', 'ferraria', 'venda', 'estabulo', 'poco']) while (quer(t)) { const L = achar(t, P[0] - 8, P[1], P[0], P[1]); if (!por(t, L)) break; porta(t, L); }
    // 4. as casas e o resto num anel, de porta para o centro: das costas da Casa do Governador para a esquerda e a frente
    const resto = (C.gd || []).map((g) => g.t).sort((a, b) => (ehGrande(b) - ehGrande(a)) || a.localeCompare(b));
    const aK = Math.atan2(K[1], K[0]), n = resto.length;
    resto.forEach((t, i) => {
      const a = aK + 0.9 + (i + 0.5) * ((2 * Math.PI - 1.6) / Math.max(1, n)), rr = raio * 0.72;
      const L = achar(t, Math.cos(a) * rr, Math.sin(a) * rr, 0, 0);
      if (por(t, L)) porta(t, L);
    });
    // 5. as ruas: avenida de pedra da porta até a Praça, pedra até o pátio e no pátio, um anel de terra por dentro das casas e
    // terra de cada porta até a rua mais perto
    const g2 = CIDADE.chao.grade, rua = new Set();
    const dentroDePredio = (x, z) => ocupa.some((o) => x > o.x0 + 0.3 && x < o.x1 - 0.3 && z > o.z0 + 0.3 && z < o.z1 - 0.3);
    const linha = (ax, az, bx, bz, t, para) => {
      const c = [], d = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= d; s += 0.5) {
        const x = ax + (bx - ax) * s / Math.max(d, 1e-6), z = az + (bz - az) * s / Math.max(d, 1e-6), i = Math.round(x / g2), k = Math.round(z / g2);
        if (dentroDePredio(i * g2, k * g2)) { if (para && s > 2) break; continue; } // a pedra passa por trás do prédio; o caminho de terra para nele
        if (para && rua.has(i + ',' + k)) break;
        c.push([i, k]); if (t === 2) rua.add(i + ',' + k);
      }
      for (let o = 0; o < c.length; o += CIDADE.chao.porVez) this.pintarChaoCidade(B, { t, c: c.slice(o, o + CIDADE.chao.porVez) });
    };
    for (let x = -2; x <= 2; x += 2) linha(x, zPorta, x, P[1], 2); // 3 casas de largura
    linha(0, zPorta + 2, K[0], K[1], 2);
    { const c = []; for (let i = Math.floor((K[0] - 5) / g2); i <= Math.ceil((K[0] + 5) / g2); i++) for (let k = Math.floor((K[1] - 5) / g2); k <= Math.ceil((K[1] + 5) / g2); k++) if (Math.hypot(i * g2 - K[0], k * g2 - K[1]) <= 5 && !dentroDePredio(i * g2, k * g2)) { c.push([i, k]); rua.add(i + ',' + k); } this.pintarChaoCidade(B, { t: 2, c }); }
    { const rr = raio * 0.72 - 8, c = []; for (let a = 0; a < 2 * Math.PI; a += 0.5 / rr) { const i = Math.round(Math.cos(a) * rr / g2), k = Math.round(Math.sin(a) * rr / g2); if (!dentroDePredio(i * g2, k * g2) && !rua.has(i + ',' + k)) { c.push([i, k]); rua.add(i + ',' + k); } } this.pintarChaoCidade(B, { t: 1, c }); }
    for (const [i, k] of C.chao || []) rua.add(i + ',' + k); // e a pedra da Praça
    const perto = (x, z) => { let m = null, d0 = Infinity; for (const q of rua) { const [i, k] = q.split(',').map(Number), d = Math.hypot(i * g2 - x, k * g2 - z); if (d < d0) { d0 = d; m = [i * g2, k * g2]; } } return m; };
    for (const [x, z] of portas) { const m = perto(x, z); if (m) linha(x, z, m[0], m[1], 1, true); }
    this.refazerBases?.(); if (this.terreno) this.refazerSolidosLotes?.(); this.salvarBases?.(); this.avisarBases?.();
    return { ok, guardados: C.gd?.length || 0 };
  },
  // a forja do clã muda de lugar (acao 'cidadeForja' { x, z }, de antes de ela virar prédio): vale o Mover do prédio dela
  moverForjaCidade(j, B, m, aviso = () => {}) {
    const i = (B?.cidade?.pr || []).findIndex((p) => p.t === 'forja');
    if (i < 0) { aviso('A cidade ainda não tem forja: construa na aba Cidade (Era Cidade)'); return false; }
    return this.moverPredio(B, { ...m, i, j }, aviso);
  },
  // as peças da base antiga (André 2026-12-19: "apagar essa aba Clã... e esses itens"): torre, cerca, arco e salão não têm
  // mais lugar na cidade, e a forja é uma só (muda de lugar pelo Mover). Na entrada, cada uma que está na mochila ou no Baú do
  // Clã vira o material dela de volta, no Baú do Clã (sem lugar: na mochila; sem lugar nenhum, a peça fica para a próxima)
  pecasVelhasCidade(j) {
    if (!j?.prog?.mochila) return 0;
    // a Carga da cidade acabou (André 2026-12-20, sem simulação de cidade): a que sobrou nas costas ou no carrinho some
    const cargaVelha = (pk) => typeof pk?.k === 'string' && pk.k.startsWith('cid_') && !PACKS[pk.k];
    if (cargaVelha(j.prog.pack)) j.prog.pack = null;
    if (Array.isArray(j.prog.carrinho?.packs)) j.prog.carrinho.packs = j.prog.carrinho.packs.filter((pk) => !cargaVelha(pk));
    const B = this.baseDe?.(j), bau = this.bauDoCla?.({ conta: j.conta }), fontes = [j.prog.mochila, bau?.itens].filter(Array.isArray);
    let n = 0;
    for (const [k, P] of Object.entries(CIDADE.pecasVelhas)) {
      for (const L of fontes) {
        while (contar(L, 'obra_' + k) > 0) {
          const volta = Object.entries(P.custo).map(([i, q]) => ({ k: i, n: q }));
          const copia = new Map(fontes.map((D) => [D, D.map((o) => (o ? { ...o } : null))]));
          tirar(copia.get(L), 'obra_' + k, 1);
          const ordem = [bau?.itens, j.prog.mochila].filter(Array.isArray).map((D) => copia.get(D));
          if (!volta.every((it) => ordem.some((D) => guardar(D, it)))) break; // sem lugar: fica para a próxima entrada
          for (const [D, c] of copia) D.splice(0, D.length, ...c);
          n++;
        }
      }
    }
    if (n) { if (bau?.L) this.lotesMudados?.add(bau.L.def.id); j.progSujo = true; this.evento?.({ t: 'aviso', para: j.id, texto: 'As peças da base antiga (torre, cerca, arco, salão e forja a mais) viraram material no Baú do Clã' }); }
    return n;
  },
  // o que falta numa obra, em texto ("12 lenha e 30 pedra")
  faltaTxt(p) { return Object.entries(p.f || {}).map(([k, n]) => `${n} ${ITENS[CIDADE.itemDe[k]]?.nome?.toLowerCase() || k}`).join(' e '); },
  // entrega de uma lista de lugares (a mochila e o Baú do Clã do jogador, o baú do clã bot) na obra p; devolve quanto entrou
  entregarObraDe(p, fontes) {
    if (!faltaObra(p)) return 0;
    let n = 0;
    for (const k of Object.keys(p.f)) {
      const it = CIDADE.itemDe[k];
      for (const L of fontes) { if (!(p.f[k] > 0)) break; if (!Array.isArray(L)) continue; const t = Math.min(p.f[k], contar(L, it)); if (t > 0) { tirar(L, it, t); p.f[k] -= t; n += t; } }
      if (!(p.f[k] > 0)) delete p.f[k];
    }
    if (!Object.keys(p.f).length) delete p.f;
    return n;
  },
  // entrega da mochila, depois do Baú do Clã do jogador j, na obra p; devolve quanto entrou
  cidadeEntregarDe(j, B, p) {
    const bau = this.bauDoCla?.({ conta: j.conta }), n = this.entregarObraDe(p, [j.prog?.mochila, bau?.itens]);
    if (n) { if (bau?.L) this.lotesMudados?.add(bau.L.def.id); j.progSujo = true; this.avisarProg?.(j); }
    return n;
  },
  // acao 'cidadeEntregar' { i }: o líder entrega o material da obra i
  entregarObra(j, B, i, aviso = () => {}) {
    const C = this.cidadeDe(B), p = C?.pr?.[i | 0], T = p && CIDADE.predios[p.t]; if (!T) return false;
    if (!faltaObra(p)) { aviso(p.obra > 0 ? `${T.nome}: material todo entregue, a obra está andando` : `${T.nome} já está pronto`); return false; }
    const n = this.cidadeEntregarDe(j, B, p);
    if (!n) { aviso(`Falta ${this.faltaTxt(p)}: traga na mochila ou ponha no Armazém`); return false; }
    this.avisarBases?.();
    aviso(faltaObra(p) ? `Entregue. ${T.nome}: falta ${this.faltaTxt(p)}` : `Tudo entregue! ${T.nome} fica pronto em ${Math.ceil(p.obra)} h`);
    return true;
  },
  // pintar o chão (acao 'cidadeChao' { t, c: [[i, j], ...] }): t 1 terra, 2 pedrinha, 0 apaga. De graça, só dentro da terra da cidade
  // o chão de pedrinha num círculo de raio rc m em volta de (lx, lz) (a praça): o mesmo pincel da aba Ruas, de graça
  calcadaPredio(B, lx, lz, rc) {
    const g = CIDADE.chao.grade, c = [];
    for (let i = Math.floor((lx - rc) / g); i <= Math.ceil((lx + rc) / g); i++) for (let k = Math.floor((lz - rc) / g); k <= Math.ceil((lz + rc) / g); k++) if (Math.hypot(i * g - lx, k * g - lz) <= rc) c.push([i, k]);
    return this.pintarChaoCidade(B, { t: 2, c });
  },
  // t 3/4/5 (André 2026-12-19, "rua curva, rua em diagonal... como se fosse um pincel"): o pincel de terra, de pedrinha e de
  // grama, de metro em metro (C.pin [x, z, t-2]); o app desenha cada ponto como uma mancha redonda com a borda em degradê.
  // t 0 apaga os quadrados de 2 m e os pontos do pincel que caem neles
  pintarChaoCidade(B, m, aviso = () => {}) {
    const C = this.cidadeDe(B), G = CIDADE.chao, P = G.pincel; if (!C || !Array.isArray(m?.c)) return false;
    const t = m.t | 0; if (t < 0 || t >= G.tipos.length + P.tipos.length - 1) return false;
    const pinc = t >= G.tipos.length, tp = pinc ? t - G.tipos.length + 1 : t;
    const raio = raioCidade(B), mapa = new Map((C.chao || []).map((o) => [o[0] + ',' + o[1], o])), mapaP = new Map((C.pin || []).map((o) => [o[0] + ',' + o[1], o]));
    const porCasa = new Map(); // casa de 2 m -> pontos do pincel nela (para o apagar)
    if (!t) for (const o of mapaP.values()) { const k = Math.round(o[0] / G.grade) + ',' + Math.round(o[1] / G.grade); (porCasa.get(k) || porCasa.set(k, []).get(k)).push(o[0] + ',' + o[1]); }
    let fora = 0, mudou = 0;
    // o chão de dentro do prédio não se pinta (André 2026-12-24: dentro da taverna dava para pintar pedra; só a terra do mundo)
    const preds = [retGovernador(B.x, B.z), ...(C.pr || []).map((o) => retPredio(B.x, B.z, o))].filter(Boolean);
    const dentroDePredio = (x, z) => preds.some((o) => x > o.x0 + 0.15 && x < o.x1 - 0.15 && z > o.z0 + 0.15 && z < o.z1 - 0.15);
    for (const q of m.c.slice(0, G.porVez)) {
      if (!Array.isArray(q)) continue;
      const i = Math.round(+q[0]), j = Math.round(+q[1]); if (!Number.isFinite(i) || !Number.isFinite(j)) continue;
      const g = pinc ? P.grade : G.grade;
      // apagar vale também além do raio (André 2026-12-24: a cidade caiu para 45 m, "uma parte da minha rua ficou fora da cidade e
      // agora eu não consigo apagar"); pintar só dentro
      if (t && Math.hypot(i * g, j * g) > raio) { fora++; continue; }
      const k = i + ',' + j;
      if (t && (dentroDePredio(B.x + i * g, B.z + j * g) || aguaNoRet({ x0: B.x + i * g, z0: B.z + j * g, x1: B.x + i * g, z1: B.z + j * g }))) continue;
      if (!t) { if (mapa.delete(k)) mudou++; for (const kp of porCasa.get(k) || []) if (mapaP.delete(kp)) mudou++; continue; }
      const M = pinc ? mapaP : mapa, max = pinc ? P.max : G.max;
      if (M.get(k)?.[2] === tp) continue;
      if (!M.has(k) && M.size >= max) { aviso('A cidade já tem chão pintado demais: apague um pouco antes'); break; }
      M.set(k, [i, j, tp]); mudou++;
    }
    if (fora && !mudou) aviso('Fora da terra da cidade');
    if (!mudou) return false;
    C.chao = [...mapa.values()];
    if (!C.chao.length) delete C.chao;
    C.pin = [...mapaP.values()];
    if (!C.pin.length) delete C.pin;
    this.avisarBases?.();
    return true;
  },
  // o material que a cidade do clã pede AGORA, em itens { lenha: n, pedra: n }: a Casa do Governador, a obra parada sem material
  // ou o próximo prédio que a Era pede (o mesmo de obraBotCidade, proximoPredioBot). O líder bot manda farmar isto antes do material do nível do
  // clã (cla.js faltaClaNpc): o clã só sobe com a Era completa (subirCla), e antes ninguém juntava o material das obras, que
  // esperavam obraGov.botCompraH h para o líder comprar (André 2026-12-21: "pra evoluir a do clã tem pré-requisitos, preciso
  // que você ensine eles a evoluir"). Vale igual para a cidade de qualquer clã: só o líder bot usa
  materialCidadeNpc(B) {
    const C = B?.cidade; if (!C) return {};
    const itens = (o) => { const r = {}; for (const [m, n] of Object.entries(o || {})) { const k = CIDADE.itemDe[m] || m; if (n > 0) r[k] = (r[k] | 0) + Math.ceil(n); } return r; };
    if (C.gov) return C.gov.fim ? {} : Object.fromEntries(this.govFalta(C));
    const ob = obraDaVez(C);
    if (ob) return faltaObra(ob) ? itens(ob.f) : {};
    const T = (C.pr || []).find((p) => p.t === 'totem' && faltaObra(p)), t = proximoPredioBot(B);
    if (!t && T) return itens(T.f);
    return t ? itens(CIDADE.predios[t].custo) : {};
  },
  // o líder bot constrói (parte do "cuidar do clã"): uma obra por vez, o próximo prédio que a Era pede, no primeiro lugar livre.
  // Entrega do baú do clã; o que faltar depois de obraGov.botCompraH h ele compra com o cofre (obraGov.ouro por unidade)
  // O Totem não espera a vez (André 2026-12-25: "podia até não ter o material, mas por que elas não começaram?"): do nível dele em
  // diante a obra abre junto com a dos outros prédios. Enquanto falta outro prédio, o baú do clã é dos outros, e o material do
  // Totem é comprado no mesmo prazo. Prédio guardado (C.gd) volta para o chão de graça antes de fazer um novo
  obraBotCidade(B, E, CN, agora = Date.now()) {
    const C = B.cidade, O = CIDADE.obraGov; let mudou = this.reporGuardadosBot(B, agora);
    for (const ob of (C.pr || []).filter((p) => p.obra > 0)) {
      if (!faltaObra(ob)) continue;
      // anota no registro do clã (relatório 9h 25/12: o Baú do Clã esvaziava de pedra e ferro na obra sem nada anotado, e o
      // alarme "material sumiu do clã" disparava 29 vezes por dia; agora o André vê no registro para onde foi o material)
      const ent = ob.t === 'totem' && outroPredioBot(B) ? 0 : this.entregarObraDe(ob, [E.bau]);
      if (ent > 0) mudou = true;
      if (ent && E.log) this.logCla(E, `${ent} de material do Baú do Clã entregue na obra (${CIDADE.predios[ob.t].nome})`);
      if (faltaObra(ob) && agora - (ob.c || agora) >= O.botCompraH * HORA) {
        const preco = Object.values(ob.f).reduce((s, n) => s + n * O.ouro, 0);
        if (this.pagarCofreNpc?.(E, this.liderNpc?.(CN), preco)) { delete ob.f; if (E.log) this.logCla(E, `Material da obra (${CIDADE.predios[ob.t].nome}) comprado`, -preco); mudou = true; }
      }
    }
    if (mudou) this.avisarBases?.();
    // uma obra por vez, fora o Totem; o que não acha lugar não segura os de depois
    if (!obraDaVez(C)) for (const nao = ['totem'];;) {
      const t = proximoPredioBot(B, nao); if (!t) break;
      if (this.porPredioBot(B, t, agora)) { mudou = true; break; }
      nao.push(t);
    }
    if (eraCidade(B) >= CIDADE.predios.totem.era && !C.pr.some((p) => p.t === 'totem') && this.porPredioBot(B, 'totem', agora)) mudou = true;
    return mudou;
  },
  // o prédio t no primeiro lugar livre, do centro para fora, com a porta para o centro; sem lugar nos anéis, de metro em metro e
  // com a porta para qualquer lado; ainda sem lugar, a cidade se ajeita para abrir espaço (abrirEspacoBot). André 2026-12-25: a Casa
  // do Comércio que saiu de duas cidades em 24/12 não voltava, porque só os anéis eram olhados, e parava os prédios de depois.
  // Sem lugar de jeito nenhum: só procura de novo quando a cidade mudar
  porPredioBot(B, t, agora) {
    const C = B.cidade, guardado = (C.gd || []).some((g) => g.t === t), sem = (this._semLugarPredio ||= {}), k = `${B.k}|${t}`;
    const chave = `${B.x},${B.z},${B.nv}|${C.pr.map((p) => `${p.t}${p.lx},${p.lz}`).join()}`;
    if (sem[k] === chave) return false;
    const L = lugarPredioBot(this, B, t, guardado) || this.abrirEspacoBot(B, t, guardado);
    if (!L) { sem[k] = chave; return false; }
    delete sem[k];
    return this.porPredio(B, { t, x: B.x + L[0], z: B.z + L[1], r: L[2], agora });
  },
  // abre espaço para o prédio t: os prédios da cidade bot voltam para o chão do maior para o menor, prontos ou em obra como estavam
  // (mudar de lugar é de graça, CIDADE.mover). Só vale se couberem todos e o t: devolve o lugar do t; senão nada muda (null)
  abrirEspacoBot(B, t, guardado) {
    const C = B.cidade, antes = C.pr, area = (q) => { const R = retPredio(0, 0, { t: q, lx: 0, lz: 0, r: 0 }); return R ? (R.x1 - R.x0) * (R.z1 - R.z0) : 0; };
    const fila = [...antes.map((p) => [p.t, p]), [t, null]].sort((a, b) => area(b[0]) - area(a[0]));
    let vaga = null; C.pr = [];
    for (const [q, p] of fila) {
      const L = lugarPredioBot(this, B, q, !!p || guardado, !!p); if (!L) { C.pr = antes; return null; }
      if (!p) vaga = L;
      C.pr.push({ ...(p || { t: q }), lx: L[0], lz: L[1], r: L[2] });
    }
    C.pr = antes.map((p) => C.pr[fila.findIndex((f) => f[1] === p)]); // na ordem de antes, sem a marca do t
    delete C.lp; limparChaoDePredios(B); // a rua pintada não fica embaixo de prédio
    for (const p of C.pr) if (CIDADE.predios[p.t]?.chao) this.calcadaPredio(B, p.lx, p.lz, CIDADE.predios[p.t].chao);
    return vaga;
  },
  // os prédios guardados da cidade bot voltam para o chão, como estavam (o jogador faz isso pelo martelo). Sem lugar para nenhum:
  // só procura de novo quando a cidade mudar
  reporGuardadosBot(B, agora) {
    const C = B.cidade, chave = () => `${B.x},${B.z},${B.nv}|${(C.pr || []).length}|${C.gd?.length || 0}`, sem = (this._semLugarGuardado ||= {});
    if (!C.gd?.length || sem[B.k] === chave()) return false;
    let voltou = false;
    for (const t of new Set(C.gd.map((g) => g.t))) while ((C.gd || []).some((g) => g.t === t) && this.porPredioBot(B, t, agora)) voltou = true;
    if (C.gd?.length) sem[B.k] = chave();
    return voltou;
  },
  // ---------- a obra da Casa do Governador (CIDADE.obraGov) ----------
  // cidade nova: a Casa do Governador em obra
  novaCidadeObra(B, agora = Date.now()) {
    B.cidade = lerCidade({ gov: { m: {}, fim: 0, c: agora }, t: agora, fj: 1 });
    return B.cidade;
  },
  govFalta(C) { return Object.entries(CIDADE.obraGov.custo).map(([k, n]) => [k, Math.max(0, n - (C.gov.m[k] | 0))]).filter(([, f]) => f > 0); },
  // entrega de uma lista de lugares (a mochila e o Baú do Clã do jogador, o baú do clã bot): devolve quanto entrou
  govEntregar(B, fontes, agora = Date.now()) {
    const C = B.cidade; if (!C?.gov || C.gov.fim) return 0;
    let n = 0;
    for (const [k, f] of this.govFalta(C)) {
      let falta = f;
      for (const it of fontes) { if (!falta) break; if (!Array.isArray(it)) continue; const t = Math.min(falta, contar(it, k)); if (t > 0) { tirar(it, k, t); falta -= t; n += t; C.gov.m[k] = (C.gov.m[k] | 0) + t; } }
    }
    if (!this.govFalta(C).length) C.gov.fim = agora + CIDADE.obraGov.horas * HORA;
    if (n) this.avisarBases?.();
    return n;
  },
  govPronta(B) {
    const C = B.cidade; delete C.gov;
    for (const j of this.jogadores?.values?.() || []) if (!j.bot && j.conta === B.dono) { this.evento?.({ t: 'aviso', para: j.id, texto: 'Casa do Governador pronta! Construa a cidade (martelo, aba Cidade)' }); if (Array.isArray(j.prog?.cla?.log)) this.logCla(j.prog.cla, 'Casa do Governador pronta'); }
    this.avisarBases?.();
  },
  // acao 'cidadeGov' do líder perto da obra: entrega da mochila, depois do Baú do Clã
  entregarGov(j, B, aviso) {
    const C = B.cidade; if (!C?.gov) return aviso('A Casa do Governador já está pronta');
    if (C.gov.fim) return aviso('Material todo entregue: a obra termina sozinha');
    if (Math.hypot(j.x - B.x, j.z - B.z) > CIDADE.obraGov.perto + 8) return aviso('Chegue perto da obra da Casa do Governador');
    const bau = this.bauDoCla?.({ conta: j.conta }), n = this.govEntregar(B, [j.prog.mochila, bau?.itens]);
    if (!n) return aviso('Falta ' + this.govFalta(C).map(([k, f]) => `${f} ${ITENS[k]?.nome?.toLowerCase() || k}`).join(' e ') + ': traga na mochila ou ponha no Armazém');
    if (bau?.L) this.lotesMudados?.add(bau.L.def.id);
    j.progSujo = true; this.avisarProg?.(j);
    aviso(C.gov.fim ? `Tudo entregue! A Casa do Governador fica pronta em ${CIDADE.obraGov.horas} h` : 'Entregue. Falta ' + this.govFalta(C).map(([k, f]) => `${f} ${ITENS[k]?.nome?.toLowerCase() || k}`).join(' e '));
  },
  // o líder bot entrega do baú do clã; o que faltar depois de botCompraH h ele compra com o cofre
  govBotEntrega(B, E, CN, agora) {
    const C = B.cidade, O = CIDADE.obraGov; if (C.gov.fim) return false;
    const ent = this.govEntregar(B, [E.bau], agora); let mudou = ent > 0;
    if (ent && E.log) this.logCla(E, `${ent} de material do Baú do Clã entregue na Casa do Governador`); // como na obra (obraBotCidade)
    if (!C.gov.fim && agora - C.gov.c >= O.botCompraH * HORA) {
      const falta = this.govFalta(C), preco = falta.reduce((s, [, f]) => s + f * O.ouro, 0), L = this.liderNpc?.(CN);
      if (this.pagarCofreNpc?.(E, L, preco)) { for (const [k, f] of falta) C.gov.m[k] = (C.gov.m[k] | 0) + f; C.gov.fim = agora + O.horas * HORA; if (E.log) this.logCla(E, `Material da Casa do Governador comprado`, -preco); this.avisarBases?.(); mudou = true; }
    }
    return mudou;
  },
  // a cidade no evento 'bases' (o app desenha e confere a sombra verde/vermelha da construção livre com isto). pr: [tipo, x, z,
  // giro, horas de obra (0 pronto), e na obra: o que falta, quando fica pronta, as horas da obra]; fm: o farm [i, item, por hora,
  // guardado no prédio]
  cidadeDesenho(B) {
    const C = this.cidadeDe(B); if (!C) return null;
    const fm = farmCidade(C).map(([i, k, n]) => [i, k, n, C.pr[i].ac | 0]), esc = (C.pr || []).map((p, i) => [i, p]).filter(([, p]) => CIDADE.predios[p.t]?.escolhe).map(([i, p]) => [i, farmDe(p)]);
    const gd = {}; for (const g of C.gd || []) gd[g.t] = (gd[g.t] | 0) + 1; // os guardados, por tipo
    return { era: eraCidade(B), raio: raioCidade(B), ...(C.gd ? { gd } : {}), pr: ((fim) => C.pr.map((p, i) => [p.t, B.x + p.lx, B.z + p.lz, p.r | 0, p.obra || 0, ...(p.obra > 0 ? [faltaObra(p) ? { ...p.f } : 0, fim.get(i) || 0, p.mv ? Math.max(1, Math.ceil(CIDADE.predios[p.t].obraH * CIDADE.mover.horas)) : CIDADE.predios[p.t].obraH] : [])]))(fimObras(C)),
      ...(fm.length ? { fm } : {}), ...(esc.length ? { esc } : {}), ...(C.chao ? { chao: C.chao.flat() } : {}), ...(C.pin ? { pin: C.pin.flat() } : {}), ...(C.gov ? { gov: { c: CIDADE.obraGov.custo, m: C.gov.m, fim: C.gov.fim } } : {}) };
  },
  // o que o app recebe da cidade (na baseInfoDe): a Era, a terra, os prédios, o que a próxima Era pede, o farm e o Bônus
  cidadeInfo(B) {
    if (!B) return null;
    const C = this.cidadeDe(B), era = eraCidade(B);
    return { era, nome: CIDADE.eras[era].nome, zona: zonaCidade(B.x, B.z), raio: raioCidade(B),
      pr: C.pr.map((p) => ({ t: p.t, x: B.x + p.lx, z: B.z + p.lz, r: p.r, obra: p.obra || 0, ...(faltaObra(p) ? { f: { ...p.f } } : {}) })),
      falta: this.faltaEraCidade(B) || '', req: this.requisitosEraCidade(B), nb: Math.min(era, nivelBonusCidade(B)), rb: requisitosBonusCidade(B), fm: farmCidade(C).map(([i, k, n]) => [C.pr[i].t, k, n, C.pr[i].ac | 0]), teto: CIDADE.farm.teto };
  },
};
