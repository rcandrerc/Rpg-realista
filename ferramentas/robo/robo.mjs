// Robô de testes (André 2026-11-14: "quero que ele entre dentro do servidor mesmo e teste real... faça as missões,
// jogue, teste a latência, ping"). Entra no servidor de verdade (a Oracle) como o app entra: mesma sala, mesmo
// formato (JSON com área de interesse), posição 20 vezes por segundo, botões pelas mesmas mensagens. Segue o guia das
// missões (o "hi" que o app recebe), anda pela estrada, monta no lobo, luta, coleta, cria e compra. A etapa que ele
// ainda não sabe fazer (terreno, horta, barco, fornalha...) ele pula e anota; a que ele sabe e não anda vira "travou".
// Mede ping, quedas, fotos atrasadas, correções de posição, tempo de resposta das ações e o passo do servidor (/saude),
// e manda o relatório do turno para o servidor a cada 10 min (página /robo).
//
// Conta: a do robô (server/contas.js entrarRobo). No GitHub (.github/workflows/robo.yml) o crachá é o OIDC do próprio
// GitHub, sem senha nenhuma. Na sua máquina, com um servidor local: ROBO_TESTE=abc no servidor e --teste abc aqui.
// Uso: node ferramentas/robo/robo.mjs [--servidor wss://...] [--minutos 350] [--teste SEGREDO] [--turno nome]
// Ele nunca negocia, não compra terreno, não conversa (o servidor também barra: ROBO_NAO em server/index.js).
import fs from 'node:fs';
import { Client } from 'colyseus.js';
// shared/index.js PRIMEIRO: os módulos do shared se importam em círculo (cla.js -> amiga.js -> simulacao.js); entrando
// por progresso.js o robô caía em 9 s com "Cannot access 'Amiga' before initialization" (desde 2026-11-22)
import { Simulacao, MAPA_CLAREIRA, HISTORIA, CACA, BOSSES_MUNDO, LOJA, RECEITAS, FERRAMENTAS_FAZENDA, MONTARIAS, HEROI, CURA, COLETA_DISTANCIA, HABS, TIPOS_INIMIGO, ITENS, ehEquip, TOTENS, LEILAO, POCAO_RECARGA } from '../../shared/index.js';
import { xpProximo, reforcoOk, reforcoMax, reforcoPrecisa, atributoDoReforco, custoReforco, materialReforco, contar, consertoGratis } from '../../shared/progresso.js';
import { noLago } from '../../shared/relevo.js';
import { planejarRota } from '../../shared/rota.js';
import { listaVenda as listaVendaDe, POCOES, campoPerigoso, listaMudou, querPocaoMana, lugarPocao, magiaServe, ALCANCE_MAGO } from './robo-escolhas.mjs';
import { KITE, rumoKite, kiteDesde } from './robo-escolhas.mjs'; // kite do mago (André 2026-11-30)
import { terraDoCampo, terraEm, totemDaTerra, outraTerraParaCacar } from './robo-escolhas.mjs'; // viajar de terra (ronda 2026-11-25)
import { pecasParaConsertar } from './robo-escolhas.mjs'; // consertar o equipamento (ronda 2026-11-26)
import { naoFecha, NAO_FECHA } from './robo-escolhas.mjs'; // nível que não fecha (ronda 2026-12-01)
import { VOLTA_VILA } from '../../shared/index.js'; // casinha (ronda 2026-11-25)
import { liberado, zonaFechadaEm, motivoLibera } from '../../shared/historia.js';
import { CATALISADOR, RECEITA_ESTACAO } from '../../shared/dados.js'; // evoluir na bigorna/bancada (combate de teste)
import { taxaTotem } from '../../shared/dados.js'; // o preço da viagem de totem (ronda 2026-11-27: sem ouro, vai pela casinha)
import { dentroDoMapa } from '../../shared/mapa.js'; // puxar pela borda: o ponto de puxar precisa dar para pisar (2026-11-27)

