// Área de interesse (o que cada jogador vê): em vez de mandar o mundo inteiro 20 vezes por segundo para todo mundo,
// cada celular recebe só os monstros, jogadores e efeitos que estão perto do herói dele.
// Antes: os 111 monstros iam para todos (~22 KB por foto, ~3,6 Mbit/s por jogador). Agora vai só o pedaço de perto,
// e de cada corpo só o que mudou desde a última foto que aquele celular recebeu:
//   - parte que muda sempre (posição, vida, animação, golpe): vai quando mudou;
//   - parte que quase não muda (nome, nível, tipo, roupa, aparência, corpo, modo): vai na primeira vez e quando muda;
//   - nada mudou (monstro parado): vai só {"id"} para o celular saber que ele continua ali.
// Quem tem só o "id" (ou falta parte) o app completa com o que já sabia (online.gd: _juntar).
//
// Só vale para o app Godot que avisa que entende (opção "aoi" ao entrar). O site e APKs antigos seguem recebendo tudo.
// Quem sai do raio some no celular (o app esconde o monstro que não veio na foto) e volta quando chega perto de novo.
// Entrar e sair usam raios diferentes (histerese) para nada ficar piscando na borda.

import zlib from 'node:zlib';

export const VISAO = {
  inimigoEntra: 80, // m: o app esconde o corpo do monstro a 70 m (LONGE_INIMIGO no main.gd), então chega antes
  inimigoSai: 92,
  jogadorEntra: 120, // outros jogadores aparecem de mais longe (são poucos e chamam mais atenção)
  jogadorSai: 135,
  maxJogadores: 30, // multidão (cidade cheia): só os 30 mais perto aparecem; o resto fica no mapa
  // NPCs (André 2026-11-11: 22 vivendo no mundo; Poco X7 e celulares mais fracos): aparecem de mais perto e no máximo os
  // maxBots mais perto ficam com corpo na tela (cada corpo VRoid pesa); o resto continua no mapa e no minimapa
  // 2026-11-11 (André: a vila travava com os 20 aventureiros juntos, FPS 18-40): 55/65 m e no máximo 8 corpos; no app
  // só os 4 mais perto ficam com sombra, contorno e cabelo com mola (online.gd _detalhe_outros)
  // André 2026-12-23 (escolheu 75 m): os bots chegam ao celular antes de entrar na vista (o app desenha até 45 m,
  // online.gd SOME_LONGE) e a fila veste o Lore deles nesse meio tempo, o mais perto primeiro
  botEntra: 75, botSai: 85, maxBots: 8,
  meiaVelocidade: 40, // m: corpo mais longe que isso atualiza 10 vezes por segundo em vez de 20 (o app desliza entre as fotos)
  evento: 100, // efeito, número de dano e magia mais longe que isso não vão (ninguém veria)
  mapaCada: 10, // a cada 10 fotos (0,5 s) vai a lista leve de onde está todo mundo (mapa grande e minimapa)
  // árvores cortadas e veios batidos (André 2026-11-16, árvores plantadas): antes a lista inteira ia em toda foto
  // para todo mundo (1.000 árvores cortadas = ~22 KB por foto, ~430 KB/s por jogador). Agora vai só o que está a
  // menos de veio m do herói, e cada um só uma vez (de novo só se mudar). O app já faz a árvore voltar sozinho
  // no tempo certo (trabalho.gd), então quem sai da lista não precisa de aviso.
  veio: 140,
  // árvores plantadas (André 2026-12-23: "quero tirar o limite mas sem afetar performance"): chegam ao app a menos de
  // veio m e, a mais de plantaSai m, o app recebe [id, 0] e solta a árvore (plantio.gd soltar); na volta ela vem de novo.
  // O servidor olha só as casas de plantaCasa m perto do herói, de plantaCada em plantaCada fotos (0,5 s) por jogador:
  // o custo deixa de crescer com o total de árvores do mundo
  plantaSai: 170, plantaCasa: 64, plantaCada: 10,
};

// o que muda quase toda foto
const MUDA_J = ['x', 'y', 'z', 'ry', 'vida', 'morto', 'anim', 'acao', 'acaoSeq', 'escudo', 'coleta', 'montado', 'pack', 'veiculo', 'guerra', 'prot', 'bd', 'pl']; // bd: lugar no convés do navio (shared/transporte.js fotoBordo) // guerra/prot: Chama x Geada (o app mira na outra raça por eles; André 2026-11-22 "continuo não conseguindo atacar os Geada")
const MUDA_I = ['x', 'y', 'z', 'ry', 'vida', 'morto', 'anim', 'acao', 'acaoSeq', 'ef'];
// o que quase não muda. Dos OUTROS jogadores o celular só usa isto (online.gd: outro e animar);
// recargas, missões, mana, estamina e build são só do dono e vão só para ele (inteiro, como antes).
const FIXO_J = ['vidaMax', 'nome', 'nivel', 'tit', 'pt', 'cn', 'roupa', 'semCapacete', 'semCapa', 'semLore', 'visual', 'aparencia', 'modo', 'bot', 'raca', 'bf']; // bf: buffs e debuffs da barra de vida (simulacao.js bfJogador): só muda quando um efeito entra ou sai // bot: a Cecília (shared/amiga.js)
const FIXO_I = ['vidaMax', 'nome', 'tipo', 'v', 'nivel', 'hc', 'esc', 'cor', 'bf', 'cr', 'bm']; // hc/esc/cor: elite e Prova da Guilda com nome (shared/guilda.js); cr/bm: monstro e chefe da corrida da dungeon (shared/corrida.js)
// pedaço de JSON sem as chaves de fora: "x":1,"z":2 (null entra; undefined fica de fora, igual ao JSON.stringify).
// ks: [chave, '"chave":'] (o texto da chave sai pronto uma vez só: chaves())
const chaves = (ks) => ks.map((k) => [k, JSON.stringify(k) + ':']);
const K_MUDA_J = chaves(MUDA_J), K_FIXO_J = chaves(FIXO_J), K_MUDA_I = chaves(MUDA_I), K_FIXO_I = chaves(FIXO_I);
const pedaco = (o, ks) => { let s = ''; for (const [k, p] of ks) { const v = o[k]; if (v !== undefined) s += (s ? ',' : '') + p + JSON.stringify(v); } return s; };
// um corpo da foto: o texto dele (id, parte que muda, parte fixa) só é montado quando um celular perto precisa
// (paraJogador). Antes saía para os ~590 corpos do mundo a cada passo, mesmo os que nenhum celular via (2026-12-07,
// desempenho do servidor: o envio era 6 ms de 32 por passo). É o mesmo texto: a foto não muda até o fim do envio
class Corpo {
  constructor(c, km, kf) { this.c = c; this.km = km; this.kf = kf; this._id = this._m = this._f = null; }
  get id() { return (this._id ??= JSON.stringify(this.c.id)); }
  get m() { return (this._m ??= pedaco(this.c, this.km)); }
  get f() { return (this._f ??= pedaco(this.c, this.kf)); }
}
// os veios e árvores batidos da foto (F = foto.veios) com o lugar de cada um lado a lado, na mesma ordem (x, z; tem: onde()
// achou o lugar, Visao.lugaresVeios). A chave do veio i (cargas@hora de voltar) e o texto dele só saem quando um celular perto
// precisa (paraJogador), uma vez por passo. Antes saíam para todos a cada passo (2026-12-07, desempenho do servidor: a árvore
// volta em 24 h e o banco guarda, então na Oracle quase todas as ~2.850 estão na lista; ~1 ms por passo só nisso). A mesma
// chave e o mesmo texto: a foto não muda até o fim do envio
class VeiosDaFoto {
  constructor(F, tempo, x, z, tem) { this.F = F; this.t = tempo; this.x = x; this.z = z; this.tem = tem; this.ks = []; this.ss = []; }
  k(i) { return (this.ks[i] ??= this.F[i][1] + '@' + Math.round(this.t + this.F[i][2])); }
  s(i) { return (this.ss[i] ??= JSON.stringify(this.F[i])); }
}
// os monstros da foto: o lugar (X, Z) de todos e o corpo (Corpo) só de quem algum celular vê. A foto do passo do servidor
// (Simulacao.foto com preguica) traz inimigosLeves: E são os monstros da simulação e cada um só é montado (fotoInimigo)
// quando um celular perto precisa (2026-12-08, desempenho do servidor: a foto montava os ~540 monstros a cada passo, ~0,6 ms
// na Oracle, e o celular só vê os de até 92 m). Foto sem isso (testes, foto montada à mão): E é a lista foto.inimigos e o
// lugar é o x e o z de cada um, como antes. O mesmo monstro: a foto não muda até o fim do envio
class MonstrosDaFoto {
  constructor(foto) {
    const L = foto.inimigosLeves;
    if (L) { this.L = L; this.E = L.E; const { X, Z } = L.lugares(); this.X = X; this.Z = Z; }
    else { this.L = null; this.E = foto.inimigos; this.X = this.E.map((o) => o.x); this.Z = this.E.map((o) => o.z); }
    this.cs = []; this.idx = null;
  }
  corpo(i) { return (this.cs[i] ??= new Corpo(this.L ? this.L.foto(i) : this.E[i], K_MUDA_I, K_FIXO_I)); }
  // o monstro com esse id (o último da lista, como no Map de antes, em que o último ganhava), ou -1
  achar(id) {
    if (!this.idx) { const E = this.E, m = (this.idx = new Map()); for (let i = 0; i < E.length; i++) m.set(E[i].id, i); }
    const i = this.idx.get(id);
    return i === undefined ? -1 : i;
  }
}
const r1 = (n) => Math.round(n * 10) / 10;