// ---------- opções ----------
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SERVIDOR = arg('servidor', process.env.ROBO_SERVIDOR || 'wss://163-176-80-126.sslip.io');
const HTTP = SERVIDOR.replace(/^ws/, 'http');
const MINUTOS = Number(arg('minutos', 350));
const TESTE = arg('teste', '');
// --mago (André 2026-11-28: "o robô guerreiro e o robô mágico... igual ao guerreiro, só que vai ser int vida, enquanto o
// outro vai ser força e vida"): o mesmo robô com o cajado, na conta 'robo:mago' (server/contas.js ROBO_MAGO, entra só
// pelo .github/workflows/robo-mago.yml). Pontos meio a meio em Int e Vit; Faísca e as magias da barra do cajado de longe
// (magiaServe e ALCANCE_MAGO em ferramentas/robo/robo-escolhas.mjs). Turno 'mago-gh-...', fora da tabela do guerreiro.
const MAGO = process.argv.includes('--mago');
const ARMA = MAGO ? 'cajado' : 'espada', BASICO = MAGO ? 'cajado_basico' : 'espada_basico';
const TURNO = arg('turno', (MAGO ? 'mago-' : process.argv.includes('--combate') ? 'combate-' : '') + (process.env.GITHUB_RUN_ID ? `gh-${process.env.GITHUB_RUN_ID}` : `local-${Date.now()}`));
const ARQ = arg('relatorio', 'robo-relatorio.json');
const FIM = Date.now() + MINUTOS * 60e3;
const TICK = 50; // ms: 20 posições por segundo, como o app
// --cacar (André 2026-11-17: "velocidade e dificuldade"): só caça no campo do nível, sem missão; mede XP por minuto
const SO_CACAR = process.argv.includes('--cacar');
// --combate (André 2026-11-27): o robô de testes zerado (Nv 1 ao 100) no combate de teste (COMBATE_TESTE em shared/dados.js:
// arma multiplica o dano, armadura x2, golpe de monstro gasta o equipamento; o servidor liga só na conta dele). Reforça
// sozinho e anota por nível: tempo, mortes, ouro, equipamento (R.combate). Segue achando travamentos.
const COMBATE = process.argv.includes('--combate');
// --upgrade: ele mesmo evolui e reforça. André 2026-11-27: DESLIGADO ("deixa ele sem evoluir e sem fazer reforço... quando
// começar a morrer com frequência ou ficar muito lento, me passa no relatório e a gente faz o upgrade manualmente"):
// o upgrade manual entra pelo servidor (COMBATE_TESTE.upgrade). O robô só avisa (R.combate.alerta).
const UPGRADE = COMBATE && process.argv.includes('--upgrade');
const CAMPO = arg('campo', '') ? (([x, z]) => ({ x: Number(x), z: Number(z), nome: 'campo fixo' }))(arg('campo', '').split(',')) : null; // --campo x,z: caça só ali
const TRAVA_MIN = Number(arg('trava', 15)); // min na mesma etapa (sem andar nada) = travou
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------- o mundo de referência (só geometria: chão, NPCs, veios, estradas; quem manda é o servidor) ----------
const geo = new Simulacao(MAPA_CLAREIRA);
const T = geo.terreno;
const npcDe = (id) => MAPA_CLAREIRA.npcs.find((n) => n.id === id);
const NOMES_BOSS = new Set(Object.values(BOSSES_MUNDO).map((b) => b.nome));
// o espantalho de treino não dá XP: só serve para a missão de treino (André 2026-11-14 viu o robô 1 h batendo nele)
const NOMES_TREINO = new Set(Object.values(TIPOS_INIMIGO).filter((t) => t.treino).map((t) => t.nome));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- relatório ----------
const R = {
  turno: TURNO, servidor: SERVIDOR, inicio: Date.now(), ultimo: Date.now(), ativo: true, arma: ARMA,
  nivel: { de: null, ate: null }, missoes: { feitas: 0, puladas: 0, agora: '', lista: [] },
  ping: {}, quedas: 0, reinicios: 0, entradas: 0, correcoes: 0, mortes: 0, abates: 0, coletas: 0, criados: 0,
  // represadas/rajada (ronda de 2026-12-05): depois de um soluço de rede de mais de 1 s, as fotos que ficaram na fila chegam
  // juntas (menos de 15 ms uma da outra; o servidor manda uma a cada 50 ms): é jogo velho que o celular passa de uma vez
  // quando a rede volta. represadas = quantas chegaram assim no turno; rajada = a maior leva de uma vez
  // bytes/maiorB (conferência nova, ronda de 2026-12-09): o tamanho da foto do mundo, o texto que o celular lê a cada 50 ms
  // (no Poco a "rede" já leva ~1,5 a 1,9 ms de cada quadro). bytes = soma do turno; maiorB = a maior foto. Só conta
  // jogoB/grandes/grandeDe (conferência nova, ronda de 2026-12-14: a maior foto do turno era sempre ~585 kB, 234 vezes a
  // média, e não dava para saber se era só a da entrada): a maior foto depois de FOTO_ENTRADA_MS da entrada (jogoB), quantas
  // passaram de FOTO_GRANDE bytes no meio do jogo e, de cada uma, a parte da foto que mais pesou (grandeDe {parte: vezes})
  fotos: { recebidas: 0, atrasadas: 0, pior: 0, represadas: 0, rajada: 0, bytes: 0, maiorB: 0, jogoB: 0, grandes: 0, grandeDe: {} },
  // dificuldade (André 2026-11-17): quanto leva para matar, poções e curas, a menor vida e o XP ganho por minuto
  // pocoes = de vida; pocoesMana = de mana (desde 2026-11-28)
  // dist/dano/usos (André 2026-11-30: "como eles estão matando os bichos... o mago vai ter que ficar mais de longe. Como é
  // que ele está fazendo isso?"): segundos atacando pela distância do alvo (perto = até 3 m, onde o bicho já bate: ele corre
  // até 2,6 m; meio = até 6 m; longe = mais), a vida perdida nessas horas (em barras de vida cheias) e quantas vezes mandou
  // cada golpe/magia. Só contam: nada muda na luta.
  luta: { matarMs: {}, pocoes: 0, pocoesMana: 0, curas: 0, menorVida: 1, xp: 0, xpMin: 0, dist: { perto: 0, meio: 0, longe: 0 }, dano: { perto: 0, meio: 0, longe: 0 }, usos: {} }, resposta: {}, servidor: {}, avisos: {}, problemas: [], erros: 0,
};
// combate de teste: uma linha por nível que subiu neste turno ({ nv, min do turno, mortes e ouro até ali, equipamento
// 'lugar raridade+reforço durabilidade') e os reforços (tentativas, deu certo, ouro)
// kite do mago (André 2026-11-30): vezes = correu do golpe; terminou = acabou a magia concentrada antes de correr; preso = não
// deu para correr (parede, beira, correção do servidor) e brigou parado por KITE.pausa s
if (MAGO) R.luta.kite = { vezes: 0, terminou: 0, preso: 0 };
if (COMBATE) R.combate = { niveis: [], reforco: { tentativas: 0, ok: 0, ouro: 0 }, drops: {}, vestiu: [], puxadas: { n: 0, juntos: 0, falhou: 0 }, descansos: { n: 0, seg: 0, interrompidos: 0 } }; // puxadas/descansos: puxar pela borda (2026-11-27)
// alerta para o relatório (André: "quando começar a morrer com frequência ou ficar muito lento"): o nível que não fecha
// (abaixo), 6+ mortes na última hora, ou o último nível levou mais que o dobro da média dos 3 de antes. Fica a última hora em que valeu.
const mortesT = [];
// nível que não fecha (ronda 2026-12-01): o XP do nível não passa do maior que ele já teve há NAO_FECHA.min min (as mortes
// comem o que ele ganha). Vem primeiro e fica até o XP passar desse teto ou ele subir: é o "travado de verdade" da regra do
// André, e diz até quanto do nível ele chega.
let xpRef = null;
function alertaCombate() {
  const L = R.combate.niveis, agora = Date.now(), min = Math.round((agora - R.inicio) / 60e3), mh = mortesT.filter((t) => agora - t < 3600e3).length;
  const ult = L.length ? min - L[L.length - 1].min : null, ant = L.slice(-4).map((x, i, a) => (i ? x.min - a[i - 1].min : null)).filter((x) => x != null);
  const media = ant.length ? ant.reduce((a, b) => a + b, 0) / ant.length : null;
  const nf = prog ? naoFecha(xpRef, agora, prog.nivel, prog.xp | 0) : null; if (nf) xpRef = nf.ref;
  const motivo = nf && !nf.fecha ? `nível ${prog.nivel} não fecha: o XP do nível não passa de ${Math.round((100 * nf.ref.topo) / xpProximo(prog.nivel))}% há ${Math.round((agora - nf.ref.tTopo) / 60e3)} min (${mh} mortes na última hora; as mortes comem o que ele ganha)`
    : mh >= 6 ? `${mh} mortes na última hora` : ult != null && media && ult > 2 * media && ult > 20 ? `nível ${prog.nivel} levou ${ult} min (média ${Math.round(media)})` : '';
  // um achado só, o mais novo (ronda 2026-11-27: "6 mortes", "7 mortes"... viravam um achado cada e tiravam as travadas
  // de verdade da lista, que guarda 60)
  if (motivo) { R.combate.alerta = { nv: prog.nivel, min, motivo, eq: fotoEquip(prog.equip) }; R.problemas = R.problemas.filter((p) => !p.startsWith('Combate de teste: precisa de upgrade?')); problema(`Combate de teste: precisa de upgrade? Nv ${prog.nivel}, ${motivo}`); }
}
// por nível (thread do robô, André: "qual o mob que ele grindou e o nível do mob... quantos minutos ele parou, quantos
// grindou real"): cur junta o nível de agora; t = minutos por estado { caca, anda, morto, para, fora, desc } (a soma fecha com o
// tempo do nível); R.combate.t = o mesmo somado no turno
const tNovo = () => ({ caca: 0, anda: 0, morto: 0, para: 0, fora: 0, desc: 0 }); // desc: descansando para recuperar a vida (puxar pela borda, 2026-11-27)
let cur = { mobs: {}, xp: 0, abates: 0, t: tNovo(), campos: {}, drops: {} }, estadoT = Date.now();
if (COMBATE) R.combate.t = tNovo();
function contarEstado(estado, campo) {
  const agora = Date.now(), m = Math.min(5, (agora - estadoT) / 60e3); estadoT = agora;
  if (!COMBATE || !(m > 0)) return;
  cur.t[estado] += m; R.combate.t[estado] += m;
  if (estado === 'caca' && campo) cur.campos[campo] = (cur.campos[campo] || 0) + m;
}
const r1 = (t) => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(v * 10) / 10]));
const fotoEquip = (eq) => Object.entries(eq || {}).filter(([, o]) => o).map(([l, o]) => `${l} ${'CREÉLM'[o.r | 0] || '?'}+${o.e | 0} ${o.d ?? 100}%`).join(' · ');
const pings = [], respostas = [], matar = [], atacouT = new Map();
const problema = (txt) => { if (!R.problemas.includes(txt)) { R.problemas.push(txt); log('ACHADO', txt); } if (R.problemas.length > 60) R.problemas.shift(); };
const pct = (l, q) => { if (!l.length) return null; const s = [...l].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.floor(q * s.length))]); };
function fecharNumeros() {
  R.ultimo = Date.now();
  R.ping = { p50: pct(pings, 0.5), p95: pct(pings, 0.95), max: pings.length ? Math.round(Math.max(...pings)) : null, n: pings.length };
  R.resposta = { p50: pct(respostas, 0.5), p95: pct(respostas, 0.95), max: respostas.length ? Math.round(Math.max(...respostas)) : null, n: respostas.length };
  R.luta.matarMs = { p50: pct(matar, 0.5), p95: pct(matar, 0.95), n: matar.length };
  R.luta.xpMin = Math.round(R.luta.xp / Math.max(1, (Date.now() - R.inicio) / 60000));
  // conferência nova (ronda 2026-11-30): o mago não bebeu poção de mana em 3 turnos e o relatório não dizia se ela tinha
  // acabado na mochila. estoque = poções na mochila na hora do relatório (de vida e de mana), só para ler; nada muda na luta
  const pocoesNaMochila = (k) => (prog?.mochila || []).reduce((s, o) => s + (o && o.k === k ? o.n || 1 : 0), 0);
  R.luta.estoque = { vida: pocoesNaMochila('pocao'), mana: pocoesNaMochila('pocao_mana') };
  for (const f of Object.keys(R.luta.dist)) { R.luta.dist[f] = Math.round(R.luta.dist[f] * 10) / 10; R.luta.dano[f] = Math.round(R.luta.dano[f] * 10) / 10; }
  R.avisos = Object.fromEntries(Object.entries(R.avisos).sort((a, b) => b[1] - a[1]).slice(0, 12));
  const P = R.servidor.passo; // passo do servidor lido no /saude (ronda de 2026-12-06): média e custo por bot do turno
  if (P?.leituras) { P.media = Math.round(P.soma / P.leituras * 10) / 10; P.msPorBot = P.somaBots ? Math.round(P.soma / P.somaBots * 100) / 100 : null; }
  if (R.caminho) R.caminho.lugares = Object.fromEntries(Object.entries(R.caminho.lugares).sort((a, b) => b[1] - a[1]).slice(0, 10)); // preso no caminho: os 10 lugares que mais prenderam
}
async function mandarRelatorio() {
  if (COMBATE) { // o nível em andamento (o turno pode acabar no meio): a ronda junta com o começo do turno seguinte
    const cp = Object.entries(cur.campos).sort((a, b) => b[1] - a[1])[0]?.[0] || '', [cn, cv] = cp.split(' Nv ');
    // eq (2026-12-02): o equipamento de agora, para conferir um upgrade manual (COMBATE_TESTE.upgrade) logo depois do
    // reinício que o instala, sem esperar o próximo nível ou um aviso; só para ler
    R.combate.atual = { nv: prog?.nivel | 0, campo: { nome: cn || '', nv: Number(cv) || 0 }, mobs: cur.mobs, xp: cur.xp, abates: cur.abates, t: r1(cur.t), drops: cur.drops, eq: fotoEquip(prog?.equip) };
    R.combate.t = r1(R.combate.t);
  }
  fecharNumeros();
  try { fs.writeFileSync(ARQ, JSON.stringify(R, null, 1)); } catch { /* sem disco: segue */ }
  if (!sessao) return;
  try {
    const r = await fetch(`${HTTP}/robo/relatorio`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessao}` }, body: JSON.stringify(R), signal: AbortSignal.timeout(15000) });
    if (!r.ok) log('relatório recusado', r.status);
  } catch (e) { log('relatório não foi:', e.message); }
}
async function lerSaude() {
  try {
    const r = await fetch(`${HTTP}/saude`, { signal: AbortSignal.timeout(10000) }); const s = await r.json();
    const S = R.servidor;
    S.tickMs = s.tickMs; S.memMb = s.memMb; S.jogadores = s.jogadores; S.salas = s.salas;
    S.tickPicoMs = Math.max(S.tickPicoMs || 0, s.tickPicoMs || 0);
    S.silencioMaxMs = Math.max(S.silencioMaxMs || 0, s.silencioMaxMs || 0);
    // conferência nova (ronda de 2026-12-15): o pico de 675 ms do servidor em 14/12 (20:08 de Brasília) só apareceu na ronda
    // pelo /saude/dia, e o mago, que jogava naquela hora, contava foto atrasada sem saber de quem era a culpa. A cada leitura,
    // o passo mais longo do último minuto fechado (partes.partes[...].pico) a partir de ENGASGO_MS vira um engasgo com o nome
    // da parte culpada e, se uma conta rara do mesmo minuto levou pelo menos metade disso (partes.raras[...].maior: gravar os
    // clãs bot, refazer as bases...), o nome dela junto. Fica em R.servidor.engasgos { 'parte · conta': [vezes, maior ms] } e
    // numa linha do resumo; o achado "Servidor engasgou" passa a dizer a culpa. Só lê: nada muda no jogo
    const culpa = anotarEngasgo(s.partes);
    if (s.tickPicoMs > 200) problema(`Servidor engasgou: um passo levou ${Math.round(s.tickPicoMs)} ms (o normal é ~5)${culpa ? `; culpa: ${culpa}` : ''}`);
    if (s.relogio > 0 && s.relogio < 0.9 && s.salas === R.servidor.salas) problema(`Servidor andando devagar: ${s.relogio} s de jogo por segundo`);
    // conferência nova (ronda de 2026-12-06): com 36-37 bots o dia todo, o passo médio do servidor foi a 29,6 ms (o orçamento
    // é 50 ms) e 953 de 1.400 min tiveram algum passo acima de 50 ms. O mago guarda o passo médio que lê a cada minuto e
    // quantos bots estavam no mundo: dá o custo por bot de cada turno (passo ÷ bots, com a parte fixa junto). Passo médio
    // acima de 40 ms (80% do orçamento) vira achado, no máximo um a cada 30 min. Só lê: nada muda no jogo
    if (s.tickMs > 0) {
      const P = (S.passo ||= { leituras: 0, soma: 0, somaBots: 0, acima25: 0, maior: 0, botsNoMaior: 0, botsMax: 0 });
      P.leituras++; P.soma += s.tickMs; P.somaBots += s.bots || 0;
      if (s.tickMs > 25) P.acima25++;
      if (s.tickMs > P.maior) { P.maior = s.tickMs; P.botsNoMaior = s.bots || 0; }
      P.botsMax = Math.max(P.botsMax, s.bots || 0);
      if (s.tickMs > 40 && Date.now() - passoAvisoT > 30 * 60e3) { passoAvisoT = Date.now(); problema(`Servidor perto do limite: passo médio de ${Math.round(s.tickMs)} ms com ${s.bots ?? '?'} bots (o orçamento é 50 ms)`); }
    }
  } catch (e) { R.servidor.falhasSaude = (R.servidor.falhasSaude || 0) + 1; }
}
let passoAvisoT = 0; // último achado de "Servidor perto do limite" (um a cada 30 min)
// engasgo do servidor (ronda de 2026-12-15, ver lerSaude): 100 ms = duas fotos do mundo seguradas (uma a cada 50 ms)
const ENGASGO_MS = 100;
let engasgoAssin = ''; // a mesma janela do /saude lida duas vezes não conta de novo
function anotarEngasgo(P) {
  if (!P?.partes) return '';
  let parte = '', pico = 0;
  for (const [k, v] of Object.entries(P.partes)) if ((v?.pico || 0) > pico) { pico = v.pico; parte = k; }
  if (pico < ENGASGO_MS) return '';
  let rara = '', maior = 0;
  for (const [k, v] of Object.entries(P.raras || {})) if ((v?.maior || 0) > maior) { maior = v.maior; rara = k; }
  const comRara = rara && maior >= pico / 2; // a conta rara pode ter rodado fora do passo: o texto diz "no mesmo minuto"
  const quem = `${parte} ${Math.round(pico)} ms${comRara ? ` (no mesmo minuto: ${rara} ${Math.round(maior)} ms)` : ''}`;
  const assin = `${P.passos}|${P.ms}|${P.acima}|${pico}`;
  if (assin === engasgoAssin) return quem;
  engasgoAssin = assin;
  const E = (R.servidor.engasgos ||= {}), e = (E[comRara ? `${parte} + ${rara}` : parte] ||= [0, 0]);
  e[0]++; e[1] = Math.max(e[1], Math.round(pico));
  return quem;
}

// ---------- crachá e sessão ----------
let sessao = null;
async function entrarConta() {
  let corpo;
  if (TESTE) corpo = { teste: TESTE, ...(MAGO ? { mago: 1 } : {}) };
  else if (process.env.ACTIONS_ID_TOKEN_REQUEST_URL) { // OIDC do GitHub Actions (permissions: id-token: write)
    const u = `${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=age-of-embers-robo`;
    const r = await fetch(u, { headers: { Authorization: `bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
    corpo = { cracha: (await r.json()).value, ...(MAGO ? { mago: 1 } : {}) };
  } else throw new Error('sem crachá: rode no GitHub Actions ou passe --teste');
  const r = await fetch(`${HTTP}/conta/robo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`servidor recusou o robô (${r.status}): ${await r.text()}`);
  sessao = (await r.json()).sessao;
}

// ---------- o que o app sabe ----------
const eu = { x: 0, y: 0, z: 0, ry: 0, vida: 1, vidaMax: 1, mana: 0, manaMax: 0, morto: false, montado: null, pronto: false };
let di = null, diariaIr = null, diariaT = 0, sementesAntes = -1; // missões diárias (André 2026-11-16): o resumo do servidor e o Ir da diária de plantar
let prog = null, hi = null, corrSeq = 0, ultimaFoto = 0, sala = null, reinicioT = 0;
let rajadaN = -1; // fotos represadas na leva de agora (-1 = fora de uma leva; ver R.fotos)
// foto grande no meio do jogo (R.fotos.jogoB/grandes/grandeDe): a da entrada traz o mundo inteiro e fica de fora
const FOTO_ENTRADA_MS = 30000, FOTO_GRANDE = 50 * 1024, FOTO_ENORME = 200 * 1024;
let entrouT = 0; // performance.now() da última entrada na sala (ligar)
// a parte da foto (chave do topo da mensagem ou da foto) que mais pesa no texto: só nas fotos grandes, que são raras
function partePesada(m) {
  let k0 = '?', n0 = -1, o0 = null;
  for (const [nome, o] of [...Object.entries(m || {}).filter(([k]) => k !== 'foto'), ...Object.entries(m?.foto || {}).map(([k, v]) => ['foto.' + k, v])]) {
    let n = 0; try { n = JSON.stringify(o)?.length || 0; } catch { /* parte que não vira texto */ }
    if (n > n0) { n0 = n; k0 = nome; o0 = o; }
  }
  // conferência nova (ronda de 2026-12-15): de 14 para 15/12 o mago recebeu 11 fotos de ~217 kB no meio do jogo e todas
  // diziam só "eventos". Quando a parte mais pesada é uma lista (eventos), vai junto o tipo (t) do evento mais pesado dela
  // ("eventos:bases"), para a ronda saber qual aviso do servidor manda tanto texto de uma vez. Só conta: nada muda no jogo
  if (Array.isArray(o0)) {
    let t1 = '', n1 = -1;
    for (const e of o0) { let n = 0; try { n = JSON.stringify(e)?.length || 0; } catch { /* idem */ } if (n > n1) { n1 = n; t1 = e?.t != null ? String(e.t) : ''; } }
    if (t1) k0 += ':' + t1;
  }
  return k0;
}
const inimigos = new Map(); // id -> corpo (a foto com área de interesse manda só o que mudou: junta, como online.gd _juntar)
const atacados = new Set();
let esperaResposta = 0, pendenteColeta = null, coletando = 0;

function lerFoto(txt) {
  const agora = performance.now();
  if (ultimaFoto) { const g = agora - ultimaFoto; if (g > 300) R.fotos.atrasadas++; if (g > R.fotos.pior) R.fotos.pior = Math.round(g); if (g > 3000) problema(`Foto do mundo ficou ${Math.round(g / 1000)} s sem chegar (sem queda)`); }
  if (ultimaFoto) { // leva de fotos represadas depois de um soluço de mais de 1 s (R.fotos.represadas e rajada)
    const g = agora - ultimaFoto;
    if (g > 1000) rajadaN = 0;
    else if (rajadaN >= 0 && g < 15) { rajadaN++; R.fotos.represadas++; if (rajadaN > R.fotos.rajada) R.fotos.rajada = rajadaN; }
    else { if (rajadaN >= 20) problema(`Depois de um soluço de rede chegaram ${rajadaN} fotos velhas juntas (${(rajadaN / 20).toFixed(1)} s de jogo de uma vez)`); rajadaN = -1; }
  }
  ultimaFoto = agora; R.fotos.recebidas++;
  R.fotos.bytes += txt.length; if (txt.length > R.fotos.maiorB) R.fotos.maiorB = txt.length;
  const noJogo = entrouT && agora - entrouT > FOTO_ENTRADA_MS; // fora da foto inteira da entrada
  if (noJogo && txt.length > R.fotos.jogoB) R.fotos.jogoB = txt.length;
  let m; try { m = JSON.parse(txt); } catch { R.erros++; return; }
  if (noJogo && txt.length > FOTO_GRANDE) {
    const k = partePesada(m); R.fotos.grandes++; R.fotos.grandeDe[k] = (R.fotos.grandeDe[k] | 0) + 1;
    if (txt.length > FOTO_ENORME) problema(`Foto do mundo de ${Math.round(txt.length / 1024)} kB no meio do jogo (o que mais pesou: ${k})`);
  }
  const F = m.foto;
  for (const j of F.jogadores || []) if (j.id === sala?.sessionId) {
    const morreu = !eu.morto && j.morto;
    Object.assign(eu, { vida: j.vida, vidaMax: j.vidaMax, mana: j.mana, manaMax: j.manaMax || 0, morto: !!j.morto, montado: j.montado || null });
    if (!eu.pronto || j.morto) { eu.x = j.x; eu.y = j.y; eu.z = j.z; eu.pronto = true; } // morto: o servidor leva para a vila
    if (morreu) { R.mortes++; rota = null; if (COMBATE) { mortesT.push(Date.now()); if (mortesT.length > 50) mortesT.shift(); alertaCombate(); } if (campoCaca) { mortesCampo.push({ t: Date.now(), campo: campoCaca.nome }); if (mortesCampo.length > 20) mortesCampo.shift(); } }
    if (j.vidaMax > 0 && !j.morto) R.luta.menorVida = Math.min(R.luta.menorVida, Math.round(j.vida / j.vidaMax * 100) / 100);
  }
  const vistos = new Set();
  for (const e of F.inimigos || []) {
    vistos.add(e.id);
    const a = inimigos.get(e.id);
    if (a && !a.morto && e.morto && atacados.has(e.id)) { R.abates++; atacados.delete(e.id); if (COMBATE) { const km = `${a.nome || e.nome || a.tipo || '?'} Nv ${a.nivel || e.nivel || 0}`; cur.mobs[km] = (cur.mobs[km] || 0) + 1; cur.abates++; } (R.luta.nvMobs ||= {})[a.nivel || e.nivel || 0] = (R.luta.nvMobs[a.nivel || e.nivel || 0] || 0) + 1; const t0 = atacouT.get(e.id); if (t0) { matar.push(performance.now() - t0); atacouT.delete(e.id); if (matar.length > 5000) matar.shift(); } }
    inimigos.set(e.id, a ? Object.assign(a, e) : e);
  }
  for (const k of inimigos.keys()) if (!vistos.has(k)) inimigos.delete(k);
  for (const ev of m.eventos || []) lerEvento(ev);
}
function lerEvento(e) {
  if (e.para && e.para !== sala?.sessionId) return;
  if (e.para && esperaResposta && ['fala', 'aviso', 'prog', 'coletou', 'fabricando', 'compra'].includes(e.t)) { const ms = performance.now() - esperaResposta; if (ms < 5000) respostas.push(ms); if (respostas.length > 5000) respostas.shift(); esperaResposta = 0; }
  if (e.t === 'prog') {
    const antes = prog?.hist;
    if (prog && e.prog) { let g = 0; for (let n = prog.nivel; n < e.prog.nivel; n++) g += xpProximo(n); g += (e.prog.xp | 0) - (prog.xp | 0); if (g > 0) { R.luta.xp += g; cur.xp += g; } }
    prog = e.prog; hi = e.hi || null; if ('di' in e) di = e.di || null;
    // ronda 2026-11-27: o merge do #992 reiniciou o servidor e zerou a conta no meio do turno (Nv 78 -> 1). O robô seguiu
    // indo para o campo Nv 78 da Aurora, pelado, morreu 6 vezes no caminho e caiu na Ilha com 20 de ouro. Morte nunca tira
    // nível (penalidadeMorte): nível menor = conta zerada
    if (R.nivel.ate != null && prog.nivel < R.nivel.ate) contaZerada(R.nivel.ate);
    if (R.nivel.de == null) R.nivel.de = prog.nivel;
    if (COMBATE && R.nivel.ate != null && prog.nivel > R.nivel.ate) alertaCombate();
    if (COMBATE && R.nivel.ate != null && prog.nivel > R.nivel.ate) {
      const cp = Object.entries(cur.campos).sort((a, b) => b[1] - a[1])[0]?.[0] || '', [cn, cv] = cp.split(' Nv ');
      R.combate.niveis.push({ nv: prog.nivel, min: Math.round((Date.now() - R.inicio) / 60e3), mortes: R.mortes, ouro: prog.ouro | 0, atr: prog.atr, eq: fotoEquip(prog.equip),
        campo: { nome: cn || '', nv: Number(cv) || 0 }, mobs: cur.mobs, xp: cur.xp, abates: cur.abates, t: r1(cur.t), drops: cur.drops });
      if (R.combate.niveis.length > 120) R.combate.niveis.shift();
      cur = { mobs: {}, xp: 0, abates: 0, t: tNovo(), campos: {}, drops: {} };
    }
    R.nivel.ate = prog.nivel;
    const h = prog.hist;
    // ronda 2026-11-24: lista de missões do servidor diferente da do robô (merge no meio do turno; robo-escolhas.mjs
    // listaMudou): não conta missão feita, não usa o nome errado e só caça até as listas baterem de novo
    const mudou = listaMudou(HISTORIA, h);
    if (mudou && !listaAvisada) { listaAvisada = true; log('a lista de missões do servidor mudou no meio do turno (merge): só caça; última entregue', h.u); }
    if (antes && h && h.p > antes.p && !puladaAgora && !mudou && !listaMudou(HISTORIA, antes)) { R.missoes.feitas++; R.missoes.lista.push(HISTORIA[antes.p]?.id); if (R.missoes.lista.length > 80) R.missoes.lista.shift(); log('missão feita:', HISTORIA[antes.p]?.nome); }
    puladaAgora = false;
    R.missoes.agora = mudou ? `lista de missões do servidor mudou no meio do turno (merge), só caça; última entregue ${h.u}` : HISTORIA[h?.p] ? `${HISTORIA[h.p].id} ${HISTORIA[h.p].nome}${h.ac ? ` · etapa ${h.e + 1}` : ''}` : 'todas feitas';
  } else if (e.t === 'corrigir') {
    if (process.env.ROBO_DEPURAR && R.correcoes % 50 === 0) log('corrigido de', eu.x.toFixed(1), eu.z.toFixed(1), eu.y.toFixed(1), 'para', e.x, e.z, e.y, 'rota', JSON.stringify(rota?.slice(0, 2)));
    eu.x = e.x; eu.y = e.y; eu.z = e.z; corrSeq = e.c; R.correcoes++; correcoesSeguidas++;
  } else if (e.t === 'aviso') {
    const k = String(e.texto || '').replace(/\d+/g, '#').slice(0, 70);
    R.avisos[k] = (R.avisos[k] || 0) + 1;
    ultimoAviso = e.texto;
    if (/^Mochila cheia/.test(String(e.texto || ''))) cheioT = Date.now();
    if (MAGO && /^(Sem visão do alvo|Longe demais|Nenhum inimigo por perto)/.test(String(e.texto || ''))) magoPertoAte = Date.now() + 3000; // árvore no meio: chega perto
    const cs = /consertou (\d+) peças? por (\d+) de ouro/.exec(String(e.texto || '')); // ronda 2026-11-26
    if (cs) { const C = (R.consertos ||= { vezes: 0, pecas: 0, ouro: 0 }); C.vezes++; C.pecas += +cs[1]; C.ouro += +cs[2]; log('consertou', cs[1], 'peças por', cs[2], 'de ouro'); }
    else if (/^O conserto custa|^Conserte com/.test(String(e.texto || ''))) consertoPausa = Date.now() + 10 * 60e3;
  } else if (e.t === 'drop' && COMBATE) { // peças que caem por raridade (André: "em 20 30 minutos já temos set completo raro")
    for (const it of e.itens || []) if (it.r >= 0) { const k = 'CREÉLM'[it.r] || '?'; R.combate.drops[k] = (R.combate.drops[k] || 0) + 1; cur.drops[k] = (cur.drops[k] || 0) + 1; }
  } else if (e.t === 'fabricando' && COMBATE) { fabricandoAte = Date.now() + ((e.dur || 2) * (e.n || 1) + 1) * 1000;
  } else if (e.t === 'evoluiu' && COMBATE) { (R.combate.evolucoes ||= []).push({ nv: prog?.nivel | 0, min: Math.round((Date.now() - R.inicio) / 60e3), nome: e.nome, ok: !!e.ok }); log('evoluir:', e.ok ? 'evoluiu' : 'falhou', e.nome); evoPlano = null; vestirT = 0;
  } else if (e.t === 'reforco' && COMBATE) { const C = R.combate.reforco; if (e.erro) reforcoPausa = Date.now() + 10 * 60e3; else { C.tentativas++; if (e.ok) C.ok++; C.ouro += e.custo | 0; log('reforço', e.nome, e.de, '->', e.e, e.ok ? 'subiu' : 'falhou', e.custo, 'de ouro'); }
  } else if (e.t === 'preparo' && MAGO) { // kite: o bicho levantou o braço perto dele (o golpe sai ~1,1 s depois)
    const b = inimigos.get(e.id); if (b && !b.morto && d2(eu, b) < KITE.perto) kiteComecar(b, Date.now());
  } else if (e.t === 'conjura' && MAGO && e.id === sala?.sessionId) { canalAte = Date.now() + (HABS[e.hab]?.canal || 0) * 1000; // a magia concentrada dele
  } else if (e.t === 'coletou') { R.coletas++; if (!e.cargas) coletando = 0; }
  else if (e.t === 'vila' && e.id === sala?.sessionId) { // totem ou casinha: o servidor leva o herói para outro lugar
    if (e.fase === 'chegou') { eu.x = e.x; eu.y = e.y; eu.z = e.z; parar(); viajandoAte = 0; casinhaDesde = 0; correcoesSeguidas = 0; R.viagens = (R.viagens || 0) + 1; } // lugar novo: as correções de antes (na névoa) não contam
    else if (e.fase === 'cancela') viajandoAte = 0;
  } else if (e.t === 'leilao') leilaoInfo = e;
  else if (e.t === 'pesca') { pescaT = Date.now(); pescaSt = e.st === 'fim' || e.st === 'pegou' ? '' : e.st; if (e.st === 'pegou') { R.peixes = (R.peixes || 0) + 1; falarT = Date.now(); } if (e.st === 'fim') falarT = Date.now(); }
  else if (e.t === 'reinicio') reinicioT = Date.now();
  else if (e.t === 'diaria_ir') diariaIr = e.alvo || null;
  else if (e.t === 'diaria') { R.diarias ||= { feitas: 0, recebidas: 0 }; if (e.feita) R.diarias.feitas++; if (e.recebeu) R.diarias.recebidas++; }
}
// ---------- diárias (André 2026-11-16) ----------
// Recebe toda diária pronta (o botão Receber da aba). A de monstros anda sozinha com a caça; na missão da Rosa
// ("Tarefas do dia") ele abre a aba e planta as 4 sementes que ela dá numa área de plantio (o Ir da diária).
const qtd = (k) => (prog?.mochila || []).reduce((n, o) => n + (o && o.k === k ? o.n : 0), 0);
function receberDiarias(agora) {
  if (SO_CACAR) return false; // medindo XP da caça: o prêmio da diária não entra na conta
  const D = di?.l?.find((d) => d.n >= d.t && !d.r); if (!D || agora - diariaT < 3000) return false;
  diariaT = agora; acao('diaria', { acao: 'receber', id: D.id }); return true;
}
function plantarDiaria(agora) {
  if (!diariaIr) { if (agora - diariaT > 4000) { diariaT = agora; acao('diaria', { acao: 'ir', id: 'arvores' }); } return; }
  if (!irPara(diariaIr.x, diariaIr.z, 1)) return;
  parar();
  if (agora - diariaT < 3000) return;
  const n = qtd('semente_betula');
  // a última tentativa não plantou (quadrado ocupado, árvore perto): anda 4 m pela área e tenta de novo
  if (sementesAntes === n) diariaIr = { ...diariaIr, x: diariaIr.x + 4 };
  sementesAntes = n; diariaT = agora;
  acao('plantarArvore', { s: 'betula', x: +eu.x.toFixed(2), z: +eu.z.toFixed(2) });
}

// ---------- andar ----------
let rota = null, destino = null, correcoesSeguidas = 0, ultimoAviso = '';
const velocidade = () => (eu.montado ? MONTARIAS[eu.montado]?.correr || HEROI.correr : HEROI.correr) * 0.9;
function irPara(x, z, perto = 1.5) {
  if (destino && Math.hypot(destino.x - x, destino.z - z) < 0.5 && destino.perto === perto && rota) return d2(eu, destino) <= perto;
  destino = { x, z, perto };
  const r = planejarRota(MAPA_CLAREIRA, eu, destino);
  rota = r.pontos ? [...r.pontos] : [{ x, z }]; // outra terra ou mar no meio: tenta reto (o servidor corrige se não der)
  // a estrada passa por região ainda na névoa (o app desliga esses pontos: rota.gd _desligar_nevoa): vai reto
  if (prog && rota.some((q) => zonaFechadaEm(prog, q.x, q.z))) rota = [{ x, z }];
  if (r.bloqueio) bloqueio = r.bloqueio;
  if (r.metros > 45 && !eu.montado && prog && liberado(prog, 'lobo')) mandar('montar');
  return d2(eu, destino) <= perto;
}
let bloqueio = '', reto = false;
function andar(dt) {
  const k = velK; velK = 1; // velK: o combate de teste recua devagar depois de puxar (passoBorda)
  if (coletando && Date.now() - coletando > 25000) coletando = 0; // a coleta acabou sem aviso (etapa pulada, veio esgotado): volta a andar
  if (!rota?.length || eu.morto || coletando) return false;
  let resta = velocidade() * dt * k;
  while (resta > 0 && rota.length) {
    const p = rota[0], d = d2(eu, p);
    const final = rota.length === 1, para = final ? Math.max(0, destino.perto * 0.6) : 0;
    if (d - para <= resta) { if (!final) { eu.x = p.x; eu.z = p.z; resta -= d; rota.shift(); continue; } const k = Math.max(0, d - para) / (d || 1); eu.x += (p.x - eu.x) * k; eu.z += (p.z - eu.z) * k; rota = []; break; }
    eu.ry = Math.atan2(p.x - eu.x, p.z - eu.z);
    eu.x += (p.x - eu.x) / d * resta; eu.z += (p.z - eu.z) / d * resta; resta = 0;
  }
  eu.y = T.altura(eu.x, eu.z, eu.y + 0.6);
  return true;
}
function parar() { rota = null; destino = null; }
// conferência nova (ronda de 2026-12-07; André no mesmo dia: o caminho automático "travando em cerca o tempo todo... em
// casas de cidade"): o robô anda pela mesma rota do botão Ir do app (planejarRota). Seguindo a rota com mais de 3 m pela
// frente e 10 s sem sair de 1,5 m do lugar (o servidor devolve o passo: cerca, casa, parede, árvore), conta "preso no
// caminho", com o lugar (célula de 10 m) e para onde ia. Só lê: o robô continua fazendo o que já fazia.
const PRESO = { s: 10, m: 1.5, falta: 3 };
let presoRef = null, presoAvisoT = 0;
// Sem foto do mundo há mais de 1 s, o servidor parou (reinício das 5h e das 14h ou de um merge: em 09/12 o único "preso"
// do turno foi às 07:59 UTC, o minuto do reinício das 5h): o passo não volta e não é o caminho. Recomeça a contar
function presoNoCaminho(agora, andou) {
  if (!andou || kite || !destino || eu.morto || d2(eu, destino) <= PRESO.falta || performance.now() - ultimaFoto > 1000) { presoRef = null; return; }
  if (!presoRef || Math.hypot(eu.x - presoRef.x, eu.z - presoRef.z) > PRESO.m) { presoRef = { t: agora, x: eu.x, z: eu.z }; return; }
  if (agora - presoRef.t < PRESO.s * 1000) return;
  const C = (R.caminho ||= { presos: 0, lugares: {} });
  const k = `${Math.round(eu.x / 10) * 10},${Math.round(eu.z / 10) * 10}`;
  C.presos++; C.lugares[k] = (C.lugares[k] || 0) + 1;
  C.ultimo = { x: Math.round(eu.x), z: Math.round(eu.z), para: { x: Math.round(destino.x), z: Math.round(destino.z) }, h: new Date(agora).toISOString().slice(11, 16) };
  if (agora - presoAvisoT > 10 * 60e3) { presoAvisoT = agora; problema(`Preso no caminho: ${PRESO.s} s sem sair do lugar em (${C.ultimo.x}, ${C.ultimo.z}), indo para (${C.ultimo.para.x}, ${C.ultimo.para.z})`); }
  presoRef = { t: agora, x: eu.x, z: eu.z };
}

// ---------- mensagens ----------
function mandar(tipo, dados) { try { sala?.send(tipo, dados); } catch { /* caiu: a volta cuida */ } }
function acao(tipo, dados) { esperaResposta = performance.now(); mandar(tipo, dados); }

// ---------- lutar ----------
// poção: o servidor só deixa outra do mesmo tipo depois de POCAO_RECARGA s (antes ele tentava a de vida a cada 6 s e
// levava "Espere # s para outra poção de vida"); meio segundo a mais pela demora da rede
let golpeT = 0, skillT = 0, curaT = 0, pocaoT = 0, manaT = 0, lutaT = 0, lutaVida = 0; const POCAO_MS = POCAO_RECARGA * 1000 + 500;
// mago: de quantos metros ele lança (sem visão do alvo, chega perto por 3 s); 0 = guerreiro (corpo a corpo, como sempre)
let magoPertoAte = 0; const alcanceMago = (agora) => (!MAGO ? 0 : agora < magoPertoAte ? 2.5 : ALCANCE_MAGO);
function alvoPerto(raio = 30, treino = false, serve = null) { // serve(e): só os que servem (combate de teste: o nível do campo)
  let b = null, md = raio;
  for (const e of inimigos.values()) {
    if (e.morto || NOMES_BOSS.has(e.nome)) continue; // boss de mundo é dos jogadores de verdade
    if (NOMES_TREINO.has(e.nome) !== treino) continue; // espantalho só na missão de treino; na de treino, só ele
    if (serve && !serve(e)) continue;
    const d = d2(eu, e); if (d < md) { md = d; b = e; }
  }
  return b;
}
// ---------- mago: kite (André 2026-11-30; as regras e os números em robo-escolhas.mjs KITE e rumoKite) ----------
// O bicho levanta o braço a menos de KITE.perto m (lerEvento 'preparo'): o mago corre para longe dele até KITE.longe m, no
// máximo KITE.max s, atirando a Faísca (não concentra e deixa o bicho lento), a Cura e as poções; parado de novo (o bicho
// fica parado até o golpe acabar), lança o resto como antes. Puxar um por vez e as magias sorteadas continuam iguais
// (sem combo, André 2026-11-30). O guerreiro não muda.
let kite = null, kiteLado = 1, kitePausaAte = 0, canalAte = 0; // kite: { de: id do bicho, desde, ate, t0, x0, z0 }; canalAte: ms
function kiteComecar(b, agora) {
  if (eu.morto || agora < kitePausaAte || (kite && kite.de === b.id && agora < kite.ate)) return;
  const desde = kiteDesde(canalAte, agora); if (desde > agora) R.luta.kite.terminou++;
  kite = { de: b.id, desde, ate: desde + KITE.max * 1000, t0: 0, x0: 0, z0: 0 }; kiteLado = -kiteLado; R.luta.kite.vezes++;
  if (DEPURA) log(`kite: ${b.nome} levantou o braço a ${d2(eu, b).toFixed(1)} m${desde > agora ? ' (termina a magia antes)' : ''}`);
}
function kitePreso(agora) { R.luta.kite.preso++; kitePausaAte = agora + KITE.pausa * 1000; kite = null; parar(); if (DEPURA) log('kite: preso, briga parado por', KITE.pausa, 's'); return 0; }
// 0 = nada (luta como antes); 1 = correndo do golpe; 2 = parado terminando a magia concentrada para depois correr
function kitePasso(agora) {
  if (!kite) return 0;
  const b = inimigos.get(kite.de);
  if (!b || b.morto || eu.morto || agora > kite.ate || d2(eu, b) >= KITE.longe) { if (kite.t0) parar(); kite = null; return 0; }
  if (agora < kite.desde) return 2;
  if (!kite.t0) { kite.t0 = agora; kite.x0 = eu.x; kite.z0 = eu.z; }
  else if (agora - kite.t0 > KITE.preso * 1000 && Math.hypot(eu.x - kite.x0, eu.z - kite.z0) < 1) return kitePreso(agora);
  const outros = []; for (const o of inimigos.values()) if (o !== b && !o.morto && !NOMES_TREINO.has(o.nome) && !NOMES_BOSS.has(o.nome)) outros.push(o);
  const p = rumoKite(eu, b, outros, (q) => pisavel(q), kiteLado);
  if (!p) return kitePreso(agora);
  destino = { x: p.x, z: p.z, perto: 0.2 }; rota = [p]; // reto, a toda (andar)
  return 1;
}
function lutar(e, agora, alcance = 1.8, borda = false) { // alcance: o golpe pega até 2,3 m; borda: puxando pela borda (não avança para dentro do campo)
  const k = MAGO ? kitePasso(agora) : 0; // mago: 1 = correndo do golpe do bicho (kite), 2 = termina a magia e corre
  const am = alcanceMago(agora); if (am) alcance = Math.max(alcance, am); // mago: lança de longe e fica parado (andar cancela a magia)
  if (!k && d2(eu, e) > alcance) { irPara(e.x, e.z, am ? am - 1 : 1.4); return; }
  if (k !== 1) parar();
  { // como ele mata (R.luta.dist e R.luta.dano): só conta, nada muda na luta
    const dt = agora - lutaT, d = d2(eu, e), f = d <= 3 ? 'perto' : d <= 6 ? 'meio' : 'longe';
    if (dt > 0 && dt < 500) { R.luta.dist[f] += dt / 1000; if (lutaVida > eu.vida && eu.vidaMax > 0) R.luta.dano[f] += (lutaVida - eu.vida) / eu.vidaMax; }
    lutaT = agora; lutaVida = eu.vida;
  }
  if (k !== 1) eu.ry = Math.atan2(e.x - eu.x, e.z - eu.z); // correndo: olha para onde vai (o servidor vira para o alvo no tiro)
  atacados.add(e.id); if (!atacouT.has(e.id)) atacouT.set(e.id, performance.now());
  if (k === 2) return;
  if (eu.vida < eu.vidaMax * 0.4 && eu.mana >= CURA.mana && agora - curaT > CURA.cd * 1000) { curaT = agora; R.luta.curas++; mandar('habilidade', 9); return; }
  // 2026-11-16: morreu 40 vezes num turno (perdeu milhares de ouro no Pedra-Viva) sem tomar poção nenhuma
  if (eu.vida < eu.vidaMax * 0.35 && agora - pocaoT > POCAO_MS) { const i = lugarPocao(prog?.mochila, 'pocao'); if (i >= 0) { pocaoT = agora; R.luta.pocoes++; acao('item', { acao: 'usar', i }); return; } }
  // André 2026-11-28: "Quando acaba a mana. Ele deveria. Tendo na bag, é óbvio." Sem mana nem para a Cura, bebe a de mana
  // (querPocaoMana e lugarPocao em ferramentas/robo/robo-escolhas.mjs)
  if (agora - manaT > POCAO_MS && querPocaoMana(eu, e, CURA.mana)) { const i = lugarPocao(prog?.mochila, 'pocao_mana'); if (i >= 0) { manaT = agora; R.luta.pocoesMana++; acao('item', { acao: 'usar', i }); return; } }
  if (!k && agora - skillT > 1500 && prog?.barras?.[ARMA]) { // correndo, só a Faísca (as da barra concentram: andar cancela)
    const d = d2(eu, e); // mago: só a magia que pega daqui (área em volta dele só com o bicho dentro) e nunca o Salto Arcano
    const l = prog.barras[ARMA].filter((k) => k && (HABS[k]?.libera || 0) <= (prog.nivel || 1) && !(eu.mana < (HABS[k]?.mana || 0)) && !(borda && HABS[k]?.dash) && (!MAGO || magiaServe(HABS[k], d))); if (l.length) { skillT = agora; const k = l[Math.floor(Math.random() * l.length)]; R.luta.usos[k] = (R.luta.usos[k] || 0) + 1; mandar('habQ', k); return; }
  }
  if (agora - golpeT > 450) { golpeT = agora; R.luta.usos[BASICO] = (R.luta.usos[BASICO] || 0) + 1; mandar('habQ', BASICO); }
}

// ---------- viajar de terra (ronda 2026-11-25: 10 h no Nv 74 caçando bicho Nv 48 em Vael com a Aurora aberta) ----------
// O mar separa Vael, a Ilha do Meio e a Aurora, e a pé a rota não atravessa. Com o totem de lá já visitado (como o
// jogador), vai ao totem mais perto aqui, pede a viagem e espera o canal (TOTENS.canal s parado). true = está viajando.
// Viagem que não dá certo em 6 min (ouro, névoa, totem longe) vira achado e essa terra fica de fora por 30 min.
let viagem = null; const terraFalhou = new Map(); // terra -> até quando não tenta de novo
const TERRA_VILA = terraEm(CACA, MAPA_CLAREIRA.nascimento.x, MAPA_CLAREIRA.nascimento.z); // para onde a casinha leva (sem base de clã)
function totemAqui() { // o totem aberto mais perto na terra em que ele está (para sair; não precisa ser visitado)
  const minha = terraEm(CACA, eu.x, eu.z);
  return TOTENS.lista.filter((t) => terraEm(CACA, t.x, t.z) === minha && !(prog && zonaFechadaEm(prog, t.x, t.z))).sort((a, b) => d2(eu, a) - d2(eu, b))[0] || null;
}
// Ronda 2026-11-25: o "zerar" do fim da história (missaoTeste) deixa o robô onde está, e lá (Aurora, Ilha, fundo de Vael)
// tudo volta para a névoa: o servidor recusa todo passo dele, nem até o totem. Como o jogador, usa a casinha (volta para a
// vila: VOLTA_VILA.canal s parado, recarga de VOLTA_VILA.cd s). true = está voltando.
let casinhaT = 0, casinhaDesde = 0, casinhaPausa = 0;
function presoNaNevoa() { return !!(prog && zonaFechadaEm(prog, eu.x, eu.z)); }
function casinha(agora, motivo) {
  if ((prog?.vilaAte || 0) > Date.now() || agora < casinhaPausa) return false; // recarga (ou não deu há pouco)
  if (agora < viajandoAte) return true; // canalizando
  // ronda 2026-11-27: pediu e não chegou em 3 min (o servidor recusa calado pulando ou nadando): anota e deixa quem chamou seguir
  if (!casinhaDesde || agora - casinhaT > 30e3) casinhaDesde = agora; // pedido novo (o de antes foi largado)
  if (agora - casinhaDesde > 3 * 60e3) { problema(`Casinha não levou para a vila em 3 min (${motivo})${ultimoAviso ? `, último aviso: ${ultimoAviso}` : ''}`); casinhaDesde = 0; casinhaPausa = agora + 10 * 60e3; return false; }
  const bicho = alvoPerto(5); if (bicho) { lutar(bicho, agora); return true; } // apanhando: o canal cancela com dano
  parar();
  if (agora - casinhaT < 4000) return true;
  if (!casinhaT || agora - casinhaT > 60e3) log(`volta para a vila pela casinha (${motivo})`);
  casinhaT = agora; viajandoAte = agora + (VOLTA_VILA.canal + 3) * 1000;
  acao('vila');
  return true;
}
function viajarParaTerra(terra, agora, motivo, perto) {
  const aqui = terraEm(CACA, eu.x, eu.z);
  if (terra === aqui) { if (viagem) { log('chegou na terra', terra, `(${viagem.motivo})`); viagem = null; } return false; }
  if ((terraFalhou.get(terra) || 0) > agora || !prog) return false;
  const para = totemDaTerra(TOTENS.lista, CACA, terra, prog.totens || [], (t) => !!zonaFechadaEm(prog, t.x, t.z), perto?.x ?? eu.x, perto?.z ?? eu.z);
  const de = totemAqui();
  if (!para || !de) return false;
  // viagem largada no meio (foi vender, vestir) e retomada depois de 30 s: conta os 6 min de novo
  if (!viagem || viagem.terra !== terra || agora - viagem.ultT > 30e3) { viagem = { terra, motivo, t0: agora, pediuT: 0 }; log(`vai de totem para a terra ${terra} (${motivo}): ${de.nome} -> ${para.nome}`); }
  viagem.ultT = agora;
  if (agora - viagem.t0 > 6 * 60e3) {
    terraFalhou.set(terra, agora + 30 * 60e3);
    problema(`Viagem de totem para a terra ${terra} (${motivo}) não deu certo em 6 min${ultimoAviso ? `, último aviso: ${ultimoAviso}` : ''}`);
    viagem = null; return false;
  }
  // ronda 2026-11-27: zerado, ele caiu na Ilha com 20 de ouro (o totem da Clareira custa 50) e passou o turno andando contra
  // o mar. Para a terra da vila a casinha é de graça: vai por ela quando o ouro não paga o totem (em recarga, tenta o totem;
  // os 6 min acima valem para os dois)
  if ((prog.ouro | 0) < taxaTotem(de, para) && terra === TERRA_VILA && casinha(agora, `${motivo}, sem ouro para o totem`)) return true;
  if (agora < viajandoAte) return true; // canalizando no totem
  const bicho = alvoPerto(5); if (bicho) { lutar(bicho, agora); return true; } // apanhando no caminho: o canal cancela com dano
  if (!irPara(de.x, de.z, 3)) return true;
  parar();
  if (agora - viagem.pediuT < 4000) return true;
  viagem.pediuT = agora; viajandoAte = agora + (TOTENS.canal + 3) * 1000;
  acao('totem', { para: para.id });
  return true;
}

// ---------- caçar (sem missão para o nível dele, ou esperando) ----------
let campoCaca = null, campoT = 0, campoNv = 0; // campoNv: o nível dele quando escolheu o campo
const camposRuins = new Set(); let campoXp = -2, campoXpT = 0; // campos onde não ganhou XP neste turno
const mortesCampo = []; // onde e quando morreu caçando (campoPerigoso: 3 mortes em 10 min no mesmo campo, troca)
// ronda 2026-11-26: o campo trocado por morte volta a valer depois de 30 min. Antes ficava de fora o turno todo: na noite de
// 25/11 ele saiu da Aurora e da Ilha em 1 h e passou as 4 h e meia seguintes no Nv 47 de Vael, sem tentar de novo
const perigosoAte = new Map(); const PERIGOSO_MIN = 30;
let cacaViagem = null; const faltaAvisada = new Set(); // a terra para onde vai caçar; terras sem totem já anotadas no turno
let cacaPonto = null; // o ponto sorteado no campo (fixo até chegar ou trocar de campo)
// ronda 2026-11-27: a conta foi zerada no meio do turno (combate de teste, COMBATE_TESTE.zerar). Campo, viagem e terras
// recusadas eram do nível de antes: esquece tudo. O grind do teste conta daqui (R.combate.zerou: minuto do turno, nível de
// antes e de agora, mortes até ali); o que ele juntou antes (mortes, conserto, avisos de upgrade) não vale para o teste
function contaZerada(de) {
  log(`a conta foi zerada no meio do turno (Nv ${de} -> ${prog.nivel}): esquece campo e viagem e conta o grind do zero`);
  campoCaca = null; campoT = 0; cacaViagem = null; cacaPonto = null; viagem = null; parar();
  camposRuins.clear(); terraFalhou.clear(); perigosoAte.clear(); faltaAvisada.clear(); mortesCampo.length = 0;
  if (!COMBATE) return;
  R.combate.zerou = { min: Math.round((Date.now() - R.inicio) / 60e3), de, nv: prog.nivel, mortes: R.mortes };
  Object.assign(R.combate, { niveis: [], reforco: { tentativas: 0, ok: 0, ouro: 0 }, drops: {}, vestiu: [], t: tNovo(), puxadas: { n: 0, juntos: 0, falhou: 0 }, descansos: { n: 0, seg: 0, interrompidos: 0 } });
  puxa = null; descansando = false; descansoP = null; naBorda = false; bordaCampo = null; naoPuxa.clear();
  delete R.combate.alerta; delete R.consertos;
  R.problemas = R.problemas.filter((p) => !p.startsWith('Combate de teste:'));
  cur = { mobs: {}, xp: 0, abates: 0, t: tNovo(), campos: {}, drops: {} }; mortesT.length = 0;
}
// combate de teste (André 2026-11-27: "ele sempre grinde no nível do mob que ele é... peguei ele nível 50 grindando em mob
// nível 1"): o campo de nível mais alto que não passa do dele, em qualquer terra (vai de totem), sem fugir do campo onde morre
// (as mortes são o que a gente mede). Só o campo sem XP há 10 min (caminho travado) fica de fora. Escolhe de novo quando sobe
// de nível e a cada 20 min. true = está indo para outra terra (totem ou casinha) e quem chamou para por aqui
function campoCombate(agora, podeViajar) {
  const nv = prog?.nivel || 1;
  if (campoCaca && campoNv === nv && agora - campoT <= 20 * 60e3) return false;
  if (camposRuins.size >= 6) camposRuins.clear(); // nenhum serviu: tenta todos de novo
  const terra = terraDoCampo, minha = terraEm(CACA, eu.x, eu.z);
  const livre = (c) => !c.boss && !/^Covil/.test(c.nome || '') && !camposRuins.has(c.nome) && !(prog && zonaFechadaEm(prog, c.x, c.z));
  const cand = CACA.filter(livre), ate = cand.filter((c) => (c.nivel || 1) <= nv);
  const melhor = (ate.length ? ate : cand).sort((a, b) => (ate.length ? (b.nivel || 1) - (a.nivel || 1) : (a.nivel || 1) - (b.nivel || 1)) || d2(eu, a) - d2(eu, b))[0]; // o de nível mais alto que não passa do dele
  if (!melhor) return false;
  const escolher = (c) => { campoCaca = c; campoT = agora; campoNv = nv; perigosoAte.clear(); R.caca = { terra: minha, campo: c.nome, nivel: c.nivel || 1, totens: prog?.totens || [] }; };
  if (terra(melhor) === minha) { escolher(melhor); return false; }
  if (podeViajar && !((terraFalhou.get(terra(melhor)) || 0) > agora)) { cacaViagem = { terra: terra(melhor), campo: melhor }; log(`campo do nível (Nv ${melhor.nivel}) em outra terra: vai de totem`, melhor.nome); return true; }
  // o totem para lá não deu (ouro): caça no mais forte daqui até o nível dele e tenta de novo em 20 min
  const aqui = ate.filter((c) => terra(c) === minha).sort((a, b) => (b.nivel || 1) - (a.nivel || 1) || d2(eu, a) - d2(eu, b))[0];
  if (aqui) { escolher(aqui); return false; }
  // ronda 2026-11-27: Nv 1 na Ilha, o totem não deu e aqui não tem campo até o nível dele. O jeito de antes escolhia o campo
  // Nv 1 de Vael e ele passou o turno andando contra o mar: volta pela casinha (de graça, leva à vila) ou espera a recarga
  campoCaca = null;
  R.caca = { terra: minha, vai: TERRA_VILA, campo: melhor.nome, nivel: melhor.nivel || 1, casinha: true, totens: prog?.totens || [] };
  if (casinha(agora, `nenhum campo até o Nv ${nv} em ${minha}`)) return true;
  parar(); return false; // recarga: espera parado (briga só com o que encostar)
}
// ---------- combate de teste: puxar pela borda e descansar (André 2026-11-27: "ensina sim", com o robô zerado de novo) ----------
// Bicho sem alvo vem no herói mais perto a até 14 m (simulacao.js passoInimigo: maisPerto(b, 14)) e todos batem juntos
// (aoMesmoTempo 99). Entrando no meio do campo, os 11 vinham de uma vez: Nv 21-30 morrendo ~30 vezes por hora. Agora faz
// como o jogador: chega pela borda e puxa um bicho por vez. Os bichos ficam parados em casa, então dá para ver antes por
// onde ir: anda reto até o primeiro ponto em que um bicho fica a 13,2 m, e só vai se esse primeiro for um bicho do nível
// do campo e o segundo mais perto ficar a 14,6 m ou mais (só um vem). Lá, dá uns passos para trás devagar (o bicho segue
// e a briga fica longe dos outros) e espera ele chegar. Sem nada vindo e com menos de metade da vida, sai uns metros para
// fora e descansa até 90%. Não foge de briga começada (as mortes são o que o teste mede)
const DEPURA = !!process.env.ROBO_DEPURA; // conta cada puxão no log (teste local)
const PARA = 13.2, LIVRE = 14.6, VEM = 13.5; // VEM: a menos disso o bicho já está vindo (ele para a 13,2 m do puxado)
let puxa = null, descansando = false, descansoT = 0, descansoP = null, velK = 1; // velK: andar devagar (o recuo do puxão)
const naoPuxa = new Map(); // id -> até quando (não deu para puxar)
let naBorda = false, bordaCampo = null; // perto do campo: entra a r + 14 m do centro e sai a r + 20 m (sem ir e vir na divisa)
const pisavel = (p, m = 0.8) => dentroDoMapa(MAPA_CLAREIRA, p.x, p.z, m);
// anda reto de eu até a: o primeiro ponto em que algum bicho fica a menos de PARA (null = ninguém no caminho todo)
function primeiroNoCaminho(a, lista) {
  const n = Math.max(1, Math.ceil(d2(eu, a) / 0.25));
  for (let i = 0; i <= n; i++) {
    const p = { x: eu.x + (a.x - eu.x) * i / n, z: eu.z + (a.z - eu.z) * i / n };
    let d1 = 1e9, o1 = null, dSeg = 1e9;
    for (const o of lista) { const d = d2(p, o); if (d < d1) { dSeg = d1; d1 = d; o1 = o; } else if (d < dSeg) dSeg = d; }
    if (d1 < PARA) return { p, o: o1, folga: dSeg, i, n };
    if (i % 8 === 4 && !pisavel(p, 0.3)) return null; // o caminho sai do chão do mapa (mata fechada)
  }
  return null;
}
// mira pontos a 12,9 m do bicho, começando pelo lado em que o robô está e abrindo de 15 em 15 graus. O ponto de parar
// fica a minDc m do centro ou mais: no teste local ele ia puxando cada vez mais para dentro (do 20,7 m ao 6,4 m do centro)
// e lá todo bicho que renasce (1,5 s depois de cada morte, em qualquer canto do campo) já vinha nele
function planoPuxar(m, lista, c, minDc) {
  const a0 = Math.atan2(eu.z - m.z, eu.x - m.x); let melhor = null;
  for (let k = 0; k <= 6; k++) for (const s of k ? [1, -1] : [1]) {
    const a = a0 + s * k * Math.PI / 12, alvo = { x: m.x + Math.cos(a) * 12.9, z: m.z + Math.sin(a) * 12.9 };
    const r = primeiroNoCaminho(alvo, lista);
    if (!r || r.o !== m || d2(r.p, c) < minDc || !pisavel(r.p)) continue;
    if (!melhor || r.folga > melhor.folga) melhor = r;
    if (r.folga >= LIVRE) return melhor;
  }
  return melhor;
}
function irReto(x, z, perto = 0.8) { // perto do campo: reto (as árvores só desviam), sem refazer a rota a cada passo
  if (Math.hypot(eu.x - x, eu.z - z) <= perto) { parar(); return true; } // chegou: fica parado (não "corre" no lugar)
  if (!destino || Math.hypot(destino.x - x, destino.z - z) > 0.5 || destino.perto !== perto || !rota?.length) { destino = { x, z, perto }; rota = [{ x, z }]; }
  return false;
}
function fimDescanso(agora, interrompido = false) { // conta o tempo descansando (R.combate.descansos)
  if (!descansando) return;
  descansando = false; descansoP = null; R.combate.descansos.seg += Math.round((agora - descansoT) / 1000); if (interrompido) R.combate.descansos.interrompidos++;
}
function curarParado(agora) { // a cura (skill 9) acelera o descanso, como o jogador faz
  if (eu.vida < eu.vidaMax * 0.9 && eu.mana >= CURA.mana && agora - curaT > CURA.cd * 1000) { curaT = agora; R.luta.curas++; mandar('habilidade', 9); }
}
// true = cuidou deste passo (briga, espera, puxa ou descansa); false = ainda longe do campo (anda até ele pela rota)
function passoBorda(agora, c) {
  if (bordaCampo !== c) { bordaCampo = c; naBorda = false; puxa = null; }
  const R0 = c.r || 12;
  naBorda = d2(eu, c) <= R0 + (naBorda ? 20 : 14);
  if (!naBorda) { fimDescanso(agora); puxa = null; return false; }
  const lista = []; for (const o of inimigos.values()) if (!o.morto && !NOMES_TREINO.has(o.nome) && !NOMES_BOSS.has(o.nome)) lista.push(o);
  // 1) o que já vem nele (a menos de 13,5 m): briga com o mais perto. Espera ele chegar (ir para cima leva ao meio do campo);
  // logo depois de puxar, recua devagar pelo caminho por onde veio
  let e = null, md = 1e9;
  for (const o of lista) { const d = d2(eu, o); if (d < VEM && d < md) { md = d; e = o; } }
  if (e) {
    fimDescanso(agora, true);
    if (!puxa?.vem || puxa.vem !== e.id) {
      puxa = { campo: c, vem: e.id, desde: agora, recuo: puxa?.recuo && puxa.alvo === e.id ? puxa.recuo : null };
      if (DEPURA) log(`vem ${e.nome} Nv ${e.nivel} a ${md.toFixed(1)} m; vindo: ${lista.filter((o) => d2(eu, o) < VEM).length}, vida ${Math.round(eu.vida / eu.vidaMax * 100)}%, ele a ${d2(eu, c).toFixed(1)} m do centro${puxa.recuo ? ' (recua)' : ''}`);
    }
    if (md <= 2.2) puxa.perto = agora;
    // ir até onde o bicho está não chega a 14,6 m de outro (que ainda não vem): aí vai atrás e usa todas as skills, até o dash
    const seguro = lista.every((o) => o === e || d2(eu, o) < VEM || d2(o, e) >= LIVRE);
    if (seguro && md <= 5 && puxa.perto) { lutar(e, agora, 2.2); return true; }
    if (MAGO && md <= alcanceMago(agora)) { lutar(e, agora, 2.2, !seguro); return true; } // mago: lança no que vem assim que a magia pega
    // senão, longe do golpe: espera ele voltar (empurrado pelo golpe, ele volta sozinho; ir atrás leva para o meio do campo)
    if (md > 2.2 && agora - Math.max(puxa.desde, puxa.perto || 0) < 6000) {
      if (eu.vida < eu.vidaMax * 0.4) curarParado(agora);
      if (puxa.recuo && md > 4 && !irReto(puxa.recuo.x, puxa.recuo.z, 0.5)) { velK = 0.35; return true; }
      parar(); eu.ry = Math.atan2(e.x - eu.x, e.z - eu.z); return true;
    }
    lutar(e, agora, 2.2, !seguro); return true; // chegou (ou não veio em 6 s: vai nele)
  }
  if (puxa?.vem) puxa = null;
  // 2) nada vindo: com menos de metade da vida, sai uns metros para fora do campo e descansa até 90%
  if (descansando || eu.vida < eu.vidaMax * 0.5) {
    if (!descansando) {
      descansando = true; descansoT = agora; R.combate.descansos.n++; if (DEPURA) log(`descansa com ${Math.round(eu.vida / eu.vidaMax * 100)}% da vida`);
      const dx = eu.x - c.x, dz = eu.z - c.z, L = Math.hypot(dx, dz) || 1, p = { x: eu.x + dx / L * 5, z: eu.z + dz / L * 5 };
      descansoP = pisavel(p, 1) && lista.every((o) => d2(p, o) > d2(eu, o)) ? p : null;
    }
    if (eu.vida >= eu.vidaMax * 0.9) fimDescanso(agora);
    else { if (!descansoP || irReto(descansoP.x, descansoP.z)) { descansoP = null; parar(); } curarParado(agora); return true; }
  }
  // 3) puxa um: o bicho do nível do campo (até o dele) mais perto que dá para puxar sozinho
  for (const [k, ate] of naoPuxa) if (ate < agora) naoPuxa.delete(k);
  if (puxa?.alvo) {
    const m = inimigos.get(puxa.alvo);
    if (m && !m.morto && agora - puxa.desde < 15000) { irReto(puxa.x, puxa.z, 0.4); return true; }
    if (m && !m.morto) { naoPuxa.set(m.id, agora + 60e3); R.combate.puxadas.falhou++; }
    puxa = null;
  }
  const nvC = c.nivel || 1, nvMax = Math.max(prog?.nivel || 1, nvC);
  const cands = lista.filter((m) => (m.nivel || 1) >= nvC && (m.nivel || 1) <= nvMax && d2(m, c) <= R0 + 3 && !naoPuxa.has(m.id))
    .sort((a, b) => d2(eu, a) - d2(eu, b)).slice(0, 6);
  // dentro do campo sem nada vindo (o campo em volta dele morreu): volta para a borda antes de puxar de novo
  const dc = d2(eu, c);
  if (dc < R0 + 6) {
    const k = (R0 + 7) / (dc || 1), fora = { x: c.x + (eu.x - c.x) * k, z: c.z + (eu.z - c.z) * k };
    if (dc > 0.5 && pisavel(fora, 1) && !primeiroNoCaminho(fora, lista)) { irReto(fora.x, fora.z); return true; }
  }
  let melhor = null;
  for (const minDc of [R0 + 6, R0 + 3, R0]) { // da borda de fora; sem ninguém para puxar de lá, um pouco mais para dentro
    for (const m of cands) { const r = planoPuxar(m, lista, c, minDc); if (r && (!melhor || r.folga > melhor.folga)) melhor = { ...r, m }; if (melhor?.folga >= LIVRE) break; }
    if (melhor) break;
  }
  if (!melhor) { // ninguém para puxar daqui: chega mais perto pela rota (o caminho reto saía do mapa) ou espera o campo renascer
    if (cands.length && dc > R0 + 8) { irPara(c.x, c.z, R0 + 6); return true; }
    parar(); return true;
  }
  const volta = { x: eu.x - melhor.p.x, z: eu.z - melhor.p.z }, L = Math.hypot(volta.x, volta.z);
  const recuo = L > 0.5 ? { x: melhor.p.x + volta.x / L * Math.min(3, L), z: melhor.p.z + volta.z / L * Math.min(3, L) } : null;
  puxa = { campo: c, alvo: melhor.m.id, x: melhor.p.x, z: melhor.p.z, desde: agora, recuo };
  R.combate.puxadas.n++; if (melhor.folga < LIVRE) R.combate.puxadas.juntos++;
  if (DEPURA) log(`puxa ${melhor.m.nome} Nv ${melhor.m.nivel} a ${d2(eu, melhor.m).toFixed(1)} m, o 2º fica a ${melhor.folga.toFixed(1)} m`);
  irReto(melhor.p.x, melhor.p.z, 0.4); return true;
}

// podeViajar: só quando ele caça para subir de nível (sem missão do nível, --cacar); caçando no meio de uma etapa ele
// fica na terra dele (senão ia e voltava entre a terra da etapa e a do campo)
function cacar(agora, podeViajar = false) {
  if (cacaViagem) {
    if (!podeViajar) cacaViagem = null;
    else if (viajarParaTerra(cacaViagem.terra, agora, `caçar no ${cacaViagem.campo.nome}`, cacaViagem.campo)) return;
    else { if (terraEm(CACA, eu.x, eu.z) === cacaViagem.terra) { campoCaca = null; campoT = 0; } cacaViagem = null; }
  }
  // ronda 2026-11-27: no combate de teste o campo do nível é escolhido ANTES de brigar. Escolhendo depois, num campo cheio
  // sempre tinha bicho encostado e ele não saía: no teste local ficou do Nv 5 ao 7 matando Puglin Nv 1
  if (COMBATE && !CAMPO && campoCombate(agora, podeViajar)) return;
  // ronda 2026-11-17: com raio de 40 m em volta dele, o robô ficava na vila matando Puglin Nv 1 (renasce sempre) e nunca
  // chegava ao campo do nível. Agora: só o que está no campo, ou o que encosta nele (até 5 m) no caminho
  let e;
  if (COMBATE && !CAMPO && campoCaca) {
    // campo onde ficou 10 min sem ganhar XP (caminho travado, nenhum bicho para puxar): fica de fora neste turno
    if ((prog?.xp ?? -1) !== campoXp) { campoXp = prog?.xp ?? -1; campoXpT = agora; }
    else if (agora - campoXpT > 10 * 60e3) { camposRuins.add(campoCaca.nome); log('campo sem XP há 10 min, troca:', campoCaca.nome); campoCaca = null; campoXpT = agora; puxa = null; fimDescanso(agora); return; }
    // perto do campo: puxa pela borda, briga e descansa (passoBorda)
    if (passoBorda(agora, campoCaca)) return;
    // ronda 2026-11-27, 2º turno: a Clareira dos Lobos Nv 20 fica a 36 m da dos Puglins Nv 15 e, com "o que estiver a 40 m
    // do campo", ele matou 121 Puglins Nv 15 nos Nv 20 e 21 (André: "sempre grinde no nível do mob que ele é"). No caminho
    // até o campo ele só enfrenta o que encosta (5 m) se for do nível do campo ou mais forte, e qualquer um com menos de
    // metade da vida. O mais fraco encostado não segura (senão o Puglin Nv 1 do campo velho não deixava ele sair)
    const nvC = campoCaca.nivel || 1;
    e = alvoPerto(5, false, (m) => (m.nivel || 1) >= nvC || eu.vida <= eu.vidaMax * 0.5);
  } else {
    e = alvoPerto(campoCaca ? 40 : 18);
    if (e && campoCaca && d2(e, campoCaca) > 40 && d2(eu, e) > 5) e = null;
    // ronda 2026-11-27 (combate de teste): fora da terra dele (Nv 1 na Ilha, esperando a casinha) não puxa briga com bicho
    // 10+ níveis acima: só com o que já encostou. As mortes do teste são as do campo do nível dele
    if (e && COMBATE && (e.nivel || 1) > (prog?.nivel || 1) + 10 && d2(eu, e) > 5) e = null;
  }
  if (e) return lutar(e, agora);
  if (CAMPO) campoCaca = CAMPO;
  // ronda 2026-11-18: no Nv 53 (c14) passou 45 min sem XP; o campo Nv 52 fica na Ilha do Meio (sem barco não chega).
  // Campo onde ficou 10 min sem ganhar XP (no caminho ou lá) fica de fora neste turno e ele escolhe outro
  if (campoCaca && !CAMPO && !COMBATE) { // o combate de teste confere lá em cima
    if ((prog?.xp ?? -1) !== campoXp) { campoXp = prog?.xp ?? -1; campoXpT = agora; }
    else if (agora - campoXpT > 10 * 60e3) { camposRuins.add(campoCaca.nome); log('campo sem XP há 10 min, troca:', campoCaca.nome); campoCaca = null; campoXpT = agora; }
  }
  // ronda 2026-11-24: 175 mortes na guerra numa noite voltando sempre ao mesmo campo. Morreu 3 vezes em 10 min nele: troca
  if (campoCaca && !CAMPO && !COMBATE && campoPerigoso(mortesCampo, campoCaca.nome, agora)) { perigosoAte.set(campoCaca.nome, agora + PERIGOSO_MIN * 60e3); log(`morreu 3 vezes em 10 min no campo, troca por ${PERIGOSO_MIN} min:`, campoCaca.nome); campoCaca = null; mortesCampo.length = 0; }
  if (CAMPO) { /* fixo */ }
  else if (!COMBATE && (!campoCaca || agora - campoT > 20 * 60e3)) { // o combate de teste escolhe em campoCombate
    const nv = prog?.nivel || 1;
    if (camposRuins.size >= 6) camposRuins.clear(); // nenhum serviu: tenta todos de novo
    // ronda 2026-11-17: no Nv 47 (h11) o robô passou 2 turnos sem XP indo para o campo Nv 42, que está na névoa, e para o
    // covil da gruta. Só campo aberto e fora das grutas
    // ronda 2026-11-23 (André: "tá nível 60, 70, fica lá matando o bicho nível 1"): só campo da MESMA terra em que ele
    // está (Clareira/Vael, Ilha do Meio, Aurora: sem barco ele não atravessa o mar) e nunca mais o CACA[0] (Nv 1) de
    // reserva: sem campo na faixa, vai ao mais forte que alcança na terra dele
    const terra = terraDoCampo, minha = terraEm(CACA, eu.x, eu.z);
    const aberto = (c) => !c.boss && (c.nivel || 1) <= nv && !/^Covil/.test(c.nome || '') && !camposRuins.has(c.nome) && !((perigosoAte.get(c.nome) || 0) > agora) && !(prog && zonaFechadaEm(prog, c.x, c.z));
    const ok = (c) => aberto(c) && terra(c) === minha;
    const bons = CACA.filter((c) => ok(c) && (c.nivel || 1) >= nv - 6).sort((a, b) => d2(eu, a) - d2(eu, b));
    // ronda 2026-11-25: sem campo do nível aqui, vai de totem para a terra que tem (visitada e aberta); sem totem de lá,
    // anota o que falta (Ilha só de barquinho, Aurora só de navio: o robô ainda não sabe) e caça no mais forte daqui
    if (!bons.length && podeViajar && prog) {
      const o = outraTerraParaCacar({ minha, campos: CACA, totens: TOTENS.lista, visitados: prog.totens || [], ok: aberto, fechado: (t) => !!zonaFechadaEm(prog, t.x, t.z) });
      if (o && !o.semTotem && !((terraFalhou.get(o.terra) || 0) > agora)) {
        cacaViagem = o; R.caca = { terra: minha, vai: o.terra, campo: o.campo.nome, nivel: o.campo.nivel, totem: o.totem.id, totens: prog.totens || [] };
        log(`sem campo do nível em ${minha}: vai caçar no ${o.campo.nome} (Nv ${o.campo.nivel}), de totem até ${o.totem.nome}`);
        return;
      }
      if (o?.semTotem) {
        const falta = `${o.terra === 'ilha' ? 'barquinho para a Ilha do Meio' : 'navio para a Aurora'} (campo Nv ${o.campo.nivel}, totem de lá não visitado)`;
        R.caca = { terra: minha, falta, totens: prog.totens || [] };
        if (!faltaAvisada.has(o.terra)) { faltaAvisada.add(o.terra); problema(`Sem campo do nível em ${minha} (Nv ${nv}): falta ${falta}`); }
      }
    }
    const alcanca = CACA.filter(ok).sort((a, b) => (b.nivel || 1) - (a.nivel || 1));
    campoCaca = bons[Math.floor(Math.random() * Math.min(3, bons.length))] || alcanca[Math.floor(Math.random() * Math.min(2, alcanca.length))]
      || CACA.filter((c) => !c.boss && !/^Covil/.test(c.nome || '') && terra(c) === minha && (c.nivel || 1) <= nv).sort((a, b) => (b.nivel || 1) - (a.nivel || 1))[0] || CACA[0];
    if ((campoCaca.nivel || 1) < nv - 15) log('sem campo do nível na terra dele, caça no mais forte que alcança:', campoCaca.nome, 'Nv', campoCaca.nivel);
    R.caca = { ...(R.caca?.falta && R.caca.terra === minha ? { falta: R.caca.falta } : {}), terra: minha, campo: campoCaca.nome, nivel: campoCaca.nivel || 1, totens: prog?.totens || [] };
    campoT = agora; campoNv = nv;
  }
  // ronda 2026-11-25: o ponto no campo é sorteado uma vez (até chegar ou trocar de campo). Sorteado a cada passo, a rota
  // era refeita 20 vezes por segundo e, na Aurora, um ponto repetido da estrada puxava o robô de volta: 5 min parado
  if (!campoCaca) return; // combate de teste esperando a recarga da casinha
  if (!cacaPonto || cacaPonto.campo !== campoCaca) cacaPonto = { campo: campoCaca, x: campoCaca.x + (Math.random() - 0.5) * 6, z: campoCaca.z + (Math.random() - 0.5) * 6 };
  if (irPara(cacaPonto.x, cacaPonto.z, 4)) { parar(); cacaPonto = null; }
}

// ---------- mochila cheia: vende com o vendedor aberto mais perto (André 2026-11-16: o robô passava o turno com a
// mochila cheia, 10 mil avisos "Mochila cheia"). Fica com poções, ferramentas, veículos, itens trancados e o que a
// etapa pede; vende as peças de equipamento e as pilhas repetidas; se ainda faltar lugar, as pilhas mais baratas.
let cheioT = 0, vendaAte = 0, vendaT = 0, vendaPausa = 0;
const tem = (k) => (prog?.mochila || []).some((o) => o && o.k === k);
// ronda 2026-11-19: poção fica só a pilha maior de cada uma (ferramentas/robo/robo-escolhas.mjs listaVenda)
function protegido(o) {
  if (!o || o.cad) return true;
  if (UPGRADE && (ehEquip(o.k) || ITENS[o.k]?.catalisador || MATS_EVO.has(o.k))) return true; // combate de teste: peça vira catalisador, material fica para evoluir
  if (FERRAMENTAS_FAZENDA[o.k] || ITENS[o.k]?.usar?.veiculo) return true;
  return !!hi?.k && o.k === hi.k;
}
const listaVenda = (m) => listaVendaDe(m, protegido);
function vendedorPerto() {
  let b = null, md = Infinity; const minha = terraEm(CACA, eu.x, eu.z);
  for (const n of MAPA_CLAREIRA.npcs) {
    if (n.funcao !== 'loja' && !(n.acoes || []).includes('vender')) continue;
    if (prog && zonaFechadaEm(prog, n.x, n.z)) continue;
    if (terraEm(CACA, n.x, n.z) !== minha) continue; // ronda 2026-11-25: o mais perto em linha reta pode estar do outro lado do mar
    const d = d2(eu, n); if (d < md) { md = d; b = n; }
  }
  return b;
}
// ---------- vestir (ronda 2026-11-17: o robô jogava sem nada no corpo e vendia toda peça que caía) ----------
// a peça da mochila melhor que a do corpo no mesmo lugar (raridade, depois reforço) e que o atributo deixa usar
let vestirT = 0;
const notaPeca = (o) => (o ? (o.r | 0) * 100 + (o.e | 0) : -1);
function vestir(agora) {
  if (!prog?.mochila || !prog.equip || agora - vestirT < 4000) return false;
  for (let i = 0; i < prog.mochila.length; i++) {
    const o = prog.mochila[i]; if (!o || !ehEquip(o.k) || !reforcoOk(o, prog.atr)) continue;
    const l = ITENS[o.k]?.lugar; if (!l || !(l in prog.equip)) continue;
    if (notaPeca(o) > notaPeca(prog.equip[l])) { vestirT = agora; R.vestiu = (R.vestiu || 0) + 1; if (COMBATE && R.combate.vestiu.length < 200) R.combate.vestiu.push({ min: Math.round((agora - R.inicio) / 60e3), nv: prog.nivel | 0, lugar: l, r: o.r | 0 }); acao('item', { acao: 'equipar', i }); return true; }
  }
  return false;
}
// pontos de atributo no modo só caça (--cacar não passa pela missão, que é onde ele distribuía): metade Força, metade Vitalidade
// (o mago: metade Inteligência, metade Vitalidade)
let pontosT = 0;
function pontosLivres(agora) {
  if (!prog || !(prog.pontos > 0) || agora - pontosT < 3000) return false;
  pontosT = agora; const n = prog.pontos | 0, f = Math.ceil(n / 2);
  acao('atributos', { [MAGO ? 'int' : 'for']: f, ...(n - f ? { vit: n - f } : {}) }); prog.pontos = 0; return true;
}
// ---------- evoluir (robô do combate de teste, André 2026-11-27: "a cada quantos níveis precisa evoluir"): como um
// jogador faria. 1) Peça sobrando na mochila (pior que a do corpo) é destruída: vira catalisador (Comum dá barra de cobre).
// 2) Para a peça do corpo de menor raridade: catalisador + material (CATALISADOR.usa). Falta catalisador: 10 do de baixo
// na alquimista (sintese). Falta material: compra no leilão do Otávio o anúncio mais barato (casa, jogador ou bot), sem
// mexer na reserva do conserto. 3) Tudo na mochila: vai à bigorna/bancada mais perto, tira a peça, evolui e veste de novo.
// Anota cada evolução (R.combate.evolucoes) e o que faltou (R.combate.falta) ----------
const MATS_EVO = new Set(Object.values(CATALISADOR.usa).flat().flatMap((u) => Object.keys(u)));
let evoT = 0, evoPlano = null, destruirT = 0, fabricandoAte = 0; // fabricandoAte: a barrinha de destruir/evoluir do servidor
const temQtd = (k) => (prog?.mochila || []).reduce((s, o) => s + (o && o.k === k && !o.h ? o.n || 1 : 0), 0);
const reservaOuro = () => 1500 + 30 * (prog?.nivel | 0);
function destruirSobra(agora) {
  if (agora - destruirT < 4000 || agora < fabricandoAte) return false;
  const m = prog.mochila, i = m.findIndex((o) => o && !o.cad && ehEquip(o.k) && !(ITENS[o.k].lugar in prog.equip && notaPeca(o) > notaPeca(prog.equip[ITENS[o.k].lugar])));
  if (i < 0) return false;
  destruirT = agora; R.combate.destruidas = (R.combate.destruidas || 0) + 1; acao('item', { acao: 'destruir', i }); return true;
}
function faltaEvo(k, n) { const F = (R.combate.falta ||= {}); F[k] = Math.max(F[k] || 0, n); }
function planoEvoluir() {
  for (const [l, it] of Object.entries(prog.equip).filter(([, o]) => o && ehEquip(o.k)).sort((a, b) => a[1].r - b[1].r)) {
    const Rc = geo.receitaEvoluir(it); if (!Rc) continue;
    if (motivoLibera(prog, 'evoluir', Rc.r) || motivoLibera(prog, 'forja')) continue;
    const faltam = Object.entries(Rc.usa).filter(([k, n]) => temQtd(k) < n).map(([k, n]) => [k, n - temQtd(k)]);
    return { l, k: it.k, r: it.r, Rc, faltam };
  }
  return null;
}
function evoluirEquip(agora) {
  if (!UPGRADE || !prog?.equip || eu.vida < eu.vidaMax * 0.9) return false;
  if (destruirSobra(agora)) return true;
  if (!evoPlano) {
    if (agora - evoT < 60e3) return false;
    evoT = agora;
    const P = planoEvoluir(); if (!P) return false;
    const cat = P.faltam.find(([k]) => ITENS[k]?.catalisador);
    if (cat) { // catalisador: alquimista junta 10 do de baixo
      const D = ITENS[cat[0]], C = CATALISADOR.sintese.custo[D.cr], de = C && CATALISADOR[D.catalisador][D.cr - 2];
      if (C && de && temQtd(de) >= C.n && (prog.ouro | 0) - C.ouro >= reservaOuro()) evoPlano = { fase: 'sintese', k: cat[0], ate: agora + 6 * 60e3 };
      else { faltaEvo(cat[0], cat[1]); return false; }
    } else if (P.faltam.length) {
      const [k, n] = P.faltam[0]; evoPlano = { fase: 'leilao', k, n, ate: agora + 6 * 60e3, P };
    } else evoPlano = { fase: 'estacao', P, ate: agora + 6 * 60e3 };
    log('evoluir:', evoPlano.fase, evoPlano.k || `${evoPlano.P.k} ${evoPlano.P.r} -> ${evoPlano.P.r + 1}`);
  }
  const E = evoPlano;
  if (agora > E.ate) { problema(`Evoluir: não terminou a fase ${E.fase} em 6 min`); evoPlano = null; return false; }
  if (E.fase === 'sintese') {
    const npc = npcDe(CATALISADOR.sintese.npc); if (!npc) { evoPlano = null; return false; }
    if (!irPara(npc.x, npc.z, 3)) return true;
    parar(); if (agora - falarT < 3000) return true; falarT = agora;
    acao('item', { acao: 'sintetizar', k: E.k, n: 1 }); evoPlano = null; evoT = agora - 50e3; return true;
  }
  if (E.fase === 'leilao') {
    const npc = MAPA_CLAREIRA.npcs.find((n) => n.funcao === 'leilao'); if (!npc) { evoPlano = null; return false; }
    if (!irPara(npc.x, npc.z, 2.5)) return true;
    parar(); if (agora - falarT < 3000) return true; falarT = agora;
    if (!E.visto) { leilaoInfo = null; E.visto = true; acao('leilao', { acao: 'ver', busca: { ks: [E.k], ordem: 'barato' } }); return true; }
    if (!leilaoInfo) return true;
    const sobra = (prog.ouro | 0) - reservaOuro();
    const a = (leilaoInfo.lista || []).filter((x) => x.item?.k === E.k && x.preco <= sobra).sort((x, y) => x.preco / (x.item.n || 1) - y.preco / (y.item.n || 1))[0];
    leilaoInfo = null;
    if (!a) { faltaEvo(E.k, E.n); evoPlano = null; return false; }
    acao('leilao', { acao: 'comprar', id: a.id }); R.combate.leilao = R.combate.leilao || { compras: 0, ouro: 0 }; R.combate.leilao.compras++; R.combate.leilao.ouro += a.preco;
    log('evoluir: comprou', a.item.n || 1, E.k, 'por', a.preco); evoPlano = null; evoT = agora - 55e3; return true;
  }
  // estação: bigorna (arma) ou bancada (armadura), a aberta mais perto
  const k = RECEITA_ESTACAO(E.P.Rc);
  if (!E.est) E.est = (MAPA_CLAREIRA.estacoes || []).filter((o) => o.k === k && !zonaFechadaEm(prog, o.x, o.z)).sort((a, b) => d2(eu, a) - d2(eu, b))[0];
  if (!E.est) { problema(`Evoluir: nenhuma ${k} aberta`); evoPlano = null; return false; }
  if (!irPara(E.est.x, E.est.z, 2)) return true;
  parar(); if (agora - falarT < 3000 || agora < fabricandoAte) return true; falarT = agora;
  const it = prog.equip[E.P.l];
  if (it && it.k === E.P.k && it.r === E.P.r) { acao('item', { acao: 'tirar', lugar: E.P.l }); return true; } // vai para a mochila
  const i = prog.mochila.findIndex((o) => o && o.k === E.P.k && o.r === E.P.r);
  if (i < 0 || E.mandou) { evoPlano = null; return false; }
  E.mandou = true; E.ate = agora + 30e3;
  acao('item', { acao: 'evoluir', i }); return true;
}
// ---------- reforçar (robô do combate de teste): com ouro sobrando, reforça a peça do corpo de menor +, como o bot faz
// (amiga.js reforcoAmiga): guarda 1.500 + o conserto, só tenta o + que o atributo deixa usar e se tem o Tecido ----------
let reforcoT = 0, reforcoPausa = 0;
function reforcarEquip(agora) {
  if (!UPGRADE || !prog?.equip || agora - reforcoT < 3000 || agora < reforcoPausa || eu.vida < eu.vidaMax * 0.9) return false;
  const pecas = Object.entries(prog.equip).filter(([, o]) => o && ehEquip(o.k) && (o.e | 0) < reforcoMax(o) && (o.d ?? 100) > 0)
    .filter(([, o]) => { const pr = reforcoPrecisa(o, (o.e | 0) + 1); if (atributoDoReforco(prog.atr, pr.k) < pr.n) return false; const m = materialReforco(o); return !m || contar(prog.mochila, m.k) >= m.n; })
    .sort((a, b) => (a[1].e | 0) - (b[1].e | 0));
  if (!pecas.length) return false;
  const [lugar, o] = pecas[0];
  if ((prog.ouro | 0) - custoReforco(o) < 1500 + 30 * (prog.nivel | 0)) return false;
  reforcoT = agora; acao('item', { acao: 'reforcar', lugar }); return true;
}
function vender(agora) {
  const m = prog?.mochila; if (!m) return false;
  if (!vendaAte) {
    if (agora < vendaPausa) return false; // acabou de vender: espera o servidor mandar a mochila nova
    if (m.some((o) => !o) && m.filter((o) => !o).length >= 2 && agora - cheioT > 60e3) return false;
    if (!listaVenda(m).length) return false;
    vendaAte = agora + 6 * 60e3; vendaT = 0; log('mochila cheia: vai vender');
  }
  if (agora > vendaAte) { vendaAte = 0; cheioT = 0; problema('Mochila cheia: não conseguiu chegar num vendedor em 6 min'); return false; }
  const v = vendedorPerto(); if (!v) { vendaAte = 0; return false; }
  if (!irPara(v.x, v.z, 2.5)) return true;
  parar();
  if (agora - vendaT < 3000) return true;
  vendaT = agora;
  const l = listaVenda(m);
  if (l.length) { acao('item', { acao: 'vender_varios', lista: l }); R.vendas = (R.vendas || 0) + 1; for (const i of l) m[i] = null; }
  vendaAte = 0; cheioT = 0; vendaPausa = agora + 30e3; // 2026-11-16: vendia os mesmos lugares de novo ("Nada para vender", 127 vezes)
  return true;
}

// ---------- consertar (ronda 2026-11-26): cada morte gasta 10% da peça e peça quebrada não dá bônus. O robô nunca
// consertava, então morria até no campo Nv 56 com a armadura quebrada. Com peça do corpo abaixo de 40%, vai ao ferreiro
// mais perto da terra dele e conserta o que o ouro paga (pecasParaConsertar, ferramentas/robo/robo-escolhas.mjs) ----------
let consertoAte = 0, consertoT = 0, consertoPausa = 0, semOuroAvisado = false;
function ferreiroPerto() {
  let b = null, md = Infinity; const minha = terraEm(CACA, eu.x, eu.z);
  for (const n of MAPA_CLAREIRA.npcs) {
    if (!(n.acoes || []).includes('consertar')) continue;
    if (prog && zonaFechadaEm(prog, n.x, n.z)) continue;
    if (terraEm(CACA, n.x, n.z) !== minha) continue;
    const d = d2(eu, n); if (d < md) { md = d; b = n; }
  }
  return b;
}
function consertar(agora) {
  if (!prog?.equip) return false;
  const P = pecasParaConsertar(prog.equip, prog.ouro, consertoGratis(prog)); // robô de testes: conserto de graça (André 2026-11-27)
  R.equip = P ? { quebradas: P.quebradas, menor: P.menor, ouro: prog.ouro | 0, custo: P.custo, ficam: P.ficam } : { inteiro: true, ouro: prog.ouro | 0 };
  if (!consertoAte) {
    if (agora < consertoPausa || !P) return false;
    if (!P.lista.length) { if (!semOuroAvisado) { semOuroAvisado = true; problema(`Equipamento gasto (${P.quebradas} peças quebradas) e sem ouro para consertar (${prog.ouro | 0} de ouro)`); } consertoPausa = agora + 10 * 60e3; return false; }
    const f = ferreiroPerto(); if (!f) { consertoPausa = agora + 10 * 60e3; return false; }
    consertoAte = agora + 6 * 60e3; consertoT = 0; log(`equipamento gasto (menor ${P.menor}%, ${P.quebradas} quebradas): vai consertar ${P.lista.length} peças com ${f.nome || f.id}`);
  }
  if (agora > consertoAte) { consertoAte = 0; consertoPausa = agora + 10 * 60e3; problema('Equipamento gasto: não conseguiu chegar num ferreiro em 6 min'); return false; }
  const f = ferreiroPerto(); if (!f || !P?.lista.length) { consertoAte = 0; return false; }
  if (!irPara(f.x, f.z, 2.5)) return true;
  parar();
  if (agora - consertoT < 3000) return true;
  consertoT = agora; acao('item', { acao: 'consertar', lista: P.lista });
  consertoAte = 0; consertoPausa = agora + 60e3; // espera o servidor mandar o equipamento novo
  return true;
}

// ---------- pesca: fica na beira seca, a uns 4 m do spot, lança no meio dele, puxa quando fisga ----------
let pescaSt = '', pescaT = 0, beira = null, puxarT = 0;
function acharBeira(sx, sz) {
  let b = null, md = Infinity;
  for (const r of [3.4, 4, 4.6]) for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, x = sx + Math.cos(a) * r, z = sz + Math.sin(a) * r;
    if ((noLago(x, z)?.fundo || 0) > 0.05) continue;
    const d = Math.hypot(x - eu.x, z - eu.z); if (d < md) { md = d; b = { x, z, sx, sz }; }
  }
  return b;
}
function passoPesca(agora) { // a cada tick: o peixe fisgado tem menos de 1 s de janela
  if (pescaSt && agora - pescaT > 30e3) { pescaSt = ''; beira = null; } // o servidor recusou o lançamento (aviso) ou a linha sumiu
  if (pescaSt === 'fisgou') { pescaSt = 'puxou'; mandar('pescar', { acao: 'puxar' }); }
  else if (pescaSt === 'briga' && agora - puxarT > 95) { puxarT = agora; mandar('pescar', { acao: 'puxar' }); }
}

// ---------- leilão (Casa do Comércio): o robô não mexe na economia de ninguém. Anuncia pelo preço máximo e cancela
// logo em seguida (ninguém compra), compra só dos anúncios da casa e retira o ouro que o Otávio deixa na caixa ----------
let leilaoInfo = null;
function leilao(agora) {
  const a = hi?.alvo;
  if (a && !irPara(a.x, a.z, 2.5)) return;
  parar();
  if (agora - falarT < 3500) return;
  falarT = agora;
  const meu = leilaoInfo?.meus?.[0];
  if (meu) { acao('leilao', { acao: 'cancelar', id: meu.id }); return; }
  if (hi.de === 'anunciar') {
    const m = prog.mochila || [];
    const anuncia = (o) => o && !protegido(o) && !POCOES.includes(o.k); // poção não vai ao leilão (como antes)
    let i = m.findIndex((o) => anuncia(o) && !ehEquip(o.k)); if (i < 0) i = m.findIndex(anuncia);
    if (i < 0) return pular('nada na mochila para anunciar no leilão');
    acao('leilao', { acao: 'anunciar', i, preco: LEILAO.precoMax, horas: LEILAO.horas[0] }); return;
  }
  if (hi.de === 'comprar') {
    if (!leilaoInfo) { acao('leilao', { acao: 'ver' }); return; }
    const l = (leilaoInfo.lista || []).filter((x) => x.casa && x.preco <= (prog.ouro || 0)).sort((x, y) => x.preco - y.preco);
    if (!l.length) { leilaoInfo = null; return pular(`sem ouro para comprar da casa no leilão (${prog.ouro || 0} de ouro)`); }
    acao('leilao', { acao: 'comprar', id: l[0].id }); leilaoInfo = null; return;
  }
  acao('leilao', { acao: 'retirar' });
}

// ---------- missões ----------
let xpGrind = -2, etapaK = '', etapaDesde = 0, falarT = 0, puladaAgora = false, listaAvisada = false, naoSabeT = 0, viajandoAte = 0;
const NAO_SABE = new Set(['dormir', 'plantar', 'regar', 'colher', 'construir', 'terreno', 'pack', 'pack_fez', 'veiculo', 'sintetizar', 'destruir', 'evoluir', 'reforcar', 'passe', 'resetar', 'arma', 'ter', 'lote']);
function pular(motivo) {
  if (!prog?.hist) return;
  const M = HISTORIA[prog.hist.p];
  puladaAgora = true; R.missoes.puladas++;
  log('pulou', M?.id, motivo);
  if (M) problema(`Pulou ${M.id} "${M.nome}" etapa ${prog.hist.e + 1}: ${motivo}`);
  mandar('missaoTeste', { acao: 'pular' });
  etapaK = ''; parar();
}
function receitaDe(k) { if (RECEITAS[k]) return k; return Object.keys(RECEITAS).find((r) => RECEITAS[r].faz === k) || null; }
function missao(agora) {
  const h = prog?.hist; if (!h) return cacar(agora, true);
  if (listaMudou(HISTORIA, h)) return cacar(agora, true); // lista do servidor mudou no meio do turno: nem missão errada nem zerar
  if (h.p >= HISTORIA.length) { log('fez a história toda: começa de novo'); mandar('missaoTeste', { acao: 'zerar' }); return; }
  // travou: a mesma etapa, o mesmo andamento e o mesmo texto há TRAVA_MIN minutos
  const k = `${h.p}:${h.ac}:${h.e}:${h.n}:${h.m}:${hi?.txt}`;
  if (k !== etapaK) { etapaK = k; etapaDesde = agora; correcoesSeguidas = 0; bloqueio = ''; reto = false; coletando = 0; }
  const M = HISTORIA[h.p];
  if (presoNaNevoa() && casinha(agora, `dentro da névoa, missão ${M.id}`)) return; // ronda 2026-11-25: depois do "zerar"
  if (!h.ac && (prog.nivel || 1) < M.nv) { // ainda não tem o nível: caça até chegar
    if (agora - etapaDesde > 3 * TRAVA_MIN * 60e3 && (prog.xp ?? -1) === xpGrind) { etapaDesde = agora; problema(`Caçando há ${3 * TRAVA_MIN} min sem ganhar XP para chegar ao Nv ${M.nv} (${M.id})`); campoCaca = null; }
    if ((prog.xp ?? -1) !== xpGrind) { xpGrind = prog.xp ?? -1; etapaDesde = agora; }
    return cacar(agora, true); // subindo de nível: pode ir de totem para a terra que tem campo do nível
  }
  if (agora - etapaDesde > TRAVA_MIN * 60e3) return pular(`ficou ${TRAVA_MIN} min sem andar ("${hi?.txt || ''}"${ultimoAviso ? `, último aviso: ${ultimoAviso}` : ''})`);
  if (correcoesSeguidas > 20 && destino && !reto) { reto = true; rota = [{ x: destino.x, z: destino.z }]; } // a estrada passa na névoa: tenta reto
  if (correcoesSeguidas > 40) { correcoesSeguidas = 0; problema(`Posição recusada sem parar indo para ${hi?.alvo?.nome || '?'} (${M.id})${bloqueio ? `, caminho com ${bloqueio}` : ''}`); }
  const a = hi?.alvo;
  // ronda 2026-11-25: caçando ele pode ter ido de totem para outra terra; a etapa (ou o NPC dela) do outro lado do mar:
  // volta de totem antes de andar (a pé a rota não atravessa e a etapa travava em 15 min)
  { const lugar = hi?.npc ? (a?.npc === hi.npc ? a : npcDe(hi.npc)) : a;
    if (lugar && viajarParaTerra(terraEm(CACA, lugar.x, lugar.z), agora, `missão ${M.id}`, lugar)) return; }
  if (hi?.npc) { // botão Missão no NPC
    const n = a?.npc === hi.npc ? a : npcDe(hi.npc); if (!n) return pular(`NPC ${hi.npc} não existe no mapa`); // o Ir diz onde o NPC está agora
    if (!irPara(n.x, n.z, 2.5)) return;
    parar();
    if (agora - falarT > 2500) { falarT = agora; acao('falar', { npc: hi.npc, missao: true }); }
    return;
  }
  const ev = hi?.ev || '';
  if (NAO_SABE.has(ev)) { if (!naoSabeT) naoSabeT = agora; if (agora - naoSabeT > 8000) { naoSabeT = 0; pular(`o robô ainda não sabe fazer "${ev}"`); } return; }
  naoSabeT = 0;
  // etapa "chame alguém para o time" (André 2026-11-16): o robô não tem amigo; faz como o jogador sem ninguém, fecha a tela e vai sozinho
  if (ev === 'time') { if (agora - falarT > 2500) { falarT = agora; acao('time', { acao: 'sozinho' }); } return; }
  if (ev === 'diaria_vista') { if (agora - diariaT > 3000) { diariaT = agora; acao('diaria', { acao: 'ver' }); } return; }
  if (ev === 'diaria') { if (qtd('semente_betula') > 0 && !(di?.l?.find((d) => d.id === 'arvores')?.n >= 4)) return plantarDiaria(agora); return cacar(agora); }
  if (ev === 'atributo' || prog.pontos > 0) { const n = prog.pontos | 0; if (n > 0) { const f = Math.ceil(n / 2); acao('atributos', { for: f, ...(n - f ? { vit: n - f } : {}) }); prog.pontos = 0; } if (ev === 'atributo') return; }
  if (ev === 'viajar' && a) { // "use o totem para ir a...": chega perto do totem e pede a viagem (canaliza parado)
    // sem destino ("vá a outro e volte ao Juncal", 2026-11-16 travou 15 min): do totem da etapa vai ao aberto mais
    // perto; de outro totem, volta ao da etapa
    let para = hi.k, ir = a;
    if (!para) {
      const casa = TOTENS.lista.find((t) => Math.hypot(t.x - a.x, t.z - a.z) < 1);
      const aqui = TOTENS.lista.map((t) => [t, Math.hypot(t.x - eu.x, t.z - eu.z)]).sort((x, y) => x[1] - y[1])[0];
      if (aqui && aqui[1] < 8 && casa && aqui[0].id !== casa.id) { para = casa.id; ir = aqui[0]; }
      else para = (prog.totens || []).map((id) => TOTENS.lista.find((t) => t.id === id)).filter((t) => t && t.id !== casa?.id && !zonaFechadaEm(prog, t.x, t.z)).sort((x, y) => d2(a, x) - d2(a, y))[0]?.id;
      if (!para) return pular('nenhum outro totem aberto para a viagem');
    }
    if (!irPara(ir.x, ir.z, 3)) return;
    parar();
    if (agora < viajandoAte || agora - falarT < 3000) return;
    falarT = agora; viajandoAte = agora + (TOTENS.canal + 3) * 1000;
    acao('totem', { para }); return;
  }
  if (ev === 'leilao') return leilao(agora);
  if (ev === 'pesca') {
    if (!tem('vara')) { if (agora - falarT > 5000) { falarT = agora; acao('fabricar', { k: 'vara', n: 1 }); } return; }
    if (!a) return cacar(agora); // spot do mar sem radar: o servidor ainda não diz onde
    if (pescaSt) return; // linha na água
    if (!beira || beira.sx !== a.x || beira.sz !== a.z) beira = acharBeira(a.x, a.z);
    if (!beira) return pular('não achou beira seca perto do spot de pesca');
    if (!irPara(beira.x, beira.z, 0.5)) return;
    parar();
    if (agora - falarT < 2500) return;
    falarT = agora; pescaSt = 'lancou'; pescaT = agora;
    acao('pescar', { acao: 'lancar', x: a.x, z: a.z }); return;
  }
  if (ev === 'montar') { if (!eu.montado && agora - falarT > 3000) { falarT = agora; acao('montar'); } return; }
  if (ev === 'barra') { if (agora - falarT > 3000) { falarT = agora; acao('barra', { barra: 'espada', lista: prog.barras?.espada || [] }); } return; }
  if (ev === 'item' && a) { // coletar: o veio, a árvore ou a pedrinha mais perto do Ir
    const bicho = alvoPerto(6); // 2026-11-16: "Atacado! A coleta parou" 75 vezes e a etapa travou: luta antes de coletar
    if (bicho) { coletando = 0; return lutar(bicho, agora); }
    if (coletando && agora - coletando < 25000) return;
    if (!irPara(a.x, a.z, 1.6)) return;
    parar();
    let no = null, md = 4; for (const c of geo.coletaveis.values()) { const d = Math.hypot(c.x - a.x, c.z - a.z); if (d < md) { md = d; no = c; } }
    if (!no) return pular(`não achou o que coletar perto de ${a.nome}`);
    if (d2(eu, no) - no.r > COLETA_DISTANCIA - 0.3) { irPara(no.x, no.z, no.r + 1.2); return; }
    coletando = agora; acao('coletar', { no: no.id }); return;
  }
  if (ev === 'criar') {
    if (a && !irPara(a.x, a.z, 2.2)) return;
    parar();
    if (agora - falarT < 4000) return; falarT = agora;
    if (FERRAMENTAS_FAZENDA[hi.k]) { acao('fabricar', { k: hi.k, n: 1 }); R.criados++; return; }
    const r = receitaDe(hi.k); if (!r) return pular(`não achou a receita de ${hi.k}`);
    acao('criar', { r }); R.criados++; return;
  }
  if (ev === 'comprar') {
    if (a && !irPara(a.x, a.z, 2.5)) return;
    parar();
    if (agora - falarT < 4000) return; falarT = agora;
    const i = LOJA.findIndex((o) => o.k === hi.k); if (i < 0) return pular(`a Rosa não vende ${hi.k}`);
    acao('item', { acao: 'comprar', i, n: 1 }); return;
  }
  if (ev === 'vender') { // "venda qualquer coisa": a pilha maior da mochila (material comum), uma unidade
    if (a && !irPara(a.x, a.z, 2.5)) return;
    parar();
    if (agora - falarT < 4000) return; falarT = agora;
    let i = -1, n = 0; (prog.mochila || []).forEach((o, k) => { if (o && (o.n || 1) > n) { n = o.n || 1; i = k; } });
    if (i < 0) return pular('mochila vazia, nada para vender');
    acao('item', { acao: 'vender', i, n: 1 }); return;
  }
  if (ev === 'matar' || ev === 'treino') {
    const e = alvoPerto(a ? 35 : 25, ev === 'treino');
    if (e && (!a || d2(e, a) < 45)) return lutar(e, agora);
    if (a && !irPara(a.x, a.z, 3)) return;
    return cacar(agora);
  }
  if (a) { if (irPara(a.x, a.z, 1.2)) { parar(); const e = alvoPerto(8); if (e) lutar(e, agora); } return; } // pos, pistas, totem, viajar, noite...
  // sem lugar e sem saber o que fazer: caça (noite e outras de esperar andam sozinhas)
  return cacar(agora);
}

// ---------- entrar, cair, voltar ----------
const cliente = new Client(SERVIDOR);
let token = null, saiu = false, tchauT = 0;
async function juntar(volta = false) {
  sala = await cliente.joinOrCreate('clareira', { sessao, json: true, aoi: true, ...(volta ? { volta: true } : {}) });
  ligar(sala);
}
function ligar(s) {
  R.entradas++; eu.pronto = false; ultimaFoto = 0; entrouT = performance.now(); token = s.reconnectionToken; inimigos.clear(); corrSeq = 0;
  s.onMessage('mundoJ', lerFoto);
  s.onMessage('pong', (t) => { const ms = Math.round(performance.now() - t); pings.push(ms); if (pings.length > 20000) pings.shift(); if (ms > 1500) problema(`Ping de ${ms} ms às ${new Date().toISOString().slice(11, 16)} UTC`); });
  s.onMessage('*', () => {});
  s.onLeave((code) => { if (!saiu) cair(code); });
  s.onError((code, msg) => { R.erros++; log('erro da sala', code, msg); });
  mandar('idioma', { codigo: 'pt' });
  log('entrou na sala', s.roomId, 'como', s.sessionId);
}
let caindo = false;
async function cair(code) {
  if (caindo) return; caindo = true; sala = null;
  if (code === 4001 || code === 4002) { log('saiu: a conta entrou em outro lugar (outro turno do robô)'); saiu = true; caindo = false; return; }
  let reinicio = Date.now() - reinicioT < 180e3;
  const quando = new Date().toISOString().slice(11, 16);
  log('caiu', code, reinicio ? '(reinício do servidor)' : '');
  const t0 = Date.now();
  for (let i = 0; !saiu && Date.now() < FIM; i++) {
    await new Promise((r) => setTimeout(r, Math.min(60e3, 2000 * 2 ** Math.min(i, 5))));
    try {
      if (i < 3 && token) { sala = await cliente.reconnect(token); ligar(sala); }
      else await juntar(true);
      const s = Math.round((Date.now() - t0) / 1000);
      // o servidor se atualiza sozinho depois de cada merge (e derruba todo mundo): ligado há poucos minutos = reinício
      if (!reinicio) { try { reinicio = (await (await fetch(`${SERVIDOR.replace(/^ws/, 'http')}/saude`, { signal: AbortSignal.timeout(8000) })).json()).ligadoMin <= 3; } catch { /* sem saúde: conta como queda */ } }
      // conferência nova (ronda de 2026-12-08): a hora de cada reinício e quanto o robô ficou fora (o jogador fica igual),
      // para casar com os merges do dia e ver se a volta está demorando. Os 20 últimos, em R.reinicioHoras
      if (reinicio) { R.reinicios++; (R.reinicioHoras ||= []).push({ h: quando, s }); if (R.reinicioHoras.length > 20) R.reinicioHoras.shift(); log(`reinício do servidor: voltou em ${s} s`); }
      else { R.quedas++; problema(`Caiu da sala (código ${code}) às ${quando} UTC`); if (s > 30) problema(`Levou ${s} s para voltar depois de cair`); }
      break;
    } catch (e) {
      if (String(e.message).includes('outro_aparelho')) { log('outro turno do robô está jogando: este sai'); saiu = true; break; }
      if (/login/.test(e.message) && i > 4) { try { await entrarConta(); } catch { /* tenta de novo */ } }
      log('voltar falhou:', e.message);
    }
  }
  caindo = false;
}

// ---------- laço ----------
async function main() {
  log(`robô de testes${MAGO ? ' (mago)' : ''}: ${SERVIDOR}, ${MINUTOS} min, turno ${TURNO}`);
  await entrarConta();
  await juntar();
  let antes = performance.now(), relT = Date.now(), saudeT = 0, pingT = 0;
  await mandarRelatorio();
  while (!saiu && Date.now() < FIM) {
    await new Promise((r) => setTimeout(r, TICK));
    const agoraP = performance.now(), dt = Math.min(0.25, (agoraP - antes) / 1000); antes = agoraP;
    const agora = Date.now();
    if (agora - saudeT > 60e3) { saudeT = agora; lerSaude(); }
    if (agora - relT > 10 * 60e3) { relT = agora; mandarRelatorio(); }
    if (!sala || !eu.pronto) { contarEstado('fora'); continue; }
    if (agora - pingT > 2000) { pingT = agora; mandar('ping', Math.round(performance.now())); } // número pequeno, como o app (Date.now() vira inteiro de 64 bits)
    let estado = eu.morto ? 'morto' : 'para';
    try { if (!eu.morto) { passoPesca(agora); if (!pescaSt && !vestir(agora) && !vender(agora) && !consertar(agora) && !pontosLivres(agora) && !evoluirEquip(agora) && !reforcarEquip(agora) && !receberDiarias(agora)) { if (SO_CACAR) cacar(agora, true); else missao(agora); estado = COMBATE && descansando && campoCaca ? 'desc' : campoCaca && !cacaViagem && d2(eu, campoCaca) < 40 && (COMBATE || eu.vida > eu.vidaMax * 0.5) ? 'caca' : 'anda'; } } } catch (e) { R.erros++; problema(`Erro no robô: ${e.message}`); }
    contarEstado(estado, campoCaca ? `${campoCaca.nome} Nv ${campoCaca.nivel || 1}` : '');
    const andou = andar(dt);
    presoNoCaminho(agora, andou);
    mandar('pos', { x: +eu.x.toFixed(3), y: +eu.y.toFixed(3), z: +eu.z.toFixed(3), ry: +eu.ry.toFixed(3), anim: andou ? 'correr' : 'parado', c: corrSeq });
    if (andou) correcoesSeguidas = Math.max(0, correcoesSeguidas - 0.02);
    if (tchauT) break;
  }
  saiu = true; R.ativo = false;
  try { await sala?.leave(true); } catch { /* já saiu */ }
  await mandarRelatorio();
  fecharNumeros();
  resumoNoGithub();
  log('fim do turno', JSON.stringify({ nivel: R.nivel, missoes: R.missoes.feitas, puladas: R.missoes.puladas, ping: R.ping, quedas: R.quedas, problemas: R.problemas.length }));
  process.exit(0);
}
function resumoNoGithub() {
  const f = process.env.GITHUB_STEP_SUMMARY; if (!f) return;
  const l = [`## Robô de testes · turno ${TURNO}`, '', `- Nível ${R.nivel.de} → ${R.nivel.ate}; missões feitas ${R.missoes.feitas}, puladas ${R.missoes.puladas}; agora: ${R.missoes.agora}`, `- Diárias feitas ${R.diarias?.feitas || 0}, recebidas ${R.diarias?.recebidas || 0}`,
    `- Ping médio ${R.ping.p50} ms, pior 5% ${R.ping.p95} ms, pior ${R.ping.max} ms`, `- Quedas ${R.quedas}, reinícios do servidor ${R.reinicios}${R.reinicioHoras?.length ? ` (${R.reinicioHoras.map((r) => `${r.h} UTC, fora ${r.s} s`).join('; ')})` : ''}, correções de posição ${R.correcoes}`,
    `- Fotos atrasadas ${R.fotos.atrasadas} (pior ${R.fotos.pior} ms), represadas depois de um soluço ${R.fotos.represadas} (maior leva ${R.fotos.rajada}); passo do servidor ${R.servidor.tickMs} ms (pico ${R.servidor.tickPicoMs} ms)`,
    ...(R.fotos.recebidas ? [`- Foto do mundo: média ${(R.fotos.bytes / R.fotos.recebidas / 1024).toFixed(1)} kB, a maior ${(R.fotos.maiorB / 1024).toFixed(1)} kB (~${Math.round(R.fotos.bytes / 1024 / (R.fotos.recebidas / 20))} kB/s a 20 fotos por segundo)`,
      `- Fora da entrada (${FOTO_ENTRADA_MS / 1000} s depois de entrar): a maior foto ${(R.fotos.jogoB / 1024).toFixed(1)} kB, ${R.fotos.grandes} acima de ${FOTO_GRANDE / 1024} kB${R.fotos.grandes ? ` (o que mais pesou: ${Object.entries(R.fotos.grandeDe).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')})` : ''}`] : []),
    ...(R.servidor.passo?.leituras ? [`- Passo médio lido no turno ${R.servidor.passo.media} ms com até ${R.servidor.passo.botsMax} bots (${R.servidor.passo.msPorBot} ms por bot); acima de 25 ms em ${R.servidor.passo.acima25} de ${R.servidor.passo.leituras} leituras; o maior ${R.servidor.passo.maior} ms com ${R.servidor.passo.botsNoMaior} bots`] : []),
    `- Engasgos do servidor (passo de ${ENGASGO_MS} ms ou mais, com a culpa): ${R.servidor.engasgos ? Object.entries(R.servidor.engasgos).sort((a, b) => b[1][1] - a[1][1]).map(([k, [n, ms]]) => `${k} ${n}× (maior ${ms} ms)`).join(', ') : 'nenhum'}`,
    `- Preso no caminho (${PRESO.s} s sem sair do lugar seguindo a rota do botão Ir): ${R.caminho?.presos || 0}${R.caminho?.presos ? ` · onde: ${Object.entries(R.caminho.lugares).map(([k, n]) => `(${k}) ${n}`).join(', ')}` : ''}`, '', '### Achados', ...(R.problemas.length ? R.problemas.map((p) => `- ${p}`) : ['- nenhum'])];
  try { fs.appendFileSync(f, l.join('\n') + '\n'); } catch { /* sem resumo */ }
}
process.on('SIGTERM', () => { tchauT = Date.now(); });
process.on('SIGINT', () => { tchauT = Date.now(); });
main().catch(async (e) => { console.error('robô parou:', e); problema(`Robô parou: ${e.message}`); R.ativo = false; await mandarRelatorio(); resumoNoGithub(); process.exit(1); });