// a foto comprimida (mensagem mundoZ, só para o app que pede com "z" na entrada; godot-prototipo/rede.gd abre com
// decompress_dynamic DEFLATE): o mesmo texto do mundoJ em deflate com cabeçalho zlib. André 2026-12-23 (ping de 600 a
// 7.000 ms na rede fraca): ~1/3 dos bytes na foto de todo passo e bem menos no desenho das bases. Nível 1: ~0,1 ms por
// foto. Foto pequena (menos de Z_MIN) vai como texto: null
export const Z_MIN = 256;
export function mundoZ(txt) { return txt.length >= Z_MIN ? zlib.deflateSync(txt, { level: 1 }) : null; }

export class Visao {
  // onde(id) -> {x, z} do veio ou da árvore (Simulacao.coletaveis). Sem ele, a lista inteira vai para todos (como antes).
  // coletaveis() -> o Map em que o onde() procura (o MapaContado da Simulacao): com ele, o lugar de cada veio batido fica
  // guardado de um passo para o outro enquanto o Map não muda (lugaresVeios)
  constructor(onde = null, coletaveis = null) {
    this.vendo = new Map(); // sessionId -> Map(id do corpo -> { m: parte que muda, f: parte fixa }) do que ele já recebeu
    this.plantasVistas = new Map(); // sessionId -> Map(id da árvore plantada que ele tem -> {x, z}) (só as de perto)
    this.plantasOlhou = new Map(); // sessionId -> passo em que as árvores perto dele foram olhadas pela última vez
    this.plantasGrade = null; // { lista, casas: Map("i,k" -> [árvore da foto]) } refeita só quando a lista muda
    this.veiosVistos = new Map(); // sessionId -> Map(id do veio -> chave "cargas@hora de voltar") do que ele já recebeu
    this.onde = onde;
    this.coletaveis = coletaveis;
    this.lugares = null; // o lugar de cada veio da foto anterior: { M, mudou, ids, x, z, tem } (lugaresVeios)
    this.passos = 0;
  }

  esquecer(id) { this.vendo.delete(id); this.veiosVistos.delete(id); this.plantasVistas.delete(id); this.plantasOlhou.delete(id); }

  // as árvores plantadas da foto em casas de VISAO.plantaCasa m (a lista só muda quando alguém planta ou corta)
  gradePlantas(lista) {
    if (this.plantasGrade?.lista === lista) return this.plantasGrade.casas;
    const casas = new Map(), G = VISAO.plantaCasa;
    for (const p of lista) {
      const k = Math.floor(p.x / G) + ',' + Math.floor(p.z / G);
      let l = casas.get(k); if (!l) casas.set(k, (l = [])); l.push(p);
    }
    this.plantasGrade = { lista, casas, ids: null };
    return casas;
  }
  // os ids da lista (para ver quem foi cortada), feitos uma vez por lista
  idsPlantas(lista) {
    this.gradePlantas(lista);
    const g = this.plantasGrade;
    return g.ids || (g.ids = new Set(lista.map((p) => p.id)));
  }

  // uma vez por passo: cada corpo e cada evento viram texto JSON uma vez só (depois cada jogador só junta os dele)
  preparar(foto, eventos) {
    this.passos++;
    // de 30 em 30 s os veios de perto vão de novo (seguro barato: o app ignora o que já sabia; cobre um app que refez a mata)
    if (this.passos % 600 === 0) for (const vv of this.veiosVistos.values()) vv.clear();
    const pos = new Map(); // id -> jogador da foto (para achar onde aconteceu o evento que só diz "id" ou "alvo")
    const jogadores = [];
    let total = 0;
    for (const j of foto.jogadores) {
      pos.set(j.id, j);
      if (j.criando || j.entrando) { jogadores.push({ c: j, fora: true }); continue; } // no palco do criador ou ainda carregando (ENTRADA_SEGURA): fora do mundo
      total++;
      jogadores.push(new Corpo(j, K_MUDA_J, K_FIXO_J));
    }
    // monstros: o lugar de todos, o corpo só de quem um celular vê (MonstrosDaFoto). Com o mesmo id, o monstro ganha do
    // jogador (antes os dois iam no mesmo Map, o monstro depois)
    const mob = new MonstrosDaFoto(foto);
    const lugar = (id) => { const i = mob.achar(id); return i >= 0 ? mob.corpo(i).c : pos.get(id); };
    const evs = [];
    for (const ev of eventos) {
      let x = ev.x, z = ev.z;
      if (typeof x !== 'number' || typeof z !== 'number') {
        const q = ev.id ?? ev.alvo, i = mob.achar(q), o = i >= 0 ? null : pos.get(q);
        if (i >= 0) { x = mob.X[i]; z = mob.Z[i]; } else if (o) { x = o.x; z = o.z; } else { x = z = null; } // sem lugar (nível, veio...): vai para todos
      }
      evs.push({ para: ev.para, x, z, s: JSON.stringify(ev) });
    }
    // raça no 4º lugar (só quem não é da Chama): o app esconde a outra raça longe, menos com o Pó de rastreio (André 2026-11-22)
    const mapa = this.passos % VISAO.mapaCada === 1
      ? JSON.stringify(foto.jogadores.filter((j) => !j.criando && !j.entrando).map((j) => (j.raca ? [j.id, r1(j.x), r1(j.z), j.raca] : [j.id, r1(j.x), r1(j.z)])))
      : null;
    // spots de pesca e carga (packs no chão, carrinhos e navios: FASE 1) vão iguais para todos
    // veios: com onde(), cada um leva o lugar e a chave (muda quando outro bate ou quando a hora de voltar muda)
    let veios = null, veiosL = null;
    if (this.onde) veiosL = this.lugaresVeios(foto.veios || [], foto.tempo);
    else veios = JSON.stringify(foto.veios || []);
    // de 1 em 1 s: quem voltou sai da memória de cada jogador (ids que ainda estão caídos, com lugar)
    let veiosIds = null;
    if (veiosL && this.passos % 20 === 0) { veiosIds = new Set(); const { F, tem } = veiosL; for (let i = 0; i < F.length; i++) if (tem[i]) veiosIds.add(F[i][0]); }
    // árvores plantadas (shared/plantio.js): cada uma vai uma vez para quem chega perto; a que some vai como [id]
    const plantas = foto.plantadas || [], plantasIds = this.passos % 20 === 0 ? this.idsPlantas(plantas) : null;
    return { plantas, plantasIds, agoraMs: foto.agoraMs || Date.now(), veiosIds, foto, lugar, jogadores, mob, evs, total, mapa, veios, veiosL, spots: JSON.stringify(foto.spots || []), carga: JSON.stringify(foto.carga || { packs: [], veic: [] }) };
  }

  // o lugar (x, z) de cada veio da foto F, na ordem dela (VeiosDaFoto). Com coletaveis(), o lugar lido no passo anterior vale
  // de novo enquanto aquele Map não muda (o mesmo Map e o mesmo mudou): os coletáveis nunca mudam de lugar (árvore, veio,
  // pedra solta e árvore plantada só entram e saem do Map), então o onde() daria o mesmo. A foto.veios sai na ordem do
  // veiosComuns (um Map: quem entra vai para o fim, quem volta some do meio), então quase todo veio está na mesma posição
  // da lista anterior ou até 3 adiante. O resto (veio novo, Map mudou, sem coletaveis) pergunta onde(id) como antes
  // (2026-12-08, desempenho do servidor: o onde() de cada um dos ~1.700 veios batidos a cada passo, mais um objeto por
  // veio, eram ~3/4 do preparar, ~0,9 ms por passo na Oracle)
  lugaresVeios(F, tempo) {
    const n = F.length, x = new Float64Array(n), z = new Float64Array(n), tem = new Uint8Array(n), ids = new Array(n);
    const M = this.coletaveis ? this.coletaveis() : null, mud = M ? M.mudou : undefined, A = this.lugares;
    const vale = !!A && !!M && A.M === M && typeof mud === 'number' && A.mudou === mud, pn = vale ? A.ids.length : 0;
    for (let i = 0, j = 0; i < n; i++) {
      const id = F[i][0]; ids[i] = id;
      let a = -1;
      for (let d = j, fim = Math.min(pn, j + 4); d < fim; d++) if (A.ids[d] === id) { a = d; break; } // o mesmo veio na lista anterior
      if (a >= 0) { x[i] = A.x[a]; z[i] = A.z[a]; tem[i] = A.tem[a]; j = a + 1; continue; }
      const c = this.onde(id);
      if (c) { x[i] = c.x; z[i] = c.z; tem[i] = 1; }
    }
    this.lugares = M && typeof mud === 'number' ? { M, mudou: mud, ids, x, z, tem } : null;
    return new VeiosDaFoto(F, tempo, x, z, tem);
  }

  // a mensagem "mundoJ" de um jogador: só o que está perto do herói dele, e de cada corpo só o que mudou
  paraJogador(ctx, id) {
    const eu = ctx.lugar(id);
    let viu = this.vendo.get(id);
    if (!viu) this.vendo.set(id, (viu = new Map()));
    const esp = eu?.espia ? ctx.lugar(eu.espia) : null; // "Ver" o recruta: em volta dele (shared/cla.js espiar)
    const px = esp ? esp.x : eu ? eu.x : 0, pz = esp ? esp.z : eu ? eu.z : 0;
    const meia = VISAO.meiaVelocidade ** 2 / (ctx.total > VISAO.maxJogadores * 2 ? 4 : 1), // muita gente: meia velocidade já a partir de 20 m
      impar = this.passos & 1;
    const dentro = (o, entra, sai) => { // distância² se está no raio (quem já via usa o raio de sair), senão -1
      const d2 = (o.c.x - px) ** 2 + (o.c.z - pz) ** 2;
      const r = viu.has(o.c.id) ? sai : entra;
      return d2 <= r * r ? d2 : -1;
    };
    const corpo = (o, d2) => {
      const antes = viu.get(o.c.id);
      let s = '"id":' + o.id;
      if (!antes || (antes.m !== o.m && !(impar && d2 > meia))) { if (o.m) s += ',' + o.m; if (antes) antes.m = o.m; }
      if (!antes || antes.f !== o.f) { if (o.f) s += ',' + o.f; if (antes) antes.f = o.f; }
      if (!antes) viu.set(o.c.id, { m: o.m, f: o.f });
      return '{' + s + '}';
    };
    const js = [];
    let perto = [];
    const bots = [];
    const meuCr = (esp || eu)?.cr || null; // Dungeons de Aethra (shared/corrida.js): monstro de corrida só vai para o time dela
    for (const o of ctx.jogadores) {
      if (o.c.id === id) { js.push(JSON.stringify(o.c)); continue; } // eu: tudo (recargas, missões, mana...)
      if (o.fora) continue;
      // mundo separado (André 2026-12-09: "entra no mundo como se fosse num mapa novo"): quem está numa corrida só vê o time
      // dela, e quem está fora não vê ninguém lá dentro (outro time na mesma dungeon é outra cópia dela)
      if ((o.c.cr || null) !== meuCr) { viu.delete(o.c.id); continue; }
      const bot = !!o.c.bot, d2 = bot ? dentro(o, VISAO.botEntra, VISAO.botSai) : dentro(o, VISAO.jogadorEntra, VISAO.jogadorSai);
      if (d2 >= 0) (bot ? bots : perto).push([viu.has(o.c.id) ? d2 * 0.8 : d2, o, d2]); else viu.delete(o.c.id);
    }
    if (bots.length > VISAO.maxBots) { // muitos NPCs juntos (a vila de noite): só os mais perto ganham corpo
      bots.sort((a, b) => a[0] - b[0]);
      for (let k = VISAO.maxBots; k < bots.length; k++) viu.delete(bots[k][1].c.id);
      bots.length = VISAO.maxBots;
    }
    perto.push(...bots);
    if (perto.length > VISAO.maxJogadores) { // multidão: os mais perto (quem já estava na tela tem um pouco de preferência)
      perto.sort((a, b) => a[0] - b[0]);
      for (let k = VISAO.maxJogadores; k < perto.length; k++) viu.delete(perto[k][1].c.id);
      perto = perto.slice(0, VISAO.maxJogadores);
    }
    for (const [, o, d2] of perto) js.push(corpo(o, d2));
    const is = [];
    const { E, X, Z } = ctx.mob, rE = VISAO.inimigoEntra, rS = VISAO.inimigoSai;
    for (let i = 0, n = E.length; i < n; i++) { // o mesmo dentro() dos jogadores, pelo lugar guardado (o corpo só do de perto)
      const e = E[i], idm = e.id, cr = e.cr;
      if (cr && cr !== meuCr) { viu.delete(idm); continue; }
      const d2 = (X[i] - px) ** 2 + (Z[i] - pz) ** 2, r = viu.has(idm) ? rS : rE;
      if (d2 <= r * r) is.push(corpo(ctx.mob.corpo(i), d2)); else viu.delete(idm); // longe: some no celular
    }
    // quem sumiu do servidor (monstro que acabou de virar fumaça, jogador que saiu) sai da lista também
    if (viu.size > is.length + js.length) {
      const tem = new Set(ctx.jogadores.map((o) => o.c.id));
      for (let i = 0; i < E.length; i++) tem.add(E[i].id);
      for (const k of viu.keys()) if (!tem.has(k)) viu.delete(k);
    }
    const r2ev = VISAO.evento * VISAO.evento;
    const es = [];
    for (const ev of ctx.evs) {
      if (ev.para) { if (ev.para === id) es.push(ev.s); continue; }
      if (ev.x === null || (ev.x - px) ** 2 + (ev.z - pz) ** 2 <= r2ev) es.push(ev.s);
    }
    let veios = ctx.veios;
    if (ctx.veiosL) { // só os de perto que ele ainda não recebeu assim
      let vv = this.veiosVistos.get(id);
      if (!vv) this.veiosVistos.set(id, (vv = new Map()));
      const r2v = VISAO.veio * VISAO.veio, vs = [], L = ctx.veiosL, { F, x, z, tem } = L;
      for (let i = 0, n = F.length; i < n; i++) {
        if (!tem[i] || (x[i] - px) ** 2 + (z[i] - pz) ** 2 > r2v) continue; // longe primeiro: a chave só sai para o de perto
        const id = F[i][0], k = L.k(i);
        if (vv.get(id) === k) continue;
        vv.set(id, k); vs.push(L.s(i));
      }
      if (ctx.veiosIds) for (const k of vv.keys()) if (!ctx.veiosIds.has(k)) vv.delete(k); // voltou: esquece (o app já fez voltar sozinho)
      veios = '[' + vs.join(',') + ']';
    }
    let pv = this.plantasVistas.get(id);
    if (!pv) this.plantasVistas.set(id, (pv = new Map()));
    const ps = [];
    const olhou = this.plantasOlhou.get(id);
    if (olhou === undefined || this.passos - olhou >= VISAO.plantaCada) { // de 0,5 em 0,5 s (e logo na entrada)
      this.plantasOlhou.set(id, this.passos);
      const r2p = VISAO.veio * VISAO.veio, r2s = VISAO.plantaSai * VISAO.plantaSai;
      for (const [k, p] of pv) if ((p.x - px) ** 2 + (p.z - pz) ** 2 > r2s) { pv.delete(k); ps.push(JSON.stringify([k, 0])); } // longe: o app solta
      const casas = this.gradePlantas(ctx.plantas), G = VISAO.plantaCasa, R = VISAO.veio;
      // posição sem número, infinita ou absurda (1e200): nenhuma casa (o i++ não andaria) e nada perto, como antes
      if (Number.isFinite(px) && Number.isFinite(pz) && Math.abs(px) < 1e7 && Math.abs(pz) < 1e7) for (let i = Math.floor((px - R) / G), i1 = Math.floor((px + R) / G); i <= i1; i++) {
        for (let k = Math.floor((pz - R) / G), k1 = Math.floor((pz + R) / G); k <= k1; k++) {
          const l = casas.get(i + ',' + k); if (!l) continue;
          for (const p of l) {
            if (pv.has(p.id) || (p.x - px) ** 2 + (p.z - pz) ** 2 > r2p) continue;
            pv.set(p.id, { x: p.x, z: p.z });
            ps.push(JSON.stringify([...p.a, Math.max(0, Math.round((p.ate - ctx.agoraMs) / 1000))])); // + s até ficar adulta
          }
        }
      }
    }
    if (ctx.plantasIds) for (const k of pv.keys()) if (!ctx.plantasIds.has(k)) { pv.delete(k); ps.push(JSON.stringify([k])); } // cortada: some
    return `{"foto":{"tempo":${ctx.foto.tempo},"aoi":1,"total":${ctx.total},"jogadores":[${js.join(',')}],"inimigos":[${is.join(',')}],"veios":${veios},"plantadas":[${ps.join(',')}],"spots":${ctx.spots},"carga":${ctx.carga}${ctx.mapa ? `,"mapa":${ctx.mapa}` : ''}},"eventos":[${es.join(',')}]}`;
  }
}
